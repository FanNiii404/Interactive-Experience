import * as T from 'three'

// Ribbons in world space, expanded perpendicular to their projected tangent.
// A single surface for each set of curves keeps the lines continuous on
// Retina screens without relying on the driver’s line-width support.
function curves(){
  const points=[],next=[],meta=[],sizes=[],indices=[]
  function path(samples,closed,kind,width,gain,ring=0,sign=0){
    const count=samples.length,last=count-1
    for(let i=0;i<count;i++){
      const p=samples[i],a=samples[i===0?(closed?last-1:0):i-1],b=samples[i===last?(closed?1:last):i+1]
      const item=points.length/3
      const u=i/last, fade=closed?1:Math.min(1,u*8,(1-u)*8)
      for(const side of [-1,1]){
        points.push(...p)
        next.push(b[0]-a[0],b[1]-a[1],b[2]-a[2])
        meta.push(side,kind,gain*fade,ring)
        sizes.push(width,sign)
      }
      if(i<last)indices.push(item,item+1,item+2,item+2,item+1,item+3)
    }
  }
  function spline(coords,width,gain,sign=0,kind=1){
    const points=coords.map(([x,y,z])=>new T.Vector3((sign||1)*x,y,z))
    const spline=new T.CatmullRomCurve3(points)
    const steps=Math.max(24,Math.ceil(spline.getLength()*58))
    path(spline.getPoints(steps).map(p=>p.toArray()),false,kind,width,gain,0,sign)
  }
  function make(){
    const g=new T.BufferGeometry()
    for(const [key,values,size] of [['position',points,3],['tangent3',next,3],['parameters',meta,4],['sizing',sizes,2]])
      g.setAttribute(key,new T.Float32BufferAttribute(values,size))
    g.setIndex(indices)
    return g
  }
  return {path,spline,make}
}

function contourField(){
  // Nested rounded sections follow the bonnet, rise over the canopy and
  // descend toward the floor. The outer sections approach a regular ellipse.
  const c=curves()
  for(let i=0;i<16;i++){
    const f=(i+.45)/15.45, n=2.12+.57*(1-f), points=[]
    const width=.17+3.02*f**1.16, length=.68+3.21*f**.772
    for(let j=0;j<=300;j++){
      const t=j*Math.PI/150, s=Math.sin(t), b=Math.cos(t)
      const r=(Math.abs(s)**n+Math.abs(b)**n)**(-1/n)
      const z=length*b*r-.18*(1-f)
      const hill=Math.exp(-(((z+.22)/1.29)**2))
      const x=width*s*r*(1-.046*hill)
      const h=.786-.061*z+.466*hill
      const edge=1-T.MathUtils.smoothstep(Math.abs(x),.05,3.27)
      const end=1-T.MathUtils.smoothstep(Math.abs(z),1.66,3.61)
      const wrap=1-T.MathUtils.smoothstep(f,.012,1)
      const y=.035+h*(edge*end*.36+.64*wrap)+.117*hill*Math.sin(Math.PI*f)**2
      points.push([x,y,z])
    }
    c.path(points,true,0,.71+.5*f,.45+.61*f,f)
  }
  return c.make()
}

