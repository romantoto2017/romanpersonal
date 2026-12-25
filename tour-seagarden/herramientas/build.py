import sys;sys.path.insert(0,'tools')
from blib import *
C=2.42;PI=math.pi
# ---------------- materiales
M('pared',(226,225,220),.82,nrm='paint_n.png',ns=.5,tile=1.);M('techo',(232,231,227),.9);M('moldura',(236,235,231),.55)
M('piso',tex='floor.jpg',nrm='floor_n.png',ns=.55,r=.42,tile=2.56)
M('gris',(154,150,147),.5);M('grisint',(120,116,112),.7);M('placard',(214,212,209),.5);M('hueco',(38,37,36),.8);M('puerta',(208,203,196),.5)
M('acero',(186,186,186),.3,1);M('aceroosc',(150,152,155),.38,.85);M('heladera_l',(66,67,70),.45,.3);M('cromo',(215,215,218),.09,1);M('niquel',(170,166,158),.28,1)
M('negro',(17,17,18),.45);M('negrobr',(10,10,12),.07);M('aluminio',(30,32,36),.42,.2);M('plast',(233,233,231),.32);M('goma',(20,20,20),.85)
M('cuarzo',(233,230,224),.28);M('zocalo',(225,224,220),.5);M('salpicadero',(226,223,217),.12)
M('mesa',tex='tabletop.jpg',r=.45,tile=1.2);M('roble2',tex='oak2.jpg',nrm='oak_n.png',ns=.35,r=.42,tile=.8);M('roble',tex='oak.jpg',nrm='oak_n.png',ns=.35,r=.5,tile=.8);M('madera',(122,68,42),.4);M('cedro',(158,94,62),.45)
M('silla',(106,56,47),.85,nrm='weave_n.png',ns=.4,tile=.16,spec=.25);M('cortina',(186,176,165),.9,nrm='weave_n.png',ns=.5,tile=.2,spec=.2);M('blackout',(222,222,222),.8)
M('acolchado',(238,238,240),.88,nrm='weave_n.png',ns=.18,tile=.25,spec=.2);M('edredon',(238,238,240),.88,nrm='duvet_n.png',ns=1.8,spec=.2);M('funda',(238,238,240),.88,nrm='funda_n.png',ns=1,spec=.2);M('sabana',(224,222,236),.88,nrm='weave_n.png',ns=.15,tile=.2,spec=.2);M('manta',tex='throw.jpg',nrm='throw_n.png',ns=.8,r=.95,spec=.15)
M('quilt',tex='quilt.jpg',nrm='quilt_n.png',ns=1.5,r=.85,spec=.2);M('cuadro',tex='art.jpg',r=.6);M('marcoc',(112,92,72),.5);M('alfombra',tex='rug.jpg',nrm='rug_n.png',ns=.6,r=1,spec=.1)
M('pana',(212,194,164),.9,nrm='cord_n.png',ns=.6,tile=.16,spec=.2);M('pantalla',tex='tv.jpg',r=.12);M('marmolp',(232,230,226),.2,tex='marble2.jpg',tile=1.2)
M('marmol',tex='marble.jpg',r=.22,tile=1.2);M('marmolpiso',tex='marble2.jpg',r=.16,tile=1.2);M('junta',(196,193,187),.8);M('loza',(240,240,238),.08)
M('espejo',(235,238,238),.02,1);M('vidrio',(235,242,240),.0,glass=1);M('cristal',(250,250,250),.03,glass=1);M('ambar',(52,20,8),.12);M('verdeliq',(196,204,80),.1)
M('bronce',(150,122,82),.3,1);M('dorado',(176,146,92),.25,1);M('amarillo',(222,200,112),.8);M('ctela',(244,244,242),.85,nrm='weave_n.png',ns=.12,tile=.2,spec=.2)
M('revoque',(190,170,155),.95,nrm='stucco_n.png',ns=.8,tile=.5,spec=.2);M('revoquecl',(214,206,192),.95,nrm='stucco_n.png',ns=.9,tile=.4,spec=.2)
M('wicker',tex='wicker.jpg',nrm='wicker_n.png',ns=1,r=.42,tile=.16);M('almohadon',(104,102,108),.95,nrm='weave_n.png',ns=.3,tile=.2,spec=.2);M('lana',tex='wool.jpg',nrm='wool_n.png',ns=1,r=1,tile=.5,spec=.1);M('mimbre',(206,158,92),.6)
M('fachada',tex='facade.jpg',r=.95);M('lampara',(255,206,140),.5,emit=6);M('foco',(255,214,160),.5,emit=30);M('ledverde',(60,255,110),.5,emit=2);M('etq',(238,238,234),.6);M('etq2',(228,140,52),.6);M('etq3',(70,160,70),.6);M('azul',(40,80,170),.6);M('rojo',(196,40,40),.6);M('rosa',(222,196,184),.7)
M('pano',tex='pano.jpg',r=1)
sala=dict(grp='sala');ban=dict(grp='bano');bal=dict(grp='balcon')
# ---------------- envolvente
quad('piso','piso',[(-.12,-7.05,0),(4.28,-7.05,0),(4.28,.62,0),(-.12,.62,0)],'sala')['uvd']=0
quad('techo','techo',[(-.12,.62,C),(4.28,.62,C),(4.28,-7.05,C),(-.12,-7.05,C)],'sala')
box('p_tv','pared',(-.14,0),(-4.85,.5),(0,C),**sala)
ya,yb=-6.38,-5.66   # puerta del bano
box('p_pas1','pared',(-.24,-.12),(yb,-4.85),(0,C),**sala);box('p_pas2','pared',(-.24,-.12),(-7.05,ya),(0,C),**sala);box('p_pas3','pared',(-.24,-.12),(ya,yb),(2.05,C),**sala)
box('p_ent','pared',(-.24,1),(-7.17,-7.05),(0,C),**sala)
box('p_tab','pared',(.85,.93),(-7.05,-4.06),(0,C),**sala);box('p_tab2','pared',(.93,4.4),(-4.4,-4.25),(0,C),**sala)
box('p_plac_l','pared',(3.57,4.4),(-4.25,-3.72),(0,C),**sala);box('p_cab','pared',(4.28,4.4),(-2.02,.5),(0,C),**sala)
wx0,wx1,wz0,wz1=.40,3.45,.17,2.12
box('p_v1','pared',(-.14,wx0),(.5,.68),(0,C),**sala);box('p_v2','pared',(wx1,4.4),(.5,.68),(0,C),**sala);box('p_v3','pared',(wx0,wx1),(.5,.68),(wz1,C),**sala);box('p_v4','moldura',(wx0,wx1),(.48,.68),(0,wz0),**sala)
box('soffit','pared',(.93,1.58),(-4.25,-4.06),(2.17,C),**sala)
# placard
box('pl_lat','pared',(3.60,4.28),(-2.06,-2.02),(0,C),**sala);box('pl_caj','placard',(3.60,4.28),(-3.72,-2.06),(0,C),**sala)
box('pl_m1','placard',(3.57,3.61),(-2.14,-2.02),(0,2.24),.002,**sala);box('pl_m2','placard',(3.57,3.61),(-3.72,-3.655),(0,2.24),.002,**sala);box('pl_m3','placard',(3.57,3.61),(-3.72,-2.02),(2.24,C),.002,**sala)
box('pl_h','hueco',(3.60,3.606),(-3.66,-2.13),(.1,2.25),**sala)
for i,(a,b) in enumerate(((-2.645,-2.147),(-3.150,-2.663),(-3.650,-3.168))): box(f'pl_p{i}','placard',(3.572,3.598),(a,b),(.135,2.232),.003,**sala)
box('pl_z','moldura',(3.555,3.61),(-3.72,-2.02),(0,.125),.004,**sala)
# molduras y zocalos
cr=[(0,0),(.018,0),(.018,.028),(.034,.036),(.034,.062),(.055,.074),(.055,.10),(0,.10)]
cr=[(d,z-.10) for d,z in cr]
Y=-4.06
for a,b,o,p,q in [((0,-4.85,C),(0,.5,C),(1,0,0),1,-1),((-.12,-7.05,C),(-.12,-4.85,C),(1,0,0),-1,-1),((-.12,-4.85,C),(0,-4.85,C),(0,-1,0),-1,1),((-.12,-7.05,C),(.85,-7.05,C),(0,1,0),-1,-1),((.85,-7.05,C),(.85,Y,C),(-1,0,0),-1,1),((.85,Y,C),(.93,Y,C),(0,1,0),1,0),
  ((0,.5,C),(4.28,.5,C),(0,-1,0),-1,-1),((4.28,-2.02,C),(4.28,.5,C),(-1,0,0),-1,-1),((3.57,-2.02,C),(4.28,-2.02,C),(0,1,0),1,-1),((3.57,-3.72,C),(3.57,-2.02,C),(-1,0,0),0,1)]: prism('cr','moldura',cr,a,b,o,ma=p,mb=q)
