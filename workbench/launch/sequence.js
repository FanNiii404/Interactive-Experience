import {Vector3} from 'three'
import {drawEmblem} from './wordmark.js'
import {createReveal} from './reveal.js'

const seconds=10.8
const s=(a,b,t)=>{const x=Math.min(1,Math.max(0,(t-a)/(b-a)));return x*x*(3-2*x)}
const blend=(a,b,f)=>a+(b-a)*f
const logBlend=(a,b,f)=>a*Math.pow(b/a,f)

// Start in the same camera rig the user will inherit. The close lens follows
// the measured front hub only if a vehicle actually supplies one.
function makeMove(api,camera) {
 const box=api.getVehicleBounds(),center=box.getCenter(new Vector3())
 const size=box.getSize(new Vector3()),wheel=api.getWheelPositions()?.frontLeft
 const length=size.z
 const detail=wheel?.clone()??new Vector3(center.x+.19*size.x,center.y+.017*size.y,center.z+.169*length)
 const aim=new Vector3(),eye=new Vector3()
 const hero=center.clone();hero.y-=size.y*.01
 const side=camera.clone()
 let distance=0
 function frame(){
  api.setCameraPreset('side',0)
  side.copy(camera)
  distance=Math.abs(side.position.x-center.x)
 }
 frame()
 return t=>{
  if(side.aspect!==camera.aspect)frame()
  const move=s(3.14,6.65,t)
  const dive=s(6.43,7.49,t),pull=s(7.97,9.67,t),settle=s(9.04,10.74,t)
  const close=dive*(1-pull)
  const detailYaw=wheel ? .195-.34*s(6.93,8.69,t):.79-.44*s(6.89,8.6,t)
  const yaw=blend(-.066+.102*move,detailYaw,dive)+(wheel ? .96 : .54)*s(8.03,9.34,t)
  const rise=blend(.093-.031*move,(wheel ? .035 : .116)+.109*s(7.46,9.53,t),dive)
  aim.copy(hero).lerp(detail,close)
  const wide=distance*blend(1.36,1.015,move)*(1+.11*(1-s(.54,1.46,camera.aspect)))
  const aperture=Math.max(1,1.15/camera.aspect)
  const near=wheel ? 2.08*aperture : Math.max(size.z*.93,size.y*2.34)*aperture
  const r=logBlend(wide,near,close)*blend(1.,1.045,pull)
  eye.set(Math.cos(yaw)*r,r*rise,Math.sin(yaw)*r).add(aim)
  camera.position.copy(eye)
  camera.lookAt(aim)
  camera.rotateZ(-.024*Math.sin(Math.PI*close)-.058*close*(1-s(7.18,8.2,t)))
  camera.position.lerp(side.position,settle)
  camera.quaternion.slerp(side.quaternion,settle)
  camera.near=side.near
  camera.fov=blend(22.6+.85*move+1.2*close,side.fov,settle)
  camera.updateProjectionMatrix();camera.updateMatrixWorld()
 }
}

export function createLaunch({api,camera,post,app,cover}){
 let scene,logo,canvas,last=0,time=0,active=false,fadeTimer
 const guard=e=>{
  if(!active)return
  if(e.type==='keydown'&&(e.metaKey||e.ctrlKey||e.altKey||e.key.startsWith('F')&&e.key.length>1))return
  e.preventDefault();e.stopImmediatePropagation()
 }
 const events=['pointerdown','keydown','drop','dragover','wheel','contextmenu']
 const resetClock=()=>{last=0}
 function end(){
  if(!active)return
  active=false
  scene?.fx.dispose()
  scene=logo=null
  canvas?.remove();canvas=null
  cover.hidden=true
  api.setCameraPreset('side',0)
  api.setControlsEnabled(true)
  for(const type of events)window.removeEventListener(type,guard,true)
  document.removeEventListener('visibilitychange',resetClock)
  app.inert=false
  app.classList.remove('launching')
  app.classList.add('entering')
  fadeTimer=setTimeout(()=>app.classList.remove('entering'),730)
 }
 function play(){
  if(active)end()
  clearTimeout(fadeTimer)
  // Let the model library finish its own transactions behind the cover.
  app.classList.remove('entering')
  app.classList.add('launching')
  app.inert=true;active=true;time=0;last=0
  for(const type of events)window.addEventListener(type,guard,{capture:true,passive:false})
  document.addEventListener('visibilitychange',resetClock)
  api.setControlsEnabled(false)
  try{
   canvas=document.createElement('canvas')
   cover.replaceChildren(canvas);cover.hidden=false
   logo=drawEmblem(canvas);logo(0)
   scene={move:makeMove(api,camera),fx:createReveal(api,post,camera)}
   scene.fx.update(0)
  }catch(e){console.warn('InEx',e);end()}
 }
 function update(now){
  if(!active)return
  if(!document.hidden&&last)time+=Math.min(.16,Math.max(0,(now-last)*.001))
  last=now
  if(time>=seconds){end();return}
  try{
   if(time<3.57)logo(time)
   else if(canvas){canvas.remove();logo=canvas=null;cover.hidden=true}
   scene.move(time);scene.fx.update(time)
  }catch(e){console.warn('InEx',e);end()}
 }
 return {play,update,get hideFixture(){return active&&time<8.78}}
}
