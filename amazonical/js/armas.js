// Lo que vuela: flechas, lanzas, piedras y molotovs. Se clavan donde pegan y después se pueden juntar.
import * as THREE from 'three';
import { vec } from 'selva/core.js';

const X = vec(1, 0, 0), Y = vec(0, 1, 0), a = vec(), b = vec(), d = vec();
export class Tiros {
  // cb: { blancos(j) → [{ x, y, z, r, alto, herir(d, tiro) }], clava(tipo, objeto), fuego(p), suena(id, p, vol), jugador(d, tiro) }
  constructor(w, mod, cb) { this.w = w; this.mod = mod; this.cb = cb; this.l = []; }
  tirar(tipo, p, dir, v, { dano = 10, de = 'j', veneno = 0, fuego = false, queda = false } = {}) {
    const o = this.mod.objeto(tipo); o.position.copy(p); o.traverse((m) => { m.castShadow = false; }); this.w.scene.add(o); const t = { tipo, o, p: p.clone(), v: dir.clone().normalize().multiplyScalar(v), dano, de, veneno, fuego, queda, t: 0 }; this.girar(t); this.l.push(t); return t;
  }
  girar(t) { d.copy(t.v).normalize(); if (t.tipo === 'flecha' || t.tipo === 'flechaVen') t.o.quaternion.setFromUnitVectors(X, d); else if (t.tipo === 'lanza') t.o.quaternion.setFromUnitVectors(Y, d); else t.o.rotation.set(t.t * 9, 0.4, t.t * 5); }
  tick(dt, j) {
    for (let i = this.l.length - 1; i >= 0; i--) {
      const t = this.l[i]; t.t += dt; let fin = null, donde = null; const n = Math.max(1, Math.ceil(t.v.length() * dt / 0.35)), h = dt / n;
      for (let k = 0; k < n && !fin; k++) {
        t.v.y -= 9.8 * h; a.copy(t.p); t.p.addScaledVector(t.v, h); const p = t.p;
        const suelo = this.w.solido.suelo(p.x, p.z, a.y + 0.05); if (p.y <= suelo) { p.y = suelo; fin = 'suelo'; } else if (this.w.solido.agua(p.x, p.z) && p.y < 0) fin = 'agua';
        for (const q of this.w.solido.cercanos(p.x, p.z)) if (Math.abs(q.x - p.x) < 1.2 && Math.hypot(q.x - p.x, q.z - p.z) < q.r * 0.92 && p.y < q.y + q.h) { fin = 'tronco'; donde = q; break; }
        if (t.de === 't') { if (Math.hypot(j.x - p.x, j.z - p.z) < 0.34 && p.y > j.y && p.y < j.y + j.ojos + 0.2) { this.cb.jugador(t.dano, t); fin = 'cuerpo'; } }
        else for (const q of this.cb.blancos()) if (Math.hypot(q.x - p.x, q.z - p.z) < q.r + 0.10 && p.y > q.y - 0.1 && p.y < q.y + q.alto + 0.1) { q.herir(t.dano, t); fin = 'cuerpo'; donde = q; break; }
        if (!fin && this.w.solido.obras) { b.copy(p); b.y -= 0.1; this.w.solido.obras.choque(b, 0.2); if (b.x !== p.x || b.z !== p.z) fin = 'tronco'; }
      }
      if (!fin && t.t < 9) { t.o.position.copy(t.p); this.girar(t); continue; }
      this.l.splice(i, 1); if (t.fuego && fin) { this.cb.fuego(t.p); t.o.removeFromParent(); continue; }
      if (fin === 'agua') this.cb.suena('chapuzon', t.p, 0.15); else if (fin) this.cb.suena(t.tipo === 'piedrita' || t.tipo === 'piedra' ? 'hachazo2' : 'flechazo', t.p, fin === 'cuerpo' ? 0.8 : 0.5);
      const sirve = t.queda && t.de === 'j' && fin !== 'agua' && Math.random() < (fin === 'suelo' ? 0.95 : 0.8); if (sirve || (t.de === 't' && fin && fin !== 'agua' && fin !== 'cuerpo' && t.tipo !== 'piedra')) { d.copy(t.v).normalize(); t.o.position.copy(t.p).addScaledVector(d, fin === 'cuerpo' ? -0.1 : -0.26); if (fin === 'cuerpo') t.o.position.y = this.w.solido.suelo(t.p.x, t.p.z, t.p.y) + 0.04; this.cb.clava(t.tipo, t.o); } else t.o.removeFromParent();
    }
  }
  vaciar() { for (const t of this.l) t.o.removeFromParent(); this.l.length = 0; }
}

// Plumas: caen flotando y quedan en el piso
export class Plumas {
  constructor(w, mod, clava) { this.w = w; this.mod = mod; this.clava = clava; this.l = []; }
  soltar(p) { if (this.l.length > 10) return; const o = this.mod.objeto('pluma'); o.scale.multiplyScalar(0.75); o.position.copy(p); this.w.scene.add(o); this.l.push({ o, t: Math.random() * 6, vx: (Math.random() - 0.5) * 1.6, vz: (Math.random() - 0.5) * 1.6 }); }
  tick(dt) {
    for (let i = this.l.length - 1; i >= 0; i--) { const q = this.l[i], p = q.o.position; q.t += dt; const s = Math.sin(q.t * 2.3); p.x += (q.vx * Math.exp(-q.t * 0.3) + s * 0.55) * dt; p.z += (q.vz * Math.exp(-q.t * 0.3) + Math.cos(q.t * 1.9) * 0.45) * dt; p.y -= (0.75 + 0.45 * Math.abs(Math.cos(q.t * 2.3))) * dt; q.o.rotation.set(s * 0.7, q.t * 0.8, Math.cos(q.t * 2.3) * 0.6);
      const y = this.w.solido.suelo(p.x, p.z, p.y + 0.3) + 0.015; if (p.y <= Math.max(y, 0)) { this.l.splice(i, 1); if (this.w.solido.agua(p.x, p.z)) { q.o.removeFromParent(); continue; } p.y = y; q.o.rotation.set(0.05, q.t, 0); this.clava('pluma', q.o); } }
  }
  vaciar() { for (const q of this.l) q.o.removeFromParent(); this.l.length = 0; }
}
