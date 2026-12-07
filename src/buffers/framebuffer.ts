import { FramebufferError } from '../core/errors';
import { allocateResourceId } from '../core/resource-registry';
import type { WebGLRenderer } from '../core/renderer';
import type { AnyWebGLContext, DisposableResource } from '../core/types';

export type RenderbufferFormat = 'depth16' | 'depth24-stencil8' | 'rgba8';

export interface RenderbufferOptions {
  readonly width: number;
  readonly height: number;
  readonly format?: RenderbufferFormat;
  readonly label?: string;
}

export interface TextureAttachmentLike {
  readonly handle: WebGLTexture;
  readonly width: number;
  readonly height: number;
}

export class Renderbuffer implements DisposableResource {
  readonly id = allocateResourceId('renderbuffer');
  readonly kind = 'renderbuffer' as const;
  readonly createdAt = Date.now();
  readonly label?: string;
  readonly handle: WebGLRenderbuffer;

  private readonly gl: AnyWebGLContext;
  private widthValue: number;
  private heightValue: number;
  private readonly format: RenderbufferFormat;
  private disposed = false;

  constructor(
    private readonly renderer: WebGLRenderer,
    options: RenderbufferOptions,
  ) {
    this.gl = renderer.gl;
    this.label = options.label;
    this.format = options.format ?? 'depth16';
    this.widthValue = Math.max(1, Math.floor(options.width));
    this.heightValue = Math.max(1, Math.floor(options.height));

    const rbo = this.gl.createRenderbuffer();
    if (!rbo) {
      throw new Error('Unable to allocate WebGLRenderbuffer.');
    }
    this.handle = rbo;
    this.resize(this.widthValue, this.heightValue);
    renderer.resources.register(this);
  }

  get byteSize(): number {
    return this.widthValue * this.heightValue * 4;
  }

  resize(width: number, height: number): this {
    this.widthValue = Math.max(1, Math.floor(width));
    this.heightValue = Math.max(1, Math.floor(height));
    const gl = this.gl;
    gl.bindRenderbuffer(gl.RENDERBUFFER, this.handle);
    const glFormat =
      this.format === 'rgba8'
        ? gl.RGBA4
        : this.format === 'depth24-stencil8'
          ? gl.DEPTH_STENCIL
          : gl.DEPTH_COMPONENT16;
    gl.renderbufferStorage(gl.RENDERBUFFER, glFormat, this.widthValue, this.heightValue);
    gl.bindRenderbuffer(gl.RENDERBUFFER, null);
    return this;
  }

  isDisposed(): boolean {
    return this.disposed;
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.gl.deleteRenderbuffer(this.handle);
    this.renderer.resources.unregister(this.id);
  }
}

/**
 * Off-screen WebGL Framebuffer supporting color attachments, depth/stencil renderbuffers,
 * Multiple Render Targets (MRT), and completeness validation.
 */
export class Framebuffer implements DisposableResource {
  readonly id = allocateResourceId('framebuffer');
  readonly kind = 'framebuffer' as const;
  readonly createdAt = Date.now();
  readonly label?: string;
  readonly handle: WebGLFramebuffer;

  private readonly gl: AnyWebGLContext;
  private readonly attachedColorSlots: number[] = [];
  private disposed = false;

  constructor(
    private readonly renderer: WebGLRenderer,
    label?: string,
  ) {
    this.gl = renderer.gl;
    this.label = label;
    const fbo = this.gl.createFramebuffer();
    if (!fbo) {
      throw new Error('Unable to allocate WebGLFramebuffer.');
    }
    this.handle = fbo;
    renderer.resources.register(this);
  }

  bind(): this {
    this.gl.bindFramebuffer(this.gl.FRAMEBUFFER, this.handle);
    return this;
  }

  unbind(): this {
    this.gl.bindFramebuffer(this.gl.FRAMEBUFFER, null);
    return this;
  }

  attachColorTexture(slotIndex: number, texture: TextureAttachmentLike): this {
    const gl = this.gl;
    this.bind();
    const attachment = gl.COLOR_ATTACHMENT0 + slotIndex;
    gl.framebufferTexture2D(gl.FRAMEBUFFER, attachment, gl.TEXTURE_2D, texture.handle, 0);
    if (!this.attachedColorSlots.includes(attachment)) {
      this.attachedColorSlots.push(attachment);
      this.attachedColorSlots.sort((a, b) => a - b);
    }
    this.updateDrawBuffers();
    this.unbind();
    return this;
  }

  attachDepthRenderbuffer(
    renderbuffer: Renderbuffer,
    includeStencil = false,
  ): this {
    const gl = this.gl;
    this.bind();
    const attachment = includeStencil ? gl.DEPTH_STENCIL_ATTACHMENT : gl.DEPTH_ATTACHMENT;
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, attachment, gl.RENDERBUFFER, renderbuffer.handle);
    this.unbind();
    return this;
  }

  setDrawBuffers(slots: ReadonlyArray<number>): this {
    const gl = this.gl;
    const attachments = slots.map((idx) => gl.COLOR_ATTACHMENT0 + idx);
    this.bind();
    const bridges = this.renderer.bridges;
    if (bridges.isWebGL2) {
      (gl as WebGL2RenderingContext).drawBuffers(attachments);
    } else if (bridges.drawBuffersExt) {
      bridges.drawBuffersExt.drawBuffersWEBGL(attachments);
    }
    this.unbind();
    return this;
  }

  assertComplete(): void {
    const gl = this.gl;
    this.bind();
    const status = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
    this.unbind();
    if (status === gl.FRAMEBUFFER_COMPLETE) return;

    const statusNames: Readonly<Record<number, string>> = {
      [gl.FRAMEBUFFER_INCOMPLETE_ATTACHMENT]: 'FRAMEBUFFER_INCOMPLETE_ATTACHMENT',
      [gl.FRAMEBUFFER_INCOMPLETE_MISSING_ATTACHMENT]: 'FRAMEBUFFER_INCOMPLETE_MISSING_ATTACHMENT',
      [gl.FRAMEBUFFER_INCOMPLETE_DIMENSIONS]: 'FRAMEBUFFER_INCOMPLETE_DIMENSIONS',
      [gl.FRAMEBUFFER_UNSUPPORTED]: 'FRAMEBUFFER_UNSUPPORTED',
    };
    throw new FramebufferError(status, statusNames[status] ?? 'UNKNOWN_STATUS');
  }

  isDisposed(): boolean {
    return this.disposed;
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.gl.deleteFramebuffer(this.handle);
    this.renderer.resources.unregister(this.id);
  }

  private updateDrawBuffers(): void {
    if (this.attachedColorSlots.length <= 1) return;
    const bridges = this.renderer.bridges;
    if (bridges.isWebGL2) {
      (this.gl as WebGL2RenderingContext).drawBuffers(this.attachedColorSlots);
    } else if (bridges.drawBuffersExt) {
      bridges.drawBuffersExt.drawBuffersWEBGL(this.attachedColorSlots);
    }
  }
}
