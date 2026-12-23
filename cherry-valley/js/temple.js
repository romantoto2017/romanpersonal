// 02 · Gramática de formas: "Castillo" se reescribe regla por regla hasta que solo quedan vigas, papel y tejas.
import * as THREE from 'three';
import { Geo, rng, lerp, patch, U } from './util.js';
import { height, TEMPLE, pond } from './terrain.js';

const Mx = (x, y, z, ry = 0) => new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z);
const mul = (a, b) => a.clone().multiply(b);

class Builder {
  constructor() {
    this.wood = new Geo(1); this.dark = new Geo(2); this.plaster = new Geo(3); this.stone = new Geo(4); this.slate = new Geo(5);
    this.gold = new Geo(6); this.paper = new Geo(7); this.red = new Geo(8); this.slab = new Geo(9);
    this.tiles = []; this.caps = []; this.hang = []; this.r = rng(12);
  }
}

// Una cara de tejado curva. L = medio largo en alero/cumbrera, z = distancia al eje, con esquinas que se levantan.
function roofFace(B, M, { L0, L1, z0, z1, y0, H, lift = 0.5, hip = true }) {
  const P = (x, t, o = 0) => {
    const L = lerp(L0, L1, t), k = Math.min(1, Math.abs(x) / L);
    return [x, y0 + o + H * (0.52 * t + 0.48 * t * t) + lift * Math.pow(k, 4) * (1 - t) * (1 - t), lerp(z0, z1, t)];
  };
  const f = o => (u, v) => { const L = lerp(L0, L1, v); return P((u * 2 - 1) * L, v, o); };
  const slope = Math.hypot(z0 - z1, H);
  B.slate.surf(M, f(0), 28, 8, L0 * 2, slope);
  B.dark.surf(M, f(-0.17), 28, 8, L0 * 2, slope, true);
  for (let i = 0; i < 28; i++) {                                   // canto del alero
    const a = f(0)(i / 28, 0), b = f(0)((i + 1) / 28, 0);
    B.dark.quad(M, [a[0], a[1] - 0.17, a[2]], [b[0], b[1] - 0.17, b[2]], b, a);
  }
  for (let x = -L0 + 0.25; x < L0 - 0.2; x += 0.42) {              // cabios
    const t = Math.min(0.7, hip ? (L0 - Math.abs(x)) / Math.max(0.01, L0 - L1) : 0.7), a = P(x, 0.02, -0.25), b = P(x, Math.max(0.05, t), -0.25);
    B.wood.beam(M, a, b, 0.1, 0.13);
  }
  // Símbolo terminal "Teja": solo guarda la matriz, el paso 03 las instancia.
  const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(), Z = new THREE.Vector3(), n = Math.round(L0 * 2 / 0.3), rows = Math.round(slope / 0.36);
  for (let i = 0; i < n; i++) for (let j = 0; j < rows; j++) {
    const x = -L0 + (i + 0.5) * (L0 * 2 / n), t = (j + 0.5) / rows; if (Math.abs(x) > lerp(L0, L1, t + 0.5 / rows) - 0.02) continue;
    const a = P(x, Math.max(0, t - 0.5 / rows)), b = P(x, Math.min(1, t + 0.5 / rows)), e = P(x + 0.05, t), g = P(x - 0.05, t);
    Z.set(a[0] - b[0], a[1] - b[1], a[2] - b[2]).normalize(); X.set(e[0] - g[0], e[1] - g[1], e[2] - g[2]).normalize(); Y.crossVectors(Z, X).normalize(); X.crossVectors(Y, Z);
    const m = new THREE.Matrix4().makeBasis(X, Y, Z).setPosition(...P(x, t)).premultiply(M);
    B.tiles.push(m); if (!j) B.caps.push(m);
  }
  return P;
}
function ridge(B, M, a, b, w = 0.3, h = 0.34, lift = 0) {          // cumbrera con hilada clara
  B.slate.beam(M, a, b, w, h); const up = q => [q[0], q[1] + h * 0.5 + 0.05, q[2]];
  B.slate.beam(M, up(a), up(b), w * 0.62, 0.14);
}
function hipRidges(B, M, P, L0, L1) {
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) {
    const q = t => { const p = P(s * lerp(L0, L1, t), t); p[1] += 0.1; return p; };
    ridge(B, M, q(i / 6), q((i + 1) / 6 + 0.01), 0.26, 0.26);
    if (!i) { const e = q(0); B.gold.box(M, e[0], e[1] + 0.1, e[2], 0.24, 0.26, 0.24); }
  }
}
function shachi(B, M, x, y, dir) {                                 // shachihoko: pez dorado de la cumbrera
  let px = x, py = y;
  for (let i = 0; i < 9; i++) {
    const t = i / 8, nx = x + dir * (-0.25 + 0.55 * Math.sin(t * 2.4)), ny = y + 0.1 + t * 1.15, w = 0.27 * (1 - t * 0.72);
    B.gold.beam(M, [px, py, 0], [nx, ny, 0], w * 1.1, w * 1.5); px = nx; py = ny;
  }
  for (const s of [-1, 0, 1]) B.gold.beam(M, [px, py - 0.05, 0], [px - dir * 0.1 + s * 0.2, py + 0.42, s * 0.12], 0.05, 0.2);
}
function gableRoof(B, M, { L, W, y0, H, lift = 0.22, orn = true }) { // dos aguas con hastial
  for (const s of [0, Math.PI]) roofFace(B, mul(M, Mx(0, 0, 0, s)), { L0: L + 0.55, L1: L + 0.55, z0: W + 0.35, z1: 0, y0, H, lift, hip: false });
  const y = t => y0 + H * (0.52 * t + 0.48 * t * t);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 10; i++) {
      const a = i / 10, b = (i + 1) / 10, X = s * (L - 0.1), za = (W + 0.35) * (1 - a), zb = (W + 0.35) * (1 - b);
      const q = [[X, y0 - 0.1, za], [X, y0 - 0.1, zb], [X, y(b) - 0.15, zb], [X, y(a) - 0.15, za]], m = q.map(v => [v[0], v[1], -v[2]]);
      s > 0 ? (B.plaster.quad(M, ...q), B.plaster.quad(M, m[1], m[0], m[3], m[2])) : (B.plaster.quad(M, q[1], q[0], q[3], q[2]), B.plaster.quad(M, ...m));
      for (const k of [-1, 1]) B.dark.beam(M, [s * (L + 0.5), y(a) - 0.12, k * za], [s * (L + 0.5), y(b) - 0.12, k * zb], 0.1, 0.36);
    }
    B.dark.box(M, s * (L - 0.02), y0 + H * 0.42, 0, 0.12, 0.14, W * 1.05); B.dark.box(M, s * (L - 0.02), y0 + H * 0.45, 0, 0.12, H * 0.9, 0.16);
    if (orn) B.gold.lathe(mul(M, new THREE.Matrix4().makeRotationZ(-Math.PI / 2).setPosition(s * (L + 0.58), y0 + H - 0.42, 0)), 0, 0, [[0, -0.06], [0.24, -0.06], [0.24, 0.06], [0, 0.06]], 10);
  }
  ridge(B, M, [-L - 0.6, y0 + H + 0.14, 0], [L + 0.6, y0 + H + 0.14, 0], 0.36, 0.46);
}

