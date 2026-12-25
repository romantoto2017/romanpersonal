import sys,os,json;sys.path.insert(0,'tools')
from lib import *
import cv2
OUT=sys.argv[1];os.makedirs(OUT+'/img',exist_ok=True)
def normals(p):
    n=np.cross(p[1:-1,2:]-p[1:-1,:-2],p[2:,1:-1]-p[:-2,1:-1]);return n/(np.linalg.norm(n,axis=-1,keepdims=True)+1e-12)
def comps(base):
    n=base+'_ba' if os.path.exists(f'rec/{base}_ba/r.npz') else base
    r=load(n);grp=r.get('grp',np.zeros(len(r['ids']),int));out=[]
    for g in dict.fromkeys(grp.tolist()):
        ix=[k for k in range(len(grp)) if grp[k]==g];sid=f"{base}-{r['ids'][ix[0]]}"
        if len(ix)==1 and os.path.exists(f'rec/{sid}/r.npz'): out.append((sid,load(sid)))
        else: out.append((n,dict(ids=[r['ids'][k] for k in ix],**{q:r[q][ix] for q in('depth','conf','c2w','w2c','K','asp')})))
    return out
ALL={}
for base,gi,n,r in [(b,g,*c) for b in sys.argv[2:] for g,c in enumerate(comps(b))]:
    N=len(r['ids']);grp=np.full(N,gi);H,W=r['depth'][0].shape;asp=r['asp']
    M=[]
    for k in range(N):
        m=np.ones((H,W),bool);a=asp[k];g=img(n,r['ids'][k],W,H)
        x0=x1=y0=y1=0
        if abs(a-W/H)>.02:
            if a<1: x0=int(np.ceil((W-W*a)/2))+2
            else: y0=int(np.ceil((H-H/a)/2))+2
            if x0:m[:,:x0]=0;m[:,W-x0:]=0
            if y0:m[:y0]=0;m[H-y0:]=0
        R=int(.05*max(H,W))
        for sy in(0,1):
            for sx in(0,1):
                cy=y0+3 if sy==0 else H-1-y0-3;cx=x0+3 if sx==0 else W-1-x0-3
                if g[cy,cx].min()>243:   # rounded white corner baked in the upload
                    ff=np.zeros((H+2,W+2),np.uint8);sub=g.copy().astype(np.uint8)
                    cv2.floodFill(sub,ff,(cx,cy),(0,0,0),(6,)*3,(6,)*3,4|cv2.FLOODFILL_MASK_ONLY)
                    z=np.zeros((H,W),bool);ys=slice(0,y0+R) if sy==0 else slice(H-y0-R,H);xs=slice(0,x0+R) if sx==0 else slice(W-x0-R,W);z[ys,xs]=1
                    m&=~(cv2.dilate(ff[1:-1,1:-1],np.ones((5,5)))>0)|~z
        M.append(m)
    # up axis
    ups=-r['c2w'][:,:3,1];med=np.median(ups,0);med/=np.linalg.norm(med)
    good=ups@med>.94;up=ups[good].mean(0) if good.any() else med;up/=np.linalg.norm(up)
    ns=[]
    for k in range(N):
        q=normals(world(r,k,3)).reshape(-1,3);ns.append(q)
    ns=np.concatenate(ns)
    for th in(.94,.97,.985,.985):
        d=ns@up;s=np.sign(d);sel=np.abs(d)>th
        if sel.mean()>.02:up=(ns[sel]*s[sel,None]).mean(0);up/=np.linalg.norm(up)
    f=r['c2w'][0][:3,2];x=np.cross(f,up);x/=np.linalg.norm(x);A=np.stack([x,up,np.cross(x,up)]) # rows; -z = forward
    origin=r['c2w'][0][:3,3];S=1/np.median(r['depth'][0][M[0]])
    # exposure gains
    G=np.zeros((N,3))
    if N>1:
        rowsA=[];rowsB=[]
        ims=[np.log(cv2.GaussianBlur(img(n,i,W,H).astype(np.float32),(0,0),4)+4) for i in r['ids']]
        for a in range(N):
            p=world(r,a,4).reshape(-1,3);ca=ims[a][::4,::4].reshape(-1,3);ma=M[a][::4,::4].ravel()
            for b in range(N):
                if a==b or grp[a]!=grp[b]:continue
                q=p@r['w2c'][b][:3,:3].T+r['w2c'][b][:3,3];K=r['K'][b];z=np.where(q[:,2]>1e-3,q[:,2],1e9)
                u=(q[:,0]/z*K[0,0]+K[0,2]).astype(int);v=(q[:,1]/z*K[1,1]+K[1,2]).astype(int)
                g=(z<1e8)&(u>=0)&(v>=0)&(u<W)&(v<H)&ma;ix=np.where(g)[0]
                ix=ix[np.abs(r['depth'][b][v[ix],u[ix]]/z[ix]-1)<.05]
                cb=ims[b][v[ix],u[ix]];ok=(ca[ix].max(1)<np.log(235))&(cb.max(1)<np.log(235))
                if ok.sum()<150:continue
                w=np.sqrt(ok.sum());e=np.zeros(N);e[a]=w;e[b]=-w;rowsA.append(e);rowsB.append(np.median(ca[ix][ok]-cb[ok],0)*w)
        reg=np.eye(N)*3;AA=np.array(rowsA+list(reg));BB=np.array(rowsB+[[0,0,0]]*N);G=np.linalg.lstsq(AA,BB,rcond=None)[0]
        G=np.clip(G,-.8,.8)
    ys=np.concatenate([((world(r,k,4)-origin)@A.T*S)[...,1][M[k][::4,::4]] for k in range(N)]);floor=float(np.percentile(ys,1.5))
    cams=[]
    for k in range(N):
        d=r['depth'][k].copy();rad=5;ker=np.ones((rad,rad))
        lo=cv2.erode(d,ker);hi=cv2.dilate(d,ker);e=(hi/lo)>1.10
        d=np.where(e,np.where(d-lo<hi-d,lo,hi),d)                        # no flying pixels at silhouettes
        q=max(3,int(round(max(H,W)/504*2))|1);e=cv2.dilate(e.astype(np.uint8),ker)>0;d=np.where(e,cv2.erode(d,np.ones((q,q))),d)  # el borde del objeto se lleva 1 px de fondo: silueta limpia
        tw=min(504,W) if W>=H else round(min(504,H)*W/H/2)*2;th=round(tw*H/W)
        yi=((np.arange(th)+.5)*H/th).astype(int);xi=((np.arange(tw)+.5)*W/tw).astype(int)
        d=d[np.ix_(yi,xi)];m=M[k][np.ix_(yi,xi)];iv=1/d
        t=np.zeros_like(m)
        d2=np.abs(iv[:,2:]+iv[:,:-2]-2*iv[:,1:-1])/iv[:,1:-1];t[:,1:-1]|=d2>.035
        d2=np.abs(iv[2:]+iv[:-2]-2*iv[1:-1])/iv[1:-1];t[1:-1]|=d2>.035
        a,b=iv[m].min(),iv[m].max();q=np.clip((iv-a)/(b-a)*65535,0,65535).astype(np.uint16)
        B=np.where(m,np.where(t,128,255),0).astype(np.uint8)
        cv2.imwrite(f"{OUT}/img/{base}-{r['ids'][k]}-d.png",np.stack([B,(q&255).astype(np.uint8),(q>>8).astype(np.uint8)],-1),[cv2.IMWRITE_PNG_COMPRESSION,9])
        im=Image.open(f"rec/{n}/{r['ids'][k]}.png");L=1920/max(im.size);im=im.resize((round(im.width*min(1,L)),round(im.height*min(1,L))),Image.LANCZOS) if L<1 else im
        im.save(f"{OUT}/img/{base}-{r['ids'][k]}.jpg",quality=86,optimize=True,progressive=True)
        K=r['K'][k];R=A@r['c2w'][k][:3,:3];c=A@(r['c2w'][k][:3,3]-origin)*S
        ax=1-2*np.argmax(m[th//2])/tw;ay=1-2*np.argmax(m[:,tw//2])/th
        cams.append(dict(id=r['ids'][k],grp=gi,floor=round(floor,4),R=np.round(R,6).ravel().tolist(),c=np.round(c,5).tolist(),K=np.round([K[0,0]/W,K[1,1]/H,K[0,2]/W,K[1,2]/H],5).tolist(),inv=[float(a/S),float(b/S)],g=np.round(G[k],4).tolist(),dim=[tw,th],crop=[round(float(ax),3),round(float(ay),3)]))
    ALL.setdefault(base,[]).extend(cams)
    for i in r['ids']:
        t=Image.open(f'{OUT}/img/{base}-{i}.jpg');w,h=t.size;c=min(w,h*1.5)*.94;hh=c/1.5;t.crop((int((w-c)/2),int((h-hh)/2),int((w+c)/2),int((h+hh)/2))).resize((224,149),Image.LANCZOS).save(f'{OUT}/img/{base}-{i}-t.jpg',quality=80)
    print(n,N,'floor',round(floor,2),'up',up.round(3),'gain',np.abs(G).max().round(2),'mask',[round(float(m.mean()),2) for m in M],[c['c'] for c in cams][:6])

for b,c in ALL.items(): json.dump(dict(name=b,cams=c),open(f'{OUT}/img/{b}.json','w'))
