// Partida: estados de pantalla, controles, cosas del mundo, caza, heridas, medidor, sueño y guardado.
import * as THREE from 'three';
import { T, U, clamp, lerp, smooth, rng, vec } from 'selva/core.js';
import { groundMat } from 'selva/materials.js';
import { waterD, avionLocal, CABIN } from 'selva/terrain.js';
import { ajustes, guardado, OPCIONES } from './arranque.js';
import { Jugador, DIFICULTAD } from './jugador.js';
import { crearMundo } from './mundo.js';
import { cargarModelos, Hombre, Brazos } from './cuerpo.js';
import { cargarBichos } from './bichos.js';
import { Fauna } from './fauna.js';
import { cargarGente } from './gente.js';
import { Avion, PISO, mat4 } from './avion.js';
import { Intro, despertar, DESPERTAR } from './intro.js';
import { Heridas, TIPOS } from './heridas.js';
import { Mochila } from './mochila.js';
import { Sonido } from './sonido.js';
import { DIA, horaDe, diaDe, esNoche } from './cielo.js';

const $ = (id) => document.getElementById(id), calmo = matchMedia('(prefers-reduced-motion: reduce)').matches, Q = new URLSearchParams(location.search), elige = (l) => l[Math.floor(Math.random() * l.length)];
// max: cuántas entran. da: lo que hace. fresca: segundos de partida hasta pudrirse.
const COSAS = {
  mochila: { n: ['Mochila', 'Mochila'] }, hacha: { n: ['Hacha de avión', 'Hacha de avión'] },
  palo: { n: ['Palo', 'Palos'], max: 12 }, piedra: { n: ['Piedra', 'Piedras'], max: 8 }, cuero: { n: ['Cuero', 'Cueros'], max: 8 },
  bananas: { n: ['Bananas', 'Bananas'], max: 6, usar: 'Comer', da: { hambre: 24, sed: 7 } }, flor: { n: ['Flor', 'Flores'], max: 8, usar: 'Usar', da: { salud: 14 } },
  carne: { n: ['Carne', 'Carnes'], max: 9, fresca: 900 }, pescado: { n: ['Pescado', 'Pescados'], max: 5, fresca: 600 },
  medicamento: { n: ['Medicamento', 'Medicamentos'], max: 6, usar: 'Tomar', da: { salud: 30 }, cura: true }, bandeja: { n: ['Comida', 'Comida'], comer: { hambre: 34, sed: 16 } },
};
const REBROTE = 700, NUNCA = 1e12, LUGARES = 3; // segundos de partida hasta que algo juntado vuelve a crecer

let w, fauna, avion, gente, intro, moch, brazos, hombre, mod, j, inv, her, tomados = {}, lugar = 0, estado = 'carga', volver = 'menu', reloj = 0, tarea = null, pintaHer = 0; const S = new Sonido();
const cuantos = (k) => (k === 'mochila' ? 1 : Array.isArray(inv[k]) ? inv[k].length : +inv[k] || 0), podrida = (k, i) => !!COSAS[k].fresca && j.tiempo - inv[k][i] > COSAS[k].fresca;

/* ---------- Guardado: tres lugares ---------- */
function partidas() { let l = guardado.leer('partidas'); if (!Array.isArray(l)) { const v = guardado.leer('partida'); l = v?.j ? [{ ...v, inv: { ...v.inv, hacha: true } }] : []; } return Array.from({ length: LUGARES }, (_, i) => (l[i]?.j ? l[i] : null)); }
function guardar(ya = true) {
  if (!j || j.muerto || estado === 'cine' || (!ya && (j.salud < 40 || !j.enPiso || fauna.l.some((a) => a.est === 'ataca')))) return; const l = partidas(), t = {}; for (const k in tomados) if (tomados[k] > j.tiempo) t[k] = Math.round(tomados[k]);
  l[lugar] = { j: j.guardar(), inv, tomados: t, her: her.guardar(), cuando: Date.now() }; guardado.poner('partidas', l); guardado.poner('ultima', lugar);
}

/* ---------- Cosas del mundo ---------- */
let cosas = [];
const libreDeRocas = (x, z) => !w.solido.rocas.some((k) => Math.hypot(k.x - x, k.z - z) < Math.max(k.sx, k.sz) + 0.2);
function ponerCosa(id, tipo, x, z, y, yaw = 0, extra) { const o = mod.objetos[tipo].clone(); o.position.set(x, y, z); o.rotation.y = yaw; o.visible = false; w.scene.add(o); const c = { id, tipo, o, ...extra }; cosas.push(c); return c; }
function sembrar() {
  const r = rng(77), s = w.solido; let n = 0; const M = (tipo, x, z) => ponerCosa('v' + n++, tipo, x, z, s.suelo(x, z, 60) + 0.02, r() * 6.28);
  const seco = (x, z) => !s.agua(x, z) && s.terreno(x, z) > 0.12 && Math.abs(x) < 33 && z < 37 && Math.hypot(x + 11, z + 0.5) > 6 && libreDeRocas(x, z) && !s.troncos.some((t) => Math.hypot(t.x - x, t.z - z) < t.r + 0.3);
  const cerca = (tipo, n, dist, base) => { for (let i = 0, k = 0; i < 3000 && k < n; i++) { const b = base(), a = r() * 6.28, d = r.range(...dist), x = b[0] + Math.cos(a) * d, z = b[1] + Math.sin(a) * d; if (b[2] > 6 || !seco(x, z) || cosas.some((c) => Math.hypot(c.o.position.x - x, c.o.position.z - z) < 2.5)) continue; M(tipo, x, z); k++; } };
  const tr = s.troncos.filter((t) => t.y < 6), gordos = tr.filter((t) => t.r > 0.2), palmas = tr.filter((t) => t.r <= 0.2), de = (l) => () => { const t = r.pick(l); return [t.x, t.z, t.y]; }, libre = () => [r.range(-26, 27), r.range(-16, 34), 0];
  cerca('palo', 16, [0.8, 3], de(gordos)); cerca('bananas', 9, [0.5, 1.6], de(palmas.length ? palmas : tr)); cerca('flor', 9, [0, 1], libre);
  for (let i = 0, k = 0; i < 4000 && k < 14; i++) { const [x, z] = libre(); if (!seco(x, z) || ![0, 1, 2, 3].some((q) => s.agua(x + Math.cos(q * 1.57) * 1.6, z + Math.sin(q * 1.57) * 1.6))) continue; M('piedra', x, z); k++; }
  for (const [t, x] of [['flor', -6], ['bananas', 9], ['flor', 24]]) { const c = s.cima(x); M(t, x, c.z - 2.5); } // premio por llegar arriba
  for (const c of cosas) w.campo.despejar(c.o.position.x, c.o.position.y, c.o.position.z, 0.45); // sin maleza encima, que se vean
}
// Lo que hay para juntar en el monte nace y se va con cada trozo; su lugar depende solo del trozo.
function nacerTrozo(q) {
  const r = rng(((q.i + 311) * 92821) ^ ((q.j + 97) * 68917)), x0 = q.i * 31 - 62, z0 = q.j * 40 - 33, valle = q.i >= 0 && q.i < 4 && q.j >= 0 && q.j < 2, s = w.solido; let n = 0; q.cosas = [];
  const M = (tipo, x, z) => { const [ax, az] = avionLocal(x, z), id = `m${q.i}_${q.j}_${n++}`; if (waterD(x, z) < 0.7 || (Math.abs(ax) < 4 && az > -10 && az < 14) || (valle && z < 37) || Math.hypot(x - CABIN.x, z - CABIN.z) < 8) return; const y = s.terreno(x, z); if (y < 0.1) return; q.cosas.push(ponerCosa(id, tipo, x, z, y + 0.02, r() * 6.28)); };
  for (const t of q.troncos) { const u = r(), a = r() * 6.28, d = t.r + r.range(0.5, 2.2); if (t.palma ? u < 0.30 : u < 0.13) M(t.palma ? 'bananas' : 'palo', t.x + Math.cos(a) * d, t.z + Math.sin(a) * d); }
  if (r() < 0.55) M('flor', x0 + r() * 31, z0 + r() * 40); for (let i = 0, k = 0; i < 26 && k < 3; i++) { const x = x0 + r() * 31, z = z0 + r() * 40, d = waterD(x, z); if (d > 0.7 && d < 3) { M('piedra', x, z); k++; } }
  for (const c of q.cosas) w.campo.despejar(c.o.position.x, c.o.position.y, c.o.position.z, 0.4);
}
function morirTrozo(q) { for (const c of q.cosas || []) { c.o.removeFromParent(); const i = cosas.indexOf(c); if (i >= 0) cosas.splice(i, 1); } }
function sembrarAvion() { // comida para comer ahí mismo, remedios para llevar
  const p = (x, y, z) => avion.mundo(x, y, z), g = avion.g.rotation.y, P = [['bandeja', -0.74, PISO + 0.985, 0.90, 1.5], ['bandeja', -0.72, PISO + 0.985, 1.16, 1.6], ['bandeja', 0.60, PISO + 0.50, -1.12, 0.1], ['bandeja', -0.60, PISO + 0.50, -2.80, -0.15], ['bandeja', 0.16, PISO + 0.01, -5.0, 0.7], ['medicamento', 0.72, 0.075, 1.60, 0.4], ['medicamento', 0.62, 0.075, 1.60, 2.0], ['medicamento', -0.14, PISO + 0.01, -0.55, 1.1], ['medicamento', 1.05, PISO + 0.50, -3.0, 0.6]];
  P.forEach(([t, x, y, z, a], i) => { const q = p(x, y, z), c = ponerCosa('a' + i, t, q.x, q.z, q.y, g + a, { fijo: true }); c.o.rotation.set(-0.028, g + a, 0.075, 'YXZ'); c.o.traverse((m) => { if (m.isMesh) m.material = avion.mt(m.material); }); });
  const b = mod.objetos.botiquin.clone(); b.applyMatrix4(mat4(0.68, 0.06, 1.70, 0, Math.PI, 0)); b.traverse((m) => { if (m.isMesh) m.material = avion.mt(m.material); }); avion.g.add(b);
}
const soltar = (tipo, x, z) => ponerCosa(null, tipo, x, z, w.solido.suelo(x, z, j.y + 1) + 0.03, Math.random() * 6.28);

