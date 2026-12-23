// El monte que rodea al valle: se genera por parches alrededor del jugador, siempre igual para el mismo lugar.
import * as THREE from 'three';
import { T, U, GLOB, FOG, FIELD, rng, noise2, fbm2, clamp, lerp, smooth, vec } from 'selva/core.js';
import { depthFor } from 'selva/materials.js';
import { height, waterD, avionLocal, CAMPOS } from 'selva/terrain.js';

export const PX = 31, PZ = 40, VISTA = 132; // tamaño del parche en metros y distancia a la que la bruma ya tapa todo
export const parche = (x, z) => [Math.floor((x + 62) / PX), Math.floor((z + 33) / PZ)], clave = (i, j) => (i + 500) * 1000 + j + 500;
export const enValle = (i, j) => i >= 0 && i < 4 && j >= 0 && j < 2;
const UP = vec(0, 1, 0), _p = vec(), _s = vec(), _q = new THREE.Quaternion(), _t = new THREE.Quaternion(), _e = new THREE.Euler();
const matriz = (x, y, z, s, yaw, inc = 0, r = null) => { _q.setFromEuler(_e.set(0, yaw, 0)); if (inc) _q.premultiply(_t.setFromUnitVectors(UP, vec(r.range(-inc, inc), 1, r.range(-inc, inc)).normalize())); return new THREE.Matrix4().compose(_p.set(x, y, z), _q, _s.set(s, s, s)); };

