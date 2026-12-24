export function startRuntime(context,host,rig,studio) {
  const { renderer }=context, canvas=renderer.domElement
  const post=context.post
  let previous, movingAverage=16.67, frames=0, scale=1, slow=0, fast=0
  let width,height,disposed=false
  function resize() {
    width=Math.max(1,canvas.clientWidth)
    height=Math.max(1,canvas.clientHeight)
    const dpr=Math.min(window.devicePixelRatio||1,1.75,Math.sqrt(3686400/(width*height)))
    const w=Math.round(width*dpr*scale), h=Math.round(height*dpr*scale)
    renderer.setSize(w,h,false)
    rig.resize(width,height)
    post.resize(w,h)
    studio.resize(w,h)
  }
  const observer=new ResizeObserver(resize)
  observer.observe(canvas)
  resize()
  function tick(now) {
    if (disposed) return
    if(frames>5&&!document.getElementById("screen").classList.contains("live")&&document.getElementById("film").currentTime<24.4){previous=now;return}
    const ms=previous===undefined?16.67:now-previous
    previous=now
    const dt=Math.max(0,Math.min(.0667,ms*.001))
    renderer.info.reset()
    host.update(dt)
    if (disposed) return
    studio.reflect()
    post.render(dt); if(frames===3)window.studioReady()
    // Ignore startup shader compilation, background pauses and isolated spikes.
    if (!frames) performance.mark('vehicle-first-submit')
    frames++
    if (ms>0 && ms<100 && frames>90) {
      movingAverage+=(ms-movingAverage)*.045
      slow=movingAverage>20.8?slow+1:0
      fast=movingAverage<17.6?fast+1:0
      if ((slow>105 && scale>.85) || (fast>360 && scale<1)) {
        scale=slow>105?.85:1
        slow=fast=0
        resize()
      }
    }
  }
  renderer.setAnimationLoop(tick)
  return function stop(){
    if (disposed) return
    disposed=true
    renderer.setAnimationLoop(null)
    observer.disconnect()
  }
}
