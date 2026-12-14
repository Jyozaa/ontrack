# Artwork provenance and preparation

The active PNG catalogue lives in `public/alpine/`. The current refinement contains 44 runtime images totalling 2,517,038 bytes. All were generated originally for Ontrack with the built-in OpenAI image-generation tool, then extracted and prepared as game artwork.

## Refinement artwork

The original sheets and exact prompts are retained in [art/alpine-refinement](../art/alpine-refinement/). They include the walnut compartment, two green mountain ranges, two illustrated bank formations, four mature spruce variants and small plant/debris artwork. Two opaque turf textures are extracted from the illustrated bank to keep grass and rocks visually related.

Run `npm run assets:prepare` to regenerate the new runtime sprites and measured alpha-contact metadata. The script also accepts source, output and metadata destinations for a temporary-directory rebuild. For verification, the 26 retained PNGs were copied into a temporary catalogue before regenerating the 18 new images and metadata for all 44. The resulting catalogue and metadata matched byte-for-byte.

Preparation crops isolated sheet elements, removes residual matte alpha, scales onto the source grid and limits palettes without blanket noise. Plant sheets require a stronger matte threshold because their source contained a partially opaque checker pattern. Suitable previous mountains, forest groups, rocks, firs and cloud silhouettes remain in use. The initial generation prompts remain in [art-prompts.json](art-prompts.json).

Runtime compositing additionally rasterises every sprite and carriage section onto one logical grid at its projected size. This gives the assets consistent displayed pixel density despite different source-sheet resolutions. Source colour and texture vary by natural material.

`npm run assets:validate` checks catalogue coverage, dimensions and alpha. Turf textures are intentionally opaque. Other sprites retain transparent backgrounds. `src/world/asset-metadata.json` records actual raster dimensions, horizontal root anchors and ground-contact widths.

Generated artwork is recorded as project artwork without a third-party pack licence or exclusivity claim. The supplied reference images and commercial game media were studied for art direction and experience. Their pixels are absent from runtime assets. Existing audio provenance remains in [audio.md](audio.md).
