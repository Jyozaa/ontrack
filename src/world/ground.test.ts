import { describe, expect, it } from 'vitest';
import { CHUNK_SIZE, forestSection, ground, WATERLINE } from './generation';

describe('raster terrain continuity', () => {
  for (const layer of ['hills', 'forest'] as const) {
    it(layer + ' repaints identical crossing silhouettes on opposite sides of every cut', () => {
      for (let i = -15; i < 16; i++) {
        const edge = (i + 1) * CHUNK_SIZE;
        const crossing = (s: ReturnType<typeof forestSection>[number]) =>
          s.x - s.width / 2 < edge && s.x + s.width / 2 >= edge;
        expect(forestSection(i, layer, 42).filter(crossing)).toEqual(
          forestSection(i + 1, layer, 42).filter(crossing),
        );
        expect(
          Math.abs(ground(edge - 0.01, layer, 42) - ground(edge + 0.01, layer, 42)),
        ).toBeLessThanOrEqual(1);
        expect(ground(edge, layer, 42)).toBeLessThan(WATERLINE);
      }
    });
  }
});
