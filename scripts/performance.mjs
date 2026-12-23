import { openBrowser,device } from './browser.mjs'
import { execFileSync } from 'node:child_process'
import { writeFile,stat } from 'node:fs/promises'
import os from 'node:os'
import assert from 'node:assert/strict'
const url=process.env.URL || 'http://127.0.0.1:4173/'
const browser=await openBrowser()
const errors=[]
const report={
  date:new Date().toISOString(),url,version:browser.version(),
  os:os.type()==='Darwin'?'macOS '+execFileSync('sw_vers',['-productVersion'],{encoding:'utf8'}).trim():os.version(),
  cpu:os.cpus()[0].model,memory:os.totalmem(),glbBytes:(await stat('public/models/pagani/huayra.glb')).size,loads:[]
}
try {
  for(let run=0;run<3;run++) {
    const page=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1})
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    page.on('pageerror',e=>errors.push(e.message))
    await page.goto(url)
    await page.waitForFunction(()=>performance.getEntriesByName('vehicle-first-submit').length>0)
    const load=await page.evaluate(()=>{
      const entries=performance.getEntriesByType('resource')
      const find=name=>performance.getEntriesByName(name)[0].startTime
      const glb=entries.find(r=>r.name.endsWith('/huayra.glb'))
      return {
        vehicleReadyMs:find('vehicle-ready'),submitMs:find('vehicle-first-submit'),glbMs:glb.duration,
        totalPayloadBytes:entries.reduce((sum,r)=>sum+r.encodedBodySize,0),
        script:entries.map(r=>r.name.split('/').at(-1)).find(n=>n.endsWith('.js'))
      }
    })
    report.loads.push(load)
    if(run<2){ await page.close(); continue }
    report.device=await page.evaluate(device)
    const state=await page.evaluateHandle(()=>{
      const a=window.pagani, renderer=a.getRenderer(), gl=renderer.getContext()
      const snapshot=()=>({
        ...renderer.info.memory, programs:renderer.info.programs.length,heap:performance.memory?.usedJSHeapSize,
        width:gl.drawingBufferWidth,height:gl.drawingBufferHeight
      })
      function sample(seconds,move=false) {
        return new Promise(resolve=>{
          const samples=[], start=performance.now()
          let next=0, i=0
          const destinations=['frontLeft','front','frontRight','rear','rear45','side','frontLeft']
          const off=a.registerUpdate(()=>{
            const elapsed=(performance.now()-start)/1e3
            if(move && elapsed>=next) {
              a.setCameraPreset(destinations[i++%destinations.length],2.15)
              a.setCarColor(i%2?'orange':'cyan',.65)
              next=elapsed+2
            }
            queueMicrotask(()=>{
              const {calls,triangles}=renderer.info.render
              samples.push([performance.now(),calls,triangles,gl.drawingBufferWidth,gl.drawingBufferHeight])
              if (elapsed<seconds) return
              off()
              const sorted=samples.slice(1).map(([t],i)=>t-samples[i][0]).sort((a,b)=>a-b)
              const quantile=q=>sorted[Math.floor(q*(sorted.length-1))]
              const durationMs=samples.at(-1)[0]-samples[0][0]
              const counts={}
              for(const [,calls,tris,w,h] of samples){
                const key=[calls,tris,w,h].join('/')
                counts[key]=(counts[key]||0)+1
              }
              resolve({frames:sorted.length,durationMs,fps:1000*sorted.length/durationMs,
                medianMs:quantile(.5),p95Ms:quantile(.95),p99Ms:quantile(.99),maxMs:quantile(1),
                over25ms:sorted.filter(m=>m>25).length,counts,memory:snapshot()})
            })
          })
        })
      }
      return {a,gl,sample,snapshot}
    })
    await page.waitForTimeout(2000)
    report.graphics=await state.evaluate(({a,gl})=>{
      const arrays=new Set(),maps=new Set()
      for(const mesh of a.getVehicleMeshes()){
        for (const attrib of Object.values(mesh.geometry.attributes).concat(mesh.geometry.index)) {
          arrays.add(attrib.isInterleavedBufferAttribute?attrib.data.array:attrib.array)
        }
        for (const value of Object.values(mesh.material)) if (value?.isTexture) maps.add(value)
      }
      return {
        geometryAttributeBytes:[...arrays].reduce((s,v)=>s+v.byteLength,0),
        vehicleMaterialTextures:maps.size,
        materialRGBA8BytesWithMips:[...maps].reduce((s,t)=>s+t.image.width*t.image.height*4*4/3,0),
        maxSamples:gl.getParameter(gl.MAX_SAMPLES),gpuTimer:!!gl.getExtension('EXT_disjoint_timer_query_webgl2'),
        maxTextureSize:gl.getParameter(gl.MAX_TEXTURE_SIZE)
      }
    })
    report.idle=await state.evaluate(t=>t.sample(8))
    report.motion=await state.evaluate(t=>t.sample(12,true))
    report.cleanup=await state.evaluate(async({a,snapshot,gl})=>{
      const wait=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
      for(const w of ['wrap1','wrap2',null]){a.setWrap(w);await wait()}
      const before=snapshot()
      const scene=a.getScene()
      a.dispose()
      await wait()
      return {before,after:snapshot(),objects:scene.children.length,webglError:gl.getError()}
    })
    await page.close()
  }
  assert.deepEqual(errors,[])
  assert.equal(report.cleanup.webglError,0)
  console.log(JSON.stringify(report,null,2))
  await writeFile('docs/performance.json',JSON.stringify(report,null,2)+'\n')
} finally {await browser.close()}
