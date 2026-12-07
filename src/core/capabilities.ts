import type { AnyWebGLContext, GPUCapabilities } from './types';

export interface WebGLVAOExtension {
  createVertexArrayOES(): WebGLVertexArrayObject | null;
  deleteVertexArrayOES(arrayObject: WebGLVertexArrayObject | null): void;
  bindVertexArrayOES(arrayObject: WebGLVertexArrayObject | null): void;
}

export interface WebGLInstancingExtension {
  drawArraysInstancedANGLE(mode: number, first: number, count: number, primcount: number): void;
  drawElementsInstancedANGLE(
    mode: number,
    count: number,
    type: number,
    offset: number,
    primcount: number,
  ): void;
  vertexAttribDivisorANGLE(index: number, divisor: number): void;
}

export interface WebGLDrawBuffersExtension {
  drawBuffersWEBGL(buffers: number[]): void;
  readonly MAX_COLOR_ATTACHMENTS_WEBGL: number;
}

interface DebugRendererInfoExt {
  readonly UNMASKED_VENDOR_WEBGL: number;
  readonly UNMASKED_RENDERER_WEBGL: number;
}

interface AnisotropicExt {
  readonly MAX_TEXTURE_MAX_ANISOTROPY_EXT: number;
}

export interface CapabilityBridges {
  readonly isWebGL2: boolean;
  readonly vaoExt: WebGLVAOExtension | null;
  readonly instancingExt: WebGLInstancingExtension | null;
  readonly drawBuffersExt: WebGLDrawBuffersExtension | null;
}

export function isWebGL2Context(gl: AnyWebGLContext): gl is WebGL2RenderingContext {
  return (
    'drawArraysInstanced' in gl &&
    'createVertexArray' in gl &&
    typeof (gl as Partial<WebGL2RenderingContext>).createVertexArray === 'function'
  );
}

export function resolveCapabilityBridges(gl: AnyWebGLContext): CapabilityBridges {
  const isWebGL2 = isWebGL2Context(gl);
  if (isWebGL2) {
    return {
      isWebGL2: true,
      vaoExt: null,
      instancingExt: null,
      drawBuffersExt: null,
    };
  }

  return {
    isWebGL2: false,
    vaoExt: gl.getExtension('OES_vertex_array_object') as WebGLVAOExtension | null,
    instancingExt: gl.getExtension('ANGLE_instanced_arrays') as WebGLInstancingExtension | null,
    drawBuffersExt: gl.getExtension('WEBGL_draw_buffers') as WebGLDrawBuffersExtension | null,
  };
}

function safeGetParam<T>(gl: AnyWebGLContext, pname: number, fallback: T): T {
  try {
    const val = gl.getParameter(pname) as T | null;
    return val ?? fallback;
  } catch {
    return fallback;
  }
}

/**
 * Inspects GPU hardware limits, renderer identity, and extension support across WebGL 1 & 2.
 */
export function detectGPUCapabilities(gl: AnyWebGLContext): GPUCapabilities {
  const bridges = resolveCapabilityBridges(gl);
  const extensions = gl.getSupportedExtensions() ?? [];

  const debugInfo = gl.getExtension('WEBGL_debug_renderer_info') as DebugRendererInfoExt | null;
  const anisoExt = (gl.getExtension('EXT_texture_filter_anisotropic') ??
    gl.getExtension('MOZ_EXT_texture_filter_anisotropic') ??
    gl.getExtension('WEBKIT_EXT_texture_filter_anisotropic')) as AnisotropicExt | null;

  const maxColorAttachments = bridges.isWebGL2
    ? safeGetParam<number>(gl, 0x8cdf /* MAX_COLOR_ATTACHMENTS */, 1)
    : bridges.drawBuffersExt
      ? safeGetParam<number>(gl, bridges.drawBuffersExt.MAX_COLOR_ATTACHMENTS_WEBGL, 1)
      : 1;

  const maxSamples = bridges.isWebGL2 ? safeGetParam<number>(gl, 0x8d57 /* MAX_SAMPLES */, 0) : 0;

  return {
    webglVersion: bridges.isWebGL2 ? 2 : 1,
    vendor: safeGetParam<string>(gl, gl.VENDOR, 'Unknown'),
    renderer: safeGetParam<string>(gl, gl.RENDERER, 'Unknown'),
    unmaskedVendor: debugInfo
      ? safeGetParam<string | null>(gl, debugInfo.UNMASKED_VENDOR_WEBGL, null)
      : null,
    unmaskedRenderer: debugInfo
      ? safeGetParam<string | null>(gl, debugInfo.UNMASKED_RENDERER_WEBGL, null)
      : null,
    shadingLanguageVersion: safeGetParam<string>(gl, gl.SHADING_LANGUAGE_VERSION, 'Unknown'),
    maxTextureSize: safeGetParam<number>(gl, gl.MAX_TEXTURE_SIZE, 2048),
    maxCubeMapSize: safeGetParam<number>(gl, gl.MAX_CUBE_MAP_TEXTURE_SIZE, 1024),
    maxRenderbufferSize: safeGetParam<number>(gl, gl.MAX_RENDERBUFFER_SIZE, 2048),
    maxVertexAttribs: safeGetParam<number>(gl, gl.MAX_VERTEX_ATTRIBS, 8),
    maxVertexUniformVectors: safeGetParam<number>(gl, gl.MAX_VERTEX_UNIFORM_VECTORS, 128),
    maxFragmentUniformVectors: safeGetParam<number>(gl, gl.MAX_FRAGMENT_UNIFORM_VECTORS, 16),
    maxTextureImageUnits: safeGetParam<number>(gl, gl.MAX_TEXTURE_IMAGE_UNITS, 8),
    maxColorAttachments,
    maxSamples,
    instancingSupported: bridges.isWebGL2 || bridges.instancingExt !== null,
    vaoSupported: bridges.isWebGL2 || bridges.vaoExt !== null,
    mrtSupported: bridges.isWebGL2 || bridges.drawBuffersExt !== null,
    floatTexturesSupported:
      bridges.isWebGL2 ||
      gl.getExtension('OES_texture_float') !== null ||
      gl.getExtension('EXT_color_buffer_float') !== null,
    anisotropicSupported: anisoExt !== null,
    maxAnisotropy: anisoExt ? safeGetParam<number>(gl, anisoExt.MAX_TEXTURE_MAX_ANISOTROPY_EXT, 1) : 1,
    extensions,
  };
}
