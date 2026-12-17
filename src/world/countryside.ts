import { hash, field, smooth } from './generation';
import { rasterShoreline, plantAsset, type Plant } from './terrain';
import meta from './asset-metadata.json';

export const spacing = 740;
const houses = {
  chalet: {
    flue: 0.62,
    lights: [
      [0.21, 0.51],
      [0.41, 0.51],
      [0.58, 0.83],
      [0.78, 0.81],
    ],
  },
  cottage: {
    flue: 0.48,
    lights: [
      [0.26, 0.47],
      [0.25, 0.79],
      [0.55, 0.6],
      [0.76, 0.8],
    ],
  },
  inn: {
    flue: 0.735,
    lights: [
      [0.4, 0.51],
      [0.41, 0.8],
      [0.13, 0.79],
      [0.78, 0.54],
    ],
  },
  lodge: {
    flue: 0.66,
    lights: [
      [0.29, 0.49],
      [0.45, 0.49],
      [0.27, 0.79],
      [0.67, 0.8],
    ],
  },
  barn: { flue: 0, lights: [] },
  chapel: {
    flue: 0,
    lights: [
      [0.27, 0.63],
      [0.6, 0.83],
      [0.79, 0.83],
    ],
  },
};
type House = keyof typeof houses;
export function site(index: number, seed: number) {
  const r = (n: number) => hash(index, 1000 + n, seed);
  const x = Math.round(index * spacing - 195 + (r(2) - 0.5) * 144);
  const type =
    r(1) < 0.26
      ? 'farm'
      : r(1) < 0.46
        ? 'pier'
        : r(1) < 0.67
          ? 'village'
          : r(1) < 0.75
            ? 'brook'
            : 'wild';
  const edge = (dx: number) => rasterShoreline(x + dx, false, seed);
  const y = edge(0);
  const landing = edge(-30);
  const house = (id: House, dx: number, width: number) => {
    const h = Math.round((width * meta[id].height) / meta[id].width);
    let base = Infinity;
    for (let u = -width / 2; u <= width / 2; u++) base = Math.min(base, edge(dx + u) - 10);
    const { flue, lights } = houses[id];
    return {
      id,
      x: x + dx,
      y: base,
      w: width,
      h,
      lights,
      chimney: flue ? { x: x + dx + Math.round(width * (flue - 0.5)), y: base - h + 2 } : null,
    };
  };
  const home = house(
    (['chalet', 'inn', 'cottage', 'lodge'] as const)[Math.floor(r(4) * 4)],
    0,
    64 + Math.floor(18 * r(0)),
  );
  const group =
    type === 'farm'
      ? [home]
      : type === 'village'
        ? [
            house(r(6) < 0.6 ? 'chapel' : 'barn', -96, 58),
            home,
            house(
              home.id === 'cottage'
                ? 'inn'
                : home.id === 'chalet'
                  ? 'lodge'
                  : r(7) < 0.5
                    ? 'cottage'
                    : 'chalet',
              94 + Math.floor(9 * r(9)),
              58 + Math.floor(r(10) * 10),
            ),
          ]
        : [];
  const radius =
    type === 'brook'
      ? 73
      : type === 'pier'
        ? 85
        : type === 'village'
          ? 157
          : type === 'farm'
            ? 116
            : 0;
  return {
    index,
    x,
    y,
    landing,
    type,
    group,
    radius,
    phase: r(3) * 6.28,
    walker: group.length > 0 && r(7) < 0.67,
    angler: type === 'pier' && r(4) < 0.8,
    smoke: r(5) < 0.75,
  };
}
export type Site = ReturnType<typeof site>;
export function sites(left: number, right: number, seed: number) {
  const result: Site[] = [];
  for (let i = Math.floor(left / spacing); i <= Math.ceil(right / spacing) + 1; i++) {
    const s = site(i, seed);
    if (s.type !== 'wild' && s.x + s.radius >= left && s.x - s.radius < right) result.push(s);
  }
  return result;
}
export function clearOfSites(p: Plant, locations: Site[]) {
  const m = meta[plantAsset(p)];
  return locations.every(
    (s) => Math.abs(p.x - s.x) > s.radius + ((p.height * m.width) / m.height) * 0.65,
  );
}

// Nearest verges rise and fall independently of the opposite bank. Some
// reaches become full meadows while others only brush the bottom of the view.
export function meadowLine(x: number, seed: number) {
  const i = Math.floor(x / 4100),
    r = (salt: number) => hash(i, salt, seed);
  const u = Math.abs(x - i * 4100 - 2050 - (r(1100) - 0.5) * 470);
  const high = r(1101) > 0.32 ? 287 : 366;
  return Math.round(
    530 -
      (530 - high + 18 * (field(x, 325, 1102, seed) - 0.5)) *
        (1 - smooth(450, 1310 + 400 * r(1103), u)),
  );
}
export function swimmers(i: number, seed: number, t: number) {
  const r = (n: number) => hash(i, 1200 + n, seed);
  // Open water between properties. Even at their extremes the two lanes
  // leave the jetty, line, float and adjoining school clear.
  const x = i * spacing + 169;
  const phase = r(1) * 6.28;
  const duckPhase = t * (0.067 + 0.02 * r(2)) + phase;
  const schoolPhase = t * 0.123 + phase;
  const cycle = 19 + 17 * r(4);
  const age = (t + r(5) * cycle) % cycle;
  return {
    x,
    ducks: r(6) < 0.53 ? 1 + Math.floor(2 * r(7)) : 0,
    dx: Math.round(95 * Math.sin(duckPhase)),
    dir: Math.cos(duckPhase) > 0 ? 1 : -1,
    fishX: x + Math.round(109 * Math.sin(schoolPhase)),
    fishDir: Math.cos(schoolPhase) > 0 ? 1 : -1,
    age,
    phase,
  };
}
