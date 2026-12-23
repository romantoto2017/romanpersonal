// Obras: el fantasma para ubicarlas, los materiales que se ponen de a uno, los choques y lo que hace cada una cuando está lista.
import * as THREE from 'three';
import { clamp, vec } from 'selva/core.js';
import { avionLocal, CABIN } from 'selva/terrain.js';
import { plano } from './planos.js';
import { COSAS } from './datos.js';
import { DIA, horaDe } from './cielo.js';
import { forma, malla, tramo, materiales } from './formas.js';

const RADIO = 0.28, PASO = 0.45, ENCASTRA = /^(pared|paredBaja|portico|piso|techo|plataforma|empalizada|cerco)$/, ANCHO = { plataforma: 2.7, empalizada: 2.52 }, ARDE = { palo: 90, hoja: 14, tronco: 420 }, PLANTA = ['bayas', 'cacao', 'flor'];
const T_ASAR = 14, T_QUEMA = 120, T_CUERPO = 30, n1 = (v) => Math.round(v * 100) / 100;
export const T_SECAR = DIA; // un día de juego

export class Obras {
  // cb: { suelta(tipo, x, z, y), suena(id, p, vol), victimas(), explota(p) }
  constructor(w, mod, fuegos, cb) { this.w = w; this.mod = mod; this.fuegos = fuegos; this.cb = cb; this.l = []; this.previa = null; w.solido.obras = this; }
  loc(o, x, z) { const dx = x - o.x, dz = z - o.z; return [dx * o.c - dz * o.s, dx * o.s + dz * o.c]; }
  mun(o, x, y, z) { return vec(o.x + x * o.c + z * o.s, o.y + y, o.z - x * o.s + z * o.c); }

