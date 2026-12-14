import { describe, expect, it } from 'vitest';
import { bankPlants, shoreline, soilHeight, SECTION } from './terrain';
describe('shared continuous shorelines', () => {
  for (const near of [true, false])
    it('reproduces cut-crossing planting and terrain on both sides of each section', () => {
      for (let i = -12; i < 12; i++) {
        const edge = (i + 1) * SECTION;
        const shared = (p: ReturnType<typeof bankPlants>[number]) => Math.abs(p.x - edge) < 96;
        expect(bankPlants(i, near, 42).filter(shared)).toEqual(
          bankPlants(i + 1, near, 42).filter(shared),
        );
        expect(
          Math.abs(shoreline(edge - 0.01, near, 42) - shoreline(edge + 0.01, near, 42)),
        ).toBeLessThan(0.02);
        expect(
          Math.abs(soilHeight(edge - 0.01, near, 42) - soilHeight(edge + 0.01, near, 42)),
        ).toBeLessThan(0.03);
      }
    });
});
