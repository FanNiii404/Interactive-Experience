import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { Vector3 } from 'three'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const data=readFileSync('public/models/pagani/huayra.glb')
const {scene}=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(Uint8Array.from(data).buffer,'')
scene.updateMatrixWorld()
const car={root:scene,meshes:[...scene.children],finish:{materials:{interior:[],engine:[]}}}
const count=car.meshes.length
const {addSeats}=await import('../src/vehicle/seat.js')
const fns=[addSeats]
if(process.argv.includes('hardware'))fns.push((await import('../src/vehicle/hardware.js')).addHardware)
if(process.argv.includes('bay'))fns.push((await import('../src/vehicle/bay.js')).addBay)
for (const fn of fns) {
  for(let k=0;k<3;k++){
    const t=performance.now()
    const remove=fn(car)
    const m=car.meshes.at(-1)
    const g=m.geometry
    g.computeBoundingBox()
    console.log(fn.name,(performance.now()-t).toFixed(2),g.attributes.position.count,g.index.count/3,g.boundingBox.min.toArray(),g.boundingBox.max.toArray())
    for (const a of Object.values(g.attributes)) assert.ok(a.array.every(Number.isFinite))
    let minNormal=1, maxNormal=0,neg=0,n=0
    const point=i=>new Vector3().fromBufferAttribute(g.attributes.position,i)
    for (let i=0;i<g.index.count;i+=3) {
      const [a,b,c]=g.index.array.slice(i,i+3)
      const nom=point(b).sub(point(a)).cross(point(c).sub(point(a))).normalize()
      const normal=new Vector3().fromBufferAttribute(g.attributes.normal,a)
      minNormal=Math.min(minNormal,normal.length());maxNormal=Math.max(maxNormal,normal.length())
      if (nom.dot(normal)<-.000001)neg++
      if (nom.length()<.01)n++
    }
    console.log({minNormal,maxNormal,reversed:neg,degenerate:n})
    assert.ok(minNormal>.9999 && maxNormal<1.0001 && !neg && !n)
    assert.ok(m.userData.detail)
    assert.ok(car.finish.materials[m.material.userData.group].includes(m.material))
    let disposals=0
    m.material.addEventListener('dispose',()=>disposals++)
    g.addEventListener('dispose',()=>disposals++)
    remove();remove()
    assert.ok(!scene.children.includes(m))
    assert.equal(car.meshes.length,count)
    assert.equal(disposals,2)
    assert.equal(car.finish.materials[m.material.userData.group].length,0)
  }
}
