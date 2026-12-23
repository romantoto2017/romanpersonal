// 01 · Colonización espacial: las ramas crecen hacia "atractores" repartidos en la copa, compitiendo por espacio.
import * as THREE from 'three';
import { rng, noise, patch, clamp, lerp, smooth } from './util.js';
import { height, pond, pathDist, TEMPLE } from './terrain.js';

function colonize(seed, { attractors, step, kill, reach }) {
  const r = rng(seed), A = [], nodes = [], V = (x, y, z) => new THREE.Vector3(x, y, z);
  const lean = r() * 6.28, sx = 3.7 + r() * 1.3, sz = 3.7 + r() * 1.3, hy = 5 + r() * 0.8;
  while (A.length < attractors) {
    // Copa en sombrilla: elipsoide ancho, vacío por dentro y abajo, con lóbulos.
    const p = V(r() * 2 - 1, r() * 2 - 1, r() * 2 - 1), l = p.length();
    if (l > 1 || l < 0.35 || p.y < -0.42) continue;
    if (noise(p.x * 2.2 + seed * 7, p.z * 2.2 + p.y * 1.4 + 20) < 0.33) continue;
    const droop = -0.9 * Math.pow(Math.hypot(p.x, p.z), 3);
    A.push({ p: V(p.x * sx, hy + p.y * 2.5 + droop, p.z * sz), n: -1, d: 1e9 });
  }
  const add = (p, parent) => {
    const i = nodes.length; nodes.push({ p, parent, kids: [], r: 0 }); if (parent >= 0) nodes[parent].kids.push(i);
    for (let k = A.length - 1; k >= 0; k--) {
      const a = A[k], d = a.p.distanceTo(p);
      if (d < kill) { A[k] = A[A.length - 1]; A.pop(); } else if (d < a.d) { a.d = d; a.n = i; }
    }
    return i;
  };
  let cur = add(V(0, -0.3, 0), -1), dir = V(Math.cos(lean) * 0.28, 1, Math.sin(lean) * 0.28).normalize();
  for (let y = 0; nodes[cur].p.y < 2.0; y++) {
    dir.x += (r() - 0.5) * 0.28; dir.z += (r() - 0.5) * 0.28; dir.normalize();
    cur = add(nodes[cur].p.clone().addScaledVector(dir, step), cur);
  }
  const pull = new Map();
  for (let it = 0; it < 90 && A.length; it++) {
    pull.clear();
    const far = it < 12 ? 9 : reach;
    for (const a of A) if (a.d < far) {
      const v = pull.get(a.n) || pull.set(a.n, V(0, 0, 0)).get(a.n);
      v.add(a.p.clone().sub(nodes[a.n].p).normalize());
    }
    let grew = 0;
    for (const [i, v] of pull) {
      const n = nodes[i]; if (n.kids.length > 3) continue;
      v.normalize(); v.x += (r() - 0.5) * 0.35; v.y += (r() - 0.5) * 0.35; v.z += (r() - 0.5) * 0.35;
      if (n.parent >= 0) v.addScaledVector(n.p.clone().sub(nodes[n.parent].p).normalize(), 0.45);
      const q = n.p.clone().addScaledVector(v.normalize(), step);
      if (n.kids.some(k => nodes[k].p.distanceTo(q) < step * 0.35)) continue;
      add(q, i); grew++;
    }
    if (!grew) break;
  }
  // Modelo de tubería de Da Vinci: el grosor de cada rama es la suma de las que alimenta.
  const e = 2.15;
  for (let i = nodes.length - 1; i >= 0; i--) {
    const n = nodes[i]; n.r = n.kids.length ? Math.pow(n.kids.reduce((s, k) => s + Math.pow(nodes[k].r, e), 0), 1 / e) : 0.013;
  }
  for (let k = 0; k < 2; k++) for (const n of nodes) if (n.parent >= 0 && n.kids.length === 1)
    n.p.lerp(nodes[n.parent].p.clone().add(nodes[n.kids[0]].p).multiplyScalar(0.5), 0.5);
  return nodes;
}

