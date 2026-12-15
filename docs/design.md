# Alpine renderer architecture

The current implementation and visual evidence are described in [compartment-refinement.md](compartment-refinement.md). The earlier [refinement.md](refinement.md) and [verification.md](verification.md) describe the historical implementation ending at `18e4d94`.

## Responsibilities

- `scene/engine.ts` owns one animation loop, native backing resolution, visibility and idle scheduling, persistence, audio updates and postcards. Its inspection interface is limited to development and benchmark builds.
- `scene/camera.ts` aligns each complete depth plane to backing pixels. Simulation positions remain floating point.
- `scene/assets.ts` owns decoded images, material-specific night variants, a 24 MiB logical raster LRU and a separate 32 MiB native projection LRU. All assets first use the same logical art grid. Whole sprites are projected once before being clipped into section cores, eliminating clipping-dependent nearest-neighbour sampling. Oversized native projections are temporary and released after stamping.
- `scene/scenery.ts` owns padded visible sections, cropped day buffers, lazy night buffers and environmental composition. Section bounds derive from rounded world endpoints. Two logical pixels of bleed are rendered at each side; only the core is composited, once. Ground profiles use native integer columns and world-anchored texture patterns. Cached rooted herb lists allow a few independently phased plants to bend without moving rigid trees or rock formations.
- `world/terrain.ts` defines continuous banks, regional density, rooted placement and rock reservations. Measured support contacts lower outcrops into the most restrictive part of the local bank. `rasterShoreline` supplies the same logical shoreline columns to land and water.
- `world/asset-metadata.json` records dimensions, alpha-derived root anchors, footprints and sampled terrain support contacts.
- `scene/water.ts` reflects the composed environment through a small 2D WebGL pass. A bounded world-column bank cache supplies a nearest-sampled mask matching the terrain. Near water continues beneath the opaque foreground. A less detailed Canvas recovery path remains available.
- `world/birds.ts` contains bounded deterministic event scheduling and independently phased poses. `scene/birds.ts` paints authored wing frames on two depth planes. The frame and foreground occlude exterior birds.
- `scene/compartment.ts` calculates one native-pixel layout and shared stair-step aperture. Identical seat dimensions and symmetrical placement derive from one uniform scale.
- `scene/carriage.ts` composes separate wall, rail, jamb, reveal, sill, panel, latch and seat artwork. Endcaps and corners retain their proportions; plain material spans repeat. The frame is rebuilt on geometry, lighting or window-state changes, rather than each frame. Reading light remains clipped to interior alpha.
- `scene/atmosphere.ts` preserves time/weather targets and smooth transitions. `scene/weather.ts` separates rain outside from glass water. Visible rain is clipped to the same compartment aperture and then covered by foreground furniture.

Only visible scenery sections remain resident. Eviction releases their buffers. Disposal aborts loading, closes current and late bitmaps, clears both raster caches, releases terrain and carriage buffers, deletes GPU resources and removes listeners. The active environment remains exclusively alpine lakeside.
