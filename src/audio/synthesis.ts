/** Original, deterministic sound textures. No third-party samples. */
export type TextureKind = 'water' | 'rain' | 'wind' | 'cafe' | 'typing' | 'fireplace' | 'wheels';

export function randomStream(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let x = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    x ^= x + Math.imul(x ^ (x >>> 7), 61 | x);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

/** Rotate a loop through an equal-power overlap without a silent edge. */
export function seamless(samples: Float32Array, fadeSamples: number): Float32Array<ArrayBuffer> {
  const n = samples.length;
  const f = Math.min(Math.max(1, Math.floor(fadeSamples)), Math.floor(n / 3));
  const result = new Float32Array(n - f);
  result.set(samples.subarray(f, n - f));
  for (let i = 0; i < f; i++) {
    const blend = ((i / f) * Math.PI) / 2;
    result[n - 2 * f + i] = samples[n - f + i] * Math.cos(blend) + samples[i] * Math.sin(blend);
  }
  return result;
}

export function synthesize(
  kind: TextureKind,
  sampleRate: number,
  channel: number,
): Float32Array<ArrayBuffer> {
  const seconds = kind === 'wheels' ? 12 : 24;
  const count = sampleRate * seconds;
  const data = new Float32Array(count);
  const rand = randomStream(137 + channel * 499 + kind.charCodeAt(0) * 13);
  let pink = 0;
  let brown = 0;
  let event = 0;
  let next = rand() * sampleRate;
  const kindGain = {
    water: 0.28,
    wind: 0.35,
    rain: 0.34,
    cafe: 0.2,
    typing: 0.14,
    fireplace: 0.22,
    wheels: 0.24,
  }[kind];
  for (let i = 0; i < count; i++) {
    const t = i / sampleRate;
    const white = rand() * 2 - 1;
    pink = pink * 0.965 + white * 0.035;
    brown = brown * 0.9993 + white * 0.012;
    let value = 0;
    if (kind === 'water') {
      const swell = Math.sin(t * 2.06 + 0.64 * Math.sin(t * 1.2) + channel * 0.48);
      value = (pink + 0.18 * white) * (0.37 + 0.51 * swell * swell) + 0.16 * brown;
    } else if (kind === 'wind') {
      value =
        (pink * 0.85 + brown * 0.3) *
        (0.55 + Math.sin(t * 0.37) * 0.12 + Math.sin(t * 0.71) * 0.07);
    } else if (kind === 'rain') {
      if (i >= next) {
        event = 0.25 + rand() * 0.3;
        next = i + sampleRate * (0.018 + rand() * 0.16);
      }
      event *= 0.997;
      value = white * 0.13 + pink * 1.2 + event * Math.sin(t * (2400 + channel * 150));
    } else if (kind === 'cafe') {
      // Unintelligible, very distant room texture, intentionally no speech.
      value =
        (pink * 1.4 + brown * 0.3) * (0.6 + Math.sin(t * 1.72) * 0.17 + Math.sin(t * 0.46) * 0.18);
    } else if (kind === 'typing' || kind === 'fireplace') {
      if (i >= next) {
        event = (0.3 + rand() * 0.7) * (kind === 'typing' ? 0.6 : 1);
        next =
          i +
          sampleRate *
            (kind === 'typing'
              ? 0.07 + rand() ** 2 * 0.38 + (rand() > 0.94 ? 1.6 : 0)
              : 0.015 + rand() ** 2 * 0.7);
      }
      event *= kind === 'typing' ? 0.994 : 0.998;
      value =
        event * (white * 0.28 + Math.sin(t * 1240) * 0.13) +
        (kind === 'fireplace' ? pink * 0.15 : 0);
    } else {
      const beat = t % 0.87;
      const tap = Math.exp(-beat * 50) + Math.exp(-((beat + 0.66) % 0.87) * 50) * 0.7;
      value = pink * 0.2 + tap * (pink * 1.2 + Math.sin(t * 250) * 0.06);
    }
    data[i] = Math.max(-1, Math.min(1, value * kindGain));
  }
  return seamless(data, sampleRate);
}
