import { performance } from 'node:perf_hooks';
import {
  BIOMES,
  CHUNK_SIZE,
  generateChunk,
  validatePlacements,
  regionAt,
  terrainHeight,
  biomeWeight,
  transformedBounds,
  isWater,
  type Placement,
  type Bounds,
} from '../src/world/generation';

// This is a broad deterministic placement simulation, not a renderer or a frame-rate benchmark.
const seeds = Number(process.env.WORLD_SEEDS ?? 100);
const chunks = Number(process.env.WORLD_CHUNKS ?? 100);
if (!Number.isInteger(seeds) || seeds < 1 || !Number.isInteger(chunks) || chunks < 2)
  throw new Error('WORLD_SEEDS must be positive and WORLD_CHUNKS must be at least 2.');
const started = performance.now();
let errorCount = 0;
const examples: string[] = [];
let placements = 0;
let movingEntities = 0;
let motionSamples = 0;
let deterministicChecks = 0;
let crossChunkChecks = 0;
let boundarySamples = 0;
let maximumChunkPlacements = 0;
const kindCounts: Record<string, number> = {};
const biomeCounts = Object.fromEntries(BIOMES.map((b) => [b, 0]));

function fail(message: string) {
  errorCount++;
  if (examples.length < 40) examples.push(message);
}
function inside(a: Bounds, b: Bounds) {
  return (
    a.minX >= b.minX - 1e-7 &&
    a.maxX <= b.maxX + 1e-7 &&
    a.minZ >= b.minZ - 1e-7 &&
    a.maxZ <= b.maxZ + 1e-7
  );
}
function checkMovement(p: Placement, seed: number, chunk: number) {
  if (p.movement <= 0) return;
  movingEntities++;
  // Sweep the full reserved movement radius, exceeding the renderer's current .65m stroll.
  // Each footprint includes the catalogue's skinned animation envelope.
  for (let phase = 0; phase < 12; phase++) {
    const angle = (phase / 12) * Math.PI * 2;
    const x = p.x + Math.cos(angle) * p.movement;
    const z = p.z + Math.sin(angle) * p.movement;
    const swept = transformedBounds(p.kind, x, z, p.scale, p.rotation, 0);
    if (!inside(swept, p.bounds))
      fail(`seed ${seed} chunk ${chunk}: motion leaves reserved bounds: ${p.id}`);
    for (const dx of [swept.minX, x, swept.maxX])
      for (const dz of [swept.minZ, z, swept.maxZ]) {
        if (isWater(dx, dz, seed))
          fail(`seed ${seed} chunk ${chunk}: motion enters water: ${p.id}`);
      }
    if (swept.maxZ > -18) fail(`seed ${seed} chunk ${chunk}: motion enters railway: ${p.id}`);
    if (!Number.isFinite(terrainHeight(x, z, seed)))
      fail(`seed ${seed} chunk ${chunk}: motion has invalid ground: ${p.id}`);
    motionSamples++;
  }
}

for (let seed = 1; seed <= seeds; seed++) {
  let previous: Placement[] = [];
  for (let chunk = 0; chunk < chunks; chunk++) {
    const items = generateChunk(chunk, seed);
    const pair = [...previous, ...items];
    // Checking each adjacent pair catches cross-chunk contacts and validates every object.
    for (const error of validatePlacements(pair, seed))
      fail(`seed ${seed} chunk ${chunk}: ${error}`);
    if (chunk > 0) crossChunkChecks++;
    if (new Set(pair.map((p) => p.id)).size !== pair.length)
      fail(`seed ${seed} chunk ${chunk}: duplicate placement ID`);
    for (const p of items) {
      if (p.x < chunk * CHUNK_SIZE || p.x >= (chunk + 1) * CHUNK_SIZE)
        fail(`seed ${seed} chunk ${chunk}: wrong owner for ${p.id}`);
      if (
        ![p.x, p.y, p.z, p.scale, p.rotation, ...Object.values(p.bounds)].every(Number.isFinite) ||
        p.scale <= 0
      )
        fail(`seed ${seed} chunk ${chunk}: non-finite placement ${p.id}`);
      if (p.bounds.minX >= p.bounds.maxX || p.bounds.minZ >= p.bounds.maxZ)
        fail(`seed ${seed} chunk ${chunk}: inverted footprint ${p.id}`);
      checkMovement(p, seed, chunk);
      kindCounts[p.kind] = (kindCounts[p.kind] ?? 0) + 1;
    }
    // Regenerate selected chunks after prior work to expose hidden mutable state.
    if ((chunk + seed) % 29 === 0) {
      if (JSON.stringify(generateChunk(chunk, seed)) !== JSON.stringify(items))
        fail(`seed ${seed} chunk ${chunk}: nondeterministic generation`);
      deterministicChecks++;
    }
    const boundary = chunk * CHUNK_SIZE;
    for (const z of [-10, -35, -80, -150, -290, -450]) {
      const before = terrainHeight(boundary - 0.0001, z, seed);
      const after = terrainHeight(boundary + 0.0001, z, seed);
      if (!Number.isFinite(before) || !Number.isFinite(after) || Math.abs(before - after) > 0.001)
        fail(`seed ${seed} chunk ${chunk}: terrain seam at depth ${z}`);
      boundarySamples++;
    }
    for (let offset = 0; offset < CHUNK_SIZE; offset += 20) {
      const x = boundary + offset;
      const weights = BIOMES.map((b) => biomeWeight(x, b));
      if (
        weights.some((w) => w < 0 || w > 1) ||
        Math.abs(weights.reduce((a, b) => a + b, 0) - 1) > 1e-9
      )
        fail(`seed ${seed} chunk ${chunk}: invalid biome partition`);
      if (
        BIOMES.some(
          (b) => Math.abs(biomeWeight(x + 0.0001, b) - biomeWeight(x - 0.0001, b)) > 0.0001,
        )
      )
        fail(`seed ${seed} chunk ${chunk}: biome discontinuity`);
      biomeCounts[regionAt(x)]++;
    }
    placements += items.length;
    maximumChunkPlacements = Math.max(maximumChunkPlacements, items.length);
    previous = items;
  }
}
for (const biome of BIOMES)
  if (chunks * CHUNK_SIZE >= 7500 && !biomeCounts[biome]) fail(`Missing biome coverage: ${biome}`);
const result = {
  passed: errorCount === 0,
  elapsedSeconds: Number(((performance.now() - started) / 1000).toFixed(3)),
  seeds,
  chunksPerSeed: chunks,
  distanceMetresPerSeed: chunks * CHUNK_SIZE,
  totalGeneratedChunks: seeds * chunks,
  placements,
  maximumChunkPlacements,
  crossChunkChecks,
  deterministicChecks,
  boundarySamples,
  movingEntities,
  motionSamples,
  biomeSamples: biomeCounts,
  placementsByKind: kindCounts,
  errorCount,
  errorExamples: examples,
  scope:
    'Pure generation and full placement bounds, including ground cover, adjacent chunks and sampled movement envelopes. Does not validate pixels or benchmark GPU rendering.',
};
console.log(JSON.stringify(result, null, 2));
if (errorCount) process.exitCode = 1;
