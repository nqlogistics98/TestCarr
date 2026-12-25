// Road vehicles for the traffic, built from code: lofted bodies, riders and wheels.
// Front is -z, tyres touch y = 0, +x is the vehicle's right hand side.
// Every vehicle type is one opaque geometry plus one glass geometry, coloured per
// vertex by a "part" index, so a whole type draws as instances in two calls.
import * as THREE from 'three';
import { toCreasedNormals, mergeVertices, mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import * as weather from './weather.js';
import { cell, decalAtlas, sideSheet } from './vehicle-art.js';

const { PI, min, max, abs, sin, cos, sqrt } = Math;
const clamp01 = (t) => min(1, max(0, t));
const mix = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };

// monotone cubic through keys [[z, value], ...], no overshoot
function curve(keys) {
  const n = keys.length;
  const d = [], m = [];
  for (let i = 0; i < n - 1; i++) d.push((keys[i + 1][1] - keys[i][1]) / (keys[i + 1][0] - keys[i][0]));
  for (let i = 0; i < n; i++) {
    if (i === 0) m.push(d[0] || 0);
    else if (i === n - 1) m.push(d[n - 2]);
    else m.push(d[i - 1] * d[i] <= 0 ? 0 : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i]));
  }
  return (z) => {
    if (z <= keys[0][0]) return keys[0][1];
    if (z >= keys[n - 1][0]) return keys[n - 1][1];
    let i = 0;
    while (z > keys[i + 1][0]) i++;
    const h = keys[i + 1][0] - keys[i][0], t = (z - keys[i][0]) / h, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * keys[i][1] + (t3 - 2 * t2 + t) * h * m[i] +
      (-2 * t3 + 3 * t2) * keys[i + 1][1] + (t3 - t2) * h * m[i + 1];
  };
}

/* ================================ parts ================================ */
const P = {
  paint: 0, glass: 1, gloss: 2, matte: 3, chrome: 4, head: 5, tail: 6, indL: 7, indR: 8, plate: 9,
  interior: 10, skin: 11, cloth: 12, denim: 13, paint2: 14, sign: 15, plateY: 16, hair: 17, rubber: 18,
  alloy: 19, steel: 20, cabin: 21, blue: 22, helmet: 23,
  lens: 24, lensT: 25, mesh: 26, sticker: 27, lensL: 28, lensR: 29, pane: 30,
  face: 31, faceSteel: 32, faceDark: 33,
  cloth2: 34, mask: 35, lip: 36, white: 37, red: 38, yellow: 39, green: 40, orange: 41, pink: 42,
  wood: 43, card: 44, leaf: 45, straw: 46, cream: 47, navy: 48, khaki: 49, saloon: 50, blind: 51,
};
// colour, roughness, metalness, clearcoat, colour source (1 paint, 2 second paint, 3 jacket, 5 trousers,
// 6 another person's jacket, 7 mask or scarf), light kind
const TABLE = [
  ['#888888', 0.3, 0.3, 1, 1, 0], // paint
  ['#10171e', 0.04, 0.0, 1, 0, 0], // glass
  ['#090a0c', 0.16, 0.25, 0.5, 0, 0], // gloss black
  ['#111214', 0.82, 0.0, 0, 0, 0], // matte plastic
  ['#c9cdd4', 0.16, 1.0, 0, 0, 0], // chrome
  ['#8c939d', 0.26, 0.25, 0.35, 0, 1], // head lamp
  ['#6c060a', 0.38, 0.0, 0.25, 0, 2], // tail lamp
  ['#a9560c', 0.35, 0.0, 0.3, 0, 3], // indicator left
  ['#a9560c', 0.35, 0.0, 0.3, 0, 4], // indicator right
  ['#d9d9d3', 0.45, 0.0, 0.3, 0, 0], // white plate
  ['#151517', 0.9, 0.0, 0, 0, 0], // interior trim
  ['#a8775a', 0.65, 0.0, 0, 0, 0], // skin
  ['#444444', 0.86, 0.0, 0, 3, 0], // clothes
  ['#222c3d', 0.9, 0.0, 0, 5, 0], // trousers
  ['#888888', 0.36, 0.15, 0.7, 2, 0], // second paint
  ['#2a2012', 0.35, 0.0, 0.5, 0, 5], // lit sign
  ['#d7ad14', 0.45, 0.0, 0.3, 0, 0], // yellow plate
  ['#1d140d', 0.75, 0.0, 0, 0, 0], // hair
  ['#131315', 0.9, 0.0, 0, 0, 0], // rubber
  ['#aab0ba', 0.3, 0.92, 0, 0, 0], // alloy
  ['#8d9095', 0.5, 0.7, 0, 0, 0], // steel
  ['#4a463e', 0.8, 0.0, 0, 0, 6], // lit saloon ceiling (bus)
  ['#173a86', 0.4, 0.1, 0.3, 0, 0], // blue
  ['#888888', 0.2, 0.2, 1, 2, 0], // helmet
  // the rest take their picture from the shared atlas
  ['#14161a', 0.16, 0.2, 0.5, 4, 1], // head lamp lens
  ['#2a0406', 0.2, 0.0, 0.6, 4, 2], // tail lamp lens
  ['#0b0c0e', 0.42, 0.35, 0.0, 4, 0], // grille and intakes
  ['#d9d9d3', 0.42, 0.0, 0.3, 4, 0], // plate and badge
  ['#a9560c', 0.24, 0.0, 0.5, 4, 3], // indicator lens left
  ['#a9560c', 0.24, 0.0, 0.5, 4, 4], // indicator lens right
  ['#0e1319', 0.05, 0.1, 1, 4, 0], // dark glazing that has nothing behind it
  ['#b9bfc8', 0.27, 0.82, 0, 4, 0], // alloy wheel face
  ['#a9aeb6', 0.42, 0.6, 0, 4, 0], // steel wheel face and brake disc
  ['#202226', 0.4, 0.45, 0, 4, 0], // black wheel face
  // people, loads and local vehicles
  ['#555555', 0.86, 0.0, 0, 6, 0], // second person's clothes
  ['#888888', 0.8, 0.0, 0, 7, 0], // mask, scarf, sleeves
  ['#8a4a40', 0.5, 0.0, 0, 0, 0], // lips
  ['#dcdbd4', 0.55, 0.0, 0.2, 0, 0], // white
  ['#a51d17', 0.45, 0.0, 0.4, 0, 0], // red
  ['#e2ab12', 0.42, 0.0, 0.4, 0, 0], // yellow
  ['#1d6b45', 0.45, 0.0, 0.3, 0, 0], // green
  ['#e0661a', 0.45, 0.0, 0.2, 0, 0], // orange
  ['#d9607e', 0.7, 0.0, 0, 0, 0], // blossom pink
  ['#8a6238', 0.72, 0.0, 0, 0, 0], // wood
  ['#a5825a', 0.88, 0.0, 0, 0, 0], // cardboard
  ['#2c5522', 0.7, 0.0, 0, 0, 0], // leaves
  ['#b99a62', 0.85, 0.0, 0, 0, 0], // bamboo and straw
  ['#cfc4a4', 0.5, 0.0, 0.3, 0, 0], // cream
  ['#1a2646', 0.6, 0.0, 0.2, 0, 0], // navy
  ['#7b714f', 0.9, 0.0, 0, 0, 0], // canvas
  ['#6e6658', 0.8, 0.0, 0, 0, 6], // lit saloon (buses and trams)
  ['#101114', 0.3, 0.0, 0.3, 4, 5], // destination blind
];
const NPART = TABLE.length;

/* ================================ triangle soup ================================ */
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const add3 = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const lerp3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];

class Soup {
  constructor() {
    this.pos = []; this.part = []; this.ao = []; this.drv = []; this.limb = []; this.duv = [];
    this.side = null; // { zf, zr, h }: flank paint takes the vehicle's side sheet
    this.driver = 0; // non-zero marks an occupant (hidden when parked); value = seat offset from centre
    this.occlude = null; // (x, y, z) -> baked ambient occlusion
  }

  tri(a, b, c, part, limbs, uvs) {
    const n = cross(sub(b, a), sub(c, a));
    const area = n[0] * n[0] + n[1] * n[1] + n[2] * n[2];
    if (area < 2e-10 && !limbs) return;
    const v = [a, b, c];
    const box = this.side;
    if (!uvs && box && (part === P.paint || part === P.paint2) && n[0] * n[0] > 0.3 * area) {
      uvs = v.map((p) => [clamp01((p[2] - box.zf) / (box.zr - box.zf)), clamp01(p[1] / box.h)]);
    }
    for (let i = 0; i < 3; i++) {
      this.pos.push(v[i][0], v[i][1], v[i][2]);
      this.part.push(part);
      this.ao.push(this.occlude ? this.occlude(v[i][0], v[i][1], v[i][2]) : 1);
      this.drv.push(this.driver);
      if (uvs) this.duv.push(uvs[i][0], uvs[i][1]); else this.duv.push(-1, -1);
      if (limbs) this.limb.push(...limbs[i]); else this.limb.push(0, 0, 0, 0);
    }
  }

  quad(a, b, c, d, part, t) {
    this.tri(a, b, c, part, null, t && [t[0], t[1], t[2]]);
    this.tri(a, c, d, part, null, t && [t[0], t[2], t[3]]);
  }

  // quad wound so that it faces `towards`
  face(a, b, c, d, part, towards, t) {
    const n = cross(sub(c, a), sub(d, b));
    if (dot(n, towards) >= 0) this.quad(a, b, c, d, part, t);
    else this.quad(a, d, c, b, part, t && [t[0], t[3], t[2], t[1]]);
  }

  // any three.js primitive, already transformed
  geo(g, part) {
    const flat = g.index ? g.toNonIndexed() : g;
    const p = flat.attributes.position.array;
    for (let i = 0; i < p.length; i += 9) {
      this.tri([p[i], p[i + 1], p[i + 2]], [p[i + 3], p[i + 4], p[i + 5]], [p[i + 6], p[i + 7], p[i + 8]], part);
    }
  }

  box(w, h, d, x, y, z, part, rx = 0, ry = 0, rz = 0) {
    const g = new THREE.BoxGeometry(w, h, d);
    if (rx) g.rotateX(rx);
    if (rz) g.rotateZ(rz);
    if (ry) g.rotateY(ry);
    this.geo(g.translate(x, y, z), part);
  }

  // box with soft vertical and top edges (chamfered), for cargo bodies
  rbox(x0, x1, y0, y1, z0, z1, r, part) {
    const ring = (y, i) => [
      [x0 + i, y, z0 + r], [x0 + r, y, z0 + i], [x1 - r, y, z0 + i], [x1 - i, y, z0 + r],
      [x1 - i, y, z1 - r], [x1 - r, y, z1 - i], [x0 + r, y, z1 - i], [x0 + i, y, z1 - r],
    ];
    const rows = [ring(y0, 0), ring(y1 - r, 0), ring(y1, r * 0.8)];
    const mid = [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2];
    for (let k = 0; k < rows.length - 1; k++) {
      for (let j = 0; j < 8; j++) {
        const a = rows[k][j], b = rows[k][(j + 1) % 8], c = rows[k + 1][(j + 1) % 8], d = rows[k + 1][j];
        this.face(a, b, c, d, part, sub(lerp3(a, c, 0.5), mid));
      }
    }
    for (const [row, up] of [[rows[2], 1], [rows[0], -1]]) {
      for (let j = 1; j < 7; j++) {
        const a = row[0], b = row[j], c = row[j + 1];
        if (cross(sub(b, a), sub(c, a))[1] * up >= 0) this.tri(a, b, c, part);
        else this.tri(a, c, b, part);
      }
    }
  }

  // round bar along a path; radius may vary per point
  tube(path, radius, part, segs = 6, caps = true) {
    const R = (i) => (Array.isArray(radius) ? radius[i] : radius);
    const rings = path.map((p, i) => {
      const t = norm(sub(path[min(path.length - 1, i + 1)], path[max(0, i - 1)]));
      let u = cross(t, abs(t[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]);
      u = norm(u);
      const v = cross(t, u);
      return Array.from({ length: segs }, (_, j) => {
        const a = (j / segs) * PI * 2;
        return add3(add3(p, u, cos(a) * R(i)), v, sin(a) * R(i));
      });
    });
    for (let i = 0; i < path.length - 1; i++) {
      for (let j = 0; j < segs; j++) {
        const k = (j + 1) % segs;
        const a = rings[i][j], b = rings[i][k], c = rings[i + 1][k], d = rings[i + 1][j];
        this.face(a, b, c, d, part, sub(lerp3(a, c, 0.5), lerp3(path[i], path[i + 1], 0.5)));
      }
    }
    if (caps) {
      for (const [i, j] of [[0, 1], [path.length - 1, path.length - 2]]) {
        const out = norm(sub(path[i], path[j]));
        const tip = add3(path[i], out, R(i) * 0.6);
        for (let s = 0; s < segs; s++) {
          const a = rings[i][s], b = rings[i][(s + 1) % segs];
          if (dot(cross(sub(b, a), sub(tip, a)), out) >= 0) this.tri(a, b, tip, part);
          else this.tri(b, a, tip, part);
        }
      }
    }
  }

  // rounded sections threaded along z: rows [z, yCentre, halfWidth, halfHeight, xCentre]
  // square < 1 squares the sections off, like moulded panels
  loftZ(rows, part, segs = 14, square = 0.8) {
    const pw = (v) => Math.sign(v) * abs(v) ** square;
    const rings = rows.map(([z, cy, w, h, cx = 0]) => Array.from({ length: segs }, (_, j) => {
      const a = (j / segs) * PI * 2;
      return [cx + pw(cos(a)) * w, cy + pw(sin(a)) * h, z];
    }));
    for (let i = 0; i < rows.length - 1; i++) {
      for (let j = 0; j < segs; j++) {
        const k = (j + 1) % segs;
        const a = rings[i][j], b = rings[i][k], c = rings[i + 1][k], d = rings[i + 1][j];
        const axis = [rows[i][4] || 0, (rows[i][1] + rows[i + 1][1]) / 2, (rows[i][0] + rows[i + 1][0]) / 2];
        this.face(a, b, c, d, part, sub(lerp3(a, c, 0.5), axis));
      }
    }
    for (const [i, dir] of [[0, -1], [rows.length - 1, 1]]) {
      const mid = [rows[i][4] || 0, rows[i][1], rows[i][0]];
      for (let j = 0; j < segs; j++) {
        const a = rings[i][j], b = rings[i][(j + 1) % segs];
        if (cross(sub(b, a), sub(mid, a))[2] * dir >= 0) this.tri(a, b, mid, part);
        else this.tri(b, a, mid, part);
      }
    }
  }

  // a mudguard: an arc over a wheel, seen from above and below
  guard(zw, yw, r, from, to, half, part, n = 10) {
    let prev = null;
    for (let i = 0; i <= n; i++) {
      const a = mix(from, to, i / n) * PI;
      const at = (x, rad) => [x, yw + rad * sin(a), zw - rad * cos(a)];
      const ring = [at(-half, r - 0.022), at(-half * 0.6, r), at(half * 0.6, r), at(half, r - 0.022)];
      if (prev) {
        const out = [0, sin(a), -cos(a)];
        for (let k = 0; k < 3; k++) {
          this.face(prev[k], ring[k], ring[k + 1], prev[k + 1], part, out);
          this.face(prev[k], ring[k], ring[k + 1], prev[k + 1], P.matte, [0, -out[1], -out[2]]);
        }
      }
      prev = ring;
    }
  }

  // stacked ellipses: [[centre, rx, rz], ...] from bottom to top, closed at both ends
  stack(rows, part, segs = 9) {
    const rings = rows.map(([c, rx, rz]) => Array.from({ length: segs }, (_, j) => {
      const a = (j / segs) * PI * 2;
      return [c[0] + cos(a) * rx, c[1], c[2] + sin(a) * rz];
    }));
    for (let i = 0; i < rows.length - 1; i++) {
      for (let j = 0; j < segs; j++) {
        const k = (j + 1) % segs;
        const a = rings[i][j], b = rings[i][k], c = rings[i + 1][k], d = rings[i + 1][j];
        this.face(a, b, c, d, part, sub(lerp3(a, c, 0.5), lerp3(rows[i][0], rows[i + 1][0], 0.5)));
      }
    }
    for (const [i, up] of [[0, -1], [rows.length - 1, 1]]) {
      for (let j = 0; j < segs; j++) {
        const a = rings[i][j], b = rings[i][(j + 1) % segs], c = rows[i][0];
        if (cross(sub(b, a), sub(c, a))[1] * up >= 0) this.tri(a, b, c, part);
        else this.tri(b, a, c, part);
      }
    }
  }

  ball(c, rx, ry, rz, part, w = 9, h = 7, thetaLength = PI) {
    this.geo(new THREE.SphereGeometry(1, w, h, 0, PI * 2, 0, thetaLength).scale(rx, ry, rz).translate(c[0], c[1], c[2]), part);
  }

  // bend the finished soup (rake of nose and tail)
  warp(fn) {
    const p = this.pos;
    for (let i = 0; i < p.length; i += 3) {
      const q = fn(p[i], p[i + 1], p[i + 2]);
      p[i] = q[0]; p[i + 1] = q[1]; p[i + 2] = q[2];
    }
  }

  finish() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('part', new THREE.Float32BufferAttribute(this.part, 1));
    g.setAttribute('ao', new THREE.Float32BufferAttribute(this.ao, 1));
    g.setAttribute('drv', new THREE.Float32BufferAttribute(this.drv, 1));
    g.setAttribute('limb', new THREE.Float32BufferAttribute(this.limb, 4));
    g.setAttribute('duv', new THREE.Float32BufferAttribute(this.duv, 2));
    const full = toCreasedNormals(g.clone(), PI * 0.21);
    // people, tyres and helmets are round forms: smooth them further than the panels
    const round = toCreasedNormals(g, PI * 0.42);
    const soft = new Set([P.skin, P.cloth, P.denim, P.hair, P.helmet, P.rubber, P.cloth2, P.mask, P.lip, P.leaf, P.pink, P.orange, P.straw, P.card, P.cream]);
    for (let i = 0; i < full.attributes.part.count; i++) {
      if (!soft.has(full.attributes.part.getX(i))) continue;
      for (let k = 0; k < 3; k++) full.attributes.normal.array[i * 3 + k] = round.attributes.normal.array[i * 3 + k];
    }
    const split = (want) => {
      const keep = [];
      for (let i = 0; i < full.attributes.part.count; i += 3) {
        if ((full.attributes.part.getX(i) === P.glass) === want) keep.push(i, i + 1, i + 2);
      }
      if (!keep.length) return null;
      const out = new THREE.BufferGeometry();
      for (const [name, a] of Object.entries(full.attributes)) {
        const n = a.itemSize, data = new Float32Array(keep.length * n);
        keep.forEach((v, i) => { for (let k = 0; k < n; k++) data[i * n + k] = a.array[v * n + k]; });
        out.setAttribute(name, new THREE.BufferAttribute(data, n));
      }
      const m = mergeVertices(out, 1e-4);
      m.userData.tris = m.index.count / 3;
      return m;
    };
    return { body: split(false), glass: split(true) };
  }
}

/* ================================ lofted shell ================================ */
// Column indices of the half cross-section, from the roof centre line down to the floor.
const FULL_COLS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16];
const LOW_COLS = [0, 3, 4, 5, 7, 8, 10, 11, 13, 14, 16];
const FAR_COLS = [0, 4, 5, 8, 11, 14, 16];

function makeShell(spec) {
  const { zf, zr, half } = spec;
  const top = curve(spec.top), belt = curve(spec.belt), low = curve(spec.low);
  const plan = curve(spec.plan || [[zf, 0.9], [zf + 0.8, 0.99], [zf + 1.6, 1], [zr - 1.4, 1], [zr, 0.93]]);
  const [Rf, Rr] = spec.round || [0.34, 0.24];
  const crownMax = spec.crown ?? 0.07, tumble = spec.tumble ?? 0.34, beltW = spec.beltW ?? 0.95;
  const arches = spec.arches || [];

  const archAt = (z) => {
    let ya = 0, flare = 0;
    for (const [zw, r, R] of arches) {
      const d = abs(z - zw);
      if (d < R) ya = max(ya, r + sqrt(R * R - d * d));
      else if (d < R + 0.035) ya = max(ya, r * (1 - (d - R) / 0.035));
      flare = max(flare, 1 - (d / (R * 1.25)) ** 2);
    }
    return [ya, max(0, flare) * (spec.flare ?? 0.018)];
  };

  const inBed = (z) => spec.bed && z >= spec.bed[0];

  // the 17 points [x, y] of the right half at z
  function section(z) {
    const ef = z - zf, er = zr - z;
    let W = half * plan(z);
    if (ef < Rf) W -= Rf - sqrt(max(0, Rf * Rf - (Rf - ef) ** 2));
    if (er < Rr) W -= Rr - sqrt(max(0, Rr * Rr - (Rr - er) ** 2));
    const end = ef < 0.11 ? ef / 0.11 : er < 0.11 ? er / 0.11 : 1;
    const k = 1 - sqrt(1 - (1 - clamp01(end)) ** 2);
    const yB = belt(z), yBot = low(z) + k * 0.05;
    const wb = W * beltW;
    const [ya, flare] = archAt(z);
    const xin = min(spec.inner ?? half - 0.3, W * 0.8);
    let pts;
    if (inBed(z)) {
      const floor = top(z);
      pts = [[0, floor], [wb * 0.4, floor], [wb * 0.7, floor], [wb * 0.86, floor], [wb - 0.09, floor],
        [wb - 0.085, floor + 0.05], [wb - 0.08, mix(floor, yB, 0.6)], [wb - 0.072, yB - 0.005], [wb, yB]];
    } else {
      // never below the shoulder, or the ends of the bonnet fold over
      const yT = max(top(z) - k * 0.04, yB + 0.01);
      const cab = clamp01((yT - yB - 0.06) / 0.3);
      const crown = mix(spec.hoodCrown ?? 0.035, crownMax, cab);
      const yr = max(yT - crown, yB + 0.004);
      const wr = wb - max(0, yr - yB) * tumble - 0.016;
      const d = yT - yr;
      const g = (t, bulge) => [mix(wr, wb, t) + bulge * cab, mix(yr, yB, t)];
      pts = [[0, yT], [wr * 0.45, yT - d * 0.09], [wr * 0.74, yT - d * 0.28], [wr * 0.92, yT - d * 0.62], [wr, yr],
        g(0.09, 0.008), g(0.52, 0.02), g(0.91, 0.006), [wb, yB]];
    }
    const lift = (y, off) => (ya ? max(y, ya + off) : y);
    // a shoulder, the shadow line under it, then the swell of the doors
    const span = max(0.02, yB - yBot);
    // the groove fades out over the arches, or it would follow their curve like a dent
    const groove = yB - min(0.086, span * 0.26);
    const crease = (spec.crease ?? 0.018) * (ya ? 1 - clamp01((ya + 0.07 - groove) / 0.07) : 1);
    pts.push(
      [W * 0.996 + flare * 0.2, lift(yB - min(0.05, span * 0.14), 0.03)],
      [W * (1 - crease * 1.2) + flare * 0.4, lift(groove, 0.022)],
      [W + flare, lift(yBot + span * 0.5, 0.015)],
      [W * 0.985 + flare, lift(yBot + min(0.17, span * 0.3), 0.009)],
      [W * 0.958 + flare, lift(yBot + min(0.035, span * 0.08), 0.003)],
      [W * 0.9 + flare, lift(yBot, 0)],
      [xin, lift(yBot, 0)],
      [0, yBot],
    );
    return pts;
  }

  // lateral position of the skin at height y
  function sideX(z, y) {
    const p = section(z);
    if (y >= p[4][1]) return p[4][0];
    for (let j = 4; j < 14; j++) {
      const [x0, y0] = p[j], [x1, y1] = p[j + 1];
      if (y <= y0 && y >= y1) return mix(x0, x1, (y0 - y) / (y0 - y1 || 1));
    }
    return p[13][0];
  }

  // half width of the body at (z, y), or -1 above its skin
  function halfAt(z, y) {
    const p = section(z);
    if (y > p[0][1] + 0.001) return -1;
    if (y < p[4][1]) return sideX(z, y);
    for (let j = 0; j < 4; j++) {
      const [x0, y0] = p[j], [x1, y1] = p[j + 1];
      if (y <= y0 && y >= y1) return mix(x0, x1, (y0 - y) / (y0 - y1 || 1));
    }
    return p[4][0];
  }

  // z of the nose (dir -1) or tail (dir +1) surface at lateral x, height y
  const bulge = spec.bulge ?? [0.045, 0.02];
  function endZ(x, y, dir) {
    const z0 = dir < 0 ? zf : zr, b = bulge[dir < 0 ? 0 : 1];
    const w0 = halfAt(z0, y);
    if (w0 >= 0 && abs(x) <= w0) return z0 + dir * b * (1 - (x / (w0 || 1)) ** 2);
    let lo = 0, hi = 0.9;
    for (let i = 0; i < 14; i++) {
      const m = (lo + hi) / 2;
      if (halfAt(z0 - dir * m, y) < abs(x)) lo = m; else hi = m;
    }
    return z0 - dir * hi;
  }

  return { spec, section, sideX, endZ, top, belt, low, inBed, archAt, bulge };
}

function stations(shell, lod) {
  const s = shell.spec, { zf, zr } = s;
  const set = [];
  const step = lod === 2 ? 2.4 : lod ? 0.75 : s.step ?? 0.23;
  const n = max(2, Math.ceil((zr - zf) / step));
  for (let i = 0; i <= n; i++) set.push(zf + ((zr - zf) * i) / n);
  for (const e of lod === 2 ? [0.14] : lod ? [0.1] : [0.015, 0.045, 0.1, 0.19]) set.push(zf + e, zr - e);
  const hard = [s.cowl, s.roofF, s.roofR, s.rearBase, ...(s.sideGlass || [])];
  if (!lod) for (const [c, w] of s.pillars || []) hard.push(c - w, c + w);
  if (!lod) for (const [a, b] of s.doors || []) hard.push(a, a + 0.05, b - 0.05, b);
  if (s.bed) hard.push(s.bed[0] - 0.015, s.bed[0]);
  if (!lod) hard.push(...(s.splits || []));
  for (const z of hard) if (z !== undefined && z > zf && z < zr) set.push(z);
  for (const [zw, , R] of s.arches || []) {
    const m = lod === 2 ? 2 : lod ? 4 : 8;
    for (let i = 0; i <= m; i++) set.push(zw - R * cos((i / m) * PI));
    if (lod < 2) set.push(zw - R - 0.035, zw + R + 0.035);
  }
  const hardSet = new Set(hard);
  const out = [];
  for (const z of set.sort((a, b) => a - b)) {
    if (z < zf || z > zr) continue;
    const last = out[out.length - 1];
    if (out.length && z - last < 0.012) { if (hardSet.has(z)) out[out.length - 1] = z; continue; }
    out.push(z);
  }
  return out;
}

// which material a strip of the loft (between column j and the next) gets at z
function classify(shell, j, z, side) {
  const s = shell.spec;
  const within = (a, b) => a !== undefined && z > a && z < b;
  if (j >= 13) return P.matte;
  if (j === 12) return s.cladding ? P.matte : (s.lower ?? P.paint);
  if (shell.inBed(z)) return j < 8 ? P.matte : P.paint;
  if (s.doors && j >= 5 && j <= 11 && side === s.doorSide) {
    for (const [a, b] of s.doors) {
      if (z > a && z < b) return z < a + 0.05 || z > b - 0.05 || j === 7 ? P.gloss : P.glass;
    }
  }
  if (j <= 2) {
    if (within(s.cowl, s.roofF) || within(s.roofR, s.rearBase)) return P.glass;
    return s.roof && z > s.roofF && z < s.roofR ? s.roof : P.paint;
  }
  if (j === 3) return within(s.cowl, s.roofF) ? P.gloss : P.paint;
  if (s.sideGlass && within(s.sideGlass[0], s.sideGlass[1])) {
    for (const [c, w] of s.pillars || []) if (abs(z - c) < w) return j >= 5 && j <= 7 ? P.gloss : P.paint;
    if (j === 5 || j === 6) return P.glass;
    if (j === 7) return P.gloss;
    if (j === 4) return s.frame ?? P.paint;
  }
  if (j === 8 && s.stripe) return P.paint2;
  return P.paint;
}

function loft(soup, shell, lod) {
  const cols = lod === 2 ? FAR_COLS : lod ? LOW_COLS : FULL_COLS;
  const zs = stations(shell, lod);
  const rows = zs.map((z) => shell.section(z));
  for (let i = 0; i < zs.length - 1; i++) {
    const zm = (zs[i] + zs[i + 1]) / 2;
    for (let c = 0; c < cols.length - 1; c++) {
      const j = cols[c], k = cols[c + 1];
      for (const side of [1, -1]) {
        const part = classify(shell, j, zm, side);
        const a = [rows[i][j][0] * side, rows[i][j][1], zs[i]], b = [rows[i][k][0] * side, rows[i][k][1], zs[i]];
        const cc = [rows[i + 1][k][0] * side, rows[i + 1][k][1], zs[i + 1]], d = [rows[i + 1][j][0] * side, rows[i + 1][j][1], zs[i + 1]];
        if (side > 0) soup.quad(a, d, cc, b, part);
        else soup.quad(a, b, cc, d, part);
      }
    }
  }
  // nose and tail faces
  const s = shell.spec;
  for (const dir of [-1, 1]) {
    const z0 = dir < 0 ? s.zf : s.zr;
    const ring = shell.section(z0);
    const b = shell.bulge[dir < 0 ? 0 : 1];
    const W = ring[11][0] || 1;
    const col = lod === 2 ? [0, 8, 11, 14] : lod ? [0, 4, 8, 11, 13, 14] : [0, 1, 2, 3, 4, 6, 8, 9, 10, 11, 12, 13, 14];
    const fr = lod ? [1, 0] : [1, 0.82, 0.5, 0];
    const pt = (j, f) => {
      const x = ring[j][0] * f;
      return [x, ring[j][1], z0 + dir * b * (1 - clamp01(abs(x) / W) ** 2) * (f === 1 ? 0 : 1)];
    };
    for (let c = 0; c < col.length - 1; c++) {
      const j = col[c], k = col[c + 1];
      const y = (ring[j][1] + ring[k][1]) / 2;
      const part = y < ring[16][1] + (s.valance ?? 0.13) ? P.matte : P.paint;
      for (let f = 0; f < fr.length - 1; f++) {
        for (const side of [1, -1]) {
          const q = [pt(j, fr[f]), pt(k, fr[f]), pt(k, fr[f + 1]), pt(j, fr[f + 1])].map((p) => [p[0] * side, p[1], p[2]]);
          soup.face(q[0], q[1], q[2], q[3], part, [side * 0.05, 0, dir]);
        }
      }
    }
  }
}

// A thin panel lying on the nose or tail: rect in x / y, with sheared corners.
// pts = [[x, y], ...] four corners (inner-bottom, outer-bottom, outer-top, inner-top), x > 0
// uv: atlas rectangle [u0, v0, u1, v1] stretched over the panel
function endPatch(soup, shell, dir, pts, part, { offset = 0.012, nu = 6, nv = 2, mirror = true, wrap = 0.15, uv = null } = {}) {
  const z0 = dir < 0 ? shell.spec.zf : shell.spec.zr;
  const at = (u, v) => {
    let x = mix(mix(pts[0][0], pts[1][0], u), mix(pts[3][0], pts[2][0], u), v);
    const y = mix(mix(pts[0][1], pts[1][1], u), mix(pts[3][1], pts[2][1], u), v);
    // lamps turn the corner only a little way
    const lim = max(0.02, shell.sideX(z0 - dir * wrap, y) - 0.004);
    x = max(-lim, min(x, lim));
    return [x, y, shell.endZ(x, y, dir)];
  };
  const out = (u, v) => {
    const e = 0.02;
    const p = at(u, v);
    const du = sub(at(min(1, u + e), v), at(max(0, u - e), v)), dv = sub(at(u, min(1, v + e)), at(u, max(0, v - e)));
    let n = norm(cross(du, dv));
    if (n[2] * dir + n[0] * Math.sign(p[0]) * 0.5 < 0) n = [-n[0], -n[1], -n[2]];
    return [p, n];
  };
  const grid = [];
  for (let i = 0; i <= nu; i++) {
    for (let j = 0; j <= nv; j++) {
      const [p, n] = out(i / nu, j / nv);
      grid.push(add3(p, n, offset));
    }
  }
  for (const side of mirror ? [1, -1] : [1]) {
    const g = (i, j) => { const p = grid[i * (nv + 1) + j]; return [p[0] * side, p[1], p[2]]; };
    const t = (i, j) => [mix(uv[0], uv[2], i / nu), mix(uv[1], uv[3], j / nv)];
    const material = part === 'ind' ? (side > 0 ? P.indR : P.indL) : part === 'lensInd' ? (side > 0 ? P.lensR : P.lensL) : part;
    for (let i = 0; i < nu; i++) {
      for (let j = 0; j < nv; j++) {
        const towards = [g(i, j)[0] * 0.3, 0, dir];
        soup.face(g(i, j), g(i + 1, j), g(i + 1, j + 1), g(i, j + 1), material, towards,
          uv && [t(i, j), t(i + 1, j), t(i + 1, j + 1), t(i, j + 1)]);
      }
    }
  }
}

