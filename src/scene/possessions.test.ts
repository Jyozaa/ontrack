import { describe, expect, it } from 'vitest';
import { arrange, defaults, items, place } from './possessions';
import { compartmentLayout } from './compartment';

describe('surface-relative possessions', () => {
  it('keeps contact points and item order stable on phones, tablets and wide screens', () => {
    for (const [width, height] of [
      [320, 568],
      [390, 844],
      [844, 390],
      [820, 1180],
      [1366, 768],
      [1440, 900],
      [2560, 1080],
    ]) {
      for (const dpr of [1, 1.25, 1.5, 2, 3]) {
        const layout = compartmentLayout(Math.round(width * dpr), Math.round(height * dpr));
        const pieces = arrange(layout);
        expect(pieces.map((p) => p.id)).toEqual(['pillow', 'scarf', 'journal', 'cup']);
        const [pillow, scarf, book, cup] = pieces;
        expect(cup.x + cup.w).toBeLessThan(book.x);
        expect(cup.base).toBeGreaterThan(layout.table.y);
        expect(book.y + book.h).toBeLessThan(layout.table.y + layout.table.height * 0.4);
        expect(pillow.x + pillow.w).toBeLessThan(layout.width / 2);
        expect(scarf.x).toBeGreaterThan(layout.width / 2);
        for (const p of defaults)
          for (const surface of items[p.id].surfaces) {
            const support = surface === 'table' ? layout.table : layout.seats[surface];
            for (const u of [0, 0.5, 1])
              for (const v of [0, 1]) {
                const piece = place(layout, { ...p, surface, u, v });
                expect(piece.x).toBeGreaterThanOrEqual(support.x);
                expect(piece.x + piece.w).toBeLessThanOrEqual(support.x + support.width);
                expect(piece.base).toBeGreaterThan(support.y);
                expect(piece.base).toBeLessThan(support.y + support.height);
                expect(
                  Math.abs(piece.y + items[p.id].anchor[1] * piece.h - piece.base),
                ).toBeLessThanOrEqual(0.51);
              }
          }
      }
    }
  });
  it('rejects invalid surfaces and coordinates without changing the arrangement', () => {
    const l = compartmentLayout(960, 600),
      before = arrange(l);
    for (const u of [-0.01, 1.1, NaN, Infinity])
      expect(() => place(l, { ...defaults[0], u })).toThrow(RangeError);
    expect(() => place(l, { ...defaults[2], surface: 'right' })).toThrow(RangeError);
    expect(() => place(l, { ...defaults[0], surface: 'table' })).toThrow(RangeError);
    expect(arrange(l)).toEqual(before);
  });
});
