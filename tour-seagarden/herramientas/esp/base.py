# piezas comunes de los espacios del edificio
from blib import *
import random
PI=math.pi;E=dict(luces=[],dia=1.,sol=None,cielo=None,env=[],libre=[],tapado=[],alt=[],lugares=[],paseo=[],ev=1.,lw=None,fondo=1.)
random.seed(3)
for a in [('pared',(226,225,220),.82),('techo',(232,231,227),.9),('blanco',(238,237,234),.5),('gris',(150,146,142),.55),('grisosc',(58,60,63),.7),('paredosc',(40,43,48),.75),('negro',(17,17,18),.45),('negrobr',(10,10,12),.07),('aluminio',(26,27,30),.42),('plast',(233,233,231),.32),('goma',(20,20,20),.85),('cuero',(22,22,24),.5),
  ('beige',(228,214,196),.85),('crema',(222,206,186),.6),('hueso',(205,196,182),.6),('laton',(150,122,82),.35),('marronosc',(54,38,30),.6),('verdep',(8,112,82),.95),('azulp',(34,58,110),.35),('lila',(110,70,160),.7),('naranja',(226,92,40),.6),('verdecl',(60,190,90),.6),('rojo',(196,40,40),.6),('azul',(40,80,170),.6),('amar',(236,190,60),.6),('bordo',(96,48,44),.5),('tierra',(62,46,36),.95),('ladrillo',(196,164,136),.9),('ceniza',(120,112,104),.95),('hormigon',(168,156,144),.9),('grava',(170,160,150),.95),('hollin',(34,30,28),.9)]: M(*a)
M('acero',(186,186,186),.3,1);M('aceroosc',(120,122,126),.38,.85);M('cromo',(215,215,218),.12,1);M('grafito',(92,92,94),.42,.5)
M('tela',(214,206,194),.92,nrm='weave_n.png',ns=.35,tile=.2,spec=.2);M('telag',(168,162,154),.92,nrm='weave_n.png',ns=.35,tile=.2,spec=.2);M('telaosc',(98,94,92),.92,nrm='weave_n.png',ns=.35,tile=.2,spec=.2);M('lona',(240,236,226),.9,nrm='weave_n.png',ns=.15,tile=.2,spec=.2);M('ctela',(244,242,236),.9);M('pana',(150,154,148),.9,nrm='weave_n.png',ns=.25,tile=.12,spec=.2)
M('roble',tex='oak.jpg',nrm='oak_n.png',ns=.35,r=.5,tile=.8);M('rlam',tex='rlam.jpg',nrm='rlam_n.png',ns=.4,r=.5,tile=1.2);M('nogal',tex='nogal.jpg',nrm='nogal_n.png',ns=.4,r=.42,tile=1.2);M('cedro',tex='cedro.jpg',nrm='cedro_n.png',ns=.8,r=.55,tile=1.1)
M('vinilo',tex='vinilo.jpg',nrm='vinilo_n.png',ns=.5,r=.4,tile=1.5);M('cemento',tex='cemento.jpg',nrm='cemento_n.png',ns=.4,r=.55,tile=2.6);M('losagris',tex='losagris.jpg',nrm='losagris_n.png',ns=.5,r=.5,tile=1.8);M('travert',tex='travert.jpg',nrm='travert_n.png',ns=.3,r=.32,tile=1.2);M('losalobby',tex='losalobby.jpg',nrm='losalobby_n.png',ns=.12,r=.12,tile=1.8)
M('pizarra',tex='pizarra.jpg',nrm='pizarra_n.png',ns=.4,r=.45,tile=1.4);M('venecita',tex='venecita.jpg',nrm='venecita_n.png',ns=.3,r=.3,tile=.9);M('marmol',tex='marbleoro.jpg',r=.18,tile=1.8);M('verde',tex='verde.jpg',nrm='verde_n.png',ns=.9,r=.12,tile=1.2);M('alfcine',tex='alfcine.jpg',nrm='alfcine_n.png',ns=.7,r=1,tile=1.,spec=.1)
M('alflobby',tex='alflobby.jpg',nrm='alflobby_n.png',ns=.6,r=1,tile=.5,spec=.1);M('yute',tex='yute.jpg',nrm='yute_n.png',ns=.6,r=1,tile=.5,spec=.1);M('ratan',tex='ratan.jpg',nrm='ratan_n.png',ns=.8,r=.6,tile=.3);M('cuerda',tex='cuerda.jpg',nrm='cuerda_n.png',ns=1,r=.95,tile=.22);M('malla',tex='malla.jpg',nrm='malla_n.png',ns=.3,r=.9,tile=1.2);M('corte',tex='corte.jpg',r=.9);M('revoque',(222,206,190),.95,nrm='stucco_n.png',ns=.5,tile=.5,spec=.2);M('cuarzo',(233,230,224),.25);M('microc',(204,196,186),.75,nrm='stucco_n.png',ns=.3,tile=.8)
M('hoja',(52,104,40),.4);M('hoja2',(104,146,52),.42);M('tallo',(92,122,54),.6);M('vidrio',(235,242,240),0,glass=1);M('cristal',(250,250,250),.03,glass=1);M('espejo',(235,238,238),.02,1);M('agua',(30,150,165),.02);M('espejot',(214,190,160),.02,1)
M('led',(255,222,178),.5,emit=14);M('ledf',(240,244,255),.5,emit=10);M('foco',(255,222,176),.5,emit=30);M('lampara',(255,206,140),.5,emit=6)
def foto(n,f,r=.6): M(n,tex=f,r=r)
for n in('pinos','jardin'):foto('f_'+n,f'f_{n}.jpg',1)
foto('torre','torre.jpg',1);foto('cielo','cielo.jpg',1);foto('bosque','f_bosque.webp',1)
S=dict(grp='a')
OWN={'co','sl','sv','ja','si','rp_','so','ho'}   # superficies curvas: su propio uv sirve de isla de luz
def jit(os_,giro=0):   # veta distinta en cada pieza
    for o in os_:
        if not o['uvd']:boxuv(o);o['uvd']=1
        a,b=random.random(),random.random()
        for l in o.data.uv_layers[0].data:l.uv=((l.uv[1]+a,l.uv[0]+b) if giro else (l.uv[0]+a,l.uv[1]+b))
