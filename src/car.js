import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

// Original fastback coupe built entirely from code (front is -z, wheels touch y = 0).
// Geometry is built once and shared by every car; only the paint material differs.

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const clamp01 = (t) => Math.min(1, Math.max(0, t));
const mix = (a, b, t) => a + (b - a) * t;

/* ---------- length-wise profile curves ---------- */
// monotone cubic (no overshoot between keys), keys = [[z, value], ...]
function curve(keys) {
  const n = keys.length;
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

const Z0 = -2.27, Z1 = 2.25; // ends of the lofted shell, rounded caps go beyond
const WHEEL_R = 0.41, ARCH_R = 0.48, WHEEL_X = 0.84, RAMP = 0.05;
const WHEEL_Z = [-1.42, 1.38];

// centre line of hood / deck
const yC = curve([[-2.27, 0.56], [-2.1, 0.66], [-1.75, 0.755], [-1.2, 0.83], [-0.75, 0.9], [0, 0.92], [1.0, 0.93], [1.7, 0.975], [2.25, 0.985]]);
// fender crest
const wF = curve([[-2.27, 0.54], [-2.0, 0.69], [-1.42, 0.77], [-0.6, 0.74], [0.4, 0.73], [1.38, 0.78], [2.25, 0.68]]);
const yF = curve([[-2.27, 0.57], [-2.05, 0.73], [-1.45, 0.92], [-0.9, 0.93], [-0.2, 0.915], [0.6, 0.945], [1.38, 1.04], [1.9, 1.025], [2.25, 0.985]]);
// shoulder character line (crisp)
const wS = curve([[-2.27, 0.68], [-2.05, 0.86], [-1.42, 1.0], [-0.7, 0.915], [0.15, 0.895], [0.8, 0.95], [1.38, 1.035], [1.95, 0.98], [2.25, 0.87]]);
const yS = curve([[-2.27, 0.5], [-2.0, 0.66], [-1.42, 0.85], [-0.8, 0.815], [0.2, 0.8], [0.8, 0.84], [1.38, 0.93], [1.9, 0.905], [2.25, 0.86]]);
// widest point of the flank
const wM = curve([[-2.27, 0.72], [-2.05, 0.9], [-1.42, 1.015], [-0.7, 0.955], [0.15, 0.93], [0.8, 0.975], [1.38, 1.055], [1.95, 1.0], [2.25, 0.89]]);
const yM = curve([[-2.27, 0.43], [-1.42, 0.68], [-0.7, 0.62], [0.4, 0.61], [1.38, 0.72], [2.25, 0.7]]);
// lower crease (crisp) and sill
const wL = curve([[-2.27, 0.71], [-2.05, 0.89], [-1.42, 0.995], [-0.7, 0.885], [0.3, 0.865], [0.9, 0.935], [1.38, 1.035], [1.95, 0.97], [2.25, 0.86]]);
const yL = curve([[-2.27, 0.32], [-1.9, 0.38], [-0.7, 0.4], [0.7, 0.42], [1.9, 0.5], [2.25, 0.54]]);
const yB = curve([[-2.27, 0.27], [-2.05, 0.23], [-0.5, 0.2], [0.9, 0.21], [1.8, 0.27], [2.25, 0.4]]);
const wB = curve([[-2.27, 0.66], [-2.0, 0.85], [-1.42, 0.95], [-0.7, 0.91], [0.5, 0.9], [1.38, 0.99], [2.25, 0.82]]);

const arch = (z) => {
  for (const c of WHEEL_Z) {
    const d = Math.abs(z - c);
    if (d <= ARCH_R) return WHEEL_R + Math.sqrt(ARCH_R * ARCH_R - d * d);
    if (d < ARCH_R + RAMP) return WHEEL_R - ((d - ARCH_R) / RAMP) * (WHEEL_R - 0.2);
  }
  return 0;
};

/* ---------- cross-section ---------- */
// Control points of the half section at z, from roofline centre to the sill.
function keyPoints(z) {
  const a = arch(z);
  const lift = (y, off) => (a ? Math.max(y, a + off) : y);
  const k0 = [0, yC(z)];
  const k2 = [wF(z), yF(z)];
  const k1 = [wF(z) * 0.52, mix(yC(z), yF(z), 0.22) + 0.012];
  const k3 = [wS(z), lift(yS(z), 0.05)];
  const k4 = [wM(z), lift(yM(z), 0.028)];
  const k5 = [wL(z), lift(yL(z), 0.012)];
  const k6 = [wB(z), lift(yB(z), 0)];
  return [k0, k1, k2, k3, k4, k5, k6];
}

const catmull = (p0, p1, p2, p3, t) => 0.5 * (2 * p1 + (p2 - p0) * t +
  (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t * t * t);

// smooth groups between crisp lines: [first key, last key]
const PANELS = { top: [0, 3], side: [3, 5], sill: [5, 6] };

function panelPoint(k, from, to, s) {
  const i = Math.min(to - 1, Math.max(from, Math.floor(s)));
  const t = s - i;
  const get = (j) => {
    if (j < from) return from === 0 ? [-k[1][0], k[1][1]] : [2 * k[from][0] - k[from + 1][0], 2 * k[from][1] - k[from + 1][1]];
    if (j > to) return [2 * k[to][0] - k[to - 1][0], 2 * k[to][1] - k[to - 1][1]];
    return k[j];
  };
  const p0 = get(i - 1), p1 = get(i), p2 = get(i + 1), p3 = get(i + 2);
  return [catmull(p0[0], p1[0], p2[0], p3[0], t), catmull(p0[1], p1[1], p2[1], p3[1], t)];
}

// point on the right-hand body side; s in [0,6] runs from centre line to sill
function body(z, s) {
  const [from, to] = s <= 3 ? PANELS.top : s <= 5 ? PANELS.side : PANELS.sill;
  const [x, y] = panelPoint(keyPoints(z), from, to, s);
  return V(x, y, z);
}

/* ---------- surface helpers ---------- */
function normalAt(fn, u, v, [u0, u1], [v0, v1]) {
  const e = 0.004;
  const du = fn(Math.min(u1, u + e), v).sub(fn(Math.max(u0, u - e), v));
  const dv = fn(u, Math.min(v1, v + e)).sub(fn(u, Math.max(v0, v - e)));
  return du.cross(dv).normalize();
}

// make triangle winding agree with the vertex normals so front faces point outward
function orient(g) {
  const p = g.attributes.position, n = g.attributes.normal, idx = g.index.array;
  const a = V(), b = V(), c = V(), f = V(), m = V(), t = V();
  for (let i = 0; i < idx.length; i += 3) {
    a.fromBufferAttribute(p, idx[i]); b.fromBufferAttribute(p, idx[i + 1]); c.fromBufferAttribute(p, idx[i + 2]);
    f.subVectors(c, b).cross(t.subVectors(a, b));
    m.fromBufferAttribute(n, idx[i]).add(t.fromBufferAttribute(n, idx[i + 1])).add(t.fromBufferAttribute(n, idx[i + 2]));
    if (f.dot(m) < 0) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]];
  }
  return g;
}

