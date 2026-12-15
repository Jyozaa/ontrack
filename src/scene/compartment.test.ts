import { describe, it, expect } from 'vitest';
import { compartmentLayout } from './compartment';
describe('independent compartment geometry', () => {
  it('keeps complete seat geometry equal, symmetric and uniformly scaled through supported sizes', () => {
    for (const [w, h] of [
      [1920, 1080],
      [1440, 900],
      [1366, 768],
      [1280, 800],
      [820, 1180],
      [390, 844],
      [320, 568],
      [844, 390],
    ])
      for (const dpr of [1, 1.25, 1.5, 2, 3]) {
        const l = compartmentLayout(Math.round(w * dpr), Math.round(h * dpr)),
          a = l.seats.left,
          b = l.seats.right;
        expect(a.width).toBe(b.width);
        expect(a.height).toBe(b.height);
        expect(a.y).toBe(b.y);
        expect(a.x + b.x + a.width).toBe(l.width);
        expect(Math.abs(a.width / a.height - 230 / 238)).toBeLessThan(0.012);
        expect(a.x + a.width).toBe(l.width - b.x);
        for (const r of [l.aperture, a, b, l.latch, ...l.panels]) {
          expect(r.width).toBeGreaterThan(0);
          expect(r.height).toBeGreaterThan(0);
          for (const value of Object.values(r)) expect(Number.isFinite(value)).toBe(true);
        }
        expect(l.aperture.x * 2 + l.aperture.width).toBe(l.width);
        expect(l.aperture.y + l.aperture.height).toBeLessThan(l.height);
        expect(l.radius * 2).toBeLessThan(l.aperture.width);
      }
  });
});
