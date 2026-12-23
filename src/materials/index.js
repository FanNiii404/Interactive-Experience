import {upholstery} from './leather.js'
import {rollingSurface} from './wheels.js'
import { Color, DoubleSide, MeshPhysicalMaterial, MeshStandardMaterial, Vector2 } from 'three'
import { createFinish } from './finish.js'
import { loadTextures } from './textures.js'

export { PALETTE } from './finish.js'

const scale = n => new Vector2(n, -n)
const gray = n => new Color(n, n, n)
const physical = options => new MeshPhysicalMaterial(options)
const standard = options => new MeshStandardMaterial(options)

// COLOR_0 carries visibility, not RGB paint. Apply it after lighting so that
// cavities dim the studio reflection but the instruments and bulbs stay lit.
function useBakedOcclusion(material) {
  if (material.vertexColors) return
  material.vertexColors = true
  const compile = material.onBeforeCompile.bind(material)
  const key = material.customProgramCacheKey()
  material.customProgramCacheKey = () => key + ':baked-ao'
  material.onBeforeCompile = (shader, renderer) => {
    compile(shader, renderer)
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <color_fragment>', '')
      .replace('#include <aomap_fragment>', `
        #include <aomap_fragment>
        float visibility = vColor.r;
        #ifdef CABIN_BOUNCE
          visibility=mix(visibility,sqrt(visibility),.64);
          reflectedLight.indirectDiffuse+=diffuseColor.rgb*.31;
        #endif
        reflectedLight.indirectDiffuse *= visibility;
        reflectedLight.indirectSpecular *= visibility;
        reflectedLight.directDiffuse *= mix(0.15, 1.0, visibility);
        reflectedLight.directSpecular *= mix(0.15, 1.0, visibility);
        #ifdef USE_CLEARCOAT
          clearcoatSpecularIndirect *= visibility;
          clearcoatSpecularDirect *= mix(0.15, 1.0, visibility);
        #endif
        #ifdef USE_SHEEN
          sheenSpecularIndirect *= visibility;
        #endif
      `)
  }
}

function resin(t) {
  const carbon = physical({
    color: gray(1.48), map: t.carbon, normalMap: t.carbonNormal, normalScale: scale(0.44),
    metalness: 0.43, roughness: 0.325, clearcoat: 0.46, clearcoatRoughness: 0.122,
    anisotropy: 0.32, anisotropyRotation: Math.PI/4, specularIntensity: 0.56, envMapIntensity: 0.76,
  })
  // Reuse measured weave contrast for a small roughness variation under the resin.
  carbon.customProgramCacheKey = () => 'huayra-resin-v2'
  carbon.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <roughnessmap_fragment>', `
      #include <roughnessmap_fragment>
      // ~37 mm per UV island repeat, 16 bundles. Suppress subpixel highlights.
      float weave = smoothstep(0.0007, 0.011, sampledDiffuseColor.g);
      float footprint = max(fwidth(vMapUv).x, fwidth(vMapUv).y)*16.0;
      float resolve = 1.0-smoothstep(0.35, 1.0, footprint);
      diffuseColor.rgb *= 1.0 + (weave - 0.45)*0.84*resolve;
      roughnessFactor += (0.045 - 0.105*weave)*resolve;
    `).replace('#include <normal_fragment_maps>', `
      #include <normal_fragment_maps>
      normal = normalize(mix(nonPerturbedNormal, normal, resolve));
    `)
  }
  return carbon
}

function glazing(color, opacity, roughness) {
  // The FBX has separate outer and inner panes. Keep front-face winding and
  // suppress depth writes so a rear pane never hides cockpit details.
  const glass = physical({
    color, opacity, transparent: true, depthWrite: false, roughness,
    ior: 1.51, metalness: 0, specularIntensity: 0.69,
  })
  glass.customProgramCacheKey = () => 'huayra-glazing-v2'
  glass.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
      float grazing = pow(1.0 - clamp(dot(nonPerturbedNormal, normalize(vViewPosition)), 0.0, 1.0), 4.0);
      diffuseColor.a = mix(opacity, 0.79, grazing);
      #include <opaque_fragment>
    `)
  }
  return glass
}

