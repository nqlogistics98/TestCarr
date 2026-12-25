// Road vehicles for the traffic, built from code: lofted bodies, riders and wheels.
// Front is -z, tyres touch y = 0, +x is the vehicle's right hand side.
// Every vehicle type is one opaque geometry plus one glass geometry, coloured per
// vertex by a "part" index, so a whole type draws as instances in two calls.
import * as THREE from 'three';
import { toCreasedNormals, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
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
};
// colour, roughness, metalness, clearcoat, colour source (1 paint, 2 second paint, 3 clothes), light kind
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
  ['#222c3d', 0.9, 0.0, 0, 0, 0], // trousers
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
    const soft = new Set([P.skin, P.cloth, P.denim, P.hair, P.helmet, P.rubber]);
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
      soup.box(0.12, 0.5, 0.16, x * side, y, z, P.gloss);
      soup.box(0.008, 0.4, 0.1, x * side, y, z + 0.083, P.chrome);
      soup.tube([[(x - arm) * side, y + 0.34, z + 0.12], [x * side, y + 0.3, z]], 0.018, P.matte, 4);
      soup.tube([[(x - arm) * side, y - 0.3, z + 0.12], [x * side, y - 0.26, z]], 0.018, P.matte, 4);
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
// spine from hips to the base of the neck: waist, chest and sloping shoulders
function torso(soup, hip, chest, lod, part = P.cloth) {
  const rows = [[-0.07, 0.11, 0.085], [0.05, 0.165, 0.122], [0.27, 0.138, 0.102], [0.5, 0.155, 0.116], [0.73, 0.188, 0.13], [0.91, 0.208, 0.116], [1.03, 0.175, 0.097], [1.11, 0.082, 0.07]];
  soup.stack(rows.filter((_, i) => !lod || i % 2 === 1 || i === 0).map(([t, rx, rz]) => [lerp3(hip, chest, t), rx, rz]), part, lod ? 8 : 16);
}
// an arm or leg: thick at the root, rounded at the joint, slim at the end
function limb(soup, a, b, c, radii, part, lod) {
  const [r0, r1, r2] = radii;
  const path = [a, lerp3(a, b, 0.45), lerp3(a, b, 0.88), lerp3(lerp3(a, b, 0.97), lerp3(b, c, 0.03), 0.5), lerp3(b, c, 0.12), lerp3(b, c, 0.55), c];
  const radius = [r0, mix(r0, r1, 0.35), r1 * 1.02, r1 * 1.06, r1, mix(r1, r2, 0.45), r2];
  if (lod) soup.tube([a, b, c], radii, part, 5);
  else soup.tube(path, radius, part, 10);
}
function shoe(soup, [x, y, z], lod, part = P.matte) {
  soup.loftZ([[z + 0.085, y + 0.005, 0.04, 0.045, x], [z + 0.02, y - 0.005, 0.056, 0.056, x], [z - 0.08, y - 0.022, 0.054, 0.038, x], [z - 0.14, y - 0.03, 0.038, 0.025, x]], part, lod ? 6 : 10);
}
function glove(soup, [x, y, z], lod, part) {
  soup.ball([x, y, z], 0.038, 0.032, 0.052, part, lod ? 6 : 8, lod ? 4 : 6);
  if (!lod) soup.tube([[x, y - 0.005, z + 0.01], [x - Math.sign(x || 1) * 0.04, y - 0.022, z - 0.018]], 0.013, part, 5);
}
// a bare head with a face that reads at a few metres: jaw, nose, ears, eyes, hair
function face(soup, x, y, z, lod) {
  soup.stack([[[x, y - 0.105, z - 0.022], 0.03, 0.03], [[x, y - 0.075, z - 0.012], 0.062, 0.072], [[x, y - 0.02, z], 0.082, 0.096], [[x, y + 0.045, z + 0.008], 0.084, 0.098], [[x, y + 0.095, z + 0.012], 0.055, 0.068]], P.skin, lod ? 8 : 14);
  soup.ball([x, y + 0.028, z + 0.024], 0.098, 0.096, 0.108, P.hair, lod ? 8 : 14, lod ? 4 : 7, PI * 0.56);
  soup.ball([x, y - 0.005, z + 0.052], 0.078, 0.085, 0.062, P.hair, lod ? 6 : 10, lod ? 4 : 6);
  if (lod) return;
  soup.tube([[x, y + 0.004, z - 0.093], [x, y - 0.034, z - 0.11]], [0.011, 0.016], P.skin, 6);
  for (const s of [-1, 1]) {
    soup.ball([x + s * 0.084, y - 0.012, z + 0.012], 0.012, 0.028, 0.018, P.skin, 6, 4);
    soup.ball([x + s * 0.031, y + 0.008, z - 0.092], 0.012, 0.0075, 0.006, P.hair, 6, 4);
  }
}
// full face motorcycle helmet with a dark visor
function fullFace(soup, x, y, z, lod) {
  soup.ball([x, y + 0.012, z + 0.006], 0.128, 0.13, 0.142, P.helmet, lod ? 12 : 22, lod ? 8 : 15);
  soup.loftZ([[z - 0.128, y - 0.07, 0.048, 0.026, x], [z - 0.1, y - 0.066, 0.094, 0.046, x], [z - 0.03, y - 0.06, 0.112, 0.058, x]], P.helmet, lod ? 8 : 14);
  const visor = new THREE.SphereGeometry(1, lod ? 10 : 18, lod ? 3 : 6, PI * 1.1, PI * 0.8, PI * 0.36, PI * 0.25).scale(0.1335, 0.136, 0.149).translate(x, y + 0.012, z + 0.006);
  soup.geo(visor, P.pane);
  if (!lod) soup.stack([[[x, y - 0.13, z + 0.005], 0.088, 0.1], [[x, y - 0.09, z + 0.005], 0.11, 0.122]], P.matte, 14);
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
    const [w, ph, name] = { eu: [0.26, 0.11, 'plate_eu'], us: [0.155, 0.15, 'plate_us'], jp: [0.165, 0.165, 'plate_jp'], kei: [0.165, 0.165, 'plate_kei'] }[kind];
    for (const [dir, y] of [[-1, yf], [1, yr]]) label(soup, shell, dir, w, y - ph / 2, y + ph / 2, P.sticker, name, { offset: 0.032, nu: 2, nv: 1 });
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
      extras: [bumper(0.44, 0.68, P.matte, 0.05), (soup, shell, lod) => {
        // the back: window, high-level lamps and the engine bay louvres
        const nu = lod ? 2 : 4;
        label(soup, shell, 1, 1.03, 1.62, 2.7, P.pane, 'window', { offset: 0.022, nu: nu * 2, nv: 4 });
        endPatch(soup, shell, 1, [[0, 0.74], [0.86, 0.74], [0.86, 1.3], [0, 1.3]], P.matte, { offset: 0.014, nu, nv: 2 });
        if (!lod) for (const y of [0.86, 0.98, 1.1]) endPatch(soup, shell, 1, [[0, y], [0.8, y], [0.8, y + 0.035], [0, y + 0.035]], P.steel, { offset: 0.022, nu, nv: 1 });
        endPatch(soup, shell, 1, [[0.62, 2.8], [0.82, 2.8], [0.82, 2.9], [0.62, 2.9]], P.tail, { offset: 0.016, nu: 1, nv: 1 });
        // destination board, windscreen base, mirrors on horns
        endPatch(soup, shell, -1, [[0, 2.66], [0.82, 2.66], [0.8, 2.96], [0, 2.98]], P.matte, { offset: 0.02, nu: 5, nv: 2 });
        const dashes = lod ? [[-0.55, 0.55]] : [[-0.66, -0.5], [-0.44, -0.3], [-0.2, 0.02], [0.08, 0.2], [0.26, 0.5], [0.56, 0.66]];
        for (const [a, b] of dashes) {
          const z = shell.endZ(0.3, 2.81, -1) - 0.045;
          soup.face([a, 2.75, z], [b, 2.75, z], [b, 2.87, z], [a, 2.87, z], P.sign, [0, 0, -1]);
        }
        endPatch(soup, shell, -1, [[0, 0.95], [1.1, 0.95], [1.1, 1.06], [0, 1.06]], P.gloss, { offset: 0.012, nu: 5, nv: 1 });
        for (const side of [1, -1]) {
          soup.tube([[1.1 * side, 2.85, -5.45], [1.36 * side, 2.8, -5.95], [1.42 * side, 2.45, -6.02]], 0.028, P.matte, 5);
          soup.rbox(1.34 * side - 0.08, 1.34 * side + 0.08, 2.0, 2.45, -6.1, -5.96, 0.05, P.matte);
        }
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

function buildMoto(soup, region, lod) {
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
  soup.box(0.17, 0.13, 0.008, 0, 0.64, 1.03, region.plate === 'jp' ? P.plate : P.plateY, -0.3);
  soup.tube([[0, 0.8, 0.9], [0, 0.66, 1.02]], 0.012, P.matte, 4, false);
  standLeg(soup, [-0.1, 0.34, 0.14], [-0.27, 0.005, 0.2]);

  // rider
  soup.driver = 0.0001;
  const hip = [0, 0.93, 0.25], chest = [0, 1.37, -0.02];
  torso(soup, hip, chest, lod);
  soup.tube([[0, 1.37, -0.02], [0, 1.47, -0.075]], 0.068, P.matte, 8, false);
  fullFace(soup, 0, 1.55, -0.11, lod);
  for (const s of [-1, 1]) {
    soup.ball([0.175 * s, 1.335, -0.005], 0.072, 0.066, 0.075, P.cloth, lod ? 6 : 10, lod ? 4 : 7);
    limb(soup, [0.195 * s, 1.33, -0.01], [0.3 * s, 1.13, -0.08], [0.345 * s, 1.062, -0.28], [0.064, 0.048, 0.035], P.cloth, lod);
    glove(soup, [0.355 * s, 1.056, -0.315], lod, P.matte);
  }
  riderLegs(soup, 0.1, hip, [0.2, 0.8, -0.2], [0.205, 0.43, -0.01], lod);
  soup.driver = 0;
  return [
    { kind: 'moto', x: 0, y: 0.31, z: -0.72, r: 0.31, w: 0.11, side: 1 },
    { kind: 'moto', x: 0, y: 0.31, z: 0.72, r: 0.31, w: 0.15, side: 1 },
  ];
}

function buildScooter(soup, region, lod) {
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
  soup.box(0.16, 0.12, 0.008, 0, 0.51, 0.91, region.plate === 'jp' ? P.plate : P.plateY, -0.22);
  soup.guard(0.56, 0.23, 0.29, 0.45, 0.85, 0.07, P.matte, lod ? 4 : 8);
  standLeg(soup, [-0.09, 0.26, 0.12], [-0.23, 0.005, 0.18]);

  // rider
  soup.driver = 0.0001;
  const hip = [0, 0.855, 0.37], chest = [0, 1.32, 0.25];
  torso(soup, hip, chest, lod);
  soup.tube([[0, 1.32, 0.245], [0, 1.42, 0.205]], 0.055, P.skin, 8, false);
  face(soup, 0, 1.505, 0.18, lod);
  soup.ball([0, 1.535, 0.19], 0.124, 0.115, 0.134, P.helmet, lod ? 10 : 18, lod ? 6 : 10, PI * 0.6);
  for (const s of [-1, 1]) {
    soup.ball([0.172 * s, 1.29, 0.26], 0.07, 0.065, 0.072, P.cloth, lod ? 6 : 10, lod ? 4 : 7);
    limb(soup, [0.19 * s, 1.28, 0.255], [0.28 * s, 1.07, 0.08], [0.29 * s, 1.07, -0.34], [0.062, 0.045, 0.032], P.cloth, lod);
    glove(soup, [0.3 * s, 1.066, -0.385], lod, P.skin);
  }
  riderLegs(soup, 0.1, hip, [0.135, 0.83, -0.08], [0.13, 0.43, -0.19], lod);
  soup.driver = 0;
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

// what the side sheet needs to know about a shell
function sheetInfo(shell, kind) {
  const s = shell.spec;
  return { zf: s.zf, zr: s.zr, h: s.zTop + 0.08, low: shell.low, belt: shell.belt, arches: s.arches, seams: s.seams, handles: s.handles, rail: s.rail, kind };
}

// Returns { body, glass, wheels, front, rear, half, height, head, tail, kingpin, sheet }
// left: left-hand traffic, which puts the bus doors on the other side
export function buildVehicle(type, regionId, scene, lod, left = regionId === 'japan') {
  const region = { id: regionId, plate: PLATES[regionId], left };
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
  if (lod === 2) lod = 1;
  if (type === 'boxtruck') { truck(buildBoxTruck(soup, region, lod)); info = { front: 3.75, rear: 3.7, half: 1.26, height: 3.5, head: [0.9, 0.94, -3.75], tail: [0.92, 0.82, 3.7] }; }
  else if (type === 'tractorUS') { truck(buildTractorUS(soup, region, lod)); info = { front: 4.05, rear: 3.6, half: 1.25, height: 3.65, head: [0.98, 1.3, -3.8], tail: [0.85, 0.95, 3.6], kingpin: 2.3 }; }
  else if (type === 'tractorEU') { truck(buildTractorEU(soup, region, lod)); info = { front: 3.05, rear: 2.2, half: 1.26, height: 3.98, head: [0.98, 0.99, -3.08], tail: [0.82, 0.92, 2.2], kingpin: 1.0 }; }
  else if (type === 'trailer') { wheels = buildTrailer(soup, region, lod); info = { front: 1.1, rear: 12.35, half: 1.29, height: 4.0, head: null, tail: [0.95, 0.86, 12.28] }; }
  else if (type === 'moto') { wheels = buildMoto(soup, region, lod); info = { front: 1.08, rear: 1.08, half: 0.42, height: 1.75, head: [0, 0.93, -0.66], tail: [0, 0.82, 0.95] }; }
  else if (type === 'scooter') { wheels = buildScooter(soup, region, lod); info = { front: 0.92, rear: 0.95, half: 0.38, height: 1.72, head: [0, 1.03, -0.62], tail: [0, 0.66, 0.9] }; }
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
    sheet = sheetInfo(shell, type === 'bus' ? 'bus' : type === 'van' || type === 'camper' || type === 'minivan' ? 'van' : type === 'keitruck' ? 'truck' : 'car');
    const h = spec.head, t = spec.tail;
    info = {
      front: -spec.zf + 0.07, rear: spec.zr + 0.07, half: spec.half, height: spec.zTop,
      head: h ? [spec.half * (h[0] + h[1]) / 2, (h[2] + h[3]) / 2, spec.zf - 0.08] : null,
      tail: t ? [spec.half * min(0.85, (t[0] + t[1]) / 2), (t[2] + t[3]) / 2, spec.zr + 0.08] : null,
    };
  }
  const { body, glass } = soup.finish();
  return { body, glass, wheels, sheet, ...info };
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
  else if (q.z > 2.5) {
    float k = fract(aExtra.x * 7.13 + .37);
    col = k < .2 ? vec3(.017,.032,.07) : k < .4 ? vec3(.02,.021,.024) : k < .55 ? vec3(.22,.028,.022)
        : k < .7 ? vec3(.25,.27,.3) : k < .85 ? vec3(.045,.085,.05) : vec3(.3,.17,.06);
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
