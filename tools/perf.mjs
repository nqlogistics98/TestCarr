#!/usr/bin/env node
// Performance meter for Chill Drive. Drives every map in headless Chromium and reports GPU load (draw
// calls, triangles, textures, buffers, shader programs), JS time per frame split into scene update and
// render submission, stutter (late shader links, long tasks, uploads, allocations) and load time.
//
//   node tools/perf.mjs                          measure index.html, all 12 maps
//   node tools/perf.mjs old.html new.html        measure both and print the differences
//   node tools/perf.mjs --compare a.json b.json  compare two saved reports
//   node tools/perf.mjs --profile                also build an unminified copy of --root and name the
//                                                worst offenders by file and line
//
// Options: --maps usa:0,japan:1  (region:scene, scene 0 coast, 1 city, 2 mountains)  --time 0..3
//   --wx clear|rain|...  --cam 1  --speed 2  --seconds 8  --warmup 2.5  --size 960x540
//   --q high|smooth|auto|0..3 (builds with src/perf.js)  --gpu (really draw; the default counts draws and
//   then skips them, so JS timings are clean and runs are fast)  --root <project dir>  --out report.json
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join, resolve, dirname, relative, basename } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import os from 'node:os';

const { chromium } = createRequire(import.meta.url)('playwright');
const HERE = dirname(fileURLToPath(import.meta.url));
const REGION_IDS = ['usa', 'europe', 'japan', 'iceland'];
const SCENES = ['coast', 'city', 'hills'];

/* ---------- options ---------- */
function parseArgs(argv) {
  const o = { files: [], compare: null, maps: null, time: 0, wx: 'clear', cam: 1, speed: 2, seconds: 8, warmup: 2.5,
    size: [960, 540], q: 'high', gpu: false, profile: false, root: resolve(HERE, '..'), out: null, label: null };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i], next = () => {
      if (i + 1 >= argv.length) throw new Error(`${a} needs a value`);
      return argv[++i];
    };
    if (a === '--compare') o.compare = [next(), next()];
    else if (a === '--maps') o.maps = next().split(',').map((m) => m.split(':'));
    else if (a === '--time' || a === '--cam' || a === '--speed') o[a.slice(2)] = Number(next());
    else if (a === '--seconds' || a === '--warmup') o[a.slice(2)] = Number(next());
    else if (a === '--wx' || a === '--q' || a === '--label') o[a.slice(2)] = next();
    else if (a === '--size') o.size = next().split('x').map(Number);
    else if (a === '--gpu') o.gpu = true;
    else if (a === '--profile') o.profile = true;
    else if (a === '--root') o.root = resolve(next());
    else if (a === '--out') o.out = resolve(next());
    else if (a === '--help' || a === '-h') o.help = true;
    else if (a.startsWith('--')) throw new Error(`unknown option ${a}`);
    else o.files.push(resolve(a));
  }
  o.maps = (o.maps || REGION_IDS.flatMap((r) => [0, 1, 2].map((s) => [r, s]))).map(([r, s = 0]) => [r, Number(s)]);
  return o;
}

