# Window light and colour

![Daylight on the walnut surround, red velvet seats and alpine lake](sunlight/position-0.png)

## What changed

I compared the previous carriage with the [On Track Steam gallery and trailer](https://store.steampowered.com/app/2836290/On_Track/). In the daylight views, sunlight catches the left inner wall and the lower edge of the opening. A shaded upper edge gives the wall depth. Broad, quiet areas around the window let the vivid sky and foliage carry the view.

The earlier compartment lit both sides evenly and surrounded the view with several competing bands of brown. A second blurred copy of each landscape sprite softened the trees and ridges, while a grey tint weakened their colours. This revision replaces the surround with original artwork and removes that blur pass.

- A continuous walnut wall curves into a sunlit sill and a shaded right side. The wall grain stays at native density above and below the opening. The brass latch sits against the lip.
- The sofas still face each other. Deep red velvet, warm orange piping and darker folds separate them from the wood. Cloud cover softens the light on the sill and seats. Night shifts the window recess towards violet.
- A deeper blue sky, lighter cloud edges, yellow-green slopes and turquoise water give the exterior more colour. Grass colours change selectively, keeping snow and stone distinct. Distant mountains still carry more atmospheric tint than the nearer ranges.
- The preparation step no longer blurs the seat, window or grass. Scenery uses a single draw on the shared logical grid, with antialiasing when shrinking large sources. Projection still uses nearest sampling. Fixed grain is limited to 3/255 opacity.

## Comparisons

Both daylight comparisons use seed 42, clear weather, immersive mode and a 1440 × 900 viewport at DPR 1. The previous screens come from `c93340e`.

| View                  | Previous                                      | Current                             |
| --------------------- | --------------------------------------------- | ----------------------------------- |
| Lake at 0 m           | [Before](window-view/after/position-0.png)    | [After](sunlight/position-0.png)    |
| Meadow at 1,250 m     | [Before](window-view/after/position-1250.png) | [After](sunlight/position-1250.png) |
| Portrait at 390 × 844 | [Before](window-view/after/portrait.png)      | [After](sunlight/portrait.png)      |

See the [night view](sunlight/night.png), [rain view](sunlight/rain.png) and [22-second silent journey](sunlight/journey.mp4). The recording runs at 25 fps. I inspected its individual frames alongside the snapshots from eight journey positions, including the forested bay and the snow saddle.

## Verification

A new browser test checks the contrast between the illuminated and shaded sides of the recess. It compares every pixel in the rain mask with the window cutout at four sizes. The first version exposed rounding differences between CPU and GPU canvases. Sharing the same backing dimensions, padding and canvas settings resolved the mismatch. A separate nine-size check found zero mismatched pixels after the fix.

Lint, type checking, 52 unit tests, the production build, asset validation and world validation passed. An isolated rebuild reproduced all 50 runtime PNGs and the metadata byte for byte. All 20 browser tests passed on both Metal and the software graphics path in Playwright Chromium.

The [45-second Chromium measurement](sunlight/performance.json) used a 1440 × 900 viewport at DPR 2, Metal, audio and video recording. Median frame time was 16.7 ms and p99 was 16.8 ms. There were no recorded errors during travel or the subsequent 400 seeks. Rendering stopped during the ten-second idle check. This clear-weather sample preceded the rain mask correction. A fresh daylight capture after the correction matched byte for byte. The [earlier endurance runs](window-view-refinement.md#extended-journeys) cover the previous artwork. Physical mobile devices and other browser engines were outside this check.
