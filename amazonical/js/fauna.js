// La fauna: quién aparece, dónde vive, a qué hora sale, cómo escapa y cómo ataca.
import * as THREE from 'three';
import { T, clamp, lerp, smooth } from 'selva/core.js';
import { waterD, grandeD, CABIN, POOL, avionLocal } from 'selva/terrain.js';
import { Bicho } from './bichos.js';

// h: ambiente · n: grupo · f: frecuencia [día, noche] · v: velocidad [paseo, carrera] · ve: a cuántos metros te nota · hp: aguante · d/herida: daño y tipo de herida · cuero/carne/pescado: lo que deja
export const ESPECIES = {
  jaguar: { h: 'monte', n: [1, 1], f: [0.25, 0.4], v: [1.05, 7.4], ve: 26, hp: 78, caza: 1, d: 20, herida: 'aranazo', cuero: 1, carne: 4, voz: 'jaguar' },
  tapir: { h: 'monte', n: [1, 1], f: [0.5, 0.9], v: [0.8, 5.6], ve: 15, hp: 110, come: 1, cuero: 1, carne: 6, voz: 'resoplido' },
  pecari: { h: 'monte', n: [3, 5], f: [1, 0.4], v: [0.8, 5.8], ve: 11, hp: 48, come: 1, bravo: 5, d: 8, herida: 'mordida', cuero: 1, carne: 2, voz: 'pecari' },
  corzuela: { h: 'monte', n: [1, 2], f: [1, 0.6], v: [0.8, 8.6], ve: 19, hp: 40, come: 1, baja: 1.5, cuero: 1, carne: 3, voz: 'resoplido' },
  carpincho: { h: 'orilla', n: [2, 4], f: [1.1, 0.7], v: [0.6, 5.2], ve: 12, hp: 62, come: 1, cuero: 1, carne: 4, voz: 'grunido' },
  hormiguero: { h: 'monte', n: [1, 1], f: [0.5, 0.4], v: [0.6, 3.6], ve: 9, hp: 60, bravo: 2.2, d: 14, herida: 'aranazo', cuero: 1, carne: 3, voz: 'resoplido' },
  aguti: { h: 'monte', n: [1, 2], f: [1.1, 0.2], v: [0.7, 6.4], ve: 13, hp: 16, come: 1, cuero: 1, carne: 1, voz: 'chillido' },
  armadillo: { h: 'monte', n: [1, 1], f: [0.3, 0.9], v: [0.5, 3.4], ve: 6, hp: 26, come: 1, cuero: 1, carne: 1 },
  mapache: { h: 'orilla', n: [1, 2], f: [0.3, 1], v: [0.6, 4.4], ve: 10, hp: 24, come: 1, cuero: 1, carne: 1, voz: 'chillido' },
  tapeti: { h: 'monte', n: [1, 2], f: [0.7, 0.7], v: [0.6, 7.2], ve: 11, hp: 10, come: 1, cuero: 1, carne: 1 },
  ardilla: { h: 'tronco', n: [1, 2], f: [1, 0], v: [0.8, 3.0], ve: 11, hp: 8, cuero: 1, carne: 1, voz: 'chillido' },
  monoardilla: { h: 'tronco', n: [3, 5], f: [1.1, 0], v: [0.7, 2.6], ve: 13, hp: 14, cuero: 1, carne: 1, voz: 'monitos' },
  aullador: { h: 'tronco', n: [2, 3], f: [0.9, 0.1], v: [0.4, 1.7], ve: 12, hp: 28, cuero: 1, carne: 2 },
  perezoso: { h: 'tronco', n: [1, 1], f: [0.6, 0.5], v: [0.05, 0.09], ve: 4, hp: 26, cuero: 1, carne: 2 },
  caiman: { h: 'rio', n: [1, 2], f: [0.8, 1], v: [0.45, 5.6], ve: 15, hp: 120, embosca: 1, d: 26, herida: 'mordida', cuero: 1, carne: 4, voz: 'caiman' },
  anaconda: { h: 'orilla', n: [1, 1], f: [0.4, 0.4], v: [0.22, 0.6], ve: 7, hp: 70, pica: 2.0, d: 13, herida: 'mordida', cuero: 1, carne: 3, voz: 'vibora' },
  yarara: { h: 'monte', n: [1, 1], f: [0.5, 1], v: [0.10, 0.5], ve: 4.5, hp: 10, pica: 1.35, d: 9, herida: 'vibora', cuero: 1, carne: 1, voz: 'vibora' },
  iguana: { h: 'orilla', n: [1, 1], f: [0.9, 0], v: [0.25, 3.6], ve: 7, hp: 14, cuero: 1, carne: 1 },
  motelo: { h: 'monte', n: [1, 1], f: [0.7, 0.1], v: [0.09, 0.16], ve: 5, hp: 60, come: 1, cuero: 0, carne: 2 },
  rana: { h: 'orilla', n: [1, 3], f: [0.9, 0.6], v: [0, 0], ve: 1.6, hp: 1 },
  guacamayo: { h: 'aire', n: [2, 4], f: [0.9, 0], v: [9.5, 11], ve: 14, hp: 8, carne: 1, voz: 'guacamayos' },
  guacamayoazul: { h: 'aire', n: [2, 2], f: [0.7, 0], v: [9.5, 11], ve: 14, hp: 8, carne: 1, voz: 'guacamayos' },
  tucan: { h: 'aire', n: [1, 2], f: [0.8, 0], v: [7.5, 9], ve: 13, hp: 8, carne: 1, voz: 'tucan' },
  arpia: { h: 'aire', n: [1, 1], f: [0.3, 0], v: [9, 12], ve: 18, hp: 20, plane: 1, carne: 1 },
  garza: { h: 'vado', n: [1, 2], f: [1, 0.1], v: [0.35, 8], ve: 16, hp: 10, carne: 1, voz: 'aleteo' },
  paujil: { h: 'monte', n: [1, 3], f: [0.9, 0.1], v: [0.5, 7.5], ve: 12, hp: 14, come: 1, carne: 2, voz: 'aleteo' },
  pirana: { h: 'rio', n: [5, 8], f: [0.8, 0.8], v: [0.5, 3.4], ve: 9, hp: 4, muerde: 1, d: 3, herida: 'mordida', pescado: 1 },
  paiche: { h: 'rio', n: [1, 1], f: [0.6, 0.6], v: [0.5, 3], ve: 4, hp: 60, pescado: 4 },
  raya: { h: 'vado', n: [1, 1], f: [0.6, 0.6], v: [0.15, 1.6], ve: 1.2, hp: 18, pisada: 0.75, d: 10, herida: 'picadura', pescado: 1 },
  delfin: { h: 'rio', n: [1, 2], f: [0.7, 0.3], v: [1.6, 3.6], ve: 0, hp: 90, asoma: 1, voz: 'chapuzon' },
  tarantula: { h: 'monte', n: [1, 1], f: [0.2, 0.9], v: [0.06, 0.35], ve: 1.4, hp: 3, pica: 0.55, d: 2, herida: 'picadura' },
  morpho: { h: 'bajo', n: [1, 3], f: [1.2, 0], v: [1.3, 2.4], ve: 1.5, hp: 1 },
};
const CUPO = { 0: 15, 1: 20, 2: 26 }[T.efectos] ?? 15, UP = new THREE.Vector3(0, 1, 0), azar = (a, b) => a + Math.random() * (b - a), giro = (a) => Math.atan2(Math.sin(a), Math.cos(a)), TIERRA = new Set(['monte', 'orilla']);
const _f = new THREE.Vector3(), _u = new THREE.Vector3(), _p = new THREE.Vector3(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3();

export class Fauna {
  // cb: { ataque(a), suena(id, p, vol), sangre(p) }
  constructor(w, geos, cb) {
    Object.assign(this, { w, geos, cb, l: [], libres: {}, t: 0, noche: 0, quieta: false }); const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(0,0,0,.62)'); g.addColorStop(0.55, 'rgba(0,0,0,.34)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64);
    const t = new THREE.CanvasTexture(c); this.som = new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, fog: false }), 40); this.som.frustumCulled = false; this.som.renderOrder = 0; w.scene.add(this.som);
  }
  suelo(x, z, y = 40) { return this.w.solido.suelo(x, z, y); }
  /* ---------- Ambientes ---------- */
  sirve(h, x, z) {
    const valle = Math.abs(x) < 62 && z < 47; if (valle && z < -8) return false; if (Math.hypot(x - CABIN.x, z - CABIN.z) < 9) return false; if (h === 'aire' || h === 'bajo') return true; const [ax, az] = avionLocal(x, z); if (Math.abs(ax) < 4.5 && az > -9 && az < 12) return false;
    const d = waterD(x, z), g = grandeD(x, z); if (h === 'monte' || h === 'tronco') return d > 2; if (h === 'orilla') return d > 0.5 && d < 8; if (h === 'vado') return d < -0.25 && d > -2.6 && g < 1; return g < -2.2 && g > -26;
  }
  anda(a, x, z) { // ¿puede pisar ahí?
    const h = a.c.h, valle = Math.abs(x) < 62 && z < 47; if (valle && z < -10 && h !== 'aire') return false; if (Math.hypot(x - CABIN.x, z - CABIN.z) < 6) return false; const d = waterD(x, z); if (h === 'rio') return grandeD(x, z) < (a.est === 'ataca' ? 2.6 : -0.9); if (h === 'vado') return d < 0.4 && d > -3.4; if (a.e.id === 'anaconda' || a.e.id === 'carpincho') return d > -1.6; return d > 0.25;
  }
  /* ---------- Nacer y borrar ---------- */
  brotar(j, cerca) {
    const no = this.noche > 0.5 ? 1 : 0, cand = Object.entries(ESPECIES).filter(([id, c]) => c.f[no] > 0 && this.geos[id] && this.l.filter((a) => a.e.id === id).length < Math.max(1, c.n[0]) && !(this.ult?.[id] > this.t)); if (!cand.length) return;
    let s = cand.reduce((q, [, c]) => q + c.f[no], 0) * Math.random(), id = cand[0][0]; for (const [k, c] of cand) if ((s -= c.f[no]) <= 0) { id = k; break; }
    const c = ESPECIES[id]; for (let i = 0; i < 14; i++) { const an = Math.random() * 6.28, d = c.h === 'aire' ? azar(50, 80) : azar(cerca ? 24 : 40, id === 'morpho' || c.v[1] < 1 ? 34 : 70) * (c.v[1] < 1 || id === 'morpho' ? 0.62 : 1), x = j.x + Math.cos(an) * d, z = j.z + Math.sin(an) * d; if (this.sirve(c.h, x, z)) { this.poner(id, x, z); (this.ult ??= {})[id] = this.t + (c.caza ? azar(280, 520) : azar(40, 110)); return; } }
  }
  poner(id, x, z, n) {
    const c = ESPECIES[id], e = this.geos[id], k = n ?? Math.round(azar(...c.n)); let guia = null; const out = [];
    for (let i = 0; i < k && this.l.length < CUPO + 8; i++) {
      const b = this.libres[id]?.pop() || new Bicho(e), a = { e, c, b, p: new THREE.Vector3(x + (i ? azar(-2.5, 2.5) : 0) * (e.e + 0.3), 0, z + (i ? azar(-2.5, 2.5) : 0) * (e.e + 0.3)), yaw: Math.random() * 6.28, est: 'quieto', t: azar(1, 6), v: 0, hp: c.hp, rumbo: 0, pien: Math.random() * 0.3, guia, resta: { cuero: c.cuero || 0, carne: c.carne || 0, pescado: c.pescado || 0 }, enf: 0, alt: 0, esc: i ? azar(0.86, 1) : azar(0.95, 1.06) }; a.rumbo = a.yaw;
      if (c.h === 'tronco' && !this.trepar(a)) continue; b.muerto = 0; b.boca = b.come = b.nariz = b.mira = 0; b.m.material = e.mat; b.rastro.length = 0; b.m.scale.setScalar(a.esc); if (c.h === 'aire') { a.est = 'vuela'; a.t = azar(12, 30); a.p.y = this.suelo(a.p.x, a.p.z) + azar(17, 27); a.yaw = a.rumbo = Math.atan2(this.jx - x, this.jz - z) + azar(-0.6, 0.6); } else if (c.h === 'rio') a.p.y = -azar(0.5, 1.4); else if (c.h === 'bajo') { a.est = 'vuela'; a.p.y = this.suelo(a.p.x, a.p.z) + 1.4; } else if (c.h !== 'tronco') a.p.y = this.suelo(a.p.x, a.p.z);
      guia ??= a; this.l.push(a); this.w.scene.add(b.m); out.push(a);
    }
    return out;
  }
  trepar(a, evita) { const L = [...this.w.solido.cercanos(a.p.x, a.p.z)].filter((t) => t.r > 0.13 && !t.palma && t !== evita && Math.hypot(t.x - a.p.x, t.z - a.p.z) < 14 && t.h > 4); if (!L.length) return false; a.tr = L[Math.floor(Math.random() * L.length)]; a.ang = Math.random() * 6.28; a.alt = azar(1.8, Math.min(8, a.tr.h * 0.7)); a.sube = 1; return true; }
  sacar(a) { a.b.m.removeFromParent(); (this.libres[a.e.id] ??= []).push(a.b); this.l.splice(this.l.indexOf(a), 1); }
  vaciar() { for (const a of [...this.l]) this.sacar(a); this.ult = {}; this.mudos = {}; this.lleno = false; }

  tick(dt, j, noche) {
    this.t += dt; this.noche = noche; this.jx = j.x; this.jz = j.z; this.j = j; if (!this.lleno) { this.lleno = true; for (let i = 0; i < 9; i++) this.brotar(j, true); }
    if ((this.tb = (this.tb || 0) - dt) < 0) { this.tb = 1.6; if (this.l.length < CUPO) this.brotar(j, false); }
    let n = 0; for (const a of [...this.l]) {
      const dx = j.x - a.p.x, dz = j.z - a.p.z, d = Math.hypot(dx, dz); a.d = d; if (d > (a.c.h === 'aire' ? 130 : 96) || a.fuera || (noche > 0.6 && !a.c.f[1] && d > 38 && a.est !== 'muerto')) { this.sacar(a); continue; }
      if (a.est === 'muerto') this.yacer(a, dt); else { a.enf = Math.max(0, a.enf - dt); if ((a.pien -= dt) < 0) { a.pien = 0.18 + Math.random() * 0.1; this.pensar(a, j, d, dx, dz); } this.mover(a, dt, j, d); }
      const ver = a.e.lista && d < 30 + 45 * a.e.e; a.b.m.visible = ver; if (!ver) continue; a.b.vel = a.v / a.esc; a.b.animar(dt);
      if (n < 40 && !a.e.nada && a.c.h !== 'tronco' && a.e.alto > 0.03 && d < 45) { const y = a.sy ?? a.p.y, al = clamp(1 - (a.p.y - y) / 3); if (al > 0 && !(a.c.h === 'rio')) { const r = a.e.sierpe ? 0 : a.e.e * 0.82, an = Math.max(a.e.medio * 1.9, a.e.pata * 0.5 || 0); if (r) { _u.copy(a.nor || UP); _f.set(Math.sin(a.yaw), 0, Math.cos(a.yaw)); const X = _p.crossVectors(_u, _f).normalize(); _f.crossVectors(X, _u); _m.makeBasis(X, _u, _f); _q.setFromRotationMatrix(_m); this.som.setMatrixAt(n++, _m.compose(_p.set(a.p.x, y + 0.03, a.p.z), _q, _s.set(an * al, 1, r * al))); } } }
    }
    this.som.count = n; this.som.instanceMatrix.needsUpdate = true;
  }

  /* ---------- Decisiones, unas cinco por segundo ---------- */
  pensar(a, j, d, dx, dz) {
    const c = a.c, ve = c.ve * (j.gacho ? 0.42 : j.ritmo > 3.5 ? 1.25 : 0.82) * (j.sigilo ?? 1), hacia = Math.atan2(dx, dz), vivo = !j.muerto && !this.quieta, enAgua = j.modo === 'agua' || (this.w.solido.agua(j.x, j.z) && j.y < -0.1), alt = Math.abs(j.y - a.p.y); a.t -= 0.23; a.b.mira = d < ve * 1.4 && !a.guia ? clamp(giro(hacia - a.yaw), -1.2, 1.2) * 0.8 : a.b.mira * 0.8;
    const cambia = (est, t) => { a.est = est; a.t = t; }, huye = () => { if (a.est !== 'huye') this.voz(a, 0.8); if (a.e.vuela && a.est !== 'huye' && Math.random() < 0.7) this.cb.pluma?.(a.p); cambia('huye', azar(3.5, 6.5)); a.rumbo = hacia + Math.PI + azar(-0.7, 0.7); for (const o of this.l) if (o !== a && o.guia === (a.guia || a) && o.est !== 'huye' && o.est !== 'muerto') { o.est = 'huye'; o.t = azar(3.5, 6.5); o.rumbo = a.rumbo + azar(-0.4, 0.4); } };
    if (a.est === 'huye') { if (a.t <= 0) cambia(a.e.vuela && a.vuelo ? 'huye' : 'quieto', 2); if (a.t < 1.5 && d < ve) { a.t = 3; a.rumbo = hacia + Math.PI + azar(-0.8, 0.8); } if (a.e.vuela && d > 62) a.fuera = true; }
    else if (c.caza) { // jaguar: se acerca de costado cuando no lo mirás, se congela si lo mirás, y salta de cerca
      const mira = -(Math.sin(j.yaw) * (a.p.x - j.x) + Math.cos(j.yaw) * (a.p.z - j.z)) / Math.max(d, 0.1) > 0.82, anim = this.noche > 0.5 || j.salud < 55 || a.bravo;
      if (a.hp < c.hp * 0.35 && a.est !== 'huye') { huye(); a.t = 9; a.hp = c.hp * 0.36; }
      else if (!vivo || alt > 2.6 || enAgua) { if (a.est !== 'quieto' && a.est !== 'anda') cambia('anda', 5); this.vagar(a); }
      else if (a.est === 'ataca') { a.rumbo = hacia; if (d > 22) cambia('anda', 4); } else if (a.est === 'rodea') { a.rumbo = hacia + 1.5 * a.b.lado; if (a.t <= 0) cambia('acecha', 12); }
      else if (d < c.ve) { if (a.est !== 'acecha') { cambia('acecha', azar(14, 26)); if (Math.random() < 0.4) this.voz(a, 0.5); } a.rumbo = anim ? hacia : hacia + 1.35 * a.b.lado; a.para = mira && d > 8; if (anim && d < 8.5) { cambia('ataca', 8); this.voz(a, 1); } else if (!anim && (a.t <= 0 || d < 6)) { if (d < 6) { cambia('ataca', 6); this.voz(a, 1); } else huye(); } }
      else this.vagar(a);
    }
    else if (c.embosca) { const orilla = waterD(j.x, j.z); if (vivo && d < c.ve && (enAgua || orilla < 2.4) && alt < 2 && a.enf <= 0) { a.rumbo = hacia; if (d < 5.2 && a.est !== 'ataca') { cambia('ataca', 1.6); this.voz(a, 1); } else if (a.est !== 'ataca') cambia('acecha', 2); if (a.est === 'ataca' && a.t <= 0) { a.enf = 5; cambia('anda', 5); a.rumbo = hacia + Math.PI; } } else if (a.est === 'ataca' || a.est === 'acecha') cambia('anda', 4); else this.vagar(a, 0.4); }
    else if (c.pica) { if (vivo && d < c.pica + 0.25 && alt < 1.2 && a.enf <= 0) { a.est = 'pica'; a.t = 0.6; a.yaw = a.rumbo = hacia; a.enf = 3.2; a.dio = false; this.voz(a, 0.9); } else if (d < ve && a.est !== 'pica') { a.rumbo = a.enf > 0 || c.d < 5 ? hacia + Math.PI : a.yaw; if (a.est !== 'alerta') cambia('alerta', 3); a.yaw += clamp(giro(hacia - a.yaw), -0.3, 0.3) * (c.d < 5 ? 0 : 1); } else if (a.est === 'pica') { if (a.t <= 0) cambia('anda', 3); } else this.vagar(a, 0.65); }
    else if (c.muerde) { const presa = vivo && enAgua && d < c.ve && (j.sangra || j.salud < 45 || a.bravo); if (presa) { a.rumbo = hacia + azar(-0.5, 0.5); if (a.est !== 'ataca') cambia('ataca', 5); } else if (d < 2.2) { cambia('huye', 1.2); a.rumbo = hacia + Math.PI; } else { if (a.est === 'ataca') cambia('anda', 2); this.vagar(a, 0.15); } }
    else if (c.pisada) { if (vivo && enAgua && d < c.pisada && a.enf <= 0 && j.y < a.p.y + 0.9) { a.enf = 6; this.cb.ataque(a); huye(); } else this.vagar(a, 0.8); }
    else if (a.est === 'ataca') { a.rumbo = hacia; if (a.t <= 0 || d > 14 || !vivo || enAgua || alt > 2) { cambia('huye', 3); a.rumbo = hacia + Math.PI; } }
    else if (c.bravo && vivo && !enAgua && alt < 1.5 && (d < c.bravo * (j.gacho ? 0.5 : 0.8) || a.bravo)) { cambia('ataca', 5); a.bravo = 0; this.voz(a, 1); for (const o of this.l) if (o.guia === a && o.est !== 'muerto' && Math.random() < 0.6) { o.est = 'ataca'; o.t = 5; } }
    else if (c.h === 'aire') { if (a.est === 'posado') { if (a.t <= 0 || d < 9) { if (d < 30 && Math.random() < 0.5) this.cb.pluma?.(a.p); cambia('vuela', azar(16, 34)); a.rumbo = Math.random() * 6.28; this.voz(a, 0.8); } } else if (a.est === 'vuela') { if (a.guia && a.guia.est !== 'muerto' && this.l.includes(a.guia)) { const g = a.guia; a.rumbo = Math.atan2(g.p.x - a.p.x + 2 * Math.sin(this.l.indexOf(a) * 2.4), g.p.z - a.p.z + 2 * Math.cos(this.l.indexOf(a) * 2.4)); a.cuesta = g.p.y; if (g.est === 'posado' || g.est === 'baja') { a.est = 'baja'; a.palma = this.palma(a); a.t = 12; } } else { if (d > 60) a.rumbo = hacia + azar(-0.5, 0.5); else a.rumbo += azar(-0.35, 0.35); if (a.t <= 0 && !c.plane) { a.palma = this.palma(a); a.palma ? cambia('baja', 14) : cambia('vuela', 14); } } if (Math.random() < 0.02) this.voz(a, 0.85); } else if (a.est === 'baja') { const P = a.palma; if (!P || a.t <= 0) cambia('vuela', 20); else a.rumbo = Math.atan2(P.x - a.p.x, P.z - a.p.z); } }
    else if (c.h === 'bajo') { if (a.est === 'posado') { if (a.t <= 0 || d < 1.6) cambia('vuela', azar(8, 20)); } else { a.rumbo += azar(-0.9, 0.9); if (d > 30) a.rumbo = hacia; if (a.t <= 0) cambia('posado', azar(3, 9)); } }
    else if (a.e.salta) { if (d < c.ve || a.t <= 0) { if (a.b.salto <= 0) { a.b.salto = 0.001; a.yaw = a.rumbo = (d < c.ve ? hacia + Math.PI : a.yaw) + azar(-0.6, 0.6); a.dist = d < c.ve ? 0.55 : 0.22; } a.t = azar(4, 14); } }
    else if (c.h === 'tronco') { if (d < ve && a.est !== 'trepa') { cambia('trepa', azar(3, 6)); a.sube = 1; a.ang = Math.atan2(-dx, -dz) + azar(-0.5, 0.5); if (c.v[1] > 0.5) this.voz(a, 0.6); } else if (a.t <= 0) { a.est === 'quieto' ? cambia('anda', azar(2, 5)) : cambia('quieto', azar(2, 9)); a.sube = a.alt > Math.min(9, a.tr.h * 0.75) ? -1 : a.alt < 1.4 ? 1 : Math.random() < 0.5 ? 1 : -1; } }
    else if (c.asoma) { this.vagar(a, 0); if (a.t <= 0) a.t = azar(5, 9); }
    else if (ve > 0 && d < ve && alt < 8) huye(); else this.vagar(a, 0.5);
    if (['anda', 'huye', 'acecha', 'ataca', 'rodea', 'alerta'].includes(a.est) && c.h !== 'tronco' && c.h !== 'aire' && !a.vuelo) this.esquivar(a);
  }
  vagar(a, quieto = 0.45) { if (a.t > 0 && (a.est === 'anda' || a.est === 'quieto')) return; const g = a.guia; if (Math.random() < quieto) { a.est = 'quieto'; a.t = azar(3, 10); a.masca = a.c.come && Math.random() < 0.75; } else { a.est = 'anda'; a.t = azar(3, 9); a.rumbo = g && this.l.includes(g) && g.est !== 'muerto' && Math.hypot(g.p.x - a.p.x, g.p.z - a.p.z) > 3 ? Math.atan2(g.p.x - a.p.x, g.p.z - a.p.z) + azar(-0.4, 0.4) : a.yaw + azar(-1.4, 1.4); } }
  esquivar(a) {
    const L = Math.max(0.9 + a.e.e * 0.6, a.v * 0.45), P = [...this.w.solido.cercanos(a.p.x, a.p.z)].filter((t) => Math.abs(t.x - a.p.x) < L + 1.5 && Math.abs(t.z - a.p.z) < L + 1.5), y = a.p.y;
    for (const o of [0, 0.5, -0.5, 1, -1, 1.7, -1.7, 2.5, -2.5]) { const r = a.rumbo + o, x = a.p.x + Math.sin(r) * L, z = a.p.z + Math.cos(r) * L; if (!this.anda(a, x, z) || P.some((t) => Math.hypot(t.x - x, t.z - z) < t.r + 0.25 + a.e.medio)) continue; if (!a.e.nada && a.c.h !== 'rio' && Math.abs(this.w.solido.terreno(x, z) - y) > L * 0.95 + 0.3) continue; a.rumbo = r; return; } a.rumbo += Math.PI * 0.8;
  }
  palma(a) { const L = [...this.w.monte.troncos(a.p.x, a.p.z)].filter((t) => t.palma && Math.hypot(t.x - a.p.x, t.z - a.p.z) < 34 && Math.hypot(t.x - this.jx, t.z - this.jz) > 13); return L.length ? L[Math.floor(Math.random() * L.length)] : null; }

  /* ---------- Movimiento ---------- */
  mover(a, dt, j, d) {
    const { c, b, p, e } = a, corre = a.est === 'huye' || a.est === 'ataca' || (a.est === 'trepa' && c.h === 'tronco'); let v = a.est === 'quieto' || a.est === 'posado' || a.est === 'pica' || a.est === 'alerta' ? (a.est === 'alerta' && c.d < 5 ? c.v[1] : 0) : corre ? c.v[1] : a.est === 'acecha' ? (c.embosca ? 1.7 : a.para ? 0 : 1.5) : a.est === 'rodea' ? c.v[1] * 0.5 : c.v[0];
    if (this.frenar) v = 0; b.come += ((a.est === 'quieto' && a.masca ? (c.baja || 1) : 0) - b.come) * (1 - Math.exp(-2.4 * dt)); b.nariz += ((a.est === 'acecha' ? 0.25 : 0) - b.nariz) * (1 - Math.exp(-4 * dt));
    if (c.h === 'tronco') return this.enTronco(a, dt, v); if (e.salta) return this.saltito(a, dt);
    const acel = corre ? 5 : 2.2; a.v += (v - a.v) * (1 - Math.exp(-acel * dt)); const gir = (corre ? 4.2 : 1.9) * (e.sierpe ? 0.7 : 1) * (c.h === 'aire' ? 0.32 : 1), g = giro(a.rumbo - a.yaw); a.yaw += clamp(g, -gir * dt, gir * dt); if (Math.abs(g) > 1.3 && !corre && !e.sierpe && c.h !== 'aire') a.v *= 1 - 0.9 * dt; _f.set(Math.sin(a.yaw), 0, Math.cos(a.yaw));
    const nx = p.x + _f.x * a.v * dt, nz = p.z + _f.z * a.v * dt; if (c.h === 'aire' || a.vuelo || c.h === 'bajo' || this.anda(a, nx, nz)) { p.x = nx; p.z = nz; } else { a.rumbo = a.yaw + Math.PI * 0.7; a.v *= 0.5; }
    if (c.h === 'aire' || e.vuela) { if (this.vuelo(a, dt, corre)) return; } else if (c.h === 'bajo') { const y = this.suelo(p.x, p.z, p.y + 1) + (a.est === 'posado' ? 0.03 : 1.2 + 0.7 * Math.sin(this.t * 0.7 + b.t)); p.y += (Math.max(y, waterD(p.x, p.z) < 0 ? 1 : -9) - p.y) * (1 - Math.exp(-2.5 * dt)) + (a.est === 'posado' ? 0 : Math.sin(b.t * 9) * 0.35 * dt); b.quieto = a.est === 'posado'; b.poner(p, _f, UP); return; }
    if (!e.sierpe && c.h !== 'rio' && !e.nada && !c.pisada) for (const t of this.w.solido.cercanos(p.x, p.z)) { const x = p.x - t.x, z = p.z - t.z, q = Math.hypot(x, z), m = t.r + e.medio + 0.05; if (q < m && q > 1e-3) { p.x = t.x + x / q * m; p.z = t.z + z / q * m; } }
    if (c.h === 'rio') { const pi = this.w.solido.terreno(p.x, p.z); let y; if (c.embosca) y = pi > -0.42 ? pi : a.est === 'ataca' ? -0.22 : -0.27 + 0.012 * Math.sin(this.t * 1.1 + b.t); else if (c.asoma) { const u = (a.ola = (a.ola ?? Math.random() * 9) + dt) % 9; y = u < 2.2 ? -0.75 + 0.78 * Math.sin(u / 2.2 * Math.PI) : -0.95; if (u < 1 && !a.sopla && d < 45) { a.sopla = true; this.voz(a, 0.35); } if (u > 3) a.sopla = false; b.nariz = 0; a.incl = u < 2.2 ? -0.55 * Math.cos(u / 2.2 * Math.PI) : 0; } else y = a.est === 'ataca' ? clamp(j.y + 0.9, pi + 0.2, -0.15) : -0.7 - 0.5 * Math.sin(this.t * 0.2 + b.t); p.y += (Math.max(y, pi + (e.reptil ? 0 : e.alto * 0.6)) - p.y) * (1 - Math.exp(-3 * dt)); _f.y = -(a.incl || 0); _f.normalize(); b.poner(p, _f, UP); if (e.reptil && pi > -0.42) this.apoyar(a, dt); this.pegar(a, j, d, dt); return; }
    if (e.nada) { p.y = this.w.solido.terreno(p.x, p.z) + 0.05; a.sy = p.y; b.poner(p, _f, this.normal(a, 0.4)); return; }
    if (e.sierpe) { const dy = a.est === 'pica' ? Math.sin(clamp((0.6 - a.t) / 0.45) * Math.PI) : 0; if (a.est === 'pica') a.t -= dt; a.fr = (a.fr || 0) + a.v * dt; b.cab = { x: p.x + Math.cos(a.yaw) * Math.sin(a.fr * 3.2 / Math.max(0.4, e.radio * 9)) * e.radio * 1.6, z: p.z - Math.sin(a.yaw) * Math.sin(a.fr * 3.2 / Math.max(0.4, e.radio * 9)) * e.radio * 1.6, yaw: a.yaw, suelo: (x, z) => Math.max(this.w.solido.terreno(x, z), -0.03 - e.radio), alza: (a.alz = lerp(a.alz || 0, a.est === 'alerta' || a.est === 'pica' ? e.radio * 5 : 0, 1 - Math.exp(-5 * dt))) }; p.y = this.w.solido.terreno(p.x, p.z); b.boca = dy; if (dy > 0) { b.cab.x += _f.x * dy * c.pica * 0.75; b.cab.z += _f.z * dy * c.pica * 0.75; if (dy > 0.9 && !a.dio) { a.dio = true; if (d < c.pica + 0.7) this.cb.ataque(a); } } return; }
    this.apoyar(a, dt); this.pegar(a, j, d, dt);
  }
  normal(a, r) { const s = this.w.solido, x = a.p.x, z = a.p.z; return (a.nor ??= new THREE.Vector3()).set(s.terreno(x - r, z) - s.terreno(x + r, z), 2 * r, s.terreno(x, z - r) - s.terreno(x, z + r)).normalize(); }
  apoyar(a, dt) { const { p, e, b } = a, y = this.suelo(p.x, p.z, p.y + 0.8); p.y += (y - p.y) * (1 - Math.exp(-14 * dt)); a.sy = p.y; const n = this.normal(a, Math.max(0.12, e.e * 0.55)); _u.copy(n).lerp(UP, e.reptil || e.arana ? 0 : 0.45).normalize(); _f.set(Math.sin(a.yaw), 0, Math.cos(a.yaw)); _f.addScaledVector(n, -_f.dot(n)).normalize(); _u.addScaledVector(_f, -_u.dot(_f)).normalize(); b.poner(p, _f, _u); }
  pegar(a, j, d, dt) { // mordiscos y zarpazos cuando llega
    const { c, b, e } = a; const al = a.est === 'ataca'; b.boca += ((al && d < 4.5 ? 1 : 0) - b.boca) * (1 - Math.exp(-(al ? 9 : 4) * dt)); if (!al || a.enf > 0 || !c.d) return; const al2 = c.embosca ? 2.5 : c.muerde ? 0.75 : e.e * 0.75 + 0.75; if (d < al2 && Math.abs(j.y - a.p.y) < 1.9) { this.cb.ataque(a); a.enf = c.muerde ? azar(1.2, 2.6) : 2.6; if (c.caza) { a.est = 'rodea'; a.t = azar(2, 3.4); } else if (c.embosca) { a.est = 'anda'; a.t = 5; a.enf = 6; a.rumbo = a.yaw + Math.PI; } else if (c.bravo) { a.est = 'huye'; a.t = 3; a.rumbo = a.yaw + azar(-1, 1); } }
  }
  vuelo(a, dt, corre) {
    const { c, b, p, e } = a, piso = this.suelo(p.x, p.z, p.y + 1); let en = false;
    if (c.h === 'aire') {
      if (a.est === 'posado') { b.aleteo += (0 - b.aleteo) * (1 - Math.exp(-6 * dt)); a.v = 0; en = true; }
      else { let y = piso + (c.plane ? 27 : 20) + 3 * Math.sin(this.t * 0.2 + b.t); if (a.cuesta) y = a.cuesta + Math.sin(b.t); if (a.est === 'baja' && a.palma) { const P = a.palma, q = Math.hypot(P.x - p.x, P.z - p.z); y = P.y + P.h + 0.12 + q * 0.22; a.v = Math.min(a.v, 1.5 + q * 0.55); a.yaw += clamp(giro(a.rumbo - a.yaw), -2.2 * dt, 2.2 * dt); if (q < 0.5) { p.set(P.x, P.y + P.h + 0.12, P.z); a.est = 'posado'; a.t = azar(14, 40); } } p.y += clamp(y - p.y, -3.5, 3) * (1 - Math.exp(-1.2 * dt)); b.aleteo += (1 - b.aleteo) * (1 - Math.exp(-5 * dt)); b.plane = c.plane ? Math.sin(this.t * 0.35 + b.t) > -0.5 : a.est === 'baja' && Math.sin(this.t * 2) > 0; en = true; }
    } else if (corre && a.est === 'huye') { a.vuelo = true; p.y += (piso + 9 - p.y) * (1 - Math.exp(-0.55 * dt)); b.aleteo += (1 - b.aleteo) * (1 - Math.exp(-7 * dt)); en = true; }
    else { b.aleteo += (0 - b.aleteo) * (1 - Math.exp(-5 * dt)); if (a.vuelo) { p.y += (piso - p.y) * (1 - Math.exp(-2 * dt)); if (p.y - piso < 0.05) a.vuelo = false; } else p.y = piso; if (a.e.vadea && a.est === 'quieto') b.come = Math.sin(b.t * 0.6) > 0.93 ? 1 : b.come; }
    a.sy = piso; _u.copy(UP); if (en && a.est !== 'posado') { const g = clamp(giro(a.rumbo - a.yaw), -0.6, 0.6); _u.set(Math.cos(a.yaw) * g * 0.7, 1, -Math.sin(a.yaw) * g * 0.7).normalize(); } _f.set(Math.sin(a.yaw), 0, Math.cos(a.yaw)); _f.addScaledVector(_u, -_f.dot(_u)).normalize(); b.poner(p, _f, _u); return true;
  }
  enTronco(a, dt, v) { const t = a.tr, r = t.r * 0.86 + 0.01; a.v += (v - a.v) * (1 - Math.exp(-4 * dt)); a.alt = clamp(a.alt + a.sube * a.v * dt, 0.9, Math.min(t.h * 0.86, 13)); if (a.est === 'trepa' && a.alt < 11) a.ang += giro(Math.atan2(t.x - this.jx, t.z - this.jz) - a.ang) * dt * 0.8; const s = Math.sin(a.ang), k = Math.cos(a.ang); a.p.set(t.x + s * r, t.y + a.alt, t.z + k * r); _u.set(s, 0, k); a.fy = lerp(a.fy ?? 1, a.sube, 1 - Math.exp(-5 * dt)); _f.set(k * (1 - Math.abs(a.fy)), a.fy || 0.01, -s * (1 - Math.abs(a.fy))).normalize(); a.b.poner(a.p, _f, _u); }
  saltito(a, dt) { const b = a.b; if (b.salto > 0) { const s0 = b.salto; b.salto += dt / 0.38; const u = Math.min(1, b.salto), x = a.p.x + Math.sin(a.yaw) * a.dist * (u - s0), z = a.p.z + Math.cos(a.yaw) * a.dist * (u - s0); if (waterD(x, z) > 0.1) { a.p.x = x; a.p.z = z; } if (b.salto >= 1) b.salto = 0; } const y = this.suelo(a.p.x, a.p.z, a.p.y + 0.5); a.p.y = y; a.sy = y; _p.copy(a.p); _p.y += Math.sin(clamp(b.salto) * Math.PI) * a.dist * 0.4; _f.set(Math.sin(a.yaw), 0, Math.cos(a.yaw)); b.poner(_p, _f, UP); }

  /* ---------- Caza ---------- */
  golpe(ojo, dir, filo = 34, al = 0) { // ¿a quién le pega el hachazo?
    let mejor = null, m = 0.70; for (const a of this.l) { if (a.est === 'muerto' || a.d > 2.6 + al + a.e.e) continue; for (const k of [-0.55, 0, 0.6]) { _p.set(a.p.x + Math.sin(a.yaw) * a.e.e * k, a.p.y + (a.c.h === 'tronco' ? 0 : a.e.alto * 0.5), a.p.z + Math.cos(a.yaw) * a.e.e * k).sub(ojo); const d = _p.length() - a.e.medio; if (d > 2.15 + al) continue; const q = _p.normalize().dot(dir) + (d < 1 ? 0.12 : 0); if (q > m) { m = q; mejor = a; } } }
    if (mejor) this.herir(mejor, filo * azar(0.85, 1.2)); return mejor;
  }
  herir(a, d) { // desprevenido duele más
    a.hp -= d * (a.est === 'quieto' || a.est === 'anda' ? 1.5 : 1); this.cb.sangre(_p.set(a.p.x, a.p.y + a.e.alto * 0.55, a.p.z)); if (a.hp <= 0) this.matar(a); else { this.voz(a, 1); if (a.c.d && !a.c.pica) { a.est = 'ataca'; a.t = 6; a.bravo = 1; a.enf = Math.max(a.enf, 0.5); } else if (!a.c.pica) { a.est = 'huye'; a.t = 7; a.rumbo = Math.atan2(a.p.x - this.jx, a.p.z - this.jz); } }
  }
  matar(a) { a.est = 'muerto'; a.t = 0; a.v = 0; a.b.boca = 0; a.b.come = 0; a.vy = 0; this.voz(a, 0.9); if (a.e.vuela) for (let i = 0; i < 2; i++) this.cb.pluma?.(a.p); if (a.c.h === 'tronco') a.p.addScaledVector(_u.set(Math.sin(a.ang), 0, Math.cos(a.ang)), 0.25); }
  yacer(a, dt) {
    const { b, p, e } = a; a.t += dt; b.muerto = Math.min(1, b.muerto + dt / 0.7); b.aleteo *= 1 - Math.min(1, 6 * dt); if (e.sierpe) { b.cab.alza = 0; if (a.hunde) for (const k of [1]) b.m.position.y -= k * 0; } if (a.t > 260 && !this.usa(a)) a.fuera = true; if (e.sierpe) return;
    const agua = waterD(p.x, p.z) < -0.4 && this.w.solido.terreno(p.x, p.z) < -0.5, piso = agua ? (e.nada ? -0.02 - e.medio * 0.4 : -e.medio * 1.2) : this.suelo(p.x, p.z, p.y + 0.3); if (p.y > piso + 0.02) { a.vy -= (agua ? 3 : 9.8) * dt; p.y = Math.max(piso, p.y + a.vy * dt); } else p.y += (piso - p.y) * (1 - Math.exp(-3 * dt)); a.sy = piso; _f.set(Math.sin(a.yaw), 0, Math.cos(a.yaw)); const n = agua ? UP : this.normal(a, 0.4); _f.addScaledVector(n, -_f.dot(n)).normalize(); b.poner(p, _f, n); if (e.nada && b.muerto) b.m.rotateZ(1.5 * b.muerto * b.lado);
  }
  usa(a) { return a.d < 12; }
  // Lo que se le puede sacar a un animal muerto que tengas al alcance
  presa(ojo, dir) { let r = null, m = 2.7; for (const a of this.l) { if (a.est !== 'muerto' || a.b.muerto < 0.9) continue; const c = a.resta; if (!(c.cuero + c.carne + c.pescado)) continue; _p.copy(a.p).sub(ojo); const d = _p.length() - a.e.e * 0.4; if (d < m && _p.normalize().dot(dir) > 0.45) { m = d; r = a; } } return r; }
  sacarParte(a) { const c = a.resta, k = c.cuero ? 'cuero' : c.pescado ? 'pescado' : 'carne'; c[k]--; if (k === 'cuero') a.b.m.material = a.e.cruda; if (!(c.cuero + c.carne + c.pescado)) a.fuera = true; return k; }
  voz(a, vol) { // los gritos de susto son de toda la bandada: uno cada tanto, y los pájaros de noche duermen
    const v = a.c.voz, l = (this.mudos ??= {}); if (!v || a.mudo > this.t || (vol < 0.9 && (l[v] > this.t || (this.noche > 0.6 && a.c.h === 'aire')))) return; a.mudo = this.t + 2.5; l[v] = this.t + azar(22, 50); this.cb.suena(v, a.p, vol);
  }
}