// a single picture across the middle of an end, the right way round for whoever looks at it
function label(soup, shell, dir, w, y0, y1, part, name, opts = {}) {
  const a = dir < 0 ? w : -w;
  endPatch(soup, shell, dir, [[a, y0], [-a, y0], [-a, y1], [a, y1]], part, { nu: 8, nv: 2, ...opts, mirror: false, uv: cell(name) });
}

// moulding along the flank at constant height
function strake(soup, shell, z0, z1, y, h, part, offset = 0.006, n = 10) {
  for (const side of [1, -1]) {
    for (let i = 0; i < n; i++) {
      const a = mix(z0, z1, i / n), b = mix(z0, z1, (i + 1) / n);
      const p = (z, dy) => [(shell.sideX(z, y + dy) + offset) * side, y + dy, z];
      soup.face(p(a, -h / 2), p(b, -h / 2), p(b, h / 2), p(a, h / 2), part, [side, 0, 0]);
    }
  }
}

// lip around a wheel arch
function archTrim(soup, shell, zw, r, R, width, part, proud = 0.018, n = 10) {
  for (const side of [1, -1]) {
    let prev = null;
    for (let i = 0; i <= n; i++) {
      const a = -0.12 + ((PI + 0.24) * i) / n;
      const at = (rad, lift) => {
        const y = max(0.2, r + rad * sin(a)), z = zw - rad * cos(a);
        return [(shell.sideX(z, y + 0.03) + lift) * side, y, z];
      };
      const ring = [at(R - 0.012, -0.03), at(R - 0.008, proud), at(R + width, proud * 0.6), at(R + width + 0.012, -0.012)];
      if (prev) for (let k = 0; k < 3; k++) soup.face(prev[k], ring[k], ring[k + 1], prev[k + 1], part, [side, 0.4, 0]);
      prev = ring;
    }
  }
}

function mirrors(soup, shell, lod, { z, big = false, arm = 0.1 } = {}) {
  const s = shell.spec;
  const y = shell.belt(z) + (big ? 0.32 : 0.075);
  const x = shell.sideX(z, shell.belt(z) - 0.03) + arm;
  for (const side of [1, -1]) {
    if (big) {
      // tall rounded housing, mirror glass facing back, a small wide angle one under it, two tube arms
      soup.rbox(x * side - 0.065, x * side + 0.065, y - 0.17, y + 0.26, z - 0.08, z + 0.07, 0.05, P.gloss);
      soup.rbox(x * side - 0.06, x * side + 0.06, y - 0.3, y - 0.19, z - 0.065, z + 0.065, 0.035, P.gloss);
      soup.face([x * side - 0.045, y - 0.13, z + 0.074], [x * side + 0.045, y - 0.13, z + 0.074], [x * side + 0.045, y + 0.21, z + 0.074], [x * side - 0.045, y + 0.21, z + 0.074], P.chrome, [0, 0, 1]);
      soup.tube([[(x - arm) * side, y + 0.34, z + 0.14], [(x - 0.04) * side, y + 0.33, z + 0.02], [x * side, y + 0.24, z]], 0.018, P.matte, 5, false);
      soup.tube([[(x - arm) * side, y - 0.36, z + 0.14], [(x - 0.04) * side, y - 0.34, z + 0.02], [x * side, y - 0.28, z]], 0.018, P.matte, 5, false);
      continue;
    }
    if (lod) { soup.rbox(x * side - 0.085, x * side + 0.085, y - 0.055, y + 0.055, z - 0.05, z + 0.055, 0.03, P.paint); continue; }
    // a rounded housing that swells away from the door, glass facing back
    const cx = x * side;
    soup.stack([
      [[cx - side * 0.012, y - 0.062, z], 0.055, 0.034], [[cx, y - 0.042, z - 0.004], 0.09, 0.055],
      [[cx + side * 0.006, y + 0.022, z - 0.004], 0.1, 0.06], [[cx + side * 0.004, y + 0.052, z], 0.085, 0.048], [[cx, y + 0.064, z + 0.004], 0.04, 0.024],
    ], s.darkMirror ? P.gloss : P.paint, 10);
    soup.rbox(cx - 0.078, cx + 0.078, y - 0.04, y + 0.038, z + 0.048, z + 0.064, 0.025, P.pane);
    soup.tube([[(x - arm - 0.015) * side, y - 0.085, z + 0.02], [(x - 0.05) * side, y - 0.05, z]], 0.024, P.matte, 5, false);
    soup.box(0.014, 0.014, 0.06, (x + 0.1) * side, y + 0.012, z - 0.012, side > 0 ? P.indR : P.indL);
  }
}

/* ================================ people ================================ */
// A body swept from hips to neck: ellipses square to the spine, deeper at the chest than the back.
// rows: [t along the spine, half width, depth in front, depth behind]
const TORSO = [
  [-0.04, 0.118, 0.085, 0.092], [0.02, 0.156, 0.108, 0.118], [0.12, 0.152, 0.104, 0.11], [0.3, 0.134, 0.096, 0.094],
  [0.52, 0.158, 0.118, 0.103], [0.72, 0.182, 0.128, 0.11], [0.88, 0.2, 0.104, 0.11], [0.98, 0.17, 0.082, 0.094], [1.06, 0.074, 0.062, 0.066],
];
const TORSO_LOW = [TORSO[0], TORSO[1], TORSO[3], TORSO[5], TORSO[6], TORSO[8]];
function torso(soup, hip, chest, lod, part = P.cloth, broad = 1) {
  const a = norm(sub(chest, hip));
  const front = norm(cross([1, 0, 0], a)); // towards -z
  if (front[2] > 0) for (let i = 0; i < 3; i++) front[i] = -front[i];
  const rows = lod ? TORSO_LOW : TORSO, segs = lod ? 8 : 14;
  const rings = rows.map(([t, w, f, b]) => {
    const c = lerp3(hip, chest, t);
    return { c, pts: Array.from({ length: segs }, (_, j) => {
      const g = (j / segs) * PI * 2;
      const s = sin(g), k = Math.sign(cos(g)) * abs(cos(g)) ** 0.85;
      return add3(add3(c, [1, 0, 0], k * w * broad), front, s * (s > 0 ? f : b) * broad);
    }) };
  });
  for (let i = 0; i < rings.length - 1; i++) {
    for (let j = 0; j < segs; j++) {
      const k = (j + 1) % segs;
      const p = rings[i].pts[j], q = rings[i].pts[k], r = rings[i + 1].pts[k], u = rings[i + 1].pts[j];
      soup.face(p, q, r, u, part, sub(lerp3(p, r, 0.5), lerp3(rings[i].c, rings[i + 1].c, 0.5)));
    }
  }
  for (const [i, dir] of [[0, -1], [rings.length - 1, 1]]) {
    const { c, pts } = rings[i];
    for (let j = 0; j < segs; j++) {
      const p = pts[j], q = pts[(j + 1) % segs];
      if (dot(cross(sub(p, c), sub(q, c)), a) * dir >= 0) soup.tri(c, p, q, part);
      else soup.tri(c, q, p, part);
    }
  }
  if (!lod) {
    const at = (t, x, out) => add3(add3(lerp3(hip, chest, t), [1, 0, 0], x), front, out);
    // zip, collar and hem of a jacket
    soup.tube([at(0.04, 0, 0.11), at(0.3, 0, 0.099), at(0.52, 0, 0.12), at(0.74, 0, 0.13), at(0.96, 0, 0.09)], 0.0045, P.matte, 4, false);
    const collar = Array.from({ length: 11 }, (_, i) => { const g = (i / 10) * PI * 2; return at(1.04 - (sin(g) > 0 ? sin(g) * 0.04 : 0), cos(g) * 0.076, sin(g) * 0.072); });
    soup.tube(collar, 0.017, part, 5, false);
    const hem = Array.from({ length: 13 }, (_, i) => { const g = (i / 12) * PI * 2; return at(0.035, cos(g) * 0.152 * broad, sin(g) * (sin(g) > 0 ? 0.105 : 0.116) * broad); });
    soup.tube(hem, 0.012, part, 4, false);
  }
}
// an arm or leg: thick at the root, rounded at the joint, slim at the end
function limb(soup, a, b, c, radii, part, lod) {
  const [r0, r1, r2] = radii;
  const path = [a, lerp3(a, b, 0.45), lerp3(a, b, 0.88), lerp3(lerp3(a, b, 0.97), lerp3(b, c, 0.03), 0.5), lerp3(b, c, 0.12), lerp3(b, c, 0.55), c];
  const radius = [r0, mix(r0, r1, 0.3), r1 * 1.04, r1 * 1.1, r1 * 1.02, mix(r1, r2, 0.35), r2];
  if (lod) soup.tube([a, b, c], radii, part, 6);
  else soup.tube(path, radius, part, 9);
}
// a shoe with a sole, toe towards -z
function shoe(soup, [x, y, z], lod, part = P.matte) {
  soup.loftZ([[z + 0.08, y + 0.008, 0.038, 0.042, x], [z + 0.02, y - 0.002, 0.052, 0.054, x], [z - 0.07, y - 0.018, 0.053, 0.04, x], [z - 0.135, y - 0.026, 0.044, 0.028, x], [z - 0.16, y - 0.03, 0.022, 0.018, x]], part, lod ? 6 : 10);
  if (!lod) soup.rbox(x - 0.052, x + 0.052, y - 0.062, y - 0.044, z - 0.155, z + 0.082, 0.008, P.cream);
}
// a hand closed round a grip: palm, curled fingers and thumb
function glove(soup, [x, y, z], lod, part) {
  soup.ball([x, y + 0.004, z + 0.004], 0.036, 0.026, 0.044, part, lod ? 6 : 8, lod ? 4 : 5);
  if (lod) return;
  const side = Math.sign(x || 1);
  for (let i = 0; i < 3; i++) {
    const dx = (i - 1) * 0.022;
    soup.tube([[x + dx, y + 0.02, z - 0.004], [x + dx, y + 0.012, z - 0.043], [x + dx, y - 0.026, z - 0.028]], 0.0115, part, 4, false);
  }
  soup.tube([[x - side * 0.022, y + 0.004, z + 0.012], [x - side * 0.042, y - 0.02, z - 0.014]], 0.012, part, 5);
}
// a bare head with a face that reads at a few metres; o: { hair, mask, shades }
function face(soup, x, y, z, lod, o = {}) {
  soup.stack([[[x, y - 0.106, z - 0.024], 0.026, 0.028], [[x, y - 0.082, z - 0.014], 0.054, 0.066], [[x, y - 0.045, z - 0.004], 0.072, 0.088],
    [[x, y - 0.004, z + 0.002], 0.08, 0.096], [[x, y + 0.045, z + 0.008], 0.084, 0.098], [[x, y + 0.092, z + 0.012], 0.062, 0.076], [[x, y + 0.112, z + 0.012], 0.028, 0.036]],
  P.skin, lod ? 8 : 12);
  if (o.hair !== 'none') {
    soup.ball([x, y + 0.026, z + 0.022], 0.094, 0.096, 0.106, P.hair, lod ? 8 : 12, lod ? 4 : 6, PI * 0.54);
    soup.ball([x, y - 0.004, z + 0.05], 0.08, 0.086, 0.062, P.hair, lod ? 6 : 8, lod ? 4 : 5);
  }
  if (o.hair === 'long') {
    soup.loftZ([[z + 0.02, y - 0.09, 0.07, 0.11, x], [z + 0.07, y - 0.1, 0.088, 0.13, x], [z + 0.115, y - 0.13, 0.062, 0.1, x], [z + 0.13, y - 0.15, 0.02, 0.05, x]], P.hair, lod ? 6 : 12, 0.9);
  }
  if (lod) return;
  // nose, ears, brows, eyes and mouth
  soup.tube([[x, y + 0.012, z - 0.093], [x, y - 0.012, z - 0.103], [x, y - 0.032, z - 0.11]], [0.008, 0.01, 0.015], P.skin, 7);
  for (const s of [-1, 1]) {
    soup.ball([x + s * 0.082, y - 0.012, z + 0.012], 0.012, 0.027, 0.018, P.skin, 6, 5);
    soup.ball([x + s * 0.03, y + 0.006, z - 0.0915], 0.0105, 0.0065, 0.005, P.hair, 6, 4);
    soup.tube([[x + s * 0.016, y + 0.024, z - 0.095], [x + s * 0.05, y + 0.026, z - 0.084]], 0.004, P.hair, 4, false);
  }
  if (!o.mask) {
    soup.tube([[x - 0.024, y - 0.053, z - 0.087], [x, y - 0.05, z - 0.093], [x + 0.024, y - 0.053, z - 0.087]], [0.003, 0.0062, 0.003], P.lip, 5, false);
  } else {
    // a cloth mask over nose, mouth and chin, hooked behind the ears
    const rows = [[-0.104, 0.05, 0.05], [-0.07, 0.078, 0.092], [-0.038, 0.086, 0.114], [-0.012, 0.082, 0.102]];
    const pt = (r, i) => { const g = (i / 8 - 0.5) * 2.5; return [x + sin(g) * rows[r][1], y + rows[r][0], z - cos(g) * rows[r][2]]; };
    for (let r = 0; r < rows.length - 1; r++) for (let i = 0; i < 8; i++) soup.face(pt(r, i), pt(r, i + 1), pt(r + 1, i + 1), pt(r + 1, i), P.mask, [sin((i / 8 - 0.45) * 2.5), 0, -cos((i / 8 - 0.45) * 2.5)]);
    for (const s of [-1, 1]) soup.tube([pt(3, s < 0 ? 0 : 8), [x + s * 0.088, y + 0.004, z + 0.012]], 0.003, P.mask, 3, false);
  }
  if (o.shades) {
    for (const s of [-1, 1]) soup.ball([x + s * 0.032, y + 0.006, z - 0.095], 0.026, 0.017, 0.006, P.pane, 10, 6);
    soup.tube([[x - 0.01, y + 0.012, z - 0.1], [x + 0.01, y + 0.012, z - 0.1]], 0.002, P.matte, 4, false);
  }
}
// full face motorcycle helmet with a dark visor
function fullFace(soup, x, y, z, lod) {
  soup.ball([x, y + 0.012, z + 0.006], 0.124, 0.126, 0.138, P.helmet, lod ? 12 : 24, lod ? 8 : 16);
  soup.loftZ([[z - 0.126, y - 0.068, 0.046, 0.026, x], [z - 0.098, y - 0.064, 0.09, 0.044, x], [z - 0.03, y - 0.058, 0.108, 0.056, x]], P.helmet, lod ? 8 : 14);
  const visor = new THREE.SphereGeometry(1, lod ? 10 : 20, lod ? 3 : 7, PI * 1.1, PI * 0.8, PI * 0.36, PI * 0.25).scale(0.1295, 0.132, 0.145).translate(x, y + 0.012, z + 0.006);
  soup.geo(visor, P.pane);
  if (!lod) {
    soup.stack([[[x, y - 0.126, z + 0.005], 0.086, 0.098], [[x, y - 0.088, z + 0.005], 0.108, 0.12]], P.matte, 16);
    for (const s of [-1, 1]) soup.ball([x + s * 0.122, y - 0.008, z + 0.006], 0.008, 0.024, 0.024, P.gloss, 8, 6);
  }
}
// open helmet: shell to the ears and nape, a short peak, the strap under the chin
function openHelmet(soup, x, y, z, lod) {
  soup.ball([x, y + 0.03, z + 0.012], 0.118, 0.112, 0.13, P.helmet, lod ? 10 : 16, lod ? 5 : 7, PI * 0.54);
  // the back comes down further than the brow
  const n = lod ? 5 : 8;
  const pt = (i, v) => { const g = PI * 0.04 + (i / n) * PI * 0.92; return [x + cos(g) * mix(0.118, 0.106, v), y + 0.012 - v * 0.072, z + 0.012 + sin(g) * mix(0.129, 0.11, v)]; };
  for (let i = 0; i < n; i++) soup.face(pt(i, 0), pt(i + 1, 0), pt(i + 1, 1), pt(i, 1), P.helmet, [cos(PI * 0.04 + ((i + 0.5) / n) * PI * 0.92), 0, 1]);
  if (lod) return;
  const peak = (i, v) => { const g = (i / 8 - 0.5) * 2; return [x + sin(g) * (0.098 + v * 0.01), y + 0.042 - v * 0.022 - (i / 8 - 0.5) ** 2 * 0.03, z + 0.012 - cos(g) * (0.112 + v * 0.05)]; };
  for (let i = 0; i < 8; i++) soup.face(peak(i, 0), peak(i + 1, 0), peak(i + 1, 1), peak(i, 1), P.matte, [0, 1, 0]);
  for (let i = 0; i < 8; i++) soup.face(peak(i, 0), peak(i + 1, 0), peak(i + 1, 1), peak(i, 1), P.helmet, [0, -1, -0.2]);
  soup.tube([[x - 0.104, y + 0.01, z + 0.02], [x - 0.07, y - 0.082, z - 0.028], [x, y - 0.116, z - 0.03], [x + 0.07, y - 0.082, z - 0.028], [x + 0.104, y + 0.01, z + 0.02]], 0.0065, P.matte, 4, false);
}
// the palm leaf hat of Vietnam
function conicalHat(soup, x, y, z, lod) {
  const n = lod ? 10 : 24;
  for (let i = 0; i < n; i++) {
    const at = (g, r, h) => [x + cos(g) * r, y + h, z + sin(g) * r];
    const a = (i / n) * PI * 2, b = ((i + 1) / n) * PI * 2;
    soup.face(at(a, 0.245, 0.035), at(b, 0.245, 0.035), at(b, 0.012, 0.182), at(a, 0.012, 0.182), P.straw, [cos(a), 1, sin(a)]);
    soup.face(at(a, 0.238, 0.033), at(b, 0.238, 0.033), at(b, 0.02, 0.165), at(a, 0.02, 0.165), P.straw, [-cos(a), -1, -sin(a)]);
  }
}

// A whole seated person. pose: hip, neck (spine ends), elbow, hand, knee, ankle as [x, y, z] for
// the right side (mirrored for the left); look: { helmet: 'open'|'full'|'cone'|'cycle'|null, mask,
// hair, shades, top, pants, glovePart, head: [x, y, z] }
function person(soup, pose, look, lod) {
  const { hip, neck, elbow, hand, knee, ankle } = pose;
  const top = look.top ?? P.cloth, pants = look.pants ?? P.denim;
  torso(soup, hip, neck, lod, top, look.broad ?? 1);
  soup.ball([hip[0], hip[1] - 0.005, hip[2]], 0.145, 0.098, 0.112, pants, lod ? 8 : 12, lod ? 4 : 6);
  const head = pose.head || [neck[0], neck[1] + 0.165, neck[2] - 0.055];
  soup.tube([add3(neck, sub(neck, hip), -0.06), [head[0], head[1] - 0.075, head[2] + 0.022]], [0.052, 0.044], look.scarf ? P.mask : P.skin, lod ? 6 : 10, false);
  const helmet = look.helmet;
  if (helmet === 'full') fullFace(soup, head[0], head[1], head[2], lod);
  else {
    face(soup, head[0], head[1], head[2], lod, look);
    if (helmet === 'open') openHelmet(soup, head[0], head[1], head[2], lod);
    else if (helmet === 'cone') conicalHat(soup, head[0], head[1] + 0.035, head[2] + 0.01, lod);
  }
  const shoulder = add3(lerp3(hip, neck, 0.9), [0, 0, 0], 0);
  for (const s of [-1, 1]) {
    const m = (p) => [shoulder[0] + (p[0] - shoulder[0]) * 0 + p[0] * s, p[1], p[2]];
    const root = [shoulder[0] + 0.17 * s * (look.broad ?? 1), shoulder[1], shoulder[2]];
    const e = [hip[0] + elbow[0] * s, elbow[1], elbow[2]], h = [hip[0] + hand[0] * s, hand[1], hand[2]];
    soup.ball([root[0] - 0.008 * s, root[1] - 0.012, root[2]], 0.068, 0.062, 0.07, top, lod ? 6 : 9, lod ? 4 : 6);
    limb(soup, root, e, h, [0.062, 0.044, 0.03], top, lod);
    if (!lod) soup.tube([lerp3(e, h, 0.86), lerp3(e, h, 0.97)], 0.034, top, 9, false); // cuff
    glove(soup, [h[0], h[1] - 0.006, h[2] - 0.03], lod, look.glovePart ?? P.skin);
    const k = [hip[0] + knee[0] * s, knee[1], knee[2]], a = [hip[0] + ankle[0] * s, ankle[1], ankle[2]];
    limb(soup, [hip[0] + 0.088 * s, hip[1] - 0.015, hip[2] - 0.01], k, a, [0.096, 0.066, 0.046], pants, lod);
    if (look.shoes !== false) shoe(soup, [a[0], a[1] - 0.035, a[2] - 0.035], lod);
  }
}

// a seated driver: hips at (x, y, z), facing -z
function driver(soup, x, y, z, headTop, wheelZ) {
  const headY = min(y + 0.7, headTop - 0.15);
  const k = (headY - y) / 0.7;
  torso(soup, [x, y, z], [x, y + 0.5 * k, z + 0.06], 1);
  soup.tube([[x, y + 0.53 * k, z + 0.05], [x, headY - 0.08, z + 0.03]], 0.046, P.skin, 7, false);
  face(soup, x, headY, z + 0.02, 1);
  for (const s of [-1, 1]) {
    const hand = [x + s * 0.15, y + 0.34 * k, wheelZ + 0.02];
    soup.tube([[x + s * 0.19, y + 0.46 * k, z + 0.05], [x + s * 0.245, y + 0.24 * k, z - 0.1], hand], [0.056, 0.042, 0.03], P.cloth, 6);
    soup.ball(hand, 0.035, 0.035, 0.045, P.skin, 6, 4);
  }
  soup.tube([[x, y - 0.02, z - 0.03], [x, y, z - 0.4]], [0.13, 0.09], P.denim, 7);
}

function cabinInterior(soup, shell, { driverZ, seatY, driverX, rows = [], glassEnd }) {
  const s = shell.spec;
  const floor = seatY - 0.2;
  const z0 = s.cowl + 0.06, z1 = glassEnd ?? s.sideGlass[1] + 0.1;
  const wall = (z) => shell.sideX(z, shell.belt(z) - 0.1) - 0.07;
  const m = 5;
  for (let i = 0; i < m; i++) {
    const a = mix(z0, z1, i / m), b = mix(z0, z1, (i + 1) / m);
    soup.face([-wall(a), floor, a], [wall(a), floor, a], [wall(b), floor, b], [-wall(b), floor, b], P.interior, [0, 1, 0]);
    for (const side of [-1, 1]) {
      soup.face([wall(a) * side, floor, a], [wall(b) * side, floor, b],
        [wall(b) * side, shell.belt(b) - 0.012, b], [wall(a) * side, shell.belt(a) - 0.012, a], P.interior, [-side, 0, 0]);
    }
  }
  const beltC = shell.belt(s.cowl);
  const dw = wall(s.cowl + 0.25);
  soup.rbox(-dw, dw, beltC - 0.22, beltC + 0.005, s.cowl - 0.02, s.cowl + 0.3, 0.05, P.interior);
  const wheelZ = driverZ - 0.45;
  // seat backs
  for (const x of [-driverX, driverX]) {
    soup.rbox(x - 0.23, x + 0.23, seatY - 0.05, seatY + 0.5, driverZ + 0.15, driverZ + 0.3, 0.06, P.interior);
    soup.rbox(x - 0.12, x + 0.12, seatY + 0.55, seatY + 0.74, driverZ + 0.2, driverZ + 0.3, 0.05, P.interior);
  }
  for (const rz of rows) soup.rbox(-wall(rz) + 0.04, wall(rz) - 0.04, seatY - 0.05, seatY + 0.5, rz, rz + 0.16, 0.08, P.interior);
  soup.driver = driverX;
  // the wheel moves over with the driver in left hand traffic
  soup.geo(new THREE.TorusGeometry(0.17, 0.018, 5, 14).rotateX(-0.4).translate(-driverX, seatY + 0.34, wheelZ), P.matte);
  driver(soup, -driverX, seatY, driverZ, shell.top(driverZ) - 0.02, wheelZ);
  soup.driver = 0;
}

/* ================================ cars, vans and trucks ================================ */
// baked darkening under the car and inside the arches
const bodyAO = (shell) => (x, y, z) => {
  const [ya] = shell.archAt(z);
  let a = 0.62 + 0.38 * smooth(0.18, 0.75, y);
  if (ya && y < ya + 0.01 && abs(x) < shell.spec.half * 0.99) a *= 0.3;
  if (y <= shell.low(z) + 0.01) a *= 0.5;
  return a;
};

// standard details shared by the road cars
function carDetails(soup, shell, lod, spec) {
  const { head, tail, grille, plate } = spec;
  const h = spec.half;
  const [headStyle, tailStyle] = spec.lamps || ['head_swept', 'tail_wide'];
  const nu = lod ? 3 : 8, nv = lod ? 1 : 2;
  const lowF = shell.low(spec.zf), lowR = shell.low(spec.zr);
  if (head) {
    const [x0, x1, y0, y1, rise = 0.02] = head;
    endPatch(soup, shell, -1, [[x0 * h - 0.03, y0 - 0.025], [x1 * h + 0.02, y0 + rise - 0.02], [x1 * h + 0.02, y1 + rise + 0.025], [x0 * h - 0.03, y1 + 0.012]],
      P.lens, { offset: 0.012, nu, nv, uv: cell(headStyle), wrap: 0.34 });
    if (!lod) endPatch(soup, shell, -1, [[x1 * h - 0.11, y0 - 0.062], [x1 * h + 0.005, y0 - 0.05], [x1 * h + 0.005, y0 - 0.026], [x1 * h - 0.11, y0 - 0.038]],
      'lensInd', { offset: 0.012, nu: 2, nv: 1, uv: cell('amber'), wrap: 0.3 });
  }
  if (tail) {
    const [x0, x1, y0, y1] = tail;
    endPatch(soup, shell, 1, [[x0 * h, y0], [x1 * h + 0.015, y0], [x1 * h + 0.015, y1], [x0 * h, y1]], P.lensT, { offset: 0.012, nu, nv: lod ? 1 : 3, uv: cell(tailStyle), wrap: 0.3 });
    if (!lod) {
      // the flasher sits just under the lamp
      endPatch(soup, shell, 1, [[x1 * h - 0.14, y0 - 0.052], [x1 * h + 0.005, y0 - 0.052], [x1 * h + 0.005, y0 - 0.016], [x1 * h - 0.14, y0 - 0.016]], 'lensInd', { offset: 0.012, nu: 2, nv: 1, uv: cell('amber'), wrap: 0.3 });
    }
  }
  let chin = lowF + 0.2;
  if (grille) {
    const [w, y0, y1, style = 'bars'] = grille;
    chin = y0 - 0.012;
    label(soup, shell, -1, w * h, y0, y1 + 0.012, P.mesh, style === 'chrome' ? 'grille_slat' : 'grille_hex', { offset: 0.012, nu, nv });
    if (!lod) label(soup, shell, -1, 0.047, y1 + 0.022, y1 + 0.108, P.sticker, 'badge', { offset: 0.016, nu: 1, nv: 1 });
  }
  if (spec.road !== false) {
    label(soup, shell, -1, 0.86 * h, lowF + 0.015, max(lowF + 0.13, chin), P.mesh, 'intake', { offset: 0.016, nu: lod ? 4 : 12, nv: lod ? 1 : 2, wrap: 0.25 });
    label(soup, shell, 1, 0.8 * h, lowR + 0.0, lowR + 0.16, P.mesh, 'diffuser', { offset: 0.016, nu: lod ? 4 : 10, nv: 1 });
  }
  if (plate) {
    const [kind, yf, yr] = plate;
    const art = PLATE_ART[kind];
    const fixed = art?.car ?? { eu: [0.26, 0.11, 'plate_eu'], us: [0.155, 0.15, 'plate_us'], jp: [0.165, 0.165, 'plate_jp'], kei: [0.165, 0.165, 'plate_kei'] }[kind];
    const [w, ph] = fixed;
    for (const [dir, y] of [[-1, yf], [1, yr]]) label(soup, shell, dir, w, y - ph / 2, y + ph / 2, P.sticker, (dir > 0 && art?.rear ? art.rear : fixed)[2], { offset: 0.032, nu: 2, nv: 1 });
    if (!lod && spec.road !== false) label(soup, shell, 1, 0.042, yr + ph / 2 + 0.035, yr + ph / 2 + 0.113, P.sticker, 'badge', { offset: 0.016, nu: 1, nv: 1 });
  }
  if (!lod && spec.road !== false) {
    // boot and bumper joints across the tail
    for (const y of [lowR + 0.24, (tail ? tail[2] : lowR + 0.3) - 0.07]) {
      endPatch(soup, shell, 1, [[0, y], [0.9 * h, y], [0.9 * h, y + 0.008], [0, y + 0.008]], P.matte, { offset: 0.009, nu: 7, nv: 1 });
    }
  }
}

const R_ARCH = (r) => r * 1.17 + 0.012;

// Build a car-like body from its spec.
function buildCar(soup, spec, lod) {
  const shell = makeShell(spec);
  soup.occlude = bodyAO(shell);
  soup.side = { zf: spec.zf, zr: spec.zr, h: spec.zTop + 0.08 };
  loft(soup, shell, lod);
  soup.side = null;
  carDetails(soup, shell, lod, spec);
  if (spec.mirror !== false) mirrors(soup, shell, lod, { z: spec.mirrorZ ?? spec.cowl + 0.3, big: spec.bigMirrors, arm: spec.mirrorArm ?? 0.11 });
  if (!lod) {
    // cladding round the arches of the high-riding ones; painted arches are only shaded
    if (spec.trim) for (const [zw, r, R] of spec.arches) archTrim(soup, shell, zw, r, R, spec.trim, P.matte, spec.trimProud ?? 0.02, 18);
    // wipers
    if (spec.roofF !== undefined) {
      const wz = spec.cowl + 0.06;
      for (const [a, b] of [[-0.55, -0.05], [0.05, 0.55]]) {
        const y = (z) => shell.top(z) - 0.02;
        soup.tube([[a * spec.half, y(wz) + 0.012, wz - 0.02], [b * spec.half, y(wz + 0.1) + 0.012, wz + 0.1]], 0.009, P.matte, 4, false);
      }
      cabinInterior(soup, shell, spec.cabin);
    }
  }
  for (const extra of spec.extras || []) extra(soup, shell, lod);
  shapeEnds(soup, shell);
  soup.occlude = null;
  return shell;
}

// Bumpers that stand proud over a tucked chin, then the rake of nose and tail.
function shapeEnds(soup, shell) {
  const spec = shell.spec;
  const lf = shell.low(spec.zf), lr = shell.low(spec.zr);
  const hy = spec.head ? spec.head[2] : lf + 0.35;
  const front = curve([[lf - 0.05, -0.035], [lf + 0.06, 0.032], [hy - 0.1, 0.05], [hy - 0.025, 0], [hy + 0.2, -0.008]]);
  const back = curve([[lr - 0.05, -0.06], [lr + 0.09, 0.02], [lr + 0.23, 0.05], [lr + 0.3, 0.004], [lr + 0.6, 0]]);
  const [rf = 0, rr = 0] = spec.rake || [];
  const ry = spec.rakeY || [0.55, 0.75];
  soup.warp((x, y, z) => {
    const nose = smooth(spec.zf + 0.4, spec.zf + 0.03, z), tail = smooth(spec.zr - 0.35, spec.zr - 0.03, z);
    const centre = 1 - clamp01(abs(x) / spec.half) ** 4;
    return [x, y,
      z - front(y) * nose * centre + back(y) * tail * centre
        + rf * max(0, y - ry[0]) * smooth(spec.zf + 0.75, spec.zf + 0.05, z) - rr * max(0, y - ry[1]) * smooth(spec.zr - 0.55, spec.zr, z)];
  });
}

