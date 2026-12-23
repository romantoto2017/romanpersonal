// La cinemática: vos y tu hijo en el avión, la alarma, la caída, y el despertar entre los restos.
import * as THREE from 'three';
import { clone as clonar } from 'three/addons/utils/SkeletonUtils.js';
import { U, clamp, lerp, smooth, rng, vec } from 'selva/core.js';
import { Persona, sentar, conSangre } from './gente.js';
import { enCabina, instancias, mat4, BISAGRA, PASO, PISO } from './avion.js';

const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches, $ = (id) => document.getElementById(id), VOS = { x: -0.60, f: 5 }, NENE = -1.05, FILAS = 13, zf = (i) => (i - VOS.f) * PASO; // la trompa mira a -z
const CIELO = /* glsl */`varying vec3 vD;uniform float uT,uCae;uniform vec3 uS;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
float fb(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*n(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return s;}
void main(){vec3 d=normalize(vD);float s=max(dot(d,uS),0.);vec3 az=mix(vec3(.62,.80,.98),vec3(.10,.26,.62),smoothstep(0.,.55,d.y))*1.5+vec3(1.,.85,.6)*(pow(s,900.)*30.+pow(s,8.)*.22);vec3 c=az;
if(d.y<-.004){vec2 q=d.xz/-d.y;float al=mix(1.,.10,smoothstep(.35,1.,uCae)),far=exp(-length(q)*.018);vec2 p=q*al*1.1+vec2(0.,-uT*mix(.05,.5,uCae));float f=fb(p*1.1),g=fb(p*1.1+uS.xz*.10);vec3 nb=mix(vec3(.50,.60,.76),vec3(1.32,1.27,1.18),clamp(.45+(f-g)*4.5+f*.35,0.,1.));
float hu=smoothstep(.62,.40,f);vec3 se=mix(vec3(.030,.075,.028),vec3(.085,.15,.045),fb(p*9.))*(.55+.9*n(p*70.));float rio=smoothstep(.05,.02,abs(p.x-.8+.7*sin(p.y*.8)+.3*sin(p.y*2.1)));se=mix(se,vec3(.34,.22,.11),rio);vec3 b=mix(se,vec3(.52,.62,.72),.35*(1.-smoothstep(.3,.8,uCae)));
vec3 t=mix(nb,b,max(hu*.55*(1.-uCae),smoothstep(.42,.60,uCae)));c=mix(az*vec3(.95,1.,1.02),t,far);}
float gr=smoothstep(.16,.34,uCae)*smoothstep(.62,.46,uCae);c=mix(c,vec3(.55,.60,.66)*(.7+.5*fb(d.xy*3.+uT*2.)),gr*.96);gl_FragColor=vec4(c,1.);}`;

