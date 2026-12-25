# hero a6e932

## summary

Delivered src/perf.js (adaptive quality and anti-stutter tools) and tools/perf.mjs (12-map meter and build comparison). Nothing in the repo imports perf.js yet. I wired it into my own snapshot of b22f9f5 to test it. Nothing was committed.

BASELINE (b22f9f5, 960x540, time=0, clear, chase cam, 8 s per map, draws skipped). Per map: draws / triangles (M) / JS garbage KB per frame / load ms:
usa coast 435/3.25/116/1569; usa city 482/0.58/144/1126; usa hills 405/3.74/134/1178; europe coast 470/3.04/110/1214; europe city 351/1.17/173/1115; europe hills 464/1.96/275/1079; japan coast 716/2.46/345/1100; japan city 982/1.07/743/1154; japan hills 451/1.32/156/1109; iceland coast 379/3.18/135/1216; iceland city 407/0.98/111/1261; iceland hills 290/4.93/127/1238.
Also: shadow triangles 68k-1.17M, programs 35-51, textures 39-58 (about 164-257 MB estimated), scene update median 0.5-0.9 ms, render submission median 1.2-3.3 ms.

WORST OFFENDERS (b22f9f5 lines):
1. Shader programs worked out again every frame (38.5/frame standard material plus 23.5/frame depth material on japan+iceland, about 270 KB/frame of garbage): src/world.js ~406-413 (`if (tinted) mesh.setColorAt`), sharing the kit material built around src/structures.js:659; also src/main.js:111 refreshEnv (new PMREM target each time).
2. Draw calls: src/structures.js:1968-1973 wires, one THREE.Line per wire, about 175 draws/frame in Japan. Car tyres and rims (src/car.js:591, 624) about 27-28 draws each; car.js has since been rewritten.
3. Triangles: boulders src/world.js:214 (via :178), 514k average and 1.23M plus 560k shadow on japan/iceland hills; grass world.js:231, 344-406k; palm fronds world.js:133/213, 134k; barrier world.js:215, 134k; car bodies car.js:509, about 141k; far scenery backdrop.js:247/697, 112-138k.
4. Loading (japan city, software): first-frame shader compile (main.js frame, several seconds); initStructures structures.js:1888 about 770 ms; backdrop build about 570 ms; car.js:353 about 400 ms; HDR parse sky-assets.js:36 about 470 ms; sky.js:67 about 300 ms.
5. Texture memory is mostly the large sky images.

GAINS WITH perf.js WIRED IN (my snapshot vs baseline, 12 maps, builds run alternately):
- garbage 213 -> 82 KB/frame (-62%; japan city 736 -> 115)
- late shader compiles 4 -> 0; programs 41 -> 38
- render submission median 1.89 -> 1.72 ms; JS heap -5%; draws and triangles unchanged
- scene update median 0.73 -> 0.82 ms. p95 read 1.84 -> 2.53 in the 8 s run, but a 20 s rerun on 4 maps gave 2.63 -> 2.48, so I treat that as noise
- in that rerun the new build completed 27% more frames in the same time (loaded machine, draws skipped)
- cost: the Start button enables about 0.65 s later (warm-up now happens before it); first frame unchanged; more GL buffers (pooled meshes, +0.35 MB)
The high tier looks the same as before in screenshots. The lowest tier still reads as the same game. In a live software-GPU run, auto mode stepped from high down to min with no page errors across a map change, mode keys and a resize.

CURRENT WORKING TREE (scratch copy taken mid-edit by others, vs baseline, 12 maps): programs 41 -> 59; update median 0.67 -> 1.23 ms, p95 1.71 -> 3.62 ms; render median 1.8 -> 2.83 ms; uploads 0.9 -> 52 KB/frame (up to 156); garbage 214 -> 328 KB/frame; heap 97 -> 118 MB; triangles -25%; draws unchanged.
New causes found:
- src/vegetation.js:845/898 Forest.update re-uploads its instance buffers every frame (about 150 KB/frame on japan and europe hills, essentially all the upload traffic there).
- src/car.js:415 blurMaterial is transparent and DoubleSide without forceSinglePass, so three.js draws it twice and re-derives the program each pass (wheel discs, about 8 per frame).
- src/world.js:419 still causes the kit and depth material re-derivations (18.6 and 7.8 per frame).

