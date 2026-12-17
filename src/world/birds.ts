import { hash, smooth } from './generation';
export interface BirdEvent {
  id: number;
  start: number;
  duration: number;
  count: number;
  direction: number;
  altitude: number;
  near: boolean;
  ascent: boolean;
  weatherThreshold: number;
  phase: number;
}
export function birdEvent(id: number, seed: number): BirdEvent {
  const r = (salt: number) => hash(id, 930 + salt, seed);
  return {
    id,
    weatherThreshold: hash(id, 948, seed),
    start: id === 0 ? 5 + r(0) * 5 : id * 21 + 8 + (r(0) - 0.5) * 16,
    duration: 8 + r(1) * 5,
    count: 1 + Math.floor(r(2) * 6),
    direction: r(3) > 0.5 ? 1 : -1,
    altitude: 102 + r(4) * 124,
    ascent: r(5) > 0.57 && r(7) > 0.47,
    near: r(5) > 0.57,
    phase: r(6) * 6.28,
  };
}
export function activeBirds(seed: number, t: number, night: number, rain: number) {
  if (night > 0.5) return [];
  const result: BirdEvent[] = [];
  for (let i = Math.max(0, Math.floor(t / 21) - 2); i <= Math.floor(t / 21) + 2; i++) {
    const e = birdEvent(i, seed);
    if (t < e.start || t >= e.start + e.duration) continue;
    if (birdOpacity(e, night, rain) < 0.005) continue;
    result.push(e);
  }
  return result;
}
export function birdOpacity(e: BirdEvent, night: number, rain: number) {
  const threshold = e.weatherThreshold;
  return (
    (1 - smooth(0.2, 0.5, night)) * (1 - smooth(threshold - 0.08, threshold + 0.08, rain * 0.82))
  );
}
export function birdPose(e: BirdEvent, member: number, t: number, width: number, seed: number) {
  const r = (s: number) => hash(e.id * 8 + member, 950 + s, seed);
  const local = t - e.start,
    progress = local / e.duration;
  const span = width + 170;
  const centre = -85 + progress * span;
  const x = e.direction === 1 ? centre : width - centre;
  const phase = e.phase + r(0) * 6.28;
  const flap = (t * (2.2 + r(1) * 0.7) + r(2) * 3) % 1;
  const cycle = [0, 1, 2, 3, 4, 3, 2, 1];
  const glide = (!e.ascent || progress > 0.48) && Math.sin(local * 0.67 + phase) > 0.58;
  return {
    x: x - e.direction * member * (9 + r(3) * 6) + Math.sin(local * 0.5 + phase) * 2,
    y:
      e.altitude +
      (e.ascent ? (309 - e.altitude) * (1 - smooth(0.06, 0.6, progress)) : 0) +
      (member % 2 ? 1 : -1) * member * (2 + r(4) * 2) +
      Math.sin(local * 0.6 + phase) * 2.5 +
      (progress - 0.5) * (r(5) - 0.5) * 14,
    frame: glide ? 2 : cycle[Math.floor(flap * 8)],
    width: e.near ? 12 : 8,
  };
}
