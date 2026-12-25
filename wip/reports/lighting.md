# Lighting (src/lighting*.js)

## State
Done, in `src/`: `lighting.js`, `lighting-shader.js`, `lighting-glow.js`, `lighting-emitters.js`,
`lighting-lamps.js`. No new assets, no three.js lights. NOT yet imported by the shared main.js:
run the hook below. Verified in a private copy of the integrated tree (main.js + props.js + world.js hooked).

## Wiring (one command, from the repo root)
    python3 -I wip/reports/lighting-hook.py
It is all-or-nothing per file, safe to run twice, and stops with a message if the text it needs moved.
- main.js: import; `lighting = new Lighting(scene)` before `new World(scene, assets, lighting)`;
  `patchWater` on the ocean and water.js materials; `setQuality` in perf `onQuality`
  (level 3 -> 2, 1..2 -> 1, 0 -> 0); `lighting.prepare()` in the warm-up hook; per frame (after
  bloom/exposure/fog/sun are set, before `env.request`): `vehicle(ride.group, {beam:false,...})` (the
  player's beam stays car.js's SpotLight), `traffic(traffic, camera)` (hides traffic.js's painted pools),
  `update({...})`, then `fog.color.add(fogAdd)`, `sunLight.intensity *= moon`, `exposure *= exposure`,
  `Object.assign(bloom, lighting.bloom)`.
- props.js: each street lamp pushes `group.userData.lights = [{lamp: regionId, position, height}]`
  (head of the lamp, group space); the painted `pools` mesh is no longer added.
- world.js: constructor takes the light field, patches M.road/M.ground (wet reflections), and calls
  `lighting.chunk()` per chunk (lit buildings, reflectors, blossom lanterns).

## API for other modules
`group.userData.lights = [{ position:[x,y,z], color:[r,g,b], intensity, range, size }]` or the `lamp:` form
(set before the group is added to the scene); `lighting.addEmitter(spec)`, `lighting.dynamic(spec)`;
`material.userData.noLightField = true` opts out; water ShaderMaterials with `varying vec3 vW` use
`patchWater`. Destinations (places/) need nothing: kit `glow`/window layers are read automatically.

## Cost (software renderer, 480x270, median frame, with vs without)
Night city, latest tree: Tokyo rain 1497 vs 1611 ms (noise), Paris 1446/1543 vs 1388/1304 (+4..18%).
Earlier host: Miami night -3..+19%, Hoi An +15..27%, Sai Gon +23%. Day: none (860 vs 880).
`Lighting.update` 0.4-0.6 ms in region scenes, 1.3 ms Sai Gon, 2.5-4 ms Hoi An (7000 emitters).
Fragment-bound, so real GPUs should feel it far less; not measured on a GPU.

## Left
- Hook not applied to the shared tree (lead/integrator).
- Night roads in Ha Long / Da Nang (destination kit lamps) read very bright; lower LAMP_POWER if disliked.
- Wet reflections on water.js near-shore meshes not seen (verified on ocean and Hoi An river).
- Player bikes: beam is car.js's; no light-field halo for the player's own headlamp (by design).
