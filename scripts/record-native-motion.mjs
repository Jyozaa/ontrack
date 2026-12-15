import { chromium } from '@playwright/test';
import fs from 'node:fs/promises';
const phase = process.argv[2] ?? 'after';
const url =
  process.env.ONTRACK_RENDER_URL ??
  (phase === 'before' ? 'http://127.0.0.1:5174' : 'http://127.0.0.1:5173');
const out = process.env.ONTRACK_RECORD_DIR ?? '.verification/refinement/' + phase;
await fs.mkdir(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-angle=metal', '--enable-gpu'] });
const scenarios = [
  { name: 'slow', speed: 0.5, width: 1440, height: 900, dpr: 2 },
  { name: 'default', speed: 8, width: 1440, height: 900, dpr: 2 },
  { name: 'maximum', speed: 20, width: 1440, height: 900, dpr: 2 },
  { name: 'portrait', speed: 8, width: 390, height: 844, dpr: 3 },
  { name: 'laptop', speed: 8, width: 1280, height: 800, dpr: 1 },
  { name: 'accelerate', speed: 0, target: 20, width: 1440, height: 900, dpr: 2 },
  { name: 'brake', speed: 8, target: 0, width: 1440, height: 900, dpr: 2 },
  { name: 'stationary', speed: 0, width: 1440, height: 900, dpr: 2 },
];
for (const scene of scenarios) {
  const context = await browser.newContext({
    viewport: { width: scene.width, height: scene.height },
    deviceScaleFactor: scene.dpr,
  });
  const page = await context.newPage();
  await page.addInitScript(
    (s) =>
      localStorage.setItem(
        'ontrack.preferences',
        JSON.stringify({ position: 546, speed: s.speed, view: 'immersive' }),
      ),
    scene,
  );
  await page.goto(url);
  await page.locator('.app:not(.is-loading)').waitFor();
  await page.waitForTimeout((scene.speed / 1.8) * 1000 + 1000);
  const data = await page.locator('canvas').evaluate(async (canvas, target) => {
    const stream = canvas.captureStream(60),
      recorder = new MediaRecorder(stream, {
        mimeType: 'video/webm;codecs=vp9',
        videoBitsPerSecond: 9000000,
      }),
      chunks = [];
    recorder.ondataavailable = (e) => chunks.push(e.data);
    const stop = new Promise((resolve) => {
      recorder.onstop = resolve;
    });
    recorder.start();
    if (target !== null) window.__ontrack.set({ speed: target });
    await new Promise((resolve) => setTimeout(resolve, 6500));
    recorder.stop();
    await stop;
    stream.getTracks().forEach((t) => t.stop());
    const blob = new Blob(chunks);
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result.split(',')[1]);
      reader.readAsDataURL(blob);
    });
  }, scene.target ?? null);
  await fs.writeFile(out + '/' + scene.name + '-native.webm', Buffer.from(data, 'base64'));
  await context.close();
  console.log(scene.name);
}
await browser.close();
