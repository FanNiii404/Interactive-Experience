import {catalog} from './catalog.js'
import {HUAYRA} from './registry.js'
import {aborted,createVehicleCache} from './cache.js'
import {loadVehicle} from './load.js'

// The current vehicle owns one lease until the last change listener returns.
// Only the latest switch can commit. Preloading never changes the active ID.
export function createVehicleManager(host,{registry=catalog,load=loadVehicle,limit=1}={}) {
  const cache=createVehicleCache(load,limit)
  const preloads=new Map()
  let current,serial=0,closed=false
  const id=()=>current?.car.config.id??null
  function check(){if(closed)throw aborted()}
  function events(vehicleId,operation) {
    const base={id:vehicleId,previousId:id(),operation}
    return (name,data={})=>{if(!closed)host.notify(name,Object.freeze({...base,...data}))}
  }
  async function activate(vehicleId,initialise) {
    check()
    if(!initialise&&!current)throw new Error('Wait for onVehicleReady()')
    const token=++serial
    if(current && id()===vehicleId)return current.car.root
    const send=events(vehicleId,initialise?'initial':'switch')
    let lease
    const ensure=()=>{if(closed||token!==serial)throw aborted()}
    try {
      const config=registry.get(vehicleId)
      send('start')
      send('progress',{progress:0})
      ensure()
      lease=cache.acquire(config,progress=>{
        if(token===serial)send('progress',{progress})
      })
      const car=await lease.ready
      ensure()
      let attach
      if(initialise)attach=await initialise(car)
      ensure()
      const previous=current
      current={lease,car}
      try {
        if(attach)attach()
        else host.replace(car)
      } catch(error) {current=previous;throw error}
      lease=null
      send('change',{root:car.root,previousRoot:previous?.car.root??null})
      previous?.lease.release()
      send('progress',{progress:1})
      send('complete',{root:car.root})
      return car.root
    } catch(cause) {
      lease?.release()
      const error=closed||token!==serial?aborted():cause
      send('error',{error})
      throw error
    }
  }
  function preload(vehicleId) {
    if(closed)return Promise.reject(aborted())
    if(preloads.has(vehicleId))return preloads.get(vehicleId)
    const send=events(vehicleId,'preload')
    const job=Promise.resolve().then(async()=>{
      check()
      let lease
      try {
        const config=registry.get(vehicleId)
        send('start')
        send('progress',{progress:0})
        lease=cache.acquire(config,progress=>send('progress',{progress}))
        await lease.ready
        check()
        send('progress',{progress:1})
        send('complete')
        return config
      } catch(error){send('error',{error});throw error}
      finally {lease?.release()}
    }).finally(()=>preloads.delete(vehicleId))
    preloads.set(vehicleId,job)
    return job
  }
  return {
    start:initialise=>activate(HUAYRA.id,initialise),
    switchVehicle:vehicleId=>activate(vehicleId),
    preload,list:registry.list,
    unload:vehicleId=>cache.unload(vehicleId),
    info:()=>({active:id(),...cache.info()}),
    dispose(){closed=true;serial++;cache.dispose();current=null;preloads.clear()}
  }
}
