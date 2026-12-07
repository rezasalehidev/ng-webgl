export {
  detectGPUCapabilities,
  isWebGL2Context,
  resolveCapabilityBridges,
  type CapabilityBridges,
  type WebGLDrawBuffersExtension,
  type WebGLInstancingExtension,
  type WebGLVAOExtension,
} from './capabilities';
export { WebGLContextManager, type ContextLifecycleCallbacks } from './context';
export {
  checkGLError,
  ContextCreationError,
  ContextLostError,
  formatGlslWithLineNumbers,
  FramebufferError,
  NgWebGLError,
  ProgramLinkError,
  ShaderCompileError,
} from './errors';
export { WebGLLogger, type LogSink } from './logger';
export { PipelineStateManager } from './pipeline-state';
export {
  WebGLRenderer,
  type DrawArraysParams,
  type DrawElementsParams,
  type DrawInstancedArraysParams,
  type DrawInstancedElementsParams,
} from './renderer';
export { allocateResourceId, ResourceRegistry } from './resource-registry';
export type {
  AnyWebGLContext,
  BlendPreset,
  ClearOptions,
  CullFaceMode,
  DebugLogLevel,
  DepthCompareFunc,
  DepthStateConfig,
  DisposableResource,
  FrameContext,
  GPUCapabilities,
  PerformanceMetrics,
  RenderMode,
  ResourceInspectionReport,
  ResourceKind,
  ResourceSnapshotEntry,
  StencilCompareFunc,
  StencilOpAction,
  StencilStateConfig,
  ViewportRect,
  WebGLContextConfig,
  WebGLRendererOptions,
  WebGLVersionPreference,
} from './types';
