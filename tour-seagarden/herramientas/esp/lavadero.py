H=2.6;X,Y=2.7,3.1
piso(0,X,0,Y,'marmol');cielor(0,X,0,Y,H)
muro('x',0,0,Y,H,'marmol',e=-.1);muro('y',Y,0,X,H,'pared');muro('y',Y-.004,0,.86,H,'marmol',e=.01);muro('x',X,0,Y,H,'pared');muro('y',0,0,X,H,'pared',e=-.1)
zoc([(.86,Y,X,Y,0,-1),(X,0,X,Y,-1,0)],'gris',.07)
def torre_lav(y):   # lavadora abajo, secadora arriba; frente hacia +x
    k=count()
    for z,sec in((.02,0),(1.0,1)):
        box('la','grafito',(.02,.72),(-.33,.33),(z,z+.965),.012);box('la','aceroosc',(.721,.732),(-.31,.31),(z+(.80 if not sec else .02),z+(.94 if not sec else .13)),.003)
        c=(.725,0,z+(.42 if not sec else .56))
        for r0,r1,m,d in((.235,.19,'cromo',.045),(.19,.17,'negro',.05)):
            n=36;v=[];f=[]
            for i in range(n):
                a=2*PI*i/n
                for r,x in((r0,0),(r0*.97,d),(r1,d),(r1,0)):v.append((c[0]+x,c[1]+r*math.cos(a),c[2]+r*math.sin(a)))
            for i in range(n):
                for q in range(3):f.append((i*4+q,((i+1)%n)*4+q,((i+1)%n)*4+q+1,i*4+q+1))
            obj('lp',v,f,m,smooth=True)
        if sec:
            tube('la','aceroosc',[(.74,0,c[2]),(.30,0,c[2])],.17,28);cyl('la','negro',(.728,0,c[2]),(.742,0,c[2]),.168,32)
        else:
            quad('lv','negrobr',[(.77,-.17,c[2]-.17),(.77,.17,c[2]-.17),(.77,.17,c[2]+.17),(.77,-.17,c[2]+.17)]) if 0 else lathe('lv','negrobr',[(0,.05),(.08,.045),(.13,.03),(.17,0)],(0,0,0),30)
            o=since(count()-1)[0];o.matrix_world=Matrix.Translation((.745,0,c[2]))@Matrix.Rotation(PI/2,4,'Y')
        box('la','naranja' if sec else 'azul',(.732,.735),(-.28,-.12),(z+(.05 if sec else .86),z+(.10 if sec else .91)));box('la','gris',(.732,.736),(-.05,.26),(z+(.045 if sec else .85),z+(.105 if sec else .92)))
        for i in range(4):cyl('la','negro',(.735,.02+i*.06,z+(.075 if sec else .885)),(.739,.02+i*.06,z+(.075 if sec else .885)),.012,12)
        for q in(-.2,.2):box('la','negro',(.72,.7215),(q-.05,q+.05),(z+.10,z+.13)) if not sec else None
    # puerta de secadora abierta
    a=math.radians(100);hy=.24;cz=1.56;d=(math.cos(a-PI/2)*.0+.2,.0);C=Vector((.76+.215,hy+.03,cz))
    for r,m in((.215,'cromo'),(.17,'negro')):tube('ld',m,[C+Vector((r*math.cos(t),.0,r*math.sin(t))) for t in np.linspace(0,2*PI,37)[:-1]],.022 if r>.2 else .01,8,closed=True)
    n=30;obj('ld',[tuple(C)]+[tuple(C+Vector((.16*math.cos(2*PI*i/n),-.05*0,.16*math.sin(2*PI*i/n)))) for i in range(n)],[(0,1+i,1+(i+1)%n) for i in range(n)]+[(0,1+(i+1)%n,1+i) for i in range(n)],'cristal')
    place(since(k),(.06,y,0))
torre_lav(1.75);torre_lav(2.48)
# mesada con bacha
box('me','pared',(2.12,X),(1.55,2.25),(0,.86));box('me','cuarzo',(2.08,X),(1.51,2.29),(.86,.90),.004);box('me','gris',(2.105,2.12),(1.55,2.25),(0,.07))
box('ba','acero',(2.24,2.58),(1.66,2.12),(.901,.905),.002);box('ba','aceroosc',(2.27,2.55),(1.69,2.09),(.9055,.9065));box('ba','negro',(2.29,2.53),(1.71,2.07),(.9067,.9071))
tube('gr','cromo',[(2.63,1.89,.9),(2.63,1.89,1.12)]+[(2.63-.11+.11*math.cos(t),1.89,1.12+.11*math.sin(t)) for t in np.linspace(.2,PI,10)]+[(2.41,1.89,1.06)],.011,10);cyl('gr','cromo',(2.63,1.89,.9),(2.63,1.89,.94),.022)
# tacho
o=loftb=box('ta','grisosc',(2.22,2.62),(1.02,1.42),(0,.62),.03,seg=3);box('ta','negro',(2.19,2.65),(.99,1.45),(.62,.70),.03,seg=3)
# rejillas, sensor, plafon
box('rj','plast',(.35,.65),(2.0,2.3),(H-.012,H),.003)
for i in range(7):box('rj','negro',(.375+i*.037,.395+i*.037),(2.03,2.27),(H-.0135,H-.012))
box('rj','acero',(1.25,1.4),(2.45,2.6),(0,.003));[box('rj','negro',(1.265+i*.022,1.275+i*.022),(2.46,2.59),(.003,.0035)) for i in range(6)]
lathe('se','plast',[(.05,0),(.05,-.02),(.035,-.04),(0,-.042)],(1.2,1.7,H),24)
lathe('pl','plast',[(.12,0),(.12,-.012),(.10,-.014)],(1.35,1.85,H),32);lathe('pl','ledf',[(.10,-.013),(0,-.013)],(1.35,1.85,H),32);area((1.35,1.85,H-.03),(0,0,-1),(.2,.2),42,(1,.96,.90))
E.update(env=[[(1.4,1.3,1.4),(0,0,0),(X,Y,H)]],libre=[[0,X,0,Y]],tapado=[[0,.85,1.38,Y],[2.08,X,.98,2.3]],lw=(1.35,1.85,2.5),ev=1.35,paseo=[[1.7,.35,1.5,.6,2.2,1.1,0],[1.5,.7,1.5,.7,2.2,1.1,4],[1.35,1.1,1.45,2.4,1.9,.9,4]])
lugar('Lavadero',1.6,.45,.6,2.3,1.05)
