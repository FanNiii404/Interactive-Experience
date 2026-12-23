export const aborted=()=>new DOMException('Vehicle request cancelled','AbortError')

// Hold a lease for each active view or in-flight consumer, including preloads.
// Capacity counts only idle entries. Unload and late completion are idempotent.
export function createVehicleCache(load,limit=1) {
  if(!Number.isSafeInteger(limit)||limit<0)throw new RangeError('Invalid idle vehicle limit')
  const entries=new Map()
  let closed=false
  const idle=()=>[...entries.values()].filter(e=>e.car&&!e.refs)
  function evict(e) {
    if(entries.get(e.id)!==e)return
    entries.delete(e.id)
    e.controller.abort()
    e.car?.dispose()
    e.listeners.clear()
  }
  function trim() {
    const candidates=idle()
    while(candidates.length>limit)evict(candidates.shift())
  }
  function acquire(config,progress) {
    if(closed)throw aborted()
    const {id}=config
    let e=entries.get(id)
    if(!e) {
      e={id,refs:0,controller:new AbortController(),listeners:new Set(),progress:0}
      entries.set(id,e)
      const report=value=>{
        e.progress=value
        for(const fn of [...e.listeners])if(e.listeners.has(fn))fn(value)
      }
      e.ready=Promise.resolve().then(()=>load(config,report,e.controller.signal)).then(car=>{
        if(e.controller.signal.aborted){car.dispose();throw aborted()}
        e.car=car
        return car
      }).catch(error=>{evict(e);throw error})
    }
    e.refs++
    if(progress){
      e.listeners.add(progress)
      if(e.progress)progress(e.progress)
    }
    let released=false
    return {
      ready:e.ready,
      release(){
        if(released)return
        released=true
        e.listeners.delete(progress)
        if(--e.refs===0 && entries.get(id)===e) {
          if(!e.car)return evict(e)
          entries.delete(id)
          entries.set(id,e)
          trim()
        }
      }
    }
  }
  return {
    acquire,
    unload(id){
      const e=entries.get(id)
      if(!e||e.refs)return false
      evict(e)
      return true
    },
    info:()=>({limit,idle:idle().map(e=>e.id),pending:[...entries.values()].filter(e=>!e.car).map(e=>e.id)}),
    dispose(){closed=true;for(const e of [...entries.values()])evict(e)}
  }
}

// Shared GLTF resources may occur in multiple subtrees, slots or cache entries.
const owners=new WeakMap()
export function retainResources(roots) {
  const resources=new Set()
  for(const root of roots)root.traverse(obj=>{
    if(obj.geometry)resources.add(obj.geometry)
    if(obj.skeleton)resources.add(obj.skeleton)
    if(obj.isInstancedMesh)resources.add(obj)
    for(const m of [obj.material].flat())if(m) {
      resources.add(m)
      for(const t of Object.values(m))if(t?.isTexture)resources.add(t)
    }
  })
  for(const r of resources)owners.set(r,(owners.get(r)??0)+1)
  return ()=>{
    for(const r of resources){
      const next=owners.get(r)-1
      if(next)owners.set(r,next)
      else{owners.delete(r);r.dispose()}
    }
    resources.clear()
  }
}