bb=[(0,0),(.014,0),(.014,.085),(.008,.10),(0,.10)]
for a,b,o in [((0,-4.85,0),(0,.5,0),(1,0,0)),((-.12,yb+.06,0),(-.12,-4.85,0),(1,0,0)),((-.12,-7.05,0),(-.12,ya-.06,0),(1,0,0)),((.85,-7.05,0),(.85,-4.06,0),(-1,0,0)),((4.28,-2.02,0),(4.28,.5,0),(-1,0,0)),((3.57,-2.02,0),(4.28,-2.02,0),(0,1,0)),((wx1,.5,0),(4.28,.5,0),(0,-1,0)),((0,.5,0),(wx0,.5,0),(0,-1,0)),((.85,-4.06,0),(.93,-4.06,0),(0,1,0))]: prism('zo','moldura',bb,a,b,o)
# puerta de entrada
box('pe','puerta',(-.03,.79),(-7.045,-7.012),(.008,2.03),.002,**sala)
for x in((-.09,-.035),(.795,.848)): box('pe_m','moldura',x,(-7.05,-6.985),(0,2.09),.006,**sala)
box('pe_m','moldura',(-.09,.848),(-7.05,-6.985),(2.035,2.10),.006,**sala)
def manija(x,y,z,dx,n,mat='niquel',grp='sala'):
    N=Vector(n);P=Vector((x,y,z));D=Vector(dx)
    cyl('mj',mat,P,P+N*.012,.026,24,grp);tube('mj',mat,[P,P+N*.045,P+N*.055+D*.01,P+N*.056+D*.05,P+N*.054+D*.125],.0095,12,grp);cyl('mj',mat,P-Vector((0,0,.085)),P-Vector((0,0,.085))+N*.008,.024,24,grp)
manija(.72,-7.012,1.05,(-1,0,0),(0,1,0))
for z in(.25,1.05,1.85): cyl('bis','niquel',(-.033,-7.008,z-.05),(-.033,-7.008,z+.05),.007,10,'sala')
# puerta del bano (abierta hacia adentro)
for s,x in((1,(-.125,-.095)),(-1,(-.265,-.235))):
    for y in((ya-.06,ya),(yb,yb+.06)): box('pb_m','moldura',x,y,(0,2.11),.005,**sala)
    box('pb_m','moldura',x,(ya-.06,yb+.06),(2.05,2.11),.005,**sala)
box('pb_j','moldura',(-.245,-.115),(ya-.002,ya+.012),(0,2.05),**sala);box('pb_j','moldura',(-.245,-.115),(yb-.012,yb+.002),(0,2.05),**sala);box('pb_j','moldura',(-.245,-.115),(ya,yb),(2.038,2.052),**sala)
box('pb_ch','niquel',(-.20,-.165),(yb-.0135,yb-.011),(.96,1.16),.001,**sala)
box('pb','plast',(-.945,-.25),(ya+.012,ya+.047),(.01,2.03),.002,**ban);manija(-.885,ya+.047,1.05,(1,0,0),(0,1,0),grp='bano')
# tablero, llaves, detector, sensores, portero
box('tab','plast',(-.12,-.108),(-6.83,-6.57),(1.42,1.80),.004,**sala);box('tab2','plast',(-.108,-.102),(-6.815,-6.585),(1.435,1.785),.003,**sala)
def llave(p,n,w=.075,h=.118,k=2,grp='sala',mod=True):
    x,y,z=p;ax=0 if abs(n[0]) else 1;s=n[ax];q=lambda d0,d1:(min(p[ax]+s*d0,p[ax]+s*d1),max(p[ax]+s*d0,p[ax]+s*d1))
    def bx(m,d0,d1,a0,a1,z0,z1,b): box('ll',m,q(d0,d1) if ax==0 else (x+a0,x+a1),q(d0,d1) if ax==1 else (y+a0,y+a1),(z+z0,z+z1),b,grp)
    bx('plast',0,.009,-w/2,w/2,-h/2,h/2,.003)
    if mod=='enchufe':
        cc=Vector(p)+Vector(n)*.009;cyl('ll','grisint',cc,cc+Vector(n)*.0012,.019,20,grp)
        for dz in(-.009,.009): c2=cc+Vector(n)*.0012+(Vector((0,dz,0)) if ax==0 else Vector((dz,0,0)));cyl('ll','negro',c2,c2+Vector(n)*.001,.0028,8,grp)
    elif mod:
        for i in range(k): zc=-h*.3+(i+.5)*h*.6/k;bx('moldura',.009,.0125,-w*.3,w*.3,zc-h*.27/k,zc+h*.27/k,.0015)
llave((3.80,-2.02,1.13),(0,1,0),k=2);llave((3.5,-4.25,1.12),(0,1,0),mod='enchufe') if 0 else None
lathe('humo','plast',[(.0,-.045),(.035,-.043),(.042,-.03),(.052,-.026),(.055,0)],(.42,-4.15,C),32,'sala')
def sens(p,n):
    P=Vector(p);N=Vector(n);cyl('sp','niquel',P,P+N*.006,.028,20,'sala');cyl('sp','niquel',P,P+N*.045,.008,10,'sala');cyl('sp','niquel',P+N*.045,P+N*.049,.018,14,'sala')
sens((0,-3.8,2.24),(1,0,0));sens((.35,-7.05,2.27),(0,1,0))
box('por1','plast',(.0,.022),(-4.09,-3.95),(1.12,1.36),.008,**sala)
tube('por2','plast',[(.038,-4.05,1.13),(.052,-4.05,1.15),(.050,-4.05,1.24),(.052,-4.05,1.33),(.038,-4.05,1.355)],lambda t:.023-.006*math.sin(PI*t),14,'sala')
tube('por3','plast',[(.03+.010*math.cos(a*PI/4)+.004*a/40,-4.05+.011*math.sin(a*PI/4)+.03*math.sin(a/120*PI),1.13-.17*math.sin(a/120*PI)) for a in range(121)],.0026,5,'sala')
# aplique del pasillo y plafon
def plafon(x,y,r,h,grp='sala'):
    lathe('pf','negro',[(r,0),(r,-h),(r-.012,-h),(r-.012,-h+.01)],(x,y,C),64,grp,False)
    lathe('pfd','lampara',[(r-.012,-h+.006),(0,-h+.006)],(x,y,C),48,grp)
    P=[];n=26
    for i in range(n+1):
        a=-PI*.35+i/n*PI*.62;P.append((x+(r+.0015)*math.cos(a),y+(r+.0015)*math.sin(a)))
    obj('pfm','roble2',[(px,py,C-h*(1-0*0)) for px,py in P]+[(px,py,C) for px,py in P],[(i,i+1,n+1+i+1,n+1+i) for i in range(n)],smooth=True,grp=grp)
plafon(2.25,-.78,.165,.062);plafon(.40,-5.95,.055,.075)
# riel con spots
box('riel','negro',(1.55,2.56),(-2.98,-2.945),(C-.022,C),.002,**sala)
for x,tx,ty in((1.66,.02,.05),(1.93,-.2,-.35),(2.1,.5,-.15),(2.36,.05,.05)):
    box('sp0','negro',(x-.045,x+.045),(-2.98,-2.945),(C-.045,C-.02),.003,**sala);cyl('sp1','negro',(x,-2.962,C-.045),(x,-2.962,C-.075),.006,10,'sala')
    d=Vector((tx,ty,-1)).normalized();p=Vector((x,-2.962,C-.068));tube('sp2','negro',[p,p+d*.115],.028,28,'sala',smooth=False);cyl('sp3','foco',p+d*.1155,p+d*.1165,.021,20,'sala')
# ---------------- ventana
al=lambda n,x,y,z,b=.003:box(n,'aluminio',x,y,z,b,grp='sala')
al('v',(wx0-.02,wx1+.02),(.485,.66),(wz1-.075,wz1+.015));al('v',(wx0-.02,wx1+.02),(.485,.66),(wz0-.005,wz0+.05))
al('v',(wx0-.02,wx0+.045),(.485,.66),(wz0,wz1));al('v',(wx1-.10,wx1+.02),(.485,.66),(wz0,wz1))
def hoja(x0,x1,y,w0=.075,w1=.075):
    z0,z1=wz0+.045,wz1-.07
    al('h',(x0,x0+w0),(y-.018,y+.018),(z0,z1));al('h',(x1-w1,x1),(y-.018,y+.018),(z0,z1));al('h',(x0,x1),(y-.018,y+.018),(z0,z0+.085));al('h',(x0,x1),(y-.018,y+.018),(z1-.065,z1))
    quad('vid','vidrio',[(x0+w0,y,z0+.085),(x1-w1,y,z0+.085),(x1-w1,y,z1-.065),(x0+w0,y,z1-.065)],'vidrio')
hoja(1.30,2.82,.535);hoja(1.60,3.12,.585);hoja(1.72,3.36,.632)
for x,y,s in((1.337,.515,-1),(3.085,.565,-1)): box('vm','negro',(x-.012,x+.012),(y-.02,y),(1.02,1.18),.003,**sala);bar('vm','negro',(x,y-.03,1.1),(x+.11,y-.03,1.1),.012,.016,'sala')
# cortina
def cort(x0,x1,y,folds,amp,mat,n,off=0):
    def f(a,b):
        z=.012+b*(2.335-.012);s=1-.32*b;ph=a*folds*2*PI+1.9*nz((a*4,0,off),1)+.5*nz((a*4,b*2,off+2),1)*(1-b);k=.72+.28*(1-b)
        xx=x0+(x1-x0)*(a+.018*math.sin(ph*2+1)*k)+.012*nz((a*5,b*1.5,off),1)*(1-b);yy=y+amp*k*(math.sin(ph)+.25*math.sin(2*ph+.7))+.018*nz((a*6,b*2,3+off),1)*(1-b)
        if b>.955: yy=y+amp*.55*math.sin(ph*1)*(1-.3*(b-.955)/.045)
        return (xx,yy,z)
    return grid(n,mat,f,420,36,'sala',lambda a,b:(a*3.4/TILE[mat],b*2.33/TILE[mat]))
