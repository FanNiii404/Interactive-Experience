// Production only. Run from the repository root after npm run build and npm run preview.
// URL=http://127.0.0.1:4173/ OUT=reference/refinement/A21 node scripts/views-delivery.mjs
// OUT=.work/recheck COMPARE=reference/refinement/A21 node scripts/views-delivery.mjs
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { resolve, relative, sep } from 'node:path'
import { openBrowser, device } from './browser.mjs'
import { shots, finishes } from './shots.mjs'
import { gallery } from './views-gallery.mjs'

const url = process.env.URL || 'http://127.0.0.1:4173/'
const out = process.env.OUT || 'reference/refinement/A21'
const compare = process.env.COMPARE
const base = 'reference/refinement/before'
assert.notEqual(resolve(out), resolve(base), 'Protect the A7 baseline')
if (compare) assert.notEqual(resolve(compare), resolve(out), 'Save this run separately from the reference')
const link = path => relative(out, path).split(sep).join('/')
const json = async file => JSON.parse(await readFile(file, 'utf8'))
const before = new Map()
for (const file of ['manifest', 'inspection']) {
  const index = await json(base + '/' + file + '.json')
  assert.equal(index.revision, 'c079255')
  for (const entry of index.shots) before.set(entry.name, entry)
}
const views = [
  ['side','首页正侧面'], ['frontLeft','前 45°'], ['front','正前'], ['rear45','后 45°'], ['rear','正后'],
  ['top','顶视'], ['hood','前盖'], ['paintMacro','车漆颗粒'], ['carbon','碳纤维'], ['headlight','前灯'],
  ['taillight','尾灯'], ['wheel','轮毂'], ['tread','胎纹'], ['caliper','刹车卡钳'], ['exhaust','排气管'],
  ['glass','玻璃反射'], ['reflection','地面倒影'], ['cockpit','驾驶舱全景'], ['driver','驾驶座'], ['passenger','副驾驶座'],
  ['stitching','皮革缝线'], ['steering','方向盘'], ['gauges','仪表'], ['console','中控'], ['shifter','机械挡杆'],
  ['seatbelt','安全带'], ['door','门内饰'], ['pedals','踏板'], ['engine','发动机可见区域'], ['firstPerson','第一人称'],
]
const labels = {
  cyan:'青蓝', olive:'橄榄绿', silver:'银灰', mauve:'灰紫', pink:'浅粉', orange:'橙色', yellow:'黄色',
  wrap1:'车衣一', wrap2:'车衣二', reference:'视频参考', studio:'写实棚拍', balanced:'折中方案',
}
const sequence = n => String(n + 1).padStart(2,'0')
const full = [
  ...views.map(([preset,label],i) => ({ file:'views/' + sequence(i) + '_' + preset + '.jpg', label, preset })),
  ...finishes.map(([finish]) => ({
    file:'finishes/' + finish + '.jpg', label:labels[finish], preset:'side', finish,
    before:link('reference/finishes/' + finish + '.png'),
  })),
  ...['reference','studio','balanced'].map(look => ({
    file:'lighting/' + look + '.jpg', label:labels[look], preset:'frontLeft', look,
  })),
]
const matched = [
  ...shots.map(([file,preset,second,label]) => ({ file:'video/' + file + '.jpg', preset, second, label })),
  ...finishes.map(([finish,second]) => ({ file:'video/' + finish + '.jpg', preset:'side', second, label:labels[finish], finish })),
]
for (const item of full) item.before ??= link(base + '/' + item.preset + '.jpg')
for (const dir of ['views','finishes','lighting','video']) await mkdir(out + '/' + dir, {recursive:true})
const ffmpeg = (args, input) => execFileSync('ffmpeg', ['-loglevel','error','-y', ...args], {input, maxBuffer:16*1024*1024})
const checksum = bytes => createHash('sha256').update(bytes).digest('hex')

// Both panels start at 1280×640 CSS pixels. Use identical top and bottom
// margins after removing the recording's 22 px browser bar. Never stretch.
function pair(second, current, path) {
  const frame = 'reference/frames/' + String(second).padStart(3, '0') + '.jpg'
  ffmpeg(['-i',frame,'-i','pipe:0','-filter_complex',
    '[0:v]crop=1280:580:0:78,setsar=1,format=rgb24[left];' +
    '[1:v]crop=1280:580:0:56,setsar=1,format=rgb24[right];[left][right]hstack=inputs=2',
    '-frames:v','1','-q:v','2',path], current)
}
function sheet(items, columns, file) {
  const w = 432, h = 243
  const sources = items.flatMap(({file}) => ['-i',out + '/' + file])
  const scaled = items.map((_,i) => '[' + i + ':v]scale=' + w + ':' + h + ':flags=lanczos,setsar=1,format=rgb24[t' + i + ']')
  const tiles = items.map((_,i) => '[t' + i + ']').join('')
  const layout = items.map((_,i) => (i % columns)*(w+4) + '_' + Math.floor(i/columns)*(h+4)).join('|')
  const filter = scaled.join(';') + ';' + tiles + 'xstack=inputs=' + items.length + ':layout=' + layout + ':fill=0x222526'
  ffmpeg([...sources,'-filter_complex',filter,'-frames:v','1','-q:v','2',out + '/' + file])
}
async function difference(file, hash) {
  const previous = compare + '/' + file
  if (checksum(await readFile(previous)) === hash) return { changedPixels:0, mean:0, max:0 }
  const decode = file => ffmpeg(['-i',file,'-frames:v','1','-f','rawvideo','-pix_fmt','rgb24','pipe:1'])
  const a = decode(previous), b = decode(out + '/' + file)
  assert.equal(a.length,b.length)
  let changedPixels = 0, sum = 0, max = 0
  for (let i=0; i<a.length; i+=3) {
    const r=Math.abs(a[i]-b[i]), g=Math.abs(a[i+1]-b[i+1]), bl=Math.abs(a[i+2]-b[i+2])
    if (r || g || bl) changedPixels++
    sum += r + g + bl
    max = Math.max(max, r, g, bl)
  }
  return {changedPixels, mean:sum/a.length, max}
}
function checkPose(data) {
  const ref = before.get(data.preset)
  const vector = v => [...v.position, ...v.orientation, v.near, v.far, v.fov]
  const a = vector(data), b = vector(ref)
  const error = Math.max(...a.map((v,i) => Math.abs(v-b[i])))
  assert.ok(error < 1e-6, 'A7 framing drift in ' + data.file + ' (' + error + ')')
  return error
}

