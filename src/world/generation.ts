export const LANDSCAPE = 'Alpine lakeside';
export const HEIGHT = 600;
export function hash(x: number, z: number, seed: number) {
  let h = Math.imul(x ^ Math.imul(seed, 0x9e3779b1), 0x85ebca6b) ^ Math.imul(z, 0xc2b2ae35);
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
  h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
export function smooth(a: number, b: number, n: number) {
  const t = Math.max(0, Math.min(1, (n - a) / (b - a)));
  return t * t * (3 - 2 * t);
}
export function field(x: number, wavelength: number, salt: number, seed: number) {
  const i = Math.floor(x / wavelength);
  const t = smooth(0, 1, x / wavelength - i);
  return hash(i, salt, seed) * (1 - t) + hash(i + 1, salt, seed) * t;
}
export function trainSpeed(current: number, target: number, dt: number) {
  const delta = target - current;
  return current + Math.sign(delta) * Math.min(Math.abs(delta), dt * (delta < 0 ? 2.8 : 1.8));
}
