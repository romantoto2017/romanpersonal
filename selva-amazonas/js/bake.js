// Texturas procedurales horneadas en la GPU: cada una es un fragment shader, no hay ninguna imagen.
import * as THREE from 'three';
import { T } from './core.js';

export const NOISE = /* glsl */`
uvec2 pcg(uvec2 v){v=v*1664525u+1013904223u;v.x+=v.y*1664525u;v.y+=v.x*1664525u;v=v^(v>>16u);v.x+=v.y*1664525u;v.y+=v.x*1664525u;v=v^(v>>16u);return v;}
vec2 h2(ivec2 p,int s){return vec2(pcg(uvec2(p+ivec2(s*131+1000,s*57+3000))))*(1./4294967296.);}
int im(int a,int n){return ((a%n)+n)%n;}
ivec2 wr(ivec2 p,ivec2 n){return ivec2(im(p.x,n.x),im(p.y,n.y));}
float gn(vec2 p,ivec2 n,int s){
  ivec2 i=ivec2(floor(p));vec2 f=fract(p);vec2 u=f*f*f*(f*(f*6.-15.)+10.);
  float a=dot(h2(wr(i,n),s)*2.-1.,f);
  float b=dot(h2(wr(i+ivec2(1,0),n),s)*2.-1.,f-vec2(1,0));
  float c=dot(h2(wr(i+ivec2(0,1),n),s)*2.-1.,f-vec2(0,1));
  float d=dot(h2(wr(i+ivec2(1,1),n),s)*2.-1.,f-vec2(1,1));
  return mix(mix(a,b,u.x),mix(c,d,u.x),u.y)*1.5;
}
float fbm(vec2 p,ivec2 n,int o,int s){float v=0.,a=.5;for(int i=0;i<o;i++){v+=a*gn(p,n,s+i);p*=2.;n*=2;a*=.5;}return v;}
float ridged(vec2 p,ivec2 n,int o,int s){float v=0.,a=.5;for(int i=0;i<o;i++){v+=a*(1.-abs(gn(p,n,s+i))*2.);p*=2.;n*=2;a*=.5;}return v;}
struct Vor{float f1;float e;vec2 id;vec2 r;};
Vor vor(vec2 p,ivec2 n,int s,float jit){
  ivec2 ip=ivec2(floor(p));vec2 f=fract(p);Vor v;v.f1=9.;ivec2 mg;
  for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){ivec2 g=ivec2(i,j);vec2 o=(h2(wr(ip+g,n),s)-.5)*jit+.5;vec2 r=vec2(g)+o-f;float d=dot(r,r);if(d<v.f1){v.f1=d;v.r=r;mg=g;v.id=h2(wr(ip+g,n),s+77);}}
  v.e=9.;
  for(int j=-2;j<=2;j++)for(int i=-2;i<=2;i++){ivec2 g=mg+ivec2(i,j);vec2 o=(h2(wr(ip+g,n),s)-.5)*jit+.5;vec2 r=vec2(g)+o-f;if(dot(v.r-r,v.r-r)>1e-5)v.e=min(v.e,dot(.5*(v.r+r),normalize(r-v.r)));}
  v.f1=sqrt(v.f1);return v;
}
float sat(float x){return clamp(x,0.,1.);}
// Bloque de fractura: altura al azar por celda + plano inclinado. e = distancia a la grieta.
float facet(vec2 p,ivec2 n,int s,out float e,out vec2 id){Vor v=vor(p,n,s,.95);e=v.e;id=v.id;vec2 t=h2(ivec2(v.id*4096.),s+5)-.5;return v.id.x*.75+dot(t,v.r)*1.1;}
`;

const VERT = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
const qScene = new THREE.Scene(); qScene.add(quad); quad.frustumCulled = false;

let R; export const setRenderer = (r) => { R = r; };

export function target(w, h, { half = false, srgb = false, mips = true, wrap = THREE.RepeatWrapping, samples = 0, depth = false } = {}) {
  const rt = new THREE.WebGLRenderTarget(w, h, {
    type: half ? THREE.HalfFloatType : THREE.UnsignedByteType, depthBuffer: depth, samples,
    minFilter: mips ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter, magFilter: THREE.LinearFilter,
    generateMipmaps: mips, wrapS: wrap, wrapT: wrap, colorSpace: srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace,
  });
  rt.texture.anisotropy = 8;
  return rt;
}