// Read-only after submitting the public commands. Wait on the host clock so a
// delayed shader compile or a slow frame cannot skip the chapter lighting fade.
async function capture({preset, look='A', finish='cyan'}) {
  const a = window.pagani
  const chapter = preset === 'radarWide' ? 'radar' : ['dimensions','aerodynamics','radar'].includes(preset) ? preset : 'hero'
  const changed = a.getChapter() !== chapter
  a.setChapter(chapter)
  a.setCameraPreset(preset,0)
  if (a.getLook() !== look) a.setLook(look)
  a.setCarColor(finish.startsWith('wrap') ? 'cyan' : finish, 0)
  if (finish.startsWith('wrap')) a.setWrap(finish)
  await new Promise((resolve,reject) => {
    const start = a.getElapsedTime()
    const timeout = setTimeout(() => { off(); reject(new Error('Host clock stopped')) }, 15000)
    let frames = 0
    const off = a.registerUpdate((_,time) => {
      if (++frames >= 6 && (!changed || time - start >= 1.5)) { off(); clearTimeout(timeout); resolve() }
    })
  })
  const c = a.getCamera(), r = a.getRenderer(), gl = r.getContext()
  return {
    chapter:a.getChapter(), finish, look:a.getLook(), quality:a.getQuality(), lights:a.getLightsEnabled(),
    color:a.getVehicleMaterials().paint[0].color.getHexString(),
    resolution:[gl.drawingBufferWidth,gl.drawingBufferHeight], viewport:[innerWidth,innerHeight],
    position:c.position.toArray(), orientation:c.quaternion.toArray(), fov:c.fov, near:c.near, far:c.far,
    meshes:a.getVehicleMeshes().length, error:gl.getError(),
  }
}

const records = [], errors = []
const browser = await openBrowser()
let hardware, script
try {
  const page = await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1})
  page.on('pageerror', e => errors.push(e.message))
  page.on('console', m => { if (m.type()==='error') errors.push(m.text()) })
  await page.goto(url)
  await page.waitForFunction(() => window.pagani?.getElapsedTime() > .2)
  hardware = await page.evaluate(device)
  script = await page.evaluate(() => {
    const a = window.pagani
    a.setControlsEnabled(false)
    a.setQuality('high')
    a.setLightsEnabled(true)
    return document.querySelector('script[type="module"]').src.split('/').at(-1)
  })
  assert.match(script,/^index-.*\.js$/, 'Use a production build')
  for (const [entries,width,height] of [[full,1920,1080],[matched,1280,640]]) {
    await page.setViewportSize({width,height})
    for (const entry of entries) {
      const record = { ...entry, ...await page.evaluate(capture,entry) }
      assert.equal(record.error,0)
      assert.deepEqual(record.resolution,[width,height], 'Unexpected render scale in '+record.file)
      assert.deepEqual(record.viewport,record.resolution)
      assert.equal(record.look,entry.look || 'A')
      assert.equal(record.quality,'high')
      assert.equal(record.lights,true)
      const path = out + '/' + entry.file
      if (entry.second === undefined) {
        record.poseError = checkPose(record)
        await page.screenshot({path,type:'jpeg',quality:97})
      } else {
        pair(entry.second,await page.screenshot({type:'png'}),path)
      }
      record.sha256 = checksum(await readFile(path))
      if (compare) record.delta = await difference(entry.file,record.sha256)
      records.push(record)
      if (records.length % 10 === 0) console.log(records.length,'screenshots')
    }
  }
  assert.deepEqual(errors,[])
} finally { await browser.close() }
assert.equal(records.length,71)
sheet(full.slice(0,30),5,'views.jpg')
sheet(full.slice(30),3,'options.jpg')
const report = {
  script, hardware, quality:'high', referenceRevision:'c079255', counts:{views:30, paints:7, wraps:2, lighting:3, pairs:29},
  maxPoseError:Math.max(...records.map(r => r.poseError ?? 0)), errors,
  comparison:compare ? { baseline:link(compare), changed:records.filter(r => r.delta.changedPixels).length } : undefined,
  crop:{source:[1280,662], viewport:[1280,640], browserBar:22, top:56, bottom:4, panel:[1280,580]}, records,
}
await writeFile(out+'/manifest.json',JSON.stringify(report,null,2)+'\n')
await gallery(out,report,link('docs/REAL_CAR_DETAILS.md'))
console.log(out,report.counts,'max pose delta',report.maxPoseError,report.comparison || '')
