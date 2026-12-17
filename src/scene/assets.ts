import { spriteNames, type SpriteName } from '../world/catalog';
import { nightColour, sunsetColour } from './palette';

export class AssetLibrary {
  private projections = new Map<string, HTMLCanvasElement>();
  private projectionBytes = 0;
  private projectionLimit = 32 * 1024 * 1024;
  get projectedMemory() {
    return this.projectionBytes;
  }
  get projectedCount() {
    return this.projections.size;
  }
  projected(
    name: SpriteName,
    width: number,
    height: number,
    scale: number,
    night: boolean | 'sunset' = false,
  ) {
    const w = Math.max(1, Math.round(width)),
      h = Math.max(1, Math.round(height)),
      pw = Math.max(1, Math.round(w * scale)),
      ph = Math.max(1, Math.round(h * scale));
    const key = [name, w, h, pw, ph, night].join('/');
    const hit = this.projections.get(key);
    if (hit) {
      this.projections.delete(key);
      this.projections.set(key, hit);
      return hit;
    }
    const logical = this.raster(name, w, h, night),
      image = document.createElement('canvas');
    image.width = pw;
    image.height = ph;
    const ctx = image.getContext('2d', { willReadFrequently: true })!;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(logical, 0, 0, pw, ph);
    const bytes = pw * ph * 4;
    if (bytes > this.projectionLimit) return image;
    this.projections.set(key, image);
    this.projectionBytes += bytes;
    while (this.projectionBytes > this.projectionLimit) {
      const oldest = this.projections.entries().next().value!;
      this.projectionBytes -= oldest[1].width * oldest[1].height * 4;
      oldest[1].width = 1;
      this.projections.delete(oldest[0]);
    }
    return image;
  }
  releaseProjection(image: HTMLCanvasElement) {
    if (image.width * image.height * 4 > this.projectionLimit) image.width = 1;
  }

  private rasters = new Map<string, HTMLCanvasElement>();
  private rasterBytes = 0;
  raster(
    name: SpriteName,
    width: number,
    height: number,
    night: boolean | 'sunset' = false,
    source?: { left: number; top: number; width: number; height: number },
  ) {
    const w = Math.max(1, Math.round(width)),
      h = Math.max(1, Math.round(height));
    const key = [name, w, h, night, source?.left, source?.top, source?.width, source?.height].join(
      '/',
    );
    const hit = this.rasters.get(key);
    if (hit) {
      this.rasters.delete(key);
      this.rasters.set(key, hit);
      return hit;
    }
    const image = this.painted(name, night);
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
    ctx.imageSmoothingEnabled = false;
    if (source)
      ctx.drawImage(image, source.left, source.top, source.width, source.height, 0, 0, w, h);
    else {
      // Average fine detail when shrinking a source. Keep the same logical grid at every DPR.
      ctx.imageSmoothingEnabled = w < image.width || h < image.height;
      if (w * 2 < image.width || h * 2 < image.height) ctx.imageSmoothingQuality = 'medium';
      ctx.drawImage(image, 0, 0, w, h);
    }
    this.rasters.set(key, canvas);
    this.rasterBytes += w * h * 4;
    while (this.rasterBytes > 24 * 1024 * 1024 && this.rasters.size > 1) {
      const oldest = this.rasters.entries().next().value!;
      this.rasterBytes -= oldest[1].width * oldest[1].height * 4;
      oldest[1].width = 1;
      this.rasters.delete(oldest[0]);
    }
    return canvas;
  }
  get rasterMemory() {
    return this.rasterBytes;
  }
  get rasterCount() {
    return this.rasters.size;
  }
  private palettes = new Map<string, HTMLCanvasElement>();
  private images = new Map<SpriteName, ImageBitmap>();
  private abort = new AbortController();
  get paletteCount() {
    return this.palettes.size;
  }
  get paletteBytes() {
    let bytes = 0;
    for (const c of this.palettes.values()) bytes += c.width * c.height * 4;
    return bytes;
  }
  get size() {
    return this.images.size;
  }
  get(name: SpriteName) {
    return this.images.get(name)!;
  }
  painted(name: SpriteName, night: boolean | 'sunset' = false): ImageBitmap | HTMLCanvasElement {
    const original = this.get(name);
    if (!night) return original;
    const key = name + '/' + night;
    let canvas = this.palettes.get(key);
    if (!canvas) {
      canvas = document.createElement('canvas');
      canvas.width = original.width;
      canvas.height = original.height;
      const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
      ctx.drawImage(original, 0, 0);
      const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
      for (let i = 0; i < image.data.length; i += 4) {
        const c =
          night === 'sunset'
            ? sunsetColour(image.data[i], image.data[i + 1], image.data[i + 2])
            : nightColour(
                image.data[i],
                image.data[i + 1],
                image.data[i + 2],
                name.startsWith('wood-') ||
                  ['cup', 'table', 'journal', 'print', 'scarf', 'pillow'].includes(name)
                  ? 'wood'
                  : name.startsWith('seat-')
                    ? 'fabric'
                    : name === 'brass-latch'
                      ? 'brass'
                      : name.startsWith('cloud-') || name === 'overcast'
                        ? 'cloud'
                        : 'landscape',
              );
        image.data[i] = c[0];
        image.data[i + 1] = c[1];
        image.data[i + 2] = c[2];
      }
      ctx.putImageData(image, 0, 0);
      this.palettes.set(key, canvas);
    }
    return canvas;
  }
  async load(progress: (fraction: number) => void) {
    if (this.abort.signal.aborted) throw new Error('The sprite library is closed.');
    try {
      await Promise.all(
        spriteNames.map(async (name) => {
          const response = await fetch(import.meta.env.BASE_URL + 'alpine/' + name + '.png', {
            signal: this.abort.signal,
          });
          if (!response.ok) throw new Error('Could not load ' + name + '.');
          const image = await createImageBitmap(await response.blob());
          if (this.abort.signal.aborted) {
            image.close();
            return;
          }
          this.images.set(name, image);
          progress(this.size / spriteNames.length);
        }),
      );
    } catch (error) {
      this.dispose();
      throw error;
    }
  }
  dispose() {
    this.abort.abort();
    for (const image of this.images.values()) image.close();
    this.images.clear();
    for (const canvas of this.palettes.values()) canvas.width = 1;
    this.palettes.clear();
    for (const c of this.rasters.values()) c.width = 1;
    this.rasters.clear();
    this.rasterBytes = 0;
    for (const image of this.projections.values()) image.width = 1;
    this.projections.clear();
    this.projectionBytes = 0;
  }
}