function buffer(pos, nor, idx) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(idx);
  return orient(g);
}

// grid over arbitrary (u,v) values, offset along the surface normal; side = -1 mirrors to the left
function surface(fn, us, vs, ur, vr, { offset = 0, side = 1, outward } = {}) {
  const pos = [], nor = [], idx = [];
  const cols = vs(us[0]).length;
  for (const u of us) {
    for (const v of vs(u)) {
      const p = fn(u, v), n = normalAt(fn, u, v, ur, vr);
      if (n.dot(outward(p)) < 0) n.negate();
      p.addScaledVector(n, offset);
      pos.push(p.x * side, p.y, p.z);
      nor.push(n.x * side, n.y, n.z);
    }
  }
  for (let i = 0; i < us.length - 1; i++) {
    for (let j = 0; j < cols - 1; j++) {
      const a = i * cols + j, b = a + 1, c = a + cols, d = c + 1;
      idx.push(a, b, c, b, d, c);
    }
  }
  return buffer(pos, nor, idx);
}

const linspace = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);
const fromBody = (p) => V(p.x, p.y - 0.55, 0);
const bodyOpts = (o) => ({ outward: fromBody, ...o });
const BODY_U = [Z0, Z1], BODY_V = [0, 6];

// z stations: regular spacing plus extra ones around each wheel arch
function stations() {
  const set = linspace(Z0, Z1, 76);
  for (const c of WHEEL_Z) {
    for (let i = 0; i <= 20; i++) set.push(c - ARCH_R * Math.cos((i / 20) * Math.PI));
    set.push(c - ARCH_R - RAMP, c + ARCH_R + RAMP);
  }
  return set.sort((a, b) => a - b).filter((z, i, all) => i === 0 || z - all[i - 1] > 0.006);
}

/* ---------- panels sitting on the body: patches and panel gaps ---------- */
// patch with 4 corners in (z, s) space, floating a few mm above the body
function decal(corners, offset, side, nu = 16, nv = 8) {
  const at = (a, b) => {
    const [c0, c1, c2, c3] = corners; // c0->c1 along a, c3->c2 opposite edge
    return [mix(mix(c0[0], c1[0], a), mix(c3[0], c2[0], a), b), mix(mix(c0[1], c1[1], a), mix(c3[1], c2[1], a), b)];
  };
  const pos = [], nor = [], idx = [];
  for (let i = 0; i <= nu; i++) {
    for (let j = 0; j <= nv; j++) {
      const [z, s] = at(i / nu, j / nv);
      const p = body(z, s), n = normalAt(body, z, s, BODY_U, BODY_V);
      if (n.dot(fromBody(p)) < 0) n.negate();
      p.addScaledVector(n, offset);
      pos.push(p.x * side, p.y, p.z);
      nor.push(n.x * side, n.y, n.z);
    }
  }
  for (let i = 0; i < nu; i++) {
    for (let j = 0; j < nv; j++) {
      const a = i * (nv + 1) + j, b = a + 1, c = a + nv + 1, d = c + 1;
      idx.push(a, b, c, b, d, c);
    }
  }
  return buffer(pos, nor, idx);
}

