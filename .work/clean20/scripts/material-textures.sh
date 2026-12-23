#!/bin/sh
# Run from the project root. Extract only the source atlases used by the renderer.
set -eu
zipfile="${1:-reference/2014-pagani-huayra(2).zip}"
mkdir -p public/textures/vehicle
scratch="$(mktemp -d)"
trap 'rm -rf "$scratch"' EXIT
unzip -p "$zipfile" source/FINAL_MODEL_14.zip > "$scratch/source.zip"
unzip -oq "$scratch/source.zip" \
  BadgeA_DiffuseAOSO.png CalliperBadgeA_Diffuse.png EngineA_DiffuseAOSO.png \
  Global_Texture_Calliper_Normal.png Global_Texture_Calliper_diff.png \
  Global_Texture_Calliper_ao.png Global_Texture_Coloured_Diffuse_P.png \
  Grille1A_DiffuseAOSO.png InteriorA_DiffuseAOSO.png Wheel1D_DiffuseAOSO.png \
  Pagani_Huayra_2014_BadgeA_Normal.png Pagani_Huayra_2014_EngineA_Normal.png \
  Pagani_Huayra_2014_Grille1A_Normal.png Pagani_Huayra_2014_InteriorA_Normal.png \
  Pagani_Huayra_2014_InteriorA_Emissive.png Pagani_Huayra_2014_LightA_Diffuse.png \
  Pagani_Huayra_2014_LightA_Emissive.png Pagani_Huayra_2014_ManufacturerPlateA_Diffuse.png \
  Pagani_Huayra_2014_Wheel1A_Normal.png common_carbon05_black_diff.png common_carbon05_norm.png \
  -d public/textures/vehicle
