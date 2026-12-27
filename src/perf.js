// Run-time performance: keeps the drive smooth on weak and strong machines. It measures frame time,
// scales the render resolution with hysteresis, then steps quality tiers that other modules hook into,
// and offers the tools that remove stutter: shader warm-up, work spread over frames, recycled objects.
// Nothing is stored or sent anywhere. Depends only on three.js, so any module may import it.
import * as THREE from 'three';

/* ---------- settings ---------- */
export const MODES = { auto: 'Tự động', high: 'Đẹp', smooth: 'Mượt' };

// pixelRatio: most scene pixels per CSS pixel; minScale: lowest dynamic resolution inside the tier;
// canvasRatio: density of the canvas the last pass writes (default pixelRatio); floorRatio: lowest scene
// density on a high-density screen; pixels: the most the 3D scene is ever drawn with;
// vegetation / traffic / people / particles: share of the full count; lodDistance: factor on the
// distances where vegetation switches to cheaper models; fogFar: metres, hides the shorter horizon.
export const TIERS = [
  { key: 'min', name: 'Tối giản', pixelRatio: 1, minScale: 0.6, samples: 2, shadowSize: 1024, shadowRange: 34, bloomScale: 0.6,
    vegetation: 0.45, lodDistance: 0.6, traffic: 0.5, people: 0.35, particles: 0.35, chunksAhead: 10, detailChunks: 1, fogFar: 950, envInterval: 2.5 },
  { key: 'low', name: 'Nhẹ', pixelRatio: 1.25, minScale: 0.65, samples: 2, shadowSize: 1024, shadowRange: 40, bloomScale: 0.75,
    vegetation: 0.65, lodDistance: 0.75, traffic: 0.65, people: 0.55, particles: 0.55, chunksAhead: 11, detailChunks: 2, fogFar: 1100, envInterval: 1.5 },
  { key: 'medium', name: 'Cân bằng', pixelRatio: 1.5, minScale: 0.7, samples: 4, shadowSize: 2048, shadowRange: 48, bloomScale: 1,
    vegetation: 0.85, lodDistance: 0.9, traffic: 0.85, people: 0.8, particles: 0.8, chunksAhead: 12, detailChunks: 3, fogFar: 1250, envInterval: 0.8 },
  { key: 'high', name: 'Đẹp', pixelRatio: 1.75, canvasRatio: 2, floorRatio: 1.2, pixels: 3.7e6, minScale: 0.75, samples: 4, shadowSize: 2048, shadowRange: 55, bloomScale: 1,
    vegetation: 1, lodDistance: 1, traffic: 1, people: 1, particles: 1, chunksAhead: 13, detailChunks: 4, fogFar: 1400, envInterval: 0.4 },
];
const TOP = TIERS.length - 1;

// The settings in force. Updated in place, so modules may simply read it each frame.
export const quality = { ...TIERS[TOP], level: TOP, scale: 1, mode: 'high', upscale: 1 };
const listeners = new Set();

// fn(quality) runs now and again after every change. Returns a function that unsubscribes.
export function onQuality(fn) {
  listeners.add(fn);
  fn(quality);
  return () => listeners.delete(fn);
}

function publish(level, scale, mode, extra) {
  Object.assign(quality, TIERS[level], { level, scale, mode }, extra);
  for (const fn of listeners) fn(quality);
}

/* ---------- the decision logic (no DOM, no WebGL: it can be tested with made-up timings) ---------- */
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const VSYNC = 1000 / 60;
const STEP = 0.1;
const round2 = (v) => Math.round(v * 100) / 100;

