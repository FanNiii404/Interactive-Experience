import {openBrowser} from '../scripts/browser.mjs'
import {writeFileSync} from 'node:fs'
const browser = await openBrowser()
try {
 const page=await browser.newPage({viewport:{width:1440,height:900}})
 page.on('pageerror',console.error)
 await page.goto('http://127.0.0.1:5173/?inspect')
 await page.waitForFunction(()=>window.pagani!=null)
 const result=await page.evaluate(async()=>{
   const api=window.pagani
   const {loadVehicle}=await import('/src/vehicle/load.js')
   const {MeshStandardMaterial,HemisphereLight,DirectionalLight,Color}=await import('/node_modules/three/build/three.module.js')
   const car=await loadVehicle()
   const renderer=api.getRenderer(),camera=api.getCamera(),scene=api.getScene()
   renderer.setSize(1440,900)
   scene.background = new Color(0x262a2c)
   camera.aspect=1440/900
   camera.fov=64
   camera.updateProjectionMatrix()
   const sun=new DirectionalLight(0xf0faff,2.3)
   sun.position.set(3,5,-5)
   scene.add(car.root,sun,new HemisphereLight(0xffffff,0xaec7dd,1.5))
   const {createMaterials}=await import('/src/materials/index.js')
   await createMaterials(car.root)
   sun.intensity=2.8
   scene.children.find(l=>l.isHemisphereLight).intensity=3.6
   const images=[]
   for(const [eye,focus] of [[[.09,.93,.04],[.12,.56,.73]],[[0,.85,.02],[0,.56,.76]],[[0,.99,.91],[0,.57,.12]],[[.21,.85,.13],[.205,.58,.8]]]){
    camera.position.set(...eye)
    camera.lookAt(...focus)
    renderer.render(scene,camera)
    images.push(renderer.domElement.toDataURL('image/png').split(',')[1])
   }
   return images
 })
 result.forEach((d,i)=>writeFileSync('.work/model-full'+i+'.png',Buffer.from(d,'base64')))
}finally{await browser.close()}
