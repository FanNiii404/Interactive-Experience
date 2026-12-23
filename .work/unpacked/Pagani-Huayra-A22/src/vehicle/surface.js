import { Vector3 } from 'three'

// Equalise only interior normals along continuous, painted panels. Attribute
// seams and open edges must keep their authored normals (including the flaps).
export function fairPanels(geometry) {
  const {position:p, normal:n}=geometry.attributes
  const ids=geometry.index.array
  const neighbors=Array.from({length:p.count},()=>new Map())
  for(let i=0;i<ids.length;i+=3) for(let j=0;j<3;j++) {
    const a=ids[i+j], b=ids[i+(j+1)%3]
    neighbors[a].set(b,(neighbors[a].get(b)||0)+1)
    neighbors[b].set(a,(neighbors[b].get(a)||0)+1)
  }
  const result=n.clone()
  const normal=new Vector3(), point=new Vector3(), next=new Vector3(), sum=new Vector3()
  let count=0, maxDegrees=0
  for(const [i,ring] of neighbors.entries()) {
    if(ring.size<4)continue
    point.fromBufferAttribute(p,i)
    normal.fromBufferAttribute(n,i).normalize()
    sum.setScalar(0)
    let weight=0
    for(const [j,faces] of ring) {
      const distance=next.fromBufferAttribute(p,j).distanceTo(point)
      next.fromBufferAttribute(n,j).normalize()
      if(faces!==2 || normal.dot(next)<0.973 || distance<.001) {weight=0;break}
      const w=1/Math.max(.006,distance)
      sum.addScaledVector(next,w)
      weight+=w
    }
    if(!weight)continue
    sum.multiplyScalar(1/weight).normalize()
    const angle=sum.angleTo(normal)
    if(angle<.001)continue
    next.copy(normal).lerp(sum,Math.min(.32,.011/angle)).normalize()
    result.setXYZ(i,next.x,next.y,next.z)
    maxDegrees=Math.max(maxDegrees,normal.angleTo(next)*180/Math.PI)
    count++
  }
  geometry.setAttribute('normal',result)
  return {count,maxDegrees}
}
