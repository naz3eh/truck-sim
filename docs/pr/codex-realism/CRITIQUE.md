# Driver view review

Lighting made the largest difference. Compare [lighting only](light-high-noon-straight.jpg) with [detail only](detail-high-noon-straight.jpg). The former restores lettering, lane edges and the shoulder vehicle. The latter gives the driver a wheel but leaves bright surfaces washed out.

Each row covers the four high views. Files use the round prefix, quality and scene name, for example `revision-high-night-traffic.jpg`. Low captures accompany each round. Before uses 1a00125 with only the scene harness to match camera, traffic and time. These are local Chromium captures at 1280×720 with Metal requested. The menu and overlays were hidden for all shots. Clean also uses the clean URL parameter. The final high captures waited for all eight model sets. Intermediate captures can differ in asset readiness.

| Source | Noon | Golden dhaba | Night traffic | Cab closeup |
|---|---|---|---|---|
| before | Truck and lane paint flare white. Reduce headlight contribution in daylight. | Sign is nearly blank. Raise bloom threshold. | Halo covers the gate. Cut bloom strength. | Road visible through floor and wheel hidden inside dash. Move wheel forward and enclose cab. |
| light | Lettering recovered but truck looks clean. Add streaks and larger letters. | Sign legible, pavement too even. Add repairs. | Headlight reach now short. Retune after checking paint. | Gauges hang in space. Fit a hood and column. |
| detail | Rim now visible, paint still glows. Combine lighting and geometry. | Glare obscures repairs. Restore lower beam power. | Letter size alone cannot recover highlights. Restore bloom changes. | Wheel reads clearly. Floor and door are flat. |
| combined | Patch missing at opening. Correct the 96 m chunk offset and lower view slightly. | Uniform crowns repeat. Vary leaf height and color. | Weak surface cues. Add wheel paths and a joint across lanes. | Lower framing for more of the wheel. |
| revision | Rear wheels need grounding. Enable a feathered contact shadow on detailed traffic. | Add relief to the slab under the windscreen. | Raise beam power while retaining highlight control. | Add rounded dash lip, vents, armrest and shifter. |
| after | Repair and tailgate visible. Tree crowns still repeat. | Sign dominates and partly hides the stop. | Lettering survives but roadside detail falls off quickly. | Wheel and lever readable. Vinyl still looks flat. |

## Motion

Reviewed sampled frames of Playwright recordings. The first steering input drifted into the median. The second overcorrected onto the shoulder. Shortening the countersteer gave the [final ten-second recording](noon.mp4) a single move from the left lane into the middle. Cruise was set near 70 km/h and speed varied from about 67 to 70. The dashboard shifts relative to the road during steering. The rebound near the 64 m seam is subtle. No obvious dust or tree flashing in the samples. Frame sampling cannot rule out single-frame flicker.

## Remaining work

The result still reads as a simulation. Low uses simplified unlettered cargo bodies. The cab lacks hands and a seat edge, foliage has a repeated silhouette, and kerb and stone shadows need closer inspection across the route. Next, vary crown profiles, fit the cab panels around the controls and improve the roadside stop sightline. Heat shimmer, separate wind and chassis sounds, a dashboard radio filter and a scripted passing exchange remain unfinished. The review used the written references. Capture and clip checks were grouped across experiments rather than performed for every commit.
