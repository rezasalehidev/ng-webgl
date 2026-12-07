import { InjectionToken, type EnvironmentProviders, makeEnvironmentProviders } from '@angular/core';
import type { DebugLogLevel, RenderMode, WebGLVersionPreference } from '../core/types';

export interface NgWebGLModuleConfig {
  readonly webglVersion?: WebGLVersionPreference;
  readonly antialias?: boolean;
  readonly alpha?: boolean;
  readonly depth?: boolean;
  readonly stencil?: boolean;
  readonly powerPreference?: 'default' | 'high-performance' | 'low-power';
  readonly maxDpr?: number;
  readonly renderMode?: RenderMode;
  readonly debug?: boolean;
  readonly logLevel?: DebugLogLevel;
  readonly showHud?: boolean;
}

export const DEFAULT_NG_WEBGL_CONFIG: Required<NgWebGLModuleConfig> = {
  webglVersion: 'auto',
  antialias: true,
  alpha: true,
  depth: true,
  stencil: false,
  powerPreference: 'default',
  maxDpr: 2,
  renderMode: 'continuous',
  debug: false,
  logLevel: 'warn',
  showHud: false,
};

export const NG_WEBGL_CONFIG = new InjectionToken<NgWebGLModuleConfig>('NG_WEBGL_CONFIG');

/**
 * Registers application-wide defaults for all `<ng-webgl-canvas>` and `[ngWebgl]` instances.
 */
export function provideNgWebGL(config: NgWebGLModuleConfig): EnvironmentProviders {
  return makeEnvironmentProviders([
    {
      provide: NG_WEBGL_CONFIG,
      useValue: config,
    },
  ]);
}
