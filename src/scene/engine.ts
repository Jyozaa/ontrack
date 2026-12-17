import { AssetLibrary } from './assets';
import { Carriage } from './carriage';
import { Atmosphere, environmentTargets } from './atmosphere';
import { drawWeather } from './weather';
import { Scenery } from './scenery';
import { preferences } from '../state/preferences';
import { audio } from '../audio/mixer';
import { trainSpeed } from '../world/generation';
import { displaySize } from './camera';
export interface EngineStats {
  birds: number;
  clock: number;
  fps: number;
  frameMs: number;
  width: number;
  height: number;
  sprites: number;
  chunks: number;
  placements: number;
  position: number;
  speed: number;
  hour: number;
  night: number;
  rain: number;
  wetness: number;
  renderedFrames: number;
  idle: boolean;
  waterMode: string;
  canvasBytes: number;
  cachedCanvases: number;
  paletteCount: number;
  projectedBytes: number;
  projectedCount: number;
  rasterBytes: number;
  rasterCount: number;
}
declare global {
  interface Window {
    __ontrack?: {
      set: typeof preferences.set;
      get: typeof preferences.get;
      stats: () => EngineStats | null;
      time: (seconds: number) => void;
    };
  }
}
export class JourneyEngine {
  private art = new AssetLibrary();
  private scenery = new Scenery(this.art);
  private carriage = new Carriage(this.art);
  private atmosphere = new Atmosphere();
  private canvas = document.createElement('canvas');
  private ctx: CanvasRenderingContext2D;

  private observer: ResizeObserver;
  private unsubscribe: () => void;
  private ready = false;
  private disposed = false;
  private raf = 0;
  private last = 0;
  private elapsed = 0;
  private speed = 0;
  private position = preferences.get().position;
  private savedPosition = this.position;
  private aboard = 0;
  private interval = 0;
  private frames = 0;
  private width = 1;
  private resizePending = false;
  private slowIntervals = 0;
  private balancedLimit = Infinity;
  private idleTimer = 0;
  private renderedFrames = 0;
  private idle = false;
  private lastStats: EngineStats | null = null;
  constructor(
    private host: HTMLElement,
    private onStats: (s: EngineStats) => void,
  ) {
    const ctx = this.canvas.getContext('2d', { alpha: false });
    if (!ctx) throw new Error('Canvas 2D is unavailable.');
    this.ctx = ctx;

    this.canvas.setAttribute('role', 'img');
    this.canvas.setAttribute(
      'aria-label',
      'The alpine countryside seen from a vintage train compartment',
    );
    host.append(this.canvas);
    this.observer = new ResizeObserver(() => this.resize());
    this.observer.observe(host);
    this.unsubscribe = preferences.subscribe(() => {
      const p = preferences.get();
      if (this.savedPosition !== p.position) {
        this.savedPosition = this.position = p.position;
      }
      this.resize();
      this.wake();
    });
    document.addEventListener('visibilitychange', this.visibility);
    window.addEventListener('pagehide', this.save);
    window.addEventListener('resize', this.resized);
    this.canvas.addEventListener('contextlost', this.lost);
    this.resize();
    if (import.meta.env.DEV || import.meta.env.MODE === 'benchmark')
      window.__ontrack = {
        time: (seconds: number) => {
          if (Number.isFinite(seconds) && seconds >= 0) {
            this.elapsed = seconds;
            this.wake();
          }
        },
        get: preferences.get,
        set: preferences.set,
        stats: () => this.lastStats,
      };
  }
  private resized = () => this.resize();
  private resize(wake = true) {
    const w = this.host.clientWidth,
      h = this.host.clientHeight;
    if (!w || !h) return;
    const target = displaySize(
      w,
      h,
      preferences.get().quality === 'balanced'
        ? Math.min(devicePixelRatio, Math.max(1, this.balancedLimit / h))
        : devicePixelRatio,
      this.scenery.waterMode === 'canvas-water' ? 'low' : preferences.get().quality,
    );
    this.width = target.width / target.scale;
    if (target.width === this.canvas.width && target.height === this.canvas.height) return;
    this.canvas.width = target.width;
    this.canvas.height = target.height;
    this.ctx.setTransform(target.scale, 0, 0, target.scale, 0, 0);
    this.ctx.imageSmoothingEnabled = false;
    if (wake) this.wake();
  }
  private wake = () => {
    clearTimeout(this.idleTimer);
    this.idle = false;
    if (this.ready && !this.disposed && !document.hidden) {
      cancelAnimationFrame(this.raf);
      this.raf = requestAnimationFrame(this.frame);
    }
  };
  private settled() {
    const p = preferences.get(),
      a = this.atmosphere,
      target = environmentTargets(a.hour, p.weather);
    let diff = Math.abs(a.hour - p.hour);
    diff = Math.min(diff, 24 - diff);
    return (
      p.reducedMotion &&
      this.speed === 0 &&
      p.speed === 0 &&
      p.timeMode === 'fixed' &&
      diff < 0.0001 &&
      Math.abs(a.morning - target.morning) < 0.0001 &&
      Math.abs(a.golden - target.golden) < 0.0001 &&
      Math.abs(a.rain - target.rain) < 0.0001 &&
      Math.abs(a.cloud - target.cloud) < 0.0001 &&
      Math.abs(a.fogAmount - target.fog) < 0.0001 &&
      Math.abs(a.night - target.night) < 0.0001 &&
      Math.abs(a.wetness - a.rain) < 0.0001
    );
  }
  private rest = () => {
    if (this.disposed || document.hidden) return;
    this.idle = true;
    this.aboard += 1;
    if (this.aboard >= 10) this.save();
    if (this.lastStats && !this.lastStats.idle) {
      this.lastStats = { ...this.lastStats, idle: true, fps: 0 };
      this.onStats(this.lastStats);
    }
    this.idleTimer = window.setTimeout(this.rest, 1000);
  };

