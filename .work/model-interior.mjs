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
   camera.fov=40
   camera.updateProjectionMatrix()
   const sun=new DirectionalLight(0xf0faff,2.3)
   sun.position.set(3,5,-5)
   scene.add(car.root,sun,new HemisphereLight(0xffffff,0xaec7dd,1.5))
   const diag={InteriorA:0x8b9397,int_Color:0xc79d77,int_Color_2:0xd9d4cf}
   for (const m of car.meshes) {
     m.visible=Boolean(diag[m.name])
     if (m.visible) m.material=new MeshStandardMaterial({color:diag[m.name],vertexColors:true,roughness:.62})
   }
   const images=[]
   for(const [eye,focus] of [[[.52,1.48,-1.48],[0,.54,.4]],[[.1,1.25,2.52],[0,.58,.24]],[[1.55,1.7,-1.45],[0,.5,.24]],[[.26,1.12,-.24],[.2,.57,.78]]]){
    camera.position.set(...eye)
    camera.lookAt(...focus)
    renderer.render(scene,camera)
    images.push(renderer.domElement.toDataURL('image/png').split(',')[1])
   }
   return images
 })
 result.forEach((d,i)=>writeFileSync('.work/model-int'+i+'.png',Buffer.from(d,'base64')))
}finally{await browser.close()}
