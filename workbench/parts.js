import {
  BufferGeometry, Group, Mesh, Vector3, MeshBasicMaterial, MeshStandardMaterial,
  BackSide, DoubleSide, AdditiveBlending, LatheGeometry, Vector2, Float32BufferAttribute, Color,
} from 'three'
import { panelRuns } from './partdata.js'

// Local coordinates in metres. The front and rear clamshells hinge in
// opposite directions. Each door carries its glass, roof section and trim.
const mounts = [
  ['left',   .055, 1.132,  .110, 'z',  73, .92],
  ['right', -.055, 1.132,  .110, 'z', -73, .92],
  ['hood',       0, .474, 2.120, 'x',  61, 1.10],
  ['rear',       0, .533,-2.115, 'x', -58, 1.21],
]
const ignore = () => {}
const ease = t => t*t*(3-2*t)

export function createParts(api) {
  const car = api.getVehicle()
  const owned = new Set()
  const original = [], links = [], structures = []
  const keep = item => { owned.add(item); return item }
  const liner = keep(new MeshStandardMaterial({color:0x262729, roughness:.59, metalness:.25, side:BackSide}))
  const list = mounts.map(([id,x,y,z,axis,degrees,seconds]) => {
    const pivot = new Group(), local = new Group()
    pivot.name = 'Huayra hinge ' + id
    pivot.position.set(x,y,z)
    local.position.copy(pivot.position).negate()
    local.name = 'huayra_' + id
    pivot.add(local)
    car.add(pivot)
    const highlight = keep(new MeshBasicMaterial({ color:0x99d6ff, transparent:true, opacity:0,
      depthWrite:false, side:DoubleSide, polygonOffset:true, polygonOffsetFactor:-1, polygonOffsetUnits:-1,
      blending:AdditiveBlending, toneMapped:false }))
    return {id,pivot,local,axis,angle:degrees*Math.PI/180,seconds,highlight,accents:[],backs:[],progress:0,open:false,hover:0}
  })
  const byId = Object.fromEntries(list.map(j => [j.id,j]))
  let hover = '', disposed = false

  for (const [name, runs] of Object.entries(panelRuns)) {
    const source = car.getObjectByName(name)
    if (!source?.isMesh || !source.geometry.index) continue
    const g = source.geometry
    if (runs.reduce((n,r) => n + (r >> 3)*3,0) !== g.index.count) continue
    const buckets = [[],[],[],[],[]]
    let cursor = 0
    for (const run of runs) {
      const dest = buckets[run & 7]
      const end = cursor + (run >> 3)*3
      while (cursor<end) dest.push(g.index.array[cursor++])
    }
    original.push([source,g])
    for (let i=0; i<5; i++) {
      const indices=buckets[i]
      if (!indices.length && i!==0) continue
      const geometry = keep(new BufferGeometry())
      for (const [key,attr] of Object.entries(g.attributes)) geometry.setAttribute(key,attr)
      geometry.setIndex(indices)
      if (i===0) {
        source.geometry = geometry
        continue
      }
      const joint = list[i-1]
      const piece = source.clone(false)
      piece.name = name+'_'+joint.id
      piece.geometry = geometry
      piece.userData.assemblyId = joint.id
      joint.local.add(piece)
      links.push([source,piece])
      if (name==='Paint' || name==='Carbon1' || name==='Window') {
        const accent = new Mesh(geometry,joint.highlight)
        accent.raycast = ignore
        accent.visible = false
        accent.renderOrder = 7
        accent.name = 'Rollover '+piece.name
        joint.local.add(accent)
        joint.accents.push(accent)
        if (name!=='Window') {
          const back = new Mesh(geometry,liner)
          back.name = 'Inner '+piece.name
          back.layers.mask = piece.layers.mask
          back.visible = false
          back.userData.assemblyId = joint.id
          joint.local.add(back)
          joint.backs.push(back)
        }
      }
    }
  }
  // Telescoping lift supports are measured in the same space as the
  // welded mesh. A socket on the shell moves, its chassis mate stays put.
  const hardware = keep(new MeshStandardMaterial({vertexColors:true,metalness:.68,roughness:.32}))
  function turned(profile) {
    const geometry=keep(new LatheGeometry(profile.map(([r,y])=>new Vector2(r,y)),12))
    const colors=[]
    for(let i=0;i<=12;i++)for(const [, ,color] of profile) new Color(color).toArray(colors, colors.length)
    geometry.setAttribute('color',new Float32BufferAttribute(colors,3))
    return geometry
  }
  const titanium=0x85898d, dark=0x34373a, copper=0xcb8958, chrome=0xe7e7df
  const stem=turned([
    [0,-.012,titanium],[.010,-.009,titanium],[.012,0,dark],[.010,.010,dark],
    [.006,.016,titanium],[.005,.019,chrome],[.005,.40,chrome],[0,.40,chrome],
  ])
  const up = new Vector3(0,1,0)
  function support(id, base, end) {
    const joint=byId[id], root=new Group()
    root.name='Lift support '+id
    root.position.set(...base)
    const socket=new Vector3(...end).sub(joint.pivot.position)
    const direction=new Vector3()
    const d=root.position.distanceTo(new Vector3(...end))-.032
    const body=new Mesh(turned([
      [0,-.014,dark],[.011,-.01,dark],[.014,0,titanium],[.011,.012,titanium],
      [.008,.015,dark],[.008,.023,dark],[.011,.028,titanium],[.011,.033,copper],
      [.011,.041,copper],[.011,.044,dark],[.011,d-.027,dark],[.012,d-.024,titanium],
      [.012,d-.018,copper],[.012,d-.011,copper],[.012,d-.009,titanium],
      [.012,d-.003,titanium],[.010,d,dark],[0,d,dark],
    ]),hardware)
    const shaft=new Mesh(stem,hardware)
    shaft.rotation.x=Math.PI
    shaft.raycast=body.raycast=ignore
    root.add(body,shaft)
    root.visible=false
    car.add(root)
    structures.push({root,update() {
      root.visible=joint.progress>0
      if (!root.visible) return
      direction.copy(socket).applyQuaternion(joint.pivot.quaternion).add(joint.pivot.position).sub(root.position)
      shaft.position.y=direction.length()
      shaft.scale.y=(shaft.position.y-d+.015)/.40
      root.quaternion.setFromUnitVectors(up,direction.normalize())
    }})
  }
  for(const s of [-1,1]){
    support('rear',[s*.347,.575,-1.812],[s*.340,.7804,-1.463])
    support('hood',[s*.344,.476,1.782],[s*.319,.706,1.374])
    support(s>0?'left':'right',[s*.5826,.7641,-.339],[s*.291,1.0605,-.243])
  }
  function set(id,state) {
    const joint = byId[id]
    if (!joint || disposed) return false
    return joint.open = Boolean(state)
  }
  function update(dt) {
    if (disposed) return false
    let changed = false
    for (const [source,piece] of links) {
      piece.material = source.material
      piece.visible = source.visible
    }
    for (const j of list) {
      const next = Math.min(1,Math.max(0,j.progress + (j.open?1:-1)*dt/j.seconds))
      if (next!==j.progress) {
        j.progress = next
        j.pivot.rotation[j.axis] = ease(next)*j.angle
        for (const mesh of j.backs) mesh.visible = next>0
        changed = true
      }
      const alpha = Math.min(1,Math.max(0,j.hover+(hover===j.id?1:-1)*dt*7.5))
      if (alpha!==j.hover) {
        j.hover=alpha
        j.highlight.opacity = .14*ease(alpha)
        for (const mesh of j.accents) mesh.visible = alpha>0
        changed = true
      }
    }
    if (changed) for (const item of structures) item.update()
    return changed
  }
  return {
    update, set, toggle:id=>set(id,!byId[id]?.open), isOpen:id=>!!byId[id]?.open,
    getGroup:id=>byId[id]?.local, setHover:id=>{hover = id || ''},
    closeAll() {for(const j of list) set(j.id,false); hover=''},
    pick(hit) {
      const obj = hit?.object
      if (!obj?.visible || !obj.userData.assemblyId) return ''
      return obj.userData.assemblyId
    },
    dispose() {
      if (disposed) return
      disposed = true
      for(const [mesh,geometry] of original) mesh.geometry = geometry
      for(const j of list) j.pivot.removeFromParent()
      for(const item of structures) item.root.removeFromParent()
      for(const thing of owned) thing.dispose()
    },
  }
}
