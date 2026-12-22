// La selva como mundo jugable: arma la escena con el motor de selva-amazonas, recorta lo que no se ve y resuelve choques.
import * as THREE from 'three';
import { T, U, FIELD, clamp, lerp, noise2 } from 'selva/core.js';
import { setRenderer, bakeTextures } from 'selva/bake.js';
import { bakeLeaves } from 'selva/leaves.js';
import { buildSky, buildSun } from 'selva/sky.js';
import { buildTerrain, cliffAt, rimZ, rimY, CABIN, BRIDGE, FALLS, FLOW } from 'selva/terrain.js';
import { buildPlants } from 'selva/plants.js';
import { buildWood } from 'selva/wood.js';
import { buildWater, buildFalls, buildParticles, mirrorCamera } from 'selva/water.js';
import { Post } from 'selva/post.js';

const RADIO = 0.28, F = 1.65; // F: alto de la galería de la cabaña, en sus coordenadas

export async function crearMundo(canvas, avance) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false, depth: false });
  setRenderer(renderer); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.BasicShadowMap; renderer.shadowMap.autoUpdate = false; renderer.info.autoReset = false; renderer.setClearColor(0x0a1f19, 1);
  const scene = new THREE.Scene(); scene.fog = new THREE.Fog(0xffffff, 1, 2);
  const camera = new THREE.PerspectiveCamera(60, 1, 0.06, 420), espejo = new THREE.PerspectiveCamera(); for (const l of [1, 2, 3]) camera.layers.enable(l); camera.rotation.order = 'YXZ';
  const post = new Post(renderer), dome = buildSky(scene, renderer), sun = buildSun(scene);
  for (const k of ['uDisp', 'uFrac', 'uAlpha', 'uTex', 'uFlow']) U[k].value = 1;

  let n = 0; const tick = (msg) => { avance(Math.min(0.97, ++n / 25), typeof msg === 'string' ? msg : null); return new Promise((r) => { let f = () => { f = () => {}; r(); }; requestAnimationFrame(() => f()); setTimeout(() => f(), 60); }); };
  await tick('Tallando la roca'); await bakeTextures(tick); await tick('Dibujando las hojas'); await bakeLeaves(tick);
  await tick('Abriendo el río'); const tierra = await buildTerrain(scene, tick);
  await tick('Haciendo crecer los árboles'); await buildPlants(scene, tick);
  await tick('Clavando la cabaña y el puente'); const { lamps, cab } = await buildWood(scene);
  await tick('Soltando las cascadas'); const bases = buildFalls(scene), agua = buildWater(scene, tierra.flow), parts = buildParticles(bases);
  bases.forEach((b, i) => post.vol.uniforms.uFall.value[i].set(b.x, b.z, b.w, b.k));
  if (T.efectos > 1) for (const p of lamps) { const l = new THREE.PointLight(0xff9a45, 5.5, 9, 1.9); l.position.copy(p).y -= 0.08; scene.add(l); }
  scene.traverse((o) => { if (o.userData.tag === 'blob') o.visible = false; });
  const campo = new Campo(scene), solido = new Solidos(tierra, cab), m = { THREE, renderer, scene, camera, post, sun, dome, solido, campo, stat: { tris: 0, calls: 0 } };

  let sucias = true;
  m.sombras = (modo) => { U.uShadow.value = modo === 'apagadas' ? 0 : 1; U.uHard.value = modo === 'duras' ? 1 : 0; };
  m.rehacerSombras = () => { sucias = true; };
  U.uAO.value = U.uVol.value = U.uRefl.value = T.efectos > 1 ? 1 : 0; U.uPart.value = T.efectos ? 1 : 0; U.uGlow.value = 1;

  m.medir = (w, h, k) => {
    renderer.setPixelRatio(1); renderer.setSize(Math.max(2, Math.round(w * k)), Math.max(2, Math.round(h * k)), false); post.size(renderer.domElement.width, renderer.domElement.height);
    if (T.efectos > 1) agua.refl.setSize(Math.round(w * k * T.refl), Math.round(h * k * T.refl));
  };
  // Las sombras son del mundo quieto: se dibujan una vez con toda la vegetación y después solo se leen.
  const hornearSombras = () => {
    campo.todo(); renderer.shadowMap.needsUpdate = true; renderer.setRenderTarget(post.main); renderer.render(scene, camera); U.uShMap.value = sun.shadow.map.depthTexture; U.uShMat.value.copy(sun.shadow.matrix); campo.ultima = null; sucias = false;
    renderer.info.render.frame++; // el pase de sombras ya marcó las mallas en este cuadro y three no volvería a subir las matrices recortadas
  };
  m.capturarAgua = () => { // entorno del río para reflejar sin dibujar la escena dos veces
    if (T.efectos > 1) return; const rt = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), cc = new THREE.CubeCamera(0.3, 300, rt); cc.position.set(4.6, 1.3, -4); scene.add(cc);
    agua.mesh.visible = false; campo.ultima = null; campo.recortar(cc.position, 0, 9); cc.update(renderer, scene); agua.mesh.visible = true; scene.remove(cc); campo.ultima = null;
    agua.mat.uniforms.tE.value = rt.texture; agua.mat.uniforms.uCube.value = 1;
  };
  m.dibujar = (t, bajoAgua) => {
    U.uTime.value = t; U.uSub.value = bajoAgua ? 1 : 0; dome.visible = !bajoAgua; renderer.info.reset();
    camera.updateMatrixWorld(); if (sucias) hornearSombras();
    campo.recortar(camera.position, camera.rotation.y, camera.fov, camera.aspect, camera.rotation.x);
    if (U.uRefl.value && camera.position.y > 0.05) { mirrorCamera(camera, espejo, agua.mat.uniforms.uTM.value); renderer.setRenderTarget(agua.refl); renderer.render(scene, espejo); }
    renderer.setRenderTarget(post.main); renderer.render(scene, camera); m.stat.tris = renderer.info.render.triangles; m.stat.calls = renderer.info.render.calls;
    post.render(camera, parts); renderer.setRenderTarget(null);
  };
  return m;
}