// ---- Las reglas ----
const RULES = {
  Castillo(B, s, emit) {
    emit('Basamento', { ...s, w: s.w + 2.4, d: s.d + 2.4, h: s.base });
    let y = s.base;
    s.floors.forEach((f, i) => { emit('Piso', { M: mul(s.M, Mx(0, y, 0)), ...f, i, next: s.floors[i + 1] }); y += f.h + f.roof; });
  },
  Basamento(B, s, emit) {
    const e = 0.75, g = t => Math.pow(1 - t, 1.6) * e;             // muro ishigaki con talud curvo
    for (let k = 0; k < 4; k++) {
      const M = mul(s.M, Mx(0, 0, 0, k * Math.PI / 2)), w = (k % 2 ? s.d : s.w) / 2, d = (k % 2 ? s.w : s.d) / 2;
      B.stone.surf(M, (u, v) => { const o = g(v); return [(u * 2 - 1) * (w + o), -0.6 + v * (s.h + 0.6), d + o]; }, 1, 6, w * 0.8, s.h * 0.45);
    }
    B.slab.box(s.M, 0, s.h - 0.08, 0, s.w, 0.17, s.d);
    const n = 7, W = 3.6;
    for (let i = 0; i < n; i++) B.slab.box(s.M, 0, (s.h * (i + 0.5)) / n - 0.25, s.d / 2 + 0.45 + (n - i) * 0.36 - 0.36, W, s.h / n + 0.5, 0.42);
    for (const k of [-1, 1]) B.slab.beam(s.M, [k * (W / 2 + 0.2), 0.25, s.d / 2 + n * 0.36 + 0.5], [k * (W / 2 + 0.2), s.h + 0.12, s.d / 2 + 0.1], 0.4, 0.55);
    emit('Baranda', { M: mul(s.M, Mx(0, s.h, 0)), w: s.w - 0.3, d: s.d - 0.3, gap: W });
  },
  Piso(B, s, emit) {
    for (let k = 0; k < 4; k++) {
      const o = k % 2, w = o ? s.d : s.w, d = (o ? s.w : s.d) / 2;
      emit('Fachada', { M: mul(s.M, Mx(0, 0, 0, k * Math.PI / 2)).multiply(Mx(0, 0, d)), w, h: s.h, i: s.i, side: k });
    }
    if (s.i) emit('Baranda', { M: mul(s.M, Mx(0, 0.02, 0)), w: s.w + 1, d: s.d + 1, deck: true });
    s.next ? emit('Alero', s) : emit('Irimoya', s);
  },
  Fachada(B, s, emit) {                                             // se parte en vanos iguales
    const n = Math.max(3, Math.round(s.w / 1.75) | 1), b = s.w / n;
    for (let i = 0; i <= n; i++) { B.wood.box(s.M, -s.w / 2 + i * b, s.h / 2, 0, 0.24, s.h, 0.24); emit('Ménsula', { M: mul(s.M, Mx(-s.w / 2 + i * b, s.h, 0)) }); }
    for (const [y, h] of [[0.09, 0.18], [s.h * 0.74, 0.15], [s.h - 0.1, 0.24]]) B.wood.box(s.M, 0, y, 0.02, s.w + 0.2, h, 0.2);
    for (let i = 0; i < n; i++) {
      const mid = i === (n - 1) / 2, edge = i === 0 || i === n - 1;
      const S = { M: mul(s.M, Mx(-s.w / 2 + (i + 0.5) * b, 0, 0)), w: b - 0.22, h: s.h * 0.74 - 0.1, H: s.h };
      emit(s.side === 0 && s.i === 0 && mid ? 'Puerta' : edge && s.i < 2 ? 'Muro' : 'Shoji', S);
      B.plaster.box(S.M, 0, s.h * 0.86, -0.03, b - 0.2, s.h * 0.24, 0.08);
    }
  },
  Ménsula(B, s) { [[0.34, 0.06], [0.62, 0.24], [0.95, 0.42]].forEach(([w, y]) => { B.wood.box(s.M, 0, y - 0.1, 0.22, w, 0.12, 0.16); B.wood.box(s.M, 0, y, w * 0.5, 0.15, 0.13, w); }); },
  Muro(B, s) { B.plaster.box(s.M, 0, s.h / 2 + 0.1, -0.03, s.w, s.h, 0.08); B.dark.box(s.M, 0, s.h * 0.2 + 0.1, 0.03, s.w, s.h * 0.36, 0.05); },
  Shoji(B, s) {
    const y0 = s.h * 0.24, h = s.h - y0, w = s.w;
    B.dark.box(s.M, 0, y0 / 2 + 0.14, 0, w, y0 - 0.02, 0.07);
    const lit = 0.55 + B.r() * 0.45;                                // cada panel tiene su propia luz
    for (const k of [-1, 1]) {
      const x = k * w / 4, W = w / 2;
      B.paper.quad(s.M, [x - W / 2, y0 + 0.1, 0.01], [x + W / 2, y0 + 0.1, 0.01], [x + W / 2, y0 + h + 0.06, 0.01], [x - W / 2, y0 + h + 0.06, 0.01], [k < 0 ? 0 : 0.5, lit, k < 0 ? 0.5 : 1, lit, k < 0 ? 0.5 : 1, lit + 1, k < 0 ? 0 : 0.5, lit + 1].map((v, i) => (i % 2 ? (v > 1 ? 1 : 0) + 2 * Math.round(lit * 8) : v)));
      for (const e of [-1, 1]) B.wood.box(s.M, x + e * (W / 2 - 0.03), y0 + h / 2 + 0.08, 0.045, 0.06, h, 0.06);
      for (let i = 1; i < 3; i++) B.wood.box(s.M, x - W / 2 + (W * i) / 3, y0 + h / 2 + 0.08, 0.03, 0.022, h, 0.025);
      for (let i = 0; i <= 5; i++) B.wood.box(s.M, x, y0 + 0.1 + ((h - 0.05) * i) / 5, 0.03, W, i % 5 ? 0.022 : 0.06, 0.03);
    }
  },
  Puerta(B, s, emit) {
    B.dark.box(s.M, 0, s.h / 2 + 0.1, -0.5, s.w, s.h, 0.06);
    emit('Shoji', { ...s, M: mul(s.M, Mx(0, 0, -0.28)) });
    for (const k of [-1, 1]) for (let i = 0; i < 4; i++) B.dark.box(mul(s.M, Mx(k * s.w / 2, 0, 0.1, k * -1.9)), k * -0 + (i + 0.5) * 0.19, s.h / 2 + 0.1, 0, 0.18, s.h, 0.07);
    for (const k of [-1, 1]) B.gold.box(s.M, k * (s.w / 2 + 0.1), s.h * 0.55, 0.14, 0.14, 0.14, 0.05);
    B.hang.push(mul(s.M, Mx(-1.45, s.h + 0.0, 1.5)), mul(s.M, Mx(1.45, s.h + 0.0, 1.5)));
  },
  Alero(B, s, emit) {
    const n = s.next, o = s.eave, y0 = s.h + 0.32;
    for (let k = 0; k < 4; k++) {
      const q = k % 2, a = (q ? s.d : s.w) / 2, b = (q ? s.w : s.d) / 2, A = (q ? n.d : n.w) / 2, D = (q ? n.w : n.d) / 2, M = mul(s.M, Mx(0, 0, 0, k * Math.PI / 2));
      const P = roofFace(B, M, { L0: a + o, L1: A, z0: b + o, z1: D, y0, H: s.h + s.roof - y0, lift: 0.75 });
      hipRidges(B, M, P, a + o, A);
    }
    if (s.i === 0) emit('Chidori', { M: mul(s.M, Mx(0, 0, 0)), w: s.w, d: s.d, o, y0, next: n, top: s.h + s.roof });
  },
  Chidori(B, s) {                                                   // hastial triangular sobre el alero
    const z = s.d / 2 + s.o * 0.45, L = (z - s.next.d / 2) / 2 + 0.1;
    gableRoof(B, mul(s.M, Mx(0, 0, z - L, Math.PI / 2)), { L, W: 2.1, y0: s.y0 + 0.42, H: s.top - s.y0 - 0.05, lift: 0.18 });
  },
  Irimoya(B, s) {
    const o = s.eave, y0 = s.h + 0.32, w = s.w / 2 - 0.35, d = s.d / 2 - 0.1, H1 = s.roof * 0.42;
    for (let k = 0; k < 4; k++) {
      const q = k % 2, M = mul(s.M, Mx(0, 0, 0, k * Math.PI / 2)), a = (q ? s.d : s.w) / 2 + o, b = (q ? s.w : s.d) / 2 + o;
      const P = roofFace(B, M, { L0: a, L1: q ? d : w, z0: b, z1: q ? w : d, y0, H: H1, lift: 0.75 }); hipRidges(B, M, P, a, q ? d : w);
    }
    gableRoof(B, s.M, { L: w, W: d - 0.2, y0: y0 + H1 - 0.08, H: s.roof * 0.72 });
    for (const k of [-1, 1]) shachi(B, s.M, k * (w + 0.35), y0 + H1 + s.roof * 0.72 + 0.3, k);
  },
  Baranda(B, s) {
    for (let k = 0; k < 4; k++) {
      const q = k % 2, w = q ? s.d : s.w, d = (q ? s.w : s.d) / 2, M = mul(s.M, Mx(0, 0, 0, k * Math.PI / 2)), gap = k ? 0 : s.gap || 0;
      if (s.deck) B.wood.box(M, 0, 0, d - 0.25, w, 0.1, 0.6);
      const runs = gap ? [[-w / 2, -gap / 2], [gap / 2, w / 2]] : [[-w / 2, w / 2]];
      for (const [a, b] of runs) {
        for (const [y, t] of [[0.72, 0.09], [0.45, 0.05], [0.2, 0.05]]) B.wood.box(M, (a + b) / 2, y, d, b - a + (y > 0.7 ? 0.3 : 0), t, t);
        const n = Math.max(1, Math.round((b - a) / 1.5));
        for (let i = 0; i <= n; i++) { const x = lerp(a, b, i / n); B.wood.box(M, x, 0.4, d, 0.11, 0.8, 0.11); B.gold.box(M, x, 0.83, d, 0.13, 0.07, 0.13); }
      }
    }
  },
};
function derive(B, axiom, scope) {
  const q = [[axiom, scope]]; let n = 0;
  while (q.length) { const [sym, s] = q.pop(); n++; RULES[sym](B, s, (a, b) => q.push([a, b])); }
  return n;
}

