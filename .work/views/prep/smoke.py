from pathlib import Path
f=Path('.work/views/prep')
s=(f/'views-delivery.mjs').read_text()
s=s[:s.index('const browser = await openBrowser()')]+"""const script='local-layout-fixture', hardware=null
import { copyFile } from 'node:fs/promises'
for (const e of full) {
 const dest=out+'/'+e.file
 await copyFile(base+'/'+e.preset+'.jpg',dest)
 records.push({...e,look:e.look||'A',poseError:0})
}
for (const e of matched) {
 const dest=out+'/'+e.file
 const original='reference/matched/'+e.file.split('/')[1].replace('.jpg','.png')
 pair(e.second,await readFile(original),dest)
 records.push({...e,look:'A'})
}
""" + s[s.index('assert.equal(records.length,71)'):]
(f/'smoke.mjs').write_text(s)
