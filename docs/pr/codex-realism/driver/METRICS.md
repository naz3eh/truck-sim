# Steering and highway performance

Production build aa2cea2 in Chromium at 1280×720 with Metal requested. After three seconds without music, the truck accelerated for ten seconds. Each run included 600 frames except wet high and dry low at 601. WebGL counts include mirrors, post-processing and instanced triangles. Each cell gives the mean and peak for the opening drive.

| Metric | Rain | Dry | Limit |
|---|---:|---:|---:|
| High calls | 249.83 / 313 | 255.00 / 325 | 400 |
| High triangles | 336,283 / 364,048 | 337,405 / 366,041 | 500,000 |
| Medium calls | 136.74 / 213 | 140.86 / 192 | 70% of high |
| Medium triangles | 178,047 / 219,726 | 178,986 / 215,369 | 70% of high |
| Low calls | 103.63 / 106 | 99.66 / 104 | 120 |
| Low triangles | 59,417 / 59,689 | 59,092 / 59,627 | Zero GLB requests on both runs |

Opening requests initiated before the first screen draw totaled 7 and transferred 557,730 bytes in every run (limits of 8 and 1,300,000 bytes). Main JavaScript measured 346,135 bytes with gzip -nc (350,000 limit). Public files total 5,839,838 bytes (9,800,000 limit), including an 86,066-byte social image (120,000 limit).

The [steering clip](steering.mp4) shows regripping in the closeup view. [Cab](cab-closeup.jpg) and [rain](rain-cab.jpg) comparisons show the previous revision at left and the update at right. See also the [wet gantry](gantry.jpg) and [four highway locations](route.jpg). Hands use a procedural skeleton. Wet asphalt approximates nearby traffic and signs within the road shader. The four sign layouts recur as the route continues.
