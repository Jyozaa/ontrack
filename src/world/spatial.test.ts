import metadata from './asset-metadata.json';
import { describe, it, expect } from 'vitest';
import {
  bankPlants,
  shoreline,
  soilHeight,
  footprint,
  SECTION,
  plantAsset,
  rasterShoreline,
} from './terrain';
describe('terrain, vegetation and water contacts', () => {
  it('grounds plants in land and reserves exposed rock footprints', () => {
    for (let seed = 0; seed < 20; seed++)
      for (let i = -4; i < 4; i++)
        for (const near of [true, false]) {
          const items = bankPlants(i, near, seed).filter(
            (p) => p.x >= i * SECTION && p.x < (i + 1) * SECTION,
          );
          const rocks = bankPlants(i, near, seed).filter(
            (p) => p.kind === 'rock' || p.kind === 'terrain',
          );
          for (const p of items) {
            const edge = shoreline(p.x, near, seed);
            if (['pine', 'fir', 'flower', 'fern', 'reed', 'shrub', 'branch'].includes(p.kind)) {
              if (near) expect(p.y).toBeGreaterThan(edge - 5);
              else {
                expect(p.y).toBeLessThan(edge + 3);
                expect(p.y).toBeGreaterThan(soilHeight(p.x, false, seed) - 10);
              }
              const box = footprint(p);
              expect(
                rocks.some((r) => {
                  const o = footprint(r);
                  return (
                    box.left < o.right &&
                    box.right > o.left &&
                    box.top < o.bottom &&
                    box.bottom > o.top
                  );
                }),
              ).toBe(false);
            }
          }
        }
  });
  it('embeds measured outcrop contacts into the continuous bank', () => {
    for (let seed = 0; seed < 20; seed++)
      for (let index = -10; index < 10; index++)
        for (const p of bankPlants(index, true, seed)) {
          if (p.kind !== 'terrain') continue;
          const m = metadata[plantAsset(p)],
            h = Math.round(p.height),
            w = Math.round((h * m.width) / m.height);
          for (const [u, v] of m.contacts)
            expect(
              p.y - h + v * h - rasterShoreline(p.x + (u - m.anchorX) * w, true, seed),
            ).toBeGreaterThanOrEqual(3.99);
        }
  });
  it('maintains a positive navigable water channel over long routes', () => {
    for (let seed = 0; seed < 35; seed++)
      for (let x = -3000; x < 30000; x += 91)
        expect(shoreline(x, true, seed) - shoreline(x, false, seed)).toBeGreaterThan(8);
  });
});
