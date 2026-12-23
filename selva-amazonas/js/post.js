// Posprocesado propio: GTAO (06), luz volumétrica (10), bloom (11), revelado final.
import * as THREE from 'three';
import { T, U, GLOB, FOG } from './core.js';
import { TX } from './bake.js';

const V = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); tri.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
const mesh = new THREE.Mesh(tri); mesh.frustumCulled = false; const sc = new THREE.Scene(); sc.add(mesh);
const mk = (frag, uniforms, extra = {}) => new THREE.ShaderMaterial({ vertexShader: V, fragmentShader: 'varying vec2 vUv;\n' + frag, uniforms, depthTest: false, depthWrite: false, toneMapped: false, ...extra });
const u = (value) => ({ value });
const DEPTH = /* glsl */`
uniform sampler2D tD;uniform mat4 uPI;uniform vec2 uPx;
vec3 vp(vec2 uv){vec4 h=uPI*vec4(uv*2.-1.,texture2D(tD,uv).r*2.-1.,1.);return h.xyz/h.w;}
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
`;

export class Post {
  constructor(renderer) {
    this.r = renderer; const com = { tD: u(null), uPI: u(new THREE.Matrix4()), uPx: u(new THREE.Vector2()) }; this.com = com;
    const hf = (o = {}) => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, ...o });
    this.main = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: T.msaa, depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedIntType) });
    this.aoA = hf(); this.aoB = hf(); this.volA = hf(); this.volB = hf(); this.comp = hf(); this.bl = Array.from({ length: 6 }, () => hf()); this.up = Array.from({ length: 5 }, () => hf());

    // 06 · GTAO: horizonte por rebanadas con integral analítica, normales reconstruidas desde la profundidad.
    this.ao = mk(DEPTH + /* glsl */`uniform float uFy;
      vec3 nrm(vec2 uv,vec3 p){vec3 l=p-vp(uv-vec2(uPx.x,0.)),r=vp(uv+vec2(uPx.x,0.))-p,d=p-vp(uv-vec2(0.,uPx.y)),t=vp(uv+vec2(0.,uPx.y))-p;
        return normalize(cross(abs(l.z)<abs(r.z)?l:r,abs(d.z)<abs(t.z)?d:t));}
      void main(){
        float z0=texture2D(tD,vUv).r;if(z0>=1.){gl_FragColor=vec4(1.);return;}
        vec3 p=vp(vUv),n=nrm(vUv,p),v=normalize(-p);float R=1.15,rad=min(R*uFy/-p.z*.5,.16),vis=0.;
        if(rad<uPx.y*1.5){gl_FragColor=vec4(1.,-p.z,0.,1.);return;}
        float j=ign(gl_FragCoord.xy),j2=fract(j*7.13+.37);
        for(int s=0;s<${T.ao[0]};s++){
          float phi=(float(s)+j)*3.14159265/${T.ao[0].toFixed(1)};vec2 o=vec2(cos(phi),sin(phi));
          vec3 sd=vec3(o,0.),od=sd-v*dot(sd,v),ax=normalize(cross(sd,v)),pn=n-ax*dot(n,ax);float pl=length(pn);
          float cn=clamp(dot(pn,v)/max(pl,1e-4),-1.,1.),na=sign(dot(od,pn))*acos(cn);
          float h[2];
          for(int k=0;k<2;k++){float sg=k==0?-1.:1.,lo=cos(na+sg*1.5707963),hc=lo;
            for(int i=0;i<${T.ao[1]};i++){float t=(float(i)+j2)/${T.ao[1].toFixed(1)};t=t*t+.012;vec2 uv=vUv+sg*o*t*rad*vec2(uPx.x/uPx.y,1.);
              if(uv.x<0.||uv.x>1.||uv.y<0.||uv.y>1.)continue;
              vec3 q=vp(uv)-p;float l=length(q),w=clamp(1.6-l/R*1.6,0.,1.);hc=max(hc,mix(lo,dot(q/l,v),w));}
            h[k]=acos(clamp(hc,-1.,1.));}
          float h1=-h[0],h2=h[1];h1=na+max(h1-na,-1.5707963);h2=na+min(h2-na,1.5707963);
          vis+=pl*.25*((cn+2.*h1*sin(na)-cos(2.*h1-na))+(cn+2.*h2*sin(na)-cos(2.*h2-na)));
        }
        gl_FragColor=vec4(clamp(vis/${T.ao[0].toFixed(1)},0.,1.),-p.z,0.,1.);
      }`, { ...com, uFy: u(1) });
    const blur = (chan) => mk(`uniform sampler2D tA;uniform vec2 uDir;void main(){vec4 c=texture2D(tA,vUv);float z=c.${chan === 'ao' ? 'y' : 'a'},W=1.;vec4 s=c;
      for(int i=-3;i<=3;i++){if(i==0)continue;vec4 q=texture2D(tA,vUv+uDir*float(i));float d=abs(q.${chan === 'ao' ? 'y' : 'a'}-z)/(${chan === 'ao' ? '.12+z*.025' : '.6+z*.08'});float w=exp(-float(i*i)*.12)*max(0.,1.-d);s+=q*w;W+=w;}
      gl_FragColor=s/W;gl_FragColor.${chan === 'ao' ? 'y' : 'a'}=z;}`, { tA: u(null), uDir: u(new THREE.Vector2()) });
    this.blurAO = blur('ao'); this.blurV = blur('vol');

    // 10 · Volumétrica: marcha del rayo contra el shadow map, así los haces nacen de los huecos reales del follaje.
    this.vol = mk(GLOB + FOG.replace(/cameraPosition/g, 'uCam') .replace('vec3 hazeCol', 'uniform vec3 uCam;\nvec3 hazeCol') + DEPTH + /* glsl */`
      uniform mat4 uVI,uShMat;uniform sampler2D uShMap,tZ;uniform vec4 uFall[3];
      void main(){
        vec3 p=vp(vUv);float z=-p.z;vec3 w=(uVI*vec4(p,1.)).xyz,rd=w-uCam;float D=min(length(rd),78.);rd=normalize(rd);
        float j=ign(gl_FragCoord.xy),dt=D/${T.vol.toFixed(1)},T0=1.;vec3 L=vec3(0.);
        float mu=dot(rd,uSunDir),g=.58,hg=(1.-g*g)/pow(1.+g*g-2.*g*mu,1.5)*.0796,ph=hg*.8+.07;vec3 sa=normalize(cross(uSunDir,vec3(0.,1.,0.))),sb=cross(sa,uSunDir);
        for(int i=0;i<${T.vol};i++){
          vec3 q=uCam+rd*(float(i)+j)*dt;if(q.y<-.1)break;
          float n=textureLod(tZ,q.xz*.018+vec2(q.y*.03+uTime*.004,uTime*.002),1.).x*.75+textureLod(tZ,q.zy*.035-uTime*.005,1.).y*.45;
          float d=.00075*smoothstep(3.,16.,(float(i)+j)*dt)*exp(-max(q.y,0.)*.03)*(.30+2.*smoothstep(.25,.95,n));
          for(int k=0;k<3;k++){vec3 e=(q-vec3(uFall[k].x,1.2,uFall[k].y))/vec3(uFall[k].z*1.4+2.2,3.6+4.*uFall[k].w,5.);d+=.0115*uFall[k].w*exp(-dot(e,e))*(.4+.9*n);}
          vec4 c=uShMat*vec4(q,1.);float s=1.;if(c.x>0.&&c.x<1.&&c.y>0.&&c.y<1.&&c.z<1.)s=step(c.z-.001,texture2D(uShMap,c.xy).r);
          // Los claros del dosel que queda fuera de cuadro: recortan la luz en haces a lo largo del sol.
          float o=textureLod(tZ,vec2(dot(q,sa),dot(q,sb))*.027+uTime*.0004,0.).x;s*=.12+2.5*smoothstep(.55,.69,o);
          vec3 S=uSunCol*s*ph*92.+vec3(.62,.72,.66)*.26*uLuz;float a=exp(-d*dt);L+=T0*(1.-a)*S;T0*=a;
        }
        gl_FragColor=vec4(dot(L,vec3(.3333)),L.r-L.b,T0,z);
      }`, { ...U, ...com, uCam: u(new THREE.Vector3()), uVI: u(new THREE.Matrix4()), tZ: u(null), uFall: u([new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4()]) });

    this.mix = mk(DEPTH + /* glsl */`uniform sampler2D tC,tAO,tV;uniform float uAO,uVol;uniform vec2 uHp;
      void main(){
        vec3 c=texture2D(tC,vUv).rgb;float d=texture2D(tD,vUv).r,z=-vp(vUv).z;
        // reescalado bilateral desde media resolución
        float ao=0.,W=0.;vec3 v=vec3(0.);float Wv=0.;
        for(int i=0;i<4;i++){vec2 o=(vec2(i&1,i>>1)-.5)*uHp;vec4 a=texture2D(tAO,vUv+o),q=texture2D(tV,vUv+o);
          float w=1./(.03+abs(a.y-z)/(1.+z*.05)),w2=1./(.05+abs(q.a-z)/(1.+z*.1));ao+=a.x*w;W+=w;v+=q.rgb*w2;Wv+=w2;}
        ao/=W;v/=Wv;
        float k=uAO*exp(-z*.016)*.92;if(d>=1.)k=0.;
        float lum=dot(c,vec3(.3,.6,.1));ao=pow(clamp(ao,0.,1.),1.25);
        c*=mix(vec3(1.),mix(vec3(ao),vec3(1.),clamp(lum*.35,0.,.5)),k);
        // v = (intensidad, cálido-frío, transmitancia)
        vec3 L=vec3(v.x+v.y*.5,v.x+v.y*.04,v.x-v.y*.5);
        c=mix(c,c*v.z+max(L,0.),uVol);
        gl_FragColor=vec4(c,1.);
      }`, { ...com, uAO: U.uAO, uVol: U.uVol, tC: u(this.main.texture), tAO: u(null), tV: u(null), uHp: u(new THREE.Vector2()) });

    // 11 · Bloom: cadena de mips 13 taps abajo, tienda 3x3 arriba.
    this.down = mk(`uniform sampler2D tA;uniform vec2 px;uniform float th;vec3 S(vec2 o){return min(texture2D(tA,vUv+o*px).rgb,vec3(40.));}
      void main(){vec3 a=S(vec2(-2,2)),b=S(vec2(0,2)),c=S(vec2(2,2)),d=S(vec2(-2,0)),e=S(vec2(0)),f=S(vec2(2,0)),g=S(vec2(-2,-2)),h=S(vec2(0,-2)),i=S(vec2(2,-2)),j=S(vec2(-1,1)),k=S(vec2(1,1)),l=S(vec2(-1,-1)),m=S(vec2(1,-1));
      vec3 o=e*.125+(a+c+g+i)*.03125+(b+d+f+h)*.0625+(j+k+l+m)*.125;
      if(th>0.){float q=max(o.r,max(o.g,o.b));float s=clamp(q-th+.5,0.,1.);s=s*s*.5;o*=max(s,q-th)/max(q,1e-4);}gl_FragColor=vec4(o,1.);}`, { tA: u(null), px: u(new THREE.Vector2()), th: u(0) });
    this.upm = mk(`uniform sampler2D tA,tB;uniform vec2 px;uniform float k;vec3 S(vec2 o){return texture2D(tA,vUv+o*px).rgb;}
      void main(){vec3 o=S(vec2(0))*4.+(S(vec2(-1,0))+S(vec2(1,0))+S(vec2(0,1))+S(vec2(0,-1)))*2.+S(vec2(-1,-1))+S(vec2(1,1))+S(vec2(-1,1))+S(vec2(1,-1));gl_FragColor=vec4(texture2D(tB,vUv).rgb+o/16.*k,1.);}`, { tA: u(null), tB: u(null), px: u(new THREE.Vector2()), k: u(0.85) });

    this.out = mk(/* glsl */`uniform sampler2D tC,tB;uniform vec2 uPx;uniform float uGlow,uExp,uTime,uFxaa,uLook,uPen;
      // AgX (Troy Sobotka), aproximación polinómica
      vec3 agx(vec3 c){
        const mat3 A=mat3(.856627153315983,.137318972929847,.11189821299995,.0951212405381588,.761241990602591,.0767994186031903,.0482516061458583,.101439036467562,.811302368396859);
        const mat3 B=mat3(1.1271005818144368,-.1413297634984383,-.14132976349843826,-.11060664309660323,1.157823702216272,-.11060664309660294,-.016493938717834573,-.016493938717834257,1.2519364065950405);
        const mat3 R1=mat3(.6274,.0691,.0164,.3293,.9195,.0880,.0433,.0113,.8956),R2=mat3(1.6605,-.1246,-.0182,-.5876,1.1329,-.1006,-.0728,-.0083,1.1187);
        c=A*(R1*c);c=clamp((log2(max(c,1e-10))+12.47393)/(4.026069+12.47393),0.,1.);
        vec3 x=c*c,y=x*x;c=15.5*y*x-40.14*y*c+31.96*y-6.868*x*c+.4298*x+.1191*c-.00232;
        float l=dot(c,vec3(.2126,.7152,.0722));c=pow(max(c,0.),vec3(1.44));l=dot(c,vec3(.2126,.7152,.0722));c=l+(c-l)*1.42;
        c=B*c;return clamp(R2*pow(max(c,0.),vec3(2.2)),0.,1.);
      }
      vec3 S(vec2 u){return texture2D(tC,u).rgb;}
      float lu(vec3 c){return dot(c/(1.+c),vec3(.3,.6,.1));}
      vec3 fx(vec2 u){vec3 m=S(u);float a=lu(S(u+uPx*vec2(-1,-1))),b=lu(S(u+uPx*vec2(1,-1))),c=lu(S(u+uPx*vec2(-1,1))),d=lu(S(u+uPx*vec2(1,1))),e=lu(m);
        float mn=min(e,min(min(a,b),min(c,d))),mx=max(e,max(max(a,b),max(c,d)));vec2 q=vec2(-((a+b)-(c+d)),(a+c)-(b+d));float r=1./(min(abs(q.x),abs(q.y))+max((a+b+c+d)*.03,.008));q=clamp(q*r,-6.,6.)*uPx;
        vec3 A=.5*(S(u+q*(-1./6.))+S(u+q*(1./6.))),B=A*.5+.25*(S(u-q*.5)+S(u+q*.5));float l=lu(B);return l<mn||l>mx?A:B;}
      void main(){
        vec3 c=fx(vUv);
        vec3 s=(S(vUv+vec2(uPx.x,0.))+S(vUv-vec2(uPx.x,0.))+S(vUv+vec2(0.,uPx.y))+S(vUv-vec2(0.,uPx.y)))*.25;c+=clamp((c-s)*.35,-c*.16,c*.16);
        c+=texture2D(tB,vUv).rgb*.085*uGlow;
        vec2 q=vUv-.5;c*=1.-dot(q,q)*.55;
        c*=uExp;if(uPen>0.){float l=dot(c,vec3(.25,.65,.10));c=mix(c,l*vec3(.70,.94,1.22),uPen*smoothstep(.55,.04,l));} // con poca luz el ojo casi no ve color
        c=agx(c);
        float n=fract(sin(dot(gl_FragCoord.xy+fract(uTime)*61.,vec2(12.9898,78.233)))*43758.5453)-.5;
        c=mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));
        gl_FragColor=vec4(c+n*.013,1.);
      }`, { tC: u(null), tB: u(null), uPx: com.uPx, uGlow: U.uGlow, uExp: u(1.5), uTime: U.uTime, uFxaa: u(1), uLook: u(0), uPen: u(0) });
  }

  size(w, h) {
    const hw = Math.max(2, Math.round(w * T.half)), hh = Math.max(2, Math.round(h * T.half)); this.w = w; this.h = h;
    this.main.setSize(w, h); this.comp.setSize(w, h); for (const t of [this.aoA, this.aoB, this.volA, this.volB]) t.setSize(hw, hh);
    let a = w, b = h; this.bl.forEach((t, i) => { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); t.setSize(a, b); if (i < 5) this.up[i].setSize(a, b); });
    this.com.uPx.value.set(1 / w, 1 / h); this.half = [1 / hw, 1 / hh]; this.mix.uniforms.uHp.value.set(1 / hw, 1 / hh);
  }
  pass(m, rt) { mesh.material = m; this.r.setRenderTarget(rt); this.r.render(sc, cam); }

  render(camera, particles) {
    const r = this.r, C = this.com, [hx, hy] = this.half, on = (k) => U[k].value > 0.002;
    C.tD.value = this.main.depthTexture; C.uPI.value.copy(camera.projectionMatrixInverse);
    if (on('uAO')) {
      this.ao.uniforms.uFy.value = camera.projectionMatrix.elements[5]; this.pass(this.ao, this.aoA); const b = this.blurAO.uniforms;
      b.tA.value = this.aoA.texture; b.uDir.value.set(hx, 0); this.pass(this.blurAO, this.aoB); b.tA.value = this.aoB.texture; b.uDir.value.set(0, hy); this.pass(this.blurAO, this.aoA);
    }
    if (on('uVol')) {
      const v = this.vol.uniforms; v.tZ.value = TX.noise; v.uCam.value.copy(camera.position); v.uVI.value.copy(camera.matrixWorld); this.pass(this.vol, this.volA); const b = this.blurV.uniforms;
      b.tA.value = this.volA.texture; b.uDir.value.set(hx, 0); this.pass(this.blurV, this.volB); b.tA.value = this.volB.texture; b.uDir.value.set(0, hy); this.pass(this.blurV, this.volA);
    }
    const light = !on('uAO') && !on('uVol') && !on('uPart'), src = light ? this.main : this.comp; // sin efectos se ahorra una pasada entera
    if (!light) { this.mix.uniforms.tC.value = this.main.texture; this.mix.uniforms.tAO.value = this.aoA.texture; this.mix.uniforms.tV.value = this.volA.texture; this.pass(this.mix, this.comp); }
    if (on('uPart')) {
      const p = particles.mat.uniforms; p.tD.value = this.main.depthTexture; p.uPI.value.copy(camera.projectionMatrixInverse); p.uRes.value.set(this.w, this.h);
      r.setRenderTarget(this.comp); const ac = r.autoClear; r.autoClear = false; r.render(particles.scene, camera); r.autoClear = ac;
    }
    if (on('uGlow') && T.bloom !== false) {
      const d = this.down.uniforms; let a = src; for (let i = 0; i < 6; i++) { d.tA.value = a.texture; d.px.value.set(1 / a.width, 1 / a.height); d.th.value = i ? 0 : 1.35; this.pass(this.down, this.bl[i]); a = this.bl[i]; }
      const q = this.upm.uniforms; for (let i = 4; i >= 0; i--) { q.tA.value = a.texture; q.tB.value = this.bl[i].texture; q.px.value.set(1 / a.width, 1 / a.height); this.pass(this.upm, this.up[i]); a = this.up[i]; }
      this.out.uniforms.tB.value = this.up[0].texture;
    }
    this.out.uniforms.tC.value = src.texture; this.pass(this.out, null);
  }
}