cort(.06,.97,.385,13,.052,'cortina','cort');cort(.10,.93,.452,8,.02,'blackout','cort2',4)
box('riel_c','moldura',(.03,1.1),(.37,.46),(2.335,2.36),.003,**sala)
# ---------------- cocina
kx0,kx1=.95,2.82;fy=-3.72
def frente(x0,x1,z0,z1,y=fy,m='gris',g=.0025): return box('fr',m,(x0+g,x1-g),(y-.018,y),(z0+g,z1-g),.0015)
box('k_c','grisint',(kx0+.018,kx1-.018),(-4.25,fy-.022),(.10,.872));box('k_l','gris',(kx0-.002,kx0+.018),(-4.24,fy),(0,.872),.001);box('k_l','gris',(kx1-.018,kx1),(-4.24,fy),(0,.872),.001)
box('k_z','zocalo',(kx0+.018,kx1-.018),(-4.2,fy-.055),(0,.10),.001)
box('k_g','hueco',(kx0+.018,kx1-.018),(fy-.03,fy-.019),(.10,.874))
hx=1.545;dx=2.135
frente(dx,(dx+kx1-.018)/2,.10,.85);frente((dx+kx1-.018)/2,kx1-.018,.10,.85)
for a,b in((.668,.85),(.455,.647),(.10,.434)): frente(hx,dx,a,b)
frente(kx0+.018,hx,.775,.85);frente(kx0+.018,hx,.10,.155)
# mesada con hueco de bacha
bx0,bx1,by0,by1=2.33,2.75,-4.16,-3.80;mz=(.872,.905)
for x,y in(((kx0-.012,bx0),(-4.25,fy+.022)),((bx1,kx1+.004),(-4.25,fy+.022)),((bx0,bx1),(by1,fy+.022)),((bx0,bx1),(-4.25,by0))): box('k_m','cuarzo',x,y,mz)
box('k_mb','cuarzo',(kx0-.0125,kx1+.0045),(fy+.0205,fy+.0225),(.8715,.9055),.0008)
def bacha():
    P=[(0,.004),(.012,.004),(.02,-.002),(.022,-.15),(.05,-.165)];V=[];F=[]
    rr=lambda i,o:[(cx+sx*0+math.cos(a)*.035*1+0,cy+math.sin(a)*.035) for (cx,cy,a0) in((bx1-.035-o,by1-.035-o,0),(bx0+.035+o,by1-.035-o,PI/2),(bx0+.035+o,by0+.035+o,PI),(bx1-.035-o,by0+.035+o,1.5*PI)) for sx in(0,) for a in[a0+k*PI/2/6 for k in range(7)]]
    o0=[-.018,0,.004,.010,.05];z=[.907,.909,.904,.76,.752]
    for o,zz in zip(o0,z): V+=[(x,y,zz) for x,y in rr(0,o)]
    n=28
    for i in range(4): F+=[(i*n+k,i*n+(k+1)%n,(i+1)*n+(k+1)%n,(i+1)*n+k) for k in range(n)]
    F.append(tuple(range(4*n,5*n)));obj('bacha','acero',V,F,smooth=True)
bacha();lathe('des','cromo',[(.036,.0),(.03,.004),(.012,.002),(0,.002)],(2.54,-3.98,.752),24)
for i in range(7): box('esc','acero',(2.345+i*.0,2.40) if 0 else (bx0-.10+i*.012,bx0-.094+i*.012),(-4.12,-3.85),(.905,.908))
g0=(2.30,-4.19,.905);cyl('gr','cromo',g0,(2.30,-4.19,.955),.022,24);cyl('gr','cromo',(2.30,-4.19,.945),(2.30,-4.19,1.0),.018,24)
tube('gr','cromo',[(2.30,-4.19,.99),(2.30,-4.19,1.17)]+[(2.30+.085-.085*math.cos(a),-4.19+.03*a/PI,1.17+.085*math.sin(a)) for a in np.linspace(.15,PI,14)]+[(2.47,-4.16,1.13)],.0095,16);cyl('gr','cromo',(2.47,-4.16,1.13),(2.47,-4.16,1.105),.0125,16)
tube('gr','cromo',[(2.30,-4.17,.965),(2.285,-4.13,.975),(2.27,-4.09,1.02)],.007,10)
box('salp','salpicadero',(.93,2.86),(-4.25,-4.238),(.905,1.52),**sala)
# anafe / horno
box('anf','negrobr',(.985,1.545),(-4.17,-3.755),(.9052,.911),.002)
box('hn_p','acero',(kx0+.024,hx-.006),(fy-.012,fy+.004),(.665,.768),.002);box('hn_v','negrobr',(kx0+.024,hx-.006),(fy-.012,fy+.005),(.16,.66),.004)
for x in(1.06,1.245,1.43) if 0 else (1.11,1.25,1.39): cyl('hn_k','acero',(x,fy+.004,.715),(x,fy+.028,.715),.019,28,bv=.003);cyl('hn_k2','cromo',(x,fy+.004,.715),(x,fy+.007,.715),.026,28)
bar('hn_m','acero',(kx0+.07,fy+.042,.60),(hx-.05,fy+.042,.60),.012,.02);[box('hn_m','acero',(x,x+.03),(fy+.005,fy+.045),(.592,.608),.002) for x in(kx0+.085,hx-.095)]
# alacenas
uy=-3.925;box('al_c','grisint',(1.58,2.82),(-4.25,uy-.022),(1.90,2.34));box('al_c','grisint',(2.15,2.82),(-4.25,uy-.022),(1.52,1.92));box('al_c2','grisint',(2.84,3.55),(-4.25,uy-.022),(1.76,2.34))
box('al_l','gris',(1.565,1.583),(-4.25,uy),(1.50,2.35),.001);box('al_l','gris',(2.82,2.838),(-4.25,uy),(1.50,2.35),.001);box('al_l','gris',(3.552,3.57),(-4.25,uy),(1.74,2.35),.001);box('al_l','gris',(2.132,2.15),(-4.25,uy),(1.50,1.92),.001)
box('al_t','gris',(1.565,3.57),(-4.25,uy-.01),(2.335,2.352));box('al_b','gris',(2.82,3.57),(-4.25,uy-.004),(1.74,1.758))
frente(1.583,2.15,1.905,2.335,uy);frente(2.15,2.485,1.505,2.335,uy);frente(2.485,2.82,1.505,2.335,uy);frente(2.838,3.552,1.758,2.335,uy)
box('mw_b','gris',(1.565,2.15),(-4.25,uy+.012),(1.500,1.522),.001);box('mw_t','gris',(1.583,2.132),(-4.25,uy),(1.872,1.90),.001);box('al_v','gris',(1.62,2.80),(-4.2,uy-.03),(1.455,1.50),.001)
box('mw_f','grisint',(1.583,2.132),(-4.25,-4.235),(1.52,1.875))
# microondas
box('mw','negro',(1.625,2.085),(-4.2,uy-.03),(1.532,1.80),.006);box('mw_v','negrobr',(1.74,2.082),(uy-.032,uy-.022),(1.536,1.796),.003);box('mw_p','negrobr',(1.628,1.736),(uy-.032,uy-.022),(1.536,1.796),.003)
bar('mw_m','acero',(1.757,uy-.004,1.56),(1.757,uy-.004,1.775),.016,.014,up=(0,1,0));box('mw_led','ledverde',(1.66,1.70),(uy-.0222,uy-.0212),(1.757,1.769))
for i in range(5):
    for j in range(3): box('mw_k','grisint',(1.655+j*.02,1.667+j*.02),(uy-.0222,uy-.0212),(1.60+i*.026,1.607+i*.026))
# campana
def frus(n,m,x,y,z0,x2,y2,z1,b=0):
    v=[(x[0],y[0],z0),(x[1],y[0],z0),(x[1],y[1],z0),(x[0],y[1],z0),(x2[0],y2[0],z1),(x2[1],y2[0],z1),(x2[1],y2[1],z1),(x2[0],y2[1],z1)]
    return bev(obj(n,v,[(0,3,2,1),(4,5,6,7),(0,1,5,4),(2,3,7,6),(3,0,4,7),(1,2,6,5)],m),b,1)
box('cp','acero',(.965,1.555),(-4.24,-3.78),(1.515,1.548),.0015);frus('cp','acero',(.965,1.555),(-4.24,-3.78),1.548,(1.155,1.365),(-4.24,-4.03),1.735,.0015);box('cp','acero',(1.158,1.362),(-4.24,-4.035),(1.735,2.17),.0015);box('cp_f','aceroosc',(.99,1.53),(-4.21,-3.81),(1.508,1.516))
for i in range(5): cyl('cp_b','cromo',(1.17+i*.022,-3.78,1.531),(1.17+i*.022,-3.775,1.531),.006,12)
# heladera
hx0,hx1=2.895,3.475;box('he','heladera_l',(hx0,hx1),(-4.22,-3.70),(.04,1.668),.006);box('he_d','aceroosc',(hx0,hx1),(-3.695,-3.635),(1.215,1.668),.012,seg=3);box('he_d','aceroosc',(hx0,hx1),(-3.695,-3.635),(.055,1.185),.012,seg=3)
box('he_g','negro',(hx0+.004,hx1-.004),(-3.70,-3.645),(1.183,1.217));box('he_l','etq',(3.155,3.215),(-3.6352,-3.6342),(1.555,1.572));box('he_e','etq',(3.375,3.462),(-3.6352,-3.6342),(1.03,1.165))
for i,m in enumerate(('etq3','amarillo','etq2','rojo')): box('he_e2',m,(3.40+.004*i,3.448),(-3.6344,-3.6337),(1.125-i*.011,1.134-i*.011))
for x in(hx0+.05,hx1-.05): cyl('he_p','negro',(x,-3.75,0),(x,-3.75,.045),.02,12)
# cafetera, pava, freidora
def cafetera(x,y):
    k=count();box('cf','negro',(-.09,.09),(-.10,.11),(0,.035),.01);box('cf','negro',(-.085,.085),(-.10,-.03),(.03,.30),.012);box('cf','acero',(-.088,.088),(-.098,.10),(.225,.305),.018);box('cf','negro',(-.09,.09),(-.10,.105),(.300,.325),.012)
    lathe('cfj','cristal',[(.045,0),(.066,.03),(.068,.07),(.05,.12),(.048,.13)],(0,.035,.037),32,'vidrio');lathe('cfc','negro',[(.0,.0),(.043,.002),(.063,.03),(.064,.045),(0,.045)],(0,.035,.039),32);lathe('cft','negro',[(.052,0),(.054,.012),(.03,.022),(0,.024)],(0,.035,.165),32)
    tube('cfa','negro',[(.05,.06,.165),(.085,.09,.16),(.092,.095,.11),(.066,.075,.075)],.007,10);place(since(k),(x,y,.905),8)
