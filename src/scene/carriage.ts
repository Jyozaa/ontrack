import type { AssetLibrary } from './assets';
import type { SpriteName } from '../world/catalog';
import { surface } from './surface';
import { aperturePath, compartmentLayout, type CompartmentLayout, type Rect } from './compartment';

export class Carriage {
  private buffer = surface(1, 1);
  private signature = '';
  private geometry: CompartmentLayout | null = null;
  private aperture: Path2D | null = null;
  constructor(private art: AssetLibrary) {}
  private layout(width: number, height: number) {
    if (this.geometry?.width !== width || this.geometry?.height !== height) {
      this.geometry = compartmentLayout(width, height);
      this.aperture = aperturePath(this.geometry);
    }
    return this.geometry;
  }
  clipWindow(ctx: CanvasRenderingContext2D) {
    const scale = ctx.getTransform().a;
    this.layout(ctx.canvas.width, ctx.canvas.height);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clip(this.aperture!);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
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
  private tile(ctx: CanvasRenderingContext2D, image: HTMLCanvasElement, rect: Rect, unit: number) {
    if (rect.width <= 0 || rect.height <= 0) return;
    ctx.save();
    ctx.beginPath();
    ctx.rect(rect.x, rect.y, rect.width, rect.height);
    ctx.clip();
    const w = Math.max(1, Math.round(image.width * unit)),
      h = Math.max(1, Math.round(image.height * unit));
    for (let y = rect.y; y < rect.y + rect.height; y += h)
      for (let x = rect.x; x < rect.x + rect.width; x += w) ctx.drawImage(image, x, y, w, h);
    ctx.restore();
  }
  private rail(ctx: CanvasRenderingContext2D, image: HTMLCanvasElement, rect: Rect, unit: number) {
    const cap = 16,
      edge = Math.round(cap * unit),
      h = Math.round(image.height * unit),
      span = image.width - 2 * cap,
      tileWidth = Math.max(1, Math.round(span * unit));
    ctx.drawImage(image, 0, 0, cap, image.height, rect.x, rect.y, edge, h);
    ctx.drawImage(
      image,
      image.width - cap,
      0,
      cap,
      image.height,
      rect.x + rect.width - edge,
      rect.y,
      edge,
      h,
    );
    ctx.save();
    ctx.beginPath();
    ctx.rect(rect.x + edge, rect.y, rect.width - edge * 2, h);
    ctx.clip();
    for (let x = rect.x + edge; x < rect.x + rect.width - edge; x += tileWidth)
      ctx.drawImage(image, cap, 0, span, image.height, x, rect.y, tileWidth, h);
    ctx.restore();
  }
  private panel(ctx: CanvasRenderingContext2D, image: HTMLCanvasElement, rect: Rect, u: number) {
    const cap = 24,
      srcX = [0, cap, image.width - cap, image.width],
      srcY = [0, cap, image.height - cap, image.height];
    const d = Math.round(cap * u),
      dx = [rect.x, rect.x + d, rect.x + rect.width - d, rect.x + rect.width],
      dy = [rect.y, rect.y + d, rect.y + rect.height - d, rect.y + rect.height];
    for (let row = 0; row < 3; row++)
      for (let col = 0; col < 3; col++) {
        const sw = srcX[col + 1] - srcX[col],
          sh = srcY[row + 1] - srcY[row];
        // Centre and straight mouldings repeat at their authored scale. Corners never stretch.
        ctx.save();
        ctx.beginPath();
        ctx.rect(dx[col], dy[row], dx[col + 1] - dx[col], dy[row + 1] - dy[row]);
        ctx.clip();
        const tw = Math.round(sw * u),
          th = Math.round(sh * u);
        for (let y = dy[row]; y < dy[row + 1]; y += th)
          for (let x = dx[col]; x < dx[col + 1]; x += tw)
            ctx.drawImage(image, srcX[col], srcY[row], sw, sh, x, y, tw, th);
        ctx.restore();
      }
  }
  private paint(
    ctx: CanvasRenderingContext2D,
    l: CompartmentLayout,
    night: boolean,
    open: boolean,
  ) {
    const u = l.unit,
      px = (v: number) => Math.round(v * u),
      a = l.aperture;
    ctx.fillStyle = night ? '#2b2823' : '#46392e';
    ctx.fillRect(0, -px(3), l.width, l.height + px(6));
    this.tile(
      ctx,
      this.image('wood-wall', night),
      { x: 0, y: -px(3), width: l.width, height: l.height + px(6) },
      u,
    );
    const rail = this.image('wood-rail', night),
      jamb = this.image('wood-jamb', night);
    this.rail(ctx, rail, { x: 0, y: a.y - px(29), width: l.width, height: px(28) }, u);
    this.tile(ctx, jamb, { x: a.x - px(24), y: a.y, width: px(24), height: a.height + px(8) }, u);
    this.tile(ctx, jamb, { x: a.x + a.width, y: a.y, width: px(24), height: a.height + px(8) }, u);
    const rings = [
      [-17, night ? '#665746' : '#92775c'],
      [-16, night ? '#3c352c' : '#67523e'],
      [-11, night ? '#272723' : '#3c342b'],
      [-5, night ? '#35332d' : '#564b3c'],
      [-2, night ? '#4b4438' : '#9a896d'],
    ] as const;
    for (const [expand, colour] of rings) {
      const shape = aperturePath(l, -expand);
      const grain = ctx.createPattern(this.image('wood-wall', night), 'repeat')!;
      grain.setTransform(new DOMMatrix().scale(u));
      ctx.fillStyle = grain;
      ctx.fill(shape);
      ctx.globalAlpha = 0.82;
      ctx.fillStyle = colour;
      ctx.fill(shape);
      ctx.globalAlpha = 1;
    }
    for (const rect of l.panels) this.panel(ctx, this.image('wood-panel', night), rect, u);
    const sill = this.image('wood-sill', night);
    this.rail(
      ctx,
      sill,
      { x: a.x - px(9), y: a.y + a.height - px(1), width: a.width + px(18), height: px(40) },
      u * 0.78,
    );
    if (open) {
      ctx.fillStyle = night ? '#4c514a' : '#70796b';
      ctx.fillRect(a.x + px(4), a.y + a.height - px(2), a.width - px(8), px(2));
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
    const l = this.layout(ctx.canvas.width, ctx.canvas.height),
      pad = Math.ceil(l.unit * 2);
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
      c.globalCompositeOperation = 'destination-out';
      c.fillStyle = '#000';
      c.fill(this.aperture!);
      c.globalCompositeOperation = 'source-over';
      // Seats are foreground furniture, independent from the aperture cut.
      for (const variant of [false, true]) {
        if (variant && night <= 0.002) continue;
        c.globalAlpha = variant ? night : 1;
        const seat = this.image('seat-taupe', variant),
          left = l.seats.left,
          right = l.seats.right;
        c.drawImage(seat, left.x, left.y, left.width, left.height);
        c.save();
        c.translate(right.x + right.width, right.y);
        c.scale(-1, 1);
        c.drawImage(seat, 0, 0, right.width, right.height);
        c.restore();
      }
      c.globalAlpha = 1;
      // Geometry is mirrored; directional illumination remains in compartment coordinates.
      c.globalCompositeOperation = 'source-atop';
      const glow = c.createRadialGradient(
        l.width * 0.24,
        l.height * 0.28,
        0,
        l.width * 0.24,
        l.height * 0.28,
        l.height * 1.05,
      );
      glow.addColorStop(0, light ? '#f6d59a38' : '#f3e2bd0b');
      glow.addColorStop(1, '#f3e2bd00');
      c.fillStyle = glow;
      c.fillRect(0, 0, l.width, l.height);
      c.globalCompositeOperation = 'source-over';
    }
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.imageSmoothingEnabled = sway !== 0;
    ctx.drawImage(this.buffer.canvas, 0, -pad + sway * l.unit);
    ctx.restore();
  }
  dispose() {
    this.buffer.canvas.width = 1;
    this.geometry = null;
    this.aperture = null;
  }
}
