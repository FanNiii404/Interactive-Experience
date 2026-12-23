// Offline review only. This page is not a part of the experience or its UI.
import { writeFile } from 'node:fs/promises'

export async function gallery(out, report, real) {
  const {records} = report
  const guide = [
    '# Pagani Huayra · 视觉验收',
    '',
    '[打开本地图册](index.html) · [30 个机位](views.jpg) · [七色、两款车衣与三套灯光](options.jpg) · [实车图录与限制](' + real + ') · [采集记录](manifest.json)',
    '',
    '在浏览器中打开本地图册，拖动分界线查看同机位前后变化。方向键切换图片。原始基准为 c079255，精修后为高画质实时 WebGL 截图，画幅 1920 × 1080。灯光候选均使用青蓝漆和前 45° 机位，与精修前 A 比较。其余机位延续 A。保存的机位、姿态、裁剪面和视角参数最大绝对偏差为 ' + report.maxPoseError.toExponential(2) + '。',
    '',
    '本册只展示 A 负责的车辆、机位与棚景。参考视频里的网页、标注、气流、扫描及道路由 B、C 负责，未在本次截图接入。实车照片只列出图录链接。',
    '',
    '![30 个机位](views.jpg)',
    '',
    '| 编号 | 检查项 | 机位 | 基准图 | 交付图 |',
    '|---|---|---|---|---|',
    ...records.slice(0,42).map((r,i) => '| ' + (i+1) + ' | ' + r.label + ' | ' + r.preset + ' | [精修前](' + r.before + ') | [精修后](' + r.file + ') |'),
    '',
    '![七色、两款车衣和三套精修灯光](options.jpg)',
    '',
    '## 小米 SU7 录像与网页同画幅对照',
    '',
    '左图使用本地录屏保留的关键帧。1280 × 662 画面先去掉浏览器栏 22 像素，右图在相同的 1280 × 640 视口重拍。两边再同步裁去上方 56 像素与底部 4 像素，避开右上角标记和底部黑边，每侧保留 1280 × 580。没有拉伸、修图或更改源视频。29 组采用 22 个不同时间点。原片缺少部分机位，局部特写以最接近的整车画面作参考。两款车衣采用项目自有图案。',
    '',
    '| 参考时间 | 机位 | 内容 | 查看 |',
    '|---|---|---|---|',
    ...records.slice(42).map(r => '| ' + r.second + ' 秒 | ' + r.preset + ' | ' + r.label + ' | [并排对照](' + r.file + ') |'),
  ]
  await writeFile(out+'/README.md',guide.join('\n')+'\n')
  const data = records.map(({file,label,preset,before,second,look}) => ({file,label,preset,before,second,look}))
  const html = `<!doctype html>
<html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Pagani Huayra · 视觉验收册</title>
<style>
*{box-sizing:border-box}body{margin:auto;background:#101212;color:#edf2ef;font:14px/1.5 -apple-system,"PingFang SC",sans-serif;max-width:1690px;padding:28px 4vw 18px}
header,nav,footer,.row{display:flex;align-items:center;flex-wrap:wrap;gap:15px}header{justify-content:space-between}
h1,h2,p{margin:0}h1{font-size:clamp(24px,3.2vw,43px);font-weight:560;letter-spacing:-.03em}
small,#counter{font:12px ui-monospace,monospace;color:#94d7d3;letter-spacing:.07em}
a{color:#b9cfca;text-decoration:none}a:hover{text-decoration:underline}nav{gap:4px;margin:18px 0 14px;border-bottom:1px solid #303535}
button{font:inherit;color:#bfc9c7;cursor:pointer;background:none;border:none;padding:10px 14px}
button:hover{color:white;background:#1d2322}button:focus-visible,a:focus-visible,input:focus-visible{outline:2px solid #87e0d5;outline-offset:-2px}
nav button{border-bottom:2px solid transparent}nav button[aria-selected=true]{color:#9ee7e0;border-color:#9ee7e0}
main{display:grid;grid-template-columns:minmax(0,1fr) 238px;gap:20px}
#stage{position:relative;aspect-ratio:16/9;background:#050606;overflow:hidden;--split:50%}
img{display:block;width:100%}#before,#after{position:absolute;inset:0;height:100%;object-fit:contain}
#before{clip-path:inset(0 calc(100% - var(--split)) 0 0)}
#rule{position:absolute;top:0;bottom:0;left:var(--split);width:1px;background:#fff9;pointer-events:none}
#rule::after{content:'‹ ›';position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);background:#faffffeb;color:#101212;border-radius:50%;width:37px;height:37px;text-align:center;font:24px/34px sans-serif;white-space:nowrap}
input{position:absolute;inset:0;opacity:0;width:100%;height:100%;margin:0;cursor:ew-resize}#stage:focus-within{outline:2px solid #9ee7e0}
#stage.video{aspect-ratio:2560/580}#stage.video #rule,#stage.video input,#stage.video #before{display:none}
#left,#right{position:absolute;top:12px;background:#101212b5;padding:4px 8px;font-size:12px;pointer-events:none}#left{left:12px}#right{right:12px}
#list{height:0;min-height:100%;overflow:auto;scrollbar-color:#545f5d transparent}
#list button{display:flex;width:100%;align-items:center;text-align:left;padding:7px 8px;gap:10px;border-left:2px solid transparent}
#list button[aria-current=true]{background:#202c2b;border-color:#99e0da;color:white}#list img{width:72px;aspect-ratio:16/9;object-fit:cover;background:black}#list.video img{object-fit:contain}
.row{justify-content:space-between;margin-top:14px;gap:10px}.row>div{display:flex;align-items:center;gap:12px}h2{font-size:18px;font-weight:500}
#actions button{font-size:18px;border:1px solid #333c3b;border-radius:50%;padding:3px;width:36px;height:36px}#desc,footer{font-size:13px;color:#9da8a6;margin-top:10px}
footer{padding-top:14px;border-top:1px solid #2b3332;margin-top:24px;justify-content:space-between}
@media(max-width:850px){body{padding:18px 4vw}main{display:block}#list{display:flex;height:auto;min-height:0;margin-top:14px}#list button{font-size:12px;flex-direction:column;min-width:102px;gap:4px;text-align:center}nav{gap:0}nav button{padding:8px 6px;font-size:13px}
#stage.video{aspect-ratio:1280/1160}#stage.video #after,#stage.video #before{display:block;position:absolute;width:200%;height:50%;object-fit:fill;clip-path:none}#stage.video #after{top:50%;left:-100%}#stage.video #right{top:calc(50% + 8px);left:8px;right:auto}#left,#right{font-size:10px;top:8px}#left{left:8px}#right{right:8px}}
</style>
<header><div><small>2014 · HUAYRA / C9</small><h1>Pagani Huayra</h1></div><div class="row"><a href="views.jpg">机位总览</a><a href="options.jpg">漆色与灯光</a><a href="manifest.json">采集记录</a></div></header>
<nav aria-label="检查类别"></nav>
<main>
<section>
<div id="stage"><img id="after" alt="精修后"><img id="before" alt="精修前"><span id="left"></span><span id="right"></span><div id="rule"></div><input type="range" value="50" min="0" max="100" aria-label="调整前后对照分界"></div>
<div class="row"><div><small id="counter"></small><h2></h2></div><div id="actions"><a id="old" target="_blank">基准原图</a><a id="current" target="_blank">交付原图</a><button id="prev" aria-label="上一张">←</button><button id="next" aria-label="下一张">→</button></div></div>
<p id="desc"></p>
</section>
<aside id="list" aria-label="图片列表"></aside>
</main>
<footer><span>仅查看 A 的车辆、镜头与棚景。B 的特效和 C 的网页、道路尚未接入本组截图。</span><a href="${real}">实车图录与限制 ↗</a></footer>
<script>
const all=${JSON.stringify(data)}
const groups=[['机位',0,30],['车漆与车衣',30,39],['灯光',39,42],['视频对照',42,71]]
const $=s=>document.querySelector(s), stage=$('#stage'), slider=$('input'), list=$('#list')
let index=-1, tab=-1
function openAt(n) {
  index=(n+all.length)%all.length
  const p=all[index], video=p.second!==undefined
  const k=groups.findIndex(([,a,b])=>index>=a&&index<b)
  const [,a,b]=groups[k]
  if(tab!==k) {
    tab=k
    document.querySelectorAll('nav button').forEach((el,i)=>el.setAttribute('aria-selected',i===tab))
    list.replaceChildren(...all.slice(a,b).map((r,i)=>{
      const el=document.createElement('button'), img=document.createElement('img')
      img.src=r.file; img.alt=''; img.loading='lazy'; el.append(img,document.createTextNode(video?r.second+' 秒 · '+r.preset:r.label))
      el.onclick=()=>openAt(a+i)
      return el
    }))
  }
  Array.from(list.children).forEach((el,i)=>el.setAttribute('aria-current',i===index-a))
  list.children[index-a].scrollIntoView({block:'nearest',inline:'nearest'})
  stage.classList.toggle('video',video)
  list.classList.toggle('video',video)
  $('#after').src=p.file; $('#before').src=video?p.file:p.before
  $('#after').alt=video?'参考视频与实时网页':p.label+'精修后'
  $('#before').alt=video?'参考视频':p.label+'精修前'
  $('#left').textContent=video?'SU7 · '+p.second+' 秒':'精修前'
  $('#right').textContent=video?'Huayra · WebGL':'精修后'
  $('#counter').textContent=String(index-a+1).padStart(2,'0')+' / '+(b-a)
  $('h2').textContent=p.label
  if(video)$('#counter').textContent+=' · '+p.preset
  $('#current').href=p.file; $('#current').textContent=video?'打开并排大图':'交付原图'
  $('#old').hidden=video; $('#old').href=p.before||p.file
  $('#desc').textContent=video?'每侧 1280 × 580，同裁幅。局部特写参照最接近的整车帧。':p.preset+' · '+p.look+' · 1920 × 1080  /  拖动分界线比较，方向键切换图片。'
}
groups.forEach(([title,a,b])=>{const btn=document.createElement('button');btn.textContent=title+' '+(b-a);btn.onclick=()=>openAt(a);$('nav').append(btn)})
slider.oninput=()=>stage.style.setProperty('--split',slider.value+'%')
$('#prev').onclick=()=>openAt(index-1);$('#next').onclick=()=>openAt(index+1)
document.onkeydown=e=>{if(e.target===slider)return;if(e.key==='ArrowRight')openAt(index+1);if(e.key==='ArrowLeft')openAt(index-1)}
openAt(0)
</script></html>`
  await writeFile(out+'/index.html',html+'\n')
}
