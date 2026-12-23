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
import { Intro, Gigante, despertar, DESPERTAR } from './intro.js';
import { Heridas, TIPOS } from './heridas.js';
import { Mochila, CENTRO } from './mochila.js';
import { COSAS, CARGA, RECETAS, posibles, alcanza, sortear, amortigua } from './datos.js';
import { trozo, materiales } from './formas.js';
import { Tala } from './tala.js';
import { Fuegos } from './fuego.js';
import { Obras } from './obras.js';
import { Libro, tomo } from './libro.js';
import { Tiros, Plumas } from './armas.js';
import { Tribu } from './tribu.js';
import { Mapa } from './mapa.js';
import { Sonido } from './sonido.js';
import { DIA, horaDe, diaDe, esNoche } from './cielo.js';

const $ = (id) => document.getElementById(id), calmo = matchMedia('(prefers-reduced-motion: reduce)').matches, Q = new URLSearchParams(location.search), elige = (l) => l[Math.floor(Math.random() * l.length)];
const RECETA_DE = new Set(RECETAS.flatMap((q) => Object.keys(q.de))), ACC = ['bAccion', 'bAccion2', 'bAccion3'], REBROTE = 700, NUNCA = 1e12, LUGARES = 3, SUELTAS = 160; // segundos de partida hasta que algo juntado vuelve a crecer

let w, fauna, avion, gente, intro, gigante, moch, brazos, hombre, mod, tala, fuegos, obras, libro, tiros, plumas, tribu, mapa, j, inv, her, bulto = null, tomados = {}, lugar = 0, estado = 'carga', volver = 'menu', reloj = 0, tarea = null, pintaHer = 0; const S = new Sonido();
const az = (a, b) => a + Math.random() * (b - a), cuantos = (k) => CARGA[k] || (k === 'tronco' ? inv.tronco : Array.isArray(inv[k]) ? inv[k].length : +inv[k] || 0), podrida = (k, i) => !!COSAS[k].fresca && j.tiempo - inv[k][i] > COSAS[k].fresca;

/* ---------- Lo que llevás ---------- */
// mano: el arma empuñada · tronco: cuántos al hombro · bloques: armadura puesta · tanque: segundos de motosierra
const vacio = () => { const o = { mano: null, tronco: 0, bloques: [], tanque: 0 }; for (const k in COSAS) if (COSAS[k].max && !CARGA[k] && k !== 'tronco') o[k] = COSAS[k].fresca ? [] : 0; return o; };
function leerInv(v = {}) { // acepta también partidas de versiones anteriores
  const o = vacio(); for (const k in o) { const x = v?.[k]; if (Array.isArray(o[k])) { if (k === 'bloques') o[k] = (Array.isArray(x) ? x : []).filter((b) => COSAS[b?.id]?.armadura && b.v > 0).slice(0, 10).map((b) => ({ id: b.id, v: +b.v })); else if (Array.isArray(x)) o[k] = x.filter(Number.isFinite); } else if (k !== 'mano') o[k] = clamp(+x || 0, 0, k === 'tanque' ? 999 : COSAS[k].max); }
  o.mano = COSAS[v?.mano]?.arma && o[v.mano] ? v.mano : o.hacha && v?.mano === undefined ? 'hacha' : null; return o;
}
function equipar(k) { inv.mano = k && cuantos(k) ? k : null; soltarGolpe(true); brazos.equipar(inv.mano); }

/* ---------- Guardado: tres lugares ---------- */
function partidas() { let l = guardado.leer('partidas'); if (!Array.isArray(l)) { const v = guardado.leer('partida'); l = v?.j ? [{ ...v, inv: { ...v.inv, hacha: true } }] : []; } return Array.from({ length: LUGARES }, (_, i) => (l[i]?.j ? l[i] : null)); }
const n2 = (v) => Math.round(v * 100) / 100;
function guardar(ya = true) {
  if (!j || j.muerto || estado === 'cine' || (!ya && (j.salud < 40 || !j.enPiso || fauna.l.some((a) => a.est === 'ataca') || tribu.grupos.some((g) => g.est === 'ataca')))) return; const l = partidas(), t = {}; for (const k in tomados) if (tomados[k] > j.tiempo) t[k] = Math.round(tomados[k]);
  const sueltas = cosas.filter((c) => c.id === null).slice(-SUELTAS).map((c) => { const p = c.o.position, q = c.o.rotation; return { t: c.tipo, x: n2(p.x), y: n2(p.y), z: n2(p.z), r: [n2(q.x), n2(q.y), n2(q.z)], n: c.n, f: c.f }; });
  l[lugar] = { j: j.guardar(), inv, tomados: t, her: her.guardar(), obras: obras.guardar(), talados: [...tala.hechos], sueltas, tribu: tribu.guardar(), cuando: Date.now() }; guardado.poner('partidas', l); guardado.poner('ultima', lugar);
}

/* ---------- Cosas del mundo ---------- */
let cosas = [];
const libreDeRocas = (x, z) => !w.solido.rocas.some((k) => Math.hypot(k.x - x, k.z - z) < Math.max(k.sx, k.sz) + 0.2);
function ponerCosa(id, tipo, x, z, y, yaw = 0, extra) { const o = mod.objeto(tipo); o.position.set(x, y, z); o.rotation.y = yaw; o.visible = false; w.scene.add(o); const c = { id, tipo, o, ...extra }; cosas.push(c); return c; }
function sembrar() {
  const r = rng(77), s = w.solido; let n = 0; const M = (tipo, x, z) => ponerCosa('v' + n++, tipo, x, z, s.suelo(x, z, 60) + 0.02, r() * 6.28);
  const seco = (x, z) => !s.agua(x, z) && s.terreno(x, z) > 0.12 && Math.abs(x) < 33 && z < 37 && Math.hypot(x + 11, z + 0.5) > 6 && libreDeRocas(x, z) && !s.troncos.some((t) => Math.hypot(t.x - x, t.z - z) < t.r + 0.3);
  const cerca = (tipo, n, dist, base) => { for (let i = 0, k = 0; i < 3000 && k < n; i++) { const b = base(), a = r() * 6.28, d = r.range(...dist), x = b[0] + Math.cos(a) * d, z = b[1] + Math.sin(a) * d; if (b[2] > 6 || !seco(x, z) || cosas.some((c) => Math.hypot(c.o.position.x - x, c.o.position.z - z) < 2.5)) continue; M(tipo, x, z); k++; } };
  const tr = s.troncos.filter((t) => t.y < 6), gordos = tr.filter((t) => t.r > 0.2), palmas = tr.filter((t) => t.r <= 0.2), de = (l) => () => { const t = r.pick(l); return [t.x, t.z, t.y]; }, libre = () => [r.range(-26, 27), r.range(-16, 34), 0];
  cerca('palo', 16, [0.8, 3], de(gordos)); cerca('bananas', 9, [0.5, 1.6], de(palmas.length ? palmas : tr)); cerca('flor', 9, [0, 1], libre);
  for (let i = 0, k = 0; i < 4000 && k < 14; i++) { const [x, z] = libre(); if (!seco(x, z) || ![0, 1, 2, 3].some((q) => s.agua(x + Math.cos(q * 1.57) * 1.6, z + Math.sin(q * 1.57) * 1.6))) continue; M('piedra', x, z); k++; }
  for (let i = 0, k = 0; i < 4000 && k < 12; i++) { const [x, z] = libre(), d = waterD(x, z); if (d < 0.25 || d > 1.6 || !libreDeRocas(x, z) || Math.abs(x) > 33 || z > 37) continue; const c = ponerCosa('w' + k++, 'piedrita', x, z, s.suelo(x, z, 9) + 0.015, r() * 6.28); c.n = 3; }
  cerca('coco', 4, [0.6, 1.8], de(palmas.length ? palmas : tr)); cerca('hongo', 5, [0.4, 1.2], de(gordos)); cerca('bayas', 5, [0.5, 2], libre);
  for (const [t, x] of [['flor', -6], ['bananas', 9], ['flor', 24]]) { const c = s.cima(x); M(t, x, c.z - 2.5); } // premio por llegar arriba
  for (const c of cosas) w.campo.despejar(c.o.position.x, c.o.position.y, c.o.position.z, 0.45); // sin maleza encima, que se vean
}
// Lo que hay para juntar en el monte nace y se va con cada trozo; su lugar depende solo del trozo.
function nacerTrozo(q) {
  tala.nacer(q.troncos); const r = rng(((q.i + 311) * 92821) ^ ((q.j + 97) * 68917)), x0 = q.i * 31 - 62, z0 = q.j * 40 - 33, valle = q.i >= 0 && q.i < 4 && q.j >= 0 && q.j < 2, s = w.solido; let n = 0; q.cosas = [];
  const M = (tipo, x, z, cant) => { const [ax, az] = avionLocal(x, z), id = `m${q.i}_${q.j}_${n++}`; if (waterD(x, z) < 0.7 || (Math.abs(ax) < 4 && az > -10 && az < 14) || (valle && z < 37) || Math.hypot(x - CABIN.x, z - CABIN.z) < 8) return; const y = s.terreno(x, z); if (y < 0.1) return; q.cosas.push(ponerCosa(id, tipo, x, z, y + 0.02, r() * 6.28, { n: cant })); };
  for (const t of q.troncos) { if (t.chico) continue; const u = r(), a = r() * 6.28, d = t.r + r.range(0.5, 2.2); if (t.palma ? u < 0.30 : u < 0.13) M(t.palma ? 'bananas' : 'palo', t.x + Math.cos(a) * d, t.z + Math.sin(a) * d); }
  { const gordos = q.troncos.filter((t) => !t.chico && !t.palma), alPie = (l, tipo, p) => { if (!l.length || r() > p) return; const t = l[Math.floor(r() * l.length)], a = r() * 6.28, d = t.r + r.range(0.25, 0.9); M(tipo, t.x + Math.cos(a) * d, t.z + Math.sin(a) * d); }; alPie(gordos, 'hongo', 0.45); alPie(gordos, 'hongo', 0.3); alPie(gordos, 'cacao', 0.3); alPie(q.troncos.filter((t) => t.palma), 'coco', 0.5); if (r() < 0.5) M('bayas', x0 + r() * 31, z0 + r() * 40); if (r() < 0.12) M('hueso', x0 + r() * 31, z0 + r() * 40, 2); }
  if (r() < 0.55) M('flor', x0 + r() * 31, z0 + r() * 40); for (let i = 0, k = 0; i < 26 && k < 3; i++) { const x = x0 + r() * 31, z = z0 + r() * 40, d = waterD(x, z); if (d > 0.7 && d < 3) { M(k ? 'piedra' : 'piedrita', x, z, k ? 1 : 4); k++; } }
  for (const c of q.cosas) w.campo.despejar(c.o.position.x, c.o.position.y, c.o.position.z, 0.4);
}
function morirTrozo(q) { tala.morir(q.troncos); for (const c of q.cosas || []) { c.o.removeFromParent(); const i = cosas.indexOf(c); if (i >= 0) cosas.splice(i, 1); } }
function sembrarAvion() { // comida para comer ahí mismo, remedios para llevar
  const p = (x, y, z) => avion.mundo(x, y, z), g = avion.g.rotation.y, P = [['bandeja', -0.74, PISO + 0.985, 0.90, 1.5], ['bandeja', -0.72, PISO + 0.985, 1.16, 1.6], ['bandeja', 0.60, PISO + 0.50, -1.12, 0.1], ['bandeja', -0.60, PISO + 0.50, -2.80, -0.15], ['bandeja', 0.16, PISO + 0.01, -5.0, 0.7], ['medicamento', 0.72, 0.075, 1.60, 0.4], ['medicamento', 0.62, 0.075, 1.60, 2.0], ['medicamento', -0.14, PISO + 0.01, -0.55, 1.1], ['medicamento', 1.05, PISO + 0.50, -3.0, 0.6]];
  P.forEach(([t, x, y, z, a], i) => { const q = p(x, y, z), c = ponerCosa('a' + i, t, q.x, q.z, q.y, g + a, { fijo: true }); c.o.rotation.set(-0.028, g + a, 0.075, 'YXZ'); c.o.traverse((m) => { if (m.isMesh) m.material = avion.mt(m.material); }); });
  const b = mod.objetos.botiquin.clone(); b.applyMatrix4(mat4(0.68, 0.06, 1.70, 0, Math.PI, 0)); b.traverse((m) => { if (m.isMesh) m.material = avion.mt(m.material); }); avion.g.add(b);
}
// Algo suelto en el piso: no rebrota y se guarda con la partida
function soltar(tipo, x, z, y = j.y, extra = {}) { const l = cosas.filter((c) => c.id === null); if (l.length >= SUELTAS) { const v = l.find((c) => /^(hoja|palo|pluma|flecha)/.test(c.tipo)) || l[0]; v.o.removeFromParent(); cosas.splice(cosas.indexOf(v), 1); } return ponerCosa(null, tipo, x, z, Math.max(w.solido.suelo(x, z, y + 1), -1.2) + (tipo === 'tronco' ? 0.14 : 0.025), extra.yaw ?? Math.random() * 6.28, extra); }
const clavada = (tipo, o) => { o.visible = false; cosas.push({ id: null, tipo, o }); }; // flechas y plumas quedan como cayeron

