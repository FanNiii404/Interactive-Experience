import * as T from 'three'

// Optical centres in the original glTF, in metres. The four exhaust outlets
// share a plane tilted upward by 12.65 degrees, unlike a row of tail pipes.
const front=[[.641775,.557555,1.881117],[.75371,.569552,1.834445],[.650383,.631089,1.77437],[.767642,.645705,1.726984]]
const rear=[[.704336,.804151,-2.11583],[.817565,.821116,-2.028713]]
const vertex=`
 varying vec3 pos,eye;
 void main(){
   pos=position;
   eye=(inverse(modelViewMatrix)*vec4(0.,0.,0.,1.)).xyz;
   gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
 }`
const beam=`
 varying vec3 pos,eye;
 uniform float level;
 uniform float signX;
 uniform vec4 projector;
 // Integrate light over a skewed longitudinal Gaussian. The beam approaches
 // the ground and loses density with distance, even from a grazing angle.
 void main(){
  vec3 v=normalize(pos-eye);
  vec3 P=eye+vec3(0.,0.,2.9);
  vec2 axis=vec2(signX*.041,-.121);
  vec2 aspect=vec2(1.,1.81);
  vec2 p=(P.xy-P.z*axis)*aspect;
  vec2 q=(v.xy-v.z*axis)*aspect;
  float d2=dot(q,q)+.00001;
  float a=dot(q,p);
  float t=-a/d2;
  if(abs(v.z)>.0001)t=clamp(t,min(-P.z/v.z,(5.8-P.z)/v.z),max(-P.z/v.z,(5.8-P.z)/v.z));
  t=max(t,0.);
  vec3 c=P+v*t;
  float z=clamp(c.z,0.,5.8);
  float w=.049+.157*z;
  float r=length(p+q*t)/w;
  float cone=.069*exp(-1.2*r*r)+.013*exp(-.33*r*r)+.091*exp(-7.5*r*r);
  float h=projector.x+c.y*projector.z+c.z*projector.w;
  float fall=(1.-smoothstep(3.,5.68,z))*smoothstep(-.02,.115,h)/(1.+z*.81+z*z*.11);
  float scatter=clamp(1./sqrt(.15+d2),.54,2.75);
  float origin=smoothstep(-.016,.035,c.z);
  float fog=cone*fall*scatter*origin;
  gl_FragColor=vec4(vec3(.65,.836,1.)*fog*level,1.);
 }`
const pools=`
 varying vec3 pos,eye;
 uniform float level,brake,blast;
 uniform vec4 projector;
 void main(){
  vec2 p=vec2(pos.x,-pos.y+1.6);
  float z=p.y-1.813;
  float spread=.205+.23*max(z,0.);
  float x=(abs(p.x)-(.709+.041*max(.0,z)))/spread;
  float near=smoothstep(.275,1.73,z);
  float far=1.-smoothstep(3.1,7.5,z);
  float led=exp(-1.68*x*x)*.27+.079*exp(-.365*x*x)+.075*exp(-10.*x*x);
  float focus=exp(-pow(abs(z-2.74)*.71,2.));
  vec3 pale=vec3(.66,.838,1.)*near*far*level*led*(.51+focus*.83);
  // Intersect the projector with the floor when the bonnet tilts down.
  float d=projector.x/max(.121*projector.z-projector.w,.12);
  float endZ=projector.y+d*(projector.z+.121*projector.w);
  vec2 spot=vec2((abs(p.x)-.7-.041*d)/(.103+.204*d),(p.y-endZ)/(.136+.262*d));
  float lamp=.56*exp(-2.4*dot(spot,spot))+.13*exp(-.62*dot(spot,spot));
  pale=mix(pale,vec3(.66,.838,1.)*level*lamp,smoothstep(.0,.168,-projector.w));
  vec2 s=vec2((abs(p.x)-.76)*2.44,(p.y+2.39)*2.75);
  float glow=.085*exp(-dot(s,s));
  vec2 j=vec2(p.x*1.67,(p.y+2.72)*1.83);
  gl_FragColor=vec4(pale+brake*glow*vec3(1.,.015,.004)+blast*vec3(.19,.058,.012)*exp(-dot(j,j)),1.);
 }`
const trail=`
 varying vec3 pos,eye;
 uniform float brake,time,road;
 void main(){
   float z=.5-pos.z;
   float u=pos.y;
   float a=z*z*road;
   u+=.011*a*sin(10.*z-time*7.);
   float peak=.085*exp(-u*u*1150.)+.019*exp(-u*u*262.);
   float flank=.17*exp(-abs(u-.036)*213.)+.13*exp(-abs(u+.036)*161.);
   float stream=(1.-smoothstep(.01,.96,z))*exp(-z*1.33);
   float wind=.84+.16*sin(z*18.-time*9.);
   vec3 color=vec3(1.,.012,.003)*brake*road*(peak+flank)*stream*wind;
   gl_FragColor=vec4(color,1.);
 }`
