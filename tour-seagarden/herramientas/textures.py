import numpy as np,cv2,math
rng=np.random.default_rng(7)
def fbm(h,w,sx,sy,oc=5,seed=0,g=.5):
    """ruido tileable; sx,sy = periodos por textura"""
    r=np.random.default_rng(seed);o=np.zeros((h,w),np.float32);a=1;t=0
    for k in range(oc):
        nx=int(sx*2**k);ny=int(sy*2**k)
        if nx>w or ny>h:break
        n=r.normal(size=(ny,nx)).astype(np.float32);n=np.pad(n,3,mode='wrap')
        big=cv2.resize(n,(int(round(w*(nx+6)/nx)),int(round(h*(ny+6)/ny))),interpolation=cv2.INTER_CUBIC)
        ox=int(round(3*w/nx));oy=int(round(3*h/ny));o+=a*big[oy:oy+h,ox:ox+w];t+=a*a;a*=g
    return o/math.sqrt(t)
def nmap(H,s,name):   # H en metros-pixel; s=intensidad
    dx=(np.roll(H,-1,1)-np.roll(H,1,1))*s;dy=(np.roll(H,-1,0)-np.roll(H,1,0))*s
    n=np.stack([-dx,dy,np.ones_like(H)],-1);n/=np.linalg.norm(n,axis=-1,keepdims=True)
    cv2.imwrite(f'tex/{name}.png',np.uint8((n[...,::-1]*.5+.5)*255+.5))
def save(c,name,q=92): cv2.imwrite(f'tex/{name}.jpg',np.uint8(np.clip(c,0,255)[...,::-1]),[1,q])
def mix(a,b,t): t=t[...,None];return np.array(a)*(1-t)+np.array(b)*t
sm=lambda e0,e1,x:np.clip((x-e0)/(e1-e0),0,1)**2*(3-2*np.clip((x-e0)/(e1-e0),0,1))
# --- piso: 2.56 m x 2.56 m, tablas de .183 x 1.28 a lo largo de Y(v)
S=2048;px=S/2.56;v,u=np.mgrid[0:S,0:S].astype(np.float32)
def woodgrain(h,w,seed,light,dark,rings=1.):
    a=fbm(h,w,24,2,5,seed,.62);b=fbm(h,w,160,5,3,seed+1,.7);c=fbm(h,w,4,1,3,seed+2)
    vv,uu=np.mgrid[0:h,0:w].astype(np.float32);ph=uu/w*9*rings+c*1.7
    ring=(np.abs((ph%1)-.5)*2)**1.6
    t=np.clip(.45+.17*a+.13*b+.22*(ring-.4)+.08*c,0,1.2)
    pores=np.clip(b-1.1,0,1)
    return mix(light,dark,t)*(1-.12*pores[...,None]),t
