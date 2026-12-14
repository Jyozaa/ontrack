import { HEIGHT, WATERLINE, hash } from '../world/generation';

// All reflection samples come from the same camera frame as the visible bank.
// Vertical compression gives a low viewing angle. Short, unequal scanline runs
// displace the reflected colour in both axes without translating the waterline.
export function lake(
  ctx: CanvasRenderingContext2D,
  scene: HTMLCanvasElement,
  w: number,
  pos: number,
  t: number,
  seed: number,
) {
  const depth = HEIGHT - WATERLINE;
  const grade = ctx.createLinearGradient(0, WATERLINE, 0, HEIGHT);
  grade.addColorStop(0, '#537d8a');
  grade.addColorStop(0.55, '#487b93');
  grade.addColorStop(1, '#396c82');
  ctx.fillStyle = grade;
  ctx.fillRect(0, WATERLINE, w, depth);
  for (let y = 0; y < depth; y += 2) {
    const envelope = Math.min(1, y / 48);
    const py =
      WATERLINE -
      1 -
      Math.min(
        WATERLINE - 1,
        Math.round(
          y * 1.57 +
            envelope * (2 * Math.sin(y * 0.28 + t * 0.71) + 2 * Math.sin(y * 0.62 - t * 0.41)),
        ),
      );
    ctx.globalAlpha = 0.55 - (0.42 * y) / depth;
    // The endpoints are shared by adjacent spans. Near-surface wavelets
    // bend different parts of a reflected crown in different directions.
    const span = 192,
      origin = pos * 2.9 - w / 2;
    const start = Math.floor(origin / span);
    const warp = (cell: number) =>
      Math.round(
        envelope *
          (Math.sin(y * 0.48 + t * 0.46 + cell * 1.7) * 3.4 +
            Math.sin(y * 0.15 - t * 0.33 + cell * 0.74) * 4.8),
      );
    let shift = warp(start);
    for (let cell = start; cell * span < origin + w; cell++) {
      const edge = Math.round(cell * span - origin),
        next = warp(cell + 1);
      const sx = Math.max(0, edge),
        end = Math.min(w, edge + span);
      const offset = (x: number) => Math.round(shift + ((next - shift) * (x - edge)) / span);
      const dx = sx + offset(sx),
        de = end + offset(end);
      ctx.drawImage(scene, sx, py, end - sx, 1, dx, WATERLINE + y, de - dx, 2);
      shift = next;
    }
  }
  ctx.globalAlpha = 1;
  const left = pos * 3.2 - w / 2;
  for (let row = 0; row < 45; row++) {
    const y = WATERLINE + 2 + Math.round(row * row * 0.103 + row * 0.42);
    const spacing = 39 + row;
    for (let i = Math.floor(left / spacing) - 1; i <= Math.ceil((left + w) / spacing); i++) {
      const r = hash(i, row + 83, seed);
      const phase = t * (0.28 + r * 0.47) + r * 31 + row;
      const crest = Math.sin(phase);
      if (crest < -0.3) continue;
      const x = Math.round(i * spacing + r * spacing - left + Math.sin(phase * 0.71) * 2);
      ctx.globalAlpha = (0.09 + 0.4 * r) * (0.55 + 0.45 * crest);
      ctx.fillStyle = r > 0.35 ? '#e2f2e9' : '#325f74';
      const len = Math.round(2 + (3 + row * 0.56) * r * (1 + crest));
      ctx.fillRect(x, y, len, 1);
      if (r > 0.72) ctx.fillRect(x + len + 3, y - 1, Math.max(1, Math.floor(len * 0.32)), 1);
    }
  }
  ctx.globalAlpha = 1;
}

export class SpriteReflections {
  private images = new Map<ImageBitmap, HTMLCanvasElement>();
  draw(
    ctx: CanvasRenderingContext2D,
    img: ImageBitmap,
    x: number,
    y: number,
    w: number,
    h: number,
    t: number,
    phase: number,
    contact: readonly number[] = [1],
  ) {
    let mirror = this.images.get(img);
    if (!mirror) {
      mirror = document.createElement('canvas');
      mirror.width = img.width;
      mirror.height = Math.ceil(img.height * 1.48);
      const paint = mirror.getContext('2d')!;
      paint.imageSmoothingEnabled = false;
      for (let col = 0; col < contact.length; col++) {
        const fraction = contact[col];
        const toe = Math.round(img.height * fraction);
        const depth = Math.round(toe * 0.48);
        const sx = Math.round((col * img.width) / contact.length),
          ex = Math.round(((col + 1) * img.width) / contact.length);
        for (let row = 0; row < depth; row++) {
          paint.globalAlpha = 0.48 * (1 - row / depth);
          const sy = Math.max(0, toe - 1 - Math.round(row / 0.48));
          paint.drawImage(img, sx, sy, ex - sx, 1, sx, toe + row, ex - sx, 1);
        }
      }
      this.images.set(img, mirror);
    }
    const first = Math.floor(img.height * Math.min(...contact));
    for (let sy = first; sy < mirror.height; sy += 6) {
      const rows = Math.min(6, mirror.height - sy);
      const depth = Math.max(0, (sy - img.height) / img.height);
      const shift = Math.round(Math.sin(sy * 0.21 + phase + t * 0.65) * Math.min(3, depth * 8));
      ctx.drawImage(
        mirror,
        0,
        sy,
        img.width,
        rows,
        Math.round(x - w / 2) + shift,
        Math.round(y - h + (sy * h) / img.height),
        Math.round(w),
        Math.ceil((rows * h) / img.height),
      );
    }
  }
  dispose() {
    for (const image of this.images.values()) image.width = 1;
    this.images.clear();
  }
}
