// 06 · Agua con refracción y 07 · cáusticas. Las dos salen de la MISMA superficie de olas.
import * as THREE from 'three';
import { U } from './util.js';
import { SUN } from './terrain.js';

// Olas periódicas en un mosaico de L metros: [kx, kz, amplitud, velocidad]
const W = [[2, 1, 0.030, 0.9], [-1, 3, 0.024, 1.1], [4, -2, 0.013, 1.5], [-3, -4, 0.012, 1.7], [6, 3, 0.0062, 2.1], [-5, 6, 0.0055, 2.3], [8, -5, 0.0034, 2.8], [3, 9, 0.0034, 2.9], [-10, -4, 0.0024, 3.3], [11, 7, 0.0018, 3.9]];
const WAVES = `
  const float WL = 9.;
  vec2 waveGrad(vec2 p, float t){ vec2 g = vec2(0.); float k = 6.28318/WL; vec2 K;
    ${W.map(([x, z, a, s]) => `K = vec2(${x.toFixed(1)},${z.toFixed(1)})*k; g += K*${a.toFixed(4)}*cos(dot(K,p)+t*${s.toFixed(2)});`).join('\n    ')}
    return g; }`;

export function makeCaustics(size) {
  const rt = new THREE.WebGLRenderTarget(size, size, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  rt.texture.wrapS = rt.texture.wrapT = THREE.RepeatWrapping; rt.texture.anisotropy = 4;
  // Cada vértice es un rayo: se refracta en la ola y cae al fondo. Donde la malla se comprime, hay más luz.
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: U.uTime }, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, depthTest: false, side: THREE.DoubleSide,
    vertexShader: `uniform float uTime; varying vec2 a, b; ${WAVES}
      void main(){ vec2 p = position.xy*WL; a = p; b = p - waveGrad(p,uTime)*2.6; gl_Position = vec4(b/WL*2.-1.,0.,1.); }`,
    fragmentShader: `varying vec2 a, b; void main(){
      float A = abs(dFdx(a.x)*dFdy(a.y)-dFdx(a.y)*dFdy(a.x)), Bq = abs(dFdx(b.x)*dFdy(b.y)-dFdx(b.y)*dFdy(b.x));
      float i = min(A/max(Bq,1e-7), 9.)*.62; gl_FragColor = vec4(vec3(i),1.); }`,
  });
  const g = new THREE.PlaneGeometry(1.4, 1.4, 280, 280).translate(0.5, 0.5, 0), scene = new THREE.Scene(), cam = new THREE.Camera(), m = new THREE.Mesh(g, mat); m.frustumCulled = false; scene.add(m);
  U.tCaus.value = rt.texture;
  return r => { r.setRenderTarget(rt); r.setClearColor(0, 1); r.clear(); r.render(scene, cam); };
}

