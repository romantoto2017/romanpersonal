// La tribu (inventada): grupos que andan juntos, curiosos al principio y hostiles si matás a uno o les volteás el monte.
import * as THREE from 'three';
import { clone as clonar } from 'three/addons/utils/SkeletonUtils.js';
import { clamp, lerp, smooth, vec } from 'selva/core.js';
import { waterD } from 'selva/terrain.js';
import { Persona } from './gente.js';
import { DIA, diaDe } from './cielo.js';
import { visible } from './datos.js';

const az = (a, b) => a + Math.random() * (b - a), elige = (l) => l[Math.floor(Math.random() * l.length)], giro = (a) => Math.atan2(Math.sin(a), Math.cos(a)), Q = () => new THREE.Quaternion();
// a: cómo pelea · hp y daño del día 1
const GENTE = { guerrero: { a: 'lanza', hp: 78, d: 15, v: 4.7, m: 1 }, cazador: { a: 'arco', hp: 56, d: 14, v: 4.4, m: 1 }, jefe: { a: 'arco', hp: 95, d: 17, v: 4.2, m: 1 }, cazadora: { a: 'piedra', hp: 54, d: 9, v: 4.6, m: 0 }, curandera: { a: 'mano', hp: 50, d: 7, v: 4.3, m: 0 } }, TIPOS = ['cazador', 'cazadora', 'guerrero', 'curandera', 'jefe'];
export const fuerza = (dia) => Math.min(2.6, 1 + 0.09 * (dia - 1)); // cada día un poco más fuertes

