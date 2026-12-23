import {marked} from 'marked'
import {readFileSync,existsSync} from 'node:fs'
import {openBrowser} from '../../scripts/browser.mjs'
const html=marked.parse(readFileSync('docs/MODEL_AUDIT.md','utf8'))
const browser=await openBrowser()
try {
const page=await browser.newPage({viewport:{width:1200,height:840}})
await page.setContent('<!DOCTYPE html><html lang=zh><head><meta charset=utf-8><base href="http://127.0.0.1:5173/docs/"><style>body{font-family:system-ui;margin:48px auto;max-width:960px;line-height:1.65;color:#292929} h2{margin-top:32px} img{max-width:100%}code{word-break:break-word}td,th{border:1px solid #ccc;text-align:left;padding:6px 12px}table{border-collapse:collapse}pre{overflow:auto}</style></head><body>'+html+'</body></html>')
const stats=await page.evaluate(()=>({headings:document.querySelectorAll('h2').length,tables:document.querySelectorAll('table').length,links:Array.from(document.links,a=>a.getAttribute('href')),image:document.images[0]?.naturalWidth,overflow:document.documentElement.scrollWidth>window.innerWidth}))
console.log(stats)
for(const link of stats.links) if(!existsSync('docs/'+link))throw Error(link)
await page.screenshot({path:'.work/model-md/first.png'})
}finally{await browser.close()}
