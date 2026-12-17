# Vintage journey checklist

V indicates verified. I indicates implemented and awaiting verification. B indicates a blocker. N indicates outstanding work. The numbers follow the December 17 brief.

| Brief | Status | Acceptance checks                                                                                                                                         |
| ----- | ------ | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1     | V      | Fetched pixel-art at 8d3cdb3, checked previous reports, renderer, tests, audio and defaults, captured 31 baseline views.                                  |
| 2     | B      | Reviewed all 15 pack studies and 3169135.avif locally. The exact WebP files are missing. Keep all private art out of Git and dist.                        |
| 3–4   | V      | Consistent pixel grid, mahogany, incandescent fixtures, curved brass recess, ceiling, restrained contrast.                                                |
| 5–6   | V      | Equal inward seats with separate shading, exposure and visible glass measurements, aperture tests across DPI and aspect ratios.                           |
| 7–8   | V      | Separate pillow, textile, drink, book, table, poster and lights. Validate identifiers, scale, anchors, bounds, depth, surface compatibility and movement. |
| 9     | V      | Steam, textile motion, passing illumination, reflections and optional sway, including reduced motion.                                                     |
| 10–11 | V      | Alternate open lakes with lush foreground, forest, rocks, flower fields, paths, fences, farms, hamlets and fishing.                                       |
| 12–13 | V      | Combine painted terrain and independent sprites in seeded groups. Check collisions, shore contacts, paths, anchors, depth and resize stability.           |
| 14    | V      | Wind, flocks, takeoff, glides, ducks, wakes, trout, jumps, splashes, butterflies, fireflies, fishing, pedestrians, smoke and lit windows.                 |
| 15–16 | V      | Inspect 4800 m and 8100 m, ridge and cloud variation, water depth, crests, reflections, sun and weather in WebGL and Canvas.                              |
| 17–18 | V      | Dawn, daylight, sunset and night indoors and out. Storms, mist, open glass mask, weather-dependent activity.                                              |
| 19–20 | V      | Camera and streaming continuity, subtle motion, controls, portrait, landscape phone, tablet, desktop, ultrawide and rotation.                             |
| 21    | V      | Audio response, preferences, mute and licensed sources.                                                                                                   |
| 22    | V      | Resident caches, culling and cleanup, idle behaviour, Firefox at DPR 2, WebKit and Safari.                                                                |
| 23    | V      | Original sheets, transparency, density, proportions, provenance, source isolation and repeatable preparation.                                             |
| 24    | V      | Review multiple rounds of browser frames, close crops, varied seeds, weather, day phases and moving footage with references.                              |
| 25    | V      | Lint, types, unit, build, production smoke test, browser suites, world and asset checks, paired profiles and 30-minute final journey.                     |
| 26    | V      | Record progress and distinguish limits from verified results.                                                                                             |
| 27    | V      | Review combined experience, functionality and outstanding issues.                                                                                         |
| 28    | V      | Report, comparisons, recording, final diff and reference exclusion, commit, push and remote verification.                                                 |

## Checkpoints

- Baseline captured on the fetched revision before changing the carriage.
- Corrected the sprite crop proportions, then adjusted the table leg and control layout in portrait.
- Repaired stretched grass stems and the open seam under the meadow path. Inspected farms, the pier, the village and a continuous meadow in the browser.
- The desktop aperture retains 93.4% of its original area. Both seat spans fell from 370 to 222 pixels at 1440 × 900. The portrait opening is deliberately shorter.
- Two independent rebuilds matched all 82 shipped sprites and metadata. The 100-seed run covered 4,460 foundations, 985 piers, 600,000 swimming samples and 10,000 adjacent bank checks.
- Production smoke check passed. The initial 58 unit tests and 24 hardware browser tests passed. The continuous travel run started at 11:51:20 WIB on an isolated release copy.
- Captured 46 release views plus seven Canvas comparisons and reviewed the moving footage. Checked fishing, the trout jump and expanding rings at close range.
- Corrected the software harness to use the same nearest-neighbour setting as the running app. All 24 tests passed with the software renderer. All 24 also passed on hardware with the expanded colour comparison.
- Inspected live native Safari production rendering and opened the focus timer. Verified advancing WebGL frames during changes to rain and night on a separate port. Completed Chromium, Firefox and WebKit checks and paired profiles. The expanded audio suite brings the unit total to 59.
- The isolated release ran for 1,800.009 seconds, covered 35.89 km and made no draws in the final idle check. All runtime files matched the checkout. See the [report](vintage-journey.md) for performance, visual evidence and limitations.
- Published [53de216](https://github.com/Jyozaa/ontrack/commit/53de216612d84b4a984646159d3c4ccdb815c1e9) to `pixel-art` and compared the branch tip on GitHub with the full local commit ID. The IDs matched. Private references and temporary checks were excluded.