/* ---------- Recorte: por cuadro solo viaja a la placa lo que está cerca y adelante ---------- */
// Copa de lejos: una tarjeta de cada k, más grande y sin doblez.
function copaLejana(g, filas, k, esc) {
  const P = g.attributes.position.array, N = g.attributes.normal.array, V = g.attributes.uv.array, A = g.attributes.aF.array, per = filas * 2, n = Math.floor(P.length / 3 / per), out = { p: [], n: [], u: [], a: [], i: [] };
  for (let c = 0; c < n; c += k) {
    const b = c * per, q = [b, b + 1, b + per - 1, b + per - 2], m = [0, 1, 2].map((j) => q.reduce((s, v) => s + P[v * 3 + j], 0) / 4), o = out.p.length / 3;
    for (const v of q) { for (let j = 0; j < 3; j++) { out.p.push(m[j] + (P[v * 3 + j] - m[j]) * esc); out.n.push(N[v * 3 + j]); } out.u.push(V[v * 2], V[v * 2 + 1]); out.a.push(A[v * 2], A[v * 2 + 1]); }
    out.i.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
  const r = new THREE.BufferGeometry(); r.setAttribute('position', new THREE.Float32BufferAttribute(out.p, 3)); r.setAttribute('normal', new THREE.Float32BufferAttribute(out.n, 3)); r.setAttribute('uv', new THREE.Float32BufferAttribute(out.u, 2)); r.setAttribute('aF', new THREE.Float32BufferAttribute(out.a, 2)); r.setIndex(out.i); return r;
}
class Campo {
  constructor(scene) {
    this.e = FIELD.map(({ m, list, leaves, thin }) => {
      const g = m.geometry; if (!g.boundingSphere) g.computeBoundingSphere(); const s = g.boundingSphere, r = s.radius + Math.hypot(s.center.x, s.center.z), n = list.length, M = new Float32Array(n * 16), R = new Float32Array(n), D = new Float32Array(n), tris = g.index.count / 3, arbol = leaves || thin;
      list.forEach((x, i) => { M.set(x.elements, i * 16); const e = x.elements, k = Math.hypot(e[0], e[1], e[2]); R[i] = r * k; D[i] = arbol ? 400 : clamp(T.lejos * s.radius * k / (0.02 * Math.max(0.5, Math.sqrt(tris / 150))), 6, 400); });
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); const o = { m, M, R, D, n, near: 1e9, lejos: null };
      const l = leaves === 3 || (leaves && tris > 2500) ? copaLejana(g, leaves, 3, 1.62) : thin;
      if (l) { o.near = T.cerca; const L = new THREE.InstancedMesh(l, m.material, n); L.instanceMatrix.setUsage(THREE.DynamicDrawUsage); L.receiveShadow = true; L.frustumCulled = false; L.layers.mask = m.layers.mask; scene.add(L); o.lejos = L; }
      return o;
    });
    this.ultima = null;
  }
  todo() { for (const o of this.e) { o.m.instanceMatrix.array.set(o.M); o.m.instanceMatrix.clearUpdateRanges(); o.m.instanceMatrix.needsUpdate = true; o.m.count = o.n; o.m.visible = true; if (o.lejos) o.lejos.visible = false; } }
  recortar(p, yaw, fov, aspect = 1, pitch = 0) {
    const u = this.ultima; if (u && Math.hypot(p.x - u.x, p.z - u.z) < 0.6 && Math.abs(Math.sin((yaw - u.yaw) / 2)) < 0.03 && Math.abs(pitch - u.pitch) < 0.12) return;
    this.ultima = { x: p.x, z: p.z, yaw, pitch };
    const tv = Math.tan((fov / 2 + 4) * Math.PI / 180), fw = Math.cos(pitch) - Math.sin(Math.abs(pitch)) * tv, half = fw < 0.12 || fov > 170 || fov < 10 ? 4 : Math.atan(tv * aspect / fw) + 0.12;
    const fx = -Math.sin(yaw), fz = -Math.cos(yaw), all = half > 1.5, ch = Math.cos(half), sh = Math.sin(half);
    for (const o of this.e) {
      const { M, R, D, n, near } = o, A = o.m.instanceMatrix.array, B = o.lejos?.instanceMatrix.array; let a = 0, b = 0;
      for (let i = 0; i < n; i++) {
        const k = i * 16, dx = M[k + 12] - p.x, dz = M[k + 14] - p.z, r = R[i], d = Math.sqrt(dx * dx + dz * dz), lim = D[i]; if (d - r > lim) continue;
        if (!all && d > r) { const f = dx * fx + dz * fz, l = Math.abs(dx * fz - dz * fx); if (l * ch - f * sh > r) continue; }
        const lejos = B && d > near + r * 0.3, X = lejos ? B : A, w = (lejos ? b++ : a++) * 16, s = lim < 390 ? clamp((lim + r - d) / (lim * 0.18)) : 1;
        for (let j = 0; j < 16; j++) X[w + j] = j < 11 ? M[k + j] * s : M[k + j];
      }
      this.poner(o.m, a); if (B) this.poner(o.lejos, b);
    }
  }
  poner(m, n) { m.count = n; m.visible = n > 0; if (!n) return; const a = m.instanceMatrix; a.clearUpdateRanges(); a.addUpdateRange(0, n * 16); a.needsUpdate = true; }
}

