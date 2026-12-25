# street a6b670

## summary

Two-way traffic is built and copied into /home/user/TestCarr/src as two new files. It is NOT wired into the repo's main.js yet (steps under integration), and nothing is committed.

What is in it:
- Vehicles: sedans, wagons, hatches, SUVs, pickups, vans, minivans, campers, kei cars and kei trucks, regional taxis, lifted Icelandic 4x4s, city buses and coaches, box trucks, US and EU articulated lorries, motorbikes and scooters with riders, pedalling cyclists.
- Behaviour: oncoming and same-direction lanes (mirrored for Japan), car following, lane changes with indicators, overtaking, moving over for cyclists, parked cars on city kerbs, night head and tail lamps.
- The player's car now follows or overtakes slower traffic.

Checks:
- Headless simulation, all 4 regions x 3 sceneries x 3 speeds, 3 to 4 simulated minutes each: 0 overlaps, 0 vehicles appearing or vanishing within the camera view at under 350 m, player never braked harder than comfort allows.
- Traffic triangles peaked at about 434k including the LOD0 shadow pass. Main-pass draw calls for all traffic were up to about 43.
- Traffic CPU time averaged 0.13 to 0.4 ms per frame in Node.
- Built without errors against both b22f9f5 and a copy of the current working tree. Frame rate on a real GPU was not measured (software GL only).

Some screenshots predate the last small tweaks (lamp lens roughness, braking, bus rear).

## files

[
 "/home/user/TestCarr/src/traffic.js",
 "/home/user/TestCarr/src/vehicles.js"
]

## integration

All changes are in src/main.js. world.js needs none. A tested version of steps 1-8 is in /tmp/claude-0/s/589719084790/scratchpad/traffic/game2/src/main.js (a copy of the working tree at the time; do not copy it over the live file, apply the edits).

1. Import, next to `import { makeCar } from './car.js';`:
   import { Traffic } from './traffic.js';

2. Delete the whole `// traffic: same direction cruises slower...` block (`const traffic = [...].map(...)`, using makeCar) and put in its place:
   const traffic = new Traffic(scene);   // options: { parked: true, density: 1 }
   Keep makeCar for the hero.

3. In frame(), replace `state.v += (SPEEDS[state.speed][1] - state.v) * (1 - Math.exp(-dt * 0.6)); s += state.v * dt;` with:
   const drive = traffic.drive(dt, s, state.v, SPEEDS[state.speed][1], state.shot === 4);
   state.v = drive.speed;
   s += state.v * dt;
   drive() returns { speed, lane, yaw, braking }. It handles the player slowing, overtaking and returning. The 5th argument keeps the player in the inside lane during the side shot.

4. Replace `const keep = region().leftHand ? -1 : 1; const lane = keep * (1.75 + Math.sin(t * 0.23) * 0.18);` with:
   const lane = drive.lane;   // already mirrored for Japan, includes the small wander

5. Directly after `placeOnRoad(hero.group, s, lane, origin, 1);`:
   hero.group.rotation.y += drive.yaw;

6. Delete the `for (const c of traffic) { ... }` loop.

7. After placeCamera(dt, s, origin, lane, t), once per frame:
   const nightLevel = Math.min(1, sky.night + wx.storm * 0.35 + wx.haze * 0.15);
   world.setNight(nightLevel, wx.wet);   // existing call, now using the variable
   traffic.update(dt, t, s, origin, camera, nightLevel);

8. In goTo(), right after `world.update(s, origin, 99);` inside the timeout:
   traffic.warm(s);   // builds the new region's vehicles (0.2-0.7 s) while the fade covers the screen
   Traffic resets itself on a region or scene change or an s jump over 60 m.

9. Camera fix in placeCamera (strongly recommended). Without it, the side camera was inside a vehicle 11.6% of simulated frames and the low camera 4-5%. With it, both were 0%.
   case 4: at(2.5 * Math.sin(t * 0.2), (region().leftHand ? -7.3 : 7.3) - lane, 1.7, wantPos); at(1, 0, 0.8, wantLook); fov = 60; break;
   default: at(7.5, -lane, 0.55, wantPos); at(-1, 0, 0.85, wantLook); fov = 55; stiff = 8;

