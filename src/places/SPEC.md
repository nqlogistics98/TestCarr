# Destination packs

A destination ("place") is one route of 4 to 9 km in one real place. A pack is one file,
`src/places/<pack>.js`, holding 6 to 9 places. `example.js` (Hội An) is the reference: read it first
and match its level of detail. `vn-hoian` is taken.

## Work loop

```
mkdir -p $SCRATCH/<you> && cp -a $SCRATCH/placehost/game $SCRATCH/<you>/   # node_modules is a symlink
cd $SCRATCH/<you>/game                       # write src/places/<pack>.js
node src/places/check.mjs src/places/<pack>.js       # data rules, no rendering
node build.js                                # rewrites index.js from the folder, writes index.html
node $SCRATCH/shot.cjs $PWD/index.html out '[["a","place=xx-slug&s=900&time=3&cam=1&wx=clear&stats=1"]]' 7000
```
`SCRATCH=/tmp/claude-0/s/589719084790/scratchpad`. URL: `place`, `s` (metres), `time` 0 sunset,
1 night, 2 dawn, 3 day; `cam` 1 chase, 2 bonnet, 3 drone, 4 side, 5 low; `wx`; `stats=1`. The
renderer is shared and slow: batch several shots in one call and run it in the background.
Deliver only your pack file. Do not edit engine, kit, terrain, host or game files; report what is missing.

## Frames and units

Metres, seconds, km/h for speeds. `s` = distance along the route from its start (0..length).
`d` = metres sideways from the road centre line, **negative = left of travel, positive = right**.
`y` = up; `y = 0` is nominal sea level. Road height defaults to about 6. World `x = roadX(s) + d`,
`z = -s`. A model's origin is at the centre of its foot, **its front is +z**.
`face: 'road'` turns the front to the road, `'driver'` towards on-coming eyes, `'along'` down the road.
Real sizes: a storey 2.8 to 3.5 m, a door 2.1 m, a lane 2.75 to 3.75 m, a car 4.5 m.

## The place object

Pure data except `init`: no canvas, DOM, texture or geometry at module top level (helpers that only
return numbers, like `terrain.*`, are fine). Nothing is built until the place is chosen.

```js
export const PLACES = [{
  id: 'vn-hoian',                 // <iso country>-<slug>, unique over all packs
  country: 'Việt Nam', name: 'Hội An', flag: '🇻🇳', blurb: 'one Vietnamese line for the menu',
  continent: 'asia',              // asia middle-east europe africa north-america south-america oceania antarctica
  leftHand: false, kind: ['town','river'], season: 'spring',
  road: { lanes: 2, laneWidth: 2.75, shoulder: 0.35,          // half width = lanes*laneWidth/2 + shoulder
          surface: 'asphalt',     // asphalt concrete setts cobble brick gravel dirt laterite sand snow
          markings: { centre: 'dashed-yellow', edge: 'white' },  // centre: dashed-|solid-|double- + white|yellow, or 'none'
          tint: '#…',             // optional multiply
          bend: 0.45,             // 0 straight … 1.5 winding; or x(s) with |dx/ds| <= 0.35
          height: (s) => y },     // smooth, |dy/ds| <= 0.08; omit for gentle undulation
  water: { level: 0, color: '#4f6540', mix: 0.6, waves: 0.22 },  // omit = no water. waves: 0.2 river, 0.35 lake, 1 sea
  times: { sunset: 4, night: 3, day: 2, dawn: 2 },               // odds; put what the place is famous for first
  weather: { clear: 5, overcast: 3, rain: 2, storm: 0, snow: 0, fog: 1 },  // true to place and season
  air: { tint: '#d8c4a2', mix: 0.12, near: 200, far: 1200 },     // haze colour and reach (optional)
  life: [],                        // 'gulls' (sea on the left only), 'petals' (cherry blossom places only)
  traffic: { density: 0..1, oneWay: false,
    mix: { sedan, suv, hatch, wagon, pickup, minivan, van, taxi, boxtruck, semiUS, semiEU, bus, lifted, camper,
           kei, keitruck, moto, scooter, bicycle },           // weights; only what really drives there
    local: [{ id: 'cyclo', part: 'vn1_cyclo', kmh: 9, share: 1, lane: 'edge'|'road', oneWay, reason }] },
                                   // your own vehicle part, front = -z (like car.js). No empty carts.
  people: { density: 0..1, dress: ['nón lá', …], activities: ['cấy lúa', …] },
  signs: { style: 'vienna'|'mutcd'|'uk'|'japan'|'nordic', name: 'HỘI AN', alt: 'local second line', board: {bg,fg} },
  authentic: { chuacau: 'why this belongs here', … },           // one entry per event kind used
  route: { length: 5600, limit: 45, zones: [{ from: 0, limit: 45 }, …], blend: 110, segments: […], events: […] },
  init,                            // (assets, kit) => made
}];
```

