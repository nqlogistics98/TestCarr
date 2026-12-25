// Small modelling kit for the hand-built vehicles: smooth lofts, swept tubes, lathed parts,
// material bins that merge into very few draw calls, wheels and the contact shadow.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const mix = (a, b, t) => a + (b - a) * t;
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const linspace = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);

/* ---------- palette: [colour, roughness, metalness] ---------- */
export const PAL = {
  chrome: ['#e3e6ea', 0.07, 1],
  alu: ['#aeb2b8', 0.34, 0.92],
  steel: ['#5f636a', 0.38, 0.88],
  gun: ['#2b2d31', 0.33, 0.8],
  titanium: ['#8f877c', 0.32, 0.95],
  brass: ['#b08d57', 0.3, 1],
  black: ['#0d0e10', 0.32, 0.25],
  satin: ['#141517', 0.55, 0.15],
  matte: ['#151517', 0.86, 0],
  rubber: ['#111113', 0.93, 0],
  tyre: ['#16161a', 0.82, 0],
  leather: ['#17120f', 0.5, 0],
  tan: ['#5a3520', 0.55, 0],
  vinyl: ['#241f1e', 0.42, 0],
  white: ['#e8e6df', 0.45, 0],
  ivory: ['#d8ceb0', 0.5, 0],
  red: ['#9c1016', 0.35, 0.1],
  amber: ['#c96a0e', 0.25, 0.1],
  wood: ['#7a4c25', 0.55, 0],
  seat: ['#2b3340', 0.9, 0],
  interior: ['#3a3734', 0.85, 0],
};
const mat3 = (m) => (typeof m === 'string' ? PAL[m] : m);

/* ---------- geometry bins ---------- */
const KEEP = { pbr: ['position', 'normal', 'color', 'rm'], paint: ['position', 'normal'], paint2: ['position', 'normal'], glass: ['position', 'normal'], lamp: ['position', 'normal', 'color'], decal: ['position', 'normal', 'uv'], led: ['position', 'normal', 'uv'] };

function prepare(g, bin, material) {
  if (!g.index) g.setIndex([...Array(g.attributes.position.count).keys()]);
  g.clearGroups();
  if (!g.attributes.normal) g.computeVertexNormals();
  const n = g.attributes.position.count;
  if (bin === 'pbr') {
    const [hex, rough, metal] = mat3(material || 'satin');
    const c = new THREE.Color(hex);
    const col = new Float32Array(n * 3), rm = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) { col.set([c.r, c.g, c.b], i * 3); rm.set([rough, metal], i * 2); }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setAttribute('rm', new THREE.BufferAttribute(rm, 2));
  } else if (bin === 'lamp') {
    const col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) col.set(material, i * 3); // linear, may exceed 1 for glowing parts
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  }
  for (const name of Object.keys(g.attributes)) if (!KEEP[bin].includes(name)) g.deleteAttribute(name);
  g.morphAttributes = {};
  return g;
}

export class Parts {
  constructor() { this.bins = {}; }

  add(g, bin = 'pbr', material) {
    if (Array.isArray(g)) { for (const x of g) this.add(x, bin, material); return this; }
    (this.bins[bin] ??= []).push(prepare(g, bin, material));
    return this;
  }

  // the same part on both sides of the centre plane
  both(g, bin, material) {
    const list = Array.isArray(g) ? g : [g];
    for (const x of list) {
      const m = mirrorX(x.clone());
      this.add(x, bin, material).add(m, bin, material);
    }
    return this;
  }

  pbr(g, material) { return this.add(g, 'pbr', material); }
  paint(g) { return this.add(g, 'paint'); }
  glass(g) { return this.add(g, 'glass'); }
  lamp(g, rgb) { return this.add(g, 'lamp', rgb); }

  build() {
    const out = {};
    for (const [bin, list] of Object.entries(this.bins)) {
      out[bin] = mergeGeometries(list);
      if (!out[bin]) throw new Error('garage: cannot merge ' + bin);
    }
    return out;
  }
}

export function mirrorX(g) {
  g.scale(-1, 1, 1);
  const idx = g.index ? g.index.array : null;
  if (idx) for (let i = 0; i < idx.length; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; }
  return g;
}

export const move = (g, x = 0, y = 0, z = 0) => g.translate(x, y, z);

