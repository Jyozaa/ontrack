# A vintage journey through the Alps

[Watch 58 seconds of the running scene](vintage/journey.mp4) or open the [daytime view at full size](vintage/position-0.webp). The recording combines five real-time browser excerpts. It is silent. The train starts beside a farmhouse, passes a fishing pier, crosses an open meadow and travels through rain and a moonlit village. Watch for the jumping trout near 13 seconds.

![Daylight in the new carriage](vintage/position-0.webp)

## Composition

Mahogany panelling, a rounded recess, brass fittings, a visible ceiling and a small landscape print replace the plain surround. An overhead light and two wall lamps retain warm highlights against burgundy shadows. The inward-facing seats use one rounded profile with independent light treatments. Each seat now exposes 222 pixels at 1440 × 900, down from 370.

I measured the unobstructed opening from the actual canvas mask. The portrait trade-off keeps the seats large enough to read and gives the ceiling and table room around a shorter window.

| Viewport    | Earlier seat span | New span | Previous glass area retained |
| ----------- | ----------------: | -------: | ---------------------------: |
| 1440 × 900  |               370 |      222 |                        93.4% |
| 2560 × 1080 |               445 |      267 |                        94.4% |
| 820 × 1180  |               346 |      247 |                        79.7% |
| 390 × 844   |               157 |      114 |                        72.5% |
| 844 × 390   |               161 |       96 |                        94.3% |

| Scene     | Before at `8d3cdb3`                           | After                                         |
| --------- | --------------------------------------------- | --------------------------------------------- |
| Departure | [Original](vintage/before-position-0.webp)    | [New compartment](vintage/position-0.webp)    |
| 4,800 m   | [Original](vintage/before-position-4800.webp) | [Village](vintage/position-4800.webp)         |
| 8,100 m   | [Original](vintage/before-position-8100.webp) | [Forested shores](vintage/position-8100.webp) |
| Portrait  | [Original](vintage/before-portrait.webp)      | [Shorter aperture](vintage/portrait.webp)     |

Additional views include [standard controls](vintage/default.webp), [landscape phone](vintage/landscape-controls.webp), [tablet](vintage/tablet.webp) and [ultrawide](vintage/ultrawide.webp).

## Artwork and movement

Eight [original sheets](assets.md) supply the carriage, belongings, village, wildlife, meadow, ridges and clouds. The preparation pipeline shares a 600-row logical grid, removes cutout margins and preserves gaps between grass stems. Both generations of scenery use the same projection rules. The private reference pack and the local `3169135.avif` study informed the review. Neither named WebP was found. I could not compare with `image.webp`.

The [placement module](../src/scene/possessions.ts) defines the pillow, scarf, drink and notebook separately from the table and seats. Each has a stable ID, category, permitted surfaces, dimensions, anchor, layer and animation. Local coordinates map to the usable surface at the current scale. Changing placements invalidates the composite and aperture. A test moves the pillow, removes the scarf and restores the original arrangement. Interactive dragging, saving and collecting items are future work.

Steam curls over the mug. The scarf moves more with the window open. Optional carriage motion shifts the frame by about one logical pixel. Warm afternoon light reaches the furniture, with a cooler pool at dawn. [Morning](vintage/dawn.webp), [golden hour](vintage/dusk.webp), [fog](vintage/fog.webp), [rain](vintage/rain.webp), [open window](vintage/open.webp), [night](vintage/night.webp) and [lit houses](vintage/village-night.webp) use distinct light and weather responses. In rain, the lower opening admits a view of falling rain while beads remain on the upper glass.

![Meadow near the carriage](vintage/position-3405.webp)

Overlapping mountain art now tapers into adjacent ranges. Correcting cyan conifer colours and filling holes from the same source column removes abrupt blue patches. Five terrain planes move independently beneath the sky. The closest alternates open water, verges and full fields. See the [pier](vintage/position-240.webp), [bridge](vintage/position-970.webp), [seed 17](vintage/woodland.webp) and [seed 128](vintage/bay.webp).

Properties reserve room for foundations, paths, gardens and landing points. The seed determines groups, walkers, angled fishing casts, smoke and swimming lanes. Windows and walkers enter the lake reflection. Ducks leave wakes and trout surface in small schools. Wind moves plants, butterflies give way to fireflies and some birds climb from the treeline. Mean flock spacing drops from 30 to 21 seconds with variable gaps. The nature control also governs a new locally synthesized water texture. [Audio sources and behaviour](audio.md) document the existing recordings and mixer.

## Verification

Lint, TypeScript, 59 unit tests, 24 Chromium tests on Metal and the same 24 on software, asset validation, two byte-identical asset rebuilds, world validation and production build passed. I checked audio activation, the focus panel, resizing and weather persistence after reload in production.

The test machine was a 16 GB M2 Pro MacBook Pro. The production build loaded without the development probe and matched the fixed daytime development screenshot byte for byte. The browser review covered 46 views across DPR 1, 1.25, 1.5, 2 and 3, with additional fallback captures. No physical mobile device was used.

Across a 980 × 135 lake crop at (230, 504), mean absolute channel differences between Canvas and WebGL were 2.70 by day, 2.56 at the pier, 1.01 at night, 2.96 in rain and 2.25 at sunset on a 0–255 scale. Individual glints differ more, with a maximum of 163 in the pier view. Both paths use the same waves, shallows, reflection decay and glint response.

