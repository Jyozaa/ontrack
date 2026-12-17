import { chromium } from '@playwright/test';
import { mkdir, rename } from 'node:fs/promises';
const phase = process.argv[2] ?? 'final';
const selected = process.argv.slice(3);
const folder = '.verification/alpine/' + phase;
const url =
  process.env.ONTRACK_RENDER_URL ?? 'http://127.0.0.1:' + (phase === 'before' ? 5175 : 5173);
const views = [
  ['default', 1440, 900],
  ...[
    0, 140, 240, 395, 546, 645, 850, 970, 1000, 1250, 1661, 1999, 2700, 3405, 4800, 5183, 8100,
  ].map((position) => ['position-' + position, 1440, 900, position]),
  ['woodland', 1440, 900, 3314],
  ['bay', 1440, 900, 13921],
  ['reading', 1440, 900, 0, 0],
  ['cloudy', 1440, 900, 2700, 14.5, 'overcast'],
  ['evening', 1440, 900, 0, 19],
  ['open', 1440, 900, 0, 14.5, 'rain'],
  ['village-night', 1440, 900, 5183, 0],
  ['dawn', 1440, 900, 140, 7],
  ['landscape', 844, 390],
  ['night', 1440, 900, 0, 0],
  ['rain', 1440, 900, 0, 14.5, 'rain'],
  ['fog', 1440, 900, 0, 14.5, 'fog'],
  ['dusk', 1440, 900, 0, 17.5],
  ['ultrawide', 2560, 1080, 140],
  ['grid360', 640, 360],
  ['grid540', 960, 540],
  ['grid600', 1067, 600],
  ['portrait-controls', 390, 844],
  ['tablet-controls', 820, 1180],
  ['landscape-controls', 844, 390],
  ['portrait', 390, 844],
  ['tablet', 820, 1180],
  ['laptop', 1366, 768],
  ['wide', 1920, 1080],
  ['retina', 1440, 900, 0, 14.5, 'clear', 2],
  ['fractional', 1366, 768, 546, 14.5, 'clear', 1.25],
  ['tablet15', 820, 1180, 0, 14.5, 'clear', 1.5],
  ['phone3', 390, 844, 0, 14.5, 'clear', 3],
];
const clips = {
  journey: [0, 14.5, 'clear', 8, 27],
  fishing: [214, 14.5, 'clear', 5, 21],
  pasture: [3160, 14.5, 'clear', 18, 23],
  starlight: [5140, 0, 'clear', 8, 14],
  shower: [144, 14.5, 'rain', 8, 13],
};
for (const [name, [position, hour, weather]] of Object.entries(clips)) {
  if (selected.includes(name)) views.push([name, 1440, 900, position, hour, weather]);
}
await mkdir(folder, { recursive: true });
const browser = await chromium.launch({
  args:
    process.env.ONTRACK_SOFTWARE_RENDERING === '1'
      ? ['--disable-webgl']
      : process.platform === 'darwin'
        ? ['--use-angle=metal', '--enable-gpu']
        : [],
});
try {
  for (const [
    name,
    width,
    height,
    position = 0,
    hour = 14.5,
    weather = 'clear',
    deviceScaleFactor = 1,
  ] of views) {
    if (selected.length && !selected.includes(name)) continue;
    const recording = Object.hasOwn(clips, name);
    const viewport = { width, height };
    const page = await browser.newPage({
      viewport,
      deviceScaleFactor,
      recordVideo: recording ? { dir: folder, size: viewport } : undefined,
    });
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.addInitScript(
      (p) => localStorage.setItem('ontrack.preferences', JSON.stringify(p)),
      {
        readingLight: name === 'reading',
        windowOpen: name === 'open' || name === 'shower',
        carriageMotion: name === 'fishing',
        seed: name === 'woodland' ? 17 : name === 'bay' ? 128 : 42,
        position,
        hour,
        timeMode: 'fixed',
        speed: recording ? clips[name][3] : 0,
        weather,
        reducedMotion: !recording,
        view: name === 'default' || name.endsWith('-controls') ? 'standard' : 'immersive',
      },
    );
    await page.goto(url);
    await page.locator('.app:not(.is-loading)').waitFor();
    await page.waitForFunction(() => window.__ontrack?.stats()?.renderedFrames > 0);
    const video = page.video();
    if (recording) await page.waitForTimeout(clips[name][4] * 1000);
    else {
      await page.waitForFunction(
        () => getComputedStyle(document.querySelector('.scene-host canvas')).opacity === '1',
      );
      await page.waitForTimeout(680);
      await page.screenshot({ path: folder + '/' + name + '.png' });
    }
    const stats = await page.evaluate(() => window.__ontrack.stats());
    console.log(name, stats.waterMode, stats.position);
    await page.close();
    if (video) await rename(await video.path(), folder + '/' + name + '.webm');
    if (errors.length) throw Error(errors.join('\n'));
  }
} finally {
  await browser.close();
}
