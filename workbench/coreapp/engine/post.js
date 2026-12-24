import { DepthTexture, HalfFloatType, WebGLRenderTarget, Vector2 } from 'three'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'
import { FXAAPass } from 'three/addons/postprocessing/FXAAPass.js'

export function createPost({renderer,scene,camera}) {
  const target=new WebGLRenderTarget(1,1,{
    depthTexture:new DepthTexture(1,1), type:HalfFloatType, samples:Math.min(4,renderer.capabilities.maxSamples)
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
  // Filter the final high-contrast transparent lines in display space.
  const fxaa = new FXAAPass()
  fxaa.enabled = false
  composer.addPass(fxaa)
  const extensions=new Map()
  function register(name,pass,priority=0) {
    if(!name||extensions.has(name)||!Number.isFinite(priority)||!pass?.render||!pass?.setSize)
      throw new TypeError('Expected a unique post pass name, Pass and finite priority')
    const entry={pass,priority}
    const index=1+[...extensions.values()].filter(p=>p.priority<=priority).length
    composer.insertPass(pass,index)
    extensions.set(name,entry)
    return ()=>{
      if(extensions.get(name)!==entry)return
      composer.removePass(pass)
      extensions.delete(name)
    }
  }
  let depth=composer.readBuffer.depthTexture
  return {
    register,getDepth:()=>depth,
    resize(w,h) { composer.setSize(w,h); output.uniforms.pixel.value.set(1/w,1/h) },
    render(dt, smoothLines=false) {
      fxaa.enabled=smoothLines
      depth=composer.readBuffer.depthTexture
      composer.render(dt)
    },
    dispose() { extensions.clear(); fxaa.dispose(); output.dispose(); render.dispose(); composer.dispose() }
  }
}
