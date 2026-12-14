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
| H | horn |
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

## Prior art

Truck-driving and relaxed driving games exist in several forms. Related examples include [Bharat Truck Simulator](https://bharattrucksimulator.com/), [Puneri](https://nh48.vercel.app/), [Slow Roads](https://slowroads.io/), and [Euro Truck Simulator 2](https://eurotrucksimulator2.com/).

## License

The code is MIT licensed. See [LICENSE](LICENSE). Third-party package and media notes are in [THIRD_PARTY.md](THIRD_PARTY.md).
