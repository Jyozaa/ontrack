export function nightColour(
  r: number,
  g: number,
  b: number,
  material: 'wood' | 'fabric' | 'brass' | 'landscape' = 'landscape',
) {
  const snow = Math.min(r, g, b) > 159;
  const green = g > r * 1.04 && g > b * 1.03;
  if (material === 'fabric') return [r * 0.39 + 7, g * 0.45 + 8, b * 0.6 + r * 0.14 + 10];
  if (material === 'brass') return [r * 0.61 + 6, g * 0.59 + 6, b * 0.55 + 7];
  if (material === 'wood') return [r * 0.23 + 7, g * 0.33 + 6, r * 0.32 + b * 0.34 + 8];
  if (snow) return [r * 0.34 + 10, g * 0.46 + 13, b * 0.75 + 20];
  if (green) return [r * 0.24 + 5, g * 0.33 + 9, b * 0.43 + 16];
  return [r * 0.32 + 8, g * 0.42 + 13, b * 0.58 + 21];
}
