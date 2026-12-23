import { CAMERA_PRESETS } from '../camera/index.js'
import { huayraConfig } from './huayra.js'

export const VEHICLE_ROLES = Object.freeze([
  'body','paint','carbonFiber','glass','windshield','wheelFL','wheelFR','wheelRL','wheelRR',
  'tire','brakeDisc','brakeCaliper','headlight','taillight','mirror','doorLeft','doorRight',
  'hood','trunk','seatDriver','seatPassenger','steeringWheel','dashboard','engine','exhaust',
])
export const WHEEL_ROLES = Object.freeze({
  frontLeft: 'wheelFL', frontRight: 'wheelFR', rearLeft: 'wheelRL', rearRight: 'wheelRR',
})
const dimensions = { length: null, width: null, height: null, wheelbase: null }
const features = { paint: false, wrap: false, interior: false, doors: false, lights: false, activeAero: false }
const defaults = {
  year: null, version: null, thumbnail: null, scale: 1, rotation: [0,0,0], centerOffset: [0,0,0],
  wheels: {}, anchors: {}, materials: {}, textures: {}, paints: {}, wraps: {},
  lod: [], license: { source: null, status: 'unverified', redistribution: null },
}
function check(ok, path, expected) {
  if (!ok) throw new TypeError('Vehicle config ' + path + ' must be ' + expected)
}
const record = value => value != null && Object.getPrototypeOf(value) === Object.prototype
const named = value => typeof value === 'string' && value.trim().length > 0
const positive = n => Number.isFinite(n) && n > 0
function triple(value, path) {
  check(Array.isArray(value) && value.length === 3 && value.every(Number.isFinite), path, 'three finite numbers')
}
function asset(value, path, model = false) {
  check(named(value) && value === value.trim() && !/[\\:%?#\x00-\x1f]/.test(value)
    && value.split('/').every(part => part && part !== '.' && part !== '..')
    && (!model || /\.(glb|gltf)$/i.test(value)), path, model ? 'a relative GLB/glTF path' : 'a relative asset path')
}
function entries(obj, path) {
  check(record(obj), path, 'an object')
  return Object.entries(obj)
}
// Only JSON data can enter the registry. Never freeze caller-owned objects.
function immutable(value, path = '', seen = new Set()) {
  if (value === null || ['string','boolean'].includes(typeof value) || Number.isFinite(value)) return value
  check(!seen.has(value), path, 'acyclic')
  seen.add(value)
  let result
  if (Array.isArray(value)) {
    result = Array.from(value, (v, i) => immutable(v, path + '[' + i + ']', seen))
  } else {
    result = Object.fromEntries(entries(value, path).map(([key, item]) => {
      check(!Object.hasOwn(Object.prototype, key) && key !== 'prototype' && named(key), path, 'a map with safe keys')
      return [key, immutable(item, path + '.' + key, seen)]
    }))
  }
  seen.delete(value)
  return Object.freeze(result)
}

const validated = new WeakSet()
export function validateVehicleConfig(input) {
  if (validated.has(input)) return input
  check(record(input), 'root', 'an object')
  if ('features' in input) entries(input.features, 'features')
  if ('dimensions' in input) entries(input.dimensions, 'dimensions')
  if ('camera' in input) entries(input.camera, 'camera')
  const camera = { details: {}, ...input.camera }
  const details = entries(camera.details, 'camera.details')
  const presets = [...CAMERA_PRESETS, ...Object.keys(camera.details)]
  const c = immutable({ ...defaults, ...input, camera: { presets, ...camera }, dimensions: { ...dimensions, ...input.dimensions },
    features: { ...features, ...input.features } })
  check(c.schemaVersion === 1, 'schemaVersion', '1')
  check(named(c.id) && /^[a-z0-9]+(?:[-_][a-z0-9]+)*$/.test(c.id), 'id', 'a lowercase identifier')
  for (const key of ['brand','name']) check(named(c[key]), key, 'a non-empty string')
  check(c.year === null || Number.isInteger(c.year) && c.year > 0 && c.year <= 9999, 'year', 'an integer or null')
  check(c.version === null || named(c.version), 'version', 'a string or null')
  asset(c.model, 'model', true)
  if (c.thumbnail !== null) asset(c.thumbnail, 'thumbnail')
  check(positive(c.scale), 'scale', 'a positive uniform scale')
  triple(c.rotation, 'rotation')
  triple(c.centerOffset, 'centerOffset')
  for (const [name, value] of Object.entries(c.dimensions)) {
    check(value === null || positive(value), 'dimensions.' + name, 'positive metres or null')
  }
  const wheels = entries(c.wheels, 'wheels')
  check(!wheels.length || wheels.length === 4, 'wheels', 'empty or all four wheel centres')
  for (const [name, point] of wheels) {
    check(Object.hasOwn(WHEEL_ROLES, name), 'wheels.' + name, 'a known wheel')
    triple(point, 'wheels.' + name)
  }
  for (const [key, point] of entries(c.anchors, 'anchors')) triple(point, 'anchors.' + key)
  for (const [role, selectors] of entries(c.materials, 'materials')) {
    const key = 'materials.' + role
    check(Array.isArray(selectors), key, 'an array of selectors')
    for (const item of selectors) {
      check(record(item) && (named(item.node) || named(item.material))
        && Object.keys(item).every(k => ['node','material','slot'].includes(k)), key, 'a node or material selector')
      for (const k of ['node','material']) if (k in item) check(named(item[k]), key + '.' + k, 'a non-empty string')
      if ('slot' in item) check(Number.isSafeInteger(item.slot) && item.slot >= 0, key + '.slot', 'a non-negative integer')
    }
  }
  for (const field of ['textures','wraps']) for (const [id, path] of entries(c[field], field)) asset(path, field + '.' + id)
  for (const [id, color] of entries(c.paints, 'paints')) {
    check(named(color) && /^#[0-9a-f]{6}$/i.test(color), 'paints.' + id, 'a six-digit sRGB hex colour')
  }
  for (const [key, value] of Object.entries(c.features)) check(typeof value === 'boolean', 'features.' + key, 'boolean')
  check(!c.features.wrap || c.features.paint, 'features.wrap', 'enabled only with paint')
  check(!c.features.paint || c.materials.paint?.length, 'materials.paint', 'mapped when paint is enabled')
  for (const [key, shot] of details) {
    const path = 'camera.details.' + key
    check(!CAMERA_PRESETS.includes(key) && record(shot), path, 'a new shot description')
    triple(shot.position, path + '.position')
    triple(shot.target, path + '.target')
    const near = shot.near ?? .012
    check(positive(shot.fov) && shot.fov < 120 && positive(near) && near < 1
      && Math.hypot(...shot.position.map((v,i) => v - shot.target[i])) > near
      && (!('interior' in shot) || typeof shot.interior === 'boolean'), path, 'a valid view, FOV and near plane')
  }
  check(Array.isArray(c.camera.presets) && c.camera.presets.length === presets.length
    && new Set(c.camera.presets).size === presets.length && presets.every(id => c.camera.presets.includes(id)),
    'camera.presets', 'the shared presets and declared detail names')
  check(Array.isArray(c.lod), 'lod', 'a list of alternative models')
  for (const item of c.lod) {
    check(record(item) && positive(item.distance), 'lod.distance', 'a positive distance')
    asset(item.model, 'lod.model', true)
  }
  check(record(c.license) && named(c.license.status) && (c.license.source === null || named(c.license.source))
    && [true,false,null].includes(c.license.redistribution), 'license', 'source, status and redistribution metadata')
  validated.add(c)
  return c
}

export const HUAYRA = validateVehicleConfig(huayraConfig)

export function createVehicleRegistry(configs = [HUAYRA]) {
  const cars = new Map()
  function register(input) {
    const config = validateVehicleConfig(input)
    if (cars.has(config.id)) throw new RangeError('Duplicate vehicle: ' + config.id)
    cars.set(config.id, config)
    return config
  }
  configs.forEach(register)
  return Object.freeze({
    register, has: id => cars.has(id), list: () => [...cars.values()],
    get(id) {
      if (!cars.has(id)) throw new RangeError('Unknown vehicle: ' + id)
      return cars.get(id)
    },
  })
}
