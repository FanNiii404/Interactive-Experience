import { createCameraRig } from './index.js'
import { Box3, Vector3, PerspectiveCamera } from 'three'
const c=window.c=new PerspectiveCamera(23.5,16/9,.04,120)
const el=window.el=document.querySelector('canvas')
const rig=window.rig=createCameraRig(c,el)
rig.fit(new Box3(new Vector3(-1.192207,0,-2.3039296),new Vector3(1.192207,1.1515382,2.3039296)),null,null)
const calls=window.calls=[]
rig.onTransition(e=>calls.push(e))
window.cap=[]
el.addEventListener('pointerdown',e=>cap.push(el.hasPointerCapture(e.pointerId)))
window.snapshot=()=>[...c.position.toArray(),...c.quaternion.toArray(),c.fov,c.near]
window.set=(name)=>{rig.setCameraPreset(name,0);for(let i=0;i<3;i++)rig.update(1/60);return snapshot()}
window.advance=(n=18)=>{for(let i=0;i<n;i++)rig.update(1/60);return snapshot()}
