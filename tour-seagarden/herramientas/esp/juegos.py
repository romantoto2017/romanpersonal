H=2.85;X,Y,XS,YS=8.8,9.8,6.4,8.4
piso(0,XS,0,Y,'vinilo',giro=1);piso(XS,X,0,YS,'vinilo',giro=1);cielor(0,X,0,Y,H)
V1=(.25,4.2,.95,2.35);V2=(4.65,6.2,0,2.4);V3=(6.75,8.6,.95,2.45)
muro('x',0,0,Y,H,e=-.1);muro('x',X,0,YS,H);muro('y',Y,0,XS,H,hue=[V1,V2]);muro('y',YS,XS,X,H,hue=[V3]);muro('x',XS,YS+.15,Y,H);muro('y',0,0,X,H,e=-.1,hue=[(4.2,5.2,0,2.2)]);box('pn','negro',(4.2,5.2),(-.05,-.02),(0,2.2),.004)
zoc([(0,0,0,Y,1,0),(X,0,X,YS,-1,0),(0,Y,4.65,Y,0,-1),(XS,YS,X,YS,0,-1),(XS,YS,XS,Y,-1,0),(0,0,4.2,0,0,1),(5.2,0,X,0,0,1)],h=.13)
ventana('y',Y,*V1,1,luz=1.5,hojas=[.85,2.25,3.6],rows=[(1.7,.25,.85),(1.7,3.6,4.2)]);ventana('y',Y,*V2,1,2,luz=1.3);ventana('y',YS,*V3,1,luz=1.5,hojas=[8.0],rows=[(1.75,8.0,8.6)])
quad('fo','f_jardin',[(-9,Y+6,-1.6),(15,Y+6,-1.6),(15,Y+6,4.4),(-9,Y+6,4.4)],'fuera',((0,0),(1,0),(1,1),(0,1)))
# balcon con baranda; cerco verde detras de la ventana chica
box('bl','hormigon',(-.3,XS+.1),(Y+.2,Y+1.4),(-.08,-.01));bar('ba','negro',(-.3,Y+1.35,1.12),(XS+.2,Y+1.35,1.12),.05,.05);bar('ba','negro',(-.3,Y+1.35,.12),(XS+.2,Y+1.35,.12),.04,.04);[bar('ba','negro',(x,Y+1.35,0),(x,Y+1.35,1.12),.04,.04) for x in np.arange(0,XS+.3,1.25)];[bar('ba','negro',(-.3,Y+1.35,z),(XS+.2,Y+1.35,z),.012,.012) for z in(.4,.65,.9)]
quad('ce','malla',[(XS+.3,YS+2.6,-.5),(X+3,YS+2.6,-.5),(X+3,YS+2.6,2.1),(XS+.3,YS+2.6,2.1)],'fuera',((0,0),(4,0),(4,2),(0,2)))
# viga y descuelgues
box('vg','techo',(2.75,3.1),(0,Y),(H-.32,H));box('vg','techo',(3.1,X),(6.9,7.3),(H-.32,H))
def riel(x,y0,y1,c=()):
    box('rl','negro',(x-.018,x+.018),(y0,y1),(H-.022,H))
    for y in c:box('rl','led',(x-.014,x+.014),(y-.14,y+.14),(H-.0245,H-.0225));spot((x,y,H-.05),(0,0,-1),22,(1,.9,.78),115)
riel(1.4,1.0,6.2,(1.6,3.2,4.8));riel(5.8,1.5,5.2,(2.2,4.0))
split('y',Y,5.3,H-.03,1,1.15);split('y',YS,7.6,H-.03,1,1.15);lathe('se','plast',[(.05,0),(.05,-.02),(.035,-.04),(0,-.042)],(1.9,3.4,H),20)
# triptico
for i,(y0,y1,z0,z1) in enumerate(((5.0,5.75,.72,2.05),(5.80,6.5,.55,2.22),(6.55,7.2,.72,2.05)),1):
    foto(f'f_a{i}',f'f_a{i}.jpg');box('tr','negro',(0,.035),(y0,y1),(z0,z1),.002);quad('tr',f'f_a{i}',[(.0365,y0,z0),(.0365,y1,z0),(.0365,y1,z1),(.0365,y0,z1)])