/* ---------- Movimiento: cuadros horneados una vez por persona ---------- */
const HUESOS = ['root', 'spine03', 'spine01', 'neck01', 'head', ...['L', 'R'].flatMap((s) => ['upperarm01', 'lowerarm01', 'wrist', 'upperleg01', 'lowerleg01', 'foot'].map((b) => b + s))];
const pierna = (s, a, dobla, ab = 0.08) => { const g = s === 'L' ? 1 : -1; return { ['upperleg01' + s]: [g * ab, -Math.cos(a), Math.sin(a)], ['lowerleg01' + s]: [g * ab * 0.5, -Math.cos(a - dobla), Math.sin(a - dobla)] }; };
const brazo = (s, up, lo) => { const g = s === 'L' ? 1 : -1; return { ['upperarm01' + s]: [g * up[0], up[1], up[2]], ['lowerarm01' + s]: [g * lo[0], lo[1], lo[2]], ['wrist' + s]: [g * lo[0], lo[1], lo[2]] }; };
const COLGADO = (s, v = 0) => brazo(s, [0.24, -1, v], [0.10, -1, v + 0.28]), PARADO = { ...pierna('L', 0.03, 0.04), ...pierna('R', -0.02, 0.04) }, ANTORCHA = brazo('L', [0.45, -0.75, 0.55], [0.22, 0.55, 0.85]);
const marcha = (u, am, dobla, br, incl) => { const f = u * 6.2832, l = Math.sin(f), r = -l, kn = (x) => dobla * Math.max(0, Math.cos(x)) + 0.10; return { p: { root: [incl * 0.5, 0, 0], spine03: [incl * 0.5, -7 * l * am, 0], neck01: [-incl * 0.6, 4 * l * am, 0] }, a: { ...pierna('L', l * am, kn(f)), ...pierna('R', r * am, kn(f + Math.PI)), ...brazo('L', [0.26, -1, r * am * 0.9], [0.05, -0.85 + br * 0.75, r * am * 0.8 + 0.25 + br * 0.7]), ...brazo('R', [0.26, -1, l * am * 0.9], [0.05, -0.85 + br * 0.75, l * am * 0.8 + 0.25 + br * 0.7]) } }; };
const golpeR = (up, lo, giro, incl) => ({ p: { root: [incl, giro * 0.4, 0], spine03: [incl, giro, 0], neck01: [-incl, -giro * 0.8, 0] }, a: { ...pierna('L', 0.32, 0.3, 0.14), ...pierna('R', -0.34, 0.22, 0.14), ...COLGADO('L', 0.45), ...brazo('R', up, lo) } });
const arco = (t) => ({ p: { root: [0, -42, 0], spine03: [0, -22, 0], neck01: [0, 38, 0], head: [0, 22, 0] }, a: { ...pierna('L', 0.2, 0.05, 0.16), ...pierna('R', -0.2, 0.08, 0.16), upperarm01L: [0.15, 0.06, 1], lowerarm01L: [0.05, 0.06, 1], wristL: [0.05, 0.06, 1], upperarm01R: [lerp(-0.25, -0.95, t), lerp(-0.2, 0.05, t), lerp(0.9, 0.15, t)], lowerarm01R: [lerp(0.45, 0.72, t), 0.08, lerp(0.85, 0.68, t)], wristR: [0.5, 0.05, 0.85] } });
// nombre: [cuadros, en bucle, función del cuadro 0..1]
const CLIPS = {
  quieto: [6, 1, (u) => { const s = Math.sin(u * 6.28); return { p: { spine03: [1.5 + 1.5 * s, 0, 0], neck01: [2, 5 * s, 2 * s] }, a: { ...PARADO, ...COLGADO('L', 0.05), ...COLGADO('R', 0.06) } }; }],
  anda: [8, 1, (u) => marcha(u, 0.46, 0.75, 0, 4)], corre: [8, 1, (u) => marcha(u, 0.86, 1.5, 0.95, 16)],
  curioso: [6, 1, (u) => { const s = Math.sin(u * 6.28); return { p: { root: [8, 0, 0], spine03: [10, 6 * s, 3 * s], neck01: [-8, 0, 9 + 6 * s], head: [-4, 0, 6 * s] }, a: { ...pierna('L', 0.22, 0.36), ...pierna('R', -0.05, 0.42), ...COLGADO('L', 0.25), ...brazo('R', [0.35, -0.7, 0.6], [-0.25, 0.35 + 0.1 * s, 0.8]) } }; }],
  habla: [8, 1, (u) => { const s = Math.sin(u * 6.28), c = Math.cos(u * 12.57); return { p: { spine03: [3, 8 * s, 0], neck01: [-3 * c, 0, 3 * s] }, a: { ...PARADO, ...brazo('L', [0.4, -0.85, 0.35 + 0.15 * s], [0.25, 0.10 + 0.35 * c, 0.9]), ...brazo('R', [0.4, -0.85, 0.35 - 0.15 * s], [0.30, 0.15 - 0.35 * s, 0.9]) } }; }],
  grita: [6, 1, (u) => { const c = Math.cos(u * 12.57); return { p: { root: [-4, 0, 0], spine03: [-7, 0, 4 * c], neck01: [-12, 0, 0] }, a: { ...pierna('L', 0.12, 0.2, 0.2), ...pierna('R', -0.10, 0.2, 0.2), ...brazo('L', [0.8, -0.2, 0.3], [0.45, 0.9, 0.25 * c]), ...brazo('R', [0.6, 0.7, 0.15], [0.10, 1, 0.3 * c]) } }; }],
  mano: [5, 0, (u) => golpeR(u < 0.4 ? [0.7, 0.2, -0.5] : [0.2, -0.1, 1], u < 0.4 ? [0.2, 0.8, 0.1] : [-0.25, -0.25, 1], u < 0.4 ? -34 : 30, u < 0.4 ? 2 : 14)],
  lanza: [5, 0, (u) => golpeR(u < 0.4 ? [0.55, -0.55, -0.8] : [0.25, -0.35, 1], u < 0.4 ? [0.05, -0.15, 1] : [-0.05, -0.05, 1], u < 0.4 ? -38 : 24, u < 0.4 ? 5 : 15)],
  piedra: [6, 0, (u) => golpeR(u < 0.45 ? [0.75, 0.25, -0.75] : u < 0.7 ? [0.3, 0.75, 0.7] : [0.1, -0.3, 1], u < 0.45 ? [0.35, 0.95, -0.35] : u < 0.7 ? [0, 0.5, 1] : [-0.4, -0.7, 0.6], u < 0.45 ? -40 : u < 0.7 ? 16 : 34, u < 0.45 ? -6 : 14)],
  arco: [6, 0, (u) => arco(u < 0.7 ? smooth(0.05, 0.55, u) : 0.3)],
  sentado: [6, 1, (u) => { const s = Math.sin(u * 6.28); return { p: { root: [-4, 0, 0], spine03: [14 + s, 0, 0], neck01: [4, 8 * s, 0] }, a: { upperleg01L: [0.62, 0.22, 0.80], lowerleg01L: [-0.72, -0.62, 0.05], upperleg01R: [-0.62, 0.22, 0.80], lowerleg01R: [0.72, -0.62, 0.25], ...brazo('L', [0.35, -0.9, 0.35], [0.10, -0.25, 0.9]), ...brazo('R', [0.35, -0.9, 0.35], [0.05, -0.20 + 0.10 * s, 0.9]) } }; }],
  herido: [3, 0, () => ({ p: { root: [6, 14, 0], spine03: [16, 20, -8], neck01: [14, 0, 10] }, a: { ...pierna('L', 0.3, 0.6), ...pierna('R', -0.15, 0.3), ...brazo('L', [0.3, -0.6, 0.7], [-0.5, 0.05, 0.6]), ...brazo('R', [0.4, -0.7, 0.3], [-0.5, 0.0, 0.7]) } })],
  muerto: [2, 0, () => ({ p: { spine03: [2, 6, 5], neck01: [8, 28, 10] }, a: { ...pierna('L', 0.12, 0.5, 0.2), ...pierna('R', -0.04, 0.12, 0.16), ...brazo('L', [0.9, -0.4, 0.05], [0.65, 0.7, 0.1]), ...brazo('R', [0.6, -0.8, 0.02], [0.3, -0.9, 0.2]) } })],
};
const cuadros = {}; // por tipo de persona: clip → cuadros de rotaciones
function hornear(P, id) {
  if (cuadros[id]) return cuadros[id]; const o = cuadros[id] = {}, sacar = (f) => { P.posar(f.p); P.apuntar(f.a); return HUESOS.map((b) => P.h[b].quaternion.clone()); }; for (const k in CLIPS) { const [n, bucle, f] = CLIPS[k]; o[k] = Array.from({ length: n }, (_, i) => sacar(f(i / (bucle ? n : n - 1)))); }
  { const f = CLIPS.quieto[2](0); f.a = { ...f.a, ...ANTORCHA }; const q = sacar(f); o.luz = HUESOS.map((b, i) => (/^(upperarm01|lowerarm01|wrist)L/.test(b) ? q[i] : null)); } P.posar({}); return o;
}

