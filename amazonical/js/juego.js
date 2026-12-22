// Partida: estados de pantalla, controles, objetos, inventario, medidor y guardado.
import * as THREE from 'three';
import { T, U, FIELD, clamp, rng, vec } from 'selva/core.js';
import { groundMat } from 'selva/materials.js';
import { ajustes, guardado, OPCIONES } from './arranque.js';
import { Jugador, DIFICULTAD } from './jugador.js';
import { crearMundo } from './mundo.js';
import { cargarModelos, Hombre, Brazos } from './cuerpo.js';
import { cargarBichos } from './bichos.js';
import { Fauna } from './fauna.js';

const $ = (id) => document.getElementById(id), calmo = matchMedia('(prefers-reduced-motion: reduce)').matches, Q = new URLSearchParams(location.search);
const COSAS = {
  mochila: { n: ['Mochila', 'Mochila'], txt: 'Todo lo que encuentres va a parar acá.' },
  hacha: { n: ['Hacha de avión', 'Hacha de avión'], txt: 'Cuatro golpes a un tronco y cae un palo.' },
  palo: { n: ['Palo', 'Palos'], max: 8, txt: 'Madera seca, del largo de un brazo.' },
  piedra: { n: ['Piedra', 'Piedras'], max: 6, txt: 'Canto rodado del río.' },
  bananas: { n: ['Bananas', 'Bananas'], max: 5, txt: 'Llenan bastante y calman algo la sed.', usar: 'Comer', da: { hambre: 24, sed: 7 } },
  flor: { n: ['Flor medicinal', 'Flores'], max: 6, txt: 'Machacada sobre la herida, cura.', usar: 'Curarse', da: { salud: 22 } },
};
const REBROTE = 240; // segundos de partida hasta que un objeto juntado vuelve a aparecer

let w, fauna, brazos, hombre, mod, j, inv, estado = 'carga', volver = 'menu', reloj = 0;
const partida = () => ({ j: j.guardar(), inv, tomados: Object.fromEntries(cosas.filter((c) => c.hasta > j.tiempo && c.id !== null).map((c) => [c.id, Math.round(c.hasta)])) });
const guardar = () => { if (j && !j.muerto) guardado.poner('partida', partida()); };

/* ---------- Objetos del mundo ---------- */
let cosas = [];
function sembrar() {
  const r = rng(77), s = w.solido, M = (tipo, x, z) => { const y = s.suelo(x, z, 60), o = mod.objetos[tipo].clone(); o.position.set(x, y + 0.02, z); o.rotation.y = r() * 6.28; w.scene.add(o); cosas.push({ id: cosas.length, tipo, o, hasta: 0 }); };
  const seco = (x, z) => !s.agua(x, z) && s.terreno(x, z) > 0.12 && Math.abs(x) < 33 && z < 37 && Math.hypot(x + 11, z + 0.5) > 6 && !s.rocas.some((k) => Math.hypot(k.x - x, k.z - z) < Math.max(k.sx, k.sz) + 0.2) && !s.troncos.some((t) => Math.hypot(t.x - x, t.z - z) < t.r + 0.3);
  const cerca = (tipo, n, dist, base) => { for (let i = 0, k = 0; i < 3000 && k < n; i++) { const b = base(), a = r() * 6.28, d = r.range(...dist), x = b[0] + Math.cos(a) * d, z = b[1] + Math.sin(a) * d; if (b[2] > 6 || !seco(x, z) || cosas.some((c) => Math.hypot(c.o.position.x - x, c.o.position.z - z) < 2.5)) continue; M(tipo, x, z); k++; } };
  const tr = s.troncos.filter((t) => t.y < 6), gordos = tr.filter((t) => t.r > 0.2), palmas = tr.filter((t) => t.r <= 0.2), de = (l) => () => { const t = r.pick(l); return [t.x, t.z, t.y]; }, libre = () => [r.range(-26, 27), r.range(-16, 34), 0];
  cerca('palo', 16, [0.8, 3], de(gordos)); cerca('bananas', 9, [0.5, 1.6], de(palmas.length ? palmas : tr)); cerca('flor', 9, [0, 1], libre);
  for (let i = 0, k = 0; i < 4000 && k < 14; i++) { const [x, z] = libre(); if (!seco(x, z) || ![0, 1, 2, 3].some((q) => s.agua(x + Math.cos(q * 1.57) * 1.6, z + Math.sin(q * 1.57) * 1.6))) continue; M('piedra', x, z); k++; }
  for (const c of cosas) w.campo.despejar(c.o.position.x, c.o.position.y, c.o.position.z, 0.45); // sin maleza encima, que se vean
  for (const [t, x] of [['flor', -6], ['bananas', 9], ['flor', 24]]) { const c = s.cima(x); M(t, x, c.z - 2.5); } // premio por llegar arriba
}
const soltar = (tipo, x, z) => { const o = mod.objetos[tipo].clone(), y = w.solido.suelo(x, z, j.y + 1); o.position.set(x, y + 0.03, z); o.rotation.y = Math.random() * 6.28; w.scene.add(o); cosas.push({ id: null, tipo, o, hasta: 0 }); };

