import {LoadingManager} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import {fairPanels} from './surface.js'
import {addBay} from './bay.js'
import {addHardware} from './hardware.js'
import {addGlass} from './dials.js'
import {addSeats} from './seat.js'
import {createMaterials} from '../materials/index.js'
import {createGenericFinish} from '../materials/generic.js'
import {adaptVehicle} from './adapter.js'
import {HUAYRA} from './registry.js'
import {retainResources} from './cache.js'

function localResource(url) {
  const resolved=new URL(url,document.baseURI)
  if(resolved.protocol!=='data:' && resolved.origin!==location.origin)
    throw new Error('Expected local vehicle resources')
  return resolved.href
}

// Prepare a complete detached instance. Never edit the active scene on a
// failed parse or a late completion. Keep ownership of source GLTF materials.
export async function loadVehicle(config=HUAYRA,progress=()=>{},signal=new AbortController().signal) {
  signal.throwIfAborted()
  const path=localResource(import.meta.env.BASE_URL+config.model)
  const response=await fetch(path,{signal,mode:'same-origin'})
  if(!response.ok)throw new Error('Cannot load '+config.id+' ('+response.status+')')
  const manager=new LoadingManager().setURLModifier(localResource)
  const loader=new GLTFLoader(manager).setMeshoptDecoder(MeshoptDecoder)
  const gltf=await loader.parseAsync(await response.arrayBuffer(),new URL('.',path).href)
  const root=gltf.scene
  const release=retainResources(gltf.scenes)
  let disposed=false,car
  function dispose() {
    if(disposed)return
    disposed=true
    root.removeFromParent()
    for(const free of car?.details.splice(0)??[])free()
    car?.finish?.dispose()
    release()
  }
  try {
    signal.throwIfAborted()
    car={...adaptVehicle(root,config),details:[],dispose}
    progress(.55)
    signal.throwIfAborted()
    if(config.id===HUAYRA.id) {
      root.name='Pagani Huayra • 2014'
      for(const mesh of car.meshes)if(mesh.name==='Paint')mesh.userData.panelNormals=fairPanels(mesh.geometry)
      car.finish=await createMaterials(root)
      for(const add of [addSeats,addGlass,addHardware,addBay])car.details.push(add(car))
    } else {
      car.finish=await createGenericFinish(car)
    }
    signal.throwIfAborted()
    progress(.85)
    return car
  } catch(error) {dispose();throw error}
}
