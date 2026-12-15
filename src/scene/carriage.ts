import type { AssetLibrary } from './assets';
import type { SpriteName } from '../world/catalog';
import { surface } from './surface';
import { compartmentLayout, type CompartmentLayout } from './compartment';

export class Carriage {
  private buffer = surface(1, 1);
  private signature = '';
  private geometry: CompartmentLayout | null = null;
  private aperture: Path2D | null = null;
  private openingBottom = 0;

  constructor(private art: AssetLibrary) {}

  private layout(width: number, height: number) {
    if (this.geometry?.width !== width || this.geometry?.height !== height) {
      this.geometry = compartmentLayout(width, height);
      this.aperture = null;
    }
    return this.geometry;
  }

  private measureOpening(layout: CompartmentLayout) {
    const { width, height } = layout;
    // Match the visible buffer's backend and padding. GPU and CPU nearest samples
    // can disagree at half-pixel boundaries along the curved glass.
    const pad = Math.ceil(layout.unit * 2);
    const mask = surface(width, height + pad * 2);
    mask.translate(0, pad);
    this.wall(mask, layout, false);
    const middle = Math.floor(width / 2);
    const { data } = mask.getImageData(0, pad, width, height);
    mask.canvas.width = 1;
    const aperture = new Path2D();
    this.openingBottom = 0;
    // Read the connected opening between opaque rails. The authored alpha becomes the weather clip.
    let entered = false;
    for (let y = 0; y < height; y++) {
      const offset = y * width * 4 + 3;
      if (data[offset + middle * 4]) {
        if (entered) break;
        continue;
      }
      entered = true;
      let left = middle,
        right = middle + 1;
      while (left > 0 && !data[offset + (left - 1) * 4]) left--;
      while (right < width && !data[offset + right * 4]) right++;
      aperture.rect(left, y, right - left, 1);
      this.openingBottom = y + 1;
    }
    this.aperture = aperture;
  }

  clipWindow(ctx: CanvasRenderingContext2D, sway: number) {
    const transform = ctx.getTransform();
    const l = this.layout(ctx.canvas.width, ctx.canvas.height);
    ctx.setTransform(1, 0, 0, 1, 0, Math.round(sway * l.unit));
    if (!this.aperture) this.measureOpening(l);
    ctx.clip(this.aperture!);
    ctx.setTransform(transform);
  }

  private image(name: SpriteName, night: boolean) {
    const img = this.art.get(name);
    return this.art.raster(name, img.width - 6, img.height - 6, night, {
      left: 3,
      top: 3,
      width: img.width - 6,
      height: img.height - 6,
    });
  }

  // The continuous wall sheet includes the wood above and below the aperture.
  // Scale these margins separately to preserve the corners and the illuminated lip.
  private wall(ctx: CanvasRenderingContext2D, l: CompartmentLayout, night: boolean) {
    const art = this.image('wood-reveal', night);
    const px = (v: number) => Math.round(v * l.unit);
    const cap = Math.min(px(124), Math.floor(l.width * 0.2));
    const sx = [0, 124, art.width - 124, art.width];
    const sy = [0, 128, art.height - 224, art.height];
    const dx = [0, cap, l.width - cap, l.width];
    const dy = [-px(2), px(126), px(378), l.height + px(2)];
    for (let row = 0; row < sy.length - 1; row++)
      for (let col = 0; col < sx.length - 1; col++)
        ctx.drawImage(
          art,
          sx[col],
          sy[row],
          sx[col + 1] - sx[col],
          sy[row + 1] - sy[row],
          dx[col],
          dy[row],
          dx[col + 1] - dx[col],
          dy[row + 1] - dy[row],
        );
  }

  private paint(
    ctx: CanvasRenderingContext2D,
    l: CompartmentLayout,
    night: boolean,
    open: boolean,
  ) {
    const px = (v: number) => Math.round(v * l.unit);
    this.wall(ctx, l, night);
    if (open) {
      if (!this.aperture) this.measureOpening(l);
      ctx.fillStyle = night ? '#393330' : '#755746';
      ctx.fillRect(l.latch.x - px(10), this.openingBottom - px(2), l.latch.width + px(20), px(2));
    }
    const latch = this.image('brass-latch', night),
      r = l.latch;
    ctx.drawImage(latch, r.x, r.y, r.width, r.height);
  }

  draw(
    ctx: CanvasRenderingContext2D,
    _w: number,
    night: number,
    light: boolean,
    sway: number,
    open: boolean,
  ) {
    const l = this.layout(ctx.canvas.width, ctx.canvas.height);
    const pad = Math.ceil(l.unit * 2);
    const key = [l.width, l.height, Math.round(night * 32), light, open].join('/');
    if (key !== this.signature) {
      this.signature = key;
      const c = this.buffer;
      c.canvas.width = l.width;
      c.canvas.height = l.height + pad * 2;
      c.imageSmoothingEnabled = false;
      c.translate(0, pad);
      this.paint(c, l, false, open);
      if (night > 0.002) {
        const shade = surface(l.width, l.height + pad * 2);
        shade.translate(0, pad);
        this.paint(shade, l, true, open);
        c.globalAlpha = night;
        c.drawImage(shade.canvas, 0, -pad);
        c.globalAlpha = 1;
        shade.canvas.width = 1;
      }
      for (const variant of [false, true]) {
        if (variant && night <= 0.002) continue;
        c.globalAlpha = variant ? night : 1;
        const seat = this.image('seat-russet', variant);
        const { left, right } = l.seats;
        c.drawImage(seat, left.x, left.y, left.width, left.height);
        c.save();
        c.translate(right.x + right.width, right.y);
        c.scale(-1, 1);
        c.drawImage(seat, 0, 0, right.width, right.height);
        c.restore();
      }
      c.globalAlpha = 1;
      if (light) {
        c.globalCompositeOperation = 'source-atop';
        const glow = c.createRadialGradient(
          l.width * 0.26,
          l.height * 0.7,
          0,
          l.width * 0.26,
          l.height * 0.7,
          l.height * 0.61,
        );
        glow.addColorStop(0, '#efbf7652');
        glow.addColorStop(1, '#efbf7600');
        c.fillStyle = glow;
        c.fillRect(0, 0, l.width, l.height);
        c.globalCompositeOperation = 'source-over';
      }
    }
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(this.buffer.canvas, 0, -pad + Math.round(sway * l.unit));
    ctx.restore();
  }

  dispose() {
    this.buffer.canvas.width = 1;
    this.geometry = null;
    this.aperture = null;
  }
}
