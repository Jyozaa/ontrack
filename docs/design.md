# Alpine renderer architecture

The current implementation and visual evidence are described in [window-view-refinement.md](window-view-refinement.md). The [smoked oak report](compartment-refinement.md) covers the build ending at `0546bfc`. The earlier [refinement.md](refinement.md) and [verification.md](verification.md) describe the historical implementation ending at `18e4d94`.

## Responsibilities

- `scene/engine.ts` owns one animation loop, native backing resolution, visibility and idle scheduling, persistence, audio updates and postcards. A single fixed grain pattern covers the illustrated canvas and stays stable across frames. Its inspection interface is limited to development and benchmark builds.
- `scene/camera.ts` aligns each complete depth plane to backing pixels. Simulation positions remain floating point.
- `scene/assets.ts` owns decoded images, material-specific night variants, a 24 MiB logical raster LRU and a separate 32 MiB native projection LRU. All assets first use the same logical art grid. Scenery rasters combine a sharp and a softly blurred sample before entering the cache. Whole sprites are projected once before being clipped into section cores, eliminating clipping-dependent nearest-neighbour sampling. Oversized native projections are temporary and released after stamping.
- `scene/scenery.ts` owns padded visible sections, cropped day buffers, lazy night buffers and environmental composition. Section bounds derive from rounded world endpoints. Two logical pixels of bleed are rendered at each side; only the core is composited, once. Ground profiles use native integer columns and world-anchored texture. The closest land plane is the opposite shore. Atmospheric tints are stored in static layer tiles.
- `world/terrain.ts` defines continuous banks, regional density, rooted placement and rock reservations. `rasterShoreline` supplies the logical columns to the water mask. The earlier close-bank placement functions remain available to validate the original prepared artwork.
- `world/asset-metadata.json` records dimensions, alpha-derived root anchors, footprints and sampled terrain support contacts.
- `scene/water.ts` reflects the composed environment through a small 2D WebGL pass. A bounded world-column bank cache supplies a nearest-sampled mask matching the terrain. Water extends to the bottom of the scenery canvas. A less detailed Canvas recovery path remains available.
- `world/birds.ts` contains bounded deterministic event scheduling and independently phased poses. `scene/birds.ts` paints authored wing frames on two depth planes. The landscape and carriage occlude exterior birds.
- `scene/compartment.ts` calculates one native-pixel layout. Identical seat dimensions and symmetrical placement derive from one uniform scale.
- `scene/carriage.ts` composes wall, authored window reveal, panels, latch and seats. The two seats face each other. Window corner widths adapt to narrow screens and the straight sections scale between them. The render and weather clip share an opening measured from the reveal artwork. The frame is rebuilt on geometry, lighting or window-state changes, rather than each frame. Reading light remains clipped to interior alpha.
- `scene/atmosphere.ts` preserves time/weather targets and smooth transitions. `scene/weather.ts` separates rain outside from glass water. Visible rain is clipped to the same compartment aperture and then covered by interior furniture.

Only visible scenery sections remain resident. Eviction releases their buffers. Disposal aborts loading, closes current and late bitmaps, clears both raster caches, releases terrain and carriage buffers, deletes GPU resources and removes listeners. The active environment remains exclusively alpine lakeside.
