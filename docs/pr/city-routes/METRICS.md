# City route measurements

[Branch preview](https://truck-sim-git-feat-city-routes-nazeeh21s-projects.vercel.app/) for [ae6e7ec](https://vercel.com/nazeeh21s-projects/truck-sim/6z6rSuj4u1WW512qmwkgxZyHVzNq), the gameplay commit. The [final head report](https://github.com/naz3eh/truck-sim/pull/4) identifies the exact documentation commit serving these captures and the separate retest after pushing this file. The served JavaScript matched the build byte for byte.

Chromium with Metal on Apple M4 Max, 1280×720. Each quality tier used a fresh context and the route default weather. Start without music, settle for three seconds and hold throttle for ten seconds. Calls and triangles give mean / peak across all WebGL passes and mirrors including instances. Resource Timing covers requests initiated before the first screen draw. These figures measure the opening drive, not sustained frame rates or photo mode.

| Route | Tier | Frames | Calls | Triangles | GLBs | Opening requests / bytes |
|---|---|---:|---:|---:|---:|---:|
| Mumbai to Pune | high | 600 | 252.21 / 310 | 347,915 / 378,568 | 15 | 7 / 569,054 |
| Mumbai to Pune | medium | 600 | 138.37 / 215 | 191,107 / 234,270 | 15 | 7 / 569,054 |
| Mumbai to Pune | low | 600 | 105.47 / 110 | 73,915 / 74,493 | 0 | 7 / 569,054 |
| Delhi to Jaipur | high | 600 | 246.44 / 307 | 302,741 / 330,686 | 15 | 7 / 569,054 |
| Delhi to Jaipur | medium | 600 | 138.83 / 190 | 167,849 / 198,221 | 15 | 7 / 569,054 |
| Delhi to Jaipur | low | 600 | 99.78 / 106 | 58,945 / 59,691 | 0 | 7 / 569,054 |
| Bengaluru to Mysuru | high | 600 | 249.73 / 315 | 295,525 / 317,767 | 15 | 5 / 423,322 |
| Bengaluru to Mysuru | medium | 600 | 140.44 / 192 | 170,345 / 199,697 | 15 | 5 / 423,322 |
| Bengaluru to Mysuru | low | 600 | 101.66 / 106 | 64,614 / 65,075 | 0 | 5 / 423,322 |

| Shared measure | Observed | Ceiling |
|---|---:|---:|
| Main JS via gzip -nc | 348,344 bytes | 350,000 |
| Public files on disk | 5,855,624 bytes | 9,800,000 |
| Share JPEG | 86,066 bytes | 120,000 |
| Opening requests | 7 | 8 |
| Opening transfer | 569,054 bytes | 1,300,000 |

High is capped at 400 calls and 500,000 triangles. Medium must remain at or below 70% of the corresponding high values. Low is limited to 120 calls and zero GLB requests. The largest sampled route scene in the screenshot run was Mumbai halfway, at 349 calls and 440,427 triangles on high and 116 calls on low.

## Default driver brightness

Mean RGB channel value out of 255 across the full screen five seconds after starting without music. Base is production 07cdf78. The route is Mumbai to Pune. These are independent captures with moving weather.

| Conditions | Base | Route preview |
|---|---:|---:|
| Default rain, day | 116.44 | 116.18 |
| Default rain, night | 25.08 | 25.51 |
| Dry day | 119.55 | 119.83 |
| Dry night | 25.17 | 25.63 |

[Day comparison](day.jpg) and [night comparison](night.jpg) show the base on the left and route preview on the right.
