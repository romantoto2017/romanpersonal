H=2.85;X,Y=6.0,9.6
piso(0,X,0,Y,'travert',giro=0);cielor(0,X,0,Y,H);M('durazno',(236,212,194),.85);M('mostaza',(214,160,92),.8);M('encimera',(52,52,56),.4)
muro('x',0,0,Y,H,'durazno',e=-.1);muro('y',0,0,X,H,'durazno',e=-.1);VX=[(.8,2.9,0,2.45),(3.3,5.4,0,2.45),(5.8,7.9,0,2.45)]
muro('x',X,0,Y,H,'mostaza',VX);muro('y',Y,0,X,H,'paredosc',[(3.35,5.75,0,2.35)])
for a,b,z,w in VX:ventana('x',X,a,b,z,w,1,2,luz=1.1);grid('so','ctela',lambda s,t,a=a,b=b:(X-.05,a-.06+(b-a+.12)*s,2.5-2.42*t),2,2);cyl('ro','plast',(X-.06,a-.06,2.52),(X-.06,b+.06,2.52),.035,12);area((X-.09,(a+b)/2,1.3),(-1,0,0),(b-a,2.3),46,(1,.93,.84))
ventana('y',Y,3.35,5.75,0,2.35,1,2,luz=1.3);box('ro','plast',(3.3,5.8),(Y-.10,Y-.02),(2.32,2.42),.01)
# jardin: cerco verde y arbustos
quad('ce','fv',[(0,Y+3,0),(9,Y+3,0),(9,Y+3,1.9),(0,Y+3,1.9)],'fuera') if 'fv' in MATS else None
fondo('f_jardin','y',Y+4.5,-4,14,-.6,6.2,1);fondo('f_jardin','x',X+5,-8,18,-1.5,6,1)
cr=[(0,-.12),(.02,-.12),(.02,-.09),(.05,-.05),(.05,-.025),(.075,-.015),(.075,0),(0,0)]
for a,b,o in(((X,0,H),(X,Y,H),(-1,0,0)),((1.05,Y,H),(X,Y,H),(0,-1,0)),((0,0,H),(0,3.4,H),(1,0,0)),((1.05,3.4,H),(1.05,5.0,H),(1,0,0))):prism('cr','blanco',cr,a,b,o,grp='a')
zoc([(0,0,0,3.4,1,0),(X,0,X,.8,-1,0),(0,0,X,0,0,1)],h=.12)
# placard nogal
box('pl','nogal',(0,1.02),(3.4,5.0),(0,H));[box('pj','negro',(1.018,1.0215),(y-.002,y+.002),(.08,H)) for y in(3.42,4.2,4.98)];box('pj','negro',(1.02,1.03),(4.24,4.255),(1.0,1.22));box('pj','negro',(.0,1.021),(3.4,5.0),(0,.06))
# parrilla: campana negra, boca, leña
M('camp',(26,27,30),.55)
box('pa','camp',(0,1.05),(5.0,5.12),(0,H));box('pa','camp',(0,1.05),(6.55,6.75),(0,H));box('pa','camp',(0,1.05),(5.12,6.55),(1.72,H));box('pa','camp',(0,1.05),(5.12,6.55),(.82,.98));box('pa','hollin',(0,.06),(5.12,6.55),(0,1.72))
box('pb','ladrillo',(.06,1.052),(5.12,6.55),(.98,1.05),.002);box('pb','ladrillo',(.06,1.04),(6.47,6.55),(1.05,1.72));box('pb','hollin',(.06,1.04),(5.12,5.18),(1.05,1.72))
for i in range(19):box('pb','ceniza',(1.0525,1.054),(5.12+i*.0755,5.124+i*.0755),(.98,1.05))
k=count()
for i in range(26):cyl('pq','negro',(.15,5.28+i*.042,1.16),(.92,5.28+i*.042,1.34),.005,6)
for x,z in((.15,1.16),(.92,1.34)):bar('pq','negro',(x,5.24,z),(x,6.38,z),.02,.03)
for i in range(8):cyl('pq','negro',(.10,5.3+i*.05,1.1),(.10,5.3+i*.05,1.5),.006,6)
bar('mv','acero',(1.05,6.62,1.92),(1.12,6.62,1.92),.03,.03);bar('mv','acero',(1.12,6.62,1.92),(1.12,6.40,1.95),.022,.022)
r=random.Random(9);yy=[]
for f in range(9):
    y=5.17+(.03 if f%2 else 0)
    while y<6.48:
        R=r.uniform(.035,.062);y+=R;z=.05+f*.083+r.uniform(-.01,.01)
        if y+R>6.54 or z+R>.82:break
        x0=.12+r.uniform(0,.1);x1=.88+r.uniform(-.08,.08);cyl('le','tierra',(x0,y,z),(x1,y+r.uniform(-.02,.02),z),R,9);lathe('lc','corte',[(R*.93,0),(0,.001)],(0,0,0),12);o=since(count()-1)[0]
        for l in o.data.loops:
            v=o.data.vertices[l.vertex_index].co;o.data.uv_layers[0].data[l.index].uv=(.5+v.x/R*.44,.5+v.y/R*.44)
        o.matrix_world=Matrix.Translation((x1+.002,o.location.y+y,z))@Matrix.Rotation(PI/2,4,'Y');y+=R+.004