/* ---------- Pantallas ---------- */
function ir(e) {
  const antes = estado; estado = e; document.body.dataset.estado = e; soltarMandos();
  if (e !== 'jugando' && document.pointerLockElement) document.exitPointerLock();
  if (e === 'menu') { $('continuar').hidden = !guardado.leer('partida'); if (antes !== 'ajustes') { hombre.g.visible = true; brazos.g.visible = false; w.rehacerSombras(); } }
  if (e === 'jugando') { hombre.g.visible = false; brazos.g.visible = true; if (antes === 'menu' || antes === 'carga') w.rehacerSombras(); }
  if (e === 'inventario') armarInventario(); if (e === 'pausa' || e === 'inventario') guardar();
  const foco = { menu: $('continuar').hidden ? 'nueva' : 'continuar', pausa: 'seguir', fin: 'revivir', inventario: 'cerrar', ajustes: 'listo' }[e]; if (foco && matchMedia('(pointer:fine)').matches) $(foco).focus({ preventScroll: true }); else document.activeElement?.blur?.();
  medida = ''; medir();
}
function empezar(datos) {
  j = new Jugador(w.solido, ajustes.dificultad); const [x, z] = w.solido.deCabana(1.5, 7.4); Object.assign(j, { x, z, y: w.solido.suelo(x, z, 9), yaw: -2.2 });
  inv = { palo: 0, piedra: 0, bananas: 0, flor: 0, armado: true }; cosas = cosas.filter((c) => { c.hasta = 0; c.o.visible = true; if (c.id === null) c.o.removeFromParent(); return c.id !== null; });
  if (datos) { j.cargar(datos.j); for (const k in inv) if (typeof datos.inv?.[k] === typeof inv[k]) inv[k] = datos.inv[k]; for (const c of cosas) { const t = datos.tomados?.[c.id]; if (t > j.tiempo) c.hasta = t; } j.y = Math.max(j.y, w.solido.suelo(j.x, j.z, j.y + 0.5)); }
  brazos.equipar(inv.armado); brazos.sac = 0; pistas = datos ? [] : [tactil ? 'Pulgar izquierdo para moverte, derecho para mirar' : 'WASD para moverte, el mouse para mirar', tactil ? 'Estirá la palanca hasta el borde para correr' : 'Shift corre, espacio salta, C agacha, E agarra, Tab abre la mochila', 'Frente al acantilado, saltá para treparlo']; pistaT = 1.2;
  pantallaCompleta(); ir('jugando');
}
const tactil = matchMedia('(pointer:coarse)').matches;
function pantallaCompleta() { if (!tactil || Q.has('app')) return; document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }).then(() => screen.orientation?.lock?.('landscape')).catch(() => {}); }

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
  if (estado !== 'jugando') return; if (document.pointerLockElement) return mirar(e.movementX, e.movementY, 0.0022);
  if (dedo?.id === e.pointerId) { const dx = e.clientX - dedo.x, dy = e.clientY - dedo.y, d = Math.hypot(dx, dy), k = d > R ? R / d : 1; ent.x = dx * k / R; ent.y = -dy * k / R; ent.correr = d > R * 1.3 && ent.y > 0.2; palanca(dx * k, dy * k); } else if (mira?.id === e.pointerId) { mirar(e.clientX - mira.x, e.clientY - mira.y, 0.0052); mira.x = e.clientX; mira.y = e.clientY; }
});
const alzar = (e) => { if (dedo?.id === e.pointerId) { dedo = null; ent.x = ent.y = 0; ent.correr = false; palanca(0, 0); $('palanca').removeAttribute('style'); } if (mira?.id === e.pointerId) mira = null; }; addEventListener('pointerup', alzar); addEventListener('pointercancel', alzar);
const enAgua = () => j?.modo === 'agua';
$('bSalto').onpointerdown = () => { saltoYa = true; ent.arriba = true; }; $('bAgacha').onpointerdown = () => { if (enAgua()) ent.agachar = true; else agachado = !agachado; }; for (const n of ['pointerup', 'pointercancel', 'pointerleave']) { $('bSalto').addEventListener(n, () => { ent.arriba = false; }); $('bAgacha').addEventListener(n, () => { ent.agachar = false; }); }
// Los lectores de pantalla y el teclado activan los botones con click, sin pointerdown.
for (const [id, f] of [['bSalto', () => { saltoYa = true; }], ['bAgacha', () => { agachado = !agachado; }], ['bGolpe', golpear], ['bAccion', () => accion?.f()]]) $(id).onclick = (e) => { if (e.detail === 0) f(); };
$('bGolpe').onpointerdown = golpear; $('bAccion').onpointerdown = () => accion?.f();
addEventListener('keydown', (e) => {
  if (e.code === 'Escape' && !e.repeat) { if (estado === 'jugando') ir('pausa'); else if (estado === 'inventario' || estado === 'pausa') ir('jugando'); else if (estado === 'ajustes') $('listo').click(); return; }
  if (e.code === 'Tab' && (estado === 'jugando' || estado === 'inventario') && !e.repeat) { if (estado === 'jugando') { e.preventDefault(); ir('inventario'); } return; }
  if (estado !== 'jugando') return; if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) saltoYa = true; } if (e.repeat) return; teclas.add(e.code); if (e.code === 'KeyE') accion?.f(); if (e.code === 'KeyC' && !enAgua()) agachado = !agachado; if (e.code === 'KeyF') golpear();
});
addEventListener('keyup', (e) => teclas.delete(e.code)); addEventListener('blur', () => teclas.clear()); addEventListener('contextmenu', (e) => { if (estado === 'jugando') e.preventDefault(); });
document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && estado === 'jugando' && !tactil && j && !Q.has('manual')) ir('pausa'); });
document.addEventListener('visibilitychange', () => { if (document.hidden && estado === 'jugando') ir('pausa'); });
window.atras = () => { if (estado === 'jugando') ir('pausa'); else if (estado === 'inventario' || estado === 'pausa') ir('jugando'); else if (estado === 'ajustes') $('listo').click(); else return false; return true; }; // botón "atrás" de Android
function leerMandos() {
  const k = (...l) => l.some((c) => teclas.has(c)), x = (k('KeyD', 'ArrowRight') ? 1 : 0) - (k('KeyA', 'ArrowLeft') ? 1 : 0), y = (k('KeyW', 'ArrowUp') ? 1 : 0) - (k('KeyS', 'ArrowDown') ? 1 : 0), e = j.ent;
  e.x = x || ent.x; e.y = y || ent.y; e.correr = ent.correr || k('ShiftLeft', 'ShiftRight'); if (e.correr && agachado && Math.hypot(e.x, e.y) > 0.5) agachado = false; if (enAgua()) agachado = false; if (saltoYa && agachado) { agachado = false; saltoYa = false; }
  e.agachar = enAgua() ? ent.agachar || k('KeyC', 'ControlLeft') : agachado; e.arriba = ent.arriba || k('Space'); if (saltoYa) e.saltar = true; saltoYa = false;
}

