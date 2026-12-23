// 03 · Texturas PBR procedurales: cada una se dibuja como altura + color y de la altura sale el relieve.
import * as THREE from 'three';
import { fbm, noise, rng, clamp, lerp, smooth } from './util.js';

function make(S, fn, strength, aniso = 8) {
  const H = new Float32Array(S * S), C = new Uint8Array(S * S * 4), N = new Uint8Array(S * S * 4), R = new Uint8Array(S * S * 4);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const o = fn(x / S, y / S), i = y * S + x, k = i * 4;
    H[i] = o.h;
    C[k] = clamp(o.c[0]) * 255; C[k + 1] = clamp(o.c[1]) * 255; C[k + 2] = clamp(o.c[2]) * 255; C[k + 3] = 255;
    R[k] = R[k + 2] = 0; R[k + 1] = clamp(o.r) * 255; R[k + 3] = 255;
  }
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const l = H[y * S + (x + S - 1) % S], r = H[y * S + (x + 1) % S], d = H[((y + S - 1) % S) * S + x], u = H[((y + 1) % S) * S + x];
    let nx = (l - r) * strength, ny = (d - u) * strength; const m = 1 / Math.hypot(nx, ny, 1), k = (y * S + x) * 4;
    N[k] = (nx * m * 0.5 + 0.5) * 255; N[k + 1] = (ny * m * 0.5 + 0.5) * 255; N[k + 2] = (m * 0.5 + 0.5) * 255; N[k + 3] = 255;
  }
  const t = (d, srgb) => {
    const x = new THREE.DataTexture(d, S, S, THREE.RGBAFormat);
    x.wrapS = x.wrapT = THREE.RepeatWrapping; x.generateMipmaps = true;
    x.minFilter = THREE.LinearMipmapLinearFilter; x.magFilter = THREE.LinearFilter; x.anisotropy = aniso;
    if (srgb) x.colorSpace = THREE.SRGBColorSpace; x.needsUpdate = true; return x;
  };
  return { map: t(C, true), normalMap: t(N), roughnessMap: t(R) };
}

// Celdas de Voronoi periódicas: devuelve distancia al borde e id de la piedra.
function cells(n, seed, sx = 1) {
  const r = rng(seed), P = Array.from({ length: n * n }, () => [r() * 0.8 + 0.1, r() * 0.8 + 0.1, r()]);
  return (u, v) => {
    const x = u * n, y = v * n, xi = Math.floor(x), yi = Math.floor(y); let a = 9, b = 9, id = 0;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const q = P[((yi + j + n) % n) * n + ((xi + i + n) % n)];
      const d = Math.hypot((xi + i + q[0] - x) * sx, yi + j + q[1] - y);
      if (d < a) { b = a; a = d; id = q[2]; } else if (d < b) b = d;
    }
    return { e: b - a, id, a };
  };
}
const mix = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

