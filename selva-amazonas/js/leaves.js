// Hojas modeladas en 3D y horneadas a tarjetas planas (color + alfa + normal). Es la materia prima del alpha masking.
import * as THREE from 'three';
import { T, Geo, rng, vec, clamp } from './core.js';
import { target, NOISE, TX, R } from './bake.js';

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _n = new THREE.Vector3(), _nm = new THREE.Matrix3();

const SHAPE = {
  ellip: (t) => Math.pow(Math.sin(Math.PI * Math.pow(t, 0.82)), 0.75) * 0.5,
  lance: (t) => Math.pow(Math.sin(Math.PI * Math.pow(t, 0.6)), 0.9) * 0.5,
  heart: (t) => (t < 0.2 ? Math.pow(t / 0.2, 0.42) * 0.5 : 0.5 * Math.pow(Math.cos(Math.PI * 0.5 * Math.pow((t - 0.2) / 0.8, 1.12)), 0.95)),
  banana: (t) => Math.pow(Math.sin(Math.PI * Math.pow(clamp(t * 0.985 + 0.012), 0.72)), 0.55) * 0.5,
  drip: (t) => (Math.pow(Math.sin(Math.PI * Math.pow(t, 0.62)), 0.8) * 0.5) * (t > 0.86 ? 1 - (t - 0.86) * 4 : 1),
};

// Agrega una hoja a la malla de horneado. aL = coords locales de la hoja, aH = (tono, tipo de nervadura, profundidad).
function leaf(g, { x, y, z = 0, ang = 0, tiltX = 0, tiltY = 0, L, W, shape = 'ellip', fold = 0.25, curl = 0.2, hue = 0.5, vein = 0, nx = 4, ny = 9, edge = null }) {
  _e.set(tiltX, tiltY, ang, 'ZYX'); _q.setFromEuler(_e); _m.compose(_p.set(x, y, z), _q, _n.set(1, 1, 1)); _nm.setFromMatrix4(_m);
  const f = SHAPE[shape], base = g.count, pt = [];
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
    const t = j / ny, s = (i / nx) * 2 - 1; let w = f(t) * W; if (edge) w *= edge(t, s);
    pt.push(vec(s * w, t * L, Math.abs(s) * w * fold - curl * t * t * L));
  }
  const id = (i, j) => j * (nx + 1) + i, a = vec(), b = vec();
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
    a.subVectors(pt[id(Math.min(nx, i + 1), j)], pt[id(Math.max(0, i - 1), j)]);
    b.subVectors(pt[id(i, Math.min(ny, j + 1))], pt[id(i, Math.max(0, j - 1))]);
    _n.crossVectors(a, b); if (_n.lengthSq() < 1e-12) _n.set(0, 0, 1); _n.normalize();
    // pliegue marcado en la nervadura central
    const s = (i / nx) * 2 - 1; _n.x -= Math.sign(s) * fold * 0.8; _n.applyMatrix3(_nm).normalize();
    g.v(pt[id(i, j)].clone().applyMatrix4(_m), _n, s, j / ny, L, W, { r: hue, g: vein, b: 0 });
  }
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) g.quad(base + id(i, j), base + id(i + 1, j), base + id(i + 1, j + 1), base + id(i, j + 1));
}
function stem(g, x0, y0, x1, y1, w0, w1, z, hue = 0.5, kind = 9) {
  const dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l, c = { r: hue, g: kind, b: 0 };
  const a = g.v(vec(x0 - nx * w0, y0 - ny * w0, z), vec(-nx * 0.7, -ny * 0.7, 0.7), -1, 0, 1, 1, c), b = g.v(vec(x0 + nx * w0, y0 + ny * w0, z), vec(nx * 0.7, ny * 0.7, 0.7), 1, 0, 1, 1, c);
  const d = g.v(vec(x1 + nx * w1, y1 + ny * w1, z), vec(nx * 0.7, ny * 0.7, 0.7), 1, 1, 1, 1, c), e = g.v(vec(x1 - nx * w1, y1 - ny * w1, z), vec(-nx * 0.7, -ny * 0.7, 0.7), -1, 1, 1, 1, c);
  g.quad(b, a, e, d);
}