export class Intro {
  constructor(mod, P, w, S) {
    const s = this.s = new THREE.Scene(), O = mod.objetos, mesh = (n) => O[n].isMesh ? O[n] : O[n].getObjectByProperty('isMesh', true), M = new Map(), r = rng(9); this.w = w; this.S = S; s.environment = w.scene.environment; s.environmentIntensity = 1;
    this.u = { uDia: { value: new THREE.Color(1.15, 1.25, 1.42) }, uSolC: { value: new THREE.Color(2.7, 2.35, 1.85) }, uLuces: { value: 1 }, uRojo: { value: 0 }, uSolD: { value: vec(-0.80, 0.42, 0.34).normalize() } }; const uCab = { value: new THREE.Matrix4() }, mt = (m) => { if (!M.has(m)) M.set(m, enCabina(m, uCab, 0, this.u)); return M.get(m); }, poner = (n, L) => { const i = instancias(mesh(n), L, mt(mesh(n).material)); i.frustumCulled = false; s.add(i); return i; }, filas = Array.from({ length: FILAS }, (_, i) => i);
    for (const n of ['pared', 'piso', 'techo']) poner(n, [...filas, FILAS].flatMap((i) => [1, 1.006].slice(0, n === 'pared' ? 2 : 1).map((e) => mat4(0, 0, zf(i) + PASO * 0.5, 0, 0, 0, e)))); poner('asiento', filas.flatMap((i) => [-1, 1].map((k) => mat4(k * 0.835, PISO, zf(i) + 0.10)))); poner('mamparo', [mat4(0, 0, zf(-1) + 0.36), mat4(0, 0, zf(FILAS) + 0.30)]); // la segunda pared, apenas más grande, tapa las hendijas por donde se colaba el cielo
    this.tapas = poner('tapa', [...filas, FILAS].flatMap((i) => [-1, 1].map(() => mat4(0, 0, 0)))); this.abre = [...filas, FILAS].flatMap(() => [0, 1].map(() => ({ t: r() < 0.55 ? 13.4 + r() * 5 : 99, a: 0, v: 0 }))); this.mascaras = poner('mascara', filas.flatMap((i) => [-1, 1].map(() => mat4(0, 0, 0, 0, 0, 0, 0.001)))); this.caen = filas.flatMap((i) => [-1, 1].map((k) => ({ x: k * (0.80 + 0.1 * (r() - 0.5)), z: zf(i) - 0.22, t: 12.7 + r() * 0.9, f: r() * 6 })));
    { const c = (z) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(3, 3), mt(new THREE.MeshLambertMaterial({ color: 0x3c3a36 }))); m.position.set(0, 0, z); s.add(m); }; c(zf(-1) - 0.6); c(zf(FILAS) + 0.7); }
    this.valijas = poner('valija', [0, 1, 2].map(() => mat4(0, 9, 0))); [0x3a4a5c, 0x8a2f22, 0xb8a27a].forEach((c, i) => this.valijas.setColorAt(i, new THREE.Color(c)));
    const sky = new THREE.Mesh(new THREE.SphereGeometry(60, 32, 24), this.cielo = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { uT: { value: 0 }, uCae: { value: 0 }, uS: { value: this.u.uSolD.value } }, vertexShader: 'varying vec3 vD;void main(){vD=(modelMatrix*vec4(position,0.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: CIELO })); sky.renderOrder = -1; this.sky = sky; s.add(sky);
    // pasajeros dormidos y la azafata con el carro, de espaldas
    const queda = (id, m) => { const o = P[id].hornear(false, mt); o.applyMatrix4(m); s.add(o); }, asi = (id, i, x) => mat4(x, PISO + 0.52 - P[id].cadera, zf(i) + 0.04, 0, Math.PI, 0);
    sentar(P.moreno, { neck01: [16, 0, 14], head: [8, 0, 8] }); queda('moreno', asi('moreno', VOS.f, 0.60)); sentar(P.rubia, { neck01: [6, 10, 0] }); queda('rubia', asi('rubia', VOS.f - 1, 1.05)); sentar(P.viejo, { neck01: [12, 0, -8] }); queda('viejo', asi('viejo', VOS.f - 2, -0.60)); sentar(P.asiatica, { neck01: [8, 0, 10] }); queda('asiatica', asi('asiatica', VOS.f - 2, 0.60));
    P.azafata.posar({ neck01: [12, -14, 0], head: [6, -8, 0] }); P.azafata.apuntar({ upperarm01L: [0.25, -1, 0.25], lowerarm01L: [-0.05, -0.12, 1], wristL: [-0.1, -0.1, 1], upperarm01R: [-0.25, -1, 0.35], lowerarm01R: [0.1, 0.05, 1], wristR: [0, 0, 1], upperleg01L: [0.03, -1, 0], upperleg01R: [-0.03, -1, 0.05], lowerleg01L: [0, -1, 0], lowerleg01R: [0, -1, -0.04] }); for (const k of 'LR') P.azafata.dedos(k, 0.5); queda('azafata', mat4(0, PISO, zf(1) + 0.35, 0, Math.PI, 0)); poner('carrito', [mat4(0, PISO, zf(0) + 0.42)]);
    // el nene, vivo
    const n = this.nene = P.nene; sentar(n, {}, { lowerleg01L: [0, -0.92, 0.38], lowerleg01R: [0, -0.92, 0.38] }, 0.5); n.raiz.position.set(NENE, PISO + 0.53 - n.cadera, zf(VOS.f) - 0.02); n.raiz.rotation.y = Math.PI; for (const m of n.mallas) { m.material = mt(/_(piel|ropa)/.test(m.material.name) ? conSangre(m.material, false) : m.material); m.frustumCulled = false; } s.add(n.raiz); this.gestos = n.mallas.filter((m) => m.morphTargetDictionary);
    // vos: el cuerpo del protagonista, sin cabeza
    const mio = clonar(mod.hombre); this.yo = new Persona(mio, 'yo'); const tapar = /Barba|Botin|Cejas|Correa|Mechones|Ojos|Pelo|Pesta/; for (const m of this.yo.mallas) { if (tapar.test(m.name + m.material.name + m.parent.name) && !/Botin/.test(m.material.name)) { m.visible = false; continue; } m.material = mt(m.material); m.frustumCulled = false; const g = m.geometry.clone(), I = g.index.array, A = g.attributes.position, o = [], y = this.yo.pos.neck01.y - 0.03; for (let k = 0; k < I.length; k += 3) if (Math.min(A.getY(I[k]), A.getY(I[k + 1]), A.getY(I[k + 2])) < y) o.push(I[k], I[k + 1], I[k + 2]); g.setIndex(o); m.geometry = g; }
    sentar(this.yo, { root: [-12, 0, 0] }, { upperarm01R: [-0.42, -1, 0.10], lowerarm01R: [-0.02, -0.10, 1], wristR: [0, -0.12, 1], upperarm01L: [0.40, -1, 0.15], lowerarm01L: [0.02, -0.12, 1], wristL: [0, -0.15, 1] }); mio.position.set(VOS.x, PISO + 0.53 - this.yo.cadera, zf(VOS.f) + 0.02); mio.rotation.y = Math.PI; s.add(mio);
    this.cam = new THREE.PerspectiveCamera(58, 1, 0.04, 90); this.cam.layers.enableAll(); this.e = new THREE.Euler(0, 0, 0, 'YXZ'); this.t = 0;
  }
  gesto(k, v) { for (const m of this.gestos) { const i = m.morphTargetDictionary[k]; if (i !== undefined) m.morphTargetInfluences[i] = v; } }
  preparar() { this.poner(0.1, 0.016); return this.w.renderer.compileAsync(this.s, this.cam); }
  async empezar() { this.t = 0; this.hechos = new Set(); this.pie = 0; for (const a of this.abre) { a.a = 0; a.v = 0; } const S = this.S; S.callar(true, 0.01); S.precargar(['cabina', 'alarma', 'sacudida', 'gritos', 'choque', 'nene', 'metal', 'chispas', 'despertar', 'quejido1', 'golpe_caida']); this.zumba = await S.bucle('cabina', 0.5); }
  una(k, t, f) { if (this.t >= t && !this.hechos.has(k)) { this.hechos.add(k); f(); } }
  cortar() { this.zumba?.parar(0.1); this.alarma?.parar(0.1); this.zumba = this.alarma = null; for (const o of this.S.vivos) if (o.cine) o.g.gain.setTargetAtTime(0, this.S.ctx.currentTime, 0.1); }

  poner(t, dt) {
    const u = this.u, c = this.cam, sus = t > 12 ? 1 : 0, cae = smooth(12.6, 22.6, t), k = calmo ? 0.25 : 1, tiembla = (t < 11.9 ? 0.0012 : t < 12.5 ? 0.030 * smooth(12.5, 11.9, t) + 0.006 : 0.006 + 0.022 * smooth(13, 22.4, t) ** 1.6) * k, ru = (f, s) => Math.sin(t * f + s) * 0.6 + Math.sin(t * f * 1.73 + s * 2.1) * 0.4, sus2 = clamp((t - 12) / 0.5);
    this.cielo.uniforms.uT.value = t; this.cielo.uniforms.uCae.value = smooth(12.5, 22.4, t); const rola = 0.10 * smooth(12, 14, t) * Math.sin(t * 0.9) + 0.42 * smooth(15.5, 22, t), pica = 0.30 * smooth(12.6, 17, t) + 0.12 * smooth(18, 22, t); this.sky.rotation.set(pica * 1.3, 0, rola, 'ZXY');
    const osc = t > 12 ? (Math.sin(t * 31) * Math.sin(t * 17.3) > 0.35 - 0.25 * cae ? 0.25 : 1) : 1; u.uLuces.value = lerp(1, lerp(0.75, 0.35, cae) * osc, sus); u.uRojo.value = sus * smooth(12.6, 13.4, t) * (0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * 7.4))); const nub = smooth(0.16, 0.34, this.cielo.uniforms.uCae.value); u.uDia.value.setRGB(1.15, 1.25, 1.42).multiplyScalar(lerp(1, 0.5, nub)); u.uSolC.value.setRGB(2.7, 2.35, 1.85).multiplyScalar(1 - nub);
    // el nene: mira por la ventanilla, te mira, sonríe; después se asusta
    const n = this.nene, mira = Math.max(smooth(3.3, 4.1, t) * smooth(7.6, 6.9, t), smooth(9.4, 10.0, t)) * (1 - 0.35 * smooth(12.2, 12.6, t) * smooth(14, 13, t)), miedo = smooth(12.05, 12.5, t), son = Math.max(smooth(4.2, 4.9, t) * smooth(7.8, 7.0, t), smooth(9.9, 10.5, t)) * (1 - miedo), pp = (t * 0.31 + 0.2) % 1, par = Math.max(pp < 0.035 ? Math.sin(pp / 0.035 * Math.PI) : 0, miedo * 0.55 * smooth(19, 21, t));
    this.gesto('parpadeo', par); this.gesto('sonrisa', son); this.gesto('miedo', miedo); const jit = miedo * 1.6, resp = Math.sin(t * (2 + 3 * miedo)); n.posar({ root: [-9 + resp * 0.5 + miedo * 9, 0, 0], spine03: [miedo * 8, -8 * mira, 0], neck01: [6 + 6 * miedo - 5 * mira, lerp(26, -34, mira) + ru(9, 1) * jit, -4 * mira], head: [2 - 12 * mira + 8 * miedo * (1 - mira), lerp(16, -30, mira) + ru(13, 2) * jit, -5 * mira * (1 - miedo)] });
    n.apuntar({ upperleg01L: [0.12, -0.10, 1], upperleg01R: [-0.12, -0.10, 1], lowerleg01L: [0.02, -0.92, 0.38 + 0.10 * Math.sin(t * 2.2) * (1 - miedo)], lowerleg01R: [0, -0.92, 0.38 - 0.10 * Math.sin(t * 2.2) * (1 - miedo)], upperarm01L: [0.25, -1, lerp(0.10, 0.45, miedo)], upperarm01R: [-0.25, -1, lerp(0.10, 0.45, miedo)], lowerarm01L: [-0.25, lerp(-0.34, 0.75, miedo), 1], lowerarm01R: [0.25, lerp(-0.34, 0.75, miedo), 1], wristL: [-0.4, lerp(-0.25, 1, miedo), 0.8], wristR: [0.4, lerp(-0.25, 1, miedo), 0.8] });
    // vos: el brazo izquierdo cruza al nene para sostenerlo
    { const b = smooth(13.6, 14.6, t); this.yo.apuntar({ upperarm01L: [lerp(0.40, 0.62, b), lerp(-1, -0.80, b), lerp(0.15, 0.80, b)], lowerarm01L: [lerp(0.02, 0.95, b), lerp(-0.12, 0.02, b), lerp(1, 0.10, b)], wristL: [lerp(0, 1, b), lerp(-0.15, -0.1, b), lerp(1, -0.12, b)] }); }
    // máscaras, portaequipajes y valijas
    this.caen.forEach((m, i) => { const q = clamp((t - m.t) / 0.42), y = lerp(0.95, 0.14, q * q) + (q >= 1 ? 0.07 * Math.abs(Math.sin((t - m.t - 0.42) * 7)) * Math.exp(-(t - m.t - 0.42) * 2.2) : 0), g = 0.25 * cae + 0.10; this.mascaras.setMatrixAt(i, mat4(m.x + Math.sin(t * 2.1 + m.f) * 0.03 - rola * 0.5, q > 0 ? y : 9, m.z - pica * 0.35, Math.sin(t * 2.7 + m.f) * g, m.f, Math.sin(t * 2.3 + m.f) * g)); }); this.mascaras.instanceMatrix.needsUpdate = true;
    this.abre.forEach((a, i) => { if (t > a.t) { a.v += ((1.75 - a.a) * 60 - a.v * 6) * dt; a.a += a.v * dt; } const f = i >> 1, m = mat4(BISAGRA[0], BISAGRA[1], 0, 0, 0, -a.a); if (i & 1) m.premultiply(new THREE.Matrix4().makeRotationY(Math.PI)); m.premultiply(new THREE.Matrix4().makeTranslation(0, 0, zf(f) + PASO * 0.5)); this.tapas.setMatrixAt(i, m); }); this.tapas.instanceMatrix.needsUpdate = true;
    [[15.2, 0.30, 3], [16.6, -0.28, 2], [18.4, 0.12, 4]].forEach(([t0, x, f], i) => { const q = t - t0; this.valijas.setMatrixAt(i, q < 0 ? mat4(0, 9, 0) : mat4(x * (1 - 0.5 * Math.min(1, q)), Math.max(PISO + 0.13, 0.85 - 4.9 * q * q), zf(f) - Math.max(0, q - 0.55) * (0.9 + pica * 3), 1.57 * clamp(q * 1.8), 0.6 + i + q * 0.3, clamp(q) * 0.4)); }); this.valijas.instanceMatrix.needsUpdate = true;
    this.yo.raiz.visible = t > 12.4; // al mirar al nene tapaba el hombro
    // cámara: tu cabeza
    const g = (a, b, c2, d) => smooth(a, b, t) * smooth(d, c2, t), al = Math.max(g(1.9, 3.0, 6.7, 7.7), g(8.9, 9.8, 11.95, 12.35), 0.92 * g(14.4, 15.2, 17.3, 18.0)), res = Math.sin(t * 1.25) * 0.004, su = 0.5 * smooth(12, 12.4, t);
    c.position.set(VOS.x + 0.045 * al - rola * 0.10 + ru(27, 0) * tiembla * 1.4, 0.585 + res + ru(33, 3) * tiembla * 1.8, zf(VOS.f) - 0.10 - 0.13 * al - pica * 0.12 + ru(23, 5) * tiembla); this.e.set(-0.06 + res - 0.20 * al + ru(29, 1) * tiembla * 1.5 + 0.05 * su * Math.sin(t * 1.7), 0.02 * Math.sin(t * 0.6) + 1.90 * al - 0.25 * g(12.3, 12.8, 13.3, 14.2) + ru(19, 4) * tiembla, -rola * 0.35 + ru(25, 7) * tiembla * 1.6 + 0.05 * al, 'YXZ'); c.quaternion.setFromEuler(this.e); c.updateMatrixWorld(true);
  }

  // Devuelve true cuando la parte del avión en vuelo terminó
  tick(dt) {
    const t = this.t += dt, S = this.S, T = $('telon').style, s = (id, o) => S.suena(id, { a: S.cine, var: 0, ...o }).then((q) => { if (q) q.cine = 1; });
    T.opacity = t < 22.6 ? smooth(1.4, 0.2, t).toFixed(3) : 1;
    this.una('risa', 4.4, () => s('nene', { vol: 0.8 })); this.una('golpe', 11.95, () => { s('golpe_caida', { vol: 0.9 }); s('sacudida', { vol: 0.9 }); s('metal', { vol: 0.5 }); this.zumba?.nivel(0.75); }); this.una('alarma', 12.6, () => { S.bucle('alarma', 0.55).then((a) => { if (this.t < 22.6 && this.hechos.has('alarma')) this.alarma = a; else a.parar(0.05); }); }); this.una('gritos', 13.0, () => s('gritos', { vol: 0.55 })); this.una('gritos2', 17.6, () => s('gritos', { vol: 0.8, tono: 0.95 })); this.una('sacude2', 17.2, () => { s('sacudida', { vol: 1 }); s('metal', { vol: 0.7 }); }); this.una('zumba2', 16, () => this.zumba?.nivel(1.15, 2)); this.una('chis', 19.6, () => s('chispas', { vol: 0.8 })); this.una('choque', 21.7, () => s('choque', { vol: 1 })); this.una('corte', 22.6, () => { this.alarma?.parar(0.04); this.zumba?.parar(0.04); });
    if (t < 22.6) { this.poner(t, dt); const { renderer: r, post } = this.w, viejo = {}; for (const k of ['uVol', 'uPart', 'uRefl', 'uSub', 'uAO']) { viejo[k] = U[k].value; if (k !== 'uAO') U[k].value = 0; } const ex = post.out.uniforms.uExp, e0 = ex.value; ex.value = lerp(3.3, 2.5, smooth(13, 20, t)); r.setRenderTarget(post.main); r.render(this.s, this.cam); post.render(this.cam, null); ex.value = e0; r.setRenderTarget(null); for (const k in viejo) U[k].value = viejo[k]; }
    return t > 26.2;
  }
}

