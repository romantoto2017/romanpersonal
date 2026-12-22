// Arranque, bucle, cámara y control de los 11 pasos.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { T, U, GLOB, FOG, clamp, lerp, vec } from './core.js';
import { setRenderer, bakeTextures, TX } from './bake.js';
import { bakeLeaves } from './leaves.js';
import { SHADOW_SPAN, SHADOW_DEPTH } from './materials.js';
import { buildTerrain, height } from './terrain.js';
import { buildPlants } from './plants.js';
import { buildWood } from './wood.js';
import { buildWater, buildFalls, buildParticles, mirrorCamera } from './water.js';
import { Post } from './post.js';

const STEPS = [
  [null, 'Maqueta', 'Volúmenes simples: sin texturas, sin sombras, hojas de cartulina.'],
  ['uDisp', 'Displacement mapping', 'El relieve mueve la geometría y agrieta la roca del acantilado.'],
  ['uFrac', 'Árboles fractales', 'Ramas que se dividen en ramas más chicas.'],
  ['uAlpha', 'Alpha masking', 'Hojas, helechos y lianas recortados de tarjetas planas.'],
  ['uTex', 'Texturas procedurales', 'Veta, corteza y musgo: todo sale del código, sin imágenes.'],
  ['uShadow', 'Sombras suaves (PCSS)', 'La baranda ahora le da sombra al piso.'],
  ['uAO', 'Oclusión ambiental (GTAO)', 'Un poco más oscuro donde las cosas se tocan.'],
  ['uRefl', 'Reflejo planar', 'La escena dibujada otra vez, al revés, sobre el agua.'],
  ['uFlow', 'Flow map', 'Las ondas y la espuma siguen la corriente.'],
  ['uPart', 'Partículas', 'Bruma y rocío al pie de las cascadas.'],
  ['uVol', 'Luz volumétrica', 'El sol se engancha en la humedad del aire.'],
  ['uGlow', 'Emisivos y bloom', 'Los faroles brillan de verdad.'],
];
const VIEWS = {
  General: [[-3.6, 5.6, 31.5], [1.6, 6.3, -12]], Cascadas: [[3.4, 2.6, -5.5], [1.4, 8.2, -30]],
  Cabaña: [[-2.6, 3.4, 11.5], [-9.6, 3.3, 0.6]], Puente: [[15.6, 3.3, 17.5], [5.2, 1.7, 5.5]],
};
const $ = (id) => document.getElementById(id), Q = new URLSearchParams(location.search), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

const canvas = $('gl');
let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false, depth: false }); } catch {
  $('loadMsg').textContent = 'Este navegador no pudo abrir WebGL2. Probá con otro navegador o activá la aceleración por hardware.'; throw new Error('sin WebGL2');
}
canvas.addEventListener('webglcontextlost', () => document.body.insertAdjacentHTML('beforeend', '<div id="load"><strong>Se agotó la memoria gráfica</strong><span>Recargá la página. Si vuelve a pasar, elegí una calidad más baja.</span></div>'));
setRenderer(renderer);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.BasicShadowMap; renderer.shadowMap.autoUpdate = false; renderer.info.autoReset = false;
canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); $('load').classList.remove('off'); $('loadMsg').textContent = 'La GPU se quedó sin memoria. Recargá la página y elegí una calidad más baja.'; });

const scene = new THREE.Scene(); scene.fog = new THREE.Fog(0xffffff, 1, 2);
const camera = new THREE.PerspectiveCamera(42, 1, 0.25, 420), mirror = new THREE.PerspectiveCamera(); camera.layers.enable(1); camera.layers.enable(2);
const post = new Post(renderer);

