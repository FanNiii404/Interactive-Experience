// One reusable media element for the opening, including subsequent model swaps.
// Use the playback head as the picture clock so dropped frames never delay a hit.
export function launchSound(audio) {
 const track = new Audio()
 track.preload = 'auto'
 track.src = window.asset('inex.wav').replace('application/octet-stream','audio/wav')
 let mode = 'off', ticket = 0, prompt, since, lastHead
 function unlock(e) {
  if (mode !== 'blocked' || !e.isTrusted) return
  if (e.type === 'keydown' && (e.repeat || !['Enter',' '].includes(e.key))) return
  if (e.type === 'pointerup' && e.button !== 0) return
  e.preventDefault()
  e.stopImmediatePropagation()
  start()
 }
 function gate(show) {
  if (show === !!prompt) return
  if (show) {
   prompt = document.createElement('div')
   prompt.className = 'ignition'
   prompt.setAttribute('role','button')
   prompt.tabIndex = 0
   prompt.innerHTML = '<span aria-hidden="true"></span>点击任意处启动'
   document.body.appendChild(prompt)
   prompt.focus({preventScroll:true})
  } else {
   prompt.remove()
   prompt = null
  }
  for (const key of ['click','pointerup']) {
   if (show) window.addEventListener(key,unlock,true)
   else window.removeEventListener(key,unlock,true)
  }
 }
 function quiet() {
  ticket++
  track.pause()
  gate(false)
  mode = 'silent'
 }
 async function start() {
  const id = ++ticket
  mode = 'pending'
  since = performance.now()
  try {
   await track.play()
   if (id !== ticket) return
   mode = 'playing'
   lastHead = track.currentTime
   since = performance.now()
   gate(false)
  } catch (error) {
   if (id !== ticket) return
   if (error.name === 'NotAllowedError') {
    mode = 'blocked'
    gate(true)
   } else quiet()
  }
 }
 function visibility() {
  if (mode === 'silent' || mode === 'off' || mode === 'blocked') return
  if (document.hidden) {
   ticket++
   mode = 'hidden'
   track.pause()
  } else if (mode === 'hidden') start()
 }
 return {
  play() {
   track.currentTime = 0
   if (audio.mute || track.error) { quiet(); return }
   document.addEventListener('visibilitychange',visibility)
   if (document.hidden) mode = 'hidden'
   else start()
  },
  tick(time,dt) {
   if (mode === 'playing') {
    const head = track.currentTime
    if (track.ended) return track.duration
    if (head > lastHead) { lastHead = head; since = performance.now() }
    if (performance.now() - since < 1500) return Math.max(time,head)
    quiet()
   }
   if (mode === 'pending' && !document.hidden && performance.now()-since > 3000) quiet()
   return mode === 'silent' ? time+dt : time
  },
  // The normal input guard owns keydown while the canvas is inert.
  unlock,
  stop() {
   document.removeEventListener('visibilitychange',visibility)
   quiet()
   mode = 'off'
  }
 }
}
