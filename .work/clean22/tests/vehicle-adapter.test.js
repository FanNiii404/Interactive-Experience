import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { Box3, BoxGeometry, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { createVehicleRegistry, HUAYRA, validateVehicleConfig, VEHICLE_ROLES, WHEEL_ROLES } from '../src/vehicle/registry.js'
import { adaptVehicle } from '../src/vehicle/adapter.js'

const fixture = { schemaVersion: 1, id: 'fixture', brand: 'Test', name: 'Fixture', model: 'test/fixture.gltf' }
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, a + ' / ' + b)
const nearXYZ = (p, xyz) => xyz.forEach((n, i) => near(p.getComponent(i), n))
const box = (x = 2, y = 1, z = 4) => new Mesh(new BoxGeometry(x,y,z), new MeshBasicMaterial())

test('only the real Huayra is registered by default, returned data is immutable and detached', () => {
  const production = createVehicleRegistry()
  assert.deepEqual(production.list(), [HUAYRA])
  assert.equal(production.get(HUAYRA.id), HUAYRA)
  production.list().pop()
  assert.ok(production.has(HUAYRA.id))
  assert.throws(() => production.get('absent'), /Unknown vehicle/)
  assert.throws(() => production.register(HUAYRA), /Duplicate vehicle/)
  const local = createVehicleRegistry([])
  const input = { ...fixture, materials: { body: [{ node: 'shell' }] } }
  const registered = local.register(input)
  input.materials.body[0].node = 'changed'
  assert.equal(registered.materials.body[0].node, 'shell')
  assert.throws(() => { registered.materials.body[0].node = 'changed' }, TypeError)
  assert.equal(registered.features.doors, false)
  assert.equal(registered.camera.presets.length, 20)
  assert.equal(registered.dimensions.length, null)
  assert.equal(registered.license.redistribution, null)
  assert.equal(production.has(fixture.id), false)
})

test('invalid metadata and unsafe asset paths are rejected before load', () => {
  const invalid = [
    { schemaVersion: 2 }, { id: 'Bad ID' }, { brand: '' }, { name: ' ' }, { year: -1 }, { version: 7 },
    { model: '/absolute.glb' }, { model: 'https://example.com/a.glb' }, { model: 'file.obj' },
    { model: '../a.glb' }, { model: 'a/%2E%2E/a.glb' }, { thumbnail: 'C:\\photo.jpg' },
    { textures: { normal: 'a//b.png' } }, { wraps: { test: 'temp/../film.svg' } },
    { scale: 0 }, { scale: [1,2,3] }, { rotation: [0,NaN,0] }, { centerOffset: [0,0] },
    { dimensions: { width: -1 } }, { wheels: { frontLeft: [1,1,1] } }, { anchors: { x: [0,0,Infinity] } },
    { materials: { paint: [{ slot: 1 }] } }, { materials: { body: [{ node: 'body', slot: -.5 }] } },
    { materials: { trim: [{ material: 'alloy', slott: 1 }] } }, { features: { lights: 'false' } },
    { features: { paint: true } }, { features: { wrap: true } }, { paints: { red: 'red' } },
    { lod: [{ model: 'fixture.glb', distance: -2 }] }, { camera: { presets: ['side','side'] } },
    { camera: { details: { side: {} } } },
    { camera: { details: { custom: { position: [0,0,0], target: [0,0,0], fov: 50 } } } },
    { license: { status: 'verified', redistribution: 'yes' } },
    { materials: JSON.parse('{"__proto__":[]}') },
  ]
  for (const fields of invalid) assert.throws(() => validateVehicleConfig({ ...fixture, ...fields }), /Vehicle config/)
  const cycle = { ...fixture }
  cycle.extra = cycle
  assert.throws(() => validateVehicleConfig(cycle), /acyclic/)
})

