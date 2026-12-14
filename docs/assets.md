# Alpine artwork provenance

All 35 runtime PNGs in `public/alpine/` were created for this implementation with the built-in OpenAI image-generation tool on 14 December 2026. The exact prompt set is retained in [art-prompts.json](art-prompts.json). Generated sheets were inspected before runtime extraction.

| Runtime assets                     | Source sheet and preparation                                                                                         |
| ---------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| massif, ridge                      | Two-row isolated mountain artwork                                                                                    |
| crags, glacier                     | Additional contrasting cliff and glacial formations. The clipped eastern foothill of crags was tapered into a valley |
| pine-1 through pine-6              | Six separate spruce variations                                                                                       |
| fir-1 through fir-4, willow, rowan | Detailed foliage sheet, matte cleanup and palette matching                                                           |
| bank-1 through bank-4              | Four granite and meadow outcrops                                                                                     |
| grove-1, grove-2                   | Forested shoreline groups                                                                                            |
| meadow-1, meadow-2                 | Two grass banks with integrated trees                                                                                |
| slope-1, slope-2                   | Two distant forested hillside formations                                                                             |
| cloud-1 through cloud-8            | Separate cloud silhouettes from two sheets                                                                           |
| cabin                              | Original transparent panoramic-window carriage overlay                                                               |

Extraction crops isolated source elements, thresholds residual matte alpha, removes detached dust, downsamples to a consistent fine pixel grid and limits material palettes. Foliage shadows receive cooler colour variation. The carriage saturation and contrast are restrained. Contact profiles and planting coordinates in `src/world/shorelines.json` were measured from the cleaned sprite alpha and vegetation pixels.

The PNGs total 2,536,397 bytes. `npm run assets:validate` verifies catalogue coverage, dimensions and transparent/opaque alpha values. The deployed images are the authoritative finished artwork.

The supplied landscape images and Steam materials were used for artistic and experience study. Their pixels are absent from the runtime sprites. Generated artwork is recorded as AI-generated project artwork, without a third-party asset-pack licence claim or an exclusivity claim.

The former 3D sources remain available in repository history and the retained source-pack folders. The active runtime uses the new PNG catalogue. Existing CC0 recordings and audio licensing remain documented in [audio.md](audio.md).
