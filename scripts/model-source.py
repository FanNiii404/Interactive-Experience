"""Verify source counts against Blender, directly from the supplied binary FBX 7700."""
from collections import Counter
from hashlib import sha256
from io import BytesIO
import json
from pathlib import Path
import struct
from zipfile import ZipFile
from zlib import decompress

archive = next(Path("reference").glob("*pagani*.zip"))
with ZipFile(archive) as outer, ZipFile(BytesIO(outer.read("source/FINAL_MODEL_14.zip"))) as source:
    raw = source.read("FINAL_MODEL_14.fbx")
    pngs = {name: struct.unpack(">II", source.read(name)[16:24])
            for name in source.namelist() if name.endswith(".png")}
audit = json.loads(Path("docs/model-data.json").read_text())
assert sha256(raw).hexdigest() == audit["fbxSHA256"]
assert raw.startswith(b"Kaydara FBX Binary") and struct.unpack_from("<I", raw, 23)[0] == 7700

def children(start, stop):
    # FBX 7500+ uses 64-bit offsets and a 25-byte null terminator.
    while start + 25 <= stop:
        end, _, prop_size, length = struct.unpack_from("<QQQB", raw, start)
        if end == 0:
            return
        first = start + 25
        props = first + length
        assert start < props <= props+prop_size <= end <= stop
        yield raw[first:props].decode(), props, props+prop_size, end
        start = end

_, _, start, end = next(node for node in children(27, len(raw)) if node[0]=="Objects")
totals = Counter()
images = []
for kind, props, inside, limit in children(start, end):
    totals[kind] += 1
    if kind not in {"Geometry","Texture"}:
        continue
    for field, data, _, _ in children(inside, limit):
        if field == "RelativeFilename":
            size = struct.unpack_from("<I", raw, data+1)[0]
            images.append(raw[data+5:data+5+size].decode().replace(chr(92),"/").split("/")[-1])
        if field not in {"Vertices", "PolygonVertexIndex"}:
            continue
        count, encoded, size = struct.unpack_from("<III", raw, data+1)
        if field == "Vertices":
            totals["vertices"] += count//3
            totals["nonempty"] += int(count>0)
        else:
            block = raw[data+13:data+13+size]
            if encoded:
                block = decompress(block)
            assert len(block) == count*4
            # A negative control-point index marks the last corner of each polygon.
            faces = sum(x < 0 for x, in struct.iter_unpack("<i", block))
            totals["polygons"] += faces
            totals["triangles"] += count - 2*faces

assert totals["Geometry"] == sum(node["type"]=="MESH" for node in audit["nodes"])
assert totals["nonempty"] == len(audit["objects"])
assert totals["Material"] == len(audit["materials"])
assert set(images) == {f for files in audit["materials"].values() for f in files}
assert set(images).issubset(pngs)
assert {name: list(size) for name,size in pngs.items()} == audit["textures"]
for key in ("vertices","polygons","triangles"):
    assert totals[key] == sum(item[key] for item in audit["objects"].values())
print(json.dumps({**totals,"uniqueImageFiles":len(set(images)),"availablePngs":len(pngs)},indent=2))
