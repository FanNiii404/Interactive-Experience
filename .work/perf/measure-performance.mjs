// Run from repository root against the production preview. Uses the host loop.
// URL=http://127.0.0.1:4173/ OUT=docs/performance-a19.json node scripts/measure-performance.mjs
import assert from 'node:assert/strict'
import os from 'node:os'
import { execFileSync } from 'node:child_process'
import { dirname, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
const { openBrowser, device } = await import(pathToFileURL(resolve('scripts/browser.mjs')))

const env = process.env
const url = env.URL || 'http://127.0.0.1:4173/'
const output = env.OUT || '.work/perf/a19.json'
const viewport = { width: 1920, height: 1080 }, deviceScaleFactor = 1
const cabin = (env.CABIN_PRESETS || 'cockpit,driver').split(',')
const simulation = env.SIM_MODULE ? await import(pathToFileURL(resolve(env.SIM_MODULE))) : null
if (simulation) assert.equal(typeof simulation.attach, 'function', 'Expected attach(page) in SIM_MODULE')
const stages = [
  { name: 'idle', ms: 2400 },
  { name: 'orbit', ms: 2500 },
  { name: 'zoom', ms: 2250 },
  { name: 'paints', ms: 3850, every: 530, values: ['cyan','olive','silver','mauve','pink','orange','yellow'] },
  { name: 'wraps', ms: 2400, every: 800, values: ['wrap1','wrap2',null] },
  { name: 'transitions', ms: 3750, every: 600, values: ['frontLeft','front','rear45','radarWide','wheel','side'] },
  { name: 'cabin', ms: 3900, every: 1200, values: [...cabin,'side'] },
]
assert.equal(cabin.length, 2, 'CABIN_PRESETS needs two names')
const glb = await readFile('public/models/pagani/huayra.glb')
const model = JSON.parse(glb.subarray(20,20 + glb.readUInt32LE(12)))
const { dependencies, devDependencies } = JSON.parse(await readFile('package.json','utf8'))
const start = performance.now()
const errors = []
const report = {
  date: new Date().toISOString(), url, mode: simulation ? 'simulated' : 'A',
  simulation: simulation?.label ?? null, realIntegration: 'not measured',
  baseline: { cpu: 'Apple M5', width: 1920, height: 1080, approximateFps: 60 },
  host: { cpu: os.cpus()[0]?.model, arch: os.arch(), memoryBytes: os.totalmem(), node: process.version,
    os: os.type() === 'Darwin' ? 'macOS ' + execFileSync('sw_vers',['-productVersion'],{ encoding: 'utf8' }).trim() : os.version() },
  viewport, deviceScaleFactor, packages: { ...dependencies, ...devDependencies },
  asset: { glbBytes: glb.length, extensions: model.extensionsUsed },
  method: {
    lifecycle: 'Same page and browser context, three navigations. Later loads can use the HTTP cache.',
    interactive: 'First onVehicleReady callback where an enabled controls request is accepted, measured from navigation.',
    frames: 'Host update through submit, wall-clock intervals between completed submissions. No GPU queries in FPS stages.',
    gpu: 'Separate EXT_disjoint_timer_query_webgl2 passes around reflection and post-render commands. Disjoint samples discarded.',
    vsync: 'Unknown. Cadence close to 60 Hz does not establish spare GPU capacity.',
    heap: 'Optional Chromium JS heap estimate, no forced GC. Renderer counters are not driver memory.',
  },
  runs: [], errors,
}

// Install before the ES module starts. The first control request is idempotent.
function markInteractive() {
  function bind() {
    const api = window.pagani
    if (!api) return requestAnimationFrame(bind)
    api.onVehicleReady(() => {
      if (!api.getVehicle() || !api.getCamera()) throw new Error('Ready callback had no vehicle or camera')
      api.setControlsEnabled(true)
      performance.mark('perf-controls-accepted')
    })
  }
  window.addEventListener('DOMContentLoaded', bind, { once: true })
}

function browserProbe() {
  const api = window.pagani, renderer = api.getRenderer(), gl = renderer.getContext()
  const canvas = renderer.domElement, camera = api.getCamera()
  const timer = gl.getExtension('EXT_disjoint_timer_query_webgl2')
  const afterFrame = () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
  function snapshot() {
    return {
      ...renderer.info.memory, programs: renderer.info.programs?.length ?? null,
      jsHeapBytes: performance.memory?.usedJSHeapSize ?? null,
      width: gl.drawingBufferWidth, height: gl.drawingBufferHeight,
      cssWidth: canvas.clientWidth, cssHeight: canvas.clientHeight,
      pixelRatio: window.devicePixelRatio, effectivePixelRatio: gl.drawingBufferWidth / canvas.clientWidth,
    }
  }
  function load() {
    const time = name => performance.getEntriesByName(name)[0]?.startTime ?? null
    const entries = performance.getEntriesByType('resource')
    return {
      vehicleReadyMs: time('vehicle-ready'), interactiveMs: time('perf-controls-accepted'),
      firstSubmitMs: time('vehicle-first-submit'), initialQuality: api.getQuality(),
      resourcesEncodedBytes: entries.reduce((sum, r) => sum + r.encodedBodySize, 0),
      models: entries.filter(r => /\.(glb|gltf)(\?|$)/i.test(r.name)).map(r => ({
        file: new URL(r.name).pathname, durationMs: r.duration, encodedBytes: r.encodedBodySize, transferBytes: r.transferSize,
      })),
      script: entries.filter(r => r.initiatorType === 'script' || /\.js$/.test(r.name)).map(r => new URL(r.name).pathname),
    }
  }
  function graphics() {
    const arrays = new Set(), maps = new Set(), materials = new Set(), geometries = new Set()
    let meshes = 0, triangles = 0, vertices = 0
    api.getVehicle().traverseVisible(mesh => {
      if (!mesh.isMesh) return
      meshes++
      const geo = mesh.geometry
      geometries.add(geo)
      const count = mesh.isInstancedMesh ? mesh.count : 1
      vertices += geo.attributes.position.count * count
      triangles += (geo.index?.count ?? geo.attributes.position.count) * count / 3
      for (const attr of [...Object.values(geo.attributes),geo.index]) {
        if (attr) arrays.add(attr.isInterleavedBufferAttribute ? attr.data.array.buffer : attr.array.buffer)
      }
      for (const mat of [mesh.material].flat()) {
        materials.add(mat)
        for (const value of Object.values(mat)) if (value?.isTexture) maps.add(value)
      }
    })
    return {
      meshes, triangles, vertices, uniqueMaterials: materials.size, uniqueGeometries: geometries.size,
      geometryArrayBufferBytes: [...arrays].reduce((n, buffer) => n + buffer.byteLength, 0),
      directMaterialTextures: maps.size, mipmappedTextures: [...maps].filter(t => t.generateMipmaps || t.mipmaps.length).length,
      maxSamples: gl.getParameter(gl.MAX_SAMPLES), maxTextureSize: gl.getParameter(gl.MAX_TEXTURE_SIZE),
      context: gl.getContextAttributes(), gpuTimer: Boolean(timer), memory: snapshot(),
    }
  }
  function stats(samples) {
    if (!samples.length) return null
    const sorted = [...samples].sort((a,b) => a-b)
    const at = q => sorted[Math.ceil(q * sorted.length)-1]
    return { min: sorted[0], median: at(.5), p95: at(.95), p99: at(.99), max: sorted.at(-1) }
  }
  async function prepare(quality) {
    api.setQuality(quality)
    api.setControlsEnabled(true)
    api.setCameraPreset('side',0)
    api.setCarColor('cyan',0)
    await afterFrame()
    return api.getQuality()
  }
  let running
  function begin({ name, ms, every, values = [] }) {
    api.setCameraPreset('side',0)
    if (name === 'paints') api.setCarColor('yellow',0)
    const origin = camera.position.clone()
    const times = [], calls = [], triangles = [], dimensions = {}, actions = []
    let movement = 0
    running = new Promise((resolve,reject) => {
      const timeout = setTimeout(() => { off(); reject(new Error('Stalled stage ' + name)) }, ms + 10000)
      const off = api.registerUpdate(() => {
        try {
          const elapsed = times.length ? performance.now() - times[0] : 0
          if (actions.length < values.length && elapsed >= actions.length * every) {
            const value = values[actions.length]
            if (name === 'paints') api.setCarColor(value,.46)
            else if (name === 'wraps') api.setWrap(value)
            else api.setCameraPreset(value, name === 'cabin' ? .85 : .72)
            actions.push({ value, ms: elapsed })
          }
          movement = Math.max(movement, origin.distanceTo(camera.position))
          queueMicrotask(() => {
            times.push(performance.now())
            calls.push(renderer.info.render.calls)
            triangles.push(renderer.info.render.triangles)
            const pixels = gl.drawingBufferWidth + 'x' + gl.drawingBufferHeight
            dimensions[pixels] = (dimensions[pixels] || 0) + 1
            const durationMs = times.at(-1) - times[0]
            if (durationMs < ms) return
            clearTimeout(timeout)
            off()
            const intervals = times.slice(1).map((time,i) => time - times[i])
            resolve({
              name, actions, intervals: intervals.length, durationMs, fps: 1000 * intervals.length / durationMs,
              frameMs: stats(intervals), over25ms: intervals.filter(n => n > 25).length,
              near60HzFraction: intervals.filter(n => Math.abs(n - 1000/60) <= 2).length / intervals.length,
              calls: stats(calls), triangles: stats(triangles), dimensions, maxCameraTravel: movement, memory: snapshot(),
            })
          })
        } catch (error) { clearTimeout(timeout); off(); reject(error) }
      })
    })
  }
  async function gpu(moving) {
    if (!timer) return { supported: false }
    api.setCameraPreset('side',0)
    await afterFrame()
    if (moving) api.setCameraPreset('frontRight',3.5)
    const pending = [], values = [], sizes = new Set()
    let submitted = 0, disjoints = 0, frames = 0
    function discard() { for (const query of pending.splice(0)) gl.deleteQuery(query) }
    return new Promise((resolve,reject) => {
      const timeout = setTimeout(() => { off(); discard(); reject(new Error('Stalled GPU probe')) }, 12000)
      const off = api.registerUpdate(() => {
        frames++
        if (gl.getParameter(timer.GPU_DISJOINT_EXT)) { discard(); disjoints++ }
        while (pending.length && gl.getQueryParameter(pending[0],gl.QUERY_RESULT_AVAILABLE)) {
          const q = pending.shift()
          values.push(gl.getQueryParameter(q,gl.QUERY_RESULT) / 1e6)
          gl.deleteQuery(q)
        }
        if (submitted < 72) {
          sizes.add(gl.drawingBufferWidth + 'x' + gl.drawingBufferHeight)
          const q = gl.createQuery()
          gl.beginQuery(timer.TIME_ELAPSED_EXT,q)
          submitted++
          queueMicrotask(() => { gl.endQuery(timer.TIME_ELAPSED_EXT); pending.push(q) })
        } else if (!pending.length || frames > 180) {
          clearTimeout(timeout)
          off()
          discard()
          resolve({ supported: true, submitted, valid: values.length, disjoints, gpuMs: stats(values), sizes: [...sizes] })
        }
      })
    })
  }
  async function cleanup() {
    const before = snapshot(), scene = api.getScene()
    let callbacks = 0
    api.registerUpdate(() => callbacks++)
    api.dispose()
    api.dispose()
    const atShutdown = callbacks
    await afterFrame()
    return {
      before, after: snapshot(), sceneChildren: scene.children.length, callbacksAfterShutdown: callbacks - atShutdown,
      globalDetached: window.pagani !== api, glError: gl.getError(), contextLost: gl.isContextLost(),
    }
  }
  return { load, graphics, prepare, begin, finish: () => running, gpu, cleanup }
}

// Real Playwright input exercises OrbitControls, including damping and wheel handling.
async function manipulate(page, stage) {
  const { width, height } = viewport
  await page.mouse.move(width * .5,height * .5)
  const drag = stage.name === 'orbit'
  if (drag) await page.mouse.down()
  const start = performance.now()
  try {
    for (;;) {
      const progress = (performance.now() - start) / (stage.ms * .84)
      if (progress >= 1) break
      if (drag) {
        const angle = 2 * Math.PI * progress
        await page.mouse.move(width * (.5 + .35 * Math.sin(angle)),height * (.5 - .11 * Math.sin(angle * .5)))
      } else await page.mouse.wheel(0,progress < .5 ? -50 : 50)
      await page.waitForTimeout(drag ? 14 : 65)
    }
  } finally { if (drag) await page.mouse.up() }
}

async function run(page, quality) {
  await page.goto(url)
  await page.waitForFunction(() => window.pagani?.getVehicle() &&
    performance.getEntriesByName('vehicle-first-submit').length &&
    performance.getEntriesByName('perf-controls-accepted').length)
  const state = await page.evaluateHandle(browserProbe)
  const current = { requestedQuality: quality, load: await state.evaluate(t => t.load()) }
  report.runs.push(current)
  report.device ??= await page.evaluate(device)
  const disconnect = await simulation?.attach(page)
  current.quality = await state.evaluate((t,q) => t.prepare(q), quality ?? 'normal')
  if (quality) {
    await page.waitForTimeout(1200)
    current.graphics = await state.evaluate(t => t.graphics())
    current.stages = {}
    for (const stage of stages) {
      await state.evaluate((t,s) => t.begin(s),stage)
      if (['orbit','zoom'].includes(stage.name)) await manipulate(page,stage)
      const result = await state.evaluate(t => t.finish())
      current.stages[stage.name] = result
      console.log(quality, stage.name, result.fps.toFixed(2), 'FPS, P95', result.frameMs.p95.toFixed(2), 'ms')
    }
    current.gpu = { idle: await state.evaluate(t => t.gpu(false)), motion: await state.evaluate(t => t.gpu(true)) }
  }
  if (typeof disconnect === 'function') current.simulation = await disconnect()
  current.cleanup = await state.evaluate(t => t.cleanup())
  await state.dispose()
}

function validate() {
  assert.deepEqual(errors, [])
  assert.equal(report.runs.length, 3)
  for (const { requestedQuality, quality, load, stages: results, cleanup } of report.runs) {
    assert.ok(load.interactiveMs > 0 && load.firstSubmitMs > 0 && load.vehicleReadyMs > 0)
    assert.ok(load.models.length > 0)
    assert.equal(quality, requestedQuality ?? 'normal')
    if (requestedQuality) {
      for (const stage of stages) {
        const result = results[stage.name]
        assert.ok(result.intervals > 0 && result.calls.min > 0 && result.triangles.min > 0)
        assert.deepEqual(result.actions.map(a => a.value), stage.values ?? [])
        if (['orbit','zoom','transitions','cabin'].includes(stage.name)) assert.ok(result.maxCameraTravel > .01, stage.name)
      }
    }
    for (const key of ['geometries','textures','programs']) assert.equal(cleanup.after[key],0,key + ' after dispose')
    assert.equal(cleanup.sceneChildren,0)
    assert.equal(cleanup.callbacksAfterShutdown,0)
    assert.equal(cleanup.globalDetached,true)
    assert.equal(cleanup.glError,0)
    assert.equal(cleanup.contextLost,false)
  }
}

const browser = await openBrowser()
try {
  report.browser = browser.version()
  const page = await browser.newPage({ viewport, deviceScaleFactor })
  page.on('pageerror', error => errors.push(error.message))
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()) })
  await page.addInitScript(markInteractive)
  for (const quality of ['normal','high',null]) await run(page,quality)
  validate()
  report.passed = true
} catch (error) {
  report.passed = false
  report.failure = error.message
  throw error
} finally {
  await browser.close()
  report.durationSeconds = (performance.now() - start) / 1000
  await mkdir(dirname(output), { recursive: true })
  await writeFile(output, JSON.stringify(report,null,2) + '\n')
  console.log(output, report.durationSeconds.toFixed(1), 's')
}
