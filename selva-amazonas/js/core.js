// Configuración compartida: calidad, uniforms globales, azar con semilla y ruido en CPU.
import * as THREE from 'three';

const TIERS = {
  alta: {
    tex: 1024, cliff: [4096, 1024], cliffGrid: [680, 128], ground: 0.42, shadow: 4096, dpr: 1.5, msaa: 4,
    grass: 21000, ferns: 620, bushes: 330, broad: 230, palms: 44, cover: 1500, pebbles: 1300, vines: 260, litter: 2400,
    treeDepth: 6, treeCards: 0.72, rimTrees: 40, midTrees: 58, farTrees: 120, sideTrees: 40,
    refl: 0.6, half: 0.5, vol: 30, ao: [3, 6], pcss: [12, 20], mist: 460, spray: 2600, motes: 420, lambert: false,
  },
  media: {
    tex: 1024, cliff: [2048, 512], cliffGrid: [520, 110], ground: 0.45, shadow: 2048, dpr: 1.25, msaa: 4,
    grass: 9500, ferns: 330, bushes: 190, broad: 130, palms: 28, cover: 800, pebbles: 600, vines: 170, litter: 1100,
    treeDepth: 5, treeCards: 0.8, rimTrees: 32, midTrees: 40, farTrees: 80, sideTrees: 28,
    refl: 0.45, half: 0.5, vol: 18, ao: [2, 5], pcss: [8, 12], mist: 280, spray: 1300, motes: 240, lambert: false,
  },
  baja: {
    tex: 512, cliff: [2048, 512], cliffGrid: [360, 80], ground: 0.6, shadow: 2048, dpr: 1, msaa: 0,
    grass: 4000, ferns: 180, bushes: 110, broad: 70, palms: 18, cover: 300, pebbles: 260, vines: 100, litter: 450,
    treeDepth: 5, treeCards: 0.55, rimTrees: 26, midTrees: 26, farTrees: 50, sideTrees: 18,
    refl: 0.35, half: 0.5, vol: 12, ao: [2, 4], pcss: [5, 8], mist: 160, spray: 700, motes: 120, lambert: true,
  },
};

export function pickTier() {
  const q = new URLSearchParams(location.search).get('q');
  let saved = null;
  try { saved = localStorage.getItem('selva-calidad'); } catch { /* sin almacenamiento */ }
  const phone = matchMedia('(pointer: coarse)').matches || Math.min(screen.width, screen.height) < 700;
  const name = TIERS[q] ? q : TIERS[saved] ? saved : phone ? 'media' : 'alta';
  return { name, ...TIERS[name] };
}

// El juego (amazonical/) define SELVA antes de cargar para pisar la calidad y cerrar el mapa.
export const T = { ...pickTier(), ...globalThis.SELVA };
export const FIELD = []; // instancias sembradas, para que el juego las recorte por distancia

// Un uniform por técnica (0 = apagada, 1 = encendida). Se comparten por referencia entre todos los materiales.
const u = (value) => ({ value });
export const U = {
  uTime: u(0),
  uDisp: u(0), uFrac: u(0), uAlpha: u(0), uTex: u(0), uShadow: u(0), uAO: u(0),
  uRefl: u(0), uFlow: u(0), uPart: u(0), uVol: u(0), uGlow: u(0),
  uSunDir: u(new THREE.Vector3(-0.45, 0.72, 0.46).normalize()),
  uSunCol: u(new THREE.Color(1.0, 0.885, 0.70)),
  uFogCol: u(new THREE.Color(1.85, 2.0, 1.82)),
  uFogSun: u(new THREE.Color(1.75, 1.50, 1.12)),
  uFogD: u(0.0046),
  uShMap: u(null), uShMat: u(new THREE.Matrix4()),
  uHard: u(0), uSub: u(0), // sombra de borde duro; cámara bajo el agua
  // Hora del día (el juego los mueve): luz general respecto del mediodía, cenit, nubes, disco del sol y agua turbia bajo la cámara.
  uLuz: u(new THREE.Vector3(1, 1, 1)), uCenit: u(new THREE.Vector3(0.30, 0.44, 0.60)), uNube: u(new THREE.Vector3(0.92, 0.94, 0.94)), uSol: u(1), uBarro: u(0),
};

