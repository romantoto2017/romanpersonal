// Motor: cada foto es una malla con su profundidad; la imagen final mezcla las fotos por pixel
// segun que camara vio ese punto desde el angulo mas parecido. No hay texturas ni objetos agregados.
import * as THREE from './three.module.min.js';
import { BYTES } from './places.js';

const V3 = THREE.Vector3, clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const MOBILE = matchMedia('(pointer:coarse)').matches;
const MAXCAM = MOBILE ? 5 : 8;

const VERT = `
in vec3 position; in vec2 uv; uniform mat4 viewMatrix, projectionMatrix; out vec3 vP; out vec2 vUv; out float vZ;
void main(){ vP=position; vUv=uv; vec4 q=viewMatrix*vec4(position,1.); vZ=-q.z; gl_Position=projectionMatrix*q; }`;
const COMMON = `precision highp float; in vec3 vP; in vec2 vUv; in float vZ; uniform vec3 eye, src; uniform float pr;
float ang(){ return length(normalize(vP-eye)-normalize(vP-src)); }
float facing(){ vec3 n=cross(dFdx(vP),dFdy(vP)); float l=length(n); return l<1e-12?1.:abs(dot(n/l,normalize(vP-src))); }
float zb(float a){ return vZ*(1.+min(a*.5,.1)); }`;
const FDEPTH = COMMON + `out vec4 o; void main(){ float a=ang(); if(a>.03 && facing()<.07) discard; if(a>1.1*(1.+pr)) discard; o=vec4(zb(a),vZ,0.,1.); gl_FragDepth=pr>.5?gl_FragCoord.z*.5:.5+gl_FragCoord.z*.5; }`;
const FCOLOR = COMMON + `uniform sampler2D map, front; uniform vec2 res, crop; uniform vec3 gain; uniform float gw, tear; out vec4 o;
void main(){
  float a=ang(), near=max(exp(-(a*a)/1.2e-3),pr), own=exp(-(a*a)/2.2e-4)*(1.-pr);
  float f=texture(front,gl_FragCoord.xy/res).r;
  if(tear<.5 && f>0. && zb(a)>f*(1.035+8.*own)) discard;
  vec2 e=min((vUv-crop),(1.-crop)-vUv); float b=smoothstep(0.,.07,min(e.x,e.y));
  float w=2e-4/(2e-4+a*a); w*=w; w*=max(b,.004)*gw*clamp(vZ/max(distance(vP,src),1e-3),.25,1.);
  float st=tear>.5?1.:1.-smoothstep(.05,.16,facing()); st*=1.-near; w*=mix(1.,3e-4,st);
  w*=mix(1.-smoothstep(.45,1.1,a),1.,pr); if(w<1e-9) discard; w=w*24.+2e-6;
  vec3 c=texture(map,vUv,-.35+5.5*st).rgb*exp(gain);
  o=vec4(min(c,1.15)*w,w);
}`;
const FSV = `in vec3 position; in vec2 uv; out vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }`;
const FCOMP = `precision highp float; in vec2 v; uniform sampler2D acc; uniform float maxLod; uniform vec2 px; out vec4 o;
void main(){
  vec3 c=vec3(0.); float A=0., hole=0.;
  for(int i=0;i<11;i++){
    float l=float(i); if(l>maxLod) break;
    vec4 s;
    if(i==0) s=textureLod(acc,v,0.);
    else { vec2 d=px*exp2(l)*.6; s=(textureLod(acc,v+d*vec2(.5,1.),l)+textureLod(acc,v+d*vec2(-1.,.5),l)+textureLod(acc,v+d*vec2(-.5,-1.),l)+textureLod(acc,v+d*vec2(1.,-.5),l))*.25; }
    float k=(1.-A)*(i==0?smoothstep(0.,3e-6,s.a):s.a/(s.a+(l<3.5?.02:1.5)));
    c+=k*s.rgb/max(s.a,1e-8); A+=k; hole+=k*l; if(A>.996) break;
  }
  c/=max(A,1e-3); float h=smoothstep(3.5,8.,hole);
  c=mix(c,vec3(dot(c,vec3(.3,.6,.1)))*vec3(1.02,1.,.97),h*.45)*(1.-.62*h);
  o=vec4(c,1.);
}`;
const FOUT = `precision highp float; in vec2 v; uniform sampler2D cur, old; uniform float t, cine; out vec4 o;
void main(){
  vec3 c=texture(cur,v).rgb;
  if(t<1.){ vec2 u=(v-.5)*(1.-.10*t)+.5; float k=smoothstep(.15,.95,t); c=mix(texture(old,u).rgb,c,k); }
  float r=length((v-.5)*vec2(1.15,1.)); c*=1.-cine*.34*smoothstep(.38,.85,r);
  c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/255.;
  o=vec4(c,1.);
}`;

