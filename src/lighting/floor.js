import {
  DataTexture, HalfFloatType, LinearFilter, LinearMipmapLinearFilter, Matrix4, Mesh,
  PlaneGeometry, RedFormat, ShaderMaterial, WebGLRenderTarget
} from 'three'

import { backdrop } from './backdrop.js'

export async function createFloor({scene,camera,renderer}, car, strength, halo) {
  const file = await fetch(import.meta.env.BASE_URL + 'models/pagani/contact.bin')
  if (!file.ok) throw new Error('Missing vehicle shadow')
  const occlusion = new DataTexture(new Uint8Array(await file.arrayBuffer()),256,384,RedFormat)
  occlusion.minFilter = occlusion.magFilter = LinearFilter
  occlusion.needsUpdate = true
  const target = new WebGLRenderTarget(512,288,{
    type: HalfFloatType, generateMipmaps:true, minFilter:LinearMipmapLinearFilter
  })
  const material = new ShaderMaterial({
    uniforms:{
      shadowMapFloor:{value:occlusion}, mirrorImage:{value:target.texture}, strength, halo,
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
      uniform float strength, reflectivity, floorBrightness, sizeBias, halo, satin;
      ${backdrop}
      float hash(vec2 uv){
        vec3 v=fract(vec3(uv.xyx)*vec3(.1031,.1030,.0973));
        v+=dot(v,v.yzx+33.33);
        return fract((v.x+v.y)*v.z);
      }
      void main(){
        vec2 uv=projected.xy/projected.w*vec2(-.5,.5)+.5;
        vec2 p=world.xz;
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
  floor.position.y=-.0004
  floor.name='Studio • satin floor'
  scene.add(floor)
  // Draw just the car and its lights into a reduced target. Mirror both
  // world Y and local X so the camera basis stays right-handed.
  car.meshes.forEach(m=>m.layers.enable(1))
  const flipX=new Matrix4().makeScale(-1,1,1), flipY=new Matrix4().makeScale(1,-1,1)
  const world=new Matrix4(), last=new Matrix4(), projection=new Matrix4()
  let dirty=true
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
    reflect, invalidate(){dirty=true},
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
      floor.removeFromParent()
      floor.geometry.dispose()
      material.dispose()
      target.dispose()
      occlusion.dispose()
    }
  }
}