/* ---------- Pantallas ---------- */
function ir(e) {
  const antes = estado; estado = e; document.body.dataset.estado = e; soltarMandos(); tarea = null; const adentro = ['jugando', 'cuerpo', 'libro'].includes(e);
  if (e !== 'jugando' && document.pointerLockElement) document.exitPointerLock();
  if (e === 'menu') { $('continuar').hidden = $('cargar').hidden = !partidas().some(Boolean); if (!['ajustes', 'cargando'].includes(antes)) { hombre.g.visible = true; brazos.g.visible = false; moverMenu = true; w.rehacerSombras(); } }
  if (e !== 'menu' && e !== 'ajustes' && e !== 'cargando') hombre.g.visible = false; if (e !== 'menu') brazos.g.visible = adentro || ((e === 'pausa' || e === 'inventario' || (e === 'ajustes' && volver === 'pausa')));
  if (e === 'jugando' && ['menu', 'carga', 'cine', 'cargando', 'durmiendo'].includes(antes)) w.rehacerSombras(); if (e === 'inventario') { S.suena('mochila', { vol: 0.5 }); abrirMochila(); } if (e === 'pausa' || e === 'inventario') guardar(); if (e === 'cuerpo') abrirCuerpo(); else brazos.revisa = null; if (e === 'libro') { obras.soltarPrevia(); libro.abrir(cuantos, (id) => { obras.elegir(id); ir('jugando'); }, (q) => { if (combinar(q)) libro.pintar(); }); S.suena('pagina', { vol: 0.5 }); } else if (antes === 'libro') { libro.cerrar(); $('hojas').textContent = ''; }
  if (e === 'cargando') listarPartidas(); S.callar(['pausa', 'fin', 'cine'].includes(e) || (e === 'ajustes' && volver === 'pausa'), 0.25);
  const foco = { menu: $('continuar').hidden ? 'nueva' : 'continuar', pausa: 'seguir', fin: 'finCargar', inventario: 'cerrar', ajustes: 'listo', cuerpo: 'cerrarCuerpo', libro: 'cerrarLibro' }[e]; if (foco && !$(foco).hidden && matchMedia('(pointer:fine)').matches) $(foco).focus({ preventScroll: true }); else document.activeElement?.blur?.();
  medida = ''; medir();
}
async function empezar(datos, n = lugar) {
  S.iniciar(); lugar = n; for (const c of [...cosas]) if (c.id === null) { c.o.removeFromParent(); cosas.splice(cosas.indexOf(c), 1); } fauna.vaciar(); fauna.lleno = false; tarea = obrando = apreta = null; agachado = false; S.modo = null; soltarBulto(); tiros.vaciar(); plumas.vaciar(); for (const f of incendios.splice(0)) f.l.forEach((q) => fuegos.apagar(q));
  j = new Jugador(w.solido, ajustes.dificultad); inv = leerInv(datos?.inv); tomados = {}; her = new Heridas(datos?.her); her.v++; pintaHer = 0; if (datos) { j.cargar(datos.j); for (const k in datos.tomados || {}) if (datos.tomados[k] > j.tiempo) tomados[k] = datos.tomados[k]; }
  tala.reiniciar(Array.isArray(datos?.talados) ? datos.talados : [], [...w.solido.troncos, ...[...w.monte.p.values()].flatMap((q) => q.troncos)]); obras.cargar(datos?.obras, j.tiempo); tribu.cargar(datos?.tribu); mapa.reiniciar(tomados);
  for (const c of Array.isArray(datos?.sueltas) ? datos.sueltas : []) if (COSAS[c.t]?.max && [c.x, c.y, c.z].every(Number.isFinite)) { const q = ponerCosa(null, c.t, c.x, c.z, c.y, 0, { n: c.n, f: c.f }); if (Array.isArray(c.r)) q.o.rotation.set(...c.r.map(Number)); }
  avion.hacha.visible = !inv.hacha; brazos.toca = null; brazos.cambiar(); brazos.equipar(inv.mano); brazos.sac = Math.min(brazos.sac, 0.5); pantallaCompleta(); if (!datos) return verIntro(); const t = $('telon').style; t.opacity = 1; ir('cine'); fase = 'espera'; await w.preparar(j); j.y = Math.max(j.y, w.solido.suelo(j.x, j.z, j.y + 0.5)); t.opacity = 0; ir('jugando');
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
  ir('cine'); fase = 'avion'; $('telon').style.opacity = 1; $('saltear').hidden = false; listoMonte = false; w.scene.add(gigante.g); gigante.poner(0, avion, w); const p = avion.mundo(0, PISO, DESPERTAR); await intro.empezar(); w.preparar(p).then(() => { listoMonte = true; });
}
function alPiso() { if (fase !== 'avion') return; intro.cortar(); fase = 'negro'; $('telon').style.opacity = 1; }
function finCine() {
  const p = avion.mundo(0.02, PISO, DESPERTAR); Object.assign(j, { x: p.x, z: p.z, y: p.y, yaw: avion.g.rotation.y - 0.58, pitch: -0.62, modo: 'pie', enPiso: true, salud: 62, hambre: 58, sed: 52, energia: 60, descanso: 70, tiempo: 0 }); her.agregar('corte', 0.45); her.l[0].lado = 'L'; her.l[0].a = 0.1; her.l[0].u = 0.55; her.agregar('raspon', 0.4);
  fase = null; gigante.g.removeFromParent(); $('saltear').hidden = true; $('telon').style.opacity = 0; document.body.classList.remove('parpadea'); w.camera.rotation.order = 'YXZ'; ir('jugando'); guardar(); avisar('Rescatá a Toñito', 'grande');
}
$('saltear').onclick = () => { if (fase === 'avion') alPiso(); else if (fase === 'despertar') finCine(); };
function pasoCine(dt) {
  if (fase === 'avion') { if (intro.tick(dt)) alPiso(); return; }
  if (fase === 'negro') { if (!listoMonte) return; fase = 'despertar'; tDes = 0; document.body.classList.add('parpadea'); $('telon').style.opacity = 0; S.callar(false, 2.5); S.suena('despertar', { vol: 0.7, a: S.cine }); w.rehacerSombras(); return; }
  if (fase !== 'despertar') return; tDes += dt; const c = w.camera, fin = (gigante.poner(tDes, avion, w), despertar(tDes, c, avion)), fov = c.aspect > 1 ? 60 : 74; if (c.fov !== fov) { c.fov = fov; c.updateProjectionMatrix(); } if (tDes > 6.4 && !pasoCine.q) { pasoCine.q = 1; S.suena('quejido1', { vol: 0.5, a: S.cine }); } if (tDes > 0.6 && !pasoCine.g) { pasoCine.g = 1; S.suena('gigante', { vol: 1, a: S.cine }); } if (tDes < 0.5) pasoCine.q = pasoCine.g = 0;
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
function soltarMandos() { soltarGolpe(true); teclas.clear(); dedo = mira = null; ent.x = ent.y = 0; ent.correr = ent.agachar = ent.arriba = false; palanca(0, 0); }
function palanca(x, y) { const p = $('palanca'); p.lastElementChild.style.transform = `translate(${x}px,${y}px)`; p.classList.toggle('corre', ent.correr); }
const zona = $('tactil');
zona.addEventListener('pointerdown', (e) => {
  if (e.pointerType === 'mouse') { if (document.pointerLockElement) apretar(); else zona.requestPointerLock?.()?.catch?.(() => {}); mira = { id: e.pointerId, x: e.clientX, y: e.clientY }; return; }
  zona.setPointerCapture(e.pointerId); if (e.clientX < innerWidth * 0.42 && !dedo) { dedo = { id: e.pointerId, x: e.clientX, y: e.clientY }; const p = $('palanca').style; p.left = clamp(e.clientX - 58, 6, innerWidth) + 'px'; p.top = clamp(e.clientY - 58, 6, innerHeight - 122) + 'px'; p.bottom = 'auto'; } else if (!mira) mira = { id: e.pointerId, x: e.clientX, y: e.clientY };
});
const mirar = (dx, dy, k) => { if (!j) return; j.yaw -= dx * k; j.pitch = clamp(j.pitch - dy * k, -1.45, 1.45); };
addEventListener('pointermove', (e) => {
  if (estado === 'cuerpo' && gira?.id === e.pointerId) { brazos.revisa.giro = clamp(brazos.revisa.giro + (e.clientY - gira.y) * 0.011 + (e.clientX - gira.x) * 0.006, -2.9, 2.9); gira.x = e.clientX; gira.y = e.clientY; return; }
  if (estado !== 'jugando') return; if (document.pointerLockElement) return mirar(e.movementX, e.movementY, 0.0022);
  if (dedo?.id === e.pointerId) { const dx = e.clientX - dedo.x, dy = e.clientY - dedo.y, d = Math.hypot(dx, dy), k = d > R ? R / d : 1; ent.x = dx * k / R; ent.y = -dy * k / R; ent.correr = d > R * 1.3 && ent.y > 0.2; palanca(dx * k, dy * k); } else if (mira?.id === e.pointerId) { mirar(e.clientX - mira.x, e.clientY - mira.y, 0.0052); mira.x = e.clientX; mira.y = e.clientY; }
});
const alzar = (e) => { if (gira?.id === e.pointerId) gira = null; if (dedo?.id === e.pointerId) { dedo = null; ent.x = ent.y = 0; ent.correr = false; palanca(0, 0); $('palanca').removeAttribute('style'); } if (mira?.id === e.pointerId) mira = null; if (e.pointerType === 'mouse') soltarGolpe(); }; addEventListener('pointerup', alzar); addEventListener('pointercancel', alzar);
const enAgua = () => j?.modo === 'agua';
$('bSalto').onpointerdown = () => { saltoYa = true; ent.arriba = true; }; $('bAgacha').onpointerdown = () => { if (enAgua()) ent.agachar = true; else agachado = !agachado; }; for (const n of ['pointerup', 'pointercancel', 'pointerleave']) { $('bSalto').addEventListener(n, () => { ent.arriba = false; }); $('bAgacha').addEventListener(n, () => { ent.agachar = false; }); }
const actuar = (n = 0) => { const a = acciones[n]; if (estado === 'jugando' && !tarea && !brazos.alc && a && !a.no) a.f(); };
// Los lectores de pantalla y el teclado activan los botones con click, sin pointerdown.
for (const [id, f] of [['bSalto', () => { saltoYa = true; }], ['bAgacha', () => { agachado = !agachado; }], ['bGolpe', () => { apretar(); setTimeout(soltarGolpe, 700); }], ...ACC.map((id, i) => [id, () => actuar(i)])]) $(id).onclick = (e) => { if (e.detail === 0) f(); };
$('bGolpe').onpointerdown = (e) => { apretar(); mira ??= { id: e.pointerId, x: e.clientX, y: e.clientY }; }; for (const n of ['pointerup', 'pointercancel']) $('bGolpe').addEventListener(n, () => soltarGolpe()); ACC.forEach((id, i) => { $(id).onpointerdown = () => actuar(i); }); $('bArma').onclick = () => cambiarArma(1); $('bLibro').onclick = () => ir('libro'); $('cerrarLibro').onclick = () => ir('jugando');
addEventListener('wheel', (e) => { if (estado === 'jugando' && Math.abs(e.deltaY) > 4) cambiarArma(Math.sign(e.deltaY)); else if (estado === 'libro') libro.pasar(Math.sign(e.deltaY)); }, { passive: true });
addEventListener('pointerdown', () => S.iniciar(), { passive: true }); addEventListener('touchend', () => S.iniciar(), { passive: true }); // el audio arranca con el primer toque
const cierra = () => { if (estado === 'jugando') ir('pausa'); else if (['inventario', 'pausa', 'cuerpo', 'libro'].includes(estado)) ir('jugando'); else if (estado === 'ajustes') $('listo').click(); else if (estado === 'cargando') ir('menu'); else return false; return true; };
addEventListener('keydown', (e) => {
  S.iniciar(); if (e.code === 'Escape' && !e.repeat) { cierra(); return; }
  if (e.code === 'Tab' && (estado === 'jugando' || estado === 'inventario') && !e.repeat) { if (estado === 'jugando') { e.preventDefault(); ir('inventario'); } return; }
  if (e.code === 'KeyQ' && !e.repeat && (estado === 'jugando' || estado === 'cuerpo')) return ir(estado === 'cuerpo' ? 'jugando' : 'cuerpo');
  if (e.code === 'KeyB' && !e.repeat && (estado === 'jugando' || estado === 'libro')) return ir(estado === 'libro' ? 'jugando' : 'libro'); if (estado === 'libro' && /^Arrow(Left|Right)$/.test(e.code)) return libro.pasar(e.code === 'ArrowRight' ? 1 : -1);
  if (estado !== 'jugando') return; if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) saltoYa = true; } if (e.repeat) return; teclas.add(e.code); if (e.code === 'KeyE') actuar(); if (e.code === 'KeyC' && !enAgua()) agachado = !agachado; if (e.code === 'KeyF') apretar(); if (e.code === 'KeyR') actuar(1); if (e.code === 'KeyT') actuar(2); if (e.code === 'KeyX') cambiarArma(1);
});
addEventListener('keyup', (e) => { teclas.delete(e.code); if (e.code === 'KeyF') soltarGolpe(); }); addEventListener('blur', () => teclas.clear()); addEventListener('contextmenu', (e) => { if (estado === 'jugando') e.preventDefault(); });
document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && estado === 'jugando' && !tactil && j && !Q.has('manual')) ir('pausa'); });
document.addEventListener('visibilitychange', () => { S.pausar(document.hidden); if (document.hidden && ['jugando', 'cuerpo', 'libro'].includes(estado)) ir('pausa'); });
window.atras = cierra; // botón "atrás" de Android
function leerMandos() {
  const k = (...l) => l.some((c) => teclas.has(c)), x = (k('KeyD', 'ArrowRight') ? 1 : 0) - (k('KeyA', 'ArrowLeft') ? 1 : 0), y = (k('KeyW', 'ArrowUp') ? 1 : 0) - (k('KeyS', 'ArrowDown') ? 1 : 0), e = j.ent; if (tarea || estado !== 'jugando') { e.x = e.y = 0; e.correr = false; saltoYa = false; return; }
  e.x = x || ent.x; e.y = y || ent.y; e.correr = ent.correr || k('ShiftLeft', 'ShiftRight'); if (e.correr && agachado && Math.hypot(e.x, e.y) > 0.5) agachado = false; if (enAgua()) agachado = false; if (saltoYa && agachado) { agachado = false; saltoYa = false; }
  e.agachar = enAgua() ? ent.agachar || k('KeyC', 'ControlLeft') : agachado; e.arriba = ent.arriba || k('Space'); if (saltoYa) e.saltar = true; saltoYa = false;
}

