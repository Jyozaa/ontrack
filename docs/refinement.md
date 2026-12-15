# Alpine refinement

> Historical report for the implementation ending at `18e4d94`. See [the compartment and scenery refinement](compartment-refinement.md) for the current architecture, artwork and measurements.

Work continues from commit `2951d75` on `pixel-art`. The remote was fetched before editing and contained no subsequent implementation commits. The baseline was run in Chromium and recorded at slow, default and maximum speed, in portrait and laptop viewports, and while stationary. An archived copy of that commit served the matched comparisons throughout refinement. Captures, measured outcomes and reproduction commands are indexed in [verification.md](verification.md).

## Motion diagnosis and correction

The old renderer rounded each sprite and forest scrolling offset to logical pixels. At 1440 × 900, its 960 × 600 backing canvas enlarged each logical step to 1.5 CSS pixels. A distant landmark waited through several frames and then jumped. Different sprite dimensions and fractional browser scaling also changed the apparent width of source pixels. Crown tips and carriage sway used whole-pixel oscillation. The former carriage also changed its destination height with sway, resampling its texture during movement.

The new renderer keeps floating-point train position and time. Each depth plane has one camera offset aligned to a backing pixel. Its connected objects are painted into the same section buffer. Night buffers are created on demand, so daytime travel avoids their allocation and painting. Cached section boundaries derive from rounded world endpoints, so adjacent sections agree even when the backing scale is fractional. Sprite dimensions are fixed when their section is constructed.

Balanced quality uses native display pixels through DPR 3. The high preset supports DPR 4. At the tested 1440 × 900 DPR 2 viewport, the backing canvas is 2880 × 1800. One camera step is half a CSS pixel. No global image smoothing is enabled.

Every environmental sprite and carriage component is first rasterised to its projected size on the same logical pixel grid. This preserves a common pixel density across clouds, mountains, trees, rocks, plants and woodwork. A byte-bounded LRU cache retains these rasters. Different source image resolutions therefore do not produce different levels of pixelation in the displayed scene.

Tiny hard-edge steps remain at very slow speeds. The change reduces their displayed size and removes independently rounded motion. It cannot produce infinitely smooth subpixel motion with perfectly hard pixel edges.

## Motion evidence

`scripts/record-native-motion.mjs` captures 6.5-second 60 FPS canvas recordings at 0.5, 8 and 20 m/s, acceleration, braking, rest, laptop DPR 1 and portrait DPR 3. Native backing pixels are preserved. `scripts/analyse-motion.mjs` tracks a high-contrast mountain region through consecutive frames using horizontal luminance-profile matching. It reports displacement, backwards movement, held frames and fitting error.

The matching baseline and revised clips are recorded at their actual backing resolutions. Their displacement values must be converted to CSS pixels before comparison. Screenshots alone and frame rate alone were insufficient evidence.

The automated camera regression also exercises 60, 120 and 144 Hz simulation steps at several scales. Physical high-refresh playback has not been certified. Browser captures run at the available approximately 60 Hz cadence.

## Connected landscape

Continuous near and far shoreline fields replace the fixed waterline and isolated headlands. The same terrain surface determines grass, rooted trees, rocks, reeds, flowers and the water mask. All elements attached to a bank use its camera transform. The bank can rise from the lower window edge, narrow the water opening, become wooded or recede into an open lake view.

Slow fields guide forest density, exposed rock and open areas. Grouped forests remain behind individual trees and irregular edges. Taller foreground spruces occasionally frame the window. Source artwork provides detailed granite, turf and flowers. The grass texture is extracted from the same illustrated bank artwork, linking exposed ground with rock-covered slopes.

Sprite alpha contacts supply horizontal root anchors and ground footprints. Placement rejects roots intersecting reserved rock contacts. Global candidate coordinates and neighbouring reservations make these decisions independent of section ownership.

## Water

Canvas 2D continues to composite the artwork. A small WebGL pass renders the freshwater surface, with a scene texture and a shoreline texture. It samples the actual rendered mountain and far-bank image under the corresponding shoreline position. Both bank profiles clip the water. Foreground land then occludes it.

The shader uses world-space horizontal texture, broken highlights, restrained local distortion, shallow shoreline colour and separate night/rain parameters. Its logical pixel grid matches the sprite raster grid. Paper Boats informed the anisotropic noise, broken crests and low-power context, while the alpine reflection and bank masks are specific to Ontrack.

