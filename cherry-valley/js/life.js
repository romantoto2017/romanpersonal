// 07 · Koi que nadan y 08 · pétalos.
import * as THREE from 'three';
import { rng, noise, patch, lerp, clamp, U } from './util.js';
import { pond, height, pathDist, TEMPLE } from './terrain.js';

function koiGeometry() {
  const p = [], ix = [], fin = [], S = 14, N = 26;
  const wd = t => 0.088 * Math.pow(Math.sin(Math.PI * Math.pow(clamp(t * 0.94 + 0.03), 0.62)), 0.75) * (1 - 0.25 * t) + 0.006;
  for (let j = 0; j <= N; j++) for (let i = 0; i <= S; i++) {
    const t = j / N, a = (i / S) * 6.2832, w = wd(t), h = w * (1.12 + 0.25 * Math.sin(t * 3.1));
    p.push(Math.cos(a) * w, Math.sin(a) * h, 0.5 - t * 0.84); fin.push(0);
    if (j < N && i < S) { const k = j * (S + 1) + i; ix.push(k, k + 1, k + S + 1, k + 1, k + S + 2, k + S + 1); }
  }
  const sheet = (f, nu, nv) => { const s = p.length / 3; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { p.push(...f(i / nu, j / nv)); fin.push(0.25 + 0.75 * j / nv); if (i < nu && j < nv) { const k = s + j * (nu + 1) + i; ix.push(k, k + 1, k + nu + 1, k + 1, k + nu + 2, k + nu + 1); } } };
  // Cola en V, abierta también en horizontal para que se lea desde arriba.
  for (const s of [-1, 1]) sheet((u, v) => [s * (0.012 + v * (0.05 + 0.09 * u)), (u - 0.35) * 0.10 * (1 - v * 0.5) + 0.02, -0.31 - v * (0.13 + 0.16 * u)], 5, 6);
  for (const s of [-1, 1]) sheet((u, v) => [s * (0.062 + v * 0.15), -0.03 - v * 0.03, 0.27 - u * 0.075 - v * (0.03 + 0.11 * u)], 4, 4);
  for (const s of [-1, 1]) sheet((u, v) => [s * (0.05 + v * 0.07), -0.045 - v * 0.02, -0.03 - u * 0.05 - v * 0.06], 3, 3);
  sheet((u, v) => [0, 0.075 + v * 0.055 * Math.sin(0.5 + u * 2.4) - u * 0.02, 0.17 - u * 0.28 - v * 0.05], 8, 3);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('fin', new THREE.Float32BufferAttribute(fin, 1)); g.setIndex(ix); g.computeVertexNormals(); return g;
}