/* ---------- in-page probe ---------- */
// Runs before the game. Wraps WebGL2 and requestAnimationFrame, so it works with any build.
function probe({ stub }) {
  const P = (window.__probe = {
    frames: [], recording: false, cur: null, firstFrame: null, links: 0, longTasks: [],
    buffers: new Map(), textures: new Map(), renderbuffers: new Map(),
    programs: new Set(), vaos: new Set(), framebuffers: new Set(),
  });
  // the moment the start button comes alive is the load time
  new MutationObserver(() => {
    const go = document.getElementById('go');
    if (go && !go.disabled) P.ready ??= performance.now();
  }).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ['disabled'] });
  try {
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) P.longTasks.push([e.startTime, e.duration]);
    }).observe({ type: 'longtask', buffered: true });
  } catch { /* not supported */ }

  const G = window.WebGL2RenderingContext?.prototype;
  if (!G) return;
  const wrap = (name, make) => { const real = G[name]; if (real) G[name] = make(real); };

  // draws
  let vw = 0, vh = 0;
  wrap('viewport', (real) => function (x, y, w, h) { vw = w; vh = h; return real.call(this, x, y, w, h); });
  const count = (gl, mode, n, instances) => {
    const f = P.cur;
    if (!f) return;
    if (!f.tDraw) f.tDraw = performance.now();
    f.draws++;
    const tris = mode === 4 ? n / 3 : mode === 5 || mode === 6 ? Math.max(0, n - 2) : 0;
    f.tris += tris * instances;
    if (mode === 0) f.points += n * instances;
    // the shadow map is the only large square target the game renders into
    if (vw === vh && vw >= 512 && vw !== gl.drawingBufferWidth) { f.sDraws++; f.sTris += tris * instances; }
  };
  const draws = {
    drawArrays: (a) => [a[0], a[2], 1], drawElements: (a) => [a[0], a[1], 1],
    drawArraysInstanced: (a) => [a[0], a[2], a[3]], drawElementsInstanced: (a) => [a[0], a[1], a[4]],
    drawRangeElements: (a) => [a[0], a[3], 1],
  };
  for (const [name, read] of Object.entries(draws)) {
    wrap(name, (real) => function (...a) {
      const [mode, n, instances] = read(a);
      count(this, mode, n, instances);
      return stub ? undefined : real.apply(this, a);
    });
  }

  // live GL objects and the memory behind them
  const made = (set, make, drop) => {
    wrap(make, (real) => function (...a) { const o = real.apply(this, a); if (o) set.add ? set.add(o) : set.set(o, 0); return o; });
    wrap(drop, (real) => function (o) { set.delete(o); return real.call(this, o); });
  };
  made(P.programs, 'createProgram', 'deleteProgram');
  made(P.vaos, 'createVertexArray', 'deleteVertexArray');
  made(P.framebuffers, 'createFramebuffer', 'deleteFramebuffer');
  made(P.buffers, 'createBuffer', 'deleteBuffer');
  made(P.textures, 'createTexture', 'deleteTexture');
  made(P.renderbuffers, 'createRenderbuffer', 'deleteRenderbuffer');
  wrap('linkProgram', (real) => function (p) { P.links++; if (P.cur) P.cur.links++; return real.call(this, p); });

  const upload = (bytes) => { if (P.cur) P.cur.upload += bytes; };
  const bound = new Map();
  wrap('bindBuffer', (real) => function (t, b) { bound.set(t, b); return real.call(this, t, b); });
  const size = (data, length) => typeof data === 'number' ? data
    : !data ? 0 : length ? length * (data.BYTES_PER_ELEMENT || 1) : data.byteLength;
  wrap('bufferData', (real) => function (...a) {
    const bytes = size(a[1], a[4]);
    if (bound.get(a[0])) P.buffers.set(bound.get(a[0]), bytes);
    if (typeof a[1] !== 'number') upload(bytes);
    return real.apply(this, a);
  });
  wrap('bufferSubData', (real) => function (...a) { upload(size(a[2], a[4])); return real.apply(this, a); });

  // bytes per texel of the sized formats three.js uses
  const BPP = {
    0x8058: 4, 0x8c43: 4, 0x8051: 4, 0x8c41: 4, 0x881a: 8, 0x8814: 16, 0x8229: 1, 0x822b: 2, 0x822d: 2,
    0x822f: 4, 0x822e: 4, 0x8230: 8, 0x81a5: 2, 0x81a6: 4, 0x88f0: 4, 0x8cac: 4, 0x8cad: 8, 0x8c3a: 4,
    0x8c3d: 4, 0x1908: 4, 0x1907: 4, 0x8059: 4, 0x8d62: 2,
  };
  let unit = 0;
  const texBound = new Map();
  wrap('activeTexture', (real) => function (u) { unit = u; return real.call(this, u); });
  wrap('bindTexture', (real) => function (t, tex) { texBound.set(`${unit}:${t}`, tex); return real.call(this, t, tex); });
  const current = (target) => {
    const face = target >= 0x8515 && target <= 0x851a;
    return texBound.get(`${unit}:${face ? 0x8513 : target}`);
  };
  // A texture's size is its base level (kept per cube face, so uploading again does not add up) plus a
  // third when it has mipmaps. The sum is stored as the texture's value in P.textures.
  const detail = new WeakMap(); // texture -> { faces: Map(target -> bytes), mipmapped }
  const grow = (target, bytes, mipmapped) => {
    const t = current(target);
    if (!t) return;
    let d = detail.get(t);
    if (!d) detail.set(t, (d = { faces: new Map(), mipmapped: false }));
    if (bytes !== null) d.faces.set(target, bytes);
    d.mipmapped ||= mipmapped;
    let total = 0;
    for (const v of d.faces.values()) total += v;
    P.textures.set(t, total * (d.mipmapped ? 4 / 3 : 1));
  };
  wrap('texStorage2D', (real) => function (target, levels, format, w, h) {
    grow(target, w * h * (BPP[format] || 4) * (target === 0x8513 ? 6 : 1), levels > 1);
    return real.call(this, target, levels, format, w, h);
  });
  wrap('texStorage3D', (real) => function (target, levels, format, w, h, d) {
    grow(target, w * h * d * (BPP[format] || 4), levels > 1);
    return real.call(this, target, levels, format, w, h, d);
  });
  const texelsOf = (a) => {
    // texImage2D(target, level, format, w, h, border, ...) or (target, level, format, format, type, source)
    if (a.length >= 9) return [a[3], a[4]];
    const s = a[a.length - 1];
    return [s?.width || 0, s?.height || 0];
  };
  wrap('texImage2D', (real) => function (...a) {
    const [w, h] = texelsOf(a), bytes = w * h * (BPP[a[2]] || 4);
    if (a[1] === 0) grow(a[0], bytes, false);
    if (a.length < 9 || a[8]) upload(bytes);
    return real.apply(this, a);
  });
  wrap('texSubImage2D', (real) => function (...a) {
    const s = a[a.length - 1];
    const [w, h] = a.length >= 9 ? [a[4], a[5]] : [s?.width || 0, s?.height || 0];
    upload(w * h * 4);
    return real.apply(this, a);
  });
  wrap('generateMipmap', (real) => function (target) {
    grow(target, null, true);
    return real.call(this, target);
  });
  let rbo = null;
  wrap('bindRenderbuffer', (real) => function (t, r) { rbo = r; return real.call(this, t, r); });
  wrap('renderbufferStorage', (real) => function (t, format, w, h) {
    if (rbo) P.renderbuffers.set(rbo, w * h * (BPP[format] || 4));
    return real.call(this, t, format, w, h);
  });
  wrap('renderbufferStorageMultisample', (real) => function (t, samples, format, w, h) {
    if (rbo) P.renderbuffers.set(rbo, w * h * (BPP[format] || 4) * Math.max(1, samples));
    return real.call(this, t, samples, format, w, h);
  });

  // frames
  const raf = window.requestAnimationFrame.bind(window);
  let lastTs = 0;
  window.requestAnimationFrame = (cb) => raf((ts) => {
    const f = (P.cur = { gap: lastTs ? ts - lastTs : 0, t0: performance.now(), tDraw: 0, t1: 0,
      draws: 0, tris: 0, sDraws: 0, sTris: 0, points: 0, upload: 0, links: 0, heap: 0 });
    lastTs = ts;
    try {
      cb(ts);
    } finally {
      f.t1 = performance.now();
      P.cur = null;
      if (f.draws) P.firstFrame ??= f.t1;
      window.__sites?.tick(f.draws > 0);
      if (P.recording && f.draws) {
        f.heap = performance.memory?.usedJSHeapSize || 0;
        P.frames.push(f);
      }
    }
  });
}