function bridge(B, M) {
  const L = 7.6, W = 1.35, y = x => 0.72 + 2.05 * (1 - (x / L) ** 2), n = 44;
  for (let i = 0; i < n; i++) { const a = lerp(-L, L, i / n), b = lerp(-L, L, (i + 0.9) / n); B.wood.beam(M, [(a + b) / 2 - 0.001, (y(a) + y(b)) / 2, -W], [(a + b) / 2, (y(a) + y(b)) / 2, W], b - a, 0.1); }
  for (const s of [-1, 1]) {
    for (let i = 0; i < 24; i++) {
      const a = lerp(-L, L, i / 24), b = lerp(-L, L, (i + 1) / 24) + 0.01;
      B.red.beam(M, [a, y(a) - 0.24, s * (W - 0.05)], [b, y(b) - 0.24, s * (W - 0.05)], 0.2, 0.36);
      for (const [h, t] of [[0.98, 0.13], [0.6, 0.08], [0.28, 0.07]]) B.red.beam(M, [a, y(a) + h, s * W], [b, y(b) + h, s * W], t, t);
    }
    for (let i = 0; i <= 8; i++) {
      const x = lerp(-L, L, i / 8), big = i % 4 === 0, t = big ? 0.13 : 0.08;
      B.red.lathe(M, x, s * W, [[t, -0.4], [t, big ? 1.22 : 0.98]], 10, y(x));
      if (big) B.gold.lathe(M, x, s * W, [[0.16, 0], [0.16, 0.08], [0.1, 0.12], [0.17, 0.24], [0.13, 0.36], [0, 0.52]], 12, y(x) + 1.22);
    }
    for (const x of [-3.4, 0, 3.4]) B.red.lathe(M, x, s * (W - 0.15), [[0.15, -2.4], [0.13, y(x) - 0.3]], 10);
  }
  for (const x of [-3.4, 0, 3.4]) B.red.beam(M, [x, y(x) - 0.55, -W - 0.2], [x, y(x) - 0.55, W + 0.2], 0.22, 0.24);
}
function torii(B, M) {
  for (const s of [-1, 1]) { B.red.beam(M, [s * 1.95, -0.3, 0], [s * 1.7, 4.4, 0], 0.34, 0.34); B.dark.lathe(M, s * 1.94, 0, [[0.32, -0.3], [0.32, 0.45], [0.25, 0.5]], 14); }
  B.red.box(M, 0, 3.55, 0, 4.7, 0.3, 0.22); B.dark.box(M, 0, 3.98, 0, 0.5, 0.62, 0.16); B.gold.box(M, 0, 3.98, 0.09, 0.34, 0.46, 0.03);
  const y = x => 4.5 + 0.045 * x * x;
  for (let i = 0; i < 12; i++) { const a = lerp(-3, 3, i / 12), b = lerp(-3, 3, (i + 1) / 12); B.red.beam(M, [a, y(a), 0], [b, y(b), 0], 0.36, 0.26); B.dark.beam(M, [a * 1.05, y(a) + 0.23, 0], [b * 1.05, y(b) + 0.23, 0], 0.5, 0.2); }
}
function toro(B, M) {                                                // farol de piedra
  const six = Math.PI / 6;
  B.slab.lathe(M, 0, 0, [[0.5, -0.3], [0.5, 0.14], [0.36, 0.24], [0.17, 0.3], [0.15, 1.0], [0.2, 1.05], [0.42, 1.2], [0.42, 1.3], [0, 1.3]], 6, 0, six);
  B.slab.lathe(M, 0, 0, [[0.3, 1.72], [0.66, 1.76], [0.62, 1.86], [0.2, 2.14], [0.1, 2.18], [0.15, 2.3], [0, 2.46]], 6, 0, six);
  B.slab.lathe(M, 0, 0, [[0, 1.71], [0.64, 1.75]].reverse(), 6, 0, six);
  for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + six; B.slab.box(M, Math.cos(a) * 0.29, 1.52, -Math.sin(a) * 0.29, 0.09, 0.46, 0.09); }
  B.paper.lathe(M, 0, 0, [[0.23, 0], [0.23, 0.44]].map(([r, h]) => [r, h]), 6, 1.29, six);
}
function nobori(B, M) { B.dark.beam(M, [0, -0.3, 0], [0, 5.6, 0], 0.08, 0.08); B.dark.beam(M, [-0.04, 5.35, 0], [0.95, 5.35, 0], 0.05, 0.05); }