## files

[
 "/home/user/TestCarr/src/perf.js",
 "/home/user/TestCarr/tools/perf.mjs"
]

## integration

API (import from './perf.js'; depends only on three):
- quality: live object with level 0..3, key min|low|medium|high, name, scale, mode, pixelRatio, samples, shadowSize, shadowRange, bloomScale, vegetation, lodDistance, traffic, people, particles, chunksAhead, detailChunks, fogFar, envInterval. Read it each frame, or onQuality(fn) (runs now and on change, returns unsubscribe).
- perf.attach({renderer, composer, bloom, sun, mode?}), perf.resize(w,h), perf.frame(now), perf.frameEnd(), perf.hold(seconds), perf.budget(), perf.setMode('auto'|'high'|'smooth'), perf.cycleMode(), perf.onMode(fn), perf.mode, perf.label ('Tự động'|'Đẹp'|'Mượt'), perf.tierName, perf.stats.
- perf.jobs: add(key, fnOrGenerator, {priority, done}), has, cancel, clear, size, run(ms), flush(key?).
- warmUp(renderer, scene, camera, {extras, timeout}) is async. createEnvRefresher(renderer, envScene, {size, near, far}) gives refresh(), request(), update(dt, hold), texture, dispose().
- steady(root), createInstancePool({limit}).get(key, geometry, material, count) / put(mesh) / dispose(), createPool(create, reset, limit), shuffle(list, seed), thin(mesh, share).
- URL ?q=auto|high|smooth|0..3. Automated browsers (navigator.webdriver) default to 'high' so screenshots show full quality.