  /* ---------- Ubicar ---------- */
  elegir(id) { this.soltarPrevia(); const g = new THREE.Group(), F = forma(id, this.mod); for (const f of F) { const m = new THREE.Mesh(f.g, materiales().fantasma); m.renderOrder = 7; g.add(m); } this.w.scene.add(g); this.previa = { id, P: plano(id), g, giro: 0, ok: false }; }
  soltarPrevia() { this.previa?.g.removeFromParent(); this.previa = null; }
  // Adelante del jugador; mirando más lejos se aleja, y las piezas de construcción se encastran con las vecinas
  mover(j) {
    const q = this.previa; if (!q) return; const min = q.P.caja[3] + 1.0, d = clamp(j.ojos / Math.tan(clamp(-j.pitch, 0.16, 1.2)), min, min + 1.7); let x = j.x - Math.sin(j.yaw) * d, z = j.z - Math.cos(j.yaw) * d, yaw = j.yaw + q.giro, y = null;
    if (ENCASTRA.test(q.id)) { let mejor = 0.85; const an = ANCHO[q.id] || 2.5; for (const o of this.l) { if (!ENCASTRA.test(o.id) || Math.hypot(o.x - x, o.z - z) > 4) continue; const A = (ANCHO[o.id] || 2.5) / 2, B = an / 2; for (const [lx, lz, gi] of [[A + B, 0, 0], [-A - B, 0, 0], [A, B, 1.5708], [-A, B, 1.5708], [A, -B, 1.5708], [-A, -B, 1.5708], ...(o.id === 'piso' ? [[0, 2.48, 0], [0, -2.48, 0], [0, 1.24, 0], [0, -1.24, 0]] : [])]) { if ((q.id === 'piso' || q.id === 'techo') && gi) continue; const p = this.mun(o, lx, 0, lz), e = Math.hypot(p.x - x, p.z - z); if (e < mejor) { mejor = e; q.sx = p.x; q.sz = p.z; q.sy = o.y; q.sw = o.yaw + gi; } } } if (mejor < 0.85) { x = q.sx; z = q.sz; y = q.sy; yaw = q.sw; } }
    q.x = x; q.z = z; q.yaw = yaw; q.c = Math.cos(yaw); q.s = Math.sin(yaw); const v = this.vale(q, j, y); q.y = v.y; if (v.ok !== q.ok || !q.vez) { q.vez = 1; q.ok = v.ok; for (const m of q.g.children) m.material = v.ok ? materiales().fantasma : materiales().mal; } q.g.position.set(x, q.y, z); q.g.rotation.y = yaw;
  }
  vale(q, j, yv) {
    const { P } = q, s = this.w.solido, [x0, x1, z0, z1] = P.caja, u = P.uso, H = [], mojados = []; for (const lx of [x0, 0, x1]) for (const lz of [z0, 0, z1]) { const p = this.mun({ ...q, y: 0 }, lx * 0.85, 0, lz * 0.85); H.push(s.terreno(p.x, p.z)); mojados.push(s.agua(p.x, p.z)); }
    const min = Math.min(...H), max = Math.max(...H), centro = H[4], arriba = s.suelo(q.x, q.z, j.y + 0.75), encima = arriba > centro + 0.15; let y = yv ?? (encima ? arriba : min + (max - min) * 0.6 - 0.02), ok = true;
    if (u.bote) { ok = mojados.some(Boolean) || H.some((h, i) => this.agua(q, 5)); y = Math.max(max, u.bote.flota); } else if (u.peces) { ok = mojados[4] && centro < -0.3 && centro > -1.7; y = 0; } else if (u.sobreAgua) { ok = !(mojados[3] && mojados[5]); y = Math.max(H[3], H[5], 0.45) + 0.05; } else if (!encima && yv === null) ok = !mojados.some(Boolean) && max - min < (q.id === 'palafito' ? 1.6 : P.r > 1.6 ? 1.0 : 0.7); else ok = !mojados[4] || encima;
    const [ax, az] = avionLocal(q.x, q.z); if ((Math.abs(ax) < 2 + P.r && az > -8 - P.r && az < 10 + P.r) || (Math.hypot(q.x - CABIN.x, q.z - CABIN.z) < 5.5 + P.r && !encima) || Math.abs(y - j.y) > 3) ok = false;
    const dentro = (x, z, r) => { const [a, b] = this.loc(q, x, z); return a > x0 - r && a < x1 + r && b > z0 - r && b < z1 + r; }; if (ok && !u.sobreAgua) { for (const t of s.cercanos(q.x, q.z)) if (Math.abs(t.x - q.x) < 6 && dentro(t.x, t.z, t.r * 0.8)) { ok = false; break; } if (ok && s.rocas.some((r) => r.y + r.sy > y + 0.12 && dentro(r.x, r.z, Math.min(r.sx, r.sz) * 0.75))) ok = false; }
    if (ok && this.l.some((o) => Math.hypot(o.x - q.x, o.z - q.z) < (ENCASTRA.test(o.id) || ENCASTRA.test(q.id) ? 0.3 : 0.5) && Math.abs(o.y - y) < 0.6)) ok = false; return { ok, y };
  }
  agua(o, r) { for (let k = 1; k <= 3; k++) for (let i = 0; i < 12; i++) { const a = i * 0.5236, x = o.x + Math.cos(a) * r * k / 3, z = o.z + Math.sin(a) * r * k / 3; if (this.w.solido.agua(x, z) && this.w.solido.terreno(x, z) < -0.45) return { x, z }; } return null; }
  clavar() { const q = this.previa; if (!q?.ok) return null; const o = this.nueva(q.id, q.x, q.y, q.z, q.yaw); this.soltarPrevia(); return o; }

