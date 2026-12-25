// node video.js sitio salida anchoxalto fps parte/partes espacio [solo N cuadros]: cuadros del paseo de un espacio a JPG, sin menu, a paso fijo
const {chromium}=require('playwright'),http=require('http'),fs=require('fs'),path=require('path');
const [root,out,tam,fps_,pt,esp,max]=process.argv.slice(2),[w,h]=tam.split('x').map(Number),fps=+fps_,[k,n]=pt.split('/').map(Number);
const T={'.html':'text/html','.js':'text/javascript','.json':'application/json','.webp':'image/webp','.jpg':'image/jpeg'};fs.mkdirSync(out,{recursive:true});
http.createServer((q,r)=>{const f=path.join(root,q.url.split(/[?#]/)[0]);if(!fs.existsSync(f)){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':T[path.extname(f)]});fs.createReadStream(f).pipe(r)}).listen(0,async function(){
const b=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']}),p=await b.newPage({viewport:{width:320,height:180}});p.on('pageerror',e=>console.log('E',e.message));
await p.goto(`http://localhost:${this.address().port}/video.html#${esp}`,{waitUntil:'commit'});await p.waitForFunction('window.casa&&casa.listo',{timeout:170000});
const L=await p.evaluate(async([w,h])=>{casa.quieto=true;casa.r.domElement.style.display='none';casa.r.setPixelRatio(1);casa.r.setSize(w,h,false);const o=[];for(let i=0;i<casa.pistas(casa.e);i++)o.push(await casa.largo(casa.e,i));return o},[w,h]);
const F=[];L.forEach((T,i)=>{for(let j=0;j<Math.round(T*fps);j++)F.push([i,j/fps])});if(!k)fs.writeFileSync(out+'/pistas.json',JSON.stringify(L));console.log(esp,'segundos',L,'cuadros',F.length);
const t0=Date.now();let c=0,pista=-1;
for(let i=k;i<F.length&&(!max||c<+max);i+=n){const f=`${out}/${String(i).padStart(5,'0')}.jpg`;if(fs.existsSync(f))continue;const[a,t]=F[i];
  const u=await p.evaluate(async([a,t,nv,s])=>{if(nv)await casa.largo(casa.e,a);casa.paso(t,s);return casa.r.domElement.toDataURL('image/jpeg',.96)},[a,t,a!==pista,i/fps]);pista=a;fs.writeFileSync(f+'.tmp',Buffer.from(u.split(',')[1],'base64'));fs.renameSync(f+'.tmp',f);c++}
console.log('listo',esp,k,c,'cuadros',((Date.now()-t0)/c/1000).toFixed(2),'s c/u');await b.close();process.exit()});
