import * as T from './three.module.min.js';
import {cargar,v3} from './casa.js';
import {pisable,camino,cerca,altura,usar,limites} from './plano.js';
import ESP from './esp.js';
const $=q=>document.querySelector(q),cv=$('#c'),OJO=1.52,rad=Math.PI/180;
const lerp=(a,b,t)=>a+(b-a)*t,clamp=T.MathUtils.clamp,suave=t=>t*t*t*(t*(t*6-15)+10);
// [nombre, x, y, a donde mira x,y,z]
let LUGARES=[['Entrada',.42,-6.5,.9,-2,1.15],['Cocina',2.2,-1.95,1.75,-4.2,1.15],['Mesa',2.45,-3.2,.7,-1.6,.95],['Dormitorio',.45,-.35,3.7,-1.2,.85],['Ventanal',1.35,-1.35,2.3,1.2,1.1],['Balcón',.98,1.6,3.1,1.0,.95],['Vista',2.4,1.62,4.2,9,.9],['Baño',-.42,-5.85,-1.6,-5.95,1.0],['Ducha',-.8,-7.0,-1.75,-7.1,1.35]];
// paseo: x,y,altura, mira x,y,z, segundos
const PASEO=[[.42,-6.6,1.5,.6,-3,1.2,0],[.42,-4.7,1.5,1.3,-2.2,1.0,5],[.75,-3.5,1.45,2.4,-1.4,.85,4],[1.7,-3.2,1.4,3.6,-.9,.9,5],[2.6,-2.95,1.35,3.6,-1.0,.95,4],[2.75,-2.6,1.35,2.2,-4.2,1.15,5],[2.6,-2.35,1.35,1.2,-4.2,1.05,5],[2.35,-1.95,1.35,.9,-2.3,.75,5],[1.95,-1.88,1.35,.5,-1.6,1.0,2.5],[1.62,-1.62,1.35,.1,-.9,1.3,3],[.7,-.9,1.3,3.2,-1.0,.8,5],[.75,-.1,1.25,3.8,-.8,.9,5],[1.14,-.35,1.4,1.3,1.6,.9,5],[1.14,.62,1.5,1.7,2.4,1.0,4],[1.0,1.55,1.45,3.0,1.0,.7,4],[1.5,1.6,1.4,3.6,4,1.0,5],[2.4,1.6,1.45,-3,9,1.3,6]];
const PASEO2=[[.40,-4.8,1.5,-.1,-6.0,1.2,0],[.30,-5.75,1.48,-1.3,-6.0,1.0,4],[-.38,-5.95,1.42,-1.7,-6.1,1.05,4],[-.72,-6.05,1.35,-.9,-4.9,.7,5],[-.80,-5.9,1.4,-1.0,-7.2,1.2,5]];
const DEPTO={lugares:LUGARES,paseos:[PASEO,PASEO2]},paseos=m=>m.J.paseo?[m.J.paseo]:DEPTO.paseos;
let r;try{r=new T.WebGLRenderer({canvas:cv,antialias:true,powerPreference:'high-performance'})}catch{falla('Este navegador no puede mostrar 3D. Probá con otro o activá la aceleración gráfica.');throw 0}
function falla(t){$('#msg').textContent=t;$('#msg').hidden=false;$('#hint').classList.add('gone')}
// AgX con mas contraste, como el procesado de una camara de telefono
{const k='color = agxDefaultContrastApprox( color );',c=T.ShaderChunk.tonemapping_pars_fragment;T.ShaderChunk.tonemapping_pars_fragment=c.replace(k,k+'color=pow(max(color,0.),vec3(1.32));color=max(mix(vec3(dot(color,vec3(.2126,.7152,.0722))),color,1.0),0.);')}
r.toneMapping=T.AgXToneMapping;r.toneMappingExposure=2.9;
const sc=new T.Scene(),cam=new T.PerspectiveCamera(66,1,.03,900);cam.rotation.order='YXZ';
const S={x:.42,y:-6.6,yaw:0,pit:0,vy:0,vp:0,fov:66,z:OJO,modo:'film',ruta:null,teclas:new Set,t:0,seg:0};window.casa=S;
let mundo,px=Math.min(devicePixelRatio,2);
const hacia=(x,y,z,a,b,c)=>[Math.atan2(-(a-x),b-y),Math.atan2(c-z,Math.hypot(a-x,b-y))];
const giro=(a,b)=>{let d=(b-a)%(2*Math.PI);return d>Math.PI?d-2*Math.PI:d<-Math.PI?d+2*Math.PI:d};
// aro que marca a donde se camina
const aro=new T.Mesh(new T.RingGeometry(.10,.125,48),new T.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.8,depthWrite:false,toneMapped:false}));aro.rotation.x=-Math.PI/2;aro.visible=false;aro.renderOrder=9;sc.add(aro);
function tam(){const w=innerWidth,h=innerHeight;r.setPixelRatio(px);r.setSize(w,h,false);cam.aspect=w/h}addEventListener('resize',tam);tam();
// ---- interfaz
let idle=0;const despierta=()=>{idle=performance.now();document.body.classList.remove('idle')};['pointermove','pointerdown','keydown'].forEach(e=>addEventListener(e,despierta,{passive:true}));
const nav=$('#lug'),nesp=$('#esp');const boton=(n,t,f)=>{const b=document.createElement('button');b.className='b';b.textContent=t;b.onclick=f;n.append(b)};
ESP.forEach((e,i)=>boton(nesp,e[1],()=>{if(S.e!==i||S.modo==='film'){tomar();entrar(i)}}));
function lugares(){nav.replaceChildren();nav.hidden=LUGARES.length<2;LUGARES.forEach((l,i)=>boton(nav,l[0],()=>ir(i)));[...nesp.children].forEach((b,k)=>{b.setAttribute('aria-current',k===S.e);if(k===S.e)nesp.scrollTo({left:b.offsetLeft-(nesp.clientWidth-b.offsetWidth)/2,behavior:S.listo?'smooth':'auto'})})}
// ---- espacios: se carga uno por vez y se tiene listo el que sigue
const mem=new Map;let pedido=0;
const traer=(i,av=()=>{})=>{let p=mem.get(i);if(!p){p=cargar(r,av,ESP[i][0],ESP[i][2]);mem.set(i,p);p.catch(()=>mem.delete(i))}return p};
async function poner(i){ // cambia la escena visible
  const m=await traer(i);if(mundo){sc.remove(mundo.casa,...mundo.espejos)}
  mundo=m;S.e=i;const f=!!m.J.paseo;m.solidos??=m.casa.children.filter(o=>o.userData.g!=='fuera'&&o.userData.g!=='vidrio');sc.add(m.casa,...m.espejos);
  usar(f?m.J:null);LUGARES=f?m.J.lugares:DEPTO.lugares;if(!m.env){m.espejos.forEach(e=>e.visible=false);m.sondas(sc);m.espejos.forEach(e=>e.visible=true)}
  for(const[k,p]of mem)if(k!==i&&k!==(i+1)%ESP.length){mem.delete(k);p.then(x=>x.soltar(),()=>{})}lugares()}
