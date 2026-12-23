// Los que iban en el avión: se posan por ángulos y quedan como mallas quietas, salvo el nene, que se mueve.
import * as THREE from 'three';
import { U, lerp } from 'selva/core.js';

const Q = () => new THREE.Quaternion(), V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), E = new THREE.Euler(0, 0, 0, 'XYZ'), g = Math.PI / 180;
const HIJO = { upperarm01: 'lowerarm01', lowerarm01: 'wrist', wrist: 'finger3-1', upperleg01: 'lowerleg01', lowerleg01: 'foot' };

// La sangre viaja en el alfa de la textura: 1 limpio, 0,3 empapado. muerto: además pierde color la piel.
export function conSangre(m, muerto) {
  const c = m.clone(), piel = /_piel/.test(m.name); c.transparent = false; c.alphaTest = 0; const antes = m.onBeforeCompile;
  c.onBeforeCompile = (s) => { antes(s); s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
    float sg=clamp((1.-diffuseColor.a)/.62,0.,1.)*${muerto ? '1.' : '0.'};diffuseColor.a=1.;${muerto && piel ? 'float gr=dot(diffuseColor.rgb,vec3(.3,.6,.1));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(gr)*vec3(.98,.97,.90),.45)*.86;' : piel ? 'diffuseColor.rgb=mix(vec3(dot(diffuseColor.rgb,vec3(.3,.6,.1))),diffuseColor.rgb,.76);' : ''}
    diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.16,.004,.004),vec3(.045,.004,.003),smoothstep(.5,1.,sg)),smoothstep(.12,.6,sg)*.96);`).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.22,smoothstep(.3,.8,sg));'); };
  c.customProgramCacheKey = () => 'gente' + muerto + piel; return c;
}

export class Persona {
  constructor(armadura, id) {
    this.id = id; this.raiz = armadura; this.h = {}; this.rep = {}; this.mallas = []; armadura.traverse((o) => { if (o.isBone) this.h[o.name.replace(/_\d+$/, '')] = o; else if (o.isMesh) this.mallas.push(o); }); armadura.position.set(0, 0, 0); armadura.updateMatrixWorld(true);
    const inv = armadura.getWorldQuaternion(Q()).invert(); for (const k in this.h) { const b = this.h[k]; this.rep[k] = { q: b.quaternion.clone(), w: inv.clone().multiply(b.getWorldQuaternion(Q())), p: inv.clone().multiply(b.parent.getWorldQuaternion(Q())) }; } this.pos = {}; for (const k in this.h) this.pos[k] = armadura.worldToLocal(this.h[k].getWorldPosition(V())); this.cadera = armadura.worldToLocal(this.h.upperleg01L.getWorldPosition(V())).y;
  }
  // pose: { hueso: [x, y, z] } en grados, sobre los ejes del cuerpo (mira a +z). "brazo", "codo", "muslo"… con L o R.
  posar(pose, mezcla = 1) {
    for (const k in this.rep) { const r = this.rep[k], a = pose[k]; const b = this.h[k]; if (!a) { if (mezcla === 1) b.quaternion.copy(r.q); else b.quaternion.slerp(r.q, mezcla); continue; } const D = Q().setFromEuler(E.set(a[0] * g, a[1] * g, a[2] * g)), q = r.p.clone().invert().multiply(D).multiply(r.w); if (mezcla === 1) b.quaternion.copy(q); else b.quaternion.slerp(q, mezcla); }
  }
  // Orienta un hueso largo hacia dir (ejes del cuerpo). m: { hueso: [x, y, z] }, de la raíz a la punta.
  apuntar(m, mezcla = 1) {
    for (const k in m) { const s = k.slice(-1), b = this.h[k], c = this.pos[HIJO[k.slice(0, -1)] + s]; if (!b || !c) continue; this.raiz.updateWorldMatrix(true, false); b.parent.updateWorldMatrix(true, false); const de = c.clone().sub(this.pos[k]).normalize(), pw = this.raiz.getWorldQuaternion(Q()).invert().multiply(b.parent.getWorldQuaternion(Q())), q = pw.invert().multiply(Q().setFromUnitVectors(de, V(...m[k]).normalize())).multiply(this.rep[k].w); if (mezcla === 1) b.quaternion.copy(q); else b.quaternion.slerp(q, mezcla); b.updateMatrixWorld(true); }
  }
  // Dedos: k = 0 estirados, 1 puño
  dedos(s, k) {
    const p = (n) => this.pos[n + s], F = p('finger3-1').clone().sub(p('wrist')).normalize(), A = p('finger2-1').clone().sub(p('finger5-1')); A.addScaledVector(F, -A.dot(F)).normalize(); const sg = s === 'R' ? 1 : -1;
    for (let d = 1; d < 6; d++) for (let i = 1; i < 4; i++) { const n = `finger${d}-${i}${s}`, b = this.h[n]; if (!b) continue; const r = this.rep[n], ang = d > 1 ? k * [1.3, 1.5, 1][i - 1] * (0.8 + 0.12 * d) : -k * [0.7, 0.4, 0.5][i - 1]; b.quaternion.copy(r.q).multiply(Q().setFromAxisAngle((d > 1 || i > 1 ? A : F).clone().applyQuaternion(r.w.clone().invert()), ang * sg)); }
  }
  // Punto del pecho y hacia dónde mira, en coordenadas del cuerpo ya posado
  pecho(alto = 0.02, fuera = 0.12) { this.raiz.updateMatrixWorld(true); const b = this.h.spine01, q = this.raiz.getWorldQuaternion(Q()).invert().multiply(b.getWorldQuaternion(Q())).multiply(this.rep.spine01.w.clone().invert()), d = V(0, 0, 1).applyQuaternion(q); return { d, p: this.raiz.worldToLocal(b.getWorldPosition(V())).addScaledVector(d, fuera).addScaledVector(V(0, 1, 0).applyQuaternion(q), alto) }; }
  // Congela la pose actual en mallas comunes: un muerto no necesita esqueleto
  hornear(muerto, mat = (m) => m) {
    const G = new THREE.Group(); this.raiz.updateMatrixWorld(true); const v = V(), n = V(), inv = this.raiz.matrixWorld.clone().invert(), M = new THREE.Matrix4(), N = new THREE.Matrix3(), bm = new THREE.Matrix4();
    for (const m of this.mallas) {
      m.skeleton.update(); const a = m.geometry, P = new Float32Array(a.attributes.position.count * 3), R = new Float32Array(P.length), I = a.attributes.skinIndex, W = a.attributes.skinWeight; M.multiplyMatrices(inv, m.matrixWorld).multiply(m.bindMatrixInverse);
      for (let i = 0; i < P.length / 3; i++) { const e = bm.elements; e.fill(0); for (let k = 0; k < 4; k++) { const w = W.getComponent(i, k); if (!w) continue; const o = I.getComponent(i, k) * 16, B = m.skeleton.boneMatrices; for (let q = 0; q < 16; q++) e[q] += w * B[o + q]; } bm.multiply(m.bindMatrix).premultiply(M); v.fromBufferAttribute(a.attributes.position, i).applyMatrix4(bm).toArray(P, i * 3); n.fromBufferAttribute(a.attributes.normal, i).applyMatrix3(N.setFromMatrix4(bm)).normalize().toArray(R, i * 3); }
      const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.BufferAttribute(P, 3)); o.setAttribute('normal', new THREE.BufferAttribute(R, 3)); o.setAttribute('uv', a.attributes.uv); o.setIndex(a.index); const q = new THREE.Mesh(o, mat(/_(piel|ropa)/.test(m.material.name) ? conSangre(m.material, muerto) : m.material)); q.castShadow = q.receiveShadow = true; G.add(q);
    }
    return G;
  }
}
// Sentado, con las manos sobre la falda: base de todas las poses del avión.
const SENTADO = { root: [-9, 0, 0], neck01: [6, 0, 0] }, MIEMBROS = { upperleg01L: [0.12, -0.10, 1], upperleg01R: [-0.12, -0.10, 1], lowerleg01L: [0, -1, 0.10], lowerleg01R: [0, -1, 0.10], upperarm01L: [0.22, -1, 0.10], upperarm01R: [-0.22, -1, 0.10], lowerarm01L: [-0.22, -0.34, 1], lowerarm01R: [0.22, -0.34, 1], wristL: [-0.30, -0.25, 1], wristR: [0.30, -0.25, 1] };
export function sentar(p, torso = {}, miembros = {}, mano = 0.35) { p.posar({ ...SENTADO, ...torso }); p.apuntar({ ...MIEMBROS, ...miembros }); for (const s of 'LR') p.dedos(s, mano); return p; }

export function cargarGente(escena) { const G = {}; for (const c of [...escena.children]) { c.removeFromParent(); G[c.name] = new Persona(c, c.name); } return G; }