export function pass(rt, frag, uniforms = {}) {
  const m = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: 'varying vec2 vUv;\n' + NOISE + frag, uniforms, depthTest: false, depthWrite: false });
  quad.material = m;
  R.setRenderTarget(rt); R.render(qScene, cam); R.setRenderTarget(null);
  m.dispose();
  return rt;
}

// surf(uv, albedo, altura, rugosidad) -> { map (sRGB), nrm (normal.xy, altura, rugosidad) }
export function surface(surf, { size = T.tex, strength = 2 } = {}) {
  const w = Array.isArray(size) ? size[0] : size, h = Array.isArray(size) ? size[1] : size;
  const H = target(w, h, { half: true, mips: false });
  const A = target(w, h, { srgb: true }), N = target(w, h);
  pass(H, surf + 'void main(){vec3 a;float h,r;surf(vUv,a,h,r);gl_FragColor=vec4(h,r,0.,1.);}');
  pass(A, surf + 'void main(){vec3 a;float h,r;surf(vUv,a,h,r);gl_FragColor=vec4(max(a,0.),1.);}');
  pass(N, `uniform sampler2D tH;uniform vec2 px;uniform float k;
    float H(vec2 o){return texture2D(tH,vUv+o*px).x;}
    void main(){vec4 c=texture2D(tH,vUv);
      float dx=(H(vec2(1,0))-H(vec2(-1,0)))*2.+H(vec2(1,1))-H(vec2(-1,1))+H(vec2(1,-1))-H(vec2(-1,-1));
      float dy=(H(vec2(0,1))-H(vec2(0,-1)))*2.+H(vec2(1,1))-H(vec2(1,-1))+H(vec2(-1,1))-H(vec2(-1,-1));
      vec3 n=normalize(vec3(-dx,-dy,8./k));
      gl_FragColor=vec4(n.xy*.5+.5,clamp(c.x,0.,1.),clamp(c.y,0.,1.));}`,
  { tH: { value: H.texture }, px: { value: new THREE.Vector2(1 / w, 1 / h) }, k: { value: strength * w / 64 } });
  H.dispose();
  return { map: A.texture, nrm: N.texture };
}

const ROCK = /* glsl */`
void surf(vec2 uv,out vec3 a,out float h,out float r){
  vec2 w=vec2(fbm(uv*4.,ivec2(4),4,3),fbm(uv*4.+.5,ivec2(4),4,9));
  vec2 p=uv+w*.11;float e1,e2,e3;vec2 i1,i2,i3;
  float f1=facet(p*4.,ivec2(4),1,e1,i1),f2=facet(p*9.+w,ivec2(9),2,e2,i2),f3=facet(p*21.,ivec2(21),3,e3,i3);
  float n=fbm(uv*8.,ivec2(8),6,20),g=fbm(uv*48.,ivec2(48),3,31);
  float k1=smoothstep(-.12,.28,fbm(uv*5.+7.,ivec2(5),4,61)),k2=smoothstep(-.1,.3,fbm(uv*9.+3.,ivec2(9),4,67));
  float c1=mix(1.,smoothstep(0.,.05,e1+n*.05),k1),c2=mix(1.,smoothstep(0.,.07,e2+g*.05),k2),c3=mix(1.,smoothstep(0.,.1,e3),k1*.7);
  h=.16+f1*.34+f2*.2+f3*.07+n*.16+g*.05;
  h*=mix(.45,1.,c1)*mix(.72,1.,c2)*mix(.92,1.,c3);
  float cav=c1*mix(.6,1.,c2)*mix(.8,1.,c3);
  a=mix(vec3(.135,.125,.112),vec3(.30,.285,.255),sat(h*1.15+n*.5));
  a=mix(a,vec3(.27,.215,.155),sat(fbm(uv*3.,ivec2(3),4,41)*1.6)*.55);
  a*=.82+.36*i2.y;a*=mix(.32,1.,cav);
  float li=smoothstep(.16,.42,fbm(uv*11.,ivec2(11),5,51))*c1;
  a=mix(a,vec3(.40,.42,.35),li*.5);a*=1.+g*.5;
  r=.86-.12*i1.y;
}`;

