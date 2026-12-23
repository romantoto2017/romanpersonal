// Formas de lo que se construye y se tala: de las piezas de un plano a mallas, con un material por tipo de cosa.
import * as THREE from 'three';
import { T, U, Geo, tube, noise2, vec } from 'selva/core.js';
import { makeMat, barkMat, foliage, rockMat, depthFor } from 'selva/materials.js';
import { TX } from 'selva/bake.js';
import { plano } from './planos.js';

export const v3 = (a) => vec(a[0], a[1], a[2]);
// La oclusión de cada vértice lleva empaquetado un tono (0..7): en la corteza 3 es madera recién cortada y 7 la tapa con anillos.
export const CORTE = 6.9, TAPA = 14.9;
const M = {};
// Corteza que además sabe mostrar el corte
function madera() {
  const q = barkMat(), antes = q.onBeforeCompile;
  q.onBeforeCompile = (s) => { antes(s); s.vertexShader = s.vertexShader.replace('void main() {', 'varying float vCt;varying vec3 vLc;\nvoid main() {').replace('#include <project_vertex>', 'vCt=vHue;vLc=position;\n#include <project_vertex>'); s.fragmentShader = s.fragmentShader.replace('void main() {', 'varying float vCt;varying vec3 vLc;\nvoid main() {').replace('#include <color_fragment>', `
    { float cq=smoothstep(.14,.30,vCt),tp=step(.9,vCt),r=length(vU),z=texture2D(tZ,vLc.xz*.9+vLc.y*.35).x,fi=texture2D(tZ,vec2(vLc.x*2.6+vLc.z*2.1,vLc.y*.32)).x;
      vec3 fr=mix(vec3(.50,.315,.155),vec3(.66,.455,.25),fi)*(.78+.4*z);
      vec3 an=mix(vec3(.44,.27,.13),vec3(.64,.43,.23),.5+.5*sin(r*58.+z*7.))*mix(.80,1.06,smoothstep(.0,.7,r))*(.80+.35*z);an=mix(an,vec3(.10,.07,.045),smoothstep(.90,.95,r));
      diffuseColor.rgb=mix(diffuseColor.rgb,mix(fr,an,tp),cq); }`); };
  return q;
}
export function materiales() {
  if (M.tronco) return M; M.tronco = madera(); M.palo = barkMat();
  M.hoja = foliage(TX.palm, { flat: 0x5a7d38, flip: true, bend: 0.5, trans: 0.7, tint: [1.16, 1.02, 0.78] }); M.piedra = rockMat();
  const liso = (c, extra, side) => makeMat({ lambert: T.lambert, params: { color: 0xffffff, side: side || THREE.FrontSide }, uniforms: { tZ: { value: TX.noise } }, vPars: 'varying vec2 vU;\n', vPos: 'vU=uv;', fPars: 'uniform sampler2D tZ;varying vec2 vU;\n', fColor: `diffuseColor.rgb=${c};${extra}`, fRough: 'roughnessFactor=.95;' });
  M.cuerda = liso('vec3(.40,.30,.17)', 'diffuseColor.rgb*=.55+.6*smoothstep(-.6,.8,sin(vU.x*6.28+vU.y*260.));');
  M.tela = liso('vec3(.52,.49,.41)', 'float z=texture2D(tZ,vU*.35).x;diffuseColor.rgb*=(.62+.62*z)*(.92+.08*sin(vU.x*420.)*sin(vU.y*420.));', THREE.DoubleSide);
  M.fantasma = new THREE.MeshBasicMaterial({ color: 0xdff2cf, transparent: true, opacity: 0.36, depthWrite: false, side: THREE.DoubleSide }); M.fantasma.onBeforeCompile = (s) => Object.assign(s.uniforms, U);
  M.mal = M.fantasma.clone(); M.mal.color.set(0xff5a44); M.mal.onBeforeCompile = M.fantasma.onBeforeCompile; return M;
}

/* ---------- Piezas ---------- */