function machinedRim(wheel) {
  const rim = physical({
    ...wheel, normalScale: scale(0.66), color: gray(3.56), metalness: 0.92, roughness: 0.3,
    anisotropy: 0.23, clearcoat: 0.34, clearcoatRoughness: 0.17,
  })
  // The original atlas samples a single swatch across barrel and spokes. Use
  // the measured offsets of the machined faces to retain a satin inner barrel.
  rim.customProgramCacheKey = () => 'huayra-rim-v1'
  rim.onBeforeCompile = shader => {
    shader.vertexShader = 'varying vec2 rimFinish;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', `
        #include <begin_vertex>
        float faceOffset = position.z > 0.0 ? 0.931 : 0.894;
        vec2 hub = position.z > 0.0 ? vec2(0.333, 1.262) : vec2(0.356, -1.530);
        rimFinish = vec2(abs(position.x) - faceOffset, length(position.yz - hub));
      `)
    shader.fragmentShader = 'varying vec2 rimFinish;\n' + shader.fragmentShader.replace(
      '#include <roughnessmap_fragment>', `
        #include <roughnessmap_fragment>
        float face = smoothstep(-0.028, 0.019, rimFinish.x);
        diffuseColor.rgb *= mix(0.24, 1.0, face);
        float brush = rimFinish.y * 13600.0;
        float aa = 1.0 - smoothstep(1.0, 4.0, fwidth(brush));
        roughnessFactor += mix(0.26, -0.025, face) + 0.022 * sin(brush) * aa;
      `)
  }
  return rim
}

