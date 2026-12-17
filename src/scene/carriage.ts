import { arrange, defaults, type Placement, type PlacedItem } from './possessions';
import type { AssetLibrary } from './assets';
import type { SpriteName } from '../world/catalog';
import { surface } from './surface';
import { compartmentLayout, type CompartmentLayout } from './compartment';

export class Carriage {
  private buffer = surface(1, 1);
  private placements = defaults;
  setPlacements(placements: Placement[]) {
    const next = placements.map((p) => ({ ...p }));
    const items = arrange(this.geometry ?? compartmentLayout(960, 600), next);
    this.placements = next;
    this.items = items;
    this.signature = '';
    this.aperture = null;
  }
  private items: PlacedItem[] = [];
  private signature = '';
  private geometry: CompartmentLayout | null = null;
  private aperture: Path2D | null = null;

  constructor(private art: AssetLibrary) {}

  private layout(width: number, height: number) {
    if (this.geometry?.width !== width || this.geometry?.height !== height) {
      this.geometry = compartmentLayout(width, height);
      this.items = arrange(this.geometry, this.placements);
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
    this.furniture(mask, layout, false);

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

  private paint(c: CanvasRenderingContext2D, l: CompartmentLayout, night: boolean, open: boolean) {
    const wall = this.image('wood-reveal', night);
    const { width: w, height: h, jamb: j, unit: u, header: top } = l;
    const px = (v: number) => Math.round(v * u);
    // The aperture runs from (105,108) to (855,447) in the wall sheet.
    // Reserve both corner arcs and the lamp pillars independently.
    const cap = Math.min(px(51), Math.round(w * 0.092));
    const sx = [0, 105, 160, 800, 855, 960],
      dx = [0, j, j + cap, w - j - cap, w - j, w];
    const sy = [0, 108, 169, 293, 388, 447, 491, 600];
    const sill = px(l.sill);
    const dy = [
      -Math.ceil(u * 2),
      top,
      top + cap,
      top + cap + Math.round(j * 1.36),
      sill - cap,
      sill,
      sill + px(34),
      h + Math.ceil(u * 2),
    ];
    for (let x = 0; x < sx.length - 1; x++)
      for (let y = 0; y < sy.length - 1; y++) {
        const sw = sx[x + 1] - sx[x],
          sh = sy[y + 1] - sy[y],
          dw = dx[x + 1] - dx[x],
          dh = dy[y + 1] - dy[y];
        c.drawImage(wall, sx[x], sy[y], sw, sh, dx[x], dy[y], dw, dh);
      }
    // The return facing the sun catches a narrow strip of daylight.
    if (!night) {
      c.save();
      c.globalCompositeOperation = 'source-atop';
      c.fillStyle = '#ffb6574d';
      c.fillRect(Math.round(j * 0.67), top + cap, Math.round(j * 0.095), sill - top - 2 * cap);
      c.restore();
    }
    const print = this.art.painted('print', night);
    if (j > px(46))
      c.drawImage(print, Math.round(j * 0.086), px(253), Math.round(j * 0.5), Math.round(j * 0.66));
    const latch = this.image('brass-latch', night),
      r = l.latch;
    c.save();
    c.translate(r.x + (open ? r.width : 0), r.y);
    if (open) c.scale(-1, 1);
    c.drawImage(latch, 0, 0, r.width, r.height);
    c.restore();
  }
  private furniture(c: CanvasRenderingContext2D, l: CompartmentLayout, night: boolean) {
    const { left, right } = l.seats;
    c.fillStyle = '#2a10184d';
    for (const r of [left, right])
      c.fillRect(
        r.x + Math.round(r.width * 0.04),
        r.y + Math.round(r.height * 0.56),
        Math.round(r.width * 0.92),
        Math.round(r.height * 0.44),
      );
    c.drawImage(this.image('seat-russet', night), left.x, left.y, left.width, left.height);
    c.save();
    c.translate(right.x + right.width, right.y);
    c.scale(-1, 1);
    c.drawImage(this.image('seat-shade', night), 0, 0, right.width, right.height);
    c.restore();
    const table = l.table;
    const wood = this.art.painted('table', night);
    const lip = Math.round(table.height * 0.4);
    c.drawImage(
      wood,
      0,
      0,
      wood.width,
      Math.round(wood.height * 0.4),
      table.x,
      table.y,
      table.width,
      lip,
    );
    c.drawImage(
      wood,
      0,
      Math.round(wood.height * 0.4),
      wood.width,
      Math.floor(wood.height * 0.45),
      table.x,
      table.y + lip,
      table.width,
      Math.max(Math.round(table.height * 0.46), l.height - table.y - lip + Math.ceil(l.unit * 2)),
    );
    for (const p of this.items) {
      const { x, y, w, h, base, cx } = p;
      // Pixel rows form a soft, short contact shadow behind each footprint.
      const radius = Math.max(1, Math.round(h * 0.085));
      c.fillStyle = '#2b0e225e';
      for (let k = -radius; k <= radius; k++) {
        const half = Math.round(
          w * (p.id === 'cup' ? 0.4 : 0.52) * Math.sqrt(1 - (k / radius) ** 2),
        );
        c.fillRect(cx - half + Math.round(w * 0.06), base + k, 2 * half, 1);
      }
      if (p.animation === 'fringe') continue;
      c.drawImage(this.art.painted(p.id, night), x, y, w, h);
    }
  }
  private details(
    ctx: CanvasRenderingContext2D,
    l: CompartmentLayout,
    shade: number,
    t: number,
    wind: number,
  ) {
    for (const p of this.items) {
      if (p.animation === 'fringe') {
        const fabric = this.art.painted(p.id, false);
        const bend = (Math.sin(t * 1.4) + 0.45 * Math.sin(t * 2.13)) * wind;
        for (let k = 0; k < 8; k++) {
          const y = Math.round((k * p.h) / 8),
            dy = Math.round(((k + 1) * p.h) / 8) - y;
          const dx = Math.round(bend * l.unit * Math.max(0, k - 3) ** 2 * 0.13);
          for (const variant of [false, true]) {
            if (variant && shade < 0.002) continue;
            ctx.globalAlpha = variant ? shade : 1;
            ctx.drawImage(
              variant ? this.art.painted(p.id, true) : fabric,
              0,
              (k * fabric.height) / 8,
              fabric.width,
              fabric.height / 8,
              p.x + dx,
              p.y + y,
              p.w,
              dy,
            );
          }
        }
      } else if (p.animation === 'steam') {
        const u = p.h / 44;
        ctx.fillStyle = '#fff3d4';
        for (let i = 0; i < 3; i++) {
          const phase = t * (0.24 + 0.017 * i) + i * 0.33,
            q = phase % 1;
          for (let k = 0; k < 22; k++) {
            const h = q * 28 + k,
              z = h / 49;
            if (z >= 1) continue;
            const x =
              p.cx +
              u *
                (Math.sin(t * 1.15 - z * 8 + i) * 4 * z +
                  Math.sin(t * 0.7 + z * 10 + i * 3) * 3 +
                  z * wind * 6);
            ctx.globalAlpha = 0.21 * Math.sin(q * Math.PI) * (1 - z) * Math.sin((k / 22) * Math.PI);
            ctx.fillRect(
              Math.round(x + 4 * Math.sin(i * 5)),
              Math.round(p.y + u * (7 - h)),
              Math.ceil(u * (2 + z * 3)),
              Math.ceil(u),
            );
          }
        }
      }
      ctx.globalAlpha = 1;
    }
  }

  draw(
    ctx: CanvasRenderingContext2D,
    _w: number,
    shade: number,
    light: boolean,
    sway: number,
    open: boolean,
    t = 0,
    golden = 0,
    morning = 0,
    position = 0,
  ) {
    const l = this.layout(ctx.canvas.width, ctx.canvas.height),
      u = l.unit;
    const pad = Math.ceil(u * 2);
    const key = [
      l.width,
      l.height,
      Math.round(shade * 240),
      Math.round(golden * 180),
      Math.round(morning * 180),
      light,
      open,
    ].join('/');
    if (key !== this.signature) {
      this.signature = key;
      const c = this.buffer;
      if (c.canvas.width !== l.width || c.canvas.height !== l.height + 2 * pad) {
        c.canvas.width = l.width;
        c.canvas.height = l.height + 2 * pad;
      }
      c.setTransform(1, 0, 0, 1, 0, pad);
      c.imageSmoothingEnabled = false;
      c.clearRect(0, -pad, l.width, l.height + 2 * pad);
      if (shade < 0.999) {
        this.paint(c, l, false, open);
        this.furniture(c, l, false);
      }
      if (shade > 0.002) {
        c.globalAlpha = shade;
        this.paint(c, l, true, open);
        this.furniture(c, l, true);
        c.globalAlpha = 1;
      }
      c.globalCompositeOperation = 'source-atop';
      const pool = (x: number, y: number, d: number, strength: number, color: string) => {
        const g = c.createRadialGradient(x, y, 0, x, y, d);
        g.addColorStop(0, color);
        g.addColorStop(1, '#ffb13900');
        c.globalAlpha = strength;
        c.fillStyle = g;
        c.fillRect(0, -pad, l.width, l.height + pad * 2);
      };
      if (golden > 0)
        pool(l.width * 0.36, l.height * 0.82, l.height * 0.69, 0.32 * golden, '#ffb842');
      if (morning > 0)
        pool(l.width * 0.87, l.height * 0.73, l.height * 0.66, 0.19 * morning, '#ffebb6');
      if (light) pool(l.seats.left.width * 0.82, l.height * 0.78, l.height * 0.58, 0.38, '#ffc26b');
      c.globalCompositeOperation = 'source-over';
      c.globalAlpha = 1;
    }
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, Math.round(sway * u));
    if (open || shade > 0.52) {
      ctx.save();
      if (open) this.clipWindow(ctx, sway);
      const edge = Math.round(252 * u);
      if (open) {
        ctx.fillStyle = '#1d232b';
        ctx.fillRect(0, edge, l.width, Math.ceil(5 * u));
        ctx.fillStyle = '#ba8a51';
        ctx.fillRect(0, edge + Math.round(u), l.width, Math.ceil(2 * u));
        ctx.fillStyle = '#d2eafa16';
        ctx.fillRect(0, 0, l.width, edge);
      }
      if (shade > 0.52) {
        const reflection = this.image('wood-reveal', false);
        ctx.globalAlpha = (shade - 0.52) * 0.24;
        const w = Math.min(l.width * 0.59, Math.round(310 * u));
        ctx.drawImage(
          reflection,
          315,
          0,
          330,
          53,
          Math.round((l.width - w) / 2),
          l.header + Math.round(12 * u),
          w,
          Math.round(29 * u),
        );
      }
      ctx.restore();
    }
    ctx.drawImage(this.buffer.canvas, 0, -pad);
    if (t && shade < 0.9) {
      const shift = Math.sin(position * 0.019);
      if (shift > 0.4) {
        ctx.fillStyle = '#361b34';
        ctx.globalAlpha = (shift - 0.4) * 0.19 * (1 - shade);
        ctx.fillRect(0, Math.round(l.sill * u), l.width, l.height);
      }
    }
    ctx.globalAlpha = 1;
    this.details(ctx, l, shade, t, open ? 1 : 0.31);
    ctx.restore();
  }
  dispose() {
    this.buffer.canvas.width = 1;
    this.geometry = null;
    this.aperture = null;
  }
}
