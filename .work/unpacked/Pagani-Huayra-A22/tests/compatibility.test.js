import assert from 'node:assert/strict'
import test from 'node:test'
import { createPlatform } from '../src/core/platform.js'
import { CAMERA_PRESETS } from '../src/camera/index.js'
import { PALETTE } from '../src/materials/finish.js'
import { CHAPTERS } from '../src/shared/chapters.js'
import { existsSync, readFileSync } from 'node:fs'

const core='getScene getRenderer getCamera getVehicle getVehicleBounds getVehicleMeshes getWheelPositions getVehicleMaterials setCarColor setWrap setChapter setCameraPreset setControlsEnabled registerUpdate registerEffect onVehicleReady onChapterChange'.split(' ')
test('c079255 facade, controls and studio API remain available before first model',()=>{
  const context={scene:{},renderer:{},camera:{}}
  const host=createPlatform(context)
  const {api}=host
  for(const name of [...core,'getLook','setLook','getChapter','getElapsedTime','setLightingPreset','dispose'])
    assert.equal(typeof api[name],'function',name)
  assert.equal(api.getScene(),context.scene)
  assert.equal(api.getRenderer(),context.renderer)
  assert.equal(api.getCamera(),context.camera)
  assert.equal(api.getVehicle(),null)
  assert.deepEqual(api.getVehicleMeshes(),[])
  for(const get of ['getVehicleBounds','getWheelPositions','getVehicleMaterials']) assert.equal(api[get](),null)
  assert.deepEqual(CHAPTERS,{hero:'side',dimensions:'dimensions',aerodynamics:'aerodynamics',radar:'radar'})
  assert.equal(api.getChapter(),'hero')
  assert.equal(api.getLook(),'A')
  assert.throws(()=>api.setWrap(null),/onVehicleReady/)
  const release=api.registerUpdate(()=>{})
  assert.equal(typeof release,'function')
  release();release()
  host.dispose()
})
test('20 original preset identifiers, palettes, film and historic evidence',()=>{
  for(const preset of 'side frontLeft frontRight front rear rear45 top low reflection dimensions aerodynamics radar radarTop radarWide paint carbon exhaust wheel glass headlight'.split(' '))
    assert.ok(CAMERA_PRESETS.includes(preset),preset)
  for(const key of 'cyan olive silver mauve pink orange yellow'.split(' ')) assert.ok(Object.hasOwn(PALETTE,key))
  for(const k of [1,2])assert.ok(existsSync('public/textures/vehicle/wrap'+k+'.svg'))
  const {manifest}=JSON.parse(readFileSync('reference/captures.json'))
  assert.equal(manifest.length,69)
  for(const {output} of manifest) assert.ok(existsSync('reference/'+output))
})
test('removed updates and destroyed hosts cannot reactivate',()=>{
  const host=createPlatform({})
  const api=host.api
  let calls=0
  const remove=api.registerUpdate(()=>{late();remove()})
  const late=api.registerUpdate(()=>calls++)
  host.update(.01)
  host.dispose()
  assert.equal(calls,0)
  for(const key of ['registerUpdate','onChapterChange','onVehicleReady','onCameraTransition','onVehicleLoadProgress'])
    assert.throws(()=>api[key](()=>{}),/disposed/)
})
test('shutdown inside a module or frame prevents later updates',()=>{
  for (const duringInit of [true,false]){
    const host=createPlatform({},()=>host.dispose())
    let ticks=0,ends=0
    const off=host.api.registerEffect('self',{
      init(a){if(duringInit)a.dispose()},
      update(){host.api.dispose()},
      dispose(){ends++}
    })
    if(!duringInit)host.api.registerUpdate(()=>ticks++)
    host.update(.016)
    off()
    assert.deepEqual([ticks,ends],[0,1])
  }
})
