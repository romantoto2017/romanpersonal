// El protagonista: cuerpo entero para el menú y brazos en primera persona, los dos del mismo modelo y con las manos resueltas por cinemática inversa.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as clonar } from 'three/addons/utils/SkeletonUtils.js';
import { U, clamp, lerp, smooth } from 'selva/core.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion(), LADOS = ['L', 'R'];
const conSelva = (s) => { Object.assign(s.uniforms, U); }; // la niebla y las sombras del motor leen sus propios uniforms

export async function cargarModelos(avance) {
  const L = new GLTFLoader(); L.register((p) => { p.textureLoader = new THREE.TextureLoader(p.options.manager); return { name: 'texturas-img' }; }); // sin fetch de blob:, que algunos visores bloquean
  const bytes = [0, 0], tot = [3.3e6, 2.3e6], abrir = (u, i) => new Promise((ok, no) => L.load(u, ok, (e) => { bytes[i] = e.loaded; avance(Math.min(1, (bytes[0] + bytes[1]) / (tot[0] + tot[1]))); }, () => no(new Error('faltan los modelos (' + u + ')'))));
  const [h, o] = await Promise.all([abrir('modelos/hombre.glb', 0), abrir('modelos/objetos.glb', 1)]);
  for (const g of [h.scene, o.scene]) g.traverse((m) => { if (!m.isMesh) return; m.castShadow = m.receiveShadow = true; for (const t of [m.material]) { t.onBeforeCompile = conSelva; if (t.transparent) { t.transparent = false; t.alphaTest = /Cejas|Pesta/.test(t.name) ? 0.14 : 0.42; } if (t.map) t.map.anisotropy = 4; } });
  const objetos = {}; for (const c of [...o.scene.children]) { objetos[c.name] = c; c.removeFromParent(); c.position.set(0, 0, 0); }
  return { hombre: h.scene, objetos };
}

