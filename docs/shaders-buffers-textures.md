# Shaders, Buffers, Textures & Framebuffers

## 1. Shaders & Program Reflection (`ng-webgl/shaders`)

Compile errors automatically display line-numbered GLSL source for instant debugging:

```typescript
import { ShaderProgram } from 'ng-webgl/shaders';

const program = new ShaderProgram(renderer, {
  label: 'mesh-shader',
  vertexSource: `...`,
  fragmentSource: `...`,
});

program.setUniforms({
  uTime: elapsed,
  uResolution: [renderer.width, renderer.height],
  uViewProjection: viewProjMat4,
  uAlbedoTex: 0,
});
```

## 2. Buffers, Unified VAO & Instanced Rendering (`ng-webgl/buffers`)

Works across both WebGL 2 and WebGL 1 (`OES_vertex_array_object` / `ANGLE_instanced_arrays`):

```typescript
import { VertexBuffer, IndexBuffer, VertexArray } from 'ng-webgl/buffers';

const quadVbo = new VertexBuffer(renderer, { data: new Float32Array([-1, -1, 1, -1, 1, 1, -1, 1]) });
const ibo = new IndexBuffer(renderer, { data: new Uint16Array([0, 1, 2, 2, 3, 0]) });
const instanceOffsets = new VertexBuffer(renderer, { data: new Float32Array(200), usage: 'dynamic' });

const vao = new VertexArray(renderer, 'instanced-quad')
  .addVertexBuffer(quadVbo, [{ location: 0, size: 2 }])
  .addVertexBuffer(instanceOffsets, [{ location: 1, size: 2, divisor: 1 }])
  .setIndexBuffer(ibo);

vao.bind();
renderer.drawElementsInstanced({ count: 6, instanceCount: 100 });
```

## 3. Textures & CubeMaps (`ng-webgl/textures`)

```typescript
import { Texture2D, CubeTexture } from 'ng-webgl/textures';

const diffuse = new Texture2D(renderer, {
  data: imageElement,
  wrapS: 'repeat',
  wrapT: 'repeat',
  minFilter: 'linear-mipmap-linear',
  generateMipmap: true,
});
diffuse.bind(0);

const skybox = new CubeTexture(renderer, {
  size: 512,
  faces: { posX, negX, posY, negY, posZ, negZ },
  generateMipmap: true,
});
```

## 4. Framebuffers & Multiple Render Targets (MRT)

```typescript
import { Framebuffer, Renderbuffer } from 'ng-webgl/buffers';

const albedoTarget = new Texture2D(renderer, { width: 1024, height: 1024 });
const normalTarget = new Texture2D(renderer, { width: 1024, height: 1024 });
const depthStencil = new Renderbuffer(renderer, { width: 1024, height: 1024, format: 'depth24-stencil8' });

const gBuffer = new Framebuffer(renderer, 'gbuffer')
  .attachColorTexture(0, albedoTarget)
  .attachColorTexture(1, normalTarget)
  .attachDepthRenderbuffer(depthStencil, true);

gBuffer.assertComplete();
```