// The canvas density of a tier in a window, and the range the dynamic resolution may move in (a share of
// the canvas density). A high-density screen gets its own canvas (the last pass scales up and sharpens),
// and the 3D scene is held to the tier's pixel budget, but never below the floor. On a very large screen
// the floor itself gives way, or the budget would be overrun with no room left to adapt.
export function resolution(tier, dpr = 1, width = 0, height = 0) {
  const canvas = Math.min(dpr, tier.canvasRatio ?? tier.pixelRatio);
  const dense = canvas >= 1.5 && !!tier.floorRatio;
  let floor = dense ? tier.floorRatio : canvas * tier.minScale;
  let most = Math.min(canvas, tier.pixelRatio);
  if (tier.pixels && width > 0 && height > 0) {
    const budget = Math.sqrt(tier.pixels / (width * height));
    most = Math.min(most, budget);
    if (dense) floor = Math.min(floor, Math.max(canvas * 0.4, budget * 0.85));
  }
  most = Math.max(most, floor);
  return { canvas, min: round2(floor / canvas), max: round2(Math.min(1, most / canvas)) };
}

// Multisampling: at a high pixel density two samples look like four and cost much less. On a high-density
// canvas it stays at two however far the resolution is lowered: going back to four there would give a
// lower resolution more samples to pay for than the full one.
export const samplesFor = (tier, ratio, canvas = 1) => (canvas >= 1.5 || ratio >= 1.35 ? Math.min(2, tier.samples) : tier.samples);

// A steady sixty on a faster screen. Fed every animation-frame callback, it estimates the screen's
// refresh period and says which callbacks to draw: without this a 120 Hz screen gets 120, 80 and 60
// from one second to the next, which is seen as stutter.
export function createPacer(target = VSYNC) {
  const gaps = [];
  let seen = 0, drawn = 0, period = target, count = 0;
  const every = () => Math.max(1, Math.floor(target / period + 0.1)); // 120 Hz -> 2, 144 -> 2, 240 -> 4
  return {
    tick(now, pace = true) {
      const gap = now - seen;
      seen = now;
      if (gap > 2 && gap < 100) {
        gaps.push(gap);
        if (gaps.length > 90) gaps.shift();
        // (a low percentile: a busy frame only ever lengthens a gap, it does not shorten one)
        if (++count % 10 === 0) period = [...gaps].sort((a, b) => a - b)[Math.floor(gaps.length * 0.15)];
      }
      if (pace && every() > 1 && now - drawn < (every() - 0.5) * period) return false;
      drawn = now;
      return true;
    },
    get period() { return period; },
    get every() { return every(); },
  };
}

// Mean without the slowest few: single hitches must not move the quality.
function trimmed(a) {
  const s = [...a].sort((x, y) => x - y);
  const n = Math.max(1, Math.floor(s.length * 0.95));
  let sum = 0;
  for (let i = 0; i < n; i++) sum += s[i];
  return sum / n;
}