/* ---------- extras ---------- */
const roofRails = (z0, z1) => (soup, shell, lod) => {
  for (const side of [1, -1]) {
    const x = (z) => shell.section(z)[3][0] * side * 0.96;
    const y = (z) => shell.section(z)[3][1] + 0.075;
    const pts = lod ? [z0, z1] : [z0, mix(z0, z1, 0.33), mix(z0, z1, 0.66), z1];
    soup.tube(pts.map((z) => [x(z), y(z), z]), 0.022, P.gloss, lod ? 4 : 6);
    for (const z of [z0 + 0.06, z1 - 0.06]) soup.box(0.035, 0.08, 0.09, x(z), y(z) - 0.04, z, P.matte);
  }
};
const antenna = (z) => (soup, shell, lod) => {
  if (!lod) soup.tube([[0, shell.top(z) - 0.01, z - 0.1], [0, shell.top(z) + 0.075, z + 0.03]], [0.032, 0.006], P.gloss, 5);
};
const roofSign = (z, w, part) => (soup, shell) => {
  const y = shell.top(z) - 0.01;
  soup.rbox(-w / 2, w / 2, y, y + 0.045, z - 0.08, z + 0.08, 0.02, P.matte);
  soup.rbox(-w * 0.44, w * 0.44, y + 0.045, y + 0.185, z - 0.06, z + 0.06, 0.035, part);
};
const roofRack = (z0, z1, cargo = true) => (soup, shell, lod) => {
  const y = max(shell.top(z0), shell.top(z1)) + 0.1, x = shell.section((z0 + z1) / 2)[3][0];
  for (const side of [1, -1]) {
    soup.tube([[x * side, y, z0], [x * side, y, z1]], 0.02, P.matte, 4);
    for (const z of [z0 + 0.05, z1 - 0.05]) soup.box(0.04, 0.12, 0.06, x * side * 0.98, y - 0.06, z, P.matte);
  }
  const n = lod ? 2 : 6;
  for (let i = 0; i < n; i++) soup.tube([[-x, y, mix(z0, z1, i / (n - 1))], [x, y, mix(z0, z1, i / (n - 1))]], 0.015, P.matte, 4, false);
  if (cargo) {
    soup.rbox(-x * 0.8, x * 0.05, y + 0.02, y + 0.27, z0 + 0.15, z0 + 0.95, 0.09, P.matte);
    soup.rbox(x * 0.15, x * 0.82, y + 0.02, y + 0.17, z1 - 0.8, z1 - 0.1, 0.05, P.interior);
    for (let i = 0; i < 4; i++) soup.box(0.14, 0.085, 0.05, -x * 0.6 + i * x * 0.4, y + 0.075, z0 - 0.02, P.head);
  }
};
const spareWheel = (z, y, r) => (soup, shell, lod) => {
  const zz = shell.endZ(0, y, 1) + 0.13;
  soup.geo(new THREE.CylinderGeometry(r, r, 0.24, lod ? 10 : 22).rotateX(PI / 2).translate(0.1, y, zz), P.rubber);
  soup.geo(new THREE.CylinderGeometry(r * 0.58, r * 0.58, 0.02, lod ? 10 : 18).rotateX(PI / 2).translate(0.1, y, zz + 0.13), P.steel);
};
const snorkel = (soup, shell, lod) => {
  const s = shell.spec, z = s.cowl + 0.12, x = shell.sideX(z, shell.belt(z) - 0.05) + 0.06;
  soup.tube([[x - 0.08, shell.belt(z) - 0.12, z - 0.45], [x, shell.belt(z) - 0.05, z - 0.2], [x - 0.02, shell.belt(z) + 0.28, z + 0.05], [x - 0.12, s.zTop - 0.02, z + 0.35]], 0.05, P.matte, lod ? 4 : 7);
};
const bedTail = (soup, shell) => {
  // inner face of the tailgate
  const s = shell.spec, z = s.zr - 0.09;
  const p = shell.section(z);
  soup.face([-p[4][0], p[0][1], z], [p[4][0], p[0][1], z], [p[7][0], p[8][1], z], [-p[7][0], p[8][1], z], P.matte, [0, 0, -1]);
  soup.face([-p[8][0], p[8][1], z], [p[8][0], p[8][1], z], [p[8][0], p[8][1], s.zr], [-p[8][0], p[8][1], s.zr], P.matte, [0, 1, 0]);
};
const bumper = (y0, y1, part = P.matte, proud = 0.07) => (soup, shell) => {
  const s = shell.spec;
  for (const [dir, z] of [[-1, s.zf], [1, s.zr]]) {
    const w = shell.sideX(z - dir * 0.18, (y0 + y1) / 2);
    const z2 = z + dir * proud;
    soup.rbox(-w - 0.015, w + 0.015, y0, y1, min(z2, z - dir * 0.14), max(z2, z - dir * 0.14), 0.05, part);
  }
};

/* ---------- specs ---------- */
const arches = (r, ...zs) => zs.map((z) => [z, r, R_ARCH(r)]);
const wheelsFor = (kind, r, w, x, ...zs) => zs.flatMap((z) => [1, -1].map((side) => ({ kind, x: x * side, y: r, z, r, w, side })));

const SPECS = {
  sedan: (region) => ({
    half: 0.915, zf: -2.35, zr: 2.36, zTop: 1.455, inner: 0.56,
    top: [[-2.35, 0.64], [-2.25, 0.73], [-1.9, 0.82], [-1.3, 0.93], [-0.98, 0.985], [-0.6, 1.21], [-0.18, 1.405], [0.28, 1.455], [0.82, 1.43], [1.2, 1.31], [1.58, 1.11], [1.75, 1.085], [2.1, 1.08], [2.36, 1.02]],
    belt: [[-2.35, 0.6], [-2.05, 0.73], [-1.45, 0.855], [-0.95, 0.925], [0, 0.965], [1.0, 0.99], [1.6, 1.04], [2.36, 0.99]],
    low: [[-2.35, 0.3], [-2.0, 0.215], [-1.0, 0.19], [1.6, 0.21], [2.0, 0.3], [2.36, 0.42]],
    cowl: -0.98, roofF: -0.18, roofR: 0.82, rearBase: 1.58, sideGlass: [-0.82, 1.3], pillars: [[0.19, 0.055]],
    arches: arches(0.335, -1.45, 1.4), wheels: wheelsFor('alloy', 0.335, 0.225, 0.78, -1.45, 1.4),
    seams: [-0.93, 0.19, 1.04], handles: [-0.02, 0.92], rake: [0.22, 0.2],
    lamps: ['head_swept', 'tail_wide'],
    head: [0.46, 0.93, 0.625, 0.715, 0.035], tail: [0.42, 0.95, 0.8, 0.955], grille: [0.4, 0.44, 0.62], plate: [region.plate, 0.4, 0.84],
    cabin: { driverZ: 0.02, seatY: 0.48, driverX: 0.37, rows: [1.05] },
    extras: [antenna(1.0)],
  }),
  wagon: (region) => ({
    ...SPECS.sedan(region),
    top: [[-2.35, 0.64], [-2.25, 0.73], [-1.9, 0.82], [-1.3, 0.93], [-0.98, 0.985], [-0.6, 1.22], [-0.18, 1.425], [0.35, 1.48], [1.3, 1.45], [1.8, 1.38], [2.12, 1.15], [2.36, 0.98]],
    belt: [[-2.35, 0.6], [-2.05, 0.73], [-1.45, 0.855], [-0.95, 0.925], [0, 0.965], [1.0, 0.99], [2.36, 1.0]],
    roofR: 1.66, rearBase: 2.24, sideGlass: [-0.82, 1.82], pillars: [[0.19, 0.055], [1.2, 0.045]],
    tail: [0.68, 0.96, 0.76, 1.03], lamps: ['head_swept', 'tail_tall'],
    cabin: { driverZ: 0.02, seatY: 0.49, driverX: 0.37, rows: [1.1] },
    extras: [roofRails(0.0, 1.7), antenna(1.6)],
  }),
  hatch: (region) => ({
    half: 0.875, zf: -2.0, zr: 2.03, zTop: 1.49, inner: 0.52, round: [0.34, 0.2],
    top: [[-2.0, 0.66], [-1.9, 0.76], [-1.52, 0.88], [-1.1, 0.965], [-0.95, 0.995], [-0.56, 1.225], [-0.12, 1.43], [0.42, 1.49], [1.1, 1.465], [1.45, 1.4], [1.7, 1.23], [1.9, 1.07], [2.03, 0.98]],
    belt: [[-2.0, 0.64], [-1.4, 0.86], [-0.9, 0.94], [0.5, 0.99], [1.5, 1.07], [2.03, 0.94]],
    low: [[-2.0, 0.3], [-1.7, 0.21], [-1.0, 0.19], [1.4, 0.21], [1.8, 0.29], [2.03, 0.42]],
    cowl: -0.95, roofF: -0.13, roofR: 1.36, rearBase: 1.86, sideGlass: [-0.78, 1.4], pillars: [[0.24, 0.055]],
    arches: arches(0.31, -1.32, 1.3), wheels: wheelsFor('alloy', 0.31, 0.205, 0.745, -1.32, 1.3),
    seams: [-0.88, 0.24, 1.08], handles: [0.02, 0.96], rake: [0.2, 0.28], rakeY: [0.55, 0.8],
    lamps: ['head_swept', 'tail_tall'],
    head: [0.45, 0.93, 0.65, 0.745, 0.06], tail: [0.68, 0.95, 0.8, 1.1], grille: [0.4, 0.4, 0.56], plate: [region.plate, 0.36, 0.72],
    cabin: { driverZ: 0.02, seatY: 0.48, driverX: 0.36, rows: [1.0] },
    extras: [antenna(1.2)],
  }),
  suv: (region) => ({
    half: 0.95, zf: -2.3, zr: 2.31, zTop: 1.715, inner: 0.57, beltW: 0.955, tumble: 0.28,
    top: [[-2.3, 0.82], [-2.18, 0.94], [-1.7, 1.04], [-1.05, 1.12], [-0.9, 1.16], [-0.5, 1.47], [-0.1, 1.665], [0.5, 1.715], [1.6, 1.675], [1.95, 1.6], [2.18, 1.3], [2.31, 1.08]],
    belt: [[-2.3, 0.8], [-1.5, 1.0], [-0.85, 1.08], [0.5, 1.115], [1.8, 1.18], [2.31, 1.03]],
    low: [[-2.3, 0.42], [-1.95, 0.3], [-1.0, 0.28], [1.6, 0.3], [2.0, 0.4], [2.31, 0.52]],
    cowl: -0.92, roofF: -0.1, roofR: 1.86, rearBase: 2.24, sideGlass: [-0.74, 1.84], pillars: [[0.22, 0.055], [1.22, 0.05]],
    cladding: true, trim: 0.055, arches: arches(0.37, -1.43, 1.36), wheels: wheelsFor('alloy', 0.37, 0.245, 0.805, -1.43, 1.36),
    seams: [-0.86, 0.22, 1.1], handles: [0.0, 0.98], rake: [0.18, 0.18], rakeY: [0.7, 1.0],
    lamps: ['head_led', 'tail_tall'],
    head: [0.48, 0.93, 0.79, 0.88, 0.02], tail: [0.72, 0.96, 0.9, 1.24], grille: [0.43, 0.56, 0.78, 'chrome'], plate: [region.plate, 0.5, 0.82],
    cabin: { driverZ: 0.06, seatY: 0.68, driverX: 0.39, rows: [1.12] },
    extras: [roofRails(0.0, 1.75), antenna(1.7)],
  }),
  lifted: (region) => {
    const base = SPECS.suv(region);
    const up = 0.2;
    const shift = (keys) => keys.map(([z, y]) => [z, y + up]);
    return {
      ...base, top: shift(base.top), belt: shift(base.belt), low: shift(base.low), zTop: base.zTop + up, inner: 0.52, flare: 0.02,
      arches: [[-1.43, 0.47, 0.57], [1.36, 0.47, 0.57]], wheels: wheelsFor('offroad', 0.47, 0.37, 0.89, -1.43, 1.36),
      trim: 0.14, trimProud: 0.13, head: [0.48, 0.93, 0.99, 1.08, 0.02], tail: [0.66, 0.96, 1.13, 1.4], grille: [0.43, 0.76, 0.98],
      plate: [region.plate, 0.7, 1.02], rakeY: [0.9, 1.2],
      cabin: { driverZ: 0.06, seatY: 0.88, driverX: 0.39, rows: [1.12] },
      extras: [roofRack(0.05, 1.7), spareWheel(0, 1.12, 0.42), snorkel, bumper(0.52, 0.7)],
    };
  },
  pickup: (region) => ({
    half: 1.005, zf: -2.82, zr: 2.74, zTop: 1.93, inner: 0.6, beltW: 0.965, tumble: 0.26, round: [0.22, 0.09],
    top: [[-2.82, 1.0], [-2.72, 1.13], [-2.3, 1.21], [-1.55, 1.27], [-1.4, 1.31], [-1.0, 1.69], [-0.68, 1.9], [0, 1.93], [0.52, 1.9], [0.62, 1.74], [0.7, 1.28], [0.72, 0.9], [2.74, 0.9]],
    belt: [[-2.82, 0.98], [-2.3, 1.16], [-1.4, 1.22], [0.6, 1.25], [2.74, 1.25]],
    low: [[-2.82, 0.55], [-2.45, 0.42], [2.3, 0.46], [2.74, 0.6]],
    plan: [[-2.82, 0.93], [-2.0, 1], [2.74, 0.985]], bulge: [0.04, 0.005],
    bed: [0.72, 2.74], cowl: -1.4, roofF: -0.72, roofR: 0.52, rearBase: 0.68, sideGlass: [-1.24, 0.42], pillars: [[-0.34, 0.05]],
    trim: 0.075, trimProud: 0.028, arches: arches(0.41, -1.95, 1.7), wheels: wheelsFor('alloy', 0.41, 0.27, 0.85, -1.95, 1.7),
    seams: [-1.36, -0.34, 0.55], handles: [-0.55, 0.3], rake: [0.1, 0], rakeY: [0.8, 1],
    lamps: ['head_led', 'tail_tall'],
    head: [0.62, 0.93, 0.9, 1.04, 0], tail: [0.78, 0.94, 0.84, 1.22], grille: [0.56, 0.7, 1.03, 'chrome'], plate: [region.plate, 0.62, 0.78],
    cabin: { driverZ: -0.4, seatY: 0.82, driverX: 0.42, rows: [0.32], glassEnd: 0.5 },
    bigMirrors: false, mirrorArm: 0.17,
    extras: [bedTail, bumper(0.52, 0.72, P.steel, 0.08), antenna(0.3)],
  }),
  van: (region, windows) => ({
    half: 0.99, zf: -2.45, zr: 2.62, zTop: 2.28, inner: 0.6, beltW: 0.975, tumble: 0.1, crown: 0.11, round: [0.36, 0.14],
    top: [[-2.45, 0.86], [-2.34, 1.03], [-1.95, 1.19], [-1.76, 1.26], [-1.32, 1.8], [-0.95, 2.16], [-0.5, 2.27], [2.3, 2.28], [2.52, 2.2], [2.62, 2.05]],
    belt: [[-2.45, 0.84], [-1.75, 1.18], [-1.0, 1.24], [2.62, 1.24]],
    low: [[-2.45, 0.38], [-2.1, 0.3], [2.2, 0.32], [2.62, 0.46]],
    plan: [[-2.45, 0.9], [-1.5, 0.995], [-1, 1], [2.62, 0.98]], bulge: [0.05, 0.01],
    cowl: -1.78, roofF: -0.98, sideGlass: windows === true ? [-1.55, 2.15] : [-1.55, -0.4], pillars: windows === true ? [[-0.55, 0.06], [0.75, 0.06]] : [],
    lower: P.matte, arches: arches(0.345, -1.72, 1.55), wheels: wheelsFor('steel', 0.345, 0.215, 0.85, -1.72, 1.55),
    seams: [-1.62, -0.4, 0.85], handles: [-0.62, -0.18], rake: [0.14, 0.02], rakeY: [0.65, 1],
    lamps: ['head_van', 'tail_tall'],
    head: [0.6, 0.93, 0.76, 0.92, 0.04], tail: [0.84, 0.965, 0.72, 1.4], grille: [0.46, 0.56, 0.74], plate: [region.plate, 0.46, 0.7],
    cabin: { driverZ: -0.85, seatY: 0.9, driverX: 0.45, rows: windows === true ? [0.3, 1.45] : [-0.35], glassEnd: windows === true ? 2.2 : -0.35 },
    mirrorArm: 0.16, mirrorZ: -1.48,
    extras: windows === true ? [antenna(0)] : [antenna(-0.3), (soup, shell, lod) => {
      // the two rear doors: the joint between them, their windows and handles
      if (!lod) {
        endPatch(soup, shell, 1, [[-0.005, 0.55], [0.005, 0.55], [0.005, 2.05], [-0.005, 2.05]], P.matte, { offset: 0.012, nu: 1, nv: 8, mirror: false });
        endPatch(soup, shell, 1, [[0.05, 1.18], [0.2, 1.18], [0.2, 1.23], [0.05, 1.23]], P.gloss, { offset: 0.02, nu: 1, nv: 1, mirror: false });
      }
      endPatch(soup, shell, 1, [[0.07, 1.4], [0.8, 1.4], [0.77, 1.95], [0.07, 1.98]], P.pane, { offset: 0.012, nu: lod ? 2 : 6, nv: 2, uv: cell('window') });
    }],
    rail: windows === true ? null : [0.9, 2.35, 1.17],
  }),
  minivan: (region) => SPECS.van(region, true),
  camper: (region) => {
    const v = SPECS.van(region);
    return {
      ...v, stripe: true,
      rail: null,
      extras: [antenna(-0.3), roofRack(-0.2, 1.9, true), (soup, shell) => {
        for (const side of [1, -1]) soup.box(0.012, 0.42, 0.85, (shell.sideX(0.95, 1.62) + 0.004) * side, 1.62, 0.95, P.gloss);
      }],
    };
  },
  kei: (region) => ({
    half: 0.74, zf: -1.68, zr: 1.7, zTop: 1.79, inner: 0.44, beltW: 0.965, tumble: 0.13, crown: 0.085, round: [0.24, 0.14],
    top: [[-1.68, 0.76], [-1.6, 0.9], [-1.32, 1.02], [-1.12, 1.085], [-0.78, 1.48], [-0.48, 1.72], [0, 1.79], [1.45, 1.77], [1.62, 1.66], [1.7, 1.46]],
    belt: [[-1.68, 0.74], [-1.1, 0.98], [1.7, 1.05]],
    low: [[-1.68, 0.32], [-1.45, 0.22], [1.4, 0.23], [1.7, 0.38]],
    plan: [[-1.68, 0.92], [-1.0, 1], [1.7, 0.98]], bulge: [0.04, 0.008],
    cowl: -1.13, roofF: -0.52, sideGlass: [-0.95, 1.42], pillars: [[0.02, 0.05], [0.88, 0.04]], frame: P.gloss,
    arches: arches(0.28, -1.2, 1.14), wheels: wheelsFor('alloy', 0.28, 0.17, 0.63, -1.2, 1.14),
    seams: [-1.04, 0.02, 0.9], handles: [-0.18, 0.7], rake: [0.16, 0.04], rakeY: [0.5, 1],
    lamps: ['head_kei', 'tail_tall'],
    head: [0.5, 0.92, 0.66, 0.8, 0.05], tail: [0.76, 0.96, 0.66, 1.18], grille: [0.38, 0.4, 0.58], plate: ['kei', 0.44, 0.62],
    cabin: { driverZ: -0.25, seatY: 0.6, driverX: 0.31, rows: [0.7] },
    mirrorArm: 0.09, mirrorZ: -0.86,
    extras: [antenna(1.3), (soup, shell, lod) => {
      label(soup, shell, 1, 0.55, 1.14, 1.6, P.pane, 'window', { offset: 0.012, nu: lod ? 2 : 8, nv: 2 });
    }],
  }),
  keitruck: () => ({
    half: 0.735, zf: -1.7, zr: 1.7, zTop: 1.87, inner: 0.44, beltW: 0.975, tumble: 0.11, crown: 0.09, round: [0.2, 0.05],
    top: [[-1.7, 1.0], [-1.66, 1.12], [-1.56, 1.24], [-1.27, 1.72], [-1.07, 1.85], [-0.62, 1.86], [-0.52, 1.79], [-0.47, 1.45], [-0.45, 0.76], [1.7, 0.76]],
    belt: [[-1.7, 0.98], [-1.5, 1.12], [-0.5, 1.12], [-0.4, 1.03], [1.7, 1.03]],
    low: [[-1.7, 0.4], [-1.45, 0.3], [-0.8, 0.34], [-0.5, 0.5], [1.7, 0.52]],
    plan: [[-1.7, 0.95], [-1.0, 1], [1.7, 1]], bulge: [0.035, 0],
    bed: [-0.45, 1.7], cowl: -1.57, roofF: -1.2, roofR: -0.56, rearBase: -0.47, sideGlass: [-1.4, -0.66],
    arches: [[-1.22, 0.27, 0.33], [1.08, 0.27, 0.33]], wheels: wheelsFor('steel', 0.27, 0.16, 0.62, -1.22, 1.08),
    seams: [-1.46, -0.58], handles: [-0.78], rake: [0.06, 0], rakeY: [0.7, 1],
    lamps: ['head_kei', 'tail_wide'], road: false, crease: 0,
    head: [0.54, 0.9, 0.7, 0.84, 0], tail: [0.7, 0.93, 0.6, 0.76], plate: ['kei', 0.52, 0.6],
    cabin: { driverZ: -0.95, seatY: 0.74, driverX: 0.3, rows: [], glassEnd: -0.55 },
    mirrorArm: 0.1, mirrorZ: -1.35,
    extras: [bedTail, (soup, shell) => {
      soup.tube([[-0.66, 1.0, -0.38], [-0.66, 1.86, -0.38], [0.66, 1.86, -0.38], [0.66, 1.0, -0.38]], 0.022, P.matte, 5);
      strake(soup, shell, -0.35, 1.62, 0.88, 0.014, P.matte, 0.008, 4);
    }],
  }),
  // the tall, round backed black cab of London (no maker's shape or badge)
  cab: (region) => ({
    ...SPECS.sedan(region),
    half: 0.93, zf: -2.3, zr: 2.3, zTop: 1.9, inner: 0.56, beltW: 0.95, tumble: 0.19, crown: 0.12, round: [0.42, 0.3],
    top: [[-2.3, 0.78], [-2.2, 0.93], [-1.75, 1.07], [-1.15, 1.15], [-0.95, 1.22], [-0.55, 1.68], [-0.18, 1.87], [0.6, 1.92], [1.3, 1.84], [1.72, 1.55], [1.95, 1.22], [2.3, 1.02]],
    belt: [[-2.3, 0.76], [-1.6, 1.0], [-0.9, 1.1], [1.4, 1.14], [2.3, 0.96]],
    low: [[-2.3, 0.38], [-1.95, 0.27], [1.65, 0.27], [2.05, 0.36], [2.3, 0.46]],
    cowl: -0.95, roofF: -0.18, roofR: 1.18, rearBase: 1.95, sideGlass: [-0.78, 1.48], pillars: [[0.24, 0.06], [1.06, 0.05]],
    arches: arches(0.345, -1.45, 1.4), wheels: wheelsFor('steel', 0.345, 0.22, 0.8, -1.45, 1.4), trim: 0.06, trimProud: 0.035,
    seams: [-0.9, 0.24, 1.2], handles: [0.05, 1.0], rake: [0.12, 0.1], rakeY: [0.6, 0.9],
    lamps: ['head_van', 'tail_tall'], head: [0.55, 0.9, 0.7, 0.86, 0.02], tail: [0.72, 0.94, 0.72, 1.02], grille: [0.34, 0.46, 0.72, 'chrome'], plate: [region.plate, 0.42, 0.72],
    cabin: { driverZ: -0.1, seatY: 0.62, driverX: 0.4, rows: [1.15] },
    extras: [roofSign(0.1, 0.42, P.sign), bumper(0.34, 0.5, P.chrome, 0.05)],
  }),
  songthaew: (region) => {
    const base = SPECS.pickup(region);
    return { ...base, trim: undefined, extras: [bedTail, bumper(0.52, 0.72, P.steel, 0.08), songthaewBack] };
  },
  bandPickup: (region) => {
    const base = SPECS.pickup(region);
    return { ...base, extras: [...base.extras, bandInBed] };
  },
  taxi: (region) => {
    if (region.id === 'japan') {
      const w = SPECS.wagon(region);
      return {
        ...w, top: w.top.map(([z, y]) => [z, z > -0.9 ? y + 0.13 : y]), zTop: 1.61, tumble: 0.24, roofR: 1.66, rearBase: 2.24, darkMirror: false,
        cabin: { driverZ: 0.02, seatY: 0.56, driverX: 0.37, rows: [1.1] },
        extras: [roofSign(0.45, 0.34, P.sign)],
      };
    }
    const base = SPECS.sedan(region);
    return { ...base, extras: [roofSign(0.35, region.id === 'usa' ? 0.56 : 0.32, P.sign), (soup, shell, lod) => {
      // checker band along the doors
      if (lod || region.id !== 'usa') return;
      for (let i = 0; i < 22; i++) strake(soup, shell, -0.85 + i * 0.085, -0.85 + i * 0.085 + 0.043, 0.77 - (i % 2) * 0.045, 0.045, P.matte, 0.006, 1);
    }] };
  },
  bus: (region, scene) => {
    const coach = scene === 'hills';
    const sill = coach ? 1.62 : 1.17;
    const pillars = [];
    for (let z = -4.15; z < 5; z += 1.32) pillars.push([z, coach ? 0.03 : 0.055]);
    return {
      half: 1.26, zf: -5.7, zr: 5.7, zTop: 3.15, inner: 0.82, beltW: 0.985, tumble: 0.03, crown: coach ? 0.38 : 0.52, round: [0.34, 0.24], step: 0.9,
      top: [[-5.7, 1.0], [-5.68, 1.3], [-5.62, 1.95], [-5.52, 2.62], [-5.36, 3.0], [-5.05, 3.13], [0, 3.15], [5.3, 3.13], [5.58, 3.0], [5.7, 2.62]],
      belt: [[-5.7, 0.98], [-5.3, sill], [5.7, sill]],
      low: [[-5.7, 0.4], [-5.3, 0.34], [5.3, 0.36], [5.7, 0.45]],
      plan: [[-5.7, 0.97], [-5, 1], [5.7, 0.99]], bulge: [0.1, 0.03], valance: 0.2,
      cowl: -5.7, roofF: -5.34, sideGlass: [-5.28, 5.3], pillars, stripe: true, frame: P.gloss,
      doors: coach ? [[-5.1, -4.3]] : [[-5.1, -4.0], [-0.1, 1.15]], lower: P.paint2,
      arches: arches(0.5, -3.3, 3.0), wheels: wheelsFor('truck', 0.5, 0.33, 1.07, -3.3, 3.0),
      tail: [0.78, 0.95, 0.72, 1.3], head: [0.6, 0.92, 0.62, 0.8, 0], plate: [region.plate, 0.52, 0.8],
      cabin: null, mirror: false, lamps: ['head_led', 'tail_tall'], road: false, crease: 0, doorSide: region.left ? -1 : 1,
      extras: [(soup) => {
        soup.rbox(-1.14, 1.14, 0.42, 0.66, -5.8, -5.5, 0.1, P.matte);
        soup.rbox(-1.17, 1.17, 0.44, 0.68, 5.52, 5.77, 0.1, P.matte);
      }, (soup, shell, lod) => {
        // the back: window, high-level lamps and the engine bay louvres
        const nu = lod ? 2 : 4;
        label(soup, shell, 1, 1.03, 1.62, 2.7, P.pane, 'window', { offset: 0.022, nu: nu * 2, nv: 4 });
        endPatch(soup, shell, 1, [[0, 0.74], [0.86, 0.74], [0.86, 1.3], [0, 1.3]], P.matte, { offset: 0.014, nu, nv: 2 });
        if (!lod) for (const y of [0.86, 0.98, 1.1]) endPatch(soup, shell, 1, [[0, y], [0.8, y], [0.8, y + 0.035], [0, y + 0.035]], P.steel, { offset: 0.022, nu, nv: 1 });
        endPatch(soup, shell, 1, [[0.62, 2.8], [0.82, 2.8], [0.82, 2.9], [0.62, 2.9]], P.tail, { offset: 0.016, nu: 1, nv: 1 });
        // destination board, windscreen base, mirrors on horns
        endPatch(soup, shell, -1, [[0, 2.66], [0.82, 2.66], [0.8, 2.96], [0, 2.98]], P.matte, { offset: 0.02, nu: 5, nv: 2 });
        sign(soup, 0.6, 2.72, 2.91, shell.endZ(0.3, 2.81, -1) - 0.045, -1, P.blind, region.blind ? `blind_${region.blind}` : region.id === 'japan' ? 'blind_jp' : 'blind_bus');
        endPatch(soup, shell, -1, [[0, 0.95], [1.1, 0.95], [1.1, 1.06], [0, 1.06]], P.gloss, { offset: 0.012, nu: 5, nv: 1 });
        for (const side of [1, -1]) coachMirror(soup, 1.2, 2.2, -5.5, side, lod);
        // roof units
        soup.rbox(-0.85, 0.85, 3.13, 3.36, -1.6, 1.3, 0.12, P.paint);
        soup.rbox(-0.7, 0.7, 3.13, 3.28, 2.4, 4.3, 0.1, P.steel);
        if (!lod) {
          busInterior(soup, shell, sill);
          strake(soup, shell, -3.95, -0.2, 0.78, 0.035, P.matte);
          strake(soup, shell, 1.3, 2.3, 0.78, 0.035, P.matte);
          strake(soup, shell, 3.7, 5.3, 0.78, 0.035, P.matte);
          for (const [zw, r, R] of shell.spec.arches) archTrim(soup, shell, zw, r, R, 0.05, P.matte, 0.012);
        }
      }],
    };
  },
  cabBox: (region) => ({
    // cab-over of the box truck
    half: 1.16, zf: -3.7, zr: -1.75, zTop: 2.78, inner: 0.7, beltW: 0.975, tumble: 0.1, crown: 0.13, round: [0.26, 0.1],
    top: [[-3.7, 1.55], [-3.67, 1.72], [-3.55, 2.05], [-3.3, 2.6], [-3.05, 2.75], [-2.4, 2.78], [-1.9, 2.75], [-1.75, 2.65]],
    belt: [[-3.7, 1.52], [-3.4, 1.68], [-1.75, 1.7]],
    low: [[-3.7, 0.62], [-3.45, 0.55], [-1.75, 0.6]],
    plan: [[-3.7, 0.95], [-3, 1], [-1.75, 0.99]], bulge: [0.06, 0.01], valance: 0.22,
    cowl: -3.68, roofF: -3.12, sideGlass: [-3.3, -2.3], stripe: false,
    arches: arches(0.46, -2.85), wheels: [],
    seams: [-3.25, -2.12], handles: [-2.35], rake: [0.04, 0], rakeY: [1.2, 1.2],
    head: [0.62, 0.92, 0.86, 1.02, 0], grille: [0.6, 1.12, 1.45, 'bars'], plate: [region.plate, 0.7, 0.9],
    lamps: ['head_led', 'tail_bar'], road: false, crease: 0,
    cabin: { driverZ: -2.6, seatY: 1.35, driverX: 0.55, rows: [], glassEnd: -2.0 },
    bigMirrors: true, mirrorZ: -3.3, mirrorArm: 0.2,
  }),
};

function busInterior(soup, shell, sill) {
  const floor = sill - 0.45;
  soup.face([-1.14, floor, -5.2], [1.14, floor, -5.2], [1.14, floor, 5.3], [-1.14, floor, 5.3], P.interior, [0, 1, 0]);
  soup.face([-1.1, 2.86, -5.0], [1.1, 2.86, -5.0], [1.1, 2.86, 5.2], [-1.1, 2.86, 5.2], P.cabin, [0, -1, 0]);
  for (const side of [-1, 1]) {
    soup.face([1.19 * side, floor, -3.95], [1.19 * side, floor, 5.3], [1.19 * side, sill - 0.01, 5.3], [1.19 * side, sill - 0.01, -3.95], P.interior, [-side, 0, 0]);
  }
  soup.rbox(-1.1, 1.1, sill - 0.4, sill + 0.03, -5.42, -5.05, 0.06, P.interior);
  let k = 0;
  for (let z = -3.4; z < 5; z += 0.85) {
    for (const x of [-0.8, -0.4, 0.4, 0.8]) {
      k++;
      if (abs(x) < 0.5 && z > -0.2 && z < 1.2) continue;
      if (z > -0.2 && z < 1.2 && x > 0) continue;
      soup.face([x - 0.18, sill - 0.35, z + 0.2], [x + 0.18, sill - 0.35, z + 0.2], [x + 0.18, sill + 0.25, z + 0.22], [x - 0.18, sill + 0.25, z + 0.22], P.interior, [0, 0, -1]);
      soup.face([x - 0.18, sill - 0.35, z + 0.26], [x + 0.18, sill - 0.35, z + 0.26], [x + 0.18, sill + 0.25, z + 0.28], [x - 0.18, sill + 0.25, z + 0.28], P.interior, [0, 0, 1]);
      if ((k * 7919) % 11 < 2) { // some seats are taken
        soup.stack([[[x, sill - 0.1, z + 0.05], 0.17, 0.11], [[x, sill + 0.28, z + 0.07], 0.19, 0.11], [[x, sill + 0.38, z + 0.07], 0.07, 0.06]], P.cloth, 6);
        soup.ball([x, sill + 0.5, z + 0.05], 0.09, 0.11, 0.1, k % 3 ? P.skin : P.hair, 6, 4);
        soup.ball([x, sill + 0.53, z + 0.065], 0.097, 0.095, 0.105, P.hair, 6, 3, PI * 0.5);
      }
    }
  }
  soup.driver = 0.62;
  driver(soup, -0.62, sill - 0.15, -4.55, 2.9, -5.02);
  soup.geo(new THREE.TorusGeometry(0.24, 0.022, 5, 14).rotateX(-1.05).translate(-0.62, sill + 0.14, -5.02), P.matte);
  soup.driver = 0;
}

