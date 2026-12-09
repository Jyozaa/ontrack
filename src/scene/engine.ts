import * as THREE from 'three';
import { AssetLibrary } from './assets';
import { Carriage } from './carriage';
import { Atmosphere } from './atmosphere';
import { WeatherEffects } from './weather';
import { Scenery } from './scenery';
import { preferences } from '../state/preferences';
import { audio } from '../audio/mixer';
import { BIOME_NAMES, regionAt, tunnelAmount } from '../world/generation';
export interface EngineStats {
  fps: number;
  frameMs: number;
  drawCalls: number;
  triangles: number;
  geometries: number;
  textures: number;
  chunks: number;
  placements: number;
  position: number;
  biome: string;
  dpr: number;
  hour: number;
  rain: number;
  night: number;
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
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(48, 1, 0.5, 1800);
  readonly library = new AssetLibrary();
  readonly atmosphere: Atmosphere;
  readonly carriage: Carriage;
  readonly weather: WeatherEffects;
  scenery: Scenery | null = null;
  private stopped = false;
  private raf = 0;
  private resizeObserver: ResizeObserver;
  private last = 0;
  private elapsed = 0;
  private saveTime = 0;
  private frames: number[] = [];
  private updateTime = 0;
  private position = preferences.get().position;
  private speed = 0;
  private lastPreferencePosition = this.position;
  private unsubscribe: () => void;
  private debug = false;
  private slowFrames = 0;
  private quality = '';
  private pixelRatio = 1;
  private width = 0;
  private height = 0;
  private hidden = document.hidden;
  private ready = false;
  private lastStats: EngineStats | null = null;
  constructor(
    private host: HTMLElement,
    private onStats: (s: EngineStats) => void,
  ) {
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.autoClear = false;
    this.renderer.domElement.setAttribute(
      'aria-label',
      'A view of the countryside from a train window',
    );
    this.renderer.domElement.setAttribute('role', 'img');
    host.appendChild(this.renderer.domElement);
    this.camera.position.set(0, 6.5, 4);
    this.camera.lookAt(0, 6.2, -200);
    this.atmosphere = new Atmosphere(this.scene);
    this.carriage = new Carriage(1);
    this.weather = new WeatherEffects(this.scene, this.carriage.scene);
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(host);
    this.unsubscribe = preferences.subscribe(() => {
      const p = preferences.get();
      if (p.position !== this.lastPreferencePosition) {
        this.position = p.position;
        this.lastPreferencePosition = p.position;
      }
      this.resize();
    });
    this.resize();
    document.addEventListener('visibilitychange', this.visibility);
    window.addEventListener('pagehide', this.save);
    this.renderer.domElement.addEventListener('webglcontextlost', this.contextLost);
    if (import.meta.env.DEV)
      window.__ontrack = {
        set: preferences.set,
        get: preferences.get,
        stats: () => this.lastStats,
      };
  }
  private contextLost = (event: Event) => {
    event.preventDefault();
    this.host.dispatchEvent(
      new CustomEvent('journey-error', {
        detail: 'The graphics context was interrupted. Reload the carriage to continue.',
      }),
    );
    this.pause();
  };
  private save = () => {
    preferences.progress(this.position, 0);
    preferences.save();
  };
  private visibility = () => {
    this.hidden = document.hidden;
    if (this.hidden) {
      this.save();
      cancelAnimationFrame(this.raf);
    } else {
      this.last = 0;
      if (this.ready && !this.stopped) {
        cancelAnimationFrame(this.raf);
        this.raf = requestAnimationFrame(this.frame);
      }
    }
  };
  async start(onProgress: (p: number) => void) {
    await this.library.load(onProgress);
    if (this.stopped) return;
    this.scenery = new Scenery(this.library, this.scene, preferences.get().seed);
    this.scenery.update(
      this.position,
      preferences.get().seed,
      0,
      0,
      preferences.get(),
      0,
      0,
      false,
    );
    this.atmosphere.hour = preferences.get().hour;
    this.atmosphere.update(preferences.get(), 100, 0);
    await this.renderer.compileAsync(this.scene, this.camera);
    if (this.stopped) return;
    this.ready = true;
    if (!this.hidden) {
      cancelAnimationFrame(this.raf);
      this.frame(performance.now());
    }
  }
  private resize() {
    const { clientWidth: w, clientHeight: h } = this.host;
    if (!w || !h) return;
    const p = preferences.get();
    if (p.quality !== this.quality) {
      this.quality = p.quality;
      this.pixelRatio = Math.min(
        devicePixelRatio,
        p.quality === 'high' ? 1.75 : p.quality === 'balanced' ? 1.3 : 0.85,
      );
      this.renderer.shadowMap.enabled = p.quality !== 'low';
      this.renderer.setPixelRatio(this.pixelRatio);
    }
    if (w === this.width && h === this.height) return;
    this.width = w;
    this.height = h;
    this.renderer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.carriage.resize(w / h);
    this.weather.resize(w / h);
  }
  private frame = (now: number) => {
    if (this.stopped || this.hidden || !this.ready) return;
    const rawDt = this.last ? (now - this.last) / 1000 : 1 / 60;
    const dt = Math.min(0.08, rawDt);
    this.last = now;
    this.elapsed += dt;
    const p = preferences.get();
    this.speed = THREE.MathUtils.damp(this.speed, p.speed, 0.5, dt);
    this.position += this.speed * dt;
    this.atmosphere.update(p, dt, this.elapsed);
    this.scenery?.update(
      this.position,
      p.seed,
      this.elapsed,
      dt,
      p,
      this.atmosphere.night,
      this.atmosphere.rain,
      this.debug,
    );
    const tunnel = tunnelAmount(this.position);
    this.weather.update(
      this.elapsed,
      this.atmosphere.rain * (1 - tunnel),
      this.atmosphere.wetness,
      this.atmosphere.night,
      this.speed,
      p.reducedMotion,
    );
    this.carriage.update(
      Math.max(this.atmosphere.night, tunnel * 0.82),
      p.readingLight,
      p.windowOpen,
      this.elapsed,
      p.carriageMotion && !p.reducedMotion,
    );
    this.draw();
    this.frames.push(rawDt * 1000);
    if (this.frames.length > 120) this.frames.shift();
    this.saveTime += rawDt;
    this.updateTime += rawDt;
    if (this.saveTime > 10) {
      preferences.progress(this.position, this.saveTime);
      this.lastPreferencePosition = this.position;
      preferences.save();
      this.saveTime = 0;
    }
    if (this.updateTime > 1) {
      this.updateTime = 0;
      const avg = this.frames.reduce((a, b) => a + b, 0) / this.frames.length;
      const s = this.scenery?.stats();
      this.lastStats = {
        fps: Math.round(1000 / avg),
        frameMs: Number(avg.toFixed(2)),
        drawCalls: this.renderer.info.render.calls,
        triangles: this.renderer.info.render.triangles,
        geometries: this.renderer.info.memory.geometries,
        textures: this.renderer.info.memory.textures,
        chunks: s?.chunks ?? 0,
        placements: s?.placements ?? 0,
        position: this.position,
        biome: BIOME_NAMES[regionAt(this.position)],
        dpr: this.pixelRatio,
        hour: this.atmosphere.hour,
        rain: this.atmosphere.rain,
        night: this.atmosphere.night,
        wetness: this.atmosphere.wetness,
      };
      if (import.meta.env.DEV) this.host.dataset.metrics = JSON.stringify(this.lastStats);
      this.onStats(this.lastStats);
      if (avg > 32) {
        this.slowFrames++;
        if (this.slowFrames > 8 && this.pixelRatio > 0.76) {
          this.pixelRatio = Math.max(0.75, this.pixelRatio - 0.15);
          this.renderer.setPixelRatio(this.pixelRatio);
          this.slowFrames = 0;
        }
      } else this.slowFrames = 0;
      audio.setEnvironment({
        speed: this.speed / 20,
        rain: this.atmosphere.rain,
        night: this.atmosphere.night,
        windowOpen: p.windowOpen,
        tunnel,
      });
    }
    this.raf = requestAnimationFrame(this.frame);
  };
  private draw() {
    this.renderer.info.autoReset = false;
    this.renderer.info.reset();
    this.renderer.clear();
    this.renderer.render(this.scene, this.camera);
    this.renderer.clearDepth();
    this.renderer.render(this.carriage.scene, this.carriage.camera);
  }
  setDebug(value: boolean) {
    this.debug = value;
  }
  stats() {
    return this.lastStats;
  }
  async postcard() {
    this.draw();
    const blob = await new Promise<Blob | null>((resolve) =>
      this.renderer.domElement.toBlob(resolve, 'image/png'),
    );
    if (!blob) throw Error('The postcard could not be saved.');
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ontrack-${regionAt(this.position)}-${new Date().toISOString().slice(0, 10)}.png`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }
  pause() {
    cancelAnimationFrame(this.raf);
    this.stopped = true;
  }
  dispose() {
    if (import.meta.env.DEV) delete window.__ontrack;
    this.pause();
    this.save();
    this.unsubscribe();
    this.resizeObserver.disconnect();
    document.removeEventListener('visibilitychange', this.visibility);
    window.removeEventListener('pagehide', this.save);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.contextLost);
    this.scenery?.dispose();
    this.library.dispose();
    this.atmosphere.dispose();
    this.carriage.dispose();
    this.weather.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
