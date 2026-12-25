H=2.95;X,Y=11.0,9.6;YP=3.4
piso(0,X,0,Y,'vinilo',giro=1);M('cuerdag',(116,98,78),.95);M('negrob',(24,24,27),.28);M('pantg',(26,30,38),.12);M('panel',(206,184,154),.55,nrm='rlam_n.png',ns=.2,tile=1.2);M('gomal',(28,28,30),.5);M('pg',(30,32,36),.8);M('esmer',(150,152,154),.42,.6)
WF=[(1.0,1.55,1.05,2.3),(1.55,4.1,1.05,2.3),(5.6,8.2,1.05,2.3),(8.35,8.95,1.05,2.3)];WL=[(4.1,6.3,.85,2.45),(6.6,9.1,.85,2.45)]
muro('x',0,3.3,Y,H,'pg',WL,e=-.12);box('mu','panel',(-.12,.06),(.35,3.3),(0,H));muro('x',0,0,.35,H,'pg',e=-.1);muro('y',Y,0,X,H,'pg',WF);muro('x',X,0,Y,H,'pg');muro('y',0,0,X,H,'pg',[(5.6,7.3,1.0,2.3),(9.2,10.2,0,2.2)],e=-.1);box('pu','aluminio',(9.2,10.2),(-.06,-.03),(0,2.2),.004)
for y in(1.33,2.31):box('pj','marronosc',(.059,.0605),(y-.0015,y+.0015),(0,H))
zoc([(0,3.3,0,Y,1,0),(0,Y,X,Y,0,-1),(X,0,X,Y,-1,0),(0,0,9.2,0,0,1)],'pg',h=.13)
for a,b,c,d in WF:ventana('y',Y,a,b,c,d,1,luz=1.5)
for a,b,c,d in WL:ventana('x',0,a,b,c,d,-1,luz=1.5,hojas=[a+.6],rows=[(1.45,a,a+.6)])
ventana('y',0,5.6,7.3,1.0,2.3,-1,2,luz=.7);quad('fo','cemento',[(9,-3,0),(4,-3,0),(4,-3,4),(9,-3,4)],'mueble');area((6.5,-1.0,2.6),(0,-1,-.1),(4,1.5),120,(.93,.97,1))
fondo('f_jardin','y',Y+7,-8,20,-2.4,4.8,1);fondo('f_jardin','x',-7,-4,20,-2.2,4.6,1)
# techos: paneles de madera adelante, listones atras, viga oscura
cielor(0,X,YP,Y,H+.12,'negro');M('ptecho',(178,136,104),.45,nrm='rlam_n.png',ns=.2,tile=1.2);box('tp','ptecho',(0,X),(0,YP),(H-.12,H+.12))
for x in(2.4,4.8,7.2,9.6):box('tj','marronosc',(x-.0015,x+.0015),(0,YP),(H-.1212,H-.12))
for y in(1.7,):box('tj','marronosc',(0,X),(y-.0015,y+.0015),(H-.1212,H-.12))
M('liston',(196,142,104),.5,nrm='oak_n.png',ns=.35,tile=.8);k=count()
x=.05
while x<X:
    box('li','liston',(x,x+.034),(YP+.02,Y-.02),(H-.09,H+.02));x+=.092
box('vg','pg',(0,X),(6.3,6.65),(H-.28,H+.12))
box('rl','negro',(3.0,3.05),(.3,3.2),(H-.128,H-.12));box('rl','negro',(7.6,7.65),(.3,3.2),(H-.128,H-.12))
for a,ys,z in((3.025,(.9,2.0,3.0),H-.129),(7.625,(.9,2.0,3.0),H-.129)):
    for y in ys:box('rf','led',(a-.018,a+.018),(y-.15,y+.15),(z-.001,z));spot((a,y,z-.03),(0,0,-1),34,(1,.84,.66),115)
for x in(1.8,4.1,6.4,8.7,10.3):
    for y in(4.6,7.6):cyl('rf','negro',(x,y,H-.12),(x,y,H-.02),.035,16);cyl('rf','foco',(x,y,H-.122),(x,y,H-.120),.028,16);spot((x,y,H-.15),(0,0,-1),24,(1,.86,.70),110)
