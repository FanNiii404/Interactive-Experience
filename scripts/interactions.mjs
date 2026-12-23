// End-to-end tests use the same public API in dev and production. No test hooks
// or separate render loop are installed in the application.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { Box3, PerspectiveCamera, Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { openBrowser, device } from './browser.mjs'
import { CAMERA_PRESETS, createCameraRig } from '../src/camera/index.js'
import { PALETTE } from '../src/materials/finish.js'
import { CHAPTERS } from '../src/shared/chapters.js'

// Geometry-only coverage of every ordered pair, before launching the browser.
// The lightweight event target lets OrbitControls run in Node without a DOM.
async function checkPaths() {
  const dir = new URL('../public/models/pagani/', import.meta.url)
  const data = await readFile(new URL('huayra.glb', dir))
  const { wheels } = JSON.parse(await readFile(new URL('vehicle.json', dir), 'utf8'))
  for (const key in wheels) wheels[key] = new Vector3(...wheels[key])
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  const { scene } = await loader.parseAsync(Uint8Array.from(data).buffer, '')
  const box = new Box3().setFromObject(scene, true)
  const guard = box.clone().expandByScalar(.15999)
  const camera = new PerspectiveCamera()
  const target = { style:{}, addEventListener(){}, removeEventListener(){}, getRootNode(){ return this } }
  const rig = createCameraRig(camera, target)
  rig.fit(box, wheels, scene)
  let paths = 0, maxError = 0
  const views = [[1920,1080],[1280,640],[390,844]]
  for (const [width, height] of views) {
    rig.resize(width, height)
    for (const from of CAMERA_PRESETS) for (const to of CAMERA_PRESETS) {
      rig.setCameraPreset(to, 0)
      const expected = camera.position.clone()
      rig.setCameraPreset(from, 0)
      rig.setCameraPreset(to, 1.2)
      for (let i = 0; i < 74; i++) {
        rig.update(1/60)
        const p = camera.position
        assert.ok(Number.isFinite(p.lengthSq()) && p.y >= .09499 && !guard.containsPoint(p),
          'Unsafe camera path ' + from + ' → ' + to + ' at step ' + i)
      }
      maxError = Math.max(maxError, camera.position.distanceTo(expected))
      paths++
    }
  }
  rig.dispose()
  assert.ok(maxError < 1e-6, 'Endpoint error ' + maxError)
  return { views, paths, maxError }
}

