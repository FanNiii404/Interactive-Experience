// Curves and cuts in a common, unslanted letter space. No system font or bitmap.
const glyphs = [
  'M7 0H100L96 27H73V117H99L95 144H0L4 117H29V27H3Z',
  'M111 144V37H150V50Q163 37 183 37H223Q256 37 256 70V144H215V81Q215 69 201 69H173Q152 69 152 89V144Z',
  'M278 0H424L420 31H320V56H407L403 86H320V113H424L419 144H278Z',
  'M427 37H479L511 69L542 37H596L539 90L594 144H540L510 112L478 144H423L482 90Z',
].map(d=>new Path2D(d))
const clamp=x=>Math.min(1,Math.max(0,x))
const ramp=(a,b,x)=>clamp((x-a)/(b-a))
const ease=(a,b,x)=>{const f=ramp(a,b,x);return f*f*(3-2*f)}
const pulse=(t,m,w)=>Math.exp(-(((t-m)/w)**2))
const mix=(a,b,k)=>a+(b-a)*k

function gradient(ctx,x,y,x2,y2,stops) {
  const g=ctx.createLinearGradient(x,y,x2,y2)
  for(const [at,c] of stops)g.addColorStop(at,c)
  return g
}

export function drawEmblem(canvas) {
  const ctx=canvas.getContext('2d',{alpha:true})
  let seed=803
  const rnd=()=>((seed=(seed*16807)%2147483647)/2147483647)
  const streaks=Array.from({length:64},(_,i)=>({
    x:rnd(),y:(rnd()-.5)*(i<40?201:515),speed:rnd()*1.8+.8,
    w:rnd()**3*310+25,h:rnd()**4*2+.4,hot:i%8===0
  }))
  const noise=document.createElement('canvas')
  noise.width=noise.height=144
  const n=noise.getContext('2d'),pixels=n.createImageData(144,144)
  for(let i=0;i<pixels.data.length;i+=4){
    const u=rnd()*255
    pixels.data.set([u,u,u,10],i)
  }
  n.putImageData(pixels,0,0)
  const grain=ctx.createPattern(noise,'repeat')
  // All additive illumination uses the same subpixel coordinate system as the type.
  function glow(x,y,w,h,col,a) {
    if(a<.001)return
    ctx.save();ctx.translate(x,y);ctx.scale(w,h);ctx.globalCompositeOperation='lighter'
    const g=ctx.createRadialGradient(0,0,0,0,0,1)
    g.addColorStop(0,col);g.addColorStop(.29,col+'8a');g.addColorStop(1,col+'00')
    ctx.globalAlpha*=clamp(a);ctx.fillStyle=g;ctx.fillRect(-1,-1,2,2);ctx.restore()
  }
  function beam(x,y,l,w,a,hot=false) {
    if(a<.001)return
    const c=hot?'#fff9ed':'#ff082a'
    ctx.save();ctx.globalAlpha*=clamp(a);ctx.globalCompositeOperation='lighter'
    ctx.fillStyle=gradient(ctx,x-l,y,x,y,[[0,c+'00'],[.64,c+'54'],[.96,c],[1,c+'00']])
    ctx.fillRect(x-l,y,l,w);ctx.restore()
  }
  function blade(x,w,angle,opacity,bright=false) {
    if(opacity<.001)return
    ctx.save();ctx.translate(x,0);ctx.transform(1,0,-angle,1,0,0);ctx.globalAlpha*=opacity
    ctx.fillStyle=gradient(ctx,-w,0,0,0,bright?
      [[0,'#c7354300'],[.57,'#f12737'],[.94,'#ff8a8a'],[1,'#fffaf4']]:
      [[0,'#39000a00'],[.36,'#6f020e'],[.93,'#fd001b'],[1,'#ff5865']])
    ctx.fillRect(-w,-2500,w,5000)
    ctx.fillStyle='#fff9f4';ctx.fillRect(-.73,-2500,.73,5000)
    glow(-5,0,61,430,'#ff0017',.4)
    ctx.restore()
  }
  function letter(i,t,trailer) {
    const red=i>1, path=glyphs[i],a=ease(.33+.115*i,.73+.118*i,t)
    const cut=ease(2.79+.048*i,3.16+.043*i,t)
    const x=(1-a)**2*(i%2?155:-114)+cut**2*765
    const y=(1-a)*(i%2?-178:135)-cut*19
    const trace=ease(.05+.11*i,.37+.11*i,t)
    if(!trace||cut===1)return
    ctx.save();ctx.translate(x+trailer+(i===3?6:0),y);ctx.globalAlpha*=trace*(1-cut)
    if(trailer){
      ctx.globalAlpha*=.17;ctx.fillStyle=red?'#ff001a':'#ffb4aa';ctx.fill(path);ctx.restore();return
    }
    const ink=gradient(ctx,0,0,8,144,red?
      [[0,'#ff4350'],[.15,'#ff182d'],[.52,'#ef001a'],[.82,'#df0019'],[1,'#ff2c39']]:
      [[0,'#ffffff'],[.32,'#f6f8ff'],[.68,'#d5d9df'],[1,'#fafbff']])
    const fill=ease(.38+i*.133,.74+i*.146,t)
    ctx.save()
    ctx.globalAlpha*=.68+.32*fill
    ctx.lineWidth=1.15;ctx.strokeStyle=red?'#ee1229':'#d4cbd5'
    ctx.setLineDash([750*trace,820]);ctx.stroke(path);ctx.restore()
    ctx.save();ctx.globalAlpha*=fill
    ctx.translate(1.05,2.4);ctx.fillStyle=red?'#780310':'#505059';ctx.fill(path)
    ctx.translate(-1.05,-2.4)
    ctx.fillStyle=ink;ctx.fill(path)
    ctx.save();ctx.clip(path)
    const h=mix(-175,890,ease(1.34,2.56,t))
    ctx.transform(1,0,-.55,1,0,0)
    ctx.fillStyle=gradient(ctx,h-150,0,h+100,0,[[0,'#ffffff00'],[.50,'#ffffff42'],[.57,red?'#fff8ea94':'#ffffffff'],[.61,'#ffffff50'],[1,'#ffffff00']])
    ctx.fillRect(h-155,-5,263,160)
    ctx.restore()
    ctx.strokeStyle=gradient(ctx,0,0,0,144,[[0,'#fffef5c7'],[.43,'#ffffff22'],[.8,'#ffffff00'],[1,'#fff8f2a4']])
    ctx.lineWidth=.9;ctx.stroke(path)
    ctx.restore();ctx.restore()
  }
  return t=>{
    const ratio=Math.min(2,devicePixelRatio,Math.sqrt(3690000/(innerWidth*innerHeight)))
    const w=Math.round(innerWidth*ratio),h=Math.round(innerHeight*ratio)
    if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
    const unit=Math.min(w/1360,h/760)*mix(1,1.53,1-ease(.48,1.32,w/h))
    const W=w/unit,H=h/unit
    ctx.setTransform(unit,0,0,unit,w/2,h/2)
    ctx.clearRect(-W,-H,W*2,H*2)
    const fade=1-ease(3.05,3.54,t)
    ctx.fillStyle='rgba(4,4,7,'+fade+')';ctx.fillRect(-W,-H,W*2,H*2)
    const flare=pulse(t,.42,.17)+pulse(t,1.48,.175)+pulse(t,3.05,.113)
    const rush=1-ease(1.38,1.82,t)+ease(2.67,3.13,t)
    const activity=ease(0,.19,t)*(1-ease(3.08,3.56,t))
    glow(88,5,637,344,'#92000b',(.16+.35*flare)*activity)
    glow(-121,18,494,95,'#fd1830',(.035+.19*flare)*activity)
    ctx.save()
    ctx.rotate(-.09*(1-ease(1,1.76,t)))
    for(const q of streaks){
      const d=((q.x+t*q.speed*.83)%1.0-.5)*(W+570)
      beam(d,q.y,q.w*(1.22+rush),q.h,(.044+.38*rush)*activity*(q.hot?.57:1),q.hot)
    }
    ctx.restore()
    const pos=(ease(0,.56,t)*1.45-.62)*W
    beam(pos,0,W*.85,1.95,1-ease(.3,.64,t),true)
    glow(pos,0,125,4,'#ff5244',1-ease(.31,.62,t))
    glow(pos,0,47,35,'#ff341a',1-ease(.28,.58,t))
    const zoom=1+2.42*(1-ease(.88,1.73,t))**1.65+.058*(1-ease(1.73,2.80,t))+.65*ease(2.77,3.16,t)
    const drift=mix(175,-75,ease(.14,1.25,t))*(1-ease(1.12,1.74,t))
    ctx.save();ctx.rotate(-.086*(1-ease(1.12,1.73,t)))
    ctx.scale(zoom,zoom);ctx.transform(1,0,-.332,1,0,0)
    ctx.translate(-300+drift,-72)
    for(let i=0;i<4;i++){
      const echo=(pulse(t,.64+i*.09,.16)+pulse(t,2.99+i*.045,.08))*32
      if(echo>1){letter(i,t,-echo*1.85);letter(i,t,-echo)}
      letter(i,t,0)
    }
    ctx.restore()
    if(t<1.56){
      const x=mix(-W*.82,W*.88,ramp(.06,1.37,t))
      blade(x-262,191,.52,.89)
      blade(x-50,35,.52,.75,true)
      blade(x,18,.52,.93)
      blade(x+368,283,.52,.98)
    }
    const edge=mix(-335,367,ease(1.55,2.5,t))
    glow(edge,-69,109,2.5,'#fff4cb',.76*pulse(t,1.9,.14))
    glow(edge,41,135,32,'#ff0019',.42*pulse(t,2.19,.12))
    if(t>2.66){
      const x=W*mix(-.76,1.1,ease(2.67,3.34,t))
      blade(x,75,.72,.98,true);blade(x-92,284,.72,.92)
      blade(x-414,25,.72,.67,true)
      const g=pulse(t,3.07,.165)
      glow(0,7,W*.73,2+g*5,'#ff2931',g);glow(x,8,260,165,'#ff1622',g)
      beam(W*.63,7,W*1.7,2,g,true)
    }
    ctx.resetTransform()
    ctx.globalAlpha=fade*.64;ctx.fillStyle=grain;ctx.fillRect(0,0,w,h);ctx.globalAlpha=1
  }
}
