// node espacios.test.mjs <sitio>: en cada espacio se llega a todos los lugares y el paseo no cruza muebles
import fs from 'fs';import path from 'path';import assert from 'assert';import {pathToFileURL as u} from 'url';
const S=path.resolve(process.argv[2]),{usar,cerca,camino,pisable}=await import(u(S+'/plano.js')),{CatmullRomCurve3:K,Vector3:V}=await import(u(S+'/three.module.min.js')),ESP=(await import(u(S+'/esp.js'))).default;let mal=0;
for(const[d,n]of ESP){if(!d)continue;const J=JSON.parse(fs.readFileSync(`${S}/${d}casa.json`));usar(J);const E=[],o=cerca(J.lugares[0][1],J.lugares[0][2]);let ms=0;
  for(const l of J.lugares){const q=cerca(l[1],l[2]);if(!q||Math.hypot(q[0]-l[1],q[1]-l[2])>.3)E.push(l[0]+' lejos '+q);const t=performance.now(),c=q&&camino(o,q);ms=Math.max(ms,performance.now()-t);if(!c)E.push('no llega a '+l[0])}
  const c=new K(J.paseo.map(p=>new V(...p)),false,'centripetal');let v='';for(let i=0;i<=400;i++){const p=c.getPoint(i/400),q=cerca(p.x,p.y),e=q?Math.hypot(q[0]-p.x,q[1]-p.y):9;if(e>.12){const k=p.x.toFixed(1)+','+p.y.toFixed(1);if(k!==v)E.push('paseo '+(v=k)+' a '+e.toFixed(2))}}
  console.log(E.length?'MAL':'ok ',n,ms.toFixed(0)+' ms',E.join(' | '));mal+=E.length}
process.exit(mal?1:0)
