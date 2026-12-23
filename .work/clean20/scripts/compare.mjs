import { execFileSync } from 'node:child_process'
import { mkdir, writeFile } from 'node:fs/promises'
import { shots,finishes } from './shots.mjs'
const root='reference/'
await mkdir(root+'comparison',{recursive:true})
const ffmpeg=(...args)=>execFileSync('ffmpeg',['-loglevel','error','-y',...args])
const directory='reference/comparison/'
const header=[
  '# 参考帧和实拍截图',
  '',
  '左图为小米 SU7 原片，去掉顶部 22 像素的浏览器栏。右图为 Pagani 页面在 1280 × 640 重新渲染的同画幅截图。两边均未拉伸。点击表内机位打开 1920 × 1080 原图。原片缺少正后、局部微距和部分机位，表中注明了可对照的部位。',
  '',
  '![首页对照](02_side.jpg)',
  '',
  '| 机位 | 参考时间 | 并排查看 | 对照内容 |',
  '|---|---:|---|---|'
]
for(const [file,preset,second,note] of [...shots,...finishes.map(([name,t])=>[name,name,t,'侧面车漆或车衣'])]){
  const time=String(second).padStart(3,'0')
  const group=shots.some(row=>row[0]===file)?'screenshots':'finishes'
  ffmpeg('-i',root+'frames/'+time+'.jpg','-i',root+'matched/'+file+'.png','-filter_complex',
    '[0:v]crop=1280:640:0:22,setsar=1,format=rgb24[left];[1:v]setsar=1,format=rgb24[right];[left][right]hstack=inputs=2',
    '-frames:v','1','-q:v','2',directory+file+'.jpg')
  header.push('| ['+preset+'](../'+group+'/'+file+'.png) | ['+second+' 秒](../frames/'+time+'.jpg) | [对照]('+file+'.jpg) | '+note+' |')
}
await writeFile(directory+'README.md',header.join('\n')+'\n')
function sheet(name,files,columns,w=640) {
  const h=w*9/16
  const scaling=files.map((_,i)=>'['+i+':v]scale='+w+':'+h+':flags=lanczos,setsar=1[t'+i+']').join(';')
  const inputs=files.map((_,i)=>'[t'+i+']').join('')
  const layout=files.map((_,i)=>(i%columns)*(w+4)+'_'+Math.floor(i/columns)*(h+4)).join('|')
  ffmpeg(...files.flatMap(f=>['-i',root+f+'.png']),'-filter_complex',
    scaling+';'+inputs+'xstack=inputs='+files.length+':layout='+layout+':fill=0x313435','-frames:v','1','-q:v','2',root+name+'.jpg')
}
sheet('views',shots.slice(0,12).map(([file])=>'screenshots/'+file),3)
sheet('chapters',shots.slice(12).map(([file])=>'screenshots/'+file),2)
sheet('colorways',finishes.map(([file])=>'finishes/'+file),3)
sheet('candidates',['A','B','C'].flatMap(k=>['side','frontLeft','paint'].map(p=>'looks/'+k+'_'+p)),3)
console.log('29 pairs and 4 contact sheets')