/* ---------- Cielo y luces ---------- */
const skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { ...U, uEnv: { value: 0 } },
  vertexShader: GLOB + 'varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.);gl_Position=p.xyww;}',
  fragmentShader: GLOB + 'varying vec3 vD;uniform float uEnv;' + FOG + `
    float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
    void main(){vec3 d=normalize(vD);float y=max(d.y,0.);vec2 q=d.xz/(y+.22)*1.3;float c=n(q)*.5+n(q*2.1+3.)*.27+n(q*4.3+7.)*.15+n(q*9.)*.08;
      vec3 k=mix(hazeCol(d)*1.12,vec3(.30,.44,.60),smoothstep(.05,.75,y)*.75);k=mix(k,vec3(.92,.94,.94),smoothstep(.42,.78,c)*.62*smoothstep(.02,.35,y));
      float s=max(dot(d,uSunDir),0.);k+=uSunCol*(pow(s,900.)*30.*(1.-uEnv)+pow(s,14.)*.55);
      if(uEnv>.5){k=mix(vec3(.052,.070,.028),k,smoothstep(-.12,.16,d.y));k*=mix(.30,1.,smoothstep(.02,.55,d.y));}
      gl_FragColor=vec4(k,1.);}` });
const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), skyMat); dome.frustumCulled = false; dome.renderOrder = -10;
{ const pm = new THREE.PMREMGenerator(renderer), s = new THREE.Scene(), d = new THREE.Mesh(new THREE.SphereGeometry(10, 48, 24), skyMat); s.add(d); skyMat.uniforms.uEnv.value = 1; scene.environment = pm.fromScene(s, 0.02).texture; skyMat.uniforms.uEnv.value = 0; pm.dispose(); }
scene.environmentIntensity = 1.05; scene.add(dome);

const sun = new THREE.DirectionalLight(U.uSunCol.value, 7.2), tgt = vec(0, 5, -8); sun.target.position.copy(tgt); sun.position.copy(tgt).addScaledVector(U.uSunDir.value, SHADOW_DEPTH / 2);
sun.castShadow = true; Object.assign(sun.shadow.camera, { left: -SHADOW_SPAN / 2, right: SHADOW_SPAN / 2, top: SHADOW_SPAN / 2, bottom: -SHADOW_SPAN / 2, near: 0.5, far: SHADOW_DEPTH }); sun.shadow.mapSize.set(T.shadow, T.shadow); sun.shadow.bias = -0.0003; sun.shadow.normalBias = 0.045;
scene.add(sun, sun.target);

/* ---------- Construcción ---------- */
let water, parts, lamps = [], bulbs = [], built = 0;
const msgs = ['Horneando roca, corteza y madera', 'Tallando el acantilado', 'Dibujando las hojas', 'Haciendo crecer los árboles', 'Sembrando la maleza', 'Armando la cabaña y el puente', 'Abriendo las cascadas', 'Compilando shaders'];
const say = (i) => { $('loadMsg').textContent = msgs[i]; };
const TOTAL = 24, tick = () => { built++; $('loadBar').style.transform = `scaleX(${Math.min(0.96, built / TOTAL)})`; return new Promise((r) => { let done = false; const f = () => { if (!done) { done = true; r(); } }; requestAnimationFrame(f); setTimeout(f, 60); }); };

async function build() {
  say(0); await tick(); await bakeTextures(tick);
  say(2); await tick(); await bakeLeaves(tick);
  say(1); await tick(); const { flow } = await buildTerrain(scene, tick);
  say(3); await tick(); await buildPlants(scene, tick);
  say(5); await tick(); ({ lamps } = await buildWood(scene));
  say(6); await tick(); const bases = buildFalls(scene); water = buildWater(scene, flow); parts = buildParticles(bases);
  bases.forEach((b, i) => post.vol.uniforms.uFall.value[i].set(b.x, b.z, b.w, b.k));
  const L = [[lamps[0], 5.5, 9], [lamps[1], 5.5, 9], [lamps[2], 5.5, 9]];
  bulbs = L.map(([p, k, d]) => { const l = new THREE.PointLight(0xff9a45, 0, d, 1.9); l.position.copy(p).y -= 0.08; l.userData.k = k; scene.add(l); return l; });
  say(7); await tick();
}

