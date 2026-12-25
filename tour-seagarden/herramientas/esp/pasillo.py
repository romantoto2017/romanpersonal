H=2.5;Y=9.2;X=1.62
piso(0,2.5,-.6,Y,'travert');cielor(0,2.5,-.6,Y,H)
muro('x',0,-.6,Y,H,'pared',[(4.6,5.5,0,2.1),(6.6,7.5,0,2.1)],e=-.15);muro('y',Y,0,2.5,H,'pared');muro('y',-.6,0,2.5,H,'pared',e=-.1)
cr=[(0,-.12),(.02,-.12),(.02,-.09),(.05,-.05),(.05,-.025),(.075,-.015),(.075,0),(0,0)]
for a,b,o in(((0,-.6,H),(0,Y,H),(1,0,0)),((0,Y,H),(X,Y,H),(0,-1,0))):prism('cr','blanco',cr,a,b,o,grp='a')
zoc([(0,-.6,0,4.52,1,0),(0,5.58,0,6.52,1,0),(0,7.58,0,Y,1,0)],h=.12)
for a in(4.6,6.6):   # puertas de los departamentos
    for y in((a-.08,a),(a+.9,a+.98)):box('pm','blanco',(-.02,.02),y,(0,2.18),.005)
    box('pm','blanco',(-.02,.02),(a-.08,a+.98),(2.1,2.18),.005);box('pu','plast',(-.09,-.05),(a,a+.9),(0,2.1),.003);cyl('pp','acero',(-.05,a+.8,1.02),(.0,a+.8,1.02),.012);bar('pp','acero',(-.005,a+.82,1.02),(-.005,a+.68,1.02),.012,.02)
M('roblo',(142,98,62),.5,nrm='oak_n.png',ns=.35,tile=.8);M('rob2',(70,46,30),.7)
# bloques de varillas y nichos de ascensores
def var(x0,y0,y1,ret=True):
    kk=count();box('vb','rob2',(x0+.022,2.5),(y0+.01,y1-.01),(0,H-.02))
    n=int((y1-y0)/.046)
    for i in range(n):y=y0+.012+i*(y1-y0-.02)/n;box('va','roblo',(x0,x0+.026),(y,y+.029),(.0,H-.03))
    if ret:
        for i in range(int((2.0-x0)/.046)):box('va','roblo',(x0+.004+i*.046,x0+.033+i*.046),(y1-.012,y1+.012),(0,H-.03));box('va','roblo',(x0+.004+i*.046,x0+.033+i*.046),(y0-.012,y0+.012),(0,H-.03))
    jit([o for o in since(kk) if o.name.startswith('va')])
box('vb','pared',(X+.1,2.5),(6.75,Y),(0,H))
var(X,-.6,2.6);var(X,3.75,4.65);var(X,5.75,6.75)
for a,b in((2.6,3.75),(4.65,5.75)):
    box('as','acero',(2.02,2.06),(a,b),(0,H));box('as','aceroosc',(1.99,2.03),(a+.08,a+.13),(0,2.2));box('as','aceroosc',(1.99,2.03),(b-.13,b-.08),(0,2.2));box('as','aceroosc',(1.99,2.03),(a+.08,b-.08),(2.15,2.22));box('as','negro',(2.015,2.021),((a+b)/2-.003,(a+b)/2+.003),(0,2.15))
for y in(4.2,6.25):box('bt','acero',(X-.012,X),(y-.04,y+.04),(1.0,1.28),.003);cyl('bt','negro',(X-.014,y,1.1),(X-.011,y,1.1),.014,16);cyl('bt','negro',(X-.014,y,1.18),(X-.011,y,1.18),.014,16)
# espejo oval con luz atras
c=(0,1.75,1.33);A,B=.46,.93;n=64
o=obj('es','espejo',[(.045,c[1]+A*math.cos(2*PI*i/n),c[2]+B*math.sin(2*PI*i/n)) for i in range(n)],[tuple(range(n))],grp='espejo')if 0 else obj('es',[(.045,c[1]+A*math.cos(2*PI*i/n),c[2]+B*math.sin(2*PI*i/n)) for i in range(n)],[tuple(range(n))],'espejo',grp='espejo')
ring=[(c[1]+math.cos(2*PI*i/n),c[2]+math.sin(2*PI*i/n)) for i in range(n)]
def aro(r,x0,x1,m):
    v=[(x,c[1]+(A-r)*math.cos(2*PI*i/n),c[2]+(B-r)*math.sin(2*PI*i/n)) for x in(x0,x1) for i in range(n)];obj('ea',v,[(i,(i+1)%n,n+(i+1)%n,n+i) for i in range(n)],m,smooth=True)
aro(-.003,.030,.046,'acero');aro(.02,.004,.03,'ledf')
v=[(.046,c[1]+(A-r)*math.cos(2*PI*i/n),c[2]+(B-r)*math.sin(2*PI*i/n)) for r in(-.003,.012) for i in range(n)];obj('ea',v,[(i,(i+1)%n,n+(i+1)%n,n+i) for i in range(n)],'acero')
# matafuego, carteles, puerta del fondo
cyl('mt','rojo',(.10,3.95,1.05),(.10,3.95,1.45),.062,24);lathe('mt','rojo',[(.062,0),(.05,.04),(.02,.06),(0,.06)],(.10,3.95,1.45),24);tube('mt','negro',[(.10,3.95,1.5),(.10,4.0,1.55),(.15,4.0,1.4),(.15,3.98,1.15)],.009,8);bar('mt','negro',(.10,3.92,1.53),(.10,4.04,1.56),.02,.015)
box('ct','rojo',(.0,.004),(3.87,4.03),(1.68,1.86));box('ct','rojo',(.0,.004),(3.9,4.0),(.86,.96));box('ct','rojo',(.0,.05),(3.5,3.6),(2.02,2.14),.01)
box('pf','plast',(.62,1.5),(Y-.03,Y),(0,2.12),.004);box('pf','blanco',(.54,.62),(Y-.045,Y),(0,2.2),.004);box('pf','blanco',(.54,1.6),(Y-.045,Y),(2.12,2.2),.004);box('ct','grisosc',(.98,1.16),(Y-.034,Y-.03),(1.72,1.8));box('ct','plast',(.3,.37),(Y-.01,Y),(1.0,1.12),.003)
box('ri','plast',(.80,.83),(-.2,8.6),(H-.012,H))
for y in np.arange(.4,8.6,1.35):
    box('rl','negro',(.795,.835),(y-.16,y+.16),(H-.03,H-.01));box('rl','led',(.80,.83),(y-.15,y+.15),(H-.0315,H-.030));spot((.815,y,H-.05),(0,0,-1),26,(1,.93,.84),120)
lathe('se','plast',[(.05,0),(.05,-.02),(.035,-.04),(0,-.042)],(.8,6.9,H),20)
E.update(env=[[(.8,3.2,1.4),(0,-.6,0),(X,Y,H)]],libre=[[0,X,-.5,Y]],tapado=[[0,.17,3.85,4.05]],lw=(.8,3,2.6),ev=1.05,tinte=(1,1,1.02),
 paseo=[[.85,-.2,1.5,.55,3,1.3,0],[.9,.75,1.5,.35,3.2,1.25,3],[.95,2.3,1.5,1.0,6,1.3,4],[.75,4.6,1.5,.95,9,1.3,5]])
lugar('Pasillo',.9,-.1,.7,4,1.2);lugar('Ascensores',.7,4.4,1.9,2.9,1.2)
