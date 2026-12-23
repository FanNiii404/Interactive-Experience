import test from 'node:test'
import assert from 'node:assert/strict'
import { Box3, Vector3 } from 'three'
import { createPlatform } from '../src/core/platform.js'

function fixture() {
  const events=[]
  const host=createPlatform({},()=>host.dispose())
  const car={
    root:{},wheels:{frontLeft:new Vector3(1,2,3)},bounds:new Box3(),meshes:[{}],
    finish:{update(){},materials:{},setWrap(){},setCarColor(){},setLook(){}},
    dispose(){events.push('car')}
  }
  const rig={fit(){events.push('fit')},setCameraPreset(n){events.push(n)},update(){},dispose(){events.push('rig')}}
  const attach=()=>host.attach(car,rig)
  return {events,host,api:host.api,car,attach}
}
test('early chapter, readiness, copies and cancellation',()=>{
  const {host,api,events,car,attach}=fixture()
  assert.equal(api.getVehicle(),null)
  assert.throws(()=>api.setCarColor('#aaa'),/onVehicleReady/)
  api.onVehicleReady(()=>events.push('cancelled'))()
  api.onVehicleReady(root=>events.push(root===car.root))
  const off=api.onChapterChange((n,p)=>events.push([n,p]))
  api.setChapter('radar')
  api.setChapter('radar')
  off()
  attach()
  api.onVehicleReady(()=>events.push('late'))
  api.getVehicleBounds().min.x=5
  api.getWheelPositions().frontLeft.x=10
  api.getVehicleMeshes().pop()
  assert.equal(api.getWheelPositions().frontLeft.x,1)
  assert.equal(api.getVehicleBounds().min.x,Infinity)
  assert.equal(api.getVehicleMeshes().length,1)
  assert.deepEqual(events,[['radar','hero'],'fit','radar',true,'late'])
  assert.throws(()=>api.setChapter('__proto__'),RangeError)
  assert.throws(attach)
  host.dispose()
})
test('one clock, idempotent removal, reverse teardown and duplicate detection',()=>{
  const {api,host,events,attach}=fixture()
  attach()
  const off=api.registerUpdate((dt,elapsed)=>events.push([dt,elapsed]))
  const remove=api.registerEffect('first',{init(a){events.push(a===api)},update(dt){events.push(dt)},dispose(){events.push('end')}})
  assert.throws(()=>api.registerEffect('first',{}))
  host.update(.25)
  remove(); remove(); off()
  api.registerEffect('A',{dispose(){events.push('A')}})
  api.registerEffect('B',{dispose(){events.push('B')}})
  host.update(.25)
  assert.equal(api.getElapsedTime(),.5)
  api.dispose(); api.dispose()
  host.update(1)
  assert.deepEqual(events,['fit',true,[.25,.25],.25,'end','B','A','rig','car'])
  assert.equal(api.getVehicle(),null)
})
test('releases failed registration before reusing its name',()=>{
  const {api,events}=fixture()
  assert.throws(()=>api.registerEffect('failed',{init(){throw new Error('bad init')},dispose(){events.push('disposed')}}))
  api.registerEffect('failed',{})()
  assert.deepEqual(events,['disposed'])
})