def R3(ax,c,a,z): return (c,a,z) if ax=='x' else (a,c,z)
def rng(ax,c,e,a,b): return ((min(c,c+e),max(c,c+e)),(a,b)) if ax=='x' else ((a,b),(min(c,c+e),max(c,c+e)))
def muro(ax,c,a,b,H,mat='pared',hue=(),e=.15,z0=0):
    """pared en el plano ax=c, espesor e (con signo, hacia afuera). hue: [(a0,a1,z0,z1)] aberturas"""
    X=sorted({a,b,*[h[0] for h in hue],*[h[1] for h in hue]})
    for p,q in zip(X,X[1:]):
        hs=sorted([(h[2],h[3]) for h in hue if h[0]<=p+1e-6 and h[1]>=q-1e-6]);z=z0
        for s,t in hs+[(H,H)]:
            if s-z>1e-4:x,y=rng(ax,c,e,p,q);box('mu',mat,x,y,(z,s),grp='a')
            z=max(z,t)
def ventana(ax,c,a,b,z0,z1,fuera,cols=1,rows=(),mat='aluminio',m=.055,luz=1.,vid=True,prof=.07,hojas=None):
    """carpinteria; fuera=+1/-1 lado exterior. rows: alturas de travesaños. luz: aporte de dia"""
    x=lambda p,q,s,t,d=0:box('ve',mat,*rng(ax,c+fuera*(.03+d),fuera*(prof-2*d),p,q),(s,t),.004,grp='a',seg=1)
    x(a,b,z0,z0+m);x(a,b,z1-m,z1);x(a,a+m,z0+m,z1-m);x(b-m,b,z0+m,z1-m)
    cs=hojas or [a+(b-a)*k/cols for k in range(1,cols)]
    for p in cs:x(p-m/2,p+m/2,z0+m,z1-m,.006)
    for r in rows:
        if isinstance(r,tuple):x(r[1],r[2],r[0]-m/2,r[0]+m/2,.008)
        else:x(a+m,b-m,r-m/2,r+m/2,.008)
    g=c+fuera*(.03+prof/2)
    if vid:quad('vi','vidrio',[R3(ax,g,a,z0),R3(ax,g,b,z0),R3(ax,g,b,z1),R3(ax,g,a,z1)],'vidrio')
    if luz:E['luces'].append(dict(t='area',p=R3(ax,c+fuera*.16,(a+b)/2,(z0+z1)/2),d=R3(ax,-fuera,0,0),s=(b-a,z1-z0),w=luz*(b-a)*(z1-z0)*26,c=(.93,.97,1)))