/* ---------- basic solids ---------- */
export function box(w, h, d, x = 0, y = 0, z = 0, r = 0.2, seg = Math.max(w, h, d) > 0.2 ? 2 : 1) {
  // edges finer than a few millimetres cannot be seen, so thin parts stay plain boxes
  const radius = Math.min(w, h, d) < 0.022 ? 0 : Math.min(w, h, d) * Math.min(r, 0.49);
  const g = radius > 0.0005 ? new RoundedBoxGeometry(w, h, d, seg, radius) : new THREE.BoxGeometry(w, h, d);
  return g.translate(x, y, z);
}

export function cyl(r1, r2, h, seg = 16, { x = 0, y = 0, z = 0, axis = 'y', open = false } = {}) {
  const g = new THREE.CylinderGeometry(r1, r2, h, seg, 1, open);
  if (axis === 'x') g.rotateZ(-Math.PI / 2);
  if (axis === 'z') g.rotateX(Math.PI / 2);
  return g.translate(x, y, z);
}

export const sphere = (r, x = 0, y = 0, z = 0, ws = 16, hs = 12) => new THREE.SphereGeometry(r, ws, hs).translate(x, y, z);

export const torus = (r, t, seg = 32, rs = 8, arc = Math.PI * 2) => new THREE.TorusGeometry(r, t, rs, seg, arc);

// profile = [[radius, along], ...] revolved; the axis ends up along +x ('x'), +y or +z
export function lathe(profile, segments = 32, axis = 'x') {
  const g = new THREE.LatheGeometry(profile.map(([r, a]) => new THREE.Vector2(Math.max(r, 0), a)), segments);
  if (axis === 'x') g.rotateZ(-Math.PI / 2);
  if (axis === 'z') g.rotateX(Math.PI / 2);
  return g;
}

// flat polygon extruded to `depth`; plane 'xy' extrudes along z, 'zy' along x, 'xz' along y
export function extrude(points, depth, { plane = 'xy', bevel = 0.004, seg = 2, holes = [], curve = 4 } = {}) {
  const v2 = ([a, b]) => new THREE.Vector2(a, b);
  const shape = new THREE.Shape(points.map(v2));
  for (const h of holes) shape.holes.push(new THREE.Path(h.map(v2)));
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.001, depth - bevel * 2), bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel,
    bevelSegments: seg, bevelOffset: -bevel, curveSegments: curve,
  });
  g.translate(0, 0, -Math.max(0.001, depth - bevel * 2) / 2);
  if (plane === 'zy') { g.rotateY(-Math.PI / 2); }
  if (plane === 'xz') g.rotateX(Math.PI / 2);
  return g;
}

// rounded outline for extrude(): list of [x, y, radius]
export function rounded(corners, steps = 6) {
  const out = [];
  const n = corners.length;
  for (let i = 0; i < n; i++) {
    const [x, y, r = 0] = corners[i];
    if (!r) { out.push([x, y]); continue; }
    const [px, py] = corners[(i + n - 1) % n], [nx, ny] = corners[(i + 1) % n];
    const l0 = Math.hypot(px - x, py - y), l1 = Math.hypot(nx - x, ny - y);
    const d = Math.min(r, l0 * 0.49, l1 * 0.49);
    const ax = x + ((px - x) / l0) * d, ay = y + ((py - y) / l0) * d;
    const bx = x + ((nx - x) / l1) * d, by = y + ((ny - y) / l1) * d;
    for (let k = 0; k <= steps; k++) {
      const t = k / steps, u = 1 - t;
      out.push([u * u * ax + 2 * u * t * x + t * t * bx, u * u * ay + 2 * u * t * y + t * t * by]);
    }
  }
  return out;
}