World checks cover 100 seeds, 10,000 adjacent bank comparisons, 72,383 plants, 4,460 buildings, 985 piers and 600,000 samples of swimmer positions. These are numerical checks of contact and clearance. The browser checks separately compare visible joins with an unclipped render, open and closed rain masks, movement, viewport changes, repeat visits and idle suspension.

### Performance

Both Chromium comparisons used the same laptop, 1440 × 900 viewport, DPR 2, speed 8, seed 42, audio enabled and no video encoding. Each pair ran in sequence with the separate endurance run in the background. CPU is summed browser process time divided by wall time. RSS is the sampled renderer resident set, not GPU memory. The [measurements](vintage/performance.json) give sample ranges and pacing.

| WebGL, 90 seconds per build at 2880 × 1800 |         Before |          After |
| ------------------------------------------ | -------------: | -------------: |
| Median fps                                 |             60 |             60 |
| Frame interval p95 / p99                   | 16.7 / 16.8 ms | 16.7 / 16.8 ms |
| Longest frame interval                     |        16.8 ms |        33.4 ms |
| Median browser CPU                         |         17.60% |         21.73% |
| Median main thread                         |          3.05% |          4.57% |
| Median renderer RSS                        |     284.75 MiB |     351.47 MiB |
| Peak sampled renderer RSS                  |     434.69 MiB |     470.16 MiB |
| Maximum visible sections                   |             16 |             19 |
| Frames during 10 seconds at rest           |              0 |              0 |

The extra terrain and independent actors cost CPU and memory. Section eviction and both image cache budgets remain in force. Fully dark frames skip the day layer. Closed nighttime glass no longer clips the entire aperture to paint the small reflected lamp.

In Firefox at fixed midnight with the reading light on, ten one-second samples after warm-up ranged from 24 to 26 fps before and 28 to 30 fps after at 2880 × 1800. Balanced quality stepped down to 1920 × 1200 and reported 52 to 62 fps, median 60. This is a resolution trade-off. After three consecutive slow sampling intervals above 31 ms per frame on a tall backing surface, Balanced can reduce the backing height to 1200, keeping at least CSS resolution. High bypasses the adjustment. The browser still uses DPR 2. These short samples measure the whole compositor path and do not isolate individual GPU costs.

In the separate 45-second Canvas pair, median fps stayed at 60. The 99th percentile was 16.8 ms for both. The longest frame rose from 16.8 to 50 ms, median browser CPU from 44.35% to 47.11%, and median RSS from 407.22 to 446.78 MiB. Both builds suspended drawing at rest.

Playwright Firefox 159 and WebKit 27.2 kept moving through a DPR 2 resize sequence from 1030 × 1197 daylight to 1440 × 900 night with reading light and then 390 × 844 in rain. The Firefox night transition sample was 24 fps, slower than the settled scene. I also inspected native Safari displaying the production build and opened its focus panel. On a separate local port a diagnostic label showed the same engine advancing from frame 1 to 1,304 with WebGL while switching on rain and night. The label observed normal visibility and scheduling. No Safari security settings were changed.

### Continuous travel

I used an isolated copy of the release code and public assets. A recursive comparison after the run found no runtime differences. The dev server exposed counters. The production build was checked separately. The test used seed 42, speed 20, standard controls, WebGL and audio. The 150-position warm-up triggered the Balanced adjustment, so the entire measured journey used 1920 × 1200 backing pixels on a 1440 × 900 DPR 2 viewport. Other local checks ran during parts of the journey.

The train covered 35.89 km in **1,800.009 seconds**. All 180 ten-second samples reported 60 fps. Of 108,003 measured frame intervals, the median and p95 were 16.7 ms, p99 was 16.8 ms. Median browser CPU was 21.71%, main thread 4.80%, renderer RSS 276.34 MiB and peak sampled RSS 475.77 MiB. There were 13 to 20 resident sections. The raster and projection caches peaked at 24.00 and 31.99 MiB. Collected JS heap was 8.03 MiB after warm-up, 8.47 after travel and 8.51 after a second 150-position sweep. There were no browser errors. The frame count stayed at 108,794 during 20 seconds of idle time. These measurements cover one laptop and a finite interval. They do not measure GPU memory separately.

### Reproduction

Run the application locally and follow the [project checks](../README.md#build-and-verify). The release smoke check uses the normal production preview. The following captures and profiles use the development server so they can read the instrumentation. Run the older checkout on port 5175 for the before phase and keep audio enabled for both profiles. To reproduce Canvas runs, set `ONTRACK_SOFTWARE_RENDERING=1` and use 45 seconds for each profile.

```sh
node scripts/capture-alpine.mjs vintage/release
node scripts/capture-alpine.mjs vintage/release journey fishing pasture shower starlight
export ONTRACK_VIDEO=0 ONTRACK_SNAPSHOT_BIRDS=0
export ONTRACK_PROFILE_ROOT=.verification/alpine/vintage/bench
node scripts/profile-compartment.mjs before 90
node scripts/profile-compartment.mjs after 90
ONTRACK_ENDURANCE_DIR=.verification/vintage/endurance ONTRACK_RENDER_URL=http://127.0.0.1:5173 node scripts/endurance-journey.mjs 1800
```
