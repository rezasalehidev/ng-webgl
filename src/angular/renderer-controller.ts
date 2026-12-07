import type { NgZone } from '@angular/core';
import { WebGLRenderer } from '../core/renderer';
import type {
  FrameContext,
  GPUCapabilities,
  PerformanceMetrics,
  PowerPreference,
  RenderMode,
  WebGLVersionPreference,
} from '../core/types';
import { RenderLoop } from '../rendering/render-loop';
import { DEFAULT_NG_WEBGL_CONFIG, type NgWebGLModuleConfig } from './tokens';
import type { NgWebGLService } from './webgl.service';

export interface AngularWebGLBridgeInput {
  readonly canvas: HTMLCanvasElement;
  readonly contextId?: string;
  readonly idPrefix: string;
  readonly globalConfig: NgWebGLModuleConfig | null;
  readonly ngZone: NgZone | null;
  readonly service: NgWebGLService | null;
  readonly webglVersion?: WebGLVersionPreference;
  readonly antialias?: boolean;
  readonly alpha?: boolean;
  readonly depth?: boolean;
  readonly stencil?: boolean;
  readonly preserveDrawingBuffer: boolean;
  readonly powerPreference?: PowerPreference;
  readonly maxDpr?: number;
  readonly renderMode?: RenderMode;
  readonly autoResize: boolean;
  readonly paused: boolean;
  readonly debug?: boolean;
  readonly clearColor?: readonly [number, number, number, number];
  readonly onReadyState: (renderer: WebGLRenderer, capabilities: GPUCapabilities, id: string) => void;
  readonly onFrameTick: (ctx: FrameContext, metrics: PerformanceMetrics) => void;
  readonly onResizeEvent: (evt: { readonly width: number; readonly height: number; readonly dpr: number }) => void;
  readonly onLostEvent: () => void;
  readonly onRestoredEvent: (renderer: WebGLRenderer) => void;
}

export interface AngularWebGLController {
  readonly renderer: WebGLRenderer;
  readonly loop: RenderLoop;
  readonly registeredId: string;
}

let nextAutoId = 0;

/**
 * Shared Angular <-> WebGL initialization helper for both `NgWebglDirective` and `NgWebglCanvasComponent`.
 */
export function initializeAngularWebGL(input: AngularWebGLBridgeInput): AngularWebGLController {
  const cfg = input.globalConfig;
  const defaults = DEFAULT_NG_WEBGL_CONFIG;

  const setup = (): AngularWebGLController => {
    let loop!: RenderLoop;

    const renderer = new WebGLRenderer(
      input.canvas,
      {
        webglVersion: input.webglVersion ?? cfg?.webglVersion ?? defaults.webglVersion,
        antialias: input.antialias ?? cfg?.antialias ?? defaults.antialias,
        alpha: input.alpha ?? cfg?.alpha ?? defaults.alpha,
        depth: input.depth ?? cfg?.depth ?? defaults.depth,
        stencil: input.stencil ?? cfg?.stencil ?? defaults.stencil,
        preserveDrawingBuffer: input.preserveDrawingBuffer,
        powerPreference: input.powerPreference ?? cfg?.powerPreference ?? defaults.powerPreference,
        maxDpr: input.maxDpr ?? cfg?.maxDpr ?? defaults.maxDpr,
        autoResize: input.autoResize,
        debug: input.debug ?? cfg?.debug ?? defaults.debug,
        logLevel: cfg?.logLevel ?? defaults.logLevel,
        clearColor: input.clearColor,
      },
      {
        onLost: () => {
          loop?.pause();
          input.onLostEvent();
        },
        onRestored: () => {
          input.onRestoredEvent(renderer);
          if (!input.paused) {
            loop?.resume();
          }
        },
        onResize: (width, height, dpr) => {
          input.onResizeEvent({ width, height, dpr });
          loop?.requestRender();
        },
      },
    );

    nextAutoId += 1;
    const registeredId = input.contextId ?? `${input.idPrefix}-${nextAutoId}`;
    input.service?.register(registeredId, renderer);

    const mode = input.renderMode ?? cfg?.renderMode ?? defaults.renderMode;
    loop = new RenderLoop(renderer, {
      mode,
      onFrame: (ctx) => {
        if (ctx.frame % 10 === 0 || mode === 'on-demand') {
          input.onFrameTick(ctx, loop.metrics.snapshot());
        } else {
          input.onFrameTick(ctx, loop.metrics.snapshot());
        }
      },
    });

    input.onReadyState(renderer, renderer.capabilities, registeredId);
    if (!input.paused) {
      loop.start();
    }

    return { renderer, loop, registeredId };
  };

  return input.ngZone ? input.ngZone.runOutsideAngular(setup) : setup();
}
