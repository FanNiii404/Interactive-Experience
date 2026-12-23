import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { Box3, PerspectiveCamera, Vector3, Triangle } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { CAMERA_PRESETS,createCameraRig } from '../src/camera/index.js'
const data = await readFile('public/models/pagani/huayra.glb')
const { wheels } = JSON.parse(await readFile('public/models/pagani/vehicle.json', 'utf8'))
for (const key in wheels) wheels[key] = new Vector3(...wheels[key])
const {scene} = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(Uint8Array.from(data).buffer, '')
const box = new Box3().setFromObject(scene,true)
const guard = box.clone().expandByScalar(.15999)
const camera = new PerspectiveCamera(23.5,1,.04,120)
const target = { style:{opacity:'.86'}, addEventListener(){}, removeEventListener(){}, getRootNode(){ return this } }
const rig = createCameraRig(camera,target)
rig.resize(1920,1080)
rig.fit(box,wheels,scene)
const ref = (await Promise.all(['manifest','inspection'].map(async name=>JSON.parse(await readFile('reference/refinement/before/'+name+'.json','utf8')).shots))).flat()
const names = rig.getPresets()
assert.equal(names.length,38)
assert.equal(CAMERA_PRESETS.length,20)
assert.deepEqual(names.slice(0,20),CAMERA_PRESETS)
assert.ok(Object.isFrozen(names))
let maxPoseError = 0, maxError = 0, paths = 0, frames = 0, minGap=Infinity
const pose = () => [...camera.position.toArray(), ...camera.quaternion.toArray(), camera.fov, camera.near, camera.far]
const delta = (p,q) => Math.max(...p.map((v,i)=>Math.abs(v-q[i])))
const fixed=[]
for (const name of names) {
  rig.setCameraPreset(name,0)
  for(let i=0;i<8;i++) rig.update(1/60)
  const e = ref.find(v=>v.name===name)
  const err = delta(pose(), [...e.position,...e.orientation,e.fov,e.near,e.far])
  if(err>1e-7) console.log('baseline mismatch',name,err,pose())
  maxPoseError=Math.max(err,maxPoseError)
  if(guard.containsPoint(camera.position)){
    const temp = new Vector3(), face=new Triangle()
    const eye = camera.position
    let gap=Infinity, closest
    scene.traverse(obj=>{
      if(!obj.isMesh)return
      const g=obj.geometry, p=g.getAttribute('position'), index = g.index
      if(new Box3().setFromObject(obj,true).distanceToPoint(eye)>gap) return
      for(let i=0; i<(index?.count??p.count); i+=3){
        for(const [j,vec] of [face.a,face.b,face.c].entries()) vec.fromBufferAttribute(p,index?index.getX(i+j):i+j).applyMatrix4(obj.matrixWorld)
        face.closestPointToPoint(eye,temp)
        if(temp.distanceTo(eye)<gap) {gap = temp.distanceTo(eye); closest=obj.name}
      }
    })
    console.log(name,closest,gap)
    minGap=Math.min(minGap,gap)
    fixed.push(name)
  }
}
assert.equal(fixed.length,12)
assert.ok(maxPoseError<1e-6)
for (const [w,h] of [[1920,1080],[1280,640],[390,844]]) {
  rig.resize(w,h)
  for(const from of names) for(const to of names) {
    rig.setCameraPreset(to,0)
    const expected=pose()
    rig.setCameraPreset(from,0)
    const original=pose()
    rig.setCameraPreset(to,1.2)
    for(let i=0;i<74;i++) {
      rig.update(1/60)
      frames++
      const p=camera.position
      if(guard.containsPoint(p)) {
        const xyz=p.toArray()
        assert.ok((fixed.includes(from)&&delta(xyz,original)<1e-7) || (fixed.includes(to)&&delta(xyz,expected)<1e-7), 'Unsafe '+[from,to,i,p.toArray()])
      }
      assert.ok(p.y>=.09499 && Number.isFinite(p.lengthSq()))
    }
    assert.equal(target.style.opacity,'.86')
    maxError=Math.max(maxError,delta(pose(),expected))
    paths++
  }
}
assert.ok(maxError<1e-6, 'Endpoint error '+maxError)
const events=[]
const stop=rig.onTransition(event=>events.push(event))
rig.setCameraPreset('side',0)
rig.setCameraPreset('driver',1)
rig.update(.25)
const midway=target.style.opacity
const halfway=pose()
rig.setCameraPreset('front',1)
assert.ok(delta(pose(),halfway)<1e-7)
assert.equal(target.style.opacity,midway)
rig.resize(900,900)
rig.update(1)
rig.setCameraPreset('steering',1)
rig.update(.65)
const cabin=pose()
const alpha=target.style.opacity
rig.setCameraPreset('side',.3)
assert.equal(alpha,target.style.opacity)
assert.ok(delta(cabin,pose())<1e-7)
rig.update(.3)
assert.equal(target.style.opacity,'.86')
assert.deepEqual(events.map(e=>e.type),['start','end','start','interrupt','start','end','start','interrupt','start','end'])
stop()
rig.setCameraPreset('cockpit',.4)
rig.update(.22)
assert.notEqual(target.style.opacity,'.86')
rig.fit(new Box3(new Vector3(-1,0,-4),new Vector3(1,2.05,4)),null,null,{details:{}})
assert.equal(target.style.opacity,'.86')
assert.equal(events.length,10)
assert.equal(rig.getPresets().length,20)
assert.throws(()=>rig.setCameraPreset('cockpit'),RangeError)
rig.setCameraPreset('frontLeft',1)
rig.update(1)
rig.dispose()
console.log({maxPoseError,maxError,paths,frames,minGap})