/* ---------- Acciones ---------- */
let accion = null, avisoT = 0, pistas = [], pistaT = 0, sorbo = 0; const ojo = vec(0, 0, 0), dir = vec(0, 0, 0), _v = vec(0, 0, 0);
function avisar(t, s = 2.2) { const a = $('aviso'); if (a.textContent !== t) a.textContent = t; a.classList.add('ver'); avisoT = s; }
function poner(tipo, n = 1) { if (inv[tipo] >= COSAS[tipo].max) { avisar(`No te entran más ${COSAS[tipo].n[1].toLowerCase()}`); return false; } inv[tipo] += n; avisar(`${COSAS[tipo].n[0]}: llevás ${inv[tipo]}`, 1.6); return true; }
function buscarAccion() {
  if (j.modo === 'pared' || j.modo === 'sube') return null; let mejor = null, m = 0.62;
  for (const c of cosas) { if (!c.o.visible) continue; _v.copy(c.o.position).sub(ojo); const d = _v.length(); if (d > 2.5) continue; const a = _v.dot(dir) / d + (d < 1.9 ? 0.12 : 0); if (a > m) { m = a; mejor = c; } }
  if (mejor) return { t: 'Agarrar ' + COSAS[mejor.tipo].n[0].toLowerCase(), i: 'i-mano', f() { if (!mejor.o.visible || !poner(mejor.tipo)) return; mejor.o.visible = false; mejor.hasta = j.tiempo + REBROTE; if (mejor.id === null) { mejor.o.removeFromParent(); cosas.splice(cosas.indexOf(mejor), 1); } } };
  const ax = j.x - Math.sin(j.yaw) * 0.9, az = j.z - Math.cos(j.yaw) * 0.9; if (!j.sub && j.sed < 97 && (enAgua() || (j.pitch < 0.1 && w.solido.agua(ax, az) && w.solido.suelo(ax, az, j.y + 0.3) < 0.2))) return { t: 'Beber', i: 'i-gota', f() { if (sorbo > 0) return; sorbo = 0.45; j.sumar('sed', 14); } };
  return null;
}
function golpear() { if (estado === 'jugando' && inv.armado && !['pared', 'sube', 'agua'].includes(j.modo) && j.energia > 3 && brazos.pegar()) j.sumar('energia', -3); }
function impacto() {
  let t = null, m = 2.3; for (const q of w.solido.cercanos(j.x, j.z)) { const dx = q.x - j.x, dz = q.z - j.z, d = Math.hypot(dx, dz), l = d - q.r; if (l < m && l < 1.5 && (dx * -Math.sin(j.yaw) + dz * -Math.cos(j.yaw)) / d > 0.8 && j.y < q.y + q.h) { m = l; t = q; } }
  if (!t) return; const a = Math.atan2(j.x - t.x, j.z - t.z), p = _v.set(t.x + Math.sin(a) * t.r, ojo.y - 0.25, t.z + Math.cos(a) * t.r); astillar(p, a); sacudon = 1;
  if (++t.golpes % 4 === 0) { soltar('palo', t.x + Math.sin(a + 0.7) * (t.r + 0.75), t.z + Math.cos(a + 0.7) * (t.r + 0.75)); avisar('Cayó un palo'); }
}
let ast, sacudon = 0; const vuelan = [];
function astillar(p, a) { for (let i = 0; i < 9; i++) vuelan.push({ p: p.clone(), v: vec(Math.sin(a) * (1 + Math.random()) + (Math.random() - 0.5) * 2, 1 + Math.random() * 2.2, Math.cos(a) * (1 + Math.random()) + (Math.random() - 0.5) * 2), g: Math.random() * 6, t: 0.9 }); }
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = vec(1, 1, 1);
function moverAstillas(dt) { let n = 0; for (const c of [...vuelan]) { c.t -= dt; if (c.t <= 0 || n >= 40) { vuelan.splice(vuelan.indexOf(c), 1); continue; } c.v.y -= 9.8 * dt; c.p.addScaledVector(c.v, dt); c.g += dt * 14; ast.setMatrixAt(n++, _m.compose(c.p, _q.setFromEuler(_e.set(c.g, c.g * 0.7, 0)), _s)); } ast.count = n; ast.visible = n > 0; if (n) ast.instanceMatrix.needsUpdate = true; }