class Quien {
  constructor(tipo, base, mod) {
    this.tipo = tipo; Object.assign(this, GENTE[tipo]); const r = clonar(base); this.P = new Persona(r, tipo); this.cu = hornear(this.P, tipo); this.g = new THREE.Group(); this.g.add(r); this.hu = HUESOS.map((b) => this.P.h[b]); for (const s of 'LR') this.P.dedos(s, 0.55);
    for (const m of this.P.mallas) { m.castShadow = false; m.frustumCulled = false; m.userData.chica = /ojos|cejas|collar|cinto/.test(m.name); } this.mod = mod; this.enMano = {}; this.p = this.g.position; this.clip = 'quieto'; this.u = Math.random(); this.vivo = true; this.yaw = 0; this.vel = 0; this.enf = az(0.5, 2); this.habla = az(2, 9); this.t = 0; this.r = 0.3; this.alto = 1.68;
  }
  // Pone algo en la mano: el mango (eje y) cruza la palma
  agarrar(s, k, { alto = 0, inv = false } = {}) {
    this.enMano[s]?.removeFromParent(); this.enMano[s] = null; if (!k) return null; const P = this.P, p = (n) => P.pos[n + s], F = p('finger3-1').clone().sub(p('wrist')).normalize(), A = p('finger2-1').clone().sub(p('finger5-1')); A.addScaledVector(F, -A.dot(F)).normalize(); if (inv) A.negate(); const N = vec().crossVectors(F, A).multiplyScalar((s === 'R' ? -1 : 1) * (inv ? -1 : 1)), wr = P.h['wrist' + s], rq = P.rep['wrist' + s].w.clone().invert(), o = this.mod.objeto(k);
    o.quaternion.copy(rq).multiply(Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(F, A, vec().crossVectors(F, A)))); o.position.copy(F).multiplyScalar(0.085).addScaledVector(N, 0.026).addScaledVector(A, alto).applyQuaternion(rq); P.raiz.updateMatrixWorld(true); const e = wr.getWorldScale(vec()).x / this.g.getWorldScale(vec()).x; o.position.divideScalar(e); o.scale.multiplyScalar(1 / e); o.traverse((m) => { m.castShadow = false; }); wr.add(o); return this.enMano[s] = o;
  }
  poner(c) { if (this.clip === c) return; this.clip = c; this.u = CLIPS[c][1] ? this.u % 1 : 0; }
  // Avanza el clip y lleva cada hueso hacia el cuadro que toca
  animar(dt, vel, luz) {
    const C = CLIPS[this.clip], F = this.cu[this.clip], n = F.length; this.u += dt * vel; let a, b, f; if (C[1]) { this.u %= 1; const x = this.u * n; a = Math.floor(x) % n; b = (a + 1) % n; f = x - Math.floor(x); } else { this.u = Math.min(1, this.u); const x = this.u * (n - 1); a = Math.min(n - 1, Math.floor(x)); b = Math.min(n - 1, a + 1); f = x - a; }
    const k = 1 - Math.exp(-dt * (this.clip === 'herido' ? 22 : 13)); for (let i = 0; i < this.hu.length; i++) { const L = luz && this.cu.luz[i]; if (L) _q.copy(L); else _q.slerpQuaternions(F[a][i], F[b][i], f); this.hu[i].quaternion.slerp(_q, k); }
  }
}
const _q = Q(), _v = vec(), _o = {};

