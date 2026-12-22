// La cola del avión en la selva: armado, choques, los que no sobrevivieron y lo que se puede juntar.
import * as THREE from 'three';
import { U, clamp, lerp, smooth, rng, vec } from 'selva/core.js';
import { AVION } from 'selva/terrain.js';
import { sentar } from './gente.js';

export const PASO = 0.84, PISO = -0.62, FILAS = 8, CORTE = -7.6; // la trompa mira a -z; el tabique del fondo está en z = 0
const ORIGEN = 0.6, RADIO = 0.28, M4 = () => new THREE.Matrix4(), Q = () => new THREE.Quaternion();

/* Luz dentro del fuselaje: se resuelve por fórmula, porque desde adentro el cielo solo se ve por las ventanillas y por el corte.
   modo 0: cabina entera en vuelo. modo 1: la cola en el suelo, atenúa la luz del mundo. */
export function enCabina(mat, uCab, modo, extra = {}) {
  const antes = mat.onBeforeCompile, m = mat.clone(); m.side = THREE.DoubleSide; m.fog = modo === 1; m.onBeforeCompile = (s) => {
    antes?.(s); Object.assign(s.uniforms, { uCab }, extra); s.vertexShader = s.vertexShader.replace('void main() {', 'varying vec3 vCp;uniform mat4 uCab;\nvoid main() {').replace('#include <project_vertex>', '#include <project_vertex>\n{vec4 cq=vec4(transformed,1.);\n#ifdef USE_INSTANCING\ncq=instanceMatrix*cq;\n#endif\nvCp=(uCab*modelMatrix*cq).xyz;}');
    s.fragmentShader = s.fragmentShader.replace('void main() {', `varying vec3 vCp;uniform mat4 uCab;${modo ? '' : 'uniform vec3 uDia,uSolC;uniform float uLuces,uRojo;uniform vec3 uSolD;'}
      float franja(vec3 p,vec3 n,vec3 s){vec2 d=s.xy-p.xy;float r=max(length(d),.12);return max(dot(n.xy,d/r)*.85+.15,0.)/(r+.18);}
      void main() {`).replace('#include <lights_fragment_end>', modo ? `
      {vec3 cn=mat3(uCab)*inverseTransformDirection(normal,viewMatrix);float r=length(vCp.xy),den=smoothstep(1.6,1.53,r)*smoothstep(2.1,1.9,vCp.z);if(!gl_FrontFacing&&(r>1.4&&vCp.z<2.2||vCp.z>2.))den=1.;
      float d=max(vCp.z+7.5,0.),k=1.-d/sqrt(d*d+2.4);float f=k*(1.25+1.6*max(-cn.z,0.))+.36*(1.-smoothstep(-.4,-.7,vCp.y)*.4)+.24*(franja(vCp,cn,vec3(-1.5,.33,0.))+franja(vCp,cn,vec3(1.5,.33,0.)))*smoothstep(1.,-.6,vCp.z);
      reflectedLight.directDiffuse*=mix(1.,smoothstep(-5.6,-7.4,vCp.z),den);reflectedLight.directSpecular*=1.-den;irradiance*=mix(1.,f,den);iblIrradiance*=mix(vec3(1.),vec3(.92,1.02,.86)*f,den);
      #if defined( RE_IndirectSpecular )
      radiance*=mix(1.,f*1.1,den);
      #endif
      }
      #include <lights_fragment_end>` : `
      {vec3 cn=mat3(uCab)*inverseTransformDirection(normal,viewMatrix);float baja=smoothstep(-.62,.15,vCp.y),per=.80+.20*cos((vCp.z/.84+.5)*6.2832);
      vec3 E=uDia*per*(franja(vCp,cn,vec3(-1.5,.33,0.))+franja(vCp,cn,vec3(1.5,.33,0.)))*.55*mix(.22,1.,baja);
      E+=mix(vec3(1.,.80,.55),vec3(1.,.05,.03),uRojo)*uLuces*(franja(vCp,cn,vec3(-.39,1.33,0.))+franja(vCp,cn,vec3(.39,1.33,0.)))*.62*mix(.30,1.,baja);E+=uDia*.10+.05*uLuces;
      vec3 sd=uSolD;float t=(sign(sd.x)*1.5-vCp.x)/sd.x;vec3 h=vCp+sd*t;vec2 w=vec2(mod(h.z,.84)-.42,h.y-.335)/vec2(.135,.19);float v=smoothstep(1.12,.86,pow(pow(abs(w.x),3.)+pow(abs(w.y),3.),.3333));E+=uSolC*v*max(dot(cn,sd),0.)*step(.02,t);
      iblIrradiance=vec3(0.);irradiance=E;
      #if defined( RE_IndirectSpecular )
      radiance*=.10+.28*clamp(E,0.,1.4);
      #endif
      }
      #include <lights_fragment_end>`);
  };
  m.customProgramCacheKey = () => (mat.customProgramCacheKey?.() ?? '') + 'cab' + modo; return m;
}
export const instancias = (base, L, mat) => { const src = base.isMesh ? base : base.getObjectByProperty('isMesh', true), i = new THREE.InstancedMesh(src.geometry, mat, L.length); L.forEach((m, k) => i.setMatrixAt(k, m)); i.castShadow = i.receiveShadow = true; i.computeBoundingSphere(); return i; };
export const mat4 = (x, y, z, rx = 0, ry = 0, rz = 0, s = 1) => M4().compose(vec(x, y, z), Q().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), vec(s, s, s));
export const BISAGRA = [-0.58, 1.255];