test('actual GLB preserves exact transforms, measured wheel positions and all source slots', async () => {
  const { model, textures, wraps } = HUAYRA
  for (const path of [model, ...Object.values(textures), ...Object.values(wraps)]) {
    assert.ok(existsSync('public/' + path), path)
  }
  const bytes = Uint8Array.from(readFileSync('public/' + model)).buffer
  const { scene } = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(bytes, '')
  const metadata = JSON.parse(readFileSync('public/models/pagani/vehicle.json'))
  const car = adaptVehicle(scene, HUAYRA)
  assert.equal(car.config, HUAYRA)
  assert.ok(scene.matrix.equals(new Matrix4()))
  assert.equal(car.meshes.length, 24)
  assert.equal(HUAYRA.camera.presets.length, 38)
  assert.ok(HUAYRA.camera.details.cockpit.interior)
  assert.equal(Object.keys(textures).length, 21)
  assert.equal(Object.keys(wraps).length, 2)
  assert.equal(new Set(Object.values(car.parts).flat().map(slot => slot.mesh)).size, car.meshes.length)
  for (const name of VEHICLE_ROLES) assert.ok(Object.isFrozen(car.parts[name]), name)
  assert.deepEqual(car.missingSelectors, [])
  assert.equal(car.parts.paint[0].mesh.name, 'Paint')
  assert.equal(car.parts.brakeCaliper.length, 3)
  for (const role of ['wheelFL','windshield','doorLeft','seatDriver','dashboard']) {
    assert.ok(car.unresolved.includes(role))
    assert.ok(car.anchors[role]?.isVector3)
  }
  assert.deepEqual(car.features, HUAYRA.features)
  for (const [key, value] of Object.entries(HUAYRA.dimensions)) near(car.dimensions[key], value)
  for (const [key, xyz] of Object.entries(metadata.wheels)) nearXYZ(car.wheels[key], xyz)
  nearXYZ(car.bounds.min, metadata.bounds[0])
  nearXYZ(car.bounds.max, metadata.bounds[1])
  assert.ok(car.bounds.equals(new Box3().setFromObject(scene, true)))
  scene.traverse(mesh => {
    if (mesh.isMesh) { mesh.geometry.dispose(); mesh.material.dispose() }
  })
})

test('group ancestry, multiple meshes, repeated slots, deliberate overrides and live materials', () => {
  const root = new Group(), node = new Group()
  node.name = 'Assembly'
  const panel = box()
  panel.name = 'Panel'
  const blue = new MeshBasicMaterial(), glass = new MeshBasicMaterial()
  blue.name = 'Blue'
  glass.name = 'Laminated'
  panel.material = [blue, glass]
  for (const group of panel.geometry.groups) group.materialIndex = group.materialIndex === 0 ? 1 : 0
  const lower = box(1,.1,2)
  lower.material = blue
  node.add(panel, lower)
  root.add(node)
  const car = adaptVehicle(root, {
    ...fixture, features: { paint: true, wrap: true },
    materials: {
      body: [{ node: 'Assembly' }], paint: [{ material: 'Blue' }, { node: 'Panel', slot: 0 }],
      glass: [{ node: 'Panel', slot: 1, material: 'Laminated' }], hood: [{ node: 'Missing' }],
    },
  })
  assert.equal(car.parts.body.length, 3)
  assert.equal(car.parts.paint.length, 2)
  assert.equal(car.parts.glass.length, 1)
  assert.equal(car.parts.glass[0].materialIndex, 1)
  assert.equal(car.parts.glass[0].material, glass)
  nearXYZ(car.anchors.glass, [1,.5,0])
  const replacement = new MeshBasicMaterial()
  panel.material[1] = replacement
  assert.equal(car.parts.glass[0].material, replacement)
  assert.throws(() => car.parts.body.pop(), TypeError)
  assert.deepEqual(car.missingSelectors, [{ role: 'hood', node: 'Missing' }])
  assert.ok(car.features.wrap)
  assert.equal(car.dimensions.wheelbase, null)
  assert.deepEqual(car.wheels, {})
})

