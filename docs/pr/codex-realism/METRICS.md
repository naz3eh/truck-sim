# Live preview measurements

[PR #3](https://github.com/naz3eh/truck-sim/pull/3) records the final head, its Vercel check and the final rerun. This snapshot uses the [live preview of d2a5948](https://vercel.com/nazeeh21s-projects/truck-sim/44kVGo11Q8UYcrqhpNAn94UoVqab), the last runtime change. Its served index-D7BBW5LJ.js measured 346,127 bytes with gzip -nc (limit 350,000).

Chromium at 1280×720 with Metal requested. Start without music, settle for three seconds, then accelerate for ten seconds. Each quality tier uses a fresh context. Rain is the default and dry uses `?rain=0`. Calls and triangles give mean / peak across passes and mirrors, including instances. Opening bytes use Resource Timing for requests started before the first screen draw.

| Weather | Tier | Frames | Calls | Triangles | GLBs | Opening requests / bytes |
|---|---|---:|---:|---:|---:|---:|
| Rain | high | 601 | 248.62 / 311 | 335,890 / 364,024 | 15 | 7 / 566,385 |
| Rain | medium | 600 | 136.88 / 213 | 178,111 / 219,726 | 15 | 7 / 566,385 |
| Rain | low | 600 | 103.63 / 106 | 59,417 / 59,689 | 0 | 7 / 554,760 |
| Dry | high | 600 | 254.29 / 325 | 337,251 / 366,041 | 15 | 7 / 566,385 |
| Dry | medium | 601 | 140.92 / 192 | 179,008 / 215,369 | 15 | 7 / 566,385 |
| Dry | low | 600 | 99.70 / 104 | 59,094 / 59,627 | 0 | 7 / 566,385 |

Limits for the opening drive are 400 calls and 500,000 triangles on high, 70% of high on medium, 120 calls and zero GLBs on low, and 8 opening requests totaling at most 1,300,000 bytes. Public files total 5,839,838 bytes on disk (limit 9,800,000), including the 86,066-byte share image (limit 120,000).

## Driver brightness

Each link compares production on the left with the preview on the right. Numbers are mean RGB channel values out of 255 across the full screenshot five seconds after starting without music. Production defaults to dry, so the matched rain column uses R and W on production. The preview uses default rain in both rightmost columns.

| Time | Dry | Matched rain | Untouched weather defaults |
|---|---|---|---|
| Night | [22.71 to 25.29](lighting/night-dry.jpg) | [21.76 to 24.86](lighting/night-rain.jpg) | [22.67 to 24.86](lighting/night-default.jpg) |
| Golden | [90.13 to 92.68](lighting/golden-dry.jpg) | [89.54 to 89.47](lighting/golden-rain.jpg) | [90.15 to 89.47](lighting/golden-default.jpg) |
| Day | [119.56 to 119.86](lighting/day-dry.jpg) | [118.10 to 116.32](lighting/day-rain.jpg) | [118.79 to 116.32](lighting/day-default.jpg) |

[Check the tailgate lettering at all three times](lighting/tailgate.jpg).

## Earlier offline audio checks

Chromium OfflineAudioContext at 48 kHz, two seconds per voice. Engine inputs approximate idle, fourth gear at 40 km/h and sixth at 80 km/h. The spectral peak uses a 1 Hz sweep over 15 to 499 Hz in the second second. These are isolated engine renders with fixed inputs.

| Speed | RPM | Load | RMS | Peak frequency |
|---|---:|---:|---:|---:|
| Idle | 700 | 0 | .0430 | 18 Hz |
| 40 | 1284 | .5 | .0629 | 32 Hz |
| 80 | 1861 | 1 | .0865 | 47 Hz |

All eight taps produced sound and returned to zero. The initial Megasonic peak reached .1624. After lowering the shared ceiling, absolute peaks were Windtone .1363, Megasonic .1400, Air .1014, Musical .1299, Bus .1298, City .1253, Bulb .1131 and Deep .1365.
