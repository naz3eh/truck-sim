# Driving reviews

Each pass sampled the three named scenes on high and low at 1280×720 and a short moving view on each route. In the sheets the rows are Bengaluru, Delhi and Mumbai. Columns are the approach, middle and opening. The clips use the simulation controls in the browser. The first midpoint recording used capture mode, which adds a depth pass. Subsequent runs use normal rendering and accelerate in simulation instead.

1. [First comparison](one.jpg). Delhi and Bengaluru shared a flat green verge, Delhi passed under a flyover at the midpoint and the overhead panels named unrelated towns. The rolling clips showed the same traffic framing. Added route terrain and crops, moved conflicting flyovers, repainted gantries and tied milestone numbers to the scaled trip.
2. [Second comparison](two.jpg). The roads read differently but pale puddle streaks climbed the ghat walls. Mysuru appeared on two adjacent panels near arrival. Restricted wet patches to flatter ground, added rock outcrops and canopy, broke up identical housing palettes and gave the final destination one full width board. The first arrival capture ran ahead of the lazy panel, so subsequent captures wait for the panel.
3. [Third comparison](three.jpg). The Mysuru verge cones looked like little pyramids in motion. Jumping the truck to the finish also put the camera inside the truck ahead. Replaced cones with clusters of individual blades and drove the approach in simulation, allowing traffic to move.
4. [Fourth comparison](four.jpg). With 18 metres left the garland obscured the upper script on the finish board. Moved the approach preset back to 30 metres. Deferred the first Kannada canvas text until the font loads.
5. [Mumbai](mumbai-pune-high-arrive.jpg), [Delhi](delhi-jaipur-high-arrive.jpg) and [Bengaluru](bengaluru-mysuru-high-arrive.jpg) now show the finish board before driving under it. The HUD rounds the small remaining fraction up to one kilometre and reaches zero at the board. The arrival samples time only the final approach. Full simulation runs from route-start also reached zero on each route. The [first tunnel](tunnel3260.jpg) and [second tunnel](tunnel4090.jpg) use simplified segmented linings. Foliage and storefront silhouettes still recur. More varied locally painted shops and less angular rock profiles would be the next visual improvements.

## Moving samples

| Road | Clip | Frame sequence |
|---|---|---|
| Mumbai to Pune | [Drive](mumbai-pune.mp4) | [Frames](mumbai-pune-motion.jpg) |
| Delhi to Jaipur | [Drive](delhi-jaipur.mp4) | [Frames](delhi-jaipur-motion.jpg) |
| Bengaluru to Mysuru | [Drive](bengaluru-mysuru.mp4) | [Frames](bengaluru-mysuru-motion.jpg) |

## Landscape follow-up

The [first portal](landscape/mumbai-pune-high-3150.jpg) had a rectangular silhouette and the walls changed direction in steps. The two new arched carriageways follow the road and grade. The [warm lining](landscape/mumbai-pune-high-3220.jpg) and [cool lining](landscape/mumbai-pune-high-4050.jpg) use different rises and lamp tones. Light pools are shaded in the asphalt pass. The hillside has exposed strata and darker ledges on the [Jaipur approach](landscape/delhi-jaipur-high-11590.jpg). The comparison images show ea42aab on the left and the revision on the right.

A moving pass exposed a sign in the lining and the possibility of drifting into the central wall. The tunnel now excludes outdoor signs, poles and stops, and the clearance narrows ahead of each entrance. During the [drive through the first tunnel](landscape/drive.mp4), drops cleared under cover and returned after the exit. The clip uses the built-in lane assist. Tests check both bores, including lateral limits at both ends.

Settlement positions now vary independently of the overhead boards. Compare [tile roofs and verandas](landscape/mumbai-pune-high-30.jpg), [parapets and pavilions](landscape/delhi-jaipur-high-30.jpg) and [a mill and grain silos](landscape/bengaluru-mysuru-high-30.jpg). The component shapes are still reused. Site placement, group size, building height, facade treatment, tree spacing and planting gaps vary with deterministic seeds.

The geometry and shading are procedural. Lights use a repeating fixture pattern, the rock faces remain faceted at close range and town layouts are illustrative. The [current PR report](https://github.com/naz3eh/truck-sim/pull/4) contains the live measurements for this revision.
