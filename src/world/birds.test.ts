import { describe, it, expect } from 'vitest';
import { activeBirds, birdEvent, birdPose } from './birds';
describe('deterministic daytime bird activity', () => {
  it('starts early, varies its spacing and occupies a restrained fraction of a long journey', () => {
    for (let seed = 0; seed < 60; seed++) {
      const events = Array.from({ length: 200 }, (_, id) => birdEvent(id, seed));
      expect(events[0].start).toBeGreaterThanOrEqual(5);
      expect(events[0].start).toBeLessThanOrEqual(12);
      const gaps = events.slice(1).map((e, i) => e.start - events[i].start);
      expect(gaps.reduce((a, b) => a + b, 0) / gaps.length).toBeGreaterThan(20);
      expect(gaps.reduce((a, b) => a + b, 0) / gaps.length).toBeLessThan(22);
      expect(Math.min(...gaps)).toBeLessThan(20);
      expect(Math.max(...gaps)).toBeGreaterThan(31);
      let active = 0;
      for (let t = 0; t < 3600; t++) if (activeBirds(seed, t, 0, 0).length) active++;
      expect(active / 3600).toBeGreaterThan(0.41);
      expect(active / 3600).toBeLessThan(0.53);
      for (const e of events) {
        expect(e.count).toBeGreaterThanOrEqual(1);
        expect(e.count).toBeLessThanOrEqual(6);
        expect(birdEvent(e.id, seed)).toEqual(e);
      }
    }
  });
  it('uses finite candidate windows, suppresses night and rain, and preserves member-specific phases', () => {
    for (let t = 0; t < 20000; t += 0.71) {
      expect(activeBirds(42, t, 1, 0)).toEqual([]);
      expect(activeBirds(42, t, 0, 0).length).toBeLessThanOrEqual(2);
    }
    let dry = 0,
      rain = 0;
    for (let t = 0; t < 3600; t++) {
      dry += activeBirds(42, t, 0, 0).length;
      rain += activeBirds(42, t, 0, 1).length;
    }
    expect(rain).toBeLessThan(dry * 0.35);
    const e = birdEvent(5, 42);
    expect(birdPose(e, 0, e.start + 4, 960, 42)).not.toEqual(birdPose(e, 1, e.start + 4, 960, 42));
  });
});
