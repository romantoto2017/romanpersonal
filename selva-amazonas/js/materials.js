// Materiales: MeshStandardMaterial con ganchos propios. Cada técnica es un uniform 0..1, así se prende sin recompilar.
import * as THREE from 'three';
import { T, U, GLOB, FOG } from './core.js';
import { TX } from './bake.js';

const C = THREE.ShaderChunk;
C.fog_pars_vertex = GLOB + 'varying vec3 vW;\n';
C.fog_vertex = /* glsl */`
{ vec4 q=vec4(transformed,1.);
#ifdef USE_INSTANCING
q=instanceMatrix*q;
#endif
vW=(modelMatrix*q).xyz; }
`;
C.fog_pars_fragment = GLOB + 'varying vec3 vW;\n' + FOG + /* glsl */`
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
vec2 vogel(int i,int n,float phi){float r=sqrt((float(i)+.5)/float(n));float t=float(i)*2.39996323+phi;return vec2(cos(t),sin(t))*r;}
`;
C.fog_fragment = '#ifdef USE_FOG\ngl_FragColor.rgb=haze(min(max(gl_FragColor.rgb,0.),vec3(48.)),vW);\n#endif\n';

// Paso 05 · PCSS: busca bloqueadores, estima el ancho de la penumbra y filtra con ese radio.
export const SHADOW_SPAN = T.game ? 92 : 124, SHADOW_DEPTH = 150; // en el juego la sombra sigue al jugador
export const PCSS = /* glsl */`
#ifndef PB
#define PB ${T.pcss[0]}
#define PF ${T.pcss[1]}
#endif
float pcss(sampler2D m,vec3 c,float bias,float texel,float phi){
  float zR=c.z+bias,zz=0.,nb=0.;
  if(uHard>.5){vec2 q=c.xy/texel-.5,f=fract(q);q=(floor(q)+.5)*texel;float r=zR-.0004;
    return mix(mix(step(r,texture2D(m,q).r),step(r,texture2D(m,q+vec2(texel,0.)).r),f.x),mix(step(r,texture2D(m,q+vec2(0.,texel)).r),step(r,texture2D(m,q+texel).r),f.x),f.y);}
  const float S=1.5/${SHADOW_SPAN.toFixed(1)};
  for(int i=0;i<PB;i++){float d=texture2D(m,c.xy+vogel(i,PB,phi)*S).r;if(d<zR-.0004){zz+=d;nb+=1.;}}
  if(nb<.5)return 1.;
  float pen=(zR-zz/nb)*${SHADOW_DEPTH.toFixed(1)}*.055/${SHADOW_SPAN.toFixed(1)};
  float rad=clamp(pen,texel*1.1,S);
  float b=zR-rad*${SHADOW_SPAN.toFixed(1)}*.35/${SHADOW_DEPTH.toFixed(1)},s=0.;
  for(int i=0;i<PF;i++)s+=step(b,texture2D(m,c.xy+vogel(i,PF,phi+1.7)*rad).r);
  return s/float(PF);
}
`;
{
  // Se reemplaza solo la rama BasicShadowMap, que es la que entrega la profundidad cruda.
  const src = C.shadowmap_pars_fragment, k = src.indexOf('float depth = texture2D( shadowMap, shadowCoord.xy ).r'), a = src.lastIndexOf('float getShadow(', k), end = 'return mix( 1.0, shadow, shadowIntensity );', b = src.indexOf('}', src.indexOf(end, k)) + 1;
  if (k < 0 || a < 0 || b < 1) throw new Error('shadowmap_pars_fragment cambió de formato');
  C.shadowmap_pars_fragment = src.slice(0, a) + PCSS + /* glsl */`
  float getShadow(sampler2D m,vec2 size,float intensity,float bias,float radius,vec4 c){
    c.xyz/=c.w;
    if(uShadow<.002||c.x<0.||c.x>1.||c.y<0.||c.y>1.||c.z>1.)return 1.;
    float e=max(abs(c.x-.5),abs(c.y-.5));
    float s=pcss(m,c.xyz,bias,1./size.x,ign(gl_FragCoord.xy)*6.2831853);
    // promedio en el bloque 2x2: cuatro veces más muestras sin costo extra
    vec2 k=mod(floor(gl_FragCoord.xy),2.)-.5;s-=dFdx(s)*k.x;s-=dFdy(s)*k.y;s=clamp(s,0.,1.);
    return mix(1.,mix(s,1.,smoothstep(.46,.5,e)),uShadow);
  }
` + src.slice(b);
}

