import { HalfFloatType, WebGLRenderTarget, Vector2 } from 'three'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'

export function createPost({renderer,scene,camera}) {
  const target=new WebGLRenderTarget(1,1,{
    type:HalfFloatType, samples:Math.min(4,renderer.capabilities.maxSamples)
  })
  const composer=new EffectComposer(renderer,target)
  const render=new RenderPass(scene,camera), output=new OutputPass()
  // Fuse a short, highlight-only kernel with display mapping. No global veil.
  output.uniforms.pixel={value:new Vector2()}
  output.material.fragmentShader=output.material.fragmentShader
    .replace('varying vec2 vUv;',`
      varying vec2 vUv;
      uniform vec2 pixel;
      vec3 bright(vec2 offset){
        vec3 c=texture2D(tDiffuse, vUv+offset*pixel).rgb;
        float peak=max(c.r,max(c.g,c.b));
        return min(c,vec3(3.))*smoothstep(1.45,3.2,peak);
      }`)
    .replace('// tone mapping',`
      vec3 halo=bright(vec2(1.5,0.))+bright(vec2(-1.5,0.))
               +bright(vec2(0.,1.5))+bright(vec2(0.,-1.5));
      halo+=.44*(bright(vec2(-3.,-3.))+bright(vec2(3.,-3.))
               +bright(vec2(-3.,3.))+bright(vec2(3.,3.)));
      gl_FragColor.rgb+=halo*.007;`)
  composer.addPass(render)
  composer.addPass(output)
  return {
    resize(w,h) { composer.setSize(w,h); output.uniforms.pixel.value.set(1/w,1/h) },
    render(dt) { composer.render(dt) },
    dispose() { output.dispose(); render.dispose(); composer.dispose() }
  }
}