The engine itself puts up the place-name sign and the speed-limit signs in the chosen national style
(mph for mutcd and uk). The vehicle drives at min(its own top speed, limit), so
`length / limit` is how long the place lasts.

## Segments: the scenery changes as you drive

At least 4 per route, 250 to 1800 m each, sorted by `at`, the first at 0. They cross-fade over `blend` m.

```js
{ at: 0, id: 'coconut', name: 'Rừng dừa Bảy Mẫu',       // name shows on screen
  terrain: sides(river({ from: 8, width: 70 }), flat()),  // (s, d, ry, level) => ground y
  ground: { verge, land, pave, shore: [layer, [r,g,b]], rock: { above: 20, tint }, at(s,d,y,ry) => [layer,tint]|null },
  plants: [rule, …], pavement: 2.6, kerb: '#c4bfb4'|false, verge: 1.5, bridge: { rail: 'stone'|'concrete'|'iron'|'wood', color, pier: 30 } }
```
Ground layers: `sand soil paving meadow rock`; tints multiply and may exceed 1 (snow:
`['sand',[3,3,3.2]]`). Verge and pavement are kept level with the road by the engine. `bridge` lets the
ground fall away and adds deck, railing and piers; give it a terrain that drops below `water.level`.

`terrain.js` (all per side profiles `(s, a, ry, level, side)`, combine with `sides(left, right)`):
`flat({drop,rough})`, `hills({amp,from,reach,scale,rise})`, `mountains({height,from,reach,scale})`,
`coast({from,beach,depth,dune})`, `lake({from,shore,width,depth,far})`, `river({from,width,depth,bank,far})`,
`cliff({from,height,run,ledge})`, `valley({from,depth,run,floor,rise})`, `dunes({from,height,length})`,
`terraces({from,step,tread,steps,up})`, plus `noise fbm ridged smooth lerp clamp01 hash rng`. Write your
own for canals, coves, gorges. The ground mesh has columns about 3 to 6 m apart near the road (30+ m far
off) and 4 m along it: build thin features (dikes, walls, kerbs) as parts.

### Planting rules

```js
{ kind: 'olive' | 'vn1_banana',         // a shared species or one of YOUR parts
  per100: 12,                            // per side per 100 m;  or  every: 14 (row), phase, jitter
  d: [7, 40], side: 'left'|'right'|'both', bias: 1.4,   // bias 1 = even, >1 crowds the road
  h: [6, 9], tint: '#…', tints: [], width: 1,          // species: height in metres
  scale: [0.8, 1.2],                                    // parts
  wet: true, y: 'water'|'road', onPavement: true, face, clear, sink }
```
Species: `palm broad olive airy bush fir pine cypress sakura grass fern rock lupine poppy daisy yellow`.
The host draws rough stand-ins (olive, airy, bush, pine, flowers are recolours); the finished game maps
the same names to the full vegetation library. Use a species only where that plant truly grows. Anything
else (bamboo, coconut, acacia, baobab, birch, agave, lavender, vines, rice) is your own part.

## Set pieces: something every few seconds

