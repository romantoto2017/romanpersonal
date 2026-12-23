// Utilidades compartidas: azar con semilla, ruido, constructor de geometría y materiales parcheados.
import * as THREE from 'three';

export const rng = seed => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

const hash = (x, y) => {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
// Ruido de valor; con `p` se repite cada p celdas (texturas sin costura).
export function noise(x, y, p = 0, q = p) {
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const wx = p ? n => ((n % p) + p) % p : n => n, wy = q ? n => ((n % q) + q) % q : n => n;
  const a = hash(wx(xi), wy(yi)), b = hash(wx(xi + 1), wy(yi));
  const c = hash(wx(xi), wy(yi + 1)), d = hash(wx(xi + 1), wy(yi + 1));
  return lerp(lerp(a, b, u), lerp(c, d, u), v);
}
export function fbm(x, y, oct = 4, p = 0, q = p) {
  let s = 0, a = 0.5, n = 0;
  for (let i = 0; i < oct; i++) {
    s += a * noise(x, y, p, q); n += a;
    x *= 2; y *= 2; p *= 2; q *= 2; a *= 0.5;
  }
  return s / n;
}

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _n = new THREE.Vector3();
const _x = new THREE.Vector3(), _y = new THREE.Vector3(), _z = new THREE.Vector3();
const ID = new THREE.Matrix4();

// Acumula cajas, vigas, cilindros y mallas en una sola geometría, con UV en metros.
export class Geo {
  constructor(seed = 1) { this.p = []; this.n = []; this.u = []; this.i = []; this.r = rng(seed); }
  vert(p, n, u, v) { this.p.push(p.x, p.y, p.z); this.n.push(n.x, n.y, n.z); this.u.push(u, v); return this.p.length / 3 - 1; }
  quad(M, a, b, c, d, uv = [0, 0, 1, 0, 1, 1, 0, 1]) {
    const P = [a, b, c, d].map(q => new THREE.Vector3(...q).applyMatrix4(M || ID));
    _n.subVectors(P[1], P[0]).cross(_a.subVectors(P[3], P[0]));
    if (_n.lengthSq() < 1e-10) _n.subVectors(P[2], P[1]).cross(_a.subVectors(P[3], P[1]));
    _n.normalize();
    const k = P.map((q, j) => this.vert(q, _n, uv[j * 2], uv[j * 2 + 1]));
    this.i.push(k[0], k[1], k[2], k[0], k[2], k[3]);
  }
  // Caja centrada en (x,y,z). La veta siempre corre por el lado más largo.
  box(M, x, y, z, w, h, d) {
    const X = w / 2, Y = h / 2, Z = d / 2, o = this.r() * 7;
    const f = (a, b, c, e, l1, l2) => {
      const uv = l1 > l2 ? [o, 0, o, l1, o + l2, l1, o + l2, 0] : [o, 0, o + l1, 0, o + l1, l2, o, l2];
      this.quad(M, a, b, c, e, uv);
    };
    const c = (i, j, k) => [x + i * X, y + j * Y, z + k * Z];
    f(c(-1, -1, 1), c(1, -1, 1), c(1, 1, 1), c(-1, 1, 1), w, h);
    f(c(1, -1, -1), c(-1, -1, -1), c(-1, 1, -1), c(1, 1, -1), w, h);
    f(c(1, -1, 1), c(1, -1, -1), c(1, 1, -1), c(1, 1, 1), d, h);
    f(c(-1, -1, -1), c(-1, -1, 1), c(-1, 1, 1), c(-1, 1, -1), d, h);
    f(c(-1, 1, 1), c(1, 1, 1), c(1, 1, -1), c(-1, 1, -1), w, d);
    f(c(-1, -1, -1), c(1, -1, -1), c(1, -1, 1), c(-1, -1, 1), w, d);
  }
  // Viga de sección w×h entre dos puntos.
  beam(M, a, b, w, h) {
    _a.set(...a); _b.set(...b); _z.subVectors(_b, _a); const len = _z.length(); _z.normalize();
    _x.set(0, 1, 0).cross(_z); if (_x.lengthSq() < 1e-6) _x.set(1, 0, 0); _x.normalize();
    _y.crossVectors(_z, _x);
    const m = new THREE.Matrix4().makeBasis(_x, _y, _z).setPosition(_c.addVectors(_a, _b).multiplyScalar(0.5));
    if (M) m.premultiply(M);
    this.box(m, 0, 0, 0, w, h, len);
  }
  // Perfil de revolución: prof = [[radio, y], ...]
  lathe(M, x, z, prof, seg = 12, y0 = 0, rot = 0) {
    const m = M || ID, base = [];
    let v = 0;
    for (let j = 0; j < prof.length - 1; j++) {
      const [r0, h0] = prof[j], [r1, h1] = prof[j + 1], L = Math.hypot(r1 - r0, h1 - h0) || 1e-6;
      const ny = (r0 - r1) / L, nr = (h1 - h0) / L, s = this.p.length / 3;
      for (let i = 0; i <= seg; i++) {
        const a = rot + (i / seg) * Math.PI * 2, c = Math.cos(a), q = Math.sin(a);
        _n.set(c * nr, ny, -q * nr).transformDirection(m);
        this.vert(_a.set(x + c * r0, y0 + h0, z - q * r0).applyMatrix4(m), _n, (i / seg) * 6.28 * Math.max(r0, r1), v);
        this.vert(_a.set(x + c * r1, y0 + h1, z - q * r1).applyMatrix4(m), _n, (i / seg) * 6.28 * Math.max(r0, r1), v + L);
        if (i < seg) { const k = s + i * 2; this.i.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); }
      }
      v += L;
    }
    return base;
  }
  // Superficie paramétrica: f(u,v) -> [x,y,z], con u,v en 0..1
  surf(M, f, nu, nv, su = 1, sv = 1, flip = false) {
    const m = M || ID, s = this.p.length / 3, e = 1e-3;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const u = i / nu, v = j / nv;
      _a.set(...f(u, v)).applyMatrix4(m);
      _x.set(...f(Math.min(1, u + e), v)).sub(_b.set(...f(Math.max(0, u - e), v)));
      _y.set(...f(u, Math.min(1, v + e))).sub(_b.set(...f(u, Math.max(0, v - e))));
      _n.crossVectors(_x, _y); if (_n.lengthSq() < 1e-14) _n.set(0, 1, 0);
      _n.normalize().transformDirection(m); if (flip) _n.negate();
      this.vert(_a, _n, u * su, v * sv);
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const a = s + j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1;
      flip ? this.i.push(a, c, b, b, c, d) : this.i.push(a, b, c, b, d, c);
    }
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    g.setIndex(this.i);
    return g;
  }
}

