import { detectGPUCapabilities, type CapabilityBridges } from './capabilities';
import { WebGLContextManager, type ContextLifecycleCallbacks } from './context';
import { checkGLError, ContextLostError } from './errors';
import { WebGLLogger } from './logger';
import { PipelineStateManager } from './pipeline-state';
import { ResourceRegistry } from './resource-registry';
import type {
  AnyWebGLContext,
  ClearOptions,
  GPUCapabilities,
  ResourceInspectionReport,
  ViewportRect,
  WebGLRendererOptions,
} from './types';

function countTriangles(gl: AnyWebGLContext, mode: number, vertexCount: number): number {
  if (mode === gl.TRIANGLES) return Math.floor(vertexCount / 3);
  if (mode === gl.TRIANGLE_STRIP || mode === gl.TRIANGLE_FAN) {
    return Math.max(0, vertexCount - 2);
  }
  return 0;
}

export interface DrawArraysParams {
  readonly mode?: number;
  readonly first?: number;
  readonly count: number;
}

export interface DrawElementsParams {
  readonly mode?: number;
  readonly count: number;
  readonly indexType?: number;
  readonly offset?: number;
}

export interface DrawInstancedArraysParams extends DrawArraysParams {
  readonly instanceCount: number;
}

export interface DrawInstancedElementsParams extends DrawElementsParams {
  readonly instanceCount: number;
}

/**
 * Core WebGL 1 / WebGL 2 engine managing context lifecycle, GPU capability inspection,
 * pipeline state, instanced draw dispatch, resource tracking, and error checking.
 */
export class WebGLRenderer {
  readonly context: WebGLContextManager;
  readonly capabilities: GPUCapabilities;
  readonly resources: ResourceRegistry;
  readonly pipeline: PipelineStateManager;
  readonly logger: WebGLLogger;
  readonly bridges: CapabilityBridges;

  private readonly checkErrorsEnabled: boolean;
  private frameDrawCalls = 0;
  private frameTriangles = 0;

  constructor(
    canvas: HTMLCanvasElement,
    options: WebGLRendererOptions = {},
    callbacks: ContextLifecycleCallbacks = {},
  ) {
    this.logger = new WebGLLogger(options.logLevel ?? (options.debug ? 'debug' : 'warn'));
    this.checkErrorsEnabled = options.checkErrors ?? Boolean(options.debug);
    this.resources = new ResourceRegistry();

    this.context = new WebGLContextManager(canvas, options, {
      onLost: () => {
        this.logger.warn('WebGL context lost.');
        callbacks.onLost?.();
      },
      onRestored: (gl) => {
        this.logger.info('WebGL context restored.');
        callbacks.onRestored?.(gl);
      },
      onResize: callbacks.onResize,
    });

    this.bridges = this.context.bridges;
    this.capabilities = detectGPUCapabilities(this.context.gl);
    this.pipeline = new PipelineStateManager(this.context.gl);

    if (options.clearColor) {
      const [r, g, b, a] = options.clearColor;
      this.gl.clearColor(r, g, b, a);
    }

    this.logger.info(
      `Initialized WebGL ${this.capabilities.webglVersion} (${this.capabilities.unmaskedRenderer ?? this.capabilities.renderer})`,
    );
  }

  get gl(): AnyWebGLContext {
    return this.context.gl;
  }

  get width(): number {
    return this.context.canvas.width;
  }

  get height(): number {
    return this.context.canvas.height;
  }

  get dpr(): number {
    return this.context.dpr;
  }

  get isContextLost(): boolean {
    return this.context.isLost;
  }

  get lastFrameStats(): { readonly drawCalls: number; readonly triangles: number } {
    return { drawCalls: this.frameDrawCalls, triangles: this.frameTriangles };
  }

  beginFrame(clearOptions?: ClearOptions): void {
    this.assertContextAlive();
    this.frameDrawCalls = 0;
    this.frameTriangles = 0;
    if (clearOptions) {
      this.pipeline.clear(clearOptions);
    }
  }

  clear(options?: ClearOptions): void {
    this.assertContextAlive();
    this.pipeline.clear(options);
  }

  setViewport(rect: ViewportRect): void {
    this.pipeline.setViewport(rect);
  }

  setScissor(rect: ViewportRect | null): void {
    this.pipeline.setScissor(rect);
  }

  drawArrays(params: DrawArraysParams): void {
    this.assertContextAlive();
    const gl = this.gl;
    const mode = params.mode ?? gl.TRIANGLES;
    gl.drawArrays(mode, params.first ?? 0, params.count);
    this.recordDraw(mode, params.count, 1);
    this.assertNoGLError('drawArrays');
  }

  drawElements(params: DrawElementsParams): void {
    this.assertContextAlive();
    const gl = this.gl;
    const mode = params.mode ?? gl.TRIANGLES;
    gl.drawElements(mode, params.count, params.indexType ?? gl.UNSIGNED_SHORT, params.offset ?? 0);
    this.recordDraw(mode, params.count, 1);
    this.assertNoGLError('drawElements');
  }

  drawArraysInstanced(params: DrawInstancedArraysParams): void {
    this.assertContextAlive();
    const gl = this.gl;
    const mode = params.mode ?? gl.TRIANGLES;

    if (this.bridges.isWebGL2) {
      (gl as WebGL2RenderingContext).drawArraysInstanced(
        mode,
        params.first ?? 0,
        params.count,
        params.instanceCount,
      );
    } else if (this.bridges.instancingExt) {
      this.bridges.instancingExt.drawArraysInstancedANGLE(
        mode,
        params.first ?? 0,
        params.count,
        params.instanceCount,
      );
    } else {
      throw new Error('Instanced rendering is unsupported on this WebGL context.');
    }

    this.recordDraw(mode, params.count, params.instanceCount);
    this.assertNoGLError('drawArraysInstanced');
  }

  drawElementsInstanced(params: DrawInstancedElementsParams): void {
    this.assertContextAlive();
    const gl = this.gl;
    const mode = params.mode ?? gl.TRIANGLES;
    const indexType = params.indexType ?? gl.UNSIGNED_SHORT;

    if (this.bridges.isWebGL2) {
      (gl as WebGL2RenderingContext).drawElementsInstanced(
        mode,
        params.count,
        indexType,
        params.offset ?? 0,
        params.instanceCount,
      );
    } else if (this.bridges.instancingExt) {
      this.bridges.instancingExt.drawElementsInstancedANGLE(
        mode,
        params.count,
        indexType,
        params.offset ?? 0,
        params.instanceCount,
      );
    } else {
      throw new Error('Instanced rendering is unsupported on this WebGL context.');
    }

    this.recordDraw(mode, params.count, params.instanceCount);
    this.assertNoGLError('drawElementsInstanced');
  }

  inspectResources(): ResourceInspectionReport {
    return this.resources.inspect();
  }

  dispose(): void {
    const freed = this.resources.disposeAll();
    this.context.dispose();
    this.logger.info(`Disposed WebGLRenderer (${freed} active GPU resource(s) released).`);
  }

  private assertContextAlive(): void {
    if (this.isContextLost) {
      throw new ContextLostError();
    }
  }

  private assertNoGLError(label: string): void {
    if (this.checkErrorsEnabled) {
      checkGLError(this.gl, label);
    }
  }

  private recordDraw(mode: number, vertexCount: number, instances: number): void {
    this.frameDrawCalls += 1;
    this.frameTriangles += countTriangles(this.gl, mode, vertexCount) * Math.max(1, instances);
  }
}