  /* ---------- Levantar ---------- */
  nueva(id, x, y, z, yaw, { n = {}, listo = false, e = {}, fija = false } = {}) {
    const P = plano(id), o = { id, P, x, y, z, yaw, c: Math.cos(yaw), s: Math.sin(yaw), n: { ...n }, listo, e, fija, g: new THREE.Group(), mm: [], golpes: 0 }; o.g.position.set(x, y, z); o.g.rotation.y = yaw; this.w.scene.add(o.g); this.l.push(o);
    if (!P.uso.bote && !P.uso.peces) { const r = P.r + 0.35, c = { x, z, r: Math.min(r, 3.6) }; o.claro = c; this.w.monte.claros.push(c); for (let a = -r; a <= r; a += 0.8) for (let b = -r; b <= r; b += 0.8) { const [X, Z] = [x + a, z + b]; if (Math.hypot(a, b) < r + 0.4) this.w.campo.despejar(X, y, Z, 0.45); } this.w.campo.ultima = null; }
    for (const f of forma(id, this.mod)) { if (listo) { const m = malla(f.g, f.material); o.g.add(m); o.mm.push({ f, m }); continue; } const m = malla(tramo(f.g, 0, 0), f.material), v = new THREE.Mesh(tramo(f.g, 0, f.idx), materiales().fantasma); v.renderOrder = 7; m.castShadow = false; o.g.add(m, v); o.mm.push({ f, m, v }); }
    if (listo) this.empezarUso(o); else this.refrescar(o); return o;
  }
  refrescar(o) { for (const { f, m, v } of o.mm) { const u = o.n[f.mat] || 0; let fin = 0; if (u) for (const [q, i] of f.de) if (q <= u) fin = i; m.geometry.setDrawRange(0, fin); m.visible = fin > 0; v.geometry.setDrawRange(fin, f.idx - fin); v.visible = fin < f.idx; } }
  falta(o) { return Object.entries(o.P.costo).map(([k, n]) => [k, n - (o.n[k] || 0), n]).filter((q) => q[1] > 0); }
  avance(o) { let a = 0, b = 0; for (const k in o.P.costo) { a += o.n[k] || 0; b += o.P.costo[k]; } return a / b; }
  poner(o, k) { o.n[k] = (o.n[k] || 0) + 1; this.refrescar(o); if (!this.falta(o).length) { o.listo = true; for (const { m, v } of o.mm) { v.removeFromParent(); m.castShadow = true; } this.empezarUso(o); this.w.rehacerSombras(); return true; } return false; }
  quitar(o, devuelve) { this.l.splice(this.l.indexOf(o), 1); o.g.removeFromParent(); this.fuegos.apagar(o.f); for (const c of o.dejado || []) c.removeFromParent(); const i = this.w.monte.claros.indexOf(o.claro); if (i >= 0) this.w.monte.claros.splice(i, 1); this.w.rehacerSombras(); if (devuelve) for (const k in o.n) for (let i = 0, n = Math.floor(o.n[k] * (o.listo ? 0.5 : 1)); i < Math.min(n, 12); i++) this.cb.suelta(k, o.x + (Math.random() - 0.5) * 1.6, o.z + (Math.random() - 0.5) * 1.6, o.y); }
  empezarUso(o) { const u = o.P.uso, e = o.e, t = this.t || 0; if (u.agua || u.peces) e.d ??= t; if (u.seca || u.huerta) e.l ??= []; if (u.fuego) { e.c ??= []; if (e.hasta > t || e.eterno) this.encender(o, 0); } if (u.trampa) e.arm ??= 1; if (u.guarda) e.n ??= 0; this.vestir(o); }

