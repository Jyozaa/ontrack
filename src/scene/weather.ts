import { HEIGHT, hash } from '../world/generation';
import type { Atmosphere } from './atmosphere';
export function drawWeather(
  ctx: CanvasRenderingContext2D,
  width: number,
  t: number,
  seed: number,
  a: Atmosphere,
  motion: boolean,
  open: boolean,
) {
  const scale = ctx.getTransform().a;
  const pixel = (v: number) => Math.round(v * scale) / scale;
  if (a.rain > 0.025 && motion) {
    ctx.fillStyle = '#d3e2e5';
    ctx.globalAlpha = a.rain * 0.3;
    for (let i = 0; i < width / 9; i++) {
      const x = pixel((hash(i, 18, seed) * width + t * 12) % width);
      const y = pixel((hash(i, 28, seed) * HEIGHT + t * (130 + hash(i, 12, seed) * 58)) % HEIGHT);
      ctx.fillRect(x, y, 0.55, 4);
      ctx.fillRect(x + 0.5, y + 4, 0.55, 2);
    }
    ctx.globalAlpha = 1;
  }
  if (a.wetness < 0.025) return;
  if (open) {
    const pane = new Path2D();
    pane.rect(0, 0, width, 249);
    ctx.clip(pane);
  }
  for (let i = 0; i < width / 9; i++) {
    const x = pixel(hash(i, 218, seed) * width);
    const phase = (t * (0.013 + hash(i, 229, seed) * 0.008) + hash(i, 309, seed)) % 1;
    const resting = hash(i, 310, seed) * HEIGHT;
    // Two beads meet in a vertical channel before the joined drop runs down.
    const running = motion && phase > 0.73;
    const fall = running ? (phase - 0.73) / 0.27 : 0;
    const y = pixel((resting + fall * HEIGHT * 0.8) % HEIGHT);
    if (open && y > 249) continue;
    const tall = running ? 4 + fall * 8 : 2 + hash(i, 12, seed) * 2;
    ctx.globalAlpha = a.wetness * 0.24;
    ctx.fillStyle = '#354f61';
    ctx.fillRect(x, y, 1.5, tall);
    ctx.globalAlpha = a.wetness * 0.55;
    ctx.fillStyle = '#d4e3df';
    ctx.fillRect(x, y, 0.5, tall - 1);
    if (!running && phase > 0.56) {
      const separation = (0.73 - phase) * 30;
      ctx.globalAlpha = a.wetness * 0.4;
      ctx.fillRect(x, y - separation, 1, 2);
    }
  }
  ctx.globalAlpha = 1;
}