/* ---------- Pantallas ---------- */
function ir(e) {
  const antes = estado; estado = e; document.body.dataset.estado = e; soltarMandos(); tarea = null; const adentro = ['jugando', 'cuerpo'].includes(e);
  if (e !== 'jugando' && document.pointerLockElement) document.exitPointerLock();
  if (e === 'menu') { $('continuar').hidden = $('cargar').hidden = !partidas().some(Boolean); if (!['ajustes', 'cargando'].includes(antes)) { hombre.g.visible = true; brazos.g.visible = false; moverMenu = true; w.rehacerSombras(); } }
  if (e !== 'menu' && e !== 'ajustes' && e !== 'cargando') hombre.g.visible = false; if (e !== 'menu') brazos.g.visible = adentro || ((e === 'pausa' || e === 'inventario' || (e === 'ajustes' && volver === 'pausa')));
  if (e === 'jugando' && ['menu', 'carga', 'cine', 'cargando', 'durmiendo'].includes(antes)) w.rehacerSombras(); if (e === 'inventario') { S.suena('mochila', { vol: 0.5 }); abrirMochila(); } if (e === 'pausa' || e === 'inventario') guardar(); if (e === 'cuerpo') abrirCuerpo(); else brazos.revisa = null;
  if (e === 'cargando') listarPartidas(); S.callar(['pausa', 'fin', 'cine'].includes(e) || (e === 'ajustes' && volver === 'pausa'), 0.25);
  const foco = { menu: $('continuar').hidden ? 'nueva' : 'continuar', pausa: 'seguir', fin: 'finCargar', inventario: 'cerrar', ajustes: 'listo', cuerpo: 'cerrarCuerpo' }[e]; if (foco && !$(foco).hidden && matchMedia('(pointer:fine)').matches) $(foco).focus({ preventScroll: true }); else document.activeElement?.blur?.();
  medida = ''; medir();
}
async function empezar(datos, n = lugar) {
  S.iniciar(); lugar = n; for (const c of [...cosas]) if (c.id === null) { c.o.removeFromParent(); cosas.splice(cosas.indexOf(c), 1); } fauna.vaciar(); fauna.lleno = false; tarea = null; agachado = false; S.modo = null;
  j = new Jugador(w.solido, ajustes.dificultad); inv = { hacha: false, armado: false, palo: 0, piedra: 0, bananas: 0, flor: 0, cuero: 0, medicamento: 0, carne: [], pescado: [] }; tomados = {}; her = new Heridas(datos?.her); her.v++; pintaHer = 0;
  if (datos) { j.cargar(datos.j); for (const k in inv) { const v = datos.inv?.[k]; if (Array.isArray(inv[k]) ? Array.isArray(v) : typeof v === typeof inv[k]) inv[k] = Array.isArray(v) ? v.filter(Number.isFinite) : v; } for (const k in datos.tomados || {}) if (datos.tomados[k] > j.tiempo) tomados[k] = datos.tomados[k]; }
  avion.hacha.visible = !inv.hacha; brazos.equipar(inv.hacha && inv.armado); brazos.sac = 0; pantallaCompleta(); if (!datos) return verIntro(); const t = $('telon').style; t.opacity = 1; ir('cine'); fase = 'espera'; await w.preparar(j); j.y = Math.max(j.y, w.solido.suelo(j.x, j.z, j.y + 0.5)); t.opacity = 0; ir('jugando');
}
function nueva() { const l = partidas(), n = l.findIndex((p) => !p); if (n < 0) { eligeLugar = true; ir('cargando'); } else empezar(null, n); }
const tactil = matchMedia('(pointer:coarse)').matches;
function pantallaCompleta() { if (!tactil || Q.has('app')) return; document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }).then(() => screen.orientation?.lock?.('landscape')).catch(() => {}); }

/* ---------- Cargar partida ---------- */
let eligeLugar = false;
function listarPartidas() {
  $('caT').textContent = eligeLugar ? 'Nueva partida' : 'Cargar partida'; const cont = $('partidas'); cont.textContent = ''; const l = partidas(), dos = (v) => String(v).padStart(2, '0');
  l.forEach((p, i) => { const b = document.createElement('button'); b.className = 'partida'; if (!p) { b.innerHTML = '<b>Vacío</b>'; b.disabled = !eligeLugar; } else { const h = horaDe(p.j.tiempo); b.innerHTML = `<b>Día ${diaDe(p.j.tiempo)}</b><span>${dos(Math.floor(h))}:${dos(Math.floor(h % 1 * 60))}</span><i style="--v:${clamp(p.j.salud / 100)}"></i>`; }
    b.onclick = () => { if (!eligeLugar) return empezar(p, i); if (p && !b.dataset.ya) { b.dataset.ya = 1; b.innerHTML = '<b>¿Borrar?</b>'; return; } empezar(null, i); }; cont.append(b); });
}