  /* ---------- Lo que se ve encima: carne colgada, brotes, pilas ---------- */
  vestir(o) {
    o.puesto?.removeFromParent(); const g = o.puesto = new THREE.Group(), u = o.P.uso, e = o.e, poner = (k, p, yaw = 0, s = 1, rx = 0, rz = 0) => { const m = this.mod.objeto(k); m.position.set(...p); m.rotation.set(rx, yaw, rz, 'YXZ'); m.scale.multiplyScalar(s); g.add(m); return m; }; o.g.add(g);
    if (u.seca) e.l.forEach((q, i) => poner(q.ya ? COSAS[q.k].secar : q.k, [u.seca[i][0], u.seca[i][1] - 0.11, u.seca[i][2]], i * 1.3, 0.9, 0, Math.PI / 2));
    if (u.fuego) (e.c || []).forEach((q, i) => { if (u.fuego.asa) poner(q.ya ? COSAS[q.k].asar : q.k, [-0.4 + i * 0.4, 0.82, 0], i, 0.85, 0, Math.PI / 2); else { const a = 0.9 + i * 1.4, r = 0.36 * Math.max(1, u.fuego.k * 0.8); poner(q.ya ? COSAS[q.k].asar : q.k, [Math.cos(a) * r, 0.16, Math.sin(a) * r], a, 0.85, 0.25); } });
    if (u.huerta) e.l.forEach((q, i) => { const c = this.crece(q); poner(q.k, [-0.9 + i * 0.6, 0.05, 0], i * 2, 0.35 + 0.95 * c); });
    if (u.guarda) { const [k] = u.guarda, n = Math.min(e.n, k === 'tronco' ? 10 : 14); for (let i = 0; i < n; i++) { if (k === 'tronco') { const f = i < 4 ? 0 : i < 7 ? 1 : i < 9 ? 2 : 3, c = i - [0, 4, 7, 9][f], N = 4 - f; poner(k, [0, 0.33 + f * 0.25, (c - (N - 1) / 2) * 0.29], 0); } else if (k === 'palo') { const m = poner(k, [((i * 7) % 5 - 2) * 0.03, 0.24 + Math.floor(i / 5) * 0.09, (i % 5 - 2) * 0.09], 0, 1); m.rotation.y = this.largoEnX(k) ? 0 : Math.PI / 2; } else { const a = i * 2.4, r = Math.sqrt(i / 14) * (k === 'hoja' ? 0.36 : 0.26); poner(k, [Math.cos(a) * r, 0.12 + i * (k === 'hoja' ? 0.012 : 0.025), Math.sin(a) * r], a, 0.8); } } }
    g.traverse((m) => { if (m.isMesh) m.castShadow = o.d === undefined || o.d < 30; });
  }
  largoEnX(k) { this.lx ??= {}; if (!(k in this.lx)) { const t = new THREE.Box3().setFromObject(this.mod.objeto(k)).getSize(vec()); this.lx[k] = t.x > t.z; } return this.lx[k]; }
  crece(q) { return clamp((this.t - q.t) / (DIA * 0.8)); }
  encender(o, dura = 1) { const q = o.P.uso.fuego; if (dura) o.e.hasta = this.t + 260 * (q.dura || 1); if (!o.f) { o.f = this.fuegos.crear(this.mun(o, 0, q.y, 0), q.k * 0.75, { humo: q.humo || (q.k < 0.5 ? 0 : 1) }); o.f.obra = o; } }

