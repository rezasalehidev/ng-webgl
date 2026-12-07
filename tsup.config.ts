import { defineConfig } from 'tsup';

export default defineConfig({
  entry: {
    index: 'src/index.ts',
    'core/index': 'src/core/index.ts',
    'shaders/index': 'src/shaders/index.ts',
    'textures/index': 'src/textures/index.ts',
    'buffers/index': 'src/buffers/index.ts',
    'rendering/index': 'src/rendering/index.ts',
    'angular/index': 'src/angular/index.ts',
  },
  format: ['esm', 'cjs'],
  dts: true,
  sourcemap: true,
  clean: true,
  splitting: false,
  treeshake: true,
  external: ['@angular/common', '@angular/core', 'rxjs'],
  target: 'es2022',
});
