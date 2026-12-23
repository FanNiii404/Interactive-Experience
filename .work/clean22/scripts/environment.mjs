// A calibrated, neutral RGBE light probe. The panorama only lights the car.
import { writeFileSync } from 'node:fs'
const W=1536, H=W/2
const hdr=Buffer.alloc(W*H*4)
const clamp=n=>Math.max(0,Math.min(1,n))
function panel(x,y,w,h,edge=.05) {
  const d=Math.min((w-Math.abs(x))/w,(h-Math.abs(y))/h)
  const t=clamp(.5+.5*d/edge)
  return t*t*(3-2*t)
}
for(let i=0;i<H;i++){
  const lat=(.5-(i+.5)/H)*Math.PI
  for(let j=0;j<W;j++){
    const lon=((j+.5)/W-.5)*2*Math.PI
    const x=Math.cos(lon)*Math.cos(lat),z=Math.sin(lon)*Math.cos(lat),y=Math.sin(lat)
    const lateral=Math.abs(x),end=Math.abs(z)
    // Ceiling silk, reflection cards, dark horizon and grey floor bounce.
    let e=.055+.095*clamp(-y*3)+.09*clamp(4*y)
    if(y>0) {
      const u=x/y, v=z/y
      e+=panel(u,v,.78,1.37,.23)*(.27+.82*clamp(.5+u*.64))
      e+=panel(Math.abs(u)-.78,v,.039,1.42,.42)*1.65
    }
    if(lateral>0) {
      const u=z/lateral, v=y/lateral
      e+=panel(u,v-.48,1.85,.36,.32)*(.27+.41*clamp((v-.13)*1.42))
      e+=panel(u,v-.87,1.2,.038,.28)*(x>0?1.28:2.35)
      e+=panel(u,v+.26,1.51,.142,.92)*.32
      e+=panel(Math.abs(u)-1.53,v-.25,.13,.46,.25)*.82
    }
    if(end>0){
      const u=x/end,v=y/end
      e+=panel(u,v-.31,.82,.225,.45)*(z>0?.56:.39)
      e+=panel(u,v-.61,.87,.05,.18)*(z>0?1.1:2.4)
      e+=panel(Math.abs(u)-.59,v-.08,.046,.37,.35)*.9
    }
    const exp=Math.ceil(Math.log2(e*1.025)),unit=255/2**exp, k=(i*W+j)*4
    hdr[k]=Math.round(e*unit*.989)
    hdr[k+1]=Math.round(e*unit)
    hdr[k+2]=Math.round(e*unit*1.022)
    hdr[k+3]=exp+128
  }
}
// Radiance scanlines, channel-major RLE.
const rows=[]
for (let y=0;y<H;y++) {
  const bytes=[2,2,W>>8,W&255]
  for(let c=0;c<4;c++) {
    const value=k=>hdr[4*(y*W+k)+c]
    for(let i=0;i<W;) {
      let n=1
      while(n<127 && i+n<W && value(i+n)===value(i)) n++
      if(n>=3) { bytes.push(128+n,value(i)); i+=n; continue }
      const first=i++
      while(i-first<127 && i<W && !(i+2<W&&value(i)===value(i+1)&&value(i)===value(i+2))) i++
      bytes.push(i-first)
      for(let x=first;x<i;x++) bytes.push(value(x))
    }
  }
  rows.push(Buffer.from(bytes))
}
writeFileSync('public/hdr/studio.hdr',Buffer.concat([Buffer.from('#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n\n-Y '+H+' +X '+W+'\n'), ...rows]))
