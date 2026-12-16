# Live preview measurements

[PR #3](https://github.com/naz3eh/truck-sim/pull/3) records the final head, its Vercel check and the final rerun. This snapshot uses the [live preview of d2a5948](https://vercel.com/nazeeh21s-projects/truck-sim/44kVGo11Q8UYcrqhpNAn94UoVqab), the last runtime change. Its served index-D7BBW5LJ.js measured 346,127 bytes with gzip -nc (limit 350,000).

See the [shared wet and dry measurements, brightness and screenshots](../METRICS.md) for all three tiers.

## Earlier offline audio checks

Two-second mono OfflineAudioContext renders at 48 kHz used the same noise buffers, 1550 RPM, 45% load and 18 m/s. Dry RMS was .06576 and wet RMS was .06759. Subtracting the samples gave .01578 RMS for the additional roof, glass and tyre sounds. Wiper phase was zero in both renders.

Every horn tap ended at zero. Absolute peaks were Windtone .13632, Megasonic .14004, Air .10139, Musical .12985, Bus .12982, City .12535, Bulb .11313 and Deep .13647.