/* ---------- heavy goods ---------- */
function chassis(soup, z0, z1, y, x = 0.45) {
  for (const side of [1, -1]) soup.box(0.12, 0.28, z1 - z0, x * side, y, (z0 + z1) / 2, P.matte);
  for (let z = z0 + 0.3; z < z1; z += 1.4) soup.box(x * 2, 0.1, 0.12, 0, y, z, P.matte);
}
function rearLamps(soup, z, y, x) {
  for (const side of [1, -1]) {
    soup.box(0.22, 0.12, 0.05, x * side, y, z, P.tail);
    soup.box(0.12, 0.12, 0.05, (x - 0.19) * side, y, z, side > 0 ? P.indR : P.indL);
  }
}
function mudflap(soup, x, y, z, w) {
  for (const side of [1, -1]) soup.box(w, 0.42, 0.02, x * side, y, z, P.rubber);
}
function fender(soup, zw, r, x, w, part, from = 0.05, to = 0.95, n = 9) {
  for (const side of [1, -1]) {
    let prev = null;
    for (let i = 0; i <= n; i++) {
      const a = mix(from, to, i / n) * PI;
      const at = (rad, dx) => [(x + dx) * side, r + rad * sin(a), zw - rad * cos(a)];
      const ring = [at(r + 0.09, -w / 2), at(r + 0.15, -w / 2 + 0.06), at(r + 0.15, w / 2 - 0.06), at(r + 0.09, w / 2)];
      if (prev) {
        const out = [0, sin(a), -cos(a)];
        for (let k = 0; k < 3; k++) soup.face(prev[k], ring[k], ring[k + 1], prev[k + 1], part, k === 1 ? out : [side * (k - 1), out[1], out[2]]);
        soup.face(prev[0], ring[0], ring[3], prev[3], P.matte, [0, -out[1], -out[2]]);
      }
      prev = ring;
    }
  }
}

function buildBoxTruck(soup, region, lod) {
  const shell = buildCar(soup, SPECS.cabBox(region), lod);
  chassis(soup, -2.0, 3.5, 0.82);
  soup.rbox(-1.24, 1.24, 1.12, 3.5, -1.62, 3.68, 0.06, P.paint2);
  if (!lod) {
    for (const [y, part] of [[1.14, P.steel], [3.47, P.steel]]) {
      for (const side of [1, -1]) soup.box(0.03, 0.09, 5.2, 1.245 * side, y, 1.03, part);
    }
    for (let z = -1.1; z < 3.6; z += 0.66) for (const side of [1, -1]) soup.box(0.008, 2.2, 0.025, 1.243 * side, 2.31, z, P.steel);
    for (const x of [-0.6, 0, 0.6]) soup.box(0.02, 2.2, 0.03, x, 2.31, 3.69, P.steel);
    // a painted band in the cab's colour, and the door's lock rods and seal
    for (const side of [1, -1]) {
      soup.box(0.008, 0.3, 5.16, 1.2475 * side, 1.66, 1.03, P.paint);
      soup.box(0.008, 0.05, 5.16, 1.2475 * side, 1.89, 1.03, P.paint);
      soup.box(0.035, 2.3, 0.02, 1.17 * side, 2.31, 3.69, P.matte);
      for (const x of [0.22, 0.95]) {
        soup.tube([[x * side, 1.2, 3.715], [x * side, 3.4, 3.715]], 0.016, P.chrome, 5);
        soup.box(0.16, 0.035, 0.035, (x + 0.08) * side, 1.75, 3.72, P.matte);
      }
    }
    soup.box(0.55, 0.5, 0.95, -0.85, 0.82, -0.6, P.steel);
    soup.box(0.45, 0.42, 0.7, 0.85, 0.8, -0.7, P.matte);
    for (const side of [1, -1]) soup.box(0.05, 0.14, 3.0, 1.16 * side, 0.72, 0.1, P.steel);
  }
  soup.box(2.3, 0.14, 0.12, 0, 0.55, 3.62, P.steel);
  rearLamps(soup, 3.66, 0.82, 0.92);
  mudflap(soup, 0.92, 0.6, 3.0, 0.52);
  soup.box(0.34, 0.16, 0.02, 0, 0.82, 3.66, region.plate === 'jp' ? P.plate : P.plateY);
  return { shell, wheels: [
    ...wheelsFor('truck', 0.46, 0.29, 1.02, -2.85),
    ...wheelsFor('truck', 0.46, 0.56, 0.9, 2.35),
  ] };
}

function buildTractorUS(soup, region, lod) {
  const spec = {
    half: 1.22, zf: -3.85, zr: 1.05, zTop: 3.62, inner: 0.6, beltW: 0.975, tumble: 0.08, crown: 0.16, round: [0.2, 0.12], step: 0.3,
    top: [[-3.85, 1.55], [-3.72, 1.92], [-3.0, 2.02], [-2.15, 2.12], [-2.0, 2.2], [-1.65, 2.9], [-1.4, 3.02], [-0.95, 3.1], [-0.6, 3.58], [0.9, 3.62], [1.05, 3.5]],
    belt: [[-3.85, 1.5], [-2.2, 1.85], [-2.0, 2.0], [1.05, 2.0]],
    low: [[-3.85, 0.95], [-2.2, 0.95], [-2.05, 0.72], [1.05, 0.72]],
    plan: [[-3.85, 0.52], [-3.5, 0.6], [-2.2, 0.68], [-1.95, 1], [1.05, 1]], bulge: [0.04, 0.01], valance: 0.05,
    cowl: -2.02, roofF: -1.6, sideGlass: [-1.75, -0.72], splits: [-2.1],
    seams: [-1.82, -0.6], handles: [-0.85], plate: [region.plate, 1.05, 1.0],
    cabin: { driverZ: -1.05, seatY: 1.75, driverX: 0.6, rows: [], glassEnd: -0.6 },
    mirror: true, bigMirrors: true, mirrorZ: -1.78, mirrorArm: 0.24,
    head: null, tail: null, road: false, crease: 0,
  };
  const shell = buildCar(soup, spec, lod);
  fender(soup, -3.0, 0.53, 0.98, 0.46, P.paint, 0.04, 0.98, lod ? 5 : 10);
  for (const side of [1, -1]) {
    soup.ball([0.98 * side, 1.3, -3.62], 0.19, 0.14, 0.15, P.paint, 8, 6);
    soup.box(0.22, 0.14, 0.03, 0.98 * side, 1.3, -3.77, P.head);
    soup.box(0.08, 0.12, 0.05, 1.18 * side, 1.3, -3.7, side > 0 ? P.indR : P.indL);
    // stacks, tanks and steps
    soup.tube([[1.08 * side, 0.9, 1.18], [1.08 * side, 3.75, 1.18]], 0.085, P.chrome, lod ? 6 : 10);
    soup.geo(new THREE.CylinderGeometry(0.33, 0.33, 1.5, lod ? 8 : 16).rotateX(PI / 2).translate(0.98 * side, 0.82, -1.05), P.chrome);
    soup.box(0.34, 0.06, 1.4, 1.14 * side, 0.45, -1.05, P.steel);
    if (!lod) for (const z of [-1.5, -0.6]) soup.geo(new THREE.TorusGeometry(0.335, 0.018, 4, 18).translate(0.98 * side, 0.82, z), P.matte);
  }
  if (!lod) {
    soup.rbox(-0.64, 0.64, 1.05, 1.85, -3.95, -3.8, 0.05, P.chrome);
    for (let i = 0; i < 9; i++) soup.box(0.035, 0.66, 0.02, -0.52 + i * 0.13, 1.45, -3.955, P.matte);
    for (let i = 0; i < 5; i++) soup.box(0.09, 0.05, 0.06, -0.8 + i * 0.4, 3.14, -1.12, P.sign);
  }
  soup.rbox(-1.2, 1.2, 0.58, 0.95, -4.05, -3.72, 0.09, P.chrome);
  chassis(soup, -1.9, 3.55, 0.92);
  soup.box(1.1, 0.12, 0.9, 0, 1.15, 2.3, P.matte);
  rearLamps(soup, 3.56, 0.95, 0.85);
  fender(soup, 2.95, 0.52, 0.93, 0.62, P.matte, 0.45, 0.93, 4);
  mudflap(soup, 0.93, 0.6, 3.6, 0.55);
  return { shell, wheels: [
    ...wheelsFor('truck', 0.53, 0.31, 1.03, -3.0),
    ...wheelsFor('truck', 0.52, 0.56, 0.93, 1.65, 2.95),
  ] };
}

function buildTractorEU(soup, region, lod) {
  const spec = {
    half: 1.24, zf: -3.0, zr: -0.7, zTop: 3.72, inner: 0.72, beltW: 0.985, tumble: 0.06, crown: 0.2, round: [0.3, 0.14], step: 0.3,
    top: [[-3.0, 2.05], [-2.97, 2.35], [-2.85, 2.95], [-2.7, 3.3], [-2.35, 3.62], [-1.9, 3.72], [-0.85, 3.7], [-0.7, 3.55]],
    belt: [[-3.0, 2.0], [-2.7, 2.12], [-0.7, 2.14]],
    low: [[-3.0, 0.62], [-2.75, 0.55], [-0.7, 0.65]],
    plan: [[-3.0, 0.95], [-2.4, 1], [-0.7, 0.99]], bulge: [0.08, 0.01], valance: 0.28,
    cowl: -2.99, roofF: -2.62, sideGlass: [-2.62, -1.45],
    arches: arches(0.5, -2.2), seams: [-2.55, -1.32], handles: [-1.55], plate: [region.plate, 0.78, 1.0],
    head: [0.64, 0.92, 0.9, 1.08, 0], tail: null, grille: [0.72, 1.18, 1.82, 'bars'],
    cabin: { driverZ: -1.8, seatY: 1.75, driverX: 0.6, rows: [], glassEnd: -1.2 },
    bigMirrors: true, mirrorZ: -2.66, mirrorArm: 0.22, lamps: ['head_led', 'tail_bar'], road: false, crease: 0,
  };
  const shell = buildCar(soup, spec, lod);
  chassis(soup, -1.0, 2.15, 0.9);
  soup.box(1.1, 0.12, 0.8, 0, 1.13, 1.0, P.matte);
  for (const side of [1, -1]) {
    soup.geo(new THREE.CylinderGeometry(0.34, 0.34, 1.2, lod ? 8 : 16).rotateX(PI / 2).translate(0.92 * side, 0.82, -0.55), P.steel);
    soup.box(0.06, 0.66, 1.7, 1.22 * side, 0.72, -0.65, P.paint);
  }
  soup.rbox(-1.2, 1.2, 3.66, 3.98, -2.35, -0.75, 0.24, P.paint);
  fender(soup, 1.25, 0.5, 0.93, 0.62, P.matte, 0.12, 0.9, 6);
  rearLamps(soup, 2.16, 0.92, 0.82);
  mudflap(soup, 0.93, 0.58, 2.0, 0.55);
  return { shell, wheels: [
    ...wheelsFor('truck', 0.5, 0.31, 1.06, -2.2),
    ...wheelsFor('truck', 0.5, 0.56, 0.93, 1.25),
  ] };
}

// Semi-trailer: origin on the kingpin, stretching back along +z.
export const TRAILER_AXLE = 9.6;
function buildTrailer(soup, region, lod) {
  soup.rbox(-1.26, 1.26, 1.32, 4.0, -1.05, 12.3, 0.07, P.paint2);
  chassis(soup, 1.4, 12.1, 1.18, 0.55);
  for (const side of [1, -1]) {
    soup.box(0.035, 0.14, 13.3, 1.262 * side, 1.37, 5.62, P.steel);
    soup.box(0.035, 0.08, 13.3, 1.262 * side, 3.95, 5.62, P.steel);
    if (!lod) {
      for (let z = -0.45; z < 12; z += 0.62) soup.box(0.012, 2.5, 0.03, 1.262 * side, 2.66, z, P.steel);
      for (let z = -0.6; z < 12; z += 1.5) soup.box(0.01, 0.07, 0.35, 1.285 * side, 1.37, z, z % 3 < 1.5 ? P.tail : P.plate);
      soup.box(0.07, 0.16, 4.6, 1.2 * side, 0.72, 5.3, P.steel); // side guard
      soup.tube([[1.0 * side, 1.2, 2.3], [1.0 * side, 0.32, 2.3]], 0.07, P.steel, 6);
      soup.box(0.3, 0.05, 0.3, 1.0 * side, 0.3, 2.3, P.steel);
    }
  }
  if (!lod) {
    for (const x of [-0.63, 0, 0.63]) soup.box(0.025, 2.55, 0.04, x, 2.66, 12.31, P.steel);
    soup.box(2.5, 0.04, 0.02, 0, 1.38, 12.32, P.tail);
  }
  soup.box(2.4, 0.16, 0.1, 0, 0.55, 12.2, P.steel);
  for (const side of [1, -1]) soup.box(0.09, 0.7, 0.09, 0.85 * side, 0.9, 12.1, P.steel);
  rearLamps(soup, 12.24, 0.86, 0.95);
  soup.box(0.34, 0.16, 0.02, 0, 0.86, 12.25, region.plate === 'jp' ? P.plate : P.plateY);
  mudflap(soup, 0.92, 0.62, 11.75, 0.56);
  return wheelsFor('truck', 0.51, 0.56, 0.95, TRAILER_AXLE - 1.32, TRAILER_AXLE, TRAILER_AXLE + 1.32);
}

/* ================================ two wheelers ================================ */
// a parked machine rests on its stand (drawn only when nobody is on it)
function standLeg(soup, from, to) {
  soup.driver = -1;
  soup.tube([from, to], 0.014, P.matte, 5);
  soup.box(0.05, 0.014, 0.07, to[0], to[1] + 0.005, to[2], P.matte);
  soup.driver = 0;
}
function riderLegs(soup, hipX, hip, knee, ankle, lod) {
  for (const s of [-1, 1]) {
    limb(soup, [hipX * s, hip[1] - 0.02, hip[2]], [knee[0] * s, knee[1], knee[2]], [ankle[0] * s, ankle[1], ankle[2]], [0.1, 0.066, 0.05], P.denim, lod);
    shoe(soup, [ankle[0] * s, ankle[1] - 0.035, ankle[2] - 0.035], lod);
  }
}

function buildMoto(soup, region, lod, o = {}) {
  const seg = lod ? 5 : 9;
  // forks, yoke and front mudguard
  for (const side of [1, -1]) {
    soup.tube([[0.09 * side, 0.31, -0.72], [0.09 * side, 0.62, -0.58]], 0.036, P.matte, seg);
    soup.tube([[0.09 * side, 0.6, -0.59], [0.09 * side, 1.0, -0.41]], 0.025, P.chrome, seg);
  }
  soup.rbox(-0.13, 0.13, 0.9, 0.94, -0.49, -0.4, 0.015, P.steel);
  soup.guard(-0.72, 0.31, 0.365, 0.3, 0.8, 0.07, P.paint, lod ? 6 : 12);
  // lamp and instruments
  soup.ball([0, 0.93, -0.53], 0.108, 0.105, 0.11, P.gloss, lod ? 8 : 16, lod ? 6 : 10);
  if (!lod) soup.geo(new THREE.TorusGeometry(0.084, 0.012, 6, 20).translate(0, 0.93, -0.625), P.chrome);
  soup.ball([0, 0.93, -0.615], 0.078, 0.078, 0.038, P.head, lod ? 8 : 16, lod ? 4 : 8);
  if (!lod) {
    for (const x of [-0.055, 0.055]) soup.geo(new THREE.CylinderGeometry(0.04, 0.034, 0.05, 12).rotateX(0.7).translate(x, 1.055, -0.45), P.gloss);
  }
  // bars, grips, mirrors and flashers
  for (const side of [1, -1]) {
    soup.tube([[0.05 * side, 0.98, -0.41], [0.2 * side, 1.075, -0.38], [0.36 * side, 1.055, -0.31]], 0.015, P.chrome, seg);
    soup.tube([[0.31 * side, 1.058, -0.325], [0.41 * side, 1.048, -0.29]], 0.023, P.rubber, seg);
    if (!lod) {
      soup.tube([[0.27 * side, 1.07, -0.34], [0.34 * side, 1.19, -0.37]], 0.007, P.matte, 4);
      soup.ball([0.355 * side, 1.205, -0.372], 0.062, 0.038, 0.022, P.gloss, 10, 6);
      soup.tube([[0.3 * side, 1.075, -0.36], [0.39 * side, 1.06, -0.34]], 0.007, P.chrome, 4);
    }
    for (const [y, z, x] of [[0.9, -0.56, 0.155], [0.79, 0.9, 0.12]]) {
      soup.tube([[0.05 * side, y, z + 0.02], [x * side, y, z]], 0.008, P.matte, 4, false);
      soup.ball([x * side, y, z], 0.032, 0.022, 0.028, side > 0 ? P.indR : P.indL, 6, 4);
    }
  }
  // frame and swinging arm
  soup.tube([[0, 0.93, -0.43], [0, 0.82, -0.2], [0, 0.74, 0.3], [0, 0.82, 0.75]], 0.035, P.matte, seg);
  soup.tube([[0, 0.86, -0.42], [0, 0.55, -0.27], [0, 0.27, -0.12], [0, 0.26, 0.12], [0, 0.45, 0.22]], 0.028, P.matte, seg);
  for (const side of [1, -1]) {
    soup.tube([[0.1 * side, 0.37, 0.15], [0.11 * side, 0.31, 0.72]], 0.03, P.matte, seg);
    soup.tube([[0.14 * side, 0.34, 0.7], [0.12 * side, 0.55, 0.62]], 0.02, P.chrome, seg);
    soup.tube([[0.12 * side, 0.53, 0.625], [0.1 * side, 0.76, 0.52]], 0.032, P.matte, seg);
    soup.tube([[0.1 * side, 0.36, 0.06], [0.24 * side, 0.36, 0.05]], 0.016, P.matte, 5);
  }
  // engine: crankcase, finned barrel leaning forward, head
  soup.loftZ([[-0.17, 0.39, 0.085, 0.08], [-0.08, 0.4, 0.13, 0.13], [0.1, 0.4, 0.13, 0.12], [0.2, 0.41, 0.08, 0.07]], P.steel, lod ? 8 : 14, 0.7);
  for (const side of [1, -1]) soup.geo(new THREE.CylinderGeometry(0.095, 0.095, 0.035, lod ? 8 : 18).rotateZ(PI / 2).translate(0.135 * side, 0.385, 0.0), side > 0 ? P.chrome : P.steel);
  const fins = lod ? 2 : 7;
  for (let i = 0; i < fins; i++) {
    const t = i / (fins - 1);
    soup.geo(new THREE.BoxGeometry(0.23 - t * 0.04, lod ? 0.08 : 0.014, 0.19 - t * 0.03).rotateX(-0.42).translate(0, 0.51 + t * 0.165, -0.09 - t * 0.075), P.faceDark);
  }
  soup.geo(new THREE.CylinderGeometry(0.075, 0.075, 0.2, lod ? 8 : 14).rotateX(-0.42).translate(0, 0.6, -0.13), P.matte);
  soup.loftZ([[-0.27, 0.71, 0.07, 0.035], [-0.2, 0.72, 0.11, 0.05], [-0.13, 0.71, 0.08, 0.035]], P.gloss, lod ? 6 : 12);
  // exhaust: header down the front, silencer along the side
  soup.tube([[0.08, 0.62, -0.23], [0.13, 0.45, -0.27], [0.14, 0.3, -0.16], [0.15, 0.28, 0.1], [0.165, 0.31, 0.36]], 0.024, P.chrome, seg);
  soup.tube([[0.165, 0.31, 0.34], [0.175, 0.34, 0.5], [0.19, 0.43, 0.86]], [0.035, 0.056, 0.05], P.chrome, lod ? 6 : 12);
  if (!lod) soup.geo(new THREE.CircleGeometry(0.034, 10).rotateX(-0.24).translate(0.192, 0.438, 0.894), P.matte);
  // tank, side panels, seat and tail
  soup.loftZ([[-0.37, 0.87, 0.055, 0.045], [-0.29, 0.885, 0.135, 0.105], [-0.14, 0.89, 0.165, 0.12], [0.02, 0.86, 0.125, 0.092], [0.12, 0.815, 0.075, 0.045]], P.paint, lod ? 10 : 18, 0.85);
  if (!lod) soup.geo(new THREE.CylinderGeometry(0.034, 0.038, 0.014, 12).translate(0, 1.01, -0.14), P.chrome);
  for (const side of [1, -1]) soup.loftZ([[0.1, 0.66, 0.018, 0.075, 0.11 * side], [0.24, 0.66, 0.032, 0.11, 0.12 * side], [0.44, 0.69, 0.022, 0.07, 0.11 * side]], P.paint, lod ? 6 : 10, 0.7);
  soup.loftZ([[0.09, 0.805, 0.07, 0.028], [0.2, 0.795, 0.125, 0.045], [0.4, 0.805, 0.135, 0.048], [0.56, 0.85, 0.12, 0.05], [0.72, 0.885, 0.095, 0.035], [0.8, 0.895, 0.05, 0.02]], P.matte, lod ? 8 : 14, 0.75);
  soup.loftZ([[0.42, 0.76, 0.1, 0.05], [0.62, 0.8, 0.118, 0.065], [0.82, 0.85, 0.09, 0.05], [0.95, 0.875, 0.028, 0.022]], P.paint, lod ? 8 : 14, 0.75);
  soup.ball([0, 0.82, 0.93], 0.065, 0.035, 0.03, P.tail, 10, 6);
  soup.guard(0.72, 0.31, 0.385, 0.42, 0.86, 0.075, P.matte, lod ? 5 : 9);
  bikePlate(soup, region, 0.64, 1.035, 0.3);
  soup.tube([[0, 0.8, 0.9], [0, 0.66, 1.02]], 0.012, P.matte, 4, false);
  standLeg(soup, [-0.1, 0.34, 0.14], [-0.27, 0.005, 0.2]);

  // rider
  soup.driver = 0.0001;
  person(soup, { hip: [0, 0.93, 0.25], neck: [0, 1.37, -0.02], head: [0, 1.55, -0.11], elbow: [0.3, 1.13, -0.08], hand: [0.355, 1.062, -0.285], knee: [0.2, 0.8, -0.2], ankle: [0.205, 0.43, -0.01] },
    { helmet: 'full', glovePart: P.matte }, lod);
  if (o.pillion) {
    person(soup, { hip: [0, 0.98, 0.58], neck: [0, 1.46, 0.4], head: [0, 1.63, 0.32], elbow: [0.23, 1.2, 0.3], hand: [0.15, 1.08, 0.13], knee: [0.23, 0.92, 0.22], ankle: [0.2, 0.5, 0.42] },
      { helmet: 'full', top: P.cloth2, glovePart: P.matte }, lod);
  }
  soup.driver = 0;
  return [
    { kind: 'moto', x: 0, y: 0.31, z: -0.72, r: 0.31, w: 0.11, side: 1 },
    { kind: 'moto', x: 0, y: 0.31, z: 0.72, r: 0.31, w: 0.15, side: 1 },
  ];
}

// the farmer's motor tricycle: a motorcycle front and seat, then a steel bed on two wheels
function buildTrike(soup, region, lod) {
  const seg = lod ? 5 : 9;
  for (const side of [1, -1]) soup.tube([[0.075 * side, 0.3, -1.05], [0.07 * side, 1.0, -0.82]], 0.026, P.matte, seg);
  soup.guard(-1.05, 0.3, 0.35, 0.2, 0.8, 0.08, P.paint, lod ? 6 : 12);
  roundLamp(soup, 0, 0.92, -0.95, 0.085, P.head, -1, lod);
  soup.tube([[-0.34, 1.05, -0.72], [-0.12, 1.03, -0.82], [0.12, 1.03, -0.82], [0.34, 1.05, -0.72]], 0.016, P.chrome, seg);
  soup.loftZ([[-0.72, 0.82, 0.09, 0.07], [-0.55, 0.85, 0.16, 0.11], [-0.35, 0.8, 0.12, 0.08]], P.paint, lod ? 8 : 14, 0.8);
  soup.tube([[0, 0.95, -0.82], [0, 0.6, -0.4], [0, 0.55, 0.3]], 0.04, P.matte, seg);
  soup.loftZ([[-0.55, 0.42, 0.1, 0.11], [-0.3, 0.42, 0.14, 0.14], [-0.12, 0.42, 0.09, 0.09]], P.steel, lod ? 8 : 12, 0.7);
  soup.rbox(-0.14, 0.14, 0.74, 0.82, -0.36, 0.14, 0.03, P.matte);
  chassis(soup, -0.1, 1.5, 0.5, 0.35);
  soup.rbox(-0.72, 0.72, 0.62, 0.7, 0.24, 1.72, 0.02, P.paint);
  for (const side of [1, -1]) {
    soup.rbox(0.71 * side - 0.025, 0.71 * side + 0.025, 0.68, 1.02, 0.24, 1.72, 0.02, P.paint);
    fender(soup, 1.18, 0.29, 0.68 * side * side, 0.18, P.matte, 0.1, 0.9, lod ? 4 : 8);
    soup.box(0.11, 0.09, 0.03, 0.55 * side, 0.55, 1.73, P.tail);
  }
  soup.rbox(-0.72, 0.72, 0.68, 1.12, 0.24, 0.3, 0.02, P.paint);
  soup.rbox(-0.72, 0.72, 0.68, 1.0, 1.68, 1.72, 0.015, P.paint);
  // the bed heaped with maize cobs
  const count = lod ? 30 : 100;
  for (let i = 0; i < count; i++) {
    const x = (noise(i) - 0.5) * 1.22, z = 0.42 + noise(i + 0.3) * 1.16, h = 0.82 + noise(i + 0.6) * 0.14 + 0.28 * max(0, 1 - (x / 0.65) ** 2 - ((z - 1.0) / 0.7) ** 2);
    const a = noise(i + 0.9) * PI;
    soup.tube([[x - cos(a) * 0.1, h - 0.03, z - sin(a) * 0.1], [x, h, z], [x + cos(a) * 0.1, h + 0.02, z + sin(a) * 0.1]], [0.028, 0.044, 0.014], i % 5 ? P.yellow : P.straw, lod ? 4 : 6);
  }
  soup.stack([[[0, 0.7, 1.0], 0.62, 0.68], [[0, 0.9, 1.0], 0.4, 0.45], [[0, 1.0, 1.0], 0.12, 0.15]], P.straw, lod ? 8 : 14);
  soup.driver = 0.0001;
  person(soup, { hip: [0, 0.86, -0.1], neck: [0, 1.36, -0.24], elbow: [0.29, 1.11, -0.42], hand: [0.31, 1.05, -0.69], knee: [0.22, 0.82, -0.5], ankle: [0.23, 0.45, -0.5] },
    { helmet: 'cone', top: P.navy }, lod);
  soup.driver = 0;
  return [
    { kind: 'moto', x: 0, y: 0.3, z: -1.05, r: 0.3, w: 0.11, side: 1 },
    ...[1, -1].map((side) => ({ kind: 'steel', x: 0.7 * side, y: 0.29, z: 1.18, r: 0.29, w: 0.16, side })),
  ];
}

// Beyond a hundred and fifty metres (and far down a pack's swarm): the outline of a bike and who is
// on it in a few hundred triangles, wheels included.
function farBike(soup, base, o) {
  const z = base === 'moto' ? 0.72 : 0.6, r = base === 'scooter' ? 0.23 : 0.3;
  for (const zw of [-z, z]) {
    soup.geo(new THREE.CylinderGeometry(r, r, 0.08, 12, 1, true).rotateZ(PI / 2).translate(0, r, zw), P.rubber);
    for (const side of [-1, 1]) soup.geo(new THREE.RingGeometry(r * 0.66, r, 12, 1).rotateY((side * PI) / 2).translate(0.04 * side, r, zw), P.rubber);
    soup.geo(new THREE.CylinderGeometry(r * 0.12, r * 0.12, 0.09, 5).rotateZ(PI / 2).translate(0, r, zw), P.steel);
    soup.tube([[0, r, zw], [0, r + 0.42, zw + (zw < 0 ? 0.12 : -0.08)]], 0.022, P.steel, 3, false);
  }
  soup.loftZ([[-0.45, 0.45, 0.09, 0.12], [0.1, 0.5, 0.13, 0.14], [0.45, 0.66, 0.15, 0.14], [0.9, 0.72, 0.06, 0.05]], P.paint, 6);
  soup.loftZ([[-0.6, 0.98, 0.08, 0.06], [-0.46, 0.7, 0.16, 0.3], [-0.36, 0.42, 0.12, 0.1]], P.paint, 5);
  soup.box(0.08, 0.05, 0.03, 0, 1.0, -0.62, P.head);
  soup.box(0.1, 0.06, 0.03, 0, 0.72, z + 0.33, P.tail);
  soup.driver = 0.0001;
  const riders = o.pillion ? [[0.24, P.cloth], [0.6, P.cloth2]] : [[0.28, P.cloth]];
  for (const [at, part] of riders) {
    soup.stack([[[0, 0.84, at], 0.15, 0.11], [[0, 1.1, at - 0.04], 0.15, 0.1], [[0, 1.34, at - 0.09], 0.2, 0.11], [[0, 1.42, at - 0.1], 0.07, 0.06]], part, 6);
    soup.ball([0, 1.57, at - 0.13], 0.12, 0.125, 0.135, P.helmet, 6, 4);
    for (const s of [-1, 1]) {
      soup.tube([[0.09 * s, 0.86, at], [0.17 * s, 0.84, at - 0.36], [0.16 * s, 0.4, at - 0.34]], 0.065, P.denim, 3, false);
      soup.tube([[0.2 * s, 1.34, at - 0.09], [0.28 * s, 1.08, at - 0.2], [0.29 * s, 1.06, Math.max(-0.36, at - 0.5)]], 0.045, part, 3, false);
    }
  }
  soup.driver = 0;
  if (o.load === 'box' || o.load === 'boxYellow') soup.box(0.48, 0.46, 0.44, 0, 1.06, 0.94, o.load === 'box' ? P.red : P.yellow);
  else if (o.load === 'crates') { soup.box(0.6, 0.24, 0.42, 0, 0.95, 0.92, P.blue); soup.box(0.56, 0.2, 0.4, 0, 1.18, 0.92, P.red); }
  else if (o.load === 'baskets') for (const s of [-1, 1]) soup.stack([[[0.34 * s, 0.46, 0.98], 0.14, 0.14], [[0.34 * s, 0.8, 0.98], 0.21, 0.21], [[0.34 * s, 0.9, 0.98], 0.1, 0.1]], P.leaf, 6);
  else if (o.load === 'blossom') {
    soup.box(0.28, 0.26, 0.28, 0, 0.96, 0.98, P.orange);
    soup.stack([[[0, 1.25, 0.98], 0.14, 0.14], [[0, 1.45, 0.98], 0.31, 0.31], [[0, 1.95, 0.98], 0.04, 0.04]], P.leaf, 7);
  }
  if (o.umbrella) soup.stack([[[0, 1.9, 0.12], 0.66, 0.66], [[0, 2.17, 0.12], 0.02, 0.02]], P.cream, 8);
  if (o.sidecar) { soup.box(0.8, 0.4, 1.24, -0.78, 0.7, 0.2, P.steel); soup.box(1.04, 0.06, 1.5, -0.78, 1.95, 0.2, P.yellow); }
}