const VMAIN = 'void main() {';
let uid = 0;
export function makeMat(o) {
  const M = o.lambert ? THREE.MeshLambertMaterial : THREE.MeshStandardMaterial;
  const base = o.lambert ? {} : { roughness: 1, metalness: 0 };
  const m = new M({ ...base, ...o.params }), key = 'selva' + uid++;
  if (o.defines) m.defines = { ...m.defines, ...o.defines };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, o.uniforms || {});
    let v = s.vertexShader, f = s.fragmentShader;
    v = v.replace(VMAIN, (o.vPars || '') + '\n' + VMAIN)
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n' + (o.vNrm || ''))
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n' + (o.vPos || ''));
    f = f.replace(VMAIN, (o.fPars || '') + '\n' + VMAIN)
      .replace('#include <map_fragment>', o.fColor || '')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n' + (o.lambert ? '' : o.fRough || ''))
      .replace('#include <normal_fragment_maps>', o.fNormal || '')
      .replace('#include <emissivemap_fragment>', o.fEmis || '');
    if (o.trans) {
      // Luz que atraviesa la hoja: se suma dentro del bucle direccional para heredar la sombra PCSS.
      let L = C.lights_fragment_begin; const k = L.indexOf('getDirectionalLightInfo'), r = 'RE_Direct( directLight,', j = L.indexOf(r, k);
      L = L.slice(0, j) + o.trans + '\n' + L.slice(j);
      f = f.replace('#include <lights_fragment_begin>', L);
    }
    if (o.fAO) f = f.replace('#include <aomap_fragment>', o.fAO);
    s.vertexShader = v; s.fragmentShader = f;
  };
  m.customProgramCacheKey = () => key;
  return m;
}

// Material de profundidad para el shadow map que repite la deformación y el recorte alfa del original.
export function depthMat({ vPars = '', vPos = '', map = null, side = THREE.DoubleSide, defines = {} }) {
  return new THREE.ShaderMaterial({
    side, defines, uniforms: { ...U, uMap: { value: map } },
    vertexShader: GLOB + 'varying vec2 vDU;\n' + vPars + `\nvoid main(){vDU=uv;vec3 transformed=position;vec3 objectNormal=normal;\n${vPos}
      vec4 q=vec4(transformed,1.);
      #ifdef USE_INSTANCING
      q=instanceMatrix*q;
      #endif
      gl_Position=projectionMatrix*modelViewMatrix*q;}`,
    fragmentShader: GLOB + `varying vec2 vDU;uniform sampler2D uMap;void main(){${map ? 'if(mix(1.,texture2D(uMap,vDU).a,uAlpha)<.5)discard;' : ''}gl_FragColor=vec4(1.);}`,
  });
}

export const TRI = /* glsl */`
vec3 triW(vec3 n){vec3 w=pow(abs(n),vec3(5.));return w/(w.x+w.y+w.z);}
vec4 tri(sampler2D t,vec3 p,vec3 w){return texture2D(t,p.zy)*w.x+texture2D(t,p.xz)*w.y+texture2D(t,p.xy)*w.z;}
vec3 triN(sampler2D t,vec3 p,vec3 w,vec3 N,float k){
  vec2 a=(texture2D(t,p.zy).xy*2.-1.)*k,b=(texture2D(t,p.xz).xy*2.-1.)*k,c=(texture2D(t,p.xy).xy*2.-1.)*k;
  return normalize(N+vec3(0.,a.y,a.x)*w.x+vec3(b.x,0.,b.y)*w.y+vec3(c.x,c.y,0.)*w.z);
}
vec3 toW(vec3 n){return normalize((vec4(n,0.)*viewMatrix).xyz);}
vec3 toV(vec3 n){return normalize((viewMatrix*vec4(n,0.)).xyz);}
`;
const tx = (t) => ({ tA: { value: t.map }, tN: { value: t.nrm } });

// Lambert no lee el mapa de entorno: sin esto el follaje a la sombra queda negro en calidad baja.
export const AMB = T.lambert ? 'reflectedLight.indirectDiffuse+=uLuz*diffuseColor.rgb*mix(vec3(.12,.15,.08),vec3(.78,.86,.80),.5+.5*(vec4(normal,0.)*viewMatrix).y);' : '';

