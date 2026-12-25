# realism adf86c

## summary

Weather variety is finished in my three files and verified in the real game on software GL, with Effects wired into a patched copy of main.js. The real src/main.js does not use Effects yet.

- **Weathers:** 20 in total. The original six keys keep their positions. Added: partly, broken, drizzle, downpour, rainbow, lightsnow, blizzard, frost (sun on snow), mist, sandstorm, autumn, blossom, aurora, starry. Each has a Vietnamese name, an emoji and per-region odds. aurora and starry carry time:'night'. All state fields blend smoothly; an extra state.mist drives ground mist.
- **Simulation:** automatic mode run for many hours per region gave no NaN, out-of-range values or weathers foreign to a region.
- **Precipitation:** GPU streaks with varied length and depth, lit by headlights and lightning, plus distant rain sheets.
- **Surfaces:** wet road with puddles and rain ripples, irregular snow ruts, patchy then full snow cover, sand dusting.
- **Effects:** branching lightning, splashes, wheel spray, vehicle lamp reflections on wet road, tumbling leaves and petals, blowing sand and snow, mist banks, fireflies.
- **Audio:** layered rain, gusting wind, tyre noise, birds, crickets, optional surf, improved thunder, all synthesised. I checked it only by offline levels and spectrograms; nobody has listened to it.
- **Screenshots:** in /tmp/claude-0/s/589719084790/scratchpad/weather/out2/. Rain, storm, snow, sandstorm, rainbow, aurora, mist and starry night look natural to me.
- **Trees:** the latest user complaint (stiff, fake trees) is in files I do not own. The one link from my side is feeding weather wind into vegetation.js (see integration).

Nothing was committed, and I only built into scratchpad paths.

## files

[
 "/home/user/TestCarr/src/weather.js",
 "/home/user/TestCarr/src/effects.js",
 "/home/user/TestCarr/src/audio.js"
]

## integration

A working patch of main.js is in /tmp/claude-0/s/589719084790/scratchpad/weather/build.mjs.

**Exports**
- weather.js: `WEATHERS`, `CLIMATE`, `weatherize(material, isRoad)`, `precipLights`, `class Weather`.
- `Weather` keeps the old API (mode, current, choose(index|null, instant), label, icon, state, flash, thunder, update(dt, t, camera, speed, regionId, night) -> changed) and adds a getter `weather.time` ('night' or null).
- effects.js: `class Effects`. audio.js: `STATIONS`, `class Radio`.

**Wiring in main.js**
1. Create it:
```js
import { Effects } from './effects.js';
import { wind } from './vegetation.js';
const effects = new Effects(scene);   // after new Weather(scene)
```
2. New sky signature: `const skyMoving = updateSky(dt, wx, weather.flash);`. Without it, rainbow, aurora, stars and the sand sky do not appear.
3. Every frame, after the hero and traffic are placed and before composer.render():
```js
effects.update({ dt, t, camera, speed: state.v, state: wx, flash: weather.flash, night: sky.night,
  region: region().id, roadY: roadY(s),
  cars: [{ group: hero.group, v: state.v }, ...traffic.list],   // or ...traffic for the old array
  flashDir: uniforms.uFlashDir?.value });                       // bolt lands where the sky lights up
wind.uWind.value = wx.wind;                                     // trees sway with the weather and gusts
```
- `cars`: player first, then nearest first; only the first 8 get spray and reflections. Optional per car: rear, track, type.

4. Night-only weathers:
```js
if (weather.time === 'night' && state.time !== 1) { state.time = 1; labels(); }   // before setTime(state.time)
if (state.timeAuto && !weather.time && (state.timeT += dt) > 100) { /* advance as now */ }
```
- If the user picks a non-night time while such a weather is chosen, call `weather.choose(null)`.
- For the `?wx=` test hook, also call `setTime(1, true)` when `weather.time` is set.

5. Audio, every 0.5 s as now:
```js
radio.setAmbience(wx, state.v, sky.night, { coast: biomeAt(s)[0], region: region().id });
```
- The old (rain, storm, snow, speed) call still works. `radio.thunder()` is unchanged.

**Contracts other owners must keep**
- The road material passed to weatherize(..., true) needs a `map`, with uv.x 0..1 across the 14 m road and uv.y*20 = metres along it. Puddles, ripples and snow ruts depend on this.
- effects.js does not draw stars, meteors, aurora or rainbow; the sky module does.

## open_issues

- No real GPU was available, so frame rate is unmeasured. Effects CPU time was at most about 0.6 ms per frame in Node. Peak particle counts are about 12k rain quads, 19k snow and 6k sand. If weak machines struggle, lower the counts in makePrecip for the "Nhẹ máy" mode.
- Night storm in the countryside (Iceland coast) renders almost black apart from lamps and headlights. This is likely the sky's light and exposure for storm at night, so consider raising exposure in that case.
- Mirrored light streaks on wet road come from vehicle lamps only, not from street lamps or neon signs.
- Snow is a surface tint with no depth. Splashes and ripples appear on the road only.
- Leaves and petals do not follow off-road terrain, so some resting on slopes may float or be buried.
- Splash and reflection positions are approximated from the player car's pose and were checked only visually.
- Rain streaks are faint on small or low-resolution screens. Wheel spray is subtle from the side and can look a bit smoky on dark drying road.
- Audio needs a human listening check for balance against the music.
- Other helpers were editing sky, car, traffic and vegetation during my tests, and main.js was not yet integrated. Re-check screenshots after integration, especially spray and lamp positions against the new car and vehicle models.