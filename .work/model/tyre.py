exec(open('.work/model/inspectfb.py').read().split('with open')[0])
import numpy as np
for o in bpy.context.scene.objects:
 if o.type!='MESH' or not o.data.vertices: continue
 m=o.data
 w = np.array([o.matrix_world@v.co for v in m.vertices])*100
 geo=w[[p.vertices[:] for p in m.loop_triangles]]
 cn=np.array([k.vector[:] for k in m.corner_normals]) @ np.linalg.inv(np.array(o.matrix_world)[:3,:3])
 cn/=np.maximum(np.linalg.norm(cn,axis=1)[:,None],1e-16)
 nc=cn[[p.loops[:] for p in m.loop_triangles]].mean(1)
 nf=np.cross(geo[:,1]-geo[:,0],geo[:,2]-geo[:,0])*np.sign(o.matrix_world.determinant())
 nf/=np.maximum(np.linalg.norm(nf,axis=1)[:,None],1e-16)
 d=np.sum(nf*nc,axis=1)
 if o.name.startswith('polySurface') or o.name.startswith('Calliper'):
  print(o.name,'dn',np.percentile(d,[0,25,50,75,100]).round(3),'corners', np.einsum('ij,ij->i',geo.mean(1)-w.mean(0),nc).mean().round(3),'faces',np.einsum('ij,ij->i',geo.mean(1)-w.mean(0),nf).mean().round(3),'pos0',geo.mean(1)[0].round(3),'n0',nc[0].round(3),'f0',nf[0].round(3))
 if o.name in ['polySurface1','polySurface209']:
  pc=np.array(o.parent.matrix_world.translation)*100
  radii=np.linalg.norm((geo-pc[None,None,:])[:,:,1:],axis=2)
  uvs=np.array([d.uv[:] for d in m.uv_layers[0].data])[[p.loops[:] for p in m.loop_triangles]].mean(1)
  tyre=(radii.min(1)>.25)&~((uvs[:,0]>.89)&(uvs[:,1]<.2))
  print('by tyre',radii[tyre].min(),radii[tyre].max(),len(radii[tyre]),'wheel',radii[~tyre].max(),len(radii[~tyre]),'corner count <.25',sum((radii.min(1)<.25)&(radii.max(1)>.28)))
  print('tyre other',len(uvs[(radii.max(1)>.304)&~tyre]))
  import collections
  print('groups',collections.Counter((tuple(map(float,np.round(uvs[idx],1))),round(float(radii[idx].min()),2),round(float(radii[idx].max()),2)) for idx in np.flatnonzero(tyre& (radii.max(1)<.3) & (uvs[:,0]>.88))))
  print('low',np.round(uvs[tyre & (radii.max(1)<.3) & (uvs[:,1]<.29)],3)[:20])
  print('low rear',np.round(uvs[tyre & (radii.min(1)<.27)],3)[:20])
  label=(uvs[:,0]<.115)&(uvs[:,1]>.29)&(uvs[:,1]<.70)
  print('logo',sum(label),radii[label].min(),radii[label].max(),sum(tyre & label))