function branches(nodes, minR) {
  const p = [], nr = [], uv = [], ix = [], T = new THREE.Vector3(), X = new THREE.Vector3(), Y = new THREE.Vector3();
  const chains = [];
  const walk = (from, i) => {
    const c = from >= 0 ? [from] : []; let cur = i;
    for (;;) {
      c.push(cur); const k = nodes[cur].kids; if (!k.length) break;
      let b = k[0]; for (const q of k) if (nodes[q].r > nodes[b].r) b = q;
      for (const q of k) if (q !== b) chains.push([cur, q]); cur = b;
    }
    return c;
  };
  chains.push([-1, 0]);
  while (chains.length) {
    const [f, i] = chains.pop(), c = walk(f, i); if (nodes[i].r < minR || c.length < 2) continue;
    const seg = nodes[i].r > 0.1 ? 10 : nodes[i].r > 0.035 ? 6 : 3; let v = 0; X.set(1, 0, 0.01);
    const s = p.length / 3;
    c.forEach((id, j) => {
      const a = nodes[c[Math.max(0, j - 1)]].p, b = nodes[c[Math.min(c.length - 1, j + 1)]].p;
      T.subVectors(b, a).normalize(); X.addScaledVector(T, -X.dot(T)).normalize(); Y.crossVectors(T, X);
      let r = j === 0 && f >= 0 ? nodes[i].r : nodes[id].r;
      const q = nodes[id].p; if (f < 0) r *= 1 + 0.9 * Math.exp(-Math.max(0, q.y + 0.3) * 2.6);
      if (j) v += q.distanceTo(nodes[c[j - 1]].p);
      for (let k = 0; k <= seg; k++) {
        const t = (k / seg) * 6.2832, cx = Math.cos(t), sy = Math.sin(t), lump = r > 0.1 ? 1 + 0.16 * Math.sin(t * 3 + q.y * 1.7) : 1;
        const nx = X.x * cx + Y.x * sy, ny = X.y * cx + Y.y * sy, nz = X.z * cx + Y.z * sy;
        p.push(q.x + nx * r * lump, q.y + ny * r * lump, q.z + nz * r * lump); nr.push(nx, ny, nz); uv.push(k / seg * Math.max(1, Math.round(r * 9)), v * 0.8);
        if (j && k < seg) { const o = s + (j - 1) * (seg + 1) + k, w = o + seg + 1; ix.push(o, o + 1, w, o + 1, w + 1, w); }
      }
    });
  }
  return geo(p, nr, uv, ix);
}
const geo = (p, n, uv, ix, c) => {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); if (c) g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(ix); return g;
};

function blossoms(nodes, seed, density, size) {
  const r = rng(seed + 99), p = [], nr = [], uv = [], c = [], ix = [];
  const X = new THREE.Vector3(), Y = new THREE.Vector3(), N = new THREE.Vector3(), O = new THREE.Vector3(0, 4.4, 0), P = new THREE.Vector3(), Q = new THREE.Vector3();
  const pal = [0xfff4f2, 0xffe4e6, 0xfdcfd8, 0xf7b4c4].map(h => new THREE.Color(h)), k = new THREE.Color();
  nodes.forEach(n => {
    if (n.r > 0.05 || n.p.y < 2.6) return;
    let m = density * (n.kids.length ? 0.8 : 1.9); m = Math.floor(m) + (r() < m % 1 ? 1 : 0);
    while (m--) {
      P.set(r() - 0.5, r() - 0.5, r() - 0.5).multiplyScalar(0.5).add(n.p);
      N.set(r() - 0.5, r() - 0.5, r() - 0.5).normalize(); X.set(r() - 0.5, r() - 0.5, r() - 0.5).cross(N).normalize(); Y.crossVectors(N, X);
      const s = size * (0.7 + r() * 0.7), b = p.length / 3, q = Math.floor(r() * 4), u0 = (q % 2) * 0.5, v0 = (q >> 1) * 0.5;
      // Normal "inflada" desde el centro de la copa: sombrea la nube de flores como volumen.
      Q.subVectors(P, O).multiply(X.clone().set(0.5, 0.9, 0.5)).normalize().multiplyScalar(1.3).add(N.y < 0 ? N.negate() : N).normalize();
      const depth = clamp(P.distanceTo(O) / 4.6), t = clamp((1 - depth) * 2.2 + r() * 1.3, 0, 2.99); k.copy(pal[t | 0]).lerp(pal[(t | 0) + 1], t % 1);
      for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        p.push(P.x + (X.x * i + Y.x * j) * s, P.y + (X.y * i + Y.y * j) * s, P.z + (X.z * i + Y.z * j) * s);
        nr.push(Q.x, Q.y, Q.z); uv.push(u0 + (i + 1) * 0.25, v0 + (j + 1) * 0.25); c.push(k.r, k.g, k.b);
      }
      ix.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }
  });
  return geo(p, nr, uv, ix, c);
}

