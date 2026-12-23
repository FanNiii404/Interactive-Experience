// Run against the Vite development server. The examples are not public app assets.
import assert from 'node:assert/strict'
import { openBrowser } from './browser.mjs'

const url = process.env.URL || 'http://127.0.0.1:5173/'
const browser = await openBrowser()
const errors = []

// Hold the GLB so even a warm local cache cannot race the early subscription tests.
async function run(mode, cancel = false) {
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } })
  page.on('pageerror', e => errors.push(e.message))
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()) })
  let release
  const gate = new Promise(resolve => { release = resolve })
  await page.route('**/*.glb*', async route => { await gate; await route.continue() })
  try {
    const request = page.waitForRequest('**/*.glb*')
    await page.goto(url, { waitUntil: 'domcontentloaded' })
    await request
    const test = await page.evaluateHandle(async mode => {
      const api = window.pagani
      const { createB } = await import('/examples/b.js')
      const { createC } = await import('/examples/c.js')
      const check = (ok, message) => { if (!ok) throw Error(mode + ' ' + message) }
      check(api && !api.getVehicle(), 'expected pending model')
      const data = { mode, cancelled: 0, ready: 0, ticks: 0, progress: [], chapters: [], motion: [] }
      const stop = api.onVehicleReady(() => { data.cancelled++ })
      stop()
      stop()
      api.onVehicleReady(root => { if (root === api.getVehicle()) data.ready++ })
      api.onVehicleLoadProgress(({id,progress}) => data.progress.push([id,progress]))
      api.onChapterChange((next,previous) => data.chapters.push([next,previous]))
      api.onCameraTransition(event => data.motion.push(event.type))
      api.registerUpdate(() => { data.ticks++ })
      const b = mode.includes('B') ? createB() : null
      const c = mode.includes('C') ? createC() : null
      function mount() {
        const removeB = b && api.registerEffect('mock-b', b)
        const removeC = c && api.registerEffect('mock-c', c)
        return () => { removeC?.(); removeB?.() }
      }
      // Unregister both examples while loading and reuse the same effect names.
      const early = mount()
      early()
      early()
      const unmount = mount()
      const snapshot = () => JSON.stringify([data,b?.frames,c?.frames])
      return { api, data, b, c, mount, unmount, check, snapshot }
    }, mode)

    if (cancel) {
      await test.evaluate(t => {
        t.api.dispose()
        t.api.dispose()
        t.atDisposal = t.snapshot()
      })
      release()
      // Wait for any late fetch/decode completion after cancellation.
      await page.waitForLoadState('networkidle')
      return await test.evaluate(t => {
        t.check(!window.pagani && !t.api.getVehicle(), 'late vehicle resurrected')
        t.check(!t.data.ready && !t.data.ticks && t.snapshot() === t.atDisposal, 'late callback')
        return { mode: 'cancel during GLB load', ready: t.data.ready, ticks: t.data.ticks }
      })
    }

    release()
    await page.waitForFunction(() => window.pagani?.getElapsedTime() > .1)
    return await test.evaluate(async t => {
      const { api, b, c, data, check } = t
      const canvas = api.getRenderer().domElement
      const tick = () => new Promise((resolve, reject) => {
        const timer = setTimeout(() => { off(); reject(Error('Host clock stopped')) }, 10000)
        const off = api.registerUpdate(() => { off(); clearTimeout(timer); resolve() })
      })
      const scene = api.getScene(), camera = api.getCamera()
      check(document.querySelectorAll('canvas').length === 1, 'extra canvas')
      check(data.ready === 1 && !data.cancelled && data.ticks > 0, 'early callback counts')
      let late = 0
      api.onVehicleReady(() => { late++ })()
      check(late === 1, 'late subscriber')
      check(data.progress.length && data.progress.every(([id,p]) => id && Number.isFinite(p) && p >= 0 && p <= 1),
        'invalid load progress')
      const depth = api.getDepthInfo()
      check(depth.near === camera.near && depth.far === camera.far && 'texture' in depth, 'depth metadata')
      check(typeof api.registerPostPass === 'function', 'post hook')
      const environment = api.getEnvironmentGroup()
      check(environment && environment !== api.getVehicle() && environment.parent === scene, 'environment mount')
      const mountCount = () => environment.children.filter(o => o.name === 'Example C environment').length
      check(mountCount() === Number(Boolean(c)), 'unexpected mounts')
      const meshes = api.getVehicleMeshes()
      check(api.getVehicleBounds().isBox3 && Object.keys(api.getWheelPositions()).length === 4 &&
        api.getVehicleMaterials().paint.length, 'vehicle metadata')
      let duplicate = false
      const offDup = api.registerEffect('duplicate', {})
      try { api.registerEffect('duplicate', {}) } catch { duplicate = true }
      offDup()
      check(duplicate, 'duplicate registration')
      const original = new Map(meshes.map(m => [m, api.getOriginalMaterial(m)]))
      const groupMesh = group => meshes.find(m => original.get(m).userData?.group === group)
      const paint = groupMesh('paint'), glass = groupMesh('glass')
      check(glass && paint && groupMesh('carbon') && groupMesh('lights'), 'material groups')
      if (b) {
        check(b.frames > 0 && glass.material !== original.get(glass), 'B inactive')
        const borrowed = glass.material
        t.releases = 0
        borrowed.addEventListener('dispose', () => { t.releases++ })
        // Competing effects: high priority wins, then the last equal-priority layer.
        const low = borrowed.clone(), high = borrowed.clone()
        const offLow = api.overrideVehicleMaterials({ glass: low }, 1)
        check(glass.material === borrowed, 'priority order')
        const offTie = api.overrideVehicleMaterials({ glass: high }, 10)
        check(glass.material === high, 'tie order')
        offTie()
        check(glass.material === borrowed, 'unwind equal priority')
        offLow()
        const offTop = api.overrideVehicleMaterials({ glass: high, paint: high, carbon: high, lights: high }, 20)
        check(['glass','paint','carbon','lights'].every(k => groupMesh(k).material === high), 'multi-group layer')
        api.setCarColor('orange', 0)
        api.setWrap('wrap2')
        api.setLightsEnabled(false)
        await tick()
        offTop()
        offTop()
        check(original.get(paint).color.getHex() === 0xff782c && paint.material === original.get(paint),
          'colour changed under overlay')
        check(!api.getLightsEnabled() && original.get(groupMesh('carbon')) === groupMesh('carbon').material,
          'lights or carbon state lost')
        // Read the rendered door after release and compare with an explicit
        // application of the same wrap. Sample inside the host's render task.
        const sample = async () => {
          await tick()
          const ctx = new OffscreenCanvas(94,24).getContext('2d')
          ctx.drawImage(canvas,432,279,94,24,0,0,94,24)
          return ctx.getImageData(0,0,94,24).data
        }
        const diff = (a,b) => a.reduce((total,x,i) => total + Math.abs(x-b[i]),0)/(a.length*.75)
        const restored = await sample()
        api.setWrap('wrap1')
        const other = await sample()
        api.setWrap('wrap2')
        const expected = await sample()
        check(diff(restored,expected) < 2 && diff(other,expected) > 2, 'latest wrap not restored')
        low.dispose()
        high.dispose()
      }
      if (c) {
        check(c.frames > 0 && c.screen && c.progress, 'C inactive')
        const anchors = api.getVehicleAnchors()
        const point = anchors.frontLeft ?? Object.values(anchors)[0]
        const projected = point.clone().project(camera)
        const rect = canvas.getBoundingClientRect()
        check(c.screen.visible && Math.abs(c.screen.x - (rect.left + (1 + projected.x)*rect.width/2)) < .01 &&
          Math.abs(c.screen.y - (rect.top + (1 - projected.y)*rect.height/2)) < .01, 'CSS projection')
        c.requestView('front', .35)
        c.requestView('side', 0)
        check(c.transition.type === 'end' && data.motion.slice(-4).join() === 'start,interrupt,start,end',
          'interrupted camera transition')
      }
      for (const chapter of ['dimensions','aerodynamics','radar','hero']) {
        api.setChapter(chapter)
        api.setChapter(chapter)
        await tick()
      }
      check(data.chapters.length === 4 && api.getChapter() === 'hero', 'chapter notifications')
      api.setCameraPreset('side', 0)
      api.setControlsEnabled(true)
      t.unmount()
      t.unmount()
      if (b) check(t.releases === 1, 'borrowed material disposal')
      const count = [b?.frames, c?.frames].join()
      await tick()
      check([b?.frames, c?.frames].join() === count && !mountCount(), 'unregister failed')
      check(meshes.every(m => m.material === original.get(m)), 'original materials not restored')
      for (let i = 0; i < 3; i++) {
        const off = t.mount()
        await tick()
        off()
        check(meshes.every(m => m.material === original.get(m)) && !mountCount(), 'repeat cleanup')
      }
      // Also leave both examples attached once, to exercise host-owned teardown.
      t.mount()
      await tick()
      const renderer = api.getRenderer()
      const gl = renderer.getContext()
      api.dispose()
      api.dispose()
      const stopped = t.snapshot()
      let disposedError = false
      try { api.onVehicleReady(() => { data.ready++ }) }
      catch (e) { disposedError = /disposed/i.test(e.message) }
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
      check(disposedError && stopped === t.snapshot() && !window.pagani, 'callback after disposal')
      check(!mountCount() && !scene.children.length && !api.getVehicle(), 'scene teardown')
      check(!renderer.info.memory.geometries && !renderer.info.memory.textures && !renderer.info.programs.length,
        'render resource leak')
      check(gl.getError() === gl.NO_ERROR, 'WebGL error')
      return { mode:data.mode, ready:data.ready, frames:data.ticks, b:b?.frames, c:c?.frames,
        chapters:data.chapters.length, progress:data.progress.map(pair => pair[1]), disposed:true }
    })
  } finally {
    release()
    await page.close()
  }
}

try {
  for (const mode of ['A', 'A+B', 'A+C', 'A+B+C']) console.log(await run(mode))
  console.log(await run('A+B+C', true))
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
