# infla dos telas cosidas (Blender) -> rec/almohadas.npz : caras de frente y dorso como grillas
import sys;sys.path.insert(0,'tools')
from blib import *
M('x');S=bpy.context.scene;S.frame_start=1;S.frame_end=60;S.gravity=(0,0,0);NU,NV=72,50;R={}
for k,(w,h,pr) in enumerate(((.72,.48,3.2),(.72,.48,3.6),(.70,.48,3.4),(.70,.48,3.0))):
    n=(NU+1)*(NV+1);G=lambda j,i:j*(NU+1)+i;V=[];idx=[]
    for s in(1,-1):
        for j in range(NV+1):
            for i in range(NU+1):
                e=i in(0,NU) or j in(0,NV)
                if s<0 and e:idx.append(G(j,i));continue
                idx.append(len(V));a,b=2*i/NU-1,2*j/NV-1;V.append((a*w/2,b*h/2,0 if e else s*(.02+.006*nz((a*3,b*3,k*9+s),1.5))))
    F=[]
    for s in(0,1):
        for j in range(NV):
            for i in range(NU):
                q=[idx[s*n+x] for x in(G(j,i),G(j,i+1),G(j+1,i+1),G(j+1,i))];F.append(q if s==0 else q[::-1])
    o=obj('p',V,F,'x');m=o.modifiers.new('c','CLOTH');c=m.settings;c.quality=8;c.mass=.25;c.tension_stiffness=c.compression_stiffness=18;c.shear_stiffness=8;c.bending_stiffness=.05;c.air_damping=4;c.use_pressure=True;c.uniform_pressure_force=pr;c.shrink_min=-.05;m.point_cache.frame_end=60;m.collision_settings.use_collision=False
    for f in range(1,61):S.frame_set(f)
    dg=bpy.context.evaluated_depsgraph_get();me=bpy.data.meshes.new_from_object(o.evaluated_get(dg));v=np.array([x.co[:] for x in me.vertices])[idx].reshape(2,NV+1,NU+1,3);R[str(k)]=v;print(k,v.reshape(-1,3).min(0),v.reshape(-1,3).max(0),flush=True);bpy.data.objects.remove(o)
np.savez('rec/almohadas.npz',**R)