/* ---------- Cinemática ---------- */
let fase = null, tDes = 0, listoMonte = false;
async function verIntro() {
  ir('cine'); fase = 'avion'; $('telon').style.opacity = 1; $('saltear').hidden = false; listoMonte = false; const p = avion.mundo(0, PISO, DESPERTAR); await intro.empezar(); w.preparar(p).then(() => { listoMonte = true; });
}
function alPiso() { if (fase !== 'avion') return; intro.cortar(); fase = 'negro'; $('telon').style.opacity = 1; }
function finCine() {
  const p = avion.mundo(0.02, PISO, DESPERTAR); Object.assign(j, { x: p.x, z: p.z, y: p.y, yaw: avion.g.rotation.y - 0.58, pitch: -0.62, modo: 'pie', enPiso: true, salud: 62, hambre: 58, sed: 52, energia: 60, descanso: 70, tiempo: 0 }); her.agregar('corte', 0.45); her.l[0].lado = 'L'; her.l[0].a = 0.1; her.l[0].u = 0.55; her.agregar('raspon', 0.4);
  fase = null; $('saltear').hidden = true; $('telon').style.opacity = 0; document.body.classList.remove('parpadea'); w.camera.rotation.order = 'YXZ'; ir('jugando'); guardar();
}
$('saltear').onclick = () => { if (fase === 'avion') alPiso(); else if (fase === 'despertar') finCine(); };
function pasoCine(dt) {
  if (fase === 'avion') { if (intro.tick(dt)) alPiso(); return; }
  if (fase === 'negro') { if (!listoMonte) return; fase = 'despertar'; tDes = 0; document.body.classList.add('parpadea'); $('telon').style.opacity = 0; S.callar(false, 2.5); S.suena('despertar', { vol: 0.7, a: S.cine }); w.rehacerSombras(); return; }
  if (fase !== 'despertar') return; tDes += dt; const c = w.camera, fin = despertar(tDes, c, avion), fov = c.aspect > 1 ? 60 : 74; if (c.fov !== fov) { c.fov = fov; c.updateProjectionMatrix(); } if (tDes > 6.4 && !pasoCine.q) { pasoCine.q = 1; S.suena('quejido1', { vol: 0.5, a: S.cine }); } if (tDes < 1) pasoCine.q = 0;
  Object.assign(j, { x: c.position.x, y: c.position.y - 1.6, z: c.position.z, yaw: avion.g.rotation.y }); avion.tick(j, 0); w.dibujar(reloj, false, 0); if (fin) finCine();
}

/* ---------- Configuración ---------- */
const NOMBRES = { apagadas: 'Apagadas', duras: 'Duras', suaves: 'Suaves', fluido: 'Fluido', equilibrado: 'Equilibrado', alto: 'Alto', explorador: 'Explorador', superviviente: 'Superviviente', amazonico: 'Amazónico' };
$('opciones').innerHTML = Object.entries(OPCIONES).map(([k, l]) => `<fieldset><legend>${{ sombras: 'Sombras', rendimiento: 'Rendimiento', dificultad: 'Dificultad' }[k]}</legend>${l.map((v) => `<label><input type="radio" name="${k}" value="${v}"${ajustes[k] === v ? ' checked' : ''}><span>${NOMBRES[v]}</span></label>`).join('')}</fieldset>`).join('');
const elegido = { ...ajustes };
$('opciones').onchange = (e) => { elegido[e.target.name] = e.target.value; if (e.target.name === 'sombras') w.sombras(e.target.value); $('listo').textContent = elegido.rendimiento === ajustes.rendimiento ? 'Listo' : 'Aplicar y recargar'; };
$('ajustes').onsubmit = (e) => {
  e.preventDefault(); const recarga = elegido.rendimiento !== ajustes.rendimiento; Object.assign(ajustes, elegido); guardado.poner('ajustes', ajustes); if (j) j.dif = DIFICULTAD[ajustes.dificultad];
  if (recarga) { guardar(); location.reload(); } else ir(volver);
};

/* ---------- Mandos ---------- */
const teclas = new Set(), ent = { x: 0, y: 0, correr: false, agachar: false, arriba: false }; let agachado = false, dedo = null, mira = null, saltoYa = false; const R = 44;
function soltarMandos() { teclas.clear(); dedo = mira = null; ent.x = ent.y = 0; ent.correr = ent.agachar = ent.arriba = false; palanca(0, 0); }
function palanca(x, y) { const p = $('palanca'); p.lastElementChild.style.transform = `translate(${x}px,${y}px)`; p.classList.toggle('corre', ent.correr); }
const zona = $('tactil');
zona.addEventListener('pointerdown', (e) => {
  if (e.pointerType === 'mouse') { if (document.pointerLockElement) golpear(); else zona.requestPointerLock?.()?.catch?.(() => {}); mira = { id: e.pointerId, x: e.clientX, y: e.clientY }; return; }
  zona.setPointerCapture(e.pointerId); if (e.clientX < innerWidth * 0.42 && !dedo) { dedo = { id: e.pointerId, x: e.clientX, y: e.clientY }; const p = $('palanca').style; p.left = clamp(e.clientX - 58, 6, innerWidth) + 'px'; p.top = clamp(e.clientY - 58, 6, innerHeight - 122) + 'px'; p.bottom = 'auto'; } else if (!mira) mira = { id: e.pointerId, x: e.clientX, y: e.clientY };
});
const mirar = (dx, dy, k) => { if (!j) return; j.yaw -= dx * k; j.pitch = clamp(j.pitch - dy * k, -1.45, 1.45); };
addEventListener('pointermove', (e) => {
  if (estado === 'cuerpo' && gira?.id === e.pointerId) { brazos.revisa.giro = clamp(brazos.revisa.giro + (e.clientY - gira.y) * 0.011 + (e.clientX - gira.x) * 0.006, -2.9, 2.9); gira.x = e.clientX; gira.y = e.clientY; return; }
  if (estado !== 'jugando') return; if (document.pointerLockElement) return mirar(e.movementX, e.movementY, 0.0022);
  if (dedo?.id === e.pointerId) { const dx = e.clientX - dedo.x, dy = e.clientY - dedo.y, d = Math.hypot(dx, dy), k = d > R ? R / d : 1; ent.x = dx * k / R; ent.y = -dy * k / R; ent.correr = d > R * 1.3 && ent.y > 0.2; palanca(dx * k, dy * k); } else if (mira?.id === e.pointerId) { mirar(e.clientX - mira.x, e.clientY - mira.y, 0.0052); mira.x = e.clientX; mira.y = e.clientY; }
});
const alzar = (e) => { if (gira?.id === e.pointerId) gira = null; if (dedo?.id === e.pointerId) { dedo = null; ent.x = ent.y = 0; ent.correr = false; palanca(0, 0); $('palanca').removeAttribute('style'); } if (mira?.id === e.pointerId) mira = null; }; addEventListener('pointerup', alzar); addEventListener('pointercancel', alzar);
const enAgua = () => j?.modo === 'agua';
$('bSalto').onpointerdown = () => { saltoYa = true; ent.arriba = true; }; $('bAgacha').onpointerdown = () => { if (enAgua()) ent.agachar = true; else agachado = !agachado; }; for (const n of ['pointerup', 'pointercancel', 'pointerleave']) { $('bSalto').addEventListener(n, () => { ent.arriba = false; }); $('bAgacha').addEventListener(n, () => { ent.agachar = false; }); }
const actuar = () => { if (estado === 'jugando' && !tarea && !brazos.alc) accion?.f(); };
// Los lectores de pantalla y el teclado activan los botones con click, sin pointerdown.
for (const [id, f] of [['bSalto', () => { saltoYa = true; }], ['bAgacha', () => { agachado = !agachado; }], ['bGolpe', golpear], ['bAccion', actuar]]) $(id).onclick = (e) => { if (e.detail === 0) f(); };
$('bGolpe').onpointerdown = golpear; $('bAccion').onpointerdown = actuar;
addEventListener('pointerdown', () => S.iniciar(), { passive: true }); addEventListener('touchend', () => S.iniciar(), { passive: true }); // el audio arranca con el primer toque
const cierra = () => { if (estado === 'jugando') ir('pausa'); else if (['inventario', 'pausa', 'cuerpo'].includes(estado)) ir('jugando'); else if (estado === 'ajustes') $('listo').click(); else if (estado === 'cargando') ir('menu'); else return false; return true; };
addEventListener('keydown', (e) => {
  S.iniciar(); if (e.code === 'Escape' && !e.repeat) { cierra(); return; }
  if (e.code === 'Tab' && (estado === 'jugando' || estado === 'inventario') && !e.repeat) { if (estado === 'jugando') { e.preventDefault(); ir('inventario'); } return; }
  if (e.code === 'KeyQ' && !e.repeat && (estado === 'jugando' || estado === 'cuerpo')) return ir(estado === 'cuerpo' ? 'jugando' : 'cuerpo');
  if (estado !== 'jugando') return; if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) saltoYa = true; } if (e.repeat) return; teclas.add(e.code); if (e.code === 'KeyE') actuar(); if (e.code === 'KeyC' && !enAgua()) agachado = !agachado; if (e.code === 'KeyF') golpear();
});
addEventListener('keyup', (e) => teclas.delete(e.code)); addEventListener('blur', () => teclas.clear()); addEventListener('contextmenu', (e) => { if (estado === 'jugando') e.preventDefault(); });
document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && estado === 'jugando' && !tactil && j && !Q.has('manual')) ir('pausa'); });
document.addEventListener('visibilitychange', () => { S.pausar(document.hidden); if (document.hidden && ['jugando', 'cuerpo'].includes(estado)) ir('pausa'); });
window.atras = cierra; // botón "atrás" de Android
function leerMandos() {
  const k = (...l) => l.some((c) => teclas.has(c)), x = (k('KeyD', 'ArrowRight') ? 1 : 0) - (k('KeyA', 'ArrowLeft') ? 1 : 0), y = (k('KeyW', 'ArrowUp') ? 1 : 0) - (k('KeyS', 'ArrowDown') ? 1 : 0), e = j.ent; if (tarea || estado !== 'jugando') { e.x = e.y = 0; e.correr = false; saltoYa = false; return; }
  e.x = x || ent.x; e.y = y || ent.y; e.correr = ent.correr || k('ShiftLeft', 'ShiftRight'); if (e.correr && agachado && Math.hypot(e.x, e.y) > 0.5) agachado = false; if (enAgua()) agachado = false; if (saltoYa && agachado) { agachado = false; saltoYa = false; }
  e.agachar = enAgua() ? ent.agachar || k('KeyC', 'ControlLeft') : agachado; e.arriba = ent.arriba || k('Space'); if (saltoYa) e.saltar = true; saltoYa = false;
}

