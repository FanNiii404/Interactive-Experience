// The motorway is stationary in the car's moving reference frame, in metres.
import * as T from 'three'
const {PI,sin,cos,max,min,sqrt,abs,pow}=Math
const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const mod=(a,b)=>a-b*Math.floor(a/b)
const TAU=2*PI, lane=3.70
const localVertex=`
 varying vec3 wp;
 varying vec2 uv0;
 void main(){
  vec4 p=modelMatrix*vec4(position,1.);
  wp=p.xyz;uv0=uv;
  gl_Position=projectionMatrix*viewMatrix*p;
 }`
// In the sensor view, preserve the road's exposure and adapt the sodium and
// blue street lighting to a quiet graphite palette. Tail lamps remain red.
const palette=`
 uniform float graphite;
 vec3 silver(vec3 linearRGB){
  float Y=dot(linearRGB,vec3(.2126,.7152,.0722));
  return mix(linearRGB,vec3(.949,.991,1.033)*Y,graphite);
 }
 vec3 lamps(vec3 linearRGB){
  return linearRGB.r>2.8*linearRGB.g?linearRGB:silver(linearRGB);
 }
`
const common=palette+`
 varying vec3 wp;
 varying vec2 uv0;
 uniform float travel,phase,thrust;
 float sq(float x){return x*x;}
 float line(float d,float halfW){
  float aa=min(.50,.001+.58*fwidth(d));
  return 1.-smoothstep(halfW-aa,halfW+aa,abs(d));
 }
 float loop1(float x,float len){return mod(x+.5*len,len)-.5*len;}
 float pool(float x){return exp(-x*x);}
 float random2(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));}
 vec3 haze(vec3 c){
  float dist=length(wp.xz-cameraPosition.xz);
  return mix(c,vec3(.046,.056,.104),max(smoothstep(61.,116.,dist),1.-exp(-sq(dist*.012))));
 }
`
const asphalt=common+`
 uniform sampler2D surface, groundMask, reflection;
 uniform vec2 resolution;
 uniform float head;
 void main(){
  float x=wp.x,z=wp.z,f=z+travel;
  vec3 eye=normalize(cameraPosition-wp);
  vec2 tex=texture2D(surface,vec2(x*.16, f*.049)).rg;
  vec2 macro=texture2D(surface,vec2(x*.10,f*.0024)).gb;
  float grit=(tex.r+random2(gl_FragCoord.xy)*.096-.548)*.82;
  float wetness=.44+macro.y+tex.g*.48;
  float u=loop1(x,3.70);
  float rubber=pool((abs(u)-.911)*3.5);
  float stepZ=loop1(f,24.);
  float glint=.57+.43*pool(stepZ*.208);
  vec3 ground=vec3(.019,.026,.039)*(.76+macro.x*.43+.46*grit);
  ground*=1.-.27*rubber+.135*tex.g;
  float key=1.-smoothstep(5.2,7.,abs(x));
  float curb=smoothstep(5.82,6.33,abs(x));
  ground*=1.-.35*curb;
  float metal=line(loop1(f+6.,36.),.021);
  ground*=1.-metal*.61;
  float barrier=abs(x);
  float edge=line(barrier-5.59,.081);
  float sm=.117+thrust*.291;
  float mark=line(barrier-1.85,.087)*(1.-smoothstep(1.67-sm,1.67+sm,abs(loop1(f-.2,9.))));
  float stripes=mark+edge;
  float stud=line(barrier-1.85,.059)*line(loop1(f-2.70,9.),.13);
  float strips=line(barrier-6.1,.22)*line(loop1(f,.44),.064);
  float lineHaze=line(barrier-1.85,.11)*pool(loop1(f-.74,9.)*.38);
  float roadMark=stripes*.74+lineHaze*.23;
  vec3 solid=mix(vec3(.36,.44,.53),vec3(.75,.45,.08),step(0.,x)*edge);
  ground+=solid*(roadMark*(1.+grit*.61)+strips*.088);
  ground*=glint*(.68+key*.36);
  ground+=vec3(.45,.78,.98)*stud;
  // Cones on the pavement are independent from the surrounding sky.
  float cone=pool((abs(x)-.66)/(.49+max(z,0.)*.137))*smoothstep(1.6,2.6,z)*(1.-smoothstep(6.,21.,z));
  ground+=vec3(.165,.23,.32)*cone*head*(.76+grit*.75);
  ground+=vec3(.15,.031,.018)*pool((abs(x)-.8)*2.5)*pool((z+2.62)*.76);
  float gloss=pow(1.-max(eye.y,0.),2.6);
  float flare=pool((abs(x)-5.91)*1.85);
  vec3 rim=mix(vec3(.076,.156,.65),vec3(.31,.094,.52),step(0.,x));
  float gleam=pool((abs(x)-5.45-.28*grit-.8*eye.x)*2.)+flare*.49;
  ground+=gleam*(.50+gloss*1.36)*rim*(.19+.25*thrust)*glint*(.72+.81*grit);
  // Reflected light poles, broken up by the aggregate and damp wheel tracks.
  float reflectPole=loop1(f-(1.-eye.y)*2.6,24.);
  float laneSpot=pool(reflectPole*.17)*pool((abs(x)-3.99+eye.x*.91+grit*.56)*.92);
  ground+=vec3(.26,.31,.43)*laneSpot*(.115+gloss*.53)*(1.+grit*.94);
  ground+=vec3(.016,.021,.04)*wetness*gloss;
  // The studio's reflection buffer follows the real wheels and the vehicle's pose.
  vec2 coord=gl_FragCoord.xy/resolution;
  vec2 rev=vec2(1.-coord.x,coord.y)+vec2(grit*.011,tex.g*.008-.004);
  vec3 flip=textureLod(reflection,rev,2.72).rgb;
  float edgeCar=length(max(abs(wp.xz)-vec2(1.09,2.32),0.));
  ground+=flip*(.17+.24*gloss)*wetness*exp(-edgeCar*.69);
  float shadow=texture2D(groundMask,wp.xz/vec2(4.,6.)+.5).r;
  float tarmacAO=exp(-sq(sq(x*.905))-sq(sq(z*.434)));
  ground*=1.-max(shadow*.97,tarmacAO*.79);
  ground*=1.-.7*smoothstep(6.28,7.05,abs(x));
  gl_FragColor=vec4(silver(haze(ground)),1.);
 }`
