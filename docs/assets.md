# Artwork provenance and preparation

The active catalogue in `public/alpine/` contains **51 PNGs totalling 2,334,659 bytes**. All landscape and interior source artwork was generated originally for Ontrack with the built-in OpenAI image-generation tool, then extracted and prepared as game artwork. The bird strip is original hand-authored pixel data.

## Current compartment artwork

[art/compartment](../art/compartment/) retains the original seat, joinery and outcrop source sheets and exact generation prompts. Separate runtime parts are `seat-taupe`, `wood-wall`, `wood-rail`, `wood-jamb`, `wood-sill`, `wood-panel` and `brass-latch`. The old five-strip `walnut.png` is removed from the active catalogue. Two natural rubble formations replace `terrain-1` and `terrain-2`, whose rectangular grass bases were visible in the reviewed build.

The editable [bird-frames.json](../art/compartment/bird-frames.json) contains five 16 × 12 pixel matrices. The preparation script exports the 80 × 12 `bird-flight.png` strip. Aseprite automation was attempted, but its configured executable was absent on this machine. No Aseprite-authored file is claimed.

Run `npm run assets:prepare`. The first script prepares retained refinement assets, including turf textures extracted from the historical bank source. `scripts/prepare-compartment-assets.mjs` then extracts current components, thresholds matte alpha, remaps material ramps, quantises colours and resizes with nearest sampling. It removes disconnected upper outcrop speckles and provides three transparent padding pixels around isolated parts. Wood and upholstery use 32-colour limits, terrain 64. The pipeline records dimensions, anchors, contact widths and terrain support samples in `src/world/asset-metadata.json`.

A temporary catalogue rebuild reproduced all 51 runtime PNGs and metadata byte-for-byte. Each preparation script accepts source/output/metadata arguments for isolated rebuilds. No external image service, API key or new runtime dependency is required.

## Retained landscape artwork

[art/alpine-refinement](../art/alpine-refinement/) retains the earlier original sheets and prompts: green ranges, spruce variants, plants, debris, turf sources and the historical walnut interior. The walnut source is historical provenance only. Suitable snow massifs, forest groups, rocks, firs and clouds remain active. Initial prompts remain in [art-prompts.json](art-prompts.json).

All displayed assets first rasterise to the same logical art grid at their intended world dimensions. The whole result then projects to native backing pixels once. Source-sheet resolution therefore does not determine displayed pixel density. Material detail varies deliberately: fine fabric weave, restrained wood grain, clustered needles, broad snow planes and small flowers. There is no global smoothing or blanket dithering.

`npm run assets:validate` checks catalogue coverage, dimensions, alpha padding and terrain silhouettes, including long straight side/base runs. Turf textures are intentionally opaque. Other scenery sprites retain transparent backgrounds.

Generated artwork is recorded as project artwork without a third-party pack licence or exclusivity claim. Supplied references and commercial media informed art direction and pacing. Their pixels are absent from runtime assets. Existing audio provenance remains in [audio.md](audio.md).
