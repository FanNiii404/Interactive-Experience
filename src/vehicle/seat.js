import { Color, Vector3 } from 'three'
import { DetailGeometry } from './detailGeometry.js'

// InteriorA_Normal, 512 px. The four stitch tracks repeat about 56 times
// per UV tile. Follow the triangles of each actual seat, including its recline.
const tracks = [473.5, 486.5, 495, 507.5]
const bolsterTracks = [...tracks, 481]
const seatBands = new Set(['-1062,-1026', '-1090,-1070', '-82,-47', '-66,-47', '-82,-66'])
const thread = new Color(0x746961)
const piping = new Color(0x292422)

function trace(out, a, b, normal, welt) {
  if (a.u > b.u) [a, b] = [b, a]
  const delta = b.u - a.u
  if (delta < 0.0001) return
  const tangent = b.p.clone().sub(a.p)
  const width = normal.clone().cross(tangent).normalize()
  const at = (t, w, h, tilt, color) => {
    const p = a.p.clone().addScaledVector(tangent, t)
      .addScaledVector(width, w).addScaledVector(normal, h)
    return out.vertex(p, normal.clone().addScaledVector(width, tilt).normalize(), color)
  }
  if (welt) {
    // A narrow raised bead follows the fold between the two bolster tracks.
    const row = t => [
      at(t, -.00083, -.00003, -1.9, piping),
      at(t, 0, .00069, 0, piping),
      at(t, .00083, -.00003, 1.9, piping)
    ]
    const start = row(0), end = row(1)
    for (let i = 0; i < 2; i++) out.quad(start[i], end[i], end[i+1], start[i+1])
    return
  }
  // Taper each end into the leather. Clip a stitch at UV triangle edges,
  // retaining the phase so it continues on the neighbouring triangle.
  const first = a.u * 56, last = b.u * 56
  for (let k = Math.floor(first); k < last; k++) {
    const start = Math.max(k + .10, first), end = Math.min(k + .90, last)
    if (end - start < .01) continue
    const t = (start - first) / (last - first)
    const u = (end - first) / (last - first)
    const mid = (t + u) * .5
    // The two end points sit just inside the leather. Two triangles form
    // the upper arch of each stitch, with a rounded normal across the thread.
    const l = at(t, 0, -.000024, 0, thread)
    const a = at(mid, -.00043, .00027, -.86, thread)
    const r = at(u, 0, -.000024, 0, thread)
    const b = at(mid, .00043, .00027, .86, thread)
    out.quad(a, r, b, l)
  }
}

function trimSeat(out, mesh, bolster) {
  const { position, uv } = mesh.geometry.attributes
  const index = mesh.geometry.index.array
  for (let k = 0; k < index.length; k += 3) {
    const ids = [index[k], index[k+1], index[k+2]]
    const v = ids.map(i => uv.getY(i))
    const low = Math.min(...v), high = Math.max(...v)
    // Exclude the steering wheel, door cards, transmission tunnel and carpets.
    // The original FBX gives these UV strips their own boundaries in 1/1024 units.
    if (!seatBands.has([Math.round(low*1024), Math.round(high*1024)].join(','))) continue
    const p = ids.map(i => new Vector3().fromBufferAttribute(position, i))
    const centre = p[0].clone().add(p[1]).add(p[2]).multiplyScalar(1/3)
    const x = Math.abs(centre.x)
    if (x < .06 || x > .61 || centre.y < .145 || centre.z < -.39 || centre.z > .54) continue
    const normal = p[1].clone().sub(p[0]).cross(p[2].clone().sub(p[0])).normalize()
    const rows = bolster ? bolsterTracks : tracks
    for (const row of rows) {
      const target = Math.floor(low) + row / 512
      if (target <= low || target >= high) continue
      const hits = []
      for (let i = 0; i < 3; i++) {
        const j = (i+1)%3
        if ((v[i]-target)*(v[j]-target) >= 0) continue
        const t = (target - v[i]) / (v[j] - v[i])
        const u = uv.getX(ids[i]) * (1-t) + uv.getX(ids[j]) * t
        hits.push({ p: p[i].clone().lerp(p[j], t), u })
      }
      if (hits.length === 2) trace(out, hits[0], hits[1], normal, row === 481)
    }
  }
}

export function addSeats(car) {
  const out = new DetailGeometry()
  trimSeat(out, car.root.getObjectByName('int_Color'), false)
  trimSeat(out, car.root.getObjectByName('int_Color_2'), true)
  return out.attach(car, 'Huayra seat stitching', 'interior', { roughness: .78 })
}
