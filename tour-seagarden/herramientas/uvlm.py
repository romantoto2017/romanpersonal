# une por atlas, despliega la luz y guarda bake.blend
import sys;sys.path.insert(0,'tools')
import bpy,bmesh,os,math,time,numpy as np
bpy.ops.wm.open_mainfile(filepath=os.path.abspath('rec/casa.blend'))
AT={'sala':['sala'],'mueble':['mueble'],'extra':['bano','balcon']}
SOLO=sys.argv[1:]
if SOLO:   # rehace solo esos atlas; los demas (y su luz ya horneada) salen de bake_final.blend
    AT={k:AT[k] for k in SOLO};bpy.ops.wm.open_mainfile(filepath=os.path.abspath('rec/bake_final.blend'))
    for o in list(bpy.data.objects):
        if o['grp'] in SOLO+['fuera','luz','nada']:bpy.data.objects.remove(o)
    viejos={m.name:m for m in bpy.data.materials};quedan=set(bpy.data.objects)
    with bpy.data.libraries.load(os.path.abspath('rec/casa.blend')) as (de,a):a.objects=list(de.objects)
    for o in a.objects:
        if o['grp'] in SOLO+['fuera']:bpy.context.scene.collection.objects.link(o)
        else:bpy.data.objects.remove(o)
    for m in list(bpy.data.materials):   # manda el material nuevo
        b=m.name.rsplit('.',1)[0]
        if m not in viejos.values() and b in viejos and b!=m.name:v=viejos.pop(b);v.user_remap(m);bpy.data.materials.remove(v);m.name=b
V=bpy.context.view_layer
def sel(os_): 
    bpy.ops.object.select_all(action='DESELECT')
    for o in os_:o.select_set(True)
    V.objects.active=os_[0]
# region (para reflejos) por cara: atributo entero
REG={'sala':0,'mueble':0,'bano':1,'balcon':2,'vidrio':0,'espejo':1,'fuera':3}
for o in bpy.data.objects:
    if SOLO and o in quedan:continue
    me=o.data;a=me.attributes.new('reg','INT','FACE');a.data.foreach_set('value',[REG[o['grp']]]*len(me.polygons));l=me.uv_layers.new(name='LM')
# --- quitar caras que nadie puede ver
from mathutils.bvhtree import BVHTree
from mathutils import Vector
import random;random.seed(1);t=time.time()
vs=[];fs=[]
for o in bpy.data.objects:
    if o['grp'] in('vidrio','fuera'):continue
    b=len(vs);vs+=[v.co[:] for v in o.data.vertices];fs+=[[b+i for i in p.vertices] for p in o.data.polygons]
bv=BVHTree.FromPolygons(vs,fs)
def pts(x0,x1,y0,y1,z0,z1,n):return [Vector((random.uniform(x0,x1),random.uniform(y0,y1),random.uniform(z0,z1))) for _ in range(n)]
CAM={'a':pts(.1,3.4,-3.6,.3,.9,2.1,60)+pts(.05,.75,-6.9,-3.8,.9,2.0,16),'bano':pts(-1.3,-.35,-6.6,-5.2,.9,2.0,36)+pts(-1.4,-.35,-7.35,-6.85,1,2,14)+pts(-.1,.7,-6.3,-5.7,1.2,1.8,8),'balcon':pts(-.2,3.2,.9,1.7,1.,2.1,44)+pts(.3,3.3,-3,.3,1.2,1.8,16)}
CAM['b2']=CAM['a']+CAM['bano']+CAM['balcon'];k0=k1=kf=0
TELA=('cort','cort2','bc1','bc2','ln','sr','sr2')
def ve(P,n,cs):
    k=0
    for p in P:
        q=p+n*.002
        for e in cs:
            d=e-q
            if d.dot(n)<=0:continue
            L=d.length
            if bv.ray_cast(q,d/L,L)[0] is None:
                k+=1
                if k>2:return k
    return k
