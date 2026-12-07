# Render Loop, Multi-Pass Pipeline & Demos

![Declarative Angular Canvas + Offscreen FBO Render Passes](./screenshots/ng-webgl-demos-and-angular.jpg)

## 1. Continuous vs On-Demand Render Loop (`ng-webgl/rendering`)

Use `'on-demand'` for CAD viewers, charts, or UI canvases that only redraw when data/camera changes:

```typescript
import { RenderLoop } from 'ng-webgl/rendering';

const loop = new RenderLoop(renderer, {
  mode: 'on-demand',
  maxDeltaSec: 0.05,
  onFrame: ({ deltaTime, elapsedTime }) => {
    renderScene(deltaTime, elapsedTime);
  },
});

loop.start();
loop.requestRender(); // Draws exactly 1 frame when needed!
```

## 2. Multi-Pass Rendering Graph (`RenderPassPipeline`)

```typescript
import { RenderPassPipeline } from 'ng-webgl/rendering';

const pipeline = new RenderPassPipeline()
  .addPass({
    name: 'scene-to-fbo',
    order: 1,
    target: offscreenFbo,
    clear: { color: [0.02, 0.04, 0.1, 1], colorBuffer: true, depthBuffer: true },
    execute: (r, frame) => drawGeometryPass(r, frame),
  })
  .addPass({
    name: 'post-vignette',
    order: 2,
    target: null, // Default backbuffer screen
    clear: { color: [0, 0, 0, 1], colorBuffer: true },
    execute: (r) => drawFullscreenQuadWithTexture(r, offscreenTexture),
  });
```

Toggle individual passes dynamically at runtime:

```typescript
pipeline.setPassEnabled('post-vignette', false);
```
