import type { AssetLibrary } from './assets';
import type { SpriteName } from '../world/catalog';
import { surface } from './surface';
import { compartmentLayout, type CompartmentLayout } from './compartment';

export class Carriage {
  private buffer = surface(1, 1);
  private signature = '';
  private geometry: CompartmentLayout | null = null;
  private aperture: Path2D | null = null;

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
    this.paint(mask, layout, false, false);
    this.seating(mask, layout, false);

    const { data } = mask.getImageData(0, pad, width, height);
    mask.canvas.width = 1;
    const aperture = new Path2D();

    // A backrest can split a scanline into more than one visible interval.
    for (let y = 0; y < height; y++) {
      const offset = y * width * 4 + 3;
      for (let x = 0; x < width;) {
        if (data[offset + x * 4]) {
          x++;
          continue;
        }
        const left = x++;
        while (x < width && !data[offset + x * 4]) x++;
        aperture.rect(left, y, x - left, 1);
      }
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
    // Remove whole panels at their stiles on narrow screens. Keep the two
    // outside corner radii independent of the length of the plain sill.
    const cap = Math.min(px(146), Math.round(l.width * 0.26));
    const panels = Math.max(1, Math.round((l.width - 2 * cap) / Math.max(1, px(111))));
    const stile = [146, 256, 367, 478, 589, 700, 812];
    const sy = [0, 24, 106, 333, 439, art.height];

    const dy = [
      -px(2),
      px(26 + 21 * l.narrow),
      px(113 - 16 * l.narrow),
      px(l.sill - 71 + 26 * l.narrow),
      px(l.sill + 33),
      l.height + px(2),
    ];
    // Repeat at a dark join only. Neither ultrawide nor portrait windows
    // need a different grain density in the centre of the wall.
    function section(sx: number, end: number, x: number, right: number) {
      for (let row = 0; row < sy.length - 1; row++)
        ctx.drawImage(
          art,
          sx,
          sy[row],
          end - sx,
          sy[row + 1] - sy[row],
          x,
          dy[row],
          right - x,
          dy[row + 1] - dy[row],
        );
    }
    section(0, 146, 0, cap);
    section(812, art.width, l.width - cap, l.width);
    const boundary = (n: number) => cap + Math.round(((l.width - 2 * cap) * n) / panels);
    for (let n = 0; n < panels; n += 6) {
      const count = Math.min(panels - n, 6);
      section(146, stile[count], boundary(n), boundary(n + count));
    }
  }

  private paint(
    ctx: CanvasRenderingContext2D,
    l: CompartmentLayout,
    night: boolean,
    open: boolean,
  ) {
    this.wall(ctx, l, night);
    const latch = this.image('brass-latch', night),
      r = l.latch;
    ctx.save();
    ctx.translate(r.x + (open ? r.width : 0), r.y);
    if (open) ctx.scale(-1, 1);
    ctx.drawImage(latch, 0, 0, r.width, r.height);
    ctx.restore();
  }
  private seating(ctx: CanvasRenderingContext2D, l: CompartmentLayout, night: boolean) {
    const { left, right } = l.seats;
    ctx.drawImage(this.image('seat-russet', night), left.x, left.y, left.width, left.height);
    ctx.save();
    ctx.translate(right.x + right.width, right.y);
    ctx.scale(-1, 1);
    ctx.drawImage(this.image('seat-shade', night), 0, 0, right.width, right.height);
    ctx.restore();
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
      // Short contact shadow along the projecting side of each plinth.
      c.globalCompositeOperation = 'source-atop';
      c.globalAlpha = 0.25;
      c.fillStyle = '#201818';
      // Integer strips keep the canvas on the same non-antialiased path
      // as the aperture mask, including on multisampled GPU surfaces.
      const seat = l.seats.left;
      const steps = Math.max(1, Math.round((seat.height * 0.15) / l.unit));
      for (let i = 0; i <= steps; i++) {
        const y = seat.y + Math.round(seat.height * (i ? 0.85 + (0.15 * (i - 1)) / steps : 0.67));
        const bottom = seat.y + Math.round(seat.height * (0.85 + (0.15 * i) / steps));
        const end = seat.x + Math.round(seat.width * (0.99 - (0.16 * i) / steps));
        c.fillRect(0, y, end, bottom - y);
        c.fillRect(l.width - end, y, end, bottom - y);
      }
      c.globalCompositeOperation = 'source-over';
      for (const variant of [false, true]) {
        if (variant && night <= 0.002) continue;
        c.globalAlpha = variant ? night : 1;
        this.seating(c, l, variant);
      }
      c.globalAlpha = 1;
      if (light) {
        // Restore light on the actual upholstery and wood before adding
        // the warm bounce. Preserve both the folds and the aperture alpha.
        const lit = surface(l.width, l.height + pad * 2);
        lit.translate(0, pad);
        this.paint(lit, l, false, open);
        this.seating(lit, l, false);
        const x = l.seats.left.width * 0.6,
          y = l.seats.left.y + l.seats.left.height * 0.38;
        const pool = lit.createRadialGradient(x, y, 0, x, y, l.seats.left.height * 1.16);
        pool.addColorStop(0, '#fff');
        pool.addColorStop(0.38, '#ffffffab');
        pool.addColorStop(1, '#ffffff00');
        lit.globalCompositeOperation = 'destination-in';
        lit.fillStyle = pool;
        lit.fillRect(0, -pad, l.width, lit.canvas.height);
        lit.globalCompositeOperation = 'source-atop';
        lit.fillStyle = '#ffc4722f';
        lit.fillRect(0, -pad, l.width, lit.canvas.height);
        c.drawImage(lit.canvas, 0, -pad);
        lit.canvas.width = 1;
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
