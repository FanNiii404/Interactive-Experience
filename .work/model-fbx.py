from collections import Counter
import struct,zlib,array
from pathlib import Path
f=open('.work/model/FINAL_MODEL_14.fbx','rb')
f.seek(23);ver=struct.unpack('<I',f.read(4))[0]
def parse():
 end,n,p,k=struct.unpack('<QQQB',f.read(25))
 if not end:return
 name=f.read(k).decode('utf-8')
 start=f.tell()
 return (name,end,n,start+p)
def row():
 start=f.tell();v=parse()
 if not v:return
 name,end,n,p=v
 items=[]
 for j in range(n):
  t=f.read(1).decode()
  if t in 'SYCFDILR':
   if t in 'SR':
    size=struct.unpack('<I',f.read(4))[0];x=f.read(size).split(b'\0')[0].decode('utf8',errors='ignore')
   else:
    fmt={'Y':'h','C':'?','F':'f','D':'d','I':'i','L':'q'}[t]
    x=struct.unpack('<'+fmt,f.read(struct.calcsize(fmt)))[0]
  elif t in 'idflb':
   count,enc,l=struct.unpack('<III',f.read(12));buf=f.read(l)
   if name=='PolygonVertexIndex':
    arr=array.array('i'); arr.frombytes(zlib.decompress(buf) if enc else buf)
    x=(count,sum(a<0 for a in arr))
   else:x=count
  else:raise Exception(t)
  items.append(x)
 assert f.tell()==p
 return (name,end,items)
types=Counter(); meshes=[]
while True:
 t=parse()
 if not t:break
 if t[0]=='Objects':
  f.seek(t[3])
  while f.tell()<t[1]-25:
   name,end,props=row()
   types[(name,str(props[-1]))]+=1
   if name in ('Texture','Video'):
    while f.tell()<end-25:
     part,e,info=row()
     if part.lower() in ('filename','relativefilename'):print(name,part,info[0].replace('\\','/').split('/')[-1])
     f.seek(e)
   if name=='Geometry' and props[-1]=='Mesh':
    detail=[props[1]]
    while f.tell()<end-25:
     part,e,info=row()
     if part=='Vertices':detail.append(info[0]//3)
     if part=='PolygonVertexIndex':detail.extend(info[0])
     f.seek(e)
    meshes.append(detail)
   f.seek(end)
 f.seek(t[1])
print(ver);print(types);print(*meshes,sep='\n')
meshes=[m for m in meshes if len(m)>1]
print('VERTICES',sum(m[1] for m in meshes),'POLYGONS',sum(m[3] for m in meshes),'TRIANGLES',sum(m[2]-2*m[3] for m in meshes))