// bounds(level) -> { canvas, min, max }: see resolution(). minLevel = maxLevel keeps the content as it is
// and moves the resolution alone (the Đẹp mode).
export function createGovernor({ level = TOP, scale = 1, minLevel = 0, maxLevel = TOP, dpr = 1, bounds } = {}) {
  const intervals = [], cpus = [];
  let span = 0, settle = 2000, good = 0, wait = 4000;
  let trial = null;  // an upgrade on probation: { level, scale, age }
  let fall = null;   // a run of downgrades: { level, scale, frameMs, steps }
  // after giving up (below), a look now and then whether fewer pixels help after all
  const RETRY = 20000;
  let retry = RETRY, stuck = 0, probe = null; // probe: { level, scale, frameMs }
  const g = { level, scale, cap: VSYNC, frameMs: 0, cpuMs: 0 };
  const limits = bounds || ((l) => ({ canvas: Math.min(dpr, TIERS[l].pixelRatio), min: TIERS[l].minScale, max: 1 }));
  let full = scale >= limits(level).max - 0.005; // at the most the window allows: stays there on resize
  const move = (l, s) => {
    const b = limits(l);
    g.level = l;
    g.scale = round2(clamp(s, b.min, b.max));
    full = g.scale >= b.max - 0.005;
    settle = 800;
  };
  // another tier at (nearly) the same number of pixels, so a step changes one thing at a time
  const toTier = (l) => move(l, (g.scale * limits(g.level).canvas) / limits(l).canvas);

  function slower(frameMs, cpuMs) {
    good = 0;
    if (trial) { // the upgrade was too much: take it back and wait longer before the next try
      move(trial.level, trial.scale);
      trial = null;
      wait = Math.min(wait * 2, 300000);
      return true;
    }
    fall ||= { level: g.level, scale: g.scale, frameMs, steps: 0 };
    const useless = fall.steps >= 5 && frameMs > fall.frameMs * 0.94;
    const canScale = g.scale > limits(g.level).min + 0.005, canDrop = g.level > minLevel;
    if (useless || (!canScale && !canDrop && frameMs > fall.frameMs * 0.94)) {
      // Nothing we turn down helps (30 Hz display, power saving, another program): stop degrading.
      g.cap = frameMs * 1.02;
      stuck = 0;
      const back = fall;
      fall = null;
      move(back.level, back.scale);
      return true;
    }
    const busy = cpuMs > g.cap * 0.85; // the processor is the limit: fewer pixels would not help
    if (canScale && !(busy && canDrop)) move(g.level, g.scale - STEP * (frameMs > g.cap * 1.6 ? 2 : 1));
    else if (canDrop) toTier(g.level - 1);
    else return false;
    fall.steps++;
    return true;
  }

  function faster(passed, cpuMs) {
    fall = null;
    good += passed;
    if (trial || good < wait) return false;
    const before = { level: g.level, scale: g.scale, age: 0 };
    if (g.scale < limits(g.level).max - 0.005) move(g.level, g.scale + STEP); // pixels cost the processor nothing
    else if (g.level < maxLevel && cpuMs < g.cap * 0.65) toTier(g.level + 1);
    else return false;
    trial = before;
    good = 0;
    return true;
  }

  // Feed every frame: the time since the previous one and the main-thread time it took. True = changed.
  g.sample = (interval, cpu = 0) => {
    if (!(interval > 0) || interval > 1500) return false; // hidden tab, loading, debugger
    if (settle > 0) { settle -= interval; return false; }
    intervals.push(interval);
    cpus.push(cpu);
    span += interval;
    // judge an upgrade on probation sooner, so that a wrong one is taken back quickly
    if (span < (trial ? 600 : 1000) || intervals.length < 8) return false;
    const frameMs = (g.frameMs = trimmed(intervals)), cpuMs = (g.cpuMs = trimmed(cpus)), passed = span;
    intervals.length = cpus.length = span = 0;

    if (frameMs < g.cap * 0.8) g.cap = Math.max(VSYNC, frameMs); // whatever capped the rate is gone
    if (probe) {
      const before = probe;
      probe = null;
      // it helps now (the load has changed since we gave up): aim for the full rate again from here
      if (frameMs < before.frameMs * 0.9) { g.cap = VSYNC; retry = RETRY; return false; }
      retry = Math.min(retry * 2, 300000);
      move(before.level, before.scale);
      return true;
    }
    if (g.cap > VSYNC * 1.15 && frameMs <= g.cap * 1.1 && (stuck += passed) >= retry
      && cpuMs < g.cap * 0.85 && g.scale > limits(g.level).min + 0.005) {
      stuck = 0;
      trial = null;
      probe = { level: g.level, scale: g.scale, frameMs };
      move(g.level, g.scale - 2 * STEP);
      return true;
    }
    if (trial && (trial.age += passed) > 9000) { trial = null; wait = Math.max(4000, wait * 0.7); }
    if (frameMs > g.cap * 1.1) return slower(frameMs, cpuMs); // more than one frame in ten missed
    fall = null;
    if (frameMs < g.cap * 1.04) return faster(passed, cpuMs);
    good = Math.max(0, good - passed);
    return false;
  };
  g.hold = (ms) => { settle = Math.max(settle, ms); intervals.length = cpus.length = span = 0; };
  // the window changed size, and with it what the pixel budget allows
  g.refit = () => { trial = fall = probe = null; move(g.level, full ? limits(g.level).max : g.scale); };
  return g;
}

