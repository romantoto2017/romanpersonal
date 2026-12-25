import { Engine, V3, clamp, MOBILE } from './engine.js';
import { GROUPS, STOPS, FILM, ALIAS } from './places.js';
const $ = i => document.getElementById(i), cv = $('c'), calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const ease = t => t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
const PL = GROUPS.flatMap(g => g[1]);
let E; try { E = new Engine(cv); } catch (e) { $('load').innerHTML = '<p>Este navegador no tiene WebGL activo, que el recorrido necesita para mostrar el espacio en 3D.</p>'; throw e; }
const S = { scene: null, cam: null, base: 60, zoom: 1, zoomT: 1, vy: 0, vp: 0, home: new V3(), off: new V3(), px: 0, py: 0, fly: null, film: false, fi: 0, t0: 0, busy: 0, dirty: 2 };
const label = (sc, id) => ALIAS[id] || (PL.find(p => p[1] === sc && p[2] === id) || PL.find(p => p[1] === sc))[0];
const stopsOf = sc => STOPS[sc] || [PL.find(p => p[1] === sc)[2]];

function size() { const w = innerWidth, h = innerHeight; E.resize(w, h, Math.min(devicePixelRatio || 1, MOBILE ? 1.25 : 1.6)); if (S.cam) S.base = fovFor(S.cam); S.dirty = 3; }
function fovFor(c) { const a = innerWidth / innerHeight, k = Math.min(c.tv, c.th / a), full = Math.min(c.tv, k * (c.th < c.tv * .95 && a > 1 ? 1.4 : 1)); return 2 * Math.atan(full * .97) * 180 / Math.PI; }
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