function huayraLines(){
  const c=curves()
  for(const sign of [-1,1]){
    const line=(path,w,a)=>c.spline(path,w,a,sign)
    // Canopy, rake of the screen, door shoulder and sill.
    line([[.77,.849,-1.56],[.64,.901,-1.08],[.514,.978,-.71],[.479,1.065,-.37],[.46,1.116,.028],[.497,1.092,.304],[.551,1.008,.563],[.575,.876,.799],[.598,.78,.966]],1.09,.80)
    line([[.14,.968,-1.18],[.149,1.089,-.53],[.14,1.152,-.026],[.141,1.119,.356],[.18,.969,.794],[.276,.764,1.208]],.56,.18)
    line([[.79,.863,-1.46],[.746,.89,-.755],[.697,.862,-.14],[.708,.79,.76],[.759,.771,1.24],[.747,.701,1.66],[.69,.561,1.916]],.85,.235)
    line([[.986,.44,-1.095],[.951,.473,-.536],[.94,.476,-.08],[.921,.414,.472],[.951,.523,.893]],.52,.18)
    line([[1.005,.29,-1.166],[.955,.153,-.89],[.875,.117,-.347],[.871,.109,.224],[.896,.109,.807],[.952,.214,.92]],.91,.33)
    // Rear arches, lower diffuser and the headlight nacelles.
    line([[.32,.899,-2.179],[.776,.882,-2.065],[.965,.816,-1.83],[1,.794,-1.534],[1.014,.712,-1.26],[1.01,.509,-1.066]],1.02,.52)
    line([[.318,.273,-2.295],[.694,.24,-2.141],[.937,.277,-2.012],[1.003,.469,-1.919],[1.006,.623,-1.83]],.78,.40)
    line([[.951,.398,.877],[.962,.618,1.034],[.973,.695,1.29],[.951,.62,1.565],[.924,.417,1.766],[.783,.309,1.974]],1.04,.47)
    line([[.539,.71,1.599],[.692,.657,1.704],[.763,.568,1.834],[.72,.489,1.938],[.589,.418,2.097],[.259,.419,2.23]],.91,.50)
    // Three round optical elements per side, tinted red along the upper pair.
    for(const [x,y,z,r,energy] of [[.704,.804,-2.117,.043,.82],[.818,.821,-2.03,.042,.79],[.806,.705,-2.066,.042,.19]]){
      const p=[]
      for(let j=0;j<=52;j++){
        const t=j*Math.PI/26
        p.push([sign*(x+r*Math.cos(t)),y+r*Math.sin(t),z+r*(.25*Math.cos(t)+.17*Math.sin(t))])
      }
      c.path(p,true,3,1.03,energy,1,sign)
    }
    c.spline([[.259,.816,-2.252],[.557,.814,-2.201],[.74,.814,-2.106],[.859,.8,-1.983],[.956,.775,-1.834],[.989,.762,-1.704]],1.29,.98,sign,3)
    // The four tyre centres are the hubs used by the moving-wheel rig.
    for(const [x,y,z,wide] of [[.83,.3329212,1.2615694,.117],[.84,.3559479,-1.5304474,.149]]){
      for(let layer=-2;layer<=2;layer++){
        const edge=Math.abs(layer)===2,rad=y-(edge ? .014 : .0015),p=[]
        for(let j=0;j<=120;j++){
          const t=j*Math.PI/60
          p.push([sign*(x+wide*layer/2),y+rad*Math.sin(t),z+rad*Math.cos(t)])
        }
        c.path(p,true,2,edge ? 1.13 : .65,edge ? .59 : .16,(layer+2)/4,sign)
      }
    }
  }
  c.spline([[-.929,.193,1.77],[-.807,.114,2.017],[-.492,.084,2.206],[0,.077,2.307],[.492,.084,2.206],[.807,.114,2.017],[.929,.193,1.77]],1.02,.46)
  c.spline([[-.736,.67,1.81],[-.54,.562,2.057],[-.235,.437,2.229],[0,.417,2.278],[.235,.437,2.229],[.54,.562,2.057],[.736,.67,1.81]],.92,.55)
  c.spline([[-.937,.75,-1.94],[-.701,.894,-2.118],[-.25,.898,-2.234],[0,.88,-2.248],[.25,.898,-2.234],[.701,.894,-2.118],[.937,.75,-1.94]],.95,.34)
  return c.make()
}

const ribbonVertex=`
 attribute vec3 tangent3;
 attribute vec4 parameters;
 attribute vec2 sizing;
 varying vec4 line;
 varying vec3 p;
 uniform float time,iso,xray,reflection;
 void main(){
   p=position;
   float kind=parameters.y,f=parameters.w;
   float alpha=parameters.z;
   if(kind<.5){
     float spread=smoothstep(.0,.52,iso-.43*f);
     alpha*=spread;
     float pulse=sin(1.83*time-6.15*f+.65*p.z);
     p.y+=.014*pulse*(.61+.39*(1.-f));
     p.xz*=1.+.009*pulse-.042*(1.-spread);
   }else{
     vec3 view=normalize(cameraPosition-p);
     float nearSide=dot(view,vec3(sizing.y,0.,0.));
     if(kind>2.5){
       if(f>.9)alpha*=smoothstep(.05,.54,-view.z);
       else alpha*=.67+.33*smoothstep(-.57,.61,-view.z);
     }
     alpha*=xray*(sizing.y==0.?1.:mix(kind>1.5 ? .53 : .28,1.,smoothstep(-.65,.44,nearSide)));
   }
   vec4 a=projectionMatrix*modelViewMatrix*vec4(p,1.);
   vec4 b=projectionMatrix*modelViewMatrix*vec4(p+tangent3,1.);
   float aspect=projectionMatrix[1][1]/projectionMatrix[0][0];
   vec2 v=normalize((b.xy*a.w-a.xy*b.w)*vec2(aspect,1.)+vec2(1.e-8));
   float scale=clamp(8.5/max(.8,a.w),.67,1.45);
   a.xy+=vec2(-v.y/aspect,v.x)*a.w*parameters.x*mix(.016,.034,reflection)*sizing.x*scale;
   gl_Position=a;
   line=vec4(parameters.xy,alpha,f);
 }`
const ribbonFrag=`
 varying vec4 line;
 varying vec3 p;
 uniform float time;
 uniform float reflection;
 float sq(float x){return x*x;}
 void main(){
   float v=line.x,k=line.y,alpha=line.z,f=line.w;
   if(reflection>.5){
     alpha*=.092*exp(-p.y*3.66);
     v*=.31;
   }
   float core=exp(-sq(v*7.67));
   float g=exp(-sq(v*2.67));
   float glint=.5+.5*cos(1.45*time-2.64*p.z+2.41*p.y+f*5.);
   vec3 c;
   if(k<.5){
     float facing=max(.0,dot(normalize(cameraPosition.xz+vec2(.0001)),normalize(p.xz)));
     alpha*=(.265+.931*facing)*(.87+.29*glint);
     c=vec3(1.55,1.52,1.36)*(core+.079*g);
   }else if(k<1.5){
     c=vec3(.22,.961,1.37)*(.36+glint*.77)*(core+.155*g);
   }else if(k<2.5){
     float y=clamp(p.y/.71,0.,1.);
     c=vec3(.066,.255,1.36)*(.25+.62*y)*(.54+glint*.61)*(core+.234*g);
   }else{
     c=vec3(1.72,.008,.021)*(.68+.32*glint)*(core+.25*g);
   }
   gl_FragColor=vec4(c,alpha);
 }`