/* ---------- Avisos: lo que se juntó, sin frenar el juego ---------- */
function avisar(t, clase = '') {
  const c = $('avisos'), k = t.replace(/\s\+\d+$/, ''), n = +(t.match(/\+(\d+)$/)?.[1] || 0), v = [...c.children].find((e) => e.dataset.k === k && n); let e = v; if (e) e.dataset.n = +e.dataset.n + n; else { e = document.createElement('span'); e.dataset.k = k; e.dataset.n = n; e.className = clase; c.append(e); if (c.children.length > 4) c.firstElementChild.remove(); }
  e.textContent = n ? `${k} +${e.dataset.n}` : t; clearTimeout(e.fin); e.fin = setTimeout(() => e.remove(), clase ? 5200 : 2300);
}

/* ---------- Acciones ---------- */
let acciones = [], obrando = null, mirada = null, sorbo = 0; const ojo = vec(0, 0, 0), dir = vec(0, 0, 0), _v = vec(0, 0, 0);
const lleno = (k) => cuantos(k) >= COSAS[k].max;
function dar(k, t = j.tiempo) { if (!COSAS[k]?.max || lleno(k)) return false; if (k === 'tronco') inv.tronco++; else if (Array.isArray(inv[k])) inv[k].push(Math.round(t)); else inv[k]++; avisar(`${COSAS[k].n[1]} +1`); return true; }
function sacar(k) { if (!cuantos(k) || CARGA[k]) return false; if (k === 'tronco') inv.tronco--; else if (Array.isArray(inv[k])) { const i = inv[k].findIndex((_, n) => !podrida(k, n)); if (i < 0) return false; inv[k].splice(i, 1); } else inv[k]--; if (inv.mano === k && !cuantos(k)) equipar(null); return true; }
function juntar(c) { // agarra lo que entre; lo que sobra queda en el piso
  let n = 0; const tot = c.n || 1; while (n < tot && dar(c.tipo, c.f ?? j.tiempo)) n++; if (!n) return false; S.suena(c.tipo === 'tronco' ? 'rama' : 'juntar', { vol: 0.5 }); if (COSAS[c.tipo].arma && !inv.mano && !inv.tronco) equipar(c.tipo); if (n < tot) { c.n = tot - n; return true; } sacarCosa(c); return true;
}
function sacarCosa(c) { c.o.visible = false; if (c.id === null) { c.o.removeFromParent(); cosas.splice(cosas.indexOf(c), 1); } else tomados[c.id] = c.vuelve ? j.tiempo + c.vuelve : c.fijo ? NUNCA : j.tiempo + REBROTE; }
const enMano = (o) => o.traverse((m) => { m.layers.set(3); m.castShadow = false; });
// Un cuerpo al hombro
function cargarCuerpo(q) { const m = tribu.cargar1(q); ponerBulto(m); S.suena('carne', { vol: 0.4 }); }
function ponerBulto(m) { bulto = m; enMano(m); m.scale.setScalar(1); m.rotation.set(0, 0, 0); m.visible = true; brazos.g.add(m); brazos.bulto = m; brazos.hombro = 1; }
function soltarBulto() { const m = bulto; bulto = null; if (brazos) { brazos.bulto = null; brazos.hombro = 0; } if (m) { m.removeFromParent(); m.traverse((q) => { q.layers.set(0); q.castShadow = true; }); } return m; }
let cuerpos = [];
function dejarCuerpo() { const m = soltarBulto(), x = j.x - Math.sin(j.yaw) * 1.1, z = j.z - Math.cos(j.yaw) * 1.1; w.scene.add(m); m.position.set(x, w.solido.suelo(x, z, j.y + 1) + 0.06, z); m.rotation.set(0, j.yaw + 1.57, 0); cuerpos.push(m); }
const G = { get j() { return j; }, cuantos, dar, sacar, decir: avisar, bulto: () => !!bulto, soltarBulto, tarea(dur, f, sonido) { tarea = { t: 0, dur, f, corta: sonido === 'cuerear' }; if (sonido) S.suena(sonido, { vol: 0.6 }); }, construir(o) { obrando = { o, t: 0, s: 0 }; },
  remar(o) { o.monta = true; Object.assign(j, { modo: 'bote', bote: { x: o.x, z: o.z, yaw: o.yaw, v: 0, uso: o.P.uso.bote, obra: o }, yaw: o.yaw, vx: 0, vz: 0, gacho: false }); agachado = false; brazos.remo = remo; S.suena('paso_madera', { vol: 0.5 }); },
  sentar(o) { const p = obras.mun(o, 0, 0, 0.05); agachado = false; j.yaw = o.g.rotation.y + Math.PI; j.sentado = { x: p.x, z: p.z, y: Math.max(o.y, w.solido.suelo(p.x, p.z, o.y + 0.2)), ojos: 1.16 }; } };
