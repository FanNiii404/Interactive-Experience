import bpy, os, collections, math
from mathutils import Vector
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.fbx(filepath=os.path.abspath('.work/material/FINAL_MODEL_14.fbx'))
for obj in bpy.context.scene.objects:
    if 'Kit0_Paint' not in obj.name:continue
    mesh=obj.data
    uv=[p.uv for p in mesh.uv_layers[0].data]
    for n in range(-22,22,4):
        for h in [.2,.4,.6,.8]:
            vi,li=min(((vi,li)for p in mesh.polygons for vi,li in zip(p.vertices,p.loop_indices)), key=lambda k:(obj.matrix_world @mesh.vertices[k[0]].co*100-Vector((1,n*.1,h))).length)
            loc=obj.matrix_world @ mesh.vertices[vi].co*100
            print(tuple(round(c,3) for c in loc),'uv',tuple(round(c,3) for c in uv[li]))