// thin strip following a polyline given in (z, s) space
function seam(points, side, width = 0.011, offset = 0.0035) {
  const path = [];
  for (let i = 0; i < points.length - 1; i++) {
    const [z0, s0] = points[i], [z1, s1] = points[i + 1];
    const n = Math.max(2, Math.ceil(body(z0, s0).distanceTo(body(z1, s1)) / 0.04));
    for (let j = i ? 1 : 0; j <= n; j++) path.push([mix(z0, z1, j / n), mix(s0, s1, j / n)]);
  }
  const pts = path.map(([z, s]) => body(z, s));
  const nrm = path.map(([z, s], i) => {
    const n = normalAt(body, z, s, BODY_U, BODY_V);
    return n.dot(fromBody(pts[i])) < 0 ? n.negate() : n;
  });
  const pos = [], nor = [], idx = [];
  pts.forEach((p, i) => {
    const t = pts[Math.min(pts.length - 1, i + 1)].clone().sub(pts[Math.max(0, i - 1)]).normalize();
    const w = t.cross(nrm[i]).normalize().multiplyScalar(width / 2);
    for (const k of [1, -1]) {
      const q = p.clone().addScaledVector(w, k).addScaledVector(nrm[i], offset);
      pos.push(q.x * side, q.y, q.z);
      nor.push(nrm[i].x * side, nrm[i].y, nrm[i].z);
    }
    if (i) { const a = (i - 1) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  });
  return buffer(pos, nor, idx);
}

/* ---------- greenhouse ---------- */
const G0 = -0.8, G1 = 1.86;
const roofY = curve([[-0.8, 0.885], [-0.55, 1.06], [-0.3, 1.205], [-0.05, 1.3], [0.22, 1.342], [0.55, 1.335], [0.85, 1.285], [1.2, 1.18], [1.55, 1.06], [1.86, 0.955]]);
const baseW = curve([[-0.8, 0.74], [-0.45, 0.8], [0.2, 0.82], [0.9, 0.79], [1.45, 0.7], [1.86, 0.56]]);
const railW = curve([[-0.8, 0.66], [-0.3, 0.6], [0.3, 0.6], [0.9, 0.55], [1.5, 0.47], [1.86, 0.42]]);

// t: 0 roof centre, 0.45 roof rail, 1 belt line
function cabin(z, t) {
  const base = yC(z) - 0.012;
  const top = Math.max(roofY(z), base + 0.004);
  const h = top - base, wr = railW(z), wb = baseW(z);
  const keys = [
    [0, top], [wr * 0.62, top - h * 0.025], [wr, top - h * 0.17], [mix(wr, wb, 0.62), base + h * 0.4], [wb, base - 0.01],
  ];
  const s = t <= 0.45 ? (t / 0.45) * 2 : 2 + ((t - 0.45) / 0.55) * 2;
  const [from, to] = s <= 2 ? [0, 2] : [2, 4];
  const [x, y] = panelPoint(keys, from, to, s);
  return V(x, y, z);
}
const fromCabin = (p) => V(p.x, p.y - 0.8, (p.z - 0.3) * 0.25);

// window with four corners in (z, t) space
function pane(corners, offset, side, nu = 16, nv = 8) {
  const [c0, c1, c2, c3] = corners;
  const pos = [], nor = [], idx = [];
  for (let i = 0; i <= nu; i++) {
    for (let j = 0; j <= nv; j++) {
      const a = i / nu, b = j / nv;
      const z = mix(mix(c0[0], c1[0], a), mix(c3[0], c2[0], a), b);
      const t = mix(mix(c0[1], c1[1], a), mix(c3[1], c2[1], a), b);
      const p = cabin(z, t), n = normalAt(cabin, z, t, [G0, G1], [0, 1]);
      if (n.dot(fromCabin(p)) < 0) n.negate();
      p.addScaledVector(n, offset);
      pos.push(p.x * side, p.y, p.z);
      nor.push(n.x * side, n.y, n.z);
    }
  }
  for (let i = 0; i < nu; i++) {
    for (let j = 0; j < nv; j++) {
      const a = i * (nv + 1) + j, b = a + 1, c = a + nv + 1, d = c + 1;
      idx.push(a, b, c, b, d, c);
    }
  }
  return buffer(pos, nor, idx);
}

/* ---------- rounded nose and tail ---------- */
function outline(z) {
  const half = [];
  for (const s of linspace(0, 3, 24)) half.push(body(z, s));
  for (const s of linspace(3, 5, 14).slice(1)) half.push(body(z, s));
  for (const s of linspace(5, 6, 4).slice(1)) half.push(body(z, s));
  half.push(V(0, yB(z), z));
  return [...half, ...half.slice(1, -1).reverse().map((p) => V(-p.x, p.y, p.z))];
}

// shrink the end section towards its middle while moving outwards, then close flat
function endCap(z, dir, depth) {
  const ring = outline(z);
  const mid = (yC(z) + yB(z)) / 2;
  const rows = [];
  for (let k = 0; k <= 7; k++) {
    const a = (k / 7) * Math.PI / 2;
    const inset = (1 - Math.cos(a)) * 0.085;
    const w = wM(z);
    rows.push(ring.map((p) => V(
      p.x * (1 - inset / w),
      mid + (p.y - mid) * (1 - inset / ((yC(z) - yB(z)) / 2) * 0.8),
      z + dir * Math.sin(a) * depth,
    )));
  }
  const last = rows[7];
  rows.push(last.map((p) => V(p.x * 0.5, mid + (p.y - mid) * 0.5, p.z + dir * 0.008)));
  rows.push(last.map(() => V(0, mid, z + dir * (depth + 0.01))));
  const n = ring.length, pos = [], idx = [];
  for (const r of rows) for (const p of r) pos.push(p.x, p.y, p.z);
  for (let i = 0; i < rows.length - 1; i++) {
    for (let j = 0; j < n; j++) {
      const a = i * n + j, b = i * n + ((j + 1) % n), c = a + n, d = b + n;
      if (dir > 0) idx.push(a, b, c, b, d, c);
      else idx.push(a, c, b, b, c, d);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  // make sure the cap looks outwards
  const nz = g.attributes.normal.getZ(8 * n);
  if (nz * dir < 0) {
    g.index.array.reverse();
    g.computeVertexNormals();
  }
  return g;
}

/* ---------- small part helpers ---------- */
const strip = (g) => {
  g.deleteAttribute('uv');
  g.deleteAttribute('uv1');
  g.clearGroups();
  return g.index ? g : indexed(g);
};
function indexed(g) {
  g.setIndex([...Array(g.attributes.position.count).keys()]);
  return g;
}
function tint(g, hex) {
  const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
}
const merge = (list, color) => mergeGeometries(list.map((g) => (color ? (g.attributes.color ? g : tint(g, color)) : g)));
const box = (w, h, d, x, y, z, r = 0.3) =>
  strip(new RoundedBoxGeometry(w, h, d, 1, Math.min(w, h, d) * r)).translate(x, y, z);
const tube = (points, radius, segments = 40) =>
  strip(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), segments, radius, 6, false));

// flat polygon (in x/y) extruded along z
function plate(points, depth, z, bevel = 0.006) {
  const shape = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
  const g = new THREE.ExtrudeGeometry(shape, {
    depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2,
  });
  return strip(g).translate(0, 0, z - depth / 2);
}

/* ---------- body assembly ---------- */
function buildBody() {
  const paint = [], glass = [], gloss = [], matte = [], metal = [], head = [], tail = [];
  const zs = stations();

  for (const side of [1, -1]) {
    paint.push(
      surface(body, zs, () => linspace(0, 3, 18), BODY_U, BODY_V, bodyOpts({ side })),
      surface(body, zs, () => linspace(3, 5, 10), BODY_U, BODY_V, bodyOpts({ side })),
    );
    gloss.push(tint(surface(body, zs, () => linspace(5, 6, 3), BODY_U, BODY_V, bodyOpts({ side })), '#0a0a0c'));

    // floor and wheel wells: sill edge -> well ceiling -> inner wall -> centre
    const pos = [], idx = [];
    for (const z of zs) {
      const sillEnd = body(z, 6), floor = yB(z), ix = 0.56;
      for (const [x, y] of [[sillEnd.x, sillEnd.y], [ix, sillEnd.y], [ix, floor], [0, floor]]) pos.push(x * side, y, z);
    }
    for (let i = 0; i < zs.length - 1; i++) {
      for (let j = 0; j < 3; j++) {
        const a = i * 4 + j, b = a + 1, c = a + 4, d = c + 1;
        if (side > 0) idx.push(a, c, b, b, c, d);
        else idx.push(a, b, c, b, d, c);
      }
    }
    const floor = new THREE.BufferGeometry();
    floor.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    floor.setIndex(idx);
    const flat = floor.toNonIndexed();
    flat.computeVertexNormals();
    matte.push(tint(indexed(flat), '#060607'));

    // arch trim
    for (const c of WHEEL_Z) {
      const pts = linspace(0, Math.PI, 24).map((a) => {
        const z = c - (ARCH_R - 0.001) * Math.cos(a);
        const p = body(z, 6);
        return V((p.x + 0.004) * side, p.y + 0.004, z);
      });
      matte.push(tint(tube(pts, 0.022, 40), '#0b0b0d'));
    }

    /* panel gaps */
    matte.push(...[
      seam([[-0.66, 2.75], [-0.68, 4], [-0.62, 4.93]], side),            // door front
      seam([[0.6, 2.75], [0.66, 3.6], [0.56, 4.93]], side),              // door rear
      seam([[-0.62, 4.93], [0.56, 4.93]], side),                         // door bottom
      seam([[-2.14, 1.12], [-1.55, 1.3], [-0.82, 1.32]], side),          // hood side
      seam([[-2.14, 0], [-2.14, 1.12]], side),                           // hood front
      seam([[1.9, 0], [1.9, 1.15], [2.2, 1.15]], side),                  // boot lid
      seam([[-2.02, 3.0], [-1.98, 4], [-1.95, 4.95]], side, 0.008),      // front bumper
      seam([[2.0, 3.0], [1.93, 4], [1.9, 4.95]], side, 0.008),           // rear bumper
    ].map((g) => tint(g, '#050506')));

    /* side vent behind the front wheel */
    gloss.push(tint(decal([[-0.87, 3.25], [-0.8, 3.15], [-0.89, 4.5], [-0.92, 4.5]], 0.006, side, 4, 8), '#08080a'));
    metal.push(tint(seam([[-0.815, 3.25], [-0.9, 4.42]], side, 0.012, 0.01), '#8d939c'));

    /* flush door handle */
    paint.push(decal([[0.3, 3.16], [0.5, 3.14], [0.5, 3.34], [0.3, 3.36]], 0.014, side, 8, 3));
    matte.push(tint(seam([[0.29, 3.38], [0.51, 3.36]], side, 0.016, 0.006), '#050506'));

    /* headlights: smoked housing, daytime strip and two projectors */
    gloss.push(tint(decal([[-2.215, 1.75], [-1.74, 2.25], [-1.8, 2.82], [-2.23, 2.92]], 0.007, side, 20, 10), '#0b0d11'));
    head.push(seam([[-2.215, 2.8], [-2.02, 2.73], [-1.8, 2.72]], side, 0.016, 0.011));
    head.push(seam([[-2.21, 2.35], [-2.215, 2.8]], side, 0.014, 0.011));
    for (const [z, s] of [[-2.13, 2.26], [-2.03, 2.31], [-1.93, 2.37]]) {
      const block = (dz, ds, offset) => decal([[z - dz, s - ds], [z + dz, s - ds + 0.04], [z + dz, s + ds + 0.04], [z - dz, s + ds]], offset, side, 4, 3);
      metal.push(tint(block(0.038, 0.13, 0.009), '#59616d'));
      head.push(block(0.022, 0.055, 0.012));
    }

    /* wrap-around tail light on the rear quarter */
    gloss.push(tint(decal([[1.98, 2.72], [2.25, 2.45], [2.25, 3.4], [2.02, 3.12]], 0.006, side, 10, 6), '#17060a'));
    tail.push(seam([[2.02, 2.95], [2.248, 2.9]], side, 0.028, 0.012));

    /* mirror: rounded pod on a short stalk */
    const pod = strip(new RoundedBoxGeometry(0.21, 0.105, 0.125, 3, 0.05)).translate(1.0 * side, 1.025, -0.5);
    paint.push(pod);
    gloss.push(tint(box(0.175, 0.075, 0.008, 1.0 * side, 1.025, -0.437), '#7f8c9e'));
    matte.push(tint(tube([V(0.83 * side, 0.93, -0.5), V(0.9 * side, 0.985, -0.5), V(0.96 * side, 1.0, -0.5)], 0.018, 8), '#08080a'));

    /* greenhouse shell and windows */
    paint.push(surface(cabin, linspace(G0, G1, 52), () => linspace(0, 0.45, 9), [G0, G1], [0, 1], { side, outward: fromCabin }));
    paint.push(surface(cabin, linspace(G0, G1, 52), () => linspace(0.45, 1, 9), [G0, G1], [0, 1], { side, outward: fromCabin }));
    const frame = (c, o) => gloss.push(tint(pane(c, o, side), '#06070a'));
    frame([[-0.765, 0], [0.085, 0], [0.135, 0.43], [-0.765, 0.585]], 0.004); // windscreen surround
    glass.push(pane([[-0.735, 0], [0.05, 0], [0.095, 0.4], [-0.73, 0.555]], 0.008, side));
    frame([[0.76, 0], [1.64, 0], [1.6, 0.47], [0.73, 0.43]], 0.004);          // rear window surround
    glass.push(pane([[0.79, 0], [1.6, 0], [1.56, 0.43], [0.76, 0.39]], 0.008, side));
    frame([[-0.6, 0.94], [0.06, 0.47], [0.62, 0.5], [1.2, 0.93]], 0.004);     // side window surround
    glass.push(pane([[-0.54, 0.915], [0.07, 0.51], [0.35, 0.5], [0.35, 0.915]], 0.008, side, 16, 10));
    glass.push(pane([[0.45, 0.915], [0.45, 0.505], [0.61, 0.54], [1.1, 0.9]], 0.008, side, 12, 10));
    metal.push(tint(tube(linspace(0, 1, 20).map((u) => {
      const p = cabin(mix(-0.58, 1.18, u), 0.955);
      return V((p.x + 0.008) * side, p.y + 0.004, p.z);
    }), 0.008, 40), '#9aa0a8'));

    /* wipers */
    matte.push(tint(tube([cabin(-0.72, 0.5), cabin(-0.66, 0.28), cabin(-0.62, 0.05)].map((p) => V(p.x * side, p.y + 0.028, p.z)), 0.009, 12), '#08080a'));
  }

  // cowl panel at the base of the windscreen
  for (const side of [1, -1]) matte.push(tint(decal([[-0.84, 0], [-0.755, 0], [-0.755, 1.35], [-0.84, 1.5]], 0.006, side, 3, 16), '#0a0a0c'));

  paint.push(endCap(Z0, -1, 0.07), endCap(Z1, 1, 0.07));

  /* nose: grille, side intakes, splitter */
  const fz = -2.34;
  gloss.push(tint(plate([[-0.36, 0.47], [0.36, 0.47], [0.3, 0.31], [-0.3, 0.31]], 0.02, fz), '#030304'));
  for (const y of [0.35, 0.39, 0.43]) metal.push(tint(box(0.58, 0.009, 0.012, 0, y, fz - 0.014), '#3c4047'));
  for (const s of [1, -1]) {
    gloss.push(tint(plate([[0.44 * s, 0.45], [0.62 * s, 0.48], [0.6 * s, 0.31], [0.4 * s, 0.31]], 0.022, fz + 0.006), '#040405'));
    head.push(box(0.11, 0.012, 0.012, 0.52 * s, 0.325, fz - 0.014));
  }
  const lipShape = [[-0.86, -2.02], [-0.8, -2.22], [-0.6, -2.34], [-0.25, -2.39], [0.25, -2.39], [0.6, -2.34], [0.8, -2.22], [0.86, -2.02]];
  // drawn in x/z, then laid flat
  matte.push(tint(plate(lipShape, 0.026, 0, 0.004).rotateX(Math.PI / 2).translate(0, 0.245, 0), '#0c0c0f'));
  matte.push(tint(box(0.34, 0.1, 0.014, 0, 0.525, fz + 0.004), '#d9d9d2')); // front plate

  /* tail: dark light bar, led strips, plate, diffuser, exhausts */
  const rz = 2.33;
  gloss.push(tint(plate([[-0.76, 0.93], [0.76, 0.93], [0.8, 0.86], [0.74, 0.77], [-0.74, 0.77], [-0.8, 0.86]], 0.02, rz), '#0c0507'));
  for (const s of [1, -1]) {
    tail.push(box(0.5, 0.02, 0.014, 0.49 * s, 0.892, rz + 0.016));
    tail.push(box(0.36, 0.016, 0.014, 0.52 * s, 0.82, rz + 0.016));
    tail.push(box(0.018, 0.085, 0.014, 0.73 * s, 0.855, rz + 0.016));
  }
  tail.push(box(0.46, 0.008, 0.012, 0, 0.892, rz + 0.016));
  gloss.push(tint(plate([[-0.3, 0.74], [0.3, 0.74], [0.27, 0.58], [-0.27, 0.58]], 0.012, rz), '#08080a'));
  matte.push(tint(box(0.42, 0.11, 0.012, 0, 0.66, rz + 0.012), '#dddcd4'));
  matte.push(tint(plate([[-0.68, 0.55], [0.68, 0.55], [0.56, 0.36], [-0.56, 0.36]], 0.07, rz - 0.03, 0.012), '#0d0d10'));
  for (const x of [-0.24, -0.08, 0.08, 0.24]) matte.push(tint(box(0.014, 0.1, 0.13, x, 0.37, 2.31), '#131316'));
  for (const s of [1, -1]) {
    const x = 0.45 * s, y = 0.45;
    metal.push(tint(strip(new THREE.TorusGeometry(0.052, 0.01, 8, 24)).scale(1.65, 1, 1).translate(x, y, rz + 0.022), '#aeb3bb'));
    gloss.push(tint(strip(new THREE.CircleGeometry(0.052, 20)).scale(1.65, 1, 1).translate(x, y, rz + 0.018), '#020202'));
  }
  matte.push(tint(box(0.05, 0.035, 0.02, 0, 0.405, rz + 0.012), '#8a0a10')); // fog lamp
  // ducktail lip following the deck surface
  const lipZ = (x) => 2.215 - 0.06 * (x / 0.74) ** 2;
  const lip = linspace(-0.74, 0.74, 24).map((x) => V(x, deckY(Math.abs(x), lipZ(x)), lipZ(x)));
  paint.push(wing(lip));
  // roof antenna fin and high brake light
  gloss.push(tint(strip(new THREE.ConeGeometry(0.035, 0.11, 10)).scale(0.6, 1, 2.2).rotateX(0.75).translate(0, 1.335, 0.66), '#08080a'));
  tail.push(box(0.22, 0.014, 0.014, 0, cabin(1.66, 0).y + 0.014, 1.66));

  // brake calipers stay put while the wheels turn
  for (const z of WHEEL_Z) {
    for (const s of [1, -1]) {
      const g = strip(new THREE.TorusGeometry(0.19, 0.036, 8, 16, Math.PI * 0.55)).scale(1, 1, 0.8)
        .rotateZ(z < 0 ? -Math.PI * 0.05 : Math.PI * 0.5).rotateY(Math.PI / 2);
      gloss.push(tint(g.translate((WHEEL_X + 0.035) * s, WHEEL_R, z), '#b3121a'));
    }
  }

  return {
    paint: mergeGeometries(paint.map(clean)),
    glass: mergeGeometries(glass.map(clean)),
    gloss: merge(gloss.map(clean)),
    matte: merge(matte.map(clean)),
    metal: merge(metal.map(clean)),
    head: mergeGeometries(head.map(clean)),
    tail: mergeGeometries(tail.map(clean)),
  };
}

function clean(g) {
  g.deleteAttribute('uv');
  g.deleteAttribute('uv1');
  g.clearGroups();
  if (!g.attributes.normal) g.computeVertexNormals();
  return g.index ? g : indexed(g);
}

function mirrorX(g) {
  g.scale(-1, 1, 1);
  const idx = g.index.array;
  for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]];
  return g;
}