// Bundled into the --profile build: remembers where every geometry was made and counts what it costs.
const SITE_PROBE = `
import { BufferGeometry, Material, Object3D } from 'three';
Error.stackTraceLimit = 40;
const ids = new Map();
const S = window.__sites = {
  stacks: [], draws: new Map(), rekeys: new Map(), frames: 0, on: false,
  tick(drew) { if (this.on && drew) this.frames++; },
};
const stackId = () => {
  const s = new Error().stack;
  let i = ids.get(s);
  if (i === undefined) { i = S.stacks.push(s) - 1; ids.set(s, i); }
  return i;
};
// three.js asks a material for its cache key each time it has to work out the shader program again.
// Seeing that every frame means a material keeps flipping between two variants.
const plainKey = Material.prototype.customProgramCacheKey;
Object.defineProperty(Material.prototype, 'customProgramCacheKey', {
  configurable: true,
  get() {
    return () => {
      if (S.on) {
        const id = (this.__siteId ?? -1) + '|' + this.type;
        S.rekeys.set(id, (S.rekeys.get(id) || 0) + 1);
      }
      return (this.__cacheKey || plainKey).call(this);
    };
  },
  set(fn) { this.__cacheKey = fn; },
});
const setAttribute = BufferGeometry.prototype.setAttribute;
BufferGeometry.prototype.setAttribute = function (name, attribute) {
  if (name === 'position' && this.__site === undefined) this.__site = stackId();
  return setAttribute.call(this, name, attribute);
};
function record(object, geometry, material, group, shadow) {
  if (!S.on) return;
  const total = geometry.index ? geometry.index.count : geometry.attributes.position?.count || 0;
  const range = geometry.drawRange;
  const from = Math.max(range.start, group ? group.start : 0);
  const to = Math.min(total, range.start + range.count, group ? group.start + group.count : Infinity);
  const instances = object.isInstancedMesh ? object.count
    : geometry.isInstancedBufferGeometry ? Math.min(geometry.instanceCount, 1e7) : 1;
  if (!instances || to <= from) return;
  const tris = object.isPoints || object.isLine ? 0 : ((to - from) / 3) * instances;
  const key = geometry.__site ?? -1;
  if (!shadow) material.__siteId = key;
  let r = S.draws.get(key);
  if (!r) S.draws.set(key, (r = { draws: 0, tris: 0, shadowDraws: 0, shadowTris: 0, instances: 0, kind: '' }));
  if (shadow) { r.shadowDraws++; r.shadowTris += tris; return; }
  r.draws++; r.tris += tris; r.instances += instances;
  r.kind = (object.isInstancedMesh ? 'instanced ' : object.isPoints ? 'points ' : object.isLine ? 'lines ' : '') + material.type;
}
Object3D.prototype.onBeforeRender = function (renderer, scene, camera, geometry, material, group) {
  if (this.isMesh || this.isPoints || this.isLine || this.isSprite) record(this, geometry, material, group, false);
};
Object3D.prototype.onBeforeShadow = function (renderer, object, camera, shadowCamera, geometry, depthMaterial, group) {
  record(this, geometry, depthMaterial, group, true);
};
`;

/* ---------- unminified build with source map ---------- */
async function buildProfile(root, dir) {
  const { build } = createRequire(join(root, 'package.json'))('esbuild');
  mkdirSync(dir, { recursive: true });
  const virtual = {
    name: 'perf-probe',
    setup(b) {
      b.onResolve({ filter: /^perf-probe$/ }, () => ({ path: 'perf-probe', namespace: 'perf' }));
      b.onLoad({ filter: /.*/, namespace: 'perf' }, () => ({ contents: SITE_PROBE, resolveDir: root, loader: 'js' }));
    },
  };
  await build({
    stdin: { contents: "import 'perf-probe';\nimport './src/main.js';", resolveDir: root, loader: 'js', sourcefile: 'perf-entry.js' },
    bundle: true, format: 'iife', minify: false, outfile: join(dir, 'bundle.js'), sourcemap: 'external',
    sourcesContent: false, legalComments: 'none', plugins: [virtual], logLevel: 'warning',
    loader: { '.jpg': 'dataurl', '.webp': 'dataurl', '.png': 'dataurl', '.hdr': 'binary', '.glb': 'binary', '.ktx2': 'binary', '.bin': 'binary' },
  });
  const template = readFileSync(join(root, 'src/index.html'), 'utf8');
  const html = template.replace(/<script>\s*\/\*__BUNDLE__\*\/\s*<\/script>/, '<script src="bundle.js"></script>');
  if (html === template) throw new Error('src/index.html: could not find <script>/*__BUNDLE__*/</script>');
  writeFileSync(join(dir, 'index.html'), html);
  return join(dir, 'index.html');
}

