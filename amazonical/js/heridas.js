// Heridas del cuerpo: nacen, se infectan si nadie las cura y sanan. Sin three.js: se prueba solo. pielHerida() las dibuja.
export const TIPOS = {
  aranazo: { n: 'Arañazo', col: 0, infecta: 0.6, tarda: [200, 420], t: 0.125 },
  mordida: { n: 'Mordida', col: 1, infecta: 0.85, tarda: [140, 300], t: 0.135 },
  picadura: { n: 'Picadura', col: 2, infecta: 0.3, tarda: [260, 520], t: 0.070 },
  vibora: { n: 'Mordida de víbora', col: 3, infecta: 0.7, tarda: [160, 320], t: 0.115, veneno: 1 },
  corte: { n: 'Corte', col: 4, infecta: 0.6, tarda: [200, 420], t: 0.120 },
  raspon: { n: 'Raspón', col: 5, infecta: 0.4, tarda: [260, 520], t: 0.110 },
};
const MAX = 6, SANA = 700, GRAVE = 300, az = (a, b) => a + Math.random() * (b - a); // segundos de partida

export class Heridas {
  constructor(l) { this.l = Array.isArray(l) ? l.filter((h) => TIPOS[h?.tipo]).slice(0, MAX) : []; this.v = 0; }
  // fuerza 0..1. Dos heridas no se pisan: se busca el rincón más libre de los antebrazos.
  agregar(tipo, fuerza = 0.5) {
    const T = TIPOS[tipo]; if (!T) return null; if (this.l.length >= MAX) this.l.splice(this.l.reduce((a, h, i, l) => (h.edad > l[a].edad ? i : a), 0), 1); let m = null, md = -1;
    for (let i = 0; i < 14; i++) { const q = { lado: Math.random() < 0.6 ? 'L' : 'R', u: az(0.42, 0.80), a: az(-1.5, 1.5) }, d = Math.min(9, ...this.l.filter((h) => h.lado === q.lado).map((h) => Math.hypot((h.u - q.u) * 2.6, Math.atan2(Math.sin(h.a - q.a), Math.cos(h.a - q.a)) * 0.5))); if (d > md) { md = d; m = q; } }
    const h = { tipo, ...m, giro: az(-0.5, 0.5), f: fuerza, edad: 0, inf: 0, cura: 0, veneno: T.veneno || 0, en: Math.random() < T.infecta * (0.6 + 0.6 * fuerza) ? az(...T.tarda) : 1e9 }; this.l.push(h); this.v++; return h;
  }
  curar() { let n = 0; for (const h of this.l) { if (!h.cura || h.inf > 0.02) n++; h.cura = 1; h.en = 1e9; h.veneno = 0; } this.v++; return n; }
  get infectadas() { return this.l.filter((h) => h.inf > 0.15).length; }
  nombre(h) { return TIPOS[h.tipo].n + (h.inf > 0.35 && !h.cura ? ' infectad' + (h.tipo === 'corte' || h.tipo === 'raspon' || h.tipo === 'aranazo' ? 'o' : 'a') : ''); }
  // Devuelve el daño por segundo que hacen entre todas
  tick(dt, mojado = false) {
    let d = 0; for (const h of [...this.l]) {
      h.edad += dt; if (mojado && !h.cura && h.en < 1e8) h.en -= dt * 0.6;
      if (h.cura) { h.inf = Math.max(0, h.inf - dt / 90); if (h.inf === 0) h.sana = (h.sana || 0) + dt * 2.2; } else if (h.edad > h.en) h.inf = Math.min(1, h.inf + dt / GRAVE); else if (h.en > 1e8) h.sana = (h.sana || 0) + dt;
      if (h.inf > 0.15) d += 0.05 + 0.16 * h.inf; if (h.veneno > 0) { h.veneno = Math.max(0, h.veneno - dt / 75); d += 0.55 * h.f; } if (h.sana > SANA) { this.l.splice(this.l.indexOf(h), 1); this.v++; }
    } return d;
  }
  guardar() { return this.l.map((h) => Object.fromEntries(Object.entries(h).map(([k, v]) => [k, typeof v === 'number' ? +v.toFixed(3) : v]))); }
}

