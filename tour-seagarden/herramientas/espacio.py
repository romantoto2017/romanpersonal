# espacio.py <nombre> <salida> <resolucion> <muestras>: modela, hornea la luz y exporta
import sys;sys.path[:0]=['tools','tools/esp']
import time,json,base64,gzip;T0=time.time();N,OUT,R,SP=sys.argv[1],sys.argv[2],int(sys.argv[3]),int(sys.argv[4])
from base import *;import base
NOM=N;exec(open(f'tools/esp/{N}.py').read());N=NOM;R=int(sys.argv[3]);T0=time.time();bpy.context.view_layer.update();applyall()
from mathutils.bvhtree import BVHTree
sc=bpy.context.scene;OB=[o for o in bpy.data.objects if o.type=='MESH'];AF=('vidrio','fuera','espejo','agua')
rng_=random.Random(2)
# ---- puntos desde donde se puede mirar
def cam():
    P=[]
    for (a,b,c,d) in E['libre']:
        for _ in range(max(6,int(26*(b-a)*(d-c)/sum((q[1]-q[0])*(q[3]-q[2]) for q in E['libre'])))):
            x,y=rng_.uniform(a+.15,b-.15),rng_.uniform(c+.15,d-.15);P.append(Vector((x,y,max([0]+[q[4] for q in E['alt'] if q[0]<=x<=q[1] and q[2]<=y<=q[3]])+rng_.uniform(1.1,1.75))))
    return P+[Vector(p) for p in E.get('camx',[])]
vs=[];fs=[]
for o in OB:
    if o['grp'] in AF:continue
    b=len(vs);vs+=[v.co[:] for v in o.data.vertices];fs+=[[b+i for i in p.vertices] for p in o.data.polygons]
bv=BVHTree.FromPolygons(vs,fs);CA=cam();tot=mue=0
for o in OB:
    if o['grp'] in AF:continue
    bm=bmesh.new();bm.from_mesh(o.data);kill=[]
    for f in bm.faces:
        n=f.normal;c=f.calc_center_median();ar=f.calc_area();P=[c]
        if ar>.003:q=[v.co for v in f.verts];P+=[c.lerp(x,.93) for x in q]+[c.lerp((q[i]+q[i-1])/2,.92) for i in range(len(q))]
        if ar>.4:P+=[c.lerp(x,t) for x in q for t in(.3,.6)]
        ok=False
        for p in P:
            p=p+n*.003
            for e in CA:
                d=e-p
                if d.dot(n)<=0:continue
                L=d.length
                if bv.ray_cast(p,d/L,L)[0] is None:ok=True;break
            if ok:break
        if not ok:kill.append(f)
    tot+=len(bm.faces);mue+=len(kill)
    if len(kill)==len(bm.faces):o['grp']='nada'
    elif kill:bmesh.ops.delete(bm,geom=kill,context='FACES');bm.to_mesh(o.data)
    bm.free()
print(N,'caras',tot,'ocultas',mue,round(time.time()-T0,1),flush=True)
for o in list(OB):
    if o['grp']=='nada':bpy.data.objects.remove(o)
OB=[o for o in bpy.data.objects if o.type=='MESH'];V=bpy.context.view_layer
for o in OB:o.data.uv_layers.new(name='LM');a=o.data.attributes.new('reg','INT','FACE');a.data.foreach_set('value',[int(o.get('reg',0))]*len(o.data.polygons))
J=[o for o in OB if o['grp'] not in AF]
bpy.ops.object.select_all(action='DESELECT')
OWN=[o for o in J if o.name.split('.')[0] in base.OWN];RE=[o for o in J if o not in OWN]
for o in RE:o.select_set(True);o.data.uv_layers.active=o.data.uv_layers['LM']
V.objects.active=RE[0];bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.uv.smart_project(angle_limit=math.radians(60),island_margin=0,area_weight=.3,scale_to_bounds=False);bpy.ops.object.mode_set(mode='OBJECT')
for o in OWN:
    a=np.empty(len(o.data.loops)*2,np.float32);o.data.uv_layers['UVMap'].data.foreach_get('uv',a);a=a.reshape(-1,2);a-=a.min(0);o.data.uv_layers['LM'].data.foreach_set('uv',a.ravel())
