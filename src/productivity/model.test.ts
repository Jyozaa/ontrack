import { describe, expect, it } from 'vitest';
import {
  advanceTimer,
  createInitialState,
  elapsedAt,
  formatTime,
  hydrateState,
  reduceProductivity,
  type ProductivityState,
} from './model';
const START = 1_700_000_000_000;
function run(state: ProductivityState, now = START) {
  return reduceProductivity(state, { type: 'toggle' }, now);
}
describe('timestamp focus timer', () => {
  it('uses elapsed time when a hidden tab skips ticks', () => {
    const state = run(createInitialState());
    expect(elapsedAt(state.timer, START + 73_123)).toBe(73_123);
    const completed = advanceTimer(state, START + 40 * 60_000);
    expect(completed.timer.status).toBe('completed');
    expect(completed.focusMs).toBe(25 * 60_000);
    expect(completed.sessions[0].endedAt).toBe(START + 25 * 60_000);
    expect(advanceTimer(completed, START + 90 * 60_000)).toBe(completed);
  });
  it('excludes paused time and resumes without rounding drift', () => {
    let state = run(createInitialState());
    state = run(state, START + 14_750);
    expect(state.timer.status).toBe('paused');
    expect(elapsedAt(state.timer, START + 200_000)).toBe(14_750);
    state = run(state, START + 200_000);
    expect(elapsedAt(state.timer, START + 205_250)).toBe(20_000);
  });
  it('restores a running timer from persisted timestamps', () => {
    const original = run(createInitialState());
    const restored = hydrateState(JSON.parse(JSON.stringify(original)));
    expect(elapsedAt(restored.timer, START + 5 * 60_000)).toBe(5 * 60_000);
    expect(advanceTimer(restored, START + 30 * 60_000).timer.status).toBe('completed');
  });
  it('restores paused state without counting time away', () => {
    const original = run(run(createInitialState()), START + 12_345);
    const restored = hydrateState(JSON.parse(JSON.stringify(original)));
    expect(elapsedAt(restored.timer, START + 400_000)).toBe(12_345);
  });
  it('starts a completed session cleanly', () => {
    const completed = advanceTimer(run(createInitialState()), START + 25 * 60_000);
    const restarted = run(completed, START + 26 * 60_000);
    expect(restarted.timer.status).toBe('running');
    expect(elapsedAt(restarted.timer, START + 26 * 60_000)).toBe(0);
    expect(restarted.completedFocus).toBe(1);
  });
  it('catches up automatic transitions at their original deadlines', () => {
    const initial = { ...createInitialState(), autoAdvance: true };
    const state = advanceTimer(run(initial), START + 90 * 60_000);
    expect(state.completedFocus).toBe(3);
    expect(state.timer.mode).toBe('focus');
    expect(elapsedAt(state.timer, START + 90 * 60_000)).toBe(0);
    expect(state.sessions).toHaveLength(6);
    const fourth = advanceTimer(state, START + 115 * 60_000);
    expect(fourth.timer.mode).toBe('long');
    expect(fourth.completedFocus).toBe(4);
  });
  it('records partial work when reset or switched without double counting', () => {
    let state = run(createInitialState());
    state = reduceProductivity(state, { type: 'reset' }, START + 15_000);
    expect(state.focusMs).toBe(15_000);
    expect(state.sessions[0].completed).toBe(false);
    expect(state.timer.status).toBe('idle');
    state = reduceProductivity(state, { type: 'mode', mode: 'short' }, START + 17_000);
    expect(state.focusMs).toBe(15_000);
  });
  it('keeps stopwatch and unlimited sessions running past a timed duration', () => {
    for (const mode of ['stopwatch', 'unlimited'] as const) {
      let state = reduceProductivity(createInitialState(), { type: 'mode', mode }, START);
      state = run(state);
      state = advanceTimer(state, START + 90 * 60_000);
      expect(state.timer.status).toBe('running');
      state = reduceProductivity(state, { type: 'finish' }, START + 90 * 60_000);
      expect(state.focusMs).toBe(90 * 60_000);
      expect(state.sessions[0].completed).toBe(true);
    }
  });
  it('never runs backwards when the system clock moves back', () => {
    const state = run(createInitialState());
    expect(elapsedAt(state.timer, START - 60_000)).toBe(0);
  });
  it('clamps custom durations and ignores non-finite values', () => {
    let state = reduceProductivity(
      createInitialState(),
      { type: 'duration', mode: 'focus', minutes: 999 },
      START,
    );
    expect(state.durations.focus).toBe(240);
    state = reduceProductivity(state, { type: 'duration', mode: 'short', minutes: -2 }, START);
    expect(state.durations.short).toBe(1);
    expect(
      reduceProductivity(state, { type: 'duration', mode: 'focus', minutes: NaN }, START),
    ).toBe(state);
  });
  it('formats long sessions without truncating hours', () => {
    expect(formatTime(25 * 60_000)).toBe('25:00');
    expect(formatTime(3_661_000)).toBe('1:01:01');
    expect(formatTime(-100)).toBe('00:00');
  });
});
describe('tasks and session associations', () => {
  function tasks() {
    let state = reduceProductivity(
      createInitialState(),
      { type: 'task-add', id: 'a', text: '  Read a chapter  ' },
      START,
    );
    state = reduceProductivity(state, { type: 'task-add', id: 'b', text: 'Take notes' }, START);
    return state;
  }
  it('creates, edits, completes, reorders and removes tasks', () => {
    let state = tasks();
    expect(state.tasks[0].text).toBe('Read a chapter');
    state = reduceProductivity(
      state,
      { type: 'task-edit', id: 'a', text: 'Read two chapters' },
      START,
    );
    state = reduceProductivity(state, { type: 'task-toggle', id: 'a' }, START);
    expect(state.tasks[0]).toMatchObject({ text: 'Read two chapters', done: true });
    expect(state.completedTasks).toBe(1);
    state = reduceProductivity(state, { type: 'task-move', id: 'b', direction: -1 }, START);
    expect(state.tasks.map((task) => task.id)).toEqual(['b', 'a']);
    state = reduceProductivity(state, { type: 'task-delete', id: 'b' }, START);
    expect(state.tasks.map((task) => task.id)).toEqual(['a']);
  });
  it('does not create blank tasks or destroy text on a blank edit', () => {
    const state = tasks();
    expect(reduceProductivity(state, { type: 'task-add', id: 'c', text: '  ' }, START)).toBe(state);
    expect(reduceProductivity(state, { type: 'task-edit', id: 'a', text: '' }, START)).toBe(state);
    expect(reduceProductivity(state, { type: 'task-move', id: 'a', direction: -1 }, START)).toBe(
      state,
    );
  });
  it('persists task order and active selection', () => {
    const state = reduceProductivity(tasks(), { type: 'task-select', id: 'a' }, START);
    const restored = hydrateState(JSON.parse(JSON.stringify(state)));
    expect(restored.tasks).toEqual(state.tasks);
    expect(restored.timer.taskId).toBe('a');
  });
  it('preserves session task text after the task is deleted', () => {
    let state = reduceProductivity(tasks(), { type: 'task-select', id: 'a' }, START);
    state = run(state);
    state = reduceProductivity(state, { type: 'reset' }, START + 60_000);
    state = reduceProductivity(state, { type: 'task-delete', id: 'a' }, START + 61_000);
    expect(state.sessions[0].taskText).toBe('Read a chapter');
    expect(state.timer.taskId).toBeNull();
  });
  it('splits task associations without counting focus time twice', () => {
    let state = reduceProductivity(tasks(), { type: 'task-select', id: 'a' }, START);
    state = run(state);
    state = reduceProductivity(state, { type: 'task-select', id: 'b' }, START + 5 * 60_000);
    expect(state.focusMs).toBe(5 * 60_000);
    expect(elapsedAt(state.timer, START + 10 * 60_000)).toBe(10 * 60_000);
    state = advanceTimer(state, START + 25 * 60_000);
    expect(state.focusMs).toBe(25 * 60_000);
    expect(state.completedFocus).toBe(1);
    expect(state.sessions.map((session) => session.taskId)).toEqual(['b', 'a']);
    expect(state.sessions[0].durationMs).toBe(20 * 60_000);
  });
  it('restores a split session without double counting', () => {
    let state = run(tasks());
    state = reduceProductivity(state, { type: 'task-select', id: 'a' }, START + 5 * 60_000);
    state = hydrateState(JSON.parse(JSON.stringify(state)));
    expect(advanceTimer(state, START + 25 * 60_000).focusMs).toBe(25 * 60_000);
  });
  it('starts the journal clock on start rather than task selection', () => {
    let state = reduceProductivity(tasks(), { type: 'task-select', id: 'a' }, START);
    state = run(state, START + 60_000);
    state = reduceProductivity(state, { type: 'reset' }, START + 120_000);
    expect(state.sessions[0].startedAt).toBe(START + 60_000);
    expect(state.sessions[0].durationMs).toBe(60_000);
  });
  it('preserves past association when deleting the active task', () => {
    let state = reduceProductivity(tasks(), { type: 'task-select', id: 'a' }, START);
    state = run(state);
    state = reduceProductivity(state, { type: 'task-delete', id: 'a' }, START + 60_000);
    expect(state.sessions[0].taskText).toBe('Read a chapter');
    expect(state.timer.taskId).toBeNull();
    state = advanceTimer(state, START + 25 * 60_000);
    expect(state.focusMs).toBe(25 * 60_000);
  });
  it('counts a completed session after a task change just before its deadline', () => {
    let state = run(tasks());
    state = reduceProductivity(state, { type: 'task-select', id: 'a' }, START + 25 * 60_000 - 500);
    state = advanceTimer(state, START + 25 * 60_000);
    expect(state.completedFocus).toBe(1);
    expect(state.focusMs).toBe(25 * 60_000);
  });
  it('retains lifetime metrics while bounding saved history', () => {
    let state = createInitialState();
    for (let index = 0; index < 220; index++) {
      const now = START + index * 30 * 60_000;
      state = run(state, now);
      state = advanceTimer(state, now + 25 * 60_000);
    }
    expect(state.sessions).toHaveLength(200);
    expect(state.completedFocus).toBe(220);
    expect(state.focusMs).toBe(220 * 25 * 60_000);
  });
});
describe('corrupt persistence recovery', () => {
  it('falls back for unknown versions and invalid root data', () => {
    expect(hydrateState(null)).toEqual(createInitialState());
    expect(hydrateState({ version: 2 })).toEqual(createInitialState());
  });
  it('filters malformed tasks and invalid timer timestamps', () => {
    const state = hydrateState({
      version: 1,
      tasks: [null, { id: 'a', text: 'Read', createdAt: 2 }, { id: 'b', text: '' }],
      timer: { mode: 'focus', status: 'running', startedAt: null, elapsedMs: 1000 },
    });
    expect(state.tasks).toHaveLength(1);
    expect(state.timer.status).toBe('paused');
    expect(state.timer.elapsedMs).toBe(1000);
  });
});