/* ---------- Esqueleto con manos dirigidas ---------- */
class Cuerpo {
  constructor(modelo) {
    this.raiz = clonar(modelo); this.h = {}; this.raiz.traverse((b) => { if (b.isBone) this.h[b.name] = b; }); this.raiz.updateMatrixWorld(true);
    this.rep = {}; for (const k in this.h) { const b = this.h[k]; this.rep[k] = { q: b.quaternion.clone(), w: b.getWorldQuaternion(Q()), p: b.getWorldPosition(V()) }; } // reposo, con la raíz en el origen
    this.mano = {}; for (const s of LADOS) {
      const p = (n) => this.rep[n + s].p, F = p('finger3-1').clone().sub(p('wrist')).normalize(), A = p('finger2-1').clone().sub(p('finger5-1')); A.addScaledVector(F, -A.dot(F)).normalize();
      const N = V().crossVectors(F, A).multiplyScalar(s === 'R' ? -1 : 1); // N sale de la palma
      this.mano[s] = { F, A, N, base: base(F, A), L1: p('upperarm01').distanceTo(p('lowerarm01')), L2: p('lowerarm01').distanceTo(p('wrist')), dedos: [1, 2, 3, 4, 5].map((d) => [1, 2, 3].map((j) => `finger${d}-${j}${s}`).filter((n) => this.h[n])) };
    }
  }
  // Cierra la mano: 0 abierta, 1 puño. El pulgar cruza por delante.
  puno(s, k, pulgar = k) {
    const { A, F, dedos } = this.mano[s], sg = s === 'R' ? 1 : -1;
    dedos.forEach((d, i) => d.forEach((n, j) => {
      // dedos: flexionan hacia la palma. Pulgar: rota hacia la palma y después se cierra sobre los dedos.
      const r = this.rep[n], ang = i ? k * [1.3, 1.62, 1.05][j] : -pulgar * [0.85, 0.42, 0.55][j], eje = (i || j ? A : F).clone().applyQuaternion(r.w.clone().invert());
      this.h[n].quaternion.copy(r.q).multiply(Q().setFromAxisAngle(eje, ang * sg));
    }));
  }
  // Lleva la muñeca a T (mundo) con dedos hacia F y canto del índice hacia A; el codo se dobla hacia polo.
  brazo(s, T, F, A, polo) {
    const h = this.h, m = this.mano[s], up = h['upperarm01' + s], lo = h['lowerarm01' + s], tw = h['lowerarm02' + s], wr = h['wrist' + s], S = up.getWorldPosition(V()), d = T.clone().sub(S), l = clamp(d.length(), 0.08, m.L1 + m.L2 - 0.004); d.normalize();
    const a = Math.acos(clamp((m.L1 ** 2 + l * l - m.L2 ** 2) / (2 * m.L1 * l), -1, 1)), pl = polo.clone().addScaledVector(d, -polo.dot(d)).normalize(), codo = S.clone().addScaledVector(d, Math.cos(a) * m.L1).addScaledVector(pl, Math.sin(a) * m.L1), fin = S.clone().addScaledVector(d, l);
    const raizQ = this.raiz.getWorldQuaternion(Q()), apuntar = (b, de, a2, dir) => { const r = this.rep[b.name], ini = this.rep[a2].p.clone().sub(this.rep[de].p).normalize().applyQuaternion(raizQ), w = Q().setFromUnitVectors(ini, dir).multiply(raizQ.clone().multiply(r.w)); return w; };
    const poner = (b, w) => { b.quaternion.copy(b.parent.getWorldQuaternion(Q()).invert().multiply(w)); b.updateMatrixWorld(true); };
    const dl = fin.clone().sub(codo).normalize(), wm = base(F, A).multiply(m.base.clone().invert()).multiply(this.rep['wrist' + s].w);
    poner(up, apuntar(up, 'upperarm01' + s, 'lowerarm01' + s, codo.clone().sub(S).normalize()));
    let wl = apuntar(lo, 'lowerarm01' + s, 'wrist' + s, dl);
    // El giro de la muñeca se reparte por el antebrazo para que la manga no se estrangule.
    const rel = wm.clone().multiply(wl.clone().multiply(this.rep['lowerarm01' + s].w.clone().invert()).multiply(this.rep['wrist' + s].w).invert()), giro = 2 * Math.atan2(rel.x * dl.x + rel.y * dl.y + rel.z * dl.z, rel.w), g = Math.atan2(Math.sin(giro), Math.cos(giro));
    wl = Q().setFromAxisAngle(dl, g * 0.35).multiply(wl); poner(lo, wl);
    if (tw) { const r = this.rep['lowerarm02' + s]; poner(tw, Q().setFromAxisAngle(dl, g * 0.35).multiply(wl).multiply(this.rep['lowerarm01' + s].w.clone().invert()).multiply(r.w)); }
    poner(wr, wm);
  }
  // Prende un objeto a la mano: el mango corre a lo largo de A y el filo mira hacia F.
  empunar(s, obj, { alto = 0, atras = 0.03 } = {}) {
    const m = this.mano[s], wr = this.h['wrist' + s], r = this.rep['wrist' + s], inv = r.w.clone().invert(), c = r.p.clone().addScaledVector(m.F, 0.088).addScaledVector(m.N, atras).addScaledVector(m.A, alto), M = new THREE.Matrix4().makeBasis(m.F, m.A, V().crossVectors(m.F, m.A));
    obj.quaternion.copy(inv).multiply(Q().setFromRotationMatrix(M)); obj.position.copy(c.sub(r.p).applyQuaternion(inv)); const e = wr.getWorldScale(V()).x; obj.position.divideScalar(e); obj.scale.setScalar(1 / e); wr.add(obj);
  }
}
const base = (F, A) => { const f = F.clone().normalize(), a = A.clone().addScaledVector(f, -A.dot(f)).normalize(); return Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(f, a, V().crossVectors(f, a))); };

/* ---------- Menú: el hombre parado, con la mochila puesta y el hacha en la mano ---------- */
export class Hombre {
  constructor(mod) {
    const c = this.c = new Cuerpo(mod.hombre), g = this.g = new THREE.Group(); g.add(c.raiz); c.raiz.traverse((m) => { m.frustumCulled = false; });
    const moch = mod.objetos.mochila.clone(), es = c.h.spine01, r = c.rep.spine01, inv = r.w.clone().invert(); // punto de la espalda que calcula hombre.py
    moch.position.copy(V(0, 1.353, -0.111).sub(r.p).applyQuaternion(inv)); moch.quaternion.copy(inv).multiply(Q().setFromAxisAngle(V(0, 1, 0), 0)); es.add(moch); this.hacha = mod.objetos.hacha.clone(); c.empunar('R', this.hacha, { alto: 0.13 });
    c.puno('R', 1); c.puno('L', 0.35, 0.3); this.neck = c.h.neck01.quaternion.clone(); this.sp = c.h.spine03.quaternion.clone();
  }
  pose(t) {
    const { c, g } = this, w = (x, y, z) => V(x, y, z).applyQuaternion(g.quaternion), p = (x, y, z) => g.localToWorld(V(x, y, z)), re = Math.sin(t * 1.35);
    c.h.spine03.quaternion.copy(this.sp).multiply(Q().setFromAxisAngle(V(1, 0, 0), 0.012 * re)); c.h.neck01.quaternion.copy(this.neck).multiply(Q().setFromEuler(new THREE.Euler(0.02 * Math.sin(t * 0.5), 0.16 * Math.sin(t * 0.27), 0.02 * Math.sin(t * 0.37)))); g.updateMatrixWorld(true);
    // hacha cruzada delante, cabeza hacia arriba; la izquierda agarra la tira de la mochila
    c.brazo('R', p(-0.27, 1.02 + 0.006 * re, 0.26), w(0.25, 0.12, 1), w(-0.16, 1, 0.12), w(-0.8, -0.35, -0.5));
    c.brazo('L', p(0.335, 0.86 + 0.004 * re, 0.06), w(-0.10, -1, 0.16), w(-0.25, 0.1, 1), w(0.5, 0, -1));
  }
}

