import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { Color } from 'three'
import { HUAYRA_TEXTURES } from './coreapp/materials/textures.js'

// Rebuild a self-contained, uncompressed glTF. The application uses custom
// shaders so export their portable base-colour, PBR and clearcoat inputs.
export async function exportPainted(api,wrap=null) {
  const material=api?.getVehicleMaterials?.()?.paint?.[0]
  const paint=(material?.color?.clone()??new Color('#f5f5f2'))
  const lit=api?.getLightsEnabled?.()??false
  let livery
  if(wrap==='wrap1'||wrap==='wrap2') {
    const img=new Image()
    img.src=window.asset('textures/vehicle/'+HUAYRA_TEXTURES[wrap])
    await img.decode()
    const canvas=document.createElement('canvas')
    canvas.width=img.naturalWidth; canvas.height=img.naturalHeight
    const ctx=canvas.getContext('2d')
    ctx.fillStyle='#'+paint.getHexString()
    ctx.fillRect(0,0,canvas.width,canvas.height)
    ctx.drawImage(img,0,0)
    const result=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'))
    if(!result)throw new Error('无法保存贴膜，请重新选择车漆。')
    livery=new Uint8Array(await result.arrayBuffer())
  }
  const source=window.bytes('models/pagani/huayra.glb')
  const header=new DataView(source)
  const size=header.getUint32(12,true), dataOffset=28+size
  const asset=JSON.parse(new TextDecoder().decode(new Uint8Array(source,20,size)))
  const geometry=new Uint8Array(asset.buffers[1].byteLength)
  await MeshoptDecoder.ready
  for(const view of asset.bufferViews){
    const c=view.extensions.EXT_meshopt_compression
    const src=new Uint8Array(source,dataOffset+c.byteOffset,c.byteLength)
    const dst=geometry.subarray(view.byteOffset,view.byteOffset+view.byteLength)
    MeshoptDecoder.decodeGltfBuffer(dst,c.count,c.byteStride,src,c.mode,c.filter)
    delete view.extensions
    view.buffer=0
  }
  // The original colour channel encodes ambient visibility only.
  for(const mesh of asset.meshes)for(const p of mesh.primitives){
    const a=asset.accessors[p.attributes.COLOR_0]
    if(!a)continue
    const v=asset.bufferViews[a.bufferView]
    for(let i=0; i<a.count; i++){
      const j=v.byteOffset+(a.byteOffset??0)+i*(v.byteStride??4)
      const ao=geometry[j]
      geometry[j]=geometry[j+1]=geometry[j+2]=Math.round(255*Math.pow(ao/255,.63))
      geometry[j+3]=255
    }
  }
  asset.extensionsUsed=['KHR_materials_clearcoat']
  delete asset.extensionsRequired
  asset.images=[];asset.textures=[]
  const chunks=[geometry],loaded={}
  let bytes=geometry.byteLength
  function texture(id){
    if(loaded[id]!==undefined)return {index:loaded[id]}
    const png=id==='livery'?livery:new Uint8Array(window.bytes('textures/vehicle/'+HUAYRA_TEXTURES[id]))
    const bufferView=asset.bufferViews.length
    asset.bufferViews.push({buffer:0,byteOffset:bytes,byteLength:png.byteLength})
    bytes+=png.byteLength
    chunks.push(png)
    if(bytes%4){const pad=4-bytes%4; chunks.push(new Uint8Array(pad));bytes+=pad}
    const index=asset.images.length
    asset.images.push({bufferView,name:id,mimeType:'image/png'})
    asset.textures.push({source:index})
    loaded[id]=index
    return {index}
  }
  function finish(k,color,metal,rough,map,normal,alpha=1,cutoff=0,coat=0) {
    const m=asset.materials[k]
    const pbr=m.pbrMetallicRoughness={baseColorFactor:[...new Color(color).toArray(),alpha],metallicFactor:metal,roughnessFactor:rough}
    if(map) pbr.baseColorTexture=texture(map)
    if(normal) m.normalTexture={...texture(normal),scale:.60}
    if(alpha<1)m.alphaMode='BLEND'
    if(cutoff){m.alphaMode='MASK';m.alphaCutoff=cutoff}
    if(coat)m.extensions={KHR_materials_clearcoat:{clearcoatFactor:coat,clearcoatRoughnessFactor:.17}}
    return m
  }
  const white=0xffffff
  finish(0,white,.56,.27,'trim')
  finish(1,white,.94,.31,'trim')
  finish(2,0xd9dee1,1,.05)
  finish(3,white,.76,.205,'badge','badgeNormal',1,.38)
  finish(4,white,.51,.46,'grille','grilleNormal',1,.32).doubleSided=true
  finish(5,white,.43,.325,'carbon','carbonNormal',1,0,.46)
  finish(6,0x0c171d,0,.069,null,null,.276)
  finish(7,0x1c2c39,0,.047,null,null,.18)
  finish(8,0x860409,0,.105,null,null,.48).emissiveFactor=lit?[.16,.002,.002]:[0,0,0]
  finish(9,0x111316,.08,.72)
  finish(10,white,.69,.34,'engine','engineNormal',1,.32)
  finish(11,white,.55,.32,'interior','interiorNormal',1,.28)
  finish(12,0x695044,0,.53,'interior','interiorNormal')
  finish(13,0x95867b,0,.53,'interior','interiorNormal')
  finish(14,livery?white:paint,material?.metalness??.32,material?.roughness??.24,livery?'livery':null,null,1,0,.91)
  finish(15,0xc4c7ca,.92,.24,null,null,1,0,.28)
  finish(16,0xdadada,.2,.39,'plate')
  finish(17,white,.72,.20,'light')
  finish(18,0xb3b3b3,.85,.28,null,'wheelNormal',1,0,.34)
  finish(19,white,0,.71,'wheel','wheelNormal')
  finish(20,white,.58,.42,'wheel','wheelNormal')
  finish(21,white,.23,.38,'caliperBadge',null,1,.40)
  finish(22,white,.62,.35,'caliper','caliperNormal').occlusionTexture=texture('caliperAO')
  finish(23,0xc92619,.33,.34,null,'caliperNormal',1,0,.74).occlusionTexture=texture('caliperAO')
  for(const [i,id,power] of [[11,'interiorEmission',.73],[17,'lightEmission',lit?.22:0]]){
    asset.materials[i].emissiveTexture={...texture(id),texCoord:1}
    asset.materials[i].emissiveFactor=[power,power,power]
  }
  asset.buffers=[{byteLength:bytes}]
  const encoded=new TextEncoder().encode(JSON.stringify(asset))
  const length=(encoded.length+3)&~3
  const glb=new Uint8Array(28+length)
  const v=new DataView(glb.buffer)
  const words=[0x46546c67,2,glb.length+bytes,length,0x4e4f534a]
  words.forEach((n,i)=>v.setUint32(i*4,n,true))
  glb.set(encoded,20)
  glb.fill(32,20+encoded.length,20+length)
  v.setUint32(20+length,bytes,true);v.setUint32(24+length,0x004e4942,true)
  return new Blob([glb,...chunks],{type:'model/gltf-binary'})
}
