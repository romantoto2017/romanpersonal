// Talar: el árbol deja de ser una copia del montón y pasa a ser uno solo, con el tronco vuelto a tallar en cada hachazo.
import * as THREE from 'three';
import { noise2, clamp, smooth, vec } from 'selva/core.js';
import { parche } from './monte.js';
import { materiales, malla, CORTE, TAPA } from './formas.js';

const ALTO = 0.80, COL = 36; // a qué altura del piso pega el hacha · columnas del tronco tallado
const clave = (t) => `${t.x.toFixed(1)},${t.z.toFixed(1)}`, aro = new Map();
export const aguanta = (t) => (t.chico ? 2 : t.palma ? 5 : 10); // golpes de hacha de avión

// Las primeras vueltas de la madera de cada especie son el tronco: se separa de las ramas y se guardan sus filas.
function leer(g) {
  if (aro.has(g)) return aro.get(g); const P = g.attributes.position, N = g.attributes.normal, V = g.attributes.uv; let w = 1; while (V.getX(w) > V.getX(w - 1)) w++; const filas = [];
  for (let i = 0; (i + 1) * w <= P.count; i++) { let y = 0; for (let s = 0; s < w - 1; s++) y += P.getY(i * w + s) / (w - 1); if (i && (y < filas[i - 1].y + 0.05 || V.getX(i * w) !== V.getX(0))) break; filas.push({ y, o: i * w }); }
  const tope = filas.length * w, I = g.index.array, out = []; for (let k = 0; k < I.length; k += 3) if (I[k] >= tope || I[k + 1] >= tope || I[k + 2] >= tope) out.push(I[k], I[k + 1], I[k + 2]); const ramas = new THREE.BufferGeometry(); for (const k in g.attributes) ramas.setAttribute(k, g.attributes[k]); ramas.setIndex(out); ramas.computeBoundingSphere();
  const r = { P, N, V, w, filas, ramas }; aro.set(g, r); return r;
}
// Tronco con filas apretadas alrededor del corte. yc: altura local del corte. Devuelve la geometría y lo necesario para volver a tallarla.
function fuste(g, yc, medio) {
  const { P, N, V, w, filas } = leer(g), ys = []; for (const f of filas) if (Math.abs(f.y - yc) > medio + 0.05) ys.push(f.y); for (let i = 0; i <= 30; i++) { const u = i / 15 - 1; ys.push(yc + medio * Math.sign(u) * Math.pow(Math.abs(u), 1.35)); } ys.sort((a, b) => a - b);
  const n = ys.length, B = { p: new Float32Array(n * (COL + 1) * 3), nm: new Float32Array(n * (COL + 1) * 3), uv: new Float32Array(n * (COL + 1) * 2), c: [], ys, n }, a = vec(), b = vec(), c = vec(), d = vec();
  ys.forEach((y, j) => {
    let i = 0; while (i < filas.length - 2 && filas[i + 1].y < y) i++; const f = clamp((y - filas[i].y) / (filas[i + 1].y - filas[i].y)), m = vec();
    for (let s = 0; s <= COL; s++) { const q = s / COL * (w - 1), k = Math.min(w - 2, Math.floor(q)), e = q - k, o = filas[i].o + k, l = filas[i + 1].o + k, mez = (A, t) => t.copy(a.fromBufferAttribute(A, o)).lerp(b.fromBufferAttribute(A, o + 1), e).lerp(c.fromBufferAttribute(A, l).lerp(b.fromBufferAttribute(A, l + 1), e), f), v = (j * (COL + 1) + s); mez(P, d).toArray(B.p, v * 3); if (s < COL) m.addScaledVector(d, 1 / COL); mez(N, d).normalize().toArray(B.nm, v * 3); B.uv[v * 2] = (V.getX(o) * (1 - e) + V.getX(o + 1) * e); B.uv[v * 2 + 1] = V.getY(o) * (1 - f) + V.getY(l) * f; }
    B.c.push(m);
  });
  const geo = new THREE.BufferGeometry(), I = []; for (let j = 0; j < n - 1; j++) for (let s = 0; s < COL; s++) { const o = j * (COL + 1) + s; I.push(o, o + 1, o + COL + 2, o, o + COL + 2, o + COL + 1); }
  geo.setAttribute('position', new THREE.BufferAttribute(B.p.slice(), 3)); geo.setAttribute('normal', new THREE.BufferAttribute(B.nm.slice(), 3)); geo.setAttribute('uv', new THREE.BufferAttribute(B.uv, 2)); const F = new Float32Array(n * (COL + 1) * 2); for (let i = 1; i < F.length; i += 2) F[i] = 0.8; geo.setAttribute('aF', new THREE.BufferAttribute(F, 2)); geo.setIndex(I);
  B.mitad = ys.findIndex((y) => y >= yc - 1e-6); B.radio = Math.hypot(B.p[B.mitad * (COL + 1) * 3] - B.c[B.mitad].x, B.p[B.mitad * (COL + 1) * 3 + 2] - B.c[B.mitad].z); return { geo, B, yc, medio };
}
// Cuña: del lado (dx, dz) se saca todo lo que sobresale de un plano que se hunde hasta prof (0..1 del diámetro)
function tallar(F, dx, dz, prof, sem = 0) {
  const { geo, B, yc } = F, P = geo.attributes.position, N = geo.attributes.normal, A = geo.attributes.aF, R = B.radio, D = R * 2 * prof, n = vec();
  for (let j = 0; j < B.n; j++) { const y = B.ys[j] - yc, m = B.c[j]; for (let s = 0; s <= COL; s++) { const v = j * (COL + 1) + s, x = B.p[v * 3] - m.x, z = B.p[v * 3 + 2] - m.z, sale = x * dx + z * dz, lim = R * 1.12 - D + Math.abs(y) * (y > 0 ? 1.25 : 1.9) + 0.030 * noise2(y * 26 + sem, (x * dz - z * dx) * 11), corta = prof > 0 && sale > lim, k = corta ? sale - lim : 0;
    P.setXYZ(v, B.p[v * 3] - dx * k, B.p[v * 3 + 1], B.p[v * 3 + 2] - dz * k); if (corta) { n.set(dx, -Math.sign(y) * 1.1, dz).normalize(); N.setXYZ(v, n.x, n.y, n.z); } else N.setXYZ(v, B.nm[v * 3], B.nm[v * 3 + 1], B.nm[v * 3 + 2]); A.setY(v, corta ? CORTE : 0.8); } }
  P.needsUpdate = N.needsUpdate = A.needsUpdate = true; geo.computeBoundingSphere();
}
// Parte de abajo o de arriba del corte, con la cara astillada
function mitad(F, arriba) {
  const { geo, B } = F, a = B.mitad, P = geo.attributes.position, I = []; const j0 = arriba ? a : 0, j1 = arriba ? B.n - 1 : a; for (let j = j0; j < j1; j++) for (let s = 0; s < COL; s++) { const o = j * (COL + 1) + s; I.push(o, o + 1, o + COL + 2, o, o + COL + 2, o + COL + 1); }
  const nv = P.count, q = new THREE.BufferGeometry(), at = {}; for (const k of ['position', 'normal', 'uv', 'aF']) { const A = geo.attributes[k], e = A.itemSize, X = new Float32Array((nv + COL * 2 + 3) * e); X.set(A.array); at[k] = [X, e]; }
  const c = vec(); for (let s = 0; s < COL; s++) c.add(vec().fromBufferAttribute(P, a * (COL + 1) + s)); c.multiplyScalar(1 / COL); const sg = arriba ? -1 : 1, R = B.radio; let o = nv; const pone = (p, u, w) => { p.toArray(at.position[0], o * 3); at.normal[0].set([0, sg, 0], o * 3); at.uv[0].set([u, w], o * 2); at.aF[0].set([0, TAPA], o * 2); return o++; };
  const cen = pone(c.clone().setY(c.y + sg * 0.03), 0, 0), an = [[], []]; for (let s = 0; s <= COL; s++) { const p = vec().fromBufferAttribute(P, a * (COL + 1) + s % COL), z = p.clone().lerp(c, 0.45), m = B.c[a]; z.y += sg * (0.05 * noise2(s % COL * 1.7, 3) + 0.03); an[0].push(pone(p, (p.x - m.x) / R / 1.12, (p.z - m.z) / R / 1.12)); an[1].push(pone(z, (z.x - m.x) / R / 1.12, (z.z - m.z) / R / 1.12)); }
  for (let s = 0; s < COL; s++) { const [e, f] = [an[0], an[1]], t = [[e[s], f[s + 1], e[s + 1]], [e[s], f[s], f[s + 1]], [f[s], cen, f[s + 1]]]; for (const [x, y, z] of t) sg > 0 ? I.push(x, y, z) : I.push(x, z, y); }
  for (const k in at) q.setAttribute(k, new THREE.BufferAttribute(...at[k])); q.setIndex(I); q.computeBoundingSphere(); return q;
}

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = vec();
export class Tala {
  // cb: { cae(arbol), golpea(p, dir), hojas(p, n) }
  constructor(w, cb) { this.w = w; this.cb = cb; this.vivos = new Map(); this.hechos = new Set(); this.tocones = new Map(); }
  copias(t) { const tr = this.w.campo.trozos.get((([i, j]) => (i + 500) * 1000 + j + 500)(parche(t.x, t.z))), l = []; for (const g of tr?.g || []) if (g.e.arbol) for (let i = 0; i < g.n; i++) if (Math.abs(g.M[i * 16 + 12] - t.x) < 0.01 && Math.abs(g.M[i * 16 + 14] - t.z) < 0.01) { l.push({ g, i }); break; } return l; }
  esconder(l) { for (const { g, i } of l) g.D[i] = -1e9; this.w.campo.ultima = null; }
  // Pasa de copia a árbol propio
  sacar(t) {
    let a = this.vivos.get(t); if (a) return a; const l = this.copias(t), k = l.find((q) => q.g.e.trunk); if (!k) return null; const M = new THREE.Matrix4().fromArray(k.g.M, k.i * 16), e = M.elements, s = Math.hypot(e[4], e[5], e[6]), piso = this.w.solido.terreno(t.x, t.z), yc = clamp((piso + (t.chico ? 0.42 : ALTO) - e[13]) / s, 0.1, 2.4), g = k.g.e.m.geometry, F = fuste(g, yc, 0.42 / s), grupo = new THREE.Group(), una = (geo, mat, dep) => { const m = new THREE.InstancedMesh(geo, mat, 1); m.setMatrixAt(0, M); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.customDepthMaterial = dep || mat.userData.depth; grupo.add(m); return m; };
    a = { t, M, s, F, grupo, piso, tronco: una(F.geo, materiales().tronco), prof: 0, tiembla: 0, est: 'pie' }; a.ramas = una(leer(g).ramas, k.g.e.m.material, k.g.e.m.customDepthMaterial); a.copa = l.filter((q) => q !== k).map((q) => una(q.g.e.m.geometry, q.g.e.m.material, q.g.e.m.customDepthMaterial)); a.l = l; this.esconder(l);
    grupo.matrixAutoUpdate = false; this.w.scene.add(grupo); this.vivos.set(t, a); return a;
  }
  // Un golpe desde (jx, jz). fuerza: 1 = hacha de avión. Devuelve el punto del impacto, o null si no se puede talar
  golpe(t, jx, jz, fuerza) {
    const a = this.sacar(t); if (!a || a.est !== 'pie') return null; let dx = jx - t.x, dz = jz - t.z, l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l; if (a.dx === undefined) { a.dx = dx; a.dz = dz; } t.golpes += fuerza; const v = clamp(t.golpes / aguanta(t)); a.prof = 0.06 + 0.68 * v; a.tiembla = 1; a.eje = [dx, dz];
    const inv = _m.copy(a.M).invert(), d = vec(a.dx, 0, a.dz).transformDirection(inv); tallar(a.F, d.x, d.z, a.prof, t.x); const p = vec(t.x + a.dx * t.r * 0.8, a.piso + (t.chico ? 0.42 : ALTO), t.z + a.dz * t.r * 0.8); if (v >= 1) this.caer(a); return p;
  }
  caer(a) {
    const { t, F, M } = a; a.est = 'cae'; a.v = 0; a.ang = 0.012; const arr = mitad(F, true), aba = mitad(F, false); a.tronco.geometry = arr; this.tocon(t, aba, M, a.l); const c = F.B.c[F.B.mitad].clone().applyMatrix4(M); a.h = c.clone().add(vec(-a.dx * t.r * 0.7, 0, -a.dz * t.r * 0.7)); a.ejeC = vec(0, 1, 0).cross(vec(-a.dx, 0, -a.dz)).normalize(); a.largo = t.h * 0.98; this.hechos.add(clave(t)); this.apagar(t); this.cb.cae(a, 0);
  }
  apagar(t) { t.talado = true; t.antes = [t.h, t.palma]; t.h = this.w.solido.terreno(t.x, t.z) + (t.chico ? 0.40 : ALTO) - t.y; t.palma = false; } // para los choques queda solo el tocón
  tocon(t, geo, M, l) { const m = new THREE.InstancedMesh(geo, materiales().tronco, 1); m.setMatrixAt(0, M); m.castShadow = m.receiveShadow = true; m.customDepthMaterial = m.material.userData.depth; m.computeBoundingSphere(); this.w.scene.add(m); m.userData.l = l; this.tocones.set(t, m); }
  // Al nacer un trozo: los que ya estaban talados aparecen como tocón
  nacer(troncos) { for (const t of troncos) if (!t.talado && this.hechos.has(clave(t))) { const l = this.copias(t), k = l.find((q) => q.g.e.trunk); if (!k) continue; this.esconder(l); const M = new THREE.Matrix4().fromArray(k.g.M, k.i * 16), e = M.elements, s = Math.hypot(e[4], e[5], e[6]), F = fuste(k.g.e.m.geometry, clamp((this.w.solido.terreno(t.x, t.z) + (t.chico ? 0.42 : ALTO) - e[13]) / s, 0.1, 2.4), 0.42 / s), a = t.x * 12.9; tallar(F, Math.sin(a), Math.cos(a), 0.7, t.x); this.tocon(t, mitad(F, false), M, l); F.geo.dispose(); this.apagar(t); } }
  morir(troncos) { for (const t of troncos) { const m = this.tocones.get(t); if (m) { m.removeFromParent(); m.geometry.dispose(); this.tocones.delete(t); } const a = this.vivos.get(t); if (a) this.borrar(a); } }
  borrar(a) { a.grupo.removeFromParent(); a.tronco.geometry.dispose(); a.F.geo.dispose(); this.vivos.delete(a.t); }
  reiniciar(hechos, troncos) { // otra partida: vuelve a crecer todo y después se tala lo que diga el guardado
    const crece = (t, l) => { for (const { g, i } of l) g.D[i] = 400; t.golpes = 0; if (t.antes) { [t.h, t.palma] = t.antes; t.antes = null; } t.talado = false; }; for (const a of [...this.vivos.values()]) { crece(a.t, a.l); this.borrar(a); } for (const [t, m] of this.tocones) { crece(t, m.userData.l); m.removeFromParent(); m.geometry.dispose(); } this.tocones.clear(); this.w.campo.ultima = null; this.hechos = new Set(hechos); this.nacer(troncos);
  }
  tick(dt) {
    for (const a of [...this.vivos.values()]) {
      if (a.est === 'pie') { if (a.tiembla <= 0) continue; a.tiembla = Math.max(0, a.tiembla - dt * 1.7); const an = 0.0045 * a.tiembla * a.tiembla * Math.sin(a.tiembla * 34), h = vec(a.t.x, a.piso, a.t.z); this.girar(a, h, _s.set(-a.eje[1], 0, a.eje[0]).normalize(), an); continue; }
      a.e = (a.e || 0) + dt; if (a.est === 'cae') {
        a.v += (0.10 + Math.sin(a.ang) * 11 / Math.max(2.4, a.largo)) * dt; a.ang += a.v * dt; const L = a.largo, x = a.h.x - a.dx * Math.sin(a.ang) * L, z = a.h.z - a.dz * Math.sin(a.ang) * L, y = a.h.y + Math.cos(a.ang) * L, piso = Math.max(this.w.solido.terreno(x, z), -0.4); if (y <= piso + a.t.r * 0.6 || a.ang > 1.95) { a.est = 'suelo'; a.e = 0; this.w.rehacerSombras(); this.cb.cae(a, 1); }
      } else if (a.est === 'suelo') { const reb = Math.exp(-a.e * 5) * Math.sin(a.e * 16) * 0.018; this.girar(a, a.h, a.ejeC, a.ang - Math.abs(reb)); if (a.e > 1.5) { const k = smooth(2.1, 1.5, a.e); for (const m of [a.ramas, ...a.copa]) { m.setMatrixAt(0, _m.copy(a.M).multiply(new THREE.Matrix4().makeScale(k, 1, k))); m.instanceMatrix.needsUpdate = true; } } if (a.e > 2.1) { this.cb.cae(a, 2); this.borrar(a); this.w.rehacerSombras(); } continue; }
      this.girar(a, a.h, a.ejeC, a.ang);
    }
  }
  girar(a, h, eje, an) { a.grupo.matrix.makeRotationFromQuaternion(_q.setFromAxisAngle(eje, an)).premultiply(_m.makeTranslation(h.x, h.y, h.z)).multiply(new THREE.Matrix4().makeTranslation(-h.x, -h.y, -h.z)); a.grupo.matrixWorldNeedsUpdate = true; }
  // Maleza alrededor de un punto: la esconde y devuelve cuánta había de verdad (0: nada)
  maleza(x, z, r = 0.8) {
    let n = 0; const [i, j] = parche(x, z); for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) { const tr = this.w.campo.trozos.get((i + a + 500) * 1000 + j + b + 500); for (const g of tr?.g || []) { if (g.e.arbol || !g.e.id || g.e.m.geometry.userData.roca) continue; const grande = /^[fvb]/.test(g.e.id), R = grande ? r + 0.25 : r; for (let k = 0; k < g.n; k++) if (g.D[k] > 0 && Math.hypot(g.M[k * 16 + 12] - x, g.M[k * 16 + 14] - z) < R) { g.D[k] = -1e9; if (grande) n++; else if (/^y/.test(g.e.id)) n += 0.34; } } }
    if (n) this.w.campo.ultima = null; return n;
  }
}