/* ---------- Primera persona ---------- */
const soloBrazos = (m) => { // deja los triángulos que cuelgan del brazo
  const h = m.skeleton.bones.map((b) => /^(upperarm|lowerarm|wrist|finger)/.test(b.name)), g = m.geometry.clone(), I = g.index.array, J = g.attributes.skinIndex, W = g.attributes.skinWeight, ok = new Uint8Array(J.count), out = [];
  for (let i = 0; i < J.count; i++) { let s = 0; for (let k = 0; k < 4; k++) if (h[J.getComponent(i, k)]) s += W.getComponent(i, k); ok[i] = s > 0.6 ? 1 : 0; }
  for (let i = 0; i < I.length; i += 3) if (ok[I[i]] && ok[I[i + 1]] && ok[I[i + 2]]) out.push(I[i], I[i + 1], I[i + 2]); g.setIndex(out); m.geometry = g; return out.length > 0;
};
// Hachazo: tiempo, posición de la muñeca (cámara), dedos, canto del índice
const GOLPE = [
  [0.00, [0.205, -0.235, -0.40], [-0.16, 0.20, -1], [-0.20, 1, 0.10]],
  [0.30, [0.31, 0.03, -0.27], [0.10, 0.75, -0.65], [0.42, 0.62, 0.75]],
  [0.46, [0.04, -0.10, -0.56], [-0.55, -0.25, -0.85], [0.30, 0.42, -0.86]],
  [0.58, [-0.05, -0.17, -0.54], [-0.70, -0.42, -0.70], [0.34, 0.12, -0.93]],
  [1.00, [0.205, -0.235, -0.40], [-0.16, 0.20, -1], [-0.20, 1, 0.10]],
];
export class Brazos {
  constructor(mod, camara) {
    const c = this.c = new Cuerpo(mod.hombre); this.cam = camara; this.g = new THREE.Group(); this.g.add(c.raiz); camara.add(this.g); const fuera = [];
    c.raiz.traverse((m) => { if (m.isSkinnedMesh) { m.frustumCulled = false; m.castShadow = false; if (!/Cuerpo|Ropa/.test(m.name + m.parent.name) || !soloBrazos(m)) fuera.push(m); } }); for (const m of fuera) m.removeFromParent();
    // hombros fijos a la cámara: 1,49 m del modelo quedan 27 cm bajo los ojos
    c.raiz.rotation.y = Math.PI; c.raiz.position.set(0, -1.76, 0.10); this.hacha = mod.objetos.hacha.clone(); c.empunar('R', this.hacha, { alto: 0.13 }); c.raiz.traverse((o) => { o.layers.set(3); o.castShadow = false; });
    this.golpe = 1; this.m = { L: null, R: null }; this.armado = true; this.sac = 0; this.bal = V(); this.agarre = {}; this.t = 0;
  }
  equipar(v) { this.armado = v; this.sac = 1; }
  pegar() { if (this.golpe < 0.8) return false; this.golpe = 0; return true; }
  // j: jugador; dt; pared(x, t): punto del acantilado
  tick(j, dt, pared) {
    this.t += dt; const c = this.c, antes = this.golpe; if (this.golpe < 1) this.golpe = Math.min(1, this.golpe + dt / 0.62); this.sac = Math.max(0, this.sac - dt * 3.2);
    const f = j.fase, corre = clamp((j.ritmo - 3) / 2), anda = clamp(j.ritmo / 2.5), tr = this.cam, W = (v) => tr.localToWorld(V(...v)), D = (v) => V(...v).applyQuaternion(this.camQ), quiet = Math.sin(this.t * 1.4) * 0.004; this.camQ = tr.getWorldQuaternion(Q()); this.g.updateMatrixWorld(true);
    const usaHacha = this.armado && j.modo !== 'pared' && j.modo !== 'sube' && j.modo !== 'agua'; this.hacha.visible = usaHacha && this.sac < 0.5; const baja = (this.sac > 0.5 ? 1 - this.sac : this.sac) * 0.9; let L, R;
    if (j.modo === 'pared' || j.modo === 'sube') {
      const manos = LADOS.map((s, k) => {
        const sg = k ? 1 : -1, sube = j.modo === 'sube', ph = f + k * Math.PI, vuelo = !sube && Math.sin(ph) > 0 ? Math.sin(ph) : 0; let a = this.agarre[s];
        if (!sube) { const w = pared(j.cx + sg * 0.25 + (j.x - j.cx) * 0.7, j.ct + (0.44 + 0.17 * Math.sin(ph + 0.6)) / 23.2), n = V(w.nx, 0, w.nz), meta = V(w.x, w.y, w.z).addScaledVector(n, 0.055); if (!a || a.p.distanceTo(meta) > 0.6) a = this.agarre[s] = { p: meta.clone(), n }; if (vuelo > 0) a.p.lerp(meta, 1 - Math.exp(-dt * 9)); a.n = n; }
        else if (!a) a = this.agarre[s] = { p: W([sg * 0.25, 0.05, -0.45]), n: D([0, 0, 1]) };
        const p = a.p.clone().addScaledVector(a.n, 0.10 * vuelo); return { p: p.addScaledVector(a.n, 0.03).add(V(0, -0.13, 0)), F: V(-sg * 0.12, 1, 0).addScaledVector(a.n, -0.28), A: V().crossVectors(V(0, 1, 0), a.n).multiplyScalar(-sg), polo: V(sg * 0.8, -1, 0).addScaledVector(a.n, 0.4), k: 0.5 - 0.3 * vuelo, pg: 0.05 };
      }); [L, R] = manos;
    } else {
      this.agarre = {};
      if (j.modo === 'agua') { // brazada de pecho: juntas adelante, abren y vuelven
        const u = (f / (Math.PI * 2)) % 1, ab = smooth(0.12, 0.5, u) * (1 - smooth(0.62, 0.92, u)), ad = 1 - smooth(0.2, 0.62, u) + smooth(0.72, 1, u), am = 0.35 + 0.65 * clamp(j.ritmo);
        [L, R] = [-1, 1].map((s) => ({ p: W([s * (0.09 + 0.36 * ab * am), -0.17 - 0.08 * ab, -0.32 - 0.24 * ad * am]), F: D([s * (-0.12 + 1.0 * ab), 0.06, -1]), A: D([-s * 0.75, 0.55 - 0.9 * ab, -0.1 - 0.5 * ab]), polo: D([s, -0.7, 0.2]), k: 0.08 }));
      } else {
        const s2 = Math.sin(f), c2 = Math.cos(f * 2), bx = s2 * (0.010 + 0.022 * corre) * anda, by = -Math.abs(c2) * (0.008 + 0.018 * corre) * anda + quiet - 0.05 * j.sa;
        let P = GOLPE[0].slice(1); if (this.golpe < 1) { let i = 0; while (i < GOLPE.length - 2 && this.golpe > GOLPE[i + 1][0]) i++; const a = GOLPE[i], b = GOLPE[i + 1], u = (this.golpe - a[0]) / (b[0] - a[0]), e = i === 1 ? u * u : u * u * (3 - 2 * u); P = [1, 2, 3].map((k) => a[k].map((v, n) => lerp(v, b[k][n], e))); }
        const [p, F, A] = P, inc = corre * (this.golpe >= 1 ? 1 : 0);
        R = { p: W([p[0] + bx + 0.03 * inc, p[1] + by - baja - 0.05 * inc + 0.05 * inc * s2, p[2] + 0.06 * inc * s2]), F: D([F[0], F[1] + 0.25 * inc, F[2]]), A: D([A[0] - 0.35 * inc, A[1], A[2] + 0.2 * inc]), polo: D([0.55, -1, 0.25]), k: this.armado ? 1 : 0.55 };
        if (!this.armado) R.p = W([0.27 + bx, -0.40 + by + 0.10 * corre - 0.10 * corre * s2, -0.30 + 0.12 * s2 * anda]);
        const lz = this.golpe < 1 ? 0 : 1; L = { p: W([-0.27 + bx, -0.43 + by + 0.13 * corre + 0.10 * corre * s2 * lz, -0.29 - 0.12 * s2 * anda]), F: D([0.22, 0.30 * corre - 0.05, -1]), A: D([0.35, 1, 0.15]), polo: D([-0.6, -1, 0.3]), k: 0.55 };
      }
    }
    for (const [s, o] of [['L', L], ['R', R]]) { c.puno(s, o.k, o.pg ?? o.k); c.brazo(s, o.p, o.F, o.A, o.polo); }
    return antes < 0.46 && this.golpe >= 0.46; // instante del impacto
  }
}
