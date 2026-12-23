// Sonido: lechos de selva que se cruzan sin costura, llamados sueltos ubicados en el mundo y silencios largos, como de verdad.
import { clamp, lerp, smooth } from 'selva/core.js';
import { FALLS, grandeD, waterD } from 'selva/terrain.js';

const az = (a, b) => a + Math.random() * (b - a), elige = (l) => l[Math.floor(Math.random() * l.length)];
// Quién llama en cada momento: [archivo, peso, distancia mínima, máxima, volumen]
export const TODOS = 'alarma aleteo arbol_cae arco_tensa arco_tira arroyo asar aulladores beber brazada buho cabina caiman carne carpintero cascada chapuzon chicharra chillido chispas choque comer construir cruje cuerear despertar encender flechazo fuego gigante golpe_caida grito gritos grunido guacamayos hachazo1 hachazo2 hojas hormiguerito huesos jadeo jaguar jaguar_lejos juntar lecho_dia lecho_noche loros maleza matorral metal mochila monitos mosquito moto_arranca motosierra musico nene oropendola pagina paso1 paso2 paso3 paso_agua paso_madera pastilla pecari picada piha quejido1 quejido2 rama rana_vidrio ranas remo resoplido sacudida sapo tinamu tiro tribu1 tribu2 tribu3 tribu4 tribu5 tribu_dolor1 tribu_dolor2 tribu_grito1 tribu_grito2 tribu_grito3 tribu_llama1 tribu_llama2 tucan urutau valija vibora vidrio zambullida zumbido'.split(' ');
const DIA = [['tucan', 3, 18, 60, 0.7], ['guacamayos', 2, 30, 90, 0.8], ['loros', 3, 20, 70, 0.6], ['piha', 3, 25, 70, 0.8], ['musico', 2, 12, 35, 0.6], ['oropendola', 3, 18, 55, 0.7], ['carpintero', 2, 20, 60, 0.6], ['tinamu', 1, 25, 60, 0.6], ['chicharra', 2, 10, 30, 0.35], ['monitos', 2, 18, 45, 0.6], ['hormiguerito', 3, 8, 26, 0.5], ['rama', 1, 12, 35, 0.6]];
const ALBA = [['aulladores', 4, 70, 180, 1], ['tinamu', 4, 20, 60, 0.7], ['oropendola', 3, 18, 55, 0.7], ['loros', 3, 25, 80, 0.7], ['piha', 2, 25, 70, 0.8], ['musico', 2, 12, 35, 0.6], ['tucan', 3, 20, 60, 0.7]];
const NOCHE = [['ranas', 4, 12, 40, 0.5], ['rana_vidrio', 4, 5, 20, 0.45], ['sapo', 3, 8, 30, 0.6], ['urutau', 2, 25, 70, 0.8], ['buho', 3, 20, 60, 0.7], ['rama', 2, 10, 30, 0.7], ['jaguar_lejos', 0.6, 90, 200, 1], ['chicharra', 1, 12, 30, 0.25]];

