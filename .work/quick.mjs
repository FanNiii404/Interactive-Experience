import {openBrowser} from '../scripts/browser.mjs'
const b=await openBrowser()
try {
const page=await b.newPage({viewport:{width:1920,height:1080}})
page.on('pageerror',e=>console.log(e))
page.on('console',m=>console.log(m.type(),m.text().slice(0,1800)))
await page.goto('http://127.0.0.1:5173/')
await page.waitForFunction(()=>window.pagani?.getVehicle(),null,{timeout:15000})
for(const name of process.argv.slice(2)){
await page.evaluate(name=>window.pagani.setCameraPreset(name,0),name)
await page.waitForTimeout(350)
await page.screenshot({path:'.work/'+name+'.png'})
}
console.log(await page.evaluate(()=>{const {memory,render}=pagani.getRenderer().info;return {memory,render,cam:pagani.getCamera().position}}))
} finally {await b.close()}