# cocina del fondo y peninsula
YB=Y
box('co','nogal',(1.05,3.0),(YB-.62,YB),(.08,.86));box('co','encimera',(1.05,3.05),(YB-.65,YB),(.86,.90),.003);box('co','negro',(1.05,3.0),(YB-.58,YB),(0,.08))
for x in(1.7,2.35):box('pj','negro',(x-.002,x+.002),(YB-.6215,YB-.62),(.08,.86))
box('pe','nogal',(2.45,3.05),(6.95,YB-.62),(0,.92));box('pe','encimera',(2.38,3.12),(6.85,YB-.60),(.92,.96),.003)
box('al','nogal',(1.72,3.2),(YB-.36,YB),(1.52,2.32),.002);box('pj','negro',(2.45,2.454),(YB-.3615,YB-.36),(1.52,2.32));box('al','camp',(1.05,1.72),(YB-.02,YB),(1.45,2.32));[box('al','camp',(1.05,1.72),(YB-.36,YB),(z,z+.03)) for z in(1.45,1.86,2.29)];box('al','camp',(1.05,1.08),(YB-.36,YB),(1.45,2.32))
box('mi','negro',(1.14,1.64),(YB-.36,YB-.04),(1.485,1.76),.006);box('mi','negrobr',(1.16,1.5),(YB-.364,YB-.36),(1.50,1.745));box('mi','grisosc',(1.51,1.63),(YB-.364,YB-.36),(1.50,1.745))
lathe('ct','rojo',[(.05,0),(.07,.02),(.075,.10),(.05,.2),(.03,.24),(0,.245)],(1.42,YB-.2,1.89),20);cyl('ct','plast',(1.60,YB-.2,1.89),(1.60,YB-.2,2.12),.035);lathe('ct','cristal',[(.05,0),(.055,.09),(.045,.14)],(1.22,YB-.2,1.89),18)
box('ba','acero',(1.35,1.85),(YB-.52,YB-.14),(.901,.905),.002);box('ba','negro',(1.38,1.82),(YB-.49,YB-.17),(.9055,.906))
tube('gr','cromo',[(1.62,YB-.09,.9),(1.62,YB-.09,1.25)]+[(1.62,YB-.19+.10*math.cos(t),1.25+.10*math.sin(t)) for t in np.linspace(.2,PI,9)]+[(1.62,YB-.29,1.1)],.012,10)
lathe('pv','cromo',[(.065,0),(.07,.05),(.06,.16),(.045,.2),(0,.205)],(2.2,YB-.2,.9),24);bar('pv','negro',(2.28,YB-.2,.95),(2.28,YB-.2,1.08),.02,.02)
for x in(2.45,2.52,2.6):lathe('fr','cristal',[(.026,0),(.026,.1),(.015,.12)],(x,YB-.22,.9),12)
for x in(2.25,2.36,2.47):box('en','negro',(x,x+.085),(YB-.012,YB),(1.12,1.24),.003)
# mesas y sillas de cuerda
def cuerda(x,y,a):
    k=count();M_=lambda s,t:(lambda q:(.285*math.sin(q)*(1+.10*t),.27*math.cos(q)*(1+.08*t)+.02,.44+.36*t*(.62+.38*max(0,math.cos(q*.8)))))(math.radians(-128+256*s))
    n=22
    for i in range(n):
        for sg in(1,-1):tube('cu','cuerdab',[M_(min(1,max(0,(i+.5)/n+sg*.045*math.sin(t*PI*2.0))),t) for t in np.linspace(0,1,6)],.0055,4)
    for t in(.36,.68):tube('cu','cuerdab',[M_(s,t) for s in np.linspace(0,1,24)],.006,4)
    tube('cu','cuerdab',[M_(s,1) for s in np.linspace(0,1,28)],.019,7);tube('cu','hueso',[M_(s,0) for s in np.linspace(0,1,20)],.012,6)
    lathe('cs','telag',[(.262,0),(.275,.025),(.262,.05),(.2,.06),(0,.062)],(0,0,.425),28)
    for sx in(-1,1):
        for sy in(-1,1):tube('pt','hueso',[(sx*.20,sy*.18,.43),(sx*.235,sy*.225,0)],.012,7)
    place(since(k),(x,y,0),a)
