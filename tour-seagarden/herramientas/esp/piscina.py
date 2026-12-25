# las dos piletas: afuera y<0, adentro y>.3; la fachada con la puerta de 3x3 paños esta en y=0
FX0,FX1,HF=-.0,8.4,4.9;YI=11.6;HI=4.35
M('vaso',(92,190,192),.5,tex=None);M('vaso2',(206,222,210),.6);M('fach',(232,214,196),.93,nrm='stucco_n.png',ns=.5,tile=.5,spec=.2);M('cemp',tex='cemento.jpg',nrm='cemento_n.png',ns=.4,r=.6,tile=2.6);M('muroh',(196,182,164),.95,nrm='stucco_n.png',ns=.5,tile=.5,spec=.2)
def pileta(x0,x1,y0,y1,za,prof,playa=None,esc=None):
    """vaso con borde; playa=(y_fin,prof) banco humedo del lado y0"""
    P=[((x0,y0),(x1,y0)),((x1,y0),(x1,y1)),((x1,y1),(x0,y1)),((x0,y1),(x0,y0))]
    for (a,b),(c,d) in P:quad('va','vaso',[(a,b,-.099),(c,d,-.099),(c,d,-prof),(a,b,-prof)])
    quad('va','vaso',[(x0,y0,-prof),(x1,y0,-prof),(x1,y1,-prof),(x0,y1,-prof)])
    if playa:
        yf,p=playa;box('pl','vaso2',(x0,x1),(y0,yf),(-prof,-p),.01)
    if esc:
        for i,(xa,xb,ya,yb,z) in enumerate(esc):box('pl','vaso',(xa,xb),(ya,yb),(-prof,z),.01)
    # juntas de las placas del fondo
    for x in np.arange(x0+.9,x1-.1,.9):box('jn','jun',(x-.003,x+.003),(y0,y1),(-prof,-prof+.002))
    for y in np.arange(y0+.9,y1-.1,.9):box('jn','jun',(x0,x1),(y-.003,y+.003),(-prof,-prof+.002))
    quad('ag','agua',[(x0,y0,za),(x1,y0,za),(x1,y1,za),(x0,y1,za)],'agua')
M('jun',(120,176,176),.7)
def deck(x0,x1,y0,y1,hx0,hx1,hy0,hy1,mat,giro=0):
    for a,b,c,d in((x0,hx0,y0,y1),(hx1,x1,y0,y1),(hx0,hx1,y0,hy0),(hx0,hx1,hy1,y1)):piso(a,b,c,d,mat,0,giro)
# ---- afuera
PX0,PX1,PY0,PY1=-1.0,3.9,-17.5,-1.3;XL,XR,YF=-4.5,8.4,-22.
deck(XL,XR+3,YF,0,PX0,PX1,PY0,PY1,'losagris')
pileta(PX0,PX1,PY0,PY1,-.07,1.35,(-13.6,.26),[(PX1-1.5,PX1,-13.6,-13.2,-.62),(PX1-1.5,PX1,-13.2,-12.8,-.95)])
M('borde',(222,212,196),.7,nrm='stucco_n.png',ns=.2,tile=.5)
for a,b,c,d in((PX0-.32,PX0,PY0-.32,PY1+.32),(PX1,PX1+.10,PY0-.32,PY1+.32),(PX0,PX1,PY0-.32,PY0),(PX0,PX1,PY1,PY1+.32)):box('bo','borde',(a,b),(c,d),(-.10,.012),.006)
box('rj','grisosc',(5.0,5.16),(YF,-.3),(.0,.003))
for y in np.arange(YF,-.3,.05):box('rj','acero',(5.012,5.148),(y,y+.03),(.003,.006))
for x in(1.3,2.7):box('sk','plast',(x-.15,x+.15),(PY1+.003,PY1+.01) and (PY1-.012,PY1),(-.20,-.02),.004);box('sk','negro',(x-.11,x+.11),(PY1-.014,PY1-.011),(-.11,-.05))
tube('bp','acero',[(1.2,PY0-.25,.0),(1.2,PY0-.25,.78),(1.2,PY0-.1,.92),(1.2,PY0+.35,.9),(1.2,PY0+.62,.62),(1.2,PY0+.62,-.26)],.022,12);tube('bp','acero',[(1.8,PY0-.25,.0),(1.8,PY0-.25,.78),(1.8,PY0-.1,.92),(1.8,PY0+.35,.9),(1.8,PY0+.62,.62),(1.8,PY0+.62,-.26)],.022,12)
# cerco: muro bajo, postes y malla verde
box('mb','muroh',(XL-.2,XL),(YF,4),(0,1.05),.01);box('mb','borde',(XL-.24,XL+.03),(YF,4),(1.05,1.10),.006)
for y in np.arange(YF+.6,4,2.6):
    box('ps','hormigon',(XL-.16,XL-.04),(y-.06,y+.06),(1.10,2.75),.008);
