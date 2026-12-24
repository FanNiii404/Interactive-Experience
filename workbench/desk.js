import {createLaunch} from './launch/sequence.js'
import {createPalette} from './palette.js'
import {Raycaster,Vector2,Vector3} from 'three'
import {createVehicleManager} from './coreapp/vehicle/manager.js'
import {createPost} from './coreapp/engine/post.js'
import {createContext} from './coreapp/engine/context.js'
import {createPlatform} from './coreapp/core/platform.js'
import {createCameraRig} from './coreapp/camera/index.js'
import {createStudio} from './coreapp/lighting/index.js'
import {createExhibitFX} from './exhibitFX.js'
import {soundSystem} from './audio.js'
import {createParts} from './parts.js'
import {setupWheels} from './filmWheels.js'
import {createPower} from './power.js'
import {createStreaks} from './streaks.js'
import {createMotorway} from './motorway.js'
import {createContours} from './contours.js'
import {setupLibrary} from './library.js'
import {icon,overlay} from './labels.js'
const $=id=>document.getElementById(id),all=s=>document.querySelectorAll(s),stage=$('stage')
const clamp=t=>Math.min(1,Math.max(0,t)),ease=t=>clamp(t)**2*(3-2*clamp(t))
const audio=soundSystem()
let timer,picker,custom=null,baseCustom=null,tour=null,bank='views'
const views=['frontLeft','headlight','wheel','cockpit','gauges','engine','exhaust','rear45']
const extras=['left','right','hood','rear','all','shut','run','iso']
const detail={
 frontLeft:['FRONT VIEW','前视'],headlight:['HEADLAMPS','前大灯'],wheel:['WHEELS','轮毂'],
 cockpit:['COCKPIT','驾驶座舱'],gauges:['INSTRUMENTS','仪表盘'],engine:['POWERTRAIN','V12 引擎'],
 exhaust:['EXHAUST','四出排气'],rear45:['REAR VIEW','后视']
}
function colorLabel(){return custom?.toUpperCase()||colors[paint]?.[2]||'原车涂装'}
function applyHex(hex,save=false){
 api.setCarColor(hex,0)
 $('finish').textContent=hex.toUpperCase()
 if(!save)return
 custom=hex;paint=-1
 if(!other)baseCustom=hex
 all('#palette .paint').forEach(b=>b.classList.remove('active'));picker.sync(hex)
}
let originalHex
function setupColor(){
 picker=createPalette({
  getColor(){return originalHex=custom||colors[paint]?.[1]||'#'+(api.getVehicleMaterials().paint[0]?.color.getHexString()||'fbfaf6')},
  preview:hex=>applyHex(hex),commit:hex=>applyHex(hex,true),
  cancel(){
   if(paint>=0)tint(paint,true)
   else{applyHex(custom||originalHex);$('finish').textContent=colorLabel()}
   picker.sync(custom)
  }
 })
}
function stopTour(){tour=null;$('replay').classList.remove('active');$('replay').lastElementChild.textContent='重播'}
function startTour(){
 select('hero');menu(true);tour={at:time,i:0}
 $('replay').classList.add('active');$('replay').lastElementChild.textContent='停止'
}
function advanceTour(){
 if(!tour||tour.at>time)return
 if(tour.i===views.length){stopTour();select('hero');return}
 const id=views[tour.i++];action(id)
 tour.at=time+(id==='headlight'||id==='exhaust'?3.4:2.65)
}
function toast(msg){$('toast').textContent=msg;$('toast').className='on';clearTimeout(timer);timer=setTimeout(()=>$('toast').className='',2300)}
const names={left:'左车门',right:'右车门',hood:'前舱盖',rear:'后舱盖',all:'全部展开',shut:'全部合拢',lights:'车灯',fire:'排气喷火',run:'高速行驶',iso:'等高线',headlight:'大灯特写',wheel:'轮毂',engine:'发动机',gauges:'仪表盘',cockpit:'驾驶舱',exhaust:'四出排气',frontLeft:'车头',rear45:'车尾',top:'俯视'}
const short={lights:'车灯开关',fire:'排气喷火'}
const panels=['left','right','hood','rear']
const colors=[
 ['cyan','#08bdd1','碧海蓝'],['olive','#71775e','橄榄绿'],['#fbfaf6','#fbfaf6','珍珠白'],
 ['mauve','#625869','暮光紫'],['pink','#edcadc','蔷薇粉'],['orange','#ff782c','熔岩橙'],
 ['yellow','#ffc30a','竞速黄'],['wrap1','#557790','冰川涂装'],['wrap2','#3e3853','夜色涂装']
]
const ctx=(()=>{
 try{return createContext(stage)}catch(e){$('intro').textContent=e.message;throw e}
})()
ctx.post=createPost(ctx)
const {renderer,camera,post,scene}=ctx,host=createPlatform(ctx,()=>{}),manager=createVehicleManager(host)
host.connect(manager)
const api=window.pagani=host.api,marks=overlay($('marks'),api)
let st,rig,base,other=null,fx,contours,parts,spin,power,road,studio,ceiling
let time=0,elapsed=0,prev=0,distance=0,lights=false,level=0,flame=0,start=Infinity,nextFire=Infinity,blast=-99,paint=2,basePaint=2,wind='auto',xr=0,mode='hero',shot='side',traffic=new Set(),near=new Set(),speed=0,live=false
let streaks,orbitStart=0
let press=null,hover='',hoverPos=null,hoverTime=0,manualOrbit=false
const carName=$('name'),intro=$('intro'),panel=$('panel'),choices=$('choices')
const launch=createLaunch({api,camera,post,audio,app:$('app'),cover:intro})
const ray=new Raycaster(),ndc=new Vector2(),p=new Vector3()
function size(){
 const ratio=Math.min(Math.max(1.25,devicePixelRatio),1.8,Math.sqrt(3686400/(innerWidth*innerHeight)))
 const w=Math.round(innerWidth*ratio),h=Math.round(innerHeight*ratio)
 // Keep the fixture at one height for each display shape, independent of orbit.
 const lamp=scene.getObjectByName('Studio • overhead silk')
 if(lamp){
  const aspect=innerWidth/innerHeight
  lamp.position.y=2.424+Math.max(0,1.69-aspect)*1.10
  lamp.scale.z=aspect<.86?.745:.89
 }
 renderer.setSize(w,h,false);rig.resize(w,h);post.resize(w,h);st.resize(w,h);marks.resize(w,h)
}
function fly(pose,d=.8){shot=pose;api.setCameraPreset(pose,d)}
function tint(i,now=false){
 if(i>=7&&other)return
 const a=colors[i]
 if(i>=7)api.setWrap(a[0]);else api.setCarColor(other?a[1]:a[0],now?0:.44)
 custom=null;picker?.sync(null);paint=i;if(!other){basePaint=i;baseCustom=null}
 $('finish').textContent=a[2];all('#palette .paint').forEach((b,j)=>b.classList.toggle('active',i===j))
}
function menu(on,page='views'){
 panel.hidden=!on;bank=page
 $('app').classList.toggle('docked',on)
 document.querySelector('#tools i').innerHTML=on?'<svg viewBox="0 0 24 24"><path d="M4 12H20"/></svg>':icon('plus')
 $('tools').setAttribute('aria-expanded',String(on))
 $('bank').setAttribute('aria-expanded',String(on&&page==='parts'))
 $('bank').lastElementChild.textContent=on&&page==='parts'?'细节视角':'开合与行驶'
 for(const el of panel.children)el.hidden=el.dataset.bank!==page
 clearHover()
}
function actionButtons(){
 const front='M3 18v-6l2-2 2-5h10l2 5 2 2v6H3zm2-8h14M6 14h2m8 0h2M4 18v2m16-2v2'
 const rear='M3 18v-7l3-5h12l3 5v7H3zm1-7h16M4 14h4m8 0h4M10 16h4M4 18v2m16-2v2'
 for(const [group,keys,labels] of [['views',views,['前视','车灯','轮毂','座舱','仪表','引擎','排气','后视']],['parts',extras,['左门','右门','前舱','后舱','展开','合拢','高速','等高线']]]){
  for(const [i,id] of keys.entries()){
   const b=document.createElement('button');b.dataset.action=id;b.dataset.bank=group
   b.title=names[id];b.setAttribute('aria-label',labels[i])
   const svg=id==='frontLeft'||id==='rear45'?'<svg viewBox="0 0 24 24"><path d="'+(id==='frontLeft'?front:rear)+'"/></svg>':icon(({gauges:'run',headlight:'lights'}[id]||id))
   b.innerHTML='<i>'+svg+'</i>'+labels[i];panel.append(b)
  }
 }
 for(const id of ['lights','fire']){
  const b=document.createElement('button');b.className='round quick';b.dataset.action=id
  b.title=short[id];b.setAttribute('aria-label',b.title);b.innerHTML='<i data-icon="'+id+'"></i>';$('left').append(b)
 }
 for(const i of all('i[data-icon]'))i.innerHTML=icon(i.dataset.icon)
 for(const b of all('[data-action]'))b.onclick=()=>action(b.dataset.action)
 for(const b of all('[data-mode]'))b.onclick=()=>{audio.play('tick');select(b.dataset.mode)}
 for(const [i,a] of colors.entries()){
  const b=document.createElement('button');b.className="paint";b.title=a[2];b.setAttribute('aria-label',a[2])
  b.style.backgroundImage=i>=7?'url("'+window.asset('textures/vehicle/'+a[0]+'.svg')+'")':'linear-gradient(166deg,#ffffff75,transparent 44%,#0002 45%,#0001)'
  b.style.backgroundColor=a[1];b.onclick=()=>{audio.play('tick');tint(i)}
  b.onpointerenter=()=>$('finish').textContent=a[2];b.onpointerleave=()=>$('finish').textContent=colorLabel()
  $('palette').append(b)
 }
}
function hud(en='',zh='',extra=''){
 $('detail').hidden=!zh;$('en').textContent=en;$('zh').textContent=zh;$('extra').textContent=extra
}
function options(list=[],id){
 choices.replaceChildren();choices.hidden=!list.length
 for(const [k,text] of list){
  const b=document.createElement('button');b.textContent=text;b.classList.toggle('active',k===id);b.dataset.choice=k
  b.onclick=()=>{
   audio.play('tick')
   if(k==='exit'){select('hero');return}
   if(k==='fire'){shoot(false);return}
   if(mode==='aerodynamics'){wind=k;if(k==='auto')elapsed=0}
   else if(mode==='run'&&k==='cruise')beginSweep(.75)
   else fly(k,.86)
   for(const el of choices.children)el.classList.toggle('active',b===el)
  };choices.append(b)
 }
}
function beginSweep(delay){
 fly('side',delay);shot='cruise';manualOrbit=false;orbitStart=elapsed+delay
 nextFire=time+delay+3.53
}
function isRoad(){return mode==='radar'||mode==='run'}
function opened(){return panels.some(k=>parts.isOpen(k))}
function refresh(){
 $('app').dataset.mode=mode
 $('app').classList.toggle('immersion',mode==='run'&&press?.holding==='run')
 $('replay').hidden=!!other||mode!=='hero'
 const hero=mode==='hero',dim=mode==='dimensions',normal=hero||dim
 $('heading').hidden=!hero||opened()||!['side','manual','glide','frontLeft','rear45','orbit'].includes(shot)
 $('hints').hidden=!hero||other||$('heading').hidden
 $('story').hidden=!dim
 $('center').hidden=!normal||(!dim&&!other&&['cockpit','gauges','engine','headlight','wheel','exhaust'].includes(shot))
 $('speed').hidden=mode!=='radar'
 $('left').hidden=!!other||!normal
 $('rail').querySelectorAll('button').forEach(b=>{
  b.disabled=!!other&&['aerodynamics','radar'].includes(b.dataset.mode)
  b.classList.toggle('active',mode===b.dataset.mode)
 })
 for(const b of all('[data-action]')){
  const id=b.dataset.action,sel=panels.includes(id)?parts.isOpen(id):id==='lights'?lights:id==='all'?panels.every(k=>parts.isOpen(k)):id===shot||id==='headlight'&&shot==='beams'||id==='exhaust'&&shot==='tailfire'
  b.classList.toggle('active',sel);b.setAttribute('aria-pressed',String(sel))
 }
}
function illuminate(on){lights=on;api.setLightsEnabled(on);level=on?1:0}
function select(which,instant=false){
 if(other&&!['hero','dimensions'].includes(which))return
 stopTour();picker?.close();menu(false);clearHover();audio.stop()
 parts.closeAll();parts.update(1.4);spin(0);st.invalidate()
 mode=which;manualOrbit=false;elapsed=0;speed=distance=flame=xr=0;start=nextFire=Infinity;blast=-99
 contours.update(time,0,0);fx.update('',0,0);traffic.clear();near.clear();road.targets.length=0
 const highway=mode==='radar'
 road.group.visible=highway;if(!highway)road.dark();power.group.visible=!other
 if(!other)illuminate(isRoad())
 for(const m of studio)m.visible=!highway
 api.setChapter(['run','iso'].includes(mode)?'hero':mode);api.setControlsEnabled(!(mode==='run'&&press?.holding==='run'))
 api.setLightingPreset(highway?'radar':mode==='run'||mode==='aerodynamics'?'flow':'studio')
 const duration=instant?0:highway?.69:.87
 const go=name=>fly(name,duration)
 options();hud()
 if(mode==='hero')go('side')
 if(mode==='dimensions')go('measureRight')
 if(mode==='aerodynamics'){
  wind='auto';go('wind');hud('AERODYNAMICS','风阻可视化','气流沿车身流动')
  options([['auto','自动'],['flow','气流'],['xray','透视']],wind)
 }
 if(mode==='iso'){
  go('iso');hud('CONTOURS','车身等高线','拖动环视')
  options([['exit','返回展厅']])
 }
 if(mode==='radar'){
  go('follow');hud('HIGHWAY RADAR','高速雷达','正在扫描附近车辆')
  options([['follow','跟车'],['bird','俯视'],['route','侧后']],shot)
  audio.play('pull',.45)
 }
 if(mode==='run'){
  beginSweep(instant?0:.28)
  options([['cruise','追拍'],['tailfire','车尾'],['fire','喷火'],['exit','返回展厅']],shot)
  audio.play('pull',.94)
 }
 refresh()
}
function shoot(reframe=true){
 if(other)return
 if(reframe){
  if(mode!=='hero'||opened())select('hero')
  const delay=shot==='tailfire'?.055:.72
  fly('tailfire',delay);api.setLightingPreset('moon');illuminate(true)
  start=time+delay;hud('EXHAUST','四出排气','点击排气口再次点火')
 }else start=time+.06
 audio.play('rev',.72);refresh()
}
function action(id){
 if(other)return
 if(['iso','run'].includes(id))return select(id)
 if(id==='fire')return shoot(!isRoad())
 if(mode!=='hero'){const page=bank,visible=!panel.hidden;select('hero');if(visible)menu(true,page)}
 if(views.includes(id)){
  const wasOn=lights&&(shot==='headlight'||shot==='beams')
  parts.closeAll();illuminate(false);api.setLightingPreset('studio')
  start=Infinity;blast=-99;audio.play('tick')
  if(id==='exhaust'){shoot(true);return}
  fly(id,1.05);hud(...detail[id])
  if(id==='headlight'){
   illuminate(!wasOn);api.setLightingPreset(lights?'speed':'studio')
   hud(...detail[id],lights?'已开启':'已关闭')
  }
  if(id==='engine')audio.play('rev',.75)
  refresh();return
 }
 if(id==='lights'){
  const to=!lights
  illuminate(to);audio.play('tick');api.setLightingPreset(to?'speed':'studio')
  if(shot==='headlight'){hud(...detail.headlight,to?'已开启':'已关闭')}
  else if(to){parts.set('hood',false);fly('beams');hud('LIGHTING','车灯已开启','点击车灯可关闭')}
  else{fly(opened()?'openBody':'side');hud()}
 }else if(panels.includes(id)||id==='all'||id==='shut'){
  if(start!==Infinity)start=Infinity
  if(id==='all')panels.forEach(k=>parts.set(k,true))
  else if(id==='shut')parts.closeAll()
  else parts.toggle(id)
  illuminate(false);api.setLightingPreset('studio')
  audio.play('hinge')
  if(opened()){
   if(id==='right'&&shot!=='openRight')fly('openRight',.78)
   else if(id==='rear'&&shot!=='openRear')fly('openRear',.84)
   else if(id==='left'||id==='hood'||!['openBody','openRight','openRear','orbit'].includes(shot))fly('openBody',.87)
  }else fly('side')
  hud()
 }else if(api.getCameraPresets().includes(id)){
  parts.closeAll();illuminate(false);api.setLightingPreset('studio');fly(id,1);audio.play('tick')
  if(['frontLeft','rear45'].includes(id))hud()
  else hud('DETAILS',names[id])
 }
 refresh()
}
const story=$('story').innerHTML
function switchCar(car,name){
 select('hero',true)
 const last=other
 host.replace(car||base);other=car
 if(last)last.dispose()
 carName.textContent=other?name.toUpperCase().slice(0,38):'PAGANI HUAYRA'
 $('sub').textContent=other?'本地模型':'2014 / Coupé'
 $('story').innerHTML=other?'<small>「 车身比例 」</small><h2>模型尺寸预览</h2><p>标注按展厅内缩放后的模型计算。</p>':story
 all('#palette .paint').forEach((b,i)=>{b.hidden=!!other&&i>=7;b.classList.remove('active')})
 custom=null;picker.sync(null);paint=-1;$('finish').textContent='原车涂装'
 if(!other){if(baseCustom)applyHex(baseCustom,true);else tint(basePaint,true);api.getVehicleMaterials().paint[0].metalness=.338}
 select('hero',true)
 launch.play()
}
function pick(x,y){
 if(other||mode!=='hero')return ''
 ndc.set(x/innerWidth*2-1,1-y/innerHeight*2);ray.setFromCamera(ndc,camera)
 // The exit planes are hollow. Pick their shared mouth even when a ray passes
 // between the four tubes or falls through the dark centre of a bore.
 if(camera.position.z < -2.18 && !parts.isOpen('rear')){
  const k=p.set(0,.7,-2.237).distanceTo(camera.position)*.010
  if(ray.ray.distanceSqToPoint(p)<(.115+Math.min(.064,k))**2)return 'fire'
 }
 const hits=ray.intersectObject(base.root,true)
 for(const hit of hits){
  if(!hit.object.visible||!hit.object.isMesh)continue
  let parent=hit.object.parent;while(parent&&parent.visible)parent=parent.parent
  if(parent)continue
  const v=hit.point,z=v.z,a=Math.abs(v.x),h=v.y
  if(z>1.56&&z<2.11&&a>.51&&a<.925&&h>.42&&h<.754)return 'lights'
  if(z<-1.99&&h>.56&&h<.855&&a<.182)return 'fire'
  if(z<-1.89&&h>.67&&h<.935&&a>.59&&a<.94)return 'lights'
  const part=parts.pick(hit)
  if(part)return part
  if(/glass|window/i.test(hit.object.name))continue
  return ''
 }
 return ''
}
function clearHover(){
 hover='';hoverPos=null;parts?.setHover('');$('tip').hidden=true;stage.style.cursor=''
}
function hoverAt(x,y){
 const id=pick(x,y)
 if(!id){clearHover();return}
 hover=id;parts.setHover(panels.includes(id)?id:'');stage.style.cursor='pointer'
 const tip=$('tip');tip.hidden=false;tip.textContent=id==='lights'?(lights?'关闭车灯':'点亮车灯'):id==='fire'?'排气喷火':(parts.isOpen(id)?'关闭':'打开')+names[id]
 tip.style.left=Math.min(innerWidth-120,x+16)+'px';tip.style.top=Math.max(10,y-46)+'px'
}
function cancelHold(){
 if(press){clearTimeout(press.timer);press.timer=null}
 $('hold').hidden=true
}
function stopPress(e,cancel){
 if(!press||e&&press.id!==e.pointerId)return
 const a=press;cancelHold();press=null;clearHover()
 if(a.holding){
  if(mode===a.holding)select('hero')
 }else if(!cancel&&!a.drag&&a.button===0&&e){
  const id=pick(e.clientX,e.clientY)
  if(id)action(id)
 }
}
function bind(){
 window.addEventListener('pointerdown',e=>{
  audio.wake()
  if(!e.target.closest('#replay'))stopTour()
  if(!e.target.closest('#left,#panel,#replay,#right')&&!panel.hidden)menu(false)
 },true)
 stage.oncontextmenu=e=>e.preventDefault()
 stage.addEventListener('pointerdown',e=>{
  if(press){press.drag=true;cancelHold();return}
  if(e.button!==0&&e.button!==2)return
  if(!live)return
  clearHover()
  // A Mac trackpad may report Control-click as a primary press or a secondary one.
  const button=e.button===0 && e.ctrlKey && e.pointerType==='mouse' ? 2 : e.button
  const a=press={id:e.pointerId,x:e.clientX,y:e.clientY,px:e.clientX,py:e.clientY,button,down:performance.now(),drag:false}
  stage.setPointerCapture(e.pointerId)
  if(button===2){e.preventDefault();e.stopImmediatePropagation()}
  if(mode!=='hero'||other)return
  if(button===0){
   ndc.set(a.x/innerWidth*2-1,1-a.y/innerHeight*2);ray.setFromCamera(ndc,camera)
   if(ray.intersectObject(base.root,true).some(h=>h.object.isMesh&&h.object.visible))return
  }
  $('hold').style.left=a.x+'px';$('hold').style.top=a.y+'px'
  a.timer=setTimeout(()=>{
   if(press!==a||a.drag||mode!=='hero'||other)return
   a.holding=a.button===2?'iso':'run';cancelHold();select(a.holding)
  },460)
 },true)
 stage.addEventListener('pointermove',e=>{
  if(!press){if(e.pointerType!=='touch')hoverPos=[e.clientX,e.clientY];return}
  if(press.holding==='run')return
  if(press.id!==e.pointerId)return
  if(Math.hypot(press.x-e.clientX,press.y-e.clientY)>6&&!press.drag){
   press.drag=true;manualOrbit=true;cancelHold()
   if(mode==='hero'&&!opened()&&['frontLeft','rear45','side'].includes(shot))shot='orbit'
  }
  if(press.button===2&&press.drag)rig.nudge(e.clientX-press.px,e.clientY-press.py)
  press.px=e.clientX;press.py=e.clientY
 })
 stage.addEventListener('wheel',()=>{if(press?.holding!=='run')manualOrbit=true},{passive:true})
 stage.addEventListener('pointerleave',clearHover)
 window.addEventListener('pointerup',e=>stopPress(e,false),true)
 window.addEventListener('pointercancel',e=>stopPress(e,true),true)
 window.addEventListener('blur',()=>{stopPress(null,true);clearHover();audio.stop()})
 document.addEventListener('visibilitychange',()=>{if(document.hidden){audio.stop();stopPress(null,true)}prev=0})
 window.addEventListener('resize',size)
 window.addEventListener('keydown',e=>{
  if(!e.repeat)audio.wake()
  if(picker.visible||document.querySelector('dialog[open]')||e.repeat||e.target.closest('input'))return
  stopTour()
  if(e.code==='Escape'){if(!panel.hidden)menu(false);else{stopPress(null,true);select('hero')}}
  if(!e.metaKey&&!e.ctrlKey&&!e.altKey){
   if(e.code==='KeyL'&&!isRoad())action('lights')
   if(e.code==='KeyF'&&['run','hero'].includes(mode))action('fire')
  }
 })
 $('tools').onclick=()=>{menu(panel.hidden);audio.play('tick')}
 $('bank').onclick=()=>{menu(true,!panel.hidden&&bank==='parts'?'views':'parts');audio.play('tick')}
 $('replay').onclick=()=>tour?stopTour():startTour()
 $('reset').onclick=()=>select('hero')
 $('mute').onclick=()=>{
  audio.setMute(!audio.mute);const title=audio.mute?'打开声音':'静音'
  $('mute').title=title;$('mute').setAttribute('aria-label',title);$('mute').innerHTML='<i data-icon="volume">'+icon(audio.mute?'silent':'volume')+'</i>'
  if(!audio.mute)audio.play('tick')
 }
 $('wide').onclick=async()=>{
  try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}
  catch{toast('当前浏览器未开放全屏权限')}
 }
 $('help').onclick=()=>$('guide').showModal()
 for(const b of all('.close'))b.onclick=()=>b.closest('dialog').close()
 for(const d of all('dialog'))d.onclick=e=>{
  if(e.target!==d)return
  const r=d.getBoundingClientRect()
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close()
 }
}
function motorway(dt){
 const radar=mode==='radar'
 speed=radar?34+2*Math.sin(elapsed*.67):24+43*(1-Math.exp(-elapsed*.63))+2.9*Math.sin(elapsed*1.42)
 distance+=speed*dt;spin(distance,.00066*Math.sin(time*34)+.00037*Math.sin(time*57))
 if(radar)road.update(dt,speed,radar)
 const km=Math.round(3.6*speed),gear=km<118?3:km<156?4:km<206?5:6
 $('km').textContent=km;$('gear').textContent='D'+gear
 const rpm=clamp(km/[0,0,0,122,161,212,291][gear])
 $('tach').firstChild.style.width=(rpm*100)+'%'
 if(radar){
  let seen=new Set(),close=new Set()
  for(const car of road.targets){
   seen.add(car.id)
   if(!traffic.has(car.id))audio.play('ping',.63)
   if(car.gap<3.6){
    close.add(car.id)
    if(!near.has(car.id))audio.play('fly',.6,-Math.sign(car.x)*.83)
   }
  }
  near=close;traffic=seen
  const a=road.targets[0]
  $('extra').textContent=a?'已检测 '+seen.size+' 辆　·　净距 '+(a.gap??a.distance).toFixed(1)+' m':'正在扫描附近车辆'
 }else if(time>=nextFire){start=time;nextFire=time+360/70}
 return rpm
}
function tick(now){
 const dt=prev?Math.max(0,Math.min(.1,(now-prev)/1000)):.016;prev=now;time+=dt;elapsed+=dt
 if(press&&press.timer&&!press.drag&&!press.holding){
  const amount=clamp((now-press.down-135)/325)
  $('hold').hidden=amount===0;$('hold').style.background='conic-gradient(#fff '+(amount*360)+'deg,#ffffff33 0deg)'
 }
 if(hoverPos&&!press&&now-hoverTime>42){hoverTime=now;hoverAt(...hoverPos);hoverPos=null}
 advanceTour()
 const driving=isRoad(),air=mode==='aerodynamics',iso=mode==='iso',radar=mode==='radar'
 const rpm=driving?motorway(dt):0
 if(air){
  const target=wind==='auto'?ease((elapsed-2.8)/1.2):wind==='xray'?1:0
  xr+=Math.min(dt*1.5,Math.max(-dt*1.5,target-xr))
  $('extra').textContent=xr>.52?'透视车身与气流轨迹':'气流沿车身流动'
 }
 fx.update(air?mode:'',time,air?ease(elapsed/.78)*(1-xr*.82):0)
 if(!manualOrbit){
  if(iso)rig.nudge(-36*dt*ease((elapsed-1.05)/1.1),0)
  if(air&&xr>.99)rig.nudge(28*dt*ease((elapsed-3.15)/1.72),0)
 }
 launch.update(now)
 host.update(dt)
 if(mode==='run'&&shot==='cruise'&&!manualOrbit&&elapsed>=orbitStart)rig.sweep(elapsed-orbitStart)
 streaks.update(dt,mode==='run',speed)
 if(driving||launch.hideFixture)ceiling.visible=false
 if(mode==='run'&&elapsed<.342&&ceiling.position.y>camera.position.y+.08)ceiling.visible=true
 if(ceiling.visible){
  camera.updateMatrixWorld()
  const cy=ceiling.position.y
  let bottom=0
  for(const x of [-1.32,1.32])for(const z of [-2.30,2.30]){
   p.set(x,cy-.02,z).project(camera);bottom=Math.max(bottom,(1-p.y)*.5)
  }
  const caption=mode==='dimensions'?$('story'):!$('heading').hidden?$('heading'):null
  if(caption){
   const edge=caption.offsetTop-caption.offsetHeight*.5
   if(bottom*innerHeight>edge-8){
    const top=caption.offsetTop+caption.offsetHeight*.5
    if(innerWidth/innerHeight>.8||bottom*innerHeight<top+50||mode!=='hero')ceiling.visible=false
   }
  }
 }
 if(!other){
  if(parts.update(dt))st.invalidate()
  if(time>=start){blast=time;start=Infinity;audio.play('pop',driving?.75:.99)}
  const u=time-blast
  const bang=(at,decay)=>u<at?0:Math.exp(-Math.max(0,u-at-.058)/decay)
  flame=Math.max(bang(0,.065),.83*bang(.202,.056),bang(.521,.096))
  if(flame<.002)flame=0
  power.update(dt,mode==='run'?level*(.07+.55*ease(elapsed/.72)):level,flame,mode==='run'?0:speed)
  contours.update(time,iso?ease(elapsed/.71):0,xr)
  if(air||flame)st.invalidate()
 }
 audio.update(time,speed,air,iso?1:0,radar,rpm)
 if(driving&&renderer.info.render.frame%3===0)st.invalidate()
 st.reflect()
 post.render(dt);marks.draw(mode,ease((elapsed-.34)/.69),other,road.targets)
 requestAnimationFrame(tick)
}
manager.start(async car=>{
 st=await createStudio(ctx,car)
 return ()=>{
  base=car;rig=createCameraRig(camera,stage);size();scene.add(car.root);host.attach(car,rig,st)
  api.setQuality('high')
  parts=createParts(api);spin=setupWheels(car)
  car.root.traverse(o=>{if(o.isMesh)o.layers.enable(1)})
  fx=createExhibitFX(api);power=createPower(api);road=createMotorway(api);contours=createContours(api)
  studio=['Studio • black cyclorama','Studio • satin floor'].map(s=>scene.getObjectByName(s));ceiling=scene.getObjectByName('Studio • overhead silk')
  // Keep the light count constant so the paint and glass reuse their compiled shaders.
  const sun=[]
  road.group.traverse(o=>{if(o.isDirectionalLight)sun.push(o)})
  for(const light of sun)scene.add(light)
  road.dark=()=>{for(const light of sun)light.intensity=0}
  streaks=createStreaks(scene)
  actionButtons();setupColor();bind();setupLibrary({switchCar,toast,api,getWrap:()=>paint>=7?colors[paint][0]:null})
  api.getVehicleMaterials().paint[0].metalness=.338
  tint(2,true);select('hero',true)
  // Prewarm the roadway, transparent shells, and jets behind the loading cover.
  road.group.visible=true;road.update(0,32,true);power.update(0,1,.7,32)
  contours.update(0,.5,.5);fx.update('aerodynamics',0,.5)
  st.reflect();post.render(0)
  select('hero',true);power.update(0,0,0,0);live=true;launch.play();tick(performance.now());prev=0
  window.atelierState=()=>({mode,shot,elapsed,level,flame,speed,travel:distance,wheel:spin.axles[0].rotation.x,wind,xr,targets:road.targets.map(t=>({...t})),sound:audio.state,open:panels.filter(k=>parts.isOpen(k)),paint,custom,bank,tour:!!tour,hover,other:!!other,frames:renderer.info.render.frame})
 }
}).catch(error=>{console.error(error);intro.textContent='工作台加载失败 · '+error.message})
