import test from 'node:test'
import assert from 'node:assert/strict'
import { BoxGeometry, Group, Mesh, MeshPhysicalMaterial, MeshStandardMaterial, Texture, TextureLoader } from 'three'
import { adaptVehicle } from '../src/vehicle/adapter.js'
import { createGenericFinish } from '../src/materials/generic.js'

function fixture(overrides = {}) {
  const root = new Group(), albedo = new Texture()
  const source = new MeshPhysicalMaterial({ map: albedo, color: 0x003322, roughness: .42, clearcoat: .75 })
  const lamp = new MeshStandardMaterial({ emissive: 0xff3300, emissiveIntensity: 3.1 })
  const slots = [source,source,lamp,source,source,source]
  const panel = new Mesh(new BoxGeometry(), slots)
  const second = new Mesh(new BoxGeometry(), source)
  const unmapped = new Mesh(new BoxGeometry(), slots)
  panel.name = 'Panel'
  second.name = 'Second'
  root.add(panel,second,unmapped)
  const car = adaptVehicle(root, {
    schemaVersion: 1, id: 'fixture', name: 'Fixture', brand: 'Test', model: 'fixture.glb',
    materials: {
      paint: [{node:'Panel',slot:0},{node:'Second'}], carbonFiber:[{node:'Panel',slot:1}],
      headlight: [{node:'Panel',slot:2}], windshield:[{node:'Panel',slot:3}],
    },
    features: {paint:true,wrap:true,lights:true}, paints: {custom:'#FF1122'}, ...overrides,
  })
  return { car, panel, source, lamp, albedo, slots, second, unmapped }
}

test('generic GLTF keeps PBR inputs, isolates mapped slots and preserves borrowed resources', async () => {
  const {car,panel,source,lamp,albedo,slots,second,unmapped} = fixture()
  const finish = await createGenericFinish(car)
  const {paint,carbon,glass,lights} = finish.materials
  assert.equal(paint.length,1)
  assert.equal(paint[0],panel.material[0])
  assert.equal(second.material,paint[0])
  assert.equal(paint[0].map,albedo)
  assert.equal(paint[0].clearcoat,.75)
  assert.equal(paint[0].roughness,.42)
  assert.equal(car.parts.paint[0].material,paint[0])
  assert.notEqual(carbon[0],paint[0])
  assert.equal(panel.material[1].userData.group,'carbon')
  assert.equal(panel.material[3],glass[0])
  assert.equal(panel.material[4],source)
  assert.equal(unmapped.material,slots)
  assert.equal(unmapped.material[0],source)
  assert.equal(source.userData.group,undefined)
  const external = new Texture()
  let borrowed = 0, owned = 0
  for (const asset of [external,albedo,lamp,source]) asset.addEventListener('dispose',()=>borrowed++)
  for (const mat of Object.values(finish.materials).flat()) mat.addEventListener('dispose',()=>owned++)
  finish.setWrap(external)
  finish.setCarColor('custom', 1)
  finish.update(.5)
  assert.notEqual(paint[0].color.getHex(),source.color.getHex())
  assert.notEqual(paint[0].color.getHex(),0xff1122)
  finish.update(.5)
  assert.equal(paint[0].color.getHex(),0xff1122)
  assert.equal(carbon[0].color.getHex(),0x003322)
  finish.setLightsEnabled(false)
  assert.equal(lights[0].emissiveIntensity,0)
  assert.equal(lamp.emissiveIntensity,3.1)
  finish.setLightsEnabled(true)
  assert.equal(lights[0].emissiveIntensity,3.1)
  assert.throws(()=>finish.setWrap('absent'), TypeError)
  assert.throws(()=>finish.setCarColor('absent'), TypeError)
  assert.throws(()=>finish.setCarColor('custom', -1), RangeError)
  finish.dispose()
  finish.dispose()
  assert.equal(owned,4)
  assert.equal(borrowed,0)
  assert.equal(panel.material,slots)
  assert.equal(second.material,source)
})

test('generic features without suitable materials are disabled', async () => {
  const {car} = fixture({ features:{lights:true}, materials:{lights:[{node:'Second'}]} })
  const finish = await createGenericFinish(car)
  assert.equal(car.features.lights,false)
  assert.equal(finish.getLightsEnabled(),false)
  assert.throws(()=>finish.setLightsEnabled(true),RangeError)
  assert.throws(()=>finish.setCarColor('custom'),RangeError)
  assert.throws(()=>finish.setWrap(null),RangeError)
  finish.dispose()
})

test('generic wrap aliases share a load and failed preparation unwinds its own resources', async t => {
  const loads = [], disposed = []
  t.mock.method(TextureLoader.prototype, 'loadAsync', async path => {
    loads.push(path)
    if (path === 'bad.png') throw Error('decode error')
    const tex = new Texture()
    tex.addEventListener('dispose',()=>disposed.push(path))
    return tex
  })
  const wraps = {first:'film.png',alias:'film.png'}
  const {car} = fixture({wraps})
  const finish = await createGenericFinish(car)
  finish.setWrap('alias')
  finish.setWrap(null)
  finish.dispose()
  assert.deepEqual(loads,['film.png'])
  assert.deepEqual(disposed,loads)
  const bad = fixture({wraps:{missing:'bad.png',...wraps}})
  await assert.rejects(createGenericFinish(bad.car),/decode error/)
  assert.equal(bad.panel.material,bad.slots)
  assert.deepEqual(disposed,['film.png','film.png'])
})
