import type { DebugLogLevel } from './types';

const LEVEL_PRIORITY: Readonly<Record<DebugLogLevel, number>> = {
  silent: 0,
  error: 1,
  warn: 2,
  info: 3,
  debug: 4,
};

export interface LogSink {
  error(msg: string, meta?: unknown): void;
  warn(msg: string, meta?: unknown): void;
  info(msg: string, meta?: unknown): void;
  debug(msg: string, meta?: unknown): void;
}

export class WebGLLogger {
  private level: DebugLogLevel;
  private readonly sink: LogSink;

  constructor(level: DebugLogLevel = 'warn', sink: LogSink = console) {
    this.level = level;
    this.sink = sink;
  }

  setLevel(level: DebugLogLevel): void {
    this.level = level;
  }

  getLevel(): DebugLogLevel {
    return this.level;
  }

  private shouldLog(target: DebugLogLevel): boolean {
    return LEVEL_PRIORITY[this.level] >= LEVEL_PRIORITY[target];
  }

  error(message: string, meta?: unknown): void {
    if (!this.shouldLog('error')) return;
    if (meta !== undefined) this.sink.error(`[ng-webgl] ${message}`, meta);
    else this.sink.error(`[ng-webgl] ${message}`);
  }

  warn(message: string, meta?: unknown): void {
    if (!this.shouldLog('warn')) return;
    if (meta !== undefined) this.sink.warn(`[ng-webgl] ${message}`, meta);
    else this.sink.warn(`[ng-webgl] ${message}`);
  }

  info(message: string, meta?: unknown): void {
    if (!this.shouldLog('info')) return;
    if (meta !== undefined) this.sink.info(`[ng-webgl] ${message}`, meta);
    else this.sink.info(`[ng-webgl] ${message}`);
  }

  debug(message: string, meta?: unknown): void {
    if (!this.shouldLog('debug')) return;
    if (meta !== undefined) this.sink.debug(`[ng-webgl] ${message}`, meta);
    else this.sink.debug(`[ng-webgl] ${message}`);
  }
}
