import type { AssetLibrary } from './assets';
import { activeBirds, birdPose, birdOpacity } from '../world/birds';
export function drawBirds(
  ctx: CanvasRenderingContext2D,
  art: AssetLibrary,
  width: number,
  t: number,
  seed: number,
  night: number,
  rain: number,
  near: boolean,
) {
  let count = 0;
  const scale = ctx.getTransform().a;
  for (const event of activeBirds(seed, t, night, rain)) {
    if (event.near !== near) continue;
    for (let i = 0; i < event.count; i++) {
      const p = birdPose(event, i, t, width, seed),
        h = Math.round((p.width * 12) / 16);
      const image = art.raster('bird-flight', p.width, h, false, {
        left: p.frame * 16,
        top: 0,
        width: 16,
        height: 12,
      });
      const x = Math.round(p.x * scale) / scale,
        y = Math.round(p.y * scale) / scale;
      ctx.save();
      ctx.globalAlpha = birdOpacity(event, night, rain);
      ctx.translate(x, y);
      ctx.scale(event.direction, 1);
      ctx.drawImage(image, -p.width / 2, -h / 2);
      ctx.restore();
      if (x >= 0 && x < width) count++;
    }
  }
  return count;
}
