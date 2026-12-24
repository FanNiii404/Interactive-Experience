export function soundSystem(){
 let ac,master,bank={},active={},voices=new Set(),mute=false,loading,last=0
 const smooth=(p,to,t=.085)=>p.setTargetAtTime(to,ac.currentTime,t)
 function wake(){
  if(!ac){
   ac=new AudioContext()
   master=ac.createGain();master.gain.value=mute?0:.82
   const limit=ac.createDynamicsCompressor()
   limit.threshold.value=-11;limit.knee.value=11;limit.ratio.value=6;limit.attack.value=.003;limit.release.value=.22
   master.connect(limit);limit.connect(ac.destination)
   loading=Promise.all(['rev','pull','pop','road','idle','fly'].map(async k=>bank[k]=await ac.decodeAudioData(window.bytes(k+'.wav'))))
   let noise=bank.hiss=ac.createBuffer(2,ac.sampleRate*4,ac.sampleRate)
   for(let i=0;i<2;i++){let c=noise.getChannelData(i),q=0;for(let j=0;j<c.length;j++){q=q*.87+.13*(Math.random()*2-1);c[j]=q*1.34}}
  }
  if(ac.state==='suspended')ac.resume().catch(()=>{})
 }
 function src(name,vol,rate=1,pan=0,loop=false,offset=0,seconds){
  const b=bank[name];if(!b)return
  const s=ac.createBufferSource(),g=ac.createGain(),p=ac.createStereoPanner()
  s.buffer=b;s.playbackRate.value=rate;s.loop=loop
  g.gain.value=vol;p.pan.value=pan;s.connect(g);g.connect(p);p.connect(master)
  let v={s,g,p,name}
  voices.add(v);s.onended=()=>{voices.delete(v);s.disconnect();g.disconnect();p.disconnect()}
  if(seconds)s.start(0,offset,seconds);else s.start(0,offset)
  return v
 }
 function play(name,level=1,pan=0){
  if(!ac||mute)return
  if(!bank[name]&&name!=='tick'&&name!=='hinge'&&name!=='ping'){loading.then(()=>play(name,level,pan));return}
  if(name==='tick'||name==='hinge'||name==='ping'){
   const time=ac.currentTime,k=name==='hinge',r=name==='ping',v=ac.createOscillator(),g=ac.createGain()
   v.frequency.value=r?850:k?155:880
   v.frequency.exponentialRampToValueAtTime(r?635:k?51:316,time+(k?.18:.065))
   g.gain.setValueAtTime(.0001,time);g.gain.exponentialRampToValueAtTime((k?.087:r?.053:.04)*level,time+.005)
   g.gain.exponentialRampToValueAtTime(.0001,time+(k?.29:.15))
   v.connect(g).connect(master);v.start();v.stop(time+.35)
   if(k){const z=src('hiss',.001,.85,0,false,0,.48);smooth(z.g.gain,.12,.032);z.g.gain.setTargetAtTime(0,time+.23,.065)}
   return
  }
  const v=src(name,level,1,pan)
  if(name==='fly')smooth(v.p.pan,-pan*.8,.52)
 }
 function bed(name,vol,rate,filter){
  if(!bank[name])return
  let v=active[name]
  if(!v&&vol>.0001){
   v=active[name]=src(name,.0001,rate,0,true)
   if(filter){v.f=ac.createBiquadFilter();v.f.type='lowpass';v.s.disconnect();v.s.connect(v.f);v.f.connect(v.g)}
  }
  if(!v)return
  smooth(v.g.gain,vol,vol?.12:.094);smooth(v.s.playbackRate,rate,.065)
  if(filter)smooth(v.f.frequency,filter,.16)
  if(vol<=0&&v.g.gain.value<.00025){v.s.stop();delete active[name]}
 }
 function update(t,speed,air,inspect,cruise,gear){
  if(!ac||t-last<.035)return
  last=t
  const k=Math.min(speed/56,1)
  bed('hiss',air?.52+.13*Math.sin(2.4*t)+.04*Math.sin(4*t):k*.4+inspect*.14,air?1.15:.8+k*.32,air?1230+445*Math.cos(t*1.74):464+k*760)
  bed('road',speed?(cruise?.52:.88):0,.72+.32*k+.095*gear+.027*Math.sin(t*2.75),cruise?2400:6350)
  bed('idle',speed?.4:0,.94+.43*k)
 }
 function stop(){
  if(!ac)return
  for(const v of voices){smooth(v.g.gain,0,.032);v.s.stop(ac.currentTime+.16)}
  active={}
 }
 return {wake,play,update,stop,setMute(b){mute=b;if(ac)smooth(master.gain,b?0:.82,.035)},get mute(){return mute},get state(){return [ac?.state,Object.keys(bank),voices.size]}}
}
