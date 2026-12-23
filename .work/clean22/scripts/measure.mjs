// Measure the shipped Huayra, including material islands that have no dedicated node.
// Run from the project root. No dependency on the source archive or Blender.
import { readFileSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'
import { Box3, Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'

const file = 'public/models/pagani/huayra.glb'
const bytes = readFileSync(file)
const metadata = JSON.parse(readFileSync('public/models/pagani/vehicle.json', 'utf8'))
const { scene } = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  .parseAsync(Uint8Array.from(bytes).buffer, '')
scene.updateMatrixWorld(true)
const describe = box => ({
  min: box.min.toArray(), max: box.max.toArray(),
  center: box.getCenter(new Vector3()).toArray(), size: box.getSize(new Vector3()).toArray()
})
const bounds = new Box3(), withoutMirrors = new Box3(), body = new Box3()
const nonWheels = new Box3(), components = {}, meshBounds = {}
let lowestNode
const wheels = {}
for (const [name,center] of Object.entries(metadata.wheels)) {
  wheels[name] = {center,tire:new Box3(),rim:new Box3(),disc:new Box3()}
}
const splitNames = new Set(['Window','Coloured_Mirror','int_Color','int_Color_2','Paint','InteriorA','Coloured','red_glass'])

// Rejoin attribute seams only for connectivity. Measurements use original world vertices.
function split(points, index) {
  const parent = points.map((_,i)=>i), seen = new Map()
  function find(i) {
    while (i!==parent[i]) { parent[i]=parent[parent[i]]; i=parent[i] }
    return i
  }
  function join(a,b) { parent[find(a)]=find(b) }
  for (const [i,v] of points.entries()) {
    const key=v.toArray().map(c=>Math.round(c*1e5)).join('/')
    if (seen.has(key)) join(i,seen.get(key))
    else seen.set(key,i)
  }
  for (let i=0;i<index.count;i+=3) {
    join(index.getX(i),index.getX(i+1))
    join(index.getX(i),index.getX(i+2))
  }
  const groups = new Map()
  for (const [i,v] of points.entries()) {
    const k=find(i)
    if (!groups.has(k)) groups.set(k,{box:new Box3(),triangles:0})
    groups.get(k).box.expandByPoint(v)
  }
  for (let i=0;i<index.count;i+=3) groups.get(find(index.getX(i))).triangles++
  return [...groups.values()].map(({box,triangles})=>({...describe(box),triangles}))
}

scene.traverse(mesh=>{
  if (!mesh.isMesh) return
  const name = mesh.name, box = new Box3()
  const positions = mesh.geometry.attributes.position
  const wheelType = name.endsWith('_Tyre')?'tire':name.endsWith('_Disc')?'disc':
    name.startsWith('Wheel1D_')?'rim':null
  const wheelPart = wheelType || /^(Calliper|Caliper)/.test(name)
  const points=[]
  for (let i=0;i<positions.count;i++) {
    const v = new Vector3().fromBufferAttribute(positions,i).applyMatrix4(mesh.matrixWorld)
    box.expandByPoint(v)
    if (splitNames.has(name)) points.push(v)
    // Mirror skins, stalks and badges are distributed across materials.
    const mirrorRegion = Math.abs(v.x)>.90 && v.y>.74 && v.z>.85 && v.z<1.36
    if (!mirrorRegion) withoutMirrors.expandByPoint(v)
    if (!wheelPart) {
      if (v.y<nonWheels.min.y) lowestNode=name
      nonWheels.expandByPoint(v)
      if (!mirrorRegion) body.expandByPoint(v)
    }
    if (wheelType) {
      const id = (v.z>0?'front':'rear')+(v.x>0?'Left':'Right')
      wheels[id][wheelType].expandByPoint(v)
    }
  }
  if (points.length) components[name]=split(points,mesh.geometry.index)
  bounds.union(box)
  meshBounds[name]=describe(box)
})
const all=describe(bounds)
const parts={}
function select(role,label,mesh,condition,expected=1) {
  const matches=components[mesh].filter(({center,size})=>condition(...center,...size))
  assert.equal(matches.length,expected,'Recheck '+role+' geometry')
  const box=new Box3()
  for (const island of matches) {
    box.expandByPoint(new Vector3(...island.min))
    box.expandByPoint(new Vector3(...island.max))
  }
  parts[role]={label,mesh,islands:expected,triangles:matches.reduce((s,i)=>s+i.triangles,0),...describe(box)}
}
for (const [s,side,cn] of [[1,'Left','左'],[-1,'Right','右']]) {
  select('seat'+side,cn+'座主垫和靠背','int_Color',(x,y,z,w,h,l)=>s*x>.2&&w>.35&&l>.7&&h>.55)
  select('headrest'+side,cn+'头枕','int_Color_2',(x,y,z,w,h)=>s*x>.2&&y>.8&&z<-.15&&h>.18&&w>.2)
  select('door'+side,cn+'车门漆面','Paint',(x,y,z,w,h,l)=>s*x>.7&&h>.7&&l>1.2)
  select('doorCard'+side,cn+'门板上饰面','int_Color_2',(x,y,z,w,h,l)=>s*x>.6&&l>.9)
  select('mirror'+side,cn+'外镜镜片','Coloured_Mirror',x=>s*x>0)
  select('sideWindow'+side,cn+'侧窗','Window',(x,y,z,w,h,l)=>s*x>.45&&l>.9,2)
  select('sunroof'+side,cn+'车顶玻璃','Window',(x,y)=>s*x>.1&&y>1.1)
  select('flapFront'+side,cn+'前翼板漆面','Paint',(x,y,z,w,h,l)=>s*x>.25&&z>1.9&&w<.5&&l>.3)
  select('flapRear'+side,cn+'后翼板漆面','Paint',(x,y,z,w)=>s*x>.25&&z<-1.9&&w<.5&&y>.7)
  select('tail'+side,cn+'后三灯红罩','red_glass',x=>s*x>.6,3)
  select('belt'+side,cn+'安全带织带','Coloured',(x,y,z,w,h)=>s*x>.5&&s*x<.6&&h>.7&&w<.1)
}
select('windshield','前挡','Window',(x,y,z,w)=>z>.8&&w>1,2)
select('engineWindow','后舱盖透窗','Window',(x,y,z)=>z<-.8,2)
select('insideMirror','内镜镜片','Coloured',(x,y,z,w)=>Math.abs(x)<.02&&y>.96&&z>.46&&w>.17)
select('steering','方向盘中心饰面','int_Color_2',(x,y,z,w)=>x>.30&&x<.34&&y>.65&&z<.45&&z>.4&&w>.1)
select('cluster','仪表罩','InteriorA',(x,y,z,w)=>x>.30&&x<.34&&w>.39&&y>.7&&z>.55)
select('centerStack','中控面板','InteriorA',(x,y,z,w,h)=>Math.abs(x)<.01&&z>.63&&w>.20&&w<.25&&h>.3)
select('shifter','挡杆上部','InteriorA',(x,y,z,w,h)=>Math.abs(x)<.02&&z>.45&&z<.5&&h>.06&&y>.45&&w>.03)
select('pedals','双踏板面','InteriorA',(x,y,z,w,h)=>x>.1&&y>.3&&z>1.1&&w>.07&&h>.08,2)
const wheelMeasures={}
for (const [key,entry] of Object.entries(wheels)) {
  const {center}=entry
  const tire=describe(entry.tire),rim=describe(entry.rim),disc=describe(entry.disc)
  assert.ok(tire.size[1]>.6 && rim.size[1]>.4 && disc.size[1]>.3)
  assert.ok(Math.abs(tire.min[1])<1e-4)
  wheelMeasures[key]={center,tire,rim,disc,contactY:tire.min[1],centerOffset:tire.center.map((v,i)=>v-center[i])}
}
const frontZ=(wheels.frontLeft.center[2]+wheels.frontRight.center[2])/2
const rearZ=(wheels.rearLeft.center[2]+wheels.rearRight.center[2])/2
const dimensions={
  length:all.size[2],widthWithMirrors:all.size[0],height:all.size[1],
  widthWithoutMirrors:describe(withoutMirrors).size[0],bodyWithoutMirrorsOrWheels:describe(body).size[0],
  paintWidth:meshBounds.Paint.size[0],wheelbase:frontZ-rearZ,
  frontOverhang:all.max[2]-frontZ,rearOverhang:rearZ-all.min[2],
  trackFront:wheels.frontLeft.center[0]-wheels.frontRight.center[0],
  trackRear:wheels.rearLeft.center[0]-wheels.rearRight.center[0],
  minimumNonWheelY:nonWheels.min.y,lowestNonWheelNode:lowestNode
}
const d=dimensions
assert.ok(Math.abs(d.frontOverhang+d.rearOverhang+d.wheelbase-d.length)<1e-6)
assert.ok(d.widthWithMirrors>d.widthWithoutMirrors && d.widthWithoutMirrors>=d.bodyWithoutMirrorsOrWheels)
const delta=Math.max(...[...all.min,...all.max].map((v,i)=>Math.abs(v-metadata.bounds.flat()[i])))
assert.ok(delta<1e-6,'Model bounds and wheel metadata are from different revisions')
const report={source:file,sha256:createHash('sha256').update(bytes).digest('hex'),units:'m',
  axes:['+X left','+Y up','+Z forward'],bounds:all,metadataMaxBoundsDelta:delta,dimensions,
  wheels:wheelMeasures,parts}
const f=n=>n.toFixed(6)
const vector=v=>v.map(n=>n.toFixed(4)).join(', ')
const rows=Object.entries(wheelMeasures).map(([id,w])=>
  '| '+[id,vector(w.center),f(w.tire.size[0]),f(w.tire.size[1]),f(w.rim.size[1]),f(w.disc.size[1]),(w.contactY*1000).toFixed(4)].join(' | ')+' |')
const entries=Object.values(parts).map(v=>
  '| '+[v.label,v.mesh,v.islands,v.triangles,vector(v.center),vector(v.size)].join(' | ')+' |')
const md=`# A8 · Huayra 模型尺寸与定位

以下均为[原有部署 GLB](../public/models/pagani/huayra.glb) 的静态测量。单位为米，坐标及包围盒跨度按 X、Y、Z 排列，左侧 +X，向上 +Y，车头 +Z。实车规格应另查厂商资料，尤其不能用带外镜的宽度替代厂家车宽。完整边界及资产 SHA-256 见 [JSON](model-measurements.json)。

## 外包尺寸

| 测项 | 模型值 m | 测量依据 |
|---|---:|---|
| 全长 | ${f(d.length)} | 最前端与最后端 Z 差，包含前唇、车牌 |
| 含镜宽 | ${f(d.widthWithMirrors)} | 全部顶点 X 跨度 |
| 去镜宽，含轮胎 | ${f(d.widthWithoutMirrors)} | 以空间区域排除外镜总成后求 X 跨度 |
| 去镜、去轮组宽 | ${f(d.bodyWithoutMirrorsOrWheels)} | 再排除轮圈、轮胎、盘及卡钳 |
| 主漆面宽 | ${f(d.paintWidth)} | 仅 Paint 节点 X 跨度 |
| 高度 | ${f(d.height)} | 最高点与轮胎最低点 Y 差 |
| 轴距 | ${f(d.wheelbase)} | 左右轮心平均 Z，前轴减后轴 |
| 前悬 | ${f(d.frontOverhang)} | 最前端 Z 减前轴 Z |
| 后悬 | ${f(d.rearOverhang)} | 后轴 Z 减最后端 Z |
| 前 / 后轮距 | ${f(d.trackFront)} / ${f(d.trackRear)} | 各轴左右轮心 X 差 |
| 静态非轮组最低点 | ${f(d.minimumNonWheelY)} | ${d.lowestNonWheelNode} 的最低顶点距 Y=0，包含前唇与底板，不代表实车离地间隙 |

## 车轮

| 车轮 | 轮心 XYZ | 胎宽 | 胎高 | 轮圈外高 | 盘外高 | 最低点 mm |
|---|---|---:|---:|---:|---:|---:|
${rows.join('\n')}

轮心取自 [FBX 轮轴变换导出值](../public/models/pagani/vehicle.json)。轮胎、轮圈和刹车盘分别按语义节点与 X、Z 象限分组，胎宽取 X 跨度，外高取 Y 跨度。轮胎包围盒中心与轴心的差值另存于 centerOffset。轮圈边缘、胎肩和多边形近似使外高与标称轮辋直径不同，不能反推出轮胎规格或真实受载挠度。

## 车体和座舱检查点

以下中心是选中表面连通块的合并包围盒中心，仅用于定位。前挡、侧窗和后舱盖透窗计入内外层，双踏板面为两块踏板合并值。座椅主垫和头枕分别测量，不代表座椅基准 H 点。翼板仍保持模型原始抬起姿态，中心不等于转轴。

| 表面 | 节点 | 块数 | 三角面 | 中心 XYZ | 跨度 XYZ |
|---|---|---:|---:|---|---|
${entries.join('\n')}

## 可复验范围

在工程根目录运行 \`node scripts/measure.mjs --check\` 核对两个文件，去掉 --check 可重新生成。脚本与应用使用相同的 GLTFLoader 和 MeshoptDecoder，逐顶点应用世界矩阵。原始数据、外包尺寸或连通块改变均可能触发复核。未修改几何、缩放或轮轴位置。

- GLB 顶点为 Float32。与已有 vehicle.json 六个外包界限的最大绝对差为 ${delta.toExponential(3)} m。表格六位小数用于复算，不代表实车制造精度。
- 以 0.00001 m 网格归组同位置的 UV 或法线分裂点，仅用于确定拓扑连通性。中心及跨度使用未量化顶点，表内四位小数有至多 0.00005 m 的显示舍入。节点内按位置、尺寸与预期块数识别，无独立部件名称的匹配仍需视觉复查。
- 去镜估计剔除绝对 X 大于 0.90、Y 大于 0.74 且 Z 处于 0.85 到 1.36 的区域。镜壳与车体共用碳纤维材质，此区域仅适合本资产。宽度、悬长和非轮组最低点属于模型外包测量，不能当作官方尺寸。无可靠的实车载荷、离地间隙、座椅基准与铰链数据时不补估计值。
`
const json=JSON.stringify(report,(_,v)=>typeof v==='number'?Number(v.toFixed(9)):v,2)+'\n'
for (const [path,data] of [['docs/model-measurements.json',json],['docs/MODEL_MEASUREMENTS.md',md]]) {
  if (process.argv.includes('--check')) assert.equal(readFileSync(path,'utf8'),data,path+' is stale')
  else writeFileSync(path,data)
}
console.log({sha256:report.sha256,dimensions,parts:Object.keys(parts).length})