export function makeTextures() {
  const wall = cells(5, 7, 0.75), peb = cells(16, 3), pave = cells(4, 11);
  const S = 512;
  return {
    wood: make(S, (u, v) => {
      const w = fbm(u * 6, v * 2, 3, 6, 2), g = noise(u * 90 + w * 6, v * 5, 0) * 0.6 + fbm(u * 24 + w * 3, v * 3, 3) * 0.7;
      const edge = Math.min(u, 1 - u, v, 1 - v) * 30, h = g * clamp(edge);
      return { h, c: mix([0.30, 0.19, 0.13], [0.62, 0.43, 0.30], clamp(g * 1.1 - 0.15)), r: 0.82 - g * 0.22 };
    }, 2.2),
    stone: make(S, (u, v) => {
      const c = wall(u, v), f = fbm(u * 16, v * 16, 4, 16), j = smooth(0.02, 0.16, c.e);
      const moss = smooth(0.52, 0.7, fbm(u * 5, v * 5, 3, 5)) * 0.55;
      return { h: j * 1.5 + f * 0.5, c: mix(mix([0.13, 0.12, 0.11], mix([0.42, 0.40, 0.38], [0.62, 0.59, 0.55], c.id), j * (0.65 + f * 0.5)), [0.27, 0.32, 0.15], moss), r: 0.93 - 0.1 * j };
    }, 3.2),
    pebble: make(S, (u0, v0) => {
      const u = u0 + (fbm(u0 * 8, v0 * 8, 3, 8) - 0.5) * 0.05, v = v0 + (fbm(u0 * 8 + 31, v0 * 8, 3, 8) - 0.5) * 0.05;
      const c = peb(u, v), j = smooth(0, 0.45, c.e), f = fbm(u0 * 24, v0 * 24, 3, 24);
      const base = c.id < 0.3 ? [0.56, 0.50, 0.42] : c.id < 0.65 ? [0.40, 0.40, 0.38] : [0.70, 0.66, 0.58];
      return { h: j * 0.8 + f * 0.25, c: mix([0.34, 0.31, 0.25], base, clamp(0.2 + j * 0.75 + (f - 0.5) * 0.5)), r: 0.75 };
    }, 3),
    path: make(S, (u, v) => {
      const c = pave(u, v), j = smooth(0.03, 0.1, c.e), f = fbm(u * 20, v * 20, 4, 20);
      return { h: j * 0.8 + f * 0.4, c: mix([0.30, 0.31, 0.17], mix([0.50, 0.46, 0.41], [0.66, 0.61, 0.55], c.id), j * (0.6 + f * 0.5)), r: 0.9 };
    }, 3),
    grass: make(S, (u, v) => {
      const f = fbm(u * 8, v * 8, 5, 8), g = noise(u * 128, v * 64, 128, 64), h = f * 0.7 + g * 0.6;
      let c = mix([0.17, 0.23, 0.08], [0.40, 0.45, 0.17], clamp(h * 1.2 - 0.3));
      if (noise(u * 180, v * 180, 180) > 0.93) c = [0.93, 0.70, 0.74];       // pétalos caídos
      return { h, c, r: 0.95 };
    }, 2.4),
    bark: make(256, (u, v) => {
      const l = smooth(0.6, 0.8, noise(u * 6, v * 40, 6, 40)), f = fbm(u * 10, v * 24, 4, 10, 24);
      return { h: f + l * 0.5, c: mix([0.17, 0.12, 0.11], [0.42, 0.33, 0.30], f * 0.8 + l * 0.35), r: 0.85 };
    }, 3),
    bark2: make(256, (u, v) => {
      const f = fbm(u * 12, v * 12, 5, 12), k = smooth(0.55, 0.72, fbm(u * 4 + 9, v * 4, 4, 4));
      return { h: f, c: mix(mix([0.50, 0.48, 0.45], [0.88, 0.85, 0.80], f), [0.40, 0.44, 0.26], k * 0.55), r: 0.95 };
    }, 2.5),
    slate: make(256, (u, v) => {
      const f = fbm(u * 8, v * 8, 4, 8), k = smooth(0.6, 0.8, fbm(u * 4, v * 4, 3, 4));
      return { h: f * 0.6, c: mix(mix([0.21, 0.23, 0.27], [0.36, 0.39, 0.43], f), [0.35, 0.38, 0.27], k * 0.4), r: 0.5 + f * 0.3 };
    }, 1.5),
    plaster: make(256, (u, v) => {
      const f = fbm(u * 6, v * 6, 5, 6);
      return { h: f * 0.5, c: mix([0.82, 0.77, 0.70], [0.95, 0.92, 0.87], f), r: 0.95 };
    }, 1.4),
    lacquer: make(256, (u, v) => {
      const f = fbm(u * 5, v * 12, 5, 5, 12), k = smooth(0.62, 0.78, fbm(u * 8, v * 8, 4, 8));
      return { h: f * 0.4 - k * 0.2, c: mix(mix([0.66, 0.10, 0.05], [0.84, 0.18, 0.08], f), [0.36, 0.14, 0.09], k * 0.7), r: 0.38 + f * 0.25 + k * 0.3 };
    }, 1.3),
  };
}