/* ---------- Medidor ---------- */
const arco = (r, a, b) => { const p = (g) => [60 + r * Math.sin(g * Math.PI / 180), 60 - r * Math.cos(g * Math.PI / 180)].map((v) => v.toFixed(2)).join(' '); return `M${p(a)}A${r} ${r} 0 0 ${b > a ? 1 : 0} ${p(b)}`; };
const PANZA = 'M44.500 33.500c2.600 0 4 1.300 4 3.800v6.700c0 3 1 4.200 3.800 4.200 9.500 0 16.200 5.200 16.200 13.800 0 10.700-8.300 18.300-19.500 18.300-6 0-10.300-1.500-13.300-4.300-1.600-1.500-3.800-1.400-4.600.7l-1.700 4.200c-.7 1.700-3.400.6-2.900-1.200l1.700-6.300c1.700-6.200 7-5.700 9.600-9.700 1.700-2.600 2.300-6 2.300-10.900V37.300c0-2.500 1.700-3.800 4.400-3.800z'.replace(/(\.\d)00/g, '$1'), GOTA = 'M78 50c5.500 7 9.500 12.200 9.500 18.300a9.500 9.500 0 0 1-19 0C68.500 62.200 72.500 57 78 50z';
$('medidor').innerHTML = `<svg viewBox="0 0 120 120" stroke="none"><defs><clipPath id="cP"><path d="${PANZA}"/></clipPath><clipPath id="cG"><path d="${GOTA}"/></clipPath></defs>
<circle cx="60" cy="60" r="47" fill="#0b1510cc"/><g fill="none" stroke-linecap="butt"><path d="${arco(43, -8, -172)}" stroke="#f4ead024" stroke-width="7"/><path d="${arco(43, 8, 172)}" stroke="#f4ead024" stroke-width="7"/>
<path id="mSalud" pathLength="100" d="${arco(43, -172, -8)}" stroke="var(--sangre)" stroke-width="7"/><path id="mEnergia" pathLength="100" d="${arco(43, 172, 8)}" stroke="#e9b63a" stroke-width="7"/>
${Array.from({ length: 10 }, (_, i) => `<path d="${arco(53.5, -20 - i * 14.2, -20 - i * 14.2 - 11.6)}" stroke="#0b1510b3" stroke-width="7"/><path d="${arco(53.5, -20 - i * 14.2, -20 - i * 14.2 - 11.6)}" stroke="#f4ead03d" stroke-width="4.6"/>`).join('')}</g>
<g clip-path="url(#cP)"><rect x="20" y="30" width="52" height="56" fill="#f4ead02e"/><rect id="mHambre" x="20" y="33" width="52" height="48" fill="#d99a5b"/></g><path d="${PANZA}" fill="none" stroke="#f4ead0" stroke-width="1.6"/>
<path d="${GOTA}" fill="#0b1510" stroke="#0b1510" stroke-width="5"/><g clip-path="url(#cG)"><rect x="66" y="48" width="24" height="32" fill="#f4ead02e"/><rect id="mSed" x="66" y="50" width="24" height="28" fill="var(--agua)"/></g><path d="${GOTA}" fill="none" stroke="#f4ead0" stroke-width="1.6"/></svg>`;
let lecturaT = 0;
function pintarMedidor(dt) {
  const s = (id, v) => { const e = $(id), t = `${v.toFixed(1)} 200`; if (e.getAttribute('stroke-dasharray') !== t) e.setAttribute('stroke-dasharray', t); e.classList.toggle('bajo', v < 22); }, f = (id, y, h, v) => { const e = $(id), t = `translate(0 ${(h * (1 - v / 100)).toFixed(1)})`; if (e.getAttribute('transform') !== t) e.setAttribute('transform', t); e.classList.toggle('bajo', v < 22); };
  s('mSalud', j.salud); s('mEnergia', j.energia); f('mHambre', 33, 48, j.hambre); f('mSed', 50, 28, j.sed);
  if ((lecturaT -= dt) < 0) { lecturaT = 4; $('medidor').setAttribute('aria-label', `Salud ${Math.round(j.salud)}, energía ${Math.round(j.energia)}, hambre ${Math.round(j.hambre)}, sed ${Math.round(j.sed)}. Sin armadura.`); }
}

