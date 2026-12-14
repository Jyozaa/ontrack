import { chromium } from '@playwright/test';
import fs from 'node:fs/promises';
const output = '.verification/screenshots';
await fs.mkdir(output, { recursive: true });
const browser = await chromium.launch();
const context = await browser.newContext({
  viewport: { width: 1440, height: 900 },
  deviceScaleFactor: 1,
});
const page = await context.newPage(),
  errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text());
});
page.on('response', (r) => {
  if (r.status() >= 400) errors.push(r.url());
});
await page.addInitScript(() =>
  localStorage.setItem('ontrack.preferences', JSON.stringify({ seed: 42, position: 0, speed: 0 })),
);
await page.goto('http://127.0.0.1:5173');
await page.locator('.app:not(.is-loading)').waitFor();
await page.waitForTimeout(1550);
async function shot(name, settings, delay = 160) {
  await page.evaluate((p) => window.__ontrack.set(p), settings);
  await page.waitForTimeout(delay);
  await page.screenshot({ path: output + '/' + name + '.png' });
}
await shot('carriage', {});
await shot('open-lake', { position: 1000, view: 'immersive' }, 4000);
await shot('rocky-shore', { position: 140 });
await shot('mountains', { position: 2700 });
await shot('forest', { position: 546 });
await shot('foreground', { position: 1250 });
await shot('rain', { view: 'standard', weather: 'rain', hour: 0, readingLight: true }, 14500);
await page.setViewportSize({ width: 390, height: 844 });
await shot('mobile', { weather: 'clear', hour: 14.5, readingLight: false, position: 30 }, 14500);
await page.setViewportSize({ width: 1280, height: 800 });
await shot('moving', { speed: 8, position: 470, view: 'immersive' }, 4000);
// Capture the composed canvas directly at its logical pixel resolution.
const recording = await page.locator('canvas').evaluate(async (canvas) => {
  const stream = canvas.captureStream(30);
  const recorder = new MediaRecorder(stream, {
    mimeType: 'video/webm;codecs=vp9',
    videoBitsPerSecond: 4200000,
  });
  const chunks = [];
  recorder.ondataavailable = (e) => chunks.push(e.data);
  const stopped = new Promise((resolve) => {
    recorder.onstop = resolve;
  });
  recorder.start();
  await new Promise((resolve) => setTimeout(resolve, 9000));
  recorder.stop();
  await stopped;
  stream.getTracks().forEach((track) => track.stop());
  const blob = new Blob(chunks, { type: 'video/webm' });
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result.split(',')[1]);
    reader.readAsDataURL(blob);
  });
});
await fs.writeFile('.verification/journey.webm', Buffer.from(recording, 'base64'));
await browser.close();
console.log({ output, errors });
if (errors.length) process.exitCode = 1;
