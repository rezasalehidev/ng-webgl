import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const distDir = path.join(rootDir, 'dist');

const SHARED_INPUTS = [
  'contextId',
  'webglVersion',
  'antialias',
  'alpha',
  'depth',
  'stencil',
  'preserveDrawingBuffer',
  'powerPreference',
  'maxDpr',
  'renderMode',
  'autoResize',
  'paused',
  'debug',
  'clearColor',
];

const CANVAS_INPUTS = [...SHARED_INPUTS, 'height', 'showHud'];

const SHARED_OUTPUTS = {
  ready: 'ready',
  frame: 'frame',
  resized: 'resized',
  contextLost: 'contextLost',
  contextRestored: 'contextRestored',
  webglError: 'webglError',
};

function buildInputsObject(names) {
  return `{\n${names
    .map(
      (n) =>
        `    ${n}: { classPropertyName: "${n}", publicName: "${n}", isSignal: true, isRequired: false, transformFunction: null }`,
    )
    .join(',\n')}\n  }`;
}

function ensureNgCoreImport(source, isEsm) {
  if (source.includes('__ngCore')) return source;
  const imp = isEsm
    ? `import * as __ngCore from '@angular/core';\n`
    : `const __ngCore = require('@angular/core');\n`;
  if (!isEsm && source.startsWith('"use strict";')) {
    return source.replace('"use strict";\n', `"use strict";\n${imp}`);
  }
  return `${imp}${source}`;
}

function buildServiceBlock(isEsm) {
  const ref = isEsm ? 'NgWebGLService' : 'exports.NgWebGLService';
  return `${ref}.ɵfac = __ngCore.ɵɵngDeclareFactory({
  minVersion: "12.0.0",
  version: "19.2.25",
  ngImport: __ngCore,
  type: ${ref},
  deps: [],
  target: __ngCore.ɵɵFactoryTarget.Injectable
});
${ref}.ɵprov = __ngCore.ɵɵngDeclareInjectable({
  minVersion: "12.0.0",
  version: "19.2.25",
  ngImport: __ngCore,
  type: ${ref},
  providedIn: "root"
});`;
}

function buildDirectiveBlock(isEsm) {
  const ref = isEsm ? 'NgWebglDirective' : 'exports.NgWebglDirective';
  return `${ref}.ɵfac = __ngCore.ɵɵngDeclareFactory({
  minVersion: "12.0.0",
  version: "19.2.25",
  ngImport: __ngCore,
  type: ${ref},
  deps: [],
  target: __ngCore.ɵɵFactoryTarget.Directive
});
${ref}.ɵdir = __ngCore.ɵɵngDeclareDirective({
  minVersion: "17.2.0",
  version: "19.2.25",
  type: ${ref},
  isStandalone: true,
  selector: "canvas[ngWebgl]",
  inputs: ${buildInputsObject(SHARED_INPUTS)},
  outputs: ${JSON.stringify(SHARED_OUTPUTS)},
  exportAs: ["ngWebgl"],
  ngImport: __ngCore
});`;
}

function buildComponentBlock(isEsm) {
  const ref = isEsm ? 'NgWebglCanvasComponent' : 'exports.NgWebglCanvasComponent';
  return `${ref}.ɵfac = __ngCore.ɵɵngDeclareFactory({
  minVersion: "12.0.0",
  version: "19.2.25",
  ngImport: __ngCore,
  type: ${ref},
  deps: [],
  target: __ngCore.ɵɵFactoryTarget.Component
});
${ref}.ɵcmp = __ngCore.ɵɵngDeclareComponent({
  minVersion: "17.2.0",
  version: "19.2.25",
  type: ${ref},
  isStandalone: true,
  selector: "ng-webgl-canvas",
  inputs: ${buildInputsObject(CANVAS_INPUTS)},
  outputs: ${JSON.stringify(SHARED_OUTPUTS)},
  viewQueries: [
    { propertyName: "canvasRef", first: true, predicate: ["glCanvas"], descendants: true, isSignal: true }
  ],
  exportAs: ["ngWebglCanvas"],
  ngImport: __ngCore,
  template: NG_WEBGL_CANVAS_TEMPLATE,
  styles: [NG_WEBGL_CANVAS_STYLES],
  changeDetection: __ngCore.ChangeDetectionStrategy.OnPush,
  encapsulation: __ngCore.ViewEncapsulation.None
});`;
}