export function buildKoi(count) {
  const r = rng(8), g = koiGeometry(), iK = new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4); g.setAttribute('iK', iK);
  const mat = patch(new THREE.MeshStandardMaterial({ roughness: 0.32, side: THREE.DoubleSide }), {
    key: 'koi', vertPars: 'attribute vec4 iK; attribute float fin; varying vec3 vL; varying vec2 vK; varying float vF;',
    vert: `vL = position; vK = vec2(iK.y, iK.w); vF = fin; { float t = .5-position.z;                 // onda que crece hacia la cola
        float s = (.012+.105*t*t)*(.55+iK.w); transformed.x += s*sin(iK.x-t*5.2) + iK.z*t*t*.55;
        transformed.x += fin*sign(position.x)*step(.05,abs(position.x))*step(-.2,position.z)*.02*sin(iK.x*.6);
        transformed.y += fin*step(.05,abs(position.x))*step(-.2,position.z)*.035*sin(iK.x*.6+1.); }`,
    fragPars: `varying vec3 vL; varying vec2 vK; varying float vF; float kh(vec3 p){return fract(sin(dot(p,vec3(12.98,78.23,37.7)))*43758.5);}
      float kn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(kh(i),kh(i+vec3(1,0,0)),f.x),mix(kh(i+vec3(0,1,0)),kh(i+vec3(1,1,0)),f.x),f.y),mix(mix(kh(i+vec3(0,0,1)),kh(i+vec3(1,0,1)),f.x),mix(kh(i+vec3(0,1,1)),kh(i+1.),f.x),f.y),f.z);}`,
    frag: f => f.replace('#include <color_fragment>', `
      { float s = vK.x, kind = fract(s*7.31); vec3 q = vL*vec3(7.,5.,6.5)+s*57.;
        float a = kn(q)+.25*kn(q*2.3), b = kn(q*1.5+20.); float top = smoothstep(-.05,.02,vL.y);
        vec3 w = vec3(.93,.88,.82), red = mix(vec3(.86,.13,.02), vec3(.95,.30,.03), fract(s*3.7)), c = w;
        if(kind < .5) c = mix(w, red, smoothstep(.55,.60,a)*top);
        else if(kind < .72){ c = mix(w, red, smoothstep(.55,.60,a)*top); c = mix(c, vec3(.02,.02,.025), smoothstep(.66,.70,b)*top); }
        else if(kind < .88) c = mix(vec3(.95,.42,.03), vec3(1.,.62,.12), a);
        else c = mix(vec3(.03,.03,.035), red, smoothstep(.62,.67,a));
        vec2 sc = vec2(vL.z*46., atan(vL.y,vL.x)*7.); sc.x += .5*mod(floor(sc.y),2.); vec2 fq = fract(sc)-.5;
        c *= vF > .01 ? 1. : .86+.2*smoothstep(.5,.15,length(fq));
        c = mix(c, mix(c,w,.55), vF);
        float eye = length(vec3(abs(vL.x)-.052, vL.y-.022, vL.z-.415)); c = mix(vec3(.01), c, smoothstep(.012,.016,eye));
        diffuseColor.rgb = c; }`),
  });
  const m = new THREE.InstancedMesh(g, mat, count); m.frustumCulled = false; m.receiveShadow = true; m.layers.set(1);
  // Paso 00: elipsoides naranjas asomando.
  const simple = new THREE.InstancedMesh(new THREE.SphereGeometry(0.5, 10, 7).scale(0.24, 0.2, 1), new THREE.MeshLambertMaterial({ color: 0xf47a2a }), count);
  const F = [], o = new THREE.Object3D(), food = { x: 0, z: 0, t: -99 };
  while (F.length < count) { const x = (r() - 0.5) * 30 + 3, z = (r() - 0.5) * 17 + 5; if (pond(x, z) > -2) continue; const big = 1.15 + r() * 0.8; F.push({ x, z, y: -0.26 - r() * 0.3, a: r() * 6.28, v: 0.4, s: big, ph: r() * 6, w: 0, seed: r(), cruise: 0.28 + r() * 0.3 }); }
  const write = () => {
    F.forEach((f, i) => {
      o.position.set(f.x, Math.max(f.y, height(f.x, f.z) + 0.2), f.z); o.rotation.set(0, f.a, -f.w * 0.25); o.scale.setScalar(f.s); o.updateMatrix(); m.setMatrixAt(i, o.matrix);
      iK.setXYZW(i, f.ph, f.seed, clamp(-f.w * 0.55, -0.8, 0.8), clamp(f.v, 0, 1.4)); o.position.y = 0.02; o.rotation.z = 0; o.updateMatrix(); simple.setMatrixAt(i, o.matrix);
    });
    m.instanceMatrix.needsUpdate = simple.instanceMatrix.needsUpdate = true; iK.needsUpdate = true;
  };
  write();
  return {
    m, simple, F, feed: (x, z, t) => Object.assign(food, { x, z, t }),
    step(dt, t) {
      for (const f of F) {
        let turn = (noise(t * 0.32 + f.seed * 99, f.seed * 50) - 0.5) * 1.5, want = f.cruise * (0.7 + noise(t * 0.22, f.seed * 80) * 0.8);
        const steer = (dx, dz, k) => { let d = Math.atan2(dx, dz) - f.a; d = Math.atan2(Math.sin(d), Math.cos(d)); turn += clamp(d, -1.4, 1.4) * k; };
        const hx = Math.sin(f.a), hz = Math.cos(f.a), ax = f.x + hx * 1.5, az = f.z + hz * 1.5, d = pond(ax, az);
        const hungry = t - food.t < 9 && Math.hypot(food.x - f.x, food.z - f.z) < 13;
        if (hungry) { const dx = food.x - f.x, dz = food.z - f.z, l = Math.hypot(dx, dz); if (l > 0.7) { steer(dx, dz, 2.4); want = 1.25; } else want = 0.3; }
        if (d > -1.5) { const e = 0.5, gx = pond(ax + e, az) - pond(ax - e, az), gz = pond(ax, az + e) - pond(ax, az - e); steer(-gx, -gz, 2.2 * clamp((d + 1.5) / 1.2, 0, 1.6)); }
        for (const g2 of F) if (g2 !== f) { const dx = f.x - g2.x, dz = f.z - g2.z, l = Math.hypot(dx, dz); if (l < 1.5) steer(dx, dz, (1.5 - l) * 1.6); }
        f.w += (clamp(turn, -1.9, 1.9) - f.w) * Math.min(1, dt * 2.6); f.v += (want - f.v) * Math.min(1, dt * 1.6);
        f.a += f.w * dt; f.x += Math.sin(f.a) * f.v * dt; f.z += Math.cos(f.a) * f.v * dt; f.ph += dt * (2.2 + f.v * 8.5);
      }
      write();
    },
  };
}

