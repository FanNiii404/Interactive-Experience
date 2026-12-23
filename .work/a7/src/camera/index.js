import { MathUtils, Spherical, Vector3 } from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { gsap } from 'gsap'

const { degToRad, lerp, clamp } = MathUtils
// Azimuth from +Z towards +X, elevation, frame width, height limit, centre Y.
const wide = {
  side:         [  90,   2.4, .65, .52, .533],
  frontLeft:    [  45,   9,   .63, .61, .533],
  frontRight:   [ -45,   9,   .63, .61, .533],
  front:        [   0,   4,   .51, .61, .535],
  rear:         [ 180,   4,   .51, .61, .535],
  rear45:       [ 135,   8,   .63, .61, .533],
  top:          [  90,  89.99,.72, .72, .500],
  low:          [  55,  -3.1, .69, .60, .525],
  reflection:   [ 114,   5,   .62, .55, .485],
  dimensions:   [ -57,   8,   .58, .52, .562],
  aerodynamics: [ -36,  17,   .38, .45, .558],
  radar:        [-110,  33,   .31, .39, .539],
  radarTop:     [ 180,  89.99,.67, .58, .560],
  radarWide:    [ 150,  29,   .13, .23, .515],
}
// Vehicle-local focal points measured in metres on the converted model.
// The last number sets the visible height at the plane of focus, in metres.
const close = {
  paint:     [119, 22, [.84, .646, -1.26], .67],
  carbon:    [147, 36, [  0,  .81, -1.97], .40],
  exhaust:   [168, 11, [  0,  .69, -2.17], .49],
  wheel:     [ 79,  5, null,                .91],
  glass:     [ 43, 15, [.28,  .93,   .62], .83],
  headlight: [ 29, 23, [.70,  .59,  1.81], .49],
}
export const CAMERA_PRESETS = Object.freeze([...Object.keys(wide), ...Object.keys(close)])

function readOutline(root, bounds) {
  const points = []
  root?.updateWorldMatrix(true, true)
  root?.traverseVisible(mesh => {
    if (!mesh.isMesh) return
    const p = mesh.geometry.getAttribute('position')
    const step = Math.max(1, Math.ceil(p.count / 1800))
    for (let i = 0; i < p.count; i += step) {
      points.push(new Vector3().fromBufferAttribute(p, i).applyMatrix4(mesh.matrixWorld))
    }
  })
  if (!points.length) {
    for (const {x} of [bounds.min,bounds.max])
      for (const {y} of [bounds.min,bounds.max])
        for (const {z} of [bounds.min,bounds.max]) points.push(new Vector3(x,y,z))
  }
  return points
}

// The two horizontal frustum planes bound every point. Solving their
// inequalities together gives both the distance and the optical centre.
// This avoids treating the mirrors as if they span the entire car length.
function frame(points, origin, orbit, width, height, screenY, aspect, tanY) {
  const back = new Vector3().setFromSpherical(orbit)
  const right = new Vector3(Math.cos(orbit.theta), 0, -Math.sin(orbit.theta))
  const up = back.clone().cross(right)
  const sx = tanY * aspect * width, sy = tanY * height
  let left = -Infinity, rightmost = -Infinity, bottom = -Infinity, top = -Infinity
  const v = new Vector3()
  for (const point of points) {
    v.subVectors(point, origin)
    const x = v.dot(right), y = v.dot(up), z = v.dot(back)
    rightmost = Math.max(rightmost, x + z * sx)
    left = Math.max(left, -x + z * sx)
    top = Math.max(top, y + z * sy)
    bottom = Math.max(bottom, -y + z * sy)
  }
  orbit.radius = Math.max((left + rightmost) / (2 * sx), (top + bottom) / (2 * sy))
  // Refine the vertical centre for the actual depth of the roof and tyres.
  let rise = 0
  for (let pass = 0; pass < 3; pass++) {
    let high = -Infinity, low = Infinity
    for (const point of points) {
      v.subVectors(point, origin)
      const y = (v.dot(up) - rise) / (orbit.radius - v.dot(back))
      high = Math.max(high, y)
      low = Math.min(low, y)
    }
    rise += ((high + low) * .5 + (screenY * 2 - 1) * tanY) * orbit.radius
  }
  return origin.clone().addScaledVector(right, (rightmost - left) * .5).addScaledVector(up, rise)
}

