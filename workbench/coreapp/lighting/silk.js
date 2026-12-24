import {RectAreaLight} from 'three'

// Photographic softboxes light the paint and glass without visible rigging.
export function createSilk(scene) {
  const key=new RectAreaLight(0xfffefe,1,3.2,5.2)
  key.rotation.x=-Math.PI/2
  key.layers.enable(1)
  key.name='Studio • key'
  scene.add(key)
  const boxes=[
    ['left',3.36,1.68,-.3,5.4,.36,0xe3f0ff],
    ['right',-3.2,1.48,.25,5.2,.46,0xfffaf6],
    ['fill',0,1.53,4.16,3.14,1.06,0xfff7ec],
    ['rim',0,2.25,-3.84,3.55,.49,0xdcecff]
  ]
  const softboxes=boxes.map(([label,,,,w,h,color])=>{
    const light=new RectAreaLight(color,0,w,h)
    light.name='Studio • '+label
    light.layers.enable(1)
    scene.add(light)
    return light
  })
  // Scale the physical emitters about the vehicle contact plane.
  function coverVehicle({x,y,z,sx,sy,sz}) {
    key.position.set(x,y+2.415*sy,z)
    key.width=3.2*sx
    key.height=5.2*sz
    softboxes.forEach((light,i)=>{
      const [label,dx,dy,dz,width,height]=boxes[i]
      light.position.set(x+dx*sx,y+dy*sy,z+dz*sz)
      light.width=width*(label==='left'||label==='right'?sz:sx)
      light.height=height*sy
      light.lookAt(x,y+.56*sy,z)
    })
  }
  return {key,softboxes,coverVehicle}
}