for y in np.arange(YF+.6,1.5,2.6):grid('ml','malla',lambda a,b,y=y:(XL-.10+.03*math.sin(a*PI)*math.sin(b*PI)+.012*math.sin(a*23),y+.06+a*2.48,1.12+b*1.42-.03*math.sin(a*PI)*b),14,5,uv=lambda a,b:(a*2,b*1.2))
r=random.Random(12)
def mata(y,h,w,n=230):
    for i in range(n):
        a=r.uniform(0,2*PI);q=r.random()**.6;p=Vector((XL+.10+.14*q*abs(math.cos(a)),y+w*q*math.sin(a),h*(.12+.88*r.random())*(1-.35*q)));L=r.uniform(.09,.16);d=Vector((r.uniform(.1,.9),r.uniform(-1,1),r.uniform(-.5,.7))).normalized();s=d.cross(Vector((0,0,1))).normalized()*L*.42
        obj('mt',[p,p+d*L*.5+s,p+d*L,p+d*L*.5-s],[(0,1,2,3),(3,2,1,0)],('hoja','hoja2','hoja2')[i%3])
    for i in range(5):tube('mt','tallo',[(XL+.08,y+r.uniform(-.1,.1),0),(XL+.06,y+r.uniform(-w,w)*.6,h*.6),(XL+.05,y+r.uniform(-w,w),h)],.005,4)
for i,y in enumerate(np.arange(-20.5,-1,1.35)):mata(y+r.uniform(-.2,.2),r.uniform(.9,1.45),r.uniform(.35,.6))
def butacon(x,y,a):
    k=count()
    for s in(-1,1):
        tube('bt','marronosc',[(s*.34,-.34,0),(s*.36,-.34,.56),(s*.36,-.1,.60),(s*.35,.34,.66),(s*.33,.40,0)],.017,8)
        for i in range(16):q=i/15;y0=-.32+.68*q;bar('bw','marronosc',(s*.345,y0,.17),(s*.36,y0,.585+.07*q),.012,.022,up=(0,1,0))
    for i in range(17):x0=-.33+.66*i/16;bar('bw','marronosc',(x0,.36,.17),(x0,.42,.70),.022,.012)
    tube('bt','marronosc',[(-.34,.38,.66),(-.33,.43,.71),(.33,.43,.71),(.34,.38,.66)],.017,8);box('bt','marronosc',(-.35,.35),(-.34,.38),(.15,.19),.01)
    blando('lona',(-.32,.32),(-.36,.30),(.25,.41),.055);cojin((0,.27,.63),.62,.50,.20,0,-14,'lona',seed=int(abs(y)*3));place(since(k),(x,y,0),a)
for i,y in enumerate(np.arange(-19.6,-1.6,1.05)):
    if i%3!=2:butacon(XL+.85,y,90+r.uniform(-9,9))
    else:lathe('mv','marronosc',[(.0,.42),(.21,.42),(.215,.41),(.21,.40),(0,.40)],(XL+.8,y,0),28);cyl('mv','marronosc',(XL+.8,y,0),(XL+.8,y,.40),.02);lathe('mv','marronosc',[(0,.02),(.15,.015),(.155,0)],(XL+.8,y,0),24)
