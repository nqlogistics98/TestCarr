# world acb35a

## summary

I built 12 selectable player vehicles for the "others" set as VEHICLES in src/garage/others.js, with Vietnamese names and categories and animated riders or drivers. They are sport, cruiser, touring and classic motorbikes, a scooter, a bicycle, a cyclo with driver and passenger, a Thai-style tuk-tuk, a coach, a double-deck bus, a 3-axle truck and an open 4x4. All are original designs with no real brands.

Each is built on first pick (about 30-550 ms in node), at 53k-88k triangles and 13-21 draw calls including riders.

Checks: every vehicle was screenshotted from front three-quarter, side, rear three-quarter and straight rear, and I reviewed them in contact sheets. Six were also run in-game in my scratch copy with no page errors. A node smoke test on the project copy built all 12 for both traffic sides with finite geometry. All rendering was SwiftShader, not a real GPU. Nothing was committed or pushed.

## files

[
 "/home/user/TestCarr/src/garage/others.js",
 "/home/user/TestCarr/src/garage/others-common.js",
 "/home/user/TestCarr/src/garage/others-kit.js",
 "/home/user/TestCarr/src/garage/others-bikes.js",
 "/home/user/TestCarr/src/garage/others-road.js",
 "/home/user/TestCarr/src/garage/others-pedal.js",
 "/home/user/TestCarr/src/garage/others-three.js",
 "/home/user/TestCarr/src/garage/others-bus.js",
 "/home/user/TestCarr/src/garage/others-trucks.js",
 "/home/user/TestCarr/src/garage/others-shell.js",
 "/home/user/TestCarr/src/garage/others-rider.js",
 "/home/user/TestCarr/src/garage/others-riders-data.js",
 "/home/user/TestCarr/src/garage/others-riders-build.js"
]

## items

[
 "sport-bike",
 "cruiser-bike",
 "touring-bike",
 "classic-bike",
 "scooter",
 "bicycle",
 "cyclo",
 "tuk-tuk",
 "coach",
 "double-decker",
 "truck",
 "open-4x4"
]

## integration

1. Import `{ VEHICLES }` from './garage/others.js'. Each entry is {id, name, category, colors, make(color, {lights, leftHand}), length, sound, speed (km/h), chase:[metresBehind, metresUp]}.
2. make() returns {group, wheels, spot, paint, radius, hood, lean, length}, following makeCar.
3. Spin wheels with `w.rotation.x -= v*dt/hero.radius`. main.js at b22f9f5 hard-codes 0.41.
4. No per-frame animation call is needed. Pedalling, steering wheels, rider poses and bike lean run from the vehicle's own updateMatrixWorld. It leans by itself only while the caller leaves group.rotation.z at 0.
5. Pass leftHand: region().leftHand, and re-make when it changes. It mirrors the driver and doors on the coach, double-decker, truck and 4x4.
6. The follow camera must use `chase`. The fixed 9.5 m is too close for the buses and truck and far for bicycles. Scale the other camera modes by length too. `hood` is the hood/driver camera point in vehicle coordinates.
7. Dispose the old paint materials and rider geometry when swapping vehicles.
8. These are player vehicles, too heavy for traffic. If reused as scenery, keep them culturally placed: cyclo in Vietnam only; this tuk-tuk (Thai plate lettering) in Thailand only; double-decker only where they really run. The coach, double-decker and truck carry a fictional Vietnamese company name.
9. others-riders-data.js (about 3 MB) holds converted Microsoft Rocketbox avatars (MIT). The notice is in a /*! */ comment so minifiers keep it.
10. others-riders-build.js is a build-time tool only and is never imported. It reads the avatar sources under /home/user/TestCarr/.cache/rocketbox/src and .cache/rocketbox_others.

## open_issues

- The vehicles are not wired into the project's main.js or any menu. That file is not mine; I tested with a patch in my scratch copy only.
- The `chase` values are suggestions that I have not tried in-game. My test patch scaled the camera by length instead.
- `sound` is only a category; no audio is provided.
- Front wheels do not visibly steer on bends, and there are no blinking indicators or brake-light changes.
- Bus interior lights have constant brightness day and night. The night lab shots predate a small brightening of them.
- The avatar data may duplicate Rocketbox people that other helpers inline, which would inflate the single HTML.
- Frame rate on real hardware was not measured.

## screenshots

