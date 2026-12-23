import {MeshPhysicalMaterial} from 'three'

// Keep the original instrument dials and switch legends. Different substrates
// share the atlas, so sort them by both surface colour and physical location.
export function switchgear(t,normalScale) {
  const m=new MeshPhysicalMaterial({
    map:t.interior,normalMap:t.interiorNormal,normalScale,alphaTest:.28,
    metalness:.62,roughness:.32,emissive:0xffffff,
    emissiveMap:t.interiorEmission,emissiveIntensity:.73
  })
  m.customProgramCacheKey=()=>'cabin-machining-v1'
  m.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 fixture;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      fixture=position;
    `)
    shader.fragmentShader='varying vec3 fixture;\n'+shader.fragmentShader.replace('#include <metalnessmap_fragment>',`
      #include <metalnessmap_fragment>
      float machined = smoothstep(.055,.245,sampledDiffuseColor.g);
      float lever=(1.-step(.087,abs(fixture.x)))*(1.-step(.558,fixture.z));
      float pedal=step(1.08,fixture.z)*(1.-step(.42,fixture.y));
      float ring=step(.55,fixture.z)*step(.62,fixture.y);
      float phase=fixture.y*11450.;
      float brushed=sin(phase)*(1.-smoothstep(.85,3.14,fwidth(phase)));
      metalnessFactor=mix(.23,.88,machined);
      roughnessFactor=mix(.46,.267+.037*brushed-.08*lever-.031*ring,machined);
      diffuseColor.rgb*=1.+(.09+.04*lever)*machined+pedal*.69;
    `)
  }
  return m
}
