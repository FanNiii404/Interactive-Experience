import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { Vector3 } from 'three'
import { readFileSync,writeFileSync } from 'node:fs'
const data=readFileSync('.work/a7/public/models/pagani/huayra.glb')
const {scene}=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(Uint8Array.from(data).buffer,'')
scene.updateMatrixWorld()
const out={}
scene.traverse(m=>{
 if(!m.isMesh) return
 const p=m.geometry.attributes.position,index=m.geometry.index,v=new Vector3()
 const pts=[],tri=[]
 for(let i=0;i<p.count;i++)pts.push(v.fromBufferAttribute(p,i).applyMatrix4(m.matrixWorld).toArray())
 for(let i=0;i<index.count;i+=3)tri.push([index.getX(i),index.getX(i+1),index.getX(i+2)])
 out[m.name]=[pts,tri,Array.from(m.geometry.attributes.uv?.array || [])]
})
writeFileSync('.work/mech/decode.json',JSON.stringify(out))
