#!/usr/bin/env bash
set -euo pipefail
mkdir -p public/models
OPT="--compress quantize --texture-compress webp --texture-size 512 --simplify true"
compress_webp() {
  local file="$1"
  local tmp="${file}.tmp.glb"
  npx --yes @gltf-transform/cli@4.5.1 webp "$file" "$tmp" --quality 28 --effort 90
  mv "$tmp" "$file"
}

python3 scripts/prepare_model_alpha.py

for id in island_tree_01 island_tree_02; do
  npx --yes @gltf-transform/cli@4.5.1 optimize "model-src/$id/$id.prepared.gltf" "public/models/$id.glb" $OPT --simplify-error 0.02 --simplify-ratio 0.015
done
npx --yes @gltf-transform/cli@4.5.1 optimize model-src/modular_electricity_poles/modular_electricity_poles.gltf public/models/modular_electricity_poles.glb $OPT --simplify-error 0.01 --simplify-ratio 0.05 --flatten false --join false
for id in concrete_road_barrier_02 street_lamp_02 old_tyre rock_09 barrel_03; do
  npx --yes @gltf-transform/cli@4.5.1 optimize "model-src/$id/$id.gltf" "public/models/$id.glb" $OPT --simplify-error 0.005
done
for id in shrub_sorrel_01 grass_medium_02; do
  npx --yes @gltf-transform/cli@4.5.1 optimize "model-src/$id/$id.prepared.gltf" "public/models/$id.glb" $OPT --simplify-error 0.005
done
mkdir -p public/models/lod public/models/mid
for id in island_tree_01 island_tree_02; do
  npx --yes @gltf-transform/cli@4.5.1 simplify "public/models/$id.glb" "public/models/mid/$id.glb" --ratio 0.28 --error 0.018
  compress_webp "public/models/mid/$id.glb"
  python3 scripts/strip_glb_textures.py "public/models/mid/$id.glb" "public/models/mid/$id.glb"
  npx --yes @gltf-transform/cli@4.5.1 simplify "public/models/$id.glb" "public/models/lod/$id.glb" --ratio 0.08 --error 0.03
  compress_webp "public/models/lod/$id.glb"
  python3 scripts/strip_glb_textures.py "public/models/lod/$id.glb" "public/models/lod/$id.glb"
done
for id in concrete_road_barrier_02 street_lamp_02 old_tyre shrub_sorrel_01 grass_medium_02 rock_09 barrel_03; do
  npx --yes @gltf-transform/cli@4.5.1 simplify "public/models/$id.glb" "public/models/lod/$id.glb" --ratio 0.18 --error 0.025
  compress_webp "public/models/lod/$id.glb"
  python3 scripts/strip_glb_textures.py "public/models/lod/$id.glb" "public/models/lod/$id.glb"
done
ls -l public/models public/models/mid public/models/lod
