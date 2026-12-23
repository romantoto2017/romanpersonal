// Agua: reflejo planar (07), flow map (08), cascadas y partículas de bruma (09).
import * as THREE from 'three';
import { T, U, GLOB, FOG, Geo, rng, noise2, clamp, lerp, smooth, vec } from './core.js';
import { TX } from './bake.js';
import { FALLS, FLOW, cliffAt, cliffZ, rimY } from './terrain.js';
import { SHADOW_SPAN } from './materials.js';

const SUN1 = /* glsl */`
uniform sampler2D uShMap;uniform mat4 uShMat;
float sunAt(vec3 p){vec4 c=uShMat*vec4(p,1.);if(c.x<0.||c.x>1.||c.y<0.||c.y>1.)return 1.;
  // cuatro lecturas mezcladas sobre una grilla de 18 cm: el borde sale suave y no se ven los cuadros del mapa
  vec2 q=c.xy*${(SHADOW_SPAN / 0.18).toFixed(1)}-.5,b=floor(q),f=q-b;f=f*f*(3.-2.*f);
  #define LEE(x,y) step(c.z-.0009,texture2D(uShMap,(b+vec2(x,y)+.5)/${(SHADOW_SPAN / 0.18).toFixed(1)}).r)
  float s=mix(mix(LEE(0.,0.),LEE(1.,0.),f.x),mix(LEE(0.,1.),LEE(1.,1.),f.x),f.y);
  return mix(1.,s,uShadow);}
`;

