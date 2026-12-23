import {CircleGeometry,Mesh,MeshPhysicalMaterial,Vector3} from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

// Measured from the four binnacles. Face the driver (-Z), just clear of
// the tip of each needle and below the raised inner edge of the bezel.
export function addGlass(car) {
  const parts=[]
  for(const sign of [-1,1]) for(const large of [true,false]) {
    const disc=new CircleGeometry(large?.042:.026,48)
    disc.lookAt(new Vector3(0,.303,-.953))
    disc.translate(.323+sign*(large?.0755:.125),large?.741:.686,large?.574:.563)
    parts.push(disc)
  }
  const geometry=mergeGeometries(parts)
  for(const piece of parts)piece.dispose()
  const material=new MeshPhysicalMaterial({name:'Instrument crystal',color:0x243c50,
    transparent:true,opacity:.081,roughness:.09,depthWrite:false,ior:1.5})
  material.userData.group='interior'
  const mesh=new Mesh(geometry,material)
  mesh.name=material.name
  mesh.userData.detail=true
  mesh.renderOrder=1
  car.root.add(mesh)
  car.meshes.push(mesh)
  car.finish.materials.interior.push(material)
  return ()=>{
    mesh.removeFromParent()
    car.meshes.splice(car.meshes.indexOf(mesh),1)
    const group=car.finish.materials.interior
    group.splice(group.indexOf(material),1)
    material.dispose()
    geometry.dispose()
  }
}
