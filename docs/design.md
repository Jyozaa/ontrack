# Alpine renderer architecture

The current refinement is described in [refinement.md](refinement.md), including the baseline audit, art specification, motion correction and remaining limits. Actual captures and measurements are indexed in [verification.md](verification.md).

## Responsibilities

- `scene/engine.ts` owns one animation loop, native backing resolution, visibility and idle scheduling, persistence, audio environment updates and postcards.
- `scene/camera.ts` aligns each complete depth plane to backing pixels.
- `scene/assets.ts` owns decoded images, material night variants and a 24 MiB raster LRU. Every displayed asset uses a shared logical grid.
- `scene/scenery.ts` owns visible terrain sections, cropped day buffers and lazily allocated night buffers, coherent layers, sky and environmental animation.
- `world/terrain.ts` defines continuous banks, regional density, rooted placement and rock reservations.
- `world/asset-metadata.json` contains measured dimensions, alpha-derived root anchors and footprints.
- `scene/water.ts` samples the composed environment with shoreline masks through a small 2D WebGL pass and a Canvas fallback.
- `scene/carriage.ts` owns the scalable walnut components, reading light and optional minute sway.
- `scene/atmosphere.ts` preserves time/weather targets and smooth transitions. `scene/weather.ts` separates rain outside from water on the glass.

Connected terrain, vegetation and shoreline features use one transform per bank. Distant depth planes move independently. Only visible sections remain resident. Eviction releases their buffers. Disposal aborts loads, closes current and late bitmaps, releases raster/terrain buffers, deletes GPU resources and removes observers/listeners.

The active scenery remains exclusively alpine lakeside.
