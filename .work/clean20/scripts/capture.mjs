import {openBrowser,device} from './browser.mjs'
import {shots,finishes} from './shots.mjs'
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
const browser=await openBrowser()
const errors=[], manifest=[]
const url=process.env.URL || 'http://127.0.0.1:4173/'
const root='reference'
for(const dir of ['screenshots','finishes','looks','matched','stages'])await mkdir(root+'/'+dir,{recursive:true})
try {
  const page=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1})
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await page.goto(url)
  await page.waitForFunction(()=>window.pagani?.getElapsedTime()>.2)
  const machine=await page.evaluate(device)
  console.log(machine)
  async function frame(path,preset,finish='cyan',look='A'){
    const state=await page.evaluate(async ({preset,finish,look})=>{
      const a=window.pagani
      const chapter=['aerodynamics','radar','radarWide','dimensions'].includes(preset)?
        (preset==='radarWide'?'radar':preset):'hero'
      const changed=a.getChapter()!==chapter
      a.setChapter(chapter)
      a.setCameraPreset(preset,0)
      a.setLook(look)
      a.setCarColor('cyan',0)
      if(finish.startsWith('wrap')) a.setWrap(finish)
      else a.setCarColor(finish,0)
      await new Promise(resolve=>{
        const start=a.getElapsedTime()
        const off=a.registerUpdate((_,time)=>{
          if(time-start>=(changed?1.45:.062)){off();resolve()}
        })
      })
      const c=a.getRenderer().domElement
      return {size:[c.width,c.height],viewport:[innerWidth,innerHeight],camera:a.getCamera().position.toArray(),chapter}
    },{preset,finish,look})
    assert.deepEqual(state.size,state.viewport,'Resolution fell below the requested screenshot size')
    const output=path+'.png'
    await page.screenshot({path:root+'/'+output})
    manifest.push({output,preset,finish,look,...state})
  }
  for(const [file,preset] of shots)await frame('screenshots/'+file,preset)
  for(const [name] of finishes)await frame('finishes/'+name,'side',name)
  for (const [light,preset] of [['speed','frontLeft'],['flow','frontLeft'],['studio','side']]) {
    await page.evaluate(([light,preset])=>{
      window.pagani.setCameraPreset(preset,0)
      window.pagani.setCarColor('cyan',0)
      window.pagani.setLightingPreset(light)
    },[light,preset])
    await page.waitForTimeout(1650)
    if (light!=='studio') {
      const output='stages/'+light+'.png'
      await page.screenshot({path:root+'/'+output})
      manifest.push({output,preset,light})
    }
  }
  for(const look of ['A','B','C'])for(const preset of ['side','frontLeft','paint']){
    await frame('looks/'+look+'_'+preset,preset,'cyan',look)
  }
  // Match the active 1280 × 640 part of the screen recording by re-rendering.
  await page.setViewportSize({width:1280,height:640})
  for(const [file,preset] of shots)await frame('matched/'+file,preset)
  for(const [name] of finishes)await frame('matched/'+name,'side',name)
  assert.deepEqual(errors,[])
  await writeFile(root+'/captures.json',JSON.stringify({machine,manifest},null,2)+'\n')
  console.log(manifest.length,'browser captures. Errors:',errors.length)
} finally {await browser.close()}
