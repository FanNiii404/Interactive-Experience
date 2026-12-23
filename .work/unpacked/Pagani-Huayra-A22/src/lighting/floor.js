import {
  DataTexture, HalfFloatType, LinearFilter, LinearMipmapLinearFilter, Matrix4, Mesh,
  PlaneGeometry, RedFormat, ShaderMaterial, Vector4, WebGLRenderTarget
} from 'three'

import { backdrop } from './backdrop.js'

// Studio coordinates are calibrated against the measured Huayra envelope.
// The default car uses its original rasterized map and exact identity transform.
function footprint({config,bounds,root}) {
  if (config?.id === 'pagani-huayra-2014' || (!config && root?.name === 'Pagani Huayra • 2014')) {
    return { baked:true, x:0, y:0, z:0, sx:1, sy:1, sz:1 }
  }
  const {min,max}=bounds
  const width=max.x-min.x, height=max.y-min.y, length=max.z-min.z
  if (![width,height,length].every(n=>Number.isFinite(n) && n>0)) throw new RangeError('Invalid floor bounds')
  return {
    x:(min.x+max.x)/2, y:min.y, z:(min.z+max.z)/2,
    sx:width/2.384413958, sy:height/1.151538253, sz:length/4.607859135,
  }
}

// For vehicles without an offline bake, combine a soft underbody footprint
// with local tyre contact patches. Evaluate each separable profile only once
// per row/column at switch time. No guessed wheel locations when unavailable.
function contactMask(data,frame,wheels) {
  const {x,y,z,sx,sz}=frame
  const profile=(count,span,centre,radius,power)=>Float32Array.from({length:count},(_,i)=>{
    const d=(((i+.5)/count-.5)*span-centre)/radius
    return Math.exp(-(d**power))
  })
  function patch(cx,cz,rx,rz,power,weight) {
    const u=profile(256,4*sx,cx-x,rx,power)
    const v=profile(384,6*sz,cz-z,rz,power)
    for(let j=0;j<384;j++) {
      const row=v[j]*weight*255
      if (row<.5) continue
      for(let i=0;i<256;i++) {
        const k=j*256+i
        data[k]=Math.min(255,data[k]+Math.round(row*u[i]))
      }
    }
  }
  data.fill(0)
  patch(x,z,1.08*sx,2.24*sz,4,.41)
  patch(x,z,.96*sx,2.12*sz,10,1.05)
  for (const wheel of Object.values(wheels || {})) {
    if (!wheel || ![wheel.x,wheel.y,wheel.z].every(Number.isFinite)) continue
    const radius=Math.max(.08*sz,Math.min(.58*sz,wheel.y-y))
    patch(wheel.x,wheel.z,.76*radius,1.06*radius,2,.46)
    patch(wheel.x,wheel.z,.47*radius,.64*radius,4,1.12)
  }
  return data
}