box('pl','plast',(0,.008),(6.1,6.18),(.3,.42),.002)
# pool
def pool(x,y):
    k=count();W,L=1.42,2.6;a,b=W/2,L/2;q=.13
    M('plata',(176,178,180),.35,.7);M('madera',(26,20,19),.32)
    box('po','verdep',(-a+q,a-q),(-b+q,b-q),(.72,.785),.002)
    for s in(-1,1):
        box('po','madera',(s*(a-q/2)-q/2,s*(a-q/2)+q/2),(-b+.17,b-.17),(.70,.845),.02,seg=3);box('po','madera',(-a+.17,a-.17),(s*(b-q/2)-q/2,s*(b-q/2)+q/2),(.70,.845),.02,seg=3)
        for u,v in((-b+.17,-.07),(.07,b-.17)):prism('pb','verdep',[(0,0),(.055,.03),(.05,.052),(0,.055)],(s*(a-q),u,.785),(s*(a-q),v,.785),(-s,0,0),grp='mueble',ma=0,mb=0)
        prism('pb','verdep',[(0,0),(.055,.03),(.05,.052),(0,.055)],(-a+.17,s*(b-q),.785),(a-.17,s*(b-q),.785),(0,-s,0),grp='mueble')
        for t in(-1,1):
            box('pc','plata',(s*(a-.085)-.087,s*(a-.085)+.087),(t*(b-.085)-.087,t*(b-.085)+.087),(.62,.85),.03,seg=3);cyl('ph','negro',(s*(a-.14),t*(b-.14),.80),(s*(a-.14),t*(b-.14),.8525),.062,24)
        cyl('ph','negro',(s*(a-.10),0,.80),(s*(a-.10),0,.8475),.058,24)
        for v in(-.85,-.55,-.28,.28,.55,.85):cyl('pd','plast',(s*(a-.05),v,.84),(s*(a-.05),v,.8465),.007,8)
    v=[(sx*(a-e),sy*(b-e-.05),z) for z,e in((.71,.03),(.44,.13)) for sx,sy in((-1,-1),(1,-1),(1,1),(-1,1))];o=obj('pf','madera',v,[(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7),(4,5,6,7)]) if 0 else obj('pf',v,[(4,5,1,0),(5,6,2,1),(6,7,3,2),(7,4,0,3),(7,6,5,4)],'madera')
    for sy in(-1,1):
        yy=sy*(b-.48);v=[(sx*w,yy+sg*.11,z) for z,w in((.44,.52),(.06,.40)) for sx,sg in((-1,-1),(1,-1),(1,1),(-1,1))];obj('pf',v,[(4,5,1,0),(5,6,2,1),(6,7,3,2),(7,4,0,3)],'madera')
        for sx in(-1,1):lathe('pp','plata',[(.075,0),(.07,.015),(.03,.03),(.025,.07)],(sx*.33,yy,0),20)
    place(since(k),(x,y,0))