let remo;
function bajar() {
  const b = j.bote, o = b.obra; o.monta = false; brazos.remo = null; remo.visible = false; let m = null; for (let R = 1.3; R < 6 && !m; R += 0.8) for (let i = 0; i < 16; i++) { const a = j.yaw + i * 0.3927 * (i % 2 ? 1 : -1), x = b.x - Math.sin(a) * R, z = b.z - Math.cos(a) * R; if (!w.solido.agua(x, z) && w.solido.libre(x, w.solido.suelo(x, z, 1.5), z, 1.6)) { m = { x, z }; break; } }
  m ??= { x: b.x + Math.cos(b.yaw) * 1.6, z: b.z - Math.sin(b.yaw) * 1.6 }; Object.assign(j, { modo: 'pie', bote: null, x: m.x, z: m.z, y: Math.max(w.solido.suelo(m.x, m.z, 1.5), -1.2), vx: 0, vy: 0, vz: 0, enPiso: false });
}
function buscarAcciones() {
  if (obras.previa) { const q = obras.previa; return [{ t: 'Colocar', i: 'i-construir', no: !q.ok, f() { const o = obras.clavar(); if (o) { S.suena('construir', { vol: 0.6 }); G.construir(o); } } }, { t: 'Girar', i: 'i-otro', f() { q.giro += Math.PI / 8; } }, { t: 'Cancelar', i: 'i-cerrar', f() { obras.soltarPrevia(); } }]; }
  if (j.modo === 'bote') return [{ t: 'Bajar', i: 'i-soltar', f: bajar }]; mirada = null; if (tarea || obrando || j.modo === 'pared' || j.modo === 'sube') return []; const l = [], manos = !inv.tronco && !bulto; let mejor = null, m = 0.62; const vale = (p, max = 2.5) => { _v.copy(p).sub(ojo); const d = _v.length(); return d > max ? 0 : _v.dot(dir) / d + (d < 1.9 ? 0.12 : 0); };
  for (const c of cosas) { if (!c.o.visible) continue; const a = vale(c.o.position); if (a > m) { m = a; mejor = c; } }
  if (manos && !inv.hacha && avion.d < 14 && vale(avion.hachaP) > Math.max(0.7, m)) return [{ t: 'Agarrar hacha', i: 'i-hacha', f() { brazos.alcanzar(avion.hachaP, () => { inv.hacha = 1; avion.hacha.visible = false; equipar('hacha'); S.suena('carne', { vol: 0.8 }); S.suena('metal', { vol: 0.12 }); }); } }];
  if (mejor) { const c = mejor, D = COSAS[c.tipo], n = c.n > 1 ? ` ×${c.n}` : ''; if (D.comer) l.push({ t: 'Comer', i: 'i-comer', f() { brazos.alcanzar(c.o.position, () => { sacarCosa(c); S.suena('comer', { vol: 0.7 }); for (const k in D.comer) j.sumar(k, D.comer[k]); }); } });
    else if (c.tipo === 'tronco' ? !lleno('tronco') && !bulto : !lleno(c.tipo)) l.push({ t: 'Agarrar ' + D.n[n ? 1 : 0].toLowerCase() + n, i: 'i-mano', f() { const o = c.tipo === 'tronco' ? null : mod.objeto(c.tipo); if (o) enMano(o); brazos.alcanzar(c.o.position, () => { if (c.o.visible) juntar(c); }, o); } }); }
  const ca = tribu.caido(ojo, dir); if (ca && !l.length && manos) { if (!ca.registrado) l.push({ t: 'Registrar', i: 'i-lupa', f() { G.tarea(1.3, () => { ca.registrado = true; for (const [k, n] of botinDe(ca)) for (let i = 0; i < n; i++) dar(k); S.suena('juntar', { vol: 0.5 }); }, 'mochila'); } }); l.push({ t: 'Cargar', i: 'i-mano', f() { cargarCuerpo(ca); } }); }
  if (!l.length && manos) { const c = cuerpos.find((q) => vale(q.position, 2.4) > 0.7); if (c) l.push({ t: 'Cargar', i: 'i-mano', f() { cuerpos.splice(cuerpos.indexOf(c), 1); c.removeFromParent(); ponerBulto(c); } }); }
  const a = inv.mano && manos && fauna.presa(ojo, dir); if (a && !l.length) { const cu = a.resta.cuero > 0, k = cu ? (a.e.id === 'iguana' ? 'cueroLagarto' : 'cuero') : a.resta.pescado ? 'pescado' : 'carne'; if (!lleno(k)) l.push({ t: cu ? 'Despellejar' : 'Carnear', i: 'i-cuchilla', f() { G.tarea(cu ? 2.6 : 1.8, () => faenar(a), 'cuerear'); } }); }
  const o = obras.mira(ojo, dir); mirada = o; if (o) { const L = obras.acciones(o, G); if (manos && l.length) l.push(...L); else l.unshift(...L); }
  if (inv.tronco) l.push({ t: 'Soltar tronco', i: 'i-soltar', f() { inv.tronco--; const s = j.yaw, x = j.x - Math.sin(s) * 1.2, z = j.z - Math.cos(s) * 1.2; soltar('tronco', x, z, j.y, { yaw: s }); S.suena('rama', { vol: 0.6 }); } }); else if (bulto) l.push({ t: 'Soltar', i: 'i-soltar', f: dejarCuerpo });
  const ax = j.x - Math.sin(j.yaw) * 0.9, z1 = j.z - Math.cos(j.yaw) * 0.9; if (!l.length && !j.sub && j.sed < 97 && (enAgua() || (j.pitch < 0.1 && w.solido.agua(ax, z1) && w.solido.suelo(ax, z1, j.y + 0.3) < 0.2))) l.push({ t: 'Beber', i: 'i-gota', f() { if (sorbo > 0) return; sorbo = 0.45; j.sumar('sed', 14); S.suena('beber', { vol: 0.5 }); } });
  return l.slice(0, 3);
}
// De cada animal sale lo suyo: colmillos, caparazón, huesos
function faenar(a) { const c = a.resta, cuero = c.cuero > 0, k = fauna.sacarParte(a); if (!k) return; const e = a.e.id; dar(k === 'cuero' && e === 'iguana' ? 'cueroLagarto' : k); if (cuero && (e === 'jaguar' || e === 'caiman')) for (let i = 0; i < 3; i++) dar('diente'); if (e === 'motelo' && !a.casco) { a.casco = true; dar('caparazon'); } if (!(c.cuero + c.carne + c.pescado) && a.c.hp > 35) for (let i = 0; i < 2; i++) dar('hueso'); if (a.e.vuela) for (let i = 0; i < 3; i++) dar('pluma'); }
const botinDe = (q) => [...(q.a === 'arco' ? [['flecha', 1 + Math.floor(Math.random() * 4)], ['arco', Math.random() < 0.25 ? 1 : 0], ['veneno', Math.random() < 0.3 ? 1 : 0]] : q.a === 'lanza' ? [['lanza', 1]] : q.a === 'piedra' ? [['piedra', 1], ['piedrita', 3]] : [['hoja', 4], ['bayas', 2], ['flor', 1]]), ['tela', Math.random() < 0.6 ? 1 : 0], ['pluma', Math.floor(Math.random() * 3)], [q.tipo === 'jefe' ? 'collar' : 'diente', 1]];
// Levantar una obra: pone de a un material mientras alcance y no te muevas
function levantar(dt) {
  const q = obrando; if (!q) return; const o = q.o; if (Math.hypot(j.ent.x, j.ent.y) > 0.3 || o.listo || !obras.l.includes(o) || Math.hypot(o.x - j.x, o.z - j.z) > o.P.r + 4.6) { obrando = null; return; }
  if ((q.t -= dt) > 0) return; q.t = 0.17; const k = obras.falta(o).map((f) => f[0]).find((f) => cuantos(f) > 0); if (!k || !sacar(k)) { obrando = null; return; } if (q.s++ % 3 === 0) S.suena(k === 'hoja' || k === 'tela' ? 'hojas' : 'construir', { vol: 0.5, dura: k === 'hoja' ? 0.7 : 0, var: 0.12, p: { x: o.x, y: o.y + 0.5, z: o.z } }); if (obras.poner(o, k)) { obrando = null; S.suena('arbol_cae', { vol: 0.12, tono: 1.6 }); avisar(o.P.nombre, 'grande'); guardar(false); }
}

