import { allocateResourceId } from '../core/resource-registry';
import type { WebGLRenderer } from '../core/renderer';
import type { AnyWebGLContext, DisposableResource } from '../core/types';

export type BufferUsage = 'static' | 'dynamic' | 'stream';

function toGlUsage(gl: AnyWebGLContext, usage: BufferUsage): number {
  switch (usage) {
    case 'dynamic':
      return gl.DYNAMIC_DRAW;
    case 'stream':
      return gl.STREAM_DRAW;
    case 'static':
    default:
      return gl.STATIC_DRAW;
  }
}

export interface VertexBufferOptions {
  readonly data: ArrayBufferView | number;
  readonly usage?: BufferUsage;
  readonly label?: string;
}

export class VertexBuffer implements DisposableResource {
  readonly id = allocateResourceId('vertex-buffer');
  readonly kind = 'vertex-buffer' as const;
  readonly createdAt = Date.now();
  readonly label?: string;
  readonly handle: WebGLBuffer;

  private readonly gl: AnyWebGLContext;
  private byteLength: number;
  private disposed = false;

  constructor(
    private readonly renderer: WebGLRenderer,
    options: VertexBufferOptions,
  ) {
    this.gl = renderer.gl;
    this.label = options.label;

    const buf = this.gl.createBuffer();
    if (!buf) {
      throw new Error('Unable to allocate WebGL vertex buffer.');
    }
    this.handle = buf;

    const usage = toGlUsage(this.gl, options.usage ?? 'static');
    this.gl.bindBuffer(this.gl.ARRAY_BUFFER, buf);
    if (typeof options.data === 'number') {
      this.byteLength = Math.max(0, options.data);
      this.gl.bufferData(this.gl.ARRAY_BUFFER, this.byteLength, usage);
    } else {
      this.byteLength = options.data.byteLength;
      this.gl.bufferData(this.gl.ARRAY_BUFFER, options.data, usage);
    }
    this.gl.bindBuffer(this.gl.ARRAY_BUFFER, null);
    renderer.resources.register(this);
  }

  get byteSize(): number {
    return this.byteLength;
  }

  bind(): this {
    this.gl.bindBuffer(this.gl.ARRAY_BUFFER, this.handle);
    return this;
  }

  unbind(): this {
    this.gl.bindBuffer(this.gl.ARRAY_BUFFER, null);
    return this;
  }

  update(data: ArrayBufferView, offsetBytes = 0): this {
    this.gl.bindBuffer(this.gl.ARRAY_BUFFER, this.handle);
    this.gl.bufferSubData(this.gl.ARRAY_BUFFER, offsetBytes, data);
    this.gl.bindBuffer(this.gl.ARRAY_BUFFER, null);
    return this;
  }

  isDisposed(): boolean {
    return this.disposed;
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.gl.deleteBuffer(this.handle);
    this.renderer.resources.unregister(this.id);
  }
}

export type IndexArray = Uint16Array | Uint32Array | Uint8Array;

export interface IndexBufferOptions {
  readonly data: IndexArray;
  readonly usage?: BufferUsage;
  readonly label?: string;
}

export class IndexBuffer implements DisposableResource {
  readonly id = allocateResourceId('index-buffer');
  readonly kind = 'index-buffer' as const;
  readonly createdAt = Date.now();
  readonly label?: string;
  readonly handle: WebGLBuffer;
  readonly count: number;
  readonly indexType: number;
  readonly byteSize: number;

  private readonly gl: AnyWebGLContext;
  private disposed = false;

  constructor(
    private readonly renderer: WebGLRenderer,
    options: IndexBufferOptions,
  ) {
    this.gl = renderer.gl;
    this.label = options.label;
    this.count = options.data.length;
    this.byteSize = options.data.byteLength;
    this.indexType =
      options.data instanceof Uint32Array
        ? this.gl.UNSIGNED_INT
        : options.data instanceof Uint8Array
          ? this.gl.UNSIGNED_BYTE
          : this.gl.UNSIGNED_SHORT;

    const buf = this.gl.createBuffer();
    if (!buf) {
      throw new Error('Unable to allocate WebGL index buffer.');
    }
    this.handle = buf;

    this.gl.bindBuffer(this.gl.ELEMENT_ARRAY_BUFFER, buf);
    this.gl.bufferData(
      this.gl.ELEMENT_ARRAY_BUFFER,
      options.data,
      toGlUsage(this.gl, options.usage ?? 'static'),
    );
    this.gl.bindBuffer(this.gl.ELEMENT_ARRAY_BUFFER, null);
    renderer.resources.register(this);
  }

  bind(): this {
    this.gl.bindBuffer(this.gl.ELEMENT_ARRAY_BUFFER, this.handle);
    return this;
  }

  unbind(): this {
    this.gl.bindBuffer(this.gl.ELEMENT_ARRAY_BUFFER, null);
    return this;
  }

  isDisposed(): boolean {
    return this.disposed;
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.gl.deleteBuffer(this.handle);
    this.renderer.resources.unregister(this.id);
  }
}