split('y',Y,2.8,H-.18,1,1.3);split('y',Y,6.9,H-.18,1,1.3)
# columna con soga
cyl('cl','cuerda',(4.6,4.35,0),(4.6,4.35,H),.17,32)
for i in range(int(H/.045)):lathe('cs','cuerdag',[(.168,.0),(.182,.011),(.187,.022),(.182,.034),(.168,.045)],(4.6,4.35,i*.045),24)
def cinta(x,y,a=0):   # caminadora: el usuario mira a +y
    k=count();box('cb','negro',(-.36,.36),(-.95,.78),(.06,.17),.02,seg=3);box('cb','gomal',(-.26,.26),(-.93,.42),(.165,.178),.004);[box('cb','grafito',(s*.31-.045,s*.31+.045),(-.93,.45),(.165,.188),.006) for s in(-1,1)];box('cb','negro',(-.36,.36),(.42,.86),(.08,.29),.05,seg=4)
    for s in(-1,1):
        bar('cp','esmer',(s*.38,.55,.10),(s*.38,.66,1.10),.06,.09,up=(0,1,0));tube('cp','negro',[(s*.38,.68,1.08),(s*.38,.45,1.02),(s*.38,.10,.98)],.022,10)
    box('cc','negro',(-.40,.40),(.55,.74),(1.05,1.14),.02,seg=3);j=count();box('cc','negro',(-.29,.29),(-.02,.02),(0,.36),.012);quad('cc','pantg',[(-.265,-.0215,.03),(.265,-.0215,.03),(.265,-.0215,.33),(-.265,-.0215,.33)])
    m=Matrix.Translation((0,.70,1.15))@Matrix.Rotation(math.radians(-14),4,'X')
    for o in since(j):o.matrix_world=m@o.matrix_world
    bar('cp','negro',(-.2,.42,1.02),(.2,.42,1.02),.025,.025);place(since(k),(x,y,0),a)
def eliptica(x,y,a=0):
    k=count();box('eb','negro',(-.09,.09),(-.95,.75),(.04,.12),.02);[box('eb','negro',(-.33,.33),(q-.04,q+.04),(.0,.07),.015) for q in(-.93,.72)];j=count();cyl('ev','negro',(-.17,.42,.46),(.17,.42,.46),.36,40,bv=.04);cyl('ev','grafito',(-.176,.42,.46),(.176,.42,.46),.20,32)
    bar('em','esmer',(0,.60,.6),(0,.52,1.42),.07,.10,up=(0,1,0));q=count();box('ec','negro',(-.23,.23),(-.02,.02),(0,.32),.012);quad('ec','pantg',[(-.205,-.0215,.03),(.205,-.0215,.03),(.205,-.0215,.29),(-.205,-.0215,.29)]);m=Matrix.Translation((0,.50,1.36))@Matrix.Rotation(math.radians(-15),4,'X')
    for o in since(q):o.matrix_world=m@o.matrix_world
    for s in(-1,1):
        tube('eh','negro',[(s*.25,.62,.62),(s*.30,.50,1.1),(s*.30,.36,1.42),(s*.27,.26,1.62)],.018,10);tube('eh','negro',[(s*.12,.45,1.2),(s*.18,.25,1.24),(s*.13,.20,1.38)],.016,8)
        bar('er','esmer',(s*.21,.35,.40+s*.14),(s*.21,-.85,.16),.04,.05);box('ep','negro',(s*.21-.085,s*.21+.085),(-.45,-.03),(.29+s*.07,.33+s*.07),.015);bar('er','esmer',(s*.25,.62,.62),(s*.25,-.02,.34+s*.09),.035,.045)
    place(since(k),(x,y,0),a)
for x in(1.35,2.45):cinta(x,8.25)
for x in(3.55,4.55):eliptica(x,8.3)
for x in(5.75,6.9,8.05):cinta(x,8.25)
# maquina smith junto a la ventana izquierda
def disco(c,R,e,ax='x',m='negro'):
    d=Vector((1,0,0)) if ax=='x' else Vector((0,1,0));c=Vector(c);cyl('ds',m,c-d*e/2,c+d*e/2,R,32,bv=.006);cyl('ds','esmer',c-d*(e/2+.004),c+d*(e/2+.004),R*.28,20)
    for i in range(3):   # manijas del disco
        a=2*PI*i/3;p=c+Vector((0,R*.64*math.cos(a),R*.64*math.sin(a))) if ax=='x' else c+Vector((R*.64*math.cos(a),0,R*.64*math.sin(a)));cyl('ds','gris',p-d*(e/2+.001),p+d*(e/2+.001),R*.13,10)
