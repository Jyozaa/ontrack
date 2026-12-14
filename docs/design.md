# Alpine pixel rendering

The renderer uses Canvas 2D with 35 original sprite images. The default logical height is 600 pixels, with width derived from viewport aspect ratio. A 1440 × 900 viewport renders at 960 × 600. The high and low quality settings adjust the backing resolution. Canvas compositing and CSS use nearest-neighbour sampling.

## Responsibilities

- `scene/engine.ts` owns decoded images, the canvas, one animation loop, preference subscription, visibility suspension, position persistence, audio environment updates and postcards.
- `scene/scenery.ts` paints sky, clouds, overlapping mountains, cached forest sections, reflections and headlands in depth order.
- `scene/water.ts` samples the actual landscape framebuffer. Horizontal spans meet at shared displaced endpoints. Vertical sampling compresses reflections toward the horizon. Individual headland reflections follow alpha-derived contact profiles. Each sprite has one cached reflection raster, then short strips distort it during animation. These reflection canvases are released with the scene.
- `world/generation.ts` defines seeded placement, continuous terrain fields, footprint spacing and acceleration. Global cell coordinates generate the same artwork placement when a section is revisited.
- `world/shorelines.json` records contact profiles and grassy planting locations measured from the runtime sprites.
- `scene/carriage.ts` caches the shaded carriage overlay. Window stretches absorb viewport width while upholstery, joinery and the latch retain their proportions.
- `scene/atmosphere.ts` retains the previous continuous time/weather targets and damped transitions. Sky colours, distance haze, colour multiplication and carriage lighting produce time variations.
- `scene/weather.ts` draws outdoor rainfall and separate lingering window droplets.

The existing productivity models, React panels, audio recordings and mixer continue through their normal application entry points. The route selector exposes the alpine journey. Persisted positions from the previous renderer become positions along this route.

## Streaming and ownership

Forests are cached in 320-pixel sections. Each section paints every neighbouring forest formation whose extent overlaps its cut. Both sides of a cut use the same global positions and ordering. Software-backed tile canvases keep pixels reproducible across eviction and regeneration. Visual review and a pixel-equality browser regression caught a browser CPU/GPU rasterisation difference during early verification, which prompted this explicit backing choice.

Only visible forest sections remain resident. At the tested desktop aspect there are at most eight sections across two forest depths. Mountains, clouds and headlands are selected directly from nearby seeded cells. The decoded image library has a fixed size. Disposal cancels animation, aborts fetches, closes current and late image bitmaps, releases offscreen canvases, disconnects resize observation and removes listeners.

Reduced motion fixes the environmental clock. Train movement remains controlled by the speed setting. Hidden tabs cancel rendering and resume with a reset frame timestamp. React receives statistics once per second.

## Artistic comparisons

The supplied directory contained `ref.png` and `ref2.png`. The lake composition in `ref.png` was treated as the primary reference described in the brief. Its icy snow, blue rock shadows, dark irregular spruce, rose-grey granite and small meadow flowers informed the asset prompts and palette. Runtime artwork was generated separately. The reference images are absent from the deployed assets.

The resulting view has fine stepped pixels, connecting snowy ridges, directional cliff texture, layered forests, grassy outcrops and an animated blue-green lake. Compared with the reference, the composition is wider, mountain masses are more panoramic, forest groupings are more regular, and floral detail is sparser. Several recognizable source formations recur along the infinite route. These are remaining artistic limits.

The Steam store screenshots and gameplay trailer were inspected. A contact sheet sampled the trailer at four-second intervals to review interior framing and changing scenery. The broad experience informed a large landscape opening, peripheral seat corners, fixed viewpoint, gradual speed changes and controls tucked below the window. The overlay occupies approximately 9% of the width at its sides and 21% of the height across top and bottom at desktop size. The landscape remains the focus. The retained workflow and original warm joinery differ in layout and materials from the commercial application. [On Track](https://store.steampowered.com/app/2836290/On_Track/)

Paper Boats was inspected in its public repository and the local checkout at `f13c779`, including `water.js`, `ocean.js` and `camera.js`. Shared techniques are world-space animation coordinates, quantised drawing, anisotropic horizontal highlights, broken crest fragments, restrained clocks, bounded resources and keeping the rendering loop outside UI updates. This lake uses Canvas scanline sampling and alpha-derived bank contacts. The ocean shader and boat camera were studied as implementation references. [Paper Boats](https://github.com/Jyozaa/paper_boats)

## Current boundaries

Reflections are a stylised screen-space approximation with compressed vertical scale. They follow the visible scenery and each headland's toe, but perspective and occlusion around distant inlets are approximate. Wind moves crown tips by about one logical pixel. Small flowers animate from measured grassy shelf locations. Birds are occasional distant marks.

Night uses a cool palette and stars. Weather uses distance-dependent haze and separate rain/glass particles. These states have less authored palette detail than afternoon. The window-opening control changes ambient audio and a latch/window line. It has a modest visual treatment.

The finite art library can become familiar on long journeys. No multi-hour endurance run or physical-phone/Safari/Firefox certification has been completed.
