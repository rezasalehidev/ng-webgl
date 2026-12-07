import type { FrameContext, RenderMode } from '../core/types';
import type { WebGLRenderer } from '../core/renderer';
import { PerformanceMonitor } from './metrics';

export type FrameTickCallback = (frame: FrameContext) => void;

export interface RenderLoopOptions {
  readonly mode?: RenderMode;
  readonly maxDeltaSec?: number;
  readonly onFrame?: FrameTickCallback;
}

const DEFAULT_MAX_DELTA_SEC = 0.1;

function getNowMs(): number {
  return typeof globalThis.performance !== 'undefined' ? globalThis.performance.now() : Date.now();
}

/**
 * Manages continuous or on-demand `requestAnimationFrame` loops with Pause/Resume,
 * clamped delta time, elapsed time, and smoothed FPS / draw call telemetry.
 */
export class RenderLoop {
  readonly metrics = new PerformanceMonitor();

  private modeValue: RenderMode;
  private readonly maxDeltaSec: number;
  private onFrameHandler?: FrameTickCallback;

  private running = false;
  private paused = false;
  private dirty = true;
  private rafId: number | null = null;
  private lastTimeMs = 0;
  private elapsedSeconds = 0;
  private frameCounter = 0;

  constructor(
    private readonly renderer: WebGLRenderer,
    options: RenderLoopOptions = {},
  ) {
    this.modeValue = options.mode ?? 'continuous';
    this.maxDeltaSec = Math.max(0.016, options.maxDeltaSec ?? DEFAULT_MAX_DELTA_SEC);
    this.onFrameHandler = options.onFrame;
  }

  get mode(): RenderMode {
    return this.modeValue;
  }

  get isRunning(): boolean {
    return this.running;
  }

  get isPaused(): boolean {
    return this.paused;
  }

  setMode(mode: RenderMode): void {
    this.modeValue = mode;
    if (mode === 'on-demand') {
      this.dirty = true;
    }
    if (this.running && !this.paused && mode === 'continuous' && this.rafId === null) {
      this.scheduleNextTick();
    }
  }

  setFrameCallback(cb: FrameTickCallback | undefined): void {
    this.onFrameHandler = cb;
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    this.paused = false;
    this.lastTimeMs = getNowMs();
    this.dirty = true;
    this.scheduleNextTick();
  }

  stop(): void {
    this.running = false;
    this.cancelScheduledTick();
  }

  pause(): void {
    if (this.paused) return;
    this.paused = true;
    this.cancelScheduledTick();
  }

  resume(): void {
    if (!this.paused) return;
    this.paused = false;
    this.lastTimeMs = getNowMs();
    if (this.running) {
      this.dirty = true;
      this.scheduleNextTick();
    }
  }

  requestRender(): void {
    this.dirty = true;
    if (!this.running) {
      this.stepOnce();
      return;
    }
    if (!this.paused && this.rafId === null) {
      this.scheduleNextTick();
    }
  }

  stepOnce(overrideDeltaSec?: number): FrameContext | null {
    if (this.renderer.isContextLost) return null;

    const nowMs = getNowMs();
    const rawDelta =
      overrideDeltaSec ?? (this.lastTimeMs > 0 ? (nowMs - this.lastTimeMs) / 1000 : 1 / 60);
    const deltaTime = Math.min(this.maxDeltaSec, Math.max(0.0001, rawDelta));
    this.lastTimeMs = nowMs;
    this.elapsedSeconds += deltaTime;
    this.frameCounter += 1;
    this.dirty = false;

    const frameCtx: FrameContext = {
      frame: this.frameCounter,
      elapsedTime: this.elapsedSeconds,
      deltaTime,
      width: this.renderer.width,
      height: this.renderer.height,
      dpr: this.renderer.dpr,
    };

    this.onFrameHandler?.(frameCtx);

    const stats = this.renderer.lastFrameStats;
    this.metrics.recordFrame({
      deltaSeconds: deltaTime,
      drawCalls: stats.drawCalls,
      triangles: stats.triangles,
      activeResources: this.renderer.resources.activeCount,
    });

    return frameCtx;
  }

  private scheduleNextTick(): void {
    if (typeof globalThis.requestAnimationFrame !== 'function') return;
    if (this.rafId !== null) return;

    this.rafId = globalThis.requestAnimationFrame(() => {
      this.rafId = null;
      if (!this.running || this.paused) return;

      if (this.modeValue === 'continuous' || this.dirty) {
        this.stepOnce();
      }
      if (this.modeValue === 'continuous') {
        this.scheduleNextTick();
      }
    });
  }

  private cancelScheduledTick(): void {
    if (this.rafId !== null && typeof globalThis.cancelAnimationFrame === 'function') {
      globalThis.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }
}
