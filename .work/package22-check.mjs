import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {openBrowser} from '../scripts/browser.mjs'
import assert from 'node:assert/strict'
const s=spawn('./启动预览.command',[],{cwd:'.work/unpacked/Pagani-Huayra-A22',env:{...process.env,PAGANI_NO_OPEN:'1'},stdio:['ignore','pipe','ignore']})
try{
  const [data]=await once(s.stdout,'data')
  const localUrl=data.toString().split('\n')[0]
  const browser=await openBrowser()
  try{
    for(const url of [localUrl,'http://127.0.0.1:4173/']){
      const page=await browser.newPage({viewport:{width:1920,height:1080}})
      const issues=[]
      page.on('console',m=>{if(m.type()==='error') issues.push(m.text())})
      page.on('pageerror',m=>issues.push(m.message))
      page.on('requestfailed',r=>issues.push(r.url()))
      page.on('request',r=>{if(r.url().startsWith('http')&&!r.url().startsWith(url))issues.push(r.url())})
      await page.goto(url)
      await page.waitForFunction(()=>window.pagani?.getElapsedTime()>.25)
      const count=await page.evaluate(()=> {
        const p=window.pagani
        p.setCameraPreset('frontLeft',0)
        return p.getVehicleMeshes().length
      })
      assert.equal(count,28)
      await page.waitForTimeout(160)
      const shot=await page.screenshot({path:'.work/packaged22.png'})
      assert.ok(shot.length>500000)
      await page.evaluate(()=>{ window.pagani.setWrap('wrap1');window.pagani.setChapter('radar') })
      await page.waitForTimeout(200)
      assert.deepEqual(issues,[])
      console.log(url,'28 meshes, PNG bytes',shot.length,'external requests 0, runtime errors 0')
      await page.close()
    }
  }finally{await browser.close()}
}finally{s.kill('SIGTERM')}
