import bpy, math, sys
from mathutils import Vector
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
def mat(name, col, rough=0.55, spec=0.3, sss=0.0):
    m=bpy.data.materials.new(name); m.use_nodes=True
    b=m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value=(*col,1)
    b.inputs['Roughness'].default_value=rough
    b.inputs['Specular IOR Level'].default_value=spec
    if sss:
        b.inputs['Subsurface Weight'].default_value=sss
        b.inputs['Subsurface Radius'].default_value=(0.3,0.15,0.1)
        b.inputs['Subsurface Scale'].default_value=0.05
    return m
def srgb(h):
    h=h.lstrip('#'); c=[int(h[i:i+2],16)/255 for i in (0,2,4)]
    return tuple(((x+0.055)/1.055)**2.4 if x>0.04045 else x/12.92 for x in c)
def blob(loc,size,m,bev=0.3,seg=6,sub=2):
    bpy.ops.mesh.primitive_cube_add(location=loc); o=bpy.context.object
    o.scale=(size[0]/2,size[1]/2,size[2]/2); bpy.ops.object.transform_apply(scale=True)
    b=o.modifiers.new('b','BEVEL'); b.width=bev; b.segments=seg; b.limit_method='NONE'
    s=o.modifiers.new('s','SUBSURF'); s.levels=sub; s.render_levels=sub
    bpy.ops.object.shade_smooth(); o.data.materials.append(m); return o
def wheel(x,y,r,w,mt,mh):
    bpy.ops.mesh.primitive_cylinder_add(radius=r,depth=w,location=(x,y,r),rotation=(math.pi/2,0,0),vertices=48); t=bpy.context.object
    b=t.modifiers.new('b','BEVEL'); b.width=r*0.35; b.segments=6; bpy.ops.object.shade_smooth(); t.data.materials.append(mt)
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r*0.5,location=(x,y-w/2+0.02,r),segments=32,ring_count=16); h=bpy.context.object
    h.scale=(1,0.35,1); bpy.ops.object.shade_smooth(); h.data.materials.append(mh)
def sphere(loc,r,m,sc=(1,1,1)):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r,location=loc,segments=32,ring_count=16); o=bpy.context.object; o.scale=sc; bpy.ops.object.shade_smooth(); o.data.materials.append(m); return o
def scene_setup(out, w=900, h=520):
    sc=bpy.context.scene; sc.render.engine='CYCLES'; sc.cycles.samples=96; sc.cycles.use_denoising=True
    sc.cycles.device='CPU'; sc.render.film_transparent=True; sc.render.resolution_x=w; sc.render.resolution_y=h
    sc.view_settings.view_transform='Standard'
    wd=bpy.data.worlds.new('w'); sc.world=wd; wd.use_nodes=True; wd.node_tree.nodes['Background'].inputs[0].default_value=(1,1,1,1); wd.node_tree.nodes['Background'].inputs[1].default_value=0.55
    bpy.ops.object.light_add(type='AREA',location=(-2,-5,6)); L=bpy.context.object; L.data.energy=900; L.data.size=6; L.rotation_euler=(math.radians(40),0,math.radians(-20))
    bpy.ops.object.light_add(type='AREA',location=(4,-3,2)); L=bpy.context.object; L.data.energy=250; L.data.size=4; L.rotation_euler=(math.radians(70),0,math.radians(50))
    # shadow catcher
    bpy.ops.mesh.primitive_plane_add(size=30); p=bpy.context.object; p.is_shadow_catcher=True
    bpy.ops.object.camera_add(location=(3.6,-9.2,3.4)); c=bpy.context.object; sc.camera=c
    c.data.lens=55
    d=Vector((0.2,0,0.85))-c.location; c.rotation_euler=d.to_track_quat('-Z','Y').to_euler()
    sc.render.filepath=out; bpy.ops.render.render(write_still=True)
G=srgb('#3a3d44'); HUB=srgb('#f4f1ea'); GLASS=None
def common():
    return mat('tire',srgb('#2c2f36'),0.7), mat('hub',srgb('#f1efe8'),0.4), mat('glass',srgb('#2f4a63'),0.15,0.6), mat('lamp',srgb('#fff6c8'),0.3), mat('tail',srgb('#ff6b6b'),0.4), mat('white',srgb('#fbfaf6'),0.5)
def panes(xs, y0, z, w, h, depth, mg):
    for x in xs: blob((x,y0,z),(w,depth,h),mg,min(w,h)*0.35)
