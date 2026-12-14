#!/usr/bin/env bash
set -euo pipefail
mkdir -p public/models
OPT="--compress quantize --texture-compress webp --texture-size 512 --simplify true"
for id in island_tree_01 island_tree_02; do
  npx --yes @gltf-transform/cli@latest optimize "model-src/$id/$id.gltf" "public/models/$id.glb" $OPT --simplify-error 0.02 --simplify-ratio 0.015
done
npx --yes @gltf-transform/cli@latest optimize model-src/modular_electricity_poles/modular_electricity_poles.gltf public/models/modular_electricity_poles.glb $OPT --simplify-error 0.01 --simplify-ratio 0.05 --flatten false --join false
for id in concrete_road_barrier_02 street_lamp_02 old_tyre shrub_sorrel_01 grass_medium_02 rock_09 barrel_03; do
  npx --yes @gltf-transform/cli@latest optimize "model-src/$id/$id.gltf" "public/models/$id.glb" $OPT --simplify-error 0.005
done
ls -l public/models
