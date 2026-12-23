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
for(const name of ['Carbon1','int_Color','int_Color_2','Paint']) {
const geo=scene.getObjectByName(name).geometry,{uv,position:p}=geo.attributes
const ratios=[]
for(let i=0;i<geo.index.count;i+=3){
let a=geo.index.getX(i),b=geo.index.getX(i+1),r=new Vector3().fromBufferAttribute(p,a).distanceTo(new Vector3().fromBufferAttribute(p,b))/Math.hypot(uv.getX(a)-uv.getX(b),uv.getY(a)-uv.getY(b))
if(isFinite(r))ratios.push(r)
}
ratios.sort((a,b)=>a-b)
console.log(name,[.25,.5,.75].map(n=>ratios[Math.floor(n*ratios.length)]))
}