/* ---------- Copa de lejos: una tarjeta de cada k, más grande y sin doblez ---------- */
function copaLejana(g, filas, k, esc) {
  const P = g.attributes.position.array, N = g.attributes.normal.array, V = g.attributes.uv.array, A = g.attributes.aF.array, per = filas * 2, n = Math.floor(P.length / 3 / per), out = { p: [], n: [], u: [], a: [], i: [] };
  for (let c = 0; c < n; c += k) {
    const b = c * per, q = [b, b + 1, b + per - 1, b + per - 2], m = [0, 1, 2].map((j) => q.reduce((s, v) => s + P[v * 3 + j], 0) / 4), o = out.p.length / 3;
    for (const v of q) { for (let j = 0; j < 3; j++) { out.p.push(m[j] + (P[v * 3 + j] - m[j]) * esc); out.n.push(N[v * 3 + j]); } out.u.push(V[v * 2], V[v * 2 + 1]); out.a.push(A[v * 2], A[v * 2 + 1]); }
    out.i.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
  const r = new THREE.BufferGeometry(); r.setAttribute('position', new THREE.Float32BufferAttribute(out.p, 3)); r.setAttribute('normal', new THREE.Float32BufferAttribute(out.n, 3)); r.setAttribute('uv', new THREE.Float32BufferAttribute(out.u, 2)); r.setAttribute('aF', new THREE.Float32BufferAttribute(out.a, 2)); r.setIndex(out.i); return r;
}

/* ---------- Árboles de muy lejos: una foto de cada uno, sacada al cargar ---------- */
const FOTOS = ['h0', 'h1', 'h2', 'h3', 'h4', 'ph0', 'ph1', 'ph2'], CAPF = 1500;
class Fotos {
  constructor(scene) {
    this.rt = new THREE.WebGLRenderTarget(1024, 512, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, anisotropy: 2 }); this.caja = FOTOS.map(() => new THREE.Vector4(10, 0, 0, 0));
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    this.a = new THREE.InstancedBufferAttribute(new Float32Array(CAPF * 4), 4); this.b = new THREE.InstancedBufferAttribute(new Float32Array(CAPF * 2), 2); for (const [k, v] of [['iA', this.a], ['iB', this.b]]) { v.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, v); } g.instanceCount = 0;
    const m = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...U, tA: { value: this.rt.texture }, uCaja: { value: this.caja } },
      vertexShader: GLOB + 'attribute vec4 iA;attribute vec2 iB;uniform vec4 uCaja[8];varying vec2 vU;varying vec3 vW;varying float vV,vAl;void main(){int k=int(iB.x+.5);vec4 c=uCaja[k];vec2 d=normalize(cameraPosition.xz-iA.xz);float s=c.x*iA.w;vec3 p=vec3(iA.x+d.y*position.x*s,iA.y+c.y*iA.w+position.y*s,iA.z-d.x*position.x*s);float f=iB.y>.5?-1.:1.;vU=vec2((mod(iB.x,4.)+.5+position.x*f*.98)/4.,(floor(iB.x/4.+.01)+.01+position.y*.98)/2.);vV=fract(iB.y*2.);vAl=position.y;vW=p;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}',
      fragmentShader: GLOB + 'uniform sampler2D tA;varying vec2 vU;varying vec3 vW;varying float vV,vAl;' + FOG + `
        void main(){vec4 t=texture2D(tA,vU);if(t.a<.42)discard;vec3 c=t.rgb/t.a*mix(vec3(.78,.86,.74),vec3(1.2,1.1,.96),vV)*mix(.38,1.,smoothstep(.0,.62,vAl));
          vec3 v=normalize(vW-cameraPosition);float s=dot(v,uSunDir);c*=uLuz*(.78-.34*s)+uSunCol*.42*max(0.,.55-.45*s)*smoothstep(-.02,.2,uSunDir.y);gl_FragColor=vec4(haze(c,vW),1.);}` });
    this.m = new THREE.Mesh(g, m); this.m.frustumCulled = false; scene.add(this.m); this.n = 0;
  }
  sacar(renderer, scene) { // de costado, con la luz del mediodía
    const s = new THREE.Scene(); s.fog = scene.fog; s.environment = scene.environment; const L = new THREE.DirectionalLight(0xfff0dc, 4.2); L.position.set(0.5, 1.4, 1.2); s.add(L); const cam = new THREE.OrthographicCamera(-1, 1, 1, 0, 0.1, 200); cam.layers.enableAll();
    const v = { uFogD: 0, uShadow: 0 }; for (const k in v) { const q = U[k].value; U[k].value = v[k]; v[k] = q; } const col = renderer.getClearColor(new THREE.Color()), al = renderer.getClearAlpha(), ac = renderer.autoClear; renderer.setClearColor(0, 0); renderer.setRenderTarget(this.rt); renderer.clear(); renderer.autoClear = false;
    FOTOS.forEach((id, k) => {
      const h = FIELD.find((f) => f.id === id).m, w = FIELD.find((f) => f.id === id.replace('h', 'm')).m, B = new THREE.Box3(); s.children.length = 1;
      for (const m of [h, w]) { m.geometry.computeBoundingBox(); B.union(m.geometry.boundingBox); const i = new THREE.InstancedMesh(m.geometry, m.material, 1); i.setMatrixAt(0, new THREE.Matrix4()); i.frustumCulled = false; s.add(i); }
      const y0 = Math.max(-0.4, B.min.y), S = Math.max(B.max.y - y0, 2 * Math.max(-B.min.x, B.max.x)); this.caja[k].set(S, y0, 0, 0); Object.assign(cam, { left: -S / 2, right: S / 2, top: y0 + S, bottom: y0 }); cam.position.set(0, 0, 60); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
      this.rt.viewport.set((k % 4) * 256, Math.floor(k / 4) * 256, 256, 256); this.rt.scissor.copy(this.rt.viewport); this.rt.scissorTest = true; renderer.setRenderTarget(this.rt); renderer.render(s, cam);
    });
    this.rt.viewport.set(0, 0, 1024, 512); this.rt.scissorTest = false; renderer.setRenderTarget(null); renderer.setClearColor(col, al); renderer.autoClear = ac; for (const k in v) U[k].value = v[k];
  }
  poner(e, M, k, i) { if (this.n >= CAPF) return; const s = Math.hypot(M[k], M[k + 1], M[k + 2]); this.a.setXYZW(this.n, M[k + 12], M[k + 13], M[k + 14], s); this.b.setXY(this.n++, e.foto, ((i * 0.618) % 1) * 0.98); }
  listo() { const g = this.m.geometry; g.instanceCount = this.n; this.m.visible = this.n > 0; for (const [a, k] of [[this.a, 4], [this.b, 2]]) { a.clearUpdateRanges(); a.addUpdateRange(0, this.n * k); a.needsUpdate = true; } }
}

