import {
  Mesh, PlaneGeometry, PMREMGenerator, RectAreaLight, ShaderMaterial, UniformsLib
} from 'three'
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js'
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js'
import { createSilk } from './silk.js'
import { backdrop } from './backdrop.js'
import { createFloor } from './floor.js'

const lighting = Object.freeze({ studio:1, speed:.12, flow:.18, radar:.27 })
const looks = {
  A: {env:1.0, key:.64, ground:1.15, mirror:1.22, exposure:.92, rotation:0},
  B: {env:.79, key:1.29, ground:.9, mirror:1.12, exposure:.90, rotation:.24},
  C: {env:1.19, key:.36, ground:1.18, mirror:.92, exposure:.91, rotation:-.16},
  reference: {env:.82,key:.87,ground:1.14,mirror:1.55,exposure:.91,rotation:-.09,
    panel:3.2,softbox:[.44,.44,.26,.67],blur:1.06},
  studio: {env:.71,key:1.24,ground:.78,mirror:.94,exposure:.94,rotation:.31,
    panel:1.54,softbox:[1.33,.68,.83,1.58],blur:1.20},
  balanced: {env:.86,key:.95,ground:1.02,mirror:1.26,exposure:.915,rotation:.085,
    panel:2.23,softbox:[.89,.58,.46,1.07],blur:1.12},
}

async function lightProbe(renderer) {
  const hdr=await new HDRLoader().loadAsync(import.meta.env.BASE_URL+'hdr/studio.hdr')
  const pmrem=new PMREMGenerator(renderer)
  try { return pmrem.fromEquirectangular(hdr) }
  finally { hdr.dispose(); pmrem.dispose() }
}

export async function createStudio(context, car) {
  const {scene,renderer,camera}=context
  const strength={value:1}, halo={value:1}
  const [hdr,ground]=await Promise.allSettled([lightProbe(renderer),createFloor(context,car,strength,halo)])
  if (hdr.status==='rejected' || ground.status==='rejected') {
    hdr.value?.dispose()
    ground.value?.dispose()
    throw hdr.reason ?? ground.reason
  }
  const probe=hdr.value, floor=ground.value
  scene.environment=probe.texture
  RectAreaLightUniformsLib.init()
  const key=new RectAreaLight(0xfffefe,1,3.2,5.2)
  key.rotation.x=-Math.PI/2
  key.layers.enable(1)
  key.name='Studio • key'
  const boxes=[
    ['left',3.36,1.68,-.3,5.4,.36,0xe3f0ff],
    ['right',-3.2,1.48,.25,5.2,.46,0xfffaf6],
    ['fill',0,1.53,4.16,3.14,1.06,0xfff7ec],
    ['rim',0,2.25,-3.84,3.55,.49,0xdcecff]
  ]
  const softboxes=boxes.map(([label,,,,w,h,color])=>{
    const light=new RectAreaLight(color,0,w,h)
    light.name='Studio • '+label
    light.layers.enable(1)
    scene.add(light)
    return light
  })
  // Scale the physical emitters about the vehicle's contact plane. The silk
  // remains locked to the camera for the same on-screen framing at every size.
  function coverVehicle() {
    const {x,y,z,sx,sy,sz}=floor.frame
    key.position.set(x,y+2.78*sy,z)
    key.width=3.2*sx
    key.height=5.2*sz
    softboxes.forEach((light,i)=>{
      const [label,dx,dy,dz,width,height]=boxes[i]
      light.position.set(x+dx*sx,y+dy*sy,z+dz*sz)
      light.width=width*(label==='left'||label==='right'?sz:sx)
      light.height=height*sy
      light.lookAt(x,y+.56*sy,z)
    })
  }
  coverVehicle()
  const {panel,place}=createSilk()
  const cyclorama=new Mesh(new PlaneGeometry(2,2),new ShaderMaterial({
    depthWrite:false, depthTest:false,
    uniforms:{strength,halo},
    vertexShader:`
      varying vec2 pos;
      void main(){pos=position.xy;gl_Position=vec4(position.xy,1.,1.);}
    `,
    fragmentShader:`
      uniform float strength, halo;
      varying vec2 pos;
      ${backdrop}
      void main(){
        gl_FragColor=vec4(backdrop(pos,halo)*strength,1.);
      }
    `
  }))
  cyclorama.frustumCulled=false
  cyclorama.renderOrder=-10000
  cyclorama.name='Studio • black cyclorama'
  scene.add(cyclorama,key,panel)
  let config=looks.A, target=1
  function illuminate() {
    const x=strength.value
    scene.environmentIntensity=config.env*x
    key.intensity=config.key*x
    softboxes.forEach((light,i)=>{
      light.visible=Boolean(config.softbox)
      light.intensity=(config.softbox?.[i]??0)*x
    })
    floor.invalidate()
  }
  function setLook(name) {
    config=looks[name]
    scene.environmentRotation.y=config.rotation
    renderer.toneMappingExposure=config.exposure
    floor.setLook(config)
    illuminate()
  }
  setLook('A')
  return {
    setLook,resize:floor.resize,reflect:floor.reflect,invalidate:floor.invalidate,
    setVehicle(next) {
      floor.setVehicle(next)
      coverVehicle()
    },
    setChapter(chapter) {
      // The 48 s contour shot still has the full ceiling light.
      target=chapter==='radar'?lighting.radar:lighting.studio
    },
    setLightingPreset(name) {
      if (!Object.hasOwn(lighting,name)) throw new RangeError('Unknown lighting preset: '+name)
      target=lighting[name]
    },
    update(dt) {
      if (strength.value!==target) {
        strength.value+=(target-strength.value)*(1-Math.exp(-5.5*dt))
        if (Math.abs(strength.value-target)<.001) strength.value=target
        illuminate()
      }
      halo.value=place(camera,strength.value,config.panel)
    },
    dispose() {
      scene.remove(key,panel,cyclorama)
      scene.environment=null
      for(const light of softboxes){light.removeFromParent();light.dispose()}
      key.dispose()
      for (const name of ['LTC_FLOAT_1','LTC_FLOAT_2','LTC_HALF_1','LTC_HALF_2']) {
        UniformsLib[name]?.dispose()
      }
      for (const m of [panel,cyclorama]) {
        m.geometry.dispose()
        m.material.dispose()
      }
      probe.dispose()
      floor.dispose()
    }
  }
}
