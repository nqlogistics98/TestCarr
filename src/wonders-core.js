// Shared tools of the set-piece library: the registry, smooth skins built from implicit shapes,
// lofted and tubed geometry, soft particles, the materials that move and the sense of time and weather.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { FITS, refuse } from './wonders-schedule.js';
import { weatherize } from './weather.js';

export { mergeGeometries };
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const C = (c) => new THREE.Color(c);
export const TAU = Math.PI * 2;
export const clamp01 = (t) => (t < 0 ? 0 : t > 1 ? 1 : t);
export const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const lerp = (a, b, t) => a + (b - a) * t;
export const hash = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
export const rng = (seed) => { let n = seed * 7.31 + 1.7; return () => hash(n += 1.37); };
const vhash = (x, y, z) => hash(x * 57.31 + y * 113.97 + z * 271.13);
export function noise3(x, y = 0, z = 0) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z);
  let u = x - i, v = y - j, w = z - k;
  u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); w = w * w * (3 - 2 * w);
  const plane = (q) => lerp(lerp(vhash(i, j, q), vhash(i + 1, j, q), u), lerp(vhash(i, j + 1, q), vhash(i + 1, j + 1, q), u), v);
  return lerp(plane(k), plane(k + 1), w);
}
export const fbm3 = (x, y = 0, z = 0) => (noise3(x, y, z) - 0.5) + (noise3(x * 2.1 + 5, y * 2.1, z * 2.1) - 0.5) * 0.5 + (noise3(x * 4.3, y * 4.3 + 9, z * 4.3) - 0.5) * 0.25;

/* ================================ registry ================================ */
export const WONDERS = {};
const caches = new Set();
const NOTHING = Object.freeze({});

// a Map emptied when the game leaves a place
export function cache() { const m = new Map(); caches.add(m); return m; }
export function memo(map, key, make) {
  let v = map.get(key);
  if (v === undefined) map.set(key, v = make());
  return v;
}
function dispose(x) {
  if (!x) return;
  if (Array.isArray(x)) return x.forEach(dispose);
  if (x.dispose) return x.dispose();
  if (x.constructor === Object) Object.values(x).forEach(dispose);
}
export function releaseAll() {
  for (const m of caches) { for (const v of m.values()) dispose(v); m.clear(); }
}

export const countryOf = (f) => f.route?.def?.id?.slice(0, 2) || null;
export const placeOf = (f) => f.route?.def || null;

const warned = new Set();
export function warn(text) {
  if (!warned.has(text)) console.warn(`[wonders] ${text}`);
  warned.add(text);
}

// Every wonder registered here refuses to appear where it does not belong and fades itself out at the
// hours and in the weather in which it would not be there.
export function registerWonder(kind, def) {
  const create = def.create;
  WONDERS[kind] = {
    lead: 900, trail: 200, release: releaseAll, fits: FITS[kind], ...def,
    create(f, params = {}) {
      const why = refuse(kind, params, placeOf(f));
      if (why) { warn(`${placeOf(f)?.id}: ${why}`); return NOTHING; }
      const made = create(f, params) || NOTHING;
      if (typeof made.next === 'function') return inSteps(f, made);
      if (!made.update) return made;
      // the vertex animations (gait, wing beat, sway) all run off one clock
      const update = made.update;
      return { ...made, update(frame) { if (frame) clock.value = frame.t; update(frame); } };
    },
  };
  return WONDERS[kind];
}

// A create() written as a generator is built a few milliseconds a frame: events are made several hundred
// metres ahead, so there is time, and the drive never stutters. If the car is about to arrive, finish now.
const BUDGET = 4;
function inSteps(f, job) {
  let made = null, dead = false;
  const run = (ms) => {
    const start = performance.now();
    let r;
    do r = job.next(); while (!r.done && performance.now() - start < ms);
    if (!r.done) return;
    made = r.value || NOTHING;
    // the engine has weatherized what was there at creation; catch up with what has been added since
    f.group.traverse((o) => { if (o.material) weatherize(o.material); });
  };
  run(BUDGET);
  return {
    update(frame) {
      if (dead) return;
      if (frame) clock.value = frame.t;
      if (!made) run(!frame || frame.ds > -160 ? 1e9 : BUDGET);
      else made.update?.(frame);
    },
    setNight(night, wet) { made?.setNight?.(night, wet); },
    dispose() { dead = true; made?.dispose?.(); },
  };
}