// height of the body surface at lateral position x
function deckY(x, z) {
  let prev = body(z, 0);
  for (let i = 1; i <= 60; i++) {
    const p = body(z, i / 20);
    if (p.x >= x) return mix(prev.y, p.y, (x - prev.x) / (p.x - prev.x || 1));
    prev = p;
  }
  return prev.y;
}

// ducktail section swept along the lip points, its root sunk into the deck
function wing(path) {
  const section = [[-0.15, -0.012], [-0.07, 0.008], [0.04, 0.042], [0.07, 0.044], [0.072, 0.026], [0.05, -0.02], [-0.15, -0.012]];
  const n = section.length, pos = [], idx = [];
  path.forEach((p, i) => {
    const taper = Math.min(1, Math.sin((i / (path.length - 1)) * Math.PI) * 3 + 0.05);
    for (const [z, y] of section) pos.push(p.x, p.y + y * (y > 0 ? taper : 1), p.z + z);
  });
  for (let i = 0; i < path.length - 1; i++) {
    for (let j = 0; j < n - 1; j++) {
      const a = i * n + j, b = a + 1, c = a + n, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  const flat = g.toNonIndexed();
  flat.computeVertexNormals();
  return indexed(flat);
}

/* ---------- wheels ---------- */
function lathe(profile, segments) {
  // profile = [radius, axial]; the axle ends up along +x
  const g = new THREE.LatheGeometry(profile.map(([r, a]) => new THREE.Vector2(r, a)), segments);
  return strip(g).rotateZ(-Math.PI / 2);
}

function buildTyre() {
  const half = [[0.287, 0.112], [0.3, 0.145], [0.335, 0.163], [0.352, 0.158], [0.358, 0.164], [0.385, 0.152], [0.402, 0.13], [0.41, 0.108]];
  const tread = [[0.41, 0.066], [0.397, 0.062], [0.397, 0.05], [0.41, 0.046], [0.41, 0.008], [0.397, 0.005], [0.397, -0.005]];
  const profile = [
    ...half.map(([r, a]) => [r, -a]),
    ...tread.map(([r, a]) => [r, -a]), ...tread.slice(0, -1).reverse(),
    ...half.slice().reverse(),
  ];
  const tyre = tint(lathe(profile, 44), '#17171a');
  // sipes: darker notches around the shoulders
  const notches = [];
  for (let i = 0; i < 44; i++) {
    for (const x of [-0.092, 0.092]) {
      notches.push(strip(new THREE.BoxGeometry(0.04, 0.006, 0.013)).translate(x, 0.4085, 0).rotateX((i / 44) * Math.PI * 2));
    }
  }
  const well = strip(new THREE.CircleGeometry(0.29, 32)).rotateY(Math.PI / 2).translate(-0.06, 0, 0);
  return mergeGeometries([tyre, ...notches.map((g) => tint(g, '#060607')), tint(well, '#0b0b0c')].map(clean));
}

function spoke(angle) {
  const shape = new THREE.Shape([[-0.022, 0.06], [0.022, 0.06], [0.015, 0.2], [0.019, 0.285], [-0.019, 0.285], [-0.015, 0.2]]
    .map(([x, y]) => new THREE.Vector2(x, y)));
  const g = strip(new THREE.ExtrudeGeometry(shape, {
    depth: 0.022, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.008, bevelSegments: 2,
  }));
  g.rotateY(Math.PI / 2); // shape x -> -z, extrusion -> +x
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) + 0.085 + (p.getY(i) / 0.285) ** 2 * 0.042); // dished
  g.computeVertexNormals();
  return g.rotateX(angle);
}

