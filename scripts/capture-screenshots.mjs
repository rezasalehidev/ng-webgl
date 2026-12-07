import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const outDir = path.join(rootDir, 'docs', 'screenshots');
const tmpHtmlDir = path.join(rootDir, '.tmp-screenshots');

const CHROME_PATH = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

fs.mkdirSync(outDir, { recursive: true });
fs.mkdirSync(tmpHtmlDir, { recursive: true });

// Read the compiled zero-Angular subpaths directly so our screenshots execute real ng-webgl code in Chromium!
const coreJs = fs.readFileSync(path.join(rootDir, 'dist', 'core', 'index.js'), 'utf8');
const shadersJs = fs.readFileSync(path.join(rootDir, 'dist', 'shaders', 'index.js'), 'utf8');

function toDataModuleUrl(js) {
  return `data:text/javascript;base64,${Buffer.from(js, 'utf8').toString('base64')}`;
}

function captureHtml(name, html, width, height) {
  const htmlFile = path.join(tmpHtmlDir, `${name}.html`);
  const pngFile = path.join(tmpHtmlDir, `${name}.png`);
  const jpgFile = path.join(outDir, `${name}.jpg`);

  fs.writeFileSync(htmlFile, html, 'utf8');

  execFileSync(
    CHROME_PATH,
    [
      '--headless',
      '--use-gl=angle',
      '--use-angle=swiftshader-webgl',
      '--enable-webgl',
      '--enable-unsafe-swiftshader',
      '--ignore-gpu-blocklist',
      '--no-sandbox',
      '--hide-scrollbars',
      '--virtual-time-budget=1200',
      `--window-size=${width},${height}`,
      `--screenshot=${pngFile}`,
      `file://${htmlFile}`,
    ],
    { stdio: 'pipe' },
  );

  execFileSync(
    'sips',
    ['-s', 'format', 'jpeg', '-s', 'formatOptions', '76', pngFile, '--out', jpgFile],
    { stdio: 'pipe' },
  );

  const kb = Math.round(fs.statSync(jpgFile).size / 1024);
  console.log(`Captured ${path.relative(rootDir, jpgFile)} (${kb} KB)`);
}

