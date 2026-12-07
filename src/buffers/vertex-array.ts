import { allocateResourceId } from '../core/resource-registry';
import type { WebGLRenderer } from '../core/renderer';
import type { AnyWebGLContext, DisposableResource } from '../core/types';
import type { IndexBuffer, VertexBuffer } from './vertex-buffer';

export interface VertexAttributeDescriptor {
  readonly location: number;
  readonly size: 1 | 2 | 3 | 4;
  readonly type?: number;
  readonly normalized?: boolean;
  readonly stride?: number;
  readonly offset?: number;
  readonly divisor?: number;
}

interface StoredBufferBinding {
  readonly buffer: VertexBuffer;
  readonly attributes: ReadonlyArray<VertexAttributeDescriptor>;
}

/**
 * Unified Vertex Array Object (VAO) across WebGL 2, WebGL 1 (`OES_vertex_array_object`),
 * and fallback software attribute replay when VAOs are unavailable.
 */
export class VertexArray implements DisposableResource {
  readonly id = allocateResourceId('vertex-array');
  readonly kind = 'vertex-array' as const;
  readonly createdAt = Date.now();
  readonly label?: string;

  private readonly gl: AnyWebGLContext;
  private readonly handle: WebGLVertexArrayObject | null;
  private readonly bindings: StoredBufferBinding[] = [];
  private indexBuffer: IndexBuffer | null = null;
  private disposed = false;

  constructor(
    private readonly renderer: WebGLRenderer,
    label?: string,
  ) {
    this.gl = renderer.gl;
    this.label = label;

    const bridges = renderer.bridges;
    if (bridges.isWebGL2) {
      this.handle = (this.gl as WebGL2RenderingContext).createVertexArray();
    } else if (bridges.vaoExt) {
      this.handle = bridges.vaoExt.createVertexArrayOES();
    } else {
      this.handle = null;
    }

    renderer.resources.register(this);
  }

  addVertexBuffer(buffer: VertexBuffer, attributes: ReadonlyArray<VertexAttributeDescriptor>): this {
    this.bindings.push({ buffer, attributes });
    this.bindNativeVao();
    this.applyBufferAttributes(buffer, attributes);
    this.unbindNativeVao();
    return this;
  }

  setIndexBuffer(buffer: IndexBuffer): this {
    this.indexBuffer = buffer;
    if (this.handle) {
      this.bindNativeVao();
      buffer.bind();
      this.unbindNativeVao();
    }
    return this;
  }

  bind(): this {
    if (this.handle) {
      this.bindNativeVao();
      return this;
    }

    // Fallback for WebGL 1 contexts without OES_vertex_array_object
    for (const binding of this.bindings) {
      this.applyBufferAttributes(binding.buffer, binding.attributes);
    }
    if (this.indexBuffer) {
      this.indexBuffer.bind();
    }
    return this;
  }

  unbind(): this {
    this.unbindNativeVao();
    return this;
  }

  isDisposed(): boolean {
    return this.disposed;
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    const bridges = this.renderer.bridges;
    if (this.handle) {
      if (bridges.isWebGL2) {
        (this.gl as WebGL2RenderingContext).deleteVertexArray(this.handle);
      } else if (bridges.vaoExt) {
        bridges.vaoExt.deleteVertexArrayOES(this.handle);
      }
    }
    this.bindings.length = 0;
    this.indexBuffer = null;
    this.renderer.resources.unregister(this.id);
  }

  private bindNativeVao(): void {
    if (!this.handle) return;
    const bridges = this.renderer.bridges;
    if (bridges.isWebGL2) {
      (this.gl as WebGL2RenderingContext).bindVertexArray(this.handle);
    } else if (bridges.vaoExt) {
      bridges.vaoExt.bindVertexArrayOES(this.handle);
    }
  }

  private unbindNativeVao(): void {
    if (!this.handle) return;
    const bridges = this.renderer.bridges;
    if (bridges.isWebGL2) {
      (this.gl as WebGL2RenderingContext).bindVertexArray(null);
    } else if (bridges.vaoExt) {
      bridges.vaoExt.bindVertexArrayOES(null);
    }
  }

  private applyBufferAttributes(
    buffer: VertexBuffer,
    attributes: ReadonlyArray<VertexAttributeDescriptor>,
  ): void {
    const gl = this.gl;
    const bridges = this.renderer.bridges;
    buffer.bind();

    for (const attr of attributes) {
      if (attr.location < 0) continue;
      gl.enableVertexAttribArray(attr.location);
      gl.vertexAttribPointer(
        attr.location,
        attr.size,
        attr.type ?? gl.FLOAT,
        attr.normalized ?? false,
        attr.stride ?? 0,
        attr.offset ?? 0,
      );

      if (attr.divisor !== undefined) {
        if (bridges.isWebGL2) {
          (gl as WebGL2RenderingContext).vertexAttribDivisor(attr.location, attr.divisor);
        } else if (bridges.instancingExt) {
          bridges.instancingExt.vertexAttribDivisorANGLE(attr.location, attr.divisor);
        }
      }
    }
  }
}