/* ---------- surfaces ---------- */
export function grid(rows, { closedU = false, flip = false } = {}) {
  // rows[i][j] = Vector3; produces an indexed grid with smooth normals
  const nu = rows.length, nv = rows[0].length;
  const pos = new Float32Array(nu * nv * 3), idx = [];
  rows.forEach((r, i) => r.forEach((p, j) => pos.set([p.x, p.y, p.z], (i * nv + j) * 3)));
  for (let i = 0; i < nu - (closedU ? 0 : 1); i++) {
    for (let j = 0; j < nv - 1; j++) {
      const a = i * nv + j, b = a + 1, c = ((i + 1) % nu) * nv + j, d = c + 1;
      if (flip) idx.push(a, b, c, b, d, c); else idx.push(a, c, b, b, c, d);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// turn triangles so that they face away from `from` (a point inside the shape)
export function faceAway(g, from) {
  const p = g.attributes.position, idx = g.index.array;
  const a = V(), b = V(), c = V(), n = V(), m = V(), e = V();
  let score = 0;
  for (let i = 0; i < idx.length; i += 3) {
    a.fromBufferAttribute(p, idx[i]); b.fromBufferAttribute(p, idx[i + 1]); c.fromBufferAttribute(p, idx[i + 2]);
    n.subVectors(b, a).cross(e.subVectors(c, a));
    m.copy(a).add(b).add(c).multiplyScalar(1 / 3);
    score += n.dot(m.sub(typeof from === 'function' ? from(m) : from));
  }
  if (score < 0) {
    for (let i = 0; i < idx.length; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; }
    g.computeVertexNormals();
  }
  return g;
}

// parametric patch fn(u, v) with u, v in [0, 1]
export function patch(fn, nu, nv, from) {
  const rows = [];
  for (let i = 0; i <= nu; i++) rows.push(Array.from({ length: nv + 1 }, (_, j) => fn(i / nu, j / nv)));
  const g = grid(rows);
  return from ? faceAway(g, from) : g;
}

// monotone cubic through keys [[t, value], ...]
export function curve(keys) {
  const n = keys.length;
  if (n === 1) return () => keys[0][1];
  const d = [], m = [];
  for (let i = 0; i < n - 1; i++) d.push((keys[i + 1][1] - keys[i][1]) / (keys[i + 1][0] - keys[i][0] || 1e-6));
  for (let i = 0; i < n; i++) {
    if (i === 0) m.push(d[0]);
    else if (i === n - 1) m.push(d[n - 2]);
    else m.push(d[i - 1] * d[i] <= 0 ? 0 : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i]));
  }
  return (t) => {
    if (t <= keys[0][0]) return keys[0][1];
    if (t >= keys[n - 1][0]) return keys[n - 1][1];
    let i = 0;
    while (t > keys[i + 1][0]) i++;
    const h = keys[i + 1][0] - keys[i][0], s = (t - keys[i][0]) / h, s2 = s * s, s3 = s2 * s;
    return (2 * s3 - 3 * s2 + 1) * keys[i][1] + (s3 - 2 * s2 + s) * h * m[i] + (-2 * s3 + 3 * s2) * keys[i + 1][1] + (s3 - s2) * h * m[i + 1];
  };
}

const catmull = (p0, p1, p2, p3, t) => 0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t * t * t);

/**
 * Length-wise loft of a cross-section that is symmetric about x = 0.
 * stations: [[z, [[x, y], ...]], ...] with the same number of points; points run from the top
 * centre (x = 0) round the right side to the bottom. `crease` lists point indices that stay sharp.
 * Returns the full two-sided surface; `caps` closes the two ends.
 */
export function loft(stations, { nz = 40, sub = 4, crease = [], caps = true, z0, z1, from } = {}) {
  const count = stations[0][1].length;
  const fx = [], fy = [];
  for (let j = 0; j < count; j++) {
    fx.push(curve(stations.map(([z, p]) => [z, p[j][0]])));
    fy.push(curve(stations.map(([z, p]) => [z, p[j][1]])));
  }
  const za = z0 ?? stations[0][0], zb = z1 ?? stations[stations.length - 1][0];
  const half = (z) => {
    const k = fx.map((f, j) => [f(z), fy[j](z)]);
    const out = [];
    const cuts = [0, ...crease, count - 1];
    for (let c = 0; c < cuts.length - 1; c++) {
      const a = cuts[c], b = cuts[c + 1];
      const get = (i) => {
        if (i < a) return a === 0 ? [-k[1][0], k[1][1]] : [2 * k[a][0] - k[a + 1][0], 2 * k[a][1] - k[a + 1][1]];
        if (i > b) return b === count - 1 && Math.abs(k[b][0]) < 1e-4 ? [-k[b - 1][0], k[b - 1][1]] : [2 * k[b][0] - k[b - 1][0], 2 * k[b][1] - k[b - 1][1]];
        return k[i];
      };
      const pts = [];
      for (let i = a; i < b; i++) {
        for (let s = 0; s < sub; s++) {
          const t = s / sub;
          const p0 = get(i - 1), p1 = get(i), p2 = get(i + 1), p3 = get(i + 2);
          pts.push([catmull(p0[0], p1[0], p2[0], p3[0], t), catmull(p0[1], p1[1], p2[1], p3[1], t)]);
        }
      }
      pts.push(k[b]);
      out.push(pts);
    }
    return out;
  };
  const zs = linspace(za, zb, nz);
  const rows = zs.map(half);
  const geos = [];
  const panels = rows[0].length;
  for (let c = 0; c < panels; c++) {
    for (const s of [1, -1]) {
      const g = grid(rows.map((r, i) => r[c].map(([x, y]) => V(x * s, y, zs[i]))), { flip: s < 0 });
      geos.push(g);
    }
  }
  // make them all look outwards from the axis of the section
  const axis = (p) => {
    const r = half(clamp(p.z, za, zb));
    let lo = Infinity, hi = -Infinity;
    for (const panel of r) for (const [, y] of panel) { lo = Math.min(lo, y); hi = Math.max(hi, y); }
    return V(0, (lo + hi) / 2, p.z);
  };
  for (const g of geos) faceAway(g, from || axis);
  if (caps) {
    for (const [z, dir] of [[za, -1], [zb, 1]]) {
      const r = half(z).flat();
      const ring = [...r, ...r.slice().reverse().map(([x, y]) => [-x, y])];
      let cy = 0;
      for (const [, y] of ring) cy += y / ring.length;
      const inner = [1, 0.82, 0.45, 0].map((f, k) => ring.map(([x, y]) => V(x * f, cy + (y - cy) * f, z + dir * [0, 0.012, 0.018, 0.02][k] * (caps === 'flat' ? 0 : 1))));
      const g = grid(inner);
      faceAway(g, V(0, cy, z - dir));
      geos.push(g);
    }
  }
  return mergeGeometries(geos);
}

