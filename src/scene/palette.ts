export function nightColour(r: number, g: number, b: number, wood = false) {
  const snow = Math.min(r, g, b) > 159;
  const green = g > r * 1.04 && g > b * 1.03;
  if (wood) return [r * 0.58 + 7, g * 0.55 + 6, b * 0.57 + 6];
  if (snow) return [r * 0.48 + 10, g * 0.57 + 13, b * 0.69 + 20];
  if (green) return [r * 0.24 + 5, g * 0.33 + 9, b * 0.43 + 16];
  return [r * 0.32 + 8, g * 0.42 + 13, b * 0.58 + 21];
}
