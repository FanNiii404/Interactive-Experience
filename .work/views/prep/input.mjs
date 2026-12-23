import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const browser=await chromium.launch({headless:true,args:['--disable-gpu']})
try {
  const page=await browser.newPage({viewport:{width:1280,height:720}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.setContent('<canvas width="1280" height="720" style="opacity:.72"></canvas>')
  await page.addScriptTag({path:'.work/views/prep/mock.js'})
  const drag=async()=>{
    await page.mouse.move(442,331)
    await page.mouse.down()
    await page.mouse.move(889,472,{steps:5})
    await page.mouse.up()
    return await page.evaluate(()=>advance())
  }
  const wheel=async(d)=>{
    await page.mouse.wheel(0,d)
    await page.waitForTimeout(40)
    return await page.evaluate(()=>advance())
  }
  const diff=(a,b)=>Math.max(...a.map((v,i)=>Math.abs(v-b[i])))
  const near=(a,b)=>diff(a,b)<1e-7
  const start=await page.evaluate(()=>set('side'))
  const moved=await drag()
  assert.ok(diff(moved,start)>.1)
  const zoomed=await wheel(-300)
  assert.ok(diff(moved,zoomed)>.1)
  const locked=await page.evaluate(()=>{rig.setControlsEnabled(false);return set('driver')})
  assert.ok(near(locked,await drag()))
  assert.ok(near(locked,await wheel(-300)))
  await page.evaluate(()=>{rig.setControlsEnabled(true);rig.setCameraPreset('gauges',1.2)})
  const fade=await drag()
  assert.ok(near(fade,locked))
  const after=await page.evaluate(()=>advance(80))
  assert.ok(near(after,await page.evaluate(()=>set('gauges'))))
  const movedInside=await drag()
  assert.ok(near(movedInside.slice(0,3),after))
  assert.ok(diff(movedInside.slice(3,7),after.slice(3,7))>.01)
  const zoomedInside=await wheel(-900)
  assert.ok(near(zoomedInside.slice(0,3),after))
  assert.ok(zoomedInside[7]<after[7]-.1)
  assert.deepEqual(await page.evaluate(()=>cap),[true,false,false,true])
  const info=await page.evaluate(()=>{
    const results=[]
    for(const name of rig.getPresets().slice(-12)){
      const eye=set(name)
      const fixed=()=>eye.slice(0,3).every((v,i)=>Math.abs(v-snapshot()[i])<1e-8)
      let maxFov=0,minFov=Infinity
      for(let j=0;j<4;j++) {
        el.dispatchEvent(new WheelEvent('wheel',{deltaY:j%2?20000:-20000,cancelable:true}))
        const shot=advance()
        if(!fixed())throw Error('eye moved '+name)
        maxFov=Math.max(maxFov,shot[7]);minFov=Math.min(minFov,shot[7])
      }
      results.push({name,maxFov,minFov})
    }
    for(const name of rig.getPresets().slice(0,26)){
      set(name)
      for(let j=0;j<4;j++){
        const event=(type,x,y)=>el.dispatchEvent(new PointerEvent(type,{pointerType:'mouse',pointerId:1,buttons:1,clientX:x,clientY:y}))
        el.setPointerCapture=()=>{}
        el.releasePointerCapture=()=>{}
        event('pointerdown',480,390)
        event('pointermove',480+184*j,-520)
        event('pointerup',480+184*j,-520)
        el.dispatchEvent(new WheelEvent('wheel',{deltaY:-12000,cancelable:true}))
        for(let k=0;k<20;k++){
          const [x,y,z]=advance(1)
          if(y<.0949999 || (Math.abs(x)<1.3522 && y<1.31153 && Math.abs(z)<2.46392))throw Error('Camera inside '+name+' '+[x,y,z])
        }
      }
    }
    rig.setCameraPreset('paintMacro',1)
    advance(24)
    const alpha=el.style.opacity
    rig.setCameraPreset('hood',1)
    if(el.style.opacity!==alpha) throw Error('alpha changed')
    rig.resize(390,844)
    advance(64)
    if(el.style.opacity!=='0.72') throw Error('opacity not restored')
    rig.setCameraPreset('firstPerson',1)
    advance(25)
    rig.dispose()
    if(el.style.opacity!=='0.72') throw Error('dispose opacity')
    if(calls.at(-1).type!=='interrupt') throw Error('missing cancel')
    return results
  })
  console.log(info)
  assert.deepEqual(errors,[])
}finally {await browser.close()}