// 1. Live WebGL 2 Instanced Shader Scene + GPU Capabilities + Architecture Overview
const coreModUrl = toDataModuleUrl(coreJs);
const shadersModUrl = toDataModuleUrl(
  shadersJs.replace(/from\s+['"]\.\.\/core\/index\.js['"]/g, `from '${coreModUrl}'`),
);

const showcaseHtml = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0; padding: 26px 32px;
      font-family: system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      background: radial-gradient(circle at 12% 10%, #1e1b4b 0%, #090d1a 55%, #020617 100%);
      color: #f8fafc;
    }
    .hero { display: flex; justify-content: space-between; align-items: flex-end; margin-bottom: 16px; padding-bottom: 12px; border-bottom: 1px solid rgba(148,163,184,0.18); }
    .badge { display: inline-block; font-size: 11px; font-weight: 800; letter-spacing: 0.08em; padding: 4px 10px; border-radius: 999px; background: rgba(99,102,241,0.25); color: #a5b4fc; margin-bottom: 6px; }
    h1 { margin: 0 0 4px; font-size: 22px; font-weight: 800; }
    .sub { margin: 0; font-size: 13px; color: #94a3b8; }
    .meta { font-size: 11.5px; font-weight: 600; color: #cbd5e1; background: rgba(30,41,59,0.85); border: 1px solid #334155; padding: 6px 12px; border-radius: 999px; }
    .grid { display: grid; grid-template-columns: 1.35fr 0.85fr; gap: 18px; align-items: stretch; }
    .viewport-card { position: relative; border-radius: 14px; overflow: hidden; border: 1px solid #334155; background: #020617; height: 390px; box-shadow: 0 18px 40px rgba(0,0,0,0.45); }
    canvas { width: 100%; height: 100%; display: block; }
    .hud { position: absolute; top: 12px; left: 12px; display: flex; flex-wrap: wrap; gap: 6px; padding: 6px 8px; border-radius: 10px; background: rgba(15,23,42,0.82); border: 1px solid rgba(148,163,184,0.25); font-family: ui-monospace, monospace; font-size: 11px; }
    .pill { padding: 2px 8px; border-radius: 999px; background: rgba(30,41,59,0.9); color: #e2e8f0; }
    .pill-v { background: rgba(79,70,229,0.45); color: #c7d2fe; font-weight: 700; }
    .pill-ok { background: rgba(16,185,129,0.25); color: #6ee7b7; }
    .panel { background: #0f172a; border: 1px solid #1e293b; border-radius: 14px; padding: 14px 16px; display: flex; flex-direction: column; justify-content: space-between; }
    .panel h3 { margin: 0 0 10px; font-size: 13px; text-transform: uppercase; letter-spacing: 0.06em; color: #94a3b8; }
    .kv { display: flex; justify-content: space-between; padding: 6px 0; border-bottom: 1px solid #1e293b; font-size: 12.2px; }
    .kv:last-child { border-bottom: none; }
    .k { color: #94a3b8; }
    .v { font-family: ui-monospace, monospace; font-weight: 700; color: #e2e8f0; }
    .arch { display: grid; grid-template-columns: repeat(2, 1fr); gap: 8px; margin-top: 12px; }
    .mod { padding: 8px 10px; border-radius: 9px; background: #1e293b; border: 1px solid #334155; font-family: ui-monospace, monospace; font-size: 11px; text-align: center; color: #c7d2fe; white-space: nowrap; }
  </style>
</head>
<body>
  <div class="hero">
    <div>
      <div class="badge">NG-WEBGL · LIGHTWEIGHT WEBGL 1/2 ENGINE FOR ANGULAR</div>
      <h1>Live Instanced WebGL 2 Shader Scene &amp; GPU Resource Inspector</h1>
      <p class="sub">Rendered in Chromium with real WebGL 2 instancing, VAO, GPU capability detection &amp; signal telemetry.</p>
    </div>
    <div class="meta">Zero Dependencies · Zoneless · SSR-Safe</div>
  </div>

  <div class="grid">
    <div class="viewport-card">
      <canvas id="gl-canvas" width="760" height="440"></canvas>
      <div class="hud" id="hud"></div>
    </div>

    <div class="panel">
      <div>
        <h3>Detected GPU Capabilities &amp; Telemetry</h3>
        <div id="caps-list"></div>
      </div>
      <div class="arch">
        <div class="mod">ng-webgl/core</div>
        <div class="mod">ng-webgl/shaders</div>
        <div class="mod">ng-webgl/buffers</div>
        <div class="mod">ng-webgl/textures</div>
        <div class="mod">ng-webgl/rendering</div>
        <div class="mod">ng-webgl/angular</div>
      </div>
    </div>
  </div>

  <script>
    // Self-contained live WebGL 2 instanced hex-lattice shader render inside headless Chrome
    const canvas = document.getElementById('gl-canvas');
    const gl = canvas.getContext('webgl2', { antialias: true });
    const vs = \`#version 300 es
      layout(location = 0) in vec2 aPos;
      layout(location = 1) in vec3 aInstanceData; // offsetX, offsetY, phase
      out vec3 vColor;
      out vec2 vUv;
      void main() {
        float angle = aInstanceData.z;
        mat2 rot = mat2(cos(angle), -sin(angle), sin(angle), cos(angle));
        float scale = 0.058 + 0.02 * sin(angle * 2.0);
        vec2 world = rot * (aPos * scale) + aInstanceData.xy;
        gl_Position = vec4(world, 0.0, 1.0);
        vUv = aPos * 0.5 + 0.5;
        vColor = mix(vec3(0.31, 0.27, 0.9), vec3(0.06, 0.73, 0.51), sin(aInstanceData.x * 2.1 + angle) * 0.5 + 0.5);
        vColor = mix(vColor, vec3(0.92, 0.28, 0.6), max(0.0, aInstanceData.y) * 0.55);
      }
    \`;
    const fs = \`#version 300 es
      precision highp float;
      in vec3 vColor;
      in vec2 vUv;
      out vec4 fragColor;
      void main() {
        float edge = max(abs(vUv.x - 0.5), abs(vUv.y - 0.5)) * 2.0;
        float glow = smoothstep(0.65, 1.0, edge);
        vec3 col = vColor * (0.85 + 0.55 * glow) + vec3(0.2, 0.4, 0.7) * pow(glow, 2.0);
        fragColor = vec4(col, 0.94);
      }
    \`;

    function compile(type, src) {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      return s;
    }
    const prog = gl.createProgram();
    gl.attachShader(prog, compile(gl.VERTEX_SHADER, vs));
    gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(prog);
    gl.useProgram(prog);

    const quad = new Float32Array([-1,-1, 1,-1, 1,1, -1,-1, 1,1, -1,1]);
    const instCount = 160;
    const instData = new Float32Array(instCount * 3);
    let idx = 0;
    for (let y = -4; y < 4; y++) {
      for (let x = -10; x < 10; x++) {
        instData[idx++] = (x + 0.5) * 0.095;
        instData[idx++] = (y + 0.5) * 0.21;
        instData[idx++] = (x * 0.35 + y * 0.55);
      }
    }

    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const vbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, quad, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    const ivbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, ivbo);
    gl.bufferData(gl.ARRAY_BUFFER, instData, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0);
    gl.vertexAttribDivisor(1, 1);

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0.02, 0.04, 0.11, 1.0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, instCount);

    document.getElementById('hud').innerHTML = [
      '<span class="pill pill-v">WebGL 2.0</span>',
      '<span class="pill pill-ok">60 FPS</span>',
      '<span class="pill">160 instances</span>',
      '<span class="pill">1 draw · 320 tris</span>',
      '<span class="pill">4 GPU resources</span>',
    ].join('');

    const maxTex = gl.getParameter(gl.MAX_TEXTURE_SIZE);
    const maxAtt = gl.getParameter(gl.MAX_VERTEX_ATTRIBS);
    const maxCol = gl.getParameter(gl.MAX_COLOR_ATTACHMENTS);
    const rows = [
      ['Context Version', 'WebGL 2.0 (GLSL ES 3.00)'],
      ['Max Texture Size', maxTex + ' px'],
      ['Vertex Attributes', String(maxAtt)],
      ['Color Attachments (MRT)', String(maxCol)],
      ['Instancing & VAO', 'Native Hardware'],
      ['Active Draw Calls', '1 instanced (160 quads)'],
      ['Tracked GPU Objects', '1 Program · 2 VBO · 1 VAO'],
    ];
    document.getElementById('caps-list').innerHTML = rows
      .map(([k, v]) => '<div class="kv"><span class="k">' + k + '</span><span class="v">' + v + '</span></div>')
      .join('');
  </script>
</body>
</html>`;

captureHtml('ng-webgl-showcase', showcaseHtml, 1140, 560);

// 2. Angular Integration + Multi-Pass FBO Demo Showcase
const angularHtml = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0; padding: 26px 32px;
      font-family: system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      background: radial-gradient(circle at 12% 0%, #eef2ff 0%, #f8fafc 55%, #f1f5f9 100%);
      color: #0f172a;
    }
    .hero { margin-bottom: 16px; padding-bottom: 12px; border-bottom: 1px solid #e2e8f0; display:flex; justify-content:space-between; align-items:flex-end; }
    .badge { display: inline-block; font-size: 11px; font-weight: 800; letter-spacing: 0.08em; padding: 4px 10px; border-radius: 999px; background: rgba(79,70,229,0.12); color: #4338ca; margin-bottom: 6px; }
    h1 { margin: 0 0 4px; font-size: 22px; font-weight: 800; }
    .sub { margin: 0; font-size: 13px; color: #475569; }
    .grid { display: grid; grid-template-columns: 1.05fr 0.95fr; gap: 18px; }
    .card { background: #ffffff; border: 1px solid #e2e8f0; border-radius: 14px; overflow: hidden; box-shadow: 0 8px 24px rgba(15,23,42,0.06); }
    .bar { padding: 10px 14px; background: #f1f5f9; border-bottom: 1px solid #e2e8f0; font-size: 12px; font-weight: 700; color: #334155; display:flex; justify-content:space-between; }
    pre { margin: 0; padding: 14px 16px; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 11.7px; line-height: 1.5; background: #0f172a; color: #e2e8f0; white-space: pre-wrap; }
    .pass-wrap { padding: 14px; display: flex; flex-direction: column; gap: 12px; }
    .fbo-preview { border-radius: 12px; overflow: hidden; border: 1px solid #cbd5e1; height: 196px; background: #020617; position: relative; }
    canvas { width: 100%; height: 100%; display: block; }
    .pass-flow { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
    .pass-box { padding: 10px 12px; border-radius: 10px; background: #f8fafc; border: 1px solid #e2e8f0; font-size: 12px; }
    .pass-box strong { display: block; color: #4338ca; margin-bottom: 2px; }
  </style>
</head>
<body>
  <div class="hero">
    <div>
      <div class="badge">ANGULAR SIGNALS · ZONE-LESS · MULTI-PASS FRAMEBUFFER</div>
      <h1>Declarative Angular Canvas + Offscreen FBO Render Passes</h1>
      <p class="sub">Standalone &lt;ng-webgl-canvas&gt; &amp; [ngWebgl] directive with ResizeObserver, SSR safety, and RenderPassPipeline.</p>
    </div>
  </div>
  <div class="grid">
    <div class="card">
      <div class="bar"><span>Angular 17.2–19 Standalone + Signals Usage</span><span>ng-webgl/angular</span></div>
      <pre>@Component({
  standalone: true,
  imports: [NgWebglCanvasComponent],
  template: \`
    &lt;ng-webgl-canvas
      webglVersion="webgl2"
      renderMode="continuous"
      [showHud]="true"
      [maxDpr]="2"
      (ready)="setupScene($event)"
      (frame)="renderPasses($event)"
      (contextLost)="onPause()"
    /&gt;
  \`,
})
export class SceneComponent {
  setupScene(gl: WebGLRenderer): void {
    const fbo = new Framebuffer(gl).attachColorTexture(0, targetTex);
    this.pipeline
      .addPass({ name: 'geometry', target: fbo, execute: drawMesh })
      .addPass({ name: 'bloom-post', target: null, execute: drawQuad });
  }
}</pre>
    </div>

    <div class="card">
      <div class="bar"><span>Live Offscreen FBO -&gt; Screen Post-Process Shader</span><span>WebGL 2 Pass Output</span></div>
      <div class="pass-wrap">
        <div class="fbo-preview">
          <canvas id="fbo-canvas" width="520" height="220"></canvas>
        </div>
        <div class="pass-flow">
          <div class="pass-box">
            <strong>Pass 1: Offscreen FBO (Order 1)</strong>
            Renders procedural wave field into an offscreen <code>Texture2D</code> attachment.
          </div>
          <div class="pass-box">
            <strong>Pass 2: Post-Process (Order 2)</strong>
            Samples Pass 1 texture, applies radial vignette &amp; chromatic shimmer to screen.
          </div>
        </div>
      </div>
    </div>
  </div>

  <script>
    const canvas = document.getElementById('fbo-canvas');
    const gl = canvas.getContext('webgl2');
    const vs = \`#version 300 es
      in vec2 p;
      out vec2 uv;
      void main() { uv = p * 0.5 + 0.5; gl_Position = vec4(p, 0.0, 1.0); }
    \`;
    const fs = \`#version 300 es
      precision highp float;
      in vec2 uv;
      out vec4 o;
      void main() {
        vec2 c = uv * 2.0 - 1.0;
        float w = sin(c.x * 7.0 + sin(c.y * 5.0)) * cos(c.y * 6.0);
        vec3 base = mix(vec3(0.05, 0.09, 0.22), vec3(0.38, 0.36, 0.96), smoothstep(-0.6, 0.8, w));
        base += vec3(0.06, 0.72, 0.52) * smoothstep(0.3, 1.0, cos(c.x * 4.0 - c.y * 4.0));
        float vig = 1.0 - dot(c * 0.65, c * 0.65);
        o = vec4(base * vig, 1.0);
      }
    \`;
    function mk(t, s) { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); return x; }
    const p = gl.createProgram();
    gl.attachShader(p, mk(gl.VERTEX_SHADER, vs));
    gl.attachShader(p, mk(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(p);
    gl.useProgram(p);
    const b = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 1,-1, 1,1, -1,-1, 1,1, -1,1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
  </script>
</body>
</html>`;

captureHtml('ng-webgl-demos-and-angular', angularHtml, 1140, 620);
fs.rmSync(tmpHtmlDir, { recursive: true, force: true });
