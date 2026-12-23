import {openBrowser,device} from './browser.mjs'
import {mkdir,writeFile,readFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
const [stage,...views]=process.argv.slice(2)
if(!/^A[0-9]{2}$/.test(stage)||!views.length)throw new Error('Use node scripts/stage.mjs A07 side frontLeft')
const folder='reference/refinement/'+stage
await mkdir(folder,{recursive:true})
const positions=JSON.parse(await readFile('reference/refinement/before/angles.json','utf8'))
const browser=await openBrowser()
const errors=[]
try{
  const page=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1})
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await page.goto(process.env.URL||'http://127.0.0.1:5173/')
  await page.waitForFunction(()=>window.pagani?.getElapsedTime()>.15)
  const records=[]
  for(const command of views){
    const state=await page.evaluate(async ({command,positions})=>{
      const api=window.pagani
      const [name,look,color,extra]=command.split('~')
      if (positions[name] && !api.getCameraPresets?.().includes(name)) {
        const view=positions[name], camera=api.getCamera()
        api.setControlsEnabled(false)
        camera.position.fromArray(view.position)
        camera.fov=view.fov
        camera.near=view.near
        camera.lookAt(...view.target)
        camera.updateProjectionMatrix()
        camera.updateMatrixWorld()
      } else {
        api.setControlsEnabled(true)
        api.setCameraPreset(name,0)
      }
      if(look)api.setLook(look)
      if(color) color.startsWith('wrap')?api.setWrap(color):api.setCarColor(color,0)
      if(extra==='off'||extra==='on')api.setLightsEnabled(extra==='on')
      if(extra==='high'||extra==='normal')api.setQuality(extra)
      if(extra?.startsWith('yaw'))api.getScene().environmentRotation.y=Number(extra.slice(3))
      if(extra==='inside')for(const m of api.getVehicleMeshes())m.visible=['interior','trim','leather','cockpit'].includes(m.material.userData.group)
      await new Promise(resolve=>{let i=0;const off=api.registerUpdate(()=>{if(++i===5){off();resolve()}})})
      const renderer=api.getRenderer(), gl=renderer.getContext()
      return {command,look:api.getLook(),size:[gl.drawingBufferWidth,gl.drawingBufferHeight],position:api.getCamera().position.toArray(),meshes:api.getVehicleMeshes().length,error:gl.getError()}
    },{command,positions})
    assert.equal(state.error,0)
    assert.deepEqual(state.size,[1920,1080])
    await page.screenshot({path:folder+'/'+command+'.png'})
    records.push(state)
  }
  assert.deepEqual(errors,[])
  await writeFile(folder+'/shots.json',JSON.stringify({device:await page.evaluate(device),records},null,2)+'\n')
  console.log(stage,views.length,'screenshots verified')
}finally{await browser.close()}
