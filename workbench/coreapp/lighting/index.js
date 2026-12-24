import {
  Mesh, PlaneGeometry, PMREMGenerator, ShaderMaterial, UniformsLib
} from 'three'
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js'
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js'
import { createSilk } from './silk.js'
import { backdrop } from './backdrop.js'
import { createFloor } from './floor.js'

const lighting = Object.freeze({ studio:1, speed:.125, flow:.265, radar:.29, blackout:.052, moon:.34, outline:.56, night:.09 })
const looks = {
  A: {env:.92, key:.86, ground:.96, mirror:.81, exposure:.92, rotation:0,
    softbox:[.36,.46,.16,.62],blur:1.48},
  B: {env:.79, key:1.29, ground:.9, mirror:1.12, exposure:.90, rotation:.24},
  C: {env:1.19, key:.36, ground:1.18, mirror:.92, exposure:.91, rotation:-.16},
  reference: {env:.82,key:.87,ground:1.14,mirror:1.55,exposure:.91,rotation:-.09,
    softbox:[.44,.44,.26,.67],blur:1.06},
  studio: {env:.71,key:1.24,ground:.78,mirror:.94,exposure:.94,rotation:.31,
    softbox:[1.33,.68,.83,1.58],blur:1.20},
  balanced: {env:.86,key:.95,ground:1.02,mirror:1.26,exposure:.915,rotation:.085,
    softbox:[.89,.58,.46,1.07],blur:1.12},
}

async function lightProbe(renderer) {
  const hdr=await new HDRLoader().loadAsync(window.asset('hdr/studio.hdr'))
  const pmrem=new PMREMGenerator(renderer)
  try { return pmrem.fromEquirectangular(hdr) }
  finally { hdr.dispose(); pmrem.dispose() }
}

export async function createStudio(context, car) {
  const {scene,renderer}=context
  const strength={value:1}
  const [hdr,ground]=await Promise.allSettled([lightProbe(renderer),createFloor(context,car,strength)])
  if (hdr.status==='rejected' || ground.status==='rejected') {
    hdr.value?.dispose()
    ground.value?.dispose()
    throw hdr.reason ?? ground.reason
  }
  const probe=hdr.value, floor=ground.value
  scene.environment=probe.texture
  RectAreaLightUniformsLib.init()
  const {key,softboxes,coverVehicle}=createSilk(scene)
  coverVehicle(floor.frame)
  const cyclorama=new Mesh(new PlaneGeometry(2,2),new ShaderMaterial({
    depthWrite:false, depthTest:false,
    uniforms:{strength},
    vertexShader:`
      varying vec3 ray;
      void main(){
        vec2 lens=vec2(projectionMatrix[0][0],projectionMatrix[1][1]);
        ray=vec3(position.xy/lens,-1.)*mat3(viewMatrix);
        gl_Position=vec4(position.xy,1.,1.);
      }
    `,
    fragmentShader:`
      uniform float strength;
      varying vec3 ray;
      ${backdrop}
      void main(){
        gl_FragColor=vec4(backdrop(normalize(ray))*strength,1.);
      }
    `
  }))
  cyclorama.frustumCulled=false
  cyclorama.renderOrder=-10000
  cyclorama.name='Studio • black cyclorama'
  scene.add(cyclorama)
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
      coverVehicle(floor.frame)
    },
    setChapter(chapter) {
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
    },
    dispose() {
      scene.remove(key,cyclorama)
      scene.environment=null
      for(const light of softboxes){light.removeFromParent();light.dispose()}
      key.dispose()
      for (const name of ['LTC_FLOAT_1','LTC_FLOAT_2','LTC_HALF_1','LTC_HALF_2']) {
        UniformsLib[name]?.dispose()
      }
      cyclorama.geometry.dispose()
      cyclorama.material.dispose()
      probe.dispose()
      floor.dispose()
    }
  }
}
