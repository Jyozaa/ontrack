# Pixel art verification

Verified on 14 December 2026 using Chromium on an Apple M2 Pro MacBook with 16 GiB unified memory and macOS 27.2.1. Browser plugin was unavailable, so browser automation used the project's Playwright installation.

## Automated checks

| Check             | Result                                                                                                |
| ----------------- | ----------------------------------------------------------------------------------------------------- |
| Strict TypeScript | Passed through `npm run typecheck` and production build                                               |
| ESLint            | Passed                                                                                                |
| Vitest            | 45 tests across seven files passed                                                                    |
| Playwright        | 11 tests passed in 39.1 seconds                                                                       |
| Asset validation  | 35 transparent PNGs, 2,536,397 bytes                                                                  |
| World validation  | 100 seeds, 20,000 shared-section comparisons and 20,000 neighbouring headland footprint checks passed |
| Production build  | Passed. JavaScript 287.76 kB, gzip 91.81 kB. CSS 18.35 kB, gzip 4.75 kB                               |

The browser flow is app load, scene readiness, productivity and environment interaction, then expected persistence and rendered changes. Checks cover task creation/editing/order/completion, timer wall-clock restoration, session journal, stopwatch, independent audio mixing, preference persistence, mobile dialogs, keyboard navigation, immersive mode, night/rain rendering and actual postcard image content. Renderer-specific checks cover loading retries, single-loop visibility ownership, stationary animation, reduced motion, braking to zero, cache bounds and exact pixel reproduction after 160 streamed seeks.

The former model, mesh and raycast assertions were replaced with sprite ownership, placement footprint, cross-section continuity and raster residency assertions. Productivity and audio tests remain active. Unit tests explicitly verify cancellation, late bitmap completion and repeated disposal.

## Visual review

Nine application screenshots were inspected individually at native resolution. The nine-second 30 FPS canvas recording was sampled at two-second intervals to review movement. Captures cover stationary and moving scenery, open lake, mountain panorama, forested banks, rocky shore, prominent foreground trees, immersive controls, rain/night and a 390 × 844 viewport.

| Capture                                    | Reviewed result                                                              |
| ------------------------------------------ | ---------------------------------------------------------------------------- |
| [Stationary carriage](images/carriage.png) | Mountains dominate, warm trim and cropped seating retain the train setting   |
| [Open lake](images/open-lake.png)          | Broad water opening with mountain and forest colour sampled into reflections |
| [Forest](images/forest.png)                | Dense bank and a detailed nearer tree retain distant mountain visibility     |
| [Mountains](images/mountains.png)          | Contrasting snowy and bare-rock ridgelines, cool distant slopes              |
| [Rocky shore](images/rocky-shore.png)      | Warm fractured granite, grass shelves and small flowers                      |
| [Foreground](images/foreground.png)        | Open view between nearby banks                                               |
| [Rain and night](images/rain.png)          | Cool scene palette, rain outside, wet glass and warm reading light           |
| [Mobile](images/mobile.png)                | Taller window crop, controls fit and content remains readable                |
| [Moving journey](images/moving.png)        | Foreground passes faster than mountains, carriage remains fixed              |

[Journey recording](images/journey.webm)

The reference comparison and Steam experience assessment are recorded in [design.md](design.md). Iterations addressed an initially flat forest strip, duplicated cloud shapes, matte residue, a clipped mountain endpoint and headland spacing. Final art remains more panoramic and less floral than the supplied alpine illustration. Source formations can become familiar over extended travel.

## Rendering measurements

The final development-server run used a 1440 × 900 viewport, device scale factor 2 and balanced quality. The canvas rendered at 960 × 600. Local scene readiness was 220 ms. Two accelerated passes visited 600 positions over 95.68 km. Residency stayed at eight forest tiles and 35 decoded sprite images.

Two minutes of ordinary travel at maximum selectable speed sampled 60 FPS throughout. A separate 300-frame sample measured median 16.7 ms, 95th percentile 16.7 ms and 99th percentile 16.8 ms. Browser and network error lists were empty.

Collected JavaScript heap was 7,726,660 bytes at baseline, 8,079,080 after the first streaming pass and 8,320,684 after the second. Browser allocator and UI activity contribute to this small increase. These measurements establish bounded application tile/image residency during the exercised run. They do not establish a multi-hour heap plateau.

The earlier 3D documentation reported 59–60 FPS at 1872 × 1170 with 188 geometries and 73 textures. Resolution and rendering workload changed, so the two measurements have different scopes. The new build's JavaScript gzip payload is approximately 92 kB compared with the previous combined approximately 271 kB.

Raw measurements are retained in [performance.json](performance.json). `node scripts/profile-journey.mjs` reproduces the seek and continuous-travel run. `node scripts/capture-scenes.mjs` refreshes captures and the recording.

The production preview passed scene readiness, focus timer start and audio activation with an empty browser/network error list. A twenty-second production sample with audio enabled measured 6.493 seconds of main-thread task time, approximately 32.46% of that thread’s available time. This includes application and browser tasks and measures a single browser thread. It indicates meaningful ongoing CPU work despite smooth frame delivery. Cached sprite reflections reduced the earlier sample of approximately 49.10%. [Production sample](production-smoke.json)

## Remaining limitations

Reflection perspective and inlet occlusion are approximate. Mountains, groves and clouds use a finite library arranged continuously from seeded cells. Fine sprite art has been cleaned and palette-limited from generated artwork. It has some residual differences in texture between trees, mountains and the carriage.

Weather and night have a smaller authored palette range than afternoon. Wind uses small crown-tip displacements. The window-opening visual is modest. Multi-hour endurance, physical mobile hardware and Safari/Firefox rendering remain unverified. Audio gesture, mixing, restoration and environmental coupling were tested. Subjective headphone listening was unavailable.