// Minimal source-map reader: generated (line, column) -> original file and line.
function sourceMap(dir, root) {
  const map = JSON.parse(readFileSync(join(dir, 'bundle.js.map'), 'utf8'));
  const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  let source = 0, line = 0, column = 0;
  const lines = map.mappings.split(';').map((text) => {
    let generated = 0;
    const segments = [];
    for (const part of text.split(',')) {
      const v = [];
      let value = 0, shift = 0;
      for (const ch of part) {
        const d = B64.indexOf(ch);
        value += (d & 31) << shift;
        if (d & 32) shift += 5;
        else { v.push(value & 1 ? -(value >>> 1) : value >>> 1); value = 0; shift = 0; }
      }
      if (!v.length) continue;
      generated += v[0];
      if (v.length >= 4) { source += v[1]; line += v[2]; column += v[3]; segments.push([generated, source, line]); }
    }
    return segments;
  });
  const names = map.sources.map((s) => {
    const abs = resolve(dir, s);
    const at = abs.lastIndexOf('node_modules/');
    return at >= 0 ? abs.slice(at + 13) : relative(root, abs);
  });
  // line0 and column0 are zero-based, as in the DevTools protocol
  return (line0, column0) => {
    const segments = lines[line0];
    if (!segments?.length) return null;
    let best = segments[0];
    if (column0 !== undefined) for (const s of segments) { if (s[0] > column0) break; best = s; }
    return { file: names[best[1]], line: best[2] + 1 };
  };
}
const isProject = (file) => file && file.startsWith('src/');

/* ---------- measuring ---------- */
const sorted = (a) => [...a].sort((x, y) => x - y);
const quantile = (a, q) => (a.length ? sorted(a)[Math.min(a.length - 1, Math.floor(q * a.length))] : 0);
const mean = (a) => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : 0);
const round = (v, d = 1) => Math.round(v * 10 ** d) / 10 ** d;
const spread = (a) => ({ median: round(quantile(a, 0.5), 2), p95: round(quantile(a, 0.95), 2), max: round(quantile(a, 1), 2) });

function launch() {
  return chromium.launch({
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist',
      '--enable-precise-memory-info', '--autoplay-policy=no-user-gesture-required'],
  });
}

function summarise(data, o) {
  const f = data.frames;
  const update = f.map((x) => (x.tDraw || x.t1) - x.t0), render = f.map((x) => x.t1 - (x.tDraw || x.t1));
  let allocated = 0, frames = 0;
  for (let i = 1; i < f.length; i++) {
    const d = f[i].heap - f[i - 1].heap;
    if (d >= 0) { allocated += d; frames++; }
  }
  return {
    frames: f.length,
    loadMs: Math.round(data.ready), firstFrameMs: Math.round(data.firstFrame),
    draws: Math.round(quantile(f.map((x) => x.draws), 0.5)), drawsMax: quantile(f.map((x) => x.draws), 1),
    shadowDraws: Math.round(quantile(f.map((x) => x.sDraws), 0.5)),
    triangles: Math.round(quantile(f.map((x) => x.tris), 0.5)),
    shadowTriangles: Math.round(quantile(f.map((x) => x.sTris), 0.5)),
    points: Math.round(quantile(f.map((x) => x.points), 0.5)),
    updateMs: spread(update), renderMs: spread(render), cpuMs: spread(f.map((x) => x.t1 - x.t0)),
    frameMs: o.gpu ? spread(f.slice(1).map((x) => x.gap)) : null,
    hitches: update.filter((u, i) => u + render[i] > 16.7).length,
    lateLinks: f.reduce((s, x) => s + x.links, 0),
    uploadKBPerFrame: round(mean(f.map((x) => x.upload)) / 1024),
    uploadKBMax: Math.round(quantile(f.map((x) => x.upload), 1) / 1024),
    allocKBPerFrame: round(allocated / Math.max(1, frames) / 1024),
    longTasks: data.longTasks.length, longestTaskMs: Math.round(Math.max(0, ...data.longTasks.map((t) => t[1]))),
    programs: data.programs, textures: data.textures, textureMB: round(data.textureBytes / 1048576),
    buffers: data.buffers, bufferMB: round(data.bufferBytes / 1048576), vaos: data.vaos,
    renderbufferMB: round(data.renderbufferBytes / 1048576), heapMB: round(data.heap / 1048576),
    quality: data.quality,
  };
}