/* ---------- Dibujo: calcos sobre el antebrazo, en la pose de reposo del modelo ---------- */
const NH = 4; // por brazo se ven hasta cuatro
export function pielHerida(THREE, U, mat, ejes, tex) {
  const V = (n) => Array.from({ length: n }, () => new THREE.Vector4()), u = { uHa: { value: V(NH * 2) }, uHb: { value: V(NH * 2) }, uHt: { value: tex.color }, uHn: { value: tex.relieve }, uPi: { value: tex.piel }, uEj: { value: ejes.flatMap((e) => [e.codo, e.eje, e.b1, e.b2]) }, uLg: { value: new THREE.Vector2(ejes[0].largo, ejes[1].largo) } }, antes = mat.onBeforeCompile;
  mat.onBeforeCompile = (s) => {
    antes?.(s); Object.assign(s.uniforms, U, u); s.vertexShader = s.vertexShader.replace('void main() {', 'varying vec3 vBi;\nvoid main() {\nvBi=position;');
    s.fragmentShader = s.fragmentShader.replace('void main() {', `varying vec3 vBi;uniform vec4 uHa[${NH * 2}],uHb[${NH * 2}];uniform sampler2D uHt,uHn,uPi;uniform vec3 uEj[8];uniform vec2 uLg;vec2 hG;vec3 hT,hB;float hMo;\nvoid main() {`)
      .replace('#include <map_fragment>', `#include <map_fragment>
      hG=vec2(0.);hMo=0.;hT=vec3(0.);hB=vec3(0.);{int k=vBi.x>0.?0:4;float L=vBi.x>0.?uLg.x:uLg.y;vec3 q=vBi-uEj[k],ax=uEj[k+1];float al=dot(q,ax);vec3 r=q-ax*al;float an=atan(dot(r,uEj[k+3]),dot(r,uEj[k+2]));float dent=smoothstep(.0,.05,al);
      vec2 pu=vec2(an*.034,al);vec3 pi=texture2D(uPi,pu/.062).xyz;vec3 p2=texture2D(uPi,pu/.0217+.37).xyz;hG+=((pi.xy-.5)*.30+(p2.xy-.5)*.34);float ve=pi.z*smoothstep(L*1.02,L*.80,al)*dent*(.35+.65*smoothstep(-.2,-1.,cos(an)));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.045,.026,.016),ve*.62);
      float mo=texture2D(uPi,pu/.31+.2).y;diffuseColor.rgb*=vec3(1.+(mo-.5)*.22,1.+(mo-.5)*.06,1.);diffuseColor.rgb=mix(vec3(dot(diffuseColor.rgb,vec3(.3,.6,.1))),diffuseColor.rgb,.74);hT=normalize(cross(ax,r));hB=ax;
      for(int i=0;i<${NH};i++){vec4 a=uHa[k==0?i:i+${NH}],b=uHb[k==0?i:i+${NH}];if(a.z<=0.)continue;float da=an-a.y;da=atan(sin(da),cos(da));vec2 w=vec2(da*.036,al-a.x*L)/a.z;float c=cos(a.w),s=sin(a.w);w=mat2(c,-s,s,c)*w;if(max(abs(w.x),abs(w.y))>.5)continue;vec2 g=vec2(w.x+.5,.5-w.y),dx=dFdx(w)/vec2(6.,3.),dy=dFdy(w)/vec2(6.,3.);
        for(int f=0;f<3;f++){float pe=f==0?b.y:f==1?b.z:b.w;if(pe<.01)continue;vec2 t=vec2((b.x+clamp(g.x,.004,.996))/6.,1.-(float(f)+clamp(1.-g.y,.004,.996))/3.);vec4 h=textureGrad(uHt,t,dx,dy);vec3 n=textureGrad(uHn,t,dx,dy).xyz;float k2=h.a*pe;diffuseColor.rgb=mix(diffuseColor.rgb,h.rgb,k2);vec2 gg=mat2(c,s,-s,c)*(n.xy-.5);hG+=gg*vec2(3.4,-3.4)*pe;hMo=max(hMo,n.z*pe);}}}`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.16,smoothstep(.15,.7,hMo));')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      {vec3 tx=normalize(dFdx(vBi)),ty=normalize(dFdy(vBi));vec3 px=normalize(dFdx(-vViewPosition)),py=normalize(dFdy(-vViewPosition));vec3 T=px*dot(tx,hT)+py*dot(ty,hT),B=px*dot(tx,hB)+py*dot(ty,hB);normal=normalize(normal-T*hG.x*.9-B*hG.y*.9);}`);
  };
  mat.customProgramCacheKey = () => 'heridas';
  // Vuelca la lista en los uniforms: posición, tamaño y cuánto se ve de cada estado
  return (l) => ['L', 'R'].forEach((s, k) => { const m = l.filter((h) => h.lado === s).slice(-NH); for (let i = 0; i < NH; i++) { const A = u.uHa.value[k * NH + i], B = u.uHb.value[k * NH + i], h = m[i]; if (!h) { A.set(0, 0, 0, 0); continue; } const T = TIPOS[h.tipo], c = Math.min(1, Math.max(h.sana || 0, h.en > 1e8 ? h.edad * 0.4 : 0) / 260) * (1 - h.inf), seca = Math.max(0, 1 - Math.max(0, (h.sana || 0) - SANA * 0.7) / (SANA * 0.3)); A.set(h.u, h.a, T.t * (0.8 + 0.45 * h.f), h.giro); B.set(T.col, (1 - Math.min(1, h.inf * 1.6)) * (1 - c), Math.min(1, h.inf * 1.6), c * seca); } });
}
