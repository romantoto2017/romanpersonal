// Fuego: llamas, humo y chispas de todas las hogueras, antorchas y molotovs juntas, y las luces que comparten.
import * as THREE from 'three';
import { T, U, clamp, smooth } from 'selva/core.js';

const MAX = 16, LL = 4, HU = 7, CH = 9;
const RUIDO = 'float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}float fb(vec2 p){return n(p)*.55+n(p*2.1+3.)*.29+n(p*4.3+7.)*.16;}';
const ANTES = 'attribute vec4 iA,iB;uniform float uTime;varying vec2 v;varying vec4 q;';
function capa(n, vert, frag, orden) {
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); const at = ['iA', 'iB'].map((k) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(MAX * n * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); return a; }); g.instanceCount = 0;
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...U }, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, vertexShader: ANTES + vert, fragmentShader: 'uniform float uTime;uniform vec3 uLuz;varying vec2 v;varying vec4 q;' + RUIDO + frag })); m.frustumCulled = false; m.renderOrder = orden; m.userData = { at, n }; return m;
}
// iA: posición y tamaño · iB: semilla, fuerza, índice dentro del fuego, inclinación
const CARA = 'vec3 c=cameraPosition-iA.xyz;vec2 r=normalize(vec2(c.z,-c.x)+1e-4);';
export class Fuegos {
  constructor(w) {
    this.w = w; this.l = []; this.luces = Array.from({ length: T.efectos ? 2 : 1 }, () => { const L = new THREE.PointLight(0xff8a3c, 0, 15, 1.6); w.scene.add(L); return L; });
    this.llama = capa(LL, `void main(){v=vec2(position.x+.5,position.y);q=iB;${CARA}float k=iB.z/${LL}.,a=k*6.28+iB.x;float s=iA.w*(1.-.32*fract(iB.x*7.+k*3.))*(.55+.45*iB.y);vec3 p=iA.xyz+vec3(cos(a),0.,sin(a))*iA.w*.13*step(.5,iB.z);p.xz+=r*position.x*s*1.02;p.y+=position.y*s*1.75-.04*s;p+=normalize(c)*.05*k;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
      `void main(){vec2 p=vec2((v.x-.5)*2.,v.y);float t=uTime*(1.5+.4*fract(q.x*3.))+q.x*17.+q.z*3.1;float a=fb(vec2(p.x*1.5+q.z*5.,p.y*1.7-t)),b=fb(vec2(p.x*3.4-q.z*7.,p.y*3.2-t*1.6));p.x+=(a-.5)*1.05*p.y+(b-.5)*.22;
      float w=.66*pow(1.-p.y,.72)*smoothstep(-.06,.16,p.y)+.01,c=smoothstep(w,w*.12,abs(p.x)),f=c*smoothstep(1.02,.12,p.y+(b-.30)*.95);f*=smoothstep(0.,.07,v.y);
      vec3 k=mix(vec3(.95,.10,.008),vec3(1.,.38,.055),smoothstep(.10,.55,f));k=mix(k,vec3(1.,.74,.30),smoothstep(.55,.95,f));float az=smoothstep(.22,.0,p.y)*.35;k=mix(k,vec3(.18,.22,.75),az*(1.-f));float al=smoothstep(.04,.42,f);gl_FragColor=vec4(k*al*(1.3+2.6*f)*(.35+.65*q.y),al*.55*q.y);}`, 5);
    this.humo = capa(HU, `void main(){v=vec2(position.x+.5,position.y);${CARA}float t=fract(iB.z/${HU}.+uTime*.075+iB.x);q=vec4(iB.x+iB.z*3.7,iB.y*smoothstep(0.,.14,t)*pow(1.-t,1.3),t,iB.w);vec3 p=iA.xyz+vec3(sin(iB.z*4.+iB.x*9.)*.2+t*t*1.7,iA.w*.7+t*(3.2+2.6*iA.w),cos(iB.z*5.)*.2+t*.7);float s=iA.w*(.5+2.7*t);p.xz+=r*position.x*s*2.;p.y+=(position.y-.5)*s*2.;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
      'void main(){vec2 p=v-.5;float d=fb(v*2.6+q.x+vec2(0.,-uTime*.12));float k=smoothstep(.5,.06,length(p)+(.5-d)*.5);vec3 c=vec3(.30,.30,.29)*uLuz*1.5+vec3(1.,.36,.08)*.30*smoothstep(.22,0.,q.z);float a=k*q.y*.27*q.w;gl_FragColor=vec4(c*a,a);}', 4);
    this.chispa = capa(CH, `float h1(float x){return fract(sin(x*91.7)*4374.5);}void main(){v=vec2(position.x+.5,position.y);${CARA}float e=iB.z*1.7+iB.x*13.,vel=.42+.35*h1(e),u=uTime*vel+h1(e+3.),t=fract(u),k=floor(u);float a=6.28*h1(e+k*.37),d=iA.w*(.12+.55*t*h1(e+k));vec3 p=iA.xyz+vec3(cos(a)*d+.12*sin(uTime*3.+e),iA.w*(.25+2.5*t),sin(a)*d+.12*cos(uTime*2.6+e));q=vec4(t,iB.y*step(.35,h1(e+k*.71)),0.,0.);float s=.017*(1.-.5*t);p.xz+=r*position.x*s;p.y+=position.y*s*1.6;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
      'void main(){float k=smoothstep(.5,.1,length(v-.5))*smoothstep(1.,.55,q.x)*q.y;gl_FragColor=vec4(vec3(1.,.42,.10)*k*7.,k*.5);}', 6);
    w.scene.add(this.llama, this.humo, this.chispa);
  }
  // k: tamaño en metros · humo: cuánto · f.v es la fuerza (0..1), que sube y baja sola hacia f.meta
  crear(p, k, { humo = 1, luz = 1 } = {}) { const f = { p: p.clone(), k, humo, luz, v: 0, meta: 1, s: Math.random() * 9 }; this.l.push(f); return f; }
  apagar(f) { if (f) { f.meta = 0; f.fin = true; } }
  // ¿El cuerpo está metido en una llama?
  toca(x, y, z) { return this.l.find((f) => f.v > 0.3 && !f.mano && y < f.p.y + f.k * 1.1 && y > f.p.y - 1.9 && Math.hypot(f.p.x - x, f.p.z - z) < f.k * 0.42 + 0.12); }
  cerca(x, z, r) { return this.l.some((f) => f.v > 0.3 && f.k > 0.3 && Math.hypot(f.p.x - x, f.p.z - z) < r); }
  tick(dt, cam) {
    for (let i = this.l.length - 1; i >= 0; i--) { const f = this.l[i]; f.v += clamp(f.meta - f.v, -dt * 0.9, dt * 0.7); if (f.fin && f.v <= 0.01) this.l.splice(i, 1); }
    const c = cam.position, L = this.l.filter((f) => f.v > 0.01).map((f) => { f.d = f.p.distanceTo(c); return f; }).filter((f) => f.d < 110).sort((a, b) => b.d - a.d).slice(-MAX), noche = smooth(0.55, 0.08, U.uLuz.value.y);
    for (const m of [this.llama, this.humo, this.chispa]) { const { at, n } = m.userData; let k = 0; for (const f of L) { if (m === this.chispa && (f.d > 26 || f.k < 0.25)) continue; if (m === this.humo && !f.humo) continue; for (let i = 0; i < n; i++, k++) { at[0].setXYZW(k, f.p.x, f.p.y, f.p.z, f.k); at[1].setXYZW(k, f.s, f.v, i, f.humo); } } m.geometry.instanceCount = k; m.visible = k > 0; for (const a of at) { a.clearUpdateRanges(); a.addUpdateRange(0, k * 4); a.needsUpdate = k > 0; } }
    const C = L.filter((f) => f.luz).sort((a, b) => b.k * b.luz * b.v / (4 + b.d) - a.k * a.luz * a.v / (4 + a.d)); this.luces.forEach((l, i) => { const f = C[i], t = U.uTime.value; if (!f || f.d > 45) { l.intensity = 0; return; } const tem = 0.84 + 0.10 * Math.sin(t * 11 + f.s) + 0.06 * Math.sin(t * 23.7 + f.s * 3); l.position.set(f.p.x, f.p.y + 0.35 + f.k * 0.5, f.p.z); l.intensity = Math.pow(f.k, 0.7) * f.v * f.luz * (2.2 + 17 * noche) * tem * smooth(45, 30, f.d); });
  }
}