The former repeated scanline draw calls are replaced by one water draw. Software WebGL implementations such as SwiftShader are detected and use the Canvas fallback. In that mode, the UI identifies reduced resolution and disables the unavailable higher graphics presets. The fallback keeps aligned reflections with less detailed water treatment.

Reflections remain an image-space approximation. Inlet perspective and occlusion are approximate. The implementation models projected banks and depth planes rather than a full geographic water simulation.

## Art specification and asset review

| Property   | Shared specification                                                                                          |
| ---------- | ------------------------------------------------------------------------------------------------------------- |
| Pixel grid | One logical raster pixel, composed at native backing resolution                                               |
| Edges      | Stepped opaque artwork, nearest-neighbour sampling, stable destination dimensions                             |
| Lighting   | Sun from upper left, cool shadows on opposite faces                                                           |
| Materials  | Off-white snow, slate-blue rock shade, rich evergreen, yellow-green turf, rose-grey granite, blue-green water |
| Interior   | Walnut shadows and midtones, restrained brass and fabric highlights                                           |
| Detail     | Small coherent clusters, material-specific texture, selective dithering                                       |
| Depth      | Cooler and lower-contrast distant forms, readable local foreground contrast                                   |
| Animation  | Independent slow timing, stationary roots and stable silhouettes                                              |

Retained artwork includes suitable existing snowy massifs, distant ridges, forest groups, individual firs, rocks, shrubs and cloud silhouettes. Revised runtime sampling brings these onto the common grid. Two new green mountain ranges, four new spruces, two detailed bank formations, seven plant/debris sprites and the walnut carriage expand the original artwork. Coarser cartoon pines, the former golden carriage and isolated meadow pieces leave the active catalogue.

Original generation sheets and exact prompts are in `art/alpine-refinement/`. `npm run assets:prepare` reproduces the extracted art and contact metadata. A temporary-directory rebuild was compared byte-for-byte with the runtime artwork.

## Walnut compartment

The new interior uses dark walnut surfaces, a narrower seal, an illuminated projecting sill, panel joinery and more visible fabric seats. Five scalable horizontal components preserve the seat corners and latch when the window changes width. Each component is rasterised onto the environment's logical grid before native compositing. Optional sway translates the fixed buffer by less than one logical pixel and preserves the component dimensions. Smoothing applies only to that optional interior translation.

Portrait layouts use narrower mountain spacing and reduced mountain height. Water and foreground remain visible, while the joinery and upholstery retain their proportions.

## Time, weather and rest

Night variants are generated per material. Snow keeps cooler moonlit highlights, foliage becomes deep green-blue, rock shadows cool, and walnut remains readable. The sky and water use their own night palettes. Distance fog is accumulated between depth planes. Rain outside the window and beads on the glass use separate motion. Pairs of beads converge before a joined drop runs down.

Water and clouds remain animated when the train stops. Reduced motion fixes the environmental clock. Once the train is stopped, time is fixed and lighting has settled, the renderer suspends RAF. Preferences wake a single loop. A lightweight timer retains journey persistence while the image rests.

Productivity, audio recordings, mixer, task workflow, session history, journal and keyboard interactions continue through their existing entry points.

## Reference comparison

The supplied `ref.png` remains the primary art reference. The revised view adds greener lower slopes, warmer broken granite, taller varied spruce, smaller flower clumps, a stronger foreground and a darker interior. It is closer in material separation and landscape connection than the previous panorama. Existing cloud and mountain illustrations still have some differences in authored texture, even though their displayed pixel grid is shared.

The reference's dense illustrated detail and completely authored composition remain a higher artistic benchmark. The procedural route uses a finite library and recognizable formations can recur.

Steam screenshots and the gameplay trailer were revisited to evaluate the window opening, peripheral seating, fixed viewpoint and restrained movement. The new carriage uses original walnut joinery and proportions. The scenery remains prominent and the retained productivity controls stay below it. [On Track](https://store.steampowered.com/app/2836290/On_Track/)

Paper Boats' `water.js`, `ocean.js` and `camera.js` informed the separation of camera coordinates, quantised material fields and calm independent clocks. Its ocean artwork and application were not transplanted. [Paper Boats](https://github.com/Jyozaa/paper_boats)

## Remaining artistic limits

The finite asset library can become familiar. Reflections approximate projected geometry. Foliage animation changes subtle highlights while preserving silhouettes, rather than deforming every branch. Daytime has received the most review. Software rendering offers reduced water detail. Physical-phone GPU behaviour and physical 120/144 Hz playback remain unverified.
