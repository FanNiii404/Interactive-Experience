import { BufferGeometry, Group, Sphere, Vector3 } from 'three'

// The 2014 Huayra has three indexed meshes spanning all four corners.
// Leave the vertex coordinates intact: the project's wheel shaders use
// those original coordinates to place brushed-metal and tyre details.
const wheelName = /^Wheel1D_3D_3DWheel1D(?:_Tyre|_Disc)?$/
const caliperName = /^(CalliperGloss|Caliper_Color|CalliperBadgeA)$/
const hubs = [
  new Vector3( .83, .3329212,  1.2615694), new Vector3(-.83, .3329212,  1.2615694),
  new Vector3( .84, .3559479, -1.5304474), new Vector3(-.84, .3559479, -1.5304474),
]
const cache = new WeakMap()
const corners = ['frontLeft', 'frontRight', 'rearLeft', 'rearRight']

function split(source) {
  const { attributes, index } = source.geometry
  const p = attributes.position
  const at = i => (p.getZ(i) < 0 ? 2 : 0) + (p.getX(i) < 0 ? 1 : 0)
  const lists = hubs.map(() => [])
  for (let i = 0; i < index.count; i += 3) {
    const a = index.getX(i), b = index.getX(i + 1), c = index.getX(i + 2)
    const corner = at(a)
    if (at(b) !== corner || at(c) !== corner) throw new Error('Unexpected cross-axle geometry')
    lists[corner].push(a, b, c)
  }
  return lists.map((indices, corner) => {
    if (!indices.length) throw new Error('Missing wheel corner')
    const geometry = new BufferGeometry()
    for (const [key, attr] of Object.entries(attributes)) geometry.setAttribute(key, attr)
    geometry.setIndex(indices)
    // A conservative per-corner sphere prevents unrelated wheels entering
    // the culling test when the camera is very close to the tyre.
    geometry.boundingSphere = new Sphere(hubs[corner].clone(), .43)
    const piece = source.clone(false)
    piece.geometry = geometry
    piece.name += '_' + corners[corner]
    piece.position.copy(hubs[corner]).negate()
    return piece
  })
}

// Call once with loadVehicle()'s result or the public API's getVehicle() root.
// spin(distanceInMetres, pitchInRadians) is absolute and safe for subframes.
// Translation belongs to the caller. +Z travel gives +X angular velocity.
// Attach lens flares and exhaust to spin.body to follow suspension movement.
export function setupWheels(car) {
  const root = car.root ?? car
  if (cache.has(root)) return cache.get(root)
  const stock = root.children.slice()
  const originals = stock.filter(m => m.isMesh && wheelName.test(m.name))
  if (originals.length !== 3) throw new Error('Expected the Huayra 2014 rims, tyres and discs')
  const pieces = originals.map(split)
  const pivot = hubs[0].clone().lerp(hubs[3], .5).setX(0)
  const body = new Group()
  body.name = 'Huayra sprung body'
  const axles = hubs.map((hub, i) => {
    const axle = new Group()
    axle.name = 'Huayra ' + corners[i]
    axle.position.copy(hub)
    for (const part of pieces) axle.add(part[i])
    return axle
  })
  const moved = stock.filter(m => !originals.includes(m) && !caliperName.test(m.name))
  body.add(...moved)
  root.remove(...originals)
  root.add(body, ...axles)
  const meshes = car.meshes
  const all = pieces.flat()
  if (meshes) {
    for (const mesh of originals) meshes.splice(meshes.indexOf(mesh), 1)
    meshes.push(...all)
  }
  function spin(distance, pitch = 0) {
    for (let i = 0; i < axles.length; i++) {
      axles[i].rotation.x = distance / hubs[i].y
    }
    // Rotate about the midpoint between the hubs. Brakes stay upright,
    // wheel centres stay fixed and the contact patches do not drift.
    body.rotation.x = pitch
    body.position.copy(pivot).applyQuaternion(body.quaternion).negate().add(pivot)
  }
  spin.body = body
  spin.axles = axles
  spin.dispose = () => {
    if (cache.get(root) !== spin) return
    cache.delete(root)
    root.remove(body, ...axles)
    root.add(...moved.filter(m => m.parent === body), ...originals)
    for (const mesh of all) {
      mesh.geometry.dispose()
      if (meshes && meshes.includes(mesh)) meshes.splice(meshes.indexOf(mesh), 1)
    }
    if (meshes) meshes.push(...originals)
  }
  car.details?.push(spin.dispose)
  cache.set(root, spin)
  return spin
}
