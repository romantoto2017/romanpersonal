// Carpintería: cabaña sobre pilotes con escalerita y faroles, y el puente de madera con barandas de soga.
import * as THREE from 'three';
import { U, Geo, tube, rng, lerp, clamp, noise2, vec } from './core.js';
import { TX } from './bake.js';
import { woodMat, thatchMat, plainMat, foliage, makeMat, depthFor } from './materials.js';
import { CABIN, BRIDGE, height } from './terrain.js';

const tint = (r, k = 1, warm = 0) => { const b = r.range(0.72, 1.18) * k; return new THREE.Color(b * (1 + warm), b * r.range(0.96, 1.02), b * r.range(0.9, 1.02)); };

// Tabla con cantos matados: los bordes atrapan luz y dejan de parecer cajas.
function board(g, r, a, b, w, h, up = vec(0, 1, 0), col = null, ch = 0.012) {
  const t = vec().subVectors(b, a), L = t.length(); t.normalize(); const s = vec().crossVectors(t, up).normalize(), u = vec().crossVectors(s, t).normalize(), W = w / 2, H = h / 2, c = Math.min(ch, W * 0.5, H * 0.5);
  const P = [[W, -H + c], [W, H - c], [W - c, H], [-W + c, H], [-W, H - c], [-W, -H + c], [-W + c, -H], [W - c, -H]], C = col || tint(r), uo = r() * 4, vo = r() * 9; let per = uo;
  for (let i = 0; i < 8; i++) {
    const p = P[i], q = P[(i + 1) % 8], n = s.clone().multiplyScalar(q[1] - p[1]).addScaledVector(u, -(q[0] - p[0])).normalize(), l = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const at = (o, k) => o.clone().addScaledVector(s, k[0]).addScaledVector(u, k[1]);
    g.quad(g.v(at(a, p), n, per, vo, 0, 1, C), g.v(at(b, p), n, per, vo + L, 0, 1, C), g.v(at(b, q), n, per + l, vo + L, 0, 1, C), g.v(at(a, q), n, per + l, vo, 0, 1, C)); per += l;
  }
  for (const [o, sg] of [[a, -1], [b, 1]]) { const n = t.clone().multiplyScalar(sg), k = P.map((p) => g.v(o.clone().addScaledVector(s, p[0]).addScaledVector(u, p[1]), n, uo + p[0], vo + p[1] * 0.3, 0, 1, C)); for (let i = 1; i < 7; i++) sg < 0 ? g.tri(k[0], k[i], k[i + 1]) : g.tri(k[0], k[i + 1], k[i]); }
}
function log(g, r, a, b, rad, { bend = 0.02, sides = 10, segs = 6, col = null } = {}) {
  const pts = [], L = a.distanceTo(b), o = r() * 50; for (let i = 0; i <= segs; i++) { const t = i / segs, p = a.clone().lerp(b, t); p.x += noise2(o, t * 2.5) * bend * L; p.z += noise2(o + 9, t * 2.5) * bend * L; pts.push(p); }
  tube(g, pts, (i, th) => rad * (1 + 0.08 * noise2(o + Math.cos(th) * 1.5, i * 0.6 + Math.sin(th) * 1.5)) * (1 - 0.1 * i / segs), sides, { color: col || tint(r, 0.92), cap: true, uScale: rad * 6.28, v0: r() * 7 });
}

function lantern(metal, glass, flame, p, s = 1) {
  const m = new THREE.Matrix4().makeTranslation(p.x, p.y, p.z).scale(vec(s, s, s)), add = (l, g) => l.push(g.applyMatrix4(m));
  add(metal, new THREE.CylinderGeometry(0.11, 0.125, 0.035, 14).translate(0, -0.2, 0)); add(metal, new THREE.CylinderGeometry(0.095, 0.095, 0.02, 14).translate(0, 0.13, 0));
  add(metal, new THREE.ConeGeometry(0.15, 0.11, 14, 1).translate(0, 0.195, 0)); add(metal, new THREE.CylinderGeometry(0.03, 0.045, 0.05, 10).translate(0, 0.265, 0)); add(metal, new THREE.TorusGeometry(0.05, 0.008, 6, 14).translate(0, 0.33, 0));
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.4; add(metal, new THREE.CylinderGeometry(0.0075, 0.0075, 0.33, 5).translate(Math.cos(a) * 0.098, -0.03, Math.sin(a) * 0.098)); }
  add(glass, new THREE.CylinderGeometry(0.078, 0.086, 0.3, 14, 1, true).translate(0, -0.03, 0)); add(flame, new THREE.SphereGeometry(0.034, 10, 8).scale(1, 1.75, 1).translate(0, -0.07, 0));
}

