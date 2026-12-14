import { describe, it, expect } from 'vitest';
import { headland, WATERLINE } from './generation';
describe('shoreline footprints', () => {
  it('keeps adjacent planting shelves and rock toes separate over signed chunk coordinates', () => {
    for (const near of [true, false]) {
      for (let seed = 0; seed < 35; seed++) {
        for (let i = -24; i <= 24; i++) {
          const a = headland(i, near, seed),
            b = headland(i + 1, near, seed);
          expect(a.x + a.width / 2).toBeLessThan(b.x - b.width / 2);
          expect(a.y).toBeGreaterThan(WATERLINE);
          expect(a.height).toBeGreaterThan(0);
        }
      }
    }
  });
});