/* ---------- Pasos ---------- */
const goal = {}; let step = 11, dirty = true, playing = false, timer = 0;
STEPS.forEach(([k]) => { if (k) goal[k] = 1; });
const RATE = { uDisp: 0.9, uFrac: 0.8, uAlpha: 1.3, uPart: 0.8, uVol: 0.8, uGlow: 1.1 }, SHADOWY = new Set(['uDisp', 'uFrac', 'uAlpha']);
const groups = { frac: [], blob: [] };
function settle(dt) {
  for (const k in goal) { const v = U[k].value, g = goal[k]; if (v === g) continue; const s = calm ? 1 : dt * (RATE[k] || 1.4); U[k].value = Math.abs(g - v) <= s ? g : v + Math.sign(g - v) * s; if (SHADOWY.has(k)) dirty = true; }
  const f = U.uFrac.value; for (const m of groups.frac) m.visible = f > 0; for (const m of groups.blob) m.visible = f < 1;
  for (const l of bulbs) l.intensity = l.userData.k * U.uGlow.value;
}
function goTo(n, instant = false) {
  step = clamp(n, 0, 11); STEPS.forEach(([k], i) => { if (k) goal[k] = i <= step ? 1 : 0; }); if (instant) for (const k in goal) { U[k].value = goal[k]; dirty = true; } ui();
}

/* ---------- Cámara ---------- */
const ctl = new OrbitControls(camera, canvas); ctl.enableDamping = true; ctl.dampingFactor = 0.06; ctl.minDistance = 3; ctl.maxDistance = 46; ctl.maxPolarAngle = 1.66; ctl.minPolarAngle = 0.55; ctl.minAzimuthAngle = -1.25; ctl.maxAzimuthAngle = 1.25; ctl.rotateSpeed = 0.45; ctl.zoomSpeed = 0.6; ctl.panSpeed = 0.5;
let fly = null, view = 'General', idle = 0; const drift = vec();
function framing(name) { const [p, t] = VIEWS[name], P = vec(...p), G = vec(...t), a = camera.aspect; if (a < 1) { const k = clamp((1 - a) / 0.55); if (name === 'General') { P.set(lerp(p[0], -3.4, k), lerp(p[1], 6.6, k), lerp(p[2], 38.5, k)); G.set(lerp(t[0], -2.6, k), lerp(t[1], 4.6, k), t[2]); } else P.sub(G).multiplyScalar(1 + 0.35 * k).add(G); } return [P, G]; }
function setView(name, instant = false) { view = name; const [P, G] = framing(name); if (instant || calm) { camera.position.copy(P); ctl.target.copy(G); ctl.update(); fly = null; } else fly = { t: 0, p0: camera.position.clone(), g0: ctl.target.clone(), P, G }; ui(); }
ctl.addEventListener('start', () => { fly = null; idle = -4; view = null; ui(); });
function moveCam(dt) {
  camera.position.sub(drift); drift.set(0, 0, 0);
  if (fly) { fly.t = Math.min(1, fly.t + dt / 2.2); const e = 1 - Math.pow(1 - fly.t, 4); camera.position.lerpVectors(fly.p0, fly.P, e); ctl.target.lerpVectors(fly.g0, fly.G, e); if (fly.t === 1) fly = null; }
  ctl.target.x = clamp(ctl.target.x, -20, 22); ctl.target.y = clamp(ctl.target.y, 0.6, 16); ctl.target.z = clamp(ctl.target.z, -32, 16); ctl.update();
  const p = camera.position; p.x = clamp(p.x, -23, 23); p.z = Math.min(p.z, 40); p.y = Math.max(p.y, Math.max(height(p.x, p.z), 0) + 0.55);
  idle += dt; if (!calm && idle > 0) { const t = idle, a = Math.min(1, idle / 6); drift.set(Math.sin(t * 0.11) * 0.75 * a, Math.sin(t * 0.083) * 0.22 * a, Math.sin(t * 0.07) * 0.3 * a); if (view !== 'General') drift.multiplyScalar(0.4); p.add(drift); }
  camera.lookAt(ctl.target); camera.updateMatrixWorld();
}

