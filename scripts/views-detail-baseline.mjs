// Diagnostic framing for c079255. The original 20 presets are captured separately.
// These 18 views reposition the existing camera in an isolated test page only.
// No changes to lighting, geometry, materials, scene objects or source files.
import { openBrowser,device } from './browser.mjs'
import { readFile,writeFile,mkdir } from 'node:fs/promises'
import assert from 'node:assert/strict'
const url=process.env.URL || 'http://127.0.0.1:4987/'
const dir=process.env.OUT || 'reference/refinement/before'
const poses=JSON.parse(await readFile('reference/refinement/before/angles.json','utf8'))
await mkdir(dir,{recursive:true})
const browser=await openBrowser()
try {
  const page=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await page.goto(url)
  await page.waitForFunction(()=>window.pagani?.getElapsedTime()>.25)
  const script=await page.evaluate(()=>document.querySelector('script[type="module"]').src.split('/').at(-1))
  assert.equal(script,'index-CnVVE6Ob.js','Requires production build at c079255')
  await page.evaluate(()=>window.pagani.setControlsEnabled(false))
  const report={revision:'c079255',mode:'inspection',script,device:await page.evaluate(device),shots:[]}
  for(const [name,pose] of Object.entries(poses)){
    const data=await page.evaluate(async({position,target,fov,near})=>{
      const a=window.pagani,c=a.getCamera(),canvas=a.getRenderer().domElement
      c.fov=fov
      c.near=near
      c.updateProjectionMatrix()
      c.position.fromArray(position)
      c.lookAt(...target)
      c.updateMatrixWorld()
      await new Promise(resolve=>{
        const start=a.getElapsedTime()
        const off=a.registerUpdate((dt,time)=>{if(time-start>.085){off();resolve()}})
      })
      return {resolution:[canvas.width,canvas.height],position:c.position.toArray(),orientation:c.quaternion.toArray(),
        fov:c.fov,near:c.near,far:c.far,look:a.getLook(),chapter:a.getChapter(),meshes:a.getVehicleMeshes().length}
    },pose)
    assert.deepEqual(data.resolution,[1920,1080])
    assert.deepEqual(data.position,pose.position)
    assert.equal(data.meshes,24)
    const file=name+'.jpg'
    await page.screenshot({path:dir+'/'+file,type:'jpeg',quality:97})
    report.shots.push({file,name,...data})
  }
  assert.deepEqual(errors,[])
  await writeFile(dir+'/inspection.json',JSON.stringify(report,null,2)+'\n')
  console.log(report.shots.length,'verified c079255 diagnostic shots at 1920 × 1080')
}finally{await browser.close()}