const NEAR = [ // x, z, escala, giro
  [-16.5, 5, 1.15, 0], [-20, -4, 1.1, 1], [-21, -15, 1.2, 2], [-14.5, -19, 1.05, 3], [-6, -21, 0.95, 4.4], [-1.2, -14.5, 0.72, 1.2],
  [21.5, -9, 1.1, 5], [23.5, 1, 1.2, 2.4], [22, 10.5, 1.15, 0.7], [20, -20, 1.15, 3.6], [15.2, 16.4, 1.2, 1.9], [-12.5, 15, 1.12, 5.2], [-4, -31, 1.2, 2.2], [21, -33, 1.25, 1],
];
export function buildTrees(T, atlas, mobile) {
  const r = rng(77), spots = NEAR.map(a => [...a]), far = [];
  for (let i = 0; i < 4000 && spots.length < 34; i++) {
    const x = (r() - 0.5) * 84, z = -56 + r() * 88;
    if (ok(x, z) && z < 13 && (Math.abs(x) > 23 || z < -34) && spots.every(s => Math.hypot(s[0] - x, s[1] - z) > 6.5)) spots.push([x, z, 0.95 + r() * 0.45, r() * 6.28]);
  }
  const maxFar = mobile ? 220 : 420;
  for (let i = 0; i < 9000 && far.length < maxFar; i++) {
    const x = (r() - 0.5) * 230, z = -118 + r() * 150;
    if ((Math.abs(x) > 38 || z < -52) && noise(x * 0.05, z * 0.05) > 0.18 && !(Math.abs(x + 22 + z * 0.12) < 9 && z < -50 && r() < 0.6)) far.push([x, z, 0.9 + r() * 0.8, r() * 6.28]);
  }
  const G = { blob: new THREE.Group(), real: new THREE.Group(), spots };
  const o = new THREE.Object3D(), place = (m, i, s, y = 0) => { o.position.set(s[0], height(s[0], s[1]) + y, s[1]); o.rotation.set(0, s[3], 0); o.scale.setScalar(s[2]); o.updateMatrix(); m.setMatrixAt(i, o.matrix); };

  // Paso 00: chupetines. Cilindro + esfera.
  const all = [...spots, ...far], trunk = new THREE.CylinderGeometry(0.2, 0.3, 4, 7).translate(0, 2, 0), ball = new THREE.SphereGeometry(3, 12, 9).scale(1, 0.75, 1).translate(0, 5.2, 0);
  for (const [g, c] of [[trunk, 0x7a5140], [ball, 0xf2a7bd]]) { const m = new THREE.InstancedMesh(g, new THREE.MeshLambertMaterial({ color: c }), all.length); all.forEach((s, i) => place(m, i, s)); G.blob.add(m); }

  const barkP = patch(new THREE.MeshStandardMaterial({ color: 0x5b4238, roughness: 0.95 }), { wind: 0.05, key: 'b0' });
  const barkT = patch(new THREE.MeshStandardMaterial({ ...T.bark, roughness: 1 }), { wind: 0.05, key: 'b1' });
  const petal = patch(new THREE.MeshStandardMaterial({ map: atlas, vertexColors: true, side: THREE.DoubleSide, roughness: 0.8, alphaTest: 0.4 }), {
    wind: 0.05, trans: 2.4, key: 'petal',
    // La normal inflada no debe invertirse en la cara trasera de la carta.
    frag: f => f.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;'),
  });
  const kinds = [11, 23, 37, 58].map(s => { const n = colonize(s, { attractors: 1000, step: 0.24, kill: 0.42, reach: 2.6 }); return { b: branches(n, 0), f: blossoms(n, s, mobile ? 1.0 : 1.5, 0.27) }; });
  kinds.forEach((k, v) => {
    const mine = spots.filter((_, i) => i % 4 === v);
    const b = new THREE.InstancedMesh(k.b, barkP, mine.length), f = new THREE.InstancedMesh(k.f, petal, mine.length);
    b.userData.dual = [barkP, barkT];
    mine.forEach((s, i) => { place(b, i, s); place(f, i, s); });
    for (const m of [b, f]) { m.castShadow = m.receiveShadow = true; G.real.add(m); }
  });
  // Bosque lejano: mismo algoritmo, menos ramas y flores más grandes.
  const n = colonize(5, { attractors: 170, step: 0.55, kill: 0.9, reach: 4 });
  const fb = new THREE.InstancedMesh(branches(n, 0.03), barkP, far.length), ff = new THREE.InstancedMesh(blossoms(n, 5, 2.2, 0.62), petal, far.length), c = new THREE.Color();
  fb.userData.dual = [barkP, barkT];
  far.forEach((s, i) => { place(fb, i, s); place(ff, i, s); ff.setColorAt(i, c.setHSL(0.95 + r() * 0.04, 0.5, 0.8 + r() * 0.16)); });
  G.real.add(fb, ff);
  G.stats = kinds.reduce((a, k) => a + k.f.index.count / 6, 0);
  return G;
}
function ok(x, z) { return pond(x, z) > 2.4 && pathDist(x, z) > 2.6 && !(Math.abs(x - TEMPLE.x) < 13 && Math.abs(z - TEMPLE.z) < 12); }
