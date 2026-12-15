import metadata from '../world/asset-metadata.json';

export function compartmentLayout(width: number, height: number) {
  const unit = height / 600;
  const px = (v: number) => Math.round(v * unit);
  const seatScale = Math.min(1, Math.max(0.5, width / unit / 665));
  const seatWidth = px((metadata['seat-russet'].width - 6) * seatScale);
  const seatHeight = px((metadata['seat-russet'].height - 6) * seatScale);
  const crop = px(11 * seatScale);
  const y = height - seatHeight + px(7 * seatScale);
  const seats = {
    left: { x: -crop, y, width: seatWidth, height: seatHeight },
    right: { x: width + crop - seatWidth, y, width: seatWidth, height: seatHeight },
  };
  const latchWidth = px(metadata['brass-latch'].width - 6);
  const latchHeight = px(metadata['brass-latch'].height - 6);
  const latch = {
    x: Math.round((width - latchWidth) / 2),
    y: px(452),
    width: latchWidth,
    height: latchHeight,
  };
  return { width, height, unit, seats, latch };
}

export type CompartmentLayout = ReturnType<typeof compartmentLayout>;