/* ---------- Recorte: por cuadro solo viaja a la placa lo que está cerca y adelante ---------- */
const matrices = (n) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * 16), 16); a.setUsage(THREE.DynamicDrawUsage); return a; };
export class Campo {
  constructor(scene) {
    this.fotos = new Fotos(scene); this.lejos2 = T.cerca * 2 + 22; this.trozos = new Map(); this.id = {};
    this.e = FIELD.map(({ m, list, leaves, thin, id, trunk }) => {
      const g = m.geometry; if (!g.boundingSphere) g.computeBoundingSphere(); const s = g.boundingSphere, tris = g.index.count / 3, foto = FOTOS.indexOf(id), arbol = !!(leaves || thin || /^p[hm]/.test(id)), n = list.length, cap = id ? Math.max(n, arbol ? 220 : /^[gl]/.test(id) ? T.grass >> 1 : 900) : Math.max(1, n);
      m.instanceMatrix = matrices(cap); m.count = 0; const o = { m, id, trunk, r: s.radius + Math.hypot(s.center.x, s.center.z), rad: s.radius, tris, arbol, foto, cap, near: 1e9, lejos: null, a: 0, b: 0, solo: /^[mp]m?\d/.test(id || '') && foto < 0 };
      const l = leaves === 3 || (leaves && tris > 2500) ? copaLejana(g, leaves, 3, 1.62) : thin;
      if (l) { o.near = T.cerca; o.capL = Math.max(n, id ? 460 : 0); const L = depthFor(new THREE.InstancedMesh(l, m.material, 1)); L.instanceMatrix = matrices(o.capL); L.count = 0; L.castShadow = m.castShadow; L.receiveShadow = true; L.frustumCulled = false; L.layers.mask = m.layers.mask; scene.add(L); o.lejos = L; }
      if (id) this.id[id] = o; return o;
    });
    const L = new Map(); FIELD.forEach((f, k) => f.list.forEach((M) => { const c = clave(...parche(M.elements[12], M.elements[14])); if (!L.has(c)) L.set(c, new Map()); const q = L.get(c), e = this.e[k]; if (!q.has(e)) q.set(e, []); q.get(e).push(M); }));
    for (const [c, q] of L) this.agregar(c, q); this.ultima = null;
  }
  agregar(c, L) {
    const t = this.trozos.get(c) || { x: (Math.floor(c / 1000) - 500) * PX - 62 + PX / 2, z: (c % 1000 - 500) * PZ - 33 + PZ / 2, g: [] };
    for (const [e, list] of L) {
      const n = list.length, M = new Float32Array(n * 16), R = new Float32Array(n), D = new Float32Array(n);
      list.forEach((x, i) => { M.set(x.elements, i * 16); const q = x.elements, k = Math.hypot(q[0], q[1], q[2]); R[i] = e.r * k; D[i] = e.arbol ? 400 : Math.min(T.lejos * 70, clamp(T.lejos * e.rad * k / (0.02 * Math.max(0.5, Math.sqrt(e.tris / 150))), 6, 400)); }); t.g.push({ e, M, R, D, n, max: Math.max(...D), del: L.del });
    }
    this.trozos.set(c, t); this.ultima = null; return t;
  }
  quitar(c) { const t = this.trozos.get(c); if (!t) return; t.g = t.g.filter((g) => !g.del); if (!t.g.length) this.trozos.delete(c); this.ultima = null; }
  despejar(x, y, z, r) { const t = this.trozos.get(clave(...parche(x, z))); for (const g of t?.g || []) if (!g.e.arbol && !g.e.m.geometry.userData.roca) for (let i = 0; i < g.n; i++) { const k = i * 16; if (Math.abs(g.M[k + 12] - x) < r && Math.abs(g.M[k + 14] - z) < r && Math.abs(g.M[k + 13] - y) < 1.2) g.D[i] = -1e9; } }
  poner(m, n) { m.count = n; m.visible = n > 0; if (!n) return; const a = m.instanceMatrix; a.clearUpdateRanges(); a.addUpdateRange(0, n * 16); a.needsUpdate = true; }
  volcar() { for (const o of this.e) { this.poner(o.m, o.a); if (o.lejos) this.poner(o.lejos, o.b); } this.fotos.listo(); }
  vaciar() { for (const o of this.e) o.a = o.b = 0; this.fotos.n = 0; }
  cerca(p, radio) { const l = []; for (const t of this.trozos.values()) { t.d = Math.hypot(Math.max(0, Math.abs(p.x - t.x) - PX / 2), Math.max(0, Math.abs(p.z - t.z) - PZ / 2)); if (t.d < radio) l.push(t); } return l.sort((a, b) => a.d - b.d); }
  // Lo que da sombra alrededor de p, con las copas livianas
  sombra(p, radio) {
    this.vaciar(); for (const t of this.cerca(p, radio)) for (const { e, M, R, D, n } of t.g) {
      if (!e.m.castShadow) continue; const B = e.lejos || e.m, cap = e.lejos ? e.capL : e.cap, A = B.instanceMatrix.array, lim = e.arbol ? radio : 26;
      for (let i = 0; i < n; i++) { const k = i * 16; if (D[i] < 0 || Math.hypot(M[k + 12] - p.x, M[k + 14] - p.z) - R[i] > lim) continue; const w = e.lejos ? e.b : e.a; if (w >= cap) break; if (e.lejos) e.b++; else e.a++; A.set(M.subarray(k, k + 16), w * 16); }
    }
    this.volcar(); this.ultima = null;
  }
  recortar(p, yaw, fov, aspect = 1, pitch = 0) {
    const u = this.ultima; if (u && Math.hypot(p.x - u.x, p.z - u.z) < 0.6 && Math.abs(Math.sin((yaw - u.yaw) / 2)) < 0.03 && Math.abs(pitch - u.pitch) < 0.12) return;
    this.ultima = { x: p.x, z: p.z, yaw, pitch }; this.vaciar();
    const tv = Math.tan((fov / 2 + 4) * Math.PI / 180), fw = Math.cos(pitch) - Math.sin(Math.abs(pitch)) * tv, half = fw < 0.12 || fov > 170 || fov < 10 ? 4 : Math.atan(tv * aspect / fw) + 0.12;
    const fx = -Math.sin(yaw), fz = -Math.cos(yaw), all = half > 1.5, ch = Math.cos(half), sh = Math.sin(half), fuera = (dx, dz, r) => Math.abs(dx * fz - dz * fx) * ch - (dx * fx + dz * fz) * sh > r;
    for (const t of this.cerca(p, VISTA)) {
      if (!all && t.d > 0 && fuera(t.x - p.x, t.z - p.z, 38)) continue;
      for (const { e, M, R, D, n, max } of t.g) {
        if (t.d > max + e.r * 2) continue; const { near, foto } = e, A = e.m.instanceMatrix.array, B = e.lejos?.instanceMatrix.array, l2 = e.id && e.arbol ? this.lejos2 : 1e9;
        for (let i = 0; i < n; i++) {
          const k = i * 16, dx = M[k + 12] - p.x, dz = M[k + 14] - p.z, r = R[i], d = Math.sqrt(dx * dx + dz * dz), lim = D[i]; if (d - r > lim || (!all && d > r && fuera(dx, dz, r))) continue;
          if (d > l2) { if (foto >= 0 && d < VISTA) this.fotos.poner(e, M, k, i + t.x); continue; }
          const lejos = B && d > near + r * 0.3; if (lejos ? e.b >= e.capL : e.a >= e.cap) continue; const X = lejos ? B : A, w = (lejos ? e.b++ : e.a++) * 16, s = lim < 390 ? clamp((lim + r - d) / (lim * 0.18)) : 1;
          for (let j = 0; j < 16; j++) X[w + j] = j < 11 ? M[k + j] * s : M[k + j];
        }
      }
    }
    this.volcar();
  }
}

