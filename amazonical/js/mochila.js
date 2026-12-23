// La mochila abierta: todo apoyado sobre la lona, a pantalla completa. Cada tipo de cosa tiene su lugar fijo.
import * as THREE from 'three';
import { U, FIELD, rng, vec } from 'selva/core.js';

const PISO = 3, H0 = 1.5, W0 = 1.32; // alto de la lona (cerca de y=0 el suelo del motor se dibuja mojado) y medidas que entran en pantalla
// Lugar de cada montón sobre la lona, de 0 a 1: acostado (x, z) y parado (x, z)
const LUGAR = { mochila: [0.10, 0.34, 0.27, 0.15], hacha: [0.265, 0.27, 0.75, 0.12], palo: [0.50, 0.17, 0.50, 0.32], cuero: [0.735, 0.27, 0.27, 0.47], medicamento: [0.895, 0.36, 0.74, 0.47], bananas: [0.10, 0.80, 0.27, 0.64], carne: [0.30, 0.74, 0.74, 0.63], pescado: [0.51, 0.66, 0.27, 0.81], flor: [0.71, 0.78, 0.74, 0.80], piedra: [0.89, 0.80, 0.50, 0.94] }, ORDEN = Object.keys(LUGAR);
// Cómo se acomoda la unidad i de cada tipo dentro de su lugar: x, z, giro, alto
const PONER = {
  mochila: () => [0, -0.02, 0.2, 0], hacha: () => [0.02, 0.12, 0.42, 0], palo: (i) => [-0.03 + (i % 2) * 0.03, -0.12 + (i % 6) * 0.05, ((i * 7) % 5 - 2) * 0.03, i > 5 ? 0.045 : 0], piedra: (i) => [((i * 5) % 4 - 1.5) * 0.13 + (i >> 2) * 0.03, -0.18 + (i >> 2) * 0.16, i * 1.7, 0],
  bananas: (i) => [((i % 3) - 1) * 0.18, -0.14 + Math.floor(i / 3) * 0.19, 0.5 + i * 1.1, 0], flor: (i) => [((i % 4) - 1.5) * 0.12, -0.14 + (i >> 2) * 0.24, 0.4 + i * 0.9, 0], carne: (i) => [((i % 3) - 1) * 0.185, -0.17 + Math.floor(i / 3) * 0.155, i * 0.8, 0], pescado: (i) => [(i % 2) * 0.05 - 0.02, -0.20 + i * 0.085, 0.1 - (i % 3) * 0.08, 0],
  cuero: (i) => [(i % 2) * 0.03, -0.17 + (i % 4) * 0.13, 0.05 * (i % 3 - 1), i > 3 ? 0.09 : 0], medicamento: (i) => [((i % 3) - 1) * 0.17, -0.12 + Math.floor(i / 3) * 0.2, 0.2 + i * 0.7, 0],
};
const ACUESTA = { mochila: (o) => o.rotation.set(-Math.PI / 2, 0, 0), hacha: (o) => o.rotation.set(-Math.PI / 2, 0, 0) };

