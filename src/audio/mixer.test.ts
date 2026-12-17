import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AmbientMixer, environmentalGain } from './mixer';
import { seamless, synthesize } from './synthesis';

class Parameter {
  value = 0;
  setTargetAtTime(v: number) {
    this.value = v;
  }
  setValueAtTime(v: number) {
    this.value = v;
  }
  linearRampToValueAtTime(v: number) {
    this.value = v;
  }
  exponentialRampToValueAtTime(v: number) {
    this.value = v;
  }
  cancelScheduledValues() {}
  cancelAndHoldAtTime() {}
}
class Node {
  gain = new Parameter();
  frequency = new Parameter();
  Q = new Parameter();
  threshold = new Parameter();
  knee = new Parameter();
  ratio = new Parameter();
  onended: (() => void) | null = null;
  buffer: unknown;
  loop = false;
  type = '';
  stopped = false;
  connect() {}
  disconnect() {}
  start() {}
  stop() {
    this.stopped = true;
  }
}
class Context {
  static instances: Context[] = [];
  state = 'suspended';
  sampleRate = 100;
  currentTime = 0;
  destination = new Node();
  onstatechange: (() => void) | null = null;
  sources: Node[] = [];
  gains: Node[] = [];
  constructor() {
    Context.instances.push(this);
  }
  resume = vi.fn(async () => {
    this.state = 'running';
    this.onstatechange?.();
  });
  suspend = vi.fn(async () => {
    this.state = 'suspended';
    this.onstatechange?.();
  });
  close = vi.fn(async () => {
    this.state = 'closed';
    this.onstatechange?.();
  });
  decodeAudioData = vi.fn(async () => this.createBuffer());
  createGain() {
    const gain = new Node();
    this.gains.push(gain);
    return gain;
  }
  createDynamicsCompressor() {
    return new Node();
  }
  createBiquadFilter() {
    return new Node();
  }
  createBufferSource() {
    const source = new Node();
    this.sources.push(source);
    return source;
  }
  createOscillator() {
    return new Node();
  }
  createBuffer() {
    return { copyToChannel() {}, duration: 12 };
  }
}

beforeEach(() => {
  const storage = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => storage.set(key, value),
  });
  vi.stubGlobal('AudioContext', Context);
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(8) })),
  );
  Context.instances = [];
});

describe('independent ambient mixer', () => {
  it('does not create contexts or fetch on construction or slider edits', () => {
    const mixer = new AmbientMixer();
    mixer.setVolume('train', 0.9);
    expect(Context.instances).toHaveLength(0);
    expect(fetch).not.toHaveBeenCalled();
  });
  it('deduplicates concurrent activation and decoded buffers', async () => {
    const mixer = new AmbientMixer();
    const one = mixer.enable();
    const two = mixer.enable();
    expect(one).toBe(two);
    expect(await one).toBe(true);
    expect(Context.instances).toHaveLength(1);
    expect(fetch).toHaveBeenCalledTimes(2);
    await mixer.enable();
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(Context.instances[0].sources).toHaveLength(6); // two recordings, wheels, rain, wind, water
    await mixer.dispose();
  });
  it('retains independent layer preferences and clamps input', async () => {
    const mixer = new AmbientMixer();
    mixer.setVolume('train', 0.9);
    mixer.setVolume('nature', 0.25);
    mixer.setVolume('typing', 2);
    mixer.setMaster(-1);
    mixer.setMuted(true);
    const restored = new AmbientMixer().getSnapshot();
    expect(restored.volumes.train).toBe(0.9);
    expect(restored.volumes.nature).toBe(0.25);
    expect(restored.volumes.typing).toBe(1);
    expect(restored.master).toBe(0);
    expect(restored.muted).toBe(true);
    expect(restored.enabled).toBe(false);
  });
  it('retries failed decoding without disabling healthy layers', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({ ok: false })),
    );
    const mixer = new AmbientMixer();
    await mixer.enable();
    expect(mixer.getSnapshot().error).toMatch('Could not load');
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(8) })),
    );
    expect(await mixer.enable()).toBe(true);
    expect(mixer.getSnapshot().error).toBe(null);
    expect(fetch).toHaveBeenCalledTimes(2);
    await mixer.dispose();
  });
  it('does not start stale decoded sources after disposal', async () => {
    let finish: (() => void) | undefined;
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        await new Promise<void>((resolve) => {
          finish = resolve;
        });
        return { ok: true, arrayBuffer: async () => new ArrayBuffer(8) };
      }),
    );
    const mixer = new AmbientMixer();
    mixer.setVolume('nature', 0);
    mixer.setVolume('rain', 0);
    mixer.setVolume('wind', 0);
    const pending = mixer.enable();
    await Promise.resolve();
    await mixer.dispose();
    finish?.();
    await pending;
    expect(Context.instances[0].sources).toHaveLength(0);
    expect(mixer.getSnapshot().enabled).toBe(false);
  });
  it('survives malformed saved preferences and suspended contexts', async () => {
    localStorage.setItem('ontrack.audio.v1', 'null');
    const mixer = new AmbientMixer();
    await mixer.enable();
    await mixer.suspend();
    expect(mixer.getSnapshot().enabled).toBe(false);
    await mixer.enable();
    expect(mixer.getSnapshot().enabled).toBe(true);
    await mixer.dispose();
    expect(Context.instances[0].sources.every((source) => source.stopped)).toBe(true);
  });
});