def zoc(p,mat='blanco',h=.1,e=.015):
    """zocalo por tramos [(x0,y0,x1,y1,nx,ny)]"""
    for x0,y0,x1,y1,nx,ny in p: prism('zo',mat,[(0,0),(e,0),(e,h*.85),(e*.5,h),(0,h)],(x0,y0,0),(x1,y1,0),(nx,ny,0),grp='a')
def piso(x0,x1,y0,y1,mat,z=0,giro=0,grp='a'):
    o=quad('pi',mat,[(x0,y0,z),(x1,y0,z),(x1,y1,z),(x0,y1,z)],grp)
    t=TILE[mat]
    for l,(u,v) in zip(o.data.uv_layers[0].data,((x0,y0),(x1,y0),(x1,y1),(x0,y1))):l.uv=((v/t,u/t) if giro else (u/t,v/t))
    return o
def cielor(x0,x1,y0,y1,z,mat='techo'): return quad('te',mat,[(x0,y1,z),(x1,y1,z),(x1,y0,z),(x0,y0,z)],'a')
def girauv(os_):   # veta horizontal
    for o in os_:
        if not o['uvd']:boxuv(o);o['uvd']=1
        for l in o.data.uv_layers[0].data:l.uv=(l.uv[1],l.uv[0])
def dic(x,y,z,w=14,col=(1,.84,.64),ang=95,r=.04,p=True):
    if p:lathe('dc','plast',[(r+.012,0),(r+.012,-.004),(r,-.006),(r-.004,.0)],(x,y,z),20,'a');lathe('dl','foco',[(r-.004,-.001),(0,-.001)],(x,y,z),16,'a')
    E['luces'].append(dict(t='spot',p=(x,y,z-.03),d=(0,0,-1),w=w,c=col,a=ang))
def spot(p,d,w,col=(1,.84,.64),ang=80,r=.03):E['luces'].append(dict(t='spot',p=p,d=d,w=w,c=col,a=ang,r=r))
def area(p,d,s,w,col=(1,.95,.88)):E['luces'].append(dict(t='area',p=p,d=d,s=s,w=w,c=col))
def cojin(c,w,h,t,ang=0,tilt=0,mat='tela',roll=0,n=20,seed=0):
    """almohadon parado: ancho w, alto h, grosor t; mira a -y antes de girar"""
    k=count();O=seed*3.1
    def f(s):
        def g(a,b):
            u,v=2*a-1,2*b-1;m=max(0,(1-abs(u)**3)*(1-abs(v)**3))**.5;p=1-.035*(1-abs(u)**2)*abs(v)**3;q=1-.035*(1-abs(v)**2)*abs(u)**3
            wr=nz((u*1.6,v*1.6,s),1.3,O)*.012*m
            return (u*w/2*q,s*(t/2*m+wr),v*h/2*p)
        return g
    grid('co',mat,f(-1),n,n,uv=lambda a,b:(a*w/TILE[mat],b*h/TILE[mat]));grid('co',mat,f(1),n,n,uv=lambda a,b:(a*w/TILE[mat],b*h/TILE[mat]),flip=True)
    o=since(k);m=Matrix.Rotation(math.radians(roll),4,'Y')
    m=Matrix.Translation(Vector(c))@Matrix.Rotation(math.radians(ang),4,'Z')@Matrix.Rotation(math.radians(tilt),4,'X')@m
    for q in o:q.matrix_world=m@q.matrix_world
def blando(mat,x,y,z,b=.05,infla=.0,n='bl'): # bloque tapizado
    o=box(n,mat,x,y,z,b,seg=4,grp='a');return o
