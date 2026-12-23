// Deterministic tests of the finish controller, independent of browser frame rates.
import assert from 'node:assert/strict'
import { Texture, ShaderLib } from 'three'
import { createFinish, PALETTE } from '../src/materials/finish.js'

const maps = { wrap1: new Texture(), wrap2: new Texture() }
const custom = new Texture()
let callerDisposed = false
custom.addEventListener('dispose', () => { callerDisposed = true })
const finish = createFinish(maps)
const { paint, setLook, setWrap, setCarColor, update } = finish
const shader = { ...ShaderLib.physical, uniforms: {} }
paint.onBeforeCompile(shader)
const { coatingMap, coatingWeight } = shader.uniforms
const optics = () => [paint.metalness, paint.roughness, paint.clearcoat, paint.clearcoatRoughness, paint.ior]
const start = optics()
for (const [key, hex] of Object.entries(PALETTE)) {
  setCarColor(key, 0)
  assert.equal('#' + paint.color.getHexString(), hex)
  assert.deepEqual(optics(), start)
}
setCarColor('cyan', 0)
const original = paint.color.clone()
setCarColor('pink', 1)
update(0.5)
assert.ok(!paint.color.equals(original))
const halfway = paint.color.clone()
setCarColor('olive', 0.65)
assert.ok(paint.color.equals(halfway))
update(1)
assert.equal('#' + paint.color.getHexString(), PALETTE.olive)
for (const key of Object.keys(maps)) {
  setWrap(key)
  assert.equal(coatingMap.value, maps[key])
  assert.equal(coatingWeight.value, 1)
}
setWrap(custom)
setCarColor('silver', 1)
update(0.5)
assert.equal(coatingMap.value, custom)
assert.equal(coatingWeight.value, 0.5)
update(0.5)
assert.equal(coatingWeight.value, 0)
assert.equal(coatingMap.value, null)
assert.deepEqual(optics(), start)
setLook('B')
assert.notDeepEqual(optics(), start)
setLook('C')
assert.notDeepEqual(optics(), start)
setLook('A')
assert.deepEqual(optics(), start)
assert.throws(() => setLook('D'), RangeError)
assert.throws(() => setCarColor('unknown'), TypeError)
assert.throws(() => setCarColor('cyan', -1), RangeError)
assert.throws(() => setWrap('unknown'), TypeError)
setWrap(custom)
finish.dispose()
assert.equal(callerDisposed, false)
paint.dispose()
for (const tex of Object.values(maps)) tex.dispose()
custom.dispose()
console.log('OK: 7 finishes, 2 wraps, smooth interruptions, optical invariants, 3 looks, caller ownership.')
