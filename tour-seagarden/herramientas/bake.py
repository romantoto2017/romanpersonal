import sys;sys.path.insert(0,'tools')
import bpy,os,time,numpy as np
n,R,SP=sys.argv[1],int(sys.argv[2]),int(sys.argv[3])
bpy.ops.wm.open_mainfile(filepath=os.path.abspath('rec/bake.blend'));import light;light.setup()
s=bpy.context.scene;c=s.cycles;c.samples=SP;c.diffuse_bounces=5;c.max_bounces=7;c.glossy_bounces=2;c.use_adaptive_sampling=False;c.sample_clamp_indirect=8;c.sample_clamp_direct=0
s.render.bake.margin=6;s.render.bake.margin_type='EXTEND'
j=bpy.data.objects['AT_'+n]
for k in('cristal',):   # el vidrio macizo no debe tirar sombra negra
    nt=bpy.data.materials[k].node_tree;o=[x for x in nt.nodes if x.type=='OUTPUT_MATERIAL'][0];sh=o.inputs[0].links[0].from_socket;t=nt.nodes.new('ShaderNodeBsdfTransparent');lp=nt.nodes.new('ShaderNodeLightPath');m=nt.nodes.new('ShaderNodeMixShader');nt.links.new(lp.outputs['Is Camera Ray'],m.inputs[0]);nt.links.new(t.outputs[0],m.inputs[1]);nt.links.new(sh,m.inputs[2]);nt.links.new(m.outputs[0],o.inputs[0])
im=bpy.data.images.new('L',R,R,float_buffer=True,alpha=True);im.colorspace_settings.name='Non-Color'
met={}
for sl in j.material_slots:
    nt=sl.material.node_tree;x=nt.nodes.new('ShaderNodeTexImage');x.image=im;nt.nodes.active=x
    b=nt.nodes.get('Principled BSDF')
    if b:   # la pasada difusa necesita un material difuso
        b.inputs['Metallic'].default_value=0;b.inputs['Transmission Weight'].default_value=0
        for l in list(b.inputs['Normal'].links):nt.links.remove(l)
bpy.ops.object.select_all(action='DESELECT');j.select_set(True);bpy.context.view_layer.objects.active=j;j.data.uv_layers.active=j.data.uv_layers['LM']
for l in j.data.uv_layers:l.active_render=(l.name=='UVMap')
t=time.time();bpy.ops.object.bake(type='DIFFUSE',pass_filter={'DIRECT','INDIRECT'},use_clear=True,margin=6,uv_layer='LM')
a=np.empty(R*R*4,np.float32);im.pixels.foreach_get(a);np.save(f'rec/lm_{n}_{R}.npy',a.reshape(R,R,4)[::-1].astype(np.float16));print('B',n,R,SP,round(time.time()-t,1),flush=True)
