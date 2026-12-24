import * as T from 'three'
export function createSilk(){
 const panel=new T.Group()
 panel.name='Studio • overhead silk'
 const frame=new T.MeshBasicMaterial({color:0x303234}),metal=new T.MeshBasicMaterial({color:0x747675}),
 bead=new T.MeshBasicMaterial({color:0x72706c}),face=new T.MeshBasicMaterial(),rim=new T.MeshBasicMaterial()
 function band(w,d,r,y,b,material){
  const path=new T.CurvePath(),pts=[]
  for(let i=0;i<4;i++){
   const x=(i<2?1:-1)*(w*.5-r),z=(i===0||i===3?-1:1)*(d*.5-r)
   for(let j=0;j<=16;j++){
    let a=(i-1+j/16)*Math.PI*.5;pts.push([x+r*Math.cos(a),z+r*Math.sin(a),Math.cos(a),Math.sin(a)])
   }
  }
  let pos=[],idx=[]
  for(let i=0;i<pts.length;i++){
   const [x,z,xn,zn]=pts[i]
   for(const u of [0,1])pos.push(x-xn*b*u,y,z-zn*b*u)
   const a=2*i,c=(a+2)%(pts.length*2)
   idx.push(a,c,c+1,a,c+1,a+1)
  }
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3));geometry.setIndex(idx);material.side=T.DoubleSide
  const m=new T.Mesh(geometry,material);panel.add(m)
 }
 band(2.84,5.34,.68,0,.512,frame)
 band(2.83,5.33,.68,-.01,.027,metal)
 band(2.70,5.20,.61,-.018,.234,face)
 band(2.13,4.63,.34,-.017,.032,rim)
 band(2.83,5.33,.68,.067,.05,bead)
 band(2.68,5.18,.605,.101,.155,face)
 band(1.73,4.2,.395,.118,.146,frame)
 band(1.70,4.17,.375,.114,.088,rim)
 const body=new T.Shape()
 function rail(x,z,w,h,d,m){
  const o=new T.Mesh(new T.BoxGeometry(w,h,d),m);o.position.set(x,h*.5,z);panel.add(o)
 }
 for(const x of [-.86,.86])for(const z of [-2.18,2.18])rail(x,z,.009,1.86,.009,metal)
 for(let j=-2;j<=2;j++){
  rail(0,j*.83,.99,.051,.717,frame)
  const a=new T.Mesh(new T.BoxGeometry(.934,.014,.667),face);a.position.set(0,-.012,j*.83);panel.add(a)
 }
 panel.scale.set(.958,1,.89)
 panel.position.set(0,2.424,0)
 panel.geometry={dispose(){}}
 panel.material={dispose(){panel.traverse(o=>{if(o!==panel)o.geometry.dispose()});for(const m of [frame,metal,bead,face,rim])m.dispose()}}
 function place(camera,power){
  const y=camera.position.y
  panel.visible=y<2.315 && camera.matrixWorld.elements[9]<.51 && power>.26
  face.color.setScalar(3.75*power**2);rim.color.setRGB(1.58*power,1.72*power,1.9*power)
  return power
 }
 return {panel,place}
}
