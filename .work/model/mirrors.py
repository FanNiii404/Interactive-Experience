exec(open('.work/model/geom.py').read().split('for o in bpy.context.scene.objects:')[0])
exec("for o in bpy.context.scene.objects:\n"+open('.work/model/geom.py').read().split('for o in bpy.context.scene.objects:')[1].split(" if o.name not in")[0]+"""
 if not any(s in o.name for s in ['Coloured_', 'Carbon1_', 'Badge_','Engine_','Window_Geo','Interior_']): continue
 ix=list(range(len(w)))"""+open('.work/model/geom.py').read().split('ix=list(range(len(w)))')[1].split(" print('groups'")[0]+"""
 for key,vi in sorted(groups.items(),key=lambda item:-len(item[1])):
  xyz=w[vi]; uv=np.array(uvs[key])
  if not ((abs(xyz[:,0]).max()>1.04) or (abs(xyz[:,0]).max()<.20 and xyz[:,1].min()>1.82 and xyz[:,2].min()>.52 and xyz[:,2].max()<.81)): continue
  print('  ',key,len(vi),set(faces[key]),xyz.min(0).round(3),xyz.max(0).round(3),uv.min(0).round(3) if uv.size else '-',uv.max(0).round(3) if uv.size else '-')
""")