function grainData(rand){
 const w=512, bytes=new Uint8Array(w*w*4)
 for(let i=0;i<w*w;i++){
   const n=rand(),ridge=(1+sin((i%w)*TAU*31/w))*.5
   bytes[4*i]=n*255
   bytes[4*i+1]=255*(.55*rand()+.2*ridge+.25*n)
   bytes[4*i+2]=255*(.69*rand()+.31*ridge)
   bytes[4*i+3]=255
 }
 const tex=new T.DataTexture(bytes,w,w)
 tex.generateMipmaps=true;tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter
 tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.needsUpdate=true
 return tex
}
// Two parallax layers of glass curtain walls and lit strips, built off screen.
function cityTex(rand){
 const c=document.createElement('canvas'); c.width=4096;c.height=1024
 const ctx=c.getContext('2d'), w=4096,h=1024
 let g=ctx.createLinearGradient(0,0,0,1024)
 g.addColorStop(0,'#081024');g.addColorStop(.58,'#243753');g.addColorStop(.9,'#866986');g.addColorStop(1,'#524a72')
 ctx.fillStyle=g;ctx.fillRect(0,0,w,h)
 for(let row=0;row<3;row++){
  const deep=row===2
  let x=-90
  while(x<w){
   const span=Math.floor((22+rand()*81)*(1+.34*row)),base=h
   const height=(115+pow(rand(),2.8)*635)*(1-row*.2)
   const top=Math.round(base-height)
   const blue=deep?['#131e33','#0f182e','#141c2b','#171c2d']:['#2d3655','#2e3851','#343f61','#232d4e']
   ctx.fillStyle=blue[Math.floor(rand()*blue.length)]
   ctx.fillRect(x,top,span,height)
   ctx.fillRect(x+span*.16,top-9,span*.42,10)
   if(rand()>.64){
    ctx.fillRect(x+span*.47,top-38,1,40)
    ctx.fillStyle='#e45247';ctx.fillRect(x+span*.47-1,top-39,3,3)
   }
   ctx.fillStyle='#060c1c73';ctx.fillRect(x+span*.76,top,span*.24,height)
   let tint=rand(),sx=4+Math.floor(rand()*5),sy=6+Math.floor(rand()*5)
   for(let y=top+6;y<h;y+=sy){
    let lit=rand()>.86
    for(let a=x+3;a<x+span-sx;a+=sx){
      if(rand()<(lit?.13:.78))continue
      ctx.globalAlpha=(.12+rand()*.65)*(deep?.97:.42)
      ctx.fillStyle=tint>.63?'#efc096':tint>.23?'#adc8ed':'#71b5ef'
      ctx.fillRect(a,y,sx-2,sy*.45)
    }
   }
   ctx.globalAlpha=1
   if(rand()>.79){
    ctx.fillStyle=rand()>.26?'#589dda':'#dd6a97';ctx.fillRect(x+2,top+2,span*.92,2)
    ctx.fillRect(x+2,top+2,2,height*.38)
   }
   x+=span+Math.floor(rand()*14)
  }
 }
 const tex=new T.CanvasTexture(c);tex.wrapS=T.RepeatWrapping;tex.minFilter=T.LinearMipmapLinearFilter
 return tex
}
const sky=common+`
 uniform sampler2D city;
 void main(){
  vec3 d=normalize(wp-cameraPosition);
  vec3 c=mix(vec3(.049,.069,.142),vec3(.003,.006,.020),smoothstep(-.05,.29,d.y));
  float focus=max(.026,abs(d.x));
  float y=clamp((d.y+.054)/(.44*focus+.064),0.,1.);
  vec2 uv=vec2((d.z/focus+travel*.00154)*.26,y);
  float b=.00038+thrust*.00102;
  vec3 a=texture2D(city,uv).rgb*.34
   +texture2D(city,uv+vec2(b,0.)).rgb*.25+texture2D(city,uv-vec2(b,0.)).rgb*.25
   +texture2D(city,uv+vec2(2.*b,0.)).rgb*.08+texture2D(city,uv-vec2(2.*b,0.)).rgb*.08;
  float fade=(1.-smoothstep(.64,.965,y))*smoothstep(.015,.29,focus);
  c=mix(c,(a*a)*vec3(.392,.395,.475)+vec3(.001,.004,.012),fade);
  c+=vec3(.034,.032,.084)*pool((d.y+.014)*18.)*(1.-focus*.79);
  float vanishing=1.-smoothstep(.03,.18,abs(d.x));
  c=mix(c,vec3(.046,.056,.104),vanishing*(1.-smoothstep(.014,.081,d.y)));
  // Sparse running lights taper away along the distant carriageways.
  float u=d.x*421.;
  float band=.0069*fract(floor(u)*.3719)+.052*abs(d.x)-.004;
  vec3 pin=mix(vec3(.33,.07,.08),vec3(.13,.28,.38),step(.4,fract(9.041*floor(u))));
  pin*=pool(fract(u)*5.-2.5)*pool((d.y-band)*782.)*step(.61,fract(floor(u)*.391));
  c+=pin*vanishing*.35;
  c=mix(c,vec3(.004,.008,.019),smoothstep(.004,.25,-d.y));
  gl_FragColor=vec4(silver(c),1.);
 }`
