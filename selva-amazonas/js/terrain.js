// Relieve: cauce, pradera, acantilado, meseta, rocas y mapa de flujo del agua.
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { T, FIELD, rng, noise2, fbm2, fbm3, facets3, clamp, lerp, smooth, vec } from './core.js';
import { bakeCliff } from './bake.js';
import { cliffMat, groundMat, rockMat, depthFor } from './materials.js';

/* ---------- Cauce ---------- */
const LARGO = T.game ? [[-27, 66, 6], [-18, 92, 5.4], [4, 118, 5.8], [12, 146, 6.4], [-4, 174, 7.4], [-14, 200, 9.5], [-12, 236, 15]] : []; // en el juego el arroyo sigue hasta el río grande
const RIVER = [[3, -18, 6], [4, -10, 4.1], [6.4, -2, 3.35], [7, 6, 3.35], [4.4, 13, 3.6], [-0.6, 19.5, 3.9], [-6.2, 26, 4.4], [-12.5, 34, 5.2], [-20, 48, 6.5], ...LARGO];
const cauce = (puntos, n) => { const curve = new THREE.CatmullRomCurve3(puntos.map(([x, z, w]) => vec(x, w, z))); return Array.from({ length: n + 1 }, (_, i) => { const p = curve.getPoint(i / n), t = curve.getTangent(i / n); const l = Math.hypot(t.x, t.z); return { x: p.x, z: p.z, w: p.y, tx: t.x / l, tz: t.z / l }; }); };
const RS = cauce(RIVER, T.game ? 260 : 140);
// Solo en el juego: el río grande y marrón que rodea el mapa en un meandro, y una cocha (brazo de río abandonado).
const GRANDE = T.game ? cauce([[-350, -130, 40], [-318, 0, 38], [-285, 110, 38], [-205, 205, 40], [-90, 250, 42], [50, 258, 42], [175, 222, 40], [262, 130, 38], [300, 20, 38], [330, -130, 40]], 110) : [];
const COCHA = T.game ? cauce([[92, 150, 7], [84, 122, 10], [98, 92, 11], [130, 80, 11.5], [158, 96, 10], [164, 124, 7]], 40) : [];
export const AVION = { x: -88, z: 116, rot: 0.55, y: 2.3 }; // donde cayó la cola
export function avionLocal(x, z) { const c = Math.cos(AVION.rot), s = Math.sin(AVION.rot), dx = x - AVION.x, dz = z - AVION.z; return [dx * c - dz * s, dx * s + dz * c]; }
// Campamentos del juego: el suelo se aplana. t: aldea de la tribu o campamento abandonado
export const CAMPOS = T.game ? [[-205, 88, 11, 'aldea'], [-160, 34, 11, 'aldea'], [57, 178, 11, 'aldea'], [212, 74, 11, 'aldea'], [-125, 74, 5, 'campamento'], [-60, 178, 5, 'campamento'], [46, 108, 5, 'campamento'], [125, 118, 5, 'campamento']].map(([x, z, r, t]) => ({ x, z, r, t })) : [];
let crudo = false;
export const POOL = { x: 2, z: -21, rx: 25, rz: 8.6 };
export const FALLS = [{ x: -13.5, w: 1.9, k: 0.55 }, { x: 2, w: 6.0, k: 1 }, { x: 17.5, w: 2.3, k: 0.62 }];

export function nearest(x, z, L = RS) {
  let b = 1e9, s = L[0];
  for (const p of L) { const d = (x - p.x) ** 2 + (z - p.z) ** 2; if (d < b) { b = d; s = p; } }
  return { d: Math.sqrt(b) - s.w, s };
}
const smin = (a, b, k) => { const h = clamp(0.5 + 0.5 * (b - a) / k); return lerp(b, a, h) - k * h * (1 - h); };
export function waterD(x, z) {
  const k = Math.hypot((x - POOL.x) / POOL.rx, (z - POOL.z) / POOL.rz), pool = (k - 1) * POOL.rz;
  let d = smin(nearest(x, z).d, pool, 4);
  if (T.game && (z > 60 || Math.abs(x) > 140)) d = Math.min(d, grandeD(x, z), nearest(x, z, COCHA).d);
  return d + fbm2(x * 0.17, z * 0.17, 3) * 1.7 + fbm2(x * 0.7 + 9, z * 0.7, 2) * 0.35;
}
export const grandeD = (x, z) => nearest(x, z, GRANDE).d;
export const flujoGrande = (x, z) => nearest(x, z, GRANDE);

