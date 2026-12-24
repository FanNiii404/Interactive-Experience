// InEx in a 100-unit cap height. The shear is shared by the type, shutters
// and construction lines, so their edges meet even on a very wide display.
const word = new Path2D([
 'M0 0H64V21H48V79H64V100H0V79H16V21H0Z',
 'M72 100V26H99V35L111 26H139L154 40V100H124V50H102V100Z',
 'M164 0H242V23H195V39H234V60H195V77H241V100H164Z',
 'M253 26H285L299 46L314 26H348L318 62L348 100H313L298 79L282 100H248L280 62Z'
].join(''))
const slope=.57735
const clamp=x=>Math.max(0,Math.min(1,x))
const ramp=(a,b,x)=>clamp((x-a)/(b-a))
const ease=(a,b,x)=>{const v=ramp(a,b,x);return v*v*(3-2*v)}
const pulse=(x,at,w)=>Math.exp(-(((x-at)/w)**2))
const mix=(a,b,r)=>a+(b-a)*r
function gradient(c,x,y,a,b,stops) {
 const g=c.createLinearGradient(x,y,a,b)
 for(const [at,col] of stops)g.addColorStop(at,col)
 return g
}
function pool(c,x,y,width,height,color,amount){
 if(amount<.001)return
 c.save();c.translate(x,y);c.scale(width,height)
 c.globalCompositeOperation='lighter'
 c.globalAlpha*=clamp(amount)
 const g=c.createRadialGradient(0,0,0,0,0,1)
 for(const [f,a] of [[0,'ff'],[.28,'b6'],[.56,'50'],[.79,'12'],[1,'00']])g.addColorStop(f,color+a)
 c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore()
}
function panel(c,at,width,top,bot,paint,opacity=1) {
 if(opacity<.001||width<=0||bot<=top)return
 c.save();c.globalAlpha*=clamp(opacity);c.fillStyle=paint
 c.fillRect(at,top,width,bot-top);c.restore()
}
function trace(c,x,y,u,v,w,col,a){
 if(a<.001)return
 c.save();c.globalAlpha*=clamp(a)
 c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.lineWidth=w;c.strokeStyle=col;c.stroke();c.restore()
}

// The first two wipes run on the same axis. The centre band becomes the
// blue field behind the large letterforms as it passes the lens.
function ignition(c,t) {
 const expand=ease(.31,.76,t)
 const scale=1+.081*ease(0,.31,t)+.66*expand+5.6*expand**5
 const fade=1-ease(.55,.75,t)
 pool(c,0,-12,1170,490,'#0c36ff',.88*ease(.24,.74,t))
 if(fade<=0)return
 c.save();c.scale(scale,scale);c.transform(1,0,-slope,1,0,0)
 c.globalAlpha=fade
 const blue=gradient(c,0,-392,0,402,[[0,'#00001900'],[.18,'#082ad7'],[.54,'#1b51ff'],[.8,'#0d3fe5'],[1,'#00041c00']])
 const sky=gradient(c,-168,-365,-260,317,[[0,'#00031b00'],[.19,'#31c2ff'],[.365,'#f8ffff'],[.47,'#81faff'],[.64,'#05aaff'],[.9,'#003fc6'],[1,'#04112800']])
 const red=gradient(c,0,-394,0,392,[[0,'#28000d00'],[.2,'#e10019'],[.51,'#ff001a'],[.8,'#ed001a'],[1,'#41001400']])
 const first=ease(.01,.213,t),mid=ease(.123,.316,t),last=ease(.192,.422,t)
 panel(c,-283,183,-390,mix(-372,341,first),sky,first)
 panel(c,-100,196,mix(365,-382,mid),380,blue,mid)
 panel(c,96,184,-390,mix(-380,377,last),red,last)
 const cut=ease(0,.055,t)*(1-ease(.105,.262,t))
 panel(c,-103,6,-405,360,'#c3e9ff',cut)
 panel(c,92,6,-412,417,'#91a8ff',cut)
 panel(c,-286,4,-372,341,'#30b3ff',first*(1-expand))
 panel(c,92,4,-382,366,'#ff4b86',last*(1-expand)*.65)
 pool(c,-183,-100,233,278,'#2bcdff',first*(1-expand)*.69)
 c.restore()
}

