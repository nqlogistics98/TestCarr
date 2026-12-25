// DESTINATION PACK: Africa and Oceania. Built from wip/places/africa-oceania/*.js (see assemble.sh there).
// Every plant, building, animal, craft, vehicle and sign below belongs to its own place; the reason for
// each set piece is recorded in that place's `authentic`.
import * as THREE from 'three';
import * as terrain from './terrain.js';
import { standIn } from '../vegetation.js';
import { skin, solid, tube as loftTube, clock, mergeGeometries, particles } from '../wonders-core.js';

const { sides, flat, hills, coast, lake, river, cliff, dunes, mountains, valley, clamp01, smooth, lerp, fbm, noise, ridged, hash, rng } = terrain;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const TAU = Math.PI * 2;
const pick = (rnd, list) => list[(rnd() * list.length) | 0];
const rr = (rnd, a, b) => a + (b - a) * rnd();
// a material that takes the instance's own colour: 'brick#b8806a' and the like
const tinted = (m) => { const [l, c] = m.split('#'); return { l, c: c && `#${c}`, tint: true }; };

/* ================================ shapes ================================ */
// a tapered round limb between two points, smoothly shaded
function limb(b, p0, p1, r0, r1, mat, seg = 6) {
  const dir = V().subVectors(p1, p0);
  if (dir.lengthSq() < 1e-6) return;
  dir.normalize();
  const u = Math.abs(dir.y) > 0.98 ? V(1, 0, 0) : V(0, 1, 0).cross(dir).normalize();
  const v = dir.clone().cross(u);
  const n = [], q0 = [], q1 = [];
  for (let i = 0; i <= seg; i++) {
    const a = (i / seg) * TAU, d = u.clone().multiplyScalar(Math.cos(a)).addScaledVector(v, Math.sin(a));
    n.push(d); q0.push(p0.clone().addScaledVector(d, r0)); q1.push(p1.clone().addScaledVector(d, r1));
  }
  for (let i = 0; i < seg; i++) {
    b.tri(q0[i], q0[i + 1], q1[i + 1], mat, null, [n[i], n[i + 1], n[i + 1]]);
    b.tri(q0[i], q1[i + 1], q1[i], mat, null, [n[i], n[i + 1], n[i]]);
  }
}
// a chain of limbs through points, radius from r0 to r1
function tube(b, pts, r0, r1, mat, seg = 6) {
  for (let i = 0; i < pts.length - 1; i++) limb(b, pts[i], pts[i + 1], lerp(r0, r1, i / (pts.length - 1)), lerp(r0, r1, (i + 1) / (pts.length - 1)), mat, seg);
}
// a round or squashed ball
function ball(b, x, y, z, r, mat, { seg = 10, steps = 7, sy = 1 } = {}) {
  const profile = Array.from({ length: steps + 1 }, (_, i) => {
    const a = (i / steps) * Math.PI;
    return [Math.max(0.001, Math.sin(a) * r), -Math.cos(a) * r * sy];
  });
  b.lathe(x, y, z, profile, mat, { seg });
}
// a side profile [[z, y], ...] pushed across from x0 to x1, edges rounded: vehicles, walls, arches
function prism(b, pts, x0, x1, mat, { bevel = 0, holes = [], curve = 8 } = {}) {
  const shape = new THREE.Shape(pts.map(([z, y]) => new THREE.Vector2(z, y)));
  for (const h of holes) shape.holes.push(new THREE.Path(h.map(([z, y]) => new THREE.Vector2(z, y))));
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: x1 - x0 - bevel * 2, curveSegments: curve, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 2,
  });
  geo.translate(0, 0, bevel);
  geo.rotateY(-Math.PI / 2);
  geo.translate(x1, 0, 0);
  b.mesh(geo, mat);
  geo.dispose();
}
// a flat wall in the x-y plane at depth z with round-headed or pointed openings cut right through
function arched(x, w, spring, rise, n = 8) { // outline of an arched hole, as [x, y] pairs
  const out = [[x - w / 2, 0.01], [x + w / 2, 0.01]];
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI;
    out.push([x + Math.cos(a) * w / 2, spring + Math.sin(a) * rise]);
  }
  return out;
}
function wallWithHoles(b, outline, holes, z0, z1, mat) {
  const shape = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y)));
  for (const h of holes) shape.holes.push(new THREE.Path(h.map(([x, y]) => new THREE.Vector2(x, y))));
  const geo = new THREE.ExtrudeGeometry(shape, { depth: z1 - z0, bevelEnabled: false, curveSegments: 10 });
  geo.translate(0, 0, z0);
  b.mesh(geo, mat);
  geo.dispose();
}

