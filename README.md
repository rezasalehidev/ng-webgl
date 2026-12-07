<div align="center">

# ng-webgl

**A Lightweight WebGL 1 & WebGL 2 Engine and Angular Signal Framework**

WebGL 1/2 Unified Engine · Context Lost/Restored Recovery · Shader Reflection · VAO & Instancing · Textures & CubeMaps · FBO & Multiple Render Targets · Multi-Pass Pipeline · Standalone Angular Signals · Zone-less & SSR-Safe

[![npm version](https://img.shields.io/badge/npm-ng--webgl-4f46e5?style=flat-square)](https://www.npmjs.com/package/ng-webgl)
[![Angular](https://img.shields.io/badge/Angular-17.2%2B%20%7C%2018%20%7C%2019-dd0031?style=flat-square)](https://angular.dev)
[![WebGL](https://img.shields.io/badge/WebGL-1.0%20%26%202.0-10b981?style=flat-square)](#-architecture)
[![Zoneless & SSR](https://img.shields.io/badge/Zoneless%20%26%20SSR-Safe-0ea5e9?style=flat-square)](#-angular-integration)
[![License: MIT](https://img.shields.io/badge/License-MIT-slate?style=flat-square)](./LICENSE)

</div>

---

## Visual Preview

![Live Instanced WebGL 2 Shader Scene & GPU Resource Inspector](./docs/screenshots/ng-webgl-showcase.jpg)

![Declarative Angular Canvas + Offscreen FBO Render Passes](./docs/screenshots/ng-webgl-demos-and-angular.jpg)

---

## Architecture & Modular Subpaths

Import everything from `ng-webgl`, or tree-shake cleanly via dedicated subpath packages:

| Entrypoint | Purpose | Angular Required? |
| :--- | :--- | :--- |
| `ng-webgl/core` | `WebGLRenderer`, Context Lifecycle, GPU Capabilities, `ResourceRegistry`, `PipelineStateManager`, Errors, Logger | No |
| `ng-webgl/shaders` | `ShaderProgram`, `WebGLShaderModule`, line-numbered GLSL compile diagnostics, Uniform/Attribute reflection | No |
| `ng-webgl/buffers` | `VertexBuffer`, `IndexBuffer`, `VertexArray` (VAO + Instancing), `Framebuffer` (MRT), `Renderbuffer` | No |
| `ng-webgl/textures` | `Texture2D`, `CubeTexture` (6-face cubemap), filtering, mipmaps, resize | No |
| `ng-webgl/rendering` | `RenderLoop` (`continuous` / `on-demand`, `pause`/`resume`), `RenderPassPipeline`, `PerformanceMonitor` | No |
| `ng-webgl/angular` | `<ng-webgl-canvas>`, `canvas[ngWebgl]`, `provideNgWebGL`, `NgWebGLService` (Signals, Zone-less, SSR-safe) | Yes (17.2+) |

---

## Full Feature Release Checklist

- **WebGL Core:** WebGL 2 with WebGL 1 fallback, Context Creation & Lifecycle, GPU Hardware Capabilities (`detectGPUCapabilities`), `webglcontextlost` / `webglcontextrestored`, `checkGLError`, Structured `WebGLLogger`, `ResourceRegistry` & **Resource Inspector** (`inspectResources()`).
- **Graphics Engine:** Shader compile diagnostics with GLSL line numbers, active uniform/attribute reflection & typed `setUniforms()`, Vertex/Index Buffers, unified VAOs (`OES_vertex_array_object` fallback), Instanced Rendering (`drawArraysInstanced` / `drawElementsInstanced` + `divisor`), `Texture2D` & `CubeTexture`, `Framebuffer` & `Renderbuffer` with Multiple Render Targets (`gl.drawBuffers`), Viewport/Scissor, Blending presets, Depth & Stencil states.
- **Rendering & Animation:** `requestAnimationFrame` loop with clamped `deltaTime`, `elapsedTime`, smooth FPS & frame metrics, ordered multi-pass `RenderPassPipeline`, `ResizeObserver` + clamped `devicePixelRatio`, `pause()` / `resume()`, **On-demand rendering** (`requestRender()`).
- **Angular Integration:** Standalone component `<ng-webgl-canvas>` with live HUD overlay & `[ngWebgl]` directive, Angular Signals, `provideNgWebGL()` DI config, Zone-less (`runOutsideAngular` optional) & SSR/Hydration safe (`isPlatformBrowser` + `afterNextRender`).

---

## Installation

```bash
npm install ng-webgl
```

---

## Quick Start (Angular Standalone + Signals)

```typescript
import { Component } from '@angular/core';
import {
  NgWebglCanvasComponent,
  type FrameContext,
  type WebGLRenderer,
} from 'ng-webgl/angular';
import { ShaderProgram } from 'ng-webgl/shaders';
import { VertexBuffer, VertexArray } from 'ng-webgl/buffers';

@Component({
  selector: 'app-triangle-demo',
  standalone: true,
  imports: [NgWebglCanvasComponent],
  template: `
    <ng-webgl-canvas
      height="420px"
      webglVersion="webgl2"
      [showHud]="true"
      (ready)="onReady($event)"
      (frame)="onFrame($event)"
    />
  `,
})
export class TriangleDemoComponent {
  private renderer?: WebGLRenderer;
  private program?: ShaderProgram;
  private vao?: VertexArray;

  onReady(renderer: WebGLRenderer): void {
    this.renderer = renderer;
    this.program = new ShaderProgram(renderer, {
      vertexSource: `#version 300 es
        in vec2 aPos;
        uniform float uTime;
        void main() {
          gl_Position = vec4(aPos * (0.75 + 0.1 * sin(uTime)), 0.0, 1.0);
        }`,
      fragmentSource: `#version 300 es
        precision highp float;
        out vec4 outColor;
        void main() { outColor = vec4(0.31, 0.27, 0.9, 1.0); }`,
    });

    const vbo = new VertexBuffer(renderer, {
      data: new Float32Array([0, 0.7, -0.7, -0.6, 0.7, -0.6]),
    });
    this.vao = new VertexArray(renderer).addVertexBuffer(vbo, [{ location: 0, size: 2 }]);
  }

  onFrame(frame: FrameContext): void {
    if (!this.renderer || !this.program || !this.vao) return;
    this.renderer.beginFrame({ color: [0.02, 0.03, 0.09, 1], colorBuffer: true });
    this.program.use().setUniform('uTime', frame.elapsedTime);
    this.vao.bind();
    this.renderer.drawArrays({ count: 3 });
  }
}
```

---

## Documentation Guides

- [**Getting Started & Angular Integration**](./docs/getting-started.md) — `<ng-webgl-canvas>`, `canvas[ngWebgl]`, `provideNgWebGL`, `NgWebGLService`, Zone-less & SSR
- [**WebGL Core, Context Lifecycle & Debugging**](./docs/core-and-context.md) — GPU capabilities, `webglcontextlost`/`restored`, `PipelineStateManager`, Resource Inspector
- [**Shaders, Buffers, Textures & Framebuffers**](./docs/shaders-buffers-textures.md) — `ShaderProgram`, Instanced VAOs, `Texture2D`, `CubeTexture`, MRT Framebuffers
- [**Render Loop, Passes & Live Demos**](./docs/rendering-and-demos.md) — `RenderLoop`, On-Demand mode, `RenderPassPipeline`, Instancing & Post-Processing demos

---

## Development & Testing

```bash
pnpm install
pnpm run typecheck
pnpm test
pnpm run build
```

## License

MIT © [Reza Salehi](./LICENSE)
