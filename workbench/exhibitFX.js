import * as T from 'three'

// Huayra exhibit. These are visual guides, not CFD or sensor measurements.
export function createExhibitFX(api) {
  const scene=api.getScene()
  const clock={value:0},fade={value:0}
  const uniforms={seconds:clock,amount:fade}
  const base={uniforms,blending:T.AdditiveBlending,transparent:true,depthWrite:false,
              depthTest:true,side:T.DoubleSide,forceSinglePass:true}
  const positions=[],links=[],info=[],indices=[]
  // Interpolate the profile of the nose, windscreen, canopy and rear deck.
  const anchors=[[6.8,.238],[3.7,.24],[3.1,.27],[2.5,.34],[2.18,.454],[1.78,.625],[1.40,.756],[1,.845],[.62,.987],[.22,1.158],[-.24,1.236],[-.62,1.225],[-1.14,1.153],[-1.84,1.03],[-2.32,.976],[-2.79,.937],[-3.6,.855],[-5,.78],[-6.8,.758]]
  function profile(z) {
    let i=0
    while(i+2<anchors.length&&anchors[i+1][0]>z)i++
    const [a,y]=anchors[i],[b,h]=anchors[i+1], [l,ly]=anchors[Math.max(0,i-1)],[r,ry]=anchors[Math.min(anchors.length-1,i+2)]
    const t=(z-a)/(b-a)
    return y+(h-y)*(3-2*t)*t*t+(b-a)*t*(1-t)*((h-ly)/(b-l)*(1-t)-(ry-y)/(r-a)*t)
  }
  const exp=Math.exp
  let idx=0
  function strand(route,volume,strength){
    const seed=(++idx*0.61803398875)%1
    const length=224
    let p=route(6.5),d=0
    for(let j=0;j<=length;j++){
      const z=6.5-13*j/length
      const v=route(z), ahead=route(z-.016)
      d+=Math.hypot(v[0]-p[0],v[1]-p[1],v[2]-p[2]);p=v
      let offset=positions.length/3
      for(let side of [-1,1]){
        positions.push(...v)
        links.push(...ahead)
        info.push(d,side*volume,seed,strength)
      }
      if(j<length)indices.push(offset,offset+1,offset+2,offset+1,offset+3,offset+2)
    }
  }
  for(let r=0;r<3;r++){
    for(let j=-4;j<=4;j++){
      if(r===2&&j%2) continue
      const lane=j*.172+r*.039
      strand(z=>{
        const lift=profile(z)
        const shoulder=Math.abs(lane)**2
        const offset=[0,.164,.35][r]+.072*Math.sin(3*lane+r*.6)*(.27+r*.41)
        const arch=lift+offset*(1.37-lift*.31)+.055*shoulder-.155*shoulder*exp(-((z+.4)**2)/.8)
        const wake=Math.max(0,-z-2.12)
        return [lane*(1+.238*exp(-(z*z)/4.56)+.056* Math.sin(z*2)*wake),
          arch+.013*Math.sin(3*lane+1.76*z)+.032*wake*Math.sin(wake*2+lane*5+r),z]
      },[1,.75,.59][r],[.79,.46,.32][r]*(1-.18*Math.abs(j/4)))
    }
  }
  for(let sign of [-1,1])for(let j=0;j<6;j++){
    const a=j/5
    strand(z=>{
      const side=.33+.68/(1+Math.exp((Math.abs(z-.12)-2.43)*3.55))
      const shoulder=.052*exp(-((z-1.25)**2)/.24)+.11*exp(-((z+1.47)**2)/.51)
      return [sign*(side+shoulder+.12+.066*j+.04*Math.sin(2*z+.4*j)),
       .083+.105*j+.053*Math.cos(2*z+.31*j)+.23*a*exp(-(z*z)/1.69),z]
    },.83-.041*j,.445-.033*j)
  }
  const geo=new T.BufferGeometry()
  for(const [key,data,size] of [['position',positions,3],['ahead',links,3],['flow',info,4]]){
    geo.setAttribute(key,new T.Float32BufferAttribute(data,size))
  }
  geo.setIndex(indices)
  const air=new T.Mesh(geo,new T.ShaderMaterial({...base,vertexShader:`
    attribute vec3 ahead;
    attribute vec4 flow;
    varying vec4 lane;
    varying float z;
    void main(){
      vec4 a=projectionMatrix*modelViewMatrix*vec4(position,1.);
      vec4 b=projectionMatrix*modelViewMatrix*vec4(ahead,1.);
      float ratio=projectionMatrix[1][1]/projectionMatrix[0][0];
      vec2 v=normalize((b.xy/b.w-a.xy/a.w)*vec2(ratio,1.)+vec2(1.e-9));
      a.xy+=vec2(-v.y/ratio,v.x)*a.w*.0126*flow.y;
      gl_Position=a;
      lane=vec4(flow.x,sign(flow.y),flow.zw);z=position.z;
    }`,fragmentShader:`
      varying vec4 lane;
      varying float z;
      uniform float seconds,amount;
      float sq(float a){return a*a;}
      void main(){
        float alpha=(1.-smoothstep(3.67,6.45,abs(z)))*amount*lane.w;
        float side=abs(lane.y);
        float core=exp(-sq(side*6.1));
        float halo=exp(-sq(side*2.15));
        float phase=lane.x-(5.86+1.89*lane.z)*seconds-lane.z*16.673;
        float x=fract(phase/3.71+.5)-.5;
        float band=exp(-sq(x*(x>.0?53.:5.8)));
        float pulse=exp(-sq(x*68.));
        float wave=pow(.5+.5*sin(phase*6.73+lane.z*44.),9.);
        float energy=.157+.51*band+.043*wave;
        vec3 ink=mix(vec3(.048,.62,1.02),vec3(.325,.93,1.21),lane.z);
        vec3 c=ink*energy*(core+.158*halo)+pulse*vec3(.76,1.5,1.58)*(core+.33*halo);
        gl_FragColor=vec4(c,alpha);
      }`}))
  const sonar=new T.Mesh(new T.PlaneGeometry(13,13),new T.ShaderMaterial({...base,
    vertexShader:`varying vec2 p; void main(){ vec4 v=modelMatrix*vec4(position,1.);p=v.xz;gl_Position=projectionMatrix*viewMatrix*v; }`,
    fragmentShader:`
      varying vec2 p;
      uniform float seconds,amount;
      float sq(float a){return a*a;}
      float line(float x,float width){
        float aa=max(.0012,.53*fwidth(x));
        return 1.-smoothstep(max(0.,width-aa),width+aa,abs(x));
      }
      void main(){
        vec2 q=abs(p);
        vec2 u=q-vec2(.38,1.63);
        float d=length(max(vec2(0.),u))+min(max(u.x,u.y),0.)-.75;
        if(d<-.31||d>2.78)discard;
        vec3 ice=vec3(.145,.82,1.19), blue=vec3(.035,.38,.86);
        float a=atan(p.y,p.x);
        float phi=fract(seconds*.422-a*.15915494+.07);
        float sweep=exp(-phi*15.);
        float rim=line(min(phi,1.-phi),.00075);

        float gate=1.-smoothstep(1.26,1.749,d);
        float fr=fract((d-.94*seconds)/1.31+.5)-.5;
        float flash=exp(-sq(fr*13.));
        float band=smoothstep(-.168,.135,d)*gate;
        vec3 c=band*(blue*(.015+.34*sweep+.098*flash)+ice*(.385*rim+.064*line(fr,.0037)));
        float stripe=fract((d-.12)*2.62+.5)-.5;
        float gap=smoothstep(.02,.16,abs(q.y-q.x-1.25));
        float bright=max(0.,1.-d*.485)*gap*(.75+flash*1.42+.64*sweep);
        c+=band*bright*(line(stripe,.017)*ice*.408+exp(-sq(12.*stripe))*blue*.178);
        c+=band*bright*ice*line(stripe-.058,.006)*.085;
        float outer=abs(d-1.635);
        float ticks=fract(a*32.-.25)-.5;
        c+=ice*(.22+.79*sweep)*line(ticks,.066)*(1.-smoothstep(.026,.031,outer));
        vec2 v=q-vec2(.867,p.y>0.?2.012:2.218);
        vec2 w=q-vec2(1.064,.815);
        float r=min(length(v),length(w));
        float pulse=fract(seconds*.99+.24*step(length(v),length(w)));
        vec3 point=vec3(.62,1.46,1.82);
        c+=point*(2.6*exp(-sq(r*36.))+.62*exp(-sq(r*10.))+.73*line(r-.067,.007));
        c+=ice*(.85*exp(-pulse*3.3))*line(r-.075-.5*pulse,.006);
        gl_FragColor=vec4(c,amount);
      }`}))
  sonar.rotation.x=-Math.PI/2;sonar.position.y=.009
  air.name='Exhibit • streamlines'
  sonar.name='Exhibit • sensor arcs'
  for(const o of [air,sonar]){o.visible=false;o.renderOrder=20;scene.add(o)}
  return {
    update(mode,time,opacity=1){
      clock.value=time;fade.value=Math.max(0,Math.min(1,opacity))
      air.visible=mode==='aerodynamics'&&opacity>0
      sonar.visible=mode==='radar'&&opacity>0
    },
    dispose(){for(const o of [air,sonar]){o.removeFromParent();o.geometry.dispose();o.material.dispose()}}
  }
}
