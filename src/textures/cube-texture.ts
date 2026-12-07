import { allocateResourceId } from '../core/resource-registry';
import type { WebGLRenderer } from '../core/renderer';
import type { AnyWebGLContext, DisposableResource } from '../core/types';

export interface CubeTextureFaces {
  readonly posX: ArrayBufferView | TexImageSource | null;
  readonly negX: ArrayBufferView | TexImageSource | null;
  readonly posY: ArrayBufferView | TexImageSource | null;
  readonly negY: ArrayBufferView | TexImageSource | null;
  readonly posZ: ArrayBufferView | TexImageSource | null;
  readonly negZ: ArrayBufferView | TexImageSource | null;
}

export interface CubeTextureOptions {
  readonly faces: CubeTextureFaces;
  readonly size?: number;
  readonly generateMipmap?: boolean;
  readonly label?: string;
}

/**
 * Managed 6-face WebGL CubeMap texture for skyboxes, IBL environment maps, and reflections.
 */
export class CubeTexture implements DisposableResource {
  readonly id = allocateResourceId('cube-texture');
  readonly kind = 'cube-texture' as const;
  readonly createdAt = Date.now();
  readonly label?: string;
  readonly handle: WebGLTexture;

  private readonly gl: AnyWebGLContext;
  private readonly size: number;
  private disposed = false;

  constructor(
    private readonly renderer: WebGLRenderer,
    options: CubeTextureOptions,
  ) {
    this.gl = renderer.gl;
    this.label = options.label;
    this.size = Math.max(1, options.size ?? 1);

    const tex = this.gl.createTexture();
    if (!tex) {
      throw new Error('Unable to allocate WebGL cube texture.');
    }
    this.handle = tex;
    const gl = this.gl;

    gl.bindTexture(gl.TEXTURE_CUBE_MAP, tex);
    gl.texParameteri(
      gl.TEXTURE_CUBE_MAP,
      gl.TEXTURE_MIN_FILTER,
      options.generateMipmap ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR,
    );
    gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

    const targets: ReadonlyArray<[number, ArrayBufferView | TexImageSource | null]> = [
      [gl.TEXTURE_CUBE_MAP_POSITIVE_X, options.faces.posX],
      [gl.TEXTURE_CUBE_MAP_NEGATIVE_X, options.faces.negX],
      [gl.TEXTURE_CUBE_MAP_POSITIVE_Y, options.faces.posY],
      [gl.TEXTURE_CUBE_MAP_NEGATIVE_Y, options.faces.negY],
      [gl.TEXTURE_CUBE_MAP_POSITIVE_Z, options.faces.posZ],
      [gl.TEXTURE_CUBE_MAP_NEGATIVE_Z, options.faces.negZ],
    ];

    for (const [target, source] of targets) {
      if (source && !ArrayBuffer.isView(source)) {
        gl.texImage2D(target, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
      } else {
        gl.texImage2D(target, 0, gl.RGBA, this.size, this.size, 0, gl.RGBA, gl.UNSIGNED_BYTE, source);
      }
    }

    if (options.generateMipmap) {
      gl.generateMipmap(gl.TEXTURE_CUBE_MAP);
    }

    gl.bindTexture(gl.TEXTURE_CUBE_MAP, null);
    renderer.resources.register(this);
  }

  get byteSize(): number {
    return this.size * this.size * 4 * 6;
  }

  bind(unit = 0): this {
    this.gl.activeTexture(this.gl.TEXTURE0 + unit);
    this.gl.bindTexture(this.gl.TEXTURE_CUBE_MAP, this.handle);
    return this;
  }

  unbind(unit = 0): this {
    this.gl.activeTexture(this.gl.TEXTURE0 + unit);
    this.gl.bindTexture(this.gl.TEXTURE_CUBE_MAP, null);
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