src/main.js (current line numbers, may shift):
1. import { perf, quality, warmUp, createEnvRefresher } from './perf.js'.
2. Line 26: antialias: false.
3. Lines 112-119: replace pmrem, envRT and refreshEnv with `const env = createEnvRefresher(renderer, envScene);`. Lines 458-459 become `if (skyMoving) env.request(); scene.environment = env.update(dt, weather.flash > 0.05);`. Remove other envRT/refreshEnv/envAge uses.
4. Remove state.hq (line 126). resize() keeps only `perf.resize(innerWidth, innerHeight)` and the camera aspect update. Delete its setPixelRatio/setSize/composer/bloom/castShadow lines. Call `perf.attach({ renderer, composer, bloom, sun: sunLight })` once before the first resize().
5. Button: set('hq', perf.label); action hq() { perf.cycleMode(); } (drop world.details = state.hq). Refresh the label through perf.onMode. Retitle the 'Đẹp / nhẹ máy' button and README line to cover the three modes.
6. frame(now): `perf.frame(now);` first; `perf.frameEnd();` right after composer.render().
7. Traffic: show only ceil(count * quality.traffic) vehicles (in the main.js loop, or in src/traffic.js's spawner).
8. scene.fog.far = Math.min(wx.far, quality.fogFar).
9. Before enabling #go and before setAnimationLoop: `setTime(state.time); updateSky(0); scene.environment = env.refresh(); await warmUp(renderer, scene, camera);`.
10. On map change: perf.hold(3), and `await warmUp(renderer, scene, camera)` while the fade still covers the screen.
11. While the chooser/showroom overlay is open (it has its own renderer), call perf.hold(1) or skip main rendering so the governor does not react.

src/world.js:
- Minimum fix (one line): steady(group) just before buildChunk returns (removes the re-derivations).
- Better: createInstancePool; make buildChunk a generator with yields and queue it in perf.jobs; update(s, origin, now=false) with perf.jobs.flush() when now, else perf.jobs.run(perf.budget()) (main.js calls update(s, origin, 99) -> update(s, origin, true)); use quality.chunksAhead and quality.detailChunks; shuffle(items, k+1) then thin(mesh, quality.vegetation) for plant lists; perf.jobs.clear() in reset.
- The rock LOD mesh shares instanceMatrix/instanceColor with its partner, so do not pool that pair as is.
- Line 453: forest.update(renderer, camera, this.chunks, quality.lodDistance).
- Reference implementation (based on b22f9f5; port by hand, do not copy over current files): /tmp/claude-0/s/589719084790/scratchpad/perf/game/src/main.js and world.js.

Other owners:
- src/car.js:415: add forceSinglePass: true to blurMaterial.
- src/vegetation.js:845-905: skip the rebuild and upload when nothing visible changed. Keep instance z chunk-local or in a moving parent, since z currently changes with the floating origin every frame.
- src/weather.js:286: size uRes from the render target, or the streak min width is wrong at reduced resolution: `const rt = renderer.getRenderTarget(); if (rt) u.uRes.value.set(rt.width, rt.height); else renderer.getDrawingBufferSize(u.uRes.value);`.
- Particles in weather.js/effects.js: scale counts by quality.particles. People modules: scale by quality.people.
- Never change the number of lights, castShadow or fog type at run time (forces recompiles). Call steady() on any other root holding InstancedMesh.
- src/structures.js:1968-1973: merge wires into one LineSegments per chunk or span group.

tools/perf.mjs: `node tools/perf.mjs` (all 12 maps), `node tools/perf.mjs old.html new.html`, `--profile` (file:line hotspots), `--help`. Baseline build for after-integration comparison: /tmp/claude-0/s/589719084790/scratchpad/perf/baseline.html.

## licences

No third-party assets or code were downloaded or added. src/perf.js and tools/perf.mjs were written for this project. perf.js imports only three (MIT). perf.mjs uses playwright (Apache-2.0) and esbuild (MIT), both already installed.

## open_issues

- All timings come from a shared, software-rendered 4-core machine (load about 4-11). Real GPU cost and real frame pacing were not measured, and no real-GPU or phone test was done.
- The governor was checked with simulated timings and one live software-GPU run. Its thresholds may need tuning on real hardware.
- perf.js is not wired into the real main.js/world.js, so the gains above do not reach the game until the integration steps are applied. Re-run the tool afterwards.
- Current-tree numbers come from a copy taken while others were editing, so treat them as a snapshot.
- Without KHR_parallel_shader_compile, warm-up blocks and adds load time before the Start button enables.
- Not measured: night, rain or snow, other cameras, or pedestrians.
- The tool reports GL buffers/VAOs rather than three.js's geometry count, and texture MB is an estimate (an over-counting bug was fixed before the final copy). It does not take the shared renderlock.cjs itself; wrap it when other browsers are running.
- Still worth doing outside my files: car level of detail, cheaper distant boulders and grass, smaller sky textures.

## screenshots

[
 "/tmp/claude-0/s/589719084790/scratchpad/perf/shots-before/japan.png",
 "/tmp/claude-0/s/589719084790/scratchpad/perf/shots-after/japan.png",
 "/tmp/claude-0/s/589719084790/scratchpad/perf/shots-after/japan_min.png",
 "/tmp/claude-0/s/589719084790/scratchpad/perf/shots-before/iceland.png",
 "/tmp/claude-0/s/589719084790/scratchpad/perf/shots-after/iceland.png",
 "/tmp/claude-0/s/589719084790/scratchpad/perf/shots-after/iceland_min.png",
 "/tmp/claude-0/s/589719084790/scratchpad/perf/live_auto.png",
 "/tmp/claude-0/s/589719084790/scratchpad/perf/live_high.png"
]