function patchBundle(filePath, isEsm) {
  if (!fs.existsSync(filePath)) return;
  let source = fs.readFileSync(filePath, 'utf8');
  source = ensureNgCoreImport(source, isEsm);

  const svcPat = /(?:exports\.)?NgWebGLService\s*=\s*__decorateClass\(\[[\s\S]*?\],\s*(?:exports\.)?NgWebGLService\);/;
  const dirPat = /(?:exports\.)?NgWebglDirective\s*=\s*__decorateClass\(\[[\s\S]*?\],\s*(?:exports\.)?NgWebglDirective\);/;
  const cmpPat = /(?:exports\.)?NgWebglCanvasComponent\s*=\s*__decorateClass\(\[[\s\S]*?\],\s*(?:exports\.)?NgWebglCanvasComponent\);/;

  if (!svcPat.test(source) || !dirPat.test(source) || !cmpPat.test(source)) {
    throw new Error(`Could not locate Angular decorate blocks in ${filePath}`);
  }

  source = source
    .replace(svcPat, buildServiceBlock(isEsm))
    .replace(dirPat, buildDirectiveBlock(isEsm))
    .replace(cmpPat, buildComponentBlock(isEsm));

  fs.writeFileSync(filePath, source);
}

function patchDts(filePath) {
  if (!fs.existsSync(filePath)) return;
  let dts = fs.readFileSync(filePath, 'utf8');

  if (!dts.includes('static ɵprov:') && /declare class NgWebGLService\s*\{/.test(dts)) {
    dts = dts.replace(
      /declare class NgWebGLService\s*\{/,
      (m) => `${m}
    static ɵfac: _angular_core.ɵɵFactoryDeclaration<NgWebGLService, never>;
    static ɵprov: _angular_core.ɵɵInjectableDeclaration<NgWebGLService>;`,
    );
  }

  if (!dts.includes('static ɵdir:') && /declare class NgWebglDirective\s*\{/.test(dts)) {
    const inputsType = SHARED_INPUTS.map(
      (n) => `"${n}": { readonly alias: "${n}"; readonly required: false; }`,
    ).join('; ');
    const outputsType = Object.keys(SHARED_OUTPUTS)
      .map((n) => `"${n}": "${n}"`)
      .join('; ');
    dts = dts.replace(
      /declare class NgWebglDirective\s*\{/,
      (m) => `${m}
    static ɵfac: _angular_core.ɵɵFactoryDeclaration<NgWebglDirective, never>;
    static ɵdir: _angular_core.ɵɵDirectiveDeclaration<NgWebglDirective, "canvas[ngWebgl]", ["ngWebgl"], { ${inputsType} }, { ${outputsType} }, never, never, true, never>;`,
    );
  }

  if (!dts.includes('static ɵcmp:') && /declare class NgWebglCanvasComponent\s*\{/.test(dts)) {
    const inputsType = CANVAS_INPUTS.map(
      (n) => `"${n}": { readonly alias: "${n}"; readonly required: false; }`,
    ).join('; ');
    const outputsType = Object.keys(SHARED_OUTPUTS)
      .map((n) => `"${n}": "${n}"`)
      .join('; ');
    dts = dts.replace(
      /declare class NgWebglCanvasComponent\s*\{/,
      (m) => `${m}
    static ɵfac: _angular_core.ɵɵFactoryDeclaration<NgWebglCanvasComponent, never>;
    static ɵcmp: _angular_core.ɵɵComponentDeclaration<NgWebglCanvasComponent, "ng-webgl-canvas", ["ngWebglCanvas"], { ${inputsType} }, { ${outputsType} }, never, never, true, never>;`,
    );
  }

  fs.writeFileSync(filePath, dts);
}

for (const rel of ['index.js', 'angular/index.js']) {
  patchBundle(path.join(distDir, rel), true);
}
for (const rel of ['index.cjs', 'angular/index.cjs']) {
  patchBundle(path.join(distDir, rel), false);
}
for (const rel of ['index.d.ts', 'index.d.cts', 'angular/index.d.ts', 'angular/index.d.cts']) {
  patchDts(path.join(distDir, rel));
}
console.log('Emitted Angular Ivy partial declarations into dist/ and dist/angular/.');