M('cuerdab',(214,206,192),.95)
def mesa(x,y0,y1):
    k=count();box('me','rlam',(x-.5,x+.5),(y0,y1),(.70,.765),.004);[box('me','rlam',(x-.3,x+.3),(y,y+.09),(0,.70),.003) for y in(y0+.45,y1-.54)];jit(since(k))
    for i in range(3):
        y=y0+.42+i*(y1-y0-.84)/2;cuerda(x-.62,y,90);cuerda(x+.62,y,-90)
    cuerda(x,y0-.18,180);cuerda(x,y1+.18,0)
mesa(4.35,1.75,4.15);mesa(4.35,5.35,7.75)
# rincon de estar
piso(.45,2.85,.35,2.7,'yute',.012,grp='mueble')
def butaca(x,y,a,w=.74,n=1):
    k=count()
    for sx in(-1,1):
        for sy in(-.36,.34):bar('bu','hueso',(sx*w/2,sy,0),(sx*w/2,sy,.60 if sy<0 else .66),.035,.035,up=(1,0,0))
        bar('bu','roble',(sx*w/2,-.40,.61),(sx*w/2,.38,.64),.06,.025);bar('bu','hueso',(sx*w/2,-.36,.26),(sx*w/2,.34,.24),.03,.04)
    bar('bu','roble',(-w/2,-.36,.27),(w/2,-.36,.27),.03,.05);bar('bu','hueso',(-w/2,.34,.58),(w/2,.34,.58),.03,.04)
    for i in range(n):
        u=-w/2+.03+i*(w-.06)/n;v=u+(w-.06)/n;blando('tela',(u,v),(-.38,.30),(.28,.45),.055);j=count();blando('tela',(u,v),(-.09,.09),(0,.50),.07);m=Matrix.Translation((0,.27,.42))@Matrix.Rotation(math.radians(-14),4,'X')
        for o in since(j):o.matrix_world=m@o.matrix_world
    place(since(k),(x,y,0),a)
