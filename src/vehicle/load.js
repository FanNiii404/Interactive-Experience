import { fairPanels } from './surface.js'
import { Box3, Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'

export async function loadVehicle() {
  const path = import.meta.env.BASE_URL + 'models/pagani/'
  const [gltf, data] = await Promise.all([
    new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(path + 'huayra.glb'),
    fetch(path + 'vehicle.json').then(r => {
      if (!r.ok) throw new Error('Missing wheel coordinates')
      return r.json()
    })
  ])
  const root = gltf.scene
  root.name = 'Pagani Huayra • 2014'
  root.updateMatrixWorld(true)
  const meshes = [], geometries = new Set(), originals = new Set()
  root.traverse(obj => {
    if (!obj.isMesh) return
    meshes.push(obj)
    if (obj.name === "Paint") obj.userData.panelNormals = fairPanels(obj.geometry)
    geometries.add(obj.geometry)
    originals.add(obj.material)
  })
  const bounds = new Box3().setFromObject(root, true)
  const wheels = Object.fromEntries(Object.entries(data.wheels).map(([k,v]) => [k,new Vector3(...v)]))
  let disposed=false
  return {
    root, wheels, meshes, bounds, details:[],
    dispose() {
      if(disposed)return
      disposed=true
      root.removeFromParent()
      for (const release of this.details.splice(0)) release()
      this.finish?.dispose()
      geometries.forEach(g => g.dispose())
      originals.forEach(m => m.dispose())
    }
  }
}