function builder(){
 const positions=[],colors=[],tags=[],pivot=[]
 function color(k){return Array.isArray(k)?k:new T.Color(k).toArray()}
 function quad(a,b,c,d,col,tag=0,w=0){
  let rgb=color(col)
  for(const p of [a,b,d,b,c,d]){positions.push(...p);colors.push(...rgb);tags.push(tag);pivot.push(w)}
 }
 function box(x,y,z,w,h,l,col,tag=0){
  const a=x-w/2,b=x+w/2,p=y-h/2,q=y+h/2,u=z-l/2,t=z+l/2
  const p1=[a,p,u],p2=[b,p,u],p3=[b,p,t],p4=[a,p,t],q1=[a,q,u],q2=[b,q,u],q3=[b,q,t],q4=[a,q,t]
  quad(p1,p2,p3,p4,col,tag);quad(q1,q4,q3,q2,col,tag)
  quad(p1,q1,q2,p2,col,tag);quad(p3,q3,q4,p4,col,tag)
  quad(p1,p4,q4,q1,col,tag);quad(p2,q2,q3,p3,col,tag)
 }
 function geo(){
  const g=new T.BufferGeometry()
  for(const [n,a,c] of [['position',positions,3],['rgb',colors,3],['code',tags,1],['axle',pivot,1]])g.setAttribute(n,new T.Float32BufferAttribute(a,c))
  return g
 }
 return {quad,box,geo}
}
// Outline stations of a fastback and a crossover, aligned along the +Z axis.
// Smooth only the exterior and glazing, keeping creases and wheel spokes sharp.
function shellNormals(g){
 const p=g.getAttribute('position'),tag=g.getAttribute('code'),groups=new Map()
 g.computeVertexNormals()
 const N=g.getAttribute('normal')
 for(let i=0;i<p.count;i++){
  const k=tag.getX(i)
  if(k!==1&&k!==2)continue
  const key=[k,p.getX(i),p.getY(i),p.getZ(i)].join('/')
  if(!groups.has(key))groups.set(key,[])
  groups.get(key).push([i,v().fromBufferAttribute(N,i)])
 }
 for(const a of groups.values())for(const [i,n] of a){
  const sum=v()
  for(const [,p] of a)if(p.dot(n)>.31)sum.add(p)
  sum.normalize()
  if(sum.lengthSq()>.1)N.setXYZ(i,sum.x,sum.y,sum.z)
 }
 return g
}
function commuter(wagon){
 const b=builder(),{box,quad}=b, body=0xaaaaaa,chrome=0x8b96a7,glass=0x09101d,rubber=0x161922,black=0x080a10
 const station=[
 [-2.32,.712,.678],[-2.245,.836,.855],[-1.882,.891,.895],[-1.31,.918,.918],[-.63,.925,.918],
 [.02,.924,.904],[.89,.912,.891],[1.485,.903,.827],[1.92,.888,.745],[2.246,.830,.689],[2.325,.729,.594]]
 const deck=station.map(([z,x,h])=>[z,x,h+(wagon?.106:0)])
 function at(z){
  let i=1
  while(i<deck.length-1&&deck[i][0]<z)i++
  const [a,x,h]=deck[i-1],[b,u,w]=deck[i],m=(z-a)/(b-a)
  return [x+(u-x)*m,h+(w-h)*m]
 }
 const zs=deck.map(q=>q[0]);for(let z of [-1.45,1.42])for(let i=0;i<=12;i++)zs.push(z+.393*cos(PI*i/12))
 zs.sort((a,b)=>a-b)
 const half=(z,s)=>{
  let [x,h]=at(z),dz=min(abs(z+1.45),abs(z-1.42))
  const arc=dz>.394?.148:.337+sqrt(max(0,.393**2-dz**2))
  const flair=1-.5*min(1,dz*1.92)
  const lip=max(h-.195,arc+.012),top=max(lip+.011,h-.080)
  return [[s*(x-.054),arc,z],[s*(x+.012),max(arc+.011,lip*.73),z],[s*(x+.028*flair),lip,z],[s*(x+.012),top,z],[s*(x-.014),top+.046,z],[s*(x-.055),h+.011,z],[s*x*.73,h+.037,z],[0,h+.056,z]]
 }
 for(const s of [-1,1]){
  for(let i=1;i<zs.length;i++){
   const a=half(zs[i-1],s),d=half(zs[i],s)
   for(let m=0;m<a.length-1;m++)quad(a[m],d[m],d[m+1],a[m+1],body,1)
  }
  box(.856*s,.176,0,.070,.090,2.14,black)
  box(.898*s,.215,0,.031,.022,2.16,chrome)
  for(const axle of [-1.45,1.42]){
   for(let i=0;i<14;i++){
    const z1=axle+cos(i/14*PI)*.397,z2=axle+cos((i+1)/14*PI)*.397
    const x1=(at(z1)[0]-.016)*s,x2=(at(z2)[0]-.016)*s
    const h1=.337+sin(i/14*PI)*.394,h2=.337+sin((i+1)/14*PI)*.394
    quad([x1,h1,z1],[x2,h2,z2],[.65*s,h2,z2],[.65*s,h1,z1],rubber)
    quad([x1,h1,z1],[x2,h2,z2],[x2,h2+.018,z2],[x1,h1+.018,z1],black)
   }
  }
  for(let z of [-1.45,1.42]){
   const axis=.337,r=.341
   function wheel(a,k,x){return [s*x,axis+cos(a)*k,z+sin(a)*k]}
   for(let i=0;i<28;i++){
    const a=i*TAU/28,t=(i+1)*TAU/28
    for(const [u,x,d,y,col] of [[0,.917,.085,.922,chrome],[.084,.907,.225,.906,0x303641],[.22,.918,.239,.932,chrome],[.237,.932,.314,.939,rubber],[.312,.939,r,.908,0x17191e],[r,.908,r,.702,0x17191c],[.393,.87,.37,.87,black]]){
     quad(wheel(a,u,x),wheel(a,d,y),wheel(t,d,y),wheel(t,u,x),col)
    }
   }
   for(let i=0;i<9;i++){
    const a=i*TAU/9
    quad(wheel(a,.048,.943),wheel(a+.145,.225,.938),wheel(a+.31,.225,.938),wheel(a+.42,.048,.943),0x939dad,0,z)
   }
  }
 }
 // Curved glasshouse. The metal roof, belt trim and door pillars are distinct.
 const cab=wagon?[[-2.05,.74,.02],[-1.77,.692,.54],[-1.46,.684,.597],[-.31,.68,.62],[.415,.649,.576],[1.24,.772,.024]]:
 [[-1.866,.737,.017],[-1.245,.673,.399],[-.841,.641,.473],[-.31,.648,.492],[.332,.637,.452],[1.185,.752,.02]]
 for(const s of [-1,1]){
  const rail=(z,x,r)=>{
   const [w,h]=at(z)
   return [[s*(w-.049),h+.008,z],[s*(w-.059),h+.05,z],[s*(x+.029),h+r+.033,z],[s*x,h+r+.061,z],[s*x*.72,h+r+.094,z],[0,h+r+.108,z]]
  }
  for(let i=1;i<cab.length;i++){
   const a=rail(...cab[i-1]),d=rail(...cab[i]),topGlass=i===1||i===cab.length-1
   for(let m=0;m<5;m++){
    const pane=m===1||(topGlass&&m>2)
    quad(a[m],d[m],d[m+1],a[m+1],m===0?chrome:pane?glass:body,m===0?0:pane?2:1)
   }
   const band=(p,q,k)=>p.map((v,j)=>v+(q[j]-v)*k)
   if(i===1||i===3||i===5){
    let a0=i===5?d:a,a1=i===5?a:d
    quad(a0[1],a0[2],band(a0[2],a1[2],.132),band(a0[1],a1[1],.107),i===3?black:body,i===3?0:1)
   }
  }
  for(let z of [-1.028,.1]){
   const [w,h]=at(z)
   box(s*(w+.014),h-.094,z,.033,.031,.149,chrome)
  }
  box(s*.908,.941+(wagon?.088:0),.849,.14,.062,.087,black)
  box(s*.997,.985+(wagon?.082:0),.796,.165,.085,.135,body,1)
  box(s*.997,.978+(wagon?.082:0),.723,.156,.076,.012,glass,2)
  // Chrome around the side glass and narrow recessed shut lines.
  for(let i=1;i<cab.length;i++){
   const a=rail(...cab[i-1])[2],d=rail(...cab[i])[2]
   const up=p=>[p[0]+.006*s,p[1]+.013,p[2]]
   quad(a,d,up(d),up(a),chrome)
  }
  for(const z of [-1.064,-.225,.99]){
   const k=half(z,s)
   const boundary=k.slice(0,6)
   for(let i=1;i<boundary.length;i++){
    const e=boundary[i-1],f=boundary[i]
    const cut=(p,dt)=>[p[0]+.003*s,p[1],p[2]+dt]
    quad(cut(e,.004),cut(f,.004),cut(f,-.004),cut(e,-.004),rubber)
   }
  }
 }
 for(const sign of [-1,1]){
  const rear=sign<0,z=rear?-2.321:2.328,h=at(z)[1]
  box(0,.364,z*.956,1.521,.394,.18,body,1)
  box(0,.199,z*.954,1.593,.111,.205,black)
  box(0,h*.65,z*.978,1.46,h*.792,.108,body,1)
  for(let s of [-1,1]){
   const band=half(z*.998,s)
   for(let j=0;j<band.length-1;j++){
    let a=band[j],b=band[j+1]
    const inner=p=>[s*.632,p[1],sign*2.331]
    quad(a,b,inner(b),inner(a),body,1)
   }
  }
  box(0,.338,sign*2.327,.458,.148,.028,rear?0xb5c7e3:0x617186)
  box(0,.338,sign*2.345,.34,.034,.011,0x273243)
  box(0,rear?.228:.315,sign*2.30,rear?1.473:1.244,rear?.112:.18,.056,black)
  for(let s of [-1,1]){
   box(.657*s,.297,z*.994,.178,.092,.066,0x171b23)
   for(let row of [0,1]){
    const emit=rear?[4.5,.044,.008]:[2.69,3.17,4.76]
    const y=.571+(rear?.071:0)+(wagon?.094:0)-row*.053
    const l=[.452*s,y,z+sign*.019],r=[.721*s,y+.015,z+sign*.014],k=[.849*s,y+.055,z-sign*.141]
    for(let [a,c] of [[l,r],[r,k]]){
     const low=p=>[p[0],p[1]-(row===1?.022:.037),p[2]]
     quad(a,c,low(c),low(a),emit,3)
    }
   }
  }
  if(rear)box(0,.645+(wagon?.094:0),-2.349,1.066,.021,.014,[2.61,.015,.009],3)
 }
 return shellNormals(b.geo())
}
const commuterVertex=`
 attribute vec3 rgb;
 attribute float code,axle;
 varying vec3 wp,albedo,surf,vlocal;
 varying float use;
 uniform float rotation;
 void main(){
  vec3 p=position;surf=normal;vlocal=p;
  if(abs(axle)>.001){
   float c=cos(rotation),s=sin(rotation);
   vec2 centre=vec2(.337,axle);
   p.yz=mat2(c,s,-s,c)*(p.yz-centre)+centre;
  }
  vec4 world=modelMatrix*vec4(p,1.);
  wp=world.xyz;albedo=rgb;use=code;
  gl_Position=projectionMatrix*viewMatrix*world;
 }`