/* ---------- swept tubes ---------- */
/**
 * Tube along a path. radius: number or (t) => number, or (t) => [rx, ry] for oval sections.
 * straight: true follows the points with straight runs and small bends.
 */
export function tube(points, radius, { seg = 32, radial = 10, caps = true, straight = false, closed = false, up } = {}) {
  let path;
  if (straight) {
    path = new THREE.CurvePath();
    const r = 0.035;
    let prev = points[0].clone();
    for (let i = 1; i < points.length; i++) {
      const p = points[i];
      if (i < points.length - 1) {
        const a = p.clone().addScaledVector(points[i - 1].clone().sub(p).normalize(), r);
        const b = p.clone().addScaledVector(points[i + 1].clone().sub(p).normalize(), r);
        path.add(new THREE.LineCurve3(prev, a));
        path.add(new THREE.QuadraticBezierCurve3(a, p.clone(), b));
        prev = b;
      } else path.add(new THREE.LineCurve3(prev, p.clone()));
    }
  } else path = new THREE.CatmullRomCurve3(points, closed, 'centripetal');
  const ts = linspace(0, 1, seg);
  const pts = ts.map((t) => path.getPointAt(t));
  const tan = ts.map((t) => path.getTangentAt(t));
  // rotation-minimising frame
  const nrm = [];
  let n = up ? up.clone() : (Math.abs(tan[0].y) > 0.9 ? V(1, 0, 0) : V(0, 1, 0));
  for (let i = 0; i <= seg; i++) {
    n = n.clone().addScaledVector(tan[i], -n.dot(tan[i])).normalize();
    nrm.push(n);
  }
  const ring = (i, scale = 1) => {
    const r = typeof radius === 'function' ? radius(ts[i]) : radius;
    const [rx, ry] = Array.isArray(r) ? r : [r, r];
    const b = tan[i].clone().cross(nrm[i]);
    return linspace(0, Math.PI * 2, radial).map((a) => pts[i].clone().addScaledVector(b, Math.cos(a) * rx * scale).addScaledVector(nrm[i], Math.sin(a) * ry * scale));
  };
  const rows = ts.map((_, i) => ring(i));
  if (caps && !closed) {
    const capAt = (i, dir) => {
      const r = typeof radius === 'function' ? radius(ts[i]) : radius;
      const size = Math.max(...[r].flat());
      return [0.86, 0.45, 0].map((f, k) => ring(i, f).map((p) => p.addScaledVector(tan[i], dir * size * [0.18, 0.32, 0.36][k])));
    };
    rows.unshift(...capAt(0, -1).reverse());
    rows.push(...capAt(seg, 1));
  }
  const g = grid(rows, { closedU: closed });
  return faceAway(g, (m) => {
    // nearest path point is the inside
    let best = pts[0], d = Infinity;
    for (const p of pts) { const q = p.distanceToSquared(m); if (q < d) { d = q; best = p; } }
    return best;
  });
}

