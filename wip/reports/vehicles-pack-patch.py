# Pack-side changes so that the scenery vehicles use the traffic models. Run with the src dir.
import sys
d = sys.argv[1]
def patch(path, pairs):
    s = open(path).read()
    for a, b in pairs:
        assert s.count(a) == 1, (path, s.count(a), a[:80])
        s = s.replace(a, b)
    open(path, 'w').write(s)

patch(d + '/places/vietnam.js', [
    ("import * as THREE from 'three';\n", "import * as THREE from 'three';\nimport { vehiclePart, vehicleRow } from '../vehicles.js';\n"),
    # parked rows: the same bikes as the traffic, standing on their stands with nobody on them
    ("  t.make('sg_bikes', (b) => parkedBikes(b, rng(455), 8));", "  parts.sg_bikes = bikeRow(rng(455), 8);"),
    ("  t.make('dn_bikes', (b) => parkedBikes(b, rng(350), 7));", "  parts.dn_bikes = bikeRow(rng(350), 7);"),
    ("  t.make('dl_bikes', (b) => parkedBikes(b, rng(556), 6));", "  parts.dl_bikes = bikeRow(rng(556), 6);"),
    ("// stand-in for bikes far down the road\n", "// a row of parked bikes (the traffic's own models)\nfunction bikeRow(rnd, n) {\n  return vehicleRow(Array.from({ length: n }, (_, i) => [rnd() < 0.6 ? 'cub' : 'scooter', { x: (i - (n - 1) / 2) * 0.74, z: rnd() * 0.14, ry: rnd() * 0.1 - 0.05, paint: pick(rnd, BODIES), parked: true, face: 1, lod: 1 }]));\n}\n// stand-in for bikes far down the road\n"),
    # the swarm: three levels of detail of the traffic's bikes
    ("    return [make(v.full[0], v.full[1], cap, true), make(v.far[0], v.far[1], cap, false)];",
     "    return [make(v.full[0], v.full[1], cap, true), make(v.mid[0], v.mid[1], cap, true), make(v.far[0], v.far[1], cap, false)];"),
    ("    meshes.forEach((m) => { m[0].count = 0; m[1].count = 0; });", "    meshes.forEach((m) => m.forEach((x) => { x.count = 0; }));"),
    ("      const isNear = rel > -25 && rel < near;\n      const m = meshes[q.k][isNear ? 0 : 1];",
     "      const m = meshes[q.k][rel > -6 && rel < 12 ? 0 : rel > -20 && rel < Math.min(near, 42) ? 1 : 2];"),
    ("""    const full = kit.make((b) => scooter(b, { paint, rider: look, pillion: back, cargo: i === 4 }));
    const far = kit.make((b) => scooterFar(b, { paint, top: look.top, helmet: look.helmet, two: !!back }));
    kit.own(full[0]); kit.own(far[0]);
    return { full, far };""",
     """    const type = ['cub', 'scooter2', 'cub2', 'scooter', 'cubCargo', 'cub', 'cubBlossom'][i];
    const at = (lod) => vehiclePart(type, { paint, paint2: look.helmet, seed: (i * 0.37) % 1, face: 1, lod });
    const full = at(0), mid = at(1), far = at(2);
    kit.own(full[0]); kit.own(mid[0]); kit.own(far[0]);
    return { full, mid, far };"""),
])

patch(d + '/places/europe-north.js', [
    ("      const bus = f.add(meshOf(parts.enl_bus), s + 9, -(f.half - 1.25), { y: f.roadY(s + 9) });",
     "      const bus = f.add(vehicleObject('decker', { country: 'gb', left: true, paint: '#ad131b', paint2: '#e6dcb8', metal: 0.12 }), s + 9, -(f.half - 1.25), { y: f.roadY(s + 9) });"),
])
s = open(d + '/places/europe-north.js').read()
i = s.index('\nimport ')
s = s[:i] + "\nimport { vehicleObject } from '../vehicles.js';" + s[i:]
open(d + '/places/europe-north.js', 'w').write(s)
