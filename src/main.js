import {addBay} from "./vehicle/bay.js"
import {addHardware} from "./vehicle/hardware.js"
import {addGlass} from './vehicle/dials.js'
import {addSeats} from './vehicle/seat.js'
import { createContext } from './engine/context.js'
import { startRuntime } from './engine/runtime.js'
import { createPlatform } from './core/platform.js'
import { loadVehicle } from './vehicle/load.js'
import { createMaterials } from './materials/index.js'
import { createCameraRig } from './camera/index.js'
import { createStudio } from './lighting/index.js'

const canvas=document.querySelector('#stage')
const message=document.querySelector('output')
let host, context, stop, disposed=false
export let api

export function dispose() {
  if (disposed) return
  disposed=true
  window.removeEventListener('pagehide',pageHide)
  stop?.()
  host?.dispose()
  context?.renderer.dispose()
  if (window.pagani===api) delete window.pagani
}

async function boot(){
  context=createContext(canvas)
  host=createPlatform(context,dispose)
  api=host.api
  window.pagani=api
  if(import.meta.env.DEV && new URLSearchParams(location.search).has('inspect')) return
  const car=await loadVehicle()
  if(disposed) return car.dispose()
  let studio
  try {
    car.finish=await createMaterials(car.root)
    if(disposed) return car.dispose()
    car.details.push(addSeats(car))
    car.details.push(addGlass(car))
    car.details.push(addHardware(car))
    car.details.push(addBay(car))
    studio=await createStudio(context,car)
    if(disposed) { car.dispose(); studio.dispose(); return }
  } catch(error) {
    car.dispose()
    throw error
  }
  context.scene.add(car.root)
  const rig=createCameraRig(context.camera,canvas)
  rig.resize(canvas.clientWidth,canvas.clientHeight)
  performance.mark('vehicle-ready')
  host.attach(car,rig,studio)
  if (disposed) return
  stop=startRuntime(context,host,rig,studio)
}
boot().catch(error=>{
  console.error(error)
  message.hidden=false
  message.textContent='无法加载车辆。'+error.message
  dispose()
})
function pageHide(e){ if (!e.persisted) dispose() }
window.addEventListener('pagehide',pageHide)
if (import.meta.hot) import.meta.hot.dispose(dispose)
