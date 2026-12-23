# Fast solid-mode preview of the enamelling via corner colours
import numpy as np
samples=np.empty(1536*1024*4,dtype=np.float32);img.pixels.foreach_get(samples)
samples=samples.reshape((-1,4))
for ob in list(sc.objects):
    if ob.type!='MESH':continue
    data=ob.data
    if not data.materials:continue
    colors=[];fac=[]
    for mat in data.materials:
        colors.append(list(mat.diffuse_color))
        mix=next((x for x in mat.node_tree.nodes if x.type=='MIX_RGB'),None)
        fac.append(mix.inputs[0].default_value if mix else 0)
    if not data.uv_layers:continue
    indices=np.repeat([p.material_index for p in data.polygons],[p.loop_total for p in data.polygons])
    uv=np.empty(len(data.loops)*2,dtype=np.float32);data.uv_layers.active.data.foreach_get('uv',uv)
    ix,iy=(uv.reshape((-1,2))*[1536,1024]).astype(int).T
    pixels=samples[np.clip(iy,0,1023)*1536+np.clip(ix,0,1535)]
    f=np.array(fac)[indices,None]
    c=np.array(colors)[indices]*(1-f)+pixels*f
    attr=data.color_attributes.new(name='Glaze preview',type='BYTE_COLOR',domain='CORNER')
    attr.data.foreach_set('color',c.astype(np.float32).ravel())
    data.color_attributes.active_color=attr
for scr in bpy.data.screens:
    for area in scr.areas:
        if area.type=='VIEW_3D':
            sp=area.spaces.active;sp.shading.color_type='VERTEX'
# Studio materials also have flat-colour swatches for workbench
for mat in bpy.data.materials:
    mat.use_fake_user=False
note=bpy.data.texts.new('Sovereign  •  Scene notes')
note.write("""SOVEREIGN OF GLASS  /  Cathedral of Shards

F12 renders the posed sculpture from the front. Use Z > Rendered for the actual metal, translucent glass and light. The solid view uses sampled enamel colours for navigation.
Cameras I–IV cover the original elevation, a close portrait, an oblique angle and the reverse. Select a camera and press Ctrl + Numpad 0 to switch.
The empty SOVEREIGN moves all character pieces together. The Gallery collection holds the lights, floor, red strokes and the stylized reflection.
Posed sculpture with individual fitted plates and floating shards. No animation skeleton. Enamel colours are UV-mapped from the packed illustration. Back details and hidden depths are extrapolated.
""")


