import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { Atmosphere, environmentTargets } from './atmosphere';
import type { Preferences, Weather } from '../state/preferences';

const weatherModes: Weather[] = ['clear', 'overcast', 'rain', 'fog'];
const preferences = (patch: Partial<Preferences> = {}): Preferences => ({
  seed: 42,
  position: 0,
  speed: 8,
  hour: 14.5,
  timeMode: 'fixed',
  weather: 'clear',
  quality: 'balanced',
  reducedMotion: false,
  carriageMotion: false,
  windowOpen: false,
  readingLight: false,
  view: 'standard',
  aboardSeconds: 0,
  ...patch,
});
function settle(atmosphere: Atmosphere, p: Preferences, seconds = 180) {
  for (let i = 0; i < seconds; i++) atmosphere.update(p, 1, i);
}

describe('environment targets', () => {
  it('keeps every target bounded and continuous through sunrise, sunset and midnight', () => {
    for (const weather of weatherModes) {
      for (let minute = 0; minute <= 1440; minute++) {
        const hour = minute / 60;
        const a = environmentTargets(hour, weather);
        const b = environmentTargets((hour + 0.001) % 24, weather);
        for (const key of Object.keys(a) as (keyof typeof a)[]) {
          expect(a[key]).toBeGreaterThanOrEqual(0);
          expect(a[key]).toBeLessThanOrEqual(1);
          expect(Math.abs(a[key] - b[key]), `${weather} ${hour} ${key}`).toBeLessThan(0.003);
        }
      }
      expect(environmentTargets(0, weather)).toEqual(environmentTargets(24, weather));
    }
  });

  it('gradually brightens at dawn, darkens at dusk and keeps golden light within daylight', () => {
    let dawn = 1;
    let dusk = 0;
    for (let step = 0; step <= 180; step++) {
      const morning = environmentTargets(5 + step / 60, 'clear').night;
      const evening = environmentTargets(18 + step / 60, 'clear').night;
      expect(morning).toBeLessThanOrEqual(dawn + 1e-9);
      expect(evening).toBeGreaterThanOrEqual(dusk - 1e-9);
      dawn = morning;
      dusk = evening;
    }
    expect(dawn).toBe(0);
    expect(dusk).toBe(1);
    for (let hour = 0; hour < 24; hour += 0.1) {
      const t = environmentTargets(hour, 'clear');
      expect(t.golden).toBeLessThanOrEqual(1 - t.night + 1e-9);
    }
    expect(environmentTargets(17.5, 'clear').golden).toBeGreaterThan(
      environmentTargets(12, 'clear').golden,
    );
  });

  it('couples precipitation to cloud cover and visibility without changing the solar cycle', () => {
    for (const hour of [0, 6.5, 12, 17.5, 19.5, 23.9]) {
      const clear = environmentTargets(hour, 'clear');
      const rain = environmentTargets(hour, 'rain');
      const fog = environmentTargets(hour, 'fog');
      for (const weather of weatherModes)
        expect(environmentTargets(hour, weather).night).toBe(clear.night);
      expect(rain.cloud).toBeGreaterThan(clear.cloud);
      expect(rain.fog).toBeGreaterThan(clear.fog);
      expect(rain.rain).toBeGreaterThan(fog.rain);
      expect(fog.fog).toBeGreaterThan(rain.fog);
    }
  });
});

describe('resolved atmosphere without a WebGL renderer', () => {
  it('retains nonzero ambient light and a visible horizon at night in every weather mode', () => {
    const atmosphere = new Atmosphere(new THREE.Scene());
    try {
      for (const weather of weatherModes) {
        settle(atmosphere, preferences({ hour: 0, weather }));
        expect(atmosphere.night).toBeGreaterThan(0.99);
        expect(atmosphere.hemi.intensity).toBeGreaterThan(0.6);
        expect(atmosphere.sun.intensity).toBeGreaterThan(0.05);
        const horizon = (atmosphere.sky.material as THREE.ShaderMaterial).uniforms.horizon
          .value as THREE.Color;
        expect(Math.max(horizon.r, horizon.g, horizon.b)).toBeGreaterThan(0.1);
        expect(atmosphere.fog.density).toBeGreaterThan(0);
        expect(atmosphere.fog.density).toBeLessThan(0.02);
      }
    } finally {
      atmosphere.dispose();
    }
  });

  it('smooths rapid weather changes and leaves glass wet after rain stops', () => {
    const atmosphere = new Atmosphere(new THREE.Scene());
    try {
      const rain = preferences({ weather: 'rain' });
      atmosphere.update(rain, 1 / 60, 0);
      expect(atmosphere.rain).toBeGreaterThan(0);
      expect(atmosphere.rain).toBeLessThan(0.02);
      expect(atmosphere.fogAmount).toBeLessThan(0.01);
      settle(atmosphere, rain);
      const wet = atmosphere.wetness;
      expect(wet).toBeGreaterThan(0.95);
      const clear = preferences();
      atmosphere.update(clear, 1 / 60, 180);
      expect(atmosphere.wetness).toBeGreaterThan(wet - 0.01);
      settle(atmosphere, clear, 12);
      expect(atmosphere.wetness).toBeGreaterThan(atmosphere.rain);
      settle(atmosphere, clear, 300);
      expect(atmosphere.wetness).toBeLessThan(0.001);
    } finally {
      atmosphere.dispose();
    }
  });
});
