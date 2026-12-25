# hero a8723c

## summary

The car and cameras are done and copied into /home/user/TestCarr (nothing committed or pushed). I did not edit src/main.js, so the new cameras, rain beads, live reflections and start-up preload only take effect after the integration below. The new car model already loads through the live makeCar call.

Car (src/car.js, rewritten, same makeCar contract):
- A CC BY 4.0 concept car model, logos removed, packed to 2.2 MB, with a seated driver.
- Clear-coat flake paint, see-through glass, lamps with inner lenses, drilled discs and calipers, motion-blurred wheels, baked contact shadow.
- Body roll and pitch, front-wheel steering, brake lights.
- Shaped low-beam headlight pattern, rain beads on paint and glass, live reflection probe.

Cameras (new src/camera.js): auto director, chase, hood, drone, side, low and a new roadside pass-by.

Checks:
- In-game screenshots at 960x540 with my integration applied, in software rendering: no page errors. In the gshot runs the shader program count stayed flat after warm-up.
- A patched copy of the live main.js (as of about 21:00 UTC) built and ran without errors in one rain scene.
- Camera simulation: each mode for 400 s in both driving directions, against 6 stand-in cars, had 0 frames with the camera inside traffic. It was not run against the new Traffic class.
- Frame rate was not measured on a real GPU.

## files

[
 "/home/user/TestCarr/src/car.js",
 "/home/user/TestCarr/src/camera.js",
 "/home/user/TestCarr/assets/car/car.glb",
 "/home/user/TestCarr/assets/car/ao.webp",
 "/home/user/TestCarr/tools/pack-car.mjs"
]

## integration

API
- car.js exports:
  - makeCar(color, {lights, detail=lights, driver=true}) returns {group, wheels, spot, paint, ready, built, setNight(n), setBrake(b), setWet(0..1), reflect(renderer, scene, enabled=true, every=2)}
  - loadCar(), WHEEL_RADIUS=0.385, CAR_CREDIT, CAR_POINTS
- camera.js exports:
  - SHOT and SHOT_NAMES (7 entries; 'Ven đường' is new)
  - CineCamera(camera) with setMode(0..6), reset(), shot, mode, wantsInnerLane, update(dt, {s, origin, lane, speed, keep, hero, obstacles})
  - obstacles may be groups, or Traffic records {group, hw, front, rear, k:{height}}

Changes needed in src/main.js
1. Imports: `import { makeCar, loadCar, WHEEL_RADIUS, CAR_CREDIT } from './car.js'; import { CineCamera, SHOT, SHOT_NAMES } from './camera.js';`
2. `const [assets] = await Promise.all([loadAssets(), loadCar()]);`
3. `const CAMS = SHOT_NAMES; const cine = new CineCamera(camera);` Remove state.shot, state.shotT and `state.shotT += dt;`.
4. In goTo, replace `lastShot = -1;` with `cine.reset();`.
5. `cam() { state.cam = (state.cam + 1) % CAMS.length; cine.setMode(state.cam); },`
6. Delete placeCamera and camPos/camLook/wantPos/wantLook/lastShot. The rebase line becomes `if (s - origin > 1500) origin += 1500;`.
7. Delete `hero.group.position.y += Math.sin(t * 17) * 0.004;` and spin hero wheels with `/ WHEEL_RADIUS`.
8. Replace the placeCamera call with `cine.update(dt, { s, origin, lane, keep, speed: state.v, hero: hero.group, obstacles: traffic.map((c) => c.group) });`
9. If the new Traffic class (src/traffic.js) is wired in:
   - call `traffic.drive(dt, s, state.v, cruise, cine.wantsInnerLane)`
   - use the returned speed and lane, add the returned yaw to hero.group.rotation.y, and call `hero.setBrake(r.braking)`
   - pass `obstacles: traffic.cars` to cine.update
