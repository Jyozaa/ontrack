import type { AssetLibrary } from './assets';
import { HEIGHT } from '../world/generation';
import { surface } from './scenery';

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
    const key = [w, Math.round(night * 18), light, open].join('/');
    if (key !== this.signature) {
      this.signature = key;
      const c = this.buffer;
      c.canvas.width = w;
      c.canvas.height = HEIGHT;
      c.imageSmoothingEnabled = false;
      const img = this.art.get('cabin');
      const widths = [0.16, 0.39, 0.17, 0.12, 0.16];
      const fixed = Math.min(1, w / 630);
      const cap = Math.round(113 * fixed),
        latch = Math.round(115 * fixed);
      const rest = w - 2 * cap - latch;
      const dest = [cap, Math.round(rest * 0.66), latch, rest - Math.round(rest * 0.66), cap];
      let sx = 0,
        dx = 0;
      widths.forEach((fraction, i) => {
        const edge = i === 4 ? img.width : sx + Math.round(img.width * fraction);
        c.drawImage(img, sx, 0, edge - sx, img.height, dx, 0, dest[i], HEIGHT);
        dx += dest[i];
        sx = edge;
      });
      c.globalCompositeOperation = 'source-atop';
      if (night > 0.01) {
        c.fillStyle = 'rgba(37,46,69,' + night * (light ? 0.38 : 0.68) + ')';
        c.fillRect(0, 0, w, HEIGHT);
      }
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
    ctx.drawImage(this.buffer.canvas, 0, sway, w, HEIGHT + Math.abs(sway));
  }
  dispose() {
    this.buffer.canvas.width = 1;
  }
}
