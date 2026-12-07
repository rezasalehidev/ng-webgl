export type AnyWebGLContext = WebGLRenderingContext | WebGL2RenderingContext;

export type WebGLVersionPreference = 'auto' | 'webgl2' | 'webgl1';

export type PowerPreference = 'default' | 'high-performance' | 'low-power';

export type RenderMode = 'continuous' | 'on-demand';

export type DebugLogLevel = 'silent' | 'error' | 'warn' | 'info' | 'debug';

export type ResourceKind =
  | 'shader'
  | 'program'
  | 'vertex-buffer'
  | 'index-buffer'
  | 'vertex-array'
  | 'texture'
  | 'cube-texture'
  | 'framebuffer'
  | 'renderbuffer';

export interface DisposableResource {
  readonly id: string;
  readonly kind: ResourceKind;
  readonly label?: string;
  readonly byteSize?: number;
  readonly createdAt: number;
  isDisposed(): boolean;
  dispose(): void;
}

export interface ResourceSnapshotEntry {
  readonly id: string;
  readonly kind: ResourceKind;
  readonly label: string | null;
  readonly byteSize: number;
  readonly createdAt: number;
}

export interface ResourceInspectionReport {
  readonly totalActive: number;
  readonly totalEstimatedBytes: number;
  readonly byKind: Readonly<Record<ResourceKind, number>>;
  readonly resources: ReadonlyArray<ResourceSnapshotEntry>;
}

export interface GPUCapabilities {
  readonly webglVersion: 1 | 2;
  readonly vendor: string;
  readonly renderer: string;
  readonly unmaskedVendor: string | null;
  readonly unmaskedRenderer: string | null;
  readonly shadingLanguageVersion: string;
  readonly maxTextureSize: number;
  readonly maxCubeMapSize: number;
  readonly maxRenderbufferSize: number;
  readonly maxVertexAttribs: number;
  readonly maxVertexUniformVectors: number;
  readonly maxFragmentUniformVectors: number;
  readonly maxTextureImageUnits: number;
  readonly maxColorAttachments: number;
  readonly maxSamples: number;
  readonly instancingSupported: boolean;
  readonly vaoSupported: boolean;
  readonly mrtSupported: boolean;
  readonly floatTexturesSupported: boolean;
  readonly anisotropicSupported: boolean;
  readonly maxAnisotropy: number;
  readonly extensions: ReadonlyArray<string>;
}

export interface WebGLContextConfig {
  readonly webglVersion?: WebGLVersionPreference;
  readonly antialias?: boolean;
  readonly alpha?: boolean;
  readonly depth?: boolean;
  readonly stencil?: boolean;
  readonly premultipliedAlpha?: boolean;
  readonly preserveDrawingBuffer?: boolean;
  readonly powerPreference?: PowerPreference;
  readonly failIfMajorPerformanceCaveat?: boolean;
  readonly maxDpr?: number;
  readonly autoResize?: boolean;
}

export type BlendPreset = 'none' | 'normal' | 'additive' | 'multiply' | 'premultiplied';

export type DepthCompareFunc =
  | 'never'
  | 'less'
  | 'equal'
  | 'lequal'
  | 'greater'
  | 'notequal'
  | 'gequal'
  | 'always';

export type StencilCompareFunc = DepthCompareFunc;

export type StencilOpAction =
  | 'keep'
  | 'zero'
  | 'replace'
  | 'incr'
  | 'incr-wrap'
  | 'decr'
  | 'decr-wrap'
  | 'invert';

export type CullFaceMode = 'none' | 'back' | 'front' | 'front-and-back';

export interface StencilStateConfig {
  readonly enabled: boolean;
  readonly func?: StencilCompareFunc;
  readonly ref?: number;
  readonly funcMask?: number;
  readonly writeMask?: number;
  readonly failOp?: StencilOpAction;
  readonly zFailOp?: StencilOpAction;
  readonly passOp?: StencilOpAction;
}

export interface DepthStateConfig {
  readonly test: boolean;
  readonly write?: boolean;
  readonly func?: DepthCompareFunc;
}

export interface ViewportRect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export interface ClearOptions {
  readonly color?: readonly [number, number, number, number];
  readonly depth?: number;
  readonly stencil?: number;
  readonly colorBuffer?: boolean;
  readonly depthBuffer?: boolean;
  readonly stencilBuffer?: boolean;
}

export interface PerformanceMetrics {
  readonly fps: number;
  readonly frameTimeMs: number;
  readonly drawCalls: number;
  readonly triangles: number;
  readonly frameCount: number;
  readonly activeResources: number;
}

export interface FrameContext {
  readonly frame: number;
  readonly elapsedTime: number;
  readonly deltaTime: number;
  readonly width: number;
  readonly height: number;
  readonly dpr: number;
}

export interface WebGLRendererOptions extends WebGLContextConfig {
  readonly debug?: boolean;
  readonly logLevel?: DebugLogLevel;
  readonly checkErrors?: boolean;
  readonly clearColor?: readonly [number, number, number, number];
}
