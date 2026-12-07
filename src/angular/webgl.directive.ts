import { isPlatformBrowser } from '@angular/common';
import {
  DestroyRef,
  Directive,
  ElementRef,
  NgZone,
  PLATFORM_ID,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import type { WebGLRenderer } from '../core/renderer';
import type {
  FrameContext,
  GPUCapabilities,
  PerformanceMetrics,
  PowerPreference,
  RenderMode,
  ResourceInspectionReport,
  WebGLVersionPreference,
} from '../core/types';
import type { RenderLoop } from '../rendering/render-loop';
import { initializeAngularWebGL } from './renderer-controller';
import { DEFAULT_NG_WEBGL_CONFIG, NG_WEBGL_CONFIG } from './tokens';
import { NgWebGLService } from './webgl.service';

@Directive({
  selector: 'canvas[ngWebgl]',
  exportAs: 'ngWebgl',
  standalone: true,
})
export class NgWebglDirective {
  private readonly elementRef = inject<ElementRef<HTMLCanvasElement>>(ElementRef);
  private readonly destroyRef = inject(DestroyRef);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly ngZone = inject(NgZone, { optional: true });
  private readonly globalConfig = inject(NG_WEBGL_CONFIG, { optional: true });
  private readonly webglService = inject(NgWebGLService, { optional: true });
  private readonly isBrowser = isPlatformBrowser(this.platformId);

  readonly contextId = input<string | undefined>(undefined);
  readonly webglVersion = input<WebGLVersionPreference | undefined>(undefined);
  readonly antialias = input<boolean | undefined>(undefined);
  readonly alpha = input<boolean | undefined>(undefined);
  readonly depth = input<boolean | undefined>(undefined);
  readonly stencil = input<boolean | undefined>(undefined);
  readonly preserveDrawingBuffer = input<boolean>(false);
  readonly powerPreference = input<PowerPreference | undefined>(undefined);
  readonly maxDpr = input<number | undefined>(undefined);
  readonly renderMode = input<RenderMode | undefined>(undefined);
  readonly autoResize = input<boolean>(true);
  readonly paused = input<boolean>(false);
  readonly debug = input<boolean | undefined>(undefined);
  readonly clearColor = input<readonly [number, number, number, number] | undefined>(undefined);

  readonly ready = output<WebGLRenderer>();
  readonly frame = output<FrameContext>();
  readonly resized = output<{ readonly width: number; readonly height: number; readonly dpr: number }>();
  readonly contextLost = output<void>();
  readonly contextRestored = output<WebGLRenderer>();
  readonly webglError = output<Error>();

  readonly isReady = signal<boolean>(false);
  readonly isPaused = signal<boolean>(false);
  readonly isContextLost = signal<boolean>(false);
  readonly capabilities = signal<GPUCapabilities | null>(null);
  readonly metrics = signal<PerformanceMetrics>({
    fps: 0,
    frameTimeMs: 0,
    drawCalls: 0,
    triangles: 0,
    frameCount: 0,
    activeResources: 0,
  });
  readonly fps = computed(() => this.metrics().fps);

  private rendererRef: WebGLRenderer | null = null;
  private loopRef: RenderLoop | null = null;
  private registeredId: string | null = null;

  constructor() {
    effect(() => {
      const mode =
        this.renderMode() ?? this.globalConfig?.renderMode ?? DEFAULT_NG_WEBGL_CONFIG.renderMode;
      this.loopRef?.setMode(mode);
    });

    effect(() => {
      if (this.paused()) {
        this.pause();
      } else if (this.isReady() && this.isPaused()) {
        this.resume();
      }
    });

    if (this.isBrowser) {
      afterNextRender(() => {
        this.initializeOnCanvas(this.elementRef.nativeElement);
      });
    }

    this.destroyRef.onDestroy(() => {
      this.dispose();
    });
  }

  getRenderer(): WebGLRenderer | null {
    return this.rendererRef;
  }

  getRenderLoop(): RenderLoop | null {
    return this.loopRef;
  }

  pause(): void {
    this.isPaused.set(true);
    this.loopRef?.pause();
  }

  resume(): void {
    this.isPaused.set(false);
    this.loopRef?.resume();
  }

  requestRender(): void {
    this.loopRef?.requestRender();
  }

  inspectResources(): ResourceInspectionReport | null {
    return this.rendererRef?.inspectResources() ?? null;
  }

  initializeOnCanvas(canvas: HTMLCanvasElement): WebGLRenderer | null {
    if (!this.isBrowser || this.rendererRef) return this.rendererRef;

    try {
      const ctrl = initializeAngularWebGL({
        canvas,
        contextId: this.contextId(),
        idPrefix: 'ng-webgl',
        globalConfig: this.globalConfig,
        ngZone: this.ngZone,
        service: this.webglService,
        webglVersion: this.webglVersion(),
        antialias: this.antialias(),
        alpha: this.alpha(),
        depth: this.depth(),
        stencil: this.stencil(),
        preserveDrawingBuffer: this.preserveDrawingBuffer(),
        powerPreference: this.powerPreference(),
        maxDpr: this.maxDpr(),
        renderMode: this.renderMode(),
        autoResize: this.autoResize(),
        paused: this.paused(),
        debug: this.debug(),
        clearColor: this.clearColor(),
        onReadyState: (renderer, caps, id) => {
          this.rendererRef = renderer;
          this.registeredId = id;
          this.capabilities.set(caps);
          this.isPaused.set(this.paused());
          this.isReady.set(true);
          this.ready.emit(renderer);
        },
        onFrameTick: (ctx, stats) => {
          this.frame.emit(ctx);
          if (ctx.frame % 10 === 0 || this.loopRef?.mode === 'on-demand') {
            this.metrics.set(stats);
          }
        },
        onResizeEvent: (evt) => this.resized.emit(evt),
        onLostEvent: () => {
          this.isContextLost.set(true);
          this.contextLost.emit();
        },
        onRestoredEvent: (renderer) => {
          this.isContextLost.set(false);
          this.contextRestored.emit(renderer);
        },
      });
      this.loopRef = ctrl.loop;
      return ctrl.renderer;
    } catch (err) {
      this.webglError.emit(err instanceof Error ? err : new Error(String(err)));
      return null;
    }
  }

  dispose(): void {
    this.loopRef?.stop();
    this.loopRef = null;
    if (this.registeredId) {
      this.webglService?.unregister(this.registeredId);
      this.registeredId = null;
    }
    this.rendererRef?.dispose();
    this.rendererRef = null;
    this.isReady.set(false);
  }
}