export function tronco(g, a, b, r, k, { punta, sides = 11 } = {}) {
  const L = a.distanceTo(b), n = punta ? 6 : 4, pts = [], o = k * 3.7; for (let i = 0; i <= n; i++) { const t = punta ? [0, 0.3, 0.6, 1 - 0.42 / L, 1 - 0.2 / L, 1][Math.min(i, 5)] : i / n; if (punta && i > 5) break; const p = a.clone().lerp(b, t); p.x += noise2(o, t * 2.4) * 0.012 * L; p.z += noise2(o + 9, t * 2.4) * 0.012 * L; pts.push(p); }
  const m = pts.length - 1; tube(g, pts, (i, th) => (punta && i === m ? 0.012 : punta && i === m - 1 ? r * 0.62 : r * (1 + 0.09 * noise2(o + Math.cos(th) * 1.6, i * 0.7 + Math.sin(th) * 1.6)) * (1 - 0.06 * i / m)), sides, { uScale: Math.max(1, Math.round(r * 6)), vScale: 0.42, v0: (k * 1.37) % 5, ao: (i) => (punta && i >= m - 1 ? CORTE : 0.85) });
  tapa(g, pts[0], pts[1], r, sides); if (!punta) tapa(g, pts[m], pts[m - 1], r * 0.94, sides);
}
function tapa(g, c, hacia, r, sides) { // rodaja con anillos en la punta
  const d = c.clone().sub(hacia).normalize(), x = vec(Math.abs(d.y) > 0.9 ? 1 : 0, Math.abs(d.y) > 0.9 ? 0 : 1, 0).cross(d).normalize(), y = vec().crossVectors(d, x), p = c.clone().addScaledVector(d, 0.004), o = g.v(p, d, 0, 0, 0, TAPA); let q = -1, k0 = -1;
  for (let s = 0; s <= sides; s++) { const a = s / sides * 6.2832, u = Math.cos(a), w = Math.sin(a), k = g.v(p.clone().addScaledVector(x, u * r).addScaledVector(y, w * r), d, u, w, 0, TAPA); if (q >= 0) g.tri(o, q, k); else k0 = k; q = k; } return k0;
}
const palo = (g, a, b, r, k) => { const pts = [0, 0.35, 0.7, 1].map((t) => { const p = a.clone().lerp(b, t), L = a.distanceTo(b); p.x += noise2(k * 2.3, t * 3) * 0.03 * L; p.z += noise2(k * 2.3 + 7, t * 3) * 0.03 * L; return p; }); tube(g, pts, (i) => r * (1.12 - 0.09 * i), 6, { uScale: 1, vScale: 0.9, v0: k * 0.31, cap: true, ao: () => 0.85 }); };
function hoja(g, q, k) { // tarjeta curva con nervadura
  const d = v3(q.d).normalize(), n = v3(q.nor); n.addScaledVector(d, -n.dot(d)).normalize(); const s = vec().crossVectors(d, n), N = 5; let a = null; const tn = 0.2 + 1.4 * ((k * 0.618) % 1);
  for (let i = 0; i <= N; i++) { const t = i / N, c = v3(q.p).addScaledVector(d, q.l * t).addScaledVector(n, 0.07 * q.l * Math.sin(t * 2.6) - 0.10 * q.l * t * t), f = [-1, 0, 1].map((e) => g.v(c.clone().addScaledVector(s, e * q.w * 0.62).addScaledVector(n, -Math.abs(e) * q.w * 0.16), n.clone().addScaledVector(s, e * 0.4).normalize(), 0.5 + e * 0.5, t, 0.012 * t, 0.62 + 0.38 * t + 2 * Math.floor(tn * 2))); if (a) for (const e of [0, 1]) g.quad(a[e], a[e + 1], f[e + 1], f[e]); a = f; }
}
export function piedra(g, p, r, k) { const A = 9, B = 6, z = vec(), id = []; for (let j = 0; j <= B; j++) for (let i = 0; i <= A; i++) { const u = (i % A) / A * 6.2832, w = j / B * Math.PI, d = vec(Math.sin(w) * Math.cos(u), Math.cos(w), Math.sin(w) * Math.sin(u)), e = 1 + 0.32 * noise2(d.x * 1.7 + k * 5.1, d.y * 1.7 + d.z * 1.3 + k); id.push(g.v(p.clone().add(d.clone().multiplyScalar(r * e).multiply(vec(1.12, 0.78, 1))), d.clone().multiply(vec(0.9, 1.2, 1)).normalize(), 0, 0, 0, 1, null, z)); } for (let j = 0; j < B; j++) for (let i = 0; i < A; i++) { const a = j * (A + 1) + i; g.quad(id[a], id[a + 1], id[a + A + 2], id[a + A + 1]); } }
function cuerda(g, q) {
  if (q.eje) { const e = v3(q.eje).normalize(), x = vec(Math.abs(e.y) > 0.9 ? 1 : 0, Math.abs(e.y) > 0.9 ? 0 : 1, 0).cross(e).normalize(), y = vec().crossVectors(e, x), pts = []; for (let i = 0; i <= 42; i++) { const a = i / 14 * 6.2832; pts.push(v3(q.p).addScaledVector(x, Math.cos(a) * q.r).addScaledVector(y, Math.sin(a) * q.r).addScaledVector(e, (i / 42 - 0.5) * 0.05)); } tube(g, pts, () => 0.009, 5, { vScale: 1 }); return; }
  const a = v3(q.a), b = v3(q.b), pts = []; for (let i = 0; i <= 10; i++) { const t = i / 10, p = a.clone().lerp(b, t); p.y -= Math.sin(t * Math.PI) * (q.cae || 0); pts.push(p); } tube(g, pts, () => 0.010, 5, { vScale: 1 });
}
function tela(g, q, k) { const [a, b, c, d] = q.q.map(v3), N = 7, id = [], P = (u, w) => { const p = a.clone().lerp(b, u).lerp(d.clone().lerp(c, u), w); p.y -= Math.sin(u * Math.PI) * Math.sin(w * Math.PI) * q.cae * 1.6; p.addScaledVector(nn, noise2(u * 4 + k, w * 4) * 0.02); return p; }, nn = b.clone().sub(a).cross(d.clone().sub(a)).normalize(); for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) { const u = i / N, w = j / N, p = P(u, w), n = P(u + 0.03, w).sub(p).cross(P(u, w + 0.03).sub(p)).normalize(); id.push(g.v(p, n, p.x + k, p.y + p.z * 0.7)); } for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const o = j * (N + 1) + i; g.quad(id[o], id[o + 1], id[o + N + 2], id[o + N + 1]); } }
function canoa(g, L = 2.1, W = 0.43, H = 0.46) { // casco ahuecado: afuera corteza, adentro madera labrada
  const N = 16, A = 9, filas = [[], []]; for (let i = 0; i <= N; i++) { const t = i / N * 2 - 1, e = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(t), 2.6)), 0.55), z = t * L, w = W * e + 0.012, alza = 0.16 * t * t * t * t; for (const c of [0, 1]) { const f = []; for (let k = 0; k <= A; k++) { const a = Math.PI * (k / A), x = Math.cos(a) * w * (c ? 0.84 : 1), y = H * (1 - Math.sin(a) * (c ? 0.86 : 1) * (0.55 + 0.45 * e)) + alza - 0.10, n = vec(Math.cos(a), -Math.sin(a) * 0.9, t * 0.5).normalize().multiplyScalar(c ? -1 : 1); f.push(g.v(vec(x, y, z), n, k / A * 2, z * 0.42, 0, c ? CORTE : 0.85)); } filas[c].push(f); } }
  for (const c of [0, 1]) for (let i = 0; i < N; i++) for (let k = 0; k < A; k++) { const f = filas[c], q = [f[i][k], f[i][k + 1], f[i + 1][k + 1], f[i + 1][k]]; c ? g.quad(...q) : g.quad(q[3], q[2], q[1], q[0]); }
  for (const k of [0, A]) for (let i = 0; i < N; i++) { const a = filas[0][i][k], b = filas[0][i + 1][k], c = filas[1][i + 1][k], d = filas[1][i][k]; k ? g.quad(a, b, c, d) : g.quad(d, c, b, a); }
}