/* ---------- loads carried on the back of a bike ---------- */
const noise = (i) => { const v = sin(i * 127.1 + 31.7) * 43758.5453; return v - Math.floor(v); };
// elastic cord thrown over a load and hooked under the rack
function strap(soup, x, y0, y1, z) {
  soup.tube([[-x, y0, z], [-x - 0.012, mix(y0, y1, 0.6), z], [-x * 0.9, y1 + 0.008, z], [x * 0.9, y1 + 0.008, z], [x + 0.012, mix(y0, y1, 0.6), z], [x, y0, z]], 0.008, P.matte, 4, false);
}
function leafCloud(soup, c, rx, ry, rz, n, size, part, seed = 1) {
  for (let i = 0; i < n; i++) {
    const a = noise(seed + i) * PI * 2, v = noise(seed + i + 0.37) * 2 - 1, q = sqrt(1 - v * v) * (0.55 + 0.45 * noise(seed + i + 0.71));
    const p = [c[0] + cos(a) * q * rx, c[1] + v * ry, c[2] + sin(a) * q * rz];
    const u = norm([noise(seed + i + 2) - 0.5, noise(seed + i + 3) - 0.3, noise(seed + i + 4) - 0.5]);
    const w = norm(cross(u, [noise(seed + i + 5) - 0.5, 1, noise(seed + i + 6) - 0.5]));
    const tip = add3(p, u, size), l = add3(p, w, size * 0.45), r = add3(p, w, -size * 0.45), back = add3(p, u, -size * 0.6);
    soup.quad(back, r, tip, l, part);
    soup.quad(back, l, tip, r, part);
  }
}
// slatted plastic crate with produce showing
function crate(soup, x0, x1, y0, y1, z0, z1, part, fill, lod, seed = 1) {
  const t = 0.022;
  if (lod) { soup.rbox(x0, x1, y0, y1, z0, z1, 0.02, part); return; }
  soup.box(x1 - x0 - t, 0.02, z1 - z0 - t, (x0 + x1) / 2, y0 + 0.012, (z0 + z1) / 2, part);
  for (const x of [x0 + t / 2, x1 - t / 2]) for (const z of [z0 + t / 2, z1 - t / 2]) soup.box(t, y1 - y0, t, x, (y0 + y1) / 2, z, part);
  for (const y of [y0 + 0.025, mix(y0, y1, 0.5), y1 - 0.018]) {
    for (const z of [z0 + 0.008, z1 - 0.008]) soup.box(x1 - x0, 0.032, 0.014, (x0 + x1) / 2, y, z, part);
    for (const x of [x0 + 0.008, x1 - 0.008]) soup.box(0.014, 0.032, z1 - z0, x, y, (z0 + z1) / 2, part);
  }
  if (fill === undefined) return;
  const nx = 4, nz = 4;
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
    const k = seed * 31 + i * 7 + j;
    soup.ball([mix(x0 + 0.06, x1 - 0.06, i / (nx - 1)) + (noise(k) - 0.5) * 0.03, y1 - 0.035 + noise(k + 1) * 0.035, mix(z0 + 0.06, z1 - 0.06, j / (nz - 1))],
      0.052, 0.046, 0.052, fill, 7, 5);
  }
}
// a woven sack, full and tied at the top
function sack(soup, c, rx, h, rz, part, lod, seed = 1) {
  const rows = [[0, 0.55], [0.08, 0.92], [0.35, 1.04], [0.68, 0.94], [0.86, 0.62], [0.93, 0.18], [1.05, 0.3]];
  soup.stack(rows.map(([t, k], i) => [[c[0] + (noise(seed + i) - 0.5) * 0.03, c[1] + h * t, c[2] + (noise(seed + i + 9) - 0.5) * 0.03], rx * k, rz * k]), part, lod ? 7 : 12);
}
// woven bamboo basket
function basket(soup, c, r, h, lod) {
  soup.stack([[[c[0], c[1], c[2]], r * 0.68, r * 0.68], [[c[0], c[1] + h * 0.5, c[2]], r * 0.94, r * 0.94], [[c[0], c[1] + h, c[2]], r, r]], P.straw, lod ? 9 : 16);
  if (lod) return;
  for (const t of [0.18, 0.5, 0.82, 1.0]) {
    const rr = r * (0.68 + 0.32 * sqrt(t)) + 0.006;
    soup.tube(Array.from({ length: 15 }, (_, i) => [c[0] + cos((i / 14) * PI * 2) * rr, c[1] + h * t, c[2] + sin((i / 14) * PI * 2) * rr]), t === 1 ? 0.016 : 0.007, P.wood, 4, false);
  }
}
// loads sit on the rear rack: rack = [top height, z of its middle]
function bikeLoad(soup, kind, [y, z], lod) {
  if (kind === 'box' || kind === 'boxYellow') {
    // insulated delivery box with a lid seam and a reflective band
    const part = kind === 'box' ? P.red : P.yellow;
    soup.rbox(-0.24, 0.24, y + 0.01, y + 0.48, z - 0.19, z + 0.27, 0.06, part);
    if (!lod) {
      soup.rbox(-0.244, 0.244, y + 0.37, y + 0.384, z - 0.194, z + 0.274, 0.003, P.matte);
      soup.rbox(-0.243, 0.243, y + 0.13, y + 0.165, z - 0.193, z + 0.273, 0.003, P.white);
      soup.box(0.09, 0.04, 0.02, 0, y + 0.37, z + 0.278, P.matte);
      soup.box(0.06, 0.02, 0.02, 0, y + 0.2, z - 0.2, P.tail);
    }
  } else if (kind === 'crates') {
    crate(soup, -0.3, 0.3, y + 0.01, y + 0.25, z - 0.2, z + 0.24, P.blue, P.green, lod, 1);
    crate(soup, -0.28, 0.28, y + 0.26, y + 0.48, z - 0.18, z + 0.22, P.red, P.orange, lod, 2);
    sack(soup, [-0.37, y - 0.36, z + 0.08], 0.13, 0.36, 0.2, P.card, lod, 3);
    sack(soup, [0.37, y - 0.36, z + 0.06], 0.13, 0.34, 0.2, P.cream, lod, 4);
    if (!lod) for (const dz of [-0.09, 0.13]) strap(soup, 0.3, y - 0.02, y + 0.53, z + dz);
  } else if (kind === 'baskets') {
    for (const side of [-1, 1]) {
      basket(soup, [0.34 * side, y - 0.36, z + 0.08], 0.21, 0.3, lod);
      leafCloud(soup, [0.34 * side, y - 0.01, z + 0.08], 0.18, 0.11, 0.18, lod ? 24 : 90, 0.075, P.leaf, 11 + side);
      if (!lod) soup.tube([[0.34 * side, y - 0.05, z + 0.08], [0.12 * side, y + 0.03, z + 0.08]], 0.014, P.wood, 4, false);
    }
    sack(soup, [0, y + 0.02, z + 0.04], 0.2, 0.3, 0.24, P.cream, lod, 7);
    if (!lod) strap(soup, 0.19, y, y + 0.29, z + 0.04);
  } else if (kind === 'blossom') {
    // the kumquat tree of Tet, in its glazed pot, tied upright behind the saddle
    soup.stack([[[0, y + 0.01, z + 0.08], 0.11, 0.11], [[0, y + 0.1, z + 0.08], 0.165, 0.165], [[0, y + 0.24, z + 0.08], 0.14, 0.14], [[0, y + 0.265, z + 0.08], 0.155, 0.155]], P.orange, lod ? 9 : 18);
    soup.tube([[0, y + 0.24, z + 0.08], [0.01, y + 0.52, z + 0.09]], 0.028, P.wood, 6, false);
    const tiers = [[0.56, 0.33, 0.15], [0.76, 0.27, 0.14], [0.95, 0.19, 0.13], [1.12, 0.09, 0.11]];
    tiers.forEach(([h, r, ry], k) => {
      leafCloud(soup, [0, y + h, z + 0.09], r, ry, r, lod ? 22 : 120 - k * 18, 0.062, P.leaf, 23 + k * 17);
      if (lod) return;
      for (let i = 0; i < 16 - k * 3; i++) {
        const a = noise(k * 40 + i) * PI * 2, rr = r * (0.8 + 0.25 * noise(k * 40 + i + 1));
        soup.ball([cos(a) * rr, y + h + (noise(k * 40 + i + 2) - 0.6) * ry * 1.4, z + 0.09 + sin(a) * rr], 0.022, 0.024, 0.022, P.orange, 6, 4);
      }
    });
    if (!lod) {
      for (let i = 0; i < 3; i++) soup.box(0.05, 0.085, 0.006, -0.16 + i * 0.16, y + 0.62 + noise(i) * 0.3, z + 0.09 + 0.3 - i * 0.04, P.red);
      strap(soup, 0.16, y - 0.02, y + 0.2, z + 0.08);
    }
  }
}

// number plate with its characters, facing the traffic behind
function bikePlate(soup, region, y, z, tilt = 0.25) {
  const name = PLATE_ART[region.plate]?.bike || (region.plate === 'jp' ? 'plate_jp' : 'plate_us');
  const [u0, v0, u1, v1] = cell(name);
  const h = 0.062, w = 0.088, dz = h * tilt;
  soup.quad([-w, y - h, z + dz], [w, y - h, z + dz], [w, y + h, z - dz], [-w, y + h, z - dz], P.sticker, [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]);
  soup.quad([w, y - h, z + dz - 0.006], [-w, y - h, z + dz - 0.006], [-w, y + h, z - dz - 0.006], [w, y + h, z - dz - 0.006], P.matte);
}

// a curved panel from a function of (u across -1..1, v down 0..1): paint outside, trim inside
function panel(soup, fn, nu, nv, part, lining = P.matte) {
  for (let i = 0; i < nu; i++) {
    for (let j = 0; j < nv; j++) {
      const a = fn((i / nu) * 2 - 1, j / nv), b = fn(((i + 1) / nu) * 2 - 1, j / nv);
      const c = fn(((i + 1) / nu) * 2 - 1, (j + 1) / nv), d = fn((i / nu) * 2 - 1, (j + 1) / nv);
      soup.face(a, b, c, d, part, [0, 0.2, -1]);
      const back = (p) => [p[0] * 0.97, p[1], p[2] + 0.018];
      soup.face(back(a), back(b), back(c), back(d), lining, [0, -0.2, 1]);
    }
  }
}

// The step-through underbone that carries half of Asia: big wheels, leg shields, headlamp in the
// handlebar cowl, long saddle and a rack. o: { pillion, load, mask }
function buildCub(soup, region, lod, o = {}) {
  const seg = lod ? 5 : 9, n = lod ? 8 : 18;
  // forks, their covers and the front guard
  for (const side of [1, -1]) {
    soup.tube([[0.062 * side, 0.29, -0.64], [0.066 * side, 0.6, -0.545]], 0.02, P.chrome, seg);
    soup.tube([[0.068 * side, 0.54, -0.562], [0.062 * side, 0.9, -0.47]], [0.03, 0.036], P.paint, seg);
  }
  soup.guard(-0.64, 0.29, 0.34, 0.18, 0.86, 0.068, P.paint, lod ? 6 : 14);
  soup.tube([[0, 0.72, -0.5], [0, 1.0, -0.455]], 0.03, P.matte, seg, false);
  // handlebar cowl with lamp and instruments
  soup.loftZ([[-0.575, 1.0, 0.05, 0.036], [-0.545, 1.008, 0.1, 0.066], [-0.48, 1.018, 0.13, 0.072], [-0.42, 1.03, 0.115, 0.052], [-0.385, 1.032, 0.05, 0.028]], P.paint, n, 0.85);
  soup.ball([0, 0.998, -0.572], 0.066, 0.046, 0.026, P.head, lod ? 8 : 16, lod ? 4 : 8);
  if (!lod) {
    soup.geo(new THREE.TorusGeometry(0.058, 0.007, 5, 18).scale(1.18, 0.82, 1).translate(0, 0.998, -0.588), P.chrome);
    soup.ball([0, 1.09, -0.45], 0.05, 0.018, 0.032, P.pane, 10, 5);
  }
  for (const side of [1, -1]) {
    soup.tube([[0.09 * side, 1.025, -0.45], [0.2 * side, 1.055, -0.42], [0.34 * side, 1.052, -0.38]], 0.013, P.chrome, seg);
    soup.tube([[0.25 * side, 1.054, -0.403], [0.36 * side, 1.05, -0.376]], 0.022, P.rubber, seg);
    soup.ball([0.135 * side, 1.0, -0.535], 0.026, 0.018, 0.024, side > 0 ? P.indR : P.indL, 7, 4);
    soup.tube([[0.04 * side, 0.73, 0.9], [0.11 * side, 0.73, 0.91]], 0.008, P.matte, 4, false);
    soup.ball([0.12 * side, 0.73, 0.91], 0.028, 0.02, 0.026, side > 0 ? P.indR : P.indL, 7, 4);
    if (!lod) {
      soup.tube([[0.2 * side, 1.062, -0.425], [0.27 * side, 1.16, -0.45], [0.31 * side, 1.215, -0.455]], 0.0065, P.chrome, 4, false);
      soup.ball([0.318 * side, 1.228, -0.456], 0.058, 0.036, 0.018, P.gloss, 12, 7);
      soup.tube([[0.3 * side, 1.075, -0.42], [0.36 * side, 1.062, -0.415]], 0.006, P.chrome, 4, false);
    }
  }
  // leg shields wrapping back round the knees, with the centre cover ahead of them
  panel(soup, (u, v) => {
    const w = 0.105 + 0.135 * sin(PI * min(1, v * 0.86 + 0.06));
    return [u * w, mix(0.95, 0.32, v), mix(-0.485, -0.34, v ** 1.2) + 0.13 * u * u * (0.35 + v)];
  }, lod ? 4 : 10, lod ? 3 : 9, P.paint);
  soup.stack([[[0, 0.42, -0.385], 0.05, 0.035], [[0, 0.62, -0.445], 0.07, 0.055], [[0, 0.84, -0.49], 0.082, 0.06], [[0, 0.96, -0.485], 0.06, 0.045]], P.paint, n);
  if (!lod) for (let i = 0; i < 4; i++) soup.box(0.075 - i * 0.01, 0.011, 0.01, 0, 0.66 + i * 0.038, -0.512 - i * 0.008, P.chrome);
  // the low spine between the legs and the body under the saddle
  soup.loftZ([[-0.4, 0.5, 0.05, 0.17], [-0.3, 0.4, 0.075, 0.085], [-0.13, 0.385, 0.082, 0.062], [0.03, 0.47, 0.095, 0.12], [0.15, 0.58, 0.125, 0.14]], P.paint, n, 0.65);
  soup.loftZ([[0.12, 0.585, 0.125, 0.14], [0.3, 0.615, 0.15, 0.13], [0.55, 0.65, 0.13, 0.105], [0.74, 0.682, 0.092, 0.07], [0.9, 0.705, 0.04, 0.035]], P.paint, n, 0.7);
  soup.loftZ([[0.07, 0.745, 0.07, 0.022], [0.18, 0.768, 0.112, 0.04], [0.46, 0.772, 0.118, 0.042], [0.66, 0.782, 0.104, 0.034], [0.72, 0.778, 0.05, 0.018]], P.matte, lod ? 8 : 14, 0.72);
  if (!lod) for (const side of [1, -1]) soup.tube([[0.122 * side, 0.62, 0.14], [0.153 * side, 0.655, 0.34], [0.132 * side, 0.68, 0.56], [0.07 * side, 0.71, 0.78]], 0.007, P.chrome, 5, false);
  soup.ball([0, 0.71, 0.905], 0.056, 0.04, 0.026, P.tail, 10, 6);
  // rear rack
  soup.tube([[0.1, 0.77, 0.68], [0.11, 0.81, 0.82], [0.1, 0.815, 1.02], [-0.1, 0.815, 1.02], [-0.11, 0.81, 0.82], [-0.1, 0.77, 0.68]], 0.012, P.chrome, seg, false);
  if (!lod) for (const z of [0.82, 0.92]) soup.tube([[0.11, 0.81, z], [-0.11, 0.81, z]], 0.008, P.chrome, 4, false);
  soup.guard(0.6, 0.29, 0.345, 0.34, 0.9, 0.07, P.matte, lod ? 5 : 10);
  bikePlate(soup, region, 0.575, 0.985);
  soup.tube([[0, 0.7, 0.9], [0, 0.63, 0.975]], 0.012, P.matte, 4, false);
  // engine slung under the spine, exhaust, shocks, pegs and kick lever
  soup.loftZ([[-0.13, 0.3, 0.07, 0.06], [-0.04, 0.29, 0.11, 0.09], [0.11, 0.3, 0.105, 0.085], [0.18, 0.31, 0.06, 0.05]], P.steel, lod ? 8 : 14, 0.7);
  soup.geo(new THREE.CylinderGeometry(0.06, 0.06, 0.13, lod ? 8 : 14).rotateX(1.45).translate(0, 0.305, -0.19), P.steel);
  if (!lod) for (let i = 0; i < 5; i++) soup.geo(new THREE.CylinderGeometry(0.074, 0.074, 0.007, 14).rotateX(1.45).translate(0, 0.301 + i * 0.003, -0.235 + i * 0.025), P.faceDark);
  for (const side of [1, -1]) {
    soup.geo(new THREE.CylinderGeometry(0.082, 0.082, 0.02, lod ? 8 : 16).rotateZ(PI / 2).translate(0.112 * side, 0.3, 0.035), side > 0 ? P.chrome : P.steel);
    soup.tube([[0.085 * side, 0.33, 0.14], [0.09 * side, 0.29, 0.6]], 0.024, P.matte, seg);
    soup.tube([[0.11 * side, 0.34, 0.62], [0.115 * side, 0.52, 0.585]], 0.018, P.chrome, seg);
    soup.tube([[0.115 * side, 0.51, 0.587], [0.112 * side, 0.68, 0.55]], 0.03, P.matte, seg);
    soup.tube([[0.09 * side, 0.29, -0.08], [0.2 * side, 0.29, -0.09]], 0.016, P.rubber, 6);
    soup.tube([[0.09 * side, 0.34, 0.3], [0.19 * side, 0.36, 0.34]], 0.013, P.matte, 5);
  }
  soup.tube([[0.09, 0.34, -0.17], [0.14, 0.25, -0.12], [0.15, 0.25, 0.2], [0.155, 0.3, 0.42]], 0.02, P.chrome, seg);
  soup.tube([[0.155, 0.3, 0.4], [0.162, 0.325, 0.55], [0.172, 0.37, 0.86]], [0.03, 0.047, 0.043], P.chrome, lod ? 6 : 12);
  standLeg(soup, [-0.08, 0.3, 0.1], [-0.22, 0.005, 0.16]);

  // riders
  soup.driver = 0.0001;
  const fwd = o.pillion ? -0.05 : 0;
  person(soup, { hip: [0, 0.87, 0.27 + fwd], neck: [0, 1.38, 0.17 + fwd], elbow: [0.27, 1.09, -0.02 + fwd], hand: [0.3, 1.058, -0.36], knee: [0.155, 0.85, -0.16], ankle: [0.145, 0.4, -0.13] },
    { helmet: o.cap ? null : 'open', mask: o.mask, top: o.top, pants: o.pants }, lod);
  if (o.cap) soup.ball([0, 1.6, 0.11 + fwd], 0.098, 0.066, 0.108, P.white, lod ? 8 : 12, 5, PI * 0.55);
  if (o.sidecar) sidecart(soup, -1, lod);
  if (o.pillion) {
    person(soup, { hip: [0, 0.885, 0.6], neck: [0, 1.38, 0.53], elbow: [0.235, 1.09, 0.5], hand: [0.14, 1.0, 0.33], knee: [0.215, 0.87, 0.24], ankle: [0.18, 0.44, 0.33] },
      { helmet: 'open', mask: true, hair: 'long', top: P.cloth2 }, lod);
  }
  soup.driver = 0;
  if (o.load) bikeLoad(soup, o.load, [0.815, 0.9], lod);
  return [
    { kind: 'moto', x: 0, y: 0.29, z: -0.64, r: 0.29, w: 0.085, side: 1 },
    { kind: 'moto', x: 0, y: 0.29, z: 0.6, r: 0.29, w: 0.1, side: 1 },
  ];
}

function buildScooter(soup, region, lod, o = {}) {
  const seg = lod ? 5 : 9, n = lod ? 9 : 18;
  // floor, leg shield and the panel behind it
  soup.loftZ([[-0.44, 0.285, 0.12, 0.035], [-0.3, 0.27, 0.185, 0.042], [0.08, 0.27, 0.185, 0.045], [0.2, 0.34, 0.15, 0.08]], P.paint, n, 0.5);
  soup.rbox(-0.14, 0.14, 0.305, 0.325, -0.36, 0.08, 0.02, P.rubber);
  soup.stack([[[0, 0.28, -0.42], 0.12, 0.05], [[0, 0.4, -0.46], 0.2, 0.062], [[0, 0.6, -0.49], 0.23, 0.072], [[0, 0.8, -0.505], 0.2, 0.07], [[0, 0.95, -0.49], 0.12, 0.056], [[0, 1.0, -0.48], 0.07, 0.045]], P.paint, n);
  soup.stack([[[0, 0.32, -0.385], 0.11, 0.028], [[0, 0.6, -0.425], 0.175, 0.03], [[0, 0.86, -0.445], 0.12, 0.028]], P.matte, lod ? 8 : 12);
  if (!lod) for (let i = 0; i < 4; i++) soup.box(0.1 - i * 0.012, 0.012, 0.012, 0, 0.5 + i * 0.045, -0.567 - i * 0.002, P.chrome);
  soup.guard(-0.62, 0.23, 0.285, 0.12, 0.85, 0.075, P.paint, lod ? 6 : 12);
  for (const side of [1, -1]) soup.tube([[0.075 * side, 0.23, -0.62], [0.05 * side, 0.52, -0.54]], 0.022, P.steel, seg);
  soup.tube([[0, 0.5, -0.545], [0, 1.0, -0.47]], 0.032, P.gloss, seg);
  // handlebar cowl with the lamp
  soup.loftZ([[-0.575, 1.035, 0.065, 0.045], [-0.52, 1.05, 0.14, 0.072], [-0.43, 1.05, 0.15, 0.062], [-0.385, 1.045, 0.08, 0.035]], P.paint, n);
  soup.ball([0, 1.035, -0.565], 0.062, 0.05, 0.028, P.head, lod ? 8 : 14, lod ? 4 : 8);
  for (const side of [1, -1]) {
    soup.tube([[0.1 * side, 1.045, -0.45], [0.3 * side, 1.062, -0.4]], 0.016, P.chrome, seg);
    soup.tube([[0.26 * side, 1.058, -0.41], [0.35 * side, 1.062, -0.385]], 0.024, P.rubber, seg);
    if (!lod) {
      soup.tube([[0.2 * side, 1.07, -0.43], [0.3 * side, 1.2, -0.47]], 0.006, P.chrome, 4);
      soup.ball([0.312 * side, 1.215, -0.472], 0.055, 0.036, 0.02, P.gloss, 10, 6);
    }
    soup.ball([0.15 * side, 0.9, -0.555], 0.028, 0.02, 0.02, side > 0 ? P.indR : P.indL, 6, 4);
    soup.ball([0.14 * side, 0.6, 0.86], 0.028, 0.022, 0.024, side > 0 ? P.indR : P.indL, 6, 4);
  }
  // rounded body over the engine, seat, carrier
  soup.loftZ([[0.13, 0.43, 0.12, 0.13], [0.24, 0.5, 0.19, 0.2], [0.44, 0.53, 0.215, 0.19], [0.64, 0.545, 0.19, 0.165], [0.8, 0.575, 0.135, 0.12], [0.9, 0.6, 0.05, 0.05]], P.paint, lod ? 10 : 20, 0.72);
  if (!lod) for (const side of [1, -1]) soup.tube([[0.214 * side, 0.54, 0.25], [0.222 * side, 0.56, 0.48], [0.18 * side, 0.6, 0.76]], 0.009, P.chrome, 5);
  soup.loftZ([[0.13, 0.715, 0.075, 0.025], [0.24, 0.73, 0.13, 0.042], [0.5, 0.74, 0.138, 0.046], [0.7, 0.74, 0.11, 0.035], [0.76, 0.735, 0.05, 0.018]], P.matte, lod ? 8 : 14, 0.75);
  soup.tube([[0.11, 0.73, 0.68], [0.12, 0.75, 0.86], [-0.12, 0.75, 0.86], [-0.11, 0.73, 0.68]], 0.012, P.chrome, seg, false);
  soup.loftZ([[0.22, 0.27, 0.075, 0.07], [0.4, 0.27, 0.12, 0.1], [0.6, 0.26, 0.1, 0.085]], P.matte, lod ? 8 : 12, 0.8);
  soup.tube([[0.13, 0.28, 0.4], [0.16, 0.3, 0.62], [0.17, 0.33, 0.82]], [0.03, 0.045, 0.042], P.steel, lod ? 6 : 10);
  soup.ball([0, 0.665, 0.875], 0.062, 0.034, 0.028, P.tail, 10, 6);
  bikePlate(soup, region, 0.51, 0.915, 0.22);
  soup.guard(0.56, 0.23, 0.29, 0.45, 0.85, 0.07, P.matte, lod ? 4 : 8);
  standLeg(soup, [-0.09, 0.26, 0.12], [-0.23, 0.005, 0.18]);

  // riders
  soup.driver = 0.0001;
  const fwd = o.pillion ? -0.11 : o.load ? -0.04 : 0;
  person(soup, { hip: [0, 0.855, 0.37 + fwd], neck: [0, 1.345, 0.25 + fwd], elbow: [0.275, 1.075, 0.08 + fwd], hand: [0.3, 1.066, -0.345], knee: [0.14, 0.835, -0.07 + fwd], ankle: [0.13, 0.43, -0.17 + fwd] },
    { helmet: o.hat ? 'cone' : o.cap ? null : 'open', mask: o.mask, shades: !o.mask, top: o.top, pants: o.pants }, lod);
  if (o.cap) soup.ball([0, 1.575, 0.19 + fwd], 0.098, 0.066, 0.108, P.white, lod ? 8 : 12, 5, PI * 0.55);
  if (o.umbrella) umbrella(soup, 1.97, -0.1, lod);
  if (o.pillion) {
    person(soup, { hip: [0, 0.87, 0.64], neck: [0, 1.36, 0.57], elbow: [0.24, 1.08, 0.54], hand: [0.14, 0.99, 0.37], knee: [0.215, 0.86, 0.28], ankle: [0.18, 0.43, 0.3] },
      { helmet: 'open', mask: o.mask, hair: 'long', top: P.cloth2 }, lod);
  }
  soup.driver = 0;
  if (o.load) {
    if (!lod) soup.tube([[0.11, 0.74, 0.7], [0.11, 0.79, 0.9], [-0.11, 0.79, 0.9], [-0.11, 0.74, 0.7]], 0.012, P.chrome, seg, false);
    bikeLoad(soup, o.load, [0.79, 0.86], lod);
  }
  return [
    { kind: 'moto', x: 0, y: 0.23, z: -0.62, r: 0.23, w: 0.12, side: 1 },
    { kind: 'moto', x: 0, y: 0.23, z: 0.56, r: 0.23, w: 0.14, side: 1 },
  ];
}

// pedalling: hip fixed, crank turning, knee solved from the two bone lengths
export const BIKE = { hipY: 0.93, hipZ: 0.17, crankY: 0.3, crankZ: 0.05, crank: 0.165, thigh: 0.43, shin: 0.43 };
function bikePose(id, phase) {
  const left = id > 4;
  const a = phase + (left ? PI : 0);
  const pedal = [BIKE.crankY + BIKE.crank * sin(a), BIKE.crankZ - BIKE.crank * cos(a)];
  const hip = [BIKE.hipY, BIKE.hipZ];
  const ankle = [pedal[0] + 0.085, pedal[1] + 0.045];
  const d = [ankle[0] - hip[0], ankle[1] - hip[1]];
  const len = min(Math.hypot(d[0], d[1]), BIKE.thigh + BIKE.shin - 0.001);
  const u = [d[0] / Math.hypot(d[0], d[1]), d[1] / Math.hypot(d[0], d[1])];
  const along = (BIKE.thigh ** 2 - BIKE.shin ** 2 + len * len) / (2 * len);
  const h = sqrt(max(0, BIKE.thigh ** 2 - along * along));
  let n = [-u[1], u[0]];
  if (n[1] > 0) n = [-n[0], -n[1]];
  const knee = [hip[0] + u[0] * along + n[0] * h, hip[1] + u[1] * along + n[1] * h];
  const part = ((id - 1) % 4) + 1;
  if (part === 1) return [hip, knee];
  if (part === 2) return [knee, ankle];
  if (part === 3) return [ankle, [ankle[0] - 0.045, ankle[1] - 0.14]];
  return [[BIKE.crankY, BIKE.crankZ], pedal];
}

// a limb segment whose ends follow bikePose(); stored in its own local frame as well
function limbSegment(soup, id, x, r0, r1, part, segs) {
  const [A, B] = bikePose(id, 0.6);
  const dy = B[0] - A[0], dz = B[1] - A[1], l = Math.hypot(dy, dz) || 1;
  const ay = dy / l, az = dz / l, py = -az, pz = ay;
  const rings = [[-0.02, r0 * 0.6], [0.06, r0], [0.5, (r0 + r1) / 2 * 1.04], [0.94, r1], [1.02, r1 * 0.6]];
  const vert = (t, r, j) => {
    const a = (j / segs) * PI * 2;
    const lx = cos(a) * r, lp = sin(a) * r;
    return { p: [x + lx, A[0] + ay * l * t + py * lp, A[1] + az * l * t + pz * lp], limb: [id, lx, lp, t] };
  };
  for (let i = 0; i < rings.length - 1; i++) {
    for (let j = 0; j < segs; j++) {
      const a = vert(rings[i][0], rings[i][1], j), b = vert(rings[i][0], rings[i][1], j + 1);
      const c = vert(rings[i + 1][0], rings[i + 1][1], j + 1), d = vert(rings[i + 1][0], rings[i + 1][1], j);
      const axis = [x, A[0] + ay * l * (rings[i][0] + rings[i + 1][0]) / 2, A[1] + az * l * (rings[i][0] + rings[i + 1][0]) / 2];
      const out = sub(lerp3(a.p, c.p, 0.5), axis);
      const q = dot(cross(sub(c.p, a.p), sub(d.p, b.p)), out) >= 0 ? [a, b, c, d] : [a, d, c, b];
      for (const [u, v, w] of [[0, 1, 2], [0, 2, 3]]) soup.tri(q[u].p, q[v].p, q[w].p, part, [q[u].limb, q[v].limb, q[w].limb]);
    }
  }
}

function buildBicycle(soup, region, lod) {
  const seg = lod ? 3 : 6;
  const bb = [0, 0.3, 0.05], seat = [0, 0.82, 0.2], headT = [0, 0.86, -0.34], headB = [0, 0.68, -0.38], rear = [0, 0.34, 0.54];
  const t = 0.018;
  soup.tube([bb, seat], t, P.paint, seg, false);
  soup.tube([seat, headT], t, P.paint, seg, false);
  soup.tube([bb, headB], t * 1.1, P.paint, seg, false);
  soup.tube([headT, headB], t * 1.3, P.paint, seg);
  for (const s of [-1, 1]) {
    soup.tube([[0.03 * s, 0.34, 0.54], [0.02 * s, 0.3, 0.05]], 0.01, P.paint, seg, false);
    soup.tube([[0.03 * s, 0.34, 0.54], [0.012 * s, 0.8, 0.2]], 0.01, P.paint, seg, false);
    soup.tube([headB, [0.035 * s, 0.5, -0.45], [0.04 * s, 0.34, -0.54]], 0.012, P.paint, seg, false);
    soup.tube([[0, 1.0, -0.36], [0.2 * s, 1.0, -0.34], [0.23 * s, 0.98, -0.42]], 0.012, P.matte, seg);
  }
  soup.tube([headT, [0, 1.0, -0.36]], 0.014, P.matte, seg, false);
  soup.tube([seat, [0, 0.9, 0.22]], 0.012, P.chrome, seg, false);
  soup.rbox(-0.06, 0.06, 0.89, 0.925, 0.12, 0.34, 0.02, P.matte);
  soup.geo(new THREE.CylinderGeometry(0.085, 0.085, 0.012, lod ? 8 : 16).rotateZ(PI / 2).translate(0.045, bb[1], bb[2]), P.matte);
  soup.box(0.04, 0.05, 0.03, 0, 0.62, 0.42, P.tail);
  soup.box(0.04, 0.05, 0.04, 0, 0.9, -0.42, P.head);
  if (!lod) soup.tube([rear, [0, 0.36, 0.54]], 0.02, P.chrome, seg);
  // rider
  soup.driver = 0.0001;
  const hip = [0, BIKE.hipY + 0.02, BIKE.hipZ], chest = [0, 1.36, -0.12];
  torso(soup, hip, chest, lod);
  soup.tube([[0, 1.36, -0.12], [0, 1.46, -0.18]], 0.052, P.skin, 8, false);
  face(soup, 0, 1.52, -0.215, lod);
  // cycling helmet with its vents, and glasses
  soup.ball([0, 1.56, -0.2], 0.108, 0.092, 0.138, P.helmet, lod ? 10 : 18, lod ? 5 : 8, PI * 0.54);
  if (!lod) {
    for (const x of [-0.045, 0, 0.045]) soup.box(0.016, 0.01, 0.13, x, 1.56 + 0.084 - abs(x) * 0.18, -0.205, P.matte);
    soup.box(0.13, 0.026, 0.01, 0, 1.527, -0.311, P.pane);
  }
  for (const s of [-1, 1]) {
    soup.ball([0.165 * s, 1.325, -0.09], 0.064, 0.06, 0.066, P.cloth, lod ? 6 : 10, lod ? 4 : 7);
    limb(soup, [0.18 * s, 1.32, -0.095], [0.225 * s, 1.14, -0.2], [0.212 * s, 1.022, -0.37], [0.056, 0.038, 0.027], P.cloth, lod);
    glove(soup, [0.212 * s, 1.005, -0.39], lod, P.skin);
  }
  const n = lod ? 5 : 7;
  for (const [s, o] of [[1, 0], [-1, 4]]) {
    limbSegment(soup, o + 1, s * 0.105, 0.095, 0.064, P.denim, n);
    limbSegment(soup, o + 2, s * 0.115, 0.064, 0.042, P.skin, n);
    limbSegment(soup, o + 3, s * 0.12, 0.045, 0.036, P.matte, n);
    limbSegment(soup, o + 4, s * 0.07, 0.014, 0.014, P.matte, 4);
  }
  soup.driver = 0;
  return [
    { kind: 'bicycle', x: 0, y: 0.34, z: -0.54, r: 0.34, w: 0.035, side: 1 },
    { kind: 'bicycle', x: 0, y: 0.34, z: 0.54, r: 0.34, w: 0.035, side: 1 },
  ];
}

