from pathlib import Path
import numpy as np,json,struct
raw = Path('.work/model/raw.glb').read_bytes()
size=struct.unpack_from('<I',raw,12)[0]
doc=json.loads(raw[20:20+size])
def read(i):
    a = doc['accessors'][i]
    v = doc['bufferViews'][a['bufferView']]
    data = np.frombuffer(raw,dtype={5126:'<f4',5125:'<u4',5123:'<u2'}[a['componentType']],count=v['byteLength']//{5126:4,5125:4,5123:2}[a['componentType']],offset=28+size+v['byteOffset'])
    return data.reshape((a['count'],-1))
for m in doc['meshes']:
    if m['name'] not in ['Wheel1D_3D_3DWheel1D','EngineA','Coloured']: continue
    print(m['name'])
    p=m['primitives'][0]
    name=doc['materials'][p['material']]['name']
    verts=np.column_stack([read(p['attributes'][s]) for s in ['POSITION','NORMAL','TEXCOORD_0']])
    indices=read(p['indices']).ravel()
    tri=verts[indices].reshape((-1,3,8))
    for f in [1,-1]:
        center=(.33292,1.261569) if f==1 else (.355947,-1.53044)
        radius=np.linalg.norm(tri[:,:,1:3]-center,axis=2).mean(1)
        axial=tri[:,:,0].mean(1);n=tri[:,:,3].mean(1);idx=((axial>.6)&(np.sign(tri[:,:,2].mean(1))==f))
        for ax in np.arange(.62,1.03,.03):
            section=(idx)&(axial>=ax)&(axial<ax+.03)&(radius<.26)
            if not section.any():continue
            print('FR',f,'x',round(ax,2), 'n',section.sum(),'rad',round(radius[section].min(),2),round(radius[section].max(),2),'normal',np.round(np.quantile(n[section],[.02,.5,.98]),2),'uv',np.round(tri[section,:,6:].mean((0,1)),2))
