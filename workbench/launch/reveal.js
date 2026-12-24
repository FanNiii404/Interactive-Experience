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
 uniform vec4 hub;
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
  float bow=smoothstep(-.1,.32,z)*(.027*sin(5.*z-t*2.1)+.224*(contour-.43));
  float height=1.+.33*contour;
  float k=(y-.35-bow)/height;
  vec3 c=vec3(0.);
  for(int i=0;i<4;i++){
   float j=float(i);
   float bend=.019*sin(z*(9.+j*1.6)-t*(4.+.62*j)+j*17.);
   float band=(k+bend+.025*j)*(15.+j*3.1);
   float id=floor(band);
   float r=hash(vec2(id,j+1.)), a=hash(vec2(id+21.754,j+6.));
   float v=abs(fract(band)-(.17+.64*r));
   float width=.018+.047*pow(a,3.);
   float blur=clamp(fwidth(band),.001,.17);
   float start=(t-3.55)*(.78+r*.43)-.366*a-j*.036;
   float end=start-z;
   float p=fract((z-t*(.78+.36*r))*.77+r*48.);
   float group=smoothstep(-.15,.07,end)*smoothstep(-.47,-.235,k)*(1.-smoothstep(.25,.48,k));
   float hot=gauss((p-.81)*13.);
   float core=line(v,width,blur);
   float glow=exp(-14.*v)*.33+exp(-5.*v)*.095;
   float level=group*(.11+.45*a+.35*hot+1.95*gauss(17.*end))*(.15+.85*p);
   c+=mix(red,vec3(1.,.65,.57),step(.965,r)*.83+.14*hot)*level*(core+glow);
  }
  float arch=y-contour-.009;
  c+=red*(.46*exp(-abs(arch)*49.)+.85*gauss(arch*209.))*smoothstep(.01,.17,contour)*smoothstep(.0,.3,t-3.61-z);
  return c*amp*(1.-.815*sweep)*wide*(1.-smoothstep(.035,.861,z)*.874);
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
  float inBox=smoothstep(.006,.018,rel.y)*step(rel.y,1.065)*step(abs(rel.x),.512)*step(abs(rel.z),.511)*step(d,.99999);
  float live=smoothstep(3.1,3.42,t);
  float build=smoothstep(3.41,4.36,t);
  float sweep=mix(-.28,1.29,smoothstep(4.68,6.37,t));
  float outStage=smoothstep(6.53,6.96,t);

  float lens=smoothstep(7.05,7.48,t)*(1.-smoothstep(7.95,8.86,t));
  float grain=hash(gl_FragCoord.xy)-.5;
  vec3 color=raw;
  // Intersect the camera ray with the stage and back wall.
  if(t<6.97){
   vec3 ground=org-slope*(org.y/min(-.00001,slope.y));
   float dist=max(abs(ground.x)/.835,abs(ground.z)/.612);
   float fw=max(.0003,min(.05,fwidth(dist)));
   float inside=(1.-smoothstep(1.-fw,1.+fw,dist))*step(slope.y,0.);
   float rim=line(dist-1.,.004,fw);
   float reach=smoothstep(.0,.35,t-3.04-.26*abs(ground.z));
   float front=.5-rel.z;
   float delta=sweep-front-.022*sin(rel.y*14.+.5)-.073*(rel.y-.32);
   float resolved=smoothstep(-.018,.086,delta);
   float fill=smoothstep(-.23,.09,(t-4.06)*1.01-front);
   float burning=gauss(delta*18.);
   float source=smoothstep(3.23,3.8,t);
   float screen=gauss(q.x*1.46)*gauss((q.y+.102)*2.77);
   vec3 wall=org+slope*((-1.26-org.x)/min(-.00001,slope.x));
   float height=wall.y;
   float y=height-.12;
   float glow=exp(-abs(y)*.66);
   float vign=1.-.66*dot(q,q);
   vec3 bg=vec3(.003,.0035,.005)+cool*(.004*screen+.012*source*glow+build*(.019+.34*glow+.091*screen)*vign);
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
   // A perspective lattice expands from the vanishing point behind the car.
   // The moving frames use the same vanishing point as the overhead softbox.
   float advance=smoothstep(3.53,4.96,t);
   vec2 bay=vec2(q.x,q.y-.045);
   float spread=max(abs(bay.x),abs(bay.y)*1.96);
   float corner=abs(bay.y)-abs(bay.x)*.51;
   float frameGlow=.0;
   for(int i=0;i<4;i++){
     float edge=.009+.36*advance*(1.+.091*float(i));
     frameGlow+=line(spread-edge,.00082,.0011)*(.22-.039*float(i));
   }
   float tracer=1.-smoothstep(.1,.38,spread);
   float ignition=gauss((t-3.64)*23.);
   bg+=cool*(.023+.105*ignition)*line(bay.y,.00091,.0013)*tracer;
   bg+=cool*ignition*.89*gauss(72.*spread);
   bg+=cool*(frameGlow+.125*gauss(330.*corner)*tracer+.024*gauss(44.*corner)*tracer)
       *smoothstep(3.54,3.71,t)*(1.-.57*smoothstep(4.3,5.43,t));
   // The luminous panels unfold in perspective across the upper stage.
   float unfold=smoothstep(3.58,4.4,t);
   float roofY=.263-.025*smoothstep(4.68,6.4,t);
   float halfPanel=.312*unfold*(1.+.114*smoothstep(4.12,6.5,t));
   float u=abs(q.x)/max(.008,halfPanel+(q.y-roofY)*.716*unfold);
   float area=smoothstep(roofY-.002,roofY,q.y)*(1.-smoothstep(.998,1.003,u));
   float join=abs(fract((1.+u)*2.5)-.5);
   float panel=mix(.54,.84,unfold)*(1.-line(join,.004,.007)*.46);
   panel*=.93+.07*cos(floor(u*2.5+.5)*3.14);
   bg=mix(bg,vec3(.97,.976,1.)*panel,area*smoothstep(.0,.13,unfold));
   bg+=cool*unfold*gauss((q.y-roofY)*28.)*(1.-smoothstep(.8,1.17,u))*.045;
   // Satin contact shadows, white lightbox and the plinth's illuminated lips.
   float revealGround=smoothstep(-.34,.08,sweep-(.5-ground.z));
   float shadow=exp(-pow(length(ground.xz*vec2(1.58,1.96)),3.3)*2.);
   vec3 platter=mix(vec3(.083),vec3(.379,.41,.47),build)*(1.-shadow*.97*revealGround);
   platter+=cool*vec3(.038*build)*exp(-abs(dist-.993)*84.);
   platter+=raw*(.33+.88*build)*revealGround;
   platter*=1.-.19*build*pow(sat(dist),3.);
   platter+=cool*.083*gauss((dist-.958)*273.);
   platter+=red*gauss((dist-.986)*398.)*.38;
   platter+=red*.27*exp(-abs(ground.z-.5+sweep)*14.)*gauss((ground.x-.32)*1.8);
   float edge=ground.x-.835;
   float lip=step(0.,edge)*step(edge,.206)*step(abs(ground.z),.62);
   float dark=smoothstep(.81,1.04,ground.x)*step(slope.y,0.);
   vec3 apron=org+slope*((.835-org.x)/min(-.00001,slope.x));
   float skirt=step(apron.y,0.)*step(-.136,apron.y)*step(abs(apron.z),.613);
   bg=mix(bg,vec3(.006,.006,.009)+raw*.107*revealGround,dark);
   bg=mix(bg,vec3(.009,.011,.012)+cool*.042*gauss(edge*21.),lip);
   bg=mix(bg,platter,inside);
   bg+=rim*mix(cool,red,.41*gauss(delta*15.))*(.52+.62*build)*reach;
   bg+=cool*gauss((dist-1.)*47.)*.081*reach;
   bg+=cool*(.009*exp(-abs(edge)*3.)+.057*line(edge-.138,.0056,fw))*(1.-inside)*step(abs(ground.z),.611)*step(0.,edge)*source;
   float upright=line(abs(apron.z)-.61,.002,.0013)*.38;
   float strip=.092*line(apron.y+.13,.003,.003)+upright;
   bg=mix(bg,vec3(.006,.006,.009)+cool*(strip+.031*exp(min(0.,apron.y)*33.)),skirt);
   // A travelling line study is reconstructed from the real body, wheels and glass.
   vec2 s=pixel*1.4;
   float depthX=texture2D(depthMap,uv+vec2(s.x,0.)).x;
   float depthY=texture2D(depthMap,uv+vec2(0.,s.y)).x;
   float ridge=sat(length(vec2(depthX-d,depthY-d))*42000.);
   float lum=dot(raw,vec3(.273,.62,.107));
   float detail=sat((abs(dFdx(lum))+abs(dFdy(lum)))*5.);
   float contour=abs(fract((rel.x+.034*rel.z)*36.)-.5);
   float foil=line(contour,.017,clamp(fwidth(rel.x)*23.,.00001,.16))*.11*sat(.002/max(.0001,fwidth(rel.x)));
   float wire=fill*(.88*ridge+.57*detail+foil);
   vec3 ghost=mix(bg,cool*(.15+.26*lum),.32*fill)+vec3(1.,.94,.91)*wire*1.8;
   ghost+=red*.17*fill*ridge;
   vec3 lacquer=raw*(1.27+burning*.6)+red*(.31*exp(-abs(delta)*8.)+.013*max(.0,rel.y));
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
   float amplitude=smoothstep(3.45,3.93,t)*(1.-smoothstep(6.16,6.68,t));
   float wide=1.-smoothstep(.565,.713,abs(slice.z));
   vec3 beams=stream(field,amplitude*2.31,smoothstep(-.12,.06,sweep-field.x),wide);
   beams+=red*amplitude*.14*gauss((field.x+.042)*6.5)*gauss((field.y-.31)*3.65);
   float drop=1.-exp(-max(beams.r-beams.g,0.)*2.6);
   stage=stage*(1.-drop*vec3(.24,.95,.93))+beams;
   stage+=red*amplitude*gauss((field.y-.28)*2.2)*gauss((field.x-.035)*8.)*.14;
   stage+=red*gauss(4.*(field.y-.4))*amplitude*.042;

   stage*=live*(.99+grain*.026);
   color=mix(stage,raw,outStage);
  }
  // Isolate the actual hub in the moving lens. A model without named
  // axles retains the full surface and gets a softer edge falloff.
  vec2 p=q*vec2(aspect,1.);
  if(lens>.001){
   float sampled=length(world.yz-hub.yz)/max(.001,hub.w);
   float wheel=hub.w>0. ? 1.-smoothstep(.977,1.043,sampled) : .76;
   float light=gauss((p.x+.37-(t-7.44)*.78)*5.3);
   float flick=gauss((p.y-.13*p.x-.18*cos(p.x*5.1)+.41-(t-7.34)*.98)*17.);
   vec3 dark=raw*(.005+wheel*(.206+.42*light))+.002;
   dark+=cool*wheel*(.125+.62*flick)*pow(max(raw,vec3(0.)),vec3(1.7));
   if(hub.w>0.)dark+=cool*gauss((sampled-.788)*95.)*.137*(.21+.79*light);
   dark+=wheel*.089*light*pow(max(raw,vec3(0.)),vec3(.53));
   color=mix(color,dark,lens);
  }
  // An extreme macro of the shoulder: the flow lines stretch in perspective
  // over the curved paint and curl around the rim as focus changes.
  if(t>6.42 && t<7.72){
   float progress=smoothstep(6.45,7.59,t);
   float roll=smoothstep(6.97,7.39,t);
   vec2 g=p+vec2(.42*(progress-.49),.08-.19*progress);
   float arc=.308*g.x+.038*sin(4.1*g.x-2.3*progress)-g.y;
   float bend=g.y+.38*g.x*g.x+.23*g.x+.083*sin(2.83*g.x+progress*1.6);
   float contour=roof(.23+.24*g.x+.054*progress);
   float spine=g.y-.235*(contour-.63)-.181*g.x+.031*sin(8.*g.x)+.041;
   float radius=length(g-vec2(.58,.49));
   float shoulder=mix(bend,radius-.807,roll);
   float fibre=0.;
   for(int i=0;i<4;i++){
    float j=float(i);
    float skew=.028*sin(g.x*(2.2+j)+j*23.+t*2.2)+.018*j*g.x;
    float stripe=(arc+skew-.023*j+(.032+.19*roll)*shoulder)*(16.+j*6.)+.31*j*t;
    float r=hash(vec2(floor(stripe),j));
    float gap=abs(fract(stripe)-.18-.63*r);
    float glint=fract(g.x*(.76+r*.65)+r*9.-t*(1.26+r));
    float core=line(gap,.013+.078*r,clamp(fwidth(stripe),.002,.21));
    fibre+=(core+.31*exp(-gap*12.)+.09*exp(-gap*3.))
        *(.21+.79*r)*(.4+.43*glint+1.56*gauss((glint-.76)*10.));
   }
   float hot=.17+.92*gauss((arc-.1)*3.9)+.49*gauss((arc+.3)*9.6);
   float edge=gauss((shoulder-.22)*141.)+gauss((shoulder+.118)*147.);
   float secondary=gauss((shoulder-.234)*207.)+.53*gauss((shoulder+.134)*209.);
   float broad=gauss((shoulder-.172)*11.)+.6*gauss((shoulder+.16)*19.);
   float flare=gauss((spine-.017)*137.)+.49*gauss((spine-.039)*79.);
   float spec=smoothstep(.14,.52,g.x)*gauss((spine-.097)*24.);
   float gleam=.28+.72*gauss((g.x+.23)*2.5);
   vec3 coating=vec3(.006,.002,.005)+red*(.23*broad+.017*hot+.052*gauss(arc*2.));
   coating+=vec3(.95,.79,.75)*(.041*broad+.8*edge+.35*secondary)*gleam;
   coating+=(1.-roll)*(vec3(.98,.81,.84)*flare*.62+red*(.35*spec+.37*gauss((spine+.147)*6.)*smoothstep(.02,.053,shoulder)));
   float veil=1.-smoothstep(6.61,6.93,t);
   float steam=gauss((t-7.134)*13.);
   float haze=sat(.85*veil+.89*steam*(.51+.49*gauss((p.x+.22)*1.72)));
   vec3 milk=vec3(.77,.764,.802)*(.95-.33*dot(p,p))+.08*edge;
   vec3 flow=vec3(1.,.008,.036)*fibre*hot*(.126+.76*smoothstep(6.52,6.98,t))*(1.-.56*steam);
   // The hot core of the shutter wipe catches the vertical rack of lights.
   float louvres=fract(g.x/(1.+.14*g.y)*49.);
   milk+=steam*(.058*cool*gauss(g.x*3.)-.21*vec3(.11,.96,.89)*line(louvres-.5,.048,.081)*gauss(g.x*2.5));
   coating=mix(coating,milk,haze);
   coating*=1.-vec3(.24,.95,.94)*haze*(1.-exp(-flow.x*3.));
   coating+=flow;
   float enter=smoothstep(6.435,6.541,t);
   float leave=smoothstep(7.29,7.705,t);
   color=mix(color,coating,enter*(1.-leave));
  }
  float film=1.-smoothstep(8.26,10.19,t);
  color*=1.-film*.54*dot(q,q);
  color+=vec3(grain*.004*film);
  float border=min(.052,.097*aspect)*film;
  color*=smoothstep(border,border+pixel.y*1.2,min(uv.y,1.-uv.y));
  gl_FragColor=vec4(max(vec3(0.),color),1.);
 }
`

export function createReveal(api,post,camera){
 const bounds=api.getVehicleBounds()
 const span=bounds.getSize(new Vector3()),foot=bounds.getCenter(new Vector3())
 foot.y=bounds.min.y
 for(const key of ['x','y','z'])span[key]=Math.max(.001,span[key])
 const wheel=api.getWheelPositions()?.frontLeft
 const shader=new ShaderPass({
  uniforms:{tDiffuse:{value:null},depthMap:{value:null},profile:{value:null},
   hub:{value:wheel ? [wheel.x,wheel.y,wheel.z,wheel.y-foot.y] : [0,0,0,0]},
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
