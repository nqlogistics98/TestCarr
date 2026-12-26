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
// A great landmark stands clear through dry air: in fair weather the haze takes only `most` of it, so it
// does not fade out at the draw distance of a slower machine; in real fog (a near fog) it goes like the rest
function seenFar(mat, most = 0.4) {
  const compile = mat.onBeforeCompile, key = mat.customProgramCacheKey;
  mat.onBeforeCompile = (sh, r) => {
    compile.call(mat, sh, r);
    sh.fragmentShader = sh.fragmentShader.replace('#include <fog_fragment>', `
      vec3 clearAir = gl_FragColor.rgb;
      #include <fog_fragment>
      #ifdef USE_FOG
        float thick = smoothstep(fogNear, fogFar, vFogDepth), fair = smoothstep(30., 180., fogNear);
        gl_FragColor.rgb = mix(gl_FragColor.rgb, mix(clearAir, fogColor, ${most.toFixed(3)}), fair * smoothstep(${most.toFixed(3)}, 1., thick));
      #endif`);
  };
  mat.customProgramCacheKey = () => `${key.call(mat)}-far${most}`;
  return mat;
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
const horn = (pts, r0, r1, colour = '#2a241e', rig = [1, 0, 0, 0], sides = 6, steps = 10) => {
  const curve = new THREE.CatmullRomCurve3(pts.map((p) => V(...p))).getPoints(steps);
  return rigged(loftTube(curve, curve.map((_, i) => lerp(r0, r1, i / steps)), { sides }), colour, rig);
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
  f.group.add(mesh);
  f.own(mesh);
  const dummy = new THREE.Object3D();
  // one sphere round every path, so that a herd behind the camera (or off a mirror face) is not drawn
  const reached = new THREE.Box3();
  for (const a of list) reached.expandByPoint(dummy.position.set(f.roadX(a.s) + a.d, f.groundY(a.s, a.d), -(a.s - f.zero)));
  mesh.boundingSphere = reached.getBoundingSphere(new THREE.Sphere());
  mesh.boundingSphere.radius += loop / 2 + 4;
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
// 0 at the ends of a stretch, 1 from 160 m inside it: a colour laid on the sea never stops on a ruled line
const inSegment = (f, id) => (s) => {
  let k = 0;
  while (k < 8 && f.segmentAt(s - (k + 1) * 20).id === id && f.segmentAt(s + (k + 1) * 20).id === id) k++;
  return k / 8;
};
function waterSheet(f, material, shore, bands, lift = 0.2, fade = () => 1) {
  const rows = 20, n = bands.length, pos = [], col = [], idx = [], c = new THREE.Color();
  for (let i = 0; i <= rows; i++) {
    const s = f.s0 + (i / rows) * 80, edge = shore(s);
    bands.forEach(([off, hex, a], j) => {
      const d = -(edge + off + (j ? 2.4 * fbm(s / 23 + j, j * 3.1) : 0));
      c.set(hex);
      pos.push(f.roadX(s) + d, f.level + lift + j * 0.002, -(s - f.zero));
      col.push(c.r, c.g, c.b, a * fade(s));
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

/* ################################ SERENGETI: Tanzania, the migration in June ################################ */
function safariCar(b, rnd) {
  // long-wheelbase safari 4x4 with a raised pop-top roof; front = -z
  const paint = 'paint#a8946c', trim = 'paint#23241f', glass = { l: 'glass', c: '#5c6a70' };
  const arch = (c) => Array.from({ length: 9 }, (_, i) => [c + Math.cos((i / 8) * Math.PI) * 0.55, 0.48 + Math.sin((i / 8) * Math.PI) * 0.52]);
  prism(b, [[-2.45, 0.62], [-2.5, 1.0], [-2.38, 1.2], [-1.38, 1.3], [-1.02, 2.08], [2.32, 2.12], [2.45, 1.95], [2.47, 0.62],
    ...arch(1.5), [0.8, 0.6], [-0.95, 0.6], ...arch(-1.6)], -0.93, 0.93, paint, { bevel: 0.09 });
  for (const s of [-1, 1]) {
    const x = s * 0.938;
    for (const [z0, z1, lean] of [[-0.98, -0.08, 0.3], [0.04, 1.12, 0], [1.24, 2.26, 0]]) {
      b.quad(V(x, 1.42, z0 - lean * s * 0), V(x, 1.42, z1), V(x, 1.94, z1), V(x, 1.94, z0 + lean), glass, { double: true });
    }
    b.box(x - 0.01, 1.28, -1.3, x + 0.01, 1.32, 2.4, trim);
    b.box(s * 0.9, 0.5, -1.05, s * 1.06, 0.58, 0.9, trim); // side step
    b.box(s * 0.96, 1.42, -1.42, s * 1.16, 1.7, -1.32, trim); // mirror
    // wheel arches and wheels
    for (const z of [-1.6, 1.5]) {
      const w = (r, t, m) => { const g = new THREE.CylinderGeometry(r, r, t, 22).rotateZ(Math.PI / 2).translate(s * 0.86, 0.45, z); b.mesh(g, m); g.dispose(); };
      w(0.45, 0.3, 'paint#17171a'); w(0.25, 0.32, 'metal#b4b2aa'); w(0.1, 0.36, 'metal#5a5c58');
      for (let i = 0; i < 8; i++) {
        const a0 = (i / 8) * Math.PI, a1 = ((i + 1) / 8) * Math.PI;
        b.beam(V(s * 0.95, 0.48 + Math.sin(a0) * 0.56, z + Math.cos(a0) * 0.58), V(s * 0.95, 0.48 + Math.sin(a1) * 0.56, z + Math.cos(a1) * 0.58), 0.09, trim);
      }
    }
    // the raised roof on its stays
    for (const z of [-0.75, 0.55, 1.95]) b.beam(V(s * 0.82, 2.14, z), V(s * 0.82, 2.66, z), 0.045, trim);
    b.beam(V(s * 0.86, 2.2, -0.9), V(s * 0.86, 2.2, 2.2), 0.04, 'metal#3a3c38');
  }
  prism(b, [[-0.95, 2.66], [-0.85, 2.76], [2.15, 2.78], [2.25, 2.66]], -0.92, 0.92, paint, { bevel: 0.04 });
  // windscreen, rear window, grille, lamps, bumpers
  b.quad(V(0.82, 1.4, -1.375), V(-0.82, 1.4, -1.375), V(-0.82, 1.98, -1.11), V(0.82, 1.98, -1.11), glass);
  b.quad(V(-0.7, 1.45, 2.475), V(0.7, 1.45, 2.475), V(0.7, 1.9, 2.475), V(-0.7, 1.9, 2.475), glass);
  b.box(-0.48, 0.8, -2.56, 0.48, 1.12, -2.5, trim);
  for (let y = 0.85; y < 1.1; y += 0.07) b.box(-0.45, y, -2.575, 0.45, y + 0.02, -2.555, 'metal#8a8c88');
  for (const s of [-1, 1]) {
    b.box(s * 0.56, 0.86, -2.57, s * 0.8, 1.06, -2.5, { l: 'paint', c: '#e8e4d0', glow: 0.9 });
    b.box(s * 0.74, 0.9, 2.45, s * 0.86, 1.18, 2.5, { l: 'paint', c: '#8a1a12', glow: 0.5 });
  }
  b.box(-0.98, 0.56, -2.72, 0.98, 0.74, -2.5, trim);
  for (const x of [-0.55, 0.55]) b.beam(V(x, 0.62, -2.74), V(x, 1.22, -2.66), 0.055, trim);
  b.beam(V(-0.6, 1.2, -2.67), V(0.6, 1.2, -2.67), 0.055, trim);
  b.box(-0.95, 0.56, 2.45, 0.95, 0.7, 2.62, trim);
  const spare = new THREE.CylinderGeometry(0.42, 0.42, 0.24, 20).rotateX(Math.PI / 2).translate(0.3, 1.25, 2.6);
  b.mesh(spare, 'paint#17171a'); spare.dispose();
  b.box(0.18, 1.13, 2.72, 0.42, 1.37, 2.74, 'metal#9a9c96');
  // snorkel, jerry cans, canvas roll on the roof
  b.beam(V(0.98, 1.2, -1.55), V(0.98, 1.55, -1.3), 0.09, trim);
  b.beam(V(0.98, 1.55, -1.3), V(0.98, 2.3, -1.06), 0.09, trim);
  b.box(-0.8, 0.9, 2.47, -0.45, 1.36, 2.66, 'paint#5a6a3a');
  const roll = new THREE.CylinderGeometry(0.16, 0.16, 1.5, 10).rotateZ(Math.PI / 2).translate(0, 2.92, 1.7);
  b.mesh(roll, 'fabric#6a6248'); roll.dispose();
}
// a Maasai house: low, rounded, plastered over a frame of branches
function bomaHouse(b, rnd) {
  const mud = 'plaster#7c5e46';
  prism(b, [[-1.5, -0.3], [-1.56, 0.85], [-1.34, 1.42], [-0.8, 1.72], [0, 1.82], [0.8, 1.72], [1.34, 1.42], [1.56, 0.85], [1.5, -0.3]], -2.3, 2.3, mud, { bevel: 0.45 });
  // the doorway behind a curved porch wall
  b.quad(V(0.7, 0, 1.6), V(1.3, 0, 1.6), V(1.3, 1.2, 1.53), V(0.7, 1.2, 1.53), 'paint#120c08');
  b.at(1.5, 0, 1.9, -0.25, () => prism(b, [[-0.45, -0.3], [-0.45, 1.25], [0.2, 1.3], [0.45, 0.9], [0.45, -0.3]], -0.1, 0.1, mud, { bevel: 0.06 }));
  // sticks and dry grass showing on the roof
  for (let i = 0; i < 140; i++) {
    const x = rr(rnd, -2, 2), a = rr(rnd, -1.1, 1.1), y = 0.95 + Math.cos(a) * 0.88, z = Math.sin(a) * 1.5;
    b.beam(V(x, y, z), V(x + rr(rnd, -0.45, 0.45), y + rr(rnd, -0.02, 0.07), z + rr(rnd, -0.18, 0.18)), 0.018, rnd() < 0.5 ? 'thatch#8a7048' : 'wood#5a4634');
  }
}
function thornFence(b, rnd) {
  for (let i = 0; i < 120; i++) {
    const x = rr(rnd, -1.7, 1.7), z = rr(rnd, -0.45, 0.45), y = rnd() * 0.9;
    const p = V(x, y, z), q = V(x + rr(rnd, -0.7, 0.7), y + rr(rnd, -0.1, 0.6), z + rr(rnd, -0.45, 0.45));
    b.beam(V(x, -0.2, z), p, 0.035, 'wood#6a5844');
    b.beam(p, q, 0.022, rnd() < 0.5 ? 'wood#7c6a55' : 'wood#554536');
    for (let k = 0; k < 3; k++) {
      const m = p.clone().lerp(q, rnd());
      b.blade(m, m.clone().add(V(0.04, 0.01, 0)), m.clone().add(V(rr(rnd, -0.2, 0.2), rr(rnd, -0.15, 0.2), rr(rnd, -0.2, 0.2))), 'wood#8a7862');
    }
  }
}
// washed shuka cloths hung to dry: the red checks of the Maasai
function shukaLine(b, rnd) {
  for (const x of [-1.9, 1.9]) b.cyl(x, -0.3, 0, 0.06, 0.045, 2.0, 'wood#6a5440', { seg: 6 });
  b.beam(V(-1.9, 1.62, 0), V(1.9, 1.55, 0), 0.02, 'wood#4a3a2a');
  const cloth = ['#b81c1a', '#a81426', '#2a3a8a', '#c4341c'];
  for (let i = 0; i < 3; i++) {
    const x = -1.6 + i * 1.15, c = cloth[(rnd() * cloth.length) | 0], y = 1.57;
    const n = 6;
    for (let k = 0; k < n; k++) {
      const u0 = x + (k / n) * 0.95, u1 = x + ((k + 1) / n) * 0.95, z0 = Math.sin(k * 1.6 + i) * 0.07, z1 = Math.sin((k + 1) * 1.6 + i) * 0.07;
      b.quad(V(u0, 0.35, z0 * 2), V(u1, 0.35, z1 * 2), V(u1, y, z1 * 0.3), V(u0, y, z0 * 0.3), `fabric${c}`, { double: true });
    }
    for (const h of [0.55, 0.95, 1.3]) b.box(x, h, -0.02, x + 0.95, h + 0.035, 0.03, 'fabric#2a1a40');
  }
}
function parkGate(b, sign, rnd) {
  // ranger post: stone walls, a wide thatched roof, the barrier and the board
  b.box(-3.6, -0.5, -2.4, 3.6, 0.3, 2.4, 'rubble#a89a86');
  b.facade({ x0: -3, x1: 3, y0: 0.3, z: 1.6, floors: 1, fh: 2.7, bays: 3, wall: 'rubble#b7a892', win: 'shutters#4a5a3a', frame: 'wood#4a3624', door: 1, doorFill: 'door#6a4a30' });
  for (const s of [-1, 1]) b.quad(V(s * 3, 0.3, s * 1.6), V(s * 3, 0.3, -s * 1.6), V(s * 3, 3, -s * 1.6), V(s * 3, 3, s * 1.6), 'rubble#b7a892');
  b.quad(V(3, 0.3, -1.6), V(-3, 0.3, -1.6), V(-3, 3, -1.6), V(3, 3, -1.6), 'rubble#b7a892');
  b.hip(0, 3, 0, 6, 3.2, 2.2, 'thatch#c2a46a', { over: 1.2 });
  for (let x = -3.6; x <= 3.6; x += 2.4) b.cyl(x, 0.3, 2.65, 0.09, 0.08, 2.4, 'wood#6a4c30', { seg: 7 });
  if (sign) {
    for (const x of [5.2, 8.2]) b.cyl(x, -0.5, 2.6, 0.13, 0.12, 3.3, 'wood#6a4a2e', { seg: 8 });
    b.sign(sign, 6.7, 1.9, 2.75, { edge: 'wood#4a3220' });
  }
}
function barrier(b) {
  b.box(-0.2, -0.3, -0.2, 0.2, 1.15, 0.2, 'concrete#d8d2c4');
  // the boom stands open
  for (let i = 0; i < 8; i++) {
    const a = 1.15, p = (t) => V(0, 1.05 + Math.sin(a) * t, -Math.cos(a) * t * 0.2 + t * 0.05);
    b.beam(p(i * 0.5), p((i + 1) * 0.5), 0.1, i % 2 ? 'paint#c42a20' : 'paint#eeeae0');
  }
}
function deadTree(b, rnd) {
  const bark = 'bark#8a7c6c';
  tube(b, [V(0, -0.3, 0), V(0.15, 1.6, 0), V(0.05, 3.2, 0.1)], 0.35, 0.2, bark, 8);
  const tips = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + rnd(), from = V(0.08, 2.2 + rnd() * 1.2, 0.08);
    const mid = from.clone().add(V(Math.cos(a) * 1.1, 0.8 + rnd() * 0.7, Math.sin(a) * 1.1));
    const end = mid.clone().add(V(Math.cos(a) * 0.9, 0.2 + rnd() * 0.6, Math.sin(a) * 0.9));
    tube(b, [from, mid, end], 0.13, 0.04, bark, 6);
    tips.push(end);
    for (let k = 0; k < 4; k++) {
      const p = mid.clone().lerp(end, rnd());
      tube(b, [p, p.clone().add(V(rr(rnd, -0.6, 0.6), rr(rnd, 0.1, 0.7), rr(rnd, -0.6, 0.6)))], 0.035, 0.008, bark, 4);
    }
  }
}
function safariTent(b) {
  const canvas = 'fabric#9a9068', dark = 'fabric#6a6448', wood = 'wood#7a5a3a';
  b.box(-2.6, -0.6, -2.4, 2.6, 0.35, 2.9, wood);
  prism(b, [[-2.1, 0.35], [-2.1, 1.85], [1.0, 1.85], [1.0, 0.35]], -1.9, 1.9, canvas, { bevel: 0.04 });
  // ridge roof and the fly sheet over it
  b.gable(0, 1.85, -0.55, 3.8, 3.1, 1.05, dark, { over: 0.2, wall: canvas, ridge: false });
  b.quad(V(-2.45, 1.95, 2.55), V(2.45, 1.95, 2.55), V(2.45, 3.12, -0.55), V(-2.45, 3.12, -0.55), canvas, { double: true });
  b.quad(V(2.45, 1.95, -2.6), V(-2.45, 1.95, -2.6), V(-2.45, 3.12, -0.55), V(2.45, 3.12, -0.55), canvas, { double: true });
  for (const x of [-2.4, 2.4]) { b.cyl(x, 0.35, 2.5, 0.06, 0.05, 1.62, wood, { seg: 6 }); b.beam(V(x, 1.95, 2.55), V(x * 1.35, -0.1, 3.8), 0.012, 'paint#d8d0b0'); }
  // tied-back door flaps over a lamp-lit inside
  b.quad(V(-0.85, 0.4, 1.02), V(0.85, 0.4, 1.02), V(0.85, 1.75, 1.02), V(-0.85, 1.75, 1.02), { l: 'fabric', c: '#2a2014', glow: 0.25, glowColor: '#c08038' });
  for (const s of [-1, 1]) b.quad(V(s * 0.85, 0.4, 1.06), V(s * 1.25, 0.4, 1.06), V(s * 0.9, 1.75, 1.06), V(s * 0.65, 1.75, 1.06), dark, { double: true });
  // lantern on the porch
  b.beam(V(1.7, 1.95, 2.5), V(1.7, 1.7, 2.5), 0.01, 'metal#333333');
  b.cyl(1.7, 1.45, 2.5, 0.09, 0.09, 0.22, { l: 'paint', c: '#ffd08a', glow: 2.2 }, { seg: 8 });
  b.cyl(1.7, 1.68, 2.5, 0.12, 0.03, 0.09, 'metal#3a3a30', { seg: 8 });
}
function campSet(b, rnd) {
  // two canvas chairs, a little table, a fire in a ring of stones
  for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; ball(b, Math.cos(a) * 0.65, 0.05, Math.sin(a) * 0.65, 0.14, 'rubble#8a8278', { seg: 6, steps: 4, sy: 0.7 }); }
  for (let i = 0; i < 5; i++) { const a = i * 1.26; b.beam(V(Math.cos(a) * 0.5, 0.06, Math.sin(a) * 0.5), V(-Math.cos(a) * 0.1, 0.22, -Math.sin(a) * 0.1), 0.1, 'bark#3a2a1c'); }
  for (let i = 0; i < 26; i++) {
    const x = rr(rnd, -0.22, 0.22), z = rr(rnd, -0.22, 0.22), h = rr(rnd, 0.25, 0.75), w = rr(rnd, 0.04, 0.1);
    b.blade(V(x - w, 0.12, z), V(x + w, 0.12, z), V(x + rr(rnd, -0.12, 0.12), 0.12 + h, z), { l: 'paint', c: i % 3 ? '#ff8a1c' : '#ffd23a', glow: 2.6 });
  }
  for (const [x, z, a] of [[-1.6, 0.5, 1.9], [1.5, 0.7, -2]]) {
    b.at(x, 0, z, a, () => {
      for (const s of [-1, 1]) {
        b.beam(V(s * 0.3, 0, -0.25), V(s * 0.3, 0.55, 0.22), 0.04, 'wood#6a4a2a');
        b.beam(V(s * 0.3, 0, 0.25), V(s * 0.3, 0.55, -0.22), 0.04, 'wood#6a4a2a');
        b.beam(V(s * 0.3, 0.45, -0.22), V(s * 0.3, 0.95, -0.34), 0.04, 'wood#6a4a2a');
        b.beam(V(s * 0.3, 0.64, -0.3), V(s * 0.3, 0.66, 0.2), 0.05, 'wood#8a6238');
      }
      b.quad(V(-0.3, 0.46, -0.2), V(0.3, 0.46, -0.2), V(0.3, 0.46, 0.2), V(-0.3, 0.46, 0.2), 'fabric#5a6a4a', { double: true });
      b.quad(V(-0.3, 0.68, -0.3), V(0.3, 0.68, -0.3), V(0.3, 0.92, -0.34), V(-0.3, 0.92, -0.34), 'fabric#5a6a4a', { double: true });
    });
  }
  b.cyl(0.2, 0, 1.5, 0.05, 0.05, 0.55, 'wood#5a3a22', { seg: 6 });
  b.cyl(0.2, 0.55, 1.5, 0.45, 0.45, 0.05, 'wood#8a6238', { seg: 14 });
  b.cyl(0.35, 0.6, 1.5, 0.06, 0.06, 0.2, { l: 'paint', c: '#ffd08a', glow: 1.8 }, { seg: 8 });
}

function serengetiAnimals(P, mats) {
  const eyeDots = (pts, r, rig) => pts.map(([x, y, z]) => rigged(new THREE.IcosahedronGeometry(r, 1).translate(x, y, z), '#0c0906', rig));
  const H = [1, 0, 0, 0];
  // blue wildebeest: humped shoulders, sloping back, long dark face, beard and curved horns
  const gnu = (cell) => {
    const body = '#9c8e7e', dark = '#453b32', leg = '#b09c80';
    const prims = [
      { a: [0, 1.0, -0.5], b: [0, 1.07, 0.25], r: [0.27, 0.36], sx: 0.72, k: 0.14, c: body },
      { a: [0, 0.98, -0.66], r: [0.24], sx: 0.85, k: 0.1, c: body },
      { a: [0, 1.27, 0.24], r: [0.23], sx: 0.55, k: 0.16, c: body },
      { a: [0, 1.2, 0.4], b: [0, 1.14, 0.84], r: [0.22, 0.13], sx: 0.55, k: 0.1, c: ['#857869', dark], rig: [[0, 0, 0, 0], [0.7, 0, 0, 0]] },
      { a: [0, 1.17, 0.92], b: [0, 0.8, 1.17], r: [0.13, 0.085], sx: 0.72, k: 0.05, c: dark, rig: [H, H] },
      { a: [0, 0.76, 1.2], r: [0.09], sx: 0.95, k: 0.03, c: '#17120f', rig: [H, H] },
      { a: [0, 1.04, 0.52], b: [0, 0.74, 0.92], r: [0.075, 0.035], sx: 0.45, k: 0.06, c: '#1d1815', rig: [[0.3, 0, 0, 0], H] },
      { a: [0, 1.47, 0.22], b: [0, 1.32, 0.76], r: [0.06, 0.055], sx: 0.4, k: 0.05, c: '#14100e', rig: [[0, 0, 0, 0], [0.7, 0, 0, 0]] },
      { a: [0, 1.12, -0.76], b: [0, 0.68, -0.9], r: [0.045, 0.03], k: 0.03, c: dark, rig: [[0, 0, 0, 0], [0, 0, 0, 0.5]] },
      { a: [0, 0.7, -0.89], b: [0, 0.38, -0.86], r: [0.06, 0.03], k: 0.03, c: '#15110f', rig: [[0, 0, 0, 0.7], [0, 0, 0, 1]] },
    ];
    legPrims(prims, { x: 0.13, c: '#75685a', low: leg, front: [[0.92, 0.32, 0.12], [0.52, 0.35, 0.045], [0.04, 0.37, 0.04]], hind: [[0.98, -0.55, 0.14], [0.54, -0.68, 0.05], [0.04, -0.57, 0.04]] });
    const extras = [];
    for (const s of [-1, 1]) {
      extras.push(horn([[s * 0.06, 1.3, 0.92], [s * 0.3, 1.27, 0.9], [s * 0.38, 1.36, 0.92], [s * 0.3, 1.5, 0.94]], 0.045, 0.008, '#4a4038'));
      extras.push(horn([[s * 0.09, 1.24, 0.86], [s * 0.2, 1.28, 0.8], [s * 0.28, 1.27, 0.78]], 0.03, 0.006, '#4a423a'));
    }
    return beast(prims, [...extras, ...eyeDots([[-0.088, 1.1, 1.01], [0.088, 1.1, 1.01]], 0.018, H)], cell);
  };
  P.mesh('gnu', gnu(0.05), mats.walk);
  P.mesh('gnuWalkOn', gnu(0.075), mats.walk); // the outer columns, twenty metres and more away
  P.mesh('gnuStand', gnu(0.05), mats.stand);
  P.mesh('gnuMid', gnu(0.095), mats.stand); // standing far enough off that 2,000 triangles are plenty
  // The herds out on the plain are a few pixels tall and hundreds strong: a simple body, head, legs,
  // tail and horns, about 350 triangles instead of the 2,000 of a full skin.
  const speck = () => {
    const ball = (rx, ry, rz, y, z, c) => rigged(new THREE.IcosahedronGeometry(1, 1).scale(rx, ry, rz).translate(0, y, z), c);
    const limb = (pts, r0, r1, c, sides = 4) => horn(pts, r0, r1, c, [0, 0, 0, 0], sides, 2);
    const geos = [
      ball(0.2, 0.3, 0.66, 1.04, -0.16, '#9c8e7e'), ball(0.15, 0.27, 0.33, 1.19, 0.22, '#8f8272'),
      limb([[0, 1.18, 0.38], [0, 1.12, 0.86], [0, 0.78, 1.18]], 0.19, 0.08, '#4b4138', 6),
      limb([[0, 1.1, -0.76], [0, 0.66, -0.9], [0, 0.4, -0.86]], 0.05, 0.035, '#2a231e', 3),
    ];
    for (const x of [-0.13, 0.13]) {
      geos.push(limb([[x, 0.95, 0.32], [x, 0.5, 0.35], [x, 0, 0.37]], 0.1, 0.038, '#8a7a67'));
      geos.push(limb([[x, 1.0, -0.55], [x, 0.54, -0.68], [x, 0, -0.57]], 0.12, 0.038, '#8a7a67'));
      geos.push(limb([[x * 0.5, 1.3, 0.92], [x * 2.8, 1.34, 0.91], [x * 2.3, 1.5, 0.93]], 0.035, 0.008, '#4a4038', 3));
    }
    const out = mergeGeometries(geos);
    geos.forEach((g) => g.dispose());
    out.computeBoundingSphere();
    out.computeBoundingBox();
    return out;
  };
  P.mesh('gnuFar', speck(), mats.stand);
  // Thomson's gazelle: fawn, white belly, the black flank stripe, ringed horns
  const gaz = () => {
    const tan = '#b07e44', white = '#e6ddc8', black = '#201812';
    const prims = [
      { a: [0, 0.63, -0.2], b: [0, 0.65, 0.18], r: [0.15, 0.155], sx: 0.75, k: 0.08, c: tan },
      { a: [0, 0.56, -0.14], b: [0, 0.57, 0.14], r: [0.115, 0.12], sx: 0.78, k: 0.04, c: white },
      { a: [0.1, 0.6, -0.17], b: [0.1, 0.59, 0.16], r: [0.04], k: 0.012, c: black },
      { a: [-0.1, 0.6, -0.17], b: [-0.1, 0.59, 0.16], r: [0.04], k: 0.012, c: black },
      { a: [0, 0.62, -0.3], r: [0.11], sx: 0.8, k: 0.04, c: white },
      { a: [0, 0.71, 0.22], b: [0, 0.93, 0.37], r: [0.075, 0.045], sx: 0.75, k: 0.06, c: tan, rig: [[0, 0, 0, 0], H] },
      { a: [0, 0.96, 0.41], b: [0, 0.87, 0.55], r: [0.058, 0.032], k: 0.025, c: tan, rig: [H, H] },
      { a: [0, 0.855, 0.565], r: [0.03], k: 0.012, c: black, rig: [H, H] },
      { a: [0, 0.68, -0.34], b: [0, 0.52, -0.38], r: [0.025, 0.02], k: 0.015, c: black, rig: [[0, 0, 0, 0.6], [0, 0, 0, 1]] },
    ];
    legPrims(prims, { x: 0.075, c: tan, low: '#c09a64', front: [[0.58, 0.18, 0.055], [0.32, 0.19, 0.022], [0.02, 0.21, 0.018]], hind: [[0.62, -0.2, 0.07], [0.37, -0.15, 0.026], [0.19, -0.27, 0.018], [0.02, -0.22, 0.018]] });
    const extras = [];
    for (const s of [-1, 1]) {
      extras.push(horn([[s * 0.03, 1.0, 0.41], [s * 0.05, 1.14, 0.36], [s * 0.055, 1.28, 0.37]], 0.015, 0.003, '#2a2018'));
      extras.push(horn([[s * 0.04, 0.98, 0.39], [s * 0.1, 1.03, 0.35], [s * 0.13, 1.07, 0.33]], 0.022, 0.004, tan));
    }
    return beast(prims, [...extras, ...eyeDots([[-0.048, 0.95, 0.46], [0.048, 0.95, 0.46]], 0.012, H)], 0.027);
  };
  P.mesh('gazelle', gaz(), mats.stand);
  // lions
  const tawny = '#b98e54', pale = '#d9c093', maneC = '#6e4420';
  const lionHead = (prims, y, z, male) => {
    prims.push(
      { a: [0, y, z], r: [0.155], sx: 0.95, k: 0.05, c: tawny, rig: H },
      { a: [0, y - 0.065, z + 0.13], r: [0.085], sx: 1.15, k: 0.04, c: pale, rig: H },
      { a: [0, y - 0.015, z + 0.19], r: [0.038], sx: 1.2, k: 0.02, c: '#8a5c48', rig: H },
      { a: [0, y - 0.13, z + 0.1], r: [0.055], k: 0.03, c: pale, rig: H },
      { a: [0.1, y + 0.14, z - 0.04], r: [0.052], k: 0.02, c: tawny, rig: H },
      { a: [-0.1, y + 0.14, z - 0.04], r: [0.052], k: 0.02, c: tawny, rig: H },
    );
    if (male) prims.push(
      { a: [0, y - 0.02, z - 0.15], r: [0.27], sx: 0.95, k: 0.06, c: '#8a5a2a', rig: [0.8, 0, 0, 0] },
      { a: [0, y - 0.2, z - 0.14], b: [0, y - 0.34, z - 0.2], r: [0.23, 0.18], sx: 0.85, k: 0.06, c: maneC, rig: [0.4, 0, 0, 0] },
    );
    return eyeDots([[-0.072, y + 0.035, z + 0.135], [0.072, y + 0.035, z + 0.135]], 0.017, H);
  };
  const lionLie = (male) => {
    const prims = [
      { a: [0, 0.34, -0.48], b: [0, 0.45, 0.28], r: [0.26, 0.29], sx: 0.82, k: 0.14, c: tawny },
      { a: [0, 0.5, 0.42], r: [0.25], sx: 0.8, k: 0.1, c: tawny },
      { a: [0, 0.56, 0.48], b: [0, 0.86, 0.66], r: [0.19, 0.14], sx: 0.85, k: 0.08, c: tawny, rig: [[0, 0, 0, 0], H] },
    ];
    for (const s of [-1, 1]) {
      prims.push(
        { a: [s * 0.22, 0.3, -0.45], b: [s * 0.3, 0.14, -0.06], r: [0.18, 0.09], k: 0.06, c: tawny },
        { a: [s * 0.3, 0.065, -0.06], b: [s * 0.3, 0.055, 0.22], r: [0.065, 0.055], k: 0.03, c: tawny },
        { a: [s * 0.17, 0.36, 0.45], b: [s * 0.18, 0.1, 0.56], r: [0.12, 0.075], k: 0.05, c: tawny },
        { a: [s * 0.18, 0.07, 0.56], b: [s * 0.18, 0.06, 0.98], r: [0.07, 0.065], k: 0.03, c: tawny },
      );
    }
    prims.push(
      { a: [0, 0.3, -0.72], b: [0.22, 0.07, -0.93], r: [0.045, 0.035], k: 0.03, c: tawny },
      { a: [0.22, 0.07, -0.93], b: [0.55, 0.055, -0.66], r: [0.035, 0.03], k: 0.02, c: tawny },
      { a: [0.55, 0.06, -0.66], b: [0.66, 0.06, -0.55], r: [0.05, 0.03], k: 0.02, c: '#3a2414' },
    );
    const eyes = lionHead(prims, 0.93, 0.75, male);
    return beast(prims, eyes, 0.032);
  };
  P.mesh('lionM', lionLie(true), mats.stand);
  P.mesh('lionF', lionLie(false), mats.stand);
  const lionWalk = (cell, male) => {
    const prims = [
      { a: [0, 0.76, -0.42], b: [0, 0.8, 0.3], r: [0.215, 0.245], sx: 0.75, k: 0.12, c: tawny },
      { a: [0, 0.86, 0.34], b: [0, 1.0, 0.66], r: [0.19, 0.13], sx: 0.8, k: 0.08, c: tawny, rig: [[0, 0, 0, 0], H] },
      { a: [0, 0.82, -0.68], b: [0, 0.5, -0.94], r: [0.04, 0.028], k: 0.03, c: tawny, rig: [[0, 0, 0, 0], [0, 0, 0, 0.6]] },
      { a: [0, 0.5, -0.94], b: [0, 0.42, -1.14], r: [0.028, 0.045], k: 0.02, c: '#3a2414', rig: [[0, 0, 0, 0.6], [0, 0, 0, 1]] },
    ];
    legPrims(prims, { x: 0.15, c: tawny, front: [[0.74, 0.34, 0.12], [0.4, 0.36, 0.062], [0.05, 0.4, 0.06]], hind: [[0.76, -0.48, 0.15], [0.45, -0.37, 0.065], [0.2, -0.56, 0.045], [0.05, -0.5, 0.055]] });
    const eyes = lionHead(prims, 1.04, 0.76, male);
    return beast(prims, eyes, cell);
  };
  P.mesh('lioness', lionWalk(0.032, false), mats.walk);
  P.mesh('leopard', lionLie(false), mats.spots);
  // hippo: all back, ears, eyes and nostrils above the river
  const hippo = () => {
    const skinC = '#705a58', pink = '#a8766e';
    const prims = [
      { a: [0, 0.74, -0.68], b: [0, 0.8, 0.42], r: [0.64, 0.66], sx: 0.96, k: 0.2, c: skinC },
      { a: [0, 0.82, 0.8], b: [0, 0.8, 1.16], r: [0.46, 0.35], sx: 0.9, k: 0.12, c: skinC },
      { a: [0, 0.9, 1.2], b: [0, 0.74, 1.72], r: [0.27, 0.23], sx: 0.95, k: 0.1, c: skinC },
      { a: [0, 0.72, 1.86], r: [0.28], sx: 1.25, k: 0.1, c: ['#8a6660', pink] },
      { a: [0.21, 1.1, 1.24], r: [0.085], k: 0.05, c: skinC }, { a: [-0.21, 1.1, 1.24], r: [0.085], k: 0.05, c: skinC },
      { a: [0.24, 1.14, 1.0], b: [0.3, 1.27, 0.97], r: [0.055, 0.042], k: 0.03, c: pink }, { a: [-0.24, 1.14, 1.0], b: [-0.3, 1.27, 0.97], r: [0.055, 0.042], k: 0.03, c: pink },
      { a: [0.15, 0.97, 1.95], r: [0.065], k: 0.03, c: skinC }, { a: [-0.15, 0.97, 1.95], r: [0.065], k: 0.03, c: skinC },
      { a: [0, 0.8, -1.3], b: [0, 0.55, -1.4], r: [0.08, 0.04], k: 0.03, c: skinC },
    ];
    legPrims(prims, { x: 0.4, c: skinC, front: [[0.55, 0.4, 0.21], [0.02, 0.42, 0.16]], hind: [[0.55, -0.66, 0.24], [0.02, -0.66, 0.17]] });
    return beast(prims, eyeDots([[-0.24, 1.13, 1.31], [0.24, 1.13, 1.31]], 0.028, [0, 0, 0, 0]), 0.05);
  };
  P.mesh('hippo', hippo(), mats.wet);
  // Nile crocodile hauled out on the sand
  const croc = () => {
    const back = '#5a5a3c', belly = '#a89c6c';
    const prims = [
      { a: [0, 0.2, -0.5], b: [0, 0.22, 0.45], r: [0.19, 0.2], sx: 1.4, k: 0.12, c: back },
      { a: [0, 0.14, -0.45], b: [0, 0.15, 0.4], r: [0.13, 0.14], sx: 1.45, k: 0.08, c: belly },
      { a: [0, 0.2, 0.66], r: [0.15], sx: 1.2, k: 0.08, c: back },
      { a: [0, 0.19, 0.8], b: [0, 0.13, 1.48], r: [0.12, 0.055], sx: 1.3, k: 0.05, c: back },
      { a: [0, 0.075, 0.82], b: [0, 0.06, 1.4], r: [0.07, 0.04], sx: 1.3, k: 0.02, c: belly },
      { a: [0.085, 0.29, 0.86], r: [0.045], k: 0.02, c: back }, { a: [-0.085, 0.29, 0.86], r: [0.045], k: 0.02, c: back },
      { a: [0, 0.18, 1.48], r: [0.045], k: 0.02, c: back },
      { a: [0, 0.2, -0.6], b: [0.12, 0.14, -1.35], r: [0.18, 0.09], sx: 0.9, k: 0.08, c: back },
      { a: [0.12, 0.14, -1.35], b: [0.45, 0.07, -2.05], r: [0.09, 0.025], sx: 0.75, k: 0.04, c: back },
    ];
    for (const s of [-1, 1]) for (const z of [0.36, -0.42]) {
      prims.push({ a: [s * 0.2, 0.17, z], b: [s * 0.42, 0.09, z + 0.02], r: [0.085, 0.06], k: 0.04, c: back }, { a: [s * 0.42, 0.09, z + 0.02], b: [s * 0.46, 0.025, z + 0.16], r: [0.055, 0.03], k: 0.02, c: back });
    }
    const scutes = [];
    for (let i = 0; i < 26; i++) {
      const z = 0.5 - i * 0.075, t = clamp01((-0.55 - z) / 1.4), x = lerp(0, 0.3, t * t);
      for (const s of [-1, 1]) scutes.push(rigged(new THREE.ConeGeometry(0.028, 0.06, 4).translate(x + s * 0.05 * (1 - t), lerp(0.42, 0.14, t), z), '#3c3c28'));
    }
    return beast(prims, [...scutes, ...eyeDots([[-0.1, 0.32, 0.9], [0.1, 0.32, 0.9]], 0.016, [0, 0, 0, 0])], 0.037);
  };
  P.mesh('croc', croc(), mats.wet);
  // Masai ostrich cock
  const ostrich = () => {
    const black = '#17130f', pink = '#b88c80', white = '#e6e0d2';
    const prims = [
      { a: [0, 1.14, -0.18], b: [0, 1.2, 0.2], r: [0.3, 0.27], sx: 0.8, k: 0.12, c: black },
      { a: [0, 1.22, -0.46], r: [0.16], k: 0.1, c: white },
      { a: [0.24, 1.06, -0.14], b: [0.2, 1.0, -0.42], r: [0.09, 0.05], k: 0.04, c: white }, { a: [-0.24, 1.06, -0.14], b: [-0.2, 1.0, -0.42], r: [0.09, 0.05], k: 0.04, c: white },
      { a: [0, 1.28, 0.34], b: [0, 1.72, 0.56], r: [0.085, 0.045], k: 0.06, c: [black, pink], rig: [[0, 0, 0, 0], [0.5, 0, 0, 0]] },
      { a: [0, 1.72, 0.56], b: [0, 2.2, 0.49], r: [0.045, 0.038], k: 0.03, c: pink, rig: [[0.5, 0, 0, 0], H] },
      { a: [0, 2.25, 0.52], r: [0.065], k: 0.025, c: pink, rig: H },
      { a: [0, 2.22, 0.58], b: [0, 2.19, 0.66], r: [0.032, 0.012], k: 0.015, c: '#c89878', rig: H },
    ];
    for (const s of [-1, 1]) {
      const id = s < 0 ? 1 : 2;
      prims.push(
        { a: [s * 0.12, 1.05, 0.0], b: [s * 0.14, 0.72, 0.08], r: [0.13, 0.065], k: 0.05, c: pink },
        { a: [s * 0.14, 0.72, 0.08], b: [s * 0.13, 0.42, -0.08], r: [0.05, 0.034], k: 0.02, c: pink, rig: [[0, id, 0, 0], [0, id, 0.5, 0]] },
        { a: [s * 0.13, 0.42, -0.08], b: [s * 0.13, 0.05, 0.02], r: [0.033, 0.028], k: 0.02, c: pink, rig: [[0, id, 0.5, 0], [0, id, 1, 0]] },
        { a: [s * 0.13, 0.035, 0.0], b: [s * 0.13, 0.03, 0.17], r: [0.032, 0.018], k: 0.015, c: '#8a6a60', rig: [[0, id, 1, 0], [0, id, 1, 0]] },
      );
    }
    return beast(prims, eyeDots([[-0.052, 2.27, 0.55], [0.052, 2.27, 0.55]], 0.016, H), 0.028);
  };
  P.mesh('ostrich', ostrich(), mats.walk);
  const vulture = () => {
    const brown = '#4a3a2c', paleB = '#8c7a60';
    const prims = [
      { a: [0, 0.34, -0.06], b: [0, 0.46, 0.08], r: [0.14, 0.15], sx: 0.85, k: 0.07, c: brown },
      { a: [0.11, 0.4, -0.06], b: [0.06, 0.18, -0.34], r: [0.085, 0.03], sx: 0.7, k: 0.03, c: '#2e241c' }, { a: [-0.11, 0.4, -0.06], b: [-0.06, 0.18, -0.34], r: [0.085, 0.03], sx: 0.7, k: 0.03, c: '#2e241c' },
      { a: [0, 0.52, 0.13], r: [0.085], k: 0.04, c: paleB },
      { a: [0, 0.54, 0.16], b: [0, 0.64, 0.24], r: [0.042, 0.035], k: 0.02, c: '#b89a8c', rig: [[0, 0, 0, 0], H] },
      { a: [0, 0.66, 0.27], r: [0.048], k: 0.015, c: '#c4a494', rig: H },
      { a: [0, 0.65, 0.31], b: [0, 0.6, 0.36], r: [0.025, 0.01], k: 0.01, c: '#3a3028', rig: H },
      { a: [0.055, 0.24, 0.02], b: [0.06, 0.02, 0.04], r: [0.035, 0.018], k: 0.02, c: '#8a7a68' }, { a: [-0.055, 0.24, 0.02], b: [-0.06, 0.02, 0.04], r: [0.035, 0.018], k: 0.02, c: '#8a7a68' },
    ];
    return beast(prims, eyeDots([[-0.038, 0.68, 0.29], [0.038, 0.68, 0.29]], 0.009, H), 0.018);
  };
  P.mesh('vulture', vulture(), mats.stand);
  const mongoose = () => {
    const fur = '#6a5440';
    const prims = [
      { a: [0, 0.08, -0.02], b: [0, 0.25, 0.01], r: [0.06, 0.045], k: 0.03, c: fur },
      { a: [0, 0.31, 0.03], r: [0.042], k: 0.02, c: fur, rig: H },
      { a: [0, 0.3, 0.06], b: [0, 0.29, 0.1], r: [0.022, 0.012], k: 0.01, c: '#3a2c20', rig: H },
      { a: [0, 0.06, -0.05], b: [0.04, 0.015, -0.24], r: [0.028, 0.012], k: 0.015, c: fur },
      { a: [0.04, 0.2, 0.05], b: [0.035, 0.13, 0.08], r: [0.016, 0.012], k: 0.01, c: fur }, { a: [-0.04, 0.2, 0.05], b: [-0.035, 0.13, 0.08], r: [0.016, 0.012], k: 0.01, c: fur },
    ];
    return beast(prims, eyeDots([[-0.024, 0.325, 0.065], [0.024, 0.325, 0.065]], 0.007, H), 0.01);
  };
  P.mesh('mongoose', mongoose(), mats.stand);
}

async function serengetiInit(assets, kit) {
  const P = partsFor(kit, 'sv'), parts = P.parts;
  const spots = `
      vec2 q = vec2(vObj.z * 17. + wNoise(vObj * 9.) * 1.2, (vObj.y + abs(vObj.x)) * 17.);
      vec2 c = fract(q) - .5 + (vec2(wHash(vec3(floor(q), 1.)), wHash(vec3(floor(q), 2.))) - .5) * .35;
      float ring = smoothstep(.16, .22, length(c)) * (1. - smoothstep(.3, .38, length(c)));
      diffuseColor.rgb = mix(diffuseColor.rgb * vec3(1.05, .95, .8), vec3(.012, .007, .003), ring * step(.25, wNoise(vObj * 40.)));`;
  const mats = {
    walk: coat('walk', { walk: 4.4 }), stand: coat('stand'), spots: coat('spots', { pattern: spots }), wet: coat('wet', { roughness: 0.45 }),
  };
  serengetiAnimals(P, mats);
  await kit.breathe();

  const granite = rockMat({ key: 'granite', bed: 0.06, grain: 0.55, streak: 0.4, streakScale: [1.1, 0.14, 1.1], lichen: [0.3, 0.17, 0.06], scale: 3.4 });
  for (let i = 0; i < 3; i++) P.mesh(`rock${i}`, boulder(3 + i * 7, 1, 0.8, 1, { colour: ['#958a7c', '#8a8278', '#a09280'][i], rough: 0.17 }), granite);
  const slab = boulder(31, 1, 0.85, 1, { colour: '#998d7e', rough: 0.14 });
  const sp = slab.attributes.position;
  for (let i = 0; i < sp.count; i++) if (sp.getY(i) > 0.5) sp.setY(i, 0.5 + (sp.getY(i) - 0.5) * 0.18);
  slab.computeVertexNormals();
  P.mesh('slab', slab, granite);
  P.mesh('pebble', boulder(57, 1, 0.7, 1, { detail: 2, colour: '#8a7f70', rough: 0.25 }), granite, { detail: true });

  // the red earth towers of termites
  const soil = solid({ key: 'ao-mound', roughness: 1, colour: 'diffuseColor.rgb *= .7 + .4 * wNoise(vObj * 9.) + .3 * wNoise(vObj * 34.) * wFine(.05);' });
  const mound = (seed) => {
    const r = rng(seed), c = '#9a5c38';
    const prims = [{ a: [0, -0.1, 0], b: [0, 0.9, 0], r: [0.85, 0.34], k: 0.2, c }];
    for (let i = 0; i < 4; i++) {
      const x = rr(r, -0.4, 0.4), z = rr(r, -0.4, 0.4);
      prims.push({ a: [x, 0.3, z], b: [x * 1.25, rr(r, 1.1, 2.4), z * 1.25], r: [0.28, 0.07], k: 0.12, c });
    }
    return skin(prims, 0.11);
  };
  P.mesh('mound', mound(4), soil);

  P.forest('acacia', { species: 'acacia', h: 8, w: 1.15 });
  P.forest('acacia2', { species: 'acacia', h: 5.5, w: 1.05, tint: '#e8e4c0' });
  P.forest('fever', { species: 'acacia', h: 11, w: 0.85, tint: '#e2f0a0' });
  P.forest('fig', { species: 'broad', h: 6, w: 1.25, tint: '#b8c890' });
  P.forest('sausage', { species: 'broad', h: 10, w: 1.1, tint: '#c8d098' });
  P.forest('thorn', { species: 'bush', h: 1.7, tint: '#c4b888' });
  P.tuft('grass', { clump: 'tussock', h: 0.55, w: 1, tint: '#ecd08c' });
  P.tuft('tall', { clump: 'tussock', h: 0.95, w: 0.95, tint: '#dcba72' });
  P.tuft('reed', { clump: 'rice', h: 1.5, w: 0.6, tint: '#b8c470' });

  const board = boardMaker(kit);
  const gateSign = board(['SERENGETI', 'KARIBU · NATIONAL PARK'], { w: 3.2, h: 1.3, bg: '#4a3420', fg: '#f2e2bc', lit: 0.08 });
  P.add('safari', (b) => safariCar(b, kit.rng(3)));
  P.lod('boma', (b) => bomaHouse(b, kit.rng(5)), (b) => prism(b, [[-1.5, -0.3], [-1.45, 1.2], [0, 1.8], [1.45, 1.2], [1.5, -0.3]], -2.3, 2.3, 'plaster#7c5e46'));
  P.add('fence', (b) => thornFence(b, kit.rng(9)));
  P.add('shuka', (b) => shukaLine(b, kit.rng(11)));
  P.add('gate', (b) => parkGate(b, gateSign, kit.rng(13)));
  P.add('boom', (b) => barrier(b));
  P.add('dead', (b) => deadTree(b, kit.rng(17)));
  P.add('tent', (b) => safariTent(b));
  P.add('camp', (b) => campSet(b, kit.rng(19)));
  P.add('branch', (b) => {
    // the low limb of a sausage tree with its hanging fruit, where a leopard lies
    tube(b, [V(0, -0.2, 0), V(0.1, 1.8, 0), V(0, 3.0, 0)], 0.42, 0.3, 'bark#8a7a66', 9);
    tube(b, [V(0, 2.5, 0), V(1.4, 3.05, 0.1), V(3.3, 3.1, 0.2)], 0.24, 0.13, 'bark#8a7a66', 8);
    tube(b, [V(0, 3.0, 0), V(-0.9, 4.6, 0.3), V(-1.4, 5.8, 0.2)], 0.2, 0.08, 'bark#8a7a66', 6);
    tube(b, [V(0, 3.0, 0), V(0.6, 4.8, -0.4), V(1.5, 5.9, -0.6)], 0.2, 0.08, 'bark#8a7a66', 6);
    for (const [x, y] of [[0.9, 2.8], [2.1, 2.95], [2.9, 2.96], [-0.5, 3.9]]) {
      b.beam(V(x, y, 0.28), V(x, y - 0.6, 0.3), 0.012, 'wood#5a4a30');
      limb(b, V(x, y - 0.55, 0.3), V(x, y - 1.05, 0.3), 0.075, 0.09, 'bark#a8906a', 7);
    }
  });
  await kit.breathe();

  const top = (name) => parts[`sv_${name}`].geometry.boundingBox.max.y;
  // a kopje: a knot of huge rounded boulders with figs in the cracks; returns the flat tops
  const kopje = (f, s0, d0, size, seed) => {
    const r = rng(seed), tops = [];
    const side = Math.sign(d0);
    const at = (ds, dd, name, sx, sy, sz, lift = 0) => {
      const s = s0 + ds * size, d = d0 + dd * size * side, y = f.groundY(s, d) + lift * size;
      f.put(`sv_${name}`, s, d, { y, rot: r() * TAU, scale: [sx * size, sy * size, sz * size] });
      return { s, d, y: y + sy * size * top(name) };
    };
    tops.push(at(0, 0, 'slab', 6.5, 5.6, 6, 0));
    tops.push(at(-7.5, -1.5, 'slab', 4.2, 3.4, 4.5));
    at(6, 1.5, 'rock0', 4.6, 5.8, 4);
    at(8.5, -2.5, 'rock1', 3, 3, 3.4);
    at(-2, 5, 'rock2', 5, 4.2, 4.4);
    at(3, -5.5, 'rock1', 2.6, 2.2, 2.4);
    at(-11, 2, 'rock0', 2.4, 2.6, 2.2);
    at(10, 4, 'rock2', 2.2, 1.8, 2);
    for (let i = 0; i < 12; i++) at(rr(r, -14, 14), rr(r, -8, 7), `rock${i % 3}`, rr(r, 0.5, 1.4), rr(r, 0.5, 1.2), rr(r, 0.5, 1.4));
    f.put('sv_fig', s0 + 4 * size, d0 + 5 * size * side, { y: f.groundY(s0, d0), scale: size * 1.3 });
    f.put('sv_fig', s0 - 5 * size, d0 + 2 * size * side, { y: f.groundY(s0, d0) + 2.5 * size, scale: size * 0.7 });
    for (let i = 0; i < 16; i++) {
      const s = s0 + rr(r, -15, 15) * size, d = d0 + rr(r, -9, 9) * size * side;
      f.put('sv_thorn', s, d, { y: f.groundY(s, d) - 0.2, rot: r() * TAU, scale: rr(r, 0.6, 1.4) });
    }
    return tops;
  };

  const herdList = (f, s0, s1, d0, d1, n, rot, scale = [0.88, 1.08]) => Array.from({ length: n }, () => ({
    s: rr(f.rnd, s0, s1), d: rr(f.rnd, d0, d1), rot: rot + rr(f.rnd, -0.14, 0.14), scale: rr(f.rnd, ...scale), phase: rr(f.rnd, -6, 6),
  }));
  const still = (f, name, s, d, o = {}) => f.put(`sv_${name}`, s, d, { rot: f.rnd() * TAU, ...o });

  const events = {
    boma: (f, q) => {
      // houses in a ring behind the thorn fence, the cattle gate towards the road
      const side = q.side, cs = f.at + 20, cd = side * 31, R = 17;
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * TAU + 0.45, s = cs + Math.cos(a) * 10, d = cd + Math.sin(a) * 10;
        f.put('sv_boma', s, d, { rot: Math.atan2(-(Math.sin(a)), Math.cos(a)), scale: rr(f.rnd, 0.85, 1.05) });
      }
      for (let i = 0; i < 34; i++) {
        const a = (i / 34) * TAU, s = cs + Math.cos(a) * R, d = cd + Math.sin(a) * R;
        if (Math.sin(a) * side < -0.93) continue;
        f.put('sv_fence', s, d, { rot: a + Math.PI, scale: [1, rr(f.rnd, 0.85, 1.25), 1] });
      }
      f.put('sv_shuka', f.at - 2, side * 11.5, { face: 'road' });
      f.put('sv_acacia', f.at + 48, side * 24, { scale: 0.95 });
    },
    gate: (f) => {
      f.put('sv_gate', f.at + 12, -13, { face: 'road' });
      f.put('sv_boom', f.at + 2, -(f.half + 0.7), { face: 'driver' });
      f.put('sv_boom', f.at + 2, f.half + 0.7, { face: 'driver' });
      f.put('sv_safari', f.at + 26, -7.6, { face: 'along' });
      // Naabi: a granite hill behind the post
      kopje(f, f.at + 60, -38, 1.35, 91);
      kopje(f, f.at + 30, -62, 1.8, 92);
      f.put('sv_acacia', f.at - 8, -15);
      f.put('sv_acacia2', f.at + 34, 13);
    },
    migration: (f, q) => {
      const side = q.side, near = q.near ?? 11;
      const nearList = herdList(f, f.at - 25, f.at + 85, side * near, side * (near + 26), q.count ?? 46, 0);
      // columns heading the same way, nose to tail
      for (let i = 0; i < nearList.length; i++) { const lane = i % 4; nearList[i].d = side * (near + lane * 6 + rr(f.rnd, -1.6, 1.6)); }
      for (let i = 0; i < 70; i++) {
        const s = f.at + rr(f.rnd, -60, 130), out = rr(f.rnd, near + 28, near + 120);
        still(f, out < 62 ? 'gnuStand' : 'gnuMid', s, side * out, { rot: rr(f.rnd, -0.4, 0.4), scale: rr(f.rnd, 0.85, 1.05) });
      }
      const inner = column(f, parts, 'sv_gnu', nearList.filter((a, i) => i % 4 < 2), { speed: 1.25, loop: 90 });
      const outer = column(f, parts, 'sv_gnuWalkOn', nearList.filter((a, i) => i % 4 >= 2), { speed: 1.25, loop: 90 });
      return { update: (frame) => { inner.update(frame); outer.update(frame); } };
    },
    gazelle: (f, q) => {
      for (let i = 0; i < 24; i++) still(f, 'gazelle', f.at + rr(f.rnd, -10, 40), q.side * rr(f.rnd, 7.5, 30), { rot: rr(f.rnd, -1.2, 1.2) + (i % 3 ? 0 : 3), scale: rr(f.rnd, 0.8, 1.1) });
    },
    ostrich: (f, q) => {
      const list = [0, 1, 2].map((i) => ({ s: f.at + i * 9, d: q.side * (12 + i * 5), rot: rr(f.rnd, -0.6, 0.6), scale: i ? 0.93 : 1.05, phase: i * 7 }));
      return column(f, parts, 'sv_ostrich', list, { speed: 1.0, loop: 40 });
    },
    mongoose: (f, q) => {
      const d = q.side * 9.5, y = f.groundY(f.at, d);
      f.put('sv_mound', f.at, d, { y: y - 0.1, scale: 1.25 });
      for (const [ds, dd, h] of [[0.3, 0.3, 1.5], [-0.8, -0.5, 0.65], [0.9, -0.9, 0.35], [-1.6, 0.4, 0], [1.5, 0.6, 0]]) {
        f.put('sv_mongoose', f.at + ds, d + dd * q.side, { y: y + h - 0.02, rot: Math.PI / 2 * -q.side + rr(f.rnd, -0.8, 0.8), scale: 1.2 });
      }
      for (let i = 0; i < 4; i++) f.put('sv_mound', f.at + rr(f.rnd, 14, 50), q.side * rr(f.rnd, 14, 40), { scale: rr(f.rnd, 0.6, 1.2), rot: f.rnd() * 6 });
    },
    pride: (f, q) => {
      // a pride lying up in the shade of one great acacia, the safari cars drawn up to watch
      const side = q.side, d = side * 14;
      f.put('sv_acacia', f.at + 8, side * 17, { scale: 1.35 });
      const spots2 = [['lionM', 4, 13.4, -1.3], ['lionF', 8, 12, -1.9], ['lionF', 10.5, 13, -0.6], ['lionF', 6, 16, 2.5], ['lionF', 12, 15, -2.4]];
      for (const [n, ds, dd, turn] of spots2) f.put(`sv_${n}`, f.at + ds, side * dd, { rot: turn * side, scale: 1.05 });
      f.put('sv_safari', f.at - 9, side * 7.2, { rot: -side * 0.5 });
      f.put('sv_safari', f.at + 24, side * 7.8, { rot: Math.PI + side * 0.6 });
    },
    vulture: (f, q) => {
      const d = q.side * 12, y = f.groundY(f.at, d);
      f.put('sv_dead', f.at, d, { y, scale: 1.2 });
      for (const [x, h, z] of [[1.6, 4.9, 0.4], [-1.5, 5.2, -0.2], [0.3, 3.85, 0.1], [-0.5, 5.6, 1.2], [0.9, 5.4, -1.2]]) {
        f.put('sv_vulture', f.at - z, d + x, { y: y + h, rot: rr(f.rnd, -3, 3), scale: 1.1 });
      }
      for (let i = 0; i < 3; i++) still(f, 'vulture', f.at + 5 + i * 1.3, d - q.side * (2 + i), { scale: 1.1 });
    },
    lionwalk: (f) => {
      const list = [0, 1, 2].map((i) => ({ s: f.at + 8 + i * 4.5, d: 6.2 + i * 1.1, rot: 0, scale: 1.02 - i * 0.08, phase: i * 1.7 }));
      return column(f, parts, 'sv_lioness', list, { speed: 0.9, loop: 46 });
    },
    hippo: (f, q) => {
      // a pod wallowing: backs and ears just above the water
      const list = [];
      for (let i = 0; i < (q.count ?? 9); i++) {
        const s = f.at + rr(f.rnd, -6, 34), d = svMid(s) + rr(f.rnd, -0.6, 0.6) * svHalf(s);
        const deep = i % 4 === 0 ? 0.62 : rr(f.rnd, 0.76, 0.94);
        list.push({ part: 'sv_hippo', s, d, y: f.level - deep, rot: f.rnd() * TAU, scale: rr(f.rnd, 0.75, 1.1), step: bob(0.05, 0.5, i * 2) });
      }
      const out = svMid(f.at + 40) - svHalf(f.at + 40) - 2.5;
      f.put('sv_hippo', f.at + 40, out, { y: f.groundY(f.at + 40, out) - 0.15, rot: 2.4 });
      return movers(f, parts, list);
    },
    croc: (f) => {
      for (let i = 0; i < 4; i++) {
        const s = f.at + i * 7 + rr(f.rnd, -2, 2);
        let d = 8;
        while (d < svMid(s) && f.groundY(s, d) > f.level + 0.35) d += 0.5;
        f.put('sv_croc', s, d - 0.8, { y: Math.max(f.level - 0.02, f.groundY(s, d - 0.8) - 0.04), rot: rr(f.rnd, -0.5, 0.5) + (i % 2 ? Math.PI : -1.2), scale: rr(f.rnd, 1.1, 1.6) });
      }
      for (let i = 0; i < 6; i++) { const s = f.at + rr(f.rnd, 0, 30); f.put('sv_pebble', s, svMid(s) - svHalf(s) - rr(f.rnd, 0.5, 3), { scale: rr(f.rnd, 0.3, 0.9), rot: f.rnd() * 6 }); }
    },
    leopard: (f, q) => {
      const d = q.side * 11, y = f.groundY(f.at, d), rot = q.side > 0 ? Math.PI : 0;
      f.put('sv_branch', f.at, d, { y, rot });
      f.put('sv_leopard', f.at, d + (q.side > 0 ? -2.1 : 2.1), { y: y + 3.14, rot: Math.PI / 2, scale: 0.82 });
      f.put('sv_sausage', f.at + 1.5, d + q.side * 1.5, { y: y + 1.2, scale: 0.9 });
    },
    kopje: (f, q) => {
      const tops = kopje(f, f.at + 14, q.side * q.d, q.size ?? 1, 40 + f.at);
      const face = -q.side * Math.PI / 2;
      f.put('sv_lionM', tops[0].s - 1, tops[0].d, { y: tops[0].y - 0.12, rot: face + 0.5, scale: 1.45 });
      f.put('sv_lionF', tops[0].s + 3, tops[0].d + q.side, { y: tops[0].y - 0.2, rot: face - 0.7, scale: 1.25 });
      f.put('sv_lionF', tops[1].s, tops[1].d, { y: tops[1].y - 0.12, rot: face + 2.2, scale: 1.25 });
    },
    camp: (f, q) => {
      const side = q.side, fire = [];
      for (const [ds, dd] of [[0, 19], [13, 23], [27, 18]]) f.put('sv_tent', f.at + ds, side * dd, { face: 'road', rot: rr(f.rnd, -0.3, 0.3) });
      f.put('sv_camp', f.at + 8, side * 12.5, { face: 'road' });
      f.put('sv_camp', f.at + 30, side * 11, { face: 'road', rot: 0.6 });
      for (const [ds, dd] of [[8, 12.5], [30, 11]]) fire.push(smoke(f, f.at + ds, side * dd, f.groundY(f.at + ds, side * dd) + 0.7, { count: 22, size: [0.2, 2.4] }));
      f.put('sv_safari', f.at - 8, side * 10, { face: 'along', rot: 0.4 });
      f.put('sv_acacia', f.at + 20, side * 29, { scale: 1.1 });
      f.put('sv_acacia2', f.at - 14, side * 16);
      return { update: ({ t }) => fire.forEach((p) => p.set(t)) };
    },
  };

  const populate = (f) => {
    const id = f.segmentAt(f.s0 + 40).id;
    if (id === 'river') {
      // reeds crowding both banks, yellow fever trees leaning over them, sandbars of pale stones
      for (let i = 0; i < 46; i++) {
        const s = f.s0 + f.rnd() * 80, bank = i % 2 ? 1 : -1, d = svMid(s) + bank * (svHalf(s) + rr(f.rnd, -0.6, 2.4));
        if (f.free(s, d, 0.6)) f.put('sv_reed', s, d, { y: Math.max(f.level - 0.1, f.groundY(s, d) - 0.1), rot: f.rnd() * 6, scale: rr(f.rnd, 0.8, 1.35) });
      }
      for (let i = 0; i < 7; i++) {
        const s = f.s0 + f.rnd() * 80, bank = i % 3 ? 1 : -1, d = svMid(s) + bank * (svHalf(s) + rr(f.rnd, 3.5, 9));
        if (f.free(s, d, 2)) f.put(`sv_${i % 2 ? 'rock' : 'pebble'}${i % 2 ? '1' : ''}`, s, d, { y: f.groundY(s, d) - 0.2, rot: f.rnd() * 6, scale: rr(f.rnd, 0.25, 0.8) });
      }
    }
    // scattered stones and termite towers on the plains
    for (let i = 0; i < 9; i++) {
      const side = f.rnd() < 0.5 ? -1 : 1, s = f.s0 + f.rnd() * 80, d = side * (f.half + 1 + f.rnd() * f.rnd() * 25);
      if (f.free(s, d, 0.5) && f.groundY(s, d) > f.level + 0.4) f.put('sv_pebble', s, d, { scale: 0.08 + f.rnd() * f.rnd() * 0.45, rot: f.rnd() * 6 });
    }
    if (id !== 'river' && id !== 'maasai' && f.rnd() < 0.45) {
      const s = f.s0 + f.rnd() * 80, d = (f.rnd() < 0.5 ? -1 : 1) * rr(f.rnd, 16, 70);
      if (f.free(s, d, 3)) f.put('sv_mound', s, d, { scale: rr(f.rnd, 0.5, 1.1), rot: f.rnd() * 6 });
    }
    // the herds that fill the plains to the horizon
    if (id === 'plains' || id === 'camp') {
      for (let h = 0; h < 3; h++) {
        const s = f.s0 + f.rnd() * 80, d = (f.rnd() < 0.5 ? -1 : 1) * rr(f.rnd, 70, 210), rot = rr(f.rnd, -0.5, 0.5);
        for (let i = 0; i < 9; i++) f.put('sv_gnuFar', s + rr(f.rnd, -16, 16), d + rr(f.rnd, -12, 12), { rot: rot + rr(f.rnd, -0.2, 0.2), scale: rr(f.rnd, 0.8, 1.05) });
      }
    }
    // far kopjes standing on the horizon
    if (f.k % 7 === 3) {
      const side = f.k % 2 ? 1 : -1, s = f.s0 + 40, d = side * rr(f.rnd, 140, 210);
      for (let i = 0; i < 6; i++) f.put(`sv_rock${i % 3}`, s + rr(f.rnd, -14, 14), d + rr(f.rnd, -10, 10), { rot: f.rnd() * 6, scale: rr(f.rnd, 3, 8) });
      f.put('sv_fig', s + 6, d, { scale: 1.4 });
    }
  };

  return {
    parts, populate, events,
    update: ({ t }) => { clock.value = t; },
    backdrop(b) {
      // flat country: only long low swells and a far escarpment in the haze
      b.range({ r0: 1000, r1: 1600, na: 420, nr: 14, height: (x, z, th, t) => b.crest(t, x, z) * b.sunGap(th, 0.3) * Math.max(0, 14 + 46 * b.fbm(x / 520, z / 520)) },
        { rock: '#8a7650', veg: '#7a6a38', vegLine: 500, vegAmt: 1, haze: 0.45, bump: 0.6, mist: 0.2 }, -22);
      b.range({ r0: 2100, r1: 3000, na: 420, nr: 14, height: (x, z, th, t) => b.crest(t, x, z) * b.sunGap(th, 0.35) * Math.max(8, 55 + 130 * b.fbm(x / 1100 + 4, z / 1100)) },
        { rock: '#6a6a72', veg: '#5a6048', vegLine: 300, vegAmt: 0.8, haze: 0.72, bump: 0.4 }, -30);
    },
  };
}

const svFlat = sides(flat({ drop: 0.5, rough: 1.3, scale: 90 }));
// the Seronera winds: the middle of its bed and half its width, metres right of the road
const svMid = (s) => 31 + 6 * Math.sin(s / 67) + 5 * fbm(s / 41);
const svHalf = (s) => 9 + 3 * fbm(s / 53 + 5);
const svRiver = (s, a, ry, level) => {
  const off = Math.abs(a - svMid(s)), half = svHalf(s) + 1.2 * fbm(s / 11, a / 9);
  if (off < half) return level - 0.35 - 1.5 * (1 - (off / half) ** 2);
  if (off < half + 6) return lerp(level - 0.35, ry - 0.45, smooth(half, half + 6, off));
  return ry - 0.45 + 0.6 * fbm(s / 30, a / 30);
};
const svRoll = sides(hills({ amp: 7, from: 90, reach: 160, scale: 210, rise: 2 }));
const SV_GOLD = { verge: ['soil', [1.3, 1.0, 0.74]], land: ['meadow', [1.75, 1.5, 0.72]], rock: { above: 30, tint: [1, 0.9, 0.8] } };

const SERENGETI = {
  id: 'tz-serengeti', country: 'Tanzania', name: 'Serengeti', flag: '🇹🇿', continent: 'africa',
  blurb: 'Đồng cỏ vàng, rừng keo ô dù, đoàn linh dương đầu bò di cư và sư tử trên mỏm đá',
  leftHand: true, kind: ['savanna', 'wildlife'], season: 'summer',
  road: { lanes: 2, laneWidth: 2.8, shoulder: 0.3, surface: 'dirt', tint: '#e0b898', markings: { centre: 'none', edge: 'none' }, bend: 0.35, height: (s) => 3.4 + 0.7 * Math.sin(s / 260) - 1.7 * smooth(3450, 3800, s) * (1 - smooth(4650, 5000, s)) },
  water: { level: 0, color: '#6a5a38', mix: 0.75, waves: 0.12 },
  times: { dawn: 4, sunset: 4, day: 3, night: 1 },
  weather: { clear: 7, overcast: 1.5, rain: 0.4, fog: 0.4 },
  air: { tint: '#e6c998', mix: 0.14, near: 240, far: 1500 },
  life: [],
  traffic: { density: 0.14, mix: { pickup: 1 }, local: [{ id: 'safari', part: 'sv_safari', kmh: 42, share: 3, lane: 'road', reason: 'Xe địa hình mở nóc là xe chở khách xem thú ở Serengeti' }] },
  people: { density: 0.06, dress: ['shuka đỏ kẻ ô của người Maasai', 'vòng cổ hạt cườm', 'đồ kaki của hướng dẫn viên'], activities: ['chăn bò', 'đi bộ với gậy', 'ngắm thú bằng ống nhòm', 'nhóm lửa trại'] },
  signs: { style: 'vienna', name: 'SERENGETI', alt: 'Hifadhi ya Taifa', board: { bg: '#4a3420', fg: '#f2e2bc' } },
  authentic: {
    boma: 'Làng boma của người Maasai: nhà thấp trát bùn và phân bò, vây rào gai quanh đàn gia súc, trên đường từ Ngorongoro vào Serengeti',
    animals: 'Voi, hươu cao cổ, ngựa vằn và bò u của người Maasai đều sống ở vùng này',
    gate: 'Trạm kiểm lâm Naabi Hill dưới chân đồi đá là cửa vào công viên từ phía đông nam',
    migration: 'Hơn một triệu linh dương đầu bò cùng ngựa vằn di cư qua Serengeti, tháng 6 đi qua vùng trung và tây',
    gazelle: 'Linh dương Thomson là loài phổ biến nhất trên đồng cỏ thấp',
    ostrich: 'Đà điểu Masai sống trên đồng cỏ Serengeti',
    mongoose: 'Cầy mangut lùn làm tổ trong gò mối đất đỏ',
    balloons: 'Bay khinh khí cầu lúc bình minh trên Serengeti là chuyến đi có thật hằng ngày',
    pride: 'Sư tử Serengeti nằm nghỉ dưới bóng keo ô dù, xe khách dừng lại ngắm',
    vulture: 'Kền kền đậu trên cây khô chờ sau cuộc săn',
    lionwalk: 'Sư tử cái hay đi dọc mép đường đất vì dễ đi',
    hippo: 'Các vũng hà mã trên sông Seronera và Grumeti',
    croc: 'Cá sấu sông Nile ở sông Grumeti đón mùa di cư',
    leopard: 'Thung lũng Seronera nổi tiếng vì báo hoa mai nằm trên cành cây xúc xích',
    birds: 'Cò và hạc kiếm ăn ven sông Seronera',
    kopje: 'Các kopje, mỏm đá hoa cương giữa đồng cỏ, là chỗ sư tử nằm canh',
    camp: 'Trại lều safari trong công viên, đốt lửa lúc chiều tối',
  },
  route: {
    length: 6500, limit: 50, blend: 140,
    segments: [
      { at: 0, id: 'maasai', name: 'Vùng đất Maasai', terrain: svRoll, ground: { ...SV_GOLD, land: ['meadow', [1.5, 1.35, 0.7]] }, plants: [
        { kind: 'sv_grass', per100: 180, d: [3.6, 24], bias: 1.2 }, { kind: 'sv_acacia', per100: 1.2, d: [42, 140] }, { kind: 'sv_acacia2', per100: 0.8, d: [12, 60] }, { kind: 'sv_thorn', per100: 5, d: [6, 60] },
      ] },
      { at: 900, id: 'plains', name: 'Đồng cỏ vô tận', terrain: svFlat, ground: SV_GOLD, plants: [
        { kind: 'sv_grass', per100: 300, d: [3.3, 30], bias: 1.25 }, { kind: 'sv_tall', per100: 40, d: [5, 40] }, { kind: 'sv_acacia', per100: 0.25, d: [60, 200] }, { kind: 'sv_thorn', per100: 1.2, d: [8, 70] },
      ] },
      { at: 2450, id: 'woodland', name: 'Rừng keo ô dù Seronera', terrain: svRoll, ground: { ...SV_GOLD, land: ['meadow', [1.55, 1.42, 0.68]] }, plants: [
        { kind: 'sv_grass', per100: 200, d: [3.4, 16] }, { kind: 'sv_tall', per100: 20, d: [6, 45] }, { kind: 'sv_acacia', per100: 3.6, d: [11, 120], bias: 1.2 }, { kind: 'sv_acacia2', per100: 3.5, d: [9, 90] }, { kind: 'sv_thorn', per100: 8, d: [5, 60] },
      ] },
      { at: 3600, id: 'river', name: 'Sông Seronera', terrain: sides(flat({ drop: 0.4, rough: 0.8 }), svRiver), ground: { verge: ['soil', [1.1, 0.95, 0.72]], land: ['meadow', [1.05, 1.08, 0.64]], shore: ['soil', [0.9, 0.76, 0.56]] }, plants: [
        { kind: 'sv_grass', per100: 90, d: [3.4, 12] }, { kind: 'sv_fever', per100: 3, d: [8, 12], side: 'right' }, { kind: 'sv_fever', per100: 9, d: [52, 90], side: 'right' }, { kind: 'sv_acacia', per100: 3, d: [12, 80], side: 'left' },
        { kind: 'sv_thorn', per100: 6, d: [6, 18] },
      ] },
      { at: 4750, id: 'kopje', name: 'Những mỏm đá kopje', terrain: svRoll, ground: SV_GOLD, plants: [
        { kind: 'sv_grass', per100: 230, d: [3.4, 16] }, { kind: 'sv_tall', per100: 16, d: [5, 36] }, { kind: 'sv_acacia', per100: 1.4, d: [45, 140] }, { kind: 'sv_acacia2', per100: 1, d: [14, 70] }, { kind: 'sv_thorn', per100: 5, d: [6, 50] },
      ] },
      { at: 5850, id: 'camp', name: 'Trại lều giữa thảo nguyên', terrain: svFlat, ground: SV_GOLD, plants: [
        { kind: 'sv_grass', per100: 230, d: [3.4, 16] }, { kind: 'sv_acacia', per100: 2, d: [34, 130] }, { kind: 'sv_thorn', per100: 3, d: [8, 60] },
      ] },
    ],
    events: [
      { at: 120, span: 50, kind: 'boma', name: 'Làng boma Maasai', params: { side: -1 }, clear: [-52, -8] },
      { at: 330, span: 60, kind: 'animals', name: 'Đàn bò u của người Maasai', params: { species: 'zebu', d: 13, count: 12 }, clear: [8, 34] },
      { at: 560, span: 50, kind: 'boma', name: 'Làng boma', params: { side: 1 }, clear: [8, 52] },
      { at: 760, span: 50, kind: 'animals', name: 'Đàn dê', params: { species: 'goat', d: -11, count: 14 }, clear: [-30, -7] },
      { at: 990, span: 40, kind: 'gate', name: 'Trạm kiểm lâm Naabi Hill', clear: [[-30, -4], [8, 15]], lead: 900, trail: 200 },
      { at: 1200, span: 80, kind: 'migration', name: 'Đoàn linh dương đầu bò di cư', params: { side: 1 }, clear: [8, 45], lead: 650 },
      { at: 1420, span: 60, kind: 'animals', name: 'Đàn ngựa vằn', params: { species: 'zebra', d: -13, count: 14 }, clear: [-34, -8] },
      { at: 1620, span: 40, kind: 'gazelle', name: 'Linh dương Thomson', params: { side: 1 }, clear: [6, 30] },
      { at: 1800, span: 80, kind: 'migration', name: 'Cuộc đại di cư', params: { side: -1, near: 8, count: 60 }, clear: [-42, -5], lead: 650 },
      { at: 2000, span: 40, kind: 'ostrich', name: 'Đà điểu Masai', params: { side: 1 }, clear: [8, 30] },
      { at: 2150, span: 40, kind: 'balloons', name: 'Khinh khí cầu lúc bình minh', params: { count: 4, d: -120 } },
      { at: 2300, span: 60, kind: 'migration', name: 'Đàn di cư băng qua đồng', params: { side: 1, near: 14, count: 36 }, clear: [10, 46], lead: 650 },
      { at: 2520, span: 60, kind: 'animals', name: 'Hươu cao cổ', params: { species: 'giraffe', d: -16, count: 6 }, clear: [-38, -9] },
      { at: 2720, span: 40, kind: 'mongoose', name: 'Cầy mangut trên gò mối', params: { side: 1 }, clear: [6, 16] },
      { at: 2900, span: 60, kind: 'animals', name: 'Đàn voi', params: { species: 'elephant', d: 17, count: 7 }, clear: [9, 40] },
      { at: 3100, span: 40, kind: 'pride', name: 'Đàn sư tử dưới bóng keo', params: { side: -1 }, clear: [-28, -5] },
      { at: 3310, span: 60, kind: 'animals', name: 'Hươu cao cổ ăn lá keo', params: { species: 'giraffe', d: 14, count: 5 }, clear: [8, 34] },
      { at: 3500, span: 20, kind: 'vulture', name: 'Kền kền trên cây khô', params: { side: -1 }, clear: [-18, -6] },
      { at: 3720, span: 40, kind: 'birds', name: 'Đàn cò bên sông', params: { species: 'stork', d: 26, count: 14 } },
      { at: 3900, span: 40, kind: 'hippo', name: 'Vũng hà mã', clear: [12, 44], lead: 600 },
      { at: 4120, span: 30, kind: 'croc', name: 'Cá sấu sông Nile phơi nắng', clear: [9, 24] },
      { at: 4320, span: 40, kind: 'animals', name: 'Voi xuống sông uống nước', params: { species: 'elephant', d: -15, count: 5 }, clear: [-36, -8] },
      { at: 4500, span: 30, kind: 'leopard', name: 'Báo hoa mai trên cành', params: { side: 1 }, clear: [6, 18] },
      { at: 4700, span: 30, kind: 'hippo', name: 'Hà mã ngâm mình', params: { count: 6 }, clear: [12, 44] },
      { at: 4920, span: 40, kind: 'kopje', name: 'Kopje Sư Tử', params: { side: -1, d: 30, size: 1.15 }, clear: [-52, -10], lead: 1000, trail: 220 },
      { at: 5130, span: 30, kind: 'lionwalk', name: 'Sư tử cái đi bên đường', clear: [4, 11] },
      { at: 5330, span: 40, kind: 'kopje', name: 'Mỏm đá hoa cương', params: { side: 1, d: 28, size: 0.9 }, clear: [9, 46], lead: 1000, trail: 220 },
      { at: 5540, span: 60, kind: 'animals', name: 'Đàn ngựa vằn', params: { species: 'zebra', d: -12, count: 12 }, clear: [-30, -8] },
      { at: 5730, span: 40, kind: 'kopje', name: 'Kopje lớn', params: { side: -1, d: 46, size: 1.6 }, clear: [-80, -16], lead: 1100, trail: 250 },
      { at: 5960, span: 80, kind: 'migration', name: 'Đàn di cư trong nắng chiều', params: { side: 1, near: 12, count: 34 }, clear: [8, 44], lead: 650 },
      { at: 6180, span: 45, kind: 'camp', name: 'Trại lều safari', params: { side: -1 }, clear: [-34, -6] },
      { at: 6380, span: 40, kind: 'animals', name: 'Hươu cao cổ lúc hoàng hôn', params: { species: 'giraffe', d: 15, count: 4 }, clear: [8, 34] },
    ],
  },
  init: serengetiInit,
};

/* ################################ CAIRO: al-Muizz street, the Citadel, the Nile and Giza ################################ */
const CA_STONE = ['#d8b88a', '#c9a473', '#e2c79c', '#bd9a6c'];
// pointed arch outline (four-centred), as [x, y] pairs from the right foot over to the left foot
const pointed = (x, w, spring, rise, n = 7) => {
  const out = [];
  for (let i = 0; i <= n; i++) { const t = i / n; out.push([x + (w / 2) * Math.cos(t * Math.PI / 2), spring + rise * Math.sin(t * Math.PI / 2) ** 0.85]); }
  for (let i = n - 1; i >= 0; i--) { const t = i / n; out.push([x - (w / 2) * Math.cos(t * Math.PI / 2), spring + rise * Math.sin(t * Math.PI / 2) ** 0.85]); }
  return out;
};
const archHole = (x, w, spring, rise, foot = 0.01) => [[x - w / 2, foot], [x + w / 2, foot], ...pointed(x, w, spring, rise)];
// the turned-wood oriel window of old Cairo
function mashrabiya(b, x, y, z, w, h, out = 0.75) {
  const wood = 'wood#6a4526', dark = 'wood#4a2e18';
  b.box(x - w / 2 - 0.08, y - 0.14, z, x + w / 2 + 0.08, y, z + out + 0.08, dark, { bottom: true });
  for (const s of [-0.8, 0, 0.8]) b.beam(V(x + (s * w) / 2, y - 0.75, z + 0.02), V(x + (s * w) / 2, y - 0.12, z + out - 0.1), 0.11, dark);
  const n = Math.max(2, Math.round(w / 0.75));
  for (let i = 0; i < n; i++) {
    const x0 = x - w / 2 + (i * w) / n, x1 = x0 + w / n;
    for (const [y0, y1] of [[y, y + h * 0.3], [y + h * 0.33, y + h]]) b.quad(V(x0 + 0.04, y0, z + out), V(x1 - 0.04, y0, z + out), V(x1 - 0.04, y1, z + out), V(x0 + 0.04, y1, z + out), 'lattice#a87448');
    b.beam(V(x0, y, z + out + 0.02), V(x0, y + h, z + out + 0.02), 0.07, wood);
  }
  for (const s of [-1, 1]) b.quad(V(x + (s * w) / 2, y, z + (s > 0 ? out : 0)), V(x + (s * w) / 2, y, z + (s > 0 ? 0 : out)), V(x + (s * w) / 2, y + h, z + (s > 0 ? 0 : out)), V(x + (s * w) / 2, y + h, z + (s > 0 ? out : 0)), 'lattice#94633c');
  b.beam(V(x + w / 2, y, z + out), V(x + w / 2, y + h, z + out), 0.07, wood);
  b.box(x - w / 2 - 0.14, y + h, z, x + w / 2 + 0.14, y + h + 0.13, z + out + 0.16, dark, { bottom: true });
  b.box(x - w / 2 - 0.02, y + h + 0.13, z, x + w / 2 + 0.02, y + h + 0.32, z + out * 0.7, wood);
}
// a stone house of the old city: striped arched shopfront below, oriels above
function cairoHouse(b, v, sign, rnd) {
  const w = [7.2, 9, 6, 8][v % 4], floors = [3, 3, 4, 2][v % 4], d = 7, gf = 3.6, fh = 3, H = gf + (floors - 1) * fh;
  const stone = `stone${CA_STONE[v % 4]}`, zf = 0;
  const bays = v % 4 === 2 ? 1 : 2, bw = w / bays;
  const holes = [];
  for (let i = 0; i < bays; i++) holes.push(archHole(-w / 2 + (i + 0.5) * bw, bw * 0.68, 2.05, 0.9));
  wallWithHoles(b, [[-w / 2, -0.4], [w / 2, -0.4], [w / 2, gf], [-w / 2, gf]], holes, zf - 0.4, zf, stone);
  for (let i = 0; i < bays; i++) {
    const x = -w / 2 + (i + 0.5) * bw, aw = bw * 0.68;
    b.quad(V(x - aw / 2, 0, zf - 0.7), V(x + aw / 2, 0, zf - 0.7), V(x + aw / 2, 3.0, zf - 0.7), V(x - aw / 2, 3.0, zf - 0.7), i === 1 && v % 2 ? 'door#6a4a2c' : 'shop');
    // ablaq: alternating dark and pale voussoirs round the arch
    const pts = pointed(x, aw + 0.02, 2.05, 0.91, 8), out = pointed(x, aw + 0.6, 2.05, 1.2, 8);
    for (let k = 0; k < pts.length - 1; k++) b.quad(V(out[k][0], out[k][1], zf + 0.03), V(out[k + 1][0], out[k + 1][1], zf + 0.03), V(pts[k + 1][0], pts[k + 1][1], zf + 0.03), V(pts[k][0], pts[k][1], zf + 0.03), k % 2 ? 'stone#8a4a38' : 'stone#e8d8b4');
  }
  // banded courses
  for (let y = 0.25; y < gf - 0.2; y += 0.62) for (const s of [-1, 1]) b.box(s * w / 2 - (s > 0 ? 0.34 : 0), y, zf - 0.02, s * w / 2 + (s > 0 ? 0 : 0.34), y + 0.3, zf + 0.04, 'stone#9a5a40');
  b.box(-w / 2 - 0.06, gf - 0.14, zf - 0.1, w / 2 + 0.06, gf + 0.14, zf + 0.14, 'stone#b08a5c');
  if (sign) b.sign(sign, 0, gf - 0.38, zf + 0.09, { width: Math.min(w * 0.6, sign.w), back: false });
  b.facade({ x0: -w / 2, x1: w / 2, y0: gf, z: zf, floors: floors - 1, fh, bays: v % 4 === 2 ? 2 : 3, wall: v % 4 === 1 ? 'plaster#d8c0a0' : stone, win: v % 2 ? 'shutters#5a7a6a' : 'lattice#8a5c38', ww: 0.46, wh: 0.6, frame: 'wood#5a3c24' });
  mashrabiya(b, v % 2 ? -w / 6 : 0, gf + 0.55, zf, w * (v % 2 ? 0.42 : 0.55), 2.0, 0.8);
  if (floors > 3) mashrabiya(b, w / 5, gf + fh + 0.55, zf, w * 0.34, 1.8, 0.6);
  // sides, back, parapet with little merlons
  for (const s of [-1, 1]) b.quad(V(s * w / 2, -0.4, s > 0 ? zf : -d), V(s * w / 2, -0.4, s > 0 ? -d : zf), V(s * w / 2, H, s > 0 ? -d : zf), V(s * w / 2, H, s > 0 ? zf : -d), stone);
  b.quad(V(w / 2, -0.4, -d), V(-w / 2, -0.4, -d), V(-w / 2, H, -d), V(w / 2, H, -d), stone);
  b.quad(V(-w / 2, H, zf), V(w / 2, H, zf), V(w / 2, H, -d), V(-w / 2, H, -d), 'concrete#b8a488');
  for (let x = -w / 2 + 0.25; x < w / 2 - 0.2; x += 0.62) prism(b, [[zf - 0.24, H], [zf - 0.24, H + 0.55], [zf - 0.12, H + 0.75], [zf, H + 0.55], [zf, H]], x, x + 0.36, stone);
  // a cloth shade stretched over the shopfront
  if (rnd() < 0.7) {
    const c = ['#a8382a', '#2a5a7a', '#c8922c', '#4a6a3a'][(rnd() * 4) | 0], x0 = -w / 2 + 0.3, x1 = w / 2 - 0.3;
    b.quad(V(x0, gf - 0.85, zf + 1.6), V(x1, gf - 0.85, zf + 1.6), V(x1, gf - 0.25, zf + 0.05), V(x0, gf - 0.25, zf + 0.05), `fabric${c}`, { double: true });
    for (const x of [x0, x1]) b.beam(V(x, 0, zf + 1.6), V(x, gf - 0.85, zf + 1.6), 0.04, 'wood#5a4028');
  }
}
// a minaret of the Mamluk kind: square foot, eight-sided shaft, round shaft, pavilion and bulb
function minaret(b, x, y, z, h, { stone = 'stone#d2b286', ott = false } = {}) {
  const k = h / 40;
  const gallery = (yy, r) => {
    b.lathe(x, y + yy, z, [[r * 0.72, -1.3 * k], [r * 0.9, -0.9 * k], [r * 0.86, -0.85 * k], [r * 1.2, -0.45 * k], [r * 1.15, -0.4 * k], [r * 1.5, 0], [r * 1.5, 0.12 * k], [r * 0.6, 0.12 * k]], stone, { seg: 16, flat: true });
    for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; b.beam(V(x + Math.sin(a) * r * 1.42, y + yy + 0.1 * k, z + Math.cos(a) * r * 1.42), V(x + Math.sin(a) * r * 1.42, y + yy + 1.1 * k, z + Math.cos(a) * r * 1.42), 0.14 * k, stone); }
    b.lathe(x, y + yy + 1.05 * k, z, [[r * 1.5, 0], [r * 1.5, 0.22 * k]], stone, { seg: 16, flat: true });
  };
  if (ott) { // the pencil minarets of Muhammad Ali's mosque
    b.lathe(x, y, z, [[2.0 * k, 0], [1.75 * k, h * 0.8], [1.6 * k, h * 0.8]], 'stone#e0d0ac', { seg: 14 });
    gallery(h * 0.36, 1.85 * k); gallery(h * 0.66, 1.75 * k);
    b.lathe(x, y + h * 0.8, z, [[2.0 * k, 0], [1.6 * k, 1 * k], [0.02, h * 0.2]], 'metal#8c97a2', { seg: 14 });
    b.cyl(x, y + h, z, 0.09, 0.05, 2 * k, 'metal#c8a03c', { seg: 6 });
    return;
  }
  b.box(x - 2.4 * k, y, z - 2.4 * k, x + 2.4 * k, y + h * 0.3, z + 2.4 * k, stone);
  b.lathe(x, y + h * 0.3, z, [[2.3 * k, 0], [2.0 * k, h * 0.24]], stone, { seg: 8, flat: true });
  gallery(h * 0.54, 2.0 * k);
  b.lathe(x, y + h * 0.54, z, [[1.55 * k, 0], [1.4 * k, h * 0.2]], stone, { seg: 16 });
  for (let r = 0; r < 5; r++) b.lathe(x, y + h * (0.57 + r * 0.033), z, [[1.6 * k, 0], [1.6 * k, 0.16 * k]], 'stone#a86848', { seg: 16, flat: true });
  gallery(h * 0.74, 1.45 * k);
  for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; b.cyl(x + Math.sin(a) * 0.95 * k, y + h * 0.74, z + Math.cos(a) * 0.95 * k, 0.16 * k, 0.14 * k, h * 0.11, stone, { seg: 7 }); }
  b.lathe(x, y + h * 0.85, z, [[1.3 * k, 0], [1.35 * k, 0.5 * k], [0.55 * k, 1 * k], [0.5 * k, 1.8 * k], [1.0 * k, 2.8 * k], [0.95 * k, 3.6 * k], [0.45 * k, 4.6 * k], [0.04, 5.2 * k]], stone, { seg: 14 });
  b.cyl(x, y + h * 0.85 + 5.1 * k, z, 0.07, 0.04, 1.6 * k, 'metal#c8a03c', { seg: 6 });
  b.lathe(x, y + h * 0.85 + 6.2 * k, z, [[0.01, -0.28], [0.24, 0], [0.01, 0.28]], 'metal#c8a03c', { seg: 8 });
}
const onionDome = (b, x, y, z, r, mat, { h = r * 1.25, seg = 24, ribs = false } = {}) => {
  b.lathe(x, y, z, [[r, 0], [r * 1.03, h * 0.18], [r * 0.99, h * 0.4], [r * 0.86, h * 0.62], [r * 0.6, h * 0.81], [r * 0.3, h * 0.93], [0.03, h]], mat, { seg, flat: ribs });
  b.cyl(x, y + h - 0.1, z, r * 0.03, r * 0.01, r * 0.3, 'metal#c8a03c', { seg: 6 });
  b.lathe(x, y + h + r * 0.16, z, [[0.01, -r * 0.06], [r * 0.055, 0], [0.01, r * 0.06]], 'metal#c8a03c', { seg: 7 });
};
// the front of a Mamluk mosque: tall portal with stalactite hood, striped stone, dome and minaret
function cairoMosque(b) {
  const stone = 'stone#d4b688', band = 'stone#9a5a40', w = 22;
  b.box(-w / 2, -0.5, -14, w / 2, 11.5, -1.2, stone);
  wallWithHoles(b, [[-w / 2, -0.5], [w / 2, -0.5], [w / 2, 11.5], [-w / 2, 11.5]], [archHole(5.2, 3.6, 7.2, 2.4), ...[-8.2, -4.9, -1.6].map((x) => archHole(x, 1.5, 4.8, 1, 1.4))], -1.2, 0, stone);
  for (const x of [-8.2, -4.9, -1.6]) {
    b.quad(V(x - 0.75, 1.4, -0.8), V(x + 0.75, 1.4, -0.8), V(x + 0.75, 5.8, -0.8), V(x - 0.75, 5.8, -0.8), 'lattice#6a5038');
    b.box(x - 1, 1.2, -0.1, x + 1, 1.42, 0.14, stone);
    b.opening(x - 0.5, 7.4, x + 0.5, 9.2, 0.001, 'archwindow', { wall: stone, depth: 0.12 });
  }
  // the portal: steps, door, muqarnas tiers inside the arch
  b.quad(V(3.4, 0, -1.19), V(7, 0, -1.19), V(7, 10, -1.19), V(3.4, 10, -1.19), 'stone#c2a070');
  b.quad(V(4.2, 0.6, -1.15), V(6.2, 0.6, -1.15), V(6.2, 4.4, -1.15), V(4.2, 4.4, -1.15), 'door#5a3a22');
  for (let t = 0; t < 4; t++) for (let i = 0; i < 6 - t; i++) {
    const span = 3.5 - t * 0.75, x = 5.2 - span / 2 + (i + 0.5) * (span / (6 - t));
    b.lathe(x, 6.4 + t * 0.66, -1.15 + t * 0.25, [[0.02, 0], [span / (6 - t) * 0.55, 0.5], [span / (6 - t) * 0.55, 0.66]], t % 2 ? 'stone#e8d4ac' : 'stone#b48c5c', { seg: 6, flat: true });
  }
  for (let i = 0; i < 3; i++) b.box(3.2 - i * 0.3, -0.5, -1.2, 7.2 + i * 0.3, 0.6 - i * 0.2, 0.3 + i * 0.35, stone);
  for (let y = 0.3; y < 10.6; y += 1.0) { b.box(-w / 2, y, 0, 3.3, y + 0.36, 0.03, band); b.box(7.1, y, 0, w / 2, y + 0.36, 0.03, band); }
  b.box(-w / 2 - 0.1, 11.3, -1.3, w / 2 + 0.1, 11.9, 0.25, stone);
  for (let x = -w / 2 + 0.3; x < w / 2 - 0.3; x += 0.75) prism(b, [[-0.2, 11.9], [-0.2, 12.45], [-0.1, 12.75], [0.05, 12.45], [0.05, 11.9]], x, x + 0.45, stone);
  b.cyl(-5.5, 11.5, -8, 4.6, 4.6, 2.6, stone, { seg: 16 });
  for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; b.box(-5.5 + Math.sin(a) * 4.55 - 0.3, 12.3, -8 + Math.cos(a) * 4.55 - 0.3, -5.5 + Math.sin(a) * 4.55 + 0.3, 13.5, -8 + Math.cos(a) * 4.55 + 0.3, 'archwindow'); }
  onionDome(b, -5.5, 14.1, -8, 4.5, 'stone#cbb08a', { h: 6.6, seg: 28, ribs: true });
  minaret(b, 10.2, -0.5, -2.6, 36);
}
function souk(b, rnd, sign) {
  // a stall of the khan: brass lanterns overhead, spice cones, hanging cloth
  b.box(-1.7, 0, -0.7, 1.7, 0.8, 0.5, 'wood#6a4a2c');
  const spices = ['#c85a1c', '#e8b020', '#a8281c', '#6a7a2c', '#8a5a2c', '#d8c48a'];
  for (let i = 0; i < 9; i++) {
    const x = -1.45 + (i % 5) * 0.72 + (i > 4 ? 0.35 : 0), z = i > 4 ? -0.42 : 0.12;
    b.cyl(x, 0.8, z, 0.3, 0.32, 0.14, 'fabric#c8b48a', { seg: 9 });
    b.lathe(x, 0.93, z, [[0.27, 0], [0.16, 0.2], [0.02, 0.44]], `plaster${spices[(i + (rnd() * 6 | 0)) % 6]}`, { seg: 9 });
  }
  for (const x of [-1.8, 1.8]) b.cyl(x, 0, -0.7, 0.04, 0.04, 2.7, 'wood#4a3422', { seg: 6 });
  b.quad(V(-1.95, 2.35, 0.9), V(1.95, 2.35, 0.9), V(1.95, 2.75, -0.8), V(-1.95, 2.75, -0.8), 'fabric#8a2c2c', { double: true });
  for (let i = 0; i < 6; i++) {
    const x = -1.5 + i * 0.6, y = 1.75 + (i % 2) * 0.22, c = i % 3 === 0 ? '#ff9a2a' : i % 3 === 1 ? '#ffd060' : '#e8603a';
    b.beam(V(x, 2.5, 0.55), V(x, y + 0.42, 0.55), 0.012, 'metal#4a3a1c');
    b.lathe(x, y, 0.55, [[0.03, 0], [0.14, 0.1], [0.12, 0.28], [0.15, 0.32], [0.03, 0.44]], { l: 'paint', c, glow: 1.5 }, { seg: 6, flat: true });
    for (let k = 0; k < 6; k++) { const a = (k / 6) * TAU; b.beam(V(x + Math.sin(a) * 0.14, y + 0.08, 0.55 + Math.cos(a) * 0.14), V(x + Math.sin(a) * 0.125, y + 0.3, 0.55 + Math.cos(a) * 0.125), 0.016, 'metal#9a7a2c'); }
  }
  if (sign) b.sign(sign, 0, 2.95, -0.2, { width: 2.2 });
}
function ahwa(b) {
  // pavement cafe: marble-topped tables, bentwood chairs, tea glasses and a shisha
  for (const x of [-1.2, 1.2]) {
    b.cyl(x, 0, 0, 0.04, 0.04, 0.7, 'metal#2a2a2a', { seg: 6 });
    b.cyl(x, 0, 0, 0.24, 0.05, 0.05, 'metal#2a2a2a', { seg: 8 });
    b.cyl(x, 0.7, 0, 0.38, 0.38, 0.04, 'marble', { seg: 16 });
    b.cyl(x + 0.1, 0.74, 0.05, 0.035, 0.04, 0.1, 'paint#8a3a14', { seg: 7 });
    for (const a of [-1.5, 1.6]) b.at(x + Math.sin(a) * 0.75, 0, Math.cos(a) * 0.4, a + Math.PI, () => {
      for (const [px, pz] of [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]]) b.beam(V(px, 0, pz), V(px * 0.9, 0.45, pz * 0.9), 0.035, 'wood#4a2a16');
      b.cyl(0, 0.45, 0, 0.21, 0.21, 0.035, 'wood#6a4222', { seg: 12 });
      b.beam(V(-0.17, 0.48, -0.17), V(-0.15, 0.95, -0.22), 0.035, 'wood#4a2a16'); b.beam(V(0.17, 0.48, -0.17), V(0.15, 0.95, -0.22), 0.035, 'wood#4a2a16'); b.beam(V(-0.16, 0.92, -0.22), V(0.16, 0.92, -0.22), 0.05, 'wood#4a2a16');
    });
  }
  b.lathe(0, 0, 0.5, [[0.14, 0], [0.19, 0.12], [0.06, 0.28], [0.03, 0.34], [0.03, 0.72], [0.09, 0.76], [0.06, 0.84], [0.02, 0.86]], 'metal#b8902c', { seg: 10 });
  tube(b, [V(0, 0.4, 0.5), V(0.35, 0.3, 0.62), V(0.7, 0.55, 0.3), V(0.95, 0.75, 0.15)], 0.018, 0.018, 'fabric#5a1a2a', 5);
}
function breadCart(b, rnd) {
  // racks of flat baladi loaves cooling on palm-frond crates
  for (const x of [-1, 1]) for (const z of [-0.5, 0.5]) b.beam(V(x, 0, z), V(x * 0.95, 1.6, z * 0.9), 0.045, 'wood#a8864c');
  for (const y of [0.55, 1.05, 1.55]) {
    b.box(-1.05, y - 0.04, -0.55, 1.05, y, 0.55, 'thatch#c8a45c', { bottom: true });
    for (let i = 0; i < 16; i++) {
      const x = rr(rnd, -0.85, 0.85), z = rr(rnd, -0.38, 0.38);
      b.cyl(x, y + (i % 3) * 0.028, z, 0.14, 0.13, 0.045, rnd() < 0.5 ? 'plaster#d8a054' : 'plaster#c48a44', { seg: 9 });
    }
  }
}
// a side or back wall that nobody sees up close: flush panes, no reveals
function flank(b, w, d, H, wall, rows, fh, y0 = 0) {
  for (const s of [-1, 1]) {
    b.quad(V(s * w / 2, 0, s * d / 2), V(s * w / 2, 0, -s * d / 2), V(s * w / 2, H, -s * d / 2), V(s * w / 2, H, s * d / 2), wall);
    for (let j = 0; j < rows; j++) for (const z of [-d * 0.26, d * 0.2]) {
      const y = y0 + j * fh + fh * 0.32, x = s * (w / 2 + 0.03);
      b.quad(V(x, y, z + s * 0.55), V(x, y, z - s * 0.55), V(x, y + fh * 0.46, z - s * 0.55), V(x, y + fh * 0.46, z + s * 0.55), 'window');
    }
  }
}
function ironBalcony(b, x0, x1, y, z, mat = 'lattice#62666a') {
  b.quad(V(x0, y, z), V(x1, y, z), V(x1, y + 0.9, z), V(x0, y + 0.9, z), mat, { double: true });
  b.box(x0, y + 0.9, z - 0.04, x1, y + 0.97, z + 0.04, 'metal#26282a');
}
function farBlock(b, w, d, H, wall, fh, trim) {
  b.box(-w / 2, 0, -d / 2, w / 2, H, d / 2, wall);
  for (let y = fh; y < H - 1; y += fh) {
    b.box(-w / 2 - 0.1, y - 0.1, -d / 2 - 0.1, w / 2 + 0.1, y + 0.1, d / 2 + 0.1, trim);
    for (let x = -w / 2 + 1; x < w / 2 - 1.4; x += 2.8) b.quad(V(x, y + 0.6, d / 2 + 0.03), V(x + 1.4, y + 0.6, d / 2 + 0.03), V(x + 1.4, y + 2.3, d / 2 + 0.03), V(x, y + 2.3, d / 2 + 0.03), 'window');
  }
  flank(b, w + 0.01, d, H - 0.1, wall, Math.floor(H / fh) - 1, fh, fh);
}
// the things every Cairo facade collects: air conditioners, washing, a dish or two
function acUnit(b, x, y, z) { b.box(x, y, z, x + 0.82, y + 0.5, z + 0.3, 'paint#dcdcd4'); }
function washing(b, rnd, x, y, z, n = 3) {
  b.beam(V(x, y, z), V(x + n * 0.48, y, z), 0.02, 'metal#555555');
  for (let k = 0; k < n; k++) b.quad(V(x + 0.05 + k * 0.48, y - rr(rnd, 0.5, 0.95), z + 0.02), V(x + 0.45 + k * 0.48, y - rr(rnd, 0.5, 0.95), z + 0.02), V(x + 0.45 + k * 0.48, y, z + 0.01), V(x + 0.05 + k * 0.48, y, z + 0.01), `fabric${pick(rnd, ['#e8e4da', '#3a5a8a', '#a83a2a', '#d8a83c', '#4a7a5a', '#c86888'])}`, { double: true });
}
function dish(b, x, y, z, turn) {
  b.beam(V(x, y, z), V(x, y + 0.8, z), 0.05, 'metal#8a8a88');
  b.at(x, y + 0.82, z, turn, () => { const g = new THREE.SphereGeometry(0.55, 12, 5, 0, TAU, 0, 0.9).rotateX(-2.2); b.mesh(g, 'metal#d8d8d4'); g.dispose(); });
}
function shopFronts(b, rnd, w, z, h, sign) {
  // tall open shops under a concrete lintel: goods out on the pavement, a rolled shutter here and there
  const n = Math.max(2, Math.round(w / 3.2));
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + (i * w) / n, x2 = x + w / n;
    b.opening(x + 0.28, 0.1, x2 - 0.28, h - 0.75, z + 0.01, rnd() < 0.82 ? 'shop' : 'metal#8c9aa0', { wall: 'stone#c8ac84', depth: 0.5, sill: false });
    b.quad(V(x, 0, z), V(x + 0.28, 0, z), V(x + 0.28, h, z), V(x, h, z), 'stone#c8ac84');
    b.quad(V(x2 - 0.28, 0, z), V(x2, 0, z), V(x2, h, z), V(x2 - 0.28, h, z), 'stone#c8ac84');
    b.quad(V(x + 0.28, h - 0.75, z), V(x2 - 0.28, h - 0.75, z), V(x2 - 0.28, h, z), V(x + 0.28, h, z), 'stone#c8ac84');
    if (rnd() < 0.7) {
      const c = pick(rnd, ['#a8382a', '#2a5a7a', '#c8922c', '#3a6a4a', '#e0d8c4']);
      b.quad(V(x + 0.1, h - 1.25, z + 1.25), V(x2 - 0.1, h - 1.25, z + 1.25), V(x2 - 0.1, h - 0.7, z + 0.05), V(x + 0.1, h - 0.7, z + 0.05), `fabric${c}`, { double: true });
    }
    for (let k = 0; k < 4; k++) { const bx = x + 0.4 + rnd() * (w / n - 1); b.box(bx, 0, z + 0.3, bx + 0.45, rr(rnd, 0.3, 0.8), z + 0.75, pick(rnd, ['wood#a8844c', 'paint#c85a2a', 'paint#e8c84a', 'thatch#c8a45c', 'paint#4a7a9a'])); }
  }
  if (sign) b.sign(sign, rr(rnd, -w / 4, w / 4), h - 0.38, z + 0.06, { width: Math.min(sign.w, w * 0.6), back: false });
}
// a block of red brick in a concrete frame, as Cairo builds them: shops below, homes above, the top floor
// left open for the next generation, rebar, water tanks and dishes on the roof
function redBlock(b, rnd, floors = 6, w = 12, d = 9, sign) {
  const fh = 3, H = floors * fh, conc = 'concrete#bfb4a2', brick = tinted('brick#c08468'), z = d / 2, bays = Math.round(w / 3);
  shopFronts(b, rnd, w, z, fh + 0.4, sign);
  b.facade({ x0: -w / 2, x1: w / 2, y0: fh + 0.4, z, floors: floors - 2, fh, bays, wall: brick, win: 'shutters#7a8a7a', ww: 0.46, wh: 0.56, frame: 'wood#e0d8c4', cornice: false });
  b.facade({ x0: -w / 2, x1: w / 2, y0: fh + 0.4, z: z + 0.005, floors: 0, bays, wall: brick });
  const top = fh + 0.4 + (floors - 2) * fh;
  // the open top storey: posts, half-laid courses of brick
  for (let i = 0; i <= bays; i++) { const x = -w / 2 + (i * w) / bays; b.box(x - 0.14, top, z - 0.18, x + 0.14, H + 0.3, z + 0.04, conc); for (let k = 0; k < 4; k++) b.beam(V(x + rr(rnd, -0.08, 0.08), H + 0.25, z - 0.08), V(x + rr(rnd, -0.3, 0.3), H + rr(rnd, 0.8, 1.4), z - 0.08 + rr(rnd, -0.2, 0.2)), 0.024, 'metal#7a4a30'); }
  for (let i = 0; i < bays; i++) if (rnd() < 0.6) b.box(-w / 2 + (i * w) / bays + 0.14, top, z - 0.3, -w / 2 + ((i + 1) * w) / bays - 0.14, top + rr(rnd, 0.5, 1.8), z - 0.15, brick);
  // flanks and back: plain brick with a few small windows
  flank(b, w, d, H, tinted('brick#b87a60'), floors - 1, fh, fh * 0.5);
  b.quad(V(w / 2, 0, -z), V(-w / 2, 0, -z), V(-w / 2, H, -z), V(w / 2, H, -z), tinted('brick#b87a60'));
  for (let j = 1; j <= floors; j++) b.box(-w / 2 - 0.08, j * fh + 0.24, -z - 0.08, w / 2 + 0.08, j * fh + 0.46, z + 0.08, conc);
  // balconies, washing, air conditioners
  for (let j = 1; j < floors - 1; j++) for (let i = 0; i < bays; i++) {
    const x = -w / 2 + (i * w) / bays, y = fh + 0.4 + (j - 1) * fh + 0.45, k = rnd();
    if (k < 0.3) {
      b.box(x + 0.25, y - 0.15, z, x + w / bays - 0.25, y, z + 0.9, conc, { bottom: true });
      ironBalcony(b, x + 0.25, x + w / bays - 0.25, y, z + 0.86);
      if (rnd() < 0.6) washing(b, rnd, x + 0.45, y + 0.9, z + 0.9);
    } else if (k < 0.4) acUnit(b, x + 0.2, y + 0.15, z + 0.02);
  }
  for (let i = 0; i < 4; i++) dish(b, rr(rnd, -w / 2 + 1, w / 2 - 1), H + 0.46, rr(rnd, -z + 1, z - 1.5), rr(rnd, -0.5, 0.5));
  for (let i = 0; i < 2; i++) { const x = rr(rnd, -w / 2 + 1.5, w / 2 - 1.5); b.cyl(x, H + 0.46, -z + 1.4, 0.7, 0.7, 1.3, i ? 'paint#e8e4da' : 'paint#3a4a5a', { seg: 10 }); }
  b.box(-w / 2, H + 0.3, -z, w / 2, H + 0.46, z - 0.3, 'concrete#a89c88');
}
// a downtown apartment house of the old European quarter gone dusty: tall shutters, iron balconies,
// cornices, shops below, as along the corniche
function downtown(b, v, rnd, sign) {
  const floors = [8, 6, 7][v], w = [14, 11, 12][v], d = 9, fh = 3.1, H = 4 + (floors - 1) * fh, z = d / 2;
  const wall = tinted(['plaster#e8d6b0', 'plaster#dcc4a8', 'plaster#eee0c4'][v]), trim = 'stone#f0e4c8';
  shopFronts(b, rnd, w, z, 4, sign);
  const bays = [5, 4, 5][v], bw = w / bays;
  b.facade({ x0: -w / 2, x1: w / 2, y0: 4, z, floors: floors - 1, fh, bays, wall, win: v === 1 ? 'shutters#7a8a70' : v === 2 ? 'shutters#8a6a4a' : 'window', ww: 0.46, wh: 0.72, frame: 'wood#d8ccb0', cornice: false });
  flank(b, w, d, H, wall, floors - 1, fh, 4);
  b.quad(V(w / 2, 0, -z), V(-w / 2, 0, -z), V(-w / 2, H, -z), V(w / 2, H, -z), wall);
  // end pilasters, floor mouldings, hoods over the windows
  for (const x of [-w / 2, w / 2 - 0.5]) b.box(x, 4, z, x + 0.5, H, z + 0.16, trim);
  for (let j = 0; j < floors - 1; j++) {
    const y = 4 + j * fh;
    b.box(-w / 2 - 0.1, y - 0.12, z, w / 2 + 0.1, y + 0.1, z + 0.18, trim, { bottom: true });
    for (let i = 0; i < bays; i++) {
      const x = -w / 2 + (i + 0.5) * bw;
      if (j % 2 === 0) b.box(x - bw * 0.3, y + fh * 0.86, z, x + bw * 0.3, y + fh * 0.93, z + 0.14, trim, { bottom: true });
      if (rnd() < 0.05) acUnit(b, x - 0.4, y + 0.14, z + 0.03);
    }
    const spans = v === 0 ? [[-w / 2 + 0.6, -1.6], [1.6, w / 2 - 0.6]] : v === 1 ? [[-w / 2 + 0.8, w / 2 - 0.8]] : [[-w / 2 + 0.6, -w / 2 + 3.4], [-1.5, 1.5], [w / 2 - 3.4, w / 2 - 0.6]];
    for (const [x0, x1] of spans) {
      if (j % 3 === 2 && v !== 1) continue;
      b.box(x0, y - 0.1, z, x1, y + 0.08, z + 0.85, trim, { bottom: true });
      for (const x of [x0 + 0.15, x1 - 0.27]) b.beam(V(x, y - 0.55, z + 0.04), V(x, y - 0.12, z + 0.6), 0.12, trim);
      ironBalcony(b, x0, x1, y + 0.08, z + 0.8);
      if (rnd() < 0.25) washing(b, rnd, x0 + 0.2, y + 0.95, z + 0.84);
    }
  }
  b.box(-w / 2 - 0.35, H, -z - 0.2, w / 2 + 0.35, H + 0.3, z + 0.45, trim, { bottom: true });
  b.box(-w / 2 - 0.1, H + 0.3, -z, w / 2 + 0.1, H + 0.95, z + 0.1, wall);
  for (let x = -w / 2 + 0.3; x < w / 2 - 0.3; x += 1.1) b.box(x, H - 0.22, z + 0.02, x + 0.3, H, z + 0.3, trim);
  for (let i = 0; i < 4; i++) dish(b, rr(rnd, -w / 2 + 1, w / 2 - 1), H + 0.95, rr(rnd, -z + 1, z - 1.5), rr(rnd, -0.5, 0.5));
  for (let i = 0; i < 2; i++) { const x = rr(rnd, -w / 2 + 2, w / 2 - 3); b.box(x, H + 0.3, -2.5, x + 2.2, H + 2.6, 0, 'plaster#c8b8a0'); }
}
// Bab al-Futuh, the Fatimid north gate at the head of al-Muizz: two round-fronted towers, a great arch
// between them that the road runs through, and the old wall going off on either side
function futuhGate(b) {
  const stone = 'stone#c2a478', pale = 'stone#d4ba8c', dark = 'stone#9a7c56', W = 4.3;
  const merlon = (x, y, z, w = 0.9) => prism(b, [[z - 0.35, y], [z - 0.35, y + 0.8], [z - 0.15, y + 1.15], [z + 0.15, y + 1.15], [z + 0.35, y + 0.8], [z + 0.35, y]], x - w / 2, x + w / 2, stone);
  // the wall above the passage, pierced by the arch
  const arch = [];
  for (let i = 0; i <= 16; i++) { const a = (i / 16) * Math.PI; arch.push([Math.cos(a) * W, 3.7 + Math.sin(a) * W]); }
  for (const [z0, z1] of [[1.4, 2.4], [-3.4, -2.4]]) wallWithHoles(b, [[-W, 3.7], [-W, 12.6], [W, 12.6], [W, 3.7], ...arch], [], z0, z1, stone);
  for (let i = 0; i < 16; i++) { // the vault of the passage
    const [ax, ay] = arch[i], [bx, by] = arch[i + 1];
    b.quad(V(bx, by, 2.4), V(ax, ay, 2.4), V(ax, ay, -3.4), V(bx, by, -3.4), dark, { double: true });
    b.quad(V(ax, ay, 2.43), V(bx, by, 2.43), V(bx * 1.14, 3.7 + (by - 3.7) * 1.14, 2.43), V(ax * 1.14, 3.7 + (ay - 3.7) * 1.14, 2.43), i % 2 ? pale : dark);
  }
  for (let x = -W + 0.7; x < W; x += 1.5) merlon(x, 12.6, 1.9, 1.0);
  b.box(-W, 11.6, 2.4, W, 12.0, 2.7, pale);
  for (let x = -3.2; x <= 3.2; x += 1.6) b.box(x - 0.45, 9.5, 2.4, x + 0.45, 10.9, 2.46, 'paint#2e2014');
  for (const s of [-1, 1]) {
    const cx = s * (W + 3.9);
    // each tower: a square back and a round front
    b.box(cx - 3.9, -0.8, -3.4, cx + 3.9, 15.4, 1.6, stone);
    b.cyl(cx, -0.8, 1.6, 3.9, 3.9, 16.2, stone, { seg: 22, cap: true });
    for (const y of [1.2, 9.2, 13.6]) b.cyl(cx, y, 1.6, 4.0, 4.0, 0.28, pale, { seg: 22, cap: false });
    for (let k = 0; k < 9; k++) {
      const a = -1.45 + (k / 8) * 2.9;
      b.at(cx, 0, 1.6, a, () => { merlon(0, 15.4, 3.6, 0.95); });
    }
    for (const a of [-0.75, 0, 0.75]) b.at(cx, 0, 1.6, a, () => {
      b.box(-0.35, 10.3, 3.86, 0.35, 11.9, 3.93, 'paint#2e2014');
      for (let i = 0; i < 8; i++) { const t0 = (i / 8) * Math.PI, t1 = ((i + 1) / 8) * Math.PI; b.beam(V(Math.cos(t0) * 0.5, 11.9 + Math.sin(t0) * 0.5, 3.92), V(Math.cos(t1) * 0.5, 11.9 + Math.sin(t1) * 0.5, 3.92), 0.16, pale); }
    });
    // the curtain wall running on from the tower
    b.box(s * (W + 7.8), -0.8, -2.4, s * (W + 24), 9.4, 0.4, stone);
    for (let x = W + 8.4; x < W + 23.6; x += 1.6) merlon(s * x, 9.4, -0.6, 1.0);
    for (let y = 1.4; y < 9; y += 1.6) b.box(Math.min(s * (W + 7.8), s * (W + 24)), y, 0.4, Math.max(s * (W + 7.8), s * (W + 24)), y + 0.06, 0.43, dark);
  }
}
// a stool of sugar cane: jointed stalks and long leaves arching over from them
function sugarCane(b, rnd, far) {
  const leaf = () => pick(rnd, ['leaf#6a8a3c', 'leaf#7c9a44', 'leaf#5a7a34', 'leaf#97a452', 'leaf#b0a45c']);
  for (let i = 0; i < (far ? 5 : 8); i++) {
    const a = rnd() * TAU, k = rnd() * 0.55, x = Math.cos(a) * k, z = Math.sin(a) * k, h = rr(rnd, 1.9, 2.7), lean = V(x * 0.16, h, z * 0.16);
    const top = V(x, 0, z).add(lean);
    if (far) { b.blade(V(x - 0.22, 0, z), V(x + 0.22, 0, z), V(top.x, h + 0.45, top.z), leaf()); continue; }
    b.blade(V(x - 0.024, 0, z), V(x + 0.024, 0, z), top, pick(rnd, ['wood#8a7a48', 'wood#7a5a50', 'wood#94905a']));
    for (let j = 0; j < 5; j++) {
      const u = 0.35 + j * 0.16, p = V(x, 0, z).addScaledVector(lean, u), q = rnd() * TAU, len = rr(rnd, 0.55, 1.0);
      const mid = p.clone().add(V(Math.cos(q) * len * 0.5, len * 0.4, Math.sin(q) * len * 0.5)), tip = p.clone().add(V(Math.cos(q) * len, rr(rnd, -0.1, 0.25), Math.sin(q) * len));
      const side = V(-Math.sin(q) * 0.035, 0, Math.cos(q) * 0.035), mat = leaf();
      b.blade(p, mid.clone().add(side), mid.clone().sub(side), mat);
      b.blade(mid.clone().add(side), tip, mid.clone().sub(side), mat);
    }
  }
}
// the Mosque of Muhammad Ali on the walls of the Citadel
function citadel(b) {
  const wall = 'stone#c4a476', pale = 'stone#dccca6', lead = 'metal#9aa6ae';
  // ramparts with round towers
  const ramp = [[-78, 10], [-52, 30], [-10, 38], [34, 32], [70, 14], [88, -16]];
  for (let i = 0; i < ramp.length - 1; i++) {
    const [ax, az] = ramp[i], [bx, bz] = ramp[i + 1], len = Math.hypot(bx - ax, bz - az);
    b.at((ax + bx) / 2, 0, (az + bz) / 2, Math.atan2(-(bz - az), bx - ax), () => {
      b.box(-len / 2, -24, -2.2, len / 2, 13, 0.4, wall);
      for (let x = -len / 2 + 1; x < len / 2 - 1; x += 3.2) b.box(x, 13, -0.6, x + 1.6, 14.6, 0.4, wall);
      for (let x = -len / 2 + 5; x < len / 2 - 3; x += 9) b.box(x, 6, 0.38, x + 0.7, 8.4, 0.45, 'paint#2a2016');
    });
  }
  for (const [x, z] of ramp) { b.cyl(x, -24, z, 6.2, 5.6, 39, wall, { seg: 18 }); for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU; b.box(x + Math.sin(a) * 5.4 - 0.8, 15, z + Math.cos(a) * 5.4 - 0.8, x + Math.sin(a) * 5.4 + 0.8, 16.8, z + Math.cos(a) * 5.4 + 0.8, wall); } }
  // the prayer hall: a cube, four half domes, the great dome and small corner ones
  const y0 = 13;
  b.box(-19, -2, -34, 19, y0 + 15, 6, pale);
  for (let x = -16; x <= 16; x += 4) b.box(x - 0.9, y0 + 6, 6, x + 0.9, y0 + 11.5, 6.25, 'archwindow');
  for (const z of [-28, -20, -12, -4]) for (const s of [-1, 1]) b.box(s * 19 - 0.25, y0 + 6, z - 0.9, s * 19 + 0.25, y0 + 11.5, z + 0.9, 'archwindow');
  b.cyl(0, y0 + 15, -14, 10.6, 10.6, 6, pale, { seg: 24 });
  for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; b.box(Math.sin(a) * 10.6 - 0.7, y0 + 16.5, -14 + Math.cos(a) * 10.6 - 0.7, Math.sin(a) * 10.6 + 0.7, y0 + 19.5, -14 + Math.cos(a) * 10.6 + 0.7, 'archwindow'); }
  onionDome(b, 0, y0 + 21, -14, 10.6, lead, { h: 11.5, seg: 32 });
  for (const [x, z] of [[0, -1], [0, -27], [-13, -14], [13, -14]]) { b.cyl(x, y0 + 15, z, 6.6, 6.6, 2.4, pale, { seg: 18 }); onionDome(b, x, y0 + 17.2, z, 6.6, lead, { h: 6.4, seg: 20 }); }
  for (const x of [-14.5, 14.5]) for (const z of [-29, 1]) { b.cyl(x, y0 + 15, z, 3.2, 3.2, 3.4, pale, { seg: 12 }); onionDome(b, x, y0 + 18.2, z, 3.2, lead, { seg: 14 }); }
  minaret(b, -20, y0 - 4, 7, 72, { ott: true });
  minaret(b, 20, y0 - 4, 7, 72, { ott: true });
  // the courtyard arcade with its little domes, beside the hall
  const holes = [];
  for (let x = -55; x <= -24; x += 5) holes.push(archHole(x, 3.4, y0 + 3.5, 2, y0));
  wallWithHoles(b, [[-58, -2], [-20, -2], [-20, y0 + 8], [-58, y0 + 8]], holes, 4.6, 6, pale);
  b.box(-58, -2, -28, -20, y0 + 7, 1.5, pale);
  for (let x = -55; x <= -22; x += 5.4) onionDome(b, x, y0 + 8, 3, 2.1, lead, { seg: 10 });
}
function nileRail(b) {
  // the corniche balustrade, one bay of 4 m
  b.box(-2, -0.4, -0.22, 2, 0.14, 0.22, 'stone#bfae90');
  for (let x = -1.8; x < 2; x += 0.36) b.lathe(x, 0.14, 0, [[0.07, 0], [0.11, 0.18], [0.045, 0.42], [0.06, 0.66], [0.09, 0.72]], 'stone#d0c0a0', { seg: 7 });
  b.box(-2, 0.86, -0.16, 2, 1.0, 0.16, 'stone#d8c8a8');
  b.box(-2.1, -0.4, -0.2, -1.9, 1.12, 0.2, 'stone#c8b698');
}
function cairoLamp(b) {
  b.cyl(0, 0, 0, 0.11, 0.07, 4.2, 'metal#22302a', { seg: 8 });
  b.cyl(0, 0, 0, 0.2, 0.13, 0.5, 'metal#22302a', { seg: 8 });
  for (const s of [-1, 1]) {
    tube(b, [V(0, 3.9, 0), V(s * 0.45, 4.35, 0), V(s * 0.62, 4.0, 0)], 0.035, 0.03, 'metal#22302a', 5);
    b.lathe(s * 0.62, 3.5, 0, [[0.05, 0], [0.18, 0.12], [0.16, 0.38], [0.21, 0.44], [0.03, 0.62]], { l: 'paint', c: '#ffdc9a', glow: 2.2 }, { seg: 8 });
  }
}
function cairoTower(b) {
  // the lotus-lattice tower on Gezira island
  const conc = 'concrete#cfbfa4', H = 165, R = 8.5;
  b.cyl(0, -4, 0, 17, 15, 16, 'stone#a8765a', { seg: 24 });
  b.cyl(0, 12, 0, R - 0.9, R - 0.9, H - 30, { l: 'glass', c: '#5a6a70' }, { seg: 24 });
  const n = 16, steps = 26;
  for (const dir of [1, -1]) for (let i = 0; i < n; i++) {
    for (let k = 0; k < steps; k++) {
      const at = (q) => { const a = (i / n) * TAU + dir * (q / steps) * TAU * 0.9, y = 12 + (q / steps) * (H - 30); return V(Math.sin(a) * R, y, Math.cos(a) * R); };
      b.beam(at(k), at(k + 1), 0.55, conc);
    }
  }
  b.lathe(0, H - 19, 0, [[R, 0], [R * 1.55, 7], [R * 1.6, 9], [R * 0.9, 9]], conc, { seg: 24 });
  b.cyl(0, H - 10, 0, R * 1.05, R * 1.05, 6, { l: 'glass', c: '#d8a860', glow: 0.5 }, { seg: 24 });
  b.lathe(0, H - 4, 0, [[R * 1.25, 0], [R * 1.3, 1], [R * 0.5, 3], [R * 0.45, 7], [0.6, 9]], conc, { seg: 24 });
  for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; b.beam(V(Math.sin(a) * R, H - 12, Math.cos(a) * R), V(Math.sin(a) * R * 1.7, H - 2, Math.cos(a) * R * 1.7), 0.7, conc); }
  b.cyl(0, H + 5, 0, 0.5, 0.15, 22, 'metal#c8c8c4', { seg: 7 });
}
function riverBoat(b) {
  // a two-deck restaurant boat moored at the corniche
  b.hull(0, -0.5, 0, 34, 9, 2.0, 'paint#e8e4da', { sheer: 0.4, rim: 'paint#8a2a22', deck: 'wood#9a7450' });
  for (const [y, x0, x1] of [[1.5, -13, 11], [4.3, -10, 7]]) {
    b.facade({ x0, x1, y0: y, z: 3.4, floors: 1, fh: 2.6, bays: Math.round((x1 - x0) / 2.2), wall: 'paint#efe8da', win: 'window', ww: 0.82, wh: 0.66, frame: 'wood#7a4a2a' });
    b.at(0, 0, 0, Math.PI, () => b.facade({ x0: -x1, x1: -x0, y0: y, z: 3.4, floors: 1, fh: 2.6, bays: Math.round((x1 - x0) / 2.2), wall: 'paint#efe8da', win: 'window', ww: 0.82, wh: 0.66, frame: 'wood#7a4a2a' }));
    for (const x of [x0, x1]) b.quad(V(x, y, x > 0 ? 3.4 : -3.4), V(x, y, x > 0 ? -3.4 : 3.4), V(x, y + 2.6, x > 0 ? -3.4 : 3.4), V(x, y + 2.6, x > 0 ? 3.4 : -3.4), 'paint#efe8da');
    b.box(x0 - 0.8, y + 2.6, -3.9, x1 + 0.8, y + 2.78, 3.9, 'paint#8a2a22', { bottom: true });
    for (const s of [-1, 1]) b.railing(V(x0 - 0.5, y + 2.78, s * 3.7), V(x1 + 0.5, y + 2.78, s * 3.7), 0.9, 'wood#6a3a1a', { gap: 0.6 });
  }
  for (let i = 0; i <= 24; i++) for (const s of [-1, 1]) b.box(-13 + i - 0.06, 7.0 + Math.sin((i / 24) * Math.PI) * 1.4, s * 3.0 - 0.06, -13 + i + 0.06, 7.12 + Math.sin((i / 24) * Math.PI) * 1.4, s * 3.0 + 0.06, { l: 'paint', c: ['#ffd27a', '#ff6a4a', '#6ad0ff'][i % 3], glow: 2.4 });
}
// a bronze lion of Qasr al-Nil bridge, sitting on its pylon of stone
function lionPylon(b, statue) {
  b.box(-1.6, -8, -2.4, 1.6, 0.6, 2.4, 'stone#bba88a');
  b.box(-1.25, 0.6, -1.9, 1.25, 3.2, 1.9, 'stone#cdbb9a');
  b.box(-1.45, 3.2, -2.15, 1.45, 3.55, 2.15, 'stone#b8a484');
  b.mesh(statue, 'metal#3e5248', new THREE.Matrix4().makeScale(1.7, 1.7, 1.7).setPosition(0, 3.55, 0));
}
function sittingLion() {
  const c = '#44584c';
  const prims = [
    { a: [0, 0.3, -0.5], b: [0, 0.8, 0.12], r: [0.3, 0.3], sx: 0.85, k: 0.12, c },
    { a: [0, 0.78, 0.22], b: [0, 1.22, 0.4], r: [0.3, 0.2], k: 0.08, c },
    { a: [0, 1.34, 0.45], r: [0.19], k: 0.06, c },
    { a: [0, 1.27, 0.62], r: [0.1], sx: 1.1, k: 0.04, c },
    { a: [0, 1.12, 0.32], r: [0.3], sx: 0.9, k: 0.08, c },
  ];
  for (const s of [-1, 1]) prims.push(
    { a: [s * 0.17, 0.75, 0.3], b: [s * 0.18, 0.1, 0.55], r: [0.13, 0.08], k: 0.05, c }, { a: [s * 0.18, 0.07, 0.55], b: [s * 0.18, 0.06, 0.86], r: [0.075, 0.065], k: 0.03, c },
    { a: [s * 0.26, 0.28, -0.45], b: [s * 0.3, 0.1, 0.0], r: [0.2, 0.09], k: 0.05, c }, { a: [s * 0.13, 1.5, 0.4], r: [0.055], k: 0.02, c },
  );
  return skin(prims, 0.045);
}
function nileBridge(b) {
  // a low steel-and-stone bridge of shallow arches, seen from the corniche; runs along +x
  const steel = 'metal#4a5a50', stone = 'stone#b8a68a';
  for (let x = 0; x < 210; x += 35) {
    for (let i = 0; i < 12; i++) {
      const u0 = i / 12, u1 = (i + 1) / 12, y = (u) => 1.6 + Math.sin(u * Math.PI) * 2.3;
      for (const z of [-5.5, 0, 5.5]) {
        b.beam(V(x + u0 * 35, y(u0), z), V(x + u1 * 35, y(u1), z), 0.55, steel);
        if (i % 2 === 0) b.beam(V(x + u0 * 35, y(u0), z), V(x + u0 * 35, 5.2, z), 0.18, steel);
      }
    }
    b.box(x - 1.8, -8, -7, x + 1.8, 4.2, 7, stone);
  }
  b.box(-4, 5.2, -6.4, 212, 5.9, 6.4, 'concrete#a89e8c', { bottom: true });
  for (const z of [-6.2, 6.2]) { b.railing(V(-4, 5.9, z), V(212, 5.9, z), 1.0, steel, { gap: 2.2, post: 0.1 }); for (let x = 10; x < 210; x += 20) { b.cyl(x, 5.9, z, 0.09, 0.06, 3.4, steel, { seg: 6 }); b.box(x - 0.22, 9.3, z - 0.22, x + 0.22, 9.75, z + 0.22, { l: 'paint', c: '#ffdc9a', glow: 2 }); } }
}
function pigeonTower(b, rnd) {
  // the conical mud dovecotes of the Egyptian countryside
  const mud = 'plaster#b89a74';
  const one = (x, z, r, h) => {
    b.lathe(x, -0.3, z, [[r, 0], [r * 0.92, h * 0.3], [r * 0.74, h * 0.62], [r * 0.45, h * 0.86], [r * 0.16, h], [0.02, h + 0.25]], mud, { seg: 16 });
    for (let j = 1; j < 9; j++) {
      const y = h * (0.14 + j * 0.088), rr0 = r * lerp(0.94, 0.3, (j / 9) ** 1.3);
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * TAU + j * 0.26;
        const p = V(x + Math.sin(a) * rr0 * 0.97, y, z + Math.cos(a) * rr0 * 0.97);
        if ((i + j) % 2) b.box(p.x - 0.09, p.y, p.z - 0.09, p.x + 0.09, p.y + 0.16, p.z + 0.09, 'paint#2c2014');
        else b.beam(p, V(x + Math.sin(a) * (rr0 + 0.42), y + 0.05, z + Math.cos(a) * (rr0 + 0.42)), 0.04, 'wood#6a5030');
      }
    }
  };
  one(0, 0, 1.9, 7.5);
  one(2.9, 0.8, 1.35, 5.6);
  one(-2.5, 1.2, 1.2, 5);
  b.box(-4, -0.3, -2.2, 4.4, 2.6, -0.9, mud);
  for (let i = 0; i < 40; i++) {
    const p = V(rr(rnd, -3.5, 3.8), rr(rnd, 5, 10), rr(rnd, -2, 3));
    const a = rnd() * TAU, s = V(Math.cos(a) * 0.17, 0.05, Math.sin(a) * 0.17);
    b.blade(p, p.clone().add(s), V(p.x, p.y - 0.03, p.z + 0.09), 'paint#d8d4cc');
    b.blade(p, p.clone().sub(s), V(p.x, p.y - 0.03, p.z + 0.09), 'paint#b8b4ac');
  }
}
function mudHouse(b, v, rnd) {
  const w = [8, 6.5, 9][v % 3], h = [3.2, 5.8, 3.4][v % 3], d = 6, mud = ['plaster#c2a37a', 'plaster#b5926a', 'plaster#cdb28c'][v % 3];
  b.facade({ x0: -w / 2, x1: w / 2, y0: 0, z: d / 2, floors: h > 4 ? 2 : 1, fh: h > 4 ? 2.9 : h, bays: 3, wall: mud, win: v % 2 ? 'shutters#3a7a9a' : 'shutters#5a8a5a', ww: 0.34, wh: 0.4, frame: 'wood#4a6a7a', door: 1, doorFill: v % 2 ? 'door#3a6a8a' : 'door#7a5a34', cornice: false });
  for (const s of [-1, 1]) b.quad(V(s * w / 2, 0, s * d / 2), V(s * w / 2, 0, -s * d / 2), V(s * w / 2, h > 4 ? 5.8 : h, -s * d / 2), V(s * w / 2, h > 4 ? 5.8 : h, s * d / 2), mud);
  const top = h > 4 ? 5.8 : h;
  b.quad(V(w / 2, 0, -d / 2), V(-w / 2, 0, -d / 2), V(-w / 2, top, -d / 2), V(w / 2, top, -d / 2), mud);
  b.box(-w / 2, top - 0.05, -d / 2, w / 2, top + 0.12, d / 2, 'plaster#a88a62');
  for (const s of [-1, 1]) b.box(-w / 2, top + 0.12, s * (d / 2) - 0.12, w / 2, top + 0.5, s * (d / 2) + 0.12, mud);
  // fuel and fodder stacked on the roof
  for (let i = 0; i < 160; i++) {
    const x = rr(rnd, -w / 2 + 0.3, w / 2 - 0.3), z = rr(rnd, -d / 2 + 0.3, 0), y = top + 0.1 + rnd() * 0.6 * (1 - Math.abs(x) / w);
    b.beam(V(x, y, z), V(x + rr(rnd, -0.6, 0.6), y + rr(rnd, -0.1, 0.3), z + rr(rnd, -0.5, 0.5)), 0.03, rnd() < 0.5 ? 'thatch#c8aa66' : 'wood#8a7048');
  }
}
// donkey in harness with a flat cart heaped with cut berseem clover (the donkey's legs walk)
function donkeyCart() {
  const grey = '#8a807a', belly = '#cdc6bc', dark = '#3a322c';
  const prims = [
    { a: [0, 0.82, 0.55], b: [0, 0.84, 1.15], r: [0.23, 0.25], sx: 0.78, k: 0.1, c: grey },
    { a: [0, 0.72, 0.62], b: [0, 0.72, 1.08], r: [0.17, 0.18], sx: 0.8, k: 0.06, c: belly },
    { a: [0, 0.92, 1.2], b: [0, 1.27, 1.45], r: [0.15, 0.1], sx: 0.6, k: 0.08, c: grey, rig: [[0, 0, 0, 0], [0.7, 0, 0, 0]] },
    { a: [0, 1.32, 1.5], b: [0, 1.08, 1.82], r: [0.11, 0.06], sx: 0.85, k: 0.04, c: grey, rig: [1, 0, 0, 0] },
    { a: [0, 1.06, 1.83], r: [0.072], k: 0.03, c: belly, rig: [1, 0, 0, 0] },
    { a: [0.07, 1.4, 1.45], b: [0.13, 1.7, 1.38], r: [0.05, 0.018], k: 0.015, c: grey, rig: [1, 0, 0, 0] }, { a: [-0.07, 1.4, 1.45], b: [-0.13, 1.7, 1.38], r: [0.05, 0.018], k: 0.015, c: grey, rig: [1, 0, 0, 0] },
    { a: [0, 1.05, 1.15], b: [0, 1.36, 1.38], r: [0.03, 0.03], sx: 0.4, k: 0.02, c: dark },
    { a: [0, 0.88, 0.36], b: [0, 0.45, 0.24], r: [0.03, 0.028], k: 0.02, c: dark, rig: [[0, 0, 0, 0], [0, 0, 0, 0.8]] },
  ];
  legPrims(prims, { x: 0.12, c: grey, low: '#a89e94', front: [[0.75, 1.12, 0.09], [0.42, 1.14, 0.038], [0.04, 1.15, 0.038]], hind: [[0.82, 0.6, 0.12], [0.46, 0.54, 0.042], [0.04, 0.6, 0.038]] });
  const extras = [];
  const box = (x0, y0, z0, x1, y1, z1, c) => extras.push(rigged(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), c));
  box(-0.75, 0.62, -2.1, 0.75, 0.72, 0.25, '#6a4a2c');
  for (const s of [-1, 1]) {
    box(s * 0.75 - 0.03, 0.72, -2.1, s * 0.75 + 0.03, 1.05, 0.25, '#2a7a8a');
    box(s * 0.3 - 0.03, 0.66, 0.2, s * 0.3 + 0.03, 0.73, 1.2, '#5a3c22');
    extras.push(rigged(new THREE.TorusGeometry(0.42, 0.055, 6, 22).rotateY(Math.PI / 2).translate(s * 0.86, 0.47, -1.1), '#20242a'));
    for (let i = 0; i < 8; i++) extras.push(rigged(new THREE.BoxGeometry(0.03, 0.82, 0.045).rotateX((i / 8) * Math.PI).translate(s * 0.86, 0.47, -1.1), '#8a3a2a'));
  }
  const r = rng(5);
  for (let i = 0; i < 620; i++) {
    const x = rr(r, -0.85, 0.85), z = rr(r, -2.2, 0.15), h = 1.55 - Math.abs(x) * 0.6 - Math.abs(z + 1) * 0.28;
    const y = rr(r, 0.75, Math.max(0.8, h));
    const leaf = new THREE.PlaneGeometry(0.06, 0.34).rotateX(rr(r, -1.6, 1.6)).rotateY(rr(r, 0, TAU)).rotateZ(rr(r, -0.7, 0.7)).translate(x, y, z);
    const g = rigged(leaf, ['#4f8a2c', '#62a03a', '#3e7426', '#77ac48'][i % 4]);
    extras.push(g);
  }
  return beast(prims, extras, 0.03);
}
function camelRest() {
  // a saddle camel couched on the sand, waiting for riders: bright saddle cloths
  const tan = '#c29a66', pale = '#d8bc8c';
  const prims = [
    { a: [0, 0.62, -0.55], b: [0, 0.66, 0.45], r: [0.36, 0.4], sx: 0.8, k: 0.14, c: tan },
    { a: [0, 1.0, -0.12], b: [0, 1.22, -0.16], r: [0.36, 0.18], sx: 0.66, k: 0.2, c: tan },
    { a: [0, 0.66, 0.62], b: [0, 0.52, 1.04], r: [0.25, 0.17], sx: 0.7, k: 0.08, c: tan },
    { a: [0, 0.52, 1.04], b: [0, 0.98, 1.34], r: [0.17, 0.13], sx: 0.72, k: 0.07, c: tan, rig: [[0, 0, 0, 0], [0.5, 0, 0, 0]] },
    { a: [0, 0.98, 1.34], b: [0, 1.5, 1.38], r: [0.13, 0.11], sx: 0.8, k: 0.06, c: tan, rig: [[0.5, 0, 0, 0], [1, 0, 0, 0]] },
    { a: [0, 1.55, 1.42], r: [0.13], sx: 0.9, k: 0.05, c: tan, rig: [1, 0, 0, 0] },
    { a: [0, 1.54, 1.47], b: [0, 1.42, 1.76], r: [0.105, 0.075], sx: 0.85, k: 0.035, c: pale, rig: [1, 0, 0, 0] },
    { a: [0.08, 1.66, 1.36], r: [0.035], k: 0.02, c: tan, rig: [1, 0, 0, 0] }, { a: [-0.08, 1.66, 1.36], r: [0.035], k: 0.02, c: tan, rig: [1, 0, 0, 0] },
  ];
  for (const s of [-1, 1]) prims.push(
    { a: [s * 0.24, 0.42, 0.45], b: [s * 0.27, 0.12, 0.72], r: [0.12, 0.085], k: 0.05, c: tan }, { a: [s * 0.27, 0.09, 0.72], b: [s * 0.25, 0.08, 0.32], r: [0.075, 0.07], k: 0.02, c: tan },
    { a: [s * 0.3, 0.45, -0.5], b: [s * 0.45, 0.14, -0.1], r: [0.16, 0.09], k: 0.05, c: tan }, { a: [s * 0.45, 0.1, -0.1], b: [s * 0.42, 0.08, -0.62], r: [0.075, 0.065], k: 0.02, c: tan },
  );
  const extras = [-1, 1].map((s) => rigged(new THREE.IcosahedronGeometry(0.02, 1).translate(s * 0.11, 1.59, 1.5), '#100a06'));
  // the saddle: a woven rug over the hump, red with yellow and blue bands, and two wooden pommels
  const rug = (z0, z1, c, grow) => {
    const g = surface(14, 1, (u, v) => { const a = (u - 0.5) * 3.7; return V(Math.sin(a) * (0.36 + grow), 0.82 + Math.cos(a) * (0.5 + grow), lerp(z0, z1, v)); }, c);
    const g2 = g.clone(), idx = g2.index.array;
    for (let k = 0; k < idx.length; k += 3) { const t = idx[k + 1]; idx[k + 1] = idx[k + 2]; idx[k + 2] = t; }
    g2.computeVertexNormals();
    for (const q of [g, g2]) { const n = q.attributes.position.count; q.setAttribute('rig', new THREE.BufferAttribute(new Float32Array(n * 4), 4)); extras.push(q); }
  };
  rug(-0.55, 0.3, '#a8201c', 0.02);
  rug(-0.5, -0.42, '#e8b41c', 0.028);
  rug(0.16, 0.24, '#1c4a9a', 0.028);
  rug(-0.16, -0.06, '#2a7a4a', 0.028);
  for (const z of [-0.45, 0.2]) extras.push(rigged(new THREE.CylinderGeometry(0.035, 0.045, 0.36, 8).translate(0, 1.5, z), '#6a3c1c'));
  return beast(prims, extras, 0.048);
}
function hantour(b) {
  // the black horse carriage of Giza and the corniche, hood folded back (the horse is put beside it)
  const black = 'paint#141416';
  prism(b, [[-1.3, 0.75], [-1.45, 1.35], [-0.6, 1.35], [-0.4, 0.95], [0.5, 0.95], [0.7, 1.45], [1.05, 1.45], [1.0, 0.7]], -0.7, 0.7, black, { bevel: 0.08 });
  b.box(-0.6, 1.0, -1.25, 0.6, 1.2, -0.65, 'fabric#8a1c1c');
  for (let i = 0; i < 5; i++) {
    const a = 0.3 + i * 0.32;
    b.quad(V(-0.74, 1.35 + Math.sin(a) * 0.8, -1.1 - Math.cos(a) * 0.55), V(0.74, 1.35 + Math.sin(a) * 0.8, -1.1 - Math.cos(a) * 0.55), V(0.74, 1.35 + Math.sin(a + 0.32) * 0.8, -1.1 - Math.cos(a + 0.32) * 0.55), V(-0.74, 1.35 + Math.sin(a + 0.32) * 0.8, -1.1 - Math.cos(a + 0.32) * 0.55), i % 2 ? 'fabric#1a1a1c' : 'fabric#2a2a2e', { double: true });
  }
  for (const s of [-1, 1]) {
    for (const [z, r] of [[-0.95, 0.55], [0.75, 0.38]]) {
      const g = new THREE.TorusGeometry(r, 0.045, 6, 24).rotateY(Math.PI / 2).translate(s * 0.82, r + 0.04, z);
      b.mesh(g, 'paint#8a1c1c'); g.dispose();
      for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; b.beam(V(s * 0.82, r + 0.04, z), V(s * 0.82, r + 0.04 + Math.sin(a) * r, z + Math.cos(a) * r), 0.028, 'paint#8a1c1c'); }
    }
    b.beam(V(s * 0.45, 0.95, 1.0), V(s * 0.38, 1.0, 2.9), 0.05, 'wood#3a2414');
    b.lathe(s * 0.74, 1.4, 0.72, [[0.04, 0], [0.09, 0.08], [0.08, 0.24], [0.02, 0.32]], { l: 'paint', c: '#ffd98a', glow: 1.6 }, { seg: 7 });
  }
}
function hantourHorse() {
  const bay = '#6e4024', dark = '#1a120c';
  const prims = [
    { a: [0, 1.18, -0.4], b: [0, 1.18, 0.3], r: [0.29, 0.3], sx: 0.8, k: 0.12, c: bay },
    { a: [0, 1.3, 0.42], b: [0, 1.78, 0.84], r: [0.2, 0.11], sx: 0.58, k: 0.1, c: bay, rig: [[0, 0, 0, 0], [0.7, 0, 0, 0]] },
    { a: [0, 1.82, 0.9], b: [0, 1.5, 1.22], r: [0.12, 0.062], sx: 0.8, k: 0.05, c: bay, rig: [1, 0, 0, 0] },
    { a: [0, 1.46, 0.36], b: [0, 1.95, 0.82], r: [0.05, 0.035], sx: 0.45, k: 0.03, c: dark },
    { a: [0.055, 1.92, 0.86], b: [0.085, 2.06, 0.85], r: [0.035, 0.012], k: 0.012, c: bay, rig: [1, 0, 0, 0] }, { a: [-0.055, 1.92, 0.86], b: [-0.085, 2.06, 0.85], r: [0.035, 0.012], k: 0.012, c: bay, rig: [1, 0, 0, 0] },
    { a: [0, 1.35, -0.66], b: [0, 0.65, -0.86], r: [0.06, 0.09], sx: 0.6, k: 0.03, c: dark, rig: [[0, 0, 0, 0], [0, 0, 0, 1]] },
  ];
  legPrims(prims, { x: 0.15, c: bay, low: dark, front: [[1.12, 0.36, 0.11], [0.62, 0.39, 0.045], [0.05, 0.4, 0.045]], hind: [[1.2, -0.45, 0.16], [0.66, -0.6, 0.055], [0.05, -0.5, 0.045]] });
  return beast(prims, [rigged(new THREE.TorusGeometry(0.21, 0.04, 6, 18).translate(0, 1.33, 0.46), '#2a1c10'), rigged(new THREE.ConeGeometry(0.06, 0.2, 8).translate(0, 2.14, 0.84), '#c8201c', [1, 0, 0, 0])], 0.035);
}

// a pyramid as it stands today: courses of blocks, ragged edges; `cap` keeps smooth casing at the top
function pyramid(base, height, { seed = 1, cap = 0, granite = 0 } = {}) {
  const tiers = Math.round(height / 2.1), pos = [], col = [], idx = [], r = rng(seed);
  const stone = new THREE.Color('#c9a56e'), pale = new THREE.Color('#e6d6b4'), red = new THREE.Color('#b8906a'), c = new THREE.Color();
  const quad = (a, b, cc, d, tone) => {
    const n = pos.length / 3;
    for (const p of [a, b, cc, d]) { pos.push(p.x, p.y, p.z); col.push(tone.r, tone.g, tone.b); }
    idx.push(n, n + 1, n + 2, n, n + 2, n + 3);
  };
  const nseg = 18;
  let prev = null;
  const ring = (k, y, smoothFace) => {
    const half = (base / 2) * (1 - k / tiers), out = [];
    for (let side = 0; side < 4; side++) {
      const ca = Math.cos(side * Math.PI / 2), sa = Math.sin(side * Math.PI / 2);
      for (let i = 0; i < nseg; i++) {
        const u = -1 + (2 * i) / nseg;
        const wob = smoothFace || i === 0 ? 0 : (r() - 0.62) * 1.7;
        const x = u * half, z = half + wob;
        out.push(V(x * ca + z * sa, y, -x * sa + z * ca));
      }
    }
    return out;
  };
  for (let k = 0; k < tiers; k++) {
    const y0 = (k / tiers) * height, y1 = ((k + 1) / tiers) * height, top = cap && y0 > height * (1 - cap);
    const low = ring(k, y0, top), high = low.map((p) => V(p.x, y1, p.z));
    const next = ring(k + 1, y1, top);
    for (let i = 0; i < low.length; i++) {
      const j = (i + 1) % low.length;
      c.copy(top ? pale : granite && y0 < height * granite ? red : stone).multiplyScalar(0.9 + r() * 0.2);
      if (top) quad(low[i], low[j], next[j], next[i], c);
      else { quad(low[i], low[j], high[j], high[i], c); quad(high[i], high[j], next[j], next[i], c.clone().multiplyScalar(1.12)); }
    }
    prev = next;
  }
  // the foot goes down into the plateau
  const foot = ring(0, 0, true);
  for (let i = 0; i < foot.length; i++) { const j = (i + 1) % foot.length; quad(V(foot[i].x, -14, foot[i].z), V(foot[j].x, -14, foot[j].z), foot[j], foot[i], stone); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
// the Great Sphinx in metres, facing +z, floor of its quarry at y = 0 (the long forepaws are a part of their own)
function sphinx() {
  const stone = '#c9a169', face = '#c99c66', dark = '#8a6438';
  const parts = [];
  // a skin of rounded-square sections: rows of [along, half width, height] laid along z, standing on the floor
  const at = (rows, t) => {
    const k = Math.min(rows.length - 2, Math.floor(t * (rows.length - 1))), u = t * (rows.length - 1) - k;
    return rows[k].map((v, i) => lerp(v, rows[k + 1][i], u));
  };
  const loaf = (rows, cx, nu, nv, power = 2.7) => surface(nu, nv, (u, v) => {
    const [z, w, h] = at(rows, v), a = u * Math.PI, c = Math.cos(a), s = Math.sin(a);
    return V(cx + w * Math.sign(c) * Math.abs(c) ** (2 / power), s > 1e-6 ? -0.6 + (h + 0.6) * s ** (2 / power) : -0.6, z);
  }, stone);
  // the lion's body: rump, great haunches, the waist, the shoulders and the upright chest
  parts.push(loaf([[-32, 0.1, 0.1], [-31, 4.6, 5], [-28, 7.8, 9], [-23, 9.2, 11.4], [-18, 8, 11], [-13, 6.6, 10.2], [-7, 5.9, 10], [0, 5.8, 10.8], [6, 6.3, 12.2], [10, 5.9, 12.6], [13, 5.2, 11.4], [14.8, 4.6, 9.4], [15.4, 4.2, 9]], 0, 36, 64));
  // the breast is a flat eroded face
  parts.push(surface(22, 24, (u, v) => {
    const k = u * 2 - 1, top = -0.6 + 9.6 * Math.max(0, 1 - Math.abs(k) ** 2.7) ** (1 / 2.7);
    const x = k * 4.2, y = lerp(-0.6, top, v);
    return V(x, y, 15.4 + 0.5 * fbm(x / 1.4, y * 1.3) * (1 - k * k));
  }, stone, { closed: false }));
  for (const s of [-1, 1]) {
    // hind legs folded along the flanks, their paws forward on the floor
    parts.push(loaf([[-27, 0.1, 0.1], [-25.5, 2.4, 6.4], [-21, 3, 7.6], [-17, 2.2, 4.6], [-13, 1.7, 2.9], [-7.6, 1.8, 2.7], [-6.6, 1.3, 2], [-6.4, 0.1, 0.1]], s * 8.4, 18, 30, 2.4));
    // the forelegs running out from the shoulders into the paws
    parts.push(loaf([[2, 0.1, 0.1], [4.5, 2.2, 6.8], [9, 2.3, 6.2], [12.5, 2.1, 4.6], [14.5, 1.95, 3.9], [15, 0.1, 0.1]], s * 4.9, 18, 24, 2.6));
  }
  // the tail brought round over the right haunch
  const tail = new THREE.CatmullRomCurve3([V(-3, 2, -31), V(-8, 1.4, -30.5), V(-11.6, 1.2, -25), V(-12, 1.1, -19), V(-10.8, 0.9, -15)]).getPoints(24);
  parts.push(painted(loftTube(tail, tail.map((_, i) => lerp(1.3, 0.7, i / 24)), { sides: 8 }), stone));
  // closed sections stacked upward: rows of [y, half width, back z, front z]
  const column = (rows, cx, nu, nv, power, colour = stone) => surface(nu, nv, (u, v) => {
    const [y, w, zb, zf] = at(rows, v), a = -u * TAU, c = Math.cos(a), s = Math.sin(a);
    return V(cx + w * Math.sign(c) * Math.abs(c) ** (2 / power), y, (zb + zf) / 2 + ((zf - zb) / 2) * Math.sign(s) * Math.abs(s) ** (2 / power));
  }, colour);
  parts.push(column([[8, 3.6, 7, 14], [10.5, 2.9, 8, 13.4], [12.4, 2.3, 8.8, 13.2], [13.6, 2.2, 9.2, 13.6], [15, 2.3, 9.4, 13.4]], 0, 28, 30, 2.3));
  // the face: brows, long eyes, the broken nose, full lips and a square chin
  const g = (x, w) => Math.exp(-((x / w) ** 2));
  const relief = (x, y) => {
    const ax = Math.abs(x), fx = x / 2.45, fy = (y - 15.6) / 2.9;
    let z = 12.6 + 2.4 * Math.max(0, 1 - fx * fx * 0.62 - fy * fy * 0.55) ** 0.55;
    z += 0.34 * g(y - 17.0 + 0.06 * ax, 0.16) * g(Math.max(0, ax - 1.4), 0.25);      // brow
    z -= 0.42 * g(ax - 0.95, 0.55) * g(y - 16.5, 0.25);                               // eye hollow
    z += 0.3 * g(ax - 0.95, 0.4) * g(y - 16.47, 0.13);                                // eyeball
    z += 0.3 * g(x, 0.24) * clamp01((y - 15.7) * 2.5) * clamp01((16.9 - y) * 2.5);    // what is left of the bridge
    z -= 0.16 * g(x, 0.5) * g(y - 15.45, 0.3);                                        // the scar of the nose
    z += 0.18 * g(ax - 1.2, 0.5) * g(y - 15.7, 0.5);                                  // cheeks
    z += 0.3 * g(x, 0.95) * g(y - 14.68, 0.13) + 0.24 * g(x, 0.72) * g(y - 14.28, 0.14) - 0.22 * g(x, 0.95) * g(y - 14.49, 0.055);
    z += 0.26 * g(x, 0.8) * g(y - 13.55, 0.34);                                       // chin
    return z;
  };
  parts.push(surface(56, 60, (u, v) => {
    const y = lerp(12.9, 17.75, v), t = (y - 15.6) / 2.9;
    const half = 2.45 * Math.max(0.2, 1 - Math.max(0, -t) ** 2.4 * 0.62);
    const x = (u - 0.5) * 2 * half, edge = Math.abs(u - 0.5) * 2;
    return V(x, y, relief(x, y) - 1.1 * clamp01((edge - 0.86) / 0.14) ** 2);
  }, face, { closed: false, tint: (c, p) => {
    const ax = Math.abs(p.x), eye = g(ax - 0.95, 0.48) * g(p.y - 16.47, 0.09), lid = g(ax - 0.95, 0.55) * g(p.y - 16.68, 0.05);
    const line = g(p.x, 0.9) * g(p.y - 14.49, 0.05), nose = g(p.x, 0.42) * g(p.y - 15.42, 0.26);
    c.multiplyScalar(1 - 0.34 * eye - 0.42 * lid - 0.5 * line - 0.16 * nose);
  } }));
  for (const s of [-1, 1]) {
    // ears standing out below the headcloth
    parts.push(column([[14.9, 0.1, 12.5, 13.1], [15.3, 0.3, 12.3, 13.3], [16.4, 0.45, 12.1, 13.4], [17.1, 0.4, 12.2, 13.3], [17.4, 0.1, 12.5, 13]], s * 2.55, 12, 12, 2.2, face));
  }
  // the royal headcloth: flat crown, the two wings flaring behind the ears, the lappets on the chest
  parts.push(column([[17.3, 2.75, 9.2, 14.5], [17.75, 3.05, 8.9, 14.75], [18.6, 2.85, 9, 14.45], [19.5, 2.25, 9.6, 13.7], [20, 1.35, 10.2, 12.9], [20.15, 0.1, 11.4, 11.6]], 0, 40, 26, 2.8));
  const wing = [[10.8, 1.3, 2.9, 13.2, 15.45], [12, 1.45, 3.15, 12.6, 15.1], [13, 1.7, 3.5, 11.2, 14.5], [13.9, 2.1, 4.6, 10.4, 13], [15, 2.4, 4.75, 10.1, 12.6], [16.4, 2.4, 4.3, 10, 12.9], [17.7, 2.2, 3.6, 10, 13.7], [18.7, 1.6, 2.7, 10.4, 13.8], [19.1, 1.2, 1.9, 11, 13]];
  const striped = (c, p) => c.multiplyScalar(p.y < 19 && ((p.y * 2.3) % 1) < 0.42 ? 0.74 : 1.02);
  for (const s of [-1, 1]) {
    parts.push(surface(20, 56, (u, v) => {
      const [y, x0, x1, zb, zf] = at(wing, v), a = -u * TAU, c = Math.cos(a), k = Math.sin(a);
      return V(s * (x0 + x1) / 2 + ((x1 - x0) / 2) * Math.sign(c) * Math.abs(c) ** 0.5, y, (zb + zf) / 2 + ((zf - zb) / 2) * Math.sign(k) * Math.abs(k) ** 0.5);
    }, stone, { tint: striped }));
  }
  // what remains of the cobra on the brow
  parts.push(column([[17.5, 0.34, 14.4, 15.15], [18.1, 0.26, 14.5, 15.05], [18.55, 0.12, 14.5, 14.8]], 0, 8, 4, 2.4, dark));

  // wind and sand have cut the softer beds back: deep grooves at the neck, ledges down the body
  const band = (y, c, w) => Math.exp(-(((y - c) / w) ** 2));
  const cut = (y) => 0.3 * band(y, 2.4, 0.3) + 0.36 * band(y, 4.5, 0.35) + 0.26 * band(y, 6.3, 0.25) + 0.4 * band(y, 8.2, 0.4) + 0.3 * band(y, 10.1, 0.25) + 0.55 * band(y, 11.5, 0.35) + 0.36 * band(y, 12.6, 0.25);
  const flat = parts.map((part, n) => {
    const p = part.attributes.position, m = part.attributes.normal, c = part.attributes.color;
    const carved = n <= 7; // body, breast, legs, tail and neck; the head keeps its carving
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const smoothFace = z > 12 && y > 12.9 && Math.abs(x) < 4.9;
      const d = smoothFace || !carved ? 0.04 * fbm(x * 1.7, y * 1.7 + z) : cut(y + 0.25 * fbm(x / 3, z / 3)) * (0.75 + 0.5 * noise(x / 2.5, z / 2.5)) + 0.28 * fbm(x / 1.6 + y, z / 1.6);
      const nx = m.getX(i), nz = m.getZ(i), len = Math.hypot(nx, nz) || 1, flatness = Math.min(1, len * 1.4);
      p.setX(i, x - (nx / len) * d * flatness);
      p.setZ(i, z - (nz / len) * d * flatness);
      const tone = 1 - (smoothFace ? 0 : 0.34 * clamp01(cut(y) * 1.8)) + 0.16 * (noise(x / 5, y * 1.3 + z / 7) - 0.5) + 0.1 * (noise(x, y * 3 + z) - 0.5);
      c.setXYZ(i, c.getX(i) * tone, c.getY(i) * tone, c.getZ(i) * tone * (y > 12 ? 0.98 : 1));
    }
    part.computeVertexNormals();
    const out = part.index ? part.toNonIndexed() : part.clone();
    for (const name of Object.keys(out.attributes)) if (!['position', 'normal', 'color'].includes(name)) out.deleteAttribute(name);
    part.dispose();
    return out;
  });
  const whole = mergeGeometries(flat);
  flat.forEach((q) => q.dispose());
  return whole;
}

async function cairoInit(assets, kit) {
  const P = partsFor(kit, 'cr'), parts = P.parts;
  const mats = { walk: coat('crwalk', { walk: 5.2 }), stand: coat('crstand') };
  const board = boardMaker(kit);
  const names = ['خان الخليلي', 'عطارة الحسين', 'قهوة المعز', 'نحاس وفضة', 'أقمشة القاهرة', 'فول وطعمية'];
  const signs = names.map((t, i) => board(t, { w: 2.8, h: 0.55, bg: ['#1f4a3a', '#6a2a1a', '#22384a', '#4a3418', '#5a1c2a', '#28522a'][i], fg: '#f4e2b0' }));
  for (let v = 0; v < 4; v++) {
    P.add(`house${v}`, (b) => cairoHouse(b, v, signs[v], kit.rng(21 + v)));
    await kit.breathe();
  }
  P.add('mosque', (b) => cairoMosque(b));
  P.add('gate', (b) => futuhGate(b));
  P.add('minaretFar', (b) => { minaret(b, 0, 0, 0, 34); b.box(-9, -1, -8, 9, 9, 6, 'stone#c8a878'); onionDome(b, -4, 9, -1, 4.2, 'stone#c4aa80', { h: 6, ribs: true }); });
  P.add('souk', (b) => souk(b, kit.rng(31), signs[0]));
  P.add('souk2', (b) => souk(b, kit.rng(37), signs[1]));
  P.add('ahwa', (b) => ahwa(b));
  P.add('bread', (b) => breadCart(b, kit.rng(41)));
  P.add('lamp', (b) => cairoLamp(b));
  P.add('fanous', (b) => {
    // a garland of lanterns strung across the lane: rope with small lamps
    for (let i = 0; i < 9; i++) {
      const x = -6 + i * 1.5, y = -Math.sin((i / 8) * Math.PI) * 0.6, c = ['#ff9a2a', '#ffd060', '#e8503a', '#3ab0a0'][i % 4];
      b.lathe(x, y - 0.55, 0, [[0.03, 0], [0.15, 0.11], [0.13, 0.32], [0.17, 0.36], [0.03, 0.5]], { l: 'paint', c, glow: 1.6 }, { seg: 6, flat: true });
      if (i < 8) b.beam(V(x, y, 0), V(x + 1.5, -Math.sin(((i + 1) / 8) * Math.PI) * 0.6, 0), 0.025, 'paint#2a2016');
    }
  }, { castShadow: false });
  await kit.breathe();
  P.lod('block', (b) => redBlock(b, kit.rng(43), 6, 12, 9, signs[5]), (b) => { b.box(-6, 0, -4.5, 6, 18, 4.5, 'brick#c07452'); for (let j = 1; j <= 6; j++) b.box(-6.1, j * 3 + 0.25, -4.6, 6.1, j * 3 + 0.45, 4.6, 'concrete#bfb4a2'); for (let j = 1; j < 5; j++) for (let x = -4.6; x < 5; x += 3) b.box(x - 0.6, j * 3 + 1.1, 4.5, x + 0.6, j * 3 + 2.6, 4.53, 'window'); });
  P.lod('block2', (b) => redBlock(b, kit.rng(47), 5, 10, 8, signs[3]), (b) => farBlock(b, 10, 8, 15.4, 'brick#c87a56', 3, 'concrete#bfb4a2'));
  P.add('citadel', (b) => citadel(b));
  for (let v = 0; v < 3; v++) { P.lod(`town${v}`, (b) => downtown(b, v, kit.rng(91 + v), signs[[1, 4, 2][v]]), (b) => farBlock(b, [14, 11, 12][v], 9, 4 + [7, 5, 6][v] * 3.1, ['plaster#e8d6b0', 'plaster#dcc4a8', 'plaster#eee0c4'][v], 3.1, 'stone#f0e4c8')); await kit.breathe(); }
  await kit.breathe();
  P.add('rail', (b) => nileRail(b));
  P.add('tower', (b) => cairoTower(b));
  P.add('nboat', (b) => riverBoat(b));
  const lionStatue = sittingLion();
  P.add('lion', (b) => lionPylon(b, lionStatue));
  lionStatue.dispose();
  P.add('bridge', (b) => nileBridge(b));
  await kit.breathe();
  P.add('pigeon', (b) => pigeonTower(b, kit.rng(53)));
  for (let v = 0; v < 3; v++) P.add(`mud${v}`, (b) => mudHouse(b, v, kit.rng(61 + v)));
  P.mesh('donkey', donkeyCart(), mats.walk);
  P.mesh('camel', camelRest(), mats.stand);
  P.mesh('horse', hantourHorse(), mats.stand);
  P.add('hantour', (b) => hantour(b));
  // stand-in the traffic system needs under the name of its own built-in auto rickshaw model
  P.add('kl_autoT', (b) => b.box(-0.6, 0.3, -1.2, 0.6, 1.7, 1.2, 'paint#141416'));
  parts.kl_autoT = parts.cr_kl_autoT;
  await kit.breathe();

  const limestone = seenFar(rockMat({ key: 'pyr', bed: 0.16, grain: 0.55, streak: 0.14, courses: 1.05, block: 2.1 }), 0.3);
  P.mesh('khufu', pyramid(208, 134, { seed: 3 }), limestone);
  await kit.breathe();
  P.mesh('khafre', pyramid(196, 134, { seed: 7, cap: 0.22 }), limestone);
  P.mesh('menkaure', pyramid(100, 62, { seed: 11, granite: 0.2 }), limestone);
  await kit.breathe();
  // the long forepaws, cased in courses of small blocks, with their squared toes
  P.add('paws', (b) => {
    const r = kit.rng(77);
    for (const side of [-1, 1]) {
      const x = side * 4.8;
      for (let row = 0; row < 5; row++) {
        const inset = row === 4 ? 0.5 : row === 3 ? 0.18 : 0;
        for (let z = 13.5; z < 29;) {
          const len = Math.min(rr(r, 1.1, 2.4), 29 - z);
          b.box(x - 1.95 + inset + rr(r, -0.06, 0.06), row * 0.82 - 0.4, z, x + 1.95 - inset + rr(r, -0.06, 0.06), row * 0.82 + 0.39, z + len - 0.04, pick(r, ['stone#d0ac74', 'stone#c49e68', 'stone#d8b680']));
          z += len;
        }
      }
      for (let t = 0; t < 4; t++) {
        const tx = x - 1.95 + t * 0.98;
        prism(b, [[29, -0.4], [31.6, -0.4], [31.6, 1.1], [30.9, 2.0], [29, 2.5]], tx + 0.04, tx + 0.94, 'stone#cca870');
      }
    }
  });
  P.mesh('sphinx', sphinx(), rockMat({ key: 'sphinx', bed: 0.45, bedScale: 6, grain: 0.6, streak: 0.18, streakScale: [3, 0.6, 3], scale: 0.6 }));
  P.add('stele', (b) => {
    // the Dream Stele of red granite standing between the paws, with its little altar
    prism(b, [[15.7, -0.4], [16.15, -0.4], [16.15, 3.5], [15.7, 3.5]], -1.25, 1.25, 'stone#8a5a48');
    wallWithHoles(b, [[-1.25, 3.5], [1.25, 3.5], [1.05, 3.95], [0.55, 4.25], [0, 4.35], [-0.55, 4.25], [-1.05, 3.95]], [], 15.7, 16.15, 'stone#8a5a48');
    for (let y = 0.5; y < 2.8; y += 0.27) for (let x = -1; x < 0.95; x += 0.2) b.box(x, y, 16.15, x + 0.12, y + 0.15, 16.17, 'stone#5a3a30');
    for (const s of [-1, 1]) b.box(s * 0.25, 2.9, 16.15, s * 0.95, 3.45, 16.18, 'stone#6a4438');
    b.box(-0.9, -0.4, 17.2, 0.9, 0.7, 18.2, 'stone#c4a474');
  });
  await kit.breathe();
  for (let i = 0; i < 2; i++) P.mesh(`block${i}s`, boulder(71 + i, 1, 0.8, 1, { detail: 2, colour: '#c8a672', facets: 0.5, rough: 0.12 }), rockMat({ key: 'ruin', bed: 0.2, grain: 0.6, streak: 0.1, scale: 2.5 }));

  P.forest('date', { species: 'datepalm', h: 11, tint: '#e0e8b8' });
  P.forest('date2', { species: 'datepalm', h: 8, tint: '#d8e0a8' });
  P.forest('tree', { species: 'broad', h: 6, tint: '#b8c890' });
  P.lod('cane', (b, far) => sugarCane(b, kit.rng(57), far), { castShadow: false });
  P.tuft('clover', { clump: 'grass_a', h: 0.34, w: 1.1, tint: '#b8f08a' });
  P.tuft('dry', { clump: 'tussock', h: 0.4, tint: '#d8c090' });

  const pave = (f) => f.half + 2.6;
  // two rows of old houses, shoulder to shoulder, stalls and tables before them
  const street = (f) => {
    for (const side of [-1, 1]) {
      let s = f.s0 + 0.5, v = f.k + (side > 0 ? 2 : 0);
      while (s < f.s0 + 80) {
        const i = ((v % 4) + 4) % 4, w = [7.2, 9, 6, 8][i];
        const d = side * (pave(f) + 0.2);
        if (f.free(s + w / 2, d + side * 2, 0.5)) {
          f.put(`cr_house${i}`, s + w / 2, d, { face: 'road', y: f.roadY(s) + 0.1 });
          if (f.rnd() < 0.3) f.put(f.rnd() < 0.5 ? 'cr_souk' : 'cr_souk2', s + w / 2, side * (f.half + 1.5), { face: 'road', y: f.roadY(s) + 0.1, scale: 0.85 });
          else if (f.rnd() < 0.2) f.put('cr_ahwa', s + w / 2, side * (f.half + 1.4), { face: 'road', y: f.roadY(s) + 0.1 });
        }
        s += w + 0.05; v++;
      }
      // what stands behind the front row
      for (let q = f.s0 + 10; q < f.s0 + 80; q += 26) if (f.free(q, side * 20, 6)) f.put(f.rnd() < 0.55 ? 'cr_block2' : 'cr_block', q + f.rnd() * 6, side * rr(f.rnd, 19, 26), { face: 'road', y: f.roadY(q) - 0.3 });
    }
    every(f, 23, 5, (s) => f.put('cr_fanous', s, 0, { y: f.roadY(s) + 5.6, face: 'driver', scale: [(f.half + 2.7) / 6, 1, 1] }));
    if (f.k % 3 === 1) f.put('cr_minaretFar', f.s0 + 40, (f.k % 2 ? 1 : -1) * 38, { face: 'road', y: f.roadY(f.s0) - 0.5 });
  };
  const populate = (f) => {
    const id = f.segmentAt(f.s0 + 40).id;
    if (id === 'muizz') street(f);
    else if (id === 'citadel') {
      // the right side is packed with the brick quarters; the left stays low so the Citadel stands clear above
      const tint = ['#ffffff', '#f4e4d4', '#e0ccb8', '#c8b4a4', '#fff0dc', '#d8d0c4'];
      for (let s = f.s0 + 7; s < f.s0 + 80; s += 13) {
        const d = pave(f) + 5.5 + f.rnd() * 3;
        if (f.free(s, d, 4)) {
          const k = f.rnd();
          if (k < 0.34) f.put(`cr_house${f.rnd() * 4 | 0}`, s, pave(f) + 4, { face: 'road', y: f.roadY(s) - 0.1 });
          else if (k < 0.56) f.put(`cr_town${1 + (f.rnd() * 2 | 0)}`, s, d + 2, { face: 'road', y: f.roadY(s) - 0.3, scale: [1, rr(f.rnd, 0.55, 0.8), 1], color: tint[f.rnd() * 6 | 0] });
          else f.put(k < 0.8 ? 'cr_block' : 'cr_block2', s, d + rr(f.rnd, -1, 2), { face: 'road', y: f.roadY(s) - 0.3, rot: rr(f.rnd, -0.12, 0.12), scale: [rr(f.rnd, 0.85, 1.1), rr(f.rnd, 0.6, 1.1), 1], color: tint[f.rnd() * 6 | 0] });
        }
        const d2 = rr(f.rnd, 30, 60);
        if (f.free(s, d2, 5)) f.put('cr_block', s + 4, d2, { rot: f.rnd() * 6, y: f.roadY(s) - 1 });
        const dl = -(pave(f) + 6 + f.rnd() * 12);
        if (f.rnd() < 0.5 && f.free(s, dl, 4)) f.put(`cr_house${f.rnd() * 4 | 0}`, s, dl, { face: 'road', y: f.roadY(s) - 1.2, scale: [0.9, 0.55, 0.9] });
        else if (f.free(s, dl, 2)) f.put(f.rnd() < 0.5 ? 'cr_tree' : 'cr_date2', s, dl, { rot: f.rnd() * 6 });
      }
      if (f.k % 2 === 0) f.put('cr_minaretFar', f.s0 + 24, 36, { face: 'road', y: f.roadY(f.s0) - 0.5 });
      every(f, 34, 0, (s) => f.put('cr_lamp', s, f.half + 0.9, { face: 'along', y: f.roadY(s) + 0.1 }));
    } else if (id === 'nile') {
      for (let s = f.s0 + 2; s < f.s0 + 80; s += 4) f.put('cr_rail', s, f.half + 3.2, { rot: Math.PI / 2 + f.heading(s), y: f.roadY(s) + 0.1 });
      every(f, 26, 8, (s) => f.put('cr_lamp', s, f.half + 2.4, { face: 'along', y: f.roadY(s) + 0.1 }));
      for (let s = f.s0 + 7; s < f.s0 + 80; s += 16) {
        if (f.free(s, -f.half - 9, 4)) f.put(`cr_town${f.rnd() * 3 | 0}`, s, -(f.half + 12 + f.rnd() * 5), { face: 'road', y: f.roadY(s) - 0.3, scale: [1, rr(f.rnd, 0.82, 1.18), 1], color: ['#ffffff', '#f0e0cc', '#e0d4c4', '#fff4e4', '#dcc8b8'][f.rnd() * 5 | 0] });
      }
    } else if (id === 'fields') {
      for (let i = 0; i < 2; i++) {
        const s = f.s0 + 10 + i * 40 + f.rnd() * 14, side = i % 2 ? 1 : -1, d = side * rr(f.rnd, 24, 60);
        if (f.rnd() < 0.75 && f.free(s, d, 9)) {
          f.reserve(s - 8, s + 8, d - 8, d + 8);
          for (let k = 0; k < 3; k++) f.put(`cr_mud${k}`, s + (k - 1) * 8, d + (k % 2) * side * 6, { face: 'road', rot: rr(f.rnd, -0.2, 0.2) });
          f.put('cr_date', s + 9, d + side * 3, { rot: f.rnd() * 6 });
          if (f.rnd() < 0.45) f.put('cr_pigeon', s - 11, d - side * 2, { face: 'road' });
        }
      }
    } else if (id === 'giza') {
      for (let i = 0; i < 16; i++) {
        const s = f.s0 + f.rnd() * 80, d = (f.rnd() < 0.5 ? -1 : 1) * (f.half + 2 + f.rnd() * f.rnd() * 55);
        if (f.free(s, d, 1)) f.put(`cr_block${i % 2}s`, s, d, { scale: 0.1 + f.rnd() * f.rnd() * 0.9, rot: f.rnd() * 6, sink: 0.05 });
      }
      every(f, 40, 0, (s) => f.put('cr_lamp', s, -(f.half + 1.2), { face: 'along' }));
    }
  };

  const still = (f, name, s, d, o = {}) => f.put(`cr_${name}`, s, d, { ...o });
  const events = {
    khan: (f) => {
      // Khan el-Khalili opening off the lane: stalls two deep under strings of lamps
      for (let i = 0; i < 4; i++) for (const side of [-1, 1]) {
        f.put(i % 2 ? 'cr_souk' : 'cr_souk2', f.at + i * 5 + 1, side * (f.half + 1.7), { face: 'road' });
        if (i < 3) f.put('cr_house' + ((i + (side > 0 ? 1 : 0)) % 4), f.at + i * 9 + 3, side * (f.half + 5), { face: 'road' });
      }
      for (let i = 0; i < 6; i++) f.put('cr_fanous', f.at + i * 4, 0, { y: f.roadY(f.at) + 4.6 + (i % 2) * 0.5, face: 'driver', scale: [(f.half + 2.5) / 6, 1, 1] });
    },
    gate: (f) => { f.put('cr_gate', f.at + 4, 0, { face: 'driver', y: f.roadY(f.at + 4) }); },
    mosque: (f, q) => { f.put('cr_mosque', f.at + 14, q.side * (pave(f) + 1), { face: 'road' }); f.put('cr_bread', f.at - 6, q.side * (f.half + 1.6), { face: 'road' }); },
    ahwa: (f, q) => {
      for (let i = 0; i < 4; i++) f.put('cr_ahwa', f.at + i * 3.4, q.side * (f.half + 1.4), { face: 'road', y: f.roadY(f.at) + 0.1 });
      f.put('cr_house0', f.at + 5, q.side * (pave(f) + 0.2), { face: 'road' });
    },
    bread: (f, q) => { for (let i = 0; i < 3; i++) f.put('cr_bread', f.at + i * 3, q.side * (f.half + 1.5), { face: 'road', rot: rr(f.rnd, -0.3, 0.3), y: f.roadY(f.at) + 0.1 }); },
    citadel: (f, q) => {
      const s = f.at + 330, d = -172;
      f.put('cr_citadel', s, d, { y: f.roadY(s) + 26, rot: Math.PI / 2 - 0.35 });
      // the limestone spur it stands on
      for (let i = 0; i < 26; i++) {
        const ss = s + rr(f.rnd, -90, 90), dd = d + rr(f.rnd, 12, 60);
        f.put(`cr_block${i % 2}s`, ss, dd, { y: f.roadY(s) - 4 + rr(f.rnd, 0, 9), scale: [rr(f.rnd, 9, 20), rr(f.rnd, 7, 16), rr(f.rnd, 9, 18)], rot: f.rnd() * 6 });
      }
    },
    felucca: (f) => {
      const list = [];
      f.put('cr_nboat', f.at + 30, f.half + 14, { rot: Math.PI / 2 + f.heading(f.at), y: f.level });
      return movers(f, parts, list);
    },
    tower: (f) => {
      f.put('cr_tower', f.at + 430, 300, { y: f.level + 3 });
      for (let i = 0; i < 26; i++) f.put(`cr_town${i % 3}`, f.at + rr(f.rnd, 150, 620), rr(f.rnd, 300, 400), { rot: -Math.PI / 2 + rr(f.rnd, -0.3, 0.3), y: f.level + 1 });
      for (let i = 0; i < 40; i++) f.put(i % 3 ? 'cr_tree' : 'cr_date', f.at + rr(f.rnd, 150, 620), rr(f.rnd, 268, 290), { y: f.level + 1.2, rot: f.rnd() * 6, scale: 1.2 });
    },
    qasr: (f) => {
      f.put('cr_bridge', f.at, f.half + 6, { y: f.roadY(f.at) - 5.6, rot: f.heading(f.at) });
      for (const ds of [-9, 9]) { f.put('cr_lion', f.at + ds, f.half + 4.8, { face: 'road' }); f.put('cr_lion', f.at + ds, -(f.half + 4.8), { face: 'road' }); }
    },
    promenade: (f) => {
      for (let i = 0; i < 6; i++) f.put('cr_date', f.at + i * 8, f.half + 2.1, { rot: f.rnd() * 6, y: f.roadY(f.at) });
      f.put('cr_bread', f.at + 12, -(f.half + 1.6), { face: 'road' });
      const horseS = f.at + 30, d = -(f.half + 1.6);
      f.put('cr_hantour', horseS, d, { face: 'along', y: f.roadY(horseS) + 0.1 });
      f.put('cr_horse', horseS + 2.4, d, { face: 'along', y: f.roadY(horseS) + 0.1 });
    },
    dovecote: (f, q) => {
      const d = q.side * 17;
      f.put('cr_pigeon', f.at, d, { face: 'road', scale: 1.15 });
      f.put('cr_pigeon', f.at + 13, d + q.side * 6, { face: 'road', scale: 0.9 });
      f.put('cr_mud1', f.at - 11, d + q.side * 2, { face: 'road' });
      f.put('cr_date', f.at + 6, d + q.side * 5, {});
      f.put('cr_date2', f.at - 4, d - q.side * 3, {});
    },
    donkey: (f) => {
      const list = [
        { part: 'cr_donkey', s: f.at, d: f.half + 1.2, step: null },
        { part: 'cr_donkey', s: f.at + 34, d: f.half + 1.3, step: null },
      ];
      const made = movers(f, parts, list);
      // they plod along the verge the way the traffic goes
      const meshes = f.group.children.filter((m) => m.geometry === parts.cr_donkey.geometry);
      return {
        update: (fr) => {
          made.update(fr);
          meshes.forEach((m, i) => {
            const s = f.at + i * 34 + ((fr.t * 1.3) % 40);
            m.position.set(f.roadX(s) + f.half + 1.25, f.roadY(s) - 0.12, -(s - f.zero));
            m.rotation.y = Math.PI + f.heading(s);
          });
        },
      };
    },
    village: (f, q) => {
      const side = q.side;
      for (let i = 0; i < 5; i++) f.put(`cr_mud${i % 3}`, f.at + i * 9, side * (10 + (i % 2) * 3), { face: 'road', rot: rr(f.rnd, -0.15, 0.15) });
      for (let i = 0; i < 6; i++) f.put(i % 2 ? 'cr_date' : 'cr_date2', f.at + i * 8 - 3, side * rr(f.rnd, 16, 24), { rot: f.rnd() * 6 });
      f.put('cr_bread', f.at + 14, side * 6, { face: 'road' });
    },
    pyramids: (f) => {
      // They stand beyond the end of the drive, so that they grow ahead of the car all the way: Khufu to the
      // left, Khafre with its cap further on, little Menkaure and the queens' pyramids to the right
      const y = f.roadY(f.at);
      f.put('cr_khufu', f.at + 1080, -225, { y: y - 1, rot: 0.18 });
      f.put('cr_khafre', f.at + 1720, -125, { y: y + 4, rot: 0.2 });
      f.put('cr_menkaure', f.at + 1820, 175, { y: y + 2, rot: 0.16 });
      for (const [ds, d, k] of [[1620, 118, 0.34], [1690, 160, 0.3], [1560, 80, 0.28]]) f.put('cr_menkaure', f.at + ds, d, { y, rot: 0.16, scale: k });
    },
    sphinx: (f) => {
      // it looks out towards the road and the oncoming car
      for (const name of ['sphinx', 'paws', 'stele']) f.put(`cr_${name}`, f.at + 420, -52, { y: f.roadY(f.at) - 1.4, rot: 0.75 });
      for (let i = 0; i < 16; i++) f.put(`cr_block${i % 2}s`, f.at + rr(f.rnd, 370, 450), -rr(f.rnd, 18, 30), { scale: rr(f.rnd, 0.8, 2), rot: f.rnd() * 6 });
    },
    camelrank: (f, q) => {
      for (let i = 0; i < 5; i++) still(f, 'camel', f.at + i * 4.2, q.side * (9 + (i % 2) * 2.2), { rot: q.side > 0 ? -1.5 - rr(f.rnd, -0.5, 0.5) : 1.5 + rr(f.rnd, -0.5, 0.5), scale: rr(f.rnd, 0.95, 1.1) });
    },
    hantour: (f, q) => {
      for (let i = 0; i < 2; i++) {
        const s = f.at + i * 12, d = q.side * (f.half + 2.2);
        f.put('cr_hantour', s, d, { face: 'along' });
        f.put('cr_horse', s + 2.4, d, { face: 'along' });
      }
    },
  };

  return {
    parts, populate, events,
    update: ({ t }) => { clock.value = t; },
    backdrop(b) {
      // the far bank of the city: a jumble of pale towers and blocks in the dust
      b.skyline({ seed: 81, count: 240, height: [14, 60], width: [18, 46], colours: ['#c8a888', '#b89880', '#d8c4a4', '#a89484'], haze: 0.5, spread: 1.3, near: 1100, depth: 800, spires: 0.04 });
      b.range({ r0: 2000, r1: 2900, na: 360, nr: 12, height: (x, z, th, t) => b.crest(t, x, z) * Math.max(0, 30 + 50 * b.fbm(x / 800, z / 800)) * b.sunGap(th, 0.3) },
        { rock: '#b89a70', rock2: '#a8906a', haze: 0.66, bump: 0.6 }, -28);
    },
  };
}

const crStreet = sides(flat({ drop: 0.1, rough: 0.1 }));
const crHill = (s, a, ry, level, side) => ry - 0.3 + (side < 0 ? 26 * smooth(70, 160, a) * smooth(1350, 1500, s) * (1 - smooth(2150, 2300, s)) : 0) + 0.3 * fbm(s / 40, a / 40) * smooth(12, 30, a);
const crNile = sides(flat({ drop: 0.2, rough: 0.2 }), lake({ from: 8.5, shore: 2.5, width: 250, depth: 5, far: 6 }));
const crDesert = sides(hills({ amp: 4, from: 60, reach: 120, scale: 170 }));

const CAIRO = {
  id: 'eg-cairo', country: 'Ai Cập', name: 'Cairo – Giza', flag: '🇪🇬', continent: 'africa',
  blurb: 'Phố cổ al-Muizz, Thành Saladin, thuyền felucca trên sông Nile và kim tự tháp Giza',
  leftHand: false, kind: ['city', 'river', 'desert'], season: 'winter',
  road: { lanes: 2, laneWidth: 3, shoulder: 0.3, surface: 'asphalt', markings: { centre: 'dashed-white', edge: 'none' }, bend: 0.22, height: (s) => 7 + 0.6 * Math.sin(s / 310) + 3.5 * smooth(4400, 4900, s) },
  water: { level: 2.6, color: '#3e6a5e', mix: 0.7, waves: 0.18 },
  times: { sunset: 5, day: 3, night: 2, dawn: 2 },
  weather: { clear: 8, overcast: 1, rain: 0.1, fog: 0.8 },
  air: { tint: '#dcc29c', mix: 0.18, near: 220, far: 2400 },
  life: [],
  traffic: { density: 0.6, mix: { sedan: 4, minivan: 3, pickup: 1.5, bus: 1, moto: 2, hatch: 2, taxi: 0 }, local: [{ id: 'toktok', part: 'kl_autoT', kmh: 30, share: 1.4, lane: 'edge', reason: 'Tuk tuk (toktok) chở khách khắp các khu phố Cairo và Giza' }] },
  people: { density: 0.6, dress: ['áo galabeya dài', 'khăn trùm hijab', 'sơ mi quần tây', 'khăn quấn đầu của nông dân'], activities: ['uống trà ở quán ahwa', 'bán bánh mì baladi', 'đội khay bánh trên đầu đạp xe', 'mặc cả ở chợ', 'câu cá trên bờ sông Nile', 'dắt lạc đà'] },
  signs: { style: 'vienna', name: 'القاهرة', alt: 'Cairo' },
  authentic: {
    gate: 'Bab al-Futuh, cổng thành phía bắc thời Fatimid, mở đầu phố al-Muizz',
    khan: 'Chợ Khan el-Khalili bán đèn lồng fanous bằng đồng và gia vị từ thời Mamluk',
    mosque: 'Phố al-Muizz dày đặc thánh đường Mamluk với cổng muqarnas, đá sọc và tháp ba tầng',
    ahwa: 'Quán ahwa vỉa hè với bàn mặt đá, trà và shisha',
    bread: 'Bánh mì dẹt baladi xếp trên giá lá cọ là cảnh hằng ngày',
    citadel: 'Thành Saladin với thánh đường Muhammad Ali, hai tháp mảnh nhìn khắp Cairo',
    felucca: 'Thuyền nhà hàng neo ở bờ sông Nile',
    boats: 'Thuyền buồm felucca trên sông Nile',
    tower: 'Tháp Cairo hình hoa sen trên đảo Gezira',
    qasr: 'Cầu Qasr al-Nil với những tượng sư tử đồng ở hai đầu',
    promenade: 'Đường Corniche ven sông: chà là, xe ngựa hantour và hàng rong',
    dovecote: 'Tháp nuôi bồ câu bằng đất nung hình nón của làng quê Ai Cập',
    donkey: 'Xe lừa chở cỏ ba lá berseem về làng',
    village: 'Làng nhà gạch bùn giữa ruộng mía và chà là ven Nile',
    animals: 'Trâu nước, bò và lạc đà ở vùng này',
    birds: 'Cò trắng ruộng và bồ câu',
    pyramids: 'Ba kim tự tháp Khufu, Khafre (còn lớp ốp ở đỉnh) và Menkaure trên cao nguyên Giza',
    sphinx: 'Tượng Nhân sư lớn canh trước kim tự tháp Khafre',
    camelrank: 'Lạc đà phủ thảm đỏ chờ khách ở Giza',
    hantour: 'Xe ngựa mui đen chở khách quanh Giza',
  },
  route: {
    length: 6400, limit: 45, blend: 100,
    segments: [
      { at: 0, id: 'muizz', name: 'Phố cổ al-Muizz', people: { density: 0.85 }, terrain: crStreet, pavement: 2.6, kerb: '#c8b694', ground: { land: ['paving', [1.0, 0.9, 0.74]], pave: ['paving', [1.05, 0.94, 0.76]] }, plants: [] },
      { at: 1250, id: 'citadel', name: 'Dưới chân Thành Saladin', terrain: sides(crHill), pavement: 2.2, kerb: '#c8b694', ground: { land: ['soil', [1.2, 1.02, 0.78]], pave: ['paving', [0.95, 0.86, 0.72]] }, plants: [{ kind: 'cr_tree', every: 31, d: [7.2, 7.8] }] },
      { at: 2250, id: 'nile', name: 'Đường Corniche bên sông Nile', terrain: crNile, pavement: 2.6, kerb: '#c8b694', ground: { land: ['paving', [0.95, 0.86, 0.72]], pave: ['paving', [1.05, 0.95, 0.8]], shore: ['soil', [0.7, 0.65, 0.45]] }, plants: [{ kind: 'cr_date', every: 34, d: [7.4, 8], side: 'left' }, { kind: 'cr_tree', every: 17, d: [9, 11], side: 'left' }] },
      { at: 3550, id: 'fields', name: 'Ruộng đồng châu thổ', terrain: sides(flat({ drop: 0.7, rough: 0.15 })), ground: { verge: ['soil', [1.0, 0.88, 0.66]], land: ['meadow', [0.8, 1.15, 0.5]] }, plants: [
        { kind: 'cr_cane', per100: 150, d: [8, 22], side: 'left', scale: [0.85, 1.15] }, { kind: 'cr_clover', per100: 300, d: [5, 26], side: 'right' }, { kind: 'cr_clover', per100: 90, d: [24, 44], side: 'left' },
        { kind: 'cr_date', per100: 3.2, d: [6, 90] }, { kind: 'cr_date2', per100: 3, d: [8, 60] }, { kind: 'cr_tree', per100: 1.6, d: [10, 110] },
      ] },
      { at: 4650, id: 'giza', name: 'Cao nguyên Giza', terrain: crDesert, ground: { verge: ['soil', [1.35, 1.14, 0.84]], land: ['sand', [1.12, 0.98, 0.76]] }, plants: [{ kind: 'cr_dry', per100: 8, d: [6, 40] }, { kind: 'cr_date', per100: 0.4, d: [30, 70] }] },
    ],
    events: [
      { at: 62, span: 8, kind: 'gate', name: 'Cổng Bab al-Futuh', clear: [-30, 30], lead: 900, trail: 120 },
      { at: 140, span: 40, kind: 'mosque', name: 'Thánh đường Mamluk trên phố al-Muizz', params: { side: -1 }, clear: [-30, -4] },
      { at: 340, span: 16, kind: 'ahwa', name: 'Quán cà phê vỉa hè', params: { side: 1 }, clear: [4, 16] },
      { at: 500, span: 40, kind: 'khan', name: 'Chợ Khan el-Khalili', clear: [[-16, -4], [4, 16]] },
      { at: 700, span: 10, kind: 'bread', name: 'Hàng bánh mì baladi', params: { side: -1 }, clear: [-7, -4] },
      { at: 860, span: 40, kind: 'mosque', name: 'Cổng muqarnas và tháp ba tầng', params: { side: 1 }, clear: [4, 30] },
      { at: 1070, span: 40, kind: 'khan', name: 'Hàng đèn đồng', clear: [[-16, -4], [4, 16]] },
      { at: 1280, span: 30, kind: 'birds', name: 'Đàn bồ câu trên mái phố cổ', params: { species: 'pigeon', d: -18, count: 30 } },
      { at: 1500, span: 120, kind: 'citadel', name: 'Thành Saladin và thánh đường Muhammad Ali', lead: 1400, trail: 450, clear: [-240, -30] },
      { at: 1820, span: 16, kind: 'ahwa', name: 'Quán trà góc phố', params: { side: -1 }, clear: [-16, -4] },
      { at: 2040, span: 40, kind: 'mosque', name: 'Thánh đường dưới chân thành', params: { side: 1 }, clear: [4, 30] },
      { at: 2300, span: 40, kind: 'promenade', name: 'Đường Corniche' },
      { at: 2520, span: 60, kind: 'boats', name: 'Thuyền felucca trên sông Nile', params: { type: 'felucca', d: 55, count: 6, spread: 150 } },
      { at: 2720, span: 60, kind: 'felucca', name: 'Thuyền nhà hàng bên bờ', clear: [6, 30] },
      { at: 2900, span: 30, kind: 'tower', name: 'Tháp Cairo trên đảo Gezira', lead: 1200, trail: 350 },
      { at: 3130, span: 30, kind: 'qasr', name: 'Cầu Qasr al-Nil và những con sư tử', lead: 800, trail: 250 },
      { at: 3360, span: 60, kind: 'boats', name: 'Đoàn felucca đón gió', params: { type: 'felucca', d: 40, count: 5, spread: 110 } },
      { at: 3600, span: 30, kind: 'dovecote', name: 'Tháp bồ câu', params: { side: 1 }, clear: [8, 30] },
      { at: 3800, span: 50, kind: 'donkey', name: 'Xe lừa chở cỏ', clear: [3.5, 6] },
      { at: 3990, span: 40, kind: 'animals', name: 'Đàn trâu nước', params: { species: 'water_buffalo', d: -17, count: 6 }, clear: [-34, -9] },
      { at: 4160, span: 45, kind: 'village', name: 'Làng gạch bùn', params: { side: -1 }, clear: [-32, -6] },
      { at: 4350, span: 40, kind: 'birds', name: 'Cò trắng trên ruộng', params: { species: 'egret', d: 18, count: 16 } },
      { at: 4550, span: 30, kind: 'dovecote', name: 'Tổ bồ câu bằng đất', params: { side: -1 }, clear: [-30, -8] },
      { at: 4720, span: 40, kind: 'pyramids', name: 'Kim tự tháp Giza', lead: 2400, trail: 2400 },
      { at: 4930, span: 24, kind: 'camelrank', name: 'Lạc đà phủ thảm chờ khách', params: { side: 1 }, clear: [6, 16] },
      { at: 5140, span: 26, kind: 'hantour', name: 'Xe ngựa Giza', params: { side: -1 }, clear: [-9, -3] },
      { at: 5340, span: 450, kind: 'sphinx', name: 'Tượng Nhân sư', lead: 1300, trail: 300, clear: [-90, -12] },
      { at: 5600, span: 24, kind: 'camelrank', name: 'Đoàn lạc đà nghỉ chân', params: { side: -1 }, clear: [-16, -6] },
      { at: 5750, span: 60, kind: 'animals', name: 'Đàn lạc đà đi trên cát', params: { species: 'camel', d: 24, count: 7 }, clear: [12, 44] },
      { at: 5980, span: 26, kind: 'hantour', name: 'Xe ngựa dưới chân kim tự tháp', params: { side: 1 }, clear: [3, 9] },
      { at: 6170, span: 24, kind: 'camelrank', name: 'Lạc đà bên đường', params: { side: -1 }, clear: [-16, -6] },
      { at: 6300, span: 40, kind: 'birds', name: 'Chim én lượn trên cao nguyên', params: { species: 'swallow', d: -20, count: 20 } },
    ],
  },
  init: cairoInit,
};

/* ################################ MARRAKECH and the High Atlas to Aït Benhaddou ################################ */
const MA_PINK = ['#c8785a', '#bd6c50', '#d08a66', '#b4644a'];
// horseshoe arch outline as [x, y] pairs
const horseshoe = (x, w, spring, foot = 0.01, n = 14) => {
  const r = w / 2 / Math.cos(0.36), out = [[x - w / 2, foot], [x + w / 2, foot]];
  for (let i = 0; i <= n; i++) { const a = -0.36 + (i / n) * (Math.PI + 0.72); out.push([x + Math.cos(a) * r, spring + Math.sin(a) * r]); }
  return out;
};
function riad(b, v, rnd, sign) {
  // a house of the medina: earthen walls in three shades of rose, shops under horseshoe arches, grilled
  // windows with painted shutters, and on the roof the terraces where people sit over mint tea
  const w = [8, 6.5, 10][v], h = [7.2, 6.4, 8][v], d = 6, wall = tinted(`plaster${MA_PINK[v]}`), trim = 'plaster#e8cdb0';
  const shade = () => pick(rnd, ['#7a2e22', '#2a6a5a', '#b4762a', '#e4d8c0', '#8a3a48']);
  // the ground floor: arched openings with deep shops behind
  const n = [3, 2, 4][v], bw = w / n, holes = [];
  for (let i = 0; i < n; i++) holes.push(horseshoe(-w / 2 + (i + 0.5) * bw, Math.min(1.7, bw * 0.66), 1.9, 0.02));
  wallWithHoles(b, [[-w / 2, -0.4], [w / 2, -0.4], [w / 2, 3.5], [-w / 2, 3.5]], holes, -0.3, 0, { ...wall, glow: 0.07, glowColor: '#ffa050' });
  const house = v === 1 ? 1 : -1;
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + (i + 0.5) * bw, aw = Math.min(1.7, bw * 0.66);
    if (i === house) { // one is the door of a house: studded cedar under a hood of green tiles
      b.quad(V(x - aw / 2 - 0.05, 0, -0.26), V(x + aw / 2 + 0.05, 0, -0.26), V(x + aw / 2 + 0.05, 2.9, -0.26), V(x - aw / 2 - 0.05, 2.9, -0.26), v % 2 ? 'door#3a5a48' : 'door#8a5230');
      for (let k = 0; k < 16; k++) ball(b, x - 0.45 + (k % 4) * 0.3, 0.5 + Math.floor(k / 4) * 0.45, -0.25, 0.03, 'metal#3a3028', { seg: 4, steps: 2 });
      prism(b, [[0, 3.05], [0.5, 3.0], [0.02, 3.45]], x - aw / 2 - 0.25, x + aw / 2 + 0.25, 'darktile#4a9a72');
      continue;
    }
    b.quad(V(x - aw / 2 - 0.1, 0, -0.75), V(x + aw / 2 + 0.1, 0, -0.75), V(x + aw / 2 + 0.1, 2.95, -0.75), V(x - aw / 2 - 0.1, 2.95, -0.75), 'shop');
    // goods stacked and hung in the mouth of the shop: slippers, baskets, brass, cloth
    if (rnd() < 0.5) for (let k = 0; k < 10; k++) b.lathe(x - aw / 2 + 0.2 + (k % 5) * ((aw - 0.4) / 4), 1.45 + Math.floor(k / 5) * 0.42, -0.12, [[0.02, 0], [0.09, 0.05], [0.1, 0.17], [0.04, 0.24]], `fabric${pick(rnd, ['#e8b820', '#c8321c', '#f0e8d8', '#2a6a5a', '#d8641c'])}`, { seg: 6 });
    else for (let k = 0; k < 3; k++) { const gx = x - aw / 2 + 0.12 + k * (aw - 0.24) / 3; b.quad(V(gx, 0.95, -0.1), V(gx + (aw - 0.4) / 3, 0.95, -0.1), V(gx + (aw - 0.4) / 3, 2.35, -0.2), V(gx, 2.35, -0.2), `fabric${pick(rnd, ['#a8281c', '#23386a', '#e0d4bc', '#c4581c', '#2a6a4a'])}`); }
    b.box(x - aw / 2 + 0.05, 0, -0.1, x + aw / 2 - 0.05, 0.55, 0.45, 'wood#8a5a34');
    for (let k = 0; k < 4; k++) b.lathe(x - aw / 2 + 0.25 + k * (aw - 0.5) / 3, 0.55, 0.18, [[0.13, 0], [0.17, 0.1], [0.14, 0.14]], pick(rnd, ['thatch#b8904c', 'metal#c8a03c', 'paint#b85a2a', 'paint#2a5a9a']), { seg: 7 });
    if (rnd() < 0.75) b.quad(V(x - aw / 2 - 0.2, 2.72, 1.25), V(x + aw / 2 + 0.2, 2.72, 1.25), V(x + aw / 2 + 0.2, 3.3, 0.04), V(x - aw / 2 - 0.2, 3.3, 0.04), `fabric${shade()}`, { double: true });
    b.lathe(x, 2.3, 0.3, [[0.03, 0], [0.11, 0.09], [0.1, 0.22], [0.02, 0.32]], { l: 'paint', c: '#ffc46a', glow: 2.6 }, { seg: 6, flat: true });
  }
  // the floor above
  b.quad(V(-w / 2, 3.5, -0.3), V(w / 2, 3.5, -0.3), V(w / 2, 3.5, 0), V(-w / 2, 3.5, 0), wall);
  b.facade({ x0: -w / 2, x1: w / 2, y0: 3.5, z: 0, floors: 1, fh: h - 3.5, bays: [3, 2, 4][v], wall, win: ['shutters#4a8a6a', 'lattice#7a4a2a', 'shutters#8a5a38'][v], ww: 0.34, wh: 0.46, frame: trim, cornice: false });
  b.box(-w / 2 - 0.05, 3.42, -0.05, w / 2 + 0.05, 3.62, 0.14, trim);
  for (let i = 0; i < [3, 2, 4][v]; i++) {
    const x = -w / 2 + (i + 0.5) * w / [3, 2, 4][v], y = 3.5 + (h - 3.5) * 0.28;
    for (let k = -2; k <= 2; k++) b.beam(V(x + k * 0.17, y, 0.12), V(x + k * 0.17, y + 1.25, 0.12), 0.022, 'metal#1c1a18');
    b.beam(V(x - 0.42, y + 0.62, 0.12), V(x + 0.42, y + 0.62, 0.12), 0.022, 'metal#1c1a18');
  }
  // flanks, back, roof deck
  for (const s of [-1, 1]) b.quad(V(s * w / 2, -0.4, s > 0 ? 0 : -d), V(s * w / 2, -0.4, s > 0 ? -d : 0), V(s * w / 2, h, s > 0 ? -d : 0), V(s * w / 2, h, s > 0 ? 0 : -d), wall);
  b.quad(V(w / 2, -0.4, -d), V(-w / 2, -0.4, -d), V(-w / 2, h, -d), V(w / 2, h, -d), wall);
  b.quad(V(-w / 2, h, 0), V(w / 2, h, 0), V(w / 2, h, -d), V(-w / 2, h, -d), 'concrete#a87864');
  b.box(-w / 2 - 0.06, h - 0.06, -0.3, w / 2 + 0.06, h + 0.16, 0.12, 'plaster#d89a78');
  for (const s of [-1, 1]) b.box(s * w / 2 - 0.15, h, -d, s * w / 2 + 0.15, h + 0.8, 0, wall);
  b.box(-w / 2, h, -d - 0.1, w / 2, h + 0.8, -d + 0.2, wall);
  if (v !== 1) { // a café terrace: rail, parasols, small tables
    for (let x = -w / 2 + 0.2; x < w / 2; x += 0.55) b.box(x, h + 0.16, -0.04, x + 0.07, h + 0.95, 0.03, 'wood#5a3a24');
    b.box(-w / 2, h + 0.95, -0.08, w / 2, h + 1.03, 0.07, 'wood#5a3a24');
    for (let i = 0; i < (v ? 3 : 2); i++) {
      const x = -w / 2 + 1.6 + i * (w - 3.2) / (v ? 2 : 1), z = -1.6;
      b.cyl(x, h, z, 0.03, 0.03, 2.2, 'wood#c8a878', { seg: 5 });
      b.lathe(x, h + 1.95, z, [[1.25, 0], [0.02, 0.5]], `fabric${pick(rnd, ['#f0e8d4', '#a8382a', '#2a6a5a', '#f0e8d4'])}`, { seg: 8, flat: true });
      b.cyl(x, h + 0.72, z, 0.36, 0.36, 0.04, 'mosaic#4a8aa0', { seg: 10 });
      b.cyl(x, h, z, 0.04, 0.04, 0.72, 'metal#2a2a2a', { seg: 4 });
    }
  } else { // a plain house: a little rooftop room, washing, a dish
    b.box(-w / 2 + 0.3, h, -d + 0.3, -w / 2 + 2.8, h + 2.2, -d + 2.6, wall);
    for (let k = 0; k < 4; k++) b.quad(V(-0.2 + k * 0.6, h + 1.0, -1.2), V(0.3 + k * 0.6, h + 1.0, -1.2), V(0.3 + k * 0.6, h + 1.65, -1.2), V(-0.2 + k * 0.6, h + 1.65, -1.2), `fabric${shade()}`, { double: true });
    b.lathe(1.8, h + 0.9, -3.4, [[0.02, 0], [0.34, 0.1], [0.55, 0.3]], 'metal#d8d8d4', { seg: 9 });
  }
  if (sign && v === 2) b.sign(sign, 1.4, 3.42, 0.17, { width: 2.6, back: false });
}
// a seller's pitch on the square: a big parasol over a low table of dates, nuts, spices or slippers,
// baskets on a mat, a stool
function parasol(b, v, rnd) {
  const cloth = ['fabric#e8dcc0', 'fabric#2a6a4a', 'fabric#a8382a'][v];
  b.cyl(0, 0, 0, 0.035, 0.03, 2.35, 'wood#8a6a44', { seg: 5 });
  b.lathe(0, 2.0, 0, [[1.5, 0], [1.05, 0.28], [0.02, 0.55]], cloth, { seg: 8, flat: true });
  for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU, a1 = ((i + 0.6) / 16) * TAU; b.blade(V(Math.sin(a) * 1.5, 2.0, Math.cos(a) * 1.5), V(Math.sin(a1) * 1.5, 2.0, Math.cos(a1) * 1.5), V(Math.sin(a) * 1.5, 1.86, Math.cos(a) * 1.5), cloth); }
  b.box(-1.2, 0, -0.9, 1.2, 0.025, 1.1, pick(rnd, ['fabric#7a2a20', 'fabric#23386a', 'fabric#8a5a2a']));
  b.box(-0.8, 0, 0.25, 0.8, 0.5, 0.85, 'wood#8a6238');
  const wares = ['plaster#8a4a1c', 'plaster#c8901c', 'plaster#a8281c', 'plaster#6a5a26', 'plaster#d8c48a', 'plaster#e8b820'];
  for (let i = 0; i < 8; i++) {
    const x = -0.6 + (i % 4) * 0.4, z = i > 3 ? 0.68 : 0.4;
    b.cyl(x, 0.5, z, 0.15, 0.18, 0.1, 'thatch#b8904c', { seg: 7 });
    b.lathe(x, 0.59, z, [[0.15, 0], [0.09, 0.09], [0.02, 0.17]], wares[(i + v * 2 + (rnd() * 3 | 0)) % 6], { seg: 6 });
  }
  for (const [x, z, r] of [[-1, -0.5, 0.26], [0.95, -0.35, 0.22], [1.0, 0.85, 0.18]]) { b.lathe(x, 0.02, z, [[r * 0.7, 0], [r, 0.18], [r * 0.95, 0.36]], 'thatch#a8844c', { seg: 9 }); ball(b, x, 0.33, z, r * 0.85, wares[(rnd() * 6) | 0], { seg: 7, steps: 4, sy: 0.45 }); }
  b.cyl(-0.1, 0, -0.45, 0.17, 0.2, 0.34, 'wood#6a4222', { seg: 8 });
  // the gas lamp over the wares
  b.lathe(0.02, 1.62, 0.3, [[0.05, 0], [0.12, 0.08], [0.11, 0.2], [0.03, 0.28]], { l: 'paint', c: '#ffd68a', glow: 3 }, { seg: 7 });
}
function koutoubia(b) {
  // floodlit warm after dark
  const st = { l: 'stone', c: '#cf9268', glow: 0.16, glowColor: '#ffb268' }, dk = 'stone#a86a4c', W = 12.8, H = 58, h = W / 2;
  b.box(-h, -1, -h, h, H, h, st);
  for (let side = 0; side < 4; side++) b.at(0, 0, 0, side * Math.PI / 2, () => {
    const z = h + 0.02;
    // tiers of blind and pierced arches, different on each face
    const tier = (y, n, w, rise, horse) => {
      for (let i = 0; i < n; i++) {
        const x = -h + 1.5 + ((W - 3) * (i + 0.5)) / n;
        const o = horse ? horseshoe(x, w, y + rise, y) : archHole(x, w, y + rise * 0.7, rise * 0.8, y);
        const oo = horse ? horseshoe(x, w + 0.5, y + rise, y - 0.15) : archHole(x, w + 0.5, y + rise * 0.7, rise, y - 0.15);
        wallWithHoles(b, oo, [o], z - 0.02, z + 0.22, i % 2 ? 'stone#e0b088' : dk);
        const g = new THREE.ShapeGeometry(new THREE.Shape(o.map(([px, py]) => new THREE.Vector2(px, py))));
        g.translate(0, 0, z + 0.04);
        b.mesh(g, 'paint#2e1c14'); g.dispose();
      }
    };
    tier(12, 1 + (side % 2), 1.6, 2.4, true);
    tier(23, 2, 1.3, 2.0, side % 2 === 0);
    tier(32, 1 + ((side + 1) % 2), 2.0, 2.6, false);
    tier(41, 3, 1.1, 1.8, true);
    // interlaced arcade under the tile frieze
    for (let i = 0; i < 6; i++) { const x = -h + 1.3 + i * 2.04; for (let k = 0; k < 8; k++) { const a0 = (k / 8) * Math.PI, a1 = ((k + 1) / 8) * Math.PI; b.beam(V(x + Math.cos(a0) * 1.2, 48.5 + Math.sin(a0) * 2.6, z + 0.1), V(x + Math.cos(a1) * 1.2, 48.5 + Math.sin(a1) * 2.6, z + 0.1), 0.2, 'stone#e8bc94'); } }
    b.quad(V(-h, 53.2, z + 0.06), V(h, 53.2, z + 0.06), V(h, 55.6, z + 0.06), V(-h, 55.6, z + 0.06), 'mosaic#7ab8b0');
    for (let x = -h + 0.3; x < h - 0.5; x += 1.3) prism(b, [[h - 0.5, H], [h - 0.5, H + 0.9], [h - 0.25, H + 1.6], [h, H + 0.9], [h, H]], x, x + 0.8, st);
  });
  for (let y = 5; y < 52; y += 9) b.box(-h - 0.1, y, -h - 0.1, h + 0.1, y + 0.25, h + 0.1, dk);
  // the little upper tower, its dome, and the three gilt copper balls
  b.box(-3.4, H, -3.4, 3.4, H + 11, 3.4, st);
  for (let side = 0; side < 4; side++) b.at(0, 0, 0, side * Math.PI / 2, () => {
    b.quad(V(-1.1, H + 2, 3.42), V(1.1, H + 2, 3.42), V(1.1, H + 7, 3.42), V(-1.1, H + 7, 3.42), 'archwindow');
    b.quad(V(-3.4, H + 8.6, 3.43), V(3.4, H + 8.6, 3.43), V(3.4, H + 10.2, 3.43), V(-3.4, H + 10.2, 3.43), 'mosaic#7ab8b0');
  });
  b.dome(0, H + 11, 0, 2.7, 'stone#d8a880', { h: 3.2, seg: 20 });
  b.cyl(0, H + 13.8, 0, 0.14, 0.08, 6, 'metal#c8a03c', { seg: 6 });
  for (const [y, r] of [[15.4, 1.0], [16.9, 0.72], [18.1, 0.5]]) ball(b, 0, H + y, 0, r, 'metal#d8b048', { seg: 14, steps: 9 });
}
function pisewall(b, len, rnd) {
  // rammed earth rampart: lifts of clay, rows of putlog holes, pointed merlons
  const c = 'plaster#c4805c';
  b.box(-len / 2, -1, -1.2, len / 2, 7, 0.4, c);
  for (let y = 0.95; y < 6.6; y += 0.95) {
    b.box(-len / 2, y, 0.4, len / 2, y + 0.035, 0.42, 'plaster#a8684a');
    for (let x = -len / 2 + 0.5 + (y % 1.9 > 1 ? 0.5 : 0); x < len / 2 - 0.3; x += 1.25) if (rnd() < 0.8) b.box(x, y - 0.45, 0.4, x + 0.14, y - 0.3, 0.415, 'paint#3a1c12');
  }
  for (let x = -len / 2 + 0.25; x < len / 2 - 0.6; x += 1.5) { b.box(x, 7, -0.3, x + 0.9, 7.75, 0.4, c); b.pyramid(x + 0.45, 7.75, 0.05, 0.9, 0.7, 0.45, c); }
}
function rampartTower(b, rnd) {
  const c = 'plaster#bd7658';
  b.box(-3, -1, -3, 3, 9.6, 1.6, c);
  for (let x = -2.7; x < 2.4; x += 1.4) { b.box(x, 9.6, 0.9, x + 0.8, 10.4, 1.6, c); b.pyramid(x + 0.4, 10.4, 1.25, 0.8, 0.7, 0.45, c); b.box(x, 9.6, -3, x + 0.8, 10.4, -2.3, c); }
  for (const x of [-1.4, 0.6]) b.box(x, 6.4, 1.58, x + 0.7, 7.6, 1.64, 'paint#2e1810');
}
// Bab Agnaou: a horseshoe arch in rings of carved grey-rose stone within its square frame
function babGate(b, rnd) {
  const c = 'plaster#b8694a', grey = 'stone#a89a9a', rose = 'stone#c08a78';
  wallWithHoles(b, [[-7, -1], [7, -1], [7, 9.6], [-7, 9.6]], [horseshoe(0, 3.6, 3.3, 0.02)], -1.6, 0, c);
  b.quad(V(-2.2, 0, -1.5), V(2.2, 0, -1.5), V(2.2, 5.6, -1.5), V(-2.2, 5.6, -1.5), 'door#6a4028');
  const ring = (r0, r1, z, mat, scallop) => {
    const n = 34;
    for (let i = 0; i < n; i++) {
      const a0 = -0.36 + (i / n) * (Math.PI + 0.72), a1 = -0.36 + ((i + 1) / n) * (Math.PI + 0.72);
      const k = scallop ? 1 + 0.035 * Math.abs(Math.sin(i * 1.3)) : 1;
      const P = (a, r) => V(Math.cos(a) * r, 3.3 + Math.sin(a) * r, z);
      b.quad(P(a0, r0 * k), P(a0, r1), P(a1, r1), P(a1, r0 * k), i % 2 ? mat : grey);
    }
  };
  ring(1.93, 2.45, 0.05, grey, true);
  ring(2.55, 3.05, 0.12, rose, true);
  ring(3.15, 3.75, 0.09, grey, false);
  b.box(-4.6, -1, 0, -3.9, 7.9, 0.18, grey);
  b.box(3.9, -1, 0, 4.6, 7.9, 0.18, grey);
  b.box(-4.6, 7.2, 0, 4.6, 7.95, 0.2, grey);
  for (let x = -4.2; x < 4.2; x += 0.42) b.box(x, 7.35, 0.2, x + 0.24, 7.45 + rnd() * 0.3, 0.24, 'stone#d8c8c0');
  b.box(-4.8, 7.95, -0.2, 4.8, 8.3, 0.28, rose);
  for (let x = -6.8; x < 6.4; x += 1.5) { b.box(x, 9.6, -1.6, x + 0.9, 10.3, 0, c); b.pyramid(x + 0.45, 10.3, -0.8, 0.9, 1.6, 0.45, c); }
}
function foodStall(b, rnd, sign) {
  const steel = 'metal#c8c8c4';
  // counter wrapped in white tile, benches, the grill, a canvas roof with a number board
  b.box(-2.6, 0, -0.45, 2.6, 0.95, 0.45, 'paint#e8e2d4');
  b.box(-2.7, 0.95, -0.6, 2.7, 1.02, 0.6, 'wood#9a7248');
  for (const s of [-1.35, 1.35]) { b.box(-2.6, 0.42, s - 0.16, 2.6, 0.48, s + 0.16, 'wood#7a5634', { bottom: true }); for (const x of [-2.3, 0, 2.3]) b.box(x - 0.05, 0, s - 0.1, x + 0.05, 0.42, s + 0.1, 'wood#5a3c24'); }
  for (let i = 0; i < 26; i++) b.cyl(rr(rnd, -2.4, 2.4), 1.02, rr(rnd, -0.4, 0.4), 0.14, 0.17, 0.09, pick(rnd, ['paint#c84a1c', 'paint#7a9a2a', 'paint#d8a02c', 'paint#8a2a1c', 'paint#e8dcc0']), { seg: 9 });
  b.box(-1.0, 1.02, -0.35, 0.2, 1.18, 0.05, 'metal#2a2a2a');
  for (let i = 0; i < 8; i++) b.beam(V(-0.95 + i * 0.15, 1.21, -0.32), V(-0.95 + i * 0.15, 1.21, 0.02), 0.022, 'paint#7a3a18');
  b.box(-0.9, 1.18, -0.3, 0.1, 1.19, 0.0, { l: 'paint', c: '#ff6a20', glow: 1.8 });
  for (const x of [-2.5, 2.5]) for (const z of [-0.9, 0.9]) b.cyl(x, 0, z, 0.035, 0.035, 2.7, steel, { seg: 6 });
  for (const s of [-1, 1]) b.quad(V(-2.75 * s, 2.55, s * 1.2), V(2.75 * s, 2.55, s * 1.2), V(2.75 * s, 3.3, 0), V(-2.75 * s, 3.3, 0), 'fabric#e8e0cc', { double: true });
  for (let i = 0; i < 6; i++) {
    const x = -2.2 + i * 0.88;
    b.beam(V(x, 2.95, 0.55), V(x, 2.55, 0.55), 0.012, 'metal#333333');
    ball(b, x, 2.45, 0.55, 0.1, { l: 'paint', c: '#ffe2a0', glow: 2.6 }, { seg: 8, steps: 5 });
  }
  if (sign) b.sign(sign, 0, 2.32, 1.22, { width: 2.0 });
}
function juiceCart(b, rnd) {
  // the round orange-juice barrow, oranges stacked up to the roof
  const green = 'paint#2a7a5a', red = 'paint#a82a1c';
  b.box(-1.3, 0.55, -0.6, 1.3, 1.15, 0.6, green);
  for (let i = 0; i < 8; i++) b.box(-1.28 + i * 0.33, 0.62, 0.6, -1.1 + i * 0.33, 1.08, 0.62, i % 2 ? red : 'paint#e8b42c');
  for (const x of [-0.95, 0.95]) for (const s of [-1, 1]) { const g = new THREE.TorusGeometry(0.38, 0.05, 6, 20).translate(x, 0.43, s * 0.66); b.mesh(g, 'paint#1c1a18'); g.dispose(); for (let k = 0; k < 6; k++) b.beam(V(x, 0.43, s * 0.66), V(x + Math.cos(k) * 0.37, 0.43 + Math.sin(k) * 0.37, s * 0.66), 0.03, red); }
  for (let row = 0; row < 5; row++) for (let i = 0; i < 11 - row * 2; i++) ball(b, -(10 - row * 2) * 0.1 + i * 0.2, 1.24 + row * 0.16, 0.36 - row * 0.05, 0.1, i % 7 === 3 ? 'paint#e8a414' : 'paint#f08a12', { seg: 8, steps: 5 });
  for (let i = 0; i < 7; i++) b.cyl(-0.9 + i * 0.3, 1.15, -0.1, 0.045, 0.06, 0.16, { l: 'paint', c: '#ffa42a', glow: 0.3 }, { seg: 8 });
  for (const x of [-1.25, 1.25]) for (const z of [-0.55, 0.55]) b.cyl(x, 1.15, z, 0.025, 0.025, 1.45, 'metal#c8a03c', { seg: 6 });
  b.hip(0, 2.6, 0, 2.7, 1.3, 0.55, 'fabric#2a7a5a', { over: 0.18, lift: 0.12, sag: 0.05, ridge: false });
  for (let i = 0; i < 18; i++) b.blade(V(-1.45 + i * 0.165, 2.54, 0.83), V(-1.3 + i * 0.165, 2.54, 0.83), V(-1.375 + i * 0.165, 2.36, 0.83), i % 2 ? red : 'paint#e8e0c8');
  ball(b, 0, 2.3, 0, 0.11, { l: 'paint', c: '#ffe8b0', glow: 2.4 }, { seg: 8, steps: 5 });
}
function charmerMat(b, rnd) {
  // the snake charmers' carpet: drums, the reed pipe laid down, two cobras raised from their basket
  b.box(-1.6, 0, -1.2, 1.6, 0.03, 1.2, 'fabric#8a2a20');
  for (const x of [-1.2, -0.4, 0.4, 1.2]) b.box(x - 0.09, 0.031, -1.2, x + 0.09, 0.035, 1.2, 'fabric#d8a838');
  for (const [x, z, r] of [[-1.1, -0.7, 0.24], [-0.6, -0.85, 0.19]]) { b.cyl(x, 0.03, z, r * 0.8, r, 0.42, 'wood#8a5a30', { seg: 12 }); b.cyl(x, 0.45, z, r, r, 0.03, 'fabric#e8dcc0', { seg: 12 }); }
  b.lathe(0.7, 0.03, -0.3, [[0.3, 0], [0.42, 0.14], [0.36, 0.26], [0.1, 0.3]], 'thatch#b8904c', { seg: 12 });
  for (const [x, z, s] of [[0.55, 0.1, 1], [0.95, 0.15, 0.85]]) {
    tube(b, [V(x + 0.15, 0.3, z - 0.3), V(x - 0.1, 0.1, z), V(x, 0.12, z + 0.1), V(x, 0.45 * s, z + 0.08), V(x, 0.66 * s, z + 0.14)], 0.045, 0.028, 'paint#3a3428', 7);
    ball(b, x, 0.6 * s, z + 0.12, 0.085, 'paint#4a4030', { seg: 8, steps: 5, sy: 1.25 });
    ball(b, x, 0.69 * s, z + 0.17, 0.035, 'paint#2a2418', { seg: 6, steps: 4 });
  }
  b.beam(V(-0.3, 0.06, 0.6), V(0.25, 0.06, 0.75), 0.04, 'wood#5a3818');
}
function douar(b, v, rnd) {
  // a Berber hamlet: cubes of earth and stone stepped one above another, flat roofs, tiny windows
  const tones = ['plaster#b27a56', 'plaster#a86e4e', 'rubble#b8886a', 'plaster#c08a62'];
  const house = (x, y, z, w, h, d) => {
    const m = tones[(rnd() * 4) | 0];
    b.box(x - w / 2, y - 4, z - d / 2, x + w / 2, y + h, z + d / 2, m);
    b.box(x - w / 2 - 0.12, y + h - 0.05, z - d / 2 - 0.12, x + w / 2 + 0.12, y + h + 0.14, z + d / 2 + 0.12, 'thatch#8a6a4a');
    for (const s of [-1, 1]) b.box(x - w / 2, y + h + 0.14, z + s * d / 2 - 0.1, x + w / 2, y + h + 0.42, z + s * d / 2 + 0.1, m);
    const n = Math.max(1, Math.round(w / 2));
    for (let i = 0; i < n; i++) {
      const wx = x - w / 2 + ((i + 0.5) * w) / n + rr(rnd, -0.2, 0.2);
      b.box(wx - 0.3, y + h - 1.55, z + d / 2, wx + 0.3, y + h - 0.75, z + d / 2 + 0.03, 'plaster#e8d8c0');
      b.box(wx - 0.22, y + h - 1.47, z + d / 2 + 0.02, wx + 0.22, y + h - 0.83, z + d / 2 + 0.045, { l: 'paint', c: '#2a1a12', glow: rnd() < 0.3 ? 1.2 : 0, glowColor: '#ffb050' });
    }
    if (rnd() < 0.5) b.box(x - 0.45, y, z + d / 2, x + 0.45, y + 1.9, z + d / 2 + 0.05, 'door#5a7a9a');
  };
  const rows = [[0, 0, 4], [3.1, -4.4, 3], [6.0, -8.8, 3], [8.6, -13, 2]];
  for (const [y, z, n] of rows) {
    let x = -(n * 5.2) / 2 + rr(rnd, -1.5, 1.5);
    for (let i = 0; i < n; i++) { const w = rr(rnd, 3.8, 6); house(x + w / 2, y + rr(rnd, -0.3, 0.5), z + rr(rnd, -0.8, 0.8), w, rr(rnd, 2.8, 3.8), rr(rnd, 3.6, 4.6)); x += w + rr(rnd, -0.1, 0.8); }
  }
  if (v === 1) { b.box(-9.6, -4, -6.4, -7.6, 12, -4.4, 'plaster#c8946c'); b.pyramid(-8.6, 12, -5.4, 2.2, 2.2, 0.7, 'darktile#4a9a72'); for (let y = 2; y < 11; y += 2.6) b.box(-8.95, y, -4.4, -8.25, y + 1, -4.36, 'paint#2a1a12'); }
}
function potteryStall(b, rnd) {
  // glazed tagines and bowls set out on stone steps by the road
  for (let k = 0; k < 3; k++) {
    const y = k * 0.38, z = -k * 0.6;
    b.box(-2.4, -0.4, z - 0.32, 2.4, y + 0.12, z + 0.3, 'rubble#b08a6a');
    for (let x = -2.1; x <= 2.15; x += 0.53) {
      const c = pick(rnd, ['#b85a2a', '#2a5a9a', '#2a7a5a', '#d8a02c', '#8a2a1c', '#c8a47c']);
      b.lathe(x, y + 0.12, z, [[0.08, 0], [0.23, 0.07], [0.25, 0.1]], `paint${c}`, { seg: 12 });
      if (rnd() < 0.75) b.lathe(x, y + 0.22, z, [[0.24, 0], [0.16, 0.12], [0.06, 0.27], [0.035, 0.34], [0.06, 0.37], [0.001, 0.4]], `paint${c}`, { seg: 12 });
    }
  }
}
function rugRack(b, rnd) {
  // Berber carpets hung over a rail: red grounds, lozenges and bands
  for (const x of [-3, 0, 3]) b.cyl(x, -0.3, 0, 0.07, 0.06, 2.9, 'wood#6a4a2c', { seg: 6 });
  b.beam(V(-3.1, 2.55, 0), V(3.1, 2.55, 0), 0.07, 'wood#6a4a2c');
  for (let r = 0; r < 4; r++) {
    const x0 = -2.95 + r * 1.5, w = 1.35, top = 2.56, bot = rr(rnd, 0.25, 0.55);
    const ground = pick(rnd, ['#a8281c', '#8a1c22', '#c4581c', '#e0d4bc', '#23386a']);
    b.quad(V(x0, bot, 0.05), V(x0 + w, bot, 0.05), V(x0 + w, top, 0.05), V(x0, top, 0.05), `fabric${ground}`, { double: true });
    for (const y of [bot + 0.12, bot + 0.3, top - 0.35, top - 0.18]) b.box(x0, y, 0.052, x0 + w, y + 0.07, 0.06, `fabric${pick(rnd, ['#1c2a4a', '#e8d8a8', '#2a6a4a', '#141414'])}`);
    const cx = x0 + w / 2;
    for (let k = 0; k < 2; k++) {
      const cy = bot + 0.75 + k * 0.7;
      for (const [s, c, z] of [[0.32, '#e8d8a8', 0.062], [0.22, '#1c2a4a', 0.066], [0.1, '#d8a02c', 0.07]]) b.quad(V(cx - s * 1.3, cy, z), V(cx, cy - s, z), V(cx + s * 1.3, cy, z), V(cx, cy + s, z), `fabric${c}`);
    }
    for (let i = 0; i < 16; i++) b.beam(V(x0 + 0.04 + i * 0.084, bot, 0.05), V(x0 + 0.04 + i * 0.084, bot - 0.13, 0.05), 0.014, 'fabric#e8dcc0');
  }
}
// one earthen tower-house of a ksar, narrowing upwards, its top carved with niches and lozenges
function kasbahTower(b, x, y, z, w, h, rnd) {
  const c = pick(rnd, ['plaster#b4724a', 'plaster#a8663f', 'plaster#bd7e56']), deco = 'plaster#c89068', dark = 'paint#3a2014';
  const t = w * 0.07;
  const geo = new THREE.CylinderGeometry((w / 2 - t) * Math.SQRT2, (w / 2) * Math.SQRT2, h + 3, 4, 1).rotateY(Math.PI / 4);
  geo.translate(x, y + (h - 3) / 2, z);
  const flatg = geo.toNonIndexed(); flatg.computeVertexNormals();
  b.mesh(flatg, c); geo.dispose(); flatg.dispose();
  const top = y + h, hw = w / 2 - t * 0.85;
  for (let side = 0; side < 4; side++) b.at(x, 0, z, side * Math.PI / 2, () => {
    const f = hw + 0.03;
    for (let i = -2; i <= 2; i++) b.quad(V(i * w * 0.15 - 0.16, top - 1.75, f + 0.02), V(i * w * 0.15 + 0.16, top - 1.75, f + 0.02), V(i * w * 0.15 + 0.16, top - 0.95, f + 0.02), V(i * w * 0.15 - 0.16, top - 0.95, f + 0.02), dark);
    for (let i = -3; i <= 3; i++) { const cx = i * w * 0.11; b.quad(V(cx - 0.19, top - 2.35, f + 0.04), V(cx, top - 2.62, f + 0.04), V(cx + 0.19, top - 2.35, f + 0.04), V(cx, top - 2.08, f + 0.04), deco); }
    for (const yy of [top - 0.72, top - 2.0, top - 2.85]) b.box(-hw, yy, f - 0.03, hw, yy + 0.14, f + 0.07, deco);
    if (rnd() < 0.8) b.box(-0.25, y + h * 0.35, w / 2 - t * 0.4, 0.25, y + h * 0.35 + 0.7, w / 2 - t * 0.4 + 0.06, dark);
  });
  // stepped merlons at the corners
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const cx = x + sx * (hw - 0.3), cz = z + sz * (hw - 0.3);
    b.box(cx - 0.42, top, cz - 0.42, cx + 0.42, top + 0.45, cz + 0.42, c);
    b.box(cx - 0.27, top + 0.45, cz - 0.27, cx + 0.27, top + 0.85, cz + 0.27, c);
    b.pyramid(cx, top + 0.85, cz, 0.3, 0.3, 0.35, c);
  }
}
function ksar(b, rnd) {
  // Aït Benhaddou: towers and houses climbing the hill to the old granary on top
  const hillY = (x, z) => 24 * Math.exp(-((x / 34) ** 2 + ((z + 24) / 22) ** 2));
  // the bare rocky hill the village is built up, broken ledges showing between the houses
  const hill = surface(56, 30, (u, v) => {
    const x = (u - 0.5) * 128, z = 9 - v * 76;
    const k = 1 + 0.3 * Math.max(0, -z - 32) / 14;
    return V(x, Math.min(27, hillY(x * 0.86, z * 0.94 - 2) * k) - 2.4 + (1.7 * fbm(x / 7, z / 6) + 0.6 * fbm(x / 2.3, z / 2)) * smooth(1, 7, -z + 4), z);
  }, '#b07c54', { closed: false, tint: (c, p) => c.multiplyScalar(0.84 + 0.3 * noise(p.x / 4, p.z / 3) + 0.12 * noise(p.y * 2, p.x)) });
  b.mesh(hill, 'rubble#c08a60');
  hill.dispose();
  for (let row = 0; row < 7; row++) {
    for (let x = -40 + row * 3.4 + rr(rnd, -2, 2); x <= 40 - row * 3.4;) {
      const z = 4 - row * 5.4 + 2.2 * Math.sin(x / 9 + row * 2) + rr(rnd, -1.2, 1.2);
      if (row && rnd() < 0.12) { x += rr(rnd, 2.5, 5); continue; } // a gap where the rock comes through
      const w = rr(rnd, 3.6, 7.6), y = hillY(x, z) - 1.2 + rr(rnd, -0.6, 1.1);
      if (rnd() < (row === 0 ? 0.36 : 0.22)) kasbahTower(b, x + w / 2, y, z + rr(rnd, -1, 1), w * 0.82, rr(rnd, 8.5, 14), rnd);
      else {
        const h = rr(rnd, 3.6, 6.4), c = pick(rnd, ['plaster#b4724a', 'plaster#aa6a44', 'plaster#c08258']);
        b.box(x, y - 8, z - 2.4, x + w, y + h, z + 2.4, c);
        for (let i = 0; i < w - 1; i += 1.3) b.box(x + 0.4 + i, y + h - 1.3, z + 2.4, x + 0.85 + i, y + h - 0.7, z + 2.44, 'paint#32180e');
        b.box(x - 0.08, y + h, z - 2.48, x + w + 0.08, y + h + 0.16, z + 2.48, 'plaster#c8946c');
        for (let i = 0; i < w; i += 1.1) b.box(x + i, y + h + 0.16, z + 2.1, x + i + 0.55, y + h + 0.55, z + 2.45, c);
      }
      x += w + rr(rnd, -0.4, 0.5);
    }
  }
  b.box(-7, 18, -30, 7, 27.5, -20, 'rubble#c08a62');
  for (let x = -6.6; x < 6; x += 1.7) b.box(x, 27.5, -20.8, x + 0.9, 28.4, -20, 'plaster#b4724a');
  b.box(-0.8, 21, -19.98, 0.8, 24, -19.9, 'paint#2a140c');
  // the outer wall with its gate, at the foot
  pisewall(b, 0.01, rnd);
  b.at(-14, 0, 10, 0, () => pisewall(b, 24, rnd));
  b.at(17, 0, 10, 0, () => pisewall(b, 26, rnd));
  kasbahTower(b, -28, -0.5, 9, 5.4, 10, rnd);
  kasbahTower(b, 31, -0.5, 9, 5.4, 11, rnd);
}
function laden(b, rnd) {
  // saddle baskets and a folded blanket for a mule
  for (const s of [-1, 1]) {
    b.lathe(s * 0.42, 0.78, -0.12, [[0.16, 0], [0.26, 0.2], [0.24, 0.48], [0.27, 0.52]], 'thatch#b8945a', { seg: 11 });
    for (let i = 0; i < 26; i++) { const p = V(s * 0.42 + rr(rnd, -0.17, 0.17), 1.3, -0.12 + rr(rnd, -0.17, 0.17)); b.blade(p, p.clone().add(V(0.09, 0.02, 0)), p.clone().add(V(rr(rnd, -0.15, 0.15), rr(rnd, 0.1, 0.35), rr(rnd, -0.15, 0.15))), i % 3 ? 'leaf#5a8a32' : 'thatch#d8b85c'); }
  }
  b.box(-0.3, 1.17, -0.45, 0.3, 1.28, 0.2, 'fabric#a8301c');
  for (const z of [-0.36, -0.14, 0.08]) b.box(-0.31, 1.28, z, 0.31, 1.29, z + 0.07, 'fabric#e8c46a');
}
function stork(b) {
  // a white stork standing on its nest of sticks
  const r = rng(12);
  for (let i = 0; i < 90; i++) { const a = r() * TAU, k = r() * 0.7, p = V(Math.cos(a) * k, r() * 0.3, Math.sin(a) * k); b.beam(p, p.clone().add(V(rr(r, -0.5, 0.5), rr(r, -0.1, 0.15), rr(r, -0.5, 0.5))), 0.025, r() < 0.5 ? 'wood#6a5438' : 'wood#8a7450'); }
  for (const s of [-1, 1]) b.beam(V(s * 0.07, 0.25, 0), V(s * 0.06, 0.75, 0.02), 0.028, 'paint#c8301c');
  ball(b, 0, 0.9, -0.02, 0.17, 'paint#f0ece2', { seg: 10, steps: 7, sy: 1 });
  tube(b, [V(0, 0.9, -0.1), V(0, 0.84, -0.4), V(0, 0.76, -0.56)], 0.12, 0.02, 'paint#17151a', 7);
  tube(b, [V(0, 0.95, 0.1), V(0, 1.18, 0.2), V(0, 1.36, 0.19)], 0.07, 0.04, 'paint#f0ece2', 7);
  ball(b, 0, 1.39, 0.2, 0.055, 'paint#f0ece2', { seg: 8, steps: 5 });
  tube(b, [V(0, 1.39, 0.24), V(0, 1.33, 0.46)], 0.022, 0.006, 'paint#c8301c', 6);
}

async function marrakechInit(assets, kit) {
  const P = partsFor(kit, 'mk'), parts = P.parts;
  const mats = { walk: coat('mkwalk', { walk: 5 }), stand: coat('mkstand') };
  const board = boardMaker(kit);
  const sRiad = board(['رياض النخيل', 'Riad · Artisanat'], { w: 2.8, h: 0.75, bg: '#2a4a3a', fg: '#f4e8c8' });
  const sStall = ['١٤ · شواء', '٣٢ · حريرة', '٧ · طاجين'].map((t) => board(t, { w: 2.0, h: 0.42, bg: '#f0e8d4', fg: '#8a2418', lit: 0.5 }));
  for (let v = 0; v < 3; v++) { P.add(`riad${v}`, (b) => riad(b, v, kit.rng(101 + v), sRiad)); await kit.breathe(); }
  P.add('koutoubia', (b) => koutoubia(b));
  await kit.breathe();
  P.add('wall', (b) => pisewall(b, 14, kit.rng(5)));
  P.add('tower', (b) => rampartTower(b, kit.rng(6)));
  P.add('bab', (b) => babGate(b, kit.rng(7)));
  for (let i = 0; i < 3; i++) P.add(`stall${i}`, (b) => foodStall(b, kit.rng(111 + i), sStall[i]));
  P.add('juice', (b) => juiceCart(b, kit.rng(9)));
  for (let v = 0; v < 3; v++) P.add(`parasol${v}`, (b) => parasol(b, v, kit.rng(117 + v)));
  P.add('charmer', (b) => charmerMat(b, kit.rng(10)));
  P.add('bulbs', (b) => {
    // a sagging wire of bare bulbs, one 8 m span running along the stalls
    for (let i = 0; i < 9; i++) {
      const u = i / 8, y = -Math.sin(u * Math.PI) * 0.45;
      ball(b, 0, y, -u * 8, 0.085, { l: 'paint', c: '#ffdc96', glow: 3.2 }, { seg: 5, steps: 3 });
      if (i < 8) b.beam(V(0, y + 0.07, -u * 8), V(0, -Math.sin(((i + 1) / 8) * Math.PI) * 0.45 + 0.07, -(i + 1)), 0.015, 'paint#2a2016');
    }
  }, { castShadow: false });
  await kit.breathe();
  for (let v = 0; v < 2; v++) { P.add(`douar${v}`, (b) => douar(b, v, kit.rng(121 + v))); await kit.breathe(); }
  P.add('pottery', (b) => potteryStall(b, kit.rng(13)));
  P.add('rugs', (b) => rugRack(b, kit.rng(14)));
  P.add('laden', (b) => laden(b, kit.rng(15)));
  P.add('stork', (b) => stork(b));
  await kit.breathe();
  P.add('ksar', (b) => ksar(b, kit.rng(131)));
  await kit.breathe();
  // the mule: a bay with pale muzzle, built like the donkey of the Nile but standing under its load
  const mule = () => {
    const c = '#5e4434', pale = '#c4b4a0', dk = '#241a12';
    const prims = [
      { a: [0, 0.94, -0.36], b: [0, 0.96, 0.24], r: [0.25, 0.27], sx: 0.78, k: 0.1, c },
      { a: [0, 1.04, 0.3], b: [0, 1.42, 0.56], r: [0.17, 0.1], sx: 0.6, k: 0.08, c, rig: [[0, 0, 0, 0], [0.7, 0, 0, 0]] },
      { a: [0, 1.47, 0.6], b: [0, 1.2, 0.94], r: [0.115, 0.062], sx: 0.82, k: 0.04, c, rig: [1, 0, 0, 0] },
      { a: [0, 1.18, 0.95], r: [0.075], k: 0.03, c: pale, rig: [1, 0, 0, 0] },
      { a: [0.07, 1.56, 0.56], b: [0.13, 1.86, 0.5], r: [0.048, 0.016], k: 0.015, c, rig: [1, 0, 0, 0] }, { a: [-0.07, 1.56, 0.56], b: [-0.13, 1.86, 0.5], r: [0.048, 0.016], k: 0.015, c, rig: [1, 0, 0, 0] },
      { a: [0, 1.2, 0.28], b: [0, 1.52, 0.5], r: [0.03, 0.03], sx: 0.4, k: 0.02, c: dk },
      { a: [0, 1.02, -0.56], b: [0, 0.54, -0.68], r: [0.035, 0.05], k: 0.02, c: dk, rig: [[0, 0, 0, 0], [0, 0, 0, 0.8]] },
    ];
    legPrims(prims, { x: 0.13, c, low: dk, front: [[0.86, 0.22, 0.095], [0.48, 0.24, 0.042], [0.04, 0.25, 0.04]], hind: [[0.94, -0.34, 0.13], [0.52, -0.42, 0.048], [0.04, -0.34, 0.04]] });
    return beast(prims, [], 0.03);
  };
  P.mesh('mule', mule(), mats.stand);
  P.mesh('camel', camelRest(), mats.stand);
  P.mesh('horse', hantourHorse(), mats.stand);
  P.add('caleche', (b) => hantour(b));
  await kit.breathe();

  const red = rockMat({ key: 'atlas', bed: 0.5, bedScale: 0.7, grain: 0.6, streak: 0.3, streakScale: [0.6, 0.07, 0.6], scale: 2.6 });
  for (let i = 0; i < 3; i++) P.mesh(`rock${i}`, boulder(91 + i * 5, 1, 0.85, 1, { colour: ['#a85c40', '#b87450', '#98584a'][i], facets: 0.45, rough: 0.2 }), red);

  P.forest('date', { species: 'datepalm', h: 11, tint: '#dce4b0' });
  P.forest('date2', { species: 'datepalm', h: 7.5, tint: '#d4dca0' });
  P.forest('orange', { species: 'lemon', h: 4.2, tint: '#d0e8b0' });
  P.forest('walnut', { species: 'broad', h: 7.5, w: 1.2, tint: '#b8d080' });
  P.forest('olive', { species: 'olive', h: 4.5 });
  P.forest('cedar', { species: 'cypress', h: 6, w: 1.6, tint: '#98b098' });
  P.forest('juniper', { species: 'bush', h: 2.6, tint: '#8a9a6a' });
  P.forest('oleander', { species: 'azalea', h: 2.2, tint: '#f0c8d8' });
  parts.mk_oleander.geometry.userData.grows = { species: 'azalea', group: 'pink', h: 2.2, tint: '#ffffff' };
  P.tuft('dry', { clump: 'tussock', h: 0.45, tint: '#c4a878' });
  P.tuft('barley', { clump: 'rice', h: 0.6, w: 0.8, tint: '#7e9c40' });

  const still = (f, name, s, d, o = {}) => f.put(`mk_${name}`, s, d, o);
  const populate = (f) => {
    const id = f.segmentAt(f.s0 + 40).id;
    if (id === 'jemaa') {
      // café and shop fronts ringing the square, barrows along the roadside
      for (const side of [-1, 1]) {
        let s = f.s0 + 0.5, v = f.k + side + 3;
        while (s < f.s0 + 80) {
          const i = ((v % 3) + 3) % 3, w = [8, 6.5, 10][i], d = side * (side < 0 ? 30 : 17);
          // the square's edge is ragged: every house its own height, shade and step forward or back
          if (f.free(s + w / 2, d, 1)) f.put(`mk_riad${i}`, s + w / 2, d + side * rr(f.rnd, -0.6, 2.2), { face: 'road', y: f.roadY(s) - 0.1, scale: [1, rr(f.rnd, 0.82, 1.22), 1], color: ['#ffffff', '#f4e0d0', '#ffd8c0', '#e0c8bc', '#fff0e0', '#eccbb0'][f.rnd() * 6 | 0] });
          s += w + 0.1; v = v + 1 + (f.rnd() * 2 | 0);
        }
      }
      every(f, 37, 11, (s) => { if (f.free(s, -16, 3)) f.put(`mk_stall${(((s | 0) % 3) + 3) % 3}`, s, -16 - f.rnd() * 6, { face: 'road' }); });
      every(f, 53, 30, (s) => { if (f.free(s, 7, 2)) f.put('mk_juice', s, f.half + 3.2, { face: 'road' }); });
      // the square itself is full: sellers under their parasols all over it, more barrows of oranges
      for (const [side, n, d0, d1] of [[1, 9, 5.5, 14], [-1, 8, 5.5, 26]]) for (let i = 0; i < n; i++) {
        const s = f.s0 + rr(f.rnd, 0, 80), d = side * rr(f.rnd, f.half + d0 - 3, f.half + d1 - 3);
        if (f.free(s, d, 1.2)) f.put(f.rnd() < 0.82 ? `mk_parasol${f.rnd() * 3 | 0}` : 'mk_juice', s, d, { face: 'road', rot: rr(f.rnd, -0.7, 0.7), y: f.roadY(s) - 0.02 });
      }
    } else if (id === 'ramparts') {
      for (let s = f.s0 + 7; s < f.s0 + 80; s += 14) {
        if (f.free(s, -15, 3)) f.put('mk_wall', s, -15, { face: 'road', y: f.roadY(s) - 0.2 });
        if (f.free(s, 13, 3)) f.put(`mk_riad${((Math.floor(s / 14) % 3) + 3) % 3}`, s, f.half + 7.5, { face: 'road', y: f.roadY(s) + 0.05 });
        if (f.free(s, 24, 3) && f.rnd() < 0.7) f.put(`mk_riad${(((Math.floor(s / 14) + 1) % 3) + 3) % 3}`, s + 4, 22 + f.rnd() * 6, { face: 'road', y: f.roadY(s) - 0.5 });
      }
      every(f, 56, 0, (s) => { if (f.free(s, -15, 3)) f.put('mk_tower', s, -15.2, { face: 'road', y: f.roadY(s) - 0.2 }); });
    } else if (id === 'palmeraie') {
      // low earth walls between the gardens
      for (let s = f.s0 + 7; s < f.s0 + 80; s += 14) if (Math.floor(s / 112) % 2 === 0 && f.free(s, 18, 3)) f.put('mk_wall', s, 19, { face: 'road', scale: [1, 0.3, 0.6] });
    } else if (id === 'ourika') {
      if (f.k % 2 === 0) {
        const s = f.s0 + 30 + f.rnd() * 20, d = -rr(f.rnd, 36, 56);
        if (f.free(s, d, 14)) f.put(`mk_douar${f.k % 4 ? 0 : 1}`, s, d, { face: 'road', y: f.groundY(s, d) - 0.4 });
      }
      for (let i = 0; i < 6; i++) { const s = f.s0 + f.rnd() * 80, d = rr(f.rnd, 14, 40); f.put(`mk_rock${i % 3}`, s, d, { scale: rr(f.rnd, 0.3, 1.1), rot: f.rnd() * 6 }); }
    } else {
      for (let i = 0; i < (id === 'tichka' ? 22 : 9); i++) {
        const s = f.s0 + f.rnd() * 80, side = f.rnd() < 0.5 ? -1 : 1, d = side * (f.half + 2.5 + f.rnd() * f.rnd() * 50);
        if (!f.free(s, d, 2)) continue;
        f.put(`mk_rock${i % 3}`, s, d, { scale: (id === 'tichka' && Math.abs(d) > 12 ? rr(f.rnd, 1, 4.5) : rr(f.rnd, 0.15, 0.8)), rot: f.rnd() * 6, sink: 0.2 });
      }
      // kilometre stones of the mountain road
      every(f, 100, 40, (s) => f.put('mk_rock2', s, f.half + 0.8, { scale: [0.18, 0.55, 0.18] }));
    }
  };

  const events = {
    souks: (f) => {
      // the night market of the square: rows of stalls under lamps, smoke rising
      const fires = [];
      for (let r = 0; r < 3; r++) for (let i = 0; i < 6; i++) {
        const s = f.at + i * 7.5 + (r % 2) * 2, d = -(10 + r * 6.5);
        f.put(`mk_stall${(i + r) % 3}`, s, d, { face: 'road' });
        if (r < 2 && i % 2 === 0) fires.push(smoke(f, s, d - 0.2, f.roadY(s) + 1.3, { count: 18, size: [0.4, 3], rise: 1, opacity: 0.22, colour: '#d8ccc0' }));
      }
      for (let r = 0; r < 4; r++) for (let i = 0; i < 6; i++) f.put('mk_bulbs', f.at + i * 8, -(7 + r * 6.5), { y: f.roadY(f.at) + 3.5 });
      return { update: ({ t }) => fires.forEach((p) => p.set(t)) };
    },
    juice: (f, q) => { for (let i = 0; i < 4; i++) f.put('mk_juice', f.at + i * 4.2, q.side * (f.half + 2), { face: 'road' }); },
    charmers: (f, q) => {
      for (let i = 0; i < 3; i++) f.put('mk_charmer', f.at + i * 6, q.side * (f.half + 3.2), { face: 'road', rot: rr(f.rnd, -0.3, 0.3) });
      f.put('mk_juice', f.at + 22, q.side * (f.half + 2.5), { face: 'road' });
    },
    koutoubia: (f) => {
      f.put('mk_koutoubia', f.at + 30, -48, { face: 'road', rot: 0.5 });
      // its garden of palms, orange trees and the low mosque wall
      for (let i = 0; i < 5; i++) f.put('mk_wall', f.at - 26 + i * 14, -55, { face: 'road', scale: [1, 0.8, 1] });
      for (let i = 0; i < 16; i++) f.put(i % 2 ? 'mk_date' : 'mk_orange', f.at + rr(f.rnd, -20, 70), -rr(f.rnd, 18, 36), { rot: f.rnd() * 6 });
    },
    storks: (f, q) => {
      const d = q.side < 0 ? -15.4 : 15;
      f.put('mk_wall', f.at, d, { face: 'road', y: f.roadY(f.at) - 0.2 });
      f.put('mk_tower', f.at + 10, d, { face: 'road', y: f.roadY(f.at) - 0.2 });
      for (const [ds, h] of [[-5, 7.7], [2, 7.7], [10, 10.3]]) f.put('mk_stork', f.at + ds, d, { y: f.roadY(f.at) - 0.2 + h, rot: f.rnd() * 6 });
    },
    bab: (f, q) => {
      f.put('mk_bab', f.at + 8, q.side * 11.5, { face: 'road', y: f.roadY(f.at) - 0.1 });
      for (const ds of [-6, 22]) f.put('mk_wall', f.at + ds, q.side * 12.2, { face: 'road', y: f.roadY(f.at) - 0.2 });
      f.put('mk_stork', f.at + 3, q.side * 12.4, { y: f.roadY(f.at) + 9.5 });
    },
    caleche: (f, q) => {
      for (let i = 0; i < 3; i++) {
        const s = f.at + i * 9, d = q.side * (f.half + 1.8);
        f.put('mk_caleche', s, d, { face: 'along', y: f.roadY(s) + 0.05 });
        f.put('mk_horse', s + 2.4, d, { face: 'along', y: f.roadY(s) + 0.05 });
      }
    },
    camels: (f, q) => {
      for (let i = 0; i < 6; i++) still(f, 'camel', f.at + i * 4.4, q.side * (10 + (i % 2) * 2.4), { rot: -q.side * 1.5 + rr(f.rnd, -0.4, 0.4), scale: rr(f.rnd, 0.95, 1.08) });
    },
    pottery: (f, q) => { for (let i = 0; i < 3; i++) f.put('mk_pottery', f.at + i * 5.6, q.side * (f.half + 2.6), { face: 'road' }); },
    rugs: (f, q) => { for (let i = 0; i < 3; i++) f.put('mk_rugs', f.at + i * 7, q.side * (f.half + 3.2), { face: 'road', rot: rr(f.rnd, -0.15, 0.15) }); },
    mules: (f, q) => {
      for (let i = 0; i < 3; i++) {
        const s = f.at + i * 6.5, d = q.side * (f.half + 1.7), rot = i % 2 ? 0.3 : -0.2;
        f.put('mk_mule', s, d, { face: 'along', rot });
        f.put('mk_laden', s, d, { face: 'along', rot });
      }
    },
    village: (f, q) => {
      const d = q.side * 30;
      f.put('mk_douar1', f.at + 16, d, { face: 'road', y: f.groundY(f.at + 16, d) - 0.3 });
      f.put('mk_douar0', f.at + 46, d + q.side * 12, { face: 'road', y: f.groundY(f.at + 46, d + q.side * 12) - 0.3 });
      for (let i = 0; i < 9; i++) f.put('mk_walnut', f.at + rr(f.rnd, -10, 60), q.side * rr(f.rnd, 9, 18), { rot: f.rnd() * 6 });
    },
    cliffs: (f, q) => {
      // the pass is cut through banded red rock
      for (let i = 0; i < 14; i++) {
        const s = f.at + i * 5 + rr(f.rnd, -2, 2), d = q.side * (f.half + 9 + f.rnd() * 5);
        f.put(`mk_rock${i % 3}`, s, d, { y: f.groundY(s, d) + rr(f.rnd, 0, 3), scale: [rr(f.rnd, 4, 6), rr(f.rnd, 5, 11), rr(f.rnd, 4, 6)], rot: f.rnd() * 6 });
      }
    },
    ksar: (f) => {
      const s = f.at + 430, d = -96;
      f.put('mk_ksar', s, d, { y: f.groundY(s, d) - 0.5, rot: 0.62 });
      for (let i = 0; i < 130; i++) {
        const ss = f.at + rr(f.rnd, 180, 560), dd = -rr(f.rnd, 26, 56);
        f.put(i % 3 === 0 ? 'mk_date' : i % 3 === 1 ? 'mk_date2' : 'mk_oleander', ss, dd, { rot: f.rnd() * 6 });
      }
    },
  };

  return {
    parts, populate, events,
    update: ({ t }) => { clock.value = t; },
    backdrop(b) {
      // the High Atlas, snow on the summits, ahead and to the sides
      b.range({ r0: 1500, r1: 2300, na: 720, nr: 30, height: (x, z, th, t) => b.crest(t, x, z) * b.sunGap(th, 0.3) * (40 + 210 * b.ridged(x / 620, z / 620)) },
        { rock: '#8a6450', rock2: '#9a7458', veg: '#6a6a3a', vegLine: 120, vegAmt: 0.5, snowLine: 215, snowAmt: 0.8, streak: 0.6, strata: 0.3, haze: 0.45, bump: 0.95 }, -24);
      b.range({ r0: 2400, r1: 3200, na: 600, nr: 22, height: (x, z, th, t) => b.crest(t, x, z) * b.sunGap(th, 0.4) * (150 + 330 * b.ridged(x / 820 + 5, z / 820)) },
        { rock: '#6c6472', rock2: '#78707c', snowLine: 260, snowAmt: 1, streak: 1, haze: 0.66, bump: 0.8 }, -32);
    },
  };
}

const maFlat = sides(flat({ drop: 0.15, rough: 0.12 }));
const maPalm = sides(hills({ amp: 2.5, from: 30, reach: 80, scale: 90 }));
const maValley = sides(mountains({ height: 90, from: 22, reach: 210, scale: 120, foot: 3 }), river({ from: 12, width: 14, depth: 1.4, bank: 1.5, far: 70 }));
const maPass = sides(cliff({ from: 11, height: 30, run: 34, ledge: 6 }), valley({ from: 9, depth: 15, run: 40, floor: 50, rise: 90 }));
const maKsar = (s, a, ry, level, side) => ry - 0.3 - (side < 0 ? 4 * smooth(16, 30, a) * (1 - smooth(52, 66, a)) : 0) + (side > 0 ? 40 * smooth(90, 300, a) * (0.4 + ridged(s / 150, a / 150)) : 0) + 0.5 * fbm(s / 30, a / 30) * smooth(10, 30, a);
const MA_RED = { verge: ['soil', [1.3, 0.86, 0.62]], land: ['soil', [1.3, 0.84, 0.6]], rock: { above: 12, tint: [1.35, 0.85, 0.66] } };

const MARRAKECH = {
  id: 'ma-marrakech', country: 'Maroc', name: 'Marrakech – Atlas', flag: '🇲🇦', continent: 'africa',
  blurb: 'Quảng trường Jemaa el-Fnaa, tường thành đỏ, vườn chà là, làng Berber và thành đất Aït Benhaddou',
  leftHand: false, kind: ['town', 'mountain', 'desert'], season: 'spring',
  road: { lanes: 2, laneWidth: 3, shoulder: 0.3, surface: 'asphalt', markings: { centre: 'dashed-white', edge: 'white' }, bend: 0.55, height: (s) => 5.5 + 0.5 * Math.sin(s / 230) + 16 * smooth(2900, 4600, s) - 12 * smooth(5000, 5800, s) },
  water: { level: 2.2, color: '#6a5a40', mix: 0.7, waves: 0.2 },
  times: { sunset: 5, day: 3, night: 2, dawn: 2 },
  weather: { clear: 7, overcast: 1.5, rain: 0.4, fog: 0.3 },
  air: { tint: '#e2bc98', mix: 0.14, near: 260, far: 1700 },
  life: [],
  traffic: { density: 0.35, mix: { sedan: 4, hatch: 2, van: 2, moto: 3, bicycle: 1.2, pickup: 1, bus: 0.4, boxtruck: 0.6 } },
  people: { density: 0.5, dress: ['djellaba có mũ trùm', 'khăn trùm đầu', 'giày da babouche vàng', 'khăn turban Berber'], activities: ['bán nước cam', 'uống trà bạc hà', 'thổi kèn dụ rắn', 'dệt thảm', 'chăn dê', 'dắt la thồ hàng'] },
  signs: { style: 'vienna', name: 'مراكش', alt: 'Marrakech' },
  authentic: {
    souks: 'Chợ đêm Jemaa el-Fnaa: hàng quán nướng, súp harira và tagine dưới đèn',
    juice: 'Xe bán nước cam vắt là hình ảnh của quảng trường Jemaa el-Fnaa',
    charmers: 'Người dụ rắn trải thảm trên quảng trường, một phần di sản truyền khẩu UNESCO ghi nhận',
    koutoubia: 'Tháp giáo đường Koutoubia thế kỷ 12 với ba quả cầu đồng trên đỉnh',
    storks: 'Cò trắng làm tổ trên tường thành đất của Marrakech',
    bab: 'Cổng Bab Agnaou chạm đá vào khu Kasbah',
    caleche: 'Xe ngựa calèche xanh đen đón khách quanh tường thành',
    camels: 'Lạc đà trong rừng chà là Palmeraie',
    balloons: 'Khinh khí cầu bay lúc bình minh ngoài Marrakech',
    pottery: 'Hàng gốm tagine tráng men bên đường lên Ourika',
    rugs: 'Thảm Berber dệt tay treo bán ven đường núi',
    mules: 'La thồ hàng là phương tiện của làng núi Atlas',
    village: 'Làng Berber nhà đất mái bằng xếp tầng trên sườn núi, dưới bóng óc chó',
    cliffs: 'Đường đèo Tizi n’Tichka cắt qua núi đá đỏ',
    animals: 'Đàn dê và cừu trên sườn núi Atlas',
    birds: 'Chim én và đại bàng núi',
    ksar: 'Ksar Aït Benhaddou, thành đất nhiều tháp bên bờ suối cạn, di sản UNESCO',
  },
  route: {
    length: 6600, limit: 55, blend: 120,
    zones: [{ from: 0, limit: 40 }, { from: 1900, limit: 60 }],
    segments: [
      { at: 0, id: 'jemaa', name: 'Quảng trường Jemaa el-Fnaa', people: { density: 0.95 }, terrain: maFlat, pavement: 2.6, kerb: '#c89a7c', ground: { land: ['paving', [1.1, 0.84, 0.68]], pave: ['paving', [1.05, 0.82, 0.68]] }, plants: [{ kind: 'mk_orange', every: 29, d: [7.6, 8] }] },
      { at: 900, id: 'ramparts', name: 'Dọc tường thành đỏ', terrain: maFlat, pavement: 2.4, kerb: '#c89a7c', ground: { land: ['soil', [1.3, 0.86, 0.62]], pave: ['paving', [1.1, 0.84, 0.68]] }, plants: [{ kind: 'mk_orange', every: 15, d: [6.4, 6.8] }, { kind: 'mk_date', per100: 3, d: [8.5, 11.5], side: 'left' }] },
      { at: 1900, id: 'palmeraie', name: 'Vườn chà là Palmeraie', terrain: maPalm, ground: MA_RED, plants: [
        { kind: 'mk_date', per100: 11, d: [6, 70], bias: 1.3 }, { kind: 'mk_date2', per100: 9, d: [7, 50] }, { kind: 'mk_barley', per100: 120, d: [8, 30], side: 'left' }, { kind: 'mk_dry', per100: 40, d: [4, 30] }, { kind: 'mk_olive', per100: 2, d: [12, 60] },
      ] },
      { at: 2900, id: 'ourika', name: 'Thung lũng Ourika', terrain: maValley, ground: { ...MA_RED, land: ['soil', [1.2, 0.9, 0.62]], shore: ['soil', [1.0, 0.82, 0.62]] }, plants: [
        { kind: 'mk_walnut', per100: 6, d: [8, 34], side: 'right' }, { kind: 'mk_walnut', per100: 2, d: [30, 80], side: 'left' }, { kind: 'mk_olive', per100: 5, d: [9, 60], side: 'left' }, { kind: 'mk_oleander', per100: 8, d: [8, 13], side: 'right' }, { kind: 'mk_barley', per100: 140, d: [6, 22], side: 'left' }, { kind: 'mk_juniper', per100: 5, d: [20, 110] },
      ] },
      { at: 4300, id: 'tichka', name: 'Đèo Tizi n’Tichka', terrain: maPass, ground: MA_RED, plants: [
        { kind: 'mk_juniper', per100: 9, d: [7, 90] }, { kind: 'mk_cedar', per100: 1.2, d: [14, 80], side: 'left' }, { kind: 'mk_dry', per100: 40, d: [4, 24] },
      ] },
      { at: 5500, id: 'benhaddou', name: 'Aït Benhaddou', terrain: sides(maKsar), ground: { ...MA_RED, shore: ['soil', [1.1, 0.9, 0.7]] }, plants: [
        { kind: 'mk_dry', per100: 30, d: [5, 26] }, { kind: 'mk_date2', per100: 3, d: [8, 24], side: 'right' }, { kind: 'mk_juniper', per100: 3, d: [20, 80], side: 'right' },
      ] },
    ],
    events: [
      { at: 130, span: 40, kind: 'souks', name: 'Chợ đêm Jemaa el-Fnaa', clear: [[-34, -5], [4, 8]] },
      { at: 310, span: 20, kind: 'juice', name: 'Hàng nước cam', params: { side: 1 }, clear: [4, 10] },
      { at: 500, span: 40, kind: 'koutoubia', name: 'Tháp Koutoubia', lead: 1100, trail: 350, clear: [-60, -5] },
      { at: 700, span: 26, kind: 'charmers', name: 'Góc người dụ rắn', params: { side: 1 }, clear: [4, 12] },
      { at: 870, span: 26, kind: 'caleche', name: 'Bến xe ngựa', params: { side: -1 }, clear: [-9, -3] },
      { at: 1080, span: 14, kind: 'storks', name: 'Tổ cò trên tường thành', params: { side: -1 }, clear: [-22, -8] },
      { at: 1300, span: 60, kind: 'bab', name: 'Cổng Bab Agnaou', params: { side: 1 }, clear: [4.5, 24], lead: 700 },
      { at: 1520, span: 26, kind: 'caleche', name: 'Xe ngựa calèche', params: { side: 1 }, clear: [3, 9] },
      { at: 1740, span: 14, kind: 'storks', name: 'Đàn cò trên thành', params: { side: -1 }, clear: [-22, -8] },
      { at: 1980, span: 30, kind: 'camels', name: 'Lạc đà trong vườn chà là', params: { side: 1 }, clear: [6, 18] },
      { at: 2160, span: 40, kind: 'balloons', name: 'Khinh khí cầu bình minh', params: { count: 5, d: -140 } },
      { at: 2350, span: 20, kind: 'mules', name: 'Đàn la thồ cỏ', params: { side: -1 }, clear: [-9, -3] },
      { at: 2540, span: 60, kind: 'animals', name: 'Đàn lạc đà', params: { species: 'camel', d: -18, count: 6 }, clear: [-36, -9] },
      { at: 2760, span: 20, kind: 'pottery', name: 'Hàng gốm tagine', params: { side: 1 }, clear: [4, 11] },
      { at: 2980, span: 60, kind: 'village', name: 'Làng Berber', params: { side: -1 }, clear: [-48, -8], lead: 800 },
      { at: 3200, span: 22, kind: 'rugs', name: 'Thảm Berber phơi nắng', params: { side: -1 }, clear: [-10, -4] },
      { at: 3390, span: 60, kind: 'animals', name: 'Đàn dê trên nương', params: { species: 'goat', d: -14, count: 16 }, clear: [-28, -7] },
      { at: 3620, span: 20, kind: 'pottery', name: 'Gốm men xanh', params: { side: -1 }, clear: [-11, -4] },
      { at: 3810, span: 60, kind: 'village', name: 'Bản đất đỏ trên sườn núi', params: { side: -1 }, clear: [-48, -8], lead: 800 },
      { at: 4060, span: 20, kind: 'mules', name: 'La thồ hàng về làng', params: { side: -1 }, clear: [-9, -3] },
      { at: 4230, span: 40, kind: 'birds', name: 'Đại bàng liệng trên đèo', params: { species: 'eagle', d: 40, count: 4 } },
      { at: 4420, span: 70, kind: 'cliffs', name: 'Vách đá đỏ đèo Tichka', params: { side: -1 }, clear: [-22, -8] },
      { at: 4650, span: 20, kind: 'rugs', name: 'Sạp thảm trên đèo', params: { side: -1 }, clear: [-10, -4] },
      { at: 4830, span: 50, kind: 'animals', name: 'Đàn dê núi', params: { species: 'goat', d: -10, count: 12 }, clear: [-18, -6] },
      { at: 5060, span: 70, kind: 'cliffs', name: 'Hẻm núi đá đỏ', params: { side: -1 }, clear: [-22, -8] },
      { at: 5290, span: 20, kind: 'pottery', name: 'Hàng gốm chân đèo', params: { side: -1 }, clear: [-11, -4] },
      { at: 5520, span: 470, kind: 'ksar', name: 'Ksar Aït Benhaddou', lead: 1500, trail: 600, clear: [-160, -18] },
      { at: 5930, span: 30, kind: 'camels', name: 'Lạc đà bên suối cạn', params: { side: 1 }, clear: [6, 18] },
      { at: 6150, span: 20, kind: 'rugs', name: 'Thảm treo dưới chân thành', params: { side: 1 }, clear: [4, 10] },
      { at: 6340, span: 20, kind: 'mules', name: 'La nghỉ bên đường', params: { side: 1 }, clear: [3, 9] },
      { at: 6480, span: 30, kind: 'birds', name: 'Chim én chiều', params: { species: 'swallow', d: -18, count: 22 } },
    ],
  },
  init: marrakechInit,
};

/* ################################ CAPE TOWN: Bo-Kaap, Camps Bay, Chapman's Peak, Hout Bay, Muizenberg, Cape Point ################################ */
const CT_BRIGHT = ['#3aa86a', '#e8548a', '#28a8c0', '#f2bc24', '#2a62b8', '#f07a2a', '#8cc63c', '#a85ab8', '#e8423a', '#48c0a8'];
function kaapHouse(b, v, rnd) {
  // a Cape Malay house: flat roof behind a moulded parapet, white-framed sashes, a raised stoep
  const w = [6, 5, 7, 5.6, 6.4][v % 5], two = v % 2 === 0, h = two ? 6.2 : 3.9, d = 6, wall = `plaster${CT_BRIGHT[[1, 3, 9, 4, 0, 5, 7, 8][v]]}`, white = 'paint#f6f2e8';
  const floor = 0.62;
  b.facade({ x0: -w / 2, x1: w / 2, y0: floor, z: 0, floors: two ? 2 : 1, fh: two ? 2.75 : h - floor, bays: w > 5.5 ? 3 : 2, wall, win: 'window', ww: 0.5, wh: 0.66, frame: 'wood#f4f0e8', door: v % 2 ? 0 : 1, doorFill: ['door#6a3418', 'door#1c4a7a', 'door#2a6a4a'][v % 3], cornice: false });
  for (const s of [-1, 1]) b.quad(V(s * w / 2, -0.3, s > 0 ? 0 : -d), V(s * w / 2, -0.3, s > 0 ? -d : 0), V(s * w / 2, h, s > 0 ? -d : 0), V(s * w / 2, h, s > 0 ? 0 : -d), wall);
  b.quad(V(w / 2, -0.3, -d), V(-w / 2, -0.3, -d), V(-w / 2, h, -d), V(w / 2, h, -d), wall);
  b.box(-w / 2, -0.3, -0.02, w / 2, floor, 0.02, wall);
  b.quad(V(-w / 2, h - 0.2, 0), V(w / 2, h - 0.2, 0), V(w / 2, h - 0.2, -d), V(-w / 2, h - 0.2, -d), 'concrete#9a948a');
  // parapet: white mouldings, sometimes a curved gable in the middle
  b.box(-w / 2 - 0.08, h - 0.42, -0.1, w / 2 + 0.08, h - 0.28, 0.16, white);
  b.box(-w / 2 - 0.04, h - 0.28, -0.22, w / 2 + 0.04, h + 0.32, 0.03, wall);
  b.box(-w / 2 - 0.1, h + 0.32, -0.28, w / 2 + 0.1, h + 0.45, 0.1, white);
  if (v === 1 || v === 4) {
    const pts = [[-w * 0.28, h + 0.4]];
    for (let i = 0; i <= 10; i++) { const a = Math.PI - (i / 10) * Math.PI; pts.push([Math.cos(a) * w * 0.17, h + 0.75 + Math.sin(a) * 0.55]); }
    pts.push([w * 0.28, h + 0.4]);
    wallWithHoles(b, pts, [], -0.2, 0.02, wall);
    for (let i = 0; i < pts.length - 1; i++) b.beam(V(pts[i][0], pts[i][1], 0.04), V(pts[i + 1][0], pts[i + 1][1], 0.04), 0.1, white);
  }
  for (const s of [-1, 1]) b.box(s * w / 2 - 0.12, floor, -0.02, s * w / 2 + 0.12, h - 0.42, 0.07, white);
  // the stoep with its low seat walls and steps
  b.box(-w / 2, -0.3, 0, w / 2, floor, 1.5, 'stone#b8ac9c');
  b.box(-w / 2, floor, 1.28, -0.75, floor + 0.55, 1.5, wall); b.box(0.75, floor, 1.28, w / 2, floor + 0.55, 1.5, wall);
  b.box(-w / 2, floor + 0.55, 1.24, -0.72, floor + 0.64, 1.54, white); b.box(0.72, floor + 0.55, 1.24, w / 2, floor + 0.64, 1.54, white);
  for (let i = 0; i < 3; i++) b.box(-0.7, -0.3, 1.5, 0.7, floor - 0.2 * (i + 1) + 0.01, 1.78 + i * 0.28, 'stone#c8bcac');
  if (rnd() < 0.6) for (const x of [-w / 2 + 0.6, w / 2 - 0.6]) { b.lathe(x, floor, 0.45, [[0.15, 0], [0.24, 0.3], [0.26, 0.32]], 'paint#b0603a', { seg: 9 }); ball(b, x, floor + 0.55, 0.45, 0.28, pick(rnd, ['leaf#3a7a32', 'leaf#5a8a3a']), { seg: 8, steps: 5 }); }
}
function kaapMosque(b) {
  // a small neighbourhood mosque, white and green, among the houses
  const white = 'plaster#f4f0e6', green = 'paint#2a7a52';
  b.box(-6, -0.5, -9, 4, 6.4, -0.3, white);
  wallWithHoles(b, [[-6, -0.5], [4, -0.5], [4, 6.4], [-6, 6.4]], [-4.2, -1.2, 1.8].map((x) => archHole(x, 1.5, 3.3, 1.1, 1.1)), -0.3, 0, white);
  for (const x of [-4.2, -1.2, 1.8]) { b.quad(V(x - 0.75, 1.1, -0.22), V(x + 0.75, 1.1, -0.22), V(x + 0.75, 4.4, -0.22), V(x - 0.75, 4.4, -0.22), x === -1.2 ? 'door#2a5a3a' : 'archwindow'); }
  b.box(-6.1, 6.4, -9.1, 4.1, 6.7, 0.15, green);
  for (let x = -5.8; x < 3.8; x += 0.8) b.box(x, 6.7, -0.1, x + 0.45, 7.2, 0.1, white);
  b.box(4, -0.5, -3, 6.6, 12.5, -0.3, white);
  for (const y of [3, 7, 10]) b.box(5, y, -0.31, 5.6, y + 1.3, -0.26, 'archwindow');
  for (const y of [8.8, 12.5]) b.box(3.8, y, -3.2, 6.8, y + 0.28, -0.1, green);
  b.cyl(5.3, 12.8, -1.65, 0.9, 0.9, 2.2, white, { seg: 10 });
  onionDome(b, 5.3, 15, -1.65, 1.1, green, { seg: 16 });
}
function seaVilla(b, v, rnd) {
  // the houses stacked on the slope above Camps Bay: flat white terraces and glass, a few older hipped
  // roofs, dark stone and timber, pools on the decks, planting everywhere
  const kind = v % 5;
  const w = [13, 10.5, 15, 12, 9][kind], wall = tinted(`plaster${['#f4f1ea', '#f0e2c8', '#e2dcd2', '#efeae0', '#9a9690'][kind]}`);
  const glass = () => ({ l: 'glass', c: pick(rnd, ['#4a7890', '#5a8aa0', '#3c6478']), glow: rnd() < 0.55 ? 0.45 : 0, glowColor: '#ffd090' });
  const green = () => pick(rnd, ['leaf#3a6a34', 'leaf#4c7c3a', 'leaf#2e5a30', 'leaf#5a8444']);
  const shrub = (x, y, z, r) => b.lathe(x, y, z, [[r * 0.4, 0], [r, r * 0.6], [r * 0.85, r * 1.2], [0.04, r * 1.6]], green(), { seg: 7, flat: true });
  // a glazed front between x0..x1 at depth z: recessed panes, slim frames, a sliding door left open here and there
  const front = (x0, x1, y0, h, z) => {
    for (let x = x0; x < x1 - 0.3; x += 1.55) {
      const x2 = Math.min(x1, x + 1.55);
      b.quad(V(x + 0.05, y0 + 0.08, z - 0.12), V(x2 - 0.05, y0 + 0.08, z - 0.12), V(x2 - 0.05, y0 + h, z - 0.12), V(x + 0.05, y0 + h, z - 0.12), glass());
      b.box(x - 0.035, y0, z - 0.14, x + 0.035, y0 + h, z - 0.04, 'metal#3c4448');
      if (rnd() < 0.22) b.quad(V(x + 0.1, y0 + 0.1, z - 0.1), V(x + 0.75, y0 + 0.1, z - 0.1), V(x + 0.75, y0 + h - 0.1, z - 0.1), V(x + 0.1, y0 + h - 0.1, z - 0.1), 'fabric#f2ece0');
    }
    b.box(x0, y0 + h, z - 0.16, x1, y0 + h + 0.09, z - 0.02, 'metal#3c4448');
  };
  const balustrade = (x0, x1, y, z) => {
    b.quad(V(x0, y + 0.08, z), V(x1, y + 0.08, z), V(x1, y + 0.98, z), V(x0, y + 0.98, z), { l: 'glass', c: '#b8d4dc' }, { double: true });
    b.box(x0, y + 0.98, z - 0.04, x1, y + 1.05, z + 0.04, 'metal#d0d4d4');
    for (let x = x0; x <= x1 + 0.01; x += (x1 - x0) / Math.max(1, Math.round((x1 - x0) / 1.8))) b.box(x - 0.025, y, z - 0.03, x + 0.025, y + 1.0, z + 0.03, 'metal#c0c4c4');
  };
  const sideWindows = (x, s, y0, z0, z1) => { for (let z = z0 + 0.8; z < z1 - 1.2; z += 2.3) b.box(x - 0.04, y0 + 0.9, z, x + 0.04, y0 + 2.4, z + 1.1, glass()); };
  // the stone plinth holding the plot on the slope, with a garden wall and hedge along its front
  b.box(-w / 2 - 0.8, -6, -7.4, w / 2 + 0.8, 0, 5.2, ['stone#a89a88', 'rubble#b8a48c', 'rubble#8a8078', 'stone#b0a494', 'rubble#9a8a74'][kind]);
  for (let x = -w / 2 - 0.4; x < w / 2 + 0.6; x += rr(rnd, 0.9, 1.4)) shrub(x, -0.1, 4.7, rr(rnd, 0.4, 0.75));
  if (kind === 1) { // an older house under a hipped tile roof
    b.facade({ x0: -w / 2, x1: w / 2, y0: 0, z: 2.6, floors: 2, fh: 3, bays: 4, wall, win: 'window', ww: 0.62, wh: 0.66, frame: 'wood#f4f0e6', cornice: true });
    for (const s of [-1, 1]) b.quad(V(s * w / 2, 0, s > 0 ? 2.6 : -5), V(s * w / 2, 0, s > 0 ? -5 : 2.6), V(s * w / 2, 6, s > 0 ? -5 : 2.6), V(s * w / 2, 6, s > 0 ? 2.6 : -5), wall);
    b.quad(V(w / 2, 0, -5), V(-w / 2, 0, -5), V(-w / 2, 6, -5), V(w / 2, 6, -5), wall);
    for (const s of [-1, 1]) sideWindows(s * (w / 2 + 0.01), s, 3, -4.6, 2.2);
    b.hip(0, 6, -1.2, w, 7.6, 2.6, 'tile#b4623c', { over: 0.7 });
    b.box(-w / 2, 2.95, 2.6, w / 2, 3.07, 3.9, 'wood#e8e0d0', { bottom: true });
    balustrade(-w / 2, w / 2, 3.07, 3.85);
    for (const x of [-w / 2 + 0.2, 0, w / 2 - 0.2]) b.cyl(x, 0, 3.75, 0.09, 0.09, 2.95, 'paint#f4f0e6', { seg: 6 });
    return;
  }
  const floors = [3, 0, 2, 4, 3][kind];
  let y = 0;
  for (let i = 0; i < floors; i++) {
    const x0 = -w / 2 + (kind === 2 ? i * 2.4 : kind === 0 ? i * 0.6 : kind === 4 && i === 2 ? 1.6 : 0);
    const x1 = w / 2 - (kind === 0 ? i * 1.8 : kind === 2 && i ? -0.8 : 0);
    const zf = 3 - i * [1.7, 0, 1.1, 0.25, 1.4][kind];
    const skin = kind === 4 && i === 1 ? 'wood#8a5c38' : wall;
    b.box(x0 + 0.1, y, -6, x1 - 0.1, y + 2.9, zf - 0.3, skin);
    for (const [x, s] of [[x0 + 0.1, -1], [x1 - 0.1, 1]]) sideWindows(x + s * 0.02, s, y, -5.6, zf - 0.5);
    // solid piers at the ends and one panel of wall or timber slats breaking up the glass
    const gap = x0 + (x1 - x0) * rr(rnd, 0.28, 0.62);
    front(x0 + 0.55, gap, y + 0.05, 2.6, zf - 0.1);
    front(gap + 1.6, x1 - 0.55, y + 0.05, 2.6, zf - 0.1);
    b.box(x0 + 0.1, y, zf - 0.3, x0 + 0.55, y + 2.9, zf + 0.05, skin);
    b.box(x1 - 0.55, y, zf - 0.3, x1 - 0.1, y + 2.9, zf + 0.05, skin);
    b.box(gap, y, zf - 0.3, gap + 1.6, y + 2.9, zf + 0.05, skin);
    if (rnd() < 0.6) for (let x = gap + 0.1; x < gap + 1.55; x += 0.19) b.box(x, y + 0.1, zf + 0.05, x + 0.07, y + 2.8, zf + 0.12, 'wood#a87448');
    // the slab above reaches out as the terrace of the floor over it
    const out = i === floors - 1 ? 0.8 : 1.35;
    b.box(x0 - 0.2, y + 2.9, -6.2, x1 + 0.2, y + 3.2, zf + out, wall, { bottom: true });
    if (i < floors - 1) {
      balustrade(x0 - 0.1, x1 + 0.1, y + 3.2, zf + out - 0.08);
      if (rnd() < 0.7) for (let k = 0; k < 3; k++) shrub(rr(rnd, x0 + 0.5, x1 - 0.5), y + 3.2, zf + out - 0.55, rr(rnd, 0.22, 0.45));
    } else {
      b.box(x0, y + 3.2, -6, x1, y + 3.55, -5.7, wall);
      for (let k = 0; k < 7; k++) shrub(rr(rnd, x0 + 0.6, x1 - 0.6), y + 3.2, rr(rnd, -5.4, -1), rr(rnd, 0.25, 0.6));
      if (rnd() < 0.7) { b.cyl(x0 + 2, y + 3.2, zf - 1, 0.04, 0.04, 2.1, 'metal#d8d8d4', { seg: 5 }); b.lathe(x0 + 2, y + 4.95, zf - 1, [[1.3, 0], [0.02, 0.45]], pick(rnd, ['fabric#f4f0e6', 'fabric#2a5a7a', 'fabric#d8a43c']), { seg: 8, flat: true }); }
    }
    y += 3.2;
  }
  // a plunge pool on the front deck
  if (kind === 0 || kind === 2) {
    b.box(-w / 2 + 1, -0.02, 3.3, -w / 2 + 6, 0.16, 4.4, 'stone#d8d0c0');
    b.quad(V(-w / 2 + 1.2, 0.17, 4.25), V(-w / 2 + 5.8, 0.17, 4.25), V(-w / 2 + 5.8, 0.17, 3.45), V(-w / 2 + 1.2, 0.17, 3.45), { l: 'glass', c: '#2ac8d8', glow: 0.4, glowColor: '#40e0f0' });
  }
}
function beachHut(b, v) {
  // Muizenberg's painted timber bathing boxes on little stilts
  const c = ['#e8342a', '#f2c11c', '#2a7ad0', '#2aa860', '#f07a1c', '#30b4c8'][v], trim = ['#f2c11c', '#2a7ad0', '#e8342a', '#f4f0e6', '#2aa860', '#e8548a'][v];
  for (const x of [-1.1, 1.1]) for (const z of [-1.1, 1.1]) b.box(x - 0.09, -0.8, z - 0.09, x + 0.09, 0.5, z + 0.09, 'wood#8a7458');
  b.box(-1.35, 0.5, -1.35, 1.35, 2.85, 1.35, `paint${c}`);
  for (let x = -1.2; x < 1.3; x += 0.28) b.box(x, 0.5, 1.35, x + 0.02, 2.85, 1.36, 'paint#5a4a3a');
  b.gable(0, 2.85, 0, 2.7, 2.7, 1.1, `paint${trim}`, { wall: `paint${c}`, over: 0.22 });
  b.box(-0.55, 0.55, 1.36, 0.55, 2.45, 1.4, `paint${trim}`);
  b.box(-0.47, 0.6, 1.4, 0.47, 2.37, 1.42, `paint${c}`);
  b.box(0.25, 1.4, 1.42, 0.34, 1.55, 1.46, 'metal#c8a03c');
  b.box(-1.5, 0.42, 1.35, 1.5, 0.55, 2.0, 'wood#a8906c');
  for (let i = 0; i < 3; i++) b.box(-0.6, -0.4, 2.0 + i * 0.3, 0.6, 0.35 - i * 0.22, 2.3 + i * 0.3, 'wood#8a7458');
}
function surfboards(b) {
  for (let i = 0; i < 4; i++) {
    const x = -1.2 + i * 0.8, c = ['#f4f0e6', '#2a9ad0', '#f2c11c', '#e8542a'][i];
    const g = new THREE.SphereGeometry(1, 12, 16).scale(0.28, 1.15, 0.05).rotateX(-0.18).translate(x, 1.05, 0);
    b.mesh(g, `paint${c}`); g.dispose();
    b.box(x - 0.015, 0.2, 0.0, x + 0.015, 1.9, 0.06, 'paint#2a3a4a');
  }
  b.beam(V(-1.8, 1.25, -0.25), V(1.8, 1.25, -0.25), 0.07, 'wood#7a5c3c');
  for (const x of [-1.8, 1.8]) b.cyl(x, 0, -0.25, 0.05, 0.05, 1.3, 'wood#7a5c3c', { seg: 6 });
}
function parapet(b) {
  // the low dry-stone wall of the drive, one 4 m length
  const r = rng(3);
  for (let row = 0; row < 3; row++) for (let x = -2; x < 2;) {
    const w = rr(r, 0.35, 0.75);
    b.box(x, row * 0.22 - 0.35, -0.24 + rr(r, -0.02, 0.02), Math.min(2, x + w - 0.04), row * 0.22 - 0.14, 0.24 + rr(r, -0.02, 0.02), pick(r, ['rubble#b09a80', 'rubble#a0886c', 'rubble#bca890']));
    x += w;
  }
  b.box(-2, 0.31, -0.3, 2, 0.43, 0.3, 'stone#b8a890');
}
function jetty(b) {
  // a timber jetty running out along +z
  for (let z = 0; z < 26; z += 0.42) b.box(-1.6, 0.72, z, 1.6, 0.84, z + 0.36, z % 1.26 < 0.5 ? 'wood#8a7050' : 'wood#9a8060');
  for (let z = 0.3; z < 26; z += 3.2) for (const x of [-1.5, 1.5]) { b.cyl(x, -3, z, 0.17, 0.15, 4.2, 'wood#5a4634', { seg: 7 }); }
  for (const x of [-1.62, 1.62]) b.box(x - 0.08, 0.6, 0, x + 0.08, 0.74, 26, 'wood#6a5438');
}
// Chapman's Peak: the road is cut into the mountain - smooth pale granite below, above it the red and
// ochre sandstone standing in ledges. `edge` gives the foot of the face, metres right of the road.
const cutHeight = (s) => 13 + 9 * noise(s / 37, 4.2) + 3 * fbm(s / 11, 9);
const cutFoot = (s) => 2.2 * noise(s / 23, 1.7) + 0.9 * fbm(s / 6, 2);
// The Cape granite under the sandstone breaks into great blocks: leaning joints and flat sheet joints,
// each block standing a little further out or in than its neighbour. joint() is 0 on a block, 1 in a crack.
function graniteBlocks(s, y) {
  const a = s / 3.6 + y * 0.11 + 1.3 * fbm(s / 9, y / 6), b = y / 2.1 + 0.5 * fbm(s / 7, 3.1) + 0.5 * noise(Math.floor(a) * 3.7, 0.4);
  const edge = (t) => Math.min(t - Math.floor(t), 1 - (t - Math.floor(t)));
  return { joint: 1 - smooth(0.02, 0.13, Math.min(edge(a), edge(b))), stand: hash(Math.floor(a) * 17.3 + Math.floor(b) * 5.9) - 0.5 };
}
function cutRock(f, s0, s1, half) {
  const nu = Math.ceil((s1 - s0) / 0.7), x = (s) => f.roadX(s), y0 = (s) => f.roadY(s);
  const face = (u, v) => {
    const s = s0 + u * (s1 - s0), H = cutHeight(s), y = -0.6 + v * (H + 0.6);
    const bed = y / 2.3 + 0.6 * fbm(s / 29, y / 9), step = Math.floor(bed) + smooth(0.6, 1, bed - Math.floor(bed));
    const sandstone = smooth(4.2, 5.4, y + 1.5 * fbm(s / 13, 1)), g = graniteBlocks(s, y);
    let d = half + 3.4 + cutFoot(s) + lerp(0.2 * y, 0.55 * step * 2.3 * 0.42 + 0.14 * y, sandstone)
      + lerp(1.1 * fbm(s / 4, y / 4) + 0.35 * fbm(s / 1.2, y / 1.0) - 0.9 * g.stand + 0.45 * g.joint, 1.5 * fbm(s / 3.1, step * 1.7) + 0.7 * fbm(s / 1.3, y / 1.1), sandstone) - 1.4 * Math.max(0, noise(s / 8.3, y / 14) - 0.55);
    if (v > 0.93) d += (v - 0.93) * 40; // the lip rolls back into the slope
    return V(x(s) + d, y0(s) + y, -(s - f.zero));
  };
  const rock = surface(nu, 44, face, '#b4825a', { closed: false, tint: (c, p, u, v) => {
    const s = s0 + u * (s1 - s0), y = p.y - y0(s), bed = y / 2.3 + 0.6 * fbm(s / 29, y / 9);
    if (y + 1.5 * fbm(s / 13, 1) < 4.8) {
      // weathered grey-brown, never white: dark joints, black seepage from above, rusty and olive blooms
      const g = graniteBlocks(s, y), run = smooth(0.55, 0.78, noise(s / 1.7, y / 9));
      c.setStyle('#7c6c60').multiplyScalar(0.84 + 0.3 * noise(s * 0.9, y * 1.2) + 0.22 * g.stand - 0.42 * g.joint - 0.3 * run);
      c.lerp(new THREE.Color('#8a6038'), 0.6 * smooth(0.6, 0.85, noise(s / 3.4 + 5, y / 2.2)));
      c.lerp(new THREE.Color('#4c5434'), 0.55 * smooth(0.64, 0.86, noise(s / 2.6 + 11, y / 1.7)));
    } else c.multiplyScalar(0.72 + 0.56 * noise(Math.floor(bed) * 7.3, s / 31) - 0.3 * smooth(0.8, 1, bed - Math.floor(bed)) - 0.22 * smooth(0.62, 0.82, noise(s / 2.2, y / 12)));
  } });
  return rock;
}
// the half tunnel: a lip of bedded rock curving out over the inside lane, deepest in the middle
function overhangRock(f, s0, s1, half) {
  const prof = [[half + 4.6, 3.4], [half + 3.8, 5.6], [half + 1.6, 6.9], [-1, 7.4], [-1.4, 8.1], [-0.6, 9.3], [half + 0.8, 10.6], [half + 4, 12.8], [half + 7.5, 13.5]];
  return surface(Math.ceil((s1 - s0) / 1.2), 32, (u, v) => {
    const s = s0 + u * (s1 - s0), k = Math.sin(clamp01(u) * Math.PI) ** 0.55;
    const t = v * (prof.length - 1), i = Math.min(prof.length - 2, Math.floor(t)), w = t - i;
    let d = lerp(prof[i][0], prof[i + 1][0], w), y = lerp(prof[i][1], prof[i + 1][1], w);
    d = lerp(half + 5.4, d, k);
    d += 0.7 * fbm(s / 3.3, v * 9) + 0.35 * fbm(s / 1.2, v * 23);
    y += 0.65 * fbm(s / 2.7 + 4, v * 11) + 0.25 * fbm(s / 0.9, v * 31);
    return V(f.roadX(s) + d, f.roadY(s) + y, -(s - f.zero));
  }, '#9a6c4a', { closed: false, tint: (c, p, u, v) => c.multiplyScalar(0.72 + 0.5 * noise(p.y * 1.7, u * 9) + 0.2 * noise(u * 70, v * 30) - 0.2) });
}
function harbourShed(b, v) {
  const k = v % 4, w = [12, 9, 14, 7][k], d = [8, 7, 8, 6][k], h = [3.6, 3.2, 5.6, 2.9][k], z = d / 2;
  const wall = ['plaster#e8e4da', 'wood#3a6a82', 'metal#c8c8c0', 'plaster#d85a3a'][k];
  const roof = ['metal#8a9498', 'metal#a84a34', 'metal#66707a', 'metal#2a6a5a'][k];
  const trim = 'wood#f4f0e8';
  b.box(-w / 2, -0.4, -z, w / 2, h, z, wall);
  // windows and doors stand a hand proud of the boards, framed in white
  const pane = (x, y, pw, ph, mat) => {
    b.quad(V(x - pw / 2, y, z + 0.05), V(x + pw / 2, y, z + 0.05), V(x + pw / 2, y + ph, z + 0.05), V(x - pw / 2, y + ph, z + 0.05), mat);
    for (const [x0, y0, x1, y1] of [[-pw / 2 - 0.1, -0.1, pw / 2 + 0.1, 0], [-pw / 2 - 0.1, ph, pw / 2 + 0.1, ph + 0.1], [-pw / 2 - 0.1, 0, -pw / 2, ph], [pw / 2, 0, pw / 2 + 0.1, ph], [-0.03, 0, 0.03, ph]]) b.box(x + x0, y + y0, z, x + x1, y + y1, z + 0.09, trim);
  };
  for (let x = -w / 2 + 1.3; x < w / 2 - 0.8; x += 2.3) pane(x, 0.95, 1.1, 1.25, 'window');
  if (k === 2) for (let x = -w / 2 + 1.3; x < w / 2 - 0.8; x += 2.3) pane(x, 3.5, 1.1, 1.0, 'window');
  pane(w / 2 - 1.2 - (k === 3 ? 0.3 : 0), 0, 1.3, 2.3, k === 1 ? 'door#c8a03c' : 'door#1c4a5a');
  for (const s of [-1, 1]) for (let q = -z + 1.6; q < z - 0.8; q += 2.4) b.box(s * w / 2 - 0.05, 1.0, q - 0.55, s * w / 2 + 0.05, 2.2, q + 0.55, 'window');
  if (k === 2) b.hip(0, h, 0, w, d, 2.0, roof, { over: 0.4 });
  else b.gable(0, h, 0, w, d, [2.0, 2.4, 2.0, 1.3][k], roof, { wall, over: 0.4 });
  if (k !== 2) { // a striped awning over the counter and tables before it
    b.quad(V(-w / 2 + 0.3, 2.45, z + 2.1), V(w / 2 - 2.2, 2.45, z + 2.1), V(w / 2 - 2.2, h - 0.15, z + 0.08), V(-w / 2 + 0.3, h - 0.15, z + 0.08), ['fabric#2a6a8a', 'fabric#c8381c', 'fabric#2a6a4a', 'fabric#f2b81c'][k], { double: true });
    for (let x = -w / 2 + 1.4; x < w / 2 - 3; x += 2.2) { b.cyl(x, 0, z + 1.4, 0.04, 0.04, 0.74, 'metal#8a8e92', { seg: 5 }); b.cyl(x, 0.74, z + 1.4, 0.4, 0.4, 0.04, 'wood#a87c4c', { seg: 9 }); for (const s of [-0.7, 0.7]) b.box(x + s - 0.2, 0.42, z + 1.2, x + s + 0.2, 0.48, z + 1.6, 'wood#6a4a32'); }
  }
  // the gear of a fishing harbour: crab pots, crates, floats, a coil of rope
  for (let i = 0; i < 7; i++) {
    const x = w / 2 + 0.7 + (i % 3) * 0.75, q = -1.5 + Math.floor(i / 3) * 0.9 + (i % 2) * 0.2, y = i > 5 ? 0.6 : 0;
    b.box(x - 0.32, y, q - 0.32, x + 0.32, y + 0.55, q + 0.32, i % 3 ? 'lattice#8a6a44' : 'paint#2a6a9a');
  }
  for (let i = 0; i < 5; i++) ball(b, -w / 2 - 0.5, 0.25 + (i % 3) * 0.3, -0.8 + i * 0.42, 0.22, i % 2 ? 'paint#e85a1c' : 'paint#f4f0e6', { seg: 7, steps: 5 });
}
function capeSign(b) {
  // the long wooden board at the end of the peninsula, text above its two posts
  for (const x of [-2.4, 2.4]) b.box(x - 0.14, 0, -0.14, x + 0.14, 1.9, 0.14, 'wood#7a5a38');
  b.box(-3, 1.0, -0.09, 3, 2.05, 0.09, 'wood#c8a468');
  for (let i = 0; i < 30; i++) { const x = -3 + (i % 10) * 0.6 + 0.3; ball(b, x * 1.02, 0.12 + (i % 3) * 0.05, -0.2 + (i % 4) * 0.2, 0.22, 'rubble#9a8c7a', { seg: 7, steps: 4, sy: 0.6 }); }
}
function protea(b, v, far) {
  // a king protea bush: leathery leaves and great pink cup-shaped heads
  const r = rng(40 + v);
  if (far) {
    b.lathe(0, 0, 0, [[0.3, 0], [0.72, 0.35], [0.5, 0.75], [0.04, 0.9]], 'leaf#5a7a48', { seg: 6, flat: true });
    for (let h = 0; h < 4; h++) { const a = h * 1.7, x = Math.cos(a) * 0.35, z = Math.sin(a) * 0.35; b.blade(V(x - 0.1, 0.85, z), V(x + 0.1, 0.85, z), V(x, 1.08, z), 'paint#ee809c'); }
    return;
  }
  for (let i = 0; i < 130; i++) {
    const a = r() * TAU, k = Math.sqrt(r()) * 0.75, y = 0.12 + r() * 0.75 * (1 - k * 0.6);
    const p = V(Math.cos(a) * k, y, Math.sin(a) * k), out = V(Math.cos(a) * 0.19, 0.12 + r() * 0.14, Math.sin(a) * 0.19), side = V(-Math.sin(a) * 0.07, 0, Math.cos(a) * 0.07);
    b.quad(p.clone().sub(side), p.clone().add(out.clone().multiplyScalar(0.5)).add(side), p.clone().add(out), p.clone().add(out.clone().multiplyScalar(0.4)).sub(side), pick(r, ['leaf#5a7a48', 'leaf#6a8a50', 'leaf#4a6a3c']), { double: true });
  }
  for (let h = 0; h < 5; h++) {
    const a = r() * TAU, k = r() * 0.5, cx = Math.cos(a) * k, cz = Math.sin(a) * k, cy = 0.82 + r() * 0.18;
    b.beam(V(cx * 0.6, 0.3, cz * 0.6), V(cx, cy, cz), 0.025, 'wood#5a5a30');
    for (let ring = 0; ring < 2; ring++) for (let i = 0; i < 14; i++) {
      const q = (i / 14) * TAU + ring * 0.22, R = 0.07 + ring * 0.045, p = V(cx + Math.cos(q) * 0.04, cy, cz + Math.sin(q) * 0.04);
      const tip = V(cx + Math.cos(q) * (R + 0.06), cy + 0.17 - ring * 0.05, cz + Math.sin(q) * (R + 0.06)), side = V(-Math.sin(q) * 0.032, 0, Math.cos(q) * 0.032);
      b.blade(p.clone().sub(side), p.clone().add(side), tip, ring ? 'paint#e8688a' : 'paint#f29ab0');
    }
    ball(b, cx, cy + 0.06, cz, 0.055, 'paint#f4e4d8', { seg: 7, steps: 4 });
  }
}
function baboonSkin(pose) {
  // chacma baboon on all fours (pose 0) or sitting on a wall (pose 1)
  const fur = '#6e6048', dk = '#3c342a', face = '#4a3c34';
  let prims;
  if (pose) {
    prims = [
      { a: [0, 0.2, -0.04], b: [0, 0.52, 0.04], r: [0.18, 0.15], sx: 0.9, k: 0.08, c: fur },
      { a: [0, 0.54, 0.05], r: [0.18], k: 0.08, c: fur },
      { a: [0, 0.74, 0.1], r: [0.12], sx: 0.95, k: 0.05, c: fur },
      { a: [0, 0.71, 0.18], b: [0, 0.66, 0.31], r: [0.06, 0.04], k: 0.025, c: face },
      { a: [0, 0.18, -0.2], b: [0.05, 0.02, -0.5], r: [0.04, 0.02], k: 0.02, c: dk },
    ];
    for (const s of [-1, 1]) prims.push(
      { a: [s * 0.13, 0.55, 0.08], b: [s * 0.19, 0.32, 0.18], r: [0.06, 0.042], k: 0.04, c: fur }, { a: [s * 0.19, 0.32, 0.18], b: [s * 0.1, 0.18, 0.3], r: [0.042, 0.028], k: 0.02, c: dk },
      { a: [s * 0.13, 0.16, -0.03], b: [s * 0.22, 0.34, 0.2], r: [0.09, 0.055], k: 0.04, c: fur }, { a: [s * 0.22, 0.34, 0.2], b: [s * 0.2, 0.03, 0.27], r: [0.052, 0.03], k: 0.02, c: dk },
      { a: [s * 0.09, 0.83, 0.07], r: [0.033], k: 0.015, c: face },
    );
  } else {
    prims = [
      { a: [0, 0.56, -0.28], b: [0, 0.62, 0.16], r: [0.15, 0.19], sx: 0.82, k: 0.08, c: fur },
      { a: [0, 0.66, 0.16], r: [0.19], sx: 0.9, k: 0.08, c: fur },
      { a: [0, 0.72, 0.36], b: [0, 0.76, 0.42], r: [0.12, 0.11], k: 0.07, c: fur, rig: [0.6, 0, 0, 0] },
      { a: [0, 0.73, 0.48], b: [0, 0.66, 0.64], r: [0.062, 0.042], k: 0.025, c: face, rig: [1, 0, 0, 0] },
      { a: [0.09, 0.86, 0.4], r: [0.033], k: 0.015, c: face, rig: [1, 0, 0, 0] }, { a: [-0.09, 0.86, 0.4], r: [0.033], k: 0.015, c: face, rig: [1, 0, 0, 0] },
      // the tail: up, then bent sharply down
      { a: [0, 0.64, -0.42], b: [0, 0.82, -0.58], r: [0.045, 0.035], k: 0.02, c: dk }, { a: [0, 0.82, -0.58], b: [0, 0.4, -0.78], r: [0.035, 0.016], k: 0.015, c: dk, rig: [[0, 0, 0, 0], [0, 0, 0, 1]] },
    ];
    legPrims(prims, { x: 0.11, c: fur, low: dk, front: [[0.62, 0.2, 0.075], [0.33, 0.24, 0.04], [0.03, 0.29, 0.035]], hind: [[0.56, -0.32, 0.09], [0.32, -0.26, 0.05], [0.03, -0.36, 0.033]] });
  }
  const eyes = [-1, 1].map((s) => rigged(new THREE.IcosahedronGeometry(0.014, 1).translate(s * 0.042, pose ? 0.755 : 0.775, pose ? 0.205 : 0.505), '#c8881c', [pose ? 0 : 1, 0, 0, 0]));
  return beast(prims, eyes, 0.025);
}
function sealSkin() {
  // a Cape fur seal hauled up, head raised
  const c = '#5a4638', lt = '#86705a';
  const prims = [
    { a: [0, 0.2, -0.5], b: [0, 0.32, 0.2], r: [0.16, 0.28], k: 0.1, c },
    { a: [0, 0.4, 0.3], b: [0, 0.82, 0.5], r: [0.24, 0.12], k: 0.1, c: [c, lt] },
    { a: [0, 0.88, 0.54], r: [0.125], k: 0.05, c: lt },
    { a: [0, 0.86, 0.64], b: [0, 0.84, 0.76], r: [0.065, 0.04], k: 0.03, c: lt },
    { a: [0, 0.14, -0.6], b: [0, 0.07, -0.85], r: [0.1, 0.05], k: 0.04, c },
  ];
  for (const s of [-1, 1]) prims.push(
    { a: [s * 0.18, 0.3, 0.25], b: [s * 0.42, 0.03, 0.42], r: [0.09, 0.035], k: 0.04, c },
    { a: [s * 0.05, 0.07, -0.84], b: [s * 0.2, 0.03, -1.05], r: [0.05, 0.03], k: 0.02, c },
  );
  return beast(prims, [-1, 1].map((s) => rigged(new THREE.IcosahedronGeometry(0.018, 1).translate(s * 0.07, 0.93, 0.62), '#140c08')), 0.036);
}

async function capetownInit(assets, kit) {
  const P = partsFor(kit, 'ct'), parts = P.parts;
  const mats = { walk: coat('ctwalk', { walk: 6 }), stand: coat('ctstand'), wet: coat('ctwet', { roughness: 0.45 }) };
  const board = boardMaker(kit);
  for (let v = 0; v < 8; v++) { P.add(`kaap${v}`, (b) => kaapHouse(b, v, kit.rng(201 + v))); await kit.breathe(); }
  P.add('mosque', (b) => kaapMosque(b));
  for (let v = 0; v < 5; v++) { P.add(`villa${v}`, (b) => seaVilla(b, v, kit.rng(211 + v))); await kit.breathe(); }
  for (let v = 0; v < 6; v++) P.add(`hut${v}`, (b) => beachHut(b, v));
  P.add('boards', (b) => surfboards(b));
  P.add('parapet', (b) => parapet(b));
  P.add('jetty', (b) => jetty(b));
  for (let v = 0; v < 4; v++) P.add(`shed${v}`, (b) => harbourShed(b, v));
  const goodHope = board(['CAPE OF GOOD HOPE', 'KAAP DIE GOEIE HOOP'], { w: 5.8, h: 0.95, bg: '#b8945c', fg: '#2a1a0a', lit: 0.25 });
  P.add('capesign', (b) => { capeSign(b); b.sign(goodHope, 0, 1.53, 0.1, { width: 5.8, back: false }); });
  await kit.breathe();
  for (let v = 0; v < 2; v++) P.lod(`protea${v}`, (b, far) => protea(b, v, far));
  P.add('umbrella', (b) => {
    b.cyl(0, -0.2, 0, 0.03, 0.03, 2.2, 'wood#d8c8a8', { seg: 6 });
    for (let i = 0; i < 10; i++) { const a0 = (i / 10) * TAU, a1 = ((i + 1) / 10) * TAU, R = 1.35; b.tri(V(0, 2.35, 0), V(Math.sin(a0) * R, 1.86, Math.cos(a0) * R), V(Math.sin(a1) * R, 1.86, Math.cos(a1) * R), i % 2 ? 'fabric#f4f0e6' : 'fabric#e8542a', null); b.tri(V(0, 2.35, 0), V(Math.sin(a1) * R, 1.86, Math.cos(a1) * R), V(Math.sin(a0) * R, 1.86, Math.cos(a0) * R), 'fabric#c8b8a0', null); }
    b.box(0.3, 0.02, -0.9, 1.0, 0.05, 0.7, 'fabric#2a7ab8');
  });
  P.mesh('baboon', baboonSkin(0), mats.walk);
  P.mesh('babsit', baboonSkin(1), mats.stand);
  P.mesh('seal', sealSkin(), mats.wet);
  await kit.breathe();

  const sandstone = rockMat({ key: 'ctsand', bed: 0.55, bedScale: 0.55, grain: 0.65, streak: 0.3, streakScale: [0.7, 0.08, 0.7], scale: 2.4 });
  const cutStone = kit.own(rockMat({ key: 'ctcut', bed: 0.2, bedScale: 1.6, grain: 0.75, streak: 0.22, streakScale: [0.9, 0.09, 0.9], lichen: 0.18, scale: 1.7 }));
  const granite = rockMat({ key: 'ctgran', bed: 0.06, grain: 0.75, streak: 0.12, lichen: 0.45, scale: 2.2 });
  for (let i = 0; i < 3; i++) P.mesh(`crag${i}`, boulder(131 + i * 3, 1, 0.9, 1, { colour: ['#a8805c', '#b89068', '#98765a'][i], facets: 0.55, rough: 0.18 }), sandstone);
  for (let i = 0; i < 2; i++) P.mesh(`gran${i}`, boulder(141 + i, 1.2, 0.75, 1, { colour: ['#b0a498', '#a89488'][i], facets: 0.08, rough: 0.07 }), granite);

  P.forest('palm', { species: 'palm', h: 9, tint: '#c8d8a0' });
  P.forest('pine', { species: 'pine', h: 8, w: 1.5, tint: '#b0c090' });
  P.forest('oak', { species: 'broad', h: 6.5, tint: '#a8c078' });
  P.forest('fynbos', { species: 'bush', h: 1.1, w: 1.3, tint: '#a8b078' });
  P.forest('fynbos2', { species: 'bush', h: 0.8, w: 1.4, tint: '#c0a870' });
  P.forest('milkwood', { species: 'bush', h: 3, w: 1.3, tint: '#6a8a58' });
  P.tuft('grass', { clump: 'tussock', h: 0.55, tint: '#c8c088' });
  P.tuft('yellow', { clump: 'yellow', h: 0.4, tint: '#ffe860' });
  P.tuft('daisy', { clump: 'daisy', h: 0.34, tint: '#ffffff' });

  const sea = kit.own(sheetMaterial());
  const populate = (f) => {
    const id = f.segmentAt(f.s0 + 40).id;
    if (id === 'bokaap') {
      for (const side of [-1, 1]) {
        let s = f.s0 + 0.3, v = f.k * 3 + (side > 0 ? 2 : 0);
        while (s < f.s0 + 80) {
          const i = ((v % 8) + 8) % 8, w = [6, 5, 7, 5.6, 6.4][i % 5], d = side * (f.half + 4.1);
          if (f.free(s + w / 2, d, 0.5)) f.put(`ct_kaap${i}`, s + w / 2, d, { face: 'road', y: f.roadY(s + w / 2) + 0.02 });
          s += w + 0.02; v++;
        }
        for (let q = f.s0 + 6; q < f.s0 + 80; q += 11) if (f.free(q, side * 19, 3)) f.put(`ct_kaap${f.rnd() * 8 | 0}`, q, side * rr(f.rnd, 16, 22), { face: 'road', y: f.roadY(q) + 2.2 });
      }
    } else if (id === 'campsbay') {
      // clear turquoise over the white sand, deep blue beyond, a line of surf
      waterSheet(f, sea, (q) => 9.5 + 1.5 * fbm(q / 80) + 22.8,
        [[-1.2, '#ffffff', 0.0], [0.6, '#ffffff', 0.85], [3, '#a4e6da', 0.66], [14, '#2fbcc0', 0.86], [48, '#1596b4', 0.82], [120, '#10709a', 0.6], [240, '#10608a', 0.0]], 0.2, inSegment(f, id));
      // villas step up the slope on the mountain side
      for (let s = f.s0 + 8; s < f.s0 + 80; s += 17) for (let row = 0; row < 3; row++) {
        const d = f.half + 12 + row * 17 + f.rnd() * 6, ss = s + row * 6;
        const dd = d + rr(f.rnd, -5, 5), sj = ss + rr(f.rnd, -5, 5);
        if (f.rnd() < 0.66 - row * 0.1 && f.free(sj, dd, 7)) f.put(`ct_villa${f.rnd() * 5 | 0}`, sj, dd, { face: 'road', rot: rr(f.rnd, -0.4, 0.4), y: f.groundY(sj, dd) - 0.4, scale: [rr(f.rnd, 0.7, 1.05), rr(f.rnd, 0.75, 1.05), rr(f.rnd, 0.8, 1)], color: ['#ffffff', '#f2e4d0', '#e4e8ec', '#e8d4c0', '#cfd8d0'][f.rnd() * 5 | 0] });
        else if (f.free(sj, dd, 4)) for (let k = 0; k < 3; k++) f.put(k === 2 ? 'ct_pine' : 'ct_milkwood', sj + rr(f.rnd, -5, 5), dd + rr(f.rnd, -4, 4), { rot: f.rnd() * 6, scale: rr(f.rnd, 0.8, 1.4) });
      }
      for (let s = f.s0 + 4; s < f.s0 + 80; s += 13) if (f.free(s, -9, 1)) f.put('ct_palm', s, -(f.half + 4.5), { rot: f.rnd() * 6, scale: rr(f.rnd, 0.85, 1.15) });
    } else if (id === 'chapman') {
      for (let s = f.s0 + 2; s < f.s0 + 80; s += 4) f.put('ct_parapet', s, -(f.half + 1.3), { rot: Math.PI / 2 + f.heading(s), y: f.roadY(s) });
      // the cut face: ledges of sandstone above pale granite, fallen stones at its foot, scrub on its lip
      {
        const g = cutRock(f, f.s0, f.s0 + 80, f.half), wall = new THREE.Mesh(g, cutStone);
        wall.receiveShadow = wall.castShadow = true;
        f.own(g);
        f.group.add(wall);
        for (let i = 0; i < 9; i++) { const q = f.s0 + f.rnd() * 80, d = f.half + 1.6 + cutFoot(q) + f.rnd() * 1.2; if (f.free(q, d, 0.5)) f.put(`ct_gran${i % 2}`, q, d, { y: f.roadY(q), scale: rr(f.rnd, 0.12, 0.55), rot: f.rnd() * 6 }); }
        for (let i = 0; i < 16; i++) { const q = f.s0 + f.rnd() * 80, d = f.half + 3.4 + cutFoot(q) + cutHeight(q) * 0.33 + rr(f.rnd, 0, 5); f.put(`ct_protea${i % 2}`, q, d, { y: f.roadY(q) + cutHeight(q) - rr(f.rnd, 0.4, 1.4), rot: f.rnd() * 6, scale: rr(f.rnd, 0.9, 2) }); }
        // scrub rooted in the cracks of the granite, and dry grass along its foot
        for (let i = 0; i < 22; i++) { const q = f.s0 + f.rnd() * 80, y = rr(f.rnd, 0.8, 5), d = f.half + 3.75 + cutFoot(q) + 0.2 * y; f.put('ct_fynbos2', q, d, { y: f.roadY(q) + y - 0.2, rot: f.rnd() * 6, scale: rr(f.rnd, 0.35, 0.85) }); }
        for (let i = 0; i < 40; i++) { const q = f.s0 + f.rnd() * 80; f.put('ct_grass', q, f.half + 2.7 + cutFoot(q) + f.rnd() * 0.6, { rot: f.rnd() * 6, scale: rr(f.rnd, 0.6, 1.2) }); }
      }
      // granite at the water's edge below
      for (let i = 0; i < 8; i++) { const s = f.s0 + f.rnd() * 80, d = -rr(f.rnd, 20, 46); f.put(`ct_gran${i % 2}`, s, d, { y: f.level - 0.4, scale: rr(f.rnd, 1.5, 4), rot: f.rnd() * 6 }); }
    } else if (id === 'capepoint') {
      for (let i = 0; i < 9; i++) { const s = f.s0 + f.rnd() * 80, d = (f.rnd() < 0.65 ? 1 : -1) * (f.half + 2.2 + f.rnd() * f.rnd() * 26); if (f.free(s, d, 1)) f.put(`ct_protea${i % 2}`, s, d, { rot: f.rnd() * 6, scale: rr(f.rnd, 0.8, 1.4) }); }
      for (let i = 0; i < 4; i++) { const s = f.s0 + f.rnd() * 80, d = (f.rnd() < 0.5 ? -1 : 1) * rr(f.rnd, 12, 50); if (f.free(s, d, 3)) f.put(`ct_gran${i % 2}`, s, d, { y: f.groundY(s, d) - 0.3, scale: rr(f.rnd, 0.5, 2), rot: f.rnd() * 6 }); }
    } else if (id === 'muizenberg') {
      // the warm shallow green-blue of False Bay, long lines of surf
      waterSheet(f, sea, (q) => 9.5 + 1.5 * fbm(q / 80) + 25.6,
        [[-1.2, '#ffffff', 0.0], [0.6, '#ffffff', 0.85], [3, '#b4ddd2', 0.62], [9, '#ffffff', 0.55], [12, '#4fb4b4', 0.8], [50, '#2c8ea6', 0.72], [130, '#1e6c8e', 0.5], [240, '#1e6488', 0.0]], 0.2, inSegment(f, id));
      for (let i = 0; i < 6; i++) { const s = f.s0 + f.rnd() * 80, d = f.half + 12 + f.rnd() * 30; if (f.free(s, d, 7)) f.put(`ct_villa${f.rnd() * 5 | 0}`, s, d, { face: 'road', y: f.groundY(s, d) - 0.3, rot: rr(f.rnd, -0.3, 0.3), scale: [0.8, rr(f.rnd, 0.6, 0.8), 0.8], color: ['#ffffff', '#f2e4d0', '#e4e8ec', '#e8d4c0'][f.rnd() * 4 | 0] }); }
    } else if (id === 'houtbay') {
      // the sheds stand at all angles, with palms, pines and stacked gear between them
      for (let s = f.s0 + 9; s < f.s0 + 80; s += 21) {
        const q = s + rr(f.rnd, -4, 4), d = f.half + 11 + f.rnd() * 9;
        if (f.rnd() < 0.8 && f.free(q, d, 6)) f.put(`ct_shed${((f.k * 3 + Math.floor(s / 21)) % 4 + 4) % 4}`, q, d, { face: 'road', rot: rr(f.rnd, -0.5, 0.5), y: f.roadY(q) - 0.1 });
        else if (f.free(q, d, 3)) f.put('ct_pine', q, d, { rot: f.rnd() * 6 });
        if (f.rnd() < 0.5 && f.free(q + 8, f.half + 24, 6)) f.put(`ct_shed${f.rnd() * 4 | 0}`, q + 8, f.half + 24 + f.rnd() * 8, { face: 'road', rot: rr(f.rnd, -0.8, 0.8), y: f.groundY(q + 8, f.half + 26) - 0.1 });
      }
    }
  };

  const events = {
    kaapmosque: (f, q) => { f.put('ct_mosque', f.at + 8, q.side * (f.half + 5), { face: 'road', y: f.roadY(f.at) + 0.05 }); },
    mountain: (f) => {
      // Table Mountain fills the view: the sign for it is the clearing itself
      for (let i = 0; i < 8; i++) f.put('ct_pine', f.at + i * 7, f.half + 14 + (i % 2) * 4, { rot: f.rnd() * 6 });
    },
    beach: (f, q) => {
      for (let i = 0; i < 14; i++) {
        const s = f.at + rr(f.rnd, 0, 50), d = -(f.half + 13 + f.rnd() * 9);
        f.put('ct_umbrella', s, d, { rot: f.rnd() * 6, y: f.groundY(s, d) });
      }
      for (let i = 0; i < 6; i++) f.put('ct_gran' + (i % 2), f.at + 56 + i * 3, -rr(f.rnd, 22, 34), { y: f.level - 0.2, scale: rr(f.rnd, 1.6, 3.4), rot: f.rnd() * 6 });
    },
    apostles: (f) => { for (let i = 0; i < 10; i++) { const d = f.half + 60 + f.rnd() * 30, s = f.at + i * 12; f.put(`ct_crag${i % 3}`, s, d, { y: f.groundY(s, d) - 2, scale: [rr(f.rnd, 5, 9), rr(f.rnd, 4, 8), rr(f.rnd, 5, 9)], rot: f.rnd() * 6 }); } },
    lookout: (f) => {
      // a lay-by above the drop, with its wall bulging out
      for (let i = 0; i < 5; i++) f.put('ct_babsit', f.at + i * 5.3, -(f.half + 1.3), { y: f.roadY(f.at + i * 5.3) + 0.43, rot: Math.PI / 2 + rr(f.rnd, -1, 1) });
    },
    overhang: (f) => {
      const g = overhangRock(f, f.at - 6, f.at + 48, f.half), lip = new THREE.Mesh(g, cutStone);
      lip.receiveShadow = lip.castShadow = true;
      f.own(g);
      f.group.add(lip);
      // the catch fence and the low wall under it
      for (let q = f.at - 4; q < f.at + 46; q += 4) f.put('ct_parapet', q, f.half + 1.1, { rot: Math.PI / 2 + f.heading(q), y: f.roadY(q), scale: [1, 0.8, 0.7] });
    },
    harbour: (f) => {
      const list = [];
      for (let k = 0; k < 2; k++) {
        const s = f.at + k * 26;
        f.put('ct_jetty', s, -(f.half + 15), { rot: -Math.PI / 2 + f.heading(s), y: f.level });
        for (let i = 0; i < 6; i++) f.put('ct_seal', s + rr(f.rnd, -1, 1), -(f.half + 22 + i * 2.8), { y: f.level + 0.84, rot: f.rnd() * 6, scale: rr(f.rnd, 0.85, 1.25) });
      }
      for (let i = 0; i < 4; i++) list.push({ part: 'ct_seal', s: f.at + 8 + i * 4.5, d: -(f.half + 20 + i * 5), y: f.level - 0.62, rot: f.rnd() * 6, step: bob(0.09, 0.7, i * 2.1) });
      f.put('ct_shed1', f.at + 12, f.half + 12, { face: 'road' });
      return movers(f, parts, list);
    },
    huts: (f, q) => {
      for (let i = 0; i < 16; i++) {
        const s = f.at + i * 3.9 + Math.floor(i / 4) * 7, d = -(f.half + 12.5) - (Math.floor(i / 4) % 2) * 2;
        f.put(`ct_hut${i % 6}`, s, d, { face: 'road', y: f.groundY(s, d) - 0.1 });
      }
      f.put('ct_boards', f.at - 5, -(f.half + 4), { face: 'road' });
      f.put('ct_boards', f.at + 66, -(f.half + 4), { face: 'road' });
    },
    penguins: (f) => {
      // the colony among round granite boulders on the sand
      for (let i = 0; i < 16; i++) {
        const s = f.at + rr(f.rnd, -8, 48), d = -rr(f.rnd, 13, 30);
        f.put(`ct_gran${i % 2}`, s, d, { y: f.groundY(s, d) - 0.3, scale: rr(f.rnd, 0.6, i % 5 === 0 ? 3.4 : 1.8), rot: f.rnd() * 6 });
      }
    },
    baboons: (f) => {
      const list = [];
      for (let i = 0; i < 7; i++) list.push({ part: 'ct_baboon', s: f.at + rr(f.rnd, 0, 30), d: -(f.half + 1.6 + f.rnd() * 5), rot: rr(f.rnd, -0.6, 0.6), scale: rr(f.rnd, 0.65, 1.15), step: cruise(26, 0.7, i * 3.7) });
      for (let i = 0; i < 3; i++) f.put('ct_babsit', f.at + 6 + i * 8, f.half + 2 + f.rnd() * 2, { rot: -1.2 + f.rnd(), y: f.groundY(f.at + 6 + i * 8, f.half + 3) });
      return movers(f, parts, list);
    },
    capesign: (f) => {
      f.put('ct_capesign', f.at + 10, -(f.half + 4.2), { face: 'driver', rot: 0.3, y: f.roadY(f.at + 10) - 0.1 });
      for (let i = 0; i < 12; i++) f.put(`ct_gran${i % 2}`, f.at + rr(f.rnd, -6, 30), -rr(f.rnd, 9, 22), { y: f.level + rr(f.rnd, -0.4, 0.6), scale: rr(f.rnd, 1, 3), rot: f.rnd() * 6 });
    },
    proteas: (f, q) => { for (let i = 0; i < 40; i++) { const s = f.at + rr(f.rnd, 0, 40), d = q.side * (f.half + 1.6 + f.rnd() * 9); f.put(`ct_protea${i % 2}`, s, d, { rot: f.rnd() * 6, scale: rr(f.rnd, 0.9, 1.6) }); } },
  };

  return {
    parts, populate, events,
    update: ({ t }) => { clock.value = t; },
    backdrop(b) {
      // Table Mountain: a level sandstone top, sheer krantzes, long scree; Devil's Peak at one end, Lion's Head at the other
      const DG = Math.PI / 180;
      const massif = (az, dist, R, height, look, order = -30) => {
        const cx = Math.cos(az * DG) * dist, cz = Math.sin(az * DG) * dist;
        b.range({ cx, cz, r0: 0, r1: R, na: 540, nr: 90, height }, { ...look, axis: [cx, cz] }, order);
      };
      const look = { rock: '#74665e', rock2: '#8c7868', veg: '#3c4c30', vegLine: 210, vegAmt: 0.85, streak: 0.55, strata: 0.4, haze: 0.3, bump: 0.95, mist: 0.35 };
      const across = (-62 + 90) * DG;
      massif(-62, 2950, 1100, (x, z, th, t) => {
        const k = Math.hypot(Math.cos(th - across), Math.sin(th - across) / 0.36);
        const u = t * k * (1 + 0.06 * noise(th * 9, 1.3) + 0.035 * noise(th * 31, t * 5));
        if (u >= 1) return 0;
        const top = 540 + 8 * noise(x / 90, z / 90);
        if (u < 0.56) return top - 6 * fbm(x / 60, z / 60);
        const cliffFoot = 0.57 * top;
        if (u < 0.63) return lerp(top, cliffFoot, (u - 0.56) / 0.07) - 26 * Math.abs(noise(th * 24, 2.2));
        return cliffFoot * ((1 - u) / 0.37) ** 1.5 * (1 + 0.1 * fbm(x / 120, z / 120));
      }, look);
      // neither peak is a neat cone: Devil's Peak throws a long shoulder to one side; Lion's Head has a
      // long low back and the sheer square block of rock that gives it its name
      const peak = (H, shoulder) => (x, z, th, t) => {
        const reach = 1 + 0.9 * Math.max(0, Math.cos(th - shoulder)) ** 3 - 0.18 * noise(th * 2.3, 5);
        const u = (t / reach) * 1.9 * (1 + 0.16 * noise(th * 3, 7) + 0.06 * noise(th * 13, t * 4));
        const rib = 1 - 0.13 * Math.abs(noise(th * 6, t * 5) - 0.5) * 2;
        const h = H * Math.max(0, 1 - u) ** 1.25 * rib + 0.22 * H * Math.max(0, Math.cos(th - shoulder)) ** 5 * smooth(0.12, 0.45, t) * (1 - smooth(0.6, 1, t));
        return h + 12 * fbm(x / 110, z / 110) * smooth(0.05, 0.3, t) * (1 - smooth(0.85, 1, t));
      };
      massif(-44, 3100, 800, peak(500, 0.6), look, -31);
      massif(-95, 3300, 760, (x, z, th, t) => {
        const long = 1 + 1.1 * Math.max(0, Math.cos(th - 3.05)) ** 4, u = (t / long) * 1.7 * (1 + 0.12 * noise(th * 4, 2));
        if (u >= 1) return 0;
        if (u < 0.1) return 292 - 18 * noise(th * 6, u * 30);
        const slope = 205 * Math.max(0, 1 - (u - 0.1) / 0.9) ** 1.7 + 40 * Math.max(0, Math.cos(th - 3.05)) ** 6 * smooth(0.3, 0.55, t) * (1 - smooth(0.7, 1, t));
        return lerp(285, slope, smooth(0.1, 0.17, u)) + 8 * fbm(x / 80, z / 80) * smooth(0.2, 0.4, u);
      }, { ...look, vegLine: 190, haze: 0.42 }, -29);
      // Signal Hill and the far ranges over the bay
      b.range({ r0: 2600, r1: 3200, na: 480, nr: 16, height: (x, z, th, t) => b.inland(th) * b.crest(t, x, z) * b.sunGap(th, 0.5) * (60 + 190 * b.ridged(x / 700, z / 700)) },
        { rock: '#6a6a78', rock2: '#787480', haze: 0.68, bump: 0.6 }, -33);
    },
  };
}

const ctTown = sides(flat({ drop: 0.15, rough: 0.2 }), hills({ amp: 4, from: 14, reach: 90, scale: 80, rise: 12 }));
// beach on the sea side; on the other the slope and then the buttresses of the Twelve Apostles
const ctApostles = (s, a, ry) => ry - 0.3 + 22 * smooth(12, 80, a) + 34 * smooth(80, 170, a) + (90 + 55 * Math.abs(Math.sin(s / 41 + 1.4 * fbm(s / 130))) ** 0.6 + 14 * fbm(s / 37, a / 29)) * smooth(175, 215, a);
const ctCamps = sides(openBeach(9.5, 24), ctApostles);
const ctDrop = (s, a, ry, level) => {
  const lip = 8.6 + 2 * fbm(s / 40);
  if (a < lip) return ry - 0.3;
  return lerp(ry - 0.3, level - 6, smooth(lip, lip + 34, a)) + 3 * fbm(s / 11, a / 8) * smooth(lip, lip + 8, a) * (1 - smooth(lip + 24, lip + 40, a));
};
const ctChapman = sides(ctDrop, (s, a, ry, level, side) => cliff({ from: 9, height: 62, run: 40, ledge: 9 })(s, a, ry, level, side) + 40 * smooth(60, 200, a));
const ctHarbour = sides(coast({ from: 8, beach: 6, depth: 6 }), mountains({ height: 130, from: 34, reach: 260, scale: 110, foot: 3 }));
const ctBeach = sides(openBeach(9.5, 27), hills({ amp: 8, from: 26, reach: 120, scale: 120, rise: 8 }));
const ctPoint = sides(coast({ from: 10, beach: 22, depth: 7 }), hills({ amp: 16, from: 14, reach: 100, scale: 90, rise: 10 }));
const CT_SHORE = ['sand', [1.34, 1.28, 1.12]];
// the white beach reaches up to the promenade on the sea side
const ctSand = (s, d) => (d < -9.8 - 0.8 * Math.sin(s / 29) ? ['sand', [1.66, 1.6, 1.46]] : null);
const CT_VELD = { verge: ['soil', [1.2, 1.02, 0.8]], land: ['meadow', [1.12, 1.12, 0.72]], shore: CT_SHORE, rock: { above: 24, tint: [1.18, 1.0, 0.84] } };

const CAPETOWN = {
  id: 'za-capetown', country: 'Nam Phi', name: 'Cape Town', flag: '🇿🇦', continent: 'africa',
  blurb: 'Nhà sắc màu Bo-Kaap, núi Bàn, đường vách đá Chapman’s Peak và chim cánh cụt trên bãi biển',
  leftHand: true, kind: ['city', 'coast', 'mountain'], season: 'summer',
  road: { lanes: 2, laneWidth: 3.1, shoulder: 0.5, surface: 'asphalt', markings: { centre: 'solid-white', edge: 'yellow' }, bend: 0.62, height: (s) => 5 + 3 * (1 - smooth(500, 1100, s)) + 22 * smooth(2350, 3000, s) - 23 * smooth(3900, 4400, s) + 5 * smooth(5900, 6400, s) + 0.6 * Math.sin(s / 170) },
  water: { level: 1.2, color: '#1c6478', mix: 0.75, waves: 1 },
  times: { sunset: 5, day: 4, night: 1.5, dawn: 1.5 },
  weather: { clear: 7, overcast: 1.5, rain: 0.4, fog: 0.8 },
  air: { tint: '#b4cce0', mix: 0.12, near: 300, far: 2000 },
  life: ['gulls'],
  traffic: { density: 0.35, mix: { sedan: 3, hatch: 3, pickup: 2.5, minivan: 2.5, suv: 2, bus: 0.4, moto: 0.5, bicycle: 0.8 } },
  people: { density: 0.45, dress: ['áo thun quần short', 'đồ lướt sóng', 'khăn hijab và mũ fez ở Bo-Kaap', 'váy hè'], activities: ['chạy bộ ven biển', 'lướt sóng', 'ngồi bậc thềm trò chuyện', 'sửa lưới cá', 'chụp ảnh'] },
  signs: { style: 'uk', name: 'Kaapstad', alt: 'Cape Town' },
  authentic: {
    kaapmosque: 'Bo-Kaap là khu người Cape Malay với những thánh đường nhỏ lâu đời nhất Nam Phi',
    mountain: 'Núi Bàn phẳng đỉnh, hai bên là Devil’s Peak và Lion’s Head',
    paragliders: 'Dù lượn cất cánh từ Lion’s Head xuống biển',
    beach: 'Bãi Camps Bay cát trắng, dù che và đá granite tròn',
    apostles: 'Dãy Twelve Apostles dựng đứng sau lưng Camps Bay',
    lookout: 'Khỉ đầu chó ngồi trên tường đá các bãi dừng ven đường vách',
    overhang: 'Đường Chapman’s Peak có đoạn nửa hầm đục vào vách đá',
    boats: 'Thuyền cá của làng chài Hout Bay',
    harbour: 'Cảng Hout Bay: cầu gỗ và hải cẩu lông Cape',
    huts: 'Dãy chòi tắm sặc sỡ ở bãi Muizenberg',
    penguins: 'Đàn chim cánh cụt châu Phi giữa đá granite ở bãi Boulders',
    animals: 'Chim cánh cụt và ngựa vằn núi của bán đảo Cape',
    baboons: 'Đàn khỉ đầu chó chacma sống ở mũi Cape',
    proteas: 'Hoa protea chúa, quốc hoa Nam Phi, nở trong thảm cây fynbos',
    whales: 'Cá voi lưng gù và cá voi đầu bò phương nam ghé vịnh False Bay',
    lighthouse: 'Hải đăng Cape Point trên mũi đá',
    capesign: 'Tấm biển gỗ mũi Hảo Vọng mà ai đến cũng dừng chụp',
    birds: 'Hải âu và bồ nông ven biển',
  },
  route: {
    length: 6800, limit: 60, blend: 120,
    zones: [{ from: 0, limit: 40 }, { from: 900, limit: 60 }, { from: 2500, limit: 40 }, { from: 4400, limit: 60 }],
    segments: [
      { at: 0, id: 'bokaap', name: 'Phố sắc màu Bo-Kaap', people: { density: 0.6 }, terrain: ctTown, pavement: 2.6, kerb: '#c8c0b0', ground: { land: ['paving', [0.92, 0.88, 0.84]], pave: ['paving', [1.0, 0.94, 0.9]] }, plants: [] },
      { at: 900, id: 'campsbay', name: 'Camps Bay dưới dãy Mười Hai Tông Đồ', people: { density: 0.55 }, terrain: ctCamps, pavement: 2.4, kerb: '#d0c8b8', ground: { ...CT_VELD, at: ctSand }, plants: [
        { kind: 'ct_milkwood', per100: 6, d: [30, 160], side: 'right' }, { kind: 'ct_pine', per100: 3, d: [50, 150], side: 'right' }, { kind: 'ct_fynbos', per100: 14, d: [12, 130], side: 'right' }, { kind: 'ct_grass', per100: 50, d: [6, 9.5], side: 'left' },
      ] },
      { at: 2450, id: 'chapman', name: 'Chapman’s Peak Drive', terrain: ctChapman, ground: { ...CT_VELD, land: ['meadow', [1.2, 1.1, 0.74]], rock: { above: 6, tint: [1.25, 1.02, 0.82] } }, plants: [
        { kind: 'ct_fynbos', per100: 22, d: [9, 90] }, { kind: 'ct_fynbos2', per100: 16, d: [9, 40] }, { kind: 'ct_yellow', per100: 40, d: [5, 10], side: 'left' },
      ] },
      { at: 4200, id: 'houtbay', name: 'Làng chài Hout Bay', terrain: ctHarbour, pavement: 2.2, kerb: '#d0c8b8', ground: CT_VELD, plants: [
        { kind: 'ct_pine', per100: 4, d: [26, 90], side: 'right' }, { kind: 'ct_oak', per100: 2, d: [20, 60], side: 'right' }, { kind: 'ct_fynbos', per100: 10, d: [24, 150], side: 'right' }, { kind: 'ct_gran0', per100: 2, d: [60, 130], side: 'right', scale: [2, 5] },
      ] },
      { at: 5000, id: 'muizenberg', name: 'Bãi biển Muizenberg', people: { density: 0.5 }, terrain: ctBeach, pavement: 2.2, kerb: '#d0c8b8', ground: { ...CT_VELD, verge: ['sand', [1.28, 1.2, 1.04]], at: ctSand }, plants: [
        { kind: 'ct_grass', per100: 60, d: [5, 9.5] }, { kind: 'ct_grass', per100: 40, d: [10, 24], side: 'right' }, { kind: 'ct_palm', per100: 1.5, d: [8, 14], side: 'right' }, { kind: 'ct_milkwood', per100: 5, d: [20, 80], side: 'right' },
      ] },
      { at: 5900, id: 'capepoint', name: 'Mũi Cape Point', terrain: ctPoint, ground: { ...CT_VELD, rock: { above: 16, tint: [1.15, 1.02, 0.9] } }, plants: [
        { kind: 'ct_fynbos', per100: 36, d: [5, 70] }, { kind: 'ct_fynbos2', per100: 30, d: [4, 50] }, { kind: 'ct_grass', per100: 60, d: [4, 30] }, { kind: 'ct_daisy', per100: 50, d: [4, 14] }, { kind: 'ct_yellow', per100: 30, d: [5, 22] },
      ] },
    ],
    events: [
      { at: 130, span: 30, kind: 'mountain', name: 'Núi Bàn hiện ra', clear: [14, 60], lead: 500 },
      { at: 320, span: 30, kind: 'kaapmosque', name: 'Thánh đường nhỏ ở Bo-Kaap', params: { side: 1 }, clear: [4, 18] },
      { at: 500, span: 30, kind: 'birds', name: 'Bồ câu trên mái nhà sắc màu', params: { species: 'pigeon', d: 14, count: 20 } },
      { at: 690, span: 30, kind: 'kaapmosque', name: 'Góc phố hồng và xanh', params: { side: -1 }, clear: [-18, -4] },
      { at: 890, span: 30, kind: 'paragliders', name: 'Dù lượn từ Lion’s Head', params: { count: 5, d: -40 } },
      { at: 1100, span: 70, kind: 'beach', name: 'Bãi Camps Bay', clear: [-40, -7] },
      { at: 1330, span: 120, kind: 'apostles', name: 'Dãy Mười Hai Tông Đồ', clear: [40, 100] },
      { at: 1560, span: 60, kind: 'boats', name: 'Thuyền buồm ngoài khơi', params: { type: 'sail', d: -150, count: 6, spread: 260 } },
      { at: 1750, span: 70, kind: 'beach', name: 'Bãi cát trắng và đá tròn', clear: [-40, -7] },
      { at: 1980, span: 30, kind: 'birds', name: 'Đàn hải âu', params: { species: 'gull', d: -25, count: 18 } },
      { at: 2200, span: 60, kind: 'paragliders', name: 'Dù lượn đón gió biển', params: { count: 4, d: -60 } },
      { at: 2420, span: 60, kind: 'whales', name: 'Cá voi ngoài khơi', params: { d: -130, count: 3 } },
      { at: 2680, span: 30, kind: 'lookout', name: 'Bãi dừng trên vách', clear: [-9, -5] },
      { at: 2930, span: 50, kind: 'overhang', name: 'Nửa hầm đá Chapman’s Peak', clear: [3, 26], lead: 600 },
      { at: 3180, span: 30, kind: 'birds', name: 'Chim biển bay dưới chân vách', params: { species: 'gull', d: -22, count: 14 } },
      { at: 3370, span: 60, kind: 'whales', name: 'Cá voi phun nước', params: { d: -100, count: 2 } },
      { at: 3560, span: 50, kind: 'overhang', name: 'Vách đá chìa ra đường', clear: [3, 26], lead: 600 },
      { at: 3800, span: 30, kind: 'lookout', name: 'Góc ngắm vịnh Hout', clear: [-9, -5] },
      { at: 4040, span: 60, kind: 'boats', name: 'Thuyền cá về vịnh', params: { type: 'fishing', d: -90, count: 5, spread: 150 } },
      { at: 4310, span: 50, kind: 'harbour', name: 'Cảng Hout Bay và hải cẩu', clear: [-46, -6] },
      { at: 4520, span: 60, kind: 'boats', name: 'Đội thuyền đánh cá', params: { type: 'fishing', d: -55, count: 6, spread: 140 } },
      { at: 4750, span: 50, kind: 'harbour', name: 'Cầu gỗ bến cá', clear: [-46, -6] },
      { at: 5060, span: 64, kind: 'huts', name: 'Chòi tắm Muizenberg', clear: [-12, -4] },
      { at: 5270, span: 50, kind: 'penguins', name: 'Chim cánh cụt bãi Boulders', clear: [-34, -9] },
      { at: 5290, span: 40, kind: 'animals', name: 'Đàn cánh cụt lạch bạch', params: { species: 'penguin', d: -13, count: 24 }, clear: [-22, -9] },
      { at: 5480, span: 30, kind: 'birds', name: 'Bồ nông lượn sóng', params: { species: 'pelican', d: -26, count: 6 } },
      { at: 5660, span: 64, kind: 'huts', name: 'Dãy chòi sắc màu', clear: [-12, -4] },
      { at: 5890, span: 40, kind: 'animals', name: 'Ngựa vằn núi Cape', params: { species: 'zebra', d: 17, count: 5 }, clear: [9, 30] },
      { at: 6070, span: 40, kind: 'baboons', name: 'Đàn khỉ đầu chó', clear: [-10, -4] },
      { at: 6240, span: 40, kind: 'proteas', name: 'Hoa protea chúa nở rộ', params: { side: 1 }, clear: [4, 12] },
      { at: 6410, span: 30, kind: 'lighthouse', name: 'Hải đăng Cape Point', params: { d: -52 }, lead: 900, clear: [-64, -40] },
      { at: 6620, span: 30, kind: 'capesign', name: 'Mũi Hảo Vọng', clear: [-24, -4] },
    ],
  },
  init: capetownInit,
};

/* ################################ SYDNEY: Paddington, The Rocks, the Harbour Bridge, Circular Quay and Bondi ################################ */
const SY_WALL = ['#f6ecd4', '#dce8e0', '#f6dccb', '#fdf8ea', '#cfdce8', '#ecd0a4'];
function terrace(b, v, rnd) {
  // a Paddington terrace: two floors of iron-lace verandah between party walls
  const w = 5.2, d = 7, wall = v % 3 === 2 ? 'brick#c87858' : `plaster${SY_WALL[v]}`, white = 'paint#f4f0e6';
  const iron = ['metal#20262a', 'metal#f0ece0', 'metal#24403a'][v % 3], lace = ['lattice#2a3034', 'lattice#f4f0e4', 'lattice#2c4a42'][v % 3];
  b.facade({ x0: -w / 2, x1: w / 2, y0: 0.5, z: 0, floors: 2, fh: 3.2, bays: 2, wall, win: 'window', ww: 0.48, wh: 0.72, frame: 'wood#f4f0e6', door: 0, doorFill: ['door#6a1c1c', 'door#1c3a5a', 'door#22482c'][v % 3], cornice: false });
  b.box(-w / 2, -0.4, -0.02, w / 2, 0.5, 0.02, 'stone#b8a488');
  for (const s of [-1, 1]) {
    b.quad(V(s * w / 2, -0.4, s > 0 ? 0 : -d), V(s * w / 2, -0.4, s > 0 ? -d : 0), V(s * w / 2, 6.9, s > 0 ? -d : 0), V(s * w / 2, 6.9, s > 0 ? 0 : -d), wall);
    // the party walls run forward and end in a scrolled cheek
    prism(b, [[0, -0.4], [0.32, -0.4], [0.32, 7.2], [0, 7.2]], s * w / 2 - 0.1, s * w / 2 + 0.1, white);
    prism(b, [[0.32, -0.4], [1.7, -0.4], [1.7, 0.85], [0.32, 1.5]], s * w / 2 - 0.08, s * w / 2 + 0.08, white);
  }
  b.quad(V(w / 2, -0.4, -d), V(-w / 2, -0.4, -d), V(-w / 2, 6.9, -d), V(w / 2, 6.9, -d), wall);
  // balcony floor, roof of striped corrugated iron, posts and the lace
  b.box(-w / 2, 3.6, 0, w / 2, 3.72, 1.55, 'wood#c8b49a', { bottom: true });
  const stripes = [['#8a3a2c', '#e8e0cc'], ['#3a5a4a', '#e8e0cc'], ['#8a9298', '#8a9298']][v % 3];
  for (let i = 0; i < 12; i++) {
    const x0 = -w / 2 + (i * w) / 12, x1 = x0 + w / 12, m = `metal${stripes[i % 2]}`;
    const pts = [[0.02, 6.75], [0.7, 6.55], [1.3, 6.25], [1.78, 5.85]];
    for (let k = 0; k < 3; k++) b.quad(V(x0, pts[k + 1][1], pts[k + 1][0]), V(x1, pts[k + 1][1], pts[k + 1][0]), V(x1, pts[k][1], pts[k][0]), V(x0, pts[k][1], pts[k][0]), m, { double: true });
  }
  for (const x of [-w / 2 + 0.2, 0, w / 2 - 0.2]) {
    b.cyl(x, 0, 1.6, 0.045, 0.045, 3.6, iron, { seg: 6 });
    b.cyl(x, 3.7, 1.5, 0.035, 0.035, 2.3, iron, { seg: 6 });
  }
  for (const [y, h] of [[3.72, 0.95], [5.5, 0.38], [3.25, 0.36]]) {
    b.quad(V(-w / 2 + 0.15, y, 1.52), V(w / 2 - 0.15, y, 1.52), V(w / 2 - 0.15, y + h, 1.52), V(-w / 2 + 0.15, y + h, 1.52), lace, { double: true });
    b.beam(V(-w / 2 + 0.15, y, 1.52), V(w / 2 - 0.15, y, 1.52), 0.05, iron);
    b.beam(V(-w / 2 + 0.15, y + h, 1.52), V(w / 2 - 0.15, y + h, 1.52), 0.05, iron);
  }
  // parapet with its little pediment and the chimneys
  b.box(-w / 2, 6.9, -0.25, w / 2, 7.55, 0.05, wall);
  b.box(-w / 2 - 0.06, 7.55, -0.3, w / 2 + 0.06, 7.72, 0.12, white);
  prism(b, [[-0.2, 7.72], [0.04, 7.72], [0.04, 8.05], [-0.2, 8.05]], -0.9, 0.9, wall);
  b.quad(V(-w / 2, 7.2, -0.3), V(w / 2, 7.2, -0.3), V(w / 2, 8.3, -d / 2), V(-w / 2, 8.3, -d / 2), 'metal#9aa0a4', { double: true });
  b.quad(V(-w / 2, 8.3, -d / 2), V(w / 2, 8.3, -d / 2), V(w / 2, 6.9, -d), V(-w / 2, 6.9, -d), 'metal#9aa0a4', { double: true });
  b.box(w / 2 - 0.6, 7.3, -2.6, w / 2 + 0.1, 9.3, -2.0, 'brick#b86850');
  for (const x of [-0.45, -0.12]) b.cyl(w / 2 + x, 9.3, -2.3, 0.09, 0.07, 0.32, 'paint#b8603a', { seg: 7 });
  // front fence of iron palings
  for (let x = -w / 2 + 0.15; x < w / 2; x += 0.17) if (Math.abs(x + 1.2) > 0.55) b.box(x, 0, 2.1, x + 0.035, 0.95 + (Math.round(x * 6) % 2) * 0.06, 2.135, iron);
  b.box(-w / 2, 0.82, 2.09, -1.75, 0.87, 2.15, iron); b.box(-0.65, 0.82, 2.09, w / 2, 0.87, 2.15, iron);
  if (rnd() < 0.7) ball(b, rr(rnd, 0.2, 1.8), 0.35, 1.0, 0.42, pick(rnd, ['leaf#3a7032', 'leaf#5a8a36', 'leaf#2c5a30']), { seg: 8, steps: 5 });
}
// sandstone warehouses, red brick wool stores and painted old pubs of The Rocks
const ROCKS_W = [11, 9, 13, 10, 8], ROCKS_F = [3, 2, 4, 3, 2];
const ROCKS_WALL = ['stone#d8b47c', 'stone#c89c68', 'stone#e0c28c', 'brick#a8553c', 'plaster#ece2cc'];
const ROCKS_ROOF = ['metal#6a747a', 'metal#8a4a3a', 'metal#6a747a', 'metal#5a646c', 'metal#8a4a3a'];
function rocksHouse(b, v, rnd) {
  const w = ROCKS_W[v], floors = ROCKS_F[v], fh = 3.4, H = floors * fh, d = 9;
  const stone = tinted(ROCKS_WALL[v]);
  b.facade({ x0: -w / 2, x1: w / 2, y0: 0, z: 0, floors, fh, bays: [4, 3, 5][v], wall: stone, win: v === 1 || v === 4 ? 'window' : 'archwindow', ww: 0.46, wh: 0.64, frame: 'wood#f0ead8', door: 1, doorFill: v === 1 || v === 4 ? 'shop' : 'door#2a4438', cornice: true });
  // the gable walls carry windows too: they show over every lower neighbour and down every lane
  for (const s of [-1, 1]) b.at(s * w / 2, 0, -d / 2, s * Math.PI / 2, () => b.facade({ x0: -d / 2, x1: d / 2, y0: 0, z: 0, floors, fh, bays: 3, wall: stone, win: 'window', ww: 0.34, wh: 0.52, frame: 'wood#f0ead8', cornice: true }));
  b.quad(V(w / 2, -0.4, -d), V(-w / 2, -0.4, -d), V(-w / 2, H, -d), V(w / 2, H, -d), stone);
  b.box(-w / 2 - 0.05, -0.4, -d - 0.05, w / 2 + 0.05, 0.25, 0.06, 'stone#8a7458');
  // the warehouses turn their gables to the street, a saw-tooth skyline
  if (v === 3) {
    b.at(0, 0, -d / 2, Math.PI / 2, () => b.gable(0, H, 0, d, w, 3.4, ROCKS_ROOF[v], { wall: stone, over: 0.25 }));
    b.quad(V(-0.5, H + 0.5, 0.06), V(0.5, H + 0.5, 0.06), V(0.5, H + 1.7, 0.06), V(-0.5, H + 1.7, 0.06), 'window');
  } else b.gable(0, H, -d / 2, w, d, 2.6, ROCKS_ROOF[v], { wall: stone, over: 0.2 });
  for (const x of [-w / 2 + 0.7, w / 2 - 1.3]) {
    b.box(x, H + 0.4, -d / 2 - 0.8, x + 0.6, H + 3.6, -d / 2 - 0.2, 'brick#a86048');
    for (const dx of [0.16, 0.44]) b.cyl(x + dx, H + 3.6, -d / 2 - 0.5, 0.09, 0.07, 0.34, 'paint#b8603a', { seg: 6 });
  }
  if (v === 1 || v === 4) {
    // the pub's wide awning on posts, and its lamps
    b.quad(V(-w / 2 - 0.2, 3.0, 2.4), V(w / 2 + 0.2, 3.0, 2.4), V(w / 2 + 0.2, 3.7, 0.02), V(-w / 2 - 0.2, 3.7, 0.02), 'metal#3a5a48', { double: true });
    b.box(-w / 2 - 0.2, 2.72, 2.34, w / 2 + 0.2, 3.02, 2.46, 'paint#1c3a2c');
    for (let x = -w / 2; x <= w / 2; x += w / 3) { b.cyl(x, 0, 2.3, 0.06, 0.06, 2.8, 'wood#2a3a30', { seg: 6 }); ball(b, x, 2.5, 2.3, 0.13, { l: 'paint', c: '#ffd890', glow: 2.2 }, { seg: 8, steps: 5 }); }
  }
  if (v === 2) { b.box(-0.9, H - 0.2, 0.02, 0.9, H + 1.6, 0.1, stone); b.beam(V(0, H + 1.2, 0), V(0, H + 1.2, 1.5), 0.2, 'wood#4a3422'); }
}
// Bondi's low inter-war blocks of flats: cream render, pale brick or white, balconies to the sea
const FLAT_W = [13, 11, 15, 10];
function bondiFlat(b, v, rnd) {
  const w = FLAT_W[v], floors = [3, 3, 2, 3][v], fh = 3.0, H = floors * fh, d = 9;
  const wall = tinted(['plaster#f4ead4', 'brick#c8906a', 'plaster#f8f6f0', 'brick#a86450'][v]), white = 'paint#f4f0e6';
  b.facade({ x0: -w / 2, x1: w / 2, y0: 0, z: 0, floors, fh, bays: [4, 3, 5, 3][v], wall, win: 'window', ww: 0.62, wh: 0.56, frame: 'wood#f8f6f0', door: 0, doorFill: 'door#3a5a6a', reveal: 0.14 });
  flank(b, w, d, H, wall, floors, fh);
  for (const s of [-1, 1]) b.at(0, 0, 0, 0, () => b.quad(V(s * w / 2, -0.5, 0), V(s * w / 2, -0.5, -d), V(s * w / 2, 0, -d), V(s * w / 2, 0, 0), wall, { double: true }));
  b.quad(V(w / 2, -0.5, -d), V(-w / 2, -0.5, -d), V(-w / 2, H, -d), V(w / 2, H, -d), wall);
  b.box(-w / 2, -0.5, -0.02, w / 2, 0.3, 0.02, 'brick#9a6450');
  // balconies on the upper floors, solid white fronts with a shadow under each
  for (let j = 1; j < floors; j++) {
    const spans = v === 2 ? [[-w / 2, w / 2]] : [[-w / 2 + 0.4, -w / 2 + 4.0], [w / 2 - 4.0, w / 2 - 0.4]];
    for (const [x0, x1] of spans) {
      b.box(x0, j * fh - 0.14, 0, x1, j * fh, 1.1, white, { bottom: true });
      b.box(x0, j * fh, 1.0, x1, j * fh + 0.55, 1.1, v === 0 ? wall : white);
      b.beam(V(x0, j * fh + 0.95, 1.05), V(x1, j * fh + 0.95, 1.05), 0.05, 'metal#d8dcdc');
    }
  }
  if (v === 2) { // a flat deco roof with a stepped middle
    b.box(-w / 2 - 0.1, H, -d, w / 2 + 0.1, H + 0.55, 0.1, wall);
    b.box(-1.6, H + 0.55, -0.3, 1.6, H + 1.25, 0.12, white);
  } else {
    b.hip(0, H, -d / 2, w, d, 2.1, ['tile#b4603c', 'tile#a4502e', 'tile#b4603c', 'tile#8c4a34'][v], { over: 0.45 });
    b.box(w / 2 - 2.0, H + 0.6, -d / 2 - 0.3, w / 2 - 1.4, H + 2.7, -d / 2 + 0.3, 'brick#a85a40');
  }
  if (rnd() < 0.8) for (let x = -w / 2 + 0.6; x < w / 2 - 0.4; x += 1.1) if (Math.abs(x + w / 4) > 1.4 && rnd() < 0.7) ball(b, x, 0.35, 1.3, rr(rnd, 0.35, 0.55), pick(rnd, ['leaf#3a7032', 'leaf#5a8a36', 'leaf#6a8a4a']), { seg: 7, steps: 4 });
}
// the Harbour Bridge arch, built along the road; (x, y, z) are relative to the deck at the middle of the span
function harbourArch(b, f, half, edge) {
  const SPAN = 440, steel = 'metal#7c8890', granite = 'stone#c2b8a6';
  const y0 = f.roadY(f.at), x0 = f.roadX(f.at);
  const P = (ds, d, dy) => V(f.roadX(f.at + ds) - x0 + d, f.roadY(f.at + ds) - y0 + dy, -ds);
  const lower = (u) => -26 + 88 * (1 - (2 * u - 1) ** 2);
  const upper = (u) => 22 + 56 * (1 - (2 * u - 1) ** 2);
  const N = 28, D = edge + 2.4;
  for (const side of [-1, 1]) {
    for (let i = 0; i < N; i++) {
      const u0 = i / N, u1 = (i + 1) / N, a = (u0 - 0.5) * SPAN, c = (u1 - 0.5) * SPAN, d = side * D;
      b.beam(P(a, d, lower(u0)), P(c, d, lower(u1)), 2.1, steel);
      b.beam(P(a, d, upper(u0)), P(c, d, upper(u1)), 1.5, steel);
      b.beam(P(a, d, lower(u0)), P(a, d, upper(u0)), 0.8, steel);
      b.beam(i < N / 2 ? P(a, d, upper(u0)) : P(a, d, lower(u0)), i < N / 2 ? P(c, d, lower(u1)) : P(c, d, upper(u1)), 0.65, steel);
      // hangers down to the deck, or posts up to it where the arch passes below
      if (i > 0 && lower(u0) > 2) b.beam(P(a, d - side * 0.9, 0), P(a, d - side * 0.9, lower(u0)), 0.34, steel);
      else if (i > 0 && lower(u0) < -3) b.beam(P(a, d, lower(u0)), P(a, d, -1.2), 0.7, steel);
    }
    b.beam(P(SPAN / 2, side * D, lower(1)), P(SPAN / 2, side * D, upper(1)), 0.8, steel);
  }
  // wind bracing overhead, only where a lorry can pass beneath
  for (let i = 0; i <= N; i++) {
    const u = i / N, a = (u - 0.5) * SPAN;
    if (upper(u) > 16) {
      b.beam(P(a, -D, upper(u)), P(a, D, upper(u)), 0.55, steel);
      if (i < N && upper((i + 1) / N) > 16) { b.beam(P(a, -D, upper(u)), P(a + SPAN / N, D, upper((i + 1) / N)), 0.35, steel); b.beam(P(a, D, upper(u)), P(a + SPAN / N, -D, upper((i + 1) / N)), 0.35, steel); }
    }
    if (lower(u) > 10) b.beam(P(a, -D, lower(u)), P(a, D, lower(u)), 0.5, steel);
    b.beam(P(a, -D, -1.5), P(a, D, -1.5), 0.8, steel);
  }
  // the four granite pylons with their stepped tops and tall slit windows
  for (const end of [-1, 1]) for (const side of [-1, 1]) {
    const ds = end * (SPAN / 2 + 9), d = side * (D + 5.5), c = P(ds, d, 0), foot = -32;
    const stage = (y, hw, hl, h) => b.box(c.x - hw, c.y + y, c.z - hl, c.x + hw, c.y + y + h, c.z + hl, granite);
    stage(foot, 6, 9, -foot + 2);
    stage(2, 4.6, 7, 24);
    stage(26, 5.0, 7.4, 1.4);
    stage(27.4, 4.0, 6.2, 10);
    stage(37.4, 4.4, 6.6, 1.2);
    stage(38.6, 3.0, 5.0, 3.4);
    for (const z of [-3.4, 0, 3.4]) { b.box(c.x - 4.65, c.y + 8, c.z + z - 0.55, c.x + 4.65, c.y + 20, c.z + z + 0.55, 'paint#3a3630'); b.box(c.x - 4.05, c.y + 29, c.z + z - 0.45, c.x + 4.05, c.y + 35.5, c.z + z + 0.45, 'paint#3a3630'); }
    b.cyl(c.x, c.y + 42, c.z, 0.12, 0.08, 9, 'metal#e8e8e4', { seg: 6 });
  }
}
// one vaulted shell of the Opera House: a foot at each side, a low tail and a tall pointed prow facing +z
function operaShell(W, H, L) {
  const out = [];
  for (const side of [-1, 1]) {
    const tail = V(0, H * 0.16, -L * 0.62), prow = V(0, H, L * 0.42), foot = V(side * W / 2, 0, -L * 0.06);
    const ridge = (u) => V(0, lerp(tail.y, prow.y, u) + Math.sin(u * Math.PI) * H * 0.2, lerp(tail.z, prow.z, u));
    const at = (u, v) => {
      const top = ridge(u), p = foot.clone().lerp(top, v), bulge = Math.sin(v * Math.PI) * W * 0.16;
      p.x += side * bulge * (0.35 + 0.65 * u); p.y += bulge * 0.35;
      return p;
    };
    // glazed tile lids fanning out from the foot: cream and white in a fine chevron, a joint between lids
    const g = surface(24, 16, at, '#f4efe4', { tint: (c, p, u, v) => {
      const lid = (Math.round(u * 24) % 3 === 0) ? 0.87 : 1, chevron = ((Math.round(v * 16) + Math.abs((Math.round(u * 24) % 6) - 3)) % 2) ? 1 : 0.94;
      c.multiplyScalar(lid * chevron);
    } });
    if (side > 0) { const i = g.index.array; for (let k = 0; k < i.length; k += 3) { const t = i[k + 1]; i[k + 1] = i[k + 2]; i[k + 2] = t; } g.computeVertexNormals(); }
    out.push(g);
    // the precast ribs show as a pale edge round each sail
    for (const edge of [(t) => at(t, 1), (t) => at(1, t), (t) => at(0, t)]) {
      const pts = Array.from({ length: 11 }, (_, i) => edge(i / 10));
      out.push(painted(loftTube(pts, pts.map(() => W * 0.017), { sides: 4 }), '#dcd2bc'));
    }
  }
  return out;
}
function operaHouse(b, shells) {
  const podium = 'stone#c0906c';
  // the platform of pink granite stepping down into the harbour
  b.box(-44, -6, -74, 44, 3, 58, podium);
  b.box(-38, 3, -68, 38, 7, 34, podium);
  b.box(-32, 7, -62, 32, 9, 20, podium);
  // precast granite panels down every face, a shadowed terrace band, glass balustrades along the top
  for (const [x, y0, y1, z0, z1] of [[44, -2, 3, -74, 58], [38, 3, 7, -68, 34], [32, 7, 9, -62, 20]]) {
    for (const s of [-1, 1]) {
      for (let z = z0 + 1; z < z1 - 1; z += 3.2) b.box(s * x - 0.12, y0, z, s * x + 0.12, y1 - 0.5, z + 2.4, 'stone#b08062');
      b.box(s * x - 0.18, y1 - 0.45, z0, s * x + 0.18, y1 - 0.15, z1, 'stone#d8ac88');
      b.railing(V(s * x, y1, z0), V(s * x, y1, z1), 1.1, 'metal#8a8478', { gap: 3, post: 0.12 });
    }
    b.railing(V(-x, y1, z1), V(x, y1, z1), 1.1, 'metal#8a8478', { gap: 3, post: 0.12 });
  }
  for (let i = 0; i < 12; i++) b.box(-30, -1, 58 + i * 1.1, 30, 3 - i * 0.34, 59.1 + i * 1.1, 'stone#cca080');
  for (let x = -40; x <= 40; x += 5) b.box(x - 1.4, 0.2, 57.9, x + 1.4, 2.2, 58.1, { l: 'glass', c: '#5a4a3a', glow: 0.8, glowColor: '#ffc870' });
  const white = { l: 'paint', c: '#f4efe2', glow: 0.3, glowColor: '#f4ead8' };
  const group = (x, z, k, ry) => {
    // three sails facing the water one behind another, and one looking back
    const list = [[15, 0, 1], [-4, 1, 0.82], [-20, 2, 0.62]];
    b.at(x, 9, z, ry, () => {
      for (const [dz, i] of list) shells[i].forEach((g) => b.mesh(g, white, new THREE.Matrix4().makeScale(k, k, k).setPosition(0, 0, dz * k)));
      shells[2].forEach((g) => b.mesh(g, white, new THREE.Matrix4().compose(V(0, 0, -34 * k), new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), Math.PI), V(k, k, k))));
      // the glass walls filling each mouth
      for (const [dz, i] of list) {
        const [W, H, L] = [[30, 52, 46], [26, 44, 38], [22, 34, 30]][i];
        const tip = V(0, H * k * 0.93, (dz + L * 0.3) * k), a = V(-W * k * 0.45, 0, (dz - L * 0.02) * k), c = V(W * k * 0.45, 0, (dz - L * 0.02) * k), mid = V(0, 0, (dz + L * 0.2) * k);
        for (const [p, q] of [[a, mid], [mid, c]]) {
          b.tri(p, q, tip, { l: 'glass', c: '#7a5a3a', glow: 0.55, glowColor: '#ffc478' }, null);
          for (let t = 0; t <= 5; t++) { const base = p.clone().lerp(q, t / 5); b.beam(base.add(V(0, 0, 0.12)), tip.clone().add(V(0, 0, 0.12)), 0.18, 'metal#5a4a3a'); }
        }
      }
    });
  };
  group(-17, -8, 1, -0.05);
  group(18, -2, 0.82, 0.07);
  b.at(-26, 9, 34, 0, () => { shells[2].forEach((g) => b.mesh(g, white, new THREE.Matrix4().makeScale(0.55, 0.55, 0.55))); });
}
function sydneyTower(b) {
  // the gold turret on its slender shaft, far over the city
  b.cyl(0, 0, 0, 3.4, 2.8, 205, 'concrete#d8d0c0', { seg: 10 });
  for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; b.beam(V(Math.sin(a) * 26, 40, Math.cos(a) * 26), V(Math.sin(a + 2.1) * 4, 205, Math.cos(a + 2.1) * 4), 0.35, 'metal#e8e4dc'); }
  b.lathe(0, 205, 0, [[3, 0], [10, 8], [15, 14], [15.5, 22], [12, 26], [12, 30], [8, 34], [3, 36]], { l: 'metal', c: '#d8a83c' }, { seg: 24 });
  b.cyl(0, 219, 0, 15.6, 15.6, 6, { l: 'glass', c: '#c8a860', glow: 0.6 }, { seg: 24 });
  b.cyl(0, 241, 0, 1.2, 0.3, 40, 'metal#c8c8c4', { seg: 8 });
}
// a flat-sided drum or slab: corners of the plan, pushed up from y0 to y1
function storeys(b, plan, y0, y1, mat, top) {
  for (let i = 0; i < plan.length; i++) {
    const [ax, az] = plan[i], [bx, bz] = plan[(i + 1) % plan.length];
    b.quad(V(ax, y0, az), V(bx, y0, bz), V(bx, y1, bz), V(ax, y1, az), mat);
  }
  if (top) for (let i = 1; i < plan.length - 1; i++) b.tri(V(plan[0][0], y1, plan[0][1]), V(plan[i][0], y1, plan[i][1]), V(plan[i + 1][0], y1, plan[i + 1][1]), top);
}
const planBox = (w, d, c = 0) => [[-w / 2 + c, d / 2], [w / 2 - c, d / 2], [w / 2, d / 2 - c], [w / 2, -d / 2 + c], [w / 2 - c, -d / 2], [-w / 2 + c, -d / 2], [-w / 2, -d / 2 + c], [-w / 2, d / 2 - c]];
// the lines where one floor meets the next, and the piers between the windows
function floorLines(b, plan, y0, y1, step, out, h, mat) {
  const grown = plan.map(([x, z]) => [x * (1 + out / Math.max(6, Math.abs(x))), z * (1 + out / Math.max(6, Math.abs(z)))]);
  for (let y = y0; y <= y1 + 0.01; y += step) storeys(b, grown, y - h / 2, y + h / 2, mat);
}
function piers(b, plan, y0, y1, every, size, mat) {
  for (let i = 0; i < plan.length; i++) {
    const [ax, az] = plan[i], [bx, bz] = plan[(i + 1) % plan.length];
    const n = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / every));
    for (let k = 0; k < n; k++) b.beam(V(lerp(ax, bx, k / n), y0, lerp(az, bz, k / n)), V(lerp(ax, bx, k / n), y1, lerp(az, bz, k / n)), size, mat);
  }
}
function cbdTower(b, v, rnd) {
  const roofPlant = (w, y) => {
    b.box(-w * 0.3, y, -w * 0.24, w * 0.3, y + 3.2, w * 0.24, 'concrete#b8b4ac');
    for (let i = 0; i < 4; i++) b.box(rr(rnd, -w * 0.4, w * 0.3), y, rr(rnd, -w * 0.4, w * 0.3), rr(rnd, -w * 0.1, w * 0.4), y + rr(rnd, 1, 2), rr(rnd, -w * 0.1, w * 0.4), 'metal#8a9096');
  };
  // every tower stands on a podium of stone with tall shop windows and an awning over the footpath
  const pod = [26, 24, 24, 28, 22][v];
  storeys(b, planBox(pod, pod), -4, 7.5, ['stone#c8b08c', 'marble#c8c0b4', 'stone#b89c7c', 'concrete#c8c0b0', 'marble#a8a098'][v], 'concrete#9a968c');
  for (let i = 0; i < 4; i++) b.at(0, 0, 0, (i * Math.PI) / 2, () => {
    for (let x = -pod / 2 + 1.2; x < pod / 2 - 2; x += 3.6) b.quad(V(x, 0.2, pod / 2 + 0.03), V(x + 2.6, 0.2, pod / 2 + 0.03), V(x + 2.6, 4.2, pod / 2 + 0.03), V(x, 4.2, pod / 2 + 0.03), 'shop');
    b.box(-pod / 2, 4.6, pod / 2, pod / 2, 4.9, pod / 2 + 1.8, 'metal#3a4046', { bottom: true });
    b.box(-pod / 2 - 0.1, 7.1, pod / 2, pod / 2 + 0.1, 7.7, pod / 2 + 0.2, 'stone#e0d4bc');
  });
  if (v === 0) { // green-blue glass slab with cut corners, fins and an open crown
    const plan = planBox(21, 17, 3.5);
    storeys(b, plan, 7.5, 116, { l: 'glass', c: '#5a8494' }, 'concrete#8a8c8c');
    floorLines(b, plan, 11, 115, 3.8, 0.16, 0.28, 'metal#c8d0d4');
    piers(b, plan, 7.5, 121, 3.4, 0.26, 'metal#dce0e2');
    floorLines(b, plan, 121, 121, 1, 0.2, 0.7, 'metal#dce0e2');
    roofPlant(14, 116);
  } else if (v === 1) { // stepped sandstone and glass, piers running up into pinnacles
    const tiers = [[20, 7.5, 70], [16, 70, 100], [11, 100, 122]];
    for (const [w, y0, y1] of tiers) {
      storeys(b, planBox(w, w), y0, y1, { l: 'glass', c: '#4a5a68' }, 'concrete#a8a094');
      floorLines(b, planBox(w, w), y0 + 3.6, y1, 3.6, 0.1, 0.9, 'stone#d8bc90');
      piers(b, planBox(w, w), y0, y1 + 2.2, 2.7, 0.75, 'stone#e0c89c');
    }
    b.pyramid(0, 122, 0, 11, 11, 9, 'metal#5a8a7a');
    b.cyl(0, 130, 0, 0.25, 0.06, 13, 'metal#d8d8d4', { seg: 5 });
  } else if (v === 2) { // dark bronze glass drum with a band of light at the top
    const plan = Array.from({ length: 14 }, (_, i) => [Math.sin((i / 14) * TAU) * 11, Math.cos((i / 14) * TAU) * 11]);
    storeys(b, plan, 7.5, 138, { l: 'glass', c: '#7a6a58' }, 'concrete#7a766c');
    for (let y = 11.4; y < 136; y += 3.9) storeys(b, plan.map(([x, z]) => [x * 1.022, z * 1.022]), y, y + 0.3, 'metal#b8a88c');
    storeys(b, plan.map(([x, z]) => [x * 1.05, z * 1.05]), 138, 141, { l: 'glass', c: '#e8d8b0', glow: 0.5 }, 'metal#8a8478');
    for (let i = 0; i < 14; i++) b.beam(V(plan[i][0] * 1.03, 7.5, plan[i][1] * 1.03), V(plan[i][0] * 1.03, 141, plan[i][1] * 1.03), 0.3, 'metal#cabca0');
    roofPlant(12, 141);
  } else if (v === 3) { // white concrete of the seventies: deep sunshades floor by floor
    const plan = planBox(22, 20);
    storeys(b, plan, 7.5, 80, { l: 'glass', c: '#3c4a54' }, 'concrete#c8c4b8');
    floorLines(b, plan, 10.8, 80, 3.3, 0.9, 1.15, 'concrete#e4ddcc');
    piers(b, planBox(23, 21), 7.5, 82, 5.4, 0.55, 'concrete#e8e2d2');
    b.box(-11.6, 80, -10.6, 11.6, 82.6, 10.6, 'concrete#e4ddcc');
    roofPlant(18, 82.6);
  } else { // a slender tapering tower braced across its faces, with a mast
    const sec = (y, w) => planBox(w, w, w * 0.18).map(([x, z]) => V(x, y, z));
    const levels = [[7.5, 19], [45, 18.4], [83, 16.6], [118, 13.6], [146, 9]];
    for (let k = 0; k < levels.length - 1; k++) {
      const lo = sec(...levels[k]), hi = sec(...levels[k + 1]);
      for (let i = 0; i < 8; i++) {
        const j = (i + 1) % 8;
        b.quad(lo[i], lo[j], hi[j], hi[i], { l: 'glass', c: '#6a86a4' });
        b.beam(lo[i], hi[i], 0.4, 'metal#e0e4e6');
        if (i % 2 === 0) { b.beam(lo[i], hi[j], 0.3, 'metal#c8d0d6'); b.beam(lo[j], hi[i], 0.3, 'metal#c8d0d6'); }
      }
      for (let y = levels[k][0] + 3.8; y < levels[k + 1][0]; y += 3.8) {
        const u = (y - levels[k][0]) / (levels[k + 1][0] - levels[k][0]), ring = sec(y, lerp(levels[k][1], levels[k + 1][1], u) + 0.18);
        for (let i = 0; i < 8; i += 2) b.beam(ring[i], ring[i + 1], 0.22, 'metal#b8c2ca');
      }
    }
    b.cyl(0, 146, 0, 0.5, 0.1, 22, 'metal#d8d8d4', { seg: 6 });
    roofPlant(8, 146);
  }
}
// the far side of the harbour: red tiled roofs, a few pale apartment blocks, figs and gums between
function farShore(b, rnd, low) {
  const leaf = () => pick(rnd, ['leaf#3e5c34', 'leaf#4a6a38', 'leaf#35502c', 'leaf#56743c']);
  for (let i = 0; i < (low ? 6 : 13); i++) {
    const x = -38 + (i % 7) * 12 + rr(rnd, -3, 3), z = -22 + ((i * 5) % 4) * 13 + rr(rnd, -3, 3);
    const w = rr(rnd, 7, 11), d = rr(rnd, 6, 9), h = rr(rnd, 3.4, 6.4), wall = pick(rnd, ['plaster#e8ddc4', 'plaster#f2ece0', 'brick#b87858', 'plaster#c8d0d0']);
    b.box(x - w / 2, -3, z - d / 2, x + w / 2, h, z + d / 2, wall);
    for (let k = -1; k <= 1; k += 1) for (const y of h > 5 ? [1.2, 4] : [1.2]) b.quad(V(x + k * w * 0.28 - 0.7, y, z + d / 2 + 0.05), V(x + k * w * 0.28 + 0.7, y, z + d / 2 + 0.05), V(x + k * w * 0.28 + 0.7, y + 1.3, z + d / 2 + 0.05), V(x + k * w * 0.28 - 0.7, y + 1.3, z + d / 2 + 0.05), 'window');
    b.hip(x, h, z, w, d, rr(rnd, 2, 3), pick(rnd, ['tile#b85a38', 'tile#a84c30', 'tile#c06a44', 'metal#8a9298']), { over: 0.5, ridge: false });
  }
  for (let i = 0; i < (low ? 1 : 2); i++) {
    const x = -24 + i * 46 + rr(rnd, -6, 6), z = rr(rnd, -26, -16), h = rr(rnd, 16, 30);
    b.box(x - 6, -3, z - 5, x + 6, h, z + 5, pick(rnd, ['plaster#eee6d4', 'concrete#d8cfc0', 'brick#c89878']));
    if (!low) for (let y = 3; y < h - 2; y += 3.2) b.box(x - 5.4, y, z - 5.06, x + 5.4, y + 1.5, z + 5.06, { l: 'glass', c: '#5a6c7c' });
  }
  for (let i = 0; i < (low ? 14 : 34); i++) {
    const x = rr(rnd, -42, 42), z = rr(rnd, -30, 30), r = rr(rnd, 1.8, 4.2), y = rr(rnd, 0.6, 2.6);
    b.lathe(x, y - r * 0.8, z, [[0.2, 0], [r * 0.85, r * 0.35], [r, r * 0.85], [r * 0.72, r * 1.35], [0.05, r * 1.6]], leaf(), { seg: low ? 5 : 7, flat: true });
  }
}
// a Norfolk Island pine: a straight mast of a trunk with level tiers of upturned boughs
function norfolkPine(b, rnd, low) {
  const H = 15;
  b.cyl(0, -0.4, 0, 0.34, 0.05, H + 0.4, 'bark#6a5440', { seg: low ? 5 : 8 });
  const tiers = low ? 8 : 14;
  for (let t = 0; t < tiers; t++) {
    const u = t / (tiers - 1), y = lerp(3.2, H - 0.5, u), L = lerp(4.1, 0.75, u ** 0.9), n = low ? 4 : 6, turn = t * 0.55;
    for (let i = 0; i < n; i++) {
      const a = turn + (i / n) * TAU + rr(rnd, -0.15, 0.15), dir = V(Math.cos(a), 0, Math.sin(a)), side = V(-dir.z, 0, dir.x), len = L * rr(rnd, 0.85, 1.12);
      const at = (k) => V(0, y, 0).addScaledVector(dir, len * k).add(V(0, len * (0.3 * k * k - 0.1 * k), 0));
      const wide = [0.12, 0.5, 0.42, 0.06].map((w) => w * Math.min(1.2, len * 0.42));
      const tone = `leaf#${pick(rnd, ['2e4a2a', '385832', '2a4226', '406038'])}`;
      for (let k = 0; k < 3; k++) {
        const p = at(k / 3), q = at((k + 1) / 3);
        b.quad(p.clone().addScaledVector(side, -wide[k]), p.clone().addScaledVector(side, wide[k]), q.clone().addScaledVector(side, wide[k + 1]), q.clone().addScaledVector(side, -wide[k + 1]), tone, { double: true });
        if (!low) b.quad(p.clone().add(V(0, -wide[k] * 0.6, 0)), q.clone().add(V(0, -wide[k + 1] * 0.6, 0)), q.clone().add(V(0, wide[k + 1] * 0.7, 0)), p.clone().add(V(0, wide[k] * 0.7, 0)), tone, { double: true });
      }
    }
  }
  b.blade(V(-0.3, H - 0.6, 0), V(0.3, H - 0.6, 0), V(0, H + 0.9, 0), 'leaf#385832');
  b.blade(V(0, H - 0.6, -0.3), V(0, H - 0.6, 0.3), V(0, H + 0.9, 0), 'leaf#385832');
}
// a moored yacht: white hull, mast, boom with the sail furled along it
function yacht(b, rnd) {
  b.hull(0, -0.35, 0, 11, 3.1, 1.15, 'paint#f2f0ea', { sheer: 0.35, rim: pick(rnd, ['paint#1c4a7a', 'paint#8a2420', 'paint#2a3a34']), deck: 'wood#c8a878' });
  b.box(-2.4, 0.8, -0.9, 0.9, 1.45, 0.9, 'paint#f4f2ec');
  b.box(-2.2, 1.05, -0.93, 0.7, 1.3, 0.93, { l: 'glass', c: '#2a3a48' });
  b.cyl(0.8, 0.8, 0, 0.09, 0.05, 13, 'metal#d8d8d4', { seg: 6 });
  b.beam(V(0.8, 2.1, 0), V(-3.8, 1.95, 0), 0.12, 'metal#c8c8c4');
  b.beam(V(0.6, 2.32, 0), V(-3.5, 2.18, 0), 0.3, pick(rnd, ['fabric#1c4a7a', 'fabric#e8e2d0', 'fabric#2a5a48']));
  b.beam(V(0.8, 13.6, 0), V(5.4, 1.0, 0), 0.025, 'metal#8a8c8e');
  b.beam(V(0.8, 13.6, 0), V(-5.3, 1.1, 0), 0.025, 'metal#8a8c8e');
}
// iron garden railings on a low sandstone kerb, one 4 m length
function ironFence(b) {
  b.box(-2, -0.3, -0.16, 2, 0.28, 0.16, 'stone#c8a878');
  for (let x = -1.9; x < 2; x += 0.2) { b.box(x, 0.28, -0.012, x + 0.024, 1.45, 0.012, 'metal#1c2422'); b.pyramid(x + 0.012, 1.45, 0, 0.06, 0.04, 0.1, 'metal#c8a03c'); }
  for (const y of [0.45, 1.3]) b.box(-2, y, -0.02, 2, y + 0.035, 0.02, 'metal#1c2422');
  b.box(-2.08, -0.3, -0.12, -1.92, 1.6, 0.12, 'stone#d0b488');
}
function lifesaverFlag(b) {
  b.cyl(0, -0.3, 0, 0.035, 0.035, 2.9, 'wood#d8c8a0', { seg: 6 });
  b.quad(V(0.03, 2.15, 0), V(0.95, 2.15, 0), V(0.95, 2.55, 0), V(0.03, 2.55, 0), 'fabric#e8201c', { double: true });
  b.quad(V(0.03, 1.75, 0), V(0.95, 1.75, 0), V(0.95, 2.15, 0), V(0.03, 2.15, 0), 'fabric#ffd414', { double: true });
}
function lifeTower(b) {
  for (const x of [-0.9, 0.9]) for (const z of [-0.9, 0.9]) b.beam(V(x * 1.25, -0.3, z * 1.25), V(x, 2.2, z), 0.12, 'wood#e8e0cc');
  b.box(-1.2, 2.2, -1.2, 1.2, 2.34, 1.2, 'wood#e8e0cc', { bottom: true });
  b.box(-1.0, 2.34, -1.0, 1.0, 3.3, 0.4, 'paint#ffd414');
  b.railing(V(-1.15, 2.34, 1.15), V(1.15, 2.34, 1.15), 0.9, 'paint#e8201c', { gap: 0.4 });
  b.hip(0, 4.1, 0, 2.4, 2.4, 0.6, 'paint#e8201c', { over: 0.15 });
  for (const x of [-1, 1]) for (const z of [-1, 1]) b.cyl(x, 3.3, z, 0.04, 0.04, 0.8, 'paint#e8e0cc', { seg: 6 });
}
function pavilion(b) {
  // Bondi's long cream pavilion with arches and tiled roofs
  const wall = 'plaster#f0dcae', tile = 'tile#b85a34';
  const holes = [];
  for (let x = -27; x <= 27; x += 4.5) if (Math.abs(x) > 5) holes.push(archHole(x, 2.8, 2.6, 1.4, 0.02));
  holes.push(archHole(0, 5.4, 4.4, 2.4, 0.02));
  wallWithHoles(b, [[-30, -0.4], [30, -0.4], [30, 5.4], [6, 5.4], [6, 9], [-6, 9], [-6, 5.4], [-30, 5.4]], holes, -0.6, 0, wall);
  b.box(-30, -0.4, -9, 30, 5.4, -3, wall);
  for (const s of [-1, 1]) b.hip(s * 18, 5.4, -4.5, 24, 9, 2.2, tile, { over: 0.4 });
  b.box(-6, 5.4, -9, 6, 9, -0.6, wall);
  b.hip(0, 9, -4.5, 12, 9, 2.6, tile, { over: 0.5 });
  for (let x = -27; x <= 27; x += 4.5) if (Math.abs(x) > 5) b.quad(V(x - 1.4, 0, -2.9), V(x + 1.4, 0, -2.9), V(x + 1.4, 3.6, -2.9), V(x - 1.4, 3.6, -2.9), 'shop');
  for (const x of [-4, -2, 0, 2, 4]) b.opening(x - 0.55, 6.4, x + 0.55, 8.2, 0.001, 'archwindow', { wall, depth: 0.14 });
}
function oceanPool(b) {
  // the white sea pool cut into the rocks at the south end of the beach
  b.box(-26, -5, -8, 26, 0.9, 8, 'concrete#e8e4dc');
  b.box(-24, 0.9, -6, 24, 0.96, 6, { l: 'glass', c: '#2ab8c8' });
  for (let z = -4.5; z <= 4.5; z += 1.5) b.box(-23.5, 0.96, z - 0.05, 23.5, 0.99, z + 0.05, 'paint#f4f4f0');
  for (const z of [-7.8, 7.8]) b.railing(V(-26, 0.9, z), V(26, 0.9, z), 1.0, 'metal#f0f0ec', { gap: 1.6, post: 0.05 });
  b.box(-30, 0, -16, -10, 8, -8, 'plaster#f4f2ec');
  for (let x = -29; x < -11; x += 3) b.box(x, 4.6, -8.05, x + 2.2, 6.8, -7.95, { l: 'glass', c: '#6a98b0', glow: 0.5 });
}
function seaWall(b) {
  b.box(-2, -3, -0.35, 2, 0.35, 0.35, 'stone#c8a474');
  b.box(-2, 0.35, -0.45, 2, 0.55, 0.45, 'stone#d8b888');
}
function quayShelter(b) {
  // a ferry wharf: green and cream sheds on the water with their gangways
  b.box(-7, -3, -4, 7, 0.2, 9, 'concrete#a8a498');
  b.facade({ x0: -6, x1: 6, y0: 0.2, z: 3, floors: 1, fh: 3.6, bays: 4, wall: 'paint#e8e0c4', win: 'window', ww: 0.7, wh: 0.62, frame: 'wood#2a5a48', door: 1, doorFill: 'shop', cornice: false });
  b.at(0, 0, 0, Math.PI, () => b.facade({ x0: -6, x1: 6, y0: 0.2, z: 3, floors: 1, fh: 3.6, bays: 4, wall: 'paint#e8e0c4', win: 'window', ww: 0.7, wh: 0.62, frame: 'wood#2a5a48', cornice: false }));
  for (const x of [-6, 6]) b.quad(V(x, 0.2, x > 0 ? 3 : -3), V(x, 0.2, x > 0 ? -3 : 3), V(x, 3.8, x > 0 ? -3 : 3), V(x, 3.8, x > 0 ? 3 : -3), 'paint#e8e0c4');
  b.gable(0, 3.8, 0, 12, 6, 1.5, 'metal#2a5a48', { wall: 'paint#e8e0c4', over: 0.5 });
}

async function sydneyInit(assets, kit) {
  const P = partsFor(kit, 'sy'), parts = P.parts;
  const mats = { stand: coat('systand') };
  for (let v = 0; v < 6; v++) { P.add(`terr${v}`, (b) => terrace(b, v, kit.rng(301 + v))); await kit.breathe(); }
  for (let v = 0; v < 4; v++) { P.add(`flat${v}`, (b) => bondiFlat(b, v, kit.rng(331 + v))); await kit.breathe(); }
  for (let v = 0; v < 5; v++) {
    P.add(`rock${v}`, (b) => rocksHouse(b, v, kit.rng(311 + v)));
    P.add(`rockfar${v}`, (b) => {
      const w = ROCKS_W[v], H = ROCKS_F[v] * 3.4, stone = ROCKS_WALL[v];
      b.box(-w / 2, -0.4, -9, w / 2, H, 0, stone);
      for (let y = 1; y < H - 2; y += 3.4) for (let x = -w / 2 + 1; x < w / 2 - 1.6; x += 2.6) b.quad(V(x, y, 0.03), V(x + 1.1, y, 0.03), V(x + 1.1, y + 1.9, 0.03), V(x, y + 1.9, 0.03), 'window');
      flank(b, w + 0.01, 9, H - 0.1, stone, ROCKS_F[v], 3.4);
      b.gable(0, H, -4.5, w, 9, 2.6, ROCKS_ROOF[v], { wall: stone, over: 0.2 });
    });
  }
  await kit.breathe();
  const shells = [operaShell(30, 52, 46), operaShell(26, 44, 38), operaShell(22, 34, 30)];
  P.add('opera', (b) => operaHouse(b, shells));
  shells.flat().forEach((g) => g.dispose());
  await kit.breathe();
  P.add('sytower', (b) => sydneyTower(b));
  for (let v = 0; v < 5; v++) { P.add(`cbd${v}`, (b) => cbdTower(b, v, kit.rng(321 + v))); await kit.breathe(); }
  for (let v = 0; v < 2; v++) P.add(`shore${v}`, (b) => farShore(b, kit.rng(331 + v), true), { castShadow: false });
  await kit.breathe();
  P.lod('norfolk', (b) => norfolkPine(b, kit.rng(341), false), (b) => norfolkPine(b, kit.rng(341), true));
  P.add('yacht', (b) => yacht(b, kit.rng(342)));
  P.add('fence', (b) => ironFence(b));
  P.add('flag', (b) => lifesaverFlag(b));
  P.add('lifetower', (b) => lifeTower(b));
  P.add('pavilion', (b) => pavilion(b));
  P.add('pool', (b) => oceanPool(b));
  P.add('seawall', (b) => seaWall(b));
  P.add('wharf', (b) => quayShelter(b));
  P.add('boards', (b) => {
    for (let i = 0; i < 4; i++) {
      const x = -1.2 + i * 0.8, c = ['#f4f0e6', '#2a9ad0', '#f2c11c', '#e8542a'][i];
      const g = new THREE.SphereGeometry(1, 12, 16).scale(0.28, 1.15, 0.05).rotateX(-0.18).translate(x, 1.05, 0);
      b.mesh(g, `paint${c}`); g.dispose();
    }
    b.beam(V(-1.8, 1.25, -0.25), V(1.8, 1.25, -0.25), 0.07, 'wood#7a5c3c');
    for (const x of [-1.8, 1.8]) b.cyl(x, 0, -0.25, 0.05, 0.05, 1.3, 'wood#7a5c3c', { seg: 6 });
  });
  P.add('umbrella', (b) => {
    b.cyl(0, -0.2, 0, 0.03, 0.03, 2.2, 'wood#d8c8a8', { seg: 6 });
    for (let i = 0; i < 10; i++) { const a0 = (i / 10) * TAU, a1 = ((i + 1) / 10) * TAU, R = 1.3; b.tri(V(0, 2.3, 0), V(Math.sin(a0) * R, 1.85, Math.cos(a0) * R), V(Math.sin(a1) * R, 1.85, Math.cos(a1) * R), i % 2 ? 'fabric#f4f0e6' : 'fabric#1c6ac8', null); b.tri(V(0, 2.3, 0), V(Math.sin(a1) * R, 1.85, Math.cos(a1) * R), V(Math.sin(a0) * R, 1.85, Math.cos(a0) * R), 'fabric#b8c0c8', null); }
  });
  P.add('lamp', (b) => { b.cyl(0, 0, 0, 0.1, 0.07, 4.6, 'metal#24403a', { seg: 8 }); b.lathe(0, 4.6, 0, [[0.06, 0], [0.22, 0.2], [0.26, 0.42], [0.04, 0.62]], { l: 'paint', c: '#ffe0a8', glow: 1.3 }, { seg: 8 }); });
  await kit.breathe();
  const sandstone = rockMat({ key: 'sysand', bed: 0.5, bedScale: 0.8, grain: 0.65, streak: 0.28, lichen: 0.2, scale: 2.2 });
  for (let i = 0; i < 2; i++) P.mesh(`crag${i}`, boulder(151 + i * 3, 1.2, 0.85, 1, { colour: ['#c89a62', '#b88a58'][i], facets: 0.6, rough: 0.14 }), sandstone);

  P.forest('jacaranda', { species: 'jacaranda', h: 8.5, w: 1.15 });
  P.forest('plane', { species: 'broad', h: 7, tint: '#c8d890' });
  P.forest('fig', { species: 'broad', h: 11, w: 1.65, tint: '#7a9a58' });
  P.forest('palm', { species: 'palm', h: 11, tint: '#c8d8a0' });
  P.forest('frangi', { species: 'frangipani', h: 4.5 });
  P.forest('gum', { species: 'airy', h: 10, tint: '#b0c4a0' });
  P.forest('shrub', { species: 'bush', h: 1.2, tint: '#90b060' });
  P.tuft('lawn', { clump: 'grass_a', h: 0.18, w: 1.2, tint: '#b8e880' });
  P.tuft('dune', { clump: 'tussock', h: 0.5, tint: '#c8cc88' });
  P.tuft('petals', { clump: 'daisy', h: 0.06, w: 1.5, tint: '#b48cf0' });
  P.tuft('flowers', { clump: 'daisy', h: 0.34, tint: '#ffb0c0' });

  // the land across the water, where the terrain rises again
  const farSide = (f, side, edge) => {
    for (let s = f.s0 + 20; s < f.s0 + 80; s += 62) for (let row = 0; row < 3; row++) {
      const d = side * (edge(s, side) + 52 + row * 62 + f.rnd() * 14);
      f.put(`sy_shore${(row + f.k) & 1}`, s + row * 23, d, { y: f.groundY(s + row * 23, d) - 0.3, rot: side * Math.PI / 2 + rr(f.rnd, -0.25, 0.25) });
    }
  };
  const moorings = (f, near, far) => {
    for (let s = f.s0 + 9; s < f.s0 + 80; s += 37) {
      const d = -rr(f.rnd, near, far);
      f.put('sy_yacht', s, d, { y: f.level, rot: rr(f.rnd, 0.9, 2.2) });
    }
  };
  const sea = kit.own(sheetMaterial());
  const populate = (f) => {
    const id = f.segmentAt(f.s0 + 40).id;
    if (id === 'bondi') waterSheet(f, sea, (q) => 9 + 1.5 * fbm(q / 80) + 34.5,
      [[-1.2, '#ffffff', 0.0], [0.6, '#ffffff', 0.85], [3, '#a8ead8', 0.66], [13, '#3cc6c2', 0.86], [46, '#1ea6bc', 0.82], [120, '#15809e', 0.55], [240, '#14688a', 0.0]], 0.2, inSegment(f, id));
    if (id === 'bridge') { for (const side of [-1, 1]) farSide(f, side, (s, k) => 290 + 90 * fbm(s / 260, k * 2)); if (f.k % 2) moorings(f, 150, 250); }
    else if (id === 'quay' || id === 'gardens') { farSide(f, -1, () => 340); moorings(f, 18, id === 'quay' ? 60 : 90); }
    if (id === 'paddington') {
      for (const side of [-1, 1]) {
        let s = f.s0 + 0.2, v = ((f.k * 5 + (side > 0 ? 3 : 0)) % 6 + 6) % 6;
        while (s < f.s0 + 80 - 4) {
          const d = side * (f.half + 5.6);
          if (f.free(s + 2.6, d, 0.5)) f.put(`sy_terr${v % 6}`, s + 2.6, d, { face: 'road', y: f.roadY(s + 2.6) + 0.02 });
          s += 5.22; v++;
        }
        for (let q = f.s0 + 8; q < f.s0 + 80; q += 14) if (f.free(q, side * 22, 3)) f.put(`sy_terr${f.rnd() * 6 | 0}`, q, side * rr(f.rnd, 19, 24), { face: 'road', y: f.roadY(q) - 0.5 });
      }
    } else if (id === 'rocks') {
      for (const side of [-1, 1]) {
        for (const [off, dy] of [[5.4, 0.02], [20, -0.3], [36, -0.5]]) {
          let q = f.s0 + 0.6 + (off > 6 ? f.rnd() * 3 : 0);
          while (q < f.s0 + 80) {
            const i = f.rnd() * 5 | 0, w = ROCKS_W[i], d = side * (f.half + off + (off > 6 ? f.rnd() * 3 : 0));
            if (side > 0 && off > 30) break; // the sandstone rise takes over on the right
            if (f.free(q + w / 2, d, 1)) f.put(`sy_rock${off > 6 ? 'far' : ''}${i}`, q + w / 2, d, { face: 'road', y: f.roadY(q + w / 2) + dy, color: ['#ffffff', '#f2e6d4', '#e6d8c8'][f.rnd() * 3 | 0] });
            q += w + (off > 6 ? 2.2 : 0.4);
          }
        }
        if (side < 0 && f.k % 2 === 0) f.put(`sy_cbd${f.rnd() * 5 | 0}`, f.s0 + 30, -rr(f.rnd, 80, 130), { y: f.roadY(f.s0) - 2, scale: rr(f.rnd, 0.6, 0.85) });
      }
      // the sandstone the settlers cut through, rising behind on the inland side
      for (let q = f.s0 + 5; q < f.s0 + 80; q += 12) if (f.free(q, 36, 4)) f.put(`sy_crag${f.rnd() * 2 | 0}`, q, rr(f.rnd, 36, 44), { y: f.roadY(q) - 1, scale: [rr(f.rnd, 3, 5), rr(f.rnd, 4, 8), rr(f.rnd, 5, 7)], rot: f.heading(q) });
      every(f, 27, 13, (q) => { if (f.free(q, f.half + 2.2, 1)) f.put('sy_lamp', q, f.half + 1.0, { y: f.roadY(q) + 0.12 }); });
    } else if (id === 'quay' || id === 'gardens') {
      for (let s = f.s0 + 2; s < f.s0 + 80; s += 4) f.put('sy_seawall', s, -(f.half + (id === 'quay' ? 5.6 : 7.6)), { rot: Math.PI / 2 + f.heading(s), y: f.roadY(s) });
      every(f, 28, 10, (s) => f.put('sy_lamp', s, -(f.half + 4.6), { y: f.roadY(s) }));
      if (id === 'gardens') {
        for (let s = f.s0 + 2; s < f.s0 + 80; s += 4) if (f.free(s, f.half + 3.4, 0.3)) f.put('sy_fence', s, f.half + 3.0, { rot: Math.PI / 2 + f.heading(s), y: f.roadY(s) });
        // the city stands behind the park
        if (f.k % 3 === 0) f.put(`sy_cbd${f.rnd() * 5 | 0}`, f.s0 + 40, rr(f.rnd, 190, 260), { y: f.roadY(f.s0) - 2, rot: f.rnd() });
      }
      if (id === 'quay') for (let s = f.s0 + 14; s < f.s0 + 80; s += 27) {
        if (f.free(s, 22, 10)) f.put(`sy_cbd${f.rnd() * 5 | 0}`, s, rr(f.rnd, 34, 52), { rot: rr(f.rnd, -0.2, 0.2), y: f.roadY(s) });
        if (f.rnd() < 0.6 && f.free(s, 90, 10)) f.put(`sy_cbd${f.rnd() * 5 | 0}`, s + 9, rr(f.rnd, 75, 130), { rot: f.rnd(), y: f.roadY(s) - 2 });
        if (f.free(s, 10, 4)) f.put(`sy_rock${f.rnd() * 3 | 0}`, s - 6, f.half + 9, { face: 'road', y: f.roadY(s) + 0.02 });
      }
    } else if (id === 'bondi') {
      for (let s = f.s0 + 7; s < f.s0 + 80; s += 12) for (let row = 0; row < 3; row++) {
        const d = f.half + 17 + row * 17 + f.rnd() * 5, ss = s + row * 5;
        if (f.rnd() < 0.88 - row * 0.12 && f.free(ss, d, 6)) f.put(row === 2 && f.rnd() < 0.4 ? `sy_terr${f.rnd() * 6 | 0}` : `sy_flat${f.rnd() * 4 | 0}`, ss, d, { face: 'road', y: f.groundY(ss, d) - 0.2, color: ['#ffffff', '#f4ece0', '#e8f0f4'][f.rnd() * 3 | 0] });
      }
      every(f, 30, 15, (s) => f.put('sy_lamp', s, -(f.half + 3.6), { y: f.roadY(s) }));
    }
  };

  const events = {
    jacarandas: (f) => {
      // a whole stretch roofed in purple, petals on the footpath
      for (let i = 0; i < 5; i++) for (const side of [-1, 1]) f.put('sy_jacaranda', f.at + i * 16 + (side > 0 ? 8 : 0), side * (f.half + 1.8), { rot: f.rnd() * 6, scale: rr(f.rnd, 0.76, 0.94), y: f.roadY(f.at + i * 16) });
    },
    pub: (f, q) => { f.put('sy_rock1', f.at + 8, q.side * (f.half + 5), { face: 'road', y: f.roadY(f.at + 8) + 0.03 }); f.put('sy_umbrella', f.at + 2, q.side * (f.half + 2.2), {}); f.put('sy_umbrella', f.at + 14, q.side * (f.half + 2.2), {}); },
    bridge: (f) => {
      const edge = f.half + 2.3;
      f.build((b) => harbourArch(b, f, f.half, edge), f.at, 0, { y: f.roadY(f.at) });
      // the city on both shores, seen from the deck
      for (let i = 0; i < 26; i++) { const side = i % 2 ? 1 : -1; f.put(`sy_cbd${i % 5}`, f.at + rr(f.rnd, 120, 560), side * rr(f.rnd, 390, 560), { y: f.level + 6, rot: f.rnd(), scale: rr(f.rnd, 0.6, 1) }); }
    },
    opera: (f) => {
      const s = f.at + 190, d = -150;
      f.put('sy_opera', s, d, { y: f.level + 0.2, rot: -0.93 });
    },
    wharf: (f) => { for (let i = 0; i < 4; i++) f.put('sy_wharf', f.at + i * 20, -(f.half + 17), { rot: Math.PI / 2 + f.heading(f.at), y: f.level + 0.6 }); },
    skyline: (f) => {
      f.put('sy_sytower', f.at + 260, 170, { y: f.roadY(f.at) - 2 });
      for (let i = 0; i < 12; i++) f.put(`sy_cbd${i % 5}`, f.at + 40 + i * 34 + f.rnd() * 20, rr(f.rnd, 80, 210), { rot: f.rnd(), y: f.roadY(f.at) - 2 });
    },
    figs: (f, q) => { for (let i = 0; i < 7; i++) f.put('sy_fig', f.at + i * 12, q.side * (f.half + (q.side < 0 ? 4.6 : 7)) , { rot: f.rnd() * 6, scale: rr(f.rnd, 0.85, 1.15) }); },
    garden: (f) => {
      for (let i = 0; i < 160; i++) f.put('sy_flowers', f.at + rr(f.rnd, 0, 50), f.half + rr(f.rnd, 3, 11), { rot: f.rnd() * 6 });
      for (let i = 0; i < 8; i++) f.put(i % 2 ? 'sy_palm' : 'sy_frangi', f.at + i * 7, f.half + 13 + f.rnd() * 6, { rot: f.rnd() * 6 });
    },
    beach: (f) => {
      for (let i = 0; i < 2; i++) f.put('sy_lifetower', f.at + 14 + i * 60, -(f.half + 17), { rot: -Math.PI / 2 + f.heading(f.at), y: f.groundY(f.at + 14 + i * 60, -(f.half + 17)) });
      for (let i = 0; i < 6; i++) { const s = f.at + i * 14, d = -(f.half + 21 + (i % 2) * 4); f.put('sy_flag', s, d, { y: f.groundY(s, d) }); }
      for (let i = 0; i < 18; i++) { const s = f.at + rr(f.rnd, 0, 80), d = -(f.half + 10 + f.rnd() * 12); f.put('sy_umbrella', s, d, { rot: f.rnd() * 6, y: f.groundY(s, d) }); }
    },
    boards: (f, q) => { for (let i = 0; i < 3; i++) f.put('sy_boards', f.at + i * 6, q.side * (f.half + 5), { face: 'road' }); },
    pavilion: (f) => {
      f.put('sy_pavilion', f.at + 30, f.half + 14, { face: 'road', y: f.roadY(f.at + 30) });
      for (let i = 0; i < 6; i++) f.put('sy_norfolk', f.at + i * 14 - 5, f.half + 4.9, { rot: f.rnd() * 6, scale: rr(f.rnd, 0.7, 0.85) });
    },
    icebergs: (f) => {
      f.put('sy_pool', f.at + 40, -(f.half + 52), { rot: Math.PI / 2 - 0.5, y: f.level + 0.3 });
      for (let i = 0; i < 18; i++) f.put(`sy_crag${i % 2}`, f.at + rr(f.rnd, 30, 90), -rr(f.rnd, 42, 76), { y: f.level - 0.8, scale: rr(f.rnd, 3, 7), rot: f.rnd() * 6 });
    },
  };

  return {
    parts, populate, events,
    update: ({ t }) => { clock.value = t; },
    backdrop(b) {
      b.range({ r0: 1800, r1: 2600, na: 360, nr: 12, height: (x, z, th, t) => b.crest(t, x, z) * b.sunGap(th, 0.5) * Math.max(0, 26 + 46 * b.fbm(x / 500, z / 500)) },
        { rock: '#4a6a58', rock2: '#5a7460', veg: '#2e4a32', vegLine: 200, vegAmt: 1, haze: 0.55, bump: 0.5 }, -30);
    },
  };
}

const sySuburb = sides(flat({ drop: 0.2, rough: 0.2 }));
const syRocks = sides(flat({ drop: 0.2, rough: 0.2 }), hills({ amp: 4, from: 12, reach: 50, scale: 60, rise: 9 }));
const syHarbour = (s, a, ry, level, side) => {
  // the deck stands high over the water; far shores rise again
  const shore = 290 + 90 * fbm(s / 260, side * 2);
  return a < shore ? level - 7 : lerp(level - 7, level + 8 + 14 * fbm(s / 120, a / 100), smooth(shore, shore + 40, a));
};
const syBridge = sides(syHarbour);
const syQuayWater = (s, a, ry, level) => (a < 8.8 ? ry - 0.2 : a < 9.6 ? level - 2 : a < 330 ? level - 6 : lerp(level - 6, level + 10 + 10 * fbm(s / 130, a / 90), smooth(330, 380, a)));
const syQuay = sides(syQuayWater, flat({ drop: 0.15, rough: 0.2 }));
const syGarden = sides((s, a, ry, level) => (a < 11 ? ry - 0.2 : a < 12 ? level - 2 : a < 330 ? level - 6 : lerp(level - 6, level + 12, smooth(330, 390, a))), hills({ amp: 4, from: 14, reach: 70, scale: 70, rise: 5 }));
const syBondi = sides(openBeach(9, 36), hills({ amp: 6, from: 12, reach: 80, scale: 80, rise: 14 }));
const SY_GREEN = { verge: ['meadow', [0.66, 1.22, 0.5]], land: ['meadow', [0.66, 1.18, 0.5]], shore: ['soil', [0.9, 0.8, 0.66]] };

const SYDNEY = {
  id: 'au-sydney', country: 'Úc', name: 'Sydney', flag: '🇦🇺', continent: 'oceania',
  blurb: 'Nhà ban công sắt và hoa phượng tím, cầu Cảng, nhà hát Con Sò và bãi biển Bondi',
  leftHand: true, kind: ['city', 'coast'], season: 'spring',
  road: { lanes: 2, laneWidth: 3.3, shoulder: 0.4, surface: 'asphalt', markings: { centre: 'dashed-white', edge: 'white' }, bend: 0.14, height: (s) => 12 + 2.5 * Math.sin(s / 160) * (1 - smooth(1300, 1600, s)) + 18 * smooth(1500, 2100, s) - 24 * smooth(2900, 3400, s) + 1.5 * smooth(5200, 5600, s) },
  water: { level: 2, color: '#14586e', mix: 0.75, waves: 0.7 },
  times: { sunset: 5, day: 4, night: 2, dawn: 1 },
  weather: { clear: 7, overcast: 1.5, rain: 0.7, storm: 0.3 },
  air: { tint: '#b8d0e8', mix: 0.1, near: 300, far: 2000 },
  life: ['gulls'],
  traffic: { density: 0.55, mix: { sedan: 3, hatch: 2.5, suv: 3, pickup: 2, van: 1, bus: 1, moto: 0.6, bicycle: 0.7 } },
  people: { density: 0.55, dress: ['áo thun quần short', 'đồ công sở', 'đồ bơi và mũ rộng vành', 'đồng phục cứu hộ đỏ vàng'], activities: ['chạy bộ', 'lướt sóng', 'uống cà phê vỉa hè', 'dắt chó đi dạo', 'chèo ván', 'chờ phà'] },
  signs: { style: 'uk', name: 'Sydney', alt: 'NSW' },
  authentic: {
    jacarandas: 'Cuối xuân, phượng tím jacaranda nở kín các phố Paddington',
    birds: 'Vẹt mào sulphur-crested và hải âu là chim quen của Sydney',
    pub: 'Quán pub lâu đời hiên rộng ở The Rocks',
    bridge: 'Cầu Cảng Sydney: vòm thép khổng lồ và bốn trụ đá granite',
    opera: 'Nhà hát Con Sò trên mũi Bennelong',
    boats: 'Phà xanh vàng và thuyền buồm trên cảng Sydney',
    wharf: 'Các bến phà Circular Quay',
    skyline: 'Khu trung tâm với tháp Sydney mạ vàng',
    figs: 'Những cây đa Moreton Bay khổng lồ trong Vườn Bách Thảo',
    garden: 'Vườn Bách Thảo Hoàng Gia sát mép cảng',
    fireworks: 'Pháo hoa trên cảng Sydney',
    beach: 'Bãi Bondi với cờ đỏ vàng của đội cứu hộ',
    boards: 'Lướt sóng là nhịp sống ở Bondi',
    pavilion: 'Nhà Bondi Pavilion màu kem sau bãi cát, hàng thông Norfolk',
    icebergs: 'Hồ bơi nước biển trắng ở mũi nam Bondi',
    whales: 'Cá voi lưng gù di cư ngang bờ biển Sydney',
    paragliders: 'Dù lượn trên vách biển phía đông',
  },
  route: {
    length: 6600, limit: 50, blend: 100,
    segments: [
      { at: 0, id: 'paddington', name: 'Phố Paddington mùa phượng tím', people: { density: 0.5 }, terrain: sySuburb, pavement: 2.8, kerb: '#c8c0b0', ground: { land: ['paving', [0.96, 0.92, 0.88]], pave: ['paving', [1.02, 0.96, 0.9]] }, plants: [{ kind: 'sy_jacaranda', every: 34, d: [5.2, 5.5], scale: [0.64, 0.8] }, { kind: 'sy_petals', per100: 50, d: [3.6, 6] }] },
      { at: 1100, id: 'rocks', name: 'Khu cổ The Rocks', people: { density: 0.6 }, terrain: syRocks, pavement: 2.8, kerb: '#c8c0b0', ground: { land: ['paving', [0.8, 0.76, 0.72]], pave: ['paving', [1.04, 0.94, 0.8]] }, plants: [{ kind: 'sy_plane', every: 26, d: [5.2, 5.6], side: 'left' }] },
      { at: 2050, id: 'bridge', name: 'Qua cầu Cảng Sydney', terrain: syBridge, pavement: 1.6, kerb: '#c8c0b0', bridge: { rail: 'iron', color: '#8a9298', pier: 420 }, ground: { land: ['meadow', [0.62, 0.92, 0.5]], shore: ['meadow', [0.58, 0.82, 0.48]] }, plants: [] },
      { at: 3000, id: 'quay', name: 'Bến Circular Quay', people: { density: 0.75 }, terrain: syQuay, pavement: 3.4, kerb: '#c8c0b0', ground: { land: ['paving', [1.02, 0.94, 0.84]], pave: ['paving', [1.08, 0.98, 0.86]], shore: ['soil', [0.8, 0.74, 0.62]] }, plants: [{ kind: 'sy_palm', every: 21, d: [7.6, 8], side: 'right' }] },
      { at: 4150, id: 'gardens', name: 'Vườn Bách Thảo Hoàng Gia', terrain: syGarden, pavement: 2.4, kerb: '#c8c0b0', ground: SY_GREEN, plants: [
        { kind: 'sy_fig', per100: 7, d: [14, 100], side: 'right' }, { kind: 'sy_gum', per100: 6, d: [12, 160], side: 'right' }, { kind: 'sy_palm', per100: 3.5, d: [9, 30], side: 'right' }, { kind: 'sy_frangi', per100: 4, d: [8, 24], side: 'right' }, { kind: 'sy_lawn', per100: 300, d: [8, 30], side: 'right' }, { kind: 'sy_shrub', per100: 16, d: [10, 60], side: 'right' }, { kind: 'sy_flowers', per100: 70, d: [7.4, 9.5], side: 'right' }, { kind: 'sy_plane', per100: 1.6, d: [30, 90], side: 'right' },
      ] },
      { at: 5200, id: 'bondi', name: 'Bãi biển Bondi', people: { density: 0.65 }, terrain: syBondi, pavement: 2.6, kerb: '#d0c8b8', ground: { verge: ['meadow', [1.0, 1.16, 0.72]], land: ['meadow', [1.05, 1.14, 0.74]], shore: ['sand', [1.38, 1.26, 1.04]], at: (s, d) => (d < -9.4 - 0.8 * Math.sin(s / 31) ? ['sand', [1.58, 1.45, 1.16]] : null) }, plants: [
        { kind: 'sy_norfolk', every: 19, d: [7.4, 7.8], side: 'right', scale: [0.75, 0.95] }, { kind: 'sy_dune', per100: 40, d: [7, 10], side: 'left' }, { kind: 'sy_shrub', per100: 7, d: [12, 80], side: 'right' }, { kind: 'sy_gum', per100: 2, d: [30, 120], side: 'right' },
      ] },
    ],
    events: [
      { at: 120, span: 70, kind: 'jacarandas', name: 'Đường hầm hoa phượng tím', clear: [-6.4, 6.4] },
      { at: 370, span: 30, kind: 'birds', name: 'Đàn vẹt mào trắng', params: { species: 'cockatoo', d: 12, count: 14 } },
      { at: 560, span: 70, kind: 'jacarandas', name: 'Phố tím Oxford', clear: [-6.4, 6.4] },
      { at: 850, span: 30, kind: 'birds', name: 'Vẹt mào bay về tổ', params: { species: 'cockatoo', d: -12, count: 16 } },
      { at: 1180, span: 20, kind: 'pub', name: 'Quán pub ở The Rocks', params: { side: 1 }, clear: [4, 16] },
      { at: 1420, span: 20, kind: 'pub', name: 'Góc phố đá sa thạch', params: { side: -1 }, clear: [-16, -4] },
      { at: 1650, span: 30, kind: 'birds', name: 'Hải âu từ bến cảng', params: { species: 'gull', d: -14, count: 14 } },
      { at: 1870, span: 40, kind: 'boats', name: 'Thuyền buồm dưới chân cầu', params: { type: 'sail', d: -170, count: 6, spread: 240 } },
      { at: 2080, span: 30, kind: 'birds', name: 'Hải âu trên nhịp dẫn', params: { species: 'gull', d: 24, count: 8 } },
      { at: 2300, span: 40, kind: 'boats', name: 'Phà rẽ sóng dưới nhịp cầu', params: { type: 'ferry', d: 100, count: 2, spread: 160 } },
      { at: 2520, span: 440, kind: 'bridge', name: 'Vòm thép cầu Cảng', lead: 1000, trail: 700, clear: [-10, 10] },
      { at: 2640, span: 60, kind: 'boats', name: 'Phà xanh vàng qua cảng', params: { type: 'ferry', d: -120, count: 3, spread: 220 } },
      { at: 2860, span: 30, kind: 'boats', name: 'Buồm trắng trên cảng', params: { type: 'sail', d: 130, count: 7, spread: 240 } },
      { at: 3090, span: 40, kind: 'opera', name: 'Nhà hát Con Sò', lead: 1100, trail: 700, clear: [-30, -6] },
      { at: 3300, span: 70, kind: 'wharf', name: 'Bến phà Circular Quay', clear: [-40, -6] },
      { at: 3480, span: 40, kind: 'boats', name: 'Phà cập bến', params: { type: 'ferry', d: -55, count: 2, spread: 90 } },
      { at: 3560, span: 60, kind: 'skyline', name: 'Tháp Sydney và trung tâm', lead: 700, trail: 500, clear: [50, 220] },
      { at: 3720, span: 30, kind: 'fireworks', name: 'Pháo hoa trên cảng', params: { d: -150, count: 3 } },
      { at: 3940, span: 30, kind: 'birds', name: 'Vẹt mào trắng ven cảng', params: { species: 'cockatoo', d: -14, count: 14 } },
      { at: 4200, span: 80, kind: 'figs', name: 'Hàng đa Moreton Bay', params: { side: 1 }, clear: [4, 14] },
      { at: 4420, span: 50, kind: 'garden', name: 'Vườn hoa bên cảng', clear: [4, 22] },
      { at: 4640, span: 40, kind: 'boats', name: 'Du thuyền ngoài vịnh', params: { type: 'sail', d: -90, count: 6, spread: 180 } },
      { at: 4860, span: 80, kind: 'figs', name: 'Đa cổ thụ toả bóng', params: { side: -1 }, clear: [-10, -4] },
      { at: 5080, span: 30, kind: 'birds', name: 'Đàn cò quăm trắng', params: { species: 'ibis', d: 16, count: 10 } },
      { at: 5300, span: 90, kind: 'beach', name: 'Bãi Bondi', clear: [-46, -8] },
      { at: 5520, span: 70, kind: 'pavilion', name: 'Bondi Pavilion', clear: [4, 30] },
      { at: 5720, span: 30, kind: 'boards', name: 'Giá ván lướt', params: { side: -1 }, clear: [-9, -4] },
      { at: 5910, span: 40, kind: 'whales', name: 'Cá voi lưng gù ngoài khơi', params: { d: -140, count: 2 } },
      { at: 6100, span: 90, kind: 'beach', name: 'Cát vàng và sóng', clear: [-46, -8] },
      { at: 6300, span: 60, kind: 'icebergs', name: 'Hồ bơi bên mũi đá', lead: 900, clear: [-80, -20] },
      { at: 6500, span: 30, kind: 'paragliders', name: 'Dù lượn đầu vách', params: { count: 4, d: -60 } },
    ],
  },
  init: sydneyInit,
};

/* ################################ NEW ZEALAND, SOUTH ISLAND: Canterbury, Tekapo, Aoraki, Lindis, Wakatipu, Milford ################################ */
function woolshed(b) {
  // the shearing shed: long, corrugated iron, rusty red roof, ramp and holding pens
  b.box(-11, -0.5, -5, 11, 0.9, 5, 'wood#5a4a38');
  b.facade({ x0: -11, x1: 11, y0: 0.9, z: 5, floors: 1, fh: 3.2, bays: 7, wall: 'metal#b0b8b8', win: 'window', ww: 0.34, wh: 0.34, frame: 'wood#e8e4d8', door: 2, doorFill: 'door#7a3a2a', cornice: false });
  for (let x = -10.8; x < 11; x += 0.3) b.box(x, 0.9, 5.0, x + 0.07, 4.1, 5.03, 'metal#9aa4a6');
  b.box(-11, 0.9, -5, 11, 4.1, 4.98, 'metal#a8b0b0');
  b.gable(0, 4.1, 0, 22, 10, 2.8, 'metal#9a4a34', { wall: 'metal#a8b0b0', over: 0.4 });
  for (let x = -10.5; x < 11; x += 0.9) { b.beam(V(x, 4.16, 5.42), V(x, 6.96, 0.02), 0.06, 'metal#8a3a26'); }
  for (let x = -16; x <= -11.4; x += 1.5) for (const z of [-4, 0, 4]) b.box(x, 0, z, x + 0.14, 1.15, z + 0.14, 'wood#8a7458');
  for (const z of [-4, 0, 4]) for (const y of [0.45, 0.75, 1.05]) b.box(-16, y, z + 0.03, -11.2, y + 0.09, z + 0.1, 'wood#9a8468');
}
function homestead(b) {
  // a white weatherboard farmhouse with a wrapping veranda and a red roof
  const w = 13, d = 8, wall = 'wood#f4f2ea';
  b.facade({ x0: -w / 2, x1: w / 2, y0: 0.4, z: d / 2, floors: 1, fh: 3.1, bays: 5, wall, win: 'window', ww: 0.44, wh: 0.58, frame: 'wood#3a6a58', door: 2, doorFill: 'door#8a2a22', cornice: false });
  b.box(-w / 2, -0.3, -d / 2, w / 2, 3.5, d / 2 - 0.02, wall);
  for (let y = 0.6; y < 3.4; y += 0.22) b.box(-w / 2 - 0.02, y, -d / 2 - 0.02, -w / 2, y + 0.03, d / 2, 'paint#c8c6bc');
  b.hip(0, 3.5, 0, w, d, 2.6, 'metal#a83a2c', { over: 0.35 });
  b.quad(V(-w / 2 - 1.6, 2.65, d / 2 + 2.0), V(w / 2 + 1.6, 2.65, d / 2 + 2.0), V(w / 2 + 0.2, 3.35, d / 2), V(-w / 2 - 0.2, 3.35, d / 2), 'metal#b8443a', { double: true });
  b.box(-w / 2 - 1.6, -0.3, d / 2, w / 2 + 1.6, 0.4, d / 2 + 2.0, 'wood#9a8468');
  for (let x = -w / 2 - 1.4; x <= w / 2 + 1.4; x += 3.1) b.box(x, 0.4, d / 2 + 1.82, x + 0.12, 2.65, d / 2 + 1.94, 'wood#f4f2ea');
  b.box(2.6, 4.4, -1.4, 3.3, 7, -0.7, 'brick#a85a44');
}
function church(b) {
  // the little stone church on the lake shore: rough river stones, a steep roof running away from the
  // gable end, a porch on one side, a bell-cote at the far end
  const stone = 'rubble#b4aa98', quoin = 'stone#d8d0bc', roof = 'darktile#7a6a5a';
  b.box(-4, -1, -8, 4, 3.6, 4, stone);
  b.at(0, 0, -2, Math.PI / 2, () => b.gable(0, 3.6, 0, 12, 8, 4.6, roof, { wall: stone, over: 0.35 }));
  // verge stones up both slopes of each end, and the stone cross
  for (const z of [4.1, -8.1]) for (const s of [-1, 1]) b.beam(V(s * 4.35, 3.35, z), V(0, 8.32, z), 0.22, quoin);
  b.box(-0.09, 8.2, 4.02, 0.09, 9.3, 4.18, quoin); b.box(-0.4, 8.75, 4.02, 0.4, 8.95, 4.18, quoin);
  // the porch with its own little roof
  b.box(3.9, -1, 0, 6.2, 2.5, 3, stone);
  b.gable(5.15, 2.5, 1.5, 2.4, 3, 1.7, roof, { wall: stone, over: 0.25 });
  b.opening(4.55, 0.02, 5.75, 2.1, 3.22, 'door#5a3a22', { wall: quoin, frame: quoin, depth: 0.2 });
  b.box(4.3, -0.4, 3.0, 6.0, 0.02, 3.9, 'stone#a89c88');
  // three tall lancets looking over the lake, two more down each side
  for (const [x, h] of [[-1.7, 2.1], [0, 2.9], [1.7, 2.1]]) b.opening(x - 0.42, 1.2, x + 0.42, 1.2 + h, 4.2, 'archwindow', { wall: quoin, frame: quoin, depth: 0.18 });
  for (const s of [-1, 1]) for (const z of s > 0 ? [-6, -3] : [-6, -3, 1]) b.at(s * 4, 0, z, s * Math.PI / 2, () => b.opening(-0.4, 1.1, 0.4, 2.9, 0.2, 'archwindow', { wall: quoin, frame: quoin, depth: 0.18 }));
  // bell-cote
  for (const x of [-0.75, 0.53]) b.box(x, 6.6, -8.3, x + 0.22, 9.3, -8.0, quoin);
  b.gable(0, 9.3, -8.15, 1.8, 0.5, 0.8, roof, { wall: stone, over: 0.12 });
  b.lathe(0, 8.1, -8.15, [[0.32, 0], [0.26, 0.15], [0.16, 0.45], [0.03, 0.56]], 'metal#8a6a2c', { seg: 10 });
  // buttresses, stepped, and the dressed corner stones
  for (const z of [-4.5, -1.5]) for (const s of [-1, 1]) {
    prism(b, [[z - 0.3, -1], [z + 0.3, -1], [z + 0.3, 1.6], [z - 0.3, 1.6]], s * 4 + (s > 0 ? 0 : -0.65), s * 4 + (s > 0 ? 0.65 : 0), stone);
    prism(b, [[z - 0.28, 1.6], [z + 0.28, 1.6], [z + 0.28, 2.7], [z - 0.28, 2.7]], s * 4 + (s > 0 ? 0 : -0.35), s * 4 + (s > 0 ? 0.35 : 0), stone);
  }
  for (let y = 0; y < 3.4; y += 0.5) for (const x of [-4.02, 3.62]) for (const z of [3.6 + (y % 1) * 0.3, -8.03]) b.box(x, y, z, x + 0.4, y + 0.42, z + 0.43, quoin);
}
function collieStatue(b) {
  // the bronze working collie standing alert on its cairn of fitted lake stones
  const r = rng(9), base = new THREE.IcosahedronGeometry(1, 0);
  b.lathe(0, -0.3, 0, [[1.12, 0], [0.98, 0.6], [0.82, 1.2], [0.72, 1.75]], 'rubble#6a645a', { seg: 14 });
  for (let row = 0; row < 6; row++) {
    const y = 0.08 + row * 0.27, R = 1.08 - row * 0.068, n = Math.round(R * 14);
    for (let i = 0; i < n; i++) {
      const a = ((i + (row % 2) * 0.5) / n) * TAU + rr(r, -0.05, 0.05);
      const m = new THREE.Matrix4().compose(V(Math.sin(a) * R, y + rr(r, -0.03, 0.03), Math.cos(a) * R), new THREE.Quaternion().setFromEuler(new THREE.Euler(rr(r, -0.2, 0.2), a, rr(r, -0.15, 0.15))), V(rr(r, 0.23, 0.3), rr(r, 0.15, 0.2), rr(r, 0.17, 0.23)));
      const g = base.clone().applyMatrix4(m);
      g.computeVertexNormals();
      b.mesh(g, pick(r, ['rubble#9a9488', 'rubble#857f74', 'rubble#aca69a', 'rubble#928878']));
      g.dispose();
    }
  }
  base.dispose();
  b.cyl(0, 1.55, 0, 0.82, 0.78, 0.16, 'stone#a49c8e', { seg: 16 });
  const c = '#6a5030', prims = [
    { a: [0, 0.47, -0.26], b: [0, 0.49, 0.14], r: [0.125, 0.155], sx: 0.82, k: 0.09, c },
    { a: [0, 0.47, 0.19], r: [0.165], sx: 0.82, k: 0.07, c },
    { a: [0, 0.54, 0.22], b: [0, 0.73, 0.37], r: [0.115, 0.07], sx: 0.85, k: 0.05, c },
    { a: [0, 0.8, 0.42], r: [0.083], sx: 0.95, k: 0.03, c },
    { a: [0, 0.775, 0.47], b: [0, 0.745, 0.6], r: [0.048, 0.03], k: 0.02, c },
    { a: [0, 0.45, -0.38], b: [0, 0.29, -0.52], r: [0.055, 0.05], k: 0.03, c }, { a: [0, 0.29, -0.52], b: [0, 0.25, -0.68], r: [0.05, 0.025], k: 0.02, c },
  ];
  for (const s of [-1, 1]) prims.push(
    { a: [s * 0.048, 0.86, 0.4], b: [s * 0.085, 0.96, 0.39], r: [0.03, 0.008], k: 0.012, c },
    { a: [s * 0.085, 0.45, 0.2], b: [s * 0.09, 0.25, 0.22], r: [0.06, 0.035], k: 0.03, c }, { a: [s * 0.09, 0.25, 0.22], b: [s * 0.09, 0.04, 0.24], r: [0.033, 0.028], k: 0.015, c }, { a: [s * 0.09, 0.03, 0.24], b: [s * 0.09, 0.028, 0.29], r: [0.032, 0.028], k: 0.012, c },
    { a: [s * 0.085, 0.47, -0.25], b: [s * 0.11, 0.29, -0.17], r: [0.085, 0.045], k: 0.04, c }, { a: [s * 0.11, 0.29, -0.17], b: [s * 0.1, 0.14, -0.3], r: [0.038, 0.03], k: 0.015, c }, { a: [s * 0.1, 0.14, -0.3], b: [s * 0.1, 0.035, -0.27], r: [0.03, 0.028], k: 0.012, c },
  );
  const dog = beast(prims, [], 0.022);
  dog.scale(1.35, 1.35, 1.35).translate(0, 1.71, 0);
  b.mesh(dog, 'metal#6a4c28');
  dog.dispose();
  b.box(-0.3, 0.75, 1.02, 0.3, 1.2, 1.08, 'metal#4a3a1c');
}
function lupin(b, v, far) {
  // Russell lupins: fingered leaves below, tall spikes of flower above
  const r = rng(60 + v);
  const hues = [['#7a3ac8', '#5a2aa8', '#9a5ae0'], ['#e8559a', '#c8347a', '#f48ac0'], ['#4a5ad8', '#6a3ac0', '#8a9af0']][v];
  if (far) {
    for (let k = 0; k < 6; k++) {
      const a = r() * TAU, q = r() * 0.45, x = Math.cos(a) * q, z = Math.sin(a) * q, h = 0.6 + r() * 0.5;
      b.blade(V(x - 0.07, h * 0.45, z), V(x + 0.07, h * 0.45, z), V(x, h, z), `paint${hues[k % 3]}`);
      b.blade(V(x - 0.16, 0, z + 0.05), V(x + 0.16, 0, z - 0.05), V(x, h * 0.5, z), 'paint#4a7a32');
    }
    return;
  }
  for (let i = 0; i < 12; i++) {
    const a = r() * TAU, k = r() * 0.55, c = V(Math.cos(a) * k, 0.1 + r() * 0.28, Math.sin(a) * k);
    for (let j = 0; j < 6; j++) { const q = (j / 6) * TAU + i; b.blade(c.clone().add(V(Math.cos(q + 1.4) * 0.035, 0, Math.sin(q + 1.4) * 0.035)), c.clone().add(V(Math.cos(q - 1.4) * 0.035, 0, Math.sin(q - 1.4) * 0.035)), c.clone().add(V(Math.cos(q) * 0.21, 0.03, Math.sin(q) * 0.21)), j % 2 ? 'paint#4a7a32' : 'paint#5a8a3a'); }
  }
  for (let s = 0; s < 8; s++) {
    const a = r() * TAU, k = r() * 0.48, x = Math.cos(a) * k, z = Math.sin(a) * k, h = 0.55 + r() * 0.55, lean = V(x * 0.18, 0, z * 0.18);
    b.blade(V(x - 0.012, 0, z), V(x + 0.012, 0, z), V(x + lean.x, h, z + lean.z), 'paint#5a7a3a');
    const own = hues[(r() * 3) | 0];
    for (let t = 0; t < 7; t++) {
      const u = t / 7, y = h * (0.45 + u * 0.55), R = 0.072 * (1 - u * 0.7);
      for (let j = 0; j < 3; j++) {
        const q = (j / 3) * TAU + t * 1.1, p = V(x + lean.x * (y / h) + Math.cos(q) * R, y, z + lean.z * (y / h) + Math.sin(q) * R);
        const side = V(-Math.sin(q) * R * 0.75, 0, Math.cos(q) * R * 0.75);
        b.blade(p.clone().sub(side), p.clone().add(side), p.clone().add(V(Math.cos(q) * R * 0.3, 0.085, Math.sin(q) * R * 0.3)), `paint${u > 0.8 ? '#e8e0f0' : own}`);
      }
    }
  }
}
function fence(b) {
  // a high-country farm fence: weathered posts and wires, one 8 m length
  for (let x = -4; x < 4; x += 2) b.box(x - 0.06, -0.3, -0.06, x + 0.06, 1.08, 0.06, x === -4 ? 'wood#7a6a52' : 'wood#9a8a70');
  for (const y of [0.25, 0.48, 0.7, 0.92]) b.box(-4, y, -0.006, 4, y + 0.012, 0.006, 'metal#8a8c8c');
}
function steamer(b) {
  // the old coal steamer of Lake Wakatipu: black hull, white upper works, red funnel
  b.hull(0, -0.8, 0, 48, 7.4, 3.0, 'paint#17181c', { sheer: 0.7, rim: 'paint#a82a1c', deck: 'wood#a88860' });
  b.facade({ x0: -15, x1: 13, y0: 2.2, z: 3.0, floors: 1, fh: 2.5, bays: 16, wall: 'paint#f2eee2', win: 'window', ww: 0.6, wh: 0.55, frame: 'wood#8a5a32', cornice: false });
  b.at(0, 0, 0, Math.PI, () => b.facade({ x0: -13, x1: 15, y0: 2.2, z: 3.0, floors: 1, fh: 2.5, bays: 16, wall: 'paint#f2eee2', win: 'window', ww: 0.6, wh: 0.55, frame: 'wood#8a5a32', cornice: false }));
  for (const x of [-15, 13]) b.quad(V(x, 2.2, x > 0 ? 3 : -3), V(x, 2.2, x > 0 ? -3 : 3), V(x, 4.7, x > 0 ? -3 : 3), V(x, 4.7, x > 0 ? 3 : -3), 'paint#f2eee2');
  b.box(-18, 4.7, -3.6, 16, 4.86, 3.6, 'paint#e8e0c8', { bottom: true });
  for (const s of [-1, 1]) b.railing(V(-17.6, 4.86, s * 3.45), V(15.6, 4.86, s * 3.45), 1.0, 'paint#f2eee2', { gap: 1.1 });
  b.box(7, 4.86, -1.8, 12, 7.2, 1.8, 'wood#8a5a32');
  for (let x = 7.4; x < 11.8; x += 1.1) b.box(x, 5.8, -1.82, x + 0.8, 6.8, 1.82, 'window');
  b.box(6.6, 7.2, -2.1, 12.4, 7.36, 2.1, 'paint#f2eee2', { bottom: true });
  b.cyl(-2, 4.86, 0, 1.15, 1.05, 6.6, 'paint#b8261a', { seg: 18 });
  b.cyl(-2, 10.6, 0, 1.09, 1.09, 0.9, 'paint#17181c', { seg: 18 });
  for (const x of [-20, 18]) b.cyl(x, 2.0, 0, 0.14, 0.07, 9, 'wood#7a5a38', { seg: 7 });
}
function kawarauBridge(b) {
  // the old suspension bridge over the gorge: two stone towers, chains, a timber deck (runs along x)
  const stone = 'stone#c8b89a';
  for (const x of [-22, 22]) {
    for (const z of [-2.4, 2.4]) b.box(x - 1.1, -16, z - 0.8, x + 1.1, 9, z + 0.8, stone);
    b.box(x - 1.2, 6.2, -3.3, x + 1.2, 7.6, 3.3, stone);
    b.box(x - 1.35, 9, -3.4, x + 1.35, 9.6, 3.4, stone);
  }
  b.box(-34, -0.35, -1.9, 34, 0, 1.9, 'wood#8a7050', { bottom: true });
  for (const z of [-1.95, 1.95]) {
    b.railing(V(-34, 0, z), V(34, 0, z), 1.1, 'wood#6a5238', { gap: 1.2 });
    let prev = null;
    for (let i = 0; i <= 22; i++) {
      const u = i / 22, x = -22 + u * 44, y = 1.0 + 8.4 * (2 * u - 1) ** 2, p = V(x, y, z * 1.12);
      if (prev) b.beam(prev, p, 0.16, 'metal#2a2c2e');
      b.beam(p, V(x, 0, z), 0.05, 'metal#2a2c2e');
      prev = p;
    }
    for (const s of [-1, 1]) b.beam(V(s * 22, 9.4, z * 1.12), V(s * 34, 0, z * 1.12), 0.16, 'metal#2a2c2e');
  }
  b.box(4, 0, -1.9, 6.6, 0.12, 1.9, 'paint#d8a81c');
}
function lodge(b, v, rnd) {
  // the lake town: schist stone, cedar and painted weatherboard, steep iron roofs, big windows to the view
  const k = v % 5;
  const w = [10, 8.5, 12, 9, 11][k], d = [8, 7, 8, 9, 7][k], h = [6, 3.4, 6.2, 5.8, 3.6][k], two = h > 5;
  const wall = tinted(['rubble#a89a88', 'wood#b8845a', 'wood#e8e2d2', 'wood#7a5a44', 'plaster#d8d4cc'][k]);
  const stone = 'rubble#94887a', trim = k === 2 ? 'wood#3a4a52' : 'wood#e8e4d8';
  const roof = ['metal#4a5058', 'metal#3a5248', 'metal#8a3a2a', 'metal#3a3c40', 'metal#66747c'][k];
  const fh = two ? h / 2 : h;
  b.box(-w / 2 - 0.3, -2.5, -d / 2 - 0.3, w / 2 + 0.3, 0.05, d / 2 + 0.3, stone);
  b.facade({ x0: -w / 2, x1: w / 2, y0: 0, z: d / 2, floors: two ? 2 : 1, fh, bays: Math.round(w / 2.8), wall, win: 'window', ww: 0.66, wh: 0.68, frame: trim, door: 1, doorFill: 'door#5a3a24', cornice: false });
  for (const s of [-1, 1]) b.at(s * w / 2, 0, 0, s * Math.PI / 2, () => b.facade({ x0: -d / 2, x1: d / 2, y0: 0, z: 0, floors: two ? 2 : 1, fh, bays: 3, wall: s > 0 && k % 2 ? stone : wall, win: 'window', ww: 0.42, wh: 0.52, frame: trim, cornice: false }));
  b.quad(V(w / 2, 0, -d / 2), V(-w / 2, 0, -d / 2), V(-w / 2, h, -d / 2), V(w / 2, h, -d / 2), wall);
  const rise = [2.9, 2.2, 3.2, 2.6, 2.0][k];
  if (k === 3) { // the roof turned so the glazed gable looks out over the lake
    b.at(0, 0, 0, Math.PI / 2, () => b.gable(0, h, 0, d, w, rise, roof, { wall, over: 0.7 }));
    b.tri(V(-w * 0.3, h + 0.15, d / 2 + 0.03), V(w * 0.3, h + 0.15, d / 2 + 0.03), V(0, h + rise * 0.72, d / 2 + 0.03), { l: 'glass', c: '#5a7a8a', glow: 0.5, glowColor: '#ffd090' });
    for (const x of [-w * 0.1, w * 0.1]) b.beam(V(x, h + 0.15, d / 2 + 0.06), V(x, h + rise * 0.5, d / 2 + 0.06), 0.07, trim);
  } else b.gable(0, h, 0, w, d, rise, roof, { wall, over: 0.7 });
  // a deck or balcony across the front
  const y = two ? fh : 0.35;
  b.box(-w / 2 - 0.2, y - 0.16, d / 2, w / 2 + 0.2, y, d / 2 + 1.5, 'wood#8a6a48', { bottom: true });
  b.quad(V(-w / 2, y + 0.05, d / 2 + 1.45), V(w / 2, y + 0.05, d / 2 + 1.45), V(w / 2, y + 0.95, d / 2 + 1.45), V(-w / 2, y + 0.95, d / 2 + 1.45), { l: 'glass', c: '#b8d0d8' }, { double: true });
  b.box(-w / 2 - 0.05, y + 0.95, d / 2 + 1.41, w / 2 + 0.05, y + 1.02, d / 2 + 1.49, 'metal#3a3e42');
  if (two) for (const x of [-w / 2 + 0.2, 0, w / 2 - 0.2]) b.cyl(x, 0, d / 2 + 1.35, 0.08, 0.08, fh - 0.16, 'wood#6a4a32', { seg: 6 });
  // chimney of the same schist as the footings, and shrubs against the wall
  if (rnd() < 0.8) { const x = rnd() < 0.5 ? -w / 2 - 0.45 : w / 2 - 0.25; b.box(x, -0.5, -1.4, x + 0.7, h + rise + 0.5, -0.5, stone); b.box(x - 0.06, h + rise + 0.5, -1.46, x + 0.76, h + rise + 0.66, -0.44, 'concrete#6a665e'); }
  for (let i = 0; i < 7; i++) { const x = rr(rnd, -w / 2, w / 2), r = rr(rnd, 0.3, 0.6); b.lathe(x, -0.1, d / 2 + 1.9, [[r * 0.5, 0], [r, r * 0.7], [r * 0.75, r * 1.3], [0.04, r * 1.6]], pick(rnd, ['leaf#3e6a34', 'leaf#5a7a38', 'leaf#2e5430', 'leaf#8a5a3a']), { seg: 6, flat: true }); }
}
function homerSign(b) {
  b.box(-0.08, 0, -0.08, 0.08, 1.7, 0.08, 'wood#5a4632');
  b.box(-1.5, 1.3, -0.05, 1.5, 2.2, 0.05, 'paint#2a5a3a');
}

async function newzealandInit(assets, kit) {
  const P = partsFor(kit, 'nz'), parts = P.parts;
  const mats = { stand: coat('nzstand') };
  const board = boardMaker(kit);
  P.add('woolshed', (b) => woolshed(b));
  P.add('homestead', (b) => homestead(b));
  P.add('church', (b) => church(b));
  P.add('collie', (b) => collieStatue(b));
  await kit.breathe();
  for (let v = 0; v < 3; v++) { P.lod(`lupin${v}`, (b, far) => lupin(b, v, far), { castShadow: false }); await kit.breathe(); }
  P.add('fence', (b) => fence(b), { castShadow: false });
  P.add('steamer', (b) => steamer(b));
  P.add('bridge', (b) => kawarauBridge(b));
  for (let v = 0; v < 5; v++) { P.add(`lodge${v}`, (b) => lodge(b, v, kit.rng(401 + v))); await kit.breathe(); }
  const lindis = board(['LINDIS PASS', 'Ōmarama · Tarras'], { w: 3, h: 0.9, bg: '#2a5a3a', fg: '#f4f0e0', lit: 0.2 });
  P.add('lindis', (b) => { homerSign(b); b.sign(lindis, 0, 1.75, 0.07, { width: 2.9 }); });
  await kit.breathe();

  const schist = rockMat({ key: 'schist', bed: 0.6, bedScale: 1.4, grain: 0.7, streak: 0.2, lichen: 0.5, scale: 2 });
  const wet = rockMat({ key: 'fiord', bed: 0.15, grain: 0.7, streak: 0.5, streakScale: [0.9, 0.06, 0.9], lichen: 0.55, scale: 2.4 });
  for (let i = 0; i < 2; i++) {
    P.mesh(`schist${i}`, boulder(161 + i, 1.1, 0.8, 1, { colour: ['#968a78', '#a89880'][i], facets: 0.65, rough: 0.17 }), schist);
    P.mesh(`wetrock${i}`, boulder(171 + i, 1, 1.1, 1, { colour: ['#6a726c', '#5e6660'][i], facets: 0.8, rough: 0.26, mesh: 14 }), wet);
  }

  P.forest('shelter', { species: 'cypress', h: 9, w: 2.6, tint: '#7a986a' });
  P.forest('poplar', { species: 'poplar', h: 15, tint: '#c0d888' });
  P.forest('willow', { species: 'willow', h: 7 });
  P.forest('beech', { species: 'broad', h: 12, w: 0.9, tint: '#5a7a48' });
  P.forest('beech2', { species: 'fir', h: 13, w: 1.1, tint: '#6a8a58' });
  P.forest('fern', { species: 'treefern', h: 4.5 });
  P.forest('matagouri', { species: 'bush', h: 1.1, tint: '#98a070' });
  P.forest('pine', { species: 'fir', h: 8, tint: '#90ac80' });
  P.tuft('tussock', { clump: 'tussock', h: 0.75, w: 1.1, tint: '#e8c470' });
  P.tuft('tussock2', { clump: 'tussock', h: 0.5, tint: '#d8b868' });
  P.tuft('pasture', { clump: 'grass_a', h: 0.3, w: 1.1, tint: '#b8e070' });
  P.tuft('buttercup', { clump: 'yellow', h: 0.3, tint: '#ffe030' });
  P.tuft('daisy', { clump: 'daisy', h: 0.3, tint: '#ffffff' });

  const milk = kit.own(sheetMaterial());
  const glacial = (f, from) => waterSheet(f, milk, (s) => from + 4 * fbm(s / 70, -1),
    [[-1.5, '#8fe0e0', 0.0], [1, '#6fd6dc', 0.66], [30, '#34bcd0', 0.8], [140, '#1ea6c6', 0.78], [360, '#2490bc', 0.6], [505, '#2a80b0', 0.0]], 0.34);
  const fences = (f, d) => { for (let s = f.s0 + 4; s < f.s0 + 80; s += 8) if (f.free(s, d, 0.5)) f.put('nz_fence', s, d, { rot: Math.PI / 2 + f.heading(s), y: f.groundY(s, d) }); };
  const scatter = (f, name, n, d0, d1, s0, s1, side = 0) => { for (let i = 0; i < n; i++) { const s = f.s0 + f.rnd() * 80, d = (side || (f.rnd() < 0.5 ? -1 : 1)) * rr(f.rnd, d0, d1); if (f.free(s, d, 2)) f.put(name, s, d, { y: f.groundY(s, d) - 0.25, scale: rr(f.rnd, s0, s1), rot: f.rnd() * 6 }); } };
  const populate = (f) => {
    const id = f.segmentAt(f.s0 + 40).id;
    if (id === 'canterbury') {
      for (const side of [-1, 1]) fences(f, side * (f.half + 3));
      // the tall clipped shelter belts that stripe the plains
      if (f.k % 3 === 1) for (let d = 14; d < 120; d += 2.1) { const side = f.k % 2 ? 1 : -1; if (f.free(f.s0 + 40, side * d, 2)) f.put(f.rnd() < 0.75 ? 'nz_shelter' : 'nz_pine', f.s0 + 40 + rr(f.rnd, -0.8, 0.8), side * d, { scale: [1.15, rr(f.rnd, 0.82, 1.18), 1.15], rot: f.rnd() * 6 }); }
    } else if (id === 'tekapo') {
      glacial(f, 24 + 12);
      fences(f, f.half + 3);
      scatter(f, 'nz_schist0', 4, 16, 50, 0.3, 1.4, -1);
    } else if (id === 'pukaki') {
      glacial(f, 13 + 8);
      fences(f, f.half + 3);
      scatter(f, 'nz_schist1', 5, 8, 40, 0.3, 1.6);
    } else if (id === 'lindis') {
      for (const side of [-1, 1]) fences(f, side * (f.half + 3.2));
      scatter(f, 'nz_schist0', 7, 8, 70, 0.4, 2.6);
      every(f, 40, 5, (s) => f.put('nz_fence', s, f.half + 0.9, { scale: [0.02, 1, 1] }));
    } else if (id === 'wakatipu') {
      // houses scattered up the slope in their gardens, no two quite in line
      for (let s = f.s0 + 9; s < f.s0 + 80; s += 19) for (let row = 0; row < 3; row++) {
        const d = f.half + 11 + row * 17 + f.rnd() * 8, ss = s + row * 7 + rr(f.rnd, -4, 4);
        if (f.rnd() < 0.62 - row * 0.12 && f.free(ss, d, 6)) f.put(`nz_lodge${f.rnd() * 5 | 0}`, ss, d, { face: 'road', rot: rr(f.rnd, -0.55, 0.55), y: f.groundY(ss, d) - 0.15, color: ['#ffffff', '#efe4d8', '#dde4ea', '#e8dccc'][f.rnd() * 4 | 0] });
        else if (f.free(ss, d, 3)) for (let k = 0; k < 2; k++) f.put(k ? 'nz_poplar' : 'nz_pine', ss + rr(f.rnd, -5, 5), d + rr(f.rnd, -3, 3), { rot: f.rnd() * 6, scale: k ? rr(f.rnd, 0.45, 0.75) : rr(f.rnd, 0.6, 1.1) });
      }
      scatter(f, 'nz_schist1', 5, 9, 15, 0.4, 1.4, -1);
    } else if (id === 'milford') {
      scatter(f, 'nz_wetrock0', 6, 7, 24, 0.5, 2.6, 1);
      scatter(f, 'nz_wetrock1', 4, 9, 40, 0.8, 3.5);
    }
  };

  const events = {
    woolshed: (f, q) => {
      f.put('nz_woolshed', f.at + 14, q.side * 24, { face: 'road' });
      f.put('nz_homestead', f.at + 46, q.side * 34, { face: 'road' });
      for (let i = 0; i < 6; i++) f.put(i % 2 ? 'nz_willow' : 'nz_poplar', f.at + 30 + i * 6, q.side * (44 + (i % 2) * 5), {});
    },
    poplars: (f, q) => { for (let i = 0; i < 16; i++) f.put('nz_poplar', f.at + i * 6, q.side * 11, { scale: rr(f.rnd, 0.85, 1.15) }); },
    church: (f) => {
      f.put('nz_church', f.at + 26, -(f.half + 19), { rot: 0.55, y: f.groundY(f.at + 26, -(f.half + 19)) + 0.1 });
      for (let i = 0; i < 14; i++) f.put(`nz_schist${i % 2}`, f.at + rr(f.rnd, 4, 52), -rr(f.rnd, 26, 34), { scale: rr(f.rnd, 0.3, 1), rot: f.rnd() * 6 });
    },
    collie: (f) => { f.put('nz_collie', f.at + 6, -(f.half + 5), { face: 'road' }); },
    lupins: (f, q) => {
      // the carpet of lupins along the lake
      for (let i = 0; i < 520; i++) {
        const s = f.at + rr(f.rnd, -20, 120), side = i % 3 ? -1 : 1, d = side * (f.half + 1.6 + f.rnd() ** 1.6 * (side < 0 ? 13 : 24));
        if (f.free(s, d, 0.3)) f.put(`nz_lupin${(Math.floor(s / 9) + (f.rnd() < 0.25 ? 1 : 0)) % 3}`, s, d, { rot: f.rnd() * 6, scale: rr(f.rnd, 0.75, 1.25) });
      }
    },
    mcsheep: (f, q) => { f.put('nz_woolshed', f.at + 10, q.side * 30, { face: 'road' }); },
    lindis: (f) => { f.put('nz_lindis', f.at, -(f.half + 2.8), { face: 'driver', rot: 0.25 }); },
    steamer: (f) => {
      const smokes = [];
      const s = f.at + 70, d = -62;
      f.put('nz_steamer', s, d, { rot: Math.PI / 2 + 0.2, y: f.level });
      smokes.push(smoke(f, s + 2, d, f.level + 12, { count: 36, size: [1.4, 9], rise: 1.6, life: 9, opacity: 0.4, colour: '#4a4644' }));
      return { update: ({ t }) => smokes.forEach((p) => p.set(t)) };
    },
    gorge: (f) => {
      const d = -34;
      f.put('nz_bridge', f.at + 24, d, { y: f.level + 13, rot: 0.12 });
    },
    lodges: (f) => {
      for (let i = 0; i < 5; i++) { const s = f.at + i * 15 + rr(f.rnd, -2, 2), d = f.half + 9.5 + rr(f.rnd, 0, 4); f.put(`nz_lodge${i}`, s, d, { face: 'road', rot: rr(f.rnd, -0.3, 0.3), y: f.groundY(s, d) - 0.15 }); }
      for (let i = 0; i < 5; i++) f.put('nz_willow', f.at + i * 14 + 5, -(f.half + 6), { rot: f.rnd() * 6 });
    },
    ferns: (f, q) => { for (let i = 0; i < 26; i++) f.put('nz_fern', f.at + rr(f.rnd, -10, 60), (f.rnd() < 0.5 ? -1 : 1) * (f.half + 2.5 + f.rnd() * 6), { rot: f.rnd() * 6, scale: rr(f.rnd, 0.7, 1.25) }); },
    cliffs: (f) => {
      // the wet granite walls of the fiord road
      for (let i = 0; i < 16; i++) {
        const s = f.at + i * 5.5 + rr(f.rnd, -2, 2), d = f.half + 11 + f.rnd() * 6, up = rr(f.rnd, 7, 16), foot = f.groundY(s, d) + rr(f.rnd, 0, 5);
        f.put(`nz_wetrock${i % 2}`, s, d, { y: foot, scale: [rr(f.rnd, 4, 7), up, rr(f.rnd, 4, 7)], rot: f.rnd() * 6 });
        for (let k = 0; k < 3; k++) f.put(k ? 'nz_fern' : 'nz_matagouri', s + rr(f.rnd, -3, 3), d - rr(f.rnd, 3.6, 5.2), { y: foot + rr(f.rnd, 0, up * 0.6), rot: f.rnd() * 6, scale: rr(f.rnd, 0.5, 1) });
      }
    },
  };

  return {
    parts, populate, events,
    update: ({ t }) => { clock.value = t; },
    backdrop(b) {
      const DG = Math.PI / 180;
      // Aoraki: the long summit ridge of ice standing above the others, up the valley
      const az = -79 * DG, dist = 2700, cx = Math.cos(az) * dist, cz = Math.sin(az) * dist, across = az + Math.PI / 2;
      b.range({ cx, cz, r0: 0, r1: 1150, na: 540, nr: 80, height: (x, z, th, t) => {
        const k = Math.hypot(Math.cos(th - across) * 0.55, Math.sin(th - across) * 1.3);
        const u = clamp01(t * k * (1 + 0.14 * noise(th * 7, 3)));
        const spur = 1 - 0.34 * Math.abs(noise(th * 5 + noise(t * 4, th), 9)) * smooth(0.04, 0.3, u);
        const along = Math.cos(th - across) * t;
        const summit = 520 + 130 * Math.abs(noise(along * 7 + 2, 5.5)) + 60 * Math.abs(noise(along * 19, 1.5));
        const teeth = 1 + 0.5 * (ridged(x / 260, z / 260) - 0.5) * smooth(0.06, 0.4, u);
        return Math.min(summit, 720 * (1 - u) ** 1.25) * spur * teeth + 26 * fbm(x / 130, z / 130) * smooth(0.05, 0.3, u);
      } }, { rock: '#56606c', rock2: '#6a7078', snowLine: 190, snowAmt: 1, streak: 1, haze: 0.34, bump: 0.95, axis: [cx, cz] }, -31);
      // the Southern Alps on either hand
      b.range({ r0: 1700, r1: 2500, na: 720, nr: 30, height: (x, z, th, t) => b.crest(t, x, z) * b.sunGap(th, 0.4) * (30 + 270 * b.ridged(x / 520, z / 520) ** 1.2) * (1 - 0.65 * Math.exp(-((b.angle(th, -79 * DG) / 0.28) ** 2))) },
        { rock: '#5e5a58', rock2: '#72685c', veg: '#6a6438', vegLine: 110, vegAmt: 0.7, snowLine: 205, snowAmt: 0.9, streak: 0.8, haze: 0.42, bump: 0.95 }, -28);
      b.range({ r0: 2900, r1: 3500, na: 480, nr: 18, height: (x, z, th, t) => b.crest(t, x, z) * b.sunGap(th, 0.4) * (120 + 260 * b.ridged(x / 800 + 4, z / 800)) },
        { rock: '#606a80', rock2: '#707a8c', snowLine: 190, snowAmt: 1, streak: 1, haze: 0.66, bump: 0.7 }, -33);
    },
  };
}

const nzPlain = sides(flat({ drop: 0.25, rough: 0.35 }));
const nzLake = sides(lake({ from: 24, shore: 14, width: 520, depth: 8, far: 20 }), hills({ amp: 9, from: 20, reach: 130, scale: 140, rise: 6 }));
const nzPukaki = sides(lake({ from: 13, shore: 9, width: 620, depth: 9, far: 20 }), hills({ amp: 13, from: 18, reach: 110, scale: 110, rise: 8 }));
const nzPass = sides(mountains({ height: 85, from: 14, reach: 190, scale: 130, foot: 3 }));
// the far shore of Wakatipu is cut into spurs and gullies, never one wall of rock
const nzSpurs = (under) => (s, a, ry, level, side) => {
  const h = under(s, a, ry, level, side), up = smooth(level + 2, level + 45, h) * smooth(200, 340, a);
  return h + up * (70 * ridged(s / 130 + a / 520, a / 260) - 40 + 12 * fbm(s / 37, a / 41));
};
const nzQueen = sides(nzSpurs(lake({ from: 14, shore: 8, width: 300, depth: 9, far: 96, farScale: 90 })), mountains({ height: 150, from: 46, reach: 260, scale: 120, foot: 4 }));
const nzFiord = sides(mountains({ height: 185, from: 34, reach: 270, scale: 90, foot: 2 }), mountains({ height: 230, from: 13, reach: 140, scale: 85, foot: 5 }));
const NZ_GOLD = { verge: ['meadow', [1.5, 1.3, 0.66]], land: ['meadow', [1.72, 1.4, 0.68]], shore: ['soil', [1.12, 1.05, 0.95]], rock: { above: 55, tint: [1.0, 0.95, 0.9] } };

const NEWZEALAND = {
  id: 'nz-southisland', country: 'New Zealand', name: 'Đảo Nam', flag: '🇳🇿', continent: 'oceania',
  blurb: 'Đàn cừu Canterbury, hoa lupin bên hồ Tekapo, đỉnh Aoraki và thác nước Milford',
  leftHand: true, kind: ['countryside', 'lake', 'mountain'], season: 'summer',
  road: { lanes: 2, laneWidth: 3.2, shoulder: 0.4, surface: 'asphalt', markings: { centre: 'dashed-white', edge: 'white' }, bend: 0.5, height: (s) => 7 + 0.6 * Math.sin(s / 200) + 24 * smooth(3500, 4300, s) - 25 * smooth(4500, 5100, s) },
  water: { level: 2.4, color: '#2aa4b4', mix: 0.82, waves: 0.3 },
  times: { sunset: 4, day: 4, night: 1.5, dawn: 3 },
  weather: { clear: 6, overcast: 2, rain: 1, fog: 0.8, snow: 0.1 },
  air: { tint: '#b4cce4', mix: 0.1, near: 350, far: 2600 },
  life: [],
  traffic: { density: 0.2, mix: { suv: 3, pickup: 2.5, sedan: 1.5, hatch: 1.5, camper: 2, van: 1, bus: 0.5, boxtruck: 0.7, bicycle: 0.4 } },
  people: { density: 0.12, dress: ['áo khoác gió', 'áo gile lông cừu', 'ủng cao su của nông dân', 'ba lô đi bộ đường dài'], activities: ['lùa cừu cùng chó', 'đi bộ đường mòn', 'đạp xe du lịch', 'câu cá hồ', 'ngắm sao'] },
  signs: { style: 'uk', name: 'Aoraki', alt: 'Te Waipounamu' },
  authentic: {
    woolshed: 'Trang trại cừu với nhà xén lông mái tôn đỏ và nhà gỗ trắng',
    animals: 'Cừu, hươu nuôi và bò trên đồng cỏ Đảo Nam',
    poplars: 'Hàng dương chắn gió đặc trưng vùng Canterbury và Otago',
    church: 'Nhà thờ Người Chăn Chiên Nhân Lành bằng đá bên hồ Tekapo',
    collie: 'Tượng chó chăn cừu bên hồ Tekapo tri ân loài chó vùng cao',
    lupins: 'Hoa lupin tím hồng nở rộ ven hồ Tekapo đầu mùa hè',
    balloons: 'Khinh khí cầu trên đồng bằng Canterbury',
    birds: 'Mòng biển và nhạn bên các hồ băng',
    boats: 'Thuyền chèo kayak trên hồ',
    lindis: 'Đèo Lindis với đồi cỏ tussock vàng',
    steamer: 'Tàu hơi nước chạy than trên hồ Wakatipu từ đầu thế kỷ 20',
    gorge: 'Cầu treo Kawarau, nơi khai sinh nhảy bungy thương mại',
    paragliders: 'Dù lượn trên Queenstown',
    lodges: 'Thị trấn ven hồ bằng đá phiến và gỗ',
    ferns: 'Dương xỉ thân gỗ trong rừng mưa Fiordland',
    waterfall: 'Vô số thác đổ từ vách đá trên đường vào Milford',
    cliffs: 'Vách đá granite ướt sũng của Fiordland',
    rainbow: 'Cầu vồng sau mưa vùng fiord',
  },
  route: {
    length: 6800, limit: 80, blend: 140,
    zones: [{ from: 4700, limit: 60 }],
    segments: [
      { at: 0, id: 'canterbury', name: 'Đồng cừu Canterbury', terrain: nzPlain, ground: { verge: ['meadow', [1.05, 1.18, 0.66]], land: ['meadow', [1.02, 1.2, 0.66]] }, plants: [
        { kind: 'nz_pasture', per100: 200, d: [5, 34] }, { kind: 'nz_buttercup', per100: 40, d: [4, 30] }, { kind: 'nz_matagouri', per100: 1.5, d: [8, 40] }, { kind: 'nz_poplar', per100: 0.6, d: [40, 160] },
      ] },
      { at: 1100, id: 'tekapo', name: 'Hồ Tekapo mùa lupin', terrain: nzLake, ground: { ...NZ_GOLD, land: ['meadow', [1.45, 1.34, 0.7]] }, plants: [
        { kind: 'nz_tussock', per100: 120, d: [6, 34] }, { kind: 'nz_lupin0', per100: 16, d: [4.5, 16] }, { kind: 'nz_lupin1', per100: 10, d: [5, 18] }, { kind: 'nz_pine', per100: 2, d: [30, 110], side: 'right' },
      ] },
      { at: 2500, id: 'pukaki', name: 'Hồ Pukaki nhìn về Aoraki', terrain: nzPukaki, ground: NZ_GOLD, plants: [
        { kind: 'nz_tussock', per100: 190, d: [5, 40] }, { kind: 'nz_tussock2', per100: 80, d: [14, 70], side: 'right' }, { kind: 'nz_matagouri', per100: 6, d: [7, 50] }, { kind: 'nz_pine', per100: 2.5, d: [9, 13], side: 'left' },
      ] },
      { at: 3650, id: 'lindis', name: 'Đèo Lindis cỏ vàng', terrain: nzPass, ground: { ...NZ_GOLD, land: ['meadow', [1.85, 1.42, 0.66]] }, plants: [
        { kind: 'nz_tussock', per100: 300, d: [5, 46], bias: 1.2 }, { kind: 'nz_tussock2', per100: 140, d: [20, 90] }, { kind: 'nz_matagouri', per100: 2, d: [8, 40] },
      ] },
      { at: 4650, id: 'wakatipu', name: 'Queenstown bên hồ Wakatipu', terrain: nzQueen, ground: { verge: ['meadow', [1.05, 1.16, 0.66]], land: ['meadow', [1.12, 1.12, 0.68]], shore: ['soil', [1.1, 1.05, 0.96]], rock: { above: 92, tint: [0.9, 0.84, 0.76] } }, plants: [
        { kind: 'nz_willow', per100: 3, d: [8, 13], side: 'left' }, { kind: 'nz_pine', per100: 40, d: [334, 440], side: 'left' }, { kind: 'nz_pine', per100: 9, d: [24, 180], side: 'right' }, { kind: 'nz_poplar', per100: 1.6, d: [10, 60], side: 'right' }, { kind: 'nz_tussock', per100: 60, d: [5, 14] }, { kind: 'nz_lupin2', per100: 4, d: [4.5, 9] },
      ] },
      { at: 5650, id: 'milford', name: 'Đường vào vịnh Milford', terrain: nzFiord, ground: { verge: ['meadow', [0.85, 1.05, 0.62]], land: ['meadow', [0.5, 0.74, 0.42]], forest: 1, rock: { above: 135, tint: [0.66, 0.7, 0.7] } }, plants: [
        { kind: 'nz_beech', per100: 36, d: [7, 70] }, { kind: 'nz_beech2', per100: 26, d: [12, 130] }, { kind: 'nz_fern', per100: 14, d: [6, 22] }, { kind: 'nz_matagouri', per100: 12, d: [4.5, 9] }, { kind: 'nz_tussock2', per100: 70, d: [4, 10] },
      ] },
    ],
    events: [
      { at: 150, span: 90, kind: 'animals', name: 'Đàn cừu trên đồng', params: { species: 'sheep', d: -20, count: 34 }, clear: [-46, -7] },
      { at: 360, span: 60, kind: 'woolshed', name: 'Nhà xén lông cừu', params: { side: 1 }, clear: [8, 56] },
      { at: 540, span: 60, kind: 'animals', name: 'Đàn hươu nuôi', params: { species: 'deer', d: -24, count: 14 }, clear: [-44, -10] },
      { at: 730, span: 100, kind: 'poplars', name: 'Hàng dương chắn gió', params: { side: -1 }, clear: [-18, -7] },
      { at: 930, span: 60, kind: 'balloons', name: 'Khinh khí cầu buổi sớm', params: { count: 4, d: 130 } },
      { at: 1120, span: 70, kind: 'animals', name: 'Cừu merino gặm cỏ', params: { species: 'sheep', d: 18, count: 28 }, clear: [7, 40] },
      { at: 1320, span: 100, kind: 'lupins', name: 'Thảm hoa lupin', clear: [-6, 6] },
      { at: 1540, span: 40, kind: 'church', name: 'Nhà thờ đá bên hồ Tekapo', lead: 800, trail: 300, clear: [-38, -6] },
      { at: 1690, span: 14, kind: 'collie', name: 'Tượng chó chăn cừu', clear: [-10, -4] },
      { at: 1880, span: 100, kind: 'lupins', name: 'Đồng hoa bên hồ', clear: [-6, 6] },
      { at: 2100, span: 30, kind: 'birds', name: 'Mòng biển hồ', params: { species: 'gull', d: -26, count: 14 } },
      { at: 2300, span: 100, kind: 'lupins', name: 'Lupin tím hồng', clear: [-6, 6] },
      { at: 2560, span: 60, kind: 'boats', name: 'Thuyền kayak trên hồ', params: { type: 'kayak', d: -48, count: 6, spread: 90 } },
      { at: 2800, span: 70, kind: 'animals', name: 'Đàn cừu sườn đồi', params: { species: 'sheep', d: 19, count: 26 }, clear: [8, 42] },
      { at: 3010, span: 30, kind: 'birds', name: 'Nhạn hồ chao liệng', params: { species: 'tern', d: 30, count: 8 } },
      { at: 3240, span: 60, kind: 'woolshed', name: 'Trại cừu vùng cao', params: { side: 1 }, clear: [8, 56] },
      { at: 3500, span: 100, kind: 'lupins', name: 'Lupin chân đèo', clear: [-6, 6] },
      { at: 3780, span: 14, kind: 'lindis', name: 'Đỉnh đèo Lindis', clear: [-8, -4] },
      { at: 3980, span: 60, kind: 'animals', name: 'Cừu trên đèo', params: { species: 'sheep', d: -17, count: 20 }, clear: [-36, -8] },
      { at: 4230, span: 30, kind: 'birds', name: 'Mòng biển vượt đèo', params: { species: 'gull', d: 14, count: 8 } },
      { at: 4450, span: 60, kind: 'animals', name: 'Đàn bò đen', params: { species: 'cow', d: 20, count: 9 }, clear: [8, 40] },
      { at: 4720, span: 60, kind: 'gorge', name: 'Cầu treo Kawarau', clear: [-52, -14], lead: 700 },
      { at: 4920, span: 40, kind: 'paragliders', name: 'Dù lượn trên Queenstown', params: { count: 5, d: 90 } },
      { at: 5120, span: 70, kind: 'lodges', name: 'Phố hồ Queenstown', clear: [[-10, -4], [4, 18]] },
      { at: 5330, span: 80, kind: 'steamer', name: 'Tàu hơi nước Wakatipu', lead: 800, trail: 350 },
      { at: 5530, span: 30, kind: 'birds', name: 'Mòng biển theo tàu', params: { species: 'gull', d: -30, count: 16 } },
      { at: 5760, span: 70, kind: 'ferns', name: 'Rừng dương xỉ', clear: [-4, 4] },
      { at: 5960, span: 40, kind: 'waterfall', name: 'Thác đổ từ vách núi', params: { d: 26, height: 60 } },
      { at: 6160, span: 90, kind: 'cliffs', name: 'Vách đá Fiordland', clear: [9, 30] },
      { at: 6360, span: 40, kind: 'waterfall', name: 'Thác hai tầng', params: { d: -34, height: 75 } },
      { at: 6500, span: 40, kind: 'rainbow', name: 'Cầu vồng thung lũng' },
      { at: 6660, span: 40, kind: 'waterfall', name: 'Thác Christie', params: { d: 24, height: 48 } },
    ],
  },
  init: newzealandInit,
};

/* ################################ RED CENTRE: a cattle station, spinifex dunes, Kata Tjuta and Uluru ################################ */
function windpump(b) {
  // the steel wind pump of an outback bore: lattice tower, tail vane, tank and trough
  const steel = 'metal#9aa0a0';
  for (const [x, z] of [[-1.5, -1.5], [1.5, -1.5], [1.5, 1.5], [-1.5, 1.5]]) b.beam(V(x, -0.3, z), V(x * 0.22, 9, z * 0.22), 0.11, steel);
  for (let k = 0; k < 5; k++) {
    const y = k * 1.8, a = 1.5 - (y / 9) * 1.17, c = 1.5 - ((y + 1.8) / 9) * 1.17;
    for (const s of [-1, 1]) { b.beam(V(-a, y, s * a), V(c, y + 1.8, s * c), 0.04, steel); b.beam(V(s * a, y, -a), V(s * c, y + 1.8, c), 0.04, steel); b.beam(V(-a, y, s * a), V(a, y, s * a), 0.05, steel); b.beam(V(s * a, y, -a), V(s * a, y, a), 0.05, steel); }
  }
  b.beam(V(0, 9, 0), V(0, 9.4, -2.4), 0.07, steel);
  b.quad(V(0, 8.8, -2.3), V(0, 9.0, -3.5), V(0, 10.2, -3.6), V(0, 9.7, -2.3), 'metal#c8ccc8', { double: true });
}
function windwheel(b) {
  // the many-bladed wheel, turned by the event
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * TAU, c = Math.cos(a), s = Math.sin(a), px = -s * 0.2, py = c * 0.2;
    b.quad(V(c * 0.45 + px * 0.25, s * 0.45 + py * 0.25, 0), V(c * 1.9 + px, s * 1.9 + py, 0.1), V(c * 1.9 - px, s * 1.9 - py, -0.1), V(c * 0.45 - px * 0.25, s * 0.45 - py * 0.25, 0), i % 6 ? 'metal#c8ccc8' : 'metal#a8301c', { double: true });
  }
  for (const r of [0.6, 1.5]) for (let i = 0; i < 18; i++) { const a = (i / 18) * TAU, c = ((i + 1) / 18) * TAU; b.beam(V(Math.cos(a) * r, Math.sin(a) * r, 0), V(Math.cos(c) * r, Math.sin(c) * r, 0), 0.035, 'metal#8a9090'); }
  ball(b, 0, 0, 0, 0.2, 'metal#5a6060', { seg: 8, steps: 5 });
}
function tank(b) {
  b.cyl(0, 0, 0, 3.2, 3.2, 2.4, 'metal#b8bcb8', { seg: 24 });
  for (let y = 0.3; y < 2.4; y += 0.3) b.cyl(0, y, 0, 3.23, 3.23, 0.06, 'metal#8a8e8a', { seg: 24 });
  b.cyl(0, 2.3, 0, 3.05, 3.05, 0.04, { l: 'glass', c: '#3a5a5a' }, { seg: 24 });
  b.box(4.4, 0.25, -0.5, 9.4, 0.7, 0.5, 'metal#8a8e8a');
  b.box(4.55, 0.7, -0.38, 9.25, 0.71, 0.38, { l: 'glass', c: '#3a5a5a' });
}
function yards(b) {
  // the station's steel-and-timber cattle yards, one 9 m panel
  for (let x = -4.5; x <= 4.5; x += 2.25) b.box(x - 0.09, -0.3, -0.09, x + 0.09, 1.75, 0.09, 'wood#7a5a40');
  for (const y of [0.4, 0.8, 1.2, 1.58]) b.box(-4.5, y, -0.035, 4.5, y + 0.09, 0.035, 'wood#94745a');
}
function roadhouse(b, sign) {
  // the only fuel for two hundred kilometres: a low iron building with a deep veranda
  b.facade({ x0: -9, x1: 9, y0: 0.15, z: 3, floors: 1, fh: 3.2, bays: 6, wall: 'metal#d8c8a8', win: 'window', ww: 0.55, wh: 0.55, frame: 'wood#5a3a22', door: 2, doorFill: 'shop', cornice: false });
  b.box(-9, -0.3, -5, 9, 3.35, 2.98, 'metal#cbbb9a');
  b.gable(0, 3.35, -1, 18, 8, 1.7, 'metal#8a9498', { wall: 'metal#d8c8a8', over: 0.3 });
  b.quad(V(-9.5, 2.85, 6.6), V(9.5, 2.85, 6.6), V(9.5, 3.4, 3), V(-9.5, 3.4, 3), 'metal#a84a30', { double: true });
  for (let x = -9; x <= 9; x += 3) b.cyl(x, 0, 6.4, 0.07, 0.07, 2.85, 'wood#5a3a22', { seg: 6 });
  b.box(-9.4, -0.3, 3, 9.4, 0.16, 6.8, 'concrete#a89a88');
  if (sign) b.sign(sign, 0, 4.5, 3.2, { width: 8 });
  for (const x of [-4, 4]) {
    b.box(x - 0.35, 0, 9.4, x + 0.35, 1.7, 9.9, 'paint#c8281c');
    b.box(x - 0.3, 1.1, 9.9, x + 0.3, 1.55, 9.92, { l: 'paint', c: '#f0ecd8', glow: 0.6 });
    b.box(x - 0.6, 0, 9.2, x + 0.6, 0.12, 10.1, 'concrete#8a8078');
  }
  b.box(10.6, 0, -1, 13.4, 1.4, 1, 'metal#b8b4a8');
}
function emuSkin() {
  const c = '#5e4c3c', dk = '#2e2620', skinC = '#5a6a7a';
  const prims = [
    { a: [0, 1.08, -0.34], b: [0, 1.14, 0.18], r: [0.3, 0.27], sx: 0.8, k: 0.12, c },
    { a: [0, 1.04, -0.62], r: [0.17], sx: 0.9, k: 0.1, c: dk },
    { a: [0, 1.24, 0.34], b: [0, 1.74, 0.5], r: [0.1, 0.055], k: 0.07, c: [c, skinC], rig: [[0, 0, 0, 0], [0.8, 0, 0, 0]] },
    { a: [0, 1.8, 0.54], r: [0.075], k: 0.03, c: dk, rig: [1, 0, 0, 0] },
    { a: [0, 1.79, 0.6], b: [0, 1.76, 0.72], r: [0.035, 0.015], k: 0.015, c: '#1c1814', rig: [1, 0, 0, 0] },
  ];
  for (const s of [-1, 1]) prims.push(
    { a: [s * 0.13, 0.98, -0.06], b: [s * 0.14, 0.62, -0.14], r: [0.1, 0.045], k: 0.04, c, rig: [[0, 0, 0, 0], [0, s > 0 ? 1 : 2, 0.6, 0]] },
    { a: [s * 0.14, 0.62, -0.14], b: [s * 0.14, 0.05, -0.02], r: [0.034, 0.028], k: 0.015, c: '#4a4238', rig: [0, s > 0 ? 1 : 2, 1, 0] },
    { a: [s * 0.14, 0.03, -0.02], b: [s * 0.14, 0.02, 0.16], r: [0.028, 0.018], k: 0.015, c: '#4a4238', rig: [0, s > 0 ? 1 : 2, 1, 0] },
  );
  return beast(prims, [-1, 1].map((s) => rigged(new THREE.IcosahedronGeometry(0.014, 1).translate(s * 0.06, 1.82, 0.57), '#c8641c', [1, 0, 0, 0])), 0.031);
}
function spinifex(b, v, far) {
  // a porcupine-grass hummock: a dome of stiff straw needles, seed heads standing above
  const r = rng(70 + v);
  const needles = far ? 34 : 230, wide = far ? 0.075 : 0.02;
  for (let i = 0; i < needles; i++) {
    const a = r() * TAU, e = Math.acos(r() * 0.96), len = 0.5 + r() * 0.3;
    const d = V(Math.cos(a) * Math.sin(e), Math.cos(e) * 0.85, Math.sin(a) * Math.sin(e));
    const base = V(Math.cos(a) * 0.12, 0.05, Math.sin(a) * 0.12), tip = base.clone().addScaledVector(d, len);
    const side = V(-Math.sin(a) * wide, 0, Math.cos(a) * wide);
    b.blade(base.clone().sub(side), base.clone().add(side), tip, pick(r, ['paint#b8b468', 'paint#a0a258', 'paint#c8b870', 'paint#8a9450']));
  }
  if (far) return;
  for (let i = 0; i < 12; i++) {
    const a = r() * TAU, k = r() * 0.45, p = V(Math.cos(a) * k, 0.3, Math.sin(a) * k), tip = V(p.x * 1.4, 0.95 + r() * 0.3, p.z * 1.4);
    b.blade(V(p.x - 0.007, p.y, p.z), V(p.x + 0.007, p.y, p.z), tip, 'paint#c8ac64');
    ball(b, tip.x, tip.y, tip.z, 0.022, 'paint#e0c478', { seg: 3, steps: 2, sy: 3 });
  }
}
// a sharp crease wherever the noise passes its middle: 1 in the bottom of a gully, 0 on the rib between
const crease = (x, y, sharp = 0.42) => 1 - Math.abs(noise(x, y) * 2 - 1) ** sharp;
// The great rock: a long sandstone monolith whose tilted beds weather into ribs running side by side up
// the walls and on over the top, with a few deep chutes, hollows along the foot and dark water streaks.
function monolith(L, H, D, seed) {
  const bed = (x, z, y) => x * 0.93 + z * 0.37 + 16 * noise(y / 34, seed) + 9 * noise(z / 90, seed + 4);
  const g = surface(300, 50, (u, v) => {
    const a = u * TAU, c = Math.cos(a), s = Math.sin(a), k = 2 / 2.7;
    const plan = 1 + 0.11 * fbm(c * 1.7 + seed, s * 1.7) + 0.05 * noise(c * 7 + seed, s * 7) + 0.04 * Math.cos(3 * a + 0.7);
    const t = v < 0.6 ? v / 0.6 : (v - 0.6) / 0.4;
    const r = (v < 0.6 ? 1 - 0.11 * t * t : 0.89 * Math.sqrt(Math.max(0, 1 - t ** 2.3))) * (1 + 0.07 * (1 - smooth(0, 0.09, v)));
    let x = Math.sign(c) * Math.abs(c) ** k * (L / 2) * plan * r;
    let z = Math.sign(s) * Math.abs(s) ** k * (D / 2) * plan * r * (1 - 0.22 * smooth(0.2, 1, c));
    let y = H * (v < 0.6 ? 0.7 * t : 0.7 + 0.3 * Math.sin(t * Math.PI / 2)) * (1 + 0.07 * c);
    const w = bed(x, z, y);
    const rib = crease(w / 15, seed * 3.1), chute = crease(w / 52, seed * 5.7, 0.3);
    const hollow = Math.max(0, noise(w / 11, y / 7 + seed) - 0.68) * (1 - smooth(0.06, 0.18, v));
    const depth = 19 * rib * rib + 44 * chute ** 3 + 34 * hollow + 3 * Math.max(0, fbm(w / 6, y / 13)) - 2 * Math.exp(-(((v - 0.2 - 0.03 * fbm(w / 40)) / 0.025) ** 2));
    const len = Math.hypot(x / (L * L), z / (D * D)) || 1, side = smooth(0.015, 0.09, v) * (1 - smooth(0.72, 0.9, v));
    x -= (x / (L * L) / len) * depth * side;
    z -= (z / (D * D) / len) * depth * side;
    y -= (depth * 0.5 * smooth(0.55, 0.72, v)) * (1 - smooth(0.93, 1, v));
    y += 7 * fbm(x / 90 + seed, z / 90) * smooth(0.6, 0.85, v);
    return V(x, y - 7 * (1 - smooth(0, 0.05, v)), z);
  }, '#b23c18', { tint: (col, p, u, v) => {
    const w = bed(p.x, p.z, p.y), rib = crease(w / 15, seed * 3.1), chute = crease(w / 52, seed * 5.7, 0.3);
    // black streaks where water runs off the top, rust and paler flakes between
    const streak = smooth(0.56, 0.78, noise(w / 8, seed + 11)) * smooth(0.12, 0.45, v) * (1 - smooth(0.66, 0.8, v));
    const hollow = smooth(0.62, 0.74, noise(w / 11, p.y / 7 + seed)) * (1 - smooth(0.06, 0.18, v));
    col.multiplyScalar((1.1 - 0.62 * rib * rib - 0.5 * chute ** 3 - 0.4 * streak - 0.45 * hollow) * (0.9 + 0.24 * noise(p.x * 0.031, p.y * 0.07 + p.z * 0.02)));
  } });
  return g;
}
// one head of Kata Tjuta: a great rounded mass of red conglomerate, its own shape on every side, split
// from the crown by a few narrow clefts and weathered into shallow pockets
function dome(rx, h, rz, seed) {
  const clefts = [0, 1, 2].map((i) => ({ a: (hash(seed + i * 7.3) + i) * TAU / 3, d: 0.1 + 0.16 * hash(seed + i * 3.1) }));
  const gap = (a) => clefts.reduce((m, q) => { const t = Math.atan2(Math.sin(a - q.a), Math.cos(a - q.a)); return m + q.d * Math.exp(-((t / 0.085) ** 2)); }, 0);
  return surface(128, 34, (u, v) => {
    const a = u * TAU, c = Math.cos(a), s = Math.sin(a), e = v * Math.PI / 2;
    const steep = 0.38 + 0.26 * noise(c * 1.3 + seed, s * 1.3);
    let R = Math.cos(e) ** steep * (1 + 0.12 * (1 - v) ** 5) * (1 + 0.24 * fbm(c * 1.4 + seed, s * 1.4) + 0.035 * fbm(c * 7 + seed, s * 7 + v * 5));
    R *= 1 - 0.03 * crease(c * 2.6 + seed, s * 2.6, 0.5) * (1 - v * 0.6) - gap(a) * smooth(0.12, 0.5, v) * (1 - smooth(0.74, 0.9, v)) - 0.035 * Math.max(0, noise(u * 70 + seed, v * 19) - 0.6) - 0.005 * Math.sin(v * 40 + 3 * noise(c * 2, s * 2));
    const crown = 1 + 0.16 * fbm(c * R * 2.2 + seed, s * R * 2.2);
    return V(c * R * rx, Math.max(0, Math.sin(e)) ** 0.82 * h * crown * (1 - gap(a) * 0.55 * smooth(0.55, 0.85, v) * (1 - smooth(0.9, 1, v))) - 5 * (1 - smooth(0, 0.08, v)), s * R * rz);
  }, '#b4552e', { tint: (col, p, u, v) => {
    const a = u * TAU, streak = smooth(0.55, 0.8, noise(Math.cos(a) * 17 + seed, Math.sin(a) * 17)) * smooth(0.1, 0.4, v) * (1 - smooth(0.7, 0.92, v));
    col.multiplyScalar((0.82 + 0.3 * noise(p.x * 0.05 + seed, p.y * 0.1) + 0.12 * noise(p.x * 0.19, p.z * 0.19 + p.y * 0.23) - 0.3 * streak - 1.6 * gap(a) * smooth(0.12, 0.5, v)) * (1 + 0.07 * Math.sin(p.y * 0.36 + p.x * 0.05)));
  } });
}

async function uluruInit(assets, kit) {
  const P = partsFor(kit, 'ul'), parts = P.parts;
  const mats = { walk: coat('ulwalk', { walk: 7 }), stand: coat('ulstand') };
  const board = boardMaker(kit);
  const rh = board(['ROADHOUSE', 'FUEL · FOOD · BEDS'], { w: 6, h: 1.5, bg: '#8a2a1a', fg: '#f4e8c8', lit: 0.7 });
  P.add('windpump', (b) => windpump(b));
  P.add('wheel', (b) => windwheel(b));
  P.add('tank', (b) => tank(b));
  P.add('yards', (b) => yards(b));
  P.add('roadhouse', (b) => roadhouse(b, rh));
  P.add('homestead', (b) => {
    // the station homestead: iron walls and roof, shaded all round
    b.facade({ x0: -7, x1: 7, y0: 0.5, z: 4, floors: 1, fh: 3, bays: 5, wall: 'metal#e0d8c4', win: 'shutters#4a6a5a', ww: 0.4, wh: 0.55, frame: 'wood#4a6a5a', door: 2, doorFill: 'door#6a3a22', cornice: false });
    b.box(-7, -0.3, -4, 7, 3.5, 3.98, 'metal#d0c8b4');
    b.hip(0, 3.5, 0, 14, 8, 2.4, 'metal#9aa0a4', { over: 0.2 });
    for (const s of [-1, 1]) b.quad(V(-9.4, 2.7, s * 6.4), V(9.4, 2.7, s * 6.4), V(7.2, 3.5, s * 4), V(-7.2, 3.5, s * 4), 'metal#8a9296', { double: true });
    for (let x = -9; x <= 9; x += 3) for (const z of [-6.2, 6.2]) b.box(x - 0.07, -0.3, z - 0.07, x + 0.07, 2.7, z + 0.07, 'wood#6a4a32');
    b.box(-9.2, -0.3, -6.3, 9.2, 0.5, 6.3, 'wood#9a7a5a');
  });
  await kit.breathe();
  for (let v = 0; v < 3; v++) { P.lod(`spini${v}`, (b, far) => spinifex(b, v, far), { castShadow: false }); await kit.breathe(); }
  P.mesh('emu', emuSkin(), mats.walk);
  await kit.breathe();

  const red = seenFar(rockMat({ key: 'ulrock', bed: 0.03, grain: 0.6, streak: 0.28, streakScale: [0.16, 0.012, 0.16], scale: 0.35 }), 0.16);
  const conglom = rockMat({ key: 'olga', bed: 0.14, bedScale: 0.18, grain: 0.45, streak: 0.24, streakScale: [0.3, 0.02, 0.3], lichen: 0.08, scale: 0.55 });
  P.mesh('uluru', monolith(760, 122, 420, 4), red, { castShadow: false });
  await kit.breathe();
  for (let i = 0; i < 3; i++) P.mesh(`olga${i}`, dome([152, 124, 98][i], [138, 118, 90][i], [126, 104, 86][i], 11 + i * 7), conglom);
  await kit.breathe();
  const redrock = rockMat({ key: 'ulstone', bed: 0.3, grain: 0.7, streak: 0.1, scale: 2.4 });
  for (let i = 0; i < 2; i++) P.mesh(`stone${i}`, boulder(181 + i, 1, 0.7, 1, { colour: ['#a8502c', '#b86034'][i], facets: 0.55, rough: 0.18 }), redrock);

  P.forest('oak', { species: 'casuarina', h: 7, w: 0.8, tint: '#90a080' });
  P.forest('oak2', { species: 'casuarina', h: 4, w: 0.6, tint: '#98a888' });
  P.forest('gum', { species: 'airy', h: 9, tint: '#b8c8a0' });
  P.forest('mulga', { species: 'olive', h: 3.6, tint: '#a8ac90' });
  P.forest('saltbush', { species: 'bush', h: 0.8, w: 1.5, tint: '#c0c4b0' });
  P.forest('shrub', { species: 'bush', h: 1.7, tint: '#8a9a58' });
  P.tuft('buffel', { clump: 'tussock', h: 0.55, tint: '#e8c078' });
  P.tuft('everlast', { clump: 'daisy', h: 0.32, tint: '#fff4f0' });
  P.tuft('yellowdaisy', { clump: 'yellow', h: 0.3, tint: '#ffd820' });
  P.tuft('pinkdaisy', { clump: 'daisy', h: 0.28, tint: '#ff88b8' });

  const populate = (f) => {
    const id = f.segmentAt(f.s0 + 40).id;
    const n = id === 'claypan' ? 3 : 8;
    for (let i = 0; i < n; i++) { const s = f.s0 + f.rnd() * 80, d = (f.rnd() < 0.5 ? -1 : 1) * (f.half + 2.5 + f.rnd() * f.rnd() * 60); if (f.free(s, d, 1.5)) f.put(`ul_stone${i % 2}`, s, d, { y: f.groundY(s, d) - 0.15, scale: rr(f.rnd, 0.1, 0.55), rot: f.rnd() * 6 }); }
    if (id === 'station') for (let s = f.s0 + 4; s < f.s0 + 80; s += 8) if (f.free(s, f.half + 6, 1)) f.put('ul_yards', s, f.half + 6, { rot: Math.PI / 2 + f.heading(s), scale: [1, 0.62, 0.5] });
    // the white guide posts of an outback highway
    for (let s = f.s0 + 10; s < f.s0 + 80; s += 40) for (const side of [-1, 1]) f.put('ul_post', s, side * (f.half + 1.1), {});
  };
  P.add('post', (b) => { b.box(-0.05, 0, -0.03, 0.05, 1.05, 0.03, 'paint#f4f0e8'); b.box(-0.045, 0.82, 0.03, 0.045, 0.94, 0.036, { l: 'paint', c: '#e8321c', glow: 0.5 }); });

  const events = {
    station: (f, q) => {
      const d = q.side * 26;
      f.put('ul_homestead', f.at + 30, q.side * 36, { face: 'road' });
      f.put('ul_windpump', f.at + 2, d, {});
      f.put('ul_tank', f.at + 9, d + q.side * 3, { face: 'road' });
      for (let i = 0; i < 4; i++) f.put('ul_yards', f.at - 30 + i * 9, q.side * 17, { rot: Math.PI / 2 });
      for (let i = 0; i < 2; i++) f.put('ul_yards', f.at - 34.5 + i * 36, q.side * 21.5, {});
      for (let i = 0; i < 4; i++) f.put('ul_gum', f.at + rr(f.rnd, 10, 60), q.side * rr(f.rnd, 40, 56), {});
      // the wheel turns with the desert wind
      const wheel = new THREE.Mesh(parts.ul_wheel.geometry, parts.ul_wheel.material);
      wheel.castShadow = true;
      f.add(wheel, f.at + 2, d, { y: f.groundY(f.at + 2, d) + 9.4 });
      return { update: ({ t }) => { wheel.rotation.z = t * 1.8; } };
    },
    roadhouse: (f, q) => { f.put('ul_roadhouse', f.at + 14, q.side * (f.half + 17), { face: 'road', y: f.roadY(f.at + 14) - 0.1 }); for (let i = 0; i < 3; i++) f.put('ul_gum', f.at - 6 + i * 20, q.side * (f.half + 26), {}); },
    pump: (f, q) => {
      const d = q.side * 20;
      f.put('ul_windpump', f.at, d, {});
      f.put('ul_tank', f.at + 7, d + q.side * 2, { face: 'road' });
      const wheel = new THREE.Mesh(parts.ul_wheel.geometry, parts.ul_wheel.material);
      f.add(wheel, f.at, d, { y: f.groundY(f.at, d) + 9.4 });
      return { update: ({ t }) => { wheel.rotation.z = t * 1.8; } };
    },
    emus: (f) => {
      const list = [];
      for (let i = 0; i < 7; i++) list.push({ part: 'ul_emu', s: f.at + rr(f.rnd, 0, 26), d: -rr(f.rnd, 8, 22), rot: rr(f.rnd, -0.4, 0.4), scale: rr(f.rnd, 0.85, 1.1), step: cruise(60, 2.2, i * 4) });
      return movers(f, parts, list);
    },
    oaks: (f) => { for (let i = 0; i < 24; i++) f.put(i % 3 ? 'ul_oak' : 'ul_oak2', f.at + rr(f.rnd, -10, 70), (f.rnd() < 0.5 ? -1 : 1) * (f.half + 4 + f.rnd() * 10), { rot: f.rnd() * 6, scale: rr(f.rnd, 0.8, 1.2) }); },
    wildflowers: (f) => {
      for (let i = 0; i < 620; i++) {
        const s = f.at + rr(f.rnd, -10, 80), side = f.rnd() < 0.5 ? -1 : 1, d = side * (f.half + 1.6 + f.rnd() ** 1.5 * 15);
        f.put(['ul_everlast', 'ul_everlast', 'ul_yellowdaisy', 'ul_pinkdaisy'][(Math.floor(s / 7 + Math.abs(d) / 5)) % 4], s, d, { rot: f.rnd() * 6, scale: rr(f.rnd, 0.7, 1.3) });
      }
    },
    katatjuta: (f) => {
      // the domes standing shoulder to shoulder
      const y = f.roadY(f.at) - 2;
      const list = [[0, -300, 0, 1], [122, -318, 1, 1.05], [-118, -305, 2, 1.1], [205, -300, 2, 0.95], [-70, -410, 0, 1.2], [90, -450, 1, 1.3], [285, -350, 0, 0.62], [-210, -370, 1, 0.8]];
      for (const [ds, d, i, k] of list) {
        f.put(`ul_olga${i}`, f.at + 260 + ds, d, { y, scale: k, rot: f.rnd() * 6 });
        const R = [152, 124, 98][i] * k;
        for (let n = 0; n < 16; n++) {
          const a = f.rnd() * TAU, ss = f.at + 260 + ds + Math.cos(a) * R * rr(f.rnd, 0.98, 1.2), dd = d + Math.sin(a) * R * 0.8 * rr(f.rnd, 0.98, 1.2);
          if (dd > -90) continue;
          if (n % 3) f.put(n % 2 ? 'ul_mulga' : 'ul_shrub', ss, dd, { rot: f.rnd() * 6, scale: rr(f.rnd, 1.2, 2.2) });
          else f.put(`ul_stone${n % 2}`, ss, dd, { y: f.roadY(ss) - 1, scale: rr(f.rnd, 3, 8), rot: f.rnd() * 6 });
        }
      }
    },
    walpa: (f) => {
      // two great heads close on either hand, the road running through the gap between them
      for (const [ds, d, i, k] of [[190, -135, 0, 0.68], [250, 128, 1, 0.72], [360, -190, 1, 0.8], [430, 160, 2, 0.8], [560, -125, 2, 0.6]]) {
        f.put(`ul_olga${i}`, f.at + ds, d, { y: f.roadY(f.at) - 3, scale: k, rot: f.rnd() * 6 });
        const R = [152, 124, 98][i] * k;
        for (let n = 0; n < 12; n++) {
          const a = f.rnd() * TAU, ss = f.at + ds + Math.cos(a) * R * rr(f.rnd, 0.95, 1.15), dd = d + Math.sin(a) * R * rr(f.rnd, 0.95, 1.15);
          if (Math.abs(dd) < 9) continue;
          if (n % 2) f.put(n % 4 === 1 ? 'ul_mulga' : 'ul_shrub', ss, dd, { rot: f.rnd() * 6, scale: rr(f.rnd, 1, 2) });
          else f.put(`ul_stone${n % 4 ? 1 : 0}`, ss, dd, { y: f.roadY(ss) - 1, scale: rr(f.rnd, 2, 6), rot: f.rnd() * 6 });
        }
      }
    },
    uluru: (f) => {
      // seen whole, across the plain, from a respectful distance
      // near enough that the desert haze does not swallow it, broadside on so that its whole back shows
      // on the right of the road, where the low sun falls on its face; its long axis runs beside the road
      // (760 m of rock turned across it would straddle the carriageway)
      f.put('ul_uluru', f.at + 1200, 350, { y: f.roadY(f.at) - 1.5, rot: Math.PI / 2 + 0.2 });
      for (let i = 0; i < 80; i++) f.put(i % 4 ? 'ul_mulga' : 'ul_oak', f.at + rr(f.rnd, 150, 800), rr(f.rnd, 30, 80), { rot: f.rnd() * 6, scale: rr(f.rnd, 0.8, 1.3) });
    },
    viewing: (f) => {
      // the sunset viewing ground: campers parked in a row facing the rock
      for (let i = 0; i < 5; i++) f.put('ul_camper', f.at + i * 7, f.half + 7 + (i % 2), { rot: Math.PI / 2 + rr(f.rnd, -0.1, 0.1) });
    },
  };
  P.add('camper', (b) => {
    // a four-wheel-drive camper with its awning out and two folding chairs
    b.box(-1.0, 0.75, -2.3, 1.0, 2.55, 0.9, 'paint#e8e4da');
    b.box(-1.0, 0.75, 0.9, 1.0, 2.05, 2.1, 'paint#d8d4ca');
    b.box(-0.98, 1.5, 1.2, 0.98, 1.98, 2.12, 'window');
    b.box(-1.01, 1.4, -1.7, 1.01, 2.0, -0.7, 'window');
    b.box(-1.05, 0.6, -2.35, 1.05, 0.8, 2.3, 'paint#3a3a3c');
    for (const x of [-0.98, 0.98]) for (const z of [-1.5, 1.45]) { const g = new THREE.CylinderGeometry(0.46, 0.46, 0.34, 16).rotateZ(Math.PI / 2).translate(x, 0.46, z); b.mesh(g, 'paint#17171a'); g.dispose(); b.box(x + Math.sign(x) * 0.18 - 0.02, 0.3, z - 0.16, x + Math.sign(x) * 0.18 + 0.02, 0.62, z + 0.16, 'metal#b8bcc0'); }
    b.quad(V(-1.0, 2.5, -2.0), V(-3.4, 2.2, -2.0), V(-3.4, 2.2, 0.7), V(-1.0, 2.5, 0.7), 'fabric#c8a468', { double: true });
    for (const z of [-2.0, 0.7]) b.cyl(-3.35, 0, z, 0.025, 0.025, 2.22, 'metal#c8c8c4', { seg: 6 });
    for (const z of [-1.3, -0.3]) { b.box(-2.7, 0.45, z - 0.25, -2.2, 0.5, z + 0.25, 'fabric#2a5a4a'); b.box(-2.2, 0.5, z - 0.25, -2.14, 1.0, z + 0.25, 'fabric#2a5a4a'); for (const x of [-2.68, -2.18]) for (const zz of [-0.22, 0.22]) b.beam(V(x, 0, z + zz), V(x, 0.47, z + zz), 0.025, 'metal#8a8a88'); }
  });

  return {
    parts, populate, events,
    update: ({ t, night = 0 }) => {
      clock.value = t;
      // at sunset (and only then) the red rock seems to light from within, as the real one does
      const k = clamp01(1 - Math.abs(night - 0.3) / 0.18);
      red.emissive.setRGB(0.09 * k, 0.018 * k, 0.003 * k);
      conglom.emissive.setRGB(0.08 * k, 0.018 * k, 0.004 * k);
    },
    backdrop(b) {
      // the MacDonnell ranges, long blue-purple walls low on the horizon, far behind
      b.range({ r0: 2600, r1: 3200, na: 480, nr: 14, height: (x, z, th, t) => b.crest(t, x, z) * b.sunGap(th, 0.6) * b.inland(th + 1.9) * Math.max(0, 26 + 70 * b.fbm(x / 1100, z / 1100)) },
        { rock: '#8a4a38', rock2: '#9a5a44', haze: 0.7, bump: 0.6, strata: 0.3 }, -30);
    },
  };
}

const ulFlat = sides(flat({ drop: 0.25, rough: 0.5, scale: 30 }));
const ulDunes = sides(dunes({ from: 16, height: 8, length: 130 }));
// a dry salt lake: a dead-level white crust reaching away from the road
const ulPan = sides(flat({ drop: 0.5, rough: 0.05 }), (s, a, ry, level) => lerp(ry - 0.3, level + 0.14, smooth(16 + 5 * fbm(s / 60), 46, a)) + 0.05 * fbm(s / 17, a / 23));
// low ground stays red; only the dry lake has a pale salt rim
const UL_RED = { verge: ['sand', [1.34, 0.72, 0.5]], land: ['sand', [1.28, 0.66, 0.44]], shore: ['sand', [1.3, 0.7, 0.48]] };

const ULURU = {
  id: 'au-uluru', country: 'Úc', name: 'Uluru – Kata Tjuta', flag: '🇦🇺', continent: 'oceania',
  blurb: 'Trại chăn bò, đụn cát đỏ, hoa dại sa mạc, mái vòm Kata Tjuta và khối đá thiêng Uluru',
  leftHand: true, kind: ['desert'], season: 'spring',
  road: { lanes: 2, laneWidth: 3.3, shoulder: 0.6, surface: 'asphalt', tint: '#ffd9c6', markings: { centre: 'dashed-white', edge: 'white' }, bend: 0.2, height: (s) => 6 + 1.6 * Math.sin(s / 260) + 0.7 * Math.sin(s / 97) },
  water: { level: 2.6, color: '#c8b8b0', mix: 0.85, waves: 0.05 },
  times: { sunset: 6, day: 3, night: 2, dawn: 3 },
  weather: { clear: 9, overcast: 0.6, storm: 0.3 },
  air: { tint: '#e0b49c', mix: 0.08, near: 500, far: 3000 },
  life: [],
  traffic: { density: 0.1, mix: { suv: 3, pickup: 3, camper: 2.5, semiUS: 1.6, bus: 0.5, moto: 0.3 } },
  people: { density: 0.08, dress: ['mũ rộng vành Akubra', 'áo sơ mi vải thô', 'ủng cổ lửng', 'lưới che mặt chống ruồi'], activities: ['chăn bò trên lưng ngựa', 'đổ xăng ở trạm', 'ngắm hoàng hôn cạnh xe cắm trại', 'chụp ảnh từ bãi ngắm'] },
  signs: { style: 'uk', name: 'Uluṟu', alt: 'Northern Territory' },
  authentic: {
    station: 'Trại chăn bò vùng Trung Úc với quạt gió bơm nước và chuồng gỗ',
    animals: 'Kangaroo đỏ, bò thả rông và lạc đà hoang của sa mạc Úc',
    roadhouse: 'Trạm xăng kiêm quán trọ giữa đường hoang',
    pump: 'Quạt gió bơm nước giếng khoan cho gia súc',
    emus: 'Đà điểu emu chạy trên đồng spinifex',
    oaks: 'Sồi sa mạc (desert oak) rủ lá đặc trưng quanh Uluṟu',
    birds: 'Vẹt mào galah, nhạn và đại bàng đuôi nêm',
    wildflowers: 'Sau mưa, hoa cúc giấy nở trắng vàng trên đất đỏ',
    katatjuta: 'Kata Tjuta: quần thể mái vòm đá cuội kết cạnh Uluṟu',
    walpa: 'Con đường lách giữa hai vòm đá',
    uluru: 'Uluṟu, khối sa thạch thiêng của người Anangu, ngắm từ xa (không leo)',
    viewing: 'Bãi ngắm hoàng hôn, xe cắm trại đỗ hàng ngang nhìn về tảng đá',
    meteors: 'Bầu trời đêm sa mạc đầy sao',
    balloons: 'Khinh khí cầu bay lúc bình minh trên sa mạc Trung Úc',
  },
  route: {
    length: 6800, limit: 90, blend: 160,
    segments: [
      { at: 0, id: 'station', name: 'Trại chăn bò giữa đất đỏ', terrain: ulFlat, ground: UL_RED, plants: [
        { kind: 'ul_buffel', per100: 220, d: [4.5, 46] }, { kind: 'ul_spini0', per100: 6, d: [6, 40] }, { kind: 'ul_mulga', per100: 14, d: [9, 140] }, { kind: 'ul_saltbush', per100: 30, d: [6, 60] }, { kind: 'ul_shrub', per100: 7, d: [10, 90] }, { kind: 'ul_gum', per100: 1.2, d: [14, 80] },
      ] },
      { at: 1400, id: 'dunes', name: 'Đụn cát đỏ và spinifex', terrain: ulDunes, ground: UL_RED, plants: [
        { kind: 'ul_spini0', per100: 16, d: [4.5, 30] }, { kind: 'ul_spini1', per100: 14, d: [6, 40] }, { kind: 'ul_spini2', per100: 8, d: [20, 70] }, { kind: 'ul_oak', per100: 4, d: [9, 90] }, { kind: 'ul_shrub', per100: 7, d: [8, 80] }, { kind: 'ul_buffel', per100: 30, d: [4, 20] },
      ] },
      { at: 3000, id: 'katatjuta', name: 'Dưới chân Kata Tjuta', terrain: ulFlat, ground: UL_RED, plants: [
        { kind: 'ul_mulga', per100: 12, d: [8, 130] }, { kind: 'ul_spini0', per100: 10, d: [4.5, 26] }, { kind: 'ul_buffel', per100: 100, d: [4.5, 50] }, { kind: 'ul_shrub', per100: 8, d: [8, 80] }, { kind: 'ul_gum', per100: 0.8, d: [14, 60] },
      ] },
      { at: 4350, id: 'claypan', name: 'Hồ muối cạn', terrain: ulPan, ground: { ...UL_RED, shore: ['sand', [1.9, 1.7, 1.55]] }, plants: [
        { kind: 'ul_saltbush', per100: 26, d: [5, 18] }, { kind: 'ul_spini1', per100: 6, d: [5, 40], side: 'left' }, { kind: 'ul_oak2', per100: 2, d: [8, 60], side: 'left' }, { kind: 'ul_buffel', per100: 30, d: [4, 16] },
      ] },
      { at: 5200, id: 'uluru', name: 'Uluṟu lúc hoàng hôn', terrain: ulFlat, ground: UL_RED, plants: [
        { kind: 'ul_spini0', per100: 14, d: [4.5, 30] }, { kind: 'ul_spini2', per100: 8, d: [8, 50] }, { kind: 'ul_buffel', per100: 120, d: [4.5, 60] }, { kind: 'ul_mulga', per100: 4, d: [20, 60] }, { kind: 'ul_oak', per100: 2.5, d: [9, 40], side: 'right' },
      ] },
    ],
    events: [
      { at: 160, span: 60, kind: 'station', name: 'Trại bò và quạt gió', params: { side: -1 }, clear: [-58, -8] },
      { at: 380, span: 80, kind: 'animals', name: 'Đàn bò thả rông', params: { species: 'cow', d: 20, count: 12 }, clear: [8, 42] },
      { at: 620, span: 60, kind: 'animals', name: 'Kangaroo nhảy trên đồng', params: { species: 'kangaroo', d: -16, count: 12 }, clear: [-32, -7] },
      { at: 830, span: 40, kind: 'birds', name: 'Đàn vẹt mào galah', params: { species: 'cockatoo', d: 12, count: 24 } },
      { at: 1050, span: 30, kind: 'roadhouse', name: 'Trạm roadhouse', params: { side: -1 }, clear: [-32, -5], lead: 600 },
      { at: 1280, span: 30, kind: 'pump', name: 'Giếng khoan và bồn nước', params: { side: 1 }, clear: [8, 34] },
      { at: 1500, span: 40, kind: 'emus', name: 'Đàn emu', clear: [-26, -6] },
      { at: 1740, span: 80, kind: 'oaks', name: 'Rặng sồi sa mạc', clear: [-4, 4] },
      { at: 1970, span: 80, kind: 'wildflowers', name: 'Hoa dại sau mưa', clear: [-4, 4] },
      { at: 2200, span: 60, kind: 'animals', name: 'Lạc đà hoang', params: { species: 'camel', d: 30, count: 9 }, clear: [14, 56] },
      { at: 2420, span: 40, kind: 'birds', name: 'Đại bàng đuôi nêm', params: { species: 'eagle', d: -30, count: 3 } },
      { at: 2640, span: 60, kind: 'animals', name: 'Kangaroo đỏ', params: { species: 'kangaroo', d: 15, count: 9 }, clear: [7, 30] },
      { at: 2860, span: 80, kind: 'oaks', name: 'Bóng sồi trên đụn cát', clear: [-4, 4] },
      { at: 3100, span: 60, kind: 'katatjuta', name: 'Kata Tjuta', lead: 1300, trail: 900 },
      { at: 3330, span: 80, kind: 'wildflowers', name: 'Thảm cúc giấy', clear: [-4, 4] },
      { at: 3560, span: 60, kind: 'animals', name: 'Kangaroo dưới mái vòm', params: { species: 'kangaroo', d: -17, count: 8 }, clear: [-32, -7] },
      { at: 3800, span: 100, kind: 'walpa', name: 'Giữa hai vòm đá', lead: 900, trail: 700, clear: [-30, -6] },
      { at: 4040, span: 40, kind: 'birds', name: 'Đàn nhạn lượn', params: { species: 'swallow', d: -10, count: 30 } },
      { at: 4230, span: 80, kind: 'oaks', name: 'Rừng mulga và sồi', clear: [-4, 4] },
      { at: 4480, span: 40, kind: 'emus', name: 'Emu bên hồ muối', clear: [-26, -6] },
      { at: 4700, span: 40, kind: 'balloons', name: 'Khinh khí cầu trên sa mạc', params: { count: 4, d: -160 } },
      { at: 4920, span: 40, kind: 'pump', name: 'Giếng nước cuối đường', params: { side: -1 }, clear: [-34, -8] },
      { at: 5130, span: 40, kind: 'birds', name: 'Đàn galah chiều', params: { species: 'cockatoo', d: 14, count: 20 } },
      { at: 5380, span: 60, kind: 'uluru', name: 'Uluṟu', lead: 1900, trail: 1500 },
      { at: 5600, span: 80, kind: 'wildflowers', name: 'Hoa dại dưới chân đá thiêng', clear: [-4, 4] },
      { at: 5830, span: 60, kind: 'animals', name: 'Lạc đà trên đường chân trời', params: { species: 'camel', d: 36, count: 8 }, clear: [18, 60] },
      { at: 6060, span: 40, kind: 'viewing', name: 'Bãi ngắm hoàng hôn', clear: [4, 13] },
      { at: 6300, span: 60, kind: 'animals', name: 'Kangaroo lúc chạng vạng', params: { species: 'kangaroo', d: -18, count: 8 }, clear: [-34, -8] },
      { at: 6500, span: 40, kind: 'meteors', name: 'Sao băng trên sa mạc' },
      { at: 6700, span: 30, kind: 'birds', name: 'Đại bàng cuối ngày', params: { species: 'eagle', d: 26, count: 2 } },
    ],
  },
  init: uluruInit,
};

/* ################################ BORA BORA: Vaitape, the lagoon road, the valleys and Matira ################################ */
const PF_WALL = ['#f8f4e8', '#c8a878', '#f8dc9c', '#f4bcae', '#b8875a', '#bcdcec'];
function fare(b, v, rnd) {
  // an island house on a low plinth: painted walls, louvred windows all round, a verandah across the front
  // under a tin roof (or plaited pandanus), a few steps and a garden of hibiscus
  const w = [8, 6.5, 9.5, 7, 8.5, 6][v % 6], d = [5.5, 5, 6, 5.5, 5, 4.5][v % 6], H = 3.15, floor = 0.45;
  const wall = `${v === 1 || v === 4 ? 'wood' : 'plaster'}${PF_WALL[v % 6]}`, trim = 'wood#f6f2ea';
  const roof = v === 1 ? 'thatch#b08c58' : ['metal#b8442c', 'metal#3a7a5a', 'metal#4a78a8', 'metal#a8a49a', 'metal#8a3a30'][[0, 0, 1, 2, 3, 4][v % 6]];
  const shut = ['shutters#3a7a6a', 'shutters#f0ece0', 'shutters#b8503a', 'shutters#3a6a9a', 'shutters#7a5a3a', 'shutters#e8c868'][v % 6];
  b.box(-w / 2 - 0.1, -0.7, -d / 2 - 0.1, w / 2 + 0.1, floor, d / 2 + 0.05, 'rubble#8a847a');
  b.box(-w / 2, floor, d / 2 - 0.05, w / 2, floor + 0.1, d / 2 + 1.75, 'wood#a8845c', { bottom: true });
  for (let x = -w / 2 + 0.2; x <= w / 2; x += (w - 0.4) / 3) b.box(x - 0.1, -0.6, d / 2 + 1.55, x + 0.1, floor, d / 2 + 1.75, 'stone#8a847a');
  b.facade({ x0: -w / 2, x1: w / 2, y0: floor, z: d / 2, floors: 1, fh: H - floor, bays: w > 8 ? 4 : 3, wall, win: shut, ww: 0.56, wh: 0.58, frame: trim, door: 1, doorFill: ['door#7a4a2a', 'door#2a5a6a', 'door#e8e0cc'][v % 3], cornice: false });
  for (const s of [-1, 1]) b.at(s * w / 2, 0, 0, s * Math.PI / 2, () => b.facade({ x0: -d / 2, x1: d / 2, y0: floor, z: 0, floors: 1, fh: H - floor, bays: 2, wall, win: shut, ww: 0.46, wh: 0.52, frame: trim, cornice: false }));
  b.quad(V(w / 2, floor, -d / 2), V(-w / 2, floor, -d / 2), V(-w / 2, H, -d / 2), V(w / 2, H, -d / 2), wall);
  for (const x of [-w / 2, w / 2]) for (const z of [-d / 2, d / 2]) b.box(x - 0.08, floor, z - 0.08, x + 0.08, H, z + 0.08, trim);
  if (v % 6 === 0 || v % 6 === 3) b.gable(0, H, 0, w, d, 1.7, roof, { wall, over: 0.6 });
  else b.hip(0, H, 0, w, d, v === 1 ? 2.4 : 1.6, roof, { over: 0.6 });
  // the verandah roof, its posts and rail
  b.quad(V(-w / 2 - 0.35, 2.55, d / 2 + 2.25), V(w / 2 + 0.35, 2.55, d / 2 + 2.25), V(w / 2 + 0.3, H - 0.05, d / 2 + 0.3), V(-w / 2 - 0.3, H - 0.05, d / 2 + 0.3), roof, { double: true });
  b.box(-w / 2 - 0.35, 2.44, d / 2 + 2.2, w / 2 + 0.35, 2.58, d / 2 + 2.28, trim);
  for (let x = -w / 2 + 0.1; x <= w / 2; x += (w - 0.2) / 3) b.box(x - 0.06, floor, d / 2 + 1.62, x + 0.06, 2.55, d / 2 + 1.74, trim);
  b.railing(V(-w / 2, floor + 0.1, d / 2 + 1.7), V(-1, floor + 0.1, d / 2 + 1.7), 0.8, trim, { gap: 0.28 });
  b.railing(V(1, floor + 0.1, d / 2 + 1.7), V(w / 2, floor + 0.1, d / 2 + 1.7), 0.8, trim, { gap: 0.28 });
  for (let i = 0; i < 2; i++) b.box(-0.8, -0.3, d / 2 + 1.75 + i * 0.3, 0.8, floor - 0.02 - i * 0.2, d / 2 + 2.05 + i * 0.3, 'stone#b8b0a0');
  // flower bushes against the plinth and a pareo over the rail
  for (let i = 0; i < 9; i++) {
    const x = (rnd() < 0.5 ? -1 : 1) * rr(rnd, 1.3, w / 2 + 0.2), z = d / 2 + 2.05 + rnd() * 0.35, r = rr(rnd, 0.24, 0.42);
    b.lathe(x, -0.1, z, [[r * 0.5, 0], [r, r * 0.7], [r * 0.8, r * 1.3], [0.04, r * 1.7]], pick(rnd, ['leaf#2e6a2c', 'leaf#3a7a30', 'leaf#27602e']), { seg: 6, flat: true });
    const f = pick(rnd, ['#e8201c', '#f4508a', '#f8c81c', '#ffffff']);
    for (let k = 0; k < 5; k++) { const a = rnd() * TAU, y = -0.1 + r * rr(rnd, 0.7, 1.5); ball(b, x + Math.cos(a) * r * 0.75, y, z + Math.sin(a) * r * 0.75, 0.065, `paint${f}`, { seg: 5, steps: 3, sy: 0.55 }); }
  }
  if (rnd() < 0.6) b.quad(V(-w / 2 + 0.5, 1.3, d / 2 + 1.78), V(-w / 2 + 1.5, 1.3, d / 2 + 1.78), V(-w / 2 + 1.5, 0.5, d / 2 + 1.86), V(-w / 2 + 0.5, 0.5, d / 2 + 1.86), `fabric${pick(rnd, ['#e8342a', '#1c7ac8', '#f2a81c', '#8a3ab0'])}`, { double: true });
}
function templeRed(b) {
  // the village church: white walls, a steep red roof and a square tower with its spire
  const white = 'plaster#f6f2e8', red = 'metal#b82c1c';
  b.box(-5, -0.5, -14, 5, 5, 0, white);
  b.at(0, 0, -7, Math.PI / 2, () => b.gable(0, 5, 0, 14, 10, 3.6, red, { wall: white, over: 0.5 }));
  for (let z = -12; z < -1; z += 2.6) for (const s of [-1, 1]) { b.box(s * 5 - 0.04, 1.2, z - 0.55, s * 5 + 0.04, 3.6, z + 0.55, 'shutters#8a2a22'); }
  b.box(-2, -0.5, 0, 2, 10, 3.4, white);
  b.opening(-1, 0.1, 1, 3.0, 3.41, 'door#8a2a1c', { wall: white, depth: 0.18 });
  b.opening(-0.6, 6.4, 0.6, 8.6, 3.41, 'archwindow', { wall: white, depth: 0.14 });
  b.box(-2.3, 10, -0.3, 2.3, 10.35, 3.7, white);
  b.pyramid(0, 10.35, 1.7, 4.2, 4.0, 6.2, red);
  b.cyl(0, 16.4, 1.7, 0.05, 0.05, 1.4, 'metal#e8e4d8', { seg: 5 }); b.box(-0.35, 17.2, 1.68, 0.35, 17.3, 1.72, 'metal#e8e4d8');
}
function bungalow(b, v, rnd) {
  // the overwater bungalow: stilts into the lagoon, plank deck, steep pandanus roof, steps down to the water
  const wood = 'wood#8a6444';
  for (const x of [-3, 0, 3]) for (const z of [-2.6, 0.4, 3.4]) b.cyl(x, -3.5, z, 0.14, 0.12, 4.4, 'wood#6a4e36', { seg: 7 });
  b.box(-3.6, 0.9, -3.1, 3.6, 1.1, 4.2, wood, { bottom: true });
  b.facade({ x0: -3, x1: 3, y0: 1.1, z: 1.6, floors: 1, fh: 2.5, bays: 3, wall: 'wood#c8a070', win: 'window', ww: 0.72, wh: 0.74, frame: 'wood#5a3a24', cornice: false });
  b.box(-3, 1.1, -2.6, 3, 3.6, 1.58, 'wood#b89060');
  for (let x = -2.9; x < 3; x += 0.3) b.box(x, 1.1, -2.62, x + 0.04, 3.6, -2.6, 'wood#8a6a44');
  b.hip(0, 3.6, -0.5, 6.2, 4.4, 2.9, 'thatch#a8844e', { over: 0.9, sag: 0.08 });
  b.cyl(0, 6.4, -0.5, 0.2, 0.05, 0.7, 'thatch#7a5c34', { seg: 7 });
  b.railing(V(-3.55, 1.1, 4.15), V(1.2, 1.1, 4.15), 0.9, wood, { gap: 0.5 });
  for (const x of [1.7, 2.7]) b.beam(V(x, -0.6, 5.6), V(x, 1.9, 4.2), 0.07, wood);
  for (let i = 0; i < 6; i++) b.box(1.72, 0.9 - i * 0.28, 4.25 + i * 0.22, 2.68, 0.96 - i * 0.28, 4.55 + i * 0.22, wood);
  if (rnd() < 0.6) { b.box(-2.6, 1.1, 2.5, -1.9, 1.45, 3.8, 'fabric#f4f0e6'); b.box(-2.55, 1.45, 2.5, -1.95, 1.75, 2.9, 'fabric#2a8ab8'); }
  b.box(-3.1, 2.9, 1.66, -2.94, 3.1, 1.82, { l: 'paint', c: '#ffd890', glow: 2.2 });
  b.box(2.94, 2.9, 1.66, 3.1, 3.1, 1.82, { l: 'paint', c: '#ffd890', glow: 2.2 });
}
function boardwalk(b) {
  // one 6 m bay of the plank walkway on stilts, running along z
  for (let z = 0; z < 6; z += 0.4) b.box(-1.1, 0.95, z, 1.1, 1.06, z + 0.34, z % 1.2 < 0.5 ? 'wood#9a7450' : 'wood#a8845c');
  for (const x of [-0.95, 0.95]) { b.cyl(x, -3, 0.2, 0.1, 0.09, 4, 'wood#6a4e36', { seg: 6 }); b.box(x - 0.06, 0.8, 0, x + 0.06, 0.95, 6, 'wood#6a4e36'); b.box(x - 0.04, 1.06, 0.15, x + 0.04, 2.0, 0.23, 'wood#8a6444'); b.beam(V(x, 1.96, 0.19), V(x, 1.96, 6.19), 0.035, 'thatch#c8a868'); }
}
function vaa(b, v) {
  // the outrigger canoe: slim hull, the float on two curved booms
  const c = ['#d8281c', '#f4f0e6', '#f2b41c'][v];
  b.hull(0, -0.18, 0, 7.6, 0.62, 0.5, `paint${c}`, { sheer: 0.16, rim: 'wood#5a3a22', deck: 'wood#a8845c' });
  b.hull(0, -0.1, 1.7, 4.4, 0.24, 0.24, `paint${c}`, { sheer: 0.08, rim: 'wood#5a3a22', deck: `paint${c}` });
  for (const x of [-1.5, 1.4]) tube(b, [V(x, 0.36, -0.2), V(x, 0.66, 0.6), V(x, 0.56, 1.3), V(x, 0.14, 1.7)], 0.045, 0.04, 'wood#7a5230', 6);
  b.beam(V(-2.4, 0.42, -0.1), V(-0.9, 0.5, 0.1), 0.04, 'wood#c8a068'); b.box(-2.7, 0.4, -0.2, -2.4, 0.43, 0.02, 'wood#c8a068');
}
function fruitStall(b, rnd) {
  // roadside fruit on a rack under palm thatch: banana hands, breadfruit, pineapples, coconuts
  for (const x of [-1.6, 1.6]) for (const z of [-0.6, 0.6]) b.cyl(x, -0.2, z, 0.06, 0.06, 2.4, 'wood#7a5a3a', { seg: 6 });
  b.hip(0, 2.2, 0, 3.6, 1.7, 0.8, 'thatch#a89058', { over: 0.3 });
  b.box(-1.55, 0.82, -0.55, 1.55, 0.9, 0.55, 'wood#9a7450', { bottom: true });
  for (let i = 0; i < 9; i++) { const x = rr(rnd, -1.35, -0.3), z = rr(rnd, -0.35, 0.35); b.lathe(x, 0.9, z, [[0.05, 0], [0.1, 0.07], [0.1, 0.22], [0.05, 0.28]], 'paint#c8901c', { seg: 8 }); for (let k = 0; k < 5; k++) b.blade(V(x - 0.02, 1.17, z), V(x + 0.02, 1.17, z), V(x + Math.cos(k * 1.26) * 0.08, 1.33, z + Math.sin(k * 1.26) * 0.08), 'paint#4a7a32'); }
  for (let i = 0; i < 8; i++) ball(b, rr(rnd, -0.1, 0.6), 1.02, rr(rnd, -0.35, 0.35), 0.13, pick(rnd, ['paint#7a9a2a', 'paint#8aa83a', 'paint#5a8a2a']), { seg: 9, steps: 6 });
  for (let i = 0; i < 6; i++) ball(b, rr(rnd, 0.8, 1.35), 1.02, rr(rnd, -0.3, 0.3), 0.14, 'paint#6a5a26', { seg: 8, steps: 6, sy: 1.15 });
  for (let h = 0; h < 5; h++) { const x = -1.3 + h * 0.65; b.beam(V(x, 2.2, 0.62), V(x, 1.95, 0.62), 0.015, 'thatch#8a7040'); for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU * 2, y = 1.9 - i * 0.022; tube(b, [V(x + Math.cos(a) * 0.04, y, 0.62 + Math.sin(a) * 0.04), V(x + Math.cos(a) * 0.12, y - 0.04, 0.62 + Math.sin(a) * 0.12), V(x + Math.cos(a) * 0.14, y + 0.07, 0.62 + Math.sin(a) * 0.14)], 0.027, 0.012, i < 5 ? 'paint#8aaa2a' : 'paint#e8c01c', 5); } }
}
function pareoLine(b, rnd) {
  for (const x of [-4, 4]) b.cyl(x, -0.2, 0, 0.06, 0.05, 2.6, 'wood#8a6a48', { seg: 6 });
  b.beam(V(-4, 2.3, 0), V(4, 2.3, 0), 0.025, 'thatch#c8a868');
  for (let i = 0; i < 6; i++) {
    const x = -3.8 + i * 1.3, c = pick(rnd, ['#e8342a', '#0a8ac8', '#f2a81c', '#8a3ab0', '#10a070', '#e8507a']);
    b.quad(V(x, rr(rnd, 0.5, 0.75), 0.12), V(x + 1.1, rr(rnd, 0.5, 0.75), 0.06), V(x + 1.1, 2.3, 0), V(x, 2.3, 0), `fabric${c}`, { double: true });
    for (let k = 0; k < 7; k++) { const fx = x + rr(rnd, 0.18, 0.92), fy = rr(rnd, 0.85, 2.0); for (let q = 0; q < 5; q++) { const a = (q / 5) * TAU; b.blade(V(fx - Math.sin(a) * 0.035, fy + Math.cos(a) * 0.035, 0.14), V(fx + Math.sin(a) * 0.035, fy - Math.cos(a) * 0.035, 0.14), V(fx + Math.cos(a) * 0.13, fy + Math.sin(a) * 0.13, 0.14), 'fabric#f4f0e4'); } }
  }
}
function marae(b, rnd) {
  // an ancient stone ceremonial platform with its standing stones, kept among the trees
  for (let x = -7; x < 7; x += 0.75) for (let z = -4; z < 4; z += 0.8) b.box(x + rr(rnd, -0.05, 0.05), -0.4, z, x + 0.72, 0.1 + rr(rnd, -0.04, 0.06), z + 0.76, pick(rnd, ['rubble#5a5a56', 'rubble#66645e', 'rubble#4e504c']));
  for (let x = -6; x < 6; x += rr(rnd, 0.7, 1.1)) { const h = rr(rnd, 0.7, 2.0), w = rr(rnd, 0.35, 0.65); prism(b, [[-3.6, 0.1], [-3.2, 0.1], [-3.28, h], [-3.55, h * 0.92]], x, x + w, 'rubble#54544e'); }
}
function hibiscus(b, v, far) {
  const r = rng(80 + v), flower = ['#e8201c', '#f4508a', '#f8a81c'][v];
  if (far) {
    b.lathe(0, -0.1, 0, [[0.45, 0], [0.8, 0.45], [0.55, 0.9], [0.05, 1.1]], 'leaf#2c6a30', { seg: 6, flat: true });
    for (let i = 0; i < 6; i++) { const a = r() * TAU, y = 0.3 + r() * 0.6; b.blade(V(Math.cos(a) * 0.75, y, Math.sin(a) * 0.75), V(Math.cos(a + 0.2) * 0.75, y, Math.sin(a + 0.2) * 0.75), V(Math.cos(a + 0.1) * 0.78, y + 0.15, Math.sin(a + 0.1) * 0.78), `paint${flower}`); }
    return;
  }
  b.lathe(0, -0.1, 0, [[0.2, 0], [0.42, 0.3], [0.38, 0.6], [0.18, 0.8], [0.04, 0.86]], 'leaf#2a5c2a', { seg: 7, flat: true });
  for (let i = 0; i < 210; i++) {
    const a = r() * TAU, e = r() * Math.PI / 2, k = 0.45 + r() * 0.64;
    const p = V(Math.cos(a) * Math.cos(e) * k, 0.1 + Math.sin(e) * k * 1.1, Math.sin(a) * Math.cos(e) * k), out = V(Math.cos(a) * 0.19, 0.06 * (r() - 0.3), Math.sin(a) * 0.19), side = V(-Math.sin(a) * 0.095, 0.03, Math.cos(a) * 0.095);
    b.quad(p.clone(), p.clone().add(out.clone().multiplyScalar(0.55)).add(side), p.clone().add(out), p.clone().add(out.clone().multiplyScalar(0.45)).sub(side), pick(r, ['leaf#2a6a2c', 'leaf#3a7a30', 'leaf#1e5a28']), { double: true });
  }
  for (let i = 0; i < 18; i++) {
    const a = r() * TAU, e = 0.2 + r() * 1.1, p = V(Math.cos(a) * Math.cos(e) * 0.95, 0.2 + Math.sin(e) * 1.02, Math.sin(a) * Math.cos(e) * 0.95), n = V(Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e));
    const u = V(-Math.sin(a), 0, Math.cos(a)), w = n.clone().cross(u);
    for (let q = 0; q < 5; q++) {
      const t = (q / 5) * TAU, d = u.clone().multiplyScalar(Math.cos(t)).addScaledVector(w, Math.sin(t)), s = u.clone().multiplyScalar(-Math.sin(t)).addScaledVector(w, Math.cos(t)).multiplyScalar(0.042);
      const tip = p.clone().addScaledVector(d, 0.082).addScaledVector(n, 0.03);
      b.quad(p.clone(), tip.clone().sub(s), tip.clone().addScaledVector(d, 0.02), tip.clone().add(s), `paint${flower}`, { double: true });
    }
    b.beam(p, p.clone().addScaledVector(n, 0.13), 0.012, 'paint#f8e040');
  }
}
// a copra dryer: split coconuts on a raised slatted floor, the tin roof rolled half back off them,
// husks and whole nuts heaped beside it
function copraDryer(b, rnd) {
  for (const x of [-3.2, -1, 1.2, 3.4]) for (const z of [-1.4, 1.4]) b.box(x - 0.09, -0.3, z - 0.09, x + 0.09, 0.85, z + 0.09, 'wood#6a5036');
  b.box(-3.4, 0.8, -1.55, 3.6, 0.92, 1.55, 'wood#8a6a48', { bottom: true });
  for (let i = 0; i < 260; i++) {
    const x = rr(rnd, -3.2, 3.4), z = rr(rnd, -1.35, 1.35), r = rr(rnd, 0.09, 0.14);
    b.lathe(x, 0.92, z, [[r, 0], [r * 0.8, r * 0.5], [0.02, r * 0.62]], pick(rnd, ['paint#e8e0cc', 'paint#d8c8a8', 'wood#7a5230', 'wood#8a6038']), { seg: 6 });
  }
  for (const x of [-3.5, 0.4]) for (const z of [-1.75, 1.75]) b.box(x - 0.06, -0.3, z - 0.06, x + 0.06, 1.75, z + 0.06, 'wood#5a4430');
  b.quad(V(-3.7, 1.75, 1.95), V(0.6, 1.75, 1.95), V(0.6, 2.25, 0), V(-3.7, 2.25, 0), 'metal#a8603c', { double: true });
  b.quad(V(0.6, 1.75, -1.95), V(-3.7, 1.75, -1.95), V(-3.7, 2.25, 0), V(0.6, 2.25, 0), 'metal#a8603c', { double: true });
  for (let i = 0; i < 46; i++) { const a = rnd() * TAU, k = Math.sqrt(rnd()) * 1.2, x = 5.2 + Math.cos(a) * k, z = 0.3 + Math.sin(a) * k; ball(b, x, 0.12 + Math.max(0, 1.2 - k) * rr(rnd, 0, 0.55), z, 0.16, pick(rnd, ['wood#8a6a3c', 'wood#6a4a2a', 'thatch#a89058', 'leaf#7a8a2a']), { seg: 7, steps: 4, sy: 1.15 }); }
}
// le truck: the old island bus, a lorry cab with a long painted wooden body open at the sides (front is -z)
function leTruck(b) {
  const red = 'paint#c8341c', yellow = 'paint#f2b81c', wood = 'wood#a8743c', trim = 'paint#f4ecd8', dark = 'paint#1c1e20';
  const glass = { l: 'glass', c: '#4a6068' };
  // the cab: rounded bonnet, raked screen, roof, doors with their windows
  prism(b, [[-4.35, 0.62], [-4.38, 1.34], [-4.2, 1.48], [-3.45, 1.56], [-3.1, 2.42], [-2.4, 2.5], [-2.4, 0.62]], -1.04, 1.04, red, { bevel: 0.12 });
  b.quad(V(0.9, 1.66, -3.46), V(-0.9, 1.66, -3.46), V(-0.84, 2.3, -3.2), V(0.84, 2.3, -3.2), glass, { double: true });
  b.beam(V(0, 1.66, -3.47), V(0, 2.3, -3.21), 0.05, dark);
  for (const x of [-1.05, 1.05]) {
    b.quad(V(x, 1.62, -3.3), V(x, 1.62, -2.55), V(x, 2.28, -2.55), V(x, 2.28, -3.05), glass, { double: true });
    b.box(x - 0.015, 0.8, -3.36, x + 0.015, 0.84, -2.5, dark); b.box(x - 0.02, 1.42, -2.72, x + 0.02, 1.48, -2.56, 'metal#d0d4d8');
    b.beam(V(x, 1.7, -3.38), V(x * 1.2, 1.72, -3.5), 0.035, dark); b.box(x * 1.22 - 0.05, 1.56, -3.54, x * 1.22 + 0.05, 1.92, -3.46, dark);
  }
  // grille, bumper, headlamps, plate
  b.box(-0.52, 0.86, -4.43, 0.52, 1.3, -4.38, dark);
  for (let y = 0.92; y < 1.28; y += 0.08) b.box(-0.5, y, -4.455, 0.5, y + 0.022, -4.43, 'metal#c8ccd0');
  b.box(-1.12, 0.55, -4.54, 1.12, 0.78, -4.34, 'metal#b8bcc0');
  for (const x of [-0.78, 0.78]) { const g = new THREE.CylinderGeometry(0.13, 0.13, 0.08, 14).rotateX(Math.PI / 2).translate(x, 1.1, -4.42); b.mesh(g, { l: 'paint', c: '#fff4d0', glow: 1.2 }); g.dispose(); }
  b.box(-0.24, 0.6, -4.56, 0.24, 0.74, -4.54, trim);
  // the body: a painted skirt with panels, open above it, benches along both sides
  b.box(-1.15, 0.72, -2.32, 1.15, 1.45, 3.6, yellow);
  b.box(-1.17, 1.4, -2.34, 1.17, 1.52, 3.62, red, { bottom: true });
  b.box(-1.17, 0.68, -2.34, 1.17, 0.8, 3.62, red, { bottom: true });
  for (let i = 0; i < 6; i++) {
    const z = -2.2 + i * 0.97;
    for (const x of [-1.165, 1.165]) {
      b.box(x - 0.012, 0.9, z, x + 0.012, 1.3, z + 0.72, ['paint#2a7a8a', 'paint#c8341c', 'paint#2a8a4a'][i % 3]);
      b.box(x - 0.018, 1.04, z + 0.22, x + 0.018, 1.17, z + 0.5, trim);
    }
  }
  for (let z = -2.3; z <= 3.6; z += 0.983) for (const x of [-1.11, 1.11]) b.box(x - 0.04, 1.52, z - 0.04, x + 0.04, 2.72, z + 0.04, wood);
  for (const x of [-1.12, 1.12]) { b.box(x - 0.025, 1.82, -2.3, x + 0.025, 1.9, 3.6, wood); b.box(x - 0.04, 2.56, -2.32, x + 0.04, 2.72, 3.62, trim); }
  for (const x of [-0.82, 0.82]) { b.box(x - 0.24, 1.52, -1.9, x + 0.24, 1.66, 3.35, wood); b.box(x + (x > 0 ? 0.18 : -0.24), 1.66, -1.9, x + (x > 0 ? 0.24 : -0.18), 2.15, 3.35, wood); }
  b.box(-1.12, 1.52, -2.34, 1.12, 2.72, -2.28, wood);
  b.quad(V(0.8, 1.9, -2.36), V(-0.8, 1.9, -2.36), V(-0.8, 2.4, -2.36), V(0.8, 2.4, -2.36), glass);
  b.box(-1.25, 2.72, -2.6, 1.25, 2.86, 3.8, trim, { bottom: true });
  b.box(-1.18, 2.86, -2.45, 1.18, 2.96, 3.68, red);
  b.box(-1.2, 2.72, -2.66, 1.2, 2.98, -2.6, yellow);
  // the back step and rail
  b.box(-0.9, 0.42, 3.62, 0.9, 0.5, 4.0, 'metal#5a5e60');
  for (const x of [-0.5, 0.5]) b.beam(V(x, 0.5, 3.66), V(x, 2.6, 3.66), 0.04, 'metal#d0d4d8');
  for (const x of [-1.0, 1.0]) for (const z of [-3.45, 2.3]) {
    const g = new THREE.CylinderGeometry(0.47, 0.47, 0.3, 18).rotateZ(Math.PI / 2).translate(x, 0.47, z); b.mesh(g, 'paint#17171a'); g.dispose();
    const h = new THREE.CylinderGeometry(0.22, 0.22, 0.32, 12).rotateZ(Math.PI / 2).translate(x, 0.47, z); b.mesh(h, 'metal#c8ccd0'); h.dispose();
    b.box(x - 0.2, 0.98, z - 0.6, x + 0.2, 1.04, z + 0.6, dark);
  }
  for (const x of [-0.92, 0.92]) b.box(x - 0.1, 0.82, 3.6, x + 0.1, 1.02, 3.65, { l: 'paint', c: '#e8201c', glow: 1 });
}
function raySkin() {
  // a stingray gliding over the white sand
  const top = '#4a4a48';
  const g = surface(36, 10, (u, v) => {
    const a = u * TAU, r = v, c = Math.cos(a), s = Math.sin(a);
    const wing = 0.75 * (1 / (Math.abs(c) + Math.abs(s) * 1.25));
    return V(c * wing * r * 1.15, 0.1 * (1 - r ** 0.6) * (s > 0 ? 1 : 0.85), s * wing * r * 1.05);
  }, top);
  const tail = new THREE.CylinderGeometry(0.004, 0.035, 1.1, 5).rotateX(-Math.PI / 2).translate(0, 0.02, -1.1);
  return [g, tail];
}

async function boraboraInit(assets, kit) {
  const P = partsFor(kit, 'bb'), parts = P.parts;
  const board = boardMaker(kit);
  const s1 = board(['MAGASIN', 'Faré Tahitien'], { w: 3, h: 0.85, bg: '#0a5a7a', fg: '#f4f0e0', lit: 0.3 });
  for (let v = 0; v < 6; v++) { P.add(`fare${v}`, (b) => fare(b, v, kit.rng(501 + v))); await kit.breathe(); }
  P.add('church', (b) => templeRed(b));
  for (let v = 0; v < 2; v++) P.add(`bung${v}`, (b) => bungalow(b, v, kit.rng(511 + v)));
  P.add('walk', (b) => boardwalk(b));
  for (let v = 0; v < 3; v++) P.add(`vaa${v}`, (b) => vaa(b, v));
  await kit.breathe();
  P.add('fruit', (b) => fruitStall(b, kit.rng(521)));
  P.add('pareo', (b) => pareoLine(b, kit.rng(523)));
  P.add('copra', (b) => copraDryer(b, kit.rng(527)));
  P.add('marae', (b) => marae(b, kit.rng(525)));
  for (let v = 0; v < 3; v++) { P.lod(`hib${v}`, (b, far) => hibiscus(b, v, far), { castShadow: false }); await kit.breathe(); }
  P.add('shop', (b) => { fare(b, 1, kit.rng(9)); b.sign(s1, 0, 3.0, 4.95, { width: 3 }); });
  P.add('truck', (b) => leTruck(b));
  parts.bb_letruck = parts.bb_truck;
  const [rayBody, rayTail] = raySkin();
  P.add('ray', (b) => { b.mesh(rayBody, 'paint#55534c'); b.mesh(rayTail, 'paint#3a3834'); }, { castShadow: false });
  rayBody.dispose(); rayTail.dispose();
  await kit.breathe();

  const basalt = rockMat({ key: 'basalt', bed: 0.1, grain: 0.65, streak: 0.35, streakScale: [0.8, 0.07, 0.8], lichen: 0.5, scale: 2 });
  for (let i = 0; i < 2; i++) P.mesh(`rock${i}`, boulder(191 + i, 1, 0.8, 1, { colour: ['#56524a', '#64605a'][i], facets: 0.5, rough: 0.18 }), basalt);

  P.forest('coco', { species: 'palm', h: 11, tint: '#d8f0a8' });
  P.forest('coco2', { species: 'palm', h: 7.5, tint: '#c8e898' });
  P.forest('banana', { species: 'banana', h: 3.4 });
  P.forest('bread', { species: 'broad', h: 9, w: 1.2, tint: '#4a8a40' });
  P.forest('jungle', { species: 'broad', h: 7, tint: '#5a9a48' });
  P.forest('pandan', { species: 'treefern', h: 4.5, tint: '#c0e080' });
  P.forest('tiare', { species: 'frangipani', h: 3.6 });
  P.forest('flame', { species: 'flame', h: 8, w: 1.3 });
  P.forest('shrub', { species: 'bush', h: 1.4, w: 1.2, tint: '#68b050' });
  P.tuft('grass', { clump: 'grass_a', h: 0.3, w: 1.1, tint: '#98e070' });
  P.tuft('blooms', { clump: 'daisy', h: 0.28, tint: '#ffffff' });

  // The lagoon is shallow for a long way out and the white sand shines up through it: a clear turquoise
  // sheet laid just over the sea, palest at the beach and fading into the deeper blue
  const shallow = kit.own(sheetMaterial());
  const lagoonSheet = (f) => waterSheet(f, shallow, (s) => 6.4 + 1.6 * fbm(s / 40) + 7,
    [[-0.4, '#d8fff0', 0.0], [1.2, '#9ff4e2', 0.62], [7, '#3fe0d4', 0.78], [20, '#10c4cc', 0.74], [42, '#0a9ac0', 0.6], [95, '#0a78a8', 0.0]]);

  const populate = (f) => {
    const id = f.segmentAt(f.s0 + 40).id;
    if (id !== 'valley') lagoonSheet(f);
    if (id === 'lagoon' || id === 'matira') {
      // gardens and homes along the mountain side of the road
      for (let s = f.s0 + 8; s < f.s0 + 80; s += 21) {
        const d = f.half + 9 + f.rnd() * 6, q = s + rr(f.rnd, -5, 5);
        if (f.rnd() < (id === 'matira' ? 0.35 : 0.42) && f.free(q, d, 4)) f.put(`bb_fare${f.rnd() * 6 | 0}`, q, d, { face: 'road', rot: rr(f.rnd, -0.3, 0.3), y: f.roadY(q) - 0.05 });
        else if (f.free(q, d, 2)) { f.put('bb_banana', q, d, { rot: f.rnd() * 6 }); f.put('bb_banana', q + 3, d + 2, { rot: f.rnd() * 6, scale: 0.8 }); }
      }
      // hibiscus along the garden edges: clumps of every size, with breaks for paths and banana stands
      for (let s = f.s0 + 1.5; s < f.s0 + 80; s += rr(f.rnd, 1.6, 4.6)) {
        if (Math.floor(s / 31) % 3 === 2 || f.rnd() < 0.18) continue;
        const d = f.half + 2.3 + f.rnd() * 1.6, k = rr(f.rnd, 0.45, 1.05);
        if (f.free(s, d, 0.5)) f.put(`bb_hib${f.rnd() < 0.55 ? 0 : f.rnd() < 0.5 ? 1 : 2}`, s, d, { rot: f.rnd() * 6, scale: [k * rr(f.rnd, 0.85, 1.3), k * rr(f.rnd, 0.7, 1.05), k * rr(f.rnd, 0.85, 1.3)] });
      }
    }
    for (let i = 0; i < (id === 'matira' ? 4 : 7); i++) { const s = f.s0 + f.rnd() * 80, d = (id === 'valley' && f.rnd() < 0.5 ? -1 : 1) * (f.half + 2.4 + f.rnd() * 10); if (f.free(s, d, 1)) f.put(`bb_hib${f.rnd() * 3 | 0}`, s, d, { rot: f.rnd() * 6, scale: rr(f.rnd, 0.8, 1.3) }); }
    if (id === 'vaitape') {
      for (const side of [-1, 1]) for (let s = f.s0 + 6; s < f.s0 + 80; s += 13) {
        const d = side * (f.half + 8 + f.rnd() * 6), ss = s + rr(f.rnd, -3.5, 3.5);
        if (f.rnd() < (side > 0 ? 0.62 : 0.2) && f.free(ss, d, 4)) f.put(`bb_fare${f.rnd() * 6 | 0}`, ss, d, { face: 'road', rot: rr(f.rnd, -0.35, 0.35), y: f.roadY(ss), scale: [rr(f.rnd, 0.85, 1.1), rr(f.rnd, 0.9, 1.1), 1] });
        else if (side > 0 && f.free(ss, d, 2)) { f.put(f.rnd() < 0.5 ? 'bb_banana' : 'bb_tiare', ss, d, { rot: f.rnd() * 6 }); f.put(`bb_hib${f.rnd() * 3 | 0}`, ss + 3, side * (f.half + 4), { rot: f.rnd() * 6 }); }
        else if (side < 0 && f.free(ss, d, 2)) f.put('bb_coco2', ss, side * (f.half + 3.5), { rot: f.rnd() * 6, tilt: rr(f.rnd, -0.2, 0.2) });
      }
      for (let s = f.s0 + 10; s < f.s0 + 80; s += 17) if (f.free(s, 24, 4)) f.put(`bb_fare${f.rnd() * 6 | 0}`, s, f.half + 19 + f.rnd() * 6, { face: 'road', y: f.groundY(s, f.half + 22) });
    } else if (id === 'valley') {
      for (let i = 0; i < 5; i++) { const s = f.s0 + f.rnd() * 80, d = (f.rnd() < 0.5 ? -1 : 1) * rr(f.rnd, 8, 30); if (f.free(s, d, 2)) f.put(`bb_rock${i % 2}`, s, d, { y: f.groundY(s, d) - 0.3, scale: rr(f.rnd, 0.4, 2), rot: f.rnd() * 6 }); }
    } else {
      // coconut palms leaning out over the sand
      for (let i = 0; i < 6; i++) { const s = f.s0 + f.rnd() * 80, d = -(f.half + 3 + f.rnd() * 9); if (f.free(s, d, 1.5)) f.put(f.rnd() < 0.6 ? 'bb_coco' : 'bb_coco2', s, d, { rot: f.rnd() * 6, tilt: rr(f.rnd, -0.22, 0.22) }); }
    }
  };

  const events = {
    church: (f, q) => { f.put('bb_church', f.at + 8, q.side * (f.half + 8), { face: 'road', y: f.roadY(f.at + 8) }); for (let i = 0; i < 4; i++) f.put('bb_coco', f.at - 4 + i * 9, q.side * (f.half + 24), { rot: f.rnd() * 6 }); },
    shop: (f, q) => { f.put('bb_shop', f.at + 6, q.side * (f.half + 6.5), { face: 'road', y: f.roadY(f.at + 6) }); f.put('bb_pareo', f.at + 17, q.side * (f.half + 4.5), { face: 'road' }); },
    coprah: (f, q) => {
      for (let i = 0; i < 2; i++) f.put('bb_copra', f.at + i * 13, q.side * (f.half + 8 + i * 3), { face: 'road', rot: rr(f.rnd, -0.2, 0.2), y: f.roadY(f.at) - 0.3 });
      f.put('bb_fare4', f.at + 6, q.side * (f.half + 21), { face: 'road', y: f.roadY(f.at) - 0.2 });
    },
    fruit: (f, q) => { f.put('bb_fruit', f.at, q.side * (f.half + 3), { face: 'road' }); f.put('bb_fruit', f.at + 6, q.side * (f.half + 3.2), { face: 'road' }); f.put('bb_banana', f.at + 12, q.side * (f.half + 4), {}); f.put('bb_banana', f.at - 5, q.side * (f.half + 4.5), {}); },
    pareos: (f, q) => { for (let i = 0; i < 3; i++) f.put('bb_pareo', f.at + i * 9, q.side * (f.half + 3.6), { face: 'road' }); },
    canoes: (f) => {
      const list = [];
      for (let i = 0; i < 6; i++) { const s = f.at + i * 7, d = -(f.half + 7.6); f.put(`bb_vaa${i % 3}`, s, d, { rot: Math.PI / 2 + rr(f.rnd, -0.5, 0.5), y: f.groundY(s, d) + 0.18 }); }
      for (let i = 0; i < 4; i++) list.push({ part: `bb_vaa${i % 3}`, s: f.at + i * 18, d: -(f.half + 30 + i * 9), y: f.level + 0.02, rot: f.heading(f.at) + Math.PI / 2 * (i % 2 ? 1 : -1) + rr(f.rnd, -0.3, 0.3), step: bob(0.05, 0.6, i * 1.7) });
      return movers(f, parts, list);
    },
    bungalows: (f) => {
      // a village of bungalows along two curving walkways out over the turquoise
      for (let row = 0; row < 2; row++) {
        const s = f.at + row * 62;
        for (let k = 0; k < 9; k++) f.put('bb_walk', s + k * 1.2, -(f.half + 18 + k * 5.9), { rot: -Math.PI / 2 + 0.2 + f.heading(s), y: f.level - 0.15 });
        for (let i = 0; i < 6; i++) {
          const d = -(f.half + 24 + i * 8), side = i % 2 ? 1 : -1, ss = s + (24 + i * 8 - 18) * 0.2 + side * 8.6;
          f.put(`bb_bung${i % 2}`, ss, d, { y: f.level - 0.1, rot: (side > 0 ? Math.PI : 0) + f.heading(ss) + rr(f.rnd, -0.15, 0.15) });
        }
      }
    },
    rays: (f) => {
      const list = [];
      for (let i = 0; i < 9; i++) { const s = f.at + rr(f.rnd, 0, 36), d = -(f.half + 10 + f.rnd() * 9), phase = f.rnd() * 7; list.push({ part: 'bb_ray', s, d, y: f.level + 0.06, rot: f.rnd() * TAU, scale: rr(f.rnd, 0.8, 1.4), step: (t, mesh, home, rot) => { const a = t * 0.25 + phase; mesh.position.set(home.x + Math.cos(a) * 2.6, home.y + Math.sin(t + phase) * 0.02, home.z + Math.sin(a) * 2.6); mesh.rotation.y = -a; } }); }
      // the wooden jetty people watch them from
      for (let k = 0; k < 3; k++) f.put('bb_walk', f.at + 42, -(f.half + 9 + k * 6), { rot: -Math.PI / 2 + f.heading(f.at), y: f.level - 0.2 });
      return movers(f, parts, list);
    },
    marae: (f, q) => {
      const d = q.side * 20;
      f.put('bb_marae', f.at + 10, d, { face: 'road', y: f.groundY(f.at + 10, d) + 0.2 });
      for (let i = 0; i < 6; i++) f.put(i % 2 ? 'bb_bread' : 'bb_coco', f.at - 4 + i * 6, d + q.side * rr(f.rnd, 9, 15), { rot: f.rnd() * 6 });
    },
    bananas: (f) => { for (let i = 0; i < 44; i++) f.put('bb_banana', f.at + rr(f.rnd, -8, 70), (f.rnd() < 0.5 ? -1 : 1) * (f.half + 3 + f.rnd() * 9), { rot: f.rnd() * 6, scale: rr(f.rnd, 0.8, 1.25) }); },
    flames: (f, q) => { for (let i = 0; i < 6; i++) f.put('bb_flame', f.at + i * 11, q.side * (f.half + 5), { rot: f.rnd() * 6 }); },
    motu: (f) => {
      // the coral islets on the reef, low and crowded with palms
      for (const [ds, d, r] of [[0, -230, 30], [120, -300, 44], [-110, -340, 26]]) for (let i = 0; i < r; i++) f.put(i % 3 ? 'bb_coco' : 'bb_shrub', f.at + ds + rr(f.rnd, -r, r), d + rr(f.rnd, -12, 12), { y: f.level + 0.1, rot: f.rnd() * 6, scale: i % 3 ? 1 : 3 });
    },
    hammocks: (f) => {
      for (let i = 0; i < 4; i++) {
        const s = f.at + i * 14, d = -(f.half + 8.5), y = f.groundY(s, d);
        f.put('bb_coco2', s, d, { rot: f.rnd() * 6 }); f.put('bb_coco2', s + 5, d, { rot: f.rnd() * 6 });
        f.cable([s + 0.3, d, y + 1.5], [s + 4.7, d, y + 1.5], { sag: 0.75, radius: 0.16, color: ['#e8342a', '#0a8ac8', '#f2a81c', '#f4f0e6'][i], parts: 14 });
        f.put(`bb_vaa${i % 3}`, s + 9, -(f.half + 12), { rot: rr(f.rnd, -0.3, 0.3) + Math.PI / 2, y: f.groundY(s + 9, -(f.half + 12)) + 0.18 });
      }
    },
  };

  return {
    parts, populate, events,
    update: ({ t }) => { clock.value = t; },
    backdrop(b) {
      // Otemanu: the sheer basalt stump of the old volcano with Pahia beside it, green to the foot of the cliffs
      const DG = Math.PI / 180;
      const peak = (az, dist, R, H, seed, flat) => {
        const cx = Math.cos(az * DG) * dist, cz = Math.sin(az * DG) * dist;
        b.range({ cx, cz, r0: 0, r1: R, na: 540, nr: 90, height: (x, z, th, t) => {
          const u = t * (1 + 0.22 * noise(th * 2.4, seed) + 0.1 * noise(th * 11, seed + 2));
          if (u >= 1.05) return 0;
          const flute = Math.abs(noise(th * 21, seed + 5) - 0.5) * 2, rib = Math.abs(noise(th * 7.5, seed + 9) - 0.5) * 2;
          // long green ridges running down to the shore
          const skirt = 0.56 * H * Math.max(0, (1.05 - u) / 0.82) ** 1.25 * (1 - 0.26 * rib * smooth(0.2, 0.45, u)) + 14 * fbm(x / 70, z / 70) * smooth(0.25, 0.5, u) * (1 - smooth(0.85, 1, u));
          if (u > 0.25) return skirt;
          // the summit: sheer walls, a broken crest with one horn standing above it
          const crest = H * (0.86 - 0.24 * noise(x / 70 + seed, z / 70) - 0.1 * noise(x / 24, z / 24 + seed)) - 40 * flute * smooth(0.04, 0.2, u);
          const horn = flat ? 0 : 0.24 * H * Math.max(0, 1 - Math.hypot(x - cx - 30, z - cz) / (R * 0.075)) ** 0.7;
          return lerp(Math.max(crest + horn, 0.56 * H), 0.54 * H, smooth(0.15, 0.25, u));
        } }, { rock: '#3e3c34', rock2: '#565040', veg: '#1e4a1c', vegLine: H * 0.74, vegAmt: 1, streak: 1, haze: 0.1, bump: 1, rough: 0.7, axis: [cx, cz], mist: 0.18 }, -30);
      };
      peak(-68, 1450, 860, 500, 3, false);
      peak(-40, 1620, 640, 340, 17, true);
      // the reef motu and the islands on the horizon
      b.range({ r0: 2600, r1: 2900, na: 480, nr: 8, height: (x, z, th, t) => (1 - b.inland(th + 0.4)) * b.crest(t, x, z) * Math.max(0, 8 + 16 * b.fbm(x / 300, z / 300)) },
        { rock: '#2e5a3a', rock2: '#3a6a44', haze: 0.5, bump: 0.4 }, -33);
    },
  };
}

const bbRise = (s, a, ry) => ry - 0.3 + 0.8 * smooth(12, 30, a) + (16 + 12 * fbm(s / 90, a / 60)) * smooth(55, 190, a) + 1.0 * fbm(s / 14, a / 11) * smooth(20, 40, a);
const bbShore = (s, a, ry, level) => {
  const start = 6.4 + 1.6 * fbm(s / 40);
  if (a < start) return ry - 0.3;
  if (a < start + 8) return lerp(ry - 0.3, level - 0.15, smooth(start, start + 8, a));
  return level - 0.15 - 0.9 * smooth(start + 8, start + 40, a) - 4 * smooth(70, 200, a);
};
const bbLagoon = sides(bbShore, bbRise);
const bbValley = sides((s, a, ry) => ry - 0.3 + (18 + 14 * fbm(s / 70, a / 50)) * smooth(18, 90, a), bbRise);
// the lagoon side of the coast road is coral sand all the way to the water
const bbBeach = (s, d) => (d < -5.4 - 0.9 * Math.sin(s / 23) ? ['sand', [1.62, 1.54, 1.34]] : null);
const BB_GREEN = {
  verge: ['meadow', [0.62, 1.24, 0.46]], land: ['meadow', [0.58, 1.2, 0.44]], shore: ['sand', [1.6, 1.52, 1.34]],
  at: (s, d, y) => (d < -5.6 && y < 2.4 ? ['sand', [1.6, 1.5, 1.3]] : null),
};

const BORABORA = {
  id: 'pf-borabora', country: 'Polynésie thuộc Pháp', name: 'Bora Bora', flag: '🇵🇫', continent: 'oceania',
  blurb: 'Vòng quanh đảo: đầm phá xanh ngọc, nhà sàn trên nước, thuyền va’a và đỉnh Otemanu',
  leftHand: false, kind: ['island', 'coast'], season: 'summer',
  road: { lanes: 2, laneWidth: 2.9, shoulder: 0.3, surface: 'asphalt', markings: { centre: 'dashed-white', edge: 'none' }, bend: 0.75, height: (s) => 2.6 + 0.3 * Math.sin(s / 140) + 5 * smooth(3000, 3500, s) * (1 - smooth(4200, 4700, s)) },
  water: { level: 0.9, color: '#16b8bc', mix: 0.88, waves: 0.16 },
  times: { sunset: 6, day: 4, night: 1, dawn: 2 },
  weather: { clear: 7, overcast: 1.5, rain: 1, storm: 0.3 },
  air: { tint: '#b8d8ec', mix: 0.1, near: 350, far: 2400 },
  life: ['gulls'],
  traffic: { density: 0.18, mix: { pickup: 3, hatch: 2, moto: 2.5, scooter: 2, bicycle: 2.5, van: 1 }, local: [{ id: 'letruck', part: 'bb_letruck', kmh: 30, share: 1.6, lane: 'edge', reason: 'Le truck: xe buýt thùng gỗ sơn màu của các đảo Polynésie' }] },
  people: { density: 0.3, dress: ['pareo hoa', 'vòng hoa đội đầu', 'hoa tiare cài tai', 'áo sơ mi hoa'], activities: ['chèo thuyền va’a', 'bán trái cây', 'đan lá dừa', 'bơi lặn', 'đạp xe', 'gảy đàn ukulele'] },
  signs: { style: 'vienna', name: 'Vaitape', alt: 'Bora Bora' },
  authentic: {
    church: 'Nhà thờ mái đỏ tháp nhọn là trung tâm làng Polynésie',
    shop: 'Tiệm tạp hoá và giàn pareo ở Vaitape',
    fruit: 'Quầy trái cây ven đường: chuối, sa kê, dứa, dừa',
    canoes: 'Thuyền va’a có càng phao, môn thể thao quốc dân',
    bungalows: 'Nhà sàn mái lá trên đầm phá, hình ảnh gắn liền với Bora Bora',
    rays: 'Cá đuối hiền bơi trong làn nước nông của đầm phá',
    dolphins: 'Cá heo ngoài rạn san hô',
    motu: 'Các đảo nhỏ motu trên vành san hô',
    marae: 'Marae, nền đá nghi lễ cổ của người Polynésie',
    bananas: 'Vườn chuối và sa kê dưới chân núi',
    waterfall: 'Thác nhỏ trong thung lũng mùa mưa',
    pareos: 'Vải pareo nhuộm hoa phơi trên dây bên đường',
    flames: 'Phượng vĩ đỏ rực mùa hè',
    birds: 'Chim biển trên đầm phá',
    boats: 'Thuyền buồm neo trong đầm',
    whales: 'Cá voi lưng gù ghé vùng biển Polynésie',
    hammocks: 'Võng mắc giữa hai cây dừa ở bãi Matira',
    rainbow: 'Cầu vồng sau cơn mưa nhiệt đới',
    coprah: 'Cùi dừa phơi khô (coprah) trên giàn có mái trượt là nghề lâu đời của các đảo Polynésie',
  },
  route: {
    length: 6000, limit: 40, blend: 100,
    segments: [
      { at: 0, id: 'vaitape', name: 'Làng Vaitape', people: { density: 0.45 }, terrain: bbLagoon, ground: BB_GREEN, plants: [
        { kind: 'bb_coco', per100: 7, d: [8, 60] }, { kind: 'bb_tiare', per100: 4, d: [5, 14] }, { kind: 'bb_bread', per100: 5, d: [24, 110], side: 'right' }, { kind: 'bb_jungle', per100: 24, d: [44, 190], side: 'right' }, { kind: 'bb_grass', per100: 90, d: [4, 14] },
      ] },
      { at: 1200, id: 'lagoon', name: 'Đường ven đầm phá', terrain: bbLagoon, ground: { ...BB_GREEN, at: bbBeach }, plants: [
        { kind: 'bb_coco', per100: 8, d: [8, 40], side: 'right' }, { kind: 'bb_shrub', per100: 14, d: [5, 24], side: 'right' }, { kind: 'bb_jungle', per100: 40, d: [30, 190], side: 'right' }, { kind: 'bb_bread', per100: 4, d: [20, 80], side: 'right' }, { kind: 'bb_grass', per100: 100, d: [4, 16], side: 'right' }, { kind: 'bb_blooms', per100: 24, d: [3.6, 8] },
      ] },
      { at: 2250, id: 'cocoteraie', name: 'Vườn dừa phơi coprah', terrain: bbLagoon, ground: { ...BB_GREEN, at: bbBeach }, plants: [
        { kind: 'bb_coco', every: 9, d: [8.5, 9.5], side: 'right' }, { kind: 'bb_coco', every: 9, phase: 4, d: [16, 17.5], side: 'right' }, { kind: 'bb_coco2', every: 9, d: [25, 27], side: 'right' }, { kind: 'bb_coco', every: 10, d: [36, 39], side: 'right' },
        { kind: 'bb_jungle', per100: 30, d: [52, 190], side: 'right' }, { kind: 'bb_grass', per100: 140, d: [4, 30], side: 'right' }, { kind: 'bb_blooms', per100: 16, d: [3.6, 8], side: 'right' }, { kind: 'bb_shrub', per100: 6, d: [10, 40], side: 'right' },
      ] },
      { at: 3100, id: 'valley', name: 'Thung lũng dưới chân núi', terrain: bbValley, ground: BB_GREEN, plants: [
        { kind: 'bb_jungle', per100: 60, d: [9, 170] }, { kind: 'bb_bread', per100: 10, d: [9, 60] }, { kind: 'bb_banana', per100: 14, d: [6, 26] }, { kind: 'bb_pandan', per100: 7, d: [6, 40] }, { kind: 'bb_coco', per100: 6, d: [8, 80] }, { kind: 'bb_shrub', per100: 30, d: [4.5, 30] }, { kind: 'bb_grass', per100: 120, d: [4, 14] },
      ] },
      { at: 4400, id: 'matira', name: 'Bãi Matira', terrain: bbLagoon, ground: { ...BB_GREEN, verge: ['sand', [1.45, 1.36, 1.14]], at: bbBeach }, plants: [
        { kind: 'bb_coco', per100: 9, d: [7, 50], side: 'right' }, { kind: 'bb_shrub', per100: 10, d: [6, 24], side: 'right' }, { kind: 'bb_jungle', per100: 24, d: [40, 180], side: 'right' }, { kind: 'bb_tiare', per100: 3, d: [6, 14], side: 'right' },
      ] },
    ],
    events: [
      { at: 130, span: 30, kind: 'church', name: 'Nhà thờ mái đỏ Vaitape', params: { side: 1 }, clear: [4, 24] },
      { at: 310, span: 24, kind: 'shop', name: 'Tiệm pareo trong làng', params: { side: 1 }, clear: [4, 14] },
      { at: 500, span: 50, kind: 'canoes', name: 'Bến thuyền va’a', clear: [-14, -4], lead: 500 },
      { at: 720, span: 14, kind: 'fruit', name: 'Quầy trái cây', params: { side: 1 }, clear: [4, 8] },
      { at: 900, span: 60, kind: 'flames', name: 'Hàng phượng đỏ', params: { side: 1 }, clear: [4, 7] },
      { at: 1100, span: 40, kind: 'birds', name: 'Nhạn biển trắng', params: { species: 'gull', d: -18, count: 14 } },
      { at: 1300, span: 40, kind: 'motu', name: 'Đảo motu trên rạn san hô', lead: 900, trail: 500 },
      { at: 1500, span: 40, kind: 'rays', name: 'Cá đuối trong nước nông', clear: [-30, -5] },
      { at: 1750, span: 120, kind: 'bungalows', name: 'Nhà sàn trên đầm phá', lead: 900, trail: 400, clear: [-80, -6] },
      { at: 2000, span: 30, kind: 'pareos', name: 'Giàn pareo phơi nắng', params: { side: 1 }, clear: [3, 6] },
      { at: 2200, span: 60, kind: 'dolphins', name: 'Đàn cá heo', params: { d: -90, count: 6 } },
      { at: 2330, span: 24, kind: 'coprah', name: 'Giàn phơi cùi dừa', params: { side: 1 }, clear: [4, 24] },
      { at: 2450, span: 50, kind: 'canoes', name: 'Đội va’a tập chèo', clear: [-14, -4], lead: 500 },
      { at: 2700, span: 120, kind: 'bungalows', name: 'Làng nhà sàn thứ hai', lead: 900, trail: 400, clear: [-80, -6] },
      { at: 2940, span: 40, kind: 'boats', name: 'Thuyền buồm neo trong đầm', params: { type: 'sail', d: -130, count: 5, spread: 200 } },
      { at: 3200, span: 70, kind: 'bananas', name: 'Vườn chuối', clear: [-3, 3] },
      { at: 3420, span: 30, kind: 'marae', name: 'Nền đá marae', params: { side: -1 }, clear: [-38, -8] },
      { at: 3640, span: 40, kind: 'waterfall', name: 'Thác trong thung lũng', params: { d: 46, height: 26 } },
      { at: 3850, span: 14, kind: 'fruit', name: 'Sạp dừa và sa kê', params: { side: -1 }, clear: [-8, -4] },
      { at: 4060, span: 40, kind: 'rainbow', name: 'Cầu vồng sau mưa' },
      { at: 4270, span: 60, kind: 'flames', name: 'Vòm hoa phượng', params: { side: -1 }, clear: [-7, -4] },
      { at: 4520, span: 60, kind: 'hammocks', name: 'Võng dừa bãi Matira', clear: [-16, -4] },
      { at: 4760, span: 40, kind: 'rays', name: 'Vũng cá đuối', clear: [-30, -5] },
      { at: 5000, span: 40, kind: 'whales', name: 'Cá voi lưng gù ngoài rạn', params: { d: -170, count: 2 } },
      { at: 5220, span: 60, kind: 'hammocks', name: 'Cát trắng Matira', clear: [-16, -4] },
      { at: 5450, span: 14, kind: 'fruit', name: 'Quầy quả cuối bãi', params: { side: 1 }, clear: [4, 8] },
      { at: 5650, span: 40, kind: 'birds', name: 'Đàn chim lúc hoàng hôn', params: { species: 'gull', d: -24, count: 12 } },
      { at: 5860, span: 50, kind: 'canoes', name: 'Va’a về bến trong ráng chiều', clear: [-14, -4], lead: 500 },
    ],
  },
  init: boraboraInit,
};

export const PLACES = [SERENGETI, CAIRO, MARRAKECH, CAPETOWN, SYDNEY, NEWZEALAND, ULURU, BORABORA];
