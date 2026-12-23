import { RepeatWrapping, SRGBColorSpace, TextureLoader } from 'three'

// The glTF export uses the unmodified UV islands from the model. Only emission
// atlases use the second channel. All colour maps are sRGB, data maps are linear.
const files = {
  badge: 'BadgeA_DiffuseAOSO.png',
  badgeNormal: 'Pagani_Huayra_2014_BadgeA_Normal.png',
  caliperBadge: 'CalliperBadgeA_Diffuse.png',
  caliper: 'Global_Texture_Calliper_diff.png',
  caliperNormal: 'Global_Texture_Calliper_Normal.png',
  caliperAO: 'Global_Texture_Calliper_ao.png',
  carbon: 'common_carbon05_black_diff.png',
  carbonNormal: 'common_carbon05_norm.png',
  trim: 'Global_Texture_Coloured_Diffuse_P.png',
  grille: 'Grille1A_DiffuseAOSO.png',
  grilleNormal: 'Pagani_Huayra_2014_Grille1A_Normal.png',
  engine: 'EngineA_DiffuseAOSO.png',
  engineNormal: 'Pagani_Huayra_2014_EngineA_Normal.png',
  interior: 'InteriorA_DiffuseAOSO.png',
  interiorNormal: 'Pagani_Huayra_2014_InteriorA_Normal.png',
  interiorEmission: 'Pagani_Huayra_2014_InteriorA_Emissive.png',
  light: 'Pagani_Huayra_2014_LightA_Diffuse.png',
  lightEmission: 'Pagani_Huayra_2014_LightA_Emissive.png',
  plate: 'Pagani_Huayra_2014_ManufacturerPlateA_Diffuse.png',
  wheel: 'Wheel1D_DiffuseAOSO.png',
  wheelNormal: 'Pagani_Huayra_2014_Wheel1A_Normal.png',
  wrap1: 'wrap1.svg',
  wrap2: 'wrap2.svg',
}

export async function loadTextures() {
  const loader = new TextureLoader().setPath(import.meta.env.BASE_URL + 'textures/vehicle/')
  const entries = await Promise.allSettled(Object.entries(files).map(async ([key, file]) => {
    const texture = await loader.loadAsync(file)
    texture.name = file
    texture.flipY = false
    if (!/Normal$|AO$/.test(key)) texture.colorSpace = SRGBColorSpace
    if (key.endsWith('Emission')) texture.channel = 1
    if (/^(carbon|grille|interior(?!Emission))/.test(key)) {
      texture.wrapS = texture.wrapT = RepeatWrapping
    }
    texture.anisotropy = /^(carbon|grille|wrap)/.test(key) ? 8 : 4
    return [key, texture]
  }))
  const failed = entries.find(item => item.status === 'rejected')
  if (failed) {
    for (const item of entries) if (item.status === 'fulfilled') item.value[1].dispose()
    throw failed.reason
  }
  return Object.fromEntries(entries.map(item => item.value))
}

export { files as HUAYRA_TEXTURES }
