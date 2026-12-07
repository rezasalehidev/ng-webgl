# WebGL Core, Context Lifecycle & Debugging

![Live Instanced WebGL 2 Shader Scene & GPU Resource Inspector](./screenshots/ng-webgl-showcase.jpg)

## 1. Pure TypeScript Usage (No Angular Needed)

```typescript
import { WebGLRenderer } from 'ng-webgl/core';

const canvas = document.querySelector<HTMLCanvasElement>('#scene')!;
const renderer = new WebGLRenderer(
  canvas,
  {
    webglVersion: 'auto', // Prefers WebGL 2, automatically falls back to WebGL 1
    antialias: true,
    powerPreference: 'high-performance',
    maxDpr: 2,
    debug: true, // Enables GLSL & draw error checking + debug logs
  },
  {
    onLost: () => console.warn('GPU context lost — pausing renderers'),
    onRestored: () => rebuildGpuBuffers(),
    onResize: (w, h, dpr) => console.log(`Resized to ${w}x${h} @${dpr}x`),
  },
);
```

## 2. Inspecting Hardware Capabilities

```typescript
const caps = renderer.capabilities;
// {
//   webglVersion: 2,
//   maxTextureSize: 16384,
//   maxColorAttachments: 8,
//   instancingSupported: true,
//   vaoSupported: true,
//   mrtSupported: true,
//   floatTexturesSupported: true,
//   extensions: [...]
// }
```

## 3. Pipeline State Management (`renderer.pipeline`)

```typescript
renderer.pipeline.setViewport({ x: 0, y: 0, width: renderer.width, height: renderer.height });
renderer.pipeline.setScissor({ x: 16, y: 16, width: 400, height: 300 });
renderer.pipeline.setBlend('normal'); // 'none' | 'normal' | 'additive' | 'multiply' | 'premultiplied'
renderer.pipeline.setDepth({ test: true, write: true, func: 'lequal' });
renderer.pipeline.setStencil({ enabled: true, func: 'equal', ref: 1 });
renderer.pipeline.setCullFace('back');
```

## 4. GPU Resource Inspector & Clean Disposal

Every `ShaderProgram`, `VertexBuffer`, `IndexBuffer`, `VertexArray`, `Texture2D`, `CubeTexture`, `Framebuffer`, and `Renderbuffer` registers automatically with `renderer.resources`:

```typescript
console.log(renderer.inspectResources());
// { totalActive: 6, totalEstimatedBytes: 1049856, byKind: { texture: 2, framebuffer: 1, ... }, resources: [...] }

// Frees every tracked GPU object cleanly when your view or component destroys:
renderer.dispose();
```