const plume=`
uniform highp sampler3D turbulent;
uniform float time,pulse,scaleZ,beat;
varying vec3 pos,eye;
float field(vec3 p){return textureLod(turbulent,p/96.,0.).r;}
vec3 fire(vec3 pt){
 float z=-pt.z;
 if(z<-.036||z>scaleZ*.85)return vec3(0.);
 vec2 u=pt.xy;
 vec2 tip=sign(u)*vec2(.045043,.045362);
 float d=max(z,0.);
 float index=dot(sign(u),vec2(1.,3.));
 float flow=d/scaleZ;
 float seconds=mod(time,19.2);
 float turn=1.+.285*sin(beat*26.+index*14.8+time*21.)+.12*cos(beat*3.+index*4.31);
 float len=.339*turn;
 float f=flow/len;
 u.y+=d*.145;
 vec3 p=vec3(pt.xy*53.,(z-seconds*3.32)*14.);
 float a=field(p*.65+vec3(12.4,9.,0.)),b=field(p*1.08+vec3(37.,2.,0.));
 u+=vec2(a-.5,b-.5)*(.007+.139*d+.097*flow);
 float base=length(u-tip);
 if(base>.082+d*.187)return vec3(0.);
 float grain=(field(p)-.5)*.53+(field(2.34*p+4.)-.5)*.28+(field(5.49*p+18.)-.5)*.15+(field(12.2*p+31.)-.5)*.079;
 float radius=.028+.020*sin(min(f,1.)*2.38);
 float r=base/radius;
 float wall=1.-r+grain*(.42+3.54*min(1.,f*2.7));
 float vf=1.-f+grain*1.68;
 float burn=smoothstep(-.23,.66,wall)*smoothstep(-.11,.49,vf)*smoothstep(-.036,.008,z);
 float shell=exp(-abs(wall-.25)*6.68);
 float blue=(1.-smoothstep(.01,.098,flow))*(.17+shell*2.2+.73*burn);
 float plasma=smoothstep(-.2,.64,wall)*smoothstep(-.28,.48,vf)*max(.05,.69+grain*2.97);
 float white=pow(clamp(wall*.7-.18,0.,1.),2.5)*smoothstep(0.,.68,vf);
 vec3 ember=mix(vec3(1.,.076,.008),vec3(1.,.417,.075),clamp(.62+grain*1.6-.7*f,0.,1.));
 vec3 energy=ember*(plasma*1.31+burn*.22+shell*.18*smoothstep(0.,.45,vf))*(.055+smoothstep(.036,.141,flow));
 energy+=vec3(.051,.137,.48)*blue*smoothstep(-.2,.51,wall);
 energy+=vec3(1.,.71,.36)*white*smoothstep(.03,.14,flow)*1.32;
 energy*=smoothstep(-.034,-.003,z);
 return energy*(.77+.22*sin(index+beat*13.3));
}
void main(){
 vec3 ray=normalize(pos-eye);
 vec3 bounds=vec3(.26,.25,.62);
 bool insideBox=all(lessThan(abs(eye),bounds+vec3(.015))); if(gl_FrontFacing==insideBox)discard; gl_FragDepth=insideBox?0.:gl_FragCoord.z;
 vec3 m0=(-bounds-eye)/ray,m1=(bounds-eye)/ray;
 vec3 t0=min(m0,m1),t1=max(m0,m1);
 float lo=max(max(t0.x,t0.y),t0.z),hi=min(min(t1.x,t1.y),t1.z);
 lo=max(lo,0.);if(lo>=hi)discard;
 float ds=(hi-lo)/38.;
 vec3 energy=vec3(0.);
 float jit=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))+time));
 vec3 p=eye+vec3(0.,0.,-.58)+ray*(lo+ds*jit);
 for(int s=0;s<38;s++){energy+=fire(p);p+=ray*ds;}
 gl_FragColor=vec4(energy*ds*26.8*pulse,1.);
}

`