/* ---------- Acciones ---------- */
let accion = null, sorbo = 0; const ojo = vec(0, 0, 0), dir = vec(0, 0, 0), _v = vec(0, 0, 0);
const lleno = (k) => cuantos(k) >= COSAS[k].max;
function sumarCosa(k) { if (lleno(k)) return false; if (Array.isArray(inv[k])) inv[k].push(Math.round(j.tiempo)); else inv[k]++; S.suena('juntar', { vol: 0.5 }); return true; }
function sacarCosa(c) { c.o.visible = false; if (c.id === null) { c.o.removeFromParent(); cosas.splice(cosas.indexOf(c), 1); } else tomados[c.id] = c.fijo ? NUNCA : j.tiempo + REBROTE; }
const enMano = (o) => o.traverse((m) => { m.layers.set(3); m.castShadow = false; });
function buscarAccion() {
  if (tarea || j.modo === 'pared' || j.modo === 'sube') return null; let mejor = null, m = 0.62; const vale = (p, max = 2.5) => { _v.copy(p).sub(ojo); const d = _v.length(); return d > max ? 0 : _v.dot(dir) / d + (d < 1.9 ? 0.12 : 0); };
  for (const c of cosas) { if (!c.o.visible) continue; const a = vale(c.o.position); if (a > m) { m = a; mejor = c; } }
  if (!inv.hacha && avion.d < 14 && vale(avion.hachaP) > Math.max(0.7, m)) return { t: 'Agarrar hacha', i: 'i-hacha', f() { brazos.alcanzar(avion.hachaP, () => { inv.hacha = inv.armado = true; avion.hacha.visible = false; brazos.equipar(true); S.suena('carne', { vol: 0.8 }); S.suena('metal', { vol: 0.12 }); }); } };
  if (mejor) { const c = mejor, D = COSAS[c.tipo]; if (D.comer) return { t: 'Comer', i: 'i-comer', f() { brazos.alcanzar(c.o.position, () => { sacarCosa(c); S.suena('comer', { vol: 0.7 }); for (const k in D.comer) j.sumar(k, D.comer[k]); }); } };
    if (!lleno(c.tipo)) return { t: 'Agarrar ' + D.n[0].toLowerCase(), i: 'i-mano', f() { const o = mod.objetos[c.tipo].clone(); enMano(o); brazos.alcanzar(c.o.position, () => { if (c.o.visible && sumarCosa(c.tipo)) sacarCosa(c); }, o); } }; }
  const a = inv.armado && fauna.presa(ojo, dir); if (a) { const cu = a.resta.cuero > 0; if (!lleno(cu ? 'cuero' : a.resta.pescado ? 'pescado' : 'carne')) return { t: cu ? 'Despellejar' : 'Carnear', i: 'i-cuchilla', f() { tarea = { t: 0, dur: cu ? 2.6 : 1.8, f() { const k = fauna.sacarParte(a); if (k) sumarCosa(k); } }; S.suena('cuerear', { vol: 0.7 }); } }; }
  const ax = j.x - Math.sin(j.yaw) * 0.9, az = j.z - Math.cos(j.yaw) * 0.9; if (!j.sub && j.sed < 97 && (enAgua() || (j.pitch < 0.1 && w.solido.agua(ax, az) && w.solido.suelo(ax, az, j.y + 0.3) < 0.2))) return { t: 'Beber', i: 'i-gota', f() { if (sorbo > 0) return; sorbo = 0.45; j.sumar('sed', 14); S.suena('beber', { vol: 0.5 }); } };
  return null;
}
function golpear() { if (estado === 'jugando' && !tarea && inv.armado && !brazos.alc && !['pared', 'sube', 'agua'].includes(j.modo) && j.energia > 3 && brazos.pegar()) { j.sumar('energia', -3); S.suena('aleteo', { vol: 0.10, tono: 1.5 }); } }
function impacto() {
  const b = fauna.golpe(ojo, dir); if (b) { sacudon = 0.8; S.suena('carne', { vol: 0.8, p: b.p }); return; }
  let t = null, m = 2.3; for (const q of w.solido.cercanos(j.x, j.z)) { const dx = q.x - j.x, dz = q.z - j.z, d = Math.hypot(dx, dz), l = d - q.r; if (l < m && l < 1.5 && (dx * -Math.sin(j.yaw) + dz * -Math.cos(j.yaw)) / d > 0.8 && j.y < q.y + q.h) { m = l; t = q; } }
  if (!t) return; const a = Math.atan2(j.x - t.x, j.z - t.z), p = _v.set(t.x + Math.sin(a) * t.r, ojo.y - 0.25, t.z + Math.cos(a) * t.r); astillas.soltar(p, 9, vec(Math.sin(a), 0, Math.cos(a))); sacudon = 1; S.suena(elige(['hachazo1', 'hachazo2']), { vol: 0.9, var: 0.09 });
  if (++t.golpes % 4 === 0) { soltar('palo', t.x + Math.sin(a + 0.7) * (t.r + 0.75), t.z + Math.cos(a + 0.7) * (t.r + 0.75)); S.suena('rama', { vol: 0.6 }); }
}
// Astillas y gotas: puñados de piezas chicas que saltan y caen
let sacudon = 0, astillas, gotas; const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = vec(1, 1, 1);
class Puñado {
  constructor(g, color, dura) { const m = new THREE.MeshLambertMaterial({ color }); m.onBeforeCompile = (s) => { Object.assign(s.uniforms, U); }; this.m = new THREE.InstancedMesh(g, m, 48); this.m.frustumCulled = false; this.m.count = 0; this.m.visible = false; this.l = []; this.dura = dura; w.scene.add(this.m); }
  soltar(p, n, d = null, f = 1) { for (let i = 0; i < n && this.l.length < 48; i++) this.l.push({ p: p.clone(), v: vec((d ? d.x * (1 + Math.random()) : 0) + (Math.random() - 0.5) * 2 * f, (0.8 + Math.random() * 2.2) * f, (d ? d.z * (1 + Math.random()) : 0) + (Math.random() - 0.5) * 2 * f), g: Math.random() * 6, t: this.dura, s: 0.5 + Math.random() }); }
  mover(dt) { let n = 0; for (let i = this.l.length - 1; i >= 0; i--) { const c = this.l[i]; if ((c.t -= dt) <= 0) { this.l.splice(i, 1); continue; } c.v.y -= 9.8 * dt; c.p.addScaledVector(c.v, dt); c.g += dt * 14; this.m.setMatrixAt(n++, _m.compose(c.p, _q.setFromEuler(_e.set(c.g, c.g * 0.7, 0)), _s.setScalar(c.s))); } this.m.count = n; this.m.visible = n > 0; if (n) this.m.instanceMatrix.needsUpdate = true; }
}

