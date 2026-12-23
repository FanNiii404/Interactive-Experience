import test from 'node:test'
import assert from 'node:assert/strict'
import {createVehicleManager} from '../src/vehicle/manager.js'
import {createVehicleCache,retainResources} from '../src/vehicle/cache.js'
import {HUAYRA} from '../src/vehicle/registry.js'
import {Group,Mesh,BoxGeometry,MeshStandardMaterial,Texture} from 'three'

const tick=()=>new Promise(resolve=>setImmediate(resolve))
function fixture(limit=1){
  const loads=[],disposals=[],log=[],gates={}
  const registry={get(id){if(id==='unknown')throw new RangeError('unknown');return {id}},list:()=>[]}
  let display
  const host={
    notify(type,e){log.push([type,e.id,e.progress])},
    replace(car){if(car.config.id==='invalid')throw new Error('invalid fit');display=car}
  }
  const load=async (config,progress)=>{
    const {id}=config
    loads.push(id)
    if(id.startsWith('delay'))await new Promise(resolve=>{gates[id]=resolve})
    if(id==='bad')throw Error('missing asset')
    progress(.55)
    return {config,root:{id},dispose(){disposals.push(id)}}
  }
  const manager=createVehicleManager(host,{load,registry,limit})
  return {manager,loads,disposals,log,gates,display:()=>display,
    start:()=>manager.start(car=>()=>{display=car})}
}
test('preload deduplication, active lease, capacity and event order',async()=>{
  const {manager:m,start,log,loads,disposals}=fixture()
  const first=await start()
  assert.deepEqual(log.map(e=>e[0]),['start','progress','progress','change','progress','complete'])
  assert.equal(first.id,HUAYRA.id)
  assert.equal(m.unload(first.id),false)
  const p=m.preload('test')
  assert.equal(m.preload('test'),p)
  await Promise.all([p,m.switchVehicle('test')])
  assert.deepEqual(loads,[first.id,'test'])
  assert.deepEqual(m.info().idle,[first.id])
  await m.preload('other')
  assert.deepEqual(disposals,[first.id])
  assert.equal(m.unload('other'),true)
  assert.equal(m.unload('other'),false)
  m.dispose();m.dispose()
  assert.deepEqual(disposals,[first.id,'other','test'])
})
test('newest choice wins, current choice also invalidates older requests',async()=>{
  const {manager:m,start,gates,display}=fixture(0)
  await start()
  for(const target of ['new','new']) {
    const pending=m.switchVehicle('delay')
    await tick()
    await m.switchVehicle(target)
    gates.delay()
    await assert.rejects(pending,{name:'AbortError'})
    assert.equal(display().config.id,target)
    assert.deepEqual(m.info().idle,[])
  }
  m.dispose()
})
test('asset, validation and attachment failures keep active state',async()=>{
  const {manager:m,start,display,log}=fixture()
  await start()
  const old=display()
  for(const id of ['bad','unknown','invalid']) {
    await assert.rejects(m.switchVehicle(id))
    assert.equal(display(),old)
    assert.equal(m.info().active,old.config.id)
    assert.equal(log.at(-1)[0],'error')
  }
  m.dispose()
})
test('late resolution after teardown cannot emit or retain a car',async()=>{
  const {manager:m,start,log,gates,disposals}=fixture()
  await start()
  const pending=m.switchVehicle('delay')
  await tick()
  m.dispose()
  const count=log.length
  gates.delay()
  await assert.rejects(pending,{name:'AbortError'})
  assert.equal(log.length,count)
  assert.deepEqual(disposals,[HUAYRA.id,'delay'])
  assert.throws(()=>createVehicleCache(()=>{},-1))
})
test('shared geometry, material and maps survive until their last owner releases',()=>{
  const geometry=new BoxGeometry(),map=new Texture(),material=new MeshStandardMaterial({map})
  const roots=[new Group(),new Group()]
  let count=0
  for(const item of [geometry,map,material])item.addEventListener('dispose',()=>count++)
  const [a,b]=roots.map(root=>{root.add(new Mesh(geometry,[material,material]));return retainResources([root])})
  a();a();assert.equal(count,0)
  b();b();assert.equal(count,3)
})
