// Vegetación: árboles fractales (paso 02), tarjetas de hojas (paso 03) y siembra de la maleza.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { T, FIELD, Geo, tube, rng, noise2, fbm2, clamp, lerp, smooth, vec } from './core.js';
import { TX } from './bake.js';
import { foliage, barkMat, makeMat, depthMat, depthFor, WIND, WIND_PARS, AMB } from './materials.js';
import { height, waterD, trailD, cabinLocal, cliffAt, rimZ, rimY, plateauY, cliffZ, FALLS, BRIDGE } from './terrain.js';

const UP = vec(0, 1, 0), _a = vec(), _b = vec(), _c = vec(), _q = new THREE.Quaternion(), _e = new THREE.Euler();
const GROW = 'transformed*=max(uFrac*(2.-uFrac),.0001);', SHRINK = 'transformed*=max(1.-uFrac,.0001);';

/* ---------- Paso 02 · ramas que se dividen en ramas ---------- */
function growTree(seed, o) {
  const r = rng(seed), wood = new Geo(), thin = new Geo(), tips = [], clumps = []; // thin: madera de lejos
  const D = o.depth;
  const rec = (p0, dir0, len, rad, d, clump) => {
    if (d === D - 3 || (!clump && d >= D - 3)) clumps.push(clump = { c: vec(), n: 0, R: 0.01, hue: r() }); // cada rama grande lleva su propio penacho
    const segs = d === 0 ? 9 : d < 3 ? 3 : 2, pts = [p0.clone()], dir = dir0.clone(), p = p0.clone();
    for (let i = 0; i < segs; i++) {
      const g = d === 0 ? 0.045 : 0.2; dir.x += r.range(-g, g); dir.z += r.range(-g, g); dir.y += r.range(-g, g) * 0.6 + (d ? o.up * 0.1 : 0.03); dir.normalize();
      p.addScaledVector(dir, len / segs); pts.push(p.clone());
    }
    const r1 = rad * (d === 0 ? 0.62 : 0.7), sides = Math.max(3, d === 0 ? 12 : 7 - d), ph = r() * 6.28;
    if (d < D || o.twigs) tube(wood, pts, (i, th) => {
      const t = i / segs; let R = lerp(rad, r1, t);
      if (d === 0) R *= 1 + o.buttress * Math.exp(-t * 11) * (0.35 + 0.9 * Math.pow(0.5 + 0.5 * Math.cos(th * 5 + ph), 3));
      return R;
    }, sides, { uScale: d === 0 ? 2 : 1, vScale: 0.42, flex: (i) => d * 0.0025 * (i / segs), ao: () => (d === 0 ? 0.8 : 0.62) });
    if (T.game && d < 3) tube(thin, [pts[0], pts[segs]], (i) => (i ? r1 : rad), 5, { uScale: d === 0 ? 2 : 1, vScale: 0.42, ao: () => 0.7 });
    if (d >= D - 1) for (let i = d === D ? 0 : segs - 1; i <= segs; i++) { tips.push({ p: pts[i].clone(), d: dir.clone(), g: clump }); clump.c.add(pts[i]); clump.n++; }
    if (d >= D) return;
    const n = d === 0 ? 4 : r() < 0.42 ? 3 : 2, az = r() * 6.28;
    _a.set(Math.abs(dir.y) > 0.95 ? 1 : 0, Math.abs(dir.y) > 0.95 ? 0 : 1, 0).cross(dir).normalize(); const sx = _a.clone(), sy = vec().crossVectors(dir, sx);
    for (let k = 0; k < n; k++) {
      const a = az + (k / n) * 6.283 + r.range(-0.45, 0.45), sp = o.spread * r.range(0.7, 1.3) * (d === 0 ? 1.25 : 1);
      const c = dir.clone().multiplyScalar(Math.cos(sp)).addScaledVector(sx, Math.cos(a) * Math.sin(sp)).addScaledVector(sy, Math.sin(a) * Math.sin(sp));
      if (d >= 2) c.y = c.y * o.flat + 0.05; c.y += o.up; c.normalize();
      rec(p, c, (d === 0 ? o.limb : len) * r.range(0.68, 0.9), r1 * (n > 2 ? 0.62 : 0.72), d + 1, clump);
    }
    if (d >= 1 && d <= D - 2 && r() < 0.7) { // rama lateral
      const a = r() * 6.28, c = dir.clone().multiplyScalar(0.55).addScaledVector(sx, Math.cos(a) * 0.8).addScaledVector(sy, Math.sin(a) * 0.8); c.y = Math.abs(c.y) * 0.6 + 0.1;
      rec(pts[Math.floor(segs * 0.6)], c.normalize(), len * 0.55, r1 * 0.42, Math.min(D, d + 2), clump);
    }
  };
  rec(vec(0, -0.5, 0), vec(r.range(-0.08, 0.08), 1, r.range(-0.08, 0.08)).normalize(), o.trunk, o.r0, 0);

  const cen = vec(); for (const t of tips) cen.add(t.p); cen.multiplyScalar(1 / tips.length);
  let ex = 0, ey = 0; for (const t of tips) { ex = Math.max(ex, Math.hypot(t.p.x - cen.x, t.p.z - cen.z)); ey = Math.max(ey, Math.abs(t.p.y - cen.y)); }
  const core = cen.clone(); core.y -= ey * 0.45;
  for (const c of clumps) c.c.multiplyScalar(1 / Math.max(1, c.n)); for (const t of tips) t.g.R = Math.max(t.g.R, t.p.distanceTo(t.g.c));
  const leaves = new Geo(), per = o.cards * T.treeCards, bend = o.bend || 1;
  for (const t of tips) for (let k = 0; k < per; k++) if (k + 1 <= per || r() < per - k) {
    // El gajo sigue a su rama, casi acostado, y gira sobre su eje: así la copa se arma en capas y deja ver el cielo.
    const s = o.size * r.range(0.72, 1.22), out = _b.subVectors(t.p, core).normalize().clone(), p = t.p.clone().add(vec(r.range(-0.2, 0.2), r.range(-0.12, 0.16), r.range(-0.2, 0.2)).multiplyScalar(o.size));
    const up = t.d.clone().multiplyScalar(0.5).addScaledVector(out, 0.42).add(vec(r.range(-0.85, 0.85), 0, r.range(-0.85, 0.85))); up.y = up.y * 0.5 + r.range(-0.42, 0.30); up.normalize();
    const flat = vec(0, 1, 0).addScaledVector(up, -up.y).normalize(), side = vec().crossVectors(up, flat).normalize(), a = (k % 2 ? r.sign() * r.range(0.75, 1.5) : r.range(-0.6, 0.6));
    const nr = flat.multiplyScalar(Math.cos(a)).addScaledVector(side, Math.sin(a)), rt = vec().crossVectors(up, nr).normalize();
    const rr = Math.hypot((p.x - cen.x) / ex, (p.z - cen.z) / ex, (p.y - cen.y) / (ey * 1.05)), R = t.g.R + s * 0.35, q0 = t.g.c, hue = Math.round(clamp(t.g.hue * 0.55 + r() * 0.35 + 0.12 * (p.y - cen.y) / ey) * 6 + 1) * 2, rows = [];
    for (let j = 0; j <= bend; j++) {
      const y = j / bend; rows.push([-0.5, 0.5].map((x) => {
        const v = p.clone().addScaledVector(rt, x * s).addScaledVector(up, (y - 0.12) * s).addScaledVector(nr, -0.16 * s * y * y - 0.10 * s * Math.abs(x)); v.y -= 0.10 * s * y * y;
        const inC = smooth(-0.95, 0.75, (v.y - q0.y) / R + 0.30 * Math.hypot(v.x - q0.x, v.z - q0.z) / R), ao = clamp((0.26 + 0.74 * inC) * (0.50 + 0.50 * smooth(0.2, 0.95, rr)), 0.16, 0.99);
        const n = _c.subVectors(v, q0).divideScalar(R); n.y += 0.35; n.multiplyScalar(0.75).addScaledVector(out, 0.35).normalize(); return leaves.v(v, n, x + 0.5, y, 0.012 + 0.043 * y, ao + hue);
      }));
      if (j) leaves.quad(rows[j - 1][0], rows[j - 1][1], rows[j][1], rows[j][0]);
    }
  }
  // Maqueta: tronco + copas esféricas sobre las mismas puntas
  const parts = [], tr = new THREE.CylinderGeometry(o.r0 * 0.6, o.r0, o.trunk + 1, 8, 1); tr.translate(0, o.trunk / 2 - 0.5, 0); parts.push(tr);
  const col = []; const push = (g, c) => { const n = g.attributes.position.count; for (let i = 0; i < n; i++) col.push(...c); };
  push(tr, [0.17, 0.125, 0.085]);
  for (let i = 0; i < 8; i++) { const t = tips[Math.floor(r() * tips.length)].p, R = ex * r.range(0.36, 0.5), s = new THREE.IcosahedronGeometry(R, 2); s.scale(1, 0.72, 1); s.translate(lerp(cen.x, t.x, 0.62), lerp(cen.y, t.y, 0.6), lerp(cen.z, t.z, 0.62)); const g = s.index ? s : s.setIndex([...Array(s.attributes.position.count).keys()]); parts.push(g); push(g, [0.075, 0.135, 0.045]); }
  const blob = mergeGeometries(parts); blob.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return { r0: o.r0, trunk: o.trunk, thin: T.game && thin.build(), wood: wood.build(), leaves: leaves.build(), blob, top: cen.y + ey };
}