export function buildWater(scene, flow, R = FLOW) {
  const refl = new THREE.WebGLRenderTarget(16, 16, { type: THREE.HalfFloatType, samples: T.msaa ? 2 : 0 });
  const mat = new THREE.ShaderMaterial({
    transparent: true, side: T.game ? THREE.DoubleSide : THREE.FrontSide,
    uniforms: { ...U, tE: { value: null }, uCube: { value: 0 }, tR: { value: refl.texture }, uTM: { value: new THREE.Matrix4() }, tF: { value: flow }, tW: { value: TX.water }, tZ: { value: TX.noise },
      uO: { value: new THREE.Vector4(R.x0, R.z0, R.sx, R.sz) } },
    vertexShader: GLOB + 'uniform mat4 uTM;varying vec4 vR;varying vec3 vW;void main(){vec4 p=modelMatrix*vec4(position,1.);vW=p.xyz;vR=uTM*p;gl_Position=projectionMatrix*viewMatrix*p;}',
    fragmentShader: GLOB + 'varying vec3 vW;varying vec4 vR;' + FOG + SUN1 + /* glsl */`
      uniform sampler2D tR,tF,tW,tZ;uniform vec4 uO;uniform samplerCube tE;uniform float uCube;
      void main(){
        vec4 f=texture2D(tF,(vW.xz-uO.xy)/uO.zw);float depth=f.w;if(depth<-.10)discard;
        vec2 fl=f.xy;float sp=length(fl),d=distance(cameraPosition,vW);vec3 V=(cameraPosition-vW)/d;
        // Dos fases desfasadas medio ciclo: el patrón viaja con la corriente y nunca se estira de más.
        float P=2.6,t=uTime/P+texture2D(tZ,vW.xz*.05).x,a=fract(t),b=fract(t+.5),w=abs(a*2.-1.);
        vec2 g=vW.xz,ga=g-fl*(a-.5)*P,gb=g-fl*(b-.5)*P+vec2(3.7,1.9);
        vec4 A=mix(texture2D(tW,ga*.16),texture2D(tW,gb*.16),w),B=mix(texture2D(tW,ga*.47+.3),texture2D(tW,gb*.47+.6),w);
        vec2 sw=texture2D(tW,g*.055+uTime*vec2(.006,.009)).xy*2.-1.;
        vec2 rip=(A.xy*2.-1.)*.62+(B.xy*2.-1.)*.42;
        float foamA=f.z*uFlow,chop=mix(.020,.115,clamp(sp*.62,0.,1.))+foamA*.34;
        vec3 N=normalize(vec3((rip*chop+sw*.022)*uFlow,1.).xzy);
        float nv=max(dot(N,V),0.);float F=.022+.978*pow(1.-nv,4.6);
        // reflejo
        vec2 ruv=vR.xy/vR.w+N.xz*vec2(.40,.70)*(.25+.75*exp(-d*.018));
        vec3 rf=texture2D(tR,clamp(ruv,.002,.998)).rgb;
        rf+=.55*texture2D(tR,clamp(ruv+vec2(.0015,.006),.002,.998)).rgb;rf/=1.55;
        vec3 flatR=mix(vec3(.17,.27,.27)*uLuz,hazeCol(reflect(-V,N))*.75,.35);
        // sin reflejo planar: mapa de entorno capturado una vez, corregido por la posición
        if(uCube>.5){vec3 q=reflect(-V,normalize(mix(vec3(0.,1.,0.),N,.7)));q.y=abs(q.y)+.02;flatR=textureCube(tE,(vW-vec3(4.,0.,-6.))*.035+q).rgb*.92*uLuz;}
        ${T.game ? `float kr=uCube>1.5?1.:step(.5,uCube)*smoothstep(${(R.z0+R.sz-18).toFixed(1)},${(R.z0+R.sz-1).toFixed(1)},vW.z);if(kr>0.){vec3 q=reflect(-V,normalize(mix(vec3(0.,1.,0.),N,.7)));q.y=abs(q.y);float mt=smoothstep(.26,.07,q.y+(texture2D(tZ,q.xz*1.7).x-.5)*.16);flatR=mix(flatR,mix(mix(hazeCol(q),uCenit*1.1,smoothstep(.1,.8,q.y)),vec3(.050,.072,.030)*uLuz+hazeCol(q)*.13,mt),kr);}` : ''}
        rf=mix(flatR,rf,uRefl);
        // cuerpo del agua
        float dp=max(depth,0.),path=dp/max(V.y,.28);
        // Río de aguas blancas: el sedimento andino lo vuelve café con leche; el arroyo claro se le mezcla de a poco.
        float br=${T.game ? 'clamp(smoothstep(92.,196.,vW.z+(texture2D(tZ,vW.xz*.013).x-.5)*90.)+smoothstep(58.,74.,abs(vW.x)),0.,1.)' : '0.'};
        vec3 ab=exp(-path*mix(vec3(1.55,.62,.78),vec3(2.6,3.4,5.2),br));float su=sunAt(vW);
        vec3 body=mix(vec3(.016,.062,.044),vec3(.095,.165,.100),ab.g)*(.48+1.15*su);
        body=mix(body,mix(vec3(.205,.118,.052),vec3(.285,.180,.088),texture2D(tZ,ga*.021).x*.6+A.a*.4)*(.42+.92*su),br);
        float alpha=clamp(1.-ab.g*.92,0.,1.)*smoothstep(-.10,.03,depth);
        float Fm=mix(F*.75,min(F*1.15+.17,1.),uRefl);
        vec3 c=mix(body*uLuz,rf,Fm);
        vec3 H=normalize(V+uSunDir);float ndh=max(dot(N,H),0.);
        c+=uSunCol*su*(pow(ndh,420.)*26.+pow(ndh,60.)*.5)*uRefl*mix(.4,1.,uFlow);
        // espuma que sigue la corriente
        float fa=mix(texture2D(tW,ga*.21).b,texture2D(tW,gb*.21).b,w),fb=mix(texture2D(tW,ga*.62).b,texture2D(tW,gb*.62).b,w);
        float pat=fa*.62+fb*.5,edge=smoothstep(.20,.0,depth+.05*sin(uTime*.9+g.x*1.3+g.y)+.07*(A.a-.5))*smoothstep(-.10,-.02,depth);
        float am=clamp(foamA+edge*(.30+.35*clamp(sp,0.,1.))*uFlow,0.,1.25);
        float fo=smoothstep(1.-am,1.-am+.42,pat+.10)*step(.03,am);fo=clamp(fo+smoothstep(.72,1.1,am)*.65,0.,1.);
        vec3 fc=mix(vec3(.78,.84,.84),vec3(.70,.60,.46),br)*uLuz*(.34+.80*su)*(.72+.42*fb);
        c=mix(c,fc,fo*.92);alpha=max(max(alpha,Fm),fo);
        alpha=mix(max(alpha,.82*smoothstep(-.02,.1,depth)),alpha,max(uTex,uRefl));
        c=mix(mix(vec3(.11,.22,.22),c,.35),c,max(uRefl,uFlow));
        if(!gl_FrontFacing){ // desde abajo: ventana de Snell
          float up=abs(V.y)+dot(rip,vec2(.10));c=mix(mix(vec3(.020,.085,.066),vec3(.10,.058,.024),br),mix(vec3(.62,.86,.74),vec3(.50,.32,.15),br)*(.45+.75*su),smoothstep(.58,.80,up));alpha=.94;}
        gl_FragColor=vec4(haze(c,vW),clamp(alpha,0.,1.));
      }`,
  });
  const geo = new THREE.PlaneGeometry(R.sx, R.sz); geo.rotateX(-Math.PI / 2); geo.translate(R.x0 + R.sx / 2, 0, R.z0 + R.sz / 2);
  const mesh = new THREE.Mesh(geo, mat); mesh.renderOrder = 1; mesh.frustumCulled = false; mesh.layers.set(2); scene.add(mesh);
  return { mesh, mat, refl };
}

