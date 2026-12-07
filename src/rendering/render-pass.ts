import type { Framebuffer } from '../buffers/framebuffer';
import type { WebGLRenderer } from '../core/renderer';
import type { ClearOptions, FrameContext, ViewportRect } from '../core/types';

export interface RenderPass {
  readonly name: string;
  readonly order?: number;
  enabled?: boolean;
  readonly target?: Framebuffer | null;
  readonly viewport?: ViewportRect;
  readonly clear?: ClearOptions | false;
  execute(renderer: WebGLRenderer, frame: FrameContext): void;
}

/**
 * Ordered multi-pass rendering graph (e.g. shadow pass -> G-buffer MRT -> post-processing).
 */
export class RenderPassPipeline {
  private readonly passes: RenderPass[] = [];

  addPass(pass: RenderPass): this {
    if (pass.enabled === undefined) {
      pass.enabled = true;
    }
    this.passes.push(pass);
    this.passes.sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
    return this;
  }

  removePass(name: string): boolean {
    const idx = this.passes.findIndex((p) => p.name === name);
    if (idx < 0) return false;
    this.passes.splice(idx, 1);
    return true;
  }

  setPassEnabled(name: string, enabled: boolean): boolean {
    const pass = this.passes.find((p) => p.name === name);
    if (!pass) return false;
    pass.enabled = enabled;
    return true;
  }

  getPasses(): ReadonlyArray<RenderPass> {
    return [...this.passes];
  }

  execute(renderer: WebGLRenderer, frame: FrameContext): void {
    if (renderer.isContextLost) return;

    renderer.beginFrame();

    for (const pass of this.passes) {
      if (pass.enabled === false) continue;

      if (pass.target) {
        pass.target.bind();
      } else {
        renderer.gl.bindFramebuffer(renderer.gl.FRAMEBUFFER, null);
      }

      if (pass.viewport) {
        renderer.setViewport(pass.viewport);
      } else {
        renderer.setViewport({ x: 0, y: 0, width: renderer.width, height: renderer.height });
      }

      if (pass.clear !== false && pass.clear !== undefined) {
        renderer.clear(pass.clear);
      }

      pass.execute(renderer, frame);
    }

    renderer.gl.bindFramebuffer(renderer.gl.FRAMEBUFFER, null);
  }
}