/* ================================ coach skin (double deckers and trams) ================================ */
// A rounded box of sheet metal with real window openings. Each face is a grid over (u, y): u is z on
// the sides and x on the ends. Windows have rounded corners, a rubber seal, and glass set back in it.
// o: { half, zf, zr, rc (plan corner), y0, y1 (wall), dome (roof edge radius), crown, tumble: [y, amount],
//      arches: [[z, wheelRadius, R]], windows: [{ f: 'R'|'L'|'F'|'B', a, b, lo, hi, r, part }],
//      paint: (face, u, y) => part, cuts: [y...] }
function coachSkin(soup, o, lod) {
  const { half, zf, zr, rc, y0, y1, dome, crown = 0.05 } = o;
  const [ty, tk] = o.tumble ?? [y1, 0];
  const W = (y) => half - (tk && y > ty ? tk * ((y - ty) / (y1 - ty)) ** 2 : 0);
  const arches = o.arches || [];
  const lift = (z, y) => {
    for (const [zw, r, R] of arches) if (abs(z - zw) < R) y = max(y, r + sqrt(R * R - (z - zw) ** 2));
    return y;
  };
  const bulge = o.bulge ?? 0.06;
  // position on face f at (u, y), pushed `inset` towards the inside
  const at = (f, u, y, inset = 0) => {
    const w = W(y);
    if (f === 'R' || f === 'L') { const s = f === 'R' ? 1 : -1; return [s * (w - inset), lift(u, y), u]; }
    const s = f === 'F' ? -1 : 1, z = f === 'F' ? zf : zr, k = clamp01(abs(u) / (half - rc));
    return [u, y, z + s * (bulge * (1 - k * k) - inset)];
  };
  const out = { R: [1, 0, 0], L: [-1, 0, 0], F: [0, 0, -1], B: [0, 0, 1] };
  const tri = (a, b, c, part, towards, uv) => {
    if (dot(cross(sub(b, a), sub(c, a)), towards) >= 0) soup.tri(a, b, c, part, null, uv);
    else soup.tri(a, c, b, part, null, uv && [uv[0], uv[2], uv[1]]);
  };
  const span = { R: [zf + rc, zr - rc], L: [zf + rc, zr - rc], F: [-(half - rc), half - rc], B: [-(half - rc), half - rc] };
  const nArc = lod ? 2 : 3;

  for (const f of ['R', 'L', 'F', 'B']) {
    const [ua, ub] = span[f];
    const wins = o.windows.filter((w) => w.f === f);
    const us = [ua, ub], ys = [y0, y1, ...(o.cuts || [])];
    for (const w of wins) {
      const r = w.r ?? 0.1;
      us.push(w.a, w.b, w.a + r, w.b - r);
      ys.push(w.lo, w.hi, w.lo + r, w.hi - r);
    }
    const sideFace = f === 'R' || f === 'L';
    if (!sideFace) for (let u = ua + 0.3; u < ub; u += lod ? 0.7 : 0.36) us.push(u);
    for (let y = ty + 0.3; y < y1; y += lod ? 1.4 : 0.4) ys.push(y);
    if (f === 'R' || f === 'L') {
      for (const [zw, r, R] of arches) {
        const m = lod ? 4 : 8;
        for (let i = 0; i <= m; i++) us.push(zw - R * cos((i / m) * PI));
        us.push(zw - R - 0.001, zw + R + 0.001);
        ys.push(r, r + R, r + R * 0.7);
      }
    }
    const tidy = (list, lo, hi) => list.filter((v) => v >= lo - 1e-6 && v <= hi + 1e-6).sort((a, b) => a - b).filter((v, i, l) => !i || v - l[i - 1] > 0.004);
    const U = tidy(us, ua, ub), Y = tidy(ys, y0, y1);
    const nearArch = (a, b, v) => sideFace && arches.some(([zw, r, R]) => b > zw - R - 0.02 && a < zw + R + 0.02 && v < r + R);
    for (let j = 0; j < Y.length - 1; j++) {
      const v0 = Y[j], v1 = Y[j + 1], vm = (v0 + v1) / 2;
      const winAt = (um) => wins.find((w) => um > w.a && um < w.b && vm > w.lo && vm < w.hi);
      for (let i = 0; i < U.length - 1; i++) {
        const u0 = U[i];
        let u1 = U[i + 1];
        const um = (u0 + u1) / 2;
        const win = winAt(um);
        const skin = o.paint(f, um, vm);
        // run on over cells that are flat sheet of the same colour
        if (sideFace && !win && !nearArch(u0, u1, v0)) {
          while (i < U.length - 2 && !nearArch(U[i + 1], U[i + 2], v0) && !winAt((U[i + 1] + U[i + 2]) / 2) && o.paint(f, (U[i + 1] + U[i + 2]) / 2, vm) === skin) u1 = U[++i + 1];
        }
        const quad = (part, inset, uvs) => {
          const a = at(f, u0, v0, inset), b = at(f, u1, v0, inset), c = at(f, u1, v1, inset), d = at(f, u0, v1, inset);
          tri(a, b, c, part, out[f], uvs && [uvs[0], uvs[1], uvs[2]]);
          tri(a, c, d, part, out[f], uvs && [uvs[0], uvs[2], uvs[3]]);
        };
        if (!win) { quad(skin, 0); continue; }
        const r = win.r ?? 0.1, depth = lod ? 0 : win.depth ?? 0.025;
        const cu = um < win.a + r ? win.a + r : um > win.b - r ? win.b - r : null;
        const cv = vm < win.lo + r ? win.lo + r : vm > win.hi - r ? win.hi - r : null;
        if (cu === null || cv === null || r < 0.02) continue;
        // a rounded corner: paint outside the arc, glass inside it
        const su = um < cu ? -1 : 1, sv = vm < cv ? -1 : 1;
        for (let k = 0; k < nArc; k++) {
          const g0 = (k / nArc) * PI / 2, g1 = ((k + 1) / nArc) * PI / 2;
          const p = (g) => [cu + su * r * cos(g), cv + sv * r * sin(g)];
          const [a, b] = [p(g0), p(g1)];
          tri(at(f, cu + su * r, cv + sv * r), at(f, ...a), at(f, ...b), skin, out[f]);
        }
      }
    }
    for (const w of wins) {
      const r = w.r ?? 0.1, depth = lod ? 0 : w.depth ?? 0.025;
      const rows = [];
      const nr = r < 0.02 ? 0 : nArc;
      for (let k = 0; k <= nr; k++) { const g = nr ? (k / nr) * PI / 2 : PI / 2; rows.push([w.lo + r - r * cos(g), r - r * sin(g)]); }
      for (let y = max(w.lo + r, ty) + 0.3; y < w.hi - r - 0.05; y += 0.4) rows.push([y, 0]);
      for (let k = nr; k >= 0; k--) { const g = nr ? (k / nr) * PI / 2 : PI / 2; rows.push([w.hi - r + r * cos(g), r - r * sin(g)]); }
      const nx = f === 'R' || f === 'L' ? 1 : lod ? 2 : 4;
      for (let j = 0; j < rows.length - 1; j++) {
        const [v0, i0] = rows[j], [v1, i1] = rows[j + 1];
        if (v1 - v0 < 1e-4) continue;
        for (let i = 0; i < nx; i++) {
          const p = (t, v, inset) => at(f, mix(w.a + inset, w.b - inset, t), v, depth);
          const a = p(i / nx, v0, i0), b = p((i + 1) / nx, v0, i0), c = p((i + 1) / nx, v1, i1), d = p(i / nx, v1, i1);
          tri(a, b, c, w.part ?? P.glass, out[f]);
          tri(a, c, d, w.part ?? P.glass, out[f]);
        }
      }
    }
    // the seals: a rubber reveal from the sheet down to the glass, and a lip round the opening
    for (const w of wins) {
      if (w.seal === false || lod) continue;
      const r = w.r ?? 0.1, depth = w.depth ?? 0.025, nArc = 2;
      const loop = [];
      for (const [cu, cv, g0] of [[w.b - r, w.hi - r, 0], [w.a + r, w.hi - r, PI / 2], [w.a + r, w.lo + r, PI], [w.b - r, w.lo + r, PI * 1.5]]) {
        for (let k = 0; k <= nArc; k++) {
          const g = g0 + (k / nArc) * PI / 2;
          loop.push([cu + r * cos(g), cv + r * sin(g)]);
        }
      }
      const mid = [(w.a + w.b) / 2, (w.lo + w.hi) / 2];
      for (let k = 0; k < loop.length; k++) {
        const [a0, a1] = [loop[k], loop[(k + 1) % loop.length]];
        const steps = f === 'R' || f === 'L' ? 1 : max(1, Math.ceil(abs(a1[0] - a0[0]) / (lod ? 1 : 0.36)));
        for (let q = 0; q < steps; q++) {
          const a = [mix(a0[0], a1[0], q / steps), mix(a0[1], a1[1], q / steps)];
          const b = [mix(a0[0], a1[0], (q + 1) / steps), mix(a0[1], a1[1], (q + 1) / steps)];
          const grow = (p, d) => [p[0] + Math.sign(p[0] - mid[0]) * d, p[1] + Math.sign(p[1] - mid[1]) * d];
          const inward = (p) => sub(at(f, ...mid), at(f, ...p));
          soup.face(at(f, ...a), at(f, ...b), at(f, ...b, depth), at(f, ...a, depth), P.matte, inward(a));
          soup.face(at(f, ...grow(a, 0.022), -0.006), at(f, ...grow(b, 0.022), -0.006), at(f, ...b, -0.006), at(f, ...a, -0.006), w.lip ?? P.matte, out[f]);
        }
      }
    }
  }

  // corners of the plan, then the domed roof and the underside
  const corner = [[1, -1, half - rc, zf + rc, 0], [1, 1, half - rc, zr - rc, 1], [-1, 1, -(half - rc), zr - rc, 2], [-1, -1, -(half - rc), zf + rc, 3]];
  const nC = lod ? 3 : 8;
  const cornerPt = (c, g, y, inset) => {
    const [sx, sz, cx, cz] = c, r = rc - inset, w = W(y) - half;
    return [cx + sx * (cos(g) * (r + w)), lift(cz, y), cz + sz * sin(g) * r];
  };
  const ys = [y0, ...(o.cuts || []), y1].filter((v, i, l) => !i || v - l[i - 1] > 0.004);
  for (const c of corner) {
    for (let j = 0; j < ys.length - 1; j++) {
      for (let k = 0; k < nC; k++) {
        const g0 = (k / nC) * PI / 2, g1 = ((k + 1) / nC) * PI / 2, gm = (g0 + g1) / 2;
        const part = o.paint(c[1] < 0 ? 'F' : 'B', c[0] * half, (ys[j] + ys[j + 1]) / 2);
        soup.face(cornerPt(c, g0, ys[j], 0), cornerPt(c, g1, ys[j], 0), cornerPt(c, g1, ys[j + 1], 0), cornerPt(c, g0, ys[j + 1], 0), part, [c[0] * cos(gm), 0, c[1] * sin(gm)]);
      }
    }
  }
  // one closed outline of the plan at a given inset and height
  const outline = (inset, y) => {
    const pts = [], nS = lod ? 3 : 10, nE = lod ? 3 : 6;
    const along = (f, from, to, n) => { for (let i = 0; i < n; i++) { const u = mix(from, to, i / n); const p = at(f, u, y, inset); if (f === 'R' || f === 'L') p[1] = y; pts.push(p); } };
    const arc = (c, from, to) => { for (let k = 0; k < nC; k++) { const p = cornerPt(c, mix(from, to, k / nC), y, inset); p[1] = y; pts.push(p); } };
    along('R', zf + rc, zr - rc, nS);
    arc(corner[1], 0, PI / 2);
    along('B', half - rc, -(half - rc), nE);
    arc(corner[2], PI / 2, 0);
    along('L', zr - rc, zf + rc, nS);
    arc(corner[3], 0, PI / 2);
    along('F', -(half - rc), half - rc, nE);
    arc(corner[0], PI / 2, 0);
    return pts;
  };
  const nD = lod ? 2 : 4;
  let prev = outline(0, y1);
  for (let k = 1; k <= nD; k++) {
    const g = (k / nD) * PI / 2;
    const next = outline(dome * (1 - cos(g)), y1 + dome * sin(g));
    for (let i = 0; i < prev.length; i++) {
      const j = (i + 1) % prev.length;
      const towards = [prev[i][0] * 0.6, 1, (prev[i][2] - (zf + zr) / 2) * 0.2];
      soup.face(prev[i], prev[j], next[j], next[i], o.roof ?? P.paint, towards);
    }
    prev = next;
  }
  const top = [0, y1 + dome + crown, (zf + zr) / 2];
  const ring = prev.map((p) => [p[0] * 0.55, y1 + dome + crown * 0.7, mix(top[2], p[2], 0.82)]);
  for (let i = 0; i < prev.length; i++) {
    const j = (i + 1) % prev.length;
    soup.face(prev[i], prev[j], ring[j], ring[i], o.roof ?? P.paint, [0, 1, 0]);
    tri(ring[i], ring[j], top, o.roof ?? P.paint, [0, 1, 0]);
  }
  // rolled lower edge and floor pan
  const low = outline(0, y0 + 0.001), under = outline(0.07, y0 - 0.07);
  for (let i = 0; i < low.length; i++) {
    const j = (i + 1) % low.length;
    const arch = arches.some(([zw, , R]) => abs(low[i][2] - zw) < R + 0.05 && abs(low[i][0]) > half - 0.1);
    if (!arch) soup.face(low[i], low[j], under[j], under[i], P.matte, [low[i][0], -0.5, (low[i][2] - (zf + zr) / 2) * 0.2]);
  }
  soup.face([-half + 0.1, y0 - 0.06, zf + 0.2], [half - 0.1, y0 - 0.06, zf + 0.2], [half - 0.1, y0 - 0.06, zr - 0.2], [-half + 0.1, y0 - 0.06, zr - 0.2], P.matte, [0, -1, 0]);
  return { at, W };
}

// seated passenger, simplified: enough of a person to read through a window
function sitter(soup, x, y, z, k, lod) {
  const top = [P.cloth, P.cloth2, P.navy, P.cream, P.red, P.cloth2][k % 6];
  soup.stack([[[x, y + 0.02, z + 0.02], 0.155, 0.11], [[x, y + 0.42, z + 0.02], 0.2, 0.105], [[x, y + 0.51, z + 0.02], 0.065, 0.055]], top, lod ? 5 : 7);
  soup.ball([x, y + 0.63, z], 0.085, 0.108, 0.095, P.skin, lod ? 5 : 7, 4);
  soup.ball([x, y + 0.66, z + 0.022], 0.096, k % 3 ? 0.096 : 0.13, 0.105, k % 7 === 3 ? P.helmet : P.hair, lod ? 5 : 7, 3, PI * 0.58);
}
// rows of two-and-two seats with some of them taken
function saloonSeats(soup, { floor, from, to, x, step = 0.82, seed = 1, lod, skip = () => false, facing = 1 }) {
  let k = seed;
  for (let z = from; z <= to; z += step) {
    for (const side of x) {
      k = (k * 31 + 7) % 101;
      if (skip(side, z)) continue;
      // only the backs show above the window sills
      const zb = z + 0.18 * facing;
      soup.box(0.37, 0.58, 0.07, side, floor + 0.68, zb, P.navy);
      if (!lod) soup.box(0.22, 0.035, 0.05, side, floor + 0.99, zb, P.yellow);
      if (k % 9 < (lod ? 1 : 3)) sitter(soup, side, floor + 0.4, z - 0.03, k, lod);
    }
  }
}
// a front mirror on a curved arm
function coachMirror(soup, x, y, z, side, lod) {
  soup.tube([[(x - 0.1) * side, y + 0.62, z + 0.3], [x * side, y + 0.6, z - 0.12], [(x + 0.1) * side, y + 0.34, z - 0.3], [(x + 0.12) * side, y + 0.14, z - 0.32]], 0.022, P.matte, lod ? 4 : 6, false);
  soup.rbox((x + 0.12) * side - 0.085, (x + 0.12) * side + 0.085, y - 0.24, y + 0.18, z - 0.38, z - 0.26, 0.045, P.matte);
  soup.face([(x + 0.12) * side - 0.065, y - 0.21, z - 0.255], [(x + 0.12) * side + 0.065, y - 0.21, z - 0.255], [(x + 0.12) * side + 0.065, y + 0.15, z - 0.255], [(x + 0.12) * side - 0.065, y + 0.15, z - 0.255], P.chrome, [0, 0, 1]);
}
// round lamp in a chrome bezel, facing dir
function roundLamp(soup, x, y, z, r, part, dir, lod) {
  soup.geo(new THREE.SphereGeometry(r, lod ? 8 : 14, lod ? 4 : 7, 0, PI * 2, 0, PI / 2).scale(1, 0.45, 1).rotateX(dir < 0 ? -PI / 2 : PI / 2).translate(x, y, z), part);
  if (!lod) soup.geo(new THREE.TorusGeometry(r, r * 0.16, 4, 12).translate(x, y, z), P.chrome);
}
// a flat picture from the atlas, seen from dir along z
function sign(soup, w, y0, y1, z, dir, part, name) {
  const [u0, v0, u1, v1] = cell(name);
  const a = dir < 0 ? w : -w;
  soup.face([a, y0, z], [-a, y0, z], [-a, y1, z], [a, y1, z], part, [0, 0, dir], [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]);
}

/* ---------- the double decker ---------- */
function buildDecker(soup, region, lod, far) {
  const half = 1.25, zf = -5.45, zr = 5.45, rc = 0.34, y0 = 0.42, y1 = 4.14, dome = 0.24;
  const kerb = region.left ? -1 : 1, K = kerb > 0 ? 'R' : 'L', O = kerb > 0 ? 'L' : 'R';
  const arches = [[-3.3, 0.5, 0.6], [2.85, 0.5, 0.6]];
  const windows = [];
  const glassPart = far ? P.pane : P.glass;
  const win = (f, a, b, lo, hi, r = 0.11, part = glassPart) => windows.push({ f, a, b, lo, hi, r, part, seal: !far });
  // upper deck: a ribbon of windows all round
  for (const f of ['R', 'L']) for (let i = 0; i < 8; i++) win(f, -4.98 + i * 1.255, -4.98 + i * 1.255 + 1.15, 2.86, 3.8);
  for (const f of ['F', 'B']) {
    if (f === 'F') { win(f, -0.91, -0.025, 2.86, 3.82, 0.13); win(f, 0.025, 0.91, 2.86, 3.82, 0.13); } else win(f, -0.86, 0.86, 2.9, 3.74, 0.16);
  }
  // lower deck: doors on the kerb side, windows between them
  const doors = [[-5.02, -3.95], [-0.2, 1.3]];
  for (const [a, b] of doors) { const m = (a + b) / 2; win(K, a, m - 0.012, 0.47, 2.22, 0.07); win(K, m + 0.012, b, 0.47, 2.22, 0.07); }
  for (const [a, b] of [[-3.83, -2.7], [-2.58, -1.45], [-1.33, -0.32], [1.42, 2.55], [2.67, 3.8], [3.92, 5.0]]) win(K, a, b, 1.3, 2.2);
  for (let i = 0; i < 8; i++) win(O, -5.02 + i * 1.255, -5.02 + i * 1.255 + 1.15, i ? 1.3 : 1.15, 2.2);
  win('F', -0.91, 0.91, 1.08, 2.3, 0.14);
  win('F', -0.66, 0.66, 2.47, 2.73, 0.05, P.matte); // destination box
  win('B', -0.82, 0.82, 1.62, 2.14, 0.12);
  win('B', -0.3, 0.3, 2.47, 2.73, 0.05, P.matte);
  soup.side = { zf, zr, h: y1 + dome + 0.08 };
  soup.occlude = (x, y, z) => 0.66 + 0.34 * smooth(0.3, 0.95, y);
  coachSkin(soup, {
    half, zf, zr, rc, y0, y1, dome, crown: 0.07, tumble: [2.8, 0.035], arches: far ? [] : arches, windows, cuts: [0.62, 2.4, 2.62], bulge: 0.07,
    paint: (f, u, y) => (y > 2.4 && y < 2.62 ? P.paint2 : y < 0.62 ? P.matte : P.paint),
  }, lod);
  soup.side = null;
  for (const [zw, r, R] of far ? [] : arches) {
    for (const side of [1, -1]) {
      // dark wheel well and a moulded arch trim
      const n = lod ? 5 : 12;
      for (let i = 0; i < n; i++) {
        const g0 = (i / n) * PI, g1 = ((i + 1) / n) * PI;
        const p = (g, rr, x) => [x * side, r + rr * sin(g), zw - rr * cos(g)];
        soup.face(p(g0, R, half + 0.012), p(g1, R, half + 0.012), p(g1, R + 0.07, half + 0.006), p(g0, R + 0.07, half + 0.006), P.matte, [side, 0, 0]);
        soup.face(p(g0, R, half + 0.012), p(g1, R, half + 0.012), p(g1, R - 0.01, half - 0.42), p(g0, R - 0.01, half - 0.42), P.matte, [0, -sin((g0 + g1) / 2), cos((g0 + g1) / 2)]);
        soup.face([(half - 0.42) * side, r * 0.4, zw - R * cos(g0)], p(g0, R, half - 0.42), p(g1, R, half - 0.42), [(half - 0.42) * side, r * 0.4, zw - R * cos(g1)], P.matte, [side, 0, 0]);
      }
    }
  }
  if (far) {
    for (const s of [-1, 1]) {
      soup.box(0.22, 0.16, 0.04, 0.78 * s, 0.84, zf - 0.03, P.head);
      soup.box(0.14, 0.4, 0.04, 0.96 * s, 0.98, zr + 0.02, P.tail);
    }
    soup.occlude = null;
    return;
  }
  // lamps, bumpers, plates, the lit destination
  for (const s of [-1, 1]) {
    roundLamp(soup, 0.82 * s, 0.84, zf - 0.02, 0.11, P.head, -1, lod);
    roundLamp(soup, 0.56 * s, 0.82, zf - 0.045, 0.072, P.head, -1, lod);
    roundLamp(soup, 1.02 * s, 0.84, zf + 0.04, 0.052, s > 0 ? P.indR : P.indL, -1, lod);
    for (const [y, part] of [[1.14, P.tail], [0.98, s > 0 ? P.indR : P.indL], [0.82, P.tail]]) roundLamp(soup, 0.96 * s, y, zr + 0.012 + (y === 0.82 ? 0.004 : 0), 0.065, part, 1, lod);
    soup.box(0.02, 0.07, 0.05, (half + 0.006) * s, 0.96, -2.4, s > 0 ? P.indR : P.indL);
    if (!lod) for (const z of [-4.6, -1.0, 2.0, 5.0]) soup.box(0.012, 0.05, 0.09, (half + 0.004) * s, 0.72, z, P.orange);
    coachMirror(soup, 1.22, 2.1, zf + 0.28, s, lod);
  }
  soup.rbox(-half + 0.04, half - 0.04, 0.34, 0.6, zf - 0.11, zf + 0.22, 0.09, P.matte);
  soup.rbox(-half + 0.04, half - 0.04, 0.36, 0.62, zr - 0.22, zr + 0.09, 0.09, P.matte);
  const art = PLATE_ART[region.plate];
  const [pw, ph, plateName] = art?.car ?? [0.26, 0.11, 'plate_eu'];
  sign(soup, pw, 0.47 - ph / 2, 0.47 + ph / 2, zf - 0.116, -1, P.sticker, plateName);
  sign(soup, pw, 0.5 - ph / 2, 0.5 + ph / 2, zr + 0.096, 1, P.sticker, art?.rear?.[2] ?? plateName);
  const blind = `blind_${region.blind ?? 0}`;
  sign(soup, 0.6, 2.485, 2.715, zf - bulgeAt(0, 0.66, 0.07) + 0.012, -1, P.blind, blind);
  sign(soup, 0.26, 2.485, 2.715, zr + 0.07 - 0.012, 1, P.blind, 'blind_n');
  // louvres over the engine, chrome strips, wipers
  if (!lod) {
    for (let i = 0; i < 7; i++) soup.rbox(-0.72, 0.72, 0.74 + i * 0.09, 0.78 + i * 0.09, zr + 0.05, zr + 0.072, 0.008, P.matte);
    for (const s of [-1, 1]) {
      soup.tube([[0.5 * s, 1.14, zf - 0.075], [0.16 * s, 1.55, zf - 0.085]], 0.012, P.matte, 4, false);
      soup.tube([[0.34 * s, 1.34, zf - 0.09], [0.1 * s, 1.63, zf - 0.09]], 0.018, P.matte, 4, false);
      strake(soup, { sideX: () => half + 0.002 }, -2.62, 2.2, 0.99, 0.03, P.chrome, 0.004, 1);
    }
    soup.tube([[-0.7, 1.02, zf - 0.075], [0, 1.0, zf - 0.085], [0.7, 1.02, zf - 0.075]], 0.014, P.chrome, 5, false);
  }
  // roof hatches
  soup.rbox(-0.55, 0.55, y1 + dome + 0.03, y1 + dome + 0.11, -2.9, -1.7, 0.035, P.paint);
  soup.rbox(-0.55, 0.55, y1 + dome + 0.03, y1 + dome + 0.11, 1.9, 3.1, 0.035, P.paint);
  soup.occlude = null;
  // the two decks: floors, linings, lit ceilings, seats, passengers and the stair
  const inner = half - 0.07;
  for (const [y, part, dir] of [[0.52, P.interior, 1], [2.3, P.saloon, -1], [2.44, P.interior, 1], [4.08, P.saloon, -1]]) {
    soup.face([-inner, y, zf + 0.2], [inner, y, zf + 0.2], [inner, y, zr - 0.2], [-inner, y, zr - 0.2], part, [0, dir, 0]);
  }
  for (const s of [-1, 1]) {
    for (const [a, b] of s === kerb ? [[-3.9, -0.25], [1.35, 5.2]] : [[-5.2, 5.2]]) soup.face([inner * s, 0.52, a], [inner * s, 0.52, b], [inner * s, 1.27, b], [inner * s, 1.27, a], P.cream, [-s, 0, 0]);
    soup.face([inner * s, 2.44, -5.2], [inner * s, 2.44, 5.2], [inner * s, 2.83, 5.2], [inner * s, 2.83, -5.2], P.cream, [-s, 0, 0]);
  }
  saloonSeats(soup, { floor: 0.52, from: -2.6, to: 4.6, x: [-0.92, -0.52, 0.52, 0.92], seed: 5, lod, skip: (x, z) => x * kerb > 0 && z > -0.5 && z < 1.5 });
  saloonSeats(soup, { floor: 2.44, from: -4.55, to: 4.75, x: [-0.92, -0.52, 0.52, 0.92], seed: 17, lod, skip: (x, z) => x * kerb < 0 && z > 3.3 });
  // stair at the back, and the upright poles
  for (let i = 0; i < 7; i++) soup.box(0.62, 0.05, 0.27, -0.75 * kerb, 0.75 + i * 0.27, 3.5 + i * 0.22, P.matte);
  if (!lod) for (const [x, z] of [[0.3, -3.8], [-0.3, -1.6], [0.3, 0.2], [-0.3, 2.4], [0.3, 4.2]]) soup.tube([[x, 0.52, z], [x, 2.3, z]], 0.018, P.yellow, 5, false);
  soup.rbox(-inner, inner, 0.95, 1.12, zf + 0.12, zf + 0.5, 0.05, P.interior);
  soup.driver = 0.66;
  soup.geo(new THREE.TorusGeometry(0.22, 0.02, 6, 18).rotateX(-1.0).translate(-0.66, 1.3, zf + 0.6), P.matte);
  soup.rbox(-0.9, -0.42, 1.0, 1.78, zf + 1.18, zf + 1.3, 0.05, P.interior);
  person(soup, { hip: [-0.66, 1.0, zf + 1.02], neck: [-0.66, 1.53, zf + 1.06], elbow: [0.27, 1.27, zf + 0.82], hand: [0.17, 1.33, zf + 0.6], knee: [0.14, 1.02, zf + 0.62], ankle: [0.14, 0.6, zf + 0.5] },
    { top: P.white, pants: P.navy, hair: 'short', shoes: false }, 1);
  soup.driver = 0;
}
const bulgeAt = (u, k, b) => b * (1 - (u / k) ** 2);

/* ================================ local vehicles ================================ */
// Three wheelers, pedal carts, trams and the other vehicles particular to one place. Original
// shapes throughout; front is -z like everything else.

// a sheet stretched over a grid of points from fn(u across -1..1, v along 0..1), seen from both sides
function canvasSheet(soup, fn, nu, nv, part, lining = part, gap = 0.015) {
  for (let i = 0; i < nu; i++) {
    for (let j = 0; j < nv; j++) {
      const q = [fn((i / nu) * 2 - 1, j / nv), fn(((i + 1) / nu) * 2 - 1, j / nv), fn(((i + 1) / nu) * 2 - 1, (j + 1) / nv), fn((i / nu) * 2 - 1, (j + 1) / nv)];
      const mid = lerp3(q[0], q[2], 0.5);
      const out = norm([mid[0] * 0.8, 1, 0]);
      soup.face(...q, part, out);
      soup.face(...q.map((p) => add3(p, out, -gap)), lining, [-out[0], -out[1], -out[2]]);
    }
  }
}
// windscreen: a pane between two rails, in a tube frame
function screen(soup, x0, y0, z0, x1, y1, z1, lod, frame = P.gloss) {
  soup.face([-x0, y0, z0], [x0, y0, z0], [x1, y1, z1], [-x1, y1, z1], P.glass, [0, 0.2, -1]);
  soup.tube([[-x0, y0, z0], [-x1, y1, z1], [x1, y1, z1], [x0, y0, z0], [-x0, y0, z0]], 0.022, frame, lod ? 4 : 6, false);
  if (!lod) soup.tube([[x0 * 0.1, y0 + 0.02, z0 - 0.02], [-x0 * 0.55, mix(y0, y1, 0.55), mix(z0, z1, 0.55) - 0.022]], 0.008, P.matte, 4, false);
}
const sitting = (soup, x, floor, seat, z, look, lod, dir = -1) => person(soup, {
  hip: [x, seat, z], neck: [x, seat + 0.5, z - 0.05 * dir], elbow: [0.23, seat + 0.24, z + 0.1 * dir], hand: [0.11, seat + 0.12, z + 0.3 * dir],
  knee: [0.11, seat + 0.04, z + 0.4 * dir], ankle: [0.11, floor + 0.08, z + 0.46 * dir],
}, { hair: 'short', ...look }, lod);