def reposera(x,y,ang,alza=48,mat='lona'):
    """tumbona de ratan con colchoneta; cabeza hacia +y local"""
    k=count();w=.68
    for s in(-1,1):
        bar('rp','marronosc',(s*w/2,-1,.27),(s*w/2,.95,.27),.05,.07)
        for q in(-.85,.8):cyl('rp','marronosc',(s*(w/2-.02),q,.26),(s*(w/2-.0),q+(.04 if q>0 else -.04),0),.018,8)
        for i in range(30):q=-.98+i*.066;lathe('rs','marronosc',[(0,-.045),(.03,-.03),(.038,0),(.03,.03),(0,.045)],(s*(w/2+.012),q,.26),6)
    for q in(-1,.95):bar('rp','marronosc',(-w/2,q,.27),(w/2,q,.27),.05,.07)
    for i in range(10):q=-.95+i*.12;bar('rp','marronosc',(-w/2,q,.285),(w/2,q,.285),.05,.012)
    box('rm',mat,(-.33,.33),(-1,.32),(.30,.39),.035,seg=4)
    a=math.radians(alza);j=count();box('rm',mat,(-.33,.33),(0,.74),(.0,.09),.035,seg=4);box('rq','marronosc',(-.33,.33),(0,.74),(-.025,-.004),.005)
    m=Matrix.Translation((0,.33,.305))@Matrix.Rotation(a,4,'X')
    for o in since(j):o.matrix_world=m@o.matrix_world
    place(since(k),(x,y,0),ang)
def sombrilla(x,y,R=1.55,h=2.35):
    cyl('sb','marronosc',(x,y,.05),(x,y,h+.12),.022,12);lathe('sb','hormigon',[(0,.07),(.22,.06),(.25,.03),(.25,0)],(x,y,0),28)
    n=8
    def P(i,t):a=2*PI*i/n+PI/8;return Vector((x+R*t*math.cos(a),y+R*t*math.sin(a),h-(.42*t)-.05*math.sin(t*PI)))
    for i in range(n):
        def f(a,b,i=i):
            p=P(i,b).lerp(P(i+1,b),a);p.z-=.05*math.sin(a*PI)*b;return p
        grid('sl','lona',f,8,8,uv=lambda a,b:(a*4,b*4))
        def v(a,b,i=i):p=P(i,1).lerp(P(i+1,1),a);p.z-=.05*math.sin(a*PI)+b*.17+.02*math.sin(a*PI*2)*b;return p
        grid('sl','lona',v,8,2,uv=lambda a,b:(a*4,b))
        O=lambda g:lambda a,b:(lambda p:Vector((x+(p.x-x)*1.006,y+(p.y-y)*1.006,p.z+.008)))(g(a,b))
        grid('sl','lona',O(f),8,8,uv=lambda a,b:(a*4,b*4),flip=True);grid('sl','lona',O(v),8,2,uv=lambda a,b:(a*4,b),flip=True)
        tube('sv','marronosc',[P(i,.02)-Vector((0,0,.02)),P(i,.5)-Vector((0,0,.03)),P(i,.99)-Vector((0,0,.02))],.009,6)
        bar('sv','marronosc',(x,y,h-.55),P(i,.5)-Vector((0,0,.03)),.012,.016)
    lathe('sb','marronosc',[(0,.09),(.02,.07),(.03,.03),(.02,0)],(x,y,h+.05),12)
def split(ax,c,m,z,fuera,L=1.25,h=.26,d=.62,mat='plast'):
    """aire piso-techo colgado: c pared, m centro"""
    k=count();pr=[(0,-h),(d*.75,-h),(d,-h*.35),(d,0),(0,0)]
    t=Vector((0,1,0)) if ax=='x' else Vector((1,0,0));o=R3(ax,-fuera,0,0);A=Vector(R3(ax,c,m-L/2,z));B=Vector(R3(ax,c,m+L/2,z));prism('ai',mat,pr,A,B,o,grp='mueble')
    O=Vector(o);q=lambda dd,zz,s:Vector(R3(ax,c,m+s*L*.42,z))+O*dd+Vector((0,0,zz));bar('ai','negro',q(d*.885,-h*.66,-1),q(d*.885,-h*.66,1),.05,.012,up=(0,0,1));bar('ai','gris',q(d*.4,-h-.002,-1),q(d*.4,-h-.002,1),d*.45,.006)
