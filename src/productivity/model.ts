export type TimerMode = 'focus' | 'short' | 'long' | 'stopwatch' | 'unlimited';
export type TimerStatus = 'idle' | 'running' | 'paused' | 'completed';
export interface Task {
  id: string;
  text: string;
  done: boolean;
  createdAt: number;
}
export interface Session {
  id: string;
  mode: TimerMode;
  startedAt: number;
  endedAt: number;
  durationMs: number;
  completed: boolean;
  taskId: string | null;
  taskText: string | null;
}
export interface Timer {
  mode: TimerMode;
  status: TimerStatus;
  elapsedMs: number;
  journaledMs: number;
  startedAt: number | null;
  sessionStartedAt: number | null;
  taskId: string | null;
}
export interface ProductivityState {
  version: 1;
  timer: Timer;
  durations: Record<'focus' | 'short' | 'long', number>;
  autoAdvance: boolean;
  chime: boolean;
  tasks: Task[];
  sessions: Session[];
  focusMs: number;
  completedFocus: number;
  completedTasks: number;
  aboardMs: number;
  lastCompletionAt: number | null;
}
export const MODE_LABELS: Record<TimerMode, string> = {
  focus: 'Focus',
  short: 'Short break',
  long: 'Long break',
  stopwatch: 'Stopwatch',
  unlimited: 'Unlimited focus',
};
export const isTimed = (mode: TimerMode): mode is 'focus' | 'short' | 'long' =>
  mode === 'focus' || mode === 'short' || mode === 'long';
export const isFocus = (mode: TimerMode) =>
  mode === 'focus' || mode === 'stopwatch' || mode === 'unlimited';
export const elapsedAt = (timer: Timer, now: number) =>
  Math.max(
    0,
    timer.elapsedMs +
      (timer.status === 'running' && timer.startedAt !== null
        ? Math.max(0, now - timer.startedAt)
        : 0),
  );
export const durationOf = (state: ProductivityState) =>
  isTimed(state.timer.mode) ? state.durations[state.timer.mode] * 60_000 : Infinity;
