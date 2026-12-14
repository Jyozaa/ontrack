import assert from 'node:assert/strict';
import { CHUNK_SIZE, forestSection, headland } from '../src/world/generation';
let seams = 0,
  pairs = 0;
for (let seed = 0; seed < 100; seed++) {
  for (let i = -50; i < 50; i++) {
    for (const layer of ['hills', 'forest'] as const) {
      const x = (i + 1) * CHUNK_SIZE;
      const shared = (s: ReturnType<typeof forestSection>[number]) =>
        s.x - s.width / 2 < x && s.x + s.width / 2 >= x;
      assert.deepEqual(
        forestSection(i, layer, seed).filter(shared),
        forestSection(i + 1, layer, seed).filter(shared),
      );
      seams++;
    }
    for (const near of [true, false]) {
      const a = headland(i, near, seed),
        b = headland(i + 1, near, seed);
      assert(a.x + a.width / 2 < b.x - b.width / 2);
      pairs++;
    }
  }
}
console.log({ seeds: 100, seams, adjacentHeadlands: pairs });
