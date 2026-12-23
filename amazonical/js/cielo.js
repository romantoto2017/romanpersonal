// Hora del día: sol, luna, estrellas y el color de la luz. Mueve los uniforms del motor; los materiales no se enteran.
import * as THREE from 'three';
import { T, U, clamp, lerp, smooth, rng, vec } from 'selva/core.js';
import { SHADOW_DEPTH } from 'selva/materials.js';

export const DIA = 1500; // segundos reales que dura un día
export const horaDe = (tiempo) => (9 + tiempo / DIA * 24) % 24, diaDe = (tiempo) => 1 + Math.floor((9 + tiempo / DIA * 24) / 24);
export const esNoche = (h) => h < 5.6 || h > 18.6;

// Altura del sol en grados: bruma, bruma hacia el sol, cenit, nubes, luz general, color del sol, fuerza del sol, exposición
const TABLA = [
  [-16, [.0060, .0095, .0175], [.008, .012, .022], [.0016, .0028, .0070], [.006, .008, .014], [.105, .140, .205], [.58, .70, 1], 0, 4.7],
  [-7, [.050, .062, .105], [.20, .13, .13], [.016, .028, .072], [.070, .066, .105], [.105, .118, .175], [1, .40, .18], 0, 3.0],
  [-1, [.34, .27, .27], [1.35, .58, .27], [.12, .17, .30], [.75, .38, .30], [.27, .25, .28], [1, .36, .13], 0, 2.05],
  [4, [.95, .74, .54], [2.25, 1.18, .52], [.20, .30, .46], [1.10, .72, .50], [.56, .51, .47], [1, .56, .27], 3.4, 1.62],
  [15, [1.45, 1.44, 1.24], [1.95, 1.50, 1.02], [.27, .41, .58], [.98, .92, .84], [.86, .85, .81], [1, .79, .54], 6.2, 1.62],
  [42, [1.85, 2.0, 1.82], [1.75, 1.50, 1.12], [.30, .44, .60], [.92, .94, .94], [1, 1, 1], [1, .885, .70], 7.2, 1.66],
];
function mezcla(g) { let i = 0; while (i < TABLA.length - 2 && g > TABLA[i + 1][0]) i++; const a = TABLA[i], b = TABLA[i + 1], t = clamp((g - a[0]) / (b[0] - a[0])); return a.map((v, k) => (Array.isArray(v) ? v.map((q, n) => lerp(q, b[k][n], t)) : lerp(v, b[k], t))); }

