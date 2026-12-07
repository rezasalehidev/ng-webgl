import type { PerformanceMetrics } from '../core/types';

const FPS_SMOOTHING = 0.9;

export class PerformanceMonitor {
  private fpsValue = 60;
  private frameTimeMsValue = 16.67;
  private frameCountValue = 0;
  private drawCallsValue = 0;
  private trianglesValue = 0;
  private activeResourcesValue = 0;

  recordFrame(params: {
    readonly deltaSeconds: number;
    readonly drawCalls: number;
    readonly triangles: number;
    readonly activeResources: number;
  }): PerformanceMetrics {
    this.frameCountValue += 1;
    this.drawCallsValue = params.drawCalls;
    this.trianglesValue = params.triangles;
    this.activeResourcesValue = params.activeResources;

    const frameMs = Math.max(0.01, params.deltaSeconds * 1000);
    this.frameTimeMsValue =
      this.frameTimeMsValue * FPS_SMOOTHING + frameMs * (1 - FPS_SMOOTHING);
    const instantFps = params.deltaSeconds > 0 ? Math.min(240, 1 / params.deltaSeconds) : 60;
    this.fpsValue = Math.round(this.fpsValue * FPS_SMOOTHING + instantFps * (1 - FPS_SMOOTHING));

    return this.snapshot();
  }

  snapshot(): PerformanceMetrics {
    return {
      fps: this.fpsValue,
      frameTimeMs: Number(this.frameTimeMsValue.toFixed(2)),
      drawCalls: this.drawCallsValue,
      triangles: this.trianglesValue,
      frameCount: this.frameCountValue,
      activeResources: this.activeResourcesValue,
    };
  }

  reset(): void {
    this.fpsValue = 60;
    this.frameTimeMsValue = 16.67;
    this.frameCountValue = 0;
    this.drawCallsValue = 0;
    this.trianglesValue = 0;
    this.activeResourcesValue = 0;
  }
}
