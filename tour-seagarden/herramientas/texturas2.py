# texturas de los espacios comunes -> tex/
import sys;sys.path.insert(0,'tools')
import re,numpy as np,cv2,math
src=open('tools/textures.py').read();exec(src[:src.index('# --- piso')])          # reusa fbm, nmap, save, mix, sm
s2=src[src.index('def woodgrain'):];exec(s2[:s2.index('g=np.zeros')])
ph=lambda n:cv2.imread(f'ph/{n:03d}.jpeg')
def tablas(nm,l,d,n,largos,junta,S=1024,ring=.8,var=.07,oscuro=.42,ancho=2.4):
    """tablas a lo largo de v; n a lo ancho, 'largos' por fila"""
    r=np.random.default_rng(len(nm)*7+n);g=np.zeros((S,S,3));H=np.zeros((S,S),np.float32);B=[woodgrain(S,S,400+k*9+n,l,d,ring) for k in range(3)];pw=S/n;L=S//largos
    for i in range(n):
        a,b=round(i*pw),round((i+1)*pw);off=int(r.integers(0,S)) if largos>1 else 0
        for j in range(largos):
            rows=(np.arange(L)+off+j*L)%S;c,t=B[r.integers(3)];co=(np.arange(b-a)+r.integers(0,S))%S;sr=(np.arange(L)+r.integers(0,S))%S;p=c[np.ix_(sr,co)]*(1+r.normal()*var)
            e=np.minimum(np.arange(b-a),np.arange(b-a)[::-1]);e2=np.minimum(np.arange(L),np.arange(L)[::-1]);gr=sm(0,ancho,e+.3)[None]*(sm(0,ancho,e2+.3)[:,None] if largos>1 else 1)
            g[np.ix_(rows,np.arange(a,b))]=p*(oscuro+(1-oscuro)*gr[...,None]);H[np.ix_(rows,np.arange(a,b))]=-t[np.ix_(sr,co)]*.4+gr*2.2
    save(g,nm);nmap(H,junta,nm+'_n')
tablas('vinilo',(164,122,88),(112,78,54),8,2,.35,2048)            # piso gimnasio y juegos (1.5 m)
tablas('cedro',(172,136,106),(118,86,64),8,1,.8,ancho=5)             # tablas del spa (horizontal: uv girada)
tablas('nogal',(84,58,48),(48,31,26),2,1,.12,ring=.5,var=.03,oscuro=.6)
tablas('rlam',(206,166,118),(168,124,80),2,1,.12,ring=.5,var=.03,oscuro=.7)  # panel de roble
S=1024;V,U=np.mgrid[0:S,0:S]/S
def losas(nm,base,amp,nx,ny,junta,seed,vetas=0,Q=1024,rel=.25,jw=.0022):
    v,u=np.mgrid[0:Q,0:Q]/Q;c=np.ones((Q,Q,3))*np.array(base,float);n=fbm(Q,Q,3,3,6,seed,.62);c+=n[...,None]*amp
    if vetas:c+=(fbm(Q,Q,40,1,5,seed+3,.7)*vetas)[...,None]*np.array([1,1,.95])
    du=np.abs((u*nx+.5)%1-.5)/nx;dv=np.abs((v*ny+.5)%1-.5)/ny;j=np.minimum(du,dv)<jw;ix=(u*nx).astype(int)+7*(v*ny).astype(int);c+=np.random.default_rng(seed).normal(size=nx*ny*8+8)[ix][...,None]*amp*.5
    c[j]=junta;save(c,nm);h=n*.4;h[j]-=2.5;nmap(h.astype(np.float32),rel,nm+'_n')
