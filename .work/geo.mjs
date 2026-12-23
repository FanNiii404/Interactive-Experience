// Measure the shipped Huayra, including material islands that have no dedicated node.
// Run from the project root. No dependency on the source archive or Blender.
import { readFileSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'
import { Box3, Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'

const file = 'public/models/pagani/huayra.glb'
const bytes = readFileSync(file)
const metadata = JSON.parse(readFileSync('public/models/pagani/vehicle.json', 'utf8'))
const { scene } = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  .parseAsync(Uint8Array.from(bytes).buffer, "")
scene.traverse(o=>{if(o.name==="Paint")console.log(o.geometry.attributes.normal.count,o.geometry.attributes.normal.array.constructor.name,!!o.geometry.index,o.matrixWorld.elements)})
