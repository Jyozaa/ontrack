# Ontrack

An ambient alpine train journey with focus tools, built with React, TypeScript and Canvas 2D, with a small WebGL water pass. Original pixel artwork shares one displayed pixel grid across mountains, forests, rocky shores, plants and the smoked oak carriage.

## Run locally

Use Node.js 22.12 or newer and npm.

```sh
npm ci
npm run dev
```

Sound starts after selecting **Listen to the journey**. Tasks, sessions, route position, audio levels and preferences stay in local storage. Focus sessions use wall time and restore across reloads.

The dock opens focus and break timers, stopwatch, unlimited focus, tasks, the sound mixer, journey controls, time and weather, journal and settings. Use **I** for immersive mode, **F** for focus, **M** for sound and **Esc** to reveal controls or close a panel. The journey can decelerate to rest while clouds and water continue moving. Reduced motion stills environmental animation. With the train stopped and lighting settled, the renderer sleeps until a setting changes. Postcards save the current composed canvas.

## Build and verify

```sh
npm run lint
npm run typecheck
npm test
npm run assets:validate
npm run validate:world
npx playwright install chromium
npm run test:e2e
npm run build
npm run preview
```

Deploy the contents of `dist/` to a static HTTPS host. The relative Vite base supports project subdirectories. Runtime artwork and the existing licensed audio are committed. Audio can be regenerated with `npm run audio:prepare`, which requires FFmpeg.

Balanced graphics use native backing pixels through DPR 3. Software graphics use a lower resolution Canvas water fallback. Every asset is rasterised onto the same logical art grid before compositing, preserving crisp pixels at different source resolutions.

The development and benchmark-only `window.__ontrack` interface changes preferences and reports rendering metrics. `npm run assets:prepare` rebuilds the refinement artwork from the committed source sheets. Browser verification scripts and their server setup are documented in [current refinement report](docs/compartment-refinement.md). Outputs go to `.verification/`.

Read [architecture](docs/design.md), [current refinement and comparisons](docs/compartment-refinement.md), [asset provenance](docs/assets.md), [audio](docs/audio.md) and [verification](docs/compartment-refinement.md#checks-and-measurements). This implementation is on the `pixel-art` branch for artistic review.