losas('cemento',(126,122,118),9,1,1,(116,112,108),21,jw=0)           # revestimiento gris de la pileta
losas('losagris',(112,108,110),7,2,2,(78,75,76),22)                   # piso de pileta 1.8 m
losas('travert',(196,186,172),3,2,1,(168,158,146),23,vetas=9)         # porcelanato veteado
losas('losalobby',(178,172,166),12,1,1,(150,145,140),24,jw=.001)
losas('pizarra',(44,50,56),5,1,1,(30,34,38),25,jw=0)
losas('venecita',(120,212,214),4,3,3,(104,190,194),26,jw=.0025)
# marmol con vetas doradas del lavadero: el de la casa, tenido
m=cv2.imread('tex/marble2.jpg').astype(np.float32);d=np.clip((225-m.mean(-1))/90,0,1)[...,None];m=m*(1-d*.5)+np.array([128,160,190.])*d*.5+6
k=m.shape[0]
for a in range(0,k,k//2):m[a:a+3]=(172,178,182);m[:,a:a+3]=(172,178,182)
cv2.imwrite('tex/marbleoro.jpg',np.clip(m,0,255),[1,90])
# azulejos verdes en damero de pares (basket weave irregular)
Q=1024;c=np.zeros((Q,Q,3));h=np.zeros((Q,Q),np.float32);r=np.random.default_rng(5);n=8;q=Q//n
c[:]=(120,128,112);nb=fbm(Q,Q,6,6,4,31)
def az(x0,y0,x1,y1):
    b=np.array([(16,30,20),(26,48,26),(34,62,30),(20,36,26),(12,22,16)][r.integers(5)],float)*(1+r.normal()*.1)
    c[y0+2:y1-2,x0+2:x1-2]=b+nb[y0+2:y1-2,x0+2:x1-2,None]*5;yy,xx=np.mgrid[y0+2:y1-2,x0+2:x1-2];e=np.minimum(np.minimum(xx-x0-2,x1-3-xx),np.minimum(yy-y0-2,y1-3-yy));h[y0+2:y1-2,x0+2:x1-2]=np.clip(e/6,0,1)*3+r.normal()*0
for i in range(0,n,2):
    for j in range(0,n,2):
        if (i//2+j//2)%2:az(i*q,j*q,(i+1)*q,(j+2)*q);az((i+1)*q,j*q,(i+2)*q,(j+2)*q)
        else:az(i*q,j*q,(i+2)*q,(j+1)*q);az(i*q,(j+1)*q,(i+2)*q,(j+2)*q)
save(c,'verde');nmap(h+nb*.25,.35,'verde_n')
# alfombra del cine: rayitas claras cortadas sobre topo
r=np.random.default_rng(8);n=64;q=Q//n;c=np.ones((Q,Q,3))*np.array([92,86,80.]);h=np.zeros((Q,Q),np.float32)
for i in range(n):
    y=0
    while y<Q:
        l=int(r.integers(10,46));s=int(r.integers(4,16))
        if r.random()<.72:c[y:min(y+l,Q),i*q+3:i*q+q-3]=np.array([186,178,166])*(1+r.normal()*.07);h[y:min(y+l,Q),i*q+3:i*q+q-3]=1
        y+=l+s
ng=fbm(Q,Q,200,200,2,3)[...,None];c=c*(1+ng*.07);save(cv2.GaussianBlur(c,(0,0),1),'alfcine');nmap(cv2.GaussianBlur(h,(0,0),1.5)+ng[...,0]*.3,.8,'alfcine_n')
def trama(nm,a,b,n,s=.5,Q=512):
    v,u=np.mgrid[0:Q,0:Q]/Q*n;k=((np.floor(u)+np.floor(v))%2)[...,None];f=np.maximum(np.abs(np.sin(u*np.pi)),0)*np.abs(np.sin(v*np.pi));c=(np.array(a)*k+np.array(b)*(1-k))*(.55+.45*f[...,None])*(1+fbm(Q,Q,60,60,2,n)[...,None]*.04);save(c,nm);nmap((f*3).astype(np.float32),s,nm+'_n')
trama('alflobby',(196,188,178),(150,142,134),24);trama('yute',(206,176,138),(176,146,110),20);trama('ratan',(226,222,214),(42,40,42),10,.7);trama('soga',(178,150,108),(150,122,84),6)
v,u=np.mgrid[0:512,0:512]/512;f=np.abs(np.sin(u*np.pi*2+v*np.pi*16));c=np.ones((512,512,3))*np.array([176,146,100])*(.5+.5*f[...,None]);save(c,'cuerda');nmap((f*3).astype(np.float32),.9,'cuerda_n')
trama('malla',(52,108,88),(34,84,68),40,.4)
# corteza de lena, cortes
v,u=np.mgrid[0:256,0:256]/256-.5;rr=np.hypot(u,v);c=mix((206,168,118),(150,108,68),np.clip(.5+.5*np.sin(rr*95+fbm(256,256,3,3,3,2)*1.4),0,1)*.6);c[rr>.43]=(70,50,38);save(c,'corte')
# torre: 22 pisos con losas claras, ventanas oscuras y balcones
Q=2048;c=np.ones((Q,Q,3))*np.array([168,152,140.]);P=22;ph_=Q/P;r=np.random.default_rng(4)
for p in range(P):
    y=int(p*ph_);c[y:y+int(ph_*.36)]=(214,206,196)
    for k in range(16):
        x=int(k*Q/16);w=int(Q/16);c[y+int(ph_*.36):y+int(ph_),x+8:x+int(w*(.74 if k%3 else .5))]=np.array([52,60,68])+r.normal()*12
        c[y+int(ph_*.36):y+int(ph_),x+int(w*.36):x+int(w*.36)+4]=(30,30,32)
    c[y+int(ph_*.36):y+int(ph_*.46)]*=.7
save(c,'torre')
# ---------------- recortes de fotos (no van al repo)
f0=ph(0);T=f0[0:372,0:1010];cv2.imwrite('tex/f_pinos.jpg',cv2.resize(np.hstack([T,T[:,::-1]]),(4096,754),interpolation=cv2.INTER_CUBIC),[1,88])
f=ph(50);g=ph(47);z=lambda i,x0,y0,x1,y1:cv2.resize(i[y0:y1,x0:x1],(int((x1-x0)*512/(y1-y0)),512),interpolation=cv2.INTER_CUBIC)
J=[z(f,350,42,915,262),z(g,1500,125,1912,375),z(f,970,42,1620,262)];J=np.hstack(J);cv2.imwrite('tex/f_jardin.jpg',cv2.resize(J,(3072,512)),[1,88])
def rect(n,p,W,H,nm,q=90):  # p en px de la hoja de 750 de alto
    i=ph(n);s=i.shape[0]/750;M=cv2.getPerspectiveTransform(np.float32(p)*s,np.float32([[0,0],[W,0],[W,H],[0,H]]));o=cv2.warpPerspective(i,M,(W,H),flags=cv2.INTER_CUBIC);cv2.imwrite(f'tex/{nm}.jpg',o,[1,q]);return o

a=rect(93,[(56,86),(462,162),(462,410),(56,408)],1280,960,'f_zen1');m_=np.zeros(a.shape[:2],np.uint8);m_[800:,140:420]=255;cv2.imwrite('tex/f_zen1.jpg',cv2.inpaint(a,m_,9,cv2.INPAINT_TELEA),[1,90]);b=rect(93,[(524,178),(630,194),(630,396),(524,400)],400,960,'f_zen2')
p1=rect(47,[(0,30),(262,82),(300,500),(0,620)],700,1000,'f_a1');p2=rect(47,[(262,10),(466,42),(484,508),(302,580)],700,1240,'f_a2');p3=rect(47,[(474,88),(604,104),(612,424),(490,460)],600,1000,'f_a3')
s=rect(29,[(70,225),(380,290),(380,425),(78,458)],1280,720,'f_cine')
o=lambda i:cv2.resize(i,(420,420));cv2.imwrite('m3/r.jpg',np.vstack([np.hstack([o(i) for i in(a,b,p1,p2,p3,s)]),np.hstack([o(cv2.imread(f'tex/{n}.jpg')) for n in('cedro','nogal','verde','alfcine','torre','marbleoro')]),np.hstack([o(cv2.imread(f'tex/{n}.jpg')) for n in('f_jardin','f_pinos','travert','losagris','vinilo','ratan')])]))