sombrilla(-2.25,-11.6,1.5,2.3);sombrilla(-2.3,-5.6,1.5,2.3);sombrilla(6.35,-7.2,1.55,2.35)
for i,y in enumerate((-13.4,-12.55,-10.9,-10.05,-8.4,-7.75+1.05,-5.0,-4.15,-2.6)):reposera(6.75,y,-90,48 if i%4 else 40)
# fachada del fondo y ala de dos pisos
DX0,DX1,DH=1.05,4.35,3.75
muro('y',0,FX0,FX1,HF,'fach',[(DX0,DX1,0,DH)],e=.13);box('mu','fach',(FX0-.12,FX1),(-.10,.3),(HF-.02,HF+.22),.02,grp='a');pass
box('mu','cemp',(FX0,DX0),(.13,.3),(0,HI+.3),grp='a');box('mu','cemp',(DX1,7.7),(.13,.3),(0,HI+.3),grp='a');box('mu','cemp',(DX0,DX1),(.13,.3),(DH,HI+.3),grp='a')
def puerta(y):
    m=.075;b=lambda a,c,d,e,f=0:box('ve','aluminio',(a,c),(y-.045+f,y+.045-f),(d,e),.004,seg=1)
    b(DX0,DX0+m,0,DH);b(DX1-m,DX1,0,DH);b(DX0,DX1,DH-m,DH);b(DX0,DX1,0,.05);w=(DX1-DX0)/3
    for i in(1,2):b(DX0+w*i-m/2,DX0+w*i+m/2,0,DH,.006)
    for z in(1.42,2.6):b(DX0,DX1,z-m/2,z+m/2,.008)
    quad('vi','vidrio',[(DX0,y,0),(DX1,y,0),(DX1,y,DH),(DX0,y,DH)],'vidrio')
puerta(.12)
box('ap','negro',(.42,.50),(-.09,0),(1.45,1.75),.004)
# ala derecha (x>=8.4): planta baja retirada, columnas y balcon arriba
XA=8.4;ZP=2.95
piso(XA,XA+3,YF,0,'losagris',.001);box('al','fach',(XA,XA+3.0),(YF,0),(ZP-.05,ZP+.28),.01);box('al','fach',(XA,XA+.22),(YF,0),(ZP+.28,ZP+.72),.01)
box('al','fach',(XA+2.6,XA+2.8),(YF,0),(0,6.4));box('al','fach',(XA-.55,XA+3),(YF-.3,.3),(6.15,6.55),.12,seg=4);cielor(XA,XA+2.6,YF,0,6.14,'fach');cielor(XA,XA+2.6,YF,0,ZP-.052,'fach')
for i,y in enumerate(np.arange(YF+.2,0,4.35)):
    box('al','fach',(XA-.10,XA+.42),(y,y+.5),(0,6.2),.012);box('ap','negro',(XA-.19,XA-.10),(y+.2,y+.32),(1.95,2.42),.005);box('ap','lampara',(XA-.197,XA-.19),(y+.215,y+.305),(1.98,2.39))
    for z0,z1 in((.0,2.35),(ZP+.28,5.5)):
        a,b=y+.95,y+3.95
        box('ve','negrobr',(XA+2.575,XA+2.6),(a,b),(z0+.05,z1));[box('ve','aluminio',(XA+2.55,XA+2.6),(q-.035,q+.035),(z0,z1)) for q in(a,(a+b)/2,b)];[box('ve','aluminio',(XA+2.55,XA+2.6),(a,b),(q-.035,q+.035)) for q in(z0+.04,z1)]
    bar('br','negro',(XA+.10,y+.5,ZP+1.22),(XA+.10,y+4.35,ZP+1.22),.045,.035);[bar('br','negro',(XA+.10,q,ZP+.72),(XA+.10,q,ZP+1.22),.03,.03) for q in(y+.6,y+2.4,y+4.25)];quad('br','vidrio',[(XA+.10,y+.5,ZP+.74),(XA+.10,y+4.35,ZP+.74),(XA+.10,y+4.35,ZP+1.19),(XA+.10,y+.5,ZP+1.19)],'vidrio')
    E['luces'].append(dict(t='area',p=(XA+1.3,y+2.4,2.85),d=(0,0,-1),s=(1.5,2),w=26,c=(1,.86,.7)))
