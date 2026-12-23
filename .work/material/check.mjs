import {openBrowser,device} from '../../scripts/browser.mjs'
const browser=await openBrowser()
const page=await browser.newPage({ viewport:{width:1440,height:720}})
page.on('console',msg=>console.log(msg.text()))
page.on('requestfailed',msg=>console.log('failed',msg.url()))
page.on('pageerror',err=>console.log('ERR',err))
try {
await page.goto('http://127.0.0.1:5173/.work/material/check.html')
await page.waitForFunction(()=>window.loaded,{}, {timeout:15000})
console.log(await page.evaluate(device))
console.log(await page.evaluate(()=>Object.fromEntries(Object.entries(window.finish.materials).map(([k,v])=>[k,v.length]))))
for(const [name,...args] of [
['side',[7.3,0.89,0]],['3q',[4.7,1.89,5.2]],['rear',[1.5,1.2,-5.2]],['wheel',[2.9,.47,1.65],[.85,.335,1.26]],['light',[1.4,1,2.8],[.7,.53,1.8]],['glass',[1.9,1.39,1.9],[.3,.85,.63]],['wrap1',[7.3,.89,0],[0,.58,0],'wrap1'],['wrap2',[7.3,.89,0],[0,.58,0],'wrap2']]){
  await page.evaluate(args=>window.snap(...args),args)
  await page.screenshot({path:'.work/material/'+name+'.png'})
}
} finally {await browser.close()}
