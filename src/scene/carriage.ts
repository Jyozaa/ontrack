import type { AssetLibrary } from './assets';
import type { SpriteName } from '../world/catalog';
import { surface } from './surface';
import { compartmentLayout, type CompartmentLayout, type Rect } from './compartment';

const revealCaps = [94, 70] as const;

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
      this.measureOpening(this.geometry);
    }
    return this.geometry;
  }

  private measureOpening({ reveal, unit }: CompartmentLayout) {
    const mask = surface(reveal.width, reveal.height, true);
    this.joinery(
      mask,
      this.image('wood-reveal', false),
      { ...reveal, x: 0, y: 0 },
      unit,
      ...revealCaps,
    );
    const middle = Math.floor(reveal.width / 2);
    const { data } = mask.getImageData(0, 0, reveal.width, reveal.height);
    mask.canvas.width = 1;
    const aperture = new Path2D();
    this.openingBottom = 0;
    // Read the connected opening between opaque rails. The authored alpha becomes the weather clip.
    let entered = false;
    for (let y = Math.round(unit * 18); y < reveal.height - Math.round(unit * 18); y++) {
      const offset = y * reveal.width * 4 + 3;
      if (data[offset + middle * 4]) {
        if (entered) break;
        continue;
      }
      entered = true;
      let left = middle,
        right = middle + 1;
      while (left > 0 && !data[offset + (left - 1) * 4]) left--;
      while (right < reveal.width && !data[offset + right * 4]) right++;
      aperture.rect(reveal.x + left, reveal.y + y, right - left, 1);
      this.openingBottom = reveal.y + y + 1;
    }
    this.aperture = aperture;
  }

  clipWindow(ctx: CanvasRenderingContext2D, sway: number) {
    const transform = ctx.getTransform();
    const l = this.layout(ctx.canvas.width, ctx.canvas.height);
    ctx.setTransform(1, 0, 0, 1, 0, Math.round(sway * l.unit));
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

  private joinery(
    ctx: CanvasRenderingContext2D,
    art: HTMLCanvasElement,
    rect: Rect,
    unit: number,
    cap: number,
    topCap = cap,
  ) {
    // Preserve the curved returns while giving portrait windows more glass.
    const dxCap = Math.min(Math.round(cap * unit), Math.floor(rect.width * 0.18));
    const dyCap = Math.min(Math.round(topCap * unit), Math.floor((rect.height - 1) / 2));
    const sx = [0, cap, art.width - cap, art.width];
    const sy = [0, topCap, art.height - topCap, art.height];
    const dx = [rect.x, rect.x + dxCap, rect.x + rect.width - dxCap, rect.x + rect.width];
    const dy = [rect.y, rect.y + dyCap, rect.y + rect.height - dyCap, rect.y + rect.height];
    for (let row = 0; row < 3; row++)
      for (let col = 0; col < 3; col++)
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
    const { unit, reveal } = l;
    const px = (v: number) => Math.round(v * unit);
    const wall = this.image('wood-wall', night);
    const wallWidth = Math.round(wall.width * unit);
    const wallHeight = Math.round(wall.height * unit);
    for (let y = -px(3), row = 0; y < l.height + px(3); y += wallHeight, row++)
      for (let x = 0, col = 0; x < l.width; x += wallWidth, col++) {
        ctx.save();
        ctx.translate(x + (col % 2 ? wallWidth : 0), y + (row % 2 ? wallHeight : 0));
        ctx.scale(col % 2 ? -1 : 1, row % 2 ? -1 : 1);
        ctx.drawImage(wall, 0, 0, wallWidth, wallHeight);
        ctx.restore();
      }
    ctx.fillStyle = night ? '#17110f' : '#332019';
    ctx.fillRect(0, reveal.y + reveal.height, l.width, px(3));
    ctx.fillStyle = night ? '#31231d' : '#704831';
    ctx.fillRect(0, reveal.y + reveal.height + px(3), l.width, px(2));
    const panel = this.image('wood-panel', night);
    for (const rect of l.panels) this.joinery(ctx, panel, rect, unit, 21);
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillStyle = '#000';
    ctx.fill(this.aperture!);
    ctx.globalCompositeOperation = 'source-over';

    this.joinery(ctx, this.image('wood-reveal', night), reveal, unit, ...revealCaps);
    if (open) {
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
