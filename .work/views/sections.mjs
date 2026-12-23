import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { Box3,Vector3 } from 'three'
import { readFileSync,writeFileSync } from 'node:fs'
const data=readFileSync('.work/a7/public/models/pagani/huayra.glb')
const {scene}=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(Uint8Array.from(data).buffer,'')
const stats=[]
scene.updateMatrixWorld()
scene.traverse(m=>{
 if(!m.isMesh) return
 const p=m.geometry.attributes.position, index=m.geometry.index
 const v=new Vector3(), pos=new Map(), parts=[]
 const parent=[...Array(p.count).keys()]
 const find=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i]}return i}
 const join=(a,b)=>{parent[find(a)]=find(b)}
 for(let i=0;i<p.count;i++){
   v.fromBufferAttribute(p,i).applyMatrix4(m.matrixWorld)
   const str=v.toArray().map(c=>Math.round(c*1e5)).join('_')
   if(pos.has(str))join(i,pos.get(str))
   pos.set(str,i)
 }
 const groups=new Map()
 for(let i=0;i<index.count;i+=3){join(index.getX(i),index.getX(i+1));join(index.getX(i),index.getX(i+2))}
 for(let i=0;i<p.count;i++){
   const j=find(i)
   if(!groups.has(j))groups.set(j,{name:m.name,key:j,bounds:new Box3(),n:0})
   const item=groups.get(j)
   item.n++
   item.bounds.expandByPoint(v.fromBufferAttribute(p,i).applyMatrix4(m.matrixWorld))
 }
 const round=v=>v.toArray().map(x=>+x.toFixed(3))
 for(const {name,key,n,bounds} of groups.values())parts.push({name,key,n,min:round(bounds.min),max:round(bounds.max),centre:round(bounds.getCenter(v)),size:round(bounds.getSize(v))})
 parts.sort((a,b)=>b.n-a.n)
 stats.push(...parts)
 console.log(m.name,p.count,parts.length)
})
writeFileSync('.work/views/sections.json',JSON.stringify(stats))
writeFileSync('.work/views/sections.txt',stats.map(v=>[v.name,v.key,v.n,...[v.centre,v.size,v.min,v.max].map(a=>a.map(n=>n.toFixed(3).padStart(6)).join(' '))].join('  ')).join('\n'))
