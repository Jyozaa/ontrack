import { describe, expect, it } from 'vitest';
import { bankPlants } from './terrain';
import { trainSpeed } from './generation';
import { cameraOffset, depthRates, displaySize } from '../scene/camera';
describe('continuous alpine route', () => {
  it('regenerates shared terrain regardless of visit order and changes with the seed', () => {
    const sample = bankPlants(82, true, 42);
    bankPlants(-1, true, 17);
    expect(bankPlants(82, true, 42)).toEqual(sample);
    expect(bankPlants(82, true, 19)).not.toEqual(sample);
  });
  it('moves each complete depth plane monotonically with at most one backing pixel of quantisation error', () => {
    for (const scale of [1, 1.5, 2, 3, 4.22]) {
      for (const speed of [0.5, 8, 20]) {
        for (const hz of [60, 120, 144]) {
          for (const rate of Object.values(depthRates)) {
            let previous = cameraOffset(0, rate, 960, scale);
            for (let i = 1; i < 1200; i++) {
              const actual = cameraOffset((i / hz) * speed, rate, 960, scale);
              expect(actual).toBeGreaterThanOrEqual(previous);
              expect(Math.abs(actual - ((i / hz) * speed * rate - 480))).toBeLessThanOrEqual(
                0.501 / scale,
              );
              previous = actual;
            }
          }
        }
      }
    }
  });
  it('allocates native display pixels consistently at multiple aspect ratios and DPRs', () => {
    for (const [w, h, dpr] of [
      [1440, 900, 2],
      [390, 844, 3],
      [1280, 800, 1],
      [1920, 1080, 1.25],
    ]) {
      const v = displaySize(w, h, dpr, 'high');
      expect(v.width).toBe(Math.round(w * dpr));
      expect(v.height).toBe(Math.round(h * dpr));
      expect(v.scale).toBeCloseTo((h * dpr) / 600);
    }
  });
  it('accelerates smoothly, brakes to exactly zero and stays stopped', () => {
    let speed = 0;
    for (let i = 0; i < 1000; i++) {
      const next = trainSpeed(speed, 20, 1 / 60);
      expect(next - speed).toBeLessThan(0.031);
      expect(next).toBeGreaterThanOrEqual(speed);
      speed = next;
    }
    expect(speed).toBe(20);
    for (let i = 0; i < 600; i++) speed = trainSpeed(speed, 0, 1 / 60);
    expect(speed).toBe(0);
    expect(trainSpeed(speed, 0, 1)).toBe(0);
  });
});