const url = process.env.URL || 'http://127.0.0.1:5173/'
const report = { url, paths:await checkPaths() }
const browser = await openBrowser()
const errors = []
try {
  const page = await browser.newPage({ viewport: { width:1920, height:1080 } })
  page.on('pageerror', e => errors.push(e.message))
  page.on('console', e => { if (e.type() === 'error') errors.push(e.text()) })
  await page.goto(url)
  await page.waitForFunction(() => window.pagani?.getVehicle() && window.pagani.getElapsedTime() > .1)
  report.device = await page.evaluate(device)

  const test = await page.evaluateHandle(chapters => {
    const a = window.pagani, c = a.getCamera(), canvas = a.getRenderer().domElement
    function check(ok, message) { if (!ok) throw new Error(message) }
    // Resolve from the host's simulated clock. A slow GPU can stretch wall time.
    const wait = seconds => new Promise((resolve, reject) => {
      const start = a.getElapsedTime()
      const timeout = setTimeout(() => { off(); reject(new Error('Host clock stopped')) }, 15000)
      const off = a.registerUpdate((dt, elapsed) => {
        if (elapsed - start >= seconds) { clearTimeout(timeout); off(); resolve() }
      })
    })
    const pose = () => [...c.position.toArray(), ...c.quaternion.toArray()]
    const matches = (p, q) => p.every((n, i) => Math.abs(n - q[i]) < 1e-6)
    const padded = a.getVehicleBounds().expandByScalar(.15999)
    const stats = { frames:0, failures:0, minY:Infinity }
    function safety() {
      stats.frames++
      stats.minY = Math.min(stats.minY, c.position.y)
      if (padded.containsPoint(c.position) || c.position.y < .09499 || !pose().every(Number.isFinite)) stats.failures++
    }
    a.registerUpdate(safety)
    const controls = []
    canvas.addEventListener('pointerdown', event => controls.push(canvas.hasPointerCapture(event.pointerId)))
    function measure(vertical = false) {
      check(document.querySelectorAll('canvas').length === 1, 'Expected one canvas')
      check(canvas.clientWidth === innerWidth && canvas.clientHeight === innerHeight, 'Canvas does not fill viewport')
      check(Math.abs(c.aspect - innerWidth / innerHeight) < 1e-6, 'Aspect mismatch')
      const p = c.position.clone()
      const frame = a.getVehicleBounds().makeEmpty()
      for (const mesh of a.getVehicleMeshes()) {
        const m = c.projectionMatrix.clone().multiply(c.matrixWorldInverse).multiply(mesh.matrixWorld)
        const verts = mesh.geometry.getAttribute('position')
        for (let i = 0; i < verts.count; i++) frame.expandByPoint(p.fromBufferAttribute(verts, i).applyMatrix4(m))
      }
      const width = frame.getSize(p).x / 2
      const height = p.y / 2
      const { x, y } = frame.getCenter(p)
      const wheels = a.getWheelPositions()
      const nose = wheels.frontLeft.project(c), tail = wheels.rearLeft.project(c)
      if (vertical) {
        check(nose.y > tail.y && Math.abs(nose.x - tail.x) < .01, 'Front must point up')
        check(Math.abs(x) < .025 && Math.abs(y + .12) < .025, 'Radar view not centred')
        check(Math.abs(height - .58) < .015, 'Radar height out of range')
      } else {
        check(nose.x < tail.x, 'Front must face left')
        check(Math.abs(x) < .025 && Math.abs(y + .066) < .035, 'Side view not centred')
        check(Math.abs(width - (innerWidth < innerHeight ? .87 : .65)) < .025, 'Side width out of range')
      }
      check(frame.min.y > -1 && frame.max.y < 1, 'Vertical clipping')
      return { viewport: [innerWidth, innerHeight], width, height, center: [.5 + x / 2, .5 - y / 2] }
    }
    return { a, check, wait, pose, matches, controls, safety, stats, measure, chapters }
  }, CHAPTERS)
  report.landscape = await test.evaluate(t => t.measure())
  report.radarTop = await test.evaluate(t => {
    t.a.setCameraPreset('radarTop', 0)
    const result = t.measure(true)
    t.a.setCameraPreset('side', 0)
    return result
  })
  const resize = async (width, height) => {
    await page.setViewportSize({width, height})
    await page.waitForFunction(() => Math.abs(window.pagani.getCamera().aspect - innerWidth / innerHeight) < 1e-6)
  }
  await resize(390, 844)
  report.portrait = await test.evaluate(t => t.measure())
  await resize(960, 540)

  const drag = async () => {
    await page.mouse.move(390, 242)
    await page.mouse.down()
    await page.mouse.move(635, 280, { steps:5 })
    await page.mouse.up()
  }
  const position = () => test.evaluate(t => t.pose().slice(0, 3))
  const wait = seconds => test.evaluate((t, seconds) => t.wait(seconds), seconds)
  const delta = (p, q) => Math.hypot(...p.map((x, i) => x - q[i]))
  const start = await position()
  await drag()
  await wait(.35)
  const moved = await position()
  assert.ok(delta(start, moved) > .1, 'No orbit from pointer drag')
  await page.mouse.wheel(0, -230)
  await wait(.25)
  const zoomed = await position()
  assert.ok(Math.hypot(...moved) - Math.hypot(...zoomed) > .15, 'Wheel did not zoom in')
  await test.evaluate(t => {
    t.a.setControlsEnabled(false)
    t.a.setCameraPreset('rear', .2)
  })
  await wait(.25)
  const locked = await position()
  await drag()
  await page.mouse.wheel(0, 140)
  await wait(.1)
  assert.ok(delta(locked, await position()) < 1e-6, 'External lock did not persist')
  await test.evaluate(t => {
    t.a.setCameraPreset('frontLeft', 1.1)
    t.a.setControlsEnabled(true)
  })
  await drag()
  await wait(1.12)
  const restored = await position()
  await drag()
  await wait(.15)
  assert.ok(delta(restored, await position()) > .1, 'Input not restored after tween')
  report.pointerCapture = await test.evaluate(t => t.controls)
  assert.deepEqual(report.pointerCapture, [true, false, false, true])
  report.camera = await test.evaluate(async (t, names) => {
    const { a, check, wait, matches, pose } = t
    const refs = {}
    for (const name of names) {
      a.setCameraPreset(name, 0)
      t.safety()
      refs[name] = pose()
    }
    a.setCameraPreset('side', 0)
    a.setCameraPreset('radar', .8)
    await wait(.12)
    const halfway = pose()
    check(!matches(halfway, refs.side) && !matches(halfway, refs.radar), 'Missing intermediate camera pose')
    a.setCameraPreset('frontRight', .19)
    check(matches(halfway, pose()), 'Camera jumped on interruption')
    await wait(.24)
    check(matches(refs.frontRight, pose()), 'Wrong destination after interruption')
    for (const name of names) {
      a.setCameraPreset(name, .17)
      await wait(.19)
      check(matches(refs[name], pose()), 'Wrong destination at ' + name)
    }
    const events = []
    const off = a.onChapterChange((next, prev) => events.push([prev, next]))
    for (const name of ['dimensions', 'aerodynamics', 'radar', 'hero']) {
      const previous = a.getChapter()
      a.setChapter(name)
      a.setChapter(name)
      await wait(1.23)
      check(a.getChapter() === name && matches(refs[t.chapters[name]], pose()), 'Chapter camera ' + name)
      check(events.at(-1).join() === [previous, name].join(), 'Chapter callback order')
    }
    off()
    check(events.length === 4, 'Duplicate chapter callbacks')
    check(t.stats.failures === 0, 'Camera safety violation')
    return { presets:names.length, events, ...t.stats }
  }, CAMERA_PRESETS)
  report.paint = await test.evaluate(async (t, palette) => {
    const { a, wait, check } = t
    const paint = a.getVehicleMaterials().paint[0]
    const meshes = a.getVehicleMeshes()
    check(meshes.filter(m => m.material === paint).length === 1, 'Expected one paint mesh')
    const state = () => JSON.stringify(meshes.map(({material:m}) => [
      m.uuid, m === paint ? null : m.color.toArray(), m.emissive?.toArray(), m.emissiveIntensity,
      m.roughness, m.metalness, m.clearcoat, m.clearcoatRoughness, m.ior, m.opacity, m.normalScale?.toArray(),
      Object.entries(m).filter(([, value]) => value?.isTexture).map(([key, tex]) => [key, tex.uuid]),
    ]))
    const initial = state()
    t.stable = () => check(state() === initial, 'Unexpected non-paint or PBR change')
    const distance = (x, y) => Math.hypot(x.r-y.r, x.g-y.g, x.b-y.b)
    a.setCarColor('yellow', 0)
    const result = {}
    for (const [key, hex] of Object.entries(palette)) {
      const begin = paint.color.clone(), end = begin.clone().set(hex)
      a.setCarColor(key, .32)
      check(distance(begin, paint.color) < 1e-6, 'Instant paint jump')
      await wait(.135)
      const fraction = distance(begin, paint.color) / distance(begin, end)
      check(fraction > .01 && fraction < .99, 'Missing paint interpolation at ' + key)
      t.stable()
      await wait(.21)
      check(distance(end, paint.color) < 1e-6, 'Wrong final colour at ' + key)
      t.stable()
      result[key] = { hex, fraction }
    }
    a.setCarColor('cyan', 0)
    return result
  }, PALETTE)

  // Sample a door region in a real compositor screenshot, not a material preview.
  async function door() {
    await wait(.1)
    const bytes = await page.screenshot({ clip:{x:432, y:279, width:94, height:24} })
    return page.evaluate(async base64 => {
      const blob = await (await fetch('data:image/png;base64,' + base64)).blob()
      const image = await createImageBitmap(blob)
      const ctx = new OffscreenCanvas(image.width,image.height).getContext('2d')
      ctx.drawImage(image,0,0)
      const data = ctx.getImageData(0,0,image.width,image.height).data
      image.close()
      return Array.from(data)
    }, bytes.toString('base64'))
  }
  const diff = (x, y) => x.reduce((sum, v, i) => sum + Math.abs(v - y[i]), 0) / (x.length * .75)
  const before = await door()
  const wrap = value => test.evaluate((t, v) => { t.a.setWrap(v); t.stable() }, value)
  await wrap('wrap1')
  const one = await door()
  await wrap('wrap2')
  const two = await door()
  await test.evaluate(t => t.a.setCarColor('cyan', .22))
  await wait(.28)
  const clear = await door()
  report.wrap = { first:diff(before,one), second:diff(before,two), between:diff(one,two), restored:diff(before,clear) }
  assert.ok(Math.min(report.wrap.first, report.wrap.second, report.wrap.between) > 2 && report.wrap.restored < 2,
    'Rendered wrap changes or restoration failed ' + JSON.stringify(report.wrap))

  report.contract = await test.evaluate(async t => {
    const { a, check, wait } = t
    const invalid = [
      [() => a.setChapter('unknown'), RangeError], [() => a.setCameraPreset('unknown'), RangeError],
      [() => a.setCameraPreset('side',-1), RangeError], [() => a.setCameraPreset('side',NaN), RangeError],
      [() => a.setCarColor('unknown'), TypeError], [() => a.setCarColor('olive',-1), RangeError],
      [() => a.setWrap('unknown'), TypeError], [() => a.setLook('D'), RangeError],
      [() => a.registerUpdate(false), TypeError],
    ]
    for (const [call, kind] of invalid) {
      let error
      try { call() } catch (e) { error = e }
      check(error instanceof kind, 'Invalid input accepted ' + call)
    }
    let ready = 0, updates = 0, disposed = 0
    a.onVehicleReady(root => { if (root === a.getVehicle()) ready++ })
    const stop = a.registerEffect('test-effects', {
      init(api) { check(api === a, 'Wrong lifecycle API') },
      update(dt) { if (dt > 0) updates++ },
      dispose() { disposed++ },
    })
    await wait(.08)
    stop()
    stop()
    const previous = updates
    await wait(.06)
    check(ready === 1 && disposed === 1 && updates > 0 && updates === previous, 'Lifecycle error')
    const texture = a.getVehicleMaterials().carbon[0].map.clone()
    let releases = 0
    texture.addEventListener('dispose', () => releases++)
    for (const item of [texture, null, texture, 'wrap1', texture]) {
      a.setWrap(item)
      await wait(.05)
      t.stable()
    }
    window.dispatchEvent(new PageTransitionEvent('pagehide', {persisted:false}))
    check(!window.pagani && releases === 0, 'Host disposed a caller-owned texture or failed to stop')
    texture.dispose()
    check(releases === 1, 'Caller release failed')
    return { invalid:invalid.length, ready, updates, disposed, releases }
  })
  assert.deepEqual(errors, [], 'Browser errors detected')
  console.log(JSON.stringify(report, null, 2))
} catch (error) {
  console.error({ report, errors })
  throw error
} finally {
  await browser.close()
}