[
 "/tmp/claude-0/s/589719084790/scratchpad/others/final_1.png",
 "/tmp/claude-0/s/589719084790/scratchpad/others/final_2.png",
 "/tmp/claude-0/s/589719084790/scratchpad/others/final_3.png",
 "/tmp/claude-0/s/589719084790/scratchpad/others/final_4.png",
 "/tmp/claude-0/s/589719084790/scratchpad/others/lab/out/sport-bike_fq.png",
 "/tmp/claude-0/s/589719084790/scratchpad/others/lab/out/sport-bike_side.png",
 "/tmp/claude-0/s/589719084790/scratchpad/others/lab/out/sport-bike_rq.png",
 "/tmp/claude-0/s/589719084790/scratchpad/others/lab/out/sport-bike_rear.png",
 "/tmp/claude-0/s/589719084790/scratchpad/others/lab/out/cruiser-bike_fq.png",
 "/tmp/claude-0/s/589719084790/scratchpad/others/lab/out/cruiser-bike_side.png",
 "/tmp/claude-0/s/589719084790/scratchpad/others/lab/out/cruiser-bike_rq.png",
 "/tmp/claude-0/s/589719084790/scratchpad/others/lab/out/cruiser-bike_rear.png",
 "/tmp/claude-0/s/589719084790/scratchpad/others/lab/out/touring-bike_fq.png",
 "/tmp/claude-0/s/589719084790/scratchpad/others/lab/out/touring-bike_side.png",
 "/tmp/claude-0/s/589719084790/scratchpad/others/lab/out/touring-bike_rq.png",
 "/tmp/claude-0/s/589719084790/scratchpad/others/lab/out/touring-bike_rear.png",
 "/tmp/claude-0/s/589719084790/scratchpad/others/lab/out/classic-bike_fq.png",
 "/tmp/claude-0/s/589719084790/scratchpad/others/lab/out/classic-bike_side.png",
 "/tmp/claude-0/s/589719084790/scratchpad/others/lab/out/classic-bike_rq.png",
 "/tmp/claude-0/s/589719084790/scratchpad/others/lab/out/classic-bike_rear.png",
 "/tmp/claude-0/s/589719084790/scratchpad/others/lab/out/scooter_fq.png",
 "/tmp/claude-0/s/589719084790/scratchpad/others/lab/out/scooter_side.png",
 "/tmp/claude-0/s/589719084790/scratchpad/others/lab/out/scooter_rq.png",
 "/tmp/claude-0/s/589719084790/scratchpad/others/lab/out/scooter_rear.png",
 "/tmp/claude-0/s/589719084790/scratchpad/others/lab/out/bicycle_fq.png",
 "/tmp/claude-0/s/589719084790/scratchpad/others/lab/out/bicycle_side.png",
 "/tmp/claude-0/s/589719084790/scratchpad/others/lab/out/bicycle_rq.png",
 "/tmp/claude-0/s/589719084790/scratchpad/others/lab/out/bicycle_rear.png",
 "/tmp/claude-0/s/589719084790/scratchpad/others/lab/out/cyclo_fq.png",
 "/tmp/claude-0/s/589719084790/scratchpad/others/lab/out/cyclo_side.png",
 "/tmp/claude-0/s/589719084790/scratchpad/others/lab/out/cyclo_rq.png",
 "/tmp/claude-0/s/589719084790/scratchpad/others/lab/out/cyclo_rear.png",
 "/tmp/claude-0/s/589719084790/scratchpad/others/lab/out/tuk-tuk_fq.png",
 "/tmp/claude-0/s/589719084790/scratchpad/others/lab/out/tuk-tuk_side.png",
 "/tmp/claude-0/s/589719084790/scratchpad/others/lab/out/tuk-tuk_rq.png",
 "/tmp/claude-0/s/589719084790/scratchpad/others/lab/out/tuk-tuk_rear.png",
 "/tmp/claude-0/s/589719084790/scratchpad/others/lab/out/coach_fq.png",
 "/tmp/claude-0/s/589719084790/scratchpad/others/lab/out/coach_side.png",
 "/tmp/claude-0/s/589719084790/scratchpad/others/lab/out/coach_rq.png",
 "/tmp/claude-0/s/589719084790/scratchpad/others/lab/out/coach_rear.png",
 "/tmp/claude-0/s/589719084790/scratchpad/others/lab/out/double-decker_fq.png",
 "/tmp/claude-0/s/589719084790/scratchpad/others/lab/out/double-decker_side.png",
 "/tmp/claude-0/s/589719084790/scratchpad/others/lab/out/double-decker_rq.png",
 "/tmp/claude-0/s/589719084790/scratchpad/others/lab/out/double-decker_rear.png",
 "/tmp/claude-0/s/589719084790/scratchpad/others/lab/out/truck_fq.png",
 "/tmp/claude-0/s/589719084790/scratchpad/others/lab/out/truck_side.png",
 "/tmp/claude-0/s/589719084790/scratchpad/others/lab/out/truck_rq.png",
 "/tmp/claude-0/s/589719084790/scratchpad/others/lab/out/truck_rear.png",
 "/tmp/claude-0/s/589719084790/scratchpad/others/lab/out/open-4x4_fq.png",
 "/tmp/claude-0/s/589719084790/scratchpad/others/lab/out/open-4x4_side.png",
 "/tmp/claude-0/s/589719084790/scratchpad/others/lab/out/open-4x4_rq.png",
 "/tmp/claude-0/s/589719084790/scratchpad/others/lab/out/open-4x4_rear.png",
 "/tmp/claude-0/s/589719084790/scratchpad/others/game_out/g_touring_usa.png",
 "/tmp/claude-0/s/589719084790/scratchpad/others/game_out/g_truck_dusk.png",
 "/tmp/claude-0/s/589719084790/scratchpad/others/game_out/g_coach_eu_night.png",
 "/tmp/claude-0/s/589719084790/scratchpad/others/game_out/g_dd_japan_lh.png",
 "/tmp/claude-0/s/589719084790/scratchpad/others/game_out/g_cyclo_eu.png",
 "/tmp/claude-0/s/589719084790/scratchpad/others/game_out/g_jeep_iceland_rain.png"
]