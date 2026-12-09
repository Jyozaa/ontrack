import { describe, it, expect } from 'vitest';
import {
  generateChunk,
  terrainHeight,
  validatePlacements,
  BIOMES,
  biomeWeight,
  regionAt,
  transformedBounds,
  SpatialHash,
  CHUNK_SIZE,
} from './generation';
describe('continuous seeded world', () => {
  it('is deterministic and seed sensitive', () => {
    expect(generateChunk(0, 42)).toEqual(generateChunk(0, 42));
    expect(generateChunk(0, 42)).not.toEqual(generateChunk(0, 43));
  });
  it('samples exactly shared terrain boundaries and keeps railway flat', () => {
    for (let c = 0; c < 60; c++) {
      const x = c * CHUNK_SIZE;
      expect(terrainHeight(x, -70)).toBe(terrainHeight((c - 1) * CHUNK_SIZE + CHUNK_SIZE, -70));
      expect(terrainHeight(x, -10)).toBe(0);
      expect(Math.abs(terrainHeight(x + 0.001, -70) - terrainHeight(x - 0.001, -70))).toBeLessThan(
        0.01,
      );
    }
  });
  it('uses continuous biome weights', () => {
    for (let x = 0; x < 9000; x += 11) {
      expect(BIOMES.reduce((s, b) => s + biomeWeight(x, b), 0)).toBeCloseTo(1);
      for (const b of BIOMES)
        expect(Math.abs(biomeWeight(x, b) - biomeWeight(x + 0.01, b))).toBeLessThan(0.001);
    }
    expect(regionAt(0)).toBe('meadow');
  });
  it('keeps structures, animals and trees separated across chunks for 20 seeds and every transition', () => {
    for (let seed = 1; seed <= 20; seed++)
      for (let c = 0; c < 49; c++) {
        const placements = [...generateChunk(c, seed), ...generateChunk(c + 1, seed)];
        expect(validatePlacements(placements, seed), `seed ${seed} chunk ${c}`).toEqual([]);
      }
  }, 30000);
  it('includes rotated bounds and animal movement envelopes', () => {
    const a = transformedBounds('cow', 0, -50, 1, Math.PI / 4, 1.3);
    expect(a.maxX).toBeGreaterThan(3);
    const h = new SpatialHash();
    h.add({
      id: 'a',
      kind: 'cow',
      x: 0,
      y: 0,
      z: -50,
      scale: 1,
      rotation: 0,
      movement: 1.3,
      bounds: a,
    });
    expect(h.conflicts(transformedBounds('cow', 2, -50, 1, 0, 1.3))).toHaveLength(1);
  });
});