/* ---------- Armas ---------- */
let apreta = null, modoGolpe = '', motorT = 0, zumba = null;
const puedePegar = () => estado === 'jugando' && !tarea && !obrando && inv.mano && brazos.arma === inv.mano && !inv.tronco && !bulto && !obras.previa && !brazos.alc && libro.abre <= 0 && j.modo === 'pie' && !j.sentado;
const bala = (a) => (a.bala.usa ? cuantos(a.bala.usa) && a.bala.usa : cuantos('flechaVen') ? 'flechaVen' : cuantos('flecha') && 'flecha') || null;
function golpear() { if (!puedePegar() || j.energia <= 3) return; const a = COSAS[inv.mano].arma; if (a.motor || a.bala) return; const m = j.pitch < -0.66 ? 'abajo' : ''; if (brazos.pegar(m)) { modoGolpe = m; j.sumar('energia', -3); j.amenaza = 2.5; S.suena('aleteo', { vol: 0.10, tono: 1.5 }); } }
function apretar() {
  if (!puedePegar()) return; const a = COSAS[inv.mano].arma;
  if (a.motor) { if (inv.tanque <= 0 && sacar('gasolina')) inv.tanque = 80; if (inv.tanque <= 0) return avisar('Sin gasolina'); S.suena('moto_arranca', { vol: 0.5 }); apreta = { motor: 1, t: 0 }; }
  else if (a.bala) { const b = bala(a); if (!b) return avisar(`Sin ${COSAS[a.bala.usa || 'flecha'].n[1].toLowerCase()}`); apreta = { bala: b, t: 0 }; S.suena('arco_tensa', { vol: a.bala.usa ? 0.2 : 0.4 }); }
  else if (a.tira) apreta = { tira: 1, t: 0 }; else golpear();
}
function soltarGolpe(anula = false) {
  const p = apreta; apreta = null; if (!p || !brazos) return; brazos.apunta = 0; if (anula || estado !== 'jugando') return; const a = COSAS[inv.mano]?.arma; if (!a) return;
  if (p.bala) { const u = clamp(p.t / a.tensa); if (u < 0.4 || !sacar(p.bala)) return; const B = a.bala; tiros.tirar(p.bala, _v.copy(ojo).addScaledVector(dir, 0.65), dir, B.v * lerp(0.55, 1, u), { dano: B.d * lerp(0.5, 1, u), veneno: p.bala === 'flechaVen' ? 1 : 0, queda: B.queda }); brazos.tensa = 0; j.sumar('energia', -2); S.suena(B.usa ? 'tiro' : 'arco_tira', { vol: 0.7 }); sacudon = 0.3; }
  if (p.tira) { if (a.punta && p.t < 0.28) return golpear(); if (brazos.pegar('tira')) { modoGolpe = 'tira'; S.suena('aleteo', { vol: 0.2, tono: 1.2 }); } }
}
function lanzar(a) { const T = a.tira, k = T.usa; if (!sacar(k)) return; tiros.tirar(k, _v.copy(ojo).addScaledVector(dir, 0.6), dir.clone().add(vec(0, 0.05, 0)), T.v, { dano: T.d, queda: T.queda, fuego: T.fuego }); j.sumar('energia', -4); }
const misArmas = () => Object.keys(COSAS).filter((k) => COSAS[k].arma && cuantos(k));
function cambiarArma(d) { const l = misArmas(); if (!l.length || inv.tronco || bulto || apreta) return; const i = l.indexOf(inv.mano); equipar(l[(i + d + l.length) % l.length]); S.suena('mochila', { vol: 0.2, dura: 0.4 }); }
function apuntarArma(dt) { // cada cuadro: tensar, motosierra y su ruido
  const a = COSAS[inv.mano]?.arma; if (apreta) { apreta.t += dt; if (!puedePegar() || !a) soltarGolpe(true); else if (apreta.bala || apreta.tira) { brazos.apunta = clamp(apreta.t / (a.tensa || 0.35)); j.amenaza = 2; } } brazos.hayBala = !!(a?.bala && bala(a)); const on = !!apreta?.motor && inv.tanque > 0; brazos.motor += ((on ? 1 : 0) - brazos.motor) * (1 - Math.exp(-7 * dt));
  if (on) { inv.tanque = Math.max(0, inv.tanque - dt); j.amenaza = 3; if ((motorT -= dt) < 0) { motorT = a.t; modoGolpe = 'motor'; impacto(); } } if (on && !zumba) zumba = S.bucle('motosierra', 0.55, S.mundo); else if (!on && zumba) { zumba.then((z) => z.parar(0.12)); zumba = null; }
}
const pedazos = (p, n, d) => astillas.soltar(p, n, d);
function impacto() {
  const a = COSAS[inv.mano]?.arma, modo = modoGolpe; if (!a) return; if (modo === 'tira') { modoGolpe = ''; return lanzar(a); } const al = a.al || 0, motor = modo === 'motor', ruido = (id, v, mas) => { if (!motor || Math.random() < 0.25) S.suena(id, { vol: v, ...mas }); };
  const q = tribu.golpe(ojo, dir, a.d * az(0.85, 1.2), 1.95 + al); if (q) { sacudon = 0.8; ruido('carne', 0.8, { p: q.p }); return; } const b = fauna.golpe(ojo, dir, a.d, al); if (b) { sacudon = 0.8; ruido('carne', 0.8, { p: b.p }); return; }
  const v = mapa.mira(ojo, dir, tomados); if (v && !a.punta) return abrirValija(v, modo === 'abajo' || motor);
  let t = null, m = 2.3; if (modo !== 'abajo') for (const q of w.solido.cercanos(j.x, j.z)) { const dx = q.x - j.x, dz = q.z - j.z, d = Math.hypot(dx, dz), l = d - q.r; if (l < m && l < 1.5 + al && (dx * -Math.sin(j.yaw) + dz * -Math.cos(j.yaw)) / d > (q.chico ? 0.86 : 0.8) && j.y < q.y + q.h && !q.talado) { m = l; t = q; } }
  if (t) { const an = Math.atan2(j.x - t.x, j.z - t.z), n = vec(Math.sin(an), 0, Math.cos(an)), p = (a.tala && tala.golpe(t, j.x, j.z, a.tala)) || _v.set(t.x + n.x * t.r, ojo.y - 0.25, t.z + n.z * t.r).clone(); if (a.tala) { pedazos(p, motor ? 5 : 11, n); if (tala.maleza(t.x + n.x * (t.r + 0.6), t.z + n.z * (t.r + 0.6), 0.95) > 0) hojitas.soltar(_v.set(t.x + n.x * (t.r + 0.5), j.y + 0.4, t.z + n.z * (t.r + 0.5)), 10, null, 0.8); } sacudon = motor ? 0.25 : 1; ruido(elige(['hachazo1', 'hachazo2']), a.tala ? 0.9 : 0.35, { var: 0.09 }); if (!t.chico && a.tala) hojitas.soltar(_v.set(t.x, j.y + 3.2, t.z), motor ? 1 : 3, null, 0.6); return; }
  const o = obras.mira(ojo, dir); if (o && a.tala && !o.fija && (!motor || Math.random() < 0.3)) { if (obras.golpe(o)) { pedazos(_v.copy(ojo).addScaledVector(dir, 1.2), 9, null); sacudon = 1; ruido('hachazo1', 0.8); } return; }
  if (a.punta || a.luz) return; const R = 1.15 + al * 0.5, x = j.x - Math.sin(j.yaw) * R, z = j.z - Math.cos(j.yaw) * R, n = tala.maleza(x, z, a.maleza || motor ? 1.45 : 0.85); if (n > 0) { S.suena('maleza', { vol: 0.7, var: 0.1 }); hojitas.soltar(_v.set(x, w.solido.suelo(x, z, j.y + 0.6) + 0.35, z), 14, null, 0.8); const k = clamp(Math.round(n * 1.1 + 0.6), 1, 5); for (let i = 0; i < k; i++) if (!dar('hoja')) break; } else if (modo === 'abajo') { S.suena('hachazo2', { vol: 0.25, tono: 0.7 }); sacudon = 0.6; }
}
// Un árbol que cae: 0 empieza, 1 pega en el piso, 2 queda la leña
function cayo(a, etapa) {
  const t = a.t, L = a.largo, en = (u, lado = 0) => ({ x: a.h.x - a.dx * u - a.dz * lado, z: a.h.z - a.dz * u + a.dx * lado }), m = en(L * 0.5), p = { ...m, y: a.piso + 0.5 };
  if (etapa === 0) { S.suena('cruje', { vol: t.chico ? 0.25 : 1, p: { x: t.x, y: a.piso + 1, z: t.z } }); if (!t.chico) tribu.enojar(5.5); return; }
  if (etapa === 1) { S.suena(t.chico ? 'rama' : 'arbol_cae', { vol: t.chico ? 0.8 : 1.6, p }); const c = en(L * 0.8); hojitas.soltar(vec(c.x, w.solido.suelo(c.x, c.z, 40) + 0.6, c.z), t.chico ? 8 : 26, null, 1.6); const d = Math.hypot(m.x - j.x, m.z - j.z); if (!t.chico && d < 26) sacudon = Math.max(sacudon, 3 * (1 - d / 30)); if (!t.chico) { const u = clamp(-(j.x - a.h.x) * a.dx - (j.z - a.h.z) * a.dz, 0.8, L), q = en(u); if (Math.hypot(q.x - j.x, q.z - j.z) < t.r + 0.35 && j.y < a.piso + 2.5) lastimar(55, 'arbol', 'corte', 0.9); } return; }
  const yaw = Math.atan2(a.dz, -a.dx), cae = (k, u, lado, mas = {}) => { const q = en(u, lado); soltar(k, q.x, q.z, a.piso + 1, mas); }; if (t.chico) { cae('palo', 0.7, 0.2); cae('palo', 1.3, -0.25); cae('hoja', 1.9, 0.1, { n: 3 }); return; }
  const n = t.palma ? 3 : t.r > 0.26 ? 5 : 4; for (let i = 0; i < n; i++) cae('tronco', 1.3 + i * 1.86, az(-0.16, 0.16), { yaw: yaw + az(-0.09, 0.09) }); for (let i = 0; i < 2; i++) cae('hoja', 2.2 + i * 2.6, (i ? 1 : -1) * 0.9, { n: 4 }); if (t.palma) cae('coco', L * 0.8, 0.5, { n: 2 }); else { cae('savia', 0.5, 0.45, { n: 2 }); cae('palo', 3.4, -0.8, { n: 2 }); }
}
function abrirValija(v, abajo) { S.suena('valija', { vol: 0.9 }); S.suena(elige(['hachazo1', 'hachazo2']), { vol: 0.4 }); sacudon = 1; pedazos(vec(v.x, v.y + 0.2, v.z), 6, null); if (!abajo && Math.random() < 0.35) return; mapa.abrir(v); tomados[v.id] = NUNCA; const l = sortear('valija', 4 + Math.floor(Math.random() * 2)); if (v.id === 'V2') l.push(['osito', 1]); l.forEach(([k, n], i) => { const a = v.x * 5 + i * 6.28 / l.length, d = az(0.5, 0.95); soltar(k, v.x + Math.cos(a) * d, v.z + Math.sin(a) * d, v.y + 0.5, { n }); }); }

/* ---------- Fuego que anda suelto ---------- */
const incendios = []; let quemaT = 0;
function incendio(p) { S.suena('vidrio', { vol: 0.9, p }); S.suena('encender', { vol: 1, p }); const y = Math.max(w.solido.suelo(p.x, p.z, p.y + 0.6), 0), l = [[0, 0, 1.15], [0.8, 0.3, 0.8], [-0.6, 0.6, 0.85], [-0.2, -0.85, 0.75]].map(([a, b, k], i) => fuegos.crear(vec(p.x + a, y, p.z + b), k, { humo: i ? 0 : 1, luz: i ? 0 : 1.4 })); incendios.push({ x: p.x, y, z: p.z, l, t: 8, d: 0 }); }
function quemar(dt) {
  for (let i = incendios.length - 1; i >= 0; i--) { const f = incendios[i]; f.t -= dt; if ((f.d -= dt) < 0) { f.d = 0.5; for (const v of victimas()) if (Math.hypot(v.x - f.x, v.z - f.z) < 1.75 && Math.abs(v.y - f.y) < 2) v.herir(17); } if (f.t < 0) { f.l.forEach((q) => fuegos.apagar(q)); incendios.splice(i, 1); } }
  if ((quemaT -= dt) < 0 && fuegos.toca(j.x, j.y, j.z)) { quemaT = 0.6; lastimar(6, 'fuego'); S.suena('asar', { vol: 0.4, dura: 0.7 }); }
}
// Todo lo que puede salir lastimado por trampas, flechas y fuego
const victimas = () => [...fauna.l.filter((a) => a.est !== 'muerto' && a.d < 90).map((a) => ({ x: a.p.x, y: a.p.y, z: a.p.z, r: Math.max(0.16, a.e.e * 0.55), alto: Math.max(0.2, a.e.alto), pincha: a.pincha, pinchar: (t) => { a.pincha = t; }, herir: (d, t) => fauna.herir(a, d * (t?.veneno ? 1.7 : 1)) })), ...tribu.l.filter((q) => q.vivo).map((q) => ({ x: q.p.x, y: q.p.y, z: q.p.z, r: 0.27, alto: 1.7, pincha: q.pincha, pinchar: (t) => { q.pincha = t; }, herir: (d, t) => { tribu.herir(q, d * (t?.veneno ? 1.7 : 1)); } }))];
// Astillas y gotas: puñados de piezas chicas que saltan y caen
let sacudon = 0, astillas, gotas, hojitas; const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = vec(1, 1, 1);
class Puñado {
  constructor(g, color, dura) { const m = new THREE.MeshLambertMaterial({ color }); m.onBeforeCompile = (s) => { Object.assign(s.uniforms, U); }; this.m = new THREE.InstancedMesh(g, m, 48); this.m.frustumCulled = false; this.m.count = 0; this.m.visible = false; this.l = []; this.dura = dura; w.scene.add(this.m); }
  soltar(p, n, d = null, f = 1) { for (let i = 0; i < n && this.l.length < 48; i++) this.l.push({ p: p.clone(), v: vec((d ? d.x * (1 + Math.random()) : 0) + (Math.random() - 0.5) * 2 * f, (0.8 + Math.random() * 2.2) * f, (d ? d.z * (1 + Math.random()) : 0) + (Math.random() - 0.5) * 2 * f), g: Math.random() * 6, t: this.dura, s: 0.5 + Math.random() }); }
  mover(dt) { let n = 0; for (let i = this.l.length - 1; i >= 0; i--) { const c = this.l[i]; if ((c.t -= dt) <= 0) { this.l.splice(i, 1); continue; } c.v.y -= 9.8 * dt; c.p.addScaledVector(c.v, dt); c.g += dt * 14; this.m.setMatrixAt(n++, _m.compose(c.p, _q.setFromEuler(_e.set(c.g, c.g * 0.7, 0)), _s.setScalar(c.s))); } this.m.count = n; this.m.visible = n > 0; if (n) this.m.instanceMatrix.needsUpdate = true; }
}

