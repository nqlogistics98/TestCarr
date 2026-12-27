// Destination pack: northern and central Europe. London, Sognefjord, Lauterbrunnen, the Dutch
// bulb country, the Scottish Highlands, Moscow in winter and Hallstatt. Everything here is modelled
// in code from the real things (no brands, logos or copied designs).
import { vehicleObject } from '../vehicles.js';
import { bodyGeometry, figure, hug, strap, prewarm, adopt } from '../animals.js';
import { standIn } from '../vegetation.js';
import * as THREE from 'three';
import * as terrain from './terrain.js';
import { matchGroups } from './kit.js';

const { sides, flat, hills, mountains, lake, river, valley, cliff, terraces, coast, clamp01, smooth, lerp, fbm, hash, ridged } = terrain;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const TAU = Math.PI * 2, PI = Math.PI;
const at = (r, list) => list[(r() * list.length) | 0];
const range = (r, a, b) => a + (b - a) * r();

// position / rotation / scale matrix for b.mesh
const mtx = (x, y, z, { rx = 0, ry = 0, rz = 0, s = 1 } = {}) => new THREE.Matrix4().compose(
  V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), Array.isArray(s) ? V(...s) : V(s, s, s));

let SHAPES = null; // small smooth primitives, made on first use
const shapes = () => (SHAPES ||= {
  ball: new THREE.SphereGeometry(1, 12, 8), ball8: new THREE.SphereGeometry(1, 8, 6), ico: new THREE.IcosahedronGeometry(1, 0),
});

// smooth ellipsoid
const blob = (b, x, y, z, rx, ry, rz, mat, { small = false, rot } = {}) => b.mesh(small ? shapes().ball8 : shapes().ball, mat, mtx(x, y, z, { s: [rx, ry, rz], ...rot }));

// an irregular boulder: broken faces, a flat foot, and moss or lichen on what looks at the sky
function boulder(b, rnd, x, y, z, rx, ry, rz, { stone = ['stone#a6a49c', 'stone#908e86', 'stone#b4b1a8'], moss = 'stone#737a52', mossy = 0.45, detail = 2 } = {}) {
  const g = new THREE.IcosahedronGeometry(1, detail), p = g.attributes.position, k = rnd() * 90, v = V(), lean = (rnd() - 0.5) * 0.5;
  const cut = [0, 1, 2].map(() => ({ n: V(rnd() - 0.5, rnd() * 0.7 - 0.2, rnd() - 0.5).normalize(), at: 0.62 + rnd() * 0.2 }));
  const pts = [];
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    // (a function of the point alone, so the skin stays closed)
    v.multiplyScalar(1 + 0.45 * fbm(v.x * 1.8 + k, v.y * 1.8 + v.z * 1.3) + 0.2 * fbm(v.z * 4.3 + k, v.x * 3.7 - v.y * 2.9));
    for (const c of cut) { const over = v.dot(c.n) - c.at; if (over > 0) v.addScaledVector(c.n, -over); }
    v.y = Math.max(v.y, -0.45);
    pts.push(V(x + (v.x + v.y * lean) * rx, y + v.y * ry, z + v.z * rz));
  }
  // normals half-way between the facet and the rounded whole: weathered, neither a crystal nor a pebble
  const n = V(), e = V(), round = new Map(), key = (q) => `${q.x.toFixed(3)},${q.y.toFixed(3)},${q.z.toFixed(3)}`, faces = [];
  for (let i = 0; i < pts.length; i += 3) {
    faces.push(n.subVectors(pts[i + 1], pts[i]).cross(e.subVectors(pts[i + 2], pts[i])).clone());
    for (let j = 0; j < 3; j++) { const q = key(pts[i + j]); if (!round.has(q)) round.set(q, V()); round.get(q).add(faces[i / 3]); }
  }
  for (let i = 0; i < pts.length; i += 3) {
    const face = faces[i / 3].normalize(), mid = V().add(pts[i]).add(pts[i + 1]).add(pts[i + 2]).divideScalar(3);
    const normals = [0, 1, 2].map((j) => round.get(key(pts[i + j])).clone().normalize().multiplyScalar(0.55).addScaledVector(face, 0.45).normalize());
    const patch = fbm(mid.x * 2.3 + k, mid.z * 2.3 + mid.y);
    b.tri(pts[i], pts[i + 1], pts[i + 2], face.y > 0.66 && patch > 0.3 - mossy * 0.55 ? moss : stone[(k | 0) % stone.length], null, normals);
  }
  g.dispose();
}
// a few different boulders (with a smaller stone or two at the foot of each) as parts pre_0 .. pre_3
const boulderParts = (kit, pre, o) => Object.fromEntries([0, 1, 2, 3].map((i) => [`${pre}${i}`, (b) => {
  const r = kit.rng(140 + i);
  boulder(b, r, 0, 0.3, 0, 0.95 + r() * 0.35, 0.6 + r() * 0.45, 0.75 + r() * 0.3, o);
  if (i % 2 === 0) boulder(b, r, 1.0, 0.1, 0.4, 0.42, 0.3, 0.4, o);
  if (i > 1) boulder(b, r, -0.8, 0.08, 0.55, 0.34, 0.24, 0.3, o);
}]));

// banded rock faces: beds, black seep streaks, green ledges and (above `snow`) snow left in the gullies
const rockFace = ({ from = 12, rise = 14, tint = [0.68, 0.7, 0.72], bed = 9, snow = 1e9, green = 0.16, veg = [0.5, 0.78, 0.42], top = 170, warm = 0, rim = 1e9 } = {}) => (s, d, y, ry) => {
  const a = Math.abs(d), up = y - ry;
  if (up < rise || a < from) return null;
  // forest on the tops, above the drop
  if (a > rim && up > 110 && fbm(s / 70 + 2, a / 40) > -0.2) return ['meadow', [0.4, 0.62, 0.36]];
  const wavy = fbm(s / 120, a / 80);
  if (fbm(s / 46 + 3, up / 24 + 1.3 * fbm(s / 80, a / 50)) > green && up < top) return ['meadow', veg];
  if (up > snow + 30 * fbm(s / 60, a / 40) && fbm(s / 23 + 9, a / 90) > 0.16) return ['sand', [2.9, 3.0, 3.2]];
  const band = fbm(y / bed + 2.2 * wavy, s / 500 + 7, 2), streak = fbm(s / 8 + 5, up / 110, 3) > 0.2 ? 0.62 : 1;
  const k = (1 + 0.75 * band) * streak, w = warm * Math.max(0, fbm(y / (bed * 2.3) + 9 + wavy, 3));
  return ['rock', [tint[0] * k * (1 + w), tint[1] * k * (1 + w * 0.6), tint[2] * k]];
};

// tapered round bar between two points: limbs, necks, trunks, branches, horns
function limb(b, p0, p1, r0, r1, mat, seg = 6, cap = false) {
  const dir = V().subVectors(p1, p0), len = dir.length();
  if (len < 1e-4) return;
  dir.divideScalar(len);
  const g = new THREE.CylinderGeometry(r1, r0, len, seg, 1, !cap).translate(0, len / 2, 0);
  const m = new THREE.Matrix4().compose(p0, new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), dir), V(1, 1, 1));
  b.mesh(g, mat, m);
  g.dispose();
}

// a flat outline [[x, y], ...] (counter-clockwise seen from the front) given thickness between z0 and z1
function extrude(b, pts, z0, z1, mat, { side = mat, back = true } = {}) {
  const v = pts.map(([x, y]) => new THREE.Vector2(x, y));
  for (const tri of THREE.ShapeUtils.triangulateShape(v, [])) {
    let [i, j, k] = tri;
    const area = (v[j].x - v[i].x) * (v[k].y - v[i].y) - (v[k].x - v[i].x) * (v[j].y - v[i].y);
    if (area < 0) [j, k] = [k, j];
    const F = (n) => V(v[n].x, v[n].y, z1), B = (n) => V(v[n].x, v[n].y, z0);
    b.tri(F(i), F(j), F(k), mat);
    if (back) b.tri(B(i), B(k), B(j), mat);
  }
  for (let i = 0; i < pts.length; i++) {
    const [x0, y0] = pts[i], [x1, y1] = pts[(i + 1) % pts.length];
    b.quad(V(x0, y0, z0), V(x1, y1, z0), V(x1, y1, z1), V(x0, y0, z1), side);
  }
}

/* ================================ house building ================================ */
// a window standing proud of the wall plane z: pane, frame bars and sill (the pane lights at night)
function win(b, x, y, z, w, h, { frame = 'paint#e9e6dc', fill = 'window', shutter, sill = true, cross = false, bar = 0.07, lit } = {}) {
  const hw = w / 2;
  const pane = lit === undefined ? fill : { l: fill, cell: lit };
  b.quad(V(x - hw, y, z + 0.02), V(x + hw, y, z + 0.02), V(x + hw, y + h, z + 0.02), V(x - hw, y + h, z + 0.02), pane);
  for (const [x0, y0, x1, y1] of [[x - hw - bar, y - bar, x - hw, y + h + bar], [x + hw, y - bar, x + hw + bar, y + h + bar], [x - hw, y + h, x + hw, y + h + bar], [x - hw, y - bar, x + hw, y]]) {
    b.quad(V(x0, y0, z + 0.06), V(x1, y0, z + 0.06), V(x1, y1, z + 0.06), V(x0, y1, z + 0.06), frame);
  }
  if (cross) {
    b.quad(V(x - bar / 3, y, z + 0.05), V(x + bar / 3, y, z + 0.05), V(x + bar / 3, y + h, z + 0.05), V(x - bar / 3, y + h, z + 0.05), frame);
    b.quad(V(x - hw, y + h * 0.55, z + 0.05), V(x + hw, y + h * 0.55, z + 0.05), V(x + hw, y + h * 0.55 + bar * 0.7, z + 0.05), V(x - hw, y + h * 0.55 + bar * 0.7, z + 0.05), frame);
  }
  if (sill) b.box(x - hw - bar * 1.6, y - bar * 2.2, z - 0.02, x + hw + bar * 1.6, y - bar, z + 0.12, frame);
  if (shutter) {
    for (const k of [-1, 1]) {
      const a = x + k * (hw + bar), c = x + k * (hw + bar + w * 0.5);
      b.quad(V(Math.min(a, c), y - 0.02, z + 0.05), V(Math.max(a, c), y - 0.02, z + 0.05), V(Math.max(a, c), y + h + 0.02, z + 0.05), V(Math.min(a, c), y + h + 0.02, z + 0.05), shutter);
    }
  }
}

// window box or hanging basket full of flowers
function flowers(b, x, y, z, w, rnd, { heads = ['#d21f2a', '#e8333a'], n = 26, box = 'wood#5a3a22' } = {}) {
  if (box) b.box(x - w / 2, y - 0.16, z - 0.02, x + w / 2, y, z + 0.2, box);
  for (let i = 0; i < n; i++) {
    const p = V(x + (rnd() - 0.5) * w, y + rnd() * 0.16, z + 0.06 + rnd() * 0.2);
    const leaf = rnd() < 0.45;
    const m = leaf ? (rnd() < 0.5 ? 'leaf#3f6b24' : 'leaf#578a2e') : `paint${at(rnd, heads)}`;
    const s = leaf ? 0.13 : 0.09;
    b.tri(p.clone().add(V(-s / 2, 0, 0)), p.clone().add(V(s / 2, 0, 0.02)), p.clone().add(V(0, s, 0.01)), m);
    if (!leaf) b.tri(p.clone().add(V(-s / 2, s * 0.7, 0.01)), p.clone().add(V(0, -s * 0.3, 0.01)), p.clone().add(V(s / 2, s * 0.7, 0.01)), m);
  }
}

function chimney(b, x, y, z, { w = 0.55, d = 0.55, h = 1.2, mat = 'brick#a0604a', pots = 2, pot = 'paint#a8583a' } = {}) {
  b.box(x - w / 2, y - 0.8, z - d / 2, x + w / 2, y + h, z + d / 2, mat, { top: false });
  b.box(x - w / 2 - 0.06, y + h, z - d / 2 - 0.06, x + w / 2 + 0.06, y + h + 0.1, z + d / 2 + 0.06, 'stone#b9b2a4');
  for (let i = 0; i < pots; i++) {
    const px = x + (pots > 1 ? (i / (pots - 1) - 0.5) * (w - 0.24) : 0);
    b.cyl(px, y + h + 0.1, z, 0.1, 0.075, 0.34, pot, { seg: 7 });
  }
}

// roof ridged along z, gable to the front and back
function gableFront(b, w, d, y, rise, roof, { over = 0.45, wall, under, ridge = true } = {}) {
  b.at(0, 0, 0, PI / 2, () => b.gable(0, y, 0, d, w, rise, roof, { over, wall, under, ridge }));
}

// four walls with windows; front faces +z. Returns the eaves height.
function walls(b, { w, d, y0 = 0.35, floors = 2, fh = 2.8, wall, front = {}, side = {}, back = true, sides: withSides = true, plinth = 'stone#8b857a', base = 1.6 }) {
  const H = y0 + floors * fh;
  if (plinth) b.box(-w / 2 - 0.08, -base, -d / 2 - 0.08, w / 2 + 0.08, y0, d / 2 + 0.08, plinth);
  b.facade({ x0: -w / 2, x1: w / 2, y0, z: d / 2, floors, fh, wall, cornice: false, ...front });
  for (const k of [-1, 1]) {
    if (!withSides) b.quad(V(k * w / 2, y0, k * d / 2), V(k * w / 2, y0, -k * d / 2), V(k * w / 2, H, -k * d / 2), V(k * w / 2, H, k * d / 2), wall);
    else b.at(k * w / 2, 0, 0, k * PI / 2, () => b.facade({ x0: -d / 2, x1: d / 2, y0, z: 0, floors, fh, wall, cornice: false, bays: Math.max(1, Math.round(d / 3.6)), ww: 0.34, wh: 0.5, win: front.win, frame: front.frame, ...side }));
  }
  if (back) b.quad(V(w / 2, y0, -d / 2), V(-w / 2, y0, -d / 2), V(-w / 2, H, -d / 2), V(w / 2, H, -d / 2), wall);
  return H;
}

// a flag as a waving grid; colour(u, v) gives the hex colour at u (hoist to fly) and v (foot to head)
function flag(b, x, y, z, w, h, colour, { nu = 14, nv = 10, wave = 0.12 } = {}) {
  const P = (u, v) => V(x + u * w, y + v * h - u * u * h * 0.12, z + Math.sin(u * 7) * wave * u);
  for (let i = 0; i < nu; i++) {
    for (let j = 0; j < nv; j++) {
      const m = { l: 'fabric', c: colour((i + 0.5) / nu, (j + 0.5) / nv), glow: 0.12 };
      b.quad(P(i / nu, j / nv), P((i + 1) / nu, j / nv), P((i + 1) / nu, (j + 1) / nv), P(i / nu, (j + 1) / nv), m, { double: true });
    }
  }
}
function flagPole(b, x, z, h, colour, o = {}) {
  b.cyl(x, 0, z, 0.06, 0.035, h, 'paint#e8e6e0', { seg: 7 });
  blob(b, x, h + 0.06, z, 0.07, 0.07, 0.07, 'metal#d4af37', { small: true });
  const fw = o.w ?? h * 0.22;
  flag(b, x + 0.05, h - fw * 0.68, z, fw, fw * 0.64, colour, o);
}
const FLAGS = {
  nl: (u, v) => (v > 2 / 3 ? '#ae1c28' : v > 1 / 3 ? '#ffffff' : '#21468b'),
  at: (u, v) => (v > 2 / 3 || v < 1 / 3 ? '#c8102e' : '#ffffff'),
  ru: (u, v) => (v > 2 / 3 ? '#ffffff' : v > 1 / 3 ? '#0039a6' : '#d52b1e'),
  ch: (u, v) => ((Math.abs(u - 0.5) < 0.1 && Math.abs(v - 0.5) < 0.32) || (Math.abs(v - 0.5) < 0.11 && Math.abs(u - 0.5) < 0.3) ? '#ffffff' : '#d52b1e'),
  no: (u, v) => {
    const a = Math.abs(u - 0.36), c = Math.abs(v - 0.5);
    return a < 0.05 || c < 0.07 ? '#00205b' : a < 0.1 || c < 0.14 ? '#ffffff' : '#ba0c2f';
  },
  sco: (u, v) => (Math.abs(v - u) < 0.1 || Math.abs(v - (1 - u)) < 0.1 ? '#ffffff' : '#005eb8'),
  uk: (u, v) => {
    const dx = Math.abs(u - 0.5) * 2, dy = Math.abs(v - 0.5) * 2;
    if (dx < 0.11 || dy < 0.2) return '#c8102e';
    if (dx < 0.2 || dy < 0.34) return '#ffffff';
    const diag = Math.abs(dy - dx);
    return diag < 0.09 ? '#c8102e' : diag < 0.22 ? '#ffffff' : '#012169';
  },
};

/* ================================ fences, walls, furniture ================================ */
// dry-stone wall of irregular stones, len metres along x
function stoneWall(b, len, rnd, { h = 0.9, mat = ['rubble#8d877c', 'rubble#9a9488', 'rubble#7d7a72'] } = {}) {
  b.box(-len / 2, -0.4, -0.22, len / 2, h * 0.82, 0.22, at(rnd, mat), { top: false });
  for (let x = -len / 2; x < len / 2 - 0.1;) {
    const w = range(rnd, 0.3, 0.6), t = range(rnd, 0.12, 0.24);
    b.box(x, h * 0.8, -0.24, Math.min(len / 2, x + w), h * 0.82 + t, 0.24, at(rnd, mat));
    x += w + 0.02;
  }
}
// post-and-rail wooden fence along x
function fence(b, len, { h = 1.05, mat = 'wood#8a7258', gap = 1.6, rails = [0.45, 0.85] } = {}) {
  const n = Math.max(1, Math.round(len / gap));
  for (let i = 0; i <= n; i++) b.cyl(-len / 2 + (len * i) / n, -0.3, 0, 0.06, 0.05, h + 0.3, mat, { seg: 5 });
  for (const y of rails) b.beam(V(-len / 2, y, 0), V(len / 2, y, 0), 0.07, mat);
}
function bench(b, { mat = 'wood#7a5232', iron = 'metal#23262a' } = {}) {
  for (let i = 0; i < 3; i++) b.box(-0.9, 0.42, -0.18 + i * 0.14, 0.9, 0.46, -0.07 + i * 0.14, mat);
  for (let i = 0; i < 3; i++) b.box(-0.9, 0.56 + i * 0.13, -0.27 - i * 0.02, 0.9, 0.66 + i * 0.13, -0.23 - i * 0.02, mat);
  for (const x of [-0.78, 0.78]) {
    b.beam(V(x, 0, 0.16), V(x, 0.44, 0.16), 0.06, iron).beam(V(x, 0, -0.2), V(x, 0.94, -0.3), 0.06, iron).beam(V(x, 0.62, -0.24), V(x, 0.62, 0.2), 0.05, iron);
  }
}
function barrel(b, x, y, z, r, h, mat = 'wood#7a5030') {
  b.lathe(x, y, z, [[r * 0.84, 0], [r, h * 0.3], [r, h * 0.7], [r * 0.84, h]], mat, { seg: 10 });
  b.lathe(x, y, z, [[r * 0.84, h], [0.001, h]], mat, { seg: 10, flat: true });
  for (const k of [0.16, 0.84]) b.cyl(x, y + h * k, z, r * 0.99, r * 0.99, 0.05, 'metal#3a3a3a', { seg: 10, cap: false });
}
function crate(b, x, y, z, s, mat = 'wood#a8825a') {
  b.box(x - s / 2, y, z - s / 2, x + s / 2, y + s * 0.6, z + s / 2, mat);
  for (const k of [0.1, 0.45]) b.box(x - s / 2 - 0.01, y + s * k, z + s / 2 - 0.01, x + s / 2 + 0.01, y + s * k + 0.04, z + s / 2 + 0.02, 'wood#6a4c30');
}
// market stall: trestle, goods painted by fill(b), striped awning
function stall(b, cloth, fill, { w = 2.4 } = {}) {
  const hw = w / 2;
  for (const x of [-hw, hw]) for (const z of [-0.55, 0.55]) b.beam(V(x, 0, z), V(x, z > 0 ? 2.15 : 2.5, z), 0.06, 'wood#6a5036');
  b.box(-hw, 0.74, -0.55, hw, 0.84, 0.55, 'wood#8a6a48', { bottom: true });
  b.box(-hw, 0.25, -0.5, hw, 0.74, 0.45, `fabric${cloth[0]}`);
  for (let i = 0; i < 8; i++) {
    const x0 = -hw - 0.1 + (i * (w + 0.2)) / 8, x1 = x0 + (w + 0.2) / 8;
    const m = `fabric${cloth[i % 2]}`;
    b.quad(V(x0, 2.12, 0.78), V(x1, 2.12, 0.78), V(x1, 2.55, -0.55), V(x0, 2.55, -0.55), m, { double: true });
    b.quad(V(x0, 1.92, 0.78), V(x1, 1.92, 0.78), V(x1, 2.12, 0.78), V(x0, 2.12, 0.78), m, { double: true });
  }
  fill?.(b);
}

/* ================================ people ================================ */
// a smooth skin over a chain of elliptical cross-sections [{ c, rx, rz }]; the ends are closed
function skinned(b, rings, mat, seg = 8) {
  const pos = [], idx = [], u = V(), v = V(), t = V();
  for (let j = 0; j < rings.length; j++) {
    const r = rings[j];
    t.subVectors(rings[Math.min(rings.length - 1, j + 1)].c, rings[Math.max(0, j - 1)].c).normalize();
    u.set(1, 0, 0).addScaledVector(t, -t.x);
    if (u.lengthSq() < 0.05) u.set(0, 0, 1).addScaledVector(t, -t.z);
    u.normalize();
    v.crossVectors(t, u);
    for (let i = 0; i < seg; i++) {
      const a = (i / seg) * TAU, c = Math.cos(a) * r.rx, s = Math.sin(a) * (r.rz ?? r.rx);
      pos.push(r.c.x + u.x * c + v.x * s, r.c.y + u.y * c + v.y * s, r.c.z + u.z * c + v.z * s);
    }
  }
  for (let j = 0; j < rings.length - 1; j++) for (let i = 0; i < seg; i++) {
    const p = j * seg + i, q = j * seg + ((i + 1) % seg);
    idx.push(p, q, q + seg, p, q + seg, p + seg);
  }
  for (const [j, flip] of [[0, true], [rings.length - 1, false]]) {
    const n = pos.length / 3, c = rings[j].c;
    pos.push(c.x, c.y, c.z);
    for (let i = 0; i < seg; i++) {
      const p = j * seg + i, q = j * seg + ((i + 1) % seg);
      if (flip) idx.push(n, q, p); else idx.push(n, p, q);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  b.mesh(g, mat);
  g.dispose();
}

// An adult about 1.72 m tall standing on the origin, facing +z. pose: stand walk sit skate
function person(b, o = {}) {
  const { coat = '#34496a', tint = false, legs = '#272a31', skin = '#c8967a', hair = '#3b2a1d', hat, hatColour = '#222222', pose = 'stand', h = 1.72, skirt, scarf, arms = 'down', shoe = '#1c1a19', x = 0, z = 0, ry = 0, y = 0, hands: held } = o;
  const k = h / 1.72;
  b.at(x, y, z, ry, () => {
    const cloth = tint ? { l: 'fabric', c: '#ffffff', tint: true } : `fabric${coat}`;
    const trouser = `fabric${legs}`, flesh = `paint${skin}`;
    const P = (px, py, pz) => V(px * k, py * k, pz * k);
    const R = (c, rx, rz = rx) => ({ c, rx: rx * k, rz: rz * k });
    const mid = (a, c, t) => a.clone().lerp(c, t);
    const hip = pose === 'sit' ? 0.54 : 0.92;
    for (const s of [-1, 1]) {
      let knee, foot;
      if (pose === 'sit') { knee = P(s * 0.12, hip, 0.42); foot = P(s * 0.12, 0.08, 0.46); }
      else if (pose === 'walk') { knee = P(s * 0.095, 0.5, s * 0.13 + 0.02); foot = P(s * 0.095, 0.08, s * 0.28); }
      else if (pose === 'skate') { knee = P(s * 0.17, 0.49, s > 0 ? 0.2 : -0.06); foot = P(s * 0.2, 0.09, s > 0 ? 0.22 : -0.3); }
      else { knee = P(s * 0.1, 0.5, 0.008); foot = P(s * 0.105, 0.08, -0.005); }
      const top = P(s * 0.084, hip - 0.02, 0);
      skinned(b, [R(top, 0.078, 0.086), R(mid(top, knee, 0.5), 0.07, 0.074), R(knee, 0.052, 0.056), R(mid(knee, foot, 0.32), 0.058, 0.064), R(mid(knee, foot, 0.72), 0.042, 0.044), R(foot, 0.043, 0.046)], trouser, 7);
      const f = (dz, dy, rx, ry2) => R(V(foot.x, foot.y + dy * k, foot.z + dz * k), rx, ry2);
      skinned(b, [f(-0.065, -0.035, 0.03, 0.03), f(-0.02, -0.03, 0.05, 0.05), f(0.08, -0.048, 0.052, 0.034), f(0.165, -0.058, 0.032, 0.022)], `paint${shoe}`, 6);
    }
    const lean = pose === 'skate' ? 0.22 : pose === 'walk' ? 0.05 : 0;
    const T = (q, rx, rz, cz = 0) => R(P(0, q - 0.92 + hip, cz + (q - 0.92) * lean), rx, rz);
    // trousers at the hips, and the jacket falling over them
    skinned(b, [T(0.85, 0.11, 0.08), T(0.9, 0.158, 0.1), T(0.98, 0.14, 0.092)], trouser, 10);
    skinned(b, [T(0.875, 0.168, 0.108), T(0.97, 0.156, 0.103), T(1.07, 0.125, 0.088), T(1.2, 0.148, 0.108, 0.006), T(1.32, 0.172, 0.116, 0.008), T(1.42, 0.184, 0.096), T(1.475, 0.13, 0.072, -0.006), T(1.5, 0.056, 0.056)], cloth, 10);
    if (skirt) skinned(b, [R(P(0, hip - 0.4, 0), 0.215, 0.18), R(P(0, hip - 0.18, 0), 0.19, 0.15), R(P(0, hip + 0.04, 0), 0.155, 0.11), R(P(0, hip + 0.12, 0), 0.13, 0.092)], `fabric${skirt}`, 12);
    const sh = hip + 0.5, shz = (sh - hip) * lean;
    for (const s of [-1, 1]) {
      const shoulder = P(s * 0.175, sh - 0.015, shz);
      let elbow = P(s * 0.232, sh - 0.29, shz - 0.01), hand = P(s * 0.245, sh - 0.54, shz + 0.035);
      if (pose === 'walk') { hand = P(s * 0.245, sh - 0.52, shz - s * 0.19); elbow = P(s * 0.232, sh - 0.29, shz - s * 0.085); }
      if (arms === 'front' || pose === 'sit') { elbow = P(s * 0.235, sh - 0.27, shz + 0.07); hand = P(s * 0.11, sh - 0.33, shz + 0.31); }
      if (arms === 'out' || pose === 'skate') { elbow = P(s * 0.41, sh - 0.18, shz); hand = P(s * 0.62, sh - 0.28, shz + 0.08); }
      if (arms === 'wave' && s > 0) { elbow = P(0.37, sh - 0.04, shz); hand = P(0.41, sh + 0.23, shz + 0.04); }
      if (held) { hand = P(...held[s > 0 ? 1 : 0]); elbow = mid(shoulder, hand, 0.5).add(P(s * 0.09, -0.11, -0.05)); }
      const inner = P(s * 0.12, sh - 0.01, shz);
      skinned(b, [R(inner, 0.05), R(shoulder, 0.057, 0.06), R(mid(shoulder, elbow, 0.55), 0.045), R(elbow, 0.037), R(mid(elbow, hand, 0.35), 0.039), R(hand, 0.026)], cloth, 7);
      const tip = hand.clone().addScaledVector(V().subVectors(hand, elbow).normalize(), 0.085 * k);
      skinned(b, [R(hand, 0.024, 0.018), R(mid(hand, tip, 0.45), 0.036, 0.022), R(tip, 0.016, 0.012)], flesh, 6);
    }
    const head = P(0, sh + 0.228, shz + 0.012 + (pose === 'skate' ? 0.05 : 0));
    skinned(b, [R(P(0, sh + 0.05, shz), 0.05), R(P(0, sh + 0.13, shz + 0.005), 0.044), R(P(0, sh + 0.18, shz + 0.01), 0.042)], flesh, 8);
    blob(b, head.x, head.y, head.z, 0.078 * k, 0.11 * k, 0.096 * k, flesh);
    blob(b, head.x, head.y - 0.012 * k, head.z + 0.093 * k, 0.014 * k, 0.026 * k, 0.018 * k, flesh, { small: true });
    for (const s of [-1, 1]) {
      blob(b, head.x + s * 0.028 * k, head.y + 0.012 * k, head.z + 0.088 * k, 0.011 * k, 0.006 * k, 0.006 * k, 'paint#3a2a24', { small: true });
      blob(b, head.x + s * 0.079 * k, head.y - 0.004 * k, head.z, 0.012 * k, 0.026 * k, 0.018 * k, flesh, { small: true });
    }
    blob(b, head.x, head.y + 0.036 * k, head.z - 0.022 * k, 0.088 * k, 0.094 * k, 0.096 * k, `fabric${hair}`);
    if (hat === 'cap') { blob(b, head.x, head.y + 0.078 * k, head.z - 0.005 * k, 0.098 * k, 0.058 * k, 0.108 * k, `fabric${hatColour}`); b.box(head.x - 0.06 * k, head.y + 0.062 * k, head.z + 0.07 * k, head.x + 0.06 * k, head.y + 0.076 * k, head.z + 0.17 * k, `fabric${hatColour}`); }
    if (hat === 'beanie') { blob(b, head.x, head.y + 0.064 * k, head.z - 0.006 * k, 0.1 * k, 0.092 * k, 0.11 * k, `fabric${hatColour}`); blob(b, head.x, head.y + 0.165 * k, head.z, 0.032 * k, 0.032 * k, 0.032 * k, 'fabric#e8e4da', { small: true }); }
    if (hat === 'brim') { b.lathe(head.x, head.y + 0.066 * k, head.z, [[0.19 * k, 0], [0.098 * k, 0.014], [0.09 * k, 0.09 * k], [0.06 * k, 0.115 * k], [0.004, 0.12 * k]], `fabric${hatColour}`, { seg: 14 }); }
    if (hat === 'ushanka') {
      b.lathe(head.x, head.y + 0.02 * k, head.z, [[0.12 * k, 0.02], [0.128 * k, 0.09 * k], [0.085 * k, 0.155 * k], [0.01, 0.17 * k]], `fabric${hatColour}`, { seg: 12 });
      for (const s of [-1, 1]) blob(b, head.x + s * 0.1 * k, head.y - 0.03 * k, head.z, 0.035 * k, 0.095 * k, 0.055 * k, `fabric${hatColour}`, { small: true });
    }
    if (scarf) skinned(b, [R(P(0, sh + 0.02, shz), 0.1, 0.085), R(P(0, sh + 0.08, shz), 0.075, 0.07), R(P(0, sh + 0.115, shz), 0.052)], `fabric${scarf}`, 10);
  });
}

// someone seen from a hundred metres off (decks, far bridges): the same proportions in a few faces
function farPerson(b, { x = 0, y = 0, z = 0, coat = '#34496a', legs = '#272a31', pose = 'stand' }) {
  const hip = pose === 'sit' ? 0.5 : 0.9;
  if (pose !== 'sit') for (const s of [-0.1, 0.1]) b.box(x + s - 0.06, y, z - 0.07, x + s + 0.06, y + hip, z + 0.07, `fabric${legs}`, { top: false });
  b.box(x - 0.19, y + hip, z - 0.11, x + 0.19, y + hip + 0.6, z + 0.11, `fabric${coat}`);
  blob(b, x, y + hip + 0.76, z, 0.1, 0.12, 0.11, 'paint#b88a70', { small: true });
}

/* ================================ animals ================================ */
// The bodies are the game's one animal library (animals.js); here only who wears which coat.

// curved horn of tapering pieces through the given points
function horn(b, pts, r, mat) {
  for (let i = 0; i < pts.length - 1; i++) limb(b, pts[i], pts[i + 1], r * (1 - i / pts.length), r * (1 - (i + 1) / pts.length) + 0.004, mat, 6);
}

// a few hundred metres off, a beast is its bulk, four legs and a head
function farBeast(b, { coat, point = coat, len = 1.6, r = 0.36, leg = 0.6 }) {
  blob(b, 0, leg + r * 0.85, 0, r * 0.9, r, len / 2, `fabric${coat}`, { small: true });
  blob(b, 0, leg + r * 1.4, len * 0.52, r * 0.42, r * 0.5, r * 0.65, `fabric${point}`, { small: true });
  for (const x of [-1, 1]) for (const z of [-1, 1]) b.box(x * r * 0.55 - 0.05, 0, z * len * 0.32 - 0.05, x * r * 0.55 + 0.05, leg + 0.1, z * len * 0.32 + 0.05, `fabric${point}`, { top: false });
}

// (flocks and herds are built a little lighter than a lone beast: detail 1)
function sheep(b, rnd, { face = '#1d1917', wool = '#d6cebb', graze = false, horns = false, x = 0, z = 0, ry = 0, detail = 1 } = {}) {
  figure(b, 'sheep', { options: horns ? { horns: true } : {}, coat: [wool, face, '#dad3c0'], pose: graze ? 'graze' : 'stand', x, z, ry, detail });
}

// Highland cow: shaggy ginger coat, a fringe over the eyes and long upswept horns
function highlandCow(b, rnd, { graze = false, coat = '#b0601f', x = 0, z = 0, ry = 0 } = {}) {
  figure(b, 'cow', { options: { highland: true }, coat: [coat, '#6a3414', '#c98d55'], pose: graze ? 'graze' : 'stand', x, z, ry, scale: 0.92, detail: 1 });
}

// dairy cow: black-and-white (Dutch), or grey-brown with horns and a bell (Swiss)
function cow(b, rnd, { kind = 'holstein', graze = false, x = 0, z = 0, ry = 0, detail = 1 } = {}) {
  const dutch = kind === 'holstein';
  const look = { options: dutch ? { coat: 'holstein' } : { horns: true }, coat: dutch ? 'holstein' : ['#7d6450', '#3d2f26', '#c4b7a4'], pose: graze ? 'graze' : 'stand' };
  figure(b, 'cow', { ...look, x, z, ry, detail });
  if (!dutch) {
    // the bell on its leather collar, fitted round the neck wherever the head has taken it
    const h = hug('cow', { ...look, detail });
    const turn = graze ? 0.62 : 0, mid = V(0, 1.16, 0.84).sub(V(0, 1.12, 0.55)).applyAxisAngle(V(1, 0, 0), turn).add(V(0, 1.12, 0.55));
    const collar = h.loop(mid, V(0, 0.42, 0.9).applyAxisAngle(V(1, 0, 0), turn), 18, 0.008, 0.7);
    const low = collar.reduce((a, p) => (p.y < a.y ? p : a));
    b.at(x, 0, z, ry, () => {
      strap(b, collar.slice(0, -1), 0.055, 'fabric#4a2a14', { closed: true });
      b.lathe(low.x, low.y - 0.18, low.z, [[0.085, 0], [0.072, 0.09], [0.038, 0.15], [0.008, 0.17]], 'metal#b98a2e', { seg: 10 });
    });
  }
}

function goat(b, rnd, { coat = '#c9bfae', graze = false, x = 0, z = 0, ry = 0 } = {}) {
  figure(b, 'goat', { coat: [coat, '#3a2c20', '#d6c9b0'], pose: graze ? 'graze' : 'stand', x, z, ry, detail: 1 });
}

// red deer stag with a full head of antlers
function stag(b, rnd, { x = 0, z = 0, ry = 0, antlers = true, graze = false } = {}) {
  figure(b, 'deer', { options: antlers ? { antlers: true } : {}, coat: ['#8b5833', '#3c281a', '#d9c9a6'], pose: graze && !antlers ? 'graze' : 'stand', x, z, ry, detail: 1 });
}

// the statue's long hair: a full tail, and a mane lying on the neck
function horseHair(b, mat, k = 1, y = 0) {
  const ring = (px, py, pz, rx, rz = rx) => ({ c: V(px * k, y + py * k, pz * k), rx: rx * k, rz: rz * k });
  skinned(b, [ring(0, 1.38, -0.9, 0.05), ring(0, 1.32, -1.06, 0.095, 0.09), ring(0, 1.08, -1.14, 0.12, 0.08), ring(0, 0.78, -1.12, 0.09, 0.05), ring(0, 0.56, -1.08, 0.025)], mat, 9);
  skinned(b, [ring(0.035, 1.5, 0.42, 0.02, 0.05), ring(0.045, 1.72, 0.66, 0.035, 0.09), ring(0.045, 1.92, 0.9, 0.03, 0.08), ring(0.02, 2.02, 1.04, 0.012, 0.03)], mat, 7);
}
// a carriage horse, `still` in the shafts
function horse(b, rnd, { coat = '#6a3a1e', mane = '#1e140e', x = 0, z = 0, ry = 0, y = 0, graze = false, still = false } = {}) {
  figure(b, 'horse', { coat: [coat, mane, '#d8d0c0'], pose: graze ? 'graze' : 'stand', x, y, z, ry, scale: 0.94, still });
}

// harness on a carriage horse standing at (x, z): collar, girth, breeching and the two traces
function harness(b, x, z, inner) {
  const h = hug('horse', { coat: ['#6a3a1e', '#1e140e', '#d8d0c0'], scale: 0.94 });
  const leather = 'fabric#1c1410';
  b.at(x, 0, z, 0, () => {
    const collar = h.loop(V(0, 1.33, 0.56), V(0, 0.62, 0.79), 20, 0.012, 0.8);
    strap(b, collar.slice(0, -1), 0.085, leather, { closed: true });
    for (const at of [0.22, -0.55]) strap(b, h.ring(at, -2.5, 2.5, 18, 0.012), 0.06, leather);
    for (const s of [-1, 1]) {
      const side = [0.5, 0.2, -0.15, -0.5].map((q) => V(h.flank(q, 1.13, s) + s * 0.015, 1.13, q));
      strap(b, side, 0.045, leather);
      b.beam(side[side.length - 1], V(s * 0.3, 1.0, -1.5), 0.028, leather);
    }
    b.box(inner * 0.3 - 0.03, 1.2, 0.48, inner * 0.3 + 0.03, 1.26, 0.54, 'metal#c8a23a');
  });
}

// mute swan sitting on the water (waterline at y = 0)
function swan(b, { x = 0, z = 0, ry = 0, detail = 1 } = {}) {
  figure(b, 'swan', { x, z, ry, detail });
}
// mallards: the green-headed drake and his mottled brown duck
function duck(b, { x = 0, z = 0, ry = 0, drake = true } = {}) {
  figure(b, 'duck', { options: drake ? { drake: true, pale: true } : {}, coat: drake ? 'duckdrake' : 'duckhen', pose: 'swim', x, z, ry, detail: 1 });
}

/* ================================ plants ================================ */
// scatter small leaf triangles through an ellipsoid
function leafCloud(b, rnd, cx, cy, cz, rx, ry, rz, n, mats, size) {
  for (let i = 0; i < n; i++) {
    const a = rnd() * TAU, u = rnd() * 2 - 1, q = Math.sqrt(1 - u * u), k = 0.55 + 0.45 * Math.cbrt(rnd());
    const p = V(cx + Math.cos(a) * q * rx * k, cy + u * ry * k, cz + Math.sin(a) * q * rz * k);
    const d1 = V(rnd() - 0.5, rnd() - 0.6, rnd() - 0.5).normalize().multiplyScalar(size);
    const d2 = V(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize().multiplyScalar(size * 0.6);
    b.blade(p.clone().sub(d2), p.clone().add(d2), p.clone().add(d1), mats[(rnd() * mats.length) | 0]);
  }
}

// silver birch: white bark with dark scars, slender upswept branches, small hanging leaves or bare twigs
function birch(b, rnd, { h = 9, bare = false, snow = false, far = false, leaves = ['leaf#7fae3a', 'leaf#97bd48', 'leaf#6a9a30'] } = {}) {
  const lean = (rnd() - 0.5) * 0.7;
  const trunk = (t) => V(lean * t * t, h * t, lean * 0.4 * t);
  for (let i = 0; i < 4; i++) limb(b, trunk(i / 4).add(V(0, i ? 0 : -0.3, 0)), trunk((i + 1) / 4), 0.14 * (1 - i * 0.21), 0.14 * (1 - (i + 1) * 0.21) + 0.012, 'paint#e6e2d8', far ? 4 : 7);
  if (!far) {
    for (let i = 0; i < 16; i++) {
      const t = 0.03 + rnd() * 0.62, p = trunk(t), a = rnd() * TAU, r = 0.14 * (1 - t * 0.8) + 0.008;
      const u = V(Math.cos(a), 0, Math.sin(a)), s = V(-u.z, 0, u.x), c = p.clone().addScaledVector(u, r);
      b.blade(c.clone().addScaledVector(s, -0.07), c.clone().addScaledVector(s, 0.07), c.clone().add(V(0, 0.03 + rnd() * 0.04, 0)), 'paint#2a2622');
    }
  }
  const branches = far ? 6 : 13;
  for (let i = 0; i < branches; i++) {
    const t = 0.38 + (i / branches) * 0.6, a = i * 2.4 + rnd(), from = trunk(t);
    const reach = h * (0.19 - Math.abs(t - 0.62) * 0.17) + rnd() * 0.3;
    const to = from.clone().add(V(Math.cos(a) * reach, h * 0.1 + rnd() * 0.3, Math.sin(a) * reach));
    limb(b, from, to, 0.04 * (1.2 - t), 0.008, bare ? 'wood#4a3c34' : 'paint#b9b3a6', 3);
    if (bare) {
      if (!far) for (let k = 0; k < 7; k++) {
        const p = from.clone().lerp(to, 0.3 + rnd() * 0.7), e = p.clone().add(V((rnd() - 0.5) * 0.9, rnd() * 0.45 - 0.25, (rnd() - 0.5) * 0.9));
        b.blade(p, p.clone().add(V(0.018, 0, 0.012)), e, 'wood#3c302a');
        if (snow && k < 3) b.blade(p.clone().add(V(0, 0.03, 0)), e.clone().lerp(p, 0.5).add(V(0.05, 0.05, 0)), e.clone().lerp(p, 0.4).add(V(-0.05, 0.03, 0.03)), 'fabric#f0f4fa');
      }
    } else {
      leafCloud(b, rnd, to.x, to.y - 0.1, to.z, reach * 0.55, h * 0.085, reach * 0.55, far ? 9 : 46, leaves, far ? 0.3 : 0.14);
      if (!far) leafCloud(b, rnd, from.x * 0.5 + to.x * 0.5, to.y - 0.5, from.z * 0.5 + to.z * 0.5, reach * 0.4, h * 0.07, reach * 0.4, 20, leaves, 0.13);
    }
  }
  if (!bare) leafCloud(b, rnd, lean, h * 0.95, lean * 0.4, h * 0.09, h * 0.11, h * 0.09, far ? 8 : 60, leaves, far ? 0.3 : 0.14);
}

// Norway spruce or Siberian fir in deep snow: drooping tiers with snow lying on them
function snowSpruce(b, rnd, { h = 8, far = false, snow = 1 } = {}) {
  limb(b, V(0, -0.3, 0), V(0, h * 0.94, 0), h * 0.022, 0.02, 'wood#4a382a', far ? 4 : 6);
  const tiers = far ? 5 : 10;
  for (let t = 0; t < tiers; t++) {
    const u = t / tiers, y = h * (0.14 + u * 0.82), r = h * 0.21 * (1 - u * 0.85) + 0.15, arms = far ? 6 : 11;
    for (let i = 0; i < arms; i++) {
      const a = (i / arms) * TAU + t * 1.3 + rnd() * 0.4, len = r * (0.8 + rnd() * 0.4);
      const d = V(Math.cos(a), 0, Math.sin(a)), s = V(-d.z, 0, d.x);
      const root = V(0, y + h * 0.07, 0), tip = d.clone().multiplyScalar(len).setY(y - len * 0.22);
      const mid = d.clone().multiplyScalar(len * 0.55).setY(y + 0.02);
      const l = mid.clone().addScaledVector(s, len * 0.33), rr = mid.clone().addScaledVector(s, -len * 0.33);
      const green = rnd() < 0.5 ? 'leaf#2c4630' : 'leaf#385536';
      b.blade(root, l, tip, green);
      b.blade(root, tip, rr, green);
      if (snow && !far) {
        const up = V(0, 0.07, 0);
        b.blade(root.clone().add(up), mid.clone().addScaledVector(s, len * 0.2 * snow).add(up), tip.clone().lerp(root, 0.12).add(up), 'fabric#e8eef8');
        b.blade(root.clone().add(up), tip.clone().lerp(root, 0.12).add(up), mid.clone().addScaledVector(s, -len * 0.2 * snow).add(up), 'fabric#dfe6f2');
      } else if (snow) b.blade(root.clone().add(V(0, 0.1, 0)), l.clone().add(V(0, 0.08, 0)), rr.clone().add(V(0, 0.08, 0)), 'fabric#e8eef8');
    }
  }
  b.pyramid(0, h * 0.9, 0, 0.3, 0.3, h * 0.1, snow ? 'fabric#e8eef8' : 'leaf#2c4630');
}

// pollard willow (knotwilg): a stout knobbed trunk with a broom of thin upright shoots
function pollard(b, rnd) {
  limb(b, V(0, -0.2, 0), V(0.05, 1.9, 0), 0.3, 0.24, 'bark#8a7a5c', 8);
  blob(b, 0.05, 1.95, 0, 0.36, 0.28, 0.36, 'bark#7a6a50');
  for (let i = 0; i < 64; i++) {
    const a = rnd() * TAU, lean = rnd() * 0.85;
    const from = V(0.05 + Math.cos(a) * 0.26 * rnd(), 2.0, Math.sin(a) * 0.26 * rnd());
    const to = from.clone().add(V(Math.cos(a) * lean * 1.4, 1.2 + rnd() * 1.3, Math.sin(a) * lean * 1.4));
    b.blade(from, from.clone().add(V(0.035, 0, 0.02)), to, 'bark#9a8a4a');
    for (let k = 0; k < 7; k++) {
      const p = from.clone().lerp(to, 0.25 + rnd() * 0.75), e = p.clone().add(V((rnd() - 0.5) * 0.3, 0.05 + rnd() * 0.16, (rnd() - 0.5) * 0.3));
      b.blade(p, p.clone().add(V(0.05, -0.02, 0.01)), e, rnd() < 0.5 ? 'leaf#8aa84a' : 'leaf#a9c06a');
    }
  }
}

// a clump of flowering heather
function heather(b, rnd, { colours = ['#9a5590', '#b06aa4', '#7f4a80'] } = {}) {
  for (let i = 0; i < 60; i++) {
    const a = rnd() * TAU, r = Math.sqrt(rnd()) * 0.5;
    const p = V(Math.cos(a) * r, 0, Math.sin(a) * r), h = 0.16 + rnd() * 0.22 * (1 - r);
    const tip = p.clone().add(V((rnd() - 0.5) * 0.14, h, (rnd() - 0.5) * 0.14));
    b.blade(p.clone().add(V(-0.025, 0, 0)), p.clone().add(V(0.025, 0, 0)), tip, rnd() < 0.5 ? 'leaf#5a5a30' : 'leaf#6e6a36');
    if (rnd() < 0.75) {
      const c = `fabric${at(rnd, colours)}`, q = tip.clone().add(V(0, -0.02, 0));
      b.tri(q.clone().add(V(-0.045, -0.04, 0)), q.clone().add(V(0.045, -0.04, 0.01)), q.clone().add(V(0, 0.07, 0)), c);
      b.tri(q.clone().add(V(0, -0.04, -0.045)), q.clone().add(V(0.01, -0.04, 0.045)), q.clone().add(V(0, 0.07, 0)), c);
    }
  }
}

// a tight clump of tulips; the flower cups take the instance colour
function tulips(b, rnd, { n = 12, spread = 0.55, colour, far = false } = {}) {
  const cup = colour ? `fabric${colour}` : { l: 'fabric', c: '#ffffff', tint: true, glow: 0.04 };
  for (let i = 0; i < (far ? 5 : n); i++) {
    const x = (rnd() - 0.5) * spread * 2, z = (rnd() - 0.5) * spread * 2, h = 0.3 + rnd() * 0.1;
    if (!far) {
      b.blade(V(x - 0.012, 0, z), V(x + 0.012, 0, z), V(x, h, z), 'leaf#5d8a34');
      const a = rnd() * TAU;
      b.blade(V(x, 0.02, z), V(x + Math.cos(a) * 0.05, 0.13, z + Math.sin(a) * 0.05), V(x + Math.cos(a) * 0.14, 0.24, z + Math.sin(a) * 0.14), 'leaf#6fa03c');
    } else b.blade(V(x - 0.1, 0, z), V(x + 0.1, 0, z), V(x, h, z), 'leaf#6a9a38');
    const s = far ? 0.11 : 0.052, t = far ? 0.12 : 0.085;
    b.blade(V(x - s, h, z), V(x + s, h, z), V(x, h - 0.03, z + s * 0.4), cup);
    b.tri(V(x - s, h, z), V(x + s, h, z), V(x + s * 0.55, h + t, z), cup);
    b.tri(V(x - s, h, z), V(x + s * 0.55, h + t, z), V(x - s * 0.55, h + t * 1.05, z), cup);
    b.tri(V(x + s, h, z), V(x - s, h, z), V(x - s * 0.55, h + t, z), cup);
    b.tri(V(x + s, h, z), V(x - s * 0.55, h + t, z), V(x + s * 0.55, h + t * 1.05, z), cup);
    if (!far) { b.tri(V(x, h, z - s), V(x, h, z + s), V(x, h + t, z + s * 0.5), cup); b.tri(V(x, h, z + s), V(x, h, z - s), V(x, h + t, z - s * 0.5), cup); }
  }
}

// reeds and cattails at a water's edge
function reeds(b, rnd) {
  for (let i = 0; i < 40; i++) {
    const x = (rnd() - 0.5) * 1.1, z = (rnd() - 0.5) * 1.1, h = 0.7 + rnd() * 0.9;
    const tip = V(x + (rnd() - 0.5) * 0.35, h, z + (rnd() - 0.5) * 0.35);
    b.blade(V(x - 0.02, -0.1, z), V(x + 0.02, -0.1, z), tip, rnd() < 0.5 ? 'leaf#8a9a48' : 'leaf#a8a65a');
    if (rnd() < 0.14) limb(b, tip.clone().add(V(0, -0.2, 0)), tip.clone().add(V(0, -0.02, 0)), 0.028, 0.025, 'fabric#5a3a20', 5);
  }
}

// low tuft of meadow flowers
function flowerTuft(b, rnd, { colours = ['#f4f2e6', '#f2d23a', '#8a7ad8', '#e86a9a'] } = {}) {
  for (let i = 0; i < 22; i++) {
    const x = (rnd() - 0.5) * 0.9, z = (rnd() - 0.5) * 0.9, h = 0.1 + rnd() * 0.26;
    b.blade(V(x - 0.02, 0, z), V(x + 0.02, 0, z), V(x + (rnd() - 0.5) * 0.08, h, z), 'leaf#6f9436');
    if (i % 2) continue;
    const c = `paint${at(rnd, colours)}`, s = 0.035;
    b.tri(V(x - s, h, z), V(x + s, h, z), V(x, h + 0.01, z + s), c);
    b.tri(V(x + s, h, z), V(x - s, h, z), V(x, h + 0.01, z - s), c);
    b.blade(V(x - s, h - 0.01, z), V(x, h + s, z), V(x + s, h - 0.01, z), c);
  }
}

// a rounded leafy shrub or small garden tree
function shrub(b, rnd, { r = 0.8, h = 1.4, mats = ['leaf#3f6a2a', 'leaf#4f7e30', 'leaf#356024'], n = 220, size = 0.14, blooms, far = false } = {}) {
  blob(b, 0, h * 0.5, 0, r * 0.72, h * 0.42, r * 0.72, mats[0], { small: true });
  if (far) { leafCloud(b, rnd, 0, h * 0.55, 0, r, h * 0.5, r, 24, mats, size * 2.2); return; }
  leafCloud(b, rnd, 0, h * 0.55, 0, r, h * 0.5, r, n, mats, size);
  if (blooms) leafCloud(b, rnd, 0, h * 0.62, 0, r * 1.04, h * 0.48, r * 1.04, Math.round(n / 4), blooms, size * 0.6);
}

// a broad old tree with a real trunk: London plane, village linden, oak
function tree(b, rnd, { h = 11, crown = 4.2, trunk = 'bark#b2ac96', leaves = ['leaf#56802c', 'leaf#6b9634', 'leaf#86a83c'], patches, far = false } = {}) {
  const fork = h * 0.36;
  limb(b, V(0, -0.3, 0), V(0.1, fork, 0), h * 0.032, h * 0.022, trunk, far ? 5 : 9);
  if (patches && !far) for (let i = 0; i < 18; i++) {
    const t = rnd() * 0.95, a = rnd() * TAU, r = lerp(h * 0.032, h * 0.022, t) + 0.006;
    const u = V(Math.cos(a), 0, Math.sin(a)), s = V(-u.z, 0, u.x), c = V(0.1 * t, fork * t, 0).addScaledVector(u, r);
    b.blade(c.clone().addScaledVector(s, -0.09), c.clone().addScaledVector(s, 0.09), c.clone().add(V(0, 0.12 + rnd() * 0.2, 0)), `paint${at(rnd, patches)}`);
  }
  const clumps = far ? 5 : 9;
  for (let i = 0; i < clumps; i++) {
    const a = i * 2.4 + rnd(), rr = i ? crown * (0.45 + rnd() * 0.35) : 0, y = h * 0.62 + (i ? rnd() * h * 0.22 - h * 0.05 : h * 0.24);
    const c = V(Math.cos(a) * rr, y, Math.sin(a) * rr);
    limb(b, V(0.1, fork * 0.92, 0), c, h * 0.012, 0.03, trunk, 4);
    blob(b, c.x, c.y, c.z, crown * 0.3, crown * 0.24, crown * 0.3, leaves[0], { small: true });
    leafCloud(b, rnd, c.x, c.y, c.z, crown * 0.52, crown * 0.4, crown * 0.52, far ? 16 : 85, leaves, far ? 0.75 : 0.3);
  }
}

/* ================================ street furniture, boats ================================ */
// lamp posts: 'london' black post with a square lantern, 'dutch' short lantern, 'ornate' twin globes, 'alpine' simple
function lamp(b, kind = 'london') {
  if (kind === 'ornate') {
    const iron = 'metal#2b3330';
    b.cyl(0, -0.2, 0, 0.16, 0.14, 0.9, iron, { seg: 8 }).cyl(0, 0.7, 0, 0.09, 0.06, 3.9, iron, { seg: 8 });
    for (const s of [-1, 1]) {
      limb(b, V(0, 3.9, 0), V(s * 0.6, 4.25, 0), 0.03, 0.025, iron, 5);
      blob(b, s * 0.62, 4.45, 0, 0.17, 0.2, 0.17, { l: 'glass', c: '#ffe9bf', glow: 2.4 });
      b.pyramid(s * 0.62, 4.62, 0, 0.24, 0.24, 0.18, iron);
    }
    blob(b, 0, 4.85, 0, 0.19, 0.24, 0.19, { l: 'glass', c: '#ffe9bf', glow: 2.4 });
    b.pyramid(0, 5.04, 0, 0.3, 0.3, 0.3, iron);
    return;
  }
  const iron = kind === 'dutch' ? 'metal#1f3a2a' : 'metal#141618', top = kind === 'dutch' ? 3.1 : 3.7;
  b.cyl(0, -0.2, 0, 0.13, 0.11, 0.7, iron, { seg: 8 }).cyl(0, 0.5, 0, 0.07, 0.05, top - 0.5, iron, { seg: 8 });
  b.box(-0.3, top - 0.34, -0.025, 0.3, top - 0.3, 0.025, iron);
  // tapering glazed lantern
  b.lathe(0, top, 0, [[0.11, 0], [0.19, 0.4]], { l: 'glass', c: '#ffe4ae', glow: 2.6 }, { seg: 4, flat: true });
  for (let i = 0; i < 4; i++) {
    const a = (i * PI) / 2;
    b.beam(V(Math.sin(a) * 0.11, top, Math.cos(a) * 0.11), V(Math.sin(a) * 0.19, top + 0.4, Math.cos(a) * 0.19), 0.02, iron);
  }
  b.lathe(0, top + 0.4, 0, [[0.24, 0], [0.1, 0.14], [0.02, 0.2]], iron, { seg: 4, flat: true });
  b.cyl(0, top + 0.58, 0, 0.025, 0.01, 0.16, iron, { seg: 5 });
}

// open wooden rowing boat along x
function rowboat(b, { hull = 'wood#7a4a2a', rim = 'paint#f0ead8', len = 4, beam = 1.35, x = 0, y = 0, z = 0, ry = 0 } = {}) {
  b.at(x, y, z, ry, () => {
    b.hull(0, -0.18, 0, len, beam, 0.6, hull, { sheer: 0.32, rim, deck: 'wood#9a7a54', stern: 0.55, seg: 10 });
    for (const px of [-0.8, 0.3]) b.box(px, 0.28, -beam * 0.4, px + 0.22, 0.33, beam * 0.4, 'wood#b0906a');
    for (const s of [-1, 1]) {
      b.beam(V(0.1, 0.45, s * beam * 0.48), V(-1.3, 0.12, s * (beam * 0.5 + 0.55)), 0.05, 'wood#b0906a');
      b.box(-1.55, 0.06, s * (beam * 0.5 + 0.55) - 0.09, -1.2, 0.11, s * (beam * 0.5 + 0.55) + 0.09, 'wood#b0906a');
    }
  });
}

/* ================================ moving effects ================================ */
function spriteTexture(soft = true) {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 2, 32, 32, 31);
  r.addColorStop(0, 'rgba(255,255,255,0.95)'); r.addColorStop(soft ? 0.35 : 0.7, 'rgba(255,255,255,0.55)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function streakTexture() {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 256;
  const g = c.getContext('2d');
  g.clearRect(0, 0, 64, 256);
  g.fillStyle = 'rgba(225,238,248,0.35)'; g.fillRect(10, 0, 44, 256);
  for (let i = 0; i < 340; i++) {
    const x = 4 + Math.pow(hash(i), 1) * 56, edge = 1 - Math.abs(x - 32) / 32;
    g.fillStyle = `rgba(255,255,255,${(0.18 + hash(i + 3) * 0.55) * edge})`;
    const y = hash(i + 7) * 256, h = 8 + hash(i + 9) * 46;
    g.fillRect(x, y, 1 + hash(i + 11) * 3, h);
    g.fillRect(x, y - 256, 1 + hash(i + 11) * 3, h);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.ClampToEdgeWrapping; t.wrapT = THREE.RepeatWrapping;
  return t;
}

// shared per place: falling water material, mist and smoke sprites
function effects(kit) {
  let fall = null, mist = null, smoke = null;
  const fx = {
    // a veil of falling water along points [[s, d, y], ...] from the lip down; width at lip and foot
    waterfall(f, path, { w0 = 2, w1 = 5, spray = true, across } = {}) {
      fall ||= kit.own(new THREE.MeshStandardMaterial({ map: kit.own(streakTexture()), transparent: true, opacity: 0.92, depthWrite: false, side: THREE.DoubleSide, emissive: '#8fa6b8', emissiveIntensity: 0.12, roughness: 0.6 }));
      const pts = path.map(([s, d, y]) => f.pos(s, d, y));
      const curve = new THREE.CatmullRomCurve3(pts), n = Math.max(12, path.length * 6), pos = [], uv = [], idx = [];
      let total = 0, prev = curve.getPoint(0);
      for (let i = 0; i <= n; i++) {
        const t = i / n, p = curve.getPoint(t), w = lerp(w0, w1, Math.pow(t, 0.8));
        total += p.distanceTo(prev); prev = p;
        const tan = curve.getTangent(t);
        let side = across ? across.clone() : V(-tan.z, 0, tan.x);
        if (side.lengthSq() < 0.02) side = V(0, 0, 1);
        side.normalize().multiplyScalar(w / 2);
        pos.push(p.x - side.x, p.y, p.z - side.z, p.x + side.x, p.y, p.z + side.z);
        uv.push(0, -total / 14, 1, -total / 14);
        if (i < n) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
      }
      const g = f.own(new THREE.BufferGeometry());
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      g.setIndex(idx);
      g.computeVertexNormals();
      const mesh = new THREE.Mesh(g, fall);
      mesh.renderOrder = 2;
      f.group.add(mesh);
      if (spray) {
        const [s, d, y] = path[path.length - 1];
        fx.puffs(f, s, d, y + 1, { n: 9, rise: 3, size: w1 * 1.6, speed: 0.25, spread: w1 * 0.7, opacity: 0.32 });
      }
      return mesh;
    },
    update(t) { if (fall) fall.map.offset.y = (t * 0.85) % 1; },
    // drifting puffs: chimney smoke, steam from an engine, spray at the foot of a fall
    puffs(f, s, d, y, { n = 8, rise = 5, size = 2, speed = 0.18, spread = 0.6, drift = 0, opacity = 0.4, colour = '#eef2f6', follow } = {}) {
      mist ||= kit.own(spriteTexture());
      const mat = f.own(new THREE.SpriteMaterial({ map: mist, color: colour, transparent: true, depthWrite: false, opacity }));
      const list = Array.from({ length: n }, (_, i) => {
        const sp = new THREE.Sprite(mat);
        sp.userData = { phase: i / n, x: (f.rnd() - 0.5) * spread, z: (f.rnd() - 0.5) * spread };
        f.group.add(sp);
        return sp;
      });
      const base = f.pos(s, d, y);
      const update = (t, from) => {
        const c = from || base;
        for (const sp of list) {
          const u = (sp.userData.phase + t * speed) % 1;
          sp.position.set(c.x + sp.userData.x * (1 + u) + drift * u, c.y + u * rise, c.z + sp.userData.z * (1 + u));
          sp.scale.setScalar(size * (0.35 + u * 0.9) * Math.min(1, (1 - u) * 3));
        }
      };
      update(0);
      return update;
    },
    // night glow sprites (sodium or warm lamps), only visible after dark
    glows(f, points, { colour = '#ffb45a', size = 1.6 } = {}) {
      smoke ||= kit.own(spriteTexture(true));
      const mat = f.own(new THREE.SpriteMaterial({ map: smoke, color: colour, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));
      for (const [s, d, y] of points) {
        const sp = new THREE.Sprite(mat);
        sp.position.copy(f.pos(s, d, y));
        sp.scale.setScalar(size);
        f.group.add(sp);
      }
      return (night) => { mat.opacity = Math.max(0, night - 0.25) * 0.75; };
    },
  };
  return fx;
}

// ripple strip of water following the road between two lateral offsets (canals, streams)
function channel(f, s0, s1, d0, d1, y, material) {
  const pos = [], idx = [], n = Math.max(2, Math.ceil((s1 - s0) / 4));
  for (let i = 0; i <= n; i++) {
    const s = s0 + ((s1 - s0) * i) / n, a = f.pos(s, d0, y), b = f.pos(s, d1, y);
    pos.push(a.x, a.y, a.z, b.x, b.y, b.z);
    if (i < n) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
  }
  const g = f.own(new THREE.BufferGeometry());
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, material);
  m.receiveShadow = true;
  f.group.add(m);
  return m;
}

// make parts from a table { name: builder | [builder, farBuilder] | {fn, detail, shadow} }
async function makeParts(kit, parts, table) {
  for (const [name, def] of Object.entries(table)) {
    if (typeof def === 'function') {
      // a part that holds animals gets light ones for the far chunks
      const [geometry, material] = kit.make(def);
      parts[name] = adopt({ geometry, material });
    } else if (Array.isArray(def)) parts[name] = kit.makeLod(def[0], def[1]);
    else {
      const [geometry, material] = kit.make(def.fn);
      parts[name] = { geometry, material, detail: def.detail, castShadow: def.shadow };
      if (def.far) parts[name].lod = matchGroups(geometry, kit.make(def.far)[0]);
    }
    await kit.breathe();
  }
  return parts;
}
// a mesh of one of this place's parts, for things that move
const meshOf = (part) => {
  const p = Array.isArray(part) ? { geometry: part[0], material: part[1] } : part;
  const m = new THREE.Mesh(p.geometry, p.material);
  m.castShadow = m.receiveShadow = true;
  return m;
};

/* ============================================================================================
   LONDON: Notting Hill terraces, the West End, Trafalgar Square, Whitehall, Westminster and the
   Thames, the South Bank, Tower Bridge and the warehouses of Shad Thames.
   ============================================================================================ */
const LDN = { stock: '#b79466', red: '#9c5138', portland: '#dcd6c6', stucco: '#f0ece2', slate: '#565b66', iron: '#17181b', gold: '#c9a23a' };
const PASTEL = ['#e8aeb0', '#8fb5d6', '#f1d07c', '#a9d3b6', '#e58f73', '#bda9d3', '#f3efe6', '#7fc4c0'];

// black area railings with pointed finials, len metres along x
function ironRail(b, len, { h = 1.05, mat = `metal${LDN.iron}`, gap = 0.17 } = {}) {
  const n = Math.round(len / gap);
  for (let i = 0; i <= n; i++) {
    const x = -len / 2 + (len * i) / n;
    b.beam(V(x, 0, 0), V(x, h, 0), 0.028, mat);
    b.tri(V(x - 0.035, h, 0), V(x + 0.035, h, 0), V(x, h + 0.09, 0), mat);
    b.tri(V(x + 0.035, h, 0), V(x - 0.035, h, 0), V(x, h + 0.09, 0), mat);
  }
  b.beam(V(-len / 2, h * 0.86, 0), V(len / 2, h * 0.86, 0), 0.05, mat);
  b.beam(V(-len / 2, 0.14, 0), V(len / 2, 0.14, 0), 0.05, mat);
}

// Georgian / Victorian terraced house: rusticated stucco ground floor, sash windows, chimney pots
// the canted bay of a Victorian house: three glazed faces through two floors, with a moulded cap
function bayWindow(b, cx, zf, rows, top, wall, white) {
  const pts = [[cx - 1.25, zf], [cx - 0.72, zf + 0.68], [cx + 0.72, zf + 0.68], [cx + 1.25, zf]];
  for (let i = 0; i < 3; i++) {
    const [x0, z0] = pts[i], [x1, z1] = pts[i + 1], len = Math.hypot(x1 - x0, z1 - z0);
    b.at((x0 + x1) / 2, 0, (z0 + z1) / 2, Math.atan2(-(z1 - z0), x1 - x0), () => {
      b.quad(V(-len / 2, 0.2, 0), V(len / 2, 0.2, 0), V(len / 2, top, 0), V(-len / 2, top, 0), wall);
      for (const [y, h] of rows) win(b, 0, y, 0, len - 0.3, h, { frame: white, cross: true, bar: 0.09 });
      b.box(-len / 2 - 0.03, top, -0.05, len / 2 + 0.03, top + 0.22, 0.14, white);
    });
  }
  for (let i = 0; i < 3; i++) b.tri(V(pts[i][0], top + 0.22, pts[i][1]), V(pts[i + 1][0], top + 0.22, pts[i + 1][1]), V(cx, top + 0.45, zf), `darktile${LDN.slate}`);
}

function terrace(b, rnd, { w = 6.4, paint, brick = LDN.stock, door = '#1f3a5f', portico = true, dormer, bay } = {}) {
  const d = 9, zf = d / 2, wall = paint ? `plaster${paint}` : `brick${brick}`, ground = paint ? `plaster${paint}` : `plaster${LDN.stucco}`;
  const white = 'paint#f2efe8', g = 3.6, f = 3.05, H = 0.3 + g + f * 2;
  b.box(-w / 2, -1.6, -d / 2, w / 2, 0.3, zf, 'stone#8f897d');
  // ground floor: door to one side, one tall window, horizontal rustication
  b.facade({ x0: -w / 2, x1: w / 2, y0: 0.3, z: zf, floors: 1, fh: g, bays: 2, wall: ground, win: 'window', ww: 0.5, wh: 0.66, frame: white, door: 0, doorFill: `door${door}`, cornice: false });
  if (!paint) for (let y = 0.75; y < g; y += 0.45) b.box(-w / 2, y, zf - 0.02, -w / 2 + 0.35, y + 0.05, zf + 0.03, 'plaster#cfc9bc').box(w / 2 - 0.35, y, zf - 0.02, w / 2, y + 0.05, zf + 0.03, 'plaster#cfc9bc');
  b.box(-w / 2 - 0.02, g + 0.2, zf - 0.05, w / 2 + 0.02, g + 0.45, zf + 0.14, white);
  // two upper floors of sashes with white architraves
  for (let k = 0; k < 2; k++) {
    const y = 0.3 + g + k * f;
    b.quad(V(-w / 2, y, zf), V(w / 2, y, zf), V(w / 2, y + f, zf), V(-w / 2, y + f, zf), wall);
    for (const x of [-w * 0.24, w * 0.24]) {
      if (bay && !k && x > 0) continue;
      win(b, x, y + 0.55, zf, 1.05, k ? 1.75 : 2.05, { frame: white, cross: true, bar: 0.11 });
      if (!k) b.box(x - 0.72, y + 2.66, zf - 0.02, x + 0.72, y + 2.82, zf + 0.14, white);
    }
    if (!k && rnd() < 0.45) flowers(b, -w * 0.24, y + 0.45, zf + 0.04, 1.15, rnd, { heads: ['#c8202e', '#f4f0e6', '#d8569a'], n: 18, box: 'paint#1a1c1a' });
  }
  if (bay) bayWindow(b, w * 0.24, zf, [[1.05, 2.1], [0.3 + g + 0.55, 2.05]], 0.3 + g + f - 0.1, wall, white);
  // cornice and parapet
  b.box(-w / 2 - 0.02, H - 0.05, zf - 0.05, w / 2 + 0.02, H + 0.2, zf + 0.22, white);
  // a television aerial on the stack, as on most London roofs
  if (rnd() < 0.6) { const ax = -w / 2 + 0.6; b.beam(V(ax, H + 2.4, -0.8), V(ax, H + 4.3, -0.8), 0.035, 'metal#6a6e74'); for (let i = 0; i < 4; i++) b.beam(V(ax - 0.35 + i * 0.03, H + 3.4 + i * 0.26, -0.8), V(ax + 0.35 - i * 0.03, H + 3.4 + i * 0.26, -0.8), 0.022, 'metal#6a6e74'); }
  b.box(-w / 2, H + 0.2, zf - 0.15, w / 2, H + 0.95, zf + 0.05, wall);
  b.box(-w / 2 - 0.02, H + 0.95, zf - 0.2, w / 2 + 0.02, H + 1.05, zf + 0.1, 'stone#cfc8ba');
  b.gable(0, H + 0.25, -0.4, w, d - 1.2, 1.7, `darktile${LDN.slate}`, { over: 0.1, wall });
  chimney(b, -w / 2 + 0.35, H + 1.2, -0.8, { w: 0.6, d: 1.5, mat: `brick${brick}`, pots: 1, h: 1.1 });
  for (let i = 0; i < 4; i++) b.cyl(-w / 2 + 0.35, H + 2.4, -1.35 + i * 0.37, 0.11, 0.08, 0.36, 'paint#a95c3c', { seg: 6 });
  if (dormer) { b.box(-0.7, H + 0.5, 0.2, 0.7, H + 1.6, 1.6, white); win(b, 0, H + 0.65, 1.58, 0.9, 0.8, { frame: white }); }
  // back and sides
  for (const s of [-1, 1]) b.quad(V(s * w / 2, 0.3, s * zf), V(s * w / 2, 0.3, -s * zf), V(s * w / 2, H, -s * zf), V(s * w / 2, H, s * zf), wall);
  b.quad(V(w / 2, 0.3, -zf), V(-w / 2, 0.3, -zf), V(-w / 2, H, -zf), V(w / 2, H, -zf), wall);
  sideWindows(b, w, [[1.2, 1.7], [0.3 + g + 0.55, 1.9], [0.3 + g + f + 0.55, 1.6]], white);
  // door surround, steps, railings in front of the basement area
  const dx = -w / 4;
  if (portico) {
    for (const s of [-1, 1]) b.cyl(dx + s * 0.95, 0.45, zf + 0.85, 0.13, 0.11, 2.7, white, { seg: 9 });
    b.box(dx - 1.18, 3.15, zf, dx + 1.18, 3.5, zf + 1.08, white, { bottom: true });
  } else b.box(dx - 0.85, 3.12, zf, dx + 0.85, 3.28, zf + 0.35, white, { bottom: true });
  for (let i = 0; i < 2; i++) b.box(dx - 0.85, -0.3, zf, dx + 0.85, 0.3 - i * 0.15, zf + 0.45 + i * 0.35, 'stone#b8b2a4');
  b.at(w * 0.19, 0.0, zf + 1.35, 0, () => ironRail(b, w * 0.55));
  if (rnd() < 0.6) b.at(w * 0.36, 0, zf + 0.9, 0, () => { b.cyl(0, 0, 0, 0.2, 0.26, 0.42, 'paint#2c2c2c', { seg: 8 }); shrub(b, rnd, { r: 0.3, h: 0.8, n: 40, size: 0.09 }); });
}

// windows on the two end walls of a house w wide, at heights [[y, height], ...]
function sideWindows(b, w, rows, frame, at0 = [-2.2, 1.6]) {
  for (const k of [-1, 1]) b.at((k * w) / 2, 0, 0, (k * PI) / 2, () => {
    for (const [y, h] of rows) for (const x of at0) {
      win(b, x, y, 0.01, 0.95, h, { frame, cross: true, bar: 0.08 });
      b.box(x - 0.62, y + h + 0.1, -0.02, x + 0.62, y + h + 0.24, 0.08, 'stone#c4bcac');
    }
  });
}

// shop with a painted fascia board, awning and floors of flats above
function londonShop(b, rnd, { w = 7, fascia, sign, awning, brick = LDN.stock, render, floors = 2, attic } = {}) {
  const d = 9, zf = d / 2, wall = render ? `plaster${render}` : `brick${brick}`, frame = `paint${fascia}`;
  b.box(-w / 2, -1.6, -d / 2, w / 2, 0.14, zf, 'stone#8f897d');
  b.facade({ x0: -w / 2, x1: w / 2, y0: 0.14, z: zf, floors: 1, fh: 3.35, bays: 3, wall: frame, win: 'window', ww: 0.84, wh: 0.74, frame: 'paint#d9d3c2', door: 1, doorFill: 'door#5a3a22', cornice: false });
  // a panelled stall-riser under each display window, and slim pilasters between the bays
  for (const x of [-w / 3, w / 3]) b.box(x - w * 0.14, 0.28, zf + 0.02, x + w * 0.14, 0.62, zf + 0.07, 'paint#d9d3c2');
  for (let i = 0; i <= 3; i++) { const x = -w / 2 + (i * w) / 3; b.box(x - 0.1, 0.14, zf, x + 0.1, 3.45, zf + 0.14, frame); }
  b.box(-w / 2, 3.45, zf - 0.02, w / 2, 4.2, zf + 0.22, frame);
  if (sign) b.sign(sign, 0, 3.82, zf + 0.23, { width: w - 0.7, back: false });
  b.box(-w / 2 - 0.02, 4.2, zf - 0.02, w / 2 + 0.02, 4.34, zf + 0.34, 'paint#e8e4da');
  if (awning) {
    b.quad(V(-w / 2 + 0.2, 2.75, zf + 1.35), V(w / 2 - 0.2, 2.75, zf + 1.35), V(w / 2 - 0.2, 3.42, zf + 0.2), V(-w / 2 + 0.2, 3.42, zf + 0.2), `fabric${awning}`, { double: true });
    for (let x = -w / 2 + 0.2; x < w / 2 - 0.45; x += 0.5) b.tri(V(x, 2.75, zf + 1.35), V(x + 0.25, 2.52, zf + 1.35), V(x + 0.5, 2.75, zf + 1.35), `fabric${awning}`);
  }
  const fh = 3, y0 = 4.34;
  b.facade({ x0: -w / 2, x1: w / 2, y0, z: zf, floors, fh, bays: 3, wall, win: 'window', ww: 0.48, wh: 0.66, frame: 'paint#eeeae0', cornice: false });
  const H = y0 + floors * fh;
  // stone heads over the windows, and a string course between the floors of the taller blocks
  for (let k = 0; k < floors; k++) for (let i = 0; i < 3; i++) { const x = -w / 2 + ((i + 0.5) * w) / 3; b.box(x - 0.7, y0 + k * fh + 2.62, zf - 0.02, x + 0.7, y0 + k * fh + 2.8, zf + 0.1, render ? 'plaster#f2ede0' : 'stone#cfc6b4'); }
  if (floors > 2) b.box(-w / 2 - 0.02, y0 + fh * (floors - 1) - 0.08, zf - 0.02, w / 2 + 0.02, y0 + fh * (floors - 1) + 0.12, zf + 0.16, 'stone#cfc6b4');
  for (const s of [-1, 1]) b.quad(V(s * w / 2, 0.14, s * zf), V(s * w / 2, 0.14, -s * zf), V(s * w / 2, H, -s * zf), V(s * w / 2, H, s * zf), wall);
  sideWindows(b, w, Array.from({ length: floors }, (_, k) => [y0 + 0.7 + k * fh, 1.75]), 'paint#eeeae0');
  if (attic === 'mansard') {
    // a slate mansard with two dormers
    b.quad(V(-w / 2, H + 1, zf - 0.1), V(w / 2, H + 1, zf - 0.1), V(w / 2, H + 2.9, zf - 1.2), V(-w / 2, H + 2.9, zf - 1.2), `darktile${LDN.slate}`);
    for (const x of [-w * 0.24, w * 0.24]) { b.box(x - 0.6, H + 1.05, zf - 1.1, x + 0.6, H + 2.45, zf - 0.25, 'paint#eeeae0'); win(b, x, H + 1.2, zf - 0.25, 0.85, 1.05, { frame: 'paint#eeeae0', cross: true }); }
    b.quad(V(-w / 2, H + 2.9, zf - 1.2), V(w / 2, H + 2.9, zf - 1.2), V(w / 2, H + 3.1, -2), V(-w / 2, H + 3.1, -2), `darktile${LDN.slate}`);
  } else if (attic === 'gable') {
    extrude(b, [[-w / 2, H + 1], [w / 2, H + 1], [w * 0.22, H + 2.6], [w * 0.1, H + 2.6], [0, H + 3.3], [-w * 0.1, H + 2.6], [-w * 0.22, H + 2.6]], zf - 0.2, zf + 0.03, wall);
    win(b, 0, H + 1.45, zf + 0.04, 1.1, 0.95, { frame: 'paint#eeeae0', cross: true });
  }
  b.quad(V(w / 2, 0.14, -zf), V(-w / 2, 0.14, -zf), V(-w / 2, H, -zf), V(w / 2, H, -zf), wall);
  b.box(-w / 2 - 0.02, H, zf - 0.1, w / 2 + 0.02, H + 0.28, zf + 0.3, 'paint#e8e4da');
  b.box(-w / 2, H + 0.28, zf - 0.12, w / 2, H + 1, zf + 0.04, wall);
  b.gable(0, H + 0.3, -0.5, w, d - 1.4, 1.5, `darktile${LDN.slate}`, { over: 0.1, wall });
  chimney(b, w / 2 - 0.4, H + 1.1, -0.6, { w: 0.55, d: 1.3, mat: `brick${brick}`, pots: 1, h: 1 });
}

// a corner-style public house: dark painted timber front, gilt lettering, hanging baskets
function londonPub(b, rnd, sign, hanging) {
  londonShop(b, rnd, { w: 9, fascia: '#1d3b2a', sign, brick: LDN.red });
  const zf = 4.5;
  for (const x of [-3.9, -1.5, 1.5, 3.9]) {
    b.beam(V(x, 3.4, zf), V(x, 3.4, zf + 0.6), 0.04, `metal${LDN.iron}`);
    blob(b, x, 2.9, zf + 0.6, 0.3, 0.18, 0.3, 'wood#5a3a22', { small: true });
    leafCloud(b, rnd, x, 3.0, zf + 0.6, 0.42, 0.28, 0.42, 46, ['leaf#3f6b24', 'leaf#578a2e', 'paint#c8202e', 'paint#8a3aa8', 'paint#f4f0e6'], 0.11);
  }
  b.beam(V(4.5, 5.4, zf), V(4.5, 5.4, zf + 1.5), 0.05, `metal${LDN.iron}`);
  b.sign(hanging, 4.5, 4.75, zf + 0.95, { ry: PI / 2, width: 0.95, back: true, edge: 'wood#1d3b2a' });
  b.sign(hanging, 4.5, 4.75, zf + 0.95, { ry: -PI / 2, width: 0.95, back: false });
}

// theatre front with columns and a lit canopy full of bulbs
function theatre(b, rnd, title, vertical) {
  const w = 18, zf = 5, stone = 'plaster#e7ddc8';
  b.box(-w / 2, -1.6, -5, w / 2, 0.14, zf, 'stone#8f897d');
  b.facade({ x0: -w / 2, x1: w / 2, y0: 0.14, z: zf, floors: 1, fh: 4.2, bays: 5, wall: 'marble#8a3a32', win: 'shop', ww: 0.7, wh: 0.7, frame: `metal${LDN.gold}`, door: [1, 2, 3], doorFill: 'glass#d8b070', cornice: false });
  b.facade({ x0: -w / 2, x1: w / 2, y0: 4.34, z: zf, floors: 2, fh: 3.6, bays: 7, wall: stone, win: 'archwindow', ww: 0.5, wh: 0.72, frame: 'paint#f4efe2', cornice: true });
  for (let i = 0; i <= 6; i++) {
    const x = -w / 2 + 1.3 + (i * (w - 2.6)) / 6;
    b.cyl(x, 4.5, zf + 0.35, 0.24, 0.2, 6.4, 'plaster#f1ead8', { seg: 10 });
    b.box(x - 0.32, 10.9, zf + 0.05, x + 0.32, 11.2, zf + 0.65, 'plaster#f1ead8');
  }
  const H = 11.54;
  b.box(-w / 2 - 0.2, H, zf - 0.1, w / 2 + 0.2, H + 0.6, zf + 0.75, stone);
  extrude(b, [[-5, H + 0.6], [5, H + 0.6], [0, H + 2.9]], zf - 0.2, zf + 0.35, stone);
  for (const s of [-1, 1]) b.quad(V(s * w / 2, 0.14, s * zf), V(s * w / 2, 0.14, -s * zf), V(s * w / 2, H, -s * zf), V(s * w / 2, H, s * zf), 'brick#a9855c');
  b.box(-w / 2, H - 0.3, -5, w / 2, H, zf - 0.2, `darktile${LDN.slate}`);
  // canopy
  b.box(-6.5, 3.55, zf, 6.5, 4.35, zf + 2.3, `paint#7a1420`, { bottom: true });
  b.sign(title, 0, 3.95, zf + 2.31, { width: 11.6, back: false });
  for (let x = -6.4; x <= 6.4; x += 0.4) {
    for (const y of [3.6, 4.3]) blob(b, x, y, zf + 2.33, 0.05, 0.05, 0.04, { l: 'glass', c: '#ffe2a0', glow: 3 }, { small: true });
    blob(b, x, 3.52, zf + 1.8, 0.05, 0.04, 0.05, { l: 'glass', c: '#ffe2a0', glow: 2.5 }, { small: true });
  }
  b.box(w / 2 - 2.2, 4.8, zf + 0.6, w / 2 - 1.1, 10.4, zf + 0.9, `paint#7a1420`);
  b.sign(vertical, w / 2 - 1.65, 7.6, zf + 0.92, { width: 0.95, back: false });
}

// Portland-stone government block with a rusticated base and balustrade
function ministry(b, rnd, { w = 17, temple = false } = {}) {
  // Portland stone: smooth pale ashlar above a rusticated base
  const zf = 6, stone = 'plaster#e4dfd0';
  b.box(-w / 2, -1.6, -6, w / 2, 0.2, zf, 'stone#97917f');
  b.facade({ x0: -w / 2, x1: w / 2, y0: 0.2, z: zf, floors: 1, fh: 4.6, bays: 5, wall: 'stone#c8c2b0', win: 'archwindow', ww: 0.5, wh: 0.66, frame: 'paint#e8e4d8', door: 2, doorFill: 'door#2a2420', cornice: false });
  for (let y = 0.7; y < 4.4; y += 0.55) b.box(-w / 2, y, zf - 0.02, w / 2, y + 0.05, zf + 0.015, 'stone#a9a391');
  b.box(-w / 2 - 0.1, 4.8, zf - 0.1, w / 2 + 0.1, 5.15, zf + 0.45, stone);
  b.facade({ x0: -w / 2, x1: w / 2, y0: 5.15, z: zf, floors: 3, fh: 3.5, bays: 7, wall: stone, win: 'window', ww: 0.46, wh: 0.64, frame: 'stone#ece7da', cornice: false });
  for (let i = 0; i <= 7; i += 1) {
    if (temple && i > 1 && i < 6) continue;
    const x = -w / 2 + (i * w) / 7;
    b.box(x - 0.2, 5.15, zf, x + 0.2, 15.65, zf + 0.22, stone);
  }
  if (temple) {
    // a giant order of columns under a pediment marks the middle of the front
    for (let i = 2; i <= 5; i++) { const x = -w / 2 + (i * w) / 7; column(b, x, 5.4, zf + 0.5, 9.4, 0.38, 'plaster#eeeadd', 12); b.box(x - 0.55, 14.8, zf, x + 0.55, 15.65, zf + 1.05, stone); }
    b.box(-w * 0.25, 5.15, zf, w * 0.25, 5.4, zf + 1.1, stone);
    extrude(b, [[-w * 0.25, 16.15], [w * 0.25, 16.15], [0, 18.6]], zf - 0.2, zf + 0.9, stone);
    b.beam(V(-w * 0.26, 16.2, zf + 0.95), V(0, 18.7, zf + 0.95), 0.22, 'plaster#f0ece0').beam(V(0, 18.7, zf + 0.95), V(w * 0.26, 16.2, zf + 0.95), 0.22, 'plaster#f0ece0');
  }
  for (let i = 0; i < 7; i++) {
    const x = -w / 2 + ((i + 0.5) * w) / 7;
    extrude(b, [[x - 0.72, 7.85], [x + 0.72, 7.85], [x, 8.3]], zf - 0.05, zf + 0.2, 'stone#e6e1d2', { back: false });
  }
  const H = 15.65;
  b.box(-w / 2 - 0.3, H, zf - 0.2, w / 2 + 0.3, H + 0.5, zf + 0.7, stone);
  for (let x = -w / 2; x <= w / 2; x += 0.55) b.cyl(x, H + 0.5, zf + 0.3, 0.09, 0.05, 0.75, stone, { seg: 6, cap: false });
  b.box(-w / 2 - 0.1, H + 1.25, zf + 0.1, w / 2 + 0.1, H + 1.42, zf + 0.5, stone);
  for (const s of [-1, 1]) b.at(s * w / 2, 0, 0, s * PI / 2, () => b.facade({ x0: -6, x1: 6, y0: 0.2, z: 0, floors: 4, fh: 3.86, bays: 3, wall: stone, win: 'window', ww: 0.4, wh: 0.6, frame: 'stone#ece7da', cornice: false }));
  b.hip(0, H + 0.1, -0.3, w - 1.4, 10, 2.4, `darktile${LDN.slate}`, { over: 0 });
}

function column(b, x, y0, z, h, r, mat, seg = 24) {
  for (let i = 0; i < seg; i++) {
    const a0 = (i / seg) * TAU, a1 = ((i + 1) / seg) * TAU, k0 = i % 2 ? 0.93 : 1, k1 = i % 2 ? 1 : 0.93;
    const P = (a, k, q, y) => V(x + Math.sin(a) * r * k * q, y0 + y, z + Math.cos(a) * r * k * q);
    b.quad(P(a0, k0, 1, 0), P(a1, k1, 1, 0), P(a1, k1, 0.86, h), P(a0, k0, 0.86, h), mat);
  }
}

// lying bronze lion, facing +z
function lion(b) {
  const bronze = { l: 'metal', c: '#3d4a44', rough: 0.55, metal: 0.7 };
  blob(b, 0, 0.55, -0.55, 0.52, 0.55, 1.0, bronze);
  blob(b, 0, 0.75, 0.28, 0.5, 0.66, 0.55, bronze);
  blob(b, 0, 1.33, 0.56, 0.44, 0.48, 0.38, bronze);
  blob(b, 0, 1.42, 0.82, 0.28, 0.3, 0.27, bronze);
  blob(b, 0, 1.3, 1.04, 0.15, 0.13, 0.14, bronze, { small: true });
  for (const s of [-1, 1]) {
    blob(b, s * 0.22, 1.68, 0.75, 0.08, 0.09, 0.06, bronze, { small: true });
    limb(b, V(s * 0.3, 0.55, 0.45), V(s * 0.32, 0.18, 0.75), 0.17, 0.14, bronze, 8);
    limb(b, V(s * 0.32, 0.17, 0.72), V(s * 0.33, 0.15, 1.45), 0.14, 0.13, bronze, 8);
    blob(b, s * 0.33, 0.13, 1.52, 0.16, 0.12, 0.2, bronze, { small: true });
    blob(b, s * 0.45, 0.45, -0.95, 0.26, 0.42, 0.5, bronze, { small: true });
    limb(b, V(s * 0.5, 0.2, -0.75), V(s * 0.5, 0.12, 0.0), 0.14, 0.12, bronze, 7);
  }
  horn(b, [V(0.4, 0.35, -1.45), V(0.75, 0.16, -0.9), V(0.78, 0.14, -0.2)], 0.09, bronze);
}

function nelson(b) {
  const stone = 'stone#c9c3b2', granite = 'stone#a89c8c', bronze = { l: 'metal', c: '#3a453f', rough: 0.5, metal: 0.75 };
  for (let i = 0; i < 4; i++) b.box(-8.4 + i * 0.8, i * 0.45 - 0.5, -8.4 + i * 0.8, 8.4 - i * 0.8, i * 0.45, 8.4 - i * 0.8, granite);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    b.box(sx * 6.9 - 1.0, 0, sz * 6.9 - 1.7, sx * 6.9 + 1.0, 2.2, sz * 6.9 + 1.7, granite);
    b.at(sx * 6.9, 2.2, sz * 6.9, sz > 0 ? 0 : PI, () => lion(b));
  }
  b.box(-4.2, 1.3, -4.2, 4.2, 2.6, 4.2, granite);
  b.box(-3.1, 2.6, -3.1, 3.1, 9.4, 3.1, stone);
  for (let k = 0; k < 4; k++) b.at(0, 0, 0, (k * PI) / 2, () => {
    b.quad(V(-2.3, 3.4, 3.12), V(2.3, 3.4, 3.12), V(2.3, 7.6, 3.12), V(-2.3, 7.6, 3.12), bronze);
    for (let i = 0; i < 9; i++) person(b, { x: -1.9 + i * 0.47, y: 3.6 + (i % 3) * 0.25, z: 3.16, h: 2.1 + (i % 2) * 0.4, coat: '#39443e', legs: '#323c37', skin: '#3f4a44', hair: '#323c37', shoe: '#323c37', arms: i % 3 === 0 ? 'wave' : 'down' });
  });
  b.box(-3.5, 9.4, -3.5, 3.5, 10.1, 3.5, stone);
  b.lathe(0, 10.1, 0, [[2.7, 0], [2.4, 0.4], [1.9, 0.9], [1.75, 1.3]], stone, { seg: 20 });
  column(b, 0, 11.4, 0, 31.5, 1.68, stone, 32);
  b.lathe(0, 42.9, 0, [[1.45, 0], [1.6, 0.6], [2.1, 1.7], [2.55, 2.3]], bronze, { seg: 20 });
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU;
    b.blade(V(Math.cos(a - 0.16) * 1.62, 43.5, Math.sin(a - 0.16) * 1.62), V(Math.cos(a + 0.16) * 1.62, 43.5, Math.sin(a + 0.16) * 1.62), V(Math.cos(a) * 2.6, 45, Math.sin(a) * 2.6), bronze);
  }
  b.box(-2.1, 45.2, -2.1, 2.1, 45.8, 2.1, stone);
  b.cyl(0, 45.8, 0, 1.3, 1.1, 1.3, stone, { seg: 16 });
  person(b, { y: 47.1, h: 5, coat: '#bcb6a6', legs: '#bcb6a6', skin: '#c6c0b0', hair: '#bcb6a6', shoe: '#a8a292', hat: 'cap', hatColour: '#b0aa9a' });
}

function fountain(b) {
  const stone = 'stone#bcb6a8';
  b.lathe(0, -0.2, 0, [[5.6, 0], [5.6, 0.75], [5.2, 0.85], [4.9, 0.75], [4.9, 0.4]], stone, { seg: 28 });
  b.lathe(0, 0.1, 0, [[1.3, 0], [0.7, 0.5], [0.6, 1.5], [1.9, 2.0], [2.1, 2.2], [1.8, 2.22], [0.3, 2.1]], stone, { seg: 20 });
  b.lathe(0, 2.1, 0, [[0.45, 0], [0.3, 0.6], [0.9, 0.95], [0.2, 1.0]], stone, { seg: 14 });
}

// a trooper of the Household Cavalry on a black horse
// a trooper of the Household Cavalry on a black horse, facing +z
function horseGuard(b, rnd, { coat = '#a3121c', plume = '#f4f2ec' } = {}) {
  figure(b, 'horse', { coat: ['#1d1816', '#0f0c0b', '#4a4440'], still: true });
  const silver = { l: 'metal', c: '#d9dde2', rough: 0.22, metal: 0.95 }, black = { l: 'paint', c: '#0f0e0e', rough: 0.25 };
  const ring = (x, y, z, rx, rz = rx) => ({ c: V(x, y, z), rx, rz });
  // sheepskin and shabraque over the saddle
  blob(b, 0, 1.49, -0.08, 0.34, 0.07, 0.5, 'fabric#7a1018');
  blob(b, 0, 1.53, -0.06, 0.3, 0.09, 0.38, 'fabric#141212');
  for (const k of [-1, 1]) {
    skinned(b, [ring(k * 0.1, 1.64, -0.06, 0.1), ring(k * 0.28, 1.55, 0.08, 0.082), ring(k * 0.37, 1.4, 0.2, 0.062)], 'fabric#ebe7da', 7);
    skinned(b, [ring(k * 0.36, 1.45, 0.17, 0.07), ring(k * 0.4, 1.34, 0.19, 0.072), ring(k * 0.41, 1.12, 0.14, 0.056), ring(k * 0.41, 0.94, 0.09, 0.045)], black, 7);
    skinned(b, [ring(k * 0.41, 0.93, 0.02, 0.04), ring(k * 0.41, 0.9, 0.12, 0.052, 0.04), ring(k * 0.41, 0.89, 0.24, 0.028)], black, 6);
    b.beam(V(k * 0.32, 1.45, 0.05), V(k * 0.42, 0.93, 0.1), 0.018, 'paint#141212');
    b.beam(V(k * 0.07, 1.78, 0.33), V(k * 0.05, 1.52, 1.34), 0.012, 'paint#141212');
    // arms, white gauntlets
    skinned(b, [ring(k * 0.15, 2.14, -0.04, 0.062), ring(k * 0.245, 2.1, -0.04, 0.062), ring(k * 0.29, 1.86, 0.02, 0.045), ring(k * 0.2, 1.8, 0.16, 0.038), ring(k * 0.11, 1.78, 0.27, 0.034)], `fabric${coat}`, 7);
    skinned(b, [ring(k * 0.15, 1.79, 0.22, 0.042), ring(k * 0.1, 1.78, 0.3, 0.036), ring(k * 0.08, 1.78, 0.36, 0.018)], 'paint#efece2', 6);
  }
  skinned(b, [ring(0, 1.56, -0.07, 0.14, 0.11), ring(0, 1.68, -0.06, 0.15, 0.1), ring(0, 1.8, -0.05, 0.13, 0.09), ring(0, 1.98, -0.04, 0.17, 0.115), ring(0, 2.12, -0.04, 0.19, 0.11), ring(0, 2.19, -0.045, 0.1, 0.07), ring(0, 2.23, -0.04, 0.055)], `fabric${coat}`, 10);
  skinned(b, [ring(0, 1.79, -0.05, 0.142, 0.103), ring(0, 1.96, -0.03, 0.172, 0.135), ring(0, 2.09, -0.04, 0.165, 0.122), ring(0, 2.13, -0.045, 0.12, 0.09)], silver, 12);
  skinned(b, [ring(0, 1.77, -0.055, 0.152, 0.112), ring(0, 1.8, -0.052, 0.152, 0.112)], 'paint#efece2', 12);
  skinned(b, [ring(0, 2.2, -0.04, 0.05), ring(0, 2.3, -0.035, 0.048)], 'paint#c8967a', 8);
  blob(b, 0, 2.36, -0.02, 0.085, 0.112, 0.1, 'paint#c8967a');
  b.lathe(0, 2.38, -0.035, [[0.15, -0.005], [0.122, 0.015], [0.114, 0.1], [0.075, 0.17], [0.025, 0.2], [0.012, 0.25]], silver, { seg: 14 });
  b.lathe(0, 2.39, -0.035, [[0.126, 0], [0.122, 0.035]], 'metal#c9a23a', { seg: 14 });
  skinned(b, [ring(0, 2.62, -0.035, 0.015), ring(0, 2.75, -0.05, 0.055), ring(0, 2.73, -0.15, 0.085), ring(0, 2.58, -0.22, 0.08), ring(0, 2.4, -0.21, 0.035)], `fabric${plume}`, 9);
  b.beam(V(0.09, 1.74, 0.33), V(0.17, 2.52, 0.28), 0.022, silver);
}

// the Horse Guards: a Palladian front of Portland stone with its arch and clock turret, facing +z
function horseGuardsHouse(b, face) {
  const stone = 'stone#d8d2c2', rustic = 'stone#c6bfae', trim = 'stone#ece7da', slate = `darktile${LDN.slate}`;
  const block = (x0, x1, H, depth, bays, floors = 2) => {
    b.box(x0, -1.5, -depth, x1, 0.15, 0, 'stone#938d7e');
    b.facade({ x0, x1, y0: 0.15, z: 0, floors: 1, fh: 4.4, bays, wall: rustic, win: 'archwindow', ww: 0.44, wh: 0.6, frame: trim, cornice: false });
    for (let y = 0.75; y < 4.4; y += 0.6) b.box(x0, y, 0.0, x1, y + 0.05, 0.035, 'stone#a8a191');
    b.box(x0 - 0.1, 4.45, -0.02, x1 + 0.1, 4.8, 0.22, trim);
    b.facade({ x0, x1, y0: 4.8, z: 0, floors, fh: (H - 4.8) / floors, bays, wall: stone, win: 'window', ww: 0.42, wh: 0.64, frame: trim, cornice: false });
    b.box(x0 - 0.25, H, -depth - 0.2, x1 + 0.25, H + 0.45, 0.4, trim);
    for (const [x, k] of [[x0, -1], [x1, 1]]) b.quad(V(x, 0.15, k < 0 ? -depth : 0), V(x, 0.15, k < 0 ? 0 : -depth), V(x, H, k < 0 ? 0 : -depth), V(x, H, k < 0 ? -depth : 0), stone);
    b.quad(V(x1, 0.15, -depth), V(x0, 0.15, -depth), V(x0, H, -depth), V(x1, H, -depth), stone);
  };
  // central block with three arches, the middle one the carriage way
  block(-9, 9, 13.4, 11, 5);
  for (const [x, w, h] of [[0, 3.4, 4.2], [-5.4, 2, 3.1], [5.4, 2, 3.1]]) {
    b.quad(V(x - w / 2, 0.15, 0.15), V(x + w / 2, 0.15, 0.15), V(x + w / 2, h - w / 2, 0.15), V(x - w / 2, h - w / 2, 0.15), 'paint#0e0c0a');
    for (let i = 0; i < 10; i++) {
      const a0 = (i / 10) * PI, a1 = ((i + 1) / 10) * PI, r = w / 2, y = h - r;
      b.tri(V(x, y, 0.15), V(x + Math.cos(a0) * r, y + Math.sin(a0) * r, 0.15), V(x + Math.cos(a1) * r, y + Math.sin(a1) * r, 0.15), 'paint#0e0c0a');
      b.beam(V(x + Math.cos(a0) * (r + 0.12), y + Math.sin(a0) * (r + 0.12), 0.18), V(x + Math.cos(a1) * (r + 0.12), y + Math.sin(a1) * (r + 0.12), 0.18), 0.26, trim);
    }
  }
  extrude(b, [[-6.5, 13.85], [6.5, 13.85], [0, 16.6]], -1, 0.45, stone);
  b.beam(V(-6.7, 13.95, 0.5), V(0, 16.75, 0.5), 0.3, trim).beam(V(0, 16.75, 0.5), V(6.7, 13.95, 0.5), 0.3, trim);
  b.at(0, 0, -6, 0, () => b.hip(0, 13.85, 0, 18, 9, 2.4, slate, { over: 0 }));
  // wings and end pavilions
  for (const k of [-1, 1]) {
    block(Math.min(k * 9, k * 17), Math.max(k * 9, k * 17), 10, 9, 3, 1);
    b.at(k * 13, 0, -4.5, 0, () => b.hip(0, 10.45, 0, 8, 9, 2, slate, { over: 0 }));
    b.at(k * 21.5, 0, 1.4, 0, () => {
      block(-4.5, 4.5, 11.4, 12, 3);
      extrude(b, [[-4.6, 11.85], [4.6, 11.85], [0, 13.9]], -0.8, 0.45, stone);
      b.at(0, 0, -6.4, 0, () => b.hip(0, 11.85, 0, 9.4, 11.6, 2.6, slate, { over: 0 }));
    });
    chimney(b, k * 9, 14.2, -6, { w: 1, d: 2, h: 1.6, mat: stone, pots: 3, pot: trim });
  }
  // clock turret and cupola over the arch
  b.box(-2.8, 13.4, -7.6, 2.8, 19.4, -2.4, stone);
  b.box(-3.05, 19.4, -7.85, 3.05, 19.9, -2.15, trim);
  b.sign(face, 0, 17.6, -2.36, { width: 2.9, back: false });
  b.lathe(0, 19.9, -5, [[2.3, 0], [2.2, 0.3], [2.0, 0.4], [2.0, 3.4], [2.35, 3.6], [2.35, 3.9]], stone, { seg: 8, flat: true });
  for (let i = 0; i < 8; i++) b.at(0, 0, -5, (i / 8) * TAU + PI / 8, () => b.quad(V(-0.42, 20.7, 1.87), V(0.42, 20.7, 1.87), V(0.42, 22.8, 1.87), V(-0.42, 22.8, 1.87), 'paint#1a1612'));
  b.dome(0, 23.8, -5, 2.15, 'metal#6f837c', { h: 2.3, seg: 16, steps: 5 });
  b.cyl(0, 26, -5, 0.35, 0.25, 1, stone, { seg: 8 });
  b.cyl(0, 27, -5, 0.05, 0.03, 1.6, 'metal#c9a23a', { seg: 5 });
  blob(b, 0, 27.9, -5, 0.22, 0.22, 0.22, 'metal#c9a23a', { small: true });
}

function sentryBox(b) {
  const stone = 'stone#cfc8b6';
  // open-sided, so that horse and rider are seen from up and down the street
  for (const s of [-1, 1]) {
    for (const z of [-1.05, 0.95]) b.box(s * 1.35 - 0.24, -0.4, z - 0.22, s * 1.35 + 0.24, 3.5, z + 0.22, stone);
    b.box(s * 1.35 - 0.26, -0.4, -0.83, s * 1.35 + 0.26, 0.75, 0.73, stone);
    b.box(s * 1.35 - 0.26, 3.0, -0.83, s * 1.35 + 0.26, 3.5, 0.73, stone);
    b.box(s * 1.35 - 0.38, 3.1, -1.4, s * 1.35 + 0.38, 3.3, 1.3, 'stone#e2dccd');
  }
  b.box(-1.65, -0.4, -1.55, 1.65, 3.5, -1.3, stone);
  b.box(-1.8, 3.5, -1.65, 1.8, 3.85, 1.35, 'stone#e2dccd');
  extrude(b, [[-1.65, 3.85], [1.65, 3.85], [0, 4.7]], -1.45, 1.2, stone);
}

// the clock tower of the Palace of Westminster, about 96 m
function elizabethTower(b, face) {
  const stone = 'stone#d9bd86', dark = 'stone#b79a66', iron = { l: 'metal', c: '#3b4147', rough: 0.55, metal: 0.6 }, gilt = { l: 'metal', c: '#e1b33e', rough: 0.3, metal: 0.95, glow: 0.12 };
  const W = 6;
  b.box(-W, -2, -W, W, 4, W, dark);
  b.box(-W + 0.45, 4, -W + 0.45, W - 0.45, 50, W - 0.45, stone, { top: false });
  for (let k = 0; k < 4; k++) b.at(0, 0, 0, (k * PI) / 2, () => {
    const z = W - 0.45;
    for (let y = 6; y < 49; y += 7.4) {
      b.box(-W + 0.5, y + 6.2, z - 0.05, W - 0.5, y + 6.7, z + 0.28, stone);
      for (let i = 0; i < 6; i++) {
        const x = -3.9 + i * 1.56;
        b.quad(V(x - 0.36, y + 0.9, z + 0.02), V(x + 0.36, y + 0.9, z + 0.02), V(x + 0.36, y + 4.9, z + 0.02), V(x - 0.36, y + 4.9, z + 0.02), { l: 'window', cell: 3 + i });
        b.tri(V(x - 0.36, y + 4.9, z + 0.04), V(x + 0.36, y + 4.9, z + 0.04), V(x, y + 5.7, z + 0.04), dark);
      }
    }
    for (let i = 0; i <= 6; i++) b.box(-4.68 + i * 1.56 - 0.13, 4, z - 0.05, -4.68 + i * 1.56 + 0.13, 50, z + 0.3, stone);
  });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    b.cyl(sx * (W - 0.35), -2, sz * (W - 0.35), 0.95, 0.85, 64, stone, { seg: 8, cap: false });
    for (let y = 8; y < 60; y += 7.4) b.cyl(sx * (W - 0.35), y, sz * (W - 0.35), 1.12, 1.12, 0.4, dark, { seg: 8 });
    b.cyl(sx * (W - 0.35), 62, sz * (W - 0.35), 0.95, 0.6, 3.6, stone, { seg: 8 });
    b.cyl(sx * (W - 0.35), 65.6, sz * (W - 0.35), 0.72, 0.02, 4.2, iron, { seg: 8 });
    blob(b, sx * (W - 0.35), 70, sz * (W - 0.35), 0.18, 0.3, 0.18, gilt, { small: true });
  }
  // clock stage
  b.box(-W - 0.35, 50, -W - 0.35, W + 0.35, 51, W + 0.35, stone, { bottom: true });
  b.box(-W, 51, -W, W, 60.6, W, stone, { top: false });
  for (let k = 0; k < 4; k++) b.at(0, 0, 0, (k * PI) / 2, () => {
    b.box(-4.5, 51.3, W, 4.5, 60.3, W + 0.15, gilt);
    b.sign(face, 0, 55.8, W + 0.2, { width: 8.4, back: false });
    b.box(-4.9, 60.3, W - 0.1, 4.9, 61, W + 0.45, stone);
  });
  b.box(-W - 0.35, 60.9, -W - 0.35, W + 0.35, 61.7, W + 0.35, stone, { bottom: true });
  // belfry arcade
  b.box(-4.6, 61.7, -4.6, 4.6, 66.6, 4.6, 'stone#2a241c', { top: false });
  for (let k = 0; k < 4; k++) b.at(0, 0, 0, (k * PI) / 2, () => {
    for (let i = 0; i <= 7; i++) b.box(-4.9 + i * 1.4 - 0.2, 61.7, 4.55, -4.9 + i * 1.4 + 0.2, 66.6, 5.1, stone);
    for (let i = 0; i < 7; i++) b.tri(V(-4.7 + i * 1.4, 65.3, 5.08), V(-3.6 + i * 1.4, 65.3, 5.08), V(-4.15 + i * 1.4, 66.6, 5.08), stone);
  });
  b.box(-5.6, 66.6, -5.6, 5.6, 67.4, 5.6, stone, { bottom: true });
  // cast-iron roof with gilded dormers, lantern and spire
  const pyr = (y0, r0, y1, r1, mat) => {
    const c = (r, y) => [V(-r, y, r), V(r, y, r), V(r, y, -r), V(-r, y, -r)];
    const a = c(r0, y0), e = c(r1, y1);
    for (let i = 0; i < 4; i++) b.quad(a[i], a[(i + 1) % 4], e[(i + 1) % 4], e[i], mat);
  };
  pyr(67.4, 5.1, 75.5, 2.7, iron);
  for (let k = 0; k < 4; k++) b.at(0, 0, 0, (k * PI) / 2, () => {
    for (const [x, y, z] of [[-1.9, 68.3, 4.7], [1.9, 68.3, 4.7], [0, 70.6, 4.0]]) {
      b.box(x - 0.42, y, z - 0.5, x + 0.42, y + 1.1, z, gilt);
      b.tri(V(x - 0.55, y + 1.1, z + 0.02), V(x + 0.55, y + 1.1, z + 0.02), V(x, y + 1.9, z + 0.02), gilt);
    }
    for (let i = 0; i < 4; i++) b.beam(V(-2.2 + i * 1.47, 75.5, 2.75), V(-2.2 + i * 1.47, 79.2, 2.75), 0.34, gilt);
  });
  b.box(-2.3, 75.5, -2.3, 2.3, 79, 2.3, { l: 'glass', c: '#ffd27a', glow: 0.9 });
  b.box(-3, 79, -3, 3, 79.6, 3, iron);
  pyr(79.6, 2.7, 91, 0.3, iron);
  for (const s of [-1, 1]) for (const t of [-1, 1]) b.beam(V(s * 2.7, 79.6, t * 2.7), V(s * 0.3, 91, t * 0.3), 0.22, gilt);
  b.cyl(0, 91, 0, 0.3, 0.12, 4, gilt, { seg: 8 });
  blob(b, 0, 93.4, 0, 0.6, 0.6, 0.6, gilt);
  b.beam(V(-0.9, 95.6, 0), V(0.9, 95.6, 0), 0.14, gilt).beam(V(0, 94.4, 0), V(0, 97, 0), 0.14, gilt);
}

// one bay of the Palace: two tall traceried windows between buttresses with pinnacles
function palaceBay(b, { h = 20 } = {}) {
  const stone = 'stone#d6b980', dark = 'stone#ab9060';
  b.box(-3, -2, -5, 3, 2.2, 0.6, dark);
  b.quad(V(-3, 2.2, 0), V(3, 2.2, 0), V(3, h, 0), V(-3, h, 0), stone);
  for (const [y0, y1] of [[3.4, 8.6], [10, 16.4]]) {
    for (const x of [-1.35, 1.35]) {
      b.quad(V(x - 0.9, y0, 0.03), V(x + 0.9, y0, 0.03), V(x + 0.9, y1, 0.03), V(x - 0.9, y1, 0.03), { l: 'window', cell: (x > 0 ? 7 : 11) + (y0 | 0) });
      for (const dx of [-0.95, -0.32, 0.32, 0.95]) b.box(x + dx - 0.07, y0 - 0.1, 0, x + dx + 0.07, y1, 0.16, stone, { top: false });
      b.box(x - 0.98, (y0 + y1) / 2 - 0.1, 0, x + 0.98, (y0 + y1) / 2 + 0.1, 0.14, stone);
      extrude(b, [[x - 1.02, y1], [x + 1.02, y1], [x, y1 + 0.9]], 0, 0.2, dark, { back: false });
    }
    b.box(-3, y1 + 1, -0.02, 3, y1 + 1.35, 0.35, dark);
  }
  for (const x of [-3, 3]) {
    b.box(x - 0.34, -2, -0.1, x + 0.34, h + 0.6, 0.75, stone);
    b.pyramid(x, h + 0.6, 0.3, 0.78, 0.78, 3.4, dark);
    b.box(x - 0.06, h + 3.6, 0.24, x + 0.06, h + 4.3, 0.36, 'metal#c9a23a');
  }
  for (let x = -2.5; x < 2.6; x += 0.8) b.box(x, h, -0.3, x + 0.45, h + 0.75, 0.2, stone);
  b.box(-3, h - 0.3, -0.35, 3, h, 0.35, dark);
  b.gable(0, h - 0.2, -3, 6, 5.4, 3.6, 'darktile#48505c', { over: 0 });
  // the courtyard side, seen from up the street: windows and string courses
  b.at(0, 0, -5.02, PI, () => {
    b.quad(V(-3, 0, 0), V(3, 0, 0), V(3, h, 0), V(-3, h, 0), stone);
    for (const [y0, y1] of [[3.4, 8.6], [10, 16.4]]) {
      for (const x of [-1.5, 1.5]) b.quad(V(x - 0.7, y0, 0.03), V(x + 0.7, y0, 0.03), V(x + 0.7, y1, 0.03), V(x - 0.7, y1, 0.03), { l: 'window', cell: (x > 0 ? 5 : 9) + (y0 | 0) });
      b.box(-3, y1 + 0.9, -0.02, 3, y1 + 1.3, 0.3, dark);
    }
    b.box(-3.25, 0, 0, -2.75, h + 0.4, 0.4, stone);
  });
}

function victoriaTower(b) {
  const stone = 'stone#d2b47a', dark = 'stone#a88c5a', W = 11;
  b.box(-W, -3, -W, W, 72, W, stone, { top: false });
  for (let k = 0; k < 4; k++) b.at(0, 0, 0, (k * PI) / 2, () => {
    for (const [y0, y1] of [[22, 40], [46, 64]]) for (const x of [-5.4, 0, 5.4]) {
      b.quad(V(x - 1.7, y0, W + 0.03), V(x + 1.7, y0, W + 0.03), V(x + 1.7, y1, W + 0.03), V(x - 1.7, y1, W + 0.03), { l: 'archwindow', cell: 9 });
      b.box(x - 0.12, y0, W, x + 0.12, y1 - 1.5, W + 0.25, stone);
    }
    for (const x of [-8, -2.7, 2.7, 8]) b.box(x - 0.4, -3, W, x + 0.4, 74, W + 0.7, stone);
    for (const y of [20, 43, 68]) b.box(-W, y, W - 0.1, W, y + 1, W + 0.8, dark);
    for (let x = -W + 1; x < W - 1; x += 2) b.box(x, 72, W - 0.6, x + 1.1, 73.6, W, stone);
  });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    b.cyl(sx * W, -3, sz * W, 1.7, 1.55, 80, stone, { seg: 8, cap: false });
    b.cyl(sx * W, 77, sz * W, 1.55, 0.04, 11, dark, { seg: 8 });
    b.box(sx * W - 0.1, 87, sz * W - 0.1, sx * W + 0.1, 89.5, sz * W + 0.1, 'metal#c9a23a');
  }
  b.cyl(0, 72, 0, 0.35, 0.2, 22, 'paint#d8d4c8', { seg: 8 });
  flag(b, 0.2, 88, 0, 9, 5.6, FLAGS.uk, { nu: 16, nv: 10, wave: 0.5 });
}

// St Paul's Cathedral seen across the river: drum, colonnade, great dome, lantern and west towers
function stPaul(b) {
  const stone = 'stone#e1ddd0', lead = { l: 'metal', c: '#aab2bc', rough: 0.55, metal: 0.45 };
  b.box(-38, -2, -16, 34, 24, 16, stone);
  for (let x = -34; x <= 30; x += 6) b.quad(V(x, 6, 16.05), V(x + 2.6, 6, 16.05), V(x + 2.6, 14, 16.05), V(x, 14, 16.05), { l: 'archwindow', cell: 5 });
  b.box(-39, 24, -17, 35, 26, 17, stone);
  b.cyl(0, 26, 0, 18, 17, 8, stone, { seg: 28 });
  for (let i = 0; i < 32; i++) {
    const a = (i / 32) * TAU;
    b.cyl(Math.sin(a) * 19, 34, Math.cos(a) * 19, 0.7, 0.6, 11, stone, { seg: 6, cap: false });
  }
  b.cyl(0, 34, 0, 16, 16, 11, stone, { seg: 28 });
  b.cyl(0, 45, 0, 20, 20, 1.6, stone, { seg: 28 });
  b.cyl(0, 46.6, 0, 16.4, 16, 7, stone, { seg: 28 });
  b.dome(0, 53.6, 0, 17, lead, { h: 21, seg: 32, steps: 9 });
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU;
    let prev = V(Math.sin(a) * 17.2, 53.6, Math.cos(a) * 17.2);
    for (let k = 1; k <= 6; k++) {
      const q = (k / 6.6) * (PI / 2), p = V(Math.sin(a) * Math.cos(q) * 17.2, 53.6 + Math.sin(q) * 21.2, Math.cos(a) * Math.cos(q) * 17.2);
      b.beam(prev, p, 0.7, stone);
      prev = p;
    }
  }
  b.cyl(0, 74, 0, 5, 5, 2, stone, { seg: 16 });
  for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; b.cyl(Math.sin(a) * 3.4, 76, Math.cos(a) * 3.4, 0.5, 0.45, 7, stone, { seg: 6 }); }
  b.dome(0, 83, 0, 4.2, lead, { h: 5, seg: 16, steps: 5 });
  blob(b, 0, 90, 0, 1.6, 1.6, 1.6, 'metal#e1b33e');
  b.box(-0.3, 91, -0.3, 0.3, 96, 0.3, 'metal#e1b33e').box(-1.6, 93.6, -0.3, 1.6, 94.4, 0.3, 'metal#e1b33e');
  for (const x of [-34, -24]) for (const z of [-11, 11]) {
    if (x === -24) continue;
    b.box(x - 4.5, 24, z - 4.5, x + 4.5, 42, z + 4.5, stone);
    b.cyl(x, 42, z, 4.6, 3.4, 9, stone, { seg: 10 });
    b.dome(x, 51, z, 3.4, lead, { h: 4.6, seg: 12, steps: 4 });
    b.cyl(x, 55.4, z, 0.5, 0.1, 4, 'metal#e1b33e', { seg: 6 });
  }
}

// a tower of Tower Bridge, straddling the roadway (the road runs along z through the arch)
function bridgeTower(b) {
  const stone = 'stone#cfc3a8', granite = 'stone#948b7e', roof = 'darktile#4b5462';
  const W = 10.5, D = 7, AW = 5.4; // half sizes
  // piers below the deck down into the river
  b.box(-W - 1.5, -16, -D - 2, W + 1.5, -0.1, D + 2, granite);
  extrude(b, [[-W - 1.5, -16], [W + 1.5, -16], [W + 3.6, -12], [-W - 3.6, -12]], -D - 2, D + 2, granite);
  for (const s of [-1, 1]) {
    b.box(s > 0 ? AW : -W, -0.1, -D, s > 0 ? W : -AW, 9.2, D, stone);
    b.box(s > 0 ? AW - 0.2 : -W - 0.2, -0.1, -D - 0.2, s > 0 ? W + 0.2 : -AW + 0.2, 1.4, D + 0.2, granite);
  }
  // pointed arches over the road, front and back
  for (const z of [-D, D - 0.5]) {
    const pts = [[-AW, 7], [-4.4, 8.4], [-2.6, 9.4], [0, 10.1], [2.6, 9.4], [4.4, 8.4], [AW, 7], [AW, 11.2], [-AW, 11.2]];
    extrude(b, pts, z, z + 0.5, stone, { side: granite });
  }
  b.box(-W, 9.2, -D, -AW, 11.2, D, stone, { top: false }).box(AW, 9.2, -D, W, 11.2, D, stone, { top: false });
  b.box(-AW, 10.9, -D, AW, 11.2, D, stone, { bottom: true });
  b.box(-W - 0.3, 11.2, -D - 0.3, W + 0.3, 11.9, D + 0.3, granite, { bottom: true });
  // three storeys of gothic windows
  for (let k = 0; k < 3; k++) {
    const y = 11.9 + k * 8;
    b.box(-W + 0.3, y, -D + 0.3, W - 0.3, y + 7.4, D - 0.3, stone, { top: false });
    for (const s of [-1, 1]) {
      for (const x of [-6.5, -3.4, 0, 3.4, 6.5]) {
        b.at(0, 0, 0, s > 0 ? 0 : PI, () => {
          const z = D - 0.27;
          b.quad(V(x - 0.8, y + 1.2, z + 0.02), V(x + 0.8, y + 1.2, z + 0.02), V(x + 0.8, y + 5.2, z + 0.02), V(x - 0.8, y + 5.2, z + 0.02), { l: 'window', cell: 13 + k * 5 });
          b.box(x - 0.95, y + 1, z, x - 0.8, y + 5.3, z + 0.22, 'stone#e3dac4').box(x + 0.8, y + 1, z, x + 0.95, y + 5.3, z + 0.22, 'stone#e3dac4');
          b.box(x - 0.08, y + 1.2, z, x + 0.08, y + 5.2, z + 0.12, 'stone#e3dac4');
          extrude(b, [[x - 0.95, y + 5.2], [x + 0.95, y + 5.2], [x, y + 6.5]], z, z + 0.22, 'stone#e3dac4', { back: false });
        });
      }
      b.at(0, 0, 0, s * PI / 2, () => {
        for (const x of [-2.8, 0, 2.8]) {
          b.quad(V(x - 0.7, y + 1.2, W - 0.27), V(x + 0.7, y + 1.2, W - 0.27), V(x + 0.7, y + 5.2, W - 0.27), V(x - 0.7, y + 5.2, W - 0.27), { l: 'archwindow', cell: 7 + k });
        }
      });
    }
    b.box(-W, y + 7.4, -D, W, y + 8, D, granite, { bottom: true });
  }
  // corner turrets
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const x = sx * (W - 0.2), z = sz * (D - 0.2);
    b.cyl(x, 0, z, 1.45, 1.35, 39, stone, { seg: 8, cap: false });
    for (const y of [9.2, 19.9, 27.9, 35.9]) b.cyl(x, y, z, 1.7, 1.7, 0.5, granite, { seg: 8 });
    b.cyl(x, 39, z, 1.6, 1.5, 3.4, stone, { seg: 8 });
    b.cyl(x, 42.4, z, 1.7, 0.05, 6.4, roof, { seg: 8 });
    b.cyl(x, 48.8, z, 0.09, 0.02, 1.6, 'metal#c9a23a', { seg: 5 });
  }
  // steep central roof
  b.box(-W + 0.6, 35.9, -D + 0.6, W - 0.6, 39.5, D - 0.6, stone);
  b.hip(0, 39.5, 0, (W - 0.6) * 2, (D - 0.6) * 2, 10.5, roof, { over: 0.2 });
  for (const s of [-1, 1]) extrude(b, [[-2.4, 39.5], [2.4, 39.5], [0, 44.4]], s * (D - 0.55) - 0.2, s * (D - 0.55) + 0.2, stone);
  b.cyl(0, 50, 0, 0.25, 0.03, 4.6, 'metal#c9a23a', { seg: 6 });
}

// the smaller abutment towers at the shore ends
function abutmentTower(b) {
  const stone = 'stone#cfc3a8', granite = 'stone#948b7e', roof = 'darktile#4b5462';
  for (const s of [-1, 1]) {
    b.box(s * 8.2 - 2.3, -16, -3.4, s * 8.2 + 2.3, 14, 3.4, stone);
    b.box(s * 8.2 - 2.5, -16, -3.6, s * 8.2 + 2.5, 1.4, 3.6, granite);
    b.hip(s * 8.2, 14, 0, 4.6, 6.8, 5.2, roof, { over: 0.25 });
    for (const sz of [-1, 1]) { b.cyl(s * 8.2 + s * 2, 0, sz * 3.2, 0.75, 0.7, 15.6, stone, { seg: 8 }); b.cyl(s * 8.2 + s * 2, 15.6, sz * 3.2, 0.85, 0.04, 3, roof, { seg: 8 }); }
  }
  extrude(b, [[-6, 7], [-4.2, 9.1], [0, 10.2], [4.2, 9.1], [6, 7], [6, 11.8], [-6, 11.8]], -2.6, 2.6, stone);
  b.box(-6, 11.8, -2.9, 6, 12.5, 2.9, granite);
}

// brick wharf warehouse with arched windows and loading bays
function warehouse(b, rnd, { w = 11, floors = 5, brick = '#a0643f', frame = 'metal#2c2f33', door = '#3a5a48' } = {}) {
  const zf = 5, fh = 3, H = 0.2 + floors * fh, wall = `brick${brick}`;
  b.box(-w / 2, -1.6, -5, w / 2, 0.2, zf, 'stone#77716a');
  b.facade({ x0: -w / 2, x1: w / 2, y0: 0.2, z: zf, floors, fh, bays: 4, wall, win: 'archwindow', ww: 0.46, wh: 0.62, frame, door: 1, doorFill: `door${door}`, cornice: false });
  const x = -w / 2 + (2.5 * w) / 4;
  for (let j = 1; j < floors; j++) {
    b.box(x - 0.85, 0.2 + j * fh, zf - 0.02, x + 0.85, 0.34 + j * fh, zf + 0.75, 'wood#5a4432', { bottom: true });
    b.railing(V(x - 0.8, 0.34 + j * fh, zf + 0.7), V(x + 0.8, 0.34 + j * fh, zf + 0.7), 0.9, `metal${LDN.iron}`, { gap: 0.2 });
  }
  b.box(x - 0.15, H - 0.5, zf, x + 0.15, H - 0.2, zf + 1.6, 'metal#2c2f33');
  b.beam(V(x, H - 0.45, zf + 1.45), V(x, H - 2, zf + 1.45), 0.03, `metal${LDN.iron}`);
  for (let y = 0.2 + fh; y < H; y += fh) b.box(-w / 2, y - 0.18, zf - 0.02, w / 2, y, zf + 0.09, 'brick#7a4a30');
  b.box(-w / 2 - 0.1, H, zf - 0.3, w / 2 + 0.1, H + 0.55, zf + 0.25, 'stone#bdb4a2');
  for (const s of [-1, 1]) b.at(s * w / 2, 0, 0, s * PI / 2, () => b.facade({ x0: -5, x1: 5, y0: 0.2, z: 0, floors, fh, bays: 2, wall, win: 'window', ww: 0.3, wh: 0.55, frame: 'metal#2c2f33', cornice: false }));
  b.gable(0, H + 0.3, -0.4, w, 8.6, 2.1, `darktile${LDN.slate}`, { over: 0.1, wall });
}

// iron footbridge between the warehouses of Shad Thames
function shadBridge(b, span) {
  const iron = 'metal#2d3236';
  b.box(-span / 2, -0.15, -0.8, span / 2, 0, 0.8, 'wood#6a5036', { bottom: true });
  for (const z of [-0.8, 0.8]) {
    b.beam(V(-span / 2, 1.1, z), V(span / 2, 1.1, z), 0.09, iron).beam(V(-span / 2, -0.1, z), V(span / 2, -0.1, z), 0.14, iron);
    for (let x = -span / 2; x < span / 2 - 1; x += 1.3) {
      b.beam(V(x, 0, z), V(x, 1.1, z), 0.06, iron).beam(V(x, 0, z), V(x + 1.3, 1.1, z), 0.045, iron).beam(V(x, 1.1, z), V(x + 1.3, 0, z), 0.045, iron);
    }
  }
}

// a red double-decker, front towards -z (traffic part)
function redBus(b) {
  const red = { l: 'paint', c: '#b3101c', rough: 0.25, metal: 0.15 }, black = 'paint#14161a', glass = { l: 'glass', c: '#31404a', glow: 0, cell: 2 };
  const L = 5.3, W = 1.26;
  b.at(0, 0, 0, PI / 2, () => extrude(b, [[-L, 0.45], [L - 0.15, 0.45], [L, 0.8], [L, 3.9], [L - 0.4, 4.3], [L - 1.2, 4.4], [-L + 0.6, 4.4], [-L + 0.1, 4.15], [-L, 3.7]], -W, W, red));
  for (const [y0, y1] of [[1.55, 2.5], [3.0, 3.85]]) {
    for (const k of [-1, 1]) {
      for (let z = -4.6; z < 4.4; z += 1.12) {
        const q = [V(k * (W + 0.012), y0, z + 0.98), V(k * (W + 0.012), y0, z), V(k * (W + 0.012), y1, z), V(k * (W + 0.012), y1, z + 0.98)];
        if (k > 0) b.quad(q[0], q[1], q[2], q[3], 'glass#aebccc'); else b.quad(q[1], q[0], q[3], q[2], 'glass#aebccc');
      }
    }
    b.quad(V(1.12, y0, -L - 0.012), V(-1.12, y0, -L - 0.012), V(-1.12, y1, -L - 0.012), V(1.12, y1, -L - 0.012), 'glass#9fb0c2');
    b.quad(V(-1.1, y0, L + 0.012), V(1.1, y0, L + 0.012), V(1.1, y1 - 0.1, L + 0.012), V(-1.1, y1 - 0.1, L + 0.012), 'glass#8fa0b2');
  }
  b.box(-W - 0.02, 2.55, -L - 0.01, W + 0.02, 2.72, L + 0.01, 'paint#e8d9a8', { top: false });
  b.quad(V(0.78, 2.6, -L - 0.016), V(-0.78, 2.6, -L - 0.016), V(-0.78, 2.94, -L - 0.016), V(0.78, 2.94, -L - 0.016), black);
  for (let i = 0; i < 9; i++) b.quad(V(0.6 - i * 0.14, 2.7, -L - 0.02), V(0.5 - i * 0.14, 2.7, -L - 0.02), V(0.5 - i * 0.14, 2.84, -L - 0.02), V(0.6 - i * 0.14, 2.84, -L - 0.02), { l: 'paint', c: '#ffd860', glow: 1.2 });
  for (const k of [-1, 1]) for (let z = -2.2; z < 2.2; z += 0.23) b.box(k * (W + 0.014) - 0.004, 2.6 + (hash(z * 7 + k) * 0.05), z, k * (W + 0.014) + 0.004, 2.82, z + 0.15, 'paint#f4e9c6');
  b.quad(V(W + 0.02, 0.45, -3.6), V(W + 0.02, 0.45, -4.7), V(W + 0.02, 2.45, -4.7), V(W + 0.02, 2.45, -3.6), 'glass#8899aa');
  for (const z of [-3.6, 3.4]) for (const k of [-1, 1]) {
    b.at(k * (W - 0.12), 0.5, z, 0, () => {
      b.mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.34, 14).rotateZ(PI / 2), 'paint#151515');
      b.mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.36, 10).rotateZ(PI / 2), 'metal#c8ccd2');
    });
  }
  for (const k of [-0.85, 0.85]) {
    blob(b, k, 1.0, -L - 0.01, 0.14, 0.11, 0.05, { l: 'glass', c: '#fff2c8', glow: 2 }, { small: true });
    blob(b, k, 1.0, L + 0.01, 0.1, 0.13, 0.04, { l: 'glass', c: '#ff3020', glow: 1.5 }, { small: true });
  }
  b.quad(V(0.9, 0.55, -L - 0.014), V(-0.9, 0.55, -L - 0.014), V(-0.9, 1.3, -L - 0.014), V(0.9, 1.3, -L - 0.014), black);
}

// a London black cab (hackney carriage shape, no maker's mark), front towards -z
function blackCab(b) {
  const paint = { l: 'paint', c: '#0e1013', rough: 0.15, metal: 0.35 }, glass = 'glass#8798a8';
  b.at(0, 0, 0, PI / 2, () => extrude(b, [[-2.25, 0.42], [2.18, 0.42], [2.32, 0.6], [2.26, 0.98], [1.55, 1.14], [0.95, 1.2], [0.5, 1.82], [-0.2, 1.95], [-1.45, 1.9], [-2.1, 1.3], [-2.3, 0.85]], -0.9, 0.9, paint));
  for (const k of [-1, 1]) {
    for (const [z0, z1] of [[-0.55, 0.35], [0.45, 1.35]]) {
      const x = k * 0.91, q = [V(x, 1.22, z1), V(x, 1.22, z0), V(x, 1.76, z0), V(x, 1.76, z1)];
      if (k > 0) b.quad(...q, glass); else b.quad(q[1], q[0], q[3], q[2], glass);
    }
    for (const z of [-1.45, 1.5]) b.at(k * 0.82, 0.38, z, 0, () => {
      b.mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.24, 14).rotateZ(PI / 2), 'paint#141414');
      b.mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.26, 10).rotateZ(PI / 2), 'metal#d0d4da');
    });
    blob(b, k * 0.66, 0.82, -2.3, 0.15, 0.13, 0.06, { l: 'glass', c: '#fff2c8', glow: 2 }, { small: true });
    blob(b, k * 0.72, 0.9, 2.28, 0.09, 0.14, 0.04, { l: 'glass', c: '#ff3020', glow: 1.5 }, { small: true });
  }
  b.quad(V(0.76, 1.24, -0.93), V(-0.76, 1.24, -0.93), V(-0.7, 1.76, -0.55), V(0.7, 1.76, -0.55), glass);
  b.quad(V(-0.66, 1.34, 1.99), V(0.66, 1.34, 1.99), V(0.66, 1.78, 1.56), V(-0.66, 1.78, 1.56), glass);
  b.box(-0.3, 1.93, -0.35, 0.3, 2.14, -0.12, { l: 'glass', c: '#ffb52e', glow: 2.4 });
  b.box(-0.4, 0.55, -2.36, 0.4, 0.82, -2.28, 'metal#c8ccd2');
}

function phoneBox(b, sign) {
  const red = 'paint#b0121e';
  b.box(-0.48, 0, -0.48, 0.48, 0.14, 0.48, 'stone#8a847a');
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box(sx * 0.45 - 0.06, 0.14, sz * 0.45 - 0.06, sx * 0.45 + 0.06, 2.4, sz * 0.45 + 0.06, red);
  for (let k = 0; k < 4; k++) b.at(0, 0, 0, (k * PI) / 2, () => {
    b.quad(V(-0.39, 0.3, 0.44), V(0.39, 0.3, 0.44), V(0.39, 2.1, 0.44), V(-0.39, 2.1, 0.44), { l: 'glass', c: '#c8d0d0', glow: 0.5 });
    for (let y = 0.52; y < 2.1; y += 0.27) b.box(-0.39, y, 0.43, 0.39, y + 0.035, 0.475, red);
    for (const x of [-0.14, 0.14]) b.box(x - 0.015, 0.3, 0.43, x + 0.015, 2.1, 0.475, red);
    b.box(-0.45, 0.14, 0.43, 0.45, 0.34, 0.5, red);
    b.sign(sign, 0, 2.22, 0.47, { width: 0.72, back: false });
  });
  b.box(-0.54, 2.36, -0.54, 0.54, 2.5, 0.54, red);
  b.dome(0, 2.48, 0, 0.55, red, { h: 0.22, seg: 14, steps: 3 });
}
function pillarBox(b) {
  const red = 'paint#b4101e';
  b.cyl(0, -0.1, 0, 0.31, 0.31, 0.25, 'paint#141414', { seg: 14 }).cyl(0, 0.14, 0, 0.27, 0.27, 1.22, red, { seg: 16 });
  b.cyl(0, 1.34, 0, 0.33, 0.33, 0.1, red, { seg: 16 });
  b.dome(0, 1.44, 0, 0.31, red, { h: 0.17, seg: 16, steps: 3 });
  b.box(-0.13, 1.14, 0.24, 0.13, 1.19, 0.29, 'paint#050505');
  b.box(-0.09, 0.72, 0.25, 0.09, 0.95, 0.285, 'paint#f2efe6');
}
// zebra-crossing beacon: black and white post with an amber globe
function belisha(b) {
  for (let i = 0; i < 7; i++) b.cyl(0, i * 0.34, 0, 0.06, 0.06, 0.34, i % 2 ? 'paint#f2efe6' : 'paint#111111', { seg: 8, cap: false });
  blob(b, 0, 2.58, 0, 0.2, 0.2, 0.2, { l: 'glass', c: '#ff9b1a', glow: 3 });
}
function tubeEntrance(b, sign) {
  const iron = 'metal#1c2a33';
  b.box(-1.9, -0.2, -2.3, 1.9, 0.12, 2.3, 'stone#8d877c');
  for (const x of [-1.8, 1.8]) b.at(x, 0.1, 0, PI / 2, () => ironRail(b, 4.4, { h: 1.1 }));
  b.at(0, 0.1, -2.2, 0, () => ironRail(b, 3.6, { h: 1.1 }));
  for (let i = 0; i < 7; i++) b.box(-1.6, -1.2 - i * 0.2, 1.4 - i * 0.45, 1.6, 0.1 - i * 0.2, 1.85 - i * 0.45, 'stone#6d685f');
  for (const x of [-1.75, 1.75]) b.cyl(x, 0, 2.2, 0.07, 0.06, 2.9, iron, { seg: 8 });
  b.box(-1.8, 2.55, 2.14, 1.8, 3.15, 2.26, 'paint#1c3f94');
  b.sign(sign, 0, 2.85, 2.28, { width: 3.4, back: false });
  for (const x of [-1.75, 1.75]) blob(b, x, 3.05, 2.2, 0.16, 0.16, 0.16, { l: 'glass', c: '#fff2d0', glow: 2.5 }, { small: true });
}
function pigeons(b, rnd, n = 24, r = 3.5) {
  // a flock about its business: most pecking, a few walking or looking up
  for (let i = 0; i < n; i++) {
    const x = (rnd() - 0.5) * r * 2, z = (rnd() - 0.5) * r * 2, a = rnd() * TAU, k = rnd(), tone = rnd();
    figure(b, 'pigeon', { coat: tone < 0.62 ? 'pigeon' : tone < 0.86 ? 'pigeondark' : 'pigeonpied', pose: k < 0.55 ? 'graze' : k < 0.75 ? 'walk' : 'stand', x, z, ry: a, scale: 1.05, detail: i % 5 ? 3 : 2 });
  }
}
// bronze statue of a statesman on a stone plinth (an invented figure)
function statue(b, rnd) {
  b.box(-1.2, -0.3, -1.2, 1.2, 0.4, 1.2, 'stone#a89e8e').box(-0.85, 0.4, -0.85, 0.85, 3.2, 0.85, 'stone#c4bca8').box(-1.0, 3.2, -1.0, 1.0, 3.5, 1.0, 'stone#a89e8e');
  person(b, { y: 3.5, h: 2.7, coat: '#3c463f', legs: '#343d37', skin: '#414b44', hair: '#343d37', shoe: '#2c342f', skirt: '#3a443d', arms: rnd() < 0.5 ? 'wave' : 'down' });
}
// Thames sightseeing launch along x
function launch(b) {
  b.hull(0, 0, 0, 22, 5, 1.6, 'paint#1f2f4c', { sheer: 0.6, rim: 'paint#f0ece0', deck: 'wood#a8885a', stern: 0.6 });
  b.box(-7, 1.6, -2, 5, 2.0, 2, 'paint#f2efe8');
  for (let x = -6.6; x < 4.6; x += 1.4) for (const z of [-2.01, 2.01]) b.quad(V(z > 0 ? x : x + 1.1, 2.0, z), V(z > 0 ? x + 1.1 : x, 2.0, z), V(z > 0 ? x + 1.1 : x, 3.0, z), V(z > 0 ? x : x + 1.1, 3.0, z), { l: 'window', cell: 4 });
  b.box(-7, 3.0, -2.05, 5, 3.15, 2.05, 'paint#f2efe8');
  b.railing(V(-7, 3.15, 2), V(5, 3.15, 2), 0.9, 'paint#f2efe8', { gap: 1.2 });
  b.railing(V(-7, 3.15, -2), V(5, 3.15, -2), 0.9, 'paint#f2efe8', { gap: 1.2 });
  for (let i = 0; i < 10; i++) farPerson(b, { x: -5.5 + i * 1.1, y: 3.1, z: (i % 2 ? 1 : -1) * 1.2, pose: 'sit', coat: ['#8a2a2a', '#2a4a7a', '#e0d8c8', '#3a6a4a'][i % 4], ry: (i % 2 ? 0 : PI) });
}
function sturgeonLamp(b) {
  const bronze = 'metal#1f2a24';
  b.box(-0.45, 0, -0.45, 0.45, 0.7, 0.45, 'stone#8d877c');
  for (let i = 0; i < 2; i++) {
    let prev = V(0.22, 0.7, 0);
    for (let k = 1; k <= 14; k++) {
      const a = k * 0.55 + i * PI, r = 0.22 - k * 0.006, p = V(Math.cos(a) * r, 0.7 + k * 0.13, Math.sin(a) * r);
      limb(b, prev, p, 0.1 - k * 0.004, 0.098 - k * 0.004, bronze, 5);
      prev = p;
    }
  }
  b.cyl(0, 0.7, 0, 0.08, 0.06, 3, bronze, { seg: 8 });
  blob(b, 0, 3.95, 0, 0.26, 0.33, 0.26, { l: 'glass', c: '#ffe6b4', glow: 2.6 });
  b.pyramid(0, 4.25, 0, 0.34, 0.34, 0.3, bronze);
}

// Parliament Square's neighbours, seen across the lawn. A pointed window: glass, a mullion and a hood.
function lancet(b, x, y, z, w, h, stone, { mullion = true } = {}) {
  b.quad(V(x - w / 2, y, z + 0.05), V(x + w / 2, y, z + 0.05), V(x + w / 2, y + h, z + 0.05), V(x - w / 2, y + h, z + 0.05), 'archwindow');
  if (mullion) b.box(x - 0.07, y, z, x + 0.07, y + h * 0.82, z + 0.14, stone);
  b.beam(V(x - w / 2 - 0.14, y + h * 0.7, z + 0.14), V(x, y + h + 0.28, z + 0.14), 0.2, stone).beam(V(x, y + h + 0.28, z + 0.14), V(x + w / 2 + 0.14, y + h * 0.7, z + 0.14), 0.2, stone);
  b.box(x - w / 2 - 0.2, y - 0.25, z, x + w / 2 + 0.2, y, z + 0.22, stone);
}
function pinnacle(b, x, y, z, r, h, stone) {
  b.box(x - r, y, z - r, x + r, y + h * 0.42, z + r, stone);
  b.pyramid(x, y + h * 0.42, z, r * 2.3, r * 2.3, h * 0.58, stone);
}
// Westminster Abbey from the north, along x with its two west towers at the -x end and the north
// transept with its rose window and three doors coming forward
function abbey(b) {
  const stone = 'stone#cabfa4', trim = 'stone#b7ab8e', lead = 'darktile#6b727c';
  b.box(-48, -1.5, -13, 48, 15, 13, stone);
  b.box(-48, 15, -7, 48, 27, 7, stone);
  for (let x = -32; x <= 46; x += 7) {
    if (x > -2 && x < 22) continue;
    lancet(b, x + 3.5, 4.5, 13, 3.4, 7.5, trim);
    lancet(b, x + 3.5, 18.6, 7, 3.2, 6.6, trim);
    b.box(x - 0.55, -1.5, 13, x + 0.55, 16, 14.7, trim);
    pinnacle(b, x, 16, 13.8, 0.55, 4.5, trim);
    b.beam(V(x, 16.4, 13.6), V(x, 23.6, 7.1), 0.6, trim); // flying buttress
    pinnacle(b, x, 27.6, 7, 0.35, 2.8, trim);
  }
  for (const [y, z] of [[15, 13.1], [27, 7.1]]) b.box(-48, y, z - 0.3, 48, y + 0.7, z, trim);
  b.quad(V(-48, 15.2, 13), V(48, 15.2, 13), V(48, 19, 7), V(-48, 19, 7), lead);
  b.gable(0, 27.2, 0, 96, 13.6, 5.6, lead, { over: 0.1, wall: stone });
  // the north transept
  b.box(0, -1.5, 6, 20, 27, 24, stone);
  b.at(10, 0, 15.2, PI / 2, () => b.gable(0, 27.2, 0, 17.4, 19.4, 7, lead, { over: 0.05, wall: stone }));
  extrude(b, [[0, 27], [20, 27], [10, 35]], 23.6, 24.2, stone);
  b.beam(V(0, 27.2, 24.3), V(10, 35.3, 24.3), 0.7, trim).beam(V(10, 35.3, 24.3), V(20, 27.2, 24.3), 0.7, trim);
  pinnacle(b, 10, 34.8, 24, 0.5, 4, trim);
  for (const x of [0, 20]) {
    b.cyl(x, -1.5, 23.6, 1.5, 1.4, 33, stone, { seg: 8 });
    b.cyl(x, 31.5, 23.6, 1.6, 0.05, 5.5, trim, { seg: 8, cap: false });
  }
  // the rose window
  const R = 5.2, ry = 21;
  const disc = new THREE.CircleGeometry(R, 32).translate(10, ry, 24.06);
  b.mesh(disc, 'glass#3a4152'); disc.dispose();
  for (const [r, t] of [[R, 0.55], [R * 0.62, 0.22], [R * 0.24, 0.24]]) { const ring = new THREE.TorusGeometry(r, t, 5, 32).translate(10, ry, 24.15); b.mesh(ring, trim); ring.dispose(); }
  for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; b.beam(V(10 + Math.cos(a) * R * 0.24, ry + Math.sin(a) * R * 0.24, 24.16), V(10 + Math.cos(a) * R, ry + Math.sin(a) * R, 24.16), 0.17, trim); }
  for (let i = 0; i < 7; i++) lancet(b, 3 + i * 2.33, 11, 24, 1.3, 3.2, trim, { mullion: false });
  b.box(0, 9.6, 24, 20, 10.3, 24.5, trim).box(0, 15.2, 24, 20, 15.8, 24.5, trim).box(0, 26.6, 24, 20, 27.3, 24.6, trim);
  // three deep doorways
  for (const [x, w, h] of [[4, 3, 6], [10, 4.4, 8], [16, 3, 6]]) {
    b.quad(V(x - w / 2, 0, 24.08), V(x + w / 2, 0, 24.08), V(x + w / 2, h * 0.68, 24.08), V(x - w / 2, h * 0.68, 24.08), 'door#2a2018');
    b.tri(V(x - w / 2, h * 0.68, 24.08), V(x + w / 2, h * 0.68, 24.08), V(x, h, 24.08), 'paint#1a140e');
    for (let k = 0; k < 3; k++) {
      const o = w / 2 + 0.18 + k * 0.28, top = h + 0.25 + k * 0.45, z = 24.2 + k * 0.28;
      for (const s of [-1, 1]) b.box(x + s * o - 0.13, -0.3, 24, x + s * o + 0.13, h * 0.68, z, k % 2 ? stone : trim).beam(V(x + s * o, h * 0.68, z - 0.1), V(x, top, z - 0.1), 0.26, k % 2 ? stone : trim);
    }
    pinnacle(b, x, h + 1.4, 24.5, 0.22, 2.2, trim);
  }
  // the two west towers
  for (const z of [6.6, -6.6]) {
    b.box(-48, -1.5, z - 6, -36, 48, z + 6, stone);
    for (const y of [15, 27, 33, 47.4]) b.box(-48.35, y, z - 6.35, -35.65, y + 0.6, z + 6.35, trim);
    for (const [turn, px, pz] of [[0, -42, z + 6], [-PI / 2, -48, z], [PI / 2, -36, z]]) {
      b.at(px, 0, pz, turn, () => {
        for (const x of [-2.2, 2.2]) lancet(b, x, 35, 0, 2.6, 9.6, trim);
        lancet(b, 0, 19, 0, 3.6, 6.4, trim);
      });
    }
    for (const x of [-48, -36]) for (const zz of [z - 6, z + 6]) {
      b.cyl(x, -1.5, zz, 1.05, 0.95, 50, trim, { seg: 8 });
      pinnacle(b, x, 48.5, zz, 0.75, 8.5, trim);
    }
    for (let x = -46; x <= -38; x += 2) pinnacle(b, x, 48, z + 6, 0.25, 2.4, trim);
  }
}
// St Margaret's, the white parish church in the Abbey's lap
function stMargaret(b) {
  const stone = 'stone#e2ddcd', trim = 'stone#cfc9b6', lead = 'darktile#6b727c';
  b.box(-15, -1.5, -7.5, 17, 11, 7.5, stone);
  for (let x = -11; x <= 13; x += 4.8) {
    lancet(b, x, 3.2, 7.5, 2.9, 5.4, trim);
    b.box(x + 2.1, -1.5, 7.5, x + 2.7, 10, 8.4, trim);
  }
  for (let x = -14.6; x < 17; x += 1.5) b.box(x, 11, 7.1, x + 0.85, 11.9, 7.6, stone);
  b.box(-15, 10.6, 7.3, 17, 11, 7.8, trim);
  b.gable(1, 11, 0, 32, 14.4, 3.2, lead, { over: 0.05, wall: stone });
  b.box(-23, -1.5, -4.5, -15, 24, 4.5, stone);
  for (const y of [8, 15, 23.4]) b.box(-23.25, y, -4.75, -14.75, y + 0.45, 4.75, trim);
  for (const [turn, px, pz] of [[0, -19, 4.5], [-PI / 2, -23, 0], [PI / 2, -15, 0]]) {
    b.at(px, 0, pz, turn, () => {
      lancet(b, 0, 16.4, 0, 2.6, 4.4, trim);
      const face = new THREE.CircleGeometry(1.25, 24).translate(0, 12.2, 0.08);
      b.mesh(face, { l: 'paint', c: '#1d3a5a' }); face.dispose();
      const rim = new THREE.TorusGeometry(1.3, 0.12, 5, 24).translate(0, 12.2, 0.14);
      b.mesh(rim, 'metal#c9a23a'); rim.dispose();
      b.beam(V(0, 12.2, 0.16), V(0, 13.2, 0.16), 0.09, 'metal#c9a23a').beam(V(0, 12.2, 0.16), V(0.65, 12.2, 0.16), 0.11, 'metal#c9a23a');
    });
  }
  for (const x of [-23, -15]) for (const z of [-4.5, 4.5]) pinnacle(b, x, 24, z, 0.55, 4.6, trim);
  for (let x = -21.4; x < -16; x += 1.5) b.box(x, 23.8, 4.1, x + 0.8, 24.8, 4.6, stone);
}
// Portcullis House at the corner of Bridge Street: stone piers, bronze bays, and the row of tall dark
// ventilation chimneys on its steep bronze roof
function portcullis(b) {
  const stone = 'stone#d9caac', bronze = 'metal#5a5044', roof = 'darktile#574d40', glass = 'glass#6d7f90';
  const W = 25, D = 13;
  b.box(-W, -1.5, -D, W, 23, D - 0.8, bronze);
  const faces = [[0, 0, D, 2 * W], [-PI / 2, -W, 0, 2 * D], [PI / 2, W, 0, 2 * D]];
  for (const [turn, px, pz, len] of faces) {
    b.at(px, 0, pz, turn, () => {
      const n = Math.round(len / 4.2), bay = len / n;
      for (let i = 0; i <= n; i++) {
        const x = -len / 2 + i * bay;
        b.box(x - 0.6, -0.4, -0.8, x + 0.6, 23.4, 0.45, stone);
        b.box(x - 0.17, 5.2, 0.45, x + 0.17, 22.95, 0.66, stone);
      }
      for (let i = 0; i < n; i++) {
        const x = -len / 2 + (i + 0.5) * bay, w = bay - 1.2;
        // an arcade along the pavement, then five storeys of bronze bay windows
        b.quad(V(x - w / 2, 0, -0.75), V(x + w / 2, 0, -0.75), V(x + w / 2, 4.2, -0.75), V(x - w / 2, 4.2, -0.75), 'window');
        b.box(x - w / 2, 4.2, -0.6, x + w / 2, 5.2, 0.2, stone);
        for (let f = 0; f < 5; f++) {
          const y = 5.2 + f * 3.55;
          b.quad(V(x - w / 2 + 0.16, y + 0.45, -0.2), V(x + w / 2 - 0.16, y + 0.45, -0.2), V(x + w / 2 - 0.16, y + 3.05, -0.2), V(x - w / 2 + 0.16, y + 3.05, -0.2), f % 2 ? glass : 'window');
          b.box(x - w / 2, y + 3.05, -0.6, x + w / 2, y + 3.55, 0.05, stone);
          b.box(x - w / 2, y, -0.6, x + w / 2, y + 0.45, -0.1, bronze);
          b.box(x - 0.06, y + 0.5, -0.22, x + 0.06, y + 3.1, -0.08, bronze);
        }
      }
      b.box(-len / 2 - 0.5, 22.95, -0.8, len / 2 + 0.5, 23.7, 0.6, stone);
    });
  }
  b.hip(0, 23.6, 0, 2 * W, 2 * D, 6.4, roof, { over: 0.2 });
  for (let x = -20; x <= 20; x += 6.7) for (const z of [-6.6, 6.6]) {
    b.cyl(x, 24.5, z, 1.5, 1.05, 8.6, bronze, { seg: 4, cap: false });
    b.box(x - 0.95, 33.1, z - 0.95, x + 0.95, 33.5, z + 0.95, 'metal#6a6256');
    b.box(x - 0.6, 33.5, z - 0.6, x + 0.6, 34.6, z + 0.6, bronze);
    // the black ribs that run down the roof from every chimney
    b.beam(V(x, 29.4, z), V(x, 23.7, z + Math.sign(z) * 6.3), 0.5, bronze);
  }
}
// the city behind the square: plain blocks of stone or stock brick under slate
function farBlock(b, rnd, { w = 24, d = 13, floors = 5, wall }) {
  const fh = 3.3, H = 0.4 + floors * fh;
  b.box(-w / 2, -1.6, -d / 2, w / 2, H, d / 2, wall);
  // (flat panes with a lintel each: at this distance a moulded window is not seen, only its cost)
  for (const [turn, px, pz, len] of [[0, 0, d / 2, w], [PI / 2, w / 2, 0, d], [-PI / 2, -w / 2, 0, d]]) {
    b.at(px, 0, pz, turn, () => {
      const n = Math.round(len / 2.7), bay = len / n;
      for (let f = 0; f < floors; f++) {
        const y = 1.2 + f * fh;
        for (let i = 0; i < n; i++) {
          const x = -len / 2 + (i + 0.5) * bay;
          b.quad(V(x - 0.62, y, 0.04), V(x + 0.62, y, 0.04), V(x + 0.62, y + 1.9, 0.04), V(x - 0.62, y + 1.9, 0.04), 'window');
          b.quad(V(x - 0.78, y + 1.9, 0.07), V(x + 0.78, y + 1.9, 0.07), V(x + 0.78, y + 2.14, 0.07), V(x - 0.78, y + 2.14, 0.07), 'paint#e6e2d8');
        }
      }
    });
  }
  b.box(-w / 2 - 0.25, 3.6, d / 2 - 0.1, w / 2 + 0.25, 3.9, d / 2 + 0.3, 'stone#d8d2c2');
  b.box(-w / 2 - 0.3, H, -d / 2, w / 2 + 0.3, H + 0.45, d / 2 + 0.35, 'stone#cfc8b6');
  b.hip(0, H + 0.45, 0, w - 0.8, d - 0.8, 2.6 + rnd(), `darktile${LDN.slate}`, { over: 0 });
  for (let x = -w / 2 + 3; x < w / 2 - 2; x += 5 + rnd() * 2) chimney(b, x, H + 1.6, -1 - rnd(), { w: 1.3, d: 0.6, h: 1.3, mat: wall, pots: 3 });
}

const LDN_BRIDGE_A = 3260, LDN_TOWER = 4640, LDN_SPAN = 61;
const ldnHeight = (s) => 5 + 2.6 * smooth(LDN_BRIDGE_A - 60, LDN_BRIDGE_A + 90, s) * (1 - smooth(LDN_BRIDGE_A + 200, LDN_BRIDGE_A + 420, s))
  + 3.6 * smooth(LDN_TOWER - 190, LDN_TOWER - 30, s) * (1 - smooth(LDN_TOWER + 110, LDN_TOWER + 290, s));

async function londonInit(assets, kit) {
  await prewarm(kit, [['horse', {}, 0], ['horse', {}, 3], ['pigeon', {}, 2], ['pigeon', {}, 3]]);
  const R = kit.rng(101), fx = effects(kit);
  const serif = kit.fonts.serif;
  const board = (lines, w, h, bg, fg = '#f4ead0', o = {}) => kit.sign({ w, h, lines, bg, fg, border: o.border ?? fg, lit: o.lit ?? 0.3, wear: 0.6, font: o.font });
  const fascia = (text, bg, fg) => board([{ t: text, size: 0.36, font: serif }], 6.2, 0.55, bg, fg, { border: bg });
  const shops = [
    ['#17324a', 'ANTIQUES & BOOKS'], ['#6a1f2a', 'THE TEA ROOMS'], ['#1f4636', 'GREENGROCER'], ['#2a2a2e', 'RECORDS · VINTAGE'],
    ['#24406a', 'FISH & CHIPS'], ['#5a2a4a', 'FLOWERS'],
  ];
  const shopSigns = shops.map(([bg, t]) => fascia(t, bg, '#f2dc9a'));
  const pubSign = fascia('THE RED LION', '#1d3b2a', '#e4bd55');
  const pubHang = kit.sign({
    w: 0.9, h: 1.1, bg: '#1d3b2a', fg: '#e4bd55', border: '#e4bd55', lines: [], lit: 0.2,
    paint(g, pw, ph) {
      g.fillStyle = '#c0291f'; g.beginPath(); g.ellipse(pw * 0.5, ph * 0.52, pw * 0.2, ph * 0.2, 0, 0, TAU); g.fill();
      g.beginPath(); g.arc(pw * 0.5, ph * 0.29, pw * 0.15, 0, TAU); g.fill();
      g.strokeStyle = '#c0291f'; g.lineWidth = pw * 0.06; g.beginPath(); g.moveTo(pw * 0.68, ph * 0.55); g.quadraticCurveTo(pw * 0.92, ph * 0.3, pw * 0.72, ph * 0.18); g.stroke();
      g.fillStyle = '#e4bd55'; g.font = `700 ${ph * 0.11}px ${serif}`; g.textAlign = 'center'; g.fillText('RED LION', pw / 2, ph * 0.88);
    },
  });
  const clockFace = kit.sign({
    w: 5.6, h: 5.6, bg: '#d9bd86', lines: [], lit: 0.85, wear: 0.1, ppm: 90,
    paint(g, pw) {
      const c = pw / 2;
      g.fillStyle = '#f3efdf'; g.beginPath(); g.arc(c, c, c * 0.95, 0, TAU); g.fill();
      g.strokeStyle = '#1d2a52'; g.lineWidth = pw * 0.028; g.beginPath(); g.arc(c, c, c * 0.93, 0, TAU); g.stroke();
      g.lineWidth = pw * 0.012; g.beginPath(); g.arc(c, c, c * 0.68, 0, TAU); g.stroke(); g.beginPath(); g.arc(c, c, c * 0.3, 0, TAU); g.stroke();
      for (let i = 0; i < 24; i++) { const a = (i / 24) * TAU; g.beginPath(); g.moveTo(c + Math.cos(a) * c * 0.3, c + Math.sin(a) * c * 0.3); g.lineTo(c + Math.cos(a) * c * 0.68, c + Math.sin(a) * c * 0.68); g.lineWidth = pw * 0.006; g.stroke(); }
      g.fillStyle = '#1d2a52'; g.font = `700 ${pw * 0.085}px ${serif}`; g.textAlign = 'center'; g.textBaseline = 'middle';
      ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'].forEach((n, i) => {
        const a = (i / 12) * TAU - PI / 2;
        g.save(); g.translate(c + Math.cos(a) * c * 0.8, c + Math.sin(a) * c * 0.8); g.rotate(a + PI / 2); g.fillText(n, 0, 0); g.restore();
      });
      const hand = (a, len, w) => { g.strokeStyle = '#101632'; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(c - Math.cos(a) * len * 0.18, c - Math.sin(a) * len * 0.18); g.lineTo(c + Math.cos(a) * len, c + Math.sin(a) * len); g.stroke(); };
      hand((-60) * PI / 180, c * 0.56, pw * 0.035); hand((-148) * PI / 180, c * 0.84, pw * 0.022);
      g.fillStyle = '#101632'; g.beginPath(); g.arc(c, c, pw * 0.035, 0, TAU); g.fill();
    },
  });
  const theatreTitle = board([{ t: 'THE TEMPEST · W. SHAKESPEARE', size: 0.4, font: serif }], 11, 0.6, '#f4ecd8', '#7a1420', { lit: 0.9 });
  const vertical = kit.sign({ w: 0.9, h: 5.2, bg: '#7a1420', fg: '#ffe9b0', border: '#ffe9b0', lines: 'THEATRE'.split('').map((t) => ({ t, size: 0.52, font: serif })), lit: 0.9, ppm: 90 });
  const phoneSign = board([{ t: 'TELEPHONE', size: 0.09 }], 0.72, 0.13, '#f4f0e2', '#141414', { lit: 0.8 });
  const tubeSign = board([{ t: 'UNDERGROUND', size: 0.3 }], 3.4, 0.45, '#1c3f94', '#ffffff', { lit: 0.7, border: '#1c3f94' });
  const stallSign = board([{ t: 'PORTOBELLO ROAD W11', size: 0.2, font: serif }], 2.6, 0.36, '#f4f2ea', '#141414', { border: '#141414' });
  const street = (text, w = 3.2) => board([{ t: text, size: 0.24, font: serif }], w, 0.42, '#f6f4ec', '#111111', { border: '#111111', lit: 0.12 });
  const hgClock = kit.sign({
    w: 2.9, h: 2.9, bg: '#d8d2c2', lines: [], lit: 0.7, ppm: 90,
    paint(g, pw) {
      const c = pw / 2;
      g.fillStyle = '#1a2036'; g.beginPath(); g.arc(c, c, c * 0.93, 0, TAU); g.fill();
      g.strokeStyle = '#d8b450'; g.lineWidth = pw * 0.03; g.beginPath(); g.arc(c, c, c * 0.9, 0, TAU); g.stroke();
      g.fillStyle = '#e8c868'; g.font = `700 ${pw * 0.09}px ${serif}`; g.textAlign = 'center'; g.textBaseline = 'middle';
      ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'].forEach((n, i) => { const a = (i / 12) * TAU - PI / 2; g.fillText(n, c + Math.cos(a) * c * 0.73, c + Math.sin(a) * c * 0.73); });
      g.strokeStyle = '#e8c868'; g.lineCap = 'round';
      g.lineWidth = pw * 0.035; g.beginPath(); g.moveTo(c, c); g.lineTo(c - pw * 0.2, c - pw * 0.08); g.stroke();
      g.lineWidth = pw * 0.02; g.beginPath(); g.moveTo(c, c); g.lineTo(c + pw * 0.06, c + pw * 0.31); g.stroke();
    },
  });
  const streets = { hg: street('HORSE GUARDS SW1', 2.8), porto: street('PORTOBELLO ROAD W11'), shaft: street('SHAFTESBURY AVE. W1'), traf: street('TRAFALGAR SQUARE SW1'), hall: street('WHITEHALL SW1', 2.6), west: street('WESTMINSTER BRIDGE SE1'), south: street('SOUTH BANK SE1', 2.6), shad: street('SHAD THAMES SE1', 2.8) };

  const parts = {};
  await makeParts(kit, parts, {
    enl_pastel0: (b) => terrace(b, kit.rng(1), { paint: PASTEL[0], door: '#2f5d7a', portico: false, bay: true }),
    enl_pastel1: (b) => terrace(b, kit.rng(2), { paint: PASTEL[1], door: '#e8c23a', portico: false }),
    enl_pastel2: (b) => terrace(b, kit.rng(3), { paint: PASTEL[2], door: '#8a2a2a', bay: true }),
    enl_pastel3: (b) => terrace(b, kit.rng(4), { paint: PASTEL[3], door: '#2a3a5a', portico: false, dormer: true }),
    enl_terrace: (b) => terrace(b, kit.rng(5), { door: '#111418', bay: true }),
    enl_terrace2: (b) => terrace(b, kit.rng(6), { brick: LDN.red, door: '#8a1a22', dormer: true }),
    enl_shop0: (b) => londonShop(b, kit.rng(7), { fascia: shops[0][0], sign: shopSigns[0] }),
    enl_shop1: (b) => londonShop(b, kit.rng(8), { fascia: shops[1][0], sign: shopSigns[1], awning: '#a8262c', brick: LDN.red }),
    enl_shop2: (b) => londonShop(b, kit.rng(9), { fascia: shops[2][0], sign: shopSigns[2], awning: '#2e6a4a', render: '#e9e2d0' }),
    enl_shop3: (b) => londonShop(b, kit.rng(10), { fascia: shops[3][0], sign: shopSigns[3], brick: '#8a6a4a' }),
    enl_shop4: (b) => londonShop(b, kit.rng(11), { fascia: shops[4][0], sign: shopSigns[4], awning: '#24406a' }),
    enl_shop5: (b) => londonShop(b, kit.rng(12), { fascia: shops[5][0], sign: shopSigns[5], awning: '#7a3a6a', render: '#d8c4c0' }),
    enl_shop6: (b) => londonShop(b, kit.rng(16), { fascia: shops[1][0], sign: shopSigns[1], brick: LDN.red, floors: 3, attic: 'gable' }),
    enl_shop7: (b) => londonShop(b, kit.rng(17), { fascia: shops[0][0], sign: shopSigns[0], render: '#ece7da', floors: 3, attic: 'mansard' }),
    enl_shop8: (b) => londonShop(b, kit.rng(18), { fascia: shops[3][0], sign: shopSigns[3], brick: '#c0a878', floors: 4 }),
    enl_warehouse2: (b) => warehouse(b, kit.rng(19), { floors: 4, brick: '#c2a874', frame: 'paint#e8e4da', door: '#6a1f22' }),
    enl_ministry: (b) => ministry(b, kit.rng(13)),
    enl_ministry2: (b) => ministry(b, kit.rng(26), { temple: true }),
    enl_warehouse0: (b) => warehouse(b, kit.rng(14), {}),
    enl_warehouse1: (b) => warehouse(b, kit.rng(15), { floors: 4, brick: '#b08a5a' }),
    enl_rail: (b) => ironRail(b, 8),
    enl_lamp: (b) => lamp(b, 'london'),
    enl_bench: (b) => bench(b),
  });

  const make = async (table) => makeParts(kit, parts, table);
  await make({
    enl_bus: (b) => redBus(b),
    enl_cab: (b) => blackCab(b),
    enl_phone: (b) => phoneBox(b, phoneSign),
    enl_pillar: (b) => pillarBox(b),
    enl_belisha: (b) => belisha(b),
    enl_bigben: (b) => elizabethTower(b, clockFace),
    enl_palace: (b) => palaceBay(b),
    enl_victoria: (b) => victoriaTower(b),
    enl_stpaul: (b) => stPaul(b),
    enl_tbtower: (b) => bridgeTower(b),
    enl_tbabut: (b) => abutmentTower(b),
    enl_pub: (b) => londonPub(b, kit.rng(20), pubSign, pubHang),
    enl_theatre: (b) => theatre(b, kit.rng(21), theatreTitle, vertical),
  });
  await make({
    enl_nelson: (b) => nelson(b),
    enl_fountain: (b) => fountain(b),
    enl_guard: (b) => horseGuard(b, kit.rng(22)),
    enl_guard2: (b) => horseGuard(b, kit.rng(23), { coat: '#14213f', plume: '#9a0f18' }),
    enl_sentry: (b) => sentryBox(b),
    enl_bollard: (b) => { b.lathe(0, -0.1, 0, [[0.13, 0], [0.11, 0.2], [0.09, 0.85], [0.12, 0.95], [0.08, 1.05], [0.01, 1.1]], `metal${LDN.iron}`, { seg: 8 }); },
    enl_statue: (b) => statue(b, kit.rng(24)),
    enl_abbey: (b) => abbey(b),
    enl_stmargaret: (b) => stMargaret(b),
    enl_portcullis: (b) => portcullis(b),
    enl_block0: (b) => farBlock(b, kit.rng(91), { wall: 'stone#c9c0ac' }),
    enl_block1: (b) => farBlock(b, kit.rng(92), { w: 20, floors: 4, wall: 'brick#a5785a' }),
    enl_pigeons: { fn: (b) => pigeons(b, kit.rng(25), 30, 4), detail: true },
    enl_launch: (b) => launch(b),
    enl_tube: (b) => tubeEntrance(b, tubeSign),
    enl_sturgeon: (b) => sturgeonLamp(b),
  });

  // London street names sit low, on short black posts by the railings
  const nameplate = (f, s, side, sign) => f.build((b) => {
    const w = sign.w * 0.62;
    for (const x of [-w / 2 + 0.12, w / 2 - 0.12]) b.cyl(x, 0, 0, 0.03, 0.03, 0.95, `metal${LDN.iron}`, { seg: 6 });
    b.sign(sign, 0, 1.08, 0.02, { back: true, edge: `metal${LDN.iron}`, width: w });
  }, s, side * (f.half + 1.0), { face: 'driver', y: f.roadY(s) + 0.1 });

  // the two ranks of buildings along the streets
  const row = (f, s, side, list, width, d0, extra) => {
    // walk the list in strides so that neighbours are never the same house
    const n = list.length, i = (((Math.floor(s / width) * 5 + (side > 0 ? 3 : 0) + (hash(s * 7.7) > 0.8 ? 1 : 0)) % n) + n) % n;
    const name = list[i], d = side * d0;
    if (!f.free(s, d, width / 2 - 0.3)) return;
    f.put(name, s, d, { face: 'road', y: f.roadY(s) - 0.02, scale: [width / (extra || width), 0.95 + hash(s * 1.3 + side) * 0.11, 1] });
    f.reserve(s - width / 2, s + width / 2, d - 5, d + 5);
  };

  const populate = (f) => {
    const h = f.half;
    // double yellow lines at both kerbs
    f.build((b) => {
      for (let s = f.s0; s < f.s0 + f.length - 0.1; s += 4) {
        for (const k of [-1, 1]) for (const off of [0.22, 0.4]) {
          const P = (q, d) => V(f.roadX(q) - f.roadX(f.s0) + d, f.roadY(q) - f.roadY(f.s0) + 0.008, -(q - f.s0));
          const d = k * (h - off);
          b.quad(P(s, d - 0.055), P(s, d + 0.055), P(s + 4, d + 0.055), P(s + 4, d - 0.055), 'paint#d8a91c');
        }
      }
    }, f.s0, 0, { y: f.roadY(f.s0) }).position.x = f.roadX(f.s0);
    for (let s = f.s0; s < f.s0 + f.length; s += 1) {
      const seg = f.segmentAt(s), id = seg.id, pave = h + seg.pavement;
      if (id === 'notting') {
        if (s % 7 === 3) for (const side of [-1, 1]) row(f, s, side, ['enl_pastel0', 'enl_pastel1', 'enl_terrace', 'enl_pastel2', 'enl_pastel3', 'enl_pastel0', 'enl_terrace2', 'enl_pastel1'], 6.4, pave + 5.6, 6.4);
      } else if (id === 'westend') {
        if (s % 8 === 4) for (const side of [-1, 1]) row(f, s, side, ['enl_shop0', 'enl_shop6', 'enl_shop2', 'enl_shop7', 'enl_shop4', 'enl_shop8', 'enl_shop1', 'enl_shop5', 'enl_shop3'], 7.6, pave + 4.7, 7);
        if (s % 40 === 20) for (const side of [-1, 1]) f.put('enl_lamp', s, side * (h + 0.6), { y: f.roadY(s) + 0.08 });
      } else if (id === 'whitehall') {
        if (s % 19 === 8) for (const side of [-1, 1]) f.free(s, side * (pave + 7.5), 8) && row(f, s, side, [Math.floor(s / 19) % 3 === (side > 0 ? 1 : 0) ? 'enl_ministry2' : 'enl_ministry'], 18, pave + 7.5, 17);
        if (s % 36 === 18) for (const side of [-1, 1]) f.put('enl_lamp', s, side * (h + 0.6), { y: f.roadY(s) + 0.08 });
      } else if (id === 'parliament') {
        // Parliament Square: the last of the Whitehall fronts, then the square's lawn on the left and the
        // city closing it behind; open ground on the right so that the tower is seen
        if (s % 19 === 8 && s < 2975) row(f, s, -1, ['enl_ministry'], 18, pave + 7.5, 17);
        // (nothing stands behind the landmarks of the square, or past the last dry ground by the river)
        if (s % 27 === 13 && s < LDN_BRIDGE_A - 35) for (const [d, k] of [[135, 0], [178, 1], [232, 0]]) {
          f.put(`enl_block${(Math.floor(s / 27) + k) % 2}`, s + k * 8, -(d + f.rnd() * 9), { face: 'road', y: f.roadY(s) - 0.4, scale: [1.06, 0.85 + f.rnd() * 0.45 + d / 900, 1] });
        }
        if (s % 27 === 13 && s < 3110) for (const [d, k] of [[128, 1], [190, 0]]) f.put(`enl_block${(Math.floor(s / 27) + k) % 2}`, s + k * 9, d + f.rnd() * 14, { face: 'road', y: f.roadY(s) - 0.4, scale: [1.06, 0.9 + f.rnd() * 0.4, 1] });
        if (s % 36 === 18) for (const side of [-1, 1]) f.put('enl_lamp', s, side * (h + 0.6), { y: f.roadY(s) + 0.08 });
        if (s % 3 === 0) f.put('enl_bollard', s, pave - 0.35, { y: f.roadY(s) + 0.1 });
      } else if (id === 'trafalgar') {
        if (s % 3 === 0) for (const side of [-1, 1]) f.put('enl_bollard', s, side * (h + 0.55), { y: f.roadY(s) + 0.1 });
        if (s % 19 === 9 && s > 2000) row(f, s, -1, ['enl_shop1', 'enl_ministry'], 13, pave + 13, 12);
        // the grand Portland stone fronts that close the square on both sides
        if (s % 19 === 4) for (const side of [-1, 1]) row(f, s, side, ['enl_ministry'], 18, h + 64, 17);
        if (s % 32 === 16) for (const side of [-1, 1]) f.put('enl_lamp', s, side * (h + 0.6), { y: f.roadY(s) + 0.08 });
      } else if (seg.bridge) {
        if (s % 22 === 11) for (const side of [-1, 1]) f.put('enl_lamp', s, side * (h + seg.pavement - 0.2), { y: f.roadY(s) + 0.05 });
      } else if (id === 'southbank') {
        if (s % 17 === 6) f.put('enl_sturgeon', s, -(h + seg.pavement - 0.3), { y: f.roadY(s) + 0.08 });
        if (s % 6 === 0) f.put('enl_rail', s, -(h + seg.pavement + 0.55), { rot: f.heading(s) + PI / 2, y: f.roadY(s) - 0.05 });
        if (s % 9 === 4) row(f, s, 1, ['enl_warehouse1', 'enl_shop6', 'enl_warehouse2', 'enl_shop0', 'enl_warehouse0', 'enl_shop8', 'enl_shop3'], 8.4, pave + 7, 8);
        if (s % 26 === 13) for (let k = 0; k < 4; k++) f.put(at(f.rnd, ['enl_warehouse0', 'enl_warehouse1', 'enl_terrace2', 'enl_terrace']), s + k * 6, -(240 + f.rnd() * 30), { face: 'road', y: f.level + 1.2, scale: 1.2 + f.rnd() * 0.7 });
      } else if (id === 'shad') {
        if (s % 11 === 5) for (const side of [-1, 1]) row(f, s, side, ['enl_warehouse0', 'enl_warehouse2', 'enl_warehouse1'], 11, pave + 4.9, 11);
        if (s % 34 === 17) f.build((b) => shadBridge(b, (pave + 0.1) * 2), s, 0, { y: f.roadY(s) + (s % 68 === 17 ? 8.6 : 11.8), face: 'driver' });
      }
    }
  };

  const events = {
    market(f) {
      const cloths = [['#b3232c', '#f0ebe0'], ['#24508a', '#f0ebe0'], ['#2f6a44', '#f0ebe0'], ['#e0a21c', '#7a2a2a']];
      for (let k = 0; k < 6; k++) {
        f.build((b) => {
          stall(b, cloths[k % 4], (q) => {
            for (let i = 0; i < 26; i++) {
              const x = -1.05 + (i % 9) * 0.25 + f.rnd() * 0.05, z = -0.35 + (i / 9 | 0) * 0.3;
              if (k % 2) blob(q, x, 0.92, z, 0.08, 0.08, 0.08, `paint${at(f.rnd, ['#d8391c', '#f0a018', '#7aa028', '#c8c020', '#6a2a6a'])}`, { small: true });
              else if (f.rnd() < 0.5) q.cyl(x, 0.84, z, 0.05, 0.07, 0.2 + f.rnd() * 0.12, `metal${at(f.rnd, ['#c9a227', '#c8ccd2', '#a8603a'])}`, { seg: 7 });
              else q.box(x - 0.1, 0.84, z - 0.08, x + 0.1, 0.9 + f.rnd() * 0.1, z + 0.08, `fabric${at(f.rnd, ['#6a2a22', '#2a3a5a', '#2f4a32', '#b9a278'])}`);
            }
          });
          if (k === 2) b.sign(stallSign, 0, 2.3, 0.8, { back: true });
        }, f.at + k * 3.3, f.half + 2.3, { face: 'road', y: f.roadY(f.at + k * 3.3) + 0.1 });
      }
      nameplate(f, f.at - 7, -1, streets.porto);
    },
    antiques(f) {
      // Portobello antique stalls: trunks, a gramophone, silver and a rail of old coats
      for (let k = 0; k < 3; k++) {
        const q = f.at + k * 3.4;
        f.build((b) => {
          if (k === 1) {
            for (const x of [-1.2, 1.2]) b.cyl(x, 0, 0, 0.03, 0.03, 1.75, `metal${LDN.iron}`, { seg: 6 });
            b.beam(V(-1.2, 1.75, 0), V(1.2, 1.75, 0), 0.04, `metal${LDN.iron}`);
            for (let i = 0; i < 15; i++) {
              const x = -1.05 + i * 0.15, c = `fabric${at(f.rnd, ['#5a2a22', '#22344e', '#394a30', '#9a8660', '#4a3a55', '#b8b0a0', '#1e1e22'])}`;
              b.quad(V(x, 0.6 + f.rnd() * 0.2, 0.24), V(x + 0.05, 0.6, -0.24), V(x + 0.05, 1.66, -0.22), V(x, 1.66, 0.22), c, { double: true });
              b.beam(V(x + 0.02, 1.68, 0), V(x + 0.02, 1.76, 0), 0.02, 'metal#c8ccd2');
            }
            return;
          }
          b.box(-1.15, 0.72, -0.45, 1.15, 0.8, 0.45, 'wood#6a4a2c', { bottom: true });
          for (const x of [-1.05, 1.05]) for (const z of [-0.36, 0.36]) b.box(x - 0.04, 0, z - 0.04, x + 0.04, 0.72, z + 0.04, 'wood#4a3220');
          for (let i = 0; i < 16; i++) {
            const x = -0.95 + (i % 8) * 0.27, z = -0.2 + (i > 7 ? 0.36 : 0) + f.rnd() * 0.05;
            if (f.rnd() < 0.5) b.lathe(x, 0.8, z, [[0.05, 0], [0.03, 0.05], [0.07, 0.13], [0.05, 0.2], [0.065, 0.23]], { l: 'metal', c: at(f.rnd, ['#d4d8de', '#c9a227', '#a8603a']), rough: 0.25, metal: 0.9 }, { seg: 9 });
            else b.box(x - 0.1, 0.8, z - 0.08, x + 0.1, 0.85 + f.rnd() * 0.12, z + 0.08, `wood${at(f.rnd, ['#5a2a1a', '#7a5a36', '#2a1c14'])}`);
          }
          if (k === 0) {
            // a horn gramophone and a stack of leather trunks beside the table
            b.box(-0.2, 0.8, -0.2, 0.2, 1.0, 0.2, 'wood#4a2a16');
            b.mesh(new THREE.CylinderGeometry(0.34, 0.03, 0.55, 16, 1, true), { l: 'metal', c: '#c9a23a', rough: 0.3, metal: 0.95 }, mtx(0.12, 1.32, 0.05, { rz: -0.7, rx: 0.3 }));
          }
          for (let t = 0; t < 3; t++) b.box(1.35 - t * 0.02, t * 0.24, -0.25 + t * 0.03, 2.15 - t * 0.06, t * 0.24 + 0.22, 0.25, `wood${['#5a3420', '#7a4a28', '#4a3a2a'][t]}`);
          for (let t = 0; t < 3; t++) for (const x of [1.5, 1.95]) b.box(x - 0.025, t * 0.24, -0.27 + t * 0.03, x + 0.025, t * 0.24 + 0.23, 0.27, 'metal#b89440');
        }, q, f.half + 2.5, { face: 'road', y: f.roadY(q) + 0.1 });
      }
    },
    phonebox(f) {
      const s = f.at, d = -(f.half + 1.0), y = f.roadY(s) + 0.1;
      f.put('enl_phone', s, d, { face: 'road', y });
      f.put('enl_phone', s + 1.3, d, { face: 'road', y });
      f.put('enl_pillar', s - 3, -(f.half + 0.8), { face: 'road', y });
      f.put('enl_pillar', s + 36, f.half + 0.8, { face: 'road', y: f.roadY(s + 36) + 0.1 });
    },
    florist(f) {
      for (let k = 0; k < 3; k++) {
        const s = f.at + k * 3.2;
        f.build((b) => {
          for (let t = 0; t < 3; t++) {
            b.box(-1.4, t * 0.34, -t * 0.34 - 0.2, 1.4, t * 0.34 + 0.34, -t * 0.34 + 0.14, 'wood#6a4c30');
            for (let i = 0; i < 6; i++) {
              const x = -1.18 + i * 0.47;
              b.cyl(x, t * 0.34 + 0.34, -t * 0.34 - 0.03, 0.12, 0.15, 0.28, 'metal#8a9298', { seg: 8, cap: false });
              leafCloud(b, f.rnd, x, t * 0.34 + 0.76, -t * 0.34 - 0.03, 0.19, 0.17, 0.19, 30, ['leaf#3f6b24', `paint${at(f.rnd, ['#d8202e', '#f4a0c0', '#ffd83a', '#f4f0e6', '#7a5ad0', '#ff7a2a'])}`, `paint${at(f.rnd, ['#d8202e', '#f4a0c0', '#ffd83a', '#f4f0e6', '#7a5ad0'])}`], 0.085);
            }
          }
        }, s, f.half + 2.9, { face: 'road', y: f.roadY(s) + 0.1 });
      }
    },
    square(f) {
      // a garden square behind railings on the left
      for (let s = f.at - 20; s <= f.at + 28; s += 8) f.put('enl_rail', s, -(f.half + 4), { rot: f.heading(s) + PI / 2, y: f.roadY(s) + 0.05 });
      for (let i = 0; i < 5; i++) {
        const s = f.at - 14 + i * 9;
        f.put('enl_bench', s, -(f.half + 5.5), { face: 'road', y: f.roadY(s) - 0.05 });
      }
      f.build((b) => { for (let i = 0; i < 14; i++) b.at((f.rnd() - 0.5) * 24, 0, (f.rnd() - 0.5) * 9, 0, () => shrub(b, f.rnd, { r: 0.9, h: 1, n: 90, blooms: i % 3 ? null : ['paint#f0e0ea', 'paint#d8569a'] })); }, f.at, -(f.half + 8), { y: f.roadY(f.at) - 0.1, rot: PI / 2 });
    },
    busstop(f) {
      const s = f.at, y = f.roadY(s) + 0.1;
      f.build((b) => {
        for (const x of [-1.7, 1.7]) b.beam(V(x, 0, -0.5), V(x, 2.4, -0.5), 0.09, `metal${LDN.iron}`);
        b.box(-1.9, 2.4, -0.8, 1.9, 2.52, 0.55, 'paint#22262a');
        b.quad(V(-1.7, 0.3, -0.52), V(1.7, 0.3, -0.52), V(1.7, 2.3, -0.52), V(-1.7, 2.3, -0.52), { l: 'glass', c: '#b8c8d0', glow: 0.15 }, { double: true });
        b.cyl(2.5, 0, 0.3, 0.05, 0.05, 2.9, `metal${LDN.iron}`, { seg: 7 });
        b.box(2.25, 2.55, 0.27, 2.75, 3.05, 0.33, 'paint#b3101c');
      }, s, -(f.half + 2.2), { face: 'road', y });
      // the bus stands in a lay-by cut into the pavement, clear of the lane
      f.build((b) => {
        const P = (q, d, h = 0.125) => V(f.roadX(s + q) - f.roadX(s) + d, f.roadY(s + q) - f.roadY(s) + h, -q);
        for (let q = 0; q < 18; q += 3) {
          const edge = (z) => -(f.half + 2.75 * Math.min(1, Math.min(z, 18 - z) / 2.5 + 0.05));
          b.quad(P(q, edge(q)), P(q, -f.half + 0.05), P(q + 3, -f.half + 0.05), P(q + 3, edge(q + 3)), 'paving#4a4c50');
          b.quad(P(q, -f.half - 0.05, 0.132), P(q, -f.half + 0.07, 0.132), P(q + 1.8, -f.half + 0.07, 0.132), P(q + 1.8, -f.half - 0.05, 0.132), 'paint#e8e4da');
          b.quad(P(q, edge(q) - 0.14, 0.14), P(q, edge(q), 0.14), P(q + 3, edge(q + 3), 0.14), P(q + 3, edge(q + 3) - 0.14, 0.14), 'stone#b8b2a4');
        }
      }, s, 0, { y: f.roadY(s) }).position.x = f.roadX(s);
      const bus = f.add(vehicleObject('decker', { country: 'gb', left: true, paint: '#ad131b', paint2: '#e6dcb8', metal: 0.12 }), s + 9.5, -(f.half + 1.35), { y: f.roadY(s + 9.5) + 0.12 });
      bus.rotation.y = f.heading(s + 9.5) + PI;
    },
    pub(f) {
      const s = f.at + 6;
      f.put('enl_pub', s, f.half + f.route.segmentAt(s).pavement + 4.7, { face: 'road', y: f.roadY(s) - 0.02 });
      f.build((b) => { for (const x of [-2.2, 2.2]) barrel(b, x, 0, 0, 0.36, 1.05); }, s, f.half + 2.9, { face: 'road', y: f.roadY(s) + 0.1 });
    },
    theatre(f) {
      f.put('enl_theatre', f.at + 10, f.half + f.route.segmentAt(f.at).pavement + 5.2, { face: 'road', y: f.roadY(f.at) - 0.02 });
      nameplate(f, f.at - 8, -1, streets.shaft);
    },
    tube(f) {
      f.put('enl_tube', f.at, -(f.half + 2.4), { face: 'driver', y: f.roadY(f.at) + 0.05 });
    },
    cafe(f) {
      for (let k = 0; k < 4; k++) {
        const s = f.at + k * 2.6, y = f.roadY(s) + 0.1;
        f.build((b) => {
          b.cyl(0, 0.7, 0, 0.36, 0.36, 0.04, 'metal#c8ccd2', { seg: 12 }).cyl(0, 0, 0, 0.03, 0.03, 0.7, `metal${LDN.iron}`, { seg: 6 });
          b.cyl(0.1, 0.74, 0.05, 0.04, 0.035, 0.1, 'paint#f4f2ec', { seg: 8 });
          for (const [x, ry] of [[-0.66, PI / 2], [0.66, -PI / 2]]) b.at(x, 0, 0, ry, () => {
            for (const px of [-0.19, 0.19]) for (const pz of [-0.19, 0.19]) b.beam(V(px, 0, pz), V(px, 0.45, pz), 0.03, `metal${LDN.iron}`);
            b.box(-0.21, 0.45, -0.21, 0.21, 0.48, 0.21, 'wood#8a6a44');
            for (const px of [-0.19, 0.19]) b.beam(V(px, 0.45, -0.19), V(px, 0.92, -0.24), 0.03, `metal${LDN.iron}`);
            b.box(-0.21, 0.72, -0.25, 0.21, 0.9, -0.22, 'wood#8a6a44');
          });
          if (k % 2 === 0) {
            b.cyl(0.0, 0.74, -0.2, 0.025, 0.02, 1.6, 'wood#6a5036', { seg: 6 });
            b.lathe(0, 2.1, -0.2, [[1.15, 0], [0.7, 0.22], [0.02, 0.36]], `fabric${k ? '#2e5a46' : '#8a2a30'}`, { seg: 8, flat: true });
            b.lathe(0, 2.1, -0.2, [[0.02, 0.3], [1.15, -0.005]], 'fabric#cfc8b8', { seg: 8, flat: true });
          }
        }, s, f.half + 2.5, { face: 'road', y });
      }
    },
    zebra(f) {
      const s = f.at, y = f.roadY(s) + 0.012;
      f.build((b) => {
        for (let x = -f.half + 0.25; x < f.half - 0.2; x += 0.95) b.quad(V(x, 0, 1.6), V(x + 0.5, 0, 1.6), V(x + 0.5, 0, -1.6), V(x, 0, -1.6), 'paint#e9e6de');
      }, s, 0, { y, face: 'driver' });
      for (const k of [-1, 1]) {
        for (const ds of [-2.2, 2.2]) f.put('enl_belisha', s + ds, k * (f.half + 0.45), { y: f.roadY(s) + 0.1 });
      }
    },
    nelson(f) {
      const s = f.at + 45, y = f.roadY(s) + 0.1;
      f.put('enl_nelson', s, f.half + 17, { face: 'road', y });
      for (const ds of [-52, 36]) f.put('enl_statue', s + ds, f.half + 17, { face: 'road', y });
      f.put('enl_pigeons', s - 22, f.half + 8, { y });
      f.put('enl_pigeons', s + 14, f.half + 8, { y });
      nameplate(f, f.at - 46, 1, streets.traf);
      f.reserve(s - 60, s + 44, f.half + 2, f.half + 40);
    },
    fountains(f) {
      const s = f.at, y = f.roadY(s) + 0.1;
      const water = kit.water('#3f6f78');
      const updates = [];
      for (const ds of [0, 24]) {
        const d = f.half + 15;
        f.put('enl_fountain', s + ds, d, { y });
        const pool = f.own(new THREE.CircleGeometry(5.0, 28).rotateX(-PI / 2));
        f.add(new THREE.Mesh(pool, water), s + ds, d, { y: y + 0.42 });
        updates.push(fx.puffs(f, s + ds, d, y + 3.1, { n: 12, rise: 3.4, size: 0.9, speed: 0.55, spread: 0.4, opacity: 0.65, colour: '#ffffff' }));
        for (let k = 0; k < 8; k++) {
          const a = (k / 8) * TAU;
          updates.push(fx.puffs(f, s + ds + Math.cos(a) * 3.4, d + Math.sin(a) * 3.4, y + 0.5, { n: 4, rise: 1.3, size: 0.5, speed: 0.8, spread: 0.1, opacity: 0.6, colour: '#ffffff' }));
        }
      }
      f.put('enl_pigeons', s + 12, f.half + 7, { y });
      return { update: ({ t }) => updates.forEach((u) => u(t)) };
    },
    gallery(f) {
      // the long classical front with its pillared porch, closing the north side of the square
      const s = f.at, y = f.roadY(s) - 0.05;
      f.build((b) => {
        const stone = 'stone#ded8c6';
        b.box(-42, -2, -9, 42, 2.6, 0, 'stone#bbb4a2');
        for (let i = 0; i < 6; i++) b.box(-11, i * 0.42 - 0.4, 3.6 - i * 0.6, 11, i * 0.42 + 0.02, 4.2 - i * 0.6, stone);
        b.facade({ x0: -42, x1: -10, y0: 2.6, z: 0, floors: 1, fh: 9, bays: 8, wall: stone, win: 'archwindow', ww: 0.46, wh: 0.66, frame: 'stone#efeadc', cornice: false });
        b.facade({ x0: 10, x1: 42, y0: 2.6, z: 0, floors: 1, fh: 9, bays: 8, wall: stone, win: 'archwindow', ww: 0.46, wh: 0.66, frame: 'stone#efeadc', cornice: false });
        b.facade({ x0: -10, x1: 10, y0: 2.6, z: -1.6, floors: 1, fh: 9, bays: 5, wall: stone, win: 'archwindow', door: [1, 2, 3], doorFill: 'door#3a2a1c', cornice: false });
        for (let x = -41; x <= -11; x += 4) b.box(x - 0.3, 2.6, -0.02, x + 0.3, 11.6, 0.35, stone).box(-x - 0.3, 2.6, -0.02, -x + 0.3, 11.6, 0.35, stone);
        for (let i = 0; i < 8; i++) {
          const x = -9.1 + i * 2.6;
          column(b, x, 2.6, 2.4, 8.4, 0.55, stone, 20);
          b.box(x - 0.75, 10.95, 1.65, x + 0.75, 11.45, 3.15, stone);
        }
        b.box(-10.6, 11.45, -2, 10.6, 12.6, 3.3, stone);
        extrude(b, [[-10.9, 12.6], [10.9, 12.6], [0, 16]], -1.5, 3.4, stone);
        b.box(-42.3, 11.6, -9.3, -10.3, 12.5, 0.55, stone).box(10.3, 11.6, -9.3, 42.3, 12.5, 0.55, stone);
        for (let x = -41.5; x < -10; x += 0.8) b.cyl(x, 12.5, 0.2, 0.14, 0.1, 0.9, stone, { seg: 6, cap: false }).cyl(-x, 12.5, 0.2, 0.14, 0.1, 0.9, stone, { seg: 6, cap: false });
        b.cyl(0, 12, -5, 4.4, 4.4, 5, stone, { seg: 20 });
        b.dome(0, 17, -5, 4.6, 'metal#7a8a86', { h: 5.2, seg: 22, steps: 6 });
        b.cyl(0, 22, -5, 0.9, 0.7, 2, stone, { seg: 10 });
        b.quad(V(42, 2.6, -9), V(-42, 2.6, -9), V(-42, 11.6, -9), V(42, 11.6, -9), stone);
        for (const k of [-1, 1]) b.quad(V(k * 42, 2.6, k * 0), V(k * 42, 2.6, -9 * (k > 0 ? 1 : 0)), V(k * 42, 11.6, -9 * (k > 0 ? 1 : 0)), V(k * 42, 11.6, 0), stone);
      }, s + 26, f.half + 41, { face: 'road', y });
      f.reserve(s - 20, s + 72, f.half + 20, f.half + 60);
    },
    whitehall(f) {
      nameplate(f, f.at, -1, streets.hall);
      for (let i = 0; i < 5; i++) f.put('enl_statue', f.at + 14 + i * 13, -(f.half + 2.6), { face: 'road', y: f.roadY(f.at) - 0.6, scale: 0.75 });
    },
    horseguards(f) {
      // the mounted sentries in their stone boxes at the gate, the Horse Guards behind the forecourt
      const s = f.at + 24, y = f.roadY(s) + 0.08, line = -(f.half + 5.2);
      f.build((b) => horseGuardsHouse(b, hgClock), s, -(f.half + 27), { face: 'road', y });
      for (const [ds, part] of [[-9, 'enl_guard'], [9, 'enl_guard2']]) {
        f.put('enl_sentry', s + ds, line, { face: 'road', y });
        f.put(part, s + ds, line + 0.15, { face: 'road', y: y + 0.05 });
      }
      for (const ds of [-25, -17, 17, 25]) f.put('enl_rail', s + ds, line, { rot: f.heading(s + ds) + PI / 2, y: y - 0.02 });
      f.build((b) => {
        for (const x of [-4.2, -2.6, 2.6, 4.2]) {
          b.box(x - 0.32, -0.3, -0.32, x + 0.32, 2.3, 0.32, 'stone#cfc8b6').box(x - 0.42, 2.3, -0.42, x + 0.42, 2.5, 0.42, 'stone#e2dccd');
          blob(b, x, 2.75, 0, 0.2, 0.26, 0.2, 'stone#e2dccd', { small: true });
        }
      }, s, line, { face: 'road', y });
      nameplate(f, s - 30, -1, streets.hg);
    },
    flags(f) {
      // union flags on poles along both pavements
      for (let i = 0; i < 6; i++) {
        const s = f.at + i * 14;
        for (const k of [-1, 1]) f.build((b) => flagPole(b, 0, 0, 7.5, FLAGS.uk, { w: 2.1 }), s, k * (f.half + 0.9), { y: f.roadY(s) + 0.05, rot: f.rnd() * 0.4 });
      }
    },
    statues(f) {
      // Parliament Square: statues round a lawn with its paths, St Margaret's and the Abbey beyond it,
      // and Portcullis House on the corner where Bridge Street runs down to the river
      const y = f.roadY(f.at) - 0.1;
      for (let i = 0; i < 3; i++) f.put('enl_statue', f.at + 60 + i * 12, -(f.half + 9), { face: 'road', y });
      for (const [ds, d] of [[16, 9], [52, 43], [106, 43], [138, 12]]) f.put('enl_statue', f.at + ds, -(f.half + d), { face: 'road', y });
      f.build((b) => {
        // (flat flags just proud of the grass: three across the lawn and one round it)
        const P = (s, d) => V(f.roadX(s) - f.roadX(f.at) + d, f.roadY(s) - f.roadY(f.at) - 0.02, -(s - f.at));
        const flags = (a, c, wide) => {
          const n = Math.ceil(a.distanceTo(c) / 6), side = V(c.z - a.z, 0, a.x - c.x).normalize().multiplyScalar(wide / 2);
          for (let i = 0; i < n; i++) {
            const p = a.clone().lerp(c, i / n), q = a.clone().lerp(c, (i + 1) / n);
            b.quad(p.clone().add(side), p.clone().sub(side), q.clone().sub(side), q.clone().add(side), 'paving#b9b1a0', { double: true });
          }
        };
        for (const [s0, d0, s1, d1] of [[-4, -12, 152, -44], [-4, -44, 152, -12], [74, -10, 74, -48], [-4, -48, 156, -48], [-4, -11, 156, -11]]) flags(P(f.at + s0, d0), P(f.at + s1, d1), 2.6);
      }, f.at, 0, { y: f.roadY(f.at) }).position.x = f.roadX(f.at);
      for (let ds = -2; ds <= 154; ds += 4) f.put('enl_bollard', f.at + ds, -(f.half + 4.9), { y: f.roadY(f.at + ds) - 0.02 });
      f.put('enl_stmargaret', f.at + 38, -(f.half + 66), { face: 'road', y });
      f.put('enl_abbey', f.at + 94, -(f.half + 108), { face: 'road', y });
      f.put('enl_portcullis', LDN_BRIDGE_A - 52, -(f.half + 22), { face: 'road', y: f.roadY(LDN_BRIDGE_A - 52) - 0.2 });
      // Victoria Embankment running off beside the river, with its sturgeon lamps
      for (let d = 40; d <= 216; d += 8) {
        const s = LDN_BRIDGE_A - 22;
        f.put('enl_rail', s, -(f.half + d), { rot: f.heading(s), y: f.groundY(s, -(f.half + d)) });
        if (d % 24 === 16) f.put('enl_sturgeon', s - 1.2, -(f.half + d), { y: f.groundY(s - 1.2, -(f.half + d)) });
      }
      f.reserve(f.at - 8, f.at + 158, -(f.half + 122), -(f.half + 5));
      f.reserve(LDN_BRIDGE_A - 80, LDN_BRIDGE_A - 24, -(f.half + 37), -(f.half + 7));
    },
    bigben(f) {
      // Elizabeth Tower at the corner of the bridge, the Palace running back along the road and river
      const base = ldnHeight(LDN_BRIDGE_A - 40) - 0.1, T0 = LDN_BRIDGE_A - 22, d0 = f.half + 15;
      f.put('enl_bigben', T0, d0, { face: 'road', y: base });
      for (let i = 0; i < 12; i++) f.put('enl_palace', T0 - 9.5 - i * 6, d0 + 3, { face: 'road', y: base });
      for (let i = 0; i < 36; i++) f.put('enl_palace', T0 + 5, d0 + 9.5 + i * 6, { face: 'along', y: base - 2.4 });
      f.put('enl_victoria', T0 - 16, d0 + 216, { face: 'road', y: base });
      for (let ds = -86; ds <= -2; ds += 8) f.put('enl_rail', T0 + ds, f.half + 5.6, { rot: f.heading(T0 + ds) + PI / 2, y: base + 0.12, scale: [1, 2.2, 1] });
      f.reserve(T0 - 90, T0 + 14, f.half + 8, f.half + 260);
      nameplate(f, T0 - 30, -1, streets.west);
      const glow = fx.glows(f, [[T0, d0 - 7, base + 56], [T0, d0, base + 78]], { colour: '#ffd9a0', size: 14 });
      return { setNight: glow };
    },
    riverboats(f) {
      const boats = [[0, -32, 0.2], [70, -90, 1], [40, 60, -0.3], [120, -55, 0.4]].map(([ds, d, v]) => ({ s: f.at + ds, d: f.params.side ? -Math.abs(d) - 14 : d, v }));
      const meshes = boats.map((o) => {
        const m = f.add(meshOf(parts.enl_launch), o.s, o.d, { y: f.level - 0.2 });
        m.rotation.y = f.heading(o.s) + PI / 2 + (o.v > 0 ? 0 : PI) + (o.d > 0 ? 0 : 0);
        return m;
      });
      return {
        update: ({ t }) => meshes.forEach((m, i) => {
          m.position.z = -(boats[i].s - f.at) - ((t * boats[i].v * 2) % 60);
          m.position.y = f.level - 0.2 + 0.08 * Math.sin(t * 1.1 + i);
        }),
      };
    },
    eye(f) {
      const R0 = 58, s = f.at, d = -(f.half + 52), ground = f.level + 1.5, hubY = ground + R0 + 6;
      const white = { l: 'paint', c: '#e8ecf0', rough: 0.3 };
      const hub = f.pos(s, d, hubY);
      const wheel = new THREE.Group();
      wheel.position.copy(hub);
      const b = new kit.Builder();
      b.mesh(new THREE.TorusGeometry(R0, 0.55, 6, 96), white);
      b.mesh(new THREE.TorusGeometry(R0 - 3, 0.32, 5, 96), white);
      for (let i = 0; i < 64; i++) {
        const a = (i / 64) * TAU, c = Math.cos(a), n = Math.sin(a);
        b.beam(V(c * R0, n * R0, 0), V(Math.cos(a + TAU / 64) * (R0 - 3), Math.sin(a + TAU / 64) * (R0 - 3), 0), 0.24, white);
        if (i % 2 === 0) b.beam(V(c * 2.5, n * 2.5, i % 4 ? 2 : -2), V(c * (R0 - 3), n * (R0 - 3), 0), 0.1, 'metal#c8ccd2');
      }
      for (let i = 0; i < 32; i++) {
        const a = (i / 32) * TAU, x = Math.cos(a) * (R0 + 2), y = Math.sin(a) * (R0 + 2);
        blob(b, x, y, 0, 1.5, 1.3, 2.4, { l: 'glass', c: '#cfe4f4', glow: 0.55 });
        b.mesh(new THREE.TorusGeometry(1.5, 0.12, 5, 14), white, mtx(x, y, 0, { s: [1, 0.88, 1] }));
      }
      b.mesh(new THREE.CylinderGeometry(2.6, 2.6, 6, 16).rotateX(PI / 2), 'metal#b8bec6');
      const [g, m] = b.part(kit);
      f.own(g);
      const rim = new THREE.Mesh(g, m);
      rim.castShadow = true;
      wheel.add(rim);
      f.group.add(wheel);
      // the leaning A-frame and its stays
      f.build((q) => {
        const top = V(0, hubY - ground, 0);
        for (const x of [-20, 20]) limb(q, V(x, -3, -24), top.clone().add(V(x * 0.05, 0, -3)), 1.5, 1.0, white, 10);
        for (const x of [-9, 9]) q.beam(V(x, -1, -48), top.clone().add(V(0, 0, -5)), 0.3, 'metal#b8bec6');
        limb(q, top.clone().add(V(0, 0, -5)), top.clone().add(V(0, 0, 3)), 1.6, 1.6, white, 10);
        q.box(-14, -2, -10, 14, 0.6, 12, 'concrete#b8b2a8');
      }, s, d, { y: ground });
      f.reserve(s - 40, s + 40, -(f.half + 130), -(f.half + 20));
      return { update: ({ t }) => { wheel.rotation.z = t * 0.012; } };
    },
    buskers(f) {
      // the South Bank book market: long trestles of second-hand books under lamps
      for (let k = 0; k < 4; k++) {
        const q = f.at + k * 3.6;
        f.build((b) => {
          b.box(-1.6, 0.74, -0.42, 1.6, 0.8, 0.42, 'wood#6a5036', { bottom: true });
          for (const x of [-1.4, 1.4]) b.beam(V(x, 0, -0.35), V(x, 0.74, 0.35), 0.06, `metal${LDN.iron}`).beam(V(x, 0, 0.35), V(x, 0.74, -0.35), 0.06, `metal${LDN.iron}`);
          for (let r = 0; r < 3; r++) for (let x = -1.55; x < 1.48; x += 0.072) {
            const c = `paint${at(f.rnd, ['#7a2a22', '#1f3a5f', '#2f4a32', '#c9b27a', '#e8e2d0', '#4a3a55', '#a8602a', '#22262a'])}`;
            b.box(x, 0.8, -0.36 + r * 0.27, x + 0.06, 0.98 + f.rnd() * 0.07, -0.16 + r * 0.27, c);
          }
          for (const x of [-1.6, 1.6]) b.cyl(x, 0, -0.55, 0.03, 0.03, 2.2, `metal${LDN.iron}`, { seg: 6 });
          b.beam(V(-1.6, 2.2, -0.55), V(1.6, 2.2, -0.55), 0.04, `metal${LDN.iron}`);
          for (let i = 0; i < 7; i++) blob(b, -1.45 + i * 0.48, 2.12, -0.55, 0.045, 0.06, 0.045, { l: 'glass', c: '#ffe2a0', glow: 2.6 }, { small: true });
        }, q, -(f.half + 2.7), { face: 'road', y: f.roadY(q) + 0.1 });
      }
    },
    promenade(f) {
      for (let i = 0; i < 7; i++) {
        const s = f.at + i * 6, y = f.roadY(s) + 0.1;
        f.put('enl_bench', s, -(f.half + 3.6), { rot: f.heading(s) - PI / 2, y });
      }
      nameplate(f, f.at - 6, 1, streets.south);
    },
    stpaul(f) {
      f.put('enl_stpaul', f.at + 130, -(f.half + 278), { face: 'road', y: f.level + 1.5 });
      for (let i = 0; i < 12; i++) f.put(at(f.rnd, ['enl_warehouse0', 'enl_warehouse1', 'enl_terrace2', 'enl_shop2']), f.at + 40 + i * 17 + f.rnd() * 6, -(f.half + 255 + f.rnd() * 14), { face: 'road', y: f.level + 1.2, scale: 1.1 + f.rnd() * 0.5 });
      const glow = fx.glows(f, [[f.at + 130, -(f.half + 270), f.level + 62]], { colour: '#e8f0ff', size: 34 });
      return { setNight: glow };
    },
    towerbridge(f) {
      const A = LDN_TOWER, B = LDN_TOWER + LDN_SPAN, y = (s) => f.roadY(s);
      f.put('enl_tbtower', A, 0, { face: 'driver', y: y(A) });
      f.put('enl_tbtower', B, 0, { face: 'driver', y: y(B) });
      f.put('enl_tbabut', A - 82, 0, { face: 'driver', y: y(A - 82) });
      f.put('enl_tbabut', B + 82, 0, { face: 'driver', y: y(B + 82) });
      // the two high walkways and the blue suspension chains
      f.build((b) => {
        const blue = 'paint#5f8fb8', white = 'paint#e8ecf2';
        const P = (s, d, h) => V(f.roadX(s) - f.roadX(A) + d, y(s) - y(A) + h, -(s - A));
        for (const d of [-5.6, 5.6]) {
          for (let s = A + 6.5; s < B - 6.5; s += 4) {
            const e = Math.min(B - 6.5, s + 4);
            b.beam(P(s, d, 33), P(e, d, 33), 0.55, blue).beam(P(s, d, 37), P(e, d, 37), 0.55, blue);
            b.beam(P(s, d, 33), P(s, d, 37), 0.28, white).beam(P(s, d, 33), P(e, d, 37), 0.2, white).beam(P(s, d, 37), P(e, d, 33), 0.2, white);
          }
          b.quad(P(A + 6.5, d - 1.6, 33), P(A + 6.5, d + 1.6, 33), P(B - 6.5, d + 1.6, 33), P(B - 6.5, d - 1.6, 33), 'paint#44546a', { double: true });
          b.quad(P(B - 6.5, d - 1.7, 37.1), P(B - 6.5, d + 1.7, 37.1), P(A + 6.5, d + 1.7, 37.1), P(A + 6.5, d - 1.7, 37.1), white, { double: true });
        }
        for (const [s0, s1] of [[A - 6, A - 79], [B + 6, B + 79]]) {
          for (const d of [-8.4, 8.4]) {
            const chain = (u) => P(lerp(s0, s1, u), d, lerp(31, 12, u) - 13 * Math.sin(PI * u) * (1 - 0.35 * u));
            const lower = (u) => chain(u).add(V(0, -2.6 * Math.sin(PI * Math.min(1, u * 1.05)) - 0.5, 0));
            for (let i = 0; i < 16; i++) {
              const u = i / 16, v = (i + 1) / 16;
              b.beam(chain(u), chain(v), 0.5, blue).beam(lower(u), lower(v), 0.36, blue);
              b.beam(chain(u), lower(v), 0.18, white).beam(lower(u), chain(v), 0.18, white).beam(chain(v), lower(v), 0.2, white);
              const s = lerp(s0, s1, v);
              if (i < 15 && i % 2) b.beam(lower(v), P(s, d, 0.3), 0.16, white);
            }
          }
        }
        // river lamps along the deck
        for (let s = A - 76; s < B + 80; s += 9) for (const d of [-7.6, 7.6]) {
          b.beam(P(s, d, 0.1), P(s, d, 2.2), 0.1, blue);
          blob(b, P(s, d, 2.35).x, P(s, d, 2.35).y, P(s, d, 2.35).z, 0.16, 0.2, 0.16, { l: 'glass', c: '#fff0c8', glow: 2.6 }, { small: true });
        }
      }, A, 0, { y: y(A) }).position.x = f.roadX(A);
      const pts = [];
      for (const s of [A, B]) for (const d of [-9, 9]) pts.push([s, d, y(s) + 44], [s, d, y(s) + 16]);
      const glow = fx.glows(f, pts, { colour: '#bcd8ff', size: 9 });
      return { setNight: glow };
    },
    shadthames(f) {
      nameplate(f, f.at, -1, streets.shad);
      for (let i = 0; i < 6; i++) {
        const s = f.at + 6 + i * 8;
        f.build((b) => { for (let k = 0; k < 3; k++) barrel(b, -0.7 + k * 0.72, 0, (k % 2) * 0.3, 0.33, 0.95); crate(b, 1.6, 0, 0, 0.8); }, s, (i % 2 ? 1 : -1) * (f.half + 1.0), { face: 'road', y: f.roadY(s) + 0.1 });
      }
    },
  };

  return {
    parts, populate, events,
    backdrop(b) {
      // the distant city: mid-rise blocks, glass towers to the east and a tall spire of glass
      b.skyline({ seed: 7, count: 260, height: [14, 46], width: [16, 40], colours: ['#8d8478', '#a9a092', '#7a6a5a', '#b9b4aa', '#6f7680'], haze: 0.45, near: 900, depth: 700, spread: 3.1 });
      b.skyline({ seed: 9, count: 26, height: [60, 150], width: [20, 32], colours: ['#7f97ab', '#9ab0c0', '#6a7f92'], haze: 0.5, near: 1100, depth: 500, spread: 0.9 });
      const g = new THREE.ConeGeometry(36, 280, 4).translate(0, 140, 0);
      b.landmark(b.dress(g, new THREE.Color('#9fb6c8'), [0.18, 0.2, 0.26]), -38, 1500, 0.45, -4);
    },
    update({ t }) { fx.update(t); },
  };
}

const LONDON = {
  id: 'gb-london',
  country: 'Anh', name: 'London', flag: '🇬🇧', continent: 'europe', leftHand: true,
  blurb: 'Nhà phố Notting Hill, Big Ben bên sông Thames và Cầu Tháp',
  kind: ['city', 'river', 'bridge', 'landmark'],
  season: 'summer',
  road: {
    lanes: 2, laneWidth: 3.25, shoulder: 0.5, surface: 'asphalt', bend: 0.3, height: ldnHeight,
    markings: { centre: 'dashed-white', edge: 'none' },
  },
  water: { level: 0, color: '#54605a', mix: 0.55, waves: 0.3 },
  times: { sunset: 3, night: 3, day: 2, dawn: 2 },
  weather: { clear: 3, overcast: 4, rain: 3, storm: 0, snow: 0, fog: 1 },
  air: { tint: '#c4c8d2', mix: 0.14, near: 220, far: 1300 },
  life: [],
  traffic: {
    density: 0.75,
    mix: { hatch: 4, sedan: 2, suv: 1.5, van: 2, bicycle: 1.5 },
    local: [
      { id: 'redbus', part: 'enl_bus', kmh: 26, share: 0.6, lane: 'road', reason: 'Xe buýt hai tầng màu đỏ chạy khắp London' },
      { id: 'blackcab', part: 'enl_cab', kmh: 30, share: 1, lane: 'road', reason: 'Taxi đen là xe đặc trưng của London' },
    ],
  },
  people: { density: 0.8, dress: ['áo khoác mỏng', 'áo măng tô', 'quần jeans', 'đồ công sở', 'mũ lưỡi trai'], activities: ['đi bộ', 'chờ xe buýt', 'ngồi quán cà phê', 'xem nghệ sĩ đường phố', 'đi chợ Portobello'] },
  signs: { style: 'uk', name: 'LONDON', alt: 'City of Westminster', board: { bg: '#f4f2ea', fg: '#141414' } },
  authentic: {
    market: 'Chợ đồ cổ và rau quả trên Portobello Road, Notting Hill',
    antiques: 'Sạp đồ cổ (bạc, vali da, máy hát loa kèn) và giá áo cũ của chợ Portobello',
    phonebox: 'Bốt điện thoại đỏ và hộp thư đỏ kiểu Anh',
    florist: 'Sạp hoa vỉa hè quen thuộc ở London',
    square: 'Vườn quảng trường có hàng rào sắt đen của khu nhà Georgia',
    busstop: 'Trạm và xe buýt hai tầng đỏ',
    pub: 'Quán rượu (pub) truyền thống treo giỏ hoa',
    theatre: 'Nhà hát khu West End trên Shaftesbury Avenue, diễn kịch Shakespeare',
    tube: 'Lối xuống tàu điện ngầm (Underground), mạng tàu ngầm đầu tiên trên thế giới',
    cafe: 'Bàn cà phê vỉa hè',
    zebra: 'Vạch qua đường kẻ sọc với đèn Belisha màu hổ phách, chỉ có ở Anh và một số nước theo',
    nelson: 'Cột Nelson và bốn sư tử đồng ở Quảng trường Trafalgar',
    fountains: 'Đài phun nước Trafalgar và đàn bồ câu',
    gallery: 'Bảo tàng Quốc gia (National Gallery) phía bắc quảng trường',
    whitehall: 'Đại lộ Whitehall với các bộ ngành bằng đá Portland',
    horseguards: 'Kỵ binh cận vệ Hoàng gia gác ở Horse Guards trên Whitehall',
    flags: 'Cờ Liên hiệp Anh treo dọc đại lộ nghi lễ',
    statues: 'Quảng trường Quốc hội: thảm cỏ và tượng đài, nhà thờ St Margaret, Tu viện Westminster và toà Portcullis House',
    bigben: 'Tháp Elizabeth (Big Ben) và Cung điện Westminster bên đầu cầu',
    riverboats: 'Du thuyền ngắm cảnh trên sông Thames',
    eye: 'Vòng quay London Eye ở bờ Nam',
    buskers: 'Chợ sách cũ ngoài trời bên bờ Nam sông Thames (South Bank Book Market)',
    promenade: 'Đường dạo ven sông South Bank với đèn cá tầm',
    stpaul: 'Nhà thờ Thánh Paul nhìn từ bờ Nam sông Thames',
    towerbridge: 'Cầu Tháp (Tower Bridge), biểu tượng London',
    shadthames: 'Phố kho bến cũ Shad Thames với cầu sắt nối các toà nhà',
    birds: 'Mòng biển trên sông Thames',
    boats: 'Phà chở khách đi lại giữa các bến trên sông Thames',
  },
  route: {
    length: 5300, limit: 32,
    zones: [{ from: 0, limit: 32 }, { from: 3600, limit: 40 }, { from: 4900, limit: 32 }],
    blend: 70,
    segments: [
      { at: 0, id: 'notting', name: 'Notting Hill · Portobello Road', pavement: 3.2, terrain: sides(flat({ drop: 0.1, rough: 0.05 })), ground: { pave: ['paving', [0.82, 0.8, 0.78]], land: ['paving', [0.62, 0.6, 0.57]], verge: ['paving', [0.7, 0.68, 0.64]] }, plants: [{ kind: 'broad', every: 24, d: [5.4, 5.4], onPavement: true, side: 'left', h: [8, 10.5], jitter: 2 }, { kind: 'broad', every: 24, phase: 12, d: [5.4, 5.4], onPavement: true, side: 'right', h: [7.5, 10], jitter: 2 }, { kind: 'broad', per100: 3, d: [26, 60], h: [9, 14] }] },
      { at: 920, id: 'westend', name: 'West End · Shaftesbury Avenue', pavement: 3.2, terrain: sides(flat({ drop: 0.1, rough: 0.05 })), ground: { pave: ['paving', [0.84, 0.82, 0.8]], land: ['paving', [0.6, 0.58, 0.55]], verge: ['paving', [0.7, 0.68, 0.64]] }, plants: [] },
      { at: 1910, id: 'trafalgar', name: 'Quảng trường Trafalgar', pavement: 4, terrain: sides(flat({ drop: 0.05, rough: 0.02 })), ground: { pave: ['paving', [0.95, 0.92, 0.88]], land: ['paving', [0.88, 0.85, 0.8]], verge: ['paving', [0.9, 0.86, 0.82]] }, plants: [{ kind: 'broad', every: 11, d: [34, 36], side: 'left', h: [9, 12] }, { kind: 'broad', every: 13, d: [44, 50], side: 'right', h: [10, 13] }] },
      { at: 2480, id: 'whitehall', name: 'Whitehall', pavement: 3.4, terrain: sides(flat({ drop: 0.1, rough: 0.04 })), ground: { pave: ['paving', [0.86, 0.84, 0.8]], land: ['paving', [0.7, 0.68, 0.64]], verge: ['paving', [0.75, 0.73, 0.7]] }, plants: [{ kind: 'broad', every: 14, d: [5.6, 5.6], onPavement: true, h: [9, 12], jitter: 1.5 }, { kind: 'broad', per100: 4, d: [34, 80], h: [10, 14] }] },
      { at: 2860, id: 'parliament', name: 'Whitehall · Quảng trường Quốc hội', pavement: 3.4, terrain: sides(flat({ drop: 0.1, rough: 0.04 })), ground: { pave: ['paving', [0.86, 0.84, 0.8]], land: ['paving', [0.7, 0.68, 0.64]], verge: ['paving', [0.75, 0.73, 0.7]], at: (s, d) => ((d > 14 && d < 80) || (s > 2992 && s < 3170 && d < -9 && d > -53) || (s >= 3150 && s < 3236 && d < -42 && d > -130) ? ['meadow', [0.85, 1.15, 0.55]] : null) }, plants: [{ kind: 'broad', every: 14, d: [5.6, 5.6], onPavement: true, side: 'left', h: [9, 12], jitter: 1.5 }, { kind: 'broad', every: 17, d: [52, 56], side: 'left', h: [10, 13], jitter: 4 }, { kind: 'broad', per100: 5, d: [58, 120], side: 'left', h: [8, 12] }, { kind: 'broad', per100: 9, d: [36, 105], side: 'left', h: [9, 12] }, { kind: 'broad', per100: 5, d: [44, 120], side: 'right', h: [9, 13] }] },
      { at: LDN_BRIDGE_A, id: 'westminster', name: 'Cầu Westminster', pavement: 2.8, bridge: { rail: 'stone', color: '#5d7a54', pier: 46 }, terrain: sides((s, a, ry, level) => level - 4), ground: {}, plants: [] },
      {
        at: 3600, id: 'southbank', name: 'Bờ Nam sông Thames', pavement: 3.6,
        terrain: sides((s, a, ry, level) => (a < 13 ? ry - 0.25 : a < 220 ? level - 4 : level + 1.2), flat({ drop: 0.1, rough: 0.05 })),
        ground: { pave: ['paving', [0.92, 0.88, 0.84]], land: ['paving', [0.66, 0.63, 0.58]], verge: ['paving', [0.75, 0.73, 0.7]], shore: ['paving', [0.5, 0.47, 0.42]] },
        plants: [{ kind: 'broad', every: 15, d: [5.6, 5.6], onPavement: true, side: 'left', h: [7, 9], jitter: 1.5 }, { kind: 'broad', per100: 4, d: [20, 40], side: 'right', h: [8, 12] }, { kind: 'broad', per100: 5, d: [230, 300], side: 'left', h: [9, 14] }],
      },
      { at: 4440, id: 'towerbridge', name: 'Cầu Tháp', pavement: 2.6, bridge: { rail: 'iron', color: '#8a867c', pier: 400 }, terrain: sides((s, a, ry, level) => level - 4), ground: {}, plants: [] },
      { at: 4900, id: 'shad', name: 'Shad Thames', pavement: 1.6, kerb: '#a89c8c', terrain: sides(flat({ drop: 0.1, rough: 0.05 })), ground: { pave: ['paving', [0.66, 0.55, 0.46]], land: ['paving', [0.56, 0.5, 0.44]], verge: ['paving', [0.62, 0.55, 0.48]] }, plants: [] },
    ],
    events: [
      { at: 130, span: 20, kind: 'market', name: 'Chợ Portobello', clear: [4, 7.5] },
      { at: 300, span: 8, kind: 'antiques', name: 'Đồ cổ Portobello' },
      { at: 450, kind: 'phonebox', name: 'Bốt điện thoại đỏ' },
      { at: 600, span: 10, kind: 'florist', name: 'Sạp hoa' },
      { at: 760, span: 28, kind: 'square', name: 'Vườn quảng trường', clear: [-40, -6] },
      { at: 960, span: 12, kind: 'busstop', name: 'Xe buýt hai tầng' },
      { at: 1130, span: 12, kind: 'pub', name: 'Quán rượu The Red Lion', clear: [6, 18] },
      { at: 1300, span: 20, kind: 'theatre', name: 'Nhà hát West End', clear: [6, 20] },
      { at: 1480, kind: 'tube', name: 'Ga tàu điện ngầm' },
      { at: 1640, span: 8, kind: 'cafe', name: 'Cà phê vỉa hè' },
      { at: 1800, kind: 'zebra', name: 'Vạch qua đường Belisha' },
      { at: 2060, span: 30, kind: 'nelson', name: 'Cột Nelson · Trafalgar Square', lead: 900, trail: 180, clear: [4, 50] },
      { at: 2160, span: 40, kind: 'fountains', name: 'Đài phun nước', clear: [4, 24] },
      { at: 2250, span: 60, kind: 'gallery', name: 'Bảo tàng Quốc gia', lead: 800, trail: 180, clear: [20, 60] },
      { at: 2500, span: 60, kind: 'whitehall', name: 'Đại lộ Whitehall' },
      { at: 2660, span: 52, kind: 'horseguards', name: 'Kỵ binh cận vệ · Horse Guards', clear: [-50, -5] },
      { at: 2860, span: 72, kind: 'flags', name: 'Cờ Liên hiệp Anh' },
      { at: 3000, span: 148, kind: 'statues', name: 'Quảng trường Quốc hội', lead: 900, trail: 420, clear: [-126, -8.5] },
      { at: LDN_BRIDGE_A - 60, span: 80, kind: 'bigben', name: 'Big Ben và Cung điện Westminster', lead: 1200, trail: 380, clear: [8, 200] },
      { at: LDN_BRIDGE_A + 80, span: 100, kind: 'riverboats', name: 'Sông Thames' },
      { at: 3590, kind: 'boats', name: 'Phà khách trên sông Thames', params: { type: 'ferry', d: -55, count: 2 } },
      { at: 3760, kind: 'eye', name: 'London Eye', lead: 900, trail: 250, clear: [-120, -30] },
      { at: 3920, span: 14, kind: 'buskers', name: 'Chợ sách South Bank' },
      { at: 4060, span: 42, kind: 'promenade', name: 'Đường dạo ven sông' },
      { at: 4180, span: 60, kind: 'stpaul', name: 'Nhà thờ Thánh Paul', lead: 900, trail: 300 },
      { at: 4380, kind: 'birds', name: 'Mòng biển trên sông', params: { d: -40, count: 20, height: 14, color: '#f0f0ee' } },
      { at: LDN_TOWER, span: LDN_SPAN, kind: 'towerbridge', name: 'Cầu Tháp', lead: 900, trail: 200 },
      { at: 4800, span: 60, kind: 'riverboats', name: 'Thuyền dưới Cầu Tháp', params: { side: 1 } },
      { at: 4960, span: 60, kind: 'shadthames', name: 'Shad Thames' },
      { at: 5180, kind: 'phonebox', name: 'Góc phố cũ' },
    ],
  },
  init: londonInit,
};

/* ============================================================================================
   THE SCOTTISH HIGHLANDS in late August: Glen Coe, the lochans of Rannoch Moor, a castle on a
   tidal islet, the curved viaduct at the head of Loch Shiel and a white fishing village.
   ============================================================================================ */

// gable roof with the ridge along x, with a chimney at each end (Highland cottages)
function hcottage(b, rnd, { w = 9, d = 6, door = '#9a1f22', sign, wall = 'plaster#f1eee6', floors = 1, dormers = true } = {}) {
  const fh = 2.6, roof = 'darktile#4a505a', quoin = 'stone#57564f';
  const H = walls(b, { w, d, y0: 0.25, floors, fh, wall, front: { bays: 3, door: 1, doorFill: `door${door}`, win: 'window', ww: 0.36, wh: 0.52, frame: 'paint#f8f6f0' }, side: { bays: 1 } });
  b.gable(0, H, 0, w, d, d * 0.42, roof, { over: 0.22, wall });
  for (const s of [-1, 1]) chimney(b, s * (w / 2 - 0.32), H + d * 0.42 - 0.15, 0, { w: 0.55, d: 0.8, h: 0.85, mat: wall, pots: 2, pot: 'paint#b8643c' });
  if (dormers && floors === 1) for (const x of [-w * 0.26, w * 0.26]) {
    b.box(x - 0.6, H - 0.2, d / 2 - 1.0, x + 0.6, H + 0.95, d / 2 - 0.05, wall);
    win(b, x, H + 0.05, d / 2 - 0.05, 0.7, 0.75, { frame: 'paint#f8f6f0', cross: true });
    gableFront(b, 1.35, 1.2, H + 0.95, 0.45, roof, { over: 0.06, wall });
    b.at(x, 0, d / 2 - 0.55, 0, () => gableFront(b, 1.3, 1.1, H + 0.95, 0.45, roof, { over: 0.08, wall }));
  }
  for (const s of [-1, 1]) b.box(s * w / 2 - 0.09, 0.25, d / 2 - 0.09, s * w / 2 + 0.09, H, d / 2 + 0.05, quoin);
  if (sign) b.sign(sign, 0, floors > 1 ? 2.75 : 2.4, d / 2 + 0.05, { width: 3.4, back: false });
}

// a castle of the western sea lochs: tall keep with crow-stepped gables and corner turrets
function hcastle(b) {
  const stone = 'rubble#9d9484', dress = 'stone#b9ae9a', roof = 'darktile#454b55';
  const gableSteps = (x, y, z0, z1, rise, ry) => b.at(x, 0, 0, ry, () => {
    const hw = (z1 - z0) / 2, mid = (z0 + z1) / 2;
    for (let i = 0; i < 7; i++) {
      const u = i / 7, v = (i + 1) / 7;
      for (const s of [-1, 1]) b.box(-0.45, y, mid + s * hw * (1 - v) - (s < 0 ? 0 : hw / 7), 0.45, y + rise * v + 0.35, mid + s * hw * (1 - v) + (s < 0 ? hw / 7 : 0), stone);
    }
    b.box(-0.45, y, mid - 0.45, 0.45, y + rise + 1.5, mid + 0.45, stone);
    for (const c of [-0.2, 0.2]) b.cyl(c, y + rise + 1.5, mid, 0.14, 0.11, 0.6, dress, { seg: 7 });
  });
  const windows = (x0, x1, y, z, n, cell) => {
    for (let i = 0; i < n; i++) {
      const x = x0 + ((i + 0.5) * (x1 - x0)) / n;
      b.quad(V(x - 0.4, y, z + 0.03), V(x + 0.4, y, z + 0.03), V(x + 0.4, y + 1.3, z + 0.03), V(x - 0.4, y + 1.3, z + 0.03), { l: 'window', cell: cell + i });
      b.box(x - 0.55, y - 0.14, z - 0.02, x + 0.55, y, z + 0.16, dress).box(x - 0.55, y + 1.3, z - 0.02, x + 0.55, y + 1.46, z + 0.12, dress);
    }
  };
  // the keep
  b.box(-7, -1, -5.5, 7, 17, 5.5, stone);
  for (const [y, n] of [[4.5, 3], [8.8, 4], [12.8, 4]]) { windows(-6.4, 6.4, y, 5.5, n, 3); b.at(0, 0, 0, PI, () => windows(-6.4, 6.4, y, 5.5, n, 9)); for (const k of [-1, 1]) b.at(0, 0, 0, (k * PI) / 2, () => windows(-4.8, 4.8, y, 7, 2, 15)); }
  b.gable(0, 17, 0, 13.2, 10.2, 4.6, roof, { over: 0.05, ridge: true });
  for (const s of [-1, 1]) gableSteps(s * 6.75, 17, -5.5, 5.5, 4.6, 0);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const x = sx * 7, z = sz * 5.5;
    b.lathe(x, 13.2, z, [[0.05, 0], [0.7, 0.9], [1.35, 2], [1.35, 5.4]], stone, { seg: 12 });
    b.cyl(x, 18.6, z, 1.55, 1.55, 0.3, dress, { seg: 12 });
    b.cyl(x, 18.9, z, 1.5, 0.04, 2.8, roof, { seg: 12, cap: false });
    b.cyl(x, 21.6, z, 0.05, 0.02, 0.8, 'metal#3a3a3a', { seg: 5 });
    b.quad(V(x - 0.22, 16.2, z + sz * 1.36), V(x + 0.22, 16.2, z + sz * 1.36), V(x + 0.22, 17.2, z + sz * 1.36), V(x - 0.22, 17.2, z + sz * 1.36), { l: 'window', cell: 21 }, { double: true });
  }
  // the lower hall and its round stair tower
  b.box(7, -1, -4, 19, 8.5, 4, stone);
  windows(7.6, 18.4, 2.2, 4, 4, 25); windows(7.6, 18.4, 5.4, 4, 4, 29);
  b.at(13, 0, 0, 0, () => b.gable(0, 8.5, 0, 12, 7.6, 3.4, roof, { over: 0.1, wall: stone }));
  chimney(b, 18.4, 11.4, 0, { w: 0.9, d: 1.6, h: 1.4, mat: stone, pots: 2, pot: dress });
  b.cyl(-9.5, -1, 3, 3.2, 3.0, 12.5, stone, { seg: 16 });
  b.cyl(-9.5, 11.5, 3, 3.45, 3.45, 0.5, dress, { seg: 16 });
  for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU; b.box(-9.5 + Math.sin(a) * 3.1 - 0.35, 12, 3 + Math.cos(a) * 3.1 - 0.35, -9.5 + Math.sin(a) * 3.1 + 0.35, 12.9, 3 + Math.cos(a) * 3.1 + 0.35, stone); }
  for (let y = 3; y < 10; y += 3) b.quad(V(-9.85, y, 6.18), V(-9.15, y, 6.18), V(-9.15, y + 1, 6.18), V(-9.85, y + 1, 6.18), { l: 'window', cell: 33 });
  // curtain wall with a gate
  const wall = (x0, z0, x1, z1, h) => {
    const len = Math.hypot(x1 - x0, z1 - z0), ry = Math.atan2(-(z1 - z0), x1 - x0);
    b.at((x0 + x1) / 2, 0, (z0 + z1) / 2, ry, () => {
      b.box(-len / 2, -1.5, -0.6, len / 2, h, 0.6, stone);
      for (let x = -len / 2 + 0.5; x < len / 2 - 0.4; x += 1.6) b.box(x, h, -0.6, x + 0.8, h + 0.7, 0.6, stone);
    });
  };
  wall(-14, 10, -3, 11, 3.6); wall(3, 11, 21, 9, 3.6); wall(21, 9, 21, -6, 4.2); wall(21, -6, 7, -8, 4.2); wall(-14, 10, -13, -6, 3.2); wall(-13, -6, -7, -6, 3.2);
  b.box(-3, -1.5, 9.6, -1.4, 5.2, 12.4, stone).box(1.4, -1.5, 9.6, 3, 5.2, 12.4, stone);
  extrude(b, [[-1.4, 2.6], [-0.9, 3.4], [0, 3.75], [0.9, 3.4], [1.4, 2.6], [1.4, 5.2], [-1.4, 5.2]], 10, 12, stone);
  b.at(0, 5.2, 11, 0, () => b.gable(0, 0, 0, 6.2, 3, 1.3, roof, { over: 0.1, wall: stone }));
  flagPole(b, -9.5, 3, 17, FLAGS.sco, { w: 2.6 });
}

// an arched stone footbridge from the shore to the castle rock, along x
function hbridge(b, len, deck = 4.6) {
  const stone = 'rubble#8f877a', cope = 'stone#aaa08e';
  const spans = 3, sw = len / spans;
  for (let i = 0; i < spans; i++) {
    const x0 = -len / 2 + i * sw, pts = [[x0, -3], [x0 + 0.9, -3]];
    for (let k = 0; k <= 10; k++) { const a = PI - (k / 10) * PI; pts.push([x0 + sw / 2 + Math.cos(a) * (sw / 2 - 0.9), 0.6 + Math.sin(a) * (deck - 1.7)]); }
    pts.push([x0 + sw - 0.9, -3], [x0 + sw, -3], [x0 + sw, deck - 0.3], [x0, deck - 0.3]);
    extrude(b, pts, -1.3, 1.3, stone);
    b.pyramid(x0, -1, 1.5, 1.6, 1.2, 2.8, stone);
  }
  b.box(-len / 2, deck - 0.3, -1.45, len / 2, deck, 1.45, cope);
  for (const z of [-1.3, 1.3]) b.box(-len / 2, deck, z - 0.18, len / 2, deck + 0.8, z + 0.18, stone).box(-len / 2, deck + 0.8, z - 0.24, len / 2, deck + 0.95, z + 0.24, cope);
}

// a tumble of boulders forming a rocky islet
function hislet(b, rnd, rx, rz, h) {
  for (let i = 0; i < 80; i++) {
    const a = rnd() * TAU, k = Math.sqrt(rnd());
    const x = Math.cos(a) * rx * k, z = Math.sin(a) * rz * k, s = 1.2 + rnd() * 2.2;
    boulder(b, rnd, x, h * (1 - k * k) - 1.4, z, s, s * 0.62, s * 0.9, { stone: ['stone#8a857a', 'stone#726d62', 'stone#9a968a'], moss: 'stone#6a6c48', mossy: 0.5 });
  }
  for (let i = 0; i < 70; i++) {
    const a = rnd() * TAU, k = 0.3 + rnd() * 0.62;
    leafCloud(b, rnd, Math.cos(a) * rx * k, h * (1 - k * k) - 0.5, Math.sin(a) * rz * k, 1.1, 0.4, 1.1, 14, ['leaf#5a6a2a', 'leaf#6e6a30', 'leaf#7a5a68'], 0.5);
  }
}

function kirk(b) {
  const stone = 'rubble#8d877a', roof = 'darktile#434954';
  b.box(-4, -1, -7, 4, 4.6, 7, stone);
  b.at(0, 0, 0, PI / 2, () => b.gable(0, 4.6, 0, 14, 8, 3.6, roof, { over: 0.15, wall: stone }));
  for (const z of [-4, 0, 4]) for (const k of [-1, 1]) b.at(k * 4, 0, z, (k * PI) / 2, () => b.quad(V(-0.5, 1.4, 0.03), V(0.5, 1.4, 0.03), V(0.5, 3.8, 0.03), V(-0.5, 3.8, 0.03), { l: 'archwindow', cell: 5 }));
  b.quad(V(-0.7, 0, 7.03), V(0.7, 0, 7.03), V(0.7, 2.4, 7.03), V(-0.7, 2.4, 7.03), 'door#4a2a20');
  extrude(b, [[-0.9, 2.4], [0.9, 2.4], [0, 3.3]], 7, 7.18, 'stone#b9b09c', { back: false });
  // bellcote
  for (const x of [-0.55, 0.55]) b.box(x - 0.16, 8, 6.55, x + 0.16, 9.7, 7.1, stone);
  extrude(b, [[-0.85, 9.7], [0.85, 9.7], [0, 10.7]], 6.5, 7.15, stone);
  b.lathe(0, 8.8, 6.82, [[0.3, 0], [0.22, 0.3], [0.08, 0.5]], 'metal#6a5a34', { seg: 9 });
  b.beam(V(0, 10.6, 6.82), V(0, 11.5, 6.82), 0.09, 'stone#8d877a').beam(V(-0.3, 11.2, 6.82), V(0.3, 11.2, 6.82), 0.09, 'stone#8d877a');
}

// malt whisky distillery: white ranges with black windows and the pagoda vent of the old kiln
function distillery(b, rnd, sign) {
  const wall = 'plaster#efece4', roof = 'darktile#41464f', black = 'paint#1c1e20';
  const block = (x0, x1, d, h) => {
    b.box(x0, -1, -d / 2, x1, h, d / 2, wall);
    b.box(x0 - 0.02, -1, -d / 2 - 0.02, x1 + 0.02, 0.5, d / 2 + 0.02, black);
    for (let x = x0 + 1.6; x < x1 - 1; x += 3) for (let y = 1.2; y < h - 1.4; y += 2.7) win(b, x, y, d / 2, 1.1, 1.4, { frame: black, cross: true, bar: 0.1 });
    b.at((x0 + x1) / 2, 0, 0, 0, () => b.gable(0, h, 0, x1 - x0, d, d * 0.32, roof, { over: 0.2, wall }));
  };
  block(-16, 2, 9, 6.2); block(2, 10, 8, 4.4);
  b.box(10, -1, -4.5, 17, 8, 4.5, wall);
  for (let x = 11; x < 16.5; x += 2.2) win(b, x + 0.3, 2.2, 4.5, 0.9, 1.3, { frame: black, cross: true });
  b.hip(13.5, 8, 0, 7, 9, 3.4, roof, { over: 0.4, sag: 0.5 });
  b.box(12.4, 10.9, -1.1, 14.6, 12.4, 1.1, black);
  for (let x = 12.5; x < 14.6; x += 0.4) for (const z of [-1.13, 1.13]) b.box(x, 11, z - 0.03, x + 0.1, 12.3, z + 0.03, 'paint#e8e4da');
  b.hip(13.5, 12.4, 0, 2.6, 2.6, 1.7, roof, { over: 0.5, sag: 0.4, lift: 0.2 });
  b.cyl(13.5, 13.9, 0, 0.09, 0.03, 1.1, black, { seg: 6 });
  if (sign) b.sign(sign, -7, 5.4, 4.56, { width: 8, back: false });
  // tall brick stack and casks in the yard
  b.cyl(-18.5, -1, -2, 0.95, 0.65, 15, 'brick#9a5a40', { seg: 12 });
  b.cyl(-18.5, 14, -2, 0.75, 0.75, 0.3, black, { seg: 12 });
  for (let row = 0; row < 3; row++) for (let i = 0; i < 9 - row; i++) b.at(-13 + i * 1.02 + row * 0.5, 0.42 + row * 0.74, 7, 0, () => {
    b.mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.95, 12).rotateX(PI / 2), 'wood#7a4e2a');
    b.mesh(new THREE.CylinderGeometry(0.43, 0.43, 0.42, 12, 1, true).rotateX(PI / 2), 'wood#7a4e2a');
    for (const z of [-0.36, 0.36]) b.mesh(new THREE.CylinderGeometry(0.41, 0.41, 0.06, 12, 1, true).rotateX(PI / 2).translate(0, 0, z), 'metal#3a3c3e');
    b.mesh(new THREE.CircleGeometry(0.3, 12).translate(0, 0, 0.49), 'wood#c29a66');
  });
}

// a Highland piper in kilt, plaid and feather bonnet
function piper(b) {
  person(b, { coat: '#1a1d22', legs: '#c8967a', skin: '#c8967a', hair: '#5a3018', arms: 'front' });
  b.lathe(0, 0.52, 0, [[0.27, 0], [0.165, 0.45]], 'fabric#24482f', { seg: 16, flat: true });
  for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; b.beam(V(Math.sin(a) * 0.272, 0.52, Math.cos(a) * 0.272), V(Math.sin(a) * 0.168, 0.97, Math.cos(a) * 0.168), 0.012, i % 2 ? 'fabric#8a1a1e' : 'fabric#1a2a4a'); }
  for (const s of [-1, 1]) { b.cyl(s * 0.11, 0.06, 0, 0.062, 0.078, 0.36, 'fabric#e8e2d4', { seg: 8 }); b.cyl(s * 0.11, 0.4, 0, 0.082, 0.082, 0.05, 'fabric#8a1a1e', { seg: 8 }); }
  blob(b, 0, 0.82, 0.2, 0.09, 0.12, 0.05, 'fabric#d8cfc0', { small: true }); // sporran
  b.beam(V(0.18, 1.45, 0.06), V(-0.16, 0.98, 0.14), 0.09, 'fabric#24482f');
  blob(b, 0, 1.8, 0, 0.13, 0.17, 0.14, 'fabric#101012', { small: true }); // feather bonnet
  blob(b, 0.1, 1.86, 0, 0.05, 0.12, 0.05, 'fabric#f0ece4', { small: true });
  blob(b, -0.14, 1.2, 0.1, 0.17, 0.15, 0.12, 'fabric#24482f', { small: true }); // the bag
  for (const [x, h] of [[-0.3, 2.3], [-0.19, 2.12], [-0.08, 2.08]]) {
    b.beam(V(-0.16, 1.3, 0.05), V(x, h, -0.22), 0.035, 'wood#221a14');
    blob(b, x, h, -0.22, 0.03, 0.05, 0.03, 'paint#e8e0d0', { small: true });
  }
  b.beam(V(0, 1.52, 0.13), V(-0.1, 1.28, 0.13), 0.02, 'wood#221a14').beam(V(-0.05, 1.18, 0.2), V(0.02, 0.86, 0.34), 0.035, 'wood#221a14');
}

// a Highland games athlete heaving the caber
function caber(b) {
  person(b, { coat: '#e8e4da', legs: '#c8967a', arms: 'front', h: 1.92, hair: '#6a3a1a' });
  b.lathe(0, 0.6, 0, [[0.3, 0], [0.19, 0.5]], 'fabric#7a1c22', { seg: 14, flat: true });
  for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU; b.beam(V(Math.sin(a) * 0.302, 0.6, Math.cos(a) * 0.302), V(Math.sin(a) * 0.192, 1.1, Math.cos(a) * 0.192), 0.012, 'fabric#1c3a2a'); }
  for (const s of [-1, 1]) b.cyl(s * 0.13, 0.06, 0, 0.07, 0.09, 0.4, 'fabric#2a3a5a', { seg: 8 });
  limb(b, V(0, 1.05, 0.34), V(0.25, 6.3, 0.95), 0.09, 0.17, 'bark#8a6a48', 9, true);
}

// a sheep for the distance
function farSheep(b, { wool = '#d9d3c4', face = '#1d1a18', graze = false } = {}) {
  blob(b, 0, 0.56, 0, 0.29, 0.29, 0.5, `fabric${wool}`, { small: true });
  blob(b, 0, graze ? 0.32 : 0.82, 0.58, 0.1, 0.11, 0.14, `fabric${face}`, { small: true });
  for (const x of [-0.14, 0.14]) for (const z of [-0.3, 0.3]) b.box(x - 0.04, 0, z - 0.04, x + 0.04, 0.34, z + 0.04, `fabric${face}`, { top: false });
}

// a harbour seal hauled out on a skerry
function seals(b, rnd) {
  for (let i = 0; i < 7; i++) {
    const s = 1.4 + rnd() * 1.6, x = (rnd() - 0.5) * 7, z = (rnd() - 0.5) * 4;
    blob(b, x, -0.1, z, s, 0.55, s * 0.75, 'rock#4f4c42', { small: true, rot: { ry: rnd() * 3 } });
    // hauled out on top of the rock
    if (i < 5) figure(b, 'seal', { coat: rnd() < 0.5 ? 'sealgrey' : 'sealbrown', x, y: 0.43, z, ry: rnd() * TAU, scale: 0.72 + rnd() * 0.2, detail: 2 });
  }
}

function creels(b, rnd) {
  const pot = (x, y, z) => {
    for (const dx of [-0.4, 0, 0.4]) {
      let prev = V(x + dx, y, z - 0.28);
      for (let k = 1; k <= 5; k++) { const a = (k / 5) * PI, p = V(x + dx, y + Math.sin(a) * 0.34, z - Math.cos(a) * 0.28); b.beam(prev, p, 0.035, 'wood#7a6248'); prev = p; }
    }
    for (const dz of [-0.28, 0, 0.28]) b.beam(V(x - 0.4, y + (dz ? 0.02 : 0.34), z + dz), V(x + 0.4, y + (dz ? 0.02 : 0.34), z + dz), 0.035, 'wood#7a6248');
    for (let k = 0; k < 6; k++) b.blade(V(x - 0.4 + k * 0.14, y, z + 0.28), V(x - 0.38 + k * 0.14, y, z + 0.28), V(x - 0.2 + k * 0.14, y + 0.3, z), 'fabric#2a6a6a');
  };
  for (let i = 0; i < 4; i++) for (let j = 0; j < 3 - (i % 2); j++) pot(-1.4 + i * 0.95, j * 0.4, (rnd() - 0.5) * 0.3);
  for (let i = 0; i < 4; i++) blob(b, -1.6 + rnd() * 3.4, 0.18, 0.7 + rnd() * 0.4, 0.18, 0.18, 0.18, `paint${at(rnd, ['#e8641c', '#e8e4da', '#d8301c'])}`, { small: true });
}

// one coach of the steam excursion train, along x, rails at y = 0
function coach(b, livery = '#6a1420') {
  b.box(-9.4, 1.0, -1.38, 9.4, 1.9, 1.38, `paint${livery}`);
  b.box(-9.4, 1.9, -1.36, 9.4, 3.0, 1.36, 'paint#e8dcb8');
  b.box(-9.4, 3.0, -1.38, 9.4, 3.25, 1.38, `paint${livery}`);
  for (let x = -8.6; x < 8.2; x += 1.25) for (const k of [-1, 1]) {
    const q = [V(x, 2.02, k * 1.39), V(x + 0.9, 2.02, k * 1.39), V(x + 0.9, 2.9, k * 1.39), V(x, 2.9, k * 1.39)];
    if (k > 0) b.quad(...q, { l: 'window', cell: 3 }); else b.quad(q[1], q[0], q[3], q[2], { l: 'window', cell: 3 });
  }
  b.at(0, 3.25, 0, 0, () => extrude2(b, [[-1.38, 0], [1.38, 0], [1.0, 0.36], [0, 0.52], [-1.0, 0.36]], -9.4, 9.4, 'metal#3a3d42'));
  for (const x of [-7, 7]) for (const dx of [-0.9, 0.9]) for (const k of [-1, 1]) b.mesh(new THREE.CylinderGeometry(0.48, 0.48, 0.14, 12).rotateX(PI / 2).translate(x + dx, 0.48, k * 0.75), 'metal#1a1a1c');
  b.box(-9.2, 0.7, -0.9, 9.2, 1.0, 0.9, 'paint#141416');
}
// cross-section in (z, y) swept along x
function extrude2(b, pts, x0, x1, mat) {
  for (let i = 0; i < pts.length; i++) {
    const [z0, y0] = pts[i], [z1, y1] = pts[(i + 1) % pts.length];
    b.quad(V(x0, y0, z0), V(x0, y1, z1), V(x1, y1, z1), V(x1, y0, z0), mat, { double: true });
  }
  for (const x of [x0, x1]) for (let i = 1; i < pts.length - 1; i++) b.blade(V(x, pts[0][1], pts[0][0]), V(x, pts[i][1], pts[i][0]), V(x, pts[i + 1][1], pts[i + 1][0]), mat);
}
// a black 4-6-0 locomotive with its tender, front towards +x
function steamLoco(b) {
  const black = { l: 'paint', c: '#14161a', rough: 0.3, metal: 0.4 }, red = 'paint#a81c1c', steel = 'metal#9aa0a8';
  b.mesh(new THREE.CylinderGeometry(1.0, 1.0, 7.4, 18).rotateZ(PI / 2).translate(1.2, 2.45, 0), black);
  for (const x of [-1.6, 0.6, 2.8]) b.mesh(new THREE.CylinderGeometry(1.03, 1.03, 0.09, 18).rotateZ(PI / 2).translate(x, 2.45, 0), 'metal#b8862a');
  b.mesh(new THREE.CylinderGeometry(1.06, 1.06, 1.2, 18).rotateZ(PI / 2).translate(5.3, 2.45, 0), black);
  blob(b, 5.92, 2.45, 0, 0.14, 0.86, 0.86, black);
  b.cyl(5.2, 3.45, 0, 0.3, 0.36, 0.75, black, { seg: 12 });
  b.dome(1.6, 3.4, 0, 0.45, black, { h: 0.45 });
  b.box(-4.2, 1.5, -1.35, -2.5, 3.9, 1.35, black);
  b.box(-4.4, 3.9, -1.4, -2.3, 4.05, 1.4, black);
  for (const k of [-1, 1]) b.quad(V(-4.0, 2.7, k * 1.37), V(-2.8, 2.7, k * 1.37), V(-2.8, 3.55, k * 1.37), V(-4.0, 3.55, k * 1.37), { l: 'glass', c: '#ffb060', glow: 1 }, { double: true });
  b.box(-4.2, 1.2, -1.3, 6.2, 1.5, 1.3, black);
  b.box(6.2, 1.0, -1.35, 6.4, 1.55, 1.35, red);
  for (const k of [-1, 1]) { b.mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.4, 10).rotateZ(PI / 2).translate(6.6, 1.25, k * 0.9), steel); b.box(4.5, 0.8, k * 0.95 - 0.3, 5.8, 1.5, k * 0.95 + 0.3, black); }
  blob(b, 6.0, 3.2, 0, 0.12, 0.14, 0.14, { l: 'glass', c: '#fff2c8', glow: 3 }, { small: true });
  for (const k of [-1, 1]) {
    for (const x of [-1.9, 0.2, 2.3]) {
      b.mesh(new THREE.TorusGeometry(0.82, 0.1, 6, 18).translate(x, 0.95, k * 0.8), red);
      for (let i = 0; i < 6; i++) { const a = (i / 6) * PI; b.beam(V(x - Math.cos(a) * 0.8, 0.95 - Math.sin(a) * 0.8, k * 0.8), V(x + Math.cos(a) * 0.8, 0.95 + Math.sin(a) * 0.8, k * 0.8), 0.07, black); }
    }
    for (const x of [4.3, 5.7]) b.mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.14, 12).rotateX(PI / 2).translate(x, 0.45, k * 0.75), black);
    b.beam(V(-1.9, 0.75, k * 0.93), V(2.3, 0.75, k * 0.93), 0.12, steel).beam(V(0.2, 0.75, k * 1.0), V(4.8, 1.1, k * 1.0), 0.1, steel);
  }
  // tender
  b.box(-11.6, 1.1, -1.3, -4.8, 2.8, 1.3, black);
  b.box(-11.4, 2.8, -1.1, -5, 3.0, 1.1, 'rock#1c1c1e');
  for (let i = 0; i < 14; i++) blob(b, -10.8 + i * 0.42, 3.0, Math.sin(i * 3.1) * 0.6, 0.4, 0.24, 0.4, 'rock#141416', { small: true });
  for (const k of [-1, 1]) { b.box(-11.4, 2.1, k * 1.31 - 0.01, -5, 2.18, k * 1.31 + 0.01, 'metal#b8862a'); for (const x of [-10.6, -8.2, -5.8]) b.mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.14, 12).rotateX(PI / 2).translate(x, 0.55, k * 0.78), black); }
}

// The curved concrete viaduct: the road passes beneath one of its arches.
// P(u) gives the deck centre line point at lateral offset u as { x, z } in the event's frame.
function viaduct(b, P, { from, to, span = 16, deck, ground }) {
  const conc = 'concrete#b3ac9c', dark = 'concrete#97907f';
  const n = Math.round((to - from) / span), W = 2.9;
  for (let i = 0; i <= n; i++) {
    const u = from + i * span, c = P(u), ry = -Math.atan2(P(u + 1).z - P(u - 1).z, P(u + 1).x - P(u - 1).x);
    const foot = ground(u) - 3;
    b.at(c.x, 0, c.z, ry, () => {
      // tapering pier with a capping band
      const h = deck - span * 0.44 - 1.2;
      const q = (y, hx, hz) => [V(-hx, y, hz), V(hx, y, hz), V(hx, y, -hz), V(-hx, y, -hz)];
      const low = q(foot, 1.45, W + 0.45), high = q(h, 0.95, W);
      for (let k = 0; k < 4; k++) b.quad(low[k], low[(k + 1) % 4], high[(k + 1) % 4], high[k], conc);
      b.box(-1.15, h, -W - 0.2, 1.15, h + 0.45, W + 0.2, dark);
      for (const s of [-1, 1]) b.box(-0.55, h + 0.45, s * W - 0.22, 0.55, deck - 0.9, s * W + 0.22, conc);
    });
    if (i === n) break;
    // one arch and its spandrel, built as a strip that follows the curve
    const spring = deck - span * 0.44 - 0.75, r = span / 2 - 0.95;
    const pt = (t) => { const uu = u + t * span, p = P(uu), dx = P(uu + 1).x - P(uu - 1).x, dz = P(uu + 1).z - P(uu - 1).z, l = Math.hypot(dx, dz); return { x: p.x, z: p.z, nx: -dz / l, nz: dx / l }; };
    const soffit = (t) => { const x = (t - 0.5) * span; return Math.abs(x) >= r ? spring : spring + Math.sqrt(r * r - x * x) * 0.92; };
    const K = 16;
    for (let k = 0; k < K; k++) {
      const t0 = k / K, t1 = (k + 1) / K, a = pt(t0), c2 = pt(t1), h0 = soffit(t0), h1 = soffit(t1);
      for (const s of [-1, 1]) {
        const A = (p, y) => V(p.x + p.nx * s * W, y, p.z + p.nz * s * W);
        const q = [A(a, h0), A(c2, h1), A(c2, deck - 0.9), A(a, deck - 0.9)];
        if (s > 0) b.quad(q[0], q[1], q[2], q[3], conc); else b.quad(q[1], q[0], q[3], q[2], conc);
        // arch ring
        const ring = [A(a, h0), A(c2, h1), A(c2, h1 + 0.6), A(a, h0 + 0.6)].map((p) => p.add(V(a.nx * s * 0.08, 0, a.nz * s * 0.08)));
        if (h0 > spring || h1 > spring) { if (s > 0) b.quad(ring[0], ring[1], ring[2], ring[3], dark); else b.quad(ring[1], ring[0], ring[3], ring[2], dark); }
      }
      b.quad(V(a.x - a.nx * W, h0, a.z - a.nz * W), V(c2.x - c2.nx * W, h1, c2.z - c2.nz * W), V(c2.x + c2.nx * W, h1, c2.z + c2.nz * W), V(a.x + a.nx * W, h0, a.z + a.nz * W), dark, { double: true });
      // deck slab and parapets
      const E = (p, s, y) => V(p.x + p.nx * s * (W + 0.3), y, p.z + p.nz * s * (W + 0.3));
      b.quad(E(a, 1, deck - 0.9), E(c2, 1, deck - 0.9), E(c2, 1, deck - 0.45), E(a, 1, deck - 0.45), dark, { double: true });
      b.quad(E(a, -1, deck - 0.9), E(c2, -1, deck - 0.9), E(c2, -1, deck - 0.45), E(a, -1, deck - 0.45), dark, { double: true });
      b.quad(E(a, 1, deck - 0.45), E(c2, 1, deck - 0.45), E(c2, -1, deck - 0.45), E(a, -1, deck - 0.45), dark, { double: true });
      for (const s of [-1, 1]) {
        b.beam(E(a, s * 0.95, deck + 0.55), E(c2, s * 0.95, deck + 0.55), 0.3, conc);
        b.beam(E(a, s * 0.95, deck - 0.2), E(a, s * 0.95, deck + 0.5), 0.35, conc);
        b.beam(V(a.x + a.nx * s * 0.75, deck - 0.3, a.z + a.nz * s * 0.75), V(c2.x + c2.nx * s * 0.75, deck - 0.3, c2.z + c2.nz * s * 0.75), 0.12, 'metal#5a4a40');
      }
    }
  }
}

// the slender stone tower at the head of the loch, with a Highlander on top
function glenTower(b) {
  const stone = 'rubble#a39a88', dress = 'stone#c2b8a2';
  b.lathe(0, -0.5, 0, [[5.4, 0], [5.4, 1.6], [5.1, 1.9]], stone, { seg: 8, flat: true });
  b.lathe(0, 0.6, 0, [[1.9, 0], [1.75, 2.2], [1.45, 2.6], [1.25, 14.5]], stone, { seg: 8, flat: true });
  for (const y of [3.2, 15.1]) b.lathe(0, y, 0, [[1.45, 0], [1.95, 0.35], [1.95, 0.6], [1.4, 0.8]], dress, { seg: 8, flat: true });
  for (let y = 5.4; y < 14; y += 3.4) b.quad(V(-0.16, y, 1.33), V(0.16, y, 1.33), V(0.16, y + 1, 1.3), V(-0.16, y + 1, 1.3), 'paint#1a1a1c', { double: true });
  for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + PI / 8; b.box(Math.sin(a) * 1.6 - 0.22, 15.9, Math.cos(a) * 1.6 - 0.22, Math.sin(a) * 1.6 + 0.22, 16.6, Math.cos(a) * 1.6 + 0.22, dress); }
  person(b, { y: 16, h: 2.9, coat: '#a8a494', legs: '#a8a494', skin: '#b0ac9c', hair: '#98947f', shoe: '#8a8674', skirt: '#9a9684', hat: 'beanie', hatColour: '#98947f' });
}

// peat bank with stacks of cut peats drying
function peats(b, rnd) {
  b.box(-6, -0.6, -1.4, 6, 0.55, -0.6, 'bark#2e2018', { top: false });
  b.box(-6, 0.55, -1.7, 6, 0.68, -0.6, 'leaf#6a5a30');
  for (let k = 0; k < 5; k++) {
    const x = -4.6 + k * 2.3;
    for (let row = 0; row < 3; row++) for (let i = 0; i < 4 - row; i++) {
      const px = x - 0.5 + i * 0.3 + row * 0.15;
      b.at(px, row * 0.14, 0.4 + (rnd() - 0.5) * 0.2, (rnd() - 0.5) * 0.5, () => b.box(-0.13, 0, -0.3, 0.12, 0.13, 0.3, rnd() < 0.5 ? 'bark#3a281c' : 'bark#4a3424'));
    }
  }
}

const HL_LEVEL = 0;
// (the road drops nearly to water level over Rannoch Moor, so that the lochans lie right beside it)
const hlHeight = (s) => {
  const moor = smooth(1350, 1800, s) * (1 - smooth(2600, 3000, s));
  return lerp(6.2 + 1.8 * Math.sin(s / 340) + 0.8 * Math.sin(s / 131 + 2), 1.9, moor);
};
// Rannoch Moor: flat peat with pools cut into it
const moorLand = (s, a, ry, level, side) => {
  const pool = smooth(0.0, 0.2, -fbm(s / 58 + side * 9, a / 40)) * smooth(11, 19, a) * (1 - smooth(110, 170, a));
  const ground = ry - 0.4 + 1.3 * fbm(s / 45, (a * side) / 45) * smooth(9, 24, a) + smooth(130, 430, a) * 46 * ridged(s / 260 + side, a / 260);
  return lerp(ground, level - 0.9, pool);
};

async function highlandInit(assets, kit) {
  await prewarm(kit, [['sheep', {}, 2], ['sheep', { horns: true }, 2], ['sheep', {}, 1], ['sheep', { horns: true }, 1], ['cow', { highland: true }, 1], ['deer', { antlers: true }, 1], ['deer', {}, 1],
    ['sheep', {}, 3], ['sheep', { horns: true }, 3], ['cow', { highland: true }, 3], ['deer', { antlers: true }, 3], ['deer', {}, 3], ['dog', { collie: true }],
    ['duck', { drake: true, pale: true, swim: true }, 1], ['duck', { swim: true }, 1], ['seal', {}, 2], ['seal', {}, 3]]);
  const fx = effects(kit), serif = kit.fonts.serif;
  const inn = kit.sign({ w: 3.4, h: 0.55, bg: '#16201c', fg: '#e8cf86', border: '#e8cf86', lines: [{ t: 'LOCH INN', size: 0.34, font: serif }], lit: 0.4, wear: 0.4 });
  const tea = kit.sign({ w: 3.4, h: 0.55, bg: '#f2efe6', fg: '#1c3a5a', border: '#1c3a5a', lines: [{ t: 'TEA ROOM', size: 0.34, font: serif }], lit: 0.3, wear: 0.5 });
  const malt = kit.sign({ w: 8, h: 0.9, bg: '#efece4', fg: '#141618', border: '#efece4', lines: [{ t: 'HIGHLAND MALT DISTILLERY', size: 0.44, font: serif }], lit: 0.25, wear: 0.4 });
  const place = (lines) => kit.sign({ w: 2.8, h: 0.75, bg: '#f4f2ea', fg: '#141414', border: '#141414', lines, lit: 0.2 });
  const parking = kit.sign({ w: 1.1, h: 1.3, bg: '#1d5aa6', fg: '#ffffff', border: '#ffffff', lit: 0.3, lines: [{ t: 'P', size: 0.72, weight: 800 }, { t: 'Viewpoint', size: 0.19 }] });
  const viewpoint = place([{ t: 'Gleann Comhann', size: 0.24 }, { t: 'GLEN COE', size: 0.2 }]);

  const parts = {
    enh_birch: { geometry: standIn({ species: 'birch', h: 7.5 }), material: kit.material, castShadow: false },
    enh_scots: { geometry: standIn({ species: 'redpine', h: 8.5 }), material: kit.material, castShadow: false },
  };
  await makeParts(kit, parts, boulderParts(kit, 'enh_boulder', { stone: ['stone#97948a', 'stone#85827a', 'stone#a6a296'], moss: 'stone#7c7a48', mossy: 0.5 }));
  await makeParts(kit, parts, {
    enh_heather: { fn: (b) => {
      // a low woody cushion: many short sprigs, each tipped with a small spike of bells
      const r = kit.rng(31);
      for (let i = 0; i < 26; i++) {
        const a = r() * TAU, k = Math.sqrt(r()) * 0.55, p = V(Math.cos(a) * k, 0, Math.sin(a) * k), tip = p.clone().add(V((r() - 0.5) * 0.16, 0.1 + r() * 0.16 * (1.4 - k), (r() - 0.5) * 0.16));
        b.tri(p.clone().add(V(-0.07, 0, 0)), p.clone().add(V(0.07, 0, 0.02)), tip, r() < 0.5 ? 'leaf#54562e' : 'leaf#6a5c34');
        if (i % 4 === 0) continue;
        const c = `fabric${at(r, ['#80506e', '#906078', '#6c4860', '#96707c'])}`;
        b.tri(tip.clone().add(V(-0.035, -0.035, 0)), tip.clone().add(V(0.035, -0.035, 0.01)), tip.clone().add(V((r() - 0.5) * 0.05, 0.035, 0)), c);
        b.tri(tip.clone().add(V(0.01, -0.035, -0.035)), tip.clone().add(V(0, -0.035, 0.035)), tip.clone().add(V(0, 0.03, (r() - 0.5) * 0.05)), c);
      }
    }, detail: true, shadow: false },
    enh_wall: (b) => stoneWall(b, 8, kit.rng(32), { h: 0.85 }),
    enh_fence: (b) => fence(b, 8, { mat: 'wood#7a6a54', gap: 2, rails: [0.4, 0.75, 1.0] }),
    enh_sheep: [(b) => sheep(b, kit.rng(33), { detail: 2 }), (b) => farSheep(b, {})],
    enh_sheepg: [(b) => sheep(b, kit.rng(34), { graze: true, horns: true, detail: 2 }), (b) => farSheep(b, { graze: true })],
    enh_cottage: (b) => hcottage(b, kit.rng(35), {}),
    enh_cottage2: (b) => hcottage(b, kit.rng(36), { w: 8, door: '#1f3f66', dormers: false }),
    enh_house2: (b) => hcottage(b, kit.rng(37), { w: 10, floors: 2, door: '#2a5a3a', dormers: false }),
    enh_house3: (b) => hcottage(b, kit.rng(38), { w: 9, floors: 2, door: '#14161a', wall: 'rubble#a59c8c', dormers: false }),
  });
  await makeParts(kit, parts, {
    enh_cow: [(b) => highlandCow(b, kit.rng(41), {}), (b) => farBeast(b, { coat: '#a5581f', len: 1.7, r: 0.44, leg: 0.5 })],
    enh_cowg: [(b) => highlandCow(b, kit.rng(42), { graze: true, coat: '#8a3c14' }), (b) => farBeast(b, { coat: '#8a3c14', len: 1.7, r: 0.44, leg: 0.5 })],
    enh_stag: [(b) => stag(b, kit.rng(43), {}), (b) => farBeast(b, { coat: '#8b5833', len: 1.4, r: 0.28, leg: 0.8 })],
    enh_hind: [(b) => stag(b, kit.rng(44), { antlers: false, graze: true }), (b) => farBeast(b, { coat: '#8b5833', len: 1.3, r: 0.26, leg: 0.75 })],
    enh_inn: (b) => hcottage(b, kit.rng(45), { w: 12, floors: 2, sign: inn, dormers: false, door: '#16201c' }),
    enh_tea: (b) => hcottage(b, kit.rng(46), { w: 9, sign: tea, dormers: false, door: '#1c3a5a' }),
    enh_creels: (b) => creels(b, kit.rng(47)),
    enh_boat: (b) => rowboat(b, { hull: 'paint#1c4a7a', len: 4.6 }),
    enh_boat2: (b) => rowboat(b, { hull: 'paint#8a2420', len: 4.2 }),
    enh_coach: (b) => coach(b),
  });
  const sh = await makeParts(kit, parts, {
    enh_post: (b) => { b.cyl(0, -0.2, 0, 0.07, 0.06, 1.25, 'paint#f2efe8', { seg: 7 }); b.box(-0.075, 0.82, -0.075, 0.075, 0.96, 0.075, { l: 'paint', c: '#e8402a', glow: 0.5 }); },
  });
  void sh;

  const populate = (f) => {
    const h = f.half;
    for (let s = f.s0; s < f.s0 + f.length; s += 1) {
      const seg = f.segmentAt(s), id = seg.id;
      // snow poles with reflectors mark the road over the high ground
      if (s % 40 === 7 && (id === 'glen' || id === 'moor')) for (const k of [-1, 1]) f.put('enh_post', s, k * (h + 0.7), { y: f.roadY(s) - 0.1 });
      // dry-stone dykes run beside the road in stretches
      if (s % 8 === 4 && id !== 'viaduct') {
        for (const k of [-1, 1]) {
          const on = fbm(Math.floor(s / 80) * 3.7 + k * 11, 4) > 0.06;
          if (on && f.free(s, k * (h + 3.2), 1) && f.groundY(s, k * (h + 3.2)) > f.level + 0.4) f.put(id === 'moor' ? 'enh_fence' : 'enh_wall', s, k * (h + 3.2), { rot: f.heading(s) + PI / 2, y: f.roadY(s) - 0.3 });
        }
      }
      // scattered sheep on the hill
      if (s % 37 === 11 && id !== 'village') {
        const k = f.rnd() < 0.5 ? -1 : 1, d = k * (h + 6 + f.rnd() * 30);
        for (let i = 0; i < 4; i++) {
          const q = s + (f.rnd() - 0.5) * 14, dd = d + (f.rnd() - 0.5) * 9;
          if (Math.abs(dd) > h + 4 && f.free(q, dd, 1) && f.groundY(q, dd) > f.level + 0.3) f.put(i % 3 ? 'enh_sheepg' : 'enh_sheep', q, dd, { rot: f.rnd() * TAU, sink: 0.04, scale: 0.9 + f.rnd() * 0.2 });
        }
      }
      if (id === 'village') {
        // white houses facing the water across the street
        if (s % 17 === 8) {
          const d = h + seg.pavement + 6.5;
          if (f.free(s, d, 4)) {
            // whitewashed for the most part, one house of bare stone here and there
            f.put(['enh_cottage', 'enh_house2', 'enh_cottage2', 'enh_cottage', 'enh_house3', 'enh_house2', 'enh_cottage2'][Math.floor(s / 17) % 7], s, d, { face: 'road', y: f.roadY(s) - 0.05 });
            f.reserve(s - 6, s + 6, h, d + 6);
          }
          if (f.rnd() < 0.5) f.put('enh_creels', s + 8, -(h + 2.2), { rot: f.rnd() * 6, y: f.roadY(s) - 0.1 });
          f.put(f.rnd() < 0.5 ? 'enh_boat' : 'enh_boat2', s + f.rnd() * 9, -(30 + f.rnd() * 26), { rot: f.rnd() * 6, y: f.level - 0.05 });
        }
        if (s % 9 === 3) f.put('enh_wall', s, -(h + 3), { rot: f.heading(s) + PI / 2, y: f.roadY(s) - 0.65 });
      }
    }
  };

  const onGround = (f, part, s, d, o = {}) => f.put(part, s, d, { y: f.groundY(s, d) - 0.04, ...o });
  const road = (f, s) => f.roadY(s);
  const boardAt = (f, s, k, region, post = 'metal#8c9096') => f.build((b) => {
    for (const x of [-1.1, 1.1]) b.cyl(x, -0.3, 0, 0.05, 0.05, 2.2, post, { seg: 7 });
    b.sign(region, 0, 1.85, 0.03, { back: true, edge: post });
  }, s, k * (f.half + 1.4), { face: 'driver', y: road(f, s) - 0.1 });

  const events = {
    whitehouse(f) {
      // one white cottage alone under the great hillside
      const s = f.at, d = -(f.half + 16);
      f.put('enh_cottage', s, d, { face: 'road', y: f.groundY(s, d) - 0.1 });
      boardAt(f, s - 30, -1, viewpoint);
      for (let ds = -14; ds <= 14; ds += 8) onGround(f, 'enh_wall', s + ds, -(f.half + 9), { rot: f.heading(s + ds) + PI / 2 });
    },
    sheep(f) {
      // a flock straggling along both verges, a few right by the tarmac
      for (let i = 0; i < 16; i++) {
        const s = f.at + i * 2.4 + f.rnd() * 2, k = i % 3 ? -1 : 1;
        onGround(f, i % 4 ? 'enh_sheepg' : 'enh_sheep', s, k * (f.half + 0.7 + f.rnd() * 2.2), { rot: f.rnd() * TAU });
      }
    },
    waterfall(f) {
      const s = f.at, k = f.params.side || 1;
      const path = [];
      for (const [ds, d] of [[14, 132], [8, 104], [10, 86], [2, 66], [4, 50], [-2, 36], [0, 30]]) path.push([s + ds, k * d, f.groundY(s + ds, k * d) + 0.8]);
      fx.waterfall(f, path, { w0: 1.4, w1: 4.2 });
      f.build((b) => { for (let i = 0; i < 40; i++) { const p = path[(f.rnd() * (path.length - 1)) | 0], q = 0.8 + f.rnd() * 1.6; blob(b, (f.rnd() - 0.5) * 7 + p[1] - k * 60, p[2] - 0.9 - f.roadY(s), -(p[0] - s) + (f.rnd() - 0.5) * 7, q, q * 0.7, q, 'rock#5f5a52', { small: true }); } }, s, k * 60, { y: f.roadY(s) });
      f.reserve(s - 10, s + 20, k > 0 ? 24 : -140, k > 0 ? 140 : -24);
    },
    piper(f) {
      const s = f.at, d = -(f.half + 4.6), y = road(f, s) - 0.15;
      f.build((b) => {
        b.box(-3.2, -0.3, -2.2, 3.2, 0.12, 1.6, 'rubble#8a847a');
        piper(b);
        // a cairn beside him
        for (let i = 0; i < 34; i++) { const t = i / 34, a = i * 2.4, q = 0.72 * (1 - t * 0.85); boulder(b, f.rnd, -2 + Math.cos(a) * q, 0.16 + t * 1.6, -0.6 + Math.sin(a) * q, 0.24, 0.15, 0.22, { stone: ['stone#b4b0a6', 'stone#98948a', 'stone#c4c0b6'], mossy: 0 }); }
      }, s, d, { face: 'driver', y });
      f.build((b) => {
        b.cyl(0, -0.3, -0.06, 0.045, 0.045, 2.2, 'metal#8c9096', { seg: 7 });
        b.sign(parking, 0, 2.25, 0, { back: true, edge: 'metal#8c9096' });
      }, s - 34, -(f.half + 1.5), { face: 'driver', y: road(f, s - 34) - 0.1 });
    },
    cows(f) {
      const k = f.params.side || -1;
      for (let ds = -6; ds <= 30; ds += 8) onGround(f, 'enh_fence', f.at + ds, k * (f.half + 2.4), { rot: f.heading(f.at + ds) + PI / 2 });
      for (const [ds, d, p, r] of [[0, 4.6, 'enh_cow', 1.3], [7, 7.5, 'enh_cowg', 2.6], [15, 5, 'enh_cow', 0.4], [22, 9, 'enh_cowg', 4], [11, 12, 'enh_cow', 5.2]]) {
        onGround(f, p, f.at + ds, k * (f.half + d), { rot: r + (k < 0 ? 0 : PI), scale: ds === 11 ? 0.62 : 1 });
      }
      f.reserve(f.at - 6, f.at + 30, k > 0 ? f.half : -18, k > 0 ? 18 : -f.half);
    },
    cairn(f) {
      // a lay-by with a memorial cairn and walkers' signpost
      const s = f.at, d = f.half + 4.4;
      f.build((b) => {
        for (let i = 0; i < 90; i++) { const t = i / 90, a = i * 2.4, q = 1.5 * (1 - t * 0.82) * (0.6 + (i % 3) * 0.2); boulder(b, f.rnd, Math.cos(a) * q, t * 3.3, Math.sin(a) * q, 0.36 * (1 - t * 0.4), 0.21, 0.3 * (1 - t * 0.4), { stone: ['stone#b4b0a6', 'stone#98948a', 'stone#c4c0b6'], mossy: 0 }); }
        b.cyl(2.8, -0.2, 0.6, 0.07, 0.06, 2.1, 'wood#5a4834', { seg: 7 });
        b.box(2.8, 1.6, 0.58, 3.9, 1.82, 0.62, 'wood#8a7250');
      }, s, d, { face: 'driver', y: road(f, s) - 0.15 });
    },
    stonebridge(f) {
      // the old humped bridge over the river, beside the newer road
      const s = f.at, d = -(f.half + 17), gy = f.groundY(s, d);
      f.build((b) => hbridge(b, 21, 3.6), s, d, { y: gy - 1.2, rot: PI / 2 + 0.35 });
      const water = kit.water('#3c3328', { opacity: 0.92 });
      channel(f, s - 45, s + 45, d - 4.5, d + 3.5, gy + 0.12, water);
      f.build((b) => { for (let i = 0; i < 90; i++) { const q = -45 + f.rnd() * 90, k = f.rnd() < 0.5 ? -5 - f.rnd() * 2 : 4 + f.rnd() * 2, r = 0.3 + f.rnd() * f.rnd() * 1.4; blob(b, f.roadX(s + q) - f.roadX(s) + k, f.groundY(s + q, d + k) - gy, -q, r, r * 0.6, r * 0.85, f.rnd() < 0.5 ? 'rock#7a766c' : 'rock#8f877a', { small: true }); } }, s, d, { y: gy });
      f.reserve(s - 46, s + 46, d - 8, d + 6);
    },
    stag(f) {
      const s = f.at, k = f.params.side || -1;
      for (const [ds, d, p, r] of [[0, 11, 'enh_stag', 1.2], [6, 16, 'enh_hind', 3.4], [-5, 19, 'enh_hind', 0.5], [12, 23, 'enh_stag', 4.6], [3, 26, 'enh_hind', 2]]) onGround(f, p, s + ds, k * (f.half + d), { rot: r });
      f.reserve(s - 10, s + 18, k > 0 ? f.half + 2 : -40, k > 0 ? 40 : -f.half - 2);
    },
    lochan(f) {
      for (let i = 0; i < 9; i++) {
        const s = f.at + i * 9;
        for (let d = f.half + 12; d < 90; d += 3) {
          if (f.groundY(s, -d) > f.level - 0.3) continue;
          if (i % 2) f.build((b) => duck(b, { drake: i % 4 === 1 }), s, -(d + 3 + f.rnd() * 6), { y: f.level, rot: f.rnd() * 6 });
          f.build((b) => reeds(b, f.rnd), s, -(d - 1.4), { y: f.groundY(s, -(d - 1.4)) });
          break;
        }
      }
    },
    peats(f) {
      for (let i = 0; i < 3; i++) {
        const s = f.at + i * 12, d = f.half + 8 + i * 1.5;
        f.build((b) => peats(b, f.rnd), s, d, { rot: f.heading(s) + PI / 2, y: f.groundY(s, d) });
      }
      f.build((b) => person(b, { coat: '#5a4a34', legs: '#33302a', hat: 'cap', hatColour: '#4a4438', arms: 'front' }), f.at + 4, f.half + 6.5, { face: 'road', y: f.groundY(f.at + 4, f.half + 6.5) });
      f.reserve(f.at - 8, f.at + 32, f.half + 4, f.half + 14);
    },
    sheepfold(f) {
      const s = f.at, d = f.half + 13;
      for (let a = 0; a < 16; a++) {
        const t = (a / 16) * TAU;
        if (a === 12) continue;
        onGround(f, 'enh_wall', s + Math.cos(t) * 9, d + Math.sin(t) * 9, { rot: f.heading(s) - t, scale: [0.46, 1, 1] });
      }
      for (let i = 0; i < 18; i++) { const a = f.rnd() * TAU, r = Math.sqrt(f.rnd()) * 7.4; onGround(f, i % 3 ? 'enh_sheep' : 'enh_sheepg', s + Math.cos(a) * r, d + Math.sin(a) * r, { rot: f.rnd() * TAU }); }
      f.build((b) => {
        person(b, { coat: '#4a5a34', legs: '#3a342a', hat: 'cap', hatColour: '#5a5040' });
        b.beam(V(0.34, 0, 0.1), V(0.28, 1.45, 0.06), 0.035, 'wood#6a4a2a');
        figure(b, 'dog', { options: { collie: true }, coat: 'collie', x: -0.9, z: 0.2, scale: 0.84 });
      }, s - 6, f.half + 8.5, { face: 'road', y: f.groundY(s - 6, f.half + 8.5) });
      f.reserve(s - 12, s + 12, d - 11, d + 11);
    },
    distillery(f) {
      const s = f.at + 14, d = f.half + 20;
      f.build((b) => distillery(b, f.rnd, malt), s, d, { face: 'road', y: road(f, s) - 0.2 });
      f.reserve(s - 26, s + 26, f.half + 2, d + 12);
    },
    castle(f) {
      const s = f.at, d = -(f.half + 74), y = f.level;
      f.build((b) => hislet(b, kit.rng(61), 30, 21, 3.4), s, d, { y, face: 'road' });
      f.build((b) => hcastle(b), s, d, { y: y + 2.9, rot: PI / 2 - 0.5 });
      // the arched bridge from the shore
      const foot = f.half + 17, len = -d - 18 - foot;
      f.build((b) => hbridge(b, len, 3.4), s + 4, -(foot + len / 2), { y: y - 0.1 });
      f.build((b) => { for (let i = 0; i < 6; i++) b.box(-3.5 + i * 0.6, 0, -1.4, -2.9 + i * 0.6, 3.3 - i * 0.52, 1.4, 'rubble#8f877a'); }, s + 4, -(foot - 0.2), { y: y - 0.2, rot: 0 });
      const glow = fx.glows(f, [[s - 8, d + 8, y + 8], [s + 6, d + 6, y + 6], [s, d + 12, y + 7]], { colour: '#ffb864', size: 7 });
      return { setNight: glow };
    },
    moorings(f) {
      const s = f.at;
      for (let x = 0; x < 9; x++) f.build((b) => {
        b.box(-1.2, 0.3, -1.4, 1.2, 0.45, 1.4, 'wood#7a6248', { bottom: true });
        for (const k of [-1.05, 1.05]) b.cyl(k, -2, 1.2, 0.12, 0.11, 2.9, 'wood#4a3a2a', { seg: 7 });
      }, s, -(14 + x * 2.4), { y: f.level + 0.15 });
      for (let i = 0; i < 6; i++) f.put(i % 2 ? 'enh_boat' : 'enh_boat2', s - 9 + i * 4.4 + (i > 2 ? 6 : 0), -(21 + f.rnd() * 14), { rot: f.rnd() * 6, y: f.level - 0.04 });
      for (let i = 0; i < 4; i++) f.put('enh_creels', s - 8 + i * 4, -(f.half + 3), { rot: f.rnd() * 6, y: road(f, s) - 0.12 });
    },
    games(f) {
      // the summer Highland games on the flat by the loch head
      const s = f.at + 8, d = f.half + 15, y = f.groundY(s, d);
      f.build((b) => caber(b), s, d - 3, { face: 'road', y });
      const tartan = ['#7a1c22', '#1c3a2a', '#24406a', '#5a2a5a'];
      for (let g = 0; g < 7; g++) {
        const cq = s - 18 + g * 6 + f.rnd() * 3, cd = d + 6.5 + f.rnd() * 3.5, n = 2 + Math.floor(f.rnd() * 3);
        for (let i = 0; i < n; i++) {
          const q = cq + (f.rnd() - 0.5) * 2.6, dd = cd + (f.rnd() - 0.5) * 2.2, kilt = f.rnd() < 0.45;
          const who = { coat: at(f.rnd, ['#34423a', '#6a2a2a', '#b8b0a0', '#2a3a5a', '#3c3c44', '#59633a']), skirt: kilt ? at(f.rnd, tartan) : undefined, legs: kilt ? '#c8967a' : at(f.rnd, ['#2c2f36', '#4a4438', '#33415a']), arms: f.rnd() < 0.12 ? 'wave' : f.rnd() < 0.3 ? 'front' : 'down', hat: f.rnd() < 0.25 ? 'cap' : undefined, hair: at(f.rnd, ['#2a1c12', '#5a3a1c', '#8a5a2a', '#9a9a96', '#14100c']), h: 1.6 + f.rnd() * 0.22 };
          f.build((b) => person(b, who), q, dd, { face: 'road', rot: undefined, y: f.groundY(q, dd) });
        }
      }
      for (let q = s - 20; q < s + 20; q += 4) f.build((b) => {
        for (const x of [-2, 2]) b.cyl(x, -0.2, 0, 0.04, 0.04, 1.2, 'wood#e8e2d2', { seg: 6 });
        b.beam(V(-2, 0.92, 0), V(2, 0.92, 0), 0.035, 'fabric#b89a5a');
      }, q, d + 3.2, { rot: f.heading(q) + PI / 2, y: f.groundY(q, d + 3.2) });
      for (const [ds, c] of [[-16, '#f2efe8'], [0, '#f2efe8'], [17, '#f2efe8']]) f.build((b) => {
        for (const [x, z] of [[-2, -2], [2, -2], [-2, 2], [2, 2]]) b.beam(V(x, 0, z), V(x, 2.2, z), 0.08, 'wood#6a5036');
        b.hip(0, 2.3, 0, 4, 4, 1.4, `fabric${c}`, { over: 0.25 });
        for (let x = -2; x < 2; x += 0.5) b.tri(V(x, 2.2, 2.25), V(x + 0.25, 1.9, 2.25), V(x + 0.5, 2.2, 2.25), 'fabric#9a1f22');
      }, s + ds, d + 12, { face: 'road', y: f.groundY(s + ds, d + 12) });
      for (let i = -2; i <= 3; i++) f.build((b) => flagPole(b, 0, 0, 5, i % 2 ? FLAGS.sco : FLAGS.uk, { w: 1.4 }), s + i * 9, f.half + 4, { y: road(f, s) - 0.2 });
      f.reserve(s - 24, s + 24, f.half + 3, d + 18);
    },
    seals(f) {
      const s = f.at, d = -(f.half + 24);
      f.build((b) => seals(b, f.rnd), s, d, { y: f.level - 0.05 });
      f.build((b) => seals(b, f.rnd), s + 22, d - 9, { y: f.level - 0.25, rot: 2 });
    },
    kirk(f) {
      const s = f.at, d = f.half + 14;
      f.build((b) => {
        kirk(b);
        for (let i = 0; i < 28; i++) {
          const x = -12 + (i % 7) * 1.6 + f.rnd() * 0.4, z = -5 + Math.floor(i / 7) * 2.6;
          b.at(x, 0, z, (f.rnd() - 0.5) * 0.2, () => extrude(b, [[-0.3, -0.2], [0.3, -0.2], [0.3, 0.75], [0.16, 0.95], [-0.16, 0.95], [-0.3, 0.75]], -0.06, 0.06, f.rnd() < 0.5 ? 'stone#8f8c82' : 'stone#77756c'));
        }
      }, s, d, { face: 'road', y: road(f, s) - 0.15 });
      for (let ds = -15; ds <= 15; ds += 8) f.put('enh_wall', s + ds, f.half + 3.6, { rot: f.heading(s + ds) + PI / 2, y: road(f, s) - 0.3 });
      f.reserve(s - 18, s + 18, f.half + 2, d + 10);
    },
    viaduct(f) {
      const s = f.at, ry = road(f, s), x0 = f.roadX(s);
      const curve = (u) => s + 0.0016 * u * u * (u > 0 ? 1 : 0.55);
      const P = (u) => V(f.roadX(curve(u)) - x0 + u - (f.roadX(curve(u)) - f.roadX(s)) * smooth(0, 30, Math.abs(u)), 0, -(curve(u) - s));
      const deck = 21.5;
      const ground = (u) => f.groundY(curve(u), P(u).x + x0 - f.roadX(curve(u))) - ry;
      f.build((b) => viaduct(b, P, { from: -168, to: 168, span: 16, deck, ground }), s, 0, { y: ry }).position.x = x0;
      f.reserve(s - 8, s + 50, -180, -f.half - 4);
      f.reserve(s - 8, s + 50, f.half + 4, 180);
      // the steam train, out on the arches as the car arrives
      const cars = [[parts.enh_coach, 0]];
      const make = (part) => { const m = meshOf(part); m.castShadow = false; f.group.add(m); return m; };
      const loco = f.build((b) => steamLoco(b), s, 0, { y: ry });
      const train = [{ m: loco, back: 0 }];
      for (let i = 0; i < 5; i++) train.push({ m: make(cars[0][0]), back: 21.2 + i * 19.6 });
      const smoke = fx.puffs(f, s, 0, ry + deck + 5, { n: 22, rise: 9, size: 4.6, speed: 0.34, spread: 1.2, drift: -9, opacity: 0.6, colour: '#e8e6e2' });
      const at3 = V();
      const update = ({ t, ds }) => {
        const head = clamp01((ds + 620) / 900) * 300 - 130;
        for (const c of train) {
          const u = head - c.back, p = P(u), q = P(u + 2);
          c.m.position.set(x0 + p.x, ry + deck - 0.22, -(s - f.zero) + p.z);
          c.m.rotation.y = -Math.atan2(q.z - p.z, q.x - p.x);
          c.m.visible = u > -168 && u < 168;
        }
        const lp = P(Math.min(166, head + 3));
        at3.set(x0 + lp.x, ry + deck + 4.2, -(s - f.zero) + lp.z);
        smoke(t, at3);
      };
      update({ t: 0, ds: -500 });
      return { update };
    },
    tower(f) {
      const s = f.at, d = -(f.half + 22);
      f.build((b) => glenTower(b), s, d, { face: 'road', y: road(f, s) - 0.35 });
      for (let ds = -10; ds <= 10; ds += 5) f.build((b) => person(b, { coat: at(f.rnd, ['#b83a2a', '#2a5a8a', '#4a6a3a']), hat: 'beanie', hatColour: '#2a2a2e' }), s + ds, -(f.half + 8 + f.rnd() * 4), { rot: f.rnd() * 6, y: f.groundY(s + ds, -(f.half + 10)) });
      f.reserve(s - 14, s + 14, d - 10, -f.half - 2);
    },
    village(f) {
      const s = f.at, d = f.half + 9;
      boardAt(f, s - 8, -1, place([{ t: 'Port na Creige', size: 0.24 }, { t: 'PLEASE DRIVE SLOWLY', size: 0.14 }]));
      f.put('enh_inn', s + 14, d + 1, { face: 'road', y: road(f, s) - 0.05 });
      f.reserve(s + 5, s + 23, f.half, d + 9);
      f.build((b) => { for (const x of [-2.2, 0, 2.2]) b.at(x, 0, 0, 0, () => bench(b)); }, s + 14, -(f.half + 2.2), { face: 'road', y: road(f, s) - 0.1 });
    },
    tearoom(f) {
      const s = f.at, d = f.half + 9;
      f.put('enh_tea', s, d, { face: 'road', y: road(f, s) - 0.05 });
      f.reserve(s - 7, s + 7, f.half, d + 6);
      for (let k = -1; k <= 1; k++) f.build((b) => {
        b.cyl(0, 0, 0, 0.04, 0.04, 0.72, 'metal#2a2a2c', { seg: 6 }).cyl(0, 0.72, 0, 0.45, 0.45, 0.04, 'wood#8a6a44', { seg: 12 });
        for (const x of [-0.75, 0.75]) b.at(x, 0, 0, x < 0 ? PI / 2 : -PI / 2, () => bench(b));
      }, s + k * 3.4, f.half + 3.6, { face: 'road', y: road(f, s) - 0.1 });
    },
    postbox(f) {
      const s = f.at, y = road(f, s) - 0.1;
      f.build((b) => pillarBox(b), s, f.half + 2.2, { face: 'road', y });
      f.build((b) => phoneBox(b, kit.sign({ w: 0.72, h: 0.13, bg: '#f4f0e2', fg: '#141414', border: '#f4f0e2', lines: [{ t: 'TELEPHONE', size: 0.09 }], lit: 0.8 })), s + 2, f.half + 2.2, { face: 'road', y });
    },
  };

  return {
    parts, populate, events,
    backdrop(b) {
      // near fells in heather and grass, the far peaks bare and blue: broad ice-worn humps, not needles
      const dome = (x, z, k, seed) => { const n = b.fbm(x / k + seed, z / k, 3); return Math.max(0, Math.min(1, n * 1.5 + 0.55)); };
      b.range({ r0: 950, r1: 1600, na: 900, nr: 30, height: (x, z, th, t) => {
        const wx = x + 80 * b.fbm(z / 300, x / 300, 3), wz = z + 80 * b.fbm(x / 300, z / 300 + 7, 3);
        return b.crest(t, x, z) * b.sunGap(th, 0.4) * (24 + 165 * dome(wx, wz, 430, 2) + 22 * b.ridged(wx / 210, wz / 210));
      } }, { rock: '#44463c', rock2: '#57533f', veg: '#46512a', vegLine: 250, vegAmt: 1, haze: 0.26, bump: 1.0, trees: 0 }, -20);
      b.range({ r0: 1800, r1: 2700, na: 900, nr: 36, height: (x, z, th, t) => {
        const wx = x + 150 * b.fbm(z / 420, x / 420, 3), wz = z + 150 * b.fbm(x / 420, z / 420 + 7, 3);
        return b.crest(t, x, z) * b.sunGap(th, 0.35) * (50 + 250 * dome(wx, wz, 760, 9) ** 1.3 + 48 * b.ridged(wx / 340 + 3, wz / 340));
      } }, { rock: '#3f434a', rock2: '#524f48', veg: '#444a2c', vegLine: 265, vegAmt: 0.95, streak: 0.2, haze: 0.45, bump: 1.1, trees: 0 }, -30);
    },
    update({ t }) { fx.update(t); },
  };
}

const MOOR = ['meadow', [0.64, 0.92, 0.48]];
const moorAt = (s, d) => {
  const n = fbm(s / 31 + 5, d / 23), m = fbm(s / 13 + 11, d / 11);
  return n > 0.16 ? ['meadow', [0.58, 0.52, 0.62]] : n < -0.26 ? ['soil', [0.46, 0.39, 0.3]] : m > 0.34 ? ['meadow', [0.76, 0.84, 0.42]] : null;
};
const hground = { land: MOOR, verge: ['meadow', [0.78, 0.96, 0.54]], shore: ['rock', [0.82, 0.78, 0.7]], at: (s, d) => (Math.abs(d) > 8 ? moorAt(s, d) : null), rock: { above: 30, tint: [0.74, 0.75, 0.74] } };
const tufts = [
  { kind: 'enh_heather', per100: 70, d: [5, 40], bias: 1.6, scale: [0.7, 1.5] },
  { kind: 'grass', per100: 42, d: [4, 30], h: [0.3, 0.65], tint: '#8f9a4a' },
  { kind: 'enh_boulder0', per100: 1, d: [6, 70], scale: [0.4, 1.5] },
  { kind: 'enh_boulder1', per100: 1, d: [6, 70], scale: [0.3, 1.1] },
  { kind: 'enh_boulder2', per100: 1, d: [8, 70], scale: [0.5, 1.8] },
  { kind: 'fern', per100: 10, d: [6, 30], h: [0.5, 0.9], tint: '#6f8a2c' },
];

const HIGHLANDS = {
  id: 'gb-highlands',
  country: 'Scotland', name: 'Cao nguyên Scotland', flag: '🏴󠁧󠁢󠁳󠁣󠁴󠁿', continent: 'europe', leftHand: true,
  blurb: 'Glen Coe phủ thạch nam, lâu đài bên hồ loch và chuyến tàu hơi nước qua cầu vòm',
  kind: ['mountain', 'lake', 'highland', 'landmark'],
  season: 'summer',
  road: { lanes: 2, laneWidth: 2.75, shoulder: 0.3, surface: 'asphalt', bend: 0.9, height: hlHeight, markings: { centre: 'dashed-white', edge: 'white' } },
  water: { level: HL_LEVEL, color: '#27333a', mix: 0.6, waves: 0.3 },
  times: { day: 3, sunset: 3, dawn: 2, night: 1 },
  weather: { clear: 3, overcast: 4, rain: 2, storm: 0, snow: 0, fog: 1, drizzle: 1, mist: 2 },
  air: { tint: '#b7c0ca', mix: 0.14, near: 260, far: 1500 },
  traffic: { density: 0.22, mix: { hatch: 3, suv: 2, camper: 2, wagon: 1.5, moto: 1.5, bicycle: 1, pickup: 0.5 } },
  people: { density: 0.08, dress: ['áo khoác chống thấm', 'áo len', 'mũ len', 'ủng đi bộ'], activities: ['đi bộ đường dài', 'chụp ảnh', 'câu cá'] },
  signs: { style: 'uk', name: 'GLEN COE', alt: 'Gleann Comhann', board: { bg: '#f4f2ea', fg: '#141414' } },
  authentic: {
    whitehouse: 'Căn nhà trắng đơn độc dưới sườn núi là hình ảnh quen thuộc của Glen Coe',
    sheep: 'Cừu mặt đen Scotland (Scottish Blackface) thả rông trên đồng hoang và ven đường',
    waterfall: 'Thác nhỏ đổ từ sườn núi sau những cơn mưa ở Cao nguyên',
    piper: 'Người thổi kèn túi mặc váy kilt ở điểm dừng ngắm cảnh Glen Coe',
    cows: 'Bò Highland lông dài màu hung, giống bò bản địa',
    cairn: 'Cairn đá xếp chồng tưởng niệm và đánh dấu đường mòn',
    stonebridge: 'Cầu vòm đá cũ bắc qua sông trong thung lũng',
    stag: 'Hươu đỏ, loài thú lớn nhất của Cao nguyên Scotland',
    lochan: 'Các hồ nhỏ (lochan) trên đầm hoang Rannoch Moor',
    birds: 'Đại bàng vàng lượn trên các đỉnh núi Cao nguyên',
    peats: 'Than bùn cắt thành viên phơi khô, nhiên liệu truyền thống',
    sheepfold: 'Bãi quây cừu bằng đá, người chăn cừu và chó border collie',
    rainbow: 'Cầu vồng rất thường gặp ở thời tiết mưa nắng xen kẽ',
    distillery: 'Lò chưng cất whisky mạch nha với mái thông gió kiểu pagoda của lò sấy',
    castle: 'Lâu đài trên đảo đá giữa hồ biển, nối bờ bằng cầu vòm, theo kiểu Eilean Donan',
    moorings: 'Bến thuyền gỗ, thuyền nhỏ và lồng bẫy tôm (creel)',
    games: 'Đại hội thể thao Highland mùa hè với môn tung cột gỗ caber',
    seals: 'Hải cẩu nằm phơi nắng trên đá ở các hồ biển bờ tây',
    kirk: 'Nhà thờ nhỏ bằng đá (kirk) với nghĩa trang cổ',
    viaduct: 'Cầu cạn Glenfinnan 21 vòm và tàu hơi nước chạy mùa hè',
    tower: 'Tháp tưởng niệm Glenfinnan ở đầu hồ Loch Shiel',
    village: 'Làng chài nhà trắng nhìn ra hồ biển',
    tearoom: 'Quán trà ven đường ở làng Cao nguyên',
    postbox: 'Hộp thư đỏ và bốt điện thoại đỏ ở làng quê Anh',
    lighthouse: 'Ngọn hải đăng trắng ở cửa hồ biển bờ tây',
    boats: 'Thuyền đánh cá trên hồ biển',
  },
  route: {
    length: 6900, limit: 64,
    zones: [{ from: 0, limit: 64 }, { from: 5600, limit: 48 }],
    blend: 160,
    segments: [
      { at: 0, id: 'glen', name: 'Thung lũng Glen Coe', terrain: sides(mountains({ height: 190, from: 26, reach: 300, scale: 170, foot: 3 }), mountains({ height: 160, from: 22, reach: 250, scale: 140, foot: 4 })), ground: hground, plants: tufts },
      { at: 1650, id: 'moor', name: 'Đầm hoang Rannoch', terrain: sides(moorLand), ground: { ...hground, shore: ['meadow', [0.62, 0.66, 0.4]], rock: { above: 24, tint: [0.8, 0.8, 0.78] } }, plants: [...tufts, { kind: 'enh_scots', per100: 0.7, d: [45, 140], scale: [0.6, 1] }, { kind: 'enh_boulder3', per100: 3, d: [6, 60], scale: [0.5, 1.6] }] },
      {
        at: 2750, id: 'loch', name: 'Hồ Loch Duich', terrain: sides(lake({ from: 11, shore: 9, width: 330, depth: 6, far: 150, farScale: 160 }), mountains({ height: 130, from: 24, reach: 240, scale: 130, foot: 4 })), ground: hground,
        plants: [...tufts, { kind: 'enh_scots', per100: 7, d: [14, 90], side: 'right', scale: [0.8, 1.35] }, { kind: 'enh_birch', per100: 6, d: [9, 44], side: 'right', scale: [0.7, 1.2] }, { kind: 'fir', per100: 5, d: [40, 110], side: 'right', h: [9, 15] }, { kind: 'bush', per100: 4, d: [6, 14], side: 'left', h: [0.8, 1.8], tint: '#c8a832' }],
      },
      {
        at: 4250, id: 'viaduct', name: 'Glenfinnan · Loch Shiel', terrain: sides(flat({ drop: 0.3, rough: 0.6 }), hills({ amp: 8, from: 40, reach: 120, rise: 14 })), ground: hground,
        plants: [...tufts.slice(0, 2), { kind: 'fir', per100: 9, d: [44, 160], h: [10, 17] }, { kind: 'enh_birch', per100: 6, d: [9, 34], scale: [0.7, 1.2] }, { kind: 'enh_scots', per100: 2, d: [20, 60], scale: [0.8, 1.2] }, { kind: 'bush', per100: 4, d: [7, 30], h: [1, 2.2] }],
      },
      {
        at: 5550, id: 'village', name: 'Làng chài Port na Creige', pavement: 1.6, terrain: sides(lake({ from: 7, shore: 6, width: 380, depth: 5, far: 120, farScale: 150 }), mountains({ height: 90, from: 30, reach: 220, scale: 120, foot: 5 })),
        ground: { pave: ['paving', [0.66, 0.64, 0.6]], land: ['meadow', [0.8, 1, 0.55]], verge: ['meadow', [0.8, 0.95, 0.55]], shore: ['rock', [0.82, 0.78, 0.7]], rock: { above: 30 } },
        plants: [{ kind: 'grass', per100: 30, d: [6, 30], h: [0.3, 0.6] }, { kind: 'enh_birch', per100: 4, d: [22, 60], side: 'right', scale: [0.7, 1.1] }, { kind: 'enh_scots', per100: 4, d: [30, 110], side: 'right', scale: [0.8, 1.2] }],
      },
    ],
    events: [
      { at: 140, span: 16, kind: 'whitehouse', name: 'Nhà trắng Glen Coe', clear: [-30, -5] },
      { at: 330, span: 40, kind: 'sheep', name: 'Đàn cừu mặt đen' },
      { at: 540, span: 20, kind: 'waterfall', name: 'Thác trên sườn núi', params: { side: 1 }, lead: 800, trail: 200 },
      { at: 760, span: 8, kind: 'piper', name: 'Người thổi kèn túi', clear: [-12, -3] },
      { at: 940, span: 30, kind: 'cows', name: 'Bò Highland', params: { side: -1 } },
      { at: 1130, span: 8, kind: 'cairn', name: 'Cairn tưởng niệm', clear: [4, 11] },
      { at: 1330, span: 10, kind: 'stonebridge', name: 'Cầu đá cổ' },
      { at: 1520, span: 16, kind: 'stag', name: 'Đàn hươu đỏ', params: { side: 1 } },
      { at: 1760, span: 80, kind: 'lochan', name: 'Hồ nhỏ trên đầm hoang' },
      { at: 1950, kind: 'birds', name: 'Đại bàng vàng', params: { count: 3, d: -70, height: 55, color: '#3a2a1c', size: 2.2 } },
      { at: 2100, span: 30, kind: 'peats', name: 'Bãi than bùn' },
      { at: 2330, span: 24, kind: 'sheepfold', name: 'Bãi quây cừu' },
      { at: 2520, kind: 'rainbow', name: 'Cầu vồng Cao nguyên' },
      { at: 2720, span: 36, kind: 'distillery', name: 'Lò whisky' },
      { at: 3040, span: 20, kind: 'castle', name: 'Lâu đài trên đảo đá', lead: 1100, trail: 250, clear: [-120, -5] },
      { at: 3320, span: 20, kind: 'moorings', name: 'Bến thuyền', clear: [-20, -4] },
      { at: 3580, span: 26, kind: 'games', name: 'Đại hội Highland', clear: [4, 30] },
      { at: 3830, span: 24, kind: 'seals', name: 'Hải cẩu' },
      { at: 4060, span: 14, kind: 'kirk', name: 'Nhà thờ đá' },
      { at: 4310, span: 24, kind: 'cows', name: 'Bò Highland bên đường', params: { side: 1 } },
      { at: 4580, span: 24, kind: 'sheep', name: 'Cừu gặm cỏ' },
      { at: 4860, span: 40, kind: 'viaduct', name: 'Cầu cạn Glenfinnan', lead: 1300, trail: 250 },
      { at: 5120, span: 12, kind: 'tower', name: 'Tháp Glenfinnan', clear: [-34, -4] },
      { at: 5380, span: 16, kind: 'stag', name: 'Hươu ven rừng', params: { side: -1 } },
      { at: 5640, span: 24, kind: 'village', name: 'Làng chài', clear: [3, 20] },
      { at: 5820, span: 40, kind: 'moorings', name: 'Thuyền và lồng tôm' },
      { at: 6030, span: 8, kind: 'postbox', name: 'Hộp thư đỏ' },
      { at: 6200, span: 12, kind: 'tearoom', name: 'Quán trà', clear: [3, 18] },
      { at: 6420, span: 30, kind: 'seals', name: 'Hải cẩu trên đá' },
      { at: 6650, kind: 'lighthouse', name: 'Hải đăng', params: { d: -150 } },
    ],
  },
  init: highlandInit,
};

/* ============================================================================================
   THE DUTCH BULB COUNTRY in April: stripes of tulips and hyacinths around Lisse, a brick village
   on its canal, windmills in the polder, the sea dike of the IJsselmeer and the bulb farms.
   ============================================================================================ */
const BLOOM = ['#d8141f', '#ffc800', '#ee5f96', '#64207e', '#f4efe0', '#f06a10', '#b3102c', '#f6a0b8'];

// eight metres of one planted bed along z: the flower cups take the instance colour
function tulipBed(b, rnd, far) {
  const cup = { l: 'fabric', c: '#ffffff', tint: true, glow: 0.03 };
  b.quad(V(-1.15, 0.03, 4), V(1.15, 0.03, 4), V(1.15, 0.03, -4), V(-1.15, 0.03, -4), 'leaf#4f7a2c');
  if (far) {
    b.quad(V(-1.05, 0.34, 4), V(1.05, 0.34, 4), V(1.05, 0.34, -4), V(-1.05, 0.34, -4), cup);
    for (const k of [-1, 1]) b.quad(V(k * 1.15, 0.03, 4), V(k * 1.15, 0.03, -4), V(k * 1.05, 0.34, -4), V(k * 1.05, 0.34, 4), cup, { double: true });
    b.quad(V(-1.15, 0.03, 4), V(1.15, 0.03, 4), V(1.05, 0.34, 4), V(-1.05, 0.34, 4), cup, { double: true });
    return;
  }
  for (let i = 0; i < 34; i++) {
    const x = (rnd() - 0.5) * 2.1, z = (rnd() - 0.5) * 7.8;
    b.blade(V(x - 0.07, 0, z), V(x + 0.07, 0, z + 0.05), V(x + (rnd() - 0.5) * 0.14, 0.2 + rnd() * 0.08, z), 'leaf#679a36');
  }
  // the mass of bloom seen between the single cups
  for (const x of [-0.72, 0, 0.72]) b.quad(V(x - 0.19, 0.29, 4), V(x + 0.19, 0.29, 4), V(x + 0.19, 0.29, -4), V(x - 0.19, 0.29, -4), cup);
  // closed egg-shaped cups on three sides, scattered so that no grid shows
  for (let i = 0; i < 100; i++) {
    const x = (((i % 5) + 0.5) / 5 - 0.5) * 2.1 + (rnd() - 0.5) * 0.4, z = -4 + (i / 100) * 8 + (rnd() - 0.5) * 0.5, h = 0.3 + rnd() * 0.1, r = 0.07 + rnd() * 0.02, a = rnd() * TAU;
    const low = V(x, h - 0.03, z), tip = V(x + (rnd() - 0.5) * 0.04, h + 0.17, z);
    const ring = [0, 1, 2].map((k) => V(x + Math.cos(a + (k * TAU) / 3) * r, h + 0.07, z + Math.sin(a + (k * TAU) / 3) * r));
    for (let k = 0; k < 3; k++) { const p = ring[k], q = ring[(k + 1) % 3]; b.tri(q, p, tip, cup); b.tri(p, q, low, cup); }
  }
}

// gable shapes of the old Dutch house front
const GABLES = {
  step: (hw, h) => { const pts = [[-hw, 0], [hw, 0]]; const n = 4; for (let i = 0; i < n; i++) { const x = hw - (i * (hw - 0.55)) / n, y = (h * (i + 1)) / (n + 0.6); pts.push([x, y], [x - (hw - 0.55) / n, y]); } pts.push([0.55, h], [-0.55, h]); for (let i = n - 1; i >= 0; i--) { const x = hw - (i * (hw - 0.55)) / n, y = (h * (i + 1)) / (n + 0.6); pts.push([-x + (hw - 0.55) / n, y], [-x, y]); } return pts; },
  bell: (hw, h) => [[-hw, 0], [hw, 0], [hw * 0.92, h * 0.16], [hw * 0.62, h * 0.3], [hw * 0.54, h * 0.62], [hw * 0.5, h * 0.82], [hw * 0.28, h * 0.97], [0, h * 1.03], [-hw * 0.28, h * 0.97], [-hw * 0.5, h * 0.82], [-hw * 0.54, h * 0.62], [-hw * 0.62, h * 0.3], [-hw * 0.92, h * 0.16]],
  neck: (hw, h) => [[-hw, 0], [hw, 0], [hw * 0.45, h * 0.3], [hw * 0.42, h * 0.8], [0, h * 1.1], [-hw * 0.42, h * 0.8], [-hw * 0.45, h * 0.3]],
  point: (hw, h) => [[-hw, 0], [hw, 0], [0, h]],
};
function dutchHouse(b, rnd, { w = 5.4, floors = 2, shape = 'bell', brick = '#8a4a34', door = '#1f4a38', sign } = {}) {
  const d = 8, zf = d / 2, fh = 2.9, H = 0.4 + floors * fh, wall = `brick${brick}`, white = 'paint#f4f1e8';
  b.box(-w / 2 - 0.02, -1.2, -d / 2, w / 2 + 0.02, 0.4, zf + 0.02, 'brick#4a3428');
  b.facade({ x0: -w / 2, x1: w / 2, y0: 0.4, z: zf, floors: 1, fh, bays: 3, wall, win: 'window', ww: 0.74, wh: 0.66, frame: white, door: rnd() < 0.5 ? 0 : 2, doorFill: `door${door}`, cornice: false });
  if (floors > 1) b.facade({ x0: -w / 2, x1: w / 2, y0: 0.4 + fh, z: zf, floors: floors - 1, fh, bays: 3, wall, win: 'window', ww: 0.66, wh: 0.7, frame: white, cornice: false });
  b.box(-w / 2, H - 0.06, zf - 0.04, w / 2, H + 0.14, zf + 0.14, white);
  const hw = w / 2, rise = shape === 'point' ? 2.6 : 3.1;
  const outline = GABLES[shape](hw, rise).map(([x, y]) => [x, H + 0.14 + y]);
  extrude(b, outline, zf - 0.28, zf, wall, { side: white });
  for (let i = 1; i < outline.length; i++) { const [x0, y0] = outline[i], [x1, y1] = outline[(i + 1) % outline.length]; if (shape !== 'step' || y0 === y1) b.beam(V(x0, y0, zf + 0.03), V(x1, y1, zf + 0.03), 0.1, white); }
  win(b, 0, H + 0.55, zf, 0.95, 1.15, { frame: white, cross: true });
  // hoist beam at the top of the gable
  b.box(-0.07, H + rise * 0.8, zf, 0.07, H + rise * 0.8 + 0.14, zf + 0.55, 'wood#3a2c20');
  b.at(0, 0, -0.14, PI / 2, () => b.gable(0, H, 0, d - 0.3, w, shape === 'point' ? 2.6 : 2.2, 'darktile#4a3a34', { over: 0.05, wall }));
  for (const s of [-1, 1]) b.quad(V(s * hw, 0.4, s * zf), V(s * hw, 0.4, -s * zf), V(s * hw, H, -s * zf), V(s * hw, H, s * zf), wall);
  b.quad(V(hw, 0.4, -zf), V(-hw, 0.4, -zf), V(-hw, H, -zf), V(hw, H, -zf), wall);
  sideWindows(b, w, Array.from({ length: floors }, (_, k) => [1.1 + k * fh, 1.45]), white, [-1.6, 1.7]);
  if (rnd() < 0.7) for (const x of [-w / 3, w / 3]) flowers(b, x, 1.05, zf + 0.04, 0.9, rnd, { heads: [at(rnd, BLOOM), '#f4efe0'], n: 16 });
  b.box(-0.8, -0.1, zf, 0.8, 0.14, zf + 0.6, 'stone#8d877a');
  if (sign) b.sign(sign, 0, 0.4 + fh, zf + 0.16, { width: w - 1.2, back: false });
}

// village church: brick tower with a tall slate spire, and the nave behind
function dutchChurch(b) {
  const wall = 'brick#8a4e38', trim = 'stone#cfc6b2', slate = 'darktile#3f4550';
  b.box(-3.4, -1, -3.4, 3.4, 19, 3.4, wall);
  for (const y of [6, 12.5, 19]) b.box(-3.6, y, -3.6, 3.6, y + 0.3, 3.6, trim);
  for (let k = 0; k < 4; k++) b.at(0, 0, 0, (k * PI) / 2, () => {
    b.quad(V(-0.6, 8, 3.43), V(0.6, 8, 3.43), V(0.6, 11, 3.43), V(-0.6, 11, 3.43), { l: 'archwindow', cell: 4 });
    b.quad(V(-0.8, 14.2, 3.43), V(0.8, 14.2, 3.43), V(0.8, 17.4, 3.43), V(-0.8, 17.4, 3.43), 'shutters#2a3a2e');
    b.mesh(new THREE.CircleGeometry(0.85, 24).translate(0, 4.6, 3.44), 'paint#1c2440');
    b.mesh(new THREE.TorusGeometry(0.85, 0.09, 6, 24).translate(0, 4.6, 3.46), 'metal#c9a23a');
    b.beam(V(0, 4.6, 3.48), V(0.1, 5.2, 3.48), 0.07, 'metal#d8b84a').beam(V(0, 4.6, 3.48), V(0.55, 4.45, 3.48), 0.06, 'metal#d8b84a');
    extrude(b, [[-3.4, 19.3], [3.4, 19.3], [0, 22]], 3.1, 3.4, wall);
  });
  b.lathe(0, 19.3, 0, [[3.6, 0], [2.1, 3.2], [1.5, 4.4], [0.04, 17]], slate, { seg: 8, flat: true });
  b.cyl(0, 36, 0, 0.06, 0.03, 2, 'metal#c9a23a', { seg: 5 });
  blob(b, 0, 36.6, 0, 0.25, 0.25, 0.25, 'metal#c9a23a', { small: true });
  blob(b, 0.3, 37.8, 0, 0.45, 0.22, 0.06, 'metal#c9a23a', { small: true }); // weathercock
  b.box(-5, -1, -17, 5, 8, -3.4, wall);
  b.at(0, 0, -10.2, PI / 2, () => b.gable(0, 8, 0, 13.6, 10, 5.4, slate, { over: 0.2, wall }));
  for (const z of [-14.5, -10.5, -6.5]) for (const k of [-1, 1]) b.at(k * 5, 0, z, (k * PI) / 2, () => b.quad(V(-0.8, 2, 0.04), V(0.8, 2, 0.04), V(0.8, 6.2, 0.04), V(-0.8, 6.2, 0.04), { l: 'archwindow', cell: 6 }));
  b.quad(V(-1, 0, 3.44), V(1, 0, 3.44), V(1, 2.9, 3.44), V(-1, 2.9, 3.44), 'door#2a3a2a');
}

// smock windmill of the polder: brick foot, thatched eight-sided body, rounded cap (sails apart)
const MILL_HUB = { y: 17.2, z: 4.6 };
function millBody(b, rnd) {
  const thatch = 'thatch#8a7448', white = 'paint#f2efe6', green = 'paint#1f4a34';
  b.lathe(0, -1, 0, [[5.4, 0], [5.1, 3.6]], 'brick#8a4a34', { seg: 8, flat: true });
  b.lathe(0, 2.6, 0, [[5.3, 0], [5.3, 0.3], [4.9, 0.4]], white, { seg: 8, flat: true });
  b.lathe(0, 3, 0, [[4.9, 0], [3.9, 4], [3.0, 9], [2.55, 13]], thatch, { seg: 8, flat: true });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    let prev = V(Math.sin(a) * 4.92, 3, Math.cos(a) * 4.92);
    for (const [r, y] of [[3.92, 7], [3.02, 12], [2.57, 16]]) { const p = V(Math.sin(a) * r, y, Math.cos(a) * r); b.beam(prev, p, 0.16, 'wood#4a3a28'); prev = p; }
  }
  b.at(0, 0, 0, PI / 8, () => {
    const front = 4.55;
    win(b, 0, 4.1, front - 0.25, 1.0, 1.1, { frame: white, cross: true });
    for (const k of [-1, 1]) b.at(0, 0, 0, k * PI / 2, () => win(b, 0, 6.6, 3.55, 0.8, 0.9, { frame: white, cross: true }));
    b.quad(V(-0.7, 0, 4.82), V(0.7, 0, 4.82), V(0.7, 2.2, 4.75), V(-0.7, 2.2, 4.75), `door#1f4a34`);
    b.box(-0.85, 2.2, 4.6, 0.85, 2.38, 4.95, white);
  });
  // cap
  b.lathe(0, 16, 0, [[2.75, 0], [2.85, 0.5], [2.3, 1.7], [1.3, 2.7], [0.05, 3.1]], 'thatch#6e5a38', { seg: 14 });
  b.lathe(0, 15.9, 0, [[2.9, 0], [2.9, 0.22]], white, { seg: 14 });
  b.box(-1.2, 16.1, 2.0, 1.2, 18.4, 3.4, green);
  extrude(b, [[-1.3, 18.4], [1.3, 18.4], [0, 19.2]], 2.0, 3.5, white);
  b.beam(V(0, MILL_HUB.y, 2.6), V(0, MILL_HUB.y, MILL_HUB.z + 0.2), 0.45, 'wood#3a2c20');
  // tail pole and braces down to the winch wheel
  b.beam(V(0, 16.6, -2.4), V(0, 1.2, -8.2), 0.28, 'wood#4a3a28');
  for (const k of [-1, 1]) b.beam(V(k * 2.4, 16.2, -0.6), V(k * 0.2, 4.5, -6.9), 0.16, 'wood#4a3a28');
  b.mesh(new THREE.TorusGeometry(0.75, 0.07, 6, 16).rotateY(PI / 2).translate(0, 1.3, -8.3), 'wood#4a3a28');
}
// four lattice sails with furled canvas, turning about +z, centred on the hub
function millSails(b) {
  const wood = 'wood#5a4630', L = 13;
  for (let k = 0; k < 4; k++) {
    const a = (k * PI) / 2 + 0.35, u = V(Math.cos(a), Math.sin(a), 0), s = V(-u.y, u.x, 0);
    const P = (r, o, z = 0) => u.clone().multiplyScalar(r).addScaledVector(s, o).setZ(z);
    b.beam(P(0, 0), P(L, 0), 0.3, wood);
    for (let r = 2.2; r <= L; r += 0.62) b.beam(P(r, -0.45, 0.06), P(r, 2.0, 0.06), 0.07, wood);
    for (const o of [-0.45, 0.8, 2.0]) b.beam(P(2.2, o, 0.06), P(L, o, 0.06), 0.09, wood);
    b.quad(P(2.3, 0.15, 0.1), P(L - 0.1, 0.15, 0.1), P(L - 0.1, 0.95, 0.1), P(2.3, 0.95, 0.1), 'fabric#cfc4a8', { double: true });
  }
  b.mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.6, 10).rotateX(PI / 2), 'metal#2a2c2e');
}

// the white counter-weighted drawbridge of Dutch canals; spans along x
function drawbridge(b, span = 9) {
  const white = 'paint#f0ede4', dark = 'paint#2a3a2e';
  b.box(-span / 2 - 1.5, -2.4, -2.4, -span / 2, 0.1, 2.4, 'brick#8a4a34').box(span / 2, -2.4, -2.4, span / 2 + 1.5, 0.1, 2.4, 'brick#8a4a34');
  b.box(-span / 2, -0.1, -1.7, span / 2, 0.12, 1.7, 'wood#7a6248', { bottom: true });
  for (let x = -span / 2; x < span / 2; x += 0.45) b.box(x, 0.12, -1.7, x + 0.36, 0.17, 1.7, 'wood#8a7456');
  for (const z of [-1.75, 1.75]) {
    b.railing(V(-span / 2, 0.1, z), V(span / 2, 0.1, z), 1.0, white, { gap: 0.75 });
    b.box(-span / 2 - 0.35, 0, z - 0.14, -span / 2 - 0.05, 5.2, z + 0.14, white);
    b.beam(V(-span / 2 - 3.2, 4.4, z), V(1.0, 6.6, z), 0.24, white);
    b.beam(V(-span / 2 - 0.2, 5.2, z), V(-span / 2 - 0.2, 5.55, z), 0.2, white);
    for (const [x0, y0, x1] of [[1.0, 6.6, span / 2 - 1.2]]) b.beam(V(x0, y0, z), V(x1, 0.2, z), 0.035, 'metal#33363a');
    b.box(-span / 2 - 3.6, 3.8, z - 0.3, -span / 2 - 2.7, 4.7, z + 0.3, dark);
  }
  b.beam(V(-span / 2 - 0.2, 5.2, -1.75), V(-span / 2 - 0.2, 5.2, 1.75), 0.2, white);
}

// stolp farmhouse: a low square of brick under one great pyramid of thatch and tile
function stolp(b, rnd) {
  const wall = 'brick#8a4e38', white = 'paint#f2efe6';
  b.box(-8, -1, -8, 8, 3, 8, wall);
  for (let k = 0; k < 4; k++) b.at(0, 0, 0, (k * PI) / 2, () => {
    for (let x = -6; x <= 6; x += 3) if (k || Math.abs(x) > 1) win(b, x, 0.9, 8, 1.2, 1.3, { frame: white, cross: true, shutter: 'paint#1f4a34' });
  });
  b.quad(V(-0.8, 0, 8.04), V(0.8, 0, 8.04), V(0.8, 2.3, 8.04), V(-0.8, 2.3, 8.04), 'door#1f4a34');
  b.box(-8.4, 2.95, -8.4, 8.4, 3.15, 8.4, white);
  const c = (r, y) => [V(-r, y, r), V(r, y, r), V(r, y, -r), V(-r, y, -r)];
  const lv = [[8.7, 3.1], [6.2, 6.0], [3.4, 9.2], [0.3, 12.4]];
  for (let j = 0; j < 3; j++) { const a = c(...lv[j]), e = c(...lv[j + 1]); for (let i = 0; i < 4; i++) b.quad(a[i], a[(i + 1) % 4], e[(i + 1) % 4], e[i], j === 0 ? 'darktile#57423a' : 'thatch#86704a'); }
  extrude(b, [[-2.6, 3.1], [2.6, 3.1], [2.6, 4.6], [0, 6.6], [-2.6, 4.6]], 6.8, 8.45, wall, { side: white });
  win(b, 0, 3.6, 8.45, 1.6, 1.4, { frame: white, cross: true });
  chimney(b, 0, 11.6, 0, { w: 0.9, d: 0.9, h: 1.3, mat: wall });
}

function greenhouse(b, len = 24) {
  const frame = 'paint#e8ece8', glass = { l: 'glass', c: '#c8dcd8', glow: 0.05 };
  for (let bay = 0; bay < 3; bay++) {
    const x = -6 + bay * 6;
    b.at(x, 0, 0, 0, () => {
      for (const z of [-len / 2, len / 2]) {
        b.quad(V(-3, 0.5, z), V(3, 0.5, z), V(3, 3, z), V(-3, 3, z), glass, { double: true });
        b.tri(V(-3, 3, z), V(3, 3, z), V(0, 4.3, z), glass); b.tri(V(3, 3, z), V(-3, 3, z), V(0, 4.3, z), glass);
      }
      b.quad(V(-3, 3, len / 2), V(0, 4.3, len / 2), V(0, 4.3, -len / 2), V(-3, 3, -len / 2), glass, { double: true });
      b.quad(V(0, 4.3, len / 2), V(3, 3, len / 2), V(3, 3, -len / 2), V(0, 4.3, -len / 2), glass, { double: true });
      for (let z = -len / 2; z <= len / 2; z += 2.4) {
        b.beam(V(-3, 0, z), V(-3, 3, z), 0.09, frame).beam(V(-3, 3, z), V(0, 4.3, z), 0.07, frame).beam(V(0, 4.3, z), V(3, 3, z), 0.07, frame).beam(V(3, 3, z), V(3, 0, z), 0.09, frame);
      }
      b.beam(V(0, 4.32, -len / 2), V(0, 4.32, len / 2), 0.12, frame).beam(V(-3, 3, -len / 2), V(-3, 3, len / 2), 0.12, frame);
    });
  }
  b.box(-9, -0.5, -len / 2, 9, 0.5, len / 2, 'brick#8a4e38', { top: false });
}

function flowerStand(b, rnd, sign) {
  b.box(-1.7, 0.55, -0.45, 1.7, 0.68, 0.45, 'wood#8a6a48', { bottom: true });
  for (const x of [-1.55, 1.55]) for (const z of [-0.35, 0.35]) b.beam(V(x, 0, z), V(x, z < 0 ? 2.3 : 2.0, z), 0.08, 'wood#6a5036');
  b.quad(V(-1.9, 2.0, 0.6), V(1.9, 2.0, 0.6), V(1.9, 2.35, -0.55), V(-1.9, 2.35, -0.55), 'wood#8a6a48', { double: true });
  for (let i = 0; i < 9; i++) {
    const x = -1.4 + i * 0.35, c = `fabric${BLOOM[(i * 3) % BLOOM.length]}`;
    b.cyl(x, 0.68, 0.1, 0.11, 0.14, 0.3, 'metal#8a9298', { seg: 8, cap: false });
    for (let k = 0; k < 14; k++) {
      const p = V(x + (rnd() - 0.5) * 0.24, 1.08 + rnd() * 0.2, 0.1 + (rnd() - 0.5) * 0.24);
      b.blade(V(x, 0.82, 0.1), V(x + 0.02, 0.82, 0.1), p, 'leaf#4f7a2c');
      b.tri(p.clone().add(V(-0.045, 0.07, 0)), p.clone().add(V(0, -0.02, 0)), p.clone().add(V(0.045, 0.07, 0)), c);
      b.tri(p.clone().add(V(0, 0.07, -0.045)), p.clone().add(V(0, -0.02, 0)), p.clone().add(V(0, 0.07, 0.045)), c);
    }
  }
  if (sign) b.sign(sign, 0, 1.75, 0.52, { width: 2.4, back: true, edge: 'wood#6a5036' });
}

// street organ on its cart, painted front with figures and pipes
function barrelOrgan(b, rnd, sign) {
  const red = 'paint#a8202a', cream = 'paint#efe4c4', gold = 'metal#d4af37', blue = 'paint#2a5a8a';
  b.box(-1.7, 0.6, -0.6, 1.7, 2.9, 0.6, blue);
  b.box(-1.85, 2.9, -0.7, 1.85, 3.1, 0.7, cream);
  extrude(b, [[-1.6, 3.1], [1.6, 3.1], [1.0, 3.5], [0.4, 3.9], [-0.4, 3.9], [-1.0, 3.5]], 0.35, 0.6, red, { side: gold });
  for (const x of [-1.15, 0, 1.15]) {
    extrude(b, [[x - 0.45, 1.0], [x + 0.45, 1.0], [x + 0.45, 2.3], [x + 0.28, 2.6], [x, 2.72], [x - 0.28, 2.6], [x - 0.45, 2.3]], 0.58, 0.64, x ? cream : red, { side: gold });
    if (x) for (let i = 0; i < 6; i++) b.cyl(x - 0.3 + i * 0.12, 1.15, 0.68, 0.045, 0.045, 0.7 + (i % 3) * 0.2, gold, { seg: 7 });
  }
  person(b, { x: 0, y: 1.3, z: 0.7, h: 0.75, coat: '#2a5a8a', legs: '#f0ece0', arms: 'wave', hat: 'cap', hatColour: '#a8202a' });
  for (const x of [-1.2, 1.2]) {
    b.mesh(new THREE.TorusGeometry(0.55, 0.08, 6, 18).translate(x, 0.55, 0.7), red);
    for (let i = 0; i < 4; i++) { const a = (i / 4) * PI; b.beam(V(x - Math.cos(a) * 0.52, 0.55 - Math.sin(a) * 0.52, 0.7), V(x + Math.cos(a) * 0.52, 0.55 + Math.sin(a) * 0.52, 0.7), 0.06, cream); }
  }
  if (sign) b.sign(sign, 0, 0.8, 0.72, { width: 1.6, back: false });
  person(b, { x: 2.5, z: 0.3, coat: '#2a2a30', legs: '#3a3a44', hat: 'cap', hatColour: '#22222a', arms: 'front' });
  b.cyl(2.35, 1.0, 0.65, 0.09, 0.11, 0.14, 'metal#b98a2e', { seg: 9 });
}

function cheeseStall(b, rnd) {
  stall(b, ['#d8a020', '#f0ebe0'], (q) => {
    for (let i = 0; i < 10; i++) {
      const x = -1.0 + (i % 5) * 0.5, y = 0.84 + Math.floor(i / 5) * 0.14, z = -0.1 - Math.floor(i / 5) * 0.2;
      q.lathe(x, y, z, [[0.16, 0], [0.23, 0.05], [0.23, 0.11], [0.16, 0.15], [0.01, 0.16]], i % 4 === 3 ? 'paint#b02a1c' : 'paint#e8b028', { seg: 12 });
    }
    person(q, { z: -0.95, coat: '#f2efe8', legs: '#2a3a5a', hat: 'brim', hatColour: '#e8d8a0' });
  }, { w: 2.8 });
}

// a float of the spring flower parade: a great swan and a wooden shoe in blooms
function corsoFloat(b, rnd) {
  const heads = (cx, cy, cz, rx, ry, rz, n, colour) => {
    blob(b, cx, cy, cz, rx * 0.9, ry * 0.9, rz * 0.9, `fabric${colour}`);
    for (let i = 0; i < n; i++) {
      const a = rnd() * TAU, u = rnd() * 2 - 1, q = Math.sqrt(1 - u * u), p = V(cx + Math.cos(a) * q * rx, cy + u * ry, cz + Math.sin(a) * q * rz);
      const s = 0.11;
      b.blade(p.clone().add(V(-s, 0, 0)), p.clone().add(V(s, 0, 0)), p.clone().add(V(0, s * 1.6, rnd() * 0.05)), `fabric${colour}`);
      b.blade(p.clone().add(V(0, 0, -s)), p.clone().add(V(0, 0, s)), p.clone().add(V(rnd() * 0.05, -s * 1.4, 0)), `fabric${colour}`);
    }
  };
  // the deck, banked with rows of colour
  b.box(-6, 0.5, -1.6, 6, 1.1, 1.6, 'paint#2a5a34');
  for (let i = 0; i < 6; i++) for (const z of [-1.6, 1.6]) heads(-5 + i * 2, 0.8, z, 1.0, 0.36, 0.3, 90, ['#d8141f', '#ffc800', '#64207e', '#f4efe0', '#f06a10', '#ee5f96'][i]);
  heads(-2.6, 2.1, 0, 2.3, 1.1, 1.2, 620, '#f4efe0'); // the swan's body
  for (const k of [-1, 1]) heads(-3.2, 2.9, k * 0.8, 1.8, 0.7, 0.3, 200, '#f8f4e8');
  let prev = V(-0.9, 2.3, 0);
  for (const [x, y] of [[0.0, 2.9], [0.35, 3.8], [0.05, 4.7], [0.35, 5.35], [0.95, 5.3]]) {
    for (let k = 0; k < 4; k++) { const p = prev.clone().lerp(V(x, y, 0), k / 4); heads(p.x, p.y, 0, 0.36, 0.36, 0.34, 36, '#f4efe0'); }
    prev = V(x, y, 0);
  }
  limb(b, V(1.05, 5.3, 0), V(1.7, 5.0, 0), 0.18, 0.04, 'fabric#f06a10', 8);
  heads(3.6, 1.8, 0, 1.9, 0.72, 0.95, 380, '#ffc800'); // the clog
  heads(5.2, 2.25, 0, 0.55, 0.45, 0.55, 80, '#ffc800');
  blob(b, 2.9, 2.42, 0, 0.8, 0.14, 0.55, 'fabric#64207e');
  for (const x of [-4.6, 4.6]) for (const z of [-1.4, 1.4]) b.mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.35, 14).rotateX(PI / 2).translate(x, 0.5, z), 'paint#17181a');
  for (const x of [-5.4, 1.2]) person(b, { x, y: 1.1, z: 1.0, coat: '#e8641c', legs: '#f0ece0', arms: 'wave', hat: 'brim', hatColour: '#e8641c' });
}

function tractor(b, rnd, paint = '#2a6a34') {
  const body = `paint${paint}`;
  b.box(-0.55, 0.9, -0.2, 0.55, 1.55, 1.8, body);
  b.box(-0.7, 1.0, -1.5, 0.7, 1.35, -0.2, body);
  for (const x of [-0.72, 0.72]) for (const z of [-1.5, -0.15]) b.beam(V(x, 1.35, z), V(x * 0.92, 2.75, z), 0.07, 'metal#2a2c2e');
  b.box(-0.75, 2.75, -1.6, 0.75, 2.9, 0, body, { bottom: true });
  person(b, { z: -1.0, y: 0.8, pose: 'sit', coat: '#3a5a8a', hat: 'cap', hatColour: '#2a2a2e' });
  b.cyl(0.3, 1.55, 1.2, 0.07, 0.07, 0.9, 'metal#3a3a3a', { seg: 7 });
  for (const k of [-1, 1]) {
    for (const [z, r, w] of [[-1.1, 0.85, 0.45], [1.45, 0.48, 0.3]]) {
      b.mesh(new THREE.CylinderGeometry(r, r, w, 18).rotateZ(PI / 2).translate(k * 0.95, r, z), 'paint#161616');
      b.mesh(new THREE.CylinderGeometry(r * 0.55, r * 0.55, w + 0.02, 12).rotateZ(PI / 2).translate(k * 0.95, r, z), 'paint#d8c030');
    }
  }
  // trailer heaped with crates of bulbs
  b.box(-1.0, 0.75, -5.2, 1.0, 0.95, -2.3, 'wood#8a6a48', { bottom: true });
  b.beam(V(0, 0.85, -2.3), V(0, 1.0, -1.5), 0.09, 'metal#3a3a3a');
  for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) crate(b, -0.45 + j * 0.9, 0.95, -4.8 + i * 0.68, 0.62);
  for (const k of [-1, 1]) b.mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.25, 14).rotateZ(PI / 2).translate(k * 1.05, 0.45, -4.2), 'paint#161616');
}

// white stork on its nest atop a pole
function storkNest(b, rnd) {
  b.cyl(0, -0.3, 0, 0.16, 0.11, 7.3, 'wood#6a5440', { seg: 8 });
  b.lathe(0, 6.9, 0, [[0.3, 0], [1.0, 0.15], [1.05, 0.45], [0.7, 0.5]], 'thatch#6e5a3a', { seg: 12 });
  for (let i = 0; i < 90; i++) { const a = rnd() * TAU, p = V(Math.cos(a) * 0.95, 7.05 + rnd() * 0.35, Math.sin(a) * 0.95); b.blade(p, p.clone().add(V(0.02, 0.02, 0)), p.clone().add(V((rnd() - 0.5) * 0.7, (rnd() - 0.4) * 0.3, (rnd() - 0.5) * 0.7)), 'wood#5a4428'); }
  for (const [x, z, ry] of [[-0.3, 0.1, 0.6], [0.4, -0.2, -2]]) figure(b, 'stork', { x, y: 7.36, z, ry, detail: 1 });
}

// a traditional flat-bottomed sailing barge with tan sails, along x
function botter(b) {
  b.hull(0, 0, 0, 13, 4.2, 1.2, 'wood#4a3020', { sheer: 1.0, rim: 'paint#1f4a34', deck: 'wood#8a6a48', stern: 0.55 });
  b.cyl(1.2, 1, 0, 0.14, 0.08, 12, 'wood#7a5a38', { seg: 9 });
  b.beam(V(1.1, 3.0, 0), V(-5.4, 3.2, 0), 0.14, 'wood#7a5a38').beam(V(1.2, 9.6, 0), V(-3.0, 11.6, 0), 0.12, 'wood#7a5a38');
  const sail = 'fabric#8a4a2a';
  b.quad(V(0.95, 3.1, 0.05), V(-5.2, 3.3, 0.15), V(-2.9, 11.4, 0.1), V(1.05, 9.5, 0.05), sail, { double: true });
  b.blade(V(1.35, 11.4, 0), V(6.4, 2.0, 0), V(2.0, 2.4, 0.2), sail);
  b.blade(V(1.25, 12.9, 0), V(2.6, 12.6, 0), V(1.25, 12.1, 0), 'fabric#c8102e');
  b.box(-4.4, 1.2, -1.1, -2.2, 2.0, 1.1, 'paint#1f4a34');
  person(b, { x: -5.0, y: 1.3, coat: '#2a3a5a', hat: 'cap', hatColour: '#111418' });
}

const NL_DIKE_A = 4150, NL_DIKE_B = 5350;
const nlHeight = (s) => 2.2 + 4.6 * smooth(NL_DIKE_A - 130, NL_DIKE_A + 60, s) * (1 - smooth(NL_DIKE_B - 60, NL_DIKE_B + 130, s));
const NL_CANAL = [-17, -8.6]; // the village canal, left of the road
const NL_WATER = 1.45;
const nlFields = (s, a, ry) => ry - 0.3;
// pasture cut by straight drainage ditches
const nlPolder = (s, a, ry, level) => {
  const ditch = smooth(11.4, 12.4, a) * (1 - smooth(17.8, 18.8, a)) + smooth(57, 60, a) * (1 - smooth(65, 68, a));
  return lerp(ry - 0.35, level - 0.9, Math.min(1, ditch));
};
// the sea side of the dike: stone revetment into the IJsselmeer
const nlSea = (s, a, ry, level) => lerp(ry - 0.3, level - 3, smooth(6, 20, a));
const nlBehind = (s, a, ry, level) => lerp(ry - 0.3, level + 1.7, smooth(6, 21, a));

// an upright Dutch town bicycle with a carrier, along x
function dutchBike(b, paint) {
  const frame = { l: 'paint', c: paint, rough: 0.35, metal: 0.4 };
  for (const x of [-0.55, 0.55]) {
    b.mesh(new THREE.TorusGeometry(0.33, 0.028, 5, 18).translate(x, 0.35, 0), 'paint#111214');
    for (let i = 0; i < 4; i++) { const a = (i / 4) * PI; b.beam(V(x - Math.cos(a) * 0.3, 0.35 - Math.sin(a) * 0.3, 0), V(x + Math.cos(a) * 0.3, 0.35 + Math.sin(a) * 0.3, 0), 0.008, 'metal#b8bec6'); }
    b.mesh(new THREE.TorusGeometry(0.37, 0.022, 4, 10, PI * 0.8).rotateZ(PI * 0.1).translate(x, 0.35, 0), frame);
  }
  const seat = V(-0.22, 0.9, 0), crank = V(-0.08, 0.34, 0), head = V(0.38, 0.86, 0);
  for (const [p, q] of [[V(-0.55, 0.35, 0), crank], [crank, seat], [V(-0.55, 0.35, 0), seat], [crank, head], [V(-0.2, 0.62, 0), head], [head, V(0.55, 0.35, 0)]]) b.beam(p, q, 0.034, frame);
  b.beam(head, V(0.34, 1.06, 0), 0.028, 'metal#b8bec6').beam(V(0.34, 1.06, -0.24), V(0.34, 1.06, 0.24), 0.026, 'metal#b8bec6');
  b.box(-0.34, 0.9, -0.06, -0.1, 0.96, 0.06, 'paint#2a1a12').box(-0.82, 0.7, -0.1, -0.42, 0.73, 0.1, 'metal#22262a');
}

async function tulipInit(assets, kit) {
  await prewarm(kit, [['cow', { coat: 'holstein' }, 2], ['sheep', {}, 2], ['swan', {}, 1], ['stork', {}, 1], ['stork', {}, 3]]);
  const fx = effects(kit), serif = kit.fonts.serif;
  const board = (lines, w, h, bg, fg, o = {}) => kit.sign({ w, h, lines, bg, fg, border: o.border ?? fg, lit: o.lit ?? 0.25, wear: 0.4 });
  const sale = board([{ t: 'TULPEN TE KOOP', size: 0.24, font: serif }], 2.4, 0.38, '#f4f0e2', '#1f4a34');
  const organ = board([{ t: 'DE JONGE FLORA', size: 0.2, font: serif }], 1.6, 0.3, '#efe4c4', '#8a1a22');
  const bakery = board([{ t: 'BAKKERIJ', size: 0.34, font: serif }], 4, 0.5, '#1f4a34', '#f0e2b0');
  const cafe = board([{ t: 'KOFFIE & GEBAK', size: 0.3, font: serif }], 4, 0.5, '#8a1a22', '#f4ecd8');
  const cycle = board([{ t: 'FIETSPAD', size: 0.22 }], 1.2, 0.34, '#1c4f9c', '#ffffff');
  const farm = board([{ t: 'BLOEMBOLLEN · LISSE', size: 0.3, font: serif }], 4.4, 0.55, '#f4f0e2', '#1a1a1a');

  const parts = { eut_poplar: { geometry: standIn({ species: 'poplar', h: 14, group: 'green' }), material: kit.material, castShadow: false } };
  await makeParts(kit, parts, {
    eut_bed: { fn: (b) => tulipBed(b, kit.rng(51), false), far: (b) => tulipBed(b, kit.rng(51), true), shadow: false },
    eut_bedfar: { fn: (b) => tulipBed(b, kit.rng(52), true), shadow: false },
    eut_house0: (b) => dutchHouse(b, kit.rng(53), { shape: 'step', brick: '#8a3e2e' }),
    eut_house1: (b) => dutchHouse(b, kit.rng(54), { shape: 'bell', brick: '#5a362c', door: '#8a1a22', sign: bakery, w: 6 }),
    eut_house2: (b) => dutchHouse(b, kit.rng(55), { shape: 'neck', brick: '#9a5a40', floors: 3, w: 5 }),
    eut_house3: (b) => dutchHouse(b, kit.rng(56), { shape: 'point', brick: '#b08460', door: '#24406a', w: 5.8 }),
    eut_house4: (b) => dutchHouse(b, kit.rng(57), { shape: 'bell', brick: '#7a3a30', sign: cafe, w: 6.2 }),
    eut_cow: [(b) => cow(b, kit.rng(58), { graze: true, detail: 2 }), (b) => farBeast(b, { coat: '#d8d4ca', point: '#1c1a18' })],
    eut_cow2: [(b) => cow(b, kit.rng(59), { detail: 2 }), (b) => farBeast(b, { coat: '#34302c', point: '#1c1a18' })],
  });
  await makeParts(kit, parts, {
    eut_willow: [(b) => pollard(b, kit.rng(60)), (b) => { b.cyl(0, 0, 0, 0.26, 0.22, 1.9, 'bark#7a6a50', { seg: 5 }); leafCloud(b, kit.rng(60), 0, 3, 0, 1.2, 1, 1.2, 24, ['leaf#8aa84a', 'leaf#a9c06a'], 0.55); }],
    eut_bloom0: (b) => tulips(b, kit.rng(66), { n: 34, spread: 0.8, colour: BLOOM[0] }),
    eut_bloom1: (b) => tulips(b, kit.rng(67), { n: 34, spread: 0.8, colour: BLOOM[1] }),
    eut_bloom2: (b) => tulips(b, kit.rng(68), { n: 34, spread: 0.8, colour: BLOOM[2] }),
    eut_reeds: { fn: (b) => reeds(b, kit.rng(61)), detail: true },
    eut_rocks: (b) => { const r = kit.rng(65); for (let j = 0; j < 7; j++) boulder(b, r, (r() - 0.5) * 3, r() * 0.2, (r() - 0.5) * 3, 0.52 + r() * 0.42, 0.32, 0.48 + r() * 0.36, { stone: ['stone#a4a49e', 'stone#8c8c88', 'stone#b6b4ac'], moss: 'stone#7a7c62', mossy: 0.25, detail: 1 }); },
    eut_lamp: (b) => lamp(b, 'dutch'),
    eut_bike: (b) => dutchBike(b, '#14171a'),
    eut_bike2: (b) => dutchBike(b, '#7a1a1e'),
    // eight metres of brick quay wall with a stone coping
    eut_quay: (b) => { b.box(-4, -1.6, -0.2, 4, 0.02, 0.2, 'brick#6e4232').box(-4, 0.02, -0.26, 4, 0.14, 0.26, 'stone#a39c8e'); for (const x of [-2, 2]) b.cyl(x, 0.14, 0, 0.09, 0.07, 0.42, 'metal#22262a', { seg: 7 }); },
    eut_mill: (b) => millBody(b, kit.rng(62)),
    eut_sails: (b) => millSails(b),
    eut_farm: (b) => stolp(b, kit.rng(63)),
    eut_rowboat: (b) => rowboat(b, { hull: 'paint#1f4a34' }),
    eut_sheep: [(b) => sheep(b, kit.rng(64), { face: '#d8d0c0', wool: '#e4ded0', graze: true, detail: 2 }), (b) => farSheep(b, { face: '#d8d0c0', graze: true })],
  });

  const populate = (f) => {
    const h = f.half;
    const P = (s, d, y) => V(f.roadX(s) - f.roadX(f.s0) + d, y, -(s - f.s0));
    // the red cycle track that follows the road on the right, with a white line between them
    f.build((b) => {
      for (let s = f.s0; s < f.s0 + f.length - 0.1; s += 4) {
        const y0 = f.roadY(s) - f.roadY(f.s0) - 0.17, y1 = f.roadY(s + 4) - f.roadY(f.s0) - 0.17;
        const d0 = h + 1.4, d1 = h + 3.8;
        b.quad(P(s, d0, y0), P(s, d1, y0), P(s + 4, d1, y1), P(s + 4, d0, y1), 'paving#b4584a');
        for (const d of [d0 + 0.12, d1 - 0.12]) b.quad(P(s, d - 0.05, y0 + 0.01), P(s, d + 0.05, y0 + 0.01), P(s + 4, d + 0.05, y1 + 0.01), P(s + 4, d - 0.05, y1 + 0.01), 'paint#e8e4da');
      }
    }, f.s0, 0, { y: f.roadY(f.s0) }).position.x = f.roadX(f.s0);
    for (let s = f.s0; s < f.s0 + f.length; s += 1) {
      const seg = f.segmentAt(s), id = seg.id;
      // beds of tulips in long stripes, one colour to a strip of a field
      if ((id === 'bulb' || id === 'farm') && s % 8 === 4) {
        for (const k of [-1, 1]) {
          for (let band = 0; band < 17; band++) {
            const d = k * (h + (k > 0 ? 5.3 : 2.9) + band * 2.6);
            if (!f.free(s, d, 1.5)) continue;
            const field = Math.floor((s + k * 61) / 208), group = Math.floor((band + (field % 3)) / 3);
            const n = Math.floor(hash(field * 31.7 + group * 7.3 + k * 3) * 9);
            if ((s + k * 61) % 208 < 8) continue; // the path between two fields
            const colour = n === 8 ? '#3a48b8' : BLOOM[n];
            f.put(band < 7 ? 'eut_bed' : 'eut_bedfar', s, d, { y: f.roadY(s) - 0.33, rot: f.heading(s), color: colour });
          }
        }
      }
      // windbreaks of poplars along the far side of some fields
      if ((id === 'bulb' || id === 'farm') && s % 5 === 2) {
        for (const k of [-1, 1]) if (hash(Math.floor(s / 170) * 5.3 + k * 2.1) > 0.45) f.put('eut_poplar', s, k * (h + 58 + hash(s + k) * 3), { y: f.roadY(s) - 0.5, rot: hash(s * 3 + k) * 6, scale: 0.75 + hash(s * 7 + k) * 0.35 });
      }
      if (id === 'village') {
        // gabled houses shoulder to shoulder on the right, canal and willows on the left
        if (s % 8 === 4) {
          f.put('eut_quay', s, NL_CANAL[1] + 0.05, { rot: f.heading(s) + PI / 2, y: f.roadY(s) - 0.36 });
          f.put('eut_quay', s, NL_CANAL[0] - 0.05, { rot: f.heading(s) + PI / 2, y: f.roadY(s) - 0.36 });
        }
        if (s % 5 === 1 && hash(s * 4.7) > 0.55) f.put(hash(s * 2.2) > 0.5 ? 'eut_bike' : 'eut_bike2', s, h + 5.9, { rot: f.heading(s) + PI / 2 + (hash(s) - 0.5) * 0.2, y: f.roadY(s) - 0.28 })
        if (s % 6 === 3) {
          const d = h + 4.2 + 6.2;
          // most stand shoulder to shoulder, some behind small front gardens, a lane now and then
          if (f.free(s, d, 2) && hash(s * 3.3) > 0.1) {
            const back = hash(s * 1.7) > 0.68 ? 1.8 : 0;
            f.put(`eut_house${Math.floor(hash(s * 5.1) * 5)}`, s, d + back, { face: 'road', y: f.roadY(s) - 0.12, scale: [1.03, 0.88 + hash(s * 2.9) * 0.26, 1] });
            if (back) for (let i = 0; i < 3; i++) f.put(`eut_bloom${Math.floor(hash(s * 4 + i) * 3)}`, s - 1.8 + i * 1.8, h + 5.1, { y: f.roadY(s) - 0.28 });
            f.reserve(s - 3, s + 3, d - 5, d + 7);
          }
        }
        if (s % 13 === 6 && f.free(s, -(h + 3.6), 1)) f.put('eut_willow', s, -(h + 3.6), { rot: f.rnd() * 6, scale: 0.85 + f.rnd() * 0.3 });
        if (s % 27 === 13) f.put('eut_lamp', s, h + 4.3, { y: f.roadY(s) - 0.2 });
        if (s % 31 === 9 && f.free(s, -12, 3)) f.put('eut_rowboat', s, -(NL_CANAL[1] * -1 + 1.6), { rot: f.heading(s) + PI / 2, y: f.level - 0.05 });
        if (s % 24 === 2 && f.free(s, -(h + 26), 6)) f.put(`eut_house${Math.floor(f.rnd() * 5)}`, s, -(h + 23), { face: 'road', y: f.roadY(s) - 0.35 });
      }
      if (id === 'polder') {
        if (s % 17 === 5) f.put('eut_willow', s, -(h + 7.5), { rot: f.rnd() * 6, scale: 0.85 + f.rnd() * 0.3 });
        for (const k of [-1, 1]) {
          if (s % 3 === 1) f.put('eut_reeds', s, k * (12.6 + f.rnd() * 0.8), { rot: f.rnd() * 6, y: f.level - 0.1, scale: 0.7 + f.rnd() * 0.4 });
          if (s % 23 === 11) for (let i = 0; i < 3; i++) {
            const d = k * (24 + f.rnd() * 30), q = s + f.rnd() * 12;
            if (f.free(q, d, 2)) f.put(f.rnd() < 0.6 ? 'eut_cow' : 'eut_cow2', q, d, { rot: f.rnd() * 6, y: f.roadY(q) - 0.38 });
          }
        }
      }
      if (id === 'dike') {
        // boulders of the sea wall
        if (s % 4 === 0) for (let i = 0; i < 2; i++) { const d = -(7.4 + i * 4.2 + hash(s + i) * 2), q = s + hash(s * 3 + i) * 3; f.put('eut_rocks', q, d, { rot: hash(s + i * 9) * 6, y: f.groundY(q, d) - 0.15, scale: 0.8 + hash(s * 7 + i) * 0.5 }); }
        if (s % 29 === 12) for (let i = 0; i < 3; i++) { const d = h + 7 + f.rnd() * 7, q = s + f.rnd() * 8; if (f.free(q, d, 1)) f.put('eut_sheep', q, d, { rot: f.rnd() * 6, y: f.groundY(q, d) - 0.05 }); }
        if (s % 90 === 45) { const d = h + 45 + f.rnd() * 40; if (f.free(s, d, 10)) f.put('eut_farm', s, d, { face: 'road', y: f.level + 1.6 }); }
      }
    }
  };

  // one windmill with turning sails
  const mill = (f, s, d, speed, phase) => {
    const y = f.groundY(s, d) - 0.2, rot = f.facing(s, Math.sign(d)) - Math.sign(d) * 0.75;
    const body = f.add(meshOf(parts.eut_mill), s, d, { y, rot });
    const hub = V(0, MILL_HUB.y, MILL_HUB.z).applyAxisAngle(V(0, 1, 0), rot).add(body.position);
    const sails = meshOf(parts.eut_sails);
    sails.position.copy(hub);
    sails.rotation.order = 'YXZ';
    sails.rotation.y = rot;
    f.group.add(sails);
    f.reserve(s - 9, s + 9, d - 10, d + 10);
    return (t) => { sails.rotation.z = phase - t * speed; };
  };
  const road = (f, s) => f.roadY(s);
  const gy = (f, s, d) => f.groundY(s, d) - 0.05;

  const events = {
    flowerstall(f) {
      const s = f.at, k = f.params.side || 1, d = k * (f.half + 6);
      f.build((b) => flowerStand(b, f.rnd, sale), s, d, { face: 'road', y: road(f, s) - 0.25 });
      f.build((b) => person(b, { coat: '#3a6a4a', legs: '#2a3a5a', hair: '#c8a05a', arms: 'front' }), s + 2.6, d + k * 0.6, { face: 'road', y: road(f, s) - 0.28 });
      f.reserve(s - 4, s + 5, d - 3, d + 3);
    },
    photographers(f) {
      // visitors walking the path between two fields
      const s = f.at, k = f.params.side || -1;
      f.build((b) => { b.box(-1.0, -0.2, -22, 1.0, 0.04, 22, 'soil#8a7458', { bottom: false }); }, s, k * (f.half + 27), { y: road(f, s) - 0.3, rot: PI / 2 });
      for (let i = 0; i < 7; i++) {
        const d = k * (f.half + 8 + i * 5 + f.rnd() * 3);
        f.build((b) => person(b, { coat: at(f.rnd, ['#f0ece0', '#d8342a', '#2a6ab0', '#e8b020', '#e87898', '#2f2f36']), legs: at(f.rnd, ['#2a3a5a', '#3a3a3e', '#e8e0d0']), skirt: i % 3 === 0 ? '#e87898' : undefined, arms: i % 2 ? 'front' : 'wave', hat: i % 3 === 1 ? 'brim' : undefined, hatColour: '#e8d8a0' }), s + (f.rnd() - 0.5), d, { rot: f.rnd() * 6, y: road(f, s) - 0.28 });
      }
      f.reserve(s - 3, s + 3, k > 0 ? f.half + 4 : -50, k > 0 ? 50 : -f.half - 4);
    },
    windmill(f) {
      const s = f.at, k = f.params.side || 1, d = k * (f.params.d || 42);
      const turn = mill(f, s, d, 0.55, f.rnd() * 6);
      return { update: ({ t }) => turn(t) };
    },
    mills(f) {
      // the line of mills along the two drains
      const turns = [];
      for (let i = 0; i < 6; i++) turns.push(mill(f, f.at + i * 46, i % 2 ? -(52 + i * 2) : 40 + i * 3, 0.45 + (i % 3) * 0.08, i * 1.3));
      for (let i = 0; i < 26; i++) f.put('eut_reeds', f.at + i * 11, (i % 2 ? -1 : 1) * 18.4, { rot: i, y: f.level - 0.1 });
      return { update: ({ t }) => turns.forEach((u) => u(t)) };
    },
    tractor(f) {
      const s = f.at, k = f.params.side || -1;
      const d = k * (f.half + 12);
      f.build((b) => tractor(b, f.rnd), s, d, { face: 'along', y: road(f, s) - 0.3 });
      for (let i = 0; i < 4; i++) f.build((b) => person(b, { coat: at(f.rnd, ['#e8641c', '#2a4a7a', '#4a6a3a']), legs: '#33363a', pose: 'walk', hat: 'cap', hatColour: '#e8641c', arms: 'front' }), s + 6 + i * 3.5, d + k * (i % 2) * 2.5, { rot: f.rnd() * 6, y: road(f, s) - 0.3 });
      f.reserve(s - 8, s + 22, d - 3, d + 5);
    },
    corso(f) {
      const s = f.at, d = -(f.half + 6.5);
      f.build((b) => { b.at(0, 0, 0, 0, () => corsoFloat(b, f.rnd)); }, s + 8, d, { rot: PI / 2, y: road(f, s) - 0.28 });
      for (let i = 0; i < 16; i++) f.build((b) => person(b, { coat: at(f.rnd, ['#e8641c', '#f0ece0', '#2a6ab0', '#d8342a', '#4a4a52']), legs: '#2a3040', arms: i % 3 ? 'down' : 'wave', hat: i % 4 ? undefined : 'cap', hatColour: '#e8641c' }), s - 2 + i * 1.5 + f.rnd(), d - 3.4 - (i % 3) * 0.8, { face: 'road', y: road(f, s) - 0.3 });
      for (let i = 0; i < 5; i++) f.build((b) => flagPole(b, 0, 0, 5.5, i % 2 ? FLAGS.nl : () => '#f06a10', { w: 1.5 }), s - 6 + i * 8, -(f.half + 2.2), { y: road(f, s) - 0.25 });
      f.reserve(s - 8, s + 28, -(f.half + 16), -(f.half + 2));
    },
    greenhouse(f) {
      const s = f.at + 12, d = f.half + 26;
      f.build((b) => greenhouse(b), s, d, { y: road(f, s) - 0.25, rot: f.heading(s) });
      f.reserve(s - 14, s + 14, d - 11, d + 11);
    },
    church(f) {
      const s = f.at, d = f.half + 30;
      f.build((b) => dutchChurch(b), s, d, { face: 'road', y: road(f, s) - 0.3 });
      f.reserve(s - 12, s + 12, f.half + 17, d + 6);
    },
    drawbridge(f) {
      const s = f.at, d = -(Math.abs(NL_CANAL[0] + NL_CANAL[1]) / 2), w = NL_CANAL[1] - NL_CANAL[0];
      f.build((b) => drawbridge(b, w + 0.6), s, d, { y: road(f, s) - 0.12, rot: f.heading(s) });
    },
    cheese(f) {
      for (let i = 0; i < 3; i++) {
        const s = f.at + i * 4.6;
        f.build((b) => cheeseStall(b, f.rnd), s, f.half + 5.4, { face: 'road', y: road(f, s) - 0.2 });
      }
    },
    organ(f) {
      const s = f.at, d = f.half + 5.6;
      f.build((b) => barrelOrgan(b, f.rnd, organ), s, d, { face: 'road', y: road(f, s) - 0.2 });
      f.reserve(s - 4, s + 4, f.half, d + 3);
    },
    swans(f) {
      const list = [];
      for (let i = 0; i < 6; i++) {
        const s = f.at + i * 5 + (i % 2) * 2, d = -(10.6 + (i % 3) * 1.6);
        list.push({ m: f.build((b) => swan(b, {}), s, d, { y: f.level - 0.02, rot: f.heading(s) + (i % 2 ? 0 : PI) + (f.rnd() - 0.5) }), i });
      }
      return { update: ({ t }) => list.forEach(({ m, i }) => { m.position.z += Math.sin(t * 0.3 + i) * 0.004; }) };
    },
    storks(f) {
      const s = f.at, d = f.half + 9;
      f.build((b) => storkNest(b, f.rnd), s, d, { y: gy(f, s, d), rot: 0.6 });
    },
    cows(f) {
      for (let i = 0; i < 9; i++) {
        const s = f.at + i * 3.6 + f.rnd() * 2, d = f.half + 5 + f.rnd() * 5;
        f.put(i % 3 ? 'eut_cow' : 'eut_cow2', s, d, { rot: f.rnd() * 6, y: road(f, s) - 0.38 });
      }
      f.reserve(f.at - 3, f.at + 36, f.half + 3, f.half + 12);
      for (let i = 0; i < 5; i++) f.build((b) => fence(b, 8, { mat: 'wood#7a6a54' }), f.at + i * 8, f.half + 3.8 + 0.4, { rot: f.heading(f.at + i * 8) + PI / 2, y: road(f, f.at) - 0.3 });
    },
    lock(f) {
      const s = f.at, d = -13;
      const y = road(f, s);
      f.build((b) => {
        for (const x of [-5.4, 5.4]) b.box(x - 1.2, -2.4, -5, x + 1.2, 0.1, 5, 'brick#7a4030').box(x - 1.3, 0.1, -5.1, x + 1.3, 0.3, 5.1, 'stone#a8a294');
        for (const z of [-2.6, 2.6]) {
          b.box(-4.2, -2.2, z - 0.15, 4.2, 0.0, z + 0.15, 'wood#3a2c20');
          b.box(-4.2, 0.0, z - 0.4, 4.2, 0.12, z + 0.4, 'wood#6a5440');
          b.railing(V(-4.2, 0.12, z + 0.38), V(4.2, 0.12, z + 0.38), 0.9, 'paint#f0ede4', { gap: 1.1 });
          for (const k of [-1, 1]) b.beam(V(k * 4.6, 0.55, z), V(k * 8.4, 0.65, z + (z > 0 ? 1.6 : -1.6)), 0.3, 'paint#f0ede4');
        }
        person(b, { x: 6.6, y: 0.3, z: 3.6, coat: '#2a3a5a', hat: 'cap', hatColour: '#1a1a20', arms: 'front' });
      }, s, d, { y: y - 0.3, rot: f.heading(s) });
    },
    sailing(f) {
      const boats = [[0, -52], [70, -110], [150, -68]].map(([ds, d], i) => ({ m: f.build((b) => botter(b), f.at + ds, d, { y: f.level - 0.15, rot: f.heading(f.at + ds) + PI / 2 + (i - 1) * 0.35 }), i }));
      return { update: ({ t }) => boats.forEach(({ m, i }) => { m.position.y = f.level - 0.15 + Math.sin(t * 0.8 + i * 2) * 0.08; m.rotation.z = Math.sin(t * 0.6 + i) * 0.02; }) };
    },
    farm(f) {
      const s = f.at, d = f.half + 34;
      f.put('eut_farm', s, d, { face: 'road', y: f.groundY(s, d) - 0.1 });
      for (let i = 0; i < 9; i++) f.put('eut_willow', s - 24 + i * 6, d + 14, { rot: i, y: f.groundY(s - 24 + i * 6, d + 14) - 0.1, scale: 1.1 });
      f.reserve(s - 14, s + 14, d - 12, d + 16);
    },
    bulbfarm(f) {
      const s = f.at + 8, d = -(f.half + 24);
      f.build((b) => {
        b.box(-13, -1, -7, 13, 4.2, 7, 'brick#8a4a34');
        for (let x = -11; x < 12; x += 3.2) if (Math.abs(x) > 2) win(b, x, 1.1, 7, 1.5, 1.8, { frame: 'paint#f4f1e8', cross: true });
        b.quad(V(-2, 0, 7.05), V(2, 0, 7.05), V(2, 3.4, 7.05), V(-2, 3.4, 7.05), 'door#1f4a34');
        b.gable(0, 4.2, 0, 26, 14, 4.4, 'darktile#8a4a32', { over: 0.4, wall: 'brick#8a4a34' });
        b.sign(farm, 0, 3.9, 7.1, { width: 6, back: false });
        for (let i = 0; i < 24; i++) crate(b, -12 + (i % 12) * 0.95, Math.floor(i / 12) * 0.38, 9, 0.62);
        flagPole(b, 14.5, 7, 9, FLAGS.nl, { w: 2.6 });
      }, s, d, { face: 'road', y: road(f, s) - 0.25 });
      f.build((b) => tractor(b, f.rnd, '#b8281c'), s - 16, -(f.half + 12), { face: 'road', y: road(f, s) - 0.28, rot: 0.9 });
      f.reserve(s - 22, s + 20, d - 10, -(f.half + 4));
    },
    cyclesign(f) {
      const s = f.at;
      f.build((b) => { b.cyl(0, -0.3, 0, 0.05, 0.05, 2.5, 'metal#8c9096', { seg: 7 }); b.sign(cycle, 0, 2.3, 0.03, { back: true }); }, s, f.half + 4.3, { face: 'driver', y: road(f, s) - 0.2 });
      for (let i = 0; i < 3; i++) f.put('eut_willow', s + 8 + i * 9, -(f.half + 4), { rot: i * 2 });
    },
  };

  return {
    parts, populate, events,
    update({ t }) { fx.update(t); },
    backdrop(b) {
      // a flat horizon: distant tree lines and church towers, nothing higher
      b.range({ r0: 1000, r1: 1250, na: 900, nr: 10, height: (x, z, th, t) => b.crest(t, x, z) * Math.max(0, 6 + 14 * b.fbm(x / 160, z / 160, 3)) },
        { rock: '#3d5030', rock2: '#4a5a38', veg: '#34502c', vegLine: 200, vegAmt: 1, haze: 0.4, bump: 0.4 }, -20);
      b.skyline({ seed: 12, count: 46, height: [5, 13], width: [10, 26], colours: ['#8a5a48', '#9a6a52', '#6e6660'], haze: 0.55, near: 930, depth: 120, spread: 3.14, spires: 0 });
    },
  };
}

// (most of the land is barely above the water table, so "shore" is simply what lies there)
const NL_GRASS = { land: ['meadow', [0.8, 1.18, 0.52]], verge: ['meadow', [0.86, 1.18, 0.54]], shore: ['meadow', [0.74, 1.05, 0.5]] };
// bare sandy soil between the flower beds, green pasture from there to the horizon
const NL_BULB = { ...NL_GRASS, at: (s, d) => { const a = Math.abs(d); return a > 5 && a < 49 ? ['soil', [0.82, 0.68, 0.55]] : null; } };

const TULIPS = {
  id: 'nl-tulips',
  country: 'Hà Lan', name: 'Đồng hoa tulip Lisse', flag: '🇳🇱', continent: 'europe', leftHand: false,
  blurb: 'Những dải hoa tulip rực rỡ, làng gạch bên kênh và cối xay gió trên đồng nước',
  kind: ['countryside', 'blossom', 'village'],
  season: 'spring',
  road: { lanes: 2, laneWidth: 2.85, shoulder: 0.3, surface: 'asphalt', bend: 0.25, height: nlHeight, markings: { centre: 'dashed-white', edge: 'white' } },
  water: { level: NL_WATER, color: '#3a4c52', mix: 0.55, waves: 0.18 },
  times: { day: 3, sunset: 3, dawn: 2, night: 1 },
  weather: { clear: 4, overcast: 3, rain: 1, storm: 0, snow: 0, fog: 1, drizzle: 1, spring: 3 },
  air: { tint: '#c6d2e0', mix: 0.1, near: 300, far: 1500 },
  traffic: { density: 0.3, mix: { hatch: 3, sedan: 1.5, suv: 1, van: 1.5, bicycle: 4, scooter: 0.6, camper: 0.6, boxtruck: 0.4 } },
  people: { density: 0.25, dress: ['áo khoác gió', 'áo len', 'quần jeans', 'khăn quàng'], activities: ['đạp xe', 'đi dạo', 'chụp ảnh hoa', 'bán hoa', 'du khách ngắm hoa'] },
  signs: { style: 'vienna', name: 'LISSE', alt: 'Bollenstreek', board: { bg: '#1c4f9c', fg: '#ffffff' } },
  authentic: {
    flowerstall: 'Sạp bán tulip và hoa củ tự phục vụ ven đường ở vùng Bollenstreek',
    photographers: 'Du khách đi giữa các luống hoa vào mùa tulip tháng tư',
    windmill: 'Cối xay gió thoát nước kiểu Hà Lan thân lợp tranh',
    tractor: 'Máy kéo chở sọt củ giống và người làm vườn ngắt ngọn hoa',
    corso: 'Lễ rước xe hoa Bloemencorso của vùng Bollenstreek vào tháng tư',
    greenhouse: 'Nhà kính trồng hoa, nghề truyền thống của vùng',
    church: 'Nhà thờ làng tháp gạch chóp nhọn',
    drawbridge: 'Cầu nâng đối trọng sơn trắng bắc qua kênh',
    cheese: 'Sạp phô mai Gouda hình bánh xe',
    organ: 'Đàn thùng đường phố (draaiorgel) truyền thống Hà Lan',
    swans: 'Thiên nga trên kênh làng',
    storks: 'Tổ cò trắng đặt trên cột cao',
    mills: 'Hàng cối xay gió dọc kênh tiêu nước như ở Kinderdijk',
    cows: 'Bò sữa Holstein đen trắng trên đồng cỏ polder',
    lock: 'Cống âu thuyền điều tiết mực nước',
    sailing: 'Thuyền buồm đáy bằng cánh buồm nâu trên hồ IJsselmeer',
    farm: 'Nhà nông trại stolp mái chóp lớn của Bắc Hà Lan',
    bulbfarm: 'Trang trại nhân giống củ hoa',
    cyclesign: 'Làn xe đạp nhựa đỏ riêng biệt, đặc trưng đường Hà Lan',
    turbines: 'Tua-bin gió hiện đại trên đồng bằng ven biển',
    birds: 'Chim nước trên hồ IJsselmeer',
    lighthouse: 'Hải đăng trắng ven hồ IJsselmeer',
  },
  route: {
    length: 6500, limit: 50,
    zones: [{ from: 0, limit: 50 }, { from: 1500, limit: 30 }, { from: 2750, limit: 60 }],
    blend: 90,
    segments: [
      { at: 0, id: 'bulb', name: 'Đồng hoa Bollenstreek', terrain: sides(nlFields), ground: NL_BULB, plants: [{ kind: 'grass', per100: 12, d: [3.2, 5], side: 'left', h: [0.2, 0.4] }, { kind: 'broad', every: 9, d: [62, 64], side: 'left', h: [10, 13] }, { kind: 'broad', per100: 4, d: [58, 150], h: [9, 14] }] },
      {
        at: 1500, id: 'village', name: 'Làng gạch bên kênh', terrain: sides((s, a, ry, level) => (a > -NL_CANAL[1] && a < -NL_CANAL[0] ? ry - 2.4 : ry - 0.3), nlFields), ground: { ...NL_GRASS, at: (s, d) => ((d < -3.2 && d > -8.6) || (d > 7.2 && d < 10.4) ? ['paving', [0.78, 0.5, 0.4]] : null) },
        plants: [{ kind: 'broad', per100: 4, d: [34, 90], h: [9, 13] }, ],
      },
      { at: 2750, id: 'polder', name: 'Đồng cỏ polder · cối xay gió', terrain: sides(nlPolder), ground: NL_GRASS, plants: [{ kind: 'grass', per100: 50, d: [4, 30], h: [0.25, 0.55] }, { kind: 'daisy', per100: 14, d: [4, 11], h: [0.15, 0.3] }, { kind: 'broad', per100: 1.5, d: [95, 180], h: [9, 14] }] },
      { at: NL_DIKE_A, id: 'dike', name: 'Đê biển IJsselmeer', terrain: sides(nlSea, nlBehind), ground: { ...NL_GRASS, shore: ['rock', [0.66, 0.64, 0.6]] }, plants: [{ kind: 'grass', per100: 50, d: [4, 18], h: [0.25, 0.55] }, { kind: 'yellow', per100: 16, d: [5, 16], side: 'right', h: [0.2, 0.35] }, { kind: 'broad', per100: 3, d: [60, 150], side: 'right', h: [8, 13] }] },
      { at: NL_DIKE_B, id: 'farm', name: 'Trang trại hoa', terrain: sides(nlFields), ground: NL_BULB, plants: [{ kind: 'broad', per100: 2.4, d: [58, 130], h: [9, 14] }] },
    ],
    events: [
      { at: 140, span: 8, kind: 'flowerstall', name: 'Sạp tulip', params: { side: 1 }, clear: [4, 13] },
      { at: 330, span: 6, kind: 'photographers', name: 'Du khách giữa đồng hoa', params: { side: -1 } },
      { at: 540, span: 8, kind: 'windmill', name: 'Cối xay gió', params: { side: 1, d: 44 }, lead: 900, trail: 160, clear: [30, 60] },
      { at: 750, span: 24, kind: 'tractor', name: 'Máy kéo chở củ giống' },
      { at: 960, span: 28, kind: 'corso', name: 'Xe hoa Bloemencorso', clear: [-20, -5] },
      { at: 1180, span: 24, kind: 'greenhouse', name: 'Nhà kính trồng hoa', clear: [20, 40] },
      { at: 1390, span: 8, kind: 'photographers', name: 'Chụp ảnh hoa', params: { side: 1 } },
      { at: 1650, span: 10, kind: 'drawbridge', name: 'Cầu nâng', clear: [-24, -4] },
      { at: 1840, span: 24, kind: 'swans', name: 'Thiên nga trên kênh' },
      { at: 2020, span: 16, kind: 'cheese', name: 'Chợ phô mai' },
      { at: 2200, span: 16, kind: 'church', name: 'Nhà thờ làng', lead: 900, trail: 200, clear: [4, 46] },
      { at: 2420, span: 8, kind: 'organ', name: 'Đàn thùng đường phố' },
      { at: 2620, span: 10, kind: 'drawbridge', name: 'Cầu trắng cuối làng', clear: [-24, -4] },
      { at: 2830, span: 36, kind: 'cows', name: 'Đàn bò đen trắng' },
      { at: 3060, span: 240, kind: 'mills', name: 'Hàng cối xay gió', lead: 1100, trail: 260 },
      { at: 3450, span: 8, kind: 'storks', name: 'Tổ cò trắng' },
      { at: 3640, span: 20, kind: 'cyclesign', name: 'Làn xe đạp' },
      { at: 3820, span: 8, kind: 'windmill', name: 'Cối xay bên đê', params: { side: -1, d: 40 }, lead: 900, trail: 180 },
      { at: 4040, span: 10, kind: 'lock', name: 'Cống âu thuyền', clear: [-24, -5] },
      { at: 4300, span: 150, kind: 'sailing', name: 'Thuyền buồm IJsselmeer', lead: 900, trail: 250 },
      { at: 4500, kind: 'birds', name: 'Chim hải âu', params: { d: -40, count: 24, height: 16, color: '#f2f2ee' } },
      { at: 4700, span: 20, kind: 'farm', name: 'Nông trại mái chóp', clear: [24, 60] },
      { at: 4900, kind: 'lighthouse', name: 'Hải đăng', params: { d: -90 } },
      { at: 5120, kind: 'turbines', name: 'Tua-bin gió', params: { d: 260, count: 6 } },
      { at: 5340, span: 20, kind: 'cows', name: 'Bò bên đường' },
      { at: 5560, span: 24, kind: 'bulbfarm', name: 'Trang trại hoa', clear: [-40, -8] },
      { at: 5780, span: 24, kind: 'tractor', name: 'Máy kéo giữa đồng hoa', params: { side: -1 } },
      { at: 6000, span: 8, kind: 'windmill', name: 'Cối xay giữa hoa', params: { side: -1, d: 38 }, lead: 900, trail: 180, clear: [-55, -26] },
      { at: 6220, span: 8, kind: 'flowerstall', name: 'Sạp hoa cuối đường', params: { side: -1 }, clear: [-14, -4] },
      { at: 6400, span: 6, kind: 'photographers', name: 'Ngắm hoàng hôn trên đồng', params: { side: -1 } },
    ],
  },
  init: tulipInit,
};

/* ============================================================================================
   THE WESTERN FJORDS OF NORWAY in early summer: a steep green valley, the red hamlet at the head of
   the Naeroyfjord, the shore road under the waterfalls, a tarred stave church and the high pass
   where the snow still lies.
   ============================================================================================ */
// upright board cladding with cover battens on the wall plane z
function boards(b, x0, x1, y0, y1, z, paint) {
  b.quad(V(x0, y0, z), V(x1, y0, z), V(x1, y1, z), V(x0, y1, z), `wood${paint}`);
  for (let x = x0 + 0.3; x < x1 - 0.1; x += 0.38) b.box(x, y0, z - 0.01, x + 0.07, y1, z + 0.035, `wood${paint}`, { top: false });
}
const sodRoof = (b, rnd, w, d, y, rise, over = 0.45) => {
  b.gable(0, y, 0, w, d, rise, 'leaf#566a30', { over, under: 'wood#5a4030', ridge: false });
  const hd = d / 2 + over, ye = y - (over * rise) / (d / 2), hw = w / 2 + over * 0.6;
  for (const s of [-1, 1]) b.beam(V(-hw, ye + 0.04, s * hd), V(hw, ye + 0.04, s * hd), 0.16, 'wood#4a3424');
  for (let i = 0; i < w * d * 2.2; i++) {
    const x = (rnd() - 0.5) * hw * 2, u = rnd() * 2 - 1, z = u * hd, yy = y + rise - Math.abs(u) * (y + rise - ye) + 0.02;
    const c = rnd() < 0.08 ? (rnd() < 0.5 ? 'paint#e8e4d0' : 'paint#e0c020') : rnd() < 0.5 ? 'leaf#6a8a34' : 'leaf#8a9a40';
    b.blade(V(x - 0.07, yy, z), V(x + 0.07, yy, z + 0.03), V(x + (rnd() - 0.5) * 0.2, yy + 0.14 + rnd() * 0.22, z + (rnd() - 0.5) * 0.2), c);
  }
};
// a fjord farmhouse: painted boards, white corners and window frames, slate or turf roof
function nhouse(b, rnd, { w = 8, d = 6.4, paint = '#8e2a22', floors = 2, turf = false, door = '#e9e6dc' } = {}) {
  const fh = 2.55, H = 0.45 + floors * fh, white = 'paint#f4f2ea', zf = d / 2;
  b.box(-w / 2 - 0.05, -1.4, -zf - 0.05, w / 2 + 0.05, 0.45, zf + 0.05, 'rubble#77726a');
  for (let k = 0; k < 4; k++) {
    const len = k % 2 ? d : w, z = k % 2 ? w / 2 : d / 2;
    b.at(0, 0, 0, (k * PI) / 2, () => {
      boards(b, -len / 2, len / 2, 0.45, H, z, paint);
      for (let fl = 0; fl < floors; fl++) {
        const y = 0.45 + fl * fh + 0.75;
        const n = Math.max(1, Math.round(len / 2.8));
        for (let i = 0; i < n; i++) {
          const x = -len / 2 + ((i + 0.5) * len) / n;
          if (k === 0 && fl === 0 && i === (n >> 1)) {
            b.quad(V(x - 0.55, 0.45, z + 0.05), V(x + 0.55, 0.45, z + 0.05), V(x + 0.55, 2.5, z + 0.05), V(x - 0.55, 2.5, z + 0.05), `door${door}`);
            b.box(x - 0.75, 2.5, z, x + 0.75, 2.64, z + 0.3, white);
          } else win(b, x, y, z, 0.95, 1.15, { frame: white, cross: true, bar: 0.11 });
        }
      }
      for (const s of [-1, 1]) b.box(s * len / 2 - 0.09, 0.45, z - 0.02, s * len / 2 + 0.09, H, z + 0.08, white);
    });
  }
  const rise = d * (turf ? 0.34 : 0.42);
  // gable ends
  for (const s of [-1, 1]) {
    b.at(s * w / 2, 0, 0, s * PI / 2, () => {
      b.tri(V(-zf, H, 0), V(zf, H, 0), V(0, H + rise, 0), `wood${paint}`);
      win(b, 0, H + 0.25, 0, 0.7, 0.8, { frame: white, cross: true });
      b.beam(V(-zf - 0.45, H - 0.3, 0.3), V(0, H + rise + 0.05, 0.3), 0.14, white).beam(V(zf + 0.45, H - 0.3, 0.3), V(0, H + rise + 0.05, 0.3), 0.14, white);
    });
  }
  if (turf) sodRoof(b, rnd, w, d, H, rise, 0.5); else b.gable(0, H, 0, w, d, rise, 'darktile#41464e', { over: 0.45, under: white });
  chimney(b, w * 0.22, H + rise - 0.1, 0, { w: 0.5, d: 0.5, h: 0.6, mat: 'brick#8a4a38', pots: 1 });
  b.box(-1.4, 0, zf, 1.4, 0.35, zf + 1.1, 'wood#9a8a70');
}

// stabbur: the old storehouse raised on stone-capped posts against mice, under a turf roof
function stabbur(b, rnd) {
  const tar = 'wood#4a2c1a';
  for (const x of [-1.7, 1.7]) for (const z of [-1.4, 1.4]) { b.cyl(x, -0.4, z, 0.26, 0.17, 1.1, 'wood#3a261a', { seg: 8 }); b.cyl(x, 0.7, z, 0.34, 0.34, 0.14, 'rock#8a857a', { seg: 9 }); }
  for (const [y, hw, hd] of [[0.85, 2.0, 1.65], [3.0, 2.35, 2.0]]) {
    for (let i = 0; i < 9; i++) b.box(-hw, y + i * 0.23, -hd, hw, y + i * 0.23 + 0.2, hd, i % 2 ? tar : 'wood#5a3822');
  }
  b.box(-2.45, 2.92, -2.1, 2.45, 3.02, 2.1, 'wood#2e1c10', { bottom: true });
  b.quad(V(-0.45, 0.95, 1.68), V(0.45, 0.95, 1.68), V(0.45, 2.55, 1.68), V(-0.45, 2.55, 1.68), 'door#3a2416');
  for (let i = 0; i < 4; i++) b.box(-0.5, 0.1 + i * 0.2, 2.6 - i * 0.28, 0.5, 0.18 + i * 0.2, 2.95 - i * 0.28, 'wood#7a6248');
  b.at(0, 0, 0, PI / 2, () => {
    b.tri(V(-2.35, 5.05, 2.05), V(2.35, 5.05, 2.05), V(0, 6.6, 2.05), tar);
    b.tri(V(2.35, 5.05, -2.05), V(-2.35, 5.05, -2.05), V(0, 6.6, -2.05), tar);
    b.box(-0.3, 5.5, 2.05, 0.3, 6.0, 2.09, 'wood#2a1a0e');
  });
  b.at(0, 0, 0, PI / 2, () => sodRoof(b, rnd, 4.1, 4.7, 5.05, 1.55, 0.35));
}

// naust: the boathouse with its wide doors to the water and a slip for the boat
function naust(b, rnd, { paint = '#8e2a22', turf = false } = {}) {
  const w = 4.6, d = 7.4, H = 2.6;
  b.box(-w / 2, -2.6, -d / 2, w / 2, 0.15, d / 2, 'rubble#6e6a62');
  for (const s of [-1, 1]) b.at(0, 0, 0, s * PI / 2, () => boards(b, -d / 2, d / 2, 0.15, H, w / 2, paint));
  boards(b, -w / 2, w / 2, 0.15, H, d / 2, paint);
  b.at(0, 0, 0, PI, () => boards(b, -w / 2, w / 2, 0.15, H, d / 2, paint));
  b.quad(V(-1.5, 0.15, d / 2 + 0.05), V(1.5, 0.15, d / 2 + 0.05), V(1.5, 2.35, d / 2 + 0.05), V(-1.5, 2.35, d / 2 + 0.05), 'door#4a3428');
  for (const x of [-1.6, 0, 1.6]) b.box(x - 0.07, 0.15, d / 2 + 0.02, x + 0.07, 2.45, d / 2 + 0.1, 'paint#f0ede2');
  b.box(-1.7, 2.35, d / 2, 1.7, 2.5, d / 2 + 0.1, 'paint#f0ede2');
  for (const s of [-1, 1]) b.tri(V(s * -w / 2, H, s * d / 2), V(s * w / 2, H, s * d / 2), V(0, H + 1.8, s * d / 2), `wood${paint}`);
  b.at(0, 0, 0, PI / 2, () => turf ? sodRoof(b, rnd, d, w, H, 1.8, 0.4) : b.gable(0, H, 0, d, w, 1.8, 'darktile#3f444c', { over: 0.4 }));
  for (const x of [-1, 1]) b.beam(V(x, 0.05, d / 2), V(x, -1.3, d / 2 + 3.6), 0.14, 'wood#5a4432');
}

// a stave church: tarred wood, roof upon roof, dragon heads on the ridges
function staveChurch(b) {
  const tar = 'wood#3a241a', tar2 = 'wood#4e3020', shingle = 'darktile#33261e';
  const dragon = (x, y, z, ry) => b.at(x, y, z, ry, () => {
    let prev = V(0, 0, 0);
    for (const [dz, dy, r] of [[0.45, 0.25, 0.11], [0.75, 0.75, 0.09], [0.82, 1.2, 0.07], [1.05, 1.5, 0.06]]) { const p = V(0, dy, dz); limb(b, prev, p, r + 0.02, r, tar, 6); prev = p; }
    b.blade(V(0, 1.5, 1.05), V(0, 1.72, 1.55), V(0, 1.45, 1.4), tar);
    b.blade(V(0, 1.4, 1.1), V(0, 1.22, 1.48), V(0, 1.38, 1.3), tar);
  });
  const roof = (y, w, d, rise) => {
    b.gable(0, y, 0, w, d, rise, shingle, { over: 0.5, wall: tar2 });
    for (const s of [-1, 1]) dragon(s * (w / 2 + 0.25), y + rise - 0.15, 0, s * PI / 2);
  };
  b.box(-8, -1, -6, 8, 0.5, 6, 'rubble#6e6a62');
  // the low gallery all round with its open arcade
  for (let k = 0; k < 4; k++) b.at(0, 0, 0, (k * PI) / 2, () => {
    const len = k % 2 ? 10 : 14, z = k % 2 ? 7 : 5;
    b.box(-len / 2, 0.5, z - 0.15, len / 2, 1.5, z, tar);
    for (let x = -len / 2; x <= len / 2; x += 0.7) b.box(x - 0.09, 1.5, z - 0.12, x + 0.09, 2.7, z - 0.02, tar2);
    b.box(-len / 2, 2.7, z - 0.16, len / 2, 2.95, z, tar);
    b.quad(V(-len / 2 - 0.6, 2.8, z + 0.55), V(len / 2 + 0.6, 2.8, z + 0.55), V(len / 2 - 0.9, 4.4, z - 1.35), V(-len / 2 + 0.9, 4.4, z - 1.35), shingle);
  });
  b.box(-5.6, 0.5, -3.6, 5.6, 5.8, 3.6, tar, { top: false });
  roof(5.8, 11.6, 7.6, 3.6);
  b.box(-3.6, 7, -2.4, 3.6, 10.8, 2.4, tar2, { top: false });
  b.at(0, 0, 0, PI / 2, () => roof(10.8, 5.0, 7.4, 3.0));
  b.box(-1.5, 12.4, -1.5, 1.5, 15.4, 1.5, tar, { top: false });
  roof(15.4, 3.2, 3.2, 1.8);
  b.box(-0.7, 16.4, -0.7, 0.7, 18.4, 0.7, tar2, { top: false });
  b.lathe(0, 18.4, 0, [[1.1, 0], [0.55, 1.1], [0.04, 4.2]], shingle, { seg: 4, flat: true });
  b.beam(V(0, 22.6, 0), V(0, 23.8, 0), 0.08, tar).beam(V(-0.35, 23.3, 0), V(0.35, 23.3, 0), 0.08, tar);
  // apse with its own turret, and the carved west portal
  b.cyl(-8.2, 0.5, 0, 2.2, 2.2, 3.6, tar, { seg: 12, cap: false });
  b.cyl(-8.2, 4.1, 0, 2.7, 0.9, 1.8, shingle, { seg: 12, cap: false });
  b.cyl(-8.2, 5.9, 0, 0.9, 0.9, 1.2, tar2, { seg: 10, cap: false });
  b.cyl(-8.2, 7.1, 0, 1.2, 0.04, 2.2, shingle, { seg: 10, cap: false });
  b.at(7.05, 0, 0, PI / 2, () => {
    b.quad(V(-0.6, 0.5, 0.02), V(0.6, 0.5, 0.02), V(0.6, 2.6, 0.02), V(-0.6, 2.6, 0.02), 'door#2a180e');
    for (const x of [-0.82, 0.82]) b.cyl(x, 0.5, 0.05, 0.17, 0.17, 2.3, 'wood#7a5030', { seg: 8 });
    b.tri(V(-1.3, 2.8, 0.06), V(1.3, 2.8, 0.06), V(0, 4.6, 0.06), 'wood#6a4428');
    dragon(0, 4.4, 0, 0);
  });
}

// the small electric ferry of the fjord arm, along x
function fjordFerry(b) {
  const white = 'paint#eef0ee', dark = 'paint#1c2a3a';
  b.hull(0, 0, 0, 30, 8, 2.2, dark, { sheer: 0.5, rim: white, deck: 'metal#8a9096', stern: 0.75 });
  b.box(-10, 2.2, -3.2, 8, 4.8, 3.2, white);
  for (let x = -9.4; x < 7.4; x += 1.5) for (const k of [-1, 1]) {
    const q = [V(x, 2.9, k * 3.22), V(x + 1.15, 2.9, k * 3.22), V(x + 1.15, 4.3, k * 3.22), V(x, 4.3, k * 3.22)];
    if (k > 0) b.quad(...q, { l: 'window', cell: 3 }); else b.quad(q[1], q[0], q[3], q[2], { l: 'window', cell: 3 });
  }
  b.box(-10.4, 4.8, -3.5, 8.4, 5.0, 3.5, white, { bottom: true });
  for (const z of [-3.4, 3.4]) b.railing(V(-10, 5, z), V(8, 5, z), 1.0, white, { gap: 1.3 });
  b.box(3.5, 5, -1.8, 7, 7, 1.8, white);
  b.quad(V(7.02, 5.6, 1.7), V(7.02, 5.6, -1.7), V(7.02, 6.7, -1.7), V(7.02, 6.7, 1.7), 'glass#8fa8b8');
  for (let i = 0; i < 14; i++) farPerson(b, { x: -9 + i * 0.85, y: 5, z: (i % 2 ? 1 : -1) * (2.4 + (i % 3) * 0.3), coat: ['#b02a2a', '#2a5a8a', '#e8a020', '#3a6a4a', '#30343c'][i % 5], ry: (i % 2 ? 0 : PI), h: 1.7 });
  flagPole(b, -13.4, 0, 6, FLAGS.no, { w: 2.2 });
}

function kayak(b, colour) {
  b.hull(0, 0, 0, 3.6, 0.62, 0.26, `paint${colour}`, { sheer: 0.16, rim: `paint${colour}`, deck: `paint${colour}`, stern: 0.1 });
  person(b, { y: -0.3, pose: 'sit', ry: PI / 2, coat: '#d8421c', hat: 'cap', hatColour: '#1c2430', h: 1.6, arms: 'front' });
  b.beam(V(0.4, 0.72, -1.0), V(0.3, 0.6, 1.0), 0.03, 'wood#8a6a44');
  for (const z of [-1.1, 1.1]) blob(b, 0.35, 0.66 - z * 0.06, z, 0.02, 0.12, 0.2, 'paint#1c2430', { small: true });
}

// fruit stall with an honesty box, as at the farms along the western fjords
function fruitStall(b, rnd, sign) {
  b.box(-1.3, 0.75, -0.45, 1.3, 0.85, 0.45, 'wood#8a6a48', { bottom: true });
  for (const x of [-1.2, 1.2]) for (const z of [-0.38, 0.38]) b.beam(V(x, 0, z), V(x, z < 0 ? 2.2 : 0.75, z), 0.08, 'wood#6a5036');
  b.at(0, 2.25, -0.2, 0, () => sodRoof(b, rnd, 2.7, 1.2, 0, 0.4, 0.2));
  for (let k = 0; k < 6; k++) {
    const x = -1.0 + k * 0.4;
    b.box(x - 0.17, 0.85, -0.2, x + 0.17, 0.99, 0.25, 'wood#b89a6a');
    for (let i = 0; i < 26; i++) blob(b, x + (rnd() - 0.5) * 0.28, 1.0 + rnd() * 0.04, 0.02 + (rnd() - 0.5) * 0.38, 0.035, 0.035, 0.035, k % 2 ? 'paint#b01420' : 'paint#5a0c24', { small: true });
  }
  b.box(0.9, 0.85, -0.44, 1.2, 1.15, -0.25, 'paint#8e2a22');
  b.sign(sign, 0, 1.65, -0.38, { width: 1.8, back: true, edge: 'wood#6a5036' });
}

function salmonFisher(b) {
  person(b, { coat: '#5a6a3a', legs: '#3a3a30', hat: 'brim', hatColour: '#4a4430', arms: 'front' });
  b.beam(V(0.05, 1.05, 0.4), V(0.5, 3.0, 2.6), 0.025, 'wood#3a2a1a');
  b.beam(V(0.5, 3.0, 2.6), V(0.9, -0.6, 5.2), 0.006, 'paint#e8e8e8');
}

const NO_LEVEL = 0;
const NO_PASS = 5000;
const noHeight = (s) => 5 + 42 * smooth(NO_PASS - 80, NO_PASS + 700, s) + 0.6 * Math.sin(s / 170) * (1 - smooth(NO_PASS - 200, NO_PASS, s));
// (the Nærøyfjord is narrow: the far wall must stand over the water, not on the horizon)
const noFar = lake({ from: 8, shore: 5, width: 165, depth: 9, far: 330, farScale: 130 });
const noWall = mountains({ height: 270, from: 17, reach: 150, scale: 120, foot: 6 });
// the pass: bare rounded rock, small tarns, snow fields
const noTop = (side) => (s, a, ry, level) => {
  const tarn = smooth(0.15, 0.36, -fbm(s / 55 + side * 5, a / 40)) * smooth(14, 22, a) * (1 - smooth(70, 90, a));
  return lerp(ry - 0.4 + smooth(8, 40, a) * 7 * fbm(s / 40, (a * side) / 34) + smooth(60, 300, a) * 120 * ridged(s / 210 + side * 3, a / 190), ry - 5.5, tarn);
};

async function norwayInit(assets, kit) {
  await prewarm(kit, [['goat', {}, 1], ['goat', {}, 3], ['sheep', {}, 2]]);
  const fx = effects(kit), serif = kit.fonts.serif;
  const board = (lines, w, h, bg, fg, o = {}) => kit.sign({ w, h, lines, bg, fg, border: o.border ?? fg, lit: o.lit ?? 0.2, wear: 0.4 });
  const fruit = board([{ t: 'MORELLER · BRINGEBÆR', size: 0.17, font: serif }, { t: '40 kr', size: 0.2 }], 1.8, 0.62, '#f4f0e2', '#7a1420');
  const ferrySign = board([{ t: 'FERJEKAI', size: 0.3 }, { t: 'Gudvangen – Kaupanger', size: 0.18 }], 2.8, 0.8, '#1c4f9c', '#ffffff');
  const cafeSign = board([{ t: 'LANDHANDEL', size: 0.34, font: serif }], 3.6, 0.55, '#f4f2ea', '#1a2a20');
  const trollSign = kit.sign({
    w: 1.1, h: 1.1, bg: '#f6c92a', fg: '#141414', border: '#c8201c', lines: [], lit: 0.3, wear: 0.3,
    paint(g, pw) {
      g.strokeStyle = '#c8201c'; g.lineWidth = pw * 0.08; g.strokeRect(pw * 0.05, pw * 0.05, pw * 0.9, pw * 0.9);
      g.fillStyle = '#17130f';
      g.beginPath(); g.ellipse(pw * 0.5, pw * 0.6, pw * 0.14, pw * 0.2, 0, 0, TAU); g.fill();
      g.beginPath(); g.arc(pw * 0.5, pw * 0.34, pw * 0.12, 0, TAU); g.fill();
      g.beginPath(); g.moveTo(pw * 0.58, pw * 0.33); g.quadraticCurveTo(pw * 0.82, pw * 0.36, pw * 0.62, pw * 0.43); g.fill();
      for (let i = 0; i < 9; i++) { g.beginPath(); g.moveTo(pw * (0.38 + i * 0.03), pw * 0.26); g.lineTo(pw * (0.36 + i * 0.035), pw * (0.13 + (i % 2) * 0.04)); g.lineTo(pw * (0.41 + i * 0.03), pw * 0.25); g.fill(); }
      g.lineWidth = pw * 0.06; g.strokeStyle = '#17130f'; g.lineCap = 'round';
      for (const [x0, x1] of [[0.4, 0.3], [0.6, 0.68]]) { g.beginPath(); g.moveTo(pw * x0, pw * 0.55); g.lineTo(pw * x1, pw * 0.72); g.stroke(); g.beginPath(); g.moveTo(pw * x0 + (x1 > x0 ? -pw * 0.05 : pw * 0.05), pw * 0.72); g.lineTo(pw * x0 + (x1 > x0 ? pw * 0.02 : -pw * 0.02), pw * 0.9); g.stroke(); }
    },
  });

  const parts = {};
  await makeParts(kit, parts, {
    eno_red: (b) => nhouse(b, kit.rng(71), { turf: true }),
    eno_white: (b) => nhouse(b, kit.rng(72), { paint: '#eeece4', w: 9, door: '#2a4a3a' }),
    eno_ochre: (b) => nhouse(b, kit.rng(73), { paint: '#c8902c', w: 7.4 }),
    eno_red2: (b) => nhouse(b, kit.rng(74), { w: 10, floors: 2 }),
    eno_hytte: (b) => nhouse(b, kit.rng(75), { w: 6, d: 4.6, floors: 1, paint: '#4a2c1c', turf: true }),
    eno_barn: (b) => nhouse(b, kit.rng(76), { w: 12, d: 7, floors: 1, paint: '#8e2a22' }),
    eno_naust: (b) => naust(b, kit.rng(77)),
    eno_naust2: (b) => naust(b, kit.rng(78), { paint: '#c2bcae', turf: true }),
  });
  await makeParts(kit, parts, {
    eno_stabbur: (b) => stabbur(b, kit.rng(79)),
    eno_goat: (b) => goat(b, kit.rng(80), {}),
    eno_goat2: (b) => goat(b, kit.rng(81), { coat: '#6a5a4a', graze: true }),
    eno_sheep: [(b) => sheep(b, kit.rng(82), { face: '#d8d0c0', wool: '#e0dacb', graze: true, detail: 2 }), (b) => farSheep(b, { face: '#d8d0c0', graze: true })],
    eno_boat: (b) => rowboat(b, { hull: 'wood#6a4428', len: 4.6, beam: 1.4 }),
    eno_fence: (b) => fence(b, 8, { mat: 'wood#8a7a64', gap: 1.3, rails: [0.35, 0.65, 0.95] }),
    eno_pole: (b) => { b.cyl(0, -0.3, 0, 0.06, 0.04, 3.1, 'wood#7a5636', { seg: 6 }); b.cyl(0, 2.3, 0, 0.055, 0.055, 0.35, { l: 'paint', c: '#e8641c', glow: 0.4 }, { seg: 6 }); },
    // the old squared granite guard stones along the water, no two the same
    ...Object.fromEntries([0, 1, 2].map((i) => [`eno_stone${i}`, (b) => { const r = kit.rng(150 + i); for (const x of [-0.6, 0.6]) boulder(b, r, x + (r() - 0.5) * 0.2, 0.24, 0, 0.24 + r() * 0.08, 0.42 + r() * 0.2, 0.2 + r() * 0.06, { mossy: 0.3 }); }])),
    ...boulderParts(kit, 'eno_boulder', { mossy: 0.55 }),
  });

  const populate = (f) => {
    const h = f.half;
    for (let s = f.s0; s < f.s0 + f.length; s += 1) {
      const id = f.segmentAt(s).id;
      // guard stones along the water, snow poles over the top
      if (id === 'fjord' && s % 4 === 1 && !(s > NO_TUNNEL[0] - 2 && s < NO_TUNNEL[1] + 2)) f.put(`eno_stone${Math.floor(hash(s * 1.9) * 3)}`, s, -(h + 1.3), { rot: f.heading(s) + PI / 2 + (hash(s) - 0.5) * 0.5, y: f.roadY(s) - 0.3, scale: 0.85 + hash(s * 3.3) * 0.3 });
      if (id === 'pass' && s % 22 === 3) for (const k of [-1, 1]) f.put('eno_pole', s, k * (h + 0.9), { y: f.roadY(s) - 0.2, tilt: (hash(s + k) - 0.5) * 0.08 });
      if (id === 'valley') {
        if (s % 8 === 2 && f.free(s, h + 3.5, 1)) f.put('eno_fence', s, h + 3.5, { rot: f.heading(s) + PI / 2, y: f.roadY(s) - 0.3 });
        if (s % 120 === 60) { const k = hash(s) < 0.5 ? -1 : 1, d = k * (h + 22 + hash(s + 1) * 14); if (k > 0 && f.free(s, d, 8)) { f.put(hash(s + 2) < 0.5 ? 'eno_white' : 'eno_red', s, d, { face: 'road', y: f.groundY(s, d) - 0.1 }); f.put('eno_barn', s + 16, d + 7, { face: 'along', y: f.groundY(s + 16, d + 7) - 0.2 }); f.reserve(s - 8, s + 24, d - 7, d + 12); } }
        if (s % 31 === 17) for (let i = 0; i < 4; i++) { const d = h + 6 + f.rnd() * 14, q = s + f.rnd() * 10; if (f.free(q, d, 1)) f.put('eno_sheep', q, d, { rot: f.rnd() * 6, y: f.groundY(q, d) - 0.04 }); }
      }
      if (id === 'village') {
        if (s % 16 === 7) {
          const d = h + 8 + (hash(s) > 0.5 ? 5 : 0);
          if (f.free(s, d, 4)) { f.put(['eno_red', 'eno_white', 'eno_ochre', 'eno_red2', 'eno_red', 'eno_white'][Math.floor(hash(s * 3.1) * 6)], s, d, { face: 'road', y: f.roadY(s) - 0.1, rot: (hash(s * 2) - 0.5) * 0.3 }); f.reserve(s - 6, s + 6, d - 5, d + 5); }
        }
        if (s % 13 === 4 && hash(s * 9) > 0.22) f.put(hash(s) < 0.82 ? 'eno_naust' : 'eno_naust2', s, -(h + 9.5 + hash(s * 4) * 2.5), { rot: f.heading(s) - PI / 2, y: f.level + 1.5 + hash(s * 5) * 0.5 });
        if (s % 29 === 11) f.put('eno_boat', s, -(h + 18 + hash(s) * 8), { rot: hash(s * 7) * 6, y: f.level - 0.04 });
      }
    }
  };

  const road = (f, s) => f.roadY(s);
  const stand = (f, s, d) => f.groundY(s, d) - 0.05;
  const signPost = (f, s, k, region, w = 2.4, y = 1.9) => f.build((b) => {
    for (const x of region.w > 1.5 ? [-w / 2 + 0.25, w / 2 - 0.25] : [0]) b.cyl(x, -0.3, -0.04, 0.05, 0.05, y + 0.6, 'metal#8c9096', { seg: 7 });
    b.sign(region, 0, y, 0.02, { back: true });
  }, s, k * (f.half + 1.5), { face: 'driver', y: road(f, s) - 0.1 });

  const events = {
    stabbur(f) {
      const s = f.at, d = f.half + 9;
      f.build((b) => stabbur(b, f.rnd), s, d, { face: 'road', y: stand(f, s, d) });
      f.build((b) => flagPole(b, 0, 0, 10, FLAGS.no, { w: 2.6 }), s + 9, f.half + 6, { y: road(f, s) - 0.3 });
      f.reserve(s - 5, s + 11, f.half + 2, d + 5);
    },
    goats(f) {
      for (let i = 0; i < 11; i++) {
        const s = f.at + i * 2.6 + f.rnd() * 2, d = (i % 4 ? 1 : -1) * (f.half + 0.6 + f.rnd() * 2.4);
        f.put(i % 3 ? 'eno_goat' : 'eno_goat2', s, d, { rot: f.rnd() * 6, y: stand(f, s, d) });
      }
    },
    turfhouse(f) {
      const s = f.at, d = f.half + 11;
      f.put('eno_red', s, d, { face: 'road', y: stand(f, s, d) - 0.05 });
      // the goat that grazes the roof
      f.put('eno_goat', s - 1.2, d - 0.9, { y: road(f, s) + 6.6, rot: 0.2 });
      f.put('eno_hytte', s + 13, d + 3, { face: 'road', y: stand(f, s + 13, d + 3) });
      for (let i = 0; i < 3; i++) f.put('eno_fence', s - 6 + i * 8, f.half + 4, { rot: f.heading(s) + PI / 2, y: road(f, s) - 0.3 });
      f.reserve(s - 9, s + 18, f.half + 2, d + 8);
    },
    salmon(f) {
      const s = f.at;
      for (let d = f.half + 6; d < 70; d += 1) {
        if (f.groundY(s, -d) > f.level + 0.25) continue;
        f.build((b) => salmonFisher(b), s, -(d - 0.6), { y: f.level - 0.1, rot: -PI / 2 });
        break;
      }
    },
    sheep(f) {
      for (let i = 0; i < 12; i++) {
        const s = f.at + i * 3 + f.rnd() * 2, d = (i % 3 ? -1 : 1) * (f.half + 0.7 + f.rnd() * 2.2);
        f.put('eno_sheep', s, d, { rot: f.rnd() * 6, y: stand(f, s, d) });
      }
    },
    fruit(f) {
      const s = f.at, d = f.half + 3.4;
      f.build((b) => fruitStall(b, f.rnd, fruit), s, d, { face: 'road', y: road(f, s) - 0.25 });
      for (let i = 0; i < 8; i++) f.build((b) => shrub(b, f.rnd, { r: 1.1, h: 2.4, n: 190, blooms: ['paint#a01020'] }), s - 14 + i * 4, f.half + 9 + (i % 2) * 3, { y: stand(f, s - 14 + i * 4, f.half + 9 + (i % 2) * 3) });
      f.reserve(s - 16, s + 18, f.half + 1, f.half + 14);
    },
    village(f) {
      const s = f.at;
      signPost(f, s - 6, 1, ferrySign, 2.6);
      f.build((b) => { nhouse(b, f.rnd, { w: 9, paint: '#eeece4', floors: 1, door: '#1f3a5a' }); b.sign(cafeSign, 0, 2.7, 3.25, { width: 3.6, back: false }); }, s + 10, f.half + 8, { face: 'road', y: road(f, s) - 0.1 });
      for (let i = 0; i < 4; i++) f.build((b) => flagPole(b, 0, 0, 8, FLAGS.no, { w: 2 }), s + i * 11, f.half + 3.2, { y: road(f, s) - 0.3 });
      f.reserve(s + 2, s + 18, f.half + 1, f.half + 14);
    },
    boathouses(f) {
      // a row of red boathouses with their slips and boats
      for (let i = 0; i < 6; i++) {
        const s = f.at + i * 7;
        f.put(i === 3 ? 'eno_naust2' : 'eno_naust', s, -(f.half + 10), { rot: f.heading(s) - PI / 2, y: f.level + 1.7 + (i % 3) * 0.25 });
        if (i % 2 === 0) f.put('eno_boat', s + 3, -(f.half + 16 + i), { rot: f.heading(s) + 0.2 * i, y: f.level - 0.04 });
      }
      f.reserve(f.at - 6, f.at + 42, -30, -(f.half + 1));
    },
    ferry(f) {
      const s = f.at, d = -(f.half + 30), y = f.level;
      f.build((b) => {
        b.box(-4, -5, -3.6, 4, 0.5, 3.6, 'concrete#9a968c');
        for (let x = -3.6; x < 3.8; x += 1.8) for (const z of [-3.75, 3.75]) b.cyl(x, -3, z, 0.16, 0.16, 3.9, 'wood#4a3a2a', { seg: 7 });
        for (const x of [-2.6, 2.6]) blob(b, x, 0.75, 3.2, 0.14, 0.24, 0.14, 'metal#1a1a1c', { small: true });
      }, s, -(f.half + 9), { y: y + 0.7 });
      const boat = f.build((b) => fjordFerry(b), s + 4, d, { y: y - 0.3, rot: PI / 2 });
      return { update: ({ t }) => { boat.position.y = y - 0.3 + Math.sin(t * 0.7) * 0.05; } };
    },
    kayaks(f) {
      const list = [];
      const colours = ['#e8641c', '#e8c020', '#c8202a', '#2a8ac0', '#3aa050'];
      for (let i = 0; i < 6; i++) list.push({ m: f.build((b) => kayak(b, colours[i % 5]), f.at + i * 8 + (i % 2) * 5, -(f.half + 20 + (i % 3) * 7), { y: f.level - 0.02, rot: f.heading(f.at) + PI / 2 + (i % 3 - 1) * 0.2 }), i });
      return { update: ({ t }) => list.forEach(({ m, i }) => { m.position.z -= 0.012; m.position.y = f.level - 0.02 + Math.sin(t * 1.3 + i) * 0.04; }) };
    },
    viewpoint(f) {
      const s = f.at, d = -(f.half + 3.6), y = road(f, s) - 0.15;
      f.build((b) => {
        b.box(-6, -1.4, -2, 6, 0.12, 2.6, 'concrete#9a968c');
        b.railing(V(-6, 0.12, -1.85), V(6, 0.12, -1.85), 1.1, 'metal#4a5056', { gap: 0.4 });
        for (const [x, c] of [[-3.2, '#b02a2a'], [2.4, '#e8a020']]) person(b, { x, y: 0.12, z: -1.2, ry: PI, coat: c, hat: x > 0 ? 'beanie' : undefined, hatColour: '#2a2a30', arms: x > 0 ? 'front' : 'down' });
        bench(b);
      }, s, d, { face: 'road', y });
      f.reserve(s - 8, s + 8, -(f.half + 9), -(f.half + 1));
    },
    sisters(f) {
      // seven thin falls side by side down the far wall of the fjord
      const lib = [];
      for (let i = 0; i < 7; i++) {
        const s = f.at + i * 16 + (i % 3) * 5, path = [];
        let top = 0;
        for (let d = 188; d < 420; d += 8) { const y = f.groundY(s, -d); if (y > top) top = y; if (top > 150 - (i % 3) * 25) break; }
        for (let d = 370; d >= 180; d -= 9) { const y = f.groundY(s, -d); if (y < top + 2) path.push([s + Math.sin(d * 0.07 + i) * 2, -d, Math.max(f.level + 0.5, y + 1.6)]); }
        if (path.length > 2) lib.push(fx.waterfall(f, path, { w0: 1.8 + (i % 3), w1: 5 + (i % 4) * 1.8, spray: i % 2 === 0, across: V(-0.82, 0, 0.58) }));
      }
    },
    church(f) {
      const s = f.at, d = f.half + 28;
      f.build((b) => staveChurch(b), s, d, { face: 'road', y: stand(f, s, d) - 0.1 });
      for (let i = 0; i < 26; i++) f.build((b) => extrude(b, [[-0.28, -0.2], [0.28, -0.2], [0.28, 0.7], [0, 0.95], [-0.28, 0.7]], -0.05, 0.05, i % 3 ? 'stone#8a877e' : 'wood#3a2a1c'), s - 9 + (i % 9) * 2.2, f.half + 7 + Math.floor(i / 9) * 2.4, { face: 'road', y: stand(f, s - 9 + (i % 9) * 2.2, f.half + 9) });
      for (let ds = -16; ds <= 16; ds += 8) f.put('eno_fence', s + ds, f.half + 4, { rot: f.heading(s + ds) + PI / 2, y: road(f, s) - 0.3 });
      f.reserve(s - 18, s + 18, f.half + 2, d + 14);
    },
    farm(f) {
      const s = f.at, d = f.half + 15;
      f.put('eno_white', s, d + 4, { face: 'road', y: stand(f, s, d + 4) - 0.1 });
      f.put('eno_barn', s + 18, d, { face: 'along', y: stand(f, s + 18, d) - 0.1 });
      f.put('eno_stabbur', s - 12, d - 2, { face: 'road', y: stand(f, s - 12, d - 2) });
      f.build((b) => {
        // hay drying on the long wire racks of the old farms
        for (let i = 0; i < 9; i++) b.cyl(-8 + i * 2, -0.3, 0, 0.07, 0.05, 1.9, 'wood#7a6248', { seg: 6 });
        for (const y of [0.6, 1.0, 1.4]) b.beam(V(-8, y, 0), V(8, y, 0), 0.02, 'metal#5a5a5a');
        for (let i = 0; i < 1400; i++) { const x = -8 + f.rnd() * 16, y = 0.55 + f.rnd() * 0.95, z = (f.rnd() - 0.5) * 0.4; b.blade(V(x, y, z), V(x + 0.05, y, z), V(x + (f.rnd() - 0.5) * 0.3, y - 0.45, z + (f.rnd() - 0.5) * 0.3), f.rnd() < 0.5 ? 'leaf#b8a858' : 'leaf#98a048'); }
      }, s + 2, f.half + 6, { face: 'road', y: road(f, s) - 0.3 });
      f.reserve(s - 18, s + 26, f.half + 2, d + 11);
    },
    troll(f) {
      signPost(f, f.at, 1, trollSign, 1.1, 1.8);
      f.build((b) => { for (let i = 0; i < 60; i++) { const t = i / 60, a = i * 2.4; blob(b, Math.cos(a) * 1.6 * (1 - t), t * 2.6, Math.sin(a) * 1.6 * (1 - t), 0.45 * (1 - t * 0.4), 0.28, 0.4 * (1 - t * 0.4), i % 3 ? 'stone#a8a49a' : 'stone#8f8c84', { small: true, rot: { ry: a } }); } }, f.at + 14, -(f.half + 5), { y: stand(f, f.at + 14, -(f.half + 5)) });
    },
    cairns(f) {
      for (let i = 0; i < 14; i++) {
        const s = f.at + i * 6 + f.rnd() * 4, d = (i % 3 ? 1 : -1) * (f.half + 4 + f.rnd() * 14), y = stand(f, s, d);
        if (y < f.level) continue;
        f.build((b) => { let yy = 0; for (let k = 0; k < 7; k++) { const q = 0.5 - k * 0.055; blob(b, (f.rnd() - 0.5) * 0.14, yy + q * 0.36, (f.rnd() - 0.5) * 0.14, q, q * 0.42, q * 0.85, k % 2 ? 'stone#aca89c' : 'stone#8c8a82', { small: true, rot: { ry: f.rnd() * 3 } }); yy += q * 0.66; } }, s, d, { y });
      }
    },
    camp(f) {
      const s = f.at, d = f.half + 8;
      f.build((b) => {
        person(b, { x: -1.2, coat: '#b02a2a', hat: 'beanie', hatColour: '#1c2430' });
        person(b, { x: 1.3, pose: 'sit', coat: '#2a5a8a', ry: -0.8 });
        for (const [x, c] of [[-4.2, '#e8641c'], [4.4, '#3a6a4a']]) b.at(x, 0, -1, x * 0.1, () => {
          b.tri(V(-1.3, 0, 1.4), V(1.3, 0, 1.4), V(0, 1.45, 1.4), `fabric${c}`);
          b.quad(V(-1.3, 0, 1.4), V(0, 1.45, 1.4), V(0, 1.45, -1.4), V(-1.3, 0, -1.4), `fabric${c}`, { double: true });
          b.quad(V(0, 1.45, 1.4), V(1.3, 0, 1.4), V(1.3, 0, -1.4), V(0, 1.45, -1.4), `fabric${c}`, { double: true });
        });
      }, s, d, { face: 'road', y: stand(f, s, d) });
    },
  };

  return {
    parts, populate, events,
    update({ t }) { fx.update(t); },
    backdrop(b) {
      b.range({ r0: 960, r1: 1700, na: 960, nr: 40, height: (x, z, th, t) => {
        const wx = x + 90 * b.fbm(z / 300, x / 300, 3), wz = z + 90 * b.fbm(x / 300, z / 300 + 7, 3);
        return b.crest(t, x, z) * b.sunGap(th, 0.45) * (60 + 340 * b.ridged(wx / 430, wz / 430));
      } }, { rock: '#575a5e', rock2: '#6e6a62', veg: '#22381e', vegLine: 190, vegAmt: 1, snowLine: 250, snowAmt: 1, haze: 0.24, bump: 1.2 }, -20);
      b.range({ r0: 1900, r1: 2900, na: 900, nr: 40, height: (x, z, th, t) => {
        const wx = x + 150 * b.fbm(z / 420, x / 420, 3), wz = z + 150 * b.fbm(x / 420, z / 420 + 7, 3);
        return b.crest(t, x, z) * b.sunGap(th, 0.4) * (80 + 520 * b.ridged(wx / 600 + 3, wz / 600) ** 1.25);
      } }, { rock: '#4f545e', rock2: '#6a6a6c', snowLine: 260, snowAmt: 1, streak: 0.8, haze: 0.4, bump: 1.2 }, -30);
    },
  };
}

const NO_GREEN = { land: ['meadow', [0.72, 1.12, 0.55]], verge: ['meadow', [0.85, 1.1, 0.55]], shore: ['rock', [0.72, 0.72, 0.7]], rock: { above: 55, tint: [0.66, 0.68, 0.7] } };
// the fjord and valley walls: dark gneiss in beds, streaked black where water seeps, birch on the ledges
const NO_WALL = { ...NO_GREEN, rock: { above: 24, tint: [0.62, 0.66, 0.68] }, at: rockFace({ from: 24, rise: 20, tint: [0.62, 0.66, 0.69], bed: 11, snow: 165, green: -0.02, veg: [0.5, 0.82, 0.42], top: 160 }) };
// inside the road tunnel there is bare concrete at the road's edge, no grass
const NO_TUNNEL = [3200, 3320];
const NO_FJORD = { ...NO_WALL, at: (s, d, y, ry) => (s > NO_TUNNEL[0] - 1 && s < NO_TUNNEL[1] + 1 && Math.abs(d) < 9 ? ['paving', [0.2, 0.2, 0.2]] : NO_WALL.at(s, d, y, ry)) };
const NO_WOOD = [
  { kind: 'grass', per100: 17, d: [4, 26], h: [0.3, 0.6] },
  { kind: 'daisy', per100: 7, d: [4, 18], h: [0.2, 0.45] },
  { kind: 'lupine', per100: 7, d: [4, 12], h: [0.5, 0.9] },
  { kind: 'fir', per100: 8, d: [30, 120], h: [9, 17], bias: 0.9 },
  { kind: 'airy', per100: 4, d: [11, 60], h: [5, 10] },
  { kind: 'eno_boulder0', per100: 0.6, d: [7, 50], scale: [0.5, 1.6] },
  { kind: 'eno_boulder2', per100: 0.6, d: [7, 50], scale: [0.4, 1.3] },
  { kind: 'eno_boulder3', per100: 0.6, d: [12, 60], scale: [0.8, 2.2] },
];

const NORWAY = {
  id: 'no-fjord',
  country: 'Na Uy', name: 'Vịnh hẹp Nærøyfjord', flag: '🇳🇴', continent: 'europe', leftHand: false,
  blurb: 'Vách núi dựng đứng, thác đổ xuống vịnh xanh, nhà gỗ đỏ mái cỏ và đèo còn tuyết',
  kind: ['fjord', 'mountain', 'waterfall', 'village'],
  season: 'summer',
  road: { lanes: 2, laneWidth: 2.75, shoulder: 0.3, surface: 'asphalt', bend: 0.75, height: noHeight, markings: { centre: 'dashed-yellow', edge: 'white' } },
  water: { level: NO_LEVEL, color: '#1d4a46', mix: 0.62, waves: 0.18 },
  times: { day: 3, sunset: 3, dawn: 3, night: 1 },
  weather: { clear: 4, overcast: 3, rain: 1, storm: 0, snow: 0, fog: 1, drizzle: 1, mist: 2 },
  air: { tint: '#aebfd0', mix: 0.12, near: 300, far: 1700 },
  traffic: { density: 0.18, mix: { hatch: 2.5, suv: 2, wagon: 2, camper: 2.5, van: 1, bicycle: 1, moto: 1, bus: 0.3 } },
  people: { density: 0.1, dress: ['áo khoác gió', 'áo len đan', 'mũ len', 'ủng đi bộ'], activities: ['đi bộ đường dài', 'chụp ảnh', 'câu cá', 'chèo kayak'] },
  signs: { style: 'nordic', name: 'GUDVANGEN', alt: 'Aurland', board: { bg: '#f4f2ea', fg: '#141414' } },
  authentic: {
    stabbur: 'Stabbur, nhà kho gỗ kê trên cột đá chống chuột, mái cỏ',
    goats: 'Dê của các trại làm phô mai nâu (brunost) ở Aurland',
    waterfall: 'Thác nước tuyết tan đổ xuống thung lũng đầu hè',
    turfhouse: 'Nhà gỗ mái cỏ truyền thống, đôi khi có dê gặm cỏ trên mái',
    salmon: 'Câu cá hồi bằng cần trên sông Flåm',
    sheep: 'Cừu thả rông cả mùa hè ở Na Uy',
    fruit: 'Sạp anh đào và mâm xôi tự phục vụ của các vườn quả ven vịnh',
    village: 'Làng nhà gỗ sơn đỏ, trắng ở đầu vịnh với bến phà',
    boathouses: 'Naust, nhà để thuyền bên mép nước',
    ferry: 'Phà điện đi dọc Nærøyfjord (Di sản UNESCO)',
    kayaks: 'Chèo kayak trên mặt vịnh phẳng lặng',
    viewpoint: 'Điểm dừng ngắm vịnh hẹp',
    sisters: 'Chùm thác song song như thác Bảy Chị Em ở Geirangerfjord',
    tunnel: 'Na Uy đục rất nhiều hầm đường bộ xuyên núi ven vịnh',
    church: 'Nhà thờ gỗ (stavkirke) thế kỷ 12 kiểu Borgund ở Lærdal',
    farm: 'Trại vùng vịnh với giàn phơi cỏ khô hesje',
    troll: 'Biển cảnh báo quỷ troll nổi tiếng trên đường Trollstigen',
    cairns: 'Ụ đá dẫn đường trên cao nguyên núi',
    camp: 'Cắm trại tự do (allemannsretten) là quyền của mọi người ở Na Uy',
    animals: 'Tuần lộc hoang trên cao nguyên Na Uy',
    birds: 'Đại bàng biển lượn trên vịnh',
    boats: 'Du thuyền ngắm vịnh hẹp',
  },
  route: {
    length: 6400, limit: 50,
    zones: [{ from: 0, limit: 60 }, { from: 1350, limit: 30 }, { from: 2150, limit: 50 }, { from: 5000, limit: 50 }],
    blend: 150,
    segments: [
      { at: 0, id: 'valley', name: 'Thung lũng Flåm', terrain: sides(valley({ from: 16, depth: 4.6, run: 14, floor: 60, rise: 260 }), mountains({ height: 230, from: 42, reach: 170, scale: 130, foot: 8 })), ground: NO_WALL, plants: NO_WOOD },
      {
        at: 1300, id: 'village', name: 'Làng Gudvangen', pavement: 1.4, terrain: sides(noFar, mountains({ height: 250, from: 36, reach: 160, scale: 130, foot: 4 })), ground: { ...NO_WALL, pave: ['paving', [0.62, 0.6, 0.56]] },
        plants: [{ kind: 'grass', per100: 30, d: [6, 30], h: [0.3, 0.55] }, { kind: 'airy', per100: 4, d: [22, 60], side: 'right', h: [5, 9] }, { kind: 'fir', per100: 16, d: [46, 150], side: 'right', h: [9, 17] }],
      },
      {
        at: 2300, id: 'fjord', name: 'Đường ven Nærøyfjord', terrain: sides(noFar, noWall), ground: NO_FJORD,
        plants: [{ kind: 'grass', per100: 20, d: [3.6, 14], h: [0.3, 0.6] }, { kind: 'fern', per100: 12, d: [5, 16], side: 'right', h: [0.5, 1] }, { kind: 'airy', per100: 10, d: [9, 40], side: 'right', h: [5, 10] }, { kind: 'fir', per100: 16, d: [22, 110], side: 'right', h: [8, 15] }, { kind: 'lupine', per100: 14, d: [3.6, 7], side: 'left', h: [0.5, 0.9] }, { kind: 'eno_boulder0', per100: 2.5, d: [6, 17], side: 'right', scale: [0.5, 1.7] }, { kind: 'eno_boulder1', per100: 2.5, d: [6, 17], side: 'right', scale: [0.4, 1.3] }, { kind: 'eno_boulder2', per100: 2, d: [8, 30], side: 'right', scale: [0.7, 2.1] }, { kind: 'eno_boulder3', per100: 1.5, d: [6, 17], side: 'right', scale: [0.5, 1.2] }],
      },
      { at: 4050, id: 'church', name: 'Lærdal · nhà thờ gỗ', terrain: sides(flat({ drop: 0.3, rough: 1.2 }), hills({ amp: 6, from: 40, reach: 90, rise: 60 })), ground: NO_GREEN, plants: [...NO_WOOD.slice(0, 3), { kind: 'fir', per100: 16, d: [46, 150], h: [9, 17] }, { kind: 'airy', per100: 4, d: [34, 70], h: [5, 9] }] },
      {
        at: NO_PASS, id: 'pass', name: 'Đỉnh đèo còn tuyết', terrain: sides(noTop(-1), noTop(1)),
        ground: { land: ['rock', [0.74, 0.76, 0.74]], verge: ['soil', [0.7, 0.68, 0.6]], shore: ['rock', [0.55, 0.56, 0.56]], at: (s, d, y, ry) => { const n = fbm(s / 34, d / 22); return Math.abs(d) > 6 && n > 0.17 ? ['sand', [2.7, 2.8, 3.0]] : n < -0.08 ? ['meadow', [0.78, 0.82, 0.48]] : null; } },
        plants: [{ kind: 'grass', per100: 16, d: [3.6, 30], h: [0.15, 0.35], tint: '#a89a58' }, ...[0, 1, 2, 3].map((i) => ({ kind: `eno_boulder${i}`, per100: 2.2, d: [5 + i, 60], scale: [0.3, 1.5] }))],
      },
    ],
    events: [
      { at: 130, span: 10, kind: 'stabbur', name: 'Nhà kho stabbur' },
      { at: 320, span: 30, kind: 'goats', name: 'Đàn dê Aurland' },
      { at: 500, kind: 'waterfall', name: 'Thác tuyết tan', params: { d: 74, height: 70, width: 14 } },
      { at: 700, span: 18, kind: 'turfhouse', name: 'Nhà mái cỏ' },
      { at: 900, span: 6, kind: 'salmon', name: 'Người câu cá hồi' },
      { at: 1090, span: 30, kind: 'sheep', name: 'Cừu trên đường' },
      { at: 1240, span: 16, kind: 'fruit', name: 'Sạp quả bên vườn' },
      { at: 1450, span: 34, kind: 'village', name: 'Làng Gudvangen' },
      { at: 1650, span: 40, kind: 'boathouses', name: 'Dãy nhà thuyền đỏ' },
      { at: 1900, span: 14, kind: 'ferry', name: 'Phà trên vịnh', lead: 900, trail: 200 },
      { at: 2150, span: 40, kind: 'kayaks', name: 'Thuyền kayak' },
      { at: 2380, span: 8, kind: 'viewpoint', name: 'Điểm ngắm vịnh' },
      { at: 2600, span: 130, kind: 'sisters', name: 'Thác Bảy Chị Em', lead: 800, trail: 250 },
      { at: 2880, kind: 'birds', name: 'Đại bàng biển', params: { d: -60, count: 4, height: 30, color: '#4a3a2c', size: 2 } },
      { at: 3060, kind: 'boats', name: 'Du thuyền trên vịnh', params: { type: 'ferry', d: -150, count: 1 } },
      { at: NO_TUNNEL[0], span: NO_TUNNEL[1] - NO_TUNNEL[0], kind: 'tunnel', name: 'Hầm xuyên núi' },
      { at: 3520, kind: 'waterfall', name: 'Thác trên vách đá', params: { d: 66, height: 110, width: 10 } },
      { at: 3760, span: 8, kind: 'viewpoint', name: 'Ngắm thác' },
      { at: 3960, span: 40, kind: 'kayaks', name: 'Kayak trong sương' },
      { at: 4200, span: 30, kind: 'farm', name: 'Trại ven sông' },
      { at: 4480, span: 30, kind: 'church', name: 'Nhà thờ gỗ Borgund', lead: 900, trail: 220, clear: [4, 46] },
      { at: 4720, span: 30, kind: 'goats', name: 'Dê bên đường' },
      { at: 4930, span: 10, kind: 'troll', name: 'Coi chừng quỷ troll' },
      { at: 5150, kind: 'waterfall', name: 'Thác đầu đèo', params: { d: -60, height: 30, width: 10 } },
      { at: 5380, span: 80, kind: 'cairns', name: 'Ụ đá dẫn đường' },
      { at: 5640, kind: 'animals', name: 'Đàn tuần lộc', params: { species: 'reindeer', d: 24, count: 14 } },
      { at: 5850, span: 8, kind: 'camp', name: 'Lều trại bên hồ' },
      { at: 6080, span: 30, kind: 'sheep', name: 'Cừu trên cao nguyên' },
      { at: 6300, span: 40, kind: 'cairns', name: 'Cao nguyên đá' },
    ],
  },
  init: norwayInit,
};

/* ============================================================================================
   THE BERNESE OBERLAND in high summer: the trough of Lauterbrunnen between its limestone walls,
   falls coming off the rim, sun-browned chalets hung with geraniums, cows coming down with
   flower crowns, and the cog railway up to the meadows under Eiger, Moench and Jungfrau.
   ============================================================================================ */
// a Bernese chalet: whitewashed plinth storey, dark larch above, deep eaves, carved balconies
function chalet(b, rnd, { w = 10, d = 9, floors = 2, wood = '#6a4024', shutter = '#2f5a3a', far = false } = {}) {
  const fh = 2.6, zf = d / 2, H = 0.5 + 2.6 + floors * fh, timber = `wood${wood}`, trim = 'wood#b98a52', rise = d * 0.2 + w * 0.12;
  b.box(-w / 2, -1.6, -zf, w / 2, 0.5, zf, 'rubble#8a857c');
  b.box(-w / 2, 0.5, -zf, w / 2, 3.1, zf, 'stucco#efe9da', { top: false });
  b.box(-w / 2 - 0.04, 3.1, -zf - 0.04, w / 2 + 0.04, H, zf + 0.04, timber, { top: false });
  for (let y = 3.3; y < H && !far; y += 0.64) for (const s of [-1, 1]) b.box(-w / 2 - 0.07, y, s * zf - 0.05, w / 2 + 0.07, y + 0.06, s * zf + 0.05, 'wood#4a2a16', { top: false });
  for (let k = 0; k < 4; k++) b.at(0, 0, 0, (k * PI) / 2, () => {
    const len = k % 2 ? d : w, z = (k % 2 ? w / 2 : d / 2) + 0.06, n = Math.max(2, Math.round(len / 2.5));
    for (let fl = 0; fl <= floors; fl++) {
      const y = fl ? 3.1 + (fl - 1) * fh + 0.8 : 1.3;
      for (let i = 0; i < n; i++) {
        const x = -len / 2 + ((i + 0.5) * len) / n;
        if (!k && !fl && i === 0) { b.quad(V(x - 0.55, 0.5, z), V(x + 0.55, 0.5, z), V(x + 0.55, 2.6, z), V(x - 0.55, 2.6, z), 'door#5a3418'); continue; }
        win(b, x, y, z, 0.85, 1.05, { frame: 'paint#f2eee2', cross: true, shutter: !far && (k === 0 || k % 2) ? `paint${shutter}` : undefined, sill: false });
        if (!far && !k && fl && rnd() < 0.85) { b.box(x - 0.5, y - 0.22, z, x + 0.5, y - 0.04, z + 0.2, trim); flowers(b, x, y - 0.02, z + 0.12, 1.0, rnd, { heads: ['#d8141f', '#e8305a', '#f4efe0'], n: 10 }); }
      }
    }
  });
  // balconies across the gable front, each with its cut-board parapet and boxes of geraniums
  for (let fl = 1; fl <= floors; fl++) {
    const y = 3.1 + (fl - 1) * fh, z = zf + 1.0;
    b.box(-w / 2 - 0.3, y - 0.14, zf, w / 2 + 0.3, y, z, trim, { bottom: true });
    if (far) b.box(-w / 2 - 0.3, y, z - 0.06, w / 2 + 0.3, y + 0.82, z, trim);
    else for (let x = -w / 2 - 0.2; x <= w / 2 + 0.2; x += 0.42) b.quad(V(x - 0.15, y, z), V(x + 0.15, y, z), V(x + 0.15, y + 0.82, z), V(x - 0.15, y + 0.82, z), (Math.round(x * 3) & 1) ? trim : 'wood#a87a46', { double: true });
    b.box(-w / 2 - 0.34, y + 0.82, z - 0.12, w / 2 + 0.34, y + 0.95, z + 0.04, timber);
    for (let x = -w / 2 + 0.6; x < w / 2 && !far; x += 1.3) flowers(b, x, y + 0.98, z - 0.04, 1.1, rnd, { heads: ['#d8141f', '#c8102e', '#e8406a'], n: 13 });
    for (const s of [-1, 1]) b.box(s * (w / 2 + 0.2) - 0.08, y, zf, s * (w / 2 + 0.2) + 0.08, y + fh - 0.15, zf + 0.12, timber);
  }
  // gable and the great overhanging roof, ridge running back from the front
  for (const s of [-1, 1]) {
    b.tri(V(s * -w / 2, H, s * zf), V(s * w / 2, H, s * zf), V(0, H + rise, s * zf), timber);
  }
  win(b, 0, H + 0.35, zf + 0.02, 0.9, 0.9, { frame: 'paint#f2eee2', cross: true });
  b.at(0, 0, 0.5, PI / 2, () => b.gable(0, H, 0, d + 1.6, w, rise, 'darktile#5a4438', { over: 1.25, under: 'wood#c09258' }));
  for (const s of [-1, 1]) {
    b.beam(V(s * (w / 2 + 1.25), H - (1.25 * rise) / (w / 2), zf + 1.35), V(0, H + rise + 0.02, zf + 1.35), 0.22, trim);
    b.beam(V(s * (w / 2 - 0.1), H - 1.0, zf), V(s * (w / 2 + 0.6), H - 0.15, zf + 1.1), 0.13, timber);
  }
  chimney(b, w * 0.22, H + rise * 0.6, -1, { w: 0.6, d: 0.6, h: 0.8, mat: 'rubble#8a857c', pots: 1 });
  // the winter's firewood stacked against the side wall
  for (let i = 0; i < (far ? 0 : 36); i++) { const z = -zf + 0.6 + (i % 12) * 0.34, y = 0.62 + Math.floor(i / 12) * 0.3; b.mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.5, 5).rotateZ(PI / 2).translate(-w / 2 - 0.3, y, z), i % 3 ? 'wood#a87a4a' : 'wood#7a5030'); }
}

// stadel: the small hay barn on stone-capped posts, grey-brown larch
function stadel(b, rnd) {
  for (const x of [-1.9, 1.9]) for (const z of [-1.5, 1.5]) { b.cyl(x, -0.6, z, 0.17, 0.15, 1.1, 'wood#4a3422', { seg: 7 }); b.cyl(x, 0.5, z, 0.38, 0.38, 0.12, 'rock#98938a', { seg: 9 }); }
  for (let i = 0; i < 10; i++) b.box(-2.3 - (i % 2) * 0.12, 0.62 + i * 0.27, -1.9, 2.3 + (i % 2) * 0.12, 0.62 + i * 0.27 + 0.23, 1.9, i % 2 ? 'wood#6a4a30' : 'wood#7a5a3c');
  b.quad(V(-0.45, 0.9, 1.94), V(0.45, 0.9, 1.94), V(0.45, 2.6, 1.94), V(-0.45, 2.6, 1.94), 'door#4a3020');
  for (const s of [-1, 1]) b.tri(V(s * -2.3, 3.3, s * 1.9), V(s * 2.3, 3.3, s * 1.9), V(0, 4.5, s * 1.9), 'wood#5a3a24');
  b.at(0, 0, 0, PI / 2, () => b.gable(0, 3.3, 0, 3.8, 4.6, 1.2, 'rubble#77746c', { over: 0.7, under: 'wood#8a6a48' }));
}

// the white village church under its steep spire
function swissChurch(b) {
  const white = 'stucco#f0ebde', stone = 'stone#a8a294', roof = 'darktile#4a3a32';
  b.box(-4.5, -1, -8, 4.5, 6.4, 6, white, { top: false });
  b.at(0, 0, -1, PI / 2, () => b.gable(0, 6.4, 0, 14, 9, 4.6, roof, { over: 0.6, wall: white }));
  for (const z of [-6, -2, 2]) for (const k of [-1, 1]) b.at(k * 4.5, 0, z, (k * PI) / 2, () => b.quad(V(-0.6, 1.8, 0.05), V(0.6, 1.8, 0.05), V(0.6, 4.8, 0.05), V(-0.6, 4.8, 0.05), { l: 'archwindow', cell: 5 }));
  b.box(-2.3, -1, 6, 2.3, 16, 10.6, white, { top: false });
  for (const y of [-1 + 0.3, 16]) b.box(-2.45, y, 5.85, 2.45, y + 0.25, 10.75, stone);
  for (let k = 0; k < 4; k++) b.at(0, 0, 8.3, (k * PI) / 2, () => {
    b.quad(V(-0.55, 12.4, 2.34), V(0.55, 12.4, 2.34), V(0.55, 14.6, 2.34), V(-0.55, 14.6, 2.34), 'shutters#3a4a3a');
    b.mesh(new THREE.CircleGeometry(0.8, 20).translate(0, 10.8, 2.34), 'paint#f4f2ea');
    b.mesh(new THREE.TorusGeometry(0.8, 0.09, 6, 20).translate(0, 10.8, 2.36), 'metal#1c1c20');
    b.beam(V(0, 10.8, 2.38), V(0, 11.4, 2.38), 0.07, 'metal#1c1c20').beam(V(0, 10.8, 2.38), V(0.45, 10.8, 2.38), 0.07, 'metal#1c1c20');
  });
  b.lathe(0, 16.2, 8.3, [[2.9, 0], [1.6, 2.2], [0.9, 6], [0.04, 13]], roof, { seg: 8, flat: true });
  b.beam(V(0, 29.1, 8.3), V(0, 30.6, 8.3), 0.08, 'metal#c9a23a').beam(V(-0.4, 30.1, 8.3), V(0.4, 30.1, 8.3), 0.08, 'metal#c9a23a');
  b.quad(V(-0.8, 0, 10.65), V(0.8, 0, 10.65), V(0.8, 2.6, 10.65), V(-0.8, 2.6, 10.65), 'door#5a3418');
  b.at(0, 0, 11.1, 0, () => b.gable(0, 2.8, 0, 2.6, 1.2, 0.9, roof, { over: 0.2 }));
}

// covered timber bridge over the white mountain stream, spanning along x
function coveredBridge(b, span = 12) {
  const wood = 'wood#6a4228';
  for (const x of [-span / 2, span / 2]) b.box(x - 0.7, -3, -2.3, x + 0.7, 0.05, 2.3, 'rubble#8a857c');
  b.box(-span / 2, -0.25, -1.7, span / 2, 0.05, 1.7, 'wood#8a6a48', { bottom: true });
  for (const z of [-1.7, 1.7]) {
    b.box(-span / 2, 0.05, z - 0.08, span / 2, 1.3, z + 0.08, wood);
    for (let x = -span / 2; x <= span / 2; x += 2) b.box(x - 0.11, 0.05, z - 0.11, x + 0.11, 2.9, z + 0.11, wood);
    for (let x = -span / 2; x < span / 2 - 0.1; x += 2) { b.beam(V(x, 1.35, z), V(x + 2, 2.8, z), 0.1, wood); flowers(b, x + 1, 1.34, z * 1.08, 1.3, mulberry(x * 7 + z), { heads: ['#d8141f', '#e8406a'], n: 22 }); }
  }
  b.gable(0, 2.9, 0, span + 1, 3.6, 1.6, 'darktile#5a4438', { over: 0.5, wall: wood });
}
const mulberry = (seed) => { let n = seed + 11.3; return () => hash((n += 1.91)); };

// the wooden trough fountain that stands in every village
function troughFountain(b, rnd) {
  b.box(-1.5, 0.2, -0.42, 1.5, 0.75, 0.42, 'wood#6a4a30', { top: false, bottom: true });
  for (const z of [-0.42, 0.42]) b.box(-1.55, 0.72, z - 0.07, 1.55, 0.8, z + 0.07, 'wood#8a6a48');
  b.quad(V(-1.44, 0.68, 0.36), V(1.44, 0.68, 0.36), V(1.44, 0.68, -0.36), V(-1.44, 0.68, -0.36), 'glass#7aa8b0');
  for (const x of [-1.1, 1.1]) b.box(x - 0.15, -0.1, -0.5, x + 0.15, 0.2, 0.5, 'rock#8a857a');
  b.cyl(-1.75, 0, 0, 0.17, 0.14, 1.7, 'wood#5a3a24', { seg: 8 });
  b.beam(V(-1.7, 1.2, 0), V(-1.05, 1.12, 0), 0.08, 'metal#6a6e72');
  b.beam(V(-1.05, 1.12, 0), V(-1.0, 0.7, 0), 0.035, 'glass#cfe8f0');
  flowers(b, -1.75, 1.75, 0, 0.6, rnd, { heads: ['#d8141f', '#f4efe0'], n: 18 });
}

// yellow hiking finger posts, the way every Swiss path is marked
function wanderweg(b, sign) {
  b.cyl(0, -0.3, 0, 0.05, 0.05, 2.9, 'metal#9aa0a4', { seg: 7 });
  b.sign(sign, 0.62, 2.35, 0, { width: 1.3, back: true, edge: 'metal#c8a010' });
  b.cyl(0, 2.6, 0, 0.09, 0.09, 0.08, 'metal#e8c010', { seg: 10 });
}

function milkCans(b) {
  b.box(-1.3, 0.55, -0.45, 1.3, 0.66, 0.45, 'wood#7a5a3c', { bottom: true });
  for (const x of [-1.15, 1.15]) b.box(x - 0.07, 0, -0.4, x + 0.07, 0.55, 0.4, 'wood#5a4230');
  for (let i = 0; i < 4; i++) {
    b.lathe(-0.9 + i * 0.6, 0.66, 0, [[0.19, 0], [0.21, 0.42], [0.11, 0.55], [0.11, 0.68], [0.15, 0.71], [0.01, 0.75]], 'metal#c4cacc', { seg: 14 });
    for (const k of [-1, 1]) b.mesh(new THREE.TorusGeometry(0.07, 0.012, 5, 10, PI).rotateZ((-k * PI) / 2).translate(-0.9 + i * 0.6 + k * 0.19, 1.1, 0), 'metal#8a9094');
  }
}

// alphorn: the three and a half metre wooden horn, its bell resting on the grass
function alphorn(b) {
  const p = [V(0, 1.55, 0.28), V(0, 1.15, 0.9), V(0, 0.62, 1.8), V(0, 0.22, 2.7), V(0, 0.14, 3.2), V(0, 0.36, 3.55), V(0, 0.55, 3.66)];
  const r = [0.02, 0.035, 0.055, 0.08, 0.1, 0.15, 0.23];
  for (let i = 0; i < p.length - 1; i++) limb(b, p[i], p[i + 1], r[i], r[i + 1], i > 3 ? 'wood#c8904a' : 'wood#a86a34', 10);
  b.mesh(new THREE.TorusGeometry(0.23, 0.02, 6, 18).rotateX(-1.0).translate(0, 0.55, 3.66), 'paint#8a1a1a');
  b.box(-0.05, 0, 2.55, 0.05, 0.2, 2.75, 'wood#5a3a24');
  person(b, { coat: '#8a1c1c', legs: '#1c1a18', hat: 'brim', hatColour: '#2a2420', arms: 'front' });
  b.box(-0.2, 1.0, 0.1, 0.2, 1.42, 0.16, 'fabric#1c1a1a');
}

// flag thrower in the white shirt, the square flag high in the air
function flagThrower(b, lift) {
  person(b, { coat: '#f0ede4', legs: '#1c1a1c', arms: 'wave', hat: 'cap', hatColour: '#1c1a1c' });
  const x = 0.5, y = 2.3 + lift;
  b.beam(V(x, y, 0.3), V(x + 0.5, y + 1.0, 0.3), 0.04, 'wood#c8a060');
  const n = 14;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const at4 = (u, v) => V(x + 0.45 + u * 1.3 - v * 0.55, y + 0.9 + v * 1.1 + u * 0.35, 0.3 + Math.sin(u * 5) * 0.14 * u);
    const u0 = i / n, v0 = j / n, u1 = (i + 1) / n, v1 = (j + 1) / n;
    b.quad(at4(u0, v0), at4(u1, v0), at4(u1, v1), at4(u0, v1), `fabric${FLAGS.ch((u0 + u1) / 2, (v0 + v1) / 2)}`, { double: true });
  }
}

// the flower crown worn by the lead cows at the descent from the alp
function crown(b, rnd) {
  b.box(-0.3, 1.55, 1.0, 0.3, 1.64, 1.2, 'leaf#2a5a24');
  for (let i = 0; i < 90; i++) {
    const a = rnd() * PI, r = 0.12 + rnd() * 0.3, p = V(Math.cos(a) * r, 1.62 + Math.sin(a) * r * 1.5, 1.1 + (rnd() - 0.5) * 0.18);
    const c = at(rnd, ['paint#d8141f', 'paint#f4efe0', 'paint#e8b020', 'paint#e8306a', 'leaf#3a7a2c', 'leaf#3a7a2c']);
    blob(b, p.x, p.y, p.z, 0.055, 0.055, 0.04, c, { small: true });
  }
  b.cyl(0, 1.9, 1.08, 0.03, 0.02, 0.45, 'leaf#2a5a24', { seg: 5 });
}

// the yellow and green cog train; two coaches, along z
function cogTrain(b) {
  const green = 'paint#1f5a3a', yellow = 'paint#f0c020', dark = 'metal#23272a';
  for (const z0 of [-11.4, 0.4]) {
    b.box(-1.25, 0.75, z0, 1.25, 1.95, z0 + 11, green);
    b.box(-1.25, 1.95, z0, 1.25, 3.05, z0 + 11, yellow);
    b.box(-1.15, 3.05, z0 + 0.15, 1.15, 3.32, z0 + 10.85, 'metal#c8ccd0');
    for (let i = 0; i < 7; i++) for (const s of [-1, 1]) {
      const z = z0 + 0.9 + i * 1.34, x = s * 1.262, q = [V(x, 2.0, z), V(x, 2.0, z + 1.05), V(x, 2.85, z + 1.05), V(x, 2.85, z)];
      if (s < 0) b.quad(q[0], q[1], q[2], q[3], { l: 'window', cell: 3 }); else b.quad(q[1], q[0], q[3], q[2], { l: 'window', cell: 3 });
    }
    for (const e of [z0 - 0.01, z0 + 11.01]) { const s = e > z0 ? 1 : -1; b.quad(V(-s * 1.0, 1.9, e), V(s * 1.0, 1.9, e), V(s * 1.0, 2.85, e), V(-s * 1.0, 2.85, e), 'glass#6a8090'); for (const x of [-0.8, 0.8]) blob(b, x, 1.35, e, 0.09, 0.09, 0.04, { l: 'glass', c: '#fff2d0', glow: 2 }, { small: true }); }
    for (const z of [z0 + 1.8, z0 + 9.2]) {
      b.box(-0.95, 0.25, z - 1.1, 0.95, 0.75, z + 1.1, dark);
      for (const x of [-0.78, 0.78]) for (const dz of [-0.6, 0.6]) b.mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.14, 12).rotateZ(PI / 2).translate(x, 0.34, z + dz), dark);
    }
  }
  b.beam(V(-0.6, 3.3, -5), V(0, 4.3, -4.4), 0.05, dark).beam(V(0, 4.3, -4.4), V(0.6, 3.3, -3.8), 0.05, dark).beam(V(-0.7, 4.3, -4.4), V(0.7, 4.3, -4.4), 0.06, dark);
}

const CH_A = 4300; // where the road leaves the valley floor
const CH_WATER = 2.6;
const chHeight = (s) => 3.5 + 62 * smooth(CH_A, CH_A + 1500, s);
// the floor of the trough, the sheer wall, the forested talus at its foot and the peaks above
const trough = (from, H) => (s, a, ry, level, side) => {
  const foot = from + 16 * fbm(s / 140, side * 4);
  const talus = smooth(foot - 34, foot, a) * 20;
  const k = smooth(foot, foot + 16, a);
  let rim = H * (0.78 + 0.34 * fbm(s / 170, side * 5)) * k;
  // beds of limestone: the wall climbs in steps with narrow ledges
  const bed = rim / 34, part = bed - Math.floor(bed);
  rim = (Math.floor(bed) + smooth(0.3, 0.95, part)) * 34;
  return ry - 0.35 + talus + rim + smooth(foot + 24, foot + 190, a) * 110 * ridged(s / 200 + side * 3, a / 170) + 7 * fbm(s / 13, a / 6) * k;
};
// the white stream in its stony bed, left of the road
const stream = (next) => (s, a, ry, level, side) => {
  const c = 13.5 + 1.6 * fbm(s / 60);
  const bed = 1 - smooth(3.4, 5.2, Math.abs(a - c));
  return lerp(next(s, a, ry, level, side), Math.min(level - 1.1, ry - 2.0), bed);
};
// (seen from above, the floor of the valley is meadow, never a lake)
const dryFloor = (profile) => (s, a, ry, level, side) => Math.max(level + 0.8, profile(s, a, ry, level, side));
// alpine pasture falling away to the left, climbing to the right
const almDown = (s, a, ry, level, side) => ry - 0.35 - smooth(9, 130, a) * 60 + smooth(170, 420, a) * 130 * (0.5 + ridged(s / 190 + 9, a / 170)) + 3 * fbm(s / 40, a / 30) * smooth(8, 24, a);
const almUp = (s, a, ry, level, side) => ry - 0.35 + smooth(9, 60, a) * 8 * (0.6 + fbm(s / 60, a / 40)) + smooth(70, 300, a) * 110 * ridged(s / 210 + 2, a / 180) + 1.6 * fbm(s / 22, a / 19) * smooth(8, 20, a);

async function swissInit(assets, kit) {
  await prewarm(kit, [['cow', { horns: true }, 2], ['cow', { horns: true }, 1], ['goat', {}, 1], ['goat', {}, 3]]);
  const fx = effects(kit), serif = kit.fonts.serif;
  const board = (lines, w, h, bg, fg, o = {}) => kit.sign({ w, h, lines, bg, fg, border: o.border ?? fg, lit: o.lit ?? 0.2, wear: 0.35 });
  const way = board([{ t: 'Trümmelbachfälle  40 min', size: 0.24 }, { t: 'Stechelberg  1 h 10', size: 0.24 }], 1.3, 0.55, '#f6c400', '#141414', { border: '#f6c400' });
  const way2 = board([{ t: 'Kleine Scheidegg  55 min', size: 0.24 }, { t: 'Männlichen  2 h', size: 0.24 }], 1.3, 0.55, '#f6c400', '#141414', { border: '#f6c400' });
  const inn = board([{ t: 'GASTHOF STEINBOCK', size: 0.28, font: serif }], 4.4, 0.6, '#f2ead6', '#5a1a14');
  const cheese = board([{ t: 'ALPKÄSE · HOFLADEN', size: 0.26, font: serif }], 2.6, 0.42, '#f2ead6', '#3a2410');

  const parts = {};
  const houses = [{}, { w: 8.5, d: 8, floors: 1, wood: '#7a4a28', shutter: '#8a2a1c' }, { w: 11.5, d: 10, wood: '#4e2e1a', shutter: '#e8e2d0' }, { w: 10, d: 9, wood: '#a8743c', shutter: '#2a4a7a' }];
  const table = {};
  houses.forEach((o, i) => { table[`ech_chalet${i}`] = [(b) => chalet(b, kit.rng(91 + i), o), (b) => chalet(b, kit.rng(91 + i), { ...o, far: true })]; });
  await makeParts(kit, parts, table);
  await makeParts(kit, parts, {
    ech_stadel: (b) => stadel(b, kit.rng(94)),
    ech_cow: [(b) => cow(b, kit.rng(95), { kind: 'swiss', graze: true, detail: 2 }), (b) => farBeast(b, { coat: '#7d6450', point: '#4a3a2e' })],
    ech_cow2: [(b) => cow(b, kit.rng(96), { kind: 'swiss' }), (b) => farBeast(b, { coat: '#7d6450', point: '#4a3a2e' })],
    ech_cowflowers: [(b) => { cow(b, kit.rng(97), { kind: 'swiss' }); b.at(0, -0.17, 0.12, 0, () => crown(b, kit.rng(98))); }, (b) => farBeast(b, { coat: '#7d6450', point: '#4a3a2e' })],
    ech_goat: (b) => goat(b, kit.rng(99), {}),
    ech_fence: (b) => fence(b, 8, { mat: 'wood#8a7458', gap: 2, rails: [0.45, 0.85] }),
    ech_lamp: (b) => lamp(b, 'alpine'),
    ...boulderParts(kit, 'ech_boulder', { stone: ['stone#bab7ac', 'stone#a5a298', 'stone#c6c2b6'], mossy: 0.3 }),
    ech_stone: (b) => { b.box(-0.18, -0.2, -0.3, 0.18, 0.55, 0.3, 'stone#b8b2a4'); },
    ech_hay: (b) => { b.cyl(0, -0.2, 0, 0.05, 0.03, 2.4, 'wood#6a5036', { seg: 5 }); const r = kit.rng(100); b.lathe(0, 0, 0, [[0.55, 0], [0.8, 0.5], [0.6, 1.2], [0.28, 1.7], [0.02, 2.0]], 'thatch#b0985a', { seg: 10 }); for (let i = 0; i < 260; i++) { const a = r() * TAU, y = r() * 1.8, q = 0.85 * (1 - y / 2.3); const p = V(Math.cos(a) * q, y, Math.sin(a) * q); b.blade(p, p.clone().add(V(0.04, 0, 0)), p.clone().add(V(Math.cos(a) * 0.14, -0.22, Math.sin(a) * 0.14)), r() < 0.5 ? 'leaf#c0a860' : 'leaf#9a9048'); } },
  });

  const populate = (f) => {
    const h = f.half;
    for (let s = f.s0; s < f.s0 + f.length; s += 1) {
      const id = f.segmentAt(s).id;
      if ((id === 'gorge' || id === 'floor') && s % 3 === 0) for (let i = 0; i < 2; i++) {
        const d = -(13.5 + 1.6 * fbm(s / 60) + (i ? 3.4 : -3.4) + (hash(s + i) - 0.5));
        f.put(`ech_boulder${Math.floor(hash(s * 2.3 + i) * 4)}`, s + hash(s * 3 + i) * 2, d, { rot: hash(s * 7 + i) * 6, y: f.level - 0.75, scale: 0.4 + hash(s * 5 + i) * 0.6 });
      }
      if ((id === 'floor' || id === 'gorge' || id === 'village') && s % 230 === 110 && s < CH_A - 300) {
        const k = hash(s * 0.31) < 0.5 ? -1 : 1;
        fall(f, s + Math.floor(hash(s) * 60), k, 0.7 + hash(s * 2) * 0.8, 3 + hash(s * 3) * 3, false);
      }
      if (id === 'floor') {
        if (s % 8 === 1 && f.free(s, h + 3.2, 1)) f.put('ech_fence', s, h + 3.2, { rot: f.heading(s) + PI / 2, y: f.roadY(s) - 0.32 });
        if (s % 95 === 40) { const d = h + 24 + hash(s) * 20; if (f.free(s, d, 4)) { f.put(hash(s * 2) < 0.5 ? 'ech_stadel' : 'ech_chalet1', s, d, { face: 'road', y: f.groundY(s, d) - 0.1, rot: (hash(s * 3) - 0.5) * 0.6 }); f.reserve(s - 7, s + 7, d - 6, d + 6); } }
        if (s % 37 === 19) for (let i = 0; i < 3; i++) { const d = h + 7 + f.rnd() * 26, q = s + f.rnd() * 14; if (f.free(q, d, 2)) f.put(f.rnd() < 0.6 ? 'ech_cow' : 'ech_cow2', q, d, { rot: f.rnd() * 6, y: f.groundY(q, d) - 0.05 }); }
      }
      if (id === 'village') {
        // houses set at their own distance and angle, with gardens and barns between
        for (const k of [-1, 1]) if (s % 17 === (k > 0 ? 6 : 14) && hash(s * 0.7 + k) > 0.2) {
          const d = k * (h + (k > 0 ? 9 : 25) + hash(s + k) * 9);
          if (!f.free(s, d, 5)) continue;
          const pick = hash(s * 1.3 + k);
          f.put(pick > 0.86 ? 'ech_stadel' : `ech_chalet${Math.floor(pick * 4.6) % 4}`, s, d, { face: 'road', y: f.groundY(s, d) - 0.1, rot: (hash(s * 2.1 + k) - 0.5) * 0.9, scale: 0.86 + hash(s * 8 + k) * 0.22 });
          f.reserve(s - 7, s + 7, d - 7, d + 7);
          if (hash(s * 9 + k) > 0.45) for (let i = 0; i < 4; i++) f.put('ech_fence', s - 4 + i * 0.01, d - k * (7.5 + 0.01 * i), { rot: f.heading(s) + PI / 2, y: f.roadY(s) - 0.32 });
        }
        if (s % 33 === 11) for (const k of [-1, 1]) { const d = k * (h + (k > 0 ? 28 : 46) + hash(s) * 10); if (f.free(s, d, 6)) { f.put(`ech_chalet${Math.floor(hash(s * 4.1 + k) * 4)}`, s, d, { face: 'road', y: f.groundY(s, d) - 0.1, rot: (hash(s * 6) - 0.5) * 1.2 }); f.reserve(s - 7, s + 7, d - 7, d + 7); } }
        if (s % 26 === 3) f.put('ech_lamp', s, h + 1.7, { y: f.roadY(s) - 0.15 });
      }
      if (id === 'climb' || id === 'alp') {
        if (s % 6 === 2) f.put('ech_stone', s, -(h + 0.9), { rot: f.heading(s), y: f.roadY(s) - 0.3 });
        if (s % 44 === 20) { const d = (hash(s) < 0.5 ? -1 : 1) * (h + 12 + hash(s + 2) * 22); if (f.free(s, d, 3)) f.put(hash(s + 5) < 0.45 ? 'ech_stadel' : 'ech_hay', s, d, { rot: hash(s) * 6, y: f.groundY(s, d) - 0.1 }); }
        if (id === 'alp' && s % 29 === 9) for (let i = 0; i < 3; i++) { const d = (i % 2 ? -1 : 1) * (h + 5 + f.rnd() * 20), q = s + f.rnd() * 12; if (f.free(q, d, 2)) f.put(f.rnd() < 0.5 ? 'ech_cow' : 'ech_cow2', q, d, { rot: f.rnd() * 6, y: f.groundY(q, d) - 0.06 }); }
      }
    }
  };

  const road = (f, s) => f.roadY(s);
  const gy = (f, s, d) => f.groundY(s, d) - 0.05;
  // a fall coming off the rim: it leaps clear of the cliff and drops straight to the valley floor
  const fall = (f, s, side, w0, w1, spray = true) => {
    const ry = road(f, s);
    let top = ry, dTop = 90, foot = 0;
    for (let d = 30; d < 150; d += 3) {
      const y = f.groundY(s, side * d);
      if (!foot && y > ry + 26) foot = d - 4;
      if (foot && y > top) { top = y; dTop = d; }
      if (foot && d > foot + 36) break;
    }
    if (!foot || top - ry < 30) return;
    const H = top - ry, lip = [s, side * (dTop - 3), top + 0.5];
    const path = [lip, [s + 1, side * (foot + 1), top - H * 0.08], [s + 2, side * (foot - 4), top - H * 0.3], [s + 3, side * (foot - 6), ry + H * 0.35], [s + 4, side * (foot - 7), ry + 3]];
    const across = V(side * 0.82, 0, 0.58);
    fx.waterfall(f, path, { w0, w1, spray, across });
    fx.waterfall(f, path.slice(1), { w0: w0 * 0.5, w1: w1 * 0.5, spray: false, across: V(0, 0, 1) });
    return { path, foot, H, ry };
  };

  const events = {
    staubbach(f) {
      const s = f.at + 40, side = f.params.side || 1, made = fall(f, s, side, 6, 17);
      if (!made) return;
      const { foot, H, ry } = made;
      // the water blows apart into drifting spray long before it reaches the ground
      const up = [[0.5, 10, 0.2], [0.34, 15, 0.24], [0.18, 22, 0.3], [0.05, 30, 0.34]].map(([h, size, opacity]) => fx.puffs(f, s + 3, side * (foot - 7), ry + H * h, { n: 9, rise: -size * 0.5, size, speed: 0.11, spread: size * 0.55, opacity }));
      return { update: ({ t }) => up.forEach((u) => u(t)) };
    },
    falls(f) {
      fall(f, f.at, -1, 2.4, 8);
      fall(f, f.at + 70, 1, 1.6, 6, false);
      fall(f, f.at + 120, -1, 1.2, 5, false);
    },
    bridge(f) {
      const s = f.at, d = -(13.5 + 1.6 * fbm(s / 60));
      f.build((b) => coveredBridge(b, 11), s, d, { y: road(f, s) - 0.15, rot: f.heading(s) });
      f.build((b) => person(b, { coat: '#2a6a9a', legs: '#4a4a40', pose: 'walk', hat: 'cap', hatColour: '#b02a1c' }), s, d + 1, { y: road(f, s) - 0.1, rot: PI / 2 });
    },
    fountain(f) {
      const s = f.at, d = f.half + 4.2;
      f.build((b) => troughFountain(b, f.rnd), s, d, { face: 'road', y: road(f, s) - 0.28 });
      f.build((b) => wanderweg(b, way), s + 4, f.half + 2.2, { face: 'driver', y: road(f, s) - 0.25 });
      f.reserve(s - 3, s + 6, f.half + 1, f.half + 7);
    },
    wanderer(f) {
      // the yellow finger posts where the footpath leaves the road, a bench beside them
      const s = f.at, d = f.half + 2.6;
      f.build((b) => wanderweg(b, way2), s, d, { face: 'driver', y: road(f, s) - 0.25 });
      f.build((b) => bench(b), s + 4, f.half + 3.4, { face: 'road', y: road(f, s + 4) - 0.28 });
    },
    inn(f) {
      const s = f.at, d = f.half + 12;
      f.build((b) => {
        chalet(b, f.rnd, { w: 13, d: 10, wood: '#6a3a1e', shutter: '#8a1c1c' });
        b.sign(inn, 0, 2.75, 6.1, { width: 5.4, back: false });
      }, s, d, { face: 'road', y: road(f, s) - 0.2 });
      for (let i = 0; i < 3; i++) f.build((b) => {
        b.cyl(0, 0, 0, 0.05, 0.05, 2.4, 'metal#8a9094', { seg: 6 });
        b.lathe(0, 2.1, 0, [[1.3, 0], [0.02, 0.6]], 'fabric#c8202a', { seg: 8, double: true });
        b.cyl(0, 0.72, 0, 0.55, 0.55, 0.05, 'wood#8a6a48', { seg: 12 });
        for (const k of [-1, 1]) b.at(k * 0.95, 0, 0, (-k * PI) / 2, () => bench(b));
      }, s - 6 + i * 6, f.half + 3.8, { y: road(f, s) - 0.22 });
      f.reserve(s - 10, s + 10, f.half + 1, d + 8);
    },
    church(f) {
      const s = f.at, d = f.half + 17;
      f.build((b) => swissChurch(b), s, d, { face: 'road', y: road(f, s) - 0.2, rot: 0.5 });
      f.reserve(s - 14, s + 14, f.half + 2, d + 12);
    },
    alphorn(f) {
      const s = f.at, k = f.params.side || 1, d = k * (f.half + 6);
      for (let i = 0; i < 3; i++) f.build((b) => alphorn(b), s + i * 2.6, d + i * 0.3 * k, { y: road(f, s) - 0.3, rot: f.heading(s) - k * (PI / 2 + 0.25) });
      f.reserve(s - 3, s + 14, k > 0 ? f.half + 1 : -f.half - 12, k > 0 ? f.half + 12 : -f.half - 1);
    },
    flagthrow(f) {
      const s = f.at, d = f.half + 5.5;
      const flags = [0, 1, 2].map((i) => f.build((b) => flagThrower(b, i * 0.5), s + i * 5, d + (i % 2) * 1.5, { face: 'road', y: road(f, s) - 0.3 }));
      for (let i = 0; i < 8; i++) f.build((b) => person(b, { coat: at(f.rnd, ['#8a1c1c', '#f0ede4', '#1c3a5a', '#3a5a2a']), legs: '#2a2a30', hat: i % 3 ? undefined : 'brim', hatColour: '#2a2420' }), s - 2 + i * 1.8, d + 3.4 + (i % 2), { face: 'road', y: road(f, s) - 0.3 });
      return { update: ({ t }) => flags.forEach((m, i) => { m.position.y = road(f, s) - 0.3; m.rotation.z = Math.sin(t * 1.7 + i * 2) * 0.05; }) };
    },
    alpabzug(f) {
      // the descent from the summer pasture: crowned lead cows, herdsmen, goats and dogs
      for (let i = 0; i < 16; i++) {
        const s = f.at + i * 3.1, d = f.half + 2.4 + (i % 2) * 2.1;
        f.put(i % 3 === 0 ? 'ech_cowflowers' : 'ech_cow2', s, d, { rot: f.heading(s) + PI + (hash(i) - 0.5) * 0.3, y: road(f, s) - 0.3 });
        if (i % 4 === 1) f.build((b) => { person(b, { pose: 'walk', coat: '#8a1c1c', legs: '#d8c890', hat: 'brim', hatColour: '#1c1a18' }); b.beam(V(0.34, 0, 0.3), V(0.3, 1.7, 0.1), 0.035, 'wood#7a5030'); }, s + 1.4, f.half + 1.2, { y: road(f, s) - 0.28, rot: f.heading(s) + PI });
      }
      for (let i = 0; i < 6; i++) f.put('ech_goat', f.at + 50 + i * 1.6, f.half + 2 + (i % 3), { rot: f.heading(f.at) + PI, y: road(f, f.at + 50) - 0.3 });
      f.reserve(f.at - 3, f.at + 62, f.half + 0.5, f.half + 8);
    },
    cheese(f) {
      const s = f.at, d = f.half + 5;
      f.build((b) => stall(b, ['#c8202a', '#f0ebe0'], (q) => {
        for (let i = 0; i < 7; i++) q.cyl(-0.9 + (i % 4) * 0.6, 0.84 + Math.floor(i / 4) * 0.16, -0.05, 0.27, 0.27, 0.14, i % 2 ? 'paint#e0b040' : 'paint#c8922c', { seg: 16 });
        person(q, { z: -0.95, coat: '#f2efe8', legs: '#3a3a30', hat: 'brim', hatColour: '#4a3420' });
        q.sign(cheese, 0, 2.3, 0.62, { width: 2.4, back: false });
      }, { w: 2.8 }), s, d, { face: 'road', y: road(f, s) - 0.25 });
      f.build((b) => milkCans(b), s + 5, f.half + 3.6, { face: 'road', y: road(f, s) - 0.28 });
      f.reserve(s - 3, s + 7, f.half + 1, f.half + 8);
    },
    milk(f) {
      const s = f.at, d = -(f.half + 3);
      f.build((b) => { milkCans(b); person(b, { x: 2.1, coat: '#3a4a6a', legs: '#2a2a26', hat: 'cap', hatColour: '#1c1c20' }); }, s, d, { face: 'road', y: road(f, s) - 0.3 });
    },
    train(f) {
      // the rack railway beside the road, a train grinding slowly uphill
      const s0 = f.at - 120, s1 = f.at + 260, off = f.half + 9;
      const x0 = f.roadX(f.at), y0 = road(f, f.at);
      const P = (s, d, up = 0) => V(f.roadX(s) - x0 + d, road(f, s) - y0 - 0.22 + up, -(s - f.at));
      const track = f.build((b) => {
        for (let s = s0; s < s1; s += 4) {
          for (const k of [-0.5, 0.5]) b.beam(P(s, off + k, 0.14), P(s + 4, off + k, 0.14), 0.09, 'metal#8a8478');
          b.beam(P(s, off, 0.12), P(s + 4, off, 0.12), 0.13, 'metal#5a5248');
          for (let q = 0; q < 4; q += 0.8) b.beam(P(s + q, off - 0.9, 0.02), P(s + q, off + 0.9, 0.02), 0.16, 'wood#4a3828');
          b.quad(P(s, off - 1.3, -0.05), P(s, off + 1.3, -0.05), P(s + 4, off + 1.3, -0.05), P(s + 4, off - 1.3, -0.05), 'rubble#77706a');
        }
      }, f.at, 0, { y: y0 });
      track.position.x = x0;
      f.reserve(s0, s1, off - 2.5, off + 2.5);
      const train = f.build((b) => cogTrain(b), f.at, off, { y: y0 });
      const place = (s) => {
        train.position.set(f.roadX(s) + off, road(f, s) - 0.05, -(s - f.zero));
        train.rotation.set(Math.atan2(road(f, s + 6) - road(f, s - 6), 12), f.heading(s), 0, 'YXZ');
      };
      let s = f.at - 40;
      place(s);
      return { update: ({ ds }) => { s += Math.max(0, ds || 0) * 0.45 + 0.03; if (s > s1 - 14) s = s0 + 14; place(s); } };
    },
    cablecar(f) {
      // a gondola line strung from the pasture up across the road
      const s = f.at, a = V(0, 0, 0), y = road(f, s);
      const p0 = V(f.roadX(s) - 70, y + 6, -(s - f.zero) + 20), p1 = V(f.roadX(s) + 120, y + 90, -(s - f.zero) - 80);
      const mast = (x, z, h) => f.build((b) => { for (const k of [-1, 1]) b.beam(V(k * 1.6, -6, 0), V(k * 0.5, h, 0), 0.3, 'metal#7a8288'); b.box(-2, h, -0.3, 2, h + 0.5, 0.3, 'metal#7a8288'); for (let q = 2; q < h; q += 4) b.beam(V(-1.5 + q * 0.05, q - 6, 0), V(1.4 - q * 0.05, q - 2, 0), 0.1, 'metal#7a8288'); }, s, x, { y: f.groundY(s, x), rot: 1.1 });
      mast(34, 0, Math.max(8, lerp(p0.y, p1.y, 0.55) - f.groundY(s, 34)));
      const wire = f.build((b) => { for (const k of [-1.2, 1.2]) b.beam(V(p0.x, p0.y - y, k), V(p1.x, p1.y - y, k), 0.07, 'metal#33373a'); }, s, 0, { y });
      wire.position.set(0, y, 0);
      const cabins = [0.12, 0.45, 0.78].map((u0, i) => {
        const m = f.build((b) => {
          b.beam(V(0, 0, 0), V(0, -1.5, 0), 0.12, 'metal#33373a');
          b.box(-1.1, -3.9, -0.9, 1.1, -1.5, 0.9, i % 2 ? 'paint#c8202a' : 'paint#e8e8e4', { bottom: true });
          for (const z of [-0.91, 0.91]) { const q = z > 0 ? 1 : -1; b.quad(V(-q * 0.95, -2.9, z), V(q * 0.95, -2.9, z), V(q * 0.95, -1.9, z), V(-q * 0.95, -1.9, z), 'glass#6a8090'); }
        }, s, 0, { y });
        return { m, u0 };
      });
      const set = (t) => cabins.forEach(({ m, u0 }) => { const u = (u0 + t * 0.012) % 1; m.position.lerpVectors(p0, p1, u); m.position.z += u < 2 ? 1.2 : 0; });
      set(0);
      return { update: ({ t }) => set(t) };
    },
    panorama(f) {
      const s = f.at, d = -(f.half + 4), y = road(f, s) - 0.2;
      f.build((b) => {
        b.box(-6, -2.5, -2, 6, 0.1, 2.4, 'rubble#8a857c');
        b.railing(V(-6, 0.1, -1.8), V(6, 0.1, -1.8), 1.05, 'wood#7a5a3c', { gap: 1.2 });
        for (const [x, c] of [[-3.6, '#c8202a'], [2.2, '#1f6aa0']]) person(b, { x, y: 0.1, z: -1.2, ry: PI, coat: c, arms: x > 0 ? 'front' : 'down' });
        bench(b); flagPole(b, 5.4, 0.8, 7, FLAGS.ch, { w: 1.9 });
      }, s, d, { face: 'road', y });
      f.reserve(s - 8, s + 8, -(f.half + 10), -(f.half + 1));
    },
    hamlet(f) {
      for (let i = 0; i < 5; i++) {
        const s = f.at + i * 14, k = i % 2 ? -1 : 1, d = k * (f.half + 11 + (i % 3) * 3 + (k < 0 ? 14 : 0));
        f.put(i === 2 ? 'ech_stadel' : `ech_chalet${i % 4}`, s, d, { face: 'road', y: gy(f, s, d), rot: (i % 3 - 1) * 0.2 });
        f.reserve(s - 7, s + 7, d - 7, d + 7);
      }
    },
  };

  return {
    parts, populate, events,
    update({ t }) { fx.update(t); },
    backdrop(b) {
      // the great wall of the Oberland, snow on everything that is high enough to hold it
      b.range({ r0: 1500, r1: 2600, na: 960, nr: 44, height: (x, z, th, t) => {
        const wx = x + 130 * b.fbm(z / 380, x / 380, 3), wz = z + 130 * b.fbm(x / 380, z / 380 + 7, 3);
        return b.crest(t, x, z) * b.sunGap(th, 0.45) * (120 + 640 * b.ridged(wx / 620 + 1.4, wz / 620) ** 1.3);
      } }, { rock: '#4a4e58', rock2: '#6c6a6a', veg: '#24391f', vegLine: 150, vegAmt: 1, snowLine: 260, snowAmt: 1, streak: 0.9, haze: 0.3, bump: 1.4 }, -20);
    },
  };
}

// (the valley floor lies close to the river's level, so "shore" is meadow; the stones are painted by name)
const CH_GREEN = { land: ['meadow', [0.78, 1.2, 0.5]], verge: ['meadow', [0.9, 1.15, 0.55]], shore: ['meadow', [0.82, 1.14, 0.52]], rock: { above: 24, tint: [0.86, 0.82, 0.74] } };
const chBanks = (face) => (s, d, y, ry) => (d < 0 && y < CH_WATER + 0.3 && y < ry - 0.8 ? ['rock', [0.82, 0.82, 0.8]] : face(s, d, y, ry));
// the walls of the trough: limestone in buff and grey beds with black water stains and trees on ledges
const chWall = (from) => ({ ...CH_GREEN, rock: { above: 24, tint: [0.86, 0.82, 0.74] }, at: chBanks(rockFace({ from: from - 10, rise: 26, tint: [0.84, 0.81, 0.74], bed: 13, snow: 250, green: 0.2, veg: [0.45, 0.74, 0.4], top: 215, warm: 0.5, rim: from + 22 })) });
// the dark fringe of firs on the very edge of the cliffs
const chRim = (from) => ({ kind: 'fir', per100: 26, d: [from + 19, from + 46], h: [11, 18] });
const CH_MEADOW = [
  { kind: 'grass', per100: 26, d: [4, 24], h: [0.25, 0.5] },
  { kind: 'daisy', per100: 16, d: [3.8, 18], h: [0.2, 0.4] },
  { kind: 'yellow', per100: 10, d: [4, 16], h: [0.2, 0.4] },
];

const SWISS = {
  id: 'ch-lauterbrunnen',
  country: 'Thụy Sĩ', name: 'Thung lũng Lauterbrunnen', flag: '🇨🇭', continent: 'europe', leftHand: false,
  blurb: 'Thung lũng thác nước giữa hai vách đá, nhà gỗ treo hoa phong lữ và đồng cỏ dưới ba đỉnh tuyết',
  kind: ['mountain', 'valley', 'waterfall', 'village'],
  season: 'summer',
  road: { lanes: 2, laneWidth: 2.8, shoulder: 0.3, surface: 'asphalt', bend: 0.45, height: chHeight, markings: { centre: 'dashed-white', edge: 'white' } },
  water: { level: CH_WATER, color: '#93c2c4', mix: 0.75, waves: 0.55 },
  times: { day: 4, sunset: 3, dawn: 2, night: 1 },
  weather: { clear: 4, overcast: 2, rain: 1, storm: 0.3, snow: 0, fog: 0.5, mist: 2 },
  air: { tint: '#b4c6e0', mix: 0.1, near: 350, far: 2200 },
  traffic: { density: 0.18, mix: { hatch: 2, sedan: 1, suv: 1.5, wagon: 2, van: 1, bus: 0.6, bicycle: 1.5, moto: 0.6 } },
  people: { density: 0.14, dress: ['áo khoác gió', 'áo len', 'giày leo núi', 'tạp dề Edelweiss'], activities: ['đi bộ đường dài', 'chụp ảnh', 'đạp xe', 'ngồi quán hiên', 'cắt cỏ'] },
  signs: { style: 'vienna', name: 'LAUTERBRUNNEN', alt: 'Berner Oberland', board: { bg: '#ffffff', fg: '#141414' } },
  authentic: {
    falls: 'Thung lũng Lauterbrunnen có 72 thác nước đổ từ vách đá',
    bridge: 'Cầu gỗ có mái bắc qua suối Lütschine trắng đục nước băng tan',
    hamlet: 'Xóm nhà gỗ chalet Bern ban công chạm và hoa phong lữ',
    fountain: 'Máng nước gỗ đầu làng và biển chỉ đường đi bộ màu vàng',
    cheese: 'Quầy phô mai núi (Alpkäse) bán tại trại',
    staubbach: 'Thác Staubbach cao gần 300 mét rơi thành bụi nước ngay cạnh làng',
    church: 'Nhà thờ trắng chóp nhọn của làng Lauterbrunnen',
    inn: 'Quán trọ Gasthof với bàn ngoài hiên',
    alphorn: 'Thổi tù và Alpine (alphorn), nhạc cụ truyền thống Thụy Sĩ',
    flagthrow: 'Tung cờ (Fahnenschwingen), môn biểu diễn dân gian Thụy Sĩ',
    alpabzug: 'Alpabzug: lễ đưa bò đội vòng hoa từ đồng cỏ cao về làng',
    milk: 'Can sữa gom bên đường của các trại bò',
    wanderer: 'Mạng đường mòn đi bộ Wanderweg khắp dãy Alps',
    train: 'Tàu răng cưa Wengernalp leo núi',
    cablecar: 'Cáp treo lên các làng trên vách núi',
    panorama: 'Điểm ngắm Eiger, Mönch và Jungfrau',
    paragliders: 'Dù lượn trên thung lũng Lauterbrunnen',
    animals: 'Đàn dê chăn thả mùa hè trên đồng cỏ cao (alp)',
    waterfall: 'Vách đá quanh Wengen cũng có thác đổ xuống',
    birds: 'Quạ núi mỏ vàng lượn quanh vách đá',
  },
  route: {
    length: 6600, limit: 80,
    zones: [{ from: 0, limit: 60 }, { from: 1900, limit: 30 }, { from: 2850, limit: 60 }, { from: 4300, limit: 50 }],
    blend: 140,
    segments: [
      { at: 0, id: 'gorge', name: 'Hẻm suối Lütschine', terrain: sides(stream(trough(48, 180)), trough(46, 180)), ground: chWall(46), plants: [chRim(46), ...CH_MEADOW.slice(0, 2), { kind: 'fir', per100: 22, d: [19, 56], h: [9, 17] }, { kind: 'airy', per100: 8, d: [8, 30], side: 'right', h: [6, 11] }, { kind: 'fern', per100: 10, d: [5, 10], side: 'right', h: [0.4, 0.9] }] },
      { at: 750, id: 'floor', name: 'Đồng cỏ đáy thung lũng', terrain: sides(stream(trough(95, 210)), trough(90, 210)), ground: chWall(90), plants: [chRim(90), ...CH_MEADOW, { kind: 'fir', per100: 12, d: [62, 100], h: [9, 16] }, { kind: 'broad', per100: 1.5, d: [24, 60], h: [8, 12] }] },
      { at: 1850, id: 'village', name: 'Làng Lauterbrunnen', pavement: 1.3, terrain: sides(trough(100, 220), trough(92, 220)), ground: { ...chWall(92), pave: ['paving', [0.66, 0.63, 0.57]] }, plants: [chRim(94), { kind: 'grass', per100: 26, d: [4.5, 30], h: [0.25, 0.45] }, { kind: 'daisy', per100: 9, d: [5, 20], h: [0.2, 0.4] }, { kind: 'fir', per100: 12, d: [66, 110], h: [9, 16] }, { kind: 'broad', per100: 5, d: [14, 56], h: [6, 10] }, { kind: 'bush', per100: 6, d: [6, 14], h: [0.8, 1.6] }] },
      { at: 2900, id: 'floor', name: 'Thung lũng thác nước', terrain: sides(stream(trough(70, 200)), trough(72, 200)), ground: chWall(72), plants: [chRim(72), ...CH_MEADOW, { kind: 'fir', per100: 16, d: [40, 82], h: [9, 17] }, { kind: 'broad', per100: 1.5, d: [22, 40], h: [8, 12] }] },
      { at: CH_A, id: 'climb', name: 'Dốc lên Wengen', terrain: sides(dryFloor(valley({ from: 9, depth: 40, run: 55, floor: 60, rise: 120 })), mountains({ height: 120, from: 26, reach: 160, scale: 110, foot: 12 })), ground: CH_GREEN, plants: [...CH_MEADOW, { kind: 'fir', per100: 26, d: [18, 90], h: [9, 17] }, { kind: 'fir', per100: 6, d: [10, 40], side: 'left', h: [7, 12] }, { kind: 'ech_boulder1', per100: 2, d: [5, 24], scale: [0.4, 1.3] }, { kind: 'ech_boulder2', per100: 2, d: [6, 30], scale: [0.5, 1.6] }] },
      { at: 5500, id: 'alp', name: 'Đồng cỏ Kleine Scheidegg', terrain: sides(dryFloor(almDown), almUp), ground: { ...CH_GREEN, rock: { above: 100, tint: [0.7, 0.7, 0.72] } }, plants: [...CH_MEADOW, { kind: 'poppy', per100: 5, d: [4, 14], h: [0.2, 0.4] }, { kind: 'ech_boulder0', per100: 1.6, d: [6, 40], scale: [0.4, 1.4] }, { kind: 'ech_boulder3', per100: 1.6, d: [6, 40], scale: [0.3, 1.1] }, { kind: 'fir', per100: 2, d: [30, 80], h: [5, 10] }] },
    ],
    events: [
      { at: 140, span: 140, kind: 'falls', name: 'Thác hai bên vách', lead: 1100, trail: 250 },
      { at: 420, span: 14, kind: 'bridge', name: 'Cầu gỗ có mái', clear: [-22, -5] },
      { at: 650, span: 70, kind: 'hamlet', name: 'Xóm chalet' },
      { at: 900, span: 8, kind: 'fountain', name: 'Máng nước gỗ' },
      { at: 1080, span: 8, kind: 'cheese', name: 'Quầy phô mai' },
      { at: 1300, kind: 'paragliders', name: 'Dù lượn', params: { d: -30, count: 5, height: 80 } },
      { at: 1500, span: 14, kind: 'alphorn', name: 'Thổi alphorn', params: { side: 1 } },
      { at: 1740, span: 12, kind: 'milk', name: 'Can sữa bên đường' },
      { at: 1950, span: 140, kind: 'staubbach', name: 'Thác Staubbach', params: { side: 1 }, lead: 1200, trail: 280 },
      { at: 2150, span: 24, kind: 'church', name: 'Nhà thờ làng', lead: 900, trail: 220, clear: [4, 36] },
      { at: 2340, span: 20, kind: 'inn', name: 'Quán Gasthof', clear: [3, 26] },
      { at: 2560, span: 26, kind: 'flagthrow', name: 'Tung cờ' },
      { at: 2790, span: 18, kind: 'wanderer', name: 'Đoàn người đi bộ' },
      { at: 3000, span: 62, kind: 'alpabzug', name: 'Lễ đưa bò xuống núi', clear: [0.5, 8] },
      { at: 3280, span: 14, kind: 'bridge', name: 'Cầu gỗ Stechelberg', clear: [-22, -5] },
      { at: 3450, span: 140, kind: 'falls', name: 'Thác Trümmelbach', lead: 1100, trail: 250 },
      { at: 3720, span: 70, kind: 'hamlet', name: 'Xóm Stechelberg' },
      { at: 3940, kind: 'birds', name: 'Quạ núi', params: { d: -30, count: 18, height: 45, color: '#17181c' } },
      { at: 4120, span: 14, kind: 'alphorn', name: 'Alphorn dưới chân núi', params: { side: -1 } },
      { at: 4370, span: 120, kind: 'train', name: 'Tàu răng cưa', lead: 800, trail: 320 },
      { at: 4650, kind: 'waterfall', name: 'Thác bên dốc', params: { d: 62, height: 46, width: 9 } },
      { at: 4900, span: 10, kind: 'panorama', name: 'Nhìn xuống thung lũng' },
      { at: 5150, kind: 'cablecar', name: 'Cáp treo', lead: 800, trail: 200 },
      { at: 5390, span: 20, kind: 'wanderer', name: 'Đường mòn đi bộ' },
      { at: 5620, span: 62, kind: 'alpabzug', name: 'Đàn bò trên núi', clear: [0.5, 8] },
      { at: 5880, span: 10, kind: 'panorama', name: 'Ngắm Eiger · Mönch · Jungfrau' },
      { at: 6090, kind: 'animals', name: 'Đàn dê Alps', params: { species: 'goat', d: 26, count: 8 } },
      { at: 6300, span: 14, kind: 'alphorn', name: 'Alphorn trên đèo', params: { side: 1 } },
      { at: 6480, span: 8, kind: 'cheese', name: 'Trại phô mai Alp' },
    ],
  },
  init: swissInit,
};

/* ============================================================================================
   PRAGUE in spring: the art nouveau avenues of Vinohrady, Wenceslas Square, the Old Town Square
   with its astronomical clock, the Vltava embankment, the river crossing beside Charles Bridge,
   and up through Mala Strana to the castle and the spires of Saint Vitus.
   ============================================================================================ */
const CZ_PASTEL = ['#e8c87a', '#d9a58a', '#b8c8a8', '#efe2c4', '#e0b0a0', '#c4ccd8', '#d8b060', '#f0d8a8'];
const CZ_ROOF = 'darktile#b0482c';

// a Prague townhouse: stuccoed baroque or art nouveau front, moulded windows, red tile roof
function pragueHouse(b, rnd, { w = 9, floors = 4, stucco = '#e8c87a', crown = 'gable', ground = 'arch', sign, roof = CZ_ROOF, oriel, balcony, panels } = {}) {
  const d = 9, zf = d / 2, fh = 3.1, H = 3.6 + floors * fh, wall = `stucco${stucco}`, white = 'paint#f4efe2', stone = 'stone#cfc6b0';
  const bays = Math.max(3, Math.round(w / 2.3));
  b.box(-w / 2, -1, -zf, w / 2, 0.4, zf + 0.02, 'stone#8d877a');
  // ground floor: rusticated arches and shop windows
  b.quad(V(-w / 2, 0.4, zf), V(w / 2, 0.4, zf), V(w / 2, 3.6, zf), V(-w / 2, 3.6, zf), 'stone#d8ceb6');
  for (let y = 0.9; y < 3.4; y += 0.55) b.box(-w / 2, y, zf - 0.02, w / 2, y + 0.05, zf + 0.03, 'stone#aaa08a', { top: false });
  for (let i = 0; i < bays; i++) {
    const x = -w / 2 + ((i + 0.5) * w) / bays, hw = (w / bays) * 0.33, arch = ground === 'arch';
    const pts = arch ? [[x - hw, 0.42], [x + hw, 0.42], [x + hw, 2.5], [x + hw * 0.7, 2.95], [x, 3.12], [x - hw * 0.7, 2.95], [x - hw, 2.5]] : [[x - hw, 0.42], [x + hw, 0.42], [x + hw, 3.0], [x - hw, 3.0]];
    const door = i === (bays >> 1);
    // dark reflecting panes (lamp-lit after dark) behind painted timber frames; the door in the middle
    extrude(b, pts, zf, zf + 0.05, door ? 'door#4a2a1c' : { l: 'glass', c: '#27323c', glow: 0.22, glowColor: '#ffc878' }, { back: false, side: stone });
    if (!door) {
      const frame = i % 2 ? 'wood#5a3a24' : 'wood#3c4a3a';
      for (const x0 of [x - hw + 0.05, x, x + hw - 0.05]) b.box(x0 - 0.04, 0.42, zf + 0.05, x0 + 0.04, 2.55, zf + 0.09, frame);
      for (const y of [0.42, 1.0, 2.45]) b.box(x - hw, y, zf + 0.05, x + hw, y + 0.09, zf + 0.1, frame);
      b.box(x - hw, 0.42, zf + 0.05, x + hw, 1.0, zf + 0.075, frame);
      for (const k of [-0.5, 0.5]) b.beam(V(x, 2.5, zf + 0.07), V(x + k * hw, 2.93 - Math.abs(k) * 0.06, zf + 0.07), 0.05, frame);
    }
    // the arch stones
    if (arch) for (let j = 3; j < pts.length; j++) b.beam(V(pts[j - 1][0], pts[j - 1][1], zf + 0.06), V(pts[j][0], pts[j][1], zf + 0.06), 0.16, 'stone#e4dcc6');
  }
  b.box(-w / 2 - 0.12, 3.6, zf - 0.1, w / 2 + 0.12, 3.86, zf + 0.28, stone);
  for (let fl = 0; fl < floors; fl++) {
    const y0 = 3.6 + fl * fh;
    b.quad(V(-w / 2, y0, zf), V(w / 2, y0, zf), V(w / 2, y0 + fh, zf), V(-w / 2, y0 + fh, zf), wall);
    for (let i = 0; i < bays; i++) {
      const x = -w / 2 + ((i + 0.5) * w) / bays;
      win(b, x, y0 + 0.75, zf, 0.95, 1.7, { frame: white, cross: true, sill: false, bar: 0.1 });
      b.box(x - 0.66, y0 + 0.6, zf, x + 0.66, y0 + 0.7, zf + 0.18, white);
      // the alternating moulded heads over the windows
      if (fl === 0) b.tri(V(x - 0.72, y0 + 2.6, zf + 0.1), V(x + 0.72, y0 + 2.6, zf + 0.1), V(x, y0 + 3.0, zf + 0.1), white);
      else if (fl === 1) extrude(b, [[x - 0.68, y0 + 2.6], [x + 0.68, y0 + 2.6], [x + 0.45, y0 + 2.82], [x, y0 + 2.92], [x - 0.45, y0 + 2.82]], zf, zf + 0.1, white, { back: false });
      else b.box(x - 0.66, y0 + 2.58, zf, x + 0.66, y0 + 2.74, zf + 0.14, white);
    }
    for (let i = 0; i <= bays; i++) { const x = -w / 2 + (i * w) / bays; b.box(x - 0.1, y0, zf - 0.02, x + 0.1, y0 + fh, zf + 0.07, white, { top: false }); }
    // painted and gilded panels under the sills of the grander fronts
    if (panels && fl > 0) for (let i = 0; i < bays; i++) { const x = -w / 2 + ((i + 0.5) * w) / bays; b.box(x - 0.55, y0 + 0.1, zf, x + 0.55, y0 + 0.5, zf + 0.04, panels); b.box(x - 0.2, y0 + 0.17, zf + 0.04, x + 0.2, y0 + 0.43, zf + 0.07, 'metal#c9a23a'); }
  }
  // an oriel carried on a corbel, or iron balconies along the first floor
  if (oriel) {
    const y0 = 3.6, y1 = 3.6 + fh * Math.min(3, floors - 1);
    b.lathe(0, y0 - 1.0, zf, [[0.05, 0], [0.5, 0.45], [1.25, 1.0]], stone, { seg: 12 });
    b.box(-1.25, y0, zf - 0.1, 1.25, y1, zf + 0.75, wall);
    for (let y = y0; y < y1 - 1; y += fh) {
      win(b, 0, y + 0.75, zf + 0.75, 1.3, 1.75, { frame: white, cross: true, sill: false, bar: 0.1 });
      for (const k of [-1, 1]) b.at(k * 1.25, 0, zf + 0.33, (k * PI) / 2, () => win(b, 0, y + 0.75, 0, 0.45, 1.75, { frame: white, sill: false }));
      b.box(-1.34, y + fh - 0.14, zf - 0.1, 1.34, y + fh + 0.06, zf + 0.85, white);
    }
    b.lathe(0, y1 + 0.06, zf + 0.2, [[1.35, 0], [1.1, 0.5], [0.45, 1.1], [0.5, 1.5], [0.02, 2.4]], 'metal#5f8a7a', { seg: 12 });
  }
  if (balcony) for (const x of [-w * 0.3, w * 0.3]) {
    b.box(x - 1.0, 3.86, zf, x + 1.0, 4.0, zf + 0.75, stone, { bottom: true });
    b.railing(V(x - 0.95, 4.0, zf + 0.7), V(x + 0.95, 4.0, zf + 0.7), 0.85, 'metal#23262a', { gap: 0.16 });
    for (const k of [-0.75, 0.75]) b.beam(V(x + k, 3.2, zf), V(x + k, 3.85, zf + 0.6), 0.14, stone);
    flowers(b, x, 4.55, zf + 0.62, 1.7, rnd, { heads: ['#d21f2a', '#e8708a'], n: 26, box: 'wood#5a3a22' });
  }
  b.box(-w / 2 - 0.2, H, zf - 0.1, w / 2 + 0.2, H + 0.35, zf + 0.42, stone);
  for (const s of [-1, 1]) b.quad(V(s * w / 2, 0.4, s * zf), V(s * w / 2, 0.4, -s * zf), V(s * w / 2, H, -s * zf), V(s * w / 2, H, s * zf), wall);
  b.quad(V(w / 2, 0.4, -zf), V(-w / 2, 0.4, -zf), V(-w / 2, H, -zf), V(w / 2, H, -zf), wall);
  sideWindows(b, w, Array.from({ length: floors }, (_, k) => [3.6 + k * fh + 0.75, 1.7]), white);
  // steep red roof with little dormers
  b.gable(0, H + 0.3, 0, w, d, crown === 'attic' ? 2.4 : 4.2, roof, { over: 0.15, wall });
  if (crown !== 'attic') for (let i = 0; i < bays - 1; i += 2) {
    const x = -w / 2 + ((i + 1) * w) / bays;
    b.box(x - 0.45, H + 0.9, zf - 2.2, x + 0.45, H + 2.0, zf - 1.3, wall, { top: false });
    win(b, x, H + 1.05, zf - 1.3, 0.5, 0.7, { frame: white, sill: false });
    b.at(x, 0, zf - 1.8, 0, () => gableFront(b, 1.15, 1.1, H + 2.0, 0.55, roof, { over: 0.1, wall }));
  }
  if (crown === 'attic') {
    // a low attic storey with a broad pediment and stone figures on the ends
    b.box(-w / 2, H + 0.35, zf - 0.6, w / 2, H + 2.1, zf + 0.04, wall);
    for (let i = 0; i < bays; i++) win(b, -w / 2 + ((i + 0.5) * w) / bays, H + 0.7, zf + 0.04, 0.7, 0.85, { frame: white, sill: false });
    b.box(-w / 2 - 0.12, H + 2.1, zf - 0.7, w / 2 + 0.12, H + 2.34, zf + 0.22, stone);
    extrude(b, [[-w * 0.28, H + 2.34], [w * 0.28, H + 2.34], [0, H + 3.7]], zf - 0.3, zf + 0.06, wall, { side: stone });
    b.beam(V(-w * 0.29, H + 2.38, zf + 0.1), V(0, H + 3.76, zf + 0.1), 0.14, stone).beam(V(0, H + 3.76, zf + 0.1), V(w * 0.29, H + 2.38, zf + 0.1), 0.14, stone);
    for (const x of [-w / 2 + 0.3, w / 2 - 0.3, 0]) { const y = x ? H + 2.34 : H + 3.7; b.box(x - 0.14, y, zf - 0.2, x + 0.14, y + 0.3, zf + 0.1, stone); limb(b, V(x, y + 0.3, zf - 0.05), V(x, y + 1.0, zf - 0.05), 0.2, 0.11, stone, 8); blob(b, x, y + 1.16, zf - 0.05, 0.12, 0.15, 0.12, stone, { small: true }); }
  } else if (crown === 'gable') {
    const g = [[-2.2, H + 0.35], [2.2, H + 0.35], [2.2, H + 1.7], [1.5, H + 1.9], [1.3, H + 3.0], [0.5, H + 3.5], [0, H + 4.1], [-0.5, H + 3.5], [-1.3, H + 3.0], [-1.5, H + 1.9], [-2.2, H + 1.7]];
    extrude(b, g, zf - 0.3, zf + 0.05, wall, { side: white });
    for (let i = 1; i < g.length; i++) { const [x0, y0] = g[i], [x1, y1] = g[(i + 1) % g.length]; b.beam(V(x0, y0, zf + 0.1), V(x1, y1, zf + 0.1), 0.13, white); }
    win(b, 0, H + 1.1, zf + 0.06, 0.8, 1.1, { frame: white, cross: true });
  } else if (crown === 'turret') {
    const x = w / 2 - 1.2;
    b.cyl(x, H - 2, zf, 1.25, 1.25, 4.2, wall, { seg: 10, cap: false });
    for (let k = 0; k < 5; k++) { const a = -1.1 + k * 0.55; win(b, x + Math.sin(a) * 1.27, H - 0.6, zf + Math.cos(a) * 1.27 - 0.02, 0.45, 1.1, { frame: white, sill: false }); }
    b.lathe(x, H + 2.2, zf, [[1.5, 0], [1.35, 0.7], [0.55, 1.5], [0.75, 2.1], [0.4, 2.7], [0.03, 4.2]], 'metal#5f8a7a', { seg: 10 });
  } else {
    for (const x of [-w / 2 + 0.5, w / 2 - 0.5, 0]) { b.box(x - 0.25, H + 0.35, zf - 0.1, x + 0.25, H + 0.85, zf + 0.2, stone); blob(b, x, H + 1.15, zf + 0.05, 0.22, 0.34, 0.22, stone, { small: true }); }
  }
  chimney(b, -w / 4, H + 3.6, -1, { w: 1.1, d: 0.6, h: 1.0, mat: wall, pots: 3 });
  if (sign) b.sign(sign, 0, 3.22, zf + 0.32, { width: Math.min(w - 2, 5), back: false });
}

// the slender gothic tower of Prague: square shaft, gallery, steep slate spire with four turrets
function gothicTower(b, { r = 4, h = 24, spire = 14, stone = 'stone#8e826c', arch = false } = {}) {
  const dark = 'stone#6e6454', slate = 'darktile#3a3c44', gold = 'metal#d8b04a';
  if (arch) {
    for (const k of [-1, 1]) b.box(k > 0 ? r * 0.62 : -r, -3, -r * 0.8, k > 0 ? r : -r * 0.62, 8, r * 0.8, stone);
    for (const s of [-1, 1]) extrude(b, [[-r * 0.62, 5], [-r * 0.3, 7.2], [0, 8], [0, 8.4], [-r * 0.62, 8.4]], s * r * 0.8 - 0.25, s * r * 0.8 + 0.25, stone), extrude(b, [[0, 8], [r * 0.3, 7.2], [r * 0.62, 5], [r * 0.62, 8.4], [0, 8.4]], s * r * 0.8 - 0.25, s * r * 0.8 + 0.25, stone);
    b.box(-r, 8, -r * 0.8, r, h, r * 0.8, stone);
  } else b.box(-r, -2, -r * 0.8, r, h, r * 0.8, stone);
  for (const y of [8.6, h * 0.62, h - 0.4]) b.box(-r - 0.25, y, -r * 0.8 - 0.25, r + 0.25, y + 0.4, r * 0.8 + 0.25, dark);
  for (let k = 0; k < 4; k++) b.at(0, 0, 0, (k * PI) / 2, () => {
    const half = k % 2 ? r * 0.8 : r, z = (k % 2 ? r : r * 0.8) + 0.03;
    for (const x of [-half * 0.45, half * 0.45]) extrude(b, [[x - 0.55, h * 0.66], [x + 0.55, h * 0.66], [x + 0.55, h * 0.82], [x, h * 0.9], [x - 0.55, h * 0.82]], z - 0.05, z, { l: 'window', cell: 2 }, { back: false, side: dark });
    for (let x = -half + 0.5; x <= half - 0.4; x += 0.8) b.box(x - 0.09, h, z - 0.2, x + 0.09, h + 0.9, z + 0.1, dark);
    b.box(-half, h + 0.9, z - 0.25, half, h + 1.1, z + 0.15, dark);
  });
  b.lathe(0, h + 0.4, 0, [[r * 0.95, 0], [0.04, spire]], slate, { seg: 4, flat: true });
  blob(b, 0, h + spire + 0.5, 0, 0.3, 0.3, 0.3, gold, { small: true });
  b.beam(V(0, h + spire, 0), V(0, h + spire + 2, 0), 0.08, gold);
  for (const x of [-r + 0.3, r - 0.3]) for (const z of [-r * 0.8 + 0.3, r * 0.8 - 0.3]) {
    b.cyl(x, h - 1.5, z, 0.75, 0.75, 4.2, stone, { seg: 8 });
    b.lathe(x, h + 2.7, z, [[0.95, 0], [0.03, 4.6]], slate, { seg: 8, flat: true });
    blob(b, x, h + 7.45, z, 0.14, 0.14, 0.14, gold, { small: true });
  }
}

// the Old Town Hall tower with the astronomical clock on its foot
function orloj(b) {
  gothicTower(b, { r: 4, h: 28, spire: 11, stone: 'stone#a8987a' });
  const z = 3.25, gold = 'metal#d8b04a';
  b.box(-2.7, 0, z - 0.1, 2.7, 12.6, z + 0.25, 'stone#8a7a60');
  const disc = (y, r, colour, dz) => b.mesh(new THREE.CircleGeometry(r, 36).translate(0, y, z + dz), colour);
  const ring = (y, r, t, colour, dz) => b.mesh(new THREE.TorusGeometry(r, t, 6, 36).translate(0, y, z + dz), colour);
  disc(8.6, 2.2, 'paint#1c3a6a', 0.3); ring(8.6, 2.2, 0.16, gold, 0.32); ring(8.6, 1.75, 0.06, gold, 0.34);
  disc(8.0, 1.0, 'paint#c8602a', 0.33); disc(8.25, 0.6, 'paint#2a5a9a', 0.35); ring(9.0, 1.1, 0.07, gold, 0.38);
  for (let i = 0; i < 24; i++) { const a = (i / 24) * TAU; b.beam(V(Math.cos(a) * 1.82, 8.6 + Math.sin(a) * 1.82, z + 0.36), V(Math.cos(a) * 2.08, 8.6 + Math.sin(a) * 2.08, z + 0.36), 0.07, gold); }
  b.beam(V(-1.3, 7.7, z + 0.42), V(1.4, 9.55, z + 0.42), 0.08, gold); blob(b, 1.4, 9.55, z + 0.44, 0.22, 0.22, 0.08, gold, { small: true });
  disc(3.6, 1.7, 'paint#e8d8a0', 0.3); ring(3.6, 1.7, 0.14, gold, 0.32);
  for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; disc(3.6, 0.01, gold, 0.3); b.mesh(new THREE.CircleGeometry(0.27, 12).translate(Math.cos(a) * 1.18, 3.6 + Math.sin(a) * 1.18, z + 0.33), ['paint#3a6a3a', 'paint#8a2a2a', 'paint#2a4a7a'][i % 3]); }
  disc(3.6, 0.5, 'paint#8a1a1a', 0.35);
  // the two little windows of the apostles and the golden cockerel
  for (const x of [-0.95, 0.95]) win(b, x, 11.35, z + 0.25, 0.8, 0.9, { frame: gold, fill: 'window' });
  blob(b, 0, 12.95, z + 0.2, 0.22, 0.25, 0.12, gold, { small: true });
  for (const x of [-2.5, 2.5]) for (const y of [2.6, 7.6]) person(b, { x, y, z: z + 0.45, h: 1.1, coat: '#6a5a3a', legs: '#6a5a3a', skin: '#b89a6a', arms: 'front' });
}

// the Tyn church: twin towers with their clusters of little spires, gable between
function tynChurch(b) {
  const stone = 'stone#b0a48c';
  for (const x of [-9, 9]) b.at(x, 0, 0, 0, () => gothicTower(b, { r: 3.6, h: 38, spire: 20, stone: 'stone#9a8e76' }));
  b.box(-5.4, -2, -10, 5.4, 22, 1.5, stone, { top: false });
  b.at(0, 0, -4.2, PI / 2, () => b.gable(0, 22, 0, 11.4, 10.8, 12, CZ_ROOF, { over: 0.2, wall: stone }));
  extrude(b, [[-5.2, 22], [5.2, 22], [0, 33.5]], 1.2, 1.7, stone);
  blob(b, 0, 26.5, 1.85, 0.9, 1.3, 0.25, 'metal#d8b04a', { small: true });
  for (const x of [-3, 0, 3]) extrude(b, [[x - 0.9, 8], [x + 0.9, 8], [x + 0.9, 16], [x, 18], [x - 0.9, 16]], 1.5, 1.55, { l: 'window', cell: 5 }, { back: false, side: 'stone#6e6454' });
}

// the great museum at the head of Wenceslas Square, with its dome
function museum(b) {
  const stone = 'stone#cdbb95', dark = 'stone#9a8a6a', roof = 'metal#5a6a68';
  b.box(-36, -1, -9, 36, 4.5, 9, dark);
  for (let x = -34; x <= 34; x += 4) extrude(b, [[x - 1.1, 0.6], [x + 1.1, 0.6], [x + 1.1, 3], [x, 3.9], [x - 1.1, 3]], 9, 9.06, { l: 'window', cell: 7 }, { back: false });
  b.box(-35.6, 4.5, -8.6, 35.6, 18, 8.6, stone);
  for (let x = -34; x <= 34; x += 3.4) {
    for (const y of [6, 12]) win(b, x, y, 8.6, 1.5, 3.4, { frame: 'stone#e6dcc0', cross: true });
    b.cyl(x + 1.7, 5.2, 8.95, 0.28, 0.24, 11.6, 'stone#e0d4b4', { seg: 8 });
  }
  b.box(-36.4, 18, -9.4, 36.4, 19.4, 9.4, dark);
  for (const x of [-31, 31]) { b.box(x - 5, 19.4, -8, x + 5, 23, 8, stone); b.lathe(x, 23, 0, [[6.6, 0], [5.2, 3], [0.3, 5.5]], roof, { seg: 4, flat: true }); }
  b.box(-9, 19.4, -8, 9, 27, 8, stone);
  extrude(b, [[-8, 19.4], [8, 19.4], [0, 24.5]], 9.4, 10, 'stone#e0d4b4');
  b.lathe(0, 27, 0, [[8.6, 0], [8.2, 2.4], [6.4, 5.8], [3.4, 8.2], [1.2, 9]], 'metal#7a7460', { seg: 20 });
  for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU; let prev = V(Math.sin(a) * 8.7, 27, Math.cos(a) * 8.7); for (const [r, y] of [[8.3, 29.4], [6.5, 32.8], [3.5, 35.2], [1.3, 36]]) { const p = V(Math.sin(a) * r, y, Math.cos(a) * r); b.beam(prev, p, 0.18, 'metal#d8b04a'); prev = p; } }
  b.cyl(0, 36, 0, 1.2, 1.2, 2.5, stone, { seg: 8 });
  b.lathe(0, 38.5, 0, [[1.5, 0], [0.9, 1.4], [0.04, 4.5]], 'metal#d8b04a', { seg: 8 });
}

// the rider on his plinth in front of it
function rider(b) {
  const bronze = { l: 'metal', c: '#4a6458', rough: 0.55, metal: 0.55 };
  b.box(-3.4, -0.5, -4.2, 3.4, 0.7, 4.2, 'stone#8a8478').box(-2.2, 0.7, -3, 2.2, 5.2, 3, 'stone#a8a090').box(-2.45, 5.2, -3.25, 2.45, 5.55, 3.25, 'stone#8a8478');
  for (const x of [-2.9, 2.9]) for (const z of [-3.6, 3.6]) { b.box(x - 0.45, 0.7, z - 0.45, x + 0.45, 1.8, z + 0.45, 'stone#a8a090'); person(b, { x, y: 1.8, z, coat: '#4a6458', legs: '#4a6458', skin: '#5a7468', hair: '#3a5448', h: 2.0, arms: x > 0 ? 'front' : 'down', skirt: '#4a6458' }); }
  // the horse (one anatomical skin) and the saint on it, lance and pennant raised
  const k = 2.1, y0 = 5.55;
  b.mesh(bodyGeometry('horse', {}, 1), bronze, mtx(0, y0, 0, { s: k }));
  horseHair(b, bronze, k, y0);
  const ring = (x, y, z, rx, rz = rx) => ({ c: V(x * k, y0 + y * k, z * k), rx: rx * k, rz: rz * k });
  for (const q of [-1, 1]) {
    skinned(b, [ring(q * 0.1, 1.62, -0.05, 0.1), ring(q * 0.33, 1.45, 0.16, 0.075), ring(q * 0.4, 1.1, 0.14, 0.055), ring(q * 0.41, 0.9, 0.1, 0.042), ring(q * 0.41, 0.88, 0.24, 0.03)], bronze, 8);
    skinned(b, [ring(q * 0.16, 2.12, -0.04, 0.065), ring(q * 0.29, 1.86, 0.02, 0.048), ring(q * 0.22, 1.8, 0.2, 0.036), ring(q * 0.18, 1.82, 0.3, 0.02)], bronze, 8);
  }
  skinned(b, [ring(0, 1.55, -0.07, 0.15, 0.12), ring(0, 1.76, -0.05, 0.14, 0.1), ring(0, 2.0, -0.04, 0.19, 0.12), ring(0, 2.17, -0.04, 0.17, 0.1), ring(0, 2.24, -0.04, 0.055)], bronze, 10);
  skinned(b, [ring(0, 1.62, -0.14, 0.17, 0.1), ring(0, 1.55, -0.45, 0.24, 0.08), ring(0, 1.35, -0.7, 0.26, 0.05)], bronze, 9);
  blob(b, 0, y0 + 2.38 * k, -0.02 * k, 0.1 * k, 0.12 * k, 0.11 * k, bronze);
  b.lathe(0, y0 + 2.42 * k, -0.03 * k, [[0.13 * k, 0], [0.11 * k, 0.07 * k], [0.04 * k, 0.17 * k], [0.01, 0.2 * k]], bronze, { seg: 10 });
  b.beam(V(0.2 * k, y0 + 1.2 * k, 0.3 * k), V(0.2 * k, y0 + 3.7 * k, 0.3 * k), 0.09, bronze);
  b.tri(V(0.2 * k, y0 + 3.65 * k, 0.3 * k), V(0.2 * k, y0 + 3.2 * k, 0.3 * k), V(0.2 * k, y0 + 3.45 * k, -0.45 * k), bronze);
  b.tri(V(0.2 * k, y0 + 3.2 * k, 0.3 * k), V(0.2 * k, y0 + 3.65 * k, 0.3 * k), V(0.2 * k, y0 + 3.45 * k, -0.45 * k), bronze);
}

// the Jan Hus memorial: the reformer upright among a low bronze crowd on a broad stone base
function husMemorial(b, rnd) {
  const bronze = { l: 'metal', c: '#46594e', rough: 0.6, metal: 0.45 };
  b.lathe(0, -0.2, 0, [[5.4, 0], [5.2, 0.45], [4.4, 0.55], [4.2, 0.9], [3.2, 1.05]], 'stone#a39a8a', { seg: 20 });
  for (let i = 0; i < 46; i++) { const a = rnd() * TAU, r = 1.0 + rnd() * 2.0; blob(b, Math.cos(a) * r, 1.0 + rnd() * 0.5, Math.sin(a) * r * 0.7, 0.3 + rnd() * 0.3, 0.45 + rnd() * 0.45, 0.3 + rnd() * 0.25, bronze, { small: true }); }
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + 0.5; person(b, { x: Math.cos(a) * 2.4, y: 0.95, z: Math.sin(a) * 1.7, ry: a + PI / 2, coat: '#46594e', legs: '#46594e', skin: '#56695e', hair: '#36493e', skirt: '#46594e', h: 2.3, arms: i % 2 ? 'front' : 'down' }); }
  person(b, { y: 2.2, coat: '#46594e', legs: '#46594e', skin: '#56695e', hair: '#36493e', skirt: '#46594e', h: 3.6 });
  skinned(b, [{ c: V(0, 2.2, 0), rx: 0.75, rz: 0.55 }, { c: V(0, 3.6, 0), rx: 0.55, rz: 0.4 }, { c: V(0, 4.55, 0), rx: 0.42, rz: 0.3 }], bronze, 10);
}

// a saint on the parapet of the stone bridge
function saint(b, rnd) {
  const stone = 'stone#4e4a44';
  b.box(-0.8, -0.2, -0.8, 0.8, 1.7, 0.8, 'stone#8a7e68').box(-0.95, 1.7, -0.95, 0.95, 1.9, 0.95, 'stone#8a7e68');
  person(b, { y: 1.9, coat: '#4e4a44', legs: '#4e4a44', skin: '#5e5a52', hair: '#3e3a34', skirt: '#4e4a44', h: 2.2, arms: rnd() < 0.4 ? 'wave' : 'front' });
  if (rnd() < 0.5) { b.beam(V(0.42, 1.9, 0.2), V(0.42, 4.8, 0.2), 0.08, stone).beam(V(0.14, 4.4, 0.2), V(0.7, 4.4, 0.2), 0.08, stone); }
  for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; blob(b, Math.cos(a) * 0.3, 4.35 + Math.sin(a) * 0.3, 0, 0.045, 0.045, 0.02, 'metal#d8b04a', { small: true }); }
}

// sixty metres of the old stone bridge running along z: arches, cutwaters, parapet, saints
function charlesBridge(b, rnd, len) {
  const stone = 'stone#9a8a6c', dark = 'stone#6e624c', span = 18, n = Math.ceil(len / span);
  for (let i = 0; i < n; i++) {
    const z = -len / 2 + i * span;
    b.box(-4.5, -6, z - 2, 4.5, 6, z + 2, stone);
    for (const s of [-1, 1]) b.at(0, 0, z, 0, () => extrude(b, [[s * 4.4, -2], [s * 7.6, -0.2], [s * 4.4, -0.2]], -1.8, 1.8, dark));
    const arc = [];
    for (let k = 0; k <= 10; k++) { const a = PI * (1 - k / 10); arc.push([(span - 4) / 2 + Math.cos(a) * ((span - 4) / 2), Math.sin(a) * 5]); }
    b.at(0, 0, z + 2, -PI / 2, () => {
      for (let k = 0; k < 10; k++) extrude(b, [[arc[k][0], arc[k][1] - 0.4], [arc[k + 1][0], arc[k + 1][1] - 0.4], [arc[k + 1][0], 6], [arc[k][0], 6]], -4.5, 4.5, stone);
      for (let k = 0; k < 10; k++) for (const s of [-1, 1]) b.beam(V(arc[k][0], arc[k][1] - 0.35, s * 4.55), V(arc[k + 1][0], arc[k + 1][1] - 0.35, s * 4.55), 0.35, dark);
    });
  }
  b.box(-4.8, 6, -len / 2, 4.8, 6.5, len / 2, dark);
  for (const x of [-4.5, 4.5]) b.box(x - 0.3, 6.5, -len / 2, x + 0.3, 7.6, len / 2, stone);
  for (let z = -len / 2 + 9, i = 0; z < len / 2; z += span / 2, i++) b.at(i % 2 ? 4.5 : -4.5, 6.4, z, i % 2 ? -PI / 2 : PI / 2, () => saint(b, rnd));
  for (let z = -len / 2 + 14; z < len / 2; z += span) for (const x of [-4.4, 4.4]) { b.cyl(x, 7.6, z, 0.09, 0.07, 2.4, 'metal#22262a', { seg: 6 }); blob(b, x, 10.25, z, 0.22, 0.32, 0.22, { l: 'glass', c: '#ffdc9a', glow: 2.2 }, { small: true }); }
  for (let z = -len / 2 + 4; z < len / 2; z += 3.1) farPerson(b, { x: (rnd() - 0.5) * 6, y: 6.5, z, coat: at(rnd, ['#2a4a7a', '#a8282a', '#e8e0d0', '#3a5a3a', '#30303a', '#d89a20']), ry: rnd() * 6, pose: 'walk', h: 1.75 });
}

// Saint Vitus on the castle hill: nave with flying buttresses, the two west spires, the great tower
function castle(b) {
  const stone = 'stone#8c8578', dark = 'stone#66605a', roof = 'darktile#4a5a58', wall = 'stucco#e6d8b4';
  // the long palace front below the cathedral, its pavilions breaking the line
  b.box(-95, -3, -12, 95, 14, 12, wall);
  for (let x = -92; x <= 92; x += 4.6) for (const y of [0.2, 4.8, 9.4]) win(b, x, y, 12, 1.5, 2.5, { frame: 'paint#f4efe2', sill: false });
  b.box(-95.4, 13.4, -12.4, 95.4, 14.1, 12.6, 'stone#cfc6b0');
  for (const x of [-64, 2, 66]) {
    b.box(x - 10, -3, 12, x + 10, 15.6, 14.2, wall);
    for (let i = 0; i < 4; i++) for (const y of [0.2, 4.8, 9.4]) win(b, x - 6.6 + i * 4.4, y, 14.2, 1.6, 2.7, { frame: 'paint#f4efe2' });
    for (let i = 0; i <= 4; i++) b.box(x - 9 + i * 4.5 - 0.35, -3, 14.2, x - 9 + i * 4.5 + 0.35, 13.4, 14.6, 'stone#e2d8c0', { top: false });
    b.box(x - 10.6, 15.6, 11.6, x + 10.6, 16.4, 15, 'stone#cfc6b0');
    extrude(b, [[x - 8, 16.4], [x + 8, 16.4], [x, 19.8]], 12.4, 14.4, wall, { side: 'stone#cfc6b0' });
  }
  // the old ramparts and terraced gardens the whole range stands on
  b.box(-102, -34, -10, 102, -3, 17, 'rubble#8e8474');
  b.box(-102.6, -3.4, -10, 102.6, -2.6, 17.6, 'stone#b8ae98');
  b.box(-102.4, -17, -10, 102.4, -16.2, 17.6, 'stone#aaa08a');
  for (let x = -96; x <= 96; x += 12) {
    b.box(x - 1.3, -34, 17, x + 1.3, -5, 19.2, 'rubble#80776a');
    extrude(b, [[x + 3.6, -13], [x + 8.4, -13], [x + 8.4, -8.4], [x + 6, -6.4], [x + 3.6, -8.4]], 17, 17.15, 'paint#2a2620', { back: false, side: 'stone#b8ae98' });
  }
  for (let i = 0; i < 90; i++) {
    const x = -100 + ((i * 53) % 200), y = i % 2 ? -1.6 : -15.2, s = 1.2 + (i % 5) * 0.35;
    blob(b, x, y, 15.2 + (i % 3) * 0.6, s, s * 1.15, s * 0.9, i % 4 ? 'leaf#47682e' : 'leaf#5a7c34', { small: true });
  }
  b.at(0, 0, 0, 0, () => b.gable(0, 14, 0, 190, 24, 7, CZ_ROOF, { over: 0.6, wall }));
  // cathedral
  b.box(-34, 10, -10, 30, 42, 4, stone);
  b.at(-2, 0, -3, 0, () => b.gable(0, 42, 0, 64, 14, 12, roof, { over: 0.4, wall: stone }));
  for (let x = -30; x <= 28; x += 7) {
    extrude(b, [[x - 1.7, 24], [x + 1.7, 24], [x + 1.7, 37], [x, 40], [x - 1.7, 37]], 4, 4.1, { l: 'window', cell: 4 }, { back: false, side: dark });
    b.box(x + 2.9, 10, 4, x + 4.1, 34, 9, dark);
    b.beam(V(x + 3.5, 33, 8.6), V(x + 3.5, 40, 4), 0.7, dark);
    b.lathe(x + 3.5, 34, 8.4, [[0.8, 0], [0.03, 6]], dark, { seg: 4, flat: true });
  }
  for (const x of [-38, -28]) b.at(x, 0, -4, 0, () => { b.box(-3.6, 10, -3.6, 3.6, 54, 3.6, dark); for (const y of [30, 44, 54]) b.box(-4, y, -4, 4, y + 0.8, 4, stone); for (let k = 0; k < 4; k++) b.at(0, 0, 0, (k * PI) / 2, () => extrude(b, [[-1.3, 40], [1.3, 40], [1.3, 50], [0, 52.5], [-1.3, 50]], 3.6, 3.7, { l: 'window', cell: 1 }, { back: false })); b.lathe(0, 54.8, 0, [[3.6, 0], [0.04, 30]], roof, { seg: 8, flat: true }); for (const dx of [-3.2, 3.2]) for (const dz of [-3.2, 3.2]) b.lathe(dx, 54.8, dz, [[0.8, 0], [0.03, 9]], roof, { seg: 4, flat: true }); });
  b.at(12, 0, 8, 0, () => {
    b.box(-6, 10, -6, 6, 64, 6, stone);
    for (const y of [36, 52, 64]) b.box(-6.5, y, -6.5, 6.5, y + 1, 6.5, dark);
    b.mesh(new THREE.CircleGeometry(2.6, 24).translate(0, 57.5, 6.1), 'paint#1c3a5a');
    b.mesh(new THREE.TorusGeometry(2.6, 0.22, 6, 24).translate(0, 57.5, 6.15), 'metal#d8b04a');
    b.lathe(0, 65, 0, [[6.4, 0], [6.0, 2.5], [3.6, 6], [3.9, 9], [2.0, 12], [2.3, 14], [1.2, 17], [0.05, 24]], 'metal#5f8a7a', { seg: 8, flat: true });
  });
}

function pragueTram(b) {
  const red = { l: 'paint', c: '#b8181e', rough: 0.3, metal: 0.1 }, cream = 'paint#efe6c8', dark = 'paint#1a1c1e';
  b.box(-1.2, 0.45, -7, 1.2, 1.55, 7, red);
  b.box(-1.18, 1.55, -6.9, 1.18, 2.75, 6.9, cream);
  b.box(-1.2, 2.75, -7, 1.2, 3.05, 7, red);
  b.box(-1.05, 3.05, -6.6, 1.05, 3.3, 6.6, 'paint#c8c4b8');
  for (let i = 0; i < 9; i++) for (const s of [-1, 1]) {
    const z = -6.2 + i * 1.4, x = s * 1.195, q = [V(x, 1.65, z), V(x, 1.65, z + 1.1), V(x, 2.65, z + 1.1), V(x, 2.65, z)];
    if (s < 0) b.quad(q[0], q[1], q[2], q[3], 'glass#8a9aa8'); else b.quad(q[1], q[0], q[3], q[2], 'glass#8a9aa8');
  }
  for (const s of [-1, 1]) {
    const e = s * 7.01;
    b.quad(V(-s * 1.0, 1.55, e), V(s * 1.0, 1.55, e), V(s * 1.0, 2.7, e), V(-s * 1.0, 2.7, e), 'glass#6a7a8a');
    for (const x of [-0.8, 0.8]) blob(b, x, 0.95, e, 0.11, 0.11, 0.04, { l: 'glass', c: s > 0 ? '#fff2d0' : '#ff3020', glow: 2 }, { small: true });
  }
  for (const z of [-4.6, 4.6]) { b.box(-0.95, 0.1, z - 1.2, 0.95, 0.45, z + 1.2, dark); for (const x of [-0.8, 0.8]) for (const dz of [-0.65, 0.65]) b.mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.12, 12).rotateZ(PI / 2).translate(x, 0.32, z + dz), dark); }
  b.beam(V(-0.55, 3.3, 0), V(0, 4.3, 0.7), 0.05, dark).beam(V(0, 4.3, 0.7), V(0.55, 3.3, 0), 0.05, dark).beam(V(-0.7, 4.3, 0.7), V(0.7, 4.3, 0.7), 0.06, dark);
}

// the wooden marionette stall
function puppetStall(b, rnd, sign) {
  stall(b, ['#8a1a2a', '#e8dcc0'], (q) => {
    for (let i = 0; i < 9; i++) {
      const x = -1.2 + i * 0.3, y = 1.05 + (i % 2) * 0.45, c = at(rnd, ['#a8282a', '#2a4a7a', '#3a6a3a', '#d89a20', '#6a2a6a']);
      person(q, { x, y, z: 0.1, h: 0.5, coat: c, legs: at(rnd, ['#1c1c20', '#8a1a1a']), hat: i % 3 ? 'cap' : 'brim', hatColour: at(rnd, ['#c8202a', '#1c1c20', '#3a6a3a']), arms: i % 2 ? 'wave' : 'front' });
      q.beam(V(x, y + 0.5, 0.1), V(x, 2.2, 0.1), 0.006, 'metal#c0c0c0');
      q.beam(V(x - 0.1, 2.2, 0.1), V(x + 0.1, 2.2, 0.1), 0.03, 'wood#6a4a30');
    }
    person(q, { z: -0.95, coat: '#4a3a2a', hat: 'cap', hatColour: '#2a2420' });
    if (sign) q.sign(sign, 0, 2.34, 0.62, { width: 1.9, back: false });
  }, { w: 2.8 });
}

function easelArtist(b, rnd) {
  for (const x of [-0.4, 0.4]) b.beam(V(x, 0, 0.1), V(x * 0.25, 1.7, -0.05), 0.04, 'wood#8a6a44');
  b.beam(V(0, 0, -0.6), V(0, 1.6, -0.05), 0.04, 'wood#8a6a44');
  b.box(-0.45, 0.8, 0.0, 0.45, 1.5, 0.05, 'paint#f4f0e4');
  for (let i = 0; i < 24; i++) { const x = (rnd() - 0.5) * 0.7, y = 0.9 + rnd() * 0.5; b.tri(V(x - 0.08, y, 0.06), V(x + 0.08, y, 0.06), V(x, y + 0.14, 0.06), at(rnd, ['paint#c8602a', 'paint#2a5a8a', 'paint#8a8a7a', 'paint#d8b060'])); }
  person(b, { x: 0.7, z: 0.5, coat: '#2a2a30', hat: 'brim', hatColour: '#3a2a1a', scarf: '#a8282a', arms: 'front', ry: 2.6 });
}

function beerGarden(b, rnd) {
  for (let i = 0; i < 3; i++) b.at(-3.4 + i * 3.4, 0, (i % 2) * 0.6, 0, () => {
    b.box(-0.45, 0.72, -1.0, 0.45, 0.8, 1.0, 'wood#8a6240', { bottom: true });
    for (const z of [-0.8, 0.8]) b.box(-0.05, 0, z - 0.05, 0.05, 0.72, z + 0.05, 'metal#2a2c2e');
    for (const x of [-0.85, 0.85]) {
      b.box(x - 0.18, 0.42, -1.0, x + 0.18, 0.48, 1.0, 'wood#8a6240', { bottom: true });
      for (const z of [-0.55, 0.55]) person(b, { x, z, pose: 'sit', ry: x < 0 ? PI / 2 : -PI / 2, coat: at(rnd, ['#2a4a7a', '#a8282a', '#e8e0d0', '#4a6a3a', '#30303a']) });
    }
    for (const [x, z] of [[-0.2, -0.5], [0.22, 0.4], [-0.1, 0.7]]) { b.cyl(x, 0.8, z, 0.07, 0.065, 0.2, 'glass#e8a828', { seg: 8 }); b.cyl(x, 1.0, z, 0.075, 0.075, 0.05, 'paint#f8f4e4', { seg: 8 }); }
  });
}

function musicians(b) {
  person(b, { x: -1.4, coat: '#22222a', hat: 'brim', hatColour: '#1a1a1e', arms: 'front' });
  blob(b, -1.25, 1.35, 0.32, 0.1, 0.24, 0.06, 'wood#8a4a20', { small: true });
  b.beam(V(-1.6, 1.3, 0.4), V(-0.95, 1.55, 0.4), 0.015, 'wood#2a1a10');
  person(b, { x: 0, pose: 'sit', coat: '#3a2a4a', arms: 'front' });
  b.box(-0.28, 0, 0.2, 0.28, 0.5, 0.45, 'wood#6a4a2c');
  blob(b, 0.02, 0.75, 0.5, 0.22, 0.42, 0.11, 'wood#8a4420', { small: true });
  b.beam(V(0.02, 1.1, 0.52), V(0.02, 1.6, 0.45), 0.05, 'wood#2a1a10');
  person(b, { x: 1.4, coat: '#22222a', hat: 'cap', hatColour: '#8a1a1a', arms: 'front' });
  b.box(1.15, 1.1, 0.25, 1.65, 1.45, 0.45, 'paint#8a1a1a');
  b.box(1.2, 1.12, 0.45, 1.6, 1.43, 0.47, 'paint#f0ece0');
  b.cyl(0.2, 0, 1.0, 0.22, 0.25, 0.1, 'fabric#1c1c20', { seg: 10 });
}

const CZ_BR_A = 4050, CZ_BR_B = 4550;
// the next bridge down the river: a low stone deck on round arches, lamps along it (len metres along z)
function riverBridge(b, len) {
  const stone = 'stone#a89c84', dark = 'stone#857a66', n = 9, span = len / n;
  for (let i = 0; i <= n; i++) {
    const z = len / 2 - i * span; // (z = -s)
    b.box(-5.5, -3, z - 2.6, 5.5, 4.6, z + 2.6, dark);
    b.pyramid(0, 4.6, z, 11.4, 5.6, 1.1, stone);
  }
  for (let i = 0; i < n; i++) {
    const z0 = len / 2 - i * span - 2.6, z1 = z0 - span + 5.2, m = (z0 + z1) / 2, half = (z0 - z1) / 2;
    for (const x of [-4.6, 4.6]) for (let k = 0; k < 10; k++) {
      // the spandrel above the arch, one face either side
      const u = (j) => m + Math.cos((j / 10) * PI) * half, v = (j) => 1.2 + Math.sin((j / 10) * PI) * 3.7;
      b.quad(V(x, v(k), u(k)), V(x, v(k + 1), u(k + 1)), V(x, 5.6, u(k + 1)), V(x, 5.6, u(k)), stone, { double: true });
    }
  }
  b.box(-5, 5.6, -len / 2, 5, 6.3, len / 2, stone);
  for (const x of [-4.8, 4.8]) b.box(x - 0.25, 6.3, -len / 2, x + 0.25, 7.3, len / 2, dark);
  for (let z = -len / 2 + 14; z < len / 2; z += 28) for (const x of [-4.6, 4.6]) {
    b.cyl(x, 6.3, z, 0.09, 0.07, 3.6, 'metal#20262a', { seg: 6 });
    b.box(x - 0.2, 9.9, z - 0.2, x + 0.2, 10.4, z + 0.2, { l: 'glass', c: '#ffe2a8', glow: 2 });
  }
}
const czHeight = (s) => 4.2 + 3.2 * smooth(CZ_BR_A - 120, CZ_BR_A + 60, s) * (1 - smooth(CZ_BR_B - 60, CZ_BR_B + 120, s)) + 26 * smooth(CZ_BR_B + 150, CZ_BR_B + 1500, s);
const cityFlat = (s, a, ry) => ry - 0.18;
const embankment = (s, a, ry, level) => (a < 11.5 ? ry - 0.2 : a < 210 ? level - 3 : ry - 0.3 + smooth(226, 300, a) * 28 + smooth(330, 520, a) * 16);
const overRiver = (s, a, ry, level) => {
  // (the road's own ramps run gently down into the river; away from it the quays drop sheer)
  const w = a > 26 ? 5 : 30;
  const out = smooth(CZ_BR_A - w, CZ_BR_A + w, s) * (1 - smooth(CZ_BR_B - w, CZ_BR_B + w, s));
  // and both ways the river bends out of sight under a wooded hill
  const water = lerp(level - 3, ry - 0.4 + smooth(455, 590, a) * 58, smooth(392, 404, a));
  return lerp(ry - 0.2, a < 7.4 ? ry - 0.2 : water, out);
};

async function pragueInit(assets, kit) {
  await prewarm(kit, [['swan', {}, 2], ['horse', {}, 0], ['horse', {}, 2]]);
  const fx = effects(kit), serif = kit.fonts.serif;
  const board = (lines, w, h, bg, fg, o = {}) => kit.sign({ w, h, lines, bg, fg, border: o.border ?? fg, lit: o.lit ?? 0.3, wear: 0.35 });
  const shop = (t, bg, fg) => board([{ t, size: 0.34, font: serif }], 4.6, 0.55, bg, fg);
  const S = [shop('KAVÁRNA', '#1c2a22', '#e8d8a0'), shop('PEKÁRNA', '#5a1a14', '#f4ecd8'), shop('KNIHKUPECTVÍ', '#1c2440', '#e8e0c8'), shop('HOSPODA U LVA', '#2a1a10', '#d8b04a'), shop('LÉKÁRNA', '#f4f0e4', '#1a5a2a'), shop('HRAČKY · LOUTKY', '#7a1a22', '#f4ecd8')];
  const puppets = board([{ t: 'LOUTKY', size: 0.4, font: serif }], 1.9, 0.36, '#f4ecd8', '#7a1a22');

  const parts = {};
  const style = [
    { w: 9, floors: 4, stucco: CZ_PASTEL[0], crown: 'gable', sign: S[0] },
    { w: 8, floors: 3, stucco: CZ_PASTEL[1], crown: 'urns', sign: S[1], ground: 'shop' },
    { w: 11, floors: 4, stucco: CZ_PASTEL[2], crown: 'turret', sign: S[2] },
    { w: 7.5, floors: 4, stucco: CZ_PASTEL[3], crown: 'gable', sign: S[3] },
    { w: 10, floors: 3, stucco: CZ_PASTEL[4], crown: 'urns', sign: S[4] },
    { w: 8.5, floors: 5, stucco: CZ_PASTEL[5], crown: 'gable', sign: S[5], ground: 'shop' },
    { w: 10, floors: 4, stucco: '#c9805c', crown: 'attic', sign: S[0], panels: 'plaster#e8d4a8', roof: 'darktile#8a3a28' },
    { w: 9.5, floors: 4, stucco: '#e9ddc2', crown: 'urns', sign: S[2], oriel: true },
    { w: 11, floors: 5, stucco: '#a9bca6', crown: 'attic', sign: S[1], balcony: true, roof: 'darktile#4a4c56', ground: 'shop' },
    { w: 8, floors: 4, stucco: '#d9b36a', crown: 'gable', sign: S[4], balcony: true, roof: 'darktile#9c4030' },
  ];
  const table = {};
  style.forEach((o, i) => { table[`ecz_house${i}`] = (b) => pragueHouse(b, kit.rng(110 + i), o); });
  await makeParts(kit, parts, table);
  await makeParts(kit, parts, {
    ecz_low: (b) => pragueHouse(b, kit.rng(120), { w: 8, floors: 2, stucco: CZ_PASTEL[6], crown: 'urns', sign: S[3] }),
    ecz_low2: (b) => pragueHouse(b, kit.rng(121), { w: 9.5, floors: 2, stucco: CZ_PASTEL[7], crown: 'gable' }),
    // the houses of the Lesser Town seen from over the river: walls, windows and a red roof
    ...Object.fromEntries(['#e8c87a', '#efe2c4', '#d9a58a', '#c4ccd8'].map((c, i) => [`ecz_far${i}`, (b) => {
      const w = 8 + i * 0.8, H = 7.5 + (i % 2) * 2.4;
      b.box(-w / 2, -6, -4, w / 2, H, 4, `plaster${c}`, { top: false });
      for (let y = 1.2; y < H - 1.6; y += 2.8) for (let x = -w / 2 + 0.9; x < w / 2 - 1; x += 1.9) b.quad(V(x, y, 4.02), V(x + 0.85, y, 4.02), V(x + 0.85, y + 1.5, 4.02), V(x, y + 1.5, 4.02), { l: 'window', cell: (x * 3 + y + i) | 0 });
      b.box(-w / 2 - 0.15, H, -4.15, w / 2 + 0.15, H + 0.25, 4.15, 'stone#cfc6b0');
      b.gable(0, H + 0.25, 0, w, 8, 3.6, i === 3 ? 'darktile#8a3a26' : CZ_ROOF, { over: 0.2, wall: `plaster${c}` });
      chimney(b, w * 0.28, H + 2.8, -0.5, { w: 0.7, d: 0.5, h: 0.8, mat: `plaster${c}`, pots: 1 });
    }])),
    // the same houses from the far end of the water: a wall, a few panes and the red roof
    ...Object.fromEntries(['#e8c87a', '#efe2c4', '#d9a58a', '#c4ccd8'].map((c, i) => [`ecz_dist${i}`, (b) => {
      const w = 8.6 + i * 0.8, H = 7.5 + (i % 2) * 2.4;
      b.box(-w / 2, -6, -4, w / 2, H, 4, `plaster${c}`, { top: false });
      for (let y = 1.4; y < H - 1.6; y += 2.8) for (const x of [-w * 0.3, 0, w * 0.3]) b.quad(V(x - 0.55, y, 4.02), V(x + 0.55, y, 4.02), V(x + 0.55, y + 1.5, 4.02), V(x - 0.55, y + 1.5, 4.02), { l: 'window', cell: (y * 3 + i) | 0 });
      b.gable(0, H, 0, w, 8, 3.8, i === 3 ? 'darktile#8a3a26' : CZ_ROOF, { over: 0.2, wall: `plaster${c}` });
    }])),
    // a café terrace: two round tables with chairs under a square cream parasol, a planter beside
    ecz_terrace: (b) => {
      b.cyl(0, 0, 0, 0.04, 0.04, 2.5, 'metal#2a2e30', { seg: 6 });
      b.pyramid(0, 2.25, 0, 3.0, 3.0, 0.55, 'fabric#e8dcc0');
      for (const k of [-1, 1]) for (const [a, c] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) b.tri(V(a * 1.5 + c * k * 0.75, 2.26, c * 1.5 + a * k * 0.75), V(a * 1.5 - c * k * 0.75, 2.26, c * 1.5 - a * k * 0.75), V(a * 1.5, 1.98, c * 1.5), 'fabric#8a2a28');
      for (const z of [-0.95, 0.95]) {
        b.cyl(0, 0.72, z, 0.36, 0.36, 0.04, 'wood#8a6a48', { seg: 10 }).cyl(0, 0, z, 0.03, 0.03, 0.72, 'metal#2a2e30', { seg: 5 });
        for (const x of [-0.65, 0.65]) b.at(x, 0, z, x < 0 ? PI / 2 : -PI / 2, () => { for (const q of [-0.18, 0.18]) b.beam(V(q, 0, -0.18), V(q, 0.92, -0.22), 0.03, 'metal#2a2e30').beam(V(q, 0, 0.18), V(q, 0.45, 0.18), 0.03, 'metal#2a2e30'); b.box(-0.21, 0.45, -0.21, 0.21, 0.49, 0.21, 'wood#6a4a30'); b.box(-0.21, 0.72, -0.24, 0.21, 0.9, -0.2, 'wood#6a4a30'); });
      }
      b.box(1.55, 0, -0.9, 1.95, 0.55, 0.9, 'wood#3a4a3a');
      for (let i = 0; i < 5; i++) blob(b, 1.75, 0.68, -0.7 + i * 0.35, 0.24, 0.2, 0.2, i % 2 ? 'leaf#4a7a2e' : 'leaf#66902e', { small: true });
    },
    ecz_lamp: (b) => lamp(b, 'ornate'),
    ecz_tram: (b) => pragueTram(b),
    ecz_saint: (b) => saint(b, kit.rng(122)),
    ecz_bal: (b) => { b.box(-0.13, 0, -0.13, 0.13, 0.9, 0.13, 'stone#b0a48a'); b.box(-0.22, 0.9, -1.55, 0.22, 1.1, 1.55, 'stone#c0b498'); for (const z of [-1.1, -0.55, 0.55, 1.1]) b.cyl(0, 0, z, 0.09, 0.07, 0.9, 'stone#b0a48a', { seg: 7 }); },
    ecz_swan: (b) => swan(b, { detail: 2 }),
    ecz_quay: (b) => b.box(-0.7, -5.5, -2.1, 0.7, 0, 2.1, 'stone#8a806c'),
    // the far quays: sixteen metres of wall and coping across the view, and a clump of old lindens
    ecz_bankwall: (b) => { b.box(-8, -10.5, -1.2, 8, 0, 1.2, 'stone#948a74'); b.box(-8, 0, -1.4, 8, 0.7, 1.4, 'stone#b4aa92'); },
    ecz_quaytree: (b) => {
      b.cyl(0, 0, 0, 0.28, 0.18, 3.6, 'bark#5a4a3a', { seg: 6, cap: false });
      [[0, 3.2, 0, 3.1, '#4a6a30'], [1.7, 2.8, 0.6, 2.2, '#57762f'], [-1.6, 3, -0.5, 2.3, '#3f5e2c'], [0.3, 5, 0, 2.2, '#5e7c34']].forEach(([x, y, z, r, c]) => {
        b.lathe(x, y, z, [[0.2, 0], [r * 0.85, r * 0.35], [r, r * 0.85], [r * 0.72, r * 1.35], [0.05, r * 1.6]], `leaf${c}`, { seg: 7 });
      });
    },
    ecz_flank: (b) => b.box(-0.6, -1.5, -3.2, 0.6, 0, 3.2, 'stone#8a7e66'),
    ecz_pier: (b) => { b.box(-7.6, -10, -2.2, 7.6, 0, 2.2, 'stone#8a7e66'); for (const k of [-1, 1]) extrude(b, [[k * 7.4, -10], [k * 10.4, -10], [k * 7.4, -4]], -1.8, 1.8, 'stone#6e624c'); },
    ecz_p0: (b) => person(b, { coat: '#2a4a7a', legs: '#2a3040' }),
    ecz_p1: (b) => person(b, { coat: '#a8282a', legs: '#1c1c20', pose: 'walk' }),
    ecz_p2: (b) => person(b, { coat: '#e8e0d0', legs: '#4a4238', arms: 'front' }),
    ecz_p3: (b) => person(b, { coat: '#3a5a3a', legs: '#2a3040', pose: 'walk', hair: '#c8a05a' }),
    ecz_p4: (b) => person(b, { coat: '#30303a', legs: '#4a4238' }),
    ecz_vine: (b) => { for (let i = 0; i < 3; i++) { const z = -4 + i * 3.2; b.cyl(0, -0.2, z, 0.05, 0.04, 1.4, 'wood#6a5036', { seg: 4 }); leafCloud(b, mulberry(i + 3), 0, 0.85, z + 0.7, 0.35, 0.5, 1.6, 40, ['leaf#4f7a26', 'leaf#6a9030'], 0.27); } },
  });
  // walk the styles in strides, so that neighbouring houses are never alike
  const house = (i) => `ecz_house${(((i * 7) % style.length) + style.length) % style.length}`;

  const populate = (f) => {
    const h = f.half;
    for (let s = f.s0; s < f.s0 + f.length; s += 1) {
      const id = f.segmentAt(s).id;
      const wallAt = (k, off, variant, depth = 9) => {
        const d = k * (h + off + depth / 2);
        if (f.free(s, d, 2)) { f.put(variant, s, d, { face: 'road', y: f.roadY(s) - 0.16, scale: [1, 0.86 + hash(s * 3.7 + k) * 0.27, 1] }); f.reserve(s - 3.5, s + 3.5, d - depth / 2, d + depth / 2); }
      };
      if (id === 'vinohrady' && s % 10 === 5) for (const k of [-1, 1]) wallAt(k, 5.4, house(Math.floor(s / 10) + (k > 0 ? 3 : 0)));
      if (id === 'vaclav' && s % 11 === 5) for (const k of [-1, 1]) wallAt(k, 17, house(Math.floor(s / 11) + (k > 0 ? 6 : 1)));
      if (id === 'vaclav' && s % 14 === 7) for (const k of [-1, 1]) f.build((b) => { b.box(-2.6, -0.2, -3, 2.6, 0.18, 3, 'stone#9a948a'); flowers(b, 0, 0.3, -1.6, 3.6, f.rnd, { heads: ['#d8141f', '#ffc800', '#f4efe0'], n: 90, box: null }); flowers(b, 0, 0.3, 1.0, 3.6, f.rnd, { heads: ['#ee5f96', '#64207e', '#f4efe0'], n: 90, box: null }); }, s, k * (h + 8.5), { y: f.roadY(s) - 0.2, rot: f.heading(s) });
      if (id === 'staromak' && s % 6 === 2) for (const k of [-1, 1]) {
        const d = k * (h + (k > 0 ? 13 : 16.5));
        if (hash(Math.floor(s / 42) * 5.3 + k) > 0.3 && f.free(s, d, 2.4)) f.put('ecz_terrace', s, d, { rot: f.heading(s), y: f.roadY(s) - 0.17 });
      }
      if (id === 'staromak' && s % 10 === 5) for (const k of [-1, 1]) wallAt(k, k > 0 ? 20 : 24, house(Math.floor(s / 10) + (k > 0 ? 8 : 4)));
      if (id === 'embank') {
        if (s % 10 === 5) wallAt(1, 5.6, house(Math.floor(s / 10) + 2));
        if (s % 3 === 0) f.put('ecz_bal', s, -(h + 6.4), { rot: f.heading(s), y: f.roadY(s) - 0.2 });
        if (s % 4 === 0) f.put('ecz_quay', s, -11.8, { y: f.roadY(s) - 0.18, rot: f.heading(s) });
        if (s % 17 === 8) f.put('ecz_swan', s, -(16 + hash(s) * 26), { rot: hash(s * 3) * 6, y: f.level - 0.08 });
      }
      if (id === 'bridge' && s > CZ_BR_A - 20 && s < CZ_BR_B + 20) {
        if (s % 3 === 0) for (const k of [-1, 1]) f.put('ecz_bal', s, k * (h + 3.4), { rot: f.heading(s), y: f.roadY(s) - 0.18 });
        // the deck's stone flank, and a pier standing in the river
        if (s % 6 === 0) for (const k of [-1, 1]) f.put('ecz_flank', s, k * (h + 4.2), { y: f.roadY(s) - 0.18, rot: f.heading(s) });
        if (s % 34 === 0) f.put('ecz_pier', s, 0, { y: f.roadY(s) - 1.4, rot: f.heading(s) });
        if (s % 22 === 11) for (const k of [-1, 1]) f.put('ecz_lamp', s, k * (h + 2.8), { y: f.roadY(s) - 0.18 });
      }
      if (id === 'mala' && s % 9 === 4) for (const k of [-1, 1]) wallAt(k, 3.6, hash(s * 2 + k) < 0.55 ? (hash(s + k) < 0.5 ? 'ecz_low' : 'ecz_low2') : house(Math.floor(s / 9) + (k > 0 ? 5 : 0)));
      if (id === 'hrad') {
        // the red roofs of the city lie spread out below the castle road
        if (s % 9 === 4) for (let row = 0; row < 8; row++) {
          const d = -(62 + row * 21 + hash(s * 1.3 + row) * 12), q = s + hash(s + row * 3.7) * 6;
          if (hash(s * 7.7 + row) > 0.18) f.put(`ecz_far${Math.floor(hash(s * 3.1 + row) * 4)}`, q, d, { rot: (hash(s * 5 + row) - 0.5) * 2.2, y: f.groundY(q, d) - 0.5, scale: 0.8 + hash(s + row) * 0.35 });
        }
        if (s % 9 === 4) wallAt(1, 7 + hash(s) * 3, hash(s * 2) < 0.5 ? 'ecz_low' : 'ecz_low2');
        if (s % 3 === 0) f.put('ecz_bal', s, -(h + 3.2), { rot: f.heading(s), y: f.roadY(s) - 0.2 });
        if (s % 6 === 1) for (let i = 0; i < 4; i++) { const d = -(h + 9 + i * 4.2); if (f.free(s, d, 1)) f.put('ecz_vine', s, d, { rot: f.heading(s), y: f.groundY(s, d) - 0.05 }); }
      }
      if ((id === 'vinohrady' || id === 'vaclav' || id === 'staromak' || id === 'embank') && s % 28 === 14) f.put('ecz_lamp', s, h + 2.4, { y: f.roadY(s) - 0.18 });
      if ((id === 'vinohrady' || id === 'vaclav') && s % 28 === 0) f.put('ecz_lamp', s, -(h + 2.4), { y: f.roadY(s) - 0.18 });
    }
  };

  const road = (f, s) => f.roadY(s);
  const coats = ['#2a4a7a', '#a8282a', '#e8e0d0', '#3a5a3a', '#30303a', '#d89a20', '#7a3a6a'];
  const crowd = (f, s, d, n, { spread = 6, depth = 3, look } = {}) => {
    for (let i = 0; i < n; i++) f.put(`ecz_p${Math.floor(f.rnd() * 5)}`, s + (f.rnd() - 0.5) * spread, d + (f.rnd() - 0.5) * depth, { rot: look ?? f.rnd() * 6, y: road(f, s) - 0.16, scale: 0.93 + f.rnd() * 0.12 });
  };

  const events = {
    tramstop(f) {
      const s = f.at, d = f.half + 2.4;
      f.build((b) => {
        for (const x of [-2, 2]) b.box(x - 0.05, 0, -0.7, x + 0.05, 2.5, -0.6, 'metal#2a3038');
        b.box(-2.3, 2.5, -0.8, 2.3, 2.62, 0.7, 'metal#3a4450', { bottom: true });
        b.quad(V(-2, 0.3, -0.66), V(2, 0.3, -0.66), V(2, 2.3, -0.66), V(-2, 2.3, -0.66), { l: 'glass', c: '#a8c0cc' }, { double: true });
        bench(b);
        b.cyl(2.8, -0.2, 0.4, 0.04, 0.04, 2.8, 'metal#8c9096', { seg: 6 });
        b.box(2.55, 2.35, 0.37, 3.05, 2.85, 0.43, 'paint#c8202a');
      }, s, d + 0.6, { face: 'road', y: road(f, s) - 0.14 });
    },
    puppets(f) {
      const s = f.at, k = f.params.side || 1, d = k * (f.half + 6);
      f.build((b) => puppetStall(b, f.rnd, puppets), s, d, { face: 'road', y: road(f, s) - 0.16 });
      f.reserve(s - 3, s + 4, d - 3, d + 3);
    },
    cafe(f) {
      const s = f.at, k = f.params.side || 1, d = k * (f.half + 5.4);
      f.build((b) => beerGarden(b, f.rnd), s, d, { face: 'road', y: road(f, s) - 0.16 });
      for (let i = -1; i <= 1; i++) f.build((b) => { b.cyl(0, 0, 0, 0.05, 0.05, 2.7, 'metal#8a9094', { seg: 6 }); b.lathe(0, 2.3, 0, [[1.7, 0], [0.02, 0.7]], 'fabric#e8dcc0', { seg: 8, double: true }); }, s + i * 3.4, d + k * 0.3, { y: road(f, s) - 0.16 });
      f.reserve(s - 6, s + 6, d - 3, d + 3);
    },
    musicians(f) {
      const s = f.at, k = f.params.side || 1, d = k * (f.half + 4.2);
      f.build((b) => musicians(b), s, d, { face: 'road', y: road(f, s) - 0.16 });
      f.reserve(s - 5, s + 5, d - 3, d + 3);
    },
    painters(f) {
      for (let i = 0; i < 4; i++) f.build((b) => easelArtist(b, f.rnd), f.at + i * 5, f.half + 4.4, { face: 'road', y: road(f, f.at) - 0.18 });
      f.reserve(f.at - 2, f.at + 18, f.half + 1, f.half + 8);
    },
    museum(f) {
      const s = f.at, d = -(f.half + 58);
      f.build((b) => museum(b), s, d, { rot: PI / 2 - 0.55, y: road(f, s) - 0.2 });
      f.build((b) => rider(b), s - 14, -(f.half + 14), { rot: 0.5, y: road(f, s) - 0.2 });
      f.reserve(s - 50, s + 50, -130, -(f.half + 6));
    },
    square(f) {
      // the Old Town Square: the clock tower close by, the twin spires across the open cobbles
      const s = f.at;
      f.build((b) => husMemorial(b, f.rnd), s + 80, f.half + 10, { face: 'road', y: road(f, s + 80) - 0.2 });
      f.build((b) => orloj(b), s + 14, -(f.half + 14), { rot: 0.75, y: road(f, s) - 0.2 });
      f.build((b) => tynChurch(b), s + 66, f.half + 44, { face: 'road', rot: -0.35, y: road(f, s) - 0.2 });
      for (let i = 0; i < 4; i++) f.build((b) => stall(b, [i % 2 ? '#a8282a' : '#2a5a3a', '#f4ecd8'], (q) => { for (let k = 0; k < 7; k++) q.mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.45, 7).rotateZ(PI / 2 + 0.2).translate(-0.9 + k * 0.3, 0.92, 0), 'paint#8a3a1a'); person(q, { z: -0.95, coat: '#f2efe8', hat: 'cap', hatColour: '#f2efe8' }); }), s + 22 + i * 7, f.half + 9, { face: 'road', y: road(f, s) - 0.16 });
      f.build((b) => {
        b.cyl(0, -0.3, 0, 0.22, 0.08, 13, 'bark#d8d0c0', { seg: 8 });
        leafCloud(b, f.rnd, 0, 12.2, 0, 1.8, 2.0, 1.8, 260, ['leaf#8ab038', 'leaf#a8c850'], 0.3);
        for (let i = 0; i < 44; i++) { const a = (i / 44) * TAU, c = ['fabric#d8141f', 'fabric#ffc800', 'fabric#1a8a3a', 'fabric#2a6ac8', 'fabric#f4efe0'][i % 5]; let prev = V(0, 11, 0); for (let k = 1; k <= 7; k++) { const u = k / 7, r = 0.4 + 2.6 * u * u + Math.sin(u * 5 + i) * 0.15, p = V(Math.cos(a) * r, 11 - u * (4.5 + (i % 4)), Math.sin(a) * r); b.blade(V(prev.x - 0.035, prev.y, prev.z), V(prev.x + 0.035, prev.y, prev.z), p, c); prev = p; } }
        for (let i = 0; i < 70; i++) { const a = f.rnd() * TAU, r = 0.6 + f.rnd() * 1.4; blob(b, Math.cos(a) * r, 10.8 + f.rnd() * 1.8, Math.sin(a) * r, 0.11, 0.15, 0.11, at(f.rnd, ['paint#d8141f', 'paint#ffc800', 'paint#2a6ac8', 'paint#ee5f96']), { small: true }); }
      }, s + 34, f.half + 13, { y: road(f, s) - 0.2 });
      crowd(f, s + 10, -(f.half + 13), 12, { spread: 14, depth: 5, look: -PI / 2 });
      crowd(f, s + 40, f.half + 14, 9, { spread: 30, depth: 4 });
      f.reserve(s - 4, s + 92, -(f.half + 24), f.half + 12);
      f.reserve(s + 45, s + 90, f.half + 10, f.half + 70);
    },
    horses(f) {
      // the carriage that waits on the square
      const s = f.at, d = f.half + 4.4;
      f.build((b) => {
        for (const x of [-0.55, 0.55]) { horse(b, f.rnd, { x, z: 1.7, still: true }); harness(b, x, 1.7, -x); }
        b.box(-0.85, 0.7, -2.3, 0.85, 1.25, 0.2, 'paint#1c1c22', { bottom: true });
        b.box(-0.8, 1.25, -2.3, 0.8, 1.9, -1.9, 'paint#7a1a22');
        for (const x of [-0.95, 0.95]) for (const [z, r] of [[-1.7, 0.62], [0.0, 0.45]]) { b.mesh(new THREE.TorusGeometry(r, 0.05, 6, 18).rotateY(PI / 2).translate(x, r, z), 'paint#c8a23a'); for (let k = 0; k < 4; k++) { const a = (k / 4) * PI; b.beam(V(x, r - Math.sin(a) * r, z - Math.cos(a) * r), V(x, r + Math.sin(a) * r, z + Math.cos(a) * r), 0.035, 'paint#c8a23a'); } }
        person(b, { y: 1.0, z: -0.15, pose: 'sit', coat: '#22222a', hat: 'brim', hatColour: '#111114' });
        for (const x of [-0.4, 0.4]) person(b, { x, y: 0.85, z: -1.4, pose: 'sit', coat: at(f.rnd, coats) });
        // the pole between the pair, and the reins back to the coachman's hands
        b.beam(V(0, 0.9, 0.2), V(0, 1.02, 2.3), 0.07, 'wood#2a1a10').beam(V(-0.55, 1.02, 2.3), V(0.55, 1.02, 2.3), 0.05, 'wood#2a1a10');
        for (const x of [-0.55, 0.55]) b.beam(V(x * 0.3, 1.72, 0.05), V(x, 1.5, 2.45), 0.014, 'fabric#241812').beam(V(x, 1.5, 2.45), V(x, 1.42, 3.0), 0.014, 'fabric#241812');
      }, s, d, { rot: f.heading(s), y: road(f, s) - 0.16 });
      f.reserve(s - 4, s + 5, f.half + 2, f.half + 7);
    },
    embankview(f) {
      // across the river: the roofs of the Lesser Town climbing to the castle and its cathedral
      // (the castle stands well ahead, where the driving seat sees it over the water all along the quay)
      const s = f.at + 80, hill = f.at + 640;
      f.build((b) => castle(b), hill, -300, { rot: PI / 2 - 0.5, y: road(f, hill) + 35 });
      [[215, 1.0], [227, 0.9], [240, 0.85], [254, 0.75], [269, 0.6]].forEach(([d, full], row) => {
        for (let q = -120 + (row % 2) * 4; q <= 720; q += 9.6) {
          const h = hash(q * 1.7 + row * 31);
          if (h > full) continue;
          f.put(`ecz_far${Math.floor(hash(q * 3.1 + row) * 4)}`, s + q, -(d + hash(q + row * 7) * 5), { rot: PI / 2 + (hash(q * 5 + row) - 0.5) * 0.5, y: f.groundY(s + q, -d) - 0.2, scale: 0.85 + hash(q * 9 + row) * 0.3 });
        }
      });
      // the green dome and tall bell tower of Saint Nicholas among the roofs
      f.build((b) => {
        const wall = 'plaster#efe4c8', copper = 'metal#5f9480';
        b.box(-9, -6, -9, 9, 16, 9, wall);
        b.cyl(0, 16, 0, 7.4, 7.4, 8, wall, { seg: 16 });
        for (let i = 0; i < 12; i++) b.at(0, 0, 0, (i / 12) * TAU, () => b.quad(V(-0.9, 17.5, 7.45), V(0.9, 17.5, 7.45), V(0.9, 22, 7.45), V(-0.9, 22, 7.45), { l: 'window', cell: i }));
        b.cyl(0, 24, 0, 8, 8, 0.8, 'stone#d8d0bc', { seg: 16 });
        b.dome(0, 24.8, 0, 7.8, copper, { h: 9, seg: 20, steps: 6 });
        b.cyl(0, 33.4, 0, 1.6, 1.4, 4, wall, { seg: 10 });
        b.lathe(0, 37.4, 0, [[2, 0], [0.9, 1.6], [1.0, 2.6], [0.05, 5]], copper, { seg: 10 });
        b.box(11, -6, -3.5, 18, 34, 3.5, wall);
        b.lathe(14.5, 34, 0, [[4.4, 0], [3.2, 2], [1.6, 3.4], [2.2, 5], [0.9, 7], [0.05, 11]], copper, { seg: 8, flat: true });
      }, s - 55, -247, { face: 'road', y: f.groundY(s - 55, -247) });
    },
    dancing(f) {
      // the two leaning towers of the riverside corner
      const s = f.at, d = f.half + 13;
      f.build((b) => {
        const conc = 'concrete#d8cfbc', glass = { l: 'glass', c: '#8ab0b8' };
        const tube = (x, r0, rm, r1, h, mat, lean, floors) => {
          const ring = (u) => { const r = u < 0.55 ? lerp(r0, rm, u / 0.55) : lerp(rm, r1, (u - 0.55) / 0.45), cx = x + lean * u * u; return Array.from({ length: 18 }, (_, i) => V(cx + Math.cos((i / 18) * TAU) * r, u * h, Math.sin((i / 18) * TAU) * r)); };
          for (let j = 0; j < floors; j++) { const a = ring(j / floors), m = ring((j + 0.25) / floors), e = ring((j + 1) / floors); for (let i = 0; i < 18; i++) { const n = (i + 1) % 18; b.quad(a[n], a[i], m[i], m[n], conc); b.quad(m[n], m[i], e[i], e[n], mat === 'glass' ? glass : i % 2 ? conc : { l: 'window', cell: (i + j) % 7 }); } }
        };
        tube(-3.6, 3.8, 2.4, 4.4, 24, 'glass', 1.4, 8);
        tube(3.4, 4.2, 4.0, 4.0, 26, 'stucco', -0.4, 9);
        for (let i = 0; i < 46; i++) { const a = f.rnd() * TAU, u = f.rnd() * PI; blob(b, 3 + Math.cos(a) * Math.sin(u) * 2.6, 28 + Math.cos(u) * 1.8, Math.sin(a) * Math.sin(u) * 2.6, 0.55, 0.1, 0.55, 'metal#8a8478', { small: true, rot: { ry: a, rz: u } }); }
        b.cyl(3, 26, 0, 0.3, 0.3, 2, 'metal#6a6a6a', { seg: 6 });
        for (const x of [-4.6, -2.4]) b.beam(V(x, 0, 3.4), V(-3.4, 6, 2.6), 0.4, conc);
      }, s, d, { face: 'road', y: road(f, s) - 0.2 });
      f.reserve(s - 10, s + 10, f.half + 4, d + 9);
    },
    paddle(f) {
      const boats = [[0, -40, '#f4f0e4'], [30, -70, '#a8282a'], [62, -34, '#2a5a8a'], [95, -96, '#f4f0e4']].map(([ds, d, c], i) => ({ m: f.build((b) => { rowboat(b, { hull: `paint${c}`, len: 3.6, beam: 1.5 }); for (const z of [-0.5, 0.5]) person(b, { z, y: -0.15, pose: 'sit', coat: at(f.rnd, coats) }); }, f.at + ds, d, { y: f.level - 0.05, rot: f.heading(f.at) + i }), i }));
      return { update: ({ t }) => boats.forEach(({ m, i }) => { m.position.y = f.level - 0.05 + Math.sin(t * 1.1 + i) * 0.035; m.rotation.y += Math.sin(t * 0.2 + i) * 0.0008; }) };
    },
    steamer(f) {
      const boat = f.build((b) => {
        const white = 'paint#f0ede4';
        b.hull(0, 0, 0, 26, 6.4, 1.6, white, { sheer: 0.5, rim: 'paint#a8282a', deck: 'wood#9a7a54', stern: 0.7 });
        b.box(-8, 1.6, -2.4, 6, 3.8, 2.4, white);
        for (let x = -7.5; x < 5.5; x += 1.4) for (const z of [-2.42, 2.42]) { const k = z > 0 ? 1 : -1; b.quad(V(x + (k < 0 ? 1 : 0), 2.2, z), V(x + (k < 0 ? 0 : 1), 2.2, z), V(x + (k < 0 ? 0 : 1), 3.3, z), V(x + (k < 0 ? 1 : 0), 3.3, z), { l: 'window', cell: 3 }); }
        b.box(-8.3, 3.8, -2.7, 6.3, 3.95, 2.7, white, { bottom: true });
        for (const z of [-2.6, 2.6]) b.railing(V(-8, 3.95, z), V(6, 3.95, z), 0.9, white, { gap: 1.2 });
        b.cyl(1, 3.95, 0, 0.55, 0.5, 3, 'paint#1c1c20', { seg: 12 });
        b.cyl(1, 5.9, 0, 0.57, 0.57, 0.5, 'paint#a8282a', { seg: 12, cap: false });
        for (const z of [-3.5, 3.5]) b.mesh(new THREE.CylinderGeometry(1.5, 1.5, 0.7, 16).rotateX(PI / 2).translate(0, 1.1, z), white);
        for (let i = 0; i < 10; i++) farPerson(b, { x: -7 + i * 1.2, y: 3.95, z: (i % 2 ? 1 : -1) * 1.9, coat: at(f.rnd, coats), ry: i % 2 ? 0 : PI });
        flagPole(b, -12, 0, 5, () => '#c8102e', { w: 1.6 });
      }, f.at + 30, -100, { y: f.level - 0.3, rot: f.heading(f.at) + PI / 2 });
      return { update: ({ t }) => { boat.position.y = f.level - 0.3 + Math.sin(t * 0.7) * 0.05; } };
    },
    charles(f) {
      // The city on every side of the water: quay walls, rows of houses and trees on both banks, the next
      // bridge downstream, and roofs again where the river bends away
      const dry = (s, d) => f.groundY(s, d) > f.level + 1;
      for (const [bank, face, out] of [[CZ_BR_A, PI, -1], [CZ_BR_B, 0, 1]]) for (const k of [-1, 1]) {
        // (on the left the near water belongs to the Charles Bridge and, this side, to the embankment river)
        const from = k > 0 ? 34 : out < 0 ? 222 : 118;
        for (let d = from; d < 400; d += 16) {
          const s = bank + out * 4;
          f.put('ecz_bankwall', s, k * (d + 8), { y: f.roadY(bank + out * 40) - 0.2, rot: f.heading(s) });
        }
        for (let row = 0; row < 2; row++) for (let d = from + 6 + row * 5; d < 404; d += 10.6) {
          const h = hash(d * 1.37 + row * 17 + bank + k), s = bank + out * (24 + row * 19 + h * 6), at = k * d;
          if (h < 0.08 || !dry(s, at)) continue;
          f.put(`ecz_far${Math.floor(hash(d * 3.1 + row + k) * 4)}`, s, at, { rot: face + (h - 0.5) * 0.3, y: f.groundY(s, at) - 0.2, scale: [1, 0.85 + hash(d + row * 5) * 0.4 + row * 0.12, 1] });
        }
        for (let d = from + 3; d < 396; d += 14) {
          const s = bank + out * (11 + hash(d * k + bank) * 3), at = k * d;
          if (hash(d * 5.3 + bank) > 0.35 && dry(s, at)) f.put('ecz_quaytree', s, at, { rot: d, y: f.groundY(s, at) - 0.3, scale: 0.8 + hash(d * 2.2) * 0.5 });
        }
      }
      for (const k of [-1, 1]) for (let row = 0; row < 3; row++) for (let q = CZ_BR_A - 60 + row * 5; q < CZ_BR_B + 60; q += 11) {
        const h = hash(q * 1.7 + row * 31 + k), d = k * (412 + row * 22 + h * 8);
        if (h > 0.12 && dry(q, d)) f.put(`ecz_dist${Math.floor(hash(q * 3.1 + row) * 4)}`, q, d, { rot: (-k * PI) / 2 + (h - 0.5) * 0.5, y: f.groundY(q, d) - 0.3, scale: [1, 0.85 + h * 0.4, 1] });
      }
      f.build((b) => riverBridge(b, CZ_BR_B - CZ_BR_A), (CZ_BR_A + CZ_BR_B) / 2, 268, { y: f.level, rot: f.heading((CZ_BR_A + CZ_BR_B) / 2) });
      // Charles Bridge runs beside our crossing, its towers on either bank
      const mid = (CZ_BR_A + CZ_BR_B) / 2, len = CZ_BR_B - CZ_BR_A - 24, d = -88;
      f.build((b) => charlesBridge(b, f.rnd, len), mid, d, { y: f.level + 0.1, rot: f.heading(mid) });
      for (const s of [CZ_BR_A + 2, CZ_BR_B - 2]) f.build((b) => gothicTower(b, { r: 4.6, h: 24, spire: 13, arch: true }), s, d, { y: f.level + 6.4, rot: f.heading(s) });
      f.reserve(CZ_BR_A - 20, CZ_BR_B + 20, -110, -66);
    },
    saints(f) {
      for (let i = 0; i < 6; i++) f.put('ecz_saint', f.at + i * 13, (i % 2 ? 1 : -1) * (f.half + 4.4), { face: 'road', y: road(f, f.at + i * 13) - 0.2 });
    },
    towergate(f) {
      // the gate tower the road passes under on the way into the Lesser Town
      const s = f.at, w = f.half + 2.6;
      f.build((b) => {
        gothicTower(b, { r: w / 0.62, h: 20, spire: 12, arch: true, stone: 'stone#90846c' });
      }, s, 0, { y: road(f, s) - 0.2, rot: f.heading(s) });
      f.reserve(s - 8, s + 8, -w / 0.62 - 1, w / 0.62 + 1);
    },
    castlenear(f) {
      const s = f.at + 190, d = -(f.half + 165);
      f.build((b) => castle(b), s, d, { rot: PI / 2 - 0.75, y: road(f, s) - 6 });
      f.reserve(s - 100, s + 100, -(f.half + 230), -(f.half + 100));
    },
    petrin(f) {
      // the little iron lookout tower on its wooded hill
      const s = f.at + 60, d = -330;
      f.build((b) => {
        const steel = 'metal#8a9096';
        const lv = [[11, 0], [6, 18], [3.6, 34], [2.4, 52]];
        for (let j = 0; j < 3; j++) {
          const [r0, y0] = lv[j], [r1, y1] = lv[j + 1];
          for (let k = 0; k < 8; k++) {
            const a0 = (k / 8) * TAU, a1 = ((k + 1) / 8) * TAU, P = (r, a, y) => V(Math.cos(a) * r, y, Math.sin(a) * r);
            b.beam(P(r0, a0, y0), P(r1, a0, y1), 0.45, steel);
            b.beam(P(r0, a0, y0), P(r1, a1, y1), 0.16, steel).beam(P(r0, a1, y0), P(r1, a0, y1), 0.16, steel);
            b.beam(P(r1, a0, y1), P(r1, a1, y1), 0.3, steel);
          }
        }
        for (const [r, y] of [[4.2, 34], [3.4, 52]]) { b.cyl(0, y, 0, r, r, 1.8, 'paint#c8ccc8', { seg: 8 }); b.cyl(0, y + 1.8, 0, r + 0.4, 0.4, 1.6, steel, { seg: 8 }); }
        b.beam(V(0, 54, 0), V(0, 62, 0), 0.25, steel);
      }, s, d, { y: f.groundY(s, d) - 1 });
    },
    lions(f) {
      // guard on the castle steps
      const s = f.at, d = f.half + 3.6;
      f.build((b) => {
        for (const x of [-2.2, 2.2]) { b.box(x - 0.6, 0, -0.6, x + 0.6, 2.2, 0.6, 'stone#c0b498'); blob(b, x, 2.65, 0, 0.35, 0.45, 0.55, 'stone#8a7e66'); blob(b, x, 3.2, 0.35, 0.34, 0.38, 0.34, 'stone#8a7e66'); }
        for (const x of [-1.1, 1.1]) {
          person(b, { x, coat: '#24406a', legs: '#1c2a48', hat: 'cap', hatColour: '#24406a', arms: 'down' });
          b.beam(V(x + 0.28, 0.6, 0.15), V(x + 0.24, 1.9, 0.05), 0.05, 'wood#4a2c18');
        }
      }, s, d, { face: 'road', y: road(f, s) - 0.18 });
      f.reserve(s - 4, s + 4, f.half + 1, f.half + 6);
    },
  };

  return {
    parts, populate, events,
    update({ t }) { fx.update(t); },
    backdrop(b) {
      b.skyline({ seed: 31, count: 130, height: [4, 10], width: [22, 46], colours: ['#c8a878', '#b86048', '#d8c098', '#a85038', '#c0b0a0'], haze: 0.42, near: 920, depth: 260, spread: 3.14, spires: 0 });
      b.range({ r0: 1300, r1: 1900, na: 700, nr: 14, height: (x, z, th, t) => b.crest(t, x, z) * b.sunGap(th, 0.4) * (20 + 50 * b.fbm(x / 420, z / 420, 3)) },
        { rock: '#3e5034', rock2: '#56644a', veg: '#32462c', vegLine: 300, vegAmt: 1, haze: 0.5, bump: 0.4 }, -10);
    },
  };
}

const CZ_GROUND = { land: ['paving', [0.6, 0.55, 0.5]], verge: ['paving', [0.66, 0.6, 0.54]], pave: ['paving', [0.72, 0.68, 0.62]], shore: ['rock', [0.66, 0.6, 0.52]] };

const PRAGUE = {
  id: 'cz-prague',
  country: 'Cộng hòa Séc', name: 'Praha trăm ngọn tháp', flag: '🇨🇿', continent: 'europe', leftHand: false,
  blurb: 'Phố lát đá mái ngói đỏ, đồng hồ thiên văn, cầu Karl bên sông Vltava và lâu đài trên đồi',
  kind: ['city', 'oldtown', 'river'],
  season: 'spring',
  road: { lanes: 2, laneWidth: 3.0, shoulder: 0.3, surface: 'cobble', bend: 0.3, height: czHeight, markings: { centre: 'dashed-white', edge: false } },
  water: { level: 0, color: '#3e4a40', mix: 0.6, waves: 0.25 },
  times: { day: 3, sunset: 4, dawn: 2, night: 2 },
  weather: { clear: 4, overcast: 3, rain: 1.5, storm: 0.2, snow: 0.6, fog: 1, drizzle: 1, mist: 1, spring: 2 },
  air: { tint: '#c8c2c4', mix: 0.12, near: 260, far: 1500 },
  traffic: {
    density: 0.3, mix: { hatch: 2.5, sedan: 2, wagon: 1.5, suv: 1, van: 0.6, moto: 0.4, bicycle: 0.5 },
    local: [{ id: 'tram', part: 'ecz_tram', kmh: 24, share: 0.7, lane: 'road', reason: 'Tàu điện đỏ kem là biểu tượng đường phố Praha' }],
  },
  people: { density: 0.3, dress: ['áo măng tô', 'áo len', 'khăn quàng', 'áo khoác da'], activities: ['du khách chụp ảnh', 'đi dạo', 'uống bia', 'chờ tàu điện', 'vẽ tranh'] },
  signs: { style: 'vienna', name: 'PRAHA', alt: 'Staré Město', board: { bg: '#a81e24', fg: '#ffffff' } },
  authentic: {
    tramstop: 'Trạm tàu điện, phương tiện chính của người Praha',
    cafe: 'Vườn bia ngoài trời, văn hóa bia Séc',
    puppets: 'Sạp rối dây (loutky), nghề thủ công truyền thống Séc',
    musicians: 'Nhạc công đường phố trên phố cổ và cầu',
    museum: 'Bảo tàng Quốc gia và tượng kỵ sĩ Thánh Václav ở đầu quảng trường Wenceslas',
    square: 'Quảng trường Phố Cổ với đồng hồ thiên văn Orloj và nhà thờ Týn hai tháp',
    horses: 'Xe ngựa chờ khách trên quảng trường Phố Cổ',
    embankview: 'Nhìn lâu đài Praha qua sông Vltava',
    dancing: 'Tòa nhà Khiêu vũ hiện đại bên bờ sông',
    paddle: 'Thuyền đạp và thuyền chèo trên sông Vltava',
    steamer: 'Tàu hơi nước du ngoạn sông Vltava',
    charles: 'Cầu Karl thế kỷ 14 với tháp cổng và hàng tượng thánh, chỉ dành cho người đi bộ',
    saints: 'Tượng thánh trên lan can cầu',
    towergate: 'Cổng tháp gothic dẫn vào khu Malá Strana',
    painters: 'Họa sĩ vẽ phong cảnh phố cổ',
    castlenear: 'Lâu đài Praha và nhà thờ chính tòa Thánh Vitus',
    petrin: 'Tháp ngắm cảnh trên đồi Petřín',
    lions: 'Lính gác cổng lâu đài đồng phục xanh',
    birds: 'Bồ câu và mòng biển trên sông Vltava',
    fireworks: 'Pháo hoa trên sông Vltava',
  },
  route: {
    length: 6200, limit: 50,
    zones: [{ from: 0, limit: 50 }, { from: 1550, limit: 30 }, { from: 2500, limit: 50 }, { from: 4700, limit: 30 }],
    blend: 70,
    segments: [
      { at: 0, id: 'vinohrady', name: 'Phố Vinohrady', pavement: 5.2, terrain: sides(cityFlat), ground: CZ_GROUND, plants: [{ kind: 'broad', every: 14, d: [7.4, 7.5], h: [6, 8], onPavement: true }] },
      { at: 700, id: 'vaclav', name: 'Quảng trường Wenceslas', people: { density: 0.95, dress: ['áo măng tô', 'áo len', 'khăn quàng', 'áo khoác da'], activities: ['du khách chụp ảnh', 'đi dạo', 'ngồi quán cà phê', 'uống bia'] }, pavement: 16, terrain: sides(cityFlat), ground: CZ_GROUND, plants: [{ kind: 'broad', every: 11, d: [13.5, 13.6], h: [7, 9], onPavement: true }] },
      { at: 1500, id: 'staromak', name: 'Quảng trường Phố Cổ', people: { density: 0.95, dress: ['áo măng tô', 'áo len', 'khăn quàng', 'du khách'], activities: ['du khách chụp ảnh', 'đi dạo', 'ngồi quán cà phê', 'uống bia', 'vẽ tranh'] }, pavement: 18, terrain: sides(cityFlat), ground: CZ_GROUND, plants: [] },
      { at: 2400, id: 'embank', name: 'Bờ sông Vltava', pavement: 5, terrain: sides(embankment, cityFlat), ground: { ...CZ_GROUND, at: (s, d) => (d < -224 ? ['meadow', [0.66, 0.96, 0.48]] : null) }, plants: [{ kind: 'broad', every: 12, d: [8.2, 8.4], side: 'left', h: [7, 9], onPavement: true }, { kind: 'broad', per100: 14, d: [214, 290], side: 'left', h: [9, 14] }] },
      { at: CZ_BR_A - 26, id: 'bridge', name: 'Qua sông Vltava', pavement: 3, terrain: sides(overRiver), ground: { ...CZ_GROUND, at: (s, d) => (Math.abs(d) > 462 ? ['meadow', [0.5, 0.82, 0.38]] : null) }, plants: [{ kind: 'broad', per100: 15, d: [468, 570], h: [13, 18] }] },
      { at: CZ_BR_B + 36, id: 'mala', name: 'Phố Malá Strana', pavement: 3.4, terrain: sides(cityFlat), ground: CZ_GROUND, plants: [] },
      { at: 5300, id: 'hrad', name: 'Đường lên lâu đài', pavement: 3, terrain: sides((s, a, ry) => ry - 0.2 - smooth(9, 60, a) * 22, hills({ amp: 4, from: 24, reach: 60, rise: 14 })), ground: { ...CZ_GROUND, land: ['meadow', [0.75, 1.05, 0.55]], verge: ['meadow', [0.85, 1.05, 0.6]] }, plants: [{ kind: 'broad', per100: 18, d: [36, 120], h: [7, 12] }, { kind: 'bush', per100: 8, d: [22, 50], h: [1, 2] }] },
    ],
    events: [
      { at: 130, span: 8, kind: 'tramstop', name: 'Trạm tàu điện' },
      { at: 340, span: 12, kind: 'cafe', name: 'Vườn bia', params: { side: -1 }, clear: [-15, -3] },
      { at: 570, span: 8, kind: 'puppets', name: 'Sạp rối dây', params: { side: 1 }, clear: [3, 13] },
      { at: 800, span: 10, kind: 'musicians', name: 'Ban nhạc đường phố', params: { side: 1 } },
      { at: 1080, span: 60, kind: 'museum', name: 'Bảo tàng Quốc gia', lead: 900, trail: 220, clear: [-130, -10] },
      { at: 1310, span: 8, kind: 'tramstop', name: 'Trạm Václavské' },
      { at: 1520, span: 12, kind: 'cafe', name: 'Quán bia phố cổ', params: { side: 1 } },
      { at: 1760, span: 90, kind: 'square', name: 'Đồng hồ thiên văn · nhà thờ Týn', lead: 900, trail: 250, clear: [9, 82] },
      { at: 2000, span: 10, kind: 'horses', name: 'Xe ngựa' },
      { at: 2180, span: 8, kind: 'puppets', name: 'Rối Praha', params: { side: -1 } },
      { at: 2380, span: 18, kind: 'painters', name: 'Góc họa sĩ' },
      { at: 2600, span: 160, kind: 'embankview', name: 'Lâu đài bên kia sông', lead: 1200, trail: 560 },
      { at: 2790, span: 20, kind: 'dancing', name: 'Tòa nhà Khiêu vũ', lead: 700, trail: 180, clear: [6, 26] },
      { at: 3060, span: 100, kind: 'paddle', name: 'Thuyền trên sông' },
      { at: 3300, span: 60, kind: 'steamer', name: 'Tàu hơi nước', lead: 900, trail: 250 },
      { at: 3560, kind: 'birds', name: 'Mòng biển Vltava', params: { d: -30, count: 30, height: 14, color: '#f0f0ec' } },
      { at: 3820, span: 8, kind: 'musicians', name: 'Nghệ sĩ bên sông', params: { side: 1 }, clear: [3, 10] },
      { at: 4060, span: 480, kind: 'charles', name: 'Cầu Karl', lead: 1100, trail: 300 },
      { at: 4300, span: 80, kind: 'saints', name: 'Hàng tượng thánh' },
      { at: 4520, kind: 'birds', name: 'Bồ câu trên cầu', params: { d: 8, count: 26, height: 8, color: '#8a8e98' } },
      { at: 4700, span: 10, kind: 'towergate', name: 'Cổng tháp Malá Strana', lead: 900, trail: 180, clear: [-9, 9] },
      { at: 4900, span: 8, kind: 'puppets', name: 'Hàng rối', params: { side: 1 }, clear: [3, 13] },
      { at: 5090, span: 12, kind: 'cafe', name: 'Hospoda', params: { side: -1 }, clear: [-15, -3] },
      { at: 5320, span: 10, kind: 'tramstop', name: 'Trạm lên lâu đài' },
      { at: 5530, span: 80, kind: 'castlenear', name: 'Lâu đài Praha', lead: 1100, trail: 300, clear: [-240, -90] },
      { at: 5700, kind: 'petrin', name: 'Tháp Petřín' },
      { at: 5880, span: 8, kind: 'lions', name: 'Lính gác lâu đài' },
      { at: 6050, span: 18, kind: 'painters', name: 'Vẽ Praha từ đồi cao' },
    ],
  },
  init: pragueInit,
};

export const PLACES = [LONDON, HIGHLANDS, TULIPS, NORWAY, SWISS, PRAGUE];