/* ================================ living rock ================================ */
// One rock shader for every stone here: beds, grain, dark water streaks, lichen. All per pixel.
function rockMat({ key, roughness = 0.94, bed = 0.35, bedScale = 0.8, grain = 0.5, streak = 0.3, streakScale = [0.5, 0.05, 0.5], lichen = null, scale = 1, courses = 0, block = 2.2 }) {
  // lichen: a linear [r, g, b], or just how much of an ordinary dull green-grey growth
  const moss = typeof lichen === 'number' ? [0.1, 0.13, 0.06] : lichen, cover = typeof lichen === 'number' ? lichen * 1.3 : 0.75;
  return solid({
    key: `ao-rock-${key}`, roughness, side: THREE.DoubleSide,
    colour: `
      vec3 p = vObj * ${scale.toFixed(4)};
      float beds = wNoise(vec3(p.x * .04, p.y * ${bedScale.toFixed(4)} + wNoise(p * .1) * 2.2, p.z * .04));
      float grain = wNoise(p * 1.1) * .45 + wNoise(p * 3.3) * .33 * wFine(.35) + wNoise(p * 11.) * .22 * wFine(.1);
      float run = smoothstep(.5, .78, wNoise(p * vec3(${streakScale.map((v) => v.toFixed(3)).join(', ')})) * .75 + wNoise(p * vec3(1.9, .12, 1.9)) * .25);
      diffuseColor.rgb *= (1. + (beds - .5) * ${(bed * 2).toFixed(3)}) * (1. + (grain - .5) * ${(grain * 1.4).toFixed(3)}) * (1. - ${streak.toFixed(3)} * run);
      ${moss ? `float moss = smoothstep(.62, .72, wNoise(p * .55) * .6 + wNoise(p * 2.3) * .4);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(${moss.map((v) => v.toFixed(3)).join(', ')}) * (.7 + .6 * grain), moss * ${cover.toFixed(3)});` : ''}
      ${courses ? `float row = vObj.y / ${courses.toFixed(3)};
      float along = (abs(vObj.x) > abs(vObj.z) ? vObj.z : vObj.x) / ${block.toFixed(3)} + floor(row) * .43;
      float fine = wFine(${(courses * 1.2).toFixed(3)});
      float joint = max(smoothstep(.82, .98, fract(row)), smoothstep(.93, .99, fract(along)) * .7);
      diffuseColor.rgb *= (1. - .42 * joint * fine) * (1. + (wHash(vec3(floor(along), floor(row), 3.)) - .5) * .34 * fine);` : ''}`,
    bump: 'h = wNoise(vObj * 1.2) * .16 + wNoise(vObj * 4.2) * .06 * wFine(.24) + wNoise(vObj * 13.) * .018 * wFine(.08);',
  });
}
function painted(geo, colour) {
  const c = new THREE.Color(colour), n = geo.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  geo.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return geo;
}
// a weathered boulder: a ball pushed about by noise, flattened at the foot
function boulder(seed, rx, ry, rz, { detail = 5, rough = 0.22, colour = '#8d8478', facets = 0, mesh = detail * 2 } = {}) {
  const g = new THREE.IcosahedronGeometry(1, mesh);
  const p = g.attributes.position, q = V();
  for (let i = 0; i < p.count; i++) {
    q.fromBufferAttribute(p, i).normalize();
    let k = 1 + rough * fbm(q.x * 1.6 + seed, q.z * 1.6 + q.y * 1.3) * 1.6 + rough * 0.45 * fbm(q.x * 5 + seed * 3, q.y * 5 - q.z * 4) + rough * 0.22 * fbm(q.x * 11 - seed, q.y * 13 + q.z * 10);
    if (facets) k += facets * (Math.floor(noise(q.x * 3 + seed, q.y * 3 + q.z * 2) * 4) / 4 - 0.5);
    let y = q.y * k;
    if (y < -0.45) y = -0.45 + (y + 0.45) * 0.3;
    p.setXYZ(i, q.x * k * rx, y * ry, q.z * k * rz);
  }
  // shared corners so that the normals are smooth
  const merged = mergeVertices(g);
  g.dispose();
  merged.computeVertexNormals();
  const out = painted(merged, colour);
  // the same stone with far fewer corners, for the distance
  if (mesh > 3) out.userData.lod = boulder(seed, rx, ry, rz, { detail, rough, colour, facets, mesh: 3 });
  return out;
}
function mergeVertices(g) {
  const p = g.attributes.position, map = new Map(), pos = [], idx = [];
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = `${Math.round(x * 200)},${Math.round(y * 200)},${Math.round(z * 200)}`;
    let j = map.get(k);
    if (j === undefined) { j = pos.length / 3; pos.push(x, y, z); map.set(k, j); }
    idx.push(j);
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setIndex(idx);
  return out;
}
// a surface from a function (u 0..1 round, v 0..1 up) -> Vector3
function surface(nu, nv, at, colour, { closed = true, tint } = {}) {
  const pos = [], col = [], idx = [], c = new THREE.Color(colour), t = new THREE.Color();
  for (let j = 0; j <= nv; j++) {
    for (let i = 0; i <= nu; i++) {
      const p = at(i / nu, j / nv);
      pos.push(p.x, p.y, p.z);
      t.copy(c);
      tint?.(t, p, i / nu, j / nv);
      col.push(t.r, t.g, t.b);
    }
  }
  for (let j = 0; j < nv; j++) {
    for (let i = 0; i < nu; i++) {
      const a = j * (nu + 1) + i, b = a + 1, c2 = a + nu + 1, d = c2 + 1;
      idx.push(a, b, d, a, d, c2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/* ================================ animals ================================ */
// A coat drawn per pixel, legs swinging from the hip (walking herds) and heads that nod.
function coat(key, { walk = 0, pattern = '', roughness = 0.86 } = {}) {
  return solid({
    key: `ao-coat-${key}`, roughness,
    colour: `
      float streak = wNoise(vObj * vec3(60., 20., 12.) + vSeed * 40.);
      diffuseColor.rgb *= 1. + (streak - .5) * .28 * wFine(.035);
      diffuseColor.rgb *= .84 + .32 * wNoise(vObj * 4. + vSeed * 17.);
      ${pattern}`,
    vertex: `
      float id = rig.y;
      ${walk ? `if (id > .5) {
        float ph = (id < 1.5 || id > 3.5 ? 0. : 3.14159) + (id > 2.5 ? 1.2 : 0.) + vSeed * 6.283;
        wPos.z += sin(uClock * ${walk.toFixed(2)} + ph) * rig.z * .26;
        wPos.y += max(0., cos(uClock * ${walk.toFixed(2)} + ph)) * rig.z * .09;
      }` : ''}
      float nod = sin(uClock * ${walk ? walk.toFixed(2) : '.7'} + vSeed * 20.);
      wPos.y += rig.x * nod * ${walk ? '.045' : '.07'};
      wPos.x += rig.w * sin(uClock * 1.9 + vSeed * 31.) * .1;`,
  });
}
// give a plain geometry (a horn, a beak) the colour and rig the coat shader expects
function rigged(geo, colour, rig = [0, 0, 0, 0]) {
  painted(geo, colour);
  const n = geo.attributes.position.count, w = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) w.set(rig, i * 4);
  geo.setAttribute('rig', new THREE.BufferAttribute(w, 4));
  if (!geo.index) geo.setIndex([...Array(n).keys()]);
  if (!geo.attributes.normal) geo.computeVertexNormals();
  for (const name of Object.keys(geo.attributes)) if (!['position', 'normal', 'color', 'rig'].includes(name)) geo.deleteAttribute(name);
  return geo;
}
const horn = (pts, r0, r1, colour = '#2a241e', rig = [1, 0, 0, 0], sides = 6) => {
  const curve = new THREE.CatmullRomCurve3(pts.map((p) => V(...p))).getPoints(10);
  return rigged(loftTube(curve, curve.map((_, i) => lerp(r0, r1, i / 10)), { sides }), colour, rig);
};
// skin() of rounded cones plus hard extras, as one geometry
function beast(prims, extras = [], cell = 0.045) {
  const body = skin(prims, cell);
  const out = extras.length ? mergeGeometries([body, ...extras]) : body;
  if (extras.length) { body.dispose(); extras.forEach((g) => g.dispose()); }
  out.computeBoundingSphere();
  out.computeBoundingBox();
  return out;
}
// four legs for a skin: joints [[y, z, r], ...] from the top down, mirrored at x
function legPrims(prims, { x, front, hind, c, low = c }) {
  [front, front, hind, hind].forEach((joints, i) => {
    const id = i + 1, sx = (i % 2 ? 1 : -1) * x, [hy] = joints[0], [ky] = joints[1];
    const w = (y) => clamp01((hy - y) / Math.max(0.05, hy - ky));
    for (let j = 0; j < joints.length - 1; j++) {
      const [y0, z0, r0] = joints[j], [y1, z1, r1] = joints[j + 1];
      prims.push({ a: [sx, y0, z0], b: [sx, y1, z1], r: [r0, r1], k: 0.035, c: j ? low : c, rig: [[0, id, j ? w(y0) : 0, 0], [0, id, w(y1), 0]] });
    }
  });
}

/* ================================ helpers for the route ================================ */
const every = (f, step, phase, fn) => {
  for (let s = Math.ceil((f.s0 - phase) / step) * step + phase; s < f.s0 + f.length; s += step) fn(s);
};
function partsFor(kit, pk) {
  const parts = {};
  const P = {
    parts,
    add: (name, fn, extra) => { const [geometry, material] = kit.make(fn); parts[`${pk}_${name}`] = { geometry, material, ...extra }; },
    lod: (name, fn, extra) => {
      const [geometry, material] = kit.make((b) => fn(b, false)), [lod] = kit.make((b) => fn(b, true));
      parts[`${pk}_${name}`] = { geometry, material, lod, ...extra };
    },
    small: (name, fn, extra) => { const [geometry, material] = kit.make(fn); parts[`${pk}_${name}`] = { geometry, material, detail: true, ...extra }; },
    light: (name, fn) => { const [geometry, material] = kit.make(fn); parts[`${pk}_${name}`] = { geometry, material, castShadow: false }; },
    mesh: (name, geometry, material, extra) => {
      geometry.computeBoundingSphere();
      geometry.computeBoundingBox();
      const lod = !extra?.detail && geometry.userData.lod;
      if (lod) { lod.computeBoundingSphere(); lod.computeBoundingBox(); }
      parts[`${pk}_${name}`] = { geometry, material, ...(lod ? { lod } : {}), ...extra };
    },
    forest: (name, spec) => { parts[`${pk}_${name}`] = { geometry: standIn(spec), material: kit.material, castShadow: false }; },
    tuft: (name, spec) => { parts[`${pk}_${name}`] = { geometry: standIn(spec), material: kit.material, detail: true }; },
  };
  return P;
}
// moving things of an event: list of { part, s, d, y, rot, scale, step(t, mesh, home, rot) }
function movers(f, parts, list) {
  const made = list.map(({ part, s, d, y, rot = 0, scale = 1, step }) => {
    const p = parts[part], mesh = new THREE.Mesh(p.geometry, p.material);
    mesh.castShadow = p.castShadow !== false;
    mesh.receiveShadow = true;
    f.add(mesh, s, d, { y });
    mesh.rotation.y = rot;
    mesh.scale.setScalar(scale);
    return { mesh, step, home: mesh.position.clone(), rot };
  });
  return { update: ({ t }) => { clock.value = t; for (const m of made) m.step?.(t, m.mesh, m.home, m.rot); } };
}
// A column of animals walking through the grass: list of { s, d, rot, scale }, moving at speed m/s
// along their own headings and coming round again after `loop` metres.
function column(f, parts, name, list, { speed = 1.1, loop = 60 } = {}) {
  const part = parts[name], mesh = new THREE.InstancedMesh(part.geometry, part.material, list.length);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  f.group.add(mesh);
  f.own(mesh);
  const dummy = new THREE.Object3D();
  const place = (t) => {
    list.forEach((a, i) => {
      const run = ((t * speed + (a.phase || 0)) % loop + loop) % loop - loop / 2;
      const s = a.s - Math.cos(a.rot) * run, d = a.d + Math.sin(a.rot) * run;
      dummy.position.set(f.roadX(s) + d, f.groundY(s, d) - 0.03, -(s - f.zero));
      dummy.rotation.set(0, a.rot, 0);
      // they grow out of the grass at the far end of the loop instead of popping
      const edge = Math.min(1, (loop / 2 - Math.abs(run)) / 3);
      dummy.scale.setScalar(a.scale * (0.2 + 0.8 * edge));
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  };
  place(0);
  return { update: ({ t }) => { clock.value = t; place(t); } };
}
const bob = (amp = 0.05, speed = 1.3, phase = 0) => (t, m, home) => { m.position.y = home.y + amp * Math.sin(t * speed + phase); m.rotation.z = 0.015 * Math.sin(t * speed * 0.8 + phase); };
// going up and down a stretch of water
const cruise = (span, speed, phase = 0) => (t, m, home, rot) => {
  const u = ((t * speed + phase * span) % (span * 2) + span * 2) % (span * 2), back = u > span;
  m.position.z = home.z - (back ? span * 2 - u : u);
  m.rotation.y = back ? rot + Math.PI : rot;
  m.position.y = home.y + 0.04 * Math.sin(t * 1.4 + phase * 9);
};
// smoke from a fire, steam from a pot: returns something to call set(t) on every frame
function smoke(f, s, d, y, { count = 26, size = [0.3, 2.2], rise = 0.8, life = 5, opacity = 0.28, colour = '#b9b4ac' } = {}) {
  const p = particles({ count, from: (k, r) => [(r() - 0.5) * 0.3, r() * 0.2, (r() - 0.5) * 0.3], vel: [0.25, rise, 0], spread: [0.2, 0.25, 0.2], drag: 0.2, wind: [0.2, 0, 0], life, size, opacity, colour });
  p.mesh.position.copy(f.pos(s, d, y));
  f.group.add(p.mesh);
  f.own(p);
  return p;
}
// a board in the place's own script
const boardMaker = (kit) => (text, { w = 2.6, h = 0.55, bg = '#7a1c14', fg = '#ffe6a8', size, lit = 0.25, font, border = true, wear = 0.6 } = {}) => {
  const list = [].concat(text);
  return kit.sign({ w, h, lines: list.map((t, i) => ({ t, size: size ?? (list.length > 1 && i ? h * 0.24 : h * (list.length > 1 ? 0.44 : 0.56)), font: font || kit.fonts.serif })), bg, fg, border: border ? fg : undefined, lit, wear });
};

// a sheet of colour laid just over still water on the left of the road: `shore(s)` is where the water
// begins, `bands` are [metres out, colour, opacity] from the shore into the deep
function waterSheet(f, material, shore, bands, lift = 0.2) {
  const rows = 20, n = bands.length, pos = [], col = [], idx = [], c = new THREE.Color();
  for (let i = 0; i <= rows; i++) {
    const s = f.s0 + (i / rows) * 80, edge = shore(s);
    bands.forEach(([off, hex, a], j) => {
      const d = -(edge + off + (j ? 2.4 * fbm(s / 23 + j, j * 3.1) : 0));
      c.set(hex);
      pos.push(f.roadX(s) + d, f.level + lift + j * 0.002, -(s - f.zero));
      col.push(c.r, c.g, c.b, a);
    });
  }
  for (let i = 0; i < rows; i++) for (let j = 0; j < n - 1; j++) {
    const a = i * n + j;
    idx.push(a, a + n + 1, a + 1, a, a + n, a + n + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
  g.setIndex(idx);
  g.computeVertexNormals();
  const mesh = new THREE.Mesh(g, material);
  mesh.renderOrder = 2;
  f.own(g);
  f.group.add(mesh);
}
const sheetMaterial = () => new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, depthWrite: false });

// the sand falls evenly from the promenade to the water, so that all of it shows from the car
const openBeach = (from, width) => (s, a, ry, level) => {
  const start = from + 1.5 * fbm(s / 80);
  if (a < start) return ry - 0.3;
  if (a < start + width) return lerp(ry - 0.3, level + 0.15, (a - start) / width) + 0.25 * fbm(s / 9, a / 7) * smooth(start, start + 6, a);
  return lerp(level + 0.15, level - 5, smooth(start + width, start + width + 34, a));
};

