import {openBrowser} from '../scripts/browser.mjs'
const b=await openBrowser()
try {
const page=await b.newPage({viewport:{width:1280,height:640}})
page.on('pageerror',e=>console.log(e))
page.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,500))})
await page.goto('http://127.0.0.1:5173/')
await page.waitForFunction(()=>window.pagani?.getVehicle(),null,{timeout:15000})
for(const name of process.argv.slice(2)){
console.log(name,await page.evaluate(name=>{
const [preset,env,key,exp,height]=name.split('_'); const api=window.pagani, scene=api.getScene()
const main=scene.children.find(c=>c.isRectAreaLight), panel=scene.children.find(c=>c.name.includes('overhead'))
api.setCameraPreset(preset,0)
if (env) scene.environmentIntensity=+env
if (key) main.intensity=+key
if (exp) api.getRenderer().toneMappingExposure=+exp
if (height) panel.position.y=+height
const screen=panel.position.clone().add({x:-1.6,y:0,z:-2.6}).project(api.getCamera())
return [api.getCamera().position,screen,scene.environmentIntensity,main.intensity]
},name))
await page.waitForTimeout(170)
await page.screenshot({path:'.work/t'+name+'.png'})
}
} finally {await b.close()}
