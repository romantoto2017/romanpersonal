// El manto: todo lo que llevás, apoyado sobre la lona a pantalla completa. Cada tipo de cosa tiene su lugar fijo y en el centro se combina.
import * as THREE from 'three';
import { U, FIELD, rng, vec } from 'selva/core.js';

const PISO = 3, H0 = 1.62, W0 = 1.5, CO = 15, FI = 6; // alto de la lona (cerca de y=0 el suelo del motor se dibuja mojado), medidas que entran en pantalla y grilla del manto
// Lugar de cada cosa en la grilla: columna, fila, ancho, alto. En vertical se dan vuelta filas por columnas.
const LUGAR = { arco: [0, 0, 1, 2], lanza: [1, 0, 1, 2], hacha: [2, 0, 1, 2], hachaImp: [3, 0, 1, 2], tirachinas: [4, 0], molotov: [4, 1], motosierra: [5, 0, 2, 1], gasolina: [5, 1], collar: [6, 1, 0.5, 1], billete: [6.5, 1, 0.5, 1], mochila: [7, 0, 1, 2], libro: [8, 0, 1, 2], osito: [9, 0], foto: [9, 1, 0.5, 1], reloj: [9.5, 1, 0.5, 1], antorcha: [10, 0], moneda: [10, 1], machete: [11, 0, 1, 2], katana: [12, 0, 1, 2], hachaReal: [13, 0, 1, 2], arcoReal: [14, 0, 1, 2],
  flecha: [0, 2, 1, 2], flechaVen: [14, 2, 1, 2] };
const FILAS = [[1, 2, 'palo piedra piedrita hoja'], [1, 3, 'savia pluma hueso calavera'], [0, 4, 'diente cuero cueroLagarto caparazon veneno'], [0, 5, 'tela cuerda cinta alcohol camisa encendedor pila celular anteojos pasaporte armHueso armHojas flor medicamento zapatilla'], [10, 2, 'carne carneCocida carneSeca pescado'], [10, 3, 'pescadoCocido lata agua mani'], [10, 4, 'bananas coco cacao bayas hongo']];
for (const [c, f, l] of FILAS) l.split(' ').forEach((k, i) => { LUGAR[k] = [c + i, f]; });
export const CENTRO = [5, 2, 5, 3], ORDEN = Object.keys(LUGAR); // CENTRO: donde se combina
const PARADAS = /^(mochila|hacha|hachaImp|hachaReal|lanza|arco|arcoReal|tirachinas|molotov|antorcha|machete|katana|motosierra)$/, A_LO_LARGO = { palo: 0.19, flecha: 0.17, flechaVen: 0.17, lanza: 0.26 }; // se acuestan · van una al lado de la otra
const TOPE = { palo: 8, hoja: 7, flecha: 7, flechaVen: 7, piedrita: 9, moneda: 6, hueso: 6, diente: 7, pluma: 6, lanza: 3 }, GRANDE = { hoja: 1.1, piedrita: 1.7, moneda: 1.5, pila: 1.5, anteojos: 1.3, palo: 0.9 }; // cuántas se dibujan · hasta cuánto se agranda

