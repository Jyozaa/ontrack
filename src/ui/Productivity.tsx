import '../productivity/productivity.css';
import { useEffect, useState, type FormEvent } from 'react';
import { formatTime, MODE_LABELS, type TimerMode } from '../productivity/model';
import { subscribeCompletion, useProductivity } from '../productivity/store';
export { useProductivity } from '../productivity/store';

function useChime(onChime?: () => void) {
  useEffect(() => (onChime ? subscribeCompletion(onChime) : undefined), [onChime]);
}

export function TimerSummary({ onClick, onChime }: { onClick?: () => void; onChime?: () => void }) {
  const { state, remaining } = useProductivity();
  useChime(onChime);
  return (
    <button
      className="timer-summary"
      onClick={onClick}
      aria-label={`Open focus timer, ${MODE_LABELS[state.timer.mode]}, ${formatTime(remaining)}`}
    >
      <span
        className={`timer-dot ${state.timer.status === 'running' ? 'running' : ''}`}
        aria-hidden="true"
      />
      <span>{formatTime(remaining)}</span>
    </button>
  );
}
export function ProductivityPanel({ onChime }: { onChime?: () => void }) {
  const { state, remaining, progress, dispatch, storageAvailable } = useProductivity();
  useChime(onChime);
  const { timer } = state;
  const selectedTask = state.tasks.find((task) => task.id === timer.taskId);
  return (
    <div className="productivity-panel">
      <label className="field-label" htmlFor="timer-mode">
        Session
      </label>
      <select
        id="timer-mode"
        className="mode-select"
        value={timer.mode}
        onChange={(event) => dispatch({ type: 'mode', mode: event.target.value as TimerMode })}
      >
        {Object.entries(MODE_LABELS).map(([mode, label]) => (
          <option key={mode} value={mode}>
            {label}
          </option>
        ))}
      </select>
      <div
        className="timer-face"
        role="timer"
        aria-label={`${MODE_LABELS[timer.mode]} ${formatTime(remaining)}`}
      >
        {formatTime(remaining)}
      </div>
      <div className="timer-progress" aria-hidden="true">
        <span style={{ transform: `scaleX(${progress})` }} />
      </div>
      <p className="timer-status" aria-live="polite">
        {timer.status === 'completed'
          ? 'Session complete.'
          : timer.status === 'paused'
            ? 'Paused'
            : timer.status === 'running'
              ? (selectedTask?.text ?? MODE_LABELS[timer.mode])
              : 'Not started'}
      </p>
      <div className="button-row">
        <button className="primary-button" onClick={() => dispatch({ type: 'toggle' })}>
          {timer.status === 'running'
            ? 'Pause'
            : timer.status === 'paused'
              ? 'Resume'
              : timer.status === 'completed'
                ? 'Start again'
                : 'Start'}
        </button>
        <button
          className="quiet-button"
          onClick={() => dispatch({ type: 'reset' })}
          disabled={timer.status === 'idle'}
        >
          Reset
        </button>
        {(timer.mode === 'stopwatch' || timer.mode === 'unlimited') && timer.status !== 'idle' && (
          <button className="quiet-button" onClick={() => dispatch({ type: 'finish' })}>
            Finish
          </button>
        )}
      </div>
      <div className="duration-grid">
        {(['focus', 'short', 'long'] as const).map((mode) => (
          <label className="field-label" key={mode}>
            {MODE_LABELS[mode]}
            <span className="number-field">
              <input
                aria-label={`${MODE_LABELS[mode]} minutes`}
                type="number"
                min="1"
                max="240"
                value={state.durations[mode]}
                onChange={(event) => {
                  if (event.target.value)
                    dispatch({ type: 'duration', mode, minutes: Number(event.target.value) });
                }}
              />
              <span>min</span>
            </span>
          </label>
        ))}
      </div>
      <label className="check-row">
        <input
          type="checkbox"
          checked={state.autoAdvance}
          onChange={(event) => dispatch({ type: 'auto', value: event.target.checked })}
        />
        <span>Continue to the next session</span>
      </label>
      <label className="check-row">
        <input
          type="checkbox"
          checked={state.chime}
          onChange={(event) => dispatch({ type: 'chime', value: event.target.checked })}
        />
        <span>Gentle completion chime</span>
      </label>
      <label className="field-label" htmlFor="focus-task">
        Working on
      </label>
      <select
        id="focus-task"
        value={timer.taskId ?? ''}
        onChange={(event) => dispatch({ type: 'task-select', id: event.target.value || null })}
      >
        <option value="">No task selected</option>
        {state.tasks
          .filter((task) => !task.done || task.id === timer.taskId)
          .map((task) => (
            <option key={task.id} value={task.id}>
              {task.text}
            </option>
          ))}
      </select>
      {!storageAvailable && (
        <p className="storage-warning" role="status">
          Browser storage is unavailable. Keep this tab open to retain your session.
        </p>
      )}
    </div>
  );
}
export function TasksPanel() {
  const { state, dispatch, storageAvailable } = useProductivity();
  const [text, setText] = useState('');
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  function add(event: FormEvent) {
    event.preventDefault();
    if (!text.trim()) return;
    dispatch({
      type: 'task-add',
      text,
      id:
        typeof crypto !== 'undefined' && crypto.randomUUID
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(36).slice(2)}`,
    });
    setText('');
  }
  function saveEdit(event: FormEvent) {
    event.preventDefault();
    if (editing && draft.trim()) {
      dispatch({ type: 'task-edit', id: editing, text: draft });
      setEditing(null);
    }
  }
  return (
    <div className="productivity-panel">
      <form className="task-form" onSubmit={add}>
        <input
          aria-label="New task"
          placeholder="What would you like to work on?"
          maxLength={240}
          value={text}
          onChange={(event) => setText(event.target.value)}
        />
        <button
          className="primary-button"
          type="submit"
          disabled={!text.trim() || state.tasks.length >= 500}
        >
          Add
        </button>
      </form>
      {!state.tasks.length ? (
        <p className="empty-state">No tasks yet.</p>
      ) : (
        <ul className="task-list">
          {state.tasks.map((task, index) => (
            <li className={`task-row ${task.done ? 'is-complete' : ''}`} key={task.id}>
              {editing === task.id ? (
                <form className="task-edit" onSubmit={saveEdit}>
                  <input
                    autoFocus
                    aria-label="Edit task"
                    maxLength={240}
                    value={draft}
                    onChange={(event) => setDraft(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === 'Escape') {
                        event.stopPropagation();
                        setEditing(null);
                      }
                    }}
                  />
                  <div className="button-row">
                    <button type="submit" className="quiet-button" disabled={!draft.trim()}>
                      Save
                    </button>
                    <button className="quiet-button" type="button" onClick={() => setEditing(null)}>
                      Cancel
                    </button>
                  </div>
                </form>
              ) : (
                <>
                  <label className="task-label">
                    <input
                      type="checkbox"
                      checked={task.done}
                      aria-label={`Complete ${task.text}`}
                      onChange={() => dispatch({ type: 'task-toggle', id: task.id })}
                    />
                    <span>{task.text}</span>
                  </label>
                  <div className="task-actions">
                    <button
                      className={`task-focus ${state.timer.taskId === task.id ? 'selected' : ''}`}
                      title={
                        state.timer.taskId === task.id ? 'Remove focus task' : 'Focus on this task'
                      }
                      aria-label={`${state.timer.taskId === task.id ? 'Unselect' : 'Focus on'} ${task.text}`}
                      aria-pressed={state.timer.taskId === task.id}
                      onClick={() =>
                        dispatch({
                          type: 'task-select',
                          id: state.timer.taskId === task.id ? null : task.id,
                        })
                      }
                    >
                      Focus
                    </button>
                    <button
                      title="Edit task"
                      aria-label={`Edit ${task.text}`}
                      onClick={() => {
                        setEditing(task.id);
                        setDraft(task.text);
                      }}
                    >
                      Edit
                    </button>
                    <button
                      title="Move task up"
                      aria-label={`Move ${task.text} up`}
                      disabled={index === 0}
                      onClick={() => dispatch({ type: 'task-move', id: task.id, direction: -1 })}
                    >
                      ↑
                    </button>
                    <button
                      title="Move task down"
                      aria-label={`Move ${task.text} down`}
                      disabled={index === state.tasks.length - 1}
                      onClick={() => dispatch({ type: 'task-move', id: task.id, direction: 1 })}
                    >
                      ↓
                    </button>
                    <button
                      title="Delete task"
                      aria-label={`Delete ${task.text}`}
                      onClick={() => dispatch({ type: 'task-delete', id: task.id })}
                    >
                      ×
                    </button>
                  </div>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
      {!storageAvailable && (
        <p className="storage-warning" role="status">
          Tasks cannot be saved while browser storage is unavailable.
        </p>
      )}
    </div>
  );
}
const hours = (ms: number) =>
  `${Math.floor(ms / 3_600_000)}h ${Math.floor((ms % 3_600_000) / 60_000)}m`;
export function JournalPanel() {
  const { state, totalFocusMs } = useProductivity();
  return (
    <div className="productivity-panel">
      <dl className="journal-stats">
        <div>
          <dt>Time aboard</dt>
          <dd>{hours(state.aboardMs)}</dd>
        </div>
        <div>
          <dt>Time focused</dt>
          <dd>{hours(totalFocusMs)}</dd>
        </div>
        <div>
          <dt>Tasks completed</dt>
          <dd>{state.completedTasks}</dd>
        </div>
      </dl>
      <h3 className="small-heading">Recent sessions</h3>
      {!state.sessions.length ? (
        <p className="empty-state">No sessions recorded yet.</p>
      ) : (
        <ol className="journal-list">
          {state.sessions.slice(0, 30).map((session) => (
            <li key={session.id}>
              <div>
                <span>{MODE_LABELS[session.mode]}</span>
                <small>
                  {session.taskText ??
                    new Date(session.endedAt).toLocaleDateString(undefined, {
                      month: 'short',
                      day: 'numeric',
                    })}
                  {!session.completed ? ' · ended early' : ''}
                </small>
              </div>
              <span>{Math.max(1, Math.round(session.durationMs / 60_000))} min</span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
export default ProductivityPanel;