```js
{ at: 2792, span: 16, kind: 'chuacau', name: 'Chùa Cầu', params: {}, lead: 700, trail: 140,
  clear: [3, 40] /* or [[d0,d1],…]: no planting or street houses there */ }
```
No gap over 300 m (the checker enforces it; aim near 200). Vary them: landmark, activity, craft, animal,
water, street life, viewpoint; never the same kind three times running. `name` (Vietnamese) shows while
passing. Built `lead` metres ahead (use 1200 for tall landmarks), dropped `trail` metres behind.
`kind` is your own builder in `made.events` or a shared wonder. Every kind needs `authentic[kind]`.

## init(assets, kit) -> made

```js
{ parts,                      // name -> kit.make(fn) | kit.makeLod(fn, farFn) | { geometry, material, detail: true, castShadow }
  populate(f),                // once per 80 m chunk: f.s0, f.k, f.length, f.seg, f.segmentAt(s), f.mix(s)
  events: { kind: (f, params) => ({ update?(frame), setNight?(n, wet), dispose?() }) | undefined },
  backdrop(b), update(frame), setNight(night, wet), dispose() }
```
Name parts `<pk>_thing` (`pk` = 2 to 4 letters of your pack). Parts, their geometry and their materials
are disposed by the engine; dispose only extra things you create (`kit.own(x)` does it for you).
`await kit.breathe()` between heavy parts so the next place can be built while driving.

`f` (chunk context and event frame alike; every `s` is absolute route distance):
`f.put(part, s, d, { y, rot, face, scale: n|[x,y,z], color, sink, tilt })` instanced;
`f.add(object3D, s, d, { y, rot, face })`; `f.build(builderFn, s, d, opts)` one-off mesh;
`f.cable([s,d,y], [s,d,y], { sag, radius, color })`; `f.reserve(s0, s1, d0, d1)` / `f.free(s, d, r)`;
`f.roadX(s) f.roadY(s) f.groundY(s,d) f.pos(s,d,y) f.heading(s) f.facing(s,side) f.rnd() f.own(x)`;
`f.half f.keep (-1 left-hand) f.level f.group`, events also `f.at f.span f.params`.
`populate` runs before planting, so what it reserves stays clear. Keep buildings outside
`f.half + pavement + 1`. Use `f.rnd()`, never `Math.random()`: chunks are rebuilt.

### The kit

`kit.make(b => …)` with `Builder`: `box(x0,y0,z0,x1,y1,z1,mat)`, `quad(bl,br,tr,tl,mat,{double,uv})`,
`tri`, `blade(a,b,c,mat)` (leaf, flag), `beam(a,b,w,mat)`, `cyl`, `lathe(x,y,z,[[r,h]…],mat,{seg,flat})`,
`dome`, `pyramid`, `gable(x,y,z,w,d,rise,mat,{over,wall})`, `hip(…,{over,lift,sag})` (lift and sag give
upturned East Asian eaves), `facade({x0,x1,y0,z,floors,fh,bays,wall,win,ww,wh,frame,door,doorFill,shop,
balcony,awning:{c,out},rail,cornice})`, `opening(x0,y0,x1,y1,z,fill,{wall,frame,depth})`, `railing`,
`hull(x,y,z,length,beam,depth,mat,{sheer,rim})`, `mesh(anyGeometry,mat,matrix)`, `at(x,y,z,ry,fn)`,
`sign(region,x,y,z,{ry,width,back,edge})`. `kit.V(x,y,z)` or your own `THREE.Vector3`.

Material = `'layer'`, `'layer#rrggbb'` or `{ l, c, tint: true (instance colour), glow: 1.2 (shines at
night in its own colour), rough, metal }`. Layers: `plaster brick stone rubble wood tile darktile thatch
metal concrete paint glass paving mosaic marble fabric bark rock leaf`, and fitted ones `window shutters
lattice door shop archwindow` (window, glass, lattice, shop and archwindow light up at night). Lamps,
lanterns and neon: give them `glow`.

