import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { Vector3, Raycaster, DoubleSide } from 'three'
import { readFileSync } from 'node:fs'
import {addHardware} from './hardware.js'
import {addBay} from './bay.js'
const data=readFileSync('.work/a7/public/models/pagani/huayra.glb')
const {scene}=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(Uint8Array.from(data).buffer,'')
scene.updateMatrixWorld()
const car={root:scene,meshes:[...scene.children],finish:{materials:{interior:[],engine:[]}}}
for (const [fn,n,name] of [[addBay,17,'EngineA'],[addHardware,6,'InteriorA']]) {
 const clean=fn(car)
 const detail=car.meshes.at(-1)
 const m=scene.getObjectByName(name)
 m.material.side=DoubleSide
 const g=detail.geometry, p=g.attributes.position
 for (let i=0;i<n;i++){
   const point = new Vector3().fromBufferAttribute(p, (i*133+(i>=12?96:0))+132)
   const normal=new Vector3().fromBufferAttribute(g.attributes.normal,(i*133+(i>=12?96:0))+132)
   const ray=new Raycaster(point.clone().addScaledVector(normal,.01),normal.clone().negate(),0,.048)
   const hits=ray.intersectObject(m)
   const base=new Vector3().fromBufferAttribute(p, (i*133+(i>=12?96:0)))
   const depth=(base.sub(point).dot(normal)*1000).toFixed(2)
   if(i>=4)continue
   const contacts=[]
   for(let r=0;r<12;r++){
    const delta=new Vector3().fromBufferAttribute(p, (i*133)+r).sub(point)
    const pos=point.clone().add(delta).addScaledVector(normal,.016)
    const sh=new Raycaster(pos,normal.clone().negate(),0,.030)
    const hit=sh.intersectObject(m)
    contacts.push(hit.filter(h=>h.distance<.016 && Math.abs((.016-h.distance)*1000-6)>.01).map(h=>((.016-h.distance)*1000).toFixed(2)))
   }
   console.log('contacts ring',contacts)
   console.log(i,point.toArray().map(x=>(x*1000).toFixed(2)), depth,hits.slice(0,5).map(h=>((.01-h.distance)*1000).toFixed(2)))
 }
 clean()
}
