import {Vector3} from 'three'
const paths={
 garage:'M3 20V7l9-4 9 4v13 M6 18h12v-5l-2-3H8l-2 3v5m0-4h12M7 18v2m10-2v2',
 volume:'M3 9h4l5-4v14l-5-4H3z M16 8a6 6 0 0 1 0 8m2-11a10 10 0 0 1 0 14',
 silent:'M3 9h4l5-4v14l-5-4H3z M16 9l6 6m0-6-6 6',
 help:'M22 12A10 10 0 1 1 2 12a10 10 0 1 1 20 0M9 9a3 3 0 1 1 5 2c-1 1-2 1-2 3m0 3v.2',
 plus:'M4 12h16M12 4v16',wide:'M3 9V4h5m8 0h5v5m0 6v5h-5m-8 0H3v-5',
 reset:'M4 9a8.5 8.5 0 1 1 .6 7M4 3v6h6',
 lights:'M13 5c9 0 9 14 0 14q-3-7 0-14zM8 7 2 9m6 2-6 2m6 2-6 2',
 fire:'M12 2c1 6-8 7-7 13a7 7 0 1 0 14-2q0-3-2-5c0 3-2 4-2 4 1-5-1-8-3-10z M10 21q-2-3 2-7 0 2 2 4l.3 2',
 run:'M3 18a10 10 0 1 1 18 0H3zM13 14l4-6m-11 5h1m2-5 1 1',
 iso:'M2 13a10 4.6 0 1 0 20 0 10 4.6 0 1 0-20 0 M4 10a8 3.5 0 1 1 16 0M7 7a5 2 0 1 1 10 0',
 left:'M5 20h14l-2-8-8-7-5 1v7h7l4 3 M4 13l1 7 M8 16h2',
 right:'M19 20H5l2-8 8-7 5 1v7h-7l-4 3M20 13l-1 7 M16 16h-2',
 hood:'M3 16h18v-5h-5l-3-4H7l-4 4zM16 11l5-6M6 16v2m12-2v2',
 rear:'M3 16h18v-5l-6-1-3-3H9l-3 4H3zM5 11 2 4M6 16v2m12-2v2',
 all:'M12 5v13M4 15 2 7l9 3m9 5 2-8-9 3M5 18h14',
 shut:'M3 7l4 5-4 5m18-10-4 5 4 5M9 12h6',
 shot:'M3 7h4l2-3h6l2 3h4v12H3zM16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
 wheel:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 3v9l-5 7m5-7 5 7M3 10l9 2 9-2',
 cockpit:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M3 11h18m-17 3q6 0 6 6m10-6q-6 0-6 6',
 engine:'M2 9v8m0-4h3M8 5h6M11 5v3M5 10h3V8h8v3h3l2-2h1v10h-1l-2-3h-2v3h-7l-2-3H5z',
 exhaust:'M11 8a3 3 0 1 1-6 0 3 3 0 1 1 6 0M19 8a3 3 0 1 1-6 0 3 3 0 1 1 6 0M11 16a3 3 0 1 1-6 0 3 3 0 1 1 6 0M19 16a3 3 0 1 1-6 0 3 3 0 1 1 6 0'
}
export function icon(key){return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+(paths[key]||paths.shot)+'"/></svg>'}
const clamp=(v,a,b)=>Math.max(a,Math.min(v,b))
export function overlay(canvas,api){
 const c=canvas.getContext('2d'),cam=api.getCamera(),v=new Vector3()
 let w,h,scale
 function resize(width,height){
  w=innerWidth;h=innerHeight;scale=clamp(w/1440,.74,1.42)
  canvas.width=width;canvas.height=height;c.setTransform(width/w,0,0,height/h,0,0)
 }
 function xy(x,y,z){v.set(x,y,z).project(cam);return [(1+v.x)*w*.5,(1-v.y)*h*.5,v.z]}
 function dims(amount,local){
  const b=api.getVehicleBounds(),size=b.getSize(v),a=size.x/2,d=size.z/2,l=size.y,wx=cam.position.x<0?-1:1,wz=cam.position.z>0?1:-1
  let n=wx*(a+.31),m=wx*(a+.86),f=wz*(d+.48),back=-wz*(d+.43)
  let used=[]
  function line(A,B,len,dx,dy){
   let [x,y,z]=xy(...A),[u,vv,k]=xy(...B)
   if(z>1||k>1)return
   const dist=Math.hypot(u-x,vv-y)
   if(dist<24)return
   c.save();c.globalAlpha=amount*clamp((dist-24)/45,0,1)
   c.strokeStyle='#ffffffe0';c.lineWidth=.93;c.fillStyle='#fff';c.shadowColor='#000';c.shadowBlur=4
   c.beginPath();c.moveTo(x,y);c.lineTo(x+(u-x)*amount,y+(vv-y)*amount);c.setLineDash([4*scale,6*scale]);c.stroke();c.setLineDash([])
   const r=3*scale,rx=(vv-y)*r/dist,ry=(x-u)*r/dist
   for(const [i,j] of [[x,y],[u,vv]]){
    c.beginPath();c.moveTo(i-rx,j-ry);c.lineTo(i+rx,j+ry);c.stroke()
   }
   c.font='600 '+Math.round(17*scale)+'px "Helvetica Neue",Arial';c.textAlign='center';c.textBaseline='middle'
   const text=Math.round(1000*len)+' mm',q=c.measureText(text).width/2
   const X=clamp((x+u)*.5+scale*dx,q+8,w-q-8)
   let Y=(y+vv)*.5+dy*scale
   for(const p of used)if(Math.abs(p[0]-X)<q*2+5&&Math.abs(p[1]-Y)<21*scale)Y=p[1]+22*scale
   used.push([X,Y]);c.shadowBlur=8;c.strokeStyle='#0006';c.lineWidth=2.5;c.strokeText(text,X,Y);c.fillText(text,X,Y);c.restore()
  }
  const wheels=api.getWheelPositions()
  if(!local)line([n,.012,wheels.rearLeft.z],[n,.012,wheels.frontLeft.z],Math.abs(wheels.frontLeft.z-wheels.rearLeft.z),0,-10)
  line([m,.012,-d],[m,.012,d],d*2,0,8)
  line([-a,.012,f],[a,.012,f],a*2,0,12)
  line([wx*(a+.235),.01,back],[wx*(a+.235),l,back],l,-wx*wz*3,0)
 }
 function targets(list){
  const silver=['','#b9b9b9','#d6d6d6','#eeeeee','#ffffff']
  c.font='600 '+Math.round(14*scale)+'px "Helvetica Neue",Arial';c.textAlign='center';c.textBaseline='middle'
  const used=[]
  for(const car of list){
   const [x,y,z]=xy(car.x,1.78,car.z)
   const margin=46*scale
   if(z>1||z<0||x<margin||x>w-margin||y<margin||y>h-60*scale||
      used.some(([i,j])=>Math.abs(i-x)<92*scale&&Math.abs(j-y)<42*scale))continue
   used.push([x,y])
   c.save();c.globalAlpha=clamp((17.8-car.distance)*.65,0,1)
   c.translate(x,y-21*scale)
   c.scale(scale,scale)
   c.beginPath();c.roundRect(-42,-13.5,84,27,13.5)
   c.fillStyle='#111111de';c.strokeStyle='#ffffff4a';c.lineWidth=.8;c.fill();c.stroke()
   const step=silver[car.level]
   for(let i=0;i<4;i++){
    const h=5+2.4*i
    c.fillStyle=i<car.level?step:'#ffffff38'
    c.beginPath();c.roundRect(-31+4.15*i,-h/2,2.1,h,1.05);c.fill()
   }
   c.font='500 14px "Helvetica Neue",Arial'
   c.fillStyle='#f7f7f7';c.fillText(car.gap.toFixed(1)+' m',10,.7);c.restore()
  }
 }
 return {resize,draw(mode,amount,local,items){
  c.clearRect(0,0,w,h)
  if(mode==='dimensions'&&amount>.025)dims(amount,local)
  if(mode==='radar')targets(items)
 }}
}