export class Tribu {
  // cb: { pega(d, tipo, quien), suena(id, p, vol), tira(tipo, p, dir, v, opciones), sangre(p), botin(quien) }
  constructor(w, mod, fuegos, cb) { this.w = w; this.mod = mod; this.fuegos = fuegos; this.cb = cb; this.base = {}; for (const c of [...mod.tribu.children]) { c.removeFromParent(); this.base[c.name] = c; } this.grupos = []; this.libres = {}; this.aldeas = []; this.vaciar(); }
  vaciar() { for (const g of [...this.grupos]) this.irse(g); this.enojo = 0; this.prox = DIA * 0.42; this.t = 0; }
  guardar() { return { enojo: Math.round(this.enojo), prox: Math.round(this.prox), al: this.aldeas.map((a) => [a.muertos, Math.round(a.vuelven || 0)]) }; }
  cargar(d) { this.vaciar(); if (Number.isFinite(d?.enojo)) this.enojo = clamp(d.enojo, 0, 100); if (Number.isFinite(d?.prox)) this.prox = d.prox; this.aldeas.forEach((a, i) => { const q = d?.al?.[i]; a.muertos = +q?.[0] || 0; a.vuelven = +q?.[1] || 0; }); }
  get l() { return this.grupos.flatMap((g) => g.m); }
  enojar(n) { this.enojo = clamp(this.enojo + n, 0, 100); }
  nuevo(tipo) { const q = this.libres[tipo]?.pop() || new Quien(tipo, this.base[tipo], this.mod), f = fuerza(this.dia || 1); Object.assign(q, { vivo: true, hp: GENTE[tipo].hp * f, fz: f, est: '', enf: az(0.6, 2), t: 0, vel: 0, luz: null, cae: 0, registrado: false, pincha: 0, trabado: 0, ruta: 0 }); q.g.rotation.set(0, 0, 0); q.P.raiz.visible = true; q.g.visible = true; q.P.raiz.position.set(0, 0, 0); q.poner('quieto'); q.agarrar('R', { lanza: 'lanza', piedra: 'piedra' }[q.a], q.a === 'lanza' ? { alto: 0.1 } : {}); if (q.enMano.R && q.a === 'piedra') q.enMano.R.scale.multiplyScalar(0.55); q.agarrar('L', q.a === 'arco' ? 'arco' : null); this.w.scene.add(q.g); return q; }
  irse(g) { for (const q of g.m) this.sacar(q); this.grupos.splice(this.grupos.indexOf(g), 1); if (g.aldea) g.aldea.g = null; }
  sacar(q) { q.g.removeFromParent(); this.fuegos.apagar(q.luz); q.luz = null; (this.libres[q.tipo] ??= []).push(q); }
  suelo(x, z, y = 40) { return this.w.solido.suelo(x, z, y); }
  sirve(x, z) { return waterD(x, z) > 1.2 && this.w.solido.terreno(x, z) > 0.1; }

  // Un encuentro: el grupo aparece lejos y va de paso cerca del jugador
  encuentro(j, n = Math.floor(az(3, 5.6)), dist = az(42, 54), a0 = null) {
    for (let i = 0; i < 40; i++) { const a = a0 ?? j.yaw + az(-2.6, 2.6) + Math.PI, x = j.x + Math.sin(a) * dist, z = j.z + Math.cos(a) * dist; if (!this.sirve(x, z)) { a0 = null; continue; } const g = { m: [], est: 'vaga', t: az(70, 110), x, z, rumbo: Math.atan2(j.x - x, j.z - z) + az(-0.25, 0.25), visto: 0 }; const jefe = n > 3 && Math.random() < 0.35 + 0.05 * this.dia; for (let k = 0; k < n; k++) { const q = this.nuevo(k === 0 && jefe ? 'jefe' : TIPOS[(k + Math.floor(az(0, 4))) % 4]); q.p.set(x + az(-2.2, 2.2), 0, z + az(-2.2, 2.2)); q.p.y = this.suelo(q.p.x, q.p.z); q.yaw = g.rumbo; q.lado = [(k % 3 - 1) * 1.7, -Math.floor(k / 3) * 1.9 - (k % 2) * 0.7]; g.m.push(q); } this.grupos.push(g); this.cb.suena(elige(['tribu_llama1', 'tribu_llama2']), g.m[0].p, 2.6); return g; } return null;
  }
  poblar(a) { const n = a.gente - a.muertos; if (n <= 0) return; const g = { m: [], est: 'campo', aldea: a, x: a.x, z: a.z, t: 0, visto: 0, rumbo: 0 }; for (let k = 0; k < n; k++) { const q = this.nuevo(k === 0 ? 'jefe' : TIPOS[k % 4]), b = k * 2.4 + 0.5, r = k % 3 === 2 ? az(5, 8) : 2.1; q.p.set(a.x + Math.cos(b) * r, 0, a.z + Math.sin(b) * r); q.p.y = this.suelo(q.p.x, q.p.z); q.yaw = Math.atan2(a.x - q.p.x, a.z - q.p.z); q.sienta = r < 3 && k; q.lado = [0, 0]; g.m.push(q); } a.g = g; this.grupos.push(g); }

