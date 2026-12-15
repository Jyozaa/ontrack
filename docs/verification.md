# Alpine refinement verification

> Historical report for the implementation ending at `18e4d94`. See [the compartment and scenery refinement](compartment-refinement.md) for the current architecture, artwork and measurements.

Verified on 14 December 2026 in headless Chromium on an Apple M2 Pro MacBook with 16 GiB unified memory and macOS 27.2.1. Browser automation used the repository's Playwright installation. The baseline is commit `2951d75`, archived and served separately. The working branch is `pixel-art`.

## Automated checks

| Check             | Result                                                                                                                                  |
| ----------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| ESLint            | Passed                                                                                                                                  |
| Strict TypeScript | Passed                                                                                                                                  |
| Vitest            | 48 tests across seven files passed                                                                                                      |
| Playwright        | 14 tests passed on Metal in 46.6 seconds and on software graphics in 1.1 minutes. Targeted audio/control rerun: 3 passed in 7.9 seconds |
| Asset validation  | 44 PNGs, 2,517,038 bytes                                                                                                                |
| World validation  | 100 seeds, 10,000 section comparisons, 164,376 plants and 80,000 water samples passed                                                   |
| Art rebuild       | 18 regenerated PNGs, 26 retained PNGs and all contact metadata matched byte-for-byte                                                    |
| Production build  | Passed. JavaScript 299.33 kB, gzip 95.34 kB. CSS 18.35 kB, gzip 4.75 kB                                                                 |

The retained browser tests exercise task creation, editing, ordering and completion, timers across reload, session journal, stopwatch, independent audio mixing, preference persistence, mobile controls, keyboard interaction, immersive mode, postcards and time/weather changes. Renderer checks cover missing-art retry, visibility ownership, braking, reduced motion, idle suspension and wake, graphics recovery, software water fallback, bounded streaming and exact rendered pixels after eviction and revisit.

Camera regressions exercise monotonic displacement at simulated 60, 120 and 144 Hz, several backing scales and slow/default/maximum speed. Terrain checks use alpha-derived contacts to check rooting, land intervals, rock contact conflicts and continuity. Occluding silhouettes are permitted. These geometric checks complement rendered review rather than certifying every possible procedural arrangement.

## Paired visual evidence

The same positions and seed were captured on both implementations at 1440 × 900. Each representative image was inspected individually, including the responsive and weather captures. Scenery and carriage share a projected logical raster grid. Source artwork has different native dimensions, but displayed pixel sizes use the same rule.

| Position | Baseline                                      | Refined                                     | Review                                                                                |
| -------- | --------------------------------------------- | ------------------------------------------- | ------------------------------------------------------------------------------------- |
| 0        | [Before](refinement/before/position-0.png)    | [After](refinement/after/position-0.png)    | Taller trees, flower accents and rock-covered foreground rising from below the window |
| 140      | [Before](refinement/before/position-140.png)  | [After](refinement/after/position-140.png)  | Irregular bank contact, green slopes and a broad water opening                        |
| 546      | [Before](refinement/before/position-546.png)  | [After](refinement/after/position-546.png)  | Panoramic lake and connected forested foothills                                       |
| 1000     | [Before](refinement/before/position-1000.png) | [After](refinement/after/position-1000.png) | Foreground spruce framing the shoreline                                               |
| 1250     | [Before](refinement/before/position-1250.png) | [After](refinement/after/position-1250.png) | Snowy massif, forest gaps and reflected bank                                          |
| 2700     | [Before](refinement/before/position-2700.png) | [After](refinement/after/position-2700.png) | Additional green mountain formation and wooded rock shelves                           |

Additional captures: [walnut interior](refinement/after/walnut.png), [portrait](refinement/after/portrait-composed.png), [tablet](refinement/after/tablet-composed.png), [landscape phone](refinement/after/landscape-mobile-composed.png), [night](refinement/after/night.png), [rain](refinement/after/rain.png), [fog](refinement/after/fog.png).

The supplied alpine reference guided green lower slopes, fractured warm rock, small varied flowers, prominent spruce and cool atmospheric depth. The new view is more connected and material-rich than the baseline, although it remains more panoramic and less densely authored than the reference. The walnut seats, projecting sill and narrower seal give the compartment more depth. Daytime pixels were also compared exactly before and after deferring night-buffer allocation. They matched. Final review caught faint seams between carriage slices at fractional display sizes. Shared rounded backing-pixel endpoints removed them.

The finite source library remains recognizable over distance. Cloud and mountain illustrations have some authored texture differences despite a common raster grid. No additional environments were added. [Architecture, art decisions and reference assessment](refinement.md)

