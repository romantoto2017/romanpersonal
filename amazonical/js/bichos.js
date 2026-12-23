// Animales: carga del paquete, piel con pelo por capas y movimiento de cada tipo de cuerpo.
import * as THREE from 'three';
import { T, U, clamp, lerp, smooth, vec } from 'selva/core.js';
import { makeMat } from 'selva/materials.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), CAPAS = T.efectos ? 9 : 6;
function piel(tex, dens, rel, cruda = 0) {
  const m = makeMat({
    params: { color: 0xffffff, side: THREE.DoubleSide }, defines: { PB: 3, PF: 5 }, uniforms: { tP: { value: tex }, uDens: { value: dens }, uCapas: { value: CAPAS }, uRel: { value: rel } },
    vPars: 'attribute vec2 aP;uniform float uCapas;varying vec2 vU;varying vec3 vP;\n',
    vPos: 'vU=uv;float kS=float(gl_InstanceID)/uCapas;vP=vec3(aP,kS);if(gl_InstanceID>0){vec3 pe=vec3(0.,-.5,-1.);pe=normalize(pe-normal*dot(pe,normal)+1e-4);transformed+=normal*aP.x*kS*(1.-.25*kS)+pe*aP.x*kS*kS*.85;}',
    fPars: 'uniform sampler2D tP;uniform float uDens,uRel;varying vec2 vU;varying vec3 vP;float hP(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}float nP(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hP(i),hP(i+vec2(1,0)),f.x),mix(hP(i+vec2(0,1)),hP(i+1.),f.x),f.y);}\n',
    fColor: `vec4 tC=texture2D(tP,vU);float bP=dot(tC.rgb,vec3(.4,.5,.1));vec2 dH=vec2(dot(texture2D(tP,vU+dFdx(vU)).rgb,vec3(.4,.5,.1))-bP,dot(texture2D(tP,vU+dFdy(vU)).rgb,vec3(.4,.5,.1))-bP);
      diffuseColor.rgb=mix(vec3(dot(tC.rgb,vec3(.3,.6,.1))),tC.rgb,vP.x>.0016?.70:.92);if(vP.z>0.){if(vP.x<.0016)discard;vec2 c=vU*uDens,i=floor(c),f=fract(c)-.5;float h=hP(i);f+=(vec2(hP(i+7.),hP(i+19.))-.5)*.5;if(h<vP.z||length(f)>.62*(1.-vP.z/max(h,.05)*.75))discard;diffuseColor.rgb*=(.55+.75*vP.z)*(.82+.36*hP(i+3.));}` + (cruda ? `{vec2 c=vU*uDens*.07;float a=nP(c*vec2(1.,6.)+nP(c*.7)*2.),g=smoothstep(.52,.80,nP(c*.45+3.)+.22*(a-.5));diffuseColor.rgb=mix(mix(vec3(.060,.010,.009),vec3(.135,.030,.024),a),vec3(.27,.20,.15),g*.5);}` : ''),
    fNormal: 'normal=normalize(vNormal);{vec3 sX=dFdx(vViewPosition),sY=dFdy(vViewPosition),R1=cross(sY,normal),R2=cross(normal,sX);float dt=dot(sX,R1);vec3 gr=sign(dt)*(dH.x*R1+dH.y*R2);normal=normalize(abs(dt)*normal+gr*uRel*(1.-step(.001,vP.z)));}',
    fRough: cruda ? 'roughnessFactor=.32;' : 'roughnessFactor=mix(.93,.10,vP.y);',
    fAO: 'reflectedLight.indirectSpecular*=.25+.75*vP.y;reflectedLight.directSpecular*=.35+.65*smoothstep(.1,.5,vP.y);', lambert: T.lambert,
  });
  m.customProgramCacheKey = () => 'bicho' + cruda; return m; // todas las especies comparten programa
}
export async function cargarBichos(base = 'modelos/') {
  const b = await (await fetch(base + 'animales.bin')).arrayBuffer(), n = new DataView(b).getUint32(0, true), cab = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), L = new THREE.TextureLoader(), out = {};
  for (const e of cab) {
    const o = 4 + n + e.o, i16 = new Int16Array(b, o, e.v * 12), i8 = new Int8Array(b, o, e.v * 24), u8 = new Uint8Array(b, o, e.v * 24), u16 = new Uint16Array(b, o, e.v * 12), P = new Float32Array(e.v * 3), N = new Int8Array(e.v * 4), uv = new Uint16Array(e.v * 2), aP = new Float32Array(e.v * 2), si = new Uint8Array(e.v * 4), sw = new Uint8Array(e.v * 4);
    for (let k = 0; k < e.v; k++) { for (let j = 0; j < 3; j++) { P[k * 3 + j] = i16[k * 12 + j] / 32767 * e.e + e.c[j]; N[k * 4 + j] = i8[k * 24 + 8 + j]; } aP[k * 2] = u8[k * 24 + 6] / 255 * e.pelo; aP[k * 2 + 1] = u8[k * 24 + 7] / 255; uv[k * 2] = u16[k * 12 + 6]; uv[k * 2 + 1] = u16[k * 12 + 7]; for (let j = 0; j < 4; j++) { si[k * 4 + j] = u8[k * 24 + 16 + j]; sw[k * 4 + j] = u8[k * 24 + 20 + j]; } }
    const I = new Uint16Array(b, o + e.v * 24, e.i), g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2, true)); g.setAttribute('aP', new THREE.BufferAttribute(aP, 2)); g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4, true)); g.setIndex(new THREE.BufferAttribute(I, 1)); g.instanceCount = 1;
    let a3 = 0, a2 = 0; for (let k = 0; k < I.length; k += 3) { const [a, c, d] = [I[k], I[k + 1], I[k + 2]], q = (x, y, z) => P[x * 3 + z] - P[y * 3 + z], ux = q(c, a, 0), uy = q(c, a, 1), uz = q(c, a, 2), wx = q(d, a, 0), wy = q(d, a, 1), wz = q(d, a, 2); a3 += Math.hypot(uy * wz - uz * wy, uz * wx - ux * wz, ux * wy - uy * wx); const s = 1 / 65535; a2 += Math.abs((uv[c * 2] - uv[a * 2]) * (uv[d * 2 + 1] - uv[a * 2 + 1]) - (uv[d * 2] - uv[a * 2]) * (uv[c * 2 + 1] - uv[a * 2 + 1])) * s * s; }
    const alto = P.reduce((m, v, k) => (k % 3 === 1 ? Math.max(m, v) : m), 0);
    // medio ancho del torso: lo que queda de alto acostado de lado
    const X = []; for (let k = 0; k < e.v; k++) { const y = P[k * 3 + 1] / alto, z = Math.abs(P[k * 3 + 2] - e.c[2]); if (y > 0.35 && z < e.e * 0.4) X.push(Math.abs(P[k * 3])); } X.sort((a, b) => a - b);
    const dens = Math.sqrt(a3 / a2) / (e.pelo > 0.02 ? 0.0024 : 0.0016), rel = (e.rel ?? 0.03) * e.e; let tex = null; const pide = () => (tex ??= Object.assign(L.load(`${base}piel/${e.id}.webp`, () => { out[e.id].lista = true; }), { colorSpace: THREE.SRGBColorSpace, flipY: false, anisotropy: 4 }));
    let sana, cruda; out[e.id] = { ...e, g, alto, medio: X[Math.floor(X.length * 0.9)] || e.e * 0.2, get mat() { return (sana ??= piel(pide(), dens, rel)); }, get cruda() { return (cruda ??= piel(pide(), dens, 0, 1)); } };
  }
  return out;
}

