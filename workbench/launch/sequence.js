import {Vector3} from 'three'
import {launchSound} from './sound.js'
import {drawEmblem} from './wordmark.js'
import {createReveal} from './reveal.js'

const seconds=13.2
// Normalized key times shared by the camera and the stage shader.
function stageTime(t){
 if(t<5.3)return t*.583018868
 if(t<9.1)return 3.09+(t-5.3)*3.35/3.8
 if(t<10.6)return 6.44+(t-9.1)*1.24/1.5
 if(t<11.22)return 7.68+(t-10.6)*.48/.62
 return 8.16+(t-11.22)*2.64/1.98
}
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
  const dive=s(6.43,7.49,t),pull=s(8.01,10.03,t),settle=s(9.17,10.72,t)
  const close=dive*(1-pull)
  const detailYaw=wheel ? .026-.048*s(7.25,8.46,t):.63-.23*s(6.89,8.6,t)
  const yaw=blend(.003-.006*move,detailYaw,dive)+(wheel ? .48 : .29)*s(8.16,9.59,t)
  const rise=blend(.101-.026*move,(wheel ? .009 : .1)+.116*s(8.04,9.66,t),dive)
  aim.copy(hero)
  aim.y+=size.y*.203*(1-dive)
  aim.lerp(detail,close)
  const wide=distance*blend(1.47,1.07,move)*(1+.11*(1-s(.54,1.46,camera.aspect)))
  const aperture=Math.max(1,1.15/camera.aspect)
  const near=wheel ? (1.61+.13*s(7.49,8.14,t))*aperture : Math.max(size.z*.93,size.y*2.34)*aperture
  const r=logBlend(wide,near,close)*blend(1.,1.045,pull)
  eye.set(Math.cos(yaw)*r,r*rise,Math.sin(yaw)*r).add(aim)
  camera.position.copy(eye)
  camera.lookAt(aim)
  camera.rotateZ(-.035*Math.sin(Math.PI*close)-.074*close*(1-s(6.94,7.62,t)))
  camera.position.lerp(side.position,settle)
  camera.quaternion.slerp(side.quaternion,settle)
  camera.near=side.near
  camera.fov=blend(22.6+.85*move+1.2*close,side.fov,settle)
  camera.updateProjectionMatrix();camera.updateMatrixWorld()
 }
}

export function createLaunch({api,camera,post,audio,app,cover}){
 const sound=launchSound(audio)
 let scene,logo,canvas,last=0,time=0,active=false,fadeTimer
 const guard=e=>{
  if(!active)return
  if(e.type==='keydown'&&(e.metaKey||e.ctrlKey||e.altKey||e.key.startsWith('F')&&e.key.length>1))return
  if(e.type==='keydown')sound.unlock(e)
  e.preventDefault();e.stopImmediatePropagation()
 }
 const events=['pointerdown','keydown','drop','dragover','wheel','contextmenu']
 const resetClock=()=>{last=0}
 function end(){
  if(!active)return
  active=false
  sound.stop()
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
   sound.play()
  }catch(e){console.warn('InEx',e);end()}
 }
 function update(now){
  if(!active)return
  if(!document.hidden)time=sound.tick(time,last?Math.min(.16,Math.max(0,(now-last)*.001)):0)
  last=now
  if(time>=seconds-.00001){end();return}
  try{
   if(time<5.81)logo(time)
   else if(canvas){canvas.remove();logo=canvas=null;cover.hidden=true}
   const phase=stageTime(time)
   scene.move(phase);scene.fx.update(phase)
  }catch(e){console.warn('InEx',e);end()}
 }
 return {play,update,get smoothLines(){return active && time>=5.81 && time<9.1}}
}