  tick(dt, j, noche, bloques) {
    this.t = j.tiempo; this.dia = diaDe(j.tiempo); this.enojo = Math.max(0, this.enojo - 9 * dt / DIA); const ve = visible(j, bloques);
    for (const a of this.aldeas) { const d = Math.hypot(a.x - j.x, a.z - j.z); if (a.muertos && a.vuelven && this.t > a.vuelven) { a.muertos = 0; a.vuelven = 0; } if (!a.g && d < 78) this.poblar(a); else if (a.g && d > 105) this.irse(a.g); }
    if (this.t > this.prox && !j.sub) { this.prox = this.t + DIA * az(0.75, 1.3); if (!this.grupos.length && !this.aldeas.some((a) => Math.hypot(a.x - j.x, a.z - j.z) < 70)) this.encuentro(j); else this.prox = this.t + 60; }
    for (const g of [...this.grupos]) this.pensar(g, dt, j, noche, ve);
  }
  pensar(g, dt, j, noche, ve) {
    const vivos = g.m.filter((q) => q.vivo); let D = 1e9, cerca = null; for (const q of vivos) { q.d = Math.hypot(q.p.x - j.x, q.p.z - j.z); if (q.d < D) { D = q.d; cerca = q; } } for (const q of g.m) if (!q.vivo) q.d = Math.hypot(q.p.x - j.x, q.p.z - j.z); g.t -= dt; g.d = D; const alcance = (noche > 0.5 ? 20 : 30) * ve, ve0 = D < alcance && Math.abs(j.y - (cerca?.p.y ?? 0)) < 9 && !j.muerto;
    if ((g.pt = (g.pt || 0) - dt) < 0) {
      g.pt = 0.3; g.visto = ve0 ? Math.min(3, g.visto + 0.3 * (1 + 10 / Math.max(3, D))) : Math.max(0, g.visto - 0.1); const ofendido = this.enojo > 30, cambia = (e, t) => { g.est = e; g.t = t; };
      if (!vivos.length) { if (D > 90 || g.m.every((q) => q.d > 70)) return this.irse(g); }
      else if (g.est === 'vaga') { if (g.visto > 1.2) { if (ofendido && Math.random() < 0.35 + this.enojo / 110) this.atacar(g); else { cambia('mira', az(20, 34)); this.cb.suena('tribu' + Math.ceil(Math.random() * 5), cerca.p, 1.3); } } else if (g.t <= 0 && D > 40) return this.irse(g); }
      else if (g.est === 'mira') { if (D < 2.6 && (this.enojo > 22 || Math.random() < 0.10)) this.atacar(g); else if (j.amenaza > 0 && D < 14 && Math.random() < 0.25) { if (this.enojo > 18) this.atacar(g); else this.asustar(g); } else if (ofendido && Math.random() < 0.02) this.atacar(g); else if (g.t <= 0) { cambia('vaga', 60); g.visto = -40; g.rumbo = Math.atan2(cerca.p.x - j.x, cerca.p.z - j.z) + az(-0.6, 0.6); } }
      else if (g.est === 'campo') { if (g.visto > 1.1) { const lej = Math.hypot(j.x - g.x, j.z - g.z); if (ofendido || lej < 7.5 || D < 3) { this.atacar(g); if (lej < 7.5) this.enojar(12); } else if (!g.alerta) { g.alerta = 1; this.cb.suena('tribu_grito3', cerca.p, 1.2); } } else if (g.visto < 0.2) g.alerta = 0; }
      else if (g.est === 'ataca') { if (!ve0) g.perdido = (g.perdido || 0) + 0.3; else g.perdido = 0; if (g.perdido > 14 || j.muerto || D > 60) { cambia(g.aldea ? 'campo' : 'vaga', 40); g.visto = 0; g.perdido = 0; } const caidos = g.m.length - vivos.length; if (caidos && caidos / g.m.length >= (g.aldea ? 0.6 : 0.5) && !g.valiente) { if (Math.random() < 0.10) this.asustar(g); } }
      else if (g.est === 'huye') { if (D > 62) { if (g.aldea) { g.aldea.muertos = g.aldea.gente; g.aldea.vuelven = this.t + DIA * 3; } return this.irse(g); } }
    }
    for (const q of g.m) this.uno(q, g, dt, j, noche);
  }
  atacar(g) { if (g.est === 'ataca') return; g.est = 'ataca'; g.perdido = 0; g.valiente = Math.random() < 0.25; const q = elige(g.m.filter((o) => o.vivo)); if (q) this.cb.suena(q.m ? elige(['tribu_grito1', 'tribu_grito3']) : 'tribu_grito2', q.p, 1.8); }
  asustar(g) { if (g.est === 'huye') return; g.est = 'huye'; const q = g.m.find((o) => o.vivo); if (q) this.cb.suena('tribu_grito2', q.p, 1.6); if (g.aldea) g.aldea.espantada = 1; }

