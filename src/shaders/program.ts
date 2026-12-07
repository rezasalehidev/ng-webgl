import { ProgramLinkError } from '../core/errors';
import { allocateResourceId } from '../core/resource-registry';
import type { WebGLRenderer } from '../core/renderer';
import type { AnyWebGLContext, DisposableResource } from '../core/types';
import { WebGLShaderModule } from './shader';

export type UniformValue =
  | number
  | boolean
  | Float32Array
  | Int32Array
  | ReadonlyArray<number>;

export interface ActiveUniformMeta {
  readonly name: string;
  readonly type: number;
  readonly size: number;
  readonly location: WebGLUniformLocation | null;
}

export interface ShaderProgramOptions {
  readonly vertexSource: string;
  readonly fragmentSource: string;
  readonly label?: string;
}

function asFloat32(value: ReadonlyArray<number> | Float32Array): Float32Array {
  return value instanceof Float32Array ? value : new Float32Array(value);
}

/**
 * Compiled & linked WebGLProgram with reflected attribute/uniform caches
 * and type-aware uniform setters.
 */
export class ShaderProgram implements DisposableResource {
  readonly id = allocateResourceId('program');
  readonly kind = 'program' as const;
  readonly createdAt = Date.now();
  readonly label?: string;
  readonly handle: WebGLProgram;

  private readonly gl: AnyWebGLContext;
  private readonly attributes = new Map<string, number>();
  private readonly uniforms = new Map<string, ActiveUniformMeta>();
  private disposed = false;

  constructor(
    private readonly renderer: WebGLRenderer,
    options: ShaderProgramOptions,
  ) {
    this.gl = renderer.gl;
    this.label = options.label;

    const vert = new WebGLShaderModule(renderer, {
      stage: 'vertex',
      source: options.vertexSource,
      label: options.label ? `${options.label}:vert` : undefined,
    });
    const frag = new WebGLShaderModule(renderer, {
      stage: 'fragment',
      source: options.fragmentSource,
      label: options.label ? `${options.label}:frag` : undefined,
    });

    const program = this.gl.createProgram();
    if (!program) {
      vert.dispose();
      frag.dispose();
      throw new Error('Unable to allocate WebGLProgram.');
    }

    this.gl.attachShader(program, vert.handle);
    this.gl.attachShader(program, frag.handle);
    this.gl.linkProgram(program);

    // Individual shader objects are no longer needed once linked into the program.
    this.gl.detachShader(program, vert.handle);
    this.gl.detachShader(program, frag.handle);
    vert.dispose();
    frag.dispose();

    if (!this.gl.getProgramParameter(program, this.gl.LINK_STATUS)) {
      const infoLog = this.gl.getProgramInfoLog(program) ?? 'Unknown program link error.';
      this.gl.deleteProgram(program);
      throw new ProgramLinkError(infoLog);
    }

    this.handle = program;
    this.reflectProgramInterface();
    renderer.resources.register(this);
  }

  use(): this {
    this.gl.useProgram(this.handle);
    return this;
  }

  getAttributeLocation(name: string): number {
    const cached = this.attributes.get(name);
    if (cached !== undefined) return cached;
    const loc = this.gl.getAttribLocation(this.handle, name);
    if (loc >= 0) this.attributes.set(name, loc);
    return loc;
  }

  getUniformLocation(name: string): WebGLUniformLocation | null {
    const cached = this.uniforms.get(name);
    if (cached) return cached.location;
    return this.gl.getUniformLocation(this.handle, name);
  }

  getActiveAttributeNames(): ReadonlyArray<string> {
    return Array.from(this.attributes.keys());
  }

  getActiveUniformNames(): ReadonlyArray<string> {
    return Array.from(this.uniforms.keys());
  }

  setUniform(name: string, value: UniformValue): this {
    const meta = this.uniforms.get(name);
    const location = meta ? meta.location : this.gl.getUniformLocation(this.handle, name);
    if (!location) return this;

    const gl = this.gl;
    if (typeof value === 'boolean') {
      gl.uniform1i(location, value ? 1 : 0);
      return this;
    }

    if (typeof value === 'number') {
      const type = meta?.type;
      if (
        type === gl.INT ||
        type === gl.BOOL ||
        type === gl.SAMPLER_2D ||
        type === gl.SAMPLER_CUBE
      ) {
        gl.uniform1i(location, Math.trunc(value));
      } else {
        gl.uniform1f(location, value);
      }
      return this;
    }

    if (value instanceof Int32Array) {
      gl.uniform1iv(location, value);
      return this;
    }

    const type = meta?.type;
    if (type === gl.FLOAT_MAT2 || (!type && value.length === 4 && value instanceof Float32Array)) {
      gl.uniformMatrix2fv(location, false, asFloat32(value));
      return this;
    }
    if (type === gl.FLOAT_MAT3 || value.length === 9) {
      gl.uniformMatrix3fv(location, false, asFloat32(value));
      return this;
    }
    if (type === gl.FLOAT_MAT4 || value.length === 16) {
      gl.uniformMatrix4fv(location, false, asFloat32(value));
      return this;
    }

    switch (value.length) {
      case 1:
        gl.uniform1f(location, value[0] ?? 0);
        break;
      case 2:
        gl.uniform2f(location, value[0] ?? 0, value[1] ?? 0);
        break;
      case 3:
        gl.uniform3f(location, value[0] ?? 0, value[1] ?? 0, value[2] ?? 0);
        break;
      case 4:
        gl.uniform4f(location, value[0] ?? 0, value[1] ?? 0, value[2] ?? 0, value[3] ?? 1);
        break;
      default:
        gl.uniform1fv(location, asFloat32(value));
        break;
    }

    return this;
  }

  setUniforms(values: Readonly<Record<string, UniformValue>>): this {
    this.use();
    for (const [name, value] of Object.entries(values)) {
      this.setUniform(name, value);
    }
    return this;
  }

  isDisposed(): boolean {
    return this.disposed;
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.gl.deleteProgram(this.handle);
    this.attributes.clear();
    this.uniforms.clear();
    this.renderer.resources.unregister(this.id);
  }

  private reflectProgramInterface(): void {
    const gl = this.gl;
    const attribCount = Number(gl.getProgramParameter(this.handle, gl.ACTIVE_ATTRIBUTES) ?? 0);
    for (let i = 0; i < attribCount; i += 1) {
      const info = gl.getActiveAttrib(this.handle, i);
      if (!info) continue;
      const loc = gl.getAttribLocation(this.handle, info.name);
      if (loc >= 0) this.attributes.set(info.name, loc);
    }

    const uniformCount = Number(gl.getProgramParameter(this.handle, gl.ACTIVE_UNIFORMS) ?? 0);
    for (let i = 0; i < uniformCount; i += 1) {
      const info = gl.getActiveUniform(this.handle, i);
      if (!info) continue;
      const cleanName = info.name.endsWith('[0]') ? info.name.slice(0, -3) : info.name;
      const location = gl.getUniformLocation(this.handle, cleanName);
      this.uniforms.set(cleanName, {
        name: cleanName,
        type: info.type,
        size: info.size,
        location,
      });
    }
  }
}

export function createProgram(renderer: WebGLRenderer, options: ShaderProgramOptions): ShaderProgram {
  return new ShaderProgram(renderer, options);
}