def smith(x,y,a):
    k=count()
    for s in(-1,1):
        bar('sm','esmer',(s*.72,-.70,.05),(s*.72,.70,.05),.09,.08);bar('sm','esmer',(s*.72,-.18,.05),(s*.72,-.10,2.22),.07,.10,up=(0,1,0));tube('sm','esmer',[(s*.72,.62,.08),(s*.72,.58,1.75),(s*.72,.50,2.05),(s*.72,.28,2.22),(s*.72,-.14,2.22)],.04,12)
        cyl('sg','cromo',(s*.64,.06,.10),(s*.64,.10,2.20),.014,12)
        for i in range(15):z=.30+i*.12;v=[(s*.72+e,-.245-q,z+w) for e in(-.006,.006) for q,w in((0,0),(.055,.02),(.065,.06),(.045,.045),(.03,.06),(0,.075))];n=6;obj('sd',v,[tuple(range(n)),tuple(range(n,2*n))[::-1]]+[(i_,i_+n,(i_+1)%n+n,(i_+1)%n) for i_ in range(n)],'negro')
        bar('sd','negro',(s*.72,-.235,.25),(s*.72,-.215,2.12),.012,.05,up=(0,1,0))
        for z,R in((.55,.20),(.95,.17),(1.35,.13)):cyl('sm','esmer',(s*.72,.60,z),(s*.95,.60,z),.022,12);disco((s*.80,.60,z),R,.035);disco((s*.85,.60,z),R,.035)
    cyl('sb','cromo',(-1.05,.05,1.32),(1.05,.05,1.32),.015,14);[disco((s*.86,.05,1.32),.13,.03) for s in(-1,1)]
    bar('sm','esmer',(-.76,-.14,2.22),(.76,-.14,2.22),.07,.07);bar('sm','esmer',(-.72,.62,.10),(.72,.62,.10),.07,.07);bar('sm','esmer',(-.72,.52,1.98),(.72,.52,1.98),.05,.05);tube('sm','negro',[(-.55,-.30,2.20),(-.35,-.16,2.24),(.35,-.16,2.24),(.55,-.30,2.20)],.016,8)
    place(since(k),(x,y,0),a)
smith(1.35,4.9,90)
def banco(x,y,a,esp=62):
    k=count();bar('bn','esmer',(0,-.62,.09),(0,.62,.09),.09,.07);bar('bn','esmer',(0,-.45,.12),(0,.05,.36),.07,.07);bar('bn','esmer',(0,.5,.12),(0,.1,.38),.05,.06)
    for q,w in((-.64,.30),(.64,.36)):bar('bn','esmer',(-w,q,.06),(w,q,.06),.09,.09);[bar('bn','negro',(s*w-.03,q,.06),(s*w+.03,q,.06),.10,.10) for s in(-1,1)]
    j=count();box('bc','cuero',(-.16,.16),(-.42,.0),(0,.075),.025,seg=4);m=Matrix.Translation((0,-.02,.42))@Matrix.Rotation(math.radians(-8),4,'X')
    for o in since(j):o.matrix_world=m@o.matrix_world
    j=count();box('bc','cuero',(-.15,.15),(.02,.88),(-.0,.075),.028,seg=4);box('bn','grafito',(-.05,.05),(.05,.7),(-.03,.002));m=Matrix.Translation((0,.0,.44))@Matrix.Rotation(math.radians(esp),4,'X')
    for o in since(j):o.matrix_world=m@o.matrix_world
    p=m@Vector((0,.45,-.02));bar('bn','esmer',(0,.42,.13),p,.04,.05,up=(1,0,0));place(since(k),(x,y,0),a)
banco(7.9,3.3,205,64);banco(3.3,6.3,20,3);banco(6.6,5.9,110,2)
# mancuerneros
def manc(c,R,d,L=.30):
    c=Vector(c);d=Vector(d).normalized();cyl('mh','cromo',c-d*L*.25,c+d*L*.25,.016,10)
    for s in(-1,1):p=c+d*s*L*.25;q=c+d*s*L*.5;cyl('mn','negro',p,q,R,14,bv=.012);cyl('mn','hueso',q+d*s*.0005,q+d*s*.0015,R*.62,18,bv=.0002);cyl('mn','negro',q+d*s*.001,q+d*s*.0022,R*.54,18,bv=.0002)
