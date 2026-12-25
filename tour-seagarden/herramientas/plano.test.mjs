import assert from 'node:assert';import {readFileSync} from 'node:fs';
const {pisable,camino,cerca}=await import(process.argv[2]+'/plano.js');
const src=readFileSync(process.argv[2]+'/app.js','utf8');const L=eval(src.match(/const LUGARES=(\[\[.*?\]\]);/s)[1]),P=[...eval(src.match(/const PASEO=(\[\[.*?\]\]);/s)[1]),...eval(src.match(/const PASEO2=(\[\[.*?\]\]);/s)[1])];
const mapa=()=>{let s="";for(let y=1.9;y>-7.6;y-=.1){for(let x=-1.9;x<4.4;x+=.05)s+=pisable(x,y)?".":"#";s+=" "+y.toFixed(1)+"\n"}console.log(s)};if(process.argv[3])mapa();
for(const a of L)for(const b of L){const c=camino([a[1],a[2]],[b[1],b[2]]);assert(c,`sin camino ${a[0]} -> ${b[0]}`);const f=c.at(-1);if(Math.hypot(f[0]-b[1],f[1]-b[2])>.12)console.log('corre',b[0],f)}
for(const p of P)if(!pisable(p[0],p[1]))console.log('paseo pisa mueble',p.slice(0,3),cerca(p[0],p[1]));
for(const [n,x,y] of [['cama',3,-.7],['mesa',1.06,-2.36],['pared baño',-.2,-5],['fuera',2,2.5],['cocina',1.5,-4.1]])assert(!pisable(x,y),n);