# otro extremo: volumen negro, reposeras, muro y las torres
box('nb','grisosc',(-3.6,1.6),(YF-3.2,YF-.0),(0,3.4),.01);box('nb','negrobr',(-.4,.7),(YF-.0,YF+.01),(0,2.2));[box('nb','aluminio',(q-.03,q+.03),(YF,YF+.02),(0,2.2)) for q in(-.4,.15,.7)];box('nb','aluminio',(-.43,.73),(YF,YF+.02),(2.17,2.23))
box('mb','muroh',(1.6,XA+3),(YF-.2,YF),(0,1.05),.01);box('mb','muroh',(XL,-3.6),(YF-.2,YF),(0,1.05),.01)
for x in(-2.4,-1.4,1.8,2.8,3.9):reposera(x,YF+1.5,180,42)
def torre(x0,x1,y0,y1,h,rep):
    T=lambda p,w:quad('to','torre',p,'fuera',((0,0),(w,0),(w,h/60),(0,h/60)))
    T([(x0,y1,0),(x1,y1,0),(x1,y1,h),(x0,y1,h)],rep);T([(x0,y0,0),(x0,y1,0),(x0,y1,h),(x0,y0,h)],rep);T([(x1,y0,0),(x1,y1,0),(x1,y1,h),(x1,y0,h)],rep)
torre(4,22,-72,-54,62,.6);torre(-22,-8,-120,-100,58,.5)
Z=90
for ax,c,a,b in(('y',150,-160,160),('y',-160,-160,160),('x',-160,-160,150),('x',160,-160,150)):quad('ci','cielo',[R3(ax,c,a,-2),R3(ax,c,b,-2),R3(ax,c,b,Z),R3(ax,c,a,Z)],'fuera',((0,0),(1,0),(1,.75),(0,.75)))
quad('ci','cielo',[(-160,-160,Z),(160,-160,Z),(160,150,Z),(-160,150,Z)],'fuera',((0,.75),(1,.75),(1,.75),(0,.75)))
quad('fo','bosque',[(XL-7,-46,-.5),(XL-7,30,-.5),(XL-7,30,13.5),(XL-7,-46,13.5)],'fuera',((0,0),(1,0),(1,1),(0,1)));quad('fo','bosque',[(XL-7,20,-.8),(34,20,-.8),(34,20,12),(XL-7,20,12)],'fuera',((0,0),(.68,0),(.68,1),(0,1)))
M('cesped',(84,112,58),1);quad('gs','cesped',[(XL-.2,YI+.2,-.03),(12,YI+.2,-.03),(12,20,-.03),(XL-.2,20,-.03)]);quad('gs','grava',[(XL,0.3,-.01),(FX0-.05,.3,-.01),(FX0-.05,YI+.2,-.01),(XL,YI+.2,-.01)])
# ---- adentro
IX0,IX1=.15,7.6;QX0,QX1,QY0,QY1=1.05,4.55,1.5,10.3
deck(IX0,IX1,.3,YI,QX0,QX1,QY0,QY1,'cemp');pileta(QX0,QX1,QY0,QY1,-.07,1.4,None,[(QX1-1.5,QX1,QY1-.45,QY1,-.32),(QX1-1.5,QX1,QY1-.9,QY1-.45,-.62),(QX1-1.5,QX1,QY1-1.35,QY1-.9,-.95)])
for a,b,c,d in((QX0-.06,QX0,QY0-.06,QY1+.06),(QX1,QX1+.06,QY0-.06,QY1+.06),(QX0,QX1,QY0-.06,QY0),(QX0,QX1,QY1,QY1+.06)):box('bo','borde',(a,b),(c,d),(-.10,.008),.004)
WX=[(2.2,4.2,.75,1.95),(5.9,6.9,.75,1.95),(8.6,10.4,.75,1.95),(2.6,4.2,2.95,4.0),(5.9,6.9,2.95,4.0),(8.6,10.0,2.95,4.0)]
muro('x',IX0,.3,YI,HI+.3,'cemp',WX,e=-.15)
for w in WX:ventana('x',IX0,*w,-1,luz=4.2)
WE=(.95,4.15,.95,4.1);muro('y',YI,IX0,IX1,HI+.3,'cemp',[WE],e=.2);ventana('y',YI,*WE,1,3,rows=(2.0,3.05),luz=4.2,m=.07);area(((DX0+DX1)/2,.36,DH/2),(0,1,0),(DX1-DX0,DH),310,(.93,.97,1))
# pared de roble con ventana al gimnasio arriba y otra abajo
OW=[(4.0,5.3,.62,1.85),(4.0,5.3,2.75,3.95)];muro('x',IX1,.3,YI,HI+.3,'rlam',OW,e=.2)
for a,b,c,d in OW:
    [box('ve','aluminio',(IX1-.015,IX1+.09),(q0,q1),(z0,z1),.003) for q0,q1,z0,z1 in((a,a+.07,c,d),(b-.07,b,c,d),(a,b,c,c+.07),(a,b,d-.07,d))];box('ve','negrobr',(IX1+.06,IX1+.075),(a,b),(c,d))