export function createInitialState(): ProductivityState {
  return {
    version: 1,
    timer: {
      mode: 'focus',
      status: 'idle',
      elapsedMs: 0,
      journaledMs: 0,
      startedAt: null,
      sessionStartedAt: null,
      taskId: null,
    },
    durations: { focus: 25, short: 5, long: 15 },
    autoAdvance: false,
    chime: true,
    tasks: [],
    sessions: [],
    focusMs: 0,
    completedFocus: 0,
    completedTasks: 0,
    aboardMs: 0,
    lastCompletionAt: null,
  };
}
export function hydrateState(raw: unknown): ProductivityState {
  const fallback = createInitialState();
  if (!raw || typeof raw !== 'object') return fallback;
  const s = raw as Partial<ProductivityState>;
  if (s.version !== 1) return fallback;
  const modes = Object.keys(MODE_LABELS);
  const timer = s.timer;
  const finite = (value: unknown, defaultValue = 0) =>
    typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : defaultValue;
  const state = {
    ...fallback,
    autoAdvance: s.autoAdvance === true,
    chime: s.chime !== false,
    focusMs: finite(s.focusMs),
    completedFocus: finite(s.completedFocus),
    completedTasks: finite(s.completedTasks),
    aboardMs: finite(s.aboardMs),
  };
  for (const mode of ['focus', 'short', 'long'] as const)
    state.durations[mode] = Math.min(
      240,
      Math.max(1, finite(s.durations?.[mode], fallback.durations[mode])),
    );
  state.tasks = Array.isArray(s.tasks)
    ? s.tasks
        .filter(
          (t): t is Task =>
            !!t &&
            typeof t.id === 'string' &&
            typeof t.text === 'string' &&
            t.text.trim().length > 0,
        )
        .slice(0, 500)
        .map((t) => ({
          id: t.id,
          text: t.text.slice(0, 240),
          done: t.done === true,
          createdAt: finite(t.createdAt),
        }))
    : [];
  state.sessions = Array.isArray(s.sessions)
    ? s.sessions
        .filter(
          (entry): entry is Session =>
            !!entry &&
            typeof entry.id === 'string' &&
            modes.includes(entry.mode) &&
            typeof entry.durationMs === 'number' &&
            Number.isFinite(entry.durationMs) &&
            entry.durationMs >= 0 &&
            typeof entry.endedAt === 'number' &&
            Number.isFinite(entry.endedAt) &&
            typeof entry.startedAt === 'number' &&
            Number.isFinite(entry.startedAt),
        )
        .slice(0, 200)
        .map((entry) => ({
          ...entry,
          taskText: typeof entry.taskText === 'string' ? entry.taskText.slice(0, 240) : null,
        }))
    : [];
  if (
    timer &&
    modes.includes(timer.mode) &&
    ['idle', 'running', 'paused', 'completed'].includes(timer.status)
  ) {
    const startedAt =
      typeof timer.startedAt === 'number' && Number.isFinite(timer.startedAt) && timer.startedAt > 0
        ? timer.startedAt
        : null;
    state.timer = {
      mode: timer.mode,
      status: timer.status === 'running' && startedAt === null ? 'paused' : timer.status,
      elapsedMs: finite(timer.elapsedMs),
      journaledMs: Math.min(finite(timer.journaledMs), finite(timer.elapsedMs)),
      startedAt,
      sessionStartedAt:
        typeof timer.sessionStartedAt === 'number' && Number.isFinite(timer.sessionStartedAt)
          ? timer.sessionStartedAt
          : startedAt,
      taskId: state.tasks.some((t) => t.id === timer.taskId) ? timer.taskId : null,
    };
  }
  return state;
}
function recordSession(
  state: ProductivityState,
  endedAt: number,
  durationMs: number,
  completed: boolean,
): ProductivityState {
  if (durationMs < 1000 && !completed) return state;
  const timer = state.timer;
  const entry: Session = {
    id: `${timer.sessionStartedAt ?? endedAt}-${endedAt}-${timer.mode}`,
    mode: timer.mode,
    startedAt: timer.sessionStartedAt ?? endedAt - durationMs,
    endedAt,
    durationMs,
    completed,
    taskId: timer.taskId,
    taskText: state.tasks.find((task) => task.id === timer.taskId)?.text ?? null,
  };
  return {
    ...state,
    sessions: [entry, ...state.sessions].slice(0, 200),
    focusMs: state.focusMs + (isFocus(timer.mode) ? durationMs : 0),
    completedFocus: state.completedFocus + (timer.mode === 'focus' && completed ? 1 : 0),
  };
}
export function advanceTimer(state: ProductivityState, now: number): ProductivityState {
  let result = state;
  // Bound unusually long unattended catch-up so corrupt or years-old state
  // cannot block browser startup. A normal hidden-tab session catches up exactly.
  let advances = 0;
  while (
    result.timer.status === 'running' &&
    isTimed(result.timer.mode) &&
    elapsedAt(result.timer, now) >= durationOf(result)
  ) {
    const duration = durationOf(result);
    const endedAt =
      (result.timer.startedAt ?? now) + Math.max(0, duration - result.timer.elapsedMs);
    result = recordSession(result, endedAt, Math.max(0, duration - result.timer.journaledMs), true);
    result = { ...result, lastCompletionAt: endedAt };
    if (!result.autoAdvance)
      return {
        ...result,
        timer: { ...result.timer, status: 'completed', elapsedMs: duration, startedAt: null },
      };
    const mode: TimerMode =
      result.timer.mode === 'focus'
        ? result.completedFocus % 4 === 0
          ? 'long'
          : 'short'
        : 'focus';
    result = {
      ...result,
      timer: {
        ...result.timer,
        mode,
        status: 'running',
        elapsedMs: 0,
        journaledMs: 0,
        startedAt: endedAt,
        sessionStartedAt: endedAt,
      },
    };
    if (++advances >= 256) {
      // Do not fabricate weeks of unattended focus. Restore at the next session,
      // paused, with an explicit state rather than blocking browser startup.
      result = { ...result, timer: { ...result.timer, status: 'paused', startedAt: null } };
      break;
    }
  }
  return result;
}
export type Action =
  | { type: 'toggle' }
  | { type: 'reset' }
  | { type: 'finish' }
  | { type: 'mode'; mode: TimerMode }
  | { type: 'duration'; mode: 'focus' | 'short' | 'long'; minutes: number }
  | { type: 'auto'; value: boolean }
  | { type: 'chime'; value: boolean }
  | { type: 'task-add'; text: string; id: string }
  | { type: 'task-edit'; id: string; text: string }
  | { type: 'task-toggle'; id: string }
  | { type: 'task-delete'; id: string }
  | { type: 'task-move'; id: string; direction: -1 | 1 }
  | { type: 'task-select'; id: string | null };
