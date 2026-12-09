import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import {
  Timer,
  Check,
  SlidersHorizontal,
  Route,
  CloudSun,
  Settings,
  Maximize2,
  Minimize2,
  Volume2,
  VolumeX,
  X,
  Camera,
  BookOpen,
  TrainFront,
  Wind,
  CloudRain,
  Leaf,
  Keyboard,
  Flame,
  Coffee,
  ChevronRight,
  Sun,
  Moon,
  Cloud,
  CloudFog,
  Pause,
  Play,
  PanelBottomClose,
} from 'lucide-react';
import { JourneyEngine, type EngineStats } from './scene/engine';
import { preferences, usePreferences } from './state/preferences';
import { BIOMES, BIOME_NAMES, regionAt } from './world/generation';
import { audio, AUDIO_LAYERS, type AudioLayer } from './audio/mixer';
import { ProductivityPanel, TasksPanel, JournalPanel, TimerSummary } from './ui/Productivity';
type Panel = 'focus' | 'tasks' | 'sounds' | 'journey' | 'weather' | 'settings' | 'journal';
const PANEL_NAMES: Record<Panel, string> = {
  focus: 'Focus timer',
  tasks: 'Tasks',
  sounds: 'Sound mixer',
  journey: 'Journey',
  weather: 'Time & weather',
  settings: 'Settings',
  journal: 'Journey journal',
};
const layers: Record<AudioLayer, { name: string; icon: ReactNode }> = {
  train: { name: 'Train carriage', icon: <TrainFront /> },
  nature: { name: 'Birds & countryside', icon: <Leaf /> },
  rain: { name: 'Rain on the window', icon: <CloudRain /> },
  wind: { name: 'Air & ventilation', icon: <Wind /> },
  cafe: { name: 'Neighbouring carriage', icon: <Coffee /> },
  typing: { name: 'Quiet typing', icon: <Keyboard /> },
  fireplace: { name: 'Crackling fire', icon: <Flame /> },
};
const completionChime = () => audio.chime();
export default function App() {
  const host = useRef<HTMLDivElement>(null),
    engine = useRef<JourneyEngine | null>(null),
    panelRef = useRef<HTMLElement>(null),
    dockRef = useRef<HTMLElement>(null),
    lastTrigger = useRef<HTMLElement | null>(null);
  const p = usePreferences();
  const sound = useSyncExternalStore(audio.subscribe, audio.getSnapshot, audio.getSnapshot);
  const [loading, setLoading] = useState(true),
    [progress, setProgress] = useState(0),
    [error, setError] = useState(''),
    [panel, setPanel] = useState<Panel | null>(null),
    [stats, setStats] = useState<EngineStats | null>(null),
    [revealed, setRevealed] = useState(false),
    [notice, setNotice] = useState(''),
    [debug, setDebug] = useState(false),
    [seed, setSeed] = useState(String(p.seed));
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let canceled = false;
    let instance: JourneyEngine | undefined;
    const node = host.current!;
    const failed = (e: Event) => setError((e as CustomEvent<string>).detail);
    node.addEventListener('journey-error', failed);
    setLoading(true);
    setError('');
    try {
      instance = new JourneyEngine(node, (s) => {
        if (!canceled) setStats(s);
      });
      engine.current = instance;
      instance
        .start((n) => {
          if (!canceled) setProgress(n);
        })
        .then(() => {
          if (!canceled) setLoading(false);
        })
        .catch((e) => {
          if (!canceled)
            setError(e instanceof Error ? e.message : 'The scenery could not be loaded.');
        });
    } catch {
      setError(
        'This browser could not start WebGL. Try a browser with hardware acceleration enabled.',
      );
    }
    return () => {
      canceled = true;
      node.removeEventListener('journey-error', failed);
      instance?.dispose();
      engine.current = null;
    };
  }, [retry]);
  useEffect(() => {
    if (!panel) return;
    panelRef.current?.focus({ preventScroll: true });
  }, [panel]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
      if (e.key === 'Escape') {
        setPanel(null);
        setRevealed(true);
        lastTrigger.current?.focus();
      } else if (e.key.toLowerCase() === 'i') {
        preferences.set({
          view: preferences.get().view === 'immersive' ? 'standard' : 'immersive',
        });
        setPanel(null);
      } else if (e.key.toLowerCase() === 'm') {
        if (audio.getSnapshot().enabled) audio.setMuted(!audio.getSnapshot().muted);
        else void audio.enable();
      } else if (e.key.toLowerCase() === 'f') {
        openPanel('focus');
      }
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, []);
  useEffect(() => {
    if (p.view !== 'immersive') return;
    const timeout = setTimeout(() => {
      if (!panel && !document.activeElement?.closest('.chrome')) setRevealed(false);
    }, 3500);
    return () => clearTimeout(timeout);
  }, [revealed, p.view, panel]);
  useEffect(() => {
    if (!notice) return;
    const timeout = setTimeout(() => setNotice(''), 4000);
    return () => clearTimeout(timeout);
  }, [notice]);
  function openPanel(next: Panel) {
    if (document.activeElement instanceof HTMLElement && document.activeElement.matches('button'))
      lastTrigger.current = document.activeElement;
    setPanel((v) => (v === next ? null : next));
    setRevealed(true);
  }
  const closePanel = () => {
    setPanel(null);
    lastTrigger.current?.focus();
  };
  const visible = p.view !== 'immersive' || revealed || panel !== null;
  function tabTrap(e: React.KeyboardEvent) {
    if (e.key !== 'Tab') return;
    const items = panelRef.current?.querySelectorAll<HTMLElement>(
      'button:not(:disabled),input:not(:disabled),select,[tabindex="0"]',
    );
    if (!items?.length) return;
    const first = items[0],
      last = items[items.length - 1];
    if (
      e.shiftKey &&
      (document.activeElement === first || document.activeElement === panelRef.current)
    ) {
      e.preventDefault();
      last.focus();
    } else if (
      !e.shiftKey &&
      (document.activeElement === last || document.activeElement === panelRef.current)
    ) {
      e.preventDefault();
      first.focus();
    }
  }
  return (
    <main
      className={`app ${loading ? 'is-loading' : ''} view-${p.view} ${p.reducedMotion ? 'reduce-motion' : ''} ${visible ? 'ui-visible' : 'ui-hidden'}`}
      onFocusCapture={() => {
        if (p.view === 'immersive') setRevealed(true);
      }}
      onPointerMove={(e) => {
        if (p.view === 'immersive' && e.clientY > window.innerHeight - 120) setRevealed(true);
      }}
    >
      <div ref={host} className="scene-host" />
      {loading && !error && (
        <div className="loading-screen" role="status">
          <span className="loading-mark">
            <TrainFront size={27} strokeWidth={1.2} />
          </span>
          <span className="loading-title">Taking your seat</span>
          <span className="loading-line">
            <span style={{ transform: `scaleX(${progress})` }} />
          </span>
          <span className="loading-detail">Preparing the countryside</span>
        </div>
      )}
      {error && (
        <div className="loading-screen error-screen" role="alert">
          <TrainFront size={32} strokeWidth={1.2} />
          <h1>A moment at the station</h1>
          <p>{error}</p>
          <button
            className="primary-button"
            onClick={() => {
              preferences.set({ quality: 'low' });
              setRetry((n) => n + 1);
            }}
          >
            Try loading again
          </button>
        </div>
      )}
      {!error && (
        <>
          <header className="topbar chrome">
            <span className="wordmark">
              ontrack
              <span className="wordmark-line" />
            </span>
            <TimerSummary onClick={() => openPanel('focus')} onChime={completionChime} />
            <button className="journey-caption" onClick={() => openPanel('journey')}>
              <span>{stats?.biome ?? BIOME_NAMES[regionAt(p.position)]}</span>
              <ChevronRight size={12} />
            </button>
          </header>
          {!sound.enabled && !loading && p.view === 'standard' && (
            <button className="audio-invitation chrome" onClick={() => void audio.enable()}>
              <Volume2 size={14} />
              <span>Listen to the journey</span>
            </button>
          )}
          <nav
            aria-label="Carriage controls"
            className="control-dock chrome"
            ref={dockRef}
            onFocus={() => setRevealed(true)}
          >
            {(
              [
                { id: 'focus', icon: <Timer />, label: 'Focus' },
                { id: 'tasks', icon: <Check />, label: 'Tasks' },
                { id: 'sounds', icon: <SlidersHorizontal />, label: 'Sound' },
                { id: 'journey', icon: <Route />, label: 'Journey' },
                { id: 'weather', icon: <CloudSun />, label: 'Weather' },
                { id: 'journal', icon: <BookOpen />, label: 'Journal' },
                { id: 'settings', icon: <Settings />, label: 'Settings' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                className={`dock-button ${panel === item.id ? 'active' : ''}`}
                aria-label={item.label}
                aria-expanded={panel === item.id}
                aria-controls="carriage-panel"
                onClick={(e) => {
                  lastTrigger.current = e.currentTarget;
                  openPanel(item.id);
                }}
              >
                {item.icon}
                <span className="dock-tooltip">{item.label}</span>
              </button>
            ))}
            <span className="dock-divider" />
            <button
              className="dock-button"
              aria-label={sound.enabled && !sound.muted ? 'Mute audio' : 'Enable audio'}
              onClick={() => {
                if (!sound.enabled) void audio.enable();
                else audio.setMuted(!sound.muted);
              }}
            >
              {sound.enabled && !sound.muted ? <Volume2 /> : <VolumeX />}
              <span className="dock-tooltip">
                {sound.enabled && !sound.muted ? 'Mute' : 'Listen'}
              </span>
            </button>
            <button
              className="dock-button"
              aria-label={p.view === 'immersive' ? 'Leave immersive mode' : 'Immersive mode'}
              onClick={() => {
                preferences.set({ view: p.view === 'immersive' ? 'standard' : 'immersive' });
                setPanel(null);
                setRevealed(false);
              }}
            >
              {p.view === 'immersive' ? <Minimize2 /> : <Maximize2 />}
              <span className="dock-tooltip">
                {p.view === 'immersive' ? 'Show controls' : 'Immersive'}
              </span>
            </button>
          </nav>
          {p.view === 'immersive' && !visible && (
            <button
              className="reveal-controls"
              aria-label="Show carriage controls"
              onClick={() => setRevealed(true)}
              onFocus={() => setRevealed(true)}
            >
              <span />
            </button>
          )}
          {panel && (
            <section
              className={`floating-panel panel-${panel}`}
              id="carriage-panel"
              ref={panelRef}
              tabIndex={-1}
              role="dialog"
              aria-label={PANEL_NAMES[panel]}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  e.stopPropagation();
                  closePanel();
                }
                tabTrap(e);
              }}
            >
              <div className="panel-header">
                <div>
                  <h1>{PANEL_NAMES[panel]}</h1>
                </div>
                <button className="close-button" aria-label="Close panel" onClick={closePanel}>
                  <X size={17} />
                </button>
              </div>
              <div className="panel-content">
                {panel === 'focus' && <ProductivityPanel />}
                {panel === 'tasks' && <TasksPanel />}
                {panel === 'journal' && <JournalPanel />}
                {panel === 'sounds' && (
                  <div className="settings-stack">
                    {!sound.enabled && (
                      <button className="primary-button" onClick={() => void audio.enable()}>
                        Enable sound
                      </button>
                    )}
                    {sound.error && (
                      <p className="inline-error" role="alert">
                        {sound.error}
                        <button className="quiet-button" onClick={() => void audio.enable()}>
                          Retry sound
                        </button>
                      </p>
                    )}
                    <label className="slider-field master-slider">
                      <span>
                        Overall volume<output>{Math.round(sound.master * 100)}%</output>
                      </span>
                      <input
                        aria-label="Overall volume"
                        type="range"
                        min="0"
                        max="1"
                        step=".01"
                        value={sound.master}
                        onChange={(e) => audio.setMaster(+e.target.value)}
                      />
                    </label>
                    <div className="mixer-layers">
                      {AUDIO_LAYERS.map((layer) => (
                        <label className="mixer-row" key={layer}>
                          <span className="mixer-icon">{layers[layer].icon}</span>
                          <span className="mixer-control">
                            <span>
                              {layers[layer].name}
                              <output>{Math.round(sound.volumes[layer] * 100)}</output>
                            </span>
                            <input
                              aria-label={layers[layer].name}
                              type="range"
                              min="0"
                              max="1"
                              step=".01"
                              value={sound.volumes[layer]}
                              onChange={(e) => audio.setVolume(layer, +e.target.value)}
                            />
                          </span>
                        </label>
                      ))}
                    </div>
                    <p className="field-note">
                      Rain follows the weather. The world grows quieter after dusk.
                    </p>
                    <label className="toggle-field">
                      <span>
                        Open the window latch<small>Let more of the outside in</small>
                      </span>
                      <input
                        type="checkbox"
                        checked={p.windowOpen}
                        onChange={(e) => preferences.set({ windowOpen: e.target.checked })}
                      />
                    </label>
                  </div>
                )}
                {panel === 'journey' && (
                  <div className="settings-stack">
                    <div className="route-summary">
                      <Route size={25} strokeWidth={1} />
                      <div>
                        <strong>{stats?.biome ?? BIOME_NAMES[regionAt(p.position)]}</strong>
                        <span>
                          {((stats?.position ?? p.position) / 1000).toFixed(1)} km along the line
                        </span>
                      </div>
                    </div>
                    <label className="slider-field">
                      <span>
                        Train speed
                        <output>
                          {p.speed === 0 ? 'At rest' : `${Math.round(p.speed * 3.6)} km/h`}
                        </output>
                      </span>
                      <input
                        aria-label="Train speed"
                        type="range"
                        min="0"
                        max="20"
                        step=".5"
                        value={p.speed}
                        onChange={(e) => preferences.set({ speed: +e.target.value })}
                      />
                    </label>
                    <button
                      className="quiet-button transport-button"
                      onClick={() => preferences.set({ speed: p.speed ? 0 : 8 })}
                    >
                      {p.speed ? <Pause size={14} /> : <Play size={14} />}{' '}
                      {p.speed ? 'Rest here for a while' : 'Continue the journey'}
                    </button>
                    <label className="field-label">
                      Travel to
                      <select
                        aria-label="Travel to"
                        value={regionAt(stats?.position ?? p.position)}
                        onChange={(e) => {
                          preferences.go(e.target.value as (typeof BIOMES)[number]);
                        }}
                      >
                        {BIOMES.map((b) => (
                          <option value={b} key={b}>
                            {BIOME_NAMES[b]}
                          </option>
                        ))}
                      </select>
                    </label>
                    <form
                      className="seed-form"
                      onSubmit={(e) => {
                        e.preventDefault();
                        const value = Math.floor(Number(seed));
                        if (Number.isFinite(value)) {
                          preferences.set({ seed: Math.abs(value) % 1000000, position: 0 });
                          setNotice('Route updated.');
                        }
                      }}
                    >
                      <label className="field-label" htmlFor="journey-seed">
                        Landscape seed
                      </label>
                      <div>
                        <input
                          id="journey-seed"
                          type="number"
                          min="0"
                          max="999999"
                          value={seed}
                          onChange={(e) => setSeed(e.target.value)}
                          required
                        />
                        <button className="quiet-button" type="submit">
                          Set route
                        </button>
                      </div>
                    </form>
                    <button
                      className="postcard-button"
                      onClick={() =>
                        void engine.current
                          ?.postcard()
                          .then(() => setNotice('Your postcard has been saved.'))
                          .catch(() => setNotice('The postcard could not be saved. Try again.'))
                      }
                    >
                      <Camera size={16} /> Save a postcard
                    </button>
                  </div>
                )}
                {panel === 'weather' && (
                  <div className="settings-stack">
                    <label className="field-label">
                      Time follows
                      <select
                        aria-label="Time follows"
                        value={p.timeMode}
                        onChange={(e) =>
                          preferences.set({ timeMode: e.target.value as typeof p.timeMode })
                        }
                      >
                        <option value="fixed">A moment you choose</option>
                        <option value="cycle">A gentle day & night cycle</option>
                        <option value="local">Your local time</option>
                      </select>
                    </label>
                    {p.timeMode !== 'local' && (
                      <>
                        <div className="time-presets">
                          {[
                            { hour: 7, label: 'Morning', icon: <Sun /> },
                            { hour: 14.5, label: 'Day', icon: <Sun /> },
                            { hour: 17.5, label: 'Golden', icon: <Sun /> },
                            { hour: 19.3, label: 'Evening', icon: <Moon /> },
                            { hour: 23, label: 'Night', icon: <Moon /> },
                          ].map((t) => (
                            <button
                              key={t.label}
                              aria-pressed={Math.abs(p.hour - t.hour) < 0.2}
                              onClick={() => preferences.set({ hour: t.hour })}
                            >
                              {t.icon}
                              <span>{t.label}</span>
                            </button>
                          ))}
                        </div>
                        <label className="slider-field">
                          <span>
                            Time of day
                            <output>{`${Math.floor(p.hour).toString().padStart(2, '0')}:${Math.round(
                              (p.hour % 1) * 60,
                            )
                              .toString()
                              .padStart(2, '0')}`}</output>
                          </span>
                          <input
                            aria-label="Time of day"
                            type="range"
                            min="0"
                            max="23.9"
                            step=".1"
                            value={p.hour}
                            onChange={(e) => preferences.set({ hour: +e.target.value })}
                          />
                        </label>
                      </>
                    )}
                    <span className="field-label">Weather</span>
                    <div className="weather-options">
                      {[
                        { id: 'clear', label: 'Clear', icon: <Sun /> },
                        { id: 'overcast', label: 'Overcast', icon: <Cloud /> },
                        { id: 'rain', label: 'Rain', icon: <CloudRain /> },
                        { id: 'fog', label: 'Fog', icon: <CloudFog /> },
                      ].map((w) => (
                        <button
                          key={w.id}
                          aria-pressed={p.weather === w.id}
                          onClick={() => preferences.set({ weather: w.id as typeof p.weather })}
                        >
                          {w.icon}
                          <span>{w.label}</span>
                        </button>
                      ))}
                    </div>
                    <p className="field-note">
                      The weather settles in gradually. Rain stays on the glass a little longer.
                    </p>
                  </div>
                )}
                {panel === 'settings' && (
                  <div className="settings-stack">
                    <label className="field-label">
                      Graphics
                      <select
                        aria-label="Graphics quality"
                        value={p.quality}
                        onChange={(e) =>
                          preferences.set({ quality: e.target.value as typeof p.quality })
                        }
                      >
                        <option value="low">Gentle on your device</option>
                        <option value="balanced">Balanced</option>
                        <option value="high">More detail</option>
                      </select>
                    </label>
                    <label className="field-label">
                      Viewing mode
                      <select
                        aria-label="Viewing mode"
                        value={p.view}
                        onChange={(e) => preferences.set({ view: e.target.value as typeof p.view })}
                      >
                        <option value="standard">Standard</option>
                        <option value="minimal">Minimal</option>
                        <option value="immersive">Immersive</option>
                      </select>
                    </label>
                    <label className="toggle-field">
                      <span>
                        Reduce environmental motion
                        <small>Still foliage, no flying birds or rain streaks</small>
                      </span>
                      <input
                        type="checkbox"
                        checked={p.reducedMotion}
                        onChange={(e) => preferences.set({ reducedMotion: e.target.checked })}
                      />
                    </label>
                    <label className="toggle-field">
                      <span>Gentle carriage sway</span>
                      <input
                        type="checkbox"
                        checked={p.carriageMotion}
                        disabled={p.reducedMotion}
                        onChange={(e) => preferences.set({ carriageMotion: e.target.checked })}
                      />
                    </label>
                    <label className="toggle-field">
                      <span>Reading light</span>
                      <input
                        type="checkbox"
                        checked={p.readingLight}
                        onChange={(e) => preferences.set({ readingLight: e.target.checked })}
                      />
                    </label>
                    <div className="keyboard-guide">
                      <span>Keyboard</span>
                      <p>
                        <kbd>F</kbd> Focus timer <kbd>M</kbd> Sound <kbd>I</kbd> Immersive
                      </p>
                      <p>
                        <kbd>Esc</kbd> Close panel or reveal controls
                      </p>
                    </div>
                    {import.meta.env.DEV && (
                      <label className="toggle-field">
                        <span>Placement diagnostics</span>
                        <input
                          type="checkbox"
                          checked={debug}
                          onChange={(e) => {
                            setDebug(e.target.checked);
                            engine.current?.setDebug(e.target.checked);
                          }}
                        />
                      </label>
                    )}
                    <p className="field-note">Your journey and preferences stay in this browser.</p>
                  </div>
                )}
              </div>
            </section>
          )}
          {debug && stats && (
            <output className="diagnostics">
              {stats.fps} fps · {stats.frameMs} ms
              <br />
              {stats.drawCalls} draws · {(stats.triangles / 1000).toFixed(0)}k triangles
              <br />
              {stats.geometries} geometries · {stats.textures} textures
              <br />
              {stats.chunks} chunks · {stats.placements} placements
              <br />
              Seed {p.seed} · {stats.position.toFixed(0)}m · DPR {stats.dpr}
            </output>
          )}
          {notice && (
            <div className="quiet-notice" role="status">
              {notice}
            </div>
          )}
          {panel && (
            <button
              className="panel-scrim"
              tabIndex={-1}
              aria-label="Dismiss panel"
              onClick={closePanel}
            />
          )}
        </>
      )}
      {p.view === 'minimal' && !panel && (
        <button
          className="minimal-return chrome"
          aria-label="Standard view"
          onClick={() => preferences.set({ view: 'standard' })}
        >
          <PanelBottomClose size={16} />
        </button>
      )}
    </main>
  );
}