const BARK = /* glsl */`
void surf(vec2 uv,out vec3 a,out float h,out float r){
  float w=fbm(uv*vec2(4.,3.),ivec2(4,3),4,3);
  vec2 p=vec2(uv.x*9.+w*1.1,uv.y*3.+w*.6);
  Vor v=vor(p,ivec2(9,3),4,.9);
  float n=fbm(uv*vec2(24.,8.),ivec2(24,8),5,12),f=fbm(uv*vec2(70.,10.),ivec2(70,10),3,22);
  float pl=smoothstep(0.,.32,v.e+n*.09);
  h=pl*(.55+.25*v.id.x)+n*.2+f*.12;
  a=mix(vec3(.055,.043,.034),vec3(.215,.175,.135),sat(h));
  a*=.78+.45*v.id.y;
  float m=smoothstep(.02,.34,fbm(uv*vec2(5.,4.),ivec2(5,4),5,33)+.10*pl);
  a=mix(a,vec3(.085,.12,.04)*(.7+n*1.2+.5*pl),m*.75);
  a=mix(a,vec3(.36,.37,.31),smoothstep(.26,.4,fbm(uv*vec2(13.,9.),ivec2(13,9),4,44))*.45);
  r=.93;
}`;

const WOOD = /* glsl */`
void surf(vec2 uv,out vec3 a,out float h,out float r){
  float w=fbm(uv*vec2(4.,2.),ivec2(4,2),4,3);
  Vor k=vor(uv*vec2(4.,3.),ivec2(4,3),8,.8);
  float kn=exp(-k.f1*k.f1*42.)*step(.62,k.id.x);
  float ring=uv.x*22.+w*5.+kn*7.;
  float gr=.5+.5*sin(ring*6.2831+gn(uv*vec2(30.,3.),ivec2(30,3),6)*2.);
  gr=pow(gr,1.7);
  float fib=fbm(uv*vec2(150.,5.),ivec2(150,5),3,13),fin=gn(uv*vec2(260.,14.),ivec2(260,14),19);
  float ck=smoothstep(.0,.035,abs(gn(uv*vec2(18.,1.),ivec2(18,1),27)+.02*fib)+smoothstep(-.2,.25,gn(uv*vec2(6.,4.),ivec2(6,4),29))*.1);
  h=.55-.18*gr+fib*.3+fin*.08;h*=mix(.35,1.,ck);h-=kn*.18;
  a=mix(vec3(.30,.195,.115),vec3(.165,.098,.055),gr*.75);
  a=mix(a,vec3(.27,.245,.21),sat(.42+fbm(uv*vec2(5.,3.),ivec2(5,3),4,41)*1.1)*.5);
  a*=.82+fib*.75+fin*.12;a=mix(a,vec3(.05,.028,.016),kn*.85);a*=mix(.28,1.,ck);
  r=.8+.12*gr;
}`;

const THATCH = /* glsl */`
void surf(vec2 uv,out vec3 a,out float h,out float r){
  h=0.;float t=0.;vec3 c=vec3(0.);
  for(int k=0;k<4;k++){
    int N=46+k*23;float fn=float(N);
    float b=gn(vec2(uv.x*6.,uv.y*2.)+float(k)*0.,ivec2(6,2),k+3)*.012*float(k+1);
    float x=(uv.x+b)*fn;float id=floor(x);vec2 q=h2(ivec2(im(int(id),N),k),9);
    float y=fract(uv.y*2.+q.x);float s=sat(1.-abs(fract(x)-.5)*2.2);
    float on=step(q.y*.35,y)*s;float z=on*(.45+.55*q.y)+float(k)*.06*on;
    if(z>h){h=z;t=q.x;c=mix(vec3(.23,.17,.095),vec3(.50,.41,.245),fract(q.x*7.3+q.y))*(.55+.6*y);}
  }
  float m=fbm(uv*3.,ivec2(3),5,31);
  a=max(c,vec3(.045,.032,.02))*(.45+.75*h);a=mix(a,a*vec3(.62,.78,.45),smoothstep(.0,.3,m)*.7);
  a*=.9+.4*fbm(uv*vec2(40.,4.),ivec2(40,4),2,55);r=.95;
}`;

