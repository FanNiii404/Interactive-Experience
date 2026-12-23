import {Group,Vector3} from 'three'
import { createOverrides } from './overrides.js'
import { CHAPTERS } from '../shared/chapters.js'

function listen(list, fn) {
  if (typeof fn !== 'function') throw new TypeError('A callback is required')
  list.add(fn)
  return () => list.delete(fn)
}
function emit(list, ...args) {
  for (const fn of [...list]) {
    if(!list.has(fn))continue
    try { fn(...args) } catch (error) { console.error(error) }
  }
}

// One host owns all state. Extensions only see the frozen public facade.
export function createPlatform({scene, renderer, camera, post}, shutdown) {
  const environment=new Group()
  const signals=Object.fromEntries(['start','progress','change','complete','error'].map(name=>[name,new Set()]))
  let manager
  environment.name='C • environment'
  scene?.add?.(environment)
  const assertLive=()=>{if(destroyed)throw new Error('Experience disposed')}
  function subscribe(list,fn){assertLive();return listen(list,fn)}
  const transitions=new Set()
  const updates = new Set(), effects = new Map(), ready = new Set(), changes = new Set()
  let chapter = 'hero', vehicle, rig, studio, elapsed = 0, destroyed = false, look = 'A', paintTime = 0
  let quality='normal',level=1,details=[]
  const overrides=createOverrides(()=>studio?.invalidate())
  function needVehicle() {
    assertLive()
    if (!vehicle) throw new Error('Wait for onVehicleReady()')
    return vehicle
  }
  function registerEffect(name, effect) {
    if (destroyed) throw new Error('Experience disposed')
    if (typeof name !== 'string' || !name || effects.has(name)) throw new Error('Invalid or duplicate effect: ' + name)
    const tick = dt => effect.update?.(dt)
    const remove = () => {
      if (!effects.delete(name)) return
      updates.delete(tick)
      effect.dispose?.()
    }
    effects.set(name, remove)
    try {
      effect.init?.(api)
      if(!destroyed) updates.add(tick)
    } catch (error) { remove(); throw error }
    let active = true
    return () => { if (active) { active = false; remove() } }
  }
  const api = Object.freeze({
    getScene: () => scene, getRenderer: () => renderer, getCamera: () => camera,
    getEnvironmentGroup:()=>environment,
    getVehicleAnchors() {
      if(!vehicle)return null
      return Object.fromEntries(Object.entries(vehicle.anchors??vehicle.wheels).map(([k,v])=>[k,v.clone()]))
    },
    projectToScreen(point) {
      const v=point.clone().project(camera)
      const {left,top,width,height}=renderer.domElement.getBoundingClientRect()
      return {x:left+(v.x+1)*width/2,y:top+(1-v.y)*height/2,
        visible:Math.max(Math.abs(v.x),Math.abs(v.y),Math.abs(v.z))<=1}
    },
    getDepthInfo:()=>({near:camera.near,far:camera.far,texture:post?.getDepth()??null}),
    registerPostPass(name,pass,priority=0) {
      assertLive()
      return post.register(name,pass,priority)
    },
    onVehicleLoadStart:fn=>subscribe(signals.start,fn),
    onVehicleLoadProgress:fn=>subscribe(signals.progress,fn),
    onVehicleLoadComplete:fn=>subscribe(signals.complete,fn),
    onVehicleLoadError:fn=>subscribe(signals.error,fn),
    onVehicleChange:fn=>subscribe(signals.change,fn),
    getVehicleList:()=>manager?.list()??[],
    getCurrentVehicle:()=>api.getVehicle(),
    getCurrentVehicleId:()=>vehicle?.config?.id??null,
    getVehicleConfig:()=>vehicle?.config??null,
    getVehicleFeatures:()=>vehicle?.features??null,
    getVehicleDimensions:()=>vehicle?.dimensions??null,
    getVehicleParts:()=>vehicle?.parts??null,
    getVehiclePartByRole:role=>Object.hasOwn(vehicle?.parts??{},role)?vehicle.parts[role]:[],
    getVehicleDiagnostics:()=>vehicle?.config?{
      unresolved:[...vehicle.unresolved],missingSelectors:[...vehicle.missingSelectors],
      sphere:vehicle.sphere.clone(),minY:vehicle.bounds.min.y
    }:null,
    getVehicleCacheInfo:()=>manager?.info()??null,
    loadVehicle:id=>manager.switchVehicle(id),
    switchVehicle:id=>manager.switchVehicle(id),
    preloadVehicle:id=>manager.preload(id),
    unloadVehicle:id=>manager.unload(id),
    getVehicle: () => vehicle?.root ?? null,
    getVehicleBounds: () => vehicle?.bounds.clone() ?? null,
    getVehicleMeshes: () => vehicle ? [...vehicle.meshes] : [],
    getWheelPositions: () => vehicle ? Object.fromEntries(Object.entries(vehicle.wheels).map(([k,v])=>[k,v.clone()])) : null,
    getVehicleMaterials: () => vehicle?.finish.materials ?? null,
    getChapter: () => chapter, getElapsedTime: () => elapsed,
    overrideVehicleMaterials(groups, priority=0) {
      return overrides.apply(needVehicle().meshes,groups,priority)
    },
    getOriginalMaterial: mesh => overrides.original(mesh),
    setLightsEnabled(value) {
      needVehicle().finish.setLightsEnabled(value)
      studio?.invalidate()
    },
    getLightsEnabled:()=>needVehicle().finish.getLightsEnabled(),
    getDetailLevel:()=>level,
    getQuality:()=>quality,
    setQuality(value) {
      needVehicle().finish.setQuality(value)
      quality=value
      studio?.invalidate()
    },
    setCarColor(color, seconds=.65) {
      needVehicle().finish.setCarColor(color, seconds)
      paintTime=seconds
      studio?.invalidate()
    },
    setWrap(texture) {
      needVehicle().finish.setWrap(texture)
      paintTime=0
      studio?.invalidate()
    },
    setChapter(next) {
      assertLive()
      if (!Object.hasOwn(CHAPTERS, next)) throw new RangeError('Unknown chapter: ' + next)
      if (next === chapter) return
      const previous = chapter
      chapter = next
      rig?.setCameraPreset(CHAPTERS[next])
      studio?.setChapter(next)
      emit(changes, next, previous)
    },
    getCameraPresets:()=>rig?.getPresets()??[],
    onCameraTransition:fn=>subscribe(transitions,fn),
    setCameraPreset(name, seconds) { needVehicle(); rig.setCameraPreset(name, seconds) },
    setControlsEnabled(enabled) { needVehicle(); rig.setControlsEnabled(Boolean(enabled)) },
    registerUpdate: callback => subscribe(updates, callback),
    registerEffect,
    onVehicleReady(callback) {
      assertLive()
      if (vehicle) { callback(vehicle.root); return () => {} }
      return subscribe(ready, callback)
    },
    onChapterChange: callback => subscribe(changes, callback),
    setLook(next) {
      if (!['A','B','C','reference','studio','balanced'].includes(next)) throw new RangeError('Unknown studio look')
      needVehicle().finish.setLook(next)
      studio?.setLook(next)
      look = next
    },
    getLook: () => look,
    setLightingPreset(name) { needVehicle(); studio.setLightingPreset(name) },
    dispose: () => shutdown?.(),
  })
  return {
    api,
    connect(value){manager=value},
    notify(name,event){if(!destroyed)emit(signals[name],event)},
    replace(car) {
      const previous=needVehicle()
      car.finish.setLook(look)
      car.finish.setQuality(quality)
      // All asynchronous preparation happens off-scene. Refit synchronously
      // before notifying consumers so that they see one coherent vehicle.
      try {
        studio.setVehicle(car)
        rig.fit(car.bounds,car.wheels,car.root,car.config.camera)
      } catch(error){
        studio.setVehicle(previous)
        throw error
      }
      overrides.clear()
      previous.paintTime=paintTime
      previous.root.removeFromParent()
      scene.add(car.root)
      vehicle=car
      level=1
      details=car.meshes.filter(m=>m.userData?.detail)
      paintTime=car.paintTime??0
      studio.invalidate()
    },
    attach(car, cameraRig, lighting) {
      if (vehicle || destroyed) throw new Error('Invalid attach')
      vehicle = car
      details=car.meshes.filter(m=>m.userData?.detail)
      rig = cameraRig
      studio = lighting
      rig.onTransition?.(event=>emit(transitions,event))
      rig.fit(car.bounds, car.wheels, car.root,car.config?.camera)
      if (chapter !== 'hero') {
        rig.setCameraPreset(CHAPTERS[chapter], 0)
        studio?.setChapter(chapter)
      }
      emit(ready, car.root)
      ready.clear()
    },
    update(dt) {
      if (destroyed) return
      elapsed += dt
      rig?.update(dt)
      if (details.length) {
        // Small separate fittings only. Keep the body silhouette, wheel centres
        // and surface mesh stable for effects and annotation in every view.
        const gap=vehicle.bounds.distanceToPoint(camera.position)
        const next=gap<(level===0?1.92:1.68)?0:gap>12?2:1
        if (level!==next || details[0].visible!==(next===0)) {
          level=next
          for(const mesh of details)mesh.visible=level===0
          studio?.invalidate()
        }
      }
      vehicle?.finish.update(dt)
      if (paintTime>0) { paintTime-=dt; studio?.invalidate() }
      studio?.update(dt)
      emit(updates, dt, elapsed)
    },
    dispose() {
      if (destroyed) return
      destroyed = true
      emit(new Set([...effects.values()].reverse()))
      for(const listeners of Object.values(signals))listeners.clear()
      environment.removeFromParent()
      updates.clear()
      transitions.clear()
      changes.clear()
      ready.clear()
      overrides.clear()
      rig?.dispose()
      if(manager)manager.dispose()
      else vehicle?.dispose()
      studio?.dispose()
      details=[]
      vehicle = rig = studio = null
    }
  }
}