const commuterFrag=palette+`
 varying vec3 wp,albedo,surf,vlocal;
 varying float use;
 uniform vec3 paint;
 uniform float travel;
 void main(){
  vec3 V=normalize(cameraPosition-wp);
  vec3 cr=cross(dFdx(wp),dFdy(wp)); vec3 N=normalize(cr);
  if(dot(N,V)<0.)N=-N;
  if(use>.5&&use<2.5&&dot(surf,surf)>.01){
   vec3 soft=normalize(surf);if(dot(soft,V)<0.)soft=-soft;
   N=normalize(mix(N,soft,.87));
  }
  vec3 r=reflect(-V,N);
  float key=.31+.69*pow(.5+.5*cos((wp.z+travel)*.261799),3.);
  vec3 source=use>.5&&use<1.5?paint*.71:albedo;
  float white=pow(clamp(dot(N,normalize(vec3(.48,.80,-.2))),0.,1.),1.);
  vec3 c=source*(vec3(.19,.236,.371)*(.42+N.y*.36)+vec3(.225,.237,.327)*(.24+white)*key);
  float rim=pow(1.-clamp(dot(V,N),0.,1.),4.);
  float strip=exp(-abs(.24+N.z*.23-r.y)*18.)+.61*exp(-abs(r.y-.057)*45.);
  vec3 spec=vec3(.37,.53,.89)*(.013+.10*rim+.045*smoothstep(.0,.8,r.y)+strip*(.13+.31*key));
  spec+=vec3(.35,.164,.51)*exp(-abs(r.y+.11)*15.)*.27;
  spec*=smoothstep(.2,.74,wp.y);
  float pane=.5+.5*cos(wp.z*.93+wp.y*7.83+travel*.20);
  float flash=exp(-abs(r.y-.13-.051*abs(r.x))*19.)*(.23+.77*pane);
  vec3 roadGlow=mix(vec3(.12,.061,.19),vec3(.08,.15,.239),.5+.5*r.x);
  spec+=roadGlow*(flash*.74+.22*rim);
  c+=spec;
  c*=.36+.64*smoothstep(.12,.72,wp.y);
  c+=vec3(.051,.093,.163)*exp(-abs(wp.y-.692+.17*(vlocal.z*vlocal.z*.176))*90.);
  c*=1.-.34*exp(-abs(wp.y-.414+.11*(vlocal.z*vlocal.z*.292))*12.);
  if(use>1.5&&use<2.5)c=vec3(.003,.007,.016)+.71*spec+roadGlow*pane*.174;
  if(use>2.5)c=source;
  float d=length(wp-cameraPosition);
  gl_FragColor=vec4(mix(silver(vec3(.018,.025,.054)),use>2.5?lamps(c):silver(c),exp(-d*d*.00018)),1.);
 }`