function lightAssembly(t) {
  const bulb = standard({
    map: t.light, metalness: 0.72, roughness: 0.20, emissive: 0xffffff,
    emissiveMap: t.lightEmission, emissiveIntensity: 2.62,
  })
  // The upper-right UV1 island contains the projector. The blue channel in
  // the source is clipped here, while green still carries the optical falloff.
  bulb.customProgramCacheKey = () => 'huayra-projector-v2'
  bulb.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', `
      #include <emissivemap_fragment>
      if (vEmissiveMapUv.x > 0.56 && vEmissiveMapUv.y < 0.44) {
        float centre = smoothstep(0.56, 0.94, emissiveColor.g);
        totalEmissiveRadiance *= mix(0.042, 0.96, centre);
      }
    `)
  }
  return bulb
}

function catalogue(t, paint) {
  const wheel = { map: t.wheel, normalMap: t.wheelNormal }
  const leather = {
    map: t.interior, normalMap: t.interiorNormal, normalScale: scale(0.5),
    metalness: 0, roughness: 0.53, sheen: 0.22, sheenColor: 0x827874, sheenRoughness: 0.77,
  }
  const rearLens = glazing(0x860409, 0.48, 0.105)
  rearLens.emissive.set(0xd90608)
  rearLens.emissiveIntensity = 0.26
  return [
    [/2014Paint_Material1$/, 'paint', paint],
    [/^C2$/, 'trim', physical({ color: 0xc4c7ca, metalness: 0.92, roughness: 0.24, clearcoat: 0.28, anisotropy: 0.42 })],
    [/2014Carbon1_/, 'carbon', resin(t)],
    [/2014Window_/, 'glass', glazing(0x0c171d, 0.276, 0.069)],
    [/^Light_glass$/, 'lights', glazing(0x1c2c39, 0.18, 0.047)],
    [/^red_glass$/, 'lights', rearLens],
    [/2014LightA_/, 'lights', lightAssembly(t)],
    [/2014InteriorA_/, 'interior', standard({
      map: t.interior, normalMap: t.interiorNormal, normalScale: scale(0.68), alphaTest: 0.28,
      metalness: 0.53, roughness: 0.32, emissive: 0xffffff,
      emissiveMap: t.interiorEmission, emissiveIntensity: 0.65,
    })],
    [/^int_Color$/, 'interior', upholstery(physical({ ...leather, color: 0x695044 }))],
    [/^int_Color_2$/, 'interior', upholstery(physical({ ...leather, color: 0x95867b }))],
    [/2014EngineA_/, 'engine', standard({
      map: t.engine, normalMap: t.engineNormal, normalScale: scale(0.68),
      metalness: 0.75, roughness: 0.34, alphaTest: 0.32,
    })],
    [/_Exhaust$/, 'exhaust', physical({ map:t.trim, color:new Color(1.32,1.23,1.14), metalness:.94, roughness:.31, anisotropy:.36 })],
    [/_Mirror$/, 'mirrors', standard({ color: 0xd9dee1, metalness: 1, roughness: 0.042 })],
    [/2014Coloured_/, 'trim', standard({ map: t.trim, metalness: 0.56, roughness: 0.27 })],
    [/2014Base_/, 'base', standard({ color: 0x111316, metalness: 0.08, roughness: 0.72 })],
    [/2014Grille1A_/, 'grille', standard({
      map: t.grille, normalMap: t.grilleNormal, normalScale: scale(0.84), side: DoubleSide,
      metalness: 0.51, roughness: 0.46, alphaTest: 0.32, alphaToCoverage: true,
    })],
    [/2014BadgeA_/, 'badges', standard({
      map: t.badge, normalMap: t.badgeNormal, normalScale: scale(0.52), alphaTest: 0.38,
      metalness: 0.76, roughness: 0.205, polygonOffset: true, polygonOffsetFactor: -1,
    })],
    [/2014ManufacturerPlateA_/, 'badges', standard({
      map: t.plate, color: 0xdadada, metalness: 0.2, roughness: 0.39,
    })],
    [/_Tyre$/, 'tires', rollingSurface(wheel,true)],
    [/_Disc$/, 'discs', rollingSurface(wheel,false)],
    [/3DWheel1D_Material1$/, 'rims', machinedRim(wheel)],
    [/2014CalliperBadgeA_/, 'calipers', standard({
      map: t.caliperBadge, alphaTest: 0.4, metalness: 0.23, roughness: 0.38,
    })],
    [/2014CalliperGloss_/, 'calipers', standard({
      map: t.caliper, normalMap: t.caliperNormal, normalScale: scale(0.7),
      aoMap: t.caliperAO, metalness: 0.62, roughness: 0.35,
    })],
    [/^Caliper_Color$/, 'calipers', physical({
      color: 0xc92619, normalMap: t.caliperNormal, normalScale: scale(0.65), aoMap: t.caliperAO,
      metalness: 0.33, roughness: 0.34, clearcoat: 0.74, clearcoatRoughness: 0.18,
    })],
  ]
}

export async function createMaterials(root, { look = 'A' } = {}) {
  const textures = await loadTextures()
  const finish = createFinish(textures)
  const entries = catalogue(textures, finish.paint)
  const materials = {}
  const source = new Set()
  const targets = []
  function dispose() {
    finish.dispose()
    for (const texture of Object.values(textures)) texture.dispose()
    for (const [, , material] of entries) material.dispose()
  }
  try {
    finish.setLook(look)
    root.traverse(mesh => {
      if (!mesh.isMesh) return
      const original = mesh.material
      const entry = entries.find(([pattern]) => pattern.test(original.name))
      if (!entry) throw new Error('Unmapped Huayra material ' + original.name)
      const [, group, material] = entry
      material.name = original.name
      material.userData.group = group
      if (group==='interior') material.defines.CABIN_BOUNCE=1
      if (mesh.geometry.hasAttribute('color')) useBakedOcclusion(material)
      materials[group] ??= []
      if (!materials[group].includes(material)) materials[group].push(material)
      targets.push([mesh, material])
      source.add(original)
    })
    if (materials.paint?.length !== 1) throw new Error('Invalid Huayra paint group')
    for (const [mesh, material] of targets) {
      mesh.material = material
      if (material.transparent) mesh.renderOrder = material.userData.group === 'glass' ? 3 : 2
    }
    for (const original of source) original.dispose()
  } catch (error) {
    dispose()
    throw error
  }
  const sources=materials.lights.filter(m=>m.emissiveIntensity>0 && (m.emissiveMap||m.emissive.getHex()))
    .map(m=>[m,m.emissiveIntensity])
  let lightsEnabled=true
  function setLightsEnabled(value) {
    lightsEnabled=Boolean(value)
    for(const [material,power] of sources)material.emissiveIntensity=lightsEnabled?power:0
  }
  const { setCarColor, setWrap, setLook, update } = finish
  return { materials, setLightsEnabled, getLightsEnabled:()=>lightsEnabled, setQuality:finish.setQuality, setCarColor, setWrap, setLook, update, dispose }
}