/* ---------- Parches ---------- */
export class Monte {
  constructor(scene, campo, mat) { Object.assign(this, { scene, campo, mat, h: new Map(), p: new Map(), alNacer: null, alMorir: null, claros: [], aldeas: CAMPOS.map((c) => ({ x: c.x, z: c.z, r: c.r + 1.5 })) }); }
  alturas(i, j) { // grilla de 1 m con un borde extra para las normales
    const c = clave(i, j); let A = this.h.get(c); if (A) return A; A = new Float32Array((PX + 3) * (PZ + 3)); const x0 = i * PX - 63, z0 = j * PZ - 34; for (let b = 0, o = 0; b < PZ + 3; b++) for (let a = 0; a < PX + 3; a++) A[o++] = height(x0 + a, z0 + b);
    this.h.set(c, A); return A;
  }
  altura(x, z) {
    const [i, j] = parche(x, z), A = this.alturas(i, j), u = x + 62 - i * PX, v = z + 33 - j * PZ, a = Math.min(PX - 1, Math.floor(u)), b = Math.min(PZ - 1, Math.floor(v)), f = u - a, g = v - b, W = PX + 3, h = (p, q) => A[(b + q + 1) * W + a + p + 1];
    return f + g < 1 ? h(0, 0) + (h(1, 0) - h(0, 0)) * f + (h(0, 1) - h(0, 0)) * g : h(1, 1) + (h(0, 1) - h(1, 1)) * (1 - f) + (h(1, 0) - h(1, 1)) * (1 - g);
  }
  tierra(i, j) {
    const A = this.alturas(i, j), W = PX + 3, n = (PX + 1) * (PZ + 1), P = [], N = [], F = [], I = [], x0 = i * PX - 62, z0 = j * PZ - 33, v = vec();
    const punto = (a, b, baja) => { const o = (b + 1) * W + a + 1; P.push(x0 + a, A[o] - baja, z0 + b); v.set(A[o - 1] - A[o + 1], 2, A[o - W] - A[o + W]).normalize(); N.push(v.x, v.y, v.z); F.push(0.22 * smooth(3, 9, A[o]) + 0.12, 0); return P.length / 3 - 1; };
    for (let b = 0; b <= PZ; b++) for (let a = 0; a <= PX; a++) punto(a, b, 0);
    for (let b = 0; b < PZ; b++) for (let a = 0; a < PX; a++) { const k = b * (PX + 1) + a; I.push(k, k + PX + 1, k + 1, k + 1, k + PX + 1, k + PX + 2); }
    const borde = (L) => { let q = -1, k0 = -1; for (const [a, b] of L) { const k = b * (PX + 1) + a, w = punto(a, b, 0.7); if (q >= 0) I.push(k0, q, k, k, q, w, k0, k, q, k, w, q); q = w; k0 = k; } }; // faldón que tapa las juntas
    const R = (m) => Array.from({ length: m + 1 }, (_, k) => k); borde(R(PX).map((a) => [a, 0])); borde(R(PX).map((a) => [a, PZ])); borde(R(PZ).map((b) => [0, b])); borde(R(PZ).map((b) => [PX, b]));
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('aF', new THREE.Float32BufferAttribute(F, 2)); g.setIndex(I); g.computeBoundingSphere();
    const m = new THREE.Mesh(g, this.mat); m.receiveShadow = true; this.scene.add(m); return m;
  }
  nacer(i, j) {
    const c = clave(i, j), valle = enValle(i, j), q = { c, i, j, malla: valle ? null : this.tierra(i, j), troncos: [] }, L = new Map(), r = rng(((i + 77) * 73856093) ^ ((j + 31) * 19349663)); L.del = true;
    const x0 = i * PX - 62, z0 = j * PZ - 33, pon = (id, M) => { const e = this.campo.id[id]; if (!L.has(e)) L.set(e, []); L.get(e).push(M); }, y = (x, z) => (valle ? height(x, z) : this.altura(x, z));
    const vedado = (x, z, m) => { if (valle && z < 37 && Math.abs(x) < 50) return true; if (j < 0 && i >= 0 && i < 4) return true; if (this.aldeas.some((q) => Math.hypot(q.x - x, q.z - z) < q.r + m) || (m < 0 && this.claros.some((q) => Math.hypot(q.x - x, q.z - z) < q.r))) return true; const [ax, az] = avionLocal(x, z); return Math.abs(ax) < 6 + m && az > -14 - m && az < 34 + m; }; // el valle ya trae lo suyo; lugar para los restos del avión
    const claro = (x, z) => smooth(0.12, 0.34, fbm2(x * 0.021 + 40, z * 0.021 - 9, 2)); // claros naturales, por donde se camina más fácil
    for (let b = 0; b < 7; b++) for (let a = 0; a < 6; a++) {
      const x = x0 + (a + r.range(0.12, 0.88)) * PX / 6, z = z0 + (b + r.range(0.12, 0.88)) * PZ / 7, u = r(), s0 = r(), yaw = r() * 6.28, si = r(); if (vedado(x, z, 1.5) || si < 0.1 + 0.62 * claro(x, z)) continue; const d = waterD(x, z); if (d < 1.4) continue;
      const palma = u > (d < 9 ? 0.72 : 0.88), k = palma ? (s0 < 0.4 ? 'p0' : s0 < 0.7 ? 'p2' : 'p1') : u < 0.2 ? '0' : u < 0.4 ? '1' : u < 0.54 ? '2' : u < 0.66 ? '3' : '4', s = palma ? lerp(0.85, 1.25, r()) : k === '4' ? lerp(0.75, 1.35, s0) : lerp(0.9, 1.5, s0 * s0) * (s0 > 0.955 ? 1.3 : 1), M = matriz(x, y(x, z) - 0.25 * s, z, s, yaw);
      const [h, m] = palma ? ['ph' + k[1], 'pm' + k[1]] : ['h' + k, 'm' + k]; pon(h, M); pon(m, M); const f = FIELD.find((w) => w.id === m); q.troncos.push({ x, y: y(x, z) - 0.25, z, r: f.trunk * s * 1.15, h: f.tall * s, golpes: 0, palma, chico: k === '4' });
    }
    // arbolitos nuevos: finos, para voltear de dos hachazos
    { const f = FIELD.find((w) => w.id === 'm4'); for (let k = 0; k < 5; k++) { const x = x0 + r() * PX, z = z0 + r() * PZ, s = r.range(0.42, 0.72), yaw = r() * 6.28; if (vedado(x, z, 1) || waterD(x, z) < 1.6 || q.troncos.some((t) => Math.hypot(t.x - x, t.z - z) < t.r + 1.4)) continue; const M = matriz(x, y(x, z) - 0.1, z, s, yaw); pon('h4', M); pon('m4', M); q.troncos.push({ x, y: y(x, z) - 0.1, z, r: f.trunk * s * 1.15, h: f.tall * s, golpes: 0, palma: false, chico: true }); } }
    // sotobosque: más cerrado contra el agua y en manchones
    const zona = (x, z, f, o) => noise2(x * f + o, z * f - o), tupido = (x, z) => 0.3 + 0.45 * smooth(-0.2, 0.4, zona(x, z, 0.09, 4)), sembrar = (n, ids, sMin, sMax, dens, inc, pad = 0.4, baja = 0.03) => { for (let k = 0; k < n; k++) { const x = x0 + r() * PX, z = z0 + r() * PZ, u = r(), s = lerp(sMin, sMax, Math.pow(r(), 1.4)), yaw = r() * 6.28; if (vedado(x, z, -1.6)) continue; const d = waterD(x, z); if (d < pad || u > dens(x, z, d)) continue; pon(ids[k % ids.length], matriz(x, y(x, z) - baja, z, s, yaw, inc, r)); } };
    sembrar(T.ferns * 0.5, ['f0', 'f1'], 0.6, 1.7, (x, z) => tupido(x, z), 0.12);
    sembrar(T.broad * 0.42, ['v0'], 0.9, 1.8, (x, z, d) => smooth(0, 0.4, zona(x, z, 0.12, 9)) + 0.5 * smooth(9, 2, d), 0.1);
    sembrar(T.broad * 0.6, ['v1'], 0.7, 1.5, (x, z, d) => tupido(x, z) + 0.3 * smooth(9, 2, d), 0.12);
    sembrar(T.bushes * 0.5, ['b0', 'b1'], 0.5, 1.9, (x, z, d) => 0.25 + 0.6 * smooth(-0.1, 0.4, zona(x, z, 0.1, 17)) + 0.4 * smooth(6, 1, d), 0.12);
    sembrar(T.cover * 0.5, ['y0', 'y1'], 0.18, 0.6, () => 0.75, 0.12);
    sembrar(T.litter * 0.5, ['l'], 0.1, 0.24, () => 0.9, 0.3, 0.2, -0.015);
    sembrar(T.grass * 0.05, ['g1', 'g0'], 0.8, 1.9, (x, z, d) => 0.9 * smooth(5, 1, d) + 0.8 * claro(x, z), 0.15, 0.25, 0);
    this.campo.agregar(c, L); this.p.set(c, q); this.alNacer?.(q); return q;
  }
  // Deja listos los parches cercanos; tope limita cuántos nacen por cuadro
  tick(p, tope = 1) {
    const [pi, pj] = parche(p.x, p.z), falta = []; for (let i = pi - 5; i <= pi + 5; i++) for (let j = pj - 4; j <= pj + 4; j++) { const d = Math.hypot(Math.max(0, Math.abs(p.x + 62 - (i + 0.5) * PX) - PX / 2), Math.max(0, Math.abs(p.z + 33 - (j + 0.5) * PZ) - PZ / 2)); if (d < VISTA && !this.p.has(clave(i, j))) falta.push([d, i, j]); }
    falta.sort((a, b) => a[0] - b[0]); for (const [, i, j] of falta.slice(0, tope)) this.nacer(i, j);
    for (const q of this.p.values()) if (Math.abs(q.i - pi) > 6 || Math.abs(q.j - pj) > 5) { this.campo.quitar(q.c); if (q.malla) { this.scene.remove(q.malla); q.malla.geometry.dispose(); } this.p.delete(q.c); if (this.h.size > 160) this.h.delete(q.c); this.alMorir?.(q); break; }
    return falta.length - tope;
  }
  *troncos(x, z) { const [i, j] = parche(x, z); for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++) { const q = this.p.get(clave(a, b)); if (q && x > a * PX - 65 && x < a * PX - 28 && z > b * PZ - 36 && z < b * PZ + 10) yield* q.troncos; } }
}
