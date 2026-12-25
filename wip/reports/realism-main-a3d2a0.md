# realism a3d2a0

## summary

The sky, celestial, vegetation and weather work is now wired into the real /home/user/TestCarr/src/main.js. The build is at /tmp/claude-0/s/589719084790/scratchpad/integrate/game.html, 14,196,122 bytes (about 14.2 MB, limit 30 MB). Nothing was committed, and I did not rebuild the root index.html.

Verified in software GL (stills):
- All 20 weather keys, all 5 times including dusk, and all 12 region/scenery maps had no page errors. The all-maps run came before a last small blossom tweak, which I checked with two more shots.
- Aurora, stars, moon, rainbow, lightning (flash forced for the test), rain, snow, sandstorm, fog and mist render.
- The chooser now has two tabs, with weathers grouped by family. It fits 1280x720 and 390x844 without scrolling.
- Night weathers force night, a fixed time comes back afterwards, and the T, R and N keys work.

Fixed after looking at screenshots:
- Trees and plants: the flat electric-blue lupine is redrawn, desert bushes are duller, blossom tones vary more, and flower drifts no longer line up along the road edge.
- Light: blinding sun glint on wet road under overcast (much reduced), night storm that was almost black, dark daytime city streets, and lamp light cut off with a hard edge on slopes.
- Small things: stars toned down and hidden behind the moon, sandstorm grains no longer read as rain, fireflies only in Japanese and European countryside.
- Removed the dead sky entries from the two asset tools and updated README.md in Vietnamese.

Not achieved or not checked:
- Frame rate on a real GPU is unmeasured. Sampled frames reached about 2.8 million triangles (US canyon) and about 1,000 draw calls (Tokyo).
- Nobody has listened to the audio.
- Wind sway, aurora motion and time cross-fades were not watched in motion.
- Cacti still look smooth and toy-like.

## files

[
 "/home/user/TestCarr/src/main.js",
 "/home/user/TestCarr/src/index.html",
 "/home/user/TestCarr/src/celestial.js",
 "/home/user/TestCarr/src/weather.js",
 "/home/user/TestCarr/src/effects.js",
 "/home/user/TestCarr/src/world.js",
 "/home/user/TestCarr/src/vegetation.js",
 "/home/user/TestCarr/tools/impostor-page.js",
 "/home/user/TestCarr/assets/foliage/cards.webp",
 "/home/user/TestCarr/tools/fetch-assets.mjs",
 "/home/user/TestCarr/tools/process-assets.mjs",
 "/home/user/TestCarr/README.md",
 "/tmp/claude-0/s/589719084790/scratchpad/integrate/game.html",
 "/tmp/claude-0/s/589719084790/scratchpad/integrate/base/main.js",
 "/tmp/claude-0/s/589719084790/scratchpad/integrate/base/index.html"
]

## integration

Other helpers keep their own diverged copies of main.js (places, camera, car, lighting, water, people, chooser and so on). Do not copy any of them over the real one. Three-way merge against /tmp/claude-0/s/589719084790/scratchpad/integrate/base/main.js (the pre-wiring version). What a merge must keep:

- Imports: `TIME_ORDER` from sky.js, `Effects` from effects.js, `wind` from vegetation.js.
- Setup: `const effects = new Effects(scene)`; `const onRoad = [{ group: hero.group, v: 0 }, ...traffic]`. A new traffic system must pass `[{group, v, rear?, track?, type?}]` with the player first.
- Each frame: `if (syncNight()) labels(); setTime(state.time)`; `updateSky(dt, weather.state, weather.flash)`; `wind.uWind.value = wx.wind`.
- After cars and camera are placed: `onRoad[0].v = state.v; effects.update({dt, t, camera, speed: state.v, state: wx, flash: weather.flash, night: sky.night, region: region().id, roadY: roadY(s), weights: biomeAt(s), cars: onRoad, flashDir: uniforms.uFlashDir.value})`.
- `backdrop.update({..., murk: wx.haze, cloud: wx.cloud})`; `radio.setAmbience(wx, state.v, sky.night, {coast: w[0], region: region().id})`.
- Light: gloom is zero at night; sunLight fades out between cloud 0.6 and 0.92; hemi gets city fill by day and cloud fill at night; exposure rises on clouded or stormy nights. If another lighting module replaces this block, re-check wet-road glare and night storm.
- Weather and time choice: any new chooser (chooser.js) must go through `pickWeather(index or -1)` and `pickTime(index or -1)`; keys use `nextTime()`. `holdsNight()` forces night only for hand-picked aurora or starry.
- index.html: `[data-tab]` buttons toggle `#mapList` and `#skyList`.
- Test hook: `?wx=&time=` still works; an unknown wx is ignored.
- assets/foliage/cards.webp was regenerated (only the lupine cell differs visibly), so helper copies with the old atlas should not overwrite it.
- celestial uniforms need no main.js wiring; sky.js sets them.

## open_issues

- Other helpers were still adding or editing files in the tree during this work (car.js, textures.js, roadsurface.js, journey.js, places/, traffic.js, vehicles.js, camera.js, chooser.js, perf.js, garage/). game.html reflects the tree at about 21:43 UTC; re-test after they merge.
- The root index.html shows as modified by someone else and is not this build. Run `npm run build` once everything is merged.
- No real-GPU frame rate or memory measurement. The aurora shader, the sky's photo sampling and grass overdraw are the things to watch.
- Trees and plants still imperfect: cherry canopies read as a fairly flat pink mass at mid distance; some can overlap conifers in the Japanese hills; grass looks sparse on the US coast hillside; saguaro cacti (structures.js, not edited) look toy-like.
- A bright reflection can still show on wet road at dawn.
- Night storm in open countryside is now readable but still very dark.
- Snow can fall on cherry blossom in Japan, which looks seasonally odd.
- backdrop.js still shades mountains from the old sun azimuth for daytime.
- Old sky .hdr/.jpg deletions are still unstaged in git; build.js keeps an unused .hdr loader.