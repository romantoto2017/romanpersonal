// Pruebas del movimiento y la supervivencia en un mundo de juguete. Correr: node amazonical/pruebas.mjs
import assert from 'node:assert/strict';
import { Jugador } from './js/jugador.js';

// Piso en y=0; río hondo para x>20; escalón de 1,2 m para x<-20; pared escalable en z=-30, de 20 m.
const mundo = {
  suelo: (x, z, y) => { let h = x > 20 ? Math.max(-2.2, -(x - 20) * 0.6) : 0; if (x < -20 && y >= 1.2) h = 1.2; if (z < -30 && y >= 19) h = 20; return h; },
  agua: (x) => x > 20, corriente: () => [0, 0], libre: () => true, limiteX: (x) => x, choque: (p) => { if (x20(p)) p.x = -20; if (p.y < 19 && p.z < -29.6) p.z = -29.6; },
  escalable: (x, y, z, dx, dz) => (z < -28.6 && dz < -0.3 ? { x, t: y / 20 } : null), pared: (x, t) => ({ x, y: t * 20, z: -30, nx: 0, nz: 1, alto: 20, mojada: false, repisa: false }), cima: (x) => ({ x, y: 20, z: -31.5 }),
};
const x20 = (p) => p.x < -20 && p.y < 0.8;
const nuevo = (o = {}, d) => Object.assign(new Jugador(mundo, d), o), corre = (j, s, ent = {}) => { Object.assign(j.ent, ent); for (let i = 0; i < s * 60; i++) j.tick(1 / 60); return j; };
const cerca = (a, b, e, m) => assert.ok(Math.abs(a - b) <= e, `${m}: ${a} (esperado ${b})`);

{ const j = corre(nuevo(), 3, { y: 1 }); cerca(-j.z, 7.8, 0.5, 'camina ~2,7 m/s hacia adelante'); cerca(j.x, 0, 1e-6, 'sin desvío'); }
{ const j = corre(nuevo({ yaw: Math.PI / 2 }), 1, { y: 1 }); assert.ok(j.x < -2, 'adelante sigue la mirada'); }
{ const j = corre(nuevo(), 3, { y: 1, correr: true }); assert.ok(-j.z > 14, 'corre más rápido'); assert.ok(j.energia < 85, 'correr gasta energía'); for (let i = 0; i < 1800 && !j.agotado; i++) j.tick(1 / 60); corre(j, 1); assert.ok(j.agotado && j.ritmo < 3.2, 'sin energía deja de correr'); }
{ const j = nuevo(); j.ent.saltar = true; let top = 0; for (let i = 0; i < 90; i++) { j.tick(1 / 60); top = Math.max(top, j.y); } cerca(top, 0.86, 0.08, 'salto'); assert.ok(j.enPiso && j.salud === 100, 'cae parado y sin daño'); }
{ const j = corre(nuevo(), 1, { agachar: true, y: 1 }); cerca(j.ojos, 0.92, 0.03, 'agachado'); assert.ok(-j.z < 1.6, 'agachado va lento'); corre(j, 1, { agachar: false, y: 0 }); cerca(j.ojos, 1.64, 0.03, 'se para'); }
{ const j = nuevo({ x: 25, y: -1 }); corre(j, 3); assert.equal(j.modo, 'agua'); cerca(j.y + j.ojos, 0.13, 0.08, 'flota con la cabeza afuera'); corre(j, 2, { agachar: true }); assert.ok(j.sub, 'bucea'); corre(j, 25); assert.ok(j.salud < 100, 'sin aire se ahoga'); corre(j, 3, { agachar: false }); assert.ok(!j.sub || j.muerto, 'vuelve a flotar'); }
{ const j = nuevo({ x: 25, y: -1.5, yaw: Math.PI / 2 }); corre(j, 9, { y: 1 }); assert.equal(j.modo, 'pie'); assert.ok(j.x < 20 && j.y > -0.01, 'sale caminando a la orilla'); }
{ const j = nuevo({ z: -29.4 }); j.ent.saltar = true; j.tick(1 / 60); assert.equal(j.modo, 'pared'); corre(j, 2); const y0 = j.y; corre(j, 3); cerca(j.y, y0, 0.05, 'quieto en la pared no resbala'); corre(j, 45, { y: 1 }); assert.ok(j.y > 19.9 && j.modo === 'pie', 'llega arriba con una sola carga de energía: y=' + j.y + ' ' + j.modo); }
{ const j = nuevo({ z: -29.4 }, 'amazonico'); j.ent.saltar = true; j.tick(1 / 60); j.energia = 3; corre(j, 4, { y: 1 }); assert.notEqual(j.modo, 'pared', 'sin fuerzas se suelta'); }
{ const j = nuevo({ y: 6, enPiso: false }); corre(j, 2); assert.ok(j.salud < 70 && j.salud > 0, 'caer 6 m lastima: ' + j.salud); const k = nuevo({ y: 20, enPiso: false }); corre(k, 3); assert.ok(k.muerto, 'caer 20 m mata'); const w = nuevo({ x: 30, y: 20, enPiso: false }); corre(w, 3); assert.ok(!w.muerto && w.salud < 100, 'el agua amortigua: ' + w.salud); }
{ const j = nuevo({ x: -19.4, yaw: Math.PI / 2 }); j.ent.saltar = true; corre(j, 1.6); cerca(j.y, 1.2, 0.02, 'trepa un borde de 1,2 m'); assert.ok(j.x < -20 && j.enPiso, 'queda arriba'); }
{ const f = corre(nuevo({}, 'explorador'), 60), d = corre(nuevo({}, 'amazonico'), 60); assert.ok(d.sed < f.sed && d.hambre < f.hambre, 'la dificultad cambia el gasto'); assert.ok(f.sed < 85, 'la sed baja'); const j = corre(nuevo({ sed: 0 }), 20); assert.ok(j.salud < 95, 'sin agua baja la salud'); }
{ const j = nuevo(); j.cargar({ x: 3, salud: 'x', sed: 12 }); assert.equal(j.salud, 100, 'ignora datos rotos'); assert.equal(j.sed, 12); }
console.log('jugador: todo bien');