/* ================================ time and weather ================================ */
// 0 .. 1: how much of this wonder can be seen right now
export function presence(kind, { night = 0, weather = NOTHING }) {
  const fit = FITS[kind];
  if (!fit) return 1;
  let k = 1;
  if (!fit.times.includes('night')) k *= 1 - smooth(0.45, 0.7, night);
  else if (fit.times.length === 1) k *= smooth(0.6, 0.85, night);
  else if (fit.times.length === 2) k *= smooth(0.12, 0.26, night);
  const w = weather || NOTHING;
  for (const hide of fit.hides) {
    if (hide === 'rain') k *= 1 - smooth(0.08, 0.3, w.rain || 0);
    else if (hide === 'storm') k *= 1 - smooth(0.2, 0.6, w.storm || 0);
    else if (hide === 'snow') k *= 1 - smooth(0.08, 0.3, w.snow || 0);
    else if (hide === 'fog') k *= 1 - smooth(0.65, 0.9, w.haze || 0);
    else if (hide === 'overcast') k *= 1 - smooth(0.5, 0.8, w.cloud || 0);
  }
  return k;
}

export const sceneOf = (o) => { while (o.parent) o = o.parent; return o.isScene ? o : null; };

// colour of the air around: what smoke, spray and foam are lit by at this hour
const AIR = new THREE.Color();
export function airColour(f, night) {
  const scene = sceneOf(f.group);
  if (scene?.fog) AIR.copy(scene.fog.color);
  else AIR.setRGB(0.5, 0.55, 0.65).multiplyScalar(1 - night * 0.85);
  const l = Math.max(0.035, AIR.r * 0.3 + AIR.g * 0.55 + AIR.b * 0.15);
  // haze is coloured; spray and steam are nearly white, so keep only part of the tint
  return AIR.lerp(C_WHITE.clone().multiplyScalar(l), 0.55).multiplyScalar(1.35);
}
const C_WHITE = new THREE.Color(1, 1, 1);

