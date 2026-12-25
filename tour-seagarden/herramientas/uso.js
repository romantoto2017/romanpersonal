// prueba de uso real: paseo, toque, teclado, choque, botones. node uso.js sitio [movil]
const {chromium,devices}=require('playwright'),http=require('http'),fs=require('fs'),path=require('path'),assert=require('assert');const root=process.argv[2],movil=process.argv[3];
const T={'.html':'text/html','.js':'text/javascript','.json':'application/json','.webp':'image/webp','.jpg':'image/jpeg'};
http.createServer((q,r)=>{const f=path.join(root,q.url.split('?')[0].replace(/\/$/,'/index.html'));if(!fs.existsSync(f)){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':T[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r)}).listen(0,async function(){
const b=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']}),c=await b.newContext(movil?{...devices['iPhone 13'],deviceScaleFactor:1}:{viewport:{width:640,height:400}}),p=await c.newPage();
let mal=0;const ok=(n,x,d='')=>{console.log(x?'ok ':'MAL',n,d);if(!x)mal++};p.on('pageerror',e=>ok('sin errores',0,e.message));p.on('console',m=>m.type()==='error'&&ok('consola',0,m.text().slice(0,300)));
await p.goto(`http://localhost:${this.address().port}/`,{waitUntil:'commit'});await p.waitForFunction('window.casa&&casa.listo',{timeout:90000});
const E=()=>p.evaluate('({x:casa.x,y:casa.y,z:casa.z,yaw:casa.yaw,pit:casa.pit,modo:casa.modo,t:casa.t,fov:casa.fov})');
let a=await E();await p.waitForTimeout(2500);let d=await E();ok('el paseo avanza',d.t>a.t&&d.modo==='film',(d.t-a.t).toFixed(2));
await p.screenshot({path:`v3/uso_${movil?'m':'d'}0.png`});
// sin placa de video el dibujo tarda segundos: se omite y se prueba la logica con los mismos eventos
await p.evaluate('casa.r.render=()=>{}');await p.mouse.move(200,150);await p.mouse.move(210,150);if(movil)await p.touchscreen.tap(195,300);await p.waitForTimeout(400);
const tap=(x,y)=>movil?p.touchscreen.tap(x,y):p.mouse.click(x,y),W=movil?390:640,H=movil?664:400;
const quieto=async()=>{for(let i=0;i<60;i++){await p.waitForTimeout(500);if(!await p.evaluate('!!casa.ruta'))break}};
for(const[n,x,y]of[['Cocina',2.2,-1.95],['Dormitorio',.45,-.35],['Balcón',.98,1.6],['Ducha',-.8,-7.0]]){await p.evaluate('dispatchEvent(new Event("pointermove"))');await p.getByRole('button',{name:n,exact:true}).click({timeout:8000});await quieto();d=await E();ok('ir a '+n,Math.hypot(d.x-x,d.y-y)<.2,[d.x.toFixed(2),d.y.toFixed(2),d.z.toFixed(2)].join())}
await p.getByRole('button',{name:'Cocina',exact:true}).click();await quieto();a=await E();
await p.evaluate('casa.yaw=0;casa.pit=-.5');await p.waitForTimeout(300);await tap(W/2,H*.62);await p.waitForTimeout(200);ok('tocar el piso camina',await p.evaluate('!!casa.ruta'));await quieto();d=await E();ok('y llega a otro lado',Math.hypot(d.x-a.x,d.y-a.y)>.15,[d.x.toFixed(2),d.y.toFixed(2)].join());
if(!movil){a=await E();await p.mouse.move(400,200);await p.mouse.down();await p.mouse.move(300,200,{steps:5});await p.mouse.up();await p.waitForTimeout(300);d=await E();ok('arrastrar mira',Math.abs(d.yaw-a.yaw)>.1);
 await p.mouse.wheel(0,-500);await p.waitForTimeout(1500);d=await E();ok('rueda acerca',d.fov<64,d.fov);
 for(const k of['w','ArrowRight','s','a','d']){a=await E();await p.keyboard.down(k);await p.waitForTimeout(1500);await p.keyboard.up(k);d=await E();console.log('   tecla',k,Math.hypot(d.x-a.x,d.y-a.y).toFixed(2),(d.yaw-a.yaw).toFixed(2))}
 const fuera=await p.evaluate(async()=>{const{pisable}=await import('./plano.js');return !pisable(casa.x,casa.y)});ok('las teclas no atraviesan muebles',!fuera)}
await p.getByRole('button',{name:'Paseo automático'}).click();await p.waitForTimeout(500);ok('vuelve el paseo',(await E()).modo==='film');
const ch=await p.evaluate(async()=>{const{pisable,cerca}=await import('./plano.js');casa.quieto=true;const r=[];return r});
await p.evaluate('casa.quieto=false');const f=await p.evaluate(async()=>{const{cerca}=await import('./plano.js');const o=[];for(let i=0;i<2;i++)for(let k=0;k<400;k++){const q=casa.probar(i,k/400);const c=cerca(q[0],q[1]);const e=Math.hypot(c[0]-q[0],c[1]-q[1]);if(e>.09)o.push([i,k,q[0].toFixed(2),q[1].toFixed(2),e.toFixed(2)].join())}return o});ok('el paseo no cruza muebles',!f.length,f.filter((_,i)=>i%6==0).slice(0,12).join(' | '));
// los demas espacios: entrar por el boton, ir a un lugar, y el paseo pasa solo al siguiente
const ESP=await p.evaluate('casa.ESP');const listo=n=>p.waitForFunction(n=>casa.e===n&&!casa.cambio,n,{timeout:60000});
for(let i=1;i<ESP.length;i++){await p.evaluate('dispatchEvent(new Event("pointermove"))');await p.locator('#esp button').nth(i).click({timeout:8000});try{await listo(i)}catch{ok('entrar a '+ESP[i][1],0);continue}
  const L=await p.locator('#lug button').count();if(L>1){a=await E();await p.locator('#lug button').nth(L-1).click();await quieto();d=await E()}ok('entrar a '+ESP[i][1],L<2||Math.hypot(d.x-a.x,d.y-a.y)>.2||Math.abs(d.yaw-a.yaw)>.2,L+' lugares')}
await p.evaluate('dispatchEvent(new Event("pointermove"))');await p.locator('#esp button').nth(1).click();await listo(1);await p.locator('#play').click();await p.waitForTimeout(400);await p.evaluate('casa.t=1e3');try{await listo(2);ok('el paseo pasa al espacio siguiente',(await E()).modo==='film')}catch{ok('el paseo pasa al espacio siguiente',0)}
await p.evaluate('dispatchEvent(new Event("pointermove"))');await p.screenshot({path:`v3/uso_${movil?'m':'d'}1.png`,timeout:60000}).catch(()=>{});
await b.close();process.exit(mal?1:0)});