for y in(1.55,2.8,6.55,7.8,9.05,10.3):box('jm','marronosc',(IX1-.0015,IX1),(y-.002,y+.002),(0,HI))
box('jm','marronosc',(IX1-.0015,IX1),(.3,YI),(2.3-.002,2.3+.002))
# techo de madera con bandeja blanca y garganta de luz
BX0,BX1,BY0,BY1=.85,5.0,1.2,10.6;M('mtecho',(200,158,116),.45,nrm='rlam_n.png',ns=.2,tile=1.2)
for a,b,c,d in((IX0,BX0,.3,YI),(BX1,IX1,.3,YI),(BX0,BX1,.3,BY0),(BX0,BX1,BY1,YI)):box('tw','mtecho',(a,b),(c,d),(HI,HI+.10),.003)
for a,b,c,d in((BX0-.25,BX0-.2,BY0-.25,BY1+.25),(BX1+.2,BX1+.25,BY0-.25,BY1+.25),(BX0-.25,BX1+.25,BY0-.25,BY0-.2),(BX0-.25,BX1+.25,BY1+.2,BY1+.25)):box('tw','techo',(a,b),(c,d),(HI+.10,HI+.62))
cielor(BX0-.25,BX1+.25,BY0-.25,BY1+.25,HI+.52)
for p,s,d in(((BX0-.1,(BY0+BY1)/2,HI+.16),(BY1-BY0,.08),(.5,0,.85)),((BX1+.1,(BY0+BY1)/2,HI+.16),(BY1-BY0,.08),(-.5,0,.85))):E['luces'].append(dict(t='area',p=p,d=d,s=s,w=620,c=(1,.72,.42)))
for p,s,d in((((BX0+BX1)/2,BY0-.1,HI+.16),(BX1-BX0,.08),(0,.5,.85)),(((BX0+BX1)/2,BY1+.1,HI+.16),(BX1-BX0,.08),(0,-.5,.85))):E['luces'].append(dict(t='area',p=p,d=d,s=s,w=240,c=(1,.72,.42)))
# apliques arriba/abajo
for y in(1.6,5.1,7.6):
    cyl('aq','negro',(IX0+.07,y,2.32),(IX0+.07,y,2.60),.035,16);box('aq','negro',(IX0,IX0+.05),(y-.03,y+.03),(2.42,2.5))
    for s in(-1,1):spot((IX0+.07,y,2.46+s*.16),(0.0,0,s),60,(1,.80,.56),75)
# lamparas tejidas
M('fibra',(196,174,144),.8)
def lampara(x,y,z):
    A=[(.15,.26),(.25,.17),(.17,.08),(.25,-.01),(.15,-.10)]
    k=count()
    for R,h in A:tube('lf','fibra',[(R*math.cos(t),R*math.sin(t),h) for t in np.linspace(0,2*PI,33)[:-1]],.008,6,closed=True)
    for (R,h),(Q,g) in zip(A,A[1:]):
        for i in range(44):t=2*PI*i/44;bar('lf','fibra',(R*math.cos(t),R*math.sin(t),h),(Q*math.cos(t),Q*math.sin(t),g),.005,.005)
    for t in(0,PI/2):bar('lf','negro',(-.15*math.cos(t),-.15*math.sin(t),.26),(.15*math.cos(t),.15*math.sin(t),.26),.006,.006)
    lathe('lf','foco',[(0,-.04),(.035,-.01),(.03,.04),(0,.06)],(0,0,.10),16);cyl('lf','negro',(0,0,.15),(0,0,HI-z),.003,6);lathe('lf','negro',[(.05,HI-z),(.05,HI-z-.02),(0,HI-z-.021)],(0,0,0),20);place(since(k),(x,y,z));E['luces'].append(dict(t='punto',p=(x,y,z+.1),w=60,c=(1,.80,.56),r=.05))
