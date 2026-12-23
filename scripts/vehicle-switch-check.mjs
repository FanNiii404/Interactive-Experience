// Dev-only A22 verification. The local browser receives synthetic measurement
// blocks through intercepted requests. No fixture is registered in the shipping application.
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { BoxGeometry } from 'three'
import { device, openBrowser } from './browser.mjs'

const folder = 'reference/refinement/A22'
const url = process.env.URL || 'http://127.0.0.1:5173/'
const path = '__switch_test__/'
const shapes = {
  long: { width: 1.8, height: 1.15, length: 6.4 },
  tall: { width: 2.5, height: 2.65, length: 4.1 },
}

// One indexed unit cube, shared by the three PBR slots. No external model or
// base64 fixture checked into production. Dimensions are test inputs in metres.
function block({ width, height, length }, full) {
  const box = new BoxGeometry(1, 1, 1)
  const { position, normal, uv } = box.attributes
  const bytes = [], bufferViews = [], accessors = []
  for (const attr of [position, normal, uv, box.index]) {
    const data = Buffer.from(attr.array.buffer, attr.array.byteOffset, attr.array.byteLength)
    bufferViews.push({ buffer: 0, byteLength: data.length, byteOffset: bytes.reduce((n,v) => n + v.length, 0) })
    bytes.push(data)
    accessors.push({ bufferView: accessors.length, count: attr.count, componentType: attr === box.index ? 5123 : 5126,
      type: attr === box.index ? 'SCALAR' : 'VEC' + attr.itemSize })
  }
  box.dispose()
  Object.assign(accessors[0], { min: [-.5,-.5,-.5], max: [.5,.5,.5] })
  const data = Buffer.concat(bytes)
  const materials = [
    { name:'Coating', pbrMetallicRoughness:{ baseColorFactor:[.06,.25,.37,1], metallicFactor:.4, roughnessFactor:.37 } },
    { name:'Pane', alphaMode:'BLEND', pbrMetallicRoughness:{ baseColorFactor:[.2,.5,.7,.55], metallicFactor:0 } },
    { name:'Lamp', emissiveFactor:[1,.2,.05], pbrMetallicRoughness:{ baseColorFactor:[.1,.1,.1,1], metallicFactor:0 } },
  ]
  const nodes = full ? [
    { name:'Panel', mesh:0, scale:[width*.99,height*.64,length], translation:[-width*.005,height*.32,0] },
    { name:'Cap', mesh:0, scale:[width*.62,height*.1,length*.62], translation:[0,height*.95,0] },
    { name:'Window', mesh:1, scale:[width*.56,height*.26,length*.54], translation:[0,height*.77,0] },
    { name:'Emitter', mesh:2, scale:[width*.11,height*.18,length*.025],
      translation:[width*.445,height*.47,length*.4] },
  ] : [{ name:'Panel', mesh:0, scale:[width,height,length] }]
  return {
    asset:{ version:'2.0' }, scene:0, scenes:[{ nodes:nodes.map((_,i)=>i) }], nodes,
    meshes:materials.map((_,material)=>({ primitives:[{attributes:{POSITION:0,NORMAL:1,TEXCOORD_0:2},indices:3,material}] })),
    materials, accessors, bufferViews,
    buffers:[{ byteLength:data.length, uri:'data:application/octet-stream;base64,'+data.toString('base64') }],
  }
}