const SOIL = /* glsl */`
void surf(vec2 uv,out vec3 a,out float h,out float r){
  float n=fbm(uv*5.,ivec2(5),6,3),g=fbm(uv*60.,ivec2(60),3,13);
  Vor p=vor(uv*34.+n,ivec2(34),5,.9),q=vor(uv*13.+n,ivec2(13),6,.9);
  float pb=smoothstep(.42,.1,p.f1)*step(.55,p.id.x),qb=smoothstep(.36,.12,q.f1)*step(.82,q.id.x);
  h=.4+n*.35+g*.14+pb*.16+qb*.28;
  a=mix(vec3(.075,.05,.032),vec3(.19,.135,.085),sat(.5+n*1.1+g*.5));
  a=mix(a,mix(vec3(.17,.15,.125),vec3(.30,.27,.23),p.id.y),pb*.75);
  a=mix(a,mix(vec3(.15,.14,.125),vec3(.27,.25,.22),q.id.y),qb*.9);
  a*=.85+g*.6;r=.95-.15*qb;
}`;

const MOSS = /* glsl */`
void surf(vec2 uv,out vec3 a,out float h,out float r){
  float n=fbm(uv*4.,ivec2(4),5,3);vec2 w=vec2(n,fbm(uv*4.,ivec2(4),5,8));
  Vor b=vor(uv*9.+w,ivec2(9),2,.9),s=vor(uv*40.+w*2.,ivec2(40),4,1.),t=vor(uv*92.,ivec2(92),5,1.);
  float cl=1.-smoothstep(0.,.75,b.f1),tf=1.-smoothstep(0.,.7,s.f1),ti=1.-smoothstep(0.,.75,t.f1);
  h=.15+cl*.35+tf*.26+ti*.18+n*.15;
  a=mix(vec3(.018,.03,.008),vec3(.135,.185,.04),sat(h*1.15));
  a=mix(a,vec3(.24,.26,.07),ti*tf*.5);
  a=mix(a,a*vec3(1.35,1.02,.55),smoothstep(.05,.4,n)*.6);
  r=.96;
}`;

// Relieve único de todo el acantilado: bloques, estratos y grietas a varias escalas (paso 01).
const CLIFF = /* glsl */`
uniform vec2 dim;
void main(){
  vec2 m=vUv*dim;ivec2 n=ivec2(4096);
  vec2 w=vec2(fbm(m*.16,n,5,3),fbm(m*.16+31.,n,5,9));
  vec2 p=m+w*3.2;float e0,e1,e2,e3;vec2 i0,i1,i2,i3;
  float f0=facet(p*vec2(.17,.13),n,1,e0,i0),f1=facet(p*vec2(.42,.31)+w,n,2,e1,i1),f2=facet(p*vec2(1.0,.8),n,3,e2,i2),f3=facet(p*vec2(2.5,2.1),n,4,e3,i3);
  float st=m.y*.62+w.x*1.7+m.x*.05;float sf=fract(st),si=h2(ivec2(floor(st),7),3).x;
  float strat=(smoothstep(0.,.14,sf)-smoothstep(.75,1.,sf)*.7)*(.5+.5*si);
  float k1=smoothstep(-.18,.22,fbm(m*.33+9.,n,4,71)),k2=smoothstep(-.12,.26,fbm(m*.8+5.,n,4,73));
  float c0=smoothstep(0.,.05,e0+w.y*.05),c1=mix(1.,smoothstep(0.,.075,e1+w.x*.05),k1),c2=mix(1.,smoothstep(0.,.1,e2),k2),c3=mix(1.,smoothstep(0.,.14,e3),k2*.8);
  float fr=fbm(m*1.1,n,6,31);
  float h=f0*.34+f1*.24+f2*.12+f3*.045+strat*.11+fr*.10+.06;
  h-=(1.-c0)*.30+(1.-c1)*.17+(1.-c2)*.07+(1.-c3)*.025;
  float cav=mix(.25,1.,c0)*mix(.4,1.,c1)*mix(.62,1.,c2)*mix(.82,1.,c3);
  float moss=smoothstep(-.12,.34,fbm(m*vec2(.22,.13)+4.,n,6,51)+.12*(1.-cav));
  float wet=smoothstep(.0,.4,fbm(m*vec2(.55,.045),n,4,61));
  gl_FragColor=vec4(clamp(h,0.,1.),cav,moss,wet);
}`;

