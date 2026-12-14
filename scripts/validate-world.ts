import assert from 'node:assert/strict';
import { bankPlants, shoreline, soilHeight, footprint, SECTION } from '../src/world/terrain';
let seams = 0,
  plants = 0,
  waterSamples = 0;
for (let seed = 0; seed < 100; seed++)
  for (let i = -20; i < 30; i++) {
    const cut = (i + 1) * SECTION;
    for (const near of [true, false]) {
      const a = bankPlants(i, near, seed),
        b = bankPlants(i + 1, near, seed);
      const crossing = (p: (typeof a)[number]) => Math.abs(p.x - cut) < 90;
      assert.deepEqual(a.filter(crossing), b.filter(crossing));
      seams++;
      for (const p of a.filter((p) => p.x >= i * SECTION && p.x < (i + 1) * SECTION)) {
        assert(Number.isFinite(p.y) && p.height > 0);
        plants++;
        if (p.kind === 'rock' || p.kind === 'terrain') continue;
        const edge = shoreline(p.x, near, seed);
        assert(
          near ? p.y >= edge - 5 : p.y <= edge + 3 && p.y > soilHeight(p.x, false, seed) - 10,
          'root contact',
        );
        const f = footprint(p);
        for (const rock of a.filter((p) => p.kind === 'rock' || p.kind === 'terrain')) {
          const r = footprint(rock);
          assert(
            !(f.left < r.right && f.right > r.left && f.top < r.bottom && f.bottom > r.top),
            'plant/rock ground intersection',
          );
        }
      }
    }
    for (let x = i * SECTION; x < (i + 1) * SECTION; x += 24) {
      assert(shoreline(x, true, seed) > shoreline(x, false, seed) + 8);
      waterSamples++;
    }
  }
console.log({ seeds: 100, seams, plants, waterSamples });
