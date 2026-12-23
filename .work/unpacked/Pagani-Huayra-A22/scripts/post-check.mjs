import {openBrowser} from './browser.mjs'
import assert from 'node:assert/strict'
const browser=await openBrowser()
try {
 const page=await browser.newPage({viewport:{width:960,height:540}})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 await page.goto(process.env.URL||'http://127.0.0.1:5173/')
 await page.waitForFunction(()=>window.pagani?.getElapsedTime()>.15)
 const r=await page.evaluate(async()=>{
  const a=window.pagani
  const next=()=>new Promise(done=>{const off=a.registerUpdate(()=>{off();done()})})
  const frames=[], sizes=[],depth=[]
  const pass = id=>({enabled:true,needsSwap:false,setSize(w,h){sizes.push([id,w,h])},render(renderer,write,read){
    frames.push(id)
    const info=a.getDepthInfo()
    depth.push([info.texture?.isDepthTexture,info.texture===read.depthTexture,
      info.texture?.image.width,info.texture?.image.height])
  }})
  const remove=[a.registerPostPass('b-one',pass('late'),30),a.registerPostPass('b-two',pass('first'),-1),
    a.registerPostPass('b-three',pass('middle'),4)]
  let duplicate=false
  try{a.registerPostPass('b-two',pass('bad'))}catch{duplicate=true}
  await next()
  const ordered=frames.slice()
  frames.length=0
  remove[2]();remove[2]()
  await next()
  const partial=frames.slice()
  frames.length=0
  remove[1]();remove[0]()
  await next()
  const gl=a.getRenderer().getContext()
  a.dispose()
  return {ordered,partial,final:frames,duplicate,sizes,depth,gl:gl.getError()}
 })
 console.log(r)
 assert.deepEqual(r.ordered,['first','middle','late'])
 assert.deepEqual(r.partial,['first','late'])
 assert.deepEqual(r.final,[])
 assert.ok(r.duplicate)
 assert.equal(r.gl,0)
 assert.ok(r.depth.every(([tex,same,w,h])=>tex&&same&&w===960&&h===540))
 assert.deepEqual(errors,[])
}finally{await browser.close()}