10. `grade.uniforms.uDrops.value = cine.shot === SHOT.HOOD ? wx.rain : wx.rain * 0.3; hero.setWet(wx.rain);`
11. Before composer.render(): `hero.reflect(renderer, scene, state.hq);`
12. Query parameter: `if (q.has('cam')) { state.cam = Number(q.get('cam')) % CAMS.length; cine.setMode(state.cam); }`
13. Fill light: `new THREE.PointLight('#b9c8ff', 0, 9, 1.6)` and `fill.intensity = sky.night * 8` (8 is my recommendation; my test builds used 5, which left the shaded side dark).
14. Required by CC BY: show CAR_CREDIT visibly, for example on the start screen.

Reference patch: /tmp/claude-0/s/589719084790/scratchpad/carcam/car-main.patch is against the b22f9f5 main.js and does not include CAR_CREDIT. On the live file the import and state/CAMS hunks had to be applied by hand. /tmp/claude-0/s/589719084790/scratchpad/carcam/merged2/src/main.js is that working result at the time. Do not copy it over a main.js that has changed since.

Other modules
- src/effects.js uses lamp and spray positions from the old car. Use CAR_POINTS for the player: head lamps (±0.6, 0.63, -2.16), tail lamps (±0.62, 0.74, 1.95), wheels x=±0.98, front z=-1.49, rear z=1.31. The car's tail ends at z=1.94, so the current uTailPos at z=2.45 sits about 0.5 m behind it.
- package.json: add @gltf-transform/extensions to devDependencies. tools/pack-car.mjs imports it, and it is currently only installed transitively.

## licences

- Car model: "Car Concept", © 2024 Darmstadt Graphics Group GmbH (model and textures by Eric Chadwick), CC BY 4.0, from KhronosGroup/glTF-Sample-Assets. Modified: logos and trademarks removed, parts simplified, fictional plate and tyre lettering added. Its README says it was started from a public-domain model by Unity Fan. Attribution must be visible (CAR_CREDIT). Licence: /home/user/TestCarr/.cache/car_concept/LICENSE.md.
- Driver: Microsoft Rocketbox avatar Female_Adult_07 and a sitting animation clip, MIT, © 2020 Microsoft. Licence: /home/user/TestCarr/.cache/car_concept/driver/LICENSE.md.
- .cache/ is gitignored, so add both notices to the project's credits file. car.js carries the attribution in a /*! */ comment that survives into the built HTML.

## open_issues

- main.js is not integrated. Until it is, the live game keeps its old cameras, spins the wheels with radius 0.41, and shows no rain beads or live reflections.
- The reflection probe adds one cube-face scene render every second frame and is off when hq is off. Its cost on real hardware is unmeasured. Raise `every` if frames drop.
- car.glb adds about 2.2 MB (about 3 MB as base64) to the single HTML file.
- Cameras avoid only the obstacles passed to them. They stay within ±7.15 m of the centre line, so pedestrians or props placed inside that strip need to be passed as obstacles.
- The verge shots sit about 0.6 m from the cyclist lane (u=6.58) in the new traffic.js. Cyclists need to be in `obstacles` so the director cuts away or lifts.
- The shaded side of the car is quite dark at night and in strong backlight.
- The driver is one seated figure with no steering animation. The light traffic LOD from makeCar has no driver.

## screenshots

[
 "/tmp/claude-0/s/589719084790/scratchpad/carcam/shots/merged_eu_sunset_chase.png",
 "/tmp/claude-0/s/589719084790/scratchpad/carcam/shots/merged_jp_day_auto.png",
 "/tmp/claude-0/s/589719084790/scratchpad/carcam/shots/usa_coast_day_side.png",
 "/tmp/claude-0/s/589719084790/scratchpad/carcam/shots/is_coast_dawn_hood.png",
 "/tmp/claude-0/s/589719084790/scratchpad/carcam/shots/jp_city_night_low.png",
 "/tmp/claude-0/s/589719084790/scratchpad/carcam/shots/usa_city_rain_low.png",
 "/tmp/claude-0/s/589719084790/scratchpad/carcam/shots/jp_hills_day_roadside.png",
 "/tmp/claude-0/s/589719084790/scratchpad/carcam/shots/final_usa_day_drone.png",
 "/tmp/claude-0/s/589719084790/scratchpad/carcam/shots/final_jp_night_side.png",
 "/tmp/claude-0/s/589719084790/scratchpad/carcam/shots/patched_current_main.png"
]