import { Color, Vector3 } from 'three'
import { DetailGeometry } from './detailGeometry.js'

const steel = new Color(0x989b9b)
const bevel = new Color(0xd1d0cd)
const recess = new Color(0x29292a)
const floor = new Color(0x111215)

// Coordinates and radius are in mm from the original decal planes.
// Convert at construction so vehicle-local output remains in metres.
export function socketHead(out, point, axis, radius, height, depth = 1.25) {
  const origin = new Vector3(...point).multiplyScalar(.001)
  const up = new Vector3(...axis).normalize()
  const ref = Math.abs(up.x) > .8 ? new Vector3(0, 1, 0) : new Vector3(1, 0, 0)
  const u = up.clone().cross(ref).normalize()
  const v = up.clone().cross(u)
  const ring = (r, h, slope, color, hex = false) => {
    const row = []
    for (let i = 0; i < 12; i++) {
      const a = i * Math.PI / 6
      const radial = u.clone().multiplyScalar(Math.cos(a)).addScaledVector(v, Math.sin(a))
      const width = r * (hex && i % 2 ? Math.cos(Math.PI/6) : 1)
      const p = origin.clone().addScaledVector(radial, width * .001).addScaledVector(up, h * .001)
      const normal = up.clone().addScaledVector(radial, slope).normalize()
      row.push(out.vertex(p, normal, color))
    }
    return row
  }
  const join = (a, b) => {
    for (let i = 0; i < 12; i++) {
      const next = (i + 1) % 12
      out.quad(a[i], a[next], b[next], b[i])
    }
  }
  join(ring(radius, -depth, 16, recess), ring(radius, height * .72, 4, steel))
  join(ring(radius, height * .72, 1.6, steel), ring(radius * .87, height, .32, bevel))
  join(ring(radius * .87, height, .05, steel), ring(radius * .49, height, -.08, steel, true))
  join(ring(radius * .49, height, -.8, bevel, true), ring(radius * .41, height * .84, -3, recess, true))
  join(ring(radius * .41, height * .84, -14, recess, true), ring(radius * .41, height * .36, -14, floor, true))
  const base = ring(radius * .41, height * .36, 0, floor, true)
  const middle = out.vertex(origin.clone().addScaledVector(up, height * .00036), up, floor)
  for (let i = 0; i < 12; i++) out.indices.push(base[i], base[(i+1)%12], middle)
}

export function addHardware(car) {
  const out = new DetailGeometry()
  // The four side recesses are 1.30 mm deep. Preserve their existing rims.
  for (const sign of [-1, 1]) {
    socketHead(out, [sign*39.659,314.032,511.633], [sign,0,0], 5.13, 1.56)
    socketHead(out, [sign*39.155,326.932,453.727], [sign,0,0], 5.13, 1.56)
  }
  // The selector plate curves between its two differently inclined seats.
  socketHead(out, [0,392.927,459.193], [0,.9303,-.3668], 4.65, 1.42)
  socketHead(out, [0,403.708,529.607], [0,.9983,.0576], 4.65, 1.42)
  return out.attach(car, 'Huayra selector fasteners', 'interior', {
    metalness: .85, roughness: .31
  })
}