export function createPower(api){
 const root=new T.Group(),lamps=new T.Group(),tails=new T.Group(),jets=new T.Group()
 root.name='Huayra • projector beams and overrun'
 root.add(lamps,tails,jets)
 api.getScene().add(root)
 const level={value:0},time={value:0},brake={value:0},road={value:0},blast={value:0}
 const projector={value:new T.Vector4(.593,1.84,1,0)}
 const um={level,time,brake,road,blast,projector}
 // Mirror the opening panels without adding anything to the model itself.
 // Bounds, glTF exports, ray tests and the x-ray pass see only car geometry.
 const car=api.getVehicle(),hood=car.getObjectByName('huayra_hood'),deck=car.getObjectByName('huayra_rear')
 const eyeFront=new T.Vector3(),eyeRear=new T.Vector3()
 function mount(group,parent,eye){
   if(parent){
     parent.updateWorldMatrix(true,false)
     group.matrixAutoUpdate=false
     group.matrix.copy(parent.matrixWorld)
     group.matrixWorldNeedsUpdate=true
     group.worldToLocal(eye)
   }
 }
 const geometry=new Set(),materials=new Set()
 function mesh(group,g,m,x,y,z,order=8){
   const o=new T.Mesh(g,m)
   geometry.add(g);materials.add(m)
   o.position.set(x,y,z);o.renderOrder=order
   group.add(o)
   o.raycast=()=>{}
   return o
 }
 function fxShader(source,extra={},double=false){
   return new T.ShaderMaterial({
     vertexShader:vertex,fragmentShader:source,uniforms:{...um,...extra},
     side:double?T.DoubleSide:T.FrontSide,
     blending:T.AdditiveBlending,transparent:true,depthWrite:false,forceSinglePass:true
   })
 }
 const map=new Uint8Array(256*256*4)
 for(let i=0;i<256*256;i++){
   const r=((i%256-127.5)**2+((i>>8)-127.5)**2)/16384
   map[4*i]=map[4*i+1]=map[4*i+2]=255
   map[4*i+3]=Math.round(255*(.68*Math.exp(-78*r)+.224*Math.exp(-17*r)+.096*Math.exp(-5.5*r)))
 }
 const flare=new T.DataTexture(map,256,256)
 flare.magFilter=flare.minFilter=T.LinearFilter;flare.needsUpdate=true
 const discs=[]
 function glow(group,x,y,z,w,h,col,strength,kind,side=0){
   const m=new T.SpriteMaterial({map:flare,color:col,transparent:true,blending:T.AdditiveBlending,depthWrite:false})
   materials.add(m)
   const g=new T.Sprite(m)
   g.position.set(x,y,z);g.scale.set(w,h,1);g.renderOrder=10;g.raycast=()=>{}
   if(kind==='flash'||kind==='front'&&w>.29)m.depthTest=false
   group.add(g)
   discs.push({g,strength,kind,side})
   return g
 }
 const tailFloor={value:0}
 const floor=mesh(root,new T.PlaneGeometry(15,16),fxShader(pools,{brake:tailFloor}),0,.007,1.60,5)
 floor.rotation.x=-Math.PI/2
 const rings=[],trails=[]
 for(const sign of [-1,1]){
   const x=.70*sign
   mesh(lamps,new T.BoxGeometry(4.2,2.22,5.8),fxShader(beam,{signX:{value:sign}}),x,.593,1.84+2.9)
   for(const [i,[u,y,z]] of front.entries()){
     const p=sign*u
     const intensity=i===1 ? .32 : i===2 ? .53 : 1.
     glow(lamps,p,y+.004,z+.011,.226,.223,0xd8eaff,3.33*intensity,'front',sign)
     glow(lamps,p,y+.002,z+.012,.41,.42,0xabcfff,.27*intensity,'front',sign)
   }
   glow(lamps,x,.594,1.886,1.46,1.39,0x9ec4ff,.56,'flash',sign)
   glow(lamps,x,.586,1.918,2.06,.031,0x9ecbff,.49,'flash',sign)
   glow(lamps,x,.585,1.938,3.03,.093,0xc0d8ff,.117,'flash',sign)
   for(const [u,y,z] of rear){
     const ring=mesh(tails,new T.RingGeometry(.0345,.044,48),new T.MeshBasicMaterial({color:0xff0c02,transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending}),u*sign,y,z-.005)
     ring.rotation.x=.166;ring.rotation.y=-sign*.115;ring.layers.enable(1)
     rings.push(ring)
     glow(tails,u*sign,y,z-.021,.49,.48,0xff1706,.74,'tail',sign).layers.enable(1)
     glow(tails,u*sign,y,z-.023,.97,.054,0xff1005,.26,'tail',sign)
     const line=mesh(tails,new T.PlaneGeometry(1,.34).rotateY(Math.PI/2),fxShader(trail,{},true),u*sign,y,z,7)
     trails.push([line,z])
   }
 }
 let seed=0x34012
 const raw=new Uint8Array(96**3)
 for(let i=0;i<raw.length;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;raw[i]=seed>>>24}
 const turb=new T.Data3DTexture(raw,96,96,96)
 turb.format=T.RedFormat;turb.type=T.UnsignedByteType
 turb.minFilter=turb.magFilter=T.LinearFilter;turb.wrapS=turb.wrapT=turb.wrapR=T.RepeatWrapping;turb.needsUpdate=true
 const fireU={turbulent:{value:turb},pulse:blast,scaleZ:{value:1},beat:{value:1}}
 jets.position.set(0,.69961,-2.237)
 jets.rotation.x=.22076
 mesh(jets,new T.BoxGeometry(.52,.50,1.24),fxShader(plume,fireU,true),0,0,-.58,9)
 glow(jets,0,0,-.081,.52,.54,0x739cff,.48,'blue')
 const plumeGlow=glow(jets,0,.008,-.267,.91,.87,0xff7927,.71,'fire')
 const lips=[]
 for(const sx of [-1,1])for(const sy of [-1,1]){
   const lip=mesh(jets,new T.TorusGeometry(.0366,.00215,10,44),new T.MeshBasicMaterial({color:0xad6434,transparent:true,depthWrite:false,blending:T.AdditiveBlending}),sx*.04504,sy*.04536,-.002,8)
   lips.push(lip)
 }
 // One lamp is retained when the jet dies so material programs stay warm.
 const flash=new T.PointLight(0xff7732,0,1.88,2)
 flash.position.set(0,.74,-2.43); root.add(flash)
 let pulseIndex=0,wasBurning=false
 const clamp=x=>Math.min(1,Math.max(0,x))
 const curve=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)}
 function update(dt,light=0,flame=0,speed=0){
   time.value+=dt
   road.value=curve(.8,43,speed)
   level.value=clamp(light)
   brake.value=Math.max(level.value,road.value)
   blast.value=clamp(flame)
   const hot=blast.value>.002
   if(hot&&!wasBurning)fireU.beat.value=++pulseIndex
   wasBurning=hot
   lamps.visible=level.value>.002
   tails.visible=brake.value>.002
   floor.visible=hot||tails.visible
   jets.visible=hot
   if(!lamps.visible&&!tails.visible&&!hot){
     flash.intensity=0
     return
   }
   const camera=api.getCamera().position
   if(lamps.visible)mount(lamps,hood,eyeFront.copy(camera))
   if(tails.visible)mount(tails,deck,eyeRear.copy(camera))
   const e=lamps.matrix.elements
   projector.value.set(e[13]+.593*e[5]+1.84*e[9],e[14]+.593*e[6]+1.84*e[10],e[5],e[9])
   tailFloor.value=brake.value*(1-curve(.01,.81,Math.abs(tails.matrix.elements[9])))
   for(const {g,strength,kind,side} of discs){
     const cam=kind==='tail'?eyeRear:eyeFront
     const dx=cam.x-g.position.x,dy=cam.y-g.position.y,dz=cam.z-g.position.z
     const d=Math.sqrt(dx*dx+dy*dy+dz*dz)+.001,face=(dz+.07*side*dx)/d
     let k
     if(kind==='front')k=level.value*((g.material.depthTest ? .088 : 0)+.91*curve(.02,.90,face))
     if(kind==='flash')k=level.value*curve(.03,.92,face)*(.32+.68*curve(1.55,3.4,d))
     if(kind==='tail')k=brake.value*(.11+.89*curve(.06,.74,-face))
     if(kind==='fire'||kind==='blue')k=blast.value
     g.material.opacity=k*strength
   }
   for(const m of rings)m.material.color.setRGB(3.21*brake.value,.007*brake.value,.001*brake.value)
   for(const [line,z] of trails){
     line.visible=road.value>.012
     line.rotation.z=Math.atan2(eyeRear.y-line.position.y,eyeRear.x-line.position.x)
     const len=.31+road.value*1.57
     line.scale.z=len;line.position.z=z-.009-.5*len
   }
   const reach=Math.sqrt(blast.value)
   fireU.scaleZ.value=.14+1.53*reach
   plumeGlow.position.z=-.078-.264*reach
   flash.intensity=.094*blast.value
   for(const obj of lips)obj.material.opacity=blast.value*.53
 }
 update(0)
 return {update,group:root,dispose(){
   root.removeFromParent()
   for(const g of geometry)g.dispose()
   for(const m of materials)m.dispose()
   flare.dispose();turb.dispose();flash.dispose()
 }}
}
