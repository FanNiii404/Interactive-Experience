// Screen-space lighting is calculated from the live depth buffer. All distances
// for the plinth and the scan front follow the selected model's local bounds.
import {DataTexture, RedFormat, LinearFilter, Vector3, Matrix4} from 'three'
import {ShaderPass} from 'three/addons/postprocessing/ShaderPass.js'

// Sample the actual roof line along +Z, including cars without named parts.
function roofProfile(api,foot,span) {
  const roof=new Float32Array(192), point=new Vector3()
  api.getVehicle().updateMatrixWorld(true)
  for(const mesh of api.getVehicleMeshes()){
    const a=mesh.geometry.getAttribute('position')
    if(!a||!mesh.visible)continue
    const step=Math.max(1,Math.ceil(a.count/58000))
    for(let i=0;i<a.count;i+=step){
      point.fromBufferAttribute(a,i).applyMatrix4(mesh.matrixWorld)
      const j=Math.max(0,Math.min(191,Math.floor((.5-(point.z-foot.z)/span.z)*192)))
      roof[j]=Math.max(roof[j],(point.y-foot.y)/span.y)
    }
  }
  let prior=-1
  for(let j=0;j<192;j++){
    if(!roof[j])continue
    for(let k=prior+1;k<j;k++)roof[k]=prior<0?roof[j]:roof[prior]+(roof[j]-roof[prior])*(k-prior)/(j-prior)
    prior=j
  }
  for(let i=prior+1;i<192;i++)roof[i]=prior<0?.75:roof[prior]
  // Fill narrow sunroof / mirror notches without flattening the windscreen.
  const hull=roof.slice()
  for(let j=3;j<189;j++){
    const left=Math.max(...hull.subarray(j-3,j))
    const right=Math.max(...hull.subarray(j+1,j+4))
    roof[j]=Math.max(hull[j],Math.min(left,right))
  }
  for(let p=0;p<9;p++){
    const prev=roof.slice()
    for(let j=0;j<192;j++)roof[j]=.26*prev[j]+.185*(prev[Math.max(0,j-2)]+prev[Math.min(191,j+2)]+prev[Math.max(0,j-1)]+prev[Math.min(191,j+1)])
  }
  const tex=new DataTexture(Uint8Array.from(roof,v=>Math.round(255*Math.min(1,v))),192,1,RedFormat)
  tex.minFilter=tex.magFilter=LinearFilter;tex.needsUpdate=true
  return tex
}

