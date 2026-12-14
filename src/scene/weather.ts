import { HEIGHT, hash } from '../world/generation';
import type { Atmosphere } from './atmosphere';
export function drawWeather(
  ctx: CanvasRenderingContext2D,
  w: number,
  t: number,
  seed: number,
  a: Atmosphere,
  motion: boolean,
  open: boolean,
) {
  if (a.rain > 0.025 && motion) {
    ctx.fillStyle = '#d3e2e5';
    ctx.globalAlpha = a.rain * 0.4;
    for (let i = 0; i < w / 7; i++) {
      const x = Math.floor((hash(i, 18, seed) * w + t * 18) % w),
        y = Math.floor((hash(i, 28, seed) * HEIGHT + t * (156 + hash(i, 12, seed) * 75)) % HEIGHT);
      ctx.fillRect(x, y, 1, 4);
      ctx.fillRect(x + 1, y + 4, 1, 3);
    }
    ctx.globalAlpha = 1;
  }
  if (a.wetness < 0.025) return;
  for (let i = 0; i < w / 7; i++) {
    const x = Math.floor(hash(i, 218, seed) * w);
    const travel = motion ? t * (0.4 + hash(i, 229, seed) * 1.2) : 0;
    const y = Math.floor((hash(i, 309, seed) * HEIGHT + travel) % HEIGHT);
    if (open && y > HEIGHT * 0.79) continue;
    const tall = 2 + Math.floor(hash(i, 12, seed) * 4);
    ctx.globalAlpha = a.wetness * 0.26;
    ctx.fillStyle = '#354f61';
    ctx.fillRect(x, y, 2, tall);
    ctx.globalAlpha = a.wetness * 0.56;
    ctx.fillStyle = '#d4e3df';
    ctx.fillRect(x, y, 1, tall - 1);
  }
  ctx.globalAlpha = 1;
}
