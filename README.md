# Highway 90s

A browser truck-driving game set on an Indian highway in a decorated Indian truck cab. It uses procedural three.js visuals, a renderer-independent vehicle simulation, Web Audio synthesis, and a YouTube IFrame-powered 90s Hindi radio.

## Run locally

Requires Node.js 24.x.

```bash
npm ci
npm run dev
```

Open the local URL printed by Vite. Choose **Start Game** for music or **Start without music**.

## Controls

| Input | Action |
| --- | --- |
| Arrow Up / Arrow Down | throttle / brake |
| Arrow Left / Arrow Right or A / D | steer |
| S or Space | brake |
| H | tap or hold horn |
| 1 to 6 | Air Trumpet, Bus, 6-Pipe Musical, City, Bulb, Deep |
| J | next horn |
| F | high beam |
| L | headlights |
| R / W | rain / wipers |
| N | day, golden hour, or night ambience |
| C | driver or chase camera |
| G | lane assist |
| T, X, Z | manual gearbox and shifting |
| [ / ] | previous / next song |
| M, Shift+M | mute radio / mute everything |
| - / = | radio volume |
| Q / E | left / right indicators, both for hazard |
| V | cruise control |
| Y | mirror quality |
| P or Esc | pause |
| ? | key hints |

## Verification

```bash
npm run typecheck
npm run lint
npm test
npm run check-tracks
npm run build
npm run e2e
npm run e2e:radio
```

Add `?clean=1` to the URL for a recording view without the HUD controls.

`npm run e2e` uses a stubbed YouTube player for deterministic browser tests. `npm run e2e:radio` performs a live YouTube playback check and therefore depends on network access, embed availability, and YouTube autoplay behavior.

## Architecture

- `src/sim` contains the fixed-step truck, drivetrain, traffic, road, rain, and wiper simulation without renderer or React dependencies.
- `src/engine` contains the three.js scene, cab, camera, lighting, traffic meshes, mirrors, audio integration, and quality scaling.
- `src/components` contains the start menu, HUD, pause UI, and compact music popup.
- `src/radio` contains the playlist, YouTube controller, and playback state machine.
- `tests/unit` covers the simulation and playlist invariants; `tests/e2e` covers browser-level driving, controls, pause behavior, and hidden-radio presentation.

The game is static and client-only. It has no backend, account system, analytics, storage, or build-time asset pipeline beyond bundled fonts and generated code.

## YouTube playback

The radio starts only after a user chooses **Start Game**. The player is intentionally positioned off-screen while a compact in-game popup exposes the current song and playback controls. YouTube playback remains subject to YouTube's embed, autoplay, cookie, and regional-availability policies. A YouTube mix link is provided as a fallback.


## Credits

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

## Prior art

Truck-driving and relaxed driving games exist in several forms. Related examples include [Bharat Truck Simulator](https://bharattrucksimulator.com/), [Puneri](https://nh48.vercel.app/), [Slow Roads](https://slowroads.io/), and [Euro Truck Simulator 2](https://eurotrucksimulator2.com/).

## License

The code is MIT licensed. See [LICENSE](LICENSE). Third-party package and media notes are in [THIRD_PARTY.md](THIRD_PARTY.md).

## Rendering and performance

On compatible hardware, the game renders the world, vehicles, cab and mirrors with WebGPU. Low quality, unavailable adapters and `?webgpu=0` use WebGL2. If the device is lost the game reopens on WebGL2 and the current drive restarts. Automatic quality adjusts pixel density as frame times change. Forcing high quality disables that adjustment.

Run `npm run build && node scripts/benchmark-drive.mjs` with Playwright Chromium installed. The benchmark samples browser animation frames for ten seconds per view after warm-up. It prints the actual renderer, canvas dimensions, average fps, 95th percentile frame interval and number of intervals above 24 ms. These measure browser frame pacing on the current machine and exclude startup. They do not measure GPU execution time or guarantee 60 fps on other devices.
