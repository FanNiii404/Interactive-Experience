import {MeshStandardMaterial,Vector2} from 'three'

export function bayFinish(t) {
  const m=new MeshStandardMaterial({
    map:t.engine,normalMap:t.engineNormal,normalScale:new Vector2(.8,-.8),
    metalness:.76,roughness:.34,alphaTest:.32
  })
  m.customProgramCacheKey=()=>'bay-alloy-v1'
  m.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 enginePoint;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      enginePoint=position;
    `)
    shader.fragmentShader='varying vec3 enginePoint;\n'+shader.fragmentShader.replace('#include <metalnessmap_fragment>',`
      #include <metalnessmap_fragment>
      float copper=smoothstep(.026,.093,diffuseColor.r-diffuseColor.b);
      float alloy=smoothstep(.018,.125,diffuseColor.g);
      float ribbed=(1.-step(.121,vMapUv.y))*step(.146,vMapUv.x)*(1.-step(.322,vMapUv.x));
      float brush=enginePoint.z*7550.;
      float hairline=sin(brush)*(1.-smoothstep(.8,3.2,fwidth(brush)));
      metalnessFactor=mix(.24,.89,alloy)-.14*copper;
      roughnessFactor=mix(.61,.26+.043*hairline,alloy)+.086*ribbed;
      diffuseColor.rgb*=mix(vec3(1.19,1.21,1.23),vec3(1.11,.99,.89),copper);
    `)
  }
  return m
}
