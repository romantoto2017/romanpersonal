# malla compacta propia: un bloque por (atlas, material, region)
import bpy,base64,os,json,numpy as np,gzip,sys
bpy.ops.wm.open_mainfile(filepath=os.path.abspath('rec/bake.blend'));OUT=sys.argv[1];os.makedirs(OUT,exist_ok=True)
parts=[];buf=bytearray();mats={}
def srgb(c):return [round(float(12.92*x if x<=.0031308 else 1.055*x**(1/2.4)-.055),4) for x in c[:3]]
def mat(m):
    if m.name in mats:return
    b=m.node_tree.nodes['Principled BSDF'];I=b.inputs;d=dict(c=srgb(I['Base Color'].default_value),r=round(I['Roughness'].default_value,3),m=round(I['Metallic'].default_value,3),e=round(I['Emission Strength'].default_value,2),s=round(I['Specular IOR Level'].default_value,2))
    if I['Base Color'].links:d['map']=os.path.basename(I['Base Color'].links[0].from_node.image.filepath)
    if I['Normal'].links:
        k=I['Normal'].links[0].from_node;d['ns']=round(k.inputs[0].default_value,2);d['nrm']=os.path.basename(k.inputs[1].links[0].from_node.image.filepath).replace('.png','.webp')
    mats[m.name]=d
nv=nt=0
for o in bpy.data.objects:
    g=o['grp']
    if o.type!='MESH' or not(o.name.startswith('AT_') or g in('vidrio','espejo','fuera')):continue
    me=o.data;me.calc_loop_triangles();n=len(me.loop_triangles);L=np.empty(n*3,np.int32);me.loop_triangles.foreach_get('loops',L);mi=np.empty(n,np.int32);me.loop_triangles.foreach_get('material_index',mi);pi=np.empty(n,np.int32);me.loop_triangles.foreach_get('polygon_index',pi)
    rg=np.empty(len(me.polygons),np.int32);me.attributes['reg'].data.foreach_get('value',rg);rg=rg[pi]
    vi=np.empty(len(me.loops),np.int32);me.loops.foreach_get('vertex_index',vi);P=np.empty(len(me.vertices)*3,np.float32);me.vertices.foreach_get('co',P);P=P.reshape(-1,3)[vi]
    N=np.empty(len(me.loops)*3,np.float32);me.corner_normals.foreach_get('vector',N);N=N.reshape(-1,3)
    def uv(k):a=np.empty(len(me.loops)*2,np.float32);me.uv_layers[k].data.foreach_get('uv',a);return a.reshape(-1,2)
    U=uv('UVMap');M=uv('LM');L=L.reshape(-1,3)
    for m in np.unique(mi):
        for r in np.unique(rg):
            s=L[(mi==m)&(rg==r)].ravel()
            if not len(s):continue
            ma=me.materials[m];mat(ma);p,nn,u,l=P[s],N[s],U[s],M[s]
            u=u-np.floor(u.min(0));PASO=2**-13*(1 if g!='fuera' else 256);lo=np.floor(p.min(0)/PASO)*PASO;sc=PASO*65535;assert (p.max(0)-lo).max()<=sc  # misma grilla para todas: sin rendijas entre piezas
            rec=np.zeros(len(s),dtype=[('p','<u2',4),('n','i1',4),('l','<u2',2),('u','<f4',2)]);rec['p'][:,:3]=np.round((p-lo)/sc*65535);rec['n'][:,:3]=np.round(nn*127);rec['l']=np.round(np.clip(l,0,1)*65535);rec['u']=np.round(u,4)
            q,inv=np.unique(rec,return_inverse=True);o32=len(q)>65535;ix=inv.ravel().astype('<u4' if o32 else '<u2')
            while len(buf)%4:buf.append(0)
            v0=len(buf);buf+=q.tobytes();i0=len(buf);buf+=ix.tobytes()
            parts.append(dict(at=o.name[3:] if o.name.startswith('AT_') else '',g=g,mat=ma.name,reg=int(r),v=[v0,len(q)],i=[i0,len(ix),int(o32)],lo=[float(x) for x in lo],s=sc));nv+=len(q);nt+=len(ix)//3
json.dump([base64.b64encode(gzip.compress(bytes(buf),9)).decode()],open(OUT+'/geometria.json','w'));json.dump(dict(parts=parts,mats=mats),open(OUT+'/casa.json','w'),separators=(',',':'))
print('partes',len(parts),'mats',len(mats),'vert',nv,'tri',nt,'bin',len(buf)//1024,'gz',os.path.getsize(OUT+'/geometria.json')//1024)
