# Route playlist measurements

[Live preview](https://truck-sim-git-feat-route-playlists-nazeeh21s-projects.vercel.app) measured at [0e82ea7](https://github.com/naz3eh/truck-sim/commit/0e82ea7). The served main script matched the local production build byte for byte. [Draft #5](https://github.com/naz3eh/truck-sim/pull/5) records the final verification including the documentation commit.

Chromium with Metal on Apple M4 Max at 1280×720. Each route and quality used a fresh context with default weather. After starting without music, wait three seconds and hold throttle for ten seconds. Calls and triangles show mean / peak across all passes, instances and mirrors. Opening transfer includes requests initiated before first draw.

| Route | Tier | Frames | Calls | Triangles | GLBs | Opening requests / bytes |
|---|---|---:|---:|---:|---:|---:|
| Mumbai to Pune | high | 600 | 252.22 / 310 | 343,283 / 374,082 | 15 | 7 / 570,656 |
| Mumbai to Pune | medium | 601 | 138.28 / 181 | 186,668 / 225,094 | 15 | 7 / 570,656 |
| Mumbai to Pune | low | 600 | 105.44 / 108 | 69,399 / 69,781 | 0 | 7 / 570,656 |
| Delhi to Jaipur | high | 600 | 247.27 / 311 | 304,316 / 332,610 | 15 | 7 / 570,656 |
| Delhi to Jaipur | medium | 600 | 137.62 / 182 | 168,907 / 197,655 | 15 | 7 / 570,656 |
| Delhi to Jaipur | low | 600 | 98.36 / 103 | 60,303 / 60,899 | 0 | 7 / 570,656 |
| Bengaluru to Mysuru | high | 600 | 249.06 / 315 | 294,165 / 316,615 | 15 | 5 / 424,924 |
| Bengaluru to Mysuru | medium | 600 | 140.32 / 185 | 170,222 / 198,361 | 15 | 5 / 424,924 |
| Bengaluru to Mysuru | low | 600 | 101.50 / 106 | 64,469 / 64,991 | 0 | 5 / 424,924 |

| Shared measure | Observed | Ceiling |
|---|---:|---:|
| Main JS gzip -nc at 20ca3e4 | 348,647 bytes | 350,000 |
| Main JS gzip -nc at 0e82ea7 | 349,705 bytes | 350,000 |
| Public files on disk | 5,855,624 bytes | 9,800,000 |
| Share JPEG | 86,066 bytes | 120,000 |
| Opening requests | 7 | 8 |
| Opening transfer | 570,656 bytes | 1,300,000 |

The main script grew by 1,058 bytes. High stayed within 400 calls and 500,000 triangles. Medium stayed within 70% of high for both means and peaks. Low stayed within 120 calls with zero GLB requests.

## Default driver brightness

Mean RGB out of 255 five seconds after silent start on Mumbai to Pune. Rain varies between runs.

| Conditions | 20ca3e4 | 0e82ea7 |
|---|---:|---:|
| Default rain, day | 115.63 | 115.69 |
| Default rain, night | 25.62 | 26.24 |
| Dry, day | 119.20 | 119.27 |
| Dry, night | 24.98 | 25.06 |