/* ---------- Inventario: la lona en el piso, vista desde arriba ---------- */
let lona, camL, sueltos, elegida = 'hacha'; const PISO = 3; // alto de la lona: cerca de y=0 el suelo del motor se dibuja mojado
const LUGAR = { mochila: [[-0.72, -0.2, 0.25]], hacha: [[-0.2, -0.02, 0.28]], palo: Array.from({ length: 8 }, (_, i) => [0.16 + (i % 4) * 0.052, -0.33 + (i > 3 ? 0.03 : 0), 1.57 + (i % 3 - 1) * 0.07, i > 3 ? 0.045 : 0]), piedra: [[0.52, -0.48, 0], [0.68, -0.44, 2], [0.6, -0.33, 4], [0.76, -0.3, 1], [0.5, -0.22, 5], [0.67, -0.19, 3]], bananas: [[-0.12, 0.45, 0.4], [0.1, 0.48, 1.2], [0.3, 0.42, 2.2], [-0.32, 0.5, 5.2], [0.2, 0.3, 3]], flor: [[0.55, 0.3, 0.5], [0.66, 0.36, 1.4], [0.77, 0.28, 2.1], [0.6, 0.46, 3], [0.72, 0.5, 0.2], [0.84, 0.42, 1]] };
function crearLona() {
  lona = new THREE.Scene(); lona.position.y = PISO; lona.fog = w.scene.fog; lona.environment = w.scene.environment; lona.environmentIntensity = 0.75;
  const g = new THREE.PlaneGeometry(9, 9, 40, 40).rotateX(-Math.PI / 2), P = g.attributes.position; for (let i = 0; i < P.count; i++) P.setY(i, -0.03 + 0.02 * Math.sin(P.getX(i) * 5.1) * Math.cos(P.getZ(i) * 4.3) - 0.01); g.computeVertexNormals(); g.setAttribute('aF', new THREE.Float32BufferAttribute(new Float32Array(P.count * 2).map((_, i) => (i % 2 ? 0 : 0.75)), 2));
  const p = new THREE.Mesh(g, groundMat()); p.receiveShadow = true; lona.add(p, mod.objetos.lona.clone());
  const s = new THREE.DirectionalLight(U.uSunCol.value, 5.2); s.position.set(-1.5, 2.6, 0.6); s.castShadow = true; Object.assign(s.shadow.camera, { left: -1.6, right: 1.6, top: 1.6, bottom: -1.6, near: 0.5, far: 4.4 }); s.shadow.mapSize.set(1024, 1024); s.shadow.bias = -0.002; s.shadow.normalBias = 0.004; lona.add(s, s.target);
  { const r = rng(5), l = [], M = new THREE.Matrix4(); for (let i = 0; i < 900 && l.length < 90; i++) { const x = r.range(-3.2, 3.2), z = r.range(-1.9, 1.9); if (Math.abs(x) > 1.18 || Math.abs(z) > 0.9) l.push(M.clone().makeRotationY(r() * 6.28).scale(vec(0.6, 0.45, 0.6)).setPosition(x, -0.03, z)); }
    const f = FIELD.find((q) => q.pasto), p = new THREE.InstancedMesh(f.m.geometry, f.m.material, l.length); l.forEach((m, i) => p.setMatrixAt(i, m)); p.castShadow = p.receiveShadow = true; p.frustumCulled = false; p.customDepthMaterial = f.m.customDepthMaterial; lona.add(p); }
  sueltos = new THREE.Group(); lona.add(sueltos); camL = new THREE.PerspectiveCamera(38, 1, 0.1, 30); camL.layers.enableAll();
}
function armarInventario() {
  sueltos.clear(); const cant = (k) => (k in inv ? inv[k] : 1), acostar = { mochila: (o) => { o.rotation.set(-Math.PI / 2, 0, 0); }, hacha: (o) => { o.rotation.set(-Math.PI / 2, 0, 0); } };
  for (const k in LUGAR) for (let i = 0; i < Math.min(cant(k), LUGAR[k].length); i++) { const [x, z, a, y = 0] = LUGAR[k][i], c = new THREE.Group(), o = mod.objetos[k].clone(); acostar[k]?.(o); c.add(o); c.rotation.y = a; c.position.set(x, 0, z); c.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(o); c.position.y = 0.012 - b.min.y + y; sueltos.add(c); c.userData.k = k; }
  lona.updateMatrixWorld(true); if (!cant(elegida)) elegida = 'hacha'; rotular();
}
function rotular() {
  if (!sueltos) return; const cajas = {}; for (const c of sueltos.children) (cajas[c.userData.k] ??= new THREE.Box3()).union(new THREE.Box3().setFromObject(c));
  const a = innerWidth / innerHeight; camL.aspect = a; camL.updateProjectionMatrix(); const v = Math.tan(19 * Math.PI / 180), alto = Math.max(0.88 / v, (a > 1 ? 1.22 : 1.12) / (v * a)); camL.position.set(a > 1 ? 0.38 : 0, PISO + alto, (a > 1 ? 0.02 : 0.34) + alto * 0.16); camL.lookAt(camL.position.x, PISO, a > 1 ? 0.02 : 0.34); camL.updateMatrixWorld();
  const cont = $('cosas'); cont.textContent = ''; for (const k in cajas) {
    const b = cajas[k], xs = [], ys = []; for (const x of [b.min.x, b.max.x]) for (const z of [b.min.z, b.max.z]) { const q = vec(x, b.max.y, z).project(camL); xs.push((q.x + 1) / 2 * innerWidth); ys.push((1 - q.y) / 2 * innerHeight); }
    const e = document.createElement('button'), s = document.createElement('span'), n = inv[k]; s.textContent = n > 1 ? `${COSAS[k].n[1]} ×${n}` : COSAS[k].n[0]; e.append(s); e.setAttribute('aria-pressed', k === elegida); const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    Object.assign(e.style, { left: (x0 + x1) / 2 + 'px', top: (y0 + y1) / 2 + 10 + 'px', width: Math.max(56, x1 - x0) + 'px', height: Math.max(56, y1 - y0 + 20) + 'px' }); e.onclick = () => { elegida = k; for (const o of cont.children) o.setAttribute('aria-pressed', o === e); ficha(); }; cont.append(e);
  }
  ficha();
}
function ficha() { const c = COSAS[elegida], f = $('ficha'), b = $('usar'); f.children[0].textContent = c.n[0]; f.children[1].textContent = c.txt; const t = elegida === 'hacha' ? (inv.armado ? 'Guardar' : 'Empuñar') : c.usar; b.hidden = !t; b.textContent = t || ''; }
$('usar').onclick = () => {
  if (elegida === 'hacha') { inv.armado = !inv.armado; brazos.equipar(inv.armado); return ficha(); }
  const c = COSAS[elegida]; if (!c.da || inv[elegida] < 1) return; if (Object.keys(c.da).every((k) => j[k] > 98)) { $('ficha').children[1].textContent = 'Ahora no te hace falta.'; return; } inv[elegida]--; for (const k in c.da) j.sumar(k, c.da[k]); armarInventario();
};