export function buildStructures(T) {
  const B = new Builder(), y = height(TEMPLE.x, TEMPLE.z), S = Mx(TEMPLE.x, y, TEMPLE.z).multiply(new THREE.Matrix4().makeScale(0.92, 0.92, 0.92));
  const floors = [
    { w: 12.6, d: 9, h: 3.1, roof: 1.75, eave: 1.75 }, { w: 9.2, d: 6.3, h: 2.35, roof: 1.55, eave: 1.45 }, { w: 6.2, d: 4.3, h: 2.1, roof: 3.0, eave: 1.35 },
  ];
  const rules = derive(B, 'Castillo', { M: S, w: 12.6, d: 9, base: 1.7, floors });
  const BR = Mx(-9.4, 0, -8, 0.03); bridge(B, BR); torii(B, Mx(-19.6, height(-19.6, -5.2), -5.2, 0.95));
  const toros = [[-1.4, -5.8], [-1.6, -10.2], [5.2, -14.6], [10.8, -14.6], [-17.6, -5.2], [17.6, -3.4], [11.2, -5.6], [-12.2, 9.6]].filter(([x, z]) => pond(x, z) > 0.2);
  toros.forEach(([x, z], i) => toro(B, Mx(x, height(x, z), z, i)));
  const flags = [[2.6, -16], [0.4, -17.5], [13.4, -16], [15.6, -17.5]]; flags.forEach(([x, z]) => nobori(B, Mx(x, height(x, z), z)));

  const std = (o, t, scale) => { if (!t) return patch(new THREE.MeshStandardMaterial(o), { key: 's' }); const k = {}; for (const n in t) { k[n] = t[n].clone(); k[n].repeat.setScalar(scale); k[n].needsUpdate = true; } return patch(new THREE.MeshStandardMaterial({ ...o, ...k, roughness: 1 }), { key: 't' }); };
  const M = {
    wood: [std({ color: 0x7d5238, roughness: 0.9 }), std({ color: 0xc49a80 }, T.wood, 0.7)],
    dark: [std({ color: 0x3d2a24, roughness: 0.9 }), std({ color: 0x6d5148 }, T.wood, 0.7)],
    plaster: [std({ color: 0xf0e6d8, roughness: 1 }), std({ color: 0xffffff }, T.plaster, 0.4)],
    stone: [std({ color: 0x9a938a, roughness: 1 }), std({ color: 0xffffff }, T.stone, 0.42)],
    slab: [std({ color: 0xa39c92, roughness: 1 }), std({ color: 0xa9a196 }, T.bark2, 0.5)],
    slate: [std({ color: 0x4d5663, roughness: 0.8 }), std({ color: 0x8c8f99 }, T.slate, 0.5)],
    gold: [std({ color: 0xd8a640, roughness: 0.5 }), std({ color: 0xffc35a, roughness: 0.28, metalness: 1 })],
    red: [std({ color: 0xc8361c, roughness: 0.7 }), std({ color: 0xffffff }, T.lacquer, 0.8)],
  };
  const G = new THREE.Group();
  for (const k in M) { const m = new THREE.Mesh(B[k].build(), M[k][0]); m.userData.dual = M[k]; m.castShadow = m.receiveShadow = true; G.add(m); }

  // 04 · Papel washi: la vela vive detrás; más brillo cerca de ella, fibras y calor en los bordes.
  const paper = patch(new THREE.MeshStandardMaterial({ color: 0xf1e4cc, roughness: 1, side: THREE.DoubleSide }), {
    key: 'paper', trans: 0.5, vertPars: 'varying vec2 vQ;', vert: 'vQ = uv;',
    fragPars: `varying vec2 vQ; float hh(vec2 p){return fract(sin(dot(p,vec2(12.98,78.23)))*43758.5);}
      float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hh(i),hh(i+vec2(1,0)),f.x),mix(hh(i+vec2(0,1)),hh(i+1.),f.x),f.y);}`,
    frag: f => f.replace('#include <emissivemap_fragment>', `
      { float id = floor(vQ.y*.5), seed = hh(vec2(id, floor(vWp.x*.55)));
        vec2 q = vec2(fract(vQ.x), vQ.y-2.*id);
        float lamp = exp(-dot((q-vec2(.5,.36))*vec2(1.7,1.5),(q-vec2(.5,.36))*vec2(1.7,1.5))*1.7);
        float fib = .82+.18*vn(vWp.xy*vec2(38.,9.)+vWp.z*31.)+.12*vn(vWp.xy*vec2(7.,60.));
        float fl = 1.+.05*sin(uTime*5.+seed*40.)*sin(uTime*2.3+seed*9.);
        totalEmissiveRadiance += uGlow*fl*fib*mix(vec3(.62,.17,.03), vec3(1.75,.86,.27), lamp)*(.35+.8*seed+lamp*.7); }`),
  });
  const pm = new THREE.Mesh(B.paper.build(), paper); pm.castShadow = true; pm.receiveShadow = true; G.add(pm);

  // Estandartes con flor de cerezo, ondeando.
  const cv = document.createElement('canvas'); cv.width = 128; cv.height = 512; const g = cv.getContext('2d');
  g.fillStyle = '#efe3d2'; g.fillRect(0, 0, 128, 512); g.fillStyle = '#a81f18'; g.fillRect(0, 0, 128, 56); g.fillRect(0, 456, 128, 56);
  for (const cy of [140, 256, 372]) { g.save(); g.translate(64, cy); for (let i = 0; i < 5; i++) { g.rotate(1.2566); g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(28, -14, 24, -44, 6, -46); g.lineTo(0, -39); g.lineTo(-6, -46); g.bezierCurveTo(-24, -44, -28, -14, 0, 0); g.fill(); } g.fillStyle = '#efe3d2'; g.beginPath(); g.arc(0, 0, 7, 0, 7); g.fill(); g.restore(); g.fillStyle = '#a81f18'; }
  const ft = new THREE.CanvasTexture(cv); ft.colorSpace = THREE.SRGBColorSpace; ft.anisotropy = 8;
  const fg = new THREE.PlaneGeometry(0.85, 3.7, 6, 16).translate(0.47, 3.47, 0), fl = new THREE.InstancedMesh(fg, patch(new THREE.MeshStandardMaterial({ map: ft, side: THREE.DoubleSide, roughness: 1 }), {
    key: 'flag', trans: 1.6, vert: `{ float k = uv.x*uWind; vec3 q = (instanceMatrix*vec4(0.,0.,0.,1.)).xyz; transformed.z += k*(.16*sin(uTime*2.4-uv.x*3.+uv.y*5.+q.x)+.08*sin(uTime*4.1+uv.y*9.)); transformed.x -= k*.05*sin(uTime*1.3+q.x); }` }), flags.length);
  flags.forEach(([x, z], i) => fl.setMatrixAt(i, Mx(x, height(x, z), z, -0.15))); fl.castShadow = fl.receiveShadow = true; G.add(fl);

  // 03 · Tejas instanciadas: media caña + tapa redonda en el alero.
  const half = new Geo(1), R = 0.1, len = 0.47;
  half.surf(null, (u, v) => { const a = (1 - u) * Math.PI, r = R * (0.88 + 0.16 * v); return [Math.cos(a) * r, Math.sin(a) * r + 0.012 + 0.03 * v, (v - 0.5) * len]; }, 7, 1, 0.3, 0.45, true);
  half.surf(null, (u, v) => [R * 0.8 + u * (0.3 - R * 1.6), 0.018 + 0.028 * v + 0.03 * Math.pow(u * 2 - 1, 2), (v - 0.5) * len], 3, 1, 0.14, 0.45, true);
  half.box(null, 0.15, 0.03, len / 2, 0.16, 0.035, 0.01);
  const cap = new Geo(2); cap.lathe(new THREE.Matrix4().makeRotationX(Math.PI / 2), 0, 0, [[0.12, -0.03], [0.12, 0.05], [0.085, 0.05], [0.075, 0.03], [0, 0.035]], 10);
  const tm = new THREE.MeshStandardMaterial({ color: 0xa3a7b2, map: M.slate[1].map, roughnessMap: T.slate.roughnessMap, normalMap: M.slate[1].normalMap, roughness: 0.85, side: THREE.DoubleSide }); patch(tm, { key: 'tile' });
  const tiles = new THREE.Group(), c = new THREE.Color(), r = rng(3), jit = new THREE.Matrix4();
  for (const [g2, L] of [[half.build(), B.tiles], [cap.build(), B.caps]]) {
    const m = new THREE.InstancedMesh(g2, tm, L.length);
    L.forEach((q, i) => { m.setMatrixAt(i, L === B.caps ? mul(q, Mx(0, 0.05, 0.2)) : mul(q, jit.makeRotationY((r() - 0.5) * 0.05))); m.setColorAt(i, c.setHSL(0.6 + r() * 0.05, 0.08 * r(), 0.62 + r() * 0.36)); });
    m.castShadow = m.receiveShadow = true; tiles.add(m);
  }

  // Faroles de papel: colgantes y flotantes.
  const lan = new Geo(1), prof = []; for (let i = 0; i <= 24; i++) { const t = i / 24, a = t * Math.PI; prof.push([0.15 + 0.2 * Math.pow(Math.sin(a), 0.7) + 0.012 * Math.cos(i * Math.PI), -t * 0.8]); }
  lan.lathe(null, 0, 0, prof.reverse(), 18);
  const lm = patch(new THREE.MeshStandardMaterial({ color: 0xf6dcc0, roughness: 0.9, side: THREE.DoubleSide }), { key: 'chochin', trans: 0.6, vertPars: 'varying float vY;', vert: 'vY = position.y;',
    fragPars: 'varying float vY;', frag: f => f.replace('#include <emissivemap_fragment>', `{ float nv = saturate(dot(normal, normalize(vViewPosition)));
      float band = smoothstep(.0,.02,abs(vY+.4)-.27); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.62,.05,.03), band);
      vec3 hot = mix(vec3(1.5,.42,.10), vec3(3.6,1.9,.72), pow(nv,1.5)); hot = mix(hot, vec3(1.1,.09,.03)*(.5+nv), band);
      totalEmissiveRadiance += uGlow*hot*(.8+.2*sin(vY*188.))*(1.+.04*sin(uTime*4.+vWp.x*3.)); }`) });
  const eaves = B.hang; for (const x of [-5.6, -3.4, 3.4, 5.6]) eaves.push(mul(S, Mx(x, 1.7 + 3.05, 5.9)));
  for (const x of [-7.6, 7.6]) for (const z of [1.35]) eaves.push(mul(BR, Mx(x, 2.0, z + 0.32)));
  const hang = new THREE.InstancedMesh(lan.build(), lm, eaves.length); eaves.forEach((m, i) => hang.setMatrixAt(i, m)); hang.castShadow = true;
  const cords = new Geo(1); eaves.forEach((m, i) => { cords.box(m, 0, 0.02, 0, 0.3, 0.05, 0.3); cords.box(m, 0, -0.82, 0, 0.3, 0.05, 0.3); cords.box(m, 0, 0.25, 0, 0.02, 0.5, 0.02); });
  const cm = new THREE.Mesh(cords.build(), M.dark[0]); cm.userData.dual = M.dark;

  const fw = new Geo(1), fp = new Geo(2);
  fw.box(null, 0, 0.05, 0, 0.62, 0.08, 0.62); for (const i of [-1, 1]) for (const j of [-1, 1]) fw.box(null, i * 0.21, 0.33, j * 0.21, 0.035, 0.5, 0.035); for (const s of [-1, 1]) { fw.box(null, 0, 0.57, s * 0.21, 0.46, 0.03, 0.03); fw.box(null, s * 0.21, 0.57, 0, 0.03, 0.03, 0.46); }
  for (let k = 0; k < 4; k++) fp.quad(Mx(0, 0, 0, k * Math.PI / 2), [-0.2, 0.09, 0.2], [0.2, 0.09, 0.2], [0.2, 0.56, 0.2], [-0.2, 0.56, 0.2], [0, 0, 1, 0, 1, 1, 0, 1]);
  const FL = [[-2.5, 6.4], [0.4, -1.6], [6.6, 0.8], [11.5, 3.4], [-6.8, 1.2], [9.2, 8.4], [2.2, 2.4]], float = new THREE.Group();
  const f1 = new THREE.InstancedMesh(fw.build(), M.wood[1], FL.length), f2 = new THREE.InstancedMesh(fp.build(), paper, FL.length); float.add(f1, f2);
  const o = new THREE.Object3D();
  const tick = t => { FL.forEach(([x, z], i) => { o.position.set(x + Math.sin(t * 0.11 + i * 2) * 0.5, 0.01 + 0.018 * Math.sin(t * 1.1 + i), z + Math.cos(t * 0.09 + i) * 0.4); o.rotation.set(Math.sin(t * 0.9 + i) * 0.03, i + t * 0.05, Math.cos(t + i) * 0.03); o.scale.setScalar(1.15); o.updateMatrix(); f1.setMatrixAt(i, o.matrix); f2.setMatrixAt(i, o.matrix); }); f1.instanceMatrix.needsUpdate = f2.instanceMatrix.needsUpdate = true; };
  tick(0); f1.frustumCulled = f2.frustumCulled = false;
  G.add(hang, cm);

  // Paso 00: tres cajas con pirámide, un arco de cajas y nada más.
  const blk = new THREE.Group(), lam = c2 => new THREE.MeshLambertMaterial({ color: c2, flatShading: true });
  const add = (g3, c2, m) => { const q = new THREE.Mesh(g3, lam(c2)); q.applyMatrix4(m); blk.add(q); }; let h = 1.7;
  add(new THREE.BoxGeometry(15, 1.8, 11.4), 0x9a938a, mul(S, Mx(0, 0.8, 0)));
  floors.forEach(f => { add(new THREE.BoxGeometry(f.w, f.h, f.d), 0xe9ddca, mul(S, Mx(0, h + f.h / 2, 0))); const c4 = new THREE.CylinderGeometry(f.roof > 2 ? 0.05 : 0.5, 0.7071, 1, 4).rotateY(Math.PI / 4).scale(f.w + 3, f.roof + 0.3, f.d + 3); add(c4, 0x59616f, mul(S, Mx(0, h + f.h + f.roof / 2, 0))); h += f.h + f.roof; });
  for (let i = 0; i < 7; i++) { const a = -7.6 + i * 15.2 / 7, b = a + 15.2 / 7, Y = x => 0.72 + 2.05 * (1 - (x / 7.6) ** 2), g5 = new Geo(1); g5.beam(BR, [a, Y(a), 0], [b, Y(b), 0], 2.7, 0.35); add(g5.build(), 0xc8361c, new THREE.Matrix4()); }

  const lights = [[TEMPLE.x, y + 4.0, TEMPLE.z + 7.2, 34, 17], [TEMPLE.x, y + 8.4, TEMPLE.z + 5.4, 14, 11], [-2, 1.9, -6.4, 9, 9], [-16.6, 1.9, -6.6, 9, 9], [2.2, 0.55, 2.4, 3.2, 6], [-2.5, 0.55, 6.4, 3.2, 6], [6.6, 0.55, 0.8, 3.2, 6]].map(([x, y2, z, I, d]) => { const l = new THREE.PointLight(0xff9a45, 0, d, 1.8); l.position.set(x, y2, z); l.userData.I = I; return l; });
  return { real: G, blocks: blk, tiles, float, lights, tick, rules, tileCount: B.tiles.length };
}
