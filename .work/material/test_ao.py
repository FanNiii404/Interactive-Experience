import bpy, sys, numpy as np, json, struct, time
from pathlib import Path
sys.path.insert(0, str(Path.cwd()/'scripts'))
from material_ao import prepare_ao
raw = Path('.work/model/raw.glb').read_bytes()
size=struct.unpack_from('<I',raw,12)[0]
doc=json.loads(raw[20:20+size])
def read(i):
    a = doc['accessors'][i]
    v = doc['bufferViews'][a['bufferView']]
    data = np.frombuffer(raw,dtype={5126:'<f4',5125:'<u4',5123:'<u2'}[a['componentType']],count=v['byteLength']//{5126:4,5125:4,5123:2}[a['componentType']],offset=28+size+v['byteOffset'])
    return data.reshape((a['count'],-1))
groups={}; buffers={}
for m in doc['meshes']:
    p=m['primitives'][0]
    name=doc['materials'][p['material']]['name']
    verts=np.column_stack([read(p['attributes'][s]) for s in ['POSITION','NORMAL']])
    indices=read(p['indices']).ravel()
    groups[name]=[verts[indices.reshape(-1,3)]]
    buffers[name]=[verts,indices]
start=time.monotonic()
ao=prepare_ao(groups)
for name,(v,i) in buffers.items():
    values=ao(name,v,i)
    if values is None: continue
    print(name,values.shape,values.min(),values.max(),values.mean(),round(time.monotonic()-start,1),flush=True)
    np.save('.work/material/'+name+'.npy',values)