export class Mochila {
  constructor(w, mod, suelo) {
    const L = this.s = new THREE.Scene(); this.w = w; this.mod = mod; L.position.y = PISO; L.fog = w.scene.fog; L.environmentIntensity = 0.9;
    { // cielo propio, siempre de día: así se ve igual a cualquier hora
      const s = new THREE.Scene(), c = new THREE.Mesh(new THREE.SphereGeometry(5, 24, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 d;void main(){vec3 n=normalize(d);float v=step(.35,fract(sin(dot(floor(n.xz*5.),vec2(12.9,78.2)))*43758.5));vec3 c=mix(vec3(.10,.14,.06),vec3(.85,.95,.80),smoothstep(.1,.9,n.y)*mix(.55,1.,v));gl_FragColor=vec4(n.y<0.?vec3(.13,.10,.06):c*1.35,1.);}' })), pm = new THREE.PMREMGenerator(w.renderer); s.add(c); L.environment = pm.fromScene(s, 0.03).texture; pm.dispose(); c.geometry.dispose(); c.material.dispose();
    }
    const g = new THREE.PlaneGeometry(12, 12, 40, 40).rotateX(-Math.PI / 2), P = g.attributes.position; for (let i = 0; i < P.count; i++) P.setY(i, -0.04 + 0.02 * Math.sin(P.getX(i) * 5.1) * Math.cos(P.getZ(i) * 4.3)); g.computeVertexNormals(); g.setAttribute('aF', new THREE.Float32BufferAttribute(new Float32Array(P.count * 2).map((_, i) => (i % 2 ? 0 : 0.75)), 2));
    const p = new THREE.Mesh(g, suelo); p.receiveShadow = true; L.add(p); this.lona = mod.objetos.lona.clone(); this.lonaT = new THREE.Box3().setFromObject(this.lona).getSize(vec(0, 0, 0)); L.add(this.lona); this.paño = mod.objetos.lona.clone(); this.paño.traverse((m) => { if (m.isMesh) { const q = m.material.clone(); q.onBeforeCompile = m.material.onBeforeCompile; q.color.setRGB(1.55, 1.18, 0.82); m.material = q; } }); L.add(this.paño); this.cosas = {};
    const s = new THREE.DirectionalLight(0xfff0d6, 5.0); s.position.set(-1.6, 2.6, 0.5); s.castShadow = true; Object.assign(s.shadow.camera, { left: -2.3, right: 2.3, top: 2.3, bottom: -2.3, near: 0.3, far: 5.4 }); s.shadow.mapSize.set(2048, 2048); s.shadow.bias = -0.002; s.shadow.normalBias = 0.004; L.add(s, s.target);
    { const r = rng(5), f = FIELD.find((q) => q.pasto), M = new THREE.Matrix4(), l = Array.from({ length: 80 }, () => { const a = r() * 6.28; return M.clone().makeRotationY(r() * 6.28).scale(vec(0.6, 0.45, 0.6)).setPosition(Math.cos(a) * r.range(1.0, 1.25), -0.03, Math.sin(a) * r.range(1.0, 1.25)); }); this.pasto = new THREE.InstancedMesh(f.m.geometry, f.m.material, l.length); this.pastoM = l; this.pasto.castShadow = this.pasto.receiveShadow = true; this.pasto.frustumCulled = false; this.pasto.customDepthMaterial = f.m.customDepthMaterial; L.add(this.pasto); }
    this.g = new THREE.Group(); L.add(this.g); this.cam = new THREE.PerspectiveCamera(26, 1, 0.1, 30); this.cam.layers.enableAll(); this.mPodrida = new Map();
  }
  podrir(o) { o.traverse((m) => { if (!m.isMesh) return; const k = m.material; if (!this.mPodrida.has(k)) { const q = k.clone(); q.onBeforeCompile = k.onBeforeCompile; q.color.setRGB(0.50, 0.56, 0.34); q.roughness = 0.9; this.mPodrida.set(k, q); } m.material = this.mPodrida.get(k); }); return o; }
  celda(l) { const [c, f, w = 1, h = 1] = l, an = this.an; return an ? [((c + w / 2) / CO - 0.5) * this.W, ((f + h / 2) / FI - 0.5) * this.H, w / CO * this.W, h / FI * this.H] : [((f + h / 2) / FI - 0.5) * this.W, ((c + w / 2) / CO - 0.5) * this.H, h / FI * this.W, w / CO * this.H]; }
  // Medida de cada cosa ya acostada, una sola vez
  medida(k) {
    if (this.cosas[k]) return this.cosas[k]; const o = this.mod.objeto(k), g = new THREE.Group(); if (PARADAS.test(k)) o.rotation.set(-Math.PI / 2, 0, 0); g.add(o); g.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(g), t = b.getSize(vec(0, 0, 0)), c = b.getCenter(vec(0, 0, 0)); o.position.sub(vec(c.x, b.min.y, c.z)); return this.cosas[k] = { g, x: t.x, y: t.y, z: t.z };
  }
  // cuantos(k) → unidades; podrida(k, i) → si esa unidad está pasada
  armar(cuantos, podrida) {
    this.g.clear(); const a = innerWidth / innerHeight, an = this.an = a > 1, H = this.H = an ? H0 : W0 / a, W = this.W = an ? H0 * a : W0, alto = H / 2 / Math.tan(13 * Math.PI / 180) * 1.05;
    this.lona.scale.set((W * 1.12) / this.lonaT.x, 1, (H * 1.16) / this.lonaT.z); { const [x, z, w, h] = this.celda(CENTRO); this.paño.position.set(x, 0.010, z); this.paño.scale.set(w * 0.98 / this.lonaT.x, 0.8, h * 0.98 / this.lonaT.z); } this.pastoM.forEach((m, i) => { const q = m.clone(), e = q.elements; e[12] *= W * 0.62; e[14] *= H * 0.66; this.pasto.setMatrixAt(i, q); }); this.pasto.instanceMatrix.needsUpdate = true;
    this.cam.aspect = a; this.cam.position.set(0, PISO + alto, alto * 0.07); this.cam.lookAt(0, PISO, 0); this.cam.updateProjectionMatrix(); this.cam.updateMatrixWorld();
    const r = rng(7); for (const k of ORDEN) {
      const g0 = r.range(-0.16, 0.16), c = cuantos(k); if (!c) continue; const [cx, cz, w, h] = this.celda(LUGAR[k]), m = this.medida(k), n = Math.min(c, TOPE[k] || 4), fila = A_LO_LARGO[k];
      const largo = Math.max(m.x, m.z), ancho = Math.min(m.x, m.z), parada = m.z > m.x, conviene = h > w * 1.2, yaw = largo > ancho * 1.35 && parada !== conviene && (h > w * 1.2 || w > h * 1.2) ? Math.PI / 2 : 0, X = yaw ? m.z : m.x, Z = yaw ? m.x : m.z, junta = n > 1 && !fila ? 0.80 : 1, e = Math.min(w * 0.84 * junta / X, h * 0.86 * junta / Z, GRANDE[k] || 1.12);
      const lx = w * 0.5 - X * e * 0.5, lz = h * 0.5 - Z * e * 0.5; for (let i = 0; i < n; i++) { const o = m.g.clone(), t = i * 2.4 + 0.7, d = Math.sqrt((i + 0.4) / n); if (podrida(k, i)) this.podrir(o); let x = Math.cos(t) * d * lx * 0.85, z = Math.sin(t) * d * lz * 0.85, y = i * m.y * e * 0.16; if (n === 1) x = z = 0; if (fila) { const u = (i - (n - 1) / 2) * Math.min(fila * 0.17, w * 0.8 / n); if (Z > X) { x = u; z = 0; } else { z = u * 1.2; x = 0; } y = i % 2 * m.y * e * 0.4; }
        o.scale.setScalar(e); o.rotation.y = yaw + (fila ? (i % 3 - 1) * 0.05 : g0 + (n > 1 ? (i * 2.1) % 1.1 - 0.5 : 0)); o.position.set(cx + x, 0.016 + y, cz + z); this.g.add(o); }
    } this.sucia = true;
  }
  // Rectángulo en pantalla de una celda
  rect(l) { const [x, z, w, h] = this.celda(l), a = vec(x - w / 2, PISO + 0.02, z - h / 2).project(this.cam), b = vec(x + w / 2, PISO + 0.02, z + h / 2).project(this.cam), X = (v) => (v + 1) / 2 * innerWidth, Y = (v) => (1 - v) / 2 * innerHeight; return { x0: X(a.x), x1: X(b.x), y0: Y(a.y), y1: Y(b.y) }; }
  lugares(cuantos) { return ORDEN.filter((k) => cuantos(k)).map((k) => ({ k, ...this.rect(LUGAR[k]) })); }
  dibujar(t) {
    if (!this.sucia) return; this.sucia = false; const { renderer: r, post } = this.w, viejo = {}, luz = U.uLuz.value.clone(); for (const k of ['uVol', 'uPart', 'uRefl', 'uSub']) { viejo[k] = U[k].value; U[k].value = 0; } U.uLuz.value.set(1, 1, 1); U.uTime.value = t; const { uExp, uPen } = post.out.uniforms, e0 = uExp.value, p0 = uPen.value; uExp.value = 1.62; uPen.value = 0;
    r.shadowMap.needsUpdate = true; r.setRenderTarget(post.main); r.render(this.s, this.cam); post.render(this.cam, null); r.setRenderTarget(null); for (const k in viejo) U[k].value = viejo[k]; U.uLuz.value.copy(luz); uExp.value = e0; uPen.value = p0;
  }
}
