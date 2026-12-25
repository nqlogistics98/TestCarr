# Lighting (src/lighting*.js)

## State
Done and in `src/` (not yet imported by the shared main.js): `lighting.js`, `lighting-shader.js`,
`lighting-glow.js`, `lighting-emitters.js`, `lighting-lamps.js`. No new assets, no three.js lights.
Verified with the destination engine (test host snapshot `scratchpad/lighting2/game`, hooks in
`scratchpad/lighting2/hook.py`): Hội An, Sài Gòn, Đà Nẵng, Hạ Long, Sa Pa at night, dusk, rain, fog.
`lighting.js` imports `./places/kit.js` (LAYERS) and `./regions.js`.
Left: region-world hook check against current world.js / traffic.js, frame cost (see bottom).

## Wiring (main.js)
```js
import { Lighting } from './lighting.js';
const lighting = new Lighting(scene);          // after the scene exists
hero.spot.visible = false;                     // once: the light field draws the beam; car.js still reads spot.intensity
lighting.patchWater(ocean.mesh.material);      // once, for every water ShaderMaterial with `varying vec3 vW`
water?.group.traverse((o) => { if (o.material) lighting.patchWater(o.material); });  // water.js
```
Every frame, at the END of `frame()` (after camera, vehicles, sun, fog and exposure are set; before render):
```js
const leftHand = region().leftHand;
lighting.vehicle(hero.group, { leftHand, brake, headAt: [0.6, 0.63, -2.16], tailAt: [0.62, 0.74, 1.95] });
lighting.traffic(traffic, camera);             // traffic.js instance (also hides its painted pools)
// old makeCar traffic instead: for (const c of cars) lighting.vehicle(c.group, { leftHand });
lighting.update({ dt, t, camera, night: sky.night, weather: wx, region: region().id, weights: biomeAt(s),
  weightsAhead: biomeAt(s + 500), origin, roadY: roadY(s), roadSlope: (roadY(s + 40) - roadY(s - 10)) / 50,
  flash: weather.flash });
scene.fog.color.add(lighting.fogAdd);
sunLight.intensity *= lighting.moon;
renderer.toneMappingExposure *= lighting.exposure;
Object.assign(bloom, lighting.bloom);          // replaces `bloom.strength = 0.18 + sky.night * 0.3`
```
`fogAdd`, `moon`, `exposure` multiply values that main.js must reset each frame (it already does).
Quality: `lighting.setQuality(0|1|2)`; with perf.js:
`onQuality((q) => lighting.setQuality(q.level >= 3 ? 2 : q.level >= 1 ? 1 : 0))`.
If shaders are warmed up ahead of time (perf.warmUp), call `lighting.adopt(group)` first.

## Destinations (places/): nothing to wire
`update()` adopts every new Group added to the scene: kit geometry (`glow` attribute, window/shop
layers) becomes street lamps, lanterns, shopfront spill; all Standard materials get the light; road
materials (program key `-road`) also get wet reflections. A module can hand-place lights with
`group.userData.lights = [{ position:[x,y,z], color:[r,g,b], intensity, range, size }]` (group space), or
`lighting.addEmitter(spec)` / `lighting.dynamic(spec)`. Opt a material out: `material.userData.noLightField = true`.

## Region world (usa/europe/japan/iceland in world.js): street lamps need the hook
In world.js (`new World(scene, assets, lighting)` keeps a module variable `lighting`):
1. constructor, after build: `lighting.patch(M.road, { reflect: true, paint: true }); lighting.patch(M.ground, { reflect: true });`
2. in buildChunk, delete the `put('lamp', ...)` and `put('pool', ...)` lines (keep 'pole'), and in setNight the
   two `M.pool` / `M.lamp` lines.
3. just before `for (const [name, items] of Object.entries(lists))`... see `wip/lighting/world.js` line 464:
   after the meshes are made,
   `owned.push(...lighting.chunk(group, { lists, parts: G, region: id, weights: [coast, city, hills], s0, roadX, roadY }));`
`chunk()` must run before `update()` first sees the group (it does, inside buildChunk); add
`lighting.seen.add(group)` is NOT needed: adopt() only reads destination-kit geometry.