for o in [] if SOLO else list(bpy.data.objects):
    tela=o.name.split('.')[0] in TELA
    if o['grp'] not in('sala','bano','balcon'):continue
    me=o.data;cs=CAM['b2'] if o['grp']=='sala' else CAM[o['grp']];bm=bmesh.new();bm.from_mesh(me);bm.faces.ensure_lookup_table();kill=[];flip=[]
    if tela: # paño de una cara: que mire hacia donde se lo ve
        fs_=random.sample(list(bm.faces),min(250,len(bm.faces)));u=sum(ve([f.calc_center_median()],f.normal,cs) for f in fs_);w=sum(ve([f.calc_center_median()],-f.normal,cs) for f in fs_);print('tela',o.name,u,w)
        if w>u:bmesh.ops.reverse_faces(bm,faces=bm.faces[:]);bm.to_mesh(me)
        bm.free();continue
    for f in bm.faces:
        n=f.normal;c=f.calc_center_median();P=[c]
        if f.calc_area()>.004:
            q=[v.co for v in f.verts];P+=[c.lerp(x,.93) for x in q]+[c.lerp((q[i]+q[i-1])/2,.9) for i in range(len(q))]+[c.lerp(x,.5) for x in q]
        if ve(P,n,cs)==0:
            if f.calc_area()>.004 and ve(P,-n,cs)>0:flip.append(f);continue
            kill.append(f)
    k0+=len(bm.faces);k1+=len(kill);kf+=len(flip)
    if flip:print('giradas',o.name,len(flip),'de',len(bm.faces));bmesh.ops.reverse_faces(bm,faces=flip)
    if len(kill)==len(bm.faces):bm.free();o['grp']='nada';continue
    if kill or flip:bmesh.ops.delete(bm,geom=kill,context='FACES');bm.to_mesh(me)
    bm.free()
print('caras ocultas',k1,'de',k0,round(time.time()-t,1),flush=True)
for n,gs in AT.items():
    t=time.time();os_=[o for o in bpy.data.objects if o['grp'] in gs]
    # objetos con despliegue propio conservan su isla (telas), el resto smart project
    own=[o for o in os_ if o.name.split('.')[0] in('duv','manta','al1','al2','ag1','ag2','al1d','al2d','ag1d','ag2d','cort','cort2','bc1','bc2','pol','alf','ln','sr','sr2','bq')]
    rest=[o for o in os_ if o not in own]
    for o in own+rest:o.data.uv_layers.active=o.data.uv_layers['LM']
    sel(rest);bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.uv.smart_project(angle_limit=math.radians(60),island_margin=0,area_weight=.3,scale_to_bounds=False);bpy.ops.object.mode_set(mode='OBJECT')
    for o in own:
        me=o.data;a=np.empty(len(me.loops)*2,np.float32);me.uv_layers['UVMap'].data.foreach_get('uv',a)
        me.uv_layers['LM'].data.foreach_set('uv',a)
    sel(own+rest);V.objects.active=os_[0];bpy.ops.object.join();j=V.objects.active;j.name='AT_'+n;j['grp']=n
    j.data.uv_layers.active=j.data.uv_layers['LM']
    bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.uv.select_all(action='SELECT');bpy.ops.uv.average_islands_scale();bpy.ops.uv.pack_islands(rotate=True,rotate_method='AXIS_ALIGNED',margin_method='FRACTION',margin=.0012,shape_method='AABB');bpy.ops.object.mode_set(mode='OBJECT')
    a=np.empty(len(j.data.loops)*2,np.float32);j.data.uv_layers['LM'].data.foreach_get('uv',a);u=a.reshape(-1,2);j.data.calc_loop_triangles()
    ti=np.empty(len(j.data.loop_triangles)*3,np.int32);j.data.loop_triangles.foreach_get('loops',ti);T=u[ti].reshape(-1,3,2);p,q=T[:,1]-T[:,0],T[:,2]-T[:,0];ar=abs(p[:,0]*q[:,1]-p[:,1]*q[:,0]).sum()/2;w=np.empty(len(j.data.loop_triangles),np.float32);j.data.loop_triangles.foreach_get('area',w)
    print(n,'loops',len(u),'uso',round(float(ar),2),'m2',round(float(w.sum()),1),'px/m',round(2048*math.sqrt(ar/w.sum())),u.min(0),u.max(0),round(time.time()-t,1),flush=True)
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath('rec/bake.blend'))