/* ---------- De un plano a mallas ---------- */
const hechas = {}, m4 = new THREE.Matrix4(), e0 = new THREE.Euler();
// Por material: una geometría y, para cada pieza, hasta qué índice llega y cuántas unidades van gastadas.
export function forma(id, mod) {
  if (hechas[id]) return hechas[id]; const P = plano(id), out = [], piezas = {}; for (const q of P.p) (piezas[q.mat] ??= []).push(q);
  for (const mat in piezas) {
    const L = piezas[mat], cosas = L.filter((q) => q.cosa); let g, material, de = [], u = 0;
    if (cosas.length === L.length) { // copias de un objeto
      const o = mod.objeto(mat), h = o.isMesh ? o : o.getObjectByProperty('isMesh', true), s = h.geometry; material = h.material; const nv = s.attributes.position.count, ni = s.index.count, at = {}; for (const k of ['position', 'normal', 'uv']) at[k] = new Float32Array(L.length * s.attributes[k].array.length); const I = new Uint32Array(L.length * ni);
      L.forEach((q, i) => { m4.compose(v3(q.p), new THREE.Quaternion().setFromEuler(e0.set(q.inc || 0, q.yaw || 0, q.rol || 0, 'YXZ')), vec(1, 1, 1).multiplyScalar(q.esc || 1)); const c = s.clone().applyMatrix4(m4); for (const k in at) at[k].set(c.attributes[k].array, i * at[k].length / L.length); for (let j = 0; j < ni; j++) I[i * ni + j] = s.index.array[j] + i * nv; u += q.n; de.push([u, (i + 1) * ni]); });
      g = new THREE.BufferGeometry(); for (const k in at) g.setAttribute(k, new THREE.BufferAttribute(at[k], k === 'uv' ? 2 : 3)); g.setIndex(new THREE.BufferAttribute(I, 1));
    } else {
      const q0 = new Geo(); L.forEach((q, i) => { const k = i + id.length; if (q.canoa) canoa(q0); else if (mat === 'tronco') tronco(q0, v3(q.a), v3(q.b), q.r, k, q); else if (mat === 'palo') palo(q0, v3(q.a), v3(q.b), q.r, k); else if (mat === 'hoja') hoja(q0, q, k); else if (mat === 'piedra') piedra(q0, v3(q.p), q.r, k); else if (mat === 'cuerda') cuerda(q0, q); else tela(q0, q, k); u += q.n; de.push([u, q0.i.length]); });
      g = q0.build(); if (mat === 'piedra') g.setAttribute('aN2', g.attributes.normal); material = materiales()[mat];
    }
    g.computeBoundingSphere(); out.push({ mat, g, material, de, total: u, idx: g.index.count });
  }
  return hechas[id] = out;
}
export const malla = (g, material) => { const m = depthFor(new THREE.Mesh(g, material)); m.castShadow = m.receiveShadow = true; return m; };
// Comparte los vértices: solo cambia qué tramo se dibuja
export function tramo(g, a, n) { const q = new THREE.BufferGeometry(); for (const k in g.attributes) q.setAttribute(k, g.attributes[k]); q.setIndex(g.index); q.boundingSphere = g.boundingSphere; q.setDrawRange(a, n); return q; }
export function trozo(mod) { // un tronco cortado, para llevar al hombro o dejar en el piso
  const g = new Geo(); tronco(g, vec(-0.86, 0, 0), vec(0.86, 0, 0), 0.145, 3, { sides: 14 }); const m = malla(g.build(), materiales().tronco), o = new THREE.Group(); o.add(m); m.position.y = 0; mod.objetos.tronco = o;
}