/* ---------- Tiras arqueadas: helechos, palmas, heliconias ---------- */
function frond(g, { base, az, el, L, W, droop, fold = 0.25, segs = 8, flex = 0.12, ao0 = 0.35, twist = 0, petiole = 0, pr = 0.02, uvx = [0, 1] }) {
  const dir = vec(Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el)), p = base.clone(), side = vec(-Math.sin(az), 0, Math.cos(az));
  const step = (len) => { p.addScaledVector(dir, len); dir.y -= droop * len / L; dir.normalize(); };
  if (petiole) {
    const pts = [p.clone()]; for (let i = 0; i < 4; i++) { p.addScaledVector(dir, petiole / 4); dir.y -= droop * 0.08; dir.normalize(); pts.push(p.clone()); }
    const k0 = g.count; tube(g, pts, (i) => pr * (1 - i * 0.12), 4, { flex: (i) => flex * 0.35 * (i / 4), ao: (i) => ao0 + 0.12 * i });
    for (let k = k0; k < g.count; k++) { g.uv[k * 2] = 0.5; g.uv[k * 2 + 1] = 0.025; }
  }
  const rows = []; const n = vec(), t = vec(), rt = vec();
  for (let i = 0; i <= segs; i++) {
    const v = i / segs; t.copy(dir); rt.copy(side).applyAxisAngle(t, twist * v); n.crossVectors(rt, t).normalize(); if (n.y < 0 && Math.abs(twist) < 1) n.negate();
    const f = flex * (petiole ? 0.35 + 0.65 * v : v * v), ao = clamp(ao0 + 0.75 * v), w = W / 2;
    const nl = n.clone().addScaledVector(rt, -fold * 0.9).normalize(), nr = n.clone().addScaledVector(rt, fold * 0.9).normalize();
    rows.push([g.v(p.clone().addScaledVector(rt, w).addScaledVector(n, w * fold), nl, uvx[1], v, f, ao), g.v(p.clone(), n, 0.5, v, f, ao * 0.92), g.v(p.clone().addScaledVector(rt, -w).addScaledVector(n, w * fold), nr, uvx[0], v, f, ao)]);
    step(L / segs);
  }
  for (let i = 0; i < segs; i++) for (let k = 0; k < 2; k++) g.quad(rows[i][k], rows[i][k + 1], rows[i + 1][k + 1], rows[i + 1][k]);
}
function fernGeo(seed, n, segs = 7) {
  const r = rng(seed), g = new Geo();
  for (let i = 0; i < n; i++) { const inner = i % 3 === 0; frond(g, { base: vec(0, 0, 0), az: i * 2.4 + r.range(-0.3, 0.3), el: inner ? r.range(1.0, 1.3) : r.range(0.55, 0.95), L: r.range(0.85, 1.25) * (inner ? 0.8 : 1), W: r.range(0.30, 0.42), droop: r.range(1.1, 1.9), fold: 0.22, segs, flex: 0.055, twist: r.range(-0.4, 0.4) }); }
  return g.build();
}
function palmGeo(seed, H, n, L) {
  const r = rng(seed), g = new Geo(), w = new Geo(), pts = [], lean = r.range(-0.12, 0.12), l2 = r.range(-0.12, 0.12);
  for (let i = 0; i <= 10; i++) { const t = i / 10; pts.push(vec(lean * H * t * t, H * t - 0.3 * (1 - t), l2 * H * t * t)); }
  tube(w, pts, (i, th) => (0.055 + 0.016 * H) * (1 + 0.6 * Math.exp(-i * 1.2)) * (1 - i * 0.03) * (1 + 0.05 * Math.sin(i * 40)), 9, { uScale: 1, vScale: 0.9, flex: (i) => 0.0006 * i * i });
  const top = pts[10];
  for (let i = 0; i < n; i++) { const t = i / n; frond(g, { base: top, az: i * 2.4 + r.range(-0.2, 0.2), el: lerp(1.25, -0.1, t) + r.range(-0.1, 0.1), L: L * r.range(0.85, 1.1), W: L * 0.42, droop: r.range(1.1, 1.8), fold: 0.32, segs: 9, flex: 0.1, ao0: 0.45 + 0.2 * (1 - t), twist: r.range(-0.5, 0.5) }); }
  return { leaves: g.build(), wood: w.build(), r0: 0.055 + 0.016 * H, trunk: H };
}
function bananaGeo(seed, n) {
  const r = rng(seed), g = new Geo();
  for (let i = 0; i < n; i++) frond(g, { base: vec(r.range(-0.12, 0.12), 0, r.range(-0.12, 0.12)), az: i * 2.4 + r.range(-0.3, 0.3), el: lerp(1.42, 0.95, i / n), petiole: r.range(0.5, 1.0), pr: 0.022, L: r.range(0.95, 1.5), W: r.range(0.36, 0.5), droop: r.range(0.7, 1.6), fold: 0.28, segs: 8, flex: 0.08, ao0: 0.45, twist: r.range(-0.5, 0.5) });
  return g.build();
}
function heartGeo(seed, n) {
  const r = rng(seed), g = new Geo();
  for (let i = 0; i < n; i++) { const el = r.range(0.75, 1.3); frond(g, { base: vec(r.range(-0.1, 0.1), 0, r.range(-0.1, 0.1)), az: i * 2.4 + r.range(-0.3, 0.3), el, petiole: r.range(0.35, 0.8), pr: 0.014, L: r.range(0.42, 0.66), W: r.range(0.36, 0.5), droop: r.range(1.6, 2.8), fold: 0.18, segs: 6, flex: 0.06, ao0: 0.5, twist: r.range(-0.3, 0.3) }); }
  return g.build();
}
function bushGeo(seed, n, size) {
  const r = rng(seed), g = new Geo(), core = vec(0, 0.1, 0);
  for (let i = 0; i < n; i++) {
    const a = r() * 6.28, y = Math.pow(r(), 0.7), R = Math.sqrt(1 - y * y * 0.8) * r.range(0.45, 0.95), p = vec(Math.cos(a) * R, y * 0.95, Math.sin(a) * R), out = p.clone().sub(core).normalize();
    const up = out.clone().add(vec(r.range(-0.6, 0.6), r.range(-0.2, 0.8), r.range(-0.6, 0.6))).normalize(), nr = out.clone().add(vec(r.range(-0.8, 0.8), r.range(0, 1), r.range(-0.8, 0.8))).normalize(), rt = vec().crossVectors(up, nr).normalize(), s = size * r.range(0.7, 1.25), ao = clamp(0.28 + 0.5 * y + 0.35 * R);
    const q = [[-0.5, 0, 0.01], [0.5, 0, 0.01], [0.5, 1, 0.04], [-0.5, 1, 0.04]].map(([x, v, f]) => { const P = p.clone().addScaledVector(rt, x * s).addScaledVector(up, (v - 0.45) * s); return g.v(P, P.clone().sub(core).normalize(), x + 0.5, v, f, ao * (0.75 + 0.25 * v)); });
    g.quad(...q);
  }
  return g.build();
}
function grassGeo(seed, n, H, wide) {
  const r = rng(seed), g = new Geo();
  for (let i = 0; i < n; i++) {
    const a = r() * 6.28, R = Math.sqrt(r()) * 0.16, b = vec(Math.cos(a) * R, -0.02, Math.sin(a) * R), az = a + r.range(-0.9, 0.9), h = H * r.range(0.55, 1.1), lean = r.range(0.15, 0.75), w = wide * r.range(0.7, 1.2), sd = vec(-Math.sin(az), 0, Math.cos(az)), row = [];
    for (let k = 0; k <= 2; k++) { const t = k / 2, p = b.clone().add(vec(Math.cos(az) * lean * h * t * t, h * t * (1 - 0.25 * lean * t), Math.sin(az) * lean * h * t * t)), ww = w * (1 - t * t * 0.96), n1 = vec(Math.cos(az) * -0.35, 0.9, Math.sin(az) * -0.35); row.push([g.v(p.clone().addScaledVector(sd, -ww), n1.clone().addScaledVector(sd, -0.35).normalize(), 0, t, 0.06 * t * t, t), g.v(p.clone().addScaledVector(sd, ww), n1.clone().addScaledVector(sd, 0.35).normalize(), 1, t, 0.06 * t * t, t)]); }
    g.quad(row[0][0], row[0][1], row[1][1], row[1][0]); g.tri(row[1][0], row[1][1], row[2][1]);
  }
  return g.build();
}
function grassMat() {
  return makeMat({
    params: { color: 0xffffff, side: THREE.DoubleSide }, lambert: T.lambert, defines: { PB: 3, PF: 5 }, vPars: WIND_PARS, vPos: WIND,
    fPars: 'varying vec2 vU;varying float vAO;varying float vVar;\n',
    fColor: `vec3 gA=mix(vec3(.030,.052,.012),vec3(.055,.06,.022),vVar),gB=mix(vec3(.105,.200,.034),vec3(.235,.240,.075),pow(vVar,2.2));
      diffuseColor.rgb=mix(vec3(.12,.17,.06),mix(gA,gB,vU.y*vU.y*.35+vU.y*.65)*(.88+.24*vU.x),uTex);`,
    fNormal: 'normal=normalize(vNormal);', fRough: 'roughnessFactor=mix(1.,.6,uTex);',
    trans: 'reflectedLight.directDiffuse+=directLight.color*diffuseColor.rgb*vec3(1.2,1.2,.5)*(.12+.5*pow(max(dot(-geometryViewDir,directLight.direction),0.),2.))*uTex*vU.y;',
    fAO: `${AMB}reflectedLight.indirectDiffuse*=.25+.75*vU.y;reflectedLight.directDiffuse*=.5+.5*vU.y;${T.lambert ? '' : 'reflectedLight.indirectSpecular*=.35*vU.y;'}`,
  });
}