// mantiene la mirada dentro de lo que alguna foto cercana realmente vio
function limit(yaw, pitch) {
  const d = E.dir(yaw, pitch), vv = E.vfov * Math.PI / 360, vh = Math.atan(Math.tan(vv) * E.cam.aspect); let best = null;
  for (const c of S.scene.cams) {
    if (c.grp !== S.cam.grp || c !== S.cam && c.src.distanceTo(S.home) > .08) continue;
    const R = c.R, x = R[0] * d.x + R[3] * d.y + R[6] * d.z, y = R[1] * d.x + R[4] * d.y + R[7] * d.z, z = R[2] * d.x + R[5] * d.y + R[8] * d.z;
    const ax = Math.atan2(x, z), ay = Math.atan2(y, Math.max(.05, Math.hypot(x, z))), hx = Math.atan(c.th), hy = Math.atan(c.tv);
    const lx = Math.max(.03, hx - Math.min(vh * .96, hx)), ly = Math.max(.03, hy - Math.min(vv * .96, hy));
    const bx = clamp(ax, -lx, lx), by = clamp(ay, -ly, ly), e = Math.hypot(ax - bx, ay - by);
    if (!best || e < best.e) best = { e, bx, by, R };
  }
  if (!best || best.e < 1e-4) return [yaw, pitch];
  const { R, bx, by } = best, q = [Math.sin(bx) * Math.cos(by), Math.sin(by), Math.cos(bx) * Math.cos(by)];
  const w = [0, 3, 6].map(i => R[i] * q[0] + R[i + 1] * q[1] + R[i + 2] * q[2]);
  return [yaw + wrap(Math.atan2(-w[0], -w[2]) - yaw), Math.asin(clamp(w[1], -1, 1))];
}
function mark() {
  const sc = S.scene.name, st = stopsOf(sc), i = st.indexOf(S.cam.id), name = label(sc, S.cam.id);
  if ($('name').textContent !== name) $('name').textContent = name;
  $('count').textContent = st.length > 1 ? `Vista ${i + 1} de ${st.length}` : ''; $('steps').hidden = st.length < 2;
  let on = null; document.querySelectorAll('#rail button').forEach(b => { const y = b.dataset.s === sc && (b.dataset.c === S.cam.id || (b.dataset.n === name)); b.setAttribute('aria-current', y); if (y) on = b; });
  if (on) { const r = $('rail'); r.scrollTo({ left: on.offsetLeft - r.clientWidth / 2 + on.offsetWidth / 2, behavior: calm ? 'auto' : 'smooth' }); }
  pins();
}
function land(c) { S.cam = c; E.grp = c.grp; S.home.copy(c.src); S.zoomT = S.film && !calm ? .92 : 1; S.vy = S.vp = 0; mark(); }
let req = 0;
async function go(sc, id, o = {}) {
  const me = ++req, slow = setTimeout(() => $('wait').hidden = S.film, 250);
  let L; try { L = await E.load(sc); } catch (e) { $('msg').textContent = 'No se pudo cargar esta parte. Tocá de nuevo para reintentar.'; $('msg').hidden = false; return; } finally { clearTimeout(slow); if (me === req) $('wait').hidden = true; }
  if (me !== req) return; $('msg').hidden = true;
  const c = L.cams.find(k => k.id === id) || L.cams[0], same = S.scene === L && S.cam.grp === c.grp, now = performance.now();
  if (same && c === S.cam && !S.fly) { S.zoomT = 1; return; }
  const ang = same ? E.dir().angleTo(E.dir(c.yaw, c.pitch)) : 9, dist = same ? E.pos.distanceTo(c.src) : 9;
  if (same && ang < (dist < .3 ? 1.5 : .85) && !calm) {
    S.fly = { a: E.pos.clone(), b: c.src, y0: E.yaw, y1: E.yaw + wrap(c.yaw - E.yaw), p0: E.pitch, p1: c.pitch, f0: E.vfov, f1: fovFor(c), t: now, d: 700 + 600 * Math.min(1.4, dist + ang * .5), foc: [S.cam.id, c.id] };
    S.base = S.fly.f1; S.zoom = 1; land(c);
  } else {
    if (S.scene) E.snapshot(); S.fly = null; S.fade = { t: now, d: S.film ? 1300 : 750 }; if (!S.scene) E.t = 1;
    S.scene = L; S.base = fovFor(c); E.yaw = c.yaw; E.pitch = c.pitch; E.pos.copy(c.src); S.zoom = calm ? 1 : S.film ? 1 : 1.03; S.off.set(0, 0, 0); land(c);
  }
  S.t0 = now; S.dirty = 3;
  if (!o.film) preload(sc);
}
function preload(sc) { const n = PL.findIndex(p => p[1] === sc); for (let i = n + 1; i < PL.length; i++) if (PL[i][1] !== sc) { E.load(PL[i][1]).catch(() => {}); break; } trim(sc); }
// libera memoria de video de escenas viejas
const used = [];
function trim(sc) {
  const i = used.indexOf(sc); if (i >= 0) used.splice(i, 1); used.push(sc); const max = MOBILE ? 3 : 8;
  while (used.length > max) { const k = used.shift(), p = E.cache.get(k); E.cache.delete(k); p && p.then(s => { if (s === S.scene) return; for (const c of s.cams) { c.map.dispose(); for (const m of [c.solid, c.torn]) m.geometry.dispose(); c.mD.dispose(); c.mS.dispose(); c.torn.material.dispose(); } }).catch(() => {}); }
}
function step(k) { stopFilm(); const st = stopsOf(S.scene.name), i = st.indexOf(S.cam.id); go(S.scene.name, st[(i + k + st.length) % st.length]); }

/* modo cine */
function film(i) { S.film = true; S.fi = i % FILM.length; document.body.classList.add('film'); ui(); const f = FILM[S.fi]; go(f[0], f[1], { film: 1 }).then(() => { const n = FILM[(S.fi + 1) % FILM.length]; E.load(n[0]).catch(() => {}); trim(f[0]); }); }
function stopFilm() { if (!S.film) return; S.film = false; document.body.classList.remove('film'); S.vy = S.vp = 0; ui(); }
function ui() { $('play').textContent = S.film ? 'Pausar' : 'Recorrido automático'; $('play').setAttribute('aria-pressed', S.film); }