const vert=`
 varying vec2 vUv;
 void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}
`
const frag=`
 varying vec2 vUv;
 uniform sampler2D tDiffuse,depthMap,profile;
 uniform vec3 eye,foot,span;
 uniform mat4 worldFromClip;
 uniform vec2 pixel;
 uniform float t;
 const vec3 red=vec3(1.,.0025,.009);
 const vec3 cool=vec3(.89,.948,1.);
 float sat(float a){return clamp(a,0.,1.);}

 float gauss(float a){return exp(-a*a);}
 float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
 vec3 unproject(vec2 uv,float d){
  vec4 w=worldFromClip*vec4(uv*2.-1.,d*2.-1.,1.);
  return w.xyz/w.w;
 }
 float line(float d,float w,float px){return 1.-smoothstep(max(0.,w-px),w+px,abs(d));}
 float roof(float u){
  float r=texture2D(profile,vec2(u,.5)).r;
  return r*smoothstep(-.28,.061,u)*(1.-smoothstep(.96,1.3,u));
 }
 // Radiating fibres travel in families, rising to meet the glasshouse.
 vec3 stream(vec2 uv,float amp,float sweep,float wide) {
  float z=uv.x, y=uv.y;
  float contour=roof(z);
  float bow=.047*sin(5.*z-t*2.1)+.168*(contour-.43);
  float height=1.+.33*contour;
  float k=(y-.32-bow)/height;
  vec3 c=vec3(0.);
  for(int i=0;i<4;i++){
   float j=float(i);
   float bend=.019*sin(z*(9.+j*1.6)-t*(4.+.62*j)+j*17.);
   float band=(k+bend+.025*j)*(9.+j*2.4);
   float id=floor(band);
   float r=hash(vec2(id,j+1.)), a=hash(vec2(id+21.754,j+6.));
   float v=abs(fract(band)-(.17+.64*r));
   float width=.014+.034*pow(a,3.);
   float blur=clamp(fwidth(band),.001,.17);
   float start=(t-3.32)*(.77+r*.54)-.42*a-j*.057;
   float end=start-z;
   float p=fract((z-t*(.78+.36*r))*.77+r*48.);
   float group=smoothstep(-.15,.07,end)*smoothstep(-.47,-.235,k)*(1.-smoothstep(.25,.48,k));
   float hot=gauss((p-.81)*13.);
   float core=line(v,width,blur);
   float glow=exp(-14.*v)*.29+exp(-5.*v)*.065;
   float level=group*(.11+.45*a+.35*hot+1.95*gauss(17.*end))*(.15+.85*p);
   c+=mix(red,vec3(1.,.65,.57),step(.965,r)*.83+.14*hot)*level*(core+glow);
  }
  float arch=y-contour-.009;
  c+=red*(.46*exp(-abs(arch)*49.)+.85*gauss(arch*209.))*smoothstep(.01,.17,contour)*smoothstep(.0,.3,t-3.61-z);
  return c*amp*(1.-.89*sweep)*wide;
 }
 void main(){
  vec2 uv=vUv;
  vec2 q=uv-.5;
  float aspect=pixel.y/pixel.x;
  vec3 raw=texture2D(tDiffuse,uv).rgb;
  float d=texture2D(depthMap,uv).x;
  vec3 world=unproject(uv,d);
  vec3 dir=normalize(unproject(uv,.5)-eye);
  vec3 rel=(world-foot)/span;
  vec3 org=(eye-foot)/span, slope=dir/span;
  float inBox=step(.002,rel.y)*step(rel.y,1.065)*step(abs(rel.x),.512)*step(abs(rel.z),.511)*step(d,.99999);
  float live=smoothstep(3.16,3.87,t);
  float build=smoothstep(3.64,4.79,t);
  float sweep=mix(-.28,1.29,smoothstep(4.54,6.44,t));
  float outStage=smoothstep(6.32,7.5,t);

  float arrival=gauss((t-3.46)*8.);
  float lens=smoothstep(7.03,7.65,t)*(1.-smoothstep(8.17,9.45,t));
  float grain=hash(gl_FragCoord.xy)-.5;
  vec3 color=raw;
  // Intersect the camera ray with the stage, back wall and ceiling.
  if(t<7.55){
   vec3 ground=org-slope*(org.y/min(-.00001,slope.y));
   float dist=max(abs(ground.x)/.835,abs(ground.z)/.612);
   float fw=max(.0003,min(.05,fwidth(dist)));
   float inside=(1.-smoothstep(1.-fw,1.+fw,dist))*step(slope.y,0.);
   float rim=line(dist-1.,.004,fw);
   float reach=smoothstep(.0,.4,t-3.03-.45*abs(ground.z));
   float front=.5-rel.z;
   float delta=sweep-front-.022*sin(rel.y*14.+.5)-.073*(rel.y-.32);
   float resolved=smoothstep(-.018,.086,delta);
   float fill=smoothstep(-.23,.09,(t-3.75)*.94-front);
   float burning=gauss(delta*18.);
   float source=smoothstep(3.23,3.8,t);
   float screen=gauss(q.x*1.46)*gauss((q.y+.102)*2.77);
   vec3 wall=org+slope*((-1.26-org.x)/min(-.00001,slope.x));
   float height=wall.y;
   float y=height-.12;
   float glow=exp(-abs(y)*.66);
   float vign=1.-.66*dot(q,q);
   vec3 bg=vec3(.003,.0035,.005)+cool*(.019*screen+.024*source*glow+build*(.013+.238*glow+.103*screen)*vign);
   bg+=vec3(1.,.86,.85)*.095*build*exp(-abs(height)*11.);
   float trim=abs(abs(wall.z)-.71);
   float fillet=exp(-abs(height-.58)*2.54);
   bg+=cool*fillet*(.036*exp(-abs(trim)*23.)+.12*line(trim-.071,.001,.00092));
   bg+=cool*build*gauss((abs(wall.z)-.69)*11.)*gauss(height-.39)*.068;
   bg+=red*.029*glow*build*(1.-smoothstep(5.3,6.44,t));
   bg-=vec3(.013)*build*line(height-1.44,.005,.004);
   bg*=1.-.11*build*step(1.44,height);
   bg+=cool*(.013*exp(-trim*19.)+.047*line(trim,.0011,.00085))*build;
   bg*=1.-.085*step(.71,abs(wall.z))*build;
   float pl=max(1.82,org.y+.24);
   vec3 ceiling=org+slope*((pl-org.y)/max(slope.y,.00001));
   float cy=max(abs(ceiling.x)/.65,abs(ceiling.z)/.537);
   float box=1.-smoothstep(.992,1.003,cy);
   float joint=abs(fract(ceiling.z*5.2+.5)-.5);
   bg+=cool*(.29+1.35*build)*box*(1.-.88*line(joint,.008,.004))*(1.-outStage);
   bg+=cool*box*(1.-step(.58,cy))*.18;
   bg+=cool*gauss((cy-1.062)*187.)*.96;
   bg+=cool*.064*exp(-max(cy-.97,0.)*5.);
   // Satin contact shadows, white lightbox and the plinth's illuminated lips.
   float revealGround=smoothstep(-.34,.08,sweep-(.5-ground.z));
   float shadow=exp(-pow(length(ground.xz*vec2(1.58,1.96)),3.3)*2.);
   vec3 platter=mix(vec3(.114),vec3(.379,.41,.47),build)*(1.-shadow*.97*revealGround);
   platter+=cool*vec3(.038*build)*exp(-abs(dist-.993)*84.);
   platter+=raw*(.33+.88*build)*revealGround;
   platter*=1.-.19*build*pow(sat(dist),3.);
   platter+=cool*.083*gauss((dist-.958)*273.);
   platter+=red*gauss((dist-.986)*398.)*.38;
   platter+=red*.27*exp(-abs(ground.z-.5+sweep)*14.)*gauss((ground.x-.32)*1.8);
   float edge=ground.x-.835;
   float lip=step(0.,edge)*step(edge,.206)*step(abs(ground.z),.62);
   float dark=smoothstep(.81,1.04,ground.x)*step(slope.y,0.);
   bg=mix(bg,vec3(.006,.006,.009)+raw*.107*revealGround,dark);
   bg=mix(bg,vec3(.009,.011,.012)+cool*.042*gauss(edge*21.),lip);
   bg=mix(bg,platter,inside);
   bg+=rim*mix(cool,red,.41*gauss(delta*15.))*(.52+.62*build)*reach;
   bg+=cool*gauss((dist-1.)*47.)*.081*reach;
   bg+=red*(.07*exp(-abs(edge)*3.)+.45*line(edge-.138,.0046,fw))*(1.-inside)*step(abs(ground.z),.611)*step(0.,edge)*source;
   // A travelling line study is reconstructed from the real body, wheels and glass.
   vec2 s=pixel*1.4;
   float depthX=texture2D(depthMap,uv+vec2(s.x,0.)).x;
   float depthY=texture2D(depthMap,uv+vec2(0.,s.y)).x;
   float ridge=sat(length(vec2(depthX-d,depthY-d))*42000.);
   float lum=dot(raw,vec3(.273,.62,.107));
   float detail=sat((abs(dFdx(lum))+abs(dFdy(lum)))*5.);
   float contour=abs(fract((rel.x+.034*rel.z)*36.)-.5);
   float foil=line(contour,.017,min(.16,fwidth(rel.x)*23.))*.11*sat(.002/max(.0001,fwidth(rel.x)));
   float wire=fill*(.78*ridge+.67*detail+foil);
   vec3 ghost=mix(bg,cool*(.15+.26*lum),.32*fill)+vec3(1.,.94,.91)*wire*1.8;
   ghost+=red*.17*fill*ridge;
   vec3 lacquer=raw*(1.27+burning*.6)+red*(.31*exp(-abs(delta)*8.)+.04*max(.0,rel.y));
   vec3 model=mix(ghost,lacquer,resolved)+burning*(red*.79+vec3(1.,.88,.8)*wire);
   vec3 slice=org+slope*((.325-org.x)/min(-.00001,slope.x));
   // Transparent panes intentionally do not write depth. Catch their real
   // specular highlights over the stage in the upper part of the cabin.
   float r=roof(.5-slice.z);
   float glass=smoothstep(.51,.73,slice.y)*smoothstep(.02,.10,r-slice.y)
               *smoothstep(.56,.74,r)*smoothstep(.12,.34,sweep+slice.z-.34)
               *smoothstep(.001,.037,abs(lum-.015));
   vec3 stage=mix(mix(bg,raw+.06*bg,.82*glass),model,inBox);
   vec2 field=vec2(.5-slice.z,slice.y);
   float amplitude=smoothstep(3.39,3.94,t)*(1.-smoothstep(5.69,6.68,t));
   float wide=1.-smoothstep(.57,.91,abs(slice.z));
   vec3 beams=stream(field,amplitude*2.35,smoothstep(-.12,.06,sweep-field.x),wide);
   float drop=1.-exp(-max(beams.r-beams.g,0.)*2.);
   stage=stage*(1.-drop*vec3(.24,.95,.93))+beams;
   stage+=red*amplitude*gauss((field.y-.28)*2.2)*gauss((field.x-.035)*8.)*.21;
   stage+=red*gauss(4.*(field.y-.4))*amplitude*.042;
   stage+=red*gauss(50.*q.y)*arrival*.72+vec3(1.,.38,.29)*gauss(250.*q.y)*arrival;
   stage*=live*(.99+grain*.026);
   color=mix(stage,raw,outStage);
  }
  float push=gauss((t-7.02)*4.45);
  if(push>.001){
    vec3 m=vec3(0.);
    for(int i=0;i<7;i++)m+=texture2D(tDiffuse,uv-q*(float(i)/6.-.5)*.117*push).rgb;
    color=mix(color,m/7.,.68*push);
  }
  float bright=gauss((t-7.03)*5.7);
  // Raking crimson reflections race off the wing into the rim close-up.
  if(t>6.38 && t<8.52){
   vec2 p=vec2(q.x*aspect,q.y);
   float bend=(p.y-.18*p.x+.44*p.x*p.x+.091*sin(p.x*4.+t*2.9))+.26*(t-7.14);
   float ribbon=smoothstep(6.52,6.98,t)*(1.-smoothstep(7.17,7.72,t));
   float bundles=0.;
   for(int i=0;i<3;i++){
    float f=float(i);
    float a=bend*(34.+f*8.)+f*26.71+f*.79*sin(p.x*3.1+t*1.3)+1.7*t;
    float r=hash(vec2(floor(a),f));
    float h=abs(fract(a)-.5);
    float motion=fract(p.x*.78+r*10.-t*(.82+.83*r));
    bundles+=line(h,.023+.059*r,min(.23,fwidth(a)))*(.29+motion)*(.3+r)*(.32+1.03*gauss((motion-.75)*11.));
   }
   float st=gauss(bend*3.18);
   float tint=st*ribbon;
   color*=1.-tint*vec3(.56,.968,.961);
   color+=red*tint*(1.12*bundles+.12);
   color+=vec3(1.,.87,.77)*ribbon*gauss(bend*122.)*1.36;
   color+=vec3(1.,.32,.29)*bright*.056;
   color+=red*ribbon*gauss((bend-.145)*188.)*.52;
   color+=vec3(1.,.96,.94)*ribbon*gauss((bend-.153)*225.)*1.3;
  }
  color*=1.-.34*lens;
  color+=red*.06*lens*gauss((q.x+.27)*5.2);
  float film=1.-smoothstep(8.26,10.19,t);
  color*=1.-film*.54*dot(q,q);
  color+=vec3(grain*.004*film);
  float border=min(.095,.135*aspect)*film;
  color*=smoothstep(border,border+pixel.y*1.2,min(uv.y,1.-uv.y));
  gl_FragColor=vec4(max(vec3(0.),color),1.);
 }
`