const VS = `attribute vec2 aF;varying vec2 l;varying vec2 sz;varying vec3 h;varying vec3 vN;varying vec3 vP;
void main(){l=uv;sz=aF;h=color;vN=normal;vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
const FS = `varying vec2 l;varying vec2 sz;varying vec3 h;varying vec3 vN;varying vec3 vP;uniform int mode;uniform vec3 cA,cB,cC;uniform float zr;
${NOISE}
void main(){
  float s=abs(l.x),t=l.y;float n=fbm(vP.xy*9.,ivec2(512),4,3);
  float mid=1.-smoothstep(.0,.055+.05*(1.-t),s);
  float side=0.;
  if(h.y<.5){float k=fract((t-s*.16)*11.);side=1.-smoothstep(.0,.13,min(k,1.-k));}
  else if(h.y<1.5){float k=fract((t-s*.07)*46.);side=(1.-smoothstep(.0,.3,min(k,1.-k)))*.55;}
  else if(h.y<2.5){side=0.;}
  vec3 N=normalize(vN);
  if(h.y<1.5)N.y+=(fract((t-s*.16)*11.)-.5)*(h.y<.5?.42:.0);
  if(h.y>.5&&h.y<1.5)N.y+=sin((t-s*.07)*46.*6.2831)*.32;
  if(mode==1){gl_FragColor=vec4(normalize(N)*.5+.5,1.);return;}
  vec3 c=mix(cA,cB,sat(h.x+n*.35));
  c*=.86+.3*t*(1.-s*.3);
  c=mix(c,cC,mid*.6+side*.26);
  c*=1.-.16*smoothstep(.75,1.,s);
  c=mix(c,vec3(.30,.22,.07),smoothstep(.93,1.,h.x)*(.35+.65*smoothstep(.1,.5,n+t*.3))*step(h.y,8.));
  if(h.y>8.)c=mix(cA*.7,vec3(.17,.12,.06),.55)*(1.-.4*s);
  c*=mix(.16,1.22,smoothstep(-zr,zr*.75,vP.z))*mix(.72,1.18,h.x);
  gl_FragColor=vec4(c,1.);
}`;

function bake(g, { size = T.tex, cols, zr = 0.3, wrap = THREE.ClampToEdgeWrapping, half = [1, 1] }) {
  const mat = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, side: THREE.DoubleSide, vertexColors: true,
    uniforms: { mode: { value: 0 }, cA: { value: new THREE.Color(...cols[0]) }, cB: { value: new THREE.Color(...cols[1]) }, cC: { value: new THREE.Color(...cols[2]) }, zr: { value: zr } } });
  const mesh = new THREE.Mesh(g.build(), mat), sc = new THREE.Scene(); mesh.frustumCulled = false; sc.add(mesh);
  const cam = new THREE.OrthographicCamera(-half[0], half[0], half[1], -half[1], -4, 4);
  const w = size, h = Math.round(size * half[1] / half[0]) > 2048 ? 2048 : Math.round(size * half[1] / half[0]);
  const A = target(w, h, { srgb: true, samples: 4, depth: true, wrap }), N = target(w, h, { samples: 4, depth: true, wrap });
  const old = R.getClearColor(new THREE.Color()), oa = R.getClearAlpha();
  const mean = new THREE.Color(...cols[0]).lerp(new THREE.Color(...cols[1]), 0.4).multiplyScalar(0.8);
  R.setClearColor(mean, 0); R.setRenderTarget(A); R.clear(); R.render(sc, cam);
  mat.uniforms.mode.value = 1; R.setClearColor(new THREE.Color(0.5, 0.5, 1), 1); R.setRenderTarget(N); R.clear(); R.render(sc, cam);
  R.setRenderTarget(null); R.setClearColor(old, oa); mesh.geometry.dispose(); mat.dispose();
  return { map: A.texture, nrm: N.texture };
}

const GREEN = {
  deep: [[0.042, 0.080, 0.024], [0.132, 0.208, 0.052], [0.21, 0.28, 0.095]],
  fresh: [[0.056, 0.104, 0.024], [0.180, 0.278, 0.058], [0.25, 0.33, 0.100]],
  dark: [[0.024, 0.072, 0.016], [0.082, 0.170, 0.034], [0.17, 0.26, 0.085]],
  palm: [[0.040, 0.095, 0.016], [0.140, 0.235, 0.040], [0.24, 0.30, 0.09]],
  litter: [[0.066, 0.044, 0.024], [0.215, 0.145, 0.072], [0.20, 0.155, 0.09]],
};

// Gajo de copa: un tallo con ramitas alternas y aire entre ellas. Las hojas miden lo que mide una hoja real a esa escala.
function cluster(seed, { shape, L, W, arms, gap, rosette, cols, reach = 0.95, hang = 0.3 }) {
  const r = rng(seed), g = new Geo(), put = (x, y, z, ang, sc) => leaf(g, { x, y, z: z + r.range(-0.05, 0.07), ang: -ang, tiltX: r.range(-0.85, 0.25) - hang * r(), tiltY: r.range(-0.75, 0.75), L: L * sc, W: W * sc * r.range(0.85, 1.12), shape, fold: r.range(0.12, 0.42), curl: r.range(0.05, 0.45), hue: r() * 0.9 + (r() < 0.02 ? 0.4 : 0), vein: 0, nx: 2, ny: 6 });
  const twig = (x, y, z, a, len, w, bend, d) => {
    const n = Math.max(2, Math.round(len / gap));
    for (let i = 0; i < n; i++) {
      const t = (i + 1) / n, nx = x + Math.sin(a) * len / n, ny = y + Math.cos(a) * len / n;
      stem(g, x, y, nx, ny, w * (1 - i / n * 0.75), w * (1 - t * 0.75), z - 0.02, 0.4);
      x = nx; y = ny; a += bend / n + r.range(-0.10, 0.10); z += r.range(-0.02, 0.025);
      const s = i % 2 ? 1 : -1, bare = d === 0 ? 0.55 : rosette ? 0.42 : 0.1; // la base del tallo va pelada
      if (t > bare) { put(x, y, z, a + s * r.range(0.6, 1.15), r.range(0.72, 1.1)); if (!rosette || r() < 0.5) put(x, y, z, a - s * r.range(0.6, 1.15), r.range(0.65, 1)); }
      if (d === 1 && len > 0.5 && i > 0 && i < n - 1 && r() < 0.55) twig(x, y, z, a + s * r.range(0.5, 0.85), len * r.range(0.30, 0.48), w * 0.6, -s * 0.3, 2);
    }
    const k = rosette || 1; for (let i = 0; i < k; i++) put(x, y, z + 0.02, a + (k > 1 ? (i / (k - 1) - 0.5) * 2.5 : 0) + r.range(-0.15, 0.15), r.range(0.8, 1.15));
  };
  let x = 0, y = -0.97, a = r.range(-0.08, 0.08); const N = arms;
  for (let i = 0; i < N; i++) {
    const t = (i + 0.5) / N, s = i % 2 ? 1 : -1, st = 1.62 / N, nx = x + Math.sin(a) * st, ny = y + Math.cos(a) * st;
    stem(g, x, y, nx, ny, 0.017 * (1 - t * 0.8), 0.017 * (1 - (t + 1 / N) * 0.8), -0.03, 0.4); x = nx; y = ny; a += r.range(-0.13, 0.13);
    if (i > 0) twig(x, y, r.range(-0.24, 0.24), a + s * r.range(0.85, 1.15) * (1 - t * 0.35), reach * Math.pow(Math.sin(Math.PI * Math.min(1, t * 0.72 + 0.17)), 0.8) * r.range(0.8, 1.12), 0.009, -s * r.range(0.2, 0.6), 1);
  }
  twig(x, y, 0.05, a, 0.34, 0.007, 0, 1);
  // normaliza al recuadro
  const lo = [9, 9], hi = [-9, -9]; for (let i = 0; i < g.p.length; i += 3) for (const q of [0, 1]) { lo[q] = Math.min(lo[q], g.p[i + q]); hi[q] = Math.max(hi[q], g.p[i + q]); }
  const kx = 1.97 / (hi[0] - lo[0]), ky = 1.97 / (hi[1] - lo[1]); for (let i = 0; i < g.p.length; i += 3) { g.p[i] = (g.p[i] - (lo[0] + hi[0]) / 2) * kx; g.p[i + 1] = (g.p[i + 1] - lo[1]) * ky - 0.985; }
  return bake(g, { cols, zr: 0.32 });
}

function fern() {
  const r = rng(77), g = new Geo(), N = 25;
  stem(g, 0, -1, 0, 0.97, 0.016, 0.003, 0.02, 0.6);
  for (let i = 0; i < N; i++) {
    const t = i / (N - 1), y = -0.88 + t * 1.8, w = Math.pow(Math.sin(Math.PI * Math.pow(clamp(t * 0.93 + 0.07), 0.62)), 0.85) * 0.47 + 0.015;
    for (const s of [-1, 1]) {
      const lob = 9 + Math.round(w * 16);
      leaf(g, { x: 0, y: y + (s > 0 ? 0.018 : 0), z: r.range(-0.02, 0.02), ang: -s * (1.18 - 0.42 * t + r.range(-0.05, 0.05)), tiltX: r.range(-0.22, 0.02), tiltY: s * 0.12, L: w, W: 0.026 + w * 0.135, shape: 'lance', fold: 0.1, curl: r.range(0.06, 0.22), hue: 0.25 + 0.5 * r() + t * 0.15, vein: 2, nx: 2, ny: 56,
        edge: (tt) => 0.24 + 0.86 * Math.pow(Math.abs(Math.sin(tt * Math.PI * lob)), 0.6) });
    }
  }
  return bake(g, { cols: GREEN.fresh, zr: 0.2, half: [0.5, 1], size: T.tex / 2 });
}

function palmFrond() {
  const r = rng(91), g = new Geo(), N = 44;
  stem(g, 0, -1, 0, 0.96, 0.017, 0.003, 0.03, 0.8);
  for (let i = 0; i < N; i++) {
    const t = i / (N - 1), y = -0.74 + t * 1.68, w = (0.34 + 0.66 * Math.sin(Math.PI * Math.pow(clamp(t * 0.88 + 0.1), 0.75))) * 0.55 * (1 - 0.45 * t * t);
    for (const s of [-1, 1]) leaf(g, { x: 0, y: y + r.range(-0.012, 0.012), z: r.range(-0.03, 0.03), ang: -s * (1.12 - 0.72 * t + r.range(-0.1, 0.1)), tiltX: r.range(-0.3, 0.1), tiltY: s * r.range(0, 0.5), L: w, W: 0.05, shape: 'lance', fold: 0.55, curl: r.range(0.05, 0.35), hue: r() * 0.9, vein: 2, nx: 2, ny: 10 });
  }
  return bake(g, { cols: GREEN.palm, zr: 0.24, half: [0.5, 1], size: T.tex / 2 });
}

function single(shape, seed, cols, edge, vein, half) {
  const g = new Geo();
  stem(g, 0, -1, 0, -0.86, 0.02, 0.018, 0.02, 0.8);
  leaf(g, { x: 0, y: -0.9, L: 1.88, W: half[0] * 1.93, shape, fold: 0.12, curl: 0.02, hue: 0.45, vein, nx: 12, ny: 60, edge });
  return bake(g, { cols, zr: 2, half, size: T.tex / 2 });
}

function vineStrip() {
  const r = rng(13), g = new Geo();
  const N = 46, X = (t, k) => Math.sin(t * Math.PI * 2 + k * 2.1) * 0.13 + Math.sin(t * Math.PI * 4 + k) * 0.05 + (k - 1) * 0.2;
  for (let k = 0; k < 3; k++) for (let i = 0; i < N; i++) {
    const t0 = i / N, t1 = (i + 1) / N; stem(g, X(t0, k), t0 * 2 - 1, X(t1, k), t1 * 2 - 1, 0.012, 0.012, -0.12 + k * 0.06, 0.2);
    if (r() < 0.86) {
      const s = r.sign(), L = r.range(0.12, 0.25), o = { x: X(t0, k), z: r.range(-0.1, 0.2), ang: Math.PI + s * r.range(0.3, 1.3), tiltX: r.range(-0.4, 0.2), tiltY: r.range(-0.7, 0.7), L, W: L * 0.95, shape: r() < 0.6 ? 'heart' : 'ellip', fold: 0.2, curl: 0.2, hue: r(), vein: 0, ny: 7 };
      for (const d of [-2, 0, 2]) leaf(g, { ...o, y: t0 * 2 - 1 + d });
    }
  }
  return bake(g, { cols: GREEN.deep, zr: 0.25, half: [0.5, 1], size: T.tex / 2, wrap: THREE.RepeatWrapping });
}

function litter() {
  const r = rng(5), g = new Geo();
  for (let i = 0; i < 620; i++) {
    const L = r.range(0.10, 0.23), o = { ang: r() * 6.28, tiltX: r.range(-0.4, 0.4), tiltY: r.range(-0.5, 0.5), L, W: L * r.range(0.34, 0.6), z: r.range(-0.12, 0.12), shape: r.pick(['ellip', 'lance', 'drip']), fold: r.range(-0.3, 0.4), curl: r.range(-0.4, 0.5), hue: Math.pow(r(), 1.3) * 0.92, vein: 0, nx: 2, ny: 6 };
    const x = r.range(-1, 1), y = r.range(-1, 1);
    for (const dx of [-2, 0, 2]) for (const dy of [-2, 0, 2]) if (Math.abs(x + dx) < 1.3 && Math.abs(y + dy) < 1.3) leaf(g, { ...o, x: x + dx, y: y + dy });
  }
  return bake(g, { cols: GREEN.litter, zr: 0.18, wrap: THREE.RepeatWrapping });
}

function straw() {
  const r = rng(21), g = new Geo();
  for (let i = 0; i < 210; i++) {
    const x = r.range(-0.98, 0.98), len = r.range(1.1, 1.95), n = 5; let px = x, py = 1; const dr = r.range(-0.11, 0.11), z = r.range(-0.3, 0.3), h = r();
    for (let k = 0; k < n; k++) { const qx = px + (dr + r.range(-0.03, 0.03)) * len / n * 1.6, qy = py - len / n; stem(g, clamp(px, -1, 1), py, clamp(qx, -1, 1), qy, 0.009, k === n - 1 ? 0.002 : 0.008, z, h * 0.92, 5); px = qx; py = qy; }
  }
  const out = bake(g, { cols: [[0.24, 0.17, 0.09], [0.60, 0.48, 0.28], [0.5, 0.4, 0.2]], zr: 0.35 });
  return out;
}

export async function bakeLeaves(tick) {
  TX.leafA = cluster(11, { shape: 'drip', L: 0.235, W: 0.098, arms: 10, gap: 0.105, rosette: 5, cols: GREEN.deep }); // hojas grandes en penacho
  TX.leafB = cluster(23, { shape: 'ellip', L: 0.135, W: 0.062, arms: 13, gap: 0.062, rosette: 0, cols: GREEN.fresh, reach: 1.0 }); // folíolos chicos, tipo leguminosa await tick();
  TX.fern = fern(); TX.palm = palmFrond(); await tick();
  const tear = rng(3), cuts = Array.from({ length: 18 }, () => [tear(), tear.sign(), tear.range(0.15, 0.65)]);
  TX.banana = single('banana', 1, GREEN.fresh, (t, s) => { let k = 1; for (const [c, sd, d] of cuts) if (Math.sign(s) === sd) k = Math.min(k, 1 - d * Math.max(0, 1 - Math.abs(t - c) * 75)); return k; }, 1, [0.32, 1]);
  TX.heart = single('heart', 2, GREEN.dark, null, 0, [0.62, 1]);
  TX.vine = vineStrip(); TX.litter = litter(); TX.straw = straw(); await tick();
}