export class Sonido {
  constructor() { this.bufs = {}; this.vivos = []; this.ult = []; this.fase = 'calma'; this.faseT = 14; this.prox = 5; this.hojaT = 9; this.nivel = 0; this.pasoF = 0; this.listo = false; this.y = 0; }
  // Los navegadores solo dejan sonar después de un toque.
  iniciar() {
    if (this.ctx) { if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {}); return; } const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    const c = this.ctx = new C({ latencyHint: 'interactive' }), comp = c.createDynamicsCompressor(); Object.assign(comp.threshold, { value: -14 }); comp.ratio.value = 3; comp.connect(c.destination); const g = (v, a = comp) => { const n = c.createGain(); n.gain.value = v; n.connect(a); return n; };
    this.salida = g(1); this.filtro = c.createBiquadFilter(); this.filtro.type = 'lowpass'; this.filtro.frequency.value = 20000; this.filtro.connect(this.salida); this.mundo = g(1, this.filtro); this.cine = g(1, this.salida); this.lechos = {}; for (const k of ['dia', 'noche', 'hojas', 'cascada', 'arroyo']) this.lechos[k] = { g: g(0, this.mundo), t: 0, v: 0 }; c.resume().catch(() => {}); this.listo = true;
  }
  async buf(id) { return this.bufs[id] ??= fetch(`sonidos/${id}.mp3`).then((r) => r.ok ? r.arrayBuffer() : Promise.reject(r.status)).then((b) => new Promise((ok, no) => this.ctx.decodeAudioData(b, ok, no))).catch(() => null); }
  precargar(l) { if (this.listo) for (const id of l) this.buf(id); }
  // Suelta un sonido. p: lugar en el mundo; sin p suena "en la cabeza".
  async suena(id, { vol = 1, p = null, tono = 1, var: vr = 0.05, a = this.mundo, dura = 0, desde = 0, sube = 0.005 } = {}) {
    if (!this.listo) return null; const b = await this.buf(id); if (!b) return null; const c = this.ctx, s = c.createBufferSource(), g = c.createGain(), f = c.createBiquadFilter(), pan = c.createStereoPanner?.(); s.buffer = b; s.playbackRate.value = tono * (1 + az(-vr, vr)); f.type = 'lowpass'; f.frequency.value = 20000; s.connect(f); f.connect(g); if (pan) { g.connect(pan); pan.connect(a); } else g.connect(a);
    const o = { s, g, f, pan, p, vol, fin: c.currentTime + (dura || b.duration) + 0.1, nuevo: sube }; this.ubicar(o); s.start(0, desde); if (dura) { g.gain.setTargetAtTime(0, c.currentTime + dura - 0.4, 0.15); s.stop(c.currentTime + dura + 0.6); } this.vivos.push(o); s.onended = () => { const i = this.vivos.indexOf(o); if (i >= 0) this.vivos.splice(i, 1); }; return o;
  }
  ubicar(o) {
    const t = this.ctx.currentTime, { p } = o; let v = o.vol, pn = 0, fc = 20000; if (p && this.oido) { const e = this.oido, dx = p.x - e.x, dz = p.z - e.z, d = Math.hypot(dx, dz, (p.y ?? e.y) - e.y), lat = d > 0.3 ? (dx * Math.cos(e.yaw) - dz * Math.sin(e.yaw)) / d : 0; v *= 1 / (1 + (d / 9) ** 1.35); pn = lat * 0.85 * smooth(0, 3, d); fc = 18000 * Math.exp(-d / 55) + 700; if (lat * lat < 0.6 && dx * -Math.sin(e.yaw) + dz * -Math.cos(e.yaw) < 0) fc *= 0.65; }
    if (o.nuevo) { o.g.gain.setValueAtTime(0, t); o.g.gain.linearRampToValueAtTime(v, t + o.nuevo); if (o.pan) o.pan.pan.value = pn; o.f.frequency.value = fc; o.nuevo = 0; o.desde = t + 0.1; } else if (t > (o.desde || 0)) { o.g.gain.setTargetAtTime(v, t, 0.12); o.pan?.pan.setTargetAtTime(pn, t, 0.12); o.f.frequency.setTargetAtTime(fc, t, 0.12); }
  }
  // Bucle con volumen gobernable (cabina, alarma)
  async bucle(id, vol, a = this.cine) { if (!this.listo) return { nivel() {}, parar() {} }; const b = await this.buf(id); if (!b) return { nivel() {}, parar() {} }; const c = this.ctx, s = c.createBufferSource(), g = c.createGain(); s.buffer = b; s.loop = true; s.loopStart = 0.05; s.loopEnd = b.duration - 0.05; g.gain.value = 0; s.connect(g); g.connect(a); s.start(); g.gain.setTargetAtTime(vol, c.currentTime, 0.4); return { nivel: (v, t = 0.3) => g.gain.setTargetAtTime(v, c.currentTime, t), parar: (t = 0.2) => { g.gain.setTargetAtTime(0, c.currentTime, t); s.stop(c.currentTime + t * 6); } }; }
  // Lecho continuo: tramos de distinto punto del archivo, a distinta velocidad, que se funden entre sí
  async tramo(k, id) {
    const L = this.lechos[k]; L.t = 6; const b = await this.buf(id); if (!b) { L.t = 1e9; return; } const c = this.ctx, s = c.createBufferSource(), g = c.createGain(), pan = c.createStereoPanner?.(), vel = az(0.9, 1.08), largo = Math.min(az(9, 17), b.duration / vel - 0.4), desde = Math.random() * Math.max(0, b.duration - largo * vel - 0.2), t = c.currentTime, F = 3; s.buffer = b; s.playbackRate.value = vel; g.gain.setValueAtTime(0, t); const n = 24, cv = (f) => Float32Array.from({ length: n }, (_, i) => Math.sin((f ? i : n - 1 - i) / (n - 1) * Math.PI / 2)); g.gain.setValueCurveAtTime(cv(1), t, F); g.gain.setValueCurveAtTime(cv(0), t + largo - F, F); s.connect(g); if (pan) { pan.pan.value = az(-0.35, 0.35); g.connect(pan); pan.connect(L.g); } else g.connect(L.g); s.start(t, desde); s.stop(t + largo + 0.05); L.t = largo - F;
  }
  nivelar(k, v, t = 1.5) { const L = this.lechos[k]; if (Math.abs(L.v - v) > 0.01) { L.v = v; L.g.gain.setTargetAtTime(v, this.ctx.currentTime, t); } }
  callar(v, t = 0.3) { if (this.listo) this.mundo.gain.setTargetAtTime(v ? 0 : 1, this.ctx.currentTime, t); }
  apagar(b) { this.filtro?.frequency.setTargetAtTime(b ? 520 : 20000, this.ctx.currentTime, 0.12); } // cabeza bajo el agua
  pausar(b) { if (this.ctx) (b ? this.ctx.suspend() : this.ctx.resume()).catch(() => {}); }

  // j: jugador; h: hora 0..24; noche 0..1; adentro: bajo techo
  tick(dt, j, h, noche, adentro = 0) {
    if (!this.listo || this.ctx.state !== 'running') return; const e = this.oido ??= {}; e.x = j.x; e.y = j.y + j.ojos; e.z = j.z; e.yaw = j.yaw; this.apagado !== j.sub && this.apagar(this.apagado = j.sub); if ((this.uT = (this.uT || 0) - dt) < 0) { this.uT = 0.1; for (const o of this.vivos) if (o.p) this.ubicar(o); }
    // La selva respira: ratos de coro, ratos de calma y silencios en los que casi no se oye nada.
    if ((this.faseT -= dt) < 0) { const r = Math.random(); this.fase = this.fase === 'silencio' ? (r < 0.75 ? 'calma' : 'coro') : this.fase === 'coro' ? (r < 0.6 ? 'calma' : 'silencio') : r < 0.42 ? 'silencio' : r < 0.8 ? 'coro' : 'calma'; this.faseT = { silencio: az(14, 40), calma: az(35, 80), coro: az(18, 45) }[this.fase]; this.prox = Math.max(this.prox, this.fase === 'silencio' ? this.faseT + az(2, 6) : az(1, 5)); }
    const meta = { silencio: 0.06, calma: 0.5, coro: 1 }[this.fase] * (1 - 0.55 * adentro); this.nivel += (meta - this.nivel) * (1 - Math.exp(-dt / 5)); this.nivelar('dia', 2.0 * this.nivel * (1 - noche)); this.nivelar('noche', 2.2 * this.nivel * noche);
    let cas = 0; if (Math.abs(j.x) < 75 && j.z < 60) for (const f of FALLS) { const d = Math.hypot(j.x - f.x, j.z + 14); cas += f.w / 6 * Math.exp(-d / 17); } this.nivelar('cascada', clamp(cas * 0.75, 0, 0.85), 0.6); const dr = grandeD(j.x, j.z), w = Math.abs(j.x) < 62 && j.z < 47 ? waterD(j.x, j.z) : dr; this.nivelar('arroyo', 0.30 * smooth(16, 1, Math.max(0, Math.min(dr, w))) * (1 - Math.min(1, cas)), 0.6);
    for (const [k, id] of [['dia', 'lecho_dia'], ['noche', 'lecho_noche'], ['cascada', 'cascada'], ['arroyo', 'arroyo']]) { const L = this.lechos[k]; if ((L.t -= dt) < 0 && L.v > 0.012) this.tramo(k, id); }
    // Ráfagas entre las hojas, cada tanto y de a una
    if ((this.hojaT -= dt) < 0) { this.hojaT = az(11, 38); this.suena('hojas', { vol: az(0.15, 0.55) * (1 - 0.6 * adentro), p: this.lugar(4, 16), dura: az(4, 9), desde: az(0, 12), sube: az(1.2, 2.6), var: 0.1 }); }
    if ((this.prox -= dt) < 0) { const alba = smooth(4.8, 5.8, h) * smooth(8.6, 7.4, h) > 0.5 || (h > 17 && h < 18.6), l = noche > 0.55 ? NOCHE : alba ? ALBA : DIA; let c; for (let i = 0; i < 6; i++) { let s = Math.random() * l.reduce((a, q) => a + q[1], 0); c = l.find((q) => (s -= q[1]) < 0) || l[0]; if (!this.ult.includes(c[0])) break; } this.ult.unshift(c[0]); this.ult.length = Math.min(this.ult.length, 3);
      const p = this.lugar(c[2], c[3]), v = c[4] * 2.6 * (1 - 0.5 * adentro); this.suena(c[0], { vol: v, p, var: 0.08 }); if (this.fase === 'coro' && Math.random() < 0.35) setTimeout(() => this.suena(c[0], { vol: v * 0.8, p: this.lugar(c[2] * 1.2, c[3]), var: 0.1 }), az(1500, 5000)); this.prox = this.fase === 'coro' ? az(2.5, 9) : az(9, 28); }
    // Pasos: dos por ciclo de la marcha
    if (j.modo === 'pie' && j.enPiso && j.ritmo > 0.4) { const f = Math.floor(j.fase / Math.PI); if (f !== this.pasoF) { this.pasoF = f; const k = clamp(j.ritmo / 5.3), ag = j.m.agua(j.x, j.z) && j.y < -0.05, id = ag ? 'paso_agua' : j.m.tabla?.(j.x, j.y, j.z) ? 'paso_madera' : elige(['paso1', 'paso2', 'paso3']); this.suena(id, { vol: (j.gacho ? 0.10 : 0.20 + 0.34 * k) * (ag ? 1.2 : 1), var: 0.12 }); } }
    if (j.modo === 'agua' && j.ritmo > 0.5) { const f = Math.floor(j.fase / (Math.PI * 2)); if (f !== this.brazo) { this.brazo = f; this.suena('brazada', { vol: 0.3, var: 0.1 }); } }
    if (this.modo !== j.modo) { if (j.modo === 'agua' && this.modo === 'pie') this.suena(j.vy < -3 ? 'chapuzon' : 'zambullida', { vol: 0.6 }); this.modo = j.modo; }
    if (j.agotado && !this.jad) { this.jad = 1; this.suena('jadeo', { vol: 0.5 }); } else if (!j.agotado) this.jad = 0;
  }
  lugar(a, b) { const e = this.oido || { x: 0, z: 0, y: 0 }, t = Math.random() * 6.283, d = az(a, b); return { x: e.x + Math.cos(t) * d, z: e.z + Math.sin(t) * d, y: e.y + az(0, 8) }; }
}
