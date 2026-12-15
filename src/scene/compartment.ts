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
  const margin = px(width / height < 0.75 ? 4 : 9);
  const reveal = { x: margin, y: px(7), width: width - 2 * margin, height: px(502) };
  const seatScale = Math.min(1, Math.max(0.5, width / unit / 665));
  const seatWidth = px((metadata['seat-russet'].width - 6) * seatScale);
  const seatHeight = px((metadata['seat-russet'].height - 6) * seatScale);
  const crop = px(11 * seatScale);
  const y = height - seatHeight + px(7 * seatScale);
  const seats = {
    left: { x: -crop, y, width: seatWidth, height: seatHeight },
    right: { x: width + crop - seatWidth, y, width: seatWidth, height: seatHeight },
  };
  const panelCount = Math.max(1, Math.round(width / unit / 300));
  const inset = px(26),
    gap = px(15);
  const panelWidth = Math.floor((width - inset * 2 - gap * (panelCount - 1)) / panelCount);
  const panels = Array.from({ length: panelCount }, (_, i) => ({
    x: inset + i * (panelWidth + gap),
    y: px(534),
    width: panelWidth,
    height: px(58),
  }));
  const latchWidth = px(metadata['brass-latch'].width - 6);
  const latchHeight = px(metadata['brass-latch'].height - 6);
  const latch = {
    x: Math.round((width - latchWidth) / 2),
    y: px(480),
    width: latchWidth,
    height: latchHeight,
  };
  return { width, height, unit, reveal, seats, panels, latch };
}

export type CompartmentLayout = ReturnType<typeof compartmentLayout>;