async function entrar(i){const n=++pedido;S.cambio=true;S.ruta=null;S.negro=1;$('#hint').classList.add('gone');
  const av=setTimeout(()=>{$('#msg').textContent='Cargando '+ESP[i][1]+'…';$('#msg').hidden=false},500);
  try{await Promise.all([traer(i),new Promise(f=>setTimeout(f,280))]);if(n!==pedido)return;await poner(i);if(n!==pedido)return;const l=LUGARES[0];[S.x,S.y]=cerca(l[1],l[2]);S.z=OJO+altura(S.x,S.y);[S.yaw,S.pit]=hacia(S.x,S.y,S.z,l[3],l[4],l[5]);S.vy=S.vp=0;marca(0);S.fov=S.fovT=66;$('#msg').hidden=true;S.cambio=false;S.negro=0}
  catch(e){console.error(e);if(n===pedido){falla('No se pudo cargar '+ESP[i][1]+'. Revisá la conexión y volvé a tocarlo.');S.cambio=false;S.negro=0}}finally{clearTimeout(av)}}
const marca=i=>[...nav.children].forEach((b,k)=>b.setAttribute('aria-current',k===i));
function modo(m){S.modo=m;document.body.classList.toggle('film',m==='film');$('#play').textContent=m==='film'?'Caminar yo':'Paseo automático';if(m==='film'){S.pista=0;S.t=0;S.ruta=null;marca(-1);armar(paseos(mundo)[0]);traer((S.e+1)%ESP.length).catch(()=>{})}else S.z0=S.z}
$('#play').onclick=()=>modo(S.modo==='film'?'libre':'film');
$('#full').onclick=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen?.().catch(()=>{});if(!document.fullscreenEnabled)$('#full').hidden=true;
function tomar(){if(S.modo==='film')modo('libre');$('#hint').classList.add('gone')}
function andar(p,mira){ // p: destino [x,y]
  const c=camino([S.x,S.y],p);if(!c)return false;c[0]=[S.x,S.y];let L=0;const d=[0];for(let i=1;i<c.length;i++)d.push(L+=Math.hypot(c[i][0]-c[i-1][0],c[i][1]-c[i-1][1]));
  S.ruta={c,d,L,t:0,T:clamp(L/1.35+.5,.9,7),y0:S.yaw,p0:S.pit,mira};if(matchMedia('(prefers-reduced-motion:reduce)').matches)S.ruta.t=S.ruta.T;return true}