cafetera(2.115,-4.08)
k=count();lathe('pv','acero',[(.0,.02),(.075,.02),(.076,.03),(.071,.12),(.06,.20),(.056,.205)],(0,0,0),48);lathe('pv','negro',[(.0,.0),(.08,0),(.08,.018),(.074,.022)],(0,0,0),40);lathe('pv','negro',[(.057,.203),(.052,.215),(.02,.222),(0,.223)],(0,0,0),40);tube('pv','negro',[(-.05,0,.205),(-.095,0,.20),(-.115,0,.16),(-.108,0,.09),(-.075,0,.055)],.010,12);box('pv','cristal',(-.012,.012),(.0655,.071),(.06,.15),.003,grp='vidrio');place(since(k),(1.925,-4.09,.905),-20)
k=count();box('fr_c','negro',(-.125,.125),(-.13,.12),(.01,.26),.035,seg=4);box('fr_f','negrobr',(-.108,.108),(.112,.1235),(.15,.235),.004);box('fr_d','negro',(-.105,.105),(.11,.132),(.03,.14),.01);bar('fr_m','negro',(0,.165,.055),(0,.15,.155),.032,.028,up=(0,1,0));box('fr_a','acero',(-.11,.11),(.1225,.1245),(.1425,.1475));place(since(k),(1.705,-4.05,.905),4)
for x in(1.60,1.72,2.03): llave((x,-4.238,1.16),(0,1,0),.075,.115,mod='enchufe',grp='sala')
# ---------------- mesa, sillas, centro
TX,TY=1.06,-2.36
lathe('ms','mesa',[(.0,.695),(.52,.695),(.555,.70),(.572,.712),(.577,.728),(.570,.743),(.555,.75),(0,.75)][::-1][::-1],(TX,TY,0),96)
bpy.data.objects['ms'].data.flip_normals() if 0 else None
lathe('ms_b','roble2',[(.292,0),(.295,.006),(.17,.70)],(TX,TY,0),72)
def silla(x,y,ang):
    k=count();N=[]
    # local: respaldo en -x, mira a +x
    def loft(secs,nm):
        V=[];F=[]
        for (x0,x1,y0,y1,z) in secs: V+=[(x0,y0,z),(x1,y0,z),(x1,y1,z),(x0,y1,z)]
        for i in range(len(secs)-1):
            for q in range(4): F.append((i*4+q,i*4+(q+1)%4,i*4+4+(q+1)%4,i*4+4+q))
        F+=[(3,2,1,0),tuple(range(len(secs)*4-4,len(secs)*4))];return obj(nm,V,F,'silla')
    a=loft([(-.265,.245,-.225,.225,.012),(-.235,.225,-.205,.205,.24),(-.215,.215,-.20,.20,.40),(-.205,.215,-.205,.205,.47)],'s1')
    b=loft([(-.225,-.13,-.185,.185,.40),(-.245,-.165,-.185,.185,.655),(-.247,-.167,-.228,.228,.672),(-.285,-.215,-.215,.215,.94)],'s2')
    bpy.ops.object.select_all(action='DESELECT');a.select_set(True);b.select_set(True);bpy.context.view_layer.objects.active=a;bpy.ops.object.join()
    m=a.modifiers.new('r','REMESH');m.mode='VOXEL';m.voxel_size=.0105;s=a.modifiers.new('s','SMOOTH');s.factor=.5;s.iterations=7;d=a.modifiers.new('d','DECIMATE');d.ratio=.28
    dg=bpy.context.evaluated_depsgraph_get();me=bpy.data.meshes.new_from_object(a.evaluated_get(dg));a.modifiers.clear();a.data=me
    for v in me.vertices:
        c=v.co;w=math.exp(-((c.z-.45)/.05)**2)*.4+math.exp(-((c.z-.66)/.05)**2)*.5;c+=v.normal*(.0022*w*math.sin(c.z*260+6*nz((c.x*6,c.y*4,c.z),1)))+v.normal*.002*nz(c,14)
    me.shade_smooth();place([a],(x,y,0),ang);return a
silla(1.70,-2.33,188) if 0 else silla(1.69,-2.335,190);silla(.545,-2.32,6)
def reloj(x,y,z):
    k=count();lathe('rl','bronce',[(0,.0),(.056,0),(.056,.008),(.046,.016),(.03,.022),(.012,.032),(.008,.04),(.016,.052),(.008,.066),(.0,.068)][::-1][::-1],(0,0,0),40)
    R=.088;zc=.068+R
    tube('rl','bronce',[(R*math.cos(a),0,zc+R*math.sin(a)) for a in np.linspace(0,2*PI,49)[:-1]],.0032,8,closed=True);tube('rl','bronce',[(R*.93*math.cos(a)*.5,R*.93*math.cos(a)*.86,zc+R*.93*math.sin(a)) for a in np.linspace(0,2*PI,49)[:-1]],.0032,8,closed=True)
    lathe('rlv','cristal',[(.026,-.056),(.031,-.04),(.026,-.02),(.005,-.002),(.005,.002),(.026,.02),(.031,.04),(.026,.056)],(0,0,zc),32,'vidrio');lathe('rls','etq',[(.0,-.024),(.022,-.036),(.027,-.043),(.024,-.055),(0,-.055)][::-1],(0,0,zc),24)
    for s in(-1,1): lathe('rlt','bronce',[(0,-.004),(.03,-.004),(.03,.004),(0,.004)],(0,0,zc+s*.06),28)
    cyl('rl','bronce',(0,0,zc+.06),(0,0,zc+R),.003,8);cyl('rl','bronce',(0,0,zc-R),(0,0,zc-.06),.003,8);place(since(k),(x,y,z),15)
reloj(1.03,-2.50,.75)
def vela(x,y,z):
    V=[];F=[];n=18;pr=[(.018,.002),(.030,.010),(.040,.026),(.043,.042),(.040,.056),(.031,.068),(.027,.068),(.034,.054),(.036,.042),(.033,.028),(.02,.014),(0,.012)]
    for i,(r,h) in enumerate(pr):
        for a in range(n):
            q=(a+(i%2)*.5)*2*PI/n;V.append((x+r*math.cos(q),y+r*math.sin(q),z+h))
    for i in range(len(pr)-1):
        for a in range(n):
            b=(a+1)%n;p,q,r,s=i*n+a,i*n+b,i*n+n+a,i*n+n+b
            F+= [(p,q,r),(q,s,r)] if i%2==0 else [(p,q,s),(p,s,r)]
    obj('vl','cristal',V,F,grp='vidrio')
vela(1.24,-2.45,.75);vela(.865,-2.33,.75)
# ---------------- alfombra, banqueta
grid('alf','alfombra',lambda a,b:(.87+a*1.63,-1.95+b*2.28,.012+.0012*nz((a*4,b*5,0),1)),40,50)
box('alf_b','alfombra',(.871,2.499),(-1.949,.329),(.001,.0105)) 
sx,sy=1.66,-.62
grid('bq','pana',lambda a,b:(lambda r,z:(sx+r*math.cos(a*2*PI),sy+r*math.sin(a*2*PI),z))(*[(.150*min(1,math.sin(min(t,1)*PI/2)**.5) if t<.25 else .172,0) for t in(b,)][0]) if 0 else (lambda t:(lambda r,z:(sx+r*math.cos(a*2*PI),sy+r*math.sin(a*2*PI),z))(*(( .150+.022*math.sin(min(t/.12,1)*PI/2),.325+.02*(1-math.cos(min(t/.12,1)*PI/2))) if t<.12 else (.172,.345+(t-.12)/.38*.085) if t<.5 else (.150+.022*math.cos((t-.5)/.12*PI/2),.43+.024*math.sin((t-.5)/.12*PI/2)) if t<.62 else ((1-(t-.62)/.38)*.150,.454+.008*math.sin(min((t-.62)/.38,1)*PI*.9)-.016*math.exp(-(((1-(t-.62)/.38)*.150)/.022)**2)))))(b),96,60,uv=lambda a,b:(a*1.08/.16,b*.5/.16))
lathe('bq_t','pana',[(.013,0),(.010,.005),(0,.007)],(sx,sy,.446),20)
lathe('bq_i','madera',[(.0,.0),(.152,0),(.152,.012)],(sx,sy,.318),40)
for a in(45,135,225,315):
    q=math.radians(a+10);c,s=math.cos(q),math.sin(q);tube('bq_p','madera',[(sx+.10*c,sy+.10*s,.325),(sx+.165*c,sy+.165*s,.012)],lambda t:.0185-.0075*t,14)