export const rod = (a, b, r, radial = 8) => tube([a, b], r, { seg: 1, radial, straight: true });

export function spring(a, b, radius, wire, turns = 10) {
  const axis = b.clone().sub(a), len = axis.length();
  axis.normalize();
  const side = Math.abs(axis.x) > 0.9 ? V(0, 0, 1) : V(1, 0, 0);
  const u = side.clone().cross(axis).normalize(), w = axis.clone().cross(u);
  const n = turns * 10;
  const pts = linspace(0, 1, n).map((t) => a.clone().addScaledVector(axis, t * len)
    .addScaledVector(u, Math.cos(t * turns * Math.PI * 2) * radius).addScaledVector(w, Math.sin(t * turns * Math.PI * 2) * radius));
  return tube(pts, wire, { seg: n, radial: 4 });
}

/* ---------- mudguard: curved shell following a wheel ---------- */
// centre of wheel (z, y), inner radius, angle range measured from straight up (+ = backwards)
export function fender(z, y, r, a0, a1, width, { thick = 0.012, crown = 0.03, n = 28, m = 12, skirt = 0.02 } = {}) {
  const at = (u, v, inner) => {
    const a = mix(a0, a1, u), s = v * 2 - 1;
    const rr = r + (inner ? 0 : thick) - crown * s * s - skirt * Math.max(0, Math.abs(s) - 0.82) * 5;
    return V((width / 2) * s * (inner ? 0.97 : 1), y + Math.cos(a) * rr, z + Math.sin(a) * rr);
  };
  const axis = (p) => { const d = V(0, p.y - y, p.z - z).setLength(r * 0.5); return V(p.x, y + d.y, z + d.z); };
  const outer = patch((u, v) => at(u, v, false), n, m, axis);
  const inner = patch((u, v) => at(u, v, true), n, m);
  faceAway(inner, (p) => { const d = V(0, p.y - y, p.z - z).multiplyScalar(2); return V(p.x, y + d.y, z + d.z); });
  const edges = [0, 1].map((v) => patch((u, w) => at(u, v, w > 0.5), n, 1, V(0, y, z)));
  const ends = [0, 1].map((u) => {
    const g = patch((v, w) => at(u, v, w > 0.5), m, 1);
    const a = mix(a0, a1, u), dir = u ? 1 : -1;
    return faceAway(g, V(0, y + Math.cos(a - dir * 0.1) * r, z + Math.sin(a - dir * 0.1) * r));
  });
  return mergeGeometries([outer, inner, ...edges, ...ends]);
}

/* ---------- wheels (axis along x, centre at origin) ---------- */
// round motorcycle / bicycle tyre with tread sipes
export function bikeTyre(R, w, parts, { sipes = 36, seg = 56, rim } = {}) {
  const half = w / 2;
  const rIn = rim ?? R - w * 0.85;
  const profile = [];
  const cy = R - half;
  profile.push([rIn, -half * 0.62], [rIn + (cy - rIn) * 0.5, -half * 0.92]);
  for (let i = 0; i <= 14; i++) {
    const a = -Math.PI / 2 + (i / 14) * Math.PI;
    profile.push([cy + Math.cos(a) * half, Math.sin(a) * half]);
  }
  profile.push([rIn + (cy - rIn) * 0.5, half * 0.92], [rIn, half * 0.62]);
  parts.pbr(lathe(profile, seg), 'tyre');
  // grooves: thin dark slashes that follow the crown
  for (let i = 0; i < sipes; i++) {
    for (const s of [-1, 1]) {
      const a = 0.62, x = Math.sin(a) * half * s, r = cy + Math.cos(a) * half;
      const g = new THREE.BoxGeometry(half * 0.62, 0.004, 0.008);
      g.rotateY(0.6 * s).rotateZ(-s * a).translate(x, r + 0.0005, 0).rotateX((i / sipes) * Math.PI * 2 + (s > 0 ? 0.06 : 0));
      parts.pbr(g, 'matte');
    }
  }
  parts.pbr(torus(rIn + 0.006, 0.006, 56, 5).rotateY(Math.PI / 2).translate(half * 0.66, 0, 0), 'tyre');
  parts.pbr(torus(rIn + 0.006, 0.006, 56, 5).rotateY(Math.PI / 2).translate(-half * 0.66, 0, 0), 'tyre');
}

