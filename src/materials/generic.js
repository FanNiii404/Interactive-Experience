import { Color, SRGBColorSpace, TextureLoader } from 'three'

// A slot may occur in more than one semantic set. A specific material role
// wins over broad assemblies such as body, doors and wheel corners.
const groups = {
  paint: ['paint'],
  lights: ['lights','headlight','taillight'],
  glass: ['glass','windshield'],
  carbon: ['carbonFiber','carbon'],
  tires: ['tire','tires'],
  discs: ['brakeDisc','discs'],
  calipers: ['brakeCaliper','calipers'],
  rims: ['rim','rims','wheelFL','wheelFR','wheelRL','wheelRR'],
  mirrors: ['mirror','mirrors'],
  badges: ['badge','badges'],
  grille: ['grille'],
  trim: ['trim'],
  exhaust: ['exhaust'],
  engine: ['engine'],
  interior: ['interior','seatDriver','seatPassenger','steeringWheel','dashboard'],
  base: ['base','body','doorLeft','doorRight','hood','trunk'],
}

function targetColor(value, paints) {
  if (typeof value === 'string' && Object.hasOwn(paints, value)) return new Color(paints[value])
  if (value?.isColor || (Number.isInteger(value) && value >= 0 && value <= 0xffffff)) return new Color(value)
  if (typeof value === 'string' && (/^#(?:[a-f\d]{3}|[a-f\d]{6})$/i.test(value) ||
    Object.hasOwn(Color.NAMES, value.toLowerCase()) || /^(rgb|hsl)a?\(.+\)$/i.test(value))) return new Color(value)
  throw new TypeError('Expected a configured paint or Three.js colour')
}

// Keep the imported albedo, alpha, surface maps and vertex colours. The film
// uses UV0 like the Huayra, independently of the original base map channel.
function applyFilm(material, film, weight) {
  const key = material.customProgramCacheKey()
  const compile = material.onBeforeCompile.bind(material)
  material.customProgramCacheKey = () => key + ':vehicle-film-v1'
  material.onBeforeCompile = (shader, renderer) => {
    compile(shader, renderer)
    shader.uniforms.vehicleFilm = film
    shader.uniforms.vehicleWeight = weight
    shader.vertexShader = 'varying vec2 vehicleUV;\n' + shader.vertexShader.replace(
      '#include <uv_vertex>', '#include <uv_vertex>\nvehicleUV = uv;')
    shader.fragmentShader = `
      varying vec2 vehicleUV;
      uniform sampler2D vehicleFilm;
      uniform float vehicleWeight;
    ` + shader.fragmentShader.replace('#include <color_fragment>', `
      #include <color_fragment>
      if (vehicleWeight > 0.0) {
        vec4 film = texture2D(vehicleFilm, vehicleUV);
        diffuseColor.rgb = mix(diffuseColor.rgb, film.rgb, film.a * vehicleWeight);
      }
    `)
  }
}

