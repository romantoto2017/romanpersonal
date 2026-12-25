import sys,numpy as np,cv2,json
sys.path.insert(0,'tools');from dn import dn
def relleno(a,v):  # completa lo no valido con el promedio cercano valido (piramide)
    if min(a.shape[:2])<=2 or v.all():return a
    h,w=v.shape;H,W=(h+1)//2,(w+1)//2;f=v.astype(np.float32);p=np.pad(a*f[...,None],((0,h%2),(0,w%2),(0,0)));q=np.pad(f,((0,h%2),(0,w%2)))
    S=p.reshape(H,2,W,2,3).sum((1,3));N=q.reshape(H,2,W,2).sum((1,3));b=relleno(S/np.maximum(N,1e-6)[...,None],N>0);up=cv2.resize(b,(W*2,H*2),interpolation=cv2.INTER_LINEAR)[:h,:w].reshape(h,w,3);return np.where(v[...,None],a,up)
def limpiar(a,m,chica):
    """a: luz cruda, m: texeles reales. Cada pieza se limpia sola para que no se contagien entre vecinas."""
    lit=m&(a.max(-1)>0);n,lab,st,_=cv2.connectedComponentsWithStats(m.astype(np.uint8),connectivity=8);out=np.zeros_like(a);P=24;c=0
    for i in range(1,n):  # 0 es el fondo
        x,y,w,h,ar=st[i];s=np.s_[y:y+h,x:x+w];k=lab[s]==i;v=np.pad(lit[s]&k,P)
        if min(w,h)>12 and ar/max(w,h)>8:   # el texel del borde puede asomar detras de la pared vecina
            e=v&cv2.erode(np.pad(k,P).astype(np.uint8),np.ones((3,3),np.uint8)).astype(bool);v=e if e.any() else v
        if not v.any():out[s][k]=.02;continue
        z=np.pad(a[s],((P,P),(P,P),(0,0)));b=relleno(z,v)
        fina=ar<300 or ar/max(w,h)<26
        if fina or ar<chica:   # promedio dentro de la pieza
            sg=8 if fina else 3;f=v.astype(np.float32);g=lambda q:cv2.GaussianBlur(q,(0,0),sg);t=g(f);b=np.where((t>1e-3)[...,None],g(z*f[...,None])/np.maximum(t,1e-3)[...,None],b)
        else:
            b0=b;b=dn(b).clip(0);c+=1;f=v.astype(np.float32);e=cv2.erode(f,np.ones((9,9)))>0   # OIDN a veces deja grano en piezas chicas u oscuras: se insiste con un suavizado previo
            for sg in(1.5,3,6):
                L=b.mean(-1)
                if e.sum()<50 or np.median(np.abs(L-cv2.GaussianBlur(L,(0,0),1.5))[e])<.01*L[e].mean():break
                g=lambda q:cv2.GaussianBlur(q,(0,0),sg);b=dn(np.where(v[...,None],g(b0*f[...,None])/np.maximum(g(f),1e-3)[...,None],b)).clip(0)
        out[s][k]=b[P:-P,P:-P][k]
    print('piezas',n,'con OIDN',c)
    _,l=cv2.distanceTransformWithLabels((~m).astype(np.uint8),cv2.DIST_L2,5,labelType=cv2.DIST_LABEL_PIXEL);t=np.zeros((l.max()+1,3),np.float32);t[l[m]]=out[m];return t[l]
if __name__=='__main__':
    R=int(sys.argv[1]);OUT=sys.argv[2];J={}
    for n in('sala','mueble','extra'):
        a=limpiar(np.load(f'rec/lm_{n}_{R}.npy').astype(np.float32)[...,:3],np.load(f'rec/ms_{n}_{R}.npy'),30000 if n=='extra' else 0)*np.array({'sala':[.95,1,1.09],'mueble':[.95,1,1.09],'extra':[.98,1,1.03]}[n],np.float32);s=float(min(np.percentile(a.max(-1),99.7),12));J[n]=round(s,3);x=np.clip(a/s,0,1);y=np.where(x<=.0031308,12.92*x,1.055*x**(1/2.4)-.055)*255+np.random.default_rng(1).uniform(-.5,.5,x.shape)
        cv2.imwrite(f'{OUT}/luz_{n}.webp',np.clip(y+.5,0,255).astype(np.uint8)[...,::-1],[cv2.IMWRITE_WEBP_QUALITY,97])
    json.dump(J,open(OUT+'/luz.json','w'));print(J)
