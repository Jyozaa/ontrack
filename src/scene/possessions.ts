import type { CompartmentLayout } from './compartment';

export type SurfaceName = 'left' | 'right' | 'table';
const seats = ['left', 'right'] as const;
export const items = {
  pillow: {
    category: 'cushion',
    surfaces: seats,
    width: 78,
    height: 71,
    anchor: [0.5, 0.96],
    animation: 'none',
    order: 1,
  },
  scarf: {
    category: 'textile',
    surfaces: seats,
    width: 90,
    height: 70,
    anchor: [0.5, 0.32],
    animation: 'fringe',
    order: 2,
  },
  journal: {
    category: 'book',
    surfaces: ['table'],
    width: 93,
    height: 43,
    anchor: [0.5, 0.58],
    animation: 'none',
    order: 1,
  },
  cup: {
    category: 'drink',
    surfaces: ['table'],
    width: 47,
    height: 44,
    anchor: [0.44, 0.96],
    animation: 'steam',
    order: 2,
  },
} as const;
export interface Placement {
  id: keyof typeof items;
  surface: SurfaceName;
  // Normalised coordinates within the reachable footprint of each item.
  u: number;
  v: number;
}
export const defaults: Placement[] = [
  { id: 'pillow', surface: 'left', u: 0.025, v: 0.68 },
  { id: 'scarf', surface: 'right', u: 0.26, v: 0.74 },
  { id: 'journal', surface: 'table', u: 0.71, v: 0.34 },
  { id: 'cup', surface: 'table', u: 0.14, v: 0.41 },
];
export function place(l: CompartmentLayout, p: Placement) {
  const spec = items[p.id];
  const valid: readonly string[] = spec.surfaces;
  if (
    !valid.includes(p.surface) ||
    ![p.u, p.v].every((v) => Number.isFinite(v) && v >= 0 && v <= 1)
  )
    throw RangeError('Outside placement surface');
  const table = p.surface === 'table',
    r = table ? l.table : l.seats[p.surface as 'left' | 'right'];
  const scale = r.width / (table ? 356 : 166);
  const w = Math.round(scale * spec.width),
    h = Math.round(scale * spec.height);
  const inset = table ? 0.17 - 0.047 * p.v : 0.32;
  const left = table
    ? r.x + r.width * inset
    : p.surface === 'left'
      ? r.x + r.width * inset
      : r.x + r.width * 0.045;
  const span = r.width * (table ? 1 - 2 * inset : 1 - inset - 0.045);
  const x = Math.round(left + p.u * Math.max(0, span - w));
  const base = Math.round(r.y + r.height * (table ? 0.13 + 0.126 * p.v : 0.48 + 0.076 * p.v));
  const y = Math.round(base - spec.anchor[1] * h);
  return {
    id: p.id,
    x,
    y,
    w,
    h,
    base,
    cx: Math.round(x + w * spec.anchor[0]),
    animation: spec.animation,
    order: (table ? 10 : 0) + spec.order + p.v,
  };
}
export function arrange(l: CompartmentLayout, placements = defaults) {
  return placements.map((p) => place(l, p)).sort((a, b) => a.order - b.order);
}
export type PlacedItem = ReturnType<typeof place>;
