import type { AnyWebGLContext } from './types';

export class NgWebGLError extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(`[ng-webgl:${code}] ${message}`);
    this.name = 'NgWebGLError';
    this.code = code;
  }
}

export class ContextCreationError extends NgWebGLError {
  constructor(message: string) {
    super('CONTEXT_CREATION_FAILED', message);
    this.name = 'ContextCreationError';
  }
}

export class ContextLostError extends NgWebGLError {
  constructor(message = 'WebGL rendering context has been lost.') {
    super('CONTEXT_LOST', message);
    this.name = 'ContextLostError';
  }
}

export function formatGlslWithLineNumbers(source: string): string {
  return source
    .split('\n')
    .map((line, index) => `${String(index + 1).padStart(4, ' ')} | ${line}`)
    .join('\n');
}

export class ShaderCompileError extends NgWebGLError {
  readonly shaderType: 'vertex' | 'fragment';
  readonly infoLog: string;
  readonly source: string;

  constructor(params: {
    readonly shaderType: 'vertex' | 'fragment';
    readonly infoLog: string;
    readonly source: string;
  }) {
    const numbered = formatGlslWithLineNumbers(params.source);
    super(
      'SHADER_COMPILE_FAILED',
      `Failed to compile ${params.shaderType} shader:\n${params.infoLog}\n\nSource:\n${numbered}`,
    );
    this.name = 'ShaderCompileError';
    this.shaderType = params.shaderType;
    this.infoLog = params.infoLog;
    this.source = params.source;
  }
}

export class ProgramLinkError extends NgWebGLError {
  readonly infoLog: string;

  constructor(infoLog: string) {
    super('PROGRAM_LINK_FAILED', `Failed to link WebGLProgram:\n${infoLog}`);
    this.name = 'ProgramLinkError';
    this.infoLog = infoLog;
  }
}

export class FramebufferError extends NgWebGLError {
  readonly statusCode: number;

  constructor(statusCode: number, statusName: string) {
    super(
      'FRAMEBUFFER_INCOMPLETE',
      `Framebuffer completeness check failed: ${statusName} (0x${statusCode.toString(16)})`,
    );
    this.name = 'FramebufferError';
    this.statusCode = statusCode;
  }
}

const GL_ERROR_NAMES: Readonly<Record<number, string>> = {
  0x0500: 'INVALID_ENUM',
  0x0501: 'INVALID_VALUE',
  0x0502: 'INVALID_OPERATION',
  0x0505: 'OUT_OF_MEMORY',
  0x0506: 'INVALID_FRAMEBUFFER_OPERATION',
  0x9242: 'CONTEXT_LOST_WEBGL',
};

/**
 * Polls `gl.getError()` and throws a descriptive `NgWebGLError` when debug checks are active.
 */
export function checkGLError(gl: AnyWebGLContext, operationLabel?: string): void {
  const err = gl.getError();
  if (err === gl.NO_ERROR) return;
  const errName = GL_ERROR_NAMES[err] ?? `UNKNOWN_0x${err.toString(16)}`;
  const prefix = operationLabel ? `During "${operationLabel}": ` : '';
  throw new NgWebGLError('GL_ERROR', `${prefix}WebGL raised ${errName} (${err}).`);
}
