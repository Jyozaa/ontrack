# Artwork provenance and preparation

The [alpine journey](alpine-journey.md) uses original project artwork prepared into `public/alpine/`. The source images were generated for Ontrack with OpenAI's image tool. The wing poses are hand-authored pixel data. The supplied visual studies are local research only. No external images, paid generation services or network fetches are needed for the build.

## Working sheets

[The complete concept](../art/alpine-journey/concept.png) set the composition, afternoon light direction and material colours. The [prompts](../art/alpine-journey/prompts.json) describe the concept and individual sheets. The committed PNGs are the fixed inputs. Repeating a text prompt is not a reproducible build step.

| Original sheets in [art/alpine-journey](../art/alpine-journey/) | Use |
| --- | --- |
| `walnut.png` | One 960 × 600 surround including the panelled wall, curved recess and sill. The intact cell carries the light across the joints. |
| `sofa.png` | One side profile, prepared twice. The right cushion has a weaker sun patch and a darker back. The renderer mirrors the shaded version. |
| `summits.png`, `passes.png` | Six rock and snow silhouettes, prepared in three rows per sheet. |
| `hills.png`, `meadows.png` | Three wooded slopes and three low profiles. Solid pixels below each crest close pinholes at overlaps. |
| `trees.png` | Four broadleaf crowns, four conifers and four groups of shoreline stones. |
| `sky.png`, `rain.png` | Six separate cloud formations and a continuous 1224 × 408 heavy cloud deck. |

[The preparation script](../scripts/prepare-window-view.mjs) selects source cells, trims tree margins, resamples each illustration onto its working grid and thresholds its silhouette. It adjusts walnut highlights, velvet shadows and foliage separately. Local indexed palettes use up to 80 colours for the wall, 56 per seat and 96 for other new cutouts, without diffusion dithering. The full overcast sky retains its continuous colour range.

## Retained sources

[art/compartment](../art/compartment/) supplies the brass latch, rock outcrops and [five 16 × 12 bird poses](../art/compartment/bird-frames.json). [art/alpine-refinement](../art/alpine-refinement/) supplies retained plant sprites. Close-bank assets remain for existing terrain validation. Only the far shore is in the current composition. [art/window-view](../art/window-view/) contains the previous seating, frame and range illustrations for historical comparison. See also [audio provenance](audio.md).

## Rebuild and verification

Run from the repository root with the locked dependencies installed.

```sh
npm run assets:prepare
npm run assets:validate
npm run assets:verify
npm run validate:world
```

Preparation reads fixed source sheets, writes PNGs, then measures dimensions, root anchors and terrain contacts for `src/world/asset-metadata.json`. Generated sprites never feed a subsequent colour pass. Validation compares the exact catalogue to disk, checks coverage and alpha, and examines terrain edges. Verification starts in an empty temporary directory, runs the complete processor twice in place, and compares SHA-256 hashes of all PNGs and metadata to the shipped files. The test covers identical dependencies and platform. Different image encoder versions may produce different bytes.
