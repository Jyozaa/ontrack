import metadata from '../world/asset-metadata.json';

export function compartmentLayout(width: number, height: number) {
  const unit = height / 600;
  const px = (v: number) => Math.round(v * unit);
  const span = width / unit;
  const narrow = Math.max(0, Math.min(1, (690 - span) / 390));
  const seatScale = Math.min(1, span / 530);
  const sill = Math.round(437 + 13 * narrow);
  const seatWidth = px((metadata['seat-russet'].width - 6) * seatScale);
  const seatHeight = px((metadata['seat-russet'].height - 6) * seatScale);
  const crop = px((19 + 34 * narrow) * seatScale);
  const y = height - seatHeight + px(16 * seatScale);
  const seats = {
    left: { x: -crop, y, width: seatWidth, height: seatHeight },
    right: { x: width + crop - seatWidth, y, width: seatWidth, height: seatHeight },
  };
  const latchWidth = px((metadata['brass-latch'].width - 6) * (1 - 0.22 * narrow));
  const latchHeight = px((metadata['brass-latch'].height - 6) * (1 - 0.22 * narrow));
  const latch = {
    x: Math.round((width - latchWidth) / 2),
    y: px(sill + 4),
    width: latchWidth,
    height: latchHeight,
  };
  return { width, height, unit, narrow, sill, seats, latch };
}

export type CompartmentLayout = ReturnType<typeof compartmentLayout>;