  async start(progress: (n: number) => void) {
    await this.art.load(progress);
    if (this.disposed) return;
    this.atmosphere.hour = preferences.get().hour;
    this.atmosphere.update(preferences.get(), 500, 0);
    this.ready = true;
    this.visibility();
  }
  private lost = (event: Event) => {
    event.preventDefault();
    this.save();
    this.ready = false;
    cancelAnimationFrame(this.raf);
    this.host.dispatchEvent(
      new CustomEvent('journey-error', {
        detail: 'The drawing surface was interrupted. Reload the carriage to continue.',
      }),
    );
  };
  private save = () => {
    this.savedPosition = this.position;
    preferences.progress(this.position, this.aboard);
    preferences.save();
    this.aboard = 0;
  };
  private visibility = () => {
    cancelAnimationFrame(this.raf);
    clearTimeout(this.idleTimer);
    this.last = 0;
    if (document.hidden) {
      if (this.ready) this.save();
      return;
    }
    if (this.ready && !this.disposed) this.raf = requestAnimationFrame(this.frame);
  };
  private frame = (now: number) => {
    if (document.hidden || this.disposed || !this.ready) return;
    if (this.resizePending) {
      this.resizePending = false;
      this.resize(false);
    }
    const raw = this.last ? (now - this.last) / 1000 : 1 / 60;
    const dt = Math.min(0.1, raw);
    const p = preferences.get();
    this.last = now;
    this.elapsed += dt;
    this.aboard += raw;
    this.speed = trainSpeed(this.speed, p.speed, dt);
    this.position += this.speed * dt;
    this.atmosphere.update(p, dt, this.elapsed);
    this.scenery.draw(
      this.ctx,
      this.width,
      this.position,
      p.seed,
      this.elapsed,
      this.atmosphere,
      !p.reducedMotion,
    );
    const sway =
      p.carriageMotion && !p.reducedMotion && this.speed > 0
        ? (Math.sin(this.elapsed * 0.76) + 0.22 * Math.sin(this.elapsed * 1.8)) *
          Math.min(1.05, this.speed / 8)
        : 0;
    if (this.atmosphere.rain > 0.025 || this.atmosphere.wetness > 0.025) {
      this.ctx.save();
      this.carriage.clipWindow(this.ctx, sway);
      drawWeather(
        this.ctx,
        this.width,
        p.reducedMotion ? 0 : this.elapsed,
        p.seed,
        this.atmosphere,
        !p.reducedMotion,
        p.windowOpen,
      );
      this.ctx.restore();
    }
    // Cloud cover mutes the daylight on the sill and upholstery.
    const { cloud, night } = this.atmosphere;
    const shade = night + (1 - night) * Math.max(0, cloud - 0.12) * 0.34;
    this.carriage.draw(
      this.ctx,
      this.width,
      shade,
      p.readingLight,
      sway,
      p.windowOpen,
      p.reducedMotion ? 0 : this.elapsed,
      this.atmosphere.golden * (1 - cloud),
      this.atmosphere.morning * (1 - cloud),
      this.position,
    );

    this.renderedFrames++;
    this.frames++;
    this.interval += raw;
    if (this.interval >= 1 || this.lastStats === null || this.settled()) {
      const a = this.atmosphere;
      this.lastStats = {
        birds: this.scenery.birdCount,
        clock: this.elapsed,
        canvasBytes: this.scenery.canvasBytes + this.art.paletteBytes,
        cachedCanvases: this.scenery.cachedCanvases,
        paletteCount: this.art.paletteCount,
        projectedBytes: this.art.projectedMemory,
        projectedCount: this.art.projectedCount,
        rasterBytes: this.art.rasterMemory,
        rasterCount: this.art.rasterCount,
        renderedFrames: this.renderedFrames,
        idle: this.idle,
        waterMode: this.scenery.waterMode,
        width: this.canvas.width,
        height: this.canvas.height,
        sprites: this.art.size,
        chunks: this.scenery.chunks,
        placements: this.scenery.placements,
        position: this.position,
        speed: this.speed,
        night: a.night,
        rain: a.rain,
        hour: a.hour,
        wetness: a.wetness,
        fps: Math.round(this.frames / this.interval),
        frameMs: +((1000 * this.interval) / this.frames).toFixed(2),
      };
      // On slower compositors at Retina sizes the full landscape copy into
      // WebGL can dominate a frame. Step down once, retaining two samples per
      // painted pixel. High quality always keeps the chosen display ratio.
      if (
        p.quality === 'balanced' &&
        this.canvas.height > 1350 &&
        this.interval >= 1 &&
        !p.reducedMotion
      ) {
        this.slowIntervals = this.lastStats.frameMs > 31 ? this.slowIntervals + 1 : 0;
        if (this.slowIntervals === 3) {
          this.balancedLimit = 1200;
          this.resizePending = true;
        }
      }
      this.onStats(this.lastStats);
      this.frames = 0;
      this.interval = 0;
      audio.setEnvironment({
        speed: this.speed / 20,
        lake: this.scenery.waterExposure,
        birds: this.scenery.birdCount,
        night: a.night,
        rain: a.rain,
        windowOpen: p.windowOpen,
      });
    }
    if (this.aboard >= 10) this.save();
    if (this.settled()) {
      this.last = 0;
      this.idle = true;
      this.idleTimer = window.setTimeout(this.rest, 1000);
    } else this.raf = requestAnimationFrame(this.frame);
  };
  async postcard() {
    const blob = await new Promise<Blob | null>((resolve) =>
      this.canvas.toBlob(resolve, 'image/png'),
    );
    if (!blob) throw new Error('Could not save the postcard.');
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'ontrack-alpine-' + new Date().toISOString().slice(0, 10) + '.png';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    clearTimeout(this.idleTimer);
    if (this.ready) this.save();
    this.unsubscribe();
    this.observer.disconnect();
    document.removeEventListener('visibilitychange', this.visibility);
    window.removeEventListener('pagehide', this.save);
    window.removeEventListener('resize', this.resized);
    this.canvas.removeEventListener('contextlost', this.lost);
    this.art.dispose();
    this.scenery.dispose();
    this.carriage.dispose();
    this.canvas.remove();
    this.canvas.width = 1;
    if (import.meta.env.DEV || import.meta.env.MODE === 'benchmark') delete window.__ontrack;
  }
}