/* ---------- Follaje ---------- */
export const WIND_PARS = 'attribute vec2 aF;varying vec2 vU;varying float vAO;varying float vVar;varying float vHue;\n';
export const WIND = /* glsl */`
vU=uv;{ float k=floor(aF.y*.5);vAO=aF.y-k*2.;vHue=k/7.; } // tono de cada gajo (0..7) empaquetado sobre la oclusión
{ vec3 o=vec3(modelMatrix[3]);
#ifdef USE_INSTANCING
o=instanceMatrix[3].xyz;
#endif
vVar=fract(sin(dot(o.xz,vec2(12.9898,78.233)))*43758.5453);
float g=.5+.5*sin(uTime*.35+o.x*.05+o.z*.03),ph=vVar*6.28;
vec3 w=vec3(sin(uTime*1.1+ph+transformed.y*.35)+.5*sin(uTime*2.3+ph*2.),.25*sin(uTime*1.7+ph+transformed.x),cos(uTime*.9+ph*1.3+transformed.y*.3)+.5*sin(uTime*2.9+transformed.x*1.3));
transformed+=w*aF.x*(.35+.65*g); }
`;

// Tarjetas de hojas. uAlpha 0 = cartulina opaca; 1 = recorte + color + normales horneadas (paso 03).
export function foliage(tex, { flat = 0x4f6f38, tint = [1, 1, 1], rough = 0.62, trans = 0.75, bend = 0.85, flip = false, grow = '', samples = [6, 11], alpha = 0.5, extra = '' } = {}) {
  const vPos = grow + WIND;
  const m = makeMat({
    params: { color: 0xffffff, side: THREE.DoubleSide, alphaToCoverage: T.msaa > 0, ...(T.lambert ? {} : { roughness: rough }) }, lambert: T.lambert,
    defines: { PB: samples[0], PF: samples[1] },
    uniforms: { ...tx(tex), tZ: { value: TX.noise }, uFlat: { value: new THREE.Color(flat) }, uTint: { value: new THREE.Vector3(...tint) }, uTxl: { value: tex.map.image.width } },
    vPars: WIND_PARS, vPos,
    fPars: 'uniform sampler2D tA,tN,tZ;uniform vec3 uFlat,uTint;uniform float uTxl;varying vec2 vU;varying float vAO;varying float vVar;varying float vHue;\n' + TRI,
    fColor: /* glsl */`
      vec4 lf=texture2D(tA,vU,-1.);
      { vec2 dx=dFdx(vU)*uTxl,dy=dFdy(vU)*uTxl;float lod=.5*log2(max(max(dot(dx,dx),dot(dy,dy)),1.));
        float a=mix(1.,lf.a*(1.+max(lod-1.,0.)*.09),uAlpha);
        #ifdef ALPHA_TO_COVERAGE
        a=clamp((a-${alpha.toFixed(2)})/max(fwidth(a),1e-4)+.5,0.,1.);if(a<.02)discard;diffuseColor.a=a;
        #else
        if(a<${alpha.toFixed(2)})discard;
        #endif
      }
      vec3 lc=lf.rgb*uTint*mix(vec3(.80,.88,.74),vec3(1.24,1.12,1.0),vVar);
      lc*=mix(vec3(1.),mix(vec3(.74,.88,.92),vec3(1.42,1.20,.72),vHue),step(.001,vHue));
      ${extra}
      diffuseColor.rgb=mix(uFlat*(.8+.4*vVar),lc,uAlpha);`,
    fNormal: /* glsl */`
      vec3 nG=${flip ? 'normal' : 'normalize(vNormal)'};
      { vec3 q0=dFdx(vViewPosition),q1=dFdy(vViewPosition);vec2 s0=dFdx(vU),s1=dFdy(vU);
        vec3 gN=normalize(cross(q0,q1));if(dot(gN,normalize(vViewPosition))<0.)gN=-gN;
        vec3 tt=normalize(q0*s1.y-q1*s0.y+1e-7),bb=normalize(-q0*s1.x+q1*s0.x+1e-7);
        vec2 b=(texture2D(tN,vU,-1.).xy*2.-1.)*uAlpha;
        normal=normalize(mix(nG,gN,${flip ? '0.' : '.26'})+(tt*b.x+bb*b.y)*${bend.toFixed(2)}); }`,
    fRough: `roughnessFactor=mix(1.,${rough.toFixed(2)}+.12*(1.-vVar),uAlpha);`,
    trans: /* glsl */`{ vec3 L=directLight.direction;float t=max(dot(-normal,L)*.6+.4,0.)*.55+pow(max(dot(-geometryViewDir,L),0.),3.)*.9;
      reflectedLight.directDiffuse+=directLight.color*diffuseColor.rgb*vec3(1.25,1.25,.45)*t*${(trans / Math.PI).toFixed(3)}*uAlpha*(.35+.65*vAO); }`,
    fAO: `${AMB}{ float o=mix(1.,vAO,.86);reflectedLight.indirectDiffuse*=o*1.12;reflectedLight.directDiffuse*=mix(1.,vAO,.35);
      ${T.lambert ? '' : 'reflectedLight.indirectSpecular*=o*o*.32;'} }`,
  });
  m.userData.depth = depthMat({ vPars: WIND_PARS, vPos, map: tex.map });
  return m;
}