/* ---------- Pradera ---------- */
export const CABIN = { x: -11, z: -0.5, rot: 0.38, y: 0.95 };
export const BRIDGE = { a: vec(1.0, 0, 6.0), b: vec(12.8, 0, 9.2) };
const TRAIL = [[-7.6, 4.2], [-4.5, 5.6], [-1.5, 6.3], [1.2, 6.1]], TRAIL2 = [[12.6, 9.1], [15.5, 10.6], [20, 14], [26, 20]];
const segD = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz)); return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t); };
export function trailD(x, z) { let d = 99; for (const P of [TRAIL, TRAIL2]) for (let i = 0; i < P.length - 1; i++) d = Math.min(d, segD(x, z, P[i], P[i + 1])); return d; }
export function cabinLocal(x, z) { const c = Math.cos(CABIN.rot), s = Math.sin(CABIN.rot), dx = x - CABIN.x, dz = z - CABIN.z; return [dx * c - dz * s, dx * s + dz * c]; }

export function cliffZ(x) { return -30 + 23 * Math.pow(Math.abs(x - 2) / 62, 2.5); }
export function height(x, z) {
  const d = waterD(x, z);
  if (d < 0) return -(T.game ? 2.3 + 3.4 * smooth(-5, -20, d) : 2.3) * (1 - Math.exp(d * 0.42)) + fbm2(x * 0.9, z * 0.9, 2) * 0.12 * clamp(-d);
  const bank = 0.95 * (1 - Math.exp(-d * 0.55));
  let h = bank + clamp(d / 5) * (fbm2(x * 0.11 + 3, z * 0.11, 4) * 1.1 + 0.12) + fbm2(x * 0.75, z * 0.75, 2) * 0.13 * clamp(d);
  const side = Math.max(0, Math.abs(x - 1) - 21) / 26;
  if (!T.game) h += Math.pow(side, 1.5) * 6.5;
  else { // el valle se abre al sur y a los lados hacia el monte bajo; al norte lo cierra una barranca
    h += Math.pow(Math.min(side, 1.6), 1.5) * 6.5 * smooth(118, 64, Math.abs(x)) * smooth(84, 46, z) * clamp(d / 4);
    const k = Math.max(smooth(44, 74, z), smooth(56, 96, Math.abs(x))) * clamp(d / 7);
    if (k > 0) h += k * (1.1 + 3.4 * smooth(6, 70, d) * (0.45 + fbm2(x * 0.017 + 5, z * 0.017, 3)) + fbm2(x * 0.06, z * 0.06 + 8, 3) * 1.5);
    const n = smooth(6, -15, z) * smooth(52, 66, Math.abs(x)) * smooth(2, 40, d); if (n > 0) h = lerp(h, 23 + fbm2(x * 0.05, z * 0.05, 3) * 4, n);
    if (Math.abs(x - AVION.x) < 34 && Math.abs(z - AVION.z) < 34) { const [ax, az] = avionLocal(x, z); h = lerp(h, AVION.y + fbm2(x * 0.3, z * 0.3, 2) * 0.12 - 0.5 * smooth(2.6, 0.6, Math.abs(ax)) * smooth(4, 14, az) * smooth(30, 22, az), smooth(16, 7, Math.hypot(ax * 1.25, Math.max(0, Math.abs(az - 4) - 13)))); }
  }
  const foot = T.game && Math.abs(x) > 62 ? 0 : smooth(7, 0, z - cliffZ(x)); h += foot * (1.6 + noise2(x * 0.3, z * 0.3) * 0.9) * clamp(d / 3);
  const [lx, lz] = cabinLocal(x, z), pad = smooth(7.5, 4.6, Math.hypot(lx, lz * 1.05)); h = lerp(h, CABIN.y, pad * clamp(d / 2));
  if (!crudo) for (const c of CAMPOS) { const q = Math.hypot(x - c.x, z - c.z); if (q > c.r + 9) continue; if (c.y === undefined) { crudo = true; c.y = 0; for (let i = 0; i < 8; i++) c.y += height(c.x + Math.cos(i * 0.785) * c.r * 0.6, c.z + Math.sin(i * 0.785) * c.r * 0.6) / 8; crudo = false; } h = lerp(h, c.y + fbm2(x * 0.4, z * 0.4, 2) * 0.10, smooth(c.r + 9, c.r, q)); }
  return Math.max(h, 0.02);
}