/* ---------- Un animal: malla con su propio esqueleto y su manera de moverse ---------- */
const FASE = { tL: 0, dL: 0.25, tR: 0.5, dR: 0.75 }, GALOPE = { dL: 0, dR: 0.13, tL: 0.5, tR: 0.63 }, _m = new THREE.Matrix4(), _x = V(), _z = V(), _q = new THREE.Quaternion(), PI2 = Math.PI * 2, sin = Math.sin, cos = Math.cos;
export class Bicho {
  constructor(esp) {
    this.e = esp; this.h = {}; const B = esp.h.map(([n, p, x, y, z]) => { const b = new THREE.Bone(); b.name = n; b.position.set(x, y, z); if (p >= 0) b.position.sub(V(...esp.h[p].slice(2))); b.p0 = b.position.clone(); b.rotation.order = 'YXZ'; this.h[n] = b; return b; });
    esp.h.forEach(([, p], i) => { if (p >= 0) B[p].add(B[i]); }); const m = this.m = new THREE.SkinnedMesh(esp.g, esp.mat); esp.h.forEach(([, p], i) => { if (p < 0) m.add(B[i]); }); m.updateMatrixWorld(true); m.bind(new THREE.Skeleton(B)); m.frustumCulled = false; m.receiveShadow = true; m.castShadow = false;
    m.onBeforeRender = (r, s, c) => { const e = m.matrixWorld.elements, d = Math.hypot(c.position.x - e[12], c.position.y - e[13], c.position.z - e[14]); esp.g.instanceCount = m.material === esp.mat && esp.pelo > 0.0016 && d < (T.efectos ? 13 : 7) * Math.max(0.6, esp.e) ? CAPAS : 1; };
    this.f = Math.random() * 6.28; this.t = Math.random() * 50; this.vel = 0; this.mira = 0; this.nariz = 0; this.come = 0; this.boca = 0; this.salto = 0; this.muerto = 0; this.lado = Math.random() < 0.5 ? 1 : -1; this.aleteo = 0; this.quieto = 0; this.rastro = [];
  }
  r(n, x, y = 0, z = 0) { const b = this.h[n]; if (b) b.rotation.set(x, y, z); }
  // f: hacia dónde mira; u: hacia dónde queda el lomo
  poner(p, f, u) { const m = this.m; m.position.copy(p); _x.crossVectors(u, f).normalize(); _z.crossVectors(_x, u); m.quaternion.setFromRotationMatrix(_m.makeBasis(_x, u, _z)); if (this.muerto && !this.e.sierpe && !this.e.nada) { const k = smooth(0, 1, this.muerto), a = this.e.tortuga ? 0 : 1.48 * k * this.lado; m.quaternion.multiply(_q.setFromAxisAngle(_z.set(0, 0, 1), a)); m.position.addScaledVector(u, (this.e.vuela ? 0.02 : this.e.medio * 0.92) * k * (this.e.tortuga ? 0 : 1)); } }
  animar(dt) {
    const e = this.e, k = this.muerto; this.t += dt; if (e.sierpe) return this.reptar(dt); if (e.nada) return this.nadar(dt); if (e.mariposa) { const a = k ? 0.1 : this.quieto ? 1.25 + 0.2 * sin(this.t * 1.4) : 0.35 + 0.95 * sin(this.t * 21); this.r('alaL', 0, 0, a); this.r('alaR', 0, 0, -a); return; }
    if (e.arana) return this.arania(dt); if (e.vuela) return this.volar(dt); if (e.salta) return this.saltar(dt); this.cuatro(dt);
  }
  cuatro(dt) {
    const e = this.e, L = e.pata, v = this.vel, rl = Math.sqrt(L), run = smooth(1.7 * rl, 4.2 * rl, v), t = this.t, k = this.muerto, vivo = 1 - k, am = clamp(v / (rl * 0.7)) * vivo; this.f += dt * v / (L * lerp(1.7, 3.6, run)) * PI2; const A = lerp(0.36, 0.72, run) * am, H = this.h;
    for (const n in FASE) {
      const del = n[0] === 'd', s = n[1], sg = s === 'L' ? 1 : -1, ph = this.f - PI2 * (run > 0.5 && !e.trepa ? GALOPE[n] : FASE[n]), ade = -cos(ph) * A, sube = Math.max(0, sin(ph)) * am; let a = -ade, b, c;
      if (e.reptil) { this.r(n[0] + '1' + s, 0, sg * -ade * (del ? 1 : 1.1), sg * sube * 0.45); this.r(n[0] + '2' + s, 0, sg * ade * 0.4, sg * -sube * 0.25); continue; }
      if (del) { b = -sube * (0.5 + 0.5 * run); c = sube * (1.0 + 0.3 * run); } else { b = sube * (0.75 + 0.45 * run); c = -sube * (0.7 + 0.4 * run); }
      a += k * (del ? -0.35 : 0.35); b += k * (del ? 0.45 : -0.3); this.r(n[0] + '1' + s, a, 0, 0); this.r(n[0] + '2' + s, b); this.r(n[0] + '3' + s, c + (del ? 1 : -1) * k * 0.3);
    }
    const g = this.f, gal = run * am, res = 1 + 0.012 * sin(t * (2 + 3 * run)) * vivo; H.raiz.position.y = H.raiz.p0.y + (abs(sin(g)) - 0.5) * L * 0.035 * am + gal * sin(g + 0.6) * L * 0.09; this.r('raiz', gal * 0.13 * sin(g + 2.2), e.reptil ? 0.16 * sin(g) * am : 0, 0.03 * sin(g) * am * (1 - run)); this.r('lomo', gal * 0.16 * sin(g + 0.8), e.reptil ? -0.22 * sin(g) * am : 0, 0); if (H.lomo) H.lomo.scale.set(res, res, 1); if (H.pecho) H.pecho.scale.set(1 / res, 1 / res, 1);
    const ce = 0.85 * this.come, mi = clamp(this.mira, -1.1, 1.1); this.r('cuello', (ce * 0.85 + this.nariz * 0.4 - gal * 0.12 * sin(g + 0.8) + 0.03 * sin(t * 0.9) * (1 - am) + this.boca * -0.10 + k * 0.25), mi * 0.45 + 0.06 * sin(t * 0.43) * (1 - am), 0); this.r('cabeza', ce * 0.35 + this.nariz * 0.6 + 0.05 * sin(g * 2) * am * (1 - run) + (this.come > 0.5 ? 0.05 * sin(t * 9) : 0), mi * 0.55 + 0.10 * sin(t * 0.31 + 2) * (1 - am), 0); this.r('mandibula', this.boca * (e.reptil ? 0.75 : 0.62) + (this.come > 0.5 ? 0.07 + 0.07 * sin(t * 11) : 0) + k * 0.12);
    for (let i = 1; H['cola' + i]; i++) this.r('cola' + i, (e.reptil ? 0 : -0.10 * run) + 0.03 * sin(t * 0.8 + i), (e.reptil ? 0.20 * sin(g - i * 0.75) * am + 0.03 * sin(t * 0.5 - i * 0.6) : 0.10 * sin(t * 1.25 - i * 0.7) * (1 - 0.6 * run)) * vivo, 0);
  }
  saltar(dt) { const s = clamp(this.salto), k = this.muerto, a = sin(s * Math.PI); for (const [q, g] of [['L', 1], ['R', -1]]) { this.r('t1' + q, 1.1 * a, g * -0.5 * a); this.r('t2' + q, -1.5 * a); this.r('t3' + q, 1.4 * a); this.r('d1' + q, -0.7 * a - 0.3 * k); } const p = 1 + 0.05 * sin(this.t * 7) * (1 - k); this.h.cuello.scale.set(p, p, 1); }
  arania(dt) { this.f += dt * this.vel * 26; const am = clamp(this.vel * 5), k = this.muerto; for (let i = 0; i < 4; i++) for (const [s, g] of [['L', 1], ['R', -1]]) { const ph = this.f + (i % 2 ? Math.PI : 0) + (g > 0 ? 0 : Math.PI), up = Math.max(0, sin(ph)) * am; this.r(`p${i}a${s}`, 0, g * cos(ph) * 0.24 * am, g * (up * 0.35 + this.boca * (i === 0 ? 0.9 : 0) + k * 0.5)); this.r(`p${i}b${s}`, 0, 0, g * (-up * 0.2 - k * 1.1)); this.r(`p${i}c${s}`, 0, 0, -g * k * 0.9); } }
  volar(dt) {
    const k = this.muerto, a = this.aleteo, q = 1 - a, H = this.h; this.f += dt * (this.e.e > 0.6 ? 9.5 : 15) * (0.55 + 0.45 * a); const w = sin(this.f) * a * (this.plane ? 0.06 : 1), pl = Math.max(q, k) * (this.muerto ? 0.7 : 1);
    for (const [s, g] of [['L', 1], ['R', -1]]) { this.r('ala1' + s, 0.18 * w, 0, g * (0.52 * w + 0.12 * a - 1.32 * pl)); H['ala1' + s].scale.set(lerp(1, 0.30, pl), 1, lerp(1, 0.9, pl)); this.r('ala2' + s, 0, 0, g * (0.30 * sin(this.f - 0.7) * a * (this.plane ? 0.05 : 1))); this.r('ala3' + s, 0, g * 0.95 * pl, g * (0.36 * sin(this.f - 1.3) * a * (this.plane ? 0.05 : 1) + (this.plane ? 0.12 : 0))); }
    this.f2 = (this.f2 || 0) + dt * this.vel / Math.max(0.05, this.e.pata * 1.5) * PI2; const am = clamp(this.vel * 3) * q; for (const [s, o] of [['L', 0], ['R', Math.PI]]) { const ph = this.f2 + o; this.r('t1' + s, 0.42 * cos(ph) * am + 1.1 * a); this.r('t2' + s, 0.75 * Math.max(0, sin(ph)) * am + 0.25 * a); this.r('t3' + s, -0.35 * Math.max(0, sin(ph)) * am + 0.9 * a); }
    const pas = am * 0.10 * sin(this.f2 * 2), mi = clamp(this.mira, -1.4, 1.4); H.raiz.rotation.x = 0.10 * a + (this.e.vadea ? 0 : 0); this.r('cuello', (this.e.vadea ? 0.9 * a : 0.35 * a) + this.come * 1.25 + pas, mi * 0.3); for (let i = 1; H['cuello' + i]; i++) this.r('cuello' + i, this.e.vadea ? [-1.5, -0.7, 0.2, 1.1][i - 1] * a * 0.6 + this.come * 0.25 : this.come * 0.35, mi * 0.2); this.r('cabeza', -0.4 * a * (this.e.vadea ? 0.3 : 1) - this.come * 0.3 - pas, mi * 0.6 + (q > 0.5 ? 0.25 * Math.sign(sin(this.t * 0.9)) * smooth(0.2, 0.3, abs(sin(this.t * 0.9))) : 0)); this.r('cola', 0.12 * a + 0.05 * sin(this.t * 1.7));
  }
  nadar(dt) {
    const e = this.e, k = this.muerto, v = this.vel, am = (0.35 + 0.65 * clamp(v / 1.5)) * (1 - k); this.f += dt * (2.2 + 5.5 * v / Math.max(0.35, e.e)) * (1 - k); const s = (n) => sin(this.f - n);
    if (e.nada === 'r') { for (const [q, g] of [['L', 1], ['R', -1]]) { this.r('ala1' + q, 0, 0, g * 0.32 * s(0) * am); this.r('ala2' + q, 0, 0, g * 0.45 * s(0.9) * am); } for (let i = 1; i < 5; i++) this.r('cola' + i, 0, 0.10 * s(i * 0.6) * am); }
    else for (let i = 1; this.h['cola' + i]; i++) { const a = [0.14, 0.26, 0.38][i - 1] * s(i * 0.8) * am; e.nada === 'v' ? this.r('cola' + i, a) : this.r('cola' + i, 0, a); } if (e.nada !== 'r') e.nada === 'v' ? this.r('cabeza', -0.05 * s(0) * am) : this.r('cabeza', 0, -0.07 * s(0) * am); this.r('mandibula', this.boca * 0.5);
  }
  // La serpiente sigue su propio rastro: la cabeza ondula y cada vértebra pasa por donde pasó la anterior
  reptar(dt) {
    const e = this.e, R = this.rastro, paso = e.seg / 3, c = this.cab; if (!c) return; if (!R.length) { let a = c.yaw + Math.PI, x = c.x, z = c.z; for (let i = 0; i < e.sierpe * 3 + 6; i++) { R.push([x, z]); a += 0.10 * sin(i * 0.23 + this.f); x += sin(a) * paso; z += cos(a) * paso; } }
    let d = Math.hypot(c.x - R[0][0], c.z - R[0][1]); while (d > paso) { const f = paso / d; R.unshift([R[0][0] + (c.x - R[0][0]) * f, R[0][1] + (c.z - R[0][1]) * f]); R.pop(); d -= paso; }
    const m = this.m, u = d / paso, P = (s) => { const i = s / paso - u; if (i <= 0) return [lerp(R[0][0], c.x, clamp(-i / Math.max(u, 1e-3))), lerp(R[0][1], c.z, clamp(-i / Math.max(u, 1e-3)))]; const a = Math.min(R.length - 2, Math.floor(i)), f = i - a; return [lerp(R[a][0], R[a + 1][0], f), lerp(R[a][1], R[a + 1][1], f)]; }; m.position.set(c.x, 0, c.z); m.quaternion.identity();
    let ax = c.x, az = c.z; for (let i = 0; i < e.sierpe; i++) { const b = this.h['v' + i], [x, z] = P(i * e.seg), [x2, z2] = P((i + 1) * e.seg), y = c.suelo(x, z), y2 = c.suelo(x2, z2); b.position.set(x - c.x, y + e.radio, z - c.z); b.rotation.set(Math.atan2(y2 - y, e.seg), Math.atan2(x - x2, z - z2), this.muerto * Math.PI * 0.9 * smooth(0, 4, i)); ax = x; az = z; }
    const h = this.h.cabeza, al = (c.alza || 0) + 0.006 * sin(this.t * 1.1); h.position.set(0, c.suelo(c.x, c.z) + e.radio + al, 0); h.rotation.set(-this.boca * 0.3 + this.nariz, c.yaw + this.mira, 0); if (al > 0.02) for (let i = 0; i < 4; i++) this.h['v' + i].position.y += al * (1 - i / 4) ** 1.5;
  }
}
const abs = Math.abs;
