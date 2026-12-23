// Capture the c079255 production build, served from its own archive.
// URL=http://127.0.0.1:4987/ node scripts/views-baseline.mjs
import assert from 'node:assert/strict'
import {mkdir, writeFile} from 'node:fs/promises'
import {openBrowser,device} from './browser.mjs'
import {shots} from './shots.mjs'

const url=process.env.URL || 'http://127.0.0.1:4987/'
const dir=process.env.OUT || 'reference/refinement/before'
await mkdir(dir,{recursive:true})
const browser=await openBrowser()
try {
  const page=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',e=>{if(e.type()==='error')errors.push(e.text())})
  await page.goto(url)
  await page.waitForFunction(()=>window.pagani?.getElapsedTime()>.25)
  const hash=await page.evaluate(()=>document.querySelector('script[type="module"]').src.split('/').at(-1))
  assert.equal(hash,'index-CnVVE6Ob.js','Only capture the frozen c079255 build')
  const baseline={revision:'c079255',script:hash,device:await page.evaluate(device),shots:[]}
  for(const [,name] of shots){
    const data=await page.evaluate(async name=>{
      const a=window.pagani,c=a.getCamera(),r=a.getRenderer(),el=r.domElement
      const chapter=name==='radarWide'?'radar':['radar','aerodynamics','dimensions'].includes(name)?name:'hero'
      const change=chapter!==a.getChapter()
      a.setChapter(chapter)
      a.setCameraPreset(name,0)
      await new Promise(resolve=>{
        const start=a.getElapsedTime()
        const off=a.registerUpdate((dt,time)=>{ if(time-start>=(change?1.5:.085)){off();resolve()} })
      })
      return {name,chapter,resolution:[el.width,el.height],position:c.position.toArray(),
        orientation:c.quaternion.toArray(),near:c.near,far:c.far,fov:c.fov,
        look:a.getLook(),meshes:a.getVehicleMeshes().length}
    },name)
    assert.deepEqual(data.resolution,[1920,1080])
    assert.equal(data.meshes,24)
    const file=name+'.jpg'
    await page.screenshot({path:dir+'/'+file,quality:97,type:'jpeg'})
    baseline.shots.push({file,...data})
  }
  assert.deepEqual(errors,[])
  await writeFile(dir+'/manifest.json',JSON.stringify(baseline,null,2)+'\n')
  console.log('Verified c079255',baseline.shots.length,'full HD views',baseline.device.gpu)
} finally {await browser.close()}
