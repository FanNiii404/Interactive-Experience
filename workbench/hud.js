export function setupHud(app, palette, toggle, label) {
  toggle.onclick = () => {
    const hidden = app.classList.toggle('hud-hidden')
    toggle.setAttribute('aria-pressed', String(hidden))
    toggle.title = hidden ? '显示 HUD' : '隐藏 HUD'
    toggle.setAttribute('aria-label', toggle.title)
    if (hidden) reset()
  }

  const buttons = Array.from(palette.querySelectorAll('button'))
  const glass = document.getElementById('dockGlass')
  const hints = document.getElementById('hints')
  let anchor = 0, speed = 0, items = [], rect, pitch, pointer = null, dirty = true, moving = false
  // Measure only the untransformed slots, never the animated hit boxes.
  function measure() {
    rect = palette.getBoundingClientRect()
    items = buttons.filter(b => !b.hidden).map(b => {
      const box = b.getBoundingClientRect()
      return {b, w:box.width, x:box.left+box.width/2, zoom:0, velocity:0, target:0}
    })
    pitch = items.length > 1 ? items[1].x-items[0].x : 48
    dirty = false
  }
  function leave() {
    pointer = null
    for (const item of items) item.target = 0
  }
  function reset() {
    leave()
    for (const b of buttons) b.style.removeProperty('transform')
    label.style.removeProperty('transform')
    hints.style.removeProperty('translate')
    glass.style.removeProperty('transform')
    anchor = speed = 0
    dirty = true
    moving = false
  }
  new ResizeObserver(reset).observe(palette)
  window.addEventListener('resize', reset)
  window.addEventListener('blur', leave)
  function track(e) {
    if (e.pointerType === 'touch') return
    if (dirty) measure()
    if (!items.length) return
    pointer = {x:Math.max(items[0].x, Math.min(items.at(-1).x, e.clientX)), y:e.clientY}
    moving = true
  }
  palette.addEventListener('pointerenter', track)
  palette.addEventListener('pointermove', track)
  palette.addEventListener('pointerleave', leave)
  palette.addEventListener('pointercancel', leave)

  return dt => {
    if (!moving) return
    let extra = 0, lift = 0, origin = 0
    // Exact critically damped spring step, stable even on slow frames.
    const omega = 46, decay = Math.exp(-omega*dt)
    for (const item of items) {
      if (pointer) {
        const dx = (pointer.x-item.x)/(pitch*1.12)
        const dy = (pointer.y-(rect.top+rect.height/2))/(pitch*2.6)
        item.target = .74*Math.exp(-.5*(dx*dx+dy*dy))
        // Keep the slot under the cursor stable, including at either end.
        const fraction = Math.min(1, Math.max(0, .5+(pointer.x-item.x)/pitch))
        origin += fraction*item.w*item.target
      }
      const delta = item.zoom-item.target
      const impulse = item.velocity+omega*delta
      item.zoom = item.target+(delta+impulse*dt)*decay
      item.velocity = (item.velocity-omega*impulse*dt)*decay
      const grow = item.zoom*item.w
      item.shift = extra+grow/2
      extra += grow
      lift = Math.max(lift,grow)
    }
    const impulse = speed+omega*(anchor-origin)
    anchor = origin+(anchor-origin+impulse*dt)*decay
    speed = (speed-omega*impulse*dt)*decay
    if (!pointer && extra < .02) return reset()
    // Match the animated outer edges without resizing the flex container.
    glass.style.transform = 'translateX('+(-anchor)+'px) scale('+(1+extra/rect.width)+','+(1+lift/rect.height)+')'
    for (const item of items)
      item.b.style.transform = 'translate3d('+(item.shift-anchor)+'px,0,0) scale('+(1+item.zoom)+')'
    label.style.transform = 'translateY('+(-lift)+'px)'
    hints.style.translate = '0 '+(-lift)+'px'
  }
}