/* ---------- work spread over frames ---------- */
// A queue of jobs run a little per frame. A job is a function (one step) or a generator, which may
// `yield` between stages; its return value is handed to done().
export function createJobs(now = () => performance.now()) {
  const queue = new Map(); // key -> { run, priority, done }
  function first() {
    let best = null;
    for (const entry of queue) if (!best || entry[1].priority < best[1].priority) best = entry;
    return best;
  }
  function step(key, job) {
    let result;
    try {
      if (typeof job.run === 'function') result = { done: true, value: job.run() };
      else result = job.run.next();
    } catch (e) {
      queue.delete(key);
      throw e;
    }
    if (result.done) {
      queue.delete(key);
      job.done?.(result.value);
    }
    return result.done;
  }
  return {
    // lower priority runs first (e.g. distance to the car); a key already queued is left alone
    add(key, run, { priority = 0, done } = {}) {
      if (queue.has(key)) return false;
      queue.set(key, { run, priority, done });
      return true;
    },
    has: (key) => queue.has(key),
    cancel: (key) => queue.delete(key),
    clear: () => queue.clear(),
    get size() { return queue.size; },
    // at least one step, then more while the budget lasts
    run(budgetMs = 3) {
      const until = now() + budgetMs;
      while (queue.size) {
        const [key, job] = first();
        step(key, job);
        if (now() >= until) break;
      }
    },
    // finish one job (or all) now, for the first frame and map changes
    flush(key) {
      for (;;) {
        const entry = key === undefined ? first() : queue.has(key) ? [key, queue.get(key)] : null;
        if (!entry) return;
        step(...entry);
      }
    },
  };
}

/* ---------- steady shader programs ---------- */
// three.js works out a material's shader program again (a lot of garbage) whenever one material serves
// meshes of different kinds in turn. Call steady() on whatever contains InstancedMesh before adding it
// to the scene: every one then has an instanceColor, and the opaque shadow casters share a depth
// material of their own instead of swapping three's with the ordinary meshes.
let instancedDepth = null;
const WHITE = new THREE.Color(1, 1, 1);
function steadyMesh(mesh) {
  if (!mesh.instanceColor) {
    mesh.setColorAt(0, WHITE);
    mesh.instanceColor.array.fill(1);
  }
  const m = mesh.material;
  const cutout = Array.isArray(m) || ((m.map || m.alphaMap) && m.alphaTest > 0) || m.alphaToCoverage || m.displacementMap;
  // cut-outs already get a depth material per source material from three.js
  if (cutout) { if (mesh.customDepthMaterial === instancedDepth) mesh.customDepthMaterial = undefined; }
  else mesh.customDepthMaterial ??= (instancedDepth ||= new THREE.MeshDepthMaterial());
}
export function steady(root) {
  root.traverse((o) => { if (o.isInstancedMesh) steadyMesh(o); });
  return root;
}

/* ---------- recycling ---------- */
export function createPool(create, reset, limit = 64) {
  const free = [];
  return {
    get(...args) {
      const o = free.pop() ?? create(...args);
      reset?.(o, ...args);
      return o;
    },
    put(o) {
      if (free.length < limit) free.push(o);
      else o.dispose?.();
    },
    drain() {
      for (const o of free.splice(0)) o.dispose?.();
    },
  };
}

