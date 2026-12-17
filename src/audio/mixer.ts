import { synthesize, type TextureKind } from './synthesis';

export const AUDIO_LAYERS = [
  'train',
  'nature',
  'rain',
  'wind',
  'cafe',
  'typing',
  'fireplace',
] as const;
export type AudioLayer = (typeof AUDIO_LAYERS)[number];
export interface AudioEnvironment {
  speed: number;
  rain: number;
  night: number;
  windowOpen: boolean;
  tunnel?: number;
  lake?: number;
  birds?: number;
}
export interface AudioSnapshot {
  enabled: boolean;
  muted: boolean;
  master: number;
  volumes: Record<AudioLayer, number>;
  error: string | null;
}
interface Channel {
  gain: GainNode;
  filter: BiquadFilterNode;
  sources: AudioBufferSourceNode[];
  shore?: GainNode;
}
const defaults: Record<AudioLayer, number> = {
  train: 0.7,
  nature: 0.42,
  rain: 0.6,
  wind: 0.2,
  cafe: 0,
  typing: 0,
  fireplace: 0,
};
const clamp = (v: number) => (Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0);

export function environmentalGain(layer: AudioLayer, env: AudioEnvironment) {
  if (layer === 'train') return Math.sqrt(clamp(env.speed));
  if (layer === 'nature')
    return (
      (1 - clamp(env.tunnel ?? 0) * 0.97) *
      (1 - clamp(env.night) * 0.92) *
      (1 - clamp(env.rain) * 0.65) *
      (0.88 + 0.12 * clamp((env.birds ?? 0) / 3)) *
      (env.windowOpen ? 1 : 0.65)
    );
  if (layer === 'rain') return clamp(env.rain) * (1 - clamp(env.tunnel ?? 0));
  if (layer === 'wind')
    return 0.17 + 0.11 * clamp(env.rain) + clamp(env.speed) * (env.windowOpen ? 0.72 : 0.3);
  return 1;
}

/** Browser audio is created only by enable(), called from a genuine gesture. */
export class AmbientMixer {
  private context: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private limiter: DynamicsCompressorNode | null = null;
  private channels = new Map<AudioLayer, Channel>();
  private buffers = new Map<string, Promise<AudioBuffer>>();
  private listeners = new Set<() => void>();
  private pending: Promise<boolean> | null = null;
  private generation = 0;
  private starting = new Set<AudioLayer>();
  private environment: AudioEnvironment = { speed: 0.55, rain: 0, night: 0, windowOpen: false };
  private snapshot: AudioSnapshot;