/* ---------- Superficies sólidas ---------- */
const MOSS_MIX = /* glsl */`
vec3 mossOn(vec3 a,vec3 p,vec3 w,float k){return mix(a,tri(tM,p*.9,w).rgb*1.05,k);}
`;

// Roca suelta: aE guarda el desplazamiento hacia la forma agrietada (paso 01).
export const rockPos = 'transformed+=aE*uDisp;';
export function rockMat() {
  const m = makeMat({
    params: { color: 0xffffff }, defines: { PB: 6, PF: 10 },
    uniforms: { ...tx(TX.rock), tM: { value: TX.moss.map }, tMN: { value: TX.moss.nrm }, tZ: { value: TX.noise } },
    vPars: 'attribute vec3 aE;attribute vec3 aN2;\n', vNrm: 'objectNormal=normalize(mix(normal,aN2,uDisp));', vPos: rockPos,
    fPars: 'uniform sampler2D tA,tN,tM,tMN,tZ;\n' + TRI + MOSS_MIX,
    fColor: /* glsl */`
      vec3 nW=toW(normalize(vNormal));vec3 rw=triW(nW);vec3 rp=vW*.42;
      float zz=texture2D(tZ,vW.xz*.09+vW.y*.05).x;
      float ms=smoothstep(.28,.72,nW.y+(zz-.5)*1.5)*smoothstep(.12,.55,vW.y)*.92;
      vec3 rc=mossOn(tri(tA,rp,rw).rgb,vW,rw,ms);
      float wt=1.-smoothstep(.02,.32+zz*.25,vW.y);rc*=mix(1.,.42,wt);
      diffuseColor.rgb=mix(vec3(.23,.225,.21),rc,uTex);`,
    fRough: 'roughnessFactor=mix(1.,mix(mix(tri(tN,rp,rw).w,.97,ms),.24,wt),uTex);',
    fNormal: `{ vec3 k=triN(tN,rp,rw,nW,1.1*(1.-ms*.7));k=triN(tMN,vW*.9,rw,k,ms*.9);normal=toV(mix(nW,k,uTex)); }`,
    fAO: 'reflectedLight.indirectDiffuse*=mix(1.,smoothstep(-.75,.5,nW.y)*.75+.25,.8);',
  });
  m.userData.depth = depthMat({ vPars: 'attribute vec3 aE;\n', vPos: rockPos, side: THREE.FrontSide });
  return m;
}