function ir(i){tomar();const l=LUGARES[i],m=cerca(l[1],l[2]);marca(i);andar(m,hacia(...m,OJO+altura(...m),l[3],l[4],l[5]));S.fovT=66}
// ---- paseo: spline por los puntos
let sp;function armar(P){const c=(i)=>new T.CatmullRomCurve3(P.map(p=>new T.Vector3(p[i],p[i+1],p[i+2])),false,'centripetal');let t=0;sp={P,a:c(0),b:c(3),k:P.map(p=>t+=p[6]),T:t}}
function enPaseo(t){ // velocidad continua: tiempo -> parametro con interpolacion monotona entre puntos
  let i=0;while(i<sp.k.length-2&&t>sp.k[i+1])i++;const n=sp.P.length-1,h=sp.k.map((k,j)=>j?k-sp.k[j-1]:0),m=j=>j<=0||j>=n?0:2/(h[j]+h[j+1]),H=h[i+1],q=clamp((t-sp.k[i])/H,0,1),q2=q*q,q3=q2*q;
  const f=clamp((i*(2*q3-3*q2+1)+(q3-2*q2+q)*H*m(i)+(i+1)*(3*q2-2*q3)+(q3-q2)*H*m(i+1))/n,0,1);return[sp.a.getPoint(f),sp.b.getPoint(f)]}
S.probar=(i,f)=>{armar(paseos(mundo)[i]);const[A]=enPaseo(f*sp.T);return[A.x,A.y]};
function cuadroPaseo(dt){S.t+=dt;const[A,B]=enPaseo(S.t);
  S.x=A.x;S.y=A.y;S.z=A.z+altura(A.x,A.y);[S.yaw,S.pit]=hacia(A.x,A.y,A.z,B.x,B.y,B.z);
  const fin=sp.T-S.t;cv.style.opacity=S.listo?clamp(Math.min(S.t/.9,(fin+.1)/.9),0,1):1;
  if(fin<-.1)sigue()}
async function sigue(){ // termina un tramo: otro del mismo espacio o el espacio siguiente
  S.t=0;const P=paseos(mundo);if(++S.pista<P.length)return armar(P[S.pista]);
  const n=++pedido;S.pista=0;S.cambio=true;let i=S.e;for(let k=0;k<ESP.length;k++){i=(i+1)%ESP.length;try{await poner(i);break}catch(e){console.error(e)}}
  S.cambio=false;if(S.modo!=='film'||n!==pedido){S.negro=0;const l=LUGARES[0];[S.x,S.y]=cerca(l[1],l[2]);return}armar(paseos(mundo)[0]);cuadroPaseo(0);traer((i+1)%ESP.length).catch(()=>{})}