const loadImg = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('No se pudo leer una foto')); i.src = src; });

export class Engine {
  constructor(canvas) {
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    if (!r.extensions.get('EXT_color_buffer_float') && !r.extensions.get('EXT_color_buffer_half_float')) throw new Error('WebGL sin texturas float');
    r.autoClear = false; r.outputColorSpace = THREE.LinearSRGBColorSpace;
    this.cam = new THREE.PerspectiveCamera(60, 1, .02, 200);
    this.pos = new V3(); this.yaw = 0; this.pitch = 0; this.vfov = 60; this.cine = 0; this.t = 1;
    const mk = (o = {}) => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, ...o });
    this.rtD = mk({ depthBuffer: true });
    this.rtA = mk({ generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });
    const lin = { type: THREE.UnsignedByteType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
    this.rtC = mk(lin); this.rtO = mk(lin);
    const raw = (f, u, o) => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: FSV, fragmentShader: f, uniforms: u, depthTest: false, depthWrite: false, ...o });
    this.mComp = raw(FCOMP, { acc: { value: this.rtA.texture }, maxLod: { value: 8 }, px: { value: new THREE.Vector2() } });
    this.mOut = raw(FOUT, { cur: { value: this.rtC.texture }, old: { value: this.rtO.texture }, t: { value: 1 }, cine: { value: 0 } });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mComp); this.quad.frustumCulled = false;
    this.qs = new THREE.Scene(); this.qs.add(this.quad);
    this.over = new THREE.Scene(); this.buf = new Float32Array(36); this.cache = new Map();
    this.res = new THREE.Vector2();
  }
  resize(w, h, dpr) {
    this.r.setPixelRatio(dpr); this.r.setSize(w, h, false); this.r.getDrawingBufferSize(this.res);
    for (const t of [this.rtD, this.rtA, this.rtC, this.rtO]) t.setSize(this.res.x, this.res.y);
    this.cam.aspect = w / h; this.mComp.uniforms.px.value.set(1 / this.res.x, 1 / this.res.y);
    this.mComp.uniforms.maxLod.value = Math.floor(Math.log2(Math.max(this.res.x, this.res.y)));
  }
  load(name, onp) {
    if (this.cache.has(name)) return this.cache.get(name);
    const p = this._load(name, onp || (() => {})); this.cache.set(name, p); p.catch(() => this.cache.delete(name)); return p;
  }
  async _load(name, onp) {
    const r = await fetch(`escenas/${name}.json`); if (!r.ok) throw new Error('escena ' + r.status);
    const rd = r.body.getReader(), parts = []; let got = 0; for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); got += value.length; onp(Math.min(.95, got / BYTES[name])); }
    const meta = JSON.parse(await new Blob(parts).text());
    const scene = new THREE.Scene(), S = { name, scene, cams: [], floor: meta.floor };
    S.cams = await Promise.all(meta.cams.map(async (c, i) => {
      const [im, dm] = await Promise.all([loadImg('data:image/jpeg;base64,' + c.jpg), loadImg('data:image/png;base64,' + c.prof)]);
      const m = this._mesh(c, im, dm); c.jpg = c.prof = null; return { ...c, ...m, i };
    }));
    for (const c of S.cams) scene.add(c.solid, c.torn);
    return S;
  }
  _mesh(c, im, dm) {
    const [W, H] = c.dim, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const g = cv.getContext('2d', { willReadFrequently: true, colorSpace: 'srgb' }); g.drawImage(dm, 0, 0); const px = g.getImageData(0, 0, W, H).data;
    const n = W * H, P = new Float32Array(n * 3), U = new Float32Array(n * 2), Z = new Float32Array(n), F = new Uint8Array(n);
    const [fx, fy, cx, cy] = c.K, R = c.R, C = c.c, [ia, ib] = c.inv;
    for (let k = 0; k < n; k++) {
      const o = k * 4, x = k % W, y = (k / W) | 0, u = (x + .5) / W, v = (y + .5) / H;
      const z = 1 / ((ia + (px[o] * 256 + px[o + 1]) / 65535 * (ib - ia))); Z[k] = z; F[k] = px[o + 2];
      const X = (u - cx) / fx * z, Y = (v - cy) / fy * z;
      P[k * 3] = R[0] * X + R[1] * Y + R[2] * z + C[0]; P[k * 3 + 1] = R[3] * X + R[4] * Y + R[5] * z + C[1]; P[k * 3 + 2] = R[6] * X + R[7] * Y + R[8] * z + C[2];
      U[k * 2] = u; U[k * 2 + 1] = 1 - v;
    }
    const s = new Uint32Array((W - 1) * (H - 1) * 6), t = []; let si = 0;
    for (let y = 0; y < H - 1; y++) for (let x = 0; x < W - 1; x++) {
      const a = y * W + x, b = a + 1, d = a + W, e = d + 1;
      if (F[a] < 64 || F[b] < 64 || F[d] < 64 || F[e] < 64) continue;
      const flag = F[a] < 200 || F[b] < 200 || F[d] < 200 || F[e] < 200;
      const lo = Math.min(Z[a], Z[b], Z[d], Z[e]), hi = Math.max(Z[a], Z[b], Z[d], Z[e]);
      if (flag && hi / lo > 1.045) t.push(a, d, b, b, d, e); else { s[si++] = a; s[si++] = d; s[si++] = b; s[si++] = b; s[si++] = d; s[si++] = e; }
    }
    const pa = new THREE.BufferAttribute(P, 3), ua = new THREE.BufferAttribute(U, 2);
    const geo = ix => { const q = new THREE.BufferGeometry(); q.setAttribute('position', pa); q.setAttribute('uv', ua); q.setIndex(new THREE.BufferAttribute(ix, 1)); return q; };
    let tim = im; if (MOBILE && im.width > 1300) { const q = document.createElement('canvas'), k = 1280 / Math.max(im.width, im.height); q.width = im.width * k; q.height = im.height * k; q.getContext('2d').drawImage(im, 0, 0, q.width, q.height); tim = q; }
    const map = new THREE.Texture(tim); map.colorSpace = THREE.NoColorSpace; map.anisotropy = 8; map.generateMipmaps = true; map.minFilter = THREE.LinearMipmapLinearFilter; map.needsUpdate = true;
    const src = new V3(...C), U0 = { eye: { value: this.pos }, src: { value: src }, pr: { value: 0 } };
    const u = { ...U0, map: { value: map }, front: { value: this.rtD.texture }, res: { value: this.res }, crop: { value: new THREE.Vector2(...c.crop.map(q => (1 - q) / 2)) }, gain: { value: new V3() }, gw: { value: 1 } };
    const M = (f, un, o) => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VERT, fragmentShader: f, uniforms: un, side: THREE.DoubleSide, ...o });
    const add = { transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor };
    const mD = M(FDEPTH, U0), mS = M(FCOLOR, { ...u, tear: { value: 0 } }, add), mT = M(FCOLOR, { ...u, tear: { value: 1 } }, add);
    const solid = new THREE.Mesh(geo(s.slice(0, si)), mS), torn = new THREE.Mesh(geo(new Uint32Array(t)), mT);
    solid.frustumCulled = torn.frustumCulled = false;
    const f = new V3(R[2], R[5], R[8]);
    return { solid, torn, mD, mS, u, map, src, f, yaw: Math.atan2(-f.x, -f.z), pitch: Math.asin(clamp(f.y, -1, 1)), th: .5 / fx * c.crop[0], tv: .5 / fy * c.crop[1] };
  }
  dir(y = this.yaw, p = this.pitch) { return new V3(-Math.sin(y) * Math.cos(p), Math.sin(p), -Math.cos(y) * Math.cos(p)); }
  weigh(S) { const F = this.focus;
    const d = this.dir(), L = S.cams;
    for (const c of L) { const q = c.src.distanceTo(this.pos), k = c.f.dot(d); c.s = c.grp !== this.grp ? 0 : Math.exp(-q * q / .9) * (.02 + clamp((k + .35) / 1.35, 0, 1) ** 1.5); }
    const o = [...L].sort((a, b) => b.s - a.s), cut = o[MAXCAM]?.s || 0, top = o[0].s;
    let W = 0; const G = [0, 0, 0];
    for (const c of L) { const q = c.src.distanceToSquared(this.pos), k = Math.max(0, c.f.dot(d)); const w = c.grp !== this.grp ? 0 : (k ** 6) / (.004 + q) + 1e-6; W += w; for (let j = 0; j < 3; j++) G[j] += w * c.g[j]; }
    for (const c of L) {
      let g = clamp((c.s - cut) / (.12 * top), 0, 1); if (F) g = c.id in F ? 1 : g * .025; c.u.pr.value = F?.[c.id] || 0; c.solid.visible = c.torn.visible = g > 0.001; c.u.gw.value = g;
      c.u.gain.value.set(G[0] / W - c.g[0], G[1] / W - c.g[1], G[2] / W - c.g[2]);
    }
  }
  snapshot() { this.quad.material = this.mOut; this.mOut.uniforms.t.value = 1; this.mOut.uniforms.cine.value = 0; this.mOut.uniforms.old.value = this.rtC.texture; this.r.setRenderTarget(this.rtO); this.r.render(this.qs, this.cam); this.mOut.uniforms.old.value = this.rtO.texture; this.r.setRenderTarget(null); this.t = 0; }
  render(S) {
    const r = this.r, c = this.cam; c.position.copy(this.pos); c.rotation.set(this.pitch, this.yaw, 0, 'YXZ'); c.fov = this.vfov; c.updateProjectionMatrix(); c.updateMatrixWorld();
    this.weigh(S); const vis = S.cams.filter(q => q.solid.visible);
    r.setClearColor(0, 0);
    r.setRenderTarget(this.rtD); r.clear(); for (const q of vis) { q.solid.material = q.mD; q.torn.visible = false; } r.render(S.scene, c);
    r.setRenderTarget(this.rtA); r.clear(); for (const q of vis) { q.solid.material = q.mS; q.torn.visible = true; } r.render(S.scene, c);
    this.quad.material = this.mComp; r.setRenderTarget(this.rtC); r.render(this.qs, c);
    this.quad.material = this.mOut; this.mOut.uniforms.t.value = this.t; this.mOut.uniforms.cine.value = this.cine; r.setRenderTarget(null); r.render(this.qs, c);
    r.render(this.over, c);
  }
  // punto 3D y normal bajo el cursor (x,y en 0..1)
  pick(x, y) {
    const X = clamp(Math.round(x * this.res.x), 4, this.res.x - 5), Y = clamp(Math.round((1 - y) * this.res.y), 4, this.res.y - 5);
    const at = (i, j) => { const b = new Uint16Array(4); this.r.readRenderTargetPixels(this.rtD, X + i, Y + j, 1, 1, b); const z = THREE.DataUtils.fromHalfFloat(b[1]); if (!(z > 0)) return null;
      const th = Math.tan(this.vfov * Math.PI / 360), nx = ((X + i + .5) / this.res.x * 2 - 1) * th * this.cam.aspect * z, ny = ((Y + j + .5) / this.res.y * 2 - 1) * th * z; return new V3(nx, ny, -z).applyMatrix4(this.cam.matrixWorld); };
    const p = at(0, 0), a = at(4, 0), b = at(0, 4); if (!p) return null;
    const n = a && b ? a.sub(p).cross(b.sub(p)).normalize() : this.dir().negate(); return { p, n };
  }
}
export { THREE, V3, clamp, MOBILE };
