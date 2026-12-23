exec(open('.work/model/inspectfb.py').read().split('with open')[0])
import numpy as np
for o in bpy.context.scene.objects:
 if o.type!='MESH' or not o.data.vertices: continue
 m=o.data
 w = np.array([o.matrix_world@v.co for v in m.vertices])*100
 for i,mat in enumerate(m.materials):
  xyz=np.array([w[vi] for p in m.polygons if p.material_index==i for vi in p.vertices])
  if len(xyz)==0: continue
  print(mat.name,len(xyz),xyz.min(0).round(4),xyz.max(0).round(4))
  if mat.name=='C2':
   for j in range(-24,23,2):
    s=xyz[(xyz[:,1]>=j*.1)&(xyz[:,1]<(j+2)*.1)]
    if len(s): print(' %.2f'%(.1*j),len(s),s.min(0).round(3),s.max(0).round(3))
 if 'polySurface1'==o.name:
  pc=np.array(o.parent.matrix_world.translation)*100
  from collections import Counter
  counts=Counter()
  for p in m.polygons:
   xyz=w[list(p.vertices)]
   r=np.linalg.norm(xyz[:,1:]-pc[1:],axis=1)
   uv=np.array([m.uv_layers[0].data[j].uv[:] for j in p.loop_indices])
   counts[(round(float(r.min()),2),round(float(r.max()),2),round(float(uv.mean(0)[0]),1), round(float(uv.mean(0)[1]),1))]+=1
  print('byr',sorted(counts.items()))
