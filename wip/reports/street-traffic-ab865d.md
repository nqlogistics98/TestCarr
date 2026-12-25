# street ab865d

## summary

Traffic update is in the repo as four files under src/. It is NOT wired into main.js or world.js, so nothing changes in the game until the integration steps are applied. Nothing was committed.

What was done, against the reviewer findings. I confirmed 1-7 in the reviewer's screenshots; 8-10 I accepted from the code.
1. Fixed (needs the world.js post change): parked cars now stand in real bays at road height with kerb, apron and markings, city only. Coast parking was dropped.
2. Improved: shoulder crease and bumper volume, drawn lamps, grilles, badges and plates, textured wheels, door seams and sills, new mirrors.
3. Improved, still the weakest part: new riders, motorbike and scooter; side stands on parked two-wheelers.
4. Fixed: darker glass.
5. Handled: traffic.obstacles for the camera, plus side and low camera positions for the old placeCamera.
6. Fixed: textured wheels on the mid-distance model; parked cars keep full detail to 55 m.
7. Fixed: sun glints are capped below the bloom threshold.
8. Fixed: smallest side gap to cyclists in the headless runs was 1.14 m.
9. Changed: the player now drives in the kerb lane and passes on the inner lane, like the other traffic.
10. Fixed: Japan steering wheel side; bus doors only on the kerb side.

Checks:
- Headless runs over 4 regions x 3 sceneries x 3 cruise speeds (3 simulated minutes each, then a 1-minute rerun on the final code): 0 overlaps and 0 visible pop-in or pop-out.
- Peak traffic load was about 425k triangles and 50 draw calls.
- A copy of the current working tree, wired as described below, built and rendered without console errors. That copy had the manual camera changes, not CineCamera, people.js, perf.js or roadsurface.js.

## files

[
 "/home/user/TestCarr/src/traffic.js",
 "/home/user/TestCarr/src/vehicles.js",
 "/home/user/TestCarr/src/vehicle-art.js",
 "/home/user/TestCarr/src/parking.js"
]

## integration

=== src/main.js ===
1. Add: import { Traffic } from './traffic.js';   (keep the makeCar import, the hero uses it)
2. Delete the block starting '// traffic: same direction cruises slower' (const traffic = [...].map(... makeCar ...)) and put in its place:
   const traffic = new Traffic(scene);   // options: { parked = true, bicycles = true, density = 1 }
3. const onRoad = [{ group: hero.group, v: 0 }, ...traffic];   ->   const onRoad = [{ group: hero.group, v: 0 }];
4. In frame(), replace 'state.v += (SPEEDS...)...; s += state.v * dt;' with:
   const drive = traffic.drive(dt, s, state.v, SPEEDS[state.speed][1]);   // optional 5th arg keepInner
   state.v = drive.speed;
   s += state.v * dt;
5. const lane = keep * (1.75 + Math.sin(t * 0.23) * 0.18);   ->   const lane = drive.lane;
6. After placeOnRoad(hero.group, s, lane, origin, 1); add: hero.group.rotation.y += drive.yaw;
7. Delete the whole 'for (const c of traffic) { c.s += ... }' loop.
8. Replace the world.setNight(...) line with:
   const nightLevel = Math.min(1, sky.night + wx.storm * 0.35 + wx.haze * 0.15);
   world.setNight(nightLevel, wx.wet);
   traffic.update(dt, t, s, origin, camera, nightLevel);   // once per frame, after the camera is placed
9. Before effects.update:
   onRoad[0].v = state.v; onRoad[0].lane = drive.lane;
   onRoad.length = 1; onRoad.push(...traffic.list);
10. In goTo(), after world.reset(); world.update(s, origin, 99); add: traffic.warm(s);
11. Camera. The player is now in the kerb lane (|d| = 5.25), so the old side shot would sit in the pavement or a parking bay.
   Old placeCamera (tested):
     case 4: at(2.5 * Math.sin(t * 0.2), region().leftHand ? 5.25 : -5.25, 1.5, wantPos);  (rest of the line unchanged)
     default: at(7.5, -lane, 0.55, wantPos);  (rest unchanged)
   If CineCamera (camera.js) is used instead (untested with this traffic):
     cine.update(dt, { s, origin, lane: drive.lane, speed: state.v, keep, hero: hero.group, obstacles: traffic.obstacles });
     and pass cine.wantsInnerLane as the 5th argument of traffic.drive.
