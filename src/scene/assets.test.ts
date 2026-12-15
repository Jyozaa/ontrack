import { afterEach, describe, it, expect, vi } from 'vitest';
import { AssetLibrary } from './assets';
import { spriteNames } from '../world/catalog';
afterEach(() => vi.unstubAllGlobals());
const response = () => new Response(new Blob(['pixels']));
describe('decoded sprite ownership', () => {
  it('releases each shared bitmap exactly once across repeated disposal', async () => {
    vi.stubGlobal('fetch', async () => response());
    const images = spriteNames.map(() => ({ close: vi.fn() }));
    let i = 0;
    vi.stubGlobal('createImageBitmap', async () => images[i++]);
    const library = new AssetLibrary();
    await library.load(vi.fn());
    expect(library.size).toBe(images.length);
    expect(library.get('spruce-1')).toBe(library.get('spruce-1'));
    library.dispose();
    library.dispose();
    for (const image of images) expect(image.close).toHaveBeenCalledTimes(1);
    expect(library.size).toBe(0);
  });
  it('closes late completions without publishing progress after disposal', async () => {
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    vi.stubGlobal('fetch', async () => {
      await gate;
      return response();
    });
    const close = vi.fn();
    vi.stubGlobal('createImageBitmap', async () => ({ close }));
    const library = new AssetLibrary(),
      progress = vi.fn();
    const promise = library.load(progress);
    library.dispose();
    release();
    await promise;
    expect(close).toHaveBeenCalledTimes(spriteNames.length);
    expect(progress).not.toHaveBeenCalled();
    expect(library.size).toBe(0);
    await expect(library.load(progress)).rejects.toThrow('closed');
  });
  it('cleans up decoded sprites and in-flight siblings on a failed request', async () => {
    let reject!: () => void;
    const gate = new Promise<Response>((_, r) => {
      reject = () => r(Error('lost sprite'));
    });
    vi.stubGlobal('fetch', async (url: string) =>
      url.endsWith('spruce-1.png') ? gate : response(),
    );
    const close = vi.fn();
    vi.stubGlobal('createImageBitmap', async () => ({ close }));
    const library = new AssetLibrary();
    const loading = library.load(vi.fn());
    await vi.waitFor(() => expect(library.size).toBe(spriteNames.length - 1));
    reject();
    await expect(loading).rejects.toThrow('lost sprite');
    expect(close).toHaveBeenCalledTimes(spriteNames.length - 1);
    expect(library.size).toBe(0);
  });
});

describe('shared sprite pixel grid', () => {
  it('rasterises scenery and carriage sections onto the same integer grid with bounded residency', async () => {
    const canvases: {
      width: number;
      height: number;
      context: { imageSmoothingEnabled: boolean; drawImage: ReturnType<typeof vi.fn> };
    }[] = [];
    vi.stubGlobal('fetch', async () => response());
    vi.stubGlobal('createImageBitmap', async () => ({ width: 100, height: 200, close: vi.fn() }));
    vi.stubGlobal('document', {
      createElement: () => {
        const canvas = {
          width: 0,
          height: 0,
          context: { imageSmoothingEnabled: true, drawImage: vi.fn() },
          getContext() {
            return this.context;
          },
        };
        canvases.push(canvas);
        return canvas;
      },
    });
    const library = new AssetLibrary();
    await library.load(vi.fn());
    const first = library.raster('spruce-1', 83.4, 151.7);
    expect(first.width).toBe(83);
    expect(first.height).toBe(152);
    expect(library.raster('spruce-1', 83.4, 151.7)).toBe(first);
    expect(canvases[0].context.imageSmoothingEnabled).toBe(true);
    expect(canvases[0].context.drawImage).toHaveBeenCalledTimes(1);
    library.raster('seat-russet', 83.4, 151.7, false, { left: 0, top: 0, width: 40, height: 200 });
    expect(canvases[1].width).toBe(83);
    expect(canvases[1].height).toBe(152);
    expect(canvases[1].context.imageSmoothingEnabled).toBe(false);
    expect(canvases[1].context.drawImage).toHaveBeenCalledTimes(1);
    for (let i = 0; i < 30; i++) library.raster('green-1', 1000 + i, 500);
    expect(library.rasterMemory).toBeLessThanOrEqual(24 * 1024 * 1024);
    const native = library.projected('green-1', 300, 100, 2.25);
    expect(native.width).toBe(675);
    expect(native.height).toBe(225);
    for (let i = 0; i < 15; i++) library.projected('green-1', 1000 + i, 500, 3);
    expect(library.projectedMemory).toBeLessThanOrEqual(32 * 1024 * 1024);
    const transient = library.projected('green-1', 2500, 1000, 2);
    library.releaseProjection(transient);
    expect(transient.width).toBe(1);
    library.dispose();
    expect(library.projectedMemory).toBe(0);
    expect(library.rasterMemory).toBe(0);
    for (const c of canvases) expect(c.width).toBe(1);
  });
});