def tele(ax,c,m,z,fuera,w=1.1,h=.63):
    x,y=rng(ax,c-fuera*.03,-fuera*.03,m-w/2,m+w/2);box('tv','negro',x,y,(z-h/2,z+h/2),.004);p=c-fuera*.0615;W=w/2-.012;q=[R3(ax,p,m-W,z-h/2+.012),R3(ax,p,m+W,z-h/2+.012),R3(ax,p,m+W,z+h/2-.012),R3(ax,p,m-W,z+h/2-.012)];quad('tv','negrobr',q if (fuera>0)==(ax=='y') else q[::-1])
def hojag(base,punta,ancho,mat='hoja',caida=.25,n=10):
    """hoja grande acorazonada (alocasia)"""
    b,p=Vector(base),Vector(punta);d=p-b;L=d.length;t=d.normalized();s=t.cross(Vector((0,0,1)));s=s.normalized() if s.length>.05 else Vector((1,0,0));u=s.cross(t)
    def f(a,q):
        w=(math.sin(PI*min(1,q**.62))**.8)*(1-.15*q)*ancho/2;x=2*a-1;r=.012*math.sin(q*PI*9)*abs(x)
        return b+t*(q*L)+s*(x*w)+u*(abs(x)**1.5*w*.35-r)-Vector((0,0,caida*L*q*q))+t*(-.12*L*abs(x)*(1-q)**2)
    grid('ho',mat,f,6,n);grid('ho',mat,lambda a,q:f(a,q)-u*.002,6,n,flip=True)
def alocasia(x,y,z,h=1.7,n=6,seed=0,maceta=True):
    r=random.Random(seed)
    if maceta:lathe('ma','grisosc',[(.16,0),(.21,.30),(.20,.31),(.18,.28),(0,.27)],(x,y,z),24)
    for i in range(n):
        a=2*PI*i/n+r.uniform(-.4,.4);H=h*r.uniform(.6,1);R=r.uniform(.15,.42)*h*.5;tip=Vector((x+R*math.cos(a),y+R*math.sin(a),z+H));b=Vector((x+.03*math.cos(a),y+.03*math.sin(a),z+.25))
        tube('ta','tallo',[b,b.lerp(tip,.5)+Vector((0,0,.10*h)),tip],lambda t:.017-.009*t,7);L=r.uniform(.42,.62)*h*.42;hojag(tip,tip+Vector((math.cos(a)*L,math.sin(a)*L,-.18*L if i%3 else .5*L)),L*.78,'hoja' if i%3 else 'hoja2')
def palmera(x,y,z,h=1.,n=11,seed=0,mac=True):
    r=random.Random(seed)
    if mac:lathe('ma','blanco',[(.13,0),(.17,.28),(.16,.29),(.14,.26),(0,.25)],(x,y,z),24)
    for i in range(n):
        a=2*PI*i/n+r.uniform(-.3,.3);H=h*r.uniform(.55,1);R=h*r.uniform(.15,.4);t=Vector((x+R*math.cos(a),y+R*math.sin(a),z+.25+H));tube('ta','tallo',[(x,y,z+.25),((x*2+t.x)/3,(y*2+t.y)/3,z+.25+H*.6),t],.005,5)
        for j in range(9):
            b=a+(j-4)*.36;L=.30*h*(1-.05*abs(j-4));hojag(t,t+Vector((math.cos(b)*L,math.sin(b)*L,-.25*L)),.045,'hoja' if j%2 else 'hoja2',.3,5)
def fondo(mat,ax,c,a,b,z0,z1,rep=1):
    quad('fo',mat,[R3(ax,c,a,z0),R3(ax,c,b,z0),R3(ax,c,b,z1),R3(ax,c,a,z1)],'fuera',((0,0),(rep,0),(rep,1),(0,1)))
def lugar(n,x,y,a,b,c):E['lugares'].append([n,x,y,a,b,c])
