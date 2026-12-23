import {Color,MeshStandardMaterial,Vector2} from 'three'

export function rollingSurface(wheel,tire) {
  const scale=tire?1.12:.66
  const m=new MeshStandardMaterial({
    ...wheel,normalScale:new Vector2(scale,-scale),metalness:tire?0:.58,
    roughness:tire?.71:.42,color:new Color().setScalar(tire?1.98:1.1)
  })
  m.customProgramCacheKey=()=>tire?'rubber-v2':'disc-v2'
  m.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 axle;\n'+shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      vec3 origin = position.z>0.0?vec3(0.830,0.33292,1.26157):vec3(0.84,0.35595,-1.53045);
      axle=vec3(abs(position.x),position.yz)-origin;
    `)
    shader.fragmentShader='varying vec3 axle;\n'+shader.fragmentShader.replace('#include <roughnessmap_fragment>',
      '#include <roughnessmap_fragment>\n'+(tire?`
        float tread = step(0.59,vMapUv.x)*(1.0-step(0.18,vMapUv.y));
        float rubber = smoothstep(0.003,0.041,sampledDiffuseColor.g);
        vec3 cell = floor(axle*1550.0);
        float grain=fract(sin(dot(cell,vec3(1.77,4.41,8.31)))*895.581)-0.5;
        float resolved=1.0-smoothstep(0.00025,0.00094,length(fwidth(axle)));
        roughnessFactor+=0.101*grain*resolved+0.082*(1.0-rubber)-0.05*tread;
        diffuseColor.rgb+=vec3(0.004,0.0043,0.0048)*(1.0+0.28*grain*resolved);
        diffuseColor.rgb*=mix(0.88,1.36,rubber);
      `:`
        float phase=length(axle.yz)*9050.0;
        float band=smoothstep(0.108,0.129,length(axle.yz))*smoothstep(.03,.14,sampledDiffuseColor.r);
        float lathe=sin(phase)*(1.0-smoothstep(1.0,4.0,fwidth(phase)));
        roughnessFactor+=mix(.09,-.027+.04*lathe,band);
        diffuseColor.rgb*=mix(0.84,1.06+0.05*lathe,band);
      `))
  }
  return m
}
