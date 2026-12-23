// Example C. Requests go through A. No controls, DOM overlay or second clock.
export function createC() {
  let host, target, mount, offReady, offChange, offMotion, offLoad
  let screen = null, progress = null, motion = null, frames = 0
  function bind() {
    if (!host) return
    const anchors = host.getVehicleAnchors?.() ?? host.getWheelPositions()
    target = anchors?.frontLeft ?? Object.values(anchors ?? {})[0] ?? null
    const group = host.getEnvironmentGroup?.()
    if (group && mount?.parent !== group) {
      mount?.removeFromParent()
      mount = group.clone(false)
      mount.name = 'Example C environment'
      group.add(mount)
    }
  }
  return {
    get frames() { return frames },
    get screen() { return screen },
    get progress() { return progress },
    get transition() { return motion },
    init(api) {
      if (host) return
      host = api
      offLoad = api.onVehicleLoadProgress?.(event => { progress = event })
      offMotion = api.onCameraTransition(event => { motion = event })
      offReady = api.onVehicleReady(bind)
      offChange = api.onVehicleChange?.(bind)
    },
    requestView(preset, seconds) {
      if (host?.getVehicle()) host.setCameraPreset(preset, seconds)
    },
    update(dt) {
      if (!target || !Number.isFinite(dt)) return
      screen = host.projectToScreen?.(target) ?? null
      frames++
    },
    dispose() {
      offChange?.()
      offReady?.()
      offMotion?.()
      offLoad?.()
      mount?.removeFromParent()
      offChange = offReady = offMotion = offLoad = null
      host = target = mount = screen = progress = motion = null
    }
  }
}