## Motion verification

Native canvas recordings preserve actual backing resolution at approximately 60 FPS for 6.5 seconds. The complete local capture set covers 0.5, 8 and 20 m/s, acceleration, braking, stationary motion, laptop DPR 1 and portrait DPR 3. Representative originals are committed:

- [Baseline default speed](refinement/before/default-native.webm)
- [Refined default speed](refinement/after/default-native.webm)
- [Very slow](refinement/after/slow-native.webm)
- [Maximum speed](refinement/after/maximum-native.webm)
- [Portrait](refinement/after/portrait-native.webm)

Recordings were sampled throughout the motion and inspected with consecutive-frame landmark analysis. Mountains, clouds, forest edges, water and foreground were reviewed separately. Connected terrain and trees retain their relative positions. Source dimensions stay fixed as camera offsets change. The software raster backend is specified for cached art to keep rebuilds deterministic across eviction. No backwards motion was found in the tracked mountain region in any of the eight before/after analysed clips.

| 1440 × 900 DPR 2 landmark | Baseline                         | Refined                          |
| ------------------------- | -------------------------------- | -------------------------------- |
| Backing canvas            | 960 × 600                        | 2880 × 1800                      |
| Maximum forward step      | 1 backing pixel = 1.5 CSS pixels | 1 backing pixel = 0.5 CSS pixels |
| Default-speed held deltas | 342 / 388                        | 314 / 389                        |
| Very-slow held deltas     | 386 / 389                        | 384 / 389                        |
| Maximum-speed held deltas | 274 / 388                        | 203 / 389                        |
| Backward deltas           | 0                                | 0                                |

The tracked landmark is at logical x 260, y 150, width 120, height 54. Horizontal luminance profiles are matched over every decoded frame. Mean fitting error is 1.1–7.3 squared grayscale levels, including video compression. New and old mountain compositions differ, so this measures their own temporal consistency rather than an identical source ridge.

The old whole-logical-pixel rounding produced larger, less frequent jumps and fractional enlargement. Shared plane offsets and native backing alignment reduce those steps. Perfectly hard edges still hold at very low speed. Physical 120/144 Hz playback has not been tested. [Raw landmark displacements](refinement/measurements/landmark-motion.json)

## Matched short performance comparison

Both versions used the same Chromium Metal configuration, seed, position, viewport, DPR, 360 requestAnimationFrame intervals and browser-video capture. Audio was off. Frame interval medians were 16.7 ms, with 95th percentiles of 16.7–16.8 ms. All scenarios reported approximately 60 FPS.

| Scenario                                | Baseline main-thread use | Refined main-thread use |
| --------------------------------------- | ------------------------ | ----------------------- |
| Very slow, desktop DPR 2                | 6.64%                    | 2.46%                   |
| Default, desktop DPR 2                  | 6.63%                    | 2.53%                   |
| Maximum, desktop DPR 2                  | 6.50%                    | 2.68%                   |
| Portrait DPR 3                          | 3.61%                    | 2.10%                   |
| Laptop DPR 1                            | 6.72%                    | 2.20%                   |
| Stopped, environmental animation active | 6.62%                    | 2.38%                   |

These are CDP main-thread task durations, not total system CPU. The new water shader transfers work to the GPU. The new native backing also increases memory and graphics work. These results establish lower main-thread cost in the sampled views, without establishing lower total energy use. Cache construction during sustained maximum-speed travel is measured separately below.

The previous 32.46% production measurement used a different graphics configuration. It is retained as historical evidence in [production-smoke.json](production-smoke.json), but the matched rerun above is the appropriate comparison. [Before metrics](refinement/measurements/before-motion.json), [after metrics](refinement/measurements/after-motion.json)

## Matched audio and memory comparison

A separate fresh-browser comparison used Metal, 1440 × 900 DPR 2, 150 warm-up seeks, audio enabled, twelve seconds to reach maximum speed and a twenty-second measurement. Both versions used development builds and the same procedure. There were no recorded browser errors.

| Measure                                                 | Baseline        | Refined balanced |
| ------------------------------------------------------- | --------------- | ---------------- |
| Backing canvas                                          | 960 × 600       | 2880 × 1800      |
| Main-thread use                                         | 13.73%          | 11.15%           |
| CPU across browser processes, as a fraction of one core | 34.96%          | 54.26%           |
| Renderer RSS after warm-up                              | 271.19 MiB      | 485.11 MiB       |
| Renderer RSS after measurement                          | 276.75 MiB      | 412.48 MiB       |
| Collected heap after measurement                        | 7,740,548 bytes | 8,040,436 bytes  |

