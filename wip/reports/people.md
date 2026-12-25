# People (roadside humans) - progress note
Owner files: src/people*.js, assets/people/, tools/{fetch,process}-people.mjs
Test copies in scratchpad/people/: pg (test host, mkpg.sh rebuilds, pc.cjs shoots), live (copy of the shared tree,
live.cjs shoots + reports stats), probe3.cjs <placeId...> composes whole routes.

## Done
- Classic 4 regions + destination packs. 40 Microsoft Rocketbox avatars + mocap (MIT, assets/people/LICENSE.txt).
- people.js (engine), people-assets.js (cast loading), people-places.js (who/what per destination),
  people-garments.js (ao dai, sarong, sari, hanbok, robe, poncho...), people-props.js, people-motions.js.
- Town pavements: feet stand on walkY (paving above the ground mesh). While a cast loads nobody is composed.
- Wiring is ALREADY in the shared src/main.js (peopleFor/prepare/update); nothing new needed.

## Verified (2026-12-25)
- Live tree copy: eu-paris, usa-downtown, vn-saigon, vn-sapa, no console errors; update() 0.6 ms/frame,
  about 90-105k skinned triangles, 60-120 people drawn. Japan/Iceland not re-shot (same code path).
- Route composition (test host) for 14 destinations: 5-42 ms per 80 m chunk (Great Wall worst, big meshes;
  measured before the ground-height cache), no errors.
- setPlace for a new cast (vn-saigon, render loop stopped): 0.5 s total, longest block 118 ms.
- Close shots: stools, shoulder pole, menders, headload, monks, sari/sarong, hoe work, night, rain.

## Known weak points / left
- Rain ponchos are flat one-colour cones. Long garments are flat-coloured (no cloth texture); monk robes
  look plain orange; women's sari/hanbok are approximations.
- Not seen in a close shot: tai chi, chess, kite, angler, grill (tai chi/kite/fish clips do get composed).
- No reference-photo comparison done (fetch queued: people-sari, people-nonla, people-monks).
- NOT MINE, visible next to real people: stick mannequins drawn by person() in src/places/asia.js:237,
  src/places/vietnam.js:502 and src/wonders-water.js:96. Their owners should remove or replace them.

## API
    const people = new People(scene, await loadPeople(), { cyclists: false, blocked });  // blocked(s, d, margin)
    await people.setPlace(route);   // null = classic regions
    people.prepare(nextDef);        // preload
    people.update({ s, origin, dt, t, camera, world, wx, night });  // after world/route update
  Knobs: people.visible, .share, .reach. world.chunks: Map k -> {group}, group z = -(s - k*80).
  Route: def, roadX, roadY, surfaceY, segmentAt, half, keep, level, events[].live.frame.group.
  Pack input: def.people / segment.people { density, dress, activities }; optional def.peopleProfile.