def rack(x,y,a,L=2.0,R0=.075):
    k=count()
    for s in(-1,1):bar('rk','negro',(s*(L/2-.2),-.30,.03),(s*(L/2-.2),.30,.03),.08,.06);bar('rk','negro',(s*(L/2-.2),.26,.04),(s*(L/2-.2),.02,1.0),.07,.09,up=(0,1,0));bar('rk','negro',(s*(L/2-.2),-.26,.04),(s*(L/2-.2),.0,.62),.06,.07,up=(0,1,0))
    for z,q in((.48,-.18),(.90,.04)):
        for e in(-.09,.09):bar('rk','negro',(-L/2,q+e,z+e*.35),(L/2,q+e,z+e*.35),.07,.02)
        n=7 if z>.6 else 8
        for i in range(n):R=(R0+.035 if z>.6 else R0-.018)-.0025*i;manc((-L/2+.14+i*(L-.28)/(n-1),q,z+.03+R),R,(0,1,.35),.32)
    place(since(k),(x,y,0),a)
rack(3.35,3.75,4,1.8);rack(5.75,4.6,-52,2.0)
# torre de poleas contra la pared del fondo cercano
def poleas(x,y):
    k=count();v=[(-.36,0),(.36,0),(.33,.22),(.10,.36),(-.10,.36),(-.33,.22)];n=6;obj('tw',[(p,q,z) for z in(.08,1.98) for p,q in v],[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)]+[tuple(range(n,2*n)),tuple(range(n))[::-1]],'negro')
    box('tw','grafito',(-.07,.07),(.355,.375),(.10,1.96),.008)
    for s in(-1,1):
        j=count();box('tw','negrobr',(-.03,.03),(0,.012),(.25,1.75),.004);cyl('tw','cromo',(0,.014,.3),(0,.014,1.7),.006,8);[box('tw','grafito',(-.026,.026),(.012,.018),(.3+i*.032,.328+i*.032),.002) for i in range(14)];place(since(j),(s*.215,.285,0),s*-31)
        P=Vector((s*.98,1.02,0));bar('tf','esmer',(s*.30,.20,.10),(P.x,P.y,.06),.09,.08);bar('tf','esmer',(s*.22,.12,1.98),(P.x,P.y,2.26),.07,.08);bar('tf','cromo',(P.x,P.y,.05),(P.x,P.y,2.28),.055,.055);bar('tf','esmer',(P.x-.05,P.y,2.27),(P.x+.05,P.y,2.27),.11,.1)
        [cyl('tf','negro',(P.x-.0285,P.y,.4+i*.1),(P.x+.0285,P.y,.4+i*.1),.007,8) for i in range(17)]
        z=1.92 if s<0 else 1.15;box('tp','negro',(P.x-.05,P.y,z-.08) and (P.x-.05,P.x+.05),(P.y-.05,P.y+.06),(z-.1,z+.1),.012);disco((P.x+s*.10,P.y+.04,z+.02),.105,.05);cyl('tp','naranja',(P.x-s*.05,P.y,z),(P.x-s*.12,P.y,z),.013,10);tube('tf','negro',[(P.x+s*.10,P.y+.14,z),(P.x+s*.10,P.y+.14,.08)],.0025,4)
        if s<0:
            for e in(-1,1):tube('tr','negro',[(P.x-.10,P.y+.10,z-.18),(P.x-.10+e*.05,P.y+.10,z-.30),(P.x-.10+e*.055,P.y+.10,z-.55)],.014,8);lathe('tr','negro',[(0,-.02),(.028,-.015),(.028,.02),(0,.03)],(P.x-.10+e*.055,P.y+.10,z-.57),14)
        else:tube('tr','cromo',[(P.x+.1,P.y+.1,z-.1),(P.x+.12,P.y+.1,z-.15),(P.x+.1,P.y+.1,z-.2),(P.x+.08,P.y+.1,z-.15)],.004,6,closed=True)
        tube('tf','negro',[(s*.72,1.02,2.29),(s*.66,1.16,2.38),(s*.30,1.18,2.36),(s*.22,1.02,2.29)],.018,10)
    bar('tf','esmer',(-.98,1.02,2.28),(.98,1.02,2.28),.07,.07);place(since(k),(x,y,0))