function buildRim() {
  const parts = [];
  // outer lip and barrel
  parts.push(tint(lathe([[0.3, 0.1], [0.308, 0.14], [0.3, 0.158], [0.285, 0.155], [0.275, 0.135], [0.268, 0.11], [0.268, -0.02]], 48), '#d3d7de'));
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    parts.push(tint(spoke(a - 0.14), '#aeb3bc'), tint(spoke(a + 0.14), '#aeb3bc'));
    parts.push(tint(strip(new THREE.CylinderGeometry(0.011, 0.011, 0.02, 8)).rotateZ(Math.PI / 2)
      .translate(0.128, 0.052, 0).rotateX(a + Math.PI / 5), '#5d626b'));
  }
  parts.push(tint(lathe([[0.082, 0.05], [0.082, 0.11], [0.066, 0.122], [0.03, 0.126], [0.028, 0.136], [0, 0.138]], 28), '#8d929b'));
  // brake disc with drilled holes
  parts.push(tint(lathe([[0.075, 0.03], [0.225, 0.03], [0.232, 0.04], [0.225, 0.05], [0.12, 0.05], [0.09, 0.07], [0.075, 0.07]], 36), '#6f737a'));
  for (let i = 0; i < 24; i++) {
    parts.push(tint(strip(new THREE.CircleGeometry(0.009, 8)).rotateY(Math.PI / 2)
      .translate(0.0515, i % 2 ? 0.155 : 0.195, 0).rotateX((i / 24) * Math.PI * 2), '#1b1c1f'));
  }
  return mergeGeometries(parts.map(clean));
}

