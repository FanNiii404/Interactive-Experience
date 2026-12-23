"""Rebuild the static Huayra from the supplied FBX. Run from the project root in Blender."""
from collections import defaultdict
from pathlib import Path
import json, math, os, struct, subprocess, zipfile, hashlib, sys
import bpy
import numpy as np
from mathutils.bvhtree import BVHTree

ROOT = Path.cwd()
sys.path.insert(0, str(ROOT / "scripts"))
sys.dont_write_bytecode = True
from material_ao import prepare_ao
WORK = ROOT / ".work/model"
OUTPUT = ROOT / "public/models/pagani"
DOCS = ROOT / "docs"
for path in [WORK, OUTPUT, DOCS]:
    path.mkdir(exist_ok=True, parents=True)
archive = next((ROOT / "reference").glob("*pagani*.zip"), None)
if archive:
    import io
    with zipfile.ZipFile(archive) as outer:
        with zipfile.ZipFile(io.BytesIO(outer.read("source/FINAL_MODEL_14.zip"))) as source:
            for name in source.namelist():
                if name.endswith((".png", ".fbx")) and name == Path(name).name:
                    (WORK / name).write_bytes(source.read(name))

fbx = WORK / "FINAL_MODEL_14.fbx"
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.fbx(filepath=str(fbx), use_custom_normals=True)
scene = bpy.context.scene
objects = [obj for obj in scene.objects if obj.type == "MESH" and len(obj.data.polygons)]
wheels = {obj: obj.parent.name.split(" ", 1)[1] for obj in objects
          if obj.parent and obj.parent.name.startswith("3DWheel ")}

def get_data(collection, attribute, components, dtype=np.float32):
    result = np.empty(len(collection) * components, dtype=dtype)
    collection.foreach_get(attribute, result)
    return result.reshape(-1, components)

def bounds(points):
    return [points.min(0).round(7).tolist(), points.max(0).round(7).tolist()]

# Blender's imported FBX is 1/100 actual size. +X left, -Y forward, +Z up.
axis = np.array([[1, 0, 0], [0, 0, 1], [0, -1, 0.]]) * 100
def positions(obj):
    matrix = np.array(obj.matrix_world)
    return (get_data(obj.data.vertices, 'co', 3) @ matrix[:3,:3].T + matrix[:3,3]) @ axis.T

points = {obj: positions(obj) for obj in objects}
# Equalize front and rear contact planes using a single rigid pitch correction.
def bottom(axle):
    p = np.vstack([points[obj] for obj in wheels if wheels[obj].startswith(axle)])
    return p[p[:,1].argmin()]
d = bottom("Front") - bottom("Rear")
theta = math.atan2(d[1], d[2])
c, s = math.cos(theta), math.sin(theta)
pitch = np.array([[1,0,0],[0,c,-s],[0,s,c]])
all_xyz = np.vstack(list(points.values())) @ pitch.T
center = (all_xyz.min(0) + all_xyz.max(0)) / 2
center[1] = all_xyz[:,1].min()
offset = lambda xyz: xyz @ pitch.T - center
wheel_data = {}
wheel_floor = {}
for obj, label in wheels.items():
    axle, side = label.split()
    name = axle.lower()+{'L':'Left','R':'Right'}[side]
    wheel_data[name] = offset(axis @ np.array(obj.parent.matrix_world.translation)).round(7).tolist()
    wheel_floor[name] = float(offset(points[obj])[:,1].min())

metadata = dict(wheels=wheel_data, bounds=bounds(all_xyz-center),
                size=np.ptp(all_xyz, axis=0).round(7).tolist(),
                units="m", up="+Y", forward="+Z", left="+X")
(OUTPUT/'vehicle.json').write_text(json.dumps(metadata, indent=2)+'\n')