10. For src/effects.js (wheel spray and glints), if and when it is wired:
    cars: [{ group: hero.group, v: state.v }, ...traffic.list]
    traffic.list is nearest-first, within 90 m. Its groups are detached Object3Ds, so updateMatrixWorld() works on them.
    effects.js follow() assumes the player is at d = +-1.75. The player now moves to +-5.25 to overtake, so pass drive.lane into update/follow and use it in place of +-LANE, or splashes and road bend will be 3.5 m off during an overtake.

For the people and roadside-object work: parked vehicles occupy about |d| 8.4 to 10.45 (centre 9.45, Japan 9.2) in cities, and sparsely on the inland coast side outside Iceland. Use traffic.parkedAt(s, d, margin) to keep clear; d is the world offset. The export PARKING = { offset, japan, slot } gives the constants.

Optional: traffic.stats = { triangles, moving, parked, drawCalls }.

## licences

All vehicle and rider geometry, materials, shaders and behaviour are original procedural code written for this project. No third-party assets were downloaded or embedded, and there are no brands, logos, plate text or real likenesses. The only external code used is the project's existing Three.js dependency (MIT), including its mergeGeometries utility. No attribution is needed beyond the existing Three.js licence.

## open_issues

What still looks fake:
- Close up, paintwork is very uniform: no dirt, badges or plate text, and only shut lines, handles and a few strips for panel detail. Van flanks are the plainest.
- Rider and cyclist limbs look faceted and toy-like at a few metres. Upper bodies are rigid and clothing has no folds. Passengers are very simple.
- Cars have no suspension movement and only a slight nose dive when braking.
- Other vehicles' headlights are glare sprites plus flat light patches on the road, not real lights.
- The player's headlights can give a bright glint on a parked vehicle's rear at some distances, which can read as its lamps being on.
- Flat dark-gloss rear windows (vans, buses) can reflect the sunset as a flat orange panel.
- No junctions, turning traffic, cars pulling in or out, or people getting into vehicles.
- Beyond about 150 m cars are very coarse shells.

Budget and behaviour limits:
- A few types exceed the 8k-triangle target at closest detail: lifted 4x4 9.0k, bus 8.4k, pickup 8.1k. The per-frame total stays in budget.
- Vehicles are instanced per type and detail level, so there are about 2-3 draw calls per type, not per vehicle.
- Building a region's vehicles takes 0.2-0.7 s once. Call warm() (step 8) to hide it.
- Cars arriving from behind can occasionally brake hard, but the one case traced in the final run was 160 m behind the player and out of view.
- The player's car has no working indicators, because car.js was read-only.
- GPU frame rate is unmeasured.

## screenshots

[
 "/tmp/claude-0/s/589719084790/scratchpad/traffic/shots/w_usa_city_day.png",
 "/tmp/claude-0/s/589719084790/scratchpad/traffic/shots/w_jp_city_drone.png",
 "/tmp/claude-0/s/589719084790/scratchpad/traffic/shots/jp_city_night.png",
 "/tmp/claude-0/s/589719084790/scratchpad/traffic/shots/eu_city_night.png",
 "/tmp/claude-0/s/589719084790/scratchpad/traffic/shots/eu_city_rain.png",
 "/tmp/claude-0/s/589719084790/scratchpad/traffic/shots/c5_eu.png",
 "/tmp/claude-0/s/589719084790/scratchpad/traffic/shots/c4_usa.png",
 "/tmp/claude-0/s/589719084790/scratchpad/traffic/shots/usa_coast_night.png",
 "/tmp/claude-0/s/589719084790/scratchpad/traffic/shots/jp_hills_dawn.png",
 "/tmp/claude-0/s/589719084790/scratchpad/traffic/shots/is_city_side.png",
 "/tmp/claude-0/s/589719084790/scratchpad/traffic/lab/shots/row1.png",
 "/tmp/claude-0/s/589719084790/scratchpad/traffic/lab/shots/heavy.png",
 "/tmp/claude-0/s/589719084790/scratchpad/traffic/lab/shots/bikes_front2.png",
 "/tmp/claude-0/s/589719084790/scratchpad/traffic/lab/shots/bus_rear.png"
]