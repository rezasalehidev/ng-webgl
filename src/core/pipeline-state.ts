import type {
  AnyWebGLContext,
  BlendPreset,
  ClearOptions,
  CullFaceMode,
  DepthCompareFunc,
  DepthStateConfig,
  StencilOpAction,
  StencilStateConfig,
  ViewportRect,
} from './types';

function resolveDepthFunc(gl: AnyWebGLContext, func: DepthCompareFunc): number {
  const table: Readonly<Record<DepthCompareFunc, number>> = {
    never: gl.NEVER,
    less: gl.LESS,
    equal: gl.EQUAL,
    lequal: gl.LEQUAL,
    greater: gl.GREATER,
    notequal: gl.NOTEQUAL,
    gequal: gl.GEQUAL,
    always: gl.ALWAYS,
  };
  return table[func];
}

function resolveStencilOp(gl: AnyWebGLContext, op: StencilOpAction): number {
  const table: Readonly<Record<StencilOpAction, number>> = {
    keep: gl.KEEP,
    zero: gl.ZERO,
    replace: gl.REPLACE,
    incr: gl.INCR,
    'incr-wrap': gl.INCR_WRAP,
    decr: gl.DECR,
    'decr-wrap': gl.DECR_WRAP,
    invert: gl.INVERT,
  };
  return table[op];
}

/**
 * Manages WebGL fixed-function pipeline states: viewport, scissor, blending,
 * depth, stencil, face culling, and buffer clearing.
 */
export class PipelineStateManager {
  constructor(private readonly gl: AnyWebGLContext) {}

  setViewport(rect: ViewportRect): void {
    this.gl.viewport(rect.x, rect.y, Math.max(0, rect.width), Math.max(0, rect.height));
  }

  setScissor(rect: ViewportRect | null): void {
    if (!rect) {
      this.gl.disable(this.gl.SCISSOR_TEST);
      return;
    }
    this.gl.enable(this.gl.SCISSOR_TEST);
    this.gl.scissor(rect.x, rect.y, Math.max(0, rect.width), Math.max(0, rect.height));
  }

  setBlend(preset: BlendPreset): void {
    const gl = this.gl;
    if (preset === 'none') {
      gl.disable(gl.BLEND);
      return;
    }

    gl.enable(gl.BLEND);
    switch (preset) {
      case 'normal':
        gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        break;
      case 'additive':
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
        break;
      case 'multiply':
        gl.blendFunc(gl.DST_COLOR, gl.ONE_MINUS_SRC_ALPHA);
        break;
      case 'premultiplied':
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        break;
    }
  }

  setDepth(config: DepthStateConfig): void {
    const gl = this.gl;
    if (!config.test) {
      gl.disable(gl.DEPTH_TEST);
    } else {
      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(resolveDepthFunc(gl, config.func ?? 'less'));
    }
    if (config.write !== undefined) {
      gl.depthMask(config.write);
    }
  }

  setStencil(config: StencilStateConfig): void {
    const gl = this.gl;
    if (!config.enabled) {
      gl.disable(gl.STENCIL_TEST);
      return;
    }
    gl.enable(gl.STENCIL_TEST);
    gl.stencilFunc(
      resolveDepthFunc(gl, config.func ?? 'always'),
      config.ref ?? 0,
      config.funcMask ?? 0xff,
    );
    gl.stencilMask(config.writeMask ?? 0xff);
    gl.stencilOp(
      resolveStencilOp(gl, config.failOp ?? 'keep'),
      resolveStencilOp(gl, config.zFailOp ?? 'keep'),
      resolveStencilOp(gl, config.passOp ?? 'keep'),
    );
  }

  setCullFace(mode: CullFaceMode): void {
    const gl = this.gl;
    if (mode === 'none') {
      gl.disable(gl.CULL_FACE);
      return;
    }
    gl.enable(gl.CULL_FACE);
    const glMode =
      mode === 'front' ? gl.FRONT : mode === 'front-and-back' ? gl.FRONT_AND_BACK : gl.BACK;
    gl.cullFace(glMode);
  }

  clear(options: ClearOptions = {}): void {
    const gl = this.gl;
    let mask = 0;

    if (options.colorBuffer !== false) {
      if (options.color) {
        const [r, g, b, a] = options.color;
        gl.clearColor(r, g, b, a);
      }
      mask |= gl.COLOR_BUFFER_BIT;
    }
    if (options.depthBuffer) {
      if (options.depth !== undefined) {
        gl.clearDepth(options.depth);
      }
      mask |= gl.DEPTH_BUFFER_BIT;
    }
    if (options.stencilBuffer) {
      if (options.stencil !== undefined) {
        gl.clearStencil(options.stencil);
      }
      mask |= gl.STENCIL_BUFFER_BIT;
    }

    if (mask !== 0) {
      gl.clear(mask);
    }
  }
}