stats = dict(blender=bpy.app.version_string, fbxSHA256=hashlib.sha256(fbx.read_bytes()).hexdigest(),
    pitchDegrees=math.degrees(theta), center=center.tolist(), wheelClearance=wheel_floor,
    actions=[a.name for a in bpy.data.actions], shapeKeys=[k.name for k in bpy.data.shape_keys],
    armatures={a.name: [b.name for b in a.bones] for a in bpy.data.armatures},
    nodes=[dict(name=o.name, type=o.type, parent=o.parent.name if o.parent else None) for o in scene.objects],
    materials={m.name: sorted(set(Path(n.image.filepath).name for n in m.node_tree.nodes
              if n.type=='TEX_IMAGE' and n.image)) for m in bpy.data.materials},
    textures={p.name: list(struct.unpack('>II', p.read_bytes()[16:24])) for p in sorted(WORK.glob('*.png'))},
    objects={}, groups={})
groups = defaultdict(list)
for obj in objects:
    mesh = obj.data
    xyz = offset(points[obj])
    linear = pitch @ axis @ np.array(obj.matrix_world)[:3,:3]
    # Blender split normals are per loop. Inverse transpose and winding both matter on mirrored calipers.
    normals = get_data(mesh.corner_normals, 'vector', 3) @ np.linalg.inv(linear)
    lengths = np.linalg.norm(normals, axis=1)
    normals /= np.maximum(lengths, 1e-20)[:,None]
    loops = get_data(mesh.loops,'vertex_index',1,np.int32)[:,0]
    tri = get_data(mesh.loop_triangles, 'loops', 3, np.int32)
    if np.linalg.det(linear) < 0:
        tri = tri[:, [0,2,1]]
    mats = get_data(mesh.loop_triangles, 'material_index',1,np.int32)[:,0]
    uvsets = [get_data(layer.data, 'uv', 2) for layer in mesh.uv_layers]
    for uv in uvsets:
        uv[:,1] = 1 - uv[:,1]
    corners = np.column_stack([xyz[loops], normals, *uvsets]).astype('<f4')
    assert np.isfinite(corners).all(), obj.name
    pos = xyz[loops[tri]]
    cross = np.cross(pos[:,1]-pos[:,0],pos[:,2]-pos[:,0])
    twice_area = np.linalg.norm(cross,axis=1)
    dot = np.sum(cross * normals[tri].mean(1),axis=1)
    stat = dict(vertices=len(mesh.vertices), polygons=len(mesh.polygons), triangles=len(tri),
        materials=[m.name for m in mesh.materials], bounds=bounds(xyz), splitNormals=mesh.has_custom_normals,
        flippedTransform=bool(np.linalg.det(linear)<0), zeroNormals=int((lengths < 1e-8).sum()),
        tinyTriangles=int((twice_area<2e-12).sum()), opposedNormals=int((dot < -1e-12).sum()), uv={})
    stats['objects'][obj.name] = stat
    for layer,uv in zip(mesh.uv_layers,uvsets):
        uvtri = uv[tri].astype(float)
        a,b = uvtri[:,1]-uvtri[:,0],uvtri[:,2]-uvtri[:,0]
        stat['uv'][layer.name] = dict(range=bounds(uv.astype(float)),
           zeroArea=int((abs(a[:,0]*b[:,1]-a[:,1]*b[:,0])<1e-12).sum()))
    names = [m.name for m in mesh.materials]
    if obj.name in {'polySurface318', 'polySurface341'}:
        # Two calipers have mirrored winding already baked into their FBX topology.
        assert np.all(dot < 0)
        tri = tri[:,[0,2,1]]
        stat['repair'] = 'reverse mirrored caliper winding'
    if obj.name in {'polySurface292', 'polySurface293'}:
        assert (normals[:,0]*xyz[loops,0]<0).all()
        tri = tri[:,[0,2,1]]
        corners[:,3:6] *= -1
        stat['repair'] = 'orient caliper decal toward outside of wheel'
    if 'Coloured_Geo' in obj.name:
        # Separate the four metal tips from the dark inner bores and the mirror
        # glass from the carbon shells. Conditions refer to the original atlas.
        uvmean = uvsets[0][tri].mean(1)
        p = points[obj][loops[tri]]
        exhaust = ((np.abs(p[:,:,0]).max(1)<.091) & (p[:,:,2].min(1)<-1.94) &
                   (p[:,:,1].min(1)>.56) & (p[:,:,1].max(1)<.765) &
                   (uvmean[:,0]>.65) & (uvmean[:,0]<.72))
        mirror = ((np.abs(p[:,:,0]).min(1)>.93) & (p[:,:,1].min(1)>.84) &
                  (p[:,:,2].min(1)>1.16) & (p[:,:,2].max(1)<1.29) &
                  (uvmean[:,0]>.05) & (uvmean[:,0]<.06))
        assert exhaust.any() and mirror.any()
        mats[exhaust] = 1
        mats[mirror] = 2
        names.extend((names[0]+'_Exhaust', names[0]+'_Mirror'))
    if obj in wheels:
        # Wheel atlas: disc faces near (0.5,0.5), rim edges in lower right,
        # sidewalls in the annulus and a separate island, tread in the top strip.
        uvmean = uvsets[0][tri].mean(1)
        radial = np.linalg.norm((points[obj][loops[tri]] - axis @ np.array(obj.parent.matrix_world.translation))[:,:,1:],axis=2)
        inner = .27 if wheels[obj].startswith('Rear') else .25
        tyre = (radial.min(1)>inner) & ~((uvmean[:,0]>.89)&(uvmean[:,1]>.8))
        disc = (np.linalg.norm(uvmean-.5,axis=1)<.23) | ((radial.mean(1)>.18)&(radial.mean(1)<.20)&(uvmean[:,1]<.08))
        assert not (tyre & disc).any() and tyre.sum()==780 and disc.sum()==120, (obj.name,tyre.sum(),disc.sum())
        mats[tyre] = 1
        mats[disc] = 2
        names.extend((names[0]+'_Tyre', names[0]+'_Disc'))
    for idx,name in enumerate(names):
        valid = (mats==idx) & (twice_area>=2e-12)
        if valid.any():
            groups[name].append(corners[tri[valid]])

