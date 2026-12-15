# Indian highway preview checks

Compared `a56bd3d` (left) with `f81bf74e040c57db7f9465adbb276ec90ee9c173` (right) on the [branch preview](https://truck-sim-git-feat-ets2-realism-nazeeh21s-projects.vercel.app/). The GitHub Vercel check succeeded. The served `index-DRq5lcRz.js` and production build shared SHA-256 `ed1344ef1692388fc5c2f010fc5d87475909bdf40448c0bc41f778419668bbe6`.

Playwright Chromium, Apple M4 Max via Metal, 1280x720. Each quality run held throttle for ten seconds from the opening location after a three-second settle. The browser counted WebGL calls on the game canvas across passes, including mirrors, multiplying triangle counts by instance count. Means and peaks cover 600 frames per tier.

| Metric | Preview or matched build | Limit |
|---|---:|---:|
| High calls | 247.75 mean, 316 peak | 400 |
| High triangles | 319,292 mean, 348,041 peak | 500,000 |
| Medium calls | 138.75 mean (56.0%), 189 peak (59.8%) | 70% |
| Medium triangles | 150,884 mean (47.3%), 184,009 peak (52.9%) | 70% |
| Low calls | 96.71 mean, 101 peak | 120 |
| Low triangles / GLB requests | 31,982 mean, 32,515 peak / 0 | 0 GLBs |
| Main JS gzip | 343,458 bytes with `gzip -nc`; Vite 346.49 kB | 350 kB |
| Public file bytes | 5,839,838 | 9,800,000 |
| Opening HTTP requests / transfer | 7 including document / 563,592 bytes | 8 / 1,300,000 |
| Share JPEG | 86,066 bytes | 120,000 |

Opening counts cover requests initiated before drawing to the game canvas default framebuffer. No console errors, page errors, CSP violations or HTTP failures in the default, golden, night, chase, clean, low or medium captures. Low fetched no GLBs. These samples do not guarantee worst-case cost on the entire route. A separate high photo-mode run at 2.5 km with `capture=1` and the extra depth pass exceeded gameplay limits: 456.91 calls and 510,372 triangles on average, 531 and 568,100 peak.

[Day](compare-day.png) | [Chase](compare-chase.png) | [Golden](compare-golden.png) | [Night](compare-night.png)

## Horn measurements

One second per direct key rendered through the horn bus in Chromium OfflineAudioContext at 48 kHz. Dominant frequency by 1 Hz spectral sweep from 40 to 2,000 Hz. RMS columns are successive 100 ms windows, scaled by 1,000. Bus and Musical are within 40 Hz but differ by more than 0.2 in peak-normalized window RMS. The other pairs differ by at least 40 Hz.

| Key | Voice | Hz | Absolute peak | RMS by window |
|---|---|---:|---:|---|
| 1 | Air Trumpet | 466 | .119 | 17 40 45 45 44 44 44 44 44 44 |
| 2 | Bus | 380 | .153 | 30 51 55 55 55 55 55 55 55 55 |
| 3 | 6-Pipe Musical | 369 | .155 | 47 73 68 86 82 74 75 87 78 69 |
| 4 | City | 650 | .139 | 49 17 0 0 0 0 0 0 0 0 |
| 5 | Bulb | 301 | .123 | 38 49 40 0 0 0 0 0 0 0 |
| 6 | Deep | 90 | .156 | 21 57 62 62 53 36 20 6 0 0 |