  /* ---------- Acciones ---------- */
  // La obra que se está mirando
  mira(ojo, dir) {
    let mejor = null, m = 0.80; for (const o of this.l) {
      const D = Math.hypot(o.x - ojo.x, o.z - ojo.z); if (D > o.P.r + 3.2 || Math.abs(o.y - ojo.y) > 4) continue;
      for (const h of [0.2, 0.8, 1.4]) for (const [a, b] of [[0, 0], [0, 0.7], [0.7, 0], [-0.7, 0], [0, -0.7]]) { if (o.P.r < 0.9 && (a || b)) continue; const p = this.mun(o, a * (a > 0 ? o.P.caja[1] : -o.P.caja[0]), h, b * (b > 0 ? o.P.caja[3] : -o.P.caja[2])).sub(ojo), l = p.length(), k = p.dot(dir) / l + (l < 2 ? 0.08 : 0) - (o.listo ? 0 : 0.03); if (l < 3.3 && k > m) { m = k; mejor = o; } } } return mejor;
  }
  // G: { j, cuantos, dar, sacar, tarea(dur, f, sonido), remar(o), sentar(o), decir(t), bulto(), soltarBulto() }
  acciones(o, G) {
    const l = [], u = o.P.uso, e = o.e, S = (id, v = 0.6) => this.cb.suena(id, this.mun(o, 0, 0.6, 0), v), poner = (t, i, f) => l.push({ t, i, f });
    if (!o.listo) { const k = this.falta(o).map((q) => q[0]).find((q) => G.cuantos(q) > 0); if (k) poner('Construir', 'i-construir', () => G.construir(o)); if (!Object.values(o.n).some(Boolean) || !k) poner('Quitar', 'i-cerrar', () => { this.quitar(o, true); S('juntar'); }); return l; }
    if (u.fuego) {
      if (!o.f && !e.eterno) poner('Encender', 'i-fuego', () => G.tarea(G.cuantos('encendedor') ? 0.9 : 2.6, () => { this.encender(o); S('encender'); }, 'encender')); else {
        const hecha = e.c.findIndex((q) => q.ya), cruda = ['carne', 'pescado'].find((k) => G.cuantos(k)); if (G.bulto()) poner('Tirar al fuego', 'i-fuego', () => { this.quemar(o, G.soltarBulto()); S('encender', 0.9); }); else if (hecha >= 0) poner('Sacar ' + COSAS[COSAS[e.c[hecha].k].asar].n[0].toLowerCase(), 'i-mano', () => { if (G.dar(COSAS[e.c[hecha]?.k]?.asar)) { e.c.splice(hecha, 1); this.vestir(o); } }); else if (cruda && e.c.length < (u.fuego.asa || 2) && u.fuego.k > 0.5) poner('Cocinar ' + COSAS[cruda].n[0].toLowerCase(), 'i-fuego', () => { if (G.sacar(cruda)) { e.c.push({ k: cruda, t: this.t }); this.vestir(o); S('asar', 0.7); } });
        const c = ['palo', 'hoja'].find((k) => G.cuantos(k)); if (c && !e.eterno && u.fuego.k > 0.5) poner('Avivar', 'i-' + c, () => { if (G.sacar(c)) { e.hasta = Math.min(this.t + 2400, Math.max(e.hasta, this.t) + ARDE[c]); if (o.f) o.f.v = 1.25; S('rama', 0.5); } });
      }
    }
    if (u.seca) { const h = e.l.findIndex((q) => q.ya), k = ['carne', 'pescado'].find((q) => G.cuantos(q)); if (h >= 0) poner('Descolgar', 'i-mano', () => { if (G.dar(COSAS[e.l[h]?.k]?.secar)) { e.l.splice(h, 1); this.vestir(o); } }); if (k && e.l.length < u.seca.length) poner('Colgar ' + COSAS[k].n[0].toLowerCase(), 'i-mano', () => { if (G.sacar(k)) { e.l.push({ k, t: this.t }); this.vestir(o); S('cuerear', 0.25); } }); }
    if (u.agua) { const n = this.hay(o, 200, u.agua); if (n) { if (G.j.sed < 97) poner(`Beber ×${n}`, 'i-gota', () => { this.gastar(o, 200, u.agua); G.j.sumar('sed', 28); S('beber'); }); poner('Juntar agua', 'i-mano', () => { if (G.dar('agua')) this.gastar(o, 200, u.agua); }); } }
    if (u.peces) { const n = this.hay(o, 380, u.peces); if (n) poner(`Sacar pescado ×${n}`, 'i-mano', () => { if (G.dar('pescado')) this.gastar(o, 380, u.peces); }); }
    if (u.huerta) { const h = e.l.findIndex((q) => this.crece(q) >= 1), k = PLANTA.find((q) => G.cuantos(q)); if (h >= 0) poner('Cosechar', 'i-mano', () => { const q = e.l[h]; let n = 0; while (n < 3 && G.dar(q.k)) n++; if (n) { e.l.splice(h, 1); this.vestir(o); } }); if (k && e.l.length < u.huerta) poner('Plantar ' + COSAS[k].n[0].toLowerCase(), 'i-hoja', () => { if (G.sacar(k)) { e.l.push({ k, t: this.t }); this.vestir(o); S('hojas', 0.4); } }); }
    if (u.guarda) { const [k, max] = u.guarda, c = COSAS[k].n[1].toLowerCase(); if (G.cuantos(k) && e.n < max) poner(`Guardar ${c}`, 'i-mano', () => { let n = 0; while (e.n < max && G.sacar(k)) { e.n++; n++; } if (n) { this.vestir(o); S(k === 'tronco' ? 'rama' : 'juntar'); } }); if (e.n) poner(`Sacar ${c} ×${e.n}`, 'i-mano', () => { let n = 0; while (e.n && n < (k === 'tronco' ? 1 : 10) && G.dar(k)) { e.n--; n++; } if (n) this.vestir(o); }); }
    if (u.trampa && !e.arm) poner('Armar', 'i-construir', () => G.tarea(1.4, () => { e.arm = 1; this.disparada(o); }, 'construir'));
    if (u.trampa && e.pre) poner('Sacar presa', 'i-cuchilla', () => G.tarea(1.4, () => { while (e.pre-- > 0) G.dar('carne'); G.dar('cuero'); delete e.pre; }, 'cuerear'));
    if (u.bote) poner('Subir', 'i-remo', () => G.remar(o)); if (u.sienta) poner('Sentarse', 'i-agacha', () => G.sentar(o)); if (u.hora) poner('Ver la hora', 'i-lupa', () => { const h = horaDe(this.t); G.decir(h > 6 && h < 18 ? `${Math.floor(h)}:${String(Math.floor(h % 1 * 4) * 15).padStart(2, '0')}` : 'Sin sol'); });
    return l;
  }
  hay(o, cada, max) { return Math.min(max, Math.floor((this.t - o.e.d) / cada)); }
  gastar(o, cada, max) { const n = this.hay(o, cada, max); o.e.d = Math.max(o.e.d, this.t - n * cada) + cada; }
  // Un cuerpo al fuego: a los 30 segundos quedan los huesos
  quemar(o, m) { o.e.cu = this.t; if (!m) return; o.dejado = [m]; this.w.scene.add(m); m.position.copy(this.mun(o, 0, o.P.uso.fuego.y + 0.12, 0)); m.rotation.set(0, o.yaw + 0.6, 0); m.scale.setScalar(1); m.visible = true; o.cuerpo = m; if (o.f) { o.f.k *= 1.35; o.e.hasta = Math.max(o.e.hasta || 0, this.t + 60); } }

