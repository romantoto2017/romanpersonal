H=2.75;X,Y=5.8,5.6
piso(0,X,0,Y,'losalobby');cielor(0,X,0,Y,H);muro('y',Y,.0,X,H,'microc');muro('x',X,0,Y,H,'pared',[(2.2,4.3,.95,2.65)]);muro('y',0,0,X,H,e=-.1);muro('x',-1.6,0,Y,H,e=-.1);piso(-1.6,0,0,Y,'losalobby');cielor(-1.6,0,0,Y,H);muro('y',Y,-1.6,0,H);muro('y',0,-1.6,0,H,e=-.1)
box('cl','pared',(0,.5),(5.0,Y),(0,H));zoc([(X,0,X,Y,-1,0),(.5,Y,X,Y,0,-1),(.5,5.0,.5,Y,1,0),(0,5.0,.5,5.0,0,-1)],h=.12)
ventana('x',X,2.2,4.3,.95,2.65,1,2,luz=2.2);fondo('f_jardin','x',X+5,-6,12,-1.5,5,1)
# mampara de vidrio esmerilado a rayas
def par(a,b,z0,z1):box('ma','aluminio',(-.03,.03),(a,b),(z0,z1),.003)
par(0,5.0,0,.05);par(0,5.0,H-.05,H)
for y in(0,1.75,3.5,3.97,4.95):par(y,y+.05,0,H)
par(3.97,5.0,2.12,2.18)
quad('vi','vidrio',[(0,0,0),(0,5,0),(0,5,H),(0,0,H)],'vidrio')
M('esme',(214,222,216),.7)
r=random.Random(4)
for i in range(150):
    y=.08+i*.0325
    if any(abs(y-q)<.05 for q in(1.77,3.5,3.97,4.97)):continue
    u=y/5;z1=.55+1.5*min(1,u*1.3)+.08*r.random();z0=.35-.25*u+.1*r.random()
    if y>3.97:z1=min(z1,2.05)
    quad('ra','esme',[(.004,y,z0),(.004,y+.017,z0),(.004,y+.017,z1),(.004,y,z1)]);quad('ra','esme',[(-.004,y+.017,z0),(-.004,y,z0),(-.004,y,z1),(-.004,y+.017,z1)])
cyl('ti','negro',(.04,4.06,.95),(.04,4.06,1.15),.012)
tele('y',Y,2.65,1.72,1,1.25,.72);box('ej','plast',(2.9,3.05),(Y-.012,Y),(1.2,1.29),.003)
# aparador
k=count();box('ap','roble',(1.95,3.55),(Y-.46,Y-.02),(.46,.90),.004);girauv(since(k))
for i in range(4):box('ap','plast',(1.985+i*.385,1.985+i*.385+.375),(Y-.468,Y-.455),(.485,.875),.003)
for x in(2.1,3.4):
    for y in(Y-.42,Y-.08):cyl('ap','roble',(x,y,.47),(x+(.07 if x>3 else -.07),y-(.04 if y<Y-.2 else 0),0),.018,10)
def silla(x,y,a):
    k=count()
    def f(s,t):  # respaldo envolvente
        q=math.radians(-118+236*s);h=.42+.40*t*(.55+.45*math.cos(q*.75)**2);R=.27+.03*t;return(R*math.sin(q)*1.02,R*math.cos(q)*.92+.0,h)
    grid('si','pana',f,28,6,uv=lambda a,b:(a*3,b));grid('si','pana',lambda s,t:tuple(Vector(f(s,t))*1+Vector((math.sin(math.radians(-118+236*s))*.045,math.cos(math.radians(-118+236*s))*.045,0))),28,6,uv=lambda a,b:(a*3,b),flip=True)
    P=[Vector(f(i/28,1))+Vector((math.sin(math.radians(-118+236*i/28))*.0225,math.cos(math.radians(-118+236*i/28))*.0225,0)) for i in range(29)];tube('si','pana',P,.024,8)
    for s in(0,1):
        P=[Vector(f(s,t/5))+Vector((math.sin(math.radians(-118+236*s))*.0225,math.cos(math.radians(-118+236*s))*.0225,0)) for t in range(6)];tube('si','pana',P,.024,8)
    box('si','pana',(-.25,.25),(-.27,.24),(.40,.49),.04,seg=4);box('si','roble',(-.245,.245),(-.25,.23),(.365,.405),.012)
    for sx in(-1,1):
        for sy in(-1,1):tube('sp','roble',[(sx*.22,sy*.21,.38),(sx*.25,sy*.25,0)],lambda t:.020-.007*t,10)
    place(since(k),(x,y,0),a)
def mesao(x,y,a,b,base):
    n=48;pr=[(1,0),(1.0,.012),(.985,.022)]
    v=[(x+a*r*math.cos(2*PI*i/n),y+b*r*math.sin(2*PI*i/n),.735+z) for r,z in((.965,-.012),(1,0),(1,.012),(.99,.018)) for i in range(n)];f=[(q*n+i,q*n+(i+1)%n,(q+1)*n+(i+1)%n,(q+1)*n+i) for q in range(3) for i in range(n)]+[tuple(range(3*n,4*n)),tuple(range(n))[::-1]]
    o=obj('me',v,f,'cuarzo');boxuv(o);lathe('me',base,[(.30,0),(.28,.02),(.20,.4),(.24,.72)],(x,y,0),36)
mesao(3.75,2.95,.86,.62,'gris');mesao(1.3,3.75,.62,.62,'gris')
for x,y,a in((3.75,1.98,180),(2.72,3.05,80),(4.85,3.0,-88),(3.7,3.95,3),(.75,3.0,140),(1.95,3.15,-140),(.6,4.35,45),(1.8,4.5,-20)):silla(x,y,a)
palmera(4.6,4.75,0,1.15,13,3);palmera(.5,.55,0,1.5,12,5)
k=count();box('sb','blanco',(-.38,.38),(-.34,.36),(.16,.42),.05,seg=4);box('sb','blanco',(-.42,.42),(.22,.42),(.16,.78),.07,seg=4);[box('sb','blanco',(s*.42-.07,s*.42+.07),(-.34,.36),(.12,.60),.05,seg=4) for s in(-1,1)];[cyl('sb','negro',(sx*.36,sy*.3,.17),(sx*.36,sy*.3,0),.015) for sx in(-1,1) for sy in(-1,1)];place(since(k),(1.45,.85,0),190)
for x in(1.2,3.0,4.8):
    for y in(1.2,3.4):dic(x,y,H,20,(1,.95,.88),115)
area((-1.5,2.5,1.5),(1,0,0),(4,2),50,(.95,.98,.99))
E.update(env=[[(2.9,1.6,1.4),(0,0,0),(X,Y,H)]],libre=[[0,X,0,Y]],tapado=[[2.45,5.15,1.7,4.25],[.3,2.3,2.7,4.8],[0,1.05,0,1.1],[1.0,1.95,.4,1.35],[1.9,3.6,5.1,Y],[4.2,5.1,4.4,5.2],[0,.5,4.9,Y]],lw=(5.6,3.2,2),ev=1.3,paseo=[[2.7,.5,1.45,2.6,4.5,1.1,0],[2.45,1.2,1.45,3.6,4.2,1.0,5],[2.3,1.35,1.45,.9,4.6,1.0,5],[4.3,.9,1.45,2.2,5.4,1.1,6]])
lugar('Reuniones',2.6,.5,2.9,4,1.1)
