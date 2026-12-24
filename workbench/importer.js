import { Box3, Group, LoadingManager, MeshPhysicalMaterial, Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { OBJLoader } from 'three/addons/loaders/OBJLoader.js'
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js'
import { loadVehicle } from './coreapp/vehicle/load.js'
import { adaptVehicle } from './coreapp/vehicle/adapter.js'
import { retainResources } from './coreapp/vehicle/cache.js'
import { createGenericFinish } from './coreapp/materials/generic.js'

const external = '模型引用了外部资源，请将贴图和几何数据嵌入文件。'
const internal = url => /^(?:blob|data):/i.test(url)
class ImportError extends Error {}
let serial=0

// Verify URI dependencies before invoking the decoder. GLTFLoader can
// otherwise downgrade a missing texture to a warning and return a bare mesh.
function checkContainer(buffer) {
  const view = new DataView(buffer)
  const binary = view.getUint32(0,true)===0x46546c67
  const json = binary ? new Uint8Array(buffer,20,view.getUint32(12,true)) : new Uint8Array(buffer)
  const document = JSON.parse(new TextDecoder().decode(json).replace(/\x00+$/,''))
  for (const source of [...(document.buffers||[]),...(document.images||[])]) {
    if (source.uri!=null && !internal(source.uri)) throw new ImportError(external)
  }
  if (document.extensionsRequired?.includes('KHR_draco_mesh_compression')) {
    throw new ImportError('请导出未使用 Draco 压缩的 GLB，或改用 Meshopt。')
  }
}

function orient(root, model) {
  const pose = new Group()
  pose.add(model)
  root.add(pose)
  root.updateMatrixWorld(true)
  const size = new Box3().setFromObject(model).getSize(new Vector3())
  if (!size.toArray().every(n=>Number.isFinite(n) && n>0)) throw new ImportError('文件里没有可展示的立体车模。')
  // Most glTF models are Y-up. CAD and OBJ exports often use Z-up.
  if (size.z<Math.min(size.x,size.y)*.92) pose.rotation.x=-Math.PI/2
  else if (size.x<Math.min(size.y,size.z)*.92) pose.rotation.z=Math.PI/2
  root.updateMatrixWorld(true)
  const box = new Box3().setFromObject(model)
  box.getSize(size)
  const axis=size.x>size.z?'x':'z'
  const middle=box.getCenter(new Vector3())[axis]
  let vote=0
  model.traverseVisible(node=>{
    if (!node.isMesh) return
    const names=[node.name,...[node.material].flat().map(m=>m?.name)].join(' ')
    const front=/head.?light|head.?lamp|front|车头|前灯/i.test(names)
    const rear=/tail.?light|tail.?lamp|rear|exhaust|trunk|车尾|尾灯|排气/i.test(names)
    if (front===rear) return
    const center = new Box3().setFromObject(node).getCenter(new Vector3())
    vote+=(center[axis]-middle)*(front?1:-1)
  })
  const yaw = axis==='x' ? -Math.PI/2 : 0
  pose.rotateOnWorldAxis(new Vector3(0,1,0),yaw + (vote < 0 ? Math.PI : 0))
  // One neutral studio scale for metre, centimetre and millimetre assets.
  pose.scale.setScalar(4.608/size[axis])
  root.updateMatrixWorld(true)
}

function paintSlots(root) {
  const slots=[]
  const skip=/glass|window|wheel|tire|tyre|brake|seat|rubber|interior|trim|leather|chrome|exhaust|lamp|rim|轮胎|车窗|玻璃|内饰/i
  const explicit=/paint|car.?colou?r|车漆|车身漆|body.?colou?r/i
  const body=/body|bonnet|hood|door|bumper|fender|trunk|shell|carrosserie|车身|车门|引擎盖/i
  let count=0
  root.traverseVisible(node=>{
    if (!node.isMesh) return
    const geo=node.geometry
    if(!geo.getAttribute('position')?.count) throw new ImportError('车模中缺少顶点数据。')
    if (!geo.getAttribute('normal')) geo.computeVertexNormals()
    const original=node.name
    node.name='LocalMesh_'+(++count)
    node.userData.sourceName=original
    const size=new Box3().setFromObject(node).getSize(new Vector3())
    const span=size.x*size.y + size.y*size.z + size.z*size.x
    const multi=Array.isArray(node.material)
    for(const [slot,m] of [node.material].flat().entries()){
      if(!m?.color?.isColor) continue
      const names=original+' '+m.name
      const faces = multi ? geo.groups.reduce((n,g)=>n+(g.materialIndex===slot?g.count:0),0) : geo.index?.count??geo.getAttribute('position').count
      if(!faces) continue
      const priority=skip.test(names)||m.opacity<.5 ? 0 : explicit.test(names) ? 3 : body.test(names) ? 2 : 1
      slots.push({node:node.name,slot,priority,size:span*Math.sqrt(faces)})
    }
  })
  if(!slots.length) throw new ImportError('文件中没有可用的车身网格。')
  slots.sort((a,b)=>b.priority-a.priority||b.size-a.size)
  const best=slots[0]
  return slots.filter(s=>s===best || best.priority>=2 && s.priority===best.priority).map(({node,slot})=>({node,slot}))
}

// The host owns only the completed detached vehicle. No partially loaded
// file can displace the current model or retain its shaders and textures.
export async function parseModel(file) {
  const ext = file?.name?.split('.').pop()?.toLowerCase()
  if (!['glb','gltf','obj','fbx'].includes(ext)) throw new ImportError('支持 GLB、内嵌 glTF、OBJ 和 FBX 单文件。')
  if (!file.size) throw new ImportError('文件为空，请重新选择。')
  let release, car, disposed=false, blocked=false
  const blobs=new Set(), bitmaps=new Set(), finishes=[]
  const manager=new LoadingManager().setURLModifier(url=>{
    if(!internal(url)) {blocked=true;throw new ImportError(external)}
    if(ext==='fbx' && url.startsWith('blob:')) blobs.add(url)
    return url
  })
  function dispose(){
    if (disposed) return
    disposed=true
    car?.root.removeFromParent()
    for(const free of car?.details.splice(0)??[])free()
    car?.finish?.dispose()
    for(const m of finishes) m.dispose()
    release?.()
    for(const bitmap of bitmaps) bitmap.close()
    for(const url of blobs) URL.revokeObjectURL(url)
  }
  try {
    const bytes=await file.arrayBuffer()
    // The supplied GLB stores its PBR atlases separately. Reuse the bundled
    // finish only for an exact export of this car, never just a matching name.
    if(ext==='glb' && typeof window.bytes==='function' && typeof window.asset==='function'){
      const stockPath='models/pagani/huayra.glb'
      const stock=new Uint8Array(window.bytes(stockPath))
      const candidate=new Uint8Array(bytes)
      if(stock.length===candidate.length && stock.every((v,i)=>candidate[i]===v)){
        const instance=await loadVehicle()
        instance.finish.setCarColor('#fbfaf6',0)
        instance.finish.setLightsEnabled(false)
        instance.config=Object.freeze({...instance.config,id:'local-'+(++serial)})
        return instance
      }
    }
    let model, scenes
    if(ext==='obj') model=new OBJLoader(manager).parse(new TextDecoder().decode(bytes))
    else if(ext==='fbx') model=new FBXLoader(manager).parse(bytes,'')
    else {
      checkContainer(bytes)
      const asset=await new GLTFLoader(manager).setMeshoptDecoder(MeshoptDecoder).parseAsync(bytes,'')
      model=asset.scene
      scenes=asset.scenes
    }
    release=retainResources(scenes??[model])
    const unwanted=[]
    for(const scene of scenes??[model]) scene.traverse(obj=>{
      if(obj.isCamera || obj.isLight)unwanted.push(obj)
      for(const m of [obj.material].flat())if(m){
        for(const map of Object.values(m)) if(map?.isTexture && map.image?.close)bitmaps.add(map.image)
      }
    })
    for(const obj of unwanted)obj.removeFromParent()
    if(blocked)throw new ImportError(external)
    const name=file.name.replace(/\.[^.]+$/,'').trim()||'本地车模'
    const root=new Group()
    root.name=name
    orient(root,model)
    const paint=paintSlots(root)
    const config={schemaVersion:1,id:'local-'+(++serial),brand:'本地',name,model:'local/model.glb',
      materials:{paint},features:{paint:true}}
    car={...adaptVehicle(root,config),details:[],dispose}
    // Keep the public root at the origin for turntable and driving transforms.
    root.children[0].position.add(root.position)
    root.position.set(0,0,0)
    root.updateMatrixWorld(true)
    car.finish=await createGenericFinish(car)
    // OBJ and FBX typically provide a Phong surface. Add a clear-coated
    // finish to those panels while preserving the embedded image maps.
    if(ext==='obj'||ext==='fbx'){
      const converted=new Map()
      for(const {mesh,materialIndex,material} of car.parts.paint){
        if(material.isMeshStandardMaterial) continue
        if(!converted.has(material)){
          const finish=new MeshPhysicalMaterial({color:material.color, map:material.map??null,
            normalMap:material.normalMap??null, vertexColors:material.vertexColors,
            roughness:.33,metalness:.37,clearcoat:.85,clearcoatRoughness:.18,side:material.side})
          finish.userData.group='paint'
          finish.color=material.color
          converted.set(material,finish)
          finishes.push(finish)
        }
        if(Array.isArray(mesh.material))mesh.material[materialIndex]=converted.get(material)
        else mesh.material=converted.get(material)
      }
      car.finish.materials.paint=car.finish.materials.paint.map(m=>converted.get(m)??m)
    }
    return car
  } catch(error) {
    dispose()
    if(blocked)throw new ImportError(external)
    if(error instanceof ImportError)throw error
    throw new ImportError('无法读取车模，请检查文件格式和内嵌资源。')
  }
}
