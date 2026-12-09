import { useSyncExternalStore } from 'react';
import {
  advanceTimer,
  createInitialState,
  durationOf,
  elapsedAt,
  hydrateState,
  isFocus,
  isTimed,
  reduceProductivity,
  type Action,
  type ProductivityState,
} from './model';

const STORAGE_KEY = 'ontrack.productivity.v1';
export interface ProductivitySnapshot {
  state: ProductivityState;
  now: number;
  storageAvailable: boolean;
}
const listeners = new Set<() => void>();
const completionListeners = new Map<() => void, number>();
let snapshot: ProductivitySnapshot | null = null;
let clock: ReturnType<typeof setInterval> | null = null;
let previousTick = Date.now();
let lastSave = 0;
let pendingAboard = 0;

function initialSnapshot(): ProductivitySnapshot {
  let state = createInitialState();
  let storageAvailable = true;
  try {
    const stored = typeof localStorage !== 'undefined' ? localStorage.getItem(STORAGE_KEY) : null;
    if (stored) state = hydrateState(JSON.parse(stored));
  } catch {
    storageAvailable = false;
  }
  return { state: advanceTimer(state, Date.now()), now: Date.now(), storageAvailable };
}
function getSnapshot(): ProductivitySnapshot {
  return (snapshot ??= initialSnapshot());
}
function notify() {
  listeners.forEach((listener) => listener());
}
function save() {
  const current = getSnapshot();
  try {
    if (typeof localStorage !== 'undefined')
      localStorage.setItem(STORAGE_KEY, JSON.stringify(current.state));
    if (!current.storageAvailable) {
      snapshot = { ...current, storageAvailable: true };
      notify();
    }
  } catch {
    if (current.storageAvailable) {
      snapshot = { ...current, storageAvailable: false };
      notify();
    }
  }
  lastSave = Date.now();
}
function tick() {
  const now = Date.now();
  const current = getSnapshot();
  pendingAboard += Math.max(0, now - previousTick);
  previousTick = now;
  let state = advanceTimer(current.state, now);
  const completed =
    state.lastCompletionAt !== current.state.lastCompletionAt && state.lastCompletionAt !== null;
  if (now - lastSave > 15_000 || completed) {
    state = { ...state, aboardMs: state.aboardMs + pendingAboard };
    pendingAboard = 0;
  }
  snapshot = { ...current, state, now };
  notify();
  if (state !== current.state) save();
  if (
    completed &&
    state.chime &&
    typeof document !== 'undefined' &&
    document.visibilityState !== 'hidden'
  )
    completionListeners.forEach((_, handler) => handler());
}
function flush() {
  tick();
  save();
}
function onStorage(event: StorageEvent) {
  if (event.key !== STORAGE_KEY || !event.newValue) return;
  try {
    snapshot = {
      state: advanceTimer(hydrateState(JSON.parse(event.newValue)), Date.now()),
      now: Date.now(),
      storageAvailable: true,
    };
    notify();
  } catch {
    /* Another tab wrote invalid state. Keep the current session. */
  }
}
function subscribe(listener: () => void) {
  listeners.add(listener);
  if (!clock && typeof window !== 'undefined') {
    previousTick = Date.now();
    clock = setInterval(tick, 500);
    window.addEventListener('pagehide', flush);
    window.addEventListener('storage', onStorage);
    document.addEventListener('visibilitychange', flush);
  }
  return () => {
    listeners.delete(listener);
    if (!listeners.size && clock) {
      flush();
      clearInterval(clock);
      clock = null;
      window.removeEventListener('pagehide', flush);
      window.removeEventListener('storage', onStorage);
      document.removeEventListener('visibilitychange', flush);
    }
  };
}
export function dispatch(action: Action) {
  const current = getSnapshot();
  const now = Date.now();
  const state = reduceProductivity(current.state, action, now);
  snapshot = { ...current, state, now };
  save();
  notify();
  if (
    state.lastCompletionAt !== current.state.lastCompletionAt &&
    state.lastCompletionAt !== null &&
    state.chime &&
    typeof document !== 'undefined' &&
    document.visibilityState !== 'hidden'
  )
    completionListeners.forEach((_, handler) => handler());
}
export function subscribeCompletion(handler: () => void) {
  completionListeners.set(handler, (completionListeners.get(handler) ?? 0) + 1);
  return () => {
    const count = (completionListeners.get(handler) ?? 1) - 1;
    if (count > 0) completionListeners.set(handler, count);
    else completionListeners.delete(handler);
  };
}
export function useProductivity() {
  const current = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
  const elapsed = elapsedAt(current.state.timer, current.now);
  const timed = isTimed(current.state.timer.mode);
  return {
    ...current,
    elapsed,
    remaining: timed ? Math.max(0, durationOf(current.state) - elapsed) : elapsed,
    progress: timed ? Math.min(1, elapsed / durationOf(current.state)) : 0,
    totalFocusMs:
      current.state.focusMs +
      (isFocus(current.state.timer.mode) && current.state.timer.status !== 'completed'
        ? Math.max(0, elapsed - current.state.timer.journaledMs)
        : 0),
    dispatch,
  };
}
