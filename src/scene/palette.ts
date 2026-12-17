// Art-directed ramps for moonlit snow, foliage, vapour and indoor materials.
export function nightColour(
  r: number,
  g: number,
  b: number,
  material: 'wood' | 'fabric' | 'brass' | 'cloud' | 'landscape' = 'landscape',
) {
  if (material === 'fabric') return [r * 0.54 + 7, g * 0.51 + 5, b * 0.62 + 9];
  if (material === 'brass') return [r * 0.66 + 4, g * 0.57 + 5, b * 0.56 + 8];
  if (material === 'wood') {
    const glow = Math.max(0, Math.min(1, (r - 148) / 90)) * Math.min(1, g / 110);
    return [
      r * (0.58 + 0.43 * glow) + 6,
      g * (0.49 + 0.42 * glow) + 6,
      b * (0.47 + 0.25 * glow) + 15,
    ];
  }
  if (material === 'cloud') {
    const rim = Math.max(0, (r - 207) / 48);
    return [r * 0.14 + 5 + rim * 36, g * 0.2 + 10 + rim * 35, b * 0.31 + 13 + rim * 33];
  }
  const snow = Math.max(0, Math.min(1, (Math.min(r, g, b) - 143) / 88));
  const air = Math.max(0, (b - g) / 100);
  return [
    r * 0.095 + 5 + snow * 35 + air * 9,
    g * 0.16 + 8 + snow * 40 + air * 15,
    b * 0.32 + 17 + snow * 31 + air * 9,
  ];
}
export function sunsetColour(r: number, g: number, b: number) {
  const lit = Math.max(0, Math.min(1, (r - 117) / 115));
  return [r * 0.75 + 74 * lit + 19, g * 0.53 + 61 * lit + 19, b * 0.46 + 25 + 20 * lit];
}