export class Avion {
  constructor(mod, gente, w) {
    const g = this.g = new THREE.Group(), c = Math.cos(AVION.rot), s = Math.sin(AVION.rot); g.position.set(AVION.x + s * ORIGEN, AVION.y + 0.97, AVION.z + c * ORIGEN); g.rotation.set(-0.028, AVION.rot, 0.075, 'YXZ'); g.updateMatrixWorld(true); this.inv = g.matrixWorld.clone().invert(); this.cab = { value: this.inv }; this.w = w; w.scene.add(g); w.solido.avion = this; this.v = vec(0, 0, 0); this.mats = new Map();
    const O = mod.objetos, mesh = (n) => O[n].isMesh ? O[n] : O[n].getObjectByProperty('isMesh', true), mt = this.mt = (m) => { if (!this.mats.has(m)) this.mats.set(m, enCabina(m, this.cab, 1)); return this.mats.get(m); }, poner = (n, L) => { const i = instancias(mesh(n), L, mt(mesh(n).material)); g.add(i); return i; }, r = rng(31);
    const cola = new THREE.Mesh(mesh('cola').geometry, mt(mesh('cola').material)); cola.castShadow = cola.receiveShadow = true; g.add(cola); const zf = (i) => -(i + 0.5) * PASO, todas = Array.from({ length: 10 }, (_, i) => i - 2);
    poner('pared', todas.filter((i) => i !== 7).map((i) => mat4(0, 0, zf(i)))); poner('piso', todas.map((i) => mat4(0, 0, zf(i)))); poner('techo', todas.filter((i) => i !== 7).map((i) => mat4(0, i === 6 ? -0.10 : 0, zf(i), i === 6 ? -0.05 : 0, 0, i === 6 ? 0.07 : 0)));
    { const L = []; for (const i of todas) for (const s of [-1, 1]) { if (i === 7 || (i === 6 && s > 0)) continue; const ab = i >= 0 && r() < 0.45 ? 0.6 + r() * 1.1 : 0; L.push(mat4(BISAGRA[0], BISAGRA[1], 0, 0, 0, -ab)); if (s > 0) L[L.length - 1].premultiply(M4().makeRotationY(Math.PI)); L[L.length - 1].premultiply(M4().makeTranslation(0, 0, zf(i))); } poner('tapa', L); }
    // asientos: fila, lado, y cuánto los corrió el golpe
    this.sin = new Set(['6R', '0L', '0R']); const A = []; for (let i = 1; i < FILAS - 1; i++) for (const s of ['L', 'R']) { if (this.sin.has(i + s)) continue; const f = i > 4 ? 1 : 0.25; A.push(mat4((s === 'L' ? -1 : 1) * 0.835, PISO, zf(i) + 0.16, (r() - 0.6) * 0.10 * f, (r() - 0.5) * 0.10 * f, (r() - 0.5) * 0.06 * f)); }
    const suelo = (x, z) => w.solido.terreno(x, z), L2W = (x, z) => { const q = vec(x, -0.97, z).applyMatrix4(g.matrixWorld); return [q.x, suelo(q.x, q.z), q.z]; }, afuera = (x, z, dy, rx, ry, rz) => { const [X, Y, Z] = L2W(x, z); return mat4(X, Y + dy, Z, rx, AVION.rot + ry, rz).premultiply(this.inv); };
    const tirado = afuera(1.9, -10.6, 0.10, -1.42, 0.7, 0.12); A.push(tirado); poner('asiento', A); poner('mamparo', [mat4(0, 0, 0), mat4(0, 0, 1.72)]); poner('carrito', [mat4(-0.74, PISO, 1.02, 0, 1.45, 0)]);
    poner('mascara', Array.from({ length: 12 }, (_, i) => mat4((i % 2 ? 1 : -1) * (0.72 + 0.12 * r()), 0.12 + 0.16 * r(), zf(Math.floor(i / 2) + 1) + (r() - 0.5) * 0.3, (r() - 0.5) * 0.5, r() * 6, 0.12)));
    { const L = [[0.95, PISO + 0.13, zf(6), 1.57, 0.4, 0], [-0.62, PISO + 0.12, -0.62, 1.57, 1.9, 0]].map((a) => mat4(...a)); for (const [x, z, ry] of [[-1.6, -9.4, 0.7], [2.9, -12.3, 2.1], [0.3, -13.6, 4]]) L.push(afuera(x, z, 0.12, 1.5, ry, 0.1)); const v = poner('valija', L); [0x3a4a5c, 0x8a2f22, 0x2f2f33, 0xb8a27a, 0x3f5a48].forEach((c, i) => v.setColorAt(i, new THREE.Color(c))); }
    const medio = (n, L) => { const a = mesh(n), g2 = a.geometry.clone(), P = g2.attributes.position, I = g2.index.array, o = []; for (let k = 0; k < I.length; k += 3) if (P.getX(I[k]) > 0.02 && P.getX(I[k + 1]) > 0.02 && P.getX(I[k + 2]) > 0.02) o.push(I[k], I[k + 1], I[k + 2]); g2.setIndex(o); const b = new THREE.Box3(), q = vec(0, 0, 0); for (const k of o) b.expandByPoint(q.fromBufferAttribute(P, k)); b.getCenter(q); g2.translate(-q.x, -q.y, -q.z); g.add(instancias({ isMesh: true, geometry: g2 }, L, mt(a.material))); };
    medio('pared', [afuera(-3.4, -11.2, 0.14, 0, 0.5, 1.42), afuera(3.9, -9.4, 0.13, 0.08, 2.0, -1.62), afuera(-1.2, -16.5, 0.16, 0.1, 3.4, 1.5)]); medio('techo', [afuera(-0.6, -15.0, 0.22, 0.05, 1.1, 2.9), afuera(4.6, -13.0, 0.2, 0.02, 4.1, 3.3)]); poner('tapa', [afuera(1.0, -9.0, 0.05, 0, 0.4, 1.3), afuera(-2.4, -13.0, 0.05, 0, 2.4, 1.4)]);
    this.muertos(gente, mesh, tirado, zf); this.humo(); this.piezas = { mesh, zf, afuera };
  }
  muertos(P, mesh, tirado, zf) {
    const clavar = (n, m) => { const f = new THREE.Mesh(mesh(n).geometry, this.mt(mesh(n).material)); f.castShadow = f.receiveShadow = true; f.matrixAutoUpdate = false; f.matrix.copy(m); this.g.add(f); return f; };
    const poner = (id, m) => { const o = P[id].hornear(true, (k) => this.mt(k)); o.matrixAutoUpdate = false; o.matrix.copy(m); this.g.add(o); return o; }, asi = (id, i, x, dz = 0, ry = 0, rz = 0) => mat4(x, PISO + 0.52 - P[id].cadera, zf(i) + 0.10 + dz, 0, Math.PI + ry, rz);
    // el del traje: clavado al asiento por un larguero
    sentar(P.viejo, { neck01: [26, 14, 10], head: [16, 10, 6], spine03: [4, 0, 0] }, { upperarm01L: [0.35, -1, 0.05], lowerarm01L: [0.25, -0.75, 0.7], wristL: [0.1, -1, 0.35], lowerarm01R: [0.45, 0.12, 1], wristR: [0.75, 0.3, 0.6] });
    { const m = asi('viejo', 4, -0.60), c = P.viejo.pecho(-0.03, -0.13), f = vec(-0.62, 0.02, 1).normalize(), z = f.clone().negate(), x = vec(0, 1, 0).cross(z).normalize(); poner('viejo', m); clavar('fierro', M4().makeBasis(x, z.clone().cross(x), z).scale(vec(0.85, 0.85, 0.72)).setPosition(c.p).premultiply(m)); }
    sentar(P.asiatica, { neck01: [10, 0, 24], head: [4, -12, 18], spine03: [2, 0, 10] }, { upperarm01R: [-0.5, -1, 0.1], lowerarm01R: [-0.35, -0.9, 0.35], wristR: [-0.1, -1, 0.1] }); poner('asiatica', asi('asiatica', 3, 1.05));
    sentar(P.moreno, { spine03: [34, 0, -6], spine01: [22, 0, 0], neck01: [24, 0, 8], head: [16, 0, 0] }, { upperarm01L: [0.25, -0.9, 0.45], lowerarm01L: [0.05, -1, 0.15], wristL: [0, -1, 0.1], upperarm01R: [-0.25, -0.9, 0.35], lowerarm01R: [0, -1, 0.2], wristR: [0, -1, 0.1] }); poner('moreno', asi('moreno', 5, -0.62));
    sentar(P.moreno, { neck01: [22, -30, -10], head: [10, -10, -12], spine03: [6, 0, -12] }); poner('moreno', asi('moreno', 2, 1.05));
    sentar(P.rubia, { neck01: [-14, 26, 4], head: [-8, 14, 0] }, { upperarm01L: [1, 0.1, 0.5], lowerarm01L: [0.6, 0.5, 0.8], wristL: [0.4, 0.5, 0.9], upperarm01R: [-1, 0, 0.4], lowerarm01R: [-0.7, 0.55, 0.5], wristR: [-0.4, 0.8, 0.5] }); poner('rubia', mat4(0.235, 0.52 - P.rubia.cadera, -0.10, 0, Math.PI, 0).premultiply(tirado));
    // la azafata, contra el asiento del borde, con el hacha clavada
    const z = P.azafata; z.posar({ root: [-46, 0, 0], spine03: [14, 0, 5], spine01: [12, 0, 0], neck01: [26, 18, 12], head: [14, 14, 8] }); z.apuntar({ upperleg01L: [0.32, -0.02, 1], lowerleg01L: [0.22, -0.16, 1], upperleg01R: [-0.22, 0.42, 1], lowerleg01R: [-0.18, -1, 0.35], upperarm01L: [0.62, -1, -0.10], lowerarm01L: [0.55, -0.75, 0.55], wristL: [0.4, -0.35, 1], upperarm01R: [-0.42, -1, 0.10], lowerarm01R: [0.55, -0.30, 0.85], wristR: [0.9, 0.05, 0.45] }); for (const s of 'LR') z.dedos(s, 0.4);
    { const m = mat4(0.70, PISO - z.cadera + 0.11, zf(6) + 0.22, 0, Math.PI, 0), c = z.pecho(0.03, 0.115); this.az = poner('azafata', m); const X = c.d.clone().negate(), h = vec(-0.72, 0.62, 0.5); h.addScaledVector(X, -h.dot(X)).normalize(); const Y = h.clone().negate(); this.hacha = clavar('hacha', M4().makeBasis(X, Y, X.clone().cross(Y)).setPosition(c.p.addScaledVector(X, -0.055)).premultiply(m)); this.hachaP = vec(0, -0.2, 0).applyMatrix4(this.hacha.matrix).applyMatrix4(this.g.matrixWorld); }
    { const p = new THREE.Mesh(new THREE.BoxGeometry(0.76, 1.95, 0.03), this.mt(new THREE.MeshLambertMaterial({ color: 0x8f8a80 }))); p.position.set(0, PISO + 0.97, 1.74); p.receiveShadow = true; this.g.add(p); } // puerta del baño
  }
  humo() { // hilo de humo del corte durante el primer día
    const n = 14, geo = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(1, 1)); geo.instanceCount = n; geo.setAttribute('aI', new THREE.InstancedBufferAttribute(new Float32Array(n).map((_, i) => i / n), 1));
    this.hm = new THREE.Mesh(geo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...U, uP: { value: vec(0.4, 1.2, CORTE + 0.4).applyMatrix4(this.g.matrixWorld) }, uK: { value: 1 } }, vertexShader: 'attribute float aI;uniform float uTime;uniform vec3 uP;varying vec2 v;varying float a,s;void main(){v=uv;float t=fract(aI+uTime*.045);s=aI*37.;a=smoothstep(0.,.12,t)*pow(1.-t,1.4);vec3 p=uP+vec3(sin(aI*40.)*.3+t*t*3.2,t*9.,cos(aI*23.)*.3+t*1.1);float r=.5+3.4*t;vec4 m=viewMatrix*vec4(p,1.);m.xy+=(uv-.5)*r*2.;gl_Position=projectionMatrix*m;}',
      fragmentShader: 'uniform vec3 uLuz;uniform float uTime,uK;varying vec2 v;varying float a,s;float h(vec2 p){return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}void main(){vec2 q=v-.5;float d=n(v*3.+s+uTime*.1)*.6+n(v*7.+s*2.)*.4;float k=smoothstep(.5,.1,length(q)+(.5-d)*.35);gl_FragColor=vec4(vec3(.10,.105,.10)*uLuz*2.2,k*a*.30*uK);}' }));
    this.hm.frustumCulled = false; this.hm.renderOrder = 3; this.w.scene.add(this.hm);
  }
  tick(p, tiempo) { const d = Math.hypot(p.x - AVION.x, p.z - AVION.z); this.d = d; this.g.visible = d < 125; const k = this.hm.material.uniforms.uK.value = smooth(1500, 500, tiempo); this.hm.visible = d < 150 && k > 0.01; }

  /* ---------- Choques ---------- */
  loc(x, y, z) { return this.v.set(x, y, z).applyMatrix4(this.inv); }
  suelo(x, z, y, h) { if (Math.abs(x - this.g.position.x) > 13 || Math.abs(z - this.g.position.z) > 13) return h; const l = this.loc(x, this.g.position.y + PISO, z); if (Math.abs(l.x) > 1.42 || l.z < CORTE + 0.15 || l.z > 1.75) return h; const k = this.v.set(l.x, PISO, l.z).applyMatrix4(this.g.matrixWorld).y; return k <= y && k > h ? k : h; }
  dentro(p) { const l = this.loc(p.x, p.y, p.z); return Math.abs(l.x) < 1.42 && l.z > CORTE && l.z < 1.75 && l.y > PISO - 0.5 && l.y < 1.2; }
  choque(p, alto) {
    if (Math.abs(p.x - this.g.position.x) > 14 || Math.abs(p.z - this.g.position.z) > 14) return; const l = this.loc(p.x, p.y, p.z), y = l.y; let x = l.x, z = l.z; const s = Math.sign(x) || 1; if (z < CORTE - 0.1 || z > 9.6) return;
    if (z < 1.8 && Math.abs(x) < 1.36) {
      const fila = Math.floor(-z / PASO), asi = z < -PASO * 0.75 && z > CORTE + 1.0 && !this.sin.has(fila + (x < 0 ? 'L' : 'R')); let m = asi ? 0.24 : 1.02; if (z > -0.32 && z < 0.32) m = 0.13; if (z > 0.32) m = x < 0 && z > 0.62 ? 0.22 : 0.95; x = clamp(x, -m, m); z = Math.min(z, 1.36);
    } else { const t = clamp(z / 9.4), r = z < 0 ? 1.62 : 1.62 * (1 - t ** 1.7) ** 0.85 * 0.93 + 0.11, bajo = 0.78 * t ** 1.5 - r; if (Math.abs(x) < r + RADIO && y + alto > bajo + 0.25) x = s * (r + RADIO); }
    if (x !== l.x || z !== l.z) { const q = this.v.set(x, y, z).applyMatrix4(this.g.matrixWorld); p.x = q.x; p.z = q.z; }
  }
  // punto del avión (coordenadas propias) en el mundo
  mundo(x, y, z) { return vec(x, y, z).applyMatrix4(this.g.matrixWorld); }
}
