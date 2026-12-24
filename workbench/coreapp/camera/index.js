import { MathUtils, Spherical, Vector3 } from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { gsap } from 'gsap'

const { degToRad, lerp, clamp } = MathUtils
// Azimuth from +Z towards +X, elevation, frame width, height limit, centre Y.
const wide = {
  openBody: [60,13,.52,.40,.618],
  openRight: [-57,13,.52,.40,.618],
  openRear: [128,14,.5,.4,.622],
  manual: [90,2.5,.63,.50,.525],
  measureRight: [-61.4,7.25,.553,.423,.56],
  beams: [31,8,.532,.51,.51],
  tailfire:[154,7.2,.55,.49,.524],
  tour:[120,7,.563,.50,.515],
  iso:[-62,16,.445,.46,.505],
  wind:[63,10,.5,.43,.519],
  sketch:[106,10,.563,.49,.522],
  cruise:[135,6,.57,.55,.527],
  follow:[169,33,.217,.26,.542],
  bird:[179.99,89.8,.40,.256,.521],
  route:[132,16,.41,.40,.515],

  glide: [56, 4.8, .68, .54, .522],
  lateral: [93, 6, .681, .54, .52],
  coated: [124, 9, .65, .56, .51],
  measure: [90, 1.42, .564, .49, .492],
  airIn: [49, 11, .485, .46, .526],
  airOut: [87, 13, .52, .49, .518],
  detect: [76, 79, .399, .436, .499],
  scan: [90, 89.99, .417, .445, .50],
  signature: [54, 5, .604, .50, .546],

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

// A7 survey, metres in the aligned vehicle frame. Additional cars supply their
// own details or an empty map. The 20 legacy identifiers are always available.
const HUAYRA = {
  details: {
    hood:        { position: [0.55, 2.19, 3.05], target: [0, 0.63, 1.56], fov: 32 },
    paintMacro:  { position: [1.45, 0.685, -0.129], target: [0.9, 0.67, -0.097], fov: 13 },
    taillight:   { position: [1.08, 0.91, -2.89], target: [0.769, 0.764, -2.08], fov: 21 },
    tread:       { position: [1.38, 0.13, -2.61], target: [0.88, 0.138, -1.794], fov: 17 },
    caliper:     { position: [1.48, 0.322, 1.028], target: [0.917, 0.31, 1.107], fov: 29 },
    engine:      { position: [0.18, 2.44, -1.74], target: [0, 0.78, -0.98], fov: 26 },
    cockpit:     { position: [0, 0.904, -0.32], target: [0, 0.584, 0.643], fov: 54, interior: true },
    driver:      { position: [-0.211, 0.833, 0.587], target: [0.333, 0.602, -0.108], fov: 57, interior: true },
    passenger:   { position: [0.119, 0.847, 0.529], target: [-0.342, 0.619, -0.071], fov: 61, interior: true },
    stitching:   { position: [0.018, 0.762, 0.234], target: [0.174, 0.601, -0.126], fov: 26, interior: true },
    steering:    { position: [0.292, 0.736, -0.023], target: [0.323, 0.669, 0.449], fov: 50, interior: true },
    gauges:      { position: [0.318, 0.824, 0.294], target: [0.323, 0.704, 0.611], fov: 38, interior: true },
    console:     { position: [-0.145, 0.694, 0.27], target: [0, 0.574, 0.704], fov: 58, interior: true },
    shifter:     { position: [-0.277, 0.533, 0.336], target: [-0.011, 0.39, 0.489], fov: 52, interior: true },
    seatbelt:    { position: [0.377, 0.852, 0.07], target: [0.538, 0.823, -0.278], fov: 37, interior: true },
    door:        { position: [0.095, 0.676, 0.021], target: [0.666, 0.547, 0.31], fov: 51, interior: true },
    pedals:      { position: [0.252, 0.367, 0.532], target: [0.286, 0.278, 1.116], fov: 35, interior: true },
    firstPerson: { position: [0.323, 0.91, -0.153], target: [0.25, 0.726, 0.7], fov: 56, interior: true },
  },
}
const standardFov = 23.5
const referenceSize = new Vector3(2.384414, 1.1515382, 4.6078592)

function readDetails(details = {}) {
  const shots = new Map()
  const point = v => Array.isArray(v) && v.length === 3 && v.every(Number.isFinite)
  for (const [name, shot] of Object.entries(details)) {
    const { position, target, fov, near = .012, interior = false } = shot
    if (!name || CAMERA_PRESETS.includes(name) || !point(position) || !point(target) ||
        !Number.isFinite(fov) || fov <= 0 || fov >= 120 || !Number.isFinite(near) ||
        near <= 0 || near >= 1 || typeof interior !== 'boolean') {
      throw new RangeError('Invalid camera detail: ' + name)
    }
    const eye = new Vector3(...position), aim = new Vector3(...target)
    const sphere = new Spherical().setFromVector3(eye.clone().sub(aim))
    if (sphere.radius <= near) throw new RangeError('Camera focus inside near plane: ' + name)
    shots.set(name, { position: eye, target: aim, sphere, fov, near, interior })
  }
  return shots
}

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
  orbit.enabled = false
  let outline, box, centre, wheel, motion, cabin
  let enabled = true, preset = 'side', userMoved = false, disposed = false
  let details, diagonal, presets = CAMERA_PRESETS, sequence = 0
  const defaultFar = Math.max(200, camera.far)
  const direction = new Vector3(), origin = new Vector3(), scale = new Vector3()
  const cache = new Map(), events = new Set()
  orbit.addEventListener('start', () => { userMoved = true })
  orbit.addEventListener('change', () => { if (orbit.enabled) protect() })

  function pose(name) {
    if (cache.has(name)) return cache.get(name)
    const detail = details.get(name)
    if (detail) {
      // Broaden portrait framing without moving the lens through the upholstery.
      const fov = camera.aspect >= 1 ? detail.fov : Math.min(86, MathUtils.radToDeg(
        2 * Math.atan(Math.tan(degToRad(detail.fov * .5)) / Math.sqrt(camera.aspect))))
      const shot = { ...detail, fov }
      cache.set(name, shot)
      return shot
    }
    const shot = wide[name] || close[name]
    const sphere = new Spherical(1, degToRad(90 - shot[1]), degToRad(shot[0]))
    const tanY = Math.tan(degToRad(standardFov * .5))
    let target
    if (wide[name]) {
      const narrow = clamp((1.35 - camera.aspect) / .8, 0, 1)
      const width = name==='measureRight' ? lerp(shot[2],.566,narrow) : lerp(shot[2], Math.min(.87, shot[2] * 1.35), narrow)
      target = frame(outline, centre, sphere, width, shot[3], shot[4], camera.aspect, tanY)
    } else {
      target = name === 'wheel' ? wheel.clone() : new Vector3(...shot[2]).multiply(scale).add(origin)
      sphere.radius = shot[3] * Math.max(scale.x, scale.y, scale.z) / (2 * tanY * Math.min(1, camera.aspect))
    }
    const result = { target, sphere, fov: standardFov, near: .035 }
    cache.set(name, result)
    return result
  }

  // On narrow displays a long vehicle at radarWide can exceed the original
  // far plane. Retain both endpoints during a move and restore depth precision.
  function setRange(shot, moving = false) {
    const far = Math.max(defaultFar, shot.sphere.radius * 1.3 + diagonal, moving ? camera.far : 0)
    if (camera.far === far) return
    camera.far = far
    camera.updateProjectionMatrix()
  }

  function project(fov, near) {
    if (camera.fov === fov && camera.near === near) return
    camera.fov = fov
    camera.near = near
    camera.updateProjectionMatrix()
  }

  function protect() {
    // In the cabin, rotate the sight line about a calibrated fixed eye point.
    // Wheel and pinch change FOV, never the eye's distance from the dashboard.
    direction.subVectors(camera.position, orbit.target)
    const radius = direction.length()
    if (cabin) {
      camera.position.copy(cabin.position)
      orbit.target.subVectors(cabin.position, direction)
      const zoom = radius / cabin.sphere.radius
      const fov = MathUtils.radToDeg(2 * Math.atan(Math.tan(degToRad(cabin.fov * .5)) * zoom))
      project(Math.abs(fov - cabin.fov) < 1e-8 ? cabin.fov : fov, cabin.near)
    } else {
      // Keep the lens outside the padded vehicle box along the current sight line.
      direction.normalize()
      let exit = Infinity
      for (const axis of ['x', 'y', 'z']) {
        const d = direction[axis]
        // The floor clamp rules out an exit below the car. In that case
        // use a side wall so clamping height cannot put the eye back inside.
        if (Math.abs(d) < 1e-7 || (axis === 'y' && d < 0 && box.min.y < .095)) continue
        const boundary = d > 0 ? box.max[axis] : box.min[axis]
        exit = Math.min(exit, (boundary - orbit.target[axis]) / d)
      }
      if (radius < exit) camera.position.copy(orbit.target).addScaledVector(direction, exit)
      camera.position.y = Math.max(.095, camera.position.y)
    }
    camera.lookAt(orbit.target)
    camera.updateMatrixWorld()
  }

  function clearDamping() {
    const saved = camera.position.clone()
    orbit.enabled = false
    orbit.enableDamping = false
    orbit.update()
    orbit.enableDamping = true
    camera.position.copy(saved)
    camera.lookAt(orbit.target)
  }

  function apply(shot) {
    const { target, sphere, fov, near, interior } = shot
    cabin = interior ? shot : null
    orbit.minAzimuthAngle = cabin ? sphere.theta - .44 : -Infinity
    orbit.maxAzimuthAngle = cabin ? sphere.theta + .44 : Infinity
    orbit.minPolarAngle = cabin ? Math.max(.0001, sphere.phi - .28) : .0001
    orbit.maxPolarAngle = cabin ? Math.min(Math.PI - .0001, sphere.phi + .28) : Math.PI * .59
    orbit.minDistance = cabin ? sphere.radius * .68 : Math.min(.48, sphere.radius)
    orbit.maxDistance = cabin ? sphere.radius * 1.1 : Math.max(70, sphere.radius * 1.25)
    orbit.target.copy(target)
    camera.position.setFromSpherical(sphere).add(target)
    setRange(shot)
    project(fov, near)
    protect()
  }

  // Crossing a closed body, or traversing the steering wheel between two
  // cabin shots, is never rendered. Save and restore the host's canvas opacity.
  let fade, alpha = 1
  function opacity(next) {
    if (next === 1) {
      if (fade) domElement.style.opacity = fade.saved
      fade = null
    } else {
      if (!fade) {
        const saved = domElement.style.opacity
        const initial = domElement.ownerDocument?.defaultView?.getComputedStyle(domElement).opacity
        fade = { saved, base: Number(initial || saved || 1) }
      }
      domElement.style.opacity = String(fade.base * next)
    }
    alpha = next
  }

  function onTransition(fn) {
    if (typeof fn !== 'function') throw new TypeError('A callback is required')
    events.add(fn)
    return () => events.delete(fn)
  }

  function notify({ id, from, to, duration }, type, reason) {
    const event = Object.freeze({ type, id, from, to, duration, reason })
    for (const fn of [...events]) {
      try { fn(event) } catch (error) { console.error(error) }
    }
  }

  function interrupt(reason) {
    if (!motion) return
    const previous = motion
    motion = null
    previous.tween?.kill()
    notify(previous, 'interrupt', reason)
  }

  function finish(m) {
    m.tween?.kill()
    motion = null
    apply(m.shot)
    opacity(1)
    orbit.enabled = enabled
    notify(m, 'end')
  }

  function setCameraPreset(name, duration = 1.2) {
    if (!presets.includes(name)) throw new RangeError('Unknown camera preset: ' + name)
    if (!Number.isFinite(duration) || duration < 0) throw new RangeError('Expected duration in seconds ≥ 0')
    if (disposed) return
    const id = ++sequence
    interrupt('superseded')
    if (id !== sequence || disposed) return
    const from = preset
    preset = name
    userMoved = false
    if (!outline) return
    clearDamping()
    const shot = pose(name)
    const start = new Spherical().setFromVector3(direction.subVectors(camera.position, orbit.target))
    const angle = shot.sphere.theta - start.theta
    const arc = Math.atan2(Math.sin(angle), Math.cos(angle))
    const progress = { t: 0 }
    const tween = duration ? gsap.to(progress, { t: 1, duration, paused: true, ease: 'sine.inOut' }) : null
    const m = motion = {
      id, from, to: name, shot, tween, progress, duration, elapsed: 0,
      start, arc, target: orbit.target.clone(), fov: camera.fov, near: camera.near,
      cross: Boolean(cabin || shot.interior), alpha,
    }
    if (!m.cross) setRange(shot, true)
    notify(m, 'start')
    if (!duration && motion === m) finish(m)
  }

  function update(dt) {
    if (!outline) return
    if (motion) {
      const m = motion
      m.elapsed = Math.min(m.duration, m.elapsed + dt)
      if (m.elapsed >= m.duration) return finish(m)
      m.tween.time(m.elapsed)
      const t = m.progress.t
      if (m.cross) {
        // Fully dark at the cut. An interrupted fade starts at the current alpha.
        if (t >= .5 && !m.cut) { apply(m.shot); m.cut = true }
        opacity((t < .5 ? m.alpha : 1) * (1 - 2 * t) ** 2)
        return
      }
      if (m.alpha < 1) opacity(lerp(m.alpha, 1, t))
      const a = m.start, b = m.shot.sphere
      // Give opposing detail shots clearance around the body at mid-transition.
      const clearance = Math.max(0, 3 - Math.sqrt(a.radius * b.radius)) * Math.sin(Math.abs(m.arc) * .5)
      // Interpolate optical magnification proportionally, even from the radar view.
      const radius = a.radius * (b.radius / a.radius) ** t + Math.sin(t * Math.PI) * clearance
      orbit.target.lerpVectors(m.target, m.shot.target, t)
      camera.position.setFromSphericalCoords(radius, lerp(a.phi, b.phi, t), a.theta + m.arc * t).add(orbit.target)
      project(lerp(m.fov, m.shot.fov, t), lerp(m.near, m.shot.near, t))
      protect()
    } else if (orbit.enabled) {
      orbit.dampingFactor = 1 - Math.exp(-9 * dt)
      orbit.update(dt)
      protect()
    }
  }

  function resize(width, height) {
    if (width <= 0 || height <= 0) return
    const oldAspect = camera.aspect
    camera.aspect = width / height
    if (oldAspect === camera.aspect) return
    camera.updateProjectionMatrix()
    cache.clear()
    if (!outline) return
    if (motion) {
      motion.shot = pose(preset)
      if (motion.cut) apply(motion.shot)
      else if (!motion.cross) setRange(motion.shot, true)
    } else if (userMoved) {
      // Retain orbit and zoom when the user has left the named view.
      if (cabin) {
        cabin = pose(preset)
      } else {
        direction.subVectors(camera.position, orbit.target)
        direction.multiplyScalar(oldAspect / camera.aspect).clampLength(orbit.minDistance, orbit.maxDistance)
        camera.position.copy(orbit.target).add(direction)
        if (details.has(preset)) project(pose(preset).fov, camera.near)
      }
      protect()
    } else {
      apply(pose(preset))
    }
  }

  function fit(bounds, wheels, root, config = HUAYRA) {
    const shots = readDetails(config.details)
    const points = readOutline(root, bounds)
    const previous = motion
    previous?.tween?.kill()
    motion = null
    opacity(1)
    clearDamping()
    details = shots
    presets = Object.freeze([...CAMERA_PRESETS, ...details.keys()])
    if (!presets.includes(preset)) preset = 'side'
    userMoved = false
    centre = bounds.getCenter(new Vector3())
    box = bounds.clone().expandByScalar(.16)
    origin.set(centre.x, bounds.min.y, centre.z)
    diagonal = bounds.getSize(scale).length()
    scale.divide(referenceSize)
    if (scale.distanceToSquared(new Vector3(1,1,1)) < 1e-10) scale.setScalar(1)
    wheel = wheels?.frontLeft?.clone() ?? new Vector3(.83, .333, 1.262).multiply(scale).add(origin)
    wheel.x += .12 * scale.x
    wheel.y += .035 * scale.y
    outline = points
    cache.clear()
    apply(pose(preset))
    orbit.enabled = enabled
    if (previous) notify(previous, 'interrupt', 'refit')
  }

  function setControlsEnabled(value) {
    enabled = Boolean(value)
    if (orbit.enabled && !enabled) clearDamping()
    orbit.enabled = Boolean(enabled && outline && !motion)
  }

  function dispose() {
    if (disposed) return
    disposed = true
    interrupt('dispose')
    opacity(1)
    events.clear()
    orbit.dispose()
    cabin = outline = null
    cache.clear()
  }

  function nudge(dx,dy){
    if(!orbit.enabled)return
    const s = new Spherical().setFromVector3(direction.subVectors(camera.position,orbit.target))
    s.theta -= dx*.005
    s.phi = clamp(s.phi-dy*.005,.021,1.54)
    camera.position.setFromSpherical(s).add(orbit.target)
    protect()
    userMoved=true
  }
  // Relative to the side composition, so the lens follows the same path at
  // desktop and portrait aspect ratios. The orbit target is retained on exit.
  function sweep(t) {
    if (!outline || motion || cabin) return
    const side=pose('side')
    const a=degToRad(70)*(t-.19*(1-Math.exp(-t/.19)))
    const u=clamp(t/.74,0,1), q=u*u*(3-2*u)
    const facing=Math.sin(a)**2
    const lift=q*(1.6+3.85*facing+1.75*Math.sin(a*2))
    const fov=standardFov+3.65*q
    const lens=Math.tan(degToRad(standardFov*.5))/Math.tan(degToRad(fov*.5))
    const radius=side.sphere.radius*lens*(1+q*(.107-.23*facing+.025*Math.sin(a)))
    orbit.target.copy(side.target)
    orbit.target.y+=q*(-.024-.079*facing)
    camera.position.setFromSphericalCoords(radius,side.sphere.phi-degToRad(lift),side.sphere.theta-a).add(orbit.target)
    project(fov,side.near)
    protect()
  }
  return { sweep, nudge, fit, resize, setCameraPreset, setControlsEnabled, update, dispose, onTransition, getPresets: () => presets }
}
export { HUAYRA as HUAYRA_CAMERA }
