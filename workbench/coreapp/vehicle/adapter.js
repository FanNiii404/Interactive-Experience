import { Box3, Euler, Matrix4, Sphere, Vector3 } from 'three'
import { validateVehicleConfig, VEHICLE_ROLES, WHEEL_ROLES } from './registry.js'

function matches(mesh, materialIndex, selector) {
  if (selector.slot !== undefined && selector.slot !== materialIndex) return false
  const material = Array.isArray(mesh.material) ? mesh.material[materialIndex] : mesh.material
  if (selector.material && selector.material !== material.name) return false
  if (!selector.node) return true
  // GLTFLoader can split a multi-primitive node into child meshes.
  for (let obj = mesh; obj; obj = obj.parent) {
    if (obj.name === selector.node || obj.userData.name === selector.node) return true
  }
  return false
}

// Measure only the vertices drawn by the specified material slot. A single
// mesh can contain disconnected groups that reuse the same material index.
function slotBounds(mesh) {
  const geometry = mesh.geometry, position = geometry.getAttribute('position')
  if (!position?.count) throw new Error('Missing positions on mesh ' + mesh.name)
  const total = geometry.index?.count ?? position.count
  const multi = Array.isArray(mesh.material)
  const groups = multi ? geometry.groups : [{ start: 0, count: total, materialIndex: 0 }]
  const boxes = new Map(), point = new Vector3(), matrix = new Matrix4()
  const draw = geometry.drawRange
  for (const { start, count, materialIndex } of groups) {
    const material = multi ? mesh.material[materialIndex] : mesh.material
    if (!material?.isMaterial) throw new Error('Missing material slot ' + materialIndex + ' on ' + mesh.name)
    const first = Math.max(draw.start, start), end = Math.min(total, start + count, draw.start + draw.count)
    if (first >= end) continue
    const box = boxes.get(materialIndex) ?? new Box3()
    for (let instance = 0; instance < (mesh.isInstancedMesh ? mesh.count : 1); instance++) {
      if (mesh.isInstancedMesh) {
        mesh.getMatrixAt(instance, matrix)
        matrix.premultiply(mesh.matrixWorld)
      } else matrix.copy(mesh.matrixWorld)
      for (let i = first; i < end; i++) {
        const vertex = geometry.index ? geometry.index.getX(i) : i
        mesh.getVertexPosition(vertex, point)
        box.expandByPoint(point.applyMatrix4(matrix))
      }
    }
    if (!box.isEmpty()) boxes.set(materialIndex, box)
  }
  return boxes
}

function resolveParts(root, config) {
  const meshes = [], slots = [], bounds = new Box3()
  root.traverseVisible(mesh => {
    if (!mesh.isMesh) return
    meshes.push(mesh)
    for (const [materialIndex, box] of slotBounds(mesh)) {
      bounds.union(box)
      const ref = Object.freeze({
        mesh, materialIndex,
        get material() { return Array.isArray(mesh.material) ? mesh.material[materialIndex] : mesh.material },
      })
      slots.push({ ref, box })
    }
  })
  if (!bounds.getSize(new Vector3()).toArray().every(n => Number.isFinite(n) && n > 0)) {
    throw new Error('Vehicle has empty, flat or non-finite geometry')
  }
  const parts = {}, centers = {}, missingSelectors = [], unresolved = []
  const roles = new Set([...VEHICLE_ROLES, ...Object.keys(config.materials)])
  for (const role of roles) {
    const selected = new Set(), roleBox = new Box3()
    for (const selector of config.materials[role] ?? []) {
      let found = false
      for (const { ref, box } of slots) {
        if (!matches(ref.mesh, ref.materialIndex, selector)) continue
        selected.add(ref)
        roleBox.union(box)
        found = true
      }
      if (!found) missingSelectors.push(Object.freeze({ role, ...selector }))
    }
    parts[role] = Object.freeze([...selected])
    if (selected.size) centers[role] = roleBox.getCenter(new Vector3())
    else unresolved.push(role)
  }
  return {
    meshes, bounds, centers, parts: Object.freeze(parts),
    unresolved: Object.freeze(unresolved), missingSelectors: Object.freeze(missingSelectors),
  }
}

