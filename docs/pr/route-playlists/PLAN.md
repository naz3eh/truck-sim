# Route playlists

Base is feat/city-routes at 20ca3e46b530691aa596dfaafa45048879cb3b77.

1. Test route resolution, list identity, lengths and upload IDs before adding the Marathi and Kannada data and tracksForRoute in src/radio/playlists.ts. Keep Hindi TRACKS intact.
2. Bind the selected list when each session creates its controller. Carry it through radio state for playback, announcements, the card and cab. Build the HUD mix from the same primary IDs.
3. Expect about 1.5 KB gzip for data and wiring. Measure against 348,647 bytes and keep the main bundle under 350,000 by splitting radio presentation if necessary. Preserve player startup and consent.
4. Exercise route changes, skips and fallback in Chromium, run the project checks and measure all three routes on the draft preview.