// Cámara espejada respecto de y=0 con plano cercano oblicuo.
const _p = new THREE.Plane(), _c = new THREE.Vector4(), _q = new THREE.Vector4();
export function mirrorCamera(cam, out, tm) {
  out.position.set(cam.position.x, -cam.position.y, cam.position.z);
  const f = vec(0, 0, -1).applyQuaternion(cam.quaternion), u = vec(0, 1, 0).applyQuaternion(cam.quaternion);
  out.up.set(u.x, -u.y, u.z);
  out.lookAt(out.position.x + f.x, out.position.y - f.y, out.position.z + f.z);
  out.near = cam.near; out.far = cam.far; out.updateMatrixWorld(); out.projectionMatrix.copy(cam.projectionMatrix);
  tm.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(out.projectionMatrix).multiply(out.matrixWorldInverse);
  _p.setFromNormalAndCoplanarPoint(vec(0, 1, 0), vec(0, -0.04, 0)).applyMatrix4(out.matrixWorldInverse); _c.set(_p.normal.x, _p.normal.y, _p.normal.z, _p.constant);
  const e = out.projectionMatrix.elements; _q.set((Math.sign(_c.x) + e[8]) / e[0], (Math.sign(_c.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]);
  _c.multiplyScalar(2 / _c.dot(_q)); e[2] = _c.x; e[6] = _c.y; e[10] = _c.z + 1; e[14] = _c.w;
  out.projectionMatrixInverse.copy(out.projectionMatrix).invert();
}

/* ---------- Cascadas ---------- */
export function buildFalls(scene) {
  const g = new Geo(), bases = [], r = rng(61);
  for (const [fi, f] of FALLS.entries()) {
    const lip = rimY(f.x) - 0.35, NT = 46, NS = 14, prof = [];
    for (let i = 0; i <= NT; i++) { // perfil: labio, caída parabólica y despegue de la pared
      const t = i / NT, y = t < 0.1 ? lip + 0.25 * (1 - t / 0.1) : lerp(lip, -0.25, Math.pow((t - 0.1) / 0.9, 1.45)); let z = -1e9;
      const yt = clamp((y + 2.6) / (lip + 2.95)); for (const k of [-0.42, -0.2, 0, 0.2, 0.42]) z = Math.max(z, cliffAt(f.x + k * f.w, yt).p.z);
      const fall = Math.sqrt(Math.max(0, (lip - y) / 9.8)); prof.push({ y, z: t < 0.1 ? z - (1 - t / 0.1) * 2.4 + 0.1 : Math.max(z + 0.35, prof[i - 1].z + 0.004), zf: fall });
    }
    for (let i = 4; i < prof.length; i++) prof[i].z = Math.max(prof[i].z, prof[4].z + prof[i].zf * (1.0 + 0.5 * f.k));
    for (let n = 0; n < 6; n++) for (let i = 1; i < NT; i++) prof[i].z = (prof[i - 1].z + prof[i].z * 2 + prof[i + 1].z) / 4 + 0.012;
    const H = lip + 0.25;
    for (let L = 0; L < 3; L++) {
      const k0 = g.count, wide = f.w * [1.0, 0.86, 1.1][L], oz = [0, 0.32, -0.2][L] * (0.5 + 0.6 * f.k);
      for (let i = 0; i <= NT; i++) for (let s = 0; s <= NS; s++) {
        const q = (s / NS) * 2 - 1, P = prof[i], dn = clamp((lip - P.y) / H), w = wide * 0.5 * (1 + dn * 0.32 + 0.05 * noise2(i * 0.3 + L * 9 + fi * 20, 1));
        if (i < 9) P.jy = noise2(q * 2.7 + fi * 9, L * 4) * 0.3 * (1 - i / 9);
        const x = f.x + q * w + noise2(P.y * 0.16 + fi * 7, L * 3) * 0.25 * dn, z = P.z + oz + (1 - q * q) * 0.36 * f.k + noise2(q * 2.2 + L * 5, P.y * 0.12 + fi) * 0.2;
        g.v(vec(x, P.y + (P.jy || 0), z), vec(q * 0.55, 0.15, 1).normalize(), q * w, Math.sqrt(dn) * Math.sqrt(H / 20), L + fi * 3 + 0.01, dn, null, vec(q, f.w, r()));
      }
      for (let i = 0; i < NT; i++) for (let s = 0; s < NS; s++) { const a = k0 + i * (NS + 1) + s; g.quad(a, a + NS + 1, a + NS + 2, a + 1); }
    }
    bases.push({ x: f.x, z: prof[NT].z + 0.3, w: f.w, k: f.k, h: lip, zl: prof[5].z });
  }
  const mat = new THREE.ShaderMaterial({
    transparent: true, side: THREE.DoubleSide, depthWrite: false, uniforms: { ...U, tZ: { value: TX.noise }, tW: { value: TX.water } },
    vertexShader: GLOB + 'attribute vec2 aF;attribute vec3 aE;varying vec2 vU,vF;varying vec3 vW,vE,vN;void main(){vU=uv;vF=aF;vE=aE;vN=normal;vec4 p=modelMatrix*vec4(position,1.);vW=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
    fragmentShader: GLOB + 'varying vec2 vU,vF;varying vec3 vW,vE,vN;uniform sampler2D tZ,tW;' + FOG + SUN1 + /* glsl */`
      // vU.y es tiempo de caída, no altura: las hebras se estiran al acelerar.
      float str(vec2 q,float fx,float fy,float sp){return texture2D(tZ,vec2(q.x*fx,q.y*fy-uTime*sp)).x;}
      void main(){
        float L=mod(floor(vF.x),3.),fi=floor(vF.x/3.),dn=vF.y,q=abs(vE.x);vec2 p=vU+vec2(L*3.17+fi*1.7,L*.37);
        p.x+=(texture2D(tZ,vec2(p.x*.07,p.y*.35-uTime*.22)).x-.5)*(.25+.9*dn)+(texture2D(tZ,vec2(p.x*.23+.4,p.y*.9-uTime*.55)).x-.5)*.30*dn;
        float a=str(p,.115,.30,.27),b=str(p*vec2(1.,1.)+.31,.33,.42,.40),c=str(p+.73,.95,.62,.62);
        float e=texture2D(tZ,vec2(p.x*1.9,p.y*1.1-uTime*1.05)).y;
        float cl=texture2D(tZ,vec2(p.x*.16+.2,p.y*1.25-uTime*.95)).x;
        float s=a*.40+b*.30+c*.24+e*.14+(cl-.5)*.42*smoothstep(.05,.5,dn);
        float edge=1.-smoothstep(.50,1.0,q+(b-.5)*.95*(.35+.65*dn)+(a-.5)*.35);
        float thin=mix(.10,-.06,smoothstep(0.,.25,dn))+L*.045;
        float al=smoothstep(.34+thin,.70+thin,s+.12*(1.-q))*edge;
        al=mix(al,edge*(.35+.65*al),.55*smoothstep(.55,1.,dn));
        al*=smoothstep(0.,.05,dn+.03)*mix(.92,.72,L*.5);
        float rel=smoothstep(.42,.80,s+(c-.5)*.35),su=.45+.55*sunAt(vW+vec3(0.,.0,.6));
        vec3 sh=vec3(.30,.42,.45),li=vec3(1.30,1.34,1.30);
        vec3 col=mix(sh,li,rel*.72+.28*dn)*(.50+.80*su*(.62+.38*vN.x+.3*rel));
        col*=mix(1.,.82,L*.5);
        vec3 fl=vec3(.47,.58,.61)*(.9+.12*vN.x);
        float af=(1.-smoothstep(.97,1.,q))*step(L,.5);
        col=mix(fl,col,uFlow);al=mix(af,al,uFlow);
        if(al<.01)discard;
        gl_FragColor=vec4(haze(col*uLuz,vW),al);
      }`,
  });
  const m = new THREE.Mesh(g.build(), mat); m.renderOrder = 2; m.frustumCulled = false; scene.add(m);
  return bases;
}

/* ---------- Paso 09 · partículas ---------- */
export function buildParticles(bases) {
  const r = rng(93), N = T.mist + T.spray + T.motes, A = new Float32Array(N * 4), B = new Float32Array(N * 4), C = new Float32Array(N * 2), tot = bases.reduce((s, b) => s + b.w * b.k + 0.7, 0);
  const pick = () => { let q = r() * tot; for (const b of bases) { q -= b.w * b.k + 0.7; if (q <= 0) return b; } return bases[1]; };
  for (let i = 0; i < N; i++) {
    const kind = i < T.mist ? 0 : i < T.mist + T.spray ? 1 : 2, b = pick();
    if (kind === 2) A.set([r.range(-20, 22), r.range(0.4, 9), r.range(-16, 27), 2], i * 4); else A.set([b.x + r.range(-0.5, 0.5) * b.w * (kind ? 1.05 : 1.25), kind ? r.range(-0.1, 0.4) : r.range(0, 0.9) + (r() < 0.22 ? r() * b.h * 0.55 : 0), b.z + r.range(-0.4, 0.7), kind], i * 4);
    B.set([r.range(-1, 1), r.range(0.4, 1), r.range(-0.35, 1), r()], i * 4); C.set([r(), b.k], i * 2);
  }
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  g.setAttribute('aA', new THREE.InstancedBufferAttribute(A, 4)); g.setAttribute('aB', new THREE.InstancedBufferAttribute(B, 4)); g.setAttribute('aC', new THREE.InstancedBufferAttribute(C, 2)); g.instanceCount = N;
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    uniforms: { ...U, tZ: { value: TX.noise }, tD: { value: null }, uPI: { value: new THREE.Matrix4() }, uRes: { value: new THREE.Vector2() } },
    vertexShader: GLOB + /* glsl */`attribute vec4 aA,aB;attribute vec2 aC;varying vec2 vQ;varying vec3 vW;varying vec4 vS;varying float vK,vZ;
      void main(){
        float k=aA.w,life,t,sz,al;vec3 p=aA.xyz,st=vec3(0.);
        if(k<.5){ life=6.+5.*aB.w;t=fract(uTime/life+aC.x);float e=t*life;
          p+=vec3(aB.x*.55,.16+.24*aB.y,aB.z*.62)*e*mix(.6,1.,aC.y)*vec3(1.,1.-.4*t,1.);p.x+=sin(uTime*.3+aC.x*20.)*.3;sz=(.9+2.6*t)*mix(.62,1.08,aC.y);al=smoothstep(0.,.18,t)*(1.-t)*(1.-t)*.19; }
        else if(k<1.5){ life=.7+.7*aB.w;t=fract(uTime/life+aC.x);float e=t*life;vec3 v=vec3(aB.x*2.1,2.2+3.0*aB.y*aC.y,.5+aB.z*2.2);
          p+=v*e-vec3(0.,4.9,0.)*e*e;st=(v-vec3(0.,9.8*e,0.))*.022;sz=.011+.018*aB.w;al=smoothstep(0.,.1,t)*(1.-smoothstep(.7,1.,t))*.75; }
        else { t=uTime*.07;p+=vec3(sin(t*3.+aC.x*40.)*1.3+aB.x*sin(t*7.),sin(t*2.1+aC.x*70.)*.7,cos(t*2.7+aB.w*50.)*1.2);sz=.011+.016*aB.w*aB.w;al=.55*(.5+.5*sin(uTime*.7+aC.x*60.)); }
        vec4 mv=viewMatrix*vec4(p,1.);vec2 q=position.xy;
        if(k<.5){float a=aC.x*6.28+uTime*.05*aB.x;q=mat2(cos(a),sin(a),-sin(a),cos(a))*q;mv.xy+=q*sz;}
        else if(k<1.5){vec3 vs=(viewMatrix*vec4(st,0.)).xyz;vec2 d=normalize(vs.xy+1e-5);mv.xy+=vec2(-d.y,d.x)*q.x*sz+d*q.y*(sz+length(vs.xy));}
        else {sz=max(sz,-mv.z*.0011);mv.xy+=q*sz;}
        vQ=position.xy;vK=k;vZ=-mv.z;vW=p;vS=vec4(al*uPart,aC,0.);gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader: GLOB + 'varying vec2 vQ;varying vec3 vW;varying vec4 vS;varying float vK,vZ;uniform sampler2D tZ,tD;uniform mat4 uPI;uniform vec2 uRes;' + FOG + SUN1 + /* glsl */`
      void main(){
        float r=dot(vQ,vQ);if(r>1.||vS.x<.002)discard;
        vec2 uv=gl_FragCoord.xy/uRes;vec4 h=uPI*vec4(uv*2.-1.,texture2D(tD,uv).r*2.-1.,1.);float zs=-h.z/h.w;
        float soft=clamp((zs-vZ)/(vK<.5?1.6:.06),0.,1.);if(soft<=0.)discard;
        float a,su=sunAt(vW);vec3 c;
        if(vK<.5){float n=texture2D(tZ,vQ*.22+vS.y*7.).x*.8+texture2D(tZ,vQ*.5+vS.y*3.).y*.45;a=(1.-r)*(1.-r)*smoothstep(.28,.95,n)*1.5;c=vec3(.72,.79,.80)*(.52+.62*su);}
        else if(vK<1.5){a=1.-r;c=vec3(.95,1.,1.)*(.55+.9*su);}
        else {a=pow(1.-r,2.);c=mix(vec3(.35,.42,.30),vec3(1.9,1.65,1.1),su);}
        a*=soft*vS.x*smoothstep(.4,2.5,vZ);
        gl_FragColor=vec4(haze(c*uLuz,vW)*a,a*(vK>1.5?.4:1.));
      }`,
  });
  const m = new THREE.Mesh(g, mat); m.frustumCulled = false; const s = new THREE.Scene(); s.add(m); return { scene: s, mat };
}
