/** One quantisation per depth plane, measured in backing pixels. */
export function cameraOffset(position: number, rate: number, width: number, scale: number) {
  return Math.round((position * rate - width / 2) * scale) / scale;
}
export function displaySize(width: number, height: number, dpr: number, quality: string) {
  const ratio = Math.min(dpr, quality === 'low' ? 1 : quality === 'high' ? 4 : 3);
  return {
    width: Math.round(width * ratio),
    height: Math.round(height * ratio),
    scale: (height * ratio) / 600,
  };
}
export const depthRates = {
  sky: 0.08,
  mist: 0.23,
  peaks: 0.48,
  hills: 1.02,
  shore: 2.1,
  near: 3.15,
} as const;