async function measure(browser, html, [regionId, scene], o, hooks = {}) {
  const context = await browser.newContext({ viewport: { width: o.size[0], height: o.size[1] } });
  const page = await context.newPage();
  page.setDefaultTimeout(240000);
  const errors = new Set();
  page.on('pageerror', (e) => errors.add(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.add(m.text().slice(0, 300)); });
  await page.addInitScript(probe, { stub: !o.gpu });
  const query = `map=${regionId}&scene=${scene}&time=${o.time}&cam=${o.cam}&s=900&wx=${o.wx}&q=${o.q}`;
  const cdp = hooks.profile ? await context.newCDPSession(page) : null;
  try {
    await page.goto(`${pathToFileURL(html).href}?${query}`, { waitUntil: 'commit' });
    await page.waitForFunction(() => { const go = document.querySelector('#go'); return go && !go.disabled; }, null, { polling: 50 });
    const ready = await page.evaluate(() => window.__probe.ready ?? performance.now());
    await page.waitForFunction(() => window.__probe.firstFrame !== null, null, { polling: 50 });
    await page.click('#go');
    for (let i = 1; i < o.speed; i++) await page.keyboard.press('v'); // the game starts at speed 1
    if (o.speed === 0) { await page.keyboard.press('v'); await page.keyboard.press('v'); }
    await page.waitForTimeout(o.warmup * 1000);
    if (cdp) await hooks.profile.start(cdp);
    const from = await page.evaluate(() => {
      window.__probe.recording = true;
      if (window.__sites) window.__sites.on = true;
      return performance.now();
    });
    await page.waitForTimeout(o.seconds * 1000);
    const data = await page.evaluate((from) => {
      const P = window.__probe;
      P.recording = false;
      if (window.__sites) window.__sites.on = false;
      const sum = (m) => [...m.values()].reduce((s, v) => s + v, 0);
      const perf = window.__perf;
      return {
        frames: P.frames, firstFrame: P.firstFrame, longTasks: P.longTasks.filter((t) => t[0] >= from),
        programs: P.programs.size, textures: P.textures.size, textureBytes: sum(P.textures),
        buffers: P.buffers.size, bufferBytes: sum(P.buffers), vaos: P.vaos.size,
        renderbufferBytes: sum(P.renderbuffers), heap: performance.memory?.usedJSHeapSize || 0,
        quality: perf?.stats ? JSON.parse(JSON.stringify(perf.stats)) : null,
      };
    }, from);
    data.ready = ready;
    if (cdp) await hooks.profile.stop(cdp, page);
    const result = summarise(data, o);
    if (errors.size) result.errors = [...errors];
    return result;
  } finally {
    await context.close();
  }
}