// InstancedMesh recycled per key with spare capacity, so streaming chunks neither creates GPU buffers
// nor garbage. The meshes come steady() (see above): one shader variant each, no late compile.
export function createInstancePool({ limit = 24 } = {}) {
  const free = new Map(); // key -> meshes
  const fresh = (attribute, count) => {
    attribute.clearUpdateRanges();
    attribute.addUpdateRange(0, count * attribute.itemSize);
    attribute.needsUpdate = true;
  };
  return {
    // Fill with setMatrixAt/setColorAt right away, then computeBoundingSphere().
    get(key, geometry, material, count) {
      const list = free.get(key);
      let best = -1;
      for (let i = 0; list && i < list.length; i++) {
        const size = list[i].instanceMatrix.count;
        if (size >= count && (best < 0 || size < list[best].instanceMatrix.count)) best = i;
      }
      let mesh;
      if (best >= 0) {
        mesh = list.splice(best, 1)[0];
        mesh.geometry = geometry;
        mesh.material = material;
      } else {
        mesh = new THREE.InstancedMesh(geometry, material, Math.max(8, Math.ceil((count * 1.25) / 8) * 8));
        mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        mesh.userData.poolKey = key;
      }
      steadyMesh(mesh);
      mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
      mesh.count = count;
      delete mesh.userData.full;
      mesh.visible = true;
      mesh.boundingSphere = null;
      mesh.instanceColor.array.fill(1, 0, count * 3);
      fresh(mesh.instanceMatrix, count);
      fresh(mesh.instanceColor, count);
      return mesh;
    },
    put(mesh) {
      mesh.removeFromParent();
      let list = free.get(mesh.userData.poolKey);
      if (!list) free.set(mesh.userData.poolKey, (list = []));
      if (list.length < limit) list.push(mesh);
      else mesh.dispose();
    },
    dispose() {
      for (const list of free.values()) for (const m of list) m.dispose();
      free.clear();
    },
  };
}