test('rotation, unit conversion and centre correction also transform wheel centres and annotations', () => {
  const root = new Group(), shell = box(400,100,200)
  shell.position.set(500,150,200)
  root.add(shell)
  const car = adaptVehicle(root, {
    ...fixture, scale: .01, rotation: [0,Math.PI/2,0], centerOffset: [.3,0,.25],
    wheels: {
      frontLeft: [370,130,280], frontRight: [370,130,120],
      rearLeft: [630,130,280], rearRight: [630,130,120],
    },
    anchors: { nose: [300,150,200] },
  })
  nearXYZ(car.bounds.min, [-.7,0,-1.75])
  nearXYZ(car.center, [.3,.5,.25])
  nearXYZ(car.anchors.ground, [.3,0,.25])
  nearXYZ(car.anchors.nose, [.3,.5,2.25])
  nearXYZ(car.wheels.frontLeft, [1.1,.3,1.55])
  near(car.dimensions.wheelbase, 2.6)
  near(car.sphere.radius, Math.sqrt(21)/2)
  nearXYZ(new Box3().setFromObject(root,true).min, car.bounds.min.toArray())
})

test('only four independently mapped wheels permit inferred wheel positions', () => {
  const root = new Group(), materials = {}
  root.add(box(2,1.9,5))
  for (const [key, role] of Object.entries(WHEEL_ROLES)) {
    const component = box(.2,.6,.6)
    component.name = key
    component.position.set(key.endsWith('Left') ? .9 : -.9, -.65, key.startsWith('front') ? 1.5 : -1.5)
    root.add(component)
    materials[role] = [{ node: key }]
  }
  const car = adaptVehicle(root, { ...fixture, materials })
  near(car.dimensions.wheelbase, 3)
  nearXYZ(car.wheels.rearRight, [-.9,.3,-1.5])
  nearXYZ(car.anchors.wheelFL, [.9,.3,1.5])
  nearXYZ(car.anchors.frontLeft, [.9,.3,1.5])
  assert.equal(car.features.paint, false)
})

test('missing optional capabilities are disabled, invalid geometry and wheel coordinates are rejected', () => {
  const body = box()
  body.name = 'Body'
  body.geometry.deleteAttribute('uv')
  const car = adaptVehicle(body, {
    ...fixture, features: { paint: true, wrap: true, doors: true, lights: true, interior: true, activeAero: true },
    materials: { paint: [{ node: 'Body' }] },
  })
  assert.deepEqual(car.features, { paint: true, wrap: false, doors: false, lights: false, interior: false, activeAero: false })
  assert.throws(() => adaptVehicle(new Group(), fixture), /empty/)
  assert.throws(() => adaptVehicle(box(0,1,4), fixture), /flat/)
  const invalid = box()
  invalid.geometry.getAttribute('position').setX(0, NaN)
  assert.throws(() => adaptVehicle(invalid, fixture), /non-finite/)
  assert.throws(() => adaptVehicle(box(), { ...fixture, wheels: { ...HUAYRA.wheels, frontLeft: [19,0,0] } }), /outside/)
  assert.throws(() => adaptVehicle(box(), { ...fixture, wheels: { ...HUAYRA.wheels, rearLeft: HUAYRA.wheels.rearRight } }), /forward/)
  new Group().add(body)
  assert.throws(() => adaptVehicle(body, fixture), /detached/)
})

test('different shell dimensions, disconnected instances and hidden helpers are measured in world space', () => {
  for (const xyz of [[1.5,1.1,3.2], [2.1,2.3,5.6], [2.3,.8,6]]) {
    const root = new Group(), vehicle = box(...xyz), guide = box(90,90,90)
    guide.visible = false
    root.add(vehicle, guide)
    const car = adaptVehicle(root, fixture)
    nearXYZ(car.bounds.getSize(new Vector3()), xyz)
    nearXYZ(car.anchors.ground, [0,0,0])
    nearXYZ(car.anchors.roof, [0,xyz[1],0])
    nearXYZ(car.anchors.front, [0,xyz[1]/2,xyz[2]/2])
  }
  const mesh = new InstancedMesh(new BoxGeometry(1,1,1), new MeshBasicMaterial(), 2)
  mesh.setMatrixAt(0, new Matrix4().makeTranslation(1,0,5))
  mesh.setMatrixAt(1, new Matrix4().makeTranslation(-1,0,0))
  const car = adaptVehicle(mesh, fixture)
  nearXYZ(car.bounds.getSize(new Vector3()), [3,1,6])
})
