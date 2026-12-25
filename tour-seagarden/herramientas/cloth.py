import sys;sys.path.insert(0,'tools')
from blib import *
import time
M('x')
S=bpy.context.scene;S.frame_start=1;S.frame_end=70
def colm(o,th=.006,fr=25):
    o.modifiers.new('c','COLLISION');o.collision.thickness_outer=th;o.collision.cloth_friction=fr
def cloth(o,mass,q=8,bend=.6,tens=12,dist=.008,selfc=False,shrink=0):
    m=o.modifiers.new('c','CLOTH');s=m.settings;s.quality=q;s.mass=mass;s.tension_stiffness=s.compression_stiffness=tens;s.shear_stiffness=tens*.5;s.bending_stiffness=bend;s.air_damping=2;s.shrink_min=shrink
    c=m.collision_settings;c.distance_min=dist;c.collision_quality=3;c.use_self_collision=selfc;c.self_distance_min=dist
    m.point_cache.frame_end=70
def bake(o,n=70):
    for f in range(1,n+1):S.frame_set(f)
    dg=bpy.context.evaluated_depsgraph_get();me=bpy.data.meshes.new_from_object(o.evaluated_get(dg));v=np.array([x.co[:] for x in me.vertices]);return v
t=time.time()
fl=box('fl','x',(0,6),(-4,3),(-.2,.02));colm(fl)
mt=box('m','x',(2.08,4.14),(-1.60,.12),(.05,.60),.05,seg=4);bpy.context.view_layer.update();colm(mt)
NU,NV=112,132
d=grid('d','x',lambda a,b:(1.71+a*2.31,-1.95+b*2.42,.68+.02*nz((a*5,b*5,0),2)),NU,NV);cloth(d,.5,7,.35,14,.012,shrink=-.05)
v=bake(d);np.savez('rec/duvet.npz',v=v,nu=NU,nv=NV);print('duvet',time.time()-t,v.min(0),v.max(0))
d.modifiers.clear()
for a,b in zip(d.data.vertices,v):a.co=b
d.data.update();
s=d.modifiers.new('s','SOLIDIFY');s.thickness=.05;s.offset=1
dg=bpy.context.evaluated_depsgraph_get();d.data=bpy.data.meshes.new_from_object(d.evaluated_get(dg));d.modifiers.clear();colm(d,.004,40)
NU,NV=40,130
th=grid('t','x',lambda a,b:(2.02+a*.82,-2.03+b*2.58,.80+.006*nz((a*3,b*8,5),2)),NU,NV);cloth(th,.35,7,.25,12,.006)
v=bake(th);np.savez('rec/throw.npz',v=v,nu=NU,nv=NV);print('throw',time.time()-t,v.min(0),v.max(0))