// The auto rickshaw of India, and with o.tuktuk the longer, brighter one of Bangkok.
function buildAuto(soup, region, lod, o) {
  const tk = !!o.tuktuk, seg = lod ? 5 : 9, n = lod ? 8 : 18;
  const zRear = tk ? 1.45 : 1.18, axle = tk ? 0.86 : 0.72;
  // front wheel, forks and the rounded nose with its lamp
  soup.guard(-1.05, 0.25, 0.3, 0.12, 0.88, 0.085, P.paint, lod ? 6 : 12);
  for (const s of [1, -1]) soup.tube([[0.09 * s, 0.25, -1.05], [0.085 * s, 0.75, -0.92]], 0.022, P.chrome, seg);
  if (tk) {
    soup.loftZ([[-1.12, 0.82, 0.06, 0.07], [-1.04, 0.81, 0.14, 0.14], [-0.9, 0.78, 0.2, 0.19], [-0.7, 0.74, 0.3, 0.2], [-0.52, 0.72, 0.5, 0.23]], P.paint, n, 0.8);
    soup.tube([[0, 0.9, -1.09], [0, 1.02, -0.9], [0, 1.06, -0.62]], [0.012, 0.016, 0.012], P.chrome, 6);
  } else {
    panel(soup, (u, v) => {
      const w = mix(0.3, 0.6, v ** 0.6) * (1 - 0.06 * (1 - v));
      return [u * w, mix(1.02, 0.34, v), -0.93 + 0.34 * u * u - 0.03 * sin(v * PI)];
    }, lod ? 6 : 14, lod ? 2 : 5, P.paint);
    soup.tube([[-0.29, 1.025, -0.83], [-0.15, 1.035, -0.912], [0, 1.04, -0.93], [0.15, 1.035, -0.912], [0.29, 1.025, -0.83]], 0.03, P.paint, seg, false);
  }
  roundLamp(soup, 0, tk ? 0.83 : 0.8, tk ? -1.13 : -0.965, 0.085, P.head, -1, lod);
  for (const s of [-1, 1]) {
    soup.ball([0.3 * s, 0.82, tk ? -0.8 : -0.86], 0.035, 0.03, 0.03, s > 0 ? P.indR : P.indL, 7, 4);
    soup.tube([[0.02 * s, 1.0, -0.66], [0.2 * s, 1.07, -0.62], [0.33 * s, 1.06, -0.56]], 0.015, P.chrome, seg);
    soup.tube([[0.25 * s, 1.066, -0.595], [0.35 * s, 1.058, -0.55]], 0.024, P.rubber, seg);
    if (!lod) {
      soup.tube([[0.5 * s, 1.2, -0.74], [0.66 * s, 1.3, -0.78]], 0.009, P.matte, 4, false);
      soup.rbox(0.66 * s - 0.05, 0.66 * s + 0.05, 1.27, 1.42, -0.81, -0.775, 0.02, P.gloss);
    }
  }
  // floor and lower body, with rounded flanks over the back wheels
  soup.rbox(-0.56, 0.56, 0.3, 0.42, -0.72, zRear - 0.1, 0.05, P.matte);
  for (const s of [-1, 1]) {
    fender(soup, axle, 0.25, 0.6 * s * s, 0.2, P.paint, 0.02, 0.98, lod ? 4 : 9);
    soup.rbox(0.6 * s - 0.06, 0.6 * s + 0.06, 0.34, 0.95, axle + 0.3, zRear, 0.055, P.paint);
    soup.rbox(0.6 * s - 0.05, 0.6 * s + 0.05, 0.62, 0.95, axle - 0.36, axle + 0.34, 0.045, P.paint);
    soup.rbox(0.57 * s - 0.035, 0.57 * s + 0.035, 0.4, 0.72, -0.5, -0.05, 0.03, P.paint);
    if (!lod) soup.tube([[0.64 * s, 0.945, axle - 0.34], [0.64 * s, 0.955, zRear - 0.04]], 0.014, P.chrome, 5);
  }
  soup.rbox(-0.63, 0.63, 0.34, 1.05, zRear - 0.1, zRear, 0.07, P.paint);
  // the tail: lamps and plate
  for (const s of [-1, 1]) {
    roundLamp(soup, 0.47 * s, 0.66, zRear + 0.004, 0.055, P.tail, 1, lod);
    roundLamp(soup, 0.47 * s, 0.53, zRear + 0.004, 0.035, s > 0 ? P.indR : P.indL, 1, lod);
  }
  const art = PLATE_ART[region.plate]?.car ?? [0.24, 0.11, 'plate_eu'];
  sign(soup, 0.17, 0.55, 0.72, zRear + 0.008, 1, P.sticker, art[2]);
  // roof on its hoops
  const roofY = tk ? 1.82 : 1.72, zFront = -0.66;
  screen(soup, 0.5, 1.07, -0.78, 0.47, roofY - 0.05, -0.64, lod, tk ? P.chrome : P.gloss);
  for (const s of [-1, 1]) {
    for (const z of [0.12, zRear - 0.05]) soup.tube([[0.63 * s, z > 0.2 ? 1.0 : 0.42, z], [0.62 * s, roofY - 0.04, z]], tk ? 0.018 : 0.022, tk ? P.chrome : P.matte, seg, false);
    soup.tube([[0.52 * s, 0.4, -0.7], [0.5 * s, 1.07, -0.78]], 0.022, tk ? P.chrome : P.matte, seg, false);
    soup.tube([[0.62 * s, roofY - 0.06, zFront], [0.63 * s, roofY - 0.04, zRear - 0.02]], 0.016, tk ? P.chrome : P.matte, seg, false);
  }
  canvasSheet(soup, (u, v) => {
    const z = mix(zFront - 0.1, zRear + 0.04, v);
    const end = v > 0.88 && !tk ? -0.2 * ((v - 0.88) / 0.12) ** 2 : v < 0.07 ? -0.05 * ((0.07 - v) / 0.07) ** 2 : 0;
    return [u * (tk ? 0.71 : 0.66), roofY + (tk ? 0.12 : 0.15) * (1 - u * u) - abs(u) ** 6 * 0.1 + end, z];
  }, lod ? 6 : 12, lod ? 4 : 12, P.paint2, P.matte, 0.035);
  for (const s of [-1, 1]) soup.tube([[0.66 * s, roofY - 0.085, zFront - 0.08], [0.66 * s, roofY - 0.085, zRear]], 0.026, P.paint2, seg);
  if (tk) {
    // chrome luggage rail and the little coloured lights of the night
    for (const s of [-1, 1]) soup.tube([[0.56 * s, roofY + 0.06, -0.5], [0.57 * s, roofY + 0.2, -0.3], [0.57 * s, roofY + 0.2, 1.1], [0.56 * s, roofY + 0.06, 1.3]], 0.015, P.chrome, seg, false);
    if (!lod) for (let i = 0; i < 7; i++) soup.ball([-0.51 + i * 0.17, roofY - 0.075, zFront - 0.09], 0.024, 0.024, 0.024, i % 2 ? P.sign : P.tail, 7, 4);
  } else {
    // the canvas back with its window
    canvasSheet(soup, (u, v) => [u * 0.63, mix(roofY - 0.14, 1.04, v), zRear - 0.04 + 0.015 * sin(v * PI)], 4, 3, P.paint2, P.matte);
    soup.rbox(-0.28, 0.28, 1.25, 1.5, zRear - 0.025, zRear - 0.01, 0.006, P.pane);
  }
  // benches, driver and passengers
  soup.rbox(-0.3, 0.3, 0.62, 0.72, -0.35, -0.02, 0.04, P.matte);
  soup.rbox(-0.54, 0.54, 0.62, 0.74, axle - 0.22, axle + 0.18, 0.05, tk ? P.red : P.interior);
  soup.rbox(-0.54, 0.54, 0.74, 1.22, axle + 0.16, axle + 0.27, 0.05, tk ? P.red : P.interior);
  soup.driver = 0.0001;
  person(soup, { hip: [0, 0.76, -0.17], neck: [0, 1.27, -0.25], elbow: [0.27, 1.07, -0.33], hand: [0.3, 1.064, -0.545], knee: [0.17, 0.77, -0.55], ankle: [0.18, 0.46, -0.6] },
    { hair: 'short', top: P.khaki }, lod);
  soup.driver = 0;
  sitting(soup, -0.25, 0.42, 0.82, axle - 0.02, { top: P.cloth2, hair: 'long', pants: o.tuktuk ? P.denim : P.red }, lod);
  if (o.riders > 1) sitting(soup, 0.26, 0.42, 0.82, axle - 0.02, { top: P.cream }, lod);
  return [
    { kind: 'moto', x: 0, y: 0.25, z: -1.05, r: 0.25, w: 0.11, side: 1 },
    ...[1, -1].map((side) => ({ kind: 'steel', x: 0.6 * side, y: 0.25, z: axle, r: 0.25, w: 0.13, side })),
  ];
}

// The little Italian three wheeler: one seat cab on a single front wheel and a flat bed behind.
function buildApe(soup, region, lod) {
  const n = lod ? 7 : 16;
  const windows = [
    { f: 'F', a: -0.35, b: 0.35, lo: 1.08, hi: 1.5, r: 0.12 },
    { f: 'R', a: -0.82, b: -0.32, lo: 1.08, hi: 1.5, r: 0.12 }, { f: 'L', a: -0.82, b: -0.32, lo: 1.08, hi: 1.5, r: 0.12 },
    { f: 'B', a: -0.34, b: 0.34, lo: 1.12, hi: 1.44, r: 0.08, part: P.pane },
  ];
  coachSkin(soup, { half: 0.64, zf: -1.22, zr: -0.12, rc: 0.27, y0: 0.42, y1: 1.54, dome: 0.17, crown: 0.04, tumble: [1.0, 0.07], bulge: 0.1, windows, paint: (f, u, y) => (y < 0.5 ? P.matte : P.paint) }, lod);
  soup.loftZ([[-1.385, 0.74, 0.14, 0.09], [-1.35, 0.72, 0.28, 0.16], [-1.22, 0.7, 0.4, 0.2], [-1.08, 0.7, 0.44, 0.2]], P.paint, n, 0.6);
  soup.guard(-1.28, 0.22, 0.27, 0.12, 0.88, 0.08, P.paint, lod ? 6 : 12);
  roundLamp(soup, 0, 0.74, -1.39, 0.08, P.head, -1, lod);
  for (const s of [-1, 1]) {
    roundLamp(soup, 0.3 * s, 0.66, -1.375, 0.038, s > 0 ? P.indR : P.indL, -1, lod);
    soup.tube([[0.62 * s, 1.22, -0.92], [0.78 * s, 1.3, -0.98]], 0.012, P.matte, 4, false);
    soup.rbox(0.78 * s - 0.04, 0.78 * s + 0.04, 1.2, 1.4, -1.02, -0.96, 0.02, P.gloss);
    fender(soup, 0.86, 0.23, 0.63 * s * s, 0.18, P.matte, 0.05, 0.95, lod ? 4 : 8);
    // the bed sides
    soup.rbox(0.68 * s - 0.03, 0.68 * s + 0.03, 0.56, 0.92, 0.04, 1.56, 0.025, P.paint);
    soup.tube([[0.68 * s, 0.945, 0.05], [0.68 * s, 0.945, 1.55]], 0.016, P.steel, lod ? 4 : 6);
    roundLamp(soup, 0.55 * s, 0.6, 1.585, 0.045, P.tail, 1, lod);
  }
  soup.rbox(-0.68, 0.68, 0.48, 0.58, 0.0, 1.58, 0.02, P.paint);
  soup.rbox(-0.68, 0.68, 0.56, 0.92, 0.02, 0.08, 0.02, P.paint);
  soup.rbox(-0.68, 0.68, 0.56, 0.9, 1.52, 1.58, 0.02, P.paint);
  chassis(soup, -0.3, 1.45, 0.4, 0.3);
  for (const [x, z, k] of [[-0.34, 0.36, 1], [0.34, 0.36, 2], [-0.34, 0.86, 3], [0.34, 0.86, 4], [0, 1.3, 5]]) crate(soup, x - 0.3, x + 0.3, 0.6, 0.86, z - 0.22, z + 0.2, P.wood, k % 4 === 0 ? P.orange : k % 5 === 0 ? P.leaf : P.yellow, lod, k);
  crate(soup, -0.3, 0.3, 0.87, 1.1, 0.4, 0.82, P.wood, P.yellow, lod, 9);
  soup.driver = 0.24;
  person(soup, { hip: [-0.24, 0.84, -0.45], neck: [-0.24, 1.34, -0.42], elbow: [0.2, 1.08, -0.62], hand: [0.14, 1.06, -0.82], knee: [0.11, 0.83, -0.85], ankle: [0.11, 0.54, -0.95] },
    { hair: 'short', shoes: false }, 1);
  soup.driver = 0;
  return [
    { kind: 'moto', x: 0, y: 0.22, z: -1.28, r: 0.22, w: 0.11, side: 1 },
    ...[1, -1].map((side) => ({ kind: 'steel', x: 0.63 * side, y: 0.23, z: 0.86, r: 0.23, w: 0.13, side })),
  ];
}

// a spoked pedal cart: frame tubes, the pedalling driver (who is at the origin, like the cyclist)
function pedaller(soup, lod, seg, look) {
  const hip = [0, BIKE.hipY + 0.02, BIKE.hipZ], neck = [0, 1.39, -0.02];
  soup.driver = 0.0001;
  torso(soup, hip, neck, lod, look.top ?? P.cloth);
  soup.ball([0, hip[1] - 0.005, hip[2]], 0.145, 0.098, 0.112, P.denim, lod ? 8 : 12, lod ? 4 : 6);
  soup.tube([[0, 1.37, -0.02], [0, 1.49, -0.08]], 0.048, P.skin, 8, false);
  face(soup, 0, 1.55, -0.1, lod, { hair: 'short' });
  if (look.helmet === 'cone') conicalHat(soup, 0, 1.585, -0.09, lod);
  else soup.ball([0, 1.6, -0.09], 0.1, 0.075, 0.11, P.cream, lod ? 8 : 12, 5, PI * 0.5);
  for (const s of [-1, 1]) {
    soup.ball([0.17 * s, 1.335, -0.01], 0.066, 0.06, 0.068, look.top ?? P.cloth, lod ? 6 : 9, lod ? 4 : 6);
    limb(soup, [0.18 * s, 1.33, -0.015], [0.26 * s, 1.14, -0.14], [0.24 * s, 1.04, -0.34], [0.056, 0.038, 0.027], look.top ?? P.cloth, lod);
    glove(soup, [0.24 * s, 1.03, -0.37], lod, P.skin);
  }
  const n = lod ? 5 : 7;
  for (const [s, o] of [[1, 0], [-1, 4]]) {
    limbSegment(soup, o + 1, s * 0.105, 0.092, 0.062, P.denim, n);
    limbSegment(soup, o + 2, s * 0.115, 0.062, 0.042, P.denim, n);
    limbSegment(soup, o + 3, s * 0.12, 0.048, 0.036, P.matte, n);
    limbSegment(soup, o + 4, s * 0.07, 0.014, 0.014, P.steel, 4);
  }
  soup.driver = 0;
  soup.tube([[-0.24, 1.035, -0.37], [-0.12, 1.02, -0.36], [0.12, 1.02, -0.36], [0.24, 1.035, -0.37]], 0.014, P.chrome, seg);
  soup.rbox(-0.075, 0.075, 0.875, 0.915, 0.08, 0.3, 0.018, P.matte);
  soup.geo(new THREE.CylinderGeometry(0.095, 0.095, 0.012, lod ? 8 : 18).rotateZ(PI / 2).translate(0.05, BIKE.crankY, BIKE.crankZ), P.steel);
}
// folding hood of a pedal cart: canvas on ribs, swung up from a pivot behind the seat and forward
function hoodArc(soup, y, z, r, to, w, part, lod) {
  const at = (u, v) => {
    const g = mix(-1.35, to, v), k = g < 0 ? 0.36 : 0.74;
    return [u * w * (1 - 0.04 * u * u), y + r * cos(g) - abs(u) ** 4 * 0.05, z - r * sin(g) * k];
  };
  canvasSheet(soup, at, lod ? 4 : 8, lod ? 3 : 8, part, part, 0.012);
  if (!lod) for (const v of [0, 0.36, 0.68, 1]) soup.tube([-1, -0.5, 0, 0.5, 1].map((u) => add3(at(u, v), [0, 0.008, 0])), 0.01, P.matte, 4, false);
}
// India's cycle rickshaw: driver in front, the passengers' bench behind between two wheels
function buildRickshaw(soup, region, lod) {
  const seg = lod ? 4 : 7, t = 0.022;
  const rear = 1.28;
  soup.tube([[0, 0.34, -0.7], [0, 0.72, -0.5], [0, 0.98, -0.4]], t, P.paint, seg, false);
  for (const s of [-1, 1]) soup.tube([[0.035 * s, 0.34, -0.7], [0.03 * s, 0.7, -0.51]], 0.012, P.paint, seg, false);
  soup.tube([[0, 0.72, -0.5], [0, 0.3, 0.05], [0, 0.86, 0.2], [0, 0.72, -0.5]], t, P.paint, seg, false);
  soup.tube([[0, 0.3, 0.05], [0, 0.45, 0.7], [0, 0.34, rear]], t * 1.2, P.paint, seg, false);
  soup.tube([[0, 0.86, 0.2], [0, 0.62, 0.72]], t, P.paint, seg, false);
  soup.tube([[-0.62, 0.34, rear], [0.62, 0.34, rear]], 0.02, P.matte, seg);
  soup.guard(-0.7, 0.34, 0.38, 0.3, 0.72, 0.04, P.paint, lod ? 5 : 10);
  pedaller(soup, lod, seg, { top: P.cloth2 });
  // the bench, painted apron and arms
  soup.rbox(-0.5, 0.5, 0.78, 0.86, 0.82, 1.32, 0.03, P.paint);
  soup.rbox(-0.47, 0.47, 0.86, 0.97, 0.84, 1.28, 0.05, P.red);
  soup.rbox(-0.5, 0.5, 0.86, 1.38, 1.3, 1.4, 0.05, P.red);
  soup.rbox(-0.5, 0.5, 0.42, 0.56, 0.5, 0.82, 0.03, P.paint);
  for (const s of [-1, 1]) {
    soup.rbox(0.51 * s - 0.03, 0.51 * s + 0.03, 0.8, 1.14, 0.86, 1.38, 0.028, P.paint);
    soup.tube([[0.53 * s, 1.15, 0.86], [0.53 * s, 1.17, 1.36]], 0.018, P.chrome, seg);
    fender(soup, rear, 0.34, 0.6 * s * s, 0.08, P.paint, 0.08, 0.92, lod ? 4 : 9);
    soup.tube([[0.45 * s, 0.56, 0.6], [0.5 * s, 0.8, 0.9]], 0.014, P.matte, 4, false);
  }
  soup.rbox(-0.5, 0.5, 0.5, 1.2, 1.4, 1.43, 0.012, P.paint2);
  hoodArc(soup, 1.3, 1.38, 0.82, 0.72, 0.55, P.paint2, lod);
  sitting(soup, 0.05, 0.56, 1.06, 1.08, { top: P.pink, pants: P.red, hair: 'long' }, lod);
  return [
    { kind: 'bicycle', x: 0, y: 0.34, z: -0.7, r: 0.34, w: 0.045, side: 1 },
    ...[1, -1].map((side) => ({ kind: 'bicycle', x: 0.6 * side, y: 0.34, z: rear, r: 0.34, w: 0.045, side })),
  ];
}
// Hoi An's cyclo: the passenger rides in front between two wheels, the driver pedals behind
function buildCyclo(soup, region, lod) {
  const seg = lod ? 4 : 7, front = -0.86;
  soup.tube([[0, 0.3, 0.05], [0, 0.86, 0.22]], 0.022, P.paint, seg, false);
  soup.tube([[0, 0.3, 0.05], [0, 0.34, 0.58]], 0.022, P.paint, seg, false);
  soup.tube([[0, 0.86, 0.22], [0, 0.34, 0.58]], 0.018, P.paint, seg, false);
  soup.tube([[0, 0.3, 0.05], [0, 0.36, -0.4], [0, 0.36, front]], 0.028, P.paint, seg, false);
  soup.tube([[0, 0.86, 0.22], [0, 0.78, -0.3]], 0.02, P.paint, seg, false);
  soup.tube([[0, 0.36, -0.4], [0, 1.0, -0.33]], 0.022, P.paint, seg, false);
  soup.tube([[-0.52, 0.32, front], [0.52, 0.32, front]], 0.02, P.matte, seg);
  soup.guard(0.58, 0.34, 0.38, 0.3, 0.75, 0.04, P.paint, lod ? 5 : 10);
  pedaller(soup, lod, seg, { top: P.cream, helmet: 'cone' });
  soup.rbox(-0.38, 0.38, 0.42, 0.52, -1.14, -0.62, 0.03, P.paint);
  soup.rbox(-0.36, 0.36, 0.52, 0.64, -0.98, -0.6, 0.05, P.red);
  soup.rbox(-0.38, 0.38, 0.52, 1.06, -0.62, -0.53, 0.04, P.red);
  soup.rbox(-0.32, 0.32, 0.26, 0.32, -1.42, -1.1, 0.02, P.wood);
  for (const s of [-1, 1]) {
    soup.tube([[0.4 * s, 0.44, -1.12], [0.42 * s, 0.82, -0.94], [0.41 * s, 0.84, -0.62]], 0.025, P.chrome, seg);
    soup.tube([[0.33 * s, 0.3, -1.3], [0.38 * s, 0.46, -1.1]], 0.018, P.paint, seg, false);
    fender(soup, front, 0.32, 0.49 * s * s, 0.075, P.paint, 0.08, 0.92, lod ? 4 : 9);
    soup.ball([0.3 * s, 0.56, -1.14], 0.03, 0.03, 0.03, P.head, 7, 4);
  }
  hoodArc(soup, 0.95, -0.54, 0.82, 0.42, 0.43, P.cream, lod);
  sitting(soup, 0, 0.33, 0.73, -0.76, { top: P.cloth2, hair: 'long', helmet: 'cone' }, lod);
  soup.box(0.04, 0.05, 0.03, 0, 0.62, 0.9, P.tail);
  return [
    ...[1, -1].map((side) => ({ kind: 'bicycle', x: 0.5 * side, y: 0.32, z: front, r: 0.32, w: 0.05, side })),
    { kind: 'bicycle', x: 0, y: 0.34, z: 0.58, r: 0.34, w: 0.045, side: 1 },
  ];
}

// Trams run on steel wheels under deep skirts. o.old: Lisbon's short, round-shouldered car with a
// trolley pole; otherwise a longer two tone car with a pantograph (Prague).
function buildTram(soup, region, lod, o, far) {
  const old = !!o.old;
  const half = old ? 1.12 : 1.22, L = old ? 4.2 : 6.6, y0 = 0.42, y1 = old ? 2.86 : 2.94, dome = old ? 0.3 : 0.26, rc = old ? 0.55 : 0.5;
  const windows = [], glassPart = far ? P.pane : P.glass;
  const win = (f, a, b, lo, hi, r = 0.1, part = glassPart) => windows.push({ f, a, b, lo, hi, r, part, seal: !far, lip: old ? P.cream : P.matte });
  const sill = old ? 1.5 : 1.25;
  const doors = old ? [[-L + 0.6, -L + 1.55]] : [[-L + 0.62, -L + 1.85], [-0.65, 0.65], [L - 2.0, L - 0.78]];
  for (const f of ['R', 'L']) {
    const kerb = f === (region.left ? 'L' : 'R');
    const list = kerb ? doors : [];
    for (const [a, b] of list) { const m = (a + b) / 2; win(f, a, m - 0.012, 0.55, 2.5, 0.07); win(f, m + 0.012, b, 0.55, 2.5, 0.07); }
    const pane = old ? 0.62 : 1.0, gap = 0.12;
    for (let z = -L + 0.6; z + pane < L - 0.5; z += pane + gap) {
      if (list.some(([a, b]) => z + pane > a - 0.08 && z < b + 0.08)) continue;
      win(f, z, z + pane, sill, 2.46, old ? 0.14 : 0.1);
    }
  }
  for (const f of ['F', 'B']) {
    const w = half - rc - 0.02;
    win(f, -w, w, sill - 0.05, 2.42, 0.12);
    win(f, -0.4, 0.4, 2.56, 2.8, 0.05, P.matte);
  }
  soup.side = { zf: -L, zr: L, h: y1 + dome + 0.08 };
  coachSkin(soup, {
    half, zf: -L, zr: L, rc, y0, y1, dome, crown: 0.05, windows, cuts: old ? [1.3, 1.4] : [0.62, 1.12, 2.55], bulge: old ? 0.2 : 0.16,
    paint: (f, u, y) => (y < 0.6 ? P.matte : old ? (y > 1.3 && y < 1.4 ? P.cream : P.paint) : y < 1.12 ? P.paint : y > 2.55 ? P.paint : P.paint2),
    roof: old ? P.cream : P.paint2,
  }, lod);
  soup.side = null;
  const roofTop = y1 + dome + 0.04;
  if (far) return [];
  // skirts over the bogies, coupler, lamps, destination and current collector
  for (const z of [-L + 1.7, L - 1.7]) {
    soup.rbox(-0.66, 0.66, 0.24, 0.46, z - 0.95, z + 0.95, 0.07, P.matte);
    for (const x of [-0.72, 0.72]) for (const dz of [-0.55, 0.55]) {
      soup.geo(new THREE.CylinderGeometry(0.29, 0.29, 0.1, lod ? 9 : 18).rotateZ(PI / 2).translate(x, 0.29, z + dz), P.steel);
      if (!lod) soup.geo(new THREE.CylinderGeometry(0.11, 0.11, 0.13, 10).rotateZ(PI / 2).translate(x, 0.29, z + dz), P.matte);
    }
  }
  soup.box(0.16, 0.12, 0.42, 0, 0.42, -L - 0.2, P.matte);
  soup.box(0.16, 0.12, 0.42, 0, 0.42, L + 0.2, P.matte);
  const bz = (L + (old ? 0.2 : 0.16)) - 0.012;
  sign(soup, 0.38, 2.57, 2.79, -bz, -1, P.blind, `blind_${region.blind || 3}`);
  sign(soup, 0.38, 2.57, 2.79, bz, 1, P.blind, `blind_${region.blind || 3}`);
  for (const s of [-1, 1]) {
    for (const x of old ? [0] : [0.5]) {
      roundLamp(soup, x * s, old && s < 0 ? 0.95 : 0.9, -L - (old ? 0.2 : 0.13), 0.1, P.head, -1, lod);
      if (old) break;
    }
    roundLamp(soup, (old ? 0.4 : 0.56) * s, 0.86, L + (old ? 0.16 : 0.12), 0.07, P.tail, 1, lod);
    soup.ball([(old ? 0.5 : 0.86) * s, 1.02, -L - (old ? 0.14 : 0.04)], 0.05, 0.05, 0.04, s > 0 ? P.indR : P.indL, 8, 5);
    if (!lod) soup.tube([[half * s - 0.12 * s, 1.7, -L + 0.3], [(half + 0.14) * s, 1.74, -L + 0.08], [(half + 0.14) * s, 1.5, -L + 0.08]], 0.02, P.matte, 5, false);
  }
  if (old) {
    soup.rbox(-0.62, 0.62, roofTop - 0.02, roofTop + 0.2, -L + 1.2, L - 1.2, 0.12, P.cream);
    soup.tube([[0, roofTop + 0.2, -0.3], [0, roofTop + 0.32, 0.1], [0, roofTop + 1.5, L - 0.9]], [0.05, 0.028, 0.016], P.matte, 6);
  } else {
    soup.rbox(-0.75, 0.75, roofTop - 0.02, roofTop + 0.22, -L + 1.2, -1.2, 0.08, P.steel);
    soup.rbox(-0.75, 0.75, roofTop - 0.02, roofTop + 0.18, 1.6, L - 1.4, 0.08, P.steel);
    for (const s of [-1, 1]) soup.tube([[0.35 * s, roofTop + 0.04, 0.5], [0.3 * s, roofTop + 0.5, -0.4], [0.12 * s, roofTop + 1.3, 0.35]], 0.022, P.matte, 5, false);
    soup.tube([[-0.75, roofTop + 1.3, 0.35], [0.75, roofTop + 1.3, 0.35]], 0.025, P.matte, 6);
  }
  // saloon: floor, lit ceiling, seats, passengers and the driver
  const inner = half - 0.07;
  soup.face([-inner, 0.66, -L + 0.3], [inner, 0.66, -L + 0.3], [inner, 0.66, L - 0.3], [-inner, 0.66, L - 0.3], P.interior, [0, 1, 0]);
  soup.face([-inner, y1 - 0.06, -L + 0.3], [inner, y1 - 0.06, -L + 0.3], [inner, y1 - 0.06, L - 0.3], [-inner, y1 - 0.06, L - 0.3], P.saloon, [0, -1, 0]);
  saloonSeats(soup, { floor: 0.66, from: -L + 2.0, to: L - 1.3, x: old ? [-0.72, 0.72] : [-0.85, 0.82], seed: 11, lod, step: 0.85, skip: (x, z) => !old && x * (region.left ? -1 : 1) > 0 && doors.some(([a, b]) => z > a - 0.3 && z < b + 0.3) });
  soup.rbox(-inner, inner, 0.9, 1.22, -L + 0.12, -L + 0.45, 0.05, P.interior);
  person(soup, { hip: [0, 1.14, -L + 0.9], neck: [0, 1.66, -L + 0.94], elbow: [0.26, 1.4, -L + 0.72], hand: [0.17, 1.36, -L + 0.48], knee: [0.14, 1.14, -L + 0.5], ankle: [0.14, 0.74, -L + 0.44] },
    { top: P.navy, pants: P.navy, hair: 'short', shoes: false }, 1);
  return [];
}

/* ---------- on top of the ordinary bikes and pickups ---------- */
// a sun umbrella on a pole clamped to the frame
function umbrella(soup, y, z, lod) {
  soup.tube([[0.02, 0.9, z - 0.05], [0.02, y, z]], 0.014, P.chrome, lod ? 4 : 6);
  const n = lod ? 8 : 16;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * PI * 2, b = ((i + 1) / n) * PI * 2;
    const p = (g, r, h) => [cos(g) * r, y + h, z + sin(g) * r];
    const part = i % 2 ? P.pink : P.cream;
    for (const [r0, h0, r1, h1] of [[0.66, -0.05, 0.42, 0.14], [0.42, 0.14, 0.015, 0.22]]) {
      soup.face(p(a, r0, h0), p(b, r0, h0), p(b, r1, h1), p(a, r1, h1), part, [cos(a), 1.5, sin(a)]);
      soup.face(p(a, r0, h0 - 0.01), p(b, r0, h0 - 0.01), p(b, r1, h1 - 0.01), p(a, r1, h1 - 0.01), part, [-cos(a), -1.5, -sin(a)]);
    }
  }
}
// the fruit seller's side cart, on the kerb side of the bike
function sidecart(soup, side, lod) {
  const x = 0.78 * side, seg = lod ? 4 : 7;
  soup.rbox(x - 0.4, x + 0.4, 0.5, 0.6, -0.42, 0.82, 0.02, P.steel);
  soup.rbox(x - 0.4, x + 0.4, 0.6, 0.84, -0.42, 0.82, 0.03, P.chrome);
  for (const z of [-0.2, 0.55]) soup.tube([[0.1 * side, 0.36, z], [x - 0.3 * side, 0.52, z]], 0.022, P.matte, seg);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) {
    const k = i * 3 + j;
    const part = [P.yellow, P.green, P.orange, P.red][(i + (j > 1)) % 4];
    soup.ball([x - 0.22 + j * 0.22, 0.89 + noise(k) * 0.03, -0.27 + i * 0.31], 0.105, 0.09, 0.105, part, lod ? 6 : 10, lod ? 4 : 6);
    if (!lod && noise(k + 7) > 0.4) soup.ball([x - 0.12 + j * 0.2, 1.0, -0.2 + i * 0.28], 0.07, 0.065, 0.07, part, 8, 5);
  }
  for (const z of [-0.38, 0.78]) soup.tube([[x + 0.36 * side, 0.84, z], [x + 0.36 * side, 1.85, z]], 0.014, P.chrome, seg);
  canvasSheet(soup, (u, v) => [x + u * 0.52, 1.86 + 0.14 * (1 - u * u), mix(-0.55, 0.95, v)], lod ? 3 : 6, 2, P.yellow, P.yellow);
  soup.guard(0.2, 0.26, 0.31, 0.2, 0.8, 0.05, P.steel, lod ? 4 : 8);
}
// Bali: a pickup taking a gamelan group, all in white, to a temple ceremony
function bandInBed(soup, shell, lod) {
  const y = shell.spec.top[shell.spec.top.length - 1][1];
  let k = 0;
  for (const x of [-0.55, 0.55]) for (const z of [1.15, 1.75, 2.35]) {
    const s = Math.sign(x);
    person(soup, { hip: [x, y + 0.34, z], neck: [x - 0.03 * -s, y + 0.84, z], elbow: [x * 0 + 0.2, y + 0.58, z - 0.05], hand: [0.1, y + 0.46, z - 0.12], knee: [0.16, y + 0.42, z - 0.3], ankle: [0.14, y + 0.08, z - 0.3] },
      { top: P.white, pants: k % 2 ? P.yellow : P.cream, hair: 'short', shoes: false }, 1);
    soup.ball([x, y + 1.065, z - 0.04], 0.1, 0.06, 0.108, P.white, 8, 3, PI * 0.55);
    k++;
  }
  // a gong slung at the tail
  soup.geo(new THREE.CylinderGeometry(0.3, 0.3, 0.08, lod ? 10 : 20).rotateX(PI / 2).translate(0, y + 0.45, 2.66), P.wood);
  soup.geo(new THREE.SphereGeometry(0.11, 12, 6, 0, PI * 2, 0, PI / 2).rotateX(PI / 2).translate(0, y + 0.45, 2.7), P.yellow);
}
// Krabi's two bench pickup bus: a roofed frame over the bed, riders facing each other
function songthaewBack(soup, shell, lod) {
  const floor = shell.spec.top[shell.spec.top.length - 1][1], seg = lod ? 5 : 8;
  const w = 0.92, z0 = 0.74, z1 = 2.88;
  for (const s of [-1, 1]) {
    for (const z of [z0 + 0.04, (z0 + z1) / 2, z1 - 0.06]) soup.tube([[w * s, 1.2, z], [(w - 0.04) * s, 2.28, z]], 0.024, P.chrome, seg, false);
    soup.tube([[w * s, 1.52, z0], [w * s, 1.52, z1]], 0.022, P.chrome, seg);
    soup.tube([[(w - 0.05) * s, 2.22, z0 - 0.1], [(w - 0.05) * s, 2.22, z1 + 0.1]], 0.02, P.chrome, seg);
    soup.rbox(0.66 * s - 0.2, 0.66 * s + 0.2, floor + 0.3, floor + 0.4, z0 + 0.12, z1 - 0.16, 0.03, P.red);
  }
  canvasSheet(soup, (u, v) => [u * (w + 0.06), 2.3 + 0.13 * (1 - u * u) - abs(u) ** 6 * 0.05, mix(z0 - 0.55, z1 + 0.14, v)], lod ? 5 : 10, lod ? 2 : 6, P.paint, P.cream, 0.05);
  for (const s of [-1, 1]) soup.tube([[(w + 0.05) * s, 2.24, z0 - 0.5], [(w + 0.05) * s, 2.24, z1 + 0.1]], 0.035, P.paint2, seg);
  soup.rbox(-0.75, 0.75, 0.5, 0.62, z1 - 0.12, z1 + 0.34, 0.03, P.steel);
  let k = 0;
  for (const [s, z] of [[-1, 1.15], [1, 1.45], [-1, 1.85], [1, 2.25], [-1, 2.45]]) {
    const x = 0.64 * s, y = floor + 0.46;
    const look = { top: [P.cloth, P.cloth2, P.cream, P.white, P.red][k % 5], hair: k % 2 ? 'long' : 'short' };
    // turned a quarter: knees towards the middle of the bed
    const at = soup.pos.length;
    sitting(soup, 0, floor, y, 0, look, lod || 1);
    for (let i = at; i < soup.pos.length; i += 3) {
      const px = soup.pos[i], pz = soup.pos[i + 2];
      soup.pos[i] = x + s * pz;
      soup.pos[i + 2] = z - s * px;
    }
    k++;
  }
}

/* ================================ wheels ================================ */
// Unit wheel: radius 1, width 1, axle along x, outer face towards +x.
function revolve(soup, profile, segs, part) {
  for (let i = 0; i < segs; i++) {
    const a0 = (i / segs) * PI * 2, a1 = ((i + 1) / segs) * PI * 2;
    for (let j = 0; j < profile.length - 1; j++) {
      const [r0, x0] = profile[j], [r1, x1] = profile[j + 1];
      const p = (r, x, a) => [x, r * cos(a), r * sin(a)];
      soup.quad(p(r0, x0, a0), p(r0, x0, a1), p(r1, x1, a1), p(r1, x1, a0), part);
    }
  }
}