/* ---------- Siembra ---------- */
const FR = { tag: 'frac' }, BL = { tag: 'blob' };
function inst(scene, geo, mat, list, { cast = true, layer = 0, receive = true, tag = null, ...more } = {}) {
  if (!list.length) return null;
  const m = depthFor(new THREE.InstancedMesh(geo, mat, list.length)); list.forEach((M, i) => m.setMatrixAt(i, M));
  m.castShadow = cast; m.receiveShadow = receive; m.frustumCulled = false; m.layers.set(layer); if (tag) m.userData.tag = tag; scene.add(m); if (tag !== 'blob') FIELD.push({ m, list, ...more }); return m;
}
const M4 = (x, y, z, s, yaw, tilt = null, sy = 1) => {
  _q.setFromEuler(_e.set(0, yaw, 0)); if (tilt) _q.premultiply(new THREE.Quaternion().setFromUnitVectors(UP, tilt));
  return new THREE.Matrix4().compose(_a.set(x, y, z), _q, _b.set(s, s * sy, s));
};

export async function buildPlants(scene, tick) {
  const r = rng(2024);
  const CAMS = [[-3.6, 31.5, 4.2], [-1.5, 35.5, 4], [-2.6, 11.5, 4.6], [-5.5, 7, 2.6], [15.6, 17.5, 3.4], [12.5, 14, 2.4], [10.6, 13.2, 2.4]]; // despeje frente a las vistas
  const free = (x, z, m = 0) => { const [lx, lz] = cabinLocal(x, z); return !CAMS.some((c) => Math.hypot(x - c[0], z - c[1]) < c[2]) && waterD(x, z) > 0.25 + m && trailD(x, z) > 0.95 + m && !(Math.abs(lx) < 5.1 + m && Math.abs(lz) < 4.7 + m) && z > cliffZ(x) + 1; };
  const place = (n, fn, tries = 60) => { const out = []; for (let i = 0; i < n * tries && out.length < n; i++) { const m = fn(); if (m) out.push(m); } return out; };
  const nearBridge = (x, z) => Math.min(Math.hypot(x - BRIDGE.a.x, z - BRIDGE.a.z), Math.hypot(x - BRIDGE.b.x, z - BRIDGE.b.z));

  /* Árboles */
  const leafA = foliage(TX.leafA, { flat: 0x476a30, grow: GROW, tint: [1.02, 1.0, 1.0] }), leafB = foliage(TX.leafB, { flat: 0x587a35, grow: GROW, tint: [1.0, 1.0, 0.95] }), bark = barkMat(GROW);
  const blobM = makeMat({ params: { color: 0xffffff, vertexColors: true }, vPos: SHRINK }); blobM.userData.depth = depthMat({ vPos: SHRINK, side: THREE.FrontSide });
  const D = T.treeDepth;
  const kinds = [
    { o: { trunk: 9.5, r0: 0.46, limb: 4.1, depth: D, spread: 0.62, up: 0.07, flat: 0.62, buttress: 1.5, cards: 2.3, size: 1.75, bend: 2 }, mat: leafA, n: 2 },
    { o: { trunk: 6.2, r0: 0.34, limb: 3.7, depth: D, spread: 0.56, up: 0.13, flat: 0.85, buttress: 0.9, cards: 2.3, size: 1.60, bend: 2 }, mat: leafB, n: 2 },
    { o: { trunk: 3.0, r0: 0.17, limb: 2.3, depth: D - 1, spread: 0.6, up: 0.12, flat: 0.8, buttress: 0.4, cards: 3, size: 1.2, twigs: true, bend: 2 }, mat: leafA, n: 1 },
  ];
  const trees = []; let sd = 31; for (const k of kinds) for (let i = 0; i < k.n; i++) { trees.push({ ...growTree(sd += 17, k.o), mat: k.mat, kind: k, list: [] }); await tick(); }
  const mids = [0, 1].map((i) => ({ ...growTree(300 + i * 9, { ...kinds[i].o, depth: 4, cards: 4.2, size: 2.5, bend: 1 }), mat: kinds[i].mat, list: [] }));
  const fars = [0, 1].map((i) => ({ ...growTree(500 + i * 9, { ...kinds[i].o, depth: 3, cards: 6, size: 3.6, bend: 1 }), mat: kinds[i].mat, list: [] })); await tick();

  const nearFall = (x) => FALLS.some((f) => Math.abs(x - f.x) < f.w * 0.5 + 1.3);
  for (let i = 0; i < T.rimTrees; i++) { // banda sobre las cascadas
    const x = lerp(-50, 52, (i + r.range(0.1, 0.9)) / T.rimTrees), dz = nearFall(x) ? r.range(6.5, 9) : r.range(1.6, 6), z = rimZ(x) - dz, t = i % 5 === 4 ? trees[4] : i % 2 ? trees[Math.floor(r() * 4)] : mids[Math.floor(r() * 2)];
    t.list.push(M4(x, plateauY(x, z) - 0.4, z, r.range(0.78, 1.12), r() * 6.28, null, r.range(0.9, 1.1)));
  }
  for (const f of FALLS) for (const [dx, dz] of [[-2.2, 11], [2.6, 12.5], [0.2, 16]]) { const x = f.x + dx, z = rimZ(x) - dz; mids[dx > 0 ? 1 : 0].list.push(M4(x, plateauY(x, z) - 1.2, z, r.range(0.75, 1), r() * 6.28)); }
  for (let i = 0; i < T.midTrees; i++) { const x = r.range(-54, 56), z = rimZ(x) - r.range(8, 21); mids[i % 2].list.push(M4(x, plateauY(x, z) - 0.4, z, r.range(0.9, 1.35), r() * 6.28)); }
  for (let i = 0; i < T.farTrees; i++) { const x = r.range(-60, 62), z = rimZ(x) - 20 - r() * 36; fars[i % 2].list.push(M4(x, plateauY(x, z) - 0.5, z, r.range(1.05, 1.6), r() * 6.28)); }
  const spots = [];
  const sideTree = (x, z, k, s) => { spots.push([x, z]); trees[k].list.push(M4(x, height(x, z) - 0.25, z, s, r() * 6.28)); };
  // sueltos en la pradera: pocos, para que quede despejada
  sideTree(-19.5, -8.5, 2, 0.92); sideTree(-20.5, 7.5, 0, 0.82); sideTree(25.5, -9.0, 3, 0.86); sideTree(18.8, 20.5, 1, 0.95); sideTree(-6.2, -9.4, 4, 0.8); sideTree(20.5, 5.8, 4, 1.05); sideTree(12.5, 21.5, 4, 0.62);
  for (let i = 0, n = 0; i < 4000 && n < T.sideTrees; i++) { // cierres laterales
    const s = r.sign(), x = s < 0 ? r.range(-50, -23.5) : r.range(24.5, 52), z = r.range(cliffZ(x) + 4, 38); if (spots.some((p) => Math.hypot(p[0] - x, p[1] - z) < 4.2)) continue;
    const far = Math.abs(x) > 31 || z < -8; if (far) { spots.push([x, z]); mids[n % 2].list.push(M4(x, height(x, z) - 0.3, z, r.range(0.8, 1.15), r() * 6.28)); } else sideTree(x, z, Math.floor(r() * 5), r.range(0.72, 1.05)); n++;
  }
  if (T.game) for (let i = 0; i < 700 && i < T.sideTrees * 6; i++) { // muro sur: sin él se vería el borde del mundo
    const x = r.range(-46, 48), z = r.range(39.5, 60); if (waterD(x, z) < 1 || spots.some((p) => Math.hypot(p[0] - x, p[1] - z) < 4)) continue; spots.push([x, z]); const k = i % 3 ? mids[i % 2] : trees[i % 5]; k.list.push(M4(x, height(x, z) - 0.3, z, r.range(0.75, 1.1), r() * 6.28));
  }
  const W = (t) => ({ trunk: t.r0, tall: t.trunk, thin: t.thin }), L = (rows) => ({ leaves: rows }); // rows: filas de vértices por tarjeta
  for (const t of trees) { inst(scene, t.wood, bark, t.list, { ...FR, ...W(t) }); inst(scene, t.leaves, t.mat, t.list, { ...FR, ...L(3) }); inst(scene, t.blob, blobM, t.list, BL); }
  for (const t of mids) { inst(scene, t.wood, bark, t.list, { ...FR, ...W(t), layer: 1 }); inst(scene, t.leaves, t.mat, t.list, { ...FR, ...L(2) }); inst(scene, t.blob, blobM, t.list, BL); }
  for (const t of fars) { inst(scene, t.wood, bark, t.list, { ...FR, ...W(t), cast: false, layer: 1 }); inst(scene, t.leaves, t.mat, t.list, { ...FR, ...L(2), cast: false, layer: 1 }); inst(scene, t.blob, blobM, t.list, { ...BL, cast: false, layer: 1 }); }
  await tick();

  /* Palmeras */
  const palmLeaf = foliage(TX.palm, { flat: 0x5a7d38, flip: true, bend: 0.5, trans: 0.9 }), palmWood = barkMat();
  const P = [palmGeo(3, 5.6, 17, 2.7), palmGeo(8, 1.5, 13, 2.2), palmGeo(15, 8.4, 18, 3.0)].map((p) => ({ ...p, list: [] }));
  const pt = (k, x, z, s) => P[k].list.push(M4(x, height(x, z) - 0.1, z, s, r() * 6.28));
  pt(0, -18.0, 1.5, 1.0); pt(2, -16.2, -6.2, 0.95); pt(1, -4.2, 0.2, 0.75); pt(0, 19.0, -6.4, 0.95); pt(2, 20.4, -1.5, 1); pt(1, 15.6, 5.2, 0.9); pt(1, 11.6, 17.6, 0.85); pt(0, 22.2, 12.2, 1.05); pt(1, -14.6, 11.4, 0.9); pt(1, -17.2, 17.0, 1.0);
  for (const m of place(T.palms, () => { const up = r() < 0.4, x = r.range(-40, 42); if (up) { const z = rimZ(x) - r.range(1, 5); if (nearFall(x)) return null; P[r() < 0.5 ? 0 : 1].list.push(M4(x, plateauY(x, z) - 0.3, z, r.range(0.8, 1.2), r() * 6.28)); return 1; } const z = r.range(cliffZ(x) + 3, 34); if (!free(x, z, 0.6) || Math.abs(x) < 13 || nearBridge(x, z) < 5) return null; P[r() < 0.75 ? 1 : 0].list.push(M4(x, height(x, z) - 0.1, z, r.range(0.7, 1.1), r() * 6.28)); return 1; })) void m;
  for (const p of P) { inst(scene, p.leaves, palmLeaf, p.list); inst(scene, p.wood, palmWood, p.list, { trunk: p.r0, tall: p.trunk }); }

  /* Helechos, heliconias, filodendros y arbustos */
  const zone = (x, z, f, o = 0) => noise2(x * f + o, z * f - o);
  const ground = (n, sMin, sMax, dens, pad = 0) => place(n, () => {
    const x = r.range(-34, 36), z = r.range(cliffZ(x) + 1.5, 37); if (!free(x, z, pad)) return null;
    const d = waterD(x, z), side = Math.abs(x - 1); if (r() > dens(x, z, d, side)) return null;
    return M4(x, height(x, z) - 0.03, z, lerp(sMin, sMax, Math.pow(r(), 1.4)), r() * 6.28, vec(r.range(-0.12, 0.12), 1, r.range(-0.12, 0.12)).normalize());
  }, 400);
  const lush = (x, z, d, s) => clamp(0.17 + 0.5 * smooth(5, 0.3, d) + 0.7 * smooth(11, 24, s) + 0.5 * smooth(-10, -20, z) + 0.45 * zone(x, z, 0.14, 4));
  const fernM = foliage(TX.fern, { flat: 0x5f8a36, flip: true, bend: 0.55, trans: 0.95, rough: 0.58 });
  const wet = (l) => { const a = [], b = []; for (const m of l) (waterD(m.elements[12], m.elements[14]) < 3.2 ? a : b).push(m); return [a, b]; };
  const both = (geo, mat, l) => { const [a, b] = wet(l); inst(scene, geo, mat, a); inst(scene, geo, mat, b, { layer: 1 }); };
  const split = (l, k) => Array.from({ length: k }, (_, i) => l.filter((_2, j) => j % k === i));
  const fl = split(ground(T.ferns, 0.55, 1.45, lush), 2); both(fernGeo(5, 13, 6), fernM, fl[0]); both(fernGeo(9, 16, 6), fernM, fl[1]);
  const banM = foliage(TX.banana, { flat: 0x5c8a36, flip: true, bend: 0.6, trans: 1.0, rough: 0.42 }), heartM = foliage(TX.heart, { flat: 0x3f6b2f, flip: true, bend: 0.6, trans: 0.7, rough: 0.36 });
  const bl = split(ground(T.broad, 0.75, 1.5, (x, z, d, s) => lush(x, z, d, s) * smooth(0.1, 0.4, zone(x, z, 0.2, 9)), 0.4), 2); both(bananaGeo(5, 8), banM, bl[0]);
  both(heartGeo(12, 12), heartM, [...bl[1], ...ground(T.broad, 0.6, 1.25, (x, z, d, s) => lush(x, z, d, s) * smooth(-0.1, 0.35, zone(x, z, 0.24, 31)), 0.1)]); await tick();
  const bushA = foliage(TX.leafA, { flat: 0x47692f, trans: 0.7 }), bushB = foliage(TX.leafB, { flat: 0x5b7f38, trans: 0.8 });
  const bg = [bushGeo(4, 70, 0.95), bushGeo(6, 84, 0.8)], bu = [[], []];
  ground(T.bushes * 0.55, 0.45, 1.5, (x, z, d, s) => clamp(lush(x, z, d, s) - 0.12) * smooth(0, 0.3, zone(x, z, 0.17, 17)), 0.5).forEach((m, i) => bu[i % 2].push(m));
  // borde de la meseta y repisas del acantilado
  const cliffF = [], rimF = [];
  for (const f of FALLS) for (let i = 0; i < 7; i++) { const x = f.x + r.range(-0.7, 0.7) * f.w, z = rimZ(x) - r.range(4.2, 8); bu[i % 2].push(M4(x, plateauY(x, z) - 0.2, z, r.range(0.9, 1.7), r() * 6.28)); }
  for (let i = 0; i < T.bushes * 0.75; i++) { const x = r.range(-48, 50); if (FALLS.some((f) => Math.abs(x - f.x) < f.w * 0.5 + 0.25)) continue; const z = rimZ(x) - r.range(-0.5, 5), y = r() < 0.55 ? rimY(x) + 0.05 : plateauY(x, z) - 0.1; bu[i % 2].push(M4(x, y, z, r.range(0.55, 1.5), r() * 6.28, vec(0, 1, r.range(0, 0.7)).normalize())); }
  for (let i = 0; i < T.ferns * 0.8; i++) {
    const x = r.range(-42, 44), t = Math.pow(r(), 0.7) * 0.93 + 0.08; if (t > 1 || FALLS.some((f) => Math.abs(x - f.x) < f.w * 0.62 + 0.2)) continue;
    const a = cliffAt(x, t); if (a.moss < 0.42 && r() < 0.8) continue; const n = a.n.clone().multiplyScalar(0.9); n.y += 0.75; cliffF.push(M4(a.p.x, a.p.y - 0.05, a.p.z - 0.08, r.range(0.5, 1.35), r() * 6.28, n.normalize()));
  }
  for (let i = 0; i < T.bushes * 0.5; i++) { const x = r.range(-42, 44), t = r.range(0.25, 0.98); if (FALLS.some((f) => Math.abs(x - f.x) < f.w * 0.7 + 0.5)) continue; const a = cliffAt(x, t); if (a.moss < 0.55) continue; const n = a.n.clone(); n.y += 0.5; bu[i % 2].push(M4(a.p.x, a.p.y, a.p.z - 0.15, r.range(0.4, 1.05), r() * 6.28, n.normalize())); }
  for (let i = 0; i < T.ferns * 0.35; i++) { const x = r.range(-46, 48); if (FALLS.some((f) => Math.abs(x - f.x) < f.w * 0.55)) continue; rimF.push(M4(x, rimY(x) + 0.15, rimZ(x) - r.range(-0.3, 1.4), r.range(0.7, 1.6), r() * 6.28, vec(0, 1, r.range(0.2, 0.8)).normalize())); }
  // yuyos bajos: tapizan la pradera sin cerrarla
  const cover = ground(T.cover, 0.16, 0.46, (x, z, d, s) => clamp(0.34 + 0.7 * zone(x, z, 0.23, 51) + 0.3 * smooth(4, 0.5, d) + 0.3 * smooth(12, 22, s)));
  split(cover, 2).forEach((l, i) => inst(scene, bushGeo(40 + i, 22, 1.05), i ? bushA : bushB, l, { layer: 1 }));
  inst(scene, bg[0], bushA, bu[0]); inst(scene, bg[1], bushB, bu[1]); inst(scene, fernGeo(21, 13, 5), fernM, [...cliffF, ...rimF], { cast: false }); await tick();

  /* Lianas y enredaderas del acantilado */
  const vg = new Geo();
  for (let i = 0; i < T.vines; i++) {
    const x = r.range(-44, 46), w = r.range(0.7, 1.7), top = r() < 0.75 ? r.range(0.93, 1) : r.range(0.45, 0.9), len = Math.pow(r(), 1.3) * 11 + 2, seg = 9, rows = [], u0 = r(); if (FALLS.some((f) => Math.abs(x - f.x) < f.w * 0.62 + w * 0.4)) continue;
    for (let k = 0; k <= seg; k++) {
      const s = k / seg, t = Math.max(0.05, top - (len * s) / 23.2), a = cliffAt(x + noise2(i * 3.1, s * 2) * 0.5, t), off = 0.16 + 0.2 * Math.sin(s * 3.1), f = 0.02 * s, ao = 0.95 - 0.25 * s, ww = w * (1 - s * 0.45);
      const L = a.p.clone().addScaledVector(a.n, off), n = a.n.clone(); n.y += 0.25; n.normalize();
      rows.push([-1, 1].map((q) => vg.v(vec(L.x + q * ww * 0.5, L.y, L.z - 0.12), n.clone().add(vec(q * 0.4, 0, 0)).normalize(), q * 0.5 + 0.5, u0 - (len * s) / (w * 2), f, ao)));
    }
    for (let k = 0; k < seg; k++) vg.quad(rows[k][0], rows[k + 1][0], rows[k + 1][1], rows[k][1]);
  }
  const vm = depthFor(new THREE.Mesh(vg.build(), foliage(TX.vine, { flat: 0x44662d, trans: 0.5 }))); vm.castShadow = vm.receiveShadow = true; vm.frustumCulled = false; scene.add(vm);

  /* Pasto y yuyos: la pradera */
  const gm = grassMat(), G = [grassGeo(2, 17, 0.40, 0.011), grassGeo(7, 13, 0.74, 0.013), grassGeo(12, 22, 0.2, 0.012)], gl = [[], [], []];
  for (let i = 0, n = 0; i < T.grass * 9 && n < T.grass; i++) {
    const x = r.range(-27, 27), z = r.range(-17, 36), d = waterD(x, z), tr = trailD(x, z), [lx, lz] = cabinLocal(x, z);
    if (d < 0.35 || tr < 0.55 + r() * 0.6 || (Math.abs(lx) < 4 && Math.abs(lz) < 3.4) || z < cliffZ(x) + 3) continue;
    const q = fbm2(x * 0.19 + 7, z * 0.19, 3) + 0.36 - smooth(1.2, 0.3, d) * 0.35 - smooth(18, 27, Math.abs(x)) * 0.25; if (r() > clamp(q * 2.6)) continue;
    const k = q > 0.34 && r() < 0.42 ? 1 : r() < 0.42 ? 2 : 0; gl[k].push(M4(x, height(x, z), z, r.range(0.7, 1.45), r() * 6.28, vec(r.range(-0.15, 0.15), 1, r.range(-0.15, 0.15)).normalize())); n++;
  }
  G.forEach((g, i) => inst(scene, g, gm, gl[i], { cast: false, layer: 1, pasto: true }));

  /* Hojarasca suelta */
  const lg = new Geo(); { const s = [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]].map(([x, z]) => lg.v(vec(x, Math.abs(x) * 0.25, z), vec(x * 0.5, 1, 0).normalize(), 0.5 + x * 0.5, 0.5 + z, 0, 1)); lg.quad(s[0], s[3], s[2], s[1]); }
  const lm = makeMat({ params: { color: 0xffffff, side: THREE.DoubleSide }, defines: { PB: 3, PF: 5 }, vPars: 'varying vec2 vU;varying float vVar;\n', vPos: 'vU=uv;vVar=fract(sin(dot(instanceMatrix[3].xz,vec2(12.98,78.23)))*43758.5);', fPars: 'varying vec2 vU;varying float vVar;\n',
    fColor: `vec2 q=vec2((vU.x-.5)*4.,vU.y*2.-1.);if(abs(q.x)>.62*pow(max(1.-q.y*q.y,0.),.8))discard;float md=smoothstep(.07,.0,abs(q.x));
      diffuseColor.rgb=mix(mix(vec3(.12,.06,.025),vec3(.36,.22,.08),fract(vVar*7.)),vec3(.22,.19,.05),step(.8,vVar))*(1.-md*.35);`, fRough: 'roughnessFactor=.62;' });
  const ll = place(T.litter, () => { const x = r.range(-22, 24), z = r.range(-12, 34), d = waterD(x, z); if (d < 0.05) return null; const s = r.range(0.08, 0.2); return M4(x, height(x, z) + 0.012, z, s, r() * 6.28, vec(r.range(-0.3, 0.3), 1, r.range(-0.3, 0.3)).normalize()); });
  inst(scene, lg.build(), lm, ll, { cast: false, layer: 1 });
}