/* ---------- Choques y superficies ---------- */
class Solidos {
  constructor({ low, up, cliff, flow }, cab) {
    this.piso = low.geometry.attributes.position.array; this.pn = Math.round(124 / T.ground); this.pm = Math.round((74 + 33) / T.ground);
    this.arr = up.geometry.attributes.position.array; this.an = Math.round(124 / 1.6); this.am = Math.round(60 / 1.6);
    this.cre = cliff.geometry.attributes.position.array; [this.cn, this.cm] = T.cliffGrid; this.flujo = flow.image.data;
    this.cab = cab.matrixWorld.clone().invert(); this.cabW = cab.matrixWorld.clone(); this.v = new THREE.Vector3();
    this.troncos = []; this.rocas = [];
    for (const f of FIELD) for (const M of f.trunk || f.rock ? f.list : []) {
      const e = M.elements, s = Math.hypot(e[0], e[1], e[2]), sy = Math.hypot(e[4], e[5], e[6]);
      if (f.trunk) this.troncos.push({ x: e[12], y: e[13], z: e[14], r: f.trunk * s * 1.15, h: f.tall * sy, golpes: 0 });
      else if (s > 0.3) this.rocas.push({ x: e[12], y: e[13], z: e[14], sx: s * 0.98, sy: sy * 0.95, sz: Math.hypot(e[8], e[9], e[10]) * 0.98 });
    }
    const { a, b } = BRIDGE; this.pd = { x: b.x - a.x, z: b.z - a.z }; this.pl = Math.hypot(this.pd.x, this.pd.z); this.pd.x /= this.pl; this.pd.z /= this.pl; this.ya = this.terreno(a.x, a.z) + 0.16; this.yb = this.terreno(b.x, b.z) + 0.16;
  }
  terreno(x, z) { // misma malla que se dibuja, triángulo por triángulo
    const u = clamp((x + 62) / 124) * this.pn, v = clamp((z + 33) / 107) * this.pm, i = Math.min(this.pn - 1, Math.floor(u)), j = Math.min(this.pm - 1, Math.floor(v)), f = u - i, g = v - j, W = this.pn + 1, P = this.piso, h = (a, b) => P[((j + b) * W + i + a) * 3 + 1];
    return f + g < 1 ? h(0, 0) + (h(1, 0) - h(0, 0)) * f + (h(0, 1) - h(0, 0)) * g : h(1, 1) + (h(0, 1) - h(1, 1)) * (1 - f) + (h(1, 0) - h(1, 1)) * (1 - g);
  }
  meseta(x, z) {
    const lado = (i) => { // cresta del acantilado: 16 filas que van hacia atrás
      const W = this.cn + 1, P = this.cre; let y = -1e9; for (let j = this.cm; j < this.cm + 16; j++) { const a = (j * W + i) * 3, b = a + W * 3, z0 = P[a + 2], z1 = P[b + 2]; if (z <= z0 && z >= z1) y = lerp(P[a + 1], P[b + 1], (z0 - z) / (z0 - z1 || 1)); } return y;
    };
    const u = clamp((x + 62) / 124) * this.cn, i = Math.min(this.cn - 1, Math.floor(u)), a = lado(i), b = lado(i + 1); let h = a < -1e8 ? b : b < -1e8 ? a : lerp(a, b, u - i);
    const s = rimZ(x) - 5.5 - z; if (s >= 0) { const p = clamp((x + 62) / 124) * this.an, q = clamp(s / 60) * this.am, k = Math.min(this.an - 1, Math.floor(p)), l = Math.min(this.am - 1, Math.floor(q)), W = this.an + 1, A = this.arr, g = (c, d) => A[((l + d) * W + k + c) * 3 + 1]; h = Math.max(h, lerp(lerp(g(0, 0), g(1, 0), p - k), lerp(g(0, 1), g(1, 1), p - k), q - l)); }
    return h;
  }
  local(x, z) { return this.v.set(x, 0, z).applyMatrix4(this.cab); }
  tablero(x, z) { const { a } = BRIDGE, dx = x - a.x, dz = z - a.z, t = (dx * this.pd.x + dz * this.pd.z) / this.pl, s = -dx * this.pd.z + dz * this.pd.x; return { t, s, y: lerp(this.ya, this.yb, clamp(t)) + 0.62 * Math.sin(Math.PI * clamp(t)) + 0.03 }; }
  alto(r, x, z) { const u = (x - r.x) / r.sx, w = (z - r.z) / r.sz, k = 1 - u * u - w * w; return k > 0 ? r.y + r.sy * Math.sqrt(k) : -1e9; }