/* ---------- Acantilado ---------- */
const CX = 62; export const CLIFF_AMP = 2.7;
const notch = (x) => { let n = 0; for (const f of FALLS) n = Math.max(n, Math.exp(-(((x - f.x) / (f.w * 0.62)) ** 4))); return n; };
export const rimY = (x) => 20.6 + 1.5 * noise2(x * 0.085, 3.3) + 0.5 * noise2(x * 0.4, 8.1) - 1.25 * notch(x);
const Y0 = -2.6;
function wall(x, t) { // t: 0 pie, 1 borde
  const H = rimY(x), y = lerp(Y0, H, t);
  const macro = fbm3(x * 0.075, y * 0.11, 4.2, 3) * 4.2 + noise2(x * 0.21, y * 0.06) * 0.9;
  let rec = 0; for (const f of FALLS) rec = Math.max(rec, Math.exp(-(((x - f.x) / (f.w * 1.25)) ** 2)) * (1.1 + 0.8 * f.k));
  const ledge = 1.1 * smooth(0.36, 0.30, t + noise2(x * 0.12, 1) * 0.05) + 0.7 * smooth(0.70, 0.64, t + noise2(x * 0.1, 5) * 0.06);
  return vec(x, y, cliffZ(x) - t * 2.6 + macro - rec + ledge);
}
export const DIM = [CX * 2, 23.4];
let relief = null;
const _a = vec(), _b = vec();
export function cliffAt(x, t, disp = 1) {
  const p = wall(x, t), e = 0.4;
  _a.subVectors(wall(x + e, t), wall(x - e, t)); _b.subVectors(wall(x, Math.min(1, t + 0.02)), wall(x, Math.max(0, t - 0.02)));
  const n = vec().crossVectors(_a, _b).normalize(), r = relief((x + CX) / (2 * CX), t);
  return { p: p.addScaledVector(n, (r.h - 0.42) * CLIFF_AMP * disp), n, moss: r.moss };
}
export const rimZ = (x) => wall(x, 1).z;

function buildCliff() {
  relief = bakeCliff(...DIM);
  const [nx, ny] = T.cliffGrid, top = 16, W = nx + 1, rows = ny + top + 1;
  const P = new Float32Array(W * rows * 3), UV = new Float32Array(W * rows * 2), F = new Float32Array(W * rows * 2), idx = [];
  for (let j = 0; j < rows; j++) for (let i = 0; i < W; i++) {
    const x = -CX + (i / nx) * CX * 2, k = j * W + i, t = Math.min(1, j / ny), q = Math.max(0, j - ny) / top;
    const p = wall(x, t);
    if (q > 0) { const s = q * 1.5; p.z -= (Math.sin(Math.min(s, 1.57)) * 0.9 + Math.max(0, q - 0.2) * 9); p.y += (1 - Math.cos(Math.min(s * 1.6, 1.57))) * 0.35 + q * q * 1.1 + fbm2(x * 0.5, q * 5, 2) * 0.5 * q - notch(x) * 0.2 * (1 - q); }
    P.set([p.x, p.y, p.z], k * 3); UV.set([i / nx, t], k * 2); F.set([smooth(0.97, 1, t) * 0.75 + (q > 0 ? 0.25 : 0), 0], k * 2);
  }
  for (let j = 0; j < rows - 1; j++) for (let i = 0; i < nx; i++) { const a = j * W + i; idx.push(a, a + 1, a + W + 1, a, a + W + 1, a + W); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.BufferAttribute(UV, 2)); g.setAttribute('aF', new THREE.BufferAttribute(F, 2));
  g.setIndex(idx); g.computeVertexNormals();
  const m = depthFor(new THREE.Mesh(g, cliffMat(DIM, CLIFF_AMP))); m.castShadow = m.receiveShadow = true; m.frustumCulled = false;
  return m;
}

