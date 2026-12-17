# Third-party notices

Highway 90s is built from these direct runtime dependencies:

| Package | License | Use |
| --- | --- | --- |
| React and React DOM | MIT | application UI |
| three | MIT | WebGL rendering |
| Tailwind CSS and @tailwindcss/vite | MIT | utility styling and build integration |
| radix-ui | MIT | accessible UI primitives |
| lucide-react | ISC | interface icons |
| class-variance-authority | Apache-2.0 | component variants |
| cn | MIT | class-name composition |
| tw-animate-css | MIT | CSS animation utilities |
| @fontsource-variable/geist | OFL-1.1 | bundled Latin typeface |
| @fontsource-variable/noto-sans-devanagari | OFL-1.1 | bundled Devanagari typeface |

Music is streamed through the YouTube IFrame Player API after user activation. YouTube playback is governed by YouTube's terms, embed availability, regional restrictions, cookies, and autoplay policies. Song titles, films, artists, and videos remain the property of their respective rights holders.

Development dependencies include Vite, TypeScript, Vitest, Playwright, and ESLint. Their exact versions and license texts are recorded in `package-lock.json` and the installed package directories.

## Game assets

| Asset | Author | Source | License |
| --- | --- | --- | --- |
| Kloofendal 48d Partly Cloudy Pure Sky HDRI | Greg Zaal, Jarod Guest | https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky | CC0 1.0 |
| asphalt_02 PBR texture set | Rob Tuytel | https://polyhaven.com/a/asphalt_02 | CC0 1.0 |
| grass_ground texture | Charlotte Baglioni | https://polyhaven.com/a/grass_ground | CC0 1.0 |
| brown_mud_dry texture set | Rob Tuytel | https://polyhaven.com/a/brown_mud_dry | CC0 1.0 |
| dry_ground_01 texture | Rob Tuytel | https://polyhaven.com/a/dry_ground_01 | CC0 1.0 |
| Red Laterite Soil Stones | Amal Kumar | https://polyhaven.com/a/red_laterite_soil_stones | CC0 1.0 |
| Modular Electricity Poles | James Ray Cock | https://polyhaven.com/a/modular_electricity_poles | CC0 1.0 |
| Concrete Road Barrier 02 | Amal Kumar | https://polyhaven.com/a/concrete_road_barrier_02 | CC0 1.0 |
| Street Lamp 02 | Josh Dean | https://polyhaven.com/a/street_lamp_02 | CC0 1.0 |
| Old Tyre | MP | https://polyhaven.com/a/old_tyre | CC0 1.0 |
| Shrub Sorrel 01 | Rico Cilliers | https://polyhaven.com/a/shrub_sorrel_01 | CC0 1.0 |
| Grass Medium 02 | Rico Cilliers | https://polyhaven.com/a/grass_medium_02 | CC0 1.0 |
| Rock 09 | Jenelle van Heerden | https://polyhaven.com/a/rock_09 | CC0 1.0 |
| Barrel 03 | Serhii Khromov | https://polyhaven.com/a/barrel_03 | CC0 1.0 |
| Barlow Condensed | Jeremy Tribby | https://github.com/jpt/barlow | SIL OFL 1.1 |

The Barlow Condensed license text is distributed as `public/fonts/OFL-barlow-condensed.txt`. Poly Haven assets are public domain CC0 assets. Model source downloads are not committed; the quantized same-origin `.glb` files in `public/models` are built by `scripts/fetch_models.py` and `scripts/build_models.sh`.

### Scanned tree textures

[Island Tree 01](https://polyhaven.com/a/island_tree_01) and [Island Tree 02](https://polyhaven.com/a/island_tree_02) by Rico Cilliers and Rob Tuytel, [CC0](https://polyhaven.com/license). The local WebP atlases are orthographic renders of the prepared models, generated with `node scripts/bake-canopies.mjs` from the source folders under `model-src`.

The cargo cover uses a 512 px WebP normal map derived from [Fabric Pattern 07](https://polyhaven.com/a/fabric_pattern_07) by Poly Haven, [CC0](https://polyhaven.com/license).

Roadside walls use 512 px WebP albedo and normal maps derived from [Painted Plaster Wall](https://polyhaven.com/a/painted_plaster_wall) by Poly Haven, [CC0](https://polyhaven.com/license).