describe('coherent environment and seamless synthesis', () => {
  it('quietens train when stopped and birds at night or in rain', () => {
    const day = { speed: 1, rain: 0, night: 0, windowOpen: true };
    expect(environmentalGain('train', { ...day, speed: 0 })).toBe(0);
    expect(environmentalGain('nature', { ...day, night: 1 })).toBeLessThan(0.1);
    expect(environmentalGain('nature', { ...day, rain: 1 })).toBeLessThan(
      environmentalGain('nature', day),
    );
    expect(environmentalGain('rain', { ...day, rain: 0 })).toBe(0);
    expect(environmentalGain('rain', { ...day, rain: 1 })).toBe(1);
  });
  it('fades water with the lake and responds to wildlife and wind without adding sources', async () => {
    const day = { speed: 0.5, rain: 0, night: 0, windowOpen: true };
    expect(environmentalGain('nature', { ...day, birds: 4 })).toBeGreaterThan(
      environmentalGain('nature', { ...day, birds: 0 }),
    );
    expect(environmentalGain('wind', { ...day, rain: 1 })).toBeGreaterThan(
      environmentalGain('wind', day),
    );
    const mixer = new AmbientMixer();
    await mixer.enable();
    const context = Context.instances[0];
    const initial = context.gains.map((node) => node.gain.value);
    mixer.setEnvironment({ lake: 1 });
    const raised = context.gains.filter((node, i) => node.gain.value > initial[i]);
    expect(raised).toHaveLength(1);
    mixer.setEnvironment({ lake: 0 });
    expect(raised[0].gain.value).toBe(0);
    mixer.setEnvironment({ lake: 0.5 });
    expect(raised[0].gain.value).toBeGreaterThan(0);
    expect(context.sources).toHaveLength(6);
    mixer.setMuted(true);
    expect(context.gains[0].gain.value).toBe(0);
    await mixer.dispose();
    expect(context.sources.every((source) => source.stopped)).toBe(true);
  });
  it('produces deterministic, finite and bounded sound textures', () => {
    for (const kind of [
      'rain',
      'water',
      'wind',
      'cafe',
      'typing',
      'fireplace',
      'wheels',
    ] as const) {
      const first = synthesize(kind, 100, 0);
      const second = synthesize(kind, 100, 0);
      expect(first).toEqual(second);
      expect(first.every((v) => Number.isFinite(v) && Math.abs(v) <= 1)).toBe(true);
    }
    expect(seamless(new Float32Array(300), 100)).toHaveLength(200);
  });
});