  constructor() {
    let stored: Partial<AudioSnapshot> = {};
    try {
      const value = JSON.parse(localStorage.getItem('ontrack.audio.v1') || '{}');
      if (value && typeof value === 'object' && !Array.isArray(value)) stored = value;
    } catch {
      /* Storage may be unavailable. */
    }
    const volumes = { ...defaults };
    for (const layer of AUDIO_LAYERS)
      if (typeof stored.volumes?.[layer] === 'number')
        volumes[layer] = clamp(stored.volumes[layer]);
    this.snapshot = {
      enabled: false,
      muted: stored.muted === true,
      master: typeof stored.master === 'number' ? clamp(stored.master) : 0.65,
      volumes,
      error: null,
    };
  }
  getSnapshot = () => this.snapshot;
  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };
  private publish(update: Partial<AudioSnapshot>) {
    this.snapshot = { ...this.snapshot, ...update };
    try {
      localStorage.setItem(
        'ontrack.audio.v1',
        JSON.stringify({
          master: this.snapshot.master,
          muted: this.snapshot.muted,
          volumes: this.snapshot.volumes,
        }),
      );
    } catch {
      /* A private tab still works. */
    }
    this.listeners.forEach((fn) => fn());
  }
  private fade(parameter: AudioParam, value: number, seconds = 0.4) {
    const now = this.context?.currentTime ?? 0;
    if (typeof parameter.cancelAndHoldAtTime === 'function') parameter.cancelAndHoldAtTime(now);
    else {
      const current = parameter.value;
      parameter.cancelScheduledValues(now);
      parameter.setValueAtTime(current, now);
    }
    parameter.setTargetAtTime(value, now, Math.max(0.01, seconds / 3));
  }
  enable = (): Promise<boolean> => {
    if (this.pending) return this.pending;
    this.pending = this.activate().finally(() => {
      this.pending = null;
    });
    return this.pending;
  };
  private async activate() {
    try {
      if (!this.context || this.context.state === 'closed') {
        const AudioCtor =
          globalThis.AudioContext ||
          (globalThis as typeof globalThis & { webkitAudioContext?: typeof AudioContext })
            .webkitAudioContext;
        if (!AudioCtor) throw new Error('Web Audio is unavailable in this browser.');
        this.context = new AudioCtor();
        this.context.onstatechange = () => {
          if (this.context) this.publish({ enabled: this.context.state === 'running' });
        };
        this.masterGain = this.context.createGain();
        this.masterGain.gain.value = 0;
        this.limiter = this.context.createDynamicsCompressor();
        this.limiter.threshold.value = -9;
        this.limiter.knee.value = 12;
        this.limiter.ratio.value = 4;
        this.masterGain.connect(this.limiter);
        this.limiter.connect(this.context.destination);
      }
      // resume is invoked before the first await, preserving the user gesture.
      const generation = this.generation;
      await this.context.resume();
      if (generation !== this.generation || !this.context) return false;
      if (this.context.state !== 'running')
        throw new Error('Select Enable sound again to resume audio.');
      this.publish({ enabled: true, error: null });
      this.updateGains();
      await Promise.all(
        AUDIO_LAYERS.filter((layer) => this.snapshot.volumes[layer] > 0).map((layer) =>
          this.start(layer),
        ),
      );
      return generation === this.generation;
    } catch (error) {
      this.publish({
        enabled: false,
        error: error instanceof Error ? error.message : 'Audio could not start.',
      });
      return false;
    }
  }
  private async load(url: string, context: AudioContext): Promise<AudioBuffer> {
    let promise = this.buffers.get(url);
    if (!promise) {
      promise = fetch(url)
        .then((response) => {
          if (!response.ok) throw new Error(`Could not load ${url.split('/').pop()}.`);
          return response.arrayBuffer();
        })
        .then((bytes) => context.decodeAudioData(bytes));
      this.buffers.set(url, promise);
      promise.catch(() => this.buffers.delete(url));
    }
    return promise;
  }
  private texture(kind: TextureKind, context: AudioContext) {
    const sampleRate = Math.min(context.sampleRate, 22050);
    const left = synthesize(kind, sampleRate, 0);
    const right = synthesize(kind, sampleRate, 1);
    const buffer = context.createBuffer(2, left.length, sampleRate);
    buffer.copyToChannel(left, 0);
    buffer.copyToChannel(right, 1);
    return buffer;
  }
  private async start(layer: AudioLayer) {
    const context = this.context;
    if (!context || !this.masterGain || this.channels.has(layer) || this.starting.has(layer))
      return;
    this.starting.add(layer);
    const generation = this.generation;
    try {
      const buffer =
        layer === 'train' || layer === 'nature'
          ? await this.load(`${import.meta.env.BASE_URL}audio/${layer}.mp3`, context)
          : this.texture(layer, context);
      if (generation !== this.generation || context.state === 'closed') return;
      const gain = context.createGain();
      gain.gain.value = 0;
      const filter = context.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value =
        layer === 'nature'
          ? this.environment.windowOpen
            ? 11000
            : 4400
          : layer === 'cafe'
            ? 650
            : 14000;
      filter.Q.value = 0.5;
      filter.connect(gain);
      gain.connect(this.masterGain!);
      const source = context.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      source.connect(filter);
      source.start();
      const sources = [source];
      if (layer === 'train') {
        const wheels = context.createBufferSource();
        wheels.buffer = this.texture('wheels', context);
        wheels.loop = true;
        wheels.connect(filter);
        wheels.start();
        sources.push(wheels);
      }
      let shore;
      if (layer === 'nature') {
        shore = context.createGain();
        shore.gain.value = 0;
        const waves = context.createBufferSource();
        waves.buffer = this.texture('water', context);
        waves.loop = true;
        waves.connect(shore);
        shore.connect(filter);
        waves.start();
        sources.push(waves);
      }
      this.channels.set(layer, { gain, filter, sources, shore });
      this.updateGains();
    } catch (error) {
      if (generation === this.generation)
        this.publish({
          error: error instanceof Error ? error.message : `Could not load ${layer}.`,
        });
    } finally {
      this.starting.delete(layer);
    }
  }
  private updateGains() {
    if (this.masterGain)
      this.fade(this.masterGain.gain, this.snapshot.muted ? 0 : this.snapshot.master, 0.6);
    this.channels.forEach((channel, layer) => {
      this.fade(
        channel.gain.gain,
        this.snapshot.volumes[layer] * environmentalGain(layer, this.environment),
        1.5,
      );
      if (channel.shore)
        this.fade(channel.shore.gain, 0.59 * clamp(this.environment.lake ?? 0), 2.4);
      if (layer === 'nature')
        this.fade(
          channel.filter.frequency,
          (this.environment.windowOpen ? 11000 : 4400) *
            (1 - clamp(this.environment.tunnel ?? 0) * 0.8),
          1.5,
        );
      if (layer === 'train')
        this.fade(
          channel.filter.frequency,
          14000 - clamp(this.environment.tunnel ?? 0) * 11500,
          1.5,
        );
    });
  }
  setVolume = (layer: AudioLayer, volume: number) => {
    this.publish({ volumes: { ...this.snapshot.volumes, [layer]: clamp(volume) } });
    this.updateGains();
    if (volume > 0 && this.snapshot.enabled) void this.start(layer);
  };
  setMaster = (master: number) => {
    this.publish({ master: clamp(master) });
    this.updateGains();
  };
  setMuted = (muted: boolean) => {
    this.publish({ muted });
    this.updateGains();
  };
  setEnvironment = (update: Partial<AudioEnvironment>) => {
    const next = { ...this.environment, ...update };
    if (
      Object.keys(next).every(
        (key) =>
          next[key as keyof AudioEnvironment] === this.environment[key as keyof AudioEnvironment],
      )
    )
      return;
    this.environment = next;
    this.updateGains();
  };
  /** A soft two-note glass tone, connected through master mute and level. */
  chime = (volume = 0.4) => {
    const context = this.context;
    if (!context || !this.masterGain || context.state !== 'running') return;
    [523.25, 659.25].forEach((frequency, i) => {
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      const start = context.currentTime + i * 0.16;
      oscillator.type = 'sine';
      oscillator.frequency.value = frequency;
      gain.gain.setValueAtTime(0, start);
      gain.gain.linearRampToValueAtTime(clamp(volume) * 0.11, start + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 1.8);
      oscillator.connect(gain);
      gain.connect(this.masterGain!);
      oscillator.onended = () => {
        oscillator.disconnect();
        gain.disconnect();
      };
      oscillator.start(start);
      oscillator.stop(start + 1.85);
    });
  };
  suspend = async () => {
    if (this.context?.state === 'running') {
      await this.context.suspend();
      this.publish({ enabled: false });
    }
  };
  dispose = async () => {
    this.generation++;
    this.channels.forEach((channel) => {
      channel.sources.forEach((source) => {
        source.stop();
        source.disconnect();
      });
      channel.shore?.disconnect();
      channel.filter.disconnect();
      channel.gain.disconnect();
    });
    this.channels.clear();
    this.starting.clear();
    this.buffers.clear();
    this.masterGain?.disconnect();
    this.limiter?.disconnect();
    if (this.context) this.context.onstatechange = null;
    if (this.context && this.context.state !== 'closed') await this.context.close();
    this.context = null;
    this.publish({ enabled: false });
  };
}

export const audio = new AmbientMixer();