const cliffPars = 'uniform sampler2D tC;varying vec2 vU;varying float vTop;\n';
const cliffPos = /* glsl */`vU=uv;vTop=aF.x;transformed+=normal*(texture2D(tC,uv).x-.42)*DAMP*(1.-aF.x)*uDisp;`;
export function cliffMat(dim, amp) {
  const uC = { tC: { value: TX.cliff }, tA: { value: TX.rock.map }, tN: { value: TX.rock.nrm }, tM: { value: TX.moss.map }, tMN: { value: TX.moss.nrm }, tZ: { value: TX.noise }, uDim: { value: new THREE.Vector2(...dim) }, uFallX: { value: new THREE.Vector3(-13.5, 2, 17.5) } };
  const defines = { DAMP: amp.toFixed(3), PB: 6, PF: 10 };
  const m = makeMat({
    params: { color: 0xffffff }, defines, uniforms: uC,
    vPars: 'attribute vec2 aF;\n' + cliffPars, vPos: cliffPos,
    fPars: cliffPars.replace('uniform sampler2D tC;', 'uniform sampler2D tC;') + 'uniform sampler2D tA,tN,tM,tMN,tZ;uniform vec2 uDim;uniform vec3 uFallX;\n' + TRI + MOSS_MIX,
    fColor: /* glsl */`
      vec4 cl=texture2D(tC,vU);vec3 nW=toW(normalize(vNormal));
      { vec2 e=vec2(1./2048.,1./512.);vec3 Tn=normalize(cross(vec3(0.,1.,0.),nW)+vec3(1e-4,0.,0.)),Bn=cross(nW,Tn);
        float hx=texture2D(tC,vU+vec2(e.x,0.)).x-texture2D(tC,vU-vec2(e.x,0.)).x,hy=texture2D(tC,vU+vec2(0.,e.y)).x-texture2D(tC,vU-vec2(0.,e.y)).x;
        nW=normalize(nW-(Tn*hx/(2.*e.x*uDim.x)+Bn*hy/(2.*e.y*uDim.y))*DAMP*.85*uDisp*(1.-vTop)); }
      vec3 rw=triW(nW);vec3 rp=vW*.24;float zz=texture2D(tZ,vW.xy*.045).x;
      vec3 df=abs(vec3(vW.x)-uFallX);float near=max(max(exp(-df.x*df.x*.10),exp(-df.y*df.y*.035)),exp(-df.z*df.z*.10));
      float wt=clamp(near*1.1+cl.w*.55*(1.-vTop)-.15,0.,1.);
      float ms=clamp(smoothstep(.42,.85,cl.z*.62+nW.y*.62+(zz-.5)*.6)+vTop,0.,1.)*(1.-near*.35);
      vec3 rc=tri(tA,rp,rw).rgb*mix(vec3(.86,.93,.98),vec3(1.12,1.02,.86),zz);
      float dn=${T.game ? 'smoothstep(6.,1.2,distance(vW,cameraPosition))' : '0.'}; // grano fino solo de cerca: en el juego se trepa a medio metro de la roca
      if(dn>.01)rc*=mix(vec3(1.),clamp(tri(tA,rp*4.3+.37,rw).rgb*3.4,.45,1.7),dn*.75);
      rc=mix(rc,rc*vec3(.62,.70,.46),smoothstep(.35,.8,cl.z)*.6);
      rc=mossOn(rc,vW,rw,ms*.95);
      rc*=mix(1.,mix(.35,1.,cl.y),uDisp)*mix(1.,.46,wt*(1.-ms*.6));
      diffuseColor.rgb=mix(vec3(.25,.245,.225)*mix(1.,mix(.45,1.05,cl.y),uDisp),rc,uTex);`,
    fRough: 'roughnessFactor=mix(1.,mix(mix(tri(tN,rp,rw).w,.97,ms),.30,wt*(1.-ms)),uTex);',
    fNormal: '{ vec3 k=triN(tN,rp,rw,nW,1.0*(1.-ms*.6));if(dn>.01)k=triN(tN,rp*4.3+.37,rw,k,dn);k=triN(tMN,vW*.9,rw,k,ms*.9);normal=toV(mix(nW,k,uTex)); }',
    fAO: /* glsl */`{ float o=mix(1.,mix(.35,1.,cl.y),uDisp);reflectedLight.indirectDiffuse*=o;reflectedLight.indirectSpecular*=o*.8; }`,
  });
  m.userData.depth = depthMat({ vPars: 'attribute vec2 aF;\n' + cliffPars, vPos: cliffPos, side: THREE.DoubleSide, defines });
  m.userData.depth.uniforms.tC = uC.tC;
  return m;
}