/* ---------- materials ---------- */
const std = (o) => new THREE.MeshStandardMaterial(o);
const MATS = {
  glass: std({ color: '#141b24', roughness: 0.04, metalness: 0.85 }),
  gloss: std({ vertexColors: true, roughness: 0.14, metalness: 0.35 }),
  matte: std({ vertexColors: true, roughness: 0.86, metalness: 0 }),
  metal: std({ vertexColors: true, roughness: 0.2, metalness: 1 }),
  head: new THREE.MeshBasicMaterial({ color: new THREE.Color(1.8, 1.75, 1.65) }),
  tail: new THREE.MeshBasicMaterial({ color: new THREE.Color(1.25, 0.002, 0.012) }),
  tyre: std({ vertexColors: true, roughness: 0.88, metalness: 0 }),
  rim: std({ vertexColors: true, roughness: 0.27, metalness: 0.95 }),
};

let shared = null;
function sharedGeometry() {
  if (shared) return shared;
  const shadow = new THREE.PlaneGeometry(2.7, 5.4).rotateX(-Math.PI / 2);
  shared = { body: buildBody(), tyre: buildTyre(), rim: buildRim(), shadow };
  return shared;
}

// soft contact shadow under the chassis, on top of the sun shadow
const contactMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2,
  vertexShader: 'varying vec2 vUv; void main(){vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `varying vec2 vUv;
    void main(){
      vec2 p = (vUv - .5) * vec2(2.7, 5.4);
      vec2 q = abs(p) - vec2(.62, 1.85);
      float body = 1. - smoothstep(-.25, .6, length(max(q, 0.)) + min(max(q.x, q.y), 0.));
      vec2 w = vec2(abs(p.x) - .84, min(abs(p.y + 1.42), abs(p.y - 1.38)));
      float tyres = 1. - smoothstep(.04, .32, length(w * vec2(1.3, 1.)));
      gl_FragColor = vec4(0., 0., 0., clamp(body * .62 + tyres * .55, 0., .88));
    }`,
});

export function makeCar(color, { lights = false } = {}) {
  const geo = sharedGeometry();
  const car = new THREE.Group();
  // deep metallic base under a glossy clear coat
  const paint = new THREE.MeshPhysicalMaterial({
    color, roughness: 0.34, metalness: 0.68, clearcoat: 1, clearcoatRoughness: 0.025,
  });
  const add = (parent, g, mat, casts = false) => {
    const m = new THREE.Mesh(g, mat);
    m.castShadow = casts;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  };

  add(car, geo.body.paint, paint, true);
  add(car, geo.body.glass, MATS.glass);
  add(car, geo.body.gloss, MATS.gloss, true);
  add(car, geo.body.matte, MATS.matte, true);
  add(car, geo.body.metal, MATS.metal);
  add(car, geo.body.head, MATS.head);
  add(car, geo.body.tail, MATS.tail);

  const wheels = [];
  for (const z of WHEEL_Z) {
    for (const s of [-1, 1]) {
      const wheel = new THREE.Group(); // spun by the caller around x
      const face = new THREE.Group();  // turns the rim face outwards
      face.rotation.y = s > 0 ? 0 : Math.PI;
      add(face, geo.tyre, MATS.tyre, true);
      add(face, geo.rim, MATS.rim);
      wheel.add(face);
      wheel.position.set(WHEEL_X * s, WHEEL_R, z);
      wheels.push(wheel);
      car.add(wheel);
    }
  }

  const shadow = new THREE.Mesh(geo.shadow, contactMat);
  shadow.position.y = 0.012;
  shadow.renderOrder = 1;
  car.add(shadow);

  let spot = null;
  if (lights) {
    spot = new THREE.SpotLight('#fff1d8', 0, 90, 0.5, 0.7, 1.1);
    spot.position.set(0, 0.75, -2.45);
    spot.target.position.set(0, -0.4, -22);
    car.add(spot, spot.target);
  }
  return { group: car, wheels, spot, paint };
}
