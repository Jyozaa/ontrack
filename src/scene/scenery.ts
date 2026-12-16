import { drawBirds } from './birds';
import { AssetLibrary } from './assets';
import { clouds, type SpriteName } from '../world/catalog';
import { field, hash, HEIGHT, smooth } from '../world/generation';
import { bankPlants, plantAsset, shoreline, SECTION, type Plant } from '../world/terrain';
import { cameraOffset, depthRates } from './camera';
import { surface } from './surface';
import { Lake } from './water';
import metadata from '../world/asset-metadata.json';
import type { Atmosphere } from './atmosphere';
const BLEED = 2;
type Layer = 'mist' | 'peaks' | 'hills' | 'shore';
interface Tile {
  day: HTMLCanvasElement;
  night: HTMLCanvasElement | null;
  nightPaint: () => HTMLCanvasElement;
  count: number;
  top: number;
  sourceLeft: number;
  coreWidth: number;
}
export class Scenery {
  birdCount = 0;
  private cache = new Map<string, Tile>();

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
    night: boolean | 'sunset',
  ) {
    const transform = ctx.getTransform(),
      scale = transform.a;
    const logicalWidth = Math.max(1, Math.round(w)),
      logicalHeight = Math.max(1, Math.round(h));

    const left = Math.round((x - logicalWidth / 2) * scale + transform.e),
      top = Math.round((y - logicalHeight) * scale + transform.f);
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (ctx === this.source) {
      // Clouds are always drawn whole and never straddle cached tile cuts.
      // Project their small logical rasters directly, keeping the native LRU
      // for scenery which requires identical sampling across adjacent tiles.
      ctx.drawImage(
        this.art.raster(name, logicalWidth, logicalHeight, night),
        left,
        top,
        Math.round(logicalWidth * scale),
        Math.round(logicalHeight * scale),
      );
    } else {
      const image = this.art.projected(name, logicalWidth, logicalHeight, scale, night);
      ctx.drawImage(image, left, top);
      this.art.releaseProjection(image);
    }
    ctx.restore();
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
  private bank(ctx: CanvasRenderingContext2D, index: number, night: boolean, span = SECTION) {
    const start = index * SECTION - BLEED,
      end = index * SECTION + span + BLEED;
    const edge = (x: number) => Math.ceil(shoreline(x, false, this.seed));
    const transform = ctx.getTransform();
    const scale = transform.a;
    const local = (x: number) => Math.round(x * scale + transform.e);
    const mask = this.profile(ctx, start, end, () => 0, edge);
    const grass = this.profile(
      ctx,
      start,
      end,
      (x) => edge(x) - 3 - 2 * field(x, 75, 842, this.seed),
      edge,
    );
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clip(mask);
    ctx.fillStyle = night ? '#1a3438' : '#739951';
    ctx.fill(grass);
    // Only the low meadow follows the bank. Group adjacent world columns
    // sharing an elevation, sampling the same projected sprite on both sides
    // of a section boundary. Tree trunks and rock profiles stay rigid.
    for (let i = Math.floor(start / 594) - 1; i <= Math.ceil(end / 594) + 1; i++) {
      const r = hash(i, 827, this.seed);
      const center = Math.round(i * 594 + (r - 0.5) * 104);
      const w = Math.round(850 + 126 * r);
      const left = center - Math.floor(w / 2);
      if (left >= end || left + w <= start) continue;
      const cover = field(center, 1500, 310, this.seed);
      const name =
        cover > 0.62 && i % 2 !== 0 ? 'meadow-wood' : i % 2 ? 'meadow-valley' : 'meadow-bank';
      const h = Math.round(65 + r * 28 + cover * 16);
      const meadow = this.art.projected(name, w, h, scale, night);
      const x0 = local(left);
      for (let x = Math.max(start, left); x < Math.min(end, left + w);) {
        const y = edge(x);
        let next = x + 1;
        while (next < Math.min(end, left + w) && edge(next) === y) next++;
        const sx = local(x) - x0,
          sw = local(next) - local(x);
        const top = Math.round((y + 1) * scale + transform.f) - meadow.height;
        if (sw > 0)
          ctx.drawImage(meadow, sx, 0, sw, meadow.height, local(x), top, sw, meadow.height);
        x = next;
      }
      this.art.releaseProjection(meadow);
    }
    ctx.setTransform(transform);
    const gravel = this.profile(
      ctx,
      start,
      end,
      (x) => edge(x) - 1 - field(x, 19, 448, this.seed) * 3,
      edge,
    );
    const stones = this.profile(
      ctx,
      start,
      end,
      (x) => edge(x) - 1 - field(x, 27, 449, this.seed) * 1.6,
      edge,
    );
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = night ? '#172936' : '#597960';
    ctx.fill(gravel);
    ctx.fillStyle = night ? '#425368' : '#c6c299';
    ctx.fill(stones);
    ctx.setTransform(transform);
    const plants = bankPlants(index, false, this.seed);
    for (const p of plants) {
      if (p.kind !== 'rock') {
        const len = p.height * 0.43;
        ctx.fillStyle = night ? '#07182170' : '#143c506e';
        const y = Math.round(p.y - p.height * 0.025);
        ctx.fillRect(Math.round(p.x - len), y, len + 2, 2);
      }
      this.plant(ctx, p, night);
    }
    ctx.restore();
    return plants.length;
  }

  private distant(
    ctx: CanvasRenderingContext2D,
    index: number,
    layer: Layer,
    night: boolean,
    span = SECTION,
  ) {
    const spacing = layer === 'mist' ? 795 : layer === 'peaks' ? 734 : 683;
    const start = index * SECTION;
    for (
      let i = Math.floor(start / spacing) - 1;
      i <= Math.ceil((start + span) / spacing) + 1;
      i++
    ) {
      const r = hash(i, layer === 'mist' ? 701 : layer === 'peaks' ? 702 : 703, this.seed);
      const x = Math.round(i * spacing + (r - 0.5) * spacing * 0.28);
      const group = hash(Math.floor(i / 3), 741, this.seed);
      const pick = (((i + Math.floor(group * 3)) % 3) + 3) % 3;
      const snowy = i % 2 ? 'glacier' : 'ridge';
      const rocky = (['green-1', 'crags', 'green-2'] as const)[pick];
      const width = Math.round(spacing * (1.49 + hash(i, 773, this.seed) * 0.21));
      if (x + width / 2 < start - BLEED || x - width / 2 > start + span + BLEED) continue;
      if (layer === 'hills') {
        const name = (['slope-3', 'slope-1', 'slope-2'] as const)[((i % 3) + 3) % 3];
        this.sprite(ctx, name, x, 378, width, 119 + r * 50, night);
      } else if (layer === 'mist') {
        this.sprite(ctx, snowy, x, 378, width, 163 + r * 76, night);
      } else {
        const isRocky = hash(i, 742, this.seed) < 0.56 || hash(i - 1, 742, this.seed) >= 0.56;
        const name = isRocky ? rocky : 'massif';
        this.sprite(ctx, name, x, 378, width, (isRocky ? 164 : 178) + r * 62, night);
      }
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
      mist: [70, 380],
      peaks: [70, 380],
      hills: [190, 382],
      shore: [185, 426],
    }[layer];
    const top = Math.round(bounds[0] * this.scale),
      bottom = Math.ceil(bounds[1] * this.scale);
    const build = (night: boolean) => {
      const paint = surface(end - origin, bottom - top, true);
      paint.setTransform(this.scale, 0, 0, this.scale, -origin, -top);
      const count =
        layer === 'shore'
          ? this.bank(paint, index, night)
          : (this.distant(paint, index, layer, night), 0);
      if (layer !== 'shore') {
        paint.setTransform(1, 0, 0, 1, 0, 0);
        paint.globalCompositeOperation = 'source-atop';
        paint.globalAlpha = layer === 'mist' ? 0.29 : layer === 'peaks' ? 0.055 : 0.085;
        paint.fillStyle = night ? '#536682' : '#78badc';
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
      top,
      sourceLeft: coreOrigin - origin,
      coreWidth: coreEnd - coreOrigin,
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
    this.sky.canvas.width = 1;
    this.sky.canvas.height = Math.ceil(HEIGHT * this.scale);
    const paint = this.sky;
    const mix = (day: number[], evening: number[], night: number[]) =>
      'rgb(' +
      day
        .map((v, i) =>
          Math.round((v + (evening[i] - v) * a.golden) * (1 - a.night) + night[i] * a.night),
        )
        .join(',') +
      ')';
    const grade = paint.createLinearGradient(0, 0, 0, this.sky.canvas.height);
    grade.addColorStop(0, mix([29, 122, 209], [60, 98, 165], [5, 12, 37]));
    grade.addColorStop(0.24, mix([73, 174, 237], [223, 143, 125], [17, 37, 77]));
    grade.addColorStop(0.46, mix([188, 232, 250], [255, 215, 141], [67, 97, 146]));
    paint.fillStyle = grade;
    paint.fillRect(0, 0, 1, paint.canvas.height);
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
    if (this.seed !== seed || this.scale !== scale) {
      this.clear();
      this.seed = seed;
      this.scale = scale;

      this.lastSky = '';
    }
    // The lowest sill is at row 450. Keep overscan for sway and for the
    // 190 rows of reflection samples below the row-300 water pass origin.
    const pw = ctx.canvas.width,
      ph = Math.min(ctx.canvas.height, Math.ceil(490 * scale));
    if (this.source.canvas.width !== pw || this.source.canvas.height !== ph) {
      this.source.canvas.width = pw;
      this.source.canvas.height = ph;
      this.source.imageSmoothingEnabled = false;
      this.lastSky = '';
    }
    this.skyPaint(pw, a);
    const paint = this.source;
    paint.setTransform(1, 0, 0, 1, 0, 0);
    paint.drawImage(this.sky.canvas, 0, 0, pw, this.sky.canvas.height);
    paint.setTransform(scale, 0, 0, scale, 0, 0);
    const clock = motion ? t : 0;
    this.used.clear();

    const left = cameraOffset(pos, depthRates.sky, width, scale);
    const cover = smooth(0.12, 1, a.cloud);
    const golden = a.golden * (1 - cover);
    const shade = a.night + (1 - a.night) * (0.34 * cover + 0.08 * golden);
    const pixel = (v: number) => Math.round(v * scale) / scale;
    if (a.night > 0.002 && cover < 0.99) {
      paint.fillStyle = '#d4e9ff';
      for (let i = Math.floor(left / 9); i <= Math.ceil((left + width) / 9); i++) {
        const x = i * 9 + Math.floor(hash(i, 62, seed) * 9) - left;
        const y = 9 + Math.round(hash(i, 63, seed) * 189);
        const light = hash(i, 64, seed);
        paint.globalAlpha = a.night * (1 - cover) * light * 0.87;
        paint.fillRect(pixel(x), y, 1, 1);
        if (light > 0.96) {
          paint.globalAlpha *= 0.28;
          paint.fillRect(pixel(x - 1), y, 3, 1);
          paint.fillRect(pixel(x), y - 1, 1, 3);
        }
      }
      // A pixel crescent stays high over the pass, behind drifting vapour.
      paint.globalAlpha = a.night * (1 - cover);
      paint.fillStyle = '#fff6d6';
      const moon = Math.round(width * 0.61);
      for (let y = -12; y <= 12; y++) {
        const half = Math.round(Math.sqrt(156 - y * y));
        const cut = Math.max(
          -half,
          Math.min(half, Math.round(Math.sqrt(Math.max(0, 156 - (y + 4) ** 2))) - 6),
        );
        paint.fillRect(moon + cut, 103 + y, half - cut + 1, 1);
      }
      paint.globalAlpha = 1;
    }
    // Scattered high towers backed by smaller softer banks near the horizon.
    if (cover < 0.999)
      for (let deck = 0; deck <= 1; deck++) {
        const step = deck ? 436 : 239;
        for (let i = Math.floor(left / step) - 1; i <= Math.ceil((left + width) / step) + 1; i++) {
          const r = hash(i, 720 + deck, seed);
          const id = deck ? ((i % 4) + 4) % 4 : 4 + Math.floor(2 * r);
          const name = clouds[id];
          const x =
            i * step -
            (deck ? 157 : 48) +
            (r - 0.5) * 142 -
            left +
            Math.sin(clock * (0.008 + r * 0.006) + i) * (deck ? 24 : 11);
          const w = deck ? 330 + hash(i, 720, seed) * 81 : 184 + 142 * r;
          if (x + w / 2 < 0 || x - w / 2 > width) continue;
          const h = deck ? (id < 2 ? 164 + hash(i, 720, seed) * 23 : 115 + r * 41) : 47 + r * 29;
          const y = deck ? 231 + r * 53 : 191 + r * 62;
          const opacity = (deck ? 1 : 0.67) * (1 - cover) * (1 - 0.39 * a.night);
          // Convert the three colour weights to source-over alpha. The sky
          // contribution remains 1-opacity even when both sun and moon are up.
          const moon = opacity * a.night;
          const sun = opacity * Math.min(golden, 1 - a.night);
          const day = opacity - moon - sun;
          if (day > 0.001) {
            paint.globalAlpha = day / (1 - moon - sun);
            this.sprite(paint, name, pixel(x), y, w, h, false);
          }
          if (sun > 0.001) {
            paint.globalAlpha = sun / (1 - moon);
            this.sprite(paint, name, pixel(x), y, w, h, 'sunset');
          }
          if (moon > 0.001) {
            paint.globalAlpha = moon;
            this.sprite(paint, name, pixel(x), y, w, h, true);
          }
        }
      }
    if (cover > 0.001) {
      const start = left + clock * 1.6;
      for (let i = Math.floor(start / 1224); i <= Math.floor((start + width) / 1224); i++) {
        const x = pixel(i * 1224 - start);
        paint.save();
        paint.translate(x + (i % 2 ? 1224 : 0), 0);
        if (i % 2) paint.scale(-1, 1);
        if (a.night < 0.999) {
          paint.globalAlpha = (cover * (1 - a.night)) / (1 - cover * a.night);
          paint.drawImage(this.art.get('overcast'), 0, 0);
        }
        if (a.night > 0.002) {
          paint.globalAlpha = a.night * cover;
          paint.drawImage(this.art.painted('overcast', true), 0, 0);
        }
        paint.restore();
      }
    }
    paint.globalAlpha = 1;
    const air = (amount: number) => {
      const haze = (a.fogAmount + 0.25 * cover) * amount;
      if (haze > 0.002) {
        paint.globalAlpha = haze;
        paint.fillStyle =
          'rgb(' +
          [182, 204, 215].map((v, i) => Math.round(v - a.night * [154, 162, 151][i])).join(',') +
          ')';
        paint.fillRect(0, 0, width, HEIGHT);
      }
      if (golden > 0.002) {
        paint.globalAlpha = golden * amount * 0.54;
        paint.fillStyle = '#ffc077';
        paint.fillRect(0, 0, width, HEIGHT);
      }
      paint.globalAlpha = 1;
    };
    this.layer(paint, 'mist', pos, width, shade);
    air(0.58);
    this.layer(paint, 'peaks', pos, width, shade);
    this.birdCount = motion
      ? drawBirds(paint, this.art, width, clock, seed, a.night, a.rain, false)
      : 0;
    air(0.43);
    this.layer(paint, 'hills', pos, width, shade);
    air(0.25);
    const far = this.layer(paint, 'shore', pos, width, shade);
    air(0.105);

    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(paint.canvas, 0, 0);
    ctx.restore();
    this.lake.draw(
      ctx,
      paint.canvas,
      scale,
      far,
      clock,
      seed,
      a.night,
      a.rain,
      cover,
      golden,
      a.fogAmount,
    );
    if (motion)
      this.birdCount += drawBirds(ctx, this.art, width, clock, seed, a.night, a.rain, true);
    for (const [key, tile] of this.cache)
      if (!this.used.has(key)) {
        tile.day.width = 1;
        if (tile.night) tile.night.width = 1;
        this.cache.delete(key);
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
