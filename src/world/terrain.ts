import metadata from './asset-metadata.json';
import { firs, rocks, type SpriteName } from './catalog';
import { field, hash, smooth } from './generation';
const flowers = ['daisies', 'buttercups', 'alpine-red', 'wildflowers'] as const;
export const SECTION = 384;
export function composition(x: number, seed: number) {
  const forest = field(x, 1500, 310, seed);
  const cliff = field(x, 900, 311, seed);
  const open = field(x, 1800, 312, seed);
  return { forest, cliff, open };
}
export function shoreline(x: number, near: boolean, seed: number) {
  const c = composition(x, seed);
  if (near)
    return 595 - 146 * smooth(0.24, 0.81, c.forest) - 38 * field(x, 410, 321, seed) + 24 * c.open;
  return (
    338 + 47 * field(x, 930, 322, seed) + 13 * field(x, 255, 323, seed) - 17 * c.cliff + 14 * c.open
  );
}
export function rasterShoreline(x: number, near: boolean, seed: number) {
  return Math.ceil(shoreline(Math.floor(x), near, seed));
}
export function soilHeight(x: number, near: boolean, seed: number) {
  const edge = shoreline(x, near, seed);
  return near ? edge + 18 : edge - 24 - 50 * field(x, 420, 324, seed);
}
export interface Plant {
  id: number;
  x: number;
  y: number;
  height: number;
  kind: 'pine' | 'fir' | 'shrub' | 'flower' | 'rock' | 'terrain' | 'reed' | 'fern' | 'branch';
  variant: number;
  phase: number;
}
export function bankPlants(index: number, near: boolean, seed: number): Plant[] {
  const spacing = near ? 46 : 22;
  const first = Math.floor((index * SECTION) / spacing) - 9,
    last = Math.ceil(((index + 1) * SECTION) / spacing) + 9;
  const plants: Plant[] = [];
  for (let i = first; i <= last; i++) {
    const r = (salt: number) => hash(i, salt + (near ? 400 : 500), seed);
    const x = (i + 0.2 + r(1) * 0.6) * spacing;
    const region = composition(x, seed),
      edge = shoreline(x, near, seed);
    const upper = soilHeight(x, false, seed);
    const y = near ? edge + 18 + r(3) * 55 : upper + (edge - upper) * (0.48 + r(3) * 0.42);
    const slope = Math.abs(shoreline(x + 12, near, seed) - shoreline(x - 12, near, seed)) / 24;
    if (
      r(2) <
        (near
          ? smooth(0.35, 0.85, region.forest) * 0.33
          : (0.1 + smooth(0.25, 0.79, region.forest) * 0.77) *
            (0.37 + field(x, 207, 332, seed) * 0.84)) &&
      slope < 0.7
    ) {
      plants.push({
        id: i * 10,
        x,
        y,
        height: (near ? 130 : 23) + r(4) * (near ? 190 : 40),
        kind: r(5) > 0.55 ? 'fir' : 'pine',
        variant: Math.floor(r(6) * 6),
        phase: r(7) * 6.28,
      });
    }
    if (i % 3 === 0 && region.cliff > (near ? 0.36 : 0.54))
      plants.push({
        id: i * 10 + 1,
        x: x + 14,
        y: near ? edge + 48 : edge + 3,
        height: near ? 30 + r(8) * 37 : 8 + r(8) * 17,
        kind: 'rock',
        variant: Math.floor(r(9) * 4),
        phase: 0,
      });
    if (
      near &&
      r(10) < 0.12 + 0.82 * smooth(0.14, 0.57, field(x, 160, 330, seed) * field(x, 420, 331, seed))
    )
      plants.push({
        id: i * 10 + 2,
        x: x + 7,
        y: edge + 11 + r(11) * 32,
        height: 9 + r(12) * 11,
        kind: 'flower',
        variant: r(13) < 0.4 ? 0 : r(13) < 0.8 ? 1 : r(13) < 0.94 ? 3 : 2,
        phase: r(14) * 6.28,
      });
    if (near && i % 4 === 0)
      plants.push({
        id: i * 10 + 3,
        x: x + 22,
        y: edge + 13,
        height: 12 + r(15) * 12,
        kind: region.cliff > 0.5 ? 'fern' : 'reed',
        variant: 0,
        phase: r(16) * 6.28,
      });
    if (near && i % 9 === 0)
      plants.push({
        id: i * 10 + 4,
        x,
        y: edge + 56,
        height: 38 + r(17) * 24,
        kind: 'terrain',
        variant: i % 2 === 0 ? 0 : 1,
        phase: 0,
      });
    if (near && i % 17 === 0)
      plants.push({
        id: i * 10 + 6,
        x: x - 9,
        y: edge + 39,
        height: 8 + r(22) * 6,
        kind: 'branch',
        variant: 0,
        phase: 0,
      });
    if (r(18) < 0.28)
      plants.push({
        id: i * 10 + 5,
        x: x - 12,
        y: near ? edge + 35 : edge - 2,
        height: near ? 19 + r(19) * 18 : 10 + r(19) * 12,
        kind: 'shrub',
        variant: r(20) > 0.5 ? 0 : 1,
        phase: r(21) * 6.28,
      });
  }
  for (const p of plants) {
    if (p.kind !== 'terrain') continue;
    const m = metadata[plantAsset(p)],
      height = Math.round(p.height),
      width = Math.round((height * m.width) / m.height);
    for (const [u, v] of m.contacts) {
      const worldX = p.x + (u - m.anchorX) * width;
      p.y = Math.max(p.y, rasterShoreline(worldX, true, seed) + 4 + height * (1 - v));
    }
    p.y = Math.ceil(p.y);
  }
  const rocks = plants.filter((p) => p.kind === 'rock' || p.kind === 'terrain');
  const accepted = plants.filter((p) => {
    if (p.kind === 'rock' || p.kind === 'terrain') return true;
    const box = footprint(p);
    return !rocks.some((rock) => {
      const occupied = footprint(rock);
      return (
        box.left < occupied.right &&
        box.right > occupied.left &&
        box.top < occupied.bottom &&
        box.bottom > occupied.top
      );
    });
  });
  return accepted.sort((a, b) => a.y - b.y || a.id - b.id);
}

export function plantAsset(p: Plant): SpriteName {
  let name: SpriteName;
  switch (p.kind) {
    case 'pine':
      name = (['spruce-1', 'spruce-2', 'spruce-3', 'spruce-4'] as const)[p.variant % 4];
      break;
    case 'fir':
      name = firs[p.variant % 4];
      break;
    case 'rock':
      name = rocks[p.variant];
      break;
    case 'terrain':
      name = p.variant ? 'terrain-2' : 'terrain-1';
      break;
    case 'flower':
      name = flowers[p.variant];
      break;
    case 'shrub':
      name = p.variant ? 'willow' : 'rowan';
      break;
    case 'fern':
      name = 'fern';
      break;
    case 'branch':
      name = 'branch';
      break;
    default:
      name = 'reeds';
  }

  return name;
}
export function footprint(p: Plant) {
  const meta = metadata[plantAsset(p)];
  const width = (p.height * meta.width) / meta.height;
  return {
    left: p.x - width * meta.footWidth * 0.5,
    right: p.x + width * meta.footWidth * 0.5,
    top: p.y - p.height * (p.kind === 'terrain' || p.kind === 'rock' ? 0.28 : 0.08),
    bottom: p.y,
  };
}