export async function buildWood(scene) {
  const r = rng(808), wM = woodMat(), lM = woodMat({ log: true, rough: 0.92 });
  const mesh = (parent, geo, mat, cast = true) => { const m = depthFor(new THREE.Mesh(geo, mat)); m.castShadow = cast; m.receiveShadow = true; parent.add(m); return m; };
  const { mergeGeometries } = await import('three/addons/utils/BufferGeometryUtils.js');
  const metal = [], glass = [], flame = [], lamps = [];

  /* ---------- Cabaña ---------- */
  const cab = new THREE.Group(); cab.position.set(CABIN.x, CABIN.y, CABIN.z); cab.rotation.y = CABIN.rot; cab.updateMatrixWorld(true); scene.add(cab);
  const W = new Geo(), G = new Geo(), F = 1.65, B = (a, b, w, h, up, c, ch) => board(W, r, vec(...a), vec(...b), w, h, up, c, ch);
  // pilotes, vigas y cruces
  for (const x of [-4, -1.35, 1.35, 4]) for (const z of [-3, 0.3, 3.2]) { const tall = z > 3 || z < -2; log(G, r, vec(x, -0.8, z), vec(x, tall && Math.abs(x) > 1 ? 3.95 : F - 0.12, z), 0.115, { bend: 0.012 }); }
  for (const z of [-3, 0.3, 3.2]) log(G, r, vec(-4.45, F - 0.24, z), vec(4.45, F - 0.24, z), 0.1, { bend: 0.006, segs: 8 });
  for (const z of [-3.05, 3.2]) log(G, r, vec(-4.9, 3.98, z), vec(4.9, 3.98, z), 0.085, { bend: 0.008, segs: 8 });
  for (const [a, b] of [[[-4, 0.05, 3.25], [-1.35, 1.35, 3.25]], [[4, 0.05, 3.25], [2.6, 1.3, 3.25]], [[4.05, 0.05, 3.2], [4.05, 1.35, 0.3]], [[4.05, 0.05, -3], [4.05, 1.35, 0.3]]]) log(G, r, vec(...a), vec(...b), 0.05, { bend: 0.012, sides: 7 });
  // piso
  for (let x = -4.25; x < 4.25; x += 0.172) { const j = r.range(-0.006, 0.006); B([x + 0.085, F - 0.03 + j, -3.25 + r.range(-0.04, 0.02)], [x + 0.085, F - 0.03 + j + r.range(-0.006, 0.006), 3.45 + r.range(-0.03, 0.06)], 0.163, 0.05, undefined, tint(r, 1.05)); }
  // paredes: tablas verticales con vanos
  const wall = (x0, z0, x1, z1, top, holes) => {
    const L = Math.hypot(x1 - x0, z1 - z0), dx = (x1 - x0) / L, dz = (z1 - z0) / L, out = vec(dz, 0, -dx); let s = 0;
    while (s < L - 0.02) {
      const w = Math.min(L - s, r.range(0.15, 0.23)), c = s + w / 2, x = x0 + dx * c, z = z0 + dz * c, cut = holes.find((h) => c > h[0] && c < h[1]), sp = cut ? [[F, cut[2]], [cut[3], top(c)]] : [[F, top(c)]], C = tint(r, 0.9, 0.02), o = r.range(-0.008, 0.008);
      for (const [y0, y1] of sp) if (y1 - y0 > 0.05) board(W, r, vec(x + out.x * o, y0, z + out.z * o), vec(x + out.x * o, y1 + r.range(-0.01, 0.01), z + out.z * o), w - 0.008, 0.045, out, C);
      s += w;
    }
  };
  const flat = () => 3.98, gable = (c) => 3.98 + Math.max(0, 1 - Math.abs(c - 2.15) / 2.6) * 1.75;
  const win = [[0.75, 1.85, 2.5, 3.38], [4.55, 5.65, 2.5, 3.38]], door = [2.72, 3.68, F, 3.55];
  wall(-3.2, 1.2, 3.2, 1.2, flat, [...win, door]); wall(3.2, -2.75, -3.2, -2.75, flat, [[2.6, 3.8, 2.5, 3.38]]);
  wall(3.2, 1.2, 3.2, -2.75, gable, [[1.4, 2.5, 2.5, 3.38]]); wall(-3.2, -2.75, -3.2, 1.2, gable, [[1.4, 2.5, 2.5, 3.38]]);
  for (const [x, z] of [[-3.2, 1.2], [3.2, 1.2], [-3.2, -2.75], [3.2, -2.75]]) log(G, r, vec(x, F, z), vec(x, 4.05, z), 0.085, { bend: 0.006 });
  const glow = [];
  const frame = (cx, cz, w, y0, y1, ang, sill = true) => { // marco, parteluz, postigos y luz interior
    const c = Math.cos(ang), s = Math.sin(ang), q = (u, y, o) => [cx + u * c + o * s, y, cz - u * s + o * c], out = vec(s, 0, c), D = tint(r, 0.62);
    B(q(-w / 2 - 0.05, y1 + 0.04, 0.05), q(w / 2 + 0.05, y1 + 0.04, 0.05), 0.07, 0.09, out.clone().cross(vec(0, 1, 0)).cross(out), D); if (sill) B(q(-w / 2 - 0.1, y0 - 0.03, 0.08), q(w / 2 + 0.1, y0 - 0.03, 0.08), 0.15, 0.05, undefined, D);
    for (const k of [-1, 1]) B(q(k * (w / 2 + 0.02), y0 - 0.02, 0.05), q(k * (w / 2 + 0.02), y1 + 0.02, 0.05), 0.08, 0.07, out, D);
    if (sill) { B(q(0, y0, 0.01), q(0, y1, 0.01), 0.035, 0.035, out, D); B(q(-w / 2, (y0 + y1) / 2, 0.01), q(w / 2, (y0 + y1) / 2, 0.01), 0.035, 0.035, undefined, D);
      for (const k of [-1, 1]) for (let i = 0; i < 3; i++) { const u = k * (w / 2 + 0.13 + i * 0.165), o = 0.06 + i * 0.05; B(q(u, y0 - 0.02, o), q(u, y1 + 0.02, o), 0.158, 0.03, out, tint(r, 0.72)); }
      const pg = new THREE.PlaneGeometry(w, y1 - y0); pg.rotateY(ang); pg.translate(...q(0, (y0 + y1) / 2, -0.06)); glow.push(pg); }
  };
  frame(-1.9, 1.2, 1.1, 2.5, 3.38, 0); frame(1.9, 1.2, 1.1, 2.5, 3.38, 0); frame(3.2, -0.75, 1.1, 2.5, 3.38, Math.PI / 2); frame(-3.2, -0.8, 1.1, 2.5, 3.38, -Math.PI / 2); frame(0, 1.2, 0.96, F, 3.55, 0, false);
  for (let i = 0; i < 5; i++) B([-0.38 + i * 0.19, F + 0.02, 1.19], [-0.38 + i * 0.19, 3.53, 1.19], 0.184, 0.04, vec(0, 0, 1), tint(r, 0.66)); for (const y of [2.0, 3.15]) B([-0.44, y, 1.23], [0.44, y, 1.23], 0.03, 0.11, undefined, tint(r, 0.55));
  // baranda
  const rail = (a, b) => {
    const A = vec(...a), Bv = vec(...b), L = A.distanceTo(Bv), n = Math.max(1, Math.round(L / 1.3)); for (let i = 0; i <= n; i++) { const p = A.clone().lerp(Bv, i / n); log(G, r, p, p.clone().setY(F + 1.0), 0.045, { bend: 0.006, sides: 8, segs: 3 }); }
    for (const [y, rd] of [[0.97, 0.042], [0.16, 0.03]]) log(G, r, A.clone().setY(F + y), Bv.clone().setY(F + y), rd, { bend: 0.005, sides: 8 });
    const m = Math.round(L / 0.17); for (let i = 1; i < m; i++) { const p = A.clone().lerp(Bv, i / m), q = p.clone(); log(G, r, p.setY(F + 0.15), q.setY(F + 0.97), 0.0165, { bend: 0.012, sides: 5, segs: 2 }); }
  };
  rail([-4.1, F, 3.32], [0.72, F, 3.32]); rail([2.28, F, 3.32], [4.1, F, 3.32]); rail([4.12, F, 3.3], [4.12, F, -3.1]); rail([-4.12, F, 3.3], [-4.12, F, -3.1]);
  // escalerita
  { const x0 = 0.86, x1 = 2.14, z0 = 3.5, z1 = 5.35, n = 7; for (const x of [x0, x1]) { B([x, F - 0.12, z0 - 0.05], [x, -0.12, z1 + 0.1], 0.06, 0.24, undefined, tint(r, 0.85)); }
    for (let i = 1; i < n; i++) { const t = i / n; B([x0 - 0.07, F * (1 - t) - 0.0, lerp(z0, z1, t)], [x1 + 0.07, F * (1 - t) + r.range(-0.008, 0.008), lerp(z0, z1, t)], 0.29, 0.052, undefined, tint(r, 1.02)); }
    for (const x of [x0 - 0.06, x1 + 0.06]) { log(G, r, vec(x, -0.2, z1), vec(x, 1.02, z1), 0.045, { bend: 0.01, sides: 8 }); log(G, r, vec(x, 0.62, (z0 + z1) / 2), vec(x, 1.75, (z0 + z1) / 2), 0.03, { sides: 7 }); log(G, r, vec(x, F + 0.98, z0 - 0.15), vec(x, 0.98, z1 + 0.06), 0.038, { bend: 0.008, sides: 8 }); } }
  // techo de paja: base combada + hileras superpuestas de flecos
  const RY = 6.25, RZ = 0.1, EZ = 4.25, EY = 3.62, RX = 5.05, roof = new Geo(), sg = new Geo();
  const slope = (x, t, sd, lift = 0) => { const sag = -0.16 * Math.sin(Math.PI * t) - 0.09 * Math.cos((x / RX) * 1.3) * (1 - t) + noise2(x * 0.8 + sd * 7, t * 3) * 0.06; const len = Math.hypot(EZ, RY - EY), ny = EZ / len, nz = (RY - EY) / len; return vec(x, lerp(RY, EY, t) + (sag + lift) * ny + 0.1, RZ + sd * (lerp(0, EZ, t) + (sag + lift) * nz)); };
  for (const sd of [-1, 1]) {
    const nx = 40, nt = 14, n = vec(0, EZ, sd * (RY - EY)).normalize(), k0 = roof.count; for (let j = 0; j <= nt; j++) for (let i = 0; i <= nx; i++) { const x = lerp(-RX, RX, i / nx); roof.v(slope(x, j / nt * 0.92, sd), n, x, j / nt * 5, 0, 1); }
    for (let j = 0; j < nt; j++) for (let i = 0; i < nx; i++) { const a = k0 + j * (nx + 1) + i, b = a + 1, c = a + nx + 2, d = a + nx + 1; sd > 0 ? roof.quad(a, d, c, b) : roof.quad(a, b, c, d); }
    const k1 = roof.count, nn = n.clone().negate(); for (let j = 0; j <= 1; j++) for (let i = 0; i <= 1; i++) roof.v(slope(lerp(-RX, RX, i), j * 0.92, sd, -0.2), nn, lerp(-RX, RX, i), j * 5, 0, 1); sd > 0 ? roof.quad(k1, k1 + 1, k1 + 3, k1 + 2) : roof.quad(k1, k1 + 2, k1 + 3, k1 + 1);
    const rows = 13; for (let j = 0; j < rows; j++) { const t0 = j / rows * 0.985, m = 15; for (let i = 0; i < m; i++) for (let q = 0; q < 2; q++) {
      const x = lerp(-RX - 0.06, RX + 0.06, (i + 0.5) / m) + r.range(-0.2, 0.2), w = r.range(0.85, 1.15), t1 = t0 + r.range(0.2, 0.27), l0 = 0.03 + q * 0.03, l1 = 0.13 + q * 0.06 + r.range(-0.03, 0.05), sh = r.range(-0.07, 0.07), ao = r.range(0.72, 1);
      const p = [[-0.5, t0, l0], [0.5, t0, l0], [0.5, t1, l1], [-0.5, t1, l1]].map(([u, t, l], k) => { const P = slope(x + u * w + (k > 1 ? sh : 0), Math.min(t, 1), sd, l); if (t > 1) { const e = (t - 1) * 5; P.y -= e * 0.82; P.z += sd * e * 0.42; } return P; });
      const nn2 = n.clone().add(vec(r.range(-0.15, 0.15), 0, r.range(-0.1, 0.1))).normalize(), u0 = r() < 0.5 ? 0 : 1, id = [[u0, 1], [1 - u0, 1], [1 - u0, 0.03], [u0, 0.03]].map(([u, v], k) => sg.v(p[k], nn2, u, v, k > 1 ? 0.004 : 0, k > 1 ? ao : ao * 0.72)); sg.quad(...id);
    } }
    for (const ex of [-1, 1]) for (let j = 0; j < 9; j++) { const t0 = j / 9, t1 = t0 + 0.15, P0 = slope(ex * RX, t0, sd, 0.07), P1 = slope(ex * RX, t1, sd, 0.07), dn = vec(ex * 0.18, -0.5, sd * 0.1), nn2 = vec(ex, 0.4, sd * 0.2).normalize(); const id = [[P0, 0, 1], [P1, 1, 1], [P1.clone().add(dn), 1, 0.03], [P0.clone().add(dn), 0, 0.03]].map(([p, u, v]) => sg.v(p, nn2, u, v, v < 0.5 ? 0.004 : 0, v < 0.5 ? 0.9 : 0.7)); sg.quad(...id); }
    for (let i = 0; i < 13; i++) { const x = lerp(-RX, RX, (i + 0.5) / 13), w = 1.0, y = RY + 0.24, id = [[x - w / 2, y, RZ - sd * 0.04, 0, 1], [x + w / 2, y, RZ - sd * 0.04, 1, 1], [x + w / 2, y - 0.62, RZ + sd * 0.82, 1, 0.03], [x - w / 2, y - 0.62, RZ + sd * 0.82, 0, 0.03]].map(([a, b, c, u, v]) => sg.v(vec(a, b + r.range(-0.03, 0.03), c), vec(0, 0.8, sd * 0.6), u, v, 0, 0.95)); sg.quad(...id); }
    for (const x of [-4.75, -2.4, 0, 2.4, 4.75]) log(G, r, vec(x, RY - 0.22, RZ + sd * 0.05), vec(x, EY - 0.28, RZ + sd * (EZ + 0.1)), 0.055, { bend: 0.004, sides: 7 });
  }
  log(G, r, vec(-5.0, RY - 0.18, RZ), vec(5.0, RY - 0.18, RZ), 0.08, { bend: 0.004 });
  // leña y vasija
  for (let j = 0; j < 4; j++) for (let i = 0; i < 6 - j; i++) log(G, r, vec(-3.95 + i * 0.19 + j * 0.095, F + 0.1 + j * 0.165, 1.55), vec(-3.95 + i * 0.19 + j * 0.095, F + 0.1 + j * 0.165, 2.25), 0.085, { bend: 0.01, sides: 8, segs: 2, col: tint(r, 1.15) });
  const pot = new THREE.LatheGeometry([[0, 0], [0.13, 0], [0.21, 0.12], [0.23, 0.24], [0.17, 0.38], [0.11, 0.44], [0.14, 0.5], [0.12, 0.5], [0.09, 0.44]].map(([x, y]) => new THREE.Vector2(x, y)), 22); pot.translate(3.6, F, 1.7);
  mesh(cab, pot, plainMat(0x7a3f24, { roughness: 0.8, side: THREE.DoubleSide }));
  mesh(cab, W.build(), wM); mesh(cab, G.build(), lM); mesh(cab, roof.build(), thatchMat());
  const sm = mesh(cab, sg.build(), foliage(TX.straw, { flat: 0x8f7647, tint: [0.92, 0.88, 0.80], rough: 0.95, trans: 0.18, bend: 0.8, samples: [6, 10], extra: 'float mz=texture2D(tZ,vW.xz*.085+vW.y*.03).x,m2=texture2D(tZ,vW.xz*.31).x;lc*=mix(vec3(.50,.50,.48),vec3(1.12,1.04,.92),smoothstep(.25,.75,mz*.7+m2*.35));lc=mix(lc,lc*vec3(.50,.72,.26)+vec3(.012,.026,.002),smoothstep(.50,.72,m2*.55+mz*.5)*.85*uTex);' })); sm.receiveShadow = true;
  const L2W = (x, y, z) => cab.localToWorld(vec(x, y, z));
  for (const x of [0.42, 2.58]) { const p = L2W(x, 3.2, 3.42); lantern(metal, glass, flame, p, 1.15); lamps.push(p); }
  for (const x of [0.42, 2.58]) log(G, r, vec(x, 3.98, 3.42), vec(x, 3.6, 3.42), 0.01, { sides: 5 });
  for (const x of [0.42, 2.58]) { const a = L2W(x, 3.98, 3.3), b = L2W(x, 3.56, 3.42); metal.push(new THREE.TubeGeometry(new THREE.LineCurve3(a, b), 1, 0.011, 5)); }

  /* ---------- Puente ---------- */
  const { a, b } = BRIDGE, bw = new Geo(), bl = new Geo(), rope = new Geo(), dir = vec(b.x - a.x, 0, b.z - a.z), BL = dir.length(); dir.normalize(); const sd = vec(-dir.z, 0, dir.x), ya = height(a.x, a.z) + 0.16, yb = height(b.x, b.z) + 0.16;
  const deck = (t) => a.clone().lerp(b, t).setY(lerp(ya, yb, t) + 0.62 * Math.sin(Math.PI * t) + 0.02 * Math.sin(t * 40));
  const N = Math.round(BL / 0.195); for (let i = 0; i <= N; i++) { const t = i / N, p = deck(t), tan = deck(Math.min(1, t + 0.01)).sub(deck(Math.max(0, t - 0.01))).normalize(), up = vec().crossVectors(sd, tan); if (up.y < 0) up.negate(); const o = r.range(-0.05, 0.05), hw = 0.78 + r.range(-0.05, 0.06), sk = r.range(-0.02, 0.02); if (r() < 0.025) continue;
    board(bw, r, p.clone().addScaledVector(sd, -hw + o).addScaledVector(dir, sk), p.clone().addScaledVector(sd, hw + o).addScaledVector(dir, -sk), 0.176, 0.052, up, tint(r, 1.0), 0.014); }
  for (const s of [-0.52, 0.52]) { const pts = []; for (let i = 0; i <= 22; i++) pts.push(deck(lerp(-0.03, 1.03, i / 22)).addScaledVector(sd, s).add(vec(0, -0.15, 0))); tube(bl, pts, () => 0.105, 9, { color: tint(r, 0.8), cap: true, uScale: 0.66 }); }
  const Pn = 6, posts = [[], []];
  for (let i = 0; i <= Pn; i++) { const t = i / Pn, p = deck(t), row = []; [-1, 1].forEach((s, k) => { const q = p.clone().addScaledVector(sd, s * 0.86), bed = Math.min(height(q.x, q.z), 0.6) - 0.6, top = q.clone().setY(p.y + 1.08 + r.range(-0.04, 0.06)); log(bl, r, vec(q.x + r.range(-0.05, 0.05), bed, q.z + r.range(-0.05, 0.05)), top, 0.074, { bend: 0.008, segs: 8 }); posts[k].push(top); row.push(q); }); log(bl, r, row[0].setY(p.y - 0.29).addScaledVector(sd, -0.16), row[1].setY(p.y - 0.29).addScaledVector(sd, 0.16), 0.068, { bend: 0.006 }); }
  for (const P of posts) for (const [dy, sag] of [[-0.09, 0.14], [-0.52, 0.11]]) { for (let i = 0; i < Pn; i++) { const pts = []; for (let k = 0; k <= 10; k++) { const t = k / 10, p = P[i].clone().lerp(P[i + 1], t); p.y += dy - sag * 4 * t * (1 - t); pts.push(p); } tube(rope, pts, (j, th) => 0.019 + 0.003 * Math.sin(th * 3 + j * 5), 6, { vScale: 1 }); } for (const q of P) { const c = q.clone().add(vec(0, dy, 0)), ring = []; for (let k = 0; k <= 12; k++) ring.push(c.clone().add(vec(Math.cos(k * 0.55) * 0.088, (k / 12 - 0.5) * 0.07, Math.sin(k * 0.55) * 0.088))); tube(rope, ring, () => 0.017, 5); } }
  const br = new THREE.Group(); scene.add(br); mesh(br, bw.build(), wM); mesh(br, bl.build(), lM);
  mesh(br, rope.build(), makeMat({ params: { color: 0xffffff }, vPars: 'varying vec2 vU;\n', vPos: 'vU=uv;', fPars: 'varying vec2 vU;\n', fColor: 'float tw=.5+.5*sin((vU.y*42.+vU.x*2.)*6.2831);diffuseColor.rgb=mix(vec3(.34,.27,.17),mix(vec3(.13,.095,.055),vec3(.40,.31,.19),tw),uTex);' }));
  { const p = posts[1][Pn], q = p.clone().add(vec(0.0, 0.02, 0)); for (const [pp, k] of [[posts[1][Pn], 1], [posts[0][Pn], 1]]) { const c = pp.clone().add(vec(0, 0.27, 0)); lantern(metal, glass, flame, c, 1.05); if (pp === p) lamps.push(q.setY(c.y)); void k; } }

  /* ---------- Paso 11 · emisivos ---------- */
  mesh(scene, mergeGeometries(metal.map((g) => (g.index ? g.toNonIndexed() : g))), plainMat(0x1d1a17, { roughness: 0.55, metalness: 0.6 }));
  const em = (base, hot, k, alpha = 1) => makeMat({ params: { color: base, transparent: alpha < 1, opacity: alpha, side: THREE.DoubleSide, roughness: 0.25 }, uniforms: { uHot: { value: new THREE.Color(...hot) } }, vPars: 'varying vec2 vU;\n', vPos: 'vU=uv;', fPars: 'uniform vec3 uHot;varying vec2 vU;\n', fEmis: `totalEmissiveRadiance+=uHot*uGlow*(${k});` });
  const fl = '(.93+.07*sin(uTime*7.3+vW.x*3.)*sin(uTime*11.1))';
  mesh(scene, mergeGeometries(flame), em(0x6b4a22, [30, 12.5, 3.2], fl), false);
  const gm = mesh(scene, mergeGeometries(glass), em(0x8d8168, [4.6, 1.95, 0.46], `${fl}*(.35+.9*(1.-abs(vU.y-.45)*1.6))`, 0.55), false); gm.renderOrder = 3;
  mesh(cab, mergeGeometries(glow), em(0x17120c, [1.75, 0.74, 0.20], '(.30+.95*smoothstep(1.,.1,length((vU-vec2(.5,.35))*vec2(1.2,1.1))))'), false);
  lamps.inside = L2W(0, 3.1, 0);
  return { lamps, cab };
}
