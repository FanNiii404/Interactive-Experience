import {exportPainted} from './exporter.js'
import {parseModel} from './importer.js'
const $=id=>document.getElementById(id)
const key='factory',stock='models/pagani/huayra.glb'
const fixed={id:key,name:'Pagani Huayra',filename:'Pagani-Huayra-2014.glb'}
export function setupLibrary({switchCar,toast,api,getWrap}){
 const drawer=$('drawer'),list=$('list'),info=$('libraryInfo'),confirm=$('confirm')
 const rows=new Map([[key,fixed]])
 let current=key,db,busy=false,waiting=null
 const ready=new Promise(resolve=>{
  try{
   const req=indexedDB.open('HuayraAtelier.Models',1)
   req.onupgradeneeded=()=>req.result.createObjectStore('cars',{keyPath:'id'})
   req.onsuccess=()=>{
    db=req.result
    db.onversionchange=()=>{db.close();db=null}
    const get=db.transaction('cars').objectStore('cars').getAll()
    get.onsuccess=()=>{for(const item of get.result.sort((a,b)=>(a.created||0)-(b.created||0))){
      if(item.id===key)continue
      if(item.buffer instanceof ArrayBuffer){
       item.blob=new Blob([item.buffer]);delete item.buffer
      }
      if(item.blob instanceof Blob)rows.set(item.id,item)
    }
    draw();resolve()}
    get.onerror=()=>{db=null;resolve()}
   }
   req.onerror=req.onblocked=()=>resolve()
  }catch{resolve()}
 })
 const message=s=>{info.textContent=s}
 async function write(row,remove=false){
  if(!db||row.id===key)return Promise.resolve(false)
  // ArrayBuffer also works in WebKit data stores that reject File / Blob records.
  let record
  if(!remove){
   try{const {blob,...meta}=row;record={...meta,buffer:await blob.arrayBuffer()}}
   catch{return false}
  }
  return new Promise(resolve=>{
   try{
    const tx=db.transaction('cars','readwrite'),store=tx.objectStore('cars')
    if(remove)store.delete(row.id);else store.put(record)
    tx.oncomplete=()=>resolve(true)
    tx.onabort=tx.onerror=()=>resolve(false)
   }catch{resolve(false)}
  })
 }
 function make(tag,text,cls=''){
  const el=document.createElement(tag);el.textContent=text;el.className=cls;return el
 }
 function open(){if(!drawer.open)drawer.showModal();message(db?'':'当前浏览器无法持久保存，请在关闭前导出。');draw()}
 $('library').onclick=async()=>{await ready;open()}
 function download(blob,filename){
  const a=document.createElement('a')
  a.href=URL.createObjectURL(blob)
  a.download=filename;document.body.append(a);a.click();a.remove()
  setTimeout(()=>URL.revokeObjectURL(a.href),60000)
 }
 function exportFile(row){
  download(row.id===key?new Blob([window.bytes(stock)],{type:'model/gltf-binary'}):row.blob,row.filename)
  message('已请求导出原始文件 · '+row.filename)
 }
 async function savePaint(){
  if(busy)return
  busy=true;draw();message('正在打包网格与贴图…')
  try{
   const active=current===key
   const blob=await exportPainted(active?api:null,active?getWrap():null)
   download(blob,'Pagani-Huayra-2014-Finish.glb')
   message('已导出带贴图的静态 GLB · 车门和舱盖已合拢')
  }catch(e){message('贴图导出失败 · '+e.message)}
  finally{busy=false;draw()}
 }
 async function show(row,add=false){
  if(busy)return
  if(current===row.id){drawer.close();return}
  busy=true;draw()
  message('正在装配车模…')
  try{
   const fresh=row.id===key?null:await parseModel(new File([row.blob],row.filename))
   switchCar(fresh,row.name)
   current=row.id
   let warning=''
   if(add){
    if(!await write(row)){row.session=true;warning='仅在本次会话保留，请导出备份'}
    rows.set(current,row)
   }
   drawer.close();toast(warning||(fresh?'已载入 · '+row.name:'已切换至基础模型'))
  }catch(e){message('载入失败 · '+(e.message||'请检查车模格式').slice(0,110))}
  finally{busy=false;draw()}
 }
 function draw(){
  list.replaceChildren()
  for(const row of rows.values()){
   const base=row.id===key,on=current===row.id
   const box=make('div','','model'+(on?' active':''))
   const pick=make('button',row.name),save=make('button','导出原件')
   pick.title='查看 '+row.name
   pick.append(make('small',(on?'当前 · ':'')+(base?'基础模型':row.filename.split('.').pop().toUpperCase()+' · '+(row.blob.size/1048576).toFixed(2)+' MB'+(row.session?' · 临时':''))))
   pick.onclick=()=>show(row);pick.disabled=busy
   save.onclick=()=>exportFile(row)
   box.append(pick,save)
   if(base){
    save.textContent='导出原件';save.title='导出原始 GLB（不含贴图）'
    const p=make('button','导出带贴图','painted');p.disabled=busy;p.onclick=savePaint
    p.title=on?'导出当前车漆与贴图的静态 GLB':'导出白色静态 GLB'
    box.append(p,make('span','已锁定','fixed'))
   }
   else{
    const btn=make('button','删除','remove');btn.disabled=busy
    btn.onclick=()=>{waiting=row;$('which').textContent='将从模型库中删除「'+row.name+'」，磁盘上的原文件会保留。';confirm.showModal();$('cancel').focus()}
    box.append(btn)
   }
   list.append(box)
  }
  $('add').disabled=busy
 }
 $('cancel').onclick=()=>confirm.close()
 $('erase').onclick=async()=>{
  const row=waiting
  if(!row||!confirm.open||row.id===key||busy||!rows.has(row.id))return
  confirm.close();busy=true;waiting=null;draw()
  try{
   if(!row.session&&!await write(row,true)){message('无法删除，请检查浏览器的本地存储权限。');return}
   if(row.id===current){switchCar(null,fixed.name);current=key}
   rows.delete(row.id);message('已删除 · '+row.name)
  }finally{busy=false;draw()}
 }
 async function load(file){
  await ready
  if(!file||busy)return
  open()
  if(!/\.(glb|gltf|obj|fbx)$/i.test(file.name))return message('请使用 GLB、内嵌 glTF、OBJ 或 FBX 文件。')
  const id='local-'+Array.from(crypto.getRandomValues(new Uint32Array(3))).join('-')
  const name=file.name.replace(/\.[^.]+$/,'').trim()||'本地模型'
  return show({id,name,filename:file.name,blob:file,created:Date.now()},true)
 }
 $('add').onclick=()=>$('file').click()
 $('file').onchange=e=>{load(e.target.files[0]);e.target.value=''}
 window.addEventListener('dragover',e=>e.preventDefault())
 window.addEventListener('drop',e=>{e.preventDefault();if(!document.querySelector('#guide[open],#confirm[open]'))load(e.dataTransfer.files[0])})
}
