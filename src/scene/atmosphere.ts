import { smooth } from '../world/generation';
import type { Preferences } from '../state/preferences';
function damp(start: number, end: number, rate: number, dt: number) {
  return end + (start - end) * Math.exp(-rate * dt);
}
export function environmentTargets(hour: number, weather: Preferences['weather']) {
  const day = smooth(5, 8, hour) * (1 - smooth(18, 21, hour));
  const night = 1 - day;
  const golden = (1 - smooth(0, 2, Math.abs(hour - 17.5))) * day;
  const morning = (1 - smooth(0, 2.5, Math.abs(hour - 7))) * (1 - night);
  return {
    morning,
    night,
    golden,
    cloud: weather === 'clear' ? 0.12 : weather === 'overcast' ? 0.8 : 1,
    rain: weather === 'rain' ? 1 : 0,
    fog: weather === 'fog' ? 1 : weather === 'rain' ? 0.3 : 0,
  };
}
export class Atmosphere {
  night = 0;
  rain = 0;
  wetness = 0;
  fogAmount = 0;
  cloud = 0.12;
  golden = 0;
  morning = 0;
  hour = 14.5;
  update(p: Preferences, dt: number, elapsed: number) {
    if (p.timeMode === 'local') {
      const d = new Date();
      this.hour = d.getHours() + d.getMinutes() / 60;
    } else if (p.timeMode === 'cycle') this.hour = (p.hour + elapsed / 90) % 24;
    else {
      let diff = p.hour - this.hour;
      if (diff > 12) diff -= 24;
      if (diff < -12) diff += 24;
      this.hour = (this.hour + diff * (1 - Math.exp(-dt * 0.5)) + 24) % 24;
    }
    const t = environmentTargets(this.hour, p.weather);
    for (const key of ['night', 'golden', 'cloud', 'rain', 'morning'] as const)
      this[key] = damp(this[key], t[key], 0.45, dt);
    this.fogAmount = damp(this.fogAmount, t.fog, 0.35, dt);
    this.wetness = damp(this.wetness, this.rain, this.rain > 0.05 ? 0.22 : 0.045, dt);
  }
}