for o in J:o.select_set(True);o.data.uv_layers.active=o.data.uv_layers['LM']
V.objects.active=J[0];bpy.ops.object.join();j=V.objects.active;j.name='AT_a';j['grp']='a';j.data.uv_layers.active=j.data.uv_layers['LM']
bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.uv.select_all(action='SELECT');bpy.ops.uv.average_islands_scale();bpy.ops.uv.pack_islands(rotate=True,rotate_method='AXIS_ALIGNED',margin_method='FRACTION',margin=.0012*2048/R if R>=2048 else .002,shape_method='AABB');bpy.ops.object.mode_set(mode='OBJECT')
me=j.data;me.calc_loop_triangles();nt=len(me.loop_triangles);L=np.empty(nt*3,np.int32);me.loop_triangles.foreach_get('loops',L);u=np.empty(len(me.loops)*2,np.float32);me.uv_layers['LM'].data.foreach_get('uv',u);u=u.reshape(-1,2);w=np.empty(nt,np.float32);me.loop_triangles.foreach_get('area',w)
t=u[L].reshape(-1,3,2);p,q=t[:,1]-t[:,0],t[:,2]-t[:,0];ar=abs(p[:,0]*q[:,1]-p[:,1]*q[:,0]).sum()/2;print(N,'tri',nt,'m2',round(float(w.sum())),'px/m',round(R*math.sqrt(ar/w.sum())),round(time.time()-T0,1),flush=True)
# ---- mascara de texeles reales
def mascara():
    T=t.astype(np.float64)*[R,-R]+[0,R]-.5;lo=np.floor(T.min(1)).astype(int);sz=(np.ceil(T.max(1))-lo).max(1).astype(int)+1;m=np.zeros((R,R),bool);k=2
    while k<=2*R:
        I=np.where((sz<=k)&(sz>k//2) if k>2 else sz<=2)[0];paso=max(1,int(4e6/(k*k)))
        for q in range(0,len(I),paso):
            i=I[q:q+paso];tt=T[i];gy,gx=np.mgrid[0:k,0:k];P=lo[i][:,None,None,:]+np.stack([gx,gy],-1)[None];d=[]
            for a,b in((0,1),(1,2),(2,0)):
                e=(tt[:,b]-tt[:,a])[:,None,None];ww=P-tt[:,a][:,None,None];d.append(e[...,0]*ww[...,1]-e[...,1]*ww[...,0])
            d=np.stack(d);ok=(d>=-1e-6).all(0)|(d<=1e-6).all(0);p=P[ok];p=p[(p>=0).all(1)&(p<R).all(1)];m[p[:,1],p[:,0]]=True
        k*=2
    return m
# ---- luz
s=sc;s.render.engine='CYCLES';c=s.cycles;c.device='CPU';c.samples=SP;c.diffuse_bounces=5;c.max_bounces=7;c.glossy_bounces=2;c.transparent_max_bounces=16;c.use_adaptive_sampling=False;c.sample_clamp_indirect=8;c.caustics_reflective=c.caustics_refractive=False
W=bpy.data.worlds.new('w');s.world=W;W.use_nodes=True;bg=[n for n in W.node_tree.nodes if n.type=='BACKGROUND'][0];ci=E['cielo'] or (0,0,0);bg.inputs[0].default_value=(*ci[:3],1);bg.inputs[1].default_value=ci[3] if len(ci)>3 else 0
def lam(d):
    l=bpy.data.lights.new('l',{'spot':'SPOT','area':'AREA','sol':'SUN','punto':'POINT'}[d['t']]);l.energy=d['w']*(E['dia'] if d['t']=='area' and d['c'][2]==1 else 1);l.color=d['c']
    if d['t']=='spot':l.spot_size=math.radians(d['a']);l.spot_blend=.8;l.shadow_soft_size=d.get('r',.03)
    if d['t']=='punto':l.shadow_soft_size=d.get('r',.05)
    if d['t']=='area':l.shape='RECTANGLE';l.size,l.size_y=d['s']
    if d['t']=='sol':l.angle=math.radians(.6)
    o=bpy.data.objects.new('l',l);o.location=d.get('p',(0,0,0));o['grp']='luz'
    if 'd' in d:
        z=-Vector(d['d']).normalized();x=Vector((0,0,1)).cross(z);x=x.normalized() if x.length>1e-3 else Vector((1,0,0));o.matrix_world=Matrix.Translation(o.location)@Matrix((x,z.cross(x),z)).transposed().to_4x4()
    s.collection.objects.link(o)
for d in E['luces']:lam(d)
for o in OB if 0 else [o for o in bpy.data.objects if o.type=='MESH' and o['grp'] in AF]:o.hide_render=True
im=bpy.data.images.new('L',R,R,float_buffer=True,alpha=True);im.colorspace_settings.name='Non-Color'
for sl in j.material_slots:
    ntr=sl.material.node_tree;x=ntr.nodes.new('ShaderNodeTexImage');x.name='HORNO';x.image=im;ntr.nodes.active=x;b=ntr.nodes['Principled BSDF'];b['m']=b.inputs['Metallic'].default_value;b.inputs['Metallic'].default_value=0;tr=b.inputs['Transmission Weight'].default_value
    if tr:b.inputs['Transmission Weight'].default_value=0;b.inputs['Alpha'].default_value=.15
    b['nl']=[l.from_socket.node.name for l in b.inputs['Normal'].links]
    for l in list(b.inputs['Normal'].links):ntr.links.remove(l)
bpy.ops.object.select_all(action='DESELECT');j.select_set(True);V.objects.active=j;me.uv_layers.active=me.uv_layers['LM']
for l in me.uv_layers:l.active_render=(l.name=='UVMap')
if os.environ.get('LIMPIA'):a=np.load(f'rec/cruda/{N}_{R}.npz')['a'].astype(np.float32)
else:
    bpy.ops.object.bake(type='DIFFUSE',pass_filter={'DIRECT','INDIRECT'},use_clear=True,margin=6,uv_layer='LM');a=np.empty(R*R*4,np.float32);im.pixels.foreach_get(a);a=a.reshape(R,R,4)[::-1][...,:3].copy();print(N,'horneado',round(time.time()-T0,1),flush=True)
import cv2;from luz import limpiar
m=mascara();np.savez(f'rec/cruda/{N}_{R}.npz',a=a.astype(np.float16),m=m);a=limpiar(a,m,0)*np.array(E.get('tinte',(1,1,1)),np.float32);D=f'{OUT}/{N}';os.makedirs(D,exist_ok=True);lu=a[m].mean(-1);esc=float(min(np.percentile(a[m].max(-1),99.7),np.percentile(lu,60)*14));med=float(np.exp(np.log(lu+1e-3).mean()));x=np.clip(a/esc,0,1);y=np.where(x<=.0031308,12.92*x,1.055*x**(1/2.4)-.055)*255+np.random.default_rng(1).uniform(-.5,.5,x.shape)
cv2.imwrite(D+'/luz_a.webp',np.clip(y+.5,0,255).astype(np.uint8)[...,::-1],[cv2.IMWRITE_WEBP_QUALITY,96])
G=E['ev']*.24/med;print(N,'media',round(med,3),'escala',round(esc,2),'ganancia',round(G,2))
# ---- malla
srgb=lambda c:[round(float(12.92*x if x<=.0031308 else 1.055*x**(1/2.4)-.055),4) for x in c[:3]]
mats={};parts=[];buf=bytearray();TX=set()
def mat(m):
    if m.name in mats:return
    b=m.node_tree.nodes['Principled BSDF'];I=b.inputs;d=dict(c=srgb(I['Base Color'].default_value),r=round(I['Roughness'].default_value,3),m=round(float(b.get('m',I['Metallic'].default_value)),3),e=round(I['Emission Strength'].default_value,2),s=round(I['Specular IOR Level'].default_value,2))
    if I['Base Color'].links:d['map']=os.path.basename(I['Base Color'].links[0].from_node.image.filepath);TX.add(d['map'])
    k=[n for n in m.node_tree.nodes if n.type=='NORMAL_MAP']
    if k:f=os.path.basename(k[0].inputs[1].links[0].from_node.image.filepath);TX.add(f);d['ns']=round(k[0].inputs[0].default_value,2);d['nrm']=f.replace('.png','.webp')
    mats[m.name]=d
nv=0
for o in [o for o in bpy.data.objects if o.type=='MESH']:
    g=o['grp'];me=o.data;me.calc_loop_triangles();n=len(me.loop_triangles);L=np.empty(n*3,np.int32);me.loop_triangles.foreach_get('loops',L);mi=np.empty(n,np.int32);me.loop_triangles.foreach_get('material_index',mi);pi=np.empty(n,np.int32);me.loop_triangles.foreach_get('polygon_index',pi)
    rg=np.empty(len(me.polygons),np.int32);me.attributes['reg'].data.foreach_get('value',rg);rg=rg[pi];vi=np.empty(len(me.loops),np.int32);me.loops.foreach_get('vertex_index',vi);P=np.empty(len(me.vertices)*3,np.float32);me.vertices.foreach_get('co',P);P=P.reshape(-1,3)[vi];Nn=np.empty(len(me.loops)*3,np.float32);me.corner_normals.foreach_get('vector',Nn);Nn=Nn.reshape(-1,3)
    def uv(k):a=np.empty(len(me.loops)*2,np.float32);me.uv_layers[k].data.foreach_get('uv',a);return a.reshape(-1,2)
    U=uv('UVMap');Mm=uv('LM');L=L.reshape(-1,3)
    for mk in np.unique(mi):
        for r in np.unique(rg):
            q=L[(mi==mk)&(rg==r)].ravel()
            if not len(q):continue
            ma=me.materials[mk];mat(ma);p,nn,u,l=P[q],Nn[q],U[q],Mm[q];u=u-np.floor(u.min(0));PASO=2**-E.get('paso',11) if g!='fuera' else 2**-7;lo=np.floor(p.min(0)/PASO)*PASO;esc_=PASO*65535;assert (p.max(0)-lo).max()<=esc_,ma.name
            rec=np.zeros(len(q),dtype=[('p','<u2',4),('n','i1',4),('l','<u2',2),('u','<f4',2)]);rec['p'][:,:3]=np.round((p-lo)/esc_*65535);rec['n'][:,:3]=np.round(nn*127);rec['l']=np.round(np.clip(l,0,1)*65535);rec['u']=np.round(u,3)
            z,inv=np.unique(rec,return_inverse=True);o32=len(z)>65535;ix=inv.ravel().astype('<u4' if o32 else '<u2')
            while len(buf)%4:buf.append(0)
            v0=len(buf);buf+=z.tobytes();i0=len(buf);buf+=ix.tobytes();parts.append(dict(at='a' if o.name=='AT_a' else '',g=g,mat=ma.name,reg=int(r),v=[v0,len(z)],i=[i0,len(ix),int(o32)],lo=[float(x) for x in lo],s=esc_));nv+=len(z)
json.dump([base64.b64encode(gzip.compress(bytes(buf),9)).decode()],open(D+'/geometria.json','w'))
json.dump(dict(parts=parts,mats=mats,luz=dict(a=esc*G),env=E['env'],lw=E['lw'],fondo=E['fondo'],libre=E['libre'],tapado=E['tapado'],alt=E['alt'],lugares=E['lugares'],paseo=E['paseo'],emi=E.get('emi',1),R=E.get('R',.2)),open(D+'/casa.json','w'),separators=(',',':'))
os.makedirs(OUT+'/tex',exist_ok=True)
for f in TX:
    if f.endswith('.webp'):open(f'{OUT}/tex/'+f,'wb').write(open('tex/'+f,'rb').read());continue
    i=cv2.imread('tex/'+f)
    if f.endswith('.png'):cv2.imwrite(f'{OUT}/tex/'+f.replace('.png','.webp'),i if i.shape[0]<=1024 else cv2.resize(i,(1024,1024),interpolation=cv2.INTER_AREA),[64,88])
    else:cv2.imwrite(f'{OUT}/tex/'+f,i,[1,86])
print(N,'LISTO partes',len(parts),'vert',nv,'KB',os.path.getsize(D+'/geometria.json')//1024,os.path.getsize(D+'/luz_a.webp')//1024,round(time.time()-T0,1))
