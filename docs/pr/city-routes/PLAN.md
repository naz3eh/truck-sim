# City routes

Base 07cdf789f987934a555bec187bdb8bf0fed3b5c1. Mumbai to Pune keeps the monsoon opening. One selected route supplies its ordered towns, road label, distance, weather, terrain and palette to the shared simulation and renderer. Selection lives in the URL and memory. All three trips scale 1:12. Every metre of simulation covers 12 metres on the route. Boards sample the same clamped countdown as the HUD at their position. The simulation timer runs only during play and freezes once at the finish. Arrival offers a local clipboard action and a fresh trip.

1. Seed start, midpoint and approach scenes and expose trip state. Add keyboard and pointer selection and validate the weather override.
2. Paint existing signs with the route script and distances. Load a self hosted, text subset of Noto Sans Kannada after first draw. Use the existing terrain and tree pools and one batched landscape for tunnels, ridges or fields.
3. Check arrival, pause and clipboard fallback. Compare high, low and clean captures and moving clips. Rerun on the live preview.

Budget estimates: no new passes, no calls for UI, countdown or board repaints, one to two calls for local scenery and under 8,000 visible extra triangles. Keep the initial seven requests by deferring extra assets. Target less than 3.8 kB added compressed entry code, 50 kB font and zero new model requests. Test the existing scene ceilings and measure all tiers.
