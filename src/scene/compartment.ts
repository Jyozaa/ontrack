import metadata from '../world/asset-metadata.json';
export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}
export function compartmentLayout(width: number, height: number) {
  const unit = height / 600;
  const px = (v: number) => Math.round(v * unit);
  const margin = px(width / height < 0.75 ? 16 : 24);
  const aperture = { x: margin, y: px(30), width: width - 2 * margin, height: px(466) - px(30) };
  const seatScale = Math.min(1, Math.max(0.52, width / unit / 680));
  const seatWidth = px((metadata['seat-taupe'].width - 6) * seatScale),
    seatHeight = px((metadata['seat-taupe'].height - 6) * seatScale),
    crop = px(75 * seatScale);
  const seats = {
    left: { x: -crop, y: height - px(199 * seatScale), width: seatWidth, height: seatHeight },
    right: {
      x: width + crop - seatWidth,
      y: height - px(199 * seatScale),
      width: seatWidth,
      height: seatHeight,
    },
  };
  const panelCount = Math.max(1, Math.round(width / unit / 310));
  const gap = px(13),
    panelWidth = Math.floor((width - 2 * margin - gap * (panelCount - 1)) / panelCount);
  const panels = Array.from({ length: panelCount }, (_, i) => ({
    x: margin + i * (panelWidth + gap),
    y: px(513),
    width: panelWidth,
    height: px(76),
  }));
  const latchWidth = px(metadata['brass-latch'].width - 6),
    latchHeight = px(metadata['brass-latch'].height - 6);
  const latch = {
    x: Math.max(aperture.x + px(8), seats.right.x - px(12) - latchWidth),
    y: px(478),
    width: latchWidth,
    height: latchHeight,
  };
  return { width, height, unit, aperture, radius: px(25), seats, panels, latch };
}
export type CompartmentLayout = ReturnType<typeof compartmentLayout>;
/** Native-pixel stair steps, shared by the visible reveal and exterior effects. */
export function aperturePath(layout: CompartmentLayout, expand = 0) {
  const { unit } = layout,
    pad = Math.round(expand * unit),
    a = layout.aperture;
  const r = Math.max(1, Math.round((layout.radius + pad) / unit));
  const rect = { x: a.x - pad, y: a.y - pad, width: a.width + 2 * pad, height: a.height + 2 * pad };
  const rows = Math.max(1, Math.round(rect.height / unit));
  const path = new Path2D();
  for (let row = 0; row < rows; row++) {
    const dy = Math.min(row + 0.5, rows - row - 0.5);
    const inset =
      dy < r ? Math.round((r - Math.sqrt(Math.max(0, r * r - (r - dy) ** 2))) * unit) : 0;
    const y = rect.y + Math.round((row * rect.height) / rows),
      end = rect.y + Math.round(((row + 1) * rect.height) / rows);
    path.rect(rect.x + inset, y, rect.width - 2 * inset, end - y);
  }
  return path;
}
