// Lo que dejó la gente: valijas del avión, campamentos abandonados y las aldeas de la tribu con su botín.
import * as THREE from 'three';
import { rng, vec } from 'selva/core.js';
import { CAMPOS, avionLocal, waterD } from 'selva/terrain.js';
import { LEGENDARIAS, sortear } from './datos.js';
import { DIA } from './cielo.js';

const COLORES = [0x3a4a5c, 0x8a2f22, 0x2f2f33, 0xb8a27a, 0x3f5a48, 0x5b3a5e, 0x1f4e63, 0x77705f], NUNCA = 1e12, VUELVE = DIA * 3;
export class Mapa {
  // poner(id, tipo, x, z, y, yaw, extra) → cosa del mundo
  constructor(w, mod, obras, avion, poner) {
    this.w = w; this.mod = mod; this.valijas = []; this.mats = new Map(); const r = this.r = rng(4242), s = w.solido;
    const nueva = (id, x, z, y, pose) => { const o = this.cerrada(this.valijas.length); o.position.set(x, y, z); o.rotation.set(...pose, 'YXZ'); w.scene.add(o); this.valijas.push({ id, x, y: s.suelo(x, z, y + 0.4), z, o, col: this.valijas.length, ab: null }); };
    // Las de los pasajeros, desparramadas delante del corte del avión
    for (let i = 0, n = 0; i < 400 && n < 18; i++) { const lx = r.range(-1, 1) * (3 + n * 0.55), lz = -8.8 - r() * (4 + n * 0.9), p = avion.mundo(lx, 0, lz), y = s.terreno(p.x, p.z); if (waterD(p.x, p.z) < 1.5 || (Math.abs(lx) < 0.9 && lz > -10.5) || this.valijas.some((v) => Math.hypot(v.x - p.x, v.z - p.z) < 1.15) || s.troncos.some((t) => Math.hypot(t.x - p.x, t.z - p.z) < t.r + 0.6)) continue; const parada = r() < 0.2; nueva('V' + n++, p.x, p.z, y + (parada ? 0.31 : 0.11), parada ? [0.08, r() * 6.28, 0.05] : [r() < 0.5 ? 1.52 : -1.52, r() * 6.28, r.range(-0.12, 0.12)]); }
    this.aldeas = []; CAMPOS.forEach((c, k) => {
      const y = s.terreno(c.x, c.z), g = r() * 6.28, L = (d, a) => [c.x + Math.sin(g + a) * d, c.z + Math.cos(g + a) * d], obra = (id, d, a, yaw = g + a + Math.PI, mas = {}) => { const [x, z] = L(d, a); return obras.nueva(id, x, s.terreno(x, z), z, yaw, { listo: true, fija: true, ...mas }); };
      const cosa = (n, tipo, d, a, cant = 1, al = 0.02, vuelve = VUELVE) => { const [x, z] = L(d, a); poner(`C${k}_${n}`, tipo, x, z, s.suelo(x, z, y + 1.2) + al, r() * 6.28, { fijo: true, n: cant, vuelve }); };
      if (c.t === 'aldea') {
        const fuego = obra('hogueraGrande', 0, 0, 0, { e: { eterno: 1 } }); fuego.eterna = true; [['carpaHojas', 7.4, 0.2], ['refugioHojas', 7.6, 1.35], ['cobertizo', 7.4, 2.5], ['carpaHojas', 7.8, 3.75], ['refugioHojas', 7.4, 5.0]].forEach(([id, d, a]) => obra(id, d, a)); obra('banco', 2.5, 0.8, g + 0.8 + 1.57); obra('banco', 2.5, 3.9, g + 3.9 + 1.57);
        obra('totem', 4.6, 5.75); obra('totem', 10.6, 0.78); for (const a of [0.62, 0.95, 5.6, 5.9]) obra('estacaCalavera', 11.2, a); obra('movil', 5.2, 3.1); const t = obra('tendedero', 4.6, 1.9); t.e.l = [0, 1, 2].map(() => ({ k: 'carne', t: -1e6, ya: 1 })); t.e.t0 = 1; obras.vestir(t);
        sortear('aldea', 13, r).forEach(([tipo, n], i) => cosa(i, tipo, r.range(3.2, 8.6), i * 0.483 + 0.1, n)); cosa('g', 'gasolina', 5.9, 2.2, 1); cosa('v', 'veneno', 6.3, 3.4, 1);
        const n = this.aldeas.length; cosa('L', LEGENDARIAS[(n + 1) % 4], 5.6, 5.2, 1, 0.06, NUNCA); this.aldeas.push({ x: c.x, z: c.z, r: c.r, muertos: 0, vuelven: 0, gente: 6 + (n % 2), fuego, g: null });
      } else {
        obra('carpaTela', 3.2, 0); obra('hogueraPiedra', 0.4, 2.6, 0); obra('banco', 1.7, 2.2, g + 2.2 + 1.57); if (k % 2) obra('cajon', 3.0, 1.35); else obra('mesa', 3.1, 1.5);
        sortear('campamento', 9, r).forEach(([tipo, n], i) => cosa(i, tipo, r.range(1.5, 4.2), i * 0.69 + 0.5, n)); cosa('c', 'cuerda', 2.2, 5.6, 1); if (k % 2) cosa('m', 'machete', 2.4, 0.9, 1, 0.03, NUNCA); cosa('h', 'calavera', 4.6, 4.2); cosa('i', 'hueso', 4.4, 4.35, 3); const [x, z] = L(3.7, 5.2); nueva('V' + (100 + k), x, z, s.terreno(x, z) + 0.11, [1.52, r() * 6.28, 0]);
      }
    });
  }
  teñir(m, i) { const k = m.uuid + i; if (!this.mats.has(k)) { const q = m.clone(); q.onBeforeCompile = m.onBeforeCompile; q.color.setHex(COLORES[i]); this.mats.set(k, q); } return this.mats.get(k); }
  cerrada(i) { const o = this.mod.objetos.valija.clone(); o.traverse((m) => { if (m.isMesh) { m.material = this.teñir(m.material, i % COLORES.length); m.castShadow = m.receiveShadow = true; } }); return o; }
  abrir(v) { v.o.visible = false; if (!v.ab) { v.ab = this.mod.objetos.maletaAb.clone(); v.ab.position.set(v.x, v.y + 0.01, v.z); v.ab.rotation.y = v.x * 7; this.w.scene.add(v.ab); } v.ab.visible = true; }
  cerrar(v) { v.o.visible = true; if (v.ab) v.ab.visible = false; }
  // La valija cerrada que se mira de cerca
  mira(ojo, dir, tomados) { let r = null, m = 0.72; for (const v of this.valijas) { if (tomados[v.id]) continue; const d = vec(v.x - ojo.x, v.y + 0.15 - ojo.y, v.z - ojo.z), l = d.length(); if (l > 2.6) continue; const k = d.dot(dir) / l + (l < 1.9 ? 0.06 : 0); if (k > m) { m = k; r = v; } } return r; }
  reiniciar(tomados) { for (const v of this.valijas) tomados[v.id] ? this.abrir(v) : this.cerrar(v); }
  tick(j) { for (const v of this.valijas) { const cerca = Math.hypot(v.x - j.x, v.z - j.z) < 60; v.o.visible = cerca && !v.ab?.visible; } }
  // El fuego del centro dura mientras haya alguien
  brasas(obras) { for (const a of this.aldeas) { const hay = a.muertos < a.gente, o = a.fuego; if (!!o.e.eterno !== hay) { o.e.eterno = hay ? 1 : 0; o.e.hasta = 0; if (hay) obras.encender(o, 0); } } }
}