function largeType(c,t) {
 const intro=ease(.87,1.17,t),swell=ease(1.21,2.69,t)
 const wash=ease(2.49,2.89,t),exit=ease(2.67,3.22,t)
 const slide=ease(.946,1.245,t)
 const sweep=ease(2.11,2.52,t)
 const flash=pulse(t,2.443,.098)
 const white=ease(2.304,2.423,t)*(1-ease(2.57,2.71,t))
 const awake=ease(.85,1.25,t)
 pool(c,0,-2,1180,506,'#0c36ff',(.88-.41*awake+.28*flash)*(1-wash))
 pool(c,-74,0,911,370,'#031ca8',(.13+.33*pulse(t,1.27,.36))*(1-wash))
 const a=(1-ease(3.14,3.34,t))*ease(.82,.975,t)
 if(!a)return
 c.save();c.globalAlpha=a
 c.scale(2.95+.115*swell,2.95+.115*swell)
 c.transform(1,0,-slope,1,0,0)
 const bar=gradient(c,0,-91,0,92,[[0,'#00115b00'],[.2,'#0a30be96'],[.23,'#0939f9'],[.52,'#206aff'],[.78,'#1046f1'],[.8,'#0b32d165'],[1,'#0d197a00']])
 const start=mix(-336,-193,slide)
 const x1=start-32+32*swell+111*exit
 const x2=mix(46,-135,slide)+13*swell+45*exit
 const x3=mix(67,-112,slide)+12*swell
 panel(c,x1-23,19,-81,82,bar,.18*(1-exit))
 panel(c,x1,mix(10,59,ease(1.19,1.98,t))*(1-exit),-90,91,bar,.89)
 panel(c,x1+.4,1,-50,50,'#397eff',.45)
 panel(c,x2,mix(6,10,intro)*(1-exit*.62),-103,104,bar,1)
 panel(c,x2+.4,1.3,-98,99,'#86caff',(1-intro)*.85)
 panel(c,x3-15,12,-86,87,bar,(1-wash)*.43)
 panel(c,x3-51,31,-90,91,bar,.94*pulse(t,2.46,.24))
 const ink=gradient(c,0,-51,0,53,[[0,'#143dfa'],[.55,'#1b69ff'],[1,'#0839ed']])
 const offset=mix(-343,-113,slide)+12*swell
 c.save()
 const slit=ease(2.56,2.82,t)
 const left=-255+430*slit
 c.beginPath();c.rect(left,-79,Math.max(0,235-left-67*exit),158);c.clip()
 c.translate(offset,-50);c.scale(.946,1)
 c.fillStyle=ink;c.fill(word)
 c.save();c.clip(word)
 pool(c,79,49,264,115,'#23c9ff',pulse(t,1.238,.255)*.84)
 const glint=mix(-125,444,sweep)
 const s=gradient(c,glint-182,0,glint+34,0,[[0,'#225bff00'],[.48,'#63eaff'],[.92,'#eafcff'],[1,'#b5faff00']])
 panel(c,glint-182,222,-1,101,s,ease(2.16,2.34,t))
 panel(c,-4,365,-5,102,'#ffffff',white)
 c.restore()
 c.restore()
 // Fast sliced exposures at the edges of the large mark.
 const f=1-ease(1.125,1.43,t)
 for(let j=0;j<5;j++){
  const width=6+15*(j%2)
  panel(c,offset-j*30-12,width,-96,97,bar,f*(.74-j*.08))
 }
 const blade=mix(-259,258,sweep)
 panel(c,blade-41,40,-50,50,'#faffff',pulse(t,2.247,.053))
 pool(c,blade,0,99,75,'#70c0ff',.59*pulse(t,2.271,.107))
 if(t>2.6) {
  const shut=ease(2.6,3.24,t)
  panel(c,mix(-236,-84,shut),46*(1-shut),-99,99,bar,.9)
  panel(c,mix(-96,-77,shut),6*(1-shut),-90,90,bar,.8)
  panel(c,mix(136,-79,shut),11*(1-shut),-94,94,bar,.7)
 }
 c.restore()
}