export const GLOB = /* glsl */`
uniform float uTime,uDisp,uFrac,uAlpha,uTex,uShadow,uRefl,uFlow,uPart,uVol,uGlow,uFogD,uHard,uSub,uSol,uBarro;
uniform vec3 uSunDir,uSunCol,uFogCol,uFogSun,uLuz,uCenit,uNube;
`;

// Niebla exponencial con altura; simétrica respecto del agua para que el reflejo use la misma bruma.
export const FOG = /* glsl */`
vec3 hazeCol(vec3 rd){
  float s=max(dot(rd,uSunDir),0.);
  return mix(mix(uFogCol,uFogSun,.16*s+.5*pow(s,7.)),mix(vec3(.055,.120,.078),vec3(.105,.062,.026),uBarro)*uLuz*(.55+.9*max(rd.y,0.)),uSub);
}
float hazeT(vec3 wp){
  float d=distance(wp,cameraPosition);if(uSub>.5)return exp(-d*mix(.30,1.15,uBarro));
  float my=.5*(abs(cameraPosition.y)+max(wp.y,0.));
  float e=max(d-9.,0.);return exp(-e*pow(e*.0165,3.)*uFogD*(1.-.22*uVol)*(.7+.6*exp(-my*.05)));
}
vec3 haze(vec3 c,vec3 wp){ return mix(hazeCol(normalize(wp-cameraPosition)),c,hazeT(wp)); }
`;

export function rng(seed) {
  let a = seed >>> 0;
  const f = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  f.range = (lo, hi) => lo + (hi - lo) * f();
  f.sign = () => (f() < 0.5 ? -1 : 1);
  f.pick = (arr) => arr[Math.floor(f() * arr.length)];
  return f;
}

export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

function h3(x, y, z) {
  let n = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483647);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

export function noise3(x, y, z) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z);
  const fx = x - i, fy = y - j, fz = z - k;
  const a = fx * fx * (3 - 2 * fx), b = fy * fy * (3 - 2 * fy), c = fz * fz * (3 - 2 * fz);
  const l = (p, q, t) => p + (q - p) * t;
  return l(
    l(l(h3(i, j, k), h3(i + 1, j, k), a), l(h3(i, j + 1, k), h3(i + 1, j + 1, k), a), b),
    l(l(h3(i, j, k + 1), h3(i + 1, j, k + 1), a), l(h3(i, j + 1, k + 1), h3(i + 1, j + 1, k + 1), a), b), c) * 2 - 1;
}
export const noise2 = (x, y) => noise3(x, y, 7.31);
export function fbm3(x, y, z, oct = 4) {
  let s = 0, a = 0.5;
  for (let i = 0; i < oct; i++) { s += a * noise3(x, y, z); x = x * 2.03 + 11.7; y = y * 2.03 + 5.1; z = z * 2.03 + 3.3; a *= 0.5; }
  return s;
}
export const fbm2 = (x, y, oct = 4) => fbm3(x, y, 1.7, oct);

// Voronoi 3D en CPU con planos inclinados: da caras de fractura a las rocas sueltas.
export function facets3(x, y, z, seed = 0) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z);
  let f1 = 9, f2 = 9, h = 0;
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) {
    const X = i + a, Y = j + b, Z = k + c;
    const px = X + h3(X, Y, Z + seed), py = Y + h3(X + 57, Y, Z + seed), pz = Z + h3(X, Y + 91, Z + seed);
    const dx = x - px, dy = y - py, dz = z - pz, d = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (d < f1) {
      f2 = f1; f1 = d;
      h = h3(X, Y + 13, Z + seed + 5) + dx * (h3(X + 3, Y, Z) - 0.5) + dy * (h3(X, Y + 7, Z) - 0.5) + dz * (h3(X, Y, Z + 9) - 0.5);
    } else if (d < f2) f2 = d;
  }
  return { h, edge: f2 - f1 };
}

