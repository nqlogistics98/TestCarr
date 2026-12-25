#!/usr/bin/env python3
# Wires src/lighting*.js into main.js, props.js and world.js:  python3 -I wip/reports/lighting-hook.py [root]
# All-or-nothing per file, safe to run twice; stops with a message if the text it needs has moved.
import sys, pathlib
root = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else '.')

def edit(name, mark, pairs):
    p = root / 'src' / name
    s = p.read_text()
    if mark in s:
        print(name, 'already wired'); return
    for old, new in pairs:
        if s.count(old) != 1:
            sys.exit(f'{name}: expected exactly one of {old[:90]!r}, found {s.count(old)}')
        s = s.replace(old, new)
    p.write_text(s); print(name, 'wired')

edit('main.js', "from './lighting.js'", [
    ("import { createJourney } from './journey.js';\n",
     "import { createJourney } from './journey.js';\nimport { Lighting } from './lighting.js';\n"),
    ("const world = new World(scene, assets);",
     "// street lamps, lit windows, lanterns, traffic headlights, wet reflections, glare and city glow\n"
     "const lighting = new Lighting(scene);\n"
     "lighting.patchWater(ocean.mesh.material);\n"
     "water?.group.traverse((o) => { if (o.material) lighting.patchWater(o.material); });\n"
     "const world = new World(scene, assets, lighting);"),
    ("  traffic.density = q.traffic;\n",
     "  traffic.density = q.traffic;\n  lighting.setQuality(q.level >= 3 ? 2 : q.level >= 1 ? 1 : 0);\n"),
    ("warm: () => warmUp(renderer, scene, camera),", "warm: () => { lighting.prepare(); return warmUp(renderer, scene, camera); },"),
    ("  if (skyMoving) env.request();\n",
     "  // every lamp of this frame (the player's own beam is the SpotLight of car.js)\n"
     "  {\n"
     "    const leftHand = region().leftHand, hw = ride.half.hw, lampY = Math.min(0.75, ride.height * 0.5), end = ride.half.front;\n"
     "    lighting.vehicle(ride.group, {\n"
     "      leftHand, beam: false, brake: braking ? 1 : 0, spread: hw > 0.6,\n"
     "      headAt: [hw * 0.58, lampY, 0.1 - end], tailAt: [hw * 0.6, lampY + 0.1, ride.half.rear - 0.1],\n"
     "    });\n"
     "    lighting.traffic(traffic, camera);\n"
     "    lighting.update({\n"
     "      dt, t, camera, night: sky.night, weather: wx, region: region().id, weights: biomeAt(s), weightsAhead: biomeAt(s + 500),\n"
     "      origin, roadY: roadY(s), roadSlope: (roadY(s + 40) - roadY(s - 10)) / 50, flash: weather.flash,\n"
     "    });\n"
     "    scene.fog.color.add(lighting.fogAdd);\n"
     "    sunLight.intensity *= lighting.moon;\n"
     "    renderer.toneMappingExposure *= lighting.exposure;\n"
     "    Object.assign(bloom, lighting.bloom);\n"
     "  }\n\n"
     "  if (skyMoving) env.request();\n"),
])

# the street lamps of the built-in scenes belong to props.js: tell the light field where their heads are,
# and drop the painted light patches that stood in for light
edit('props.js', 'userData.lights', [
    ("      const light = lamp(lamps, f, id, this.assets.models);\n",
     "      const light = lamp(lamps, f, id, this.assets.models);\n"
     "      (group.userData.lights ||= []).push({ lamp: id, height: light.y, position: V(0, light.y - 0.15, light.z).applyMatrix4(f) });\n"),
    ("    toMesh(pools, this.pool, 3);\n", ""),
])

edit('world.js', 'lighting', [
    ("  constructor(scene, assets) {", "  constructor(scene, assets, lightField) {\n    lighting = lightField;"),
    ("    build(assets, scene);\n",
     "    build(assets, scene);\n    lighting.patch(M.road, { reflect: true, paint: true });\n    lighting.patch(M.ground, { reflect: true });\n"),
    ("let M, G,", "let lighting, M, G,"),
    ("  for (const [name, items] of Object.entries(lists)) {",
     "  // the light of the built-in buildings, reflector tabs on the posts, paper lanterns under the blossom\n"
     "  owned.push(...lighting.chunk(group, { lists, parts: G, region: id, weights: [coast, city, hills], s0, roadX, roadY }));\n\n"
     "  for (const [name, items] of Object.entries(lists)) {"),
])