function capabilities(config, parts) {
  const has = (...roles) => roles.some(key => parts[key]?.length)
  const paint = config.features.paint && has('paint')
  return Object.freeze({
    ...config.features,
    paint,
    wrap: config.features.wrap && paint && parts.paint.every(({ mesh }) => mesh.geometry.hasAttribute('uv')),
    interior: config.features.interior && has('interior','seatDriver','seatPassenger','steeringWheel','dashboard'),
    lights: config.features.lights && has('lights','headlight','taillight'),
    // A named slot alone says nothing about hinges, rigging or travel limits.
    doors: false, activeAero: false,
  })
}

// Run once per detached, freshly loaded GLTF scene, before material replacement.
// Source points use original scene coordinates. Corrections use studio metres.
export function adaptVehicle(root, input) {
  const config = validateVehicleConfig(input)
  if (!root?.isObject3D || root.parent) throw new Error('Expected a detached vehicle root')
  const transform = new Matrix4().makeRotationFromEuler(new Euler(...config.rotation))
    .scale(new Vector3().setScalar(config.scale))
  root.applyMatrix4(transform)
  root.updateMatrixWorld(true)
  const { meshes, bounds, centers, parts, unresolved, missingSelectors } = resolveParts(root, config)
  const offset = bounds.getCenter(new Vector3()).negate()
  offset.y = -bounds.min.y
  offset.add(new Vector3(...config.centerOffset))
  root.position.add(offset)
  root.updateMatrix()
  root.updateMatrixWorld(true)
  bounds.translate(offset)
  const center = bounds.getCenter(new Vector3()), sphere = bounds.getBoundingSphere(new Sphere())
  const size = bounds.getSize(new Vector3())
  const anchors = {
    center: center.clone(), ground: center.clone().setY(bounds.min.y), roof: center.clone().setY(bounds.max.y),
    front: center.clone().setZ(bounds.max.z), rear: center.clone().setZ(bounds.min.z),
    left: center.clone().setX(bounds.max.x), right: center.clone().setX(bounds.min.x),
  }
  for (const [key, point] of Object.entries(centers)) anchors[key] = point.add(offset)
  const studioPoint = xyz => new Vector3(...xyz).applyMatrix4(transform).add(offset)
  for (const [key, xyz] of Object.entries(config.anchors)) anchors[key] = studioPoint(xyz)
  const wheels = {}
  let wheelbase = null
  if (config.wheels.frontLeft || Object.values(WHEEL_ROLES).every(role => centers[role])) {
    for (const [key, role] of Object.entries(WHEEL_ROLES)) {
      wheels[key] = config.wheels[key] ? studioPoint(config.wheels[key]) : centers[role].clone()
      if (bounds.distanceToPoint(wheels[key]) > 1e-5) throw new RangeError('Wheel centre outside vehicle: ' + key)
      anchors[role] = wheels[key].clone()
      anchors[key] = wheels[key].clone()
    }
    const { frontLeft: fl, frontRight: fr, rearLeft: rl, rearRight: rr } = wheels
    wheelbase = ((fl.z - rl.z) + (fr.z - rr.z)) / 2
    if (!(fl.x > fr.x && rl.x > rr.x && fl.z > rl.z && fr.z > rr.z)) {
      throw new RangeError('Wheel centres must follow +X left, +Z forward after rotation')
    }
  }
  const dimensions = Object.freeze({ width: size.x, height: size.y, length: size.z, wheelbase })
  return {
    root, config, meshes, bounds, sphere, center, dimensions, wheels, parts, anchors,
    unresolved, missingSelectors, features: capabilities(config, parts),
  }
}