// Fisher-Yates with a fixed seed. Shuffle planting lists once so that thin() removes evenly.
export function shuffle(list, seed = 1) {
  let s = seed >>> 0;
  for (let i = list.length - 1; i > 0; i--) {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    const j = (s >>> 8) % (i + 1);
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

// Draw only a share of an InstancedMesh (reversible, no rebuild).
export function thin(mesh, share) {
  mesh.userData.full ??= mesh.count;
  mesh.count = Math.round(mesh.userData.full * share);
}

/* ---------- shader warm-up ---------- */
// Compiles every program in `scene` (plus `extras`, objects that will only appear later) without
// blocking, then draws one tiny frame with everything visible so that shadow programs, geometry and
// textures are on the GPU before the first real frame. Safe to call while the game loop runs.
export async function warmUp(renderer, scene, camera, { extras = [], timeout = 10000 } = {}) {
  const target = new THREE.WebGLRenderTarget(64, 36, { type: THREE.HalfFloatType });
  const added = extras.filter((o) => !o.parent);
  const within = (fn) => {
    const previous = renderer.getRenderTarget();
    if (added.length) scene.add(...added);
    try {
      renderer.setRenderTarget(target); // same output colour space as the real scene pass
      return fn();
    } finally {
      renderer.setRenderTarget(previous);
      for (const o of added) o.removeFromParent();
    }
  };
  const ready = within(() => renderer.compileAsync(scene, camera));
  await Promise.race([ready, new Promise((resolve) => setTimeout(resolve, timeout))]);
  within(() => {
    const restore = [];
    const lights = new Map();
    scene.traverseVisible((o) => { if (o.isLight) lights.set(o, true); });
    scene.traverse((o) => restore.push([o, o.visible, o.frustumCulled, o.isInstancedMesh ? o.count : -1]));
    // Forced after the scene's own onBeforeRender, which may hide things again (level-of-detail code).
    const own = Object.hasOwn(scene, 'onBeforeRender'), hook = scene.onBeforeRender;
    scene.onBeforeRender = function (...args) {
      hook.apply(this, args);
      scene.traverse((o) => {
        o.visible = o.isLight ? lights.has(o) : true; // the number of lights is part of every program
        o.frustumCulled = false;
        if (o.isInstancedMesh && o.count === 0) o.count = 1;
      });
    };
    try {
      renderer.render(scene, camera);
    } finally {
      if (own) scene.onBeforeRender = hook;
      else delete scene.onBeforeRender;
      for (const [o, visible, culled, count] of restore) {
        o.visible = visible;
        o.frustumCulled = culled;
        if (count >= 0) o.count = count;
      }
    }
  });
  target.dispose();
}

/* ---------- reflections ---------- */
// Keeps the sky reflection map current without hitches or garbage: one cube face per frame, then one
// filtering step into the same PMREM target (PMREMGenerator.fromScene would allocate a new one each time).
export function createEnvRefresher(renderer, envScene, { size = 256, near = 1, far = 4000 } = {}) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const cube = new THREE.WebGLCubeRenderTarget(size, { type: THREE.HalfFloatType });
  const cameras = new THREE.CubeCamera(near, far, cube);
  let target = null, face = -1, dirty = false, age = Infinity;

  function renderFace(i) {
    if (cameras.coordinateSystem !== renderer.coordinateSystem) {
      cameras.coordinateSystem = renderer.coordinateSystem;
      cameras.updateCoordinateSystem();
    }
    cameras.updateMatrixWorld();
    const previous = renderer.getRenderTarget(), side = renderer.getActiveCubeFace(), mip = renderer.getActiveMipmapLevel();
    renderer.setRenderTarget(cube, i);
    renderer.render(envScene, cameras.children[i]);
    renderer.setRenderTarget(previous, side, mip);
  }
  const filter = () => {
    target = pmrem.fromCubemap(cube.texture, target);
  };
  const env = {
    // the same texture object for good, once refresh() has run: assign it to scene.environment once
    get texture() { return target?.texture ?? null; },
    // everything at once (first frame, map or time jump)
    refresh() {
      for (let i = 0; i < 6; i++) renderFace(i);
      filter();
      face = -1; dirty = false; age = 0;
      return env.texture;
    },
    request() { dirty = true; },
    // once per frame; pass hold = true to postpone (e.g. during a lightning flash)
    update(dt, hold = false) {
      age += dt;
      if (!target) return env.refresh();
      if (hold) return env.texture;
      if (face >= 0) {
        if (face < 6) renderFace(face++);
        else { filter(); face = -1; }
      } else if (dirty && age >= quality.envInterval) {
        dirty = false; age = 0; face = 0;
      }
      return env.texture;
    },
    dispose() {
      target?.dispose();
      cube.dispose();
      pmrem.dispose();
    },
  };
  return env;
}

/* ---------- the running game ---------- */
function isSoftware(name) {
  return /swiftshader|llvmpipe|softpipe|software|basic render/i.test(name);
}

// A first guess so a weak machine does not stutter through its first seconds; 'auto' corrects it.
function startLevel(renderer) {
  let name = '';
  try {
    const gl = renderer.getContext();
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    name = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  } catch { /* keep the default */ }
  if (isSoftware(name)) return 0;
  const phone = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
  const small = (navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 4;
  if (/mali|adreno (tm )?[3-5]\d\d|powervr|(hd|uhd) graphics [2-5]\d{2,3}\b/i.test(name)) return 1;
  return phone || small ? 2 : TOP;
}

function createPerf() {
  let renderer, composer, bloom, sizeBloom, sun, governor, width = 1, height = 1, canvasRatio = 0;
  let mode = 'auto', last = 0, started = 0, cpu = 0, changes = 0, fixed = false, frames = 0;
  let frameEma = VSYNC, cpuEma = 4;
  let resting = null, screenHz = 0; // see screenRate()
  const pacer = createPacer();
  const modeListeners = new Set();
  const dpr = () => (typeof devicePixelRatio === 'number' ? devicePixelRatio : 1);
  const bounds = (level) => resolution(TIERS[level], dpr(), width, height);

  function applyRenderer() {
    if (!renderer) return;
    const cap = bounds(quality.level).canvas;
    if (cap !== canvasRatio || renderer.domElement.width !== Math.floor(width * cap) || renderer.domElement.height !== Math.floor(height * cap)) {
      canvasRatio = cap;
      renderer.setPixelRatio(cap);
      renderer.setSize(width, height);
    }
    if (composer) {
      // The canvas keeps its size; only the scene is rendered smaller and scaled up by the last pass.
      const ratio = cap * quality.scale;
      composer.setPixelRatio(ratio);
      composer.setSize(width, height);
      // The glow is blurred anyway: it has one size whatever the render resolution, so it never swells
      // or shrinks when that moves.
      const glow = Math.min(cap, 1.5) * quality.bloomScale;
      sizeBloom?.(Math.round(width * glow), Math.round(height * glow));
      // Multisampling is only needed where the scene is drawn. With an even number of swapping passes
      // that is always the same buffer.
      const swaps = composer.passes.filter((p) => p.enabled && p.needsSwap).length;
      const wanted = samplesFor(quality, ratio, cap);
      for (const [rt, samples] of [[composer.readBuffer, wanted], [composer.writeBuffer, swaps % 2 ? wanted : 0]]) {
        if (rt.samples !== samples) { rt.samples = samples; rt.dispose(); }
      }
    }
    if (sun?.shadow) {
      const s = sun.shadow, c = s.camera;
      if (s.mapSize.x !== quality.shadowSize) {
        s.mapSize.set(quality.shadowSize, quality.shadowSize);
        if (s.map) {
          s.map.depthTexture?.dispose();
          s.map.dispose();
          s.map = null;
        }
      }
      const r = quality.shadowRange;
      if (c.right !== r) {
        Object.assign(c, { left: -r, right: r, top: r, bottom: -r });
        c.updateProjectionMatrix();
      }
    }
  }

  function set(level, scale) {
    changes++;
    // how far the picture is stretched on its way to the screen: the last pass sharpens to match
    publish(level, scale, mode, { upscale: dpr() / (bounds(level).canvas * scale) });
    applyRenderer();
  }

  function start(next, asked) {
    mode = next;
    const guess = renderer ? startLevel(renderer) : TOP;
    if (next === 'high') {
      // the content stays whole; only the resolution gives way (screenshot tools get the full picture)
      const full = bounds(TOP).max;
      governor = navigator.webdriver && !asked ? null : createGovernor({ level: TOP, scale: full, minLevel: TOP, maxLevel: TOP, bounds });
      set(TOP, full);
    } else {
      const max = next === 'smooth' ? 1 : TOP;
      const level = Math.min(guess, max);
      const scale = level === 0 ? 0.75 : level === 1 ? 0.85 : bounds(level).max;
      governor = createGovernor({ level, scale, maxLevel: max, bounds });
      set(governor.level, governor.scale);
    }
    for (const fn of modeListeners) fn(mode);
  }

  const api = {
    jobs: createJobs(),
    // Call once. mode: 'auto' | 'high' | 'smooth'. The address may force it: ?q=auto|high|smooth|0..3
    attach({ renderer: r, composer: c, bloom: b, sun: s, mode: wanted } = {}) {
      renderer = r; composer = c; bloom = b; sun = s;
      width = innerWidth; height = innerHeight;
      if (bloom) { // sized here, not by the composer with the scene (see applyRenderer)
        sizeBloom = bloom.setSize.bind(bloom);
        bloom.setSize = () => {};
      }
      const asked = new URLSearchParams(location.search).get('q');
      if (typeof window !== 'undefined') window.__perf = api; // read by tools/perf.mjs
      document.addEventListener('visibilitychange', () => governor?.hold(1500));
      if (/^[0-3]$/.test(asked)) { // a fixed tier, for testing and measuring
        governor = null; mode = 'high'; fixed = true;
        set(Number(asked), bounds(Number(asked)).max);
        return;
      }
      // automated browsers (screenshot tools) get the full picture unless they ask otherwise
      if (MODES[asked]) start(asked, true);
      else start(MODES[wanted] ? wanted : navigator.webdriver ? 'high' : 'auto');
    },
    resize(w = innerWidth, h = innerHeight) {
      width = w; height = h;
      if (governor) {
        governor.refit();
        governor.hold(500);
        set(governor.level, governor.scale);
      } else set(quality.level, bounds(quality.level).max); // the full picture, as this window allows it
    },
    // First thing in the animation loop (pass the timestamp it receives). False: skip this one, so that a
    // fast screen shows a steady sixty (the "Mượt" mode runs as fast as the screen does).
    frame(now) {
      if (resting) {
        const r = resting;
        r.until ||= now + r.ms;
        if (r.last) r.gaps.push(now - r.last);
        r.last = now;
        if (now >= r.until) {
          resting = null;
          last = 0; // the pause was not a frame
          // (the first callbacks of the pause still wait for the frames already on their way)
          const gaps = r.gaps.slice(Math.floor(r.gaps.length / 3)).sort((a, b) => a - b);
          if (gaps.length) screenHz = Math.round(1000 / gaps[gaps.length >> 1]);
          r.resolve(screenHz);
        }
        return false;
      }
      if (!pacer.tick(now, mode !== 'smooth' && !fixed)) return false;
      frames++;
      started = performance.now();
      const interval = last ? now - last : 0;
      last = now;
      if (interval > 0 && interval <= 1500) frameEma += (interval - frameEma) * 0.05;
      if (governor?.sample(interval, cpu)) set(governor.level, governor.scale);
      return true;
    },
    // Draws nothing for a moment and times the callbacks: while a heavy scene is drawn they come at its frame
    // rate, which is not the screen's. For the measurement's report; resolves with the screen's rate (Hz).
    screenRate(ms = 700) {
      return new Promise((resolve) => { resting = { ms, gaps: [], last: 0, until: 0, resolve }; });
    },
    // frames drawn so far, and when the last one began: for the on-screen measurement
    get drawn() { return { frames, at: last }; },
    // last thing in the animation loop
    frameEnd() {
      cpu = performance.now() - started;
      cpuEma += (cpu - cpuEma) * 0.05;
    },
    // milliseconds that background work (chunk building) may take in this frame
    budget() {
      return clamp((governor?.cap ?? VSYNC) - cpuEma - 7, 1.5, 6);
    },
    // ignore timings for a while: map change, warm-up, anything expected to be slow
    hold(seconds) { governor?.hold(seconds * 1000); },
    setMode(next) { if (MODES[next] && next !== mode) start(next); },
    cycleMode() {
      const keys = Object.keys(MODES);
      api.setMode(keys[(keys.indexOf(mode) + 1) % keys.length]);
      return mode;
    },
    onMode(fn) { modeListeners.add(fn); return () => modeListeners.delete(fn); },
    get mode() { return mode; },
    get label() { return MODES[mode]; },        // 'Tự động' | 'Đẹp' | 'Mượt'
    get tierName() { return quality.name; },    // what is in force right now
    get stats() {
      const ratio = bounds(quality.level).canvas * quality.scale;
      return {
        mode, level: quality.level, tier: quality.key, scale: quality.scale, pixelRatio: ratio,
        samples: composer ? composer.readBuffer.samples : samplesFor(quality, ratio, bounds(quality.level).canvas),
        // (a slow scene can only make the screen look slower than it is, never faster)
        refresh: Math.max(screenHz, Math.round(1000 / pacer.period)), paced: mode !== 'smooth' && !fixed && pacer.every > 1, dynamic: !!governor,
        frameMs: Math.round(frameEma * 10) / 10, fps: Math.round(1000 / frameEma), cpuMs: Math.round(cpuEma * 10) / 10, changes,
      };
    },
  };
  return api;
}

export const perf = createPerf();