def sedan(col):
    mt,mh,mg,ml,mtl,mw=common(); mb=mat('body',srgb(col),0.45,0.4,0.05)
    blob((0,0,0.78),(3.6,1.7,0.85),mb,0.38)
    blob((-0.15,0,1.45),(2.0,1.5,0.8),mb,0.36)
    panes((-0.62,0.3),-0.08,1.5,0.8,0.5,1.42,mg)
    blob((0.62,0,1.5),(0.5,1.25,0.48),mg,0.18)   # windshield
    wheel(-1.15,-0.62,0.42,0.42,mt,mh); wheel(1.2,-0.62,0.42,0.42,mt,mh)
    sphere((1.78,-0.55,0.9),0.14,ml,(0.6,1,0.8)); sphere((-1.78,-0.55,0.9),0.12,mtl,(0.6,1,0.8))
def suv(col):
    mt,mh,mg,ml,mtl,mw=common(); mb=mat('body',srgb(col),0.45,0.4,0.05)
    blob((0,0,0.95),(3.6,1.75,1.0),mb,0.4)
    blob((-0.25,0,1.75),(2.5,1.6,0.85),mb,0.36)
    panes((-0.9,0.1),-0.08,1.8,0.85,0.52,1.52,mg)
    blob((0.86,0,1.8),(0.45,1.3,0.5),mg,0.17)
    blob((-0.25,0,2.27),(2.0,1.3,0.12),mat('rack',srgb('#3a3d44'),0.5),0.05)
    wheel(-1.15,-0.64,0.5,0.46,mt,mh); wheel(1.2,-0.64,0.5,0.46,mt,mh)
    sphere((1.78,-0.55,1.05),0.15,ml,(0.6,1,0.8)); sphere((-1.78,-0.55,1.05),0.13,mtl,(0.6,1,0.8))
def van(col):
    mt,mh,mg,ml,mtl,mw=common(); mb=mat('body',srgb(col),0.45,0.4,0.05)
    blob((0,0,1.2),(3.7,1.8,1.75),mb,0.5)
    panes((-0.95,0.05,1.0),-0.08,1.6,0.85,0.6,1.72,mg)
    blob((1.62,0,1.6),(0.5,1.45,0.6),mg,0.2)
    wheel(-1.2,-0.66,0.44,0.44,mt,mh); wheel(1.2,-0.66,0.44,0.44,mt,mh)
    sphere((1.84,-0.55,0.95),0.15,ml,(0.6,1,0.8)); sphere((-1.84,-0.55,0.95),0.13,mtl,(0.6,1,0.8))
def cart(col):
    mt,mh,mg,ml,mtl,mw=common(); mb=mat('body',srgb(col),0.45,0.4,0.05); mr=mat('roof',srgb('#fbfaf6'),0.5)
    blob((0,0,0.72),(3.0,1.5,0.6),mb,0.28)
    blob((-0.35,0,1.2),(0.55,1.35,0.75),mr,0.25)
    blob((0.15,0,1.08),(0.95,1.3,0.3),mr,0.14)
    blob((1.0,0,1.05),(0.85,1.4,0.55),mb,0.26)
    for x in (-0.75,1.05):
        for y in (-0.58,0.58):
            bpy.ops.mesh.primitive_cylinder_add(radius=0.07,depth=1.35,location=(x,y,1.8)); o=bpy.context.object; bpy.ops.object.shade_smooth(); o.data.materials.append(mr)
    blob((0.15,0,2.5),(2.6,1.6,0.3),mb,0.15)
    blob((-1.2,0,1.4),(0.5,0.5,1.15),mat('bag',srgb('#2f6fd1'),0.5),0.22)
    for i,dx in enumerate((-0.12,0.02,0.15)):
        sphere((-1.2+dx,-0.05+0.06*i,2.02+0.05*i),0.09,mat('club%d'%i,srgb('#c9ced6'),0.3),(1.4,1,0.7))
    wheel(-0.95,-0.55,0.38,0.36,mt,mh); wheel(1.0,-0.55,0.38,0.36,mt,mh)
    sphere((1.42,-0.45,1.05),0.12,ml,(0.6,1,0.8))
def bus(col):
    mt,mh,mg,ml,mtl,mw=common(); mb=mat('body',srgb(col),0.45,0.4,0.05)
    blob((0,0,1.3),(4.4,1.9,1.95),mb,0.55)
    panes((-1.45,-0.6,0.25,1.1),-0.09,1.75,0.75,0.6,1.82,mg)
    blob((2.0,0,1.7),(0.5,1.5,0.75),mg,0.22)
    blob((0,0,0.98),(4.0,1.93,0.16),mat('stripe',srgb('#ffffff'),0.5),0.07)
    wheel(-1.45,-0.7,0.46,0.46,mt,mh); wheel(1.45,-0.7,0.46,0.46,mt,mh)
    sphere((2.18,-0.6,1.0),0.16,ml,(0.6,1,0.8)); sphere((-2.18,-0.6,1.0),0.14,mtl,(0.6,1,0.8))
kind,col,out=sys.argv[sys.argv.index('--')+1:]
reset(); {'suv':suv,'sedan':sedan,'van':van,'cart':cart,'bus':bus}[kind](col); scene_setup(out)
