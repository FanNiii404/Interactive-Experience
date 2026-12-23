import {openBrowser} from '../../scripts/browser.mjs'
import assert from 'node:assert/strict'
const b=await openBrowser()
try{
 const p=await b.newPage()
 const errors=[]
 p.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
 p.on('console',e=>{if(e.type()==='error'){errors.push(e.text());console.log(e.text())}})
 await p.goto('http://127.0.0.1:5173/.work/generic/index.html')
 await p.waitForFunction(()=>window.result)
 const r=await p.evaluate(()=>window.result)
 console.log(r)
 assert.equal(r.error,0);assert.equal(r.drop,0)
 assert.deepEqual(errors,[])
 assert.deepEqual(r.red,r.cleared)
 assert.deepEqual(r.red,r.revert)
 assert.notDeepEqual(r.red,r.half)
 assert.notDeepEqual(r.start,r.half)
 assert.notDeepEqual(r.red,r.wrap)
 assert.ok(r.blue[2]>r.blue[0]+50)
}finally{await b.close()}