Main-thread work improved in this comparison, while aggregate browser CPU and memory increased. Native backing renders nine times the pixels. The new cache and water architecture reduce work on the main thread but retain larger surfaces and use the graphics process. This is a motion-quality and resource tradeoff. Overall CPU, energy or memory savings are not claimed. The low graphics preset reduces the backing resolution for users who prefer a smaller workload. [Raw matched measurements](refinement/measurements/memory-comparison.json)

## Foreground endurance and idle

The frozen optimized benchmark completed **3,600.01 seconds** of foreground travel at 20 m/s, 1440 × 900 DPR 2, with audio activated by a real UI gesture. It travelled approximately 71.9 km. Before and after the continuous hour, 150 seeks at 640 m intervals exercised section loading and eviction. The browser and network error list was empty.

| Measure                                 | One-hour result                                                                        |
| --------------------------------------- | -------------------------------------------------------------------------------------- |
| Frame-rate samples                      | 360 samples, all reporting 60 FPS                                                      |
| Mean main-thread utilisation            | 7.44%                                                                                  |
| Mean CPU across the browser's processes | 38.68% of one core                                                                     |
| Resident sections                       | 15–20                                                                                  |
| Decoded artwork                         | 44 shared images                                                                       |
| Selected canvas storage                 | 104.85–126.62 MiB                                                                      |
| Sprite raster cache                     | At most 24 MiB                                                                         |
| Renderer RSS                            | 239.78–545.02 MiB, last sample 366.33 MiB                                              |
| Collected JavaScript heap               | 3,666,136 bytes before, 3,953,100 after the hour, 3,961,384 after the second seek pass |
| Fully still rendering                   | 0 additional frames over 20.01 seconds                                                 |
| Fully still main-thread use             | 0.184%, with audio still enabled                                                       |

These FPS samples represent published one-second bins sampled every ten seconds. They do not supply an individual-frame percentile for the entire hour. Individual RAF intervals were measured in the short comparisons above. Main-thread utilisation varies with the route composition and section construction. The hour result is a broader workload than the short open-view samples.

Renderer RSS peaked early and subsequently fell, while section and raster ownership stayed bounded. The small collected-heap increase does not establish indefinite stability. Native backing surfaces use more memory than the old logical-resolution renderer. Lazy night allocation avoids constructing unused night sections during this daytime run. Night variants were covered by separate browser checks, rather than the endurance run.

[Summary](performance.json), [raw hour measurements](refinement/measurements/endurance.json), [end-of-run capture](refinement/after/endurance.png).

![Frame rate, CPU, memory and section residency throughout the hour](refinement/measurements/endurance.png)

## Reproduce

Use Chromium with GPU access. On macOS these scripts explicitly select Metal. Native recording and motion analysis require FFmpeg and FFprobe. Start the current development server on port 5173. Archive the baseline and serve it on 5174:

```sh
mkdir -p .verification/baseline
git archive 2951d75 src public package.json package-lock.json vite.config.ts tsconfig.json index.html | tar -x -C .verification/baseline
ln -s ../../node_modules .verification/baseline/node_modules
node node_modules/vite/bin/vite.js .verification/baseline --host 127.0.0.1 --port 5174 --strictPort
```

In another terminal:

```sh
node scripts/capture-refinement.mjs
node scripts/record-native-motion.mjs before
node scripts/record-native-motion.mjs after
node scripts/analyse-motion.mjs
node scripts/verify-motion.mjs before
node scripts/verify-motion.mjs after
node scripts/compare-renderer-memory.mjs
```

For sustained testing, build the explicit benchmark mode, which exposes inspection metrics without development-server activity. Ordinary production builds omit that interface.

```sh
npx vite build --mode benchmark --outDir .verification/benchmark-dist
npm run preview -- --host 127.0.0.1 --port 4277 --strictPort --outDir .verification/benchmark-dist
# In another terminal, with other browser verification stopped:
node scripts/endurance-journey.mjs 3600
```

Outputs are under `.verification/refinement/`. The raw endurance file includes per-sample main-thread work, browser-process CPU, renderer RSS, JavaScript heap, selected canvas bytes and cache counts. Canvas byte estimates exclude the main canvas, carriage, decoded originals, WebGL driver storage and browser compositor copies. They must not be read as total process memory.

## Limits

Image-space water reflections and inlet perspective remain approximate. Foliage wind changes small interior highlights while keeping trunks and silhouettes fixed. Daytime received the most review. Software graphics use reduced resolution and less detailed water, and consume more main-thread work than Metal. Physical phones, Safari, Firefox and physical high-refresh playback remain unverified. No multi-hour stability or total energy saving is claimed.
