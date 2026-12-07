import { allocateResourceId } from '../core/resource-registry';
import type { WebGLRenderer } from '../core/renderer';
import type { AnyWebGLContext, DisposableResource } from '../core/types';

export type TextureFilter = 'nearest' | 'linear' | 'linear-mipmap-linear';
export type TextureWrap = 'clamp' | 'repeat' | 'mirrored-repeat';

export interface Texture2DOptions {
  readonly width?: number;
  readonly height?: number;
  readonly data?: ArrayBufferView | TexImageSource | null;
  readonly minFilter?: TextureFilter;
  readonly magFilter?: 'nearest' | 'linear';
  readonly wrapS?: TextureWrap;
  readonly wrapT?: TextureWrap;
  readonly flipY?: boolean;
  readonly generateMipmap?: boolean;
  readonly label?: string;
}

function toGlWrap(gl: AnyWebGLContext, wrap: TextureWrap): number {
  switch (wrap) {
    case 'repeat':
      return gl.REPEAT;
    case 'mirrored-repeat':
      return gl.MIRRORED_REPEAT;
    case 'clamp':
    default:
      return gl.CLAMP_TO_EDGE;
  }
}

function toGlFilter(gl: AnyWebGLContext, filter: TextureFilter): number {
  switch (filter) {
    case 'nearest':
      return gl.NEAREST;
    case 'linear-mipmap-linear':
      return gl.LINEAR_MIPMAP_LINEAR;
    case 'linear':
    default:
      return gl.LINEAR;
  }
}

function isArrayBufferView(val: unknown): val is ArrayBufferView {
  return ArrayBuffer.isView(val);
}

/**
 * Managed 2D WebGL texture supporting images, canvases, typed arrays, and empty FBO render targets.
 */
export class Texture2D implements DisposableResource {
  readonly id = allocateResourceId('texture');
  readonly kind = 'texture' as const;
  readonly createdAt = Date.now();
  readonly label?: string;
  readonly handle: WebGLTexture;

  private readonly gl: AnyWebGLContext;
  private widthValue: number;
  private heightValue: number;
  private disposed = false;

  constructor(
    private readonly renderer: WebGLRenderer,
    options: Texture2DOptions = {},
  ) {
    this.gl = renderer.gl;
    this.label = options.label;
    this.widthValue = options.width ?? 1;
    this.heightValue = options.height ?? 1;

    const tex = this.gl.createTexture();
    if (!tex) {
      throw new Error('Unable to allocate WebGLTexture.');
    }
    this.handle = tex;

    this.gl.bindTexture(this.gl.TEXTURE_2D, tex);
    this.gl.pixelStorei(this.gl.UNPACK_FLIP_Y_WEBGL, options.flipY ? 1 : 0);

    const minFilter = options.minFilter ?? 'linear';
    const magFilter = options.magFilter ?? 'linear';
    this.gl.texParameteri(this.gl.TEXTURE_2D, this.gl.TEXTURE_MIN_FILTER, toGlFilter(this.gl, minFilter));
    this.gl.texParameteri(this.gl.TEXTURE_2D, this.gl.TEXTURE_MAG_FILTER, toGlFilter(this.gl, magFilter));
    this.gl.texParameteri(this.gl.TEXTURE_2D, this.gl.TEXTURE_WRAP_S, toGlWrap(this.gl, options.wrapS ?? 'clamp'));
    this.gl.texParameteri(this.gl.TEXTURE_2D, this.gl.TEXTURE_WRAP_T, toGlWrap(this.gl, options.wrapT ?? 'clamp'));

    this.uploadData(options.data ?? null, this.widthValue, this.heightValue, options.generateMipmap);
    this.gl.bindTexture(this.gl.TEXTURE_2D, null);
    renderer.resources.register(this);
  }

  get width(): number {
    return this.widthValue;
  }

  get height(): number {
    return this.heightValue;
  }

  get byteSize(): number {
    return this.widthValue * this.heightValue * 4;
  }

  bind(unit = 0): this {
    this.gl.activeTexture(this.gl.TEXTURE0 + unit);
    this.gl.bindTexture(this.gl.TEXTURE_2D, this.handle);
    return this;
  }

  unbind(unit = 0): this {
    this.gl.activeTexture(this.gl.TEXTURE0 + unit);
    this.gl.bindTexture(this.gl.TEXTURE_2D, null);
    return this;
  }

  resize(width: number, height: number): this {
    this.widthValue = Math.max(1, Math.floor(width));
    this.heightValue = Math.max(1, Math.floor(height));
    this.gl.bindTexture(this.gl.TEXTURE_2D, this.handle);
    this.gl.texImage2D(
      this.gl.TEXTURE_2D,
      0,
      this.gl.RGBA,
      this.widthValue,
      this.heightValue,
      0,
      this.gl.RGBA,
      this.gl.UNSIGNED_BYTE,
      null,
    );
    this.gl.bindTexture(this.gl.TEXTURE_2D, null);
    return this;
  }

  uploadData(
    data: ArrayBufferView | TexImageSource | null,
    width = this.widthValue,
    height = this.heightValue,
    generateMipmap = false,
  ): this {
    const gl = this.gl;
    gl.bindTexture(gl.TEXTURE_2D, this.handle);

    if (data && !isArrayBufferView(data)) {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, data);
      const dims = data as { width?: number; height?: number };
      this.widthValue = dims.width ?? width;
      this.heightValue = dims.height ?? height;
    } else {
      this.widthValue = Math.max(1, Math.floor(width));
      this.heightValue = Math.max(1, Math.floor(height));
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA,
        this.widthValue,
        this.heightValue,
        0,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        data,
      );
    }

    if (generateMipmap) {
      gl.generateMipmap(gl.TEXTURE_2D);
    }
    return this;
  }

  isDisposed(): boolean {
    return this.disposed;
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.gl.deleteTexture(this.handle);
    this.renderer.resources.unregister(this.id);
  }
}
