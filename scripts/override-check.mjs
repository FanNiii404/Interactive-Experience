import {openBrowser} from './browser.mjs'
import assert from 'node:assert/strict'
const browser=await openBrowser()
try{
  const page=await browser.newPage()
  await page.goto(process.env.URL||'http://127.0.0.1:5173/')
  await page.waitForFunction(()=>window.pagani?.getElapsedTime()>.1)
  const test=await page.evaluate(async()=>{
    const a=window.pagani, all=a.getVehicleMeshes(), native=all.map(m=>m.material)
    const list=a.getVehicleMaterials(), paint=list.paint[0]
    const idx=native.indexOf(paint)
    const glass=list.glass[0].clone(), blue=glass.clone()
    const remove=a.overrideVehicleMaterials({paint:glass,carbon:glass,glass,lights:glass},3)
    const pop=a.overrideVehicleMaterials({paint:blue},5)
    const priority=all[idx].material===blue && a.getOriginalMaterial(all[idx])===paint
    a.setCarColor('orange',0)
    a.setWrap('wrap2')
    a.setQuality('high')
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
    pop();pop()
    const active=all[idx].material===glass
    remove()
    const shader={vertexShader:'',fragmentShader:'',uniforms:{}}
    paint.onBeforeCompile(shader)
    glass.dispose();blue.dispose()
    return [priority,active,all.every((m,i)=>m.material===native[i]),paint.color.getHexString(),
      shader.uniforms.coatingMap.value?.name,a.getQuality()]
  })
  assert.deepEqual(test,[true,true,true,'ff782c','wrap2.svg','high'])
  console.log(test)
}finally{await browser.close()}