# Build a flat GLB with one draw per material. UV seams, sharp edges and custom corner
# normals participate in deduplication. Material names connect to the JS PBR library.
doc = dict(asset={"version":"2.0","generator":"Blender / Huayra static exporter"},
    scene=0, scenes=[{"name":"Huayra","nodes":[]}], nodes=[], meshes=[], materials=[],
    bufferViews=[], accessors=[], buffers=[])
buffer = bytearray()
def accessor(array, fmt, semantic):
    component = {np.dtype('float32'):5126,np.dtype('uint32'):5125,np.dtype('uint16'):5123,
                 np.dtype('uint8'):5121}[array.dtype]
    length = array.nbytes
    doc['bufferViews'].append(dict(buffer=0,byteOffset=len(buffer),byteLength=length,
                                    target=34963 if semantic=='indices' else 34962))
    buffer.extend(array.tobytes())
    buffer.extend(bytes(-len(buffer)%4))
    a = dict(bufferView=len(doc['bufferViews'])-1,componentType=component,count=len(array),type=fmt)
    if semantic=='POSITION':
        a.update(min=array.min(0).tolist(),max=array.max(0).tolist())
    if semantic=='COLOR_0':
        a['normalized'] = True
    doc['accessors'].append(a)
    return len(doc['accessors'])-1

