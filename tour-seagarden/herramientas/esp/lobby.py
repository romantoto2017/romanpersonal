H=3.0;X,Y=9.6,8.0
piso(0,X,-.2,Y,'losalobby');muro('x',0,-.2,6.3,H+.6,'microc',e=-.15);muro('y',6.3,0,1.35,H,'microc',e=.15);muro('x',1.35,6.45,Y,H,'microc',e=-.15);muro('x',X,-.2,Y,H+.6,'pared')
# techo: bandeja blanca y espejo ahumado con juntas negras
mx0,mx1,my0,my1,ZM=1.3,8.9,.6,5.35,3.32
for x0,x1,y0,y1 in((0,X,-.2,my0),(0,X,my1,Y),(0,mx0,my0,my1),(mx1,X,my0,my1)):box('te','techo',(x0,x1),(y0,y1),(H,H+.5))
box('tm','negrobr',(mx0,mx1),(my0,my1),(ZM+.004,ZM+.03));quad('em','espejot',[(mx0,my1,ZM),(mx1,my1,ZM),(mx1,my0,ZM),(mx0,my0,ZM)],'espejo')
for i in range(1,5):x=mx0+(mx1-mx0)*i/5;box('ju','negro',(x-.009,x+.009),(my0,my1),(ZM-.004,ZM))
for i in range(1,3):y=my0+(my1-my0)*i/3;box('ju','negro',(mx0,mx1),(y-.009,y+.009),(ZM-.004,ZM))
# fachada vidriada
muro('y',-.2,0,X,H+.5,'pared',[(.5,9.1,0,2.8)],e=-.15);ventana('y',-.2,.5,9.1,0,2.8,-1,6,luz=1.7);fondo('f_jardin','y',-9,-10,20,-1,7,1)
# fondo de madera con estantes
YB=7.85;box('fw','rlam',(1.35,2.05),(YB-.35,YB),(0,H));box('fw','rlam',(6.05,X),(YB-.35,YB),(0,H));box('fw','rlam',(2.05,6.05),(YB-.02,YB+.05),(0,H));box('fw','rlam',(2.05,6.05),(YB-.35,YB),(2.62,H));box('fw','rlam',(2.05,6.05),(YB-.35,YB),(0,.92))
for x in(1.7,7.2,8.4):box('fj','marronosc',(x-.002,x+.002),(YB-.3515,YB-.35),(0,H))
for x in(2.05,2.75,4.75,5.45,6.02):box('es','rlam',(x,x+.03),(YB-.35,YB),(.92,2.62))
k=count()
for x0,x1,zs in((2.08,2.75,(1.75,)),(2.78,4.75,(1.36,1.80,2.22)),(4.78,5.45,(2.0,)),(5.48,6.02,(1.42,1.86,2.22))):
    for z in zs:box('es','rlam',(x0,x1),(YB-.35,YB),(z,z+.03));box('el','led',(x0+.02,x1-.02),(YB-.06,YB-.05),(z-.008,z-.002))
girauv([o for o in since(k) if o.name.startswith('es')])
def ob(n,x,z,s=1):
    p=(x,YB-.2,z)
    if n=='j':lathe('or','plast',[(.04,0),(.09,.05),(.105,.12),(.07,.19),(.03,.22),(.035,.26)],p,24)
    if n=='c':lathe('or','blanco',[(.05,0),(.075,.04),(.07,.10),(.04,.13)],p,20)
    if n=='v':lathe('or','gris',[(.03,0),(.035,.14),(.02,.17),(.022,.2)],p,16)
    if n=='l':[box('or',m,(x-.14,x+.14),(YB-.3,YB-.1),(z+i*.032,z+i*.032+.03),.003) for i,m in enumerate(('blanco','hueso','grisosc'))]
    if n=='a':
        for a in(-.5,0,.6):tube('or','laton',[(x,YB-.2,z),(x+a*.1,YB-.2,z+.18),(x+a*.25,YB-.2,z+.30)],.003,5);[lathe('or','amar',[(0,-.02),(.02,0),(0,.02)],(x+a*.25+q*.03,YB-.2,z+.3+abs(q)*.02),8) for q in(-1,0,1)]
