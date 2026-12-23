import bpy, mathutils, os, collections
from mathutils import Vector
print(bpy.app.version_string)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.fbx(filepath=os.path.abspath('.work/model/FINAL_MODEL_14.fbx'), use_custom_normals=True)
with open('.work/model/summary.txt','w') as f:
 for mat in bpy.data.materials:
  print('M',mat.name,list(mat.diffuse_color),[os.path.basename(node.image.filepath) for node in mat.node_tree.nodes if node.type=='TEX_IMAGE' and node.image],file=f)
 for o in bpy.context.scene.objects:
  if o.type!='MESH': print('other',o.name,o.type,file=f); continue
  vs=[o.matrix_world@Vector(p) for p in o.bound_box]
  mn=tuple(round(min(s),4) for s in zip(*vs))
  mx=tuple(round(max(s),4) for s in zip(*vs))
  print(o.name, o.parent.name if o.parent else '-',len(o.data.vertices),len(o.data.polygons),[m.name if m else 'NULL' for m in o.data.materials],mn,mx, [uv.name for uv in o.data.uv_layers],o.data.has_custom_normals,file=f)
print(bpy.ops.export_scene.gltf.get_rna_type().properties.keys())
