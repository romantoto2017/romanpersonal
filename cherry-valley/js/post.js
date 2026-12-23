// Pasos 05, 08 y 09 en pantalla: AO, luz volumétrica, desenfoque, brillo y acabado de cine.
import * as THREE from 'three';
import { U } from './util.js';
import { SUN } from './terrain.js';

const VS = 'varying vec2 uv0; void main(){ uv0 = position.xy*.5+.5; gl_Position = vec4(position.xy,0.,1.); }';
const COMMON = `varying vec2 uv0; float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }`;
const WP = `uniform sampler2D tDep; uniform mat4 uInv; uniform vec3 uCam; vec3 wpos(vec2 uv){ vec4 q = uInv*vec4(vec3(uv,texture2D(tDep,uv).r)*2.-1.,1.); return q.xyz/q.w; }`;

export function makePost(renderer) {
  const scene = new THREE.Scene(), cam = new THREE.Camera(), tri = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3))); tri.frustumCulled = false; scene.add(tri);
  const sh = (u, fs) => new THREE.ShaderMaterial({ uniforms: Object.fromEntries(Object.entries(u).map(([k, v]) => [k, v && v.value !== undefined ? v : { value: v }])), vertexShader: VS, fragmentShader: COMMON + fs, depthTest: false, depthWrite: false });
  const run = (m, rt) => { tri.material = m; renderer.setRenderTarget(rt); renderer.render(scene, cam); };
  const cU = { tDep: { value: null }, uInv: { value: new THREE.Matrix4() }, uCam: { value: new THREE.Vector3() }, uPx: { value: new THREE.Vector2() } };

  const ao = sh({ ...cU, uP: { value: 1 } }, WP + `uniform vec2 uPx; uniform float uP;
    void main(){ vec3 p = wpos(uv0); float d = distance(p,uCam); if(d > 130.){ gl_FragColor = vec4(1.); return; }
      vec2 e = uPx; vec3 a = wpos(uv0+vec2(e.x,0.))-p, b = p-wpos(uv0-vec2(e.x,0.)), c = wpos(uv0+vec2(0.,e.y))-p, f = p-wpos(uv0-vec2(0.,e.y));
      vec3 n = normalize(cross(dot(a,a)<dot(b,b)?a:b, dot(c,c)<dot(f,f)?c:f));
      float R = 1.1, px = R*uP/d, r0 = ign(gl_FragCoord.xy)*6.2832, o = 0.;
      for(int i=0;i<16;i++){ float r = (float(i)+.5)/16., t = r0+float(i)*2.39996; vec2 q = uv0+vec2(cos(t)*uPx.x/uPx.y,sin(t))*r*min(px,.12);
        vec3 v = wpos(q)-p; float l = length(v); o += max(0.,dot(n,v)/(l+.001)-.08)*smoothstep(R*1.6,0.,l); }
      gl_FragColor = vec4(vec3(pow(clamp(1.-o/16.*2.6,0.,1.),1.35)), 1.); }`);
  const aoMix = sh({ ...cU, tCol: null, tAO: null, uAPx: { value: new THREE.Vector2() } }, WP + `uniform sampler2D tCol,tAO; uniform vec2 uAPx;
    void main(){ vec3 c = texture2D(tCol,uv0).rgb; float d = distance(wpos(uv0),uCam), s = 0., w = 0.;
      for(int y=-2;y<=1;y++) for(int x=-2;x<=1;x++){ vec2 q = uv0+(vec2(x,y)+.5)*uAPx; float k = exp(-abs(distance(wpos(q),uCam)-d)*3./(1.+d*.05)); s += texture2D(tAO,q).r*k; w += k; }
      float a = w > .01 ? s/w : 1.; a = mix(a,1.,smoothstep(.9,2.5,max(c.r,c.g)));
      gl_FragColor = vec4(c*mix(vec3(.10,.07,.10),vec3(1.),a), 1.); }`);

  // Marcha de rayos por la neblina, preguntando al mapa de sombras en cada paso: de ahí salen los haces reales.
  const vol = sh({ ...cU, tSh: null, uSh: { value: new THREE.Matrix4() }, uS: { value: SUN }, uTime: U.uTime }, WP + `
    #include <packing>
    uniform sampler2D tSh; uniform mat4 uSh; uniform vec3 uS; uniform float uTime;
    float h3(vec3 p){ return fract(sin(dot(p,vec3(12.98,78.23,45.16)))*43758.5); }
    float n3(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+1.),f.x),f.y),f.z); }
    void main(){ vec3 p = wpos(uv0), v = p-uCam; float D = min(length(v),70.); v = normalize(v);
      if(v.y < 0.) D = min(D, max(.1,uCam.y)/-v.y);                    // la neblina no entra al agua
      const int N = 30; float dt = D/float(N), t = dt*ign(gl_FragCoord.xy), T = 1.; vec3 L = vec3(0.);
      float m = dot(v,uS), g = .74, ph = (1.-g*g)/pow(1.+g*g-2.*g*m,1.5); ph = min(ph,3.)*.13+.11; vec3 X = normalize(cross(uS,vec3(0.,1.,0.))), Y = cross(X,uS);
      for(int i=0;i<N;i++){ vec3 q = uCam+v*t; t += dt;
        float low = exp(-max(q.y-.1,0.)*.75), n = n3(q*vec3(.22,.5,.22)+vec3(uTime*.09,0.,uTime*.05));
        float den = .0062*exp(-max(q.y-2.,0.)*.13)+.026*low*smoothstep(.38,.85,n)*smoothstep(6.,26.,length(q-uCam));
        vec4 s = uSh*vec4(q,1.); float lit = 1.;
        if(s.x>0.&&s.x<1.&&s.y>0.&&s.y<1.&&s.z<1.) lit = step(s.z-.001, unpackRGBAToDepth(texture2D(tSh,s.xy)));
        // Huecos entre nubes, proyectados en la dirección del sol: ensanchan los haces más allá de los árboles.
        vec2 k = vec2(dot(q,X),dot(q,Y)); lit *= .12+1.9*smoothstep(.42,.70,n3(vec3(k*.30,uTime*.03))*.7+n3(vec3(k*.85,4.))*.3);
        float a = exp(-den*dt); L += T*(1.-a)*(vec3(2.6,1.45,.78)*ph*lit*4.2 + vec3(.40,.30,.42)*.24); T *= a; }
      gl_FragColor = vec4(L,T); }`);
  const volMix = sh({ ...cU, tCol: null, tV: null, uVPx: { value: new THREE.Vector2() } }, `uniform sampler2D tCol,tV; uniform vec2 uVPx;
    void main(){ vec4 s = vec4(0.); for(int y=-2;y<=2;y++) for(int x=-2;x<=2;x++) s += texture2D(tV,uv0+vec2(x,y)*uVPx); s /= 25.;
      gl_FragColor = vec4(texture2D(tCol,uv0).rgb*s.a+s.rgb, 1.); }`);
  const dof = sh({ ...cU, tCol: null, uF: { value: 25 }, uA: { value: 1 } }, WP + `uniform sampler2D tCol; uniform vec2 uPx; uniform float uF,uA;
    float coc(vec2 uv){ vec3 v = wpos(uv)-uCam; float d = length(v); if(v.y<0.) d = min(d, uCam.y/(-v.y/d)); return clamp((1./uF-1./d)*uA,-1.,1.); }
    void main(){ float c0 = coc(uv0), R = 13.*uPx.y*900.*uPx.y; R = .0125; vec3 s = texture2D(tCol,uv0).rgb; float w = 1.; float r0 = ign(gl_FragCoord.xy)*6.28;
      float mx = max(abs(c0), .28);
      for(int i=0;i<40;i++){ float r = sqrt((float(i)+.5)/40.)*mx, t = r0+float(i)*2.39996; vec2 q = uv0+vec2(cos(t)*uPx.x/uPx.y,sin(t))*r*R;
        float c = coc(q); float k = smoothstep(r-.02,r+.05, c > c0 ? min(abs(c),abs(c0)) : abs(c)); vec3 x = texture2D(tCol,q).rgb; k *= 1.+min(4.,max(x.r,x.g))*.35; s += min(x,vec3(12.))*k; w += k; }
      gl_FragColor = vec4(s/w,1.); }`);
  const down = sh({ tCol: null, uPx: { value: new THREE.Vector2() }, uTh: { value: 0 } }, `uniform sampler2D tCol; uniform vec2 uPx; uniform float uTh;
    void main(){ vec3 s = texture2D(tCol,uv0).rgb*4.; for(int i=0;i<4;i++){ vec2 o = vec2(i<2?-1.:1., i==0||i==2?-1.:1.); s += texture2D(tCol,uv0+o*uPx).rgb*3.; }
      s /= 16.; float l = max(s.r,max(s.g,s.b)); if(uTh > 0.) s = min(s,vec3(14.))*smoothstep(uTh,uTh*2.2,l); gl_FragColor = vec4(s,1.); }`);
  const up = sh({ tCol: null, uPx: { value: new THREE.Vector2() }, uK: { value: 1 } }, `uniform sampler2D tCol; uniform vec2 uPx; uniform float uK;
    void main(){ vec3 s = vec3(0.); for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++) s += texture2D(tCol,uv0+vec2(x,y)*uPx).rgb*float((2-abs(x))*(2-abs(y))); gl_FragColor = vec4(s/16.*uK,1.); }`);
  up.blending = THREE.CustomBlending; up.blendSrc = up.blendDst = THREE.OneFactor; up.transparent = true;
  const fin = sh({ tCol: null, tB: null, tPrev: null, uExp: { value: 1 }, uBloom: { value: 0 }, uCine: { value: 0 }, uWipe: { value: 1 }, uTime: U.uTime, uRes: { value: new THREE.Vector2() }, uBar: { value: 0 } }, `
    uniform sampler2D tCol,tB,tPrev; uniform float uExp,uBloom,uCine,uWipe,uTime,uBar; uniform vec2 uRes;
    vec3 aces(vec3 c){ c = mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*c; c = (c*(c+.0245786)-.000090537)/(c*(.983729*c+.432951)+.238081);
      return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*c,0.,1.); }
    void main(){ vec2 c = uv0-.5; float r2 = dot(c,c); vec3 x;
      vec2 ca = c*r2*.007*uCine; x.r = texture2D(tCol,uv0+ca).r; x.g = texture2D(tCol,uv0).g; x.b = texture2D(tCol,uv0-ca).b;
      vec3 b = texture2D(tB,uv0).rgb; x += b*uBloom;
      x *= uExp*mix(1.,1.08-1.25*r2,uCine);
      x = aces(x); x = pow(x,vec3(1./2.2));
      if(uCine > 0.){ float l = dot(x,vec3(.299,.587,.114));                 // sombras hacia ciruela, luces hacia ámbar
        vec3 y = x + (vec3(-.012,-.010,.030)*(1.-smoothstep(0.,.5,l)) + vec3(.030,.008,-.030)*smoothstep(.4,1.,l));
        y = mix(vec3(dot(y,vec3(.299,.587,.114))),y,1.14); y = mix(y, y*y*(3.-2.*y), .30); y = y*.985+.010;
        float gr = fract(sin(dot(gl_FragCoord.xy+fract(uTime)*91.,vec2(12.9898,78.233)))*43758.5)-.5; y += gr*.030*(1.-l*.6);
        x = mix(x,y,uCine); }
      x *= step(uBar,uv0.y)*step(uBar,1.-uv0.y);
      if(uWipe < 1.){ float e = uWipe*1.04-.02; float k = step(uv0.x,e); x = mix(texture2D(tPrev,uv0).rgb, x, k); x += (1.-smoothstep(0.,.0016,abs(uv0.x-e)))*.8; }
      x += (ign(gl_FragCoord.xy)-.5)/255.; gl_FragColor = vec4(x,1.); }`);

  let R = {}, w = 0, h = 0;
  const HF = { type: THREE.HalfFloatType, depthBuffer: false };
  return {
    R, cU, vol, dof, fin,
    size(W, H, refl, samples) {
      w = W; h = H; Object.values(R).flat().forEach(t => t.dispose()); const T = (s, o = HF) => new THREE.WebGLRenderTarget(Math.max(2, W * s | 0), Math.max(2, H * s | 0), o);
      const dt = new THREE.DepthTexture(W, H, THREE.UnsignedIntType);
      Object.assign(R, { S: T(1, { type: THREE.HalfFloatType, samples, depthTexture: dt }), A: T(1), B: T(1), ao: T(0.5), vol: T(0.5), ref: T(refl, { type: THREE.HalfFloatType }), prev: T(1, { depthBuffer: false }), bl: [0.5, 0.25, 0.125, 0.0625, 0.03125, 0.0156].map(s => T(s)) });
      cU.tDep.value = dt; cU.uPx.value.set(1 / W, 1 / H); fin.uniforms.uRes.value.set(W, H);
    },
    camera(c) { cU.uInv.value.multiplyMatrices(c.matrixWorld, c.projectionMatrixInverse); cU.uCam.value.setFromMatrixPosition(c.matrixWorld); ao.uniforms.uP.value = c.projectionMatrix.elements[5] * 0.5; },
    ao() { run(ao, R.ao); aoMix.uniforms.tCol.value = R.S.texture; aoMix.uniforms.tAO.value = R.ao.texture; aoMix.uniforms.uAPx.value.set(1 / R.ao.width, 1 / R.ao.height); run(aoMix, R.A); },
    copy(src, dst) { down.uniforms.tCol.value = src.texture; down.uniforms.uPx.value.set(0, 0); down.uniforms.uTh.value = 0; run(down, dst); },
    volumetric(src, dst) { run(vol, R.vol); volMix.uniforms.tCol.value = src.texture; volMix.uniforms.tV.value = R.vol.texture; volMix.uniforms.uVPx.value.set(1 / R.vol.width, 1 / R.vol.height); run(volMix, dst); },
    blur(src, dst) { dof.uniforms.tCol.value = src.texture; run(dof, dst); },
    bloom(src, th) { let s = src; R.bl.forEach((t, i) => { down.uniforms.tCol.value = s.texture; down.uniforms.uPx.value.set(1 / s.width, 1 / s.height); down.uniforms.uTh.value = i ? 0 : th; run(down, t); s = t; });
      const ac = renderer.autoClear; renderer.autoClear = false; for (let i = R.bl.length - 1; i > 0; i--) { up.uniforms.tCol.value = R.bl[i].texture; up.uniforms.uPx.value.set(1 / R.bl[i].width, 1 / R.bl[i].height); up.uniforms.uK.value = 0.95; run(up, R.bl[i - 1]); } renderer.autoClear = ac; },
    final(src, target) { fin.uniforms.tCol.value = src.texture; fin.uniforms.tB.value = R.bl[0].texture; fin.uniforms.tPrev.value = target ? null : R.prev.texture; run(fin, target); },
  };
}
