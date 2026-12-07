import { resolveCapabilityBridges, type CapabilityBridges } from './capabilities';
import { ContextCreationError } from './errors';
import type { AnyWebGLContext, WebGLContextConfig } from './types';

export interface ContextLifecycleCallbacks {
  readonly onLost?: () => void;
  readonly onRestored?: (gl: AnyWebGLContext) => void;
  readonly onResize?: (width: number, height: number, dpr: number) => void;
}

const DEFAULT_MAX_DPR = 2;

/**
 * Manages WebGL 1 / WebGL 2 context creation, DPR-aware resizing,
 * and `webglcontextlost` / `webglcontextrestored` lifecycle recovery.
 */
export class WebGLContextManager {
  readonly canvas: HTMLCanvasElement;
  readonly config: WebGLContextConfig;
  private glRef: AnyWebGLContext;
  private bridgesRef: CapabilityBridges;
  private contextLost = false;
  private disposed = false;
  private resizeObserver: ResizeObserver | null = null;
  private readonly callbacks: ContextLifecycleCallbacks;

  private readonly handleContextLost = (event: Event): void => {
    event.preventDefault();
    this.contextLost = true;
    this.callbacks.onLost?.();
  };

  private readonly handleContextRestored = (): void => {
    this.contextLost = false;
    this.bridgesRef = resolveCapabilityBridges(this.glRef);
    this.syncCanvasSize();
    this.callbacks.onRestored?.(this.glRef);
  };

  constructor(
    canvas: HTMLCanvasElement,
    config: WebGLContextConfig = {},
    callbacks: ContextLifecycleCallbacks = {},
  ) {
    this.canvas = canvas;
    this.config = config;
    this.callbacks = callbacks;

    const attrs: WebGLContextAttributes = {
      antialias: config.antialias ?? true,
      alpha: config.alpha ?? true,
      depth: config.depth ?? true,
      stencil: config.stencil ?? false,
      premultipliedAlpha: config.premultipliedAlpha ?? true,
      preserveDrawingBuffer: config.preserveDrawingBuffer ?? false,
      powerPreference: config.powerPreference ?? 'default',
      failIfMajorPerformanceCaveat: config.failIfMajorPerformanceCaveat ?? false,
    };

    const gl = this.acquireContext(canvas, attrs, config.webglVersion ?? 'auto');
    if (!gl) {
      throw new ContextCreationError(
        `Unable to initialize WebGL context (${config.webglVersion ?? 'auto'}).`,
      );
    }

    this.glRef = gl;
    this.bridgesRef = resolveCapabilityBridges(gl);
    canvas.addEventListener('webglcontextlost', this.handleContextLost);
    canvas.addEventListener('webglcontextrestored', this.handleContextRestored);

    if (config.autoResize !== false && typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => {
        this.syncCanvasSize();
      });
      this.resizeObserver.observe(canvas);
    }

    this.syncCanvasSize();
  }

  get gl(): AnyWebGLContext {
    return this.glRef;
  }

  get bridges(): CapabilityBridges {
    return this.bridgesRef;
  }

  get isLost(): boolean {
    return this.contextLost || this.glRef.isContextLost();
  }

  get dpr(): number {
    const rawDpr = typeof globalThis.window !== 'undefined' ? globalThis.window.devicePixelRatio || 1 : 1;
    const maxDpr = Math.max(1, this.config.maxDpr ?? DEFAULT_MAX_DPR);
    return Math.min(rawDpr, maxDpr);
  }

  syncCanvasSize(): { readonly width: number; readonly height: number; readonly dpr: number } {
    const dpr = this.dpr;
    const cssWidth = this.canvas.clientWidth || this.canvas.width || 300;
    const cssHeight = this.canvas.clientHeight || this.canvas.height || 150;
    const pixelWidth = Math.max(1, Math.floor(cssWidth * dpr));
    const pixelHeight = Math.max(1, Math.floor(cssHeight * dpr));

    if (this.canvas.width !== pixelWidth || this.canvas.height !== pixelHeight) {
      this.canvas.width = pixelWidth;
      this.canvas.height = pixelHeight;
    }
    this.glRef.viewport(0, 0, pixelWidth, pixelHeight);
    this.callbacks.onResize?.(pixelWidth, pixelHeight, dpr);
    return { width: pixelWidth, height: pixelHeight, dpr };
  }

  private acquireContext(
    canvas: HTMLCanvasElement,
    attrs: WebGLContextAttributes,
    pref: WebGLContextConfig['webglVersion'],
  ): AnyWebGLContext | null {
    if (pref === 'webgl1') {
      return (canvas.getContext('webgl', attrs) ??
        canvas.getContext('experimental-webgl', attrs)) as AnyWebGLContext | null;
    }

    const webgl2 = canvas.getContext('webgl2', attrs) as WebGL2RenderingContext | null;
    if (webgl2 || pref === 'webgl2') {
      return webgl2;
    }

    return (canvas.getContext('webgl', attrs) ??
      canvas.getContext('experimental-webgl', attrs)) as AnyWebGLContext | null;
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.canvas.removeEventListener('webglcontextlost', this.handleContextLost);
    this.canvas.removeEventListener('webglcontextrestored', this.handleContextRestored);
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
  }
}
