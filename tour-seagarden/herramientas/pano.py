import cv2,numpy as np
def refl(im,p,q,side):  # rellena lo que tapa la baranda con el paisaje vecino
    h,w=im.shape[:2];v,u=np.mgrid[0:h,0:w].astype(np.float32);p=np.array(p,float);d=np.array(q,float)-p;d/=np.linalg.norm(d);n=np.array([-d[1],d[0]])*side
    s=(u-p[0])*n[0]+(v-p[1])*n[1];mu=(u-2*s*n[0]).astype(np.float32);mv=(v-2*s*n[1]).astype(np.float32)
    r=cv2.remap(im,mu,mv,1,borderMode=cv2.BORDER_REFLECT);a=np.clip(s/14+.5,0,1)[...,None];return im*(1-a)+r*a
a=cv2.imread('ph/090.jpeg').astype(np.float32);b=cv2.imread('ph/091.jpeg').astype(np.float32);k=1.5
a=refl(a,(66*k,200*k),(66*k,900*k),1);a=refl(a,(60*k,338*k),(990*k,952*k),1)
b=refl(b,(1068*k,960*k),(1280*k,560*k),-1 if 0 else 1)
f=.66*1920
def d2p(az,el,yaw,pit,rol):
    x=np.cos(el)*np.sin(az-yaw);y=np.cos(el)*np.cos(az-yaw);z=np.sin(el)
    c,s=np.cos(pit),np.sin(pit);fw=y*c-z*s;up=y*s+z*c   # pit>0 = mira abajo
    fw=np.where(fw>.05,fw,np.nan);X,Y=f*x/fw,-f*up/fw;c,s=np.cos(rol),np.sin(rol);return 960+X*c-Y*s,720+X*s+Y*c
W,H=4096,2560;az=np.radians(np.linspace(-95,95,W))[None].repeat(H,0);el=np.radians(np.linspace(70,-50,H))[:,None].repeat(W,1)
R=np.radians
def samp(im,yaw,pit,rol,az,el):
    u,v=d2p(az,el,R(yaw),R(pit),R(rol));ok=np.isfinite(u);u=np.nan_to_num(u,nan=-9e3).astype(np.float32);v=np.nan_to_num(v,nan=-9e3).astype(np.float32)
    # el cielo se prolonga hacia arriba
    vv=np.where(v<6,6+np.minimum(-(v-6)*.12,60),v);m=ok&(u>4)&(u<1915)&(vv<1435)
    return cv2.remap(im,u,vv.astype(np.float32),cv2.INTER_AREA if 0 else 1,borderMode=cv2.BORDER_REPLICATE),m
# torre blanca: la foto corta los pisos de arriba; se repiten los reales (en tan(el) los pisos son equiespaciados)
Z=np.tan(el);px=(np.degrees(az)-13.6)*30;torre=(px>716)&(px<1210)   # px: columna del recorte medido, 30 px/grado
P=np.where(px<1047,np.interp(px,[757,820,890,985,1047],[22.75,23.35,24.45,25.6,26.3]),np.interp(px,[1047,1085,1135,1185],[26.1,25.55,25.0,24.4]))/1000
Zl=.118;TOPE=.118+6.7*P;pisos=torre&(Z>Zl)&(Z<TOPE);n=np.ceil((Z-Zl)/(6*P));Zb=np.where(pisos,Z-6*P*n,Z)
# detras del edificio de enfrente va paisaje, no el borde del edificio fotografiado
EI,ED=R(-25.2),R(23.4)
A,ma=samp(a,-54.6,16.2,0,np.where(az>EI,2*EI-az,az),el);B,mb=samp(b,48.2,20.5,-1.3,np.where(az<ED,2*ED-az,az),np.arctan(Zb))
ma&=az<EI+R(12);mb&=az>ED-R(16)
o=np.zeros((H,W,3),np.float32);o[ma]=A[ma];o[mb]=B[mb];m=ma|mb
# huecos: por fila, interpolar entre bordes
for j in range(H):
    ix=np.where(m[j])[0]
    if len(ix)>50:
        g=np.where(~m[j])[0]
        for c in range(3):
            row=cv2.blur(o[j,:,c][ix][None],(61,1))[0];o[j,g,c]=np.interp(g,ix,row)
        last=j
    else: o[j]=o[last]
r2=np.random.default_rng(3);n=np.zeros((H,W),np.float32);am=1
for k in range(6): n+=am*cv2.resize(r2.normal(size=(10*2**k,5*2**k)).astype(np.float32),(W,H),interpolation=2);am*=.55
cl=np.clip(.62+.22*n,0,1)[...,None];sky=np.array([238,214,190.])*(1-cl)+np.array([244,238,232.])*cl   # BGR: celeste con nubes
t=np.clip((el-R(11.5))/R(4),0,1)[...,None]
pre=torre&(Z>=TOPE)&(Z<TOPE+.4*P);o[pre]=np.where(px<1047,1,.86)[pre][:,None]*np.array([226,218,214.]);t[pisos|pre]=0;o=o*(1-t)+sky*t
cv2.imwrite('tex/pano.jpg',np.clip(o,0,255),[1,90]);cv2.imwrite('m3/p.jpg',cv2.resize(o,None,fx=.4,fy=.4,interpolation=3))