  // Piso más alto que no pase de y
  suelo(x, z, y) {
    let h = -1e9; const zc = rimZ(x);
    if (z < zc + 0.4) { const m = this.meseta(x, Math.min(z, zc - 0.02)); if (m <= y + 0.35) h = m; }
    if (z > zc - 0.5) h = Math.max(h, this.terreno(x, z));
    for (const r of this.rocas) if (Math.abs(x - r.x) < r.sx && Math.abs(z - r.z) < r.sz) { const k = this.alto(r, x, z); if (k <= y && k > h) h = k; }
    if (Math.abs(x - CABIN.x) < 8 && Math.abs(z - CABIN.z) < 8) { const l = this.local(x, z), e = this.escalon(l.x, l.z); if (e !== null && e <= y && e > h) h = e; }
    const p = this.tablero(x, z); if (p.t > -0.03 && p.t < 1.03 && Math.abs(p.s) < 0.86 && p.y <= y && p.y > h) h = p.y;
    return h;
  }
  escalon(x, z) { // piso de la cabaña en mundo, o null
    if (Math.abs(x) < 4.27 && z > -3.27 && z < 3.5) return CABIN.y + F;
    if (x > 0.8 && x < 2.2 && z >= 3.5 && z < 5.5) return CABIN.y + F * (1 - clamp((z - 3.5) / 1.85)); return null;
  }
  agua(x, z) { return z > rimZ(x) && this.terreno(x, z) < -0.02; }
  corriente(x, z) { const i = Math.floor((x - FLOW.x0) / FLOW.sx * FLOW.w), j = Math.floor((z - FLOW.z0) / FLOW.sz * FLOW.h); if (i < 0 || j < 0 || i >= FLOW.w || j >= FLOW.h) return [0, 0]; const o = (j * FLOW.w + i) * 4, h = THREE.DataUtils.fromHalfFloat; return [h(this.flujo[o]) * 0.75, h(this.flujo[o + 1]) * 0.75]; }
  libre(x, y, z, alto) { // ¿entra un cuerpo parado?
    const l = this.local(x, z); if (Math.abs(l.x) < 4.4 && l.z > -3.4 && l.z < 3.6) { const base = CABIN.y + F - 0.3; if (y < base && y + alto > base) return false; if (y > base && Math.abs(l.x) < 3.4 && l.z > -2.95 && l.z < 1.4) return false; } return true;
  }
  limiteX(x) { return clamp(x, -30, 34); }

