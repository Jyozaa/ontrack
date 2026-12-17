import { hash, smooth } from '../world/generation';
import { meadowLine, sites, spacing, swimmers, type Site } from '../world/countryside';
import { rasterShoreline } from '../world/terrain';
import type { SpriteName } from '../world/catalog';
import type { Atmosphere } from './atmosphere';
import type { AssetLibrary } from './assets';

export class Countryside {
  private locations: Site[] = [];
  private last = '';
  private scale = 1;
  private shade = 0;
  constructor(private art: AssetLibrary) {}
  private sprite(
    c: CanvasRenderingContext2D,
    name: SpriteName,
    x: number,
    y: number,
    w: number,
    h: number,
    opacity = 1,
    dir = 1,
    lean = 0,
  ) {
    if (opacity < 0.006) return;
    c.save();
    c.translate(Math.round(x * this.scale) / this.scale, Math.round(y * this.scale) / this.scale);
    c.transform(dir, 0, -lean / h, 1, 0, 0);
    const draw = (night: boolean, alpha: number) => {
      c.globalAlpha = alpha;
      c.drawImage(this.art.raster(name, w, h, night), -Math.floor(w / 2), -h);
    };
    if (this.shade < 0.999) draw(false, (opacity * (1 - this.shade)) / (1 - opacity * this.shade));
    if (this.shade > 0.001) draw(true, opacity * this.shade);
    c.restore();
  }
  private ring(c: CanvasRenderingContext2D, x: number, y: number, w: number, opacity: number) {
    c.save();
    c.globalAlpha = opacity * (1 - this.shade * 0.72);
    c.strokeStyle = '#defaff';
    c.lineWidth = 0.8;
    c.beginPath();
    c.ellipse(x, y, w, w * 0.185, 0, 0.14, Math.PI * 1.84);
    c.stroke();
    c.restore();
  }
  // Windows, chimney wisps and walkers belong in the reflection source.
  shore(
    c: CanvasRenderingContext2D,
    left: number,
    width: number,
    t: number,
    a: Atmosphere,
    seed: number,
    shade: number,
  ) {
    this.scale = c.getTransform().a;
    this.shade = shade;
    const first = Math.floor(left / spacing),
      last = Math.ceil((left + width) / spacing);
    const key = [first, last, seed].join('/');
    if (key !== this.last) {
      this.locations = sites(first * spacing - 128, last * spacing + 128, seed);
      this.last = key;
    }
    c.save();
    for (const s of this.locations) {
      const x = s.x - left;
      if (x < -s.radius - 50 || x > width + s.radius + 50) continue;
      for (const b of s.group) {
        if (a.night > 0.002 || a.golden > 0.002) {
          c.fillStyle = '#ffcd70';
          for (const [u, v] of b.lights) {
            const px = Math.round(b.x - left + (u - 0.5) * b.w),
              py = Math.round(b.y + (v - 1) * b.h);
            c.globalAlpha = Math.min(0.95, a.night + 0.34 * a.golden);
            c.fillRect(px - 1, py - 2, 3, 4);
            c.globalAlpha *= 0.2;
            c.fillRect(px - 2, py - 3, 5, 6);
          }
        }
        if (s.smoke && b.chimney) {
          c.fillStyle = '#ebedf1';
          for (let k = 0; k < 12; k++) {
            const p = (t * 0.135 + k / 12 + s.phase + Math.abs(b.x) * 0.002) % 1;
            const dx = p * p * (19 + 18 * a.rain) + Math.sin(p * 9 + t * 0.82 + s.phase) * p * 5;
            c.globalAlpha = (0.23 - 0.12 * a.night) * (1 - p) ** 1.65;
            const w = 2 + Math.floor(p * 11);
            c.fillRect(
              Math.round(b.chimney.x - left + dx - w / 2),
              Math.round(b.chimney.y - p * 37),
              w,
              Math.ceil(w * 0.94),
            );
          }
        }
      }
      c.globalAlpha = 1;
      if (s.walker) {
        const phase = t * 0.079 + s.phase;
        const offset = (s.radius - 14) * Math.sin(phase);
        const y = rasterShoreline(s.x + offset, false, seed) - 6;
        const step = Math.floor((offset + s.radius) * 0.94) % 4;
        const frame = (['walk-a', 'walk-b', 'walk-c', 'walk-b'] as const)[step];
        c.fillStyle = '#172b3c70';
        c.fillRect(x + offset - 4, y - 1, 8, 2);
        this.sprite(c, frame, x + offset, y, step % 2 ? 5 : 9, 16, 1, Math.cos(phase) > 0 ? 1 : -1);
      }
    }
    c.restore();
  }
  lake(
    c: CanvasRenderingContext2D,
    left: number,
    width: number,
    t: number,
    a: Atmosphere,
    seed: number,
  ) {
    c.save();
    for (const s of this.locations) {
      const x = s.x - left;
      if (s.type !== 'pier' || x < -120 || x > width + 120) continue;
      const { landing: y, phase } = s;
      this.ring(c, x + 17, y + 14, 22 + Math.sin(t + phase) * 3, 0.22);
      this.sprite(c, 'pier', x, y + 17, 68, 31, 1, -1);
      for (const side of [-1, 1]) {
        const shore = rasterShoreline(s.x + side * 54, false, seed);
        this.sprite(
          c,
          'rush',
          x + side * 54,
          shore + 2,
          24,
          21,
          1,
          side,
          Math.sin(t * 1.4 + side + phase) * (1 + a.rain),
        );
      }
      if (!s.angler) continue;
      const cast = (t + phase * 2.9) % (14 + phase);
      const lift = smooth(0, 0.88, cast) * (1 - smooth(0.88, 1.37, cast));
      const tipX = x + 31 + 20 * Math.cos(0.57 + lift * 1.45),
        tipY = y + 1 - 23 * Math.sin(0.57 + lift * 1.45);
      const fly = smooth(0.81, 1.84, cast);
      const bobX = x + 73 - 45 * (1 - fly) * smooth(0, 0.81, cast);
      const bobY = y + 25 + Math.sin(t * 2 + phase) * 0.8 - 42 * (1 - fly) * smooth(0, 0.94, cast);
      this.sprite(c, 'angler', x + 25, y + 12, 15, 23, 1, 1, lift * -2 + Math.sin(t * 0.71) * 0.5);
      c.strokeStyle = '#362634';
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(x + 31, y + 5);
      c.lineTo(tipX, tipY);
      c.stroke();
      c.strokeStyle = '#d5e3e39a';
      c.lineWidth = 0.54;
      c.beginPath();
      c.moveTo(tipX, tipY);
      c.quadraticCurveTo(bobX - 4, tipY + 6, bobX, bobY);
      c.stroke();
      c.fillStyle = '#d5633e';
      c.fillRect(bobX - 1, bobY - 2, 2, 3);
      if (cast > 1.8)
        this.ring(
          c,
          bobX,
          bobY + 1,
          4 + Math.min(10, (cast - 1.8) * 8),
          0.14 + 0.36 * Math.exp(-(cast - 1.8)),
        );
    }
    for (
      let i = Math.floor((left - 370) / spacing);
      i <= Math.ceil((left + width) / spacing);
      i++
    ) {
      const school = swimmers(i, seed, t);
      const { phase, dir, fishDir, age } = school;
      for (let j = 0; j < school.ducks; j++) {
        const dx = school.x + school.dx + j * 31;
        const x = dx - left,
          y = rasterShoreline(dx, false, seed) + 21 + 4 * j + Math.sin(phase + t * 1.31 + j) * 0.6;
        if (x < -40 || x > width + 40) continue;
        const opacity = 1 - 0.58 * a.rain - 0.21 * a.night;
        this.ring(c, x - dir * 8, y, 13 + 0.9 * Math.sin(t * 2 + j), 0.4 * opacity);
        this.ring(c, x - dir * 13, y + 1, 17, 0.23 * opacity);
        this.sprite(c, j ? 'hen' : 'mallard', x, y, 20, 10, opacity, dir);
      }
      const x = school.fishX - left;
      if (x < -90 || x > width + 90) continue;
      const y = 417 + phase * 1.5;
      for (let j = 0; j < 3; j++) {
        const jump = j === 0 && age < 1;
        const h = jump ? Math.sin(age * Math.PI) * 17 : 0;
        const px = x - j * 23 + Math.sin(t * 1.86 + phase + j) * 2;
        const py = y + j * 7 + Math.sin(t * 1.2 + j + phase) * 1.8;
        const visibility = 0.055 + 0.19 * (0.5 + 0.5 * Math.sin(t * 0.63 + j + phase));
        c.save();
        c.translate(px, py - h);
        if (jump) c.rotate(-fishDir * 0.63 * Math.cos(age * Math.PI));
        this.sprite(
          c,
          'trout',
          0,
          0,
          18,
          6,
          (visibility + Math.min(1, h * 0.22) * 0.66) * (1 - 0.63 * a.rain),
          fishDir,
        );
        c.restore();
      }
      if (age >= 1 && age < 3) {
        const p = (age - 1) / 2;
        const px = school.x - left + 109 * Math.sin((t + 1 - age) * 0.123 + phase);
        this.ring(c, px, y, 3 + p * 27, 0.7 * (1 - p));
        this.ring(c, px, y, 2 + p * 19, 0.4 * (1 - p));
        if (p < 0.24) {
          c.fillStyle = '#d8eeef';
          c.globalAlpha = 0.84 * (1 - p / 0.24) * (1 - a.night * 0.65);
          for (let k = -3; k <= 3; k++)
            c.fillRect(
              Math.round(px + k * p * 18),
              Math.round(y - Math.sin(p * 13) * (10 - 2 * Math.abs(k))),
              1,
              2,
            );
          c.globalAlpha = 1;
        }
      }
    }
    if (a.rain > 0.02)
      for (let i = Math.floor(left / 28); i <= (left + width) / 28; i++) {
        const p = t * 1.65 + hash(i, 1482, seed);
        const x = i * 28 + hash(i, Math.floor(p), seed) * 28;
        this.ring(
          c,
          x - left,
          rasterShoreline(x, false, seed) + 12 + hash(i, Math.floor(p) + 739, seed) * 76,
          1 + 6 * (p % 1),
          0.38 * (1 - (p % 1)) * a.rain,
        );
      }
    c.restore();
  }
  meadow(
    c: CanvasRenderingContext2D,
    left: number,
    width: number,
    t: number,
    a: Atmosphere,
    seed: number,
  ) {
    c.save();
    for (let i = Math.floor((left - 64) / 42); i <= (left + width + 64) / 42; i++) {
      const r = (salt: number) => hash(i, 1300 + salt, seed);
      const dx = i * 42 + Math.round(r(1) * 34);
      const ground = meadowLine(dx, seed);
      if (ground > 418) continue;
      const x = dx - left,
        y = ground + 67 + Math.round(r(3) * 78);
      const phase = r(2) * 6.28;
      const wind =
        (1 + a.rain * 1.7) *
        (0.72 * Math.sin(t * 1.65 + dx * 0.014) + 0.49 * Math.sin(phase + 2.13 * t));
      if (y < 490) {
        const asset = (['oxeye', 'lupine', 'bush', 'rush', 'wildflowers'] as const)[
          Math.floor(5 * r(5))
        ];
        const h = 18 + Math.round(14 * r(6)),
          w = Math.round(h * (asset === 'bush' ? 1.72 : 1.11));
        this.sprite(
          c,
          asset,
          x,
          y,
          w,
          h,
          1,
          i % 2 ? 1 : -1,
          wind * (asset === 'bush' ? 0.62 : 1.38),
        );
      }
      if (r(4) > 0.86 && a.rain < 0.999) {
        const bx = x + Math.sin(t * 0.9 + phase) * 17 + Math.cos(t * 0.56) * 7,
          by = Math.min(431, y - 29) + Math.sin(t * 1.64 + phase) * 7;
        if (a.night < 0.65)
          this.sprite(
            c,
            'butterfly',
            bx,
            by,
            3 + Math.round(6 * Math.abs(Math.sin(t * 9 + phase))),
            7,
            (1 - smooth(0.22, 0.65, a.night)) * (1 - a.rain),
          );
        if (a.night > 0.5) {
          c.globalAlpha = (a.night - 0.5) * (1 + Math.sin(t * 1.27 + phase)) * (1 - a.rain);
          c.fillStyle = '#fcfba0';
          c.fillRect(bx, by, 2, 2);
          c.globalAlpha *= 0.19;
          c.fillRect(bx - 2, by - 2, 6, 6);
        }
      }
    }
    c.restore();
  }
}
