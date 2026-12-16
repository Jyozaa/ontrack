export function surface(width: number, height: number, software = false) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: software })!;
  ctx.imageSmoothingEnabled = false;
  return ctx;
}
