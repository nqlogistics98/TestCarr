# garage: "sport" + "everyday" player vehicles (done)

## Result
25 original vehicles, built and reviewed from several sides. Both packs export `VEHICLES` from
`src/garage/sport.js` and `src/garage/everyday.js`.

Sport (13): coupe-the-thao, sieu-xe, sieu-xe-dien, gt-duong-truong, co-bap-co-dien, dua-rally,
mui-tran-the-thao, cabriolet-4-cho, sieu-xe-mui-tran, roadster-1960, canh-en-1950, xe-co-1930, xe-ti-hon-1960.

Everyday (12): sedan, hatchback, estate, suv-compact, suv-large, offroad, pickup, camper, minibus,
kei, ev-crossover, limousine.

## Changed in this pass
- Everyday occupants: the primitive mannequins are replaced by the shared seated avatars
  (sport-people.js, Rocketbox, MIT); merged per avatar, so at most 3 extra draws per car.
  Seats moved back a little; steering wheel placed at the driver's hands.
- Front intakes of the supercars no longer torn (finer, slightly lifted grille decals).
- Curved swept parts (1930 wings, spoilers, bumpers) smooth along their length, no banding.
- Jagged sun line on sport windscreens reduced to a faint trace (direct glint clamped).
- Muscle car tail lamps redesigned (the old three upright bars a side copied a real car's signature).
- Both packs accept `leftHand` as well as `rhd` (others.js uses `leftHand`), and expose `chase`.

## Contract
Entry: {id, name, category, colors, length, speed (km/h), seats, sound, chase:[behind, above], make(color, opts)}.
make(color, {lights, leftHand | rhd}) -> {group, wheels, spot, paint, radius, hood, lean, setRightHandDrive(on)}.
Front is -z, wheels touch y = 0, spin with `w.rotation.x -= v*dt/radius`.

## Wiring (not done here; no file in src imports the garage yet unless the lead added it)
    import { VEHICLES as SPORT } from './garage/sport.js';
    import { VEHICLES as EVERYDAY } from './garage/everyday.js';
    import { VEHICLES as OTHERS } from './garage/others.js';
    const VEHICLES = [...SPORT, ...EVERYDAY, ...OTHERS];   // feeds createChooser as is
- Pass `leftHand: region().leftHand` to make(); use `chase` for the follow camera and `radius` for wheel spin.
- Licence line needed in the credits: Microsoft Rocketbox avatars, MIT, (c) 2020 Microsoft.

## Verified
Headless browser lab (SwiftShader, not a real GPU): all 25 build for both traffic sides, finite geometry,
65k-99k triangles, 11-22 draw calls riders included, first build under about 250 ms.
Lab: /tmp/claude-0/s/589719084790/scratchpad/garageqa (node build.mjs; node shoot.cjs check | '{"name":[["id","view"]]}').

## Left
- Not tried inside the game (cameras, night lights, rain); frame rate unmeasured.
- Rider textures decode asynchronously: a thumbnail rendered in the very first frame can show no riders.
- Minibus and limousine show fewer riders than seats, and the same three avatars repeat.
