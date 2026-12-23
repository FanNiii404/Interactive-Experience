import {createVehicleManager} from './vehicle/manager.js'
import {createPost} from './engine/post.js'
import { createContext } from './engine/context.js'
import { startRuntime } from './engine/runtime.js'
import { createPlatform } from './core/platform.js'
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
  context?.post?.dispose()
  context?.renderer.dispose()
  if (window.pagani===api) delete window.pagani
}

async function boot(){
  context=createContext(canvas)
  context.post=createPost(context)
  host=createPlatform(context,dispose)
  const vehicles=createVehicleManager(host)
  host.connect(vehicles)
  api=host.api
  window.pagani=api
  if(import.meta.env.DEV && new URLSearchParams(location.search).has('inspect')) return
  await vehicles.start(async car=>{
    const studio=await createStudio(context,car)
    if(disposed){studio.dispose();throw new DOMException('Disposed','AbortError')}
    return ()=>{
      const rig=createCameraRig(context.camera,canvas)
      rig.resize(canvas.clientWidth,canvas.clientHeight)
      context.scene.add(car.root)
      performance.mark('vehicle-ready')
      host.attach(car,rig,studio)
      if(!disposed)stop=startRuntime(context,host,rig,studio)
    }
  })
}
boot().catch(error=>{
  if(disposed)return
  console.error(error)
  message.hidden=false
  message.textContent='无法加载车辆。'+error.message
  dispose()
})
function pageHide(e){ if (!e.persisted) dispose() }
window.addEventListener('pagehide',pageHide)
if (import.meta.hot) import.meta.hot.dispose(dispose)