function signature(c,t) {
 const assemble=ease(3.74,4.167,t)
 const lock=ease(3.9,4.18,t)
 const rest=ease(4.23,5.15,t)
 const cut=ease(5.12,5.54,t)
 c.save()
 c.globalAlpha=1-cut
 const scale=1.045+.51*(1-ease(.72,1.35,innerWidth/innerHeight))
 c.scale(scale,scale)
 const top=-50,bot=50,side=231
 pool(c,0,0,536,311,'#072af9',(.84*assemble+.15*pulse(t,3.82,.071))*(1-rest))
 pool(c,-44,0,381,194,'#124bff',.74*pulse(t,4.17,.32))
 const end=mix(-981,side-slope*50,ease(3.28,3.658,t))
 const tail=mix(-1110,-226,ease(3.442,3.81,t))
 const a=1-ease(3.83,4.08,t)
 const k=1-ease(4.16,4.63,t)
 trace(c,tail,top,end,top,1.32,'#c9deff',a*.81)
 trace(c,side-slope*50,top,side-slope*50,mix(top,bot,ease(3.64,3.715,t)),1.36,'#e0e7ff',a)
 trace(c,side-slope*50,bot,mix(side-slope*50,-1090,ease(3.704,3.978,t)),bot,1.27,'#dceaff',a*.88)
 c.transform(1,0,-slope,1,0,0)
 const on=ease(3.73,3.838,t)
 const bloom=pulse(t,4.15,.22)
 for(let i=0;i<3;i++) {
  const x=-230+i*37
  const delay=[.0,.105,.163][i]
  const enter=ease(3.82+delay,4.07+delay,t)
  const h=145+36*pulse(t,3.97+i*.043,.126)
  const hi=mix(26,-41,enter)+8*rest
  const A=i===0?'#23d6ff':i===1?'#0b4bff':'#ff022b'
  const B=i===0?'#008eff':i===1?'#0832f3':'#f20012'
  const T=i===0?'#dfffff':i===1?'#44aaff':'#ff297b'
  const stops=[[0,B+'00'],[.22,B+'55'],[.39,A],[.54,T],[.66,B],[.845,B+'53'],[1,B+'00']]
  const dy=i===0?hi:i===1?4:-hi
  panel(c,x,36,dy-h,dy+h,gradient(c,0,dy-h,0,dy+h,stops),enter*(1-.28*rest))
  panel(c,x,36,top,bot,gradient(c,0,-83+dy,0,84+dy,[[0,B+'20'],[.5,A],[1,B+'70']]),enter*.56)
  const sweep=ease(3.726+delay,4.06+delay,t)
  const edgeX=x+36
  const lineHead=mix(-186,337,sweep)
  const r=gradient(c,0,lineHead-479,0,lineHead,[[0,A+'00'],[.43,'#fbffff'],[1,'#c7eaff20']])
  panel(c,edgeX-1,1.6,lineHead-479,lineHead,r,ease(3.72+delay,3.81+delay,t)*(1-rest))
  panel(c,x,.96,-h-9,h+10,gradient(c,0,-h,0,h,[[0,A+'00'],[.49,'#d7efff'],[1,A+'00']]),enter*.76)
  pool(c,x+19,dy,50,91,i===2?'#ff0034':'#09a5ff',enter*(.12+.6*bloom))
 }
 trace(c,-230,top,-230,bot,1.22,'#a9eeff',assemble*.71)
 trace(c,-230,top,-117,top,1.16,'#a9dbff',assemble*.68)
 trace(c,-230,bot,-117,bot,1.16,'#a9dbff',assemble*.74)
 const edgeY=mix(331,-264,ease(3.712,4.12,t))
 panel(c,-118,1.48,edgeY-268,edgeY+268,gradient(c,0,edgeY-268,0,edgeY+268,[[0,'#bcf0ff00'],[.52,'#f8fcff'],[1,'#e1edff00']]),on*k)
 c.translate(-117,-50)
 const blink=.96-.85*pulse(t,3.992,.051)
 const outline=ease(4.29,4.74,t)
 c.save();c.globalAlpha*=on
 c.fillStyle=gradient(c,0,0,348,100,[[0,'#e1faff'],[.58,'#fff'],[1,'#f4f8ff']])
 c.save();c.globalAlpha*=blink*(1-outline);c.fill(word);c.restore()
 c.save();c.clip(word)
 const travel=mix(405,-136,ease(4.21,4.86,t))
 pool(c,travel,56,189,143,'#8cdaff',.76*(1-rest))
 pool(c,20,61,116,123,'#324dff',.69*outline)
 panel(c,0,396,0,100,gradient(c,0,0,177,0,[[0,'#eafaffde'],[.33,'#9cb2ff51'],[1,'#436aef05']]),outline)
 c.restore()
 c.strokeStyle='#e0eeff';c.lineWidth=1.68;c.lineJoin='round';c.stroke(word)
 c.restore()
 pool(c,7,62,119,87,'#3c68ff',lock*(.48-.3*rest))
 c.restore()
}

export function drawEmblem(canvas) {
 const c=canvas.getContext('2d',{alpha:true})
 const small=document.createElement('canvas')
 const blur=small.getContext('2d',{alpha:false})
 return t=>{
  const dpr=Math.min(2,devicePixelRatio,Math.sqrt(3690000/(innerWidth*innerHeight)))
  const w=Math.round(innerWidth*dpr),h=Math.round(innerHeight*dpr)
  if(canvas.width!==w||canvas.height!==h){
   canvas.width=w;canvas.height=h
   small.width=Math.max(1,Math.round(w/7));small.height=Math.max(1,Math.round(h/7))
  }
  c.resetTransform();c.clearRect(0,0,w,h)
  if(t>=5.8)return
  const unit=Math.min(w/1600,h/819)
  c.setTransform(unit,0,0,unit,w/2,h/2)
  c.fillStyle='#020207';c.fillRect(-w/unit,-h/unit,w*2/unit,h*2/unit)
  if(t<.85)ignition(c,t)
  else if(t<3.29)largeType(c,t)
  else signature(c,t)
  c.resetTransform()
  // A downsampled exposure softly blooms bright edges without rasterizing type.
  if(t<5.27){
   blur.drawImage(canvas,0,0,small.width,small.height)
   c.save();c.globalCompositeOperation='lighter'
   for(const dy of [-1,1])for(const dx of [-1,1]){
    c.globalAlpha=.04
    c.drawImage(small,dx*unit*4,dy*unit*4,w,h)
   }
   c.restore()
  }
  if(t>5.27){
   c.save();c.globalCompositeOperation='destination-out'
   c.globalAlpha=ease(5.27,5.79,t);c.fillRect(0,0,w,h);c.restore()
  }
 }
}