g=np.zeros((S,S,3));Hf=np.zeros((S,S),np.float32);n=14;pw=S/n;base=[woodgrain(S,S,100+k*7,(142,108,78),(94,68,47),.8) for k in range(3)]
for i in range(n):
    x0,x1=round(i*pw),round((i+1)*pw);off=int(rng.integers(0,S))
    for j in range(2):
        rows=(np.arange(S//2)+off+j*S//2)%S;b,t=base[rng.integers(3)];sx=rng.integers(0,S);sy=rng.integers(0,S)
        cols=(np.arange(x1-x0)+sx)%S;src=(np.arange(S//2)+sy)%S
        p=b[np.ix_(src,cols)]*(1+rng.normal()*.07)*np.array([1,1+rng.normal()*.012,1+rng.normal()*.02]);h=-t[np.ix_(src,cols)]*.5
        e=np.minimum(np.arange(x1-x0),np.arange(x1-x0)[::-1]);e2=np.minimum(np.arange(S//2),np.arange(S//2)[::-1])
        groove=np.minimum(sm(0,2.6,e+.3)[None],sm(0,2.6,e2+.3)[:,None]);g[np.ix_(rows,np.arange(x0,x1))]=p*(.42+.58*groove[...,None]);Hf[np.ix_(rows,np.arange(x0,x1))]=h+groove*2.2
save(g,'floor');nmap(Hf,.35,'floor_n')
# --- roble claro (vanitory / base de mesa) 1 m x 1 m, veta en v
for nm,l,d in(('oak',(204,164,116),(158,114,70)),('oak2',(198,162,114),(150,114,72))):
    c,t=woodgrain(1024,1024,300 if nm=='oak' else 340,l,d,.7);save(c,nm)
nmap(-t*.6,.5,'oak_n')
# --- marmol (porcelanato) 1.2 x 1.2 ; 
def marble(seed,S=2048):
    b=np.ones((S,S,3))*np.array([226,224,220.]);cl=fbm(S,S,2,2,4,seed);b-=(np.clip(cl,0,3)*5)[...,None]
    vv,uu=np.mgrid[0:S,0:S]/S
    for k,(f,w,am) in enumerate([(1,.007,.42),(1,.004,.5),(2,.006,.34),(2,.004,.36),(3,.007,.26)]):
        warp=fbm(S,S,2,2,6,seed+10+k,.56);gate=sm(-.5,.9,fbm(S,S,3,3,3,seed+40+k))
        d=(uu*f-vv*f+warp*.062+k*.37)%1;d=np.abs(d-.5)
        line=np.exp(-(d/w)**2)*gate*am+np.exp(-(d/(w*7))**2)*gate*am*.22
        b=b*(1-line[...,None])+np.array([134,128,122.])*line[...,None]
    return b
m=marble(500);save(m,'marble');m2=marble(560);save(m2,'marble2')
# --- lino de placard/tela neutra: normal de trama
def weave(S,n,name,s,noise=.6,seed=3):
    vv,uu=np.mgrid[0:S,0:S]/S*n*2*np.pi;h=np.sin(uu)*np.cos(vv/2)+np.sin(vv)*np.cos(uu/2)+noise*fbm(S,S,n//2,n//2,3,seed);nmap(h.astype(np.float32),s,name)
weave(1024,128,'weave_n',.22)
nmap(fbm(1024,1024,64,64,4,9,.7),.45,'stucco_n')
nmap(fbm(1024,1024,18,18,5,19,.6),.12,'paint_n')
# corderoy: canales finos
uu=np.mgrid[0:512,0:512][1]/512*64*2*np.pi;nmap((np.abs(np.sin(uu/2))*2).astype(np.float32),.5,'cord_n')
# --- tejido plastico (sillas balcon) .16 m
S=512;vv,uu=np.mgrid[0:S,0:S]/S*8;ck=((uu.astype(int)+vv.astype(int))%2);fu=uu%1;fv=vv%1
prof=lambda a,b:np.sqrt(np.clip(1-((a-.5)*2.05)**2,0,1))*(.55+.45*np.sin(np.pi*b))
h=np.where(ck,prof(fv,fu),prof(fu,fv)).astype(np.float32)
c=np.array([42,42,45.])*(.12+.95*h[...,None]);save(c,'wicker');nmap(h*4,1.1,'wicker_n')
# --- manta: 2.2 m (u, a lo largo de las rayas transversales) x 1.1 ; rayas cada .165 en u
W,Hh=2640,1024;vv,uu=np.mgrid[0:Hh,0:W].astype(np.float32)
th=fbm(Hh,W,330,14,3,60,.8);th2=fbm(Hh,W,26,200,3,61,.8);t=np.clip(.5+.3*th+.16*th2,0,1.15)
c=mix((98,90,82),(148,138,128),t);per=W/13;wob=fbm(Hh,W,1,5,3,62)*2.5
d=np.abs(((uu+wob)%per)-per/2);st=1-sm(per*.045,per*.062,d);c=c*(1-st[...,None])+np.array([232,226,216.])*(.93+.05*th[...,None])*st[...,None];save(c,'throw')
nmap((np.sin(vv*2*np.pi/6.4)+.8*th+1.5*st).astype(np.float32),.3,'throw_n')
# --- acolchado verde: curvas de nivel cosidas
S=1024;f=fbm(S,S,3,3,2,70,.45);k=np.abs(np.sin(f*15));h=(1-np.exp(-(k/.33)**2)).astype(np.float32);h2=h*2.6+.35*fbm(S,S,90,90,2,71)
nmap(h2,.32,'quilt_n');c=np.array([122,132,111.])*(.91+.10*h[...,None])*(1+.03*fbm(S,S,200,200,2,72)[...,None]);save(c,'quilt')
# --- mesa microcemento
c=np.array([226,222,210.])*(1+.022*fbm(1024,1024,3,3,6,80,.65)[...,None]);save(c,'tabletop')
# --- alfombra 1.63 x 2.28 (x .87..2.5, y .33..-1.95), 600 px/m
q=600;W,Hh=int(1.63*q),int(2.28*q);jj,ii=np.mgrid[0:Hh,0:W];X=.87+(ii+.5)/q;Y=.33-(jj+.5)/q
wb=fbm(Hh,W,6,8,4,90)*.0035;X=X+wb;Y=Y+wb
mauve=np.array([134,115,106.]);beige=np.array([176,156,136.]);taupe=np.array([164,148,137.]);terra=np.array([172,144,122.]);dark=np.array([62,48,44.]);pale=np.array([158,144,124.])
C=np.ones((Hh,W,3))*mauve
def fill(mask,col): C[mask]=col
cx,cy=1.68,.04;ds=np.hypot(np.maximum(X-cx,0),Y-cy);fill(ds<.70,taupe)
fill(Y<-1.10,beige);fill((Y<-1.10)&(X-1.35>(-1.1-Y)*.35)&(X-1.62<(-1.1-Y)*.3)&(X<1.95),terra)
r0=np.hypot(X-1.41,Y+1.42);fill((X>1.41)&(r0<.36)&(Y>-1.42),beige)
rc=np.hypot(X-2.02,Y+1.5);fill(rc<.235,pale);fill((X>2.1)&(Y<-.55)&(rc>=.235),mauve*1.05);fill(np.hypot(X-2.02,Y+.42)<.30,mauve*.9)
L=np.zeros((Hh,W))
def line(d,w=.0045): 
    global L;L=np.maximum(L,1-sm(w*.6,w*1.5,np.abs(d)))
for r in np.arange(.055,.70,.0575): line(ds-r)
for r in(.36,.315,.27): line(np.where(X<1.41,np.abs(Y+1.42)-r,r0-r))
rb=np.hypot(np.maximum(X-1.41,0),np.maximum(Y+1.83,0))
for r in(.37,.325,.28): line(np.where((X<1.41)|(Y>-1.83)|True,rb-r,9))
line(rc-.235,.003)
pile=fbm(Hh,W,int(W/3),int(Hh/3),1,91);p2=fbm(Hh,W,60,84,3,92)
C=C*(1+.075*pile[...,None]+.03*p2[...,None]);C=C*(1-L[...,None]*.85)+dark*L[...,None]*.85
e=np.minimum(np.minimum(ii,W-1-ii),np.minimum(jj,Hh-1-jj))/q;C[e<.010]=np.array([84,60,54.]);save(C,'rug')
nmap((pile*.9+p2-2.2*L).astype(np.float32),.35,'rug_n')
# --- alfombra balcon lana
c=np.array([216,204,180.])*(1+.09*fbm(1024,1024,60,60,4,95,.7)[...,None]);save(c,'wool');nmap(fbm(1024,1024,60,60,4,95,.7),1.1,'wool_n')
# --- cuadro y tele
a=cv2.imread('tex/art0.png')[14:1066,16:838].astype(np.float32);a=(a/255)**.86*255*1.12;cv2.imwrite('tex/art.jpg',np.clip(a,0,255),[1,93])
t=cv2.imread('tex/tv0.png')[12:680,12:1215].astype(np.float32);t=cv2.bilateralFilter(t,7,24,5)
lo=cv2.GaussianBlur(t,(0,0),11);ref=cv2.GaussianBlur(np.minimum.reduce([lo,cv2.erode(lo,np.ones((1,221)))]),(0,0),30);w=sm(620,760,np.arange(t.shape[1]))[None,:,None]
t=t*(1-w)+np.clip(t-lo+ref*1.12,0,255)*w;cv2.imwrite('tex/tv.jpg',np.clip(t,0,255),[1,92])
# --- edificio de enfrente: x -11.9..15.3, z -19..32, 40 px/m
q=40;W,Hh=int(27.2*q),int(51*q);c=np.ones((Hh,W,3))*np.array([214,212,200.]);X0=-11.9;Zt=32
R=lambda x0,x1,z0,z1,col:c.__setitem__((slice(max(0,int((Zt-z1)*q)),max(0,int((Zt-z0)*q))),slice(max(0,int((x0-X0)*q)),int((x1-X0)*q))),np.array(col,float))
pink=(190,146,132)
R(-11.9,-11.0,-19,32,pink);R(-6.2,-.2,-19,32,pink);R(6.0,8.0,-19,32,pink);R(14.6,15.3,-19,32,pink)
rr=np.random.default_rng(5)
for f in range(-7,12):
    z=f*2.8+.55
    for x0,x1,h0,h1 in((-7.5,-7.0,.6,2.0),(-5.9,-3.7,.35,2.15),(-3.1,.0-.45,.35,2.15),(6.7,7.2,.6,2.0),(8.8,9.4,.7,1.9)):
        R(x0-.06,x1+.06,z+h0-.06,z+h1+.06,(226,224,218));g0=np.array([98,112,112.])*rr.uniform(.7,1.25);R(x0,x1,z+h0,z+h1,g0)
        if x1-x0>1:
            if rr.random()<.55:R(x0,x1,z+h0+.8,z+h1,(206,204,190))
            for m_ in(.33,.66):R(x0+(x1-x0)*m_-.03,x0+(x1-x0)*m_+.03,z+h0,z+h1,(226,224,218))
            R(x0,x1,z+h0+.55,z+h0+.62,(226,224,218))
    R(.6,1.5,z+.5,z+1.1,(205,205,200));R(.75,1.15,z+.55,z+1.05,(120,122,122));R(2.6,3.4,z+.8,z+1.9,(112,122,122));R(-6.2,-.2,z-.12,z,(168,126,114))
c*=(1+.035*fbm(Hh,W,8,16,5,97,.6)[...,None])*(1+.02*fbm(Hh,W,60,5,2,98)[...,None]);save(c,'facade')