  /* ---------- Trampas ---------- */
  disparada(o) { const t = o.P.uso.trampa; if (t.tipo === 'peso') { const f = o.mm.find((q) => q.f.mat === 'tronco'); f.m.position.y = o.e.arm ? 0 : -1.62; } if (t.tipo === 'chica') o.g.rotation.z = o.e.arm ? 0 : 0.05; if (t.tipo === 'fuego') o.g.visible = !!o.e.arm; }
  trampas(o, dt) {
    const t = o.P.uso.trampa, e = o.e; if (o.vez === undefined) { o.vez = 1; this.disparada(o); } if (!e.arm) return;
    if (t.tipo === 'chica') { o.dt = (o.dt || 0) + dt; if (o.dt > 20) { o.dt = 0; if (o.d > 14 && Math.random() < 0.028 * (t.prob || 1)) { e.arm = 0; e.pre = 1; this.disparada(o); } } return; }
    for (const v of this.cb.victimas()) { if (Math.abs(v.y - o.y) > 1.4) continue; const [a, b] = this.loc(o, v.x, v.z); if (Math.abs(a) > t.r[0] || Math.abs(b) > t.r[1]) continue; if (t.tipo === 'pincha') { if ((v.pincha || 0) < this.t) { v.pinchar(this.t + 1.2); v.herir(t.d, o); this.cb.suena('carne', this.mun(o, 0, 0.5, 0), 0.8); } continue; } e.arm = 0; this.disparada(o); if (t.tipo === 'peso') { v.herir(t.d, o); this.cb.suena('arbol_cae', this.mun(o, 0, 0.5, 0), 0.7); } else { this.cb.explota(this.mun(o, 0, 0.1, 0)); this.quitar(o); } return; }
  }

  /* ---------- Choques ---------- */
  suelo(x, z, y, h) { for (const o of this.l) { if (!o.listo || !o.P.pisos.length || Math.abs(o.x - x) > 4.5 || Math.abs(o.z - z) > 4.5) continue; const [a, b] = this.loc(o, x, z); for (const [x0, x1, z0, z1, y0, y1] of o.P.pisos) if (a > x0 && a < x1 && b > z0 && b < z1) { const k = o.y + y0 + (y1 - y0) * (b - z0) / (z1 - z0); if (k <= y && k > h) h = k; } } return h; }
  choque(p, alto) {
    for (const o of this.l) {
      if (!o.listo || !o.P.cajas.length || Math.abs(o.x - p.x) > 5 || Math.abs(o.z - p.z) > 5) continue; let [x, z] = this.loc(o, p.x, p.z); const a = x, b = z, y = p.y - o.y;
      for (const [x0, x1, z0, z1, y0, y1] of o.P.cajas) { if (y + alto < y0 || y + PASO > y1) continue; const A = x0 - RADIO, B = x1 + RADIO, C = z0 - RADIO, D = z1 + RADIO; if (x <= A || x >= B || z <= C || z >= D) continue; const q = [x - A, B - x, z - C, D - z], k = q.indexOf(Math.min(...q)); if (k === 0) x = A; else if (k === 1) x = B; else if (k === 2) z = C; else z = D; }
      if (x !== a || z !== b) { p.x = o.x + x * o.c + z * o.s; p.z = o.z - x * o.s + z * o.c; }
    }
  }
  // Qué tan bueno es el techo que hay acá: 0 nada, 1 una casa
  techo(x, z, y) { let m = 0; for (const o of this.l) { const t = o.listo && o.P.uso.techo; if (!t || Math.abs(o.x - x) > 4 || Math.abs(o.z - z) > 4 || y < o.y - 0.6) continue; const [a, b] = this.loc(o, x, z); if (a > t[0] && a < t[1] && b > t[2] && b < t[3]) m = Math.max(m, o.P.uso.cama || 0.4); } return m; }
  cama(x, z) { return this.l.find((o) => o.listo && o.P.uso.cama && Math.hypot(o.x - x, o.z - z) < 1.9); }
  // Un hachazo sobre la obra que se mira: a los seis se desarma y devuelve la mitad
  golpe(o) { if (o.fija) return false; if (++o.golpes >= 6) { this.quitar(o, true); this.cb.suena('arbol_cae', this.mun(o, 0, 0.5, 0), 0.5); } return true; }