// Agua: rg = pendiente de las olitas, b = espuma celular, a = altura.
const WATER = /* glsl */`
float W(vec2 u){return fbm(u*5.+.06*vec2(gn(u*4.,ivec2(4),1),gn(u*4.,ivec2(4),2)),ivec2(5),5,3)*.7+ridged(u*7.,ivec2(7),3,17)*.22;}
void main(){
  float e=1./512.;float h=W(vUv);vec2 g=vec2(W(vUv+vec2(e,0.))-h,W(vUv+vec2(0.,e))-h)/e;
  vec2 q=vUv+.03*vec2(fbm(vUv*6.,ivec2(6),4,5),fbm(vUv*6.,ivec2(6),4,6));
  Vor a=vor(q*11.,ivec2(11),21,1.),b=vor(q*27.,ivec2(27),22,1.),c=vor(q*61.,ivec2(61),23,1.);
  float lace=(1.-smoothstep(0.,.16,a.e))*.55+(1.-smoothstep(0.,.2,b.e))*.32+(1.-smoothstep(0.,.3,c.e))*.2;
  float cl=sat(.5+fbm(vUv*5.,ivec2(5),5,27)*1.3);
  gl_FragColor=vec4(clamp(g*.035+.5,0.,1.),sat(lace*(.35+cl)+cl*cl*.25),sat(h*.5+.5));
}`;

const NOISETEX = /* glsl */`
void main(){gl_FragColor=vec4(.5+.5*fbm(vUv*4.,ivec2(4),6,3)*1.5,.5+.5*fbm(vUv*vec2(16.,16.),ivec2(16),5,13)*1.5,.5+.5*gn(vUv*64.,ivec2(64),23),1.-vor(vUv*12.,ivec2(12),33,1.).f1);}`;

export const TX = {};
export async function bakeTextures(tick) {
  TX.rock = surface(ROCK, { strength: 3.2 }); await tick();
  TX.bark = surface(BARK, { strength: 3 });
  TX.wood = surface(WOOD, { strength: 1.5 }); await tick();
  TX.thatch = surface(THATCH, { strength: 2.2 });
  TX.soil = surface(SOIL, { strength: 2.4 }); await tick();
  TX.moss = surface(MOSS, { strength: 2.6 });
  TX.water = pass(target(512, 512), WATER).texture;
  TX.noise = pass(target(512, 512), NOISETEX).texture;
}

// Hornea el relieve del acantilado y devuelve además una copia en CPU para apoyar plantas sobre él.
export function bakeCliff(L, H) {
  const o = { dim: { value: new THREE.Vector2(L, H) } };
  const rt = pass(target(T.cliff[0], T.cliff[1], { half: true, wrap: THREE.ClampToEdgeWrapping }), CLIFF, o);
  const w = 1024, h = 256, lo = pass(target(w, h, { mips: false }), CLIFF, o), buf = new Uint8Array(w * h * 4);
  R.readRenderTargetPixels(lo, 0, 0, w, h, buf); lo.dispose();
  TX.cliff = rt.texture;
  return (u, v) => {
    const x = Math.min(w - 1, Math.max(0, Math.round(u * (w - 1)))), y = Math.min(h - 1, Math.max(0, Math.round(v * (h - 1))));
    const k = (y * w + x) * 4;
    return { h: buf[k] / 255, moss: buf[k + 2] / 255 };
  };
}
export { R };