// Estrellas brillantes reales: ascensión recta (h), declinación (°), magnitud, temperatura (0 azul … 1 roja). Se reconocen la Cruz del Sur, Escorpio, Orión.
const REALES = '12.443 -63.10 .8 0,12.795 -59.69 1.3 0,12.519 -57.11 1.6 .9,12.252 -58.75 2.8 .1,12.356 -60.40 3.6 .7,14.660 -60.83 -.3 .5,14.064 -60.37 .6 0,14.111 -36.37 2.1 .7,13.665 -53.47 2.3 0,13.926 -47.29 2.5 0,12.692 -48.96 2.2 .1,14.592 -42.16 2.3 0,16.490 -26.43 1 1,16.005 -22.62 2.3 0,16.091 -19.81 2.6 0,15.981 -26.11 2.9 0,16.353 -25.59 2.9 0,16.598 -28.22 2.8 0,16.836 -34.29 2.3 .7,16.864 -38.05 3 0,16.910 -42.36 3.6 .5,17.203 -43.24 3.3 .3,17.622 -43 1.9 .3,17.793 -40.13 3 0,17.708 -39.03 2.4 0,17.560 -37.10 1.6 0,17.512 -37.30 2.7 0,18.403 -34.38 1.8 .1,18.921 -26.30 2 0,18.350 -29.83 2.7 .6,18.466 -25.42 2.8 .6,19.043 -29.88 2.6 .1,18.761 -26.99 3.2 0,18.097 -30.42 3 .6,19.115 -27.67 3.3 .7,18.293 -36.76 3.1 .9,5.919 7.41 .5 1,5.242 -8.20 .1 0,5.419 6.35 1.6 0,5.679 -1.94 1.7 0,5.604 -1.20 1.7 0,5.533 -.30 2.2 0,5.796 -9.67 2.1 0,5.588 -5.91 2.8 0,6.752 -16.72 -1.4 .1,6.399 -52.70 -.7 .3,7.655 5.22 .4 .3,7.577 31.89 1.6 .1,7.755 28.03 1.1 .6,4.599 16.51 .9 .9,5.278 46 .1 .5,1.629 -57.24 .5 0,22.960 -29.62 1.2 .1,20.690 45.28 1.2 .1,19.846 8.87 .8 .2,18.616 38.78 0 .1,14.261 19.18 0 .8,13.420 -11.16 1 0,10.139 11.97 1.4 0,11.818 14.57 2.1 .1,6.977 -28.97 1.5 0,7.140 -26.39 1.8 .5,7.401 -29.30 2.4 0,6.378 -17.96 2 0,9.220 -69.72 1.7 .1,8.375 -59.51 1.9 .8,8.158 -47.34 1.8 0,8.060 -40 2.2 0,8.745 -54.71 2 .1,9.133 -43.43 2.2 .9,16.811 -69.03 1.9 .8,20.427 -56.74 1.9 0,22.137 -46.96 1.7 0,22.711 -46.88 2.1 .9,22.309 -60.26 2.9 .8,.438 -42.31 2.4 .6,17.582 12.56 2.1 .1,15.578 26.71 2.2 0,14.848 -16.04 2.8 .1,15.283 -9.38 2.6 0,16.619 -10.57 2.6 0,17.173 -15.72 2.4 .1,21.736 9.88 2.4 .9,3.791 24.11 2.9 0,3.819 24.05 3.6 0,3.772 24.11 3.7 0,3.763 24.37 3.9 0,3.747 24.11 3.7 0';
const ecu = (ra, de) => vec(Math.cos(de) * Math.cos(ra), Math.cos(de) * Math.sin(ra), Math.sin(de)), GPN = ecu(192.86 * Math.PI / 180, 27.13 * Math.PI / 180), GC = ecu(266.4 * Math.PI / 180, -28.94 * Math.PI / 180), GY = vec().crossVectors(GPN, GC);
const AZAR = 'float h1(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h1(i),h1(i+vec3(1,0,0)),f.x),mix(h1(i+vec3(0,1,0)),h1(i+vec3(1,1,0)),f.x),f.y),mix(mix(h1(i+vec3(0,0,1)),h1(i+vec3(1,0,1)),f.x),mix(h1(i+vec3(0,1,1)),h1(i+vec3(1)),f.x),f.y),f.z);}float fb(vec3 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*n3(p);p=p*2.07+3.1;a*=.5;}return s;}';
const AL_FONDO = 'gl_Position=projectionMatrix*mat4(mat3(viewMatrix))*vec4(p,1.);gl_Position.z=gl_Position.w*.999995;';

