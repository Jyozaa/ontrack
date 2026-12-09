# Ontrack

A browser-based ambient train journey, built with React, TypeScript and Three.js. A fixed panoramic window and upholstered seats frame a seeded countryside. The train runs independently of the focus timer.

## Run locally

Use Node.js 22.12 or newer and npm.

```sh
npm ci
npm run dev
```

Open the local address printed by Vite. Sound starts after selecting **Listen to the journey**. No account or backend is required. Tasks, sessions, route position and preferences stay in this browser's local storage. Returning to the page restores the timer's timestamp, including time spent away.

## The carriage

The dock opens the focus timer, tasks, independent sound mixer, route controls, time and weather, journal and settings. Focus, short and long breaks, stopwatch and unlimited sessions support pause, resume and reset. Tasks can be edited, reordered, completed and attached to sessions. The journal records focus time, completed tasks and recent sessions.

The route moves through meadows, farms, villages, woodland, lakes and mountain valleys. Buildings use assembled village modules, with gardens and fences. Grazing animals, windmills, birds, stations, a river bridge, a passing train and a mountain tunnel belong to the landscape. Clear, overcast, rain and fog blend gradually. Choose a fixed time, an accelerated cycle or local time.

Use **I** for immersive mode, **F** for the timer, **M** for sound and **Esc** to close a panel or reveal controls. In immersive mode, move towards the bottom edge, use Tab, or tap the small handle. Settings also offer a minimal view, reduced motion, optional carriage sway and a reading light. **Save a postcard** downloads the actual current scene.

## Build and deploy

```sh
npm run build
npm run preview
```

Deploy the contents of `dist/` to any static HTTPS host. The relative Vite base supports a GitHub Pages project subdirectory. Configure that host's build command as `npm run build` and output directory as `dist`. No API keys or environment variables are needed. The repository includes source art outside `public/`; Vite deploys only the curated runtime assets.

## Verify

```sh
npm run lint
npm run typecheck
npm test
npm run assets:validate
npm run validate:world
npx playwright install chromium
npm run test:e2e
npm run build
```

The Playwright configuration starts Vite when needed. Local macOS tests use Metal; CI uses SwiftShader. Set `ONTRACK_SOFTWARE_RENDERING=1` to reproduce software rendering locally. The long world validator covers 100 deterministic seeds, adjacent chunks, terrain seams, full placement bounds and sampled animal movement.

Development settings include a placement-bounds overlay with renderer statistics. The development-only `window.__ontrack` interface provides preference changes and statistics for scripted journey inspection. `node scripts/capture-scenes.mjs` captures the supported scenes and panels. `node scripts/profile-journey.mjs` measures two accelerated 48 km residency passes and two minutes of continuous movement. Their output goes to ignored `.verification/`.

## Asset preparation

Runtime GLBs and audio are already committed, so conversion is unnecessary for a fresh clone. To regenerate them from the retained source packs:

```sh
npm run assets
npm run audio:prepare
```

Audio preparation requires FFmpeg. Model preparation uses the installed glTF Transform and Sharp packages. The generated catalogue records source paths, actual bounds, textures, licence sources and sampled animation envelopes. No file from the unverified farm-building bundle or Kohi's unverified recordings is distributed by the application.

Read [asset provenance](docs/assets.md), [audio preparation](docs/audio.md), [research decisions](docs/design.md) and [verification](docs/verification.md) for scope, evidence and limitations.