/* ---------- Mallas de suelo ---------- */
function grid(x0, x1, z0, z1, step, fn, skip) {
  const nx = Math.round((x1 - x0) / step), nz = Math.round((z1 - z0) / step), W = nx + 1, P = [], F = [], idx = [];
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = lerp(x0, x1, i / nx), z = lerp(z0, z1, j / nz); const r = fn(x, z); P.push(x, r[0], r[2] ?? z); F.push(r[1], 0); }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * W + i; if (!skip || !skip(P[a * 3], P[a * 3 + 2])) idx.push(a, a + W, a + 1, a + 1, a + W, a + W + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aF', new THREE.Float32BufferAttribute(F, 2));
  g.setIndex(idx); g.computeVertexNormals(); return g;
}
export function plateauY(x, z) {
  const back = rimZ(x) - z; return rimY(x) + 1.0 + smooth(4, 52, back) * 17 + fbm2(x * 0.07, z * 0.07, 3) * 2.2 * clamp(back / 14) - 0.35;
}

/* ---------- Rocas ---------- */
function rockGeo(seed, detail) {
  let g = new THREE.IcosahedronGeometry(1, detail); g.deleteAttribute('normal'); g.deleteAttribute('uv'); g = mergeVertices(g, 1e-4);
  const pos = g.attributes.position, n = pos.count, P0 = new Float32Array(n * 3), E = new Float32Array(n * 3), N0 = new Float32Array(n * 3), N1 = new Float32Array(n * 3);
  const soft = (d) => 1 + 0.32 * fbm3(d.x * 1.1 + seed, d.y * 1.1, d.z * 1.1, 2);
  const hard = (d) => {
    const w = fbm3(d.x * 1.7 + seed, d.y * 1.7, d.z * 1.7, 3) * 0.3;
    const a = facets3(d.x * 1.5 + w + seed * 3, d.y * 1.5 + w, d.z * 1.5, seed), b = facets3(d.x * 4.2 + w, d.y * 4.2 + seed, d.z * 4.2 + w, seed + 7);
    return soft(d) + (a.h - 0.5) * 0.36 + (b.h - 0.5) * 0.12 - Math.exp(-a.edge * 16) * 0.13 - Math.exp(-b.edge * 14) * 0.045 + fbm3(d.x * 6, d.y * 6 + seed, d.z * 6, 3) * 0.06;
  };
  const d = vec(), t1 = vec(), t2 = vec(), p = vec(), q = vec(), r = vec(), e = 0.02;
  const nor = (f, out, k) => {
    p.copy(d).multiplyScalar(f(d)); q.copy(d).addScaledVector(t1, e).normalize(); q.multiplyScalar(f(q)); r.copy(d).addScaledVector(t2, e).normalize(); r.multiplyScalar(f(r));
    q.sub(p); r.sub(p); q.cross(r).normalize(); if (q.dot(d) < 0) q.negate(); out.set([q.x, q.y, q.z], k * 3); return p;
  };
  for (let i = 0; i < n; i++) {
    d.fromBufferAttribute(pos, i).normalize(); t1.set(d.y, -d.x, 0); if (t1.lengthSq() < 1e-3) t1.set(0, d.z, -d.y); t1.normalize(); t2.crossVectors(d, t1);
    nor(soft, N0, i); const a = p.clone(); nor(hard, N1, i); P0.set([a.x, a.y, a.z], i * 3); E.set([p.x - a.x, p.y - a.y, p.z - a.z], i * 3);
  }
  g.setAttribute('position', new THREE.BufferAttribute(P0, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N0, 3));
  g.setAttribute('aE', new THREE.BufferAttribute(E, 3)); g.setAttribute('aN2', new THREE.BufferAttribute(N1, 3));
  return g;
}