// ---- gestos
const ded=new Map;let mov=0,pinza=0,dorm=false;const ray=new T.Raycaster,m2=new T.Vector2;
function piso(e){cam.updateMatrixWorld();m2.set(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2);ray.setFromCamera(m2,cam);const o=ray.ray.origin,d=ray.ray.direction;
  const h=ray.intersectObjects(mundo.solidos,false)[0];let x,y;if(h){const n=h.point;x=n.x;y=-n.z}else{const t=-o.y/d.y;if(!(t>0))return null;x=o.x+d.x*t;y=-(o.z+d.z*t)}
  const L=limites();return cerca(clamp(x,L[0],L[1]),clamp(y,L[2],L[3]))}
cv.addEventListener('pointerdown',e=>{cv.setPointerCapture(e.pointerId);dorm=e.pointerType!=='mouse'&&S.dormido&&S.modo==='film';ded.set(e.pointerId,[e.clientX,e.clientY]);mov=ded.size>1?99:0;pinza=0;S.vy=S.vp=0});
cv.addEventListener('pointermove',e=>{const a=ded.get(e.pointerId);if(!a)return;const dx=e.clientX-a[0],dy=e.clientY-a[1];a[0]=e.clientX;a[1]=e.clientY;mov+=Math.abs(dx)+Math.abs(dy);
  if(ded.size===2){const[p,q]=[...ded.values()],d=Math.hypot(p[0]-q[0],p[1]-q[1]);if(pinza)S.fovT=clamp((S.fovT??66)*pinza/d,28,78);pinza=d;return}
  if(mov<6)return;tomar();if(S.ruta?.mira)S.ruta.mira=null;const k=cam.fov*rad/innerHeight;S.yaw+=dx*k;S.pit=clamp(S.pit+dy*k,-1.35,1.3);S.vy=dx*k*60;S.vp=dy*k*60;S.tm=performance.now()});
const suelta=e=>{if(!ded.delete(e.pointerId))return;if(performance.now()-(S.tm||0)>60)S.vy=S.vp=0;if(e.type==='pointerup'&&mov<6&&!dorm){tomar();const p=piso(e);if(p&&andar(p)){marca(-1);aro.position.copy(v3(p[0],p[1],altura(...p)+.02));aro.visible=true}}};
cv.addEventListener('pointerup',suelta);cv.addEventListener('pointercancel',suelta);
cv.addEventListener('wheel',e=>{e.preventDefault();tomar();S.fovT=clamp((S.fovT??66)*Math.exp(e.deltaY*.0011),28,78)},{passive:false});
const TK={ArrowUp:'w',ArrowDown:'s',ArrowLeft:'q',ArrowRight:'e',w:'w',a:'a',s:'s',d:'d',q:'q',e:'e'},tk=e=>TK[e.key]||TK[e.key.toLowerCase?.()];
addEventListener('keydown',e=>{if(e.ctrlKey||e.metaKey||e.altKey)return;const k=tk(e);if(k){tomar();S.ruta=null;aro.visible=false;S.teclas.add(k);e.preventDefault()}});addEventListener('keyup',e=>S.teclas.delete(tk(e)));addEventListener('blur',()=>S.teclas.clear());
let vx=0,vyy=0;
function cuadroLibre(dt){
  if(S.ruta){const q=S.ruta;q.t+=dt;const u=clamp(q.t/q.T,0,1),s=q.L*suave(u);let i=1;while(i<q.d.length-1&&q.d[i]<s)i++;const a=q.c[i-1],b=q.c[i]||a,g=q.d[i]-q.d[i-1]||1,w=clamp((s-q.d[i-1])/g,0,1);
    // esquinas redondeadas: la camara persigue al punto de la ruta
    const tx=lerp(a[0],b[0],w),ty=lerp(a[1],b[1],w),k=u<1?1-Math.exp(-dt*9):1-Math.exp(-dt*14);S.x=lerp(S.x,tx,k);S.y=lerp(S.y,ty,k);
    if(q.mira){const e=suave(clamp((q.t-.1)/(q.T-.1),0,1));S.yaw=q.y0+giro(q.y0,q.mira[0])*e;S.pit=lerp(q.p0,q.mira[1],e)}
    if(q.t>q.T+.5){S.ruta=null;aro.visible=false}}
  else{const K=S.teclas,f=K.has('w')-K.has('s'),l=K.has('d')-K.has('a'),n=Math.hypot(f,l)||1,V=1.5,sx=(-Math.sin(S.yaw)*f+Math.cos(S.yaw)*l)/n*V,sy=(Math.cos(S.yaw)*f+Math.sin(S.yaw)*l)/n*V,k=1-Math.exp(-dt*9);vx=lerp(vx,sx,k);vyy=lerp(vyy,sy,k);
    const nx=S.x+vx*dt,ny=S.y+vyy*dt,aca=pisable(S.x,S.y);if(pisable(nx,ny)||!aca&&(f||l)){if(!aca){const c=cerca(S.x,S.y);S.x=lerp(S.x,c[0],k);S.y=lerp(S.y,c[1],k)}else{S.x=nx;S.y=ny}}else if(pisable(nx,S.y))S.x=nx;else if(pisable(S.x,ny))S.y=ny;S.yaw+=(K.has('q')-K.has('e'))*1.5*dt}
  if(!ded.size){S.yaw+=S.vy*dt;S.pit=clamp(S.pit+S.vp*dt,-1.35,1.3);const k=Math.exp(-dt*5);S.vy*=k;S.vp*=k}
  S.z=lerp(S.z,OJO+altura(S.x,S.y),1-Math.exp(-dt*7))}
