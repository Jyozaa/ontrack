import { AssetLibrary } from './assets';
import { Carriage } from './carriage';
import { Atmosphere } from './atmosphere';
import { drawWeather } from './weather';
import { Scenery } from './scenery';
import { preferences } from '../state/preferences';
import { audio } from '../audio/mixer';
import { HEIGHT, trainSpeed } from '../world/generation';
export interface EngineStats {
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
}
declare global {
  interface Window {
    __ontrack?: {
      set: typeof preferences.set;
      get: typeof preferences.get;
      stats: () => EngineStats | null;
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
  private lastStats: EngineStats | null = null;
  constructor(
    private host: HTMLElement,
    private onStats: (s: EngineStats) => void,
  ) {
    const ctx = this.canvas.getContext('2d', { alpha: false });
    if (!ctx) throw new Error('Canvas 2D is unavailable.');
    this.ctx = ctx;
    this.canvas.setAttribute('role', 'img');
    this.canvas.setAttribute('aria-label', 'An alpine lake seen from a train window');
    host.append(this.canvas);
    this.observer = new ResizeObserver(() => this.resize());
    this.observer.observe(host);
    this.unsubscribe = preferences.subscribe(() => {
      const p = preferences.get();
      if (this.savedPosition !== p.position) {
        this.savedPosition = this.position = p.position;
      }
      this.resize();
    });
    document.addEventListener('visibilitychange', this.visibility);
    window.addEventListener('pagehide', this.save);
    this.canvas.addEventListener('contextlost', this.lost);
    this.resize();
    if (import.meta.env.DEV)
      window.__ontrack = {
        get: preferences.get,
        set: preferences.set,
        stats: () => this.lastStats,
      };
  }
  private resize() {
    const w = this.host.clientWidth,
      h = this.host.clientHeight;
    if (!w || !h) return;
    this.width = Math.min(3000, Math.max(1, Math.round((w / h) * HEIGHT)));
    const quality = preferences.get().quality;
    const scale = quality === 'high' ? 1.3 : quality === 'low' ? 0.85 : 1;
    const bw = Math.round(this.width * scale),
      bh = Math.round(HEIGHT * scale);
    if (bw === this.canvas.width && bh === this.canvas.height) return;
    this.canvas.width = bw;
    this.canvas.height = bh;
    this.ctx.setTransform(bw / this.width, 0, 0, bh / HEIGHT, 0, 0);
    this.ctx.imageSmoothingEnabled = false;
  }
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
    this.last = 0;
    if (document.hidden) {
      if (this.ready) this.save();
      return;
    }
    if (this.ready && !this.disposed) this.raf = requestAnimationFrame(this.frame);
  };
  private frame = (now: number) => {
    if (document.hidden || this.disposed || !this.ready) return;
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
    drawWeather(
      this.ctx,
      this.width,
      this.elapsed,
      p.seed,
      this.atmosphere,
      !p.reducedMotion,
      p.windowOpen,
    );
    const sway =
      p.carriageMotion && !p.reducedMotion && this.speed > 0
        ? Math.round(Math.sin(this.elapsed * 0.76) * Math.min(1, this.speed / 8))
        : 0;
    this.carriage.draw(
      this.ctx,
      this.width,
      this.atmosphere.night,
      p.readingLight,
      sway,
      p.windowOpen,
    );
    this.frames++;
    this.interval += raw;
    if (this.interval >= 1) {
      const a = this.atmosphere;
      this.lastStats = {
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
      this.onStats(this.lastStats);
      this.frames = 0;
      this.interval = 0;
      audio.setEnvironment({
        speed: this.speed / 20,
        night: a.night,
        rain: a.rain,
        windowOpen: p.windowOpen,
      });
    }
    if (this.aboard >= 10) this.save();
    this.raf = requestAnimationFrame(this.frame);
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
    if (this.ready) this.save();
    this.unsubscribe();
    this.observer.disconnect();
    document.removeEventListener('visibilitychange', this.visibility);
    window.removeEventListener('pagehide', this.save);
    this.canvas.removeEventListener('contextlost', this.lost);
    this.art.dispose();
    this.scenery.dispose();
    this.carriage.dispose();
    this.canvas.remove();
    this.canvas.width = 1;
    if (import.meta.env.DEV) delete window.__ontrack;
  }
}