export async function createFloor({scene,camera,renderer}, car, strength, halo) {
  const file = await fetch(import.meta.env.BASE_URL + 'models/pagani/contact.bin')
  if (!file.ok) throw new Error('Missing vehicle shadow')
  const baked = new Uint8Array(await file.arrayBuffer())
  if (baked.length !== 256*384) throw new Error('Invalid vehicle shadow')
  const occlusion = new DataTexture(baked,256,384,RedFormat)
  occlusion.minFilter = occlusion.magFilter = LinearFilter
  occlusion.needsUpdate = true
  const target = new WebGLRenderTarget(512,288,{
    type: HalfFloatType, generateMipmaps:true, minFilter:LinearMipmapLinearFilter
  })
  const material = new ShaderMaterial({
    uniforms:{
      shadowMapFloor:{value:occlusion}, mirrorImage:{value:target.texture}, strength, halo,
      groundFrame:{value:new Vector4(0,0,1,1)},
      floorBrightness:{value:1}, reflectivity:{value:1}, sizeBias:{value:0}, satin:{value:1.6}
    },
    vertexShader:`
      varying vec3 world;
      varying vec4 projected;
      void main(){
        world=(modelMatrix*vec4(position,1.)).xyz;
        projected=projectionMatrix*viewMatrix*vec4(world,1.);
        gl_Position=projected;
      }
    `,
    fragmentShader:`
      varying vec3 world;
      varying vec4 projected;
      uniform sampler2D shadowMapFloor, mirrorImage;
      uniform vec4 groundFrame;
      uniform float strength, reflectivity, floorBrightness, sizeBias, halo, satin;
      ${backdrop}
      float hash(vec2 uv){
        vec3 v=fract(vec3(uv.xyx)*vec3(.1031,.1030,.0973));
        v+=dot(v,v.yzx+33.33);
        return fract((v.x+v.y)*v.z);
      }
      void main(){
        vec2 uv=projected.xy/projected.w*vec2(-.5,.5)+.5;
        #ifdef SCALED_GROUND
          vec2 p=(world.xz-groundFrame.xy)*groundFrame.zw;
        #else
          vec2 p=world.xz;
        #endif
        vec3 view=normalize(cameraPosition-world);
        float shadow=texture2D(shadowMapFloor,p/vec2(4.,6.)+.5).r;
        float broad=exp(-dot(p*vec2(.34,.256),p*vec2(.34,.256)));
        float direct=exp(-pow(length(p*vec2(.35,.268)),4.));
        float height=dot(p,view.xz);
        float edge=length(max(abs(p)-vec2(1.05,2.22),0.));
        float grain=hash(gl_FragCoord.xy)-.5;
        // Mip-filtered rough reflection. Widen the footprint away from the tyres.
        float blur=clamp(satin+1.87*(1.-exp(-edge*1.43))+sizeBias,.25,3.55);
        vec2 warp=vec2(hash(floor(p*200.))-.5,grain)*vec2(.0011,.0021)*min(1.,edge*2.);
        vec2 d=vec2(.0029,.0051)*min(1.,.17+edge);
        vec3 refl=textureLod(mirrorImage,uv+warp,blur).rgb*.28;
        refl+=.18*textureLod(mirrorImage,uv+warp+d,blur-.7).rgb;
        refl+=.18*textureLod(mirrorImage,uv+warp-d,blur-.7).rgb;
        d.x=-d.x;
        refl+=.18*textureLod(mirrorImage,uv+warp+d,blur-.7).rgb;
        refl+=.18*textureLod(mirrorImage,uv+warp-d,blur-.7).rgb;
        float fresnel=.18+.82*pow(1.-clamp(view.y,0.,1.),3.);
        float visibility=exp(-edge*.359)*(.40+.6*smoothstep(.5,2.,height));
        float offset=(height-1.44)*1.55;
        float pool=exp(-offset*offset)*broad;
        float diffuse=.005+.030*broad+.020*direct+.039*pool;
        diffuse+=.011*exp(-dot(p,p)*.026);
        diffuse+=.024*exp(-dot(p,p)*.045)*smoothstep(.03,.4,view.y);
        float ambient=1.-.988*shadow;
        vec3 result=vec3(diffuse*floorBrightness*(1.+grain*.052))*ambient;
        result+=refl*visibility*fresnel*reflectivity*(1.-shadow*.94);
        float fog=smoothstep(4.5,11.,length(p));
        vec3 ambientFog=backdrop(projected.xy/projected.w,halo);
        gl_FragColor=vec4(mix(result,ambientFog,fog)*strength,1.);
      }
    `
  })
  const floor=new Mesh(new PlaneGeometry(120,120),material)
  floor.rotation.x=-Math.PI/2
  floor.name='Studio • satin floor'
  scene.add(floor)
  // Draw just the car and its lights into a reduced target. Mirror both
  // world Y and local X so the camera basis stays right-handed.
  const flipX=new Matrix4().makeScale(-1,1,1), flipY=new Matrix4().makeScale(1,-1,1)
  const world=new Matrix4(), last=new Matrix4(), projection=new Matrix4()
  let dirty=true, frame, scratch
  const reflected=[]
  function releaseLayer() {
    for (const mesh of reflected) mesh.layers.disable(1)
    reflected.length=0
  }
  function setVehicle(next) {
    const nextFrame=footprint(next)
    const {x,y,z,sx,sz}=nextFrame
    if (!nextFrame.baked) scratch ??= new Uint8Array(baked.length)
    const mask=nextFrame.baked ? baked : contactMask(scratch,nextFrame,next.wheels)
    releaseLayer()
    for (const mesh of next.meshes) {
      if (!mesh.layers.isEnabled(1)) {
        mesh.layers.enable(1)
        reflected.push(mesh)
      }
    }
    if(Boolean(material.defines.SCALED_GROUND)===Boolean(nextFrame.baked)) {
      if(nextFrame.baked)delete material.defines.SCALED_GROUND
      else material.defines.SCALED_GROUND=1
      material.needsUpdate=true
    }
    frame=nextFrame
    floor.position.set(x,y-.0004,z)
    floor.scale.set(Math.max(1,sx),Math.max(1,sz),1)
    flipY.elements[13]=2*y
    material.uniforms.groundFrame.value.set(x,z,1/sx,1/sz)
    occlusion.image.data=mask
    occlusion.needsUpdate=true
    dirty=true
  }
  setVehicle(car)
  function reflect() {
    camera.updateMatrixWorld()
    if (!dirty && last.equals(camera.matrixWorld) && projection.equals(camera.projectionMatrix)) return
    dirty=false
    last.copy(camera.matrixWorld)
    projection.copy(camera.projectionMatrix)
    const oldTarget=renderer.getRenderTarget(), mask=camera.layers.mask, auto=camera.matrixWorldAutoUpdate
    world.copy(camera.matrixWorld)
    try {
      camera.layers.set(1)
      camera.matrixWorldAutoUpdate=false
      camera.matrixWorld.multiplyMatrices(flipY,world).multiply(flipX)
      camera.matrixWorldInverse.copy(camera.matrixWorld).invert()
      renderer.setRenderTarget(target)
      renderer.render(scene,camera)
    } finally {
      renderer.setRenderTarget(oldTarget)
      camera.layers.mask=mask
      camera.matrixWorldAutoUpdate=auto
      camera.matrixWorld.copy(world)
      camera.matrixWorldInverse.copy(world).invert()
    }
  }
  return {
    reflect, setVehicle, get frame(){return frame}, invalidate(){dirty=true},
    setLook({ground,mirror,blur=1.6}) {
      material.uniforms.satin.value=blur
      material.uniforms.floorBrightness.value=ground
      material.uniforms.reflectivity.value=mirror
      dirty=true
    },
    resize(width,height) {
      const scale=Math.min(.5,1024/width)
      target.setSize(Math.ceil(width*scale),Math.ceil(height*scale))
      material.uniforms.sizeBias.value=Math.log2(target.height/540)
      dirty=true
    },
    dispose() {
      releaseLayer()
      floor.removeFromParent()
      floor.geometry.dispose()
      material.dispose()
      target.dispose()
      occlusion.dispose()
    }
  }
}