export function createContours(api){
  const scene=api.getScene(),car=api.getVehicle()
  const uniforms={time:{value:0},iso:{value:0},xray:{value:0},reflection:{value:0}}
  const tint=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    uniforms,transparent:true,depthTest:false,depthWrite:false,
    vertexShader:'varying vec2 uv0; void main(){uv0=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:`varying vec2 uv0; uniform float xray;
      void main(){
        vec2 p=uv0-.5;
        float h=exp(-dot(p,p)*5.);
        gl_FragColor=vec4(vec3(.0031,.0068,.0123)*(.38+h),1.-pow(1.-xray,1.7));
      }`}))
  tint.frustumCulled=false;tint.renderOrder=11
  const additive={uniforms,transparent:true,depthWrite:false,blending:T.AdditiveBlending,forceSinglePass:true}
  function ribbons(geometry,depthTest){
    return new T.Mesh(geometry,new T.ShaderMaterial({...additive,depthTest,side:T.DoubleSide,vertexShader:ribbonVertex,fragmentShader:ribbonFrag}))
  }
  const iso=ribbons(contourField(),true),lines=ribbons(huayraLines(),false)
  const reflection=new T.Mesh(lines.geometry,new T.ShaderMaterial({...additive,depthTest:false,side:T.DoubleSide,
    uniforms:{...uniforms,reflection:{value:1}},vertexShader:ribbonVertex,fragmentShader:ribbonFrag}))
  reflection.scale.y=-1;reflection.renderOrder=13;reflection.name='Huayra • reflected profile'
  iso.renderOrder=15;lines.renderOrder=14
  iso.layers.enable(1)
  // Share the real, articulated outer geometry. The Fresnel term draws
  // only broad tangent highlights; no triangle edges or interior fittings.
  const skinMaterial=new T.ShaderMaterial({...additive,depthTest:false,
    vertexShader:`
      varying vec3 n,v;
      void main(){
        vec4 mv=modelViewMatrix*vec4(position,1.);
        n=normalMatrix*normal;v=-mv.xyz;
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader:`
      varying vec3 n,v;
      uniform float xray;
      void main(){
        float f=1.-clamp(abs(dot(normalize(n),normalize(v))),.0,1.);
        float rim=.12*pow(f,5.)+.28*pow(f,19.)+.0085;
        gl_FragColor=vec4(vec3(.104,.69,1.)*rim,xray);
      }`})
  const skin=new T.Group(),links=[]
  skin.renderOrder=12
  car.traverse(m=>{
    if(!m.isMesh||!/^(Paint|Window|Light_glass|Wheel1D_3D_3DWheel1D_Tyre)(_|$)/.test(m.name))return
    const copy=new T.Mesh(m.geometry,skinMaterial)
    copy.matrixAutoUpdate=false;copy.renderOrder=12;copy.raycast=()=>{}
    skin.add(copy);links.push([m,copy])
  })
  const objects=[iso,tint,skin,lines,reflection]
  for(const obj of objects){obj.raycast=()=>{};obj.visible=false;scene.add(obj)}
  iso.name='Huayra • nested contours';tint.name='Huayra • tunnel background'
  skin.name='Huayra • translucent shell';lines.name='Huayra • luminous profiles'
  let hidden=false
  function update(seconds,isoAmount=0,xrayAmount=0){
    uniforms.time.value=seconds
    uniforms.iso.value=T.MathUtils.clamp(isoAmount,0,1)
    const x=uniforms.xray.value=T.MathUtils.clamp(xrayAmount,0,1)
    iso.visible=uniforms.iso.value>.001
    reflection.visible=lines.visible=skin.visible=tint.visible=x>.001
    if(x>.999&&!hidden&&car.visible){car.visible=false;hidden=true}
    if(x<=.999&&hidden){car.visible=true;hidden=false}
    if(!skin.visible)return
    car.updateWorldMatrix(true,true)
    for(const [source,copy] of links){
      copy.matrix.copy(source.matrixWorld)
      copy.matrixWorldNeedsUpdate=true
      copy.visible=source.visible
    }
  }
  return {update,dispose(){
    if(hidden)car.visible=true
    for(const obj of objects)obj.removeFromParent()
    for(const obj of [iso,tint,lines]){obj.geometry.dispose();obj.material.dispose()}
    reflection.material.dispose()
    skinMaterial.dispose()
  }}
}
