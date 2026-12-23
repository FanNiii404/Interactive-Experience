import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { PerspectiveCamera,Raycaster,Vector2 } from 'three'
import { readFileSync } from 'node:fs'
import { positions } from './angles.mjs'
const data=readFileSync('.work/a7/public/models/pagani/huayra.glb')
const {scene}=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(Uint8Array.from(data).buffer,'')
scene.updateMatrixWorld()
for(const point of process.argv.slice(2)){
 const [name,x,y]=point.split(',')
 const [p,t,fov,near=.012]=positions[name]
 const c=new PerspectiveCamera(fov,16/9,near,200)
 c.position.fromArray(p); c.lookAt(...t);c.updateMatrixWorld()
 const rc=new Raycaster()
 rc.setFromCamera(new Vector2(x/480-1,1-y/270),c)
 const hit=rc.intersectObject(scene,true).slice(0,2)
 console.log(point,hit.map(h=>[h.object.name,h.point.toArray().map(v=>+v.toFixed(4)),h.faceIndex]))
}