/* ---------- Daño, heridas y muerte ---------- */
const destello = (f) => { $('golpazo').animate([{ opacity: 0 }, { opacity: f, offset: 0.12 }, { opacity: f * 0.85, offset: 0.5 }, { opacity: 0 }], { duration: 520, easing: 'ease-out' }); };
function lastimar(d, causa, tipo, f = 0.5, veneno = 0) { d *= j.dif.golpe; if (causa === 'animal' || causa === 'tribu') { const q = amortigua(inv.bloques, d); if (q < d * 0.5) { f *= 0.4; if (Math.random() < 0.7) tipo = null; S.suena('huesos', { vol: 0.35 }); } d = q; } j.herir(d, causa); if (veneno && !tipo) tipo = 'corte'; if (tipo) { const h = her.agregar(tipo, clamp(f)); if (h && veneno) { h.veneno = 1; h.f = Math.max(h.f, 0.6); } } if (d >= 6) S.suena(elige(['quejido1', 'quejido2']), { vol: 0.8 }); }
const alAtacar = (a) => { const c = a.c, d = c.d * (0.8 + 0.4 * Math.random()); lastimar(d, c.herida === 'vibora' ? 'veneno' : c.muerde || c.asoma ? 'agua' : 'animal', c.herida, d / 34); if (c.herida !== 'picadura') { sacudon = 1.6; gotas.soltar(_v.copy(ojo).addScaledVector(dir, 0.5), 7, null, 0.8); } };
const TIPS = {
  caida: ['Antes de saltar, mirá abajo: más de tres metros ya lastima.', 'Un acantilado se baja de espaldas y sin apuro.'], ahogo: ['El aire se va con el cansancio: subí a respirar antes de quedarte sin fuerza.', 'Nadar contra la corriente agota. Cruzá en diagonal, dejándote llevar.'], sed: ['La sed mata mucho antes que el hambre. Dormí cerca del agua.'], hambre: ['Los animales vuelven siempre a la orilla a tomar agua. Esperalos ahí.', 'Las palmeras tiran fruta al pie: revisá abajo.'],
  animal: ['Al yaguareté no le des la espalda ni corras: mirándolo de frente duda.', 'De noche se caza y se es cazado. Buscá un lugar cerrado para dormir.'], agua: ['El yacaré espera quieto en la orilla. Mirá el agua antes de agacharte.', 'La sangre en el agua llama a las pirañas. No entres al río lastimado.', 'Arrastrá los pies en el agua playa: la raya se corre si la sentís.'], veneno: ['La mayoría de las víboras muerde por debajo de la rodilla. Mirá dónde pisás entre las hojas.'], tribu: ['Si te ven cerca de su fuego, no corras: retrocedé despacio y sin el arma en la mano.', 'Cada árbol que tirás hace ruido, y alguien lo escucha.', 'De noche los delatan las antorchas. A vos también.'], fuego: ['El fuego se pisa una sola vez.'], arbol: ['El árbol cae para el lado contrario al corte. Parate siempre del lado del hacha.'], infeccion: ['En la selva una herida chica se infecta en horas. Revisate seguido.', 'El agua del río ensucia las heridas abiertas.'],
};
function morir() {
  const n = diaDe(j.tiempo), l = TIPS[j.muerto] || TIPS.animal; $('finDias').textContent = n; $('finTxt').textContent = n === 1 ? 'día' : 'días'; $('tip').textContent = elige(l); $('finCargar').hidden = !partidas().some(Boolean); S.suena('grito', { vol: 0.6, a: S.salida }); ir('fin');
}
let mosT = 90;
function mosquitos(dt, h) { if ((mosT -= dt) > 0) return; mosT = 70 + Math.random() * 120; if (!(h > 17.6 || h < 6.4) || enAgua() || adentro() > 0.5 || j.ritmo > 3.5) return; S.suena('mosquito', { vol: 0.35, sube: 0.8 }); if (Math.random() < 0.30) setTimeout(() => { if (estado === 'jugando') lastimar(1, 'infeccion', 'picadura', 0.2); }, 3200); }
const adentro = () => { if (avion.dentro(j)) return 1; const l = w.solido.local(j.x, j.z); return Math.max(Math.abs(l.x) < 4.2 && l.z > -3.2 && l.z < 3.4 && j.y > CABIN.y + 0.3 ? 0.6 : 0, obras.techo(j.x, j.z, j.y)); };

