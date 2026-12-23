// Node adapter for the Vite dev server. The modules only run inside the measured page.
// SIM_MODULE=scripts/sim.mjs SIM_EFFECTS=BC URL=http://127.0.0.1:5173/ OUT=.work/perf/abc.json node scripts/measure-performance.mjs
import assert from 'node:assert/strict'

const selected = process.env.SIM_EFFECTS || 'BC'
const base = process.env.SIM_BASE || '/examples/'
assert.ok(['B','C','BC'].includes(selected), 'SIM_EFFECTS must be B, C or BC')
export const label = 'A+' + [...selected].join('+') + ' examples'

export async function attach(page) {
  const session = await page.evaluateHandle(async ({ selected, base }) => {
    const api = window.pagani, active = [], effects = {}
    const directory = new URL(base, location.href)
    if (directory.origin !== location.origin) throw new Error('Examples must be served by this Vite instance')
    const original = new Map(api.getVehicleMeshes().map(mesh => [mesh,mesh.material]))
    const originalMounts = api.getEnvironmentGroup?.().children.length ?? null
    const afterRender = () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
    function release() {
      for (const off of active.splice(0).reverse()) { off(); off() }
    }
    try {
      for (const key of selected) {
        const id = key.toLowerCase()
        const module = await import(new URL(id + '.js',directory).href)
        const example = module['create' + key]()
        const counters = { init: 0, updates: 0, dispose: 0 }
        const off = api.registerEffect('mock-' + id, {
          init(host) { example.init(host); counters.init++ },
          update(dt) { example.update(dt); counters.updates++ },
          dispose() { example.dispose(); counters.dispose++ },
        })
        effects[key] = { example, counters }
        active.push(off)
      }
      await afterRender()
    } catch (error) { release(); throw error }
    const overrides = () => [...original].filter(([mesh, mat]) => mesh.material !== mat).length
    const changedMeshes = overrides()
    return async () => {
      const projected = effects.C?.example.screen
      const projectedPoint = projected ? { x: projected.x, y: projected.y } : null
      const before = Object.values(effects).reduce((n,x) => n+x.counters.updates,0)
      release()
      await afterRender()
      const after = Object.values(effects).reduce((n,x) => n+x.counters.updates,0)
      return {
        directory: directory.pathname, changedMeshes, projectedPoint,
        materialsRestored: overrides() === 0, updatesAfterRemoval: after - before,
        mountsRestored: originalMounts === (api.getEnvironmentGroup?.().children.length ?? null),
        effects: Object.fromEntries(Object.entries(effects).map(([id,{ example, counters }]) =>
          [id,{ ...counters, frames: example.frames }])),
      }
    }
  }, { selected, base })
  return async () => {
    try {
      const result = await session.evaluate(stop => stop())
      for (const id of selected) {
        const effect = result.effects[id]
        assert.equal(effect.init,1)
        assert.equal(effect.dispose,1)
        assert.ok(effect.updates > 0 && effect.frames > 0, 'Inactive example ' + id)
      }
      if (selected.includes('B')) assert.ok(result.changedMeshes > 0, 'No glass override applied')
      assert.equal(result.materialsRestored,true)
      assert.equal(result.mountsRestored,true)
      assert.equal(result.updatesAfterRemoval,0)
      return result
    } finally { await session.dispose() }
  }
}