/* ---------- hotspots (--profile) ---------- */
function collector(dir, root) {
  const lookup = sourceMap(dir, root);
  const self = new Map(), total = new Map(), alloc = new Map(), sites = new Map(), native = new Map(), rekeys = new Map();
  let busy = 0, gc = 0, idle = 0, other = 0, seconds = 0, frames = 0, last = [];
  const add = (map, key, value) => map.set(key, (map.get(key) || 0) + value);
  const locate = (callFrame) => {
    if (!callFrame.url.endsWith('bundle.js')) return null;
    return lookup(callFrame.lineNumber, callFrame.columnNumber);
  };
  const label = (callFrame, at) => `${at.file}:${at.line} ${callFrame.functionName || '(anonymous)'}`;

  function cpu(profile) {
    const nodes = new Map(profile.nodes.map((n) => [n.id, n]));
    const time = new Map();
    profile.samples.forEach((id, i) => add(time, id, Math.max(0, profile.timeDeltas[i])));
    seconds += (profile.endTime - profile.startTime) / 1e6;
    for (const node of profile.nodes) {
      const t = time.get(node.id) || 0;
      if (!t) continue;
      const name = node.callFrame.functionName;
      if (name === '(idle)') { idle += t; continue; }
      if (name === '(program)') { other += t; continue; } // browser work and waiting for the GPU process
      busy += t;
      if (name === '(garbage collector)') { gc += t; continue; }
      const at = locate(node.callFrame);
      if (!at) {
        // 'get memory' is this tool reading the heap size
        if (!node.callFrame.url && name !== 'get memory') add(native, name || '(anonymous)', t);
        continue;
      }
      // split a function's own time over the lines it was sampled on
      const ticks = node.positionTicks;
      if (ticks?.length) {
        const all = ticks.reduce((s, p) => s + p.ticks, 0);
        for (const p of ticks) {
          const where = lookup(p.line - 1) || at;
          add(self, `${where.file}:${where.line} ${name || '(anonymous)'}`, (t * p.ticks) / all);
        }
      } else add(self, label(node.callFrame, at), t);
    }
    // inclusive time of the project's own functions (recursion counted once)
    const walk = (id, open) => {
      const node = nodes.get(id);
      let sum = time.get(id) || 0;
      const at = locate(node.callFrame);
      const key = at && isProject(at.file) ? label(node.callFrame, at) : null;
      const first = key && !open.has(key);
      if (first) open.add(key);
      for (const child of node.children || []) sum += walk(child, open);
      if (first) { open.delete(key); add(total, key, sum); }
      return sum;
    };
    walk(profile.nodes[0].id, new Set());
  }

  function heap(profile) {
    const walk = (node, owner) => {
      const at = locate(node.callFrame);
      const project = at && isProject(at.file);
      const mine = project ? label(node.callFrame, at) : owner;
      if (node.selfSize) {
        // the project function that started it, and the library function that actually allocated
        const via = project ? '' : ` via ${node.callFrame.functionName || '(anonymous)'}${at ? ` ${at.file}:${at.line}` : ''}`;
        add(alloc, `${mine || '(no project caller)'}${via}`, node.selfSize);
      }
      for (const child of node.children) walk(child, mine);
    };
    walk(profile.head, null);
  }

  function draws(data) {
    frames += data.frames;
    const where = (stack) => {
      const found = [];
      let fallback = null;
      for (const m of (stack || '').matchAll(/at (?:(?:new )?([^\s(]+) \()?[^\s()]*bundle\.js:(\d+):(\d+)/g)) {
        const at = lookup(Number(m[2]) - 1, Number(m[3]) - 1);
        if (!at || at.file.startsWith('..') || at.file === 'perf-entry.js' || at.file.includes('perf-probe')) continue;
        const text = `${at.file}:${at.line}${m[1] ? ` ${m[1]}` : ''}`;
        if (isProject(at.file)) { if (found.length < 2) found.push(text); else break; } else fallback ??= text;
      }
      return found.length ? found.join(' < ') : fallback || '(unknown)';
    };
    for (const d of data.rows) {
      const key = `${where(d.stack)}  [${d.kind}]`;
      const s = sites.get(key) || { draws: 0, tris: 0, shadowDraws: 0, shadowTris: 0, instances: 0 };
      for (const k of Object.keys(s)) s[k] += d[k];
      sites.set(key, s);
    }
    for (const r of data.rekeys) add(rekeys, `${where(r.stack)}  [${r.type}]`, r.count);
    last = data.rows.map((d) => ({ where: `${where(d.stack)}  [${d.kind}]`, draws: round(d.draws / Math.max(1, data.frames)),
      triangles: Math.round(d.tris / Math.max(1, data.frames)), shadowDraws: round(d.shadowDraws / Math.max(1, data.frames)),
      shadowTriangles: Math.round(d.shadowTris / Math.max(1, data.frames)) }));
  }

  return {
    async start(cdp) {
      await cdp.send('Profiler.enable');
      await cdp.send('Profiler.setSamplingInterval', { interval: 200 });
      await cdp.send('HeapProfiler.enable');
      await cdp.send('HeapProfiler.startSampling', {
        samplingInterval: 8192, includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: true,
      });
      await cdp.send('Profiler.start');
    },
    async stop(cdp, page) {
      cpu((await cdp.send('Profiler.stop')).profile);
      heap((await cdp.send('HeapProfiler.stopSampling')).profile);
      draws(await page.evaluate(() => {
        const S = window.__sites;
        if (!S) return { frames: 0, rows: [], rekeys: [] };
        return {
          frames: S.frames, rows: [...S.draws].map(([id, r]) => ({ ...r, stack: S.stacks[id] })),
          rekeys: [...S.rekeys].map(([id, count]) => ({ count, stack: S.stacks[id.split('|')[0]], type: id.split('|')[1] })),
        };
      }));
    },
    // the draw sources of the map measured last
    lastDraws: () => [...last].sort((a, b) => b.draws + b.shadowDraws - a.draws - a.shadowDraws).slice(0, 12),
    cpu,
    report() {
      const top = (map, n, keep = () => true) => [...map].filter(([k]) => keep(k)).sort((a, b) => b[1] - a[1]).slice(0, n);
      const share = (v) => round((100 * v) / Math.max(1, busy));
      const all = Math.max(1, busy + idle + other);
      return {
        busyShare: round((100 * busy) / all), waitShare: round((100 * other) / all), gcShare: share(gc), seconds: round(seconds),
        native: top(native, 10).map(([where, t]) => ({ where, percent: share(t), ms: round(t / 1000) })),
        rekeys: top(rekeys, 12).map(([where, n]) => ({ where, perFrame: round(n / Math.max(1, frames), 2) })),
        selfProject: top(self, 20, isProject).map(([where, t]) => ({ where, percent: share(t), ms: round(t / 1000) })),
        selfLibrary: top(self, 10, (k) => !isProject(k)).map(([where, t]) => ({ where, percent: share(t), ms: round(t / 1000) })),
        totalProject: top(total, 20).map(([where, t]) => ({ where, percent: share(t), ms: round(t / 1000) })),
        allocations: top(alloc, 16).map(([where, b]) => ({ where, KBPerFrame: round(b / 1024 / Math.max(1, frames)) })),
        draws: [...sites].map(([where, s]) => ({
          where, draws: round(s.draws / Math.max(1, frames)), triangles: Math.round(s.tris / Math.max(1, frames)),
          shadowDraws: round(s.shadowDraws / Math.max(1, frames)), shadowTriangles: Math.round(s.shadowTris / Math.max(1, frames)),
          instances: Math.round(s.instances / Math.max(1, frames)),
        })),
      };
    },
    totals: () => total,
  };
}

// Where the loading time goes: profile from a blank page until the start button is ready.
async function profileLoad(browser, html, root, dir, o) {
  const context = await browser.newContext({ viewport: { width: o.size[0], height: o.size[1] } });
  const page = await context.newPage();
  page.setDefaultTimeout(240000);
  const cdp = await context.newCDPSession(page);
  try {
    await cdp.send('Profiler.enable');
    await cdp.send('Profiler.setSamplingInterval', { interval: 500 });
    await cdp.send('Profiler.start');
    await page.goto(`${pathToFileURL(html).href}?map=japan&scene=1&s=900`, { waitUntil: 'commit' });
    await page.waitForFunction(() => { const go = document.querySelector('#go'); return go && !go.disabled; }, null, { polling: 100 });
    await page.waitForTimeout(500);
    const c = collector(dir, root);
    c.cpu((await cdp.send('Profiler.stop')).profile);
    return c.report().totalProject;
  } finally {
    await context.close();
  }
}

/* ---------- printing ---------- */
function table(rows, columns) {
  const cells = [columns.map((c) => c[0]), ...rows.map((r) => columns.map((c) => String(c[1](r))))];
  const width = columns.map((_, i) => Math.max(...cells.map((r) => r[i].length)));
  return cells.map((r) => r.map((v, i) => (i ? v.padStart(width[i]) : v.padEnd(width[i]))).join('  ')).join('\n');
}
const k = (v) => (v >= 1e6 ? `${round(v / 1e6, 2)}M` : v >= 1e3 ? `${Math.round(v / 1e3)}k` : `${v}`);
const COLUMNS = [
  ['map', (r) => r.name],
  ['load ms', (r) => r.loadMs], ['1st frame', (r) => r.firstFrameMs],
  ['draws', (r) => r.draws], ['shadow', (r) => r.shadowDraws], ['tris', (r) => k(r.triangles)], ['sh.tris', (r) => k(r.shadowTriangles)],
  ['upd ms med/p95/max', (r) => `${r.updateMs.median}/${r.updateMs.p95}/${r.updateMs.max}`],
  ['render med/p95', (r) => `${r.renderMs.median}/${r.renderMs.p95}`],
  ['hitch', (r) => r.hitches], ['links', (r) => r.lateLinks],
  ['alloc KB/f', (r) => r.allocKBPerFrame], ['upload KB/f', (r) => r.uploadKBPerFrame],
  ['prog', (r) => r.programs], ['tex', (r) => r.textures], ['texMB', (r) => r.textureMB], ['bufMB', (r) => r.bufferMB], ['heapMB', (r) => r.heapMB],
];
const METRICS = [
  ['loadMs', (r) => r.loadMs], ['firstFrameMs', (r) => r.firstFrameMs], ['draws', (r) => r.draws],
  ['shadowDraws', (r) => r.shadowDraws], ['triangles', (r) => r.triangles], ['shadowTriangles', (r) => r.shadowTriangles],
  ['update median ms', (r) => r.updateMs.median], ['update p95 ms', (r) => r.updateMs.p95], ['render median ms', (r) => r.renderMs.median],
  ['cpu p95 ms', (r) => r.cpuMs.p95], ['hitch frames', (r) => r.hitches], ['late shader links', (r) => r.lateLinks],
  ['alloc KB/frame', (r) => r.allocKBPerFrame], ['upload KB/frame', (r) => r.uploadKBPerFrame], ['programs', (r) => r.programs],
  ['textures', (r) => r.textures], ['texture MB', (r) => r.textureMB], ['buffers', (r) => r.buffers], ['buffer MB', (r) => r.bufferMB],
  ['JS heap MB', (r) => r.heapMB],
];

function compare(a, b) {
  const names = Object.keys(a.maps).filter((n) => b.maps[n]);
  console.log(`\n== ${a.meta.label}  ->  ${b.meta.label}  (${names.length} maps, average; worst map change in brackets) ==`);
  const rows = METRICS.map(([name, get]) => {
    const x = mean(names.map((n) => get(a.maps[n]))), y = mean(names.map((n) => get(b.maps[n])));
    let worst = { n: '-', d: 0 };
    for (const n of names) {
      const d = get(b.maps[n]) - get(a.maps[n]);
      if (d > worst.d) worst = { n, d };
    }
    return { name, x, y, worst };
  });
  const pct = (r) => (r.x ? `${r.y >= r.x ? '+' : ''}${round((100 * (r.y - r.x)) / r.x)}%` : r.y ? 'new' : '0%');
  console.log(table(rows, [['metric', (r) => r.name], ['before', (r) => round(r.x, 2)], ['after', (r) => round(r.y, 2)],
    ['change', pct], ['worst increase', (r) => (r.worst.d > 0 ? `${r.worst.n} +${round(r.worst.d, 2)}` : '-')]]));
  console.log('\n' + table(names.map((n) => ({ n, a: a.maps[n], b: b.maps[n] })), [
    ['map', (r) => r.n], ['draws', (r) => `${r.a.draws}->${r.b.draws}`], ['tris', (r) => `${k(r.a.triangles)}->${k(r.b.triangles)}`],
    ['upd med', (r) => `${r.a.updateMs.median}->${r.b.updateMs.median}`], ['upd p95', (r) => `${r.a.updateMs.p95}->${r.b.updateMs.p95}`],
    ['render', (r) => `${r.a.renderMs.median}->${r.b.renderMs.median}`], ['hitch', (r) => `${r.a.hitches}->${r.b.hitches}`],
    ['load', (r) => `${r.a.loadMs}->${r.b.loadMs}`], ['prog', (r) => `${r.a.programs}->${r.b.programs}`],
  ]));
}

// Builds take turns map by map, so that other load on the machine hits them alike.
async function run(o, builds, hooks) {
  for (const { html } of builds) if (!existsSync(html)) throw new Error(`no such build: ${html} (run "node build.js" first)`);
  const reports = builds.map(({ html, label }) => ({
    meta: {
      label, build: html, date: new Date().toISOString(), cores: os.cpus().length, loadavg: os.loadavg().map((v) => round(v)),
      size: o.size, time: o.time, wx: o.wx, cam: o.cam, speed: o.speed, seconds: o.seconds, q: o.q, draws: o.gpu ? 'real' : 'skipped',
    },
    maps: {},
  }));
  const browser = await launch();
  try {
    for (const map of o.maps) {
      const name = `${map[0]}-${SCENES[map[1]]}`;
      for (const report of reports) {
        const started = Date.now();
        const result = (report.maps[name] = await measure(browser, report.meta.build, map, o, hooks));
        if (hooks?.profile) result.topDraws = hooks.profile.lastDraws();
        process.stderr.write(`${report.meta.label}: ${name} done in ${round((Date.now() - started) / 1000)}s\n`);
        for (const e of result.errors || []) process.stderr.write(`  PAGE ERROR: ${e}\n`);
      }
    }
  } finally {
    await browser.close();
  }
  return reports;
}

function print(report) {
  const rows = Object.entries(report.maps).map(([name, r]) => ({ name, ...r }));
  const m = report.meta;
  console.log(`\n== ${m.label}: ${m.build}\n   ${m.size.join('x')}, time=${m.time}, wx=${m.wx}, cam=${m.cam}, ${m.seconds}s per map, `
    + `draws ${m.draws}, ${m.cores} cores, load ${m.loadavg.join(' ')} ==`);
  console.log(table(rows, COLUMNS));
  const worst = (name, get) => {
    const r = rows.reduce((a, b) => (get(b) > get(a) ? b : a));
    return `${name}: ${r.name} (${round(get(r), 2)})`;
  };
  console.log('\nWorst: ' + [worst('draws', (r) => r.draws), worst('triangles', (r) => r.triangles), worst('update p95 ms', (r) => r.updateMs.p95),
    worst('update max ms', (r) => r.updateMs.max), worst('render ms', (r) => r.renderMs.median), worst('load ms', (r) => r.loadMs)].join(' | '));
}

function printHotspots(h) {
  console.log(`\n== Hotspots (unminified build, all maps) ==\nmain thread in JS or GL calls ${h.busyShare}% of the time (browser / waiting `
    + `${h.waitShare}%), garbage collection ${h.gcShare}% of that`);
  const list = (title, rows) => console.log(`\n${title}\n` + table(rows, [['where', (r) => r.where], ['% of busy', (r) => r.percent], ['ms', (r) => r.ms]]));
  list('Project code, self time:', h.selfProject);
  list('Project functions, including what they call:', h.totalProject);
  list('Library code, self time:', h.selfLibrary);
  list('Native calls (WebGL and the DOM), self time:', h.native);
  console.log('\nShader program worked out again, per frame (should be near zero):\n'
    + table(h.rekeys, [['material of geometry made at', (r) => r.where], ['per frame', (r) => r.perFrame]]));
  console.log('\nAllocations (garbage) by the project function that caused them:\n'
    + table(h.allocations, [['where', (r) => r.where], ['KB/frame', (r) => r.KBPerFrame]]));
  const columns = [['geometry made at', (r) => r.where], ['draws', (r) => r.draws], ['tris', (r) => k(r.triangles)],
    ['shadow draws', (r) => r.shadowDraws], ['shadow tris', (r) => k(r.shadowTriangles)], ['instances', (r) => r.instances]];
  console.log('\nPer frame, heaviest triangles:\n' + table([...h.draws].sort((a, b) => b.triangles + b.shadowTriangles - a.triangles - a.shadowTriangles).slice(0, 18), columns));
  console.log('\nPer frame, most draw calls:\n' + table([...h.draws].sort((a, b) => b.draws + b.shadowDraws - a.draws - a.shadowDraws).slice(0, 14), columns));
  if (h.load) list('Loading (japan city), project functions including what they call:', h.load);
}

async function main() {
  const o = parseArgs(process.argv.slice(2));
  if (o.help) return console.log(readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').slice(1, 15).map((l) => l.replace(/^\/\/ ?/, '')).join('\n'));
  if (o.compare) {
    const [a, b] = o.compare.map((f) => JSON.parse(readFileSync(f, 'utf8')));
    return compare(a, b);
  }
  const outDir = join(o.root, '.cache/perf');
  mkdirSync(outDir, { recursive: true });
  const files = (o.files.length ? o.files : [join(o.root, 'index.html')]).slice(0, 2);
  const reports = await run(o, files.map((html, i) => ({
    html, label: files.length > 1 ? `${i ? 'after' : 'before'} (${basename(html)})` : o.label || basename(html),
  })));
  reports.forEach(print);
  if (o.profile) {
    const dir = join(outDir, 'profile-build');
    process.stderr.write('building unminified copy for profiling...\n');
    const html = await buildProfile(o.root, dir);
    const hot = collector(dir, o.root);
    const [profiled] = await run(o, [{ html, label: 'profile' }], { profile: hot });
    const browser = await launch();
    let load;
    try { load = await profileLoad(browser, html, o.root, dir, o); } finally { await browser.close(); }
    const report = reports[reports.length - 1];
    report.hotspots = { ...hot.report(), load };
    for (const [name, m] of Object.entries(profiled.maps)) if (report.maps[name]) report.maps[name].topDraws = m.topDraws;
    printHotspots(report.hotspots);
  }
  const out = o.out || join(outDir, 'report.json');
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, JSON.stringify(reports[reports.length - 1], null, 1));
  console.log(`\nJSON: ${out}`);
  if (reports.length > 1) {
    const first = out.replace(/\.json$/, '') + '.before.json';
    writeFileSync(first, JSON.stringify(reports[0], null, 1));
    console.log(`JSON (first build): ${first}`);
    compare(reports[0], reports[1]);
  }
}

main().catch((e) => {
  console.error(e.stack || e.message);
  process.exit(1);
});