// El que se lleva a Toñito: una sombra bordó de tres metros que apenas se distingue.
export class Gigante {
  constructor(base, nene) {
    const conSelva = (s) => { Object.assign(s.uniforms, U); }, g = this.g = new THREE.Group(), P = this.P = new Persona(clonar(base), 'gigante'), m = new THREE.MeshBasicMaterial({ color: 0x3d0309 }); m.onBeforeCompile = conSelva;
    for (const q of P.mallas) { if (/collar|cinto/.test(q.name)) q.visible = false; q.material = m; q.frustumCulled = false; q.castShadow = false; } P.raiz.scale.set(1.62, 1.86, 1.62); g.add(P.raiz);
    // Toñito, boca abajo sobre el hombro, con un brazo estirado hacia vos
    sentar(nene, { root: [0, 0, 0], spine03: [-14, 0, 0], neck01: [-26, 8, 0], head: [-12, 0, 0] }, { upperleg01L: [0.10, -0.74, 0.70], upperleg01R: [-0.10, -0.80, 0.60], lowerleg01L: [0.04, -0.70, 0.55], lowerleg01R: [0, -0.90, 0.30], upperarm01L: [0.35, 0.75, 0.62], lowerarm01L: [0.05, 0.88, 0.49], wristL: [0, 0.88, 0.49], upperarm01R: [-0.45, -0.35, 0.8], lowerarm01R: [0.10, -0.55, 0.8], wristR: [0.1, -0.6, 0.8] }, 0.15);
    const n = this.nene = nene.hornear(false, (q) => { const c = new THREE.MeshLambertMaterial({ map: q.map, color: 0xb0948c, alphaTest: /Pelo|Pesta|Cejas/i.test(q.name) ? 0.4 : 0 }); c.onBeforeCompile = conSelva; return c; }); n.traverse((q) => { q.castShadow = false; q.frustumCulled = false; }); n.rotation.set(0.96, Math.PI, 0, 'YXZ'); this.cad = nene.cadera; g.add(n); g.visible = false;
  }
  // t: el mismo reloj que despertar(); primero parado en el corte, después se aleja
  poner(t, av, w) {
    const g = this.g; g.visible = t < 4.9; if (!g.visible) return; const an = smooth(2.3, 2.8, t), u = Math.max(0, t - 2.3) * 0.62, f = u * 6.2832, l = Math.sin(f) * an, z = lerp(-8.1, -14.6, clamp((t - 2.3) / 2.6) * an), p = av.mundo(lerp(0.1, -0.5, an), PISO, z), pi = (s, a, d) => ({ ['upperleg01' + s]: [s === 'L' ? 0.1 : -0.1, -Math.cos(a), Math.sin(a)], ['lowerleg01' + s]: [0, -Math.cos(a - d), Math.sin(a - d)] });
    g.position.set(p.x, Math.min(p.y, w.solido.terreno(p.x, p.z)), p.z); g.rotation.y = av.g.rotation.y + Math.PI + 0.08 * an; this.P.posar({ root: [5, 0, 0], spine03: [9, -5 * l, 2 * l], neck01: [-3, 3 * l, 0] });
    this.P.apuntar({ ...pi('L', l * 0.5, 0.12 + 0.7 * an * Math.max(0, Math.cos(f))), ...pi('R', -l * 0.5, 0.12 + 0.7 * an * Math.max(0, -Math.cos(f))), upperarm01R: [-0.24, -1, 0.3 * l + 0.05], lowerarm01R: [-0.06, -1, 0.3 * l + 0.3], wristR: [-0.05, -1, 0.3], upperarm01L: [0.62, -0.55, 0.65], lowerarm01L: [-0.25, 0.85, 0.35], wristL: [-0.5, 0.5, -0.4] });
    const c = this.P.h.spine01.getWorldPosition(vec()); g.worldToLocal(c); this.nene.position.set(c.x + 0.34, c.y + 0.36, c.z + 0.10).add(vec(0, -this.cad, 0).applyEuler(this.nene.rotation));
  }
}

