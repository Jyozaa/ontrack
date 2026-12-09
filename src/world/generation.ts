import { ASSETS } from './catalog';
export const CHUNK_SIZE = 160;
export const WATER_LEVEL = -0.45;
export const TERRAIN_DEPTH = 460,
  TERRAIN_X_SEGMENTS = 40,
  TERRAIN_Z_SEGMENTS = 96;
export const BIOMES = [
  'meadow',
  'farmland',
  'village',
  'woodland',
  'lakeside',
  'mountains',
] as const;
export type Biome = (typeof BIOMES)[number];
export const BIOME_NAMES: Record<Biome, string> = {
  meadow: 'Open countryside',
  farmland: 'The farmlands',
  village: 'A rural village',
  woodland: 'Through the woods',
  lakeside: 'Along the lake',
  mountains: 'Mountain valley',
};
export const REGION_LENGTH = 1250;
export function hash(x: number, z: number, seed: number): number {
  let h = Math.imul(x ^ Math.imul(seed, 0x9e3779b1), 0x85ebca6b) ^ Math.imul(z, 0xc2b2ae35);
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
  h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
export function smooth(a: number, b: number, n: number) {
  const t = Math.max(0, Math.min(1, (n - a) / (b - a)));
  return t * t * (3 - 2 * t);
}
export function regionAt(x: number): Biome {
  return BIOMES[((Math.floor((x + 350) / REGION_LENGTH) % 6) + 6) % 6];
}
export function biomeWeight(x: number, biome: Biome) {
  const p = (x + 350) / REGION_LENGTH;
  const i = Math.floor(p);
  const t = smooth(0.68, 1, p - i);
  const a = BIOMES[((i % 6) + 6) % 6];
  const b = BIOMES[(((i + 1) % 6) + 6) % 6];
  return (a === biome ? 1 - t : 0) + (b === biome ? t : 0);
}
export function shore(x: number) {
  return 57 + Math.sin(x * 0.013) * 8 + Math.sin(x * 0.032) * 3;
}
export function riverCenter(z: number, cycle: number) {
  return cycle * 7500 + 6330 + Math.sin(z * 0.02) * 7;
}
export function tunnelAmount(x: number) {
  const cycle = Math.floor((x + 350) / 7500);
  return 1 - smooth(77, 94, Math.abs(x - (cycle * 7500 + 6900)));
}
export function riverCycle(x: number) {
  return Math.floor((x + 350) / 7500);
}
export function isRiver(x: number, z: number) {
  return z < -24 && z > -345 && Math.abs(x - riverCenter(z, riverCycle(x))) < 14;
}
export function isWater(x: number, z: number, seed = 42) {
  return (
    ((biomeWeight(x, 'lakeside') > 0.04 && -z >= 52.5 && -z <= 207.5) || isRiver(x, z)) &&
    groundHeight(x, z, seed) < WATER_LEVEL + 0.08
  );
}

export function terrainHeight(x: number, z: number, seed = 42): number {
  const depth = -z;
  const k = seed * 0.013;
  const undulation =
    Math.sin(x * 0.008 + k + depth * 0.008) * 4 +
    Math.sin(x * 0.017 - depth * 0.011 + k) * 2.4 +
    Math.cos(x * 0.003 + depth * 0.028) * 1.5;
  const hill =
    smooth(15, 100, depth) * (2 + undulation) +
    smooth(90, 380, depth) * (14 + Math.sin(x * 0.006 + depth * 0.011) * 10);
  const mountain =
    biomeWeight(x, 'mountains') *
    smooth(120, 500, depth) *
    (Math.sin(x * 0.01 + depth * 0.016) * 14 + 15);
  const lake =
    biomeWeight(x, 'lakeside') *
    smooth(shore(x) - 15, shore(x) + 10, depth) *
    (1 - smooth(194, 238, depth));
  const base = (hill + mountain) * (1 - lake) - lake * 1.8;
  const river =
    (1 - smooth(5, 13, Math.abs(x - riverCenter(z, riverCycle(x))))) *
    smooth(24, 36, depth) *
    (1 - smooth(320, 345, depth));
  return base * (1 - river) - river * 1.4;
}
export function isOrchard(x: number, z: number) {
  const local = ((x % 320) + 320) % 320;
  return biomeWeight(x, 'farmland') > 0.6 && local > 172 && local < 308 && z < -140 && z > -224;
}
export function isCropField(x: number, z: number) {
  const local = ((x % 320) + 320) % 320;
  return biomeWeight(x, 'farmland') > 0.55 && local > 8 && local < 150 && z < -42 && z > -104;
}
// Match the exact triangles used by the terrain mesh, so roots and stones cannot
// float where a narrow riverbank differs from the analytic height function.
export function groundHeight(x: number, z: number, seed = 42): number {
  if (z > -4 || z < -4 - TERRAIN_DEPTH) return terrainHeight(x, z, seed);
  const start = Math.floor(x / CHUNK_SIZE) * CHUNK_SIZE,
    dx = CHUNK_SIZE / TERRAIN_X_SEGMENTS,
    dz = TERRAIN_DEPTH / TERRAIN_Z_SEGMENTS;
  const gx = (x - start) / dx,
    gz = (-z - 4) / dz,
    ix = Math.min(TERRAIN_X_SEGMENTS - 1, Math.floor(gx)),
    iz = Math.min(TERRAIN_Z_SEGMENTS - 1, Math.floor(gz));
  const u = gx - ix,
    v = gz - iz,
    x0 = start + ix * dx,
    z0 = -4 - iz * dz;
  const a = terrainHeight(x0, z0, seed),
    b = terrainHeight(x0, z0 - dz, seed),
    c = terrainHeight(x0 + dx, z0 - dz, seed),
    d = terrainHeight(x0 + dx, z0, seed);
  return u <= v ? a + (b - a) * v + (c - b) * u : a + (d - a) * u + (c - d) * v;
}
export function terrainSlope(x: number, z: number, seed: number, r = 3) {
  const heights = [
    groundHeight(x - r, z - r, seed),
    groundHeight(x + r, z - r, seed),
    groundHeight(x - r, z + r, seed),
    groundHeight(x + r, z + r, seed),
  ];
  return Math.max(...heights) - Math.min(...heights);
}
export type Kind =
  | 'tree-1'
  | 'tree-2'
  | 'tree-3'
  | 'tree-5'
  | 'pine-1'
  | 'pine-2'
  | 'bush'
  | 'grass'
  | 'flowers'
  | 'fern'
  | 'rock'
  | 'house'
  | 'barn'
  | 'windmill'
  | 'station'
  | 'bridge'
  | 'pole'
  | 'tunnel'
  | 'cow'
  | 'deer';
export interface Bounds {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}
export interface Placement {
  id: string;
  kind: Kind;
  x: number;
  y: number;
  z: number;
  scale: number;
  rotation: number;
  bounds: Bounds;
  movement: number;
}
export class SpatialHash {
  private cells = new Map<string, Placement[]>();
  constructor(private cellSize = 16) {}
  private keys(b: Bounds) {
    const result: string[] = [];
    for (let x = Math.floor(b.minX / this.cellSize); x <= Math.floor(b.maxX / this.cellSize); x++)
      for (let z = Math.floor(b.minZ / this.cellSize); z <= Math.floor(b.maxZ / this.cellSize); z++)
        result.push(`${x}:${z}`);
    return result;
  }
  conflicts(bounds: Bounds) {
    const found = new Set<Placement>();
    for (const key of this.keys(bounds))
      for (const p of this.cells.get(key) ?? []) if (overlap(bounds, p.bounds)) found.add(p);
    return [...found];
  }
  add(p: Placement) {
    for (const key of this.keys(p.bounds)) {
      const cell = this.cells.get(key) ?? [];
      cell.push(p);
      this.cells.set(key, cell);
    }
  }
}
export function overlap(a: Bounds, b: Bounds) {
  return a.minX < b.maxX && a.maxX > b.minX && a.minZ < b.maxZ && a.maxZ > b.minZ;
}
// Sizes come from prepared model bounds, normalised to the displayed height.
function modelFootprint(key: keyof typeof ASSETS, height: number): [number, number, number] {
  const entry = ASSETS[key],
    scale = height / entry.size[1];
  if ('animationBounds' in entry) {
    const centerX = (entry.bounds.min[0] + entry.bounds.max[0]) / 2,
      centerZ = (entry.bounds.min[2] + entry.bounds.max[2]) / 2;
    const boxes = Object.values(entry.animationBounds);
    const width =
      Math.max(
        ...boxes.flatMap((b) => [Math.abs(b.min[0] - centerX), Math.abs(b.max[0] - centerX)]),
      ) * 2;
    const depth =
      Math.max(
        ...boxes.flatMap((b) => [Math.abs(b.min[2] - centerZ), Math.abs(b.max[2] - centerZ)]),
      ) * 2;
    return [width * scale, depth * scale, height];
  }
  return [entry.size[0] * scale, entry.size[2] * scale, height];
}
export const FOOTPRINTS: Record<Kind, [number, number, number]> = {
  'tree-1': modelFootprint('tree-1', 10),
  'tree-2': modelFootprint('tree-2', 10),
  'tree-3': modelFootprint('tree-3', 12),
  'tree-5': modelFootprint('tree-5', 9),
  'pine-1': modelFootprint('pine-1', 13),
  'pine-2': modelFootprint('pine-2', 13),
  bush: modelFootprint('bush', 1.6),
  grass: modelFootprint('grass', 0.45),
  flowers: modelFootprint('flowers', 0.9),
  fern: modelFootprint('fern', 0.55),
  rock: modelFootprint('rock', 2),
  house: [14, 18, 8],
  barn: [14, 18, 8],
  windmill: [13, 13, 16],
  station: [32, 12, 8],
  tunnel: [190, 28, 16],
  bridge: [58, 15, 12],
  pole: [1.8, 1.8, 7.5],
  cow: modelFootprint('cow', 2),
  deer: modelFootprint('deer', 1.8),
};
export function transformedBounds(
  kind: Kind,
  x: number,
  z: number,
  scale: number,
  rotation: number,
  movement = 0,
): Bounds {
  const [w, d] = FOOTPRINTS[kind];
  const c = Math.abs(Math.cos(rotation)),
    s = Math.abs(Math.sin(rotation));
  const rx = (w * c + d * s) * scale * 0.5 + movement + 0.25,
    rz = (w * s + d * c) * scale * 0.5 + movement + 0.25;
  return { minX: x - rx, maxX: x + rx, minZ: z - rz, maxZ: z + rz };
}
function candidate(
  kind: Kind,
  x: number,
  z: number,
  seed: number,
  tag: string,
  scale = 1,
  movement = 0,
): Placement {
  const rotation = hash(Math.floor(x * 13), Math.floor(z * 17), seed) * Math.PI * 2;
  return {
    id: tag,
    kind,
    x,
    z,
    y: groundHeight(x, z, seed),
    scale,
    rotation,
    movement,
    bounds: transformedBounds(kind, x, z, scale, rotation, movement),
  };
}
function valid(p: Placement, seed: number) {
  if ((p.kind !== 'tunnel' && p.bounds.maxZ > -18) || p.bounds.minZ < -330) return false;
  for (const x of [p.bounds.minX, p.x, p.bounds.maxX])
    for (const z of [p.bounds.minZ, p.z, p.bounds.maxZ])
      if (p.kind !== 'bridge' && isWater(x, z, seed)) return false;
  if (
    ['house', 'barn', 'windmill'].includes(p.kind) &&
    terrainSlope(p.x, p.z, seed, Math.max(p.bounds.maxX - p.x, p.bounds.maxZ - p.z)) > 2.1
  )
    return false;
  return true;
}
// Every chunk examines the same global neighbourhood. Priority sorting makes the result
// independent of streaming order, including footprints crossing a chunk boundary.
export function generateChunk(index: number, seed = 42): Placement[] {
  const start = index * CHUNK_SIZE,
    end = start + CHUNK_SIZE;
  const candidates: Placement[] = [];
  for (let cell = Math.floor((start - 100) / 100); cell <= Math.floor((end + 100) / 100); cell++) {
    const x = cell * 100 + 25 + hash(cell, 3, seed) * 30;
    const b = regionAt(x);
    const r = hash(cell, 7, seed);
    if (
      (b === 'village' && r < 0.86) ||
      (b === 'farmland' && r < 0.46) ||
      (b === 'meadow' && r < 0.09)
    ) {
      const kind: Kind = b === 'farmland' ? (r < 0.13 ? 'windmill' : 'barn') : 'house';
      candidates.push(
        candidate(kind, x, -58 - hash(cell, 9, seed) * 72, seed, `building:${cell}`, 1),
      );
    }
  }
  candidates.push(candidate('windmill', -30, -108, seed, 'intro:windmill', 1));
  for (let pole = Math.floor((start - 100) / 90); pole <= Math.floor((end + 100) / 90); pole++)
    candidates.push(candidate('pole', pole * 90 + 45, -24, seed, `pole:${pole}`));
  for (
    let cycle = Math.floor((start - 100) / 7500);
    cycle <= Math.floor((end + 100) / 7500);
    cycle++
  ) {
    const stationX = cycle * 7500 + 2650 + hash(cycle, 70, seed) * 180;
    candidates.push({
      ...candidate('station', stationX, -32, seed, `station:${cycle}`),
      rotation: 0,
      bounds: transformedBounds('station', stationX, -32, 1, 0),
    });
    const bridgeX = riverCenter(-95, cycle);
    candidates.push({
      ...candidate('bridge', bridgeX, -95, seed, `bridge:${cycle}`),
      rotation: 0,
      bounds: transformedBounds('bridge', bridgeX, -95, 1, 0),
    });
    const tunnelX = cycle * 7500 + 6900;
    candidates.push({
      ...candidate('tunnel', tunnelX, 0, seed, `tunnel:${cycle}`),
      rotation: 0,
      bounds: transformedBounds('tunnel', tunnelX, 0, 1, 0),
    });
  }

  const structures = candidates
    .filter((p) => valid(p, seed))
    .sort((a, b) => a.id.localeCompare(b.id));
  const spatial = new SpatialHash();
  const accepted: Placement[] = [];
  for (const p of structures)
    if (!spatial.conflicts(p.bounds).length) {
      spatial.add(p);
      accepted.push(p);
    }
  const nearby: Placement[] = [];
  for (let gx = Math.floor((start - 32) / 20); gx <= Math.floor((end + 32) / 20); gx++)
    for (let gz = 1; gz < 15; gz++) {
      const x = gx * 20 + hash(gx, gz, seed) * 19;
      const z = -20 - gz * 20 - hash(gx, gz, seed + 11) * 14;
      const b = regionAt(x);
      if (isCropField(x, z) || isOrchard(x, z)) continue;
      const r = hash(gx, gz, seed + 7);
      const density =
        b === 'woodland' ? 0.88 : b === 'village' ? 0.35 : b === 'farmland' ? 0.22 : 0.49;
      let kind: Kind;
      if (r < density)
        kind =
          b === 'mountains' || b === 'woodland'
            ? r < density * 0.5
              ? 'pine-1'
              : 'pine-2'
            : (['tree-1', 'tree-2', 'tree-3', 'tree-5'][
                Math.floor(hash(gx, gz, seed + 23) * 4)
              ] as Kind);
      else if (r < density + 0.08) kind = 'bush';
      else if (r > 0.965) kind = 'rock';
      else if (r > 0.944 && b === 'farmland') kind = 'cow';
      else if (r > 0.95 && b === 'woodland') kind = 'deer';
      else continue;
      const scale = 0.72 + hash(gx, gz, seed + 13) * 0.5;
      const movement = kind === 'cow' || kind === 'deer' ? 1.3 : 0;
      nearby.push(candidate(kind, x, z, seed, `plant:${gx}:${gz}`, scale, movement));
    }
  for (let gx = Math.floor((start - 32) / 10); gx <= Math.floor((end + 32) / 10); gx++)
    for (let gz = 14; gz < 23; gz++) {
      const x = gx * 10 + 5,
        z = -gz * 10 - 5;
      if (isOrchard(x, z))
        nearby.push(candidate('tree-5', x, z, seed, `orchard:${gx}:${gz}`, 0.66));
    }
  nearby.sort((a, b) => a.id.localeCompare(b.id));
  // Independent global-priority conflict rule, rather than order-dependent rejection.
  const all = [...structures, ...nearby];
  for (const p of nearby)
    if (
      valid(p, seed) &&
      !structures.some((q) => valid(q, seed) && overlap(p.bounds, q.bounds)) &&
      !nearby.some((q) => q.id < p.id && valid(q, seed) && overlap(p.bounds, q.bounds))
    ) {
      accepted.push(p);
      spatial.add(p);
    }
  for (let gx = Math.floor(start / 4); gx < Math.ceil(end / 4); gx++)
    for (let gz = 0; gz < 6; gz++) {
      const x = gx * 4 + hash(gx, gz, seed) * 3,
        z = -21 - gz * 6 - hash(gx, gz, seed + 6) * 4;
      const b = regionAt(x),
        patch = Math.sin(x * 0.07) + Math.cos(z * 0.1);
      const kind: Kind =
        b === 'woodland' && hash(gx, gz, seed + 8) > 0.5
          ? 'fern'
          : gz < 4 && patch > 0.1 && hash(gx, gz, seed + 8) > 0.64
            ? 'flowers'
            : 'grass';
      if (isCropField(x, z)) continue;
      const p = candidate(
        kind,
        x,
        z,
        seed,
        `ground:${gx}:${gz}`,
        0.7 + hash(gx, gz, seed + 9) * 0.6,
      );
      if (
        valid(p, seed) &&
        !all.some(
          (q) =>
            [
              'house',
              'barn',
              'windmill',
              'station',
              'bridge',
              'pole',
              'tunnel',
              'cow',
              'deer',
              'rock',
            ].includes(q.kind) && overlap(p.bounds, q.bounds),
        )
      )
        accepted.push(p);
    }
  return accepted.filter((p) => p.x >= start && p.x < end);
}
export function validatePlacements(items: Placement[], seed: number): string[] {
  const errors: string[] = [];
  for (const p of items) {
    if (!valid(p, seed)) errors.push(`Invalid placement ${p.id}`);
    if (Math.abs(p.y - groundHeight(p.x, p.z, seed)) > 0.001) errors.push(`Ungrounded ${p.id}`);
  }
  const solids = items.filter((p) => !['grass', 'flowers', 'fern'].includes(p.kind));
  const hash = new SpatialHash();
  for (const p of solids) {
    for (const q of hash.conflicts(p.bounds)) errors.push(`Overlap ${p.id} / ${q.id}`);
    hash.add(p);
  }
  for (const p of items.filter((p) => ['grass', 'flowers', 'fern'].includes(p.kind)))
    for (const q of hash.conflicts(p.bounds))
      if (
        [
          'house',
          'barn',
          'windmill',
          'station',
          'bridge',
          'pole',
          'tunnel',
          'cow',
          'deer',
          'rock',
        ].includes(q.kind)
      )
        errors.push(`Ground cover ${p.id} intersects ${q.id}`);
  return errors;
}