function estrellas() {
  const r = rng(77), P = [], C = [], n = T.efectos ? 5200 : 3200, tono = (t) => (t < 0.5 ? [lerp(0.68, 1, t * 2), lerp(0.80, 0.98, t * 2), 1] : [1, lerp(0.98, 0.72, t * 2 - 1), lerp(1, 0.45, t * 2 - 1)]);
  const una = (d, mag, t) => { P.push(d.x, d.y, d.z); const c = tono(t); C.push(...c, mag); };
  for (const e of REALES.split(',')) { const [ra, de, m, t] = e.split(' ').map(Number); una(ecu(ra * Math.PI / 12, de * Math.PI / 180), m, t); }
  while (P.length < n * 3) { // de fondo: cada magnitud trae unas tres veces más estrellas, apretadas hacia la Vía Láctea
    const z = r() < 0.45 ? r.range(-1, 1) : r.range(-1, 1) * Math.abs(r.range(-0.4, 0.4)), a = r() * 6.283, q = Math.sqrt(1 - z * z); una(vec().addScaledVector(GC, q * Math.cos(a)).addScaledVector(GY, q * Math.sin(a)).addScaledVector(GPN, z), 2.4 + 4.2 * Math.pow(r(), 0.42), Math.pow(r(), 1.5));
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aC', new THREE.Float32BufferAttribute(C, 4));
  return new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime: U.uTime, uN: { value: 0 }, uK: { value: 1 } },
    vertexShader: `attribute vec4 aC;uniform float uTime,uN,uK;varying vec3 vC;varying float vS;void main(){vec3 p=mat3(modelMatrix)*position;float ph=fract(sin(dot(position,vec3(12.9,78.2,37.7)))*4375.5)*6.28,al=clamp(p.y,0.,1.);
      float ext=smoothstep(.0,.35,al),tw=1.-(.12+.45*(1.-ext))*(.5+.5*sin(uTime*(5.+ph)+ph*9.)*sin(uTime*3.1+ph*4.));float b=pow(2.512,-aC.w)*tw*ext*uN;
      vS=clamp(1.5*pow(b,.22)+.7,1.,4.6);gl_PointSize=vS*uK;vC=aC.rgb*min(b*7.,2.6)/max(vS*vS*.16,.35);if(b<.0004||p.y<0.)gl_PointSize=0.;${AL_FONDO}}`,
    fragmentShader: 'varying vec3 vC;varying float vS;void main(){vec2 q=gl_PointCoord*2.-1.;float r=dot(q,q);if(r>1.)discard;float c=exp(-r*5.)+.10*exp(-r*1.6)*step(2.6,vS);gl_FragColor=vec4(vC*c,1.);}' }));
}
function viaLactea(renderer) { // se dibuja una vez en un mapa de todo el cielo
  const rt = new THREE.WebGLRenderTarget(1024, 512, { type: THREE.HalfFloatType, wrapS: THREE.RepeatWrapping, depthBuffer: false, magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter });
  const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: `varying vec2 v;${AZAR}
    void main(){float l=(v.x-.5)*6.28318,b=(v.y-.5)*3.14159;vec3 d=vec3(cos(b)*cos(l),cos(b)*sin(l),sin(b));float c=exp(-l*l*.55);
      float w=fb(d*3.+7.)-.5,bb=b+w*.10,banda=exp(-pow(abs(bb)/(.105+.12*c),1.6)),bulbo=exp(-(l*l*3.2+b*b*16.));
      float g=banda*(.34+.66*c)*(.55+.9*fb(d*9.))+bulbo*.75;
      float polvo=smoothstep(.40,.66,fb(d*vec3(5.,5.,11.)+2.)*.75+.42*exp(-pow((bb-.018)/.045,2.))*(.55+.6*fb(d*7.+4.)));
      vec3 k=mix(vec3(.62,.74,1.),vec3(1.,.90,.76),clamp(c*.7+bulbo*.4,0.,1.))*g*(1.-.88*polvo*smoothstep(.03,.4,banda));
      k+=vec3(.95,.30,.36)*pow(fb(d*23.),6.)*banda*5.; // nebulosas
      vec2 m=vec2(l-4.90+6.283*step(4.90,l),b+.574);vec2 n=vec2(l-5.28+6.283,b+.773); // Nubes de Magallanes
      k+=vec3(.8,.86,1.)*(.55*exp(-dot(m,m)*300.)+.32*exp(-dot(n,n)*700.))*(.6+.8*fb(d*40.));
      gl_FragColor=vec4(max(k,0.),1.);}` })); q.frustumCulled = false; const s = new THREE.Scene(); s.add(q); renderer.setRenderTarget(rt); renderer.render(s, new THREE.Camera()); renderer.setRenderTarget(null); q.material.dispose(); q.geometry.dispose();
  const m = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { tV: { value: rt.texture }, uN: { value: 0 }, uA: { value: GC }, uB: { value: GY }, uG: { value: GPN } },
    vertexShader: `varying vec3 vD,vP;void main(){vD=position;vec3 p=mat3(modelMatrix)*position;vP=p;${AL_FONDO}}`,
    fragmentShader: 'varying vec3 vD,vP;uniform sampler2D tV;uniform float uN;uniform vec3 uA,uB,uG;void main(){vec3 d=normalize(vD);vec2 q=vec2(atan(dot(d,uB),dot(d,uA))/6.28318+.5,asin(clamp(dot(d,uG),-1.,1.))/3.14159+.5);gl_FragColor=vec4(textureGrad(tV,q,vec2(0.),vec2(0.)).rgb*.030*uN*smoothstep(.02,.42,normalize(vP).y),1.);}' }));
  return m;
}
function luna() {
  const mares = [[-.30, .52, .33], [.27, .44, .20], [.40, .16, .22], [.74, .28, .12], [-.66, .22, .30], [-.62, -.10, .25], [-.20, -.34, .20], [-.55, -.40, .13], [.68, -.08, .17], [.46, -.26, .11], [.02, .83, .10], [-.10, .02, .16]];
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { uN: { value: 0 }, uL: { value: vec(0, 0, 1) }, uM: { value: mares.map((a) => vec(...a)) }, uRojo: { value: 0 } },
    vertexShader: 'varying vec2 v;void main(){v=uv*2.-1.;vec3 p=(modelMatrix*vec4(position,1.)).xyz-cameraPosition;gl_Position=projectionMatrix*mat4(mat3(viewMatrix))*vec4(p,1.);gl_Position.z=gl_Position.w*.99999;}',
    fragmentShader: `varying vec2 v;uniform float uN,uRojo;uniform vec3 uL;uniform vec3 uM[12];${AZAR}
      float cra(vec2 p,float s){vec2 i=floor(p*s),f=fract(p*s);float o=0.;for(int a=-1;a<=1;a++)for(int b=-1;b<=1;b++){vec2 g=vec2(a,b);vec3 k=vec3(i+g,s);vec2 c=g+vec2(h1(k),h1(k+7.))-f;float r=.10+.34*pow(h1(k+3.),4.),d=length(c)/r;if(h1(k+11.)>.55)continue;o+=smoothstep(1.35,1.,d)*smoothstep(.72,1.,d)*.9-.55*smoothstep(1.,.55,d);}return o;}
      void main(){vec2 q=v*10.;float r2=dot(q,q);vec3 tinte=mix(vec3(1.,.985,.94),vec3(1.,.62,.36),uRojo);
        float halo=(.030*exp(-length(q)*.42)+.10*exp(-length(q)*1.3))*uN*(1.-smoothstep(8.,10.,length(q)));
        if(r2>1.){gl_FragColor=vec4(tinte*halo,0.);return;}
        vec3 n=vec3(q,sqrt(1.-r2));vec2 p=n.xy+(vec2(fb(n*5.),fb(n*5.+9.))-.5)*.16;float mar=0.;for(int i=0;i<12;i++)mar=max(mar,smoothstep(1.12,.66,length(p-uM[i].xy)/uM[i].z)*(.8+.2*fract(float(i)*.37)));
        float al=.94-.56*mar*(.62+.7*fb(n*9.))+.22*(fb(n*22.)-.5);vec2 ty=n.xy-vec2(-.12,-.72);float rl=length(ty),an=atan(ty.y,ty.x);al+=.17*pow(max(0.,fb(vec3(an*3.2,1.,2.))*1.5-.35),2.)*exp(-rl*1.7)*(1.-mar*.6)+.25*exp(-rl*rl*700.);
        float s=dot(n,uL);float rel=cra(n.xy*1.,6.)*.6+cra(n.xy+3.,13.)*.5+cra(n.xy+9.,27.)*.35;al*=1.+rel*mix(.05,.55,smoothstep(.55,.0,abs(s)))*(1.-.5*mar);
        float luz=smoothstep(-.02,.14,s+rel*.03)*mix(.72,1.,pow(max(s,0.),.5))+.010; // la cara oscura apenas se ve por la luz de la Tierra
        float bo=smoothstep(1.,.965,r2);gl_FragColor=vec4(tinte*(pow(al,1.7)*luz*.40*bo+halo*(1.-bo)),bo)*uN;gl_FragColor.a=bo*min(1.,uN*1.2)*mix(.45,1.,luz);}` }));
  m.frustumCulled = false; return m;
}