// ---- cuadro
let ant=0,lentos=0,cuantos=0;
function cuadro(now){requestAnimationFrame(cuadro);const real=(now-ant)/1000;ant=now;const dt=Math.min(real,.05);if(S.quieto)return;S.dormido=now-idle>3200&&!S.teclas.size;document.body.classList.toggle('idle',S.dormido&&S.modo==='film');
  if(!S.cambio)S.modo==='film'?cuadroPaseo(dt):cuadroLibre(dt);if(S.modo!=='film'){const o=+cv.style.opacity;cv.style.opacity=clamp(o+(S.negro?-1:1)*dt*4,0,1)}else if(S.cambio)cv.style.opacity=0;dibujar(dt);
  // si la placa no llega, baja la resolucion
  if(real<.3&&!document.hidden){cuantos++;if(real>.030)lentos++;if(cuantos>=50){if(lentos>28&&px>.75){px=Math.max(.75,px*.8);tam()}cuantos=lentos=0}}}
function dibujar(dt=1){S.fov=lerp(S.fov,S.fovT??66,1-Math.exp(-dt*8));cam.fov=cam.aspect<1?Math.min(2*Math.atan(Math.tan(S.fov*rad/2)*clamp(1.35-.35*cam.aspect,1,1.18))/rad,95):S.fov;cam.updateProjectionMatrix();
  cam.position.copy(v3(S.x,S.y,S.z));cam.rotation.set(S.pit,S.yaw,0);S.seg+=dt;mundo.espejos.forEach(e=>{e.visible=!!mundo.J.paseo||S.x<1.0&&S.y<-4.7;if(e.agua)e.agua.value=S.seg});if(!mundo.J.paseo){const e=mundo.env[S.y>.6?2:0];mundo.vidrios.forEach(m=>m.envMap=e)}else mundo.vidrios.forEach(m=>m.envMap=mundo.env[m.reg]);r.render(sc,cam)}
S.dibujar=dibujar;S.mirar=(x,y,z,a,b,c)=>{S.quieto=true;S.x=x;S.y=y;S.z=z;[S.yaw,S.pit]=hacia(x,y,z,a,b,c)};S.piso=piso;S.cam=cam;S.r=r;
S.poner=poner;S.ESP=ESP;const ini=Math.max(0,ESP.findIndex(e=>e[0]===location.hash.slice(1)+'/'));traer(ini,f=>$('#bar').style.transform=`scaleX(${f*.96})`).then(()=>poner(ini)).then(()=>{modo('film');cuadroPaseo(0);dibujar();$('#bar').style.transform='scaleX(1)';
  $('#load').classList.add('gone');S.listo=true;S.t=1;despierta();setTimeout(()=>$('#hint').classList.add('gone'),9000);ant=performance.now();requestAnimationFrame(cuadro)}).catch(e=>{console.error(e);$('#load').classList.add('gone');falla('No se pudo cargar la casa. Revisá la conexión y recargá la página.')});
