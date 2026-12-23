import {
  ShaderChunk, Color, DataTexture, LinearFilter, LinearMipmapLinearFilter, MeshPhysicalMaterial,
  RepeatWrapping, Vector2,
} from 'three'
import { gsap } from 'gsap'

export const PALETTE = Object.freeze({
  cyan: '#08bdd1',
  olive: '#71775e',
  silver: '#d9dada',
  mauve: '#625869',
  pink: '#edcadc',
  orange: '#ff782c',
  yellow: '#ffc30a',
})

// Match the metallic undercoat to each studio setup. No material swaps on changes.
// Tangent flake strength, base roughness delta, clear layer texture.
const pigments = {
  cyan:[.046,-.014,.008], olive:[.032,.012,.010], silver:[.069,-.026,.007],
  mauve:[.056,-.012,.009], pink:[.031,.016,.009], orange:[.039,-.008,.008],
  yellow:[.021,.009,.007],
}
const finishes = {
  reference: { metalness:.53,roughness:.274,clearcoat:.94,clearcoatRoughness:.118 },
  studio: { metalness:.65,roughness:.24,clearcoat:1,clearcoatRoughness:.082 },
  balanced: { metalness:.59,roughness:.267,clearcoat:1,clearcoatRoughness:.098 },
  A: { metalness: 0.56, roughness: 0.285, clearcoat: 1, clearcoatRoughness: 0.105 },
  B: { metalness: 0.67, roughness: 0.23, clearcoat: 1, clearcoatRoughness: 0.072 },
  C: { metalness: 0.51, roughness: 0.33, clearcoat: 0.94, clearcoatRoughness: 0.145 },
}

// A deterministic mipmapped tangent normal field. The clearcoat above it stays smooth.
// Paint UV density measured from the source is 6.035 metres per tile.
function createFlakes() {
  const size = 128
  const data = new Uint8Array(size * size * 4)
  let seed = 1982
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed >>> 24
  }
  for (let i = 0; i < data.length; i += 4) {
    data[i] = random()
    data[i + 1] = random()
    data[i + 2] = data[i + 3] = 255
  }
  const tex = new DataTexture(data, size, size)
  tex.name = 'Paint / metal flakes'
  tex.wrapS = tex.wrapT = RepeatWrapping
  tex.repeat.setScalar(92)
  tex.magFilter = LinearFilter
  tex.minFilter = LinearMipmapLinearFilter
  tex.generateMipmaps = true
  tex.needsUpdate = true
  return tex
}

function colorValue(value) {
  if (typeof value === 'string' && Object.hasOwn(PALETTE, value)) return new Color(PALETTE[value])
  if (value?.isColor || (Number.isInteger(value) && value >= 0 && value <= 0xffffff)) return new Color(value)
  if (typeof value === 'string' && (/^#(?:[a-f\d]{3}|[a-f\d]{6})$/i.test(value) ||
      Object.hasOwn(Color.NAMES, value.toLowerCase()) || /^(rgb|hsl)a?\(.+\)$/i.test(value))) return new Color(value)
  throw new TypeError('Unknown vehicle colour. Supply a palette key or a Three.js colour.')
}

export function createFinish(textures) {
  const flakes = createFlakes()
  const peel = flakes.clone()
  peel.name = 'Paint / orange peel'
  peel.repeat.setScalar(18)
  const pigment = [...pigments.cyan]
  let quality='normal'
  const roughnessBias={value:0}, slopes={value:new Vector2()}
  const paint = new MeshPhysicalMaterial({
    color: PALETTE.cyan, ...finishes.A, ior: 1.5,
    clearcoatNormalMap: peel, clearcoatNormalScale: new Vector2(), normalMap: flakes, normalScale: new Vector2(0.055, 0.055),
  })
  function settle() {
    const [flake,bias,peelSlope]=pigment
    slopes.value.set(flake*(quality==='high'?1:.75),quality==='high'?peelSlope:0)
    roughnessBias.value=bias
  }
  function setQuality(value) {
    if(!['normal','high'].includes(value)) throw new RangeError('Expected normal or high')
    quality=value
    settle()
  }
  settle()
  const wrap = { value: null }
  const mix = { value: 0 }
  paint.customProgramCacheKey = () => 'huayra-paint-v2'
  paint.onBeforeCompile = shader => {
    shader.uniforms.pigmentSlopes = slopes
    shader.uniforms.pigmentBias = roughnessBias
    shader.uniforms.coatingMap = wrap
    shader.uniforms.coatingWeight = mix
    shader.vertexShader = 'varying vec2 paintUV;\n' + shader.vertexShader.replace(
      '#include <uv_vertex>', '#include <uv_vertex>\npaintUV = uv;',
    )
    shader.fragmentShader = `
      varying vec2 paintUV;
      uniform sampler2D coatingMap;
      uniform vec2 pigmentSlopes;
      uniform float coatingWeight, pigmentBias;
    ` + shader.fragmentShader.replace('#include <clearcoat_normal_fragment_maps>',
      ShaderChunk.clearcoat_normal_fragment_maps.replace('clearcoatNormalScale;', 'pigmentSlopes.y;')
    ).replace('#include <normal_fragment_maps>', `
      ${ShaderChunk.normal_fragment_maps.replace('normalScale;', 'pigmentSlopes.x;')}
      roughnessFactor += mix(pigmentBias, 0.022, coatingWeight);
      if (coatingWeight > 0.0) {
        vec4 film = texture2D(coatingMap, paintUV);
        diffuseColor.rgb = mix(diffuseColor.rgb, film.rgb, coatingWeight * film.a);
      }
      float grazing = 1.0 - clamp(dot(normalize(vViewPosition), nonPerturbedNormal), 0.0, 1.0);
      diffuseColor.rgb *= mix(vec3(1.0), vec3(0.75, 0.84, 0.95), grazing * grazing);
    `)
  }

  const ease = gsap.parseEase('power2.inOut')
  let animation
  function update(dt) {
    if (!animation) return
    const a = animation
    a.elapsed += Math.max(0, dt)
    const t = a.duration > 0 ? Math.min(1, a.elapsed / a.duration) : 1
    const weight = ease(t)
    for(let i=0;i<3;i++) pigment[i]=a.source[i]+(a.target[i]-a.source[i])*weight
    settle()
    paint.color.lerpColors(a.from, a.to, weight)
    mix.value = a.coating * (1 - weight)
    if (t === 1) {
      animation = undefined
      wrap.value = null
    }
  }
  function setCarColor(color, duration = 0.65) {
    if (!Number.isFinite(duration) || duration < 0) throw new RangeError('Invalid paint duration')
    animation = {
      source:[...pigment], target:Object.hasOwn(pigments,color)?pigments[color]:pigments.cyan,
      from: paint.color.clone(), to: colorValue(color), elapsed: 0,
      coating: mix.value, duration,
    }
    update(0)
  }
  function setWrap(value) {
    const texture = value === 'wrap1' || value === 'wrap2' ? textures[value] : value
    if (texture !== null && !texture?.isTexture) throw new TypeError('Expected wrap1, wrap2, null or a Texture')
    if (animation) update(animation.duration)
    animation = undefined
    wrap.value = texture
    mix.value = texture ? 1 : 0
  }
  function setLook(look) {
    if (!Object.hasOwn(finishes, look)) throw new RangeError('Unknown paint finish')
    Object.assign(paint, finishes[look])
  }
  function dispose() {
    animation = undefined
    wrap.value = null
    peel.dispose()
    flakes.dispose()
  }
  return { paint, setQuality, setLook, setCarColor, setWrap, update, dispose }
}
