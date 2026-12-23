import bpy, os, collections, math
from mathutils import Vector
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.fbx(filepath=os.path.abspath('.work/material/FINAL_MODEL_14.fbx'))
for obj in bpy.context.scene.objects:
    if obj.type!='MESH' or not obj.data.polygons:continue
    mesh=obj.data
    if 'polySurface' in obj.name and obj.name!='polySurface1':continue
    for i,m in enumerate(mesh.materials):
        polys=[p for p in mesh.polygons if p.material_index==i]
        if not polys:continue
        print(obj.name[:16],m.name,len(polys))
        verts=[obj.matrix_world @ mesh.vertices[k].co * 100 for p in polys for k in p.vertices]
        def bbox(v):
            return tuple((round(min(c),4), round(max(c),4)) for c in zip(*v))
        print('XYZ',bbox(verts))
        for u in mesh.uv_layers:
            uv=[u.data[k].uv for p in polys for k in p.loop_indices]
            area3d=area2d=zero=0; hist=collections.Counter()
            for p in polys:
                cur=[u.data[k].uv for k in p.loop_indices]
                a = abs(sum((c[0]*d[1]-c[1]*d[0]) for c,d in zip(cur,cur[1:]+cur[:1]))/2)
                if a<1e-10:zero+=1
                area2d+=a
                v=[obj.matrix_world @ mesh.vertices[k].co * 100 for k in p.vertices]
                area3d+=sum((v[k]-v[0]).cross(v[k+1]-v[0]).length/2 for k in range(1,len(v)-1))
                c=sum(cur,Vector((0.,0.)))/len(cur)
                hist[(round(c[0],3),round(c[1],3))]+=1
            print('UV',u.name,bbox(uv),'zero',zero,'m/tile',round((area3d/max(1e-10,area2d))**.5,3),'area',round(area3d,3),'hist',hist.most_common(7))
