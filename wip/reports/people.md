# People (roadside humans) - progress note
Owner files: src/people*.js, assets/people/, tools/{fetch,process}-people.mjs, the boat figures in
src/wonders-water.js.

## Done
- Classic 4 regions + destination packs. 40 Microsoft Rocketbox avatars + mocap (MIT, assets/people/LICENSE.txt).
- people.js (engine), people-assets.js (cast loading), people-places.js (who/what per destination),
  people-looks.js (per country: faces, skin, dress, hats, extras, activities), people-garments.js,
  people-props.js, people-motions.js.
- Per destination: cast, per-avatar skin shade (0..2, DEPTH = how dark the texture already is), garments
  with colours, printed/woven cloth (4-tile print cell: check, flowers, stripes, weave; paint code 8),
  hats and head cloths, activities (optionally only in named segments: look.where).
- Town pavements: feet stand on walkY. While a cast loads nobody is composed.

## Tools (scratch, not in the repo): /tmp/claude-0/s/589719084790/scratchpad/fin-people/
cast.mjs (who is chosen), compose.mjs (all 51 routes without a browser), soft.mjs (software renderer:
lineups and poses on the real meshes), budget.mjs (triangles), close.cjs + picks.cjs (game shots).

## Known weak points
- Long garments are smooth tubes: knees bend them a little oddly, no folds or cloth texture.
- No Indigenous American, Polynesian, Andean or Indian female avatars: the nearest faces are shaded.
- Trousers/shoes of the avatar show below short hems (sneakers under a shuka).
- m19/m21 always wear their own red-and-white keffiyeh (not tintable).
- Rain ponchos are flat one-colour cones.
- Place packs still draw their own stick figures: places/asia.js, europe-north.js,
  southasia-mideast.js, vietnam.js (not my files).

## API
    const people = new People(scene, await loadPeople(), { cyclists: false, blocked });
    await people.setPlace(route);   // null = classic regions
    people.prepare(nextDef);        // preload
    people.update({ s, origin, dt, t, camera, world, wx, night });
  Pack input: def.people / segment.people { density, dress, activities }; an entry in people-looks.js
  (by destination id or country code) overrides it.
