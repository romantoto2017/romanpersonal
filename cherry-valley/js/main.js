import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { U, clamp, lerp } from './util.js';
import { makeTextures, blossomAtlas } from './textures.js';
import { buildTerrain, buildGrass, buildRocks, buildSky, buildMountains, height, pond, SUN } from './terrain.js';
import { buildTrees } from './trees.js';
import { buildStructures } from './temple.js';
import { makeCaustics, makeWater, makeReflector } from './water.js';
import { buildKoi, buildPetals } from './life.js';
import { makePost } from './post.js';

export const STEPS = [
  ['Boceto', 'Conos, cajas y esferas. Todo está en su lugar, nada tiene detalle.'],
  ['Colonización espacial y flores', 'Cada rama crece hacia puntos libres del aire y se afina al dividirse. Las flores salen solo en las puntas.'],
  ['Gramática de formas', 'La caja «castillo» se reescribe con reglas: piso, fachada, vano, shoji, alero. El puente y el torii también dejan de ser cajas.'],
  ['Instancing y texturas PBR', 'Una teja repetida miles de veces, más pasto y rocas. Madera, piedra y laca reciben relieve y rugosidad.'],
  ['Papel translúcido y faroles', 'La luz vive detrás del washi y lo atraviesa. Los pétalos también dejan pasar el sol.'],
  ['Sombras suaves y AO', 'La penumbra se abre con la distancia, y los rincones se oscurecen. Las cosas por fin pesan.'],
  ['Agua con refracción', 'El fondo se ve, deformado por las olas. El color se pierde con la profundidad y la superficie refleja el valle.'],
  ['Cáusticas y koi', 'Las mismas olas concentran el sol en redes de luz sobre el fondo. Los koi nadan: tocá el agua y se acercan.'],
  ['Luz volumétrica y pétalos', 'Neblina baja que recibe sombra de verdad: por eso los haces pasan entre las ramas.'],
  ['Acabado de cine', 'Foco de lente, brillo y color de película. En «Solo la escena» pasa a formato panorámico.'],
];
const VIEWS = {
  valle: [[1.5, 5.7, 21.0], [1.2, 4.4, -12], 34], estanque: [[6.6, 3.7, 10.6], [3.8, -0.5, 4.6], 7.6],
  puente: [[1.6, 1.9, 4.2], [-9.4, 2.3, -9], 17], templo: [[4.2, 2.6, 1.8], [7.6, 8.0, -26], 25],
};
const $ = q => document.querySelector(q), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const mobile = matchMedia('(pointer: coarse)').matches || innerWidth < 720;
const tick = () => new Promise(r => setTimeout(r, 0));