// Uniforms globales que comparten todos los materiales parcheados.
export const U = {
  uTime: { value: 0 },
  uWind: { value: 1 },
  uTrans: { value: 0 },     // translucidez (paso 04)
  uCaus: { value: 0 },      // intensidad de cáusticas (paso 07)
  tCaus: { value: null },
  uCausL: { value: 9 },     // lado del mosaico de olas, en metros
  uGlow: { value: 0 },      // faroles encendidos (paso 04)
};

// 05 · Sombras suaves: PCSS (la penumbra crece con la distancia al objeto que tapa la luz).
const SC = THREE.ShaderChunk;
SC.shadowmap_pars_fragment = SC.shadowmap_pars_fragment.replace('float getShadow( sampler2D shadowMap', `
  float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
  float pcss(sampler2D sm, vec3 c){
    float a0 = ign(gl_FragCoord.xy)*6.2832, zb = 0., nb = 0.;
    for(int i=0;i<8;i++){
      float r = sqrt((float(i)+.5)/8.)*.010, a = a0+float(i)*2.39996;
      float d = unpackRGBAToDepth(texture2D(sm, c.xy+vec2(cos(a),sin(a))*r));
      if(d < c.z){ zb += d; nb += 1.; }
    }
    if(nb < .5) return 1.;
    float pen = clamp((c.z - zb/nb)*.11, .0006, .010), s = 0.;
    for(int i=0;i<16;i++){
      float r = sqrt((float(i)+.5)/16.)*pen, a = a0+float(i)*2.39996;
      s += step(c.z, unpackRGBAToDepth(texture2D(sm, c.xy+vec2(cos(a),sin(a))*r)));
    }
    return s/16.;
  }
  float getShadow( sampler2D shadowMap`)
  .replace('if ( frustumTest ) {', 'if ( frustumTest && shadowIntensity > 0. ) { shadow = pcss(shadowMap, shadowCoord.xyz); } else if ( false ) {');

const CAUSTIC = `
  uniform sampler2D tCaus; uniform float uCaus, uCausL;
  float caustic(vec3 w){
    if(uCaus <= 0. || w.y > -.01) return 1.;
    float c = texture2D(tCaus, w.xz/uCausL).r;
    return mix(1., .45 + 1.9*c, uCaus*smoothstep(.0,-.15,w.y));
  }`;

// Agrega viento, translucidez y cáusticas a un MeshStandardMaterial.
export function patch(mat, { wind = 0, trans = 0, vert = '', vertPars = '', frag = null, fragPars = '', key = '' } = {}) {
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, U, mat.userData.uniforms || {});
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vWp; uniform float uTime, uWind;\n${vertPars}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${vert}`)
      .replace('#include <project_vertex>', `
        vec4 wp0 = vec4(transformed,1.);
        #ifdef USE_INSTANCING
          wp0 = instanceMatrix*wp0;
        #endif
        wp0 = modelMatrix*wp0;
        ${wind ? `{ float k = ${wind.toFixed(3)}*uWind*smoothstep(1.,7.,position.y);
          wp0.xyz += k*vec3(sin(uTime*1.1+wp0.x*.35+wp0.z*.2)+.4*sin(uTime*3.1+wp0.z*1.7+wp0.y),
                            .35*sin(uTime*2.3+wp0.x*1.3), .6*cos(uTime*.9+wp0.z*.4)); }` : ''}
        vWp = wp0.xyz;
        vec4 mvPosition = viewMatrix*wp0;
        gl_Position = projectionMatrix*mvPosition;`);
    let L = SC.lights_fragment_begin;
    const at = L.indexOf('getDirectionalLightInfo');
    L = L.slice(0, at) + L.slice(at).replace('getDirectionalLightInfo( directionalLight, directLight );',
      'getDirectionalLightInfo( directionalLight, directLight ); directLight.color *= caustic(vWp);')
      .replace(/(RE_Direct\([^;]*;)/, `$1 ${trans ? `{
        float back = saturate(dot(-geometryNormal, directLight.direction)*.5+.5);
        float thru = pow(saturate(dot(-geometryViewDir, directLight.direction)), 3.);
        reflectedLight.directDiffuse += uTrans*${trans.toFixed(2)}*directLight.color*diffuseColor.rgb*(.28*back + .75*thru)*RECIPROCAL_PI;
      }` : ''}`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vWp; uniform float uTime, uTrans, uGlow; ${CAUSTIC}\n${fragPars}`)
      .replace('#include <lights_fragment_begin>', L);
    if (frag) s.fragmentShader = frag(s.fragmentShader);
  };
  mat.customProgramCacheKey = () => `p${wind}|${trans}|${key}`;
  return mat;
}