12. If perf.js is wired: onQuality((q) => traffic.setQuality(q));

=== src/effects.js (follow(), about line 620) ===
const lane = car.lane ?? (id === 'japan' ? -LANE : LANE);

=== src/world.js ===
import { parkingBay } from './parking.js';
if (!barrier && !parkingBay(s, -1, 0.3)) put(post, s, -7.6, { y: roadY(s) - 0.1 });
if (!parkingBay(s, 1, 0.3)) put(post, s, 7.6, { y: roadY(s) - 0.1 });
Anything else new near |d| 7..10 should be skipped when traffic.blocked(s, d, margin) is true. If these changes are not applied, use new Traffic(scene, { parked: false }), or the posts stick through parked cars.

=== people.js (when wired) ===
new People(scene, kit, { cyclists: false, blocked: (s, d, m) => traffic.blocked(s, d, m) })
Keep the traffic module's cyclists (|d| = 6.58): the car following only knows about those.

=== roadsurface.js (in the repo but not imported yet; NOT tested with this) ===
It raises the town pavement to +0.075 from |d| = 7, which would bury the bays and sink parked cars about 8 cm. If it gets wired, its pavement bands must step out around bays:
  import { bayEdge, bayBreaks } from './parking.js';
  const edge = bayEdge(r.s, side);
  const dd = d < 7 ? 7 - (7 - d) * r.c : d <= 7.25 ? d + edge - 7 : d <= 9 ? Math.max(d, edge + 0.3) : d;
and the pavement rows need extra rows at bayBreaks(s0, s0 + length). Its between() helper assumes evenly spaced rows, so use a separate row list for the pavement. If that is not done, use parked: false.

## licences

No downloads. Vehicle, rider and parking geometry is original procedural code. Lamp, grille, wheel, plate and body-side textures are drawn on canvas at run time (made-up plate characters, plain hexagon badge, no real brands or likenesses). parking.js reuses the repo's assets/tex/asphalt_diff.jpg and asphalt_nor.jpg, which the README attributes to Poly Haven (CC0). three.js is MIT. No new attribution is needed.

## open_issues

What still looks fake:
- Riders still read as smooth mannequins: plain one-colour clothes, very little face, and black-clad riders turn into silhouettes in shade.
- Cars are clearly better but remain simplified. Within about 5 m the faceting at the nose and wheel arches and the flat flanks show, the lamps are pictures, and the kei-car headlamps still look a bit cartoon-like.
- Buses and trucks are boxy, and the farthest model (beyond about 150 m) is very crude.

Behaviour:
- In dense city runs the player sometimes passes a slower inner-lane car on the kerb side (0-4 times per 3 simulated minutes).
- At some speeds in city traffic the player stays in the passing lane most of the time (up to about 94% in one run).
- Parked cars exist only in city stretches.

Budget: several full-detail vehicles exceed the 8k-triangle target (lifted 4x4 about 11k, bus 9.1k, pickup 8.8k, SUV 8.6k). The total stayed within the 450k per-frame budget.

Not verified:
- Frame rate on a real GPU (only software rendering was available).
- CineCamera, perf.js, people.js and roadsurface.js together with this module.
- The bay asphalt comes from the old road photo, so its colour may not match the new roadsurface.js.

Other teams were still editing main.js and world.js, so line positions in the integration notes may move.

## screenshots

[
 "/tmp/claude-0/s/589719084790/scratchpad/traffic3/shots/cur_eu_city.png",
 "/tmp/claude-0/s/589719084790/scratchpad/traffic3/shots/cur_eu_side.png",
 "/tmp/claude-0/s/589719084790/scratchpad/traffic3/shots/cur_usa_low.png",
 "/tmp/claude-0/s/589719084790/scratchpad/traffic3/shots/eu_city_bays.png",
 "/tmp/claude-0/s/589719084790/scratchpad/traffic3/shots/usa_night_chase.png",
 "/tmp/claude-0/s/589719084790/scratchpad/traffic3/shots/is_snow_bays.png",
 "/tmp/claude-0/s/589719084790/scratchpad/traffic3/shots/eu_two.png",
 "/tmp/claude-0/s/589719084790/scratchpad/traffic3/lab/shots/hoodtop.png",
 "/tmp/claude-0/s/589719084790/scratchpad/traffic3/lab/shots/rider_close.png",
 "/tmp/claude-0/s/589719084790/scratchpad/traffic3/lab/shots/heavy.png"
]