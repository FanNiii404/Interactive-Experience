import {readFileSync, writeFileSync} from 'node:fs'
import {basename,dirname,join} from 'node:path'
const file=process.argv[2], r=JSON.parse(readFileSync(file,'utf8'))
if(!r.passed)throw new Error('Incomplete run')
const fmt=v=>v.toFixed(2)
const labels=['静止','旋转','变焦','七色','车衣','连续转场','进出座舱']
const rows=[
  '# '+(r.simulation||'A 独立')+' · 生产计时与资源',
  '',
  [r.host.cpu,r.host.os,r.host.arch,r.host.memoryBytes/2**30+' GiB','Chromium '+r.browser,r.device.gpu].join(' · '),
  '',
  '页面 '+r.url+'，1920×1080 CSS px，DPR 1。GLB '+r.asset.glbBytes+' 字节。三次同浏览器导航，后续可命中 HTTP 缓存。时间从各次导航起算，接受控制请求与首次提交分列。提交不是显示器呈现时间。',
  '',
  '| 轮次 | 模型请求 ms | 就绪 ms | 可接受操作 ms | 首次提交 ms | 销毁后几何 / 纹理 / 程序 |',
  '|---|---:|---:|---:|---:|---|',
  ...r.runs.map(({quality:q,load:l,cleanup:c},i)=>'| '+(i+1)+' '+q+' | '+[l.models[0].durationMs,l.vehicleReadyMs,l.interactiveMs,l.firstSubmitMs].map(fmt).join(' | ')+' | '+[c.after.geometries,c.after.textures,c.after.programs].join(' / ')+' |'),
  '',
  '| 档位 | 场景 | FPS | 平均 ms | P95 ms | 绘制次数峰值 | 三角面峰值 | 纹理 / 程序 | 实际像素 |',
  '|---|---|---:|---:|---:|---:|---:|---|---|'
]
for(const run of r.runs.slice(0,2)) Object.values(run.stages).forEach((v,i)=>rows.push('| '+[run.quality,labels[i],fmt(v.fps),fmt(1000/v.fps),fmt(v.frameMs.p95),v.calls.max,v.triangles.max,v.memory.textures+' / '+v.memory.programs,Object.keys(v.dimensions).join(', ')].join(' | ')+' |'))
rows.push('','GPU 计时与刷新率分开采样，绘制包含反射和后期。')
for(const run of r.runs.slice(0,2))for(const [key,g] of Object.entries(run.gpu))rows.push('',run.quality+' '+key+' · '+(g.valid?g.valid+' 个有效查询，GPU P95 '+fmt(g.gpuMs.p95)+' ms。':'无有效硬件计时。'))
rows.push('','锁帧不代表能承担 B/C 的真实特效。场景对象和 Three.js 计数归零不等于进程显存立刻归还系统。真实三方未测。','[完整采样]('+basename(file)+')')
writeFileSync(join(dirname(file),basename(file,'.json')+'.md'),rows.join('\n')+'\n')
