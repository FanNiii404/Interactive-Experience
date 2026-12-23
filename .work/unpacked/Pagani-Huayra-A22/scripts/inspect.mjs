import {openBrowser} from './browser.mjs'
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
const browser = await openBrowser()
const mode=process.argv[2] || 'geometry'
try {
  const page=await browser.newPage({viewport:{width:1920,height:1080}})
  page.on('console',m=>{ if (m.type()==='error') console.error(m.text()) })
  page.on('pageerror',e=>console.error(e))
  await page.goto('http://127.0.0.1:5173/?inspect')
  const report=await page.evaluate(async mode=>{
    const api=window.pagani
    const {loadVehicle}=await import('/src/vehicle/load.js')
    const {createCameraRig}=await import('/src/camera/index.js')
    const {HemisphereLight,DirectionalLight}=await import('/node_modules/three/build/three.module.js')
    const car=await loadVehicle()
    const renderer=api.getRenderer(), scene=api.getScene(), camera=api.getCamera()
    const rig=createCameraRig(camera,renderer.domElement)
    renderer.setSize(1920,1080)
    rig.resize(1920,1080)
    rig.fit(car.bounds,car.wheels,car.root)
    rig.setCameraPreset('frontLeft',0)
    scene.add(car.root,new HemisphereLight(0xffffff,0x444444,1.2))
    const sun=new DirectionalLight(0xffffff,2)
    sun.position.set(3,5,4)
    scene.add(sun)
    if (mode==='materials') {
      const {createMaterials}=await import('/src/materials/index.js')
      car.finish=await createMaterials(car.root)
    }
    renderer.render(scene,camera)
    const {render,memory}=renderer.info
    return {meshes:car.meshes.length,materials:[...new Set(car.meshes.map(m=>m.material.name))],bounds:car.bounds,render,memory}
  },mode)
  assert.ok(report.render.triangles>100000 && report.meshes>10)
  console.log(report)
  await mkdir('reference/stages',{recursive:true})
  await page.screenshot({path:'reference/stages/'+mode+'.png'})
} finally { await browser.close() }
