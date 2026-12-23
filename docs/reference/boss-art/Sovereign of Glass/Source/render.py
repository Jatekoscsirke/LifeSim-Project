import bpy,sys,os
from pathlib import Path
out=Path(bpy.data.filepath).parent
sc=bpy.context.scene
print('Packed textures:',[(i.name,i.packed_file.size) for i in bpy.data.images if i.packed_file])
assert any(i.packed_file and i.packed_file.size>2000000 for i in bpy.data.images)
objs=[ob for ob in sc.objects if ob.type=='MESH']
print('Mesh objects:',len(objs),'base faces:',sum(len(ob.data.polygons) for ob in objs),'materials:',len(bpy.data.materials))
assert len(objs)>2500 and all(ob.data.uv_layers for ob in objs)
print('Cameras:',[c.name for c in sc.objects if c.type=='CAMERA'])
def take(cam,title,w,h,s):
    sc.camera=next(c for c in sc.objects if c.type=='CAMERA' and c.name.split(' ')[0]==cam)
    sc.render.resolution_x=w;sc.render.resolution_y=h;sc.cycles.samples=s
    sc.render.filepath=str(out/(title+'.png'))
    print('Rendering',title,flush=True)
    bpy.ops.render.render(write_still=True)
take('I','Coronation',3200,2320,18)
take('II','Reliquary',2048,1800,18)
take('III','Parallax',2400,1728,14)

