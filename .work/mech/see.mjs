import {openBrowser} from '../../scripts/browser.mjs'
import {positions} from './angles.mjs'
import {mkdir} from 'node:fs/promises'
import {execFileSync} from 'node:child_process'
const browser=await openBrowser()
try {
 const width=Number(process.env.W||960),height=width*9/16
 const dir=process.env.OUT||'.work/mech/samples'
 await mkdir(dir,{recursive:true})
 const page=await browser.newPage({viewport:{width,height}})
 page.on('pageerror',e=>console.log(e))
 page.on('console',m=>{if(m.type()==='error')console.log(m.text())})
 await page.goto(process.env.URL||'http://127.0.0.1:4987/')
 await page.waitForFunction(()=>window.pagani?.getElapsedTime()>.24)
 await page.evaluate(()=>window.pagani.setControlsEnabled(false))
 if (process.env.BRIGHT) await page.evaluate(()=>window.pagani.getRenderer().toneMappingExposure*=4)
 const keys=process.argv.length>2?process.argv.slice(2):Object.keys(positions)
 for(const name of keys){
   const frame=positions[name]
   await page.evaluate(async ([p,t,fov,near=.012])=>{
    const a=window.pagani,c=a.getCamera()
    c.fov=fov;c.near=near;c.updateProjectionMatrix()
    c.position.fromArray(p);c.lookAt(...t);c.updateMatrixWorld()
    await new Promise(resolve=>{
      const start=a.getElapsedTime(),off=a.registerUpdate((dt,time)=>{if(time-start>.065){off();resolve()}})
    })
   },frame)
   await page.screenshot({type:'jpeg',quality:95,path:dir+'/'+name+'.jpg'})
 }
 console.log(keys.join(', '))
 if(keys.length>1) {
  const count=keys.length,columns=count>3?3:count
  const inputs=keys.flatMap(n=>['-i',dir+'/'+n+'.jpg'])
  const scale=keys.map((_,i)=>'['+i+':v]scale=440:248[t'+i+']').join(';')
  const labels=keys.map((_,i)=>'[t'+i+']').join('')
  const coords=keys.map((_,i)=>(i%columns)*442+'_'+Math.floor(i/columns)*250).join('|')
  execFileSync('ffmpeg',['-loglevel','error','-y',...inputs,'-filter_complex',scale+';'+labels+'xstack=inputs='+count+':layout='+coords+':fill=0x777777','-frames:v','1','-q:v','2',dir+'-sheet.jpg'])
 }
}finally{await browser.close()}
