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

## This pass (finishing run)
- Lineups re-rendered (soft.mjs): Maasai women always in shuka or print dress, red sleeves under the
  shuka; Mexican rebozo now a striped wrap with two ends (was a flat slab); Polynesian pareu and
  lavalava reach the shin (no trouser-under-skirt look); Amalfi linen in colours; no men's knee tunic in
  Shanghai or Istanbul; satchel strap no longer pokes above the shoulder; no tourists strolling the Serengeti.
- Boat figures (wonders-water.js) checked: necks, arms, hands, hair. Done.
- Numeric audit: scratch fin-people/audit.cjs (no drawing, 4 windows a route, ~35 s a place).
  All 51 destinations + 12 classic scenes: 0 floating. Fixed: standing people inside the road edge or
  sunk in the kerb (now >= half+0.45, walkers clamped in People update); classic walkers into house
  fronts (merged meshes are now read as obstacles there too, ~15 ms per chunk once).
- Left: seated stools may sit on the kerb strip (d = half+0.1); japan/usa town edge s~1734 one or two
  walkers in a house porch (roadsurface.js:32 walkY gives verge height under the porch);
  in-agra s~4962 d 11 one gardener sunk 0.35 m.

## Known weak points
- Long garments are smooth tubes: knees bend them a little oddly, no folds or cloth texture.
- No Indigenous American, Polynesian, Andean or Indian female avatars: the nearest faces are shaded.
- Trousers/shoes of the avatar show below short hems (sneakers under a shuka).
- m19/m21 always wear their own red-and-white keffiyeh (not tintable).
- Rain ponchos are flat one-colour cones.
- Place packs still draw their own low-poly figures (not my files): places/asia.js:241 (16 calls),
  europe-north.js:286 (52), southasia-mideast.js:368 (43), vietnam.js:319 (13).

## API
    const people = new People(scene, await loadPeople(), { cyclists: false, blocked });
    await people.setPlace(route);   // null = classic regions
    people.prepare(nextDef);        // preload
    people.update({ s, origin, dt, t, camera, world, wx, night });
  Pack input: def.people / segment.people { density, dress, activities }; an entry in people-looks.js
  (by destination id or country code) overrides it.
