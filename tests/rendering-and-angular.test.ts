import { DestroyRef, PLATFORM_ID, provideExperimentalZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { NgWebglCanvasComponent } from '../src/angular/webgl-canvas.component';
import { provideNgWebGL } from '../src/angular/tokens';
import { NgWebGLService } from '../src/angular/webgl.service';
import { WebGLRenderer } from '../src/core/renderer';
import { RenderLoop } from '../src/rendering/render-loop';
import { RenderPassPipeline } from '../src/rendering/render-pass';

function createMinimalWebGL2Canvas(): HTMLCanvasElement {
  const gl = {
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
    COLOR_BUFFER_BIT: 0x4000,
    DEPTH_BUFFER_BIT: 0x0100,
    FRAMEBUFFER: 0x8d40,
    isContextLost: () => false,
    getError: () => 0,
    getSupportedExtensions: () => [],
    getExtension: () => null,
    getParameter: (p: number) => (p === 0x8cdf ? 8 : 16),
    viewport: () => {},
    clear: () => {},
    bindFramebuffer: () => {},
    createVertexArray: () => ({}),
    drawArraysInstanced: () => {},
  };
  return {
    width: 640,
    height: 360,
    clientWidth: 640,
    clientHeight: 360,
    getContext: (type: string) => (type === 'webgl2' ? gl : null),
    addEventListener: () => {},
    removeEventListener: () => {},
  } as unknown as HTMLCanvasElement;
}

describe('ng-webgl Rendering Loop, Multi-Pass Pipeline & Angular Integration', () => {
  afterEach(() => {
    TestBed.resetTestingModule();
  });

  it('executes ordered multi-pass RenderPassPipeline and tracks RenderLoop metrics & pause/resume', () => {
    const canvas = createMinimalWebGL2Canvas();
    const renderer = new WebGLRenderer(canvas);
    const executionOrder: string[] = [];

    const pipeline = new RenderPassPipeline()
      .addPass({
        name: 'post-bloom',
        order: 20,
        execute: () => executionOrder.push('bloom'),
      })
      .addPass({
        name: 'shadow-map',
        order: 5,
        clear: { depthBuffer: true },
        execute: () => executionOrder.push('shadow'),
      })
      .addPass({
        name: 'disabled-debug',
        order: 30,
        enabled: false,
        execute: () => executionOrder.push('debug'),
      });

    const loop = new RenderLoop(renderer, {
      mode: 'on-demand',
      onFrame: (frame) => pipeline.execute(renderer, frame),
    });

    loop.requestRender();
    expect(executionOrder).toEqual(['shadow', 'bloom']);
    expect(loop.metrics.snapshot().frameCount).toBe(1);

    loop.pause();
    expect(loop.isPaused).toBe(true);
    loop.resume();
    expect(loop.isPaused).toBe(false);
    loop.stop();
    renderer.dispose();
  });

  it('integrates with Angular DI, Signals, Zone-less mode, and SSR safely without crashing', async () => {
    // 1. SSR Safety Check (server platform never touches WebGL/DOM)
    TestBed.configureTestingModule({
      providers: [
        provideExperimentalZonelessChangeDetection(),
        provideNgWebGL({ showHud: true, webglVersion: 'webgl2' }),
        { provide: DestroyRef, useValue: { onDestroy: () => () => {} } },
        { provide: PLATFORM_ID, useValue: 'server' },
      ],
    });
    const ssrCanvas = TestBed.runInInjectionContext(() => new NgWebglCanvasComponent());
    expect(ssrCanvas.resolvedShowHud()).toBe(true);
    expect(ssrCanvas.initializeOnCanvas({} as HTMLCanvasElement)).toBeNull();
    expect(ssrCanvas.isReady()).toBe(false);
    TestBed.resetTestingModule();

    // 2. Browser Lifecycle Check + NgWebGLService Registry
    TestBed.configureTestingModule({
      providers: [
        provideExperimentalZonelessChangeDetection(),
        provideNgWebGL({ renderMode: 'on-demand' }),
        { provide: DestroyRef, useValue: { onDestroy: () => () => {} } },
        { provide: PLATFORM_ID, useValue: 'browser' },
      ],
    });

    const service = TestBed.inject(NgWebGLService);
    const comp = TestBed.runInInjectionContext(() => new NgWebglCanvasComponent());
    const canvas = createMinimalWebGL2Canvas();

    const readySpy = vi.fn();
    const sub = comp.ready.subscribe(readySpy);

    const renderer = comp.initializeOnCanvas(canvas);
    expect(renderer).not.toBeNull();
    expect(comp.isReady()).toBe(true);
    expect(comp.capabilities()?.webglVersion).toBe(2);
    expect(readySpy).toHaveBeenCalledTimes(1);
    expect(service.rendererIds().length).toBe(1);

    comp.dispose();
    expect(service.rendererIds()).toHaveLength(0);
    sub.unsubscribe();
  });

  it('compiles NgWebglCanvasComponent template cleanly via @angular/compiler', async () => {
    const { parseTemplate } = await import('@angular/compiler');
    const { NG_WEBGL_CANVAS_TEMPLATE } = await import('../src/angular/webgl-canvas.component');
    const parsed = parseTemplate(NG_WEBGL_CANVAS_TEMPLATE, 'ng-webgl-canvas.component.html');
    expect(parsed.errors ?? []).toEqual([]);
    expect(parsed.nodes.length).toBeGreaterThan(0);
  });
});
