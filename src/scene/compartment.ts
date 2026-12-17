import metadata from '../world/asset-metadata.json';

export function compartmentLayout(width: number, height: number) {
  const unit = height / 600;
  const px = (v: number) => Math.round(v * unit);
  const span = width / unit;
  const narrow = Math.max(0, Math.min(1, (690 - span) / 390));
  const seatScale = Math.min(1, span / 398);
  const sill = Math.round(455 - 34 * narrow);
  const seatWidth = px((metadata['seat-russet'].width - 6) * seatScale);
  const seatHeight = px((metadata['seat-russet'].height - 6) * seatScale);
  const crop = px((18 + 32 * narrow) * seatScale);
  const y = height - seatHeight + px(8 * seatScale);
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
  const tableWidth = px(Math.min(365, span * (0.45 + 0.095 * narrow)));
  const table = {
    x: Math.round((width - tableWidth) * (0.44 + 0.06 * narrow)),
    y: px(490 - 4 * narrow),
    width: tableWidth,
    height: Math.round(tableWidth * 0.61),
  };
  const jamb = px(Math.min(span * 0.086, 69));
  const header = px(76 + 57 * narrow);
  return { width, height, unit, narrow, sill, seats, latch, table, jamb, header };
}

export type CompartmentLayout = ReturnType<typeof compartmentLayout>;