/* ================================ geometry ================================ */
// colour may be '#rrggbb', a THREE.Color or (point, normal) => Color
export function paint(geo, colour) {
  const p = geo.attributes.position, n = geo.attributes.normal;
  const out = new Float32Array(p.count * 3);
  const fixed = typeof colour === 'function' ? null : colour?.isColor ? colour : C(colour);
  const q = V(), m = V();
  for (let i = 0; i < p.count; i++) {
    const c = fixed || colour(q.fromBufferAttribute(p, i), n ? m.fromBufferAttribute(n, i) : m);
    out[i * 3] = c.r; out[i * 3 + 1] = c.g; out[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(out, 3));
  return geo;
}

// per-vertex animation weights (see movingMaterial); value is [x,y,z,w] or (point) => [x,y,z,w]
export function rigged(geo, value = [0, 0, 0, 0]) {
  const p = geo.attributes.position, out = new Float32Array(p.count * 4), q = V();
  for (let i = 0; i < p.count; i++) out.set(typeof value === 'function' ? value(q.fromBufferAttribute(p, i)) : value, i * 4);
  geo.setAttribute('rig', new THREE.BufferAttribute(out, 4));
  return geo;
}

// position, normal, colour and rig only, non-indexed: everything merges with everything
export function plain(geo, colour, rig) {
  let g = geo.index ? geo.toNonIndexed() : geo;
  if (!g.attributes.normal) g.computeVertexNormals();
  if (colour !== undefined) paint(g, colour);
  else if (!g.attributes.color) paint(g, '#ffffff');
  if (rig !== undefined) rigged(g, rig);
  else if (!g.attributes.rig) rigged(g);
  for (const name of Object.keys(g.attributes)) if (!['position', 'normal', 'color', 'rig'].includes(name)) g.deleteAttribute(name);
  return g;
}
export const join = (list) => {
  const merged = mergeGeometries(list.map((g) => plain(g)));
  list.forEach((g) => g.dispose());
  return merged;
};

// A surface through rings of points (all rings the same length). closed: rings are loops.
export function loft(rings, { closed = true, capStart = false, capEnd = false, flip = false } = {}) {
  const n = rings[0].length, m = rings.length, pos = [], idx = [];
  for (const ring of rings) for (const p of ring) pos.push(p.x, p.y, p.z);
  const cols = closed ? n : n - 1;
  for (let i = 0; i < m - 1; i++) {
    for (let j = 0; j < cols; j++) {
      const a = i * n + j, b = i * n + ((j + 1) % n), c = a + n, d = b + n;
      if (flip) idx.push(a, b, c, b, d, c); else idx.push(a, c, b, b, c, d);
    }
  }
  const cap = (i, rev) => {
    const centre = V();
    for (const p of rings[i]) centre.add(p);
    centre.divideScalar(n);
    const at = pos.length / 3;
    pos.push(centre.x, centre.y, centre.z);
    for (let j = 0; j < n; j++) {
      const a = i * n + j, b = i * n + ((j + 1) % n);
      if (rev !== flip) idx.push(at, b, a); else idx.push(at, a, b);
    }
  };
  if (capStart) cap(0, true);
  if (capEnd) cap(m - 1, false);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// round (or flattened) tube along points, each with its own radius
export function tube(points, radii, { sides = 8, sx = 1, sz = 1, capStart = true, capEnd = true } = {}) {
  // the cross-section is carried along the path, so a tube that curves through the vertical never twists
  let u = null;
  const rings = points.map((p, i) => {
    const dir = V().subVectors(points[Math.min(points.length - 1, i + 1)], points[Math.max(0, i - 1)]).normalize();
    if (u) u.addScaledVector(dir, -u.dot(dir));
    if (!u || u.lengthSq() < 1e-6) u = Math.abs(dir.y) > 0.92 ? V(1, 0, 0) : V(0, 1, 0).cross(dir);
    u.normalize();
    const v = dir.clone().cross(u);
    const r = Array.isArray(radii) ? radii[Math.min(i, radii.length - 1)] : radii;
    return Array.from({ length: sides }, (_, j) => {
      const a = (j / sides) * TAU;
      return p.clone().addScaledVector(u, Math.cos(a) * r * sx).addScaledVector(v, Math.sin(a) * r * sz);
    });
  });
  const g = loft(rings, { capStart, capEnd });
  // make sure the faces look outwards whatever way the path runs
  const pos = g.attributes.position, nor = g.attributes.normal;
  const out = V().fromBufferAttribute(pos, 0).sub(points[0]);
  if (out.dot(V().fromBufferAttribute(nor, 0)) < 0) {
    const i = g.index.array;
    for (let k = 0; k < i.length; k += 3) { const t = i[k + 1]; i[k + 1] = i[k + 2]; i[k + 2] = t; }
    g.computeVertexNormals();
  }
  return g;
}

// double-sided flat shape through two rails of points (wings, sails, leaves, hair)
export function ribbon(left, right, { thickness = 0 } = {}) {
  const pos = [];
  const push = (...ps) => ps.forEach((p) => pos.push(p.x, p.y, p.z));
  for (let i = 0; i < left.length - 1; i++) {
    const a = left[i], b = right[i], c = right[i + 1], d = left[i + 1];
    push(a, b, c, a, c, d);
    const t = V(0, -thickness, 0);
    push(a.clone().add(t), c.clone().add(t), b.clone().add(t), a.clone().add(t), d.clone().add(t), c.clone().add(t));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

// a shrub of real leaves for a kit Builder: a shaded heart with leaves standing out all round it
export function shrub(b, rnd, x, y, z, r, mats = ['leaf#3f5a28', 'leaf#587832', 'leaf#6b8a3c'], leaves = 46) {
  const at = (u, v, k) => V(x + Math.cos(u) * Math.sqrt(1 - v * v) * k, y + Math.max(-0.25, v) * k * 0.8, z + Math.sin(u) * Math.sqrt(1 - v * v) * k);
  for (let i = 0; i < leaves; i++) {
    const u = rnd() * TAU, v = rnd() * 1.6 - 0.6, k = r * (0.45 + rnd() * 0.65);
    const p = at(u, v, k), size = r * (0.26 + rnd() * 0.2);
    const q = () => V(p.x + (rnd() - 0.5) * size * 2.2, p.y + (rnd() - 0.5) * size * 2.2, p.z + (rnd() - 0.5) * size * 2.2);
    b.blade(q(), q(), q(), mats[i % mats.length]);
  }
}

/* ---------- living rock ---------- */
// One continuous surface: beds, grain, seeping streaks and the edge of the vegetation are all drawn per
// pixel, so a cliff never breaks into flat coloured facets. `green(point, normal)` says (0..1) where
// plants hold on.
const stones = cache();
export const cragMaterial = () => memo(stones, 'crag', () => solid({
  key: 'crag', roughness: 0.95, side: THREE.DoubleSide, head: 'attribute float aGreen; varying float vGreen;', vertex: 'vGreen = aGreen;', fragmentHead: 'varying float vGreen;',
  colour: `
    vec3 p = vObj;
    float bed = wNoise(vec3(p.x * .05, p.y * .85 + wNoise(p * .12) * 2.5, p.z * .05));
    float grain = wNoise(p * .9) * .5 + wNoise(p * 2.7) * .3 * wFine(.4) + wNoise(p * 8.) * .2 * wFine(.13);
    float seep = smoothstep(.56, .8, wNoise(vec3(p.x * .7, p.y * .06, p.z * .7)));
    vec3 stone = diffuseColor.rgb * (.22 + .55 * bed + .6 * grain) * (1. - .4 * seep);
    float g = smoothstep(.44, .56, vGreen + (wNoise(p * .8) - .5) * .6 + (wNoise(p * 3.1) - .5) * .35 * wFine(.35));
    vec3 leaf = mix(vec3(.04, .085, .018), vec3(.14, .2, .05), wNoise(p * .7)) * (.55 + .9 * mix(.5, wNoise(p * 5.), wFine(.2)));
    diffuseColor.rgb = mix(stone, leaf, g);`,
  bump: 'h = wNoise(vObj * 1.3) * .22 + wNoise(vObj * 4.5) * .07 * wFine(.22);',
}));
export function cragged(geo, green = () => 0, tint = '#a19684') {
  if (!geo.attributes.normal) geo.computeVertexNormals();
  paint(geo, tint);
  const p = geo.attributes.position, n = geo.attributes.normal, out = new Float32Array(p.count), q = V(), m = V();
  for (let i = 0; i < p.count; i++) out[i] = clamp01(green(q.fromBufferAttribute(p, i), m.fromBufferAttribute(n, i)));
  geo.setAttribute('aGreen', new THREE.BufferAttribute(out, 1));
  return geo;
}

/* ---------- smooth skins: a union of rounded cones polygonised with surface nets ---------- */
// prim: { a:[x,y,z], b:[x,y,z], r:[ra, rb], sx (flatten across), k (blend), c:'#..' | [ca, cb],
//         rig: [x,y,z,w] | [rigA, rigB] }
function coneDistance(px, py, pz, q) {
  const [ax, ay, az] = q.a;
  if (q.sx !== 1) px = ax + (px - ax) / q.sx;
  const pax = px - ax, pay = py - ay, paz = pz - az;
  const y = pax * q.bx + pay * q.by + paz * q.bz, z = y - q.l2;
  const ux = pax * q.l2 - q.bx * y, uy = pay * q.l2 - q.by * y, uz = paz * q.l2 - q.bz * y;
  const x2 = ux * ux + uy * uy + uz * uz, y2 = y * y * q.l2, z2 = z * z * q.l2;
  const k = Math.sign(q.rr) * q.rr * q.rr * x2;
  let d;
  if (Math.sign(z) * q.a2 * z2 > k) d = Math.sqrt(x2 + z2) * q.il2 - q.r2;
  else if (Math.sign(y) * q.a2 * y2 < k) d = Math.sqrt(x2 + y2) * q.il2 - q.r1;
  else d = (Math.sqrt(Math.max(0, x2 * q.a2 * q.il2)) + y * q.rr) * q.il2 - q.r1;
  return q.sx < 1 ? d * q.sx : d;
}

// run a building job to its end at once
export function finishSteps(job) {
  let r;
  do r = job.next(); while (!r.done);
  return r.value;
}
export const skin = (list, cell) => finishSteps(skinSteps(list, cell));
// a generator, so that a big model can be built over several frames without a stutter
export function* skinSteps(list, cell) {
  const prims = list.map((p) => {
    const a = p.a, b = p.b && (p.b[0] !== a[0] || p.b[1] !== a[1] || p.b[2] !== a[2]) ? p.b : [a[0], a[1] + 0.001, a[2]];
    const [r1, r2 = p.r[0]] = p.r;
    const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], l2 = bx * bx + by * by + bz * bz, rr = r1 - r2;
    return { ...p, a, b, bx, by, bz, l2, rr, a2: l2 - rr * rr, il2: 1 / l2, r1, r2, sx: p.sx ?? 1, k: p.k ?? 0.06 };
  });
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (const q of prims) {
    for (let i = 0; i < 3; i++) {
      const w = (i === 0 ? Math.max(1, q.sx) : 1);
      lo[i] = Math.min(lo[i], q.a[i] - q.r1 * w, q.b[i] - q.r2 * w);
      hi[i] = Math.max(hi[i], q.a[i] + q.r1 * w, q.b[i] + q.r2 * w);
    }
  }
  for (let i = 0; i < 3; i++) { lo[i] -= cell * 2; hi[i] += cell * 2; }
  const B = 4;
  const size = [0, 1, 2].map((i) => Math.ceil((hi[i] - lo[i]) / cell / B) * B + 1);
  const [nx, ny, nz] = size;
  const val = new Float32Array(nx * ny * nz), done = new Uint8Array(val.length);
  const field = (x, y, z, set) => {
    let d = 1e9;
    for (let i = 0; i < set.length; i++) {
      const q = set[i];
      const e = coneDistance(x, y, z, q);
      const h = Math.max(q.k - Math.abs(d - e), 0) / q.k;
      d = Math.min(d, e) - h * h * q.k * 0.25;
    }
    return d;
  };
  const half = (B * cell) / 2, diag = half * Math.sqrt(3);
  const blockSet = new Map();
  for (let bk = 0; bk < nz - 1; bk += B) {
    for (let bj = 0; bj < ny - 1; bj += B) {
      yield;
      for (let bi = 0; bi < nx - 1; bi += B) {
        const cx = lo[0] + bi * cell + half, cy = lo[1] + bj * cell + half, cz = lo[2] + bk * cell + half;
        const near = prims.filter((q) => coneDistance(cx, cy, cz, q) < diag * 1.3 + q.k);
        const d = near.length ? field(cx, cy, cz, near) : 1;
        const narrow = near.length && Math.abs(d) < diag * 1.35;
        for (let k = bk; k <= bk + B; k++) {
          for (let j = bj; j <= bj + B; j++) {
            for (let i = bi; i <= bi + B; i++) {
              const at = i + nx * (j + ny * k);
              if (narrow) {
                if (done[at] !== 2) { val[at] = field(lo[0] + i * cell, lo[1] + j * cell, lo[2] + k * cell, near); done[at] = 2; }
              } else if (!done[at]) { val[at] = d < 0 ? -1 : 1; done[at] = 1; }
            }
          }
        }
        if (narrow) blockSet.set(`${bi / B},${bj / B},${bk / B}`, near);
      }
    }
  }
  const setAt = (x, y, z) => blockSet.get(`${Math.floor((x - lo[0]) / cell / B)},${Math.floor((y - lo[1]) / cell / B)},${Math.floor((z - lo[2]) / cell / B)}`) || prims;

  const verts = [], cellVert = new Int32Array((nx - 1) * (ny - 1) * (nz - 1)).fill(-1);
  const corner = [0, 1, nx, nx + 1, nx * ny, nx * ny + 1, nx * ny + nx, nx * ny + nx + 1];
  const EDGES = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  for (let k = 0; k < nz - 1; k++) {
    for (let j = 0; j < ny - 1; j++) {
      for (let i = 0; i < nx - 1; i++) {
        const at = i + nx * (j + ny * k);
        let mask = 0;
        for (let c = 0; c < 8; c++) if (val[at + corner[c]] < 0) mask |= 1 << c;
        if (mask === 0 || mask === 255) continue;
        let x = 0, y = 0, z = 0, n = 0;
        for (const [a, b] of EDGES) {
          const va = val[at + corner[a]], vb = val[at + corner[b]];
          if (va < 0 === vb < 0) continue;
          const t = va / (va - vb);
          x += (a & 1) + ((b & 1) - (a & 1)) * t;
          y += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t;
          z += (a >> 2) + ((b >> 2) - (a >> 2)) * t;
          n++;
        }
        cellVert[i + (nx - 1) * (j + (ny - 1) * k)] = verts.length;
        verts.push([lo[0] + (i + x / n) * cell, lo[1] + (j + y / n) * cell, lo[2] + (k + z / n) * cell]);
      }
    }
  }

  // pull every vertex onto the surface and take its normal from the field: smooth at any resolution
  const normals = [], e = cell * 0.35;
  let done_ = 0;
  for (const v of verts) {
    if (!(++done_ % 250)) yield;
    const set = setAt(...v);
    let n = null;
    for (let pass = 0; pass < 2; pass++) {
      const [x, y, z] = v;
      const gx = field(x + e, y, z, set) - field(x - e, y, z, set);
      const gy = field(x, y + e, z, set) - field(x, y - e, z, set);
      const gz = field(x, y, z + e, set) - field(x, y, z - e, set);
      const len = Math.hypot(gx, gy, gz) || 1;
      n = [gx / len, gy / len, gz / len];
      if (pass) break;
      const d = Math.max(-cell * 0.5, Math.min(cell * 0.5, field(x, y, z, set)));
      v[0] -= n[0] * d; v[1] -= n[1] * d; v[2] -= n[2] * d;
    }
    normals.push(n);
  }

  const colours = prims.map((q) => (Array.isArray(q.c) ? q.c : [q.c || '#808080', q.c || '#808080']).map(C));
  const rigs = prims.map((q) => (q.rig ? (Array.isArray(q.rig[0]) ? q.rig : [q.rig, q.rig]) : [[0, 0, 0, 0], [0, 0, 0, 0]]));
  const col = [], rig = [];
  const dist = new Float32Array(prims.length);
  for (const [x, y, z] of verts) {
    if (!(++done_ % 400)) yield;
    let min = 1e9;
    for (let i = 0; i < prims.length; i++) { dist[i] = coneDistance(x, y, z, prims[i]); min = Math.min(min, dist[i]); }
    let sum = 0, r = 0, g = 0, b = 0, neck = 0, tail = 0, legW = 0, legId = 0, legBest = 0;
    for (let i = 0; i < prims.length; i++) {
      const w = Math.exp(-(dist[i] - min) / (cell * 0.7));
      if (w < 0.004) continue;
      const q = prims[i];
      const t = clamp01(((x - q.a[0]) * q.bx + (y - q.a[1]) * q.by + (z - q.a[2]) * q.bz) * q.il2);
      const [ca, cb] = colours[i], [ra, rb] = rigs[i];
      r += (ca.r + (cb.r - ca.r) * t) * w; g += (ca.g + (cb.g - ca.g) * t) * w; b += (ca.b + (cb.b - ca.b) * t) * w;
      neck += (ra[0] + (rb[0] - ra[0]) * t) * w;
      tail += (ra[3] + (rb[3] - ra[3]) * t) * w;
      const id = ra[1] || rb[1];
      if (id) { legW += (ra[2] + (rb[2] - ra[2]) * t) * w; if (w > legBest) { legBest = w; legId = id; } }
      sum += w;
    }
    col.push(r / sum, g / sum, b / sum);
    rig.push(neck / sum, legId, legW / sum, tail / sum);
  }

  const idx = [];
  const cv = (i, j, k) => cellVert[i + (nx - 1) * (j + (ny - 1) * k)];
  const quad = (a, b, c, d, flip) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    if (flip) idx.push(a, c, b, a, d, c); else idx.push(a, b, c, a, c, d);
  };
  for (let k = 1; k < nz - 1; k++) {
    for (let j = 1; j < ny - 1; j++) {
      for (let i = 1; i < nx - 1; i++) {
        const at = i + nx * (j + ny * k), inside = val[at] < 0;
        if (i < nx - 1 && inside !== val[at + 1] < 0) quad(cv(i, j - 1, k - 1), cv(i, j, k - 1), cv(i, j, k), cv(i, j - 1, k), !inside);
        if (j < ny - 1 && inside !== val[at + nx] < 0) quad(cv(i - 1, j, k - 1), cv(i - 1, j, k), cv(i, j, k), cv(i, j, k - 1), !inside);
        if (k < nz - 1 && inside !== val[at + nx * ny] < 0) quad(cv(i - 1, j - 1, k), cv(i, j - 1, k), cv(i, j, k), cv(i - 1, j, k), !inside);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts.flat(), 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals.flat(), 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setAttribute('rig', new THREE.Float32BufferAttribute(rig, 4));
  geo.setIndex(idx);
  return geo;
}

/* ================================ materials ================================ */
export const clock = { value: 0 };

// vertex colours, a standard lit surface and an optional hand-written vertex or coat shader
export function solid({ roughness = 0.85, metalness = 0, side = THREE.FrontSide, emissive, key = '', uniforms, head = '', vertex, fragmentHead = '', colour, bump } = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness, metalness, side });
  if (emissive) { m.emissive.set(emissive); m.emissiveIntensity = 0; }
  if (!vertex && !colour && !bump) return m;
  // the same movement is wanted by the lit surface and by its shadow
  const moving = (sh) => {
    Object.assign(sh.uniforms, uniforms, { uClock: clock });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
        attribute vec4 rig; uniform float uClock; varying vec3 vObj; varying float vSeed;
        mat3 rotX(float a){ float c = cos(a), s = sin(a); return mat3(1.,0.,0., 0.,c,s, 0.,-s,c); }
        mat3 rotY(float a){ float c = cos(a), s = sin(a); return mat3(c,0.,-s, 0.,1.,0., s,0.,c); }
        mat3 rotZ(float a){ float c = cos(a), s = sin(a); return mat3(c,s,0., -s,c,0., 0.,0.,1.); }
        ${head}
        void wMove(inout vec3 wPos, inout vec3 wNor){
          vObj = position; vSeed = 0.;
          #ifdef USE_INSTANCING
            vSeed = fract(sin(dot(instanceMatrix[0].xyz, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
          #endif
          ${vertex || ''}
        }`);
  };
  if (vertex) {
    const depth = new THREE.MeshDepthMaterial({ side });
    depth.onBeforeCompile = (sh) => {
      moving(sh);
      sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', 'vec3 wPos = position, wNor = vec3(0., 1., 0.); wMove(wPos, wNor); vec3 transformed = wPos;');
    };
    depth.customProgramCacheKey = () => `wonder-depth-${key}`;
    m.userData.depth = depth;
    m.addEventListener('dispose', () => depth.dispose());
  }
  m.onBeforeCompile = (sh) => {
    moving(sh);
    sh.vertexShader = sh.vertexShader
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
        vec3 wPos = position, wNor = objectNormal; wMove(wPos, wNor); objectNormal = wNor;`)
      .replace('#include <begin_vertex>', 'vec3 transformed = wPos;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vObj; varying float vSeed; uniform float uClock;
        float wHash(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
        float wNoise(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
          return mix(mix(mix(wHash(i), wHash(i + vec3(1,0,0)), f.x), mix(wHash(i + vec3(0,1,0)), wHash(i + vec3(1,1,0)), f.x), f.y),
                     mix(mix(wHash(i + vec3(0,0,1)), wHash(i + vec3(1,0,1)), f.x), mix(wHash(i + vec3(0,1,1)), wHash(i + vec3(1,1,1)), f.x), f.y), f.z); }
        // how much of a pattern of this size can still be resolved by the pixel
        float wFine(float size){ return 1. - smoothstep(size * .35, size * 1.1, length(fwidth(vObj))); }
        ${fragmentHead}`);
    if (colour) sh.fragmentShader = sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>\n{ ${colour} }`);
    if (bump) {
      sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        {
          float h; { ${bump} }
          vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition);
          vec3 r1 = cross(sy, normal), r2 = cross(normal, sx);
          float det = dot(sx, r1);
          vec3 grad = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2);
          normal = normalize(abs(det) * normal - grad);
        }`);
    }
  };
  m.customProgramCacheKey = () => `wonder-${key}`;
  return m;
}

// an instanced mesh whose members move, with a bounding sphere that holds the whole area they use
export function flock(geometry, material, count, { centre, radius = 100, shadow = true } = {}) {
  const mesh = new THREE.InstancedMesh(geometry, material, count);
  if (centre) mesh.boundingSphere = new THREE.Sphere(centre.clone(), radius);
  else mesh.frustumCulled = false;
  mesh.castShadow = shadow;
  mesh.receiveShadow = false;
  if (material.userData.depth) mesh.customDepthMaterial = material.userData.depth;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  return mesh;
}
export const dummy = new THREE.Object3D();
dummy.rotation.order = 'YXZ';
export function setAt(mesh, i, x, y, z, yaw = 0, pitch = 0, roll = 0, sx = 1, sy = sx, sz = sx) {
  dummy.position.set(x, y, z);
  dummy.rotation.set(pitch, yaw, roll);
  dummy.scale.set(sx, sy, sz);
  dummy.updateMatrix();
  mesh.setMatrixAt(i, dummy.matrix);
}
// a per-instance attribute (e.g. the phase of each animal's step)
export function perInstance(geometry, name, size, values) {
  const attr = new THREE.InstancedBufferAttribute(values instanceof Float32Array ? values : new Float32Array(values), size);
  attr.setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute(name, attr);
  return attr;
}
// a shallow copy sharing the vertex data, for its own instance attributes
export function shell(geometry) {
  const g = new THREE.BufferGeometry();
  for (const [name, a] of Object.entries(geometry.attributes)) g.setAttribute(name, a);
  if (geometry.index) g.setIndex(geometry.index);
  g.boundingSphere = geometry.boundingSphere;
  return g;
}

/* ================================ textures ================================ */
const textures = new Map(); // small and everywhere the same: painted once, kept
export function sprite(kind) {
  return memo(textures, kind, () => {
    const S = 128, c = document.createElement('canvas');
    c.width = c.height = S;
    const g = c.getContext('2d'), img = g.createImageData(S, S);
    for (let y = 0; y < S; y++) {
      for (let x = 0; x < S; x++) {
        const u = (x / S) * 2 - 1, v = (y / S) * 2 - 1, r = Math.hypot(u, v);
        let a = 0, l = 255;
        if (kind === 'puff') {
          const n = fbm3(u * 2.6 + 3, v * 2.6 + 7, 0.3);
          a = clamp01((1 - r * (1 - n * 0.9) - 0.06) * 1.7) * clamp01((1 - r) * 4);
          l = 215 + 40 * clamp01(-v + n);
        } else if (kind === 'spray') {
          const n = noise3(u * 14, v * 14, 2);
          a = clamp01(1 - r) * clamp01((n - 0.45) * 4) + clamp01(1 - r * 1.5) * 0.25;
        } else if (kind === 'glow') a = Math.pow(clamp01(1 - r), 2.2);
        else if (kind === 'spark') a = clamp01(Math.pow(clamp01(1 - r), 5) * 2.5);
        else if (kind === 'foam') {
          const n = noise3(x / 5, y / 9, 5) * 0.6 + noise3(x / 2, y / 3, 8) * 0.4;
          a = clamp01((n - 0.42) * 3) * clamp01(1 - Math.abs(u)) * clamp01((1 - Math.abs(v)) * 2.5);
        }
        const i = (y * S + x) * 4;
        img.data[i] = img.data[i + 1] = img.data[i + 2] = l;
        img.data[i + 3] = clamp01(a) * 255;
      }
    }
    g.putImageData(img, 0, 0);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  });
}

/* ================================ soft particles ================================ */
// Camera-facing quads whose whole life is worked out in the vertex shader from the clock.
// from: (i) => [x,y,z] birth points; vel + spread: start velocity; gravity; wind; trail: velocity of a
// moving emitter (particles stay where they were born); once: a single burst started with fire(t).
export function particles({ count, map = 'puff', from, vel = [0, 1, 0], spread = [0.4, 0.4, 0.4], gravity = 0, wind = [0, 0, 0],
  drag = 0, life = 3, size = [0.5, 2], colour = '#ffffff', opacity = 0.6, additive = false, once = false, centre, radius = 200, stretch = 1 }) {
  const quad = new THREE.PlaneGeometry(1, 1);
  const g = new THREE.InstancedBufferGeometry();
  g.index = quad.index;
  g.setAttribute('position', quad.attributes.position);
  g.setAttribute('uv', quad.attributes.uv);
  const seed = new Float32Array(count * 4), start = new Float32Array(count * 3);
  const r = rng(count * 7 + life * 13);
  for (let i = 0; i < count; i++) {
    seed.set([(i + r()) / count, r(), r(), r()], i * 4);
    if (from) start.set(from(i, r), i * 3);
  }
  g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seed, 4));
  g.setAttribute('aFrom', new THREE.InstancedBufferAttribute(start, 3));
  g.instanceCount = count;
  const uniforms = {
    ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
    uMap: { value: sprite(map) }, uTime: { value: 0 }, uStart: { value: once ? -1e6 : 0 }, uLife: { value: life },
    uAt: { value: V() }, uVel: { value: V(...vel) }, uSpread: { value: V(...spread) }, uWind: { value: V(...wind) },
    uTrail: { value: V() }, uGravity: { value: gravity }, uDrag: { value: drag }, uSize: { value: new THREE.Vector2(...size) },
    uColour: { value: C(colour) }, uOpacity: { value: opacity }, uStretch: { value: stretch },
  };
  const material = new THREE.ShaderMaterial({
    uniforms, fog: true, transparent: true, depthWrite: false,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    vertexShader: `
      attribute vec4 aSeed; attribute vec3 aFrom;
      uniform float uTime, uStart, uLife, uGravity, uDrag, uStretch;
      uniform vec3 uAt, uVel, uSpread, uWind, uTrail; uniform vec2 uSize;
      varying vec2 vUv; varying float vA, vDepth;
      #include <fog_pars_vertex>
      void main(){
        ${once
    ? 'float age = uTime - uStart - aSeed.x * uLife * .12; float k = age / (uLife * (.65 + aSeed.w * .35));'
    : 'float age = fract(uTime / uLife + aSeed.x) * uLife; float k = age / uLife;'}
        vec3 dir = vec3(aSeed.y, aSeed.z, aSeed.w) * 2. - 1.;
        dir.x = fract(dir.x * 7.13 + aSeed.x * 3.7) * 2. - 1.;
        vec3 v = uVel + dir * uSpread;
        float t = uDrag > 0. ? (1. - exp(-uDrag * age)) / uDrag : age;
        vec3 p = uAt + aFrom + v * t + uWind * age * age * .5 - uTrail * age;
        p.y += .5 * uGravity * age * age;
        float size = mix(uSize.x, uSize.y, sqrt(clamp(k, 0., 1.))) * (.7 + .6 * aSeed.z);
        vec4 mvPosition = modelViewMatrix * vec4(p, 1.);
        float a = aSeed.y * 6.283 + age * (aSeed.z - .5) * .7;
        vec2 q = mat2(cos(a), sin(a), -sin(a), cos(a)) * position.xy;
        mvPosition.xy += q * size * vec2(1., uStretch);
        gl_Position = projectionMatrix * mvPosition;
        vUv = uv;
        vA = step(0., age) * step(k, 1.) * smoothstep(0., .08, k) * (1. - smoothstep(.45, 1., k));
        // fade out what the camera is about to fly through
        vA *= smoothstep(1., 6., -mvPosition.z);
        if (vA <= 0.) gl_Position = vec4(2., 2., 2., 1.);
        #include <fog_vertex>
      }`,
    fragmentShader: `
      uniform sampler2D uMap; uniform vec3 uColour; uniform float uOpacity;
      varying vec2 vUv; varying float vA, vDepth;
      #include <fog_pars_fragment>
      void main(){
        vec4 tx = texture2D(uMap, vUv);
        float a = tx.a * vA * uOpacity;
        if (a < .004) discard;
        gl_FragColor = vec4(uColour * tx.rgb, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        ${additive ? '#ifdef USE_FOG\n gl_FragColor.a *= 1. - smoothstep(fogNear, fogFar * 1.6, vFogDepth) * .6;\n #endif' : '#include <fog_fragment>'}
      }`,
  });
  const mesh = new THREE.Mesh(g, material);
  if (centre) { g.boundingSphere = new THREE.Sphere(centre.clone(), radius); } else mesh.frustumCulled = false;
  mesh.renderOrder = 3;
  return {
    mesh, uniforms,
    at(x, y, z) { uniforms.uAt.value.set(x, y, z); },
    fire(t) { uniforms.uStart.value = t; },
    set(t) { uniforms.uTime.value = t; },
    dispose() { g.dispose(); quad.dispose(); material.dispose(); },
  };
}