/* ---------- Daño, heridas y muerte ---------- */
const destello = (f) => { $('golpazo').animate([{ opacity: 0 }, { opacity: f, offset: 0.12 }, { opacity: f * 0.85, offset: 0.5 }, { opacity: 0 }], { duration: 520, easing: 'ease-out' }); };
function lastimar(d, causa, tipo, f = 0.5) { j.herir(d * j.dif.golpe, causa); if (tipo) her.agregar(tipo, clamp(f)); if (d >= 6) S.suena(elige(['quejido1', 'quejido2']), { vol: 0.8 }); }
const alAtacar = (a) => { const c = a.c, d = c.d * (0.8 + 0.4 * Math.random()); lastimar(d, c.herida === 'vibora' ? 'veneno' : c.muerde || c.asoma ? 'agua' : 'animal', c.herida, d / 34); if (c.herida !== 'picadura') { sacudon = 1.6; gotas.soltar(_v.copy(ojo).addScaledVector(dir, 0.5), 7, null, 0.8); } };
const TIPS = {
  caida: ['Antes de saltar, mirá abajo: más de tres metros ya lastima.', 'Un acantilado se baja de espaldas y sin apuro.'], ahogo: ['El aire se va con el cansancio: subí a respirar antes de quedarte sin fuerza.', 'Nadar contra la corriente agota. Cruzá en diagonal, dejándote llevar.'], sed: ['La sed mata mucho antes que el hambre. Dormí cerca del agua.'], hambre: ['Los animales vuelven siempre a la orilla a tomar agua. Esperalos ahí.', 'Las palmeras tiran fruta al pie: revisá abajo.'],
  animal: ['Al yaguareté no le des la espalda ni corras: mirándolo de frente duda.', 'De noche se caza y se es cazado. Buscá un lugar cerrado para dormir.'], agua: ['El yacaré espera quieto en la orilla. Mirá el agua antes de agacharte.', 'La sangre en el agua llama a las pirañas. No entres al río lastimado.', 'Arrastrá los pies en el agua playa: la raya se corre si la sentís.'], veneno: ['La mayoría de las víboras muerde por debajo de la rodilla. Mirá dónde pisás entre las hojas.'], infeccion: ['En la selva una herida chica se infecta en horas. Revisate seguido.', 'El agua del río ensucia las heridas abiertas.'],
};
function morir() {
  const n = diaDe(j.tiempo), l = TIPS[j.muerto] || TIPS.animal; $('finDias').textContent = n; $('finTxt').textContent = n === 1 ? 'día' : 'días'; $('tip').textContent = elige(l); $('finCargar').hidden = !partidas().some(Boolean); S.suena('grito', { vol: 0.6, a: S.salida }); ir('fin');
}
let mosT = 90;
function mosquitos(dt, h) { if ((mosT -= dt) > 0) return; mosT = 70 + Math.random() * 120; if (!(h > 17.6 || h < 6.4) || enAgua() || adentro() > 0.5 || j.ritmo > 3.5) return; S.suena('mosquito', { vol: 0.35, sube: 0.8 }); if (Math.random() < 0.30) setTimeout(() => { if (estado === 'jugando') lastimar(1, 'infeccion', 'picadura', 0.2); }, 3200); }
const adentro = () => { if (avion.dentro(j)) return 1; const l = w.solido.local(j.x, j.z); return Math.abs(l.x) < 4.2 && l.z > -3.2 && l.z < 3.4 && j.y > CABIN.y + 0.3 ? 0.6 : 0; };

/* ---------- Dormir ---------- */
const puedeDormir = () => estado === 'jugando' && !tarea && j.modo === 'pie' && j.enPiso && j.ritmo < 0.5 && !w.solido.agua(j.x, j.z) && (esNoche(horaDe(j.tiempo)) || j.descanso < 40) && !fauna.l.some((a) => a.c.d > 5 && a.est !== 'muerto' && a.d < 24);
async function dormir() {
  if (!puedeDormir()) return; const espera = (ms) => new Promise((r) => setTimeout(r, calmo || Q.has('manual') ? 30 : ms)), h = horaDe(j.tiempo), noche = esNoche(h) || h > 16, horas = noche ? (30.5 - h) % 24 : 3, techo = adentro(); let duerme = horas, susto = null; if (!techo && Math.random() < 0.34) { duerme = horas * (0.25 + 0.6 * Math.random()); susto = Math.random() < 0.7 ? 'bicho' : 'jaguar'; }
  ir('durmiendo'); const T0 = $('telon'); T0.classList.add('lento'); T0.style.opacity = 1; S.suena('jadeo', { vol: 0.12, tono: 0.6 }); await espera(1500);
  let s = DIA * duerme / 24; const g = j.dif.gasto; for (let t = 0; t < s && !j.muerto; t += 5) { const d = her.tick(5); if (d) j.herir(d * 5 * 0.7, 'infeccion'); j.sumar('hambre', -6.5 * g * 5 / 60 * 0.55); j.sumar('sed', -9.5 * g * 5 / 60 * 0.5); j.tiempo += 5; } if (j.hambre > 15 && j.sed > 15) j.sumar('salud', 3.2 * duerme); j.sumar('descanso', 13 * duerme); j.energia = 100; j.agotado = false; j.golpe = 0;
  fauna.vaciar(); fauna.lleno = false; w.camera.position.set(j.x, j.y + j.ojos, j.z); w.rehacerSombras(); await espera(900); T0.style.opacity = 0; if (j.muerto) { T0.classList.remove('lento'); return morir(); }
  ir('jugando'); if (susto === 'bicho') lastimar(3, 'veneno', Math.random() < 0.8 ? 'picadura' : 'vibora', 0.4); else if (susto === 'jaguar') { fauna.tick(0.01, j, w.cielo.noche); const a = Math.random() * 6.28; fauna.poner('jaguar', j.x + Math.cos(a) * 17, j.z + Math.sin(a) * 17, 1); S.suena('jaguar', { vol: 0.9 }); } await espera(1600); T0.classList.remove('lento'); guardar(false);
}
$('bDormir').onclick = dormir;

