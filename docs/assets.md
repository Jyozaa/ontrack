# Artwork provenance and preparation

The current alpine catalogue is in `public/alpine/`. Landscape and interior artwork was generated originally for Ontrack with the built-in OpenAI image tool. The bird strip is original hand-authored pixel data. Steam screenshots and trailer frames informed art direction. All runtime art comes from this project's own sources.

## Sunlit walnut compartment and open lake

[art/window-view](../art/window-view/) contains the original source images for the red velvet seat, walnut surround, two meadow profiles and snowy saddle. The artwork processor extracts hard alpha, sizes components onto the common logical grid and reduces the number of colours. Separate colour ramps give the wood, fabric and brass their own shadows and highlights. The alpine grass treatment targets yellow-green areas on the range and meadow sheets. A grass sample from the new valley illustration mirrors along both axes to make a join without a conspicuous recurring outcrop. The brass latch is retained from the previous compartment.

The reveal carries directional light, wood texture and a transparent opening in one bitmap. The renderer lays out its separate corners and straight sections. The left return and sill catch the sun. The upper and right edges stay in shadow. Mirrored rows extend the original grain above and below the opening at native density. Both seats use one 192 × 182 side profile before padding. The renderer mirrors the right seat so the cushions face each other. The opening and the seat silhouette retain hard pixel edges.

Run `npm run assets:prepare` to rebuild the processed images and `npm run assets:validate` to check dimensions, coverage and alpha. Preparation starts from the historical sheets, then applies the current changes last. Complete isolated rebuilds start by copying the retained catalogue into a temporary folder. Each preparation script accepts source, output and metadata arguments. The current script's colour ramps, extraction coordinates and exact output sizes are in [prepare-window-view.mjs](../scripts/prepare-window-view.mjs).

## Retained artwork

[art/compartment](../art/compartment/) retains the earlier walnut successor artwork, outcrop sheets and original prompts. Its editable [bird-frames.json](../art/compartment/bird-frames.json) provides five 16 × 12 wing poses. The old seat and separate reveal strips are source history. Several close-bank sprites and their validation data remain in the catalogue. The renderer no longer draws that bank.

[art/alpine-refinement](../art/alpine-refinement/) retains the earlier green mountain ranges, firs, plants, debris, illustrated banks and walnut artwork. Initial landscape prompts remain in [art-prompts.json](art-prompts.json). Existing audio provenance is in [audio.md](audio.md).
