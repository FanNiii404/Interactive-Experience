// Example B. Run with api.registerEffect('mock-b', createB()).
// Only the cloned glass material belongs to this example. Textures stay with A.
export function createB() {
  let host, bound, borrowed, undo, offReady, offChange, frames = 0
  function release() {
    undo?.()
    borrowed?.dispose()
    bound = borrowed = undo = null
  }
  function bind() {
    const root = host?.getVehicle()
    if (root === bound) return
    release()
    if (!root) return
    const glass = host.getVehicleMeshes().find(mesh =>
      host.getOriginalMaterial(mesh).userData?.group === 'glass')
    if (!glass) return
    borrowed = host.getOriginalMaterial(glass).clone()
    borrowed.name = 'Example B glass'
    borrowed.opacity *= .6
    undo = host.overrideVehicleMaterials({ glass: borrowed }, 10)
    bound = root
  }
  return {
    get frames() { return frames },
    init(api) {
      if (host) return
      host = api
      offReady = api.onVehicleReady(bind)
      offChange = api.onVehicleChange?.(bind)
    },
    update(dt) {
      if (!bound || !Number.isFinite(dt)) return
      // Follow the shared clock. Inspect the camera without changing it.
      if (host.getCamera().isPerspectiveCamera) frames++
    },
    dispose() {
      offChange?.()
      offReady?.()
      release()
      host = offChange = offReady = null
    }
  }
}
