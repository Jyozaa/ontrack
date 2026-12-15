# Compartment and alpine scenery refinement

> Historical report for the implementation ending at `0546bfc`. See [the window view refinement](window-view-refinement.md) for the current carriage and landscape.

Implemented on `pixel-art` from reviewed commit `18e4d94c7deec0ff9a97da5c4f39fffba012bde0`. The remote was fetched before work; it contained no newer implementation. Verification took place on 15 December 2026, Asia/Jakarta, on an Apple M2 Pro MacBook with 16 GiB unified memory and macOS 27.2.1, using the installed Playwright Chromium. This report supersedes the earlier walnut-carriage report. No additional biome, productivity feature, dependency or paid runtime service was introduced.

![Final compartment and alpine view](compartment/after/position-0.png)

## References and visual direction

The named `ref.webp` was absent from the repository and supplied project directory. The available `ref.png` in `/Users/joe/Downloads/pixel_ontrack/` was opened and inspected directly as the primary artistic reference, together with `ref2.png`. Its useful qualities are broad snow planes, irregular rock shapes, dense forest masses, blue atmospheric depth, bright grass and quiet reflective water. New original artwork was prepared specifically for these material relationships.

The official [On Track Steam page](https://store.steampowered.com/app/2836290/On_Track/) and available official trailer imagery were revisited for a fixed passenger viewpoint, peripheral seating, a landscape-dominant aperture and calm pacing. The locally available Paper Boats source in `/Users/joe/Downloads/paper/src/render/` was inspected for world-coordinate anchoring, restrained animation clocks and horizontally stretched water variation. No reference pixels, proprietary interface or exact composition were copied.

The comparison led to retaining the strong snowy massifs, varying their arrangement, connecting them with green valleys and using clustered planting rather than filling every gap. The carriage now uses quiet smoked oak, muted woven upholstery and restrained brass. Every sprite first uses the same logical art grid, then projects onto native backing pixels. Mountains, firs, plants, furniture and joinery therefore have a shared effective pixel density despite different source-sheet resolutions.

## Confirmed faults and corrections

| Observed problem                      | Cause and implemented correction                                                                                                                                                                                                                                                                                                                                                                  |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Abrupt vertical and flat-bottom banks | The previous `terrain-1/2` actually contained slab-shaped grass edges. Transparent padding could not fix those silhouettes. Original irregular rubble formations replace them. Alpha-derived support points lower each rigid formation into the highest necessary local ground contact. Silhouette validation rejects long straight side/base runs.                                               |
| Fine section-boundary differences     | Scaling a sprite while clipping it to separate canvases let nearest-neighbour sampling depend on the clipped rectangle, even with integer destination dimensions. Whole logical sprites now project once to native size and stamp 1:1 into sections. Padded sections composite only their core. Native integer-column ground masks eliminate a second source of antialiased boundary differences. |
| Flat forest image bases               | Forest groups are rooted beneath the local maximum bank edge and clipped to the shared bank profile. A continuous textured grass lip covers their bases.                                                                                                                                                                                                                                          |
| Thin water/land discrepancies         | The old 128-point interpolated water bank differed from rasterised terrain. Both now use the same stepped world-column shoreline. Near water extends two logical pixels beneath opaque land. Reflections still sample the actual composed scene.                                                                                                                                                  |
| Unequal sofa proportions              | The old five-strip layout assigned different stretch factors to left/right interior regions. One seat geometry now supplies identical dimensions and symmetrical positions. Portrait uses one shared uniform scale; trim and panels adapt separately.                                                                                                                                             |
| Reddish, flattened interior           | A single walnut overlay mixed furniture and architectural surfaces. Separate original material sprites now form wall, header, jambs, layered reveal, sill, recessed panels, latch and seats. Plain spans repeat; endcaps and panel corners retain their authored dimensions.                                                                                                                      |
| Window resembles a cutout             | A shared stair-step aperture now defines the exterior opening, nested wood reveal and weather clip. Dark-to-light wood planes give physical depth without a black outline or blurred halo. The exterior renders continuously beneath the frame.                                                                                                                                                   |
| Rare, simple birds                    | A bounded deterministic event schedule and five authored wing frames replace the previous infrequent marks. Two depth planes, member phases, short glides and smoothly reduced rain/twilight activity provide variation.                                                                                                                                                                          |
| Mechanical vegetation distribution    | Regional clusters, small flower patches, rare red flowers and broader rock reservations replace uniform scattering. Selected rooted herbs bend very slightly with independent phases. Mountains, rocks and entire trees remain rigid.                                                                                                                                                             |

The renderer retains the earlier native backing resolution, floating-point simulation and single camera transform per depth plane. This pass does not claim the earlier logical-to-native camera improvement again. It corrects clipping-dependent sampling and mask alignment while preserving that motion architecture.

## Interior construction and palette

`scene/compartment.ts` computes the layout in native pixels once per resize. Both seats retain the same 230:238 source aspect, height, width and symmetrical crop. `scene/carriage.ts` composes independently authored parts into a cached frame. Rail endcaps are fixed, plain grain repeats, and recessed panels use fixed corners with repeated straight mouldings and centres. The brass latch retains its own aspect and is placed clear of the right seat. The frame cache updates for size, lighting, reading light or open-window state.

| Material         | Selected ramp                                     |
| ---------------- | ------------------------------------------------- |
| Smoked oak       | `#302820` `#46392E` `#67523E` `#92775C` `#B9A48A` |
| Taupe upholstery | `#716453` `#8E806C` `#AB9C85` `#C7B89F` `#D8C9B0` |
| Antique brass    | `#665337` `#9F8350` `#C6AB72`                     |

Wood, fabric, brass and landscape have separate night remapping. The reading light is restricted to interior alpha. Seat geometry is mirrored, with restrained directional illumination applied in compartment coordinates. Rain is clipped to the same native aperture before foreground furniture is composited. Optional existing minute carriage sway remains available; with sway disabled the interior is pixel-stationary during travel.

Artwork sources, exact prompts, editable bird matrices and preparation details are documented in [assets.md](assets.md). Aseprite's configured executable was unavailable, so the bird strip was exported from original editable pixel matrices with the existing Sharp dependency. The runtime catalogue is 51 PNGs, 2,334,659 bytes, down from 2,517,038 bytes in the reviewed base.

## Birds and restrained movement

The first event starts 5–10 seconds after the simulation begins, with a short approach from outside the window. Later event starts average 30 seconds apart, with occasional close groups and longer quiet gaps. Each lasts 9–13 seconds and contains 1–6 birds. Across 60 seeded one-hour simulations, the unit tests check a restrained 25–44% event occupancy; actual visible occupancy is lower because of approach and occlusion. The measured normal journey below records on-screen bird presence separately.

Five 16 × 12 source poses form an eight-step wing cycle. Each member has its own phase, small formation variation and glide interval. Distant birds pass behind the nearer hill plane; near birds remain behind foreground scenery and the carriage. Twilight fades activity, night suppresses it, and heavy rain admits far fewer events. Reduced motion disables birds and herb movement. Scheduling examines at most five event candidates, with no growing timeline or wildlife simulation.

Clouds retain slow motion. Water remains horizontally calm, with limited reflection variation. Only a small subset of nearby flowers, ferns and reeds bends around fixed roots. There are no whole-tree oscillations or deforming mountain silhouettes.

## Matching screenshots and detailed crops

Fresh baseline captures were taken from `18e4d94` with seed 42, fixed daytime, zero train speed, reduced motion and the same viewport settings. All six position images matched the existing committed `docs/refinement/after/position-*.png` byte-for-byte. Those files are linked directly to avoid duplicate baseline assets. Final images use the same settings.

| Scene                                        | Reviewed base                                | Final                                        |
| -------------------------------------------- | -------------------------------------------- | -------------------------------------------- |
| Complete compartment and vegetation, 0 m     | [Before](refinement/after/position-0.png)    | [After](compartment/after/position-0.png)    |
| Old terrain cutoff location, 140 m           | [Before](refinement/after/position-140.png)  | [After](compartment/after/position-140.png)  |
| Open lake and mountain range, 546 m          | [Before](refinement/after/position-546.png)  | [After](compartment/after/position-546.png)  |
| Forest transition, 1000 m                    | [Before](refinement/after/position-1000.png) | [After](compartment/after/position-1000.png) |
| Dense foreground, 1250 m                     | [Before](refinement/after/position-1250.png) | [After](compartment/after/position-1250.png) |
| Later mountain/shoreline arrangement, 2700 m | [Before](refinement/after/position-2700.png) | [After](compartment/after/position-2700.png) |

Responsive captures: [1920 × 1080](compartment/after/wide.png), [1440 × 900](compartment/after/position-0.png), [1366 × 768](compartment/after/narrow.png), [1280 × 800](compartment/after/laptop.png), [820 × 1180 tablet](compartment/after/tablet.png), [390 × 844 portrait](compartment/after/portrait.png). Lighting/weather: [night with reading light](compartment/after/night.png), [rain](compartment/after/rain.png), [normal-travel birds](compartment/after/birds.png).

Magnified evidence: [upper left](compartment/crops/upper-left.png), [upper right](compartment/crops/upper-right.png), [left edge](compartment/crops/left-edge.png), [right edge](compartment/crops/right-edge.png), [sill](compartment/crops/sill.png), [panel junction](compartment/crops/panel-junction.png), [both seats](compartment/crops/seats.png), [water contact](compartment/crops/water-contact.png), [terrain before](compartment/crops/terrain-before.png), [terrain after](compartment/crops/terrain-after.png). Fractional/native corner crops: [DPR 1.25](compartment/crops/dpr125-corner.png), [1.5](compartment/crops/dpr150-corner.png), [2](compartment/crops/dpr200-corner.png), [3](compartment/crops/dpr300-corner.png). [Display measurements](compartment/measurements/display-matrix.json) retain actual backing sizes.

All six positions, responsive views, night/rain and detail crops were visually inspected. The slab ends are gone, seat proportions match, the reveal is continuous, and wood/fabric retain fine illustrated texture. Forest masses and grass patches feel less evenly distributed. Snowy formations retain their strongest shapes. The remaining recognisable sprite repetition and layered perspective are described below.

## Motion evidence

Eight native 60 FPS recordings per build cover 0, 0.5, 8 and 20 m/s, acceleration, braking, laptop DPR 1 and portrait DPR 3. The four trackable steady-travel clips per build show **zero backward mountain frames** and a **maximum one-native-pixel forward step** in both builds. At desktop DPR 2 that is half a CSS pixel. Very slow hard-edged art necessarily holds between steps. Raw displacement fits, held-frame counts and fit error remain in [landmark-motion.json](compartment/measurements/landmark-motion.json).

The native maximum-speed mountain strip was also inspected across eight consecutive frames, and motion scenario overviews covered acceleration, braking, rest and responsive layouts. No silhouette deformation or torn section edge was observed in those checks.

Compact recordings: [reviewed-base default travel](compartment/motion/before-default.webm), [final default travel](compartment/motion/after-default.webm), and [three minutes of final normal-speed travel](compartment/motion/journey.webm). The native short clips preserve 2880 × 1800 backing dimensions; the long composition/bird review is reduced to 960 × 600 and is not used for one-pixel displacement claims. All raw recordings remain ignored.

The regression suite compares the bottom interior pixels across moving frames with sway disabled. Its SHA-256 signatures are identical while world position increases. Exact cached-versus-unclipped comparisons cover five scenery layers, two seeds and three fractional backing scales. All 30 cases have zero differing RGBA bytes at the boundary, with no tolerance allowance.

## Checks and measurements

| Check                        | Result                                                                                                   |
| ---------------------------- | -------------------------------------------------------------------------------------------------------- |
| ESLint and strict TypeScript | Passed                                                                                                   |
| Vitest                       | 52 tests across nine files passed                                                                        |
| Metal browser checks         | Clean complete run: all 17 tests passed in 58.8 seconds                                                  |
| Software browser checks      | Clean complete run: all 17 tests passed in 1.6 minutes                                                   |
| Seam regression              | 30 daylight layer/seed/scale comparisons, zero differing RGBA bytes                                      |
| Interior geometry            | 40 viewport/DPR combinations, equal seats, preserved aspect and symmetry, valid dimensions               |
| Responsive browser checks    | Six supported sizes, covered corners, matching canvas aspect; additional DPR 1.25, 1.5, 2 and 3 captures |
| Asset validation             | 51 PNGs, 2,334,659 bytes; alpha and natural terrain silhouette checks passed                             |
| World validation             | 100 seeds, 10,000 section comparisons, 117,070 plants and 80,000 water samples passed                    |
| Art rebuild                  | All 51 PNGs and contact metadata reproduced byte-for-byte                                                |
| Production build             | Passed; JS 311.16 kB / gzip 99.28 kB, CSS 18.35 kB / gzip 4.75 kB                                        |

The starting build passed lint, TypeScript, 48 unit tests, asset and world validation. Its first browser run had a loading-interception timeout; the isolated rerun passed without changing assertions. An intermediate final software run collided with another Playwright process deleting its trace directory. The clean sequential 17-test run passed. A profiling-script page-evaluation scope error was corrected before the saved comparison runs; it did not require an application change.

Both builds completed a 180.002-second journey at the same 1440 × 900 CSS viewport, DPR 2, with the WebGL water path and audio enabled. After startup, the normal one-second engine samples report 60 FPS, apart from the capture interruption explained below. Each build then completed both 200-seek passes and returned to the starting view without errors.

| Measurement                             |                Reviewed base `18e4d94` |                                  Final |
| --------------------------------------- | -------------------------------------: | -------------------------------------: |
| RAF interval median / p95 / p99         |                  16.7 / 16.7 / 16.8 ms |                  16.7 / 16.8 / 16.8 ms |
| Largest recorded RAF interval           |                                16.8 ms |         250 ms during bird PNG capture |
| Main-thread task time, median / p95     |                          2.42% / 3.42% |                          2.63% / 4.93% |
| All browser processes CPU, median       |                                 64.98% |                                 64.05% |
| Renderer RSS, median / peak             |                      350.0 / 394.4 MiB |                      368.0 / 511.8 MiB |
| GC JS heap, initial / after travel      |                        7.27 / 7.78 MiB |                        7.31 / 7.94 MiB |
| GC JS heap, after seek pass 1 / 2       |                        7.89 / 7.92 MiB |                        8.00 / 8.03 MiB |
| Maximum resident sections               |                                     20 |                                     20 |
| Logical raster cache peak               |                              24.00 MiB |                              24.00 MiB |
| New native projection cache peak        |                                 Absent |            31.98 MiB, capped at 32 MiB |
| Tracked scenery/palette canvas peak     |                             126.62 MiB |                             127.52 MiB |
| Fully still idle, ten seconds           | 0 extra frames, 0.48% main-thread time | 0 extra frames, 0.47% main-thread time |
| Page, console and failed-request errors |                                      0 |                                      0 |

CPU percentages use one fully occupied logical CPU as 100%. RSS is renderer process memory, not total unified/GPU memory. Canvas counters exclude the screen, carriage buffer and some browser/driver allocations. Video encoding is active in both recorded comparisons, so the browser CPU figures are not measurements of unattended playback without recording. Small CPU differences are within harness noise. The explicit memory tradeoff is the additional native projection cache; the streaming and repeated-return measurements show bounded residency, not a claim that a three-minute run proves indefinite operation.

The final recorded run takes an extra full-resolution PNG when its first bird is counted. This happened at 9.05 seconds, followed by a 46 FPS one-second engine sample at 10.40 seconds and the 250 ms RAF outlier. All later samples returned to 60 FPS. The baseline has no bird counter, so that extra PNG did not occur there. The outlier remains in the raw results. An uninterrupted pacing check without screenshots, recording or GC during measurement is reported immediately below to separate normal pacing from capture overhead.

The separate 45.003-second uninterrupted check recorded 2,701 RAF intervals: median 16.7 ms, p95 16.7 ms, p99 16.8 ms and maximum 16.8 ms, with no intervals above 25 ms. This supports capture overhead as the source of the earlier outlier, without erasing it from the recorded comparison. See [the uninterrupted pacing result](compartment/measurements/pacing-uninterrupted.json).

The normal final journey contains **six distinct sampled bird passages**, first counted at **9.05 seconds**, and birds in **33.5% of one-second samples**. This is an on-canvas counter; frame and landscape occlusion can hide part of a passage. The long recording also shows the six-member flock around 136–140 seconds, with separate wing poses and stable furniture. The linked bird still is extracted from 136.5 seconds of the actual normal-speed recording, rather than a staged event.

[Comparison summary](compartment/measurements/performance.json), [raw baseline samples](compartment/measurements/performance-before.json) and [raw final samples](compartment/measurements/performance-after.json) retain the measurements. The production JS grows from 299.33 kB / gzip 95.34 kB to 311.16 kB / gzip 99.28 kB. Runtime PNG payload falls by about 7.2%.

## Reproduction

```sh
npm ci
npm run lint
npm run typecheck
npm test
npm run assets:validate
npm run validate:world
npm run test:e2e
ONTRACK_SOFTWARE_RENDERING=1 npm run test:e2e
npm run build
```

Run the working tree on port 5173. Archive `18e4d94` into an ignored directory, link its `node_modules` to the installed dependencies, and serve it on 5175. Capture and motion scripts use development builds because the inspection interface is absent in production.

```sh
node scripts/capture-compartment.mjs before
node scripts/capture-compartment.mjs after
ONTRACK_RENDER_URL=http://127.0.0.1:5175 ONTRACK_RECORD_DIR=.verification/compartment/motion/before node scripts/record-native-motion.mjs before
ONTRACK_RENDER_URL=http://127.0.0.1:5173 ONTRACK_RECORD_DIR=.verification/compartment/motion/after node scripts/record-native-motion.mjs after
ONTRACK_RECORD_ROOT=.verification/compartment/motion node scripts/analyse-motion.mjs
node scripts/profile-compartment.mjs before 180
node scripts/profile-compartment.mjs after 180
node scripts/check-frame-pacing.mjs 45
```

Run benchmarks sequentially without concurrent tests or video encoding. Profiling records a continuous default-speed journey with audio enabled, then two 200-seek streaming passes up to 127.36 km, a return to the starting position, garbage collection and ten idle seconds. It collects frame-interval histograms, main-thread task time, browser-process CPU time, renderer RSS, JS heap and cache metrics. Browser video encoding and development tooling are included in these measurements. They are a comparison under this harness, not an energy measurement or a prediction for every device.

## Remaining limits and self-critique

- The finite mountain and tree library becomes recognisable on a long journey. Composition is more varied, but this remains an illustrated layered environment with image-space reflections, rather than a fully volumetric landscape.
- Very slow hard pixel motion has held frames. No backward landmark motion was measured in the analysed clips, but every possible seed, camera position and display was not certified.
- Native projection deliberately adds a separate bounded 32 MiB cache to remove clipping-dependent resampling. Section and raster metrics do not include every driver/GPU allocation. Process RSS is broader and noisier.
- The current build receives the continuous journey and accelerated resource checks reported here. The earlier one-hour result in historical documentation belongs to `18e4d94`, not this build. Long unattended operation beyond the present run was not independently repeated.
- Canvas water recovery preserves readability and feature operation but has coarser segmented reflections than the WebGL path.
- Viewports and DPRs were emulated in Chromium on this Mac. Physical phones, Safari, Firefox and physical 120/144 Hz displays were not tested. Existing simulated high-refresh timing tests remain useful but do not replace physical display testing.
- The target `ref.webp` was unavailable. Artistic comparison used the actual supplied `ref.png`. This remains a subjective visual assessment, supported by uncropped full-view captures and detailed native-pixel evidence.
