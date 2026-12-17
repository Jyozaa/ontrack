import { clearOfSites, meadowLine, site, sites, swimmers } from '../src/world/countryside';
import { plantAsset, rasterShoreline } from '../src/world/terrain';
import meta from '../src/world/asset-metadata.json';
import assert from 'node:assert/strict';
import { bankPlants, shoreline, soilHeight, footprint, SECTION } from '../src/world/terrain';
let buildings = 0,
  piers = 0,
  swimSamples = 0,
  treeChecks = 0;
let seams = 0,
  plants = 0,
  waterSamples = 0;
for (let seed = 0; seed < 100; seed++)
  for (let i = -20; i < 30; i++) {
    const cut = (i + 1) * SECTION;
    const s = site(i, seed);
    const next = site(i + 1, seed);
    const locations = sites(cut - SECTION - 240, cut + 240, seed);
    assert(s.x + s.radius < next.x - next.radius);
    for (const [j, b] of s.group.entries()) {
      buildings++;
      assert(b.w > 0 && b.h > 0);
      if (j) assert(s.group[j - 1].x + s.group[j - 1].w / 2 < b.x - b.w / 2);
      for (let dx = -b.w / 2; dx <= b.w / 2; dx++) {
        const edge = rasterShoreline(b.x + dx, false, seed);
        assert(b.y <= edge - 10 && b.y > edge - 24, 'foundation on bank');
      }
      if (b.chimney) {
        assert(b.chimney.x > b.x - b.w / 2 && b.chimney.x < b.x + b.w / 2);
        assert(b.chimney.y === b.y - b.h + 2);
      }
    }
    if (s.type === 'pier') {
      piers++;
      assert.equal(s.landing, rasterShoreline(s.x - 30, false, seed));
      assert(s.landing + 17 > rasterShoreline(s.x + 30, false, seed));
      assert(s.landing + 23 > rasterShoreline(s.x + 73, false, seed));
    } else assert.equal(s.angler, false);
    for (let t = 0; t < 90; t += 0.75) {
      const a = swimmers(i, seed, t);
      const low = Math.min(a.fishX - 58, a.x + a.dx - 12);
      const high = Math.max(a.fishX + 12, a.x + a.dx + 43);
      assert(low > s.x + 85 && high < next.x - 85, 'jetty clearance');
      for (let j = 0; j < a.ducks; j++) {
        const x = a.x + a.dx + 31 * j;
        const y = rasterShoreline(x, false, seed) + 21 + 4 * j;
        assert(
          y - 11 >
            Math.max(rasterShoreline(x - 10, false, seed), rasterShoreline(x + 10, false, seed)),
        );
      }
      for (let j = 0; j < 3; j++)
        assert(
          417 - 17 - 8 > rasterShoreline(a.fishX - j * 23, false, seed),
          'trout over open water',
        );
      swimSamples++;
    }
    assert(Math.abs(meadowLine(cut - 1, seed) - meadowLine(cut, seed)) <= 1);

    for (const near of [true, false]) {
      const a = bankPlants(i, near, seed),
        b = bankPlants(i + 1, near, seed);
      const crossing = (p: (typeof a)[number]) => Math.abs(p.x - cut) < 90;
      assert.deepEqual(a.filter(crossing), b.filter(crossing));
      seams++;
      for (const p of a.filter((p) => p.x >= i * SECTION && p.x < (i + 1) * SECTION)) {
        assert(Number.isFinite(p.y) && p.height > 0);
        plants++;
        if (!near && clearOfSites(p, locations)) {
          const data = meta[plantAsset(p)];
          const half = ((p.height * data.width) / data.height) * 0.5;
          for (const location of locations)
            for (const b of location.group) {
              assert(Math.abs(p.x - b.x) > half + b.w / 2, 'tree in building');
              treeChecks++;
            }
        }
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
console.log({ seeds: 100, seams, plants, waterSamples, buildings, piers, swimSamples, treeChecks });
