# Highway rendering checks

Local production build of 13ebfcb, Chromium via Playwright with Metal requested, 1280×720. Each tier settled for three seconds after starting without music, then held throttle for ten seconds. Counts include instanced triangles and WebGL draws on the game canvas across passes and mirrors. All three samples covered 600 frames. Resource Timing covers requests initiated before the first default framebuffer draw. These figures apply to the opening drive. Photo mode and other route segments can cost more.

| Metric | Measured | Limit |
|---|---:|---:|
| High calls | 252.11 mean, 322 peak | 400 |
| High triangles | 320,693 mean, 349,311 peak | 500,000 |
| Medium calls | 140.97 mean (55.9%), 192 peak (59.6%) | 70% |
| Medium triangles | 152,177 mean (47.5%), 185,275 peak (53.0%) | 70% |
| Low calls | 98.64 mean, 103 peak | 120 |
| Low triangles / GLB requests | 33,242 mean, 33,779 peak / 0 | 0 GLBs |
| Main JS gzip | 344,767 bytes via gzip -nc, Vite 347.96 kB | 350 kB |
| Public file bytes | 5,839,838 | 9,800,000 |
| Opening HTTP requests / transfer | 7 including document / 556,275 bytes | 8 / 1,300,000 |
| Share JPEG | 86,066 bytes | 120,000 |

Golden dhaba was the heaviest settled scene sampled, at 305 high calls and 363,063 triangles, 118 low calls. No assets were downloaded.

## Audio

Chromium OfflineAudioContext at 48 kHz, two seconds per voice. Engine inputs approximate idle, fourth gear at 40 km/h and sixth at 80 km/h. The spectral peak uses a 1 Hz sweep over 15 to 499 Hz in the second second. These are isolated engine renders with fixed inputs.

| Speed | RPM | Load | RMS | Peak frequency |
|---|---:|---:|---:|---:|
| Idle | 700 | 0 | .0430 | 18 Hz |
| 40 | 1284 | .5 | .0629 | 32 Hz |
| 80 | 1861 | 1 | .0865 | 47 Hz |

All eight taps produced sound and returned to zero. The initial Megasonic peak reached .1624. After lowering the shared ceiling, absolute peaks were Windtone .1363, Megasonic .1400, Air .1014, Musical .1299, Bus .1298, City .1253, Bulb .1131 and Deep .1365.
