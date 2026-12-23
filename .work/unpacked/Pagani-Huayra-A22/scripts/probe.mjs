import {openBrowser,device} from './browser.mjs'
import assert from 'node:assert/strict'
const browser = await openBrowser()
try {
  const page = await browser.newPage({viewport:{width:1920,height:1080}})
  page.on('pageerror',e=>console.error(e))
  await page.goto(process.env.URL || 'http://127.0.0.1:5173/')
  await page.waitForFunction(()=>window.pagani)
  const probe = await page.evaluate(() => {
    const a=window.pagani
    const events=[]
    const off=a.onChapterChange((n,p)=>events.push([n,p]))
    const stop=a.registerEffect('probe',{init(api){events.push(api===a)},dispose(){events.push('disposed')}})
    a.setChapter('dimensions')
    a.setChapter('hero')
    off(); stop(); stop()
    return {keys:Object.keys(a),events,scene:a.getScene().isScene,camera:a.getCamera().isPerspectiveCamera,renderer:a.getRenderer().isWebGLRenderer}
  })
  assert.deepEqual(probe.events,[true,['dimensions','hero'],['hero','dimensions'],'disposed'])
  assert.ok(probe.scene && probe.camera && probe.renderer)
  for (const name of 'getScene getRenderer getCamera getVehicle getVehicleBounds getVehicleMeshes getWheelPositions getVehicleMaterials setCarColor setWrap setChapter setCameraPreset setControlsEnabled registerUpdate registerEffect onVehicleReady onChapterChange'.split(' ')) assert.ok(probe.keys.includes(name))
  console.log({...probe,...await page.evaluate(device)})
} finally { await browser.close() }
