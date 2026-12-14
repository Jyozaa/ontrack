import { spriteNames, type SpriteName } from '../world/catalog';

export class AssetLibrary {
  private images = new Map<SpriteName, ImageBitmap>();
  private abort = new AbortController();
  get size() {
    return this.images.size;
  }
  get(name: SpriteName) {
    return this.images.get(name)!;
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
  }
}
