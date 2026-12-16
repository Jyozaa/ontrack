# The alpine carriage

![The rendered carriage at the start of the journey](alpine/position-0.webp)

[Watch the journey](alpine/journey.mp4) · [Original concept](../art/alpine-journey/concept.png) · [Art preparation](assets.md) · [Renderer](design.md)

## What changed in the view

I fetched `origin/pixel-art` and checked the tip before starting. The baseline was [567370d](https://github.com/Jyozaa/ontrack/commit/567370d3bd4a00a092abdfdfa91a7d3d0132b478). At the first bend the green in the lake nearly matched the hills. Their long, inverted shapes made it hard to tell how far away the bank was. Distant rock carried as much fine contrast as the trees. The orange return around the window was brighter than the snow. On a phone, most of the seat backs disappeared and a flat wine-coloured wall occupied the lower view.

The starting point for the new work was a single full illustration. The important relationship was between three areas of colour. Dark red upholstery holds the lower corners, a brown frame directs the eye to the light, and the cool lake leaves breathing room around the wooded shore. I kept the opposite bank as the nearest land and left the space between the seats empty. At normal viewing size the window should read first and the joinery second.

These are browser captures. Each pair uses seed 42, a stopped train, fixed time, reduced motion and immersive mode at DPR 1. Daylight is 14:30. The desktop is 1440 × 900 and the phone viewport is 390 × 844. Open a frame for the lossless version.

| Scene | Before | After |
| --- | --- | --- |
| Departure | ![Old opening](alpine/before-position-0.webp) | ![New opening](alpine/position-0.webp) |
| 1,250 m | ![Old valley](alpine/before-position-1250.webp) | ![New valley](alpine/position-1250.webp) |
| Rain at departure | ![Old rain](alpine/before-rain.webp) | ![New rain](alpine/rain.webp) |
| 17:30 at departure | ![Old evening](alpine/before-dusk.webp) | ![New evening](alpine/dusk.webp) |
| Midnight at departure | ![Old night](alpine/before-night.webp) | ![New night](alpine/night.webp) |
| Portrait at departure | ![Old portrait](alpine/before-portrait.webp) | ![New portrait](alpine/portrait.webp) |

## From a complete illustration to moving layers

I reviewed the supplied contact sheet, individual images and sampled animation frames. After comparing the full concept to those studies I used the concept to guide nine original production sheets. The concept is kept for review. The running app composes the moving scene from separate assets. The supplied images stay outside Git and the build. The links below follow the pack's credits. Repost attributions are unverified.

- The [mountain study](https://thuvien.org/wallpapers/desktop/67248) and [Philipp A. Urlich's landscape](https://www.urlich.art/projects/zOWqld) showed how a few connected, uneven steps of colour can suggest a long ridge. The [atmospheric perspective study by SLYNYRD](https://www.slynyrd.com/blog/2018/11/16/pixelblog-11-landscape-pixeling) informed the quieter blue intervals between the forest, high rock and snow.
- The [summer lake](https://backiee.com/wallpaper/dreamy-summer-mountain-lake/357811), [open valley](https://wallpapersafari.com/w/tA5vpb), [meadow](https://theanimegallery.com/image/ltN8G2r2Z2RVGWFMkpgk/anime-background-wallpaper-2) and [Yaieyana's countryside](https://www.fiverr.com/yaieyana/draw-anime-illustration-art-style-for-pfp-oc-design-or-vtuber-background-fanart) helped balance large lit cloud tops against quiet stretches of sky. Small banks of vapour recede towards the pass.
- The [railway interior study](https://www.pinterest.com/pin/449867450259409771/) and Idyllic mood studies of [seating](https://us.idyllic.app/gen/pixel-art-train-cabin-361635), [wood joints](https://us.idyllic.app/idea/gZjCC_FJSeG_F7Mr_DFw0Q) and [side light](https://us.idyllic.app/idea/vVY76U_1TSmlUw6AD0UJ1g) suggested a substantial sill, readable cushion sides and small areas of concentrated warmth. I avoided their extra furnishings.
- The [lake study](https://wallhaven.cc/w/rrz59q), [animated landscape attributed to Mark Ferrari](https://monodes.com/predaelli/2019/07/17/pixel-art-by-mark-ferrari/), [animated sunset](https://www.pinterest.com/pin/820358888389970414/) and [InkImagine evening palette](https://www.deviantart.com/inkimagine/art/Pixel-Art-Landscape-1026346241) informed the broken light on the water, the darker shoreline and the amount of still space around moving details.

### Pixel scale and materials

I compared the running scene at [640 × 360](alpine/grid360.webp), [960 × 540](alpine/grid540.webp) and [1067 × 600](alpine/grid600.webp) at DPR 1, including nearest-neighbour enlargements to the same viewing size. This compares effective output sampling of the same world. It keeps the camera and simulation units fixed. At 360 rows the crown gaps, piping and thin brass edges merge. At 540 they read well, but the last step to 600 retained the fine branch tips and seam highlights most consistently. I kept **600 logical rows** with width set by the viewport. That gives 960 × 600 at 16:10. Native backing pixels let each parallax plane move in smaller increments on high-density displays.

The common grid, shaped clusters of midtones, hard silhouettes and limited local palettes carry the texture. Wood grain, folds and distant haze come from their respective layers. I removed the fixed grain overlay. There is no full-frame blur. The [preparation notes](assets.md) cover source files, extraction, colour limits and deterministic rebuilds.

### Inside the carriage

The upper rail shades the curved recess. Light reaches the left jamb, then falls off along the sill and beneath its projecting lip. The lower wall now has framed panels. Wide windows repeat wood at vertical joints, while narrow windows lose whole panels and keep independent rounded ends. The small brass catch moves with the opening state. The weather mask follows the same opaque pixels as the frame and the high seat backs.

Both inward-facing sofas use the same 266 × 282 profile before padding. Separate sun and shade versions keep the fabric folds aligned but reduce the highlight on the right. The shadow under each cushion follows the angle of its wooden base. On a phone the sill moves down slightly, the corners tighten and both seats share a smaller scale and a different crop. The exterior remains a centre crop at a fixed logical height. A resize check compares the same strip of mountains, trees and sky byte for byte across the old portrait breakpoint.

### Beyond the glass

The new sky uses two decks of cumulus. The distant snow, exposed rock and forest have different silhouette families and travel rates. A layer of air between each pair reduces distant contrast more strongly in wet weather. Three meadow profiles follow the elevation of the shore. Trees and boulders retain rigid silhouettes. Their positions depend on regional density and local groups, leaving patches of open meadow between them.

During review I found a gap under a slope near 1,250 m, a flat green shelf behind the trees at departure and a visible change in the cloud colour at twilight. I extended the painted slope bases, narrowed the solid strip behind the meadow and blended the three cloud palettes continuously. I also reduced the number of bright wave crests and checked the sill joints, cushion edge and bank at high magnification.

| More views | Captures |
| --- | --- |
| Same daylight route | [0 m](alpine/position-0.webp) · [140 m](alpine/position-140.webp) · [546 m](alpine/position-546.webp) · [1,000 m](alpine/position-1000.webp) · [1,250 m](alpine/position-1250.webp) · [2,700 m](alpine/position-2700.webp) · [4,800 m](alpine/position-4800.webp) · [8,100 m](alpine/position-8100.webp) |
| Other seeds | [17 at 3,314 m](alpine/woodland.webp) · [128 at 13,921 m](alpine/bay.webp) |
| Light and weather | [Fog](alpine/fog.webp) · [Overcast at 2,700 m](alpine/cloudy.webp) · [19:00](alpine/evening.webp) · [Reading light](alpine/reading.webp) · [Open in rain](alpine/open.webp) |
| Framing | [With controls](alpine/default.webp) · [Laptop](alpine/laptop.webp) · [Wide](alpine/wide.webp) · [Ultrawide](alpine/ultrawide.webp) · [Tablet](alpine/tablet.webp) · [Phone](alpine/portrait.webp) |

### Lake and weather

The blue of the lake carries through the reflection. The reflected contribution starts at 54% by the bank and falls to about 20% after 34 logical rows. Two moving samples of a shared 512 × 128 wave texture break up that short image. Tree trunks meet the shore before the distortion begins. Both renderers use the same bank columns, tint, wave phases and weather response. Canvas samples a narrower strip of landscape at logical resolution. Fractional sampling can still differ along individual edges.

Rain replaces the bright cumulus with a painted storm ceiling, pushes the mountains into mist, cools the greenery and wood, weakens reflections and roughens the surface. At sunset the underside of the clouds stays cooler than the lit edges. At night the crescent and stars sit behind the clouds, snow retains some light and the forest becomes a silhouette. The optional lamp recovers the actual weave and wood in a warm pool over the left seat. Birds keep their existing flight schedule and wing poses. The train, glass rain, parallax and ambient animation still respect the existing controls.


## Verification

I ran the following checks on an Apple M2 Pro with 16 GiB of unified memory on 16 December 2026. The visual judgments above come from inspecting the actual captures. The automated checks cover technical properties.

| Check | Observed result |
| --- | --- |
| Lint, TypeScript and Vitest | Lint and type checking passed. 52 tests passed in 9 files. |
| Asset catalogue | 45 PNGs, 1,747,601 bytes. Checked names, dimensions, alpha, seat silhouette agreement and terrain edge coverage. |
| Reproducibility | An empty-directory build, a second in-place build and the committed catalogue matched by SHA-256, including contact metadata. |
| World validation | 100 seeds, 10,000 seams, 72,383 plant placements and 80,000 water samples. |
| Browser suite | 22 of 22 Chromium tests passed with Metal, then 22 of 22 with the software configuration. |
| Production | Vite build passed. JS was 311.41 kB, 99.65 kB gzipped. The preview at departure matched the development PNG byte for byte. No failed requests or page errors were observed. The development inspection API was absent. |

A browser regression test found one partially transparent pixel in a 1440 × 900 window mask after adding an antialiased plinth shadow. I switched to pixel-aligned strips, retained the exact alpha assertion and extended coverage to 2880 × 1800 and 1170 × 2532. All six tested mask sizes now agree with the rendered aperture. Other checks cover section joins at fractional scales, the same world through rotation, visible seat direction, wet and moonlit water, ripple movement, graphics recovery, focus and task flows, audio, keyboard controls, touch layout, saved preferences, postcards and idle rendering.

The 31-view capture pass included [DPR 1](alpine/position-0.webp), [1.25](alpine/fractional.webp), [1.5](alpine/tablet15.webp), [2](alpine/retina.webp) and [3](alpine/phone3.webp). The range ran from a 390 × 844 phone viewport to 2560 × 1080. I inspected the complete views and enlarged details from the high-density buffer. The 22-second silent clip uses a separate recording at 1440 × 900 and 25 fps. The video encoder was off for the performance comparisons.

With WebGL disabled I captured the same [clear lake](alpine/canvas-position-0.webp), [rain](alpine/canvas-rain.webp), [midnight](alpine/canvas-night.webp), sunset and phone view. Across the middle 68% of the desktop frame from 56% to 71% of its height, mean absolute RGB channel differences from WebGL were 2.99, 2.91, 0.99 and 2.32 out of 255 for day, rain, midnight and sunset respectively. The brightest individual glints can differ substantially at a pixel boundary. These averages measure rendering agreement, not aesthetic quality.

In Playwright Firefox 159 and WebKit 27.2 I checked the moving scene at DPR 2, resizing from 1030 × 1197 daylight to 1440 × 900 with the reading light at night and then 390 × 844 in rain. All six views rendered with WebGL and travel continued. These were short visual checks while other work ran. The Firefox night sample dropped to 16 fps during that check. In a separate fixed-midnight comparison at 1440 × 900, DPR 2, with speed 8 and the reading light on, ten one-second samples after three seconds of warm-up ranged from 17 to 20 fps before and 25 to 26 fps after. This short check suggests the high-DPI Firefox slowdown already existed. It does not establish sustained performance.

Native Safari marked the automated window hidden. The regular app suspended its loop and the entrance fade stayed at the start. In a separate diagnostic copy I forced one frame and disabled that fade to inspect the WebGL result. Full live Safari operation remains unverified. Remote automation was disabled and I left it that way. No physical phone or tablet was available.

## Performance

[Per-sample measurements](alpine/measurements.json) include the four comparison runs followed by the long journey and shorter release check. Process identifiers and unrelated browser counters are omitted. Each comparison uses headless Chromium 159, the same 1440 × 900 CSS viewport at DPR 2, seed 42 at departure, speed 8, immersive mode, clear daylight and enabled audio. The Canvas runs disable WebGL, invoking the app's DPR 1 fallback in both versions. The profiles sample about once per second. The CPU figure sums browser process time, with one fully occupied logical core equal to 100%. Main thread is the fraction of time in renderer tasks. RSS is one renderer process, not total GPU or system memory.

Frame intervals are requestAnimationFrame median, p95, p99 and maximum in milliseconds. FPS, CPU and RSS are medians during travel. Heap values are after garbage collection at the start, after travel and after each of two 200-position seek passes. Idle counts extra renders during the subsequent ten seconds at rest with reduced motion.

| Path | Travel | FPS | Intervals (ms) | CPU | Main thread | RSS (MiB) | Heap (MiB) | Idle frames |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| WebGL Baseline | 90.00 s | 60 | 16.7 / 16.7 / 16.8 / 33.2 | 26.60% | 5.64% | 448.11 | 7.25 / 7.70 / 7.93 / 8.02 | 0 |
| WebGL New | 90.00 s | 60 | 16.7 / 16.7 / 16.8 / 16.8 | 24.45% | 4.37% | 424.09 | 7.20 / 7.65 / 7.99 / 8.07 | 0 |
| Canvas Baseline | 45.00 s | 60 | 16.7 / 16.8 / 16.8 / 33.3 | 55.15% | 49.63% | 425.14 | 7.21 / 7.53 / 7.82 / 7.92 | 0 |
| Canvas New | 45.00 s | 60 | 16.7 / 16.8 / 16.8 / 16.8 | 46.88% | 40.75% | 407.38 | 7.16 / 7.49 / 7.88 / 8.00 | 0 |

The comparison processes ran sequentially. The long journey ran in a separate browser throughout, and part of the first software baseline overlapped a short Firefox check. In samples from 25 seconds onwards the median browser CPU was 55.70% for the old fallback and 46.88% for the new one. Treat the measurements as observations on this machine. They cannot establish battery life or behaviour on smaller devices.

I initially saw higher CPU in a comparison split across two days. I removed offscreen work below the lowest sill, reduced the WebGL pass to the water strip, let clouds draw directly from logical rasters and reused unchanged Canvas wave frames. In the final paired WebGL run, median renderer RSS fell by 24 MiB and p99 frame intervals stayed at 16.8 ms. The new scene held at most 16 visible sections. Its raster and projection peaks were 14.85 and 31.71 MiB. Collected heap grew by 0.08 MiB over the second seek pass. No run in the comparison reported a page, console or HTTP error. The 24 MiB logical raster and 32 MiB native projection cache limits are unchanged. Cache byte counts are estimates for those buffers and exclude the compositor, GPU allocations and browser overhead.

### Continuous travel

I ran an isolated copy of the new artwork and renderer for **1,800.008 seconds** with audio, speed 20, seed 42 and the standard controls. It reached 35.88 km. The ten-second samples showed 58 to 60 fps, a median of 60, 12 to 16 visible sections, median browser CPU of 23.17% and median renderer RSS of 268.78 MiB. The measured raster and projection peaks rounded to 24 and 32 MiB. Collected JS heap was 7.68 MiB after warm-up, 8.02 after travel and 8.03 after another 150 seeks. This copy predates the last adjustments to the cloud blend, wood joins, reading light, shadows, meadow edge, cloud projection and water workload.

I repeated the same procedure on the exact release sources for **150.006 seconds**, reaching 2.88 km. All 15 samples reported 60 fps, with 12 to 16 sections, median browser CPU of 26.56% and median renderer RSS of 340.17 MiB. Peak sampled RSS was 563.17 MiB. Collected heap was 7.68, 7.93 and 7.96 MiB at the same checkpoints. Each run started and ended with a 150-position seek sweep. Neither reported an error or drew any new frames during its 20-second idle check. The runs overlapped other local checks. They show bounded caches during these intervals and cannot establish indefinite stability.

## Remaining limits

The finite sets of six mountain profiles and six clear-weather clouds can recur over long journeys. A narrow phone display shows a smaller portion of the same sky and terrain. Texture detail on individual ripples and thin diagonals can differ between graphics backends. The recording is intended to show motion and framing. Use the stills to judge pixel detail.

## Reproduction

Use the locked dependencies and a copy of `567370d` on port 5175. Open a second terminal for the new development server on 5173. Keep both servers unchanged during profiling. For the recorded measurements I used isolated Vite copies of both source trees to keep live reloads out of the tests. One earlier profile lost its counters to a reload and was discarded.

```sh
npm ci
npx playwright install chromium
mkdir -p .verification/alpine/base
git archive 567370d src public index.html package.json vite.config.ts tsconfig.json | tar -x -C .verification/alpine/base
ln -s ../../../node_modules .verification/alpine/base/node_modules
(cd .verification/alpine/base && npm run dev -- --host 127.0.0.1 --port 5175 --strictPort)
```

With both servers running, use another terminal in the project root.

```sh
npm run lint
npm run typecheck
npm test
npm run assets:verify
npm run assets:validate
npm run validate:world
npm run build
npm run test:e2e
ONTRACK_SOFTWARE_RENDERING=1 npm run test:e2e
node scripts/capture-alpine.mjs before
node scripts/capture-alpine.mjs release
ONTRACK_SOFTWARE_RENDERING=1 node scripts/capture-alpine.mjs canvas position-0 night rain dusk portrait
node scripts/capture-alpine.mjs release journey
ffmpeg -i .verification/alpine/release/journey.webm -ss 3 -t 22 -an -c:v libx264 -pix_fmt yuv420p -crf 19 -movflags +faststart .verification/alpine/release/journey.mp4

export ONTRACK_VIDEO=0 ONTRACK_SNAPSHOT_BIRDS=0
for phase in before after
do
  ONTRACK_SOFTWARE_RENDERING=1 ONTRACK_PROFILE_ROOT=.verification/alpine/canvas-bench node scripts/profile-compartment.mjs "$phase" 45
done
for phase in before after
do
  ONTRACK_PROFILE_ROOT=.verification/alpine/metal-bench node scripts/profile-compartment.mjs "$phase" 90
done
ONTRACK_RENDER_URL=http://127.0.0.1:5173 ONTRACK_ENDURANCE_DIR=.verification/alpine/endurance node scripts/endurance-journey.mjs 1800
ONTRACK_RENDER_URL=http://127.0.0.1:5173 ONTRACK_ENDURANCE_DIR=.verification/alpine/endurance-release node scripts/endurance-journey.mjs 150
```

The gallery uses lossless WebP copies of the PNGs. Decoded pixel buffers were checked for equality. The clip is a separate compressed recording. Keep the private reference folder outside the build and Git.
