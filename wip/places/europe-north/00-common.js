// Destination pack: northern and central Europe. London, Sognefjord, Lauterbrunnen, the Dutch
// bulb country, the Scottish Highlands, Moscow in winter and Hallstatt. Everything here is modelled
// in code from the real things (no brands, logos or copied designs).
import * as THREE from 'three';
import * as terrain from './terrain.js';

const { sides, flat, clamp01, smooth, lerp, fbm, hash, ridged } = terrain;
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
