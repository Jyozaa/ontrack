import { drawBirds } from './birds';
import { AssetLibrary } from './assets';
import { clouds, type SpriteName } from '../world/catalog';
import { hash, HEIGHT } from '../world/generation';
import {
  bankPlants,
  plantAsset,
  shoreline,
  soilHeight,
  SECTION,
  type Plant,
} from '../world/terrain';
import { cameraOffset, depthRates } from './camera';
import { surface } from './surface';
import { Lake } from './water';
import metadata from '../world/asset-metadata.json';
import type { Atmosphere } from './atmosphere';
const BLEED = 2;
type Layer = 'mist' | 'peaks' | 'hills' | 'shore' | 'near';
interface Tile {
  day: HTMLCanvasElement;
  night: HTMLCanvasElement | null;
  nightPaint: () => HTMLCanvasElement;
  index: number;
  layer: Layer;
  count: number;
  top: number;
  sourceLeft: number;
  coreWidth: number;
  herbs: Plant[];
}
export class Scenery {
  birdCount = 0;
  private cache = new Map<string, Tile>();
  private portrait = false;
  private seed = NaN;
  private scale = 0;
  private source = surface(1, 1);
  private lake = new Lake();
  private used = new Set<string>();
  private lastSky = '';
  private sky = surface(1, 1);
  constructor(private art: AssetLibrary) {}
  get canvasBytes() {
    let bytes =
      (this.source.canvas.width * this.source.canvas.height +
        this.sky.canvas.width * this.sky.canvas.height) *
      4;
    for (const t of this.cache.values())
      bytes += (t.day.width * t.day.height + (t.night ? t.night.width * t.night.height : 0)) * 4;
    return bytes;
  }
  get cachedCanvases() {
    let count = 2;
    for (const tile of this.cache.values()) count += tile.night ? 2 : 1;
    return count;
  }
  get chunks() {
    return this.cache.size;
  }
  get placements() {
    let count = 0;
    for (const tile of this.cache.values()) count += tile.count;
    return count;
  }
  get waterMode() {
    return this.lake.mode;
  }
  private sprite(
    ctx: CanvasRenderingContext2D,
    name: SpriteName,
    x: number,
    y: number,
    w: number,
    h: number,
    night: boolean,
  ) {
    const transform = ctx.getTransform(),
      scale = transform.a;
    const logicalWidth = Math.max(1, Math.round(w)),
      logicalHeight = Math.max(1, Math.round(h));
    const image = this.art.projected(name, logicalWidth, logicalHeight, scale, night);
    const left = Math.round((x - logicalWidth / 2) * scale + transform.e),
      top = Math.round((y - logicalHeight) * scale + transform.f);
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(image, left, top);
    ctx.restore();
    this.art.releaseProjection(image);
  }
  private plant(ctx: CanvasRenderingContext2D, p: Plant, night: boolean) {
    const name = plantAsset(p);
    const img = this.art.get(name);
    const width = (p.height * img.width) / img.height;
    this.sprite(
      ctx,
      name,
      Math.round(p.x + (0.5 - metadata[name].anchorX) * width),
      Math.round(p.y),
      Math.round(width),
      Math.round(p.height),
      night,
    );
  }
  private profile(
    ctx: CanvasRenderingContext2D,
    start: number,
    end: number,
    upper: (x: number) => number,
    lower: (x: number) => number,
  ) {
    const t = ctx.getTransform(),
      path = new Path2D();
    for (let x = start; x < end; x++) {
      const left = Math.round(x * t.a + t.e),
        right = Math.round((x + 1) * t.a + t.e);
      const top = Math.round(Math.ceil(upper(x)) * t.d + t.f),
        bottom = Math.round(Math.ceil(lower(x)) * t.d + t.f);
      path.rect(left, top, right - left, bottom - top);
    }
    return path;
  }
  private turf(
    ctx: CanvasRenderingContext2D,
    path: Path2D,
    name: 'grass-1' | 'grass-2',
    night: boolean,
  ) {
    const transform = ctx.getTransform(),
      pattern = ctx.createPattern(this.art.painted(name, night), 'repeat')!;
    pattern.setTransform(transform);
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = pattern;
    ctx.fill(path);
    ctx.restore();
  }
  private bank(
    ctx: CanvasRenderingContext2D,
    index: number,
    near: boolean,
    night: boolean,
    span = SECTION,
  ) {
    const start = index * SECTION - BLEED,
      end = index * SECTION + span + BLEED;
    const edge = (x: number) => shoreline(x, near, this.seed);
    this.turf(
      ctx,
      this.profile(
        ctx,
        start,
        end,
        (x) => (near ? edge(x) : soilHeight(x, false, this.seed)),
        (x) => (near ? HEIGHT : edge(x)),
      ),
      near ? 'grass-1' : 'grass-2',
      night,
    );
    if (!near) {
      const clip = this.profile(ctx, start, end, () => 0, edge),
        transform = ctx.getTransform();
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clip(clip);
      ctx.setTransform(transform);
      for (let cell = Math.floor(start / 190) - 2; cell <= Math.ceil(end / 190) + 2; cell++) {
        const r = hash(cell, 811, this.seed),
          x = cell * 190 + (r - 0.5) * 90;
        const width = Math.round(250 + r * 100);
        let y = 0;
        for (let gx = x - width / 2; gx <= x + width / 2; gx += 8)
          y = Math.max(y, shoreline(gx, false, this.seed));
        y += 6;
        this.sprite(
          ctx,
          cell % 2 ? 'grove-1' : 'grove-2',
          Math.round(x),
          Math.round(y),
          width,
          Math.round(65 + r * 31),
          night,
        );
      }
      ctx.restore();
      // Buried image bases never define a visible forest or water boundary.
      this.turf(
        ctx,
        this.profile(ctx, start, end, (x) => edge(x) - 12, edge),
        'grass-2',
        night,
      );
    }
    const plants = bankPlants(index, near, this.seed);
    for (const p of plants) if (!near || !this.movingHerb(p)) this.plant(ctx, p, night);
    return plants.length;
  }
  private distant(
    ctx: CanvasRenderingContext2D,
    index: number,
    layer: Layer,
    night: boolean,
    span = SECTION,
  ) {
    const spacing =
      (layer === 'mist' ? 950 : layer === 'peaks' ? 780 : 435) * (this.portrait ? 0.63 : 1);
    const start = index * SECTION;
    for (
      let i = Math.floor(start / spacing) - 2;
      i <= Math.ceil((start + span) / spacing) + 2;
      i++
    ) {
      const r = hash(i, layer === 'mist' ? 701 : layer === 'peaks' ? 702 : 703, this.seed);
      const x = i * spacing + (r - 0.5) * spacing * 0.31;
      let name: SpriteName, width: number, height: number, bottom: number;
      if (layer === 'hills') {
        name = r > 0.5 ? 'slope-1' : 'slope-2';
        width = spacing * (1.65 + r * 0.3);
        height = 80 + r * 77;
        bottom = 370;
      } else {
        const variants: SpriteName[] =
          layer === 'mist'
            ? ['ridge', 'glacier', 'green-1', 'green-2']
            : [
                'green-1',
                (['massif', 'crags', 'glacier', 'ridge'] as const)[
                  Math.floor(hash(Math.floor(i / 6), 741, this.seed) * 4)
                ],
                'green-2',
                (['crags', 'ridge', 'massif', 'glacier'] as const)[
                  Math.floor(hash(Math.floor(i / 6), 742, this.seed) * 4)
                ],
                'green-1',
                'green-2',
              ];
        name = variants[((i % variants.length) + variants.length) % variants.length];
        width = spacing * (1.4 + r * 0.35);
        height = (layer === 'mist' ? 180 : 203) + r * 69;
        bottom = (layer === 'mist' ? 329 : 354) + Math.round((hash(i, 743, this.seed) - 0.5) * 12);
        if (layer === 'peaks' && ((i % 6) + 6) % 6 === 5) height = 180 + r * 45;
      }
      this.sprite(
        ctx,
        name,
        Math.round(x),
        this.portrait ? bottom - 15 : bottom,
        Math.round(width),
        Math.round(height * (this.portrait ? 0.8 : 1)),
        night,
      );
    }
  }
  private tile(index: number, layer: Layer) {
    const key = layer + '/' + index;
    let tile = this.cache.get(key);
    if (tile) return tile;
    const coreOrigin = Math.round(index * SECTION * this.scale);
    const origin = Math.round((index * SECTION - BLEED) * this.scale);
    const end = Math.round(((index + 1) * SECTION + BLEED) * this.scale);
    const coreEnd = Math.round((index + 1) * SECTION * this.scale);
    const bounds = {
      mist: [20, 340],
      peaks: [20, 365],
      hills: [170, 380],
      shore: [190, 426],
      near: [60, 600],
    }[layer];
    const top = Math.round(bounds[0] * this.scale),
      bottom = Math.ceil(bounds[1] * this.scale);
    const build = (night: boolean) => {
      const paint = surface(end - origin, bottom - top, true);
      paint.setTransform(this.scale, 0, 0, this.scale, -origin, -top);
      const count =
        layer === 'shore' || layer === 'near'
          ? this.bank(paint, index, layer === 'near', night)
          : (this.distant(paint, index, layer, night), 0);
      if (layer === 'mist' || layer === 'hills') {
        paint.setTransform(1, 0, 0, 1, 0, 0);
        paint.globalCompositeOperation = 'source-atop';
        paint.globalAlpha = layer === 'mist' ? 0.2 : 0.12;
        paint.fillStyle = night ? '#536682' : '#b7d2df';
        paint.fillRect(0, 0, paint.canvas.width, paint.canvas.height);
      }
      return { image: paint.canvas, count };
    };
    const day = build(false);
    tile = {
      day: day.image,
      night: null,
      nightPaint: () => build(true).image,
      count: day.count,
      index,
      layer,
      top,
      sourceLeft: coreOrigin - origin,
      coreWidth: coreEnd - coreOrigin,
      herbs:
        layer === 'near'
          ? bankPlants(index, true, this.seed).filter(
              (p) => this.movingHerb(p) && p.x >= index * SECTION && p.x < (index + 1) * SECTION,
            )
          : [],
    };
    this.cache.set(key, tile);
    return tile;
  }
  private layer(
    ctx: CanvasRenderingContext2D,
    layer: Layer,
    pos: number,
    width: number,
    night: number,
  ) {
    const left = cameraOffset(pos, depthRates[layer], width, this.scale);
    const first = Math.floor(left / SECTION),
      last = Math.floor((left + width) / SECTION);
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    for (let i = first; i <= last; i++) {
      this.used.add(layer + '/' + i);
      const tile = this.tile(i, layer);
      const x = Math.round(i * SECTION * this.scale) - Math.round(left * this.scale);
      ctx.drawImage(
        tile.day,
        tile.sourceLeft,
        0,
        tile.coreWidth,
        tile.day.height,
        x,
        tile.top,
        tile.coreWidth,
        tile.day.height,
      );
      if (night > 0.002) {
        ctx.globalAlpha = night;
        tile.night ??= tile.nightPaint();
        ctx.drawImage(
          tile.night,
          tile.sourceLeft,
          0,
          tile.coreWidth,
          tile.night.height,
          x,
          tile.top,
          tile.coreWidth,
          tile.night.height,
        );
        ctx.globalAlpha = 1;
      }
    }
    ctx.restore();
    return left;
  }
  private skyPaint(width: number, a: Atmosphere) {
    const key = [
      width,
      Math.round(a.night * 48),
      Math.round(a.cloud * 24),
      Math.round(a.golden * 24),
    ].join('/');
    if (key === this.lastSky) return;
    this.lastSky = key;
    this.sky.canvas.width = width;
    this.sky.canvas.height = Math.ceil(HEIGHT * this.scale);
    const paint = this.sky;
    const mix = (day: number[], night: number[]) =>
      'rgb(' +
      day.map((v, i) => Math.round(v * (1 - a.night) + night[i] * a.night)).join(',') +
      ')';
    const grade = paint.createLinearGradient(0, 0, 0, this.sky.canvas.height);
    grade.addColorStop(
      0,
      mix([107 + a.cloud * 32, 164 + a.cloud * 12, 220 - a.cloud * 23], [20, 31, 54]),
    );
    grade.addColorStop(1, mix([180, 214, 226], [57, 73, 92]));
    paint.fillStyle = grade;
    paint.fillRect(0, 0, width, paint.canvas.height);
  }
  draw(
    ctx: CanvasRenderingContext2D,
    width: number,
    pos: number,
    seed: number,
    t: number,
    a: Atmosphere,
    motion: boolean,
  ) {
    const scale = ctx.getTransform().a;
    if (this.seed !== seed || this.scale !== scale || this.portrait !== width < 500) {
      this.clear();
      this.seed = seed;
      this.scale = scale;
      this.portrait = width < 500;
      this.lastSky = '';
    }
    const pw = ctx.canvas.width,
      ph = ctx.canvas.height;
    if (this.source.canvas.width !== pw || this.source.canvas.height !== ph) {
      this.source.canvas.width = pw;
      this.source.canvas.height = ph;
      this.source.imageSmoothingEnabled = false;
      this.lastSky = '';
    }
    this.skyPaint(pw, a);
    const paint = this.source;
    paint.setTransform(1, 0, 0, 1, 0, 0);
    paint.drawImage(this.sky.canvas, 0, 0);
    paint.setTransform(scale, 0, 0, scale, 0, 0);
    const clock = motion ? t : 0;
    this.used.clear();
    this.layer(paint, 'mist', pos, width, a.night);
    // Clouds occupy both sides of the distant peaks. Every cell has its own slow
    // drift and silhouette. Drift is bounded so residency stays deterministic.
    const left = cameraOffset(pos, depthRates.sky, width, scale);
    for (let i = Math.floor(left / 325) - 1; i <= Math.ceil((left + width) / 325); i++) {
      const r = hash(i, 720, seed),
        name = clouds[((i % 8) + 8) % 8];
      const x = i * 325 + (r - 0.5) * 160 - left + Math.sin(clock * (0.006 + r * 0.005) + i) * 19;
      const w = 125 + r * 145,
        img = this.art.get(name),
        h = Math.min(96, (w * img.height) / img.width);
      paint.globalAlpha = 0.83;
      this.sprite(paint, name, Math.round(x * scale) / scale, 78 + r * 98, w, h, false);
      if (a.night > 0.002) {
        paint.globalAlpha = a.night;
        this.sprite(paint, name, Math.round(x * scale) / scale, 78 + r * 98, w, h, true);
      }
      paint.globalAlpha = 1;
    }
    const fog = (opacity: number) => {
      if (a.fogAmount < 0.002) return;
      paint.fillStyle = a.night > 0.5 ? '#536777' : '#c3d7d5';
      paint.globalAlpha = a.fogAmount * opacity;
      paint.fillRect(0, 0, width, HEIGHT);
      paint.globalAlpha = 1;
    };
    fog(0.48);
    this.layer(paint, 'peaks', pos, width, a.night);
    this.birdCount = motion
      ? drawBirds(paint, this.art, width, clock, seed, a.night, a.rain, false)
      : 0;
    fog(0.34);
    this.layer(paint, 'hills', pos, width, a.night);
    fog(0.23);
    const far = this.layer(paint, 'shore', pos, width, a.night);
    fog(0.08);
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(paint.canvas, 0, 0);
    ctx.restore();
    const near = cameraOffset(pos, depthRates.near, width, scale);
    this.lake.draw(ctx, paint.canvas, scale, far, near, clock, seed, a.night, a.rain);
    if (motion)
      this.birdCount += drawBirds(ctx, this.art, width, clock, seed, a.night, a.rain, true);
    this.layer(ctx, 'near', pos, width, a.night);
    this.herbs(ctx, near, clock, a.night, motion);
    for (const [key, tile] of this.cache)
      if (!this.used.has(key)) {
        tile.day.width = 1;
        if (tile.night) tile.night.width = 1;
        this.cache.delete(key);
      }
  }
  private movingHerb(p: Plant) {
    return ['flower', 'reed', 'fern'].includes(p.kind) && hash(p.id, 1080, this.seed) > 0.68;
  }
  private herbs(
    ctx: CanvasRenderingContext2D,
    left: number,
    t: number,
    night: number,
    motion: boolean,
  ) {
    const scale = ctx.getTransform().a;
    for (const tile of this.cache.values()) {
      if (tile.layer !== 'near' || !this.used.has('near/' + tile.index)) continue;
      for (const p of tile.herbs) {
        const name = plantAsset(p),
          source = this.art.get(name),
          width = Math.round((p.height * source.width) / source.height),
          height = Math.round(p.height);
        const rootX = Math.round((p.x - left) * scale) / scale,
          rootY = Math.round(p.y * scale) / scale;
        ctx.save();
        ctx.translate(rootX, rootY);
        ctx.transform(
          1,
          0,
          motion ? Math.sin(t * (0.31 + hash(p.id, 1081, this.seed) * 0.14) + p.phase) * 0.018 : 0,
          1,
          0,
          0,
        );
        for (const variant of [false, true]) {
          if (variant && night <= 0.002) continue;
          ctx.globalAlpha = variant ? night : 1;
          ctx.drawImage(
            this.art.raster(name, width, height, variant),
            -Math.round(metadata[name].anchorX * width),
            -height,
          );
        }
        ctx.restore();
      }
    }
  }
  private clear() {
    for (const tile of this.cache.values()) {
      tile.day.width = 1;
      if (tile.night) tile.night.width = 1;
    }
    this.cache.clear();
  }
  dispose() {
    this.clear();
    this.source.canvas.width = 1;
    this.sky.canvas.width = 1;
    this.lake.dispose();
  }
}