  pared(x, t) {
    const y0 = clamp(t), q = [[0, 0], [-0.35, 0], [0.35, 0], [0, 0.022], [0, -0.022]].map(([a, b]) => cliffAt(x + a, clamp(y0 + b))), p = q[0].p; let z = 0, nx = 0, nz = 0; for (const c of q) { z += c.p.z / 5; nx += c.n.x; nz += Math.max(0.35, c.n.z); }
    z = Math.max(z, p.z - 0.1); const l = Math.hypot(nx, nz), w = t + noise2(x * 0.12, 1) * 0.05;
    return { x, y: lerp(-2.6, rimY(x), t), z, nx: nx / l, nz: nz / l, alto: rimY(x) + 2.6, mojada: FALLS.some((f) => Math.abs(x - f.x) < f.w * 0.62 + 0.4), repisa: (w > 0.29 && w < 0.36) || (w > 0.63 && w < 0.7) };
  }
  frente(x, y) { return cliffAt(x, clamp((y + 2.6) / (rimY(x) + 2.6))).p.z; }
  escalable(x, y, z, dx, dz) {
    if (x < -30 || x > 34) return null; const H = rimY(x);
    if (y > H + 0.4) return z > rimZ(x) - 2.6 && dz > 0.25 ? { x, t: 0.94 } : null; // desde arriba: bajar de espaldas
    return dz < -0.35 && z - this.frente(x, y) < 1.15 ? { x, t: clamp((y + 0.35 + 2.6) / (H + 2.6), 0.02, 0.96) } : null;
  }
  cima(x) { const z = rimZ(x) - 1.5; return { x, z, y: this.meseta(x, z) }; }

