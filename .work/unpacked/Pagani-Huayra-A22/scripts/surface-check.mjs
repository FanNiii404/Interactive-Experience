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
  .parseAsync(Uint8Array.from(bytes).buffer, '')
scene.updateMatrixWorld(true)
import {fairPanels} from '../src/vehicle/surface.js'
const geo=scene.getObjectByName('Paint').geometry
const {position,uv,normal}=geo.attributes
const {count,maxDegrees}=fairPanels(geo)
assert(count>0 && count<normal.count)
assert(maxDegrees<.64)
assert.equal(geo.attributes.position,position)
assert.equal(geo.attributes.uv,uv)
assert.notEqual(geo.attributes.normal,normal)
console.log({count,maxDegrees,total:normal.count})
