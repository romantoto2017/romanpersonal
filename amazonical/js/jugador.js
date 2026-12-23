// Cuerpo del jugador: movimiento, agua, escalada y supervivencia. No depende de three.js, así se puede probar solo.
export const DIFICULTAD = {
  explorador: { gasto: 0.55, golpe: 0.6, aire: 0.75 },
  superviviente: { gasto: 1, golpe: 1, aire: 1 },
  amazonico: { gasto: 1.8, golpe: 1.5, aire: 1.3 },
};
const OJOS = 1.64, GACHO = 0.92, NADO = 1.5, G = 11, PASO = 0.42;
const VEL = { andar: 2.7, correr: 5.3, gacho: 1.35, nadar: 1.35, crol: 2.2, trepar: 0.95 };
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const suave = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

export class Jugador {
  constructor(mundo, dificultad = 'superviviente') {
    this.m = mundo; this.dif = DIFICULTAD[dificultad] || DIFICULTAD.superviviente;
    Object.assign(this, { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, yaw: 0, pitch: 0, modo: 'pie', gacho: false, enPiso: true, ojos: OJOS, fase: 0, ritmo: 0, golpe: 0, sub: false, salud: 100, hambre: 85, sed: 85, energia: 100, descanso: 100, agotado: false, tiempo: 0, muerto: null, subida: null, sa: 0, caida: 0, grave: 0, sangra: false, peso: 0, sentado: null, bote: null, sigilo: 1, amenaza: 0 });
    this.ent = { x: 0, y: 0, correr: false, saltar: false, agachar: false, arriba: false };
  }
  guardar() { const { x, y, z, yaw, pitch, salud, hambre, sed, energia, descanso, tiempo } = this; return { x, y, z, yaw, pitch, salud, hambre, sed, energia, descanso, tiempo }; }
  cargar(d) { for (const k of ['x', 'y', 'z', 'yaw', 'pitch', 'salud', 'hambre', 'sed', 'energia', 'descanso', 'tiempo']) if (Number.isFinite(d?.[k])) this[k] = d[k]; this.modo = 'pie'; this.vx = this.vy = this.vz = 0; this.sentado = this.bote = null; }
  // Cambia una barra sin salirse de 0..100
  sumar(k, v) { this[k] = clamp(this[k] + v, 0, 100); }
  // grave junta el daño del cuadro: con eso se decide el destello rojo
  herir(v, causa) { if (this.muerto) return; this.sumar('salud', -v); this.grave += v; this.golpe = Math.min(1, this.golpe + v / 30); if (this.salud <= 0) this.muerto = causa; }

  tick(dt) { dt = Math.min(dt, 0.1); while (dt > 1e-5 && !this.muerto) { const h = Math.min(dt, 1 / 60); this.paso(h); dt -= h; } this.ent.saltar = false; }

  paso(dt) {
    const e = this.ent, l = Math.hypot(e.x, e.y), k = l > 1 ? 1 / l : 1, s = Math.sin(this.yaw), c = Math.cos(this.yaw);
    // adelante = -Z cuando yaw = 0, igual que la cámara
    const mx = (e.x * c - e.y * s) * k, mz = (-e.x * s - e.y * c) * k, mando = Math.min(1, l);
    this.tiempo += dt; this.golpe = Math.max(0, this.golpe - dt * 1.6); let esfuerzo = 0;
    if (this.modo === 'sube') esfuerzo = this.trepada(dt);
    else if (this.modo === 'pared') esfuerzo = this.pared(dt);
    else if (this.modo === 'agua') esfuerzo = this.agua(dt, mx, mz, mando);
    else if (this.modo === 'bote') esfuerzo = this.remar(dt);
    else if (this.sentado) esfuerzo = this.sentar(dt, mando);
    else esfuerzo = this.pie(dt, mx, mz, mando);
    this.sub = this.y + this.ojos < -0.04; this.vida(dt, esfuerzo);
  }

