import bpy,bmesh,math,numpy as np,os
from mathutils import Vector,Matrix,noise
T=os.path.abspath('tex')
bpy.ops.wm.read_factory_settings(use_empty=True)
MATS={};TILE={}
lin=lambda c:tuple(((x/255)/12.92 if x/255<=.04045 else ((x/255+.055)/1.055)**2.4) for x in c)
def M(n,col=(200,200,200),r=.6,m=0,tex=None,nrm=None,ns=1,tile=1.,emit=0,ntile=None,glass=0,spec=.5):
    a=bpy.data.materials.new(n);a.use_nodes=True;nt=a.node_tree;b=nt.nodes['Principled BSDF'];b.inputs['Base Color'].default_value=(*lin(col),1);b.inputs['Roughness'].default_value=r;b.inputs['Metallic'].default_value=m;b.inputs['Specular IOR Level'].default_value=spec
    def im(f,cs):
        i=nt.nodes.new('ShaderNodeTexImage');i.image=bpy.data.images.load(f'{T}/{f}',check_existing=True);i.image.colorspace_settings.name=cs;return i
    if tex: nt.links.new(im(tex,'sRGB').outputs[0],b.inputs['Base Color'])
    if nrm:
        k=nt.nodes.new('ShaderNodeNormalMap');k.inputs[0].default_value=ns;nt.links.new(im(nrm,'Non-Color').outputs[0],k.inputs[1]);nt.links.new(k.outputs[0],b.inputs['Normal'])
        if ntile:   # repeticion propia para la trama
            mp=nt.nodes.new('ShaderNodeMapping');mp.inputs['Scale'].default_value=(ntile,)*3;uv=nt.nodes.new('ShaderNodeUVMap');uv.uv_map='UVMap';nt.links.new(uv.outputs[0],mp.inputs[0]);nt.links.new(mp.outputs[0],k.inputs[1].links[0].from_node.inputs[0])
    if emit: b.inputs['Emission Color'].default_value=(*lin(col),1);b.inputs['Emission Strength'].default_value=emit
    if glass: b.inputs['Transmission Weight'].default_value=1;b.inputs['IOR'].default_value=1.45
    MATS[n]=a;TILE[n]=tile;return n
def obj(n,verts,faces,mat,uv=None,smooth=False,grp='mueble'):
    if isinstance(verts,str): verts,faces,mat=faces,mat,verts   # acepta (n,mat,verts,faces)
    me=bpy.data.meshes.new(n);me.from_pydata([tuple(map(float,v)) for v in verts],[],faces);me.update();return wrap(n,me,mat,uv,smooth,grp)
def wrap(n,me,mat,uv=None,smooth=False,grp='mueble'):
    o=bpy.data.objects.new(n,me);bpy.context.scene.collection.objects.link(o);me.materials.append(MATS[mat]);o['grp']=grp;o['uvd']=0
    if smooth: me.shade_smooth()
    if uv is not None:
        l=me.uv_layers.new(name='UVMap')
        for p in me.polygons:
            for li in p.loop_indices:l.data[li].uv=uv[me.loops[li].vertex_index]
        o['uvd']=1
    return o
def boxuv(o):
    me=o.data;l=me.uv_layers.get('UVMap') or me.uv_layers.new(name='UVMap');t=TILE[me.materials[0].name];mw=o.matrix_world
    for p in me.polygons:
        n=(mw.to_3x3()@p.normal);a=max(range(3),key=lambda i:abs(n[i]))
        for li in p.loop_indices:
            c=mw@me.vertices[me.loops[li].vertex_index].co;l.data[li].uv=((c.y,c.z) if a==0 else (c.x,c.z) if a==1 else (c.x,c.y)); l.data[li].uv=(l.data[li].uv[0]/t,l.data[li].uv[1]/t)
def bev(o,w,seg=2,ang=40):
    if w: 
        m=o.modifiers.new('b','BEVEL');m.width=w;m.segments=seg;m.limit_method='ANGLE';m.angle_limit=math.radians(ang);o.data.shade_smooth();k=o.modifiers.new('w','WEIGHTED_NORMAL');k.keep_sharp=False
    return o
def box(n,mat,x,y,z,b=0,grp='mueble',seg=2,skip=''):
    (x0,x1),(y0,y1),(z0,z1)=x,y,z
    v=[(x0,y0,z0),(x1,y0,z0),(x1,y1,z0),(x0,y1,z0),(x0,y0,z1),(x1,y0,z1),(x1,y1,z1),(x0,y1,z1)]
    f=dict(d=(0,3,2,1),u=(4,5,6,7),s=(0,1,5,4),n=(2,3,7,6),w=(3,0,4,7),e=(1,2,6,5))
    return bev(obj(n,v,[f[k] for k in f if k not in skip],mat,grp=grp),b,seg)
def lathe(n,mat,prof,c,seg=48,grp='mueble',smooth=True,uvs=None):
    v=[];uv=[];P=[(r,z) for r,z in prof];L=[0]
    for a,b in zip(P,P[1:]):L.append(L[-1]+math.dist(a,b))
    t=TILE[mat];R=max(r for r,_ in P)
    for i,(r,z) in enumerate(P):
        for k in range(seg+1):
            a=2*math.pi*k/seg;v.append((c[0]+r*math.cos(a),c[1]+r*math.sin(a),c[2]+z));uv.append((k/seg*2*math.pi*R*.8/t,L[i]/t))
    f=[(i*(seg+1)+k,i*(seg+1)+k+1,(i+1)*(seg+1)+k+1,(i+1)*(seg+1)+k) for i in range(len(P)-1) for k in range(seg)]
    if P[0][1]>P[-1][1]: f=[q[::-1] for q in f]
    return obj(n,v,f,mat,uv,smooth,grp)
