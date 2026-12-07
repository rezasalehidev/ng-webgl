import { describe, expect, it, vi } from 'vitest';
import { Framebuffer, Renderbuffer } from '../src/buffers/framebuffer';
import { IndexBuffer, VertexBuffer } from '../src/buffers/vertex-buffer';
import { VertexArray } from '../src/buffers/vertex-array';
import { ContextCreationError, ShaderCompileError } from '../src/core/errors';
import { WebGLRenderer } from '../src/core/renderer';
import { ShaderProgram } from '../src/shaders/program';
import { CubeTexture } from '../src/textures/cube-texture';
import { Texture2D } from '../src/textures/texture2d';

export function createMockCanvas(
  mode: 'webgl2' | 'webgl1' | 'none' = 'webgl2',
  options: { readonly shaderFail?: boolean } = {},
) {
  const listeners = new Map<string, Set<(ev: Event) => void>>();
  let contextLost = false;
  let idSeq = 1;

  const glMock = {
    NO_ERROR: 0,
    VENDOR: 0x1f00,
    RENDERER: 0x1f01,
    SHADING_LANGUAGE_VERSION: 0x8b8c,
    MAX_TEXTURE_SIZE: 0x0d33,
    MAX_CUBE_MAP_TEXTURE_SIZE: 0x851c,
    MAX_RENDERBUFFER_SIZE: 0x84e8,
    MAX_VERTEX_ATTRIBS: 0x8869,
    MAX_VERTEX_UNIFORM_VECTORS: 0x8dfb,
    MAX_FRAGMENT_UNIFORM_VECTORS: 0x8dfd,
    MAX_TEXTURE_IMAGE_UNITS: 0x8872,
    TRIANGLES: 0x0004,
    TRIANGLE_STRIP: 0x0005,
    TRIANGLE_FAN: 0x0006,
    FLOAT: 0x1406,
    INT: 0x1404,
    BOOL: 0x8b56,
    SAMPLER_2D: 0x8b5e,
    SAMPLER_CUBE: 0x8b60,
    FLOAT_MAT2: 0x8b5a,
    FLOAT_MAT3: 0x8b5b,
    FLOAT_MAT4: 0x8b5c,
    UNSIGNED_BYTE: 0x1401,
    UNSIGNED_SHORT: 0x1403,
    UNSIGNED_INT: 0x1405,
    VERTEX_SHADER: 0x8b31,
    FRAGMENT_SHADER: 0x8b30,
    COMPILE_STATUS: 0x8b81,
    LINK_STATUS: 0x8b82,
    ACTIVE_ATTRIBUTES: 0x8b89,
    ACTIVE_UNIFORMS: 0x8b86,
    ARRAY_BUFFER: 0x8892,
    ELEMENT_ARRAY_BUFFER: 0x8893,
    STATIC_DRAW: 0x88e4,
    DYNAMIC_DRAW: 0x88e8,
    STREAM_DRAW: 0x88e0,
    TEXTURE_2D: 0x0de1,
    TEXTURE_CUBE_MAP: 0x8513,
    TEXTURE_CUBE_MAP_POSITIVE_X: 0x8515,
    TEXTURE_CUBE_MAP_NEGATIVE_X: 0x8516,
    TEXTURE_CUBE_MAP_POSITIVE_Y: 0x8517,
    TEXTURE_CUBE_MAP_NEGATIVE_Y: 0x8518,
    TEXTURE_CUBE_MAP_POSITIVE_Z: 0x8519,
    TEXTURE_CUBE_MAP_NEGATIVE_Z: 0x851a,
    TEXTURE0: 0x84c0,
    TEXTURE_MIN_FILTER: 0x2801,
    TEXTURE_MAG_FILTER: 0x2800,
    TEXTURE_WRAP_S: 0x2802,
    TEXTURE_WRAP_T: 0x2803,
    NEAREST: 0x2600,
    LINEAR: 0x2601,
    LINEAR_MIPMAP_LINEAR: 0x2703,
    CLAMP_TO_EDGE: 0x812f,
    REPEAT: 0x2901,
    MIRRORED_REPEAT: 0x8370,
    UNPACK_FLIP_Y_WEBGL: 0x9240,
    RGBA: 0x1908,
    RGBA4: 0x8056,
    DEPTH_COMPONENT16: 0x81a5,
    DEPTH_STENCIL: 0x84f9,
    FRAMEBUFFER: 0x8d40,
    RENDERBUFFER: 0x8d41,
    COLOR_ATTACHMENT0: 0x8ce0,
    DEPTH_ATTACHMENT: 0x8d00,
    DEPTH_STENCIL_ATTACHMENT: 0x821a,
    FRAMEBUFFER_COMPLETE: 0x8cd5,
    FRAMEBUFFER_INCOMPLETE_ATTACHMENT: 0x8cd6,
    FRAMEBUFFER_INCOMPLETE_MISSING_ATTACHMENT: 0x8cd7,
    FRAMEBUFFER_INCOMPLETE_DIMENSIONS: 0x8cd9,
    FRAMEBUFFER_UNSUPPORTED: 0x8cdd,
    SCISSOR_TEST: 0x0c11,
    BLEND: 0x0be2,
    DEPTH_TEST: 0x0b71,
    STENCIL_TEST: 0x0b90,
    CULL_FACE: 0x0b44,
    FRONT: 0x0404,
    BACK: 0x0405,
    FRONT_AND_BACK: 0x0408,
    SRC_ALPHA: 0x0302,
    ONE_MINUS_SRC_ALPHA: 0x0303,
    ONE: 1,
    DST_COLOR: 0x0306,
    COLOR_BUFFER_BIT: 0x4000,
    DEPTH_BUFFER_BIT: 0x0100,
    STENCIL_BUFFER_BIT: 0x0400,
    NEVER: 0x0200,
    LESS: 0x0201,
    EQUAL: 0x0202,
    LEQUAL: 0x0203,
    GREATER: 0x0204,
    NOTEQUAL: 0x0205,
    GEQUAL: 0x0206,
    ALWAYS: 0x0207,
    KEEP: 0x1e00,
    ZERO: 0,
    REPLACE: 0x1e01,
    INCR: 0x1e02,
    DECR: 0x1e03,
    INVERT: 0x150a,
    INCR_WRAP: 0x8507,
    DECR_WRAP: 0x8508,

    isContextLost: () => contextLost,
    getError: () => 0,
    getSupportedExtensions: () =>
      mode === 'webgl2'
        ? ['EXT_color_buffer_float', 'EXT_texture_filter_anisotropic']
        : ['OES_vertex_array_object', 'ANGLE_instanced_arrays', 'WEBGL_draw_buffers'],
    getExtension: (name: string) => {
      if (mode === 'webgl1' && name === 'OES_vertex_array_object') {
        return {
          createVertexArrayOES: () => ({ id: idSeq++ }),
          bindVertexArrayOES: () => {},
          deleteVertexArrayOES: () => {},
        };
      }
      if (mode === 'webgl1' && name === 'ANGLE_instanced_arrays') {
        return {
          drawArraysInstancedANGLE: vi.fn(),
          drawElementsInstancedANGLE: vi.fn(),
          vertexAttribDivisorANGLE: vi.fn(),
        };
      }
      if (mode === 'webgl1' && name === 'WEBGL_draw_buffers') {
        return { drawBuffersWEBGL: vi.fn(), MAX_COLOR_ATTACHMENTS_WEBGL: 4 };
      }
      return null;
    },
    getParameter: (pname: number) => {
      if (pname === 0x1f00) return 'NgWebGL Virtual GPU';
      if (pname === 0x1f01) return 'ANGLE SwiftShader';
      if (pname === 0x8b8c) return mode === 'webgl2' ? 'WebGL GLSL ES 3.00' : 'WebGL GLSL ES 1.00';
      if (pname === 0x0d33) return 8192;
      if (pname === 0x8cdf) return 8;
      return 16;
    },
    viewport: vi.fn(),
    scissor: vi.fn(),
    enable: vi.fn(),
    disable: vi.fn(),
    blendFunc: vi.fn(),
    blendFuncSeparate: vi.fn(),
    depthFunc: vi.fn(),
    depthMask: vi.fn(),
    stencilFunc: vi.fn(),
    stencilMask: vi.fn(),
    stencilOp: vi.fn(),
    cullFace: vi.fn(),
    clearColor: vi.fn(),
    clearDepth: vi.fn(),
    clearStencil: vi.fn(),
    clear: vi.fn(),
    drawArrays: vi.fn(),
    drawElements: vi.fn(),
    createShader: () => ({ id: idSeq++ }),
    shaderSource: vi.fn(),
    compileShader: vi.fn(),
    getShaderParameter: () => !options.shaderFail,
    getShaderInfoLog: () => (options.shaderFail ? 'ERROR: 0:2: syntax error' : ''),
    deleteShader: vi.fn(),
    createProgram: () => ({ id: idSeq++ }),
    attachShader: vi.fn(),
    detachShader: vi.fn(),
    linkProgram: vi.fn(),
    getProgramParameter: (_p: unknown, pname: number) => {
      if (pname === 0x8b82) return true;
      if (pname === 0x8b89) return 1;
      if (pname === 0x8b86) return 2;
      return 0;
    },
    getProgramInfoLog: () => '',
    deleteProgram: vi.fn(),
    useProgram: vi.fn(),
    getActiveAttrib: () => ({ name: 'aPosition', type: 0x8b50, size: 1 }),
    getAttribLocation: () => 0,
    getActiveUniform: (_p: unknown, idx: number) =>
      idx === 0
        ? { name: 'uTime', type: 0x1406, size: 1 }
        : { name: 'uMvp', type: 0x8b5c, size: 1 },
    getUniformLocation: (_p: unknown, name: string) => ({ name }),
    uniform1i: vi.fn(),
    uniform1f: vi.fn(),
    uniform2f: vi.fn(),
    uniform3f: vi.fn(),
    uniform4f: vi.fn(),
    uniform1fv: vi.fn(),
    uniform1iv: vi.fn(),
    uniformMatrix2fv: vi.fn(),
    uniformMatrix3fv: vi.fn(),
    uniformMatrix4fv: vi.fn(),
    createBuffer: () => ({ id: idSeq++ }),
    bindBuffer: vi.fn(),
    bufferData: vi.fn(),
    bufferSubData: vi.fn(),
    deleteBuffer: vi.fn(),
    enableVertexAttribArray: vi.fn(),
    vertexAttribPointer: vi.fn(),
    createTexture: () => ({ id: idSeq++ }),
    activeTexture: vi.fn(),
    bindTexture: vi.fn(),
    pixelStorei: vi.fn(),
    texParameteri: vi.fn(),
    texImage2D: vi.fn(),
    generateMipmap: vi.fn(),
    deleteTexture: vi.fn(),
    createRenderbuffer: () => ({ id: idSeq++ }),
    bindRenderbuffer: vi.fn(),
    renderbufferStorage: vi.fn(),
    deleteRenderbuffer: vi.fn(),
    createFramebuffer: () => ({ id: idSeq++ }),
    bindFramebuffer: vi.fn(),
    framebufferTexture2D: vi.fn(),
    framebufferRenderbuffer: vi.fn(),
    checkFramebufferStatus: () => 0x8cd5,
    deleteFramebuffer: vi.fn(),
    ...(mode === 'webgl2'
      ? {
          createVertexArray: () => ({ id: idSeq++ }),
          bindVertexArray: vi.fn(),
          deleteVertexArray: vi.fn(),
          vertexAttribDivisor: vi.fn(),
          drawArraysInstanced: vi.fn(),
          drawElementsInstanced: vi.fn(),
          drawBuffers: vi.fn(),
        }
      : {}),
  };

  const canvas = {
    width: 640,
    height: 360,
    clientWidth: 640,
    clientHeight: 360,
    getContext: (type: string) => {
      if (mode === 'none') return null;
      if (type === 'webgl2' && mode === 'webgl2') return glMock;
      if (type === 'webgl' || type === 'experimental-webgl') return glMock;
      return null;
    },
    addEventListener: (name: string, fn: (ev: Event) => void) => {
      if (!listeners.has(name)) listeners.set(name, new Set());
      listeners.get(name)!.add(fn);
    },
    removeEventListener: (name: string, fn: (ev: Event) => void) => {
      listeners.get(name)?.delete(fn);
    },
    dispatch: (name: string) => {
      if (name === 'webglcontextlost') contextLost = true;
      if (name === 'webglcontextrestored') contextLost = false;
      const evt = { preventDefault: vi.fn() } as unknown as Event;
      for (const fn of listeners.get(name) ?? []) fn(evt);
      return evt;
    },
  };

  return {
    canvas: canvas as unknown as HTMLCanvasElement & { dispatch: (name: string) => Event },
    gl: glMock,
  };
}

