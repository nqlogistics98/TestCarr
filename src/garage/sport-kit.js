// Geometry helpers for the sport garage: curves, merged part buckets, surfaces, lathes,
// and a projector that drapes lamps, vents, stripes and panel gaps onto a finished shell.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const clamp01 = (t) => Math.min(1, Math.max(0, t));
export const mix = (a, b, t) => a + (b - a) * t;
export const linspace = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => (i === n ? b : a + ((b - a) * i) / n));

/** monotone cubic through [[z, value], ...], flat outside the range */
export function curve(keys) {
  const n = keys.length;
  if (n === 1) return () => keys[0][1];
  const d = [], m = [];
  for (let i = 0; i < n - 1; i++) d.push((keys[i + 1][1] - keys[i][1]) / (keys[i + 1][0] - keys[i][0]));
  for (let i = 0; i < n; i++) {
    if (i === 0) m.push(d[0]);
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

export const catmull = (p0, p1, p2, p3, t) => 0.5 * (2 * p1 + (p2 - p0) * t +
  (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t * t * t);

/* ---------- geometry basics ---------- */
export function indexed(g) {
  if (!g.index) g.setIndex([...Array(g.attributes.position.count).keys()]);
  return g;
}

/** position + normal (+ colour) only, so anything can be merged with anything */
export function clean(g) {
  g.deleteAttribute('uv');
  g.deleteAttribute('uv1');
  g.clearGroups();
  if (!g.attributes.normal) g.computeVertexNormals();
  return indexed(g);
}

export function tint(g, hex) {
  const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
}

/** make triangle winding agree with the vertex normals so front faces point outward */
export function orient(g) {
  const p = g.attributes.position, n = g.attributes.normal, idx = g.index.array;
  const a = V(), b = V(), c = V(), f = V(), m = V(), t = V();
  for (let i = 0; i < idx.length; i += 3) {
    a.fromBufferAttribute(p, idx[i]); b.fromBufferAttribute(p, idx[i + 1]); c.fromBufferAttribute(p, idx[i + 2]);
    f.subVectors(c, b).cross(t.subVectors(a, b));
    m.fromBufferAttribute(n, idx[i]).add(t.fromBufferAttribute(n, idx[i + 1])).add(t.fromBufferAttribute(n, idx[i + 2]));
    if (f.dot(m) < 0) { const s = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = s; }
  }
  return g;
}

export function buffer(pos, nor, idx) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(idx);
  return orient(g);
}

export function mirrorX(g) {
  const m = g.clone();
  m.scale(-1, 1, 1);
  const idx = m.index.array;
  for (let i = 0; i < idx.length; i += 3) { const s = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = s; }
  return m;
}

/** same shape turned inside out, for headliners and inner door skins */
export function inside(g, depth) {
  const m = g.clone();
  const p = m.attributes.position, n = m.attributes.normal;
  for (let i = 0; i < p.count; i++) {
    p.setXYZ(i, p.getX(i) - n.getX(i) * depth, p.getY(i) - n.getY(i) * depth, p.getZ(i) - n.getZ(i) * depth);
    n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i));
  }
  const idx = m.index.array;
  for (let i = 0; i < idx.length; i += 3) { const s = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = s; }
  return m;
}

// r = 0 gives a plain 12-triangle box; a rounded one costs about ten times that
export const box = (w, h, d, x = 0, y = 0, z = 0, r = 0.3, seg = 1) =>
  clean(r ? new RoundedBoxGeometry(w, h, d, seg, Math.min(w, h, d) * r) : new THREE.BoxGeometry(w, h, d)).translate(x, y, z);

export const cyl = (r0, r1, h, seg = 12, open = false) => clean(new THREE.CylinderGeometry(r0, r1, h, seg, 1, open));
export const sphere = (r, a = 16, b = 10) => clean(new THREE.SphereGeometry(r, a, b));
export const torus = (R, r, a = 8, b = 24, arc = Math.PI * 2) => clean(new THREE.TorusGeometry(R, r, a, b, arc));
export const disc = (r, seg = 24) => clean(new THREE.CircleGeometry(r, seg));
export const ring = (r0, r1, seg = 24) => clean(new THREE.RingGeometry(r0, r1, seg));

export const tube = (points, radius, segments = 32, radial = 6, closed = false) =>
  clean(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points, closed, 'centripetal'), segments, radius, radial, closed));

/** straight rod between two points */
export function rod(a, b, radius, seg = 6) {
  const d = b.clone().sub(a), len = d.length();
  const g = cyl(radius, radius, len, seg, true);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize()));
  return g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
}

/** lathe around the x axis; profile = [[radius, axial], ...] */
export function lathe(profile, segments = 32) {
  const g = new THREE.LatheGeometry(profile.map(([r, a]) => new THREE.Vector2(r, a)), segments);
  return clean(g).rotateZ(-Math.PI / 2);
}

