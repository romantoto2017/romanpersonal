// Por donde se puede caminar (metros, vista desde arriba) y como ir de un punto a otro.
const C=.05;let X0=-1.9,Y0=-7.6,NX=122,NY=192,R=.13,esp=null,G;
const libre=[[-.12,.85,-7.05,-4.0],[0,3.57,-4.1,.5],[3.5,4.28,-2.02,.5],[-1.75,-.24,-7.45,-4.98]];
const pasos=[[-.45,.2,-6.17,-5.87],[1.06,1.22,.1,1.1]];            // vano del baño y del balcón, ya con margen
const balcon=[-.3,3.3,.68,1.78];
const tapado=[[1.93,4.3,-1.74,.26],[.93,2.84,-4.3,-3.70],[2.84,3.57,-4.3,-3.62],[0,1.0,.31,.5],[1.49,1.83,-.79,-.45],[1.42,1.98,-2.6,-2.08],[.27,.82,-2.58,-2.06],[3.5,4.28,-2.02,-1.6],
  [-1.75,-1.33,-6.68,-4.98],[-1.08,-.64,-5.68,-4.98],[-.95,-.24,-6.42,-6.33],[-1.75,-1.45,-7.45,-6.5],
  [-.32,.55,.68,1.12],[.62,.84,.78,1.28],[3.06,3.3,.82,1.42]]  // en el balcon la vista pasa por encima de asientos y mesita; solo frenan los respaldos y el aire;
const en=(b,x,y,r)=>x>b[0]+r&&x<b[1]-r&&y>b[2]+r&&y<b[3]-r;
const enCasa=(x,y)=>{
  if(pasos.some(b=>en(b,x,y,0)))return true;
  if(!libre.some(b=>en(b,x,y,R))&&!en(balcon,x,y,R)&&!(x>.13&&x<.72&&y>-4.4&&y<-3.6))return false;
  return Math.hypot(x-1.06,y+2.36)>.575+R&&!tapado.some(b=>en(b,x,y,-R))};
export const pisable=(x,y)=>esp?esp.libre.some(b=>en(b,x,y,R))&&!esp.tapado.some(b=>en(b,x,y,-R)):enCasa(x,y);
export function usar(E){ // null: el departamento
  esp=E;if(E){const f=(i,g)=>g(...E.libre.map(b=>b[i]));R=E.R;X0=f(0,Math.min);Y0=f(2,Math.min);NX=Math.ceil((f(1,Math.max)-X0)/C)+1;NY=Math.ceil((f(3,Math.max)-Y0)/C)+1}else{R=.13;X0=-1.9;Y0=-7.6;NX=122;NY=192}
  G=new Uint8Array(NX*NY);for(let j=0;j<NY;j++)for(let i=0;i<NX;i++)G[j*NX+i]=pisable(X0+i*C,Y0+j*C)}
export const limites=()=>[X0,X0+NX*C,Y0,Y0+NY*C];
usar(null);
const celda=(x,y)=>[Math.round((x-X0)/C),Math.round((y-Y0)/C)];
export function cerca(x,y,max=40){let m=null,d=max;for(let j=0;j<NY;j++)for(let i=0;i<NX;i++)if(G[j*NX+i]){const e=Math.hypot(X0+i*C-x,Y0+j*C-y);if(e<d){d=e;m=[X0+i*C,Y0+j*C]}}return m}
const recta=(a,b)=>{const n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/.02);for(let k=0;k<=n;k++)if(!pisable(a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n))return false;return true};
export function camino(a,b){
  a=cerca(...a);b=cerca(...b);if(!a||!b)return null;if(recta(a,b))return[a,b];
  const s=celda(...a),t=celda(...b),I=s[1]*NX+s[0],F=t[1]*NX+t[0],D=new Float32Array(NX*NY).fill(1e9),P=new Int32Array(NX*NY).fill(-1),Q=[I];D[I]=0;const vis=new Uint8Array(NX*NY);
  const f=n=>D[n]+Math.hypot(n%NX-t[0],(n/NX|0)-t[1]);
  while(Q.length){let k=0,m=f(Q[0]);for(let q=1;q<Q.length;q++){const e=f(Q[q]);if(e<m){m=e;k=q}}const c=Q.splice(k,1)[0];if(c===F)break;if(vis[c])continue;vis[c]=1;
    for(let y=-1;y<2;y++)for(let x=-1;x<2;x++){const n=c+y*NX+x;if((x||y)&&G[n]&&!vis[n]){const d=D[c]+Math.hypot(x,y);if(d<D[n]){D[n]=d;P[n]=c;Q.push(n)}}}}
  if(D[F]>1e8)return null;
  const r=[];for(let c=F;c>=0;c=P[c])r.unshift([X0+c%NX*C,Y0+(c/NX|0)*C]);
  const o=[r[0]];let i=0;while(i<r.length-1){let j=r.length-1;while(j>i+1&&!recta(r[i],r[j]))j--;o.push(r[j]);i=j}
  return o}
export const altura=(x,y)=>esp?Math.max(0,...esp.alt.filter(b=>en(b,x,y,0)).map(b=>b[4])):x>-.3&&y>.45?.05+.12*Math.max(0,1-Math.abs(y-.62)/.2):0;
