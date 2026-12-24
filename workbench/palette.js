const storageKey='huayra.userPaint.v1'
const clamp=x=>Math.min(1,Math.max(0,x))
function parse(value){
 const m=/^#?([\da-f]{6})$/i.exec(String(value).trim())
 return m?'#'+m[1].toLowerCase():null
}
function hsv(hex,hue){
 const [r,g,b]=hex.slice(1).match(/../g).map(x=>parseInt(x,16)/255)
 const v=Math.max(r,g,b),d=v-Math.min(r,g,b)
 if(!d)return [hue,0,v]
 const h=v===r?(g-b)/d:v===g?2+(b-r)/d:4+(r-g)/d
 return [(h*60+360)%360,d/v,v]
}
function rgb(h,s,v){
 return '#'+[5,3,1].map(n=>{
  const k=(n+h/60)%6
  return Math.round(255*v*(1-s*clamp(Math.min(k,4-k)))).toString(16).padStart(2,'0')
 }).join('')
}
const css=`
#palette #paintPicker{background:conic-gradient(#f27068,#efc649,#91d85e,#47ddd5,#5482ed,#b781f2,#ed72a7,#f27068);color:white}
#paintPicker:before{content:"";position:absolute;inset:13%;border-radius:50%;background:var(--chip,#202124);box-shadow:inset 0 0 0 1px #0003}
#paintPicker:not(.active):after{content:"";position:absolute;width:34%;height:34%;background:linear-gradient(white,white) center/100% 1.4px no-repeat,linear-gradient(white,white) center/1.4px 100% no-repeat}
#paintPicker[aria-expanded=true]{outline:1px solid var(--accent);outline-offset:3px}
#paintPane{position:fixed;z-index:6;right:max(12px,1.38vw);bottom:calc(var(--foot) + 5.5em);font-size:clamp(13px,1vw,17px);width:17.5em;max-width:calc(100vw - 20px);max-height:calc(100% - var(--foot) - 6em);overflow:auto;display:grid;grid-template-columns:minmax(0,1fr);gap:.8em;padding:1.16em;border:1px solid #e6c19450;border-radius:1.45em;background:linear-gradient(145deg,#34343588,transparent 72%),#101113dc;box-shadow:inset 0 1px #ffffff0c,0 16px 50px #0005;letter-spacing:.05em;animation:paintRise .24s ease-out}
@keyframes paintRise{from{opacity:0;transform:translateY(8px)}}
@media(prefers-reduced-motion:reduce){#paintPane{animation:none}}
.paint-edit #rail{visibility:hidden}
#paintPane .paint-row{display:flex;align-items:center;justify-content:space-between;gap:.6em}
#paintTitle{display:flex;align-items:center;gap:.75em;letter-spacing:.12em}
#paintTitle:before{content:"";width:1.45em;height:1px;background:var(--accent)}
#paintPane .paint-chip{display:flex;align-items:center;color:#d4d3d0;gap:.44em;font-size:.88em;min-height:2em}
#paintPane button.paint-chip:hover{color:var(--accent)}
#paintPane .paint-chip i{background:var(--swatch);border-radius:50%;box-shadow:inset 0 0 0 1px #ffffff36;width:1.3em;height:1.3em}
#paintSV,#paintHue{position:relative;touch-action:none;cursor:crosshair;outline-offset:3px}
#paintSV{height:8.6em;border-radius:.68em;background:linear-gradient(transparent,#000),linear-gradient(90deg,#fff,transparent),var(--tone)}
#paintHue{height:1.7em;cursor:ew-resize}
#paintHue:before{content:"";position:absolute;inset:25% 0;border-radius:1em;background:linear-gradient(90deg,#f00,#ff0,#0f0,#0ff,#00f,#f0f,#f00)}
#paintHue i,#paintSV i{position:absolute;top:50%;width:1.1em;height:1.1em;border:2px solid white;box-shadow:0 0 0 1px #15151568,0 2px 4px #0006;border-radius:50%;transform:translate(-50%,-50%);pointer-events:none;background:var(--tone)}
#paintSV i{background:var(--preview)}
#paintPane .paint-code{display:flex;align-items:center;padding-left:.85em;background:#0003;border:1px solid #fff2;border-radius:.76em;color:#bcb9b5;font-size:.91em;letter-spacing:.12em}
#paintHex{min-width:0;flex:1;padding:0 .6em;background:none;color:white;outline:none;border:none;font:1.13em monospace;letter-spacing:.05em;text-transform:uppercase;user-select:text;-webkit-user-select:text}
#paintHex[aria-invalid=true]{color:#ff9988}
#paintPane .paint-code:focus-within{border-color:#f3c89885}
#paintCopy{font-size:.98em;color:var(--accent);padding:0 .9em;height:3em}
#paintPane .paint-actions button{flex:1;height:2.8em;border-radius:2em;border:1px solid #fff2;letter-spacing:.12em}
#paintPane #paintApply{color:#231e17;background:linear-gradient(120deg,#f5d9b7,#dcaf7f)}
#paintPane #paintApply:hover{filter:brightness(1.09)}
@media(max-width:710px){
 .paint-edit #bottom,.paint-edit #hints{visibility:hidden}
 .paint-edit #rail{visibility:visible}
 #paintPane{right:50%;transform:translateX(50%);bottom:max(10px,env(safe-area-inset-bottom));max-height:calc(100% - 20px);width:min(94vw,390px);gap:8px;padding:14px;animation:none}
 #paintSV{height:clamp(66px,12vh,116px)}
 #paintHex{font-size:16px}
 #paintHue{height:26px}
 #paintPane .paint-actions button{height:40px}
 #palette{gap:clamp(5px,2vw,8px)}
}
@media(max-height:580px){
 #paintPane{font-size:12px;gap:.48em;max-height:calc(100% - 18px);bottom:9px}
 #paintSV{height:clamp(44px,22vh,90px)}
 #paintPane .paint-actions button{height:34px}
}
`
export function createPalette({preview,commit,cancel,getColor}){
 const style=document.createElement('style')
 style.textContent=css;document.head.append(style)
 const button=document.createElement('button')
 button.id='paintPicker';button.title='自定义车漆'
 button.setAttribute('aria-label',button.title)
 button.setAttribute('aria-haspopup','dialog')
 button.setAttribute('aria-controls','paintPane')
 button.setAttribute('aria-expanded','false')
 document.getElementById('palette').append(button)
 const pane=document.createElement('section')
 pane.id='paintPane';pane.hidden=true;pane.className='frost'
 pane.setAttribute('role','dialog');pane.setAttribute('aria-labelledby','paintTitle')
 pane.innerHTML=`
  <div class="paint-row"><span id="paintTitle">自定义车漆</span><button id="paintLast" class="paint-chip" hidden><i></i>上次用色</button></div>
  <div id="paintSV" tabindex="0" role="group" aria-label="左右调饱和度，上下调明度"><i></i></div>
  <div id="paintHue" tabindex="0" role="slider" aria-label="色相" aria-valuemin="0" aria-valuemax="360"><i></i></div>
  <div class="paint-row"><button class="paint-chip" id="paintOriginal" title="恢复当前色"><i></i>当前色</button><span class="paint-chip" id="paintSample">预览<i></i></span></div>
  <div class="paint-code"><label for="paintHex">HEX</label><input id="paintHex" size="7" spellcheck="false" autocomplete="off" maxlength="7" aria-label="六位十六进制色值"><button id="paintCopy" aria-live="polite">复制</button></div>
  <div class="paint-row paint-actions"><button id="paintCancel">撤销</button><button id="paintApply">应用</button></div>`
 document.getElementById('app').append(pane)
 const q=id=>pane.querySelector('#paint'+id)
 const sv=q('SV'),hue=q('Hue'),input=q('Hex'),copy=q('Copy'),apply=q('Apply'),last=q('Last')
 let h=202,s=0,v=1,hex,original,saved,timer
 try{saved=parse(localStorage.getItem(storageKey))}catch{}
 function sync(value){
  const color=parse(value)
  button.classList.toggle('active',!!color)
  button.style.setProperty('--chip',color||'')
  button.setAttribute('aria-pressed',String(!!color))
 }
 function draw(editing=false){
  pane.style.setProperty('--tone','hsl('+h+' 100% 50%)')
  pane.style.setProperty('--preview',hex)
  sv.firstChild.style.left=s*100+'%';sv.firstChild.style.top=(1-v)*100+'%'
  hue.firstChild.style.left=h/3.6+'%';hue.setAttribute('aria-valuenow',Math.round(h))
  sv.title='饱和度 '+Math.round(s*100)+'% · 明度 '+Math.round(v*100)+'%'
  q('Sample').style.setProperty('--swatch',hex)
  if(!editing)input.value=hex.toUpperCase()
  input.setAttribute('aria-invalid','false')
  apply.disabled=copy.disabled=false;copy.textContent='复制'
 }
 function open(){
  if(!pane.hidden)return
  original=hex=parse(getColor())||'#ffffff'
  ;[h,s,v]=hsv(hex,h)
  q('Original').style.setProperty('--swatch',original)
  last.hidden=!saved
  if(saved)last.style.setProperty('--swatch',saved)
  draw();pane.hidden=false;button.setAttribute('aria-expanded','true')
  document.body.classList.add('paint-edit')
  sv.focus({preventScroll:true})
 }
 function hide(){
  pane.hidden=true;button.setAttribute('aria-expanded','false')
  document.body.classList.remove('paint-edit')
  button.focus({preventScroll:true})
 }
 function close(){
  if(pane.hidden)return
  hide();cancel()
 }
 function setHSV(a,b,c){
  if(![a,b,c].every(Number.isFinite))return
  open();h=clamp(a/360)*360;s=clamp(b);v=clamp(c)
  hex=rgb(h,s,v);draw();preview(hex)
 }
 function sample(color,editing=false){
  hex=color;[h,s,v]=hsv(hex,h);draw(editing);preview(hex)
 }
 for(const el of [sv,hue]){
  function drag(e){
   const r=el.getBoundingClientRect(),x=clamp((e.clientX-r.left)/r.width)
   if(el===sv)setHSV(h,x,1-(e.clientY-r.top)/r.height)
   else setHSV(x*360,s,v)
  }
  el.onpointerdown=e=>{if(e.button===0){el.setPointerCapture(e.pointerId);drag(e)}}
  el.onpointermove=e=>{if(el.hasPointerCapture(e.pointerId))drag(e)}
  el.onkeydown=e=>{
   const delta={ArrowLeft:-1,ArrowDown:-1,ArrowRight:1,ArrowUp:1}[e.key]
   if(!delta)return
   e.preventDefault()
   const d=delta*(e.shiftKey?10:1)
   if(el===hue)setHSV(h+d,s,v)
   else if(e.key==='ArrowLeft'||e.key==='ArrowRight')setHSV(h,s+d/100,v)
   else setHSV(h,s,v+d/100)
  }
 }
 input.oninput=()=>{
  const color=parse(input.value)
  if(color)sample(color,true)
  else{apply.disabled=copy.disabled=true;input.setAttribute('aria-invalid','true')}
 }
 input.onblur=()=>{if(parse(input.value))input.value=hex.toUpperCase()}
 input.onkeydown=e=>{if(e.key==='Enter')apply.click()}
 copy.onclick=async()=>{
  const text=hex.toUpperCase()
  let ok=false
  try{await navigator.clipboard.writeText(text);ok=true}catch{
   input.focus();input.select()
   try{ok=document.execCommand('copy')}catch{}
  }
  clearTimeout(timer);copy.textContent=ok?'已复制':'请手动复制'
  timer=setTimeout(()=>copy.textContent='复制',1600)
 }
 button.onclick=()=>pane.hidden?open():close()
 q('Original').onclick=()=>sample(original)
 last.onclick=()=>sample(saved)
 q('Cancel').onclick=close
 apply.onclick=()=>{
  saved=hex
  try{localStorage.setItem(storageKey,hex)}catch{}
  hide();sync(hex);commit(hex)
 }
 document.addEventListener('pointerdown',e=>{
  if(!pane.hidden&&!pane.contains(e.target)&&!button.contains(e.target))close()
 },true)
 document.addEventListener('keydown',e=>{
  if(!pane.hidden&&e.key==='Escape'){e.preventDefault();e.stopPropagation();close()}
 },true)
 return {open,close,sync,setHSV,get visible(){return !pane.hidden}}
}