// wire-spoked wheel: rim hoop, hub with flanges and crossed spokes
export function spokedWheel(parts, { R, rimR, width, spokes = 36, hubR = 0.04, hubW = 0.11, rimMat = 'chrome', spokeMat = 'chrome', spokeR = 0.0022, cross = 3 }) {
  const rw = width / 2;
  parts.pbr(lathe([[rimR - 0.026, -rw * 0.5], [rimR - 0.004, -rw], [rimR + 0.006, -rw * 0.94], [rimR - 0.006, -rw * 0.66], [rimR - 0.008, 0], [rimR - 0.006, rw * 0.66], [rimR + 0.006, rw * 0.94], [rimR - 0.004, rw], [rimR - 0.026, rw * 0.5], [rimR - 0.032, 0], [rimR - 0.026, -rw * 0.5]], 64), rimMat);
  const hw = hubW / 2;
  parts.pbr(lathe([[0, -hw * 1.25], [hubR * 0.45, -hw * 1.2], [hubR, -hw], [hubR, -hw * 0.8], [hubR * 0.55, -hw * 0.55], [hubR * 0.55, hw * 0.55], [hubR, hw * 0.8], [hubR, hw], [hubR * 0.45, hw * 1.2], [0, hw * 1.25]], 28), 'alu');
  for (let i = 0; i < spokes; i++) {
    const side = i % 2 ? 1 : -1;
    const a = (i / spokes) * Math.PI * 2;
    const twist = ((i >> 1) % 2 ? 1 : -1) * cross * ((Math.PI * 2) / spokes) * 2;
    const h = V(side * hw * 0.9, Math.cos(a + twist) * hubR * 0.9, Math.sin(a + twist) * hubR * 0.9);
    const r = V(side * rw * 0.18, Math.cos(a) * (rimR - 0.024), Math.sin(a) * (rimR - 0.024));
    const d = r.clone().sub(h), len = d.length();
    const g = new THREE.CylinderGeometry(spokeR, spokeR, len, 4, 1, true);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize()));
    g.translate((h.x + r.x) / 2, (h.y + r.y) / 2, (h.z + r.z) / 2);
    parts.pbr(g, spokeMat);
  }
  parts.pbr(cyl(0.008, 0.008, hubW * 1.7, 10, { axis: 'x' }), 'steel');
  for (const s of [-1, 1]) parts.pbr(cyl(0.016, 0.016, 0.014, 6, { axis: 'x', x: s * hubW * 0.86 }), 'chrome');
}

// cast alloy wheel with n slender spokes
export function castWheel(parts, { rimR, width, n = 5, hubR = 0.065, mat = 'gun', accent, split = true, spokeW = 0.022 }) {
  const rw = width / 2;
  parts.pbr(lathe([[rimR - 0.035, -rw * 0.7], [rimR - 0.008, -rw], [rimR + 0.008, -rw * 0.93], [rimR - 0.012, -rw * 0.7], [rimR - 0.014, rw * 0.7], [rimR + 0.008, rw * 0.93], [rimR - 0.008, rw], [rimR - 0.035, rw * 0.7], [rimR - 0.042, 0], [rimR - 0.035, -rw * 0.7]], 56), mat);
  if (accent) for (const s of [-1, 1]) parts.pbr(torus(rimR - 0.006, 0.0035, 64, 5).rotateY(Math.PI / 2).translate(s * rw * 0.99, 0, 0), accent);
  parts.pbr(lathe([[0, -width * 0.62], [0.022, -width * 0.6], [hubR * 0.72, -width * 0.45], [hubR, -width * 0.3], [hubR * 0.8, -width * 0.1], [hubR * 0.8, width * 0.1], [hubR, width * 0.3], [hubR * 0.72, width * 0.45], [0.022, width * 0.6], [0, width * 0.62]], 28), mat);
  const r1 = rimR - 0.03;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    for (const off of split ? [-1, 1] : [0]) {
      const g = extrude([[-spokeW * 0.75, hubR * 0.7], [spokeW * 0.75, hubR * 0.7], [spokeW * 0.45 + off * 0.02, r1], [-spokeW * 0.45 + off * 0.02, r1]], 0.026, { plane: 'zy', bevel: 0.008 });
      g.rotateX(a + off * 0.09);
      parts.pbr(g, mat);
    }
  }
  parts.pbr(cyl(0.02, 0.02, width * 1.45, 12, { axis: 'x' }), 'chrome');
}

