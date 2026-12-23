import { openBrowser,device } from '../../scripts/browser.mjs'
const browser=await openBrowser()
const page=await browser.newPage({ viewport:{width:1536,height:864}})
page.on('console',msg=>console.log(msg.text()))
page.on('requestfailed',msg=>console.log('failed',msg.url()))
page.on('pageerror',err=>console.log('ERR',err))
try {
await page.goto('http://127.0.0.1:5173/')
await page.waitForFunction(()=>window.pagani?.getVehicle(),{}, {timeout:15000})
console.log(await page.evaluate(device))
console.log(await page.evaluate(()=>Object.fromEntries(Object.entries(window.pagani.getVehicleMaterials()).map(([k,v])=>[k,[v.length,!!v[0].vertexColors]]))))
for(const f of process.argv.slice(2)){
   await page.evaluate(f=>{
      const [camera,look='A',color='cyan']=f.split('+')
      const api=window.pagani
      api.setLook(look);api.setCameraPreset(camera,0)
      if (color.startsWith('wrap')) api.setWrap(color)
      else api.setCarColor(color,0)
   },f)
   await page.waitForTimeout(180)
   await page.screenshot({path:'.work/material/int-'+f+'.png'})
}
} finally {await browser.close()}
