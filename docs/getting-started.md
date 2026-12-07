# Getting Started & Angular Integration

`ng-webgl` provides both a declarative `<ng-webgl-canvas>` component and a lightweight `canvas[ngWebgl]` directive. Both are **Standalone**, **Signal-driven**, **Zone-less compatible**, and **SSR/Hydration safe**.

## 1. Install

```bash
npm install ng-webgl
```

## 2. Option A: `<ng-webgl-canvas>` Component (with Optional Live HUD)

```html
<ng-webgl-canvas
  #gl="ngWebglCanvas"
  height="460px"
  webglVersion="auto"
  renderMode="continuous"
  [maxDpr]="2"
  [showHud]="true"
  (ready)="setupScene($event)"
  (frame)="renderScene($event)"
  (contextLost)="handleLost()"
  (contextRestored)="rebuildResources($event)"
/>

<button (click)="gl.pause()">Pause</button>
<button (click)="gl.resume()">Resume</button>
<button (click)="console.log(gl.inspectResources())">Inspect GPU Memory</button>
```

## 3. Option B: Direct `<canvas ngWebgl>` Directive

Keep complete control over `<canvas>` styling and attributes:

```html
<canvas
  #dir="ngWebgl"
  ngWebgl
  webglVersion="webgl2"
  renderMode="on-demand"
  (ready)="initPipeline($event)"
  (frame)="drawFrame($event)"
></canvas>

<button (click)="dir.requestRender()">Render Next Frame</button>
```

## 4. App-Wide Configuration (`provideNgWebGL`)

```typescript
import { ApplicationConfig, provideExperimentalZonelessChangeDetection } from '@angular/core';
import { provideNgWebGL } from 'ng-webgl/angular';

export const appConfig: ApplicationConfig = {
  providers: [
    provideExperimentalZonelessChangeDetection(),
    provideNgWebGL({
      webglVersion: 'webgl2',
      antialias: true,
      powerPreference: 'high-performance',
      maxDpr: 2,
      debug: false,
      showHud: true,
    }),
  ],
};
```

## 5. App-Wide Diagnostics (`NgWebGLService`)

```typescript
const service = inject(NgWebGLService);
console.log(service.rendererIds());
console.log(service.inspectAllResources());
```