export function reduceProductivity(
  input: ProductivityState,
  action: Action,
  now: number,
): ProductivityState {
  let state = advanceTimer(input, now);
  const timer = state.timer;
  const elapsed = elapsedAt(timer, now);
  switch (action.type) {
    case 'toggle':
      if (timer.status === 'running')
        return {
          ...state,
          timer: { ...timer, status: 'paused', elapsedMs: elapsed, startedAt: null },
        };
      return {
        ...state,
        timer: {
          ...timer,
          status: 'running',
          elapsedMs: timer.status === 'completed' ? 0 : timer.elapsedMs,
          journaledMs: timer.status === 'completed' ? 0 : timer.journaledMs,
          startedAt: now,
          sessionStartedAt:
            timer.status === 'completed' || timer.status === 'idle'
              ? now
              : (timer.sessionStartedAt ?? now),
        },
      };
    case 'reset':
    case 'finish':
    case 'mode': {
      if (timer.status !== 'completed' && timer.status !== 'idle')
        state = recordSession(
          state,
          now,
          Math.max(0, elapsed - timer.journaledMs),
          action.type === 'finish',
        );
      return {
        ...state,
        timer: {
          mode: action.type === 'mode' ? action.mode : timer.mode,
          status: 'idle',
          elapsedMs: 0,
          journaledMs: 0,
          startedAt: null,
          sessionStartedAt: null,
          taskId: timer.taskId,
        },
      };
    }
    case 'duration': {
      if (!Number.isFinite(action.minutes)) return state;
      const durations = {
        ...state.durations,
        [action.mode]: Math.min(240, Math.max(1, Math.round(action.minutes))),
      };
      return advanceTimer({ ...state, durations }, now);
    }
    case 'auto':
      return { ...state, autoAdvance: action.value };
    case 'chime':
      return { ...state, chime: action.value };
    case 'task-add':
      return action.text.trim() && state.tasks.length < 500
        ? {
            ...state,
            tasks: [
              ...state.tasks,
              {
                id: action.id,
                text: action.text.trim().slice(0, 240),
                done: false,
                createdAt: now,
              },
            ],
          }
        : state;
    case 'task-edit':
      return action.text.trim()
        ? {
            ...state,
            tasks: state.tasks.map((task) =>
              task.id === action.id ? { ...task, text: action.text.trim().slice(0, 240) } : task,
            ),
          }
        : state;
    case 'task-toggle': {
      const target = state.tasks.find((task) => task.id === action.id);
      return {
        ...state,
        completedTasks: state.completedTasks + (target ? (target.done ? -1 : 1) : 0),
        tasks: state.tasks.map((task) =>
          task.id === action.id ? { ...task, done: !task.done } : task,
        ),
      };
    }
    case 'task-delete': {
      if (timer.taskId === action.id)
        state = reduceProductivity(state, { type: 'task-select', id: null }, now);
      return { ...state, tasks: state.tasks.filter((task) => task.id !== action.id) };
    }
    case 'task-move': {
      const index = state.tasks.findIndex((task) => task.id === action.id);
      const next = index + action.direction;
      if (index < 0 || next < 0 || next >= state.tasks.length) return state;
      const tasks = [...state.tasks];
      [tasks[index], tasks[next]] = [tasks[next], tasks[index]];
      return { ...state, tasks };
    }
    case 'task-select': {
      // A session keeps the task it started with. Split it when changing tasks so
      // every journal entry has an accurate association.
      if (timer.taskId === action.id) return state;
      if (timer.status === 'running' || timer.status === 'paused')
        state = recordSession(state, now, Math.max(0, elapsed - timer.journaledMs), false);
      return {
        ...state,
        timer: {
          ...timer,
          journaledMs: elapsed,
          taskId: action.id && state.tasks.some((task) => task.id === action.id) ? action.id : null,
          elapsedMs: elapsed,
          startedAt: timer.status === 'running' ? now : null,
          sessionStartedAt: now,
        },
      };
    }
  }
}
export function formatTime(milliseconds: number): string {
  const total = Math.max(0, Math.ceil(milliseconds / 1000));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  return `${hours ? `${hours}:` : ''}${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}
