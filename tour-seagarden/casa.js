// Carga el modelo y sus materiales. Coordenadas del plano: x (tele -> cama), y (puerta -> ventana), z arriba.
import * as T from './three.module.min.js';
import {Reflector} from './Reflector.js';
export const v3=(x,y,z)=>new T.Vector3(x,z,-y);            // plano -> three
// centro y caja de cada captura de reflejos: ambiente, baño, balcón
const CASA=[[[1.9,-1.2,1.35],[-.12,-4.25,0],[4.28,.55,2.42]],[[-.85,-6.15,1.4],[-1.75,-7.45,0],[-.24,-4.98,2.42]],[[1.9,1.3,1.4],[-40,.68,-19],[40,40,40]]];
const PARCHE=s=>{
  s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vW;').replace('#include <project_vertex>','#include <project_vertex>\nvW=(modelMatrix*vec4(transformed,1.)).xyz;');
  s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vW;uniform vec3 sC,sA,sB,sL;')
  // reflejo corregido a la caja del ambiente
  .replace('#include <envmap_physical_pars_fragment>',T.ShaderChunk.envmap_physical_pars_fragment.replace('reflectVec = inverseTransformDirection( reflectVec, viewMatrix );',`reflectVec = inverseTransformDirection( reflectVec, viewMatrix );
   { vec3 a=(sB-vW)/reflectVec,b=(sA-vW)/reflectVec,m=max(a,b);float d=max(min(min(m.x,m.y),m.z),0.);reflectVec=normalize(vW+reflectVec*d-sC); }`))
  // luz precalculada + relieve segun de donde viene la ventana + reflejo atenuado en rincones
  .replace('#include <lights_fragment_maps>',`
   vec3 lm=texture2D(lightMap,vLightMapUv).rgb*lightMapIntensity;
   vec3 lw=normalize((viewMatrix*vec4(normalize(sL-vW)+vec3(0.,.35,0.),0.)).xyz);
   irradiance+=lm*clamp(1.+.95*(dot(normal,lw)-dot(nonPerturbedNormal,lw)),.35,1.7);
   #ifdef USE_ENVMAP
    float so=clamp(dot(lm,vec3(.3,.55,.15))*.9,0.,1.);
    radiance+=getIBLRadiance(geometryViewDir,geometryNormal,material.roughness)*mix(.25,1.,so);
   #endif`);
};
// agua: reflejo real con ondas; de frente se ve el fondo
const AGUA={name:'agua',uniforms:{color:{value:null},tDiffuse:{value:null},textureMatrix:{value:null},t:{value:0}},
  vertexShader:'uniform mat4 textureMatrix;varying vec4 vU;varying vec3 vP;void main(){vU=textureMatrix*vec4(position,1.);vP=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`uniform vec3 color;uniform sampler2D tDiffuse;uniform float t;varying vec4 vU;varying vec3 vP;
   vec2 o(vec2 p,vec2 d,float k,float v){return d*cos(dot(p,d)*k+t*v);}
   void main(){vec2 p=vP.xz;vec2 q=p+.25*vec2(sin(p.y*1.7+t*.4),cos(p.x*1.9-t*.3));vec2 n=o(q,vec2(.8,.6),7.,1.3)+o(q,vec2(-.5,.86),11.,1.7)*.7+o(q,vec2(.2,-.98),17.,2.1)*.45+o(q,vec2(-.95,-.3),23.,2.6)*.3;
    vec3 v=normalize(cameraPosition-vP),N=normalize(vec3(n.x*.012,1.,n.y*.012));float f=.03+.97*pow(1.-max(dot(v,N),0.),5.);
    vec4 u=vU;u.xy+=n*.011*u.w;vec3 r=texture2DProj(tDiffuse,u).rgb;gl_FragColor=vec4(mix(color*.12,r,clamp(f*1.25,0.,1.)),clamp(f*1.25+.16,0.,1.));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`};
let dentro=false;
function espejar(g,p){ // plano que refleja, en la pared, el techo o el agua
  const q=g.attributes.position,n=q.count,w=[];for(let i=0;i<n;i++)w.push(v3(q.getX(i)*p.s+p.lo[0],q.getY(i)*p.s+p.lo[1],q.getZ(i)*p.s+p.lo[2]));const b=new T.Box3().setFromPoints(w),c=b.getCenter(new T.Vector3()),s=b.getSize(new T.Vector3());
  const N=g.attributes.normal,d=v3(N.getX(0),N.getY(0),N.getZ(0)).round(),W=Math.abs(d.x)>.5?s.z:s.x,H=Math.abs(d.y)>.5?s.z:s.y,ag=p.mat==='agua',E=1024/Math.max(W,H);
  const e=new Reflector(n>8?new T.CircleGeometry(.5,72).scale(W,H,1):new T.PlaneGeometry(W,H),{textureWidth:ag?1024:Math.max(256,W*E|0),textureHeight:ag?1024:Math.max(256,H*E|0),color:{agua:0x2fb7c0,espejot:0x8d7a5e}[p.mat]??0x7b7e7d,multisample:4,...(ag?{shader:AGUA,clipBias:.001}:{})});
  e.position.copy(c).addScaledVector(d,.001);e.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),d);if(ag){e.material.transparent=true;e.material.depthWrite=false;e.renderOrder=1;e.agua=e.material.uniforms.t}
  const f=e.onBeforeRender;e.onBeforeRender=(...a)=>{if(dentro)return;dentro=true;try{f.apply(e,a)}finally{dentro=false}};return e}
export async function cargar(renderer,avance,dir='',total=PESO.total){
  let leido=0;
  const baja=async u=>{const r=await fetch(u);if(!r.ok)throw Error(u+' '+r.status);const rd=r.body.getReader(),p=[];for(;;){const{done,value}=await rd.read();if(done)break;p.push(value);leido+=value.length;avance(Math.min(leido/total,1))}return new Blob(p)};
  const tex=async(u,srgb)=>{const t=new T.Texture(await createImageBitmap(await baja(u),{imageOrientation:'flipY',colorSpaceConversion:'none',premultiplyAlpha:'none'}));t.flipY=false;if(srgb)t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());t.needsUpdate=true;return t};
  const [J,bin,luz0]=await Promise.all([baja(dir+'casa.json').then(b=>b.text()).then(JSON.parse),baja(dir+'geometria.json').then(b=>b.text()).then(t=>{const q=atob(JSON.parse(t)[0]),u=new Uint8Array(q.length);for(let i=0;i<q.length;i++)u[i]=q.charCodeAt(i);return new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()}),dir?null:baja('luz.json').then(b=>b.text()).then(JSON.parse)]);const SONDA=J.env??CASA,LW=v3(...(J.lw??[1.9,.9,1.5])),emi=J.emi??1,peso=dir?[1,1,1]:[1,.62,.66];
  const cola={},pide=(f,s)=>cola[f]??=tex('tex/'+f,s);
  const luz=luz0??J.luz,LM={};await Promise.all([...Object.keys(luz).map(async k=>{const t=await tex(`${dir}luz_${k}.webp`,true);t.channel=1;t.wrapS=t.wrapT=T.ClampToEdgeWrapping;t.anisotropy=1;LM[k]=t}),...Object.values(J.mats).flatMap(m=>[m.map&&pide(m.map,true),m.nrm&&pide(m.nrm,false)])]);
  const casa=new T.Group(),mats=[],vidrios=[],espejos=[];
  const U=SONDA.map(([c,a,b])=>({sC:{value:v3(...c)},sA:{value:v3(a[0],b[1],a[2])},sB:{value:v3(b[0],a[1],b[2])},sL:{value:LW}}));
  const cache={};
  for(const p of J.parts){
    const g=new T.BufferGeometry(),n=p.v[1],ib=new T.InterleavedBuffer(new Uint16Array(bin,p.v[0],n*12),12);
    g.setAttribute('position',new T.InterleavedBufferAttribute(ib,3,0,true));
    g.setAttribute('normal',new T.InterleavedBufferAttribute(new T.InterleavedBuffer(new Int8Array(bin,p.v[0],n*24),24),3,8,true));
    g.setAttribute('uv1',new T.InterleavedBufferAttribute(ib,2,6,true));g.setAttribute('uv',new T.InterleavedBufferAttribute(new T.InterleavedBuffer(new Float32Array(bin,p.v[0],n*6),6),2,4));
    g.setIndex(new T.BufferAttribute(p.i[2]?new Uint32Array(bin,p.i[0],p.i[1]):new Uint16Array(bin,p.i[0],p.i[1]),1));
    g.boundingBox=new T.Box3(new T.Vector3(),new T.Vector3(1,1,1));g.boundingSphere=new T.Sphere(new T.Vector3(.5,.5,.5),.87);
    const d=J.mats[p.mat];let m;
    if(p.g==='espejo'||p.g==='agua'){espejos.push(espejar(g,p));continue}
    const k=p.at+p.mat+p.reg;
    if(!(m=cache[k])){
      if(p.g==='fuera')m=new T.MeshBasicMaterial({map:await pide(d.map,true),side:T.DoubleSide,transparent:d.map.endsWith('.webp'),depthWrite:!d.map.endsWith('.webp')});
      else if(p.mat==='vidrio'){m=new T.MeshPhysicalMaterial({color:0xffffff,roughness:0,metalness:0,transparent:true,depthWrite:false,side:T.DoubleSide}),m.onBeforeCompile=s=>{ // casi invisible de frente, espejo al sesgo
        s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>','gl_FragColor=vec4(radiance,min(1.,.09+1.3*pow(1.-abs(dot(normal,geometryViewDir)),5.)));')}}
      else{
        m=new T.MeshPhysicalMaterial({color:new T.Color().setRGB(...(d.map?[1,1,1]:d.c),T.SRGBColorSpace),roughness:Math.max(d.r,.04),metalness:d.m,...(p.at?{lightMap:LM[p.at],lightMapIntensity:luz[p.at]*Math.PI*peso[p.reg]}:{})});
        m.specularIntensity=Math.min(1,d.s*2);
        if(d.map)m.map=await pide(d.map,true);if(d.nrm){m.normalMap=await pide(d.nrm,false);m.normalScale.setScalar(d.ns)}
        if(d.e){m.emissive.setRGB(...d.c,T.SRGBColorSpace);m.emissiveIntensity=Math.min(d.e,9)*emi}
        if(p.mat==='pantalla'){m.emissive.set(0xffffff);m.emissiveMap=m.map;m.emissiveIntensity=.55;m.color.setScalar(.25)}
        if(p.mat==='cristal'){m.transparent=true;m.opacity=.45;m.depthWrite=false;m.side=T.DoubleSide;m.lightMap=null}
        if(['ctela','blackout','cortina'].includes(p.mat))m.side=T.DoubleSide;
      }
      if(p.g==='fuera')m.color.setScalar(p.mat==='pano'?1.3:J.fondo??1);
      else{ if(m.lightMap){m.onBeforeCompile=s=>{Object.assign(s.uniforms,U[p.reg]);PARCHE(s)};m.customProgramCacheKey=()=>'casa'}m.userData.reg=p.reg;mats.push(m)}m.reg=p.reg;
      cache[k]=m}
    const o=new T.Mesh(g,m);o.matrixAutoUpdate=false;o.matrix.set(p.s,0,0,p.lo[0],0,0,p.s,p.lo[2],0,-p.s,0,-p.lo[1],0,0,0,1);o.name=p.mat;o.userData.g=p.g;
    if(m.transparent){if(p.mat==='vidrio')vidrios.push(m);o.renderOrder=p.mat==='vidrio'?2:3}
    casa.add(o)}
  return{casa,mats,vidrios,espejos,J,soltar(){casa.traverse(o=>{o.geometry?.dispose();o.material?.dispose()});Object.values(cola).forEach(async t=>(await t).dispose());Object.values(LM).forEach(t=>t.dispose());espejos.forEach(e=>{e.dispose();e.geometry.dispose()});this.nu?.forEach(e=>e.dispose())},sondas(scene){ // dos pasadas: la segunda ya ve los reflejos de la primera
    const pm=new T.PMREMGenerator(renderer),tm=renderer.toneMapping;renderer.toneMapping=T.NoToneMapping;let viejos=[];
    for(let k=0;k<2;k++){const nu=SONDA.map(([c])=>{const rt=new T.WebGLCubeRenderTarget(256,{type:T.HalfFloatType}),cc=new T.CubeCamera(.03,900,rt);cc.position.copy(v3(...c));cc.update(renderer,scene);const e=pm.fromCubemap(rt.texture);rt.dispose();return e});
      this.env=nu.map(e=>e.texture);for(const m of mats){m.envMap=nu[m.userData.reg].texture;m.needsUpdate=true}viejos.forEach(e=>e.dispose());viejos=this.nu=nu}
    pm.dispose();renderer.toneMapping=tm}};
}
export const PESO={total:16437333};