const petalGeo = () => { const g = new THREE.PlaneGeometry(1, 1.25, 2, 3), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), k = 1 - 0.55 * Math.pow(Math.abs(y + 0.1) / 0.72, 2); p.setX(i, x * k); p.setZ(i, x * x * 0.7 + y * y * 0.25); } g.computeVertexNormals(); return g; };
export function buildPetals(count) {
  const r = rng(13), G = new THREE.Group(), base = petalGeo(), g = new THREE.InstancedBufferGeometry(); g.index = base.index; for (const k in base.attributes) g.setAttribute(k, base.attributes[k]);
  const s = new Float32Array(count * 4); for (let i = 0; i < s.length; i++) s[i] = r(); g.setAttribute('iS', new THREE.InstancedBufferAttribute(s, 4)); g.instanceCount = count;
  const mat = patch(new THREE.MeshStandardMaterial({ color: 0xffc6d4, roughness: 0.7, side: THREE.DoubleSide }), {
    key: 'fall', trans: 2.6, vertPars: 'attribute vec4 iS;', vert: `
      { float t = uTime*uWind, sp = .45+.5*iS.w; vec3 B = vec3(58.,11.5,46.);
        vec3 c = iS.xyz*B + vec3(t*.75, -t*sp, t*.28);
        c.x += sin(t*.9+iS.w*40.)*.7; c.z += cos(t*.7+iS.x*40.)*.6;
        c = mod(c,B) - vec3(B.x*.5-1., .0, B.z*.5+1.);
        float a = t*(1.2+iS.y*2.)+iS.x*60., b = t*(.8+iS.z*1.6)+iS.y*60.;
        vec3 q = transformed*(.055+.045*iS.z)*step(.03,c.y)*smoothstep(1.5,5.,distance(c,cameraPosition));
        q.yz = mat2(cos(a),sin(a),-sin(a),cos(a))*q.yz; q.xz = mat2(cos(b),sin(b),-sin(b),cos(b))*q.xz;
        transformed = q+c; }` });
  const fall = new THREE.Mesh(g, mat); fall.frustumCulled = false; G.add(fall);
  const pm = patch(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.75, side: THREE.DoubleSide }), { key: 'lay', trans: 0.8 });
  const lay = (n, test, y) => {
    const m = new THREE.InstancedMesh(base, pm, n), o = new THREE.Object3D(), c = new THREE.Color(); let k = 0;
    for (let i = 0; i < n * 40 && k < n; i++) { const x = (r() - 0.5) * 50, z = (r() - 0.5) * 42 - 1; if (!test(x, z)) continue; o.position.set(x, y(x, z), z); o.rotation.set(-1.57 + (r() - 0.5) * 0.3, 0, r() * 6.28); o.scale.setScalar(0.055 + r() * 0.05); o.updateMatrix(); m.setMatrixAt(k, o.matrix); m.setColorAt(k++, c.setHSL(0.955 + r() * 0.03, 0.75, 0.78 + r() * 0.13)); }
    m.count = k; m.receiveShadow = true; m.layers.set(1); G.add(m); return m;
  };
  lay(Math.round(count * 0.9), (x, z) => { const d = pond(x, z); return d < -0.1 && noise(x * 0.45, z * 0.45 + 7) + 0.42 * Math.exp(d * 0.7) > 0.66 + r() * 0.2; }, () => 0.012);
  lay(Math.round(count * 2.4), (x, z) => pond(x, z) > 0.4 && !(Math.abs(x - TEMPLE.x) < 9 && Math.abs(z - TEMPLE.z) < 8) && noise(x * 0.3, z * 0.3) > 0.35, (x, z) => height(x, z) + 0.025);
  return G;
}