`kit.sign({ w, h, lines: ['…' | {t,size,color,weight,font}], bg, fg, border, lit, wear, font, paint(g,pw,ph,ppm) })`
returns a board region for `b.sign`. One 2048 atlas per place (about 30 boards). Real local language and
script, spelled correctly; `kit.fonts.serif`. Generic trade names only, no brands. If unsure of a script,
use fewer words or Latin.
`kit.water(color, {opacity, ripple})` for ponds, pools and canals beside the main water plane.

### Far scenery: backdrop(b)

`b.range(shape, look, order)` mountains: shape `{r0,r1,na,nr,height(x,z,th,t),cx,cz,ice}`, look
`{rock,rock2,veg,vegLine,vegAmt,snowLine,snowAmt,streak,strata,haze,bump,mist,tint}`;
`b.skyline({seed,count,height:[a,b],width:[a,b],colours,haze,near,depth,spread,spires})`;
`b.landmark(geometry, azimuthDeg, distance, haze, y)` with geometry from `b.dress(geo, colour, glow)`,
`b.beam`, `b.latticeTower`; helpers `b.crest b.inland b.sunGap b.fbm b.noise b.ridged b.step b.angle b.DEG
b.THREE b.mergeGeometries`. Azimuth: -90 ahead, 0 right, 180 left. These ride with the car, so only
things more than 900 m away; a landmark you approach is a set piece with a long `lead`.
`usMesas`, `jpLand`, `euAlps` in `backdrop.js` show how to shape ranges.

## Wonders (shared library `src/wonders.js`, written by another helper)

```js
import { registerWonder } from './wonders.js';
registerWonder(kind, { lead: 900, trail: 200,
  create(f, params) { /* f = the same event frame */ return { update(frame), setNight(n, wet), dispose() }; },
  release() {} /* shared caches, on leaving a place */ });
// frame = { dt, t, s (car), ds (s - at), origin, camera, night, wet, weather }
```
`src/wonders.js` must export `WONDERS` (object, kind -> the definition above) and `registerWonder(kind, def)`;
the engine reads `WONDERS[kind]` (`lead`, `trail`, `create`). A builder of the same name in `made.events` wins.
A wonder places meshes with `f.add`, `f.build`, or its own meshes added to `f.group` at `f.pos(s,d,y)`.
Kinds and params (all optional): `balloons{d,count,height,palette}`, `birds{species,d,count,height,size,color}`,
`whales{species,d}`, `dolphins{d,count}`, `boats{type,d,count,spread}` (fishing sail junk felucca gondola
longtail dhow kayak ferry ship), `animals{species,d,count}` (sheep goat cow horse deer elephant giraffe
zebra camel reindeer moose llama alpaca kangaroo yak water_buffalo penguin bison), `fireworks{d,height}`,
`skylanterns{d,count}`, `floatinglights{d,count}`, `waterfall{d,height,width}`, `train{style,d,cars}`,
`windmills{style,d,count}`, `turbines{d,count}`, `lighthouse{d,style}`, `paragliders{d,count,height}`,
`geyser{d,height}`, `steam{d,count}`, `volcano{d}`, `rainbow`, `meteors`, `aurora`.
The host draws only `birds`; other kinds warn and show nothing there. Keep wonders to at most a third of
your events, so the route is rich by your own work, and never make your signature sight depend on one.

## Truth and quality

- Nothing generic. Every building, plant, animal, vehicle, garment, festival, sign and set piece belongs
  to this place, season and hour, and `authentic` says why. In doubt, leave it out and use landscape,
  architecture or daily life that certainly is there. No torii outside Japan, no paper lanterns for silk.
- Respectful and accurate; no real brands, logos, copied artwork or likeness of real people. Places of
  worship are shown with dignity.
- Get proportions, roof shapes, materials, colours, road side, marking colours and script right.
- No floating or buried things (check slopes with `groundY`), nothing through the road, no flat
  untextured boxes near the road, no bare stretches, no identical row without variation.