export class Cielo {
  constructor({ scene, renderer, sun, dome, post }) {
    Object.assign(this, { sun, dome, post, dirSol: vec(), dirLuna: vec(), ultLuz: 1, noche: 0, luzLuna: 0 });
    this.giro = new THREE.Group(); this.giro.matrixAutoUpdate = false; this.est = estrellas(); this.via = viaLactea(renderer); this.giro.add(this.via, this.est); this.lunaM = luna(); this.est.frustumCulled = this.via.frustumCulled = false;
    this.via.renderOrder = -9; this.est.renderOrder = -8; this.lunaM.renderOrder = -7; scene.add(this.giro, this.lunaM);
  }
  // tiempo: segundos de partida. Devuelve verdadero si hay que rehacer las sombras.
  poner(tiempo, camara, alto) {
    const h = horaDe(tiempo), dia = diaDe(tiempo), a = (h - 6) / 12 * Math.PI, el = this.dirSol.set(Math.cos(a), Math.sin(a), 0.34).normalize().y, g = Math.asin(el) * 180 / Math.PI, V = mezcla(g);
    const fase = Math.PI + (((dia * 2 + 3) % 7) - 3) * 0.16, b = a + fase; this.dirLuna.set(Math.cos(b), Math.sin(b), 0.52).normalize(); const N = this.noche = smooth(-5, -14, g), yL = this.dirLuna.y, ll = this.luzLuna = N * smooth(0.02, 0.35, yL);
    const deLuna = g < -7.5, D = deLuna ? this.dirLuna : this.dirSol; U.uSunDir.value.copy(D); if (deLuna && D.y < 0.12) U.uSunDir.value.y = 0.12, U.uSunDir.value.normalize();
    U.uFogCol.value.setRGB(...V[1].map((v, i) => v * (1 + ll * [0.9, 1.1, 1.4][i]))); U.uFogSun.value.setRGB(...V[2]); U.uCenit.value.set(...V[3]); U.uNube.value.set(...V[4]).multiplyScalar(1 + ll); U.uLuz.value.set(...V[5]).multiplyScalar(1 + 0.55 * ll); U.uSol.value = deLuna ? 0 : smooth(-3, 0.5, g);
    const f = deLuna ? 1.05 * ll : V[7]; this.sun.color.setRGB(...V[6]); this.sun.intensity = f; U.uSunCol.value.setRGB(...V[6]).multiplyScalar(f / 7.2); this.post.out.uniforms.uExp.value = V[8]; this.post.out.uniforms.uPen.value = 0.62 * N;
    if (N > 0) {
      const l = (h / 24 + 17 / 24) * 2 * Math.PI, la = -3 * Math.PI / 180, X = vec(-Math.sin(l), Math.cos(la) * Math.cos(l), Math.sin(la) * Math.cos(l)), Y = vec(Math.cos(l), Math.cos(la) * Math.sin(l), Math.sin(la) * Math.sin(l)); this.giro.matrix.makeBasis(X, Y, vec(0, Math.sin(la), -Math.cos(la))); this.giro.matrixWorldNeedsUpdate = true;
      this.est.material.uniforms.uN.value = N * (1 - 0.35 * ll); this.est.material.uniforms.uK.value = Math.max(1, alto / 420); this.via.material.uniforms.uN.value = N * (1 - 0.6 * ll);
      const m = this.lunaM, R = Math.tan(2.0 * Math.PI / 180) * 10; m.position.copy(camara.position).add(this.dirLuna); m.scale.setScalar(R); m.quaternion.setFromRotationMatrix(new THREE.Matrix4().lookAt(vec(), this.dirLuna, vec(0.25, 1, -0.35))); m.updateMatrixWorld();
      m.material.uniforms.uL.value.copy(this.dirSol).applyQuaternion(m.quaternion.clone().invert()); m.material.uniforms.uN.value = N; m.material.uniforms.uRojo.value = smooth(0.3, 0.02, yL);
    }
    this.dome.parent.environmentIntensity = 1.05 * (1 + 4.5 * N); // el mapa de entorno toma el cielo, que de noche es casi negro: sin esto suelo, troncos y brazos no se ven
    this.giro.visible = N > 0.01; this.lunaM.visible = N > 0.01 && yL > -0.03;
    const luz = U.uLuz.value.y; if (luz / this.ultLuz > 1.22 || luz / this.ultLuz < 0.82) { this.ultLuz = luz; this.dome.userData.entorno(); }
    return U.uSunDir.value;
  }
  apuntar(c) { const { sun } = this; sun.target.position.copy(c); sun.position.copy(c).addScaledVector(U.uSunDir.value, SHADOW_DEPTH / 2); sun.target.updateMatrixWorld(); sun.updateMatrixWorld(); }
}