export function groundMat() {
  return makeMat({
    params: { color: 0xffffff },
    uniforms: { ...tx(TX.soil), tL: { value: TX.litter.map }, tLN: { value: TX.litter.nrm }, tM: { value: TX.moss.map }, tMN: { value: TX.moss.nrm }, tZ: { value: TX.noise } },
    vPars: 'attribute vec2 aF;varying vec2 vG;\n', vPos: 'vG=aF;',
    fPars: 'uniform sampler2D tA,tN,tL,tLN,tM,tMN,tZ;varying vec2 vG;\n' + TRI,
    fColor: /* glsl */`
      vec3 nW=toW(normalize(vNormal));vec2 g=vW.xz;
      vec4 z1=texture2D(tZ,g*.021),z2=texture2D(tZ,g*.11+.3);
      vec4 sN=texture2D(tN,g*.31),lN=texture2D(tLN,g*.42),mN=texture2D(tMN,g*.55);
      vec3 so=texture2D(tA,g*.31).rgb*mix(vec3(.85),vec3(1.2,1.1,.95),z1.x);
      vec4 li=texture2D(tL,g*.42);vec4 l2=texture2D(tL,g.yx*.29+.37);
      vec3 mo=texture2D(tM,g*.55).rgb*mix(vec3(.75,.85,.7),vec3(1.35,1.2,.9),z2.x);
      float shore=1.-smoothstep(.10,.48+.25*(z2.x-.5),vW.y);
      float mk=smoothstep(.30,.56,z1.y*.45+z2.x*.55+sN.z*.25-.10)*(1.-shore)*(1.-vG.x);
      float lk=li.a*smoothstep(.30,.55,z1.x*.6+z2.y*.55-mk*.18+vG.x*.25)*(1.-shore*.8);
      vec3 gc=mix(so,mo,mk);
      gc=mix(gc,l2.rgb*.7,l2.a*lk*.55);gc=mix(gc,li.rgb*(.75+.5*z2.z),lk);
      gc=mix(gc,mix(vec3(.20,.155,.105),vec3(.27,.22,.16),sN.z)*(.7+.6*z2.y),shore*.62);
      gc=mix(gc,so*1.25,vG.x*.55);
      float wt=1.-smoothstep(.02,.30+.18*(z2.x-.5),vW.y);gc*=mix(1.,.44,wt);
      diffuseColor.rgb=mix(mix(vec3(.105,.135,.055),vec3(.20,.155,.10),max(shore,vG.x)),gc,uTex);`,
    fRough: 'roughnessFactor=mix(1.,mix(mix(.96,.62,lk),.26,wt),uTex);',
    fNormal: /* glsl */`{ vec2 b=(sN.xy*2.-1.)*.8*(1.-lk*.7);b=mix(b,(mN.xy*2.-1.)*1.1,mk*(1.-lk));b+=(lN.xy*2.-1.)*lk*1.25;
      normal=toV(mix(nW,normalize(nW+vec3(b.x,0.,b.y)),uTex)); }`,
    fAO: 'reflectedLight.indirectDiffuse*=mix(1.,.55+.6*mix(sN.z,mN.z,mk),uTex);reflectedLight.indirectSpecular*=.6;',
  });
}

const barkOpt = (grow) => ({
  params: { color: 0xffffff }, defines: { PB: 5, PF: 8 },
  uniforms: { ...tx(TX.bark), tM: { value: TX.moss.map }, tZ: { value: TX.noise } },
  vPars: WIND_PARS, vPos: grow + WIND,
  fPars: 'uniform sampler2D tA,tN,tM,tZ;varying vec2 vU;varying float vAO;varying float vVar;\n' + TRI,
  fColor: /* glsl */`
    vec4 bN=texture2D(tN,vU);vec3 bc=texture2D(tA,vU).rgb*mix(vec3(.8,.85,.8),vec3(1.35,1.2,1.05),vVar);
    vec3 nW=toW(normalize(vNormal));float zz=texture2D(tZ,vU*.35+vVar).x;
    float ms=smoothstep(.45,.8,zz*.75+nW.y*.35+.18*(1.-smoothstep(0.,7.,abs(vW.y))));
    bc=mix(bc,texture2D(tM,vU*1.7).rgb*1.1,ms*.85);
    diffuseColor.rgb=mix(vec3(.17,.125,.085),bc,uTex);`,
  fRough: 'roughnessFactor=.94;',
  fNormal: /* glsl */`{ vec3 q0=dFdx(vViewPosition),q1=dFdy(vViewPosition);vec2 s0=dFdx(vU),s1=dFdy(vU);
    vec3 a=normalize(q0*s1.y-q1*s0.y+1e-7),b=normalize(-q0*s1.x+q1*s0.x+1e-7);vec2 k=(bN.xy*2.-1.)*1.3*uTex;normal=normalize(normal-(a*k.x+b*k.y)); }`,
  fAO: 'reflectedLight.indirectDiffuse*=vAO*mix(1.,.45+.7*bN.z,uTex);reflectedLight.indirectSpecular*=.5;',
});
export function barkMat(grow = '') {
  const m = makeMat(barkOpt(grow)); m.userData.depth = depthMat({ vPars: WIND_PARS, vPos: grow + WIND, side: THREE.FrontSide }); return m;
}

