import { marked } from 'marked'
import { openBrowser } from '../../scripts/browser.mjs'
import {readFileSync,writeFileSync,readdirSync,existsSync} from 'node:fs'
import {resolve,dirname} from 'node:path'
import {pathToFileURL,fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
const b=await openBrowser()
try {
 const page=await b.newPage({viewport:{width:1280,height:880}})
 let count=0, links=0
 for(const f of ['README.md','AGENTS.md',...readdirSync('docs').filter(x=>x.endsWith('.md')).map(x=>'docs/'+x),'reference/comparison/README.md']){
   const html=marked.parse(readFileSync(f,'utf8'))
   assert.ok(html.length>100)
   const file=resolve('.work/review/doc'+count+'.html')
   writeFileSync(file,'<!doctype html><meta charset="utf-8"><base href="'+pathToFileURL(resolve(dirname(f)))+'/"><style>body{max-width:980px;margin:30px auto;font:16px/1.6 system-ui;color:#222}table{border-collapse:collapse;width:100%;overflow-wrap:anywhere}td,th{border:1px solid #ccd1d5;padding:6px}img{max-width:100%}pre{white-space:pre-wrap;background:#eee;padding:15px}a{color:#075583}</style>'+html)
   await page.goto(pathToFileURL(file).href)
   const info=await page.evaluate(()=>({links:[...document.links].map(a=>a.href),images:[...document.images].filter(i=>!i.naturalWidth).map(i=>i.src),width:document.body.scrollWidth}))
   assert.deepEqual(info.images,[])
   if(info.width>1050)console.log('CHECK OVERFLOW',f,info.width)
   for(const href of info.links)if(href.startsWith('file:')){assert.ok(existsSync(fileURLToPath(href)),f+' '+href); links++}
   console.log(f,info.links.length,info.width)
   if([0,2,4,7,10,11].includes(count))await page.screenshot({path:'.work/review/doc'+count+'.png'})
   count++
 }
 console.log({count,links})
}finally{await b.close()}