// The concrete, posts, galvanized rails and raised shoulders are true volumes.
// Poles move as one continuous strip; LED chips and lane reflectors have a
// speed-dependent horizontal persistence instead of a full-image motion smear.
function roadside(sign){
 const b=builder(), x=sign*6.96
 const trim=0x6d89ae,steel=0x536686,concrete=0x505f76
 b.box(x,.21,0,.404,.42,332,concrete)
 b.box(x,.466,0,.351,.07,332,0x8999ac)
 b.box(x-.073*sign,.744,0,.142,.216,332,steel)
 b.box(x-.109*sign,.862,0,.094,.053,332,trim)
 b.box(x-.063*sign,.633,0,.136,.033,332,trim)
 b.box(x-.203*sign,.368,0,.038,.026,332,sign>0?[.85,.35,.076]:[.18,.4,.89],3)
 b.box(x-.16*sign,.76,0,.017,.026,332,[.14,.29,.67],3)
 for(let i=-64;i<=64;i++){
   const z=i*2.4
   b.box(x,.739,z,.118,.61,.119,steel)
   if(i%2===0){
    b.box(x,.99,z,.11,.25,.093,trim)
    b.box(x-.049*sign,1.049,z,.032,.075,.104,sign>0?[2.,.78,.17]:[.52,1.34,2.35],3)
   }
   if(i%10===0){
    b.box(x+.37*sign,3.93,z,.156,7.84,.136,steel)
    b.box(x+.37*sign,.93,z,.303,1.68,.306,concrete)
    b.box(x-.39*sign,7.762,z,1.522,.129,.145,trim)
    b.box(x-1.45*sign,7.745,z,1.086,.14,.411,concrete)
    b.box(x-1.45*sign,7.666,z,1.01,.042,.386,[2.76,3.55,5.41],3)
    b.box(x+.288*sign,5.94,z,.011,2.93,.045,[.23,.53,.91],3)
   }
 }
 return b.geo()
}
const infrastructure=common+`
 varying vec3 albedo;
 varying float use;
 void main(){
  float f=wp.z+travel,side=sign(wp.x);
  float n=pool(loop1(f,24.)*.26);
  vec3 c=albedo*(.135+.39*n+.082*sin(f*.3));
  float grain=random2(floor(vec2(wp.y,wp.z+travel)*150.));
  float gap=1.-.54*line(loop1(f+.15,4.8),.018);
  c*=gap*(.78+.39*grain);
  if(use>2.5)c=albedo*(.48+.29*thrust+.27*n);
  c+=vec3(.03,.06,.18)*pool((wp.y-.745)*10.);
  gl_FragColor=vec4(silver(haze(c)),1.);
 }`
const stream=common+`
 void main(){
  float f=wp.z+travel;
  float y=wp.y;
  float side=sign(wp.x);
  float sideView=1.-abs(normalize(cameraPosition-wp).z);
  vec3 color=vec3(0.);
  vec3 base=side>0.?vec3(.44,.18,1.18):vec3(.12,.47,1.25);
  float m=pool((y-.44)*16.)*.075+pool((y-.77)*15.)*.11+pool((y-1.13)*8.)*.08;
  float stripe=.036*pool((y-.95)*2.)+.064*pool((y-1.06)*11.);
  float n=loop1(f+1.28,4.8);
  float chips=.24*pool((y-1.037)*36.)*pool(n*1.29);
  color+=base*(m+stripe+chips);
  float clip=1.-smoothstep(60.,128.,abs(wp.z-cameraPosition.z));
  float strip=thrust*(.4+.6*sideView);
  for(int k=0;k<13;k++){
    float id=float(k);
    float height=.43+fract(.79221*id+.225)*3.18;
    float u=loop1(f-1.68*id*id+phase*(1.2+id),19.+id*4.);
    float offset=y-height;
    float power=.08+.92*pow(fract(id*.71+.32),2.);
    float fade=.08+.92*pool(u/(3.2+id*.74));
    vec3 tint=mix(base,vec3(.69,.29,1.18),fract(id*.246));
    float a=(k==2||k==7)?4.:1.;
    color+=tint*strip*fade*power*(line(offset,.0067*a)*1.41+.33*pool(offset*19./a)+.099*pool(offset*4.7/a));
  }
  gl_FragColor=vec4(silver(color)*clip*(1.-.78*graphite),1.);
 }`
