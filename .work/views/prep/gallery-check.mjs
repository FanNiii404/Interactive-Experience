import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const browser=await chromium.launch({headless:true,args:['--disable-gpu']})
try {
 for(const [width,height] of [[1360,850],[390,844]]) {
  const page=await browser.newPage({viewport:{width,height}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',e=>{if(e.type()==='error')errors.push(e.text())})
  await page.goto(pathToFileURL((process.env.OUT||'.work/views/prep/smoke')+'/index.html').href)
  const stem='.work/views/prep/check-'+width
  await page.screenshot({path:stem+'-main.jpg',quality:92})
  assert.equal(await page.locator('#list button').count(),30)
  await page.locator('nav button').nth(1).click()
  await page.locator('#list button').nth(8).click()
  await page.locator('#before').evaluate(img=>img.decode())
  assert.equal(await page.locator('#list button').count(),9)
  await page.locator('nav button').nth(2).click()
  assert.equal(await page.locator('#list button').count(),3)
  await page.locator('nav button').nth(3).click()
  assert.equal(await page.locator('#list button').count(),29)
  await page.locator('#list button').nth(1).click()
  await page.locator('#after').evaluate(img=>img.decode())
  await page.screenshot({path:stem+'-video.jpg',quality:92})
  const d=await page.evaluate(()=>[document.documentElement.scrollWidth,window.innerWidth,...['#after','#before'].map(s=>document.querySelector(s).naturalWidth)])
  console.log(width,d)
  assert.equal(d[0],d[1])
  assert.equal(d[2],2560)
  if(width>1000) {
    const sizes=await page.evaluate(async()=>{
      const dims={}
      for(let i=0;i<71;i++) {
        openAt(i)
        await Promise.all([$('#before').decode(),$('#after').decode()])
        const size=$('#after').naturalWidth+'x'+$('#after').naturalHeight
        dims[size]=(dims[size]||0)+1
        if($('#before').naturalWidth!==$('#after').naturalWidth)throw Error('Comparison mismatch '+i)
      }
      return dims
    })
    console.log('Verified',sizes)
    assert.deepEqual(sizes,{'1920x1080':42,'2560x580':29})
  }
  assert.deepEqual(errors,[])
  await page.close()
 }
}finally{await browser.close()}
