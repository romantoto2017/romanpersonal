// Cielo, luz de entorno y sol. Lo usan la escena de los 11 pasos y el juego.
import * as THREE from 'three';
import { T, U, GLOB, FOG, vec } from './core.js';
import { SHADOW_SPAN, SHADOW_DEPTH } from './materials.js';

export function buildSky(scene, renderer) {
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
  scene.environmentIntensity = 1.05; scene.add(dome); return dome;
}

export function buildSun(scene) {
  const sun = new THREE.DirectionalLight(U.uSunCol.value, 7.2), tgt = vec(0, 5, -8); sun.target.position.copy(tgt); sun.position.copy(tgt).addScaledVector(U.uSunDir.value, SHADOW_DEPTH / 2);
  sun.castShadow = true; Object.assign(sun.shadow.camera, { left: -SHADOW_SPAN / 2, right: SHADOW_SPAN / 2, top: SHADOW_SPAN / 2, bottom: -SHADOW_SPAN / 2, near: 0.5, far: SHADOW_DEPTH }); sun.shadow.mapSize.set(T.shadow, T.shadow); sun.shadow.bias = -0.0003; sun.shadow.normalBias = 0.045;
  scene.add(sun, sun.target);
  return sun;
}