export function createCameraRig(camera, domElement) {
  const orbit = new OrbitControls(camera, domElement)
  orbit.enablePan = false
  orbit.enableDamping = true
  orbit.rotateSpeed = .55
  orbit.zoomSpeed = .78
  orbit.minDistance = .48
  orbit.maxDistance = 70
  orbit.minPolarAngle = .0001
  orbit.maxPolarAngle = Math.PI * .59
  orbit.enabled = false
  let outline, box, centre, wheel, motion
  let enabled = true, preset = 'side', userMoved = false
  const direction = new Vector3()
  const cache = new Map()
  orbit.addEventListener('start', () => { userMoved = true })

  function pose(name) {
    if (cache.has(name)) return cache.get(name)
    const shot = wide[name] || close[name]
    const sphere = new Spherical(1, degToRad(90 - shot[1]), degToRad(shot[0]))
    const tanY = Math.tan(degToRad(camera.fov * .5))
    let target
    if (wide[name]) {
      const narrow = clamp((1.35 - camera.aspect) / .8, 0, 1)
      const width = lerp(shot[2], Math.min(.87, shot[2] * 1.35), narrow)
      target = frame(outline, centre, sphere, width, shot[3], shot[4], camera.aspect, tanY)
    } else {
      target = name === 'wheel' ? wheel.clone() : new Vector3(...shot[2])
      sphere.radius = shot[3] / (2 * tanY * Math.min(1, camera.aspect))
    }
    const result = { target, sphere }
    cache.set(name, result)
    return result
  }

  function protect() {
    // Keep the lens outside the padded vehicle box along the current sight line.
    direction.subVectors(camera.position, orbit.target)
    const radius = direction.length()
    direction.normalize()
    let exit = Infinity
    for (const axis of ['x', 'y', 'z']) {
      const d = direction[axis]
      if (Math.abs(d) < 1e-7) continue
      const boundary = d > 0 ? box.max[axis] : box.min[axis]
      exit = Math.min(exit, (boundary - orbit.target[axis]) / d)
    }
    if (radius < exit) camera.position.copy(orbit.target).addScaledVector(direction, exit)
    camera.position.y = Math.max(.095, camera.position.y)
    camera.lookAt(orbit.target)
    camera.updateMatrixWorld()
  }

  function clearDamping() {
    const saved = camera.position.clone()
    orbit.enableDamping = false
    orbit.update()
    orbit.enableDamping = true
    camera.position.copy(saved)
    camera.lookAt(orbit.target)
  }

  function apply({target, sphere}) {
    orbit.target.copy(target)
    camera.position.setFromSpherical(sphere).add(target)
    protect()
  }

  function setCameraPreset(name, duration = 1.2) {
    if (!CAMERA_PRESETS.includes(name)) throw new RangeError('Unknown camera preset: ' + name)
    if (!Number.isFinite(duration) || duration < 0) throw new RangeError('Expected duration in seconds ≥ 0')
    preset = name
    userMoved = false
    if (!outline) return
    motion?.tween.kill()
    motion = null
    clearDamping()
    const to = pose(name)
    orbit.maxDistance = Math.max(70, to.sphere.radius * 1.25)
    if (duration === 0) {
      apply(to)
      orbit.enabled = enabled
      return
    }
    orbit.enabled = false
    const from = new Spherical().setFromVector3(direction.subVectors(camera.position, orbit.target))
    const angle = to.sphere.theta - from.theta
    const arc = Math.atan2(Math.sin(angle), Math.cos(angle))
    const progress = { t: 0 }
    const tween = gsap.to(progress, { t: 1, duration, paused: true, ease: 'sine.inOut' })
    motion = { tween, progress, duration, elapsed: 0, from, to, arc, start: orbit.target.clone() }
  }

  function update(dt) {
    if (!outline) return
    if (motion) {
      const m = motion
      m.elapsed = Math.min(m.duration, m.elapsed + dt)
      m.tween.time(m.elapsed)
      const t = m.progress.t
      const a = m.from, b = m.to.sphere
      // Give opposing detail shots clearance around the body at mid-transition.
      const clearance = Math.max(0, 3 - Math.sqrt(a.radius * b.radius)) * Math.sin(Math.abs(m.arc) * .5)
      // Interpolate optical magnification proportionally, even from the radar view.
      const radius = a.radius * (b.radius / a.radius) ** t + Math.sin(t * Math.PI) * clearance
      orbit.target.lerpVectors(m.start, m.to.target, t)
      camera.position.setFromSphericalCoords(radius, lerp(a.phi, b.phi, t), a.theta + m.arc * t).add(orbit.target)
      protect()
      if (m.elapsed >= m.duration) {
        m.tween.kill()
        motion = null
        orbit.enabled = enabled
      }
    } else if (orbit.enabled) {
      orbit.dampingFactor = 1 - Math.exp(-9 * dt)
      orbit.update(dt)
      protect()
    }
  }

  function resize(width, height) {
    if (width <= 0 || height <= 0) return
    const oldAspect = camera.aspect, oldFov = camera.fov
    camera.aspect = width / height
    camera.fov = 23.5
    camera.updateProjectionMatrix()
    if (oldAspect === camera.aspect && oldFov === camera.fov) return
    cache.clear()
    if (!outline) return
    if (motion) {
      setCameraPreset(preset, motion.duration - motion.elapsed)
    } else if (userMoved) {
      // Retain orbit and zoom when the user has left the named view.
      direction.subVectors(camera.position, orbit.target)
      direction.multiplyScalar(oldAspect / camera.aspect).clampLength(orbit.minDistance, orbit.maxDistance)
      camera.position.copy(orbit.target).add(direction)
      protect()
    } else {
      setCameraPreset(preset, 0)
    }
  }

  function fit(bounds, wheels, root) {
    centre = bounds.getCenter(new Vector3())
    box = bounds.clone().expandByScalar(.16)
    wheel = wheels.frontLeft.clone()
    wheel.x += .12
    wheel.y += .035
    outline = readOutline(root, bounds)
    camera.fov = 23.5
    camera.near = .035
    camera.far = Math.max(camera.far, 200)
    camera.updateProjectionMatrix()
    cache.clear()
    setCameraPreset(preset, 0)
  }

  function setControlsEnabled(value) {
    enabled = Boolean(value)
    if (orbit.enabled && !enabled) clearDamping()
    orbit.enabled = Boolean(enabled && outline && !motion)
  }

  function dispose() {
    motion?.tween.kill()
    orbit.dispose()
    motion = outline = null
    cache.clear()
  }

  return { fit, resize, setCameraPreset, setControlsEnabled, update, dispose }
}