/* ---------- Dormir ---------- */
const puedeDormir = () => estado === 'jugando' && !tarea && j.modo === 'pie' && j.enPiso && j.ritmo < 0.5 && !w.solido.agua(j.x, j.z) && (esNoche(horaDe(j.tiempo)) || j.descanso < 40) && !j.sentado && !fauna.l.some((a) => a.c.d > 5 && a.est !== 'muerto' && a.d < 24) && !tribu.grupos.some((g) => g.d < 34);
async function dormir() {
  if (!puedeDormir()) return; const espera = (ms) => new Promise((r) => setTimeout(r, calmo || Q.has('manual') ? 30 : ms)), h = horaDe(j.tiempo), noche = esNoche(h) || h > 16, horas = noche ? (30.5 - h) % 24 : 3, techo = adentro(); let duerme = horas, susto = null; if (Math.random() < (fuegos.cerca(j.x, j.z, 7) ? 0.16 : 0.36) * (1 - techo)) { duerme = horas * (0.25 + 0.6 * Math.random()); susto = tribu.enojo > 35 && Math.random() < 0.4 ? 'tribu' : Math.random() < 0.7 ? 'bicho' : 'jaguar'; }
  ir('durmiendo'); const T0 = $('telon'); T0.classList.add('lento'); T0.style.opacity = 1; S.suena('jadeo', { vol: 0.12, tono: 0.6 }); await espera(1500);
  let s = DIA * duerme / 24; const g = j.dif.gasto; for (let t = 0; t < s && !j.muerto; t += 5) { const d = her.tick(5); if (d) j.herir(d * 5 * 0.7, 'infeccion'); j.sumar('hambre', -6.5 * g * 5 / 60 * 0.55); j.sumar('sed', -9.5 * g * 5 / 60 * 0.5); j.tiempo += 5; } if (j.hambre > 15 && j.sed > 15) j.sumar('salud', 3.2 * duerme); j.sumar('descanso', 13 * duerme * (0.8 + 0.4 * techo)); j.energia = 100; j.agotado = false; j.golpe = 0;
  fauna.vaciar(); fauna.lleno = false; for (const g of [...tribu.grupos]) if (!g.aldea) tribu.irse(g); w.camera.position.set(j.x, j.y + j.ojos, j.z); w.rehacerSombras(); await espera(900); T0.style.opacity = 0; if (j.muerto) { T0.classList.remove('lento'); return morir(); }
  ir('jugando'); if (susto === 'bicho') lastimar(3, 'veneno', Math.random() < 0.8 ? 'picadura' : 'vibora', 0.4); else if (susto === 'jaguar') { fauna.tick(0.01, j, w.cielo.noche); const a = Math.random() * 6.28; fauna.poner('jaguar', j.x + Math.cos(a) * 17, j.z + Math.sin(a) * 17, 1); S.suena('jaguar', { vol: 0.9 }); } else if (susto === 'tribu') { const g = tribu.encuentro(j, 3, 18); if (g) tribu.atacar(g); } await espera(1600); T0.classList.remove('lento'); guardar(false);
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
${Array.from({ length: 10 }, (_, i) => { const d = arco(103.6, -1.8 - i * 17.7 - 16, -1.8 - i * 17.7); return `<path d="${d}" stroke="#3b3b3b" stroke-width="7"/><path id="mB${i}" pathLength="100" d="${d}" stroke-width="7" stroke-dasharray="0 200"/>`; }).join('')}</g>
<path d="${PANZA}" fill="#4b4b4b"/><g clip-path="url(#cP)"><rect id="mHambre" x="50" y="43" width="135" height="134" fill="#e3e3e3"/></g><path d="${GOTA}" fill="#0c3339"/><g clip-path="url(#cG)"><rect id="mSed" x="44" y="67.500" width="46" height="61.500" fill="#3fd6e4"/></g></svg>`;
let lecturaT = 0, bloquesV = '';
function pintarMedidor(dt) {
  const s = (id, v) => { const e = $(id), t = `${v.toFixed(1)} 200`; if (e.getAttribute('stroke-dasharray') !== t) e.setAttribute('stroke-dasharray', t); e.classList.toggle('bajo', v < 22); }, f = (id, h, v) => { const e = $(id), t = `translate(0 ${(h * (1 - v / 100)).toFixed(1)})`; if (e.getAttribute('transform') !== t) e.setAttribute('transform', t); e.parentNode.classList.toggle('bajo', v < 22); };
  s('mSalud', j.salud); s('mEnergia', j.energia); s('mDescanso', j.descanso); f('mHambre', 134, j.hambre); f('mSed', 61.5, j.sed);
  const bl = inv.bloques.map((b) => b.id[3] + Math.round(b.v * 4)).join(); if (bl !== bloquesV) { bloquesV = bl; for (let i = 0; i < 10; i++) { const q = inv.bloques[i], e = $('mB' + i); e.setAttribute('stroke-dasharray', q ? `${(100 * q.v / COSAS[q.id].armadura.aguanta).toFixed(1)} 200` : '0 200'); if (q) e.setAttribute('stroke', q.id === 'armHueso' ? '#e9dfc6' : '#86a83e'); } }
  if ((lecturaT -= dt) < 0) { lecturaT = 4; $('medidor').setAttribute('aria-label', `Salud ${Math.round(j.salud)}, aguante ${Math.round(j.energia)}, descanso ${Math.round(j.descanso)}, comida ${Math.round(j.hambre)}, agua ${Math.round(j.sed)}, armadura ${inv.bloques.length}`); }
}

/* ---------- Mochila ---------- */
let elegida = null, puesto = [], nuevo = null; // puesto: lo que está en el centro para combinar
const nombre = (k) => { const n = cuantos(k), f = COSAS[k].fresca ? inv[k].filter((_, i) => podrida(k, i)).length : 0; return f && f === n ? `${COSAS[k].n[0]} podrid${/^carne/.test(k) ? 'a' : 'o'}${n > 1 ? ` ×${n}` : ''}` : n > 1 ? `${COSAS[k].n[1]} ×${n}` : COSAS[k].n[0]; };
function abrirMochila() { elegida = nuevo = null; puesto = []; moch.armar(cuantos, podrida); rotular(); }
const boton = (t, f, clase = '') => { const b = document.createElement('button'); b.textContent = t; b.className = clase; b.onclick = f; return b; }, rearmar = () => { if (elegida && !cuantos(elegida)) elegida = null; puesto = puesto.filter(cuantos); moch.armar(cuantos, podrida); rotular(); };
function combinar(q) { if (!alcanza(q.de, cuantos)) return false; const n = Math.min(q.da || 1, COSAS[q.id].max - cuantos(q.id)); if (n <= 0) { avisar(`${COSAS[q.id].n[1]}: no entran más`); return false; } for (const k in q.de) for (let i = 0; i < q.de[k]; i++) sacar(k); for (let i = 0; i < n; i++) dar(q.id); nuevo = q.id; S.suena(/tela|cuerda|arm/.test(q.id) ? 'cuerear' : 'construir', { vol: 0.6, dura: 0.9 }); if (COSAS[q.id].arma && !inv.mano) equipar(q.id); return true; }
function rotular() {
  const cont = $('cosas'); cont.textContent = ''; const L = moch.lugares(cuantos); for (const { k, x0, x1, y0, y1 } of L) {
    const e = boton('', () => { elegida = elegida === k ? null : k; nuevo = null; rotular(); }, 'cosa'), n = cuantos(k); e.setAttribute('aria-label', nombre(k)); e.setAttribute('aria-pressed', k === elegida); if (puesto.includes(k)) e.classList.add('puesta'); if (k === nuevo) e.classList.add('nueva'); if (k === inv.mano) e.classList.add('mano'); if (n > 1) { const s = document.createElement('span'); s.textContent = n; e.append(s); }
    Object.assign(e.style, { left: x0 + 'px', top: y0 + 'px', width: x1 - x0 + 'px', height: y1 - y0 + 'px' }); cont.append(e);
  }
  { // el centro: lo elegido y lo que sale de ahí
    const R = moch.rect(CENTRO), c = document.createElement('div'); c.id = 'centro'; Object.assign(c.style, { left: R.x0 + 'px', top: R.y0 + 'px', width: R.x1 - R.x0 + 'px', height: R.y1 - R.y0 + 'px' }); if (puesto.length) { const f = document.createElement('div'); f.className = 'puestos'; for (const k of puesto) { const b = boton(COSAS[k].n[cuantos(k) > 1 ? 1 : 0], () => { puesto.splice(puesto.indexOf(k), 1); rotular(); }); b.setAttribute('aria-label', 'Sacar ' + COSAS[k].n[0].toLowerCase()); f.append(b); } c.append(f); }
    const l = posibles(puesto, cuantos); for (const q of l) { const b = boton('', () => { if (combinar(q)) rearmar(); }, 'receta'), t = document.createElement('b'), de = document.createElement('span'); t.textContent = COSAS[q.id].n[0] + (q.da > 1 ? ` ×${q.da}` : ''); for (const k in q.de) { const i = document.createElement('i'); i.textContent = `${q.de[k]} ${COSAS[k].n[q.de[k] > 1 ? 1 : 0].toLowerCase()}`; if (cuantos(k) < q.de[k]) i.className = 'no'; de.append(i); } b.append(t, de); b.disabled = !q.ok; c.append(b); } cont.append(c);
  }
  const s = L.find((q) => q.k === elegida); if (!s) return; const { k, x0, x1, y0, y1 } = s, b = document.createElement('div'), t = document.createElement('strong'), C = COSAS[k], mal = C.fresca && inv[k].some((_, i) => podrida(k, i)); b.className = 'usos'; t.textContent = nombre(k); b.append(t);
  const l = k === 'mochila' || k === 'foto' ? [] : k === 'libro' ? [['Abrir', () => ir('libro')]] : [C.arma && [inv.mano === k ? 'Guardar' : 'Empuñar', () => equipar(inv.mano === k ? null : k)], C.usar && [C.usar, () => usar(k)], RECETA_DE.has(k) && !puesto.includes(k) && ['Combinar', () => { puesto.push(k); elegida = null; }], k !== 'hacha' && [mal ? 'Tirar podrido' : 'Tirar', () => { if (mal) { inv[k].splice(inv[k].findIndex((_, i) => podrida(k, i)), 1); return; } const f = Array.isArray(inv[k]) ? inv[k][0] : undefined; if (sacar(k)) { const a = j.yaw + az(-0.5, 0.5); soltar(k, j.x - Math.sin(a) * 0.9, j.z - Math.cos(a) * 0.9, j.y, { f }); S.suena('juntar', { vol: 0.3, tono: 0.8 }); } }]].filter(Boolean);
  for (const [q, f] of l) b.append(boton(q, () => { f(); if (estado === 'inventario') rearmar(); })); cont.append(b); const m = b.offsetWidth / 2 + 8, h = b.offsetHeight, arriba = y0 - h - 6 > 4; Object.assign(b.style, { left: clamp((x0 + x1) / 2, m, innerWidth - m) + 'px', top: (arriba ? y0 - h - 6 : Math.min(y1 + 6, innerHeight - h - 6)) + 'px' });
}
function usar(k) {
  const c = COSAS[k]; if (cuantos(k) < 1) return; if (c.armadura) { if (inv.bloques.length >= 10 || !sacar(k)) return; inv.bloques.push({ id: k, v: c.armadura.aguanta }); S.suena(k === 'armHueso' ? 'huesos' : 'hojas', { vol: 0.6, dura: 1.2 }); return; }
  if (c.cura ? j.salud > 98 && !her.l.length : Object.keys(c.da).every((q) => c.da[q] < 0 || j[q] > 98)) return; if (!sacar(k)) return; for (const q in c.da) j.sumar(q, c.da[q]); if (c.cura) her.curar(); S.suena(c.cura ? 'pastilla' : k === 'flor' ? 'hojas' : c.usar === 'Beber' ? 'beber' : 'comer', { vol: 0.6, dura: k === 'flor' ? 1.2 : 0 });
}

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
  if (!w) return; const W = innerWidth, H = innerHeight, k = estado === 'libro' ? Math.min(devicePixelRatio || 1, 2) : (+Q.get('dpr') || Math.min(devicePixelRatio || 1, T.dpr)) * escala, id = [W, H, k, estado].join(); if (id === medida) return; medida = id; w.medir(W, H, k); w.camera.aspect = W / H; w.camera.updateProjectionMatrix(); intro.cam.aspect = W / H; intro.cam.fov = W > H ? 58 : 82; intro.cam.updateProjectionMatrix(); congelado = false; if (estado === 'inventario') { moch.armar(cuantos, podrida); rotular(); } if (estado === 'libro') libro.rehacer = true;
}
addEventListener('resize', () => { medida = ''; medir(); });
const VISTA = { hombre: [-3.1, 16.4], cam: [-2.15, 19.0] };
function camaraMenu(t) {
  const c = w.camera, a = c.aspect, [hx, hz] = VISTA.hombre, [cx, cz] = VISTA.cam, y = w.solido.suelo(hx, hz, 9), s = calmo ? 0 : 1; hombre.g.position.set(hx, y, hz);
  c.fov = a > 1 ? 34 : 46; c.updateProjectionMatrix(); c.position.set(cx + Math.sin(t * 0.13) * 0.07 * s, y + 1.46 + Math.sin(t * 0.17) * 0.02 * s, cz); const f = Math.atan2(c.position.x - hx, c.position.z - hz); hombre.g.rotation.y = f + 0.32;
  const lado = a > 1 ? -Math.atan(Math.tan(c.fov * Math.PI / 360) * a * 0.47) : 0; c.rotation.set(a > 1 ? -0.02 : -0.05, f - lado, 0);
}
// La antorcha en la mano alumbra de verdad
let tea = null;
function antorcha() { const on = COSAS[inv.mano]?.arma.luz && brazos.o?.visible; if (on && !tea) { tea = fuegos.crear(vec(0, 0, 0), 0.15, { humo: 0, luz: 2.4 }); tea.mano = 1; } else if (!on && tea) { tea.v = 0; fuegos.apagar(tea); tea = null; } if (tea) brazos.o.localToWorld(tea.p.set(0, 0.235, 0)); }
function camaraJuego(dt) {
  const c = w.camera, f = j.fase, k = calmo ? 0 : 1, corre = clamp((j.ritmo - 3) / 2), pie = j.modo === 'pie' && j.enPiso, am = pie ? clamp(j.ritmo / 2.5) * (0.022 + 0.028 * corre) * k : 0, lat = Math.cos(f * 0.5) * am * 0.7;
  kfov += ((corre && pie ? 1 : 0) - kfov) * (1 - Math.exp(-5 * dt)); const meta = j.modo === 'pared' ? Math.sin(f) * 0.035 * k : j.modo === 'agua' ? Math.sin(f * 0.5) * 0.02 * k : -j.ent.x * 0.012 * k; incl += (meta - incl) * (1 - Math.exp(-6 * dt)); sacudon = Math.max(0, sacudon - dt * 7);
  bajaP += ((tarea || brazos.alc?.t < 0.6 && brazos.alc.p.y < j.y + 0.7 ? 1 : 0) - bajaP) * (1 - Math.exp(-5 * dt)); c.position.set(j.x + Math.cos(j.yaw) * lat, j.y + j.ojos - Math.abs(Math.sin(f * 0.5)) * am * 1.4 - 0.09 * Math.sin(j.sa * Math.PI) * k - bajaP * Math.min(0.42, j.ojos - 0.75), j.z - Math.sin(j.yaw) * lat); if (j.modo === 'pared') c.position.y += Math.abs(Math.sin(f)) * 0.03 * k;
  const rev = brazos.rev; c.rotation.set(clamp(lerp(j.pitch, -0.12, rev) - 0.02 * sacudon * k + 0.03 * j.golpe * k, -1.5, 1.5), j.yaw, incl + sacudon * 0.03 * j.golpe * k); const fov = lerp((c.aspect > 1 ? 60 : 74) + 4 * kfov * k, c.aspect > 1 ? 46 : 62, rev); if (Math.abs(fov - c.fov) > 0.05) { c.fov = fov; c.updateProjectionMatrix(); } c.updateMatrixWorld();
  ojo.copy(c.position); dir.set(0, 0, -1).applyQuaternion(c.quaternion);
}
let iconos = '';
function interfaz(dt) {
  acciones = estado === 'jugando' ? buscarAcciones() : []; ACC.forEach((id, i) => { const b = $(id), a = acciones[i], t = a?.t || (tarea && !i ? b.dataset.t : ''); if (b.dataset.t !== t) { b.dataset.t = t; b.hidden = !t; if (t && a) { b.lastElementChild.textContent = t; b.querySelector('use').setAttribute('href', '#' + a.i); } } if (a) b.classList.toggle('no', !!a.no); }); $('bAccion').style.setProperty('--v', tarea ? clamp(tarea.t / tarea.dur).toFixed(2) : 0); listaObra();
  const pared = j.modo === 'pared', agua = enAgua(), trepa = !pared && w.solido.escalable(j.x, agua ? 0.5 : j.y + 1.1, j.z, -Math.sin(j.yaw), -Math.cos(j.yaw)), duerme = puedeDormir(), mal = her.infectadas > 0, id = [pared, agua, !!trepa, j.gacho, inv.tronco || !!bulto, duerme, mal, inv.mano, cuantas(), !!obras.previa, j.modo, misArmas().length].join();
  if (id !== iconos) { iconos = id; const s = $('bSalto'), g = $('bAgacha'); s.querySelector('use').setAttribute('href', pared ? '#i-soltar' : trepa ? '#i-trepar' : '#i-salto'); s.setAttribute('aria-label', pared ? 'Soltarse de la pared' : trepa ? 'Trepar' : agua ? 'Subir' : 'Saltar'); s.classList.toggle('on', !!trepa); g.setAttribute('aria-label', agua ? 'Bucear' : j.gacho ? 'Pararse' : 'Agacharse'); g.classList.toggle('on', j.gacho); g.hidden = pared; const a = COSAS[inv.mano]?.arma, libre = !!a && !inv.tronco && !bulto && !obras.previa && j.modo === 'pie'; $('bGolpe').hidden = !libre; if (a) { $('bGolpe').querySelector('use').setAttribute('href', '#i-' + (a.bala ? 'arco' : a.punta ? 'lanza' : a.motor ? 'motor' : a.tira ? 'molotov' : a.luz ? 'antorcha' : a.maleza ? 'cuchilla' : 'hacha')); $('bGolpe').setAttribute('aria-label', a.bala ? 'Tirar' : 'Golpear'); } $('balas').textContent = cuantas(); $('bArma').hidden = !(j.modo === 'pie' && !inv.tronco && !bulto && !obras.previa && misArmas().length > (inv.mano ? 1 : 0)); $('bSalto').hidden = j.modo === 'bote'; g.style.visibility = j.modo === 'bote' ? 'hidden' : ''; $('bDormir').hidden = !duerme; $('bCuerpo').classList.toggle('mal', mal); }
  sorbo = Math.max(0, sorbo - dt); pintarMedidor(dt); $('dolor').style.opacity = clamp(Math.max(j.golpe * 0.75, (32 - j.salud) / 42)).toFixed(2);
}
const cuantas = () => { const a = COSAS[inv.mano]?.arma; return !a ? '' : a.bala ? String(cuantos(a.bala.usa || 'flecha') + (a.bala.usa ? 0 : cuantos('flechaVen'))) : a.motor ? `${Math.ceil(inv.tanque / 80 * 100)}%` : a.tira ? String(cuantos(inv.mano)) : ''; };
let obraV = '';
function listaObra() { // materiales de lo que estás por hacer o haciendo
  const P = obras.previa?.P || (mirada && !mirada.listo ? mirada.P : null), o = obras.previa ? null : mirada, c = $('obra'), v = P ? P.nombre + Object.entries(P.costo).map(([k, n]) => `${k}${o ? o.n[k] || 0 : ''}/${n}/${cuantos(k)}`).join() : ''; if (v === obraV) return; obraV = v; c.hidden = !P; if (!P) return; c.textContent = ''; const t = document.createElement('b'); t.textContent = P.nombre; c.append(t);
  for (const [k, n] of Object.entries(P.costo)) { const q = o ? o.n[k] || 0 : 0, e = document.createElement('span'); e.textContent = `${COSAS[k].n[1]} ${o ? q : Math.min(n, cuantos(k))}/${n}`; e.className = q >= n ? 'ya' : cuantos(k) >= n - q ? '' : 'no'; c.append(e); }
}
let fuegoS = null;
function crepita() { // el fuego más cercano se oye
  let d = 1e9; for (const f of fuegos.l) if (f.v > 0.3 && f.k > 0.3) d = Math.min(d, Math.hypot(f.p.x - j.x, f.p.z - j.z)); const v = d < 18 ? 0.8 / (1 + (d / 3.2) ** 1.6) : 0; if (v > 0.02 && !fuegoS && S.listo) { fuegoS = { n: null }; const q = fuegoS; S.bucle('fuego', 0, S.mundo).then((n) => { q.n = n; }); } fuegoS?.n?.nivel(v);
}
const menuJ = { x: -2.15, y: 0, z: 19, ojos: 1.5, yaw: 0, sub: false, modo: 'menu', ritmo: 0, enPiso: true, agotado: false };
function vivir(dt) { // lo que corre mientras estás en el mundo
  w.revisa = estado === 'cuerpo' ? brazos.rev : 0; j.peso = inv.tronco + (bulto ? 2 : 0); j.sigilo = Math.max(0.2, 1 - inv.bloques.reduce((a, b) => a + COSAS[b.id].armadura.sigilo, 0)); j.amenaza = Math.max(0, j.amenaza - dt); leerMandos(); j.tick(dt); if (j.bote) { const b = j.bote, o = b.obra; Object.assign(o, { x: b.x, z: b.z, yaw: b.yaw, c: Math.cos(b.yaw), s: Math.sin(b.yaw), y: b.uso.flota }); o.g.position.set(b.x, b.uso.flota + Math.sin(j.tiempo * 1.1) * 0.018, b.z); o.g.rotation.set(0.012 * Math.sin(j.tiempo * 1.1), b.yaw, 0.015 * Math.sin(j.tiempo * 0.8)); const f = Math.floor(j.fase / Math.PI); if (f !== b.f) { b.f = f; if (Math.abs(b.v) > 0.2 || j.ent.y) S.suena('remo', { vol: 0.5, var: 0.1 }); } } j.ent.saltar = false; const h = horaDe(j.tiempo); if (tarea && (tarea.t += dt) >= tarea.dur) { const f = tarea.f; tarea = null; f(); } brazos.corta = tarea?.corta ? tarea.t : 0; levantar(dt); apuntarArma(dt); brazos.lleva = inv.tronco; if (libro.abre > 0) { libro.tick(dt); brazos.libro = libro.abre; brazos.bordes = libro.bordes; } if (obras.previa) obras.mover(j);
  { const d = her.tick(dt, j.modo === 'agua'); if (d) j.herir(d * dt * j.dif.gasto, her.infectadas ? 'infeccion' : 'veneno'); if (pintaHer !== her.v || (reloj * 2 | 0) !== ((reloj - dt) * 2 | 0)) { pintaHer = her.v; brazos.herir(her.l); } j.sangra = her.l.some((q) => !q.cura && q.edad < 90 && q.tipo !== 'picadura'); }
  if (j.caida) { const d = j.caida; j.caida = 0; S.suena('golpe_caida', { vol: clamp(0.4 + d / 40) }); if (d > 9) { S.suena(elige(['quejido1', 'quejido2']), { vol: 0.8 }); her.agregar(d > 30 ? 'corte' : 'raspon', clamp(d / 45)); } }
  camaraJuego(dt); if (brazos.tick(j, dt, (x, t) => w.solido.pared(x, t))) impacto(); interfaz(dt); astillas.mover(dt); gotas.mover(dt); hojitas.mover(dt); tala.tick(dt); obras.tick(dt, j); tiros.tick(dt, j); plumas.tick(dt); quemar(dt); antorcha(); mapa.tick(j); mapa.brasas(obras); tribu.tick(dt, j, w.cielo.noche, inv.bloques); fuegos.tick(dt, w.camera); crepita(); fauna.tick(dt, j, w.cielo.noche); avion.tick(j, j.tiempo); mosquitos(dt, h); S.tick(dt, j, h, w.cielo.noche, adentro());
  if (j.grave >= 12) destello(clamp(0.6 + j.grave / 60)); j.grave = 0;
  for (const c of cosas) { const p = c.o.position; c.o.visible = !(tomados[c.id] > j.tiempo) && Math.abs(p.x - j.x) < 45 && Math.abs(p.z - j.z) < 45; }
  if ((guardaT -= dt) < 0) { guardaT = 20; guardar(false); } if (j.muerto) morir();
}
function paso(dt) {
  reloj += dt; const c = w.camera; if (estado === 'cine') return pasoCine(dt);
  if (estado === 'jugando' || estado === 'cuerpo') { vivir(dt); if (estado === 'cuerpo' && $('listaHeridas').dataset.v !== her.l.map((h) => her.nombre(h) + h.cura).join()) listarHeridas(); }
  else if (enMenu()) { if (moverMenu) { moverMenu = false; fauna.vaciar(); } camaraMenu(reloj); hombre.pose(reloj); menuJ.y = c.position.y - 1.5; menuJ.yaw = c.rotation.y; S.tick(dt, menuJ, horaDe(400), 0); }
  else if (estado === 'libro') { camaraJuego(dt); libro.tick(dt); brazos.libro = libro.abre; brazos.bordes = libro.bordes; brazos.tick(j, dt, (x, t) => w.solido.pared(x, t)); fuegos.tick(dt, c); if (libro.rehacer && libro.abre >= 1 && !libro.vuelo) libro.botones($('hojas')); if (congelado && !libro.mueve) return; congelado = !libro.mueve; w.dibujar(reloj, false, j.tiempo); return; } // abierto y quieto: no se redibuja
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
mod = await cargarModelos((v) => barra(v * 0.25)); w = await crearMundo($('gl'), (v) => barra(0.25 + v * 0.65)); w.sombras(ajustes.sombras); trozo(mod); mod.objetos.libro = tomo(); fuegos = new Fuegos(w);
hombre = new Hombre(mod); w.scene.add(hombre.g, w.camera); brazos = new Brazos(mod, w.camera); brazos.g.visible = false; tiros = new Tiros(w, mod, { blancos: victimas, clava: clavada, fuego: incendio, suena: (id, p, vol) => S.suena(id, { p: { x: p.x, y: p.y, z: p.z }, vol }), jugador: (d, t) => { lastimar(d, 'tribu', t.tipo === 'piedra' ? 'raspon' : 'corte', d / 40, t.veneno); sacudon = 1.2; if (t.tipo !== 'piedra') gotas.soltar(_v.copy(ojo).addScaledVector(dir, 0.5), 5, null, 0.7); } }); plumas = new Plumas(w, mod, clavada); tala = new Tala(w, { cae: cayo });
obras = new Obras(w, mod, fuegos, { suelta: (k, x, z, y) => soltar(k, x, z, y + 0.4), suena: (id, p, vol) => S.suena(id, { p, vol: vol * 1.3 }), victimas, explota: incendio }); libro = new Libro(w, mod, w.camera); libro.suena = () => S.suena('pagina', { vol: 0.45, var: 0.08 }); sembrar(); moch = new Mochila(w, mod, groundMat()); gente = cargarGente(mod.gente); avion = new Avion(mod, gente, w); sembrarAvion(); mapa = new Mapa(w, mod, obras, avion, ponerCosa); gigante = new Gigante(mod.tribu.children.find((c) => c.name === 'guerrero'), gente.nene); intro = new Intro(mod, gente, w, S);
astillas = new Puñado(new THREE.BoxGeometry(0.045, 0.008, 0.018), 0xc79a62, 0.9); gotas = new Puñado(new THREE.IcosahedronGeometry(0.011, 0), 0x5a0406, 0.7); hojitas = new Puñado(new THREE.PlaneGeometry(0.075, 0.04), 0x4f7426, 1.5); hojitas.m.material.side = THREE.DoubleSide; { const g = new THREE.CylinderGeometry(0.017, 0.017, 1.25, 7), h = new THREE.BoxGeometry(0.13, 0.42, 0.018); remo = new THREE.Group(); for (const [q, y] of [[g, 0.02], [h, -0.72]]) { const m = new THREE.Mesh(q, materiales().palo); m.position.y = y; if (!q.attributes.aF) q.setAttribute('aF', new THREE.Float32BufferAttribute(new Float32Array(q.attributes.position.count * 2).map((_, i) => (i % 2 ? 0.8 : 0)), 2)); remo.add(m); } remo.visible = false; brazos.enCamara(remo); }
w.monte.alNacer = nacerTrozo; w.monte.alMorir = morirTrozo; for (const q of w.monte.p.values()) nacerTrozo(q);
fauna = new Fauna(w, await cargarBichos(), { ataque: alAtacar, suena: (id, p, vol = 1) => S.suena(id, { p: p.clone(), vol: vol * 1.2 }), sangre: (p) => gotas.soltar(p, 10), pluma: (p) => plumas.soltar(p) });
tribu = new Tribu(w, mod, fuegos, { pega: (d, tipo) => { lastimar(d, 'tribu', tipo === 'lanza' ? 'corte' : Math.random() < 0.5 ? 'raspon' : null, d / 36); sacudon = 1.6; S.suena('carne', { vol: 0.5 }); if (tipo === 'lanza') gotas.soltar(_v.copy(ojo).addScaledVector(dir, 0.5), 7, null, 0.8); }, suena: (id, p, vol) => S.suena(id, { p: { x: p.x, y: p.y + 1.5, z: p.z }, vol: vol * 1.4, var: 0.09 }), tira: (tipo, p, d, v, o) => tiros.tirar(tipo, p, d, v, o), sangre: (p) => gotas.soltar(p, 9) }); tribu.aldeas = mapa.aldeas;
estado = 'menu'; medir(); camaraMenu(0); hombre.pose(0); hombre.g.updateMatrixWorld(true); await w.preparar(w.camera.position); w.dibujar(0, false); w.capturarAgua(); w.dibujar(0, false); await intro.preparar(); barra(1); ir('menu');
Object.assign(window, { AZ: { get fauna() { return fauna; }, get avion() { return avion; }, get gente() { return gente; }, get intro() { return intro; }, get her() { return her; }, set her(l) { her = new Heridas(l); her.v++; pintaHer = 0; }, get j() { return j; }, get inv() { return inv; }, get cosas() { return cosas; }, get estado() { return estado; }, get fase() { return fase; }, set fase(v) { fase = v; }, w, ent, paso, ir, empezar, nueva, dormir, finCine, brazos, hombre, VISTA, golpear, morir, destello, moch, partidas, guardar, S, U, THREE, mod, get accion() { return acciones[0]; }, get acciones() { return acciones; }, tala, fuegos, obras, libro, tiros, plumas, tribu, mapa, dar, sacar, equipar, apretar, soltarGolpe, impacto, incendio, combinar, usar, soltar, G, COSAS, get bulto() { return bulto; }, get tarea() { return tarea; }, get obrando() { return obrando; } } });
if (!Q.has('manual')) { ultimo = performance.now(); requestAnimationFrame(bucle); }
