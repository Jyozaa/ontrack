# Ontrack

An ambient alpine train journey with focus tools, built with React, TypeScript and Canvas 2D. Original pixel sprites form independently moving mountain ranges, forests, rocky shores and water reflections.

## Run locally

Use Node.js 22.12 or newer and npm.

```sh
npm ci
npm run dev
```

Sound starts after selecting **Listen to the journey**. Tasks, sessions, route position, audio levels and preferences stay in local storage. Focus sessions use wall time and restore across reloads.

The dock opens focus and break timers, stopwatch, unlimited focus, tasks, the sound mixer, journey controls, time and weather, journal and settings. Use **I** for immersive mode, **F** for focus, **M** for sound and **Esc** to reveal controls or close a panel. The journey can decelerate to rest while clouds and water continue moving. Reduced motion stills environmental animation. Postcards save the current composed canvas.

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

The development-only `window.__ontrack` interface changes preferences and reports rendering metrics. With the development server running, `node scripts/capture-scenes.mjs` saves screenshots and a nine-second journey recording. `node scripts/profile-journey.mjs` measures bounded residency across 600 seeks and two minutes of continuous travel. Outputs go to `.verification/`.

Read [architecture and references](docs/design.md), [asset provenance](docs/assets.md), [audio](docs/audio.md) and [verification](docs/verification.md). This implementation is on the `pixel-art` branch for artistic review.