def tube(n,mat,pts,r,seg=10,grp='mueble',closed=False,smooth=True):
    pts=[Vector(p) for p in pts];N=len(pts);v=[];up=None
    for i,p in enumerate(pts):
        a=pts[i-1] if (i or closed) else p;b=pts[(i+1)%N] if (i<N-1 or closed) else p;d=(b-a).normalized()
        if up is None: up=Vector((0,0,1)) if abs(d.z)<.9 else Vector((1,0,0))
        s=d.cross(up).normalized();up=s.cross(d).normalized()
        for k in range(seg):
            q=2*math.pi*k/seg;v.append(p+(s*math.cos(q)+up*math.sin(q))*(r if not callable(r) else r(i/(N-1))))
    f=[(i*seg+k,i*seg+(k+1)%seg,((i+1)%N)*seg+(k+1)%seg,((i+1)%N)*seg+k) for i in range(N if closed else N-1) for k in range(seg)]
    if not closed: f+= [tuple(range(seg))[::-1],tuple(range((N-1)*seg,N*seg))]
    o=obj(n,v,f,mat,smooth=smooth,grp=grp);bpy.context.view_layer.update()
    bm=bmesh.new();bm.from_mesh(o.data);bmesh.ops.recalc_face_normals(bm,faces=bm.faces);bm.to_mesh(o.data);bm.free();return o
def cyl(n,mat,a,b,r,seg=20,grp='mueble',bv=0): o=tube(n,mat,[a,b],r,seg,grp,smooth=False);return bev(o,bv or min(r*.12,.003),1)
def bar(n,mat,a,b,w,h,grp='mueble',up=(0,0,1)):
    a,b=Vector(a),Vector(b);d=(b-a).normalized();u=Vector(up);s=d.cross(u);s=s.normalized() if s.length>1e-3 else Vector((1,0,0));u=s.cross(d).normalized()
    v=[p+s*i*w/2+u*j*h/2 for p in(a,b) for i,j in((-1,-1),(1,-1),(1,1),(-1,1))]
    o=obj(n,v,[(0,1,2,3),(7,6,5,4),(0,4,5,1),(1,5,6,2),(2,6,7,3),(3,7,4,0)],mat,grp=grp)
    bm=bmesh.new();bm.from_mesh(o.data);bmesh.ops.recalc_face_normals(bm,faces=bm.faces);bm.to_mesh(o.data);bm.free();return bev(o,min(w,h)*.12,1)
def quad(n,mat,p,grp='mueble',uv=((0,0),(1,0),(1,1),(0,1))): return obj(n,p,[(0,1,2,3)],mat,uv,grp=grp)
def prism(n,mat,prof,a,b,out,grp='sala',ma=0,mb=0):
    """extruye un perfil (d hacia out, z) de a hasta b"""
    a,b,out=Vector(a),Vector(b),Vector(out);t=(b-a).normalized();v=[p+out*d+Vector((0,0,z))+t*d*q for p,q in((a,-ma),(b,mb)) for d,z in prof];k=len(prof)
    f=[(i,(i+1)%k,k+(i+1)%k,k+i) for i in range(k)]+[tuple(range(k))[::-1],tuple(range(k,2*k))]
    o=obj(n,v,f,mat,grp=grp);bm=bmesh.new();bm.from_mesh(o.data);bmesh.ops.recalc_face_normals(bm,faces=bm.faces);bm.to_mesh(o.data);bm.free();return o
def grid(n,mat,fn,nu,nv,grp='mueble',uv=lambda a,b:(a,b),flip=False):
    v=[fn(i/nu,j/nv) for j in range(nv+1) for i in range(nu+1)];u=[uv(i/nu,j/nv) for j in range(nv+1) for i in range(nu+1)]
    f=[(j*(nu+1)+i,j*(nu+1)+i+1,(j+1)*(nu+1)+i+1,(j+1)*(nu+1)+i) for j in range(nv) for i in range(nu)]
    return obj(n,v,[q[::-1] for q in f] if flip else f,mat,u,True,grp)
def place(objs,c,ang=0,s=1):
    m=Matrix.Translation(Vector(c))@Matrix.Rotation(math.radians(ang),4,'Z')@Matrix.Scale(s,4)
    for o in objs:o.matrix_world=m@o.matrix_world
def since(k): return list(bpy.context.scene.collection.objects)[k:]
def count(): return len(bpy.context.scene.collection.objects)
def nz(p,s=1,o=0): return noise.fractal(Vector(p)*s+Vector((o,o*1.7,o*.3)),.6,2.,4)
def applyall():
    dg=bpy.context.evaluated_depsgraph_get()
    for o in list(bpy.context.scene.collection.objects):
        if o.type!='MESH':continue
        if o.modifiers:
            me=bpy.data.meshes.new_from_object(o.evaluated_get(dg));o.modifiers.clear();o.data=me
        o.data.transform(o.matrix_world);o.matrix_world=Matrix()
        if not o['uvd']: boxuv(o)