/* ---------- Tamaño y resolución adaptable ---------- */
let scale = 1; const forced = Q.get('dpr');
function resize() {
  const w = innerWidth, h = innerHeight, d = forced ? +forced : Math.min(devicePixelRatio || 1, T.dpr) * scale;
  renderer.setPixelRatio(1); renderer.setSize(Math.max(2, Math.round(w * d)), Math.max(2, Math.round(h * d)), false);
  camera.aspect = w / h; camera.fov = camera.aspect >= 1.2 ? 42 : lerp(63, 42, clamp((camera.aspect - 0.45) / 0.75)); camera.updateProjectionMatrix();
  post.size(Math.round(w * d), Math.round(h * d)); if (water) water.refl.setSize(Math.max(2, Math.round(w * d * T.refl)), Math.max(2, Math.round(h * d * T.refl)));
}
addEventListener('resize', () => { resize(); if (view) setView(view, true); });

/* ---------- Bucle ---------- */
const stat = { tris: 0, calls: 0, ms: 0 };
function frame(time, dt) {
  U.uTime.value = time; settle(dt); moveCam(dt); renderer.info.reset();
  if (dirty) { renderer.shadowMap.needsUpdate = true; dirty = false; }
  if (!U.uShMap.value) { renderer.setRenderTarget(post.main); renderer.render(scene, camera); U.uShMap.value = sun.shadow.map.depthTexture; }
  U.uShMat.value.copy(sun.shadow.matrix);
  if (U.uRefl.value > 0.002 && camera.position.y > 0.05) {
    mirrorCamera(camera, mirror, water.mat.uniforms.uTM.value); renderer.setRenderTarget(water.refl); renderer.render(scene, mirror);
  }
  renderer.setRenderTarget(post.main); renderer.render(scene, camera); stat.tris = renderer.info.render.triangles; stat.calls = renderer.info.render.calls;
  post.render(camera, parts); renderer.setRenderTarget(null);
}
let last = 0, acc = 0, cnt = 0, t0 = 0;
function loop(now) {
  requestAnimationFrame(loop); const ms = Math.min(200, now - last); last = now; if (document.hidden) return;
  acc += ms; cnt++;
  if (cnt >= 45) { stat.ms = acc / cnt; acc = cnt = 0; if (!forced) { const s = scale; if (stat.ms > 23) scale = Math.max(0.5, scale * 0.86); else if (stat.ms < 12.5) scale = Math.min(1, scale * 1.07); if (Math.abs(s - scale) > 0.01) resize(); } if (!$('panel').hidden) stats(); }
  if (playing && (timer += ms / 1000) > (step === 0 ? 2.6 : 3.4)) { timer = 0; if (step >= 11) { playing = false; ui(); } else goTo(step + 1); }
  frame((now - t0) / 1000, ms / 1000);
}