pool(1.75,7.35)
# taquera
k=count();box('tq','negro',(-.15,.15),(-.15,.15),(0,.05),.005);box('tq','negro',(-.15,.15),(-.15,.15),(.72,.76),.005);[box('tq','negro',(sx*.14-.012,sx*.14+.012),(sy*.14-.012,sy*.14+.012),(0,.76)) for sx in(-1,1) for sy in(-1,1)];box('tq','negro',(-.13,.13),(-.13,.13),(.35,.70),.004)
for i in range(6):x,y=(i%3-1)*.09,(i//3-.5)*.16;tube('tc','roble',[(x,y,.05),(x*1.1,y*1.1,1.47)],lambda t:.013-.007*t,8);cyl('tc','negro',(x,y,.05),(x*1.02,y*1.02,.45),.0135,8)
place(since(k),(.32,9.35,0))
for x,y,z,R in((1.6,6.9,2.02,.26),(1.95,7.5,1.9,.22),(1.75,8.0,2.1,.18)):
    lathe('cg','negro',[(R-.045,0),(R,0),(R,.05),(R-.045,.05)],(x,y,z),40);lathe('cg','led',[(R-.004,-.001),(R-.041,-.001)],(x,y,z),40);[cyl('cc','negro',(x+(R-.02)*math.cos(a),y+(R-.02)*math.sin(a),z+.05),(x,y,H),.0018,4) for a in(0,2.1,4.2)];E['luces'].append(dict(t='area',p=(x,y,z-.02),d=(0,0,-1),s=(R,R),w=9,c=(1,.86,.68)))
# ping-pong
def pingpong(x,y):
    k=count();a,b=.7625,1.37;M('pp',(38,62,112),.35)
    for s in(-1,1):
        box('pg','pp',(-a,a),(s*b/2-b/2+.004,s*b/2+b/2-.004),(.735,.76),.003)
        for u in(-a+.01,a-.01,0):box('pw','blanco',(u-(.01 if u else .0015),u+(.01 if u else .0015)),(s*b/2-b/2+.004,s*b/2+b/2-.004),(.7598,.7606))
        box('pw','blanco',(-a,a),(s*(b-.012)-.01,s*(b-.012)+.01),(.7598,.7606))
        for sx in(-1,1):
            bar('pt','gris',(sx*.58,s*.95,.73),(sx*.58,s*.95,.10),.04,.04);bar('pt','gris',(sx*.58,s*.25,.73),(sx*.58,s*.25,.10),.04,.04);bar('pt','gris',(sx*.58,s*.18,.12),(sx*.58,s*1.02,.12),.04,.04)
            for u in(.22,.98):cyl('pr','goma',(sx*.58-.012,s*u,.05),(sx*.58+.012,s*u,.05),.05,18)
        bar('pt','gris',(-.58,s*.95,.4),(.58,s*.95,.4),.03,.03);bar('pt','gris',(-a,s*(b-.03),.72),(a,s*(b-.03),.72),.03,.03)
        bar('pt','gris',(s*(a-.02),-b,.72),(s*(a-.02),b,.72),.02,.03)
        bar('rd','negro',(s*(a+.10),0,.74),(s*(a+.10),0,.92),.02,.03);bar('rd','negro',(s*(a-.05),0,.745),(s*(a+.12),0,.745),.05,.03)
    bar('rd','blanco',(-a-.1,0,.912),(a+.1,0,.912),.006,.014)
    for i in range(6):bar('rd','negro',(-a-.1,0,.775+i*.024),(a+.1,0,.775+i*.024),.0015,.0018)
    for i in range(70):u=-a-.09+i*(2*a+.18)/69;bar('rd','negro',(u,0,.765),(u,0,.905),.0016,.0015)
    place(since(k),(x,y,0),-6)
pingpong(4.55,7.4)
# metegol
def metegol(x,y,ang):
    k=count();L,W=1.42,.76;a,b=L/2,W/2
    pr=[(-b,.90),(-b-.02,.72),(-b+.05,.60)]
    for s in(-1,1):
        v=[(sx*u,s*q,z) for q in(b,b-.03) for sx,u,z in((-1,a+.06,.92),(1,a+.06,.92),(1,a+.03,.70),(1,a-.12,.62),(-1,a-.12,.62),(-1,a+.03,.70))]
        n=6;f=[tuple(range(n)) if s<0 else tuple(range(n))[::-1],tuple(range(n,2*n))[::-1] if s<0 else tuple(range(n,2*n))]+[((i,i+n,(i+1)%n+n,(i+1)%n) if s<0 else (i,(i+1)%n,(i+1)%n+n,i+n)) for i in range(n)];obj('mg',v,f,'negro')
        box('mg','blanco',(-a+.02,a-.02),(s*(b-.045)-.012,s*(b-.045)+.012),(.70,.905));box('mg','negro',(-a-.05,a+.05),(s*(b-.03)-.035,s*(b-.03)+.035),(.918,.935),.004)
        box('mg','negro',(s*(a+.02)-.03,s*(a+.02)+.03),(-b,b),(.70,.935),.004);box('mg','blanco',(s*(a-.02)-.012,s*(a-.02)+.012),(-b+.05,b-.05),(.70,.905));box('mg','negro',(s*(a-.034)-.004,s*(a-.034)+.004),(-.1,.1),(.75,.84))
        # patas plateadas en arco
        P=[(-a+.13,.0),(-a+.23,.50),(-a+.33,.585),(a-.33,.585),(a-.23,.50),(a-.13,.0)]
        for (p,q),(r_,t) in zip(P,P[1:]):bar('mp','plata',(p,s*(b-.01),q),(r_,s*(b-.01),t),.03,.085,up=(0,1,0)) if 0 else bar('mp','plata',(p,s*(b-.01),q+.02),(r_,s*(b-.01),t+.02),.085,.03,up=(0,1,0))
        for sx in(-1,1):lathe('mp','negro',[(.045,0),(.045,.015),(.02,.025),(.02,.06)],(sx*(a-.13),s*(b-.01),0),16)
        bar('mg','negro',(s*(a-.2),-b,.33),(s*(a-.2),b,.33),.05,.10)
    box('mg','verdep',(-a,a),(-b,b),(.70,.72));box('mg','negro',(-a+.02,a-.02),(-b+.02,b-.02),(.62,.70))
    for u in(-.002,):box('mw','blanco',(-.004,.004),(-b+.06,b-.06),(.72,.7206))
    for s in(-1,1):[box('mw','blanco',(s*(a-.28)-.003,s*(a-.28)+.003),(-.2,.2),(.72,.7206)),box('mw','blanco',(min(s*(a-.28),s*a),max(s*(a-.28),s*a)),(-.203,-.197),(.72,.7206)),box('mw','blanco',(min(s*(a-.28),s*a),max(s*(a-.28),s*a)),(.197,.203),(.72,.7206))]
    J=((1,-1),(2,-1),(3,1),(5,-1),(5,1),(3,-1),(2,1),(1,1))
    for i,(n,t) in enumerate(J):
        u=-a+.13+i*(L-.26)/7;s=-t;cyl('mr','cromo',(u,-b-.16-(.12 if s<0 else 0),.85),(u,b+.16+(.12 if s>0 else 0),.85),.008,10);cyl('mr','negro',(u,s*(b+.17),.85),(u,s*(b+.30),.85),.017,8)
        for q in(-1,1):lathe('mr','negro',[(0,-.012),(.028,-.01),(.028,.01),(0,.012)],(0,0,0),16);since(count()-1)[0].matrix_world=Matrix.Translation((u,q*(b-.028),.85))@Matrix.Rotation(PI/2,4,'X')
        m='blanco' if t>0 else 'negro'
        for j in range(n):
            w=0 if n==1 else (j-(n-1)/2)*(.46/max(1,n-1) if n>2 else .22);tilt=.35*math.sin(i*2.1);c=lambda z:(u+tilt*(z-.85),w,z)
            box('mj',m,(u-.012,u+.012),(w-.017,w+.017),(.79,.885),.007);lathe('mj',m,[(0,-.017),(.015,-.006),(.014,.008),(0,.016)],c(.903),10);bar('mj',m,c(.80),c(.735),.018,.022)
    place(since(k),(x,y,0),ang)
metegol(2.35,3.75,-8)
# alfombra y sillones tejidos
M('trenza',tex='ratan.jpg',nrm='ratan_n.png',ns=.8,r=.6,tile=.3);piso(5.0,8.3,2.7,7.0,'alflobby',.012,grp='mueble')
def sillon(x,y,ang):
    k=count();n=40;A=.40
    def alt(q):return .36+.38*max(0,math.cos(q*.5))**1.2
    def rad(z):return A+.035*math.sin(PI*min(1,z/.62))-.05*(z>.62)*(z-.62)
    # trama: bandas blancas y negras alternadas
    for j in range(13):
        z=.10+j*.05
        for i in range(n):
            q0,q1=[-PI+2*PI*(i+e)/n for e in(.06,.94)]
            if z>alt((q0+q1)/2):continue
            for e,mt in((0,'blanco' if (i+j)%2 else 'negro'),(.024,'negro' if (i+j)%2 else 'hueso')):
                zz=z+e;r=rad(zz)+(.006 if (i+j)%2 else 0);v=[(rr*math.sin(q),rr*math.cos(q),zz+h) for rr in(r,r-.012) for h in(0,.021) for q in(q0,(q0+q1)/2,q1)];obj('tj',v,[(3,4,1,0),(4,5,2,1),(6,7,10,9),(7,8,11,10),(9,10,4,3),(10,11,5,4)],mt)
    grid('tb','negro',lambda s,t:(lambda q:((rad(.05+t*(alt(q)-.05))-.018)*math.sin(q),(rad(.05+t*(alt(q)-.05))-.018)*math.cos(q),.05+t*(alt(q)-.03)))(-PI+2*PI*s),40,5)
    tube('ta','negro',[((rad(alt(q))-.01)*math.sin(q),(rad(alt(q))-.01)*math.cos(q),alt(q)+.02) for q in np.linspace(-PI,PI,41)[:-1]],.014,7,closed=True)
    lathe('tb','negro',[(A+.0,0),(A+.02,.02),(A+.02,.05),(A-.02,.09)],(0,0,0),40);[bar('tb','negro',((A+.02)*math.sin(q),(A+.02)*math.cos(q),.02),((A+.03)*math.sin(q),(A+.03)*math.cos(q),.11),.03,.012) for q in np.linspace(0,2*PI,17)[:-1]]
    lathe('co','telaosc',[(A-.05,.30),(A-.03,.34),(A-.025,.40),(A-.05,.445),(A-.12,.462),(0,.468)],(0,0,0),40)
    grid('co','telaosc',lambda s,t:(lambda q:((A-.045-.05*math.sin(t*PI)**.5)*math.sin(q),(A-.045-.05*math.sin(t*PI)**.5)*math.cos(q),.44+t*(alt(q)-.42)))(math.radians(-88+176*s)),24,8)
    place(since(k),(x,y,0),ang)
for x,y,a in((5.55,4.9,60),(7.0,6.6,-5),(8.15,6.3,-35),(6.75,2.95,170)):sillon(x,y,a)
def tambor(x,y,R,h,m='grisosc'):
    lathe('tm',m,[(R*.93,0),(R,.03),(R,h-.03),(R*.96,h)],(x,y,0),40);lathe('tm','negrobr',[(R*.95,h-.004),(0,h-.004)],(x,y,0),40)
tambor(6.75,4.35,.30,.36);tambor(7.05,5.25,.27,.33);tambor(5.75,3.55,.23,.44,'grafito');[cyl('tm','grafito',(5.75+.215*math.cos(a),3.55+.215*math.sin(a),0),(5.75+.215*math.cos(a),3.55+.215*math.sin(a),.44),.035,10) for a in np.linspace(0,2*PI,13)[:-1]];tambor(7.65,6.0,.15,.45,'crema')
# consola oscura y televisor
box('cn','nogal',(X-.42,X),(4.55,5.75),(0,.86),.004);box('cn','negro',(X-.421,X-.42),(5.148,5.152),(.03,.84));box('cn','plast',(X-.3,X-.08),(4.85,5.05),(.86,.89),.004);tele('x',X,4.9,1.72,1,1.25,.72)
# arcades en la pared izquierda
def arcade(y):
    k=count();w=.36
    pr=[(0,0),(.72,0),(.74,.72),(.80,.80),(.78,.92),(.46,1.02),(.30,1.62),(.34,1.72),(0,1.75)]
    for s in(-1,1):
        n=len(pr);v=[(p,s*w+e,z) for e in(0,-s*.02) for p,z in pr];f=[tuple(range(n)) if s<0 else tuple(range(n))[::-1],tuple(range(n,2*n))[::-1] if s<0 else tuple(range(n,2*n))]+[(i,i+n,(i+1)%n+n,(i+1)%n) if s<0 else (i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)];obj('ar',v,f,'lilaosc')
    for (a,b),(c,d) in list(zip(pr,pr[1:])):obj('ar',[(a-.012,-w+.02,b),(a-.012,w-.02,b),(c-.012,w-.02,d),(c-.012,-w+.02,d)],[(0,1,2,3)],'negro')
    obj('ar',[(.452,-w+.05,1.05),(.452,w-.05,1.05),(.312,w-.05,1.58),(.312,-w+.05,1.58)],[(0,1,2,3)],'plast');obj('ap',[(.448,-w+.09,1.10),(.448,w-.09,1.10),(.322,w-.09,1.55),(.322,-w+.09,1.55)],[(0,1,2,3)],'panta',uv=((0,0),(1,0),(1,1),(0,1)))
    r=random.Random(int(y*10))
    for s in(-1,1):
        cyl('aj','negro',(.66,s*.2,.94),(.65,s*.2,1.02),.006,8);lathe('aj','negro',[(0,-.018),(.017,0),(0,.018)],(.65,s*.2,1.03),12)
        for i in range(6):cyl('ab','grafito',(.60+.05*(i%2)+.01,s*.2+.055+.032*(i//2),.945),(.60+.05*(i%2)+.01,s*.2+.055+.032*(i//2),.965),.012,12)
    # dibujos blancos del frente
    for i in range(46):
        p=(.735,r.uniform(-w+.06,w-.06),r.uniform(.08,.68));q=.02+.03*r.random();n=r.choice((3,4,4,20));a0=r.random()*3;P=[(.7335+.02*p[2]/.72-.012,p[1]+q*math.cos(a0+2*PI*j/n),p[2]+q*math.sin(a0+2*PI*j/n)) for j in range(n)];tube('ad','hueso',P,.0028,4,closed=True)
    E['luces'].append(dict(t='area',p=(.5,y,1.32),d=(1,0,-.2),s=(.4,.45),w=2.2,c=(.75,.7,.98)));E['luces'].append(dict(t='area',p=(.76,y,.06),d=(.4,0,-1),s=(.5,.05),w=3.5,c=(.5,.2,.98)))
    place(since(k),(.02,y,0))
M('lilaosc',(36,26,52),.45);M('panta',(66,74,120),.15,emit=.5)
arcade(1.5);arcade(2.35)
E.update(env=[[(4.0,3.5,1.5),(0,0,0),(X,Y,H)]],libre=[[0,XS,0,Y],[0,X,0,YS]],tapado=[[.9,2.6,5.95,8.75],[3.65,5.45,5.9,8.9],[1.5,3.2,3.2,4.3],[0,.9,1,2.9],[5.1,6.1,4.4,5.4],[6.5,8.7,5.9,7.1],[6.25,7.25,2.5,3.45],[6.4,7.4,4.0,5.6],[5.5,6.0,3.3,3.8],[8.3,8.8,4.5,5.8],[.1,.55,9.1,9.6]],lw=(4,Y,1.8),ev=1.0,emi=.8,
 paseo=[[4.7,.35,1.55,3.6,6,1.15,0],[4.3,1.6,1.5,2.0,5.2,1.0,4],[3.9,3.0,1.5,1.4,7.5,1.0,4],[3.15,5.4,1.5,.6,7.6,1.2,4],[3.15,6.6,1.5,4.6,9.0,1.1,4],[3.6,5.0,1.5,7,4.8,.7,5],[3.6,3.1,1.5,.4,1.7,1.0,4]])
lugar('Juegos',4.7,.5,3.4,7,1.1);lugar('Pool',3.15,5.7,.7,7.6,1.05);lugar('Arcades',3.0,2.6,.4,1.8,1.0);lugar('Sillones',4.5,3.4,7.2,5,.5)