poleas(3.9,.06)
for i,(m,z) in enumerate((('lila',.05),('lila',.05),('amar',.05),('naranja',.05),('lila',.13),('lila',.13))):cyl('fl',m,(4.9+(i%2)*.05,.10+.10*(i%4) if z<.1 else .16+.1*(i-4),z),(5.95,.14+.10*(i%4) if z<.1 else .18+.1*(i-4),z),.045,14)
# bicicletas
def bici(x,y,a,rec=0):
    k=count();[bar('bi','negro',(-.28,q,.04),(.28,q,.04),.07,.05) for q in(-.55,.5)];bar('bi','negro',(0,-.55,.07),(0,.5,.10),.09,.07);cyl('bi','negro',(-.10,.28,.36),(.10,.28,.36),.25,32,bv=.03);bar('bi','negro',(0,.34,.5),(0,.46,1.22),.08,.10,up=(0,1,0));j=count();box('bi','esmer',(-.19,.19),(-.02,.02),(0,.28),.012);quad('bi','pantg',[(-.165,-.0215,.03),(.165,-.0215,.03),(.165,-.0215,.25),(-.165,-.0215,.25)])
    m=Matrix.Translation((0,.42,1.2))@Matrix.Rotation(math.radians(-20),4,'X')
    for o in since(j):o.matrix_world=m@o.matrix_world
    tube('bi','negro',[(-.22,.12,1.12),(-.2,.36,1.10),(.2,.36,1.10),(.22,.12,1.12)],.017,8)
    if rec:bar('bi','esmer',(0,-.5,.12),(0,-.35,.52),.08,.08);box('bs','cuero',(-.19,.19),(-.55,-.12),(.52,.60),.035,seg=4);j=count();box('bs','cuero',(-.18,.18),(-.035,.035),(0,.52),.03,seg=4);m=Matrix.Translation((0,-.55,.62))@Matrix.Rotation(math.radians(14),4,'X');[setattr(o,'matrix_world',m@o.matrix_world) for o in since(j)]
    else:bar('bi','esmer',(0,-.2,.12),(0,-.32,.92),.05,.06,up=(0,1,0));lathe('bs','cuero',[(0,-.03),(.09,-.02),(.115,.01),(.09,.035),(0,.04)],(0,-.33,.96),18)
    for s in(-1,1):bar('bi','aceroosc',(s*.12,.22,.34),(s*.12,.22-s*.13,.34-s*.10),.02,.03);box('bi','negro',(s*.18-.05,s*.18+.05),(.17-s*.13,.27-s*.13),(.32-s*.10,.35-s*.10),.006)
    place(since(k),(x,y,0),a)
bici(1.05,.85,160,0);bici(2.05,.95,170,1)
# estante con pelotas, pesas rusas y bandas
k=count()
for y in(-.36,.36):
    for x in(-.17,.17):bar('es','esmer',(x,y,0),(x,y,1.35),.045,.045)
