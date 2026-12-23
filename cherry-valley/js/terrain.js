// El valle: función de altura, estanque, camino, pasto, piedras, montañas y cielo.
import * as THREE from 'three';
import { fbm, noise, smooth, lerp, clamp, rng, Geo, patch, U } from './util.js';

export const SUN = new THREE.Vector3(-0.56, 0.40, -0.72).normalize();
const ell = (x, z, cx, cz, rx, rz) => (Math.hypot((x - cx) / rx, (z - cz) / rz) - 1) * Math.min(rx, rz);
// Distancia con signo a la orilla (negativa = agua).
export function pond(x, z) {
  const a = ell(x, z, 3, 5, 17, 9.6), b = ell(x, z, -9, -7, 5.4, 8), h = Math.max(4 - Math.abs(a - b), 0) / 4;
  return Math.min(a, b) - h * h * h * 4 / 6 + (noise(x * 0.35 + 9, z * 0.35) - 0.5) * 1.5;
}
const PATH = [[-34, 12], [-24, 1], [-17, -8], null, [-2, -8], [3, -10.5], [8, -13], [8, -17]];
export function pathDist(x, z) {
  let m = 1e9;
  for (let i = 0; i < PATH.length - 1; i++) {
    const a = PATH[i], b = PATH[i + 1]; if (!a || !b) continue;
    const dx = b[0] - a[0], dz = b[1] - a[1], t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz));
    m = Math.min(m, Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t));
  }
  return m + (noise(x, z) - 0.5) * 0.7;
}
export const TEMPLE = { x: 8, z: -26 };
export function height(x, z) {
  const d = pond(x, z);
  if (d < 0) return -1.75 * smooth(0, 4.5, -d) - 0.12 * smooth(0, 0.4, -d) + 0.12 * noise(x * 0.8, z * 0.8) * smooth(1, 3, -d);
  let h = 0.7 * smooth(0, 2.6, d) + fbm(x * 0.12, z * 0.12, 3) * 0.9 * smooth(2, 12, d);
  const px = Math.max(Math.abs(x - TEMPLE.x) - 9.5, 0), pz = Math.max(Math.abs(z - TEMPLE.z) - 8, 0);
  h = lerp(1.25, h, smooth(0, 6, Math.hypot(px, pz)));
  const n = fbm(x * 0.03 + 4, z * 0.03, 4);
  h += smooth(24, 95, Math.abs(x)) * 34 * (0.45 + n) + smooth(-42, -118, z) * 15 * (0.3 + n) + smooth(24, 70, z) * 12 * n;
  return h;
}

export function buildTerrain(T) {
  const N = 300, R = 125, g = new THREE.BufferGeometry(), p = [], c = [], s = [], ix = [];
  const w = t => Math.sign(t) * Math.pow(Math.abs(t), 1.75) * R, col = new THREE.Color();
  for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
    const x = w(i / N * 2 - 1), z = w(j / N * 2 - 1) - 3, d = pond(x, z), y = height(x, z);
    p.push(x, y, z);
    const pebble = 1 - smooth(0.5, 1.5, d + noise(x, z) * 0.6), path = (1 - smooth(1.0, 1.7, pathDist(x, z))) * (1 - pebble);
    s.push(pebble, path, smooth(20, 60, Math.hypot(x, z)));
    col.set(d < 0 ? 0x6b6a4c : path > 0.5 ? 0xb9a284 : 0x7f9a4a); c.push(col.r, col.g, col.b);
    if (i < N && j < N) { const a = j * (N + 1) + i; ix.push(a, a + N + 1, a + 1, a + 1, a + N + 1, a + N + 2); }
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  g.setAttribute('splat', new THREE.Float32BufferAttribute(s, 3));
  g.setIndex(ix); g.computeVertexNormals();

  const pbr = patch(new THREE.MeshStandardMaterial({ roughness: 1 }), {
    key: 'terrain', vertPars: 'attribute vec3 splat; varying vec3 vS;', vert: 'vS = splat;',
    fragPars: `varying vec3 vS; uniform sampler2D tG,nG,tP,nP,tQ,nQ;
      vec3 S3(sampler2D a, sampler2D b, sampler2D c, vec2 p){
        vec3 g = mix(texture2D(a,p*.23).rgb, texture2D(a,p*.071).rgb, .5);
        return mix(mix(g, texture2D(c,p*.30).rgb, vS.y), texture2D(b,p*.42).rgb, vS.x); }`,
    frag: f => f.replace('#include <map_fragment>', `
        vec3 alb = S3(tG,tP,tQ,vWp.xz);
        float big = texture2D(nG, vWp.xz*.013).r;
        alb *= mix(1., .7+.6*big, 1.-vS.x);
        alb = mix(alb, vec3(.50,.36,.30)*(.5+big*.7), vS.z*.3*(1.-vS.x));
        alb *= mix(1., .62, smoothstep(.22,.0,vWp.y)*step(-.02,vWp.y));           // orilla mojada
        diffuseColor.rgb *= alb;`)
      .replace('#include <normal_fragment_maps>', `
        vec3 tn = S3(nG,nP,nQ,vWp.xz)*2.-1.;
        normal = normalize(normal + (viewMatrix*vec4(tn.x,0.,tn.y,0.)).xyz*.9);`),
  });
  pbr.userData.uniforms = {
    tG: { value: T.grass.map }, nG: { value: T.grass.normalMap }, tP: { value: T.pebble.map }, nP: { value: T.pebble.normalMap },
    tQ: { value: T.path.map }, nQ: { value: T.path.normalMap },
  };
  const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true }));
  m.userData.dual = [m.material, pbr]; m.receiveShadow = true;
  return m;
}