# ---------------- cama
import cv2,costura
from mathutils.bvhtree import BVHTree
def nrm(P):
    n=np.cross(np.gradient(P,axis=1),np.gradient(P,axis=0));return n/np.maximum(np.linalg.norm(n,axis=-1,keepdims=True),1e-9)
def tela(n,mat,P,r,su=1,sv=1):
    """grilla P[fila,col] de una sola cara con el borde doblado hacia abajo: una isla de luz, sin canto cosido"""
    H,W=P.shape[:2];N=nrm(P);u=np.linspace(0,1,W);v=np.linspace(0,1,H);A=[(math.sin(q)*r,(1-math.cos(q))*r) for q in(.8,1.57,2.4,3.14)]+[(-r*2,2*r)]
    for ax in(1,0):
        P,N=[q.swapaxes(0,ax) for q in(P,N)];t=u if ax else v;L=np.linalg.norm(np.diff(P,axis=0),axis=-1).mean()*(len(t)-1)
        for lado in(0,1):
            e,d,m=(P[-1],P[-1]-P[-3],N[-1]) if lado else (P[0],P[0]-P[2],N[0]);d/=np.maximum(np.linalg.norm(d,axis=-1,keepdims=True),1e-9);d,m=[cv2.GaussianBlur(q[None],(0,0),5,borderType=cv2.BORDER_REPLICATE)[0] for q in(d,m)];m/=np.maximum(np.linalg.norm(m,axis=-1,keepdims=True),1e-9);d=d-m*(d*m).sum(-1,keepdims=True);d/=np.maximum(np.linalg.norm(d,axis=-1,keepdims=True),1e-9)
            R=np.stack([e+d*x-m*z for x,z in A]);M_=np.stack([m]*len(A));w=np.arange(1,len(A)+1)*r*.7/L
            P,N,t=(np.concatenate([P,R]),np.concatenate([N,M_]),np.concatenate([t,1+w])) if lado else (np.concatenate([R[::-1],P]),np.concatenate([M_,N]),np.concatenate([-w[::-1],t]))
        P,N=P.swapaxes(0,ax),N.swapaxes(0,ax)
        if ax:u=t
        else:v=t
    H,W=P.shape[:2];return grid(n,mat,lambda a,b:P[round(b*(H-1)),round(a*(W-1))],W-1,H-1,uv=lambda a,b:(u[round(a*(W-1))]*su,v[round(b*(H-1))]*sv))
def cae(X,Y,sem):
    """tela apoyada en el colchon: (X,Y) extendida -> 3D. Lo que sobra de la esquina cuelga en punta, como en las fotos"""
    R=.06;cx=np.maximum(X,2.08+R);cy=np.clip(Y,-1.60+R,.12-R);dx,dy=X-cx,Y-cy;l=np.hypot(dx,dy);q=np.maximum(l,1e-9);dx,dy=dx/q,dy/q;s=np.maximum(l-R*PI/2,0)*(1-.17*(2*dx*dy)**2);t=np.minimum(l/R,PI/2)
    on=cv2.GaussianBlur(costura.ruido(*X.shape,9,9,sem,1),(0,0),2);fi=.09+.27*(2*dx*dy)**2+.05*on*np.minimum(s/.15,1);o=R*np.sin(t)+s*np.sin(fi)
    return np.stack([cx+dx*o,cy+dy*o,.60-R*(1-np.cos(t))-s*np.cos(fi)],-1)
b,a=np.mgrid[0:1:260j,0:1:238j];P=cae(4.02-costura.LA*(1-a),-1.99+b*costura.LB,21);rel,g1,_,_=costura.edredon(1040,952)
P=P+nrm(cv2.GaussianBlur(P,(0,0),5,borderType=cv2.BORDER_REPLICATE))*cv2.resize(rel+g1,(238,260),interpolation=cv2.INTER_AREA)[...,None]
k=cv2.GaussianBlur(((a<.24)&((b<.21)|(b>.76))).astype(np.float32),(0,0),5)[...,None];P=P*(1-k)+k*cv2.GaussianBlur(np.pad(P,((15,15),(15,15),(0,0)),'reflect',reflect_type='odd'),(0,0),4)[15:-15,15:-15]   # la esquina plegada se alisa
du=tela('duv','edredon',P,.013)
b,a=np.mgrid[0:1:258j,0:1:84j];X=2.03+a*.82+.012*np.sin(b*5);P=cae(X,-1.90+b*2.40,21);P=P+nrm(P)*.030
bv=BVHTree.FromPolygons([x.co[:] for x in du.data.vertices],[list(p.vertices) for p in du.data.polygons])
for it in range(16):   # apoya sin copiar cada costura: alterna despegar y alisar
    for p in P.reshape(-1,3):
        loc,n,_,dd=bv.find_nearest(Vector(p),.3)
        if loc:
            q=(Vector(p)-loc).dot(n)
            if q<.005:p+=np.array(n)*(.005-q)
    if it<15:
        Q=np.pad(P,((1,1),(1,1),(0,0)),'reflect',reflect_type='odd');P=P*.4+.15*(Q[:-2,1:-1]+Q[2:,1:-1]+Q[1:-1,:-2]+Q[1:-1,2:])
th=tela('manta','manta',P.swapaxes(0,1)[:,::-1],.003,2.40/2.2,.82/.86)
AL=np.load('rec/almohadas.npz')
def almoh(n,k,mat,c,rx,rz,fl=0):
    F,B=[q.copy() for q in AL[str(k)]]
    for q in(F,B):   # la presion sola frunce de mas: se suaviza hacia el centro
        q[...,2]*=.60;g=cv2.GaussianBlur(np.pad(q,((12,12),(12,12),(0,0)),'reflect',reflect_type='odd'),(0,0),4)[12:-12,12:-12];q[1:-1,1:-1]=q[1:-1,1:-1]*.35+g[1:-1,1:-1]*.65
    if fl:   # volado festoneado de 3,5 cm alrededor de la costura
        for ax in(1,0):
            F=F.swapaxes(0,ax);L=[]
            for lado in(0,1):
                e,sg=(F[-1],1) if lado else (F[0],-1);s_=e[:,1 if ax else 0];fe=.036+.0065*np.abs(np.sin(s_*PI/.072))
                R=[]
                for t in(.2,.4,.6,.8,1):
                    q=e.copy();q[:,0 if ax else 1]+=sg*fe*t;q[:,2]=e[:,2]*(1-t)+t*(.006*np.sin(s_*34+lado*2+k)+.003*np.sin(s_*71+k));R.append(q)
                L.append(np.stack(R))
            F=np.concatenate([L[0][::-1],F,L[1]]).swapaxes(0,ax)
    os_=[tela(n,mat,F,.0025),tela(n+'d',mat,B[:,::-1],.0005)]
    mt=Matrix.Translation(Vector(c))@Matrix.Rotation(math.radians(90+rz),4,'Z')@Matrix.Rotation(math.radians(rx),4,'X')
    for q in os_:q.matrix_world=mt
almoh('al1',0,'funda',(3.86,-.31,.865),44,182);almoh('al2',1,'funda',(3.86,-1.16,.865),44,177)
almoh('ag1',2,'quilt',(3.55,-.32,.845),39,183,1);almoh('ag2',3,'quilt',(3.56,-1.13,.845),42,175,1)
box('sab','sabana',(2.13,4.14),(-1.58,.10),(.32,.585),.05,seg=4)
def poll(a,b):   # pollera plisada
    L=[(4.12,.13),(2.115,.13),(2.095,.11),(2.095,-1.59),(2.115,-1.61),(4.12,-1.61)];d=[0]
    for p,q in zip(L,L[1:]):d.append(d[-1]+math.dist(p,q))
    s=a*d[-1];i=max(k for k in range(len(d)-1) if d[k]<=s+1e-9);t=(s-d[i])/(d[i+1]-d[i]);x=L[i][0]+(L[i+1][0]-L[i][0])*t;y=L[i][1]+(L[i+1][1]-L[i][1])*t
    dx,dy=(L[i+1][0]-L[i][0])/(d[i+1]-d[i]),(L[i+1][1]-L[i][1])/(d[i+1]-d[i]);f=(.010*nz((s*5,0,4),1)+.006*math.sin(s*23))*(1-b)-.012*(1-b);return (x+dy*f,y-dx*f,.045+b*.38)
grid('pol','sabana',poll,360,8,uv=lambda a,b:(a*5.7/.2,b*.36/.2),flip=False)
for x in(2.2,3.9):
    for y in(-1.45,-.02): cyl('pt','negro',(x,y,0),(x,y,.06),.022,14)