  uno(q, g, dt, j, noche) {
    const p = q.p, lejos = q.d > 20; for (const m of q.P.mallas) if (m.userData.chica) m.visible = !lejos; q.g.visible = q.d < 95; q.t += dt;
    if (!q.vivo) { if (q.cae < 1) { q.cae = Math.min(1, q.cae + dt / 0.75); q.poner('muerto'); } if (q.cae >= 1 && q.quieta) return; const e = q.cae * q.cae; q.g.rotation.set(-Math.PI / 2 * e, q.yaw, 0, 'YXZ'); p.y = this.suelo(p.x, p.z, p.y + 0.5) + 0.13 * e; q.animar(dt, 2); if (q.cae >= 1 && (q.reposo = (q.reposo || 0) + dt) > 1) q.quieta = true; return; }
    const dx = j.x - p.x, dz = j.z - p.z, hacia = Math.atan2(dx, dz); let v = 0, r = q.yaw, clip = 'quieto', mira = false, va = 1; q.enf -= dt;
    if (q.duele > 0) { q.duele -= dt; clip = 'herido'; va = 2.6; }
    else if (q.golpe !== undefined) { clip = q.a; va = 1 / q.dur; r = hacia; q.golpe += dt; if (!q.dio && q.golpe > q.dur * (q.a === 'arco' ? 0.72 : q.a === 'piedra' ? 0.62 : 0.55)) { q.dio = true; this.soltar(q, j); } if (q.golpe >= q.dur) { q.golpe = undefined; q.enf = az(...({ arco: [2.2, 4.2], piedra: [1.8, 3.4], lanza: [1.0, 2.0], mano: [0.8, 1.6] }[q.a])) / Math.sqrt(q.fz); } }
    else if (g.est === 'ataca') {
      const lej = q.a === 'arco' ? [9, 17] : q.a === 'piedra' ? [6, 11] : [0, q.a === 'lanza' ? 1.9 : 1.25], alcanza = Math.abs(j.y - p.y) < 1.5; mira = true; if (q.d > lej[1]) { v = q.v * Math.min(1.25, 0.9 + 0.1 * q.fz); r = hacia + (q.lado[0] || 0) * 0.12; } else if (q.d < lej[0]) { v = q.v * 0.62; r = hacia + Math.PI + 0.5 * Math.sign(q.lado[0] || 1); mira = false; }
      if (q.enf <= 0 && q.d <= lej[1] * 1.15 && (lej[0] || alcanza) && !j.muerto) { v = 0; q.golpe = 0; q.dio = false; q.dur = { arco: 1.5, piedra: 1.0, lanza: 0.85, mano: 0.7 }[q.a]; q.u = 0; if (q.a === 'arco') this.cb.suena('arco_tensa', p, 0.5); } else if (!v) { clip = Math.sin(q.t * 0.7 + q.p.x) > 0.6 ? 'grita' : 'quieto'; }
    } else if (g.est === 'huye') { v = q.v * 1.12; r = hacia + Math.PI + (q.lado[0] || 0) * 0.15; }
    else if (g.est === 'mira') { const meta = 8.5 + (q.lado[0] || 0) - (q.lado[1] || 0) * 0.5; mira = true; if (q.d > meta + 2.5) { v = 1.25; r = hacia + (q.lado[0] || 0) * 0.10; } else if (q.d < 4.2) { v = 1.9; r = hacia + Math.PI; mira = false; } else clip = ['curioso', 'habla', 'quieto', 'curioso'][(Math.floor(q.t / 5 + q.lado[0] * 3) % 4 + 4) % 4]; }
    else if (g.est === 'vaga') { const c = Math.cos(g.rumbo), s = Math.sin(g.rumbo); if (q === g.m.find((o) => o.vivo)) { g.x += s * 1.25 * dt; g.z += c * 1.25 * dt; if (!this.sirve(g.x + s * 5, g.z + c * 5)) g.rumbo += dt * 1.4; } const X = g.x + c * q.lado[0] + s * q.lado[1], Z = g.z - s * q.lado[0] + c * q.lado[1], e = Math.hypot(X - p.x, Z - p.z); if (e > 0.4) { v = Math.min(2.2, 0.75 + e * 0.6); r = Math.atan2(X - p.x, Z - p.z); } }
    else if (g.est === 'campo') { if (g.alerta && q.d < 22) { mira = true; clip = (Math.floor(q.t / 4) + q.p.x | 0) % 3 ? 'quieto' : 'grita'; } else if (q.sienta) clip = 'sentado'; else { if ((q.ruta -= dt) < 0 || !q.meta) { q.ruta = az(7, 16); const a = az(0, 6.28), R = az(2.6, 8); q.meta = [g.x + Math.cos(a) * R, g.z + Math.sin(a) * R]; } const e = Math.hypot(q.meta[0] - p.x, q.meta[1] - p.z); if (e > 0.6 && q.ruta > 1) { v = 0.95; r = Math.atan2(q.meta[0] - p.x, q.meta[1] - p.z); } else clip = q.t % 9 < 5 ? 'habla' : 'quieto'; } }
    if (v > 0) { // esquiva troncos y agua, y si se traba prueba por el costado
      const s = Math.sin(r), c = Math.cos(r); let de = 0; for (const t of this.w.solido.cercanos(p.x, p.z)) { const ax = t.x - p.x, az2 = t.z - p.z; if (Math.abs(ax) > 3 || Math.abs(az2) > 3) continue; const f = ax * s + az2 * c; if (f < 0.1 || f > 2.6) continue; const l = ax * c - az2 * s; if (Math.abs(l) < t.r + 0.55) de += (l > 0 ? -1 : 1) * (1 - f / 2.8) * 1.3; } if (waterD(p.x + s * 2, p.z + c * 2) < 0.7) { de += 1.5 * (q.lado[0] >= 0 ? 1 : -1); if (waterD(p.x + s, p.z + c) < 0.3) v = Math.min(v, 0.3); } if (q.trabado > 0.5) de += 1.4 * (q.lado[0] >= 0 ? 1 : -1); r += clamp(de, -1.7, 1.7);
    }
    q.yaw += clamp(giro((v ? r : mira || q.golpe !== undefined ? hacia : q.yaw) - q.yaw), -6 * dt, 6 * dt); q.vel += (v - q.vel) * (1 - Math.exp(-6 * dt));
    if (q.vel > 0.05) { const x0 = p.x, z0 = p.z; _o.x = p.x + Math.sin(q.yaw) * q.vel * dt; _o.z = p.z + Math.cos(q.yaw) * q.vel * dt; _o.y = p.y; this.w.solido.choque(_o, 1.7); for (const o of g.m) if (o !== q && o.vivo) { const a = _o.x - o.p.x, b = _o.z - o.p.z, l = Math.hypot(a, b); if (l < 0.6 && l > 1e-3) { _o.x += a / l * (0.6 - l) * 0.5; _o.z += b / l * (0.6 - l) * 0.5; } } { const a = _o.x - j.x, b = _o.z - j.z, l = Math.hypot(a, b); if (l < 0.75 && l > 1e-3) { _o.x = j.x + a / l * 0.75; _o.z = j.z + b / l * 0.75; } } if (waterD(_o.x, _o.z) > 0.1) { p.x = _o.x; p.z = _o.z; } const av = Math.hypot(p.x - x0, p.z - z0); q.trabado = av < q.vel * dt * 0.35 ? Math.min(1.2, q.trabado + dt) : Math.max(0, q.trabado - dt * 0.7); if (q.golpe === undefined && !(q.duele > 0)) { clip = q.vel > 2.6 ? 'corre' : 'anda'; va = q.vel / (q.vel > 2.6 ? 2.5 : 1.35); } }
    const y = this.suelo(p.x, p.z, p.y + 0.7); p.y += (y - p.y) * (1 - Math.exp(-14 * dt)); q.poner(clip); if (CLIPS[clip][1] && !/anda|corre/.test(clip)) va = 0.28; q.g.rotation.set(0, q.yaw, 0); q.P.raiz.position.y = clip === 'sentado' ? lerp(q.P.raiz.position.y, -0.80 * q.P.cadera / 0.92, 1 - Math.exp(-6 * dt)) : lerp(q.P.raiz.position.y, clip === 'corre' ? 0.03 * Math.abs(Math.sin(q.u * 6.28)) - 0.03 : 0, 1 - Math.exp(-10 * dt));
    const luz = noche > 0.45 && !q.sienta && q.a !== 'arco' && (g.m.indexOf(q) % 3 !== 2); q.animar(dt, va, luz && q.golpe === undefined);
    if (luz && !q.enMano.L) q.agarrar('L', 'antorcha', { alto: 0.04 }); else if (!luz && q.a !== 'arco' && q.enMano.L) { q.agarrar('L', null); this.fuegos.apagar(q.luz); q.luz = null; } if (luz && q.d < 90) { q.g.updateMatrixWorld(true); _v.set(0, 0.30, 0).applyMatrix4(q.enMano.L.matrixWorld); if (!q.luz) { q.luz = this.fuegos.crear(_v, 0.24, { humo: 0, luz: 1.5 }); q.luz.mano = 1; } q.luz.p.copy(_v); }
    if ((q.habla -= dt) < 0) { q.habla = az(5, 15) * (g.est === 'ataca' ? 0.5 : 1); if (q.d < 60 && Math.random() < 0.6) this.cb.suena(g.est === 'ataca' ? (q.m ? elige(['tribu_grito1', 'tribu_grito3']) : 'tribu_grito2') : q.d > 34 ? elige(['tribu_llama1', 'tribu_llama2']) : 'tribu' + Math.ceil(Math.random() * 5), p, g.est === 'ataca' ? 1.3 : 1.0); }
  }
  soltar(q, j) { // el momento en que el golpe llega o el proyectil sale
    const f = q.fz, p = _v.set(q.p.x, q.p.y + 1.42, q.p.z); if (q.a === 'arco' || q.a === 'piedra') { const ar = q.a === 'arco', v = ar ? 27 : 15, dx = j.x + j.vx * q.d / v - p.x, dz = j.z + j.vz * q.d / v - p.z, l = Math.hypot(dx, dz), t = l / v, err = (ar ? 0.05 : 0.07) / Math.sqrt(f) * (j.gacho ? 1.4 : 1), dir = vec(dx / t, (j.y + j.ojos * 0.72 - p.y) / t + 4.9 * t, dz / t).normalize(); dir.x += az(-err, err); dir.y += az(-err, err) * 0.7; dir.z += az(-err, err); this.cb.tira(ar ? 'flecha' : 'piedra', p.clone().addScaledVector(dir, 0.55), dir, Math.hypot(v, 4.9 * t), { dano: q.d0 ?? GENTE[q.tipo].d * f, de: 't', veneno: ar && Math.random() < 0.28 ? 1 : 0 }); if (ar) this.cb.suena('arco_tira', q.p, 0.8); return; }
    const al = q.a === 'lanza' ? 2.3 : 1.65; if (q.d < al && Math.abs(j.y - q.p.y) < 1.7) this.cb.pega(GENTE[q.tipo].d * f * az(0.8, 1.2), q.a, q); else this.cb.suena('aleteo', q.p, 0.2);
  }
  // Daño recibido. por: 'jugador' o 'trampa'
  herir(q, d, g = this.grupos.find((o) => o.m.includes(q))) {
    if (!q.vivo) return; q.hp -= d; q.duele = 0.42; q.golpe = undefined; this.cb.sangre(_v.set(q.p.x, q.p.y + 1.15, q.p.z)); this.enojar(14); if (q.hp <= 0) this.matar(q, g); else { this.cb.suena(q.m ? 'tribu_dolor1' : 'tribu_dolor2', q.p, 1.2); if (g && g.est !== 'ataca' && g.est !== 'huye') this.atacar(g); }
  }
  matar(q, g) { q.vivo = false; q.cae = 0; q.reposo = 0; q.quieta = false; this.fuegos.apagar(q.luz); q.luz = null; this.enojar(38); this.cb.suena(q.m ? 'tribu_dolor1' : 'tribu_dolor2', q.p, 1.4); if (g?.aldea) { g.aldea.muertos++; g.aldea.vuelven = this.t + DIA * 3; } if (g && g.est !== 'ataca' && g.est !== 'huye') this.atacar(g); }
  // ¿A quién le llega el golpe?
  golpe(ojo, dir, d, largo = 2.1) { let r = null, m = 0.66; for (const q of this.l) { if (!q.vivo || q.d > largo + 1.5) continue; for (const h of [0.5, 1.05, 1.5]) { const x = q.p.x - ojo.x, y = q.p.y + h - ojo.y, z = q.p.z - ojo.z, l = Math.hypot(x, y, z), k = (x * dir.x + y * dir.y + z * dir.z) / l; if (l - 0.3 < largo && k > m) { m = k; r = q; } } } if (r) this.herir(r, d); return r; }
  caido(ojo, dir) { let r = null, m = 0.55; for (const q of this.l) { if (q.vivo || q.cae < 1 || q.d > 2.7) continue; _v.copy(q.p).sub(ojo); const k = _v.dot(dir) / _v.length(); if (k > m) { m = k; r = q; } } return r; }
  // El cuerpo como una sola malla quieta, para cargarlo; sale de la escena de la tribu
  cargar1(q) { q.g.rotation.set(0, 0, 0); const P = q.P, o = P.hornear(false); for (const g of this.grupos) { const i = g.m.indexOf(q); if (i >= 0) g.m.splice(i, 1); } this.sacar(q); const mats = []; o.traverse((m) => { if (m.isMesh) { m.material = m.material.clone(); const a = m.material.onBeforeCompile; void a; mats.push([m.material, m.material.color.clone()]); } }); const G = new THREE.Group(); o.rotation.x = -Math.PI / 2; o.position.set(0, 0.10, 0.8); G.add(o); G.userData.quemar = (k) => { for (const [m, c] of mats) m.color.copy(c).multiplyScalar(lerp(1, 0.07, k)); }; return G; }
}