- Look at day and night shots at several `s` of every place before you hand in.

## Lessons from the example

- A landmark beside a built street needs a wide `clear` and a `span` that starts 30 m before it, or the
  houses hide it until it is level with the car. Dress the opened square (stalls, trees, houses behind).
- Small hanging things (lanterns, flags, cables) as `{ geometry, material, castShadow: false }`: their
  shadows look like holes in the road.
- Night: a ground-floor wall by lamps as `{ l: 'plaster', c, glow: 0.2 }` reads as lamp-lit; `shop: true`
  in `facade` gives lit shopfronts. Check that water and pavements are not black (moored boats, lamps).
- Dense vegetation: a near, a middle and a far model (`makeLod`), far bands planted with the far one only.
- A crop field is ground colour first (`ground.at`), tufts second.

## Budgets (per place)

- `?stats=1`: stay under about 600 draw calls and 1.5 M triangles (host cars included).
- One draw call per part name per chunk (two with signs): at most 12 part names in one chunk.
- Triangles: building part <= 3 000, landmark <= 30 000, plant <= 600; above ~20 copies a chunk give
  `makeLod` (far <= 80); ground clutter `detail: true`, <= 100. A chunk's total <= 80 000.
- Own materials <= 4 besides the kit's. init() under 0.5 s on a desktop.

## Notes for integration into the real game

The host (`scratchpad/placehost/game`, snapshot of b22f9f5) shows every change; diff it against that commit.

1. Copy `src/places/{engine,kit,terrain,gen-index.mjs,check.mjs}` and the packs; `import './src/places/gen-index.mjs'`
   in `build.js` (or run it once). `host.js` is host glue: move its logic into `main.js`/`traffic.js`.
2. `road.js`: `route`/`setRoute`, and `roadX roadY groundY biomeAt` delegate. `regions.js`: `place.custom`.
3. `world.js`: `reset`, chunk building and `setNight` delegate; `library()`; the LOD/detail swap in `update`.
4. `engine.makeSpecies`/`plant`: emit into the `vegetation.js` Forest under the same species names.
5. `backdrop.js`: exports, `setPlace`, `always` layers, `BELONGS[region]?`. `sky.js` ocean (or the new water):
   `uAmp uTint uTintMix`, plane height = `route.level`, hidden without water. `weather.js`: `odds` override;
   its road shader draws tyre tracks for 4 lanes, derive them from `route.road.lanes`.
6. `main.js`: speed = min(vehicle top, `route.limitAt(s)`), lane = `route.playerLane`, side camera kept inside
   the street, `def.air` fog tint, HUD `route.label(s)`, menu by continent, `route.pickTime()`, preload the next
   place 900 m early and hand over behind a fade (no freeze).
7. Feed `def.traffic` (mix, local, lanes, oneWay, `keep`) to `traffic.js`; `def.people` (per place and
   segment) to the people library; kit `glow`/lit layers and sign glow to the lighting system as emitters.
8. Region-keyed extras (effects, petals, audio ambience) must stay off for places unless the place asks.

## Look at real photographs first (requirement from the user, added by the project lead)

Before building any place or object, look at reputable photographs of the real thing. The photos are
for looking at only: never copy them into assets, textures or the game.

1. Queue what you need (returns at once; one background process downloads slowly from Wikimedia Commons):
   `node /home/user/TestCarr/tools/fetch-refs.mjs <subject-id> "<two to four search words>"`
   Queue all your subjects at the start, then keep working.
2. When `/home/user/TestCarr/.cache/refs/<subject-id>/sheet.jpg` appears, view it with the Read tool
   (`sources.json` beside it lists authors and licences). Do not download from Wikimedia yourself.
3. Check facts and cultural fit on reputable pages (Wikipedia, UNESCO, official tourism sites) with the
   web search tool (load it through ToolSearch).
4. Compare your screenshots with the photographs side by side: layout, proportions, colours, materials,
   vegetation, street life, signs, light. Say in your report what matches and what does not.