// 03 · Miles de briznas de pasto instanciadas.
export function buildGrass(count) {
  const g = new THREE.BufferGeometry(), r = rng(5), pos = [], nor = [], ix = [];
  for (let b = 0; b < 5; b++) {
    const a = r() * 6.28, ox = (r() - 0.5) * 0.3, oz = (r() - 0.5) * 0.3, h = 0.22 + r() * 0.26, w = 0.016, cx = Math.cos(a), sz = Math.sin(a), k = pos.length / 3, l = 0.1 + r() * 0.12;
    pos.push(ox - cx * w, 0, oz - sz * w, ox + cx * w, 0, oz + sz * w, ox - cx * w * 0.7 - sz * l * 0.35, h * 0.6, oz - sz * w * 0.7 + cx * l * 0.35, ox + cx * w * 0.7 - sz * l * 0.35, h * 0.6, oz + sz * w * 0.7 + cx * l * 0.35, ox - sz * l, h, oz + cx * l);
    for (let q = 0; q < 5; q++) nor.push(-sz * 0.3, 1, cx * 0.3);
    ix.push(k, k + 1, k + 2, k + 2, k + 1, k + 3, k + 2, k + 3, k + 4);
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(ix);
  const mat = patch(new THREE.MeshStandardMaterial({ roughness: 0.9, side: THREE.DoubleSide }), {
    key: 'grass', trans: 1.1, vertPars: 'varying float vH;',
    vert: `vH = clamp(position.y*2.4,0.,1.); { vec3 q = (instanceMatrix*vec4(0.,0.,0.,1.)).xyz;
      transformed.x += vH*vH*.07*uWind*sin(uTime*1.7+q.x*.7+q.z*.5); }`,
    fragPars: 'varying float vH;', frag: f => f.replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= mix(.28,1.15,vH);'),
  });
  const m = new THREE.InstancedMesh(g, mat, count), o = new THREE.Object3D(), c = new THREE.Color(); let n = 0, tries = 0;
  while (n < count && tries++ < count * 8) {
    const q = Math.sqrt(r()) * 30, a = r() * 6.28, x = q * Math.cos(a) * 1.25 + 2, z = q * Math.sin(a) * 0.8, d = pond(x, z);
    if (d < 0.75 || pathDist(x, z) < 1.4 || (Math.abs(x - TEMPLE.x) < 10 && Math.abs(z - TEMPLE.z) < 9)) continue;
    if (noise(x * 0.5, z * 0.5) < 0.32) continue;
    o.position.set(x, height(x, z) - 0.02, z); o.rotation.y = r() * 6.28; o.scale.setScalar(0.65 + r() * 0.75 + noise(x * 0.3, z * 0.3) * 0.5); o.updateMatrix();
    m.setMatrixAt(n, o.matrix); m.setColorAt(n++, c.setHSL(0.19 + r() * 0.07, 0.42, 0.26 + r() * 0.12));
  }
  m.count = n; m.receiveShadow = true; m.layers.set(1);
  return m;
}

export function buildRocks(T) {
  const g = new THREE.IcosahedronGeometry(1, 4), p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize();
    const k = 0.72 + 0.5 * noise(v.x * 1.6 + 5, v.y * 1.6 + v.z * 1.9 + 9) + 0.12 * noise(v.x * 6, v.z * 6 + v.y * 5);
    v.multiplyScalar(k); v.y *= 0.72; p.setXYZ(i, v.x, v.y, v.z);
  }
  const G = g; G.computeVertexNormals();
  // La icosfera no está indexada: promedia normales por posición para que no se vea facetada.
  const map = new Map(), nn = G.attributes.normal;
  const key = i => `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`;
  for (let i = 0; i < p.count; i++) { const k = key(i), a = map.get(k) || map.set(k, [0, 0, 0]).get(k); a[0] += nn.getX(i); a[1] += nn.getY(i); a[2] += nn.getZ(i); }
  for (let i = 0; i < p.count; i++) { const a = map.get(key(i)), l = Math.hypot(...a) || 1; nn.setXYZ(i, a[0] / l, a[1] / l, a[2] / l); }
  const mat = patch(new THREE.MeshStandardMaterial({ roughness: 0.92 }), {
    key: 'rock', fragPars: 'uniform sampler2D tR, nR;',
    frag: f => f.replace('#include <color_fragment>', `#include <color_fragment>
      { vec3 a = mix(texture2D(tR,vWp.xz*.5).rgb, texture2D(tR,vWp.xy*.5+vWp.z*.2).rgb,.5); diffuseColor.rgb *= .45+a*.9;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.10,.13,.04), smoothstep(.45,.9,(vec4(normalize(vNormal),0.)*viewMatrix).y)*.6*step(0.,vWp.y));
        diffuseColor.rgb *= mix(.55,1.,smoothstep(.02,.16,abs(vWp.y))); }`)
      .replace('#include <normal_fragment_maps>', `{ vec3 t = texture2D(nR,vWp.xz*.7+vWp.y*.5).xyz*2.-1.; normal = normalize(normal+(viewMatrix*vec4(t.x,0.,t.y,0.)).xyz*.55); }`),
  });
  mat.userData.uniforms = { tR: { value: T.bark2.map }, nR: { value: T.bark2.normalMap } };
  const r = rng(31), L = [];
  for (let i = 0; i < 900 && L.length < 135; i++) {
    const x = (r() - 0.5) * 46 + 1, z = (r() - 0.5) * 38 - 1, d = pond(x, z);
    if (Math.abs(d - 0.1) < 0.55 && pathDist(x, z) > 1.7) L.push([x, z, 0.22 + Math.pow(r(), 2.5) * 0.85]);
    else if (d < -1.5 && r() < 0.16) L.push([x, z, 0.12 + r() * 0.34]);
  }
  L.push([15.5, 6, 1.5], [16.6, 5, 1.0], [-6.5, 9.6, 1.25], [-5.2, 10.6, 0.8], [12.4, -2.6, 1.3], [4.5, -4.6, 1.1]);
  const m = new THREE.InstancedMesh(g, mat, L.length), o = new THREE.Object3D(), c = new THREE.Color();
  L.forEach(([x, z, s], i) => {
    o.position.set(x, height(x, z) + s * 0.12, z); o.rotation.set(r() * 0.4, r() * 6.28, r() * 0.4); o.scale.set(s * (0.9 + r() * 0.4), s * (0.7 + r() * 0.4), s); o.updateMatrix();
    m.setMatrixAt(i, o.matrix); m.setColorAt(i, c.setHSL(0.09, 0.05 + r() * 0.05, 0.30 + r() * 0.16));
  });
  m.castShadow = m.receiveShadow = true;
  return m;
}