const shadow=common+`
 varying vec2 groundPoint;

 void main(){
  vec2 q=groundPoint;
  float x=abs(q.x),z=q.y;
  float bodyShadow=(1.-smoothstep(.83,1.20,x))*(1.-smoothstep(1.87,2.83,abs(z)));
  float tyre=pool((x-.796)*5.)*pool((abs(z)-1.43)*3.);
  float mask=clamp(.86*bodyShadow+.44*tyre,0.,.986);
  float head=smoothstep(1.98,2.62,z)*(1.-smoothstep(4.,14.,z))*pool((x-.64)/(.46+.12*max(z-2.,0.)));
  float back=pool((x-.71)*3.82)*(.81*pool((z+2.47)*2.88)+.52*pool((z+3.26)*.65))*(1.-smoothstep(-2.5,-2.,z));
  float d=length(wp-cameraPosition);
  float fall=exp(-d*d*.00021);
  vec3 c=vec3(.014,.020,.031)*bodyShadow+vec3(.232,.286,.42)*head+vec3(.46,.021,.011)*back;
  float a=min(1.,.49*head+back+.99*mask);
  gl_FragColor=vec4(lamps(c)*fall*(1.-graphite*.58),a*fall*(1.-graphite*.26*(1.-mask)));
 }`
const planeLocal=`
 varying vec2 groundPoint;
 varying vec3 wp;
 varying vec2 uv0;
 void main(){
  vec4 p=modelMatrix*vec4(position,1.);
  wp=p.xyz;uv0=uv;groundPoint=position.xz;
  gl_Position=projectionMatrix*viewMatrix*p;
 }`
const flareVertex=`
 attribute vec3 rgb;
 attribute float code;
 varying vec2 q;
 varying vec3 col;
 varying float alpha;
 uniform float thrust;
 void main(){
   vec4 center=modelViewMatrix*vec4(position,1.);
   q=uv*2.-1.;
   vec3 d=normalize(cameraPosition-(modelMatrix*vec4(position,1.)).xyz);
   float lamp=float(abs(code)>1.5);
   alpha=mix(smoothstep(-.12,.46,d.z*sign(code)),1.,lamp);
   alpha*=1.-smoothstep(54.,118.,-center.z);
   center.xy+=q*mix(vec2(.84,.384),vec2(2.89+thrust*1.1,1.73),lamp);
   col=rgb;gl_Position=projectionMatrix*center;
 }`
const flareFrag=palette+`
 varying vec2 q;
 varying vec3 col;
 varying float alpha;
 void main(){
   float s=dot(q,q);
   float a=exp(-s*6.41)*.09+.325*exp(-s*35.8)+.42*exp(-s*220.)+.18*exp(-q.x*q.x*4.-q.y*q.y*622.);
   gl_FragColor=vec4(a*lamps(col),alpha*(1.-graphite*.24));
 }`
