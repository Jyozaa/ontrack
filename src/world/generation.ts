export const LANDSCAPE = 'Alpine lakeside';
export const CHUNK_SIZE = 320;
export const WATERLINE = 370;
export const HEIGHT = 600;
export const parallax = {
  mist: 0.42,
  peaks: 0.88,
  hills: 1.5,
  forest: 2.5,
  islands: 3.7,
  bank: 6.3,
} as const;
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
export type Forest = 'hills' | 'forest';
export function ground(x: number, layer: Forest, seed: number) {
  const far = layer === 'hills';
  return Math.round(
    (far ? 325 : 362) -
      (far ? 85 : 34) * field(x, 345, far ? 72 : 75, seed) -
      (far ? 21 : 8) * field(x, 88, far ? 39 : 37, seed),
  );
}
export function forestSection(index: number, layer: Forest, seed: number) {
  const far = layer === 'hills',
    span = far ? 545 : 197,
    rows = far ? 1 : 2;
  const start = index * CHUNK_SIZE;
  const spurs = [];
  for (let row = 0; row < rows; row++) {
    for (
      let j = Math.floor(start / span) - 3;
      j <= Math.ceil((start + CHUNK_SIZE) / span) + 2;
      j++
    ) {
      const r = hash(j, row + (far ? 150 : 220), seed);
      const x = j * span + (row % 2) * span * 0.5 + (r - 0.5) * span * 0.4;
      const width = span * (far ? 1.6 + r * 0.42 : 1.8 + r * 0.72);
      if (x + width / 2 < start || x - width / 2 >= start + CHUNK_SIZE) continue;
      const floor = ground(x, layer, seed);
      const y = WATERLINE + 2;
      spurs.push({
        id: row + '/' + j,
        x,
        y,
        width,
        height: far ? 70 + r * 65 : row === 0 ? WATERLINE - floor + 33 + r * 24 : 22 + r * 23,
        sprite: far
          ? r > 0.5
            ? ('slope-1' as const)
            : ('slope-2' as const)
          : r > 0.45
            ? ('grove-2' as const)
            : ('grove-1' as const),
      });
    }
  }
  return spurs;
}
// Each headland owns its water contact and its planting shelf. Jitter remains
// inside the cell even at the greatest width, so neighbours cannot collide.
export function headland(cell: number, near: boolean, seed: number) {
  const spacing = near ? 690 : 400;
  const random = (salt: number) => hash(cell, salt + (near ? 400 : 300), seed);
  const x = Math.round((cell + 0.42 + random(1) * 0.16) * spacing);
  const width = Math.round(spacing * (0.54 + random(2) * 0.28));
  const height = Math.round(width * (0.15 + random(3) * 0.1));
  const y = Math.round(near ? 481 + random(4) * 65 : WATERLINE + 2 + random(4) * 25);
  const pine = random(7) > 0.38;
  return {
    x,
    width,
    height,
    y,
    rock: Math.floor(random(5) * 4),
    pine,
    tree: Math.floor(random(8) * 6),
    treeHeight: Math.round(near ? 102 + random(9) * 126 : 36 + random(9) * 50),
    shrub: random(10),
    phase: random(11) * Math.PI * 2,
  };
}
export function trainSpeed(current: number, target: number, dt: number) {
  const delta = target - current;
  return current + Math.sign(delta) * Math.min(Math.abs(delta), dt * (delta < 0 ? 2.8 : 1.8));
}