/* ---------- Medidor: calcado del dibujo de referencia ---------- */
const arco = (r, a, b) => { const p = (g) => [112.5 + r * Math.sin(g * Math.PI / 180), 112.5 - r * Math.cos(g * Math.PI / 180)].map((v) => v.toFixed(2)).join(' '); return `M${p(a)}A${r} ${r} 0 0 ${b > a ? 1 : 0} ${p(b)}`; };
const PANZA = 'M115 176C113 176.300 111 176.700 109 176.500C106 176.200 100.800 175.600 97 174.300C91.700 172.500 83.700 168.500 77 165.500C75 166.800 73 168 71 169.300C66.700 165.500 62.400 161.800 58 158C59.400 156.600 60.400 154.800 62 153.700C64 152.400 67.800 152.100 70 150.200C72.700 147.800 74.800 142.500 78 139.500C81.200 136.500 86.600 135.100 89.400 132C92.100 129 92.900 123.700 94.700 121C96.200 118.900 98.600 117.700 100.500 116C100.200 112 99.200 107.800 99.500 104C99.800 100.200 102.900 96.700 102.300 93C101.600 89.300 96.900 85.700 95.700 82C94.600 78.500 95.400 74.700 95.200 71C92.600 69.700 89.900 68.700 87.600 67C85.300 65.300 83.200 63.300 81.500 61C79.700 58.500 78.300 55 76.700 52C77.200 51.200 77.300 50.200 78 49.700C80.200 48.300 87.500 44.600 90 43.700C91 43.400 92.300 43.800 93 44.600C94.500 46.200 97 50.400 99 53.300C104.300 51.400 110.700 48.700 115 47.700C118.300 47 121.700 47 125 47.500C129.200 48.200 136.200 50.300 140 51.700C142.800 52.700 145.500 54.100 148 55.700C150.700 57.300 153.600 59.200 156 61.500C158.900 64.200 162.600 68.200 165.300 72C168.300 76.400 172.300 83.500 174.300 88C175.900 91.500 176.900 95.200 177.500 99C178.200 103.300 178.800 109 178.500 114C178.100 119 176.900 124.200 175.300 129C173.600 134 170.200 140.400 168.300 144C167.100 146.300 165.700 148.500 164 150.400C161.500 153.300 156 158.800 153 161.500C150.900 163.400 148.500 165 146 166.300C142.200 168.300 135.200 171.700 130 173.300C125.200 174.800 118.500 175.500 115 176z'.replace(/(\.\d)00/g, '$1');
const GOTA = 'M68 128.300C66.400 128.700 64.600 128.700 63 128.300C60.900 127.700 57.700 126.700 55.600 125C53.400 123.300 51.100 120.300 49.700 118C48.500 115.900 47.800 113.400 47.500 111C47.200 108.500 47.200 105.600 47.700 103C48.200 100.300 49.500 97.600 50.700 95C52.500 91 56.200 83.500 58.700 79C60.900 75.200 63.600 71.700 66 68C69.800 74 74.400 80.800 77.300 86C79.600 90.200 81.900 95.500 83.300 99C84.300 101.600 85.300 104.500 85.500 107C85.600 109.400 85 111.800 84.300 114C83.500 116.200 82.400 118.500 81 120.400C79.600 122.300 78 124.100 76 125.300C73.800 126.600 70.200 127.800 68 128.300z'.replace(/(\.\d)00/g, '$1');
$('medidor').innerHTML = `<svg viewBox="0 0 225 225" stroke="none"><defs><clipPath id="cP"><path d="${PANZA}"/></clipPath><clipPath id="cG"><path d="${GOTA}"/></clipPath>
${[['gR', '#fe4d5b', '#a8181d'], ['gC', '#00e9f3', '#007186'], ['gA', '#38b5fc', '#1154bb']].map(([i, a, b]) => `<linearGradient id="${i}" gradientUnits="userSpaceOnUse" x1="0" y1="16" x2="0" y2="209"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`).join('')}</defs>
<circle cx="112.5" cy="112.5" r="110"/><g fill="none" stroke-linecap="butt"><path d="${arco(93.8, -2.2, -177.8)}" stroke="#2b0a0c" stroke-width="7.4"/><path d="${arco(93.8, 2.2, 177.8)}" stroke="#04282d" stroke-width="7.4"/><path d="${arco(103.6, 1.8, 178.2)}" stroke="#0a1e38" stroke-width="7"/>
<path id="mSalud" pathLength="100" d="${arco(93.8, -177.8, -2.2)}" stroke="url(#gR)" stroke-width="7.4"/><path id="mEnergia" pathLength="100" d="${arco(93.8, 177.8, 2.2)}" stroke="url(#gC)" stroke-width="7.4"/><path id="mDescanso" pathLength="100" d="${arco(103.6, 178.2, 1.8)}" stroke="url(#gA)" stroke-width="7"/>
${Array.from({ length: 10 }, (_, i) => `<path d="${arco(103.6, -1.8 - i * 17.7, -1.8 - i * 17.7 - 16)}" stroke="#3b3b3b" stroke-width="7"/>`).join('')}</g>
<path d="${PANZA}" fill="#4b4b4b"/><g clip-path="url(#cP)"><rect id="mHambre" x="50" y="43" width="135" height="134" fill="#e3e3e3"/></g><path d="${GOTA}" fill="#0c3339"/><g clip-path="url(#cG)"><rect id="mSed" x="44" y="67.500" width="46" height="61.500" fill="#3fd6e4"/></g></svg>`;
let lecturaT = 0;
function pintarMedidor(dt) {
  const s = (id, v) => { const e = $(id), t = `${v.toFixed(1)} 200`; if (e.getAttribute('stroke-dasharray') !== t) e.setAttribute('stroke-dasharray', t); e.classList.toggle('bajo', v < 22); }, f = (id, h, v) => { const e = $(id), t = `translate(0 ${(h * (1 - v / 100)).toFixed(1)})`; if (e.getAttribute('transform') !== t) e.setAttribute('transform', t); e.parentNode.classList.toggle('bajo', v < 22); };
  s('mSalud', j.salud); s('mEnergia', j.energia); s('mDescanso', j.descanso); f('mHambre', 134, j.hambre); f('mSed', 61.5, j.sed);
  if ((lecturaT -= dt) < 0) { lecturaT = 4; $('medidor').setAttribute('aria-label', `Salud ${Math.round(j.salud)}, aguante ${Math.round(j.energia)}, descanso ${Math.round(j.descanso)}, comida ${Math.round(j.hambre)}, agua ${Math.round(j.sed)}`); }
}

/* ---------- Mochila ---------- */
let elegida = null;
const nombre = (k) => { const n = cuantos(k), f = COSAS[k].fresca ? inv[k].filter((_, i) => podrida(k, i)).length : 0; return f && f === n ? `${COSAS[k].n[0]} podrid${k === 'carne' ? 'a' : 'o'}${n > 1 ? ` ×${n}` : ''}` : n > 1 ? `${COSAS[k].n[1]} ×${n}` : COSAS[k].n[0]; };
function abrirMochila() { elegida = null; moch.armar(cuantos, podrida); rotular(); }
function rotular() {
  const cont = $('cosas'); cont.textContent = ''; for (const { k, x0, x1, y0, y1 } of moch.lugares()) {
    const e = document.createElement('button'), s = document.createElement('span'); s.textContent = nombre(k); e.append(s); e.setAttribute('aria-pressed', k === elegida); const alto = Math.max(60, y1 - y0 + 26);
    Object.assign(e.style, { left: clamp((x0 + x1) / 2, 60, innerWidth - 60) + 'px', top: Math.min((y0 + y1) / 2 + 12, innerHeight - alto / 2 - 4) + 'px', width: Math.max(64, x1 - x0 + 8) + 'px', height: alto + 'px' }); e.onclick = () => { elegida = elegida === k ? null : k; rotular(); }; cont.append(e);
    if (k === elegida) { const b = document.createElement('div'); b.className = 'usos'; const mal = COSAS[k].fresca && inv[k].some((_, i) => podrida(k, i)), l = k === 'mochila' ? [] : k === 'hacha' ? [[inv.armado ? 'Guardar' : 'Empuñar', () => { inv.armado = !inv.armado; brazos.equipar(inv.armado); }]] : [COSAS[k].usar && [COSAS[k].usar, () => usar(k)], [mal ? 'Tirar podrido' : 'Tirar', () => { if (Array.isArray(inv[k])) inv[k].splice(mal ? inv[k].findIndex((_, i) => podrida(k, i)) : 0, 1); else inv[k]--; S.suena('juntar', { vol: 0.3, tono: 0.8 }); }]].filter(Boolean);
      for (const [t, f] of l) { const q = document.createElement('button'); q.textContent = t; q.onclick = () => { f(); if (!cuantos(k)) elegida = null; moch.armar(cuantos, podrida); rotular(); }; b.append(q); } if (l.length) { cont.append(b); const m = b.offsetWidth / 2 + 8; Object.assign(b.style, { left: clamp((x0 + x1) / 2, m, innerWidth - m) + 'px', top: clamp((y0 + y1) / 2, 36, innerHeight - 70) + 'px' }); } }
  }
}
function usar(k) { const c = COSAS[k]; if (cuantos(k) < 1 || (!c.cura && Object.keys(c.da).every((q) => j[q] > 98))) return; if (c.cura && j.salud > 98 && !her.l.length) return; inv[k]--; for (const q in c.da) j.sumar(q, c.da[q]); if (c.cura) her.curar(); S.suena(c.cura ? 'pastilla' : k === 'flor' ? 'hojas' : 'comer', { vol: 0.6, dura: k === 'flor' ? 1.2 : 0 }); }