function flares(points){
 const pos=[],uv=[],colors=[],k=[]
 for(let [p,c,a] of points)for(let pair of [[0,0],[0,1],[1,1],[0,0],[1,1],[1,0]]){
  pos.push(...p);uv.push(...pair);colors.push(...c);k.push(a)
 }
 let g=new T.BufferGeometry()
 for(const [key,values,n] of [['position',pos,3],['uv',uv,2],['rgb',colors,3],['code',k,1]])g.setAttribute(key,new T.Float32BufferAttribute(values,n))
 return g
}
// Four quadrants, each split into a bumper, corner and flank sensor.
// Raised, bevelled strips follow the car in world space, including occlusion.
function proximityBands(){
 const vertices=[],uv=[],indices=[],zones=[]
 for(const sx of [-1,1])for(const sz of [-1,1])for(let sector=0;sector<3;sector++){
  const start=vertices.length/3
  for(let band=0;band<3;band++){
   const radius=.763+band*.151
   const line=.47,along=1.655,arc=radius*PI*.5
   const path=[0,line+arc*.245,line+arc*.876,line+arc+along]
   const count=33
   for(let i=0;i<=count;i++){
    const d=path[sector]+.045+(path[sector+1]-path[sector]-.09)*i/count
    for(let side of [-1,1]){
     const r=radius+side*(.056-.004*band)
     const a=max(0,min(PI*.5,(d-line)/radius))
     const x=min(line,d)+r*sin(a),z=along-max(0,d-line-arc)+r*cos(a)
     const entry=vertices.length/3
     vertices.push(sx*x,.05+.017*band+.006*side,sz*z)
     uv.push(side,band)
     if(i>0&&side===1)indices.push(entry-3,entry-2,entry,entry-3,entry,entry-1)
    }
   }
  }
  zones.push({start,end:vertices.length/3,sx,sz,sector,state:new T.Vector4()})
 }
 const geo=new T.BufferGeometry(),signal=new T.BufferAttribute(new Float32Array(vertices.length/3*4),4)
 geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
 geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 geo.setAttribute('signal',signal.setUsage(T.DynamicDrawUsage));geo.setIndex(indices)
 const mat=new T.ShaderMaterial({
  transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
  vertexShader:`
   attribute vec4 signal;
   varying vec2 ribbon;varying vec4 lamp;
   void main(){ribbon=uv;lamp=signal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
  `,
  fragmentShader:`
   varying vec2 ribbon;varying vec4 lamp;
   void main(){
    float band=ribbon.y, k=ribbon.x;
    // Inactive ranges are etched guide lines. Nearer obstacles lock in
    // further bands; a dark keyline keeps them legible on painted lanes.
    float lit=smoothstep(band+.03,band+.98,lamp.y)*lamp.w;
    float width=.21+lit*lamp.z;
    float edge=max(.035,fwidth(k)*.53);
    float ink=1.-smoothstep(width-edge,width+edge,abs(k));
    float key=1.-smoothstep(.93-edge,.93+edge,abs(k));
    float bevel=.91+.11*smoothstep(-.75,.78,k);
    float luminance=mix(.22,lamp.x*(1.-.086*band),lit);
    float alpha=ink*mix(.24-.065*band,.94,lit);
    float dark=key*(.36*lit+.025);
    float total=alpha+(1.-alpha)*dark;
    vec3 face=vec3(luminance*bevel)*alpha;
    gl_FragColor=vec4(face/max(.001,total),total);
   }
  `
 })
 const mesh=new T.Mesh(geo,mat)
 mesh.renderOrder=3;mesh.name='Radar • perimeter sensors'
 // Linear luminance, filled bands and half-width increment.
 const steps=[[0,0,0],[.33,1,.22],[.55,1.85,.33],[.88,2.53,.49],[1.42,3,.60]]
 function update(targets,dt){
  for(const zone of zones){
   const {start,end,sx,sz,sector,state}=zone
   let strength=0,level=0
   for(const c of targets){
    if(c.x*sx<0)continue
    // A vehicle passing broadside lights the two flank sensors together.
    const dz=c.z*sz
    const coverage=sector===0?T.MathUtils.smoothstep(dz,3.6,7):
     sector===1?T.MathUtils.smoothstep(dz,-.4,2):
     T.MathUtils.smoothstep(dz,-2.6,-.65)*(1-T.MathUtils.smoothstep(dz,3.3,5.5))
    const energy=coverage*(1-T.MathUtils.smoothstep(c.distance,14,17.8))
    if(energy*c.level>strength*level){strength=energy;level=c.level}
   }
   const [luminance,bands,weight]=steps[level]
   const k=1-Math.exp(-dt*26)
   if(level){
    state.x+=(luminance-state.x)*k;state.y+=(bands-state.y)*k;state.z+=(weight-state.z)*k
   }
   state.w+=(strength-state.w)*k
   for(let i=start;i<end;i++)signal.setXYZW(i,state.x,state.y,state.z,state.w)
  }
  signal.needsUpdate=true
 }
 return {mesh,update}
}
function arcTrails(){
 const geo=new T.BufferGeometry(),a=[],pos=[],uv=[]
 for(let sign of [-1,1])for(let i=0;i<17;i++){
  const y=.13+((i*237)%71)*.036,x=sign*(2.82+((i*1267)%53)*.069)
  const z=-147,l=294,thick=(i%3===0?.043:.013)
  for(let [k,t] of [[0,-1],[0,1],[1,1],[0,-1],[1,1],[1,-1]]){
   pos.push(x,y+t*thick,z+l*k);a.push(i+1);uv.push(k,t)
  }
 }
 geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('streamNum',new T.Float32BufferAttribute(a,1));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 return geo
}
export function createMotorway(api){
 const scene=api.getScene(),camera=api.getCamera(),renderer=api.getRenderer()
 const baseFloor=scene.getObjectByName('Studio • satin floor')
 const studioMap=baseFloor?.material?.uniforms
 const group=new T.Group();group.name='Motorway • moving night viaduct';group.visible=false;scene.add(group)
 const targets=[]
 let seed=98347,rand=()=> (seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296
 const surface=grainData(rand),city=cityTex(rand)
 const U={graphite:{value:0},phase:{value:0},travel:{value:0},head:{value:1},thrust:{value:0},surface:{value:surface},city:{value:city},
  reflection:studioMap?.mirrorImage??{value:null},groundMask:studioMap?.shadowMapFloor??{value:null},resolution:{value:new T.Vector2(1600,900)}}
 const add=(geometry,material,parent=group)=>{
  let m=new T.Mesh(geometry,material);parent.add(m);return m
 }
 const plus={transparent:true,blending:T.AdditiveBlending,depthWrite:false,forceSinglePass:true,side:T.DoubleSide}
 const shader=(vertexShader,fragmentShader,attr={},uniforms=U)=>new T.ShaderMaterial({uniforms,vertexShader,fragmentShader,...attr})
 const skyDome=add(new T.SphereGeometry(107,42,20),shader(localVertex,sky,{side:T.BackSide,depthWrite:false}))
 skyDome.renderOrder=-370
 const road=add(new T.PlaneGeometry(14.05,352).rotateX(-PI/2),shader(localVertex,asphalt));road.position.y=-.002
 const glow=shader(flareVertex,flareFrag,plus)
 const sides=[]
 for(const sign of [-1,1]){
  const rail=new T.Group();group.add(rail)
  const attrib='attribute vec3 rgb; attribute float code;varying vec3 albedo;varying float use;\n'
  add(roadside(sign),shader(attrib+localVertex.replace('wp=p.xyz','use=code;albedo=rgb;wp=p.xyz'),infrastructure,{side:T.DoubleSide}),rail)
  const lamps=Array.from({length:13},(_,i)=>[[sign*5.51,7.6,(i-6)*24],[.72,1.08,1.69],2])
  const lanterns=add(flares(lamps),glow,rail)
  const strip=add(new T.PlaneGeometry(334,5.83).rotateY(PI/2),shader(localVertex,stream,plus))
  strip.position.set(sign*6.65,2.885,0)
  sides.push({sign,rail,strip,lanterns})
 }
 const streaks=add(arcTrails(),shader('attribute float streamNum; varying float ix;'+localVertex.replace('wp=p.xyz','ix=streamNum;wp=p.xyz'),common+`
  varying float ix;
  void main(){
   float len=4.+fract(ix*.624)*7.2;
   float u=loop1(wp.z+travel*1.16+ix*7.31,19.+ix*4.21);
   float tail=pool(u/len)*pool(uv0.y*1.72);
   float power=fract(ix*.318)+.23;
   vec3 rgb=mix(vec3(.18,.48,1.31),vec3(.87,.17,1.22),fract(ix*.544));
   float fade=1.-smoothstep(45.,100.,abs(wp.z));
   float sideView=1.-abs(normalize(cameraPosition-wp).z);
   gl_FragColor=vec4(rgb,fade*thrust*(.09+.4*sideView)*power*tail);
  }`,plus))
 const first=commuter(false),second=commuter(true)
 const contactGeo=new T.PlaneGeometry(5.8,19).rotateX(-PI/2).translate(0,0,5.01)
 const contact=shader(planeLocal,shadow,{polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-3,transparent:true,depthWrite:false})
 const sensors=proximityBands(),traffic=[]
 group.add(sensors.mesh)
 const cars=[0x789dc1,0xbbbcc5,0x953c41,0x7180a0,0xa99782,0x28668a,0xc5c6ca,0x59677b]
 for(let side of [-1,1])for(let i=0;i<4;i++){
  const index=traffic.length,wagon=index%3===1
  const holder=new T.Group();group.add(holder)
  const uniforms={...U,paint:{value:new T.Color(cars[index])},rotation:{value:0}}
  const model=add(wagon?second:first,shader(commuterVertex,commuterFrag,{side:T.DoubleSide},uniforms),holder)
  const pin=[]
  for(let sign of [-1,1]){
   pin.push([[.619*sign,.639+(wagon?.094:0),-2.355],[2.25,.026,.016],-1])
   pin.push([[.610*sign,.572+(wagon?.094:0),2.356],[.96,1.54,2.32],1])
  }
  const halos=add(flares(pin),glow,holder)
  const contactPatch=add(contactGeo,contact,holder);contactPatch.position.y=.015;contactPatch.renderOrder=2
  traffic.push({index,holder,model,uniforms,side,z:i*39+(side===1?-3.3:3.1),start:i*39+(side===1?-12.9:26.0),odometer:i*39})
 }
 const moon=new T.DirectionalLight(0xadcaff,.54);moon.position.set(-4,9,-4)
 const kiss=new T.DirectionalLight(0x9c7af4,.46);kiss.position.set(5,2,1)
 group.add(moon,kiss)
 let distance=0,t=0,radarWasOn=false,hadTargets=false
 const oldSize=new T.Vector2()
 function update(dt,speed,radar){
   dt=Math.max(0,Math.min(.1,dt));t+=dt
   speed=Math.max(0,speed||0);distance+=speed*dt
   U.travel.value=distance%8640;U.phase.value=t
   U.graphite.value=radar?1:0
   moon.color.setHex(radar?0xe2e6ea:0xadcaff)
   kiss.color.setHex(radar?0xbabec2:0x9c7af4)
   U.thrust.value=radar?.025:Math.min(1,speed/42)
   U.head.value=api.getLightsEnabled?.()===false?0:1
   renderer.getDrawingBufferSize(oldSize);U.resolution.value.copy(oldSize)
   skyDome.position.copy(camera.position)
   moon.intensity=.38+.45*pow(.5+.5*cos(distance*TAU/24),3)
   kiss.intensity=.26+.24*U.thrust.value+.16*sin(.62*distance)
   kiss.position.z=4.2*sin(distance*TAU/24)
   streaks.visible=!radar
   for(let {rail,strip,sign} of sides){
    rail.position.z=-mod(distance+12,24)+12
    rail.visible=strip.visible=camera.position.x*sign<6.56||camera.position.y>4.4
    strip.visible=rail.visible
   }
   const entering=radar&&(!radarWasOn||(hadTargets&&!targets.length))
   radarWasOn=radar
   sensors.mesh.visible=radar
   targets.length=0
   for(const m of traffic){
    const {side,holder,uniforms,index}=m
    const rel=side===1?(radar?11.4:12.3):(radar?-8.9:-17.7)
    const velocity=max(0,speed+rel)
    if(entering)m.z=m.start
    m.z=mod(m.z+(velocity-speed)*dt+78,156)-78
    m.odometer+=velocity*dt
    const z=m.z
    const x=side*(lane+.065*sin(index*3.7+t*.67))
    holder.position.set(x,0,z)
    uniforms.rotation.value=mod(m.odometer/.34,TAU)
    const d=Math.hypot(x,z),active=radar&&d<17.8
    const sidePlane=camera.position.x*side>lane-.21&&camera.position.y<3.88
    // Avoid obstructing the follow camera with nearby passing traffic.
    const sight=sidePlane?camera.position.z*lane/abs(camera.position.x):0
    const margin=18.6
    // A side-tracking camera occupies the adjacent lane. Keep just the far
    // traffic in that lane until the rig swings back behind the car.
    holder.visible=radar||!sidePlane||abs(z-sight)>margin
    if(active){
     // Footprint clearance between the two parallel body shells, excluding mirrors.
     const lateral=max(0,abs(x)-1.018-.925),longitudinal=max(0,abs(z)-2.304-2.35)
     const gap=Math.hypot(lateral,longitudinal),level=gap<2.2?4:gap<4.5?3:gap<8?2:1
     targets.push({id:index+1,x,z,distance:d,speed:velocity,gap,level})
    }
   }
   targets.sort((a,b)=>a.gap-b.gap)
   hadTargets=targets.length>0
   if(radar)sensors.update(targets,dt)
 }
 function dispose(){
   group.removeFromParent()
   const mats=new Set(),geos=new Set()
   group.traverse(o=>{if(o.geometry)geos.add(o.geometry);if(o.material)mats.add(o.material)})
   for(let g of geos)g.dispose();for(let m of mats)m.dispose()
   city.dispose();surface.dispose();moon.dispose();kiss.dispose()
 }
 return {group,update,targets,dispose}
}