for t in(('j',2.4,1.78),('l',3.05,1.39),('v',3.25,1.83),('v',3.4,1.83),('c',4.35,1.83),('c',3.4,2.25),('c',3.85,2.25),('c',4.3,2.25),('a',5.1,1.4),('c',5.7,1.89),('v',5.72,2.25),('v',5.84,2.25),('c',3.95,1.39)):ob(*t)
lathe('ob','plast',[(.045,0),(.045,-.03),(.03,-.07),(0,-.075)],(5.9,7.3,H),16)
# mostrador
k=count();box('mo','rlam',(3.0,8.9),(6.02,6.62),(0,.42));girauv(since(k));box('mo','pizarra',(2.9,9.0),(5.95,6.05),(.42,1.14),.006);box('mo','pizarra',(2.9,9.0),(5.95,6.7),(1.10,1.14),.006);box('mo','pizarra',(2.9,2.96),(5.95,6.7),(.42,1.14),.004)
for x in(4.5,7.4):box('mn','negro',(x-.28,x+.28),(6.5,6.53),(1.2,1.52),.006);box('mn','negro',(x-.03,x+.03),(6.5,6.55),(1.12,1.25))
# cantero con plantas
for i,(y,h,sd) in enumerate(((.7,1.5,1),(1.6,2.1,2),(2.5,2.2,3),(3.35,1.9,4),(4.3,1.3,5),(5.0,1.9,6),(5.75,1.2,7))):alocasia(.42,y,0,h,7 if h>1.6 else 9,sd)
# alfombra, sillones, mesas
piso(1.25,7.3,.75,5.2,'alflobby',.012,grp='mueble');box('al','hueso',(1.25,7.3),(.75,5.2),(0,.0115))
def sofa(x0,x1,y0,y1,lado,n):
    """respaldo sobre 'lado' (-x o +x); n almohadones"""
    d=.26;r=(x0,x0+d) if lado<0 else (x1-d,x1);a=(x0+d,x1) if lado<0 else (x0,x1-d);L=(y1-y0)/2
    for i in range(2):blando('telag',(x0,x1),(y0+i*L+.002,y0+(i+1)*L-.002),(.05,.24),.02);blando('telag',a,(y0+i*L+.004,y0+(i+1)*L-.004),(.235,.43),.045)
    blando('telag',r,(y0,y1),(.05,.68),.05);blando('telag',(x0,x1),(y1-.24,y1),(.05,.58),.05)
    for i in range(n):y=y0+.35+i*(y1-y0-.95)/(n-1);cojin(((r[1]+.13) if lado<0 else r[0]-.13,y,.68),.62,.52,.24,90 if lado<0 else -90,-16,'telag' if i!=n-1 else 'pana',seed=i+int(x0))
sofa(1.0,2.05,1.55,4.75,-1,4)
sofa(5.9,7.1,1.3,3.9,1,3);blando('telag',(5.4,6.2),(4.15,4.9),(.05,.42),.045)
box('ml','gris',(1.05,1.95),(.98,1.5),(.42,.50),.006);box('ml','gris',(1.05,1.95),(.98,1.04),(0,.45),.006);box('ml','negrobr',(1.1,1.9),(1.06,1.48),(.04,.08))
M('marmolc',(222,218,210),.1,tex='marble2.jpg',tile=1.2);box('mc','marmolc',(3.0,4.05),(2.35,3.85),(.36,.40),.004)
for x in(3.0,3.85):
    for y in(2.35,3.55):box('mc','gris',(x,x+.2),(y,y+.3),(0,.36),.008)
box('mc','negrobr',(3.05,4.0),(2.4,3.8),(.03,.07),.003)
for x,y in((5.55,2.2),(5.2,4.5)):lathe('mr','marmolc',[(0,.52),(.27,.52),(.275,.51),(.27,.50),(0,.498)],(x,y,0),40);cyl('mr','negro',(x,y,0),(x,y,.5),.018);lathe('mr','negro',[(0,.012),(.16,.012),(.165,0)],(x,y,0),28)
for y in(.2,5.75,7.0):
    for x in(1.7,3.2,4.7,6.2,7.7):dic(x,y,H,16,(1,.88,.72),95)
for y in(1.4,2.8,4.2):dic(.65,y,H,17,(1,.90,.76),80)
for x in(2.4,3.7,5.1,6.6,8.):spot((x,7.2,H-.05),(0,.35,-1),15,(1,.82,.62),80)
E.update(env=[[(4.6,2.6,1.5),(0,-.2,0),(X,7.6,3.1)]],libre=[[0,X,-.1,6.0]],tapado=[[0,2.1,.3,6.3],[2.9,9.0,5.9,7],[2.9,4.15,2.25,3.95],[5.1,7.2,1.2,5.0],[0,1.4,5.5,7]],lw=(4.8,-.2,2.2),ev=.88,tinte=(1.09,1,.88),emi=.7,
 paseo=[[5.0,.3,1.5,2.6,4.6,1.3,0],[4.5,.9,1.5,2.4,5.2,1.25,4],[2.55,1.5,1.45,3.2,6.5,1.3,5],[2.55,4.0,1.45,4.6,7.4,1.45,5],[4.4,5.1,1.5,7,7,1.4,4],[4.7,4.6,1.5,1.2,2.6,.9,4]])
lugar('Lobby',4.9,.4,3,5,1.3);lugar('Recepción',4.6,4.9,5,7.5,1.35);lugar('Living',4.6,1.6,1.2,3.6,.8)
