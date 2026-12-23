// The upholstery islands collapse into tiny swatches on the atlas. Sample
// grain in object metres so that its size is stable on the bolsters and rim.
export function upholstery(material) {
  material.customProgramCacheKey=()=>'nappa-v1'
  material.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 hidePoint;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      hidePoint = position;
    `)
    shader.fragmentShader=`
      varying vec3 hidePoint;
      float grain3(vec3 q){
        q=fract(q*.1031);
        q+=dot(q,q.yxz+33.33);
        return fract((q.x+q.y)*q.z)-.5;
      }
    `+shader.fragmentShader.replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      float texel=length(fwidth(hidePoint));
      float closeUp=1.-smoothstep(.00042,.0017,texel);
      vec3 cell=floor(hidePoint*vec3(1680.,1420.,1530.));
      float pore=grain3(cell)*closeUp;
      float roll=sin(382.*hidePoint.y+5.*sin(hidePoint.x*98.)+hidePoint.z*57.);
      float tension=roll*(1.-smoothstep(.001,.006,texel));
      diffuseColor.rgb=diffuseColor.rgb*1.5+vec3(.010,.008,.007);
      diffuseColor.rgb*=1.+.31*pore+.017*tension;
      // A saddle stitch along the inner radius of the two leather grips.
      vec2 spoke=hidePoint.xy-vec2(.323,.68);
      float arm=1.-smoothstep(.031,.049,abs(hidePoint.z-.451-.24*spoke.y));
      float thread=1.-smoothstep(.00032,.00066+texel*.28,abs(length(spoke)-.152));
      float stepAlong=fract(atan(spoke.y,abs(spoke.x))*29.);
      float loop=thread*smoothstep(.12,.22,stepAlong)*(1.-smoothstep(.78,.9,stepAlong));
      diffuseColor.rgb+=vec3(.136,.114,.096)*loop*arm*(1.-smoothstep(.0008,.002,texel));
      roughnessFactor+=.134*pore+.016*tension;
    `).replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      vec3 slopes=vec3(pore,grain3(cell+1.)*closeUp,grain3(cell+2.)*closeUp);
      normal=normalize(normal + mat3(viewMatrix)*(slopes*.135+vec3(0.,.009*tension,0.)));
    `)
  }
  return material
}