// Atlas 2×2 con ramilletes de flor de cerezo (5 pétalos con muesca, estambres, pimpollos).
export function blossomAtlas() {
  const S = 1024, cv = document.createElement('canvas'); cv.width = cv.height = S;
  const g = cv.getContext('2d', { willReadFrequently: true }), r = rng(42);
  const flower = (x, y, R, tilt, rot) => {
    g.save(); g.translate(x, y); g.rotate(rot); g.scale(1, tilt); g.rotate(r() * 6.28);
    const dark = r() * 14;
    for (let i = 0; i < 5; i++) {
      g.save(); g.rotate(i * 1.2566 + (r() - 0.5) * 0.12);
      const gr = g.createRadialGradient(0, 0, R * 0.02, 0, 0, R);
      gr.addColorStop(0, `rgb(${240 - dark},${150 - dark},${174 - dark})`);
      gr.addColorStop(0.28, `rgb(${252 - dark},${205 - dark},${216 - dark})`);
      gr.addColorStop(1, `rgb(255,${226 - dark},${232 - dark})`);
      g.fillStyle = gr; g.beginPath(); g.moveTo(0, 0);
      g.bezierCurveTo(R * 0.62, -R * 0.28, R * 0.55, -R * 0.95, R * 0.13, -R);
      g.lineTo(0, -R * 0.86); g.lineTo(-R * 0.13, -R);
      g.bezierCurveTo(-R * 0.55, -R * 0.95, -R * 0.62, -R * 0.28, 0, 0); g.fill();
      g.strokeStyle = 'rgba(214,120,150,.35)'; g.lineWidth = 1.2; g.stroke(); g.restore();
    }
    for (let i = 0; i < 11; i++) {
      const a = r() * 6.28, q = R * (0.2 + r() * 0.22);
      g.strokeStyle = 'rgba(214,104,134,.7)'; g.lineWidth = 1.3; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * q, Math.sin(a) * q); g.stroke();
      g.fillStyle = '#f2c04e'; g.beginPath(); g.arc(Math.cos(a) * q, Math.sin(a) * q, 2.2, 0, 7); g.fill();
    }
    g.restore();
  };
  for (let k = 0; k < 4; k++) {
    const cx = (k % 2 + 0.5) * S / 2, cy = ((k >> 1) + 0.5) * S / 2;
    g.save(); g.beginPath(); g.rect(cx - 254, cy - 254, 508, 508); g.clip();
    for (let i = 0; i < 5; i++) {              // hojitas bronce
      const a = r() * 6.28, q = 90 + r() * 90; g.save(); g.translate(cx + Math.cos(a) * q, cy + Math.sin(a) * q); g.rotate(a);
      g.fillStyle = r() < 0.5 ? '#8d5a3c' : '#7d7a3a'; g.beginPath(); g.ellipse(0, 0, 34, 11, 0, 0, 7); g.fill(); g.restore();
    }
    const n = 9 + k;
    for (let i = 0; i < n; i++) {
      const a = i * 2.4 + k, q = Math.sqrt((n - i) / n) * 168;
      flower(cx + Math.cos(a) * q, cy + Math.sin(a) * q, 72 + r() * 18, 0.62 + r() * 0.38, a);
    }
    g.restore();
  }
  // Rellena de rosa lo transparente: evita halos oscuros en los mipmaps.
  const im = g.getImageData(0, 0, S, S), d = im.data;
  for (let i = 0; i < d.length; i += 4) if (d[i + 3] < 8) { d[i] = 244; d[i + 1] = 188; d[i + 2] = 204; }
  const t = new THREE.DataTexture(new Uint8Array(d.buffer), S, S, THREE.RGBAFormat);
  t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true; t.anisotropy = 4;
  t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.needsUpdate = true;
  return t;
}