/* ---------- Cámara y bucle ---------- */
let medida = '', escala = 1, acc = 0, cnt = 0, ultimo = 0, kfov = 0, incl = 0, guardaT = 10, congelado = false;
function medir() {
  if (!w) return; const W = innerWidth, H = innerHeight, k = (+Q.get('dpr') || Math.min(devicePixelRatio || 1, T.dpr)) * escala, id = [W, H, k, estado].join(); if (id === medida) return; medida = id; w.medir(W, H, k); w.camera.aspect = W / H; w.camera.updateProjectionMatrix(); congelado = false; if (estado === 'inventario') rotular();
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
  c.position.set(j.x + Math.cos(j.yaw) * lat, j.y + j.ojos - Math.abs(Math.sin(f * 0.5)) * am * 1.4 - 0.09 * Math.sin(j.sa * Math.PI) * k, j.z - Math.sin(j.yaw) * lat); if (j.modo === 'pared') c.position.y += Math.abs(Math.sin(f)) * 0.03 * k;
  c.rotation.set(clamp(j.pitch - 0.02 * sacudon * k + 0.03 * j.golpe * k, -1.5, 1.5), j.yaw, incl); const fov = (c.aspect > 1 ? 60 : 74) + 4 * kfov * k; if (Math.abs(fov - c.fov) > 0.05) { c.fov = fov; c.updateProjectionMatrix(); } c.updateMatrixWorld();
  ojo.copy(c.position); dir.set(0, 0, -1).applyQuaternion(c.quaternion);
}
let iconos = '';
function interfaz(dt) {
  accion = buscarAccion(); const b = $('bAccion'), t = accion?.t || ''; if (b.dataset.t !== t) { b.dataset.t = t; b.hidden = !t; if (t) { b.lastElementChild.textContent = t; b.querySelector('use').setAttribute('href', '#' + accion.i); } }
  const pared = j.modo === 'pared', agua = enAgua(), trepa = !pared && w.solido.escalable(j.x, agua ? 0.5 : j.y + 1.1, j.z, -Math.sin(j.yaw), -Math.cos(j.yaw)), id = [pared, agua, !!trepa, j.gacho, inv.armado].join();
  if (id !== iconos) { iconos = id; const s = $('bSalto'), g = $('bAgacha'); s.querySelector('use').setAttribute('href', pared ? '#i-soltar' : trepa ? '#i-trepar' : '#i-salto'); s.setAttribute('aria-label', pared ? 'Soltarse de la pared' : trepa ? 'Trepar' : agua ? 'Subir' : 'Saltar'); s.classList.toggle('on', !!trepa); g.setAttribute('aria-label', agua ? 'Bucear' : j.gacho ? 'Pararse' : 'Agacharse'); g.classList.toggle('on', j.gacho); g.hidden = pared; $('bGolpe').hidden = !inv.armado || pared || agua; }
  if (j.aviso) avisar(j.aviso, 0.4); if (avisoT > 0 && (avisoT -= dt) <= 0) $('aviso').classList.remove('ver'); if (avisoT <= 0 && pistas.length && (pistaT -= dt) <= 0) { avisar(pistas.shift(), 5); pistaT = 1.5; }
  sorbo = Math.max(0, sorbo - dt); pintarMedidor(dt); $('dolor').style.opacity = clamp(Math.max(j.golpe * 0.9, (30 - j.salud) / 45)).toFixed(2);
}
function paso(dt) {
  reloj += dt; const c = w.camera;
  if (estado === 'jugando') {
    leerMandos(); j.tick(dt); j.ent.saltar = false; camaraJuego(dt); if (brazos.tick(j, dt, (x, t) => w.solido.pared(x, t))) impacto(); interfaz(dt); moverAstillas(dt); fauna.tick(dt, j, w.cielo.noche);
    for (const o of cosas) { const d = Math.hypot(o.o.position.x - j.x, o.o.position.z - j.z); o.o.visible = o.hasta <= j.tiempo && d < 45; }
    if ((guardaT -= dt) < 0) { guardaT = 10; guardar(); }
    if (j.muerto) { const m = Math.max(1, Math.round(j.tiempo / 60)); $('causa').textContent = `${j.muerto} Aguantaste ${m} ${m === 1 ? 'minuto' : 'minutos'}.`; ir('fin'); }
  } else if (estado === 'menu' || (estado === 'ajustes' && volver === 'menu')) { camaraMenu(reloj); hombre.pose(reloj); }
  else if (estado === 'inventario') { dibujarLona(); return; } else if (congelado) return; // en pausa queda el último cuadro y la batería descansa
  w.dibujar(reloj, j && estado !== 'menu' && brazos.g.visible && j.sub && c.position.y < 0, estado === 'menu' || !j ? 400 : j.tiempo); congelado = estado === 'pausa' || estado === 'fin' || (estado === 'ajustes' && volver === 'pausa');
}
function dibujarLona() {
  if (congelado === 'lona') return; const { renderer: r, post } = w, viejo = {}; for (const k of ['uVol', 'uPart', 'uRefl', 'uSub']) { viejo[k] = U[k].value; U[k].value = 0; } U.uTime.value = reloj;
  r.shadowMap.needsUpdate = true; r.setRenderTarget(post.main); r.render(lona, camL); post.render(camL, null); r.setRenderTarget(null); for (const k in viejo) U[k].value = viejo[k];
}
function bucle(ahora) {
  requestAnimationFrame(bucle); const ms = Math.min(250, ahora - ultimo); ultimo = ahora; if (document.hidden) return;
  if (estado === 'jugando' || estado === 'menu') { acc += ms; if (++cnt >= 40) { const m = acc / cnt; acc = cnt = 0; if (!Q.has('dpr')) { const e = escala; if (m > 24) escala = Math.max(0.5, escala * 0.88); else if (m < 17.6) escala = Math.min(1, escala * 1.05); if (Math.abs(e - escala) > 0.01) medir(); } } }
  paso(ms / 1000);
}

