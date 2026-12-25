// Carga el modelo y sus materiales. Coordenadas del plano: x (tele -> cama), y (puerta -> ventana), z arriba.
import * as T from './three.module.min.js';
import {Reflector} from './Reflector.js';
export const v3=(x,y,z)=>new T.Vector3(x,z,-y);            // plano -> three
// centro y caja de cada captura de reflejos: ambiente, baño, balcón
const SONDA=[[[1.9,-1.2,1.35],[-.12,-4.25,0],[4.28,.55,2.42]],[[-.85,-6.15,1.4],[-1.75,-7.45,0],[-.24,-4.98,2.42]],[[1.9,1.3,1.4],[-40,.68,-19],[40,40,40]]];
const PARCHE=s=>{
  s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vW;').replace('#include <project_vertex>','#include <project_vertex>\nvW=(modelMatrix*vec4(transformed,1.)).xyz;');
  s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vW;uniform vec3 sC,sA,sB;')
  // reflejo corregido a la caja del ambiente
  .replace('#include <envmap_physical_pars_fragment>',T.ShaderChunk.envmap_physical_pars_fragment.replace('reflectVec = inverseTransformDirection( reflectVec, viewMatrix );',`reflectVec = inverseTransformDirection( reflectVec, viewMatrix );
   { vec3 a=(sB-vW)/reflectVec,b=(sA-vW)/reflectVec,m=max(a,b);float d=max(min(min(m.x,m.y),m.z),0.);reflectVec=normalize(vW+reflectVec*d-sC); }`))
  // luz precalculada + relieve segun de donde viene la ventana + reflejo atenuado en rincones
  .replace('#include <lights_fragment_maps>',`
   vec3 lm=texture2D(lightMap,vLightMapUv).rgb*lightMapIntensity;
   vec3 lw=normalize((viewMatrix*vec4(normalize(vec3(1.9,1.5,-.9)-vW)+vec3(0.,.35,0.),0.)).xyz);
   irradiance+=lm*clamp(1.+.95*(dot(normal,lw)-dot(nonPerturbedNormal,lw)),.35,1.7);
   #ifdef USE_ENVMAP
    float so=clamp(dot(lm,vec3(.3,.55,.15))*.9,0.,1.);
    radiance+=getIBLRadiance(geometryViewDir,geometryNormal,material.roughness)*mix(.25,1.,so);
   #endif`);
};
export async function cargar(renderer,avance){
  const total=PESO.total;let leido=0;
  const baja=async u=>{const r=await fetch(u);if(!r.ok)throw Error(u+' '+r.status);const rd=r.body.getReader(),p=[];for(;;){const{done,value}=await rd.read();if(done)break;p.push(value);leido+=value.length;avance(Math.min(leido/total,1))}return new Blob(p)};
  const tex=async(u,srgb)=>{const t=new T.Texture(await createImageBitmap(await baja(u),{imageOrientation:'flipY',colorSpaceConversion:'none',premultiplyAlpha:'none'}));t.flipY=false;if(srgb)t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());t.needsUpdate=true;return t};
  const [J,bin,luz]=await Promise.all([baja('casa.json').then(b=>b.text()).then(JSON.parse),baja('geometria.json').then(b=>b.text()).then(t=>{const q=atob(JSON.parse(t)[0]),u=new Uint8Array(q.length);for(let i=0;i<q.length;i++)u[i]=q.charCodeAt(i);return new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()}),baja('luz.json').then(b=>b.text()).then(JSON.parse)]);
  const cola={},pide=(f,s)=>cola[f]??=tex('tex/'+f,s);
  const LM={};await Promise.all([...Object.keys(luz).map(async k=>{const t=await tex(`luz_${k}.webp`,true);t.channel=1;t.wrapS=t.wrapT=T.ClampToEdgeWrapping;t.anisotropy=1;LM[k]=t}),...Object.values(J.mats).flatMap(m=>[m.map&&pide(m.map,true),m.nrm&&pide(m.nrm,false)])]);
  const casa=new T.Group(),mats=[],vidrios=[];let espejo;
  const U=SONDA.map(([c,a,b])=>({sC:{value:v3(...c)},sA:{value:v3(a[0],b[1],a[2])},sB:{value:v3(b[0],a[1],b[2])}}));
  const cache={};
  for(const p of J.parts){
    const g=new T.BufferGeometry(),n=p.v[1],ib=new T.InterleavedBuffer(new Uint16Array(bin,p.v[0],n*12),12);
    g.setAttribute('position',new T.InterleavedBufferAttribute(ib,3,0,true));
    g.setAttribute('normal',new T.InterleavedBufferAttribute(new T.InterleavedBuffer(new Int8Array(bin,p.v[0],n*24),24),3,8,true));
    g.setAttribute('uv1',new T.InterleavedBufferAttribute(ib,2,6,true));g.setAttribute('uv',new T.InterleavedBufferAttribute(new T.InterleavedBuffer(new Float32Array(bin,p.v[0],n*6),6),2,4));
    g.setIndex(new T.BufferAttribute(p.i[2]?new Uint32Array(bin,p.i[0],p.i[1]):new Uint16Array(bin,p.i[0],p.i[1]),1));
    g.boundingBox=new T.Box3(new T.Vector3(),new T.Vector3(1,1,1));g.boundingSphere=new T.Sphere(new T.Vector3(.5,.5,.5),.87);
    const d=J.mats[p.mat];let m;
    if(p.g==='espejo'){
      const q=g.attributes.position,w=[];for(let i=0;i<n;i++)w.push(v3(q.getX(i)*p.s+p.lo[0],q.getY(i)*p.s+p.lo[1],q.getZ(i)*p.s+p.lo[2]));const b=new T.Box3().setFromPoints(w),c=b.getCenter(new T.Vector3()),s=b.getSize(new T.Vector3());
      espejo=new Reflector(new T.PlaneGeometry(s.z,s.y),{textureWidth:1024,textureHeight:1024*s.y/s.z|0,color:0x7b7e7d,multisample:4});espejo.position.copy(c);espejo.position.x+=.001;espejo.rotation.y=Math.PI/2;continue}
    const k=p.at+p.mat+p.reg;
    if(!(m=cache[k])){
      if(p.g==='fuera')m=new T.MeshBasicMaterial({map:await pide(d.map,true),side:T.DoubleSide});
      else if(p.mat==='vidrio'){m=new T.MeshPhysicalMaterial({color:0xffffff,roughness:0,metalness:0,transparent:true,depthWrite:false,side:T.DoubleSide}),m.onBeforeCompile=s=>{ // casi invisible de frente, espejo al sesgo
        s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>','gl_FragColor=vec4(radiance,min(1.,.09+1.3*pow(1.-abs(dot(normal,geometryViewDir)),5.)));')}}
      else{
        m=new T.MeshPhysicalMaterial({color:new T.Color().setRGB(...(d.map?[1,1,1]:d.c),T.SRGBColorSpace),roughness:Math.max(d.r,.04),metalness:d.m,...(p.at?{lightMap:LM[p.at],lightMapIntensity:luz[p.at]*Math.PI*[1,.62,.66][p.reg]}:{})});
        m.specularIntensity=Math.min(1,d.s*2);
        if(d.map)m.map=await pide(d.map,true);if(d.nrm){m.normalMap=await pide(d.nrm,false);m.normalScale.setScalar(d.ns)}
        if(d.e){m.emissive.setRGB(...d.c,T.SRGBColorSpace);m.emissiveIntensity=Math.min(d.e,9)}
        if(p.mat==='pantalla'){m.emissive.set(0xffffff);m.emissiveMap=m.map;m.emissiveIntensity=.55;m.color.setScalar(.25)}
        if(p.mat==='cristal'){m.transparent=true;m.opacity=.45;m.depthWrite=false;m.side=T.DoubleSide;m.lightMap=null}
        if(['ctela','blackout','cortina'].includes(p.mat))m.side=T.DoubleSide;
      }
      if(p.g==='fuera')m.color.setScalar(p.mat==='pano'?1.3:1.0);
      else{ if(m.lightMap){m.onBeforeCompile=s=>{Object.assign(s.uniforms,U[p.reg]);PARCHE(s)};m.customProgramCacheKey=()=>'casa'}m.userData.reg=p.reg;mats.push(m)}
      cache[k]=m}
    const o=new T.Mesh(g,m);o.matrixAutoUpdate=false;o.matrix.set(p.s,0,0,p.lo[0],0,0,p.s,p.lo[2],0,-p.s,0,-p.lo[1],0,0,0,1);o.name=p.mat;o.userData.g=p.g;
    if(m.transparent){if(p.mat==='vidrio')vidrios.push(m);o.renderOrder=p.mat==='vidrio'?2:3}
    casa.add(o)}
  return{casa,mats,vidrios,espejo,sondas(scene){ // dos pasadas: la segunda ya ve los reflejos de la primera
    const pm=new T.PMREMGenerator(renderer),tm=renderer.toneMapping;renderer.toneMapping=T.NoToneMapping;let viejos=[];
    for(let k=0;k<2;k++){const nu=SONDA.map(([c])=>{const rt=new T.WebGLCubeRenderTarget(256,{type:T.HalfFloatType}),cc=new T.CubeCamera(.03,900,rt);cc.position.copy(v3(...c));cc.update(renderer,scene);const e=pm.fromCubemap(rt.texture);rt.dispose();return e});
      this.env=nu.map(e=>e.texture);for(const m of mats){m.envMap=nu[m.userData.reg].texture;m.needsUpdate=true}viejos.forEach(e=>e.dispose());viejos=nu}
    pm.dispose();renderer.toneMapping=tm}};
}
export const PESO={total:17502524};