describe('ng-webgl Core, Shaders, Buffers, Textures & Resource Inspector', () => {
  it('initializes WebGL 2, falls back to WebGL 1, and detects GPU capabilities', () => {
    const { canvas: c2 } = createMockCanvas('webgl2');
    const r2 = new WebGLRenderer(c2, { debug: true });
    expect(r2.capabilities.webglVersion).toBe(2);
    expect(r2.capabilities.instancingSupported).toBe(true);
    expect(r2.capabilities.mrtSupported).toBe(true);
    expect(r2.capabilities.maxColorAttachments).toBe(8);
    r2.dispose();

    const { canvas: c1 } = createMockCanvas('webgl1');
    const r1 = new WebGLRenderer(c1);
    expect(r1.capabilities.webglVersion).toBe(1);
    expect(r1.capabilities.vaoSupported).toBe(true);
    expect(r1.capabilities.instancingSupported).toBe(true);
    r1.dispose();

    const { canvas: cNone } = createMockCanvas('none');
    expect(() => new WebGLRenderer(cNone)).toThrow(ContextCreationError);
  });

  it('handles webglcontextlost and webglcontextrestored lifecycle cleanly', () => {
    const { canvas } = createMockCanvas('webgl2');
    const onLost = vi.fn();
    const onRestored = vi.fn();
    const renderer = new WebGLRenderer(canvas, {}, { onLost, onRestored });

    const evt = canvas.dispatch('webglcontextlost');
    expect(evt.preventDefault).toHaveBeenCalledTimes(1);
    expect(renderer.isContextLost).toBe(true);
    expect(onLost).toHaveBeenCalledTimes(1);

    canvas.dispatch('webglcontextrestored');
    expect(renderer.isContextLost).toBe(false);
    expect(onRestored).toHaveBeenCalledTimes(1);
    renderer.dispose();
  });

  it('compiles shaders with formatted GLSL diagnostics, manages VAO/MRT/Instancing/Textures, and tracks resources', () => {
    const { canvas: badCanvas } = createMockCanvas('webgl2', { shaderFail: true });
    const badRenderer = new WebGLRenderer(badCanvas);
    expect(
      () =>
        new ShaderProgram(badRenderer, {
          vertexSource: 'void main() { broken(); }',
          fragmentSource: 'void main() {}',
        }),
    ).toThrow(ShaderCompileError);
    badRenderer.dispose();

    const { canvas } = createMockCanvas('webgl2');
    const renderer = new WebGLRenderer(canvas, { debug: true });

    const program = new ShaderProgram(renderer, {
      vertexSource: 'in vec3 aPosition; uniform mat4 uMvp; void main() {}',
      fragmentSource: 'uniform float uTime; void main() {}',
      label: 'pbr',
    });
    program.setUniforms({
      uTime: 1.5,
      uMvp: new Float32Array(16),
    });

    const vbo = new VertexBuffer(renderer, { data: new Float32Array(12), label: 'quad-pos' });
    const ibo = new IndexBuffer(renderer, { data: new Uint16Array([0, 1, 2, 2, 3, 0]) });
    const vao = new VertexArray(renderer, 'quad-vao')
      .addVertexBuffer(vbo, [{ location: 0, size: 3, divisor: 0 }])
      .setIndexBuffer(ibo);

    const texA = new Texture2D(renderer, { width: 256, height: 256, label: 'gbuffer-albedo' });
    const texB = new Texture2D(renderer, { width: 256, height: 256, label: 'gbuffer-normal' });
    const rbo = new Renderbuffer(renderer, { width: 256, height: 256, format: 'depth24-stencil8' });
    const fbo = new Framebuffer(renderer, 'gbuffer-fbo')
      .attachColorTexture(0, texA)
      .attachColorTexture(1, texB)
      .attachDepthRenderbuffer(rbo, true);
    fbo.assertComplete();

    const cube = new CubeTexture(renderer, {
      size: 16,
      faces: { posX: null, negX: null, posY: null, negY: null, posZ: null, negZ: null },
    });

    renderer.beginFrame({ color: [0, 0, 0, 1], colorBuffer: true, depthBuffer: true });
    renderer.pipeline.setBlend('normal');
    renderer.pipeline.setDepth({ test: true, func: 'lequal' });
    renderer.pipeline.setStencil({ enabled: true, func: 'always', ref: 1 });
    vao.bind();
    renderer.drawElementsInstanced({ count: 6, instanceCount: 100 });
    expect(renderer.lastFrameStats).toEqual({ drawCalls: 1, triangles: 200 });

    const report = renderer.inspectResources();
    expect(report.totalActive).toBe(9);
    expect(report.byKind['framebuffer']).toBe(1);
    expect(report.byKind['cube-texture']).toBe(1);

    renderer.dispose();
    expect(renderer.inspectResources().totalActive).toBe(0);
    expect(cube.isDisposed()).toBe(true);
    expect(program.isDisposed()).toBe(true);
  });
});
