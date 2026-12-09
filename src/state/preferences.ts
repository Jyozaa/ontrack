import { useSyncExternalStore } from 'react';
import type { Biome } from '../world/generation';
export type Weather = 'clear' | 'overcast' | 'rain' | 'fog';
export type TimeMode = 'fixed' | 'cycle' | 'local';
export interface Preferences {
  seed: number;
  position: number;
  speed: number;
  hour: number;
  timeMode: TimeMode;
  weather: Weather;
  quality: 'low' | 'balanced' | 'high';
  reducedMotion: boolean;
  carriageMotion: boolean;
  windowOpen: boolean;
  readingLight: boolean;
  view: 'standard' | 'minimal' | 'immersive';
  aboardSeconds: number;
}
const defaults: Preferences = {
  seed: 42,
  position: 0,
  speed: 8,
  hour: 14.5,
  timeMode: 'fixed',
  weather: 'clear',
  quality: 'balanced',
  reducedMotion:
    typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches,
  carriageMotion: false,
  windowOpen: false,
  readingLight: false,
  view: 'standard',
  aboardSeconds: 0,
};
function restore(): Preferences {
  try {
    const v = JSON.parse(localStorage.getItem('ontrack.preferences') ?? 'null');
    if (!v) return defaults;
    return {
      ...defaults,
      ...v,
      speed: Math.max(0, Math.min(20, Number(v.speed) || 0)),
      position: Math.max(0, Number(v.position) || 0),
      hour: Math.max(0, Math.min(24, Number.isFinite(Number(v.hour)) ? Number(v.hour) : 14.5)),
      quality: ['low', 'balanced', 'high'].includes(v.quality) ? v.quality : 'balanced',
      weather: ['clear', 'overcast', 'rain', 'fog'].includes(v.weather) ? v.weather : 'clear',
      timeMode: ['fixed', 'local', 'cycle'].includes(v.timeMode) ? v.timeMode : 'fixed',
      view: ['standard', 'minimal', 'immersive'].includes(v.view) ? v.view : 'standard',
    };
  } catch {
    return defaults;
  }
}
let state = restore();
const listeners = new Set<() => void>();
export const preferences = {
  get: () => state,
  subscribe: (fn: () => void) => {
    listeners.add(fn);
    return () => {
      listeners.delete(fn);
    };
  },
  set: (patch: Partial<Preferences>) => {
    state = { ...state, ...patch };
    preferences.save();
    listeners.forEach((f) => f());
  },
  save: () => {
    try {
      localStorage.setItem('ontrack.preferences', JSON.stringify(state));
    } catch {
      /* Storage is optional in private browsing. */
    }
  },
  progress: (position: number, seconds: number) => {
    state = { ...state, position, aboardSeconds: state.aboardSeconds + seconds };
  },
  go: (biome: Biome) => {
    const names = ['meadow', 'farmland', 'village', 'woodland', 'lakeside', 'mountains'];
    preferences.set({ position: names.indexOf(biome) * 1250 + 80 });
  },
};
export function usePreferences() {
  return useSyncExternalStore(preferences.subscribe, preferences.get, preferences.get);
}