  choque(p, alto) {
    p.x = clamp(p.x, -36, 40); p.z = Math.min(p.z, 38.5);
    if (p.y > rimY(p.x) - 1.2 && p.z < rimZ(p.x) + 0.5) p.z = Math.max(p.z, rimZ(p.x) - 23);
    else { const z = Math.max(this.frente(p.x, p.y + 0.35), this.frente(p.x, p.y + alto * 0.8)) + RADIO + 0.05; if (p.z < z) p.z = z; }
    const redondo = (x, z, r) => { const dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz), m = r + RADIO; if (d < m) { const k = d > 1e-4 ? m / d : 0; p.x = x + (k ? dx * k : m); p.z = z + dz * k; } };
    for (const t of this.troncos) if (Math.abs(p.x - t.x) < 2 && Math.abs(p.z - t.z) < 2 && p.y < t.y + t.h && p.y + alto > t.y) redondo(t.x, t.z, t.r);
    for (const r of this.rocas) {
      if (Math.abs(p.x - r.x) > r.sx + 0.4 || Math.abs(p.z - r.z) > r.sz + 0.4 || p.y + alto < r.y - r.sy) continue; const k = (p.y + 0.45 - r.y) / r.sy; if (k >= 1) continue;
      const borde = Math.sqrt(1 - Math.max(0, k) ** 2), u = (p.x - r.x) / r.sx, w = (p.z - r.z) / r.sz, d = Math.hypot(u, w) || 1e-3, m = borde + 0.2 / Math.min(r.sx, r.sz); if (d < m) { p.x = r.x + u / d * m * r.sx; p.z = r.z + w / d * m * r.sz; }
    }
    if (Math.abs(p.x - CABIN.x) < 8 && Math.abs(p.z - CABIN.z) < 8) this.cabana(p, alto);
    const b = this.tablero(p.x, p.z); if (b.t > -0.01 && b.t < 1.01 && Math.abs(b.s) < 1.05 && p.y > b.y - 0.5 && p.y < b.y + 0.55) { const s = clamp(b.s, -0.6, 0.6) - b.s; if (Math.abs(b.s) < 0.86) { p.x -= s * this.pd.z; p.z += s * this.pd.x; } }
  }
  cabana(p, alto) {
    const l = this.local(p.x, p.z), y = p.y - CABIN.y, x0 = l.x, z0 = l.z; let x = x0, z = z0;
    const caja = (a, b, c, d) => { const A = a - RADIO, B = b + RADIO, C = c - RADIO, D = d + RADIO; if (x <= A || x >= B || z <= C || z >= D) return; const q = [x - A, B - x, z - C, D - z], k = q.indexOf(Math.min(...q)); if (k === 0) x = A; else if (k === 1) x = B; else if (k === 2) z = C; else z = D; };
    if (y > F - 0.5) {
      caja(-3.2, 3.2, -2.75, 1.2);
      if (y < F + 0.8) for (const c of [[-4.12, 0.72, 3.3, 3.34], [2.28, 4.12, 3.3, 3.34], [4.1, 4.14, -3.1, 3.3], [-4.14, -4.1, -3.1, 3.3]]) caja(...c);
      if (z > 3.45 && z < 5.4 && x > 0.6 && x < 2.4) x = clamp(x, 1.05, 1.95);
    } else {
      if (y + alto > F - 0.28) caja(-4.2, 4.2, -3.2, 3.3); // no entra parado bajo el piso; agachado sí
      const e = F * (1 - clamp((z - 3.5) / 1.85)); if (x > 0.8 - RADIO && x < 2.2 + RADIO && z > 3.3 && z < 5.5) { if (e > y + 0.45) caja(0.86, 2.14, 3.4, 5.4); else if (x > 0.8 && x < 2.2) x = clamp(x, 1.05, 1.95); }
      for (const a of [-4, -1.35, 1.35, 4]) for (const b of [-3, 0.3, 3.2]) { const dx = x - a, dz = z - b, d = Math.hypot(dx, dz), m = 0.115 + RADIO; if (d < m && d > 1e-4) { x = a + dx / d * m; z = b + dz / d * m; } }
    }
    if (x !== x0 || z !== z0) { const w = this.v.set(x, 0, z).applyMatrix4(this.cabW); p.x = w.x; p.z = w.z; }
  }
  deCabana(x, z) { const w = this.v.set(x, 0, z).applyMatrix4(this.cabW); return [w.x, w.z]; }
}