export const RIVER_ROCKS = [
  [5.0, -8.4, 1.15], [8.7, -5.2, 0.9], [4.1, 0.6, 0.8], [9.6, 2.4, 0.85], [3.4, 11.4, 0.9], [7.7, 13.6, 1.05], [1.4, 15.8, 0.75], [-3.4, 18.8, 1.1], [2.2, 21.8, 0.9], [-9.0, 25.2, 1.15], [-4.6, 28.6, 1.0], [6.2, 5.0, 0.42],
  [-6.4, -22.6, 1.7], [-8.6, -20.6, 1.0], [10.4, -22.2, 1.55], [12.2, -19.6, 1.05], [-2.6, -25.2, 1.6], [6.8, -25.4, 1.75], [-10.4, -26.2, 1.25], [-16.8, -25.6, 1.4], [14.2, -26.0, 1.3], [21.0, -25.2, 1.5], [1.4, -14.2, 0.8], [-4.0, -14.8, 0.9], [9.6, -13.2, 1.1],
];
function buildRocks(scene) {
  const r = rng(404), mat = rockMat(), V = [1, 2, 3, 4, 5, 6, 7, 8].map((s, i) => rockGeo(s * 7.7, T.name === 'baja' ? 6 : i < 5 ? 12 : 6)), lists = V.map(() => []);
  const add = (x, y, z, s, sq = 0.72) => lists[s > 0.75 ? Math.floor(r() * 5) : 5 + Math.floor(r() * 3)].push(new THREE.Matrix4().compose(vec(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(r.range(-0.25, 0.25), r() * 6.28, r.range(-0.25, 0.25))), vec(s * r.range(0.85, 1.25), s * sq * r.range(0.85, 1.2), s * r.range(0.85, 1.25))));
  for (const [x, z, s] of RIVER_ROCKS) { const h = height(x, z); add(x, Math.max(h * 0.35, -0.55 * s) + s * 0.12, z, s); }
  for (let i = 0; i < 95; i++) { // pie del acantilado
    const x = r.range(-44, 48), z = cliffZ(x) + r.range(1.2, 6.5), s = Math.pow(r(), 1.8) * 1.9 + 0.5; if (FALLS.some((f) => Math.abs(x - f.x) < f.w * 0.8)) continue;
    add(x, Math.max(height(x, z), -0.6) + s * 0.1, z, s, 0.85);
  }
  for (let i = 0, k = 0; i < 4000 && k < 74; i++) { // orillas y pradera
    const x = r.range(-34, 34), z = r.range(-20, 36), d = waterD(x, z), [lx, lz] = cabinLocal(x, z);
    if (d < -0.4 || (d > 2.4 && r() < 0.965) || trailD(x, z) < 1.3 || Math.hypot(lx, lz) < 6.3) continue;
    const s = 0.16 + Math.pow(r(), 2.6) * 1.0; add(x, height(x, z) + s * 0.12, z, s); k++;
  }
  V.forEach((g, i) => { const m = depthFor(new THREE.InstancedMesh(g, mat, lists[i].length)); lists[i].forEach((M, k) => m.setMatrixAt(k, M)); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; scene.add(m); FIELD.push({ m, list: lists[i], rock: true }); });
  // guijarros
  const pg = rockGeo(3.1, 1), small = [], pb = new THREE.InstancedMesh(pg, mat, T.pebbles), M = new THREE.Matrix4(), q = new THREE.Quaternion(); let k = 0;
  for (let i = 0; i < 90000 && k < T.pebbles; i++) {
    const x = r.range(-26, 26), z = r.range(-18, 38), d = waterD(x, z); if (d < -0.7 || d > 1.5 * r() + 0.2 || noise2(x * 0.35, z * 0.35) < -0.15) continue;
    const s = 0.035 + Math.pow(r(), 3) * 0.17; q.setFromEuler(new THREE.Euler(0, r() * 6.28, 0)); M.compose(vec(x, height(x, z) + s * 0.15, z), q, vec(s * r.range(0.8, 1.4), s * 0.6, s)); pb.setMatrixAt(k++, M); small.push(M.clone());
  }
  pb.count = k; pb.receiveShadow = true; pb.frustumCulled = false; pb.layers.set(1); scene.add(pb); FIELD.push({ m: pb, list: small });
}

