# relieve de telas, compartido por la malla (build.py) y por los mapas de normales (textures.py). Metros.
import numpy as np,cv2
def ruido(h,w,py,px,seed,oc=2):
    r=np.random.default_rng(seed);o=0
    for k in range(oc):o=o+.55**k*cv2.resize(r.normal(size=(int(py*2**k)+3,int(px*2**k)+3)).astype(np.float32),(w,h),interpolation=cv2.INTER_CUBIC)
    return o
LA,LB=2.38,2.58   # a: pies->cabecera, b: ventana<->placard
def edredon(h,w):
    """filas=b, columnas=a -> relleno, frunces grandes, frunces finos, distancia a la costura"""
    b,a=np.mgrid[0:h,0:w].astype(np.float32);a=a/(w-1)*LA;b=b/(h-1)*LB
    a=a+.012*ruido(h,w,5,5,1);b=b+.010*ruido(h,w,5,5,2);c=.485;r=.10
    i=np.floor((a+.27)/c);x=np.abs((a+.27)%c-c/2);cb=np.where(i<2,2*c,c);y=np.abs((b+.02+.31*(i==0))%cb-cb/2)   # en la caida los paños son el doble de largos
    qx,qy=x-c/2+r,y-cb/2+r;d=r-(np.hypot(np.maximum(qx,0),np.maximum(qy,0))+np.minimum(np.maximum(qx,qy),0));d=np.maximum(d,0)
    da,db=c/2-x,cb/2-y;w=lambda q,k:np.exp(-(q/k)**1.3)
    g=ruido(h,a.shape[1],7,46,3)*w(db,.10)+ruido(h,a.shape[1],46,7,4)*w(da,.10)+.45*ruido(h,a.shape[1],12,17,5)
    f=ruido(h,a.shape[1],16,120,6)*w(db,.055)+ruido(h,a.shape[1],120,16,7)*w(da,.055)+.35*ruido(h,a.shape[1],40,46,8)
    s=1-np.exp(-(d/.012)**2)
    return .036*(1-np.exp(-(d/.055)**1.1)),.0052*g*s,.0019*f*s,d