// ventilated brake disc with a pattern of drillings
export function disc(parts, r, x, { inner = r * 0.45, mat = 'steel', holes = 24 } = {}) {
  parts.pbr(lathe([[inner, -0.004], [r, -0.004], [r, 0.004], [inner, 0.004], [inner, -0.004]], 48).translate(x, 0, 0), mat);
  for (let i = 0; i < holes; i++) {
    const a = (i / holes) * Math.PI * 2, rr = r * (i % 2 ? 0.86 : 0.74);
    for (const s of [-1, 1]) parts.pbr(new THREE.CircleGeometry(0.0055, 8).rotateY((s * Math.PI) / 2).translate(x + s * 0.0046, Math.cos(a) * rr, Math.sin(a) * rr), 'matte');
  }
  for (let i = 0; i < 6; i++) {
    const g = box(0.01, inner * 0.5, 0.022, x, inner * 0.82, 0, 0.2);
    g.rotateX((i / 6) * Math.PI * 2);
    parts.pbr(g, 'gun');
  }
  parts.pbr(lathe([[0.02, -0.008], [inner * 0.62, -0.008], [inner * 0.62, 0.008], [0.02, 0.008]], 24).translate(x, 0, 0), 'gun');
}

/* ---------- materials ---------- */
export function pbrMaterial() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true });
  m.onBeforeCompile = (shader) => {
    shader.vertexShader = 'attribute vec2 rm;\nvarying vec2 vRm;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vRm = rm;');
    shader.fragmentShader = 'varying vec2 vRm;\n' + shader.fragmentShader
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vRm.x;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vRm.y;');
  };
  m.customProgramCacheKey = () => 'garage-pbr';
  return m;
}

// glazing that stays reflective while you look through it
export function glassMaterial({ color = '#1c2730', opacity = 0.34 } = {}) {
  const m = new THREE.MeshPhysicalMaterial({ color, roughness: 0.03, metalness: 0, ior: 2.1, opacity, transparent: true, depthWrite: false, side: THREE.DoubleSide });
  m.blending = THREE.CustomBlending;
  m.blendSrc = THREE.OneFactor;
  m.blendDst = THREE.OneMinusSrcAlphaFactor;
  m.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('vec3 outgoingLight = totalDiffuse + totalSpecular + totalEmissiveRadiance;',
      'vec3 outgoingLight = totalDiffuse * diffuseColor.a + totalSpecular + totalEmissiveRadiance;');
  };
  m.customProgramCacheKey = () => 'garage-glass';
  return m;
}

export const paintMaterial = (color, { metal = 0.55, rough = 0.32 } = {}) =>
  new THREE.MeshPhysicalMaterial({ color, roughness: rough, metalness: metal, clearcoat: 1, clearcoatRoughness: 0.03 });

/* ---------- soft contact shadow ---------- */
// boxes: [x, z, halfWidth, halfLength, strength]; up to 8 soft rounded patches
export function contactShadow(boxes, w, l) {
  const list = boxes.slice(0, 8);
  while (list.length < 8) list.push([0, 100, 0.01, 0.01, 0]);
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2,
    uniforms: {
      uBox: { value: list.map(([x, z, hw, hl]) => new THREE.Vector4(x, z, hw, hl)) },
      uK: { value: list.map((b) => b[4]) },
    },
    vertexShader: 'varying vec2 vP; void main(){ vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: `uniform vec4 uBox[8]; uniform float uK[8]; varying vec2 vP;
      void main(){
        float a = 0.;
        for (int i = 0; i < 8; i++) {
          vec2 q = abs(vP - uBox[i].xy) - uBox[i].zw * .55;
          float d = length(max(q, 0.)) + min(max(q.x, q.y), 0.);
          float s = 1. - smoothstep(-.06, max(.14, uBox[i].z * .8), d);
          a = a + uK[i] * s * (1. - a);
        }
        gl_FragColor = vec4(0., 0., 0., min(a, .9));
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, l).rotateX(-Math.PI / 2), m);
  mesh.position.y = 0.012;
  mesh.renderOrder = 1;
  return mesh;
}

/* ---------- panels laid onto a curved body ---------- */
/**
 * Projects an outline onto a finished surface, e.g. a headlight onto a fairing.
 * points: polygon in the plane seen along `axis` ('z' looks from the front, 'x' from the side,
 * 'y' from above): [x, y] for z, [z, y] for x, [x, z] for y. dir is the viewing direction (+1/-1).
 */