const SKY = `
  vec3 skyBase(vec3 d, vec3 s){
    float h = max(d.y,0.), m = max(dot(normalize(vec3(d.x,.0,d.z)),normalize(vec3(s.x,0.,s.z))),0.);
    vec3 hor = mix(vec3(.86,.62,.66), vec3(1.10,.68,.46), pow(m,2.));
    vec3 c = mix(hor, vec3(.62,.52,.68), smoothstep(0.,.22,h));
    c = mix(c, vec3(.27,.36,.60), smoothstep(.15,.75,h));
    float g = max(dot(d,s),0.);
    return c + vec3(1.,.62,.32)*(.20*pow(g,8.)+.7*pow(g,90.));
  }`;
export function buildSky() {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, depthTest: false, uniforms: { uS: { value: SUN }, uTime: U.uTime, uPlain: { value: 1 }, uDisk: { value: 1 } },
    vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.); }',
    fragmentShader: `varying vec3 d; uniform vec3 uS; uniform float uTime, uPlain, uDisk; ${SKY}
      float h2(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5); }
      float ns(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+1.),f.x),f.y); }
      float fb(vec2 p){ float a=.5,s=0.; for(int i=0;i<5;i++){ s+=a*ns(p); p=p*2.03+7.; a*=.5; } return s; }
      void main(){ vec3 v = normalize(d); vec3 c = skyBase(v,uS);
        if(uPlain > .5){ gl_FragColor = vec4(.62,.98,1.5,1.); return; }
        if(v.y > .01){ vec2 p = v.xz/(v.y+.18); p += uTime*.003;
          float k = smoothstep(.46,.82,fb(p*vec2(1.1,2.6)+fb(p*1.7)))*smoothstep(.01,.16,v.y);
          float g = pow(max(dot(v,uS),0.),4.);
          c = mix(c, mix(vec3(.95,.66,.68), vec3(1.7,1.12,.74), g), k*.7); }
        c += uDisk*vec3(9.,6.,3.4)*smoothstep(.99925,.9996,dot(v,uS));
        gl_FragColor = vec4(c,1.); }`,
  });
  const m = new THREE.Mesh(new THREE.SphereGeometry(500, 48, 24), mat); m.frustumCulled = false; m.renderOrder = -10;
  return m;
}