  pie(dt, mx, mz, mando) {
    const e = this.ent, m = this.m; let esfuerzo = 0;
    const piso = m.suelo(this.x, this.z, this.y + PASO), hondo = m.agua(this.x, this.z) ? Math.max(0, -Math.max(piso, this.y)) : 0;
    if (e.agachar) this.gacho = true; else if (this.gacho && m.libre(this.x, this.y, this.z, OJOS + 0.12)) this.gacho = false;
    const corre = e.correr && !this.gacho && !this.agotado && !this.peso && mando > 0.5 && e.y > -0.2 && hondo < 0.6;
    let v = (this.gacho ? VEL.gacho : corre ? VEL.correr : VEL.andar) * mando * (1 - 0.5 * clamp(hondo / 1.2));
    if (e.y < -0.3) v *= 0.7; if (this.salud < 25) v *= 0.8; if (this.peso) v *= this.peso > 1 ? 0.62 : 0.80;
    if (this.enPiso && mando > 0.05) { const d = 0.5, h = m.suelo(this.x + mx * d, this.z + mz * d, this.y + PASO); v *= clamp(1 - clamp((h - piso) / d, -1, 1) * 0.55, 0.45, 1.12); }
    const a = 1 - Math.exp(-(this.enPiso ? 10 : 1.4) * dt); this.vx += (mx * v - this.vx) * a; this.vz += (mz * v - this.vz) * a;
    if (corre) esfuerzo = 6.5;

    if (e.saltar && this.enPiso) {
      e.saltar = false; const w = m.escalable(this.x, this.y + 1.1, this.z, -Math.sin(this.yaw), -Math.cos(this.yaw));
      if (w && this.energia > 8) { Object.assign(this, { modo: 'pared', cx: w.x, ct: w.t, vx: 0, vy: 0, vz: 0, gacho: false, fase: 0 }); return 0; }
      if (this.agarrar()) return 0;
      if (this.energia > 6) { this.vy = 4.4; this.enPiso = false; this.sumar('energia', -5); }
    }
    this.x += this.vx * dt; this.z += this.vz * dt; m.choque(this, this.gacho ? 1.05 : 1.75);
    const h = m.suelo(this.x, this.z, this.y + PASO);
    if (this.enPiso) {
      if (h < this.y - 0.45) { this.enPiso = false; this.vy = 0; } else this.y += (h - this.y) * (1 - Math.exp(-(h > this.y ? 16 : 22) * dt));
    } else {
      this.vy -= G * dt; this.y += this.vy * dt; const mojado = m.agua(this.x, this.z) && h < -NADO + 0.2;
      if (mojado && this.y < -0.9) { if (this.vy < -11) this.caer((-this.vy - 11) * 2.2); this.vy *= 0.35; this.modo = 'agua'; this.gacho = false; this.enPiso = false; return 0; }
      if (this.vy <= 0 && this.y <= h) { const f = -this.vy; this.y = h; this.vy = 0; this.enPiso = true; this.sa = Math.min(1, f / 9); if (f > 7.8) this.caer((f - 7.8) * 12); }
    }
    if (this.enPiso && m.agua(this.x, this.z) && h < -NADO + 0.12) { this.modo = 'agua'; this.enPiso = false; this.vy = 0; this.gacho = false; }
    const vel = Math.hypot(this.vx, this.vz); this.ritmo = this.enPiso ? vel : 0;
    if (this.enPiso) this.fase += dt * vel / (corre ? 2.3 : this.gacho ? 1.1 : 1.5) * Math.PI * 2;
    this.sa = Math.max(0, this.sa - dt * 3.2); const meta = this.gacho ? GACHO : OJOS; this.ojos += (meta - this.ojos) * (1 - Math.exp(-9 * dt)); return esfuerzo;
  }
  sentar(dt, mando) {
    const s = this.sentado, e = this.ent, k = 1 - Math.exp(-7 * dt); if (mando > 0.4 || e.saltar || e.agachar) { e.saltar = false; this.sentado = null; return 0; }
    this.x += (s.x - this.x) * k; this.z += (s.z - this.z) * k; this.y += (s.y - this.y) * k; this.ojos += (s.ojos - this.ojos) * k; this.vx = this.vz = this.vy = this.ritmo = 0; this.enPiso = true; this.sumar('descanso', 0.10 * dt); return -6;
  }
  // Bote: la proa mira a -z local, igual que el jugador. b: { x, z, yaw, v, uso: { v, gira, ojo, flota, largo } }
  remar(dt) {
    const b = this.bote, u = b.uso, e = this.ent, m = this.m, l = u.largo || 1.8, hondo = (x, z) => m.agua(x, z) && m.suelo(x, z, 0) < -0.28, rema = Math.abs(e.y) > 0.15 && this.energia > 2;
    b.v += ((rema ? e.y * u.v * (e.correr && e.y > 0 ? 1.35 : 1) : 0) - b.v) * (1 - Math.exp(-(rema ? 0.9 : 0.35) * dt)); b.w = (b.w || 0) + (-e.x * u.gira - (b.w || 0)) * (1 - Math.exp(-2.2 * dt)); const gira = b.w * dt; b.yaw += gira; this.yaw += gira;
    const s = -Math.sin(b.yaw), c = -Math.cos(b.yaw), [fx, fz] = m.corriente(b.x, b.z), nx = b.x + (s * b.v + fx * 0.6) * dt, nz = b.z + (c * b.v + fz * 0.6) * dt, sg = b.v < 0 ? -1 : 1; if ((hondo(nx + s * l * 0.8 * sg, nz + c * l * 0.8 * sg) && hondo(nx, nz)) || m.suelo(nx, nz, 0.6) < m.suelo(b.x, b.z, 0.6) - 1e-5) { // también resbala de la orilla al agua
      b.x = nx; b.z = nz; } else { b.golpeó = Math.abs(b.v); b.v *= -0.15; if (hondo(b.x + fx * dt, b.z + fz * dt)) { b.x += fx * 0.2 * dt; b.z += fz * 0.2 * dt; } }
    const at = 0.45; this.x = b.x - s * at; this.z = b.z - c * at; this.y = u.flota + 0.1 + Math.sin(this.tiempo * 1.1) * 0.018; this.ojos += (u.ojo - this.ojos) * (1 - Math.exp(-6 * dt)); this.vx = s * b.v; this.vz = c * b.v; this.vy = 0; this.gacho = false; this.enPiso = true; this.ritmo = 0; if (rema || Math.abs(e.x) > 0.3) this.fase += dt * (e.correr ? 2.9 : 2.1); return rema ? (e.correr ? 5 : 1.6) : -4;
  }
  caer(d) { this.caida = d * this.dif.golpe; this.herir(this.caida, 'caida'); this.sa = 1; }