for z in(.12,.50,.88,1.24):box('es','negro',(-.2,.2),(-.36,.36),(z,z+.03),.004);box('es','negro',(.19,.2),(-.36,.36),(z,z+.07),.002)
def pel(y,z,R,m,x=0):lathe('pe',m,[(R*math.sin(t),-R*math.cos(t)) for t in np.linspace(0,PI,13)],(x,y,z+R),24)
for y,m in((-.22,'negro'),(.02,'negro'),(.23,'negro')):pel(y,1.27,.105,m)
lathe('pe','naranja',[(0,-.03),(.13,-.02),(.16,.0),(.13,.025),(0,.035)],(.02,-.12,1.52),24)
for y,m,R in((-.24,'azul',.09),(-.05,'verdecl',.075),(.10,'naranja',.06),(.25,'negro',.10)):pel(y,.91,R,m,.04)
def pesa(x,y,z,R):pel(y,z,R,'negro',x);tube('kb','grafito',[(x,y-R*.55,z+R*1.6),(x,y-R*.62,z+R*2.35),(x,y-R*.3,z+R*2.75),(x,y+R*.3,z+R*2.75),(x,y+R*.62,z+R*2.35),(x,y+R*.55,z+R*1.6)],R*.15,8)
for i in range(4):pesa(.03,-.26+i*.17,.53,.062+.004*i);pesa(.03,-.25+i*.17,.15,.075)
for i,m in enumerate(('verdecl','verdecl','rojo','azul')):grid('bd',m,lambda a,b,i=i:(.23+.02*i,-.40-.03*i+.05*a,1.28-.75*b+.01*math.sin(b*9)),2,8)
for i,m in enumerate(('negro','azul','negro','amar')):tube('bd',m,[(.22,.34+.02*i,1.3),(.25,.36+.02*i,.8),(.22,.34+.02*i,.45)],.008,6)
place(since(k),(.32,1.95,0));pesa(.75,1.45,0,.085);pesa(.7,1.7,0,.075)
for i in range(4):cyl('mt','lila',(.25,1.02+.0*i+(i%2)*.13,.065+.115*(i//2)),(.90,1.0+(i%2)*.13,.065+.115*(i//2)),.062,20)
for z in(.33,.97,1.62):pel(2.85,z-.30,.31,'negrob',.42);
for z in(.95,1.60):tube('pa','aceroosc',[(.06,2.62,z-.24+.0),(.52,2.62,z-.27),(.52,3.08,z-.27),(.06,3.08,z-.24)],.012,8)
box('st','negro',(.2,.75),(2.5,3.2),(0,.10),.02)
# extension/curl de piernas y prensa de la derecha
def pierna(x,y,a):
    k=count();box('ln','grafito',(-.36,.36),(.58,.92),(0,1.60),.05,seg=4);[box('ln','esmer',(s*.39-.05,s*.39+.05),(.55,.95),(0,1.63),.03,seg=3) for s in(-1,1)];bar('ln','esmer',(0,-.75,.06),(0,.6,.06),.10,.08);bar('ln','esmer',(-.35,-.72,.05),(.35,-.72,.05),.09,.08);bar('ln','esmer',(0,-.15,.08),(0,-.10,.48),.09,.09);box('lc','cuero',(-.22,.22),(-.42,.05),(.48,.57),.035,seg=4);j=count();box('lc','cuero',(-.2,.2),(-.04,.045),(0,.72),.035,seg=4)
    m=Matrix.Translation((0,.12,.60))@Matrix.Rotation(math.radians(-16),4,'X')
    for o in since(j):o.matrix_world=m@o.matrix_world
    [cyl('lc','cuero',(-.24,q,z),(.24,q,z),.055,18,bv=.015) for q,z in((-.55,.56),(-.62,.22))];bar('ln','esmer',(.27,-.4,.5),(.27,-.62,.22),.05,.06);[tube('ln','negro',[(s*.26,-.05,.5),(s*.28,-.10,.75),(s*.28,-.25,.78)],.018,8) for s in(-1,1)];place(since(k),(x,y,0),a)
pierna(1.0,7.35,-60);pierna(10.05,4.9,-90);pierna(10.05,6.9,-90)
E.update(env=[[(6.6,3.0,1.5),(0,0,0),(X,Y,H)],[(4.8,6.9,1.5),(0,0,0),(X,Y,H)]],libre=[[0,X,0,Y]],tapado=[[.7,8.7,7.2,9.3],[.3,2.4,3.9,6.0],[2.3,4.4,3.3,4.2],[4.4,4.8,4.1,4.6],[4.9,6.5,3.7,5.6],[2.7,5.0,0,1.25],[0,2.5,0,1.6],[0,.9,1.4,3.3],[7.3,8.5,2.5,4.1],[2.9,3.7,5.6,7.1],[5.8,7.4,5.5,6.3],[.2,1.8,6.7,8.0],[9.0,X,4.2,7.7],[4.8,6.0,0,.5]],lw=(4,Y,1.8),ev=1.3,emi=.8,tinte=(.93,1,1.09),
 paseo=[[9.6,.5,1.6,3.5,6,1.2,0],[8.6,1.6,1.55,2.5,7,1.2,4],[6.3,2.2,1.55,1.0,2.4,1.1,4],[4.6,2.4,1.5,.3,2.3,1.0,4],[5.6,2.9,1.55,3.9,.4,1.3,4],[6.85,3.1,1.55,5.8,6.5,1.1,3],[6.9,4.3,1.55,6.0,8.0,1.1,2.5],[7.7,5.2,1.55,6.4,9.2,1.1,3],[7.65,6.5,1.55,5.2,9.4,1.1,2],[6.2,6.76,1.55,3.6,9.2,1.1,2.5],[4.4,6.72,1.55,.9,4.9,1.2,4]])
lugar('Gimnasio',9.4,.8,3.5,6,1.15);lugar('Pesas',2.7,2.7,1.2,5.2,1.2);lugar('Cardio',5.2,6.75,4.0,9,1.1);lugar('Poleas',4.2,2.7,3.9,.3,1.3)
