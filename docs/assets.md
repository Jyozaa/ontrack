# Artwork provenance and preparation

The [vintage journey](vintage-journey.md) uses original project artwork prepared into `public/alpine/`. The source images were generated for Ontrack with OpenAI's image tool. The wing poses are hand-authored pixel data. The supplied visual studies are local research only. No external images, paid generation services or network fetches are needed for the build.

## Vintage sheets

Eight new [source sheets](../art/vintage/) and their [generation prompts](../art/vintage/prompts.json) supply the original carriage, possessions and countryside. The private archive and AVIF study guided art direction. They are excluded from Git, production and the preparation process.

| Sheet     | Prepared artwork                                                                     |
| --------- | ------------------------------------------------------------------------------------ |
| cabin     | Mahogany panelling with a single transparent recess, ceiling, fixtures and sconces   |
| furniture | Seat profile with two lighting treatments, table, pillow and scarf                   |
| keepsakes | Mug, notebook and original landscape print                                           |
| village   | Six buildings, fence, pier and footbridge                                            |
| life      | Drake and hen, trout, butterfly, angler, three walking poses and four plant clusters |
| valley    | Limestone, conifer forest and orchard                                                |
| pasture   | Fields with a trail, shrubs and flower verge                                         |
| skies     | Four more cloud banks                                                                |

[Vintage preparation](../scripts/prepare-vintage.mjs) crops each cell to its own alpha bounds, preserves transparent gaps in grass and resamples onto the shared grid. Indexed PNGs have up to 56 colours on smaller pieces and 96 on larger ones. Two seat variants use different light response before the shaded seat is reflected. The wall, table, seats and each possession remain separate. The sprites retain historical filenames where an illustration was replaced.

## Earlier working sheets

[The complete concept](../art/alpine-journey/concept.png) set the composition, afternoon light direction and material colours. The [prompts](../art/alpine-journey/prompts.json) describe the concept and individual sheets. The committed PNGs are the fixed inputs. Repeating a text prompt is not a reproducible build step.

| Original sheets in [art/alpine-journey](../art/alpine-journey/) | Use                                                                                                   |
| --------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| `walnut.png`                                                    | Previous surround, superseded by cabin.                                                               |
| `sofa.png`                                                      | Previous seating, superseded by furniture.                                                            |
| `summits.png`, `passes.png`                                     | Six rock and snow silhouettes, prepared in three rows per sheet.                                      |
| `hills.png`, `meadows.png`                                      | Three wooded slopes and three low profiles. Solid pixels below each crest close pinholes at overlaps. |
| `trees.png`                                                     | Four broadleaf crowns, four conifers and four groups of shoreline stones.                             |
| `sky.png`, `rain.png`                                           | Six separate cloud formations and a continuous 1224 × 408 heavy cloud deck.                           |

[The preparation script](../scripts/prepare-window-view.mjs) selects source cells, trims tree margins, resamples each illustration onto its working grid and thresholds its silhouette. It now tapers overlapping terrain, fills gaps from within each column and corrects blue conifer shadows. The full overcast sky retains its continuous colour range.

## Retained sources

[art/compartment](../art/compartment/) supplies the brass latch, rock outcrops and [five 16 × 12 bird poses](../art/compartment/bird-frames.json). [art/alpine-refinement](../art/alpine-refinement/) supplies retained plant sprites. Close-bank assets remain for existing terrain validation. The closest terrain now uses the new pasture strips and independent vegetation. [art/window-view](../art/window-view/) contains the previous seating, frame and range illustrations for historical comparison. See also [audio provenance](audio.md).

## Rebuild and verification

Run from the repository root with the locked dependencies installed.

```sh
npm run assets:prepare
npm run assets:validate
npm run assets:verify
npm run validate:world
```

Preparation reads fixed source sheets, writes PNGs, then measures dimensions, root anchors and terrain contacts for `src/world/asset-metadata.json`. Generated sprites never feed a subsequent colour pass. Validation compares the exact catalogue to disk, checks coverage and alpha, and examines terrain edges. Verification starts in an empty temporary directory, runs the complete processor twice in place, and compares SHA-256 hashes of all PNGs and metadata to the shipped files. The test covers identical dependencies and platform. Different image encoder versions may produce different bytes.
