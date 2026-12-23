group('11   |   Gallery   •   toggle for isolated model',(840,1012,0),None)
floor=finish('Alabaster • floor','F3D9C9',.06,.58,0,.59,.05)
sky=finish('Alabaster • gallery','E9D1C0',0,.86,0,.56,0)
def deck():
    # gently inclined stage, with a curved horizon
    pts=[(1280,3000),(1014,0),(967,-660),(947,-870),(917,-1020),(855,-1110),(735,-1140),(-2000,-1145)]
    rows=[[(x,y,d) for x in [-2600,4200]] for y,d in pts]
    v=sum(rows,[]);f=[(i,i+1,i+3,i+2) for i in range(0,len(v)-2,2)]
    mesh('Cyclorama',v,f,[floor,sky],0,True,[0,0,0,0,0,0,0])
deck()
exec((out/'gallery.py').read_text(encoding='utf-8-sig'))
worldmat=bpy.data.worlds.new('Gilt studio');sc.world=worldmat;worldmat.use_nodes=True
bg=worldmat.node_tree.nodes.get('Background')
bg.inputs[0].default_value=(.51,.44,.54,1);bg.inputs[1].default_value=.32
def light(name,pt,target,color,watts,size,height=0):
    data=bpy.data.lights.new(name,'AREA');data.energy=watts;data.color=rgba(color)[:3];data.shape='DISK';data.size=size
    if height:data.shape='RECTANGLE';data.size_y=height
    ob=bpy.data.objects.new(name,data);col.objects.link(ob);ob.location=pt
    ob.rotation_euler=(V(target)-V(pt)).to_track_quat('-Z','Y').to_euler()
light('Daybreak',(-5,-6,13),(0,0,6),'FFF2DE',660,4)
light('Silver strip',(6,-4,8),(0,0,6),'E5EDFF',485,1.45,7)
light('Amber rim',(1,3.8,11),(0,0,6),'FFD69D',900,3)
light('Violet edge',(-7,1.6,6),(-1,0,5),'D0B9FF',455,3.5)
light('Bounce',(-.4,-5,2.4),(0,0,4),'FFCCAE',95,4,1.2)
light('Silk',(0,5,7),(0,11,6),'FFF1DF',730,9)
group('12   |   Portrait cameras',(840,1012,0),None)
def camera(name,x,y,width,angle=0,elev=0):
    cam=bpy.data.cameras.new(name);cam.clip_start=26.5 if angle>2 else .1;cam.type='ORTHO';cam.ortho_scale=width
    ob=bpy.data.objects.new(name,cam);col.objects.link(ob)
    vec=V((sin(angle)*cos(elev),-cos(angle)*cos(elev),sin(elev)))
    ob.location=world((x,y,0))+vec*32
    ob.rotation_euler=(-vec).to_track_quat('-Z','Y').to_euler()
    return ob
hero=camera('I   /   Coronation',778,464,16.9)
close=camera('II   /   Reliquary',832,227,5.25,-.15,.048)
angle=camera('III   /   Parallax',850,458,16.9,.61,.062)
back=camera('IV   /   Reverse',840,468,17,2.86,.013)
sc.camera=hero
sc.render.engine='CYCLES';sc.cycles.samples=24;sc.cycles.use_denoising=True
sc.cycles.max_bounces=6;sc.cycles.transmission_bounces=4;sc.cycles.diffuse_bounces=2;sc.cycles.sample_clamp_indirect=4
sc.render.resolution_percentage=100
sc.render.image_settings.file_format='PNG';sc.render.image_settings.color_mode='RGB'
sc.view_settings.view_transform='AgX';sc.view_settings.look='AgX - Very High Contrast'
def dims(w,h):sc.render.resolution_x=w;sc.render.resolution_y=h
dims(3200,2320)
for scr in bpy.data.screens:
    for area in scr.areas:
        if area.type=='VIEW_3D':
            sp=area.spaces.active;sp.overlay.show_overlays=False;sp.shading.color_type='MATERIAL'
            sp.shading.light='STUDIO';sp.shading.show_cavity=True;sp.shading.cavity_type='WORLD'
            sp.region_3d.view_distance=14;sp.region_3d.view_location=(0,0,5);sp.region_3d.view_perspective='CAMERA';sp.region_3d.view_camera_zoom=12
print('Built',len(bpy.data.objects),'parts',sum(len(m.polygons) for m in bpy.data.meshes),'faces',flush=True)
if 'save' in args:
    exec((out/'swatches.py').read_text(encoding='utf-8-sig'))
    sc.render.filepath='//Coronation.png';bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(out/'Sovereign of Glass.blend'),compress=True)
if 'gpu' in args:
    pref=bpy.context.preferences.addons['cycles'].preferences;pref.compute_device_type='HIP'
    for dev in pref.get_devices_for_type('HIP'): dev.use=('6600' in dev.name)
    sc.cycles.device='GPU'
def render(cam,n,w,h,s):
    sc.camera=cam;dims(w,h);sc.cycles.samples=s
    sc.render.filepath=str(out/(n+'.png'));bpy.ops.render.render(write_still=True)
if 'test' in args:render(hero,'test',1300,936,3)
if 'detail' in args:render(close,'detail',1040,920,4)
if 'side' in args:render(angle,'side',1200,864,3)
if 'rear' in args:render(back,'rear',1080,778,3)
if 'hero' in args:render(hero,'Coronation',3200,2320,20)
if 'portrait' in args:render(close,'Reliquary',2048,1800,18)
if 'angle' in args:render(angle,'Parallax',2400,1728,14)