  // Trepar un borde al alcance de las manos: rocas grandes, la galería de la cabaña, la orilla.
  agarrar(largo = 0.75) {
    const dx = -Math.sin(this.yaw), dz = -Math.cos(this.yaw), x = this.x + dx * largo, z = this.z + dz * largo, h = this.m.suelo(x, z, this.y + 2.05), d = h - this.y;
    if (d < 0.5 || d > 2.05 || this.energia < 6 || !this.m.libre(x, h, z, 1.1)) return false;
    this.subir(x, h, z, 0.45 + d * 0.28); this.sumar('energia', -4 - d * 3); return true;
  }
  subir(x, y, z, dur) { Object.assign(this, { modo: 'sube', subida: { a: [this.x, this.y, this.z], b: [x, y, z], t: 0, dur }, vx: 0, vy: 0, vz: 0, enPiso: false }); }
  trepada(dt) {
    const s = this.subida; s.t = Math.min(1, s.t + dt / s.dur); const v = suave(0, 0.72, s.t), h = suave(0.38, 1, s.t);
    this.x = s.a[0] + (s.b[0] - s.a[0]) * h; this.z = s.a[2] + (s.b[2] - s.a[2]) * h; this.y = s.a[1] + (s.b[1] - s.a[1]) * v; this.ojos += ((s.t < 0.75 ? 1.15 : OJOS) - this.ojos) * (1 - Math.exp(-8 * dt));
    if (s.t >= 1) { this.modo = 'pie'; this.enPiso = true; this.subida = null; } return 0;
  }

  agua(dt, mx, mz, mando) {
    const e = this.ent, m = this.m, crol = e.correr && !this.agotado && mando > 0.4, v = (crol ? VEL.crol : VEL.nadar) * mando, sp = Math.sin(this.pitch), cp = Math.cos(this.pitch);
    // brazada: el impulso llega por pulsos, no parejo
    this.fase += dt * (mando > 0.05 ? (crol ? 5.2 : 3.6) : 1.6); const pulso = mando > 0.05 ? 0.55 + 0.75 * Math.max(0, Math.sin(this.fase)) ** 1.5 : 1;
    const bucea = this.sub && e.y > 0.1, [fx, fz] = m.corriente(this.x, this.z), a = 1 - Math.exp(-2.4 * dt), pl = bucea ? cp : 1;
    this.vx += (mx * v * pulso * pl + fx - this.vx) * a; this.vz += (mz * v * pulso * pl + fz - this.vz) * a;
    const flota = 0.13 + Math.sin(this.tiempo * 1.7) * 0.035 - this.ojos, abajo = e.agachar || (e.y > 0.3 && sp < -0.55); let vy;
    if (abajo) vy = -1.25; else if (e.arriba) vy = 1.5; else if (bucea) vy = sp * v * pulso + 0.12; else vy = (flota - this.y) * 3.2;
    if (!this.sub && !abajo && this.y > flota - 0.05) vy = (flota - this.y) * 5;
    this.vy += (vy - this.vy) * (1 - Math.exp(-4 * dt)); this.ojos += (OJOS - 0.02 - this.ojos) * (1 - Math.exp(-5 * dt));
    this.x += this.vx * dt; this.z += this.vz * dt; this.y += this.vy * dt; m.choque(this, 1.6);
    const h = m.suelo(this.x, this.z, this.y + PASO); if (this.y < h) { this.y = h; this.vy = Math.max(0, this.vy); }
    if (h > -NADO + 0.22 && this.y + 0.3 > h && !abajo) { this.modo = 'pie'; this.enPiso = this.y <= h + 0.05; if (this.enPiso) this.y = h; }
    if (e.saltar) { e.saltar = false; const w = m.escalable(this.x, 0.5, this.z, -Math.sin(this.yaw), -Math.cos(this.yaw)); if (w && !this.sub && this.energia > 8) { Object.assign(this, { modo: 'pared', cx: w.x, ct: w.t, vx: 0, vy: 0, vz: 0, fase: 0 }); return 0; } this.agarrar(1.0); }
    this.ritmo = Math.hypot(this.vx - fx, this.vz - fz); return this.sub ? 5.5 * this.dif.aire : crol ? 7 : mando > 0.05 ? 2.4 : -5;
  }