# respaldo
box('rs','moldura',(4.215,4.262),(-1.645,-1.585),(.02,1.045),.003);box('rs','moldura',(4.215,4.262),(.105,.165),(.02,1.045),.003);box('rs','moldura',(4.225,4.255),(-1.60,.12),(.55,.975),.003);box('rs','moldura',(4.22,4.262),(-1.60,.12),(.975,1.045),.003);box('rs_t','cedro',(4.185,4.272),(-1.675,.195),(1.045,1.068),.003)
# cuadro
box('cd','marcoc',(4.245,4.28),(-1.215,-.355),(1.205,2.275),.002);quad('cd_t','cuadro',[(4.2435,-.367,1.217),(4.2435,-1.203,1.217),(4.2435,-1.203,2.263),(4.2435,-.367,2.263)])
# mesas nido + velador
def nido(x,y,r,h):
    lathe('nd','marmolp',[(0,h),(r,h),(r+.002,h-.004),(r,h-.012),(0,h-.012)][::-1],(x,y,0),56);lathe('nd2','negro',[(r-.004,h-.012),(r+.0035,h-.012),(r+.0035,h-.022),(r-.004,h-.022)][::-1],(x,y,0),48,smooth=False)
    for a in(30,150,270): q=math.radians(a);cyl('nd3','negro',(x+r*.95*math.cos(q),y+r*.95*math.sin(q),.008),(x+r*.95*math.cos(q),y+r*.95*math.sin(q),h-.012),.006,8)
    tube('nd4','negro',[(x+r*.95*math.cos(q),y+r*.95*math.sin(q),.008) for q in np.linspace(0,2*PI,41)[:-1]],.006,8,closed=True)
nido(3.98,.325,.165,.53);nido(3.72,.335,.14,.41);nido(3.93,-1.82,.165,.50) ;nido(3.66,-1.80,.14,.385)
for lx,ly in((4.04,.325),(4.04,-1.86)):
    z=.53 if ly>0 else .50
    lathe('vd','plast',[(0,0),(.05,0),(.05,.006),(.006,.012),(.006,.22)],(lx,ly,z),32);lathe('vd_p','amarillo',[(.058,.205),(.040,.31)],(lx,ly,z),40);lathe('vd_p2','amarillo',[(.039,.31),(.057,.205)],(lx,ly,z),40);[tube('vd_r','amarillo',[(lx+(.0585-.018*t)*math.cos(q),ly+(.0585-.018*t)*math.sin(q),z+.205+.105*t) for t in(0,1)],.0016,5) for q in np.linspace(0,2*PI,37)[:-1]]
bar('ctl','negro',(3.63,-1.86,.395),(3.70,-1.76,.395),.04,.016)
# ---------------- tele y aire
box('tv','negro',(.03,.062),(-1.555,-.325),(1.115,1.815),.004);box('tv2','negro',(0,.03),(-1.2,-.7),(1.3,1.65),.004);quad('tv_s','pantalla',[(.0628,-1.547,1.128),(.0628,-.333,1.128),(.0628,-.333,1.807),(.0628,-1.547,1.807)])
apr=[(0,.0),(.10,-.004),(.155,.02),(.192,.075),(.200,.13),(.198,.255),(.185,.285),(.16,.295),(0,.295)]
def aire(y0,y1,z):
    n=len(apr);o=obj('ac','plast',[(d,y,z+h) for y in(y0,y1) for d,h in apr],[(i,(i+1)%n,n+(i+1)%n,n+i)[::-1] for i in range(n)]+[tuple(range(n)),tuple(range(n,2*n))[::-1]]);bm=bmesh.new();bm.from_mesh(o.data);bmesh.ops.recalc_face_normals(bm,faces=bm.faces);bm.to_mesh(o.data);bm.free();bev(o,.006,3,25)
    box('ac2','negro',(.112,.165),(y0+.03,y1-.03),(z+.004,z+.012));bar('ac3','plast',(.143,y0+.03,z+.010),(.143,y1-.03,z+.010),.06,.006,up=(.45,0,-1))
    box('ac4','etq',(.1985,.2005),(y0+.13,y0+.25),(z+.13,z+.255));[box('ac5',m,(.2003,.2010),(y0+.14,y0+.17+.008*i),(z+.225-i*.013,z+.235-i*.013)) for i,m in enumerate(('etq3','amarillo','etq2','rojo'))];box('ac6','grisint',(.1995,.2008),(y1-.44,y1-.38),(z+.10,z+.112))
aire(-1.47,-.52,1.945)
# ---------------- bano
bx,by0_,by1_=-1.75,-7.45,-4.98
def pared(n,p,**k): return quad(n,'marmol',p,'bano')
F='bano'
quad('b_piso','marmolpiso',[(bx,by0_,.002),(-.24,by0_,.002),(-.24,by1_,.002),(bx,by1_,.002)],F)['uvd']=0
quad('b_umb','marmolpiso',[(-.24,ya,.001),(-.12,ya,.001),(-.12,yb,.001),(-.24,yb,.001)],F)['uvd']=0
quad('b_te','techo',[(bx,by1_,C),(-.24,by1_,C),(-.24,by0_,C),(bx,by0_,C)],F)
for n,p in dict(a=[(bx,by0_,0),(bx,by1_,0),(bx,by1_,C),(bx,by0_,C)][::-1],b=[(-.24,by1_,0),(bx,by1_,0),(bx,by1_,C),(-.24,by1_,C)],c=[(bx,by0_,0),(-.24,by0_,0),(-.24,by0_,C),(bx,by0_,C)][::-1]).items(): quad('b_p'+n,'marmol',p,F)['uvd']=0
for y0,y1,z0 in((by0_,ya,0),(yb,by1_,0),(ya,yb,2.05)): quad('b_pd','marmol',[(-.2405,y1,z0),(-.2405,y0,z0),(-.2405,y0,C),(-.2405,y1,C)],F)['uvd']=0
for n in('b_piso','b_umb','b_te','b_pa','b_pb','b_pc'):
    pass
jx=-1.40;jy=-5.70;box('b_j','marmol',(bx,jx),(jy,by1_),(0,C),**ban)
# juntas de porcelanato (.60 x 1.20)
jt=lambda x,y,z:box('jt','junta',x,y,z,grp=F);e=.0012
for z in(1.2,): 
    jt((bx,bx+e),(by0_,jy),(z,z+.003));jt((jx,jx+e),(jy,by1_),(z,z+.003));jt((bx,jx),(jy-e,jy),(z,z+.003));jt((jx,-.24),(by1_-e,by1_),(z,z+.003));jt((bx,-.24),(by0_,by0_+e),(z,z+.003));jt((-.2405-e,-.2405),(by0_,ya-.06),(z,z+.003));jt((-.2405-e,-.2405),(yb+.06,by1_),(z,z+.003))
for y in(-7.1,-6.5,-5.9): jt((bx,bx+e),(y,y+.003),(0,C));jt((bx,-.24),(y,y+.003),(.002,.0032))
for x in(-.80,): jt((x,x+.003),(by1_-e,by1_),(0,C));jt((x,x+.003),(by0_,by0_+e),(0,C))
jt((jx,jx+e),(-5.33,-5.327),(0,C));jt((bx,-.24),(-5.3,-5.297),(.002,.0032));jt((-1.0,-.997),(by0_,by1_),(.002,.0032))
for a,b,o,p,q in [((bx,by0_,C),(bx,jy,C),(1,0,0),-1,-1),((bx,jy,C),(jx,jy,C),(0,-1,0),-1,1),((jx,jy,C),(jx,by1_,C),(1,0,0),1,-1),((jx,by1_,C),(-.24,by1_,C),(0,-1,0),-1,-1),((-.24,by0_,C),(-.24,by1_,C),(-1,0,0),-1,-1),((bx,by0_,C),(-.24,by0_,C),(0,1,0),-1,-1)]: prism('b_cr','moldura',cr,a,b,o,F,p,q)
# vanitory
vy0,vy1,vf=-6.66,jy,-1.335
box('vt','cuarzo',(bx,vf+.01),(vy0,vy1),(.835,.86),.002,**ban);box('vt','cuarzo',(bx,bx+.015),(vy0,vy1),(.86,.93),.001,**ban);box('vt','cuarzo',(bx,vf+.01),(vy1-.015,vy1),(.86,.93),.001,**ban)
ny=-5.98;box('vb','roble',(bx,vf-.02),(vy0,ny),(.42,.815),**ban)
for a,b in((vy0,(vy0+ny)/2),((vy0+ny)/2,ny)): box('vd_','roble',(vf-.02,vf-.001),(a+.0025,b-.0025),(.42,.812),.001,**ban)
box('vh','hueco',(vf-.021,vf-.0195),(vy0,ny),(.418,.833),**ban)
for y in((ny,ny+.018),(vy1-.02,vy1-.002)): box('vn','roble',(bx+.02,vf-.001),y,(.42,.835),.001,**ban)
for z in((.42,.438),(.61,.628),(.817,.835)): box('vn','roble',(bx+.02,vf-.001),(ny,vy1-.002),z,.001,**ban)
box('vn','roble',(bx+.005,bx+.02),(ny,vy1),(.42,.835),**ban)
def ovalo(n,mat,prof,c,sx,sy,grp='bano',seg=56):
    o=lathe(n,mat,prof,(0,0,0),seg,grp);o.matrix_world=Matrix.Translation(Vector(c))@Matrix.Diagonal((sx,sy,1,1));return o