export class Mochila {
  constructor(w, mod, suelo) {
    const L = this.s = new THREE.Scene(); this.w = w; this.mod = mod; L.position.y = PISO; L.fog = w.scene.fog; L.environmentIntensity = 0.9;
    { // cielo propio, siempre de día: así se ve igual a cualquier hora
      const s = new THREE.Scene(), c = new THREE.Mesh(new THREE.SphereGeometry(5, 24, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 d;void main(){vec3 n=normalize(d);float v=step(.35,fract(sin(dot(floor(n.xz*5.),vec2(12.9,78.2)))*43758.5));vec3 c=mix(vec3(.10,.14,.06),vec3(.85,.95,.80),smoothstep(.1,.9,n.y)*mix(.55,1.,v));gl_FragColor=vec4(n.y<0.?vec3(.13,.10,.06):c*1.35,1.);}' })), pm = new THREE.PMREMGenerator(w.renderer); s.add(c); L.environment = pm.fromScene(s, 0.03).texture; pm.dispose(); c.geometry.dispose(); c.material.dispose();
    }
    const g = new THREE.PlaneGeometry(12, 12, 40, 40).rotateX(-Math.PI / 2), P = g.attributes.position; for (let i = 0; i < P.count; i++) P.setY(i, -0.04 + 0.02 * Math.sin(P.getX(i) * 5.1) * Math.cos(P.getZ(i) * 4.3)); g.computeVertexNormals(); g.setAttribute('aF', new THREE.Float32BufferAttribute(new Float32Array(P.count * 2).map((_, i) => (i % 2 ? 0 : 0.75)), 2));
    const p = new THREE.Mesh(g, suelo); p.receiveShadow = true; L.add(p); this.lona = mod.objetos.lona.clone(); this.lonaT = new THREE.Box3().setFromObject(this.lona).getSize(vec(0, 0, 0)); L.add(this.lona);
    const s = new THREE.DirectionalLight(0xfff0d6, 5.0); s.position.set(-1.6, 2.6, 0.5); s.castShadow = true; Object.assign(s.shadow.camera, { left: -2.3, right: 2.3, top: 2.3, bottom: -2.3, near: 0.3, far: 5.4 }); s.shadow.mapSize.set(2048, 2048); s.shadow.bias = -0.002; s.shadow.normalBias = 0.004; L.add(s, s.target);
    { const r = rng(5), f = FIELD.find((q) => q.pasto), M = new THREE.Matrix4(), l = Array.from({ length: 80 }, () => { const a = r() * 6.28; return M.clone().makeRotationY(r() * 6.28).scale(vec(0.6, 0.45, 0.6)).setPosition(Math.cos(a) * r.range(1.0, 1.25), -0.03, Math.sin(a) * r.range(1.0, 1.25)); }); this.pasto = new THREE.InstancedMesh(f.m.geometry, f.m.material, l.length); this.pastoM = l; this.pasto.castShadow = this.pasto.receiveShadow = true; this.pasto.frustumCulled = false; this.pasto.customDepthMaterial = f.m.customDepthMaterial; L.add(this.pasto); }
    this.g = new THREE.Group(); L.add(this.g); this.cam = new THREE.PerspectiveCamera(26, 1, 0.1, 30); this.cam.layers.enableAll(); this.mPodrida = new Map();
  }
  podrir(o) { o.traverse((m) => { if (!m.isMesh) return; const k = m.material; if (!this.mPodrida.has(k)) { const q = k.clone(); q.onBeforeCompile = k.onBeforeCompile; q.color.setRGB(0.50, 0.56, 0.34); q.roughness = 0.9; this.mPodrida.set(k, q); } m.material = this.mPodrida.get(k); }); return o; }
  // cuantos(k) → unidades; podrida(k, i) → si esa unidad está pasada
  armar(cuantos, podrida) {
    this.g.clear(); const a = innerWidth / innerHeight, an = a > 1, H = an ? H0 : W0 / a, W = an ? H0 * a : W0, alto = H / 2 / Math.tan(13 * Math.PI / 180); this.cajas = {};
    this.lona.scale.set((W * 1.10) / this.lonaT.x, 1, (H * 1.14) / this.lonaT.z); this.pastoM.forEach((m, i) => { const q = m.clone(), e = q.elements; e[12] *= W * 0.62; e[14] *= H * 0.66; this.pasto.setMatrixAt(i, q); }); this.pasto.instanceMatrix.needsUpdate = true;
    this.cam.aspect = a; this.cam.position.set(0, PISO + alto, alto * 0.10); this.cam.lookAt(0, PISO, 0); this.cam.updateProjectionMatrix(); this.cam.updateMatrixWorld();
    ORDEN.forEach((k) => {
      const c = cuantos(k); if (!c) return; const l = LUGAR[k], cx = (l[an ? 0 : 2] - 0.5) * W, cz = (l[an ? 1 : 3] - 0.5) * H, caja = this.cajas[k] = new THREE.Box3();
      for (let i = 0; i < c; i++) { const [x, z, g, y] = PONER[k](i), q = new THREE.Group(), o = this.mod.objetos[k].clone(); ACUESTA[k]?.(o); if (podrida(k, i)) this.podrir(o); q.add(o); q.rotation.y = g; q.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(q), m = b.getCenter(vec(0, 0, 0)); q.position.set(cx + x - (k === 'mochila' || k === 'hacha' ? m.x : 0), 0.014 - b.min.y + y, cz + z - (k === 'mochila' || k === 'hacha' ? m.z : 0)); this.g.add(q); }
    }); this.s.updateMatrixWorld(true); let i = 0; ORDEN.forEach((k) => { for (let c = cuantos(k); c > 0; c--) this.cajas[k].union(new THREE.Box3().setFromObject(this.g.children[i++])); }); this.sucia = true;
  }
  // Rectángulo en pantalla de cada montón
  lugares() { return Object.entries(this.cajas).map(([k, b]) => { const xs = [], ys = []; for (const x of [b.min.x, b.max.x]) for (const z of [b.min.z, b.max.z]) { const q = vec(x, (b.min.y + b.max.y) / 2, z).project(this.cam); xs.push((q.x + 1) / 2 * innerWidth); ys.push((1 - q.y) / 2 * innerHeight); } return { k, x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) }; }); }
  dibujar(t) {
    if (!this.sucia) return; this.sucia = false; const { renderer: r, post } = this.w, viejo = {}, luz = U.uLuz.value.clone(); for (const k of ['uVol', 'uPart', 'uRefl', 'uSub']) { viejo[k] = U[k].value; U[k].value = 0; } U.uLuz.value.set(1, 1, 1); U.uTime.value = t; const { uExp, uPen } = post.out.uniforms, e0 = uExp.value, p0 = uPen.value; uExp.value = 1.62; uPen.value = 0;
    r.shadowMap.needsUpdate = true; r.setRenderTarget(post.main); r.render(this.s, this.cam); post.render(this.cam, null); r.setRenderTarget(null); for (const k in viejo) U[k].value = viejo[k]; U.uLuz.value.copy(luz); uExp.value = e0; uPen.value = p0;
  }
}