/* ---------- Interfaz ---------- */
const dots = $('dots'), list = $('list');
STEPS.slice(1).forEach(([k, name], i) => {
  const b = document.createElement('button'); b.setAttribute('aria-label', `Paso ${i + 1}: ${name}`); b.onclick = () => { stop(); goTo(i + 1); }; dots.append(b);
  const li = document.createElement('li'), l = document.createElement('label'), s = document.createElement('span'), c = document.createElement('input'); s.textContent = `${i + 1}. ${name}`; c.type = 'checkbox'; c.id = 't-' + k; c.setAttribute('role', 'switch'); c.onchange = () => { stop(); goal[k] = c.checked ? 1 : 0; ui(); }; l.append(s, c); li.append(l); list.append(li);
});
for (const n in VIEWS) { const b = document.createElement('button'); b.textContent = n; b.onclick = () => { idle = 0; setView(n); }; $('views').append(b); }
for (const [n, k] of [['Baja', 'baja'], ['Media', 'media'], ['Alta', 'alta']]) { const b = document.createElement('button'); b.textContent = n; b.setAttribute('aria-pressed', k === T.name); b.onclick = () => { if (k === T.name) return; try { localStorage.setItem('selva-calidad', k); } catch { /* sin almacenamiento */ } location.reload(); }; $('qual').append(b); }
const stop = () => { playing = false; };
function ui() {
  const on = STEPS.map(([k]) => (k ? goal[k] === 1 : true)), seq = STEPS.every((_, i) => i === 0 || on[i] === (i <= step)), n = on.filter(Boolean).length - 1, [, name, desc] = STEPS[step];
  $('count').textContent = seq ? `Paso ${step} / 11` : `${n} de 11`; $('name').textContent = seq ? name : 'Combinación propia'; $('desc').textContent = seq ? desc : 'Prendé y apagá técnicas para comparar qué aporta cada una.';
  [...dots.children].forEach((b, i) => b.classList.toggle('on', on[i + 1])); STEPS.forEach(([k]) => { if (k) $('t-' + k).checked = goal[k] === 1; });
  $('prev').disabled = step === 0; $('next').disabled = step === 11 && seq; $('playTxt').textContent = playing ? 'Pausar' : step === 11 || step === 0 ? 'Desde cero' : 'Seguir'; $('playIcon').setAttribute('d', playing ? 'M8 5h3v14H8zM14 5h3v14h-3z' : 'M8 5l11 7-11 7z');
  [...$('views').children].forEach((b) => b.setAttribute('aria-pressed', b.textContent === view));
}
function stats() { $('stats').textContent = !stat.ms ? 'Midiendo.' : `${Math.round(1000 / Math.max(stat.ms, 1))} cuadros por segundo, ${(stat.tris / 1e6).toFixed(1)} millones de triángulos, resolución al ${Math.round(scale * 100)} %.`; }
$('prev').onclick = () => { stop(); goTo(step - 1); }; $('next').onclick = () => { stop(); goTo(step + 1); };
const toggle = () => { playing = !playing; timer = 0; if (playing && step === 11) goTo(0); ui(); }; $('play').onclick = toggle;
$('more').onclick = () => { const p = $('panel'); p.hidden = !p.hidden; $('more').setAttribute('aria-expanded', !p.hidden); if (!p.hidden) stats(); };
addEventListener('keydown', (e) => {
  if (e.target.closest?.('input')) return; if (e.key === 'ArrowRight') { stop(); goTo(step + 1); } else if (e.key === 'ArrowLeft') { stop(); goTo(step - 1); } else if (e.key === ' ' && e.target.tagName !== 'BUTTON') { e.preventDefault(); toggle(); } else if (e.key === 'h' || e.key === 'H') { $('hud').hidden = !$('hud').hidden; $('panel').hidden = true; } else if (e.key === 'Escape') $('panel').hidden = true;
});

build().then(() => {
  scene.traverse((o) => { if (o.userData.tag) groups[o.userData.tag].push(o); });
  resize(); setView('General', true); goTo(11, true); frame(0, 0); $('loadBar').style.transform = 'scaleX(1)';
  $('hud').hidden = false; $('load').classList.add('off'); setTimeout(() => $('load').remove(), 1000);
  window.selva = { THREE, TX, goTo, setView, frame, camera, ctl, scene, stat, U, renderer, sun, post, VIEWS, goal, mark() { dirty = true; } };
  if (!Q.has('manual')) { t0 = last = performance.now(); requestAnimationFrame(loop); }
}).catch((e) => { $('loadMsg').textContent = 'No se pudo armar la escena: ' + e.message; throw e; });
