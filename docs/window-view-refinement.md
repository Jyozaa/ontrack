# Window view refinement

This report covers `c93340e`. The [current lighting and texture report](sunlight.md) covers the subsequent artwork and rendering changes.

![Chestnut carriage above the open alpine lake](window-view/after/position-0.png)

This pass starts from `0546bfc` on `pixel-art`. It replaces the pale seating and stacked window trim with a deep chestnut window recess and two russet sofas facing each other. The lake now continues below the sill. Forests, meadows and the mountains carry the depth of the scene.

## Visual research and baseline

I inspected the [official Steam screenshots and trailer](https://store.steampowered.com/app/2836290/On_Track/), including views of open valleys, lakes, close trees and evening light. The reference is stylised 3D. The useful visual ideas were the shaded face inside the window, lit edges on the cushions, the contrast of warm furniture and cool daylight, and breaks between dense scenery. Ontrack uses those principles with original pixel artwork and its existing alpine route.

I relaunched the reviewed commit and captured eight positions using seed 42 and the same viewport and lighting controls used for the final comparison. At the starting location a close spruce and grassy bank interrupt the lake and throw the depth balance forward. The flat grey-beige fabric reads at nearly the same brightness across the cushion and back. Straight wooden bands stack around the opening while the corner curvature changes by band. Separate examination of the source sprites showed the pale fabric ramp, cramped placement and repetitive texture independently from the exterior. At 1,250 m, similarly weighted ranges and frequently spaced tree groups made the composition feel assembled.

## Compartment

The new window uses a single painted recess. The dark underside of the header curves into the two inner walls, with daylight catching the edges next to the glass. The angled grain at the lower corners joins the broad sunlit top of the sill. Its projecting lip casts a contact shadow onto the boards below. The thin, dark seal follows the glass. These different planes give the opening depth in a 2D illustration. The brass latch sits at the centre of the lip.

The first seat design still presented two padded backs to the viewer. I replaced it with a side view. The tall outer back turns down into a padded cushion, with one continuous piping seam and a shaded timber plinth. The rolled cushion ends point towards one another across the carriage. The upholstery ranges from `#4B2223` in the seams through `#98503E` on the fabric to `#C28C69` on the crown. The adjacent boards use warm chestnut tones from `#2B1C19` through `#61412D` to `#A16B43`. Daylight is painted into the materials. The optional reading light and night palette remain available.

In the first portrait preview, the side returns occupied almost half the width. Their corner sections now have a width cap of 18% per side, independent of their height. The straight sections each use one continuous source span. The renderer measures the transparent opening from the fitted artwork and shares that geometry with the rain and glass effects. The cached compartment moves in whole backing pixels with sway enabled.

## Texture and grain

I compared the same tree group with nearest sampling, strong diffusion and a lighter blend. The first left scattered bright points in the branches. The strong version lost the fir silhouettes. The final renderer averages fine detail when shrinking a source to the common logical grid. It mixes 70% of that image with 30% of a copy blurred by 0.9 logical pixels. This happens once per cached scenery raster. Nearest projection preserves the resulting pixel grid at each display scale. The upholstery and window receive a half-pixel blur during asset preparation before the alpha edge is cut. The repeating grass sample is softened before its edges are mirrored.

A fixed 192 × 192 grain texture adds faint light and dark specks across the scene at up to 7/255 opacity. This texture stays still during travel, appears in postcards and leaves the controls clear. No animation or per-frame random values are needed. This preserves the russet and chestnut colours while softening the small transitions in the cloth, timber and landscape.

## Alps and water

The immediate near-bank drawing and its section buffers were removed. The lake uses a single shoreline profile at the opposite bank and carries subdued, warped reflections down to the sill. Existing sky, mountain, hill and shore camera rates still separate depth. Occasional birds move on both of their existing depth planes. The shore remains connected to the reflection mask, with natural banks and rock groups visible at middle distance.

New artwork adds a wide snow saddle and two asymmetric meadow profiles. They create open grass slopes, shallow hollows and gently uneven crests. Regional forest density and bank shape vary together. Trees are grouped with open gaps. Bright repeated stone shapes in the grass underlay were replaced with a quiet mirrored swatch extracted from the new valley. Cool air colours are applied by distance to the static mountain and hill tiles. The nearest ranges retain colour and detail, the far silhouettes carry lighter values, and sage meadows bridge the cool hills and blue-green water. The lake reflects the same softened scenery.

The first day capture showed repeated snow profiles in one aperture and visible green tile motifs behind the meadow. A second pass assigned different art to the adjacent peak cells and the distant range plane, added the second meadow and replaced the grass swatch. The later comparisons include the valley at 1,250 m, the rounded middle hills at 2,700 m, the forested bay at 4,800 m and the rockier shore at 8,100 m. All are still part of the same alpine route.

[Artwork provenance and reproduction](assets.md) describes the new source files and pixel preparation.

## Before and after

These are the original viewport captures at 1440 × 900, DPR 1, fixed clear daylight, seed 42 and the listed journey positions. The first six freshly captured baseline stills matched the previous report's files byte for byte, so the table links those existing files.

| Position and view                    | Before                                         | After                                        |
| ------------------------------------ | ---------------------------------------------- | -------------------------------------------- |
| 0 m, valley and open lake            | [Before](compartment/after/position-0.png)     | [After](window-view/after/position-0.png)    |
| 140 m, shoreline transition          | [Before](compartment/after/position-140.png)   | [After](window-view/after/position-140.png)  |
| 546 m, open water                    | [Before](compartment/after/position-546.png)   | [After](window-view/after/position-546.png)  |
| 1,000 m, mountain transition         | [Before](compartment/after/position-1000.png)  | [After](window-view/after/position-1000.png) |
| 1,250 m, open meadow                 | [Before](compartment/after/position-1250.png)  | [After](window-view/after/position-1250.png) |
| 2,700 m, rounded middle hills        | [Before](compartment/after/position-2700.png)  | [After](window-view/after/position-2700.png) |
| 4,800 m, forested bay                | [Before](window-view/before/position-4800.png) | [After](window-view/after/position-4800.png) |
| 8,100 m, rocky shore and snow saddle | [Before](window-view/before/position-8100.png) | [After](window-view/after/position-8100.png) |

Responsive views include [1920 × 1080](window-view/after/wide.png), [1366 × 768](window-view/after/narrow.png), [1280 × 800](window-view/after/laptop.png), [820 × 1180 tablet](window-view/after/tablet.png) and [390 × 844 portrait](window-view/after/portrait.png). Weather views include [night with reading light](window-view/after/night.png) and [rain](window-view/after/rain.png).

Native backing-pixel crops show the [window corner](window-view/crops/corner.png), [sill and latch](window-view/crops/sill.png), [seat cushion and plinth](window-view/crops/seat.png), [bank and reflection contact](window-view/crops/shore.png) and [corner at fractional DPR](window-view/crops/fractional-corner.png). The [display matrix](window-view/measurements/display-matrix.json) includes DPR 1.25, 1.5, 2 and 3. Tests also cover geometry at DPR 1.

## Verification

Tests and measurements ran on an Apple M2 Pro with 16 GiB unified memory using Playwright Chromium on macOS. ESLint, TypeScript and the production build passed. The production JS is 309.09 kB, or 98.64 kB gzip. All 52 unit tests passed. All 19 browser tests passed twice, in 1.1 minutes on Metal and 1.4 minutes on the software graphics path.

The seam check compares four visible layers at three fractional scales and two seeds. All 24 layer cases reproduced identical RGBA bytes at the section boundary. The resize check covers six viewport sizes. The geometry checks cover 40 viewport/DPR combinations. A new side-profile test samples the outer back, open space and projecting cushion against both mirrored seats. The interior is pixel-stationary while the camera travels with sway disabled. A water regression checks that the lake renders all the way through the former near-bank region at four offsets on both graphics paths. The suite also exercises journey controls, asset loading failure and recovery, daylight, night, rain, the reading light, audio, timers, persistence and idle rendering.

All 52 PNGs and metadata reproduced byte for byte from source sheets. The runtime PNGs total 2,515,913 bytes. World validation checked 100 seeds, 10,000 section comparisons, 105,003 plants and 80,000 water points. Its world data also covers the older shoreline generator, while the browser seam checks exercise the four layers now displayed.

### Performance comparison

The paired 120-second samples used the same 1440 × 900 viewport, DPR 2, normal 8 m/s speed, WebGL water, audio, browser recording and 400 subsequent streaming seeks. They were run sequentially on the same host while the separate endurance journey was active. The baseline also overlapped brief capture and build work. These are shared-machine observations. CPU percentages represent one full logical CPU as 100%. Renderer RSS includes memory outside the application's cache counters, and the video encoder contributes CPU work.

| Measurement                                      |        Reviewed build |         Refined build |
| ------------------------------------------------ | --------------------: | --------------------: |
| RAF median / p95 / p99                           | 16.7 / 16.7 / 16.8 ms | 16.7 / 16.8 / 16.8 ms |
| Maximum RAF interval                             |               33.3 ms |               33.4 ms |
| Median main-thread task time                     |                 2.96% |                 2.49% |
| Median CPU across the measured browser processes |                69.73% |                62.70% |
| Renderer RSS, median / peak                      |   248.98 / 444.48 MiB |   427.23 / 476.50 MiB |
| Maximum resident scenery sections                |                    20 |                    16 |
| Peak tracked scenery/palette canvases            |            127.52 MiB |             78.29 MiB |
| Peak native projection cache                     |             31.98 MiB |             31.92 MiB |
| GC heap after seek pass 1 / 2                    |       8.07 / 8.12 MiB |       8.02 / 8.05 MiB |
| Extra rendered frames during idle                |                     0 |                     0 |
| Page, console and request errors                 |                     0 |                     0 |

Whole-process memory varied between runs. The sequential recordings showed a higher renderer RSS in the final build. To check that result, I ran both versions simultaneously in separate Chromium processes for [75 seconds without video encoding](window-view/measurements/paired-rss.json). Both used the same viewport, DPR, seed, speed and audio settings as above. I sampled each renderer once per second. The baseline median and peak were 419.78 and 461.86 MiB. The final build measured 320.61 and 372.69 MiB. The two tests differ in both timing and recording load, so they cannot establish a consistent change in total process memory.

The smaller tracked canvas footprint follows from eliminating the close-bank section buffers and keeping a single-column sky ramp. The logical and native sprite caches still enforce their existing size caps. The sky is constant across each scanline, so expanding a one-column ramp preserves the original detail. The static PNG payload is about 181 kB larger from the new art, while the browser production JS is about 2.1 kB smaller.

[Summary](window-view/measurements/performance.json), [baseline samples](window-view/measurements/performance-before.json), [refined samples](window-view/measurements/performance-after.json), and [26 seconds of actual travel](window-view/journey.mp4) are included. I inspected six frames from the silent, compressed recording to check the moving shoreline and steady carriage. The 25 fps clip is for visual review. Frame timings come from requestAnimationFrame.

### Extended journeys

The [first endurance test](window-view/measurements/endurance-first-pass.json) ran for 1,800.011 seconds and covered 35.88 km at a target of 20 m/s. This tested the newly opened lake and four scenery planes before the final seat, window and texture revisions. Of 180 ten-second samples, 169 reported 60 fps, eight reported 59 and three reported 57. Peak renderer RSS was 401.09 MiB and the maximum resident section count was 16. It logged no errors or extra frames during the 20-second idle check. Some browser tests and recordings ran at the same time.

I repeated the [endurance test on the final build](window-view/measurements/endurance.json) for 390.007 seconds with audio enabled and 150 seeks on each side of the timed journey. The [final view at 7.67 km](window-view/after/extended-journey.png) is scaled from DPR 2 to the display size. Of 39 ten-second samples, 38 reported 60 fps and one reported 57. Renderer RSS had a median of 298.53 MiB and a peak of 481.39 MiB. The garbage-collected JS heap measured 7.70 MiB before travel, 7.87 MiB after travel and 7.96 MiB after the return seeks. Resident sections peaked at 16. No errors occurred and the renderer added no frames during 20 seconds of idle time.

## Remaining limits

The route uses a finite library of reusable illustrations. Particularly long rides will reveal familiar mountain and grove silhouettes. The software Canvas path has less detailed reflections than WebGL. A portrait screen sees a deliberately narrower horizontal slice of the same world. Physical phones, Safari and Firefox were outside this test environment. Canvas filter support can affect fine texture in other browsers.

## Reproduce the captures and benchmarks

Run the latest tree on 5173 and serve an archived copy of `0546bfc` on 5175 with the same Node modules. These commands use a development build, where the inspection interface is available.

```sh
ONTRACK_CAPTURE_ROOT=.verification/window-view ONTRACK_CAPTURE_POSITIONS=0,140,546,1000,1250,2700,4800,8100 node scripts/capture-compartment.mjs before
ONTRACK_CAPTURE_ROOT=.verification/window-view ONTRACK_CAPTURE_POSITIONS=0,140,546,1000,1250,2700,4800,8100 node scripts/capture-compartment.mjs after
ONTRACK_RENDER_URL=http://127.0.0.1:5173 ONTRACK_ENDURANCE_DIR=.verification/window-view/endurance node scripts/endurance-journey.mjs 390
ONTRACK_PROFILE_ROOT=.verification/window-view/profile ONTRACK_SNAPSHOT_BIRDS=0 node scripts/profile-compartment.mjs before 120
ONTRACK_PROFILE_ROOT=.verification/window-view/profile ONTRACK_SNAPSHOT_BIRDS=0 node scripts/profile-compartment.mjs after 120
```