ovalo('ba','loza',[(.0,.0),(.105,.0),(.135,.02),(.178,.075),(.200,.125),(.200,.130),(.192,.130),(.168,.080),(.12,.036),(.03,.024),(0,.024)],(-1.53,-6.33,.86),.95,1.18);lathe('ba_d','cromo',[(.022,.0),(.020,.006),(0,.009)],(-1.53,-6.33,.884),24,F)
gx,gy=-1.695,-6.33 
cyl('bg','cromo',(gx,gy,.86),(gx,gy,1.07),.021,28,F);tube('bg','cromo',[(gx,gy,1.045),(gx+.06,gy,1.058),(gx+.125,gy,1.045)],.013,14,F);cyl('bg','cromo',(gx+.115,gy,1.045),(gx+.119,gy,1.025),.011,14,F);bar('bg','cromo',(gx-.01,gy,1.082),(gx+.07,gy,1.112),.03,.010,F)
box('es','aluminio',(bx+.001,bx+.012),(vy0+.02,-5.73),(.96,1.93),**ban);quad('espejo','espejo',[(bx+.0128,vy0+.026,.966),(bx+.0128,-5.736,.966),(bx+.0128,-5.736,1.924),(bx+.0128,vy0+.026,1.924)],'espejo')
# difusor, jabonera
k=count();box('df','cristal',(-.032,.032),(-.032,.032),(0,.062),.006,grp='vidrio');box('df','verdeliq',(-.028,.028),(-.028,.028),(.004,.035),.004,**ban);cyl('df','negro',(0,0,.062),(0,0,.09),.013,16,F)
for i,(a,b) in enumerate(((.05,.03),(-.055,.02),(.02,-.055),(-.02,.05),(.04,-.02))): cyl('df','negro',(0,0,.07),(a*1.3,b*1.3,.255-.01*i),.0015,6,F)
place(since(k),(-1.62,-5.86,.86),20)
k=count();box('jb','loza',(-.034,.034),(-.034,.034),(0,.115),.010,**ban);box('jb','roble',(.0335,.0355),(-.012,.012),(.03,.085),.001,**ban);cyl('jb','cromo',(0,0,.115),(0,0,.15),.010,16,F);bar('jb','cromo',(0,0,.155),(.045,0,.15),.012,.009,F);place(since(k),(-1.63,-6.56,.86),-15)
cyl('tl','cromo',(-1.55,jy,1.52),(-1.55,jy-.006,1.52),.024,24,F);cyl('tl','cromo',(-1.55,jy,1.52),(-1.55,jy-.07,1.52),.011,18,F);llave((-1.55,jy,1.14),(0,-1,0),mod='enchufe',grp=F);llave((-.2405,yb+.17,1.14),(-1,0,0),k=2,grp=F)
# inodoro
def rrect(w,l,r,n=8):
    P=[]
    for cx,cy,a0 in((w/2-r,l/2-r,0),(-w/2+r,l/2-r,PI/2),(-w/2+r,-l/2+r,PI),(w/2-r,-l/2+r,1.5*PI)): P+=[(cx+r*math.cos(a0+k*PI/2/n),cy+r*math.sin(a0+k*PI/2/n)) for k in range(n+1)]
    return P
def loft(n,mat,secs,c,grp='bano'):
    V=[];N=None;F_=[]
    for w,l,r,z,oy in secs:
        P=rrect(w,l,r);N=len(P);V+=[(c[0]+x,c[1]+y+oy,c[2]+z) for x,y in P]
    for i in range(len(secs)-1): F_+=[(i*N+k,i*N+(k+1)%N,(i+1)*N+(k+1)%N,(i+1)*N+k) for k in range(N)]
    F_+=[tuple(range(N))[::-1],tuple(range((len(secs)-1)*N,len(secs)*N))];return bev(obj(n,V,F_,mat,smooth=True,grp=grp),.006,3,50)
ix,iy=-.86,by1_
loft('in','loza',[(.27,.50,.09,0,-.33),(.27,.50,.09,.03,-.33),(.255,.47,.09,.14,-.32),(.30,.54,.10,.29,-.335),(.36,.60,.11,.385,-.345),(.365,.605,.11,.40,-.345)],(ix,iy,0))
loft('in_t','loza',[(.365,.45,.13,.402,-.425),(.37,.455,.13,.415,-.425),(.365,.45,.13,.438,-.425),(.34,.42,.12,.446,-.425)],(ix,iy,0))
loft('in_m','loza',[(.36,.165,.03,.39,-.095),(.375,.175,.03,.55,-.095),(.38,.178,.03,.76,-.095)],(ix,iy,0));loft('in_m2','loza',[(.392,.188,.03,.762,-.097),(.392,.188,.03,.785,-.097),(.375,.17,.03,.795,-.097)],(ix,iy,0));lathe('in_b','cromo',[(.021,0),(.019,.006),(0,.006)],(ix,iy-.095,.794),24,F)
# duchador higienico
cyl('dh','cromo',(-1.14,by1_,.62),(-1.14,by1_-.05,.62),.018,16,F);cyl('dh','cromo',(-1.17,by1_-.045,.62),(-1.10,by1_-.045,.62),.012,14,F);tube('dh','cromo',[(-1.17,by1_-.045,.62),(-1.18,by1_-.05,.5),(-1.15,by1_-.05,.37),(-1.12,by1_-.045,.45),(-1.125,by1_-.045,.60)],.006,8,F);tube('dh','cromo',[(-1.125,by1_-.045,.60),(-1.125,by1_-.06,.71)],.013,12,F)
# cortina de ducha
cyl('bc','plast',(bx,-6.74,2.0),(-.24,-6.74,2.0),.0135,18,F)
def cdu(a,b): 
    z=.10+b*1.86;ph=a*9*2*PI+.8*nz((a*4,0,8),1);k=.55+.45*(1-b);return (-1.70+a*1.42,-6.74+.026*k*(math.sin(ph)+.3*math.sin(2.3*ph))+.012*nz((a*5,b*2,9),1),z-.012*(abs(math.sin(ph/2)))*(b>.97))
grid('bc1','ctela',cdu,300,30,F,lambda a,b:(a*2.2/.2,b*1.86/.2));
def cdu2(a,b):
    p=cdu(a,.80+b*.2);e=(1-b)*.0;z=p[2]-(1-b)*.016*abs(math.sin(a*2.2/.07*PI)) if b<.05 else p[2];return (p[0],p[1]+.010,z)
grid('bc2','ctela',cdu2,440,12,F,lambda a,b:(a*2.2/.2,b*.37/.2))
for i in range(12): x=-1.69+i*1.40/11;tube('bcg','cromo',[(x,-6.74+.019*math.cos(q),1.985+.026*math.sin(q)) for q in np.linspace(0,2*PI,17)[:-1]],.0016,6,F,closed=True)
box('du_b','marmolpiso',(bx,-.24),(-6.78,-6.70),(0,.05),.004,**ban)
# columna de ducha, jabones
dx_=bx+.055;dy=-7.02;cyl('dc','cromo',(dx_,dy,1.02),(dx_,dy,2.12),.0105,18,F)
for z in(1.95,1.09): cyl('dc','cromo',(bx,dy,z),(bx+.012,dy,z),.028,24,F);cyl('dc','cromo',(bx,dy,z),(dx_+.015,dy,z),.014,16,F)
cyl('dc','cromo',(dx_+.02,dy-.05,1.62),(dx_+.02,dy+.045,1.62),.021,24,F)
tube('dc','cromo',[(dx_+.025,dy-.045,1.60),(dx_+.04,dy-.055,1.70),(dx_+.075,dy-.075,1.80)],lambda t:.012+.004*t,14,F);d=Vector((.8,-.25,-.55)).normalized();p=Vector((dx_+.08,dy-.078,1.815));cyl('dc','cromo',p-d*.012,p+d*.014,.042,32,F);cyl('dc2','grisint',p+d*.014,p+d*.0155,.036,28,F)
cyl('dm','cromo',(bx+.06,dy-.13,1.0),(bx+.06,dy+.13,1.0),.021,24,F);[cyl('dm','cromo',(bx,dy+s*.075,1.0),(bx+.06,dy+s*.075,1.0),.027,24,F) for s in(-1,1)];bar('dm','cromo',(bx+.075,dy,1.01),(bx+.15,dy,1.03),.03,.012,F)
tube('dh2','cromo',[(dx_+.025,dy-.05,1.60),(dx_+.03,dy-.07,1.4),(dx_+.05,dy-.10,1.12),(dx_+.07,dy-.15,.93),(dx_+.06,dy-.10,.86),(dx_+.03,dy-.04,.93),(bx+.06,dy-.02,.985)],.0065,10,F)
box('jbn','negro',(bx,bx+.012),(-7.42,-7.18),(1.25,1.42),.003,**ban)
for y in(-7.38,-7.30,-7.22): lathe('jbb','ambar',[(0,0),(.034,0),(.035,.006),(.035,.115),(.028,.135),(.014,.143),(.014,.15)],(bx+.052,y,1.255),28,F);lathe('jbt','negro',[(.036,-.004),(.0365,.004)],(bx+.052,y,1.255),24,F);cyl('jbc','negro',(bx+.052,y,1.40),(bx+.052,y,1.428),.015,18,F);cyl('jbc','negro',(bx+.052,y,1.428),(bx+.052,y,1.452),.005,10,F);bar('jbc','negro',(bx+.048,y,1.456),(bx+.092,y,1.450),.016,.010,F)
# luces y extractor
def dic(x,y): lathe('dc_a','plast',[(.045,0),(.045,-.006),(.032,-.008),(.030,.0)],(x,y,C),32,F);lathe('dc_l','foco',[(.030,-.002),(0,-.002)],(x,y,C),24,F)
dic(-1.05,-6.1);dic(-1.0,-7.05);box('ext','plast',(-1.0,-.84),(-5.62,-5.46),(C-.02,C),.006,**ban);box('ext','negro',(-.96,-.88),(-5.58,-5.50),(C-.0215,C-.0195),**ban)
# ---------------- balcon
B='balcon';Y1=1.80;xl,xr=-.35,4.10
quad('bl_p','marmolpiso',[(xl,.68,.05),(xr,.68,.05),(xr,Y1,.05),(xl,Y1,.05)],B)['uvd']=0
for x in(.6,1.8,3.0): box('bl_j','junta',(x,x+.003),(.68,Y1),(.05,.0512),grp=B)
box('bl_j','junta',(xl,xr),(1.26,1.263),(.05,.0512),grp=B)
box('bl_u','marmolpiso',(wx0,wx1),(.655,.80),(.05,.15),.003,**bal)
box('bl_m1','revoque',(xl,wx0),(.68,.70),(0,2.55),**bal);box('bl_m2','revoque',(wx1,xr),(.68,.72),(0,2.55),**bal);box('bl_m3','revoque',(wx0,wx1),(.68,.70),(wz1,2.55),**bal)
box('bl_pil','revoque',(3.33,3.52),(.68,.84),(.05,2.5),.004,**bal)
box('bl_t','revoquecl',(xl-.2,xr+.3),(.68,2.05),(2.5,2.7),**bal);box('bl_v','revoque',(xl-.2,xr+.3),(1.78,2.05),(2.30,2.5),.004,**bal)
box('bl_a','revoque',(xl,xr),(Y1,1.99),(-.3,.76),**bal);box('bl_a2','revoquecl',(xl,xr),(Y1-.01,2.0),(.76,.79),.006,**bal)
box('bl_i','revoque',(xl-.18,xl),(.68,2.03),(-.3,2.6),.004,**bal);box('bl_c','revoque',(3.86,xr+.3),(1.52,2.05),(-.3,2.6),.004,**bal);box('bl_c2','revoque',(xr,xr+.2),(.68,2.05),(0,2.6),**bal)
ab=lambda *a,**k:box('br','aluminio',*a,b=.004,grp=B,**k)
ab((xl,3.86),(1.855,1.935),(1.17,1.215));ab((xl,3.86),(1.875,1.915),(.83,.865))
for x in(-.28,.62,1.36,2.08,2.98,3.80): ab((x-.022,x+.022),(1.87,1.92),(.785,1.175))
for a,b in((-.26,.60),(.64,1.34),(1.38,2.06),(2.10,2.96),(3.0,3.78)): quad('bvid','vidrio',[(a,1.895,.865),(b,1.895,.865),(b,1.895,1.17),(a,1.895,1.17)],'vidrio')
# persianas plegadas
def pers(x,y0,y1,z0=.07,z1=2.27):
    for y in((y0,y0+.075),(y1-.075,y1)): box('ps','aluminio',(x-.02,x+.02),y,(z0,z1),.002,**bal)
    for z in((z0,z0+.11),(z1-.10,z1),): box('ps','aluminio',(x-.02,x+.02),(y0,y1),z,.002,**bal)
    n=int((z1-z0-.21)/.048)
    for i in range(n): z=z0+.125+i*(z1-z0-.235)/(n-1);bar('ps2','aluminio',(x,y0+.07,z),(x,y1-.07,z),.050,.007,B,up=(.65,0,1))