for x,y,z in((6.35,2.4,2.35),(6.7,4.2,2.2),(6.3,6.4,2.35),(6.7,8.3,2.2)):lampara(x,y,z)
for i,y in enumerate((2.3,3.2,4.35,5.2,6.35,7.2,8.35,9.2,10.15)):reposera(6.35,y,-90,46)
tube('bp','acero',[(3.3,QY1+.15,0),(3.3,QY1+.15,.72),(3.3,QY1+.05,.86),(3.3,QY1-.1,.86),(3.3,QY1-1.05,.42),(3.3,QY1-1.12,.30),(3.3,QY1-1.05,.20),(3.3,QY1-.35,.02),(3.3,QY1-.30,-.32)],.022,12)
box('pn','grisosc',(6.55,7.45),(.3,.345),(0,2.12),.004);[box('pn','negro',(a,b),(.3,.36),(c,d),.003) for a,b,c,d in((6.48,6.55,0,2.19),(7.45,7.52,0,2.19),(6.48,7.52,2.12,2.19))];cyl('pn','acero',(6.65,.36,1.02),(6.78,.36,1.02),.01)
box('rv','plast',(IX0+.12,IX0+.24),(1.6,3.4),(0,.004));box('rv','plast',(IX0+.12,IX0+.24),(5.4,7.2),(0,.004));box('rv','plast',(1.2,2.6),(YI-.3,YI-.18),(0,.004))
for x,y in((QX0,3.2),(QX0,8.2),(QX1,5.6)):cyl('nl','plast',(x-.01,y,-.55),(x+.01,y,-.55),.09,24)
E['luces'].append(dict(t='sol',d=(-.62,.34,-.70),w=15,c=(1,.94,.84)))
bpy.context.view_layer.update()
for o in list(bpy.context.scene.collection.objects):
    if o.type=='MESH' and np.mean([(o.matrix_world@Vector(c)).y for c in o.bound_box])>.2:o['reg']=1
E.update(paso=10,cielo=(.66,.80,1.0,1.0),env=[[(1.5,-9,1.9),(-60,-60,-1),(60,40,40)],[(3.9,5.6,1.8),(IX0,.3,0),(IX1,YI,HI+.5)]],
 libre=[[XL,XR+2.5,YF,-.02],[DX0+.1,DX1-.1,-.6,1.0],[IX0,IX1,.3,YI]],tapado=[[PX0-.1,PX1+.1,PY0-.1,PY1+.1],[QX0-.05,QX1+.05,QY0-.05,QY1+.05],[XL,XL+1.35,YF,-1.2],[5.65,XA+.5,-14,-2.0],[5.2,7.6,1.85,10.7],[-3.2,4.4,YF,YF+2.7],[XA-.2,XA+.5,YF,0]],lw=(-6,-20,20),ev=1.25,emi=1.,
 paseo=[[4.75,-19.2,1.65,1.5,0,1.7,0],[4.6,-15.5,1.65,.4,-2,1.3,5],[4.55,-9.5,1.65,-1.2,-5,1.2,6],[4.55,-4.0,1.65,2.6,1,1.7,5],[4.5,-.75,1.65,-.6,-14,1.7,6],[2.7,-.55,1.6,2.8,6,1.3,4],[2.7,.75,1.6,3.6,10,1.5,3],[4.85,1.25,1.6,3.0,11,1.7,4],[4.88,5.5,1.6,1.6,11.5,1.7,5],[4.88,10.7,1.6,2.6,0,1.6,7]])
lugar('Pileta exterior',4.7,-16.5,1.2,-1,1.2);lugar('Jardín y torres',4.5,-.8,-1,-14,2.0);lugar('Pileta climatizada',4.85,1.2,2.8,10,1.3);lugar('Vista a la puerta',4.9,10.8,2.6,0,1.5)
