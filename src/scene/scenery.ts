import { AssetLibrary } from './assets';
import { clouds, firs, pines, rocks, type SpriteName } from '../world/catalog';
import {
  CHUNK_SIZE,
  HEIGHT,
  WATERLINE,
  forestSection,
  hash,
  headland,
  parallax,
  type Forest,
} from '../world/generation';
import type { Atmosphere } from './atmosphere';
import { lake, SpriteReflections } from './water';
import shorelines from '../world/shorelines.json';

export function surface(w: number, h: number, software = false) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: software })!;
  ctx.imageSmoothingEnabled = false;
  return ctx;
}
function over(ctx: CanvasRenderingContext2D, color: string, alpha: number, w: number, h: number) {
  if (alpha < 0.004) return;
  ctx.globalAlpha = Math.min(1, alpha);
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, w, h);
  ctx.globalAlpha = 1;
}
interface Tile {
  image: HTMLCanvasElement;
  count: number;
}
const FOREST_TOP = 190;
export class Scenery {
  private cache = new Map<string, Tile>();
  private seed = NaN;
  private reflections = new SpriteReflections();
  private source = surface(1, 1);
  constructor(private art: AssetLibrary) {}
  get chunks() {
    return this.cache.size;
  }
  get placements() {
    let n = 0;
    for (const t of this.cache.values()) n += t.count;
    return n;
  }
  private sprite(
    ctx: CanvasRenderingContext2D,
    name: SpriteName,
    x: number,
    bottom: number,
    w: number,
    h: number,
  ) {
    ctx.drawImage(
      this.art.get(name),
      Math.round(x - w / 2),
      Math.round(bottom - h),
      Math.round(w),
      Math.round(h),
    );
  }
  private forestTile(i: number, layer: Forest) {
    const key = layer + i;
    const cached = this.cache.get(key);
    if (cached) return cached;
    const ctx = surface(CHUNK_SIZE, WATERLINE - FOREST_TOP, true);
    ctx.translate(-i * CHUNK_SIZE, -FOREST_TOP);
    // Overlay staggered forested spurs from ridge to shore. Each spur uses the
    // global grid, including all neighbours whose painted extent crosses a tile.
    const spurs = forestSection(i, layer, this.seed);
    for (const spur of spurs)
      this.sprite(ctx, spur.sprite, spur.x, spur.y, spur.width, spur.height);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = 'source-atop';
    over(
      ctx,
      layer === 'hills' ? '#98b9bc' : '#649592',
      layer === 'hills' ? 0.28 : 0.15,
      CHUNK_SIZE,
      ctx.canvas.height,
    );
    const tile = { image: ctx.canvas, count: spurs.length };
    this.cache.set(key, tile);
    return tile;
  }
  private forest(
    ctx: CanvasRenderingContext2D,
    layer: Forest,
    pos: number,
    w: number,
    visible: Set<string>,
  ) {
    const left = Math.round(pos * parallax[layer] - w / 2);
    for (let i = Math.floor(left / CHUNK_SIZE); i <= Math.floor((left + w - 1) / CHUNK_SIZE); i++) {
      visible.add(layer + i);
      ctx.drawImage(this.forestTile(i, layer).image, i * CHUNK_SIZE - left, FOREST_TOP);
    }
  }
  private mountains(ctx: CanvasRenderingContext2D, far: boolean, pos: number, w: number) {
    const spacing = far ? 1000 : 850;
    const left = pos * (far ? parallax.mist : parallax.peaks) - w / 2;
    for (let i = Math.floor(left / spacing) - 1; i <= Math.ceil((left + w) / spacing) + 1; i++) {
      const r = hash(i, far ? 31 : 32, this.seed);
      const x = i * spacing + (far ? 260 : -58) + (r - 0.5) * 220 - left;
      const width = spacing * (1.36 + r * 0.55);
      if (x + width / 2 < 0 || x - width / 2 > w) continue;
      const name = far ? (r > 0.45 ? 'ridge' : 'glacier') : r > 0.52 ? 'crags' : 'massif';
      const h = (far ? 178 : 199) + r * (far ? 57 : 70);
      this.sprite(ctx, name, x, far ? 315 : 349, width, h);
    }
  }
  private headlands(
    ctx: CanvasRenderingContext2D,
    near: boolean,
    pos: number,
    w: number,
    time: number,
  ) {
    const spacing = near ? 690 : 400;
    const left = pos * (near ? parallax.bank : parallax.islands) - w / 2;
    const first = Math.floor(left / spacing) - 1,
      last = Math.ceil((left + w) / spacing);
    const items = [];
    for (let i = first; i <= last; i++) {
      const a = headland(i, near, this.seed);
      if (a.x + a.width / 2 > left && a.x - a.width / 2 < left + w) items.push(a);
    }
    items.sort((a, b) => a.y - b.y);
    for (const a of items) {
      const x = Math.round(a.x - left);
      // The far peninsulas carry entire rooted groves. The near cut bank has
      // individual shrubs and spruce tucked behind its grass-covered crest.
      const grove = a.pine || (!near && a.shrub > 0.38);
      const name = grove
        ? near
          ? a.rock % 2
            ? 'meadow-1'
            : 'meadow-2'
          : a.rock % 2
            ? 'grove-1'
            : 'grove-2'
        : rocks[a.rock];
      const img = this.art.get(name);
      const h = grove ? Math.round((a.width * img.height) / img.width) : a.height;

      if (near && !grove) {
        const root = a.y - Math.round(h * 0.4);
        if (a.shrub > 0.65) {
          const pine = this.art.get(pines[a.tree]);
          const tw = Math.round((a.treeHeight * pine.width) / pine.height);
          this.breeze(ctx, pine, x - a.width * 0.1, root, tw, a.treeHeight, time, a.phase, a.y);
        }
        const shrub = this.art.get(a.shrub > 0.5 ? 'willow' : 'rowan');
        this.breeze(
          ctx,
          shrub,
          x + a.width * 0.17,
          root + 3,
          h * 0.62,
          h * 0.48,
          time,
          a.phase + 2,
          a.y,
        );
      }
      if (near && grove && a.shrub > 0.45) {
        const right = name === 'meadow-2';
        const tree = this.art.get(firs[a.rock]);
        const th = Math.round(a.treeHeight * 1.42);
        this.breeze(
          ctx,
          tree,
          x + (right ? 1 : -1) * a.width * 0.29,
          a.y - h * 0.14,
          (th * tree.width) / tree.height,
          th,
          time,
          a.phase + 1,
          a.y,
        );
      }
      this.reflections.draw(ctx, img, x, a.y, a.width, h, time, a.phase, shorelines[name].contact);
      if (near && grove) this.breeze(ctx, img, x, a.y, a.width, h, time, a.phase);
      else this.sprite(ctx, name, x, a.y, a.width, h);
      if (near) {
        const shelf = shorelines[name].stems;
        for (let k = 0; k < shelf.length; k++) {
          const [u, v] = shelf[k];
          const stem = Math.round(x + (u - 0.5) * a.width);
          const y = Math.round(a.y + (v - 1) * h);
          const lean = Math.round(Math.sin(time * 0.65 + a.phase + k) * 1.1);
          ctx.fillStyle = '#72854e';
          ctx.fillRect(stem, y - 3, 1, 4);
          ctx.fillStyle = ['#e7c46b', '#e1e2c0', '#bf6c56'][k % 3];
          ctx.fillRect(stem + lean, y - 4, 2, 1);
        }
      }
    }
  }
  private breeze(
    ctx: CanvasRenderingContext2D,
    img: ImageBitmap,
    x: number,
    y: number,
    w: number,
    h: number,
    t: number,
    phase: number,
    waterline?: number,
  ) {
    if (waterline !== undefined)
      this.reflections.draw(ctx, img, x, waterline + (waterline - y) * 0.48, w, h, t, phase);
    const dx = Math.round(x - w / 2),
      dy = Math.round(y - h);
    // Only the crown tips move. Join the slices at a fixed branch level.
    const sy = Math.round(img.height * 0.38),
      dh = Math.round(h * 0.38);
    const shift = Math.round(Math.sin(t * 0.55 + phase) * 0.76);
    ctx.drawImage(img, 0, 0, img.width, sy, dx + shift, dy, Math.round(w), dh);
    ctx.drawImage(
      img,
      0,
      sy,
      img.width,
      img.height - sy,
      dx,
      dy + dh,
      Math.round(w),
      Math.round(h) - dh,
    );
  }
  draw(
    ctx: CanvasRenderingContext2D,
    w: number,
    pos: number,
    seed: number,
    t: number,
    a: Atmosphere,
    motion: boolean,
  ) {
    if (seed !== this.seed) {
      this.clearTiles();
      this.seed = seed;
    }
    if (this.source.canvas.width !== w) {
      this.source.canvas.width = w;
      this.source.canvas.height = WATERLINE;
      this.source.imageSmoothingEnabled = false;
    }
    const sky = this.source;
    const grad = sky.createLinearGradient(0, 0, 0, WATERLINE);
    grad.addColorStop(0, '#77ace1');
    grad.addColorStop(0.62, '#acd3ec');
    grad.addColorStop(1, '#d2e3dd');
    sky.fillStyle = grad;
    sky.fillRect(0, 0, w, WATERLINE);
    over(sky, '#eab795', a.golden * 0.55, w, WATERLINE);
    over(sky, '#aabec8', Math.max(0, a.cloud - 0.12) * 0.74, w, WATERLINE);
    over(sky, '#26395d', a.night * 0.86, w, WATERLINE);
    const clock = motion ? t : 0;
    if (a.night > 0.1) {
      sky.fillStyle = '#ebead4';
      sky.globalAlpha = a.night * (1 - a.cloud) * 0.9;
      for (let j = 0; j < 78; j++) {
        const x = Math.floor(hash(j, 57, seed) * w),
          y = Math.floor(hash(j, 59, seed) * 175);
        sky.fillRect(x, y, 1, 1);
      }
      sky.globalAlpha = 1;
    }
    for (let row = 0; row < 2; row++) {
      const spacing = row ? 464 : 335;
      const left = pos * (row ? 0.24 : 0.14) + clock * (row ? 0.72 : 0.39) - w / 2;
      for (let i = Math.floor(left / spacing) - 1; i <= Math.ceil((left + w) / spacing); i++) {
        const r = hash(i, row + 35, seed);
        const n =
          clouds[
            (Math.abs(i + Math.floor(hash(Math.floor(i / 3), row + 91, seed) * 5)) + row * 3) %
              clouds.length
          ];
        const img = this.art.get(n);
        const size = (row ? 182 : 113) + r * (row ? 112 : 82);
        const h = Math.min(row ? 97 : 56, (size * img.height) / img.width);
        this.sprite(
          sky,
          n,
          i * spacing - left + (r - 0.5) * 155,
          (row ? 81 : 147) + r * (row ? 65 : 40),
          size,
          h,
        );
      }
    }
    this.mountains(sky, true, pos, w);
    over(sky, '#c2dceb', 0.26 + a.fogAmount * 0.44, w, WATERLINE);
    this.mountains(sky, false, pos, w);
    over(sky, '#b5d1d9', 0.05 + a.fogAmount * 0.43, w, WATERLINE);
    const visible = new Set<string>();
    this.forest(sky, 'hills', pos, w, visible);
    over(sky, '#b9cfd0', a.fogAmount * 0.43, w, WATERLINE);
    this.forest(sky, 'forest', pos, w, visible);
    for (const [key, tile] of this.cache)
      if (!visible.has(key)) {
        tile.image.width = 1;
        this.cache.delete(key);
      }
    if (motion && t % 77 < 19 && a.rain < 0.5 && a.night < 0.65) {
      const bx = Math.round(((t % 77) / 19) * (w + 100) - 50);
      sky.fillStyle = '#526d7c';
      for (let i = 0; i < 3; i++) {
        const x = bx - i * 13,
          y = Math.round(158 + i * 3 + Math.sin(t * 0.7 + i) * 3);
        const wing = Math.round(Math.sin(t * 3 + i));
        sky.fillRect(x, y, 2, 1);
        sky.fillRect(x - 2, y + wing, 2, 1);
        sky.fillRect(x + 2, y + wing, 2, 1);
      }
    }
    ctx.drawImage(sky.canvas, 0, 0);
    lake(ctx, sky.canvas, w, pos, clock, seed);
    this.headlands(ctx, false, pos, w, clock);
    this.headlands(ctx, true, pos, w, clock);
    over(ctx, '#bbcdcb', a.fogAmount * 0.21, w, HEIGHT);
    over(ctx, '#8095a1', Math.max(0, a.cloud - 0.12) * 0.28, w, HEIGHT);
    ctx.globalCompositeOperation = 'multiply';
    over(ctx, '#f9cfab', a.golden * 0.65, w, HEIGHT);
    over(ctx, '#40577f', a.night * 0.96, w, HEIGHT);
    ctx.globalCompositeOperation = 'source-over';
  }
  private clearTiles() {
    for (const t of this.cache.values()) t.image.width = 1;
    this.cache.clear();
  }
  dispose() {
    this.reflections.dispose();
    this.clearTiles();
    this.source.canvas.width = 1;
  }
}