export function extrude(points, depth, { bevel = 0, seg = 2, holes = [] } = {}) {
  const shape = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
  for (const h of holes) shape.holes.push(new THREE.Path(h.map(([x, y]) => new THREE.Vector2(x, y))));
  const g = new THREE.ExtrudeGeometry(shape, {
    depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: seg, curveSegments: 8,
  });
  return clean(g).translate(0, 0, -depth / 2);
}

/** smooth grid over fn(u, v) -> Vector3, normals from finite differences, facing `out(p)` */
export function surface(fn, us, vs, { out, ur, vr, offset = 0 } = {}) {
  const U = ur || [us[0], us[us.length - 1]], W = vr || [vs[0], vs[vs.length - 1]];
  const points = [], normals = [], pos = [], nor = [], idx = [];
  // the parametrisation keeps one handedness over a patch, so `out` only picks the side once
  let vote = 0;
  for (const u of us) {
    for (const v of vs) {
      const p = fn(u, v), n = normalAt(fn, u, v, U, W);
      if (out) {
        const o = out(p), l = o.length();
        if (l > 1e-9) vote += n.dot(o) / l;
      }
      points.push(p);
      normals.push(n);
    }
  }
  for (let i = 0; i < points.length; i++) {
    const n = normals[i], p = points[i];
    if (vote < 0) n.negate();
    p.addScaledVector(n, offset);
    pos.push(p.x, p.y, p.z);
    nor.push(n.x, n.y, n.z);
  }
  const cols = vs.length;
  for (let i = 0; i < us.length - 1; i++) {
    for (let j = 0; j < cols - 1; j++) {
      const a = i * cols + j, b = a + 1, c = a + cols, d = c + 1;
      idx.push(a, b, c, b, d, c);
    }
  }
  return buffer(pos, nor, idx);
}

export function normalAt(fn, u, v, [u0, u1], [v0, v1], depth = 0) {
  const e = 0.003;
  const du = fn(Math.min(u1, u + e), v).sub(fn(Math.max(u0, u - e), v));
  const dv = fn(u, Math.min(v1, v + e)).sub(fn(u, Math.max(v0, v - e)));
  const n = du.cross(dv);
  if (n.lengthSq() < 1e-16) {
    // collapsed edge: look further towards the middle of the patch
    if (depth >= 4) return n.set(0, 1, 0);
    return normalAt(fn, mix(u, (u0 + u1) / 2, 0.3), mix(v, (v0 + v1) / 2, 0.3), [u0, u1], [v0, v1], depth + 1);
  }
  return n.normalize();
}

