# Runtime assets

The source tree was inspected on 9 December 2026. It contains 68 nature MegaKit glTFs, 176 village glTFs, 94 fantasy-prop glTFs, 36 older nature glTFs, 12 animated animal glTFs and 10 farm-building GLBs. Other source formats are retained in the repository but are outside Vite's public directory. Only curated runtime files are deployed.

## Preparation

Run `npm run assets` to regenerate 20 self-contained GLBs, `public/models/catalog.json` and `src/world/catalog.ts`. Run `npm run validate:assets` to check the generated models and embedded dependencies. NodeIO preserves skinning, UVs and all original animation tracks. Texture images are resized to at most 512 pixels per side, encoded as PNG, and embedded. Deduplication, welding and pruning remove unused data. Materials retain authored base-colour and normal textures; metallic is zero and roughness is at least 0.8. Mesh topology is not simplified.

The 20 models total 13.94 MiB before HTTP compression. Repeated textures are shared inside each GLB, not across separate GLBs. This choice keeps individual asset requests self-contained.

## Catalogue

Dimensions below are authored XYZ extents, in source units treated as metres. These are not the final scene sizes. Use the exported min/max bounds to centre XZ and offset the lower Y to terrain before scaling. The source flowers and animals are larger than their intended final presentation.

| ID          | XYZ extent            | Triangles |  KiB | Clips |
| ----------- | --------------------- | --------: | ---: | ----: |
| tree-1      | 4.311 × 7.265 × 4.578 |     6,265 |  898 |     0 |
| tree-2      | 4.464 × 7.643 × 4.276 |     5,648 |  831 |     0 |
| tree-3      | 4.063 × 9.425 × 4.241 |     3,505 |  708 |     0 |
| tree-5      | 3.671 × 7.006 × 4.220 |     3,182 |  665 |     0 |
| pine-1      | 4.945 × 7.317 × 4.538 |     3,947 |  663 |     0 |
| pine-2      | 5.728 × 7.376 × 5.221 |     3,648 |  646 |     0 |
| bush        | 1.915 × 1.582 × 1.965 |       900 |  115 |     0 |
| grass       | 0.639 × 1.334 × 0.737 |       155 |   24 |     0 |
| flowers     | 1.488 × 2.055 × 1.591 |       755 |  146 |     0 |
| fern        | 2.827 × 0.840 × 2.652 |       288 |   68 |     0 |
| rock        | 3.225 × 2.260 × 2.989 |       342 |  157 |     0 |
| roof        | 5.513 × 4.229 × 9.683 |     3,116 |  768 |     0 |
| wall        | 2.000 × 3.125 × 0.406 |        86 |  885 |     0 |
| window-wall | 2.000 × 3.123 × 0.406 |        96 | 1234 |     0 |
| door-wall   | 2.000 × 3.123 × 0.406 |        92 | 1231 |     0 |
| chimney     | 0.946 × 3.178 × 1.000 |       618 |  716 |     0 |
| fence       | 2.064 × 0.838 × 0.120 |        40 |  351 |     0 |
| barrel      | 0.698 × 0.898 × 0.698 |       824 |  683 |     0 |
| cow         | 2.312 × 4.587 × 8.067 |     2,450 | 1715 |    13 |
| deer        | 1.459 × 4.274 × 4.397 |     2,098 | 1776 |    13 |

The generated catalogue also records original source paths, material and texture names, exact bounds, byte sizes and animation names. Animal entries include precise skinned-mesh envelopes sampled at 41 times through each of Idle, Eating and Walk. Use their union with an additional safety margin when reserving grazing areas. Samples are not a mathematical bound on all possible animations. Other clips are retained but should not be used without validating their movement envelopes.

## Architecture modules

The selected plaster walls are 2 metres wide and approximately 3.123 metres high. They are authored along X, with wall thickness along Z. A roof labelled 4x8 has actual outer extents of 5.513 by 9.683 metres because it includes eaves, roof trim and overhang. Its authored Y ranges from -0.516 to 3.713. Do not treat its origin as its lower surface. Rotate side walls by a quarter turn and join 2 metre modules into a closed 4 by 8 metre shell before adding the roof. Ground the foundation as a whole and reserve its entire transformed footprint before vegetation. The chimney is deliberately taller than the visible portion and must be sunk through the roof as an intentional contact.

## Rights and exclusions

Nature, Medieval Village and Fantasy Props MegaKits are by Quaternius and are CC0-1.0 according to the original included License_Standard.txt files. Animated animals are also Quaternius CC0-1.0 according to their included License.txt. Copies of all four notices are retained in public/licenses with line endings and trailing whitespace normalized. The original source notices remain unchanged. Creator: [Quaternius](https://quaternius.com). Licence: [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/).

The farm-building bundle has no included licence or reliable source attribution. None of its files are copied into the runtime application. Farms can use the verified village materials and custom geometry. The older nature collection is licensed but is not required by this curated set. Crops and the train source pack only supply FBX, OBJ or Blender formats and were not copied into the runtime.

Source preview imagery was inspected to understand the authored foliage silhouette and painterly textures. The final renderer must still control saturation, lighting, scale and fog; the pack preview is not evidence of the runtime appearance.

## Foliage alpha check

The original and converted common-tree leaf materials use MASK alpha mode, cutoff 0.2 and double-sided rendering. The source leaf PNG is RGBA at 1024 pixels; resizing to 512 retains its alpha channel. Pixels below the material cutoff occupy 76.25% of the original image and 76.21% of the runtime image, so silhouette coverage is preserved. Tree 3 provides a narrower, taller crown; tree 5 provides a smaller, irregular crown. Trees 1 and 2 alone have similar stocky trunks.
