// Pruebas del movimiento y la supervivencia en un mundo de juguete. Correr: node amazonical/pruebas.mjs
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { Jugador } from './js/jugador.js';
import { Heridas, TIPOS } from './js/heridas.js';
import { COSAS, RECETAS, posibles, amortigua, fuerza } from './js/datos.js';
import { OBRAS, CATEGORIAS, deCategoria, plano } from './js/planos.js';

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
{ const j = nuevo({ y: 6, enPiso: false }); corre(j, 2); assert.ok(j.caida > 20 && j.grave > 20, 'la caída avisa cuánto lastimó'); const k = nuevo({ y: 2, enPiso: false }); corre(k, 2); assert.equal(k.salud, 100, 'de 2 m no lastima'); }
{ const j = corre(nuevo({ descanso: 10, energia: 100 }), 1); assert.ok(j.energia < 57, 'sin dormir no se recupera todo el aguante'); const d0 = nuevo(); corre(d0, 60); assert.ok(d0.descanso < 100 && d0.descanso > 90, 'el descanso baja despacio'); }

// Heridas
const pasa = (h, s, mojado) => { let d = 0; for (let i = 0; i < s; i += 1) d += h.tick(1, mojado); return d; }, sola = (tipo, o) => { const h = new Heridas(); Object.assign(h.agregar(tipo, 0.5), o); return h; };
{ const h = sola('mordida', { en: 100 }); assert.equal(pasa(h, 90), 0, 'fresca no quita salud'); const d = pasa(h, 300); assert.ok(h.l[0].inf > 0.8 && d > 20, 'sin curar se infecta y quita salud: ' + d); assert.match(h.nombre(h.l[0]), /infectada$/); h.curar(); pasa(h, 100); assert.equal(h.l[0].inf, 0, 'el medicamento corta la infección'); pasa(h, 400); assert.equal(h.l.length, 0, 'y cierra'); }
{ const h = sola('corte', { en: 100 }), m = sola('corte', { en: 100 }); pasa(h, 80); pasa(m, 80, true); assert.ok(m.l[0].en < h.l[0].en, 'el agua del río la empeora'); }
{ const h = sola('vibora', { en: 1e9 }); const d = pasa(h, 76); assert.ok(d > 15 && d < 25 && h.l[0].veneno === 0, 'el veneno dura poco más de un minuto: ' + d); }
{ const h = new Heridas(); for (let i = 0; i < 20; i++) h.agregar('aranazo'); assert.equal(h.l.length, 6, 'tope de heridas'); const g = new Heridas(JSON.parse(JSON.stringify(h.guardar()))); assert.equal(g.l.length, 6); assert.equal(new Heridas([{ tipo: 'nada' }, null]).l.length, 0, 'ignora datos rotos'); assert.equal(new Heridas('x').l.length, 0); }
{ let n = 0; for (let i = 0; i < 400; i++) n += new Heridas().agregar('picadura', 0.3).en < 1e8; assert.ok(n > 40 && n < 160, 'no todas se infectan: ' + n); assert.equal(Object.keys(TIPOS).length, 6); }

// Recetas, armadura y planos
{ const hay = { palo: 2, piedra: 1, cuerda: 1 }, n = (k) => hay[k] || 0, l = posibles([], n).map((r) => r.id); assert.ok(l.includes('hachaImp') && l.includes('lanza') && !l.includes('arco'), 'solo ofrece lo que alcanza: ' + l); assert.ok(posibles(['palo'], n).some((r) => r.id === 'arco' && !r.ok), 'con algo puesto muestra lo que falta'); assert.equal(posibles(['palo', 'hueso'], n).length, 0, 'mezcla sin receta'); }
{ const de = (id) => RECETAS.find((r) => r.id === id).de; assert.deepEqual(de('cuerda'), { tela: 7 }); assert.deepEqual(de('armHueso'), { hueso: 6, tela: 3 }); assert.deepEqual(de('armHojas'), { cueroLagarto: 1, hoja: 8 }); assert.deepEqual(de('lanza'), { palo: 2 }); for (const r of RECETAS) for (const k of [r.id, ...Object.keys(r.de)]) assert.ok(COSAS[k], 'receta con algo que no existe: ' + k); assert.ok(COSAS.armHueso.armadura.aguanta > COSAS.armHojas.armadura.aguanta && COSAS.armHojas.armadura.sigilo > COSAS.armHueso.armadura.sigilo, 'hueso protege, hojas esconden'); }
{ const b = [{ id: 'armHueso', v: 5 }]; const pasa1 = amortigua(b, 2); assert.ok(pasa1 < 2 && b.length === 1, 'frena una parte'); assert.ok(amortigua(b, 40) > 30 && !b.length, 'un golpe grande la rompe'); assert.equal(amortigua([], 10), 10, 'sin armadura pasa todo'); }
{ const ids = Object.keys(OBRAS), porCat = CATEGORIAS.flatMap(([k]) => { const l = deCategoria(k); assert.ok(l.length || k === 'herramienta', 'categoría vacía: ' + k); return l; }); assert.equal(porCat.length, ids.length, 'cada obra está en una sola página'); for (const id of ids) { const P = plano(id), c = Object.entries(P.costo); assert.ok(P.p.length && c.length, id + ' tiene piezas y costo'); for (const [k, n] of c) assert.ok(COSAS[k] && n > 0, `${id} pide ${k}`); } }
{ assert.equal(fuerza(1), 1); assert.ok(fuerza(5) > fuerza(2) && fuerza(500) <= 2.6, 'la tribu crece cada día, con tope'); }

// Con troncos al hombro no se corre y se va más lento
{ const v = (peso) => -corre(nuevo({ peso }), 3, { y: 1, correr: true }).z; assert.ok(v(1) < v(0) * 0.6 && v(2) < v(1), 'el peso frena'); }

const TODOS = readFileSync(new URL('./js/sonido.js', import.meta.url), 'utf8').match(/TODOS = '([^']+)'/)[1].split(' ');
assert.deepEqual(TODOS.sort(), readdirSync(new URL('./sonidos/', import.meta.url)).map((f) => f.replace('.mp3', '')).sort(), 'la lista de sonidos coincide con la carpeta');
console.log('jugador, heridas, recetas, planos y sonidos: todo bien');