  // Pared: (cx, ct) son la posición a lo ancho y la altura 0..1 del acantilado.
  pared(dt) {
    const e = this.ent, m = this.m, l = Math.hypot(e.x, e.y), q = l > 1 ? 1 / l : 1, mov = l > 0.12; let w = m.pared(this.cx, this.ct), gasto;
    if (mov) this.fase += dt * 3.4; const tir = mov ? 0.25 + 1.1 * Math.abs(Math.sin(this.fase)) : 0; // una mano por vez
    this.cx += e.x * q * VEL.trepar * 0.8 * tir * dt; this.ct += e.y * q * VEL.trepar * tir * dt / w.alto;
    if (w.mojada) this.ct -= dt * 1.6 / w.alto;
    this.cx = m.limiteX(this.cx); w = m.pared(this.cx, this.ct); const k = 1 - Math.exp(-9 * dt), px = w.x + w.nx * 0.6, pz = w.z + w.nz * 0.6, py = w.y - 1.35;
    this.x += (px - this.x) * k; this.z += (pz - this.z) * k; this.y += (py - this.y) * k; this.ojos += (1.5 - this.ojos) * k; this.ritmo = mov ? 1 : 0;
    gasto = mov ? 2.3 : w.repisa ? -7 : 0.7;
    if (e.saltar) { e.saltar = false; Object.assign(this, { modo: 'pie', enPiso: false, vx: w.nx * 3.4, vz: w.nz * 3.4, vy: 2.2 }); return 0; }
    if (this.energia <= 0.5) { Object.assign(this, { modo: 'pie', enPiso: false, vx: w.nx * 1.2, vz: w.nz * 1.2, vy: 0 }); return 0; }
    if (this.ct >= 0.985) { const c = m.cima(this.cx); this.subir(c.x, c.y, c.z, 1.25); return 0; }
    const h = m.suelo(px + w.nx * 0.25, pz + w.nz * 0.25, this.y + 1); if (e.y < -0.2 && this.y < h + 0.12) { this.modo = 'pie'; this.x = px + w.nx * 0.25; this.z = pz + w.nz * 0.25; this.y = Math.max(this.y, h); this.enPiso = true; }
    return gasto;
  }

  vida(dt, esfuerzo) {
    const g = this.dif.gasto, min = dt / 60, trab = 1 + Math.max(0, esfuerzo) * 0.12;
    this.sumar('hambre', -6.5 * g * min * trab); this.sumar('sed', -9.5 * g * min * trab);
    // La energía se gasta con el esfuerzo y vuelve sola, más lento con hambre o sed
    if (esfuerzo > 0) this.sumar('energia', -esfuerzo * dt); else { const f = 0.25 + 0.75 * Math.min(1, Math.min(this.hambre, this.sed) / 40); this.sumar('energia', (esfuerzo < 0 ? -esfuerzo : this.ritmo > 0.6 ? 6 : 11) * f * dt); }
    // Un día y medio sin dormir vacía el descanso, y sin descanso no se recupera todo el aguante
    this.sumar('descanso', -2.7 * g * min); this.energia = Math.min(this.energia, 45 + 1.1 * this.descanso);
    if (this.energia <= 0.5) this.agotado = true; else if (this.energia > 22) this.agotado = false;
    if (this.sub && this.energia <= 0.5) this.herir(14 * dt, 'ahogo');
    if (this.sed <= 0) this.herir(0.9 * g * dt, 'sed'); if (this.hambre <= 0) this.herir(0.55 * g * dt, 'hambre');
    if (this.hambre > 45 && this.sed > 45 && this.golpe === 0) this.sumar('salud', 0.45 * dt);
  }
}