// Despertar: tirado en el pasillo, los párpados pesan, te sentás y te ponés de pie. Mueve solo la cámara y los párpados.
export const DESPERTAR = -4.25; // lugar del pasillo donde quedás parado, mirando a la azafata
export function despertar(t, c, av) {
  const k = calmo ? 0.3 : 1, ab = Math.max(0.42 * smooth(0.8, 1.5, t) * smooth(2.3, 1.9, t), 0.75 * smooth(2.7, 3.5, t) * smooth(4.7, 4.3, t), smooth(5.0, 5.9, t)), P = $('parpados').style; P.setProperty('--a', ab.toFixed(3)); P.setProperty('--b', `${(9 * (1 - smooth(1.5, 7, t))).toFixed(1)}px`);
  // Primero mirás el corte, por donde se lo llevan. Cuando volvés a abrir los ojos, la cabeza cayó hacia la cola, de frente a los pasajeros; te sentás, te parás y recién ahí te das vuelta hacia el corte.
  const se = smooth(6.0, 7.9, t), pi = smooth(9.2, 11.4, t), gi = smooth(11.2, 13.6, t), mar = Math.sin(t * 1.9) * 0.05 * smooth(14.2, 7, t) * k, y = lerp(0.17, 0.80, se) + 0.80 * pi - 0.06 * Math.sin(pi * Math.PI), mira = t < 4.85 ? 1 : 0, p = av.mundo(lerp(-0.12, 0.02, se), PISO + y, lerp(-5.0, DESPERTAR, gi) + 0.10 * se - 0.10 * pi); // plano del avión
  const yaw = Math.PI * (1 + Math.max(gi, mira)) - 0.58 * smooth(0.6, 1, gi) + lerp(mira ? 0.10 : -0.42, 0, se) + 0.40 * smooth(7.6, 8.3, t) * smooth(9.8, 9.0, t) - 0.30 * smooth(9.9, 10.5, t) * smooth(11.6, 11.0, t), pit = lerp(mira ? 0.26 : 0.12, -0.10, se) - 0.40 * Math.sin(pi * Math.PI) * k - 0.62 * smooth(0.45, 1, gi), rol = lerp(1.18, 0, smooth(5.8, 7.8, t)) + mar;
  c.position.copy(p); c.quaternion.setFromAxisAngle(vec(0, 1, 0), av.g.rotation.y).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(pit, yaw, rol, 'YXZ'))); return t > 14;
}
