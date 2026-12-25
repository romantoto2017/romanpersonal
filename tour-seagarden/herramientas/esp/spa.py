H=2.62;X,Y=5.2,5.0
piso(0,X,0,Y,'travert');cielor(-.0,X,0,Y,H)
M('piedra',tex='travert.jpg',nrm='travert_n.png',ns=.3,r=.4,tile=1.2)
muro('y',0,0,X,H,'pared',e=-.1);k=count();muro('x',X,0,Y,H,'piedra');muro('y',Y,0,2.35,H,'piedra');muro('x',0,3.55,Y,H,'piedra',e=-.1);girauv(since(k))
box('gv','verde',(2.35,X),(4.72,Y),(0,H-.18));box('vg','techo',(2.35,X),(3.95,Y),(H-.18,H+.05));box('vg','techo',(1.95,2.35),(0,Y),(H-.18,H+.05))
# frente de cedro con dos puertas de vidrio
P=[(.75,1.5,.1,2.05),(2.2,2.9,.1,2.05)];k=count();muro('x',0,0,3.55,H,'cedro',P,e=-.16);box('cd','cedro',(-.16,.0),(3.50,3.56),(0,H));girauv(since(k))
for a,b,z0,z1 in P:
    for y in((a,a+.045),(b-.045,b)):box('mp','roble',(-.14,.012),y,(z0,z1),.004)
    box('mp','roble',(-.14,.012),(a,b),(z1-.045,z1),.004);box('mp','roble',(-.16,.03),(a,b),(0,z0),.004)
    quad('vi','vidrio',[(-.05,a+.045,z0),(-.05,b-.045,z0),(-.05,b-.045,z1-.045),(-.05,a+.045,z1-.045)],'vidrio')
    k=count();box('ma','roble',(-.045,.05),(a+.03,a+.30) if a>2 else (b-.30,b-.03),(.98,1.03),.008);girauv(since(k))
    for z in(.35,1.05,1.75):box('bi','acero',(-.06,.004),(b-.055,b-.02) if a>2 else (a+.02,a+.055),(z,z+.09),.003)
box('ct','grisosc',(0,.008),(1.68,2.02),(1.86,2.02),.003);foto('sauna','sauna.jpg');quad('ct','sauna',[(.010,1.70,1.88),(.010,2.0,1.88),(.010,2.0,2.0),(.010,1.70,2.0)])
for y in(1.77,1.93):box('tm','acero',(0,.03),(y-.055,y+.055),(1.12,1.27),.006);box('tm','negro',(.03,.032),(y-.035,y+.035),(1.20,1.25))
# interiores: sauna (derecha) y vapor (izquierda)
for a,b,m in((.35,1.72,'cedro'),(1.80,3.35,'cedro')):
    box('in',m,(-2.0,-1.96),(a,b),(0,2.2));box('in',m,(-1.96,-.17),(a-.04,a),(0,2.2));box('in',m,(-1.96,-.17),(b,b+.04),(0,2.2));box('in',m,(-1.96,-.17),(a,b),(2.2,2.24));box('in','roble',(-1.96,-.17),(a,b),(0,.02))
    for z,x0,x1 in((.45,-1.35,-.80),(.92,-1.95,-1.35)):
        for i in range(5):box('bn','roble',(x0+i*(x1-x0)/5,x0+(i+.86)*(x1-x0)/5),(a,b),(z,z+.03),.003)
        for i in range(6):box('bn','roble',(x1-.03,x1-.01),(a,b),(z-.36+i*.06,z-.32+i*.06),.002)
    box('lm','cedro',(-1.96,-1.86),((a+b)/2+.2,(a+b)/2+.42),(1.62,1.9));box('lm','lampara',(-1.86,-1.85),((a+b)/2+.23,(a+b)/2+.39),(1.66,1.86));spot((-1.5,(a+b)/2,2.1),(-.1,0,-1),26,(1,.70,.42),150)
# ducha
box('du','piedra',(0,1.25),(3.56,3.62),(0,.07),.004);box('du','piedra',(1.2,1.26),(3.56,Y),(0,.07),.004);box('du','negro',(.5,.62),(4.2,4.32),(0,.004))
tube('dc','negro',[(0,4.2,2.0),(.38,4.2,2.0),(.42,4.2,1.97)],.011,8);cyl('dc','negro',(.42,4.2,1.955),(.42,4.2,1.97),.10,28);cyl('dc','negro',(0,4.2,2.0),(.012,4.2,2.0),.03);cyl('dc','negro',(0,4.3,1.08),(.03,4.3,1.08),.055,24);bar('dc','negro',(.04,4.3,1.08),(.04,4.3,.98),.02,.015)
# tarima y escalones
k=count();box('ta','cedro',(2.42,X),(1.98,2.02),(0,.80));box('ta','cedro',(2.42,2.46),(1.98,4.72),(0,.80));girauv(since(k))
for x,y in(((2.38,X),(1.92,2.27)),((2.38,2.77),(2.27,4.72)),((4.87,X),(2.27,4.72)),((2.77,4.87),(4.37,4.72))):box('tt','cedro',x,y,(.80,.835),.003)
for i,(d,h) in enumerate(((.33,.60),(.66,.40),(.99,.20))):
    k=count();box('es','cedro',(2.42,3.62),(1.98-d,1.98-d+.34),(0,h-.03));girauv(since(k));k=count();box('es','cedro',(2.40,3.64),(1.98-d-.02,1.98-d+.33),(h-.03,h),.006);girauv(since(k))
