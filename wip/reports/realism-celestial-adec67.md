# realism adec67

## summary

The celestial effects in src/celestial.js are written and the old aurora is removed from src/backdrop.js (only the aurora was removed). The full build of the current tree succeeds. src/sky.js had not been wired to celestial.js when I finished, so until it is, the game shows no aurora at all.

What is in it:
- **Aurora:** three folded curtains with vertical rays, a sharp green lower hem, teal then violet and muted pink tops, a thin pink lower fringe and slow motion. It takes 24 ray steps with exact integration of each sheet, so it needs no dithering.
- **Night sky:** round, anti-aliased stars with varied brightness and colour and gentle twinkle; a Milky Way with dust lanes; a shooting star about every quarter of a minute.
- **Moon:** dark seas, craters, a slightly gibbous shading and a soft halo.
- **Rainbow:** primary and secondary bows with reversed colour order, a darker band between them and uneven strength along the arc.
- **celestialReflect:** a soft five-step aurora, the moon and the rainbow only.

I checked it with stills from my own harness, and in a scratch copy of the game with sky.js patched the way described under integration (Iceland aurora on the coast and in the mountains, a rainbow, a starry desert night; no console errors). Those looked natural, and clearly better than the old backdrop aurora. Scratch screenshots are in /tmp/claude-0/s/589719084790/scratchpad/celestial/gameshots/ and /tmp/claude-0/s/589719084790/scratchpad/celestial/shots/.

## files

[
 "/home/user/TestCarr/src/celestial.js",
 "/home/user/TestCarr/src/backdrop.js"
]

## integration

For the sky.js owner; main.js needs no changes for this.

1. `import { celestialUniforms, celestialGLSL } from './celestial.js';`
2. Share the same uniform objects with the sky, ocean and environment materials, for example `Object.assign(uniforms, celestialUniforms);` once, after `uniforms` is declared. Do not clone them or use UniformsUtils.
3. Put `${celestialGLSL}` in those three fragment shaders only (celestial() uses fwidth). sky.js must not redeclare uAurora, uStars, uRainbow, uMoonGlow, uCelTime or uMoonDir. All helpers are prefixed cel / CEL_.
4. In updateSky(dt, wx, flash), every frame:
```js
celestialUniforms.uAurora.value = wx.aurora;
celestialUniforms.uStars.value = wx.stars;
celestialUniforms.uRainbow.value = wx.rainbow;
celestialUniforms.uCelTime.value = uniforms.uTime.value; // if never set it runs on the wall clock
celestialUniforms.uMoonGlow.value = moon;                // 0..1, same value as the old uMoon
celestialUniforms.uMoonDir.value.set(-0.4, 0.38, -1).normalize(); // the night sunDir
```
5. Sky shader: DELETE the old moon disc line (`c += uSunCol * (smoothstep(.99982, ...`), since celestial() draws the moon. Then, after cloud, haze and fog are applied to the base colour: `float open = pow(1. - uCloud, 2.) * (1. - uHaze); c = celestial(d, c, open * step(0., d.y));` with d normalized.
6. Ocean: `vec3 c = mix(uWater, celestialReflect(r, skyColor(r), open), fr);`. Use the cheap form here, not celestial().
7. Environment shader: `c = celestialReflect(d, c, pow(1. - uCloud, 2.));` before the ground blend.

The rainbow ignores `open`, so it still shows against broken or rain cloud; uRainbow alone controls it. It is fixed ahead of the viewer (antisolar point about 21 degrees below the horizon, about 6 degrees right; top of the primary bow about 22 degrees up).

The night moon must not also be drawn by any other code. With the patch above, the game built and ran with no shader errors.

## open_issues

- **Not wired yet:** sky.js did not call celestial.js when I finished, and backdrop.js no longer draws an aurora. Please confirm the wiring lands.
- **Performance:** the full aurora is the heaviest part. It was measured only in software GL, where it cost several times a plain sky pass at 1280x720, and celestialReflect was far cheaper. Frame rate on a real GPU is not measured. If it is too slow, lower STEPS in celAurora from 24.
- **Motion:** only stills were checked, at different times. Flow speed, ray shimmer, twinkle and meteor motion have not been watched in real time.
- **Artefact:** faint stair-like banding can still show on a few distant rays near the horizon, mostly where mountains would hide it.
- **Reflections:** the reflected aurora is a soft wash without rays. main.js refreshes the environment map only while the sky is changing, so aurora tint on car paint and wet road will not animate.
- **Milky Way:** the night sky photo has its own faint Milky Way high up. I placed the procedural band rising ahead to the right so the two rarely read as doubled. If the night photo is replaced, nothing here depends on it.