function frame(now) {
  requestAnimationFrame(frame); if (!S.scene || document.hidden) return;
  const dt = Math.min(.05, (now - (S.last || now)) / 1000); S.last = now; let live = false;
  if (S.fade) { const k = (now - S.fade.t) / S.fade.d; E.t = Math.min(1, k); live = true; if (k >= 1) S.fade = null; }
  let foc = { [S.cam.id]: 1 };
  if (S.fly) {
    const f = S.fly, k = Math.min(1, (now - f.t) / f.d), e = ease(k); live = true;
    E.pos.lerpVectors(f.a, f.b, e); E.yaw = f.y0 + (f.y1 - f.y0) * e; E.pitch = f.p0 + (f.p1 - f.p0) * e; E.vfov = f.f0 + (f.f1 - f.f0) * e;
    foc = { [f.foc[0]]: clamp(1 - k * 5, 0, 1), [f.foc[1]]: clamp(k * 5 - 4, 0, 1) }; if (k >= 1) { S.fly = null; S.t0 = now; S.off.set(0, 0, 0); }
  } else {
    const z = 1 - Math.exp(-dt * 7); if (Math.abs(S.zoomT - S.zoom) > 1e-4) { S.zoom += (S.zoomT - S.zoom) * (S.film ? 1 - Math.exp(-dt * .5) : z); live = true; }
    E.vfov = S.base * S.zoom;
    let tx = 0, ty = 0, tz = 0;
    if (S.film) {
      const T = 6200, k = clamp((now - S.t0) / T, 0, 1.2), s = S.fi % 2 ? -1 : 1, m = calm ? 0 : 1, u = k - .5;
      tx = s * .05 * u * m; tz = .06 * (k * .8 - .1) * m; const w = s * -.05 * u * m; const l = limit(S.cam.yaw + w, S.cam.pitch); E.yaw = l[0]; E.pitch = l[1]; live = true;
      if (k >= 1 && !S.fade) film(S.fi + 1);
    } else {
      if (!drag && (Math.abs(S.vy) + Math.abs(S.vp) > 1e-4)) { E.yaw += S.vy * dt; E.pitch += S.vp * dt; const q = Math.exp(-dt * 4.5); S.vy *= q; S.vp *= q; live = true; }
      if (keys.l || keys.r) { E.yaw += ((keys.l || 0) - (keys.r || 0)) * dt * .9; live = true; }
      const l = limit(E.yaw, E.pitch), dy = l[0] - E.yaw, dp = l[1] - E.pitch, g = drag ? .35 : 1 - Math.exp(-dt * 10);
      if (Math.abs(dy) + Math.abs(dp) > 1e-4) { E.yaw += dy * g; E.pitch += dp * g; live = true; }
      if (!MOBILE && !calm) { tx = S.px * .012; ty = -S.py * .008; }
    }
    const cy = Math.cos(E.yaw), sy = Math.sin(E.yaw), wx = cy * tx - sy * tz, wz = -sy * tx - cy * tz, r = S.film ? 1 : 1 - Math.exp(-dt * 6);
    const ox = (wx - S.off.x) * r, oy = (ty - S.off.y) * r, oz = (wz - S.off.z) * r; if (Math.abs(ox) + Math.abs(oy) + Math.abs(oz) > 2e-5) live = true;
    S.off.x += ox; S.off.y += oy; S.off.z += oz; E.pos.copy(S.home).add(S.off);
  }
  const c = S.film ? 1 : 0; if (Math.abs(E.cine - c) > .01) { E.cine += (c - E.cine) * .06; live = true; }
  if (live) S.dirty = 2; if (S.dirty <= 0) return; S.dirty--;
  E.focus = foc; E.render(S.scene); place();
}

/* marcas en el piso para ir a otros puntos */
let P = [];
function pins() {
  $('pins').textContent = ''; P = []; const seen = [S.home];
  for (const id of stopsOf(S.scene.name)) { const c = S.scene.cams.find(k => k.id === id); if (!c || c === S.cam || c.grp !== S.cam.grp || seen.some(q => q.distanceTo(c.src) < .3)) continue; seen.push(c.src);
    const b = document.createElement('button'), n = label(S.scene.name, id); b.setAttribute('aria-label', 'Ir a este punto: ' + n); b.onclick = () => { stopFilm(); go(S.scene.name, id); }; $('pins').append(b); P.push({ b, p: new V3(c.src.x, S.cam.floor, c.src.z) }); }
}
const tmp = new V3();
function place() { for (const { b, p } of P) { tmp.copy(p).project(E.cam); const h = p.distanceTo(E.pos), ok = tmp.z < 1 && Math.abs(tmp.x) < .92 && tmp.y > -.62 && tmp.y < .7 && !S.fly && !S.film && h > .3; b.style.visibility = ok ? 'visible' : 'hidden'; if (ok) b.style.transform = `translate(${((tmp.x + 1) / 2 * innerWidth).toFixed(1)}px,${((1 - tmp.y) / 2 * innerHeight).toFixed(1)}px)`; } }

/* gestos */
const keys = {}, ptr = new Map(); let drag = null, pinch = 0;
cv.addEventListener('pointerdown', e => { if (e.button) return; cv.setPointerCapture(e.pointerId); ptr.set(e.pointerId, [e.clientX, e.clientY]); stopFilm(); $('hint').classList.add('gone');
  if (ptr.size === 1) { drag = { x: e.clientX, y: e.clientY, m: 0, t: performance.now(), skip: e.pointerType === 'touch' && document.body.classList.contains('idle') }; S.vy = S.vp = 0; } else { pinch = gap(); drag = null; } });
const gap = () => { const [a, b] = [...ptr.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]); };
const zoomTo = z => { S.zoomT = clamp(z, .28, 1.08); if (S.zoomT > .97 && z < 1.08) S.zoomT = Math.min(z, 1.08); S.dirty = 2; };
cv.addEventListener('pointermove', e => {
  if (!ptr.has(e.pointerId)) { S.px = e.clientX / innerWidth * 2 - 1; S.py = e.clientY / innerHeight * 2 - 1; S.dirty = Math.max(S.dirty, 1); return; }
  ptr.set(e.pointerId, [e.clientX, e.clientY]);
  if (ptr.size === 2) { const g = gap(); zoomTo(S.zoomT * pinch / g); pinch = g; return; }
  if (!drag || S.fly) return; const k = E.vfov * Math.PI / 180 / innerHeight, dx = e.clientX - drag.x, dy = e.clientY - drag.y, n = performance.now(), dt = Math.max(8, n - drag.t) / 1000;
  drag.x = e.clientX; drag.y = e.clientY; drag.t = n; drag.m += Math.abs(dx) + Math.abs(dy); if (drag.m < 5) return;
  E.yaw += dx * k; E.pitch = clamp(E.pitch + dy * k, -1.4, 1.4); S.vy = S.vy * .6 + dx * k / dt * .4; S.vp = S.vp * .6 + dy * k / dt * .4; S.dirty = 2;
});
const up = e => { if (!ptr.delete(e.pointerId)) return; if (drag && drag.m < 6 && e.type === 'pointerup' && !S.fly) drag.skip || tap(e.clientX / innerWidth, e.clientY / innerHeight); else if (drag && performance.now() - drag.t > 90) S.vy = S.vp = 0; drag = null; S.dirty = 2; };
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
cv.addEventListener('wheel', e => { e.preventDefault(); stopFilm(); zoomTo(S.zoomT * Math.exp(clamp(e.deltaY, -120, 120) * .0016)); }, { passive: false });
// tocar un lugar: va al punto que lo vio mas de cerca; si ya estas en el mejor, acerca la imagen
function tap(x, y) {
  const h = E.pick(x, y); if (!h) return; const cur = h.p.distanceTo(S.home); let best = null, bd = cur * .8;
  for (const id of stopsOf(S.scene.name)) { const c = S.scene.cams.find(k => k.id === id); if (!c || c === S.cam || c.grp !== S.cam.grp) continue; const q = h.p.clone().sub(c.src), z = q.dot(c.f), R = c.R; if (z < .05) continue;
    const u = Math.abs((R[0] * q.x + R[3] * q.y + R[6] * q.z) / z) / c.th, v = Math.abs((R[1] * q.x + R[4] * q.y + R[7] * q.z) / z) / c.tv; if (u > .8 || v > .8) continue; if (z < bd) { bd = z; best = c; } }
  if (best) return go(S.scene.name, best.id);
  if (S.zoomT < .6) { S.zoomT = 1; S.dirty = 2; return; }
  const d = h.p.clone().sub(E.pos).normalize(), y1 = Math.atan2(-d.x, -d.z), p1 = Math.asin(d.y);
  S.zoomT = .52; S.vy = wrap(y1 - E.yaw) * 4.5; S.vp = (p1 - E.pitch) * 4.5; S.dirty = 2;
}
addEventListener('keydown', e => { if (e.target.closest?.('#rail') && /Arrow/.test(e.key)) return; const k = e.key;
  if (k === 'ArrowLeft') { stopFilm(); keys.l = 1; } else if (k === 'ArrowRight') { stopFilm(); keys.r = 1; } else if (k === 'ArrowUp') step(1); else if (k === 'ArrowDown') step(-1); else if (k === '+') zoomTo(S.zoomT * .8); else if (k === '-') zoomTo(S.zoomT * 1.25); else return; e.preventDefault(); S.dirty = 2; });