// Cordilleras en capas y un volcán nevado, con perspectiva aérea pintada en el color.
export function buildMountains() {
  const G = new THREE.Group(), mat = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false });
  const layer = (R, H, seed, near, far, freq) => {
    const p = [], c = [], ix = [], n = 220, A = new THREE.Color(near), B = new THREE.Color(far), k = new THREE.Color();
    for (let i = 0; i <= n; i++) {
      const a = -Math.PI * 1.25 + (i / n) * Math.PI * 1.5, x = Math.cos(a) * R, z = Math.sin(a) * R;
      const y = H * (0.35 + 0.9 * Math.pow(fbm(i * freq + seed, seed, 5), 1.3) * (0.6 + 0.6 * Math.abs(Math.cos(a))));
      for (const [q, t] of [[-6, 0], [y * 0.5, 0.45], [y, 1]]) { p.push(x, q, z); k.copy(B).lerp(A, t); c.push(k.r, k.g, k.b); }
      if (i < n) { const b = i * 3; ix.push(b, b + 3, b + 1, b + 1, b + 3, b + 4, b + 1, b + 4, b + 2, b + 2, b + 4, b + 5); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(ix);
    const m = new THREE.Mesh(g, mat.clone()); m.material.side = THREE.DoubleSide; return m;
  };
  const N = 120, p = [], c = [], ix = [], k = new THREE.Color(), rock = new THREE.Color(0x4a4a78), snow = new THREE.Color(0xffe6de), haze = new THREE.Color(0xe9b6ae);
  for (let j = 0; j <= 40; j++) for (let i = 0; i <= N; i++) {
    const a = (i / N) * 6.2832, t = j / 40, R = 9 + Math.pow(t, 1.7) * 205, rid = noise(i / N * 26, 3, 26, 9) * 0.6 + noise(i / N * 60, t * 5, 60, 90) * 0.4;
    const y = 138 * Math.pow(1 - t, 1.12) - rid * 5 * t * 2;
    p.push(Math.cos(a) * R - 58, y - 4, Math.sin(a) * R - 400);
    const lit = clamp(0.62 - Math.cos(a + 0.4) * 0.38);
    const sn = smooth(0.46, 0.34, t + (rid - 0.5) * 0.28);
    k.copy(rock).lerp(snow, sn).multiplyScalar(0.55 + lit * 0.62).lerp(haze, 0.05 + 0.6 * smooth(0.15, 0.85, t)); c.push(k.r, k.g, k.b);
    if (i < N && j < 40) { const b = j * (N + 1) + i; ix.push(b, b + 1, b + N + 1, b + 1, b + N + 2, b + N + 1); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(ix);
  const fuji = new THREE.Mesh(g, mat.clone()); fuji.material.side = THREE.DoubleSide;
  G.add(fuji, layer(260, 44, 3, 0xa98fae, 0xe6b4b0, 0.09), layer(200, 34, 17, 0x8d7796, 0xdba6a8, 0.12), layer(155, 24, 41, 0x7a6478, 0xcf979c, 0.15));
  G.children.forEach((m, i) => { m.renderOrder = -9 + i; });
  return G;
}