/* ---------- Botones de menú ---------- */
$('continuar').onclick = () => empezar(guardado.leer('partida')); $('nueva').onclick = () => empezar(null); $('abrirAjustes').onclick = () => { volver = 'menu'; ir('ajustes'); };
$('bMochila').onclick = () => ir('inventario'); $('bPausa').onclick = () => ir('pausa'); $('cerrar').onclick = $('seguir').onclick = () => ir('jugando'); $('pausaAjustes').onclick = () => { volver = 'pausa'; ir('ajustes'); }; $('salir').onclick = $('finMenu').onclick = () => { if (j?.muerto) renacer(); guardar(); ir('menu'); };
function renacer() { const [x, z] = w.solido.deCabana(1.5, 7.4); j.cargar({ x, z, y: w.solido.suelo(x, z, 9), salud: 60, hambre: 50, sed: 50, energia: 100 }); Object.assign(j, { muerto: null, golpe: 0, gacho: false, subida: null, enPiso: true, sub: false, pitch: 0 }); agachado = false; }
$('revivir').onclick = () => { renacer(); ir('jugando'); };

/* ---------- Arranque ---------- */
const barra = (v, msg) => { $('cargaBar').style.transform = `scaleX(${v})`; if (msg) $('cargaMsg').textContent = msg; };
$('gl').addEventListener('webglcontextlost', (e) => { e.preventDefault(); document.body.dataset.estado = 'carga'; barra(1, 'El celular se quedó sin memoria gráfica. Volvé a abrir el juego y elegí rendimiento Fluido.'); });
mod = await cargarModelos((v) => barra(v * 0.15)); w = await crearMundo($('gl'), (v, m) => barra(0.15 + v * 0.8, m)); w.sombras(ajustes.sombras);
hombre = new Hombre(mod); w.scene.add(hombre.g, w.camera); brazos = new Brazos(mod, w.camera); brazos.g.visible = false; sembrar(); crearLona(); fauna = new Fauna(w, await cargarBichos(), { ataque() {}, suena() {}, sangre() {} });
{ const g = new THREE.BoxGeometry(0.045, 0.008, 0.018), m = new THREE.MeshLambertMaterial({ color: 0xc79a62 }); m.onBeforeCompile = (s) => { Object.assign(s.uniforms, U); }; ast = new THREE.InstancedMesh(g, m, 40); ast.frustumCulled = false; ast.count = 0; ast.visible = false; w.scene.add(ast); }
estado = 'menu'; medir(); camaraMenu(0); hombre.pose(0); hombre.g.updateMatrixWorld(true); await w.preparar(w.camera.position); w.dibujar(0, false); w.capturarAgua(); w.dibujar(0, false); barra(1); ir('menu');
Object.assign(window, { AZ: { get fauna() { return fauna; }, get j() { return j; }, get inv() { return inv; }, get cosas() { return cosas; }, get estado() { return estado; }, w, ent, paso, ir, empezar, brazos, hombre, VISTA, golpear, lona, U, THREE, mod } });
if (!Q.has('manual')) { ultimo = performance.now(); requestAnimationFrame(bucle); }