pers(3.44,.86,1.50);pers(3.52,.88,1.49);pers(3.60,.86,1.50)
for z in(.4,1.2,2.0): cyl('psb','negro',(3.415,1.49,z-.05),(3.415,1.49,z+.05),.008,8,B)
def sillon(x,y,ang):
    k=count();g=B;W=.29
    for s in(-1,1):
        yy=s*W;P=[(.26,yy,.62),(.255,yy,.012),(-.20,yy,.012),(-.235,yy,.20)]
        for a,b in zip(P,P[1:]): bar('sb','aluminio',a,b,.022,.034,g,up=(0,1,0) if 0 else (0,0,1) if abs(a[2]-b[2])<.1 else (1,0,0))
        pts=[(.265,yy,.615),(.15,yy,.64),(0,yy,.64),(-.16,yy,.615),(-.27,yy,.575)]
        for a,b in zip(pts,pts[1:]): bar('sb','aluminio',a,b,.034,.022,g)
        bar('sb','aluminio',(-.20,yy*.95,.30),(-.38,yy*.95,.86),.022,.03,g,up=(1,0,0))
    box('sw','wicker',(-.24,.25),(-W+.012,W-.012),(.27,.345),.012,g)
    R=lambda a,b:(-.215-.165*b-.035*math.sin(b*PI),(a-.5)*2*(W-.012)*(1-.05*b),.30+.57*b)
    grid('sr','wicker',R,14,20,g,lambda a,b:(a*.55/.16,b*.6/.16));grid('sr2','wicker',lambda a,b:tuple(np.array(R(a,b))-np.array((.028,0,.006))),14,20,g,lambda a,b:(a*.55/.16,b*.6/.16),flip=True)
    tube('sr3','aluminio',[R(0,0),R(0,.5),R(0,1),R(.5,1.015),R(1,1),R(1,.5),R(1,0)],.016,10,g)
    o=box('sa','almohadon',(-.205,.255),(-W+.022,W-.022),(.345,.415),.028,g,4);place(since(k),(x,y,.05),ang)
sillon(1.03,1.16,28);sillon(2.86,1.17,168)
def mesita(x,y,ang):
    k=count();box('mt','negrobr',(-.24,.24),(-.19,.19),(.425,.437),.003,**bal)
    for s in(-1,1):
        xx=s*.225
        for yy in(-.175,.175): bar('mt','aluminio',(xx,yy,0.01),(xx,yy,.425),.02,.02,B)
        bar('mt','aluminio',(xx,-.175,.011),(xx,.175,.011),.02,.02,B);bar('mt','aluminio',(xx,-.175,.415),(xx,.175,.415),.02,.02,B)
    bar('mt','aluminio',(-.225,0,.011),(.225,0,.011),.02,.02,B);place(since(k),(x,y,.05),ang)
mesita(2.02,1.13,8)
def lan(a,b):
    ea=min(a,1-a);eb=min(b,1-b);sh=.02*nz((a*30,b*14,1),1);return (1.27+a*1.42+sh*(eb<.03),1.0+b*.62+.03*nz((a*40,b*3,2),1)*(eb<.02),.056+.020*(1-math.exp(-min(ea*1.42,eb*.62)/.012))+.010*nz((a*46,b*20,3),1))
grid('ln','lana',lan,190,84,B,lambda a,b:(a*1.42/.5,b*.62/.5))
def canasto(x,y,ang):
    k=count();h=.36
    for i in range(13):
        t=i/12;w=.105-.03*t;z=.01+h*t;c=[(w,w),(-w,w),(-w,-w),(w,-w)]
        for a,b in zip(c,c[1:]+c[:1]): bar('cn','mimbre',(*a,z),(*b,z),.004,.006 if i not in(0,12) else .012,B)
    for s in range(4):
        q=Matrix.Rotation(s*PI/2,3,'Z')
        for j in range(8): u=-1+2*j/7;bar('cn','mimbre',q@Vector((.105,.105*u,.01)),q@Vector((.075,.075*u,.01+h)),.004,.006,B,up=(1,0,0))
    pts=[(0,-.085,.30),(.0,-.14,.36),(0,-.16,.42)] if 0 else [(-.08,0,.33),(-.14,0,.42),(-.06,0,.50),(.06,0,.50),(.14,0,.42),(.08,0,.33)]
    tube('cna','mimbre',[(p[0],p[1]+.0,p[2]) for p in pts],.006,8,B);place(since(k),(x,y,.075),ang)
canasto(1.60,1.42,18)
# unidad exterior del aire
box('ue','plast',(-.28,.50),(1.02,1.32) if 0 else (.78,1.08),(.10,.66),.012,**bal)
for r in np.arange(.03,.235,.022): tube('ue2','grisint',[(-.02+r*math.cos(q),1.083,.38+r*math.sin(q)) for q in np.linspace(0,2*PI,41)[:-1]],.0022,5,B,closed=True)
cyl('ue3','negro',(-.02,1.0801,.38),(-.02,1.0815,.38),.235,48,B);box('ue4','azul',(.30,.42),(1.0801,1.0815),(.50,.56),grp=B);box('ue4','rojo',(.30,.42),(1.0801,1.0815),(.47,.50),grp=B)
# ---------------- edificio de enfrente y paisaje
fu=lambda x:(x+12.4)/27.7   # la textura arranca en x=-12.4 con una franja de canto en sombra
def fac(x0,x1,y):quad('fac','fachada',[(x0,y,-19),(x1,y,-19),(x1,y,32),(x0,y,32)],'fuera',((fu(x0),0),(fu(x1),0),(fu(x1),1),(fu(x0),1)))
def canto(x,y0,y1):quad('fac','fachada',[(x,y0,-19),(x,y1,-19),(x,y1,32),(x,y0,32)],'fuera',((.002,0),(.016,0),(.016,1),(.002,1)))
fac(-11.9,15.3,31)
for x0,x1,s_ in((-11.9,-11,.45),(-6.2,-.2,.6),(6,8,.25),(14.5,15.3,.45)):
    fac(x0,x1,31-s_);canto(x0,31-s_,31);canto(x1,31-s_,31)
canto(-11.9,31,43);canto(15.3,31,43)
RR=400;rad=math.radians
grid('pano','pano',lambda a,b:(.6+RR*math.cos(rad(-50+120*b))*math.sin(rad(-95+190*a)),1.4+RR*math.cos(rad(-50+120*b))*math.cos(rad(-95+190*a)),1.5+RR*math.sin(rad(-50+120*b))),64,40,'fuera')
applyall()
for o in bpy.data.objects:
    if o['grp']=='bano' and o.data.materials[0].name.startswith('marmol') and o.name[:3] in('b_p','b_u'):pass
nt=0
for o in bpy.data.objects:o.data.calc_loop_triangles();nt+=len(o.data.loop_triangles)
print('objetos',len(bpy.data.objects),'triangulos',nt)
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath('rec/casa.blend'))