export function project(target, points, { axis = 'z', dir = 1, offset = 0.004, step = 0.02 } = {}) {
  const tri = THREE.ShapeUtils.triangulateShape(points.map(([a, b]) => new THREE.Vector2(a, b)), []);
  const verts = [], idx = [];
  // subdivide every triangle until edges are short enough to follow the curve
  const seen = new Map();
  const vertex = (p) => {
    const key = p[0].toFixed(5) + ',' + p[1].toFixed(5);
    let i = seen.get(key);
    if (i === undefined) { i = verts.length; verts.push(p); seen.set(key, i); }
    return i;
  };
  const split = (a, b, c, depth) => {
    const len = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);
    const L = [len(a, b), len(b, c), len(c, a)];
    const m = Math.max(...L);
    if (m <= step || depth > 9) { idx.push(vertex(a), vertex(b), vertex(c)); return; }
    const mid = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
    if (L[0] === m) { const d = mid(a, b); split(a, d, c, depth + 1); split(d, b, c, depth + 1); }
    else if (L[1] === m) { const d = mid(b, c); split(a, b, d, depth + 1); split(a, d, c, depth + 1); }
    else { const d = mid(c, a); split(a, b, d, depth + 1); split(d, b, c, depth + 1); }
  };
  for (const [i, j, k] of tri) split(points[i], points[j], points[k], 0);

  const mesh = new THREE.Mesh(target, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
  const ray = new THREE.Raycaster();
  const d = V(axis === 'x' ? dir : 0, axis === 'y' ? dir : 0, axis === 'z' ? dir : 0);
  let last = 0;
  const pos = [], ok = [];
  for (const [a, b] of verts) {
    const o = axis === 'z' ? V(a, b, -20 * dir) : axis === 'x' ? V(-20 * dir, b, a) : V(a, -20 * dir, b);
    ray.set(o, d);
    const hit = ray.intersectObject(mesh, false)[0];
    if (hit) last = hit.distance;
    const t = hit ? hit.distance : last || 20;
    const p = o.addScaledVector(d, t - offset);
    pos.push(p.x, p.y, p.z);
    ok.push(!!hit);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  // drop slivers that fell off the edge of the surface
  const kept = [];
  for (let i = 0; i < idx.length; i += 3) if (ok[idx[i]] && ok[idx[i + 1]] && ok[idx[i + 2]]) kept.push(idx[i], idx[i + 1], idx[i + 2]);
  g.setIndex(kept);
  g.computeVertexNormals();
  const n = g.attributes.normal;
  let sum = 0;
  for (let i = 0; i < n.count; i++) sum += n.getX(i) * d.x + n.getY(i) * d.y + n.getZ(i) * d.z;
  if (sum > 0) {
    for (let i = 0; i < kept.length; i += 3) { const t = kept[i + 1]; kept[i + 1] = kept[i + 2]; kept[i + 2] = t; }
    g.setIndex(kept);
    g.computeVertexNormals();
  }
  return g;
}

// outline of a projected panel as a thin bead, for window rubbers and lamp surrounds
export function outline(target, points, { axis = 'z', dir = 1, offset = 0.005, radius = 0.004, step = 0.03 } = {}) {
  const mesh = new THREE.Mesh(target, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
  const ray = new THREE.Raycaster();
  const d = V(axis === 'x' ? dir : 0, axis === 'y' ? dir : 0, axis === 'z' ? dir : 0);
  const pts = [];
  let last = 20;
  for (let i = 0; i < points.length; i++) {
    const [a0, b0] = points[i], [a1, b1] = points[(i + 1) % points.length];
    const n = Math.max(1, Math.ceil(Math.hypot(a1 - a0, b1 - b0) / step));
    for (let k = 0; k < n; k++) {
      const a = mix(a0, a1, k / n), b = mix(b0, b1, k / n);
      const o = axis === 'z' ? V(a, b, -20 * dir) : axis === 'x' ? V(-20 * dir, b, a) : V(a, -20 * dir, b);
      ray.set(o, d);
      const hit = ray.intersectObject(mesh, false)[0];
      if (hit) last = hit.distance;
      pts.push(o.addScaledVector(d, last - offset));
    }
  }
  return tube(pts, radius, { seg: pts.length, radial: 5, closed: true });
}

// rotate a part about its own centre (plain geometry.rotateX turns about the vehicle origin)
export function spin(g, axis, angle) {
  g.computeBoundingBox();
  const c = g.boundingBox.getCenter(new THREE.Vector3());
  g.translate(-c.x, -c.y, -c.z);
  g['rotate' + axis](angle);
  return g.translate(c.x, c.y, c.z);
}
