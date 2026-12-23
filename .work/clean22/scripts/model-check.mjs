// Verify the deployed GLB using the same decoder and accessor semantics as the viewer.
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { Box3 } from 'three'

const dir = 'public/models/pagani/'
const readJSON = file => JSON.parse(readFileSync(file, 'utf8'))
const audit = readJSON('docs/model-data.json')
const vehicle = readJSON(dir+'vehicle.json')
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
async function load(file) {
  const bytes = readFileSync(file)
  const gltf = await loader.parseAsync(Uint8Array.from(bytes).buffer, '')
  const meshes = new Map()
  gltf.scene.traverse(m => {
    if (!m.isMesh) return
    assert(!meshes.has(m.material.name))
    meshes.set(m.material.name, m)
  })
  return { meshes, scene: gltf.scene, digest: createHash('sha256').update(bytes).digest('hex') }
}
const { meshes, scene, digest } = await load(dir+'huayra.glb')
assert.equal(digest, audit.glbSHA256)
assert.equal(meshes.size, Object.keys(audit.groups).length)
const box = new Box3().setFromObject(scene, true)
for (const [i, point] of [box.min,box.max].entries()) {
  point.toArray().forEach((n,j) => assert(Math.abs(n-vehicle.bounds[i][j])<1e-6))
}
const contacts = Object.fromEntries(Object.keys(vehicle.wheels).map(key=>[key, Infinity]))
let vertices = 0, triangles = 0, maxNormalError = 0
for (const [name, mesh] of meshes) {
  const expected = audit.groups[name]
  const {attributes, index} = mesh.geometry
  const {position, normal, uv, uv1, color} = attributes
  assert.equal(mesh.name, expected.node)
  assert.equal(index.count, expected.packedTriangles * 3)
  assert.equal(expected.packedTriangles, expected.triangles)
  assert.equal(position.count, expected.packedVertices)
  assert.equal(normal.count, position.count)
  assert.equal(Boolean(uv), expected.attributes.includes('TEXCOORD_0'))
  assert.equal(Boolean(uv1), expected.attributes.includes('TEXCOORD_1'))
  assert.equal(Boolean(color), expected.attributes.includes('COLOR_0'))
  for (const attr of Object.values(attributes)) {
    assert.equal(attr.count, position.count)
    assert(attr.array.every(Number.isFinite))
  }
  for(let j=0; j<index.count; j++) assert(index.getX(j)<position.count)
  for(let i=0; i<position.count; i++) {
    const n = Math.hypot(normal.getX(i),normal.getY(i),normal.getZ(i))
    maxNormalError = Math.max(maxNormalError, Math.abs(n-1))
    if (color) {
      assert(color.getX(i)>=0 && color.getX(i)<=1 && color.getX(i)===color.getY(i) && color.getX(i)===color.getZ(i))
    }
    if (name.endsWith('_Tyre')) {
      const key = (position.getZ(i)>0 ? 'front':'rear') + (position.getX(i)>0 ? 'Left':'Right')
      contacts[key] = Math.min(contacts[key],position.getY(i))
    }
  }
  vertices += position.count
  triangles += index.count/3
}
assert(maxNormalError<1e-5)
assert(Object.values(contacts).every(n=>Math.abs(n)<.00001))
console.log({ meshes:meshes.size, vertices, triangles, maxNormalError, contacts, digest })