/** sweep a closed or open 2D section [[side, up], ...] along a path; flat shaded edges */
export function sweep(path, section, { up = V(0, 1, 0), taper, caps = true } = {}) {
  const n = section.length, pos = [];
  path.forEach((p, i) => {
    const t = path[Math.min(path.length - 1, i + 1)].clone().sub(path[Math.max(0, i - 1)]).normalize();
    const side = t.clone().cross(up).normalize();
    const u = side.clone().cross(t).normalize();
    const k = taper ? taper(i / (path.length - 1)) : 1;
    for (const [a, b] of section) pos.push(p.x + side.x * a + u.x * b * k, p.y + side.y * a + u.y * b * k, p.z + side.z * a + u.z * b * k);
  });
  // one strip per edge of the section: smooth along the path, crisp where the section turns
  const out = [], idx2 = [], rows = path.length;
  const copy = (k) => out.push(pos[k * 3], pos[k * 3 + 1], pos[k * 3 + 2]);
  for (let j = 0; j < n - 1; j++) {
    const base = out.length / 3;
    for (let i = 0; i < rows; i++) { copy(i * n + j); copy(i * n + j + 1); }
    for (let i = 0; i < rows - 1; i++) {
      const a = base + i * 2, b = a + 1, c = a + 2, d = a + 3;
      idx2.push(a, c, b, b, c, d);
    }
  }
  if (caps) {
    for (const [row, flip] of [[0, false], [rows - 1, true]]) {
      const base = out.length / 3;
      for (let j = 0; j < n; j++) copy(row * n + j);
      for (let j = 1; j < n - 1; j++) idx2.push(...(flip ? [base, base + j + 1, base + j] : [base, base + j, base + j + 1]));
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(out, 3));
  g.setIndex(idx2);
  g.computeVertexNormals();
  return g;
}

/* ---------- part buckets ---------- */
export class Parts {
  constructor() { this.list = {}; }

  add(key, g, color) {
    if (!g) return g;
    clean(g);
    if (color !== undefined) tint(g, color);
    (this.list[key] ||= []).push(g);
    return g;
  }

  /** add a part and its mirror image on the other side of the car */
  both(key, g, color) {
    this.add(key, g, color);
    this.add(key, mirrorX(g));
    return g;
  }

  merge() {
    const res = {};
    for (const [key, list] of Object.entries(this.list)) {
      const colored = list.some((g) => g.attributes.color);
      if (colored) for (const g of list) if (!g.attributes.color) tint(g, '#ffffff');
      res[key] = mergeGeometries(list);
      if (!res[key]) throw new Error('cannot merge ' + key);
      for (const g of list) g.dispose();
    }
    return res;
  }
}

/* ---------- projector ---------- */
const CELL = 0.09;
const AXES = { x: [2, 1, 0], y: [0, 2, 1], z: [0, 1, 2] }; // [u, v, depth] component indices
// how coarsely a decal may be cut along u and v: bodywork bends much less along the car
const GRAIN = { x: [2.6, 1], y: [1.2, 2.4], z: [1.5, 1.2] };

export class Projector {
  /** axis: ray direction axis; geoms: the shell to drape things on */
  constructor(geoms, axis) {
    this.axis = AXES[axis];
    this.grain = GRAIN[axis];
    this.grid = new Map();
    this.tris = [];
    for (const g of geoms) {
      const p = g.attributes.position.array, n = g.attributes.normal.array, idx = g.index.array;
      for (let i = 0; i < idx.length; i += 3) {
        const t = [idx[i], idx[i + 1], idx[i + 2]].map((k) => [
          [p[k * 3], p[k * 3 + 1], p[k * 3 + 2]], [n[k * 3], n[k * 3 + 1], n[k * 3 + 2]],
        ]);
        const [iu, iv] = this.axis;
        const us = t.map((c) => c[0][iu]), vs = t.map((c) => c[0][iv]);
        const det = (us[1] - us[0]) * (vs[2] - vs[0]) - (us[2] - us[0]) * (vs[1] - vs[0]);
        if (Math.abs(det) < 1e-10) continue;
        const tri = { t, us, vs, det };
        for (let a = Math.floor(Math.min(...us) / CELL); a <= Math.floor(Math.max(...us) / CELL); a++) {
          for (let b = Math.floor(Math.min(...vs) / CELL); b <= Math.floor(Math.max(...vs) / CELL); b++) {
            const key = a * 4096 + b;
            let list = this.grid.get(key);
            if (!list) this.grid.set(key, (list = []));
            list.push(tri);
          }
        }
      }
    }
  }

  /** first surface seen from the `from` side (+1 or -1); null if the ray misses */
  hit(u, v, from) {
    const list = this.grid.get(Math.floor(u / CELL) * 4096 + Math.floor(v / CELL));
    if (!list) return null;
    const [iu, iv, id] = this.axis;
    let best = null, bd = -Infinity;
    for (const tri of list) {
      const { us, vs, det, t } = tri;
      const a = ((u - us[0]) * (vs[2] - vs[0]) - (us[2] - us[0]) * (v - vs[0])) / det;
      const b = ((us[1] - us[0]) * (v - vs[0]) - (u - us[0]) * (vs[1] - vs[0])) / det;
      if (a < -1e-5 || b < -1e-5 || a + b > 1 + 1e-5) continue;
      const c = 1 - a - b;
      const d = t[0][0][id] * c + t[1][0][id] * a + t[2][0][id] * b;
      if (d * from > bd) {
        bd = d * from;
        const p = [0, 0, 0], n = [0, 0, 0];
        p[iu] = u; p[iv] = v; p[id] = d;
        for (let k = 0; k < 3; k++) n[k] = t[0][1][k] * c + t[1][1][k] * a + t[2][1][k] * b;
        best = { p: V(...p), n: V(...n).normalize() };
      }
    }
    if (best && best.n.getComponent(id) * from < 0) best.n.negate();
    return best;
  }

  /** like hit, but walks towards `fallback` until something is found */
  near(u, v, from, fallback) {
    for (let k = 0; k <= 12; k++) {
      const h = this.hit(mix(u, fallback[0], k / 12), mix(v, fallback[1], k / 12), from);
      if (h) return h;
    }
    return null;
  }
}

/** a polygon in projector (u, v) space, draped on the shell and lifted by `offset` */
export function decal(proj, points, from, offset = 0.004, edge = 0.05) {
  const contour = points.map(([u, v]) => new THREE.Vector2(u, v));
  if (THREE.ShapeUtils.isClockWise(contour)) contour.reverse();
  let tris = THREE.ShapeUtils.triangulateShape(contour, []).map((f) => f.map((i) => contour[i].clone()));
  const [gu, gv] = proj.grain;
  const size = (a, b) => Math.hypot((a.x - b.x) / gu, (a.y - b.y) / gv);
  const out = [];
  while (tris.length) {
    const t = tris.pop();
    let k = -1, len = edge;
    for (let i = 0; i < 3; i++) {
      const l = size(t[i], t[(i + 1) % 3]);
      if (l > len) { len = l; k = i; }
    }
    if (k < 0) { out.push(t); continue; }
    const a = t[k], b = t[(k + 1) % 3], c = t[(k + 2) % 3];
    const m = a.clone().add(b).multiplyScalar(0.5);
    tris.push([a, m, c], [m, b, c]);
  }
  const center = contour.reduce((s, p) => s.add(p), new THREE.Vector2()).divideScalar(contour.length);
  const pos = [], nor = [], idx = [], seen = new Map();
  const vert = (p) => {
    const key = `${p.x.toFixed(5)},${p.y.toFixed(5)}`;
    let i = seen.get(key);
    if (i !== undefined) return i;
    const h = proj.near(p.x, p.y, from, [center.x, center.y]);
    if (!h) i = -1;
    else {
      const q = h.p.addScaledVector(h.n, offset);
      i = pos.length / 3;
      pos.push(q.x, q.y, q.z);
      nor.push(h.n.x, h.n.y, h.n.z);
    }
    seen.set(key, i);
    return i;
  };
  for (const t of out) {
    const f = t.map(vert);
    if (f.every((i) => i >= 0)) idx.push(...f);
  }
  return idx.length ? buffer(pos, nor, idx) : null;
}

/** points of a draped polyline in (u, v) space */
export function drape(proj, points, from, offset = 0.004, step = 0.04) {
  const res = [], nrm = [];
  for (let i = 0; i < points.length - 1; i++) {
    const [u0, v0] = points[i], [u1, v1] = points[i + 1];
    const n = Math.max(1, Math.ceil(Math.hypot(u1 - u0, v1 - v0) / step));
    for (let j = i ? 1 : 0; j <= n; j++) {
      const h = proj.hit(mix(u0, u1, j / n), mix(v0, v1, j / n), from);
      if (!h) continue;
      res.push(h.p.addScaledVector(h.n, offset));
      nrm.push(h.n);
    }
  }
  return { points: res, normals: nrm };
}

/** flat strip lying on the shell: panel gaps, pinstripes, lamp strips */
export function ribbon(proj, points, from, width = 0.008, offset = 0.0025, step = 0.035) {
  const { points: pts, normals } = drape(proj, points, from, offset, step);
  if (pts.length < 2) return null;
  const pos = [], nor = [], idx = [];
  pts.forEach((p, i) => {
    const t = pts[Math.min(pts.length - 1, i + 1)].clone().sub(pts[Math.max(0, i - 1)]).normalize();
    const w = t.cross(normals[i]).normalize().multiplyScalar(width / 2);
    for (const k of [1, -1]) {
      pos.push(p.x + w.x * k, p.y + w.y * k, p.z + w.z * k);
      nor.push(normals[i].x, normals[i].y, normals[i].z);
    }
    if (i) { const a = (i - 1) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  });
  return buffer(pos, nor, idx);
}

/** rounded moulding lying on the shell: chrome strips and surrounds */
export function moulding(proj, points, from, radius = 0.007, offset = 0.004, closed = false) {
  const list = closed ? [...points, points[0]] : points;
  const { points: pts } = drape(proj, list, from, offset, 0.05);
  if (pts.length < 2) return null;
  if (closed) pts.pop();
  return tube(pts, radius, Math.min(90, Math.max(8, pts.length)), 4, closed);
}

/** rounded polygon helper: cut every corner of a polygon */
export function rounded(points, r = 0.03, steps = 4) {
  const out = [];
  const n = points.length;
  for (let i = 0; i < n; i++) {
    const p = points[i], a = points[(i + n - 1) % n], b = points[(i + 1) % n];
    const la = Math.hypot(a[0] - p[0], a[1] - p[1]), lb = Math.hypot(b[0] - p[0], b[1] - p[1]);
    const ka = Math.min(0.45, r / la), kb = Math.min(0.45, r / lb);
    const p0 = [mix(p[0], a[0], ka), mix(p[1], a[1], ka)], p1 = [mix(p[0], b[0], kb), mix(p[1], b[1], kb)];
    for (let s = 0; s <= steps; s++) {
      const t = s / steps, q = 1 - t;
      out.push([q * q * p0[0] + 2 * q * t * p[0] + t * t * p1[0], q * q * p0[1] + 2 * q * t * p[1] + t * t * p1[1]]);
    }
  }
  return out;
}

export const ellipse = (cx, cy, rx, ry, n = 24) =>
  Array.from({ length: n }, (_, i) => [cx + rx * Math.cos((i / n) * Math.PI * 2), cy + ry * Math.sin((i / n) * Math.PI * 2)]);