export function makeWater() {
  const geo = new THREE.PlaneGeometry(54, 46).rotateX(-Math.PI / 2).translate(-1, 0, 1);
  const flat = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: 0x4f9fc4 }));
  flat.userData.dual = [flat.material, new THREE.MeshStandardMaterial({ color: 0x35606a, roughness: 0.12, metalness: 0.1 })];
  const u = { tCol: { value: null }, tDep: { value: null }, tRef: { value: null }, uRefM: { value: new THREE.Matrix4() }, uInv: { value: new THREE.Matrix4() }, uRes: { value: new THREE.Vector2() }, uS: { value: SUN }, uTime: U.uTime, uAnim: { value: 1 }, uSunC: { value: new THREE.Color(1, 0.72, 0.45) },
    uRip: { value: Array.from({ length: 8 }, () => new THREE.Vector4(0, 0, -99, 0)) } };
  const mat = new THREE.ShaderMaterial({
    uniforms: u, depthTest: false, depthWrite: false,
    vertexShader: 'varying vec3 w; void main(){ w = (modelMatrix*vec4(position,1.)).xyz; gl_Position = projectionMatrix*viewMatrix*vec4(w,1.); }',
    fragmentShader: `varying vec3 w; uniform sampler2D tCol,tDep,tRef; uniform mat4 uRefM,uInv; uniform vec2 uRes; uniform vec3 uS,uSunC; uniform float uTime; uniform vec4 uRip[8]; ${WAVES}
      vec3 wpos(vec2 uv, float d){ vec4 q = uInv*vec4(vec3(uv,d)*2.-1.,1.); return q.xyz/q.w; }
      void main(){
        vec2 uv = gl_FragCoord.xy/uRes; float d0 = texture2D(tDep,uv).r;
        if(d0 < gl_FragCoord.z - 1e-6) discard;                      // algo tapa el agua
        vec3 V = cameraPosition-w; float dist = length(V); V /= dist;
        vec2 g = waveGrad(w.xz,uTime)*.55 + waveGrad(w.zx*.37+3.,uTime*.6)*.25 + waveGrad(w.xz*2.7+5.,uTime*1.6)*.16;
        for(int i=0;i<8;i++){ vec2 q = w.xz-uRip[i].xy; float a = uTime-uRip[i].z, r = length(q)+1e-4;
          if(a > 0. && a < 5.){ float x = r-a*1.15; g += q/r*uRip[i].w*sin(x*11.)*exp(-x*x*5.)*exp(-a*.9)/(1.+r*.35); } }
        float calm = 1./(1.+dist*.018); g *= calm;
        vec3 N = normalize(vec3(-g.x,1.,-g.y));
        // Refracción: se mira el fondo por una coordenada corrida según la pendiente y la profundidad.
        vec3 p0 = wpos(uv,d0); float th0 = clamp(length(p0-w),0.,3.);
        vec2 off = (viewMatrix*vec4(N.x,0.,N.z,0.)).xy*vec2(1.,.8)*.42*th0/(1.+dist*.10);
        vec2 ru = clamp(uv+off, .001, .999); float d1 = texture2D(tDep,ru).r;
        if(d1 < gl_FragCoord.z){ ru = uv; d1 = d0; }
        vec3 p1 = wpos(ru,d1); float th = max(0.,length(p1-w)), dep = max(0.,-p1.y);
        vec3 bed = texture2D(tCol,ru).rgb;
        vec3 ext = exp(-(th*.42+dep*.40)*vec3(.50,.17,.20));
        vec3 body = vec3(.045,.125,.105);
        vec3 refr = bed*ext + body*(1.-ext);
        vec4 rc = uRefM*vec4(w,1.); vec2 rv = rc.xy/rc.w*.5+.5 + N.xz*vec2(.16,.30);
        vec3 refl = min(texture2D(tRef, clamp(rv,.002,.998)).rgb, vec3(1.25,1.15,1.05));
        float F = .02+.98*pow(1.-max(dot(N,V),0.),5.);
        vec3 H = normalize(V+uS); float sp = pow(max(dot(N,H),0.),1800.)*1.6;
        vec3 c = mix(refr, refl, clamp(F*1.15,0.,1.)) + uSunC*sp;
        float edge = smoothstep(0.,.07,th0);
        gl_FragColor = vec4(mix(texture2D(tCol,uv).rgb*.8, c, edge), 1.);
      }`,
  });
  const real = new THREE.Mesh(geo, mat), scene = new THREE.Scene(); scene.add(real);
  let ri = 0;
  return { flat, scene, u, ripple: (x, z, a = 0.5) => { u.uRip.value[ri].set(x, z, U.uTime.value, a); ri = (ri + 1) % 8; } };
}

// Reflexión plana: la escena vista desde debajo del agua, con plano de corte oblicuo en y=0.
export function makeReflector() {
  const cam = new THREE.PerspectiveCamera(), t = new THREE.Vector3(), up = new THREE.Vector3(), pl = new THREE.Plane(), cp = new THREE.Vector4(), q = new THREE.Vector4();
  const M = new THREE.Matrix4();
  return {
    M, cam, update(c) {
      c.getWorldDirection(t).add(c.position); cam.position.copy(c.position); cam.position.y *= -1; t.y *= -1;
      up.set(0, 1, 0).applyQuaternion(c.quaternion); up.y *= -1; up.negate(); cam.up.copy(up.y < 0 ? up.negate() : up); cam.lookAt(t);
      cam.near = c.near; cam.far = c.far; cam.updateMatrixWorld(); cam.projectionMatrix.copy(c.projectionMatrix);
      M.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
      pl.set(t.set(0, 1, 0), -0.0).applyMatrix4(cam.matrixWorldInverse); cp.set(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant);
      const P = cam.projectionMatrix, e = P.elements;
      q.set((Math.sign(cp.x) + e[8]) / e[0], (Math.sign(cp.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); cp.multiplyScalar(2 / cp.dot(q));
      e[2] = cp.x; e[6] = cp.y; e[10] = cp.z + 1 - 0.003; e[14] = cp.w; cam.projectionMatrixInverse.copy(P).invert();
    },
  };
}