async function start() {
  const canvas = $('#scene');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false; renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  const say = async (t, p) => { $('#load p').textContent = t; $('#load i').style.transform = `scaleX(${p})`; await tick(); await tick(); };

  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(44, 1, 0.25, 900); camera.layers.enable(1);
  scene.fog = new THREE.FogExp2(0xe0a9a4, 0.0052);
  await say('Tallando madera, piedra y tejas', 0.1); const T = makeTextures();
  await say('Dibujando flores', 0.3); const atlas = blossomAtlas();
  await say('Excavando el estanque', 0.4); const terrain = buildTerrain(T), sky = buildSky(), mounts = buildMountains();
  await say('Haciendo crecer los cerezos', 0.55); const trees = buildTrees(T, atlas, mobile);
  await say('Levantando el templo', 0.75); const st = buildStructures(T);
  await say('Soltando los koi', 0.88);
  const grass = buildGrass(mobile ? 9000 : 26000), rocks = buildRocks(T), koi = buildKoi(mobile ? 18 : 30), petals = buildPetals(mobile ? 700 : 1500), water = makeWater(), refl = makeReflector(), caustics = makeCaustics(mobile ? 384 : 640);
  scene.add(sky, mounts, terrain, trees.blob, trees.real, st.blocks, st.real, st.tiles, st.float, grass, rocks, koi.m, koi.simple, petals, water.flat, ...st.lights);

  const hemi = new THREE.HemisphereLight(0xbfd0ff, 0x8a7a55, 1), sun = new THREE.DirectionalLight(0xffb47a, 3); scene.add(hemi, sun, sun.target);
  sun.target.position.set(1, 0, -9); sun.position.copy(sun.target.position).addScaledVector(SUN, 62); sun.castShadow = true;
  Object.assign(sun.shadow.camera, { left: -36, right: 36, top: 30, bottom: -30, near: 5, far: 125 }); sun.shadow.mapSize.setScalar(mobile ? 2048 : 4096); sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.05; sun.shadow.camera.updateProjectionMatrix();

  // Luz ambiente tomada del propio cielo.
  sky.material.uniforms.uPlain.value = 0; sky.material.uniforms.uDisk.value = 0;
  const pm = new THREE.PMREMGenerator(renderer), es = new THREE.Scene(), sk2 = new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), sky.material); es.add(sk2);
  scene.environment = pm.fromScene(es, 0.01, 0.1, 200).texture; sky.material.uniforms.uDisk.value = 1;

  const post = makePost(renderer), R = post.R;
  const controls = new OrbitControls(camera, canvas); Object.assign(controls, { enableDamping: true, dampingFactor: 0.06, minDistance: 3, maxDistance: 46, maxPolarAngle: Math.PI * 0.515, enablePan: false, rotateSpeed: 0.5, zoomSpeed: 0.6 });

  // ---- Qué enciende cada paso ----
  const duals = []; scene.traverse(o => o.userData.dual && duals.push(o));
  const S = { step: 9, view: 'valle', focus: 26, wipe: 1, paused: calm, dirtyShadow: true };
  function apply(s) {
    S.step = s; const on = (o, v) => { o.visible = v; };
    on(trees.blob, s < 1); on(trees.real, s >= 1); on(st.blocks, s < 2); on(st.real, s >= 2); on(st.tiles, s >= 3); on(grass, s >= 3); on(rocks, s >= 3); on(st.float, s >= 4);
    on(water.flat, s < 6); on(koi.simple, s < 6); on(koi.m, s >= 6); on(petals, s >= 8);
    duals.forEach(o => { o.material = o.userData.dual[s >= 3 ? 1 : 0]; });
    sky.material.uniforms.uPlain.value = s < 1 ? 1 : 0; on(mounts, s >= 1); scene.fog.color.set(s < 1 ? 0xa8cbea : 0xe0a9a4);
    scene.environmentIntensity = s < 1 ? 0 : s < 3 ? 0.35 : s < 5 ? 0.62 : 0.72;
    hemi.intensity = [4.2, 2.6, 2.6, 1.0, 0.5, 0.42, 0.42, 0.42, 0.42, 0.42][s]; sun.color.set(s < 1 ? 0xffffff : 0xffb070); sun.intensity = [3.0, 2.8, 2.8, 3.0, 3.2, 5.2, 5.2, 5.2, 5.2, 5.2][s];
    sun.shadow.intensity = s >= 5 ? 1 : 0; U.uGlow.value = s >= 4 ? 1 : 0; U.uTrans.value = s >= 4 ? 1 : 0; U.uCaus.value = s >= 7 ? 1 : 0; U.uWind.value = s >= 1 ? 1 : 0;
    st.lights.forEach((l, i) => { l.intensity = s >= 4 ? l.userData.I : 0; });
    Object.assign(post.fin.uniforms.uExp, { value: s < 3 ? 0.95 : 1.0 }); post.fin.uniforms.uBloom.value = s >= 9 ? 0.085 : s >= 4 ? 0.03 : 0; post.fin.uniforms.uCine.value = s >= 9 ? 1 : 0;
    S.dirtyShadow = true;
  }

  // ---- Fotograma ----
  let W = 0, H = 0, scale = 1, cssW = 0, cssH = 0; const maxDpr = Math.min(devicePixelRatio || 1, mobile ? 1.25 : 1.5);
  function resize() {
    cssW = innerWidth; cssH = innerHeight; W = Math.max(2, Math.round(cssW * maxDpr * scale)); H = Math.max(2, Math.round(cssH * maxDpr * scale));
    renderer.setPixelRatio(1); renderer.setSize(W, H, false); post.size(W, H, mobile ? 0.4 : 0.5, mobile ? 2 : 4); camera.aspect = cssW / cssH;
    bars();
  }
  const bars = () => { post.fin.uniforms.uBar.value = S.step === 9 && document.body.classList.contains('bare') ? Math.max(0, (1 - camera.aspect / 2.39) / 2) * (camera.aspect > 1) : 0;
    // Con bandas se abre el lente lo justo para que el encuadre conserve su alto.
    const f = camera.aspect < 0.8 ? 62 : camera.aspect < 1.2 ? 52 : 42, k = 1 - 2 * post.fin.uniforms.uBar.value;
    camera.fov = 2 * Math.atan(Math.tan(f * Math.PI / 360) / k) * 180 / Math.PI; camera.updateProjectionMatrix(); };
  function frame(target = null) {
    const s = S.step; scene.updateMatrixWorld(); camera.updateMatrixWorld(); post.camera(camera);
    if (S.dirtyShadow) { renderer.shadowMap.needsUpdate = true; S.dirtyShadow = false; }
    if (s >= 7) caustics(renderer);
    if (s >= 6) { refl.update(camera); renderer.setRenderTarget(R.ref); const v = petals.visible; petals.visible = false; sky.material.uniforms.uDisk.value = 0; renderer.render(scene, refl.cam); petals.visible = v; sky.material.uniforms.uDisk.value = 1; }
    renderer.setRenderTarget(R.S); renderer.render(scene, camera);
    let cur = R.S, alt = R.B;
    if (s >= 5) { post.ao(); cur = R.A; }
    if (s >= 6) {
      const u = water.u; post.copy(cur, R.B); u.tCol.value = R.B.texture; u.tDep.value = post.cU.tDep.value; u.tRef.value = R.ref.texture; u.uRefM.value.copy(refl.M); u.uInv.value.copy(post.cU.uInv.value); u.uRes.value.set(W, H);
      const ac = renderer.autoClear; renderer.autoClear = false; renderer.setRenderTarget(cur); renderer.render(water.scene, camera); renderer.autoClear = ac;
    }
    if (s >= 8) { post.vol.uniforms.tSh.value = sun.shadow.map.texture; post.vol.uniforms.uSh.value.copy(sun.shadow.matrix); post.volumetric(cur, alt); [cur, alt] = [alt, cur]; }
    if (s >= 9) { post.dof.uniforms.uF.value = S.focus; post.dof.uniforms.uA.value = S.focus < 12 ? 6 : 9; post.blur(cur, alt); [cur, alt] = [alt, cur]; }
    if (s >= 4) post.bloom(cur, 1.1);
    post.final(cur, target);
  }

  // ---- Interacción ----
  let move = null; const v0 = new THREE.Vector3(), v1 = new THREE.Vector3();
  function goView(k, instant) {
    const [p, t, f] = VIEWS[k]; S.view = k; const P = new THREE.Vector3(...p), Q = new THREE.Vector3(...t);
    if (camera.aspect < 0.8 && k === 'valle') { P.set(3.5, 5.2, 22); Q.set(5, 6, -12); }
    // OrbitControls gira alrededor de un punto cercano; así el zoom no atraviesa el templo.
    const d = Q.clone().sub(P), L = Math.min(d.length(), k === 'valle' ? 26 : 20); Q.copy(P).addScaledVector(d.normalize(), L);
    if (instant || calm) { camera.position.copy(P); controls.target.copy(Q); S.focus = f; controls.update(); } else move = { t: 0, p0: camera.position.clone(), q0: controls.target.clone(), P, Q, f0: S.focus, f };
    document.querySelectorAll('[data-view]').forEach(b => b.setAttribute('aria-pressed', b.dataset.view === k));
  }
  function goStep(s, wipe = true) {
    s = clamp(s, 0, 9); if (s === S.step && ready) return;
    if (ready && wipe && !calm) { post.fin.uniforms.uWipe.value = 1; frame(R.prev); S.wipe = 0; }
    apply(s); bars();
    document.querySelectorAll('#steps button').forEach((b, i) => { b.setAttribute('aria-current', i === s ? 'step' : 'false'); b.classList.toggle('done', i < s); });
    $('#now h2').textContent = STEPS[s][0]; $('#now p').textContent = STEPS[s][1]; $('#now b').textContent = String(s).padStart(2, '0');
    const b = $(`#steps button:nth-child(${s + 1})`), bar = $('#steps'); bar.scrollTo({ left: b.offsetLeft - bar.clientWidth / 2 + b.clientWidth / 2, behavior: calm ? 'auto' : 'smooth' });
  }
  let ready = false, tour = 0;
  const stopTour = () => { tour = 0; $('#play').textContent = 'Ver la construcción'; };
  $('#steps').innerHTML = STEPS.map((s, i) => `<button type="button"><b>${String(i).padStart(2, '0')}</b><span>${s[0]}</span></button>`).join('');
  document.querySelectorAll('#steps button').forEach((b, i) => { b.onclick = () => { stopTour(); goStep(i); history.replaceState(null, '', `#paso-${i}`); }; });
  document.querySelectorAll('[data-view]').forEach(b => { b.onclick = () => goView(b.dataset.view); });
  $('#play').onclick = () => { if (tour) return stopTour(); goView('valle'); goStep(0); tour = performance.now(); $('#play').textContent = 'Detener'; };
  const pauseBtn = $('#pause'), setPause = p => { S.paused = p; pauseBtn.textContent = p ? 'Reanudar' : 'Pausar'; }; pauseBtn.onclick = () => setPause(!S.paused); setPause(S.paused);
  const hideBtn = $('#hide'); hideBtn.onclick = () => { const h = document.body.classList.toggle('bare'); hideBtn.textContent = h ? 'Mostrar controles' : 'Solo la escena'; bars(); };
  addEventListener('keydown', e => { if (e.metaKey || e.ctrlKey || e.altKey) return; const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); stopTour(); goStep(S.step + d, false); } else if (/^\d$/.test(e.key)) { stopTour(); goStep(+e.key, false); } });
  addEventListener('hashchange', () => { const m = /^#paso-(\d)$/.exec(location.hash); if (m) goStep(+m[1]); });
  const ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0); let down = null;
  canvas.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; move = null; });
  canvas.addEventListener('pointerup', e => {
    if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6 || S.step < 6) return;
    ray.setFromCamera(new THREE.Vector2(e.clientX / cssW * 2 - 1, 1 - e.clientY / cssH * 2), camera);
    if (ray.ray.intersectPlane(plane, v0) && pond(v0.x, v0.z) < 0) { water.ripple(v0.x, v0.z, 0.55); if (S.step >= 7) koi.feed(v0.x, v0.z, U.uTime.value); }
  });
  let rz = 0; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(resize, 120); });
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); fail('El navegador soltó la tarjeta gráfica. Recargá la página para volver al valle.'); });

  resize(); const h0 = /^#paso-(\d)$/.exec(location.hash); apply(h0 ? +h0[1] : 9); goView('valle', true); goStep(S.step, false);
  await say('Encendiendo los faroles', 0.95); koi.step(0.001, 0); frame(); ready = true; document.body.classList.add('ready');

  let last = performance.now(), acc = 0, n = 0, drop = 0, ups = 0;
  function advance(dt) {
    if (!S.paused) { U.uTime.value += dt; if (S.step >= 4) st.tick(U.uTime.value); if (S.step >= 7) { koi.step(dt, U.uTime.value); drop += dt; if (drop > 1.6) { drop = 0; const f = koi.F[Math.floor(Math.random() * koi.F.length)]; water.ripple(f.x, f.z, 0.16); } } }
    if (move) { move.t = Math.min(1, move.t + dt / 1.9); const k = move.t < 0.5 ? 8 * move.t ** 4 : 1 - Math.pow(-2 * move.t + 2, 4) / 2; camera.position.lerpVectors(move.p0, move.P, k); controls.target.lerpVectors(move.q0, move.Q, k); S.focus = lerp(move.f0, move.f, k); if (move.t === 1) move = null; }
    controls.update(); const g = Math.max(height(camera.position.x, camera.position.z), 0) + 0.7; if (camera.position.y < g) camera.position.y = g;
  }
  function loop(now) {
    requestAnimationFrame(loop); const raw = now - last; last = now; if (document.hidden || window.__hold) return; const dt = Math.min(raw / 1000, 0.05);
    if (tour) { const k = Math.floor((now - tour) / 3600); if (k > 9) stopTour(); else if (k !== S.step) goStep(k); }
    advance(dt); if (S.wipe < 1) S.wipe = Math.min(1, S.wipe + dt / 1.0); const w = S.wipe; post.fin.uniforms.uWipe.value = w < 1 ? (w < 0.5 ? 4 * w ** 3 : 1 - Math.pow(-2 * w + 2, 3) / 2) : 1;
    // Deriva de cámara apenas perceptible, como en grúa.
    v1.copy(camera.position); if (!S.paused && S.step >= 9 && !move) { const t = U.uTime.value; camera.position.x += Math.sin(t * 0.16) * 0.28; camera.position.y += Math.sin(t * 0.23) * 0.08; camera.lookAt(controls.target); }
    frame(); camera.position.copy(v1);
    // Resolución adaptable: baja si no llega a 40 fps, sube si sobra.
    if (raw < 400) { acc += raw; n++; } if (n === 50) { const ms = acc / n; n = acc = 0; const s2 = ms > 25 ? Math.max(0.5, scale * 0.85) : ms < 17.5 && ups < 4 ? (scale < 1 && ups++, Math.min(1, scale * 1.12)) : scale; if (Math.abs(s2 - scale) > 0.03 && S.wipe >= 1) { scale = s2; resize(); } }
  }
  window.valley = { koi, goStep, goView, frame, advance, S, renderer, camera, controls, info: { reglas: st.rules, tejas: st.tileCount, flores: trees.stats } };
  requestAnimationFrame(loop);
}
function fail(t) { document.body.classList.add('failed'); $('#load p').textContent = t; }
start().catch(e => { console.error(e); fail('Tu navegador no pudo iniciar WebGL 2, que esta escena necesita. Probá con Chrome, Edge, Firefox o Safari actualizados.'); });
