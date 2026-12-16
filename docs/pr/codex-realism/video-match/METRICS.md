# Monsoon performance

Production build d65d9a6. Playwright Chromium at 1280×720 with Metal requested. Start without music, settle for three seconds, then hold throttle for ten seconds. Each run used 600 frames except wet medium (601). WebGL counters include mirrors, post passes and instance counts. Transfer uses Resource Timing for requests initiated before the first draw to the default framebuffer. Each pair below gives mean then peak. These samples cover the opening drive. Photo mode and other locations can cost more.

| Metric | Rain | Dry | Limit |
|---|---:|---:|---:|
| High calls | 251.52 / 316 | 256.55 / 328 | 400 |
| High triangles | 342,208 / 372,437 | 343,520 / 374,496 | 500,000 |
| Medium calls | 139.88 / 217 (68.7% peak) | 144.01 / 196 (59.8% peak) | 70% of high |
| Medium triangles | 173,344 / 213,408 (57.3% peak) | 174,317 / 209,051 (55.8% peak) | 70% of high |
| Low calls | 105.61 / 108 | 101.64 / 106 | 120 |
| Low triangles and GLB requests | 55,615 / 55,889, zero GLBs | 55,289 / 55,827, zero GLBs | Zero GLBs |
| Main JS gzip | 346,005 bytes | 346,005 bytes | 350 kB |
| Public file bytes | 5,839,838 | 5,839,838 | 9,800,000 |
| Opening requests and transfer | 7, 557,525 bytes | 7, 557,525 bytes | 8, 1,300,000 bytes |
| Share JPEG | 86,066 bytes | 86,066 bytes | 120,000 |

Vite estimated 349.22 kB compressed. The table uses gzip -nc. The highest observed low scene count was 118 at the golden stop. The rain cab used 299 high calls and 336,330 triangles. Low keeps render and output only.

## Sound and regression checks

Two-second mono OfflineAudioContext renders at 48 kHz used the same noise buffers, 1550 RPM, 45% load and 18 m/s. Dry RMS was .06576 and wet RMS was .06759. Subtracting the samples gave .01578 RMS for the additional roof, glass and tyre sounds. Wiper phase was zero in both renders.

Every horn tap ended at zero. Absolute peaks were Windtone .13632, Megasonic .14004, Air .10139, Musical .12985, Bus .12982, City .12535, Bulb .11313 and Deep .13647.

Production build, lint, 95 unit tests and 23 Chromium tests passed. Seven scene checks ran under the production content security policy on low and high. No console errors or policy violations were observed in those checks.
