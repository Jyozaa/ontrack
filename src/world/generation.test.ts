import { describe, expect, it } from 'vitest';
import { forestSection, headland, parallax, trainSpeed } from './generation';

describe('continuous alpine route', () => {
  it('regenerates the same placements regardless of visit order and changes them with the seed', () => {
    const sample = forestSection(82, 'forest', 42);
    forestSection(-1, 'forest', 17);
    expect(forestSection(82, 'forest', 42)).toEqual(sample);
    expect(forestSection(82, 'forest', 19)).not.toEqual(sample);
    expect(headland(-15, true, 42)).not.toEqual(headland(-15, true, 19));
  });
  it('moves successive planes farther with the same camera displacement', () => {
    const shifts = Object.values(parallax).map((scale) => 37 * scale);
    expect([...shifts].sort((a, b) => a - b)).toEqual(shifts);
    expect(new Set(shifts).size).toBe(shifts.length);
  });
  it('accelerates smoothly, brakes to exactly zero and stays stopped', () => {
    let speed = 0;
    for (let i = 0; i < 1000; i++) {
      const next = trainSpeed(speed, 20, 1 / 60);
      expect(next).toBeGreaterThanOrEqual(speed);
      expect(next - speed).toBeLessThan(0.031);
      speed = next;
    }
    expect(speed).toBe(20);
    for (let i = 0; i < 600; i++) speed = trainSpeed(speed, 0, 1 / 60);
    expect(speed).toBe(0);
    expect(trainSpeed(speed, 0, 1)).toBe(0);
  });
});
