// The display remains on the same car turntable. Long light sources move along
// the longitudinal axis in metres, with a physically shared vanishing point.
import {AdditiveBlending,BufferGeometry,DoubleSide,Float32BufferAttribute,Mesh,ShaderMaterial} from 'three'

export function createStreaks(scene) {
 let seed=41327
 const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
 const points=[],lines=[],tones=[],indices=[]
 const palette=[[.79,.86,1],[.66,.81,1],[1,.92,.86],[.30,.62,1],[.91,.92,1],[.67,.50,1],[.97,.77,.55]]
 // Distinct lengths and optical widths prevent the repeating comb pattern seen
 // when an entire wall uses one scrolling texture.
 function strip(x,y,ceiling,thin=false){
   const tone=palette[Math.floor(random()*palette.length)],length=23+random()*71
   const seed=120*random(),w=(.009+.041*random()**2)*(thin?.46:1)
   const exposure=(.13+1.03*random()**2)*(thin?.44:1)
   for(const mirror of [0,1]){
     const i=points.length/3
     for(const z of [-168,168])for(const side of [-1,1]){
       const width=w*side*11*(mirror?2.7:1)
       points.push(x+(ceiling?width:0),(y+(ceiling?0:width))*(mirror?-1:1),z)
       lines.push(side*11,seed,length,mirror)
       tones.push(...tone.map(c=>c*exposure))
     }
     indices.push(i,i+1,i+2,i+1,i+3,i+2)
   }
 }
 for(const sign of [-1,1]){
  for(let i=0;i<31;i++){
   const h=.18+(i+random())*.226, side=sign*(7.2+5.3*random())
   strip(side,h,false)
   if(random()<.45)strip(side,h+.068,false,true)
  }
  for(let i=0;i<18;i++)strip(sign*(.28+(i+random())*.59),5.8+random()*3.2,true,i%3===0)
 }
 const geo=new BufferGeometry()
 for(const [n,a,k] of [['position',points,3],['lineData',lines,4],['tone',tones,3]])geo.setAttribute(n,new Float32BufferAttribute(a,k))
 geo.setIndex(indices)
 const uniforms={travel:{value:0},amount:{value:0}}
 const mat=new ShaderMaterial({uniforms,transparent:true,blending:AdditiveBlending,depthWrite:false,side:DoubleSide,forceSinglePass:true,
 vertexShader:`
 attribute vec4 lineData;
 attribute vec3 tone;
 varying vec3 lightTone;
 varying vec4 d;
 varying vec3 source;
 void main(){
   vec3 p=position;
   // Portrait views move the camera farther away to fit the whole car.
   // Keep the camera inside the volume so a near wall never covers the body.
   float extent=max(1.,1.65*projectionMatrix[0][0]/projectionMatrix[1][1]);
   p.xy*=extent;
   source=p;lightTone=tone;d=lineData;
   // Intersect the mirrored light ray with the floor so the car casts an
   // accurate silhouette and the light remains behind all opaque surfaces.
   if(d.w>.5){
    float hit=clamp((cameraPosition.y-.004)/max(.001,cameraPosition.y-p.y),0.,1.);
    p=mix(cameraPosition,p,hit);
   }
   gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
 }`,
 fragmentShader:`
 uniform float travel,amount;
 varying vec3 lightTone;
 varying vec4 d;
 varying vec3 source;
 void main(){
   float offset=source.z+travel*(.69+.29*fract(d.y))+d.y;
   float v=fract(offset/d.z);
   float mask=smoothstep(0.,.071,v)*(1.-smoothstep(.19,.82,v));
   float hot=exp(-pow(abs((v-.10)*13.),2.));
   float x=abs(d.x), width=clamp(fwidth(d.x)*.50,.17,7.);
   float core=exp(-pow(x/(.62+width),2.))*.65/(.65+width);
   float filaments=core+.091*exp(-x*.76)+.023*exp(-.079*x*x);
   float falloff=(1.-smoothstep(21.,115.,abs(source.z)));
   float crossing=1.-smoothstep(3.,7.,length(cameraPosition-source));
   float opacity=amount*(1.-crossing)*falloff*(.063+mask*.64+hot*.56);
   if(d.w>.5){
    opacity*=.085;
    filaments=.29*exp(-x*.42)+.44*core;
   }
   gl_FragColor=vec4(lightTone*filaments*opacity,1.);
 }`})
 const mesh=new Mesh(geo,mat)
 mesh.frustumCulled=false;mesh.renderOrder=2;mesh.visible=false;mesh.name='Atelier • moving strip lights'
 scene.add(mesh)
 const key=scene.getObjectByName('Studio • key')
 const keyWhite=key.color.clone()
 const fixture=scene.getObjectByName('Studio • overhead silk')
 const tonesAtRest=new Map()
 fixture.traverse(node=>{
  if(node.isMesh&&!tonesAtRest.has(node.material))tonesAtRest.set(node.material,node.material.color.clone())
 })
 let f=0
 return {
  update(dt,on,speed){
   if(!on&&!f)return
   f=Math.min(1,Math.max(0,f+dt*(on?1.42:-1.88)))
   const k=f*f*(3-2*f)
   mesh.visible=f>0
   uniforms.amount.value=k
   uniforms.travel.value+=dt*(on?speed:44*k)
   // Turn the overhead panel down before its silhouette disappears. Its two
   // luminous materials are reset by the studio as the environment changes.
   const visibility=1-Math.min(1,f*1.97)
   for(const [material,color] of tonesAtRest){
     if(color.r<.99)material.color.copy(color)
     material.color.multiplyScalar(visibility*visibility)
   }
   if(visibility===0)fixture.visible=false
   const s=Math.sin(uniforms.travel.value*.184)
   key.color.copy(keyWhite).multiplyScalar(1+k*(.49+.31*s))
   key.color.r*=1-.24*k
   key.color.g*=1-.09*k
   key.rotation.z=k*.15*s
   scene.environmentRotation.y=k*(.22*s+.11*Math.cos(uniforms.travel.value*.076))
  }
 }
}
