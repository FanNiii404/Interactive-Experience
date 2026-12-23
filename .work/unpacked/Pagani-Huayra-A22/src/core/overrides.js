// A owns the persistent materials. Effects lend replacement materials to this
// stack, never replace or roll back A's evolving finish state.
export function createOverrides(invalidate) {
  const originals=new Map(), layers=[]
  const original=mesh=>originals.get(mesh)??mesh.material
  function refresh() {
    for(const [mesh,base] of originals) {
      const select=m=>{
        for(const layer of layers) {
          const value=layer.groups[m.userData.group]
          if(value)return value
        }
        return m
      }
      mesh.material=layers.length ? Array.isArray(base)?base.map(select):select(base) : base
    }
    if(!layers.length) originals.clear()
    invalidate()
  }
  return {
    original,
    apply(meshes,groups,priority) {
      if(!Number.isFinite(priority)||!groups||!Object.values(groups).every(m=>m?.isMaterial))
        throw new TypeError('Expected group → Material, finite priority')
      const layer={groups:{...groups},priority}
      if (!layers.length) for(const mesh of meshes) originals.set(mesh,mesh.material)
      layers.unshift(layer)
      layers.sort((a,b)=>b.priority-a.priority)
      refresh()
      return ()=>{
        const at=layers.indexOf(layer)
        if(at===-1)return
        layers.splice(at,1)
        refresh()
      }
    },
    clear(){layers.length=0;refresh()}
  }
}
