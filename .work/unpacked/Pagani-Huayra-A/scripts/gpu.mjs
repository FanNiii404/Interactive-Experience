// Separate hardware timing run. Never insert GPU timers in the FPS benchmark.
import {openBrowser,device} from './browser.mjs'
import {writeFile} from 'node:fs/promises'
const b=await openBrowser()
try {
  const p=await b.newPage({viewport:{width:1920,height:1080}})
  await p.goto(process.env.URL || 'http://127.0.0.1:4173/')
  await p.waitForFunction(()=>window.pagani?.getElapsedTime()>1)
  const result=await p.evaluate(async()=>{
    const api=window.pagani, gl=api.getRenderer().getContext()
    const ext=gl.getExtension('EXT_disjoint_timer_query_webgl2')
    if(!ext) return {supported:false}
    const sample=async (moving=false)=>{
      const pending=[], values=[]
      let submitted=0,disjoints=0,frames=0
      if(moving) api.setCameraPreset('frontRight',4)
      return new Promise(resolve=>{
        const stop=api.registerUpdate(()=>{
          frames++
          if(gl.getParameter(ext.GPU_DISJOINT_EXT)){
            for(const q of pending.splice(0))gl.deleteQuery(q)
            disjoints++
          }
          while(pending.length && gl.getQueryParameter(pending[0],gl.QUERY_RESULT_AVAILABLE)){
            const q=pending.shift()
            values.push(gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6)
            gl.deleteQuery(q)
          }
          if(submitted<120){
            const q=gl.createQuery()
            gl.beginQuery(ext.TIME_ELAPSED_EXT,q)
            submitted++
            queueMicrotask(()=>{gl.endQuery(ext.TIME_ELAPSED_EXT); pending.push(q)})
          } else if (!pending.length || frames>240) {
            for(const q of pending) gl.deleteQuery(q)
            stop()
            values.sort((a,b)=>a-b)
            resolve({submitted,valid:values.length,disjoints,medianMs:values[Math.floor(values.length*.5)],p95Ms:values[Math.floor(values.length*.95)]})
          }
        })
      })
    }
    return {supported:true,width:gl.drawingBufferWidth,height:gl.drawingBufferHeight,idle:await sample(),motion:await sample(true),glError:gl.getError()}
  })
  result.device=await p.evaluate(device)
  console.log(result)
  await writeFile('docs/gpu.json',JSON.stringify(result,null,2)+'\n')
} finally {await b.close()}