/* ---------- Revisarse el cuerpo ---------- */
let gira = null;
function abrirCuerpo() { const n = (l) => her.l.filter((h) => h.lado === l).length, peor = [...her.l].sort((a, b) => b.inf + b.f - a.inf - a.f)[0]; brazos.revisa = { lado: peor?.lado || 'L', giro: peor ? girar(peor) : 0 }; if (n('L') + n('R') === 0) brazos.revisa.giro = 0; listarHeridas(); }
const girar = (h) => brazos.haciaVos(h.lado, h.a);
function listarHeridas() {
  const c = $('listaHeridas'); c.textContent = ''; for (const h of her.l) { const b = document.createElement('button'); b.textContent = her.nombre(h); b.className = h.cura ? 'curada' : h.inf > 0.35 ? 'mala' : ''; b.onclick = () => { brazos.revisa = { lado: h.lado, giro: girar(h) }; }; c.append(b); }
  const m = $('curar'); m.hidden = !inv.medicamento || !her.l.some((h) => !h.cura); m.textContent = `Medicamento ×${inv.medicamento}`; c.dataset.v = her.l.map((h) => her.nombre(h) + h.cura).join();
}
$('curar').onclick = () => { usar('medicamento'); listarHeridas(); }; $('otroBrazo').onclick = () => { brazos.revisa = { lado: brazos.revisa.lado === 'L' ? 'R' : 'L', giro: 0 }; };
$('girar').onpointerdown = (e) => { gira = { id: e.pointerId, x: e.clientX, y: e.clientY }; }; $('bCuerpo').onclick = () => ir('cuerpo'); $('cerrarCuerpo').onclick = () => ir('jugando');

/* ---------- Cámara y bucle ---------- */
let medida = '', escala = 1, acc = 0, cnt = 0, ultimo = 0, kfov = 0, incl = 0, guardaT = 20, congelado = false, moverMenu = false, bajaP = 0;
function medir() {
  if (!w) return; const W = innerWidth, H = innerHeight, k = (+Q.get('dpr') || Math.min(devicePixelRatio || 1, T.dpr)) * escala, id = [W, H, k, estado].join(); if (id === medida) return; medida = id; w.medir(W, H, k); w.camera.aspect = W / H; w.camera.updateProjectionMatrix(); intro.cam.aspect = W / H; intro.cam.fov = W > H ? 58 : 82; intro.cam.updateProjectionMatrix(); congelado = false; if (estado === 'inventario') { moch.armar(cuantos, podrida); rotular(); }
}
addEventListener('resize', () => { medida = ''; medir(); });
const VISTA = { hombre: [-3.1, 16.4], cam: [-2.15, 19.0] };
function camaraMenu(t) {
  const c = w.camera, a = c.aspect, [hx, hz] = VISTA.hombre, [cx, cz] = VISTA.cam, y = w.solido.suelo(hx, hz, 9), s = calmo ? 0 : 1; hombre.g.position.set(hx, y, hz);
  c.fov = a > 1 ? 34 : 46; c.updateProjectionMatrix(); c.position.set(cx + Math.sin(t * 0.13) * 0.07 * s, y + 1.46 + Math.sin(t * 0.17) * 0.02 * s, cz); const f = Math.atan2(c.position.x - hx, c.position.z - hz); hombre.g.rotation.y = f + 0.32;
  const lado = a > 1 ? -Math.atan(Math.tan(c.fov * Math.PI / 360) * a * 0.47) : 0; c.rotation.set(a > 1 ? -0.02 : -0.05, f - lado, 0);
}
function camaraJuego(dt) {
  const c = w.camera, f = j.fase, k = calmo ? 0 : 1, corre = clamp((j.ritmo - 3) / 2), pie = j.modo === 'pie' && j.enPiso, am = pie ? clamp(j.ritmo / 2.5) * (0.022 + 0.028 * corre) * k : 0, lat = Math.cos(f * 0.5) * am * 0.7;
  kfov += ((corre && pie ? 1 : 0) - kfov) * (1 - Math.exp(-5 * dt)); const meta = j.modo === 'pared' ? Math.sin(f) * 0.035 * k : j.modo === 'agua' ? Math.sin(f * 0.5) * 0.02 * k : -j.ent.x * 0.012 * k; incl += (meta - incl) * (1 - Math.exp(-6 * dt)); sacudon = Math.max(0, sacudon - dt * 7);
  bajaP += ((tarea || brazos.alc?.t < 0.6 && brazos.alc.p.y < j.y + 0.7 ? 1 : 0) - bajaP) * (1 - Math.exp(-5 * dt)); c.position.set(j.x + Math.cos(j.yaw) * lat, j.y + j.ojos - Math.abs(Math.sin(f * 0.5)) * am * 1.4 - 0.09 * Math.sin(j.sa * Math.PI) * k - bajaP * Math.min(0.42, j.ojos - 0.75), j.z - Math.sin(j.yaw) * lat); if (j.modo === 'pared') c.position.y += Math.abs(Math.sin(f)) * 0.03 * k;
  const rev = brazos.rev; c.rotation.set(clamp(lerp(j.pitch, -0.12, rev) - 0.02 * sacudon * k + 0.03 * j.golpe * k, -1.5, 1.5), j.yaw, incl + sacudon * 0.03 * j.golpe * k); const fov = lerp((c.aspect > 1 ? 60 : 74) + 4 * kfov * k, c.aspect > 1 ? 46 : 62, rev); if (Math.abs(fov - c.fov) > 0.05) { c.fov = fov; c.updateProjectionMatrix(); } c.updateMatrixWorld();
  ojo.copy(c.position); dir.set(0, 0, -1).applyQuaternion(c.quaternion);
}
let iconos = '';
function interfaz(dt) {
  accion = estado === 'jugando' ? buscarAccion() : null; const b = $('bAccion'), t = accion?.t || (tarea ? b.dataset.t : ''); if (b.dataset.t !== t) { b.dataset.t = t; b.hidden = !t; if (t) { b.lastElementChild.textContent = t; b.querySelector('use').setAttribute('href', '#' + accion.i); } } b.style.setProperty('--v', tarea ? clamp(tarea.t / tarea.dur).toFixed(2) : 0);
  const pared = j.modo === 'pared', agua = enAgua(), trepa = !pared && w.solido.escalable(j.x, agua ? 0.5 : j.y + 1.1, j.z, -Math.sin(j.yaw), -Math.cos(j.yaw)), duerme = puedeDormir(), mal = her.infectadas > 0, id = [pared, agua, !!trepa, j.gacho, inv.armado, duerme, mal].join();
  if (id !== iconos) { iconos = id; const s = $('bSalto'), g = $('bAgacha'); s.querySelector('use').setAttribute('href', pared ? '#i-soltar' : trepa ? '#i-trepar' : '#i-salto'); s.setAttribute('aria-label', pared ? 'Soltarse de la pared' : trepa ? 'Trepar' : agua ? 'Subir' : 'Saltar'); s.classList.toggle('on', !!trepa); g.setAttribute('aria-label', agua ? 'Bucear' : j.gacho ? 'Pararse' : 'Agacharse'); g.classList.toggle('on', j.gacho); g.hidden = pared; $('bGolpe').hidden = !inv.armado || pared || agua; $('bDormir').hidden = !duerme; $('bCuerpo').classList.toggle('mal', mal); }
  sorbo = Math.max(0, sorbo - dt); pintarMedidor(dt); $('dolor').style.opacity = clamp(Math.max(j.golpe * 0.75, (32 - j.salud) / 42)).toFixed(2);
}
const menuJ = { x: -2.15, y: 0, z: 19, ojos: 1.5, yaw: 0, sub: false, modo: 'menu', ritmo: 0, enPiso: true, agotado: false };
function vivir(dt) { // lo que corre mientras estás en el mundo
  w.revisa = estado === 'cuerpo' ? brazos.rev : 0; leerMandos(); j.tick(dt); j.ent.saltar = false; const h = horaDe(j.tiempo); if (tarea && (tarea.t += dt) >= tarea.dur) { const f = tarea.f; tarea = null; f(); } brazos.corta = tarea ? tarea.t : 0;
  { const d = her.tick(dt, j.modo === 'agua'); if (d) j.herir(d * dt * j.dif.gasto, her.infectadas ? 'infeccion' : 'veneno'); if (pintaHer !== her.v || (reloj * 2 | 0) !== ((reloj - dt) * 2 | 0)) { pintaHer = her.v; brazos.herir(her.l); } j.sangra = her.l.some((q) => !q.cura && q.edad < 90 && q.tipo !== 'picadura'); }
  if (j.caida) { const d = j.caida; j.caida = 0; S.suena('golpe_caida', { vol: clamp(0.4 + d / 40) }); if (d > 9) { S.suena(elige(['quejido1', 'quejido2']), { vol: 0.8 }); her.agregar(d > 30 ? 'corte' : 'raspon', clamp(d / 45)); } }
  camaraJuego(dt); if (brazos.tick(j, dt, (x, t) => w.solido.pared(x, t))) impacto(); interfaz(dt); astillas.mover(dt); gotas.mover(dt); fauna.tick(dt, j, w.cielo.noche); avion.tick(j, j.tiempo); mosquitos(dt, h); S.tick(dt, j, h, w.cielo.noche, adentro());
  if (j.grave >= 12) destello(clamp(0.6 + j.grave / 60)); j.grave = 0;
  for (const c of cosas) { const p = c.o.position; c.o.visible = !(tomados[c.id] > j.tiempo) && Math.abs(p.x - j.x) < 45 && Math.abs(p.z - j.z) < 45; }
  if ((guardaT -= dt) < 0) { guardaT = 20; guardar(false); } if (j.muerto) morir();
}
function paso(dt) {
  reloj += dt; const c = w.camera; if (estado === 'cine') return pasoCine(dt);
  if (estado === 'jugando' || estado === 'cuerpo') { vivir(dt); if (estado === 'cuerpo' && $('listaHeridas').dataset.v !== her.l.map((h) => her.nombre(h) + h.cura).join()) listarHeridas(); }
  else if (enMenu()) { if (moverMenu) { moverMenu = false; fauna.vaciar(); } camaraMenu(reloj); hombre.pose(reloj); menuJ.y = c.position.y - 1.5; menuJ.yaw = c.rotation.y; S.tick(dt, menuJ, horaDe(400), 0); }
  else if (estado === 'inventario') { moch.dibujar(reloj); return; } else if (congelado) return; // en pausa queda el último cuadro y la batería descansa
  const m = enMenu(); w.dibujar(reloj, !m && j?.sub && c.position.y < 0, m || !j ? 400 : j.tiempo); congelado = ['pausa', 'fin'].includes(estado) || (estado === 'ajustes' && volver === 'pausa');
}
const enMenu = () => estado === 'menu' || estado === 'cargando' && !finDe || (estado === 'ajustes' && volver === 'menu');
function bucle(ahora) {
  requestAnimationFrame(bucle); const ms = Math.min(250, ahora - ultimo); ultimo = ahora; if (document.hidden) return;
  if (['jugando', 'menu', 'cine'].includes(estado)) { acc += ms; if (++cnt >= 40) { const m = acc / cnt; acc = cnt = 0; if (!Q.has('dpr')) { const e = escala; if (m > 24) escala = Math.max(0.5, escala * 0.88); else if (m < 17.6) escala = Math.min(1, escala * 1.05); if (Math.abs(e - escala) > 0.01) medir(); } } }
  paso(ms / 1000);
}