bake_ao = prepare_ao(groups)
collision = {}
for i,(material,chunks) in enumerate(groups.items()):
    triangles = np.vstack(chunks)
    records = triangles.reshape(-1,triangles.shape[-1])
    records[records==0]=0 # normalize -0
    verts, index = np.unique(records,axis=0,return_inverse=True)
    indices = index.ravel().astype('<u2' if len(verts)<65535 else '<u4')
    attributes = {}
    for semantic,start,width in [('POSITION',0,3), ('NORMAL',3,3),('TEXCOORD_0',6,2),('TEXCOORD_1',8,2)]:
        if start<verts.shape[1]:
            attributes[semantic] = accessor(verts[:,start:start+width],'VEC'+str(width),semantic)
    ao = bake_ao(material, verts, indices)
    if ao is not None:
        assert ao.min()>=0 and ao.max()<=1.00001
        # Use four bytes for glTF vertex alignment. Alpha remains opaque.
        rgba = np.full((len(verts),4), 255, dtype=np.uint8)
        rgba[:,:3] = np.round(np.clip(ao,0,1)*255).astype(np.uint8)
        attributes['COLOR_0'] = accessor(rgba,'VEC4','COLOR_0')
    primitive = dict(attributes=attributes,indices=accessor(indices,'SCALAR','indices'),material=i)
    label = material.split('2014')[-1].replace('_Material1','').replace('_Material','').lstrip('_')
    collision[label] = BVHTree.FromPolygons(verts[:,:3].tolist(), indices.reshape(-1,3).tolist(),
                                          all_triangles=True)
    assert np.allclose(np.linalg.norm(verts[:,3:6],axis=1), 1.0, atol=1e-5), label
    # Position-only duplicates indicate overlapping layers, including intentional two-sided faces.
    ids = np.unique(records[:,:3],axis=0,return_inverse=True)[1].reshape(-1,3)
    duplicate_count = len(ids)-len(np.unique(np.sort(ids,axis=1),axis=0))
    doc['scenes'][0]['nodes'].append(i)
    doc['nodes'].append(dict(name=label,mesh=i))
    doc['meshes'].append(dict(name=label,primitives=[primitive]))
    base = bpy.data.materials.get(material)
    factor = list(base.diffuse_color) if base else ([.02,.02,.02,1] if label.endswith('_Tyre') else [.4,.4,.4,1])
    mat = dict(name=material,pbrMetallicRoughness=dict(baseColorFactor=factor,metallicFactor=.15,roughnessFactor=.4))
    if label in ('Window','Light_glass','red_glass'):
        mat['alphaMode'] = 'BLEND'
        factor[3] = .25
    doc['materials'].append(mat)
    stats['groups'][material] = dict(node=label,vertices=len(verts),triangles=len(triangles),
       bounds=bounds(verts[:,:3].astype(float)),attributes=list(attributes),coincidentFaces=duplicate_count)
    if ao is not None:
        stats['groups'][material]['aoMean'] = round(float(ao.mean()),5)
stats['contacts'] = {}
for key,tree in collision.items():
    for other in collision:
        if key>=other: continue
        count = len(tree.overlap(collision[other]))
        if count:
            stats['contacts'][key+' / '+other]=count
doc['buffers'].append(dict(byteLength=len(buffer)))
js = json.dumps(doc,separators=(',',':')).encode()
js += b' '*(-len(js)%4)
raw = WORK / 'raw.glb'
raw.write_bytes(struct.pack('<4s4I',b'glTF',2,28+len(js)+len(buffer),len(js),0x4e4f534a) +
                 js + struct.pack('<2I',len(buffer),0x004e4942) + buffer)
packed = WORK / 'huayra.glb'
pack = ROOT / 'node_modules/.bin/gltfpack'
subprocess.run([str(pack),'-i',str(raw),'-o',str(packed),'-cc','-ce','ext',
                '-kv','-kn','-km','-noq'],check=True)
payload = packed.read_bytes()
manifest = json.loads(payload[20:20+struct.unpack_from('<I',payload,12)[0]])
assert {m['name'] for m in manifest['materials']} == set(groups)
for mesh in manifest['meshes']:
    for p in mesh['primitives']:
        name = manifest['materials'][p['material']]['name']
        group = stats['groups'][name]
        assert set(group['attributes']) == set(p['attributes']), name
        group['packedTriangles'] = manifest['accessors'][p['indices']]['count']//3
        group['packedVertices'] = manifest['accessors'][p['attributes']['POSITION']]['count']
stats['rawBytes'] = raw.stat().st_size
stats['packedBytes'] = len(payload)
stats['glbSHA256'] = hashlib.sha256(payload).hexdigest()
(DOCS/'model-data.json').write_text(json.dumps(stats,indent=2)+'\n')
os.replace(packed, OUTPUT/'huayra.glb')
print(metadata)
print('Finished',len(payload), 'bytes')
