H=2.85;X,Y=7.6,6.6
M('grisp',(150,150,150),.85);M('telon',(14,14,15),.97,spec=.1)
muro('x',0,0,Y,H,'grisp',e=-.1);muro('x',X,0,Y,H,'grisp');muro('y',0,0,X,H,'grisp',e=-.1);muro('y',Y,0,X,H,'telon');cielor(0,X,0,Y,H)
grid('so','telon',lambda a,b:(X*a,Y-.10-.035*math.sin(a*150),H*b),420,2,uv=lambda a,b:(a*3,b),flip=False)
box('ba','negro',(0,X),(Y-.16,Y-.04),(H-.05,H));zoc([(0,0,0,Y,1,0),(X,.0,X,Y,-1,0),(0,0,X,0,0,1)],h=.13)
# gradas alfombradas con canto negro
piso(0,X,0,Y,'alfcine')
def grada(x0,y0,z0,z1):
    box('gr','alfcine',(x0,X),(y0,Y),(z0,z1));box('gc','negro',(x0-.014,x0+.012),(y0-.014,Y),(z1-.05,z1+.006),.003);box('gc','negro',(x0-.014,X),(y0-.014,y0+.012),(z1-.05,z1+.006),.003);box('gc','negro',(x0-.015,x0+.012),(y0-.015,y0+.012),(z0,z1),.003)
G=((1.75,.45,0,.18),(3.45,1.0,.18,.36),(5.35,1.55,.36,.54))
for g in G:grada(*g)
for x0,y0,z0,z1 in G:
    for x in np.arange(x0+.7,X-.2,1.5):box('lu','led',(x-.035,x+.035),(y0-.017,y0-.014),(z0+.06,z0+.11));spot((x,y0-.05,z0+.10),(0,-.6,-1),2.6,(1,.80,.52),125,.02)
    for y in np.arange(y0+.9,Y,1.7):
        if x0<2:box('lu','led',(x0-.017,x0-.014),(y-.035,y+.035),(z0+.05,z0+.10));spot((x0-.05,y,z0+.09),(-.6,0,-1),2.6,(1,.80,.52),125,.02)
# sillones tipo chaise; miran a -x
def chaise(x,y0,y1,z,s=0,L=1.55):
    k=count();blando('tela',(x,x+L),(y0,y1),(z+.03,z+.24),.03);blando('tela',(x-.01,x+L-.22),(y0+.005,y1-.005),(z+.235,z+.44),.055);blando('tela',(x+L-.22,x+L),(y0,y1),(z+.03,z+.72),.05)
    n=2 if y1-y0>1 else 1;w=(y1-y0)/n
    for i in range(n):
        c=y0+w*(i+.5);cojin((x+L-.34,c,z+.74),w*.92,.60,.27,-90,-17,'tela',seed=s+i);blando('tela',(x+L-.27,x+L-.05),(c-w*.44,c+w*.44),(z+.72,z+.83),.045)
    cojin((x+L-.60,y0+.33,z+.66),.50,.50,.22,-78,-26,'telag',seed=s+5)
    if s%2:cojin((x+L-.58,y1-.33,z+.66),.50,.50,.22,-104,-24,'telag',seed=s+6)
for r,(x,z) in enumerate(((1.95,.18),(3.75,.36),(5.85,.54))):
    b=(1.55,2.1,2.35)[r];chaise(x,b,b+1.35,z,r*10+1);chaise(x,b+1.75,b+3.1 if r<2 else Y-.35,z,r*10+4)
    box('mz','negro',(x+.45,x+1.45),(b+1.39,b+1.71),(z,z+.36),.006)
    if r<1:chaise(x,b+3.14,b+4.3,z,r*10+8)
# pantalla proyectada, consola, sub y parlantes
foto('f_cine','f_cine.jpg',.8);MATS['f_cine'].node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value=0
quad('pa','proy',[(.004,1.55,.98),(.004,5.15,.98),(.004,5.15,2.62),(.004,1.55,2.62)],uv=((0,0),(1,0),(1,1),(0,1))) if 'proy' in MATS else quad('pa','f_cine',[(.004,1.55,.98),(.004,5.15,.98),(.004,5.15,2.62),(.004,1.55,2.62)],uv=((0,0),(1,0),(1,1),(0,1)))
area((.06,3.35,1.8),(1,0,0),(3.4,1.6),14,(.62,.66,.98))
box('co','plast',(.05,.45),(2.5,4.1),(.44,.48),.004);[box('co','plast',(.05,.45),(y,y+.04),(0,.44),.003) for y in(2.5,4.06)];box('co','plast',(.05,.45),(2.5,4.1),(.12,.15),.003)
box('sw','negro',(.06,.56),(1.75,2.3),(0,.52),.01);box('sw','negro',(.12,.40),(2.75,3.15),(.48,.64),.008);box('sw','negro',(.12,.34),(3.45,3.8),(.15,.24),.005)
for y in(.95,5.65):box('sp','negro',(.03,.21),(y-.09,y+.09),(.0,.98) if y<1 else (.62,.92),.008)
for y in(1.1,Y-.45):box('sp','negro',(X-.24,X-.04),(y-.1,y+.1),(2.15,2.47),.01)
# proyector y cassette
cyl('pr','plast',(6.6,3.35,H-.12),(6.6,3.35,H),.03);box('pr','plast',(6.42,6.78),(3.15,3.55),(H-.27,H-.12),.02);cyl('pr','negro',(6.40,3.27,H-.19),(6.43,3.27,H-.19),.04,20)
cx,cy=3.6,2.6;box('ca','plast',(cx-.48,cx+.48),(cy-.48,cy+.48),(H-.035,H),.02);box('ca','gris',(cx-.30,cx+.30),(cy-.30,cy+.30),(H-.040,H-.034),.002)
for i in range(16):box('ca','plast',(cx-.29,cx+.29),(cy-.29+i*.0375,cy-.27+i*.0375),(H-.044,H-.040))
for a,b in((1,0),(-1,0),(0,1),(0,-1)):box('ca','negro',(cx+a*.39-(.03 if a else .28),cx+a*.39+(.03 if a else .28)),(cy+b*.39-(.03 if b else .28),cy+b*.39+(.03 if b else .28)),(H-.0365,H-.0345))
for x in(1.2,3.0,4.9,6.7):
    for y in(1.0,3.6,5.7):
        if abs(x-3.6)>.8 or abs(y-2.6)>.8:dic(x,y,H,11,(1,.86,.68),80,.03)
E.update(env=[[(1.4,3.0,1.5),(0,0,0),(X,Y-.1,H)]],libre=[[0,X,0,Y]],tapado=[[0,.6,1.6,5.2],[1.85,3.6,1.5,Y],[3.65,5.4,2.0,Y],[5.8,X,2.25,Y]],alt=[[1.75,X,.45,Y,.18],[3.45,X,1.0,Y,.36],[5.35,X,1.55,Y,.54]],lw=(3.4,2.5,2.8),ev=.75,emi=.8,
 paseo=[[6.9,.75,1.55,2.2,3.6,1.1,0],[5.2,.7,1.5,.6,3.5,1.4,5],[3.0,.72,1.5,0,3.3,1.6,4],[1.15,1.0,1.45,3.6,4.2,.9,5],[1.2,1.35,1.4,5,3.6,1.0,4]])
lugar('Cine',6.9,.7,.8,3.6,1.2);lugar('Pantalla',3.2,.7,0,3.3,1.7);lugar('Butacas',1.2,.9,4.2,4,.9)