export async function createGenericFinish(car) {
  const { config, parts } = car
  const materials = Object.create(null)
  const originals = new Map(), copies = new Map(), owned = new Map()
  const film = { value: null }, weight = { value: 0 }
  let animation, disposed = false
  function dispose() {
    if (disposed) return
    disposed = true
    animation = null
    film.value = null
    for (const [mesh, source] of originals) mesh.material = source
    for (const byGroup of copies.values()) for (const material of byGroup.values()) material.dispose()
    for (const texture of owned.values()) texture.dispose()
    copies.clear()
    originals.clear()
    owned.clear()
  }

  // Clone once per (source, group). Never change an unmapped shared slot or
  // mutate an original material array that could also be used by another mesh.
  function assign(ref, group) {
    const { mesh, materialIndex } = ref
    if (!originals.has(mesh)) {
      originals.set(mesh, mesh.material)
      if (Array.isArray(mesh.material)) mesh.material = mesh.material.slice()
    }
    const original = originals.get(mesh)
    const source = Array.isArray(original) ? original[materialIndex] : original
    if (!copies.has(source)) copies.set(source, new Map())
    const byGroup = copies.get(source)
    if (!byGroup.has(group)) {
      const material = source.clone()
      byGroup.set(group, material)
      material.userData.group = group
      materials[group] ??= []
      materials[group].push(material)
    }
    if (Array.isArray(original)) mesh.material[materialIndex] = byGroup.get(group)
    else mesh.material = byGroup.get(group)
  }

  try {
    const assigned = new Set()
    for (const [group, roles] of Object.entries(groups)) {
      for (const role of roles) for (const ref of parts[role] ?? []) {
        if (assigned.has(ref)) continue
        assign(ref, group)
        assigned.add(ref)
      }
    }
    const paints = materials.paint ?? []
    const sources = (materials.lights ?? [])
      .filter(m => m.emissiveIntensity > 0 && m.emissive && m.emissive.r + m.emissive.g + m.emissive.b > 0)
      .map(m => [m, m.emissiveIntensity])
    const paint = car.features.paint && paints.length > 0 && paints.every(m => m.color?.isColor)
    const wrap = car.features.wrap && paint && paints.every(m => m.isMeshStandardMaterial || m.isMeshBasicMaterial)
    const lights = car.features.lights && sources.length > 0
    let lit = lights
    if (wrap) {
      for (const material of paints) applyFilm(material, film, weight)
      const loader = new TextureLoader().setPath(import.meta.env?.BASE_URL ?? '/')
      const paths = new Set(Object.values(config.wraps))
      // Wait for every in-flight texture before cleanup on partial failure.
      const results = await Promise.allSettled([...paths].map(async path => {
        const texture = await loader.loadAsync(path)
        owned.set(path, texture)
        texture.name = path
        texture.flipY = false
        texture.colorSpace = SRGBColorSpace
      }))
      const failure = results.find(r => r.status === 'rejected')
      if (failure) throw failure.reason
    }
    car.features = Object.freeze({ ...car.features, paint, wrap, lights })

    function update(dt) {
      if (!animation) return
      const a = animation
      a.elapsed += Math.max(0, dt)
      const t = a.duration ? Math.min(1, a.elapsed / a.duration) : 1
      const mix = t*t*(3-2*t)
      paints.forEach((m, i) => m.color.lerpColors(a.from[i], a.to, mix))
      weight.value = a.coating * (1 - mix)
      if (t === 1) {
        animation = null
        film.value = null
      }
    }
    function setCarColor(value, duration = .65) {
      if (!paint) throw new RangeError('Vehicle does not support paint')
      if (!Number.isFinite(duration) || duration < 0) throw new RangeError('Invalid paint duration')
      const to = targetColor(value, config.paints)
      animation = { from: paints.map(m => m.color.clone()), to, duration, elapsed: 0, coating: weight.value }
      update(0)
    }
    function setWrap(value) {
      if (!wrap) throw new RangeError('Vehicle does not support wraps')
      const texture = typeof value === 'string' ? owned.get(config.wraps[value]) : value
      if (texture !== null && !texture?.isTexture) throw new TypeError('Expected a configured wrap, Texture or null')
      if (animation) update(animation.duration)
      film.value = texture
      weight.value = texture ? 1 : 0
    }
    function setLightsEnabled(value) {
      if (!lights) throw new RangeError('Vehicle has no switchable emissive lamps')
      lit = Boolean(value)
      for (const [material, power] of sources) material.emissiveIntensity = lit ? power : 0
    }
    // Global studio and resolution changes still run in the shared host.
    // No model-specific paint coefficients are inferred for imported PBR.
    function setLook(value) {
      if (!['A','B','C','reference','studio','balanced'].includes(value)) throw new RangeError('Unknown studio look')
    }
    function setQuality(value) {
      if (!['normal','high'].includes(value)) throw new RangeError('Expected normal or high')
    }
    return { materials, setLook, setQuality, setCarColor, setWrap, setLightsEnabled,
      getLightsEnabled: () => lit, update, dispose }
  } catch (error) {
    dispose()
    throw error
  }
}
