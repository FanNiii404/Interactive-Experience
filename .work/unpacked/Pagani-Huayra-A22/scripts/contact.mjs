// Rasterize the lowest surface of the deployed GLB in world space, then
// convolve three height ranges to approximate a large overhead area source.
import {readFileSync,writeFileSync} from 'node:fs'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import {Vector3} from 'three'
const path='public/models/pagani/'
const {scene}=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(
  Uint8Array.from(readFileSync(path+'huayra.glb')).buffer, '')
scene.updateMatrixWorld(true)
const W=256,H=384,ppm=64, height=new Float32Array(W*H).fill(10)
function raster(a,b,c) {
  const ux=b.x-a.x,uz=b.z-a.z,vx=c.x-a.x,vz=c.z-a.z
  const det=ux*vz-uz*vx
  if(Math.abs(det)<1e-8) return
  const z1=Math.min(H-1,Math.max(a.z,b.z,c.z)),x1=Math.min(W-1,Math.max(a.x,b.x,c.x))
  for(let z=Math.max(0,Math.ceil(Math.min(a.z,b.z,c.z)));z<=z1;z++) {
    for(let x=Math.max(0,Math.ceil(Math.min(a.x,b.x,c.x)));x<=x1;x++){
      const u=((x-a.x)*vz-(z-a.z)*vx)/det, v=((z-a.z)*ux-(x-a.x)*uz)/det
      if(u>=0 && v>=0 && u+v<=1) {
        const h=a.y+(b.y-a.y)*u+(c.y-a.y)*v
        height[x+z*W]=Math.min(height[x+z*W],h)
      }
    }
  }
}
scene.traverse(m=>{
  if(!m.isMesh) return
  const p=m.geometry.attributes.position, index=m.geometry.index
  const points=Array.from({length:p.count},(_,i)=>{
    const v=new Vector3().fromBufferAttribute(p,i).applyMatrix4(m.matrixWorld)
    v.x=v.x*ppm+W/2-.5;v.z=v.z*ppm+H/2-.5
    return v
  })
  for(let i=0;i<(index?.count??p.count);i+=3) {
    const at=j=>points[index?index.getX(j):j]
    raster(at(i),at(i+1),at(i+2))
  }
})
function mask(sigma,falloff) {
  let a=height.map(y=>Math.exp(-y/falloff))
  const r=Math.ceil(sigma*3), k=Array.from({length:r*2+1},(_,i)=>Math.exp(-.5*((i-r)/sigma)**2))
  const sum=k.reduce((s,v)=>s+v,0)
  for(const stride of [1,W]){
    const b=new Float32Array(a.length)
    for(let i=0;i<b.length;i++) {
      let val=0
      for(let j=-r;j<=r;j++) {
        if(stride===1 && (i%W+j<0||i%W+j>=W)) continue
        val+=k[j+r]*(a[i+j*stride]||0)
      }
      b[i]=val/sum
    }
    a=b
  }
  return a
}
const near=mask(1.45,.038),body=mask(6,.40),broad=mask(16,1.4)
writeFileSync(path+'contact.bin',Uint8Array.from(near, (v,i)=>Math.round(255*Math.min(1,1.4*v+.68*body[i]+.65*broad[i]))))