/* ---------- Paso 08 · mapa de flujo ---------- */
export const FLOW = { x0: -34, z0: -36, sx: 68, sz: 84, w: 272, h: 336 };
function buildFlow() {
  const { x0, z0, sx, sz, w, h } = FLOW, D = new Uint16Array(w * h * 4), H = THREE.DataUtils.toHalfFloat;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const x = x0 + ((i + 0.5) / w) * sx, z = z0 + ((j + 0.5) / h) * sz, { d, s } = nearest(x, z);
    const inR = smooth(1.5, -1.5, d) * smooth(-17, -11, z), mid = clamp(1 - Math.pow(clamp((d + s.w) / s.w), 3) * 0.8);
    let vx = s.tx * 1.25 * mid * (3.9 / s.w), vz = s.tz * 1.25 * mid * (3.9 / s.w), foam = 0;
    const mx = 3 - x, mz = -13 - z, ml = Math.hypot(mx, mz) + 1; let px = (mx / ml) * 0.34, pz = (mz / ml) * 0.34;
    for (const f of FALLS) {
      const cz = cliffZ(f.x) + 3.0, dx = Math.max(0, Math.abs(x - f.x) - f.w * 0.42) * Math.sign(x - f.x), dz = z - cz, r = Math.hypot(dx, dz);
      const k = Math.exp(-r / (3.2 + 3.2 * f.k)) * (1.1 + 1.0 * f.k); px += (dx / (r + 0.4)) * k; pz += (dz / (r + 0.4)) * k;
      foam = Math.max(foam, Math.exp(-((r / (1.8 + 2.4 * f.k)) ** 1.5)) * 1.1, Math.exp(-r / (3 + 4.2 * f.k)) * 0.62);
    }
    vx = lerp(px, vx, inR); vz = lerp(pz, vz, inR);
    for (const [rx, rz, rs] of RIVER_ROCKS) {
      const dx = x - rx, dz = z - rz, r = Math.hypot(dx, dz); if (r > rs * 4) continue;
      const nx = dx / (r + 1e-3), nz = dz / (r + 1e-3), k = smooth(rs * 2.4, rs * 0.9, r), vn = vx * nx + vz * nz; vx -= nx * vn * k; vz -= nz * vn * k;
      const sp = Math.hypot(vx, vz), al = (dx * vx + dz * vz) / (sp * r + 1e-3);
      foam = Math.max(foam, clamp(sp * 0.75) * (smooth(rs * 1.65, rs * 0.95, r) * 0.62 + smooth(rs * 3.6, rs, r) * Math.max(0, al) ** 3 * 0.46));
    }
    foam = Math.max(foam, inR * 0.17 * clamp(4.2 / s.w - 0.6));
    const o = (j * w + i) * 4; D[o] = H(vx); D[o + 1] = H(vz); D[o + 2] = H(foam); D[o + 3] = H(-Math.min(height(x, z), waterD(x, z) > 0 ? 9 : 9));
  }
  const t = new THREE.DataTexture(D, w, h, THREE.RGBAFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}

export async function buildTerrain(scene, tick) {
  const gm = groundMat();
  const low = new THREE.Mesh(grid(-62, 62, -33, 47, T.ground, (x, z) => { const [lx, lz] = cabinLocal(x, z); return [height(x, z), Math.max(smooth(1.25, 0.35, trailD(x, z) + noise2(x * 1.3, z * 1.3) * 0.3), smooth(5.6, 3.4, Math.hypot(lx, lz)) * 0.8)]; }, (x, z) => z < cliffZ(x) - 3), gm);
  low.receiveShadow = true; low.castShadow = true; low.frustumCulled = false; scene.add(low); await tick();
  const up = new THREE.Mesh(grid(-62, 62, 0, 60, 1.6, (x, s) => { const z = rimZ(x) - 5.5 - s; return [plateauY(x, z), 0, z]; }), gm);
  up.geometry.index.array.reverse(); up.geometry.computeVertexNormals(); up.receiveShadow = true; up.frustumCulled = false; scene.add(up);
  const cliff = buildCliff(); scene.add(cliff); await tick();
  buildRocks(scene); await tick();
  return { flow: buildFlow(), low, up, cliff };
}
