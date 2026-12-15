export function surface(width: number, height: number, software = false) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: software })!;
  ctx.imageSmoothingEnabled = false;
  return ctx;
}

// One fixed, fine-grained exposure for both fabric and landscape. No temporal noise.
export function filmGrain(ctx: CanvasRenderingContext2D) {
  const tile = surface(192, 192);
  const pixels = tile.createImageData(192, 192);
  let seed = 15877;
  for (let i = 0; i < pixels.data.length; i += 4) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const value = seed >>> 31 ? 255 : 0;
    pixels.data.fill(value, i, i + 3);
    pixels.data[i + 3] = (seed >>> 24) & 3;
  }
  tile.putImageData(pixels, 0, 0);
  return ctx.createPattern(tile.canvas, 'repeat')!;
}
