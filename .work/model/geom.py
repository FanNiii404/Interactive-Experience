exec(open('.work/model/inspectfb.py').read().split('with open')[0])
import numpy as np
from collections import defaultdict
for o in bpy.context.scene.objects:
 if o.type!='MESH' or not o.data.vertices: continue
 m=o.data
 w = np.array([o.matrix_world@v.co for v in m.vertices])*100
 print(o.name,len(m.vertices),len(m.loop_triangles),round(o.matrix_world.determinant(),12),w.min(0).round(5),w.max(0).round(5),[(k.name,k.active,k.active_render) for k in m.uv_layers])
 if o.name not in ('polySurface1','polySurface209') and not any(substr in o.name for substr in ('Kit0_Paint','Window_Geo','Base_','Kit0_Carbon','LightEmissive','Coloured_','Engine_','Interior_')): continue
 ix=list(range(len(w)))
 def find(i):
  while ix[i]!=i: ix[i]=ix[ix[i]];i=ix[i]
  return i
 for e in m.edges:
  i,j=e.vertices
  ix[find(j)]=find(i)
 groups=defaultdict(list)
 for v in m.vertices: groups[find(v.index)].append(v.index)
 uvs=defaultdict(list)
 faces=defaultdict(list)
 for p in m.polygons:
  key=find(p.vertices[0])
  faces[key].append(p.material_index)
  if m.uv_layers: uvs[key].extend(m.uv_layers[0].data[j].uv[:] for j in p.loop_indices)
 print('groups',len(groups))
 if 'polySurface' in o.name:
  center=(w.max(0)+w.min(0))/2
  print('center',center,'parent',o.parent.matrix_world.translation*100)
 for key,vi in sorted(groups.items(),key=lambda item:-len(item[1]))[:40]:
  xyz=w[vi]; uv=np.array(uvs[key])
  if 'polySurface' in o.name:
   r=np.linalg.norm(xyz[:,1:]-center[1:],axis=1)
   print('   ',key,len(vi),'x',xyz[:,0].min().round(4),xyz[:,0].max().round(4),'r',r.min().round(4),r.max().round(4),uv.min(0).round(3),uv.max(0).round(3))
  else:
   print('   ',key,len(vi),set(faces[key]),xyz.min(0).round(3),xyz.max(0).round(3),uv.min(0).round(3) if uv.size else '-',uv.max(0).round(3) if uv.size else '-')
