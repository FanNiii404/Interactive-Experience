import { HUAYRA_CAMERA } from '../camera/index.js'
import { PALETTE } from '../materials/finish.js'
import { HUAYRA_TEXTURES } from '../materials/textures.js'

// Published GLB, measured in metres. See docs/MODEL_MEASUREMENTS.md.
// Shared slots (doors, seats, wheel corners, windshield) only get point anchors.
const nodes = (...names) => names.map(node => ({ node }))
const rim = 'Wheel1D_3D_3DWheel1D'
const texture = file => 'textures/vehicle/' + file
const { wrap1, wrap2, ...textures } = HUAYRA_TEXTURES
export const huayraConfig = {
  schemaVersion: 1, id: 'pagani-huayra-2014', brand: 'Pagani', name: 'Huayra',
  year: 2014, version: 'Coupé', model: 'models/pagani/huayra.glb', thumbnail: null,
  scale: 1, rotation: [0,0,0], centerOffset: [0,0,0],
  dimensions: { length: 4.607859135, width: 2.384413958, height: 1.151538253, wheelbase: 2.7920168 },
  wheels: {
    frontLeft:  [ .83, .3329212,  1.2615694],
    frontRight: [-.83, .3329212,  1.2615694],
    rearLeft:   [ .84, .3559479, -1.5304474],
    rearRight:  [-.84, .3559479, -1.5304474],
  },
  anchors: {
    windshield: [0,.9139,.8731], doorLeft: [.7857,.4999,.3346], doorRight: [-.7857,.4999,.3346],
    seatDriver: [.3228,.4565,.1124], seatPassenger: [-.3407,.4759,.1183],
    steeringWheel: [.323,.6657,.425], dashboard: [.3232,.748,.6093],
    console: [0,.5466,.6939], shifter: [-.0092,.4754,.477], pedals: [.2111,.3372,1.1286],
    mirror: [1.0617,.9149,1.0883], taillight: [.7684,.7611,-2.069],
    // Original close-up targets in src/camera/index.js
    paint: [.84,.646,-1.26], carbonFiber: [0,.81,-1.97], exhaust: [0,.69,-2.17],
    glass: [.28,.93,.62], headlight: [.70,.59,1.81],
  },
  materials: {
    body: nodes('Paint','Carbon1','C2'), paint: nodes('Paint'), carbonFiber: nodes('Carbon1'),
    glass: nodes('Window'), rim: nodes(rim), tire: nodes(rim+'_Tyre'), brakeDisc: nodes(rim+'_Disc'),
    brakeCaliper: nodes('CalliperGloss','Caliper_Color','CalliperBadgeA'),
    lights: nodes('LightA','Light_glass','red_glass'), taillight: nodes('red_glass'),
    mirror: nodes('Coloured_Mirror'), interior: nodes('InteriorA','int_Color','int_Color_2'),
    engine: nodes('EngineA'), exhaust: nodes('Coloured_Exhaust'), trim: nodes('C2','Coloured'),
    badge: nodes('BadgeA','ManufacturerPlateA'), grille: nodes('Grille1A'), base: nodes('Base'),
  },
  textures: Object.fromEntries(Object.entries(textures).map(([key,file]) => [key,texture(file)])),
  paints: PALETTE, wraps: { wrap1: texture(wrap1), wrap2: texture(wrap2) },
  camera: HUAYRA_CAMERA,
  features: { paint: true, wrap: true, interior: true, doors: false, lights: true, activeAero: false },
  lod: [], license: { source: '2014-pagani-huayra(2).zip', status: 'unverified', redistribution: null },
}