addEventListener('keyup', e => { if (e.key === 'ArrowLeft') keys.l = 0; if (e.key === 'ArrowRight') keys.r = 0; }); addEventListener('blur', () => { keys.l = keys.r = 0; });

$('rail').innerHTML = GROUPS.map(g => `<section><h2>${g[0]}</h2><div>${g[1].map(p => `<button data-s="${p[1]}" data-c="${p[2]}" data-n="${p[0]}"><i style="--n:${PL.indexOf(p)}"></i><span>${p[0]}</span></button>`).join('')}</div></section>`).join('');
$('rail').onclick = e => { const b = e.target.closest('button'); if (b) { stopFilm(); $('hint').classList.add('gone'); go(b.dataset.s, b.dataset.c); } };
$('prev').onclick = () => step(-1); $('next').onclick = () => step(1);
$('play').onclick = () => { if (S.film) stopFilm(); else { const i = FILM.findIndex(f => f[0] === S.scene?.name && f[1] === S.cam?.id); film(i < 0 ? Math.max(0, FILM.findIndex(f => f[0] === S.scene?.name)) : i); S.t0 = performance.now(); } };
const fs = document.documentElement.requestFullscreen; $('full').hidden = !fs; $('full').onclick = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {});
let idle; const wake = () => { document.body.classList.remove('idle'); clearTimeout(idle); idle = setTimeout(() => document.body.classList.add('idle'), S.film ? 3000 : 5000); };
for (const t of ['pointermove', 'pointerdown', 'keydown', 'focusin']) addEventListener(t, wake, { passive: true }); wake();
addEventListener('resize', size); size(); requestAnimationFrame(frame);
window.tour = { E, S, go, film, stopFilm };

const h = location.hash.slice(1), at = PL.find(p => p[1] === h);
E.load(at ? h : FILM[0][0], k => $('bar').style.transform = `scaleX(${k})`).then(async () => { if (at) await go(at[1], at[2]); else film(0); $('load').classList.add('gone'); setTimeout(() => $('load').remove(), 900); setTimeout(() => $('hint').classList.add('gone'), 9000); })
  .catch(() => { $('load').innerHTML = '<p>No se pudieron cargar las fotos. Recargá la página para intentar de nuevo.</p>'; });