butaca(1.75,3.0,8);butaca(.55,1.35,90,1.6,2)
def ovalm(x,y,a,b,h):
    n=40;v=[(x+a*q*math.copysign(abs(math.cos(t))**.8,math.cos(t)),y+b*q*math.copysign(abs(math.sin(t))**.8,math.sin(t)),h+z) for q,z in((.97,-.028),(1,-.015),(1,0),(.985,.004)) for t in np.linspace(0,2*PI,n+1)[:-1]];o=obj('mc',v,[(q*n+i,q*n+(i+1)%n,(q+1)*n+(i+1)%n,(q+1)*n+i) for q in range(3) for i in range(n)]+[tuple(range(3*n,4*n)),tuple(range(n))[::-1]],'rlam');boxuv(o);o['uvd']=1
    for s in(-1,1):bar('mc','roble',(x+s*a*.5,y-.02,h-.02),(x+s*a*.62,y+b*.4,0),.04,.03);bar('mc','roble',(x+s*a*.5,y-.02,h-.02),(x+s*a*.62,y-b*.4,0),.04,.03)
ovalm(1.75,1.35,.55,.36,.40);ovalm(.45,2.62,.24,.22,.52);cuerda(.85,3.05,60) if 0 else None
split('x',0,2.35,H-.05,-1,1.3)
box('in','plast',(0,.02),(2.95,3.2),(1.5,1.8),.003);box('in','grisosc',(0,.012),(2.70,2.86),(1.52,1.8),.002);box('in','plast',(0,.04),(2.86,2.94),(1.08,1.3),.01);tube('in','plast',[(.03,2.9,1.08),(.04,2.92,1.0),(.03,2.87,1.02)],.004,5)
# luminarias
for x,y in((4.3,6.4),(4.3,2.6)):lathe('lu','marronosc',[(.23,0),(.23,-.12),(.222,-.12)],(x,y,H),40);lathe('lu','lampara',[(.22,-.105),(0,-.105)],(x,y,H),32);area((x,y,H-.13),(0,0,-1),(.35,.35),22,(1,.82,.6))
for x,y in((3.2,4.3),(3.2,8.0),(1.4,1.6)):box('ap','plast',(x-.03,x+.03),(y-.11,y+.11),(H-.05,H-.0),.003);spot((x,y,H-.08),(0,0,-1),14,(1,.86,.68),110)
box('pn','negro',(2.65,2.85),(7.6,7.75),(H-.04,H),.004)
c=Vector((2.75,7.68,1.95))
for (R,a,b) in((.27,.35,.2),(.24,1.35,.9)):
    m=Matrix.Rotation(b,3,'Z')@Matrix.Rotation(a,3,'X');P=[c+m@Vector((R*math.cos(t),R*math.sin(t),0)) for t in np.linspace(0,2*PI,41)[:-1]];tube('pn','led',P,.010,8,closed=True)
    for i in(0,13,27):cyl('pn','negro',P[i],(2.75,7.68,H-.03),.0015,4)
E['luces'].append(dict(t='punto',p=(2.75,7.68,1.9),w=12,c=(1,.84,.62),r=.2));spot((.75,5.8,1.66),(-.2,0,-1),9,(1,.7,.42),130)
E.update(env=[[(3.1,3.9,1.5),(0,0,0),(X,Y,H)]],libre=[[0,X,0,Y]],tapado=[[3.4,5.3,1.15,4.75],[3.4,5.3,4.8,8.3],[0,1.1,3.3,7],[1.0,3.1,8.9,Y],[2.35,3.15,6.8,9],[1.1,2.35,.9,1.8],[1.3,2.2,2.6,3.5],[0,.95,.5,2.9]],lw=(5.9,4,2),ev=1.15,emi=.6,tinte=(1,1,1),
 paseo=[[3.1,.4,1.5,3.3,6,1.2,0],[2.85,1.7,1.5,2.0,7.5,1.25,4],[2.75,3.9,1.5,.9,6.0,1.2,5],[2.0,5.7,1.45,.4,5.95,1.0,4],[1.75,7.0,1.45,1.7,9.6,1.3,4],[2.9,5.2,1.5,4.4,2.2,.8,5],[2.95,4.2,1.5,1.0,1.4,.6,4]])
lugar('Parrillero',3.0,.6,2.6,7,1.2);lugar('Parrilla',2.1,5.7,.3,5.9,1.1);lugar('Mesas',2.9,5.1,4.6,2.6,.8)