// a shallow cone that carries a picture from the atlas; rings [radius, x] from the outside in
function pictureDisc(soup, rings, segs, part, name, reach = rings[0][0]) {
  const [u0, v0, u1, v1] = cell(name);
  const cu = (u0 + u1) / 2, cv = (v0 + v1) / 2, ru = (u1 - u0) / 2, rv = (v1 - v0) / 2;
  const vert = (r, x, a) => {
    const y = r * cos(a), z = r * sin(a);
    return [[x, y, z], [cu - (z / reach) * ru, cv + (y / reach) * rv]]; // seen from +x
  };
  for (let i = 0; i < segs; i++) {
    const a0 = (i / segs) * PI * 2, a1 = ((i + 1) / segs) * PI * 2;
    for (let j = 0; j < rings.length - 1; j++) {
      const [r0, x0] = rings[j], [r1, x1] = rings[j + 1];
      const A = vert(r0, x0, a0), B = vert(r0, x0, a1), C = vert(r1, x1, a1), D = vert(r1, x1, a0);
      soup.tri(A[0], B[0], C[0], part, null, [A[1], B[1], C[1]]);
      if (r1 > 1e-4) soup.tri(A[0], C[0], D[0], part, null, [A[1], C[1], D[1]]);
    }
  }
}

export function buildWheel(kind, lod) {
  const s = new Soup();
  if (kind === 'bicycle') {
    revolve(s, [[0.9, -0.3], [0.96, -0.5], [1, 0], [0.96, 0.5], [0.9, 0.3]], lod ? 12 : 32, P.rubber);
    revolve(s, [[0.9, 0.34], [0.86, 0.2]], lod ? 12 : 32, P.chrome);
    revolve(s, [[0.86, -0.2], [0.9, -0.34]], lod ? 12 : 32, P.chrome);
    if (!lod) {
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * PI * 2, side = i % 2 ? 0.5 : -0.5;
        const d = [0, cos(a) * 0.87, sin(a) * 0.87], o = [0, -sin(a) * 0.006, cos(a) * 0.006];
        s.quad([side, o[1] * 2, o[2] * 2], [side, -o[1] * 2, -o[2] * 2], [0, d[1] - o[1], d[2] - o[2]], [0, d[1] + o[1], d[2] + o[2]], P.steel);
        s.quad([side, o[1] * 2, o[2] * 2], [0, d[1] + o[1], d[2] + o[2]], [0, d[1] - o[1], d[2] - o[2]], [side, -o[1] * 2, -o[2] * 2], P.steel);
      }
    }
    revolve(s, [[0.001, -1], [0.07, -0.9], [0.07, 0.9], [0.001, 1]], 6, P.steel);
    return s.finish().body;
  }
  const off = kind === 'offroad', heavy = kind === 'truck', moto = kind === 'moto', steel = kind === 'steel';
  const rim = off ? 0.6 : moto ? 0.66 : heavy ? 0.62 : 0.69;
  const segs = lod ? 12 : heavy ? 20 : 22;
  const tyre = moto
    ? [[rim, -0.3], [0.8, -0.48], [0.92, -0.43], [0.985, -0.24], [1, 0], [0.985, 0.24], [0.92, 0.43], [0.8, 0.48], [rim, 0.3]]
    : [[rim, -0.42], [rim + 0.06, -0.52], [0.9, -0.52], [0.975, -0.43], [1, -0.2], [1, 0.2], [0.975, 0.43], [0.9, 0.52], [rim + 0.06, 0.52], [rim, 0.42]];
  revolve(s, lod ? [tyre[0], tyre[2], tyre[4], tyre[tyre.length - 3], tyre[tyre.length - 1]] : tyre, segs, P.rubber);
  if (off && !lod) { // tread blocks and the lettering ridge of a big tyre
    for (let i = 0; i < 22; i++) {
      const x = i % 2 ? 0.22 : -0.22;
      s.geo(new THREE.BoxGeometry(0.6, 0.07, 0.15).translate(x, 0.995, 0).rotateX((i / 22) * PI * 2), P.rubber);
      s.geo(new THREE.BoxGeometry(0.04, 0.09, 0.12).translate(0.535, 0.87, 0).rotateX(((i + 0.5) / 22) * PI * 2), P.rubber);
    }
  }
  const lipPart = heavy || steel ? P.steel : off || moto ? P.gloss : P.alloy;
  // rim lip and the barrel behind it
  revolve(s, [[rim + 0.012, 0.42], [rim * 0.97, 0.47], [rim * 0.93, 0.43]], segs, lipPart);
  if (!heavy) revolve(s, [[rim * 0.93, 0.43], [rim * 0.89, 0.1]], segs, P.matte);
  if (heavy) {
    pictureDisc(s, [[rim * 0.93, 0.43], [rim * 0.74, 0.16], [rim * 0.4, 0.22], [rim * 0.36, 0.46], [0.001, 0.52]], segs, P.faceSteel, 'wheel_truck', rim * 0.93);
  } else {
    const name = steel ? 'wheel_steel' : off ? 'wheel_offroad' : moto ? 'wheel_moto' : 'wheel_alloy';
    const part = off ? P.faceDark : steel ? P.faceSteel : moto ? P.faceDark : P.face;
    pictureDisc(s, [[rim * 0.93, 0.43], [rim * 0.45, 0.42], [0.001, 0.49]], segs, part, name, rim * 0.93);
    pictureDisc(s, [[rim * 0.9, 0.13], [0.001, 0.13]], lod ? 8 : 14, P.faceSteel, 'rotor');
    if (moto) { // the far side of a motorcycle wheel is on show too
      const before = s.pos.length;
      pictureDisc(s, [[rim * 0.93, 0.43], [rim * 0.45, 0.42], [0.001, 0.49]], segs, part, name, rim * 0.93);
      for (let i = before; i < s.pos.length; i += 9) {
        for (let v = 0; v < 3; v++) s.pos[i + v * 3] *= -1;
        // mirroring turns the triangle inside out; swap two corners back
        const u = (i / 3) * 2;
        for (let c = 0; c < 3; c++) [s.pos[i + 3 + c], s.pos[i + 6 + c]] = [s.pos[i + 6 + c], s.pos[i + 3 + c]];
        for (let c = 0; c < 2; c++) [s.duv[u + 2 + c], s.duv[u + 4 + c]] = [s.duv[u + 4 + c], s.duv[u + 2 + c]];
      }
    }
  }
  return s.finish().body;
}

/* ================================ catalogue ================================ */
export const PLATES = { usa: 'us', europe: 'eu', japan: 'jp', iceland: 'eu' };
// plates of the destination countries: [half width, height, atlas cell] for cars, and the two
// wheelers' square one (made-up characters throughout)
const PLATE_ART = {
  vn: { car: [0.17, 0.165, 'plate_vn'], bike: 'plate_vn' },
  th: { car: [0.18, 0.15, 'plate_th'], bike: 'plate_th' },
  cn: { car: [0.22, 0.14, 'plate_cn'], bike: 'plate_cn' },
  in: { car: [0.25, 0.12, 'plate_white'], bike: 'plate_th' },
  kr: { car: [0.26, 0.11, 'plate_white'], bike: 'plate_th' },
  gb: { car: [0.26, 0.11, 'plate_white'], rear: [0.26, 0.11, 'plate_yellow'], bike: 'plate_yellow' },
  dark: { car: [0.24, 0.12, 'plate_dark'], bike: 'plate_dark' },
  white: { car: [0.24, 0.12, 'plate_white'], bike: 'plate_th' },
};
const BLIND_OF = { gb: 0, sg: 1, kr: 2, cz: 3, pt: 4 };
const PLATE_OF = { vn: 'vn', th: 'th', cn: 'cn', in: 'in', np: 'dark', id: 'dark', sg: 'dark', gb: 'gb', kr: 'kr', jo: 'white', ae: 'white' };

// what the side sheet needs to know about a shell
function sheetInfo(shell, kind) {
  const s = shell.spec;
  return { zf: s.zf, zr: s.zr, h: s.zTop + 0.08, low: shell.low, belt: shell.belt, arches: s.arches, seams: s.seams, handles: s.handles, rail: s.rail, kind };
}

// two wheelers: builder and what it carries
const TWO = {
  moto: ['moto', {}], moto2: ['moto', { pillion: true }],
  scooter: ['scooter', {}], scooter2: ['scooter', { pillion: true, mask: true }], scooterBox: ['scooter', { load: 'box' }],
  cub: ['cub', { mask: true }], cub2: ['cub', { pillion: true }], cubBox: ['cub', { load: 'boxYellow' }],
  cubCargo: ['cub', { load: 'crates', mask: true }], cubBasket: ['cub', { load: 'baskets', mask: true }], cubBlossom: ['cub', { load: 'blossom' }],
  // destinations: Yangshuo's e-bike under an umbrella, delivery riders, Bali on the way to the temple, Krabi's fruit cart
  ebike: ['scooter', { umbrella: true, hat: true, mask: true }], courierCn: ['scooter', { load: 'boxYellow', top: P.yellow }],
  courierKr: ['cub', { load: 'box', top: P.navy, mask: true }], sarong: ['scooter', { pillion: true, cap: true, top: P.white, pants: P.yellow }],
  sidecar: ['cub', { sidecar: true, mask: true }],
};
// builder, options, info, wheels hide nothing: the other vehicles of particular places
const LOCAL = {
  auto: [buildAuto, {}, { front: 1.32, rear: 1.22, half: 0.72, height: 1.9, head: [0, 0.8, -1.0], tail: [0.47, 0.66, 1.2] }],
  auto2: [buildAuto, { riders: 2 }, { front: 1.32, rear: 1.22, half: 0.72, height: 1.9, head: [0, 0.8, -1.0], tail: [0.47, 0.66, 1.2] }],
  tuktuk: [buildAuto, { tuktuk: true, riders: 1 }, { front: 1.34, rear: 1.5, half: 0.74, height: 2.05, head: [0, 0.83, -1.17], tail: [0.47, 0.66, 1.47] }],
  ape: [buildApe, {}, { front: 1.55, rear: 1.6, half: 0.72, height: 1.75, head: [0, 0.82, -1.4], tail: [0.55, 0.6, 1.6] }],
  rickshaw: [buildRickshaw, {}, { front: 1.06, rear: 1.66, half: 0.66, height: 1.85, head: null, tail: [0.5, 0.6, 1.45], pedal: true }],
  cyclo: [buildCyclo, {}, { front: 1.45, rear: 0.93, half: 0.58, height: 1.75, head: null, tail: [0, 0.62, 0.92], pedal: true }],
  trike: [buildTrike, {}, { front: 1.4, rear: 1.75, half: 0.76, height: 1.7, head: [0, 0.92, -0.96], tail: [0.55, 0.55, 1.73] }],
};
const TRAMS = {
  tramOld: [{ old: true }, { front: 4.6, rear: 4.45, half: 1.14, height: 3.2, head: [0, 0.95, -4.4], tail: [0.4, 0.86, 4.36] }],
  tram: [{}, { front: 6.95, rear: 6.85, half: 1.24, height: 3.25, head: [0.5, 0.9, -6.75], tail: [0.56, 0.86, 6.72] }],
};
const TWO_INFO = {
  moto: { front: 1.08, rear: 1.08, half: 0.42, height: 1.75, head: [0, 0.93, -0.66], tail: [0, 0.82, 0.95] },
  scooter: { front: 0.92, rear: 0.95, half: 0.38, height: 1.72, head: [0, 1.03, -0.62], tail: [0, 0.66, 0.9] },
  cub: { front: 0.98, rear: 1.04, half: 0.38, height: 1.72, head: [0, 1.0, -0.62], tail: [0, 0.71, 0.93] },
};

// Returns { body, glass, wheels, front, rear, half, height, head, tail, kingpin, sheet }
// left: left-hand traffic, which puts the bus doors on the other side
// country: two letter code of a destination, for its number plates
export function buildVehicle(type, regionId, scene, lod, left = regionId === 'japan', country = null) {
  const region = { id: regionId, plate: PLATE_OF[country] ?? PLATES[regionId], left, blind: BLIND_OF[country] ?? 0 };
  const soup = new Soup();
  let wheels, info, sheet = null;
  const truck = (built) => { wheels = built.wheels; sheet = sheetInfo(built.shell, 'truck'); };
  if (lod === 2 && SPECS[type] && type !== 'bus' && type !== 'cabBox') {
    // a silhouette for the far distance: coarse shell, lamps and four plain wheels
    const spec = SPECS[type](region, scene);
    const shell = makeShell(spec);
    soup.occlude = bodyAO(shell);
    loft(soup, shell, 2);
    for (const [lamp, dir, part] of [[spec.head, -1, P.head], [spec.tail, 1, P.tail]]) {
      const [x0, x1, y0, y1] = lamp;
      endPatch(soup, shell, dir, [[x0 * spec.half, y0], [x1 * spec.half, y0], [x1 * spec.half, y1], [x0 * spec.half, y1]], part, { offset: 0.02, nu: 1, nv: 1 });
    }
    soup.occlude = null;
    for (const w of spec.wheels) soup.geo(new THREE.CylinderGeometry(w.r, w.r, w.w, 10).rotateZ(PI / 2).translate(w.x, w.y, w.z), P.rubber);
    const { body, glass } = soup.finish();
    return { body, glass, wheels: [] };
  }
  const far = lod === 2;
  if (far) lod = 1;
  if (type === 'boxtruck') { truck(buildBoxTruck(soup, region, lod)); info = { front: 3.75, rear: 3.7, half: 1.26, height: 3.5, head: [0.9, 0.94, -3.75], tail: [0.92, 0.82, 3.7] }; }
  else if (type === 'tractorUS') { truck(buildTractorUS(soup, region, lod)); info = { front: 4.05, rear: 3.6, half: 1.25, height: 3.65, head: [0.98, 1.3, -3.8], tail: [0.85, 0.95, 3.6], kingpin: 2.3 }; }
  else if (type === 'tractorEU') { truck(buildTractorEU(soup, region, lod)); info = { front: 3.05, rear: 2.2, half: 1.26, height: 3.98, head: [0.98, 0.99, -3.08], tail: [0.82, 0.92, 2.2], kingpin: 1.0 }; }
  else if (type === 'trailer') { wheels = buildTrailer(soup, region, lod); info = { front: 1.1, rear: 12.35, half: 1.29, height: 4.0, head: null, tail: [0.95, 0.86, 12.28] }; }
  else if (type === 'decker') {
    buildDecker(soup, region, lod, far);
    wheels = [[-3.3, 0.33], [2.85, 0.5]].flatMap(([z, w]) => [1, -1].map((side) => ({ kind: 'truck', x: (1.2 - w / 2) * side, y: 0.5, z, r: 0.5, w, side })));
    sheet = { zf: -5.45, zr: 5.45, h: 4.46, low: () => 0.42, belt: () => 1.3, arches: [[-3.3, 0.5, 0.6], [2.85, 0.5, 0.6]], seams: [], handles: [], kind: 'bus' };
    info = { front: 5.62, rear: 5.57, half: 1.26, height: 4.45, head: [0.82, 0.84, -5.55], tail: [0.96, 1.1, 5.52] };
  }
  else if (LOCAL[type]) {
    const [build, o, i] = LOCAL[type];
    wheels = build(soup, region, lod, o);
    info = { ...i };
  }
  else if (TRAMS[type]) {
    const [o, i] = TRAMS[type];
    wheels = buildTram(soup, region, lod, o, far);
    info = { ...i };
    const L = o.old ? 4.2 : 6.6;
    sheet = { zf: -L, zr: L, h: 3.3, low: () => 0.42, belt: () => 1.3, arches: [], seams: [], handles: [], kind: 'tram' };
  }
  else if (TWO[type]) {
    const [base, o] = TWO[type];
    if (far) { farBike(soup, base, o); wheels = []; }
    else wheels = { moto: buildMoto, scooter: buildScooter, cub: buildCub }[base](soup, region, lod, o);
    info = { ...TWO_INFO[base] };
    if (o.load) Object.assign(info, { rear: max(info.rear, 1.2), half: 0.5 });
  }
  else if (type === 'bicycle') { wheels = buildBicycle(soup, region, lod); info = { front: 0.9, rear: 0.9, half: 0.28, height: 1.72, head: [0, 0.9, -0.46], tail: [0, 0.62, 0.45] }; }
  else {
    const spec = SPECS[type](region, scene);
    let shell;
    if (spec.cabin === null) {
      // buses build their own saloon
      shell = makeShell({ ...spec, cabin: undefined });
      soup.occlude = bodyAO(shell);
      soup.side = { zf: spec.zf, zr: spec.zr, h: spec.zTop + 0.08 };
      loft(soup, shell, lod);
      soup.side = null;
      carDetails(soup, shell, lod, shell.spec);
      for (const extra of spec.extras || []) extra(soup, shell, lod);
      soup.occlude = null;
    } else shell = buildCar(soup, spec, lod);
    wheels = spec.wheels;
    sheet = sheetInfo(shell, type === 'bus' ? 'bus' : type === 'van' || type === 'camper' || type === 'minivan' ? 'van' : type === 'keitruck' || type === 'songthaew' || type === 'bandPickup' ? 'truck' : 'car');
    const h = spec.head, t = spec.tail;
    info = {
      front: -spec.zf + 0.07, rear: spec.zr + 0.07, half: spec.half, height: spec.zTop,
      head: h ? [spec.half * (h[0] + h[1]) / 2, (h[2] + h[3]) / 2, spec.zf - 0.08] : null,
      tail: t ? [spec.half * min(0.85, (t[0] + t[1]) / 2), (t[2] + t[3]) / 2, spec.zr + 0.08] : null,
    };
  }
  const { body, glass } = soup.finish();
  return { body, glass, wheels, sheet, pedal: type === 'bicycle', ...info };
}

/* ================================ materials ================================ */
export const vehicleUniforms = {
  uNight: { value: 0 }, uTime: { value: 0 }, uLeft: { value: 0 },
};

const colors = TABLE.map(([hex, rough]) => { const c = new THREE.Color(hex); return new THREE.Vector4(c.r, c.g, c.b, rough); });
const props = TABLE.map(([, , metal, clear, mode, emit]) => new THREE.Vector4(metal, clear, mode, emit));

const VERT_PARS = /* glsl */`
attribute float part, ao, drv;
attribute vec4 limb;
attribute vec2 duv;
#ifdef VEHICLE_INSTANCE
attribute vec4 aPaint, aState;
attribute vec3 aPaint2;
attribute vec2 aExtra;
#else
const vec4 aPaint = vec4(.5, .5, .5, 0.), aState = vec4(0., 0., 0., 1.);
const vec3 aPaint2 = vec3(.5);
const vec2 aExtra = vec2(0.);
#endif
uniform vec4 uCol[${NPART}], uProp[${NPART}];
uniform float uNight, uTime, uLeft;
varying vec3 vVCol, vVEmit;
varying vec3 vVSurf;
varying vec2 vDuv;
varying vec2 vPic; // x: 1 atlas picture, 2 side sheet; y: baked occlusion

// the clothes people wear, picked by the vehicle's seed
vec3 vhWear(float k) {
  return k < .12 ? vec3(.62,.6,.56) : k < .22 ? vec3(.2,.34,.52) : k < .34 ? vec3(.017,.032,.07) : k < .44 ? vec3(.02,.021,.024)
    : k < .53 ? vec3(.3,.035,.03) : k < .61 ? vec3(.25,.27,.3) : k < .69 ? vec3(.07,.12,.055) : k < .77 ? vec3(.36,.22,.08)
    : k < .85 ? vec3(.55,.24,.27) : k < .92 ? vec3(.45,.37,.24) : vec3(.05,.16,.18);
}

#ifdef PEDAL
// hip, knee, ankle and pedal of one leg (y, z), knee solved from the bone lengths
void pedalPose(float id, float phase, out vec2 A, out vec2 B) {
  float a = phase + (id > 4.5 ? 3.14159265 : 0.);
  vec2 K = vec2(${BIKE.crankY}, ${BIKE.crankZ});
  vec2 pedal = K + ${BIKE.crank} * vec2(sin(a), -cos(a));
  vec2 hip = vec2(${BIKE.hipY}, ${BIKE.hipZ});
  vec2 ankle = pedal + vec2(.085, .045);
  vec2 d = ankle - hip;
  float dl = length(d), L = min(dl, ${(BIKE.thigh + BIKE.shin - 0.001).toFixed(3)});
  vec2 u = d / dl;
  float along = (${(BIKE.thigh ** 2 - BIKE.shin ** 2).toFixed(4)} + L * L) / (2. * L);
  float h = sqrt(max(0., ${(BIKE.thigh ** 2).toFixed(4)} - along * along));
  vec2 n = vec2(-u.y, u.x);
  if (n.y > 0.) n = -n;
  vec2 knee = hip + u * along + n * h;
  float which = mod(id - 1., 4.);
  if (which < .5) { A = hip; B = knee; }
  else if (which < 1.5) { A = knee; B = ankle; }
  else if (which < 2.5) { A = ankle; B = ankle + vec2(-.045, -.14); }
  else { A = K; B = pedal; }
}
#endif
`;

const VERT_MAIN = /* glsl */`
{
  int pi = int(part + .5);
  vec4 c = uCol[pi], q = uProp[pi];
  vec3 col = c.rgb;
  float rough = c.a, metal = q.x, clear = q.y;
  if (q.z > .5 && q.z < 1.5) { col = aPaint.rgb; metal = aPaint.a; rough = mix(.34, .27, aPaint.a); }
  else if (q.z > 1.5 && q.z < 2.5) col = aPaint2;
  else if (q.z > 2.5 && q.z < 3.5) col = vhWear(fract(aExtra.x * 7.13 + .37));
  else if (q.z > 4.5 && q.z < 5.5) {
    float k = fract(aExtra.x * 3.71 + .11);
    col = k < .38 ? vec3(.035,.06,.12) : k < .62 ? vec3(.014,.015,.018) : k < .8 ? vec3(.16,.13,.085)
        : k < .9 ? vec3(.07,.075,.085) : vec3(.09,.13,.2);
  }
  else if (q.z > 5.5 && q.z < 6.5) col = vhWear(fract(aExtra.x * 11.9 + .71));
  else if (q.z > 6.5 && q.z < 7.5) {
    float k = fract(aExtra.x * 5.3 + .23);
    col = k < .3 ? vec3(.55,.52,.48) : k < .5 ? vec3(.14,.25,.42) : k < .7 ? vec3(.5,.18,.24) : k < .85 ? vec3(.05,.055,.065) : vec3(.2,.3,.22);
  }
  // road grime low down
  float grime = 1. - smoothstep(.25, .75, position.y);
  if (q.z > .5 && q.z < 2.5) { col = mix(col, vec3(.09,.078,.065), grime * .22); rough = mix(rough, .7, grime * .5); clear *= 1. - grime * .6; }
  vec3 emit = vec3(0.);
  float on = smoothstep(.22, .45, uNight) * step(.5, aState.w);
  if (q.w > .5 && q.w < 1.5) emit = vec3(1., .93, .8) * (on * 3.2 + .12 * step(.5, aState.w));
  else if (q.w > 1.5 && q.w < 2.5) emit = vec3(1., .015, .01) * (on * .9 + aState.z * 2.2);
  else if (q.w > 2.5 && q.w < 4.5) {
    float ind = q.w < 3.5 ? aState.x : aState.y;
    emit = vec3(1., .42, .02) * ind * step(.5, fract(uTime * 1.55 + aExtra.x)) * 3.2;
  }
  else if (q.w > 4.5 && q.w < 5.5) emit = vec3(1., .55, .08) * (.35 + uNight * 1.3) * step(.5, aState.w);
  else if (q.w > 5.5) emit = vec3(1., .88, .66) * on * .5;
  vVCol = col * ao;
  vVEmit = emit;
  vVSurf = vec3(rough, metal, clear);
  float pic = 0.;
  if (duv.x >= 0.) pic = q.z > 3.5 ? 1. : (q.z > .5 && q.z < 2.5 ? 2. : 0.);
  vPic = vec2(pic, ao);
  vDuv = duv;
}
#include <begin_vertex>
// right hand drive in left hand traffic; nobody sits in a parked vehicle
if (drv > 0.) {
  transformed.x += uLeft * 2. * drv;
  if (aState.w < .5) transformed = vec3(0.);
}
if (drv < 0. && aState.w > .5) transformed = vec3(0.); // the side stand folds away
#ifdef PEDAL
if (limb.x > .5) {
  vec2 A, B;
  pedalPose(limb.x, aExtra.y, A, B);
  vec2 ax = normalize(B - A), px = vec2(-ax.y, ax.x);
  vec2 yz = A + (B - A) * limb.w + px * limb.z;
  float side = limb.x > 4.5 ? -1. : 1.;
  float lx = limb.x == 4. || limb.x == 8. ? .07 : mod(limb.x - 1., 4.) < .5 ? .105 : mod(limb.x - 1., 4.) < 1.5 ? .115 : .12;
  transformed = vec3(side * lx + limb.y, yz.x, yz.y);
  if (aState.w < .5) transformed = vec3(0.);
}
#endif
`;

const FRAG_PARS = /* glsl */`
uniform sampler2D uAtlas, uSide;
varying vec3 vVCol, vVEmit, vVSurf;
varying vec2 vDuv, vPic;
float vhHash(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 17543.31); }
float vhNoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(vhHash(i), vhHash(i + vec2(1., 0.)), f.x), mix(vhHash(i + vec2(0., 1.)), vhHash(i + vec2(1., 1.)), f.x), f.y); }
`;

// paint, or the picture that lies on it
const FRAG_COLOUR = /* glsl */`
diffuseColor.rgb = vVCol;
float vhDetail = 0., vhLamp = 1.;
{
  vec4 sheet = texture2D(uSide, vDuv), art = texture2D(uAtlas, vDuv);
  if (vPic.x > 1.5) {
    vhDetail = sheet.a;
    diffuseColor.rgb = mix(diffuseColor.rgb, sheet.rgb * vPic.y, sheet.a);
  } else if (vPic.x > .5) {
    if (art.a < .5) discard;
    diffuseColor.rgb = art.rgb * vPic.y;
    vhLamp = .25 + 2.2 * dot(art.rgb, vec3(.45, .4, .15));
  }
}
`;

// What surrounds the car shows in its paint and glass: open sky above, a ragged line of
// buildings and trees at eye level, dark ground below. It slides past as the car moves.
const FRAG_REFLECT = /* glsl */`
#include <lights_fragment_maps>
#ifdef RE_IndirectSpecular
{
  vec3 vhR = inverseTransformDirection(reflect(-geometryViewDir, geometryNormal), viewMatrix);
  vec3 vhP = cameraPosition + (vec4(-vViewPosition, 0.) * viewMatrix).xyz;
  vec2 vhQ = vec2(atan(vhR.x, vhR.z) * 4. + vhP.z * .09, vhP.z * .014);
  float vhN = vhNoise(vhQ) * .65 + vhNoise(vhQ * 3.3) * .35;
  float vhTop = .01 + .24 * vhN * vhN;
  float vhK = mix(1., .4 + .25 * vhNoise(vhQ * 9.), smoothstep(vhTop + .015, vhTop - .015, vhR.y));
  vhK = mix(vhK, .28 + .16 * vhNoise(vhP.xz * .8), smoothstep(.0, -.09, vhR.y));
  radiance *= vhK;
  #ifdef USE_CLEARCOAT
    clearcoatRadiance *= vhK;
  #endif
}
#endif
`;

function patch(material, glass, pedal, textures) {
  material.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, vehicleUniforms, { uCol: { value: colors }, uProp: { value: props } }, textures);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>\n${VERT_PARS}`)
      .replace('#include <begin_vertex>', VERT_MAIN);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\n${FRAG_PARS}`)
      .replace('#include <color_fragment>', FRAG_COLOUR)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(vVSurf.x, .55, vhDetail);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vVSurf.y * (1. - vhDetail);')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += vVEmit * vhLamp;')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n#ifdef USE_CLEARCOAT\nmaterial.clearcoat *= vVSurf.z * (1. - .8 * vhDetail);\n#endif')
      .replace('#include <lights_fragment_maps>', FRAG_REFLECT);
    if (glass) {
      // premultiplied: the tint dims what is behind, reflections are added on top
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <opaque_fragment>', `
          float fres = pow(1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.), 3.);
          float a = mix(.83, .97, fres);
          gl_FragColor = vec4(totalDiffuse * a + min(totalSpecular * 1.6, vec3(1.25)) + totalEmissiveRadiance, a);`)
        .replace('#include <fog_fragment>', `
          #ifdef USE_FOG
          float fogF = smoothstep(fogNear, fogFar, vFogDepth);
          gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor * gl_FragColor.a, fogF);
          #endif`);
    } else {
      // a sun glint must not bloom like a lamp that has been switched on
      sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>',
        'outgoingLight = min(outgoingLight - totalEmissiveRadiance, vec3(1.45)) + totalEmissiveRadiance;\n#include <opaque_fragment>');
    }
  };
  material.customProgramCacheKey = () => `vehicle2${glass ? '-glass' : ''}${pedal ? '-pedal' : ''}`;
}

export function makeVehicleMaterials({ instanced = true } = {}) {
  const atlas = decalAtlas(), blank = sideSheetBlank();
  const textures = (side) => ({ uAtlas: { value: atlas }, uSide: { value: side } });
  const make = (pedal, side = blank) => {
    const m = new THREE.MeshPhysicalMaterial({ clearcoat: 1, clearcoatRoughness: 0.16, envMapIntensity: 1.1 });
    m.defines = { ...m.defines };
    if (instanced) m.defines.VEHICLE_INSTANCE = '';
    if (pedal) m.defines.PEDAL = '';
    patch(m, false, pedal, textures(side));
    weather.weatherize?.(m);
    return m;
  };
  const glass = new THREE.MeshStandardMaterial({
    transparent: true, depthWrite: false, roughness: 0.04, metalness: 0,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  });
  glass.defines = { ...glass.defines };
  if (instanced) glass.defines.VEHICLE_INSTANCE = '';
  patch(glass, true, false, textures(blank));
  const wheel = new THREE.MeshStandardMaterial({});
  patch(wheel, false, false, textures(blank));
  wheel.customProgramCacheKey = () => 'vehicle2-wheel';
  weather.weatherize?.(wheel);
  // one material per vehicle type (same program) so that each can wear its own side sheet
  const forVehicle = (sheet, pedal) => {
    if (!sheet) return make(pedal);
    const texture = sideSheet(sheet);
    const material = make(pedal, texture);
    material.userData.sheet = texture;
    return material;
  };
  return { body: make(false), pedal: make(true), glass, wheel, forVehicle };
}

let blankSheet = null;
function sideSheetBlank() {
  if (!blankSheet) {
    blankSheet = new THREE.DataTexture(new Uint8Array(4), 1, 1);
    blankSheet.needsUpdate = true;
  }
  return blankSheet;
}

/* ================================ for scenery ================================ */
// Finished vehicles for a destination pack to stand by the road or run in a swarm of its own:
// wheels and colours baked per vertex, no instance attributes needed.
// opts: country, region, paint, paint2, metal, seed, lod (0 fine, 1 middle, 2 far), parked (nobody
// on or in it, lamps off), face (1 if the model should face +z), left (left hand traffic), x, z, ry
let bakedMats = null;
function bake(geo, { paint = '#b81d22', paint2 = '#e9e9e6', metal = 0.35, seed = 0.3, parked = false, face = -1, x = 0, z = 0, ry = 0 }) {
  if (face > 0) geo.rotateY(PI);
  if (ry) geo.rotateY(ry);
  if (x || z) geo.translate(x, 0, z);
  const c = new THREE.Color(paint), c2 = new THREE.Color(paint2);
  const n = geo.attributes.position.count;
  const fill = (name, values) => {
    const a = new Float32Array(n * values.length);
    for (let i = 0; i < n; i++) a.set(values, i * values.length);
    geo.setAttribute(name, new THREE.BufferAttribute(a, values.length));
  };
  fill('aPaint', [c.r, c.g, c.b, metal]);
  fill('aPaint2', [c2.r, c2.g, c2.b]);
  fill('aState', [0, 0, 0, parked ? 0 : 1]);
  fill('aExtra', [seed, 0]);
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  return geo;
}
function pieces(type, { country = 'vn', region = 'europe', lod = 0, left = false }) {
  bakedMats ||= makeVehicleMaterials();
  const v = buildVehicle(type, region, 'city', lod, left, country);
  const body = [v.body.clone()];
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  for (const w of v.wheels) {
    m.compose(new THREE.Vector3(w.x, w.y, w.z), q.setFromAxisAngle(up, w.side < 0 ? PI : 0), new THREE.Vector3(w.w, w.r, w.r));
    body.push(buildWheel(w.kind, Math.min(lod, 1)).applyMatrix4(m));
  }
  return { body, glass: v.glass?.clone() };
}
// one opaque [geometry, material] pair (glazing as dark gloss): goes into a Mesh or an InstancedMesh
export function vehiclePart(type, opts = {}) {
  const { body, glass } = pieces(type, opts);
  if (glass) {
    glass.attributes.part.array.fill(P.pane);
    body.push(glass);
  }
  return [bake(mergeGeometries(body), opts), bakedMats.body];
}
// several of them in one [geometry, material]: a row of parked bikes, say. list: [[type, opts], ...]
export function vehicleRow(list) {
  const geos = list.map(([type, opts]) => vehiclePart(type, opts)[0]);
  const geo = mergeGeometries(geos);
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  return [geo, bakedMats.body];
}
// a Group with see-through glazing, for a vehicle that is looked at close up
export function vehicleObject(type, opts = {}) {
  const { body, glass } = pieces(type, opts);
  const group = new THREE.Group();
  const mesh = new THREE.Mesh(bake(mergeGeometries(body), opts), bakedMats.body);
  mesh.castShadow = mesh.receiveShadow = true;
  group.add(mesh);
  if (glass) {
    const pane = new THREE.Mesh(bake(glass, opts), bakedMats.glass);
    pane.renderOrder = 3;
    group.add(pane);
  }
  return group;
}
