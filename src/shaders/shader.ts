import { allocateResourceId } from '../core/resource-registry';
import { ShaderCompileError } from '../core/errors';
import type { WebGLRenderer } from '../core/renderer';
import type { AnyWebGLContext, DisposableResource } from '../core/types';

export type ShaderStage = 'vertex' | 'fragment';

export class WebGLShaderModule implements DisposableResource {
  readonly id = allocateResourceId('shader');
  readonly kind = 'shader' as const;
  readonly createdAt = Date.now();
  readonly label?: string;
  readonly stage: ShaderStage;
  readonly source: string;
  readonly handle: WebGLShader;

  private readonly gl: AnyWebGLContext;
  private disposed = false;

  constructor(
    private readonly renderer: WebGLRenderer,
    params: {
      readonly stage: ShaderStage;
      readonly source: string;
      readonly label?: string;
    },
  ) {
    this.gl = renderer.gl;
    this.stage = params.stage;
    this.source = params.source;
    this.label = params.label;

    const glStage = params.stage === 'vertex' ? this.gl.VERTEX_SHADER : this.gl.FRAGMENT_SHADER;
    const shader = this.gl.createShader(glStage);
    if (!shader) {
      throw new Error(`Unable to allocate WebGL ${params.stage} shader.`);
    }

    this.gl.shaderSource(shader, params.source);
    this.gl.compileShader(shader);

    if (!this.gl.getShaderParameter(shader, this.gl.COMPILE_STATUS)) {
      const infoLog = this.gl.getShaderInfoLog(shader) ?? 'Unknown GLSL compile error.';
      this.gl.deleteShader(shader);
      throw new ShaderCompileError({
        shaderType: params.stage,
        infoLog,
        source: params.source,
      });
    }

    this.handle = shader;
    renderer.resources.register(this);
  }

  isDisposed(): boolean {
    return this.disposed;
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.gl.deleteShader(this.handle);
    this.renderer.resources.unregister(this.id);
  }
}

export function compileShader(
  renderer: WebGLRenderer,
  stage: ShaderStage,
  source: string,
  label?: string,
): WebGLShaderModule {
  return new WebGLShaderModule(renderer, { stage, source, label });
}
