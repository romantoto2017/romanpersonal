import bpy,math,os
from mathutils import Vector
SKY=26.0;PV=2.6
def node(m): return m.node_tree
def setup(cam_out=PV):
    # exterior: emisor (brillante para iluminar, normal para la camara)
    for n in('pano','fachada'):
        nt=node(bpy.data.materials[n]);img=[x for x in nt.nodes if x.type=='TEX_IMAGE'][0].image;nt.nodes.clear()
        t=nt.nodes.new('ShaderNodeTexImage');t.image=img;e=nt.nodes.new('ShaderNodeEmission');o=nt.nodes.new('ShaderNodeOutputMaterial');lp=nt.nodes.new('ShaderNodeLightPath');mx=nt.nodes.new('ShaderNodeMix');mx.data_type='FLOAT'
        mm=nt.nodes.new('ShaderNodeMath');mm.operation='LESS_THAN';mm.inputs[1].default_value=.5;nt.links.new(lp.outputs['Diffuse Depth'],mm.inputs[0])
        mx.inputs[2].default_value=SKY*(1 if n=='pano' else .55);mx.inputs[3].default_value=cam_out*(1 if n=='pano' else .8);nt.links.new(mm.outputs[0],mx.inputs[0]);nt.links.new(mx.outputs[0],e.inputs[1]);nt.links.new(t.outputs[0],e.inputs[0]);nt.links.new(e.outputs[0],o.inputs[0])
    nt=node(bpy.data.materials['vidrio']);nt.nodes.clear();a=nt.nodes.new('ShaderNodeBsdfTransparent');g=nt.nodes.new('ShaderNodeBsdfGlossy');g.inputs['Roughness'].default_value=0;f=nt.nodes.new('ShaderNodeFresnel');f.inputs[0].default_value=1.5;x=nt.nodes.new('ShaderNodeMixShader');o=nt.nodes.new('ShaderNodeOutputMaterial')
    lp=nt.nodes.new('ShaderNodeLightPath');k=nt.nodes.new('ShaderNodeMath');k.operation='MULTIPLY';nt.links.new(f.outputs[0],k.inputs[0]);nt.links.new(lp.outputs['Is Camera Ray'],k.inputs[1]);nt.links.new(k.outputs[0],x.inputs[0]);nt.links.new(a.outputs[0],x.inputs[1]);nt.links.new(g.outputs[0],x.inputs[2]);nt.links.new(x.outputs[0],o.inputs[0])
    def spot(p,d,w,col,ang=70,r=.02):
        l=bpy.data.lights.new('l','SPOT');l.energy=w;l.color=col;l.spot_size=math.radians(ang);l.spot_blend=.7;l.shadow_soft_size=r;o=bpy.data.objects.new('l',l);o.location=p;o.rotation_euler=Vector(d).to_track_quat('-Z','Y').to_euler();o['grp']='luz';bpy.context.scene.collection.objects.link(o)
    warm=(1,.80,.58)
    for x,tx,ty in((1.66,.02,.05),(1.93,-.2,-.35),(2.1,.5,-.15),(2.36,.05,.05)):
        d=Vector((tx,ty,-1)).normalized();p=Vector((x,-2.962,2.352))+d*.12;spot(p,d,20,warm,85)
    spot((-1.05,-6.1,2.40),(0,0,-1),48,(1,.90,.78),150,.03);spot((-1.0,-7.05,2.40),(0,0,-1),30,(1,.90,.78),150,.03)
    def area(p,r,w,col):
        l=bpy.data.lights.new('a','AREA');l.shape='DISK';l.size=2*r;l.energy=w;l.color=col;o=bpy.data.objects.new('a',l);o.location=p;o['grp']='luz';o.visible_camera=False;bpy.context.scene.collection.objects.link(o)
    area((2.25,-.78,2.35),.15,9,warm);area((.40,-5.95,2.338),.045,7,warm)
    w=bpy.data.worlds.new('w');bpy.context.scene.world=w
    s=bpy.context.scene;s.render.engine='CYCLES';c=s.cycles;c.device='CPU';c.max_bounces=8;c.diffuse_bounces=5;c.glossy_bounces=4;c.transmission_bounces=8;c.transparent_max_bounces=12;c.caustics_reflective=False;c.caustics_refractive=False;c.sample_clamp_indirect=6;c.use_adaptive_sampling=True;c.denoiser='OPENIMAGEDENOISE';c.use_denoising=True
    s.view_settings.view_transform='AgX';s.view_settings.look='AgX - Medium High Contrast' if 0 else 'None';s.view_settings.exposure=.75