// Constructor simple de geometría (posición, normal, uv, extra, color).
export class Geo {
  constructor() { this.p = []; this.n = []; this.uv = []; this.f = []; this.c = []; this.i = []; this.e = []; }
  get count() { return this.p.length / 3; }
  v(p, n, u, v, f0 = 0, f1 = 1, c = null, e = null) {
    const k = this.p.length / 3;
    this.p.push(p.x, p.y, p.z); this.n.push(n.x, n.y, n.z); this.uv.push(u, v); this.f.push(f0, f1);
    if (c) this.c.push(c.r, c.g, c.b);
    if (e) this.e.push(e.x, e.y, e.z);
    return k;
  }
  tri(a, b, c) { this.i.push(a, b, c); }
  quad(a, b, c, d) { this.i.push(a, b, c, a, c, d); }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('aF', new THREE.Float32BufferAttribute(this.f, 2));
    if (this.c.length) g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    if (this.e.length) g.setAttribute('aE', new THREE.Float32BufferAttribute(this.e, 3));
    g.setIndex(this.count > 65535 ? new THREE.Uint32BufferAttribute(this.i, 1) : new THREE.Uint16BufferAttribute(this.i, 1));
    g.computeBoundingSphere();
    return g;
  }
}

const _t = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _q = new THREE.Quaternion();
// Tubo por transporte paralelo. radius(i, theta) puede deformar la sección (raíces, nudos).
export function tube(geo, pts, radius, sides, { flex = () => 0, vScale = 1, uScale = 1, color = null, cap = false, v0 = 0, ao = () => 1 } = {}) {
  const N = new THREE.Vector3(), B = new THREE.Vector3(), prev = new THREE.Vector3();
  let len = v0, first = -1;
  const P = new THREE.Vector3(), NN = new THREE.Vector3();
  for (let i = 0; i < pts.length; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    _t.subVectors(b, a).normalize();
    if (i === 0) {
      N.set(Math.abs(_t.y) > 0.9 ? 1 : 0, Math.abs(_t.y) > 0.9 ? 0 : 1, 0).cross(_t).normalize();
    } else {
      _q.setFromUnitVectors(prev, _t); N.applyQuaternion(_q); len += pts[i].distanceTo(pts[i - 1]);
    }
    prev.copy(_t); B.crossVectors(_t, N);
    for (let s = 0; s <= sides; s++) {
      const th = (s / sides) * Math.PI * 2, r = radius(i, th);
      NN.copy(N).multiplyScalar(Math.cos(th)).addScaledVector(B, Math.sin(th));
      P.copy(pts[i]).addScaledVector(NN, r);
      const k = geo.v(P, NN, (s / sides) * uScale, len * vScale, flex(i), ao(i), color);
      if (first < 0) first = k;
    }
  }
  const w = sides + 1;
  for (let i = 0; i < pts.length - 1; i++) for (let s = 0; s < sides; s++) {
    const a = first + i * w + s; geo.quad(a, a + 1, a + w + 1, a + w);
  }
  if (cap) {
    for (const [i, sgn] of [[0, -1], [pts.length - 1, 1]]) {
      _t.subVectors(pts[Math.min(pts.length - 1, i + 1)], pts[Math.max(0, i - 1)]).normalize().multiplyScalar(sgn);
      const c = geo.v(pts[i], _t, 0.5, 0.5, flex(i), 1, color), ring = [];
      for (let s = 0; s <= sides; s++) {
        const o = (first + i * w + s) * 3; _a.set(geo.p[o], geo.p[o + 1], geo.p[o + 2]);
        ring.push(geo.v(_a, _t, 0.5 + 0.1 * Math.cos((s / sides) * 6.28), 0.5 + 0.1 * Math.sin((s / sides) * 6.28), flex(i), 1, color));
      }
      for (let s = 0; s < sides; s++) sgn > 0 ? geo.tri(c, ring[s], ring[s + 1]) : geo.tri(c, ring[s + 1], ring[s]);
    }
  }
}
export const vec = (x, y, z) => new THREE.Vector3(x, y, z);
