import { Mesh, MeshBasicMaterial, PlaneGeometry, Quaternion, Vector3 } from 'three'

// The luminous face is on a camera-following overhead rig. Lock the far
// edge in frame, keeping the real reflection and incident light world-fixed.
export function createSilk() {
  const panel=new Mesh(new PlaneGeometry(2.74,5.18),new MeshBasicMaterial({
    transparent:true,depthWrite:false
  }))
  panel.name='Studio • overhead silk'
  panel.renderOrder=-2
  const yawRotation=new Quaternion(), xRotation=new Quaternion()
  const yAxis=new Vector3(0,1,0)
  xRotation.setFromAxisAngle(new Vector3(1,0,0),Math.PI/2)
  const clamp=x=>Math.max(0,Math.min(1,x))
  function place(camera,power,level=5.5) {
    const e=camera.matrixWorld.elements
    const horizontal=Math.hypot(e[8],e[10]) || 1
    const range=(camera.position.x*e[8]+camera.position.z*e[10])/horizontal
    const fade=clamp((range-4.1)*.65)*clamp((.44-e[9])*7)*clamp((power-.22)*2.1)
    panel.visible=fade>0
    if (!panel.visible) return 0
    const yaw=Math.atan2(e[8],e[10])
    const diagonal=Math.abs(Math.sin(2*yaw))
    const end=Math.abs(Math.cos(yaw))
    const dist=(10.2+diagonal*1.2+end*.57)*1.78/Math.min(2.4,camera.aspect)
    const far=dist+2.59*end+1.37*Math.abs(Math.sin(yaw))
    const height=Math.tan(camera.fov*Math.PI/360)*far*(.855-.04*diagonal-.028*end-.13*clamp((e[9]-.18)*9))
    panel.position.set(0,height,-dist).applyQuaternion(camera.quaternion).add(camera.position)
    yawRotation.setFromAxisAngle(yAxis,-yaw)
    panel.quaternion.copy(camera.quaternion).multiply(yawRotation).multiply(xRotation)
    panel.material.opacity=fade
    panel.material.color.setScalar(level*power*power*fade)
    return fade
  }
  return {panel,place}
}
