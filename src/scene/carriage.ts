import type { AssetLibrary } from './assets';
import { HEIGHT } from '../world/generation';
import { surface } from './surface';

// Keep the corner upholstery, joinery and latch in proportion as the window
// changes aspect. Only the plain horizontal stretches of sill absorb the width.
export class Carriage {
  private buffer = surface(1, 1);
  private signature = '';
  constructor(private art: AssetLibrary) {}
  draw(
    ctx: CanvasRenderingContext2D,
    w: number,
    night: number,
    light: boolean,
    sway: number,
    open: boolean,
  ) {
    const scale = ctx.getTransform().a;
    const key = [w, scale, Math.round(night * 32), light, open].join('/');
    if (key !== this.signature) {
      this.signature = key;
      const c = this.buffer;
      c.canvas.width = Math.round(w * scale);
      c.canvas.height = Math.round(HEIGHT * scale);
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.imageSmoothingEnabled = false;
      const img = this.art.get('walnut');
      const widths = [0.13, 0.49, 0.2, 0.05, 0.13];
      const fixed = Math.min(1, w / 630);
      const cap = Math.round(113 * fixed),
        latch = Math.round(115 * fixed);
      const rest = w - 2 * cap - latch;
      const dest = [cap, Math.round(rest * 0.66), latch, rest - Math.round(rest * 0.66), cap];
      let sx = 0,
        dx = 0;
      widths.forEach((fraction, i) => {
        const edge = i === 4 ? img.width : sx + Math.round(img.width * fraction);
        const source = { left: sx, top: 0, width: edge - sx, height: img.height };
        const left = Math.round(dx * scale),
          right = Math.round((dx + dest[i]) * scale);
        c.drawImage(
          this.art.raster('walnut', dest[i], HEIGHT, false, source),
          left,
          0,
          right - left,
          c.canvas.height,
        );
        if (night > 0.002) {
          c.globalAlpha = night;
          c.drawImage(
            this.art.raster('walnut', dest[i], HEIGHT, true, source),
            left,
            0,
            right - left,
            c.canvas.height,
          );
          c.globalAlpha = 1;
        }
        dx += dest[i];
        sx = edge;
      });
      c.setTransform(scale, 0, 0, scale, 0, 0);
      c.globalCompositeOperation = 'source-atop';
      if (light) {
        const g = c.createRadialGradient(
          w * 0.16,
          HEIGHT * 0.88,
          1,
          w * 0.16,
          HEIGHT * 0.88,
          w * 0.72,
        );
        g.addColorStop(0, '#ffcf849c');
        g.addColorStop(1, '#ffcf8400');
        c.fillStyle = g;
        c.fillRect(0, 0, w, HEIGHT);
      }
      c.globalCompositeOperation = 'source-over';
      if (open) {
        c.fillStyle = '#394449';
        c.fillRect(Math.round(w * 0.085), Math.round(HEIGHT * 0.79), Math.round(w * 0.83), 2);
        c.fillStyle = '#c5bc96';
        c.fillRect(Math.round(w * 0.085), Math.round(HEIGHT * 0.79) + 2, Math.round(w * 0.83), 1);
      }
    }
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.imageSmoothingEnabled = sway !== 0;
    ctx.drawImage(this.buffer.canvas, 0, sway * scale);
    ctx.restore();
  }
  dispose() {
    this.buffer.canvas.width = 1;
  }
}