# jacuzzi: superficie moldeada
cx,cy,L=3.82,3.32,1.12;zr=.99
def se(u,v,p=5):return (abs(u)**p+abs(v)**p)**(1/p)
sm=lambda a,b,x:max(0,min(1,(x-a)/(b-a)))**2*(3-2*max(0,min(1,(x-a)/(b-a))))
def tina(u,v):
    r=se(u,v,6);out=sm(.93,1.0,r);wob=.03*math.cos(4*math.atan2(v,u));q=se(u,v,4)+wob
    z=zr-.02*sm(.9,1,r)-.18*out**2;a=sm(.86,.72,q);b=sm(.56,.44,se(u*1.05,v*1.05,3.2)+.05*math.sin(3*math.atan2(v,u)));z-=.44*a+.34*b
    z-=.12*a*(1-b)*max(0,math.sin(5*math.atan2(v,u)+.6))**2;return z
N=84;w=lambda t:(2*t-1);grid('ja','loza2',lambda a,b:(cx+L*w(a),cy+L*w(b),tina(w(a),w(b))),N,N) if 0 else None
M('loza2',(240,240,238),.12)
def pj(a,b):
    u,v=w(a),w(b);m=max(abs(u),abs(v));r=se(u,v,6);k=m/r if r>1e-6 else 1;k=1 if m<.5 else 1+(k-1)*sm(.5,1,m);u2,v2=u*k,v*k;return(cx+L*u2,cy+L*v2,tina(u2,v2))
grid('ja','loza2',pj,N,N)
quad('ag','agua',[(cx-.86*L,cy-.86*L,zr-.12),(cx+.86*L,cy-.86*L,zr-.12),(cx+.86*L,cy+.86*L,zr-.12),(cx-.86*L,cy+.86*L,zr-.12)],'agua')
r=random.Random(6)
def jet(u,v,R):
    p=Vector((cx+L*u,cy+L*v,tina(u,v)));e=.01;n=Vector((-(tina(u+e,v)-tina(u-e,v))/(2*e*L),-(tina(u,v+e)-tina(u,v-e))/(2*e*L),1)).normalized();cyl('jt','negro',p-n*.004,p+n*.008,R,20);cyl('jt','grisosc',p+n*.008,p+n*.011,R*.55,14)
for i in range(44):
    t=2*PI*i/44+.05*r.random();q=(.66,.72,.60)[i%3];u,v=q*math.cos(t)*1.12,q*math.sin(t)*1.12;jet(max(-.78,min(.78,u)),max(-.78,min(.78,v)),(.018,.026,.034)[r.randrange(3)])
for u,v in((-.86,-.62),(-.62,.87),(.62,.87),(.87,-.5),(.86,.3),(.2,-.88)):jet(u,v,.034);p=(cx+L*u,cy+L*v,zr+.004);lathe('jl','led',[(.05,0),(.046,.003),(.042,0)],p,24)
for u,v,a in((-.80,.72,45),(.80,.72,-45),(.78,-.78,40)):
    k=count();box('ap','negro',(-.14,.14),(-.045,.045),(0,.05),.02,seg=3);place(since(k),(cx+L*u*.93,cy+L*v*.93,zr-.035),a)
box('pn','negro',(cx-.93*L,cx-.62*L),(cy-.86*L,cy-.70*L),(zr-.004,zr+.006),.003)
tube('ba','acero',[(2.62,2.02,.835),(2.62,2.02,1.62),(2.62,2.05,1.72),(2.62,2.13,1.78),(2.62,2.24,1.74),(2.62,2.62,1.36),(2.62,2.66,1.28),(2.62,2.66,.99)],.021,14);cyl('ba','acero',(2.62,2.02,.835),(2.62,2.02,.85),.04)
for x,y in((.8,.7),(.8,2.4),(1.2,4.3),(2.9,.8),(4.4,1.0),(1.5,1.5)):dic(x,y,H,17,(1,.80,.64),85)
for x in(2.9,4.4):spot((x,4.2,H-.22),(0,.35,-1),15,(1,.80,.6),70)
E['luces'].append(dict(t='area',p=(cx,cy,zr-.35),d=(0,0,1),s=(1.1,1.1),w=16,c=(.86,1,.96)))
box('rj','plast',(.5,1.8),(1.9,2.0),(H-.008,H));box('rj','negro',(.52,1.78),(1.935,1.965),(H-.009,H-.007));lathe('se','plast',[(.05,0),(.05,-.02),(.035,-.04),(0,-.042)],(1.3,2.9,H),20)
E.update(env=[[(1.6,1.6,1.5),(0,0,0),(X,4.75,H)]],libre=[[0,X,0,Y]],tapado=[[2.36,X,.85,Y],[0,1.25,3.5,Y]],camx=[(3.0,1.5,2.2),(3.4,1.9,2.3),(-.8,1.2,1.5),(-.8,2.6,1.5)],lw=(1.6,2.5,2.6),ev=1.0,emi=.6,tinte=(.96,1,1.03),
 paseo=[[3.5,.55,1.55,2.0,3.6,1.2,0],[2.0,.6,1.55,3.6,3.6,1.0,5],[1.75,1.8,1.55,3.9,3.6,.95,4],[1.75,2.5,1.5,.2,3.2,1.3,4],[1.2,2.1,1.5,-1,2.5,1.1,4]])
lugar('Jacuzzi',1.8,.9,3.8,3.4,.9);lugar('Sauna',1.35,2.2,-1,2.5,1.2)
