import { Color, Vector3 } from 'three'
import { DetailGeometry } from './detailGeometry.js'
import { socketHead } from './hardware.js'

// Existing EngineA decal planes, in mm. Keep the handed layout of the fasteners
// down the small central ribbed cover. Their spacing is not symmetrical.
const plate = [
  [ 44.308,684.279,-1045.348,  .0148,.9658,-.2590],
  [-44.402,697.783, -997.614, -.0362,.9529,-.3011],
  [-44.280,673.818,-1083.341, -.0362,.9630,-.2672],
  [-44.336,652.431,-1161.539, -.0362,.9530,-.3009],
  [-13.412,638.809,-1209.692, -.0058,.9316,-.3633],
  [ 43.766,645.182,-1187.645,  .0149,.9593,-.2822],
  [ 43.827,662.517,-1124.139,  .0148,.9603,-.2788]
]

function ferrule(out, point, axis, radius, width, color) {
  const origin = new Vector3(...point).multiplyScalar(.001)
  const up = new Vector3(...axis).normalize()
  const u = new Vector3(1,0,0).cross(up).normalize()
  const v = up.clone().cross(u)
  const count = 16
  const profile = [[-.5,-1,-2],[-.5,-.3,-.8],[-.35,0,0],[.35,0,0],[.5,-.3,.8],[.5,-1,2]]
  let last
  for (const [h, inset, tilt] of profile) {
    const row = []
    for (let i = 0; i < count; i++) {
      const angle = i * Math.PI * 2 / count
      const radial = u.clone().multiplyScalar(Math.cos(angle)).addScaledVector(v, Math.sin(angle))
      const point = origin.clone().addScaledVector(up, h * width * .001)
        .addScaledVector(radial, (radius + inset) * .001)
      row.push(out.vertex(point, radial.addScaledVector(up, tilt).normalize(), color))
    }
    if (last) for (let i = 0; i < count; i++) {
      const j = (i+1)%count
      out.quad(last[i], last[j], row[j], row[i])
    }
    last = row
  }
}

export function addBay(car) {
  const out = new DetailGeometry()
  for (const [x,y,z,a,b,c] of plate) socketHead(out, [x,y,z], [a,b,c], 4.0, 1.83, 6)
  for (const s of [-1, 1]) {
    // Two ribbed side plates, two central straps and the badge end.
    socketHead(out, [s*102.543,812.782,-1003.563], [-s*.0528,.9977,-.0424], 4.60, 2.15)
    socketHead(out, [s*80.568,816.027,-899.717], [-s*.0929,.9948,-.0423], 4.55, 2.15)
    socketHead(out, [s*29.085,766.384,-979.134], [s*.5771,.7733,-.2626], 4.75, 2.14, 1.7)
    socketHead(out, [s*29.927,792.360,-896.980], [s*.5134,.8194,-.2551], 4.30, 2.06, 2.55)
    socketHead(out, [s*18.791,762.074,-1015.286], [s*.4562,.8567,-.2406], 3.05, 1.64)
    // The model cable starts at the upper socket. Retain its bend and length.
    ferrule(out, [s*180.38,870.78,-824.85], [s*.083,.028,.996], 6.46, 4.1, new Color(0x676866))
  }
  // Both lips on the pipe union are present on the source 16-sided cylinder.
  const bronze = new Color(0xb57d64)
  ferrule(out, [0,786.78,-843.03], [0,.227,.974], 39.42, 2.25, bronze)
  ferrule(out, [0,782.72,-860.30], [0,.227,.974], 39.42, 2.25, bronze)
  return out.attach(car, 'Huayra engine fasteners and collars', 'engine', {
    metalness: .83, roughness: .34
  })
}
