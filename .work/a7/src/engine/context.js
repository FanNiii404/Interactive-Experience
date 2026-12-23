import { Scene, WebGLRenderer, PerspectiveCamera, SRGBColorSpace, ACESFilmicToneMapping } from 'three'

export function createContext(canvas) {
  const gl = canvas.getContext('webgl2', {alpha:false, antialias:false, powerPreference:'high-performance'})
  if (!gl) throw new Error('本体验需要启用 WebGL 2.0 与硬件加速。')
  const renderer = new WebGLRenderer({canvas, context:gl})
  renderer.outputColorSpace = SRGBColorSpace
  renderer.toneMapping = ACESFilmicToneMapping
  renderer.toneMappingExposure = 1
  renderer.info.autoReset = false
  const scene = new Scene()
  const camera = new PerspectiveCamera(23.5, 1, 0.04, 120)
  return {scene, renderer, camera}
}