  tick(dt, j) {
    this.t = j.tiempo; for (const o of [...this.l]) {
      o.d = Math.hypot(o.x - j.x, o.z - j.z); o.g.visible = o.d < 100 && !(o.P.uso.trampa?.tipo === 'fuego' && !o.e.arm); if (!o.listo) { for (const q of o.mm) if (q.v && q.f.idx > q.v.geometry.drawRange.start) q.v.visible = o.d < 40; continue; } const u = o.P.uso, e = o.e;
      if (u.trampa) this.trampas(o, dt); let cambia = false;
      if (u.fuego && o.f) {
        if (e.eterno) { if (o.apagada) { this.fuegos.apagar(o.f); o.f = null; } } else if (this.t > e.hasta) { this.fuegos.apagar(o.f); o.f = null; } for (let i = e.c.length - 1; i >= 0; i--) { const q = e.c[i], v = this.t - q.t; if (!q.ya && v > T_ASAR) { q.ya = 1; cambia = true; } if (v > T_QUEMA) { e.c.splice(i, 1); cambia = true; } }
        if (e.cu) { const v = this.t - e.cu; if (o.cuerpo) { o.cuerpo.scale.set(1, clamp(1 - v / T_CUERPO * 0.55, 0.4, 1), 1); o.cuerpo.userData.quemar?.(clamp(v / 9)); } if (v > T_CUERPO) { e.cu = 0; o.cuerpo?.removeFromParent(); o.cuerpo = null; o.dejado = null; for (let i = 0; i < 7; i++) { const a = i * 0.9, r = 0.75 + (i % 2) * 0.25; this.cb.suelta(i < 6 ? 'hueso' : 'calavera', o.x + Math.cos(a) * r, o.z + Math.sin(a) * r, o.y); } this.cb.suena('huesos', this.mun(o, 0, 0.4, 0), 0.9); } }
      }
      if (u.seca) for (const q of e.l) if (!q.ya && (!u.rapido || o.f) && this.t - q.t > T_SECAR / (u.rapido || 1)) { q.ya = 1; cambia = true; } if (u.huerta) { const f = Math.floor((this.t % 1e6) / 40); if (f !== o.creF) { o.creF = f; cambia = e.l.length > 0; } } if (cambia) this.vestir(o);
      if (u.bote && !o.monta) { const h = this.w.solido.terreno(o.x, o.z); if (h < -0.15) { const m = Math.sin(this.t * 1.1 + o.x) * 0.018; o.y = Math.max(u.bote.flota, h + 0.3); o.g.position.y = o.y + m; o.g.rotation.x = m * 0.8; } }
    }
  }
  guardar() { return this.l.filter((o) => !o.fija).map((o) => ({ i: o.id, x: n1(o.x), y: n1(o.y), z: n1(o.z), w: n1(o.yaw), l: o.listo ? 1 : 0, n: o.n, e: o.e })); }
  cargar(l, t) { this.soltarPrevia(); for (const o of [...this.l]) if (!o.fija) this.quitar(o); this.t = t; for (const q of Array.isArray(l) ? l : []) { try { if ([q.x, q.y, q.z, q.w].every(Number.isFinite)) this.nueva(q.i, q.x, q.y, q.z, q.w, { n: q.n, listo: !!q.l, e: q.e || {} }); } catch (e) { console.warn('obra ilegible', q.i); } } }
}
