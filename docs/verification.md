# Verification

Verified on 9 December 2026 on an Apple M2 Pro with 16 GiB RAM, Node.js 26.8.1 and Chromium using ANGLE Metal. This record describes measured local checks, not a multi-hour endurance certification.

## Automated checks

| Check                        | Actual result                                                                                                                                                                                                                                                               |
| ---------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Fresh `npm ci`               | Passed; dependency audit reported zero vulnerabilities.                                                                                                                                                                                                                     |
| ESLint and strict TypeScript | Passed.                                                                                                                                                                                                                                                                     |
| Vitest                       | 57 tests across seven files passed. Includes timestamp catch-up/restoration, task operations, audio races, disposal, actual model/animation bounds, rendered-ground raycasts, river orientation, bridge approaches and tunnel occlusion.                                    |
| Playwright                   | Nine tests passed in 43.0 seconds on Metal. Tasks, persistence, focus completion, stopwatch, audio activation/mixing, weather, quality, reduced motion, keyboard focus, immersive mode, touch layout, postcards, missing-asset recovery and startup visibility are covered. |
| Runtime asset validation     | 20 self-contained GLBs, 13.94 MiB. Embedded texture dependencies, foliage alpha, bounds and retained animation clips passed.                                                                                                                                                |
| World validation             | 100 seeds, 10,000 chunks, 16 km per seed, 2,936,902 placements, 9,900 adjacent-chunk checks, 60,000 terrain-boundary samples and 43,560 movement samples. All six biomes covered; zero validation errors.                                                                   |
| Production build             | Passed. App JavaScript 380.05 kB and Three.js 591.82 kB before HTTP compression; combined gzip about 271 kB. CSS 18.15 kB before gzip.                                                                                                                                      |
| Production preview smoke     | Built `dist/` was served through Vite preview. Scene loading, timer start and audio activation passed with no browser or network errors.                                                                                                                                    |

The world run finished in 55.854 seconds while other checks were running. Validation checks finite generated scenes and sampled movement, not every possible seed or animation pose. The Node 26 test runner emits its experimental localStorage warning; browser storage and fallback behaviour are tested separately.

## Browser inspection

Twenty-four actual application captures cover loading, initial composition, each biome, station, bridge, passing train, tunnel, rain, fog, golden hour, night, all seven panels, minimal/immersive views and a 390 by 844 mobile viewport. The capture run reported zero console, page or network errors. Mobile checks use touch emulation rather than a physical phone.

Inspected and corrected:

- The first flat silhouette backdrop became sculpted 3D mountain terrain. Ground cover, foliage colour and seat materials were refined against the reference.
- Cross-chunk grass and crops now respect neighbouring structures and grazing envelopes.
- Water coverage and planting share the same terrain and biome rules. River faces were corrected; water sits below the adjacent ground so its endpoints disappear into the banks.
- Grounding uses the actual terrain triangulation. Independent mesh raycasts caught and corrected a diagonal interpolation error. Rocks receive a small contact embed rather than floating on riverbanks.
- Rotated chimney smoke stays attached. Bridge approaches meet the deck and terrain within 6 cm in the regression scene.
- Rain shader compilation was checked on the actual GPU and corrected. Window droplets persist after rain stops.
- Hidden-tab startup cannot create duplicate render loops. The browser regression verifies no early RAF scheduling and one active loop after loading/resume.

Representative unedited captures:

![Initial carriage](images/carriage.png)

![Rain on the window](images/rain.png)

[Mobile capture](images/mobile.png)

## Measured rendering and residency

The final performance run used a fresh headless Chromium context, a 1440 by 900 viewport, device scale factor 2 and the balanced renderer cap of 1.3, producing a 1872 by 1170 canvas. Renderer identity was `ANGLE Metal Renderer: Apple M2 Pro`.

- Two accelerated streaming passes visited 600 positions over 95.68 km. Resident foreground terrain stayed at seven chunks.
- Two minutes of ordinary continuous movement at the maximum selectable speed produced sampled rolling rates of 59 to 60 FPS.
- A subsequent 300-frame sample measured median 16.7 ms, 95th percentile 16.7 ms and 99th percentile 16.8 ms. This sample does not include every forced chunk regeneration. Brief post-seek rolling rates were lower, around 54 to 60 FPS.
- Returning to the same scene after continuous movement reported 188 GPU geometries and 73 textures. After the second streaming pass the counts remained 188 and 73. Collected JavaScript heap changed from 18,605,620 to 18,582,968 bytes. Initial lazy GPU uploads increased cache counts before this plateau.
- The fresh browser context reached scene readiness in 1.392 seconds against the local development server. This is not an internet download-time measurement.
- No browser or network errors were recorded during the performance run.

`node scripts/profile-journey.mjs` reproduces the run and writes raw measurements to ignored `.verification/performance.json`. `node scripts/capture-scenes.mjs` writes the capture report and screenshots there. Only representative screenshots are retained in this repository.

## Remaining limits

Water uses animated highlights and approximate sky colouring, without real-time object reflections. Rain is a procedural visual model, without full droplet fluid physics. Animals graze and move within reserved bounds rather than use a navigation mesh. Encounter audio comes from continuous stereo ambience, without separately positioned animal or train one-shots. Snow, storms and waterfalls are not exposed.

Audio loop waveforms, levels, transitions and lifecycle were checked, but a subjective headphone listening session was unavailable. A multi-hour foreground/audio endurance run, physical-phone GPU testing and Safari/Firefox certification remain unverified. No claim of universal 60 FPS or zero possible placement defects is made.