/* ---------- Botones de menú ---------- */
let finDe = false; // se abrió "Cargar partida" desde la pantalla de muerte
$('continuar').onclick = () => { const l = partidas(), u = guardado.leer('ultima'), n = l[u] ? u : l.findIndex(Boolean); if (n >= 0) empezar(l[n], n); }; $('nueva').onclick = nueva; $('cargar').onclick = () => { eligeLugar = finDe = false; ir('cargando'); }; $('volverMenu').onclick = () => { ir('menu'); eligeLugar = finDe = false; }; $('abrirAjustes').onclick = () => { volver = 'menu'; ir('ajustes'); };
$('bMochila').onclick = () => ir('inventario'); $('bPausa').onclick = () => ir('pausa'); $('cerrar').onclick = $('seguir').onclick = () => ir('jugando'); $('pausaAjustes').onclick = () => { volver = 'pausa'; ir('ajustes'); }; $('salir').onclick = () => { guardar(); ir('menu'); }; $('finMenu').onclick = () => { finDe = false; ir('menu'); }; $('finCargar').onclick = () => { eligeLugar = false; finDe = true; ir('cargando'); };

/* ---------- Arranque ---------- */
const barra = (v, msg) => { $('cargaBar').style.transform = `scaleX(${v})`; if (msg) $('cargaMsg').textContent = msg; };
$('gl').addEventListener('webglcontextlost', (e) => { e.preventDefault(); document.body.dataset.estado = 'carga'; barra(1, 'El celular se quedó sin memoria gráfica. Volvé a abrir el juego y elegí rendimiento Fluido.'); });
mod = await cargarModelos((v) => barra(v * 0.25)); w = await crearMundo($('gl'), (v) => barra(0.25 + v * 0.65)); w.sombras(ajustes.sombras);
hombre = new Hombre(mod); w.scene.add(hombre.g, w.camera); brazos = new Brazos(mod, w.camera); brazos.g.visible = false; sembrar(); moch = new Mochila(w, mod, groundMat()); gente = cargarGente(mod.gente); avion = new Avion(mod, gente, w); sembrarAvion(); intro = new Intro(mod, gente, w, S);
astillas = new Puñado(new THREE.BoxGeometry(0.045, 0.008, 0.018), 0xc79a62, 0.9); gotas = new Puñado(new THREE.IcosahedronGeometry(0.011, 0), 0x5a0406, 0.7); w.monte.alNacer = nacerTrozo; w.monte.alMorir = morirTrozo; for (const q of w.monte.p.values()) nacerTrozo(q);
fauna = new Fauna(w, await cargarBichos(), { ataque: alAtacar, suena: (id, p, vol = 1) => S.suena(id, { p: p.clone(), vol: vol * 1.2 }), sangre: (p) => gotas.soltar(p, 10) });
estado = 'menu'; medir(); camaraMenu(0); hombre.pose(0); hombre.g.updateMatrixWorld(true); await w.preparar(w.camera.position); w.dibujar(0, false); w.capturarAgua(); w.dibujar(0, false); await intro.preparar(); barra(1); ir('menu');
Object.assign(window, { AZ: { get fauna() { return fauna; }, get avion() { return avion; }, get gente() { return gente; }, get intro() { return intro; }, get her() { return her; }, set her(l) { her = new Heridas(l); her.v++; pintaHer = 0; }, get j() { return j; }, get inv() { return inv; }, get cosas() { return cosas; }, get estado() { return estado; }, get fase() { return fase; }, set fase(v) { fase = v; }, w, ent, paso, ir, empezar, nueva, dormir, finCine, brazos, hombre, VISTA, golpear, morir, destello, moch, partidas, guardar, S, U, THREE, mod, get accion() { return accion; } } });
if (!Q.has('manual')) { ultimo = performance.now(); requestAnimationFrame(bucle); }
