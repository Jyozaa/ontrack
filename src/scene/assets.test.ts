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
    expect(library.get('pine-1')).toBe(library.get('pine-1'));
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
    vi.stubGlobal('fetch', async (url: string) => (url.endsWith('pine-1.png') ? gate : response()));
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