// Madera trabajada: uv en metros, color por tabla.
export function woodMat({ log = false, rough = 0.85 } = {}) {
  return makeMat({
    params: { color: 0xffffff, vertexColors: true },
    uniforms: { ...tx(TX.wood), tM: { value: TX.moss.map }, tZ: { value: TX.noise } },
    vPars: 'varying vec2 vU;\n', vPos: 'vU=uv;',
    fPars: 'uniform sampler2D tA,tN,tM,tZ;varying vec2 vU;\n' + TRI,
    fColor: /* glsl */`
      vec2 wu=vU*vec2(${log ? '1.6' : '1.55'},.42);vec4 wN=texture2D(tN,wu);vec3 wc=texture2D(tA,wu).rgb;
      vec3 nW=toW(normalize(vNormal));float zz=texture2D(tZ,vW.xz*.16+vW.y*.21).x,z2=texture2D(tZ,vW.xz*.7+vW.y*.9).x;
      wc=mix(wc,wc*vec3(.62,.74,.5),smoothstep(.5,.75,zz)*.65);
      wc*=.72+.55*z2;
      float ms=smoothstep(.72,.98,zz*.62+z2*.35+nW.y*.16-.03*vW.y);wc=mix(wc,texture2D(tM,vW.xz*1.3+vW.y).rgb,ms*.7);
      float wt=1.-smoothstep(.02,.5,vW.y);wc*=mix(1.,.38,wt);
      diffuseColor.rgb=mix(vec3(.31,.215,.135),wc*1.12,uTex);`,
    fRough: `roughnessFactor=mix(1.,mix(${rough.toFixed(2)}*wN.w*1.12,.3,wt),uTex);`,
    fNormal: /* glsl */`{ vec3 q0=dFdx(vViewPosition),q1=dFdy(vViewPosition);vec2 s0=dFdx(vU),s1=dFdy(vU);
      vec3 a=normalize(q0*s1.y-q1*s0.y+1e-7),b=normalize(-q0*s1.x+q1*s0.x+1e-7);vec2 k=(wN.xy*2.-1.)*.95*uTex;normal=normalize(normal-(a*k.x+b*k.y)); }`,
    fAO: 'reflectedLight.indirectDiffuse*=mix(1.,.55+.6*wN.z,uTex);reflectedLight.indirectSpecular*=.55;',
  });
}

export function thatchMat() {
  return makeMat({
    params: { color: 0xffffff }, uniforms: { ...tx(TX.thatch), tZ: { value: TX.noise } },
    vPars: 'varying vec2 vU;\n', vPos: 'vU=uv;', fPars: 'uniform sampler2D tA,tN,tZ;varying vec2 vU;\n',
    fColor: `vec2 wu=vU*vec2(.55,.5);vec4 wN=texture2D(tN,wu);vec3 wc=texture2D(tA,wu).rgb*(.7+.6*texture2D(tZ,vU*.13).x);
      diffuseColor.rgb=mix(vec3(.42,.34,.20),wc,uTex);`,
    fNormal: /* glsl */`{ vec3 q0=dFdx(vViewPosition),q1=dFdy(vViewPosition);vec2 s0=dFdx(vU),s1=dFdy(vU);
      vec3 a=normalize(q0*s1.y-q1*s0.y+1e-7),b=normalize(-q0*s1.x+q1*s0.x+1e-7);vec2 k=(wN.xy*2.-1.)*uTex;normal=normalize(normal-(a*k.x+b*k.y)); }`,
    fAO: 'reflectedLight.indirectDiffuse*=mix(1.,.4+.8*wN.z,uTex);reflectedLight.indirectSpecular*=.3;',
  });
}
export const plainMat = (color, extra = {}) => makeMat({ params: { color, ...extra } });
export function depthFor(mesh) { if (mesh.material.userData.depth) mesh.customDepthMaterial = mesh.material.userData.depth; return mesh; }
