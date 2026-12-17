import { it, expect } from 'vitest';
import { meadowLine, site, sites, spacing, swimmers } from './countryside';
import { birdEvent, birdPose } from './birds';

it('retains property identity across viewport changes and independent lookups', () => {
  for (let i = -4; i < 55; i++) {
    const s = site(i, 42);
    if (s.type === 'wild') continue;
    for (const width of [280, 960, 1400]) {
      const visible = sites(s.x - width / 2, s.x + width / 2, 42);
      expect(visible.find((v) => v.index === s.index)).toEqual(s);
      expect(visible.filter((v) => v.index === s.index)).toHaveLength(1);
    }
    expect(site(i, 43)).not.toEqual(s);
  }
});
it('produces open water, slopes and full meadows without discontinuities', () => {
  const lines = Array.from({ length: 22000 }, (_, x) => meadowLine(x, 42));
  expect(Math.max(...lines)).toBeGreaterThan(490);
  expect(Math.min(...lines)).toBeLessThan(290);
  expect(lines.every((v, i) => i === 0 || Math.abs(v - lines[i - 1]) <= 1)).toBe(true);
});
it('keeps the swimmers between locations and independently timed', () => {
  for (let i = 0; i < 80; i++) {
    const s = swimmers(i, 42, 0);
    expect(s).toEqual(swimmers(i, 42, 0));
    expect(s.age).not.toBe(swimmers(i + 1, 42, 0).age);
    for (const t of [1, 34, 175, 1950]) {
      const a = swimmers(i, 42, t);
      expect(a.fishX).toBeGreaterThan(i * spacing + 48);
      expect(a.x + a.dx).toBeLessThan(i * spacing + 280);
      expect(a.age).toBeGreaterThanOrEqual(0);
      expect(a.age).toBeLessThan(36);
    }
  }
});
it('includes takeoffs, level flight and glides', () => {
  const birds = Array.from({ length: 100 }, (_, i) => birdEvent(i, 42));
  const takeoffs = birds.filter((b) => b.ascent);
  expect(takeoffs.length).toBeGreaterThan(5);
  expect(takeoffs.length).toBeLessThan(40);
  for (const e of takeoffs) {
    const pose = (fraction: number) => birdPose(e, 0, e.start + fraction * e.duration, 960, 42);
    expect(pose(0.09).y - pose(0.65).y).toBeGreaterThan(65);
    expect(new Set(Array.from({ length: 25 }, (_, i) => pose(i / 25).frame)).size).toBeGreaterThan(
      2,
    );
  }
});