const files = {
  'long.gltf': block(shapes.long, true), 'tall.gltf': block(shapes.tall, false),
  'slow.gltf': block(shapes.long, true),
  'empty.gltf': { asset:{version:'2.0'}, scene:0, scenes:[{nodes:[]}] },
}
const counters = {}, errors = []
const browser = await openBrowser()
let release
const gate = new Promise(resolve => { release = resolve })
try {
  await mkdir(folder, { recursive:true })
  const page = await browser.newPage({viewport:{width:1280,height:720}})
  page.on('pageerror', e => errors.push(e.message))
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()) })
  await page.route('**/' + path + '*', async route => {
    const name = new URL(route.request().url()).pathname.split('/').pop()
    counters[name] = (counters[name] || 0) + 1
    if (name === 'slow.gltf') await gate
    if (name === 'film.svg') return route.fulfill({ contentType:'image/svg+xml', body:
      '<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><path fill="#0876cf" d="M0 0H64V64H0Z"/><path fill="#e6dfc0" d="M0 6H64V13H0Z"/></svg>' })
    await route.fulfill({ json:files[name] })
  })
  await page.goto(url)
  await page.waitForFunction(() => window.pagani?.getElapsedTime() > .15)
  const gpu = await page.evaluate(device)
  const test = await page.evaluateHandle(async ({path,shapes}) => {
    const a = window.pagani, original = a.getCurrentVehicleId()
    const renderer = a.getRenderer(), camera = a.getCamera(), scene = a.getScene()
    const canvas = renderer.domElement, gl = renderer.getContext()
    const check = (ok, reason) => { if (!ok) throw Error('A22 ' + reason) }
    const report = {
      realVehicle:original, syntheticFixtures:shapes,
      limitation:'Synthetic glTF blocks only. No second real vehicle or production B/C implementation tested.',
      initialMarksMs:Object.fromEntries(performance.getEntriesByType('mark').filter(m=>m.name.startsWith('vehicle-'))
        .map(m=>[m.name,Math.round(m.startTime)])),
      events:[], frames:{}, memory:[], cache:[], changes:[],
    }
    const frames = (ticks = 3) => new Promise((resolve,reject) => {
      const timer = setTimeout(() => { off(); reject(Error('Host clock stopped')) }, 15000)
      const off = a.registerUpdate(() => { if (--ticks <= 0) { clearTimeout(timer); off(); resolve() } })
    })
    const memory = label => {
      const { memory, programs } = renderer.info
      report.memory.push({ label, geometries:memory.geometries, textures:memory.textures, programs:programs.length })
      check(gl.getError() === gl.NO_ERROR, label + ' WebGL error')
    }
    const cache = label => {
      const info = a.getVehicleCacheInfo()
      check(info.active === a.getCurrentVehicleId() && info.limit === 1 && info.idle.length <= info.limit &&
        !info.idle.includes(info.active), label + ' cache exceeded')
      report.cache.push({ label, ...info })
      return info
    }
    function frame(label) {
      let left=1, right=-1, top=-1, bottom=1
      const point = camera.position.clone()
      for (const mesh of a.getVehicleMeshes()) {
        const p=mesh.geometry.getAttribute('position')
        for (let i=0;i<p.count;i++) {
          point.fromBufferAttribute(p,i).applyMatrix4(mesh.matrixWorld).project(camera)
          left=Math.min(left,point.x); right=Math.max(right,point.x)
          bottom=Math.min(bottom,point.y); top=Math.max(top,point.y)
        }
      }
      const width=(right-left)/2, height=(top-bottom)/2
      check(Math.max(Math.abs(left),Math.abs(right),Math.abs(bottom),Math.abs(top)) < 1, label+' clipping')
      check(Math.abs(Math.max(width/.65,height/.52)-1) < .045, label+' framing '+[width,height])
      report.frames[label] = { width, height, position:camera.position.toArray(), dimensions:a.getVehicleDimensions() }
    }
    check(original === 'pagani-huayra-2014' && a.getVehicleList().length === 1, 'unexpected initial catalogue')
    check(a.getVehicle() === a.getCurrentVehicle() && a.getVehicleFeatures().interior &&
      a.getVehiclePartByRole('paint').length && a.getCameraPresets().includes('cockpit'), 'default Huayra')
    check(a.unloadVehicle(original) === false, 'active vehicle unloaded')
    memory('initial')
    frame('initial')
    const {registerVehicle} = await import('/src/vehicle/catalog.js')
    const {createB} = await import('/examples/b.js'), {createC} = await import('/examples/c.js')
    for (const name of ['long','tall','slow','empty']) {
      const full = name === 'long' || name === 'slow'
      registerVehicle({
        schemaVersion:1, id:name, brand:'Test', name:'Synthetic block '+name, model:path+name+'.gltf',
        materials:full ? { body:[{node:'Panel'},{node:'Cap'}], paint:[{material:'Coating'}],
          windshield:[{node:'Window'}], headlight:[{material:'Lamp'}] } : {body:[{node:'Panel'}]},
        paints:full ? { test:'#e36a2d' } : {}, wraps:full ? { test:path+'film.svg' } : {},
        features:{ paint:full, wrap:full, lights:full },
      })
    }
    check(a.getVehicleList().length === 5, 'private test registration')
    const b=createB(), c=createC()
    const offB=a.registerEffect('mock-b',b), offC=a.registerEffect('mock-c',c)
    const releases = []
    for (const [type,subscribe] of Object.entries({start:a.onVehicleLoadStart,progress:a.onVehicleLoadProgress,
      change:a.onVehicleChange,complete:a.onVehicleLoadComplete,error:a.onVehicleLoadError})) {
      releases.push(subscribe(({id,progress,previousId,error,operation})=>{
        report.events.push({type,id,previousId,progress,operation,error:error?.name,active:a.getCurrentVehicleId()})
        if (type === 'change') {
          const {name}=a.getVehicleConfig()
          report.changes.push({id, name, paint:a.getVehicleFeatures().paint, rootMatches:a.getVehicle()===a.getCurrentVehicle()})
        }
      }))
    }
    const checkView = async (id, name) => {
      await frames()
      check(a.getVehicle()===a.getCurrentVehicle() && a.getCurrentVehicleId()===id && a.getVehicleConfig().id===id,
        'active identity '+id)
      check(a.getRenderer()===renderer && a.getCamera()===camera && a.getScene()===scene &&
        document.querySelectorAll('canvas').length===1 && canvas.isConnected, 'host replaced')
      const anchors=a.getVehicleAnchors()
      const projected=a.projectToScreen(anchors.frontLeft ?? Object.values(anchors)[0])
      check(c.screen && Math.hypot(c.screen.x-projected.x,c.screen.y-projected.y)<.01, 'C stale anchor '+id)
      const glass=a.getVehicleMeshes().find(m=>a.getOriginalMaterial(m).userData?.group==='glass')
      if (glass) check(glass.material!==a.getOriginalMaterial(glass), 'B lost glass binding '+id)
      if (name) frame(name)
      cache(name ?? id)
    }
    const sw = async (id, name, load=false) => {
      const previous = a.getVehicle(), from = a.getCurrentVehicleId()
      const begin = report.events.length
      const root = await (load ? a.loadVehicle(id) : a.switchVehicle(id))
      check(root === a.getVehicle() && root !== previous && !previous.parent, 'atomic swap '+id)
      const events = report.events.slice(begin).filter(e=>e.id===id)
      const change = events.findIndex(e=>e.type==='change')
      check(events[0]?.type==='start' && change>0 && events[change].active===id && events[change].previousId===from &&
        events.findIndex(e=>e.type==='complete')>change && events.some(e=>e.type==='progress'),
        'event order '+from+' → '+id+' '+JSON.stringify(events))
      await checkView(id,name)
    }
    return { a,original,report,check,frame,frames,sw,memory,cache,checkView,offB,offC,b,c,releases,renderer,scene,gl }
  }, {path,shapes})

  const capture = name => page.screenshot({path:folder+'/'+name+'.png'})
  await test.evaluate(async t=>{
    const {a,check,sw,cache,report}=t
    const root=a.getVehicle()
    const pair=await Promise.all([a.preloadVehicle('long'),a.preloadVehicle('long')])
    check(pair.every(cfg=>cfg.id==='long') && a.getVehicle()===root && cache('preload').idle.includes('long'),
      'preload deduplication or unwanted activation')
    await sw('long','long',true)
    const f=a.getVehicleFeatures(), parts=a.getVehicleParts(), paint=a.getVehiclePartByRole('paint')
    check(paint.length===2 && parts.paint.length===2 && parts.windshield.length===1 && parts.headlight.length===1 &&
      paint.every(ref=>ref.material.userData.group==='paint' && ref.material.roughness===.37),
      'semantic mapping or PBR preservation')
    check(f.paint && f.wrap && f.lights && !f.interior && !parts.seatDriver.length, 'feature mapping')
    const d=a.getVehicleDimensions()
    check(Object.entries(report.syntheticFixtures.long).every(([k,v])=>Math.abs(d[k]-v)<1e-5) &&
      Math.abs(a.getVehicleBounds().min.y)<1e-6 && d.wheelbase===null, 'long dimensions')
    const same = a.getVehicle()
    check(await a.switchVehicle('long')===same && !a.unloadVehicle('long'), 'repeat active load')
    a.setCarColor('test',.05)
    while (!paint.every(ref=>ref.material.color.getHex()===0xe36a2d)) {
      if ((t.colorWait=(t.colorWait??0)+1)>120) throw Error('Paint transition stalled')
      await t.frames(1)
    }
    a.setLightsEnabled(false)
    check(!a.getLightsEnabled() && parts.headlight[0].material.emissiveIntensity===0, 'lamp disable')
    a.setLightsEnabled(true)
    check(parts.headlight[0].material.emissiveIntensity>0, 'lamp restore')
    await t.frames()
    t.memory('long')
  })
  assert.equal(counters['long.gltf'],1,'Duplicate fetch after two preloads and activation')
  await capture('fixture-long')
  await test.evaluate(async t=>{
    const {a,check,report,frames}=t
    const sample=async()=>{
      await frames()
      const ctx=new OffscreenCanvas(64,36).getContext('2d')
      ctx.drawImage(t.renderer.domElement,0,0,64,36)
      return ctx.getImageData(0,0,64,36).data
    }
    const diff=(a,b)=>a.reduce((sum,v,i)=>sum+Math.abs(v-b[i]),0)/(a.length*.75)
    const plain=await sample()
    a.setWrap('test')
    const wrapped=await sample()
    const camera=a.getCamera(), pose=camera.matrixWorld.clone(), old=a.getVehicle()
    const pane=a.getVehiclePartByRole('windshield')[0].material
    let failure
    try { await a.switchVehicle('empty') } catch (error) { failure=error }
    const rollback=await sample()
    const cameraDelta=Math.max(...camera.matrixWorld.elements.map((v,i)=>Math.abs(v-pose.elements[i])))
    report.rollback={error:failure?.name,wrapDelta:diff(plain,wrapped),afterErrorDelta:diff(wrapped,rollback),cameraDelta,
      oldRoot:a.getVehicle()===old, samePane:pane===a.getVehiclePartByRole('windshield')[0].material}
    check(failure && report.events.some(e=>e.type==='error' && e.id==='empty') &&
      !report.changes.some(e=>e.id==='empty') && a.getVehicle()===old && a.getVehicleConfig().id==='long' &&
      cameraDelta<1e-6 && report.rollback.samePane &&
      report.rollback.wrapDelta>1 && report.rollback.afterErrorDelta<1, 'rollback '+JSON.stringify(report.rollback))
    await t.checkView('long')
    a.setCameraPreset('frontLeft',0)
    check(camera.matrixWorld.elements.some((v,i)=>Math.abs(v-pose.elements[i])>.01), 'camera request ignored')
    a.setCameraPreset('side',0)
    await frames()
  })
  await capture('fixture-wrap-after-rollback')
  const slow = page.waitForRequest('**/'+path+'slow.gltf')
  await test.evaluate(t=>{
    t.stale=t.a.switchVehicle('slow').then(()=>null,error=>error.name)
  })
  await slow
  await test.evaluate(async t=>{
    t.check(t.cache('in-flight').pending.includes('slow') && t.a.getCurrentVehicleId()==='long','loading changed active model')
    await t.sw('tall','tall')
  })
  release()
  await test.evaluate(async t=>{
    const {a,check,report,frames}=t
    report.superseded=await t.stale
    await frames()
    check(report.superseded==='AbortError' && a.getCurrentVehicleId()==='tall' &&
      !report.changes.some(e=>e.id==='slow'), 'stale activation')
    const d=a.getVehicleDimensions(), f=a.getVehicleFeatures()
    check(Object.entries(report.syntheticFixtures.tall).every(([k,v])=>Math.abs(d[k]-v)<1e-5), 'tall dimensions')
    check(!f.paint && !f.wrap && !f.lights && !f.interior && !a.getVehiclePartByRole('paint').length, 'unsupported parts')
    for (const call of [()=>a.setWrap('test'),()=>a.setCarColor('test'),()=>a.setLightsEnabled(true)]) {
      let error
      try { call() } catch(e) { error=e }
      check(error instanceof RangeError, 'unsupported feature accepted')
    }
    const count=t.b.frames
    await frames()
    check(count===t.b.frames, 'B still using old vehicle')
    t.memory('tall')
  })
  await capture('fixture-tall')
  await test.evaluate(async t=>{
    const {a,check,original,sw,cache,memory,report}=t
    const clear=()=>{
      for (const id of a.getVehicleCacheInfo().idle) {
        check(a.unloadVehicle(id) && !a.unloadVehicle(id),'idle unload '+id)
      }
      check(cache('evicted').idle.length===0,'cache eviction')
    }
    clear()
    // Compare like-for-like warmed frames with the same active model and no idle car.
    for (let round=1;round<=3;round++) {
      await sw('long')
      await sw(original)
      clear()
      await t.frames()
      memory('returned-'+round)
    }
    const warmed=report.memory.filter(m=>m.label.startsWith('returned-'))
    for (const key of ['geometries','textures','programs']) {
      check(warmed.at(-1)[key]<=warmed[0][key], 'resource growth '+key+' '+JSON.stringify(warmed))
    }
    check(report.changes.every(e=>e.rootMatches) && !cache('final').pending.length, 'late change')
    report.mockFrames={b:t.b.frames,c:t.c.frames}
    t.offC()
    t.offB()
    t.releases.forEach(off=>off())
    await t.frames()
    const glass=a.getVehiclePartByRole('glass')[0]
    check(glass.material===a.getOriginalMaterial(glass.mesh), 'B did not restore active glass')
    t.frame('returned')
    const initial=report.frames.initial, returned=report.frames.returned
    check(Math.abs(initial.width-returned.width)<1e-6 && Math.abs(initial.height-returned.height)<1e-6,
      'default framing changed')
    memory('without-examples')
  })
  await capture('huayra-returned')
  const report = await test.evaluate(async t=>{
    t.a.dispose()
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
    t.memory('disposed')
    const last=t.report.memory.at(-1)
    t.check(!last.textures && !last.geometries && !last.programs && !t.scene.children.length,
      'resources after shutdown')
    return t.report
  })
  assert.deepEqual(errors,[])
  await writeFile(folder+'/switch.json',JSON.stringify({...report,gpu,requests:counters,errors},null,2)+'\n')
  console.log({frames:report.frames,rollback:report.rollback,superseded:report.superseded,memory:report.memory,requests:counters})
} finally {
  release()
  await browser.close()
}