export function createReveal(api,post,camera){
 const bounds=api.getVehicleBounds()
 const span=bounds.getSize(new Vector3()),foot=bounds.getCenter(new Vector3())
 foot.y=bounds.min.y
 for(const key of ['x','y','z'])span[key]=Math.max(.001,span[key])
 const shader=new ShaderPass({
  uniforms:{tDiffuse:{value:null},depthMap:{value:null},profile:{value:null},
   foot:{value:foot},span:{value:span},eye:{value:camera.position},
   pixel:{value:[1/1280,1/720]},worldFromClip:{value:new Matrix4()},t:{value:0}},
  vertexShader:vert,fragmentShader:frag
 })
 const u=shader.uniforms
 u.profile.value=roofProfile(api,foot,span)
 shader.setSize=(w,h)=>u.pixel.value=[1/w,1/h]
 const render=shader.render.bind(shader)
 shader.render=(r,w,b,...args)=>{
   u.depthMap.value=b.depthTexture
   u.worldFromClip.value.multiplyMatrices(camera.matrixWorld,camera.projectionMatrixInverse)
   u.eye.value.copy(camera.position)
   render(r,w,b,...args)
 }
 const detach=post.register('InEx launch',shader)
 return {
  update(time){u.t.value=time;shader.enabled=time>2.21&&time<10.22},
  dispose(){detach();u.profile.value.dispose();shader.dispose()}
 }
}
