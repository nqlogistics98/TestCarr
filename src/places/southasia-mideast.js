// DESTINATION PACK "southasia-mideast": Agra, Jaipur, the Kerala backwaters, the Annapurna road of Nepal,
// Cappadocia, Istanbul, Wadi Rum and Dubai. Everything here is original geometry (no photograph is copied).
import * as THREE from 'three';
import * as terrain from './terrain.js';
import { LAYERS } from './kit.js';
import { kitStone } from '../rock.js';
import { figure, hug, cloth as saddleCloth, strap, prewarm, adopt } from '../animals.js';

const { sides, flat, hills, mountains, lake, river, valley, terraces, dunes, coast, cliff, noise, fbm, ridged, smooth, lerp, clamp01, hash, rng } = terrain;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const TAU = Math.PI * 2, HALF_PI = Math.PI / 2;
const NAMES = Object.keys(LAYERS);
const CC = new Map();
const col = (c) => {
  if (c && c.isColor) return c;
  let o = CC.get(c);
  if (!o) CC.set(c, o = new THREE.Color(c || '#ffffff'));
  return o;
};
const spec = (m) => {
  if (typeof m !== 'string') return m;
  const i = m.indexOf('#');
  return i < 0 ? { l: m } : { l: m.slice(0, i), c: m.slice(i) };
};
const mix = (a, b, t) => col(a).clone().lerp(col(b), clamp01(t));
const shade = (c, k) => col(c).clone().multiplyScalar(k);
const pick = (r, list) => list[Math.floor(r() * list.length) % list.length];
const hex = (c) => `#${col(c).getHexString()}`;

/* ====================================================================================
   GEOMETRY PRIMITIVES: smooth-shaded, per-vertex colour, written straight into a Builder
   ==================================================================================== */
const _p = V(), _n = V();
function emit(b, P, N, C, UV, m, layer) {
  const [, rough, metal] = LAYERS[layer];
  const id = NAMES.indexOf(layer), mx = b.matrix, glow = m.glow ? col(m.glowColor || m.c) : null;
  for (let i = 0; i < 3; i++) {
    _p.copy(P[i]).applyMatrix4(mx);
    _n.copy(N[i]).transformDirection(mx);
    b.p.push(_p.x, _p.y, _p.z);
    b.n.push(_n.x, _n.y, _n.z);
    b.t.push(UV[i][0], UV[i][1]);
    b.c.push(C[i].r, C[i].g, C[i].b);
    if (glow) b.g.push(glow.r * m.glow, glow.g * m.glow, glow.b * m.glow); else b.g.push(0, 0, 0);
    b.s.push(id, m.rough ?? rough, m.metal ?? metal, m.tint ? 1 : 0);
  }
}

// pos(i, j) -> Vector3 with i across (0..nu) and j up (0..nv), seen from outside
function grid(b, nu, nv, pos, mat, { color, wrap = false, flip = false } = {}) {
  const m = spec(mat), layer = LAYERS[m.l] ? m.l : 'paint', scale = LAYERS[layer][0];
  const w = nu + 1, P = new Array(w * (nv + 1)), N = new Array(w * (nv + 1)), C = new Array(w * (nv + 1)), U = new Array(w * (nv + 1));
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) P[j * w + i] = pos(i, j);
  const du = V(), dv = V();
  for (let j = 0; j <= nv; j++) {
    for (let i = 0; i <= nu; i++) {
      const k = j * w + i;
      const il = wrap && i === 0 ? nu - 1 : Math.max(0, i - 1), ir = wrap && i === nu ? 1 : Math.min(nu, i + 1);
      du.subVectors(P[j * w + ir], P[j * w + il]);
      dv.subVectors(P[Math.min(nv, j + 1) * w + i], P[Math.max(0, j - 1) * w + i]);
      const n = new THREE.Vector3().crossVectors(du, dv);
      if (n.lengthSq() < 1e-12) n.set(0, j > nv / 2 ? 1 : -1, 0);
      n.normalize();
      if (flip) n.negate();
      N[k] = n;
      C[k] = color ? col(color(i, j, P[k], n)) : col(m.c);
    }
  }
  if (scale) {
    for (let j = 0; j <= nv; j++) {
      let u = 0;
      for (let i = 0; i <= nu; i++) { if (i) u += P[j * w + i].distanceTo(P[j * w + i - 1]); U[j * w + i] = [u / scale, 0]; }
    }
    for (let i = 0; i <= nu; i++) {
      let v = 0;
      for (let j = 0; j <= nv; j++) { if (j) v += P[j * w + i].distanceTo(P[(j - 1) * w + i]); U[j * w + i][1] = v / scale; }
    }
  } else for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) U[j * w + i] = [i / nu, j / nv];
  const tri = (a, c, d) => {
    if (P[a].distanceToSquared(P[c]) < 1e-9 || P[c].distanceToSquared(P[d]) < 1e-9 || P[a].distanceToSquared(P[d]) < 1e-9) return;
    emit(b, [P[a], P[c], P[d]], [N[a], N[c], N[d]], [C[a], C[c], C[d]], [U[a], U[c], U[d]], m, layer);
  };
  for (let j = 0; j < nv; j++) {
    for (let i = 0; i < nu; i++) {
      const a = j * w + i, c = a + 1, d = a + w, e = d + 1;
      if (flip) { tri(a, e, c); tri(a, d, e); } else { tri(a, c, e); tri(a, e, d); }
    }
  }
  return b;
}

// ellipsoid, optionally tilted (rot = [rx, ry, rz])
function ball(b, x, y, z, rx, ry, rz, mat, { seg = 9, rings = 6, rot, color } = {}) {
  const e = rot ? new THREE.Euler(...rot) : null;
  return grid(b, seg, rings, (i, j) => {
    const a = (i / seg) * TAU, l = (j / rings - 0.5) * Math.PI, c = Math.cos(l);
    const v = V(Math.sin(a) * c * rx, Math.sin(l) * ry, Math.cos(a) * c * rz);
    if (e) v.applyEuler(e);
    return v.set(v.x + x, v.y + y, v.z + z);
  }, mat, { wrap: true, color });
}

// surface of revolution from [radius, height] pairs with smooth per-vertex colour
function turned(b, x, y, z, profile, mat, { seg = 16, color, sx = 1, sz = 1 } = {}) {
  return grid(b, seg, profile.length - 1, (i, j) => {
    const a = (i / seg) * TAU, [r, h] = profile[j];
    return V(x + Math.sin(a) * r * sx, y + h, z + Math.cos(a) * r * sz);
  }, mat, { wrap: true, color });
}

// swept round tube through points with a radius at each: limbs, necks, trunks, branches, ropes
function tube(b, pts, radii, mat, { seg = 7, cap = true, color } = {}) {
  let P = pts, R = typeof radii === 'number' ? pts.map(() => radii) : radii;
  if (cap) {
    const t0 = V().subVectors(pts[1], pts[0]).normalize(), t1 = V().subVectors(pts[pts.length - 1], pts[pts.length - 2]).normalize();
    P = [pts[0].clone().addScaledVector(t0, -R[0] * 0.55), pts[0].clone().addScaledVector(t0, -R[0] * 0.3), ...pts,
      pts[pts.length - 1].clone().addScaledVector(t1, R[R.length - 1] * 0.3), pts[pts.length - 1].clone().addScaledVector(t1, R[R.length - 1] * 0.55)];
    R = [0.002, R[0] * 0.75, ...R, R[R.length - 1] * 0.75, 0.002];
  }
  const frames = [];
  let u = null;
  for (let j = 0; j < P.length; j++) {
    const t = V().subVectors(P[Math.min(P.length - 1, j + 1)], P[Math.max(0, j - 1)]).normalize();
    if (!u) u = Math.abs(t.y) > 0.9 ? V(1, 0, 0) : V(0, 1, 0);
    u = u.clone().addScaledVector(t, -u.dot(t)).normalize();
    frames.push([u, V().crossVectors(t, u)]);
  }
  return grid(b, seg, P.length - 1, (i, j) => {
    const a = (i / seg) * TAU, [p, q] = frames[j];
    return P[j].clone().addScaledVector(p, Math.cos(a) * R[j]).addScaledVector(q, Math.sin(a) * R[j]);
  }, mat, { wrap: true, color });
}

/* ---------- rock ---------- */
// colour banded by height, wobbled by noise: sedimentary layers
function bands(colors, height, wobble, seed = 1) {
  return (i, j, p, n) => {
    const h = p.y + wobble * fbm(p.x / 9 + seed, p.z / 9) + wobble * 0.4 * fbm(p.x / 2.3, p.z / 2.3 + seed);
    const u = h / height, k = Math.floor(u), f = u - k;
    const at = (q) => col(colors[Math.floor(hash(q * 7.13 + seed) * colors.length) % colors.length]);
    const c = at(k).clone().lerp(at(k + 1), smooth(0.7, 1, f));
    const grain = 0.9 + 0.2 * noise(p.x * 0.9 + p.y * 1.7, p.z * 0.9 - p.y * 0.6);
    return c.multiplyScalar(grain * (n && n.y > 0.7 ? 1.08 : 1));
  };
}

// a free-standing rock: profile(t) gives the radius factor at height fraction t (0 foot, 1 top)
function crag(b, { x = 0, y = 0, z = 0, r = 6, h = 14, sx = 1, sz = 1, profile = (t) => 1 - t * 0.3, rough = 0.18, fluting = 0, seed = 1,
  seg = 24, rings = 14, color, mat = 'rock', lean = 0 } = {}) {
  return grid(b, seg, rings, (i, j) => {
    const t = j / rings, a = (i / seg) * TAU, ca = Math.cos(a), sa = Math.sin(a);
    let k = profile(t);
    k *= 1 + rough * (fbm(ca * 2.2 + seed * 3.1, sa * 2.2 + t * h / 7) + 0.5 * fbm(ca * 6 + seed, sa * 6 + t * h / 2.5));
    if (fluting) k *= 1 - fluting * Math.pow(Math.abs(noise(ca * 7 + seed * 9, sa * 7 + t * 0.6) * 2 - 1), 0.6) * smooth(0.02, 0.12, t) * (1 - t * 0.4);
    const yy = t * h + (j === rings ? 0 : rough * 0.35 * r * fbm(ca * 3 + t * 5, sa * 3 + seed) * smooth(0, 0.2, t));
    return V(x + sa * r * k * sx + lean * t * t * h, y + yy, z + ca * r * k * sz);
  }, mat, { wrap: true, color });
}

// a cliff face in the x-y plane bulging towards +z, with strata ledges, vertical cracks and a top
function rockFace(b, { x0 = -8, x1 = 8, y = 0, h = 30, z = 0, depth = 2.6, back = 6, seed = 1, nu = 20, nv = 30, color, mat = 'rock',
  ledge = 6, crack = 1, lean = 0.12, top = true, carve } = {}) {
  const at = (u, v) => {
    const px = x0 + (x1 - x0) * u, py = y + h * v;
    const edge = Math.min(1, Math.min(u, 1 - u) * 6); // neighbours meet exactly
    let d = fbm(px / 9 + seed, py / 14) * depth * 1.3 + fbm(px / 2.6, py / 3 + seed) * depth * 0.45;
    d *= 0.3 + 0.7 * edge;
    const s = py / ledge + 0.5 * fbm(px / 13, seed), f = s - Math.floor(s);
    d += depth * 0.45 * (smooth(0, 0.16, f) * (1 - smooth(0.55, 1, f)) - 0.4);
    d -= crack * depth * 1.4 * Math.pow(Math.max(0, noise(px / 3.1 + seed * 5, py / 22) - 0.62) * 2.6, 2);
    d -= lean * (py - y);
    let p = V(px, py + 0.6 * fbm(px / 5, py / 5 + seed) * smooth(0, 0.1, v), z + d);
    if (carve) p = carve(p, u, v) || p;
    return p;
  };
  grid(b, nu, nv, (i, j) => at(i / nu, j / nv), mat, { color });
  if (top) {
    grid(b, nu, 3, (i, j) => {
      const e = at(i / nu, 1), t = j / 3;
      return V(e.x, e.y + Math.sin(t * Math.PI * 0.6) * 1.8 * noise(e.x / 4, seed) - t * t * 2.5, lerp(e.z, z - back, t));
    }, mat, { color });
  }
  return b;
}

/* ====================================================================================
   ARCHITECTURE: arches, jharokhas, pavilions, domes
   ==================================================================================== */
// the outline of an opening from its bottom-left corner over the head to its bottom-right
function archPts(cx, sill, w, spring, apex, type, n = 14) {
  const out = [[cx - w / 2, sill]];
  if (type === 'flat') { out.push([cx - w / 2, apex], [cx + w / 2, apex], [cx + w / 2, sill]); return out; }
  const half = [];
  for (let i = 0; i <= n / 2; i++) {
    const t = i / (n / 2);
    let x, y;
    if (type === 'round') { const a = Math.PI - t * HALF_PI; x = Math.cos(a) * (w / 2); y = spring + Math.sin(a) * (apex - spring); }
    else {
      // pointed (four-centred): a bold shoulder, then a nearly straight run to the point
      const c = [-w / 2, spring + (apex - spring) * 0.82];
      x = (1 - t) * (1 - t) * (-w / 2) + 2 * (1 - t) * t * c[0] * 0.92;
      y = (1 - t) * (1 - t) * spring + 2 * (1 - t) * t * c[1] + t * t * apex;
      if (type === 'cusped') {
        const bite = w * 0.075 * Math.abs(Math.sin(t * Math.PI * 4)) * (t < 0.98 ? 1 : 0);
        x += bite * 0.8; y -= bite * 0.8;
        x = Math.min(x, -0.001 * (1 - t));
      }
    }
    half.push([x, y]);
  }
  for (const [x, y] of half) out.push([cx + x, y]);
  for (let i = half.length - 2; i >= 0; i--) out.push([cx - half[i][0], half[i][1]]);
  out.push([cx + w / 2, sill]);
  return out;
}

// How deep a recess may go before it sinks behind the solid block it is cut into (and would vanish
// behind that block's plaster): the builder records every box drawn so far.
function recess(b, x, y, z, depth) {
  let d = depth;
  if (!b.solids) return d;
  const at = V(x, y, z - depth).applyMatrix4(b.matrix), out = V(0, 0, 1).transformDirection(b.matrix);
  for (const r of b.solids) {
    const q = at.clone().applyMatrix4(r.inv).toArray();
    if (q.some((v, k) => v <= r.lo[k] + 1e-4 || v >= r.hi[k] - 1e-4)) continue;
    const dir = out.clone().transformDirection(r.inv).toArray();
    const axis = [0, 1, 2].reduce((a, k) => (Math.abs(dir[k]) > Math.abs(dir[a]) ? k : a), 0);
    if (axis === 1 || Math.abs(dir[axis]) < 0.99) continue;
    const gap = dir[axis] > 0 ? r.hi[axis] - q[axis] : q[axis] - r.lo[axis];
    d = Math.min(d, depth - gap - 0.02);
  }
  return d;
}
// One bay of wall (x0..x1, y0..y1) with an arched opening set back into it.
function archBay(b, o) {
  const { x0, x1, y0, y1, z = 0, type = 'pointed', wall = 'plaster', fill = 'window', reveal = wall, trim, trimW = 0.12, seg = 14 } = o;
  const cx = o.cx ?? (x0 + x1) / 2, w = o.w ?? (x1 - x0) * 0.66, sill = o.sill ?? y0 + 0.15;
  const apex = o.apex ?? Math.min(y1 - 0.2, sill + (y1 - y0) * 0.85), spring = o.spring ?? apex - w * (type === 'round' ? 0.5 : 0.46);
  const pts = archPts(cx, sill, w, spring, apex, type, seg);
  const depth = fill === 'none' ? o.depth ?? 0.3 : recess(b, cx, (sill + spring) / 2, z, o.depth ?? 0.3);
  const q = (a, b2, c, d, m = wall) => b.quad(V(a, b2, z), V(c, b2, z), V(c, d, z), V(a, d, z), m);
  if (cx - w / 2 - x0 > 0.01) q(x0, y0, cx - w / 2, y1);
  if (x1 - cx - w / 2 > 0.01) q(cx + w / 2, y0, x1, y1);
  if (sill - y0 > 0.01) q(cx - w / 2, y0, cx + w / 2, sill);
  for (let i = 1; i < pts.length - 2; i++) {
    const [ax, ay] = pts[i], [bx, by] = pts[i + 1];
    if (bx - ax > 0.004) b.quad(V(ax, ay, z), V(bx, by, z), V(bx, y1, z), V(ax, y1, z), wall);
  }
  const loop = [...pts, pts[0]];
  for (let i = 0; i < loop.length - 1; i++) {
    const [ax, ay] = loop[i], [bx, by] = loop[i + 1];
    b.quad(V(ax, ay, z), V(ax, ay, z - depth), V(bx, by, z - depth), V(bx, by, z), reveal);
  }
  if (fill !== 'none') {
    const m = spec(fill), fitted = LAYERS[m.l]?.[0] === 0;
    const mm = fitted ? { ...m, cell: (++b.cells % 400) + 1 } : m;
    const uv = (x, y) => (fitted ? [(x - cx + w / 2) / w, (y - sill) / (apex - sill)] : [x / 2, y / 2]);
    const c = [cx, sill + (spring - sill) * 0.6];
    for (let i = 0; i < loop.length - 1; i++) {
      const [ax, ay] = loop[i], [bx, by] = loop[i + 1];
      b.tri(V(c[0], c[1], z - depth), V(bx, by, z - depth), V(ax, ay, z - depth), mm, [uv(c[0], c[1]), uv(bx, by), uv(ax, ay)]);
    }
  }
  if (trim) {
    const off = pts.map(([px, py], i) => {
      const [ax, ay] = pts[Math.max(0, i - 1)], [bx, by] = pts[Math.min(pts.length - 1, i + 1)];
      let nx = -(by - ay), ny = bx - ax; const l = Math.hypot(nx, ny) || 1;
      return [px + (nx / l) * trimW, py + (ny / l) * trimW];
    });
    for (let i = 0; i < pts.length - 1; i++) {
      b.quad(V(pts[i + 1][0], pts[i + 1][1], z + 0.025), V(off[i + 1][0], off[i + 1][1], z + 0.025), V(off[i][0], off[i][1], z + 0.025), V(pts[i][0], pts[i][1], z + 0.025), trim);
    }
  }
  return b;
}

// Bulbous Mughal / Rajput dome with lotus collar and finial. R = drum radius, H = dome height.
function onion(b, x, y, z, R, H, mat, { seg = 18, finial = 'metal#d8b45a', lotus = true, color } = {}) {
  turned(b, x, y, z, [[R * 0.97, 0], [R * 1.08, H * 0.13], [R * 1.11, H * 0.27], [R * 1.06, H * 0.42], [R * 0.92, H * 0.56], [R * 0.68, H * 0.7], [R * 0.42, H * 0.81], [R * 0.22, H * 0.9], [R * 0.09, H * 0.96], [0.01, H]], mat, { seg, color });
  if (lotus) for (let i = 0; i < seg; i++) {
    const a = (i / seg) * TAU, c = ((i + 1) / seg) * TAU, m = (a + c) / 2;
    b.blade(V(x + Math.sin(a) * R * 0.34, y + H * 0.855, z + Math.cos(a) * R * 0.34), V(x + Math.sin(c) * R * 0.34, y + H * 0.855, z + Math.cos(c) * R * 0.34), V(x + Math.sin(m) * R * 0.52, y + H * 0.76, z + Math.cos(m) * R * 0.52), mat);
  }
  if (finial) {
    turned(b, x, y + H * 0.93, z, [[R * 0.13, 0], [R * 0.19, H * 0.05], [R * 0.08, H * 0.1], [R * 0.05, H * 0.13], [R * 0.13, H * 0.17], [R * 0.04, H * 0.22], [R * 0.09, H * 0.25], [R * 0.02, H * 0.29], [R * 0.015, H * 0.4], [0.005, H * 0.42]], finial, { seg: 8 });
  }
  return b;
}

// Open pavilion on slim columns with a sloped eave and a dome: the chhatri of Rajasthan and Mughal India.
function chhatri(b, x, y, z, { r = 1.2, h = 2.2, cols = 8, stone = 'stone', domeMat = stone, finial = 'metal#d8b45a', seg = 16, eave = true, base = 0.25 } = {}) {
  turned(b, x, y, z, [[r * 1.18, 0], [r * 1.18, base], [0.01, base]], stone, { seg: cols });
  for (let i = 0; i < cols; i++) {
    const a = (i / cols) * TAU + Math.PI / cols, px = x + Math.sin(a) * r * 0.92, pz = z + Math.cos(a) * r * 0.92;
    turned(b, px, y + base, pz, [[r * 0.1, 0], [r * 0.085, h * 0.12], [r * 0.062, h * 0.2], [r * 0.055, h * 0.8], [r * 0.1, h * 0.9], [r * 0.12, h]], stone, { seg: 6 });
    const c = a + TAU / cols, qx = x + Math.sin(c) * r * 0.92, qz = z + Math.cos(c) * r * 0.92;
    for (let k = 0; k < 6; k++) {
      const P = (t) => V(lerp(px, qx, t), y + base + h * (0.78 + 0.22 * Math.sin(Math.PI * t)), lerp(pz, qz, t));
      b.quad(P(k / 6), P((k + 1) / 6), V(lerp(px, qx, (k + 1) / 6), y + base + h * 1.08, lerp(pz, qz, (k + 1) / 6)), V(lerp(px, qx, k / 6), y + base + h * 1.08, lerp(pz, qz, k / 6)), stone, { double: true });
    }
  }
  const top = y + base + h * 1.08;
  if (eave) turned(b, x, top - h * 0.06, z, [[r * 1.02, h * 0.1], [r * 1.5, 0], [r * 1.5, h * 0.05], [r * 1.02, h * 0.17], [r * 0.98, h * 0.3], [0.01, h * 0.32]], stone, { seg });
  onion(b, x, top + h * 0.24, z, r * 0.82, r * 1.25, domeMat, { seg, finial: finial && finial, lotus: true });
  return b;
}

// A projecting bay window on corbels with its own little roof.
function jharokha(b, x, y, z, { w = 1.5, h = 1.9, out = 0.55, wall = 'plaster', trim = 'paint#f1e6d2', fill = 'lattice#9a6a48', roof = 'dome', roofMat = wall } = {}) {
  const hw = w / 2, inner = hw * 0.62;
  // corbels
  for (const sx of [-0.8, 0, 0.8]) {
    b.box(x + sx * hw * 0.85 - 0.07, y - 0.34, z, x + sx * hw * 0.85 + 0.07, y - 0.08, z + out * 0.45, wall, { bottom: true });
    b.box(x + sx * hw * 0.85 - 0.08, y - 0.2, z, x + sx * hw * 0.85 + 0.08, y - 0.08, z + out * 0.8, wall, { bottom: true });
  }
  b.box(x - hw - 0.08, y - 0.1, z, x + hw + 0.08, y + 0.04, z + out + 0.08, trim, { bottom: true });
  // front face with a cusped window and two canted sides
  archBay(b, { x0: x - inner, x1: x + inner, y0: y + 0.04, y1: y + h, z: z + out, type: 'cusped', w: inner * 1.5, sill: y + h * 0.22, apex: y + h * 0.86, depth: 0.1, wall, fill, trim, trimW: 0.05, seg: 12 });
  for (const s of [-1, 1]) {
    const a = V(x + s * hw, y + 0.04, z), c = V(x + s * inner, y + 0.04, z + out), up = V(0, h - 0.04, 0);
    const p = s < 0 ? [a, c] : [c, a];
    b.quad(p[0], p[1], p[1].clone().add(up), p[0].clone().add(up), wall);
    const m = a.clone().lerp(c, 0.5), t = c.clone().sub(a).normalize().multiplyScalar(0.2), nrm = V(-t.z, 0, t.x).normalize().multiplyScalar(s < 0 ? -0.02 : 0.02);
    if (nrm.z < 0) nrm.negate();
    const wq = (k, yy) => m.clone().addScaledVector(t, s < 0 ? k : -k).add(nrm).setY(yy);
    b.quad(wq(-1, y + h * 0.3), wq(1, y + h * 0.3), wq(1, y + h * 0.74), wq(-1, y + h * 0.74), fill);
  }
  // eave and roof
  const e = y + h;
  b.quad(V(x - hw - 0.2, e - 0.1, z + 0.02), V(x - inner - 0.1, e - 0.16, z + out + 0.25), V(x - inner - 0.1, e + 0.02, z + out + 0.02), V(x - hw - 0.02, e + 0.06, z + 0.02), trim, { double: true });
  b.quad(V(x - inner - 0.1, e - 0.16, z + out + 0.25), V(x + inner + 0.1, e - 0.16, z + out + 0.25), V(x + inner + 0.1, e + 0.02, z + out + 0.02), V(x - inner - 0.1, e + 0.02, z + out + 0.02), trim, { double: true });
  b.quad(V(x + inner + 0.1, e - 0.16, z + out + 0.25), V(x + hw + 0.2, e - 0.1, z + 0.02), V(x + hw + 0.02, e + 0.06, z + 0.02), V(x + inner + 0.1, e + 0.02, z + out + 0.02), trim, { double: true });
  if (roof === 'dome') {
    turned(b, x, e, z + out * 0.35, [[hw * 0.86, 0], [hw * 0.8, h * 0.12], [hw * 0.62, h * 0.24], [hw * 0.35, h * 0.33], [hw * 0.1, h * 0.38], [0.02, h * 0.4]], roofMat, { seg: 10, sz: 0.75 });
    b.beam(V(x, e + h * 0.38, z + out * 0.35), V(x, e + h * 0.55, z + out * 0.35), 0.04, 'metal#d8b45a');
  } else if (roof === 'bangla') {
    // the curved "Bengal" roof with drooping eaves
    grid(b, 8, 3, (i, j) => {
      const u = i / 8 * 2 - 1, v = j / 3;
      return V(x + u * (hw + 0.15) * (1 - v * 0.2), e + h * 0.3 * Math.sin(v * HALF_PI) + h * 0.1 * (1 - u * u), z + lerp(out + 0.15, 0, v));
    }, roofMat);
  }
  return b;
}

// Parapet with small merlons or a plain coping.
function parapet(b, x0, x1, y, z, { mat = 'plaster', trim = 'paint#f1e6d2', h = 0.8, merlon = 'round', step = 0.55 } = {}) {
  b.box(x0, y, z - 0.22, x1, y + h * 0.6, z, mat);
  b.box(x0, y + h * 0.6, z - 0.26, x1, y + h * 0.68, z + 0.06, trim);
  if (!merlon) return b;
  const n = Math.max(1, Math.round((x1 - x0) / step));
  for (let i = 0; i < n; i++) {
    const cx = x0 + ((i + 0.5) * (x1 - x0)) / n, hw = step * 0.28;
    if (merlon === 'square') b.box(cx - hw, y + h * 0.68, z - 0.2, cx + hw, y + h * 1.05, z - 0.02, mat);
    else {
      const P = (px, py) => V(cx + px, y + h * 0.68 + py, z - 0.05);
      b.quad(P(-hw, 0), P(hw, 0), P(hw, h * 0.2), P(-hw, h * 0.2), mat, { double: true });
      b.tri(P(-hw, h * 0.2), P(hw, h * 0.2), P(0, h * 0.45), mat);
    }
  }
  return b;
}

/* ====================================================================================
   PEOPLE: proportioned figures with real garments. Front = +z.
   ==================================================================================== */
const SKIN = { south: ['#a86f4a', '#8f5a3a', '#b9805a', '#7d4c30'], nepal: ['#b07c56', '#c08d66', '#9a684a'], arab: ['#b7835c', '#a0704c', '#c89770'], turk: ['#c9946e', '#d3a27c', '#b98560'], west: ['#d8ac8c', '#c99a7c', '#e0b898'] };
const limb = (b, pts, radii, mat) => tube(b, pts, radii, mat, { seg: 7 });
// a trunk of elliptic sections [point, half width, half depth]: hips, waist, ribs and shoulders
const trunk = (b, rings, mat, seg = 12) => grid(b, seg, rings.length - 1, (i, j) => {
  const a = (i / seg) * TAU, [p, rx, rz] = rings[j];
  return V(p.x + Math.sin(a) * rx, p.y, p.z + Math.cos(a) * rz);
}, mat, { wrap: true });

function person(b, o = {}) {
  const { x = 0, y = 0, z = 0, ry = 0, h = 1.68, pose = 'stand', outfit = 'shirt', top = '#3b6ea5', bottom = '#3d3a44', skin = '#a86f4a', head = 'hair', headColor = '#1a1410', load, shawl, seed = 1, phase = 0.5, s = h / 1.7 } = o;
  const r = rng(seed * 13.7 + 3);
  b.at(x, y, z, ry, () => {
    const sit = pose === 'sit' || pose === 'ground', walk = pose === 'walk', bend = pose === 'bend';
    const hipY = (pose === 'ground' ? 0.2 : pose === 'sit' ? 0.5 : 0.9) * s;
    const lean = bend ? 0.75 : 0.04;
    const chest = V(0, hipY + 0.52 * s * Math.cos(lean), 0.52 * s * Math.sin(lean));
    const neck = V(0, hipY + 0.62 * s * Math.cos(lean), 0.6 * s * Math.sin(lean));
    const headP = V(0, neck.y + 0.15 * s, neck.z + (bend ? 0.08 : 0.02) * s);
    const sk = `paint${skin}`, cloth = `fabric${top}`, legs = `fabric${bottom}`;
    const long = outfit === 'sari' || outfit === 'lehenga' || outfit === 'abaya' || outfit === 'kandura' || outfit === 'thobe' || outfit === 'monk' || outfit === 'dhoti';
    const woman = o.woman ?? (outfit === 'sari' || outfit === 'lehenga' || outfit === 'abaya' || head === 'odhni' || head === 'hijab' || !!o.bun);
    // the arm goes bare below a short sleeve where the heat asks for it
    const bare = outfit === 'sari' || outfit === 'lehenga' || outfit === 'dhoti' || outfit === 'shirt';
    // legs
    for (const side of [-1, 1]) {
      const hip = V(side * 0.09 * s, hipY, 0);
      let knee, foot;
      if (pose === 'sit') { knee = V(side * 0.12 * s, hipY + 0.02, 0.42 * s); foot = V(side * 0.12 * s, 0.07, 0.46 * s); }
      else if (pose === 'ground') { knee = V(side * 0.34 * s, 0.14, 0.24 * s); foot = V(-side * 0.08 * s, 0.09, 0.34 * s); }
      else {
        const stride = walk ? side * (phase > 0.5 ? 1 : -1) * 0.3 * s : side * 0.02;
        knee = V(side * 0.1 * s, hipY * 0.52, stride * 0.55 + 0.02); foot = V(side * 0.1 * s, 0.07 * s, stride - (walk && stride < 0 ? 0.05 : 0));
      }
      const thick = outfit === 'salwar' ? 1.55 : 1;
      if (outfit === 'dhoti' && !sit) {
        // the thigh is wrapped, the shin below the hem is bare and so are the feet
        limb(b, [hip, knee], [0.085 * s, 0.064 * s], legs);
        limb(b, [knee, knee.clone().lerp(foot, 0.35), foot], [0.052 * s, 0.05 * s, 0.03 * s], sk);
      } else limb(b, [hip, knee, foot], [0.085 * s * thick, 0.062 * s * thick, 0.042 * s], long ? (outfit === 'dhoti' ? legs : cloth) : legs);
      // foot: a rounded sole, with its heel and toes
      const shoe = o.shoe || (outfit === 'dhoti' ? sk : 'paint#2a211c');
      ball(b, foot.x, foot.y - 0.035 * s, foot.z + 0.045 * s, 0.048 * s, 0.036 * s, 0.115 * s, shoe, { seg: 8, rings: 4 });
    }
    // long garments
    if (long && !sit && !bend) {
      const flare = outfit === 'lehenga' ? 0.46 : outfit === 'dhoti' ? 0.2 : outfit === 'sari' ? 0.25 : 0.27;
      const floor = outfit === 'dhoti' ? 0.38 : 0.08, skirt = outfit === 'sari' || outfit === 'lehenga' || outfit === 'dhoti' ? bottom : top;
      turned(b, 0, floor * s, walk ? 0.02 : 0, [[flare * s, 0], [flare * 0.82 * s, (hipY - floor * s) * 0.4], [0.17 * s, (hipY - floor * s) * 0.85], [0.15 * s, hipY - floor * s + 0.1 * s]], `fabric${skirt}`, {
        seg: 12, sz: 0.72,
        color: (i, j) => (j === 0 && o.border ? col(o.border) : col(skirt).clone().multiplyScalar(i % 2 ? 1 : 0.86)),
      });
    } else if (long && sit) {
      ball(b, 0, hipY - 0.02, 0.17 * s, 0.3 * s, 0.13 * s, 0.3 * s, `fabric${outfit === 'sari' || outfit === 'lehenga' || outfit === 'dhoti' ? bottom : top}`, { seg: 10, rings: 5 });
    }
    // torso
    const waist = V(0, hipY + (chest.y - hipY) * 0.45, chest.z * 0.42), yoke = chest.clone().lerp(neck, 0.45);
    trunk(b, [[V(0, hipY - 0.06 * s, 0), 0.13 * s, 0.09 * s], [V(0, hipY + 0.04 * s, 0), (woman ? 0.17 : 0.148) * s, 0.108 * s],
      [waist, (woman ? 0.11 : 0.13) * s, 0.088 * s], [chest, (woman ? 0.148 : 0.17) * s, 0.112 * s], [yoke, (woman ? 0.165 : 0.188) * s, 0.09 * s], [neck, 0.06 * s, 0.055 * s]], cloth);
    if (outfit === 'dhoti') trunk(b, [[V(0, hipY - 0.07 * s, 0), 0.146 * s, 0.108 * s], [V(0, hipY + 0.07 * s, 0.005), 0.153 * s, 0.112 * s], [V(0, hipY + 0.1 * s, 0.005), 0.132 * s, 0.096 * s]], legs);
    if (outfit === 'dhoti' && o.kasavu !== false) b.box(-0.02, hipY - 0.45 * s, 0.14 * s, 0.02, hipY + 0.05 * s, 0.165 * s, 'fabric#c8a038'); // the gold border of the fold
    // a shirt has its collar points and button placket
    if ((outfit === 'shirt' || outfit === 'dhoti' || outfit === 'kurta') && !woman && !bend) {
      const shaded = `fabric${hex(shade(top, 0.78))}`;
      b.beam(V(0, neck.y - 0.02 * s, neck.z + 0.062 * s), V(0, waist.y - 0.04 * s, waist.z + 0.094 * s), 0.011 * s, shaded);
      for (const k of [-1, 1]) b.tri(V(k * 0.008, neck.y - 0.005, neck.z + 0.062 * s), V(k * 0.06 * s, neck.y - 0.01 * s, neck.z + 0.05 * s), V(k * 0.026 * s, neck.y - 0.055 * s, neck.z + 0.083 * s), shaded);
    }
    if (outfit === 'kurta') turned(b, 0, hipY - 0.34 * s, 0, [[0.19 * s, 0], [0.16 * s, 0.25 * s], [0.14 * s, 0.4 * s]], cloth, { seg: 10, sz: 0.65 });
    // shoulders and arms
    for (const side of [-1, 1]) {
      const sh = V(side * 0.2 * s, chest.y + 0.04 * s, chest.z);
      let elbow, hand;
      if (load === 'pot' && side > 0) { elbow = V(side * 0.34 * s, chest.y + 0.12 * s, chest.z); hand = V(side * 0.16 * s, headP.y + 0.2 * s, headP.z); }
      else if (load === 'tray' || o.hold) { elbow = V(side * 0.24 * s, chest.y - 0.24 * s, chest.z + 0.05); hand = V(side * 0.14 * s, chest.y - 0.22 * s, chest.z + 0.3 * s); }
      else if (pose === 'sit') { elbow = V(side * 0.25 * s, chest.y - 0.26 * s, chest.z + 0.06); hand = V(side * 0.14 * s, hipY + 0.14 * s, 0.26 * s); }
      else if (pose === 'ground') { elbow = V(side * 0.27 * s, chest.y - 0.25 * s, 0.05); hand = V(side * 0.18 * s, hipY + 0.08, 0.3 * s); }
      else if (bend) { elbow = V(side * 0.21 * s, chest.y - 0.24 * s, chest.z + 0.1); hand = V(side * 0.12 * s, chest.y - 0.52 * s, chest.z + 0.18); }
      else {
        const swing = walk ? -side * (phase > 0.5 ? 1 : -1) * 0.18 * s : 0.02;
        elbow = V(side * 0.228 * s, chest.y - 0.27 * s, chest.z + swing * 0.5); hand = V(side * 0.222 * s, chest.y - 0.53 * s, chest.z + swing + 0.035);
      }
      ball(b, side * 0.18 * s, sh.y - 0.015 * s, sh.z, 0.068 * s, 0.062 * s, 0.058 * s, cloth, { seg: 8, rings: 5 });
      if (bare) {
        const cuff = sh.clone().lerp(elbow, 0.62);
        limb(b, [sh, cuff], [0.056 * s, 0.046 * s], cloth);
        limb(b, [cuff, elbow], [0.036 * s, 0.033 * s], sk);
        limb(b, [elbow, elbow.clone().lerp(hand, 0.35), hand], [0.033 * s, 0.034 * s, 0.02 * s], sk);
      } else {
        limb(b, [sh, elbow], [0.062 * s, 0.045 * s], cloth);
        limb(b, [elbow, hand], [0.042 * s, 0.028 * s], cloth);
      }
      // palm, fingers together, and the thumb beside them
      ball(b, hand.x, hand.y - 0.028 * s, hand.z, 0.02 * s, 0.052 * s, 0.033 * s, sk, { seg: 6, rings: 5 });
      limb(b, [V(hand.x - side * 0.012, hand.y - 0.012 * s, hand.z + 0.022 * s), V(hand.x - side * 0.02, hand.y - 0.055 * s, hand.z + 0.042 * s)], [0.011 * s, 0.008 * s], sk);
      if (load === 'tray' && side > 0) b.cyl(0, chest.y - 0.22 * s, chest.z + 0.34 * s, 0.24, 0.24, 0.03, 'metal#b9a070', { seg: 12 });
    }
    // drapes
    if (outfit === 'sari' || shawl) {
      // from the right hip across the breast, over the left shoulder, and down the back in soft pleats
      const tone = col(shawl || bottom), folds = [1, 0.8, 1.08, 0.84, 1];
      const P = [V(0.13 * s, hipY + 0.02, 0.105 * s), V(0.03 * s, waist.y + 0.04 * s, waist.z + 0.098 * s), V(-0.07 * s, chest.y + 0.01 * s, chest.z + 0.122 * s), V(-0.125 * s, yoke.y + 0.055 * s, yoke.z + 0.03 * s), V(-0.125 * s, yoke.y + 0.05 * s, yoke.z - 0.075 * s), V(-0.11 * s, chest.y - 0.05 * s, chest.z - 0.128 * s), V(-0.085 * s, waist.y, waist.z - 0.12 * s), V(-0.075 * s, hipY - 0.16 * s, -0.175 * s)];
      const wide = [0.075, 0.1, 0.085, 0.055, 0.055, 0.075, 0.09, 0.11];
      for (let i = 0; i < P.length - 1; i++) {
        for (let k = 0; k < 5; k++) {
          // (each pleat stands a little proud of or behind its neighbour)
          const at = (q, u) => V(P[q].x + (u - 0.5) * wide[q] * 2 * s, P[q].y + (u - 0.5) * 0.04 * s, P[q].z + (k % 2 ? 0.007 : -0.002) * (P[q].z < chest.z * 0.5 ? -1 : 1));
          b.quad(at(i, k / 5), at(i, (k + 1) / 5), at(i + 1, (k + 1) / 5), at(i + 1, k / 5), `fabric${hex(tone.clone().multiplyScalar(folds[k]))}`, { double: true });
        }
        if (o.border) for (const u of [0, 1]) b.beam(V(P[i].x + (u - 0.5) * wide[i] * 2 * s, P[i].y + (u - 0.5) * 0.04 * s, P[i].z), V(P[i + 1].x + (u - 0.5) * wide[i + 1] * 2 * s, P[i + 1].y + (u - 0.5) * 0.04 * s, P[i + 1].z), 0.012, `fabric${o.border}`);
      }
    }
    // neck, head: skull, jaw and chin, nose, lips, eyes under their brows, ears
    limb(b, [neck, V(0, headP.y - 0.06 * s, headP.z - 0.008)], [0.048 * s, 0.043 * s], sk);
    ball(b, headP.x, headP.y + 0.008 * s, headP.z, 0.084 * s, 0.108 * s, 0.096 * s, sk, { seg: 12, rings: 9 });
    ball(b, 0, headP.y - 0.05 * s, headP.z + 0.024 * s, 0.062 * s, 0.052 * s, 0.068 * s, sk, { seg: 10, rings: 6 });
    ball(b, 0, headP.y - 0.008 * s, headP.z + 0.096 * s, 0.012 * s, 0.03 * s, 0.018 * s, sk, { seg: 6, rings: 4 });
    ball(b, 0, headP.y - 0.048 * s, headP.z + 0.088 * s, 0.024 * s, 0.0065 * s, 0.008 * s, `paint${hex(shade(skin, 0.62))}`, { seg: 6, rings: 3 });
    for (const side of [-1, 1]) {
      const ex = side * 0.031 * s, ey = headP.y + 0.012 * s, ez = headP.z + 0.09 * s;
      ball(b, ex, ey, ez, 0.012 * s, 0.0065 * s, 0.005 * s, 'paint#d8ccc0', { seg: 6, rings: 3 });
      ball(b, ex, ey, ez + 0.004 * s, 0.0055 * s, 0.0058 * s, 0.003 * s, 'paint#1b1210', { seg: 5, rings: 3 });
      b.beam(V(side * 0.013 * s, ey + 0.017 * s, ez + 0.006 * s), V(side * 0.052 * s, ey + 0.019 * s, ez - 0.006 * s), 0.008 * s, 'paint#1a100a');
      ball(b, side * 0.085 * s, headP.y, headP.z - 0.006 * s, 0.012 * s, 0.028 * s, 0.018 * s, sk, { seg: 6, rings: 4 });
    }
    const hy = headP.y, hz = headP.z;
    if (!woman && o.moustache !== false && (o.moustache || r() < 0.55)) b.beam(V(-0.026 * s, hy - 0.034 * s, hz + 0.094 * s), V(0.026 * s, hy - 0.034 * s, hz + 0.094 * s), 0.01 * s, 'paint#171009');
    const hair = () => {
      ball(b, 0, hy + 0.04 * s, hz - 0.012 * s, 0.093 * s, 0.092 * s, 0.103 * s, 'paint#171009', { seg: 12, rings: 7 });
      ball(b, 0, hy - (woman ? 0.03 : 0.005) * s, hz - 0.042 * s, (woman ? 0.098 : 0.088) * s, (woman ? 0.11 : 0.08) * s, 0.068 * s, 'paint#171009', { seg: 10, rings: 6 });
    };
    if (head === 'hair') { hair(); if (outfit === 'sari' || o.bun) ball(b, 0, hy - 0.02, hz - 0.11 * s, 0.06 * s, 0.06 * s, 0.055 * s, 'paint#171009'); }
    else if (head === 'turban') {
      hair();
      const c = col(headColor);
      for (let i = 0; i < 4; i++) ball(b, (r() - 0.5) * 0.02, hy + (0.075 + i * 0.022) * s, hz - 0.012 * s, (0.128 - i * 0.014) * s, 0.04 * s, (0.132 - i * 0.012) * s, `fabric${hex(c.clone().multiplyScalar(i % 2 ? 1 : 0.82))}`, { seg: 10, rings: 4, rot: [(r() - 0.5) * 0.3, r(), (r() - 0.5) * 0.35] });
      if (o.tail !== false) b.quad(V(-0.05, hy + 0.02, hz - 0.11 * s), V(0.05, hy + 0.02, hz - 0.11 * s), V(0.07, hy - 0.42 * s, hz - 0.16 * s), V(-0.07, hy - 0.42 * s, hz - 0.16 * s), `fabric${headColor}`, { double: true });
    } else if (head === 'topi') {
      // Dhaka topi: a soft tapered cap, taller at the front, woven in small diamonds
      hair();
      turned(b, 0, hy + 0.055 * s, hz, [[0.102 * s, 0], [0.092 * s, 0.075 * s], [0.06 * s, 0.11 * s], [0.01, 0.1 * s]], 'fabric', { seg: 12, color: (i, j) => col(['#a3362c', '#e9dcc4', '#2c2622', '#e9dcc4'][(i + j * 2) % 4]) });
    } else if (head === 'ghutra' || head === 'shemagh') {
      const red = head === 'shemagh';
      const tone = (i, j) => (red ? col((i + j) % 2 ? '#b4232a' : '#e9dfd2') : col('#f2f0ea'));
      turned(b, 0, hy - 0.02 * s, hz - 0.012 * s, [[0.11 * s, 0], [0.114 * s, 0.07 * s], [0.098 * s, 0.13 * s], [0.06 * s, 0.155 * s], [0.01, 0.162 * s]], 'fabric', { seg: 14, color: tone });
      grid(b, 10, 3, (i, j) => {
        const a = lerp(0.55, TAU - 0.55, i / 10), t = j / 3;
        return V(Math.sin(a) * (0.115 + 0.1 * t) * s, hy + 0.05 * s - t * 0.33 * s, hz - 0.012 * s + Math.cos(a) * (0.115 + 0.06 * t) * s);
      }, 'fabric', { color: tone, flip: true });
      grid(b, 10, 3, (i, j) => {
        const a = lerp(0.55, TAU - 0.55, i / 10), t = j / 3;
        return V(Math.sin(a) * (0.116 + 0.1 * t) * s, hy + 0.05 * s - t * 0.33 * s, hz - 0.012 * s + Math.cos(a) * (0.116 + 0.06 * t) * s);
      }, 'fabric', { color: tone });
      for (const k of [0.075, 0.105]) turned(b, 0, hy + k * s, hz - 0.012 * s, [[0.117 * s - k * 0.05, 0], [0.123 * s - k * 0.06, 0.012], [0.11 * s - k * 0.05, 0.024]], 'fabric#111111', { seg: 14 });
    } else if (head === 'scarf' || head === 'hijab' || head === 'odhni') {
      const c = `fabric${headColor}`;
      turned(b, 0, hy - 0.06 * s, hz - 0.025 * s, [[0.14 * s, -0.08 * s], [0.116 * s, 0.05 * s], [0.108 * s, 0.13 * s], [0.07 * s, 0.195 * s], [0.01, 0.21 * s]], c, { seg: 12, sz: 0.95 });
      grid(b, 8, 4, (i, j) => {
        const a = lerp(0.9, TAU - 0.9, i / 8), t = j / 4, wide = head === 'odhni' ? 0.3 : 0.16, drop = head === 'odhni' ? 0.75 : head === 'hijab' ? 0.34 : 0.22;
        return V(Math.sin(a) * (0.12 + wide * t) * s, hy - t * drop * s, hz - 0.03 * s + Math.cos(a) * (0.12 + wide * 0.45 * t) * s);
      }, c, { flip: true, color: (i, j) => (j === 4 && o.border ? col(o.border) : col(headColor)) });
      grid(b, 8, 4, (i, j) => {
        const a = lerp(0.9, TAU - 0.9, i / 8), t = j / 4, wide = head === 'odhni' ? 0.31 : 0.17, drop = head === 'odhni' ? 0.75 : head === 'hijab' ? 0.34 : 0.22;
        return V(Math.sin(a) * (0.121 + wide * t) * s, hy - t * drop * s, hz - 0.03 * s + Math.cos(a) * (0.121 + wide * 0.45 * t) * s);
      }, c, { color: (i, j) => (j === 4 && o.border ? col(o.border) : col(headColor)) });
    } else if (head === 'cap') { hair(); turned(b, 0, hy + 0.06 * s, hz, [[0.106 * s, 0], [0.09 * s, 0.06 * s], [0.01, 0.085 * s]], `fabric${headColor}`, { seg: 10 }); }
    else if (head === 'bald') { /* shaven head of a monk */ }
    if (o.beard) ball(b, 0, hy - 0.07 * s, hz + 0.055 * s, 0.062 * s, 0.06 * s, 0.045 * s, `paint${o.beard}`, { seg: 8, rings: 4 });
    // loads
    if (load === 'pot') {
      turned(b, 0, headP.y + 0.11 * s, headP.z, [[0.06, 0], [0.19, 0.1], [0.2, 0.2], [0.09, 0.3], [0.11, 0.35]], `paint${o.pot || '#9a5230'}`, { seg: 12 });
    } else if (load === 'basket') {
      turned(b, 0, headP.y + 0.11 * s, headP.z, [[0.14, 0], [0.34, 0.18], [0.32, 0.2]], 'thatch#b89058', { seg: 12 });
      for (let i = 0; i < 26; i++) ball(b, (r() - 0.5) * 0.4, headP.y + 0.28 * s + r() * 0.08, headP.z + (r() - 0.5) * 0.4, 0.07, 0.06, 0.07, `paint${o.goods?.[i % o.goods.length] || '#c8641e'}`, { seg: 6, rings: 4 });
    } else if (load === 'doko') {
      // the conical bamboo basket carried on the back by a strap across the forehead
      const back = -0.3 * s + chest.z;
      turned(b, 0, hipY + 0.08 * s, back, [[0.11, 0], [0.2, 0.25 * s], [0.29, 0.62 * s], [0.31, 0.66 * s]], 'thatch#a57e48', { seg: 12 });
      for (let i = 0; i < 60; i++) {
        const a = r() * TAU, rr = r() * 0.25, p0 = V(Math.sin(a) * rr, hipY + 0.68 * s, back + Math.cos(a) * rr);
        b.blade(p0, p0.clone().add(V(0.05, 0, 0.02)), p0.clone().add(V((r() - 0.5) * 0.3, 0.18 + r() * 0.3, (r() - 0.5) * 0.3)), o.goods?.[0] || (r() < 0.5 ? 'leaf#7d8c34' : 'leaf#a89a44'));
      }
      for (const side of [-1, 1]) b.beam(V(side * 0.09, headP.y + 0.06, headP.z + 0.08), V(side * 0.24, hipY + 0.5 * s, back + 0.06), 0.025, 'fabric#6a3a28');
    } else if (load === 'sack') {
      ball(b, 0, chest.y - 0.05, chest.z - 0.27 * s, 0.22 * s, 0.3 * s, 0.17 * s, 'fabric#b59a6a', { rot: [0.25, 0, 0] });
    }
  });
  return b;
}

/* ====================================================================================
   ANIMALS. Front = +z.
   ==================================================================================== */
// shapes a place needs, worked out a few milliseconds at a time while it loads (near and far)
const herd = (kit, ...list) => prewarm(kit, list.flatMap(([name, options = {}]) => [[name, options, 1], [name, options, 3]].concat(name === 'horse' && !options.mule ? [[name, options, 0]] : [])));
const ZEBU = { zebu: true, bull: true }, RIVER = { river: true };
// The bodies are the game's one animal library (animals.js). Here: which of them, in which coat.
const BEASTS = {
  cow: { species: 'cow', options: { zebu: true, bull: true }, coat: '#d8d2c6' },
  buffalo: { species: 'buffalo', options: { river: true }, coat: '#2e2b2a' },
  camel: { species: 'camel', coat: '#c29a68' },
  donkey: { species: 'donkey', coat: '#8a7f74' },
  horse: { species: 'horse', coat: '#7a4a28', mane: '#2a1a10' },
  mule: { species: 'horse', options: { mule: true }, coat: '#4a3326', mane: '#1d140e', s: 0.9 },
  goat: { species: 'goat', options: { desert: true }, coat: '#3a332e', s: 0.9 },
  sheep: { species: 'sheep', coat: '#ddd3bd', face: '#5a4636' },
  yak: { species: 'yak', coat: '#2a201c' },
  dog: { species: 'dog', coat: '#b08050', s: 0.82 },
};

// pose: 'stand' | 'walk' | 'lie' | 'graze'; detail 1 in a train or a yard, 2 in a large flock
function beast(b, kind, o = {}) {
  const k = BEASTS[kind], { x = 0, y = 0, z = 0, ry = 0, s = 1, pose = 'stand', coat = k.coat, detail = 1, cloth: rug, cloth2, trim = '#e8c04a', still, harness, walking } = o;
  const scale = s * (k.s || 1), tone = (f) => hex(shade(coat, f));
  const points = k.face || k.mane || tone(kind === 'donkey' ? 0.35 : kind === 'yak' ? 0.7 : 0.55);
  const light = { donkey: '#cfc6b8', horse: '#d8d0c0', mule: '#b7a48c', dog: '#d8c4a0', yak: tone(2.2), cow: tone(0.86) }[kind] || tone(1.18);
  const look = { options: k.options, coat: [coat, points, light], pose, scale, detail };
  figure(b, k.species, { ...look, x, y, z, ry, still: still || !!rug || pose === 'walk', walking });
  if (rug) {
    const h = hug(k.species, look);
    b.at(x, y, z, ry, () => {
      saddle(b, h, kind, rug, cloth2, trim, harness);
      // between the shafts: the collar it pulls against
      if (harness && kind !== 'camel') strap(b, h.loop(V(0, 1.33, 0.56), V(0, 0.62, 0.79), 20, 0.014, 0.8).slice(0, -1), 0.085 * scale, 'fabric#2a1a10', { closed: true });
    });
  }
  return b;
}
// saddlery fitted to the skin: cloth, girth and, on a camel, the wooden saddle astride the hump
function saddle(b, h, kind, rug, rug2, trim, harness) {
  const s = h.scale, camel = kind === 'camel', mat = `fabric${rug}`, edge = `fabric${trim}`, leather = 'fabric#3a2414';
  const [z0, z1, a, fringe] = camel ? [-0.66, 0.36, 1.85, 0.16] : kind === 'yak' ? [-0.52, 0.3, 1.5, 0.12] : [-0.34, 0.22, 1.45, 0.07];
  saddleCloth(b, h, { z0: z0 * s, z1: z1 * s, a, lift: 0.02, mat, trim: edge, stripe: rug2 ? `fabric${rug2}` : edge, fringe: fringe * s, rows: 9, cols: 16 });
  strap(b, h.ring((camel ? 0.2 : -0.04) * s, -3.0, 3.0, 22, 0.026), 0.07 * s, leather);
  if (camel) {
    for (const z of [-0.5, 0.22]) {
      const top = h.top(z * s);
      for (const k of [-1, 1]) b.beam(V(k * 0.3 * s, top - 0.14 * s, z * s), V(0, top + 0.16 * s, z * s), 0.05 * s, 'wood#6a4426');
      b.beam(V(0, top + 0.1 * s, z * s), V(0, top + 0.34 * s, z * s), 0.055 * s, 'wood#7a5030');
    }
    for (const k of [-1, 1]) b.beam(V(k * 0.2 * s, h.top(-0.5 * s) - 0.06, -0.5 * s), V(k * 0.2 * s, h.top(0.22 * s) - 0.06, 0.22 * s), 0.045 * s, 'wood#6a4426');
    // tassels along the flanks and the headstall with its lead
    const low = h.spec.low || 0; // (a couched camel carries everything that much nearer the ground)
    for (let i = 0; i < 4; i++) for (const k of [-1, 1]) {
      const z = (-0.48 + i * 0.24) * s, y = (1.42 - low * 0.8) * s, x = h.flank(z, y, k) + k * 0.035;
      b.beam(V(x, y + 0.1 * s, z), V(x, y - 0.16 * s, z), 0.012, edge);
      b.lathe(x, y - 0.28 * s, z, [[0.001, 0], [0.035 * s, 0.03 * s], [0.012 * s, 0.14 * s]], i % 2 ? mat : edge, { seg: 6 });
    }
    const nose = h.loop(V(0, 2.11 - low, 1.85), V(0, -0.45, 0.89), 16, 0.008, 0.5);
    strap(b, nose.slice(0, -1), 0.03 * s, mat, { closed: true });
    b.beam(V(0.09 * s, (2.06 - low) * s, 1.84 * s), V(0.2 * s, h.top(0.22 * s), 0.3 * s), 0.014, leather);
  } else if ((kind === 'horse' || kind === 'mule') && !harness) {
    const top = h.top(-0.06 * s);
    b.box(-0.14 * s, top - 0.02, -0.24 * s, 0.14 * s, top + 0.07 * s, 0.12 * s, leather);
  }
}

// a rhesus macaque sitting
function monkey(b, { x = 0, y = 0, z = 0, ry = 0, s = 1 } = {}) {
  figure(b, 'monkey', { coat: 'rhesus', x, y, z, ry, scale: s, detail: 1 });
  return b;
}

// Indian peafowl: iridescent neck, crest, the long train (folded or fanned)
function peacock(b, { x = 0, y = 0, z = 0, ry = 0, fan = false } = {}) {
  figure(b, 'peacock', { options: fan ? { fan: true } : {}, x, y, z, ry, detail: 1 });
  return b;
}

/* ====================================================================================
   PLANTS
   ==================================================================================== */
// a leaf card: a slim diamond from p along d, width w
function leaf(b, p, d, w, mat) {
  const s = V().crossVectors(d, V(0, 1, 0));
  if (s.lengthSq() < 1e-6) s.set(1, 0, 0);
  s.setLength(w / 2);
  const m = p.clone().addScaledVector(d, 0.45);
  b.blade(p, m.clone().add(s), p.clone().add(d), mat);
  b.blade(p, p.clone().add(d), m.clone().sub(s), mat);
}
// a cloud of leaves: n cards around a centre
function tuftCloud(b, r, c, rx, ry, rz, n, size, colors, droop = 0.3) {
  for (let i = 0; i < n; i++) {
    let x, y, z;
    do { x = r() * 2 - 1; y = r() * 2 - 1; z = r() * 2 - 1; } while (x * x + y * y + z * z > 1);
    const p = V(c.x + x * rx, c.y + y * ry, c.z + z * rz);
    const d = V(x + r() - 0.5, -droop + r() * 0.6 - 0.2, z + r() - 0.5).normalize().multiplyScalar(size * (0.7 + r() * 0.6));
    leaf(b, p, d, size * 0.55, colors[(r() * colors.length) | 0]);
  }
}

// false ashoka (Monoon longifolium): the tall narrow column of North Indian avenues and gardens
function ashoka(b, r, detail = 0) {
  const h = 8.5 + r() * 1.5;
  tube(b, [V(0, -0.2, 0), V(0, h * 0.5, 0), V(0, h * 0.92, 0)], [0.17, 0.11, 0.03], 'bark#8a7a60', { seg: detail ? 4 : 6 });
  // the dense dark heart of the column, ragged all the way up
  turned(b, 0, h * 0.12, 0, [[0.1, 0], [0.54, h * 0.09], [0.52, h * 0.24], [0.45, h * 0.4], [0.39, h * 0.52], [0.28, h * 0.66], [0.16, h * 0.78], [0.03, h * 0.88]], 'leaf#294d18', { seg: detail ? 6 : 9, color: (i, j) => shade('#294d18', 0.75 + 0.55 * hash(i * 7 + j * 3)) });
  // long narrow wavy leaves hanging straight down over it
  // the boughs sag in uneven whorls, so the outline is feathery and stepped, never a clipped cypress
  const n = detail ? 110 : 660;
  for (let i = 0; i < n; i++) {
    const t = 0.1 + 0.9 * Math.pow(r(), 0.95), a = r() * TAU, whorl = 1 + 0.18 * Math.sin(t * h * 3.4 + Math.sin(a * 3) * 1.6);
    const rr = (0.95 - t * 0.77) * (0.8 + r() * 0.38) * whorl;
    const out = V(Math.sin(a), 0, Math.cos(a)), side = V(out.z, 0, -out.x).multiplyScalar(detail ? 0.14 : 0.06);
    const p = out.clone().multiplyScalar(rr).setY(t * h + 0.3), tip = p.clone().addScaledVector(out, 0.14 + r() * 0.26 * (1 - t * 0.6)).add(V(0, -(detail ? 0.9 : 0.46) * (0.7 + r() * 0.7), 0));
    b.blade(p.clone().add(side), p.clone().sub(side), tip, ['leaf#3d6e22', 'leaf#528a2e', 'leaf#335e1e', 'leaf#68983a'][(r() * 4) | 0]);
  }
}

// date palm: rough trunk ringed with old leaf bases, stiff grey-green fronds, hanging clusters of dates
function datePalm(b, r, detail = 0) {
  const h = 6 + r() * 3, lx = (r() - 0.5) * 0.7, lz = (r() - 0.5) * 0.7;
  const at = (t) => V(lx * t * t, h * t, lz * t * t);
  tube(b, [at(0).add(V(0, -0.3, 0)), at(0.33), at(0.66), at(1)], [0.3, 0.22, 0.2, 0.24], 'bark#8a7358', { seg: detail ? 5 : 9 });
  if (!detail) for (let y = 0.3; y < h - 0.2; y += 0.34) {
    for (let k = 0; k < 5; k++) {
      const a = k * 1.26 + y * 3, c = at(y / h);
      b.tri(V(c.x + Math.sin(a - 0.45) * 0.21, y, c.z + Math.cos(a - 0.45) * 0.21), V(c.x + Math.sin(a + 0.45) * 0.21, y, c.z + Math.cos(a + 0.45) * 0.21), V(c.x + Math.sin(a) * 0.3, y + 0.24, c.z + Math.cos(a) * 0.3), 'bark#6c5740');
    }
  }
  const top = at(1), fronds = detail ? 9 : 17;
  for (let f = 0; f < fronds; f++) {
    const yaw = (f / fronds) * TAU + r() * 0.4, dir = V(Math.cos(yaw), 0, Math.sin(yaw)), side = V(-dir.z, 0, dir.x);
    const rise = f % 3 === 0 ? 1.9 : f % 3 === 1 ? 1.1 : 0.45, len = 3.1 + r() * 0.9;
    const rib = (t) => top.clone().addScaledVector(dir, len * t * (1 - 0.12 * t)).add(V(0, Math.sin(t * 1.9) * rise - t * t * 1.55, 0));
    for (let i = 0; i < 3; i++) b.beam(rib(i / 3), rib((i + 1) / 3), 0.055 - i * 0.013, 'leaf#a8a46a');
    const n = detail ? 7 : 16, tone = ['leaf#6f8a4a', 'leaf#86a05c', 'leaf#5c7a3e'][f % 3];
    for (let i = 0; i < n; i++) {
      const t = 0.1 + 0.88 * (i / n), p = rib(t), l = 0.85 * Math.sin(Math.PI * (0.15 + t * 0.75));
      for (const s of [-1, 1]) {
        const tip = p.clone().addScaledVector(side, s * l * 0.62).addScaledVector(dir, l * 0.62).add(V(0, l * 0.28 - t * 0.18, 0));
        b.blade(p, rib(t + (detail ? 0.1 : 0.048)), tip, tone);
      }
    }
  }
  if (!detail) for (let k = 0; k < 5; k++) {
    const a = k * 1.3 + r(), p = top.clone().add(V(Math.sin(a) * 0.35, -0.2, Math.cos(a) * 0.35));
    b.beam(top, p, 0.04, 'paint#c98f2a');
    for (let i = 0; i < 6; i++) ball(b, p.x + (r() - 0.5) * 0.2, p.y - r() * 0.45, p.z + (r() - 0.5) * 0.2, 0.07, 0.11, 0.07, 'paint#b8661e', { seg: 4, rings: 2 });
  }
}

// ghaf (Prosopis cineraria / khejri): twisted trunk, fine drooping foliage. Also Rajasthan's khejri.
function ghaf(b, r, detail = 0) {
  const h = 4.6 + r() * 1.6;
  tube(b, [V(0, -0.3, 0), V(0.18, h * 0.22, 0.05), V(-0.05, h * 0.45, -0.08), V(0.15, h * 0.62, 0)], [0.26, 0.19, 0.16, 0.09], 'bark#7a6650', { seg: 7 });
  const forks = [V(-1.5, h * 0.82, 0.4), V(1.4, h * 0.9, -0.3), V(0.3, h, 1.1), V(-0.3, h * 0.95, -1.2)];
  for (const q of forks) {
    if (!detail) tube(b, [V(0.05, h * 0.45, 0), q.clone().multiplyScalar(0.55).setY(h * 0.72), q], [0.11, 0.06, 0.02], 'bark#7a6650', { seg: 5 });
    tuftCloud(b, r, q, 1.5, 0.75, 1.5, detail ? 26 : 80, detail ? 0.55 : 0.26, ['leaf#8d9a6a', 'leaf#7a8c58', 'leaf#9fae78'], 0.8);
  }
}

// umbrella thorn acacia of the Jordanian desert: a leaning, forked trunk whose boughs climb and spread
// into one wide flat crown, dense on top and open and twiggy underneath
function acacia(b, r, detail = 0) {
  const h = 3.1 + r() * 1.1, bark = 'bark#5f4a3a';
  const fork = V((r() - 0.5) * 0.5, h * 0.3, (r() - 0.5) * 0.5);
  tube(b, [V(0, -0.3, 0), V(fork.x * 0.5, h * 0.15, fork.z * 0.5), fork], [0.27, 0.21, 0.17], bark, { seg: detail ? 4 : 7 });
  const pads = [], crown = 3 + r() * 0.8, turn = r() * TAU;
  for (let i = 0; i < 4; i++) {
    const a = turn + i * 1.62 + (r() - 0.5) * 0.5, reach = crown * (0.45 + r() * 0.25);
    const knee = V(fork.x + Math.sin(a) * reach * 0.34, h * (0.62 + r() * 0.1), fork.z + Math.cos(a) * reach * 0.34);
    const end = V(fork.x + Math.sin(a) * reach, h * (0.96 + r() * 0.08), fork.z + Math.cos(a) * reach);
    tube(b, [fork, knee, end], [0.13, 0.075, 0.025], bark, { seg: detail ? 3 : 5 });
    pads.push(end);
    for (const side of [-0.8, 0.9]) {
      const c = a + side, q = V(knee.x + Math.sin(c) * reach * 0.6, h * (0.98 + r() * 0.1), knee.z + Math.cos(c) * reach * 0.6);
      if (!detail) tube(b, [knee, knee.clone().lerp(q, 0.55).add(V(0, 0.18, 0)), q], [0.055, 0.035, 0.012], bark, { seg: 4 });
      pads.push(q);
    }
  }
  pads.push(V(fork.x, h * 1.1, fork.z), V(fork.x + 0.7, h * 1.07, fork.z - 0.6));
  const tones = ['#77854a', '#8b9a58', '#65723e', '#98a262'];
  for (const c of pads) {
    const rx = 1.0 + r() * 0.45;
    // the heart of each pad, so the crown has body from below and from far off
    ball(b, c.x, c.y + 0.12, c.z, rx * 0.66, 0.14, rx * 0.66, 'leaf#5c6a38', { seg: detail ? 6 : 9, rings: 4 });
    for (let k = 0; k < (detail ? 22 : 150); k++) {
      const a = r() * TAU, rr = Math.sqrt(r()) * rx * 1.12, size = (detail ? 0.6 : 0.26) * (0.7 + r() * 0.6);
      const p = V(c.x + Math.sin(a) * rr, c.y + 0.12 + (r() - 0.45) * 0.42 * (1 - rr / (rx * 1.6)), c.z + Math.cos(a) * rr), d = a + (r() - 0.5) * 2;
      b.blade(p, p.clone().add(V(Math.sin(d) * size, (r() - 0.4) * size * 0.5, Math.cos(d) * size)), p.clone().add(V(Math.cos(d) * size * 0.6, size * 0.12, -Math.sin(d) * size * 0.6)), `leaf${tones[(r() * 4) | 0]}`);
    }
  }
}

// columnar poplar (Cappadocia, Mustang): gold in autumn
function poplar(b, r, gold, detail = 0) {
  const h = 8 + r() * 3;
  tube(b, [V(0, -0.2, 0), V(0, h * 0.55, 0), V(0, h * 0.95, 0)], [0.16, 0.1, 0.02], 'bark#c8c0ac', { seg: 6 });
  const tones = gold ? ['leaf#e0b232', 'leaf#c99a26', 'leaf#efc849', 'leaf#b8962e'] : ['leaf#6e8c3a', 'leaf#86a046', 'leaf#5a7a30'];
  const n = detail ? 60 : 300;
  for (let i = 0; i < n; i++) {
    const t = 0.1 + 0.9 * r(), a = r() * TAU, rr = 0.85 * Math.sin(Math.PI * Math.min(0.96, t * 0.82 + 0.1)) * (0.35 + r() * 0.65);
    const p = V(Math.sin(a) * rr, t * h, Math.cos(a) * rr);
    leaf(b, p, V(Math.sin(a) * 0.4, 0.6 + r() * 0.5, Math.cos(a) * 0.4).multiplyScalar(detail ? 0.85 : 0.34), detail ? 0.5 : 0.22, tones[(r() * tones.length) | 0]);
  }
}

function shrub(b, r, colors, size = 0.7, n = 90) {
  for (let i = 0; i < n; i++) {
    const a = r() * TAU, rr = Math.sqrt(r()) * size, y = (1 - rr / size) * size * 0.7 * (0.4 + r() * 0.6);
    const p = V(Math.sin(a) * rr, y * 0.6, Math.cos(a) * rr);
    leaf(b, p, V(Math.sin(a) * 0.5, 0.5 + r(), Math.cos(a) * 0.5).normalize().multiplyScalar(size * 0.34), size * 0.12, colors[(r() * colors.length) | 0]);
  }
}
// dry desert bush: bare grey twigs
function drybush(b, r, size = 0.6, tone = '#8a7a58') {
  for (let i = 0; i < 34; i++) {
    const a = r() * TAU, e = 0.3 + r() * 1.1, l = size * (0.6 + r() * 0.6);
    const d = V(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)).multiplyScalar(l);
    b.blade(V(-0.012, 0, 0), V(0.012, 0, 0), d, `bark${tone}`);
    if (i % 3 === 0) leaf(b, d.clone().multiplyScalar(0.8), d.clone().multiplyScalar(0.3), 0.06, `leaf${tone}`);
  }
}
function banana(b, r, detail = 0) {
  turned(b, 0, -0.2, 0, [[0.15, 0], [0.11, 1.2], [0.08, 2.1]], 'leaf#7d8a45', { seg: detail ? 4 : 7 });
  for (let f = 0; f < (detail ? 6 : 9); f++) {
    const yaw = f * (detail ? 1.1 : 2.4) + r(), dir = V(Math.cos(yaw), 0, Math.sin(yaw)), side = V(-dir.z, 0, dir.x);
    const rise = 0.4 + r() * 1.3, len = 1.7 + r() * 0.7;
    const rib = (t) => dir.clone().multiplyScalar(len * t).setY(1.9 + rise * Math.sin(t * 2.1) - t * t * 0.4);
    const half = (t) => 0.36 * Math.sin(Math.PI * clamp01(0.08 + t * 0.9));
    // the blade is torn into ribbons by the wind, on a pale midrib
    const n = detail ? 2 : 7;
    for (let i = 0; i < n; i++) {
      const t0 = i / n, t1 = (i + (detail ? 1 : 0.9)) / n, m = r() < 0.75 ? 'leaf#4f7a26' : 'leaf#6c8c2e';
      if (!detail) b.quad(rib(t0).addScaledVector(side, -0.018), rib(t0).addScaledVector(side, 0.018), rib((i + 1) / n).addScaledVector(side, 0.01), rib((i + 1) / n).addScaledVector(side, -0.01), 'leaf#9aaa50', { double: true });
      for (const s of [-1, 1]) {
        const droop = -0.08 - r() * 0.22, out = (t) => rib(t).addScaledVector(side, s * half(t) * (0.9 + r() * 0.15)).addScaledVector(dir, 0.14).add(V(0, droop, 0));
        b.quad(rib(t0), rib(t1), out(t1), out(t0), m, { double: true });
      }
    }
  }
}
function bamboo(b, r, detail = 0) {
  for (let c = 0; c < (detail ? 6 : 10); c++) {
    const base = V(r() * 1.6 - 0.8, 0, r() * 1.6 - 0.8), h = 5.5 + r() * 3.5;
    const top = V(base.x * 2.8 + r() - 0.5, h, base.z * 2.8 + r() - 0.5);
    const at = (t) => base.clone().lerp(top, t * t).setY(h * t);
    for (let i = 0; i < 3; i++) b.beam(at(i / 3), at((i + 1) / 3), 0.08 - i * 0.015, 'leaf#8f9440');
    for (let i = 0; i < (detail ? 16 : 55); i++) {
      const p = at(0.45 + r() * 0.57).add(V(r() * 1.4 - 0.7, r() * 0.5, r() * 1.4 - 0.7));
      leaf(b, p, V(r() - 0.5, -0.3 - r() * 0.3, r() - 0.5).normalize().multiplyScalar(detail ? 0.8 : 0.45), detail ? 0.22 : 0.1, r() < 0.5 ? 'leaf#6d8a2b' : 'leaf#94ac42');
    }
  }
}
function flowerTuft(b, r, { stem = 'leaf#6e8c2a', heads = ['leaf#f2d21a', 'leaf#ffe23a'], h = 0.8, n = 10, size = 0.09 } = {}) {
  for (let i = 0; i < n; i++) {
    const x = (r() - 0.5) * 0.9, z = (r() - 0.5) * 0.9, hh = h * (0.7 + r() * 0.45);
    b.blade(V(x - 0.012, 0, z), V(x + 0.012, 0, z), V(x + (r() - 0.5) * 0.1, hh, z + (r() - 0.5) * 0.1), stem);
    const m = heads[(r() * heads.length) | 0];
    for (let k = 0; k < 2; k++) {
      const p = V(x + (r() - 0.5) * 0.12, hh - r() * 0.14, z + (r() - 0.5) * 0.12);
      b.blade(p, p.clone().add(V(size, size * 0.2, 0)), p.clone().add(V(size * 0.5, size * 0.5, size * 0.7)), m);
    }
    b.blade(V(x, hh * 0.3, z), V(x + 0.14, hh * 0.52, z + 0.03), V(x + 0.02, hh * 0.46, z), stem);
  }
}

// a clump of rice: blades fanning out of one foot, each head bowing under its grain
function riceTuft(b, r, { stem, heads, h = 0.55, n = 14 }) {
  for (let i = 0; i < n; i++) {
    const a = r() * TAU, x = (r() - 0.5) * 0.8, z = (r() - 0.5) * 0.8, hh = h * (0.75 + r() * 0.4), lean = 0.08 + r() * 0.16;
    const top = V(x + Math.sin(a) * lean, hh, z + Math.cos(a) * lean), tip = top.clone().add(V(Math.sin(a) * 0.14, -0.1 - r() * 0.08, Math.cos(a) * 0.14));
    b.blade(V(x - 0.022, 0, z), V(x + 0.022, 0, z), top, stem);
    b.blade(top.clone().add(V(-0.02, 0.012, 0)), top.clone().add(V(0.02, -0.02, 0)), tip, heads[(r() * heads.length) | 0]);
  }
}

/* ====================================================================================
   STREET AND FARM THINGS
   ==================================================================================== */
// a spoked wheel standing in the y-z plane (axle along x)
function wheel(b, x, y, z, r, { tyre = 'paint#1b1b1e', rim = 'metal#b9bcc2', spokes = 12, w = 0.06 } = {}) {
  const n = 16;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU, c = ((i + 1) / n) * TAU;
    b.beam(V(x, y + Math.sin(a) * r, z + Math.cos(a) * r), V(x, y + Math.sin(c) * r, z + Math.cos(c) * r), w, tyre);
  }
  for (let i = 0; i < spokes; i++) { const a = (i / spokes) * TAU; b.beam(V(x, y, z), V(x, y + Math.sin(a) * r * 0.94, z + Math.cos(a) * r * 0.94), 0.018, rim); }
  b.beam(V(x - 0.06, y, z), V(x + 0.06, y, z), 0.09, rim);
}
// cloth awning on two poles, sagging a little
function awning(b, x0, x1, y, z0, out, mat, { poles = true, drop = 0.45, valance = 0.2 } = {}) {
  grid(b, 6, 3, (i, j) => {
    const u = i / 6, v = j / 3;
    return V(lerp(x0, x1, u), y - drop * (1 - v) - 0.08 * Math.sin(Math.PI * u) * Math.sin(Math.PI * v), lerp(z0 + out, z0, v));
  }, mat);
  for (let i = 0; i < 6; i++) {
    const a = lerp(x0, x1, i / 6), c = lerp(x0, x1, (i + 1) / 6);
    b.quad(V(a, y - drop - valance * (i % 2 ? 1 : 0.7), z0 + out), V(c, y - drop - valance * (i % 2 ? 0.7 : 1), z0 + out), V(c, y - drop, z0 + out), V(a, y - drop, z0 + out), mat, { double: true });
  }
  if (poles) for (const x of [x0 + 0.05, x1 - 0.05]) b.beam(V(x, 0, z0 + out - 0.04), V(x, y - drop, z0 + out - 0.04), 0.06, 'wood#6a4a2c');
}
// a length of cloth hung by one end: soft vertical folds, a woven border above the hem
function drape(b, x, y0, y1, z, w, color, seed = 0, trim = '#d8c08a') {
  grid(b, 6, 6, (i, j) => {
    const u = i / 6, v = j / 6, fold = Math.sin(u * TAU * 1.5 + seed * 2.3) * 0.05 * (1 - v * 0.6);
    return V(x + w * (0.5 + (u - 0.5) * (1 - 0.18 * v)), lerp(y0, y1, v) - (j ? 0 : 0.05 * Math.sin(u * TAU + seed)), z + fold);
  }, 'fabric', { color: (i, j) => (j === 1 ? trim : shade(color, 0.8 + 0.28 * (0.5 + 0.5 * Math.sin(i * 1.57 + seed * 2.3)))) });
}
// a rounded box (cushions, bags): a superellipsoid
function pad(b, x, y, z, rx, ry, rz, mat) {
  const sq = (v) => Math.sign(v) * Math.pow(Math.abs(v), 0.45);
  grid(b, 12, 6, (i, j) => {
    const a = (i / 12) * TAU, l = (j / 6 - 0.5) * Math.PI, c = Math.pow(Math.abs(Math.cos(l)), 0.45);
    return V(x + sq(Math.sin(a)) * c * rx, y + sq(Math.sin(l)) * ry, z + sq(Math.cos(a)) * c * rz);
  }, mat, { wrap: true });
}
// a trekker's rucksack hung on a shop front: body, lid, front pocket, compression straps
function rucksack(b, x, y, z, color) {
  pad(b, x, y, z, 0.17, 0.27, 0.11, `fabric${color}`);
  pad(b, x, y + 0.25, z + 0.015, 0.175, 0.08, 0.125, `fabric${hex(shade(color, 0.7))}`);
  pad(b, x, y - 0.11, z + 0.1, 0.12, 0.12, 0.05, `fabric${hex(shade(color, 0.85))}`);
  for (const dx of [-0.09, 0.09]) b.box(x + dx - 0.012, y - 0.02, z + 0.105, x + dx + 0.012, y + 0.3, z + 0.145, 'paint#26221e');
  b.box(x - 0.008, y + 0.32, z - 0.01, x + 0.008, y + 0.46, z + 0.01, 'paint#26221e');
}
// open sacks of spice or grain, heaped
function sack(b, r, x, y, z, color, rad = 0.26) {
  turned(b, x, y, z, [[rad * 0.82, 0], [rad * 1.04, rad * 0.6], [rad * 0.96, rad * 1.3], [rad * 1.08, rad * 1.45]], 'fabric#b79c6c', { seg: 10 });
  turned(b, x, y + rad * 1.38, z, [[rad * 0.98, 0], [rad * 0.6, rad * 0.42], [0.01, rad * 0.62]], `fabric${color}`, { seg: 10, color: (i, j) => shade(color, 0.85 + r() * 0.3) });
}
function heap(b, r, x, y, z, color, rad = 0.2, n = 22, size = 0.055) {
  for (let i = 0; i < n; i++) {
    const a = r() * TAU, rr = Math.sqrt(r()) * rad, h = (1 - rr / rad) * rad * 0.7;
    ball(b, x + Math.sin(a) * rr, y + h + size * 0.6, z + Math.cos(a) * rr, size, size * 0.92, size, `paint${hex(shade(color, 0.86 + r() * 0.3))}`, { seg: 5, rings: 3 });
  }
}
function pot(b, x, y, z, s = 1, color = '#a5532e') {
  turned(b, x, y, z, [[0.09 * s, 0], [0.22 * s, 0.1 * s], [0.25 * s, 0.22 * s], [0.19 * s, 0.34 * s], [0.09 * s, 0.4 * s], [0.12 * s, 0.45 * s], [0.1 * s, 0.45 * s]], `paint${color}`, { seg: 10 });
}
// trader's table: goods of one kind, an awning and the trader behind
function stall(b, r, { w = 2.2, goods = 'fruit', colors = ['#e8a020', '#d9481c', '#7a9a28'], cloth = '#b83a2a', vendor, cover = true } = {}) {
  for (const x of [-w / 2 + 0.1, w / 2 - 0.1]) for (const z of [-0.35, 0.35]) b.beam(V(x, 0, z), V(x, 0.8, z), 0.07, 'wood#7a5636');
  b.box(-w / 2, 0.8, -0.48, w / 2, 0.88, 0.48, 'wood#9a7650', { bottom: true });
  b.quad(V(-w / 2, 0.4, 0.49), V(w / 2, 0.4, 0.49), V(w / 2, 0.88, 0.49), V(-w / 2, 0.88, 0.49), `fabric${cloth}`, { double: true });
  const n = Math.round(w / 0.42);
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + 0.22 + (i * (w - 0.44)) / Math.max(1, n - 1), c = colors[i % colors.length];
    if (goods === 'spice') sack(b, r, x, 0.88, 0.02, c, 0.17);
    else if (goods === 'pots') { pot(b, x, 0.88, 0.05, 0.7 + r() * 0.3, c); if (i % 2) pot(b, x, 0.88, -0.28, 0.55, c); }
    else if (goods === 'sweets') {
      turned(b, x, 0.88, 0.05, [[0.13, 0], [0.19, 0.04], [0.19, 0.06]], 'metal#c9c4b4', { seg: 10 });
      for (let k = 0; k < 14; k++) b.box(x - 0.14 + (k % 4) * 0.075, 0.94 + Math.floor(k / 8) * 0.05, -0.05 + Math.floor((k % 8) / 4) * 0.08, x - 0.085 + (k % 4) * 0.075, 0.99 + Math.floor(k / 8) * 0.05, 0.015 + Math.floor((k % 8) / 4) * 0.08, `paint${c}`);
    } else if (goods === 'bangles') {
      for (let k = 0; k < 16; k++) b.cyl(x - 0.09 + (k % 2) * 0.18, 0.88 + Math.floor(k / 2) * 0.028, 0.05, 0.075, 0.075, 0.02, `metal${colors[(k + i) % colors.length]}`, { seg: 10, cap: false });
    } else if (goods === 'cloth') {
      for (let k = 0; k < 4; k++) b.box(x - 0.17, 0.88 + k * 0.07, -0.3, x + 0.17, 0.945 + k * 0.07, 0.3, `fabric${colors[(k + i) % colors.length]}`);
    } else if (goods === 'flowers') heap(b, r, x, 0.88, 0.02, c, 0.2, 30, 0.042);
    else heap(b, r, x, 0.88, 0.02, c, 0.19, 18, 0.062);
  }
  if (cover) {
    for (const x of [-w / 2 - 0.15, w / 2 + 0.15]) b.beam(V(x, 0, -0.75), V(x, 2.5, -0.75), 0.06, 'wood#6a4a2c');
    awning(b, -w / 2 - 0.25, w / 2 + 0.25, 2.55, -0.75, 1.55, `fabric${cloth}`, { drop: 0.38 });
  }
}
// a street lamp: 'old' cast-iron lantern, 'modern' highway arm
function lamp(b, style = 'old', h = 4.2, glow = '#ffd9a0') {
  if (style === 'modern') {
    b.cyl(0, -0.2, 0, 0.13, 0.08, h + 0.2, 'metal#9aa0a6', { seg: 8 });
    b.beam(V(0, h, 0), V(0, h + 0.35, 1.7), 0.09, 'metal#9aa0a6');
    b.box(-0.18, h + 0.24, 1.55, 0.18, h + 0.36, 2.15, 'metal#d0d4d8', { bottom: true });
    b.quad(V(-0.14, h + 0.235, 1.6), V(0.14, h + 0.235, 1.6), V(0.14, h + 0.235, 2.1), V(-0.14, h + 0.235, 2.1), { l: 'paint', c: glow, glow: 2 });
    return;
  }
  turned(b, 0, -0.1, 0, [[0.16, 0], [0.09, 0.45], [0.055, 0.7], [0.045, h - 0.5], [0.07, h - 0.35]], 'metal#2c3230', { seg: 8 });
  turned(b, 0, h - 0.35, 0, [[0.07, 0], [0.19, 0.28], [0.17, 0.3]], { l: 'paint', c: glow, glow: 2.6 }, { seg: 6 });
  turned(b, 0, h - 0.06, 0, [[0.24, 0], [0.04, 0.2], [0.03, 0.32]], 'metal#2c3230', { seg: 6 });
}
// triangular or square flags on a sagging line between two points
function flagLine(b, a, c, { n = 30, sag = 0.6, colors = ['#1f5fb0', '#f2f0e8', '#c2302a', '#2f8a4a', '#e8c030'], size = 0.3, square = true } = {}) {
  const at = (t) => a.clone().lerp(c, t).add(V(0, -sag * 4 * t * (1 - t), 0));
  for (let i = 0; i < 12; i++) b.beam(at(i / 12), at((i + 1) / 12), 0.012, 'fabric#d8d0c0');
  const step = 1 / n;
  for (let i = 0; i < n; i++) {
    const t = (i + 0.15) * step, p = at(t), q = at(t + step * 0.7), m = colors[i % colors.length];
    const down = V(0.03 * Math.sin(i * 7), -size, 0.04 * Math.cos(i * 5));
    if (square) b.quad(p.clone().add(down), q.clone().add(down), q, p, `fabric${m}`, { double: true });
    else b.blade(p, q, p.clone().lerp(q, 0.5).add(down), `fabric${m}`);
  }
}

/* ====================================================================================
   ROAD VEHICLES OF THE REGION (front = +z here; traffic parts are turned to face -z)
   ==================================================================================== */
const passengers = (b, list) => { for (const p of list) person(b, p); };

// Indian / Nepali three-wheeler taxi
function autoRickshaw(b, { body = '#1f7a3a', hood = '#f2c21a', driver = true, riders = 1 } = {}) {
  const paint = `paint${body}`, top = `paint${hood}`;
  wheel(b, 0, 0.23, 1.02, 0.23, { spokes: 5, w: 0.11 });
  for (const s of [-1, 1]) wheel(b, s * 0.62, 0.23, -0.72, 0.23, { spokes: 5, w: 0.11 });
  b.box(-0.62, 0.26, -1.15, 0.62, 0.55, 0.55, paint, { bottom: true });
  // rounded nose with windscreen and single headlamp
  grid(b, 10, 6, (i, j) => {
    const u = i / 10 * 2 - 1, v = j / 6;
    const w = 0.5 * (1 - v * 0.14), y = 0.3 + v * 0.75;
    return V(u * w, y, 0.55 + (0.62 - v * 0.34) * Math.cos(u * 1.25) - v * 0.05);
  }, paint);
  b.box(-0.45, 1.05, 0.55, 0.45, 1.1, 0.95, paint);
  b.quad(V(-0.45, 1.12, 0.92), V(0.45, 1.12, 0.92), V(0.42, 1.65, 0.78), V(-0.42, 1.65, 0.78), 'glass#9ab4c4', { double: true });
  for (const x of [-0.45, 0, 0.45]) b.beam(V(x, 1.08, 0.94), V(x * 0.93, 1.66, 0.78), 0.035, 'paint#222226');
  ball(b, 0, 0.72, 1.17, 0.09, 0.09, 0.05, { l: 'paint', c: '#fff2cc', glow: 2 });
  b.box(-0.6, 0.55, -1.15, 0.6, 1.0, -0.95, paint);
  // folding hood with rounded corners
  grid(b, 8, 10, (i, j) => {
    const u = i / 8 * 2 - 1, v = j / 10;
    const z = lerp(0.82, -1.2, v), lift = v > 0.86 ? -(v - 0.86) * 2.4 : 0;
    return V(u * (0.66 - 0.02 * Math.abs(u)), 1.66 + 0.16 * (1 - u * u) - Math.pow(Math.abs(u), 6) * 0.2 + lift, z);
  }, top, { flip: false });
  b.quad(V(-0.64, 0.95, -1.17), V(0.64, 0.95, -1.17), V(0.64, 1.62, -1.17), V(-0.64, 1.62, -1.17), top, { double: true });
  for (const x of [-0.62, 0.62]) for (const z of [-1.12, -0.05, 0.6]) b.beam(V(x, 0.55, z), V(x * 0.98, 1.66, z), 0.035, 'metal#3a3d42');
  b.box(-0.55, 0.55, -0.95, 0.55, 0.68, -0.55, 'fabric#2a2a30');
  b.box(-0.55, 0.68, -0.97, 0.55, 1.12, -0.9, 'fabric#2a2a30');
  for (const s of [-1, 1]) b.quad(V(s * 0.63, 0.55, 0.55), V(s * 0.63, 0.55, -0.2), V(s * 0.63, 0.82, -0.2), V(s * 0.63, 0.95, 0.55), paint, { double: true });
  if (driver) person(b, { x: 0, y: 0.18, z: 0.34, pose: 'sit', outfit: 'shirt', top: '#8a8f7a', bottom: '#3a3630', head: 'hair', h: 1.62 });
  if (riders > 0) person(b, { x: -0.2, y: 0.18, z: -0.72, pose: 'sit', outfit: 'sari', top: '#b02858', bottom: '#2a7a6a', head: 'odhni', headColor: '#c8326a', h: 1.6, seed: 4 });
  if (riders > 1) person(b, { x: 0.26, y: 0.18, z: -0.72, pose: 'sit', outfit: 'kurta', top: '#d9d0bc', bottom: '#d9d0bc', head: 'hair', h: 1.68, seed: 8 });
}

// pedal rickshaw with a folded hood
function cycleRickshaw(b, { frame = '#1d4a8a', hood = '#b0322a', rider = true, passenger = false } = {}) {
  const m = `metal${frame}`;
  wheel(b, 0, 0.34, 1.0, 0.34, { spokes: 16, w: 0.045 });
  for (const s of [-1, 1]) wheel(b, s * 0.55, 0.34, -0.55, 0.34, { spokes: 16, w: 0.045 });
  b.beam(V(0, 0.34, 1.0), V(0, 0.92, 0.76), 0.05, m).beam(V(0, 0.92, 0.76), V(0, 0.45, 0.22), 0.05, m).beam(V(0, 0.45, 0.22), V(0, 0.45, -0.55), 0.06, m);
  b.beam(V(0, 0.45, 0.22), V(0, 0.95, 0.2), 0.045, m).beam(V(0, 0.9, 0.66), V(0, 0.45, 0.22), 0.04, m);
  b.beam(V(-0.28, 1.04, 0.72), V(0.28, 1.04, 0.72), 0.035, 'metal#c9ccd2').beam(V(0, 0.92, 0.76), V(0, 1.04, 0.72), 0.035, m);
  b.box(-0.09, 0.95, 0.14, 0.09, 1.0, 0.34, 'paint#1b1b1e');
  b.box(-0.5, 0.52, -0.82, 0.5, 0.6, -0.32, `paint${frame}`, { bottom: true });
  b.box(-0.45, 0.6, -0.78, 0.45, 0.72, -0.34, `fabric${hood}`);
  b.box(-0.48, 0.6, -0.88, 0.48, 1.2, -0.79, `fabric${hood}`);
  for (const s of [-1, 1]) b.box(s * 0.48 - 0.04, 0.55, -0.82, s * 0.48 + 0.04, 0.9, -0.32, `paint${frame}`);
  grid(b, 6, 6, (i, j) => {
    const u = i / 6 * 2 - 1, v = j / 6, a = v * 2.2 - 0.5;
    return V(u * 0.55, 1.2 + 0.55 * Math.cos(a), -0.72 - 0.42 * Math.sin(a) * 0.9 - 0.02);
  }, `fabric${hood}`, { flip: true });
  grid(b, 6, 6, (i, j) => {
    const u = i / 6 * 2 - 1, v = j / 6, a = v * 2.2 - 0.5;
    return V(u * 0.56, 1.21 + 0.56 * Math.cos(a), -0.72 - 0.43 * Math.sin(a) * 0.9 - 0.02);
  }, `fabric${hood}`);
  if (rider) person(b, { x: 0, y: 0.5, z: 0.18, pose: 'sit', outfit: 'shirt', top: '#7a8a9a', bottom: '#555048', head: 'turban', headColor: '#e0d8c0', h: 1.6, tail: false });
  if (passenger) person(b, { x: 0.05, y: 0.22, z: -0.6, pose: 'sit', outfit: 'sari', top: '#1f7a6a', bottom: '#c8781e', head: 'odhni', headColor: '#c8781e', h: 1.6, seed: 5 });
}

// two-wheeled cart behind a horse, donkey, bullock or camel
function cartBody(b, { x = 0, z = 0, wheelR = 0.55, bed = 'wood#8a6a44', rail = true, load } = {}) {
  for (const s of [-1, 1]) wheel(b, x + s * 0.72, wheelR, z, wheelR, { tyre: 'wood#3a2a1c', rim: 'wood#6a4a2c', spokes: 12, w: 0.08 });
  b.box(x - 0.62, wheelR + 0.05, z - 0.95, x + 0.62, wheelR + 0.14, z + 0.8, bed, { bottom: true });
  if (rail) for (const s of [-1, 1]) {
    b.beam(V(x + s * 0.6, wheelR + 0.45, z - 0.95), V(x + s * 0.6, wheelR + 0.45, z + 0.8), 0.06, bed);
    for (let i = 0; i <= 4; i++) b.beam(V(x + s * 0.6, wheelR + 0.12, z - 0.93 + i * 0.43), V(x + s * 0.6, wheelR + 0.45, z - 0.93 + i * 0.43), 0.045, bed);
  }
}
function tonga(b, { seed = 3, walking } = {}) {
  cartBody(b, { z: -0.9, wheelR: 0.62, bed: 'paint#7a2a22', rail: false });
  for (const s of [-1, 1]) {
    b.beam(V(s * 0.5, 0.75, -0.2), V(s * 0.34, 0.98, 1.6), 0.06, 'wood#5a3a24');
    b.beam(V(s * 0.6, 0.75, -1.85), V(s * 0.6, 1.05, -1.85), 0.05, 'wood#5a3a24');
  }
  // arched canopy
  for (const s of [-1, 1]) for (const z of [-1.7, -0.2]) b.beam(V(s * 0.6, 0.75, z), V(s * 0.6, 1.9, z), 0.045, 'metal#3a3d42');
  grid(b, 8, 6, (i, j) => {
    const u = i / 8 * 2 - 1, v = j / 6;
    return V(u * 0.68, 1.88 + 0.22 * (1 - u * u), lerp(0.0, -1.9, v));
  }, 'fabric#1f4a7a');
  b.box(-0.58, 0.75, -1.2, 0.58, 0.95, -0.85, 'fabric#8a2a22');
  person(b, { x: 0, y: 0.32, z: -0.1, pose: 'sit', outfit: 'kurta', top: '#e2d8c4', bottom: '#8a8478', head: 'turban', headColor: '#c8a040', h: 1.65, seed });
  passengers(b, [{ x: -0.25, y: 0.45, z: -1.35, ry: Math.PI, pose: 'sit', outfit: 'shirt', top: '#4a6a8a', head: 'hair', h: 1.7, seed: seed + 2 }]);
  beast(b, 'horse', { z: 1.35, s: 0.92, pose: 'walk', coat: '#7a4a2a', seed, cloth: '#a8322a', trim: '#e8c04a', harness: true, detail: 0, walking });
  b.beam(V(0, 1.25, 2.05), V(0, 1.5, 2.1), 0.03, 'paint#c8321e');
  ball(b, 0, 1.55, 2.1, 0.05, 0.09, 0.05, 'fabric#d8361e');
}
function bullockCart(b, { load = 'hay', seed = 6 } = {}) {
  cartBody(b, { z: -1.0, wheelR: 0.66 });
  const r = rng(seed);
  if (load === 'hay') {
    ball(b, 0, 1.3, -1.1, 0.85, 0.6, 1.15, 'thatch#c8a860', { seg: 12, rings: 8 });
    for (let i = 0; i < 160; i++) {
      const a = r() * TAU, l = r() * 2 - 1;
      const p = V(Math.sin(a) * 0.82 * Math.sqrt(1 - l * l * 0.7), 1.3 + Math.cos(a) * 0.55, -1.1 + l * 1.05);
      b.blade(p, p.clone().add(V(0.02, 0, 0.02)), p.clone().add(V((r() - 0.5) * 0.4, (r() - 0.6) * 0.3, (r() - 0.5) * 0.4)), 'thatch#d8b868');
    }
  } else for (let i = 0; i < 9; i++) sack(b, r, (i % 3 - 1) * 0.36, 0.8 + Math.floor(i / 6) * 0.3, -1.5 + (Math.floor(i / 3) % 2) * 0.55, '#d0b070', 0.2);
  for (const s of [-1, 1]) b.beam(V(s * 0.5, 0.8, -0.3), V(s * 0.72, 1.18, 1.55), 0.07, 'wood#5a3a24');
  b.beam(V(-0.8, 1.2, 1.5), V(0.8, 1.2, 1.5), 0.09, 'wood#5a3a24');
  for (const s of [-1, 1]) beast(b, 'cow', { x: s * 0.46, z: 1.1, s: 0.86, pose: 'walk', coat: '#d9d3c6', seed: seed + s });
  person(b, { x: 0.1, y: 0.38, z: -0.15, pose: 'sit', outfit: 'dhoti', top: '#d8cdb4', bottom: '#e8e2d0', head: 'turban', headColor: '#c23a2a', h: 1.65, seed });
}
function camelCart(b, { seed = 9, walking } = {}) {
  cartBody(b, { z: -1.6, wheelR: 0.62, rail: true, bed: 'wood#8a6a44' });
  const r = rng(seed);
  for (let i = 0; i < 8; i++) sack(b, r, (i % 2 ? 0.3 : -0.3), 0.78 + Math.floor(i / 4) * 0.32, -2.3 + (Math.floor(i / 2) % 2) * 0.55, '#b89058', 0.24);
  for (const s of [-1, 1]) b.beam(V(s * 0.46, 0.85, -0.7), V(s * 0.5, 1.55, 0.95), 0.07, 'wood#5a3a24');
  beast(b, 'camel', { z: 0.75, pose: 'walk', seed, coat: '#b58a58', cloth: '#b02a2a', trim: '#e8c04a', cloth2: '#2a5a9a', walking });
  person(b, { x: 0, y: 0.45, z: -0.95, pose: 'sit', outfit: 'kurta', top: '#ded4bc', bottom: '#cabfa6', head: 'turban', headColor: '#e0601e', h: 1.66, seed, beard: '#c8c0b0' });
}
// open horse carriage used in the Petra Siq and Jaipur / Agra streets
function horseCarriage(b, { coat = '#d0c4ac', seed = 4, canopy = '#8a2a22' } = {}) {
  cartBody(b, { z: -1.0, wheelR: 0.55, bed: 'paint#3a2418', rail: false });
  b.box(-0.6, 0.68, -1.85, 0.6, 1.15, -1.72, 'paint#3a2418');
  b.box(-0.55, 0.68, -1.72, 0.55, 0.92, -1.3, `fabric${canopy}`);
  for (const s of [-1, 1]) for (const z of [-1.75, -0.5]) b.beam(V(s * 0.56, 0.7, z), V(s * 0.56, 1.95, z), 0.04, 'metal#2a2a2c');
  grid(b, 6, 4, (i, j) => V((i / 6 * 2 - 1) * 0.64, 1.95 + 0.14 * (1 - (i / 6 * 2 - 1) ** 2), lerp(-0.4, -1.85, j / 4)), `fabric${canopy}`);
  for (const s of [-1, 1]) b.beam(V(s * 0.4, 0.66, -0.3), V(s * 0.3, 0.98, 1.3), 0.055, 'wood#4a2e1c');
  person(b, { x: 0, y: 0.35, z: -0.35, pose: 'sit', outfit: 'thobe', top: '#3a3a42', head: 'shemagh', h: 1.72, seed });
  person(b, { x: -0.2, y: 0.4, z: -1.5, pose: 'sit', outfit: 'shirt', top: '#d8d0c0', head: 'cap', headColor: '#3a5a7a', h: 1.7, seed: seed + 1, skin: '#d8ac8c' });
  beast(b, 'horse', { z: 1.1, s: 0.9, pose: 'walk', coat, seed, cloth: '#2a5a5a', trim: '#e8c04a', harness: true, detail: 0 });
}

/* ====================================================================================
   SHARED SET-PIECE HELPERS for the later places of the pack
   ==================================================================================== */
// f.put a part beside the road: dist is measured from the road edge, side -1 left / 1 right
const placer = (pk) => (name, dist, side, { dz = 0, face = 'road', y = 0, rot = 0, scale = 1 } = {}) => (f) => {
  const s = f.at + dz;
  f.put(`${pk}_${name}`, s, side * (f.half + dist), { face, rot, scale, y: f.roadY(s) - 0.06 + y });
};
// a part as its own mesh so that it can be animated
function liveMesh(f, parts, name, s, d, y, rot = 0) {
  const p = parts[name], m = shadowed(new THREE.Mesh(p.geometry, p.material));
  f.add(m, s, d, { y });
  m.rotation.y = rot;
  return m;
}
// floating things bobbing on water: list of [part, ds, d, rot, speed along the road]
function floaters(f, parts, list, { lift = -0.05 } = {}) {
  const items = list.map(([name, ds, d, rot, v = 0]) => ({ m: liveMesh(f, parts, name, f.at + ds, d, f.level + lift, rot), ds, d, v }));
  let t0 = null;
  return {
    update: ({ t }) => {
      t0 ??= t;
      items.forEach((q, i) => {
        if (q.v) { const p = f.pos(f.at + q.ds + q.v * (t - t0), q.d, 0); q.m.position.x = p.x; q.m.position.z = p.z; }
        q.m.position.y = f.level + lift + 0.04 * Math.sin(t * 1.1 + i * 2.3);
        q.m.rotation.z = 0.012 * Math.sin(t * 0.8 + i);
      });
    },
  };
}
// A camel train on foot: one rigid file on the sand at d, its leader first, walking towards the driver
// (the model's front is +z), at the height of the ground under its middle
function walkers(f, parts, name, d, speed = 1.3) {
  const m = liveMesh(f, parts, name, f.at, d, f.groundY(f.at + 8, d), f.heading(f.at + 8));
  let t0 = null;
  return {
    update: ({ t }) => {
      t0 ??= t;
      const s = f.at - speed * (t - t0);
      m.position.copy(f.pos(s, d, f.groundY(s + 8, d)));
      m.rotation.y = f.heading(s + 8);
    },
  };
}
// a row of people standing or walking: list of person() options
const folk = (b, list) => { for (const o of list) person(b, o); };
// a signboard helper for a place
const boards = (kit) => (text, sub, bg, fg = '#fff6dc', w = 3.2) => kit.sign({ w, h: 0.72, lines: sub ? [{ t: text, size: 0.3 }, { t: sub, size: 0.18, weight: 600 }] : [{ t: text, size: 0.36 }], bg, fg, border: fg, lit: 0.3, wear: 0.9 });

/* ====================================================================================
   AGRA (Uttar Pradesh): the avenue into town, the Taj Ganj bazaar, the red sandstone gate and the
   Taj Mahal across the winter Yamuna from the Mehtab Bagh side, then a riverside village.
   ==================================================================================== */
function partsFor(kit, pk) {
  const parts = {};
  // (a part that holds animals gets light ones for the far chunks)
  const make = (name, fn, extra) => { const [geometry, material] = kit.make(fn); parts[`${pk}_${name}`] = adopt({ geometry, material, ...extra }); };
  const small = (name, fn) => make(name, fn, { detail: true });
  const lod = (name, fn, farFn, extra) => { parts[`${pk}_${name}`] = { ...kit.makeLod(fn, farFn), ...extra }; };
  const mesh = (name) => new THREE.Mesh(parts[`${pk}_${name}`].geometry, parts[`${pk}_${name}`].material);
  return { parts, make, small, lod, mesh };
}
const shadowed = (m) => { m.castShadow = m.receiveShadow = true; return m; };

// Chunks more than a few hundred metres ahead swap to this: the same walls, roofs and windows without
// the joinery, heaped goods and figures that are smaller than a pixel from there. Signs stay.
function farLods(parts, { minArea = 0.05, minTris = 900 } = {}) {
  const tri = new THREE.Triangle();
  for (const p of Object.values(parts)) {
    if (p.lod || p.detail || p.keepFar || !p.geometry) continue;
    const src = p.geometry, pos = src.getAttribute('position');
    if (pos.count / 3 < minTris) continue;
    const groups = src.groups.length ? src.groups : [{ start: 0, count: pos.count, materialIndex: 0 }];
    const keep = [], out = [];
    let at = 0, seen = 0, kept = 0; // surface area of the full model and of what stays
    for (const g of groups) {
      let n = 0;
      for (let i = g.start; i < g.start + g.count; i += 3) {
        tri.a.fromBufferAttribute(pos, i); tri.b.fromBufferAttribute(pos, i + 1); tri.c.fromBufferAttribute(pos, i + 2);
        const area = tri.getArea();
        seen += area;
        if (g.materialIndex === 1 || area >= minArea) { keep.push(i, i + 1, i + 2); n += 3; kept += area; }
      }
      out.push([at, n, g.materialIndex]);
      at += n;
    }
    // (a herd or a camel train is all small facets: thinned out it would not be there at all)
    if (keep.length > pos.count * 0.8 || kept < seen * 0.15) continue;
    const geo = new THREE.BufferGeometry();
    for (const [name, attr] of Object.entries(src.attributes)) {
      const k = attr.itemSize, data = new attr.array.constructor(keep.length * k);
      for (let j = 0; j < keep.length; j++) for (let c = 0; c < k; c++) data[j * k + c] = attr.array[keep[j] * k + c];
      geo.setAttribute(name, new THREE.BufferAttribute(data, k, attr.normalized));
    }
    if (src.groups.length) for (const g of out) geo.addGroup(...g);
    geo.computeBoundingSphere();
    geo.computeBoundingBox();
    p.lod = geo;
  }
}

/* ---------- Taj Mahal and its riverfront terrace ---------- */
function chamferRoof(b, a, c, y, mat) {
  const pts = [[a, a - c], [a - c, a], [-(a - c), a], [-a, a - c], [-a, -(a - c)], [-(a - c), -a], [a - c, -a], [a, -(a - c)]];
  for (let i = 0; i < pts.length; i++) {
    const [px, pz] = pts[i], [qx, qz] = pts[(i + 1) % pts.length];
    b.tri(V(0, y, 0), V(px, y, pz), V(qx, y, qz), mat);
  }
}
function minaret(b, x, y, z) {
  const M = 'marble#f2ede3';
  turned(b, x, y, z, [[4.2, 0], [4.2, 1.2], [3.2, 1.4]], M, { seg: 8 });
  turned(b, x, y + 1.2, z, [[2.9, 0], [2.72, 6], [2.55, 11.6], [2.45, 12], [2.36, 18], [2.22, 24], [2.14, 24.4], [2.04, 30], [1.92, 36]], M, {
    seg: 20, color: (i, j, p) => col(Math.floor((p.y - y) / 1.15) % 4 === 0 ? '#d9d2c4' : '#f4f0e7'),
  });
  for (const [h, r] of [[13, 3.5], [25.6, 3.2], [37.2, 3.0]]) {
    turned(b, x, y + h - 1.1, z, [[r * 0.66, 0], [r * 0.9, 0.7], [r, 1.1], [r, 1.4], [r * 0.62, 1.4]], M, { seg: 16 });
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * TAU;
      b.beam(V(x + Math.sin(a) * r * 0.94, y + h + 0.3, z + Math.cos(a) * r * 0.94), V(x + Math.sin(a) * r * 0.94, y + h + 1.35, z + Math.cos(a) * r * 0.94), 0.14, M);
    }
    turned(b, x, y + h + 1.35, z, [[r * 0.98, 0], [r * 0.98, 0.14], [r * 0.9, 0.14]], M, { seg: 16 });
  }
  chhatri(b, x, y + 38.6, z, { r: 2.0, h: 3.3, stone: M, finial: 'metal#d9b65c', seg: 12 });
}
// red sandstone mosque with three white domes (the mosque and its mirror "jawab" beside the tomb)
function mughalMosque(b, seg = 20) {
  const R = 'stone#b4503a', W = 'marble#efe9de', D = 'stone#8c3a2a';
  b.box(-28, 0, -11, 28, 13.5, 8.4, R);
  for (let i = -3; i <= 3; i++) {
    if (!i) continue;
    const x = i * 7.4;
    archBay(b, { x0: x - 3.7, x1: x + 3.7, y0: 0, y1: 13.5, z: 9, depth: 1.6, wall: R, fill: D, trim: W, trimW: 0.3, sill: 0.3, w: 4.8, apex: 10.6, seg: 10 });
  }
  b.box(-28, 0, 8.4, -25.9, 13.5, 9, R).box(25.9, 0, 8.4, 28, 13.5, 9, R);
  b.box(-6.6, 13.5, 4, 6.6, 18.6, 9.6, R);
  archBay(b, { x0: -6.6, x1: 6.6, y0: 0, y1: 18.6, z: 9.62, depth: 2.4, wall: R, fill: D, trim: W, trimW: 0.5, sill: 0.3, w: 9, apex: 15.8, seg: 14 });
  for (const s of [-1, 1]) b.box(s * 6.6 - 0.35, 0, 8.6, s * 6.6 + 0.35, 19.6, 9.9, W);
  b.box(-28.4, 13.5, -11.4, 28.4, 14.2, 9.2, W);
  parapet(b, -28, -6.6, 14.2, 9, { mat: R, trim: W, h: 1.1, step: 1.2 });
  parapet(b, 6.6, 28, 14.2, 9, { mat: R, trim: W, h: 1.1, step: 1.2 });
  for (const [x, r, h] of [[0, 6.4, 10], [-15.5, 4.6, 7.2], [15.5, 4.6, 7.2]]) {
    turned(b, x, 14.2, -2, [[r * 1.05, 0], [r * 1.05, 2.6], [r * 0.97, 2.9]], W, { seg });
    onion(b, x, 16.9, -2, r, h, W, { seg, finial: 'metal#d9b65c' });
  }
  for (const x of [-28, 28]) for (const z of [-11, 9]) {
    turned(b, x, 0, z, [[2.3, 0], [2.1, 16.5]], R, { seg: 8 });
    turned(b, x, 13.5, z, [[2.6, 0], [2.6, 0.5], [2.1, 0.6]], W, { seg: 8 });
    chhatri(b, x, 16.5, z, { r: 1.9, h: 2.6, stone: W, seg: 10 });
  }
}

function tajMahal(b) {
  const M = 'marble#f4f0e7', M2 = 'marble#e6dfd2', IN = 'marble#bdb4a4', R = 'stone#b25039', RD = 'stone#7e3426';
  const TW = 148, TF = 50, TB = -70, TH = 8.4;
  // the riverfront terrace of red sandstone with its blind arcade
  b.quad(V(TW, -5, TF), V(TW, -5, TB), V(TW, TH, TB), V(TW, TH, TF), R);
  b.quad(V(-TW, -5, TB), V(-TW, -5, TF), V(-TW, TH, TF), V(-TW, TH, TB), R);
  b.quad(V(-TW, TH, TF), V(TW, TH, TF), V(TW, TH, TB), V(-TW, TH, TB), 'stone#a8624a');
  b.box(-TW, -5, TF - 1, TW, 0.8, TF + 0.3, RD);
  const nb = 44, bw = (TW * 2 - 12) / nb;
  for (let i = 0; i < nb; i++) {
    const x = -TW + 6 + i * bw;
    archBay(b, { x0: x, x1: x + bw, y0: 0.8, y1: TH - 0.8, z: TF, depth: 0.5, wall: R, fill: RD, trim: M2, trimW: 0.18, sill: 1.2, w: bw * 0.62, apex: TH - 1.6, seg: 8 });
  }
  b.box(-TW - 0.3, TH - 0.8, TF - 0.6, TW + 0.3, TH, TF + 0.45, M2);
  b.quad(V(-TW + 6, 0.8, TF), V(-TW, 0.8, TF), V(-TW, TH - 0.8, TF), V(-TW + 6, TH - 0.8, TF), R);
  b.quad(V(TW, 0.8, TF), V(TW - 6, 0.8, TF), V(TW - 6, TH - 0.8, TF), V(TW, TH - 0.8, TF), R);
  parapet(b, -TW, TW, TH, TF + 0.2, { mat: R, trim: M2, h: 1.1, step: 1.6, merlon: 'round' });
  for (const s of [-1, 1]) {
    turned(b, s * TW, -5, TF, [[6.2, 0], [5.8, TH + 5 + 5.6]], R, { seg: 8 });
    turned(b, s * TW, TH + 5.4, TF, [[6.6, 0], [6.6, 0.7], [5.6, 0.8]], M2, { seg: 8 });
    for (let k = 0; k < 8; k++) b.at(s * TW, TH, TF, (k * TAU) / 8, () => archBay(b, { x0: -2.2, x1: 2.2, y0: 0, y1: 5, z: 5.45, depth: 0.3, wall: R, fill: RD, trim: M2, trimW: 0.14, w: 2.2, apex: 4, seg: 6 }));
    chhatri(b, s * TW, TH + 6, TF, { r: 4.6, h: 4.6, stone: R, domeMat: M, seg: 12 });
  }
  // the white marble plinth
  const PH = 6.7, P = 48, base = TH + PH;
  b.box(-P, TH, -P - 6, P, base, P - 6, M, { top: true });
  for (let i = 0; i < 16; i++) {
    const x = -P + 1 + i * ((2 * P - 2) / 16);
    archBay(b, { x0: x, x1: x + (2 * P - 2) / 16, y0: TH, y1: base - 0.6, z: P - 5.9, depth: 0.35, wall: M, fill: M2, sill: TH + 0.5, w: 3.6, apex: base - 1.3, seg: 6 });
  }
  b.box(-P - 0.4, base - 0.5, -P - 6.4, P + 0.4, base, P - 5.6, M2);
  b.at(0, 0, -6, 0, () => {
    // the tomb itself: a square with chamfered corners
    const a = 28.5, c = 9, H = 31;
    for (let k = 0; k < 4; k++) {
      b.at(0, base, 0, k * HALF_PI, () => {
        const half = a - c;
        // two tiers of arched alcoves either side of the great arch
        for (const s of [-1, 1]) {
          const x0 = s < 0 ? -half : 11.4, x1 = s < 0 ? -11.4 : half;
          for (const [y0, y1] of [[0, 15], [15, 28.6]]) {
            archBay(b, { x0, x1, y0, y1, z: a, depth: 2.2, wall: M, fill: 'none', reveal: M2, trim: IN, trimW: 0.22, sill: y0 + 0.9, w: (x1 - x0) * 0.72, apex: y1 - 1.3, seg: 10 });
            archBay(b, { x0, x1, y0: y0, y1: y1, z: a - 2.2, depth: 0.3, wall: M2, fill: 'lattice#d8d0c0', trim: IN, trimW: 0.12, sill: y0 + 1.4, w: (x1 - x0) * 0.42, apex: y1 - 3.6, seg: 8 });
          }
          b.quad(V(x0, 28.6, a), V(x1, 28.6, a), V(x1, H, a), V(x0, H, a), M);
        }
        // the pishtaq: tall framed portal with the deep iwan
        b.box(-11.4, 0, a - 4.6, -10.4, 34.5, a + 0.9, M).box(10.4, 0, a - 4.6, 11.4, 34.5, a + 0.9, M);
        archBay(b, { x0: -10.4, x1: 10.4, y0: 0, y1: 34.5, z: a + 0.9, depth: 4.6, wall: M, fill: 'none', reveal: M2, trim: IN, trimW: 0.45, sill: 0.1, w: 15.4, apex: 27.5, seg: 18 });
        archBay(b, { x0: -10.4, x1: 10.4, y0: 0, y1: 13.5, z: a - 3.7, depth: 0.7, wall: M2, fill: 'lattice#cfc6b4', trim: IN, trimW: 0.25, sill: 0.2, w: 6.4, apex: 10.8, seg: 10 });
        archBay(b, { x0: -10.4, x1: 10.4, y0: 13.5, y1: 28, z: a - 3.7, depth: 0.7, wall: M2, fill: 'lattice#cfc6b4', trim: IN, trimW: 0.25, sill: 15, w: 7.4, apex: 24.5, seg: 12 });
        b.box(-11.4, 34.5, a - 0.6, 11.4, 35.3, a + 1.0, M2);
        // inlaid frame band (geometric, no lettering)
        for (let i = 0; i < 22; i++) b.box(-9.9 + i * 0.9, 31.4, a + 0.9, -9.5 + i * 0.9, 33.6, a + 0.96, IN);
        for (const x of [-11.4, 11.4]) {
          turned(b, x, 0, a + 0.9, [[0.5, 0], [0.42, 36], [0.66, 36.6], [0.34, 37.4], [0.56, 38.4], [0.25, 39.4], [0.02, 40.6]], M, { seg: 8 });
        }
      });
      b.at(0, base, 0, k * HALF_PI + Math.PI / 4, () => {
        const d = (2 * a - c) / Math.SQRT2, half = c / Math.SQRT2;
        for (const [y0, y1] of [[0, 15], [15, 28.6]]) {
          archBay(b, { x0: -half, x1: half, y0, y1, z: d, depth: 1.8, wall: M, fill: M2, trim: IN, trimW: 0.2, sill: y0 + 0.9, w: half * 1.35, apex: y1 - 1.6, seg: 10 });
        }
        b.quad(V(-half, 28.6, d), V(half, 28.6, d), V(half, H, d), V(-half, H, d), M);
        for (const x of [-half, half]) turned(b, x, 0, d, [[0.4, 0], [0.34, 33], [0.55, 33.6], [0.28, 34.3], [0.45, 35], [0.02, 36.6]], M, { seg: 7 });
      });
    }
    b.at(0, base + H, 0, 0, () => {
      chamferRoof(b, a, c, 0, M2);
      for (let k = 0; k < 4; k++) b.at(0, 0, 0, k * HALF_PI, () => parapet(b, -(a - c), a - c, 0, a, { mat: M, trim: M2, h: 1.3, step: 1.5 }));
    });
    for (const [x, z] of [[-17, -17], [17, -17], [-17, 17], [17, 17]]) chhatri(b, x, base + H, z, { r: 5, h: 5.6, stone: M, seg: 16 });
    // drum and the great dome
    turned(b, 0, base + H, 0, [[11.4, 0], [11.2, 1.4], [10.2, 1.8], [10.2, 8.2], [10.9, 8.8], [10.9, 9.6], [10, 10]], M, { seg: 32 });
    for (let i = 0; i < 24; i++) b.at(0, base + H + 2.2, 0, (i / 24) * TAU, () => archBay(b, { x0: -1.34, x1: 1.34, y0: 0, y1: 5.6, z: 10.26, depth: 0.12, wall: M, fill: M2, w: 1.6, apex: 4.9, seg: 6 }));
    onion(b, 0, base + H + 10, 0, 10, 22, M, { seg: 40, finial: 'metal#d9b65c' });
  });
  for (const x of [-P + 4, P - 4]) for (const z of [-P - 2, P - 10]) minaret(b, x, base, z);
  for (const s of [-1, 1]) b.at(s * 100, TH, -12, -s * HALF_PI, () => mughalMosque(b, 14));
}

// the great south gate: red sandstone with white framing and its row of little domed kiosks
function darwaza(b) {
  const R = 'stone#b25039', RD = 'stone#7e3426', W = 'marble#efe9de';
  b.box(-21, -1, -9, 21, 23, 0, R);
  for (const s of [-1, 1]) {
    for (const [y0, y1] of [[0, 11], [11, 23]]) {
      archBay(b, { x0: s < 0 ? -21 : 11.5, x1: s < 0 ? -11.5 : 21, y0, y1, z: 1.2, depth: 1.2, wall: R, fill: RD, trim: W, trimW: 0.28, sill: y0 + 0.6, w: 6.2, apex: y1 - 1.6, seg: 12 });
    }
    turned(b, s * 21.4, -1, 0.6, [[2.9, 0], [2.6, 27.5]], R, { seg: 8 });
    turned(b, s * 21.4, 23, 0.6, [[3.2, 0], [3.2, 0.7], [2.6, 0.9]], W, { seg: 8 });
    chhatri(b, s * 21.4, 26.5, 0.6, { r: 2.7, h: 3.4, stone: R, domeMat: W, seg: 12 });
    b.box(s * 11.5 - 0.5, -1, 0, s * 11.5 + 0.5, 30.5, 3, W);
    turned(b, s * 11.5, 30.5, 1.5, [[0.55, 0], [0.4, 1.6], [0.65, 2.2], [0.02, 3.6]], W, { seg: 8 });
  }
  archBay(b, { x0: -11, x1: 11, y0: 0, y1: 29.5, z: 2.4, depth: 6, wall: R, fill: 'none', reveal: R, trim: W, trimW: 0.6, sill: 0.02, w: 15, apex: 23, seg: 22 });
  archBay(b, { x0: -11, x1: 11, y0: 0, y1: 13, z: -3.6, depth: 1.5, wall: RD, fill: 'door#4a2014', trim: W, trimW: 0.3, sill: 0.05, w: 6.5, apex: 10.5, seg: 12 });
  b.quad(V(-11, 13, -3.6), V(11, 13, -3.6), V(11, 29.5, -3.6), V(-11, 29.5, -3.6), RD);
  b.box(-11.6, 29.5, -1, 11.6, 30.4, 2.9, W);
  // white framing band with inlaid flower panels
  for (const x of [-9.6, 9.6]) for (let y = 2; y < 27; y += 2.6) b.box(x - 0.55, y, 2.4, x + 0.55, y + 1.8, 2.47, W);
  for (let x = -9.6; x <= 9.6; x += 2.4) b.box(x - 0.8, 25.4, 2.4, x + 0.8, 27.6, 2.47, W);
  for (let i = 0; i < 11; i++) chhatri(b, -10 + i * 2, 30.4, 1.6, { r: 0.72, h: 1.15, cols: 4, stone: W, seg: 8, base: 0.1 });
  parapet(b, -21, -11.5, 23, 1.3, { mat: R, trim: W, h: 1.2, step: 1 });
  parapet(b, 11.5, 21, 23, 1.3, { mat: R, trim: W, h: 1.2, step: 1 });
}

// an arched town gate spanning the road, at the mouth of the old quarter
function townGate(b, sign, half) {
  const R = 'stone#b25039', W = 'marble#eee6d8', w = half + 1.6;
  for (const s of [-1, 1]) {
    b.box(s * w, -1, -1.4, s * (w + 2.6), 7.4, 1.4, R);
    for (const z of [-1.41, 1.41]) b.at(s * (w + 1.3), 0, 0, z > 0 ? 0 : Math.PI, () => archBay(b, { x0: -1.3, x1: 1.3, y0: 0, y1: 7.4, z: 1.41, depth: 0.25, wall: R, fill: 'stone#8c3a2a', trim: W, trimW: 0.1, sill: 0.6, w: 1.4, apex: 5.2, seg: 10 }));
    chhatri(b, s * (w + 1.3), 8.6, 0, { r: 1.1, h: 1.6, stone: R, domeMat: W, seg: 10 });
  }
  // the pointed cusped arch over the carriageway
  const pts = archPts(0, 0, w * 2, 3.6, 7.3, 'cusped', 28);
  for (const z of [-1.4, 1.4]) {
    for (let i = 1; i < pts.length - 2; i++) {
      const [ax, ay] = pts[i], [bx, by] = pts[i + 1];
      if (bx - ax > 0.003) {
        const q = [V(ax, ay, z), V(bx, by, z), V(bx, 8.6, z), V(ax, 8.6, z)];
        if (z > 0) b.quad(...q, R); else b.quad(q[1], q[0], q[3], q[2], R);
      }
    }
  }
  for (let i = 1; i < pts.length - 2; i++) {
    const [ax, ay] = pts[i], [bx, by] = pts[i + 1];
    b.quad(V(ax, ay, -1.4), V(bx, by, -1.4), V(bx, by, 1.4), V(ax, ay, 1.4), 'stone#8c3a2a', { double: true });
  }
  b.box(-w - 2.8, 8.6, -1.6, w + 2.8, 9.1, 1.6, W);
  parapet(b, -w - 2.6, w + 2.6, 9.1, 1.5, { mat: R, trim: W, step: 0.8 });
  b.sign(sign, 0, 7.95, 1.44, { width: 3.4, back: false });
  b.at(0, 0, 0, Math.PI, () => b.sign(sign, 0, 7.95, 1.44, { width: 3.4, back: false }));
}

// a narrow old-town house: open shop below, jharokha and carved railings above
function haveli(b, v, sign, r) {
  const w = [7.4, 6.6, 7.8, 6.2][v], d = 7, x0 = -w / 2, x1 = w / 2, zf = d / 2;
  const tone = ['#e8cfa0', '#d99a62', '#e3b7a4', '#b9c9b8'][v], wall = `plaster${tone}`, side = `plaster${hex(shade(tone, 0.84))}`;
  const trim = v === 1 ? 'paint#f0e4c8' : 'paint#f4ead6', wood = ['wood#3f7a72', 'wood#6a3a22', 'wood#8a2a22', 'wood#3a5a8a'][v];
  const floors = v === 3 ? 2 : 3, gf = 3.3, fh = 3.0, H = gf + (floors - 1) * fh;
  b.box(x0, -1.6, -zf, x1, 0.25, zf + 0.05, 'stone#a89a86');
  // ground floor: two open shop mouths and a doorway between plastered piers
  const bays = w / 3;
  for (let i = 0; i < 3; i++) {
    const a = x0 + i * bays, door = i === (v % 3);
    archBay(b, {
      x0: a, x1: a + bays, y0: 0.25, y1: gf, z: zf, type: door ? 'cusped' : 'flat', w: bays * (door ? 0.55 : 0.86), sill: 0.27, apex: door ? 2.75 : 2.62,
      depth: door ? 0.3 : 0.7, wall: { l: 'plaster', c: tone, glow: 0.14 }, fill: door ? `door${['#3f7a72', '#7a4a2a', '#8a3a2a', '#3a5a8a'][v]}` : 'shop', trim: door ? trim : null,
    });
  }
  // the stock spills to the front of each open shop: cloth hung from the lintel, bolts, jars and sacks
  for (let i = 0; i < 3; i++) {
    if (i === (v % 3)) continue;
    const a = x0 + i * bays, kind = (v + i) % 3, tones = ['#c2244a', '#1f7a8a', '#e8a018', '#6a2a7a', '#2a7a3a', '#d8581a', '#e8dcc0'];
    b.box(a + 0.2, 0.25, zf - 0.35, a + bays - 0.2, 0.75, zf + 0.12, 'wood#6a4428');
    if (kind === 0) {
      for (let k = 0; k < 5; k++) drape(b, a + 0.22 + k * (bays - 0.5) / 4.6, 1.25 + 0.2 * (k % 2), 2.55, zf - 0.09, 0.3, tones[(k + v * 2 + i) % 7], k + v);
      for (let k = 0; k < 8; k++) b.box(a + 0.3 + (k % 4) * (bays - 0.7) / 4, 0.75 + Math.floor(k / 4) * 0.11, zf - 0.28, a + 0.3 + (k % 4) * (bays - 0.7) / 4 + 0.34, 0.85 + Math.floor(k / 4) * 0.11, zf + 0.06, `fabric${tones[(k + i) % 7]}`);
    } else if (kind === 1) {
      for (let k = 0; k < 6; k++) turned(b, a + 0.38 + k * (bays - 0.75) / 5, 0.75, zf - 0.1, [[0.09, 0], [0.15, 0.1], [0.14, 0.26], [0.07, 0.3], [0.09, 0.34]], `metal${['#c8a050', '#b86a38', '#c8c4b8'][k % 3]}`, { seg: 8 });
      for (let k = 0; k < 4; k++) turned(b, a + 0.45 + k * (bays - 0.9) / 3, 1.55, zf - 0.3, [[0.03, 0], [0.12, 0.05], [0.11, 0.2], [0.02, 0.24]], `metal${['#c8a050', '#b86a38'][k % 2]}`, { seg: 7 });
    } else {
      for (let k = 0; k < 4; k++) sack(b, r, a + 0.45 + k * (bays - 0.9) / 3, 0.75, zf - 0.1, ['#c8341a', '#e8a81a', '#8a5a1a', '#6a7a2a'][(k + v) % 4], 0.17);
      for (let k = 0; k < 7; k++) b.box(a + 0.3 + k * (bays - 0.6) / 7, 2.15, zf - 0.14, a + 0.3 + k * (bays - 0.6) / 7 + 0.17, 2.55, zf - 0.08, `paint${tones[(k * 3 + i) % 7]}`);
    }
  }
  // awning or tin shade
  if (v % 2 === 0) awning(b, x0 + 0.1, x1 - 0.1, gf - 0.05, zf, 1.15, `fabric${['#c2482a', '#2a5a8a', '#4a7a3a', '#c89020'][v]}`, { poles: false, drop: 0.5 });
  else b.quad(V(x0, gf - 0.45, zf + 1.1), V(x1, gf - 0.45, zf + 1.1), V(x1, gf - 0.02, zf), V(x0, gf - 0.02, zf), 'metal#9aa0a4', { double: true });
  if (sign) b.sign(sign, 0, gf + 0.3, zf + 0.09, { width: Math.min(w * 0.62, 4), back: true, edge: 'paint#2a2a2a' });
  // upper floors
  for (let f = 1; f < floors; f++) {
    const y = gf + (f - 1) * fh, three = w / 3;
    for (let i = 0; i < 3; i++) {
      const a = x0 + i * three;
      if (f === 1 && i === 1) { b.quad(V(a, y, zf), V(a + three, y, zf), V(a + three, y + fh, zf), V(a, y + fh, zf), wall); continue; }
      archBay(b, { x0: a, x1: a + three, y0: y, y1: y + fh, z: zf, type: f === 1 ? 'cusped' : 'pointed', w: three * 0.52, sill: y + 0.75, apex: y + 2.55, depth: 0.18, wall, fill: i % 2 ? 'window' : `shutters${['#4a8a7a', '#8a5a34', '#9a3a30', '#4a6a9a'][v]}`, trim, trimW: 0.09 });
    }
    b.box(x0 - 0.05, y - 0.08, zf - 0.02, x1 + 0.05, y + 0.1, zf + 0.12, trim);
  }
  jharokha(b, 0, gf + 0.55, zf, { w: Math.min(2.3, w * 0.34), h: 2.0, out: 0.7, wall: `plaster${hex(shade(tone, 1.07))}`, trim, roof: v % 2 ? 'bangla' : 'dome' });
  // a balcony with a carved railing on the top floor
  if (floors === 3) {
    const y = gf + fh;
    b.box(x0 + 0.15, y - 0.12, zf, x1 - 0.15, y + 0.02, zf + 0.7, trim, { bottom: true });
    b.railing(V(x0 + 0.2, y, zf + 0.66), V(x1 - 0.2, y, zf + 0.66), 0.85, wood, { gap: 0.2, post: 0.04 });
    for (let x = x0 + 0.4; x < x1 - 0.2; x += 1.3) b.box(x - 0.06, y - 0.42, zf, x + 0.06, y - 0.12, zf + 0.4, wood, { bottom: true });
  }
  b.quad(V(x1, 0.25, zf), V(x1, 0.25, -zf), V(x1, H, -zf), V(x1, H, zf), side);
  b.quad(V(x0, 0.25, -zf), V(x0, 0.25, zf), V(x0, H, zf), V(x0, H, -zf), side);
  b.quad(V(x1, 0.25, -zf), V(x0, 0.25, -zf), V(x0, H, -zf), V(x1, H, -zf), side);
  b.quad(V(x0, H, zf), V(x1, H, zf), V(x1, H, -zf), V(x0, H, -zf), 'concrete#b8ac9a');
  parapet(b, x0, x1, H, zf, { mat: wall, trim, h: 0.95, merlon: v % 2 ? 'round' : null });
  // life on the flat roof: water tank, washing line, a bit of a room
  turned(b, w * 0.25, H, -1.5, [[0.55, 0], [0.55, 1.05], [0.42, 1.18], [0.01, 1.22]], 'paint#1d1d20', { seg: 10 });
  if (v % 2) { b.beam(V(x0 + 0.6, H, 0.6), V(x0 + 0.6, H + 2, 0.6), 0.05, 'metal#777777').beam(V(x0 + 3.4, H, 0.6), V(x0 + 3.4, H + 2, 0.6), 0.05, 'metal#777777'); flagLine(b, V(x0 + 0.6, H + 1.95, 0.6), V(x0 + 3.4, H + 1.95, 0.6), { n: 5, sag: 0.12, size: 0.8, colors: ['#e8e0d0', '#c2386a', '#2a6a9a', '#e0a020', '#3a8a6a'] }); }
  else chhatri(b, x0 + 1.4, H, zf - 1.4, { r: 0.95, h: 1.5, cols: 4, stone: wall, seg: 10 });
  // potted plant and a meter box by the door
  b.box(x0 + 0.15, 1.3, zf, x0 + 0.55, 1.85, zf + 0.14, 'metal#6a7078');
}

function villageHouseIN(b, v, r) {
  const w = v ? 7 : 9, wall = v ? 'brick#c98c70' : 'plaster#d9c7a0';
  b.box(-w / 2 - 0.3, -1.2, -3.3, w / 2 + 0.3, 0.25, 3.6, 'stone#a89478');
  for (let i = 0; i < 3; i++) {
    const a = -w / 2 + (i * w) / 3;
    archBay(b, { x0: a, x1: a + w / 3, y0: 0.25, y1: 3.2, z: 3, type: i === 1 ? 'pointed' : 'flat', w: i === 1 ? 1.25 : 1.0, sill: i === 1 ? 0.27 : 1.2, apex: i === 1 ? 2.5 : 2.3, depth: 0.2, wall, fill: i === 1 ? 'door#2a6a8a' : 'shutters#3a7a5a', trim: 'paint#e8dcc0' });
  }
  b.quad(V(w / 2, 0.25, 3), V(w / 2, 0.25, -3), V(w / 2, 3.2, -3), V(w / 2, 3.2, 3), wall);
  b.quad(V(-w / 2, 0.25, -3), V(-w / 2, 0.25, 3), V(-w / 2, 3.2, 3), V(-w / 2, 3.2, -3), wall);
  b.quad(V(w / 2, 0.25, -3), V(-w / 2, 0.25, -3), V(-w / 2, 3.2, -3), V(w / 2, 3.2, -3), wall);
  for (const s of [-1, 1]) b.at(s * (w / 2 + 0.012), 0, 0, s * HALF_PI, () => { for (const x of [-1.9, 0.9]) b.opening(x, 1.25, x + 0.9, 2.3, 0, 'shutters#3a7a5a', { wall, frame: 'paint#e8dcc0', depth: 0.03 }); });
  b.quad(V(-w / 2, 3.2, 3), V(w / 2, 3.2, 3), V(w / 2, 3.2, -3), V(-w / 2, 3.2, -3), 'concrete#b09a80');
  parapet(b, -w / 2, w / 2, 3.2, 3, { mat: wall, h: 0.6, merlon: v ? 'square' : null });
  for (let i = 0; i < 5; i++) pot(b, -w / 2 + 0.7 + i * 0.5, 0.25, 3.35, 0.55 + r() * 0.3, '#9a4e2c');
  // a charpoy, the rope-strung cot of the north Indian yard
  b.at(w / 2 - 1.4, 0, 4.9, 0.3, () => {
    for (const x of [-0.45, 0.45]) for (const z of [-0.95, 0.95]) b.beam(V(x, 0, z), V(x, 0.52, z), 0.07, 'wood#7a5232');
    for (const x of [-0.45, 0.45]) b.beam(V(x, 0.46, -0.95), V(x, 0.46, 0.95), 0.06, 'wood#8a6238');
    for (const z of [-0.95, 0.95]) b.beam(V(-0.45, 0.46, z), V(0.45, 0.46, z), 0.06, 'wood#8a6238');
    for (let z = -0.85; z < 0.9; z += 0.13) b.beam(V(-0.45, 0.46, z), V(0.45, 0.46, z), 0.04, 'fabric#d8caa0');
  });
}
// stacked dung cakes drying under a straw cap (bitaura)
function dungStack(b, r) {
  turned(b, 0, -0.1, 0, [[1.25, 0], [1.2, 0.5], [0.95, 1.1], [0.55, 1.6]], 'thatch#5a4630', { seg: 16 });
  for (let k = 0; k < 8; k++) {
    const y = 0.12 + k * 0.19, rad = 1.24 - k * 0.095, n = Math.round(rad * 18);
    for (let i = 0; i < n; i++) { const a = (i / n) * TAU + k * 0.3; ball(b, Math.sin(a) * rad, y, Math.cos(a) * rad, 0.17, 0.085, 0.17, `fabric${['#6a5236', '#7a6040', '#5a4630'][(r() * 3) | 0]}`, { seg: 6, rings: 3 }); }
  }
  turned(b, 0, 1.55, 0, [[0.8, 0], [0.35, 0.45], [0.02, 0.85]], 'thatch#c8aa6a', { seg: 14 });
}
// a Mughal charbagh quarter: raised walks, a water channel with little jets, clipped beds
function charbagh(b, r) {
  const S = 'stone#b96a50', L = 'stone#d8c6ae';
  b.box(-18, -1, -12, 18, 0.12, -11, S).box(-18, -1, 11, 18, 0.12, 12, S);
  b.box(-1.6, -1, -12, 1.6, 0.16, 12, L);
  b.box(-0.55, 0.14, -11, 0.55, 0.18, 11, 'glass#6a9ab8');
  b.box(-0.85, 0.16, -11, -0.6, 0.34, 11, S).box(0.6, 0.16, -11, 0.85, 0.34, 11, S);
  for (let z = -9.5; z <= 9.5; z += 2.4) { turned(b, 0, 0.18, z, [[0.09, 0], [0.04, 0.12]], 'metal#c8a860', { seg: 6 }); tube(b, [V(0, 0.3, z), V(0, 0.85, z + 0.06), V(0, 1.05, z + 0.25), V(0, 0.7, z + 0.55)], [0.018, 0.02, 0.018, 0.008], { l: 'glass', c: '#dff0f8' }, { seg: 4, cap: false }); }
  for (const s of [-1, 1]) for (const z of [-6, 5.5]) {
    const cx = s * 9;
    for (const [dx, dz, w, d] of [[0, -4.2, 13, 0.4], [0, 4.2, 13, 0.4], [-6.3, 0, 0.4, 8], [6.3, 0, 0.4, 8]]) b.box(cx + dx - w / 2, -0.2, z + dz - d / 2, cx + dx + w / 2, 0.38, z + dz + d / 2, 'leaf#3f6a2a');
    for (let i = 0; i < 130; i++) {
      const x = cx + (r() - 0.5) * 11.6, zz = z + (r() - 0.5) * 7.4, star = Math.abs(x - cx) + Math.abs(zz - z) < 3.6;
      ball(b, x, 0.16 + r() * 0.06, zz, 0.2, 0.15, 0.2, star ? (r() < 0.5 ? 'leaf#d8481e' : 'leaf#e8a018') : 'leaf#5a8a34', { seg: 5, rings: 3 });
    }
    turned(b, cx, 0, z, [[0.28, 0], [0.22, 0.7], [0.55, 1.0], [0.5, 1.06]], L, { seg: 10 });
    tuftCloud(b, r, V(cx, 1.3, z), 0.45, 0.3, 0.45, 26, 0.3, ['leaf#4a7a2a', 'leaf#c8386a'], 0.2);
  }
}
// a small wooden river boat with its boatman standing to the pole
function countryBoat(b, { boatman = true, hull = '#6a4a30', riders = 0 } = {}) {
  b.hull(0, 0, 0, 7.2, 1.7, 0.45, `wood${hull}`, { sheer: 0.55, rim: 'wood#3a2618' });
  for (const x of [-1.2, 0.2, 1.4]) b.box(x, 0.34, -0.72, x + 0.22, 0.4, 0.72, 'wood#a08258', { bottom: true });
  if (boatman) { person(b, { x: -2.6, y: 0.42, z: 0, ry: Math.PI / 2, outfit: 'dhoti', top: '#d8d4c8', bottom: '#cabf9e', head: 'turban', headColor: '#c8b898', h: 1.66, tail: false }); b.beam(V(-2.3, 1.55, 0.34), V(-3.8, -1.2, 0.8), 0.06, 'wood#b59a62'); }
  for (let i = 0; i < riders; i++) person(b, { x: 0.2 + i * 1.1, y: 0.05, z: 0, ry: Math.PI / 2, pose: 'sit', outfit: i % 2 ? 'sari' : 'shirt', top: i % 2 ? '#c8326a' : '#4a6a9a', bottom: '#3a5a4a', head: i % 2 ? 'odhni' : 'hair', headColor: '#d8a018', h: 1.62, seed: 20 + i });
}

function agraSigns(kit) {
  const s = (text, sub, bg, fg = '#fff6dc', w = 3.6) => kit.sign({ w, h: 0.72, lines: sub ? [{ t: text, size: 0.3 }, { t: sub, size: 0.18, weight: 600 }] : [{ t: text, size: 0.36 }], bg, fg, border: fg, lit: 0.3, wear: 0.9 });
  return {
    shops: [s('पेठा भंडार', 'AGRA PETHA', '#8a1f1f'), s('ताज मार्बल कला', 'MARBLE INLAY', '#1c4a6a'), s('साड़ी महल', 'SAREE CENTRE', '#7a1a5a'), s('मसाले · चाय', 'SPICES & TEA', '#2a5a2a'),
      s('मिठाई घर', 'SWEETS · LASSI', '#9a5a12'), s('चमड़ा जूते', 'LEATHER SHOES', '#3a2a1a')],
    petha: s('पेठा भंडार', 'ताजा अंगूरी पेठा', '#8a1f1f', '#ffe28a', 3),
    marble: s('संगमरमर कारीगर', 'PIETRA DURA WORKSHOP', '#20303a', '#f0e6d0', 3),
    chai: s('चाय', 'कुल्हड़ वाली', '#7a3a12', '#ffe9b0', 1.8),
    gate: s('ताज गंज', 'TAJ GANJ', '#10513a', '#ffffff', 3.4),
  };
}

async function agraInit(assets, kit) {
  await herd(kit, ['cow', ZEBU], ['cow', { ...ZEBU, lie: true }], ['buffalo', RIVER], ['horse'], ['camel'], ['monkey'], ['peacock'], ['peacock', { fan: true }]);
  const { parts, make, small, lod } = partsFor(kit, 'ag');
  const sg = agraSigns(kit);
  const halfRoad = 3.75;
  lod('ashoka', (b) => ashoka(b, rng(12)), (b) => ashoka(b, rng(12), 1));
  make('bouga', (b) => { const r = rng(5); tuftCloud(b, r, V(0, 0.9, 0), 1.2, 0.85, 1.2, 190, 0.24, ['leaf#d5247a', 'leaf#e8489a', 'leaf#4a7a2c', 'leaf#3e6a26'], 0.2); });
  small('mustard', (b) => flowerTuft(b, rng(8), { heads: ['leaf#f4d40a', 'leaf#ffe52a'], h: 0.95, n: 12, size: 0.085 }));
  small('marigold', (b) => flowerTuft(b, rng(9), { heads: ['leaf#f28a0a', 'leaf#f8b018'], h: 0.4, n: 14, size: 0.09 }));
  await kit.breathe();
  for (let v = 0; v < 4; v++) { make(`haveli${v}a`, (b) => haveli(b, v, sg.shops[v], rng(30 + v))); make(`haveli${v}b`, (b) => haveli(b, v, sg.shops[(v + 3) % 6], rng(40 + v))); await kit.breathe(); }
  make('village0', (b) => villageHouseIN(b, 0, rng(3)));
  make('village1', (b) => villageHouseIN(b, 1, rng(4)));
  make('dung', (b) => dungStack(b, rng(7)));
  // traffic and parked vehicles
  const flip = (fn) => (b) => b.at(0, 0, 0, Math.PI, () => fn(b));
  make('autoT', flip((b) => autoRickshaw(b)));
  make('autoT2', flip((b) => autoRickshaw(b, { body: '#1c6a3a', hood: '#e8e2c8', riders: 2 })));
  make('rickT', flip((b) => cycleRickshaw(b, { passenger: true })));
  make('tongaT', flip((b) => tonga(b, { walking: true })));
  make('camelT', flip((b) => camelCart(b, { walking: true })));
  make('auto', (b) => autoRickshaw(b, { riders: 0 }));
  await kit.breathe();

  make('chai', (b) => {
    const r = rng(1);
    b.box(-1.3, 0, -0.5, 1.3, 0.9, 0.3, 'wood#6a4428');
    b.box(-1.35, 0.9, -0.55, 1.35, 0.96, 0.36, 'metal#b9bcc0');
    turned(b, -0.5, 0.96, -0.1, [[0.14, 0], [0.19, 0.1], [0.15, 0.26], [0.06, 0.3], [0.05, 0.34]], 'metal#c8ccd0', { seg: 10 });
    tube(b, [V(-0.34, 1.08, -0.1), V(-0.2, 1.18, -0.1), V(-0.14, 1.28, -0.1)], [0.035, 0.022, 0.012], 'metal#c8ccd0', { seg: 5 });
    for (let i = 0; i < 12; i++) turned(b, 0.1 + (i % 6) * 0.17, 0.96, -0.24 + Math.floor(i / 6) * 0.22, [[0.035, 0], [0.055, 0.09]], 'paint#b8623a', { seg: 7 });
    b.cyl(-1.0, 0.96, -0.1, 0.2, 0.2, 0.12, 'metal#3a3a3c').dome(-1.0, 1.08, -0.1, 0.12, { l: 'paint', c: '#ff8a20', glow: 2.4 }, { h: 0.05, seg: 8, steps: 2 });
    for (const x of [-1.45, 1.45]) b.beam(V(x, 0, -1.5), V(x, 2.45, -1.5), 0.07, 'wood#5a3a22');
    b.quad(V(-1.75, 2.1, 0.8), V(1.75, 2.1, 0.8), V(1.75, 2.55, -1.6), V(-1.75, 2.55, -1.6), 'metal#8a7a68', { double: true });
    b.sign(sg.chai, 0, 2.25, 0.82, { width: 1.8 });
    // bench with two customers
    b.box(0.4, 0.4, 1.0, 2.6, 0.48, 1.4, 'wood#7a5232', { bottom: true });
    for (const x of [0.5, 2.5]) b.box(x - 0.05, 0, 1.05, x + 0.05, 0.4, 1.35, 'wood#5a3a22');
    for (let i = 0; i < 5; i++) heap(b, r, -1.1 + i * 0.5, 0.96, 0.2, ['#d8a028', '#c8701a'][i % 2], 0.1, 8, 0.045);
  });
  make('petha', (b) => {
    const r = rng(2);
    stall(b, r, { w: 2.8, goods: 'sweets', colors: ['#f4efe0', '#e8b820', '#d87820', '#c8e088', '#f4efe0'], cloth: '#a82a22', vendor: { outfit: 'kurta', top: '#f0e8d8', bottom: '#e8e0d0', head: 'topi', headColor: '#eee' , beard: '#2a2018'} });
    b.sign(sg.petha, 0, 2.9, 0.7, { width: 2.9 });
  });
  make('marbleshop', (b) => {
    const r = rng(3);
    b.box(-2.4, -0.3, -1.6, 2.4, 0.12, 1.2, 'stone#b8a890');
    b.box(-2.4, 0.12, -1.7, 2.4, 2.9, -1.55, 'plaster#d8c8a8');
    for (let k = 0; k < 3; k++) {
      b.box(-2.2, 0.8 + k * 0.62, -1.55, 2.2, 0.86 + k * 0.62, -1.2, 'wood#6a4428');
      for (let i = 0; i < 8; i++) {
        const x = -1.9 + i * 0.54, y = 0.86 + k * 0.62;
        if ((i + k) % 3 === 0) { turned(b, x, y, -1.36, [[0.12, 0], [0.09, 0.14], [0.13, 0.26], [0.05, 0.34], [0.01, 0.4]], 'marble#f2eee6', { seg: 10 }); }
        else {
          b.at(x, y + 0.2, -1.42, 0, () => {
            ball(b, 0, 0, 0, 0.19, 0.19, 0.02, 'marble#f4f1ea', { seg: 12, rings: 4 });
            for (let p = 0; p < 6; p++) { const a = (p / 6) * TAU; ball(b, Math.cos(a) * 0.09, Math.sin(a) * 0.09, 0.022, 0.03, 0.03, 0.006, `paint${['#a8242a', '#1f6a4a', '#1a3a8a', '#d89018'][(i + k) % 4]}`, { seg: 6, rings: 3 }); }
          });
        }
      }
    }
    // the craftsman at work on a table top, seated on the floor
    turned(b, 0.2, 0.12, 0.2, [[0.55, 0], [0.55, 0.22], [0.5, 0.24]], 'marble#f4f1ea', { seg: 20 });
    for (let i = 0; i < 40; i++) { const a = (i / 40) * TAU, rr = i % 2 ? 0.36 : 0.22; ball(b, 0.2 + Math.cos(a) * rr, 0.365, 0.2 + Math.sin(a) * rr, 0.028, 0.008, 0.028, `paint${['#a8242a', '#1f6a4a', '#1a3a8a', '#d89018'][i % 4]}`, { seg: 6, rings: 3 }); }
    b.sign(sg.marble, 0, 3.3, -1.5, { width: 3.2 });
    awning(b, -2.6, 2.6, 2.9, -1.55, 1.9, 'fabric#c8a060', { drop: 0.35 });
  });
  make('saree', (b) => {
    const r = rng(4), silks = ['#c8246a', '#e88a12', '#14807a', '#6a2a9a', '#c22a22', '#e8c020', '#1f4aa0'];
    stall(b, r, { w: 2.6, goods: 'cloth', colors: silks, cloth: '#2a4a8a', vendor: { pose: 'stand', outfit: 'kurta', top: '#c8d0d8', bottom: '#e8e2d0', head: 'hair' } });
    // lengths of silk hung from a bamboo pole
    b.beam(V(-2.6, 2.4, -0.2), V(-1.45, 2.4, -0.2), 0.05, 'wood#a98a52').beam(V(-2.55, 0, -0.2), V(-2.55, 2.4, -0.2), 0.05, 'wood#a98a52');
    for (let i = 0; i < 4; i++) drape(b, -2.56 + i * 0.28, 0.5, 2.38, -0.2 + (i % 2) * 0.03, 0.27, silks[i], i);
  });
  make('spice', (b) => {
    const r = rng(5);
    stall(b, r, { w: 2.6, goods: 'spice', colors: ['#c22a1a', '#e8a81a', '#8a5a1a', '#5a6a2a', '#d8661a', '#e8d8b0'], cloth: '#3a6a3a', vendor: { outfit: 'kurta', top: '#8a9ab0', bottom: '#e0d8c8', head: 'turban', headColor: '#2a5a8a', beard: '#3a2a20' } });
    for (let i = 0; i < 5; i++) sack(b, r, -1.3 + i * 0.66, 0, 0.82, ['#c22a1a', '#e8a81a', '#a86a1a', '#6a7a2a', '#d8661a'][i], 0.24);
  });
  make('flowers', (b) => {
    const r = rng(6);
    stall(b, r, { w: 2.4, goods: 'flowers', colors: ['#f08a0a', '#f8c018', '#d8243a', '#f4f0e4'], cloth: '#6a2a6a', vendor: { outfit: 'sari', top: '#1a6a4a', bottom: '#c22a3a', head: 'odhni', headColor: '#c22a3a' } });
    // marigold garlands hanging from a pole
    b.beam(V(-1.5, 2.15, 0.45), V(1.5, 2.15, 0.45), 0.05, 'wood#a98a52');
    for (let i = 0; i < 13; i++) {
      const x = -1.36 + i * 0.226, n = 10 + (i % 3) * 3;
      for (let k = 0; k < n; k++) ball(b, x + Math.sin(k) * 0.012, 2.1 - k * 0.075, 0.47, 0.052, 0.045, 0.052, `leaf${i % 4 === 3 ? '#f4f0e4' : k % 7 === 6 ? '#d8243a' : i % 2 ? '#f8b012' : '#f07a0a'}`, { seg: 6, rings: 3 });
    }
    for (let i = 0; i < 4; i++) { turned(b, -1.2 + i * 0.8, 0, 0.9, [[0.2, 0], [0.3, 0.3], [0.33, 0.32]], 'thatch#b89058', { seg: 12 }); heap(b, r, -1.2 + i * 0.8, 0.24, 0.9, ['#f08a0a', '#f8c018', '#d8243a', '#f07a0a'][i], 0.27, 34, 0.055); }
  });
  make('pots', (b) => {
    const r = rng(7);
    for (let k = 0; k < 4; k++) for (let i = 0; i < 9 - k * 2; i++) pot(b, -2 + i * 0.5 + k * 0.5, k * 0.37, r() * 0.1 - k * 0.04, 1, ['#a5532e', '#b8623a', '#9a4a2a'][(r() * 3) | 0]);
    for (let i = 0; i < 6; i++) pot(b, -1.8 + i * 0.66 + r() * 0.2, 0, 0.7, 0.75 + r() * 0.5, '#a5532e');
  });
  make('sugar', (b) => {
    cartBody(b, { wheelR: 0.45, bed: 'paint#1f6a5a', rail: false });
    b.box(-0.5, 0.6, -0.85, 0.5, 1.05, 0.5, 'paint#c8442a');
    wheel(b, -0.2, 1.45, -0.2, 0.42, { tyre: 'metal#c8a830', rim: 'metal#c8a830', spokes: 6, w: 0.07 });
    b.cyl(0.25, 1.05, -0.2, 0.14, 0.14, 0.45, 'metal#b8bcc0');
    for (let i = 0; i < 4; i++) turned(b, -0.35 + i * 0.22, 1.05, 0.34, [[0.05, 0], [0.065, 0.16]], 'glass#c8d880', { seg: 8 });
    for (let i = 0; i < 22; i++) { const x = 0.62 + (i % 4) * 0.06, z = -0.8 + i * 0.045; b.beam(V(x + 0.2, 0, z), V(x - 0.12, 2.1 + (i % 3) * 0.12, z - 0.05), 0.04, i % 2 ? 'leaf#9a8a3a' : 'leaf#b8a448'); }
    b.beam(V(-0.75, 0, -0.7), V(-0.75, 2.3, -0.7), 0.05, 'metal#777').beam(V(0.75, 0, 0.6), V(0.75, 2.3, 0.6), 0.05, 'metal#777');
    b.quad(V(-1, 2.3, 0.75), V(1, 2.3, 0.75), V(1, 2.5, -0.9), V(-1, 2.5, -0.9), 'fabric#d8a020', { double: true });
  });
  make('barber', (b) => {
    const r = rng(8);
    tube(b, [V(0, -0.2, -1), V(0.1, 1.6, -1.05), V(-0.15, 3.0, -0.9)], [0.34, 0.26, 0.2], 'bark#7a6a54', { seg: 9 });
    for (const q of [V(-1.8, 4.4, -0.6), V(1.6, 4.8, -1.2), V(0.1, 5.6, -0.3)]) { tube(b, [V(-0.1, 2.9, -0.95), q.clone().multiplyScalar(0.6).setY(3.9), q], [0.16, 0.09, 0.03], 'bark#7a6a54', { seg: 5 }); tuftCloud(b, r, q, 1.8, 1.1, 1.8, 170, 0.34, ['leaf#4a7a2a', 'leaf#5e8a32', 'leaf#3d6a24'], 0.4); }
    b.box(-0.3, 1.25, -0.72, 0.3, 2.0, -0.68, 'glass#a8c4d4'); b.box(-0.36, 1.2, -0.74, 0.36, 2.06, -0.71, 'wood#6a3a22');
    b.box(-0.3, 0.45, 0.1, 0.3, 0.52, 0.65, 'wood#8a2a22', { bottom: true }).box(-0.3, 0.52, 0.62, 0.3, 1.2, 0.68, 'wood#8a2a22');
    for (const x of [-0.26, 0.26]) for (const z of [0.14, 0.62]) b.beam(V(x, 0, z), V(x, 0.45, z), 0.05, 'wood#5a3a22');
  });
  make('souvenir', (b) => {
    const r = rng(9);
    stall(b, r, { w: 2.4, goods: 'pots', colors: ['#f0ece0', '#c8b898', '#2a5a7a'], cloth: '#8a5a2a', vendor: { outfit: 'shirt', top: '#3a7a9a', bottom: '#2a2a34', head: 'cap', headColor: '#d8d0c0' } });
    for (let i = 0; i < 3; i++) turned(b, -0.8 + i * 0.8, 0.88, 0.3, [[0.14, 0], [0.11, 0.1], [0.14, 0.2], [0.05, 0.28], [0.005, 0.36]], 'marble#f4f1ea', { seg: 10 });
  });
  make('autostand', (b) => {
    for (const [x, ry] of [[-3.3, 0.25], [0, -0.1], [3.2, 0.15]]) b.at(x, 0, 0, ry, () => autoRickshaw(b, { riders: 0, driver: x === 0 }));
  });
  make('rickrow', (b) => { for (let i = 0; i < 3; i++) b.at(-2.8 + i * 2.6, 0, 0, 0.2 + i * 0.1, () => cycleRickshaw(b, { rider: i === 1, hood: ['#b0322a', '#1f5a8a', '#2a7a4a'][i] })); });
  make('tongastand', (b) => { b.at(-2.4, 0, 0, -0.15, () => tonga(b, { seed: 22 })); for (let i = 0; i < 60; i++) { const r = rng(i + 3); leaf(b, V(1.6 + r() * 0.8, 0.02, -1.6 + r()), V(r() - 0.5, r() * 0.4, r() - 0.5).multiplyScalar(0.3), 0.05, 'leaf#8aa040'); } });
  make('camelstand', (b) => { b.at(0, 0, 0, Math.PI / 2, () => camelCart(b, { seed: 31 })); });
  make('cows', (b) => {
    beast(b, 'cow', { x: -0.6, z: 0, ry: 1.2, pose: 'lie', coat: '#e4ded2', seed: 1 });
    beast(b, 'cow', { x: 2.0, z: -0.4, ry: -0.7, coat: '#c9bba6', seed: 2 });
    beast(b, 'cow', { x: -3.0, z: -0.9, ry: 2.3, coat: '#8a6a50', s: 0.62, seed: 3 });
    heap(b, rng(3), 1.6, 0, 0.9, '#7a9a34', 0.45, 40, 0.05);
  });
  make('monkeys', (b) => {
    b.box(-6, -1, -0.22, 6, 1.5, 0.22, 'brick#b87a5e').box(-6.1, 1.5, -0.3, 6.1, 1.64, 0.3, 'stone#c9b49a');
    for (const [x, ry, s] of [[-3.6, 0.4, 1], [-2.9, -0.8, 0.62], [0.4, 0.1, 1.05], [3.3, 2.6, 0.95], [4.6, -0.3, 0.8]]) monkey(b, { x, y: 1.64, ry, s: s * 1.15 });
  });
  make('townGate', (b) => townGate(b, sg.gate, halfRoad + 1.8));
  await kit.breathe();

  make('wall', (b) => {
    // red sandstone enclosure with blind arches, 16 m long
    b.box(-8, -1.5, -0.8, 8, 4.2, 0, 'stone#b25039');
    for (let i = 0; i < 4; i++) archBay(b, { x0: -8 + i * 4, x1: -4 + i * 4, y0: 0, y1: 4.2, z: 0.3, depth: 0.3, wall: 'stone#b25039', fill: 'stone#8c3a2a', trim: 'marble#e8e0d0', trimW: 0.11, sill: 0.5, w: 2.6, apex: 3.6 });
    b.box(-8, 4.2, -0.85, 8, 4.45, 0.42, 'marble#e8e0d0');
    parapet(b, -8, 8, 4.45, 0.2, { mat: 'stone#b25039', trim: 'marble#e8e0d0', h: 0.8, step: 0.9 });
    chhatri(b, -8, 4.45, -0.25, { r: 0.85, h: 1.2, stone: 'stone#b25039', domeMat: 'marble#efe9de', seg: 10 });
  });
  make('darwaza', darwaza);
  make('mosque', (b) => mughalMosque(b, 22));
  make('taj', tajMahal);
  await kit.breathe();
  make('charbagh', (b) => charbagh(b, rng(33)));
  make('gardeners', (b) => {
    const r = rng(34);
    charbagh(b, r);
    for (const [x, z, ry] of [[-9, 0, 0.6], [6, 3, -1.8]]) person(b, { x, z, ry, pose: 'bend', outfit: 'kurta', top: '#8a6a4a', bottom: '#d0c8b0', head: 'turban', headColor: '#c8b888', tail: false, seed: 35 });
    person(b, { x: 0.9, z: 8, ry: 3, outfit: 'sari', top: '#1a5a7a', bottom: '#d8781a', head: 'odhni', headColor: '#d8781a', seed: 36 });
  });
  make('boat', (b) => countryBoat(b));
  make('boat2', (b) => countryBoat(b, { riders: 2, hull: '#2a5a6a' }));
  make('dhobi', (b) => {
    const r = rng(41);
    for (const [x, z, ry] of [[-5, 0, 0.2], [-1, 0.6, -0.4], [3.4, -0.2, 0.5]]) {
      b.box(x - 0.45, -0.4, z + 0.45, x + 0.45, 0.3, z + 1.1, 'stone#8a8074');
      person(b, { x, z: z - 0.1, ry: ry * 0.3, pose: 'bend', outfit: 'dhoti', top: ['#e8e2d4', '#5a7a8a', '#d8c8a8'][(r() * 3) | 0], bottom: '#e0dac8', head: 'turban', headColor: '#d8d0b8', tail: false, seed: 42 + x });
      b.beam(V(x - 0.1, 0.55, z + 0.3), V(x + 0.3, 0.35, z + 0.9), 0.1, `fabric${['#c22a5a', '#2a7ab0', '#e0a018'][(r() * 3) | 0]}`);
    }
    // washed cloth spread on the sand to dry
    const cloth = ['#c2244a', '#f2ede0', '#1f7aa8', '#e8a81a', '#f2ede0', '#3a8a5a', '#8a2a8a'];
    for (let i = 0; i < 14; i++) {
      const x = -7 + (i % 7) * 2.2 + r() * 0.3, z = -3.6 - Math.floor(i / 7) * 2.6 - r() * 0.3;
      grid(b, 4, 3, (u, v) => V(x + u * 0.42, 0.04 + 0.04 * noise(u + i, v), z + v * 0.62), `fabric${cloth[(i * 3) % 7]}`, { flip: true });
    }
    for (let i = 0; i < 6; i++) ball(b, 5.6 + r(), 0.22, -1 + r() * 2, 0.34, 0.24, 0.34, `fabric${cloth[i]}`);
    person(b, { x: 5.2, z: -1.8, ry: -1, outfit: 'sari', top: '#6a2a7a', bottom: '#2a8a6a', head: 'odhni', headColor: '#2a8a6a', load: 'sack', seed: 44 });
  });
  make('buffalo', (b) => {
    beast(b, 'buffalo', { x: 0, ry: 0.4, seed: 5 });
    beast(b, 'buffalo', { x: 3.4, z: 2.0, ry: -0.9, seed: 6, s: 0.94 });
    beast(b, 'buffalo', { x: -3.6, z: -1.4, ry: 2.4, seed: 7 });
    beast(b, 'buffalo', { x: 1.2, z: -3.4, ry: 1.7, s: 0.66, seed: 8 });
    b.beam(V(-1.15, 1.45, 1.7), V(-0.5, 2.5, 2.4), 0.04, 'wood#a98a52');
  });
  make('peacocks', (b) => {
    peacock(b, { x: 0, ry: 0.3, fan: true, seed: 4 });
    peacock(b, { x: 2.4, z: 0.8, ry: -1.7, seed: 5 });
    peacock(b, { x: -2.1, z: -0.7, ry: 2.4, seed: 6 });
    const r = rng(46);
    for (let i = 0; i < 16; i++) { const x = (r() - 0.5) * 7, z = (r() - 0.5) * 4 - 1.5; tuftCloud(b, r, V(x, 0.25, z), 0.4, 0.3, 0.4, 14, 0.24, ['leaf#4a7a2a', 'leaf#6a8a32']); }
  });
  make('farmers', (b) => {
    for (const [x, z, ry, c] of [[0, 0, 0.3, '#d82a5a'], [3.1, -1.2, -0.6, '#e8921a'], [-3.4, -0.6, 1.0, '#1a8a7a']]) {
    }
  });
  make('bullock', (b) => bullockCart(b));
  make('handpump', (b) => {
    const r = rng(50);
    b.box(-1.1, -0.5, -0.9, 1.1, 0.14, 0.9, 'concrete#a89a88');
    turned(b, 0, 0.14, 0, [[0.11, 0], [0.09, 0.9], [0.13, 0.95], [0.1, 1.1]], 'metal#3a5a4a', { seg: 9 });
    b.beam(V(0, 1.15, 0), V(0.75, 1.45, 0), 0.05, 'metal#3a5a4a').beam(V(0, 0.85, 0), V(-0.34, 0.8, 0), 0.07, 'metal#3a5a4a');
    pot(b, -0.45, 0.14, 0, 1.2, '#c8a050');
    for (let i = 0; i < 3; i++) pot(b, 1.6 + i * 0.4, 0, -0.8 + r() * 0.3, 1, '#b8623a');
  });

  const wire = (f, s) => {
    const d = f.half + 2.1, y = f.roadY(s) + 5.6 + f.rnd() * 1.2;
    f.cable([s, -d, y], [s + (f.rnd() - 0.5) * 10, d, y + (f.rnd() - 0.5)], { sag: 0.5, radius: 0.012 });
    f.cable([s + 2, -d, y - 0.4], [s + 16, -d, y - 0.2], { sag: 0.3, radius: 0.012 });
    f.cable([s + 5, d, y - 0.6], [s + 19, d, y - 0.3], { sag: 0.3, radius: 0.012 });
  };

  const populate = (f) => {
    for (let s = f.s0; s < f.s0 + f.length; s += 1) {
      const seg = f.segmentAt(s), id = seg.id, pave = f.half + seg.pavement;
      if (id === 'fatehabad' && s % 3 === 0) f.put('ag_marigold', s, (s % 2 ? -1 : 1) * (f.half + 2.4), { y: f.roadY(s) - 0.05, rot: f.rnd() * 6, scale: 0.8 });
      if (id === 'tajganj' && s % 8 === 2) {
        for (const side of [-1, 1]) {
          const v = (f.rnd() * 4) | 0, width = [7.4, 6.6, 7.8, 6.2][v], d = side * (pave + 3.6);
          if (!f.free(s, d, 3.6)) continue;
          f.put(`ag_haveli${v}${f.rnd() < 0.5 ? 'a' : 'b'}`, s, d, { face: 'road', y: f.roadY(s) - 0.05, scale: [8.05 / width, 0.9 + f.rnd() * 0.2, 1] });
          f.reserve(s - 4, s + 4, d - 4, d + 4);
          if (f.rnd() < 0.4) f.put(`ag_haveli${(v + 1) % 4}a`, s + 3, side * (pave + 13 + f.rnd() * 3), { face: 'road', y: f.roadY(s) - 0.3, scale: [1, 1.15 + f.rnd() * 0.25, 1] });
        }
      }
      if (id === 'tajganj' && s % 17 === 5) wire(f, s);
      if (id === 'gate' && s % 16 === 8 && f.free(s, f.half + 13, 8)) f.put('ag_wall', s, f.half + 13, { face: 'road', y: f.roadY(s) - 0.2 });
      // set back far enough that field hands near the road do not end up inside its hedged beds
      if (id === 'yamuna' && s % 36 === 18 && f.free(s, f.half + 22, 12)) f.put('ag_charbagh', s, f.half + 20.5, { face: 'road', y: f.roadY(s) - 0.35 });
      if (id === 'yamuna' && s % 36 === 0 && f.rnd() < 0.8) f.put('ag_wall', s, f.half + 36, { face: 'road', y: f.roadY(s) - 0.3, scale: [1.6, 0.7, 1] });
      if (id === 'village' && s % 46 === 10) {
        const side = f.rnd() < 0.5 ? -1 : 1, d = side * (f.half + 13 + f.rnd() * 6);
        if (f.free(s, d, 7)) { f.put(`ag_village${f.rnd() < 0.5 ? 0 : 1}`, s, d, { face: 'road', y: f.groundY(s, d) }); f.reserve(s - 6, s + 6, d - 7, d + 7); }
        const d2 = -side * (f.half + 8 + f.rnd() * 5);
        if (f.free(s + 9, d2, 2)) f.put('ag_dung', s + 9, d2, { y: f.groundY(s + 9, d2), rot: f.rnd() * 6, scale: 0.8 + f.rnd() * 0.3 });
      }
    }
  };

  const place = (name, dist, { dz = 0, face = 'road', y = 0, rot = 0, side } = {}) => (f) => {
    const s = f.at + dz, d = side ? side * (f.half + dist) : dist;
    f.put(`ag_${name}`, s, d, { face, rot, y: f.roadY(s) - 0.06 + y });
  };
  const bobbers = (f, list) => {
    const meshes = list.map(([name, ds, d, rot]) => {
      const p = parts[`ag_${name}`], m = shadowed(new THREE.Mesh(p.geometry, p.material));
      f.add(m, f.at + ds, d, { y: f.level - 0.08 });
      m.rotation.y = rot;
      return m;
    });
    return { update: ({ t }) => meshes.forEach((m, i) => { m.position.y = f.level - 0.1 + 0.05 * Math.sin(t * 1.1 + i * 2.3); m.rotation.z = 0.02 * Math.sin(t * 0.8 + i); }) };
  };

  const events = {
    chai: place('chai', 3.2, { side: -1 }),
    autostand: place('autostand', 3.4, { side: 1 }),
    cows: place('cows', 3.6, { side: -1 }),
    sugar: place('sugar', 2.6, { side: 1 }),
    tonga: (f) => place('tongastand', 3.0, { side: -1, face: 'along' })(f),
    monkeys: place('monkeys', 3.2, { side: 1 }),
    gatearch: (f) => { f.put('ag_townGate', f.at, 0, { y: f.roadY(f.at) - 0.05, rot: f.heading(f.at) }); },
    petha: place('petha', 2.9, { side: -1 }),
    marble: place('marbleshop', 3.3, { side: 1 }),
    saree: place('saree', 2.9, { side: -1 }),
    spice: place('spice', 2.9, { side: 1 }),
    cyclerick: place('rickrow', 3.0, { side: -1 }),
    flowers: place('flowers', 2.9, { side: 1 }),
    barber: place('barber', 3.2, { side: -1 }),
    pots: place('pots', 3.2, { side: 1 }),
    darwaza(f) {
      f.put('ag_darwaza', f.at, f.half + 34, { face: 'road', y: f.roadY(f.at) - 0.1 });
      for (let i = 0; i < 6; i++) f.put('ag_wall', f.at + (i < 3 ? -40 - i * 16 : 40 + (i - 3) * 16), f.half + 34, { face: 'road', y: f.roadY(f.at) - 0.2 });
      // water channel and lawns before the gate
      f.build((b) => {
        b.box(-3, -0.4, 0, 3, 0.1, 24, 'stone#d8c6ae').box(-1.2, 0.09, 0, 1.2, 0.13, 23, 'glass#5a8ab0');
        for (const x of [-14, 14]) b.box(x - 8, -0.4, 2, x + 8, 0.06, 22, 'leaf#5a8a34');
      }, f.at, f.half + 30, { face: 'road', y: f.roadY(f.at) - 0.05 });
    },
    souvenir: place('souvenir', 2.9, { side: -1 }),
    camelcart: place('camelstand', 3.4, { side: -1 }),
    mosque(f) { f.put('ag_mosque', f.at, f.half + 36, { face: 'road', y: f.roadY(f.at) - 0.3 }); },
    dhobi(f) { f.put('ag_dhobi', f.at, -(f.half + 8.6), { face: 'road', y: f.level + 0.45 }); },
    buffalo(f) { f.put('ag_buffalo', f.at, -(f.half + 17), { y: f.level - 0.75, rot: f.heading(f.at) + 0.6 }); },
    mehtab: (f) => { f.put('ag_gardeners', f.at, f.half + 20.5, { face: 'road', y: f.roadY(f.at) - 0.35 }); },
    boats(f) { return bobbers(f, [['boat', 0, -(f.half + 24), 1.4], ['boat2', 34, -(f.half + 52), -1.7], ['boat', 66, -(f.half + 38), 1.9]]); },
    taj(f) {
      const d = -(f.half + 232), s = f.at + 130;
      f.put('ag_taj', s, d, { face: 'road', y: f.level + 0.6 });
      return bobbers(f, [['boat', 40, -(f.half + 60), 1.55], ['boat2', 150, -(f.half + 120), -1.5], ['boat', 210, -(f.half + 34), 1.7]]);
    },
    peacocks: place('peacocks', 6.5, { side: 1 }),
    mustard(f) {
      for (let s = f.at - 8; s < f.at + 70; s += 1.25) for (let k = 0; k < 9; k++) {
        const d = f.half + 4.5 + k * 1.35 + f.rnd() * 0.5;
        f.put('ag_mustard', s + f.rnd() * 0.6, d, { rot: f.rnd() * 6, scale: 0.85 + f.rnd() * 0.3, y: f.groundY(s, d) });
      }
      place('farmers', 6.5, { side: 1, dz: 24 })(f);
    },
    dung(f) { for (let i = 0; i < 4; i++) f.put('ag_dung', f.at + i * 3.6 + f.rnd(), -(f.half + 4.5 + (i % 2) * 2), { y: f.roadY(f.at) - 0.2, rot: f.rnd() * 6, scale: 0.75 + f.rnd() * 0.35 }); f.put('ag_village1', f.at + 7, -(f.half + 13), { face: 'road', y: f.roadY(f.at) - 0.2 }); },
    bullock: place('bullock', 2.8, { side: 1, face: 'along' }),
    handpump: place('handpump', 3.4, { side: -1 }),
  };

  return {
    parts, populate, events,
    backdrop(b) {
      // the flat Gangetic plain: a hazy line of trees and the low roofs of the city
      b.range({ r0: 1000, r1: 1250, na: 900, nr: 6, height: (x, z, th, t) => b.crest(t, x, z) * (8 + 9 * Math.abs(b.noise(x / 24, z / 24)) + 6 * b.fbm(x / 150, z / 150)) },
        { rock: '#4a5a3a', veg: '#34502c', vegLine: 100, vegAmt: 1, haze: 0.55, bump: 0.2, mist: 0.6 }, -22);
      b.range({ r0: 1500, r1: 1900, na: 600, nr: 8, height: (x, z, th, t) => b.crest(t, x, z) * (14 + 16 * Math.max(0, b.fbm(x / 260, z / 260) + 0.3)) },
        { rock: '#6a6a5a', veg: '#4a5a48', vegLine: 100, vegAmt: 1, haze: 0.75, bump: 0.2, mist: 0.7 }, -30);
      b.skyline({ seed: 5, count: 190, height: [6, 17], width: [10, 24], colours: ['#c9a488', '#d8c4a8', '#b98a70', '#e0d0b8'], haze: 0.68, near: 900, depth: 500, spread: 2.4 });
    },
    setNight() {},
  };
}

const AGRA = {
  id: 'in-agra', country: 'Ấn Độ', name: 'Agra', flag: '🇮🇳', continent: 'asia', leftHand: true,
  blurb: 'Taj Mahal soi bóng sông Yamuna, chợ Taj Ganj và cổng đá sa thạch đỏ',
  kind: ['city', 'river', 'monument', 'countryside'], season: 'winter',
  road: { lanes: 2, laneWidth: 3.25, shoulder: 0.5, surface: 'asphalt', bend: 0.3, markings: { centre: 'dashed-white', edge: 'white' }, height: (s) => 5.2 + 0.4 * Math.sin(s / 190) },
  water: { level: 0, color: '#6e745a', mix: 0.55, waves: 0.14 },
  times: { dawn: 5, sunset: 3, day: 2, night: 1 },
  weather: { clear: 5, overcast: 2, rain: 1, storm: 0, snow: 0, fog: 3 },
  air: { tint: '#dcbcae', mix: 0.16, near: 150, far: 1300 },
  life: [],
  traffic: {
    density: 0.85,
    mix: { scooter: 5, moto: 6, hatch: 3, sedan: 1, suv: 1, bus: 0.7, boxtruck: 0.4, bicycle: 3, minivan: 0.4 },
    local: [
      { id: 'auto', part: 'ag_autoT', kmh: 32, share: 1.8, reason: 'Xe tuk-tuk ba bánh là phương tiện đặc trưng của Agra' },
      { id: 'auto2', part: 'ag_autoT2', kmh: 30, share: 1.2, reason: 'Xe tuk-tuk chở khách' },
      { id: 'rickshaw', part: 'ag_rickT', kmh: 11, share: 1, lane: 'edge', reason: 'Xích lô đạp chở khách quanh Taj Ganj' },
      { id: 'tonga', part: 'ag_tongaT', kmh: 12, share: 0.5, lane: 'edge', reason: 'Xe ngựa tonga vẫn chạy ở Agra' },
      { id: 'camel', part: 'ag_camelT', kmh: 6, share: 0.35, lane: 'edge', reason: 'Xe lạc đà kéo hàng ở Uttar Pradesh và Rajasthan' },
    ],
  },
  people: { density: 0.9, dress: ['sari', 'salwar kameez', 'kurta pyjama', 'dhoti', 'khăn turban', 'áo len mùa đông'], activities: ['bán trà chai', 'đạp xích lô', 'khảm đá cẩm thạch', 'giặt đồ bên sông', 'gặt cải', 'đội bình nước'] },
  signs: { style: 'vienna', lang: 'hi', name: 'AGRA', alt: 'आगरा', board: { bg: '#10513a' } },
  authentic: {
    birds: 'Vẹt cổ hồng (rose-ringed parakeet) bay từng đàn ở Agra',
    chai: 'Quầy trà chai đun bếp, uống bằng ly đất kulhad',
    autostand: 'Bến tuk-tuk xanh vàng chạy khí CNG của Agra',
    cows: 'Bò zebu nằm nghỉ ven đường, hình ảnh quen thuộc ở Bắc Ấn',
    sugar: 'Xe nép mía mùa đông vụ thu hoạch mía Uttar Pradesh',
    tonga: 'Xe ngựa tonga chở khách quanh khu Taj',
    monkeys: 'Khỉ macaque rhesus sống khắp phố Agra',
    gatearch: 'Cổng vòm vào khu phố cổ Taj Ganj bằng sa thạch đỏ',
    petha: 'Petha (bí đao tẩm đường) là đặc sản nổi tiếng nhất Agra',
    marble: 'Nghề khảm đá parchin kari có từ thời xây Taj Mahal, thợ Agra còn giữ',
    saree: 'Sạp sari lụa ở chợ Taj Ganj',
    spice: 'Sạp gia vị masala ở chợ Ấn Độ',
    cyclerick: 'Xích lô đạp đưa khách vào khu cấm xe quanh Taj',
    flowers: 'Vòng hoa cúc vạn thọ dùng trong lễ cúng và cưới hỏi',
    barber: 'Thợ cắt tóc vỉa hè dưới bóng cây neem',
    pots: 'Nồi đất matka giữ mát nước, thợ gốm bán ven đường',
    darwaza: 'Darwaza-i-Rauza, đại môn sa thạch đỏ dẫn vào vườn Taj Mahal',
    souvenir: 'Đồ lưu niệm đá cẩm thạch bán quanh cổng Taj',
    camelcart: 'Xe lạc đà kéo hàng phổ biến ở vùng Agra',
    mosque: 'Thánh đường sa thạch đỏ mái vòm trắng kiểu Mughal',
    dhobi: 'Thợ giặt dhobi giặt và phơi đồ trên bãi sông Yamuna',
    buffalo: 'Trâu nước đầm mình dưới sông Yamuna gần Taj Mahal',
    mehtab: 'Mehtab Bagh, vườn charbagh Mughal ngắm Taj từ bờ bắc sông Yamuna',
    boats: 'Thuyền gỗ chèo sào trên sông Yamuna',
    taj: 'Taj Mahal nhìn qua sông Yamuna, đúng góc ngắm nổi tiếng từ bờ bắc; ban đêm không chiếu đèn',
    peacocks: 'Công xanh Ấn Độ sống trong vườn và đồng quanh Agra',
    mustard: 'Ruộng cải vàng nở rộ mùa đông ở Bắc Ấn, phụ nữ gặt tỉa',
    dung: 'Bánh phân bò phơi và chất thành đống (bitaura) làm chất đốt ở làng Bắc Ấn',
    bullock: 'Xe bò kéo rơm ở làng quê Uttar Pradesh',
    handpump: 'Giếng bơm tay và phụ nữ đội bình nước ở làng',
  },
  route: {
    length: 6200, limit: 45,
    zones: [{ from: 0, limit: 45 }, { from: 1150, limit: 30 }, { from: 2450, limit: 35 }, { from: 3400, limit: 40 }, { from: 5350, limit: 45 }],
    blend: 90,
    segments: [
      { at: 0, id: 'fatehabad', name: 'Đại lộ cây xanh vào Agra', pavement: 2.6, kerb: '#c9a93a', terrain: sides(flat({ drop: 0.2, rough: 0.2 })),
        ground: { verge: ['soil', [1.1, 0.92, 0.72]], land: ['meadow', [1.05, 0.98, 0.62]], pave: ['paving', [0.95, 0.68, 0.55]], shore: ['soil', [0.8, 0.7, 0.55]] },
        plants: [
          // the avenue of false ashoka columns
          { kind: 'ag_ashoka', every: 9, d: [5.3, 5.5], scale: [0.66, 0.8] },
          { kind: 'broad', per100: 8, d: [9, 34], h: [6, 10], tints: ['#b8c890', '#a8c080', '#cad49c'] },
          { kind: 'broad', per100: 8, d: [34, 90], h: [7, 12], tint: '#a8b888' },
          { kind: 'ag_bouga', per100: 5, d: [7.5, 12], scale: [0.7, 1.25] },
          { kind: 'palm', per100: 1.6, d: [12, 26], h: [7, 10] },
          { kind: 'grass', per100: 70, d: [6.6, 14], h: [0.2, 0.45], tint: '#c8c088' },
        ] },
      { at: 1150, id: 'tajganj', name: 'Chợ Taj Ganj', pavement: 2.0, kerb: '#b9a890', terrain: sides(flat({ drop: 0.1, rough: 0.05 })),
        ground: { pave: ['paving', [0.82, 0.74, 0.64]], verge: ['paving', [0.75, 0.66, 0.55]], land: ['soil', [1.0, 0.85, 0.66]] },
        plants: [{ kind: 'broad', per100: 3, d: [24, 50], h: [7, 11], tint: '#a8b880' }, { kind: 'broad', per100: 8, d: [50, 110], h: [7, 11], tint: '#98a878' }] },
      { at: 2450, id: 'gate', name: 'Quần thể Taj Mahal: đại môn đá đỏ', pavement: 2.2, kerb: '#b25039', terrain: sides(flat({ drop: 0.2, rough: 0.1 })),
        ground: { pave: ['paving', [1.1, 0.62, 0.48]], verge: ['soil', [1.05, 0.8, 0.6]], land: ['meadow', [0.8, 1.1, 0.58]] },
        plants: [
          { kind: 'ag_ashoka', per100: 7, d: [19, 28], side: 'right', scale: [0.55, 0.75] },
          { kind: 'broad', per100: 7, d: [44, 90], side: 'right', h: [7, 12], tint: '#9ab078' },
          { kind: 'broad', per100: 9, d: [9, 40], side: 'left', h: [6, 10], tint: '#b0c088' },
          { kind: 'ag_bouga', per100: 7, d: [7, 9.5], scale: [0.6, 1] },
          { kind: 'ag_ashoka', per100: 4, d: [8.5, 10], side: 'right', scale: [0.55, 0.75] },
          { kind: 'grass', per100: 60, d: [6.5, 13], h: [0.2, 0.4], tint: '#b8cc80' },
        ] },
      { at: 3350, id: 'yamuna', name: 'Bờ sông Yamuna nhìn sang Taj Mahal', pavement: 0, verge: 1.8,
        terrain: sides(river({ from: 8.5, width: 185, depth: 2.2, bank: 0.3, far: 2 }), flat({ drop: 0.35, rough: 0.1 })),
        ground: { verge: ['soil', [1.1, 0.95, 0.76]], land: ['meadow', [0.9, 1.08, 0.62]], shore: ['sand', [1.0, 0.92, 0.78]] },
        plants: [
          { kind: 'broad', per100: 14, d: [205, 225], side: 'left', h: [5, 9], tint: '#8a9a70', wet: true },
          { kind: 'broad', per100: 14, d: [330, 420], side: 'left', h: [8, 13], tint: '#8a9a70' },
          { kind: 'grass', per100: 45, d: [6.2, 9.5], side: 'left', h: [0.5, 1.2], tint: '#c8b878', wet: true },
          { kind: 'ag_ashoka', per100: 7, d: [7.4, 8.4], side: 'right', scale: [0.4, 0.55] },
          { kind: 'broad', per100: 8, d: [44, 90], side: 'right', h: [7, 11], tint: '#a8b880' },
          { kind: 'grass', per100: 60, d: [5.6, 8], side: 'right', h: [0.2, 0.4], tint: '#c0c880' },
        ] },
      { at: 5350, id: 'village', name: 'Làng ven sông giữa đồng cải', pavement: 0, verge: 1.6, terrain: sides(flat({ drop: 0.4, rough: 0.3 })),
        ground: { verge: ['soil', [1.12, 0.94, 0.72]], land: ['meadow', [1.02, 1.1, 0.55]], shore: ['soil', [0.8, 0.7, 0.5]] },
        plants: [
          { kind: 'ag_mustard', per100: 420, d: [20, 46], scale: [1.1, 1.5], bias: 1 },
          { kind: 'ag_mustard', per100: 160, d: [7, 20], scale: [0.8, 1.1], bias: 1 },
          { kind: 'broad', per100: 5, d: [8, 60], h: [6, 10], tints: ['#a8bc80', '#b8c890'] },
          { kind: 'broad', per100: 10, d: [70, 160], h: [7, 11], tint: '#8a9a70' },
          { kind: 'palm', per100: 1.4, d: [20, 70], h: [8, 11] },
          { kind: 'grass', per100: 90, d: [4.6, 9], h: [0.2, 0.45], tint: '#c4c478' },
        ] },
    ],
    events: [
      { at: 90, kind: 'birds', name: 'Đàn vẹt xanh', params: { d: -20, count: 18, height: 10, color: '#4f9c3a', size: 0.7 } },
      { at: 170, span: 6, kind: 'chai', name: 'Quầy trà chai', clear: [-12, -4] },
      { at: 340, span: 12, kind: 'autostand', name: 'Bến xe tuk-tuk', clear: [4, 12] },
      { at: 510, span: 8, kind: 'cows', name: 'Bò nằm nghỉ', clear: [-12, -4] },
      { at: 680, span: 6, kind: 'sugar', name: 'Xe nước mía', clear: [4, 10] },
      { at: 850, span: 10, kind: 'tonga', name: 'Bến xe ngựa tonga', clear: [-11, -4] },
      { at: 1020, span: 12, kind: 'monkeys', name: 'Đàn khỉ trên tường', clear: [4, 10] },
      { at: 1190, kind: 'gatearch', name: 'Cổng vào Taj Ganj', clear: [[-12, -4], [4, 12]] },
      { at: 1340, span: 8, kind: 'petha', name: 'Hiệu kẹo petha Agra', clear: [-12, -4] },
      { at: 1500, span: 8, kind: 'marble', name: 'Xưởng khảm đá cẩm thạch', clear: [4, 12] },
      { at: 1660, span: 8, kind: 'saree', name: 'Sạp sari lụa', clear: [-12, -4] },
      { at: 1820, span: 8, kind: 'spice', name: 'Sạp gia vị', clear: [4, 12] },
      { at: 1980, span: 10, kind: 'cyclerick', name: 'Dãy xích lô đạp', clear: [-12, -4] },
      { at: 2130, span: 8, kind: 'flowers', name: 'Hàng hoa cúc vạn thọ', clear: [4, 12] },
      { at: 2280, span: 8, kind: 'barber', name: 'Thợ cắt tóc dưới gốc cây', clear: [-12, -4] },
      { at: 2400, span: 10, kind: 'pots', name: 'Hàng nồi đất matka', clear: [4, 12] },
      { at: 2640, span: 30, kind: 'darwaza', name: 'Đại môn Darwaza-i-Rauza', lead: 900, trail: 220, clear: [3, 60] },
      { at: 2840, span: 8, kind: 'souvenir', name: 'Đồ lưu niệm đá trắng', clear: [-12, -4] },
      { at: 3010, span: 8, kind: 'camelcart', name: 'Xe lạc đà', clear: [-12, -4] },
      { at: 3180, span: 30, kind: 'mosque', name: 'Thánh đường sa thạch đỏ', trail: 200, clear: [3, 60] },
      { at: 3450, span: 16, kind: 'dhobi', name: 'Thợ giặt bên sông Yamuna', clear: [-22, -4] },
      { at: 3640, span: 12, kind: 'buffalo', name: 'Đàn trâu tắm sông' },
      { at: 3830, span: 30, kind: 'mehtab', name: 'Vườn Mehtab Bagh', clear: [4, 30] },
      { at: 3990, span: 70, kind: 'boats', name: 'Thuyền trên sông Yamuna' },
      { at: 4210, span: 260, kind: 'taj', name: 'Taj Mahal', lead: 1400, trail: 420 },
      { at: 4520, kind: 'birds', name: 'Đàn cò trắng trên sông', params: { d: -50, count: 20, height: 7 } },
      { at: 4700, span: 30, kind: 'mehtab', name: 'Người làm vườn Mughal', clear: [4, 30] },
      { at: 4900, span: 70, kind: 'boats', name: 'Thuyền chài buổi sớm' },
      { at: 5090, span: 12, kind: 'buffalo', name: 'Trâu nước bên bãi cát' },
      { at: 5250, span: 8, kind: 'peacocks', name: 'Chim công trong vườn', clear: [6, 18] },
      { at: 5430, span: 70, kind: 'mustard', name: 'Ruộng cải vàng', clear: [4, 20] },
      { at: 5620, span: 16, kind: 'dung', name: 'Đống phân bò phơi làm chất đốt', clear: [-20, -4] },
      { at: 5790, span: 8, kind: 'bullock', name: 'Xe bò chở rơm', clear: [4, 10] },
      { at: 5950, span: 8, kind: 'handpump', name: 'Giếng bơm tay đầu làng', clear: [-12, -4] },
      { at: 6120, kind: 'birds', name: 'Vẹt về tổ', params: { d: 24, count: 16, height: 9, color: '#4f9c3a', size: 0.7 } },
    ],
  },
  init: agraInit,
};

/* ====================================================================================
   JAIPUR (Rajasthan): below Amber fort, past the water palace in Man Sagar, through the city gate
   into the pink bazaar streets, the Hawa Mahal, the Isarlat tower and the Albert Hall gardens.
   ==================================================================================== */
const PINK = '#d4785a', PINK_D = '#b9604a', PINK_L = '#e59576', CHUNA = '#f4e8d8';

// the uniform bazaar frontage that Sawai Jai Singh's city is known for
function pinkShop(b, v, sign, r) {
  const w = 8, x0 = -w / 2, x1 = w / 2, zf = 3, H = 3.7;
  const wall = `plaster${PINK}`, dk = `plaster${PINK_D}`, white = `paint${CHUNA}`;
  b.box(x0, -1.2, -3, x1, 0.3, zf + 0.35, 'stone#c49a86');
  // arcade of three shop mouths
  for (let i = 0; i < 3; i++) {
    const a = x0 + (i * w) / 3;
    archBay(b, { x0: a, x1: a + w / 3, y0: 0.3, y1: H, z: zf, type: 'cusped', w: (w / 3) * 0.8, sill: 0.32, apex: 3.25, depth: 0.85, wall: { l: 'plaster', c: PINK, glow: 0.14 }, reveal: dk, fill: 'shop', trim: white, trimW: 0.09, seg: 16 });
  }
  b.box(x0, H, zf - 0.05, x1, H + 0.16, zf + 0.42, white);
  // tin sunshade over the pavement
  b.quad(V(x0, H - 0.3, zf + 1.3), V(x1, H - 0.3, zf + 1.3), V(x1, H + 0.02, zf + 0.3), V(x0, H + 0.02, zf + 0.3), `metal${v % 2 ? '#b4563e' : '#8f9498'}`, { double: true });
  if (sign) b.sign(sign, 0, H + 0.62, zf + 0.06, { width: 4.4, back: false });
  // the floor above: white-bordered niches and windows
  const y = H + 1.0, floors = v === 2 ? 1 : v === 3 ? 3 : 2, fh = 2.9;
  b.quad(V(x0, H, zf), V(x1, H, zf), V(x1, y, zf), V(x0, y, zf), wall);
  for (let f = 0; f < floors; f++) {
    const fy = y + f * fh, bays = f === 1 && v !== 1 ? 5 : 3;
    for (let i = 0; i < bays; i++) {
      const a = x0 + (i * w) / bays;
      if (f === 0 && v !== 2 && i === 1) { b.quad(V(a, fy, zf), V(a + w / bays, fy, zf), V(a + w / bays, fy + fh, zf), V(a, fy + fh, zf), wall); continue; }
      archBay(b, { x0: a, x1: a + w / bays, y0: fy, y1: fy + fh, z: zf, type: 'cusped', w: (w / bays) * 0.5, sill: fy + 0.62, apex: fy + 2.36, depth: 0.14, wall, fill: (i + f + v) % 3 === 0 ? 'lattice#c98a70' : 'shutters#6a8a8a', trim: white, trimW: 0.08, seg: 12 });
      // white painted panel line around each bay
      const bx = a + w / bays / 2, hw = (w / bays) * 0.4;
      b.box(bx - hw, fy + 2.55, zf, bx + hw, fy + 2.6, zf + 0.03, white).box(bx - hw, fy + 0.4, zf, bx + hw, fy + 0.45, zf + 0.03, white);
      for (const s of [-1, 1]) b.box(bx + s * hw - 0.025, fy + 0.4, zf, bx + s * hw + 0.025, fy + 2.6, zf + 0.03, white);
    }
    b.box(x0, fy - 0.06, zf - 0.02, x1, fy + 0.06, zf + 0.14, white);
  }
  if (v !== 2) jharokha(b, 0, y + 0.5, zf, { w: 2.1, h: 2.05, out: 0.65, wall: `plaster${PINK_L}`, trim: white, fill: 'lattice#b97a62', roof: v === 1 ? 'bangla' : 'dome' });
  const top = y + floors * fh;
  b.box(x0, top - 0.04, zf - 0.06, x1, top + 0.16, zf + 0.3, white);
  parapet(b, x0, x1, top + 0.16, zf + 0.02, { mat: wall, trim: white, h: 0.95, step: 0.62 });
  if (v === 0 || v === 3) for (const s of [-1, 1]) chhatri(b, s * (w / 2 - 0.85), top + 0.16, zf - 1.0, { r: 0.78, h: 1.25, cols: 4, stone: `plaster${PINK_L}`, seg: 10 });
  b.quad(V(x1, 0.3, zf), V(x1, 0.3, -3), V(x1, top, -3), V(x1, top, zf), dk);
  b.quad(V(x0, 0.3, -3), V(x0, 0.3, zf), V(x0, top, zf), V(x0, top, -3), dk);
  b.quad(V(x1, 0.3, -3), V(x0, 0.3, -3), V(x0, top, -3), V(x1, top, -3), dk);
  b.quad(V(x0, top, zf), V(x1, top, zf), V(x1, top, -3), V(x0, top, -3), 'concrete#c89a84');
  // goods hung out at the shop mouths
  const silks = ['#c8246a', '#e88a12', '#14807a', '#e8c020', '#7a2a9a', '#d83a22'];
  for (let i = 0; i < 6; i++) if ((i + v) % 2 === 0) drape(b, x0 + 0.7 + i * 1.25, 1.2 + 0.25 * (i % 3), 3.1, zf + 0.34, 0.46, silks[(i + v * 2) % 6], i + v);
}

// the Palace of Winds: a honeycomb of five storeys of little bay windows rising to a curved crown
function hawaMahal(b) {
  const wall = floodlit('plaster', PINK), pale = floodlit('plaster', PINK_L), dk = `plaster${PINK_D}`, white = `paint${CHUNA}`;
  b.box(-21, -1.5, -8, 21, 0.6, 1.2, 'stone#c49a86');
  const tiers = [[20, 0.6, 5.2], [20, 5.8, 5], [16.5, 10.8, 4.4], [12, 15.2, 4.2], [7.2, 19.4, 4]];
  tiers.forEach(([hw, y, h], t) => {
    b.box(-hw, y, -5 + t * 0.4, hw, y + h, -0.02, wall);
    const n = Math.floor((hw * 2) / 3.05), bw = (hw * 2) / n;
    for (let i = 0; i < n; i++) {
      const cx = -hw + (i + 0.5) * bw;
      if (t === 0) {
        archBay(b, { x0: cx - bw / 2, x1: cx + bw / 2, y0: y, y1: y + h, z: 0.05, type: 'cusped', w: bw * 0.62, sill: y + 0.4, apex: y + 3.6, depth: 0.5, wall, fill: i % 4 === 1 ? 'door#8a4a34' : 'lattice#b0705a', trim: white, trimW: 0.1, seg: 12 });
        continue;
      }
      // a three-sided bay projecting from the wall, each with its own canopy
      const out = 0.85, inner = bw * 0.27, edge = bw * 0.45;
      archBay(b, { x0: cx - inner, x1: cx + inner, y0: y + 0.35, y1: y + h - 0.7, z: out, type: 'cusped', w: inner * 1.55, sill: y + 1.0, apex: y + h - 1.25, depth: 0.1, wall: pale, fill: 'lattice#c58a72', trim: white, trimW: 0.05, seg: 10 });
      for (const s of [-1, 1]) {
        const a = V(cx + s * edge, y + 0.35, 0.02), c = V(cx + s * inner, y + 0.35, out), up = V(0, h - 1.05, 0);
        const q = s < 0 ? [a, c] : [c, a];
        b.quad(q[0], q[1], q[1].clone().add(up), q[0].clone().add(up), pale);
        const m = a.clone().lerp(c, 0.5), dir = c.clone().sub(a).multiplyScalar(s < 0 ? 0.27 : -0.27), nrm = V(s * 0.03, 0, 0.03);
        const wq = (k, yy) => m.clone().addScaledVector(dir, k).add(nrm).setY(yy);
        b.quad(wq(-1, y + 1.25), wq(1, y + 1.25), wq(1, y + h - 1.55), wq(-1, y + h - 1.55), 'shutters#3a7a5c');
      }
      // corbelled foot and the little curved roof
      for (const [k, yy] of [[0.55, 0.0], [0.8, 0.16]]) b.box(cx - edge * k, y + yy, 0, cx + edge * k, y + yy + 0.18, out * k, white, { bottom: true });
      const e = y + h - 0.7;
      b.quad(V(cx - edge - 0.14, e - 0.06, 0.04), V(cx - inner - 0.08, e - 0.12, out + 0.2), V(cx - inner - 0.08, e + 0.06, out), V(cx - edge, e + 0.1, 0.04), white, { double: true });
      b.quad(V(cx - inner - 0.08, e - 0.12, out + 0.2), V(cx + inner + 0.08, e - 0.12, out + 0.2), V(cx + inner + 0.08, e + 0.06, out), V(cx - inner - 0.08, e + 0.06, out), white, { double: true });
      b.quad(V(cx + inner + 0.08, e - 0.12, out + 0.2), V(cx + edge + 0.14, e - 0.06, 0.04), V(cx + edge, e + 0.1, 0.04), V(cx + inner + 0.08, e + 0.06, out), white, { double: true });
      turned(b, cx, e + 0.02, out * 0.45, [[edge * 0.86, 0], [edge * 0.66, 0.28], [edge * 0.34, 0.46], [0.02, 0.56]], pale, { seg: 8, sz: 0.66 });
      b.beam(V(cx, e + 0.5, out * 0.45), V(cx, e + 0.86, out * 0.45), 0.045, 'metal#d8b45a');
    }
    b.box(-hw - 0.15, y + h - 0.12, -0.1, hw + 0.15, y + h + 0.06, 0.35, white);
    for (const s of [-1, 1]) {
      turned(b, s * hw, y, 0.1, [[0.55, 0], [0.55, h]], pale, { seg: 8 });
      turned(b, s * hw, y + h, 0.1, [[0.75, 0], [0.62, 0.45], [0.3, 0.8], [0.02, 1.0]], pale, { seg: 10 });
      b.beam(V(s * hw, y + h + 0.95, 0.1), V(s * hw, y + h + 1.7, 0.1), 0.06, 'metal#d8b45a');
    }
  });
  // the fanned crown
  for (let i = -3; i <= 3; i++) {
    const x = i * 2.05, y = 23.4 + 1.9 * Math.cos((i / 3.6) * HALF_PI);
    archBay(b, { x0: x - 1.02, x1: x + 1.02, y0: 23.4, y1: y + 0.6, z: 0.1, type: 'cusped', w: 1.2, sill: 23.7, apex: y + 0.25, depth: 0.25, wall, fill: 'lattice#c58a72', trim: white, trimW: 0.06, seg: 10 });
    turned(b, x, y + 0.6, -0.1, [[0.82, 0], [0.62, 0.42], [0.3, 0.72], [0.02, 0.9]], pale, { seg: 10 });
    b.beam(V(x, y + 1.45, -0.1), V(x, y + 2.3, -0.1), 0.05, 'metal#d8b45a');
  }
}

// the water palace: one storey of arcades and four corner kiosks riding on Man Sagar
function jalMahal(b) {
  const S = 'stone#dca27a', S2 = 'stone#c4845c', white = 'paint#f0e2cc';
  b.box(-31, -6, -20, 31, 3.4, 20, S2);
  for (let k = 0; k < 4; k++) {
    const [len, dist] = k % 2 ? [40, 31] : [62, 20];
    b.at(0, 0, 0, k * HALF_PI, () => {
      const n = Math.round(len / 3.6);
      for (let i = 0; i < n; i++) {
        const x = -len / 2 + (i * len) / n, w = len / n;
        archBay(b, { x0: x, x1: x + w, y0: -0.2, y1: 3.4, z: dist + 0.05, type: 'pointed', w: w * 0.6, sill: 0.1, apex: 2.7, depth: 0.5, wall: S2, fill: 'stone#5a3424', trim: white, trimW: 0.07, seg: 8 });
        archBay(b, { x0: x, x1: x + w, y0: 3.4, y1: 9, z: dist + 0.05, type: 'cusped', w: w * 0.6, sill: 4.0, apex: 7.9, depth: 0.45, wall: S, fill: i % 3 === 1 ? 'lattice#c89060' : 'window', trim: white, trimW: 0.11, seg: 12 });
      }
      b.box(-len / 2 - 0.4, 3.25, dist - 0.3, len / 2 + 0.4, 3.55, dist + 0.6, white);
      b.box(-len / 2 - 0.5, 8.9, dist - 0.4, len / 2 + 0.5, 9.2, dist + 0.8, white);
      parapet(b, -len / 2, len / 2, 9.2, dist, { mat: S, trim: white, h: 1.2, step: 1.1 });
    });
  }
  b.quad(V(-31, 9.1, 20), V(31, 9.1, 20), V(31, 9.1, -20), V(-31, 9.1, -20), 'stone#b98a6a');
  for (const [x, z] of [[-29, 18], [29, 18], [-29, -18], [29, -18]]) {
    turned(b, x, -5, z, [[3.9, 0], [3.7, 18]], S, { seg: 8 });
    turned(b, x, 12.6, z, [[4.3, 0], [4.3, 0.6], [3.6, 0.7]], white, { seg: 8 });
    chhatri(b, x, 13.2, z, { r: 3.1, h: 3.4, stone: S, domeMat: 'stone#e0ac84', seg: 14 });
  }
  b.box(-9, 9.1, -7, 9, 13.2, 7, S);
  for (let i = -2; i <= 2; i++) archBay(b, { x0: i * 3.4 - 1.7, x1: i * 3.4 + 1.7, y0: 9.2, y1: 13.2, z: 7.05, type: 'cusped', w: 2.2, sill: 9.5, apex: 12.3, depth: 0.4, wall: S, fill: 'lattice#c89060', trim: white, trimW: 0.09 });
  for (const s of [-1, 1]) chhatri(b, s * 6.6, 13.2, 0, { r: 2.1, h: 2.2, stone: S, seg: 12 });
  grid(b, 12, 4, (i, j) => V(-6 + i, 13.3 + 2.6 * Math.sin((j / 4) * HALF_PI) * (1 - Math.abs(i / 6 - 1) * 0.3), lerp(3.6, 0, j / 4)), 'stone#e0ac84');
  grid(b, 12, 4, (i, j) => V(6 - i, 13.3 + 2.6 * Math.sin((j / 4) * HALF_PI) * (1 - Math.abs(i / 6 - 1) * 0.3), lerp(-3.6, 0, j / 4)), 'stone#e0ac84');
  // the roof garden
  const r = rng(77);
  for (const x of [-21, -15, 15, 21]) for (const z of [-11, 0, 11]) { b.cyl(x, 9.1, z, 0.14, 0.1, 1.5, 'bark#6a5236'); tuftCloud(b, r, V(x, 11.4, z), 1.7, 1.3, 1.7, 60, 0.6, ['leaf#4f7a2e', 'leaf#66903a', 'leaf#3c6428']); }
}

// ramparts, bastions and palaces stepping up the hill
function amberFort(b) {
  const S = 'stone#dcb684', S2 = 'stone#c89a68', white = 'paint#eedfc0', D = 'stone#6a4428';
  const block = (x0, x1, y0, h, z, floors, deep = 10) => {
    b.box(x0, y0 - 6, z - deep, x1, y0 + h, z - 0.3, S);
    const n = Math.max(2, Math.round((x1 - x0) / 3.4)), bw = (x1 - x0) / n, fh = h / floors;
    for (let f = 0; f < floors; f++) for (let i = 0; i < n; i++) {
      archBay(b, { x0: x0 + i * bw, x1: x0 + (i + 1) * bw, y0: y0 + f * fh, y1: y0 + (f + 1) * fh, z, type: f === floors - 1 ? 'cusped' : 'pointed', w: bw * 0.46, sill: y0 + f * fh + fh * 0.25, apex: y0 + f * fh + fh * 0.76, depth: 0.3, wall: S, fill: D, trim: white, trimW: 0.09, seg: 8 });
      if (f === 0 && floors > 1) continue;
    }
    b.box(x0 - 0.3, y0 + h - 0.2, z - deep - 0.2, x1 + 0.3, y0 + h + 0.15, z + 0.4, white);
    parapet(b, x0, x1, y0 + h + 0.15, z + 0.1, { mat: S2, trim: white, h: 1.3, step: 1.5 });
  };
  const bastion = (x, y0, h, z, rad, cap = true) => {
    turned(b, x, y0 - 8, z, [[rad * 1.12, 0], [rad, h + 8]], S2, { seg: 12 });
    turned(b, x, y0 + h - 0.2, z, [[rad * 1.12, 0], [rad * 1.12, 0.6], [rad * 0.95, 0.7]], white, { seg: 12 });
    if (cap) chhatri(b, x, y0 + h + 0.5, z, { r: rad * 0.72, h: rad * 0.75, stone: S, domeMat: 'stone#e8c494', seg: 12 });
  };
  // the long lower wall, then the palace courts stepping back and up
  block(-62, -30, 0, 9, 4, 2); block(-30, 6, 0, 12, 0, 3); block(6, 44, 0, 8, 6, 2);
  block(-46, -12, 9, 10, -9, 2); block(-12, 26, 12, 12, -12, 3); block(28, 52, 8, 9, -8, 2);
  block(-22, 12, 24, 9, -24, 2); block(20, 34, 20, 13, -22, 3, 8);
  for (const [x, y0, h, z, rad] of [[-62, 0, 11, 4, 4], [-30, 0, 14, 1, 3.4], [6, 0, 14, 4, 3.4], [44, 0, 10, 6, 4.2], [-46, 9, 12, -9, 3], [-12, 12, 15, -12, 2.8], [26, 12, 15, -12, 2.8], [-22, 24, 11, -24, 2.6], [12, 24, 11, -24, 2.6], [52, 8, 11, -8, 2.8]]) bastion(x, y0, h, z, rad);
  // the great gate pavilion
  b.box(-8, 12, -8, 2, 24, -5, S);
  archBay(b, { x0: -8, x1: 2, y0: 12, y1: 24, z: -4.95, type: 'cusped', w: 6, sill: 12.2, apex: 21, depth: 1.6, wall: S, fill: D, trim: white, trimW: 0.3, seg: 16 });
  for (const x of [-7.4, 1.4]) chhatri(b, x, 24.2, -6.5, { r: 1.6, h: 1.8, stone: S, seg: 10 });
}
function rampart(b) {
  b.box(-10, -7, -1.1, 10, 4.2, 1.1, 'stone#cfa878');
  for (let i = 0; i < 12; i++) { const x = -9.2 + i * 1.66; b.box(x - 0.5, 4.2, 0.7, x + 0.5, 5.1, 1.1, 'stone#dcb684'); b.dome(x, 5.1, 0.9, 0.5, 'stone#dcb684', { h: 0.32, seg: 8, steps: 2 }); }
  turned(b, -10, -8, 0, [[2.4, 0], [2.1, 14.4]], 'stone#c89a68', { seg: 10 });
  turned(b, -10, 6.4, 0, [[2.35, 0], [2.35, 0.4], [1.9, 0.5]], 'paint#e8d8b8', { seg: 10 });
}
function tripoliaGate(b, sign, half) {
  const wall = `plaster${PINK}`, white = `paint${CHUNA}`, w = half + 0.7;
  for (const s of [-1, 1]) {
    b.box(s * w, -1, -2.2, s * (w + 5.2), 9, 2.2, wall);
    for (const [ry, z] of [[0, 2.22], [Math.PI, 2.22]]) b.at(s * (w + 2.6), 0, 0, ry, () => {
      archBay(b, { x0: -2.6, x1: 2.6, y0: 0, y1: 5.4, z, type: 'cusped', w: 3, sill: 0.05, apex: 4.4, depth: 0.4, wall, fill: 'door#7a3a2a', trim: white, trimW: 0.14 });
      archBay(b, { x0: -2.6, x1: 2.6, y0: 5.4, y1: 9, z, type: 'cusped', w: 1.5, sill: 6, apex: 8.2, depth: 0.25, wall, fill: 'lattice#b97a62', trim: white, trimW: 0.09 });
    });
    chhatri(b, s * (w + 2.6), 9.9, 0, { r: 1.9, h: 2.1, stone: `plaster${PINK_L}`, seg: 12 });
  }
  const pts = archPts(0, 0, w * 2, 4.4, 8.3, 'cusped', 32);
  for (let i = 1; i < pts.length - 2; i++) {
    const [ax, ay] = pts[i], [bx, by] = pts[i + 1];
    if (bx - ax > 0.003) {
      b.quad(V(ax, ay, 2.2), V(bx, by, 2.2), V(bx, 10, 2.2), V(ax, 10, 2.2), wall);
      b.quad(V(bx, by, -2.2), V(ax, ay, -2.2), V(ax, 10, -2.2), V(bx, 10, -2.2), wall);
      b.quad(V(ax, ay, -2.2), V(bx, by, -2.2), V(bx, by, 2.2), V(ax, ay, 2.2), `plaster${PINK_D}`, { double: true });
      for (const z of [-2.23, 2.23]) b.quad(V(ax, ay, z), V(bx, by, z), V(bx, by + 0.22, z), V(ax, ay + 0.22, z), white, { double: true });
    }
  }
  b.box(-w - 5.4, 9, -2.5, w + 5.4, 9.3, 2.5, white).box(-w - 1, 9.3, -2.2, w + 1, 10, 2.2, wall);
  parapet(b, -w - 1, w + 1, 10, 2.2, { mat: wall, trim: white, h: 1.1, step: 0.8 });
  b.sign(sign, 0, 9.1, 2.56, { width: 4, back: false });
  b.at(0, 0, 0, Math.PI, () => b.sign(sign, 0, 9.1, 2.56, { width: 4, back: false }));
  for (const x of [-3, 0, 3]) chhatri(b, x, 10.8, 0, { r: x ? 0.9 : 1.25, h: x ? 1.2 : 1.7, stone: `plaster${PINK_L}`, seg: 10 });
}
// the seven-storey Isarlat (Swargasuli) minaret
function isarlat(b) {
  const wall = `plaster${PINK}`, pale = `plaster${PINK_L}`, white = `paint${CHUNA}`;
  b.box(-6, -1, -6, 6, 1.6, 6, 'stone#c49a86');
  let y = 1.6;
  for (let t = 0; t < 7; t++) {
    const rad = 4.4 - t * 0.33, h = 5.4 - t * 0.2;
    turned(b, 0, y, 0, [[rad, 0], [rad * 0.96, h]], wall, { seg: 8 });
    for (let k = 0; k < 8; k++) b.at(0, y, 0, (k * TAU) / 8 + Math.PI / 8, () => {
      const d = rad * 0.93, hw = rad * 0.34;
      archBay(b, { x0: -hw, x1: hw, y0: 0.3, y1: h - 0.5, z: d + 0.06, type: 'cusped', w: hw * 1.1, sill: 1.1, apex: h - 1.3, depth: 0.12, wall: pale, fill: k % 2 ? 'lattice#b97a62' : 'window', trim: white, trimW: 0.07, seg: 8 });
    });
    y += h;
    turned(b, 0, y - 0.45, 0, [[rad * 0.96, 0], [rad + 0.55, 0.35], [rad + 0.55, 0.55], [rad * 0.9, 0.6]], white, { seg: 8 });
    for (let k = 0; k < 8; k++) { const a = (k * TAU) / 8; turned(b, Math.sin(a) * rad, y - 2, Math.cos(a) * rad, [[0.16, 0], [0.16, 2.4], [0.3, 2.7], [0.02, 3.05]], pale, { seg: 6 }); }
  }
  chhatri(b, 0, y, 0, { r: 2.2, h: 2.8, stone: pale, domeMat: 'paint#f0e0cc', seg: 16 });
}
// Albert Hall: the Indo-Saracenic museum in cream sandstone, arcades under domed kiosks
function albertHall(b) {
  const S = floodlit('stone', '#e8ce9e'), S2 = floodlit('stone', '#d2ae7c'), white = 'paint#f6ead2';
  b.box(-36, -1, -14, 36, 1.8, 3, S2);
  for (let i = -8; i <= 8; i++) {
    const x = i * 4;
    if (Math.abs(i) <= 1) continue;
    archBay(b, { x0: x - 2, x1: x + 2, y0: 1.8, y1: 8, z: 1.6, type: 'pointed', w: 2.9, sill: 1.82, apex: 7, depth: 2.2, wall: S, fill: 'lattice#d8b890', trim: white, trimW: 0.16, seg: 12 });
    archBay(b, { x0: x - 2, x1: x + 2, y0: 8.4, y1: 13, z: -0.4, type: 'cusped', w: 2, sill: 9.1, apex: 12, depth: 0.45, wall: S, fill: 'window', trim: white, trimW: 0.12 });
    b.box(x - 2.2, 1.8, 1.6, x - 1.8, 8, 2.1, S2);
  }
  b.box(-34, 1.8, -12, 34, 13, -0.6, S);
  b.box(-34.4, 8, -0.8, 34.4, 8.4, 2.3, white).box(-34.4, 13, -12.4, 34.4, 13.4, 0.4, white);
  parapet(b, -34, -7, 8.4, 2.2, { mat: S, trim: white, h: 0.9, step: 0.9 });
  parapet(b, 7, 34, 8.4, 2.2, { mat: S, trim: white, h: 0.9, step: 0.9 });
  parapet(b, -34, 34, 13.4, 0, { mat: S, trim: white, h: 1.1, step: 1.1 });
  // central tower
  b.box(-7, 1.8, -10, 7, 20, 2.4, S);
  archBay(b, { x0: -7, x1: 7, y0: 1.8, y1: 13.4, z: 2.8, type: 'cusped', w: 8, sill: 1.82, apex: 11.6, depth: 2.6, wall: S, fill: 'door#6a3a22', trim: white, trimW: 0.35, seg: 18 });
  for (let i = -1; i <= 1; i++) archBay(b, { x0: i * 4.4 - 2.2, x1: i * 4.4 + 2.2, y0: 13.8, y1: 19.6, z: 2.5, type: 'cusped', w: 2.6, sill: 14.6, apex: 18.4, depth: 0.5, wall: S, fill: 'lattice#d8b890', trim: white, trimW: 0.14 });
  b.box(-7.6, 20, -10.6, 7.6, 20.5, 3.2, white);
  parapet(b, -7.4, 7.4, 20.5, 3, { mat: S, trim: white, h: 1.1, step: 0.9 });
  chhatri(b, 0, 21.4, -3.4, { r: 4.4, h: 4.2, stone: S, domeMat: 'stone#d9c4a0', seg: 18 });
  for (const x of [-6.4, 6.4]) for (const z of [-8.6, 1.4]) chhatri(b, x, 20.4, z, { r: 1.5, h: 2.1, stone: S, seg: 10 });
  for (const x of [-32, -22, -12, 12, 22, 32]) chhatri(b, x, 13.4, -2.4, { r: x === -32 || x === 32 ? 2.6 : 1.7, h: x === -32 || x === 32 ? 2.8 : 1.9, stone: S, seg: 12 });
  for (let i = 0; i < 6; i++) b.box(-9 + i * 0.3, -1 + i * 0.4, 3 - i * 0.02, 9 - i * 0.3, -0.6 + i * 0.4, 8 - i * 0.82, 'stone#d8bc8c');
}

function jaipurSigns(kit) {
  // the old city paints its shop boards in one style: white with black Devanagari lettering
  const s = (hi, en) => kit.sign({ w: 4.4, h: 0.74, lines: [{ t: hi, size: 0.3 }, { t: en, size: 0.17, weight: 600 }], bg: '#f4ede0', fg: '#22160e', border: '#b9604a', lit: 0.18, wear: 0.8 });
  return {
    shops: [s('जयपुर बंधेज साड़ी', 'BANDHEJ & LEHERIYA'), s('राजस्थान जूती घर', 'JUTTI · MOJARI'), s('लाख की चूड़ियाँ', 'LAC BANGLES'), s('ब्लू पॉटरी', 'BLUE POTTERY')],
    gate: kit.sign({ w: 4, h: 0.55, lines: [{ t: 'त्रिपोलिया बाज़ार · TRIPOLIA BAZAR', size: 0.24 }], bg: '#f4ede0', fg: '#22160e', border: '#b9604a', lit: 0.3 }),
    kachori: s('प्याज़ कचौरी', 'MIRCHI BADA · LASSI'),
    piyau: s('शीतल जल प्याऊ', 'DRINKING WATER'),
    puppet: s('कठपुतली', 'RAJASTHANI PUPPETS'),
    chai: s('चाय की थड़ी', 'MASALA CHAI'),
  };
}

async function jaipurInit(assets, kit) {
  await herd(kit, ['camel'], ['camel', { lie: true }], ['cow', ZEBU], ['cow', { ...ZEBU, lie: true }], ['horse'], ['monkey'], ['peacock'], ['peacock', { fan: true }]);
  const { parts, make, small, lod } = partsFor(kit, 'jp');
  const sg = jaipurSigns(kit);
  const flip = (fn) => (b) => b.at(0, 0, 0, Math.PI, () => fn(b));
  for (let v = 0; v < 4; v++) { make(`shop${v}`, (b) => pinkShop(b, v, sg.shops[v], rng(70 + v))); await kit.breathe(); }
  lod('khejri', (b) => ghaf(b, rng(5)), (b) => ghaf(b, rng(5), 1));
  make('scrub', (b) => shrub(b, rng(6), ['leaf#7a7a42', 'leaf#8a8448', 'leaf#66703a'], 1.2, 70));
  make('dry', (b) => drybush(b, rng(7), 0.9, '#9a8660'));
  make('rampart', rampart);
  make('amber', amberFort);
  await kit.breathe();
  make('jalmahal', jalMahal);
  make('hawa', hawaMahal);
  make('marigoldbed', (b) => {
    // a long stone bed of marigolds and shrubs edging the square
    const r = rng(51);
    b.box(-9, -0.3, -1, 9, 0.35, 1, 'stone#c8927a');
    b.box(-8.8, 0.35, -0.82, 8.8, 0.45, 0.82, 'leaf#3c6a26');
    for (let i = 0; i < 260; i++) { const p = V((r() - 0.5) * 17.4, 0.45 + r() * 0.18, (r() - 0.5) * 1.5); b.blade(p, p.clone().add(V(0.14, 0.02, 0.02)), p.clone().add(V(0.05, 0.1, -0.09)), r() < 0.7 ? 'leaf#f28a0a' : 'leaf#f8c018'); }
  });
  await kit.breathe();
  make('tripolia', (b) => tripoliaGate(b, sg.gate, 4.6));
  make('isarlat', isarlat);
  make('albert', albertHall);
  await kit.breathe();
  make('autoT', flip((b) => autoRickshaw(b, { body: '#1f7a3a', hood: '#f2c21a' })));
  make('rickT', flip((b) => cycleRickshaw(b, { passenger: true, frame: '#8a2a2a', hood: '#1f6a8a' })));
  make('camelT', flip((b) => camelCart(b, { seed: 3, walking: true })));
  make('boat', (b) => countryBoat(b, { riders: 2 }));

  make('camels', (b) => {
    b.at(-2.6, 0, 0, Math.PI / 2, () => camelCart(b, { seed: 11 }));
    beast(b, 'camel', { x: 3.6, z: -0.6, ry: -0.9, pose: 'lie', seed: 12, cloth: '#c22a5a', cloth2: '#e8a81a' });
  });
  make('turbans', (b) => {
    // turban cloths, nine metres each, dyed in stripes and strung out in the sun to dry
    const r = rng(70), tones = ['#e8461e', '#f0c020', '#d82a6a', '#1f8a6a', '#e87a12', '#7a2a9a'];
    for (const z of [-1.4, 0.2]) {
      for (const x of [-4.4, 4.4]) { b.beam(V(x, -0.3, z), V(x * 0.97, 4.1, z), 0.11, 'wood#8a6a44'); b.beam(V(x, 1.9, z), V(x * 1.08, -0.2, z + 0.7), 0.07, 'wood#8a6a44'); }
      b.beam(V(-4.4, 4.0, z), V(4.4, 4.0, z), 0.08, 'wood#9a7a50');
      for (let i = 0; i < 9; i++) {
        const x = -3.9 + i * 0.93 + (z > 0 ? 0.3 : 0), c = tones[(i + (z > 0 ? 2 : 0)) % 6], c2 = tones[(i + 3) % 6], low = 0.35 + r() * 0.7;
        grid(b, 2, 14, (u, v) => V(x + u * 0.29 + 0.05 * noise(v * 0.7, i), lerp(low, 4.0, v / 14), z + 0.2 * noise(i * 1.3, v * 0.35) * (1 - v / 14)), 'fabric', { color: (u, v) => col((v + i) % 4 < 2 ? c : (v + i) % 4 === 2 ? '#f4ead8' : c2) });
      }
    }
    for (const [x, c] of [[-2.8, '#c22a5a'], [-0.9, '#e8a81a'], [1.5, '#1f6a8a']]) { turned(b, x, 0, 1.5, [[0.34, 0], [0.5, 0.4], [0.52, 0.46], [0.46, 0.46]], 'metal#8a6a50', { seg: 14 }); b.cyl(x, 0.4, 1.5, 0.45, 0.45, 0.03, `paint${c}`, { seg: 14 }); }
  });
  make('women', (b) => {
    // a piyau, the shaded stall where drinking water is given freely to passers-by
    b.box(-1.9, -0.3, -0.9, 1.9, 0.62, 0.7, `plaster${PINK}`).box(-2.0, 0.62, -0.98, 2.0, 0.74, 0.8, 'marble#efe6d8');
    for (let i = 0; i < 5; i++) pot(b, -1.45 + i * 0.72, 0.74, -0.35, 1.25, i % 2 ? '#a8502e' : '#b8663a');
    for (let i = 0; i < 4; i++) turned(b, -1.1 + i * 0.7, 0.74, 0.35, [[0.07, 0], [0.13, 0.08], [0.11, 0.17], [0.05, 0.22], [0.08, 0.26]], 'metal#d0a050', { seg: 12 });
    for (const x of [-2.1, 2.1]) for (const z of [-1.0, 0.85]) b.beam(V(x, 0, z), V(x, 2.7, z), 0.09, 'wood#6a4a2c');
    b.hip(0, 2.7, -0.08, 4.3, 2.0, 0.85, 'thatch#c0a060', { over: 0.45, ridge: false });
    b.sign(sg.piyau, 0, 2.42, 0.95, { width: 1.9 });
    b.box(-1.9, 0.15, 0.7, 1.9, 0.45, 0.72, `paint${CHUNA}`);
    for (const x of [-2.5, 2.55]) pot(b, x, 0, 0.6, 2.1, '#9a4a2a');
  });
  make('peacocks', (b) => {
    peacock(b, { x: 0, ry: 0.2, fan: true, seed: 8 }); peacock(b, { x: 2.3, z: 0.7, ry: -1.9, seed: 9 }); peacock(b, { x: -2, z: -0.4, ry: 2, seed: 10 });
    const r = rng(9); for (let i = 0; i < 9; i++) b.at((r() - 0.5) * 7, 0, (r() - 0.5) * 3 - 1.2, 0, () => drybush(b, r, 0.5, '#9a8a60'));
  });
  make('monkeys', (b) => {
    b.box(-5, -1.5, -0.35, 5, 1.1, 0.35, 'stone#cfa878').box(-5.1, 1.1, -0.42, 5.1, 1.26, 0.42, 'stone#e0c090');
    for (const [x, ry, s] of [[-3.4, 0.5, 1.1], [-2.6, -0.4, 0.6], [0.2, 0, 1.2], [1.2, 2.8, 0.9], [3.8, -0.9, 1]]) monkey(b, { x, y: 1.26, ry, s: s * 1.15 });
  });
  make('kachori', (b) => {
    const r = rng(14);
    stall(b, r, { w: 2.8, goods: 'fruit', colors: ['#c8821e', '#d89a2a', '#b8701a'], cloth: '#1f6a5a', vendor: { outfit: 'shirt', top: '#e8e4da', bottom: '#4a443a', head: 'cap', headColor: '#e8e4da' } });
    turned(b, -1.0, 0.88, -0.1, [[0.2, 0], [0.42, 0.14], [0.45, 0.17], [0.4, 0.17], [0.02, 0.04]], 'metal#2a2a2c', { seg: 14 });
    b.sign(sg.kachori, 0, 2.95, 0.82, { width: 3 });
  });
  make('puppets', (b) => {
    // kathputli: wooden-headed string puppets in bright skirts, hung in rows
    const r = rng(17), tones = ['#d8246a', '#e8821a', '#c2242a', '#1f8a6a', '#2a4aa0', '#8a2a8a', '#e8c020'];
    for (const x of [-2, 2]) b.beam(V(x, 0, 0), V(x, 2.6, 0), 0.08, 'wood#6a4428');
    for (const y of [2.55, 1.45]) b.beam(V(-2.1, y, 0), V(2.1, y, 0), 0.06, 'wood#6a4428');
    for (let row = 0; row < 2; row++) for (let i = 0; i < 9; i++) {
      const x = -1.68 + i * 0.42, y = 2.45 - row * 1.1, c = tones[(i + row * 3) % 7];
      b.beam(V(x, y + 0.1, 0.02), V(x, y - 0.05, 0.04), 0.008, 'fabric#222222');
      ball(b, x, y - 0.12, 0.05, 0.055, 0.07, 0.05, 'paint#c89a72', { seg: 7, rings: 5 });
      ball(b, x, y - 0.05, 0.045, 0.065, 0.045, 0.055, `fabric${tones[(i + 2) % 7]}`, { seg: 7, rings: 4 });
      for (const s of [-1, 1]) { ball(b, x + s * 0.018, y - 0.11, 0.098, 0.009, 0.007, 0.005, 'paint#141010', { seg: 4, rings: 2 }); limb(b, [V(x + s * 0.07, y - 0.24, 0.05), V(x + s * 0.17, y - 0.4, 0.09)], [0.02, 0.012], `fabric${c}`); }
      turned(b, x, y - 0.78, 0.05, [[0.16 + r() * 0.02, 0], [0.09, 0.3], [0.05, 0.56]], `fabric${c}`, { seg: 10, sz: 0.55, color: (u, j) => col(j === 0 ? '#e8c040' : c) });
    }
    b.sign(sg.puppet, 0, 2.98, 0.06, { width: 3.4 });
  });
  make('bangles', (b) => {
    const r = rng(20);
    stall(b, r, { w: 2.6, goods: 'bangles', colors: ['#c22a3a', '#e8a81a', '#1f8a5a', '#2a5ab0', '#a82a8a'], cloth: '#8a2a5a', vendor: { outfit: 'kurta', top: '#d8d0c0', bottom: '#d8d0c0', head: 'hair', beard: '#1a1410' } });
  });
  make('bluepottery', (b) => {
    const r = rng(23);
    b.box(-2.2, -0.3, -1, 2.2, 0.1, 0.9, 'stone#c8ac94');
    for (let k = 0; k < 3; k++) {
      b.box(-2.0, 0.55 + k * 0.6, -0.8, 2.0, 0.6 + k * 0.6, -0.25 + (2 - k) * 0.1, 'wood#6a4428');
      for (let i = 0; i < 9; i++) {
        const x = -1.76 + i * 0.44, y = 0.6 + k * 0.6, c = (i + k) % 3 ? '#1f4aa8' : '#1f8a9a', sc = 0.7 + r() * 0.4;
        if ((i + k * 2) % 4 === 0) turned(b, x, y, -0.5, [[0.08, 0], [0.19 * sc, 0.03], [0.21 * sc, 0.06]], `paint${c}`, { seg: 12, color: (u, j) => col(j === 1 && u % 2 ? '#eef2f4' : c) });
        else turned(b, x, y, -0.5, [[0.07 * sc, 0], [0.16 * sc, 0.12 * sc], [0.15 * sc, 0.24 * sc], [0.06 * sc, 0.34 * sc], [0.09 * sc, 0.42 * sc]], `paint${c}`, { seg: 12, color: (u, j) => col(j === 2 && u % 2 === 0 ? '#eef2f4' : c) });
      }
    }
    for (let i = 0; i < 6; i++) pot(b, -1.8 + i * 0.7, 0.1, 0.5, 0.8 + r() * 0.3, i % 2 ? '#1f4aa8' : '#2a9aa8');
    awning(b, -2.3, 2.3, 2.75, -0.85, 1.7, 'fabric#2a5a9a', { drop: 0.35 });
  });
  make('bandhani', (b) => {
    // long lengths of tie-dyed cloth drying on a bamboo frame
    const r = rng(25), tones = ['#d8246a', '#e8821a', '#c2242a', '#1f8a6a', '#e8c020', '#7a2aa0'];
    for (const x of [-6, -2, 2, 6]) b.beam(V(x, 0, -0.6), V(x, 4.4, -0.6), 0.11, 'wood#a98a52');
    b.beam(V(-6.2, 4.35, -0.6), V(6.2, 4.35, -0.6), 0.09, 'wood#a98a52');
    for (let i = 0; i < 9; i++) {
      const x = -5.6 + i * 1.28, c = tones[i % 6], wave = r() * 6;
      grid(b, 3, 12, (u, v) => V(x + u * 0.36, 4.35 - (1 - v / 12) * 3.9, -0.6 + 0.14 * Math.sin(v / 12 * 7 + wave) * (1 - v / 12)), 'fabric', { color: (u, v) => col((u + v * 2) % 5 === 0 ? '#f8eede' : c) });
      grid(b, 3, 12, (u, v) => V(x + (3 - u) * 0.36, 4.35 - (1 - v / 12) * 3.9, -0.62 + 0.14 * Math.sin(v / 12 * 7 + wave) * (1 - v / 12)), 'fabric', { color: (u, v) => col((u + v * 2) % 5 === 0 ? '#f8eede' : c) });
    }
  });
  make('chai', (b) => {
    const r = rng(28);
    stall(b, r, { w: 2.2, goods: 'pots', colors: ['#b8623a'], cloth: '#7a3a12', vendor: { outfit: 'kurta', top: '#c8c0ac', bottom: '#c8c0ac', head: 'turban', headColor: '#f0c020', beard: '#2a2018' } });
    b.sign(sg.chai, 0, 2.9, 0.82, { width: 2.6 });
  });
  make('cows', (b) => { beast(b, 'cow', { x: 0, ry: 1.4, pose: 'lie', coat: '#e8e2d6', seed: 30 }); beast(b, 'cow', { x: 2.6, z: -0.3, ry: -0.5, coat: '#b8a890', seed: 31 }); heap(b, rng(2), 1.4, 0, 0.8, '#8a9a34', 0.4, 36, 0.05); });
  make('pigeonsgrain', (b) => {
    const r = rng(32);
    for (let i = 0; i < 46; i++) {
      const x = (r() - 0.5) * 7, z = (r() - 0.5) * 3.4, a = r() * TAU, tone = r() < 0.7 ? '#7a828c' : '#b8b8b4';
      ball(b, x, 0.11, z, 0.07, 0.065, 0.13, `paint${tone}`, { rot: [0.15, a, 0], seg: 7, rings: 4 });
      ball(b, x + Math.sin(a) * 0.11, 0.18, z + Math.cos(a) * 0.11, 0.038, 0.04, 0.042, 'paint#4a5a70', { seg: 6, rings: 3 });
      b.blade(V(x - Math.sin(a) * 0.1, 0.12, z - Math.cos(a) * 0.1), V(x - Math.sin(a) * 0.24 + 0.03, 0.09, z - Math.cos(a) * 0.24), V(x - Math.sin(a) * 0.24 - 0.03, 0.09, z - Math.cos(a) * 0.24), 'paint#5a626c');
    }
  });
  make('fountain', (b) => {
    turned(b, 0, -0.3, 0, [[4.6, 0], [4.6, 0.8], [4.2, 0.85], [4.2, 0.55], [0.3, 0.5]], 'stone#d8ac94', { seg: 20 });
    turned(b, 0, 0.3, 0, [[0.5, 0], [0.32, 1.1], [1.6, 1.4], [1.5, 1.55], [0.2, 1.5], [0.16, 2.6], [0.75, 2.8], [0.7, 2.92], [0.08, 2.9], [0.05, 3.5]], 'stone#e8c4ac', { seg: 16 });
    turned(b, 0, 0.5, 0, [[4.15, 0], [0.01, 0.01]], 'glass#6a9ab8', { seg: 20 });
  });

  const kites = (f, count, spread) => {
    const tones = ['#e8244a', '#f0c020', '#1f8ae8', '#28b06a', '#f07a18', '#8a3ad8', '#f0f0f0'];
    const list = Array.from({ length: count }, (_, i) => ({ s: f.at - spread / 2 + f.rnd() * spread, d: (f.rnd() < 0.5 ? -1 : 1) * (8 + f.rnd() * 36), h: 18 + f.rnd() * 34, ph: f.rnd() * 6, c: tones[i % 7] }));
    const geo = f.own(new THREE.BufferGeometry());
    geo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0.55, 0, -0.45, 0, 0, 0, -0.55, 0, 0, 0.55, 0, 0, -0.55, 0, 0.45, 0, 0], 3));
    geo.computeVertexNormals();
    const mat = f.own(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.7, emissive: '#000000' }));
    const mesh = f.own(new THREE.InstancedMesh(geo, mat, count));
    const c = new THREE.Color();
    list.forEach((k, i) => mesh.setColorAt(i, c.set(k.c)));
    const lines = new Float32Array(count * 6), lineGeo = f.own(new THREE.BufferGeometry());
    lineGeo.setAttribute('position', new THREE.BufferAttribute(lines, 3));
    const line = new THREE.LineSegments(lineGeo, f.own(new THREE.LineBasicMaterial({ color: '#9a948c', transparent: true, opacity: 0.16 })));
    mesh.frustumCulled = line.frustumCulled = false;
    f.group.add(mesh, line);
    const o = new THREE.Object3D();
    const update = ({ t } = { t: 0 }) => {
      list.forEach((k, i) => {
        const p = f.pos(k.s, k.d, f.roadY(k.s) + k.h + Math.sin(t * 0.9 + k.ph) * 1.6);
        p.x += Math.sin(t * 0.55 + k.ph) * 2.6; p.z += Math.cos(t * 0.4 + k.ph) * 1.4;
        o.position.copy(p); o.rotation.set(-0.3, Math.sin(t * 0.3 + k.ph) * 0.4, Math.sin(t * 1.7 + k.ph) * 0.3); o.scale.setScalar(1.25); o.updateMatrix();
        mesh.setMatrixAt(i, o.matrix);
        const q = f.pos(k.s + 6, Math.sign(k.d) * (f.half + 8), f.roadY(k.s) + 11);
        lines.set([p.x, p.y - 0.6, p.z, q.x, q.y, q.z], i * 6);
      });
      mesh.instanceMatrix.needsUpdate = true; lineGeo.attributes.position.needsUpdate = true;
    };
    update();
    return { update };
  };
  const place = (name, dist, side, { dz = 0, face = 'road', y = 0, rot = 0 } = {}) => (f) => {
    const s = f.at + dz; f.put(`jp_${name}`, s, side * (f.half + dist), { face, rot, y: f.roadY(s) - 0.06 + y });
  };

  const populate = (f) => {
    for (let s = f.s0; s < f.s0 + f.length; s += 1) {
      const seg = f.segmentAt(s), id = seg.id, pave = f.half + seg.pavement;
      if (id === 'bazaar' && s % 8 === 4) {
        for (const side of [-1, 1]) {
          const d = side * (pave + 3.4), v = [0, 1, 2, 3, 1, 0][((s / 8) | 0) % 6] ?? 0;
          if (!f.free(s, d, 3.4)) continue;
          f.put(`jp_shop${(v + (side > 0 ? 2 : 0)) % 4}`, s, d, { face: 'road', y: f.roadY(s) - 0.05, scale: [1.015, 1, 1] });
          f.reserve(s - 4, s + 4, d - 3.6, d + 3.6);
          if (f.rnd() < 0.28) f.put(`jp_shop${(v + 1) % 4}`, s + 2, side * (pave + 14), { face: 'road', y: f.roadY(s) - 0.4, scale: [1.1, 1.2, 1] });
        }
      }
      if (id === 'amber' && s % 20 === 10) {
        for (const side of [-1, 1]) {
          const d = side * (side > 0 ? 150 : 118);
          if (f.free(s, d, 14)) f.put('jp_rampart', s, d, { face: 'road', y: f.groundY(s, d) - 0.5, scale: [1.06, 1, 1] });
        }
      }
    }
  };

  const events = {
    amber(f) { f.put('jp_amber', f.at + 40, f.half + 108, { face: 'road', rot: 0.35, y: f.groundY(f.at + 40, f.half + 96) - 5, scale: 1.55 }); },
    peacocks: place('peacocks', 4.5, -1),
    camels: place('camels', 3.6, 1),
    monkeys: place('monkeys', 2.4, -1),
    turbans: place('turbans', 2.4, 1),
    women: place('women', 2.2, -1),
    jalmahal(f) {
      f.put('jp_jalmahal', f.at, -(f.half + 112), { face: 'road', y: f.level + 0.1 });
      const boats = [[-60, -52, 1.5], [46, -74, -1.3]].map(([ds, d, ry]) => {
        const m = shadowed(new THREE.Mesh(parts.jp_boat.geometry, parts.jp_boat.material));
        f.add(m, f.at + ds, d, { y: f.level - 0.08 }); m.rotation.y = ry; return m;
      });
      return { update: ({ t }) => boats.forEach((m, i) => { m.position.y = f.level - 0.1 + 0.04 * Math.sin(t + i * 3); }) };
    },
    kites(f) { return kites(f, 26, 160); },
    citygate(f) { f.put('jp_tripolia', f.at, 0, { y: f.roadY(f.at) - 0.05, rot: f.heading(f.at) }); },
    kachori: place('kachori', 1.6, -1),
    puppets: place('puppets', 1.8, 1),
    bangles: place('bangles', 1.6, -1),
    bluepottery: place('bluepottery', 1.6, 1),
    bandhani: place('bandhani', 3.6, -1),
    chai: place('chai', 1.6, 1),
    cows: place('cows', 3.0, -1),
    // the palace turns a shoulder to oncoming traffic across an open square, so it is seen whole on the way in
    hawamahal(f) { const at = f.at + 96; f.put('jp_hawa', at, -(f.half + 23), { face: 'road', rot: -0.6, y: f.roadY(at) - 0.1 }); for (const ds of [8, 40, 68]) f.put('jp_marigoldbed', f.at + ds, -(f.half + 8), { y: f.roadY(f.at + ds) - 0.05, rot: f.heading(f.at + ds) + HALF_PI }); },
    isarlat(f) {
      f.put('jp_isarlat', f.at, f.half + 17, { face: 'road', y: f.roadY(f.at) - 0.2 });
      for (let i = 0; i < 4; i++) f.put(`jp_shop${i}`, f.at - 18 + i * 12, f.half + 30, { face: 'road', y: f.roadY(f.at) - 0.1 });
    },
    fountain(f) { f.put('jp_fountain', f.at, f.half + 8, { y: f.roadY(f.at) - 0.1 }); f.put('jp_turbans', f.at + 8, f.half + 4.5, { face: 'road', y: f.roadY(f.at + 8) - 0.05 }); },
    // the museum stands back across its lawns, turned towards traffic coming up to it
    alberthall(f) {
      const at = f.at + 90;
      f.put('jp_albert', at, f.half + 44, { face: 'road', rot: 0.55, y: f.roadY(at) - 0.1 });
      f.build((b) => { for (const x of [-20, 20]) b.box(x - 13, -0.6, -9, x + 13, 0.05, 9, 'leaf#5f8a36'); b.box(-6, -0.6, -12, 6, 0.08, 12, 'stone#d8b8a0'); }, at - 10, f.half + 20, { face: 'road', y: f.roadY(at) - 0.06 });
      for (const ds of [14, 46]) f.put('jp_marigoldbed', f.at + ds, f.half + 8, { y: f.roadY(f.at + ds) - 0.05, rot: f.heading(f.at + ds) + HALF_PI });
    },
    pigeons: (f) => { place('pigeonsgrain', 3.4, 1)(f); },
  };

  return {
    parts, populate, events,
    backdrop(b) {
      // the Aravalli: old rounded rocky ridges with scrub, crowned here and there by walls
      for (const [r0, r1, h, haze, order, seed] of [[950, 1200, 85, 0.26, -22, 0], [1500, 1950, 135, 0.42, -30, 5]]) {
        b.range({ r0, r1, na: 720, nr: 16, height: (x, z, th, t) => b.crest(t, x, z) * b.sunGap(th, 0.4) * h * Math.max(0.1, b.fbm(x / 260 + seed, z / 260) * 0.9 + 0.55 + 0.18 * b.ridged(x / 90, z / 90)) },
          { rock: '#5e4434', rock2: '#7a5a42', veg: '#44462a', vegLine: h * 0.8, vegAmt: 0.85, haze, bump: 0.8, mist: 0.22 }, order);
      }
      b.skyline({ seed: 9, count: 150, height: [6, 16], width: [10, 22], colours: ['#c9795c', '#d89880', '#b86a52', '#e8d0c0'], haze: 0.6, near: 850, depth: 380, spread: 2.2 });
    },
    setNight() {},
  };
}

const JAIPUR_AMBER = (s, a, ry, level, side) => ry - 0.4 + smooth(22, 150, a) * (side > 0 ? 40 : 26) * (0.55 + 0.75 * ridged(s / 190 + side * 3, a / 170)) + 1.6 * fbm(s / 21, a / 19) * smooth(9, 30, a);

const JAIPUR = {
  id: 'in-jaipur', country: 'Ấn Độ', name: 'Jaipur', flag: '🇮🇳', continent: 'asia', leftHand: true,
  blurb: 'Thành phố Hồng: Hawa Mahal, cung điện nước Jal Mahal và pháo đài Amber trên núi Aravalli',
  kind: ['city', 'monument', 'lake', 'hills'], season: 'winter',
  road: { lanes: 2, laneWidth: 3.4, shoulder: 0.5, surface: 'asphalt', bend: 0.35, markings: { centre: 'dashed-white', edge: 'white' }, height: (s) => 6 + 1.2 * Math.sin(s / 260) * (1 - smooth(2500, 3000, s)) },
  water: { level: 0, color: '#4a6a6a', mix: 0.5, waves: 0.18 },
  times: { sunset: 4, day: 3, dawn: 2, night: 2 },
  weather: { clear: 6, overcast: 2, rain: 0.6, storm: 0, snow: 0, fog: 0.8 },
  air: { tint: '#e0bba0', mix: 0.13, near: 220, far: 1350 },
  life: [],
  traffic: {
    density: 0.8,
    mix: { scooter: 6, moto: 6, hatch: 3, sedan: 1.5, suv: 1.2, bus: 0.8, bicycle: 2.5, minivan: 0.5 },
    local: [
      { id: 'auto', part: 'jp_autoT', kmh: 30, share: 2, reason: 'Xe tuk-tuk xanh vàng của Jaipur' },
      { id: 'rickshaw', part: 'jp_rickT', kmh: 11, share: 1, lane: 'edge', reason: 'Xích lô đạp trong phố cổ' },
      { id: 'camel', part: 'jp_camelT', kmh: 6, share: 0.6, lane: 'edge', reason: 'Xe lạc đà kéo hàng, đặc trưng Rajasthan' },
    ],
  },
  people: { density: 0.95, dress: ['khăn safa sặc sỡ', 'lehenga', 'sari', 'kurta pyjama', 'odhni trùm đầu', 'áo len mùa đông'], activities: ['thả diều', 'bán vòng tay lắc', 'nhuộm vải bandhani', 'múa rối', 'uống chai', 'cho bồ câu ăn'] },
  signs: { style: 'vienna', lang: 'hi', name: 'JAIPUR', alt: 'जयपुर', board: { bg: '#10513a' } },
  authentic: {
    amber: 'Pháo đài Amber trên sườn núi Aravalli, cách Jaipur 11 km',
    peacocks: 'Công xanh sống hoang trên đồi Aravalli',
    camels: 'Lạc đà kéo xe là cảnh quen thuộc của Rajasthan',
    monkeys: 'Khỉ rhesus trên tường thành Amber',
    turbans: 'Khăn turban dài chín mét nhuộm sọc lehariya, căng phơi ngoài trời ở Rajasthan',
    women: 'Piyau: quầy nước uống miễn phí với nồi đất matka, quen thuộc ở Rajasthan',
    jalmahal: 'Jal Mahal, cung điện nổi giữa hồ Man Sagar',
    kites: 'Tháng Giêng Jaipur thả diều dày đặc trời mừng Makar Sankranti',
    citygate: 'Cổng ba nhịp kiểu Tripolia của thành cổ Jaipur',
    kachori: 'Kachori nhân hành là món ăn vặt nổi tiếng Jaipur',
    puppets: 'Kathputli, rối dây truyền thống Rajasthan',
    bangles: 'Vòng tay lắc (lac) làm ở phố Maniharon ka Rasta',
    bluepottery: 'Gốm xanh Jaipur, nghề thủ công trứ danh',
    bandhani: 'Vải nhuộm buộc bandhani phơi trên sào ở Rajasthan',
    chai: 'Quán chai vỉa hè',
    cows: 'Bò nằm thảnh thơi giữa phố Ấn Độ',
    hawamahal: 'Hawa Mahal, Cung điện Gió với 953 ô cửa sổ',
    isarlat: 'Tháp Isarlat bảy tầng giữa phố cổ',
    fountain: 'Quảng trường chaupar có đài phun nước ở ngã tư phố cổ',
    alberthall: 'Bảo tàng Albert Hall kiến trúc Indo-Saracenic trong vườn Ram Niwas',
    pigeons: 'Người dân rải thóc cho bồ câu trước Albert Hall',
  },
  route: {
    length: 6400, limit: 45,
    zones: [{ from: 0, limit: 50 }, { from: 2650, limit: 30 }, { from: 5500, limit: 45 }],
    blend: 90,
    segments: [
      { at: 0, id: 'amber', name: 'Đường dưới pháo đài Amber', pavement: 0, verge: 2,
        terrain: sides(JAIPUR_AMBER), ground: { verge: ['sand', [1.15, 0.9, 0.68]], land: ['soil', [1.3, 1.02, 0.72]], shore: ['sand', [1, 0.85, 0.65]], rock: { above: 16, tint: [1.35, 1.0, 0.76] } },
        plants: [
          { kind: 'jp_khejri', per100: 7, d: [8, 60], scale: [0.7, 1.15] },
          { kind: 'jp_scrub', per100: 40, d: [6, 130], scale: [0.6, 1.4], bias: 1 },
          { kind: 'jp_dry', per100: 30, d: [5.5, 40], scale: [0.6, 1.2] },
          { kind: 'rock', per100: 8, d: [9, 90], h: [0.6, 2.4], tint: '#d8a880' },
          { kind: 'grass', per100: 70, d: [5.4, 14], h: [0.2, 0.5], tint: '#d8c488' },
        ] },
      { at: 1500, id: 'lake', name: 'Hồ Man Sagar và Jal Mahal', pavement: 2.4, kerb: '#d8a890', verge: 1.2,
        terrain: sides(river({ from: 8.6, width: 210, depth: 2.6, bank: 0.4, far: 30 }), (s, a, ry, level) => ry - 0.3 + smooth(40, 190, a) * 38 * (0.5 + ridged(s / 170, a / 150)) + fbm(s / 20, a / 20) * smooth(10, 30, a)),
        ground: { verge: ['soil', [1.2, 1.0, 0.76]], pave: ['paving', [1.1, 0.72, 0.58]], land: ['soil', [1.25, 1.0, 0.72]], shore: ['rock', [1.1, 0.9, 0.75]], rock: { above: 18, tint: [1.3, 1, 0.78] } },
        plants: [
          { kind: 'palm', every: 26, d: [6.6, 7], side: 'left', h: [6, 8], onPavement: true },
          { kind: 'jp_khejri', per100: 9, d: [8, 80], side: 'right', scale: [0.8, 1.2] },
          { kind: 'jp_scrub', per100: 30, d: [6, 120], side: 'right', scale: [0.6, 1.4], bias: 1 },
          { kind: 'broad', per100: 12, d: [230, 300], side: 'left', h: [6, 10], tint: '#9aa870', wet: true },
          { kind: 'grass', per100: 40, d: [6, 12], side: 'right', h: [0.2, 0.4], tint: '#d0c080' },
        ] },
      { at: 2650, id: 'walls', name: 'Tường thành Phố Hồng', pavement: 2.2, kerb: '#c8907a', terrain: sides(flat({ drop: 0.15, rough: 0.08 })),
        ground: { pave: ['paving', [1.12, 0.7, 0.55]], verge: ['soil', [1.15, 0.85, 0.65]], land: ['soil', [1.25, 0.95, 0.7]] },
        plants: [
          { kind: 'jp_khejri', per100: 6, d: [9, 30], scale: [0.8, 1.1] },
          { kind: 'broad', per100: 7, d: [20, 60], h: [6, 9], tint: '#b0bc80' },
          { kind: 'grass', per100: 30, d: [6.5, 12], h: [0.2, 0.4], tint: '#c8bc78' },
        ] },
      { at: 2980, id: 'bazaar', name: 'Phố Hồng: chợ Johari', pavement: 3.2, kerb: '#d89a80', terrain: sides(flat({ drop: 0.1, rough: 0.04 })),
        ground: { pave: ['paving', [1.1, 0.72, 0.58]], verge: ['paving', [1.0, 0.7, 0.56]], land: ['paving', [0.95, 0.72, 0.6]] },
        plants: [{ kind: 'broad', per100: 2.4, d: [28, 60], h: [7, 10], tint: '#a8b880' }, { kind: 'broad', per100: 8, d: [60, 130], h: [7, 11], tint: '#a0ac78' }] },
      { at: 4700, id: 'chaupar', name: 'Quảng trường và tháp Isarlat', pavement: 3.6, kerb: '#d89a80', terrain: sides(flat({ drop: 0.1, rough: 0.04 })),
        ground: { pave: ['paving', [1.1, 0.74, 0.6]], verge: ['paving', [1.0, 0.72, 0.58]], land: ['paving', [1.05, 0.78, 0.64]] },
        plants: [{ kind: 'broad', per100: 4, d: [28, 60], h: [6, 9], tint: '#a8b880' }, { kind: 'palm', per100: 2.4, d: [9, 26], h: [6, 9], side: 'left' }] },
      { at: 5450, id: 'ramniwas', name: 'Vườn Ram Niwas và Albert Hall', pavement: 2.4, kerb: '#d8b898', terrain: sides(flat({ drop: 0.2, rough: 0.1 })),
        ground: { pave: ['paving', [1.0, 0.8, 0.68]], verge: ['soil', [1.1, 0.9, 0.7]], land: ['meadow', [0.85, 1.12, 0.6]] },
        plants: [
          { kind: 'palm', every: 22, d: [7, 7.2], h: [7, 9], onPavement: false },
          { kind: 'broad', per100: 9, d: [10, 70], h: [6, 10], tints: ['#b8c888', '#a8c078'] },
          { kind: 'grass', per100: 80, d: [6.8, 18], h: [0.15, 0.3], tint: '#a8d070' },
          { kind: 'jp_scrub', per100: 16, d: [8, 14], scale: [0.6, 0.9] },
        ] },
    ],
    events: [
      { at: 140, span: 8, kind: 'camels', name: 'Đoàn xe lạc đà', clear: [4, 14] },
      { at: 340, span: 8, kind: 'peacocks', name: 'Chim công trên đồi', clear: [-14, -4] },
      { at: 560, span: 40, kind: 'amber', name: 'Pháo đài Amber', lead: 1100, trail: 320, clear: [60, 180] },
      { at: 760, span: 8, kind: 'women', name: 'Quầy nước piyau bên đường', clear: [-10, -4] },
      { at: 980, span: 12, kind: 'monkeys', name: 'Khỉ trên tường đá', clear: [-10, -4] },
      { at: 1180, span: 8, kind: 'turbans', name: 'Phơi khăn turban mới nhuộm', clear: [4, 10] },
      { at: 1390, span: 8, kind: 'camels', name: 'Lạc đà nghỉ chân', clear: [4, 14] },
      { at: 1580, span: 8, kind: 'chai', name: 'Quán chai ven hồ', clear: [4, 10] },
      { at: 1790, span: 12, kind: 'bandhani', name: 'Phơi vải bandhani', clear: [-12, -4] },
      { at: 2100, span: 40, kind: 'jalmahal', name: 'Jal Mahal giữa hồ Man Sagar', lead: 1100, trail: 300 },
      { at: 2330, span: 8, kind: 'women', name: 'Quán nước bên hồ', clear: [-10, -4] },
      { at: 2520, span: 10, kind: 'puppets', name: 'Sạp rối kathputli', clear: [4, 12] },
      { at: 2720, span: 8, kind: 'cows', name: 'Bò thiêng nghỉ trưa', clear: [-10, -4] },
      { at: 2940, kind: 'citygate', name: 'Cổng vào Phố Hồng', clear: [[-16, -4], [4, 16]] },
      { at: 3120, span: 60, kind: 'kites', name: 'Trời đầy diều' },
      { at: 3270, span: 8, kind: 'bangles', name: 'Hàng vòng tay lắc', clear: [-9, -4] },
      { at: 3440, span: 8, kind: 'kachori', name: 'Hàng kachori nóng', clear: [-9, -4] },
      { at: 3610, span: 10, kind: 'bluepottery', name: 'Gốm xanh Jaipur', clear: [4, 9] },
      { at: 3810, span: 118, kind: 'hawamahal', name: 'Hawa Mahal, Cung điện Gió', lead: 900, trail: 200, clear: [-48, -4] },
      { at: 4080, span: 8, kind: 'chai', name: 'Chai nhìn sang Hawa Mahal', clear: [4, 9] },
      { at: 4240, span: 10, kind: 'puppets', name: 'Rối dây phố cổ', clear: [4, 9] },
      { at: 4400, span: 60, kind: 'kites', name: 'Diều trên mái phố' },
      { at: 4540, span: 8, kind: 'bangles', name: 'Tiệm vòng lắc', clear: [-9, -4] },
      { at: 4760, span: 14, kind: 'fountain', name: 'Đài phun Badi Chaupar', clear: [4, 18] },
      { at: 5000, span: 24, kind: 'isarlat', name: 'Tháp Isarlat', lead: 900, clear: [4, 44] },
      { at: 5200, span: 8, kind: 'camels', name: 'Xe lạc đà qua quảng trường', clear: [4, 14] },
      { at: 5380, span: 8, kind: 'kachori', name: 'Sạp ăn vặt', clear: [-12, -4] },
      { at: 5640, span: 10, kind: 'pigeons', name: 'Đàn bồ câu', clear: [4, 14] },
      { at: 5820, span: 130, kind: 'alberthall', name: 'Bảo tàng Albert Hall', lead: 800, trail: 260, clear: [4, 70] },
      { at: 6070, span: 8, kind: 'women', name: 'Quán nước vườn Ram Niwas', clear: [-10, -4] },
      { at: 6230, span: 8, kind: 'peacocks', name: 'Công múa trong vườn', clear: [-14, -4] },
      { at: 6340, span: 40, kind: 'kites', name: 'Diều chiều' },
    ],
  },
  init: jaipurInit,
};

/* ====================================================================================
   KERALA: from the Chinese fishing nets of Fort Kochi into the backwaters of Kuttanad.
   Canal villages, rice boats, paddy below the waterline, ducks, and an Onam boat race.
   ==================================================================================== */
// long barrel roof of woven palm and bamboo over a kettuvallam, with arched window openings
function riceBoat(b, { dining = true, seed = 3 } = {}) {
  const r = rng(seed);
  b.hull(0, 0, 0, 19, 4.3, 1.05, 'wood#4a2f1c', { sheer: 1.15, stern: 0.3, seg: 20, rim: 'wood#7a5230', deck: 'wood#8a6840' });
  for (let i = 0; i < 24; i++) { const x = -8 + i * 0.7; b.beam(V(x, 0.24, 2.02 * Math.sin(Math.PI * clamp01((x + 9.5) / 19))), V(x + 0.6, 0.24, 2.02 * Math.sin(Math.PI * clamp01((x + 10.1) / 19))), 0.07, 'wood#2c1c10'); }
  const x0 = -6.2, x1 = 4.2, hw = 1.75, base = 1.0;
  const roofAt = (u, t) => {
    const a = t * Math.PI, k = 1 - 0.14 * Math.pow(Math.abs(u * 2 - 1), 4);
    return V(lerp(x0, x1, u), base + 1.05 + Math.sin(a) * 1.35 * k + 0.12 * Math.sin(u * Math.PI), Math.cos(a) * hw * k);
  };
  grid(b, 26, 12, (i, j) => roofAt(i / 26, j / 12), 'thatch', { flip: true, color: (i, j) => col(i % 5 === 0 ? '#6a4c28' : (i + j) % 2 ? '#b08c54' : '#a07c48') });
  grid(b, 26, 12, (i, j) => roofAt(i / 26, j / 12).add(V(0, -0.06, 0)), 'thatch#8a6a3a');
  for (const s of [-1, 1]) {
    b.box(x0, base - 0.1, s * hw - 0.06, x1, base + 0.42, s * hw + 0.06, 'wood#6a4426');
    for (let i = 0; i <= 8; i++) { const x = lerp(x0, x1, i / 8); b.beam(V(x, base, s * hw), V(x, base + 1.12, s * hw), 0.09, 'wood#5a3a22'); }
    for (let i = 0; i < 8; i++) {
      const a = lerp(x0, x1, i / 8) + 0.14, c = lerp(x0, x1, (i + 1) / 8) - 0.14;
      if (i % 3 === 2) b.quad(V(a, base + 0.42, s * hw), V(c, base + 0.42, s * hw), V(c, base + 1.08, s * hw), V(a, base + 1.08, s * hw), 'thatch#9a7846', { double: true });
      else { b.quad(V(a, base + 0.42, s * (hw - 0.08)), V(c, base + 0.42, s * (hw - 0.08)), V(c, base + 1.04, s * (hw - 0.08)), V(a, base + 1.04, s * (hw - 0.08)), { l: 'window', c: '#c8a070' }, { double: true }); }
    }
  }
  // the raised kitchen and engine room aft
  b.box(-8, base - 0.05, -1.1, -6.3, base + 1.7, 1.1, 'wood#7a5230');
  b.gable(-7.15, base + 1.7, 0, 2.1, 2.5, 0.6, 'thatch#a88450', { over: 0.2, wall: 'wood#7a5230' });
  // open sun deck forward: rail, cane chairs, guests, boatman
  b.railing(V(4.4, base, 1.55), V(7.4, base, 1.05), 0.8, 'wood#8a5a32', { gap: 0.34 });
  b.railing(V(4.4, base, -1.55), V(7.4, base, -1.05), 0.8, 'wood#8a5a32', { gap: 0.34 });
  for (const s of [-1, 1]) b.beam(V(6.4, base, s * 1.2), V(6.4, base + 2.15, s * 1.2), 0.08, 'wood#5a3a22');
  grid(b, 4, 2, (i, j) => V(4.2 + i * 0.6, base + 2.2 + 0.1 * Math.sin((j / 2) * Math.PI), -1.45 + j * 1.45), 'thatch#b08c54');
  if (dining) {
    for (const s of [-1, 1]) {
      b.box(5.1, base + 0.42, s * 0.62 - 0.28, 5.7, base + 0.5, s * 0.62 + 0.28, 'wood#c89a5a');
      person(b, { x: 5.4, y: base - 0.02, z: s * 0.6, ry: HALF_PI, pose: 'sit', outfit: 'shirt', top: pick(r, ['#2a8a8a', '#c85a3a', '#e8e0c8', '#4a6ab0']), bottom: '#3a3a44', head: s > 0 ? 'hair' : 'cap', headColor: '#d8d0b8', skin: pick(r, [...SKIN.west, ...SKIN.south]) });
    }
  }
  person(b, { x: 7.9, y: base + 0.15, z: 0, ry: HALF_PI, outfit: 'dhoti', top: '#3a5a7a', bottom: '#e8e2d2', head: 'hair', seed });
  b.beam(V(7.7, base + 1.3, 0.3), V(10.2, -0.6, 1.4), 0.07, 'wood#b09a62');
  // a strip of flowers for Onam and the lamp by the door
  for (let i = 0; i < 16; i++) ball(b, x1 + 0.06, base + 1.5 + Math.sin((i / 15) * Math.PI) * 0.6, -1.3 + i * 0.173, 0.07, 0.07, 0.07, `leaf${i % 2 ? '#f0920a' : '#f8d020'}`, { seg: 5, rings: 3 });
}

// the snake boat: forty metres of black hull, a high curving stern, rowers in two files
const SNAKE_Y = (u) => 0.46 + 3.5 * Math.pow(clamp01((0.3 - u) / 0.3), 2.2) + 0.45 * Math.pow(clamp01((u - 0.88) / 0.12), 2);
const SNAKE_W = (u) => 0.82 * Math.pow(Math.max(0, Math.sin(Math.PI * clamp01(0.03 + u * 0.95))), 0.55);
function snakeBoat(b, { shirt = '#e8b81a', cloth = '#c22a2a', seed = 5 } = {}) {
  const L = 28, X = (u) => (u - 0.5) * L;
  const prof = [[1, 1], [0.82, 0.35], [0, -0.14], [-0.82, 0.35], [-1, 1]];
  grid(b, 40, 4, (i, j) => {
    const u = i / 40, [w, h] = prof[j];
    const lift = SNAKE_Y(u) - 0.46;
    return V(X(u), lift + (h < 0 ? h : h * 0.46), w * Math.max(0.05, SNAKE_W(u)));
  }, 'wood#1c140e', { flip: true });
  grid(b, 40, 2, (i, j) => V(X(i / 40), SNAKE_Y(i / 40) - 0.05, (j - 1) * Math.max(0.05, SNAKE_W(i / 40)) * 0.94), 'wood#5a3c24', { flip: true });
  for (const s of [-1, 1]) for (let i = 0; i < 40; i++) b.beam(V(X(i / 40), SNAKE_Y(i / 40), s * SNAKE_W(i / 40)), V(X((i + 1) / 40), SNAKE_Y((i + 1) / 40), s * SNAKE_W((i + 1) / 40)), 0.09, 'metal#c8a040');
  // brass-studded stern tip, and the red flags the boats race under
  b.beam(V(X(0), SNAKE_Y(0), 0), V(X(0) + 0.35, SNAKE_Y(0) + 0.45, 0), 0.22, 'metal#d8b048');
  for (const u of [0.04, 0.13, 0.95]) { const x = X(u), y = SNAKE_Y(u); b.beam(V(x, y, 0), V(x, y + 2.3, 0), 0.05, 'wood#2c1c10'); b.quad(V(x, y + 1.5, 0), V(x - 1.1, y + 1.65, 0.12), V(x - 1.0, y + 2.2, 0.08), V(x, y + 2.3, 0), 'fabric#d8241c', { double: true }); }
  const r = rng(seed);
  for (let i = 0; i < 17; i++) {
    const x = -8.2 + i * 1.12;
    for (const s of [-1, 1]) {
      const z = s * 0.34, skin = `paint${pick(r, SKIN.south)}`;
      tube(b, [V(x, 0.5, z), V(x + 0.16, 1.05, z)], [0.17, 0.15], `fabric${shirt}`, { seg: 6 });
      ball(b, x + 0.22, 1.33, z, 0.11, 0.13, 0.11, skin, { seg: 7, rings: 5 });
      ball(b, x + 0.2, 1.4, z, 0.118, 0.09, 0.118, `fabric${i % 2 ? '#f2eee2' : cloth}`, { seg: 7, rings: 4 });
      limb(b, [V(x + 0.16, 1.02, z + s * 0.1), V(x + 0.44, 0.86, s * 0.72)], [0.05, 0.035], skin);
      limb(b, [V(x, 0.5, z), V(x + 0.42, 0.52, z)], [0.1, 0.08], 'fabric#e8e2d2');
    }
  }
  // helmsmen standing with long steering oars aft, drummers and singers amidships, silk parasols
  for (const [x, c] of [[-11.2, '#f2eee2'], [-10.1, shirt], [9.6, cloth]]) person(b, { x, y: SNAKE_Y((x + 14) / 28) - 0.05, ry: HALF_PI, outfit: 'dhoti', top: c, bottom: '#e8e2d2', head: 'turban', headColor: cloth, tail: false, seed: x });
  for (const s of [-1, 1]) b.beam(V(-11.1, SNAKE_Y(0.1) + 1.2, 0), V(-14.6, -0.3, s * 1.3), 0.1, 'wood#8a6440');
  for (const [x, c] of [[-9, '#c22a2a'], [-3, '#1f8a5a'], [6.6, '#e88a12']]) {
    b.beam(V(x, 0.5, 0), V(x, 3.3, 0), 0.06, 'metal#c8a040');
    turned(b, x, 3.05, 0, [[0.95, 0], [0.7, 0.3], [0.3, 0.52], [0.02, 0.6]], `fabric${c}`, { seg: 14, color: (i, j) => col(j === 0 ? '#e8c040' : i % 2 ? c : '#f0d890') });
    for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU; b.blade(V(x + Math.sin(a) * 0.95, 3.05, Math.cos(a) * 0.95), V(x + Math.sin(a + 0.3) * 0.95, 3.05, Math.cos(a + 0.3) * 0.95), V(x + Math.sin(a + 0.15) * 0.98, 2.85, Math.cos(a + 0.15) * 0.98), 'metal#e8c850'); }
  }
  for (const x of [-1.5, 1.6]) { b.cyl(x + 0.45, 0.62, 0, 0.3, 0.3, 0.5, 'wood#8a4a22', { seg: 10 }); person(b, { x, y: 0.42, ry: HALF_PI, outfit: 'dhoti', top: '#d8d0c0', bottom: '#e8e2d2', head: 'hair', hold: true, seed: 3 + x }); }
}
function snakePaddles(b) {
  for (let i = 0; i < 17; i++) {
    const x = -8.2 + i * 1.12;
    for (const s of [-1, 1]) {
      b.beam(V(x + 0.44, 0.92, s * 0.7), V(x + 0.72, 0.14, s * 1.28), 0.05, 'wood#c89a58');
      b.quad(V(x + 0.66, 0.24, s * 1.22), V(x + 0.82, 0.24, s * 1.22), V(x + 0.92, -0.18, s * 1.42), V(x + 0.72, -0.18, s * 1.42), 'wood#d8a860', { double: true });
    }
  }
}

// a narrow country canoe with its people
function canoe(b, { people = 1, load = null, seed = 2 } = {}) {
  const r = rng(seed);
  b.hull(0, -0.05, 0, 5.6, 1.15, 0.42, 'wood#3c2818', { sheer: 0.45, stern: 0.15, seg: 10, rim: 'wood#6a4a2c', deck: 'wood#6a4a2c' });
  for (let i = 0; i < people; i++) person(b, { x: -1.7 + i * 1.25, y: i === 0 ? 0.3 : 0.02, ry: HALF_PI, pose: i === 0 ? 'stand' : 'sit', outfit: i && i % 2 ? 'sari' : 'dhoti', top: pick(r, ['#c8d0d8', '#3a6a5a', '#a8382a', '#e8e0c8']), bottom: pick(r, ['#e8e2d2', '#1f4a7a', '#8a2a5a']), head: 'hair', h: 1.6, seed: seed + i });
  if (people) b.beam(V(-1.5, 1.35, 0.15), V(-0.2, -0.5, 0.9), 0.05, 'wood#c0a468');
  if (load === 'coir') for (let i = 0; i < 9; i++) ball(b, 0.2 + (i % 3) * 0.5, 0.5 + Math.floor(i / 6) * 0.25, (r() - 0.5) * 0.4, 0.3, 0.18, 0.28, 'thatch#a8743e', { seg: 7, rings: 4 });
  if (load === 'fruit') { heap(b, r, 0.6, 0.36, 0, '#7a9a28', 0.45, 34, 0.09); heap(b, r, 1.5, 0.36, 0, '#e8b81a', 0.3, 20, 0.07); }
}

// a raft of Kuttanad ducks
function ducks(b, n, seed) {
  const r = rng(seed);
  for (let i = 0; i < n; i++) {
    const a = r() * TAU, rr = Math.sqrt(r()), x = Math.cos(a) * rr * 5.5, z = Math.sin(a) * rr * 3, h = r() * TAU * 0.12 - 0.4;
    const coat = r() < 0.72 ? pick(r, ['duckhen', 'duckkhaki', 'duckdrake']) : 'duckwhite';
    // afloat, head along +x as the raft swims (a raft is a hundred birds: the lightest model)
    figure(b, 'duck', { coat, options: coat === 'duckdrake' ? { drake: true } : {}, pose: 'swim', x, z, ry: h + HALF_PI, scale: 1.08, detail: 3 });
  }
}

function keralaHouse(b, v, r) {
  const wall = ['#ece6d4', '#b4603c', '#86b4a8', '#e8c478'][v], W = [8.4, 7.6, 9.2, 8][v], D = 6.2;
  const roof = ['tile#a0442c', 'tile#8c3a28', 'tile#b25032', 'tile#97402c'][v], trim = v === 0 ? 'wood#5a3220' : 'paint#f2ead8';
  b.box(-W / 2 - 0.2, -1.4, -D / 2 - 0.2, W / 2 + 0.2, 0.55, D / 2 + 2.1, v === 1 ? 'stone#9a5a40' : 'stone#8a5844');
  // house body with door and shuttered windows behind a deep verandah
  b.box(-W / 2, 0.55, -D / 2, W / 2, 3.3, D / 2 - 0.02, `plaster${wall}`, { top: false });
  b.opening(-0.55, 0.57, 0.55, 2.65, D / 2, 'door#6a3a1e', { wall: `plaster${wall}`, frame: trim, depth: 0.1, sill: false });
  for (const x of [-W / 2 + 0.7, -W / 2 + 2.2, W / 2 - 3.2, W / 2 - 1.7]) b.opening(x, 1.35, x + 0.95, 2.6, D / 2 + 0.01, `shutters${v === 2 ? '#2a5a52' : '#5a3a26'}`, { wall: `plaster${wall}`, frame: trim, depth: 0.1 });
  for (const x of [-W / 2 + 0.2, -W / 4, -0.95, 0.95, W / 4, W / 2 - 0.2]) {
    b.box(x - 0.12, 0.55, D / 2 + 1.6, x + 0.12, 1.2, D / 2 + 1.84, `plaster${wall}`);
    turned(b, x, 1.2, D / 2 + 1.72, [[0.1, 0], [0.075, 0.25], [0.085, 1.35], [0.13, 1.5]], trim, { seg: 7 });
  }
  b.railing(V(-W / 2 + 0.2, 0.55, D / 2 + 1.75), V(-1.0, 0.55, D / 2 + 1.75), 0.7, trim, { gap: 0.22 });
  b.railing(V(1.0, 0.55, D / 2 + 1.75), V(W / 2 - 0.2, 0.55, D / 2 + 1.75), 0.7, trim, { gap: 0.22 });
  for (let i = 0; i < 2; i++) b.box(-0.8, -0.1 + i * 0.22, D / 2 + 2.4 - i * 0.28, 0.8, 0.12 + i * 0.22, D / 2 + 2.7 - i * 0.28, 'stone#a89884');
  // lean-to verandah roof then the steep tiled hip above
  b.quad(V(-W / 2 - 0.5, 2.62, D / 2 + 2.5), V(W / 2 + 0.5, 2.62, D / 2 + 2.5), V(W / 2 + 0.2, 3.42, D / 2 - 0.1), V(-W / 2 - 0.2, 3.42, D / 2 - 0.1), roof, { double: true });
  b.box(-W / 2 - 0.5, 2.52, D / 2 + 2.44, W / 2 + 0.5, 2.63, D / 2 + 2.52, 'wood#4a2a18');
  b.hip(0, 3.3, 0, W, D, 2.5, roof, { over: 0.75 });
  // the little ventilated gable (mukhappu) facing the road
  const gz = D / 2 - 0.35;
  b.tri(V(-1.35, 4.05, gz + 0.3), V(1.35, 4.05, gz + 0.3), V(0, 5.3, gz + 0.3), 'wood#6a3c22');
  for (let i = -4; i <= 4; i++) b.beam(V(i * 0.22, 4.1, gz + 0.34), V(i * 0.22, 4.1 + 1.1 * (1 - Math.abs(i) / 5.4), gz + 0.34), 0.05, 'wood#c8a878');
  for (const s of [-1, 1]) {
    b.quad(V(0, 5.42, gz + 0.55), V(s * 1.65, 3.96, gz + 0.55), V(s * 1.65, 3.96, gz - 1.1), V(0, 5.42, gz - 1.1), roof, { double: true });
    b.beam(V(0, 5.4, gz + 0.56), V(s * 1.62, 3.98, gz + 0.56), 0.11, 'wood#3c2214');
  }
  b.beam(V(0, 5.42, gz + 0.56), V(0, 5.9, gz + 0.56), 0.07, 'metal#c8a040');
  // washing, a water pot, someone on the verandah
  if (v % 2 === 0) { flagLine(b, V(-W / 2 - 2.4, 2.1, 1), V(-W / 2 - 0.1, 2.3, 1), { n: 4, sag: 0.18, size: 0.95, colors: ['#e8e2d2', '#c8246a', '#1f6a8a', '#e8a018'] }); b.beam(V(-W / 2 - 2.4, 0, 1), V(-W / 2 - 2.4, 2.15, 1), 0.07, 'wood#8a6a40'); }
  pot(b, W / 4 + 0.4, 0.55, D / 2 + 1.1, 1.1, '#b8863a');
  if (r() > -1) turned(b, W / 2 - 0.9, 0.55, D / 2 + 1.0, [[0.14, 0], [0.2, 0.25], [0.12, 0.42], [0.15, 0.45]], 'metal#c89a40', { seg: 9 });
}

// shore-operated Chinese fishing net: fixed frame and the swinging boom with its net
function netFrame(b) {
  for (let i = 0; i < 4; i++) for (let k = 0; k < 2; k++) b.beam(V(-3.6 + i * 1.6, -2.6, -2.2 + k * 4.4), V(-3.6 + i * 1.6, 0.35, -2.2 + k * 4.4), 0.2, 'wood#5a4630');
  b.box(-4, 0.3, -2.6, 1.6, 0.46, 2.6, 'wood#7a5e3c', { bottom: true });
  for (let i = 0; i < 12; i++) b.beam(V(-4, 0.47, -2.5 + i * 0.45), V(1.6, 0.47, -2.5 + i * 0.45), 0.03, 'wood#4a3822');
  for (const z of [-1.7, 1.7]) {
    b.beam(V(-0.6, 0.4, z), V(0.6, 4.2, z * 0.45), 0.26, 'wood#6a5034');
    b.beam(V(1.5, 0.4, z), V(0.6, 4.2, z * 0.45), 0.22, 'wood#6a5034');
  }
  b.beam(V(0.6, 4.2, -0.95), V(0.6, 4.2, 0.95), 0.24, 'wood#4a3822');
  person(b, { x: -2.4, y: 0.44, z: 1.2, ry: HALF_PI, outfit: 'dhoti', top: '#8a6a50', bottom: '#d8d0bc', head: 'turban', headColor: '#d8d0bc', tail: false, hold: true, seed: 6 });
  person(b, { x: -3.1, y: 0.44, z: -1.1, ry: HALF_PI + 0.3, outfit: 'shirt', top: '#4a6a8a', bottom: '#3a3630', head: 'hair', hold: true, seed: 7 });
}
// origin at the pivot; +x reaches out over the water
function netArm(b) {
  const tip = V(9.2, 3.6, 0);
  for (const z of [-0.8, 0.8]) {
    b.beam(V(0, 0, z), V(5, 2.6, z * 0.6), 0.2, 'wood#7a5e3c');
    b.beam(V(5, 2.6, z * 0.6), tip, 0.15, 'wood#7a5e3c');
    b.beam(V(0, 0, z), V(-5.6, 0.9, z * 1.5), 0.19, 'wood#6a5034');
    b.beam(V(0, 0, z), V(-0.8, 4.6, z * 0.3), 0.13, 'wood#6a5034');
    b.beam(V(-0.8, 4.6, z * 0.3), V(-5.6, 0.9, z * 1.5), 0.03, 'fabric#d8ccb0');
    b.beam(V(-0.8, 4.6, z * 0.3), tip, 0.03, 'fabric#d8ccb0');
  }
  // counterweight stones on ropes at the back
  for (let i = 0; i < 8; i++) {
    const x = -5.5 + (i % 2) * 0.7, z = -1.3 + (i >> 1) * 0.85, len = 1.2 + (i % 3) * 0.5;
    b.beam(V(x, 0.9, z), V(x, 0.9 - len, z), 0.025, 'fabric#d8ccb0');
    ball(b, x, 0.75 - len, z, 0.2, 0.24, 0.2, 'stone#8a7a6a', { seg: 6, rings: 4 });
  }
  // four bowed spars and the net sagging between them
  const c = [V(5.4, -0.9, -4.4), V(13, -0.9, -4.4), V(13, -0.9, 4.4), V(5.4, -0.9, 4.4)];
  for (const q of c) { const m = tip.clone().lerp(q, 0.5).add(V(0, 1.0, 0)); b.beam(tip, m, 0.13, 'wood#6a5034'); b.beam(m, q, 0.09, 'wood#6a5034'); }
  const at = (u, v) => c[0].clone().lerp(c[1], u).lerp(c[3].clone().lerp(c[2], u), v).add(V(0, -2.1 * Math.sin(Math.PI * u) * Math.sin(Math.PI * v), 0));
  const N = 12;
  for (let i = 0; i <= N; i++) for (let k = 0; k < 6; k++) {
    b.beam(at(i / N, k / 6), at(i / N, (k + 1) / 6), 0.022, 'fabric#b8ae98');
    b.beam(at(k / 6, i / N), at((k + 1) / 6, i / N), 0.022, 'fabric#b8ae98');
  }
}

// a temple elephant dressed for the Onam procession with its mahout and parasol bearer
function elephant(b) {
  // an Asian tusker, standing quietly to be admired
  const look = { options: { asian: true, tusks: true }, coat: ['#5d5854', '#4a4542', '#8d766c'] };
  figure(b, 'elephant', { ...look, still: true });
  const h = hug('elephant', look);
  // nettipattam: the gilded headdress laid on the forehead and tapering down the trunk
  const front = (x, y, lift = 0.028) => { const hit = h.ray(V(x, y, 9), V(0, 0, -1)); return hit ? hit.p.addScaledVector(hit.n, lift) : V(x, y, 2.3); };
  const cell = (i, j) => { const v = j / 14, u = i / 6 * 2 - 1, w = 0.34 * Math.pow(v, 0.8) + 0.035; return front(u * w, lerp(1.42, 3.12, v)); };
  for (let j = 0; j < 14; j++) for (let i = 0; i < 6; i++) b.quad(cell(i, j), cell(i + 1, j), cell(i + 1, j + 1), cell(i, j + 1), i === 0 || i === 5 ? 'fabric#a8242a' : (i + j) % 3 === 0 ? 'metal#f4e0a0' : 'metal#d8a830');
  for (let j = 2; j < 13; j++) for (const s of [-1, 0, 1]) { const v = j / 14, p = front(s * 0.19 * v, lerp(1.42, 3.12, v), 0.04); ball(b, p.x, p.y, p.z, 0.032, 0.032, 0.022, 'metal#fff0b0', { seg: 5, rings: 3 }); }
  // the caparison over the back, the gold chain round the neck, bells at the ankles
  saddleCloth(b, h, { z0: -0.95, z1: 0.72, a: 2.0, lift: 0.03, mat: 'fabric#8a1a24', trim: 'metal#e8c040', stripe: 'fabric#e8c040', fringe: 0.16, rows: 10, cols: 18 });
  strap(b, h.loop(V(0, 2.3, 1.12), V(0, 0.36, 0.93), 28, 0.022, 1.7).slice(0, -1), 0.075, 'metal#d8a830', { closed: true });
  for (const [x, z] of [[0.48, 0.71], [-0.48, 0.71], [0.47, -1.04], [-0.47, -1.04]]) strap(b, h.loop(V(x, 0.34, z), V(0, 1, 0), 16, 0.012, 0.5).slice(0, -1), 0.05, 'metal#c89a38', { closed: true });
  person(b, { x: 0, y: h.top(0.55) - 0.46, z: 0.55, pose: 'sit', outfit: 'dhoti', top: '#e8e2d2', bottom: '#ece4cc', head: 'turban', headColor: '#c22a2a', tail: false, seed: 9 });
  person(b, { x: 0, y: h.top(-0.45) - 0.44, z: -0.45, pose: 'sit', outfit: 'dhoti', top: '#a8703c', bottom: '#ece4cc', head: 'hair', hold: true, seed: 10 });
  b.beam(V(0, 3.4, -0.15), V(0, 4.75, 0.05), 0.05, 'metal#d8b048');
  turned(b, 0, 4.5, 0.05, [[0.85, 0], [0.62, 0.28], [0.28, 0.45], [0.02, 0.62]], 'fabric', { seg: 14, color: (i, j) => col(j === 0 ? '#e8c040' : '#a81e30') });
  for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; b.blade(V(Math.sin(a) * 0.85, 4.5, 0.05 + Math.cos(a) * 0.85), V(Math.sin(a + 0.25) * 0.85, 4.5, 0.05 + Math.cos(a + 0.25) * 0.85), V(Math.sin(a + 0.12) * 0.87, 4.3, 0.05 + Math.cos(a + 0.12) * 0.87), 'metal#e8c850'); }
  person(b, { x: 1.9, z: 1.7, ry: -0.3, outfit: 'dhoti', top: '#e0d8c0', bottom: '#ece4cc', head: 'turban', headColor: '#d8d0bc', hold: true, seed: 11 });
  b.beam(V(1.75, 0, 2.0), V(1.55, 2.0, 1.95), 0.05, 'wood#8a6a40');
}

// flower carpet of Onam: rings of fresh petals on the swept ground
function pookalam(b, R = 1.9) {
  const tones = ['#f4f0e0', '#f8c418', '#f07a0a', '#c81e3a', '#6a2a8a', '#4a7a2a', '#f4f0e0'];
  turned(b, 0, 0, 0, [[R + 0.35, 0], [R + 0.3, 0.05], [0.01, 0.05]], 'stone#9a6a4c', { seg: 32 });
  const rings = 7;
  for (let k = 0; k < rings; k++) {
    const r0 = R * (1 - k / rings), y = 0.056 + k * 0.004;
    grid(b, 48, 1, (i, j) => {
      const a = (i / 48) * TAU, wob = 1 + (k % 2 ? 0.1 : 0.03) * Math.abs(Math.sin(a * 6));
      const rr = j ? 0.01 : r0 * wob;
      return V(Math.sin(a) * rr, y + 0.03 * j, Math.cos(a) * rr);
    }, 'leaf', { wrap: true, color: (i) => col(tones[k]).clone().multiplyScalar(i % 3 ? 1 : 0.82) });
  }
  turned(b, 0, 0.09, 0, [[0.12, 0], [0.04, 0.1], [0.03, 0.55], [0.11, 0.6], [0.02, 0.66]], 'metal#c89a40', { seg: 10 });
  ball(b, 0, 0.8, 0, 0.035, 0.08, 0.035, { l: 'paint', c: '#ffb020', glow: 3 }, { seg: 6, rings: 4 });
}

// Kathakali: the painted performing art of Kerala, green face, white chutti frame, great skirt
function kathakali(b, { x = 0, y = 0, z = 0 } = {}) {
  b.at(x, y, z, 0, () => {
    for (const s of [-1, 1]) limb(b, [V(s * 0.14, 0.8, 0), V(s * 0.34, 0.45, 0.14), V(s * 0.32, 0.06, 0.12)], [0.09, 0.07, 0.06], 'fabric#e8e2d2');
    turned(b, 0, 0.38, 0, [[0.78, 0], [0.7, 0.18], [0.46, 0.46], [0.2, 0.66]], 'fabric', { seg: 30, sz: 0.85, color: (i, j) => col(j === 0 ? '#c8322a' : i % 2 ? '#f4efe2' : '#d8d0bc') });
    tube(b, [V(0, 0.95, 0), V(0, 1.3, 0), V(0, 1.5, 0)], [0.17, 0.2, 0.1], 'fabric#b4201e', { seg: 9 });
    for (let i = 0; i < 9; i++) ball(b, -0.14 + i * 0.035, 1.38 - Math.sin((i / 8) * Math.PI) * 0.18, 0.2, 0.026, 0.026, 0.02, 'metal#e8c850', { seg: 5, rings: 3 });
    for (const s of [-1, 1]) {
      limb(b, [V(s * 0.22, 1.42, 0), V(s * 0.55, 1.22, 0.12), V(s * 0.3, 1.34, 0.42)], [0.075, 0.055, 0.045], 'fabric#b4201e');
      turned(b, s * 0.55, 1.14, 0.12, [[0.075, 0], [0.085, 0.12]], 'metal#e8c850', { seg: 8 });
      for (let k = 0; k < 5; k++) limb(b, [V(s * 0.3, 1.34, 0.42), V(s * (0.24 - k * 0.02), 1.4 + k * 0.024, 0.52)], [0.016, 0.008], 'paint#e8c850');
    }
    ball(b, 0, 1.68, 0.02, 0.13, 0.16, 0.12, 'paint#2e8c46', { seg: 12, rings: 8 });
    for (let i = 0; i <= 12; i++) { const a = -Math.PI * 0.92 + (i / 12) * Math.PI * 0.84; b.beam(V(Math.cos(a) * 0.125, 1.68 + Math.sin(a) * 0.15, 0.1), V(Math.cos(a) * 0.2, 1.68 + Math.sin(a) * 0.22, 0.14), 0.038, 'paint#f4f2ea'); }
    for (const s of [-1, 1]) { b.beam(V(s * 0.02, 1.73, 0.14), V(s * 0.11, 1.75, 0.11), 0.022, 'paint#14100e'); ball(b, s * 0.055, 1.71, 0.138, 0.022, 0.012, 0.008, 'paint#f4f2ea', { seg: 5, rings: 3 }); }
    ball(b, 0, 1.6, 0.13, 0.045, 0.02, 0.02, 'paint#c8181a', { seg: 7, rings: 3 });
    // kireedam: tiered crown before a great gilded disc
    turned(b, 0, 1.8, 0, [[0.19, 0], [0.22, 0.08], [0.15, 0.14], [0.17, 0.2], [0.1, 0.3], [0.11, 0.34], [0.02, 0.48]], 'metal', { seg: 16, color: (i, j) => col(j % 2 ? '#c8262a' : '#e8b830') });
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * TAU, c = ((i + 1) / 24) * TAU;
      b.tri(V(0, 1.9, -0.08), V(Math.sin(c) * 0.46, 1.9 + Math.cos(c) * 0.46, -0.08), V(Math.sin(a) * 0.46, 1.9 + Math.cos(a) * 0.46, -0.08), i % 2 ? 'metal#e8b830' : 'metal#a81e24');
      ball(b, Math.sin(a) * 0.46, 1.9 + Math.cos(a) * 0.46, -0.07, 0.035, 0.035, 0.02, 'metal#fff0b0', { seg: 5, rings: 3 });
    }
  });
}
// the tall brass lamp of a Kerala temple court, tier on tier of small flames
function deepam(b, x, z, h = 3.4) {
  turned(b, x, 0, z, [[0.45, 0], [0.4, 0.12], [0.12, 0.24], [0.08, h], [0.14, h + 0.12], [0.01, h + 0.42]], 'metal#b8862c', { seg: 12 });
  for (let k = 0; k < 7; k++) {
    const y = 0.55 + k * (h - 0.6) / 7, R = 0.46 - k * 0.042;
    turned(b, x, y, z, [[0.09, 0], [R, 0.07], [R, 0.1], [0.09, 0.07]], 'metal#c89a38', { seg: 14 });
    for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU; ball(b, x + Math.sin(a) * R * 0.95, y + 0.15, z + Math.cos(a) * R * 0.95, 0.022, 0.045, 0.022, { l: 'paint', c: '#ffac28', glow: 3 }, { seg: 4, rings: 3 }); }
  }
}

function keralaTemple(b) {
  // compound wall, two-tiered tiled gatehouse, shrine roof behind, lamp before it
  const white = 'plaster#e8e0cc', roof = 'tile#9a3e28';
  for (const [x0, x1] of [[-13, -3.4], [3.4, 13]]) {
    b.box(x0, -1.2, -0.5, x1, 2.2, 0, white);
    b.box(x0, -1.2, -0.52, x1, 0.6, 0.02, 'stone#8a5844');
    b.gable((x0 + x1) / 2, 2.2, -0.25, x1 - x0, 1.1, 0.45, roof, { over: 0.15, wall: white });
  }
  b.box(-3.4, -1.2, -3, -1.4, 3.6, 0.4, white).box(1.4, -1.2, -3, 3.4, 3.6, 0.4, white);
  b.box(-3.5, -1.2, -3.1, 3.5, 0.5, 0.5, 'stone#8a5844');
  for (const x of [-1.25, 1.25]) turned(b, x, 0.5, 0.25, [[0.18, 0], [0.14, 0.3], [0.13, 2.5], [0.22, 2.75]], 'wood#5a2e1a', { seg: 8 });
  b.box(-1.4, 3.25, 0.1, 1.4, 3.6, 0.42, 'wood#5a2e1a');
  b.hip(0, 3.6, -1.3, 7.4, 4.2, 1.5, roof, { over: 1.0, sag: 0.12 });
  b.box(-2.2, 4.5, -2.4, 2.2, 5.7, -0.3, 'wood#7a4626');
  for (let i = -5; i <= 5; i++) b.box(i * 0.38 - 0.06, 4.7, -0.3, i * 0.38 + 0.06, 5.55, -0.24, 'wood#c8a070');
  b.hip(0, 5.65, -1.35, 4.6, 2.3, 1.55, roof, { over: 0.9, sag: 0.15 });
  for (const x of [-1.2, 0, 1.2]) turned(b, x, 7.1, -1.35, [[0.14, 0], [0.18, 0.14], [0.06, 0.24], [0.1, 0.34], [0.005, 0.66]], 'metal#d8b048', { seg: 9 });
  b.hip(0, 3.0, -13, 8, 8, 4.2, roof, { over: 1.2, sag: 0.2 });
  b.box(-4, -0.8, -17, 4, 3.0, -9, white);
  turned(b, 0, 7.15, -13, [[0.25, 0], [0.32, 0.25], [0.1, 0.45], [0.18, 0.6], [0.005, 1.1]], 'metal#d8b048', { seg: 10 });
  deepam(b, 0, 3.6, 4.2);
}

function whiteChurch(b) {
  // the plain lime-washed church front of old Fort Kochi with its curved Iberian gable
  const w = 'plaster#eee8da', t = 'plaster#d8cfba';
  b.box(-5, -1, -14, 5, 7.4, -0.2, w, { top: false });
  b.gable(0, 7.4, -7.1, 13.8, 10, 3, 'tile#9c4430', { over: 0.3, wall: w });
  archBay(b, { x0: -5, x1: 5, y0: 0, y1: 4.6, z: 0, type: 'round', w: 2.4, sill: 0.05, apex: 3.6, depth: 0.35, wall: w, fill: 'door#5a3820', trim: t, trimW: 0.22 });
  for (let i = 0; i < 3; i++) archBay(b, { x0: -5 + i * 10 / 3, x1: -5 + (i + 1) * 10 / 3, y0: 4.6, y1: 7.4, z: 0, type: 'round', w: 1.1, sill: 5.1, apex: 6.8, depth: 0.2, wall: w, fill: 'archwindow', trim: t });
  b.box(-5.2, 4.5, -0.1, 5.2, 4.75, 0.18, t).box(-5.2, 7.3, -0.1, 5.2, 7.6, 0.22, t);
  // scrolled gable
  const top = (u) => 7.6 + 3.6 * (Math.abs(u) < 0.36 ? 1 - 0.3 * (u / 0.36) ** 2 : 0.7 * Math.pow(clamp01((1 - Math.abs(u)) / 0.64), 1.5));
  for (let i = 0; i < 24; i++) {
    const u = i / 12 - 1, v = (i + 1) / 12 - 1;
    b.quad(V(u * 5, 7.6, 0.02), V(v * 5, 7.6, 0.02), V(v * 5, top(v), 0.02), V(u * 5, top(u), 0.02), w, { double: true });
    b.beam(V(u * 5, top(u), 0.05), V(v * 5, top(v), 0.05), 0.22, t);
  }
  turned(b, 0, 8.4, 0.05, [[0.55, 0], [0.55, 0.01]], t, { seg: 12 });
  b.box(-0.07, 11.2, -0.05, 0.07, 12.6, 0.09, 'stone#8a8074').box(-0.5, 11.9, -0.05, 0.5, 12.04, 0.09, 'stone#8a8074');
  for (const x of [-5.1, 5.1]) { b.box(x - 0.35, -0.5, -0.5, x + 0.35, 8.6, 0.25, t); turned(b, x, 8.6, -0.12, [[0.3, 0], [0.22, 0.4], [0.06, 0.6], [0.14, 0.75], [0.01, 1.0]], t, { seg: 8 }); }
}

function teaShop(b, sign, r) {
  b.box(-2.8, -0.6, -2.4, 2.8, 0.15, 0.3, 'stone#8a7a68');
  b.box(-2.7, 0.15, -2.3, 2.7, 2.7, -2.15, 'wood#3a6a62').box(-2.7, 0.15, -2.3, -2.55, 2.7, -0.2, 'wood#3a6a62').box(2.55, 0.15, -2.3, 2.7, 2.7, -0.2, 'wood#3a6a62');
  b.quad(V(-3.2, 2.45, 0.9), V(3.2, 2.45, 0.9), V(3.0, 3.25, -2.5), V(-3.0, 3.25, -2.5), 'thatch#9a7a48', { double: true });
  for (const x of [-2.9, 2.9]) b.beam(V(x, 0, 0.75), V(x, 2.46, 0.75), 0.11, 'wood#6a4c2c');
  b.box(-2.0, 0.15, -0.55, 1.2, 1.05, 0.05, 'wood#8a5a30');
  b.box(-1.9, 1.05, -0.5, -0.4, 1.5, -0.1, 'glass#b8d0d8');
  for (let i = 0; i < 9; i++) ball(b, -1.75 + i * 0.16, 1.14, -0.3, 0.07, 0.055, 0.07, `paint${i % 2 ? '#c8801c' : '#e8b038'}`, { seg: 6, rings: 3 });
  turned(b, 0.5, 1.05, -0.3, [[0.16, 0], [0.2, 0.34], [0.17, 0.42], [0.05, 0.48]], 'metal#c8a860', { seg: 10 });
  for (let i = 0; i < 4; i++) b.cyl(0.85 + i * 0.09, 1.05, -0.15, 0.035, 0.04, 0.12, 'glass#d8c090', { seg: 7 });
  // ripe bunches hung from the eaves
  for (const [x, c] of [[-2.4, '#e8c020'], [2.0, '#9ab030'], [2.45, '#e8b418']]) {
    b.beam(V(x, 2.4, 0.6), V(x, 1.9, 0.6), 0.02, 'fabric#8a7a50');
    for (let k = 0; k < 26; k++) { const a = k * 2.4, yy = 1.9 - k * 0.018; tube(b, [V(x + Math.sin(a) * 0.06, yy, 0.6 + Math.cos(a) * 0.06), V(x + Math.sin(a) * 0.18, yy - 0.06, 0.6 + Math.cos(a) * 0.18), V(x + Math.sin(a) * 0.19, yy + 0.04, 0.6 + Math.cos(a) * 0.19)], [0.028, 0.032, 0.012], `paint${c}`, { seg: 4, cap: false }); }
  }
  b.sign(sign, 0, 2.9, -0.55, { width: 3 });
  b.box(-2.6, 0.45, 0.9, -0.5, 0.53, 1.3, 'wood#7a5232', { bottom: true }).box(0.6, 0.45, 0.9, 2.6, 0.53, 1.3, 'wood#7a5232', { bottom: true });
  for (const x of [-2.5, -0.6, 0.7, 2.5]) b.box(x - 0.05, 0, 0.95, x + 0.05, 0.45, 1.25, 'wood#5a3a22');
}

// a roadside counter with an awning, board and goods
function counter(b, r, { sign, cloth = '#2a6a5a', w = 2.8, vendor = {}, goods }) {
  b.box(-w / 2, 0, -0.5, w / 2, 0.85, 0.35, 'wood#7a5232');
  b.box(-w / 2 - 0.05, 0.85, -0.55, w / 2 + 0.05, 0.92, 0.4, 'wood#a8804c');
  for (const x of [-w / 2 - 0.1, w / 2 + 0.1]) b.beam(V(x, 0, -0.9), V(x, 2.55, -0.9), 0.07, 'wood#5a3c24');
  awning(b, -w / 2 - 0.3, w / 2 + 0.3, 2.6, -0.95, 1.8, `fabric${cloth}`, { drop: 0.34 });
  if (sign) b.sign(sign, 0, 2.95, -0.85, { width: w });
  goods?.(b, r);
}

function keralaSigns(kit) {
  const s = boards(kit);
  return {
    tea: s('ചായക്കട', 'TEA SHOP', '#1c4a7a'), chips: s('ചിപ്സ്', 'BANANA CHIPS', '#8a5a10'), spice: s('സുഗന്ധവ്യഞ്ജനം', 'SPICES', '#5a1c1c'),
    water: s('ഇളനീർ', 'TENDER COCONUT', '#1c5a2a'), lotto: s('ലോട്ടറി', 'LOTTERY', '#a8241c'), jetty: s('ബോട്ട് ജെട്ടി', 'BOAT JETTY', '#10513a', '#ffffff'),
    coir: s('കയർ', 'COIR', '#6a3c14'), race: s('വള്ളംകളി', 'BOAT RACE', '#1c3a8a', '#ffe28a'),
  };
}

async function keralaInit(assets, kit) {
  await prewarm(kit, [['elephant', { asian: true, tusks: true }], ['duck', { swim: true }, 3], ['duck', { drake: true, swim: true }, 3]]);
  const { parts, make, small, lod } = partsFor(kit, 'kl');
  const sg = keralaSigns(kit);
  lod('banana', (b) => { banana(b, rng(3)); b.at(0.9, 0, 0.6, 1.3, () => banana(b, rng(4))); }, (b) => banana(b, rng(3), 1));
  small('rice', (b) => riceTuft(b, rng(2), { stem: 'leaf#7ea82c', heads: ['leaf#a8c43c', 'leaf#c8c84a', 'leaf#90b434'], h: 0.55, n: 16 }));
  small('hyacinth', (b) => {
    const r = rng(5);
    for (let i = 0; i < 26; i++) { const x = (r() - 0.5) * 1.6, z = (r() - 0.5) * 1.6, a = r() * TAU; b.blade(V(x, 0.02, z), V(x + Math.sin(a) * 0.24, 0.12, z + Math.cos(a) * 0.24), V(x + Math.sin(a + 1.2) * 0.22, 0.1, z + Math.cos(a + 1.2) * 0.22), r() < 0.5 ? 'leaf#4a8a2a' : 'leaf#62a232'); }
    for (let i = 0; i < 3; i++) ball(b, (r() - 0.5) * 0.9, 0.24, (r() - 0.5) * 0.9, 0.07, 0.1, 0.07, 'leaf#a890e0', { seg: 5, rings: 3 });
  });
  for (let v = 0; v < 4; v++) make(`house${v}`, (b) => keralaHouse(b, v, rng(60 + v)));
  await kit.breathe();
  make('boatA', (b) => riceBoat(b, { seed: 3 }));
  make('boatB', (b) => riceBoat(b, { dining: false, seed: 9 }));
  make('canoe1', (b) => canoe(b, { people: 1, load: 'coir', seed: 2 }));
  make('canoe2', (b) => canoe(b, { people: 1, load: 'fruit', seed: 5 }));
  make('ferry', (b) => {
    canoe(b, { people: 0 });
    b.hull(0, -0.1, 0, 10, 2.6, 0.7, 'paint#1d5a8a', { sheer: 0.3, stern: 0.6, seg: 14, rim: 'paint#f0e8d8', deck: 'wood#7a5a3a' });
    for (const x of [-3.6, -1.2, 1.2, 3.4]) for (const s of [-1, 1]) b.beam(V(x, 0.6, s * 1.05), V(x, 2.35, s * 1.05), 0.07, 'metal#e8e4da');
    b.box(-4.1, 2.35, -1.25, 3.9, 2.5, 1.25, 'paint#e8e2d0', { bottom: true });
    const r = rng(12);
  });
  await kit.breathe();
  make('snakeA', (b) => snakeBoat(b, { shirt: '#f0b818', cloth: '#c22a2a', seed: 5 }));
  make('snakeB', (b) => snakeBoat(b, { shirt: '#2a8ad0', cloth: '#f2eee2', seed: 8 }));
  make('paddles', snakePaddles);
  await kit.breathe();
  make('netframe', netFrame);
  make('netarm', netArm);
  // the rest of the row along the shore, standing with their nets drawn up
  make('netstill', (b) => { netFrame(b); b.at(0.6, 4.2, 0, 0, () => netArm(b)); });
  make('ducksA', (b) => ducks(b, 70, 3));
  make('ducksB', (b) => ducks(b, 55, 11));
  make('duckman', (b) => { canoe(b, { people: 1, seed: 8 }); b.beam(V(-1.4, 1.4, -0.3), V(0.8, 2.4, -1.6), 0.04, 'wood#b09a62'); b.quad(V(0.8, 2.4, -1.6), V(1.1, 2.2, -1.7), V(1.05, 1.8, -1.65), V(0.75, 2.0, -1.55), 'fabric#e8e2d2', { double: true }); });
  make('elephant', elephant);
  make('temple', keralaTemple);
  make('church', whiteChurch);
  await kit.breathe();
  make('teashop', (b) => teaShop(b, sg.tea, rng(1)));
  make('chips', (b) => counter(b, rng(2), { sign: sg.chips, cloth: '#c8801c', vendor: { top: '#e8e2d2', beard: '#1a1410' }, goods: (b, r) => {
    turned(b, -0.6, 0.92, 0, [[0.18, 0], [0.45, 0.16], [0.48, 0.2], [0.02, 0.05]], 'metal#242426', { seg: 14 });
    for (let i = 0; i < 40; i++) b.cyl(-0.6 + (r() - 0.5) * 0.6, 1.02 + r() * 0.06, (r() - 0.5) * 0.55, 0.05, 0.05, 0.012, 'paint#f0c030', { seg: 6 });
    for (let i = 0; i < 3; i++) heap(b, r, 0.35 + i * 0.42, 0.92, 0, '#e8b424', 0.18, 26, 0.045);
  } }));
  make('spices', (b) => counter(b, rng(3), { sign: sg.spice, cloth: '#7a2a1a', w: 3.2, vendor: { top: '#f0ead8', beard: '#8a8a86', head: 'cap', headColor: '#f0ead8' }, goods: (b, r) => {
    ['#2a2420', '#8a9a50', '#6a3a1c', '#d8a81c', '#b02a14', '#c8b890'].forEach((c, i) => sack(b, r, -1.35 + i * 0.54, 0, 0.75, c, 0.23));
    for (let i = 0; i < 6; i++) sack(b, r, -1.35 + i * 0.54, 0.92, -0.05, ['#d8a81c', '#2a2420', '#b02a14'][i % 3], 0.14);
  } }));
  make('coconuts', (b) => counter(b, rng(4), { sign: sg.water, cloth: '#2a6a3a', w: 2.6, vendor: { top: '#6a8ab0' }, goods: (b, r) => {
    for (let k = 0; k < 3; k++) for (let i = 0; i < 6 - k * 2; i++) ball(b, -1.0 + i * 0.3 + k * 0.3, 0.14 + k * 0.24, 0.72, 0.14, 0.17, 0.14, `paint${r() < 0.5 ? '#6a9a2a' : '#8aa82e'}`, { seg: 8, rings: 5 });
    for (let i = 0; i < 4; i++) ball(b, -0.9 + i * 0.3, 1.08, 0, 0.13, 0.16, 0.13, 'paint#86a830', { seg: 8, rings: 5 });
  } }));
  make('lottery', (b) => counter(b, rng(5), { sign: sg.lotto, cloth: '#a8241c', w: 2.2, vendor: { top: '#d8d0c0', head: 'cap', headColor: '#2a4a8a' }, goods: (b, r) => {
    for (let i = 0; i < 36; i++) { const x = -0.95 + (i % 9) * 0.22, z = -0.4 + Math.floor(i / 9) * 0.19; b.quad(V(x, 0.93, z + 0.15), V(x + 0.19, 0.93, z + 0.15), V(x + 0.19, 0.935, z), V(x, 0.935, z), `paint${pick(r, ['#f0d0d8', '#f8e8a0', '#c8e4f0', '#d8f0c8'])}`); }
  } }));
  make('fish', (b) => {
    const r = rng(6);
    for (const x of [-2.2, 1.4]) {
      b.box(x - 1.1, 0, -0.5, x + 1.1, 0.6, 0.5, 'wood#5a6a72');
      b.box(x - 1.05, 0.6, -0.46, x + 1.05, 0.68, 0.46, 'glass#d8ecf4');
      for (let i = 0; i < 16; i++) { const px = x - 0.9 + (i % 8) * 0.26, pz = -0.22 + Math.floor(i / 8) * 0.42 + r() * 0.06; ball(b, px, 0.73, pz, 0.075, 0.05, 0.2, `metal${pick(r, ['#c8d0d4', '#a8b4bc', '#d8a090', '#8a98a8'])}`, { seg: 7, rings: 4 }); b.tri(V(px - 0.07, 0.72, pz - 0.27), V(px + 0.07, 0.72, pz - 0.27), V(px, 0.73, pz - 0.16), 'metal#8a949a'); }
    }
    b.beam(V(-3.4, 0, -0.8), V(-3.4, 2.4, -0.8), 0.07, 'wood#8a6a40').beam(V(2.6, 0, -0.8), V(2.6, 2.4, -0.8), 0.07, 'wood#8a6a40');
    awning(b, -3.6, 2.8, 2.45, -0.9, 1.6, 'fabric#2a5a8a', { poles: false, drop: 0.3 });
  });
  make('coir', (b) => {
    const r = rng(7);
    b.sign(sg.coir, 0, 2.7, -1.6, { width: 2.2 });
    for (const x of [-1.2, 1.2]) b.beam(V(x, 0, -1.6), V(x, 2.4, -1.6), 0.08, 'wood#8a6a40');
    for (const [x, c] of [[-2.6, '#8a2a5a'], [0.2, '#1f6a7a'], [2.6, '#c8761c']]) {
      wheel(b, x, 0.85, -0.6, 0.55, { tyre: 'wood#6a4428', rim: 'wood#8a6a44', spokes: 6, w: 0.08 });
      b.beam(V(x, 0, -0.9), V(x, 0.85, -0.6), 0.09, 'wood#6a4428').beam(V(x, 0, -0.3), V(x, 0.85, -0.6), 0.09, 'wood#6a4428');
      for (const dx of [-0.08, 0.08]) b.beam(V(x, 0.95, -0.55), V(x + 0.15 + dx, 1.12, 0.7), 0.018, 'thatch#c89050');
    }
    for (let i = 0; i < 10; i++) turned(b, 3.6 + (i % 3) * 0.55 - Math.floor(i / 6) * 0.2, Math.floor(i / 6) * 0.3, -0.8 + (i % 2) * 0.55, [[0.24, 0], [0.3, 0.14], [0.24, 0.3]], 'thatch#b0743a', { seg: 10 });
    for (let i = 0; i < 40; i++) { const x = -4.4 + r(), z = -0.8 + r() * 1.4; b.blade(V(x, 0.05, z), V(x + 0.3, 0.1 + r() * 0.3, z + (r() - 0.5) * 0.2), V(x + 0.05, 0.02, z + 0.1), 'thatch#c8a058'); }
  });
  make('jetty', (b) => {
    for (let i = 0; i < 5; i++) for (const z of [-1, 1]) b.beam(V(-3 + i * 1.5, -2, z), V(-3 + i * 1.5, 0.3, z), 0.18, 'wood#5a4630');
    b.box(-3.3, 0.22, -1.2, 3.3, 0.36, 1.2, 'wood#8a6e48', { bottom: true });
    for (const x of [-2.4, 2.4]) for (const z of [-1, 1]) b.beam(V(x, 0.36, z), V(x, 2.8, z), 0.09, 'metal#2a6a5a');
    b.quad(V(-2.9, 2.6, 1.5), V(2.9, 2.6, 1.5), V(2.9, 3.0, 0), V(-2.9, 3.0, 0), 'metal#b8402c', { double: true }).quad(V(-2.9, 3.0, 0), V(2.9, 3.0, 0), V(2.9, 2.6, -1.5), V(-2.9, 2.6, -1.5), 'metal#b8402c', { double: true });
    b.sign(sg.jetty, 0, 2.3, 1.05, { width: 2.8 });
    const r = rng(8);
  });
  make('bridge', (b) => {
    // the steep little footbridge that lets the boats pass under; runs along x
    const N = 22, H = (u) => 0.1 + 3.1 * Math.pow(Math.sin(Math.PI * u), 0.8);
    for (let i = 0; i < N; i++) {
      const u = i / N, v = (i + 1) / N, x = -12 + 24 * u, y = -12 + 24 * v;
      b.quad(V(x, H(u), 1), V(y, H(v), 1), V(y, H(v), -1), V(x, H(u), -1), 'concrete#c8bca8');
      for (const z of [-1, 1]) {
        b.quad(V(x, H(u) - 0.36, z), V(y, H(v) - 0.36, z), V(y, H(v) + 0.06, z), V(x, H(u) + 0.06, z), 'concrete#b8a890', { double: true });
        b.beam(V(x, H(u) + 1.0, z), V(y, H(v) + 1.0, z), 0.09, 'paint#e8e2d0');
        if (i % 2 === 0) b.beam(V(x, H(u), z), V(x, H(u) + 1.0, z), 0.08, 'paint#e8e2d0');
      }
      if (i === 5 || i === 17) for (const z of [-0.8, 0.8]) b.beam(V(x, -2.5, z), V(x, H(u) - 0.3, z), 0.35, 'concrete#a89c88');
    }
  });
  make('kadavu', (b) => {
    // stone steps into the water where clothes and pots are washed
    for (let i = 0; i < 6; i++) b.box(-3.5, -2.2, -0.2 + i * 0.45, 3.5, 0.5 - i * 0.2, 0.25 + i * 0.45, 'stone#9a7a62');
    for (let i = 0; i < 4; i++) pot(b, -2.9 + i * 0.5, 0.3, 0.5, 0.9, '#c89a48');
    for (let i = 0; i < 4; i++) ball(b, 1.0 + i * 0.3, 0.2, 1.5, 0.22, 0.09, 0.2, `fabric${['#e8e0d0', '#c2244a', '#1f7aa8', '#e8a81a'][i]}`, { seg: 7, rings: 3 });
  });
  make('tapper', (b) => {
    // toddy tapper walking up a leaning coconut trunk with his pot
    tube(b, [V(0, -0.5, 0), V(0.3, 3, 0), V(0.9, 6, 0), V(1.7, 9, 0)], [0.26, 0.2, 0.17, 0.15], 'bark#8a7458', { seg: 9 });
    for (let i = 0; i < 12; i++) b.beam(V(0.06 + i * 0.05, 0.6 + i * 0.5, 0.2), V(0.06 + i * 0.05, 0.6 + i * 0.5, -0.2), 0.05, 'bark#5a4630');
    person(b, { x: 0.45, y: 5.1, z: 0.42, ry: Math.PI, pose: 'bend', outfit: 'dhoti', top: '#a8703c', bottom: '#3a5a6a', head: 'turban', headColor: '#d8d0b8', tail: false, seed: 70 });
    pot(b, 0.9, 5.7, 0.35, 0.8, '#3a2a20');
    for (let f = 0; f < 11; f++) {
      const a = (f / 11) * TAU, d = V(Math.cos(a), 0, Math.sin(a)), s = V(-d.z, 0, d.x);
      const rib = (t) => V(1.72, 9.1, 0).addScaledVector(d, 3.4 * t).add(V(0, Math.sin(t * 2) * 1.2 - t * t * 1.5, 0));
      for (let i = 0; i < 12; i++) for (const q of [-1, 1]) b.blade(rib(i / 12), rib((i + 1) / 12), rib(i / 12 + 0.06).addScaledVector(s, q * 0.8 * Math.sin(Math.PI * (0.1 + i / 14))).addScaledVector(d, 0.45).add(V(0, -0.25, 0)), f % 2 ? 'leaf#5a8a2a' : 'leaf#78a234');
    }
    for (let i = 0; i < 9; i++) ball(b, 1.7 + Math.sin(i * 2) * 0.3, 8.7 - (i % 3) * 0.12, Math.cos(i * 2) * 0.3, 0.16, 0.19, 0.16, 'paint#8a9a2a', { seg: 7, rings: 5 });
  });
  make('pookalam', (b) => {
    pookalam(b, 2.0);
    for (let i = 0; i < 3; i++) { turned(b, -1.6 + i * 1.5, 0, 2.7, [[0.2, 0], [0.3, 0.22], [0.32, 0.25]], 'thatch#b89058', { seg: 11 }); heap(b, rng(9 + i), -1.6 + i * 1.5, 0.18, 2.7, ['#f8c418', '#f4f0e0', '#c81e3a'][i], 0.24, 26, 0.05); }
  });
  make('swing', (b) => {
    // the Onam swing hung from the arm of an old mango tree
    const r = rng(10);
    tube(b, [V(-3, -0.4, -0.4), V(-2.8, 2.4, -0.3), V(-2.2, 4.6, -0.2)], [0.55, 0.38, 0.3], 'bark#6a5642', { seg: 10 });
    tube(b, [V(-2.6, 3.8, -0.3), V(-0.6, 4.9, 0), V(2.4, 4.8, 0.1)], [0.26, 0.17, 0.08], 'bark#6a5642', { seg: 7 });
    for (const [x, y, z] of [[-3.6, 6.4, -1], [-1, 6.8, -0.6], [1.6, 6.1, -0.4], [3, 5.6, 0], [-2, 5.8, 1]]) tuftCloud(b, r, V(x, y, z), 1.9, 1.15, 1.9, 190, 0.32, ['leaf#2f5c1e', 'leaf#3d7026', 'leaf#4a8230'], 0.45);
    for (const s of [-1, 1]) b.beam(V(0.3 + s * 0.45, 4.85, 0), V(0.3 + s * 0.45, 1.05, 0.95), 0.035, 'thatch#c8a868');
    b.box(-0.35, 0.98, 0.75, 0.95, 1.07, 1.15, 'wood#8a3a22', { bottom: true });
    person(b, { x: 0.3, y: 0.6, z: 0.95, pose: 'sit', outfit: 'lehenga', top: '#c22a5a', bottom: '#ece4cc', head: 'hair', bun: true, h: 1.34, border: '#c8a038', seed: 75 });
    folk(b, [{ x: 2.2, z: -0.2, ry: -1.3, outfit: 'sari', top: '#ece4cc', bottom: '#ece4cc', head: 'hair', bun: true, border: '#c8a038', seed: 76 }, { x: -1.4, z: 1.6, ry: 0.7, outfit: 'shirt', top: '#e8b818', bottom: '#1f4a7a', head: 'hair', h: 1.2, seed: 77 }]);
  });
  make('stage', (b) => {
    b.box(-3.6, -0.6, -2.4, 3.6, 0.6, 1.8, 'stone#9a6a50').box(-3.7, 0.6, -2.5, 3.7, 0.72, 1.9, 'wood#6a3a22');
    for (const x of [-3.3, 3.3]) for (const z of [-2.1, 1.5]) turned(b, x, 0.72, z, [[0.2, 0], [0.13, 0.3], [0.12, 2.7], [0.2, 2.95]], 'wood#5a2e1a', { seg: 9 });
    b.hip(0, 3.65, -0.3, 7.2, 4.2, 1.9, 'tile#9a3e28', { over: 0.8, sag: 0.15 });
    b.box(-3.3, 0.72, -2.2, 3.3, 3.4, -2.05, 'wood#4a2614');
    for (let i = 0; i < 15; i++) b.box(-3.1 + i * 0.44, 1.9, -2.05, -2.9 + i * 0.44, 3.3, -2.0, 'wood#8a5a34');
    kathakali(b, { x: -0.3, y: 0.72, z: 0.2 });
    // the great oil lamp at the front of the stage and the singers behind
    turned(b, 1.3, 0.72, 1.3, [[0.28, 0], [0.06, 0.1], [0.04, 0.75], [0.3, 0.82], [0.3, 0.86], [0.02, 0.9], [0.01, 1.1]], 'metal#c89a38', { seg: 12 });
    for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; ball(b, 1.3 + Math.sin(a) * 0.28, 1.66, 1.3 + Math.cos(a) * 0.28, 0.025, 0.06, 0.025, { l: 'paint', c: '#ffac28', glow: 3.4 }, { seg: 5, rings: 3 }); }
    folk(b, [{ x: 1.9, y: 0.72, z: -1.1, outfit: 'dhoti', top: '#b98560', bottom: '#ece4cc', head: 'hair', hold: true, seed: 78 }, { x: 2.6, y: 0.72, z: -0.9, outfit: 'dhoti', top: '#b98560', bottom: '#ece4cc', head: 'hair', hold: true, seed: 79 }]);
    b.cyl(-2.4, 0.72, -1.0, 0.26, 0.26, 0.75, 'wood#8a4a22', { seg: 12 });
    folk(b, [{ x: -2.4, y: 0.72, z: -1.45, outfit: 'dhoti', top: '#a87850', bottom: '#ece4cc', head: 'hair', hold: true, seed: 80 }]);
    // palm-leaf mats laid out for the night's audience
    for (let i = 0; i < 5; i++) b.box(-3.4 + i * 1.4, -0.06, 2.9 + (i % 2) * 0.5, -2.3 + i * 1.4, 0.02, 4.4 + (i % 2) * 0.5, i % 2 ? 'thatch#b89a5a' : 'thatch#a8884a');
  });
  make('harvest', (b) => {
    const r = rng(44);
    for (let i = 0; i < 14; i++) { const x = -4 + i * 0.62, z = 1.4 + (i % 2) * 0.5; for (let k = 0; k < 14; k++) b.blade(V(x, 0.1, z), V(x + 0.03, 0.1, z), V(x + Math.cos(k) * 0.14, 0.5 + (k % 3) * 0.05, z + 0.4 + Math.sin(k) * 0.14), 'thatch#d8b848'); }
    // tied sheaves stacked for the boat, heads outward, and a winnowing tray
    for (const [ox, oz] of [[-2.6, -0.4], [1.7, -0.2]]) for (let row = 0; row < 3; row++) for (let i = 0; i < 4 - row; i++) {
      const x = ox + i * 0.42 + row * 0.21, y = 0.18 + row * 0.3;
      tube(b, [V(x, y, oz - 0.45), V(x, y, oz), V(x, y, oz + 0.45)], [0.2, 0.11, 0.2], 'thatch#c8a848', { seg: 7 });
      for (let k = 0; k < 10; k++) { const a = r() * TAU, p = V(x + Math.sin(a) * 0.12, y + Math.cos(a) * 0.12, oz + 0.45); b.blade(p, p.clone().add(V(0.03, 0, 0)), p.clone().add(V((r() - 0.5) * 0.25, (r() - 0.6) * 0.25, 0.22 + r() * 0.15)), 'thatch#e0c050'); }
    }
    turned(b, 0.2, 0.02, -0.7, [[0.02, 0], [0.42, 0.04], [0.46, 0.12]], 'thatch#a8884a', { seg: 14 });
  });
  make('pumphouse', (b) => {
    b.box(-2, -1.5, -1.6, 2, 2.4, 1.6, 'brick#a8583c');
    b.gable(0, 2.4, 0, 4.2, 3.4, 1.0, 'tile#8c3a28', { over: 0.4, wall: 'brick#a8583c' });
    b.opening(-0.6, 0.2, 0.5, 2.0, 1.61, 'door#3a5a52', { wall: 'brick#a8583c', sill: false });
    tube(b, [V(2.0, 0.8, 0), V(3.0, 0.9, 0), V(3.7, 0.2, 0), V(3.9, -1.0, 0)], [0.3, 0.3, 0.3, 0.3], 'metal#6a4a3a', { seg: 9 });
    b.cyl(-1.4, 2.4, -0.9, 0.18, 0.15, 2.2, 'metal#4a4a4c', { seg: 8 });
  });
  make('crowd', (b) => {
    // the bank dressed for race day: a bamboo rail, tall pennant poles, horn loudspeakers, benches
    const tones = ['#e8b818', '#c22a2a', '#1f8a5a', '#1f5fb0', '#e8761a', '#f4f0e8'];
    for (let x = -12; x <= 12.1; x += 2) b.beam(V(x, -0.4, 0), V(x, 1.0, 0), 0.09, 'wood#b89a58');
    for (const y of [0.55, 0.95]) b.beam(V(-12, y, 0), V(12, y, 0), 0.07, 'wood#c8aa68');
    for (let i = 0; i < 5; i++) {
      const x = -12 + i * 6;
      b.beam(V(x, -0.4, 0.15), V(x, 5.2, 0.15), 0.11, 'wood#b89a58');
      for (let k = 0; k < 3; k++) b.blade(V(x, 5.2 - k * 0.75, 0.16), V(x, 4.65 - k * 0.75, 0.16), V(x + 1.0 - k * 0.12, 4.95 - k * 0.75, 0.3), `fabric${tones[(i + k) % 6]}`);
      if (i < 4) flagLine(b, V(x, 4.4, 0.15), V(x + 6, 4.4, 0.15), { n: 16, sag: 0.55, size: 0.3, square: false, colors: tones });
      if (i % 2 === 1) for (const s of [-1, 1]) tube(b, [V(x + s * 0.12, 3.6, 0.16), V(x + s * 0.55, 3.55, 0.3)], [0.07, 0.3], 'metal#b8bcc4', { seg: 9, cap: false });
    }
    for (let i = 0; i < 6; i++) { const x = -10.6 + i * 4.1; b.box(x - 0.9, 0.38, 1.1, x + 0.9, 0.46, 1.5, i % 2 ? 'paint#2a6a9a' : 'wood#8a6038', { bottom: true }); for (const s of [-0.75, 0.75]) b.box(x + s - 0.05, -0.3, 1.2, x + s + 0.05, 0.4, 1.4, 'wood#6a4a2c'); }
  });
  make('racepost', (b) => {
    for (const x of [-3.4, 3.4]) b.beam(V(x, -0.5, 0), V(x, 5.4, 0), 0.22, 'wood#8a6a40');
    b.sign(sg.race, 0, 4.6, 0, { width: 6.4 });
    flagLine(b, V(-3.4, 5.4, 0), V(3.4, 5.4, 0), { n: 20, sag: 0.3, size: 0.34, square: false, colors: ['#e8b818', '#c22a2a', '#1f8a5a', '#1f5fb0'] });
  });
  make('nets', (b) => {
    // fishing nets hung to dry and mended by hand
    for (const x of [-3, 0, 3]) b.beam(V(x, 0, -0.8), V(x, 2.5, -0.8), 0.09, 'wood#8a6a40');
    b.beam(V(-3.2, 2.45, -0.8), V(3.2, 2.45, -0.8), 0.07, 'wood#8a6a40');
    for (let i = 0; i <= 30; i++) { const x = -3 + i * 0.2; b.beam(V(x, 2.45, -0.8), V(x + 0.2 * Math.sin(i), 0.5, -0.5), 0.012, 'fabric#5a6a62'); }
    for (let j = 0; j < 8; j++) b.beam(V(-3, 2.2 - j * 0.23, -0.77 + j * 0.035), V(3, 2.2 - j * 0.23, -0.77 + j * 0.035), 0.012, 'fabric#5a6a62');
    for (let i = 0; i < 14; i++) ball(b, -2.8 + i * 0.43, 0.5, -0.5, 0.07, 0.07, 0.07, 'paint#e8761a', { seg: 6, rings: 4 });
    folk(b, [{ x: -1.2, z: 0.5, ry: Math.PI - 0.3, pose: 'ground', outfit: 'dhoti', top: '#a8703c', bottom: '#3a6a5a', head: 'hair', beard: '#d8d4cc', seed: 110 }, { x: 1.4, z: 0.6, ry: Math.PI + 0.4, pose: 'ground', outfit: 'shirt', top: '#5a7a9a', bottom: '#8a8a82', head: 'cap', headColor: '#c8b888', seed: 111 }]);
  });

  const populate = (f) => {
    for (let s = f.s0; s < f.s0 + f.length; s += 1) {
      const seg = f.segmentAt(s), id = seg.id;
      if ((id === 'canal' || id === 'chinanet') && s % 22 === 11) {
        const d = f.half + 8.6 + f.rnd() * 5.5, at = s + (f.rnd() - 0.5) * 5;
        if (f.free(at, d, 6)) { f.put(`kl_house${(f.rnd() * 4) | 0}`, at, d, { face: 'road', rot: (f.rnd() - 0.5) * 0.35, y: f.roadY(at) - 0.25, scale: [0.92 + f.rnd() * 0.14, 0.9 + f.rnd() * 0.22, 1] }); f.reserve(at - 6, at + 6, d - 7, d + 7); }
      }
      if (id === 'grove' && s % 26 === 13) for (const side of [-1, 1]) {
        const d = side * (f.half + 10 + f.rnd() * 6);
        if (f.free(s, d, 6)) { f.put(`kl_house${(f.rnd() * 4) | 0}`, s, d, { face: 'road', y: f.roadY(s) - 0.3 }); f.reserve(s - 6, s + 6, d - 7, d + 7); }
      }
      // across the canal, houses facing the water among the palms
      if (id === 'canal' && s % 34 === 7 && f.rnd() < 0.8) { const d = -(f.half + 36 + f.rnd() * 5); f.put(`kl_house${(f.rnd() * 4) | 0}`, s, d, { face: 'road', y: f.groundY(s, d) - 0.1 }); f.reserve(s - 6, s + 6, d - 6, d + 7); }
      // the line of shore nets runs the length of the Fort Kochi water
      if (id === 'chinanet' && s % 36 === 22 && f.free(s, -(f.half + 10), 5)) f.put('kl_netstill', s, -(f.half + 9.5), { y: f.level + 0.3, rot: Math.PI + f.heading(s) + (f.rnd() - 0.5) * 0.3, scale: 0.85 + f.rnd() * 0.2 });
      // rafts of water hyacinth drifting by the banks
      if ((id === 'canal' || id === 'paddy') && s % 5 === 0 && f.rnd() < 0.55) {
        const d = -(f.half + (f.rnd() < 0.7 ? 6.6 + f.rnd() * 2.5 : 23 + f.rnd() * 4));
        if (f.groundY(s, d) < f.level - 0.2) f.put('kl_hyacinth', s, d, { y: f.level - 0.01, rot: f.rnd() * 6, scale: 0.7 + f.rnd() * 0.8 });
      }
      // rice planted in close rows up to the dyke
      if (id === 'paddy' && s % 2 === 0) for (let i = 0; i < 16; i++) {
        const d = f.half + 4.0 + i * 1.25 + f.rnd() * 0.8;
        if (s % 40 < 38 && f.free(s, d, 0.5)) f.put('kl_rice', s + f.rnd(), d, { y: f.groundY(s, d) - 0.04, rot: f.rnd() * 6, scale: 1 + f.rnd() * 0.45 });
      }
    }
  };

  const lively = (f, name, ds, d, rot, o) => floaters(f, parts, [[name, ds, d, rot, o?.v || 0]], o);
  const events = {
    fishnets(f) {
      const list = [0, 24, 48].map((ds, i) => {
        const s = f.at + ds, d = -(f.half + 9.5), y = f.level + 0.3;
        const g = new THREE.Group();
        f.add(g, s, d, { y });
        g.rotation.y = Math.PI + f.heading(s);
        g.add(shadowed(new THREE.Mesh(parts.kl_netframe.geometry, parts.kl_netframe.material)));
        const arm = shadowed(new THREE.Mesh(parts.kl_netarm.geometry, parts.kl_netarm.material));
        arm.position.set(0.6, 4.2, 0);
        g.add(arm);
        return { arm, ph: i * 2.1 };
      });
      return { update: ({ t }) => list.forEach(({ arm, ph }) => { const k = smooth(-0.3, 0.7, Math.sin(t * 0.28 + ph)); arm.rotation.z = 0.06 - 0.36 * k; }) };
    },
    fishmarket: placer('kl')('fish', 3.0, 1),
    spices: placer('kl')('spices', 2.8, 1),
    church(f) { f.put('kl_church', f.at, f.half + 17, { face: 'road', y: f.roadY(f.at) - 0.15 }); },
    netdry: placer('kl')('nets', 2.8, 1),
    teashop: placer('kl')('teashop', 3.6, 1),
    coconuts: placer('kl')('coconuts', 2.3, 1),
    chips: placer('kl')('chips', 2.3, 1),
    lottery: placer('kl')('lottery', 2.1, 1),
    coir: placer('kl')('coir', 3.4, 1),
    pookalam: placer('kl')('pookalam', 4.2, 1),
    swing: placer('kl')('swing', 6, 1),
    tapper: placer('kl')('tapper', 5.5, 1, { face: undefined, rot: Math.PI }),
    jetty(f) {
      f.put('kl_jetty', f.at, -(f.half + 7.6), { y: f.level + 0.1, rot: f.heading(f.at) + HALF_PI });
      return lively(f, 'kl_ferry', 9, -(f.half + 12), HALF_PI, { v: 0 });
    },
    houseboat(f) {
      const v = f.params.v || 2.2;
      return floaters(f, parts, [[f.params.alt ? 'kl_boatB' : 'kl_boatA', 0, -(f.half + (f.params.d || 17)), v > 0 ? HALF_PI : -HALF_PI, v]], { lift: -0.42 });
    },
    houseboats(f) { return floaters(f, parts, [['kl_boatA', 0, -(f.half + 14), HALF_PI, 1.6], ['kl_boatB', 40, -(f.half + 24), -HALF_PI, -1.4], ['kl_boatA', 90, -(f.half + 52), HALF_PI, 1]], { lift: -0.42 }); },
    canoes(f) { return floaters(f, parts, [['kl_canoe1', 0, -(f.half + 9.5), HALF_PI, 1.1], ['kl_canoe2', 26, -(f.half + 13), -HALF_PI, -0.9]], { lift: -0.22 }); },
    footbridge(f) { f.put('kl_bridge', f.at, -(f.half + 18.6), { y: f.level + 0.55, rot: f.heading(f.at) }); },
    kadavu(f) { f.put('kl_kadavu', f.at, -(f.half + 5.4), { y: f.level + 0.35, rot: -HALF_PI + f.heading(f.at) }); },
    ducks(f) {
      const groups = floaters(f, parts, [['kl_ducksA', 0, -(f.half + 13), 0, 0.5], ['kl_ducksB', 13, -(f.half + 17), 0.7, 0.45], ['kl_duckman', -10, -(f.half + 14), HALF_PI, 0.5]], { lift: 0 });
      return groups;
    },
    harvest: (f) => { f.put('kl_harvest', f.at, f.half + 9, { face: 'road', y: f.groundY(f.at, f.half + 9) - 0.02 }); f.reserve(f.at - 6, f.at + 6, f.half + 3, f.half + 14); },
    pump: (f) => { f.put('kl_pumphouse', f.at, f.half + 15, { face: 'road', y: f.roadY(f.at) - 0.5 }); },
    temple(f) { f.put('kl_temple', f.at, f.half + 15, { face: 'road', y: f.roadY(f.at) - 0.15 }); },
    elephant: placer('kl')('elephant', 3.4, 1, { face: 'driver', rot: -0.35 }),
    kathakali: placer('kl')('stage', 6.5, 1),
    crowd(f) { f.put('kl_crowd', f.at, -(f.half + 2.6), { y: f.roadY(f.at) - 0.12, rot: f.heading(f.at) - HALF_PI }); },
    snakerace(f) {
      f.put('kl_racepost', f.at - 14, f.half + 4, { face: 'driver', y: f.roadY(f.at) - 0.1 });
      const boats = [['kl_snakeA', 16, 16], ['kl_snakeB', 31, 24], ['kl_snakeA', 46, 33]].map(([name, ds, off]) => {
        const g = new THREE.Group();
        f.add(g, f.at + ds, -(f.half + off), { y: f.level - 0.2 });
        g.rotation.y = HALF_PI;
        g.add(shadowed(new THREE.Mesh(parts[name].geometry, parts[name].material)));
        const oars = new THREE.Mesh(parts.kl_paddles.geometry, parts.kl_paddles.material);
        g.add(oars);
        return { g, oars, off };
      });
      return {
        // the crews race abreast of the road, each surging past the others in turn
        update: ({ t, s: car }) => {
          boats.forEach((q, i) => {
            const s = Math.min(f.at + 430, Math.max(f.at - 70, (car ?? f.at) + 16 + i * 15 + 11 * Math.sin(t * 0.21 + i * 2.2)));
            const p = f.pos(s, -(f.half + q.off), 0), w = t * 7 + i;
            q.g.position.x = p.x; q.g.position.z = p.z;
            q.g.rotation.y = HALF_PI + f.heading(s);
            q.oars.position.set(-0.3 * Math.sin(w), Math.max(0, Math.cos(w)) * 0.3, 0);
          });
        },
      };
    },
  };

  return {
    parts, populate, events,
    backdrop(b) {
      // endless coconut country to the horizon, the Western Ghats faint and blue far to the east
      for (const [r0, r1, h, haze, order] of [[930, 1000, 17, 0.42, -22], [1150, 1260, 22, 0.56, -24]]) {
        b.range({ r0, r1, na: 1200, nr: 4, height: (x, z, th, t) => b.crest(t, x, z) * h * (0.45 + 0.55 * Math.abs(b.noise(x / 9, z / 9)) + 0.3 * b.fbm(x / 120, z / 120)) },
          { rock: '#244a26', veg: '#1e4220', vegLine: 200, vegAmt: 1, haze, bump: 0.5, mist: 0.35 }, order);
      }
      b.range({ r0: 2000, r1: 2600, na: 600, nr: 12, height: (x, z, th, t) => b.crest(t, x, z) * Math.max(0, Math.sin(th)) * (90 + 190 * b.ridged(x / 520 + 3, z / 520)) },
        { rock: '#3a5a50', veg: '#2e4c3c', vegLine: 400, vegAmt: 1, haze: 0.72, bump: 0.6, mist: 0.6 }, -32);
    },
    setNight() {},
  };
}

const KL_CANAL = (s, a, ry, level) => {
  const from = 6.4, far = 31 + 2.5 * fbm(s / 130, 3);
  if (a < from) return ry - 0.3;
  if (a < from + 2.4) return lerp(ry - 0.3, level - 1.5, smooth(from, from + 2.4, a));
  if (a < far) return level - 1.8;
  return lerp(level - 1.8, level + 1.5, smooth(far, far + 3, a));
};
const KL_LAKE = (s, a, ry, level) => {
  const from = 6.6 + fbm(s / 60, 2);
  if (a < from) return ry - 0.3;
  if (a < from + 3) return lerp(ry - 0.3, level - 2, smooth(from, from + 3, a));
  if (a < 330) return level - 2.4;
  return lerp(level - 2.4, level + 0.8, smooth(330, 345, a));
};
// paddy lies just under road level, held dry of the canal by its dykes
const KL_PADDY = (s, a, ry, level) => {
  if (a < 5) return ry - 0.3;
  const dyke = smooth(36, 38, s % 40) * (1 - smooth(39, 40, s % 40));
  return lerp(ry - 0.3, level + 0.42, smooth(5, 7.5, a)) + 0.45 * dyke * smooth(7, 9, a);
};
const klGreen = (s, d, y, ry) => (d > 6 && Math.abs(d) < 90 ? (s % 40 > 36 ? ['soil', [0.9, 0.85, 0.55]] : ['meadow', [1.0 + 0.3 * noise(s / 9, d / 9), 1.5, 0.45]]) : null);

const KERALA = {
  id: 'in-kerala', country: 'Ấn Độ', name: 'Kerala', flag: '🇮🇳', continent: 'asia', leftHand: true,
  blurb: 'Vó cá Kochi, thuyền nhà trên kênh dừa và đua thuyền rắn mùa Onam',
  kind: ['river', 'village', 'coast', 'countryside'], season: 'autumn',
  road: { lanes: 2, laneWidth: 2.8, shoulder: 0.35, surface: 'asphalt', bend: 0.55, markings: { centre: 'dashed-white', edge: 'white' }, height: (s) => 1.75 + 0.12 * Math.sin(s / 170) },
  water: { level: 0, color: '#3c5638', mix: 0.62, waves: 0.12 },
  times: { day: 4, dawn: 3, sunset: 3, night: 1 },
  weather: { clear: 4, overcast: 3, rain: 2.5, storm: 0, snow: 0, fog: 0.7 },
  air: { tint: '#c4d4c8', mix: 0.14, near: 180, far: 1200 },
  life: [],
  traffic: {
    density: 0.55,
    mix: { scooter: 4, moto: 4, hatch: 3, sedan: 1, suv: 1, bus: 1.2, boxtruck: 0.6, bicycle: 1.6 },
    local: [
      { id: 'auto', part: 'kl_autoT', kmh: 30, share: 2, reason: 'Xe auto ba bánh đen vàng của Kerala' },
    ],
  },
  people: { density: 0.65, dress: ['mundu trắng', 'sari kasavu trắng viền vàng', 'sơ mi', 'salwar kameez', 'đồng phục học sinh'], activities: ['chèo thuyền', 'xe sợi dừa', 'đánh cá', 'gặt lúa', 'chăn vịt', 'trải thảm hoa Onam'] },
  signs: { style: 'vienna', lang: 'ml', name: 'ALAPPUZHA', alt: 'ആലപ്പുഴ', board: { bg: '#10513a' } },
  authentic: {
    fishnets: 'Vó Trung Hoa (cheena vala) cất bằng đòn bẩy và đá đối trọng ở bờ biển Fort Kochi',
    fishmarket: 'Cá tươi bán ngay dưới chân vó ở Kochi',
    spices: 'Kochi là cảng gia vị: tiêu, bạch đậu khấu, gừng khô',
    church: 'Nhà thờ vôi trắng kiểu Bồ Đào Nha ở Fort Kochi',
    netdry: 'Ngư dân vá và phơi lưới ven đầm',
    teashop: 'Chayakkada, quán trà làng có buồng chuối treo trước hiên',
    coconuts: 'Nước dừa non (ilaneer) bán ven đường',
    chips: 'Chuối nendran chiên giòn trong dầu dừa, đặc sản Kerala',
    lottery: 'Quầy vé số bang Kerala có khắp phố làng',
    coir: 'Phụ nữ xe sợi xơ dừa bằng bánh xe quay tay, nghề truyền thống Alappuzha',
    houseboat: 'Kettuvallam, thuyền chở gạo mái lợp đan nay thành thuyền nghỉ trên backwaters',
    houseboats: 'Đoàn thuyền nhà trên kênh Kuttanad',
    canoes: 'Xuồng gỗ chở hàng đi lại trên kênh',
    footbridge: 'Cầu khỉ bê tông vồng cao bắc qua kênh cho thuyền lọt',
    kadavu: 'Bậc đá kadavu nơi dân làng giặt giũ bên kênh',
    jetty: 'Bến và phà công cộng của Kerala đưa học sinh, dân làng qua đầm',
    ducks: 'Đàn vịt chạy đồng hàng trăm con được chăn bằng xuồng ở Kuttanad',
    tapper: 'Người lấy mật hoa dừa trèo cây với hũ đất',
    harvest: 'Gặt lúa ở Kuttanad, vùng trồng lúa thấp hơn mực nước biển',
    pump: 'Nhà bơm rút nước khỏi ruộng trũng Kuttanad',
    snakerace: 'Vallam kali, đua thuyền rắn chundan vallam mùa Onam trên hồ Punnamada',
    crowd: 'Bờ hồ giăng cờ đuôi nheo, rào tre và loa kèn trong ngày đua thuyền rắn',
    pookalam: 'Pookalam, thảm hoa trước nhà trong lễ Onam',
    swing: 'Đu Onam (oonjal) treo trên cành xoài cho trẻ em',
    elephant: 'Voi đền đeo nettipattam vàng và lọng lụa trong đám rước lễ hội Kerala',
    kathakali: 'Kathakali, kịch múa mặt xanh truyền thống của Kerala',
    temple: 'Đền kiểu Kerala: mái ngói dốc nhiều tầng và trụ đèn đồng deepasthambham',
    birds: 'Cò trắng kiếm ăn trên ruộng lúa Kuttanad',
  },
  route: {
    length: 6000, limit: 40,
    zones: [{ from: 0, limit: 35 }, { from: 1100, limit: 40 }, { from: 4300, limit: 30 }, { from: 5200, limit: 35 }],
    blend: 70,
    segments: [
      { at: 0, id: 'chinanet', name: 'Fort Kochi: vó cá ven biển', pavement: 0, verge: 1.6,
        terrain: sides(KL_LAKE, flat({ drop: 0.3, rough: 0.1 })),
        ground: { verge: ['soil', [1.05, 0.78, 0.6]], land: ['meadow', [0.75, 1.1, 0.5]], shore: ['rock', [0.9, 0.75, 0.62]] },
        plants: [
          { kind: 'palm', per100: 8, d: [12, 60], side: 'right', h: [8, 13] },
          { kind: 'broad', per100: 6, d: [22, 80], side: 'right', h: [8, 14], tint: '#b8d090' },
          { kind: 'grass', per100: 60, d: [3.8, 9], side: 'right', h: [0.25, 0.5], tint: '#90b058' },
        ] },
      { at: 1100, id: 'canal', name: 'Kênh dừa Kuttanad', pavement: 0, verge: 1.6,
        terrain: sides(KL_CANAL, flat({ drop: 0.35, rough: 0.12 })),
        ground: { verge: ['soil', [1.05, 0.76, 0.58]], land: ['meadow', [0.7, 1.12, 0.46]], shore: ['soil', [0.85, 0.66, 0.5]] },
        plants: [
          { kind: 'palm', per100: 14, d: [34, 62], side: 'left', h: [8, 13] },
          { kind: 'palm', per100: 7, d: [6, 7], side: 'left', h: [7, 11], wet: true },
          { kind: 'kl_banana', per100: 6, d: [33, 45], side: 'left', scale: [0.8, 1.2] },
          { kind: 'broad', per100: 14, d: [46, 110], side: 'left', h: [8, 13], tint: '#a8cc80' },
          { kind: 'palm', per100: 14, d: [13, 55], side: 'right', h: [8, 13] },
          { kind: 'kl_banana', per100: 10, d: [6, 20], side: 'right', scale: [0.7, 1.2] },
          { kind: 'broad', per100: 8, d: [28, 90], side: 'right', h: [8, 13], tint: '#a8cc80' },
          { kind: 'fern', per100: 30, d: [3.8, 9], side: 'right', h: [0.3, 0.7] },
          { kind: 'grass', per100: 60, d: [3.6, 6.6], h: [0.25, 0.55], tint: '#90b058' },
        ] },
      { at: 3000, id: 'paddy', name: 'Đồng lúa thấp hơn mặt nước', pavement: 0, verge: 1.5,
        terrain: sides(KL_CANAL, KL_PADDY),
        ground: { verge: ['soil', [1.0, 0.76, 0.56]], land: ['meadow', [0.8, 1.2, 0.46]], shore: ['soil', [0.8, 0.68, 0.48]], at: klGreen },
        plants: [
          { kind: 'palm', per100: 5, d: [6, 7], side: 'left', h: [7, 11], wet: true },
          { kind: 'palm', per100: 14, d: [34, 56], side: 'left', h: [8, 12] },
          { kind: 'broad', per100: 14, d: [52, 100], side: 'left', h: [8, 12], tint: '#9ac078' },
          { kind: 'palm', per100: 22, d: [95, 140], side: 'right', h: [9, 13] },
          { kind: 'broad', per100: 12, d: [110, 180], side: 'right', h: [8, 12], tint: '#9ac078' },
        ] },
      { at: 4300, id: 'race', name: 'Hồ Punnamada ngày đua thuyền', pavement: 0, verge: 2.4,
        terrain: sides(KL_LAKE, flat({ drop: 0.3, rough: 0.08 })),
        ground: { verge: ['soil', [1.1, 0.8, 0.6]], land: ['meadow', [0.75, 1.15, 0.5]], shore: ['soil', [0.85, 0.66, 0.5]] },
        plants: [
          { kind: 'palm', per100: 10, d: [10, 50], side: 'right', h: [8, 13] },
          { kind: 'broad', per100: 8, d: [20, 70], side: 'right', h: [8, 13], tint: '#a8cc80' },
          { kind: 'palm', every: 17, d: [6, 6.3], side: 'left', h: [7, 9], wet: true },
          { kind: 'grass', per100: 50, d: [3.8, 7], side: 'right', h: [0.2, 0.4], tint: '#98b860' },
        ] },
      { at: 5200, id: 'grove', name: 'Làng dừa mùa Onam', pavement: 0, verge: 1.8,
        terrain: sides(flat({ drop: 0.35, rough: 0.15 })),
        ground: { verge: ['soil', [1.12, 0.8, 0.6]], land: ['meadow', [0.66, 1.05, 0.42]], shore: ['soil', [0.85, 0.66, 0.5]] },
        plants: [
          { kind: 'palm', per100: 17, d: [5, 55], h: [8, 13] },
          { kind: 'kl_banana', per100: 8, d: [6, 34], scale: [0.7, 1.2] },
          { kind: 'broad', per100: 10, d: [30, 100], h: [8, 13], tint: '#a8cc80' },
          { kind: 'fern', per100: 60, d: [4, 22], h: [0.3, 0.8] },
          { kind: 'bush', per100: 14, d: [12, 40], h: [0.8, 1.8], tint: '#88b860' },
          { kind: 'grass', per100: 120, d: [3.8, 18], h: [0.2, 0.45], tint: '#90b058' },
        ] },
    ],
    events: [
      { at: 130, span: 56, kind: 'fishnets', name: 'Vó cá Kochi', lead: 800, trail: 160, clear: [[-30, -4]] },
      { at: 330, span: 8, kind: 'fishmarket', name: 'Chợ cá dưới chân vó', clear: [4, 9] },
      { at: 500, span: 8, kind: 'spices', name: 'Hàng gia vị', clear: [4, 9] },
      { at: 690, span: 16, kind: 'church', name: 'Nhà thờ trắng Fort Kochi', clear: [4, 26] },
      { at: 870, span: 8, kind: 'netdry', name: 'Phơi và vá lưới', clear: [4, 9] },
      { at: 1040, span: 8, kind: 'coconuts', name: 'Dừa non giải khát', clear: [4, 8] },
      { at: 1210, span: 20, kind: 'houseboat', name: 'Thuyền nhà kettuvallam', lead: 500, trail: 200, params: { v: 2.4, d: 16 } },
      { at: 1390, span: 10, kind: 'teashop', name: 'Quán chayakkada', clear: [4, 11] },
      { at: 1560, span: 24, kind: 'footbridge', name: 'Cầu vồng qua kênh', lead: 600, clear: [[-34, -4]] },
      { at: 1740, span: 8, kind: 'kadavu', name: 'Bến giặt bên kênh', clear: [[-10, -4]] },
      { at: 1900, span: 10, kind: 'coir', name: 'Xe sợi xơ dừa', clear: [4, 11] },
      { at: 2070, span: 30, kind: 'canoes', name: 'Xuồng chở hàng' },
      { at: 2220, span: 14, kind: 'jetty', name: 'Bến phà học sinh', clear: [[-14, -4]] },
      { at: 2400, span: 8, kind: 'chips', name: 'Chuối chiên nóng', clear: [4, 8] },
      { at: 2560, span: 90, kind: 'houseboats', name: 'Đoàn thuyền nhà', lead: 600, trail: 250 },
      { at: 2780, span: 10, kind: 'tapper', name: 'Người trèo dừa lấy mật', clear: [4, 11] },
      { at: 2930, span: 8, kind: 'lottery', name: 'Quầy vé số', clear: [4, 8] },
      { at: 3100, span: 30, kind: 'ducks', name: 'Đàn vịt chạy đồng', clear: [[-22, -4]] },
      { at: 3260, span: 12, kind: 'harvest', name: 'Gặt lúa', clear: [3, 16] },
      { at: 3420, kind: 'birds', name: 'Đàn cò trắng', params: { d: 30, count: 24, height: 9, color: '#f4f2ec', size: 1.1 } },
      { at: 3590, span: 10, kind: 'pump', name: 'Nhà bơm nước ruộng', clear: [4, 22] },
      { at: 3760, span: 20, kind: 'houseboat', name: 'Thuyền nhà giữa đồng', lead: 500, trail: 200, params: { v: -1.8, d: 13, alt: true } },
      { at: 3950, span: 30, kind: 'ducks', name: 'Người chăn vịt', clear: [[-22, -4]] },
      { at: 4120, span: 12, kind: 'harvest', name: 'Bó lúa về làng', clear: [3, 16] },
      { at: 4330, span: 24, kind: 'crowd', name: 'Bờ đua giăng cờ', clear: [[-8, -3.4]] },
      { at: 4480, span: 80, kind: 'snakerace', name: 'Đua thuyền rắn vallam kali', lead: 500, trail: 420, clear: [[-9, -3.4]] },
      { at: 4650, span: 24, kind: 'crowd', name: 'Cờ đuôi nheo ngày hội', clear: [[-8, -3.4]] },
      { at: 4830, span: 24, kind: 'crowd', name: 'Loa kèn bên hồ đua', clear: [[-8, -3.4]] },
      { at: 4980, span: 8, kind: 'coconuts', name: 'Dừa non ngày hội', clear: [4, 8] },
      { at: 5180, span: 10, kind: 'pookalam', name: 'Thảm hoa Onam', clear: [3, 12] },
      { at: 5330, span: 12, kind: 'swing', name: 'Đu tiên Onam', clear: [3, 14] },
      { at: 5480, span: 8, kind: 'elephant', name: 'Voi đền đám rước', clear: [3, 12] },
      { at: 5640, span: 26, kind: 'temple', name: 'Đền làng mái ngói', lead: 500, clear: [3, 36] },
      { at: 5820, span: 10, kind: 'kathakali', name: 'Sân khấu kathakali', clear: [3, 14] },
      { at: 5950, span: 10, kind: 'pookalam', name: 'Sân nhà trải hoa', clear: [3, 12] },
    ],
  },
  init: async (assets, kit) => {
    const made = await keralaInit(assets, kit);
    const [geometry, material] = kit.make((b) => b.at(0, 0, 0, Math.PI, () => autoRickshaw(b, { body: '#1a1c1e', hood: '#e8b81a' })));
    made.parts.kl_autoT = { geometry, material };
    return made;
  },
};

/* ====================================================================================
   NEPAL: Pokhara's Phewa lake under Machapuchare, the rice terraces of harvest and Dashain,
   a river gorge with its suspension bridge, a Gurung village and the high Annapurna road.
   ==================================================================================== */
const FLAGS = ['#1f5fb0', '#f2f0e8', '#c2302a', '#2f8a4a', '#e8c030']; // blue white red green yellow

// painted wooden rowing boat of Phewa Tal (doonga)
function doonga(b, { hull = '#1f6ab0', stripe = '#e8c030', people = 2, seed = 3 } = {}) {
  const r = rng(seed);
  b.hull(0, -0.06, 0, 5.4, 1.45, 0.55, `paint${hull}`, { sheer: 0.4, stern: 0.45, seg: 12, rim: `paint${stripe}`, deck: 'wood#7a5a3a' });
  for (const x of [-0.9, 0.3, 1.4]) b.box(x - 0.12, 0.36, -0.62, x + 0.12, 0.42, 0.62, `paint${stripe}`);
  if (!people) return;
  person(b, { x: -1.9, y: 0.02, ry: HALF_PI, pose: 'sit', outfit: 'shirt', top: '#8a5a3a', bottom: '#2a3040', head: 'topi', hold: true, skin: SKIN.nepal[0], seed });
  for (let i = 0; i < people; i++) person(b, { x: -0.6 + i * 1.05, y: -0.02, ry: -HALF_PI, pose: 'sit', outfit: 'shirt', top: pick(r, ['#c8322a', '#1f8a6a', '#e8a018', '#e8e4da', '#6a2a8a']), bottom: '#3a3a48', head: i % 2 ? 'hair' : 'cap', headColor: '#3a5a7a', skin: pick(r, [...SKIN.nepal, ...SKIN.west]), seed: seed + i });
  for (const s of [-1, 1]) b.beam(V(-1.6, 0.85, s * 0.2), V(-0.7, -0.15, s * 1.15), 0.05, 'wood#c8a868');
}

// Tal Barahi: the little two-roofed pagoda on its wooded island
function barahi(b) {
  turned(b, 0, -3, 0, [[17, 0], [14.5, 2.6], [13.6, 3.3], [13.4, 3.6], [0.01, 3.7]], 'stone#8a8478', { seg: 26 });
  for (let i = 0; i < 40; i++) { const a = (i / 40) * TAU; b.beam(V(Math.sin(a) * 13.1, 0.55, Math.cos(a) * 13.1), V(Math.sin(a) * 13.1, 1.6, Math.cos(a) * 13.1), 0.14, 'paint#e8e2d4'); }
  turned(b, 0, 1.5, 0, [[13.25, 0], [13.25, 0.14], [13, 0.14], [13, 0]], 'paint#e8e2d4', { seg: 40 });
  b.box(-4.2, 0.55, -4.2, 4.2, 1.35, 4.2, 'stone#a89c8a').box(-3.5, 1.35, -3.5, 3.5, 1.75, 3.5, 'stone#b8ac98');
  b.box(-2.3, 1.75, -2.3, 2.3, 4.6, 2.3, 'brick#a84a34');
  b.opening(-0.75, 1.8, 0.75, 3.7, 2.31, 'door#8a6a2a', { wall: 'brick#a84a34', frame: 'wood#3a1e10', depth: 0.14, sill: false });
  for (const s of [-1, 1]) b.opening(s * 1.7 - 0.45, 2.5, s * 1.7 + 0.45, 3.6, 2.31, 'lattice#4a2814', { wall: 'brick#a84a34', frame: 'wood#3a1e10' });
  // struts carry the deep eaves
  for (let i = -3; i <= 3; i++) for (const s of [-1, 1]) {
    b.beam(V(i * 0.7, 3.5, s * 2.32), V(i * 0.86, 4.55, s * 3.25), 0.13, 'wood#4a2814');
    b.beam(V(s * 2.32, 3.5, i * 0.7), V(s * 3.25, 4.55, i * 0.86), 0.13, 'wood#4a2814');
  }
  b.hip(0, 4.6, 0, 4.8, 4.8, 1.55, 'tile#8c3a26', { over: 1.45, lift: 0.22, sag: 0.1, ridge: false });
  b.box(-1.55, 5.7, -1.55, 1.55, 7.3, 1.55, 'brick#a84a34');
  for (const s of [-1, 1]) b.opening(-0.5, 6.1, 0.5, 6.95, s * 1.56, 'lattice#4a2814', { wall: 'brick#a84a34', frame: 'wood#3a1e10' });
  b.hip(0, 7.3, 0, 3.3, 3.3, 1.6, 'tile#8c3a26', { over: 1.15, lift: 0.2, sag: 0.1, ridge: false });
  turned(b, 0, 8.75, 0, [[0.55, 0], [0.62, 0.2], [0.25, 0.4], [0.4, 0.62], [0.14, 0.82], [0.2, 0.98], [0.04, 1.2], [0.005, 1.75]], 'metal#e8b838', { seg: 12 });
  const r = rng(4);
  for (const [x, z] of [[-8, -4], [7, -6], [-5, 7], [9, 3], [-10, 3], [1, -10]]) {
    tube(b, [V(x, 0.4, z), V(x + 0.3, 3, z), V(x, 4.6, z + 0.2)], [0.35, 0.22, 0.14], 'bark#5a4a38', { seg: 7 });
    for (let k = 0; k < 4; k++) tuftCloud(b, r, V(x + (r() - 0.5) * 3, 4.6 + r() * 2.4, z + (r() - 0.5) * 3), 2.1, 1.5, 2.1, 90, 0.55, ['leaf#2e5a20', 'leaf#3a6c28', 'leaf#4a7c2c']);
  }
  flagLine(b, V(-12.8, 2.6, 0), V(-2.4, 5.4, 0), { n: 34, sag: 0.9, colors: FLAGS, size: 0.36 });
  flagLine(b, V(12.8, 2.6, 0), V(2.4, 5.4, 0), { n: 34, sag: 0.9, colors: FLAGS, size: 0.36 });
}

// Gurung hill house: ochre and lime stone walls, carved wooden upper gallery, slate roof
// a roof of split slate: courses of uneven slabs lapping down both slopes, weighted at the ridge
function slateRoof(b, y, z, w, d, rise, r, { over = 0.55, wall } = {}) {
  const hw = w / 2 + over * 0.6, hd = d / 2 + over, k = rise / (d / 2), ye = y - over * k, yt = y + rise;
  const tones = ['#6a6c74', '#5a5d66', '#777680', '#61605f', '#54575f', '#706a64'];
  for (const sg of [1, -1]) {
    const at = (x, t, lift = 0) => V(x * sg, lerp(ye, yt, t) + lift, z + sg * lerp(hd, 0, t));
    const rows = Math.ceil(Math.hypot(hd, yt - ye) / 0.42);
    for (let i = 0; i < rows; i++) {
      let x = -hw - r() * 0.3;
      while (x < hw) {
        const wide = 0.34 + r() * 0.42, x1 = Math.min(hw + 0.06, x + wide), t0 = i / rows - r() * 0.02, t1 = Math.min(1, (i + 1.18) / rows), up = 0.035 + r() * 0.035;
        b.quad(at(x, t0, up), at(x1 - 0.015, t0, up), at(x1 - 0.015, t1, 0.012), at(x, t1, 0.012), `stone${tones[(r() * tones.length) | 0]}`);
        b.quad(at(x, t0, -0.02), at(x1 - 0.015, t0, -0.02), at(x1 - 0.015, t0, up), at(x, t0, up), 'stone#44464c');
        x = x1;
      }
    }
    b.quad(at(hw, 0, -0.06), at(-hw, 0, -0.06), at(-hw, 1, -0.06), at(hw, 1, -0.06), 'wood#4a3426');
  }
  if (wall) {
    b.tri(V(w / 2, y, z + d / 2), V(w / 2, y, z - d / 2), V(w / 2, yt, z), wall);
    b.tri(V(-w / 2, y, z - d / 2), V(-w / 2, y, z + d / 2), V(-w / 2, yt, z), wall);
  }
  for (let x = -hw; x < hw - 0.1; x += 0.62) b.beam(V(x, yt + 0.07, z), V(x + 0.6, yt + 0.07 + r() * 0.05, z), 0.17, `stone${tones[(r() * tones.length) | 0]}`);
}
// a plinth or yard wall faced with single stones, not one smooth block
function stoneFace(b, x0, x1, y0, y1, z, r, tones = ['#8c8478', '#7a7268', '#9a9284', '#6e6860']) {
  b.quad(V(x0, y0, z - 0.03), V(x1, y0, z - 0.03), V(x1, y1, z - 0.03), V(x0, y1, z - 0.03), 'rubble#5e5850');
  const n = Math.max(1, Math.round((y1 - y0) / 0.3)), h = (y1 - y0) / n;
  for (let i = 0; i < n; i++) {
    let x = x0 - r() * 0.3;
    while (x < x1) {
      const a = Math.max(x0, x), c = Math.min(x1, x + 0.35 + r() * 0.5), out = 0.03 + r() * 0.07;
      if (c - a > 0.1) b.box(a + 0.015, y0 + i * h + 0.02, z - 0.03, c - 0.015, y0 + (i + 1) * h - 0.02, z + out, `stone${tones[(r() * tones.length) | 0]}`);
      x = c;
    }
  }
}

function gurungHouse(b, v, r) {
  const W = [8.6, 7.4, 9.4][v], D = 5.6, upper = ['plaster#f0e8d8', 'plaster#f4efe4', 'stone#a8988a'][v];
  const lower = ['plaster#b4562c', 'plaster#a84c28', 'stone#8a7c6e'][v], wood = ['wood#2a4a8a', 'wood#5a3018', 'wood#1f5a5a'][v];
  const yard = D / 2 + 1.5, side0 = v === 1 ? 1 : -1;
  // flagstone terrace on a dry-stone face, with steps down to the lane
  b.box(-W / 2 - 0.3, -1.4, -D / 2 - 0.3, W / 2 + 0.3, 0.3, yard - 0.06, 'stone#7c746a');
  stoneFace(b, -W / 2 - 0.3, -0.75, -0.6, 0.3, yard, r);
  stoneFace(b, 0.75, W / 2 + 0.3, -0.6, 0.3, yard, r);
  for (let i = 0; i < 3; i++) b.box(-0.75, -0.6, yard + i * 0.3 - 0.06, 0.75, 0.1 - i * 0.2, yard + (i + 1) * 0.3 - 0.06, i % 2 ? 'stone#968e82' : 'stone#8a8276');
  for (let x = -W / 2 - 0.3; x < W / 2 + 0.25; x += 0.66) for (let z = D / 2 + 0.05; z < yard - 0.2; z += 0.5) b.box(x + 0.02, 0.3, z + 0.02, Math.min(W / 2 + 0.3, x + 0.64), 0.33 + r() * 0.02, z + 0.48, `stone${['#948c80', '#a49c8e', '#847c72'][(r() * 3) | 0]}`);
  b.box(-W / 2, 0.35, -D / 2, W / 2, 1.5, D / 2, lower, { top: false });
  b.box(-W / 2, 1.5, -D / 2, W / 2, 5.0, D / 2, upper, { top: false });
  // stone quoins up the corners
  for (const x of [-W / 2, W / 2]) for (let y = 0.35; y < 4.8; y += 0.34) { const l = Math.round(y / 0.34) % 2 ? 0.34 : 0.2; b.box(x - (x > 0 ? l : 0.02), y, D / 2 - 0.02, x + (x > 0 ? 0.02 : l), y + 0.3, D / 2 + 0.035, `stone${r() < 0.5 ? '#9a8e80' : '#85796c'}`); }
  b.opening(-0.55, 0.37, 0.55, 2.35, D / 2 + 0.01, 'door#4a2814', { wall: lower, frame: wood, depth: 0.14, sill: false });
  b.box(-0.8, 2.35, D / 2, 0.8, 2.52, D / 2 + 0.1, wood);
  for (const x of [-W / 2 + 0.7, W / 2 - 1.7]) { b.opening(x, 1.2, x + 1.0, 2.25, D / 2 + 0.01, 'window', { wall: upper, frame: wood, depth: 0.12 }); b.box(x - 0.16, 2.25, D / 2, x + 1.16, 2.37, D / 2 + 0.09, wood); }
  for (let x = -W / 2 + 0.5; x < W / 2 - 1; x += 1.55) b.opening(x, 3.35, x + 0.95, 4.5, D / 2 + 0.01, `shutters${['#2a5a9a', '#6a3a1c', '#1f6a5a'][v]}`, { wall: upper, frame: wood, depth: 0.1 });
  // timber gallery with carved brackets
  b.box(-W / 2, 2.78, D / 2, W / 2, 2.92, D / 2 + 0.85, wood, { bottom: true });
  b.railing(V(-W / 2, 2.92, D / 2 + 0.8), V(W / 2, 2.92, D / 2 + 0.8), 0.8, wood, { gap: 0.2 });
  for (let x = -W / 2 + 0.1; x <= W / 2; x += (W - 0.2) / 4) { b.beam(V(x, 0.35, D / 2 + 0.8), V(x, 4.95, D / 2 + 0.8), 0.13, wood); for (const s of [-1, 1]) b.beam(V(x + s * 0.32, 2.78, D / 2 + 0.8), V(x, 2.42, D / 2 + 0.8), 0.07, wood); }
  slateRoof(b, 5.0, 0.25, W + 0.3, D + 1.5, 1.9, r, { wall: upper });
  // the end walls have their own carved windows and a stack of firewood
  for (const side of [-1, 1]) {
    b.at(side * (W / 2 + 0.012), 0, 0, side * HALF_PI, () => { for (const x of [-2.0, 0.9]) { b.opening(x, 3.35, x + 1.0, 4.5, 0, `shutters${['#2a5a9a', '#6a3a1c', '#1f6a5a'][v]}`, { wall: upper, frame: wood, depth: 0.04 }); b.opening(x, 1.75, x + 1.0, 2.6, 0, 'window', { wall: upper, frame: wood, depth: 0.04 }); } });
    if (side === side0) continue;
    for (let i = 0; i < 22; i++) b.at(side * (W / 2 + 0.3), 0.5 + Math.floor(i / 11) * 0.24, -1.8 + (i % 11) * 0.3 + r() * 0.05, 0, () => tube(b, [V(-0.28, 0, 0), V(0.28, 0, 0)], [0.1, 0.09], `bark${i % 3 ? '#8a6a48' : '#a8845c'}`, { seg: 6 }));
  }
  // a low stone byre under its own slate against one end
  b.at(side0 * (W / 2 + 1.25), 0, -0.6, 0, () => {
    b.box(-1.25, -1, -1.7, 1.25, 2.1, 1.5, 'stone#8a7e70', { top: false });
    b.opening(-0.45, 0.1, 0.45, 1.75, 1.51, 'door#3a2414', { wall: 'stone#8a7e70', frame: wood, depth: 0.14, sill: false });
    slateRoof(b, 2.1, -0.1, 2.5, 3.2, 0.8, r, { over: 0.4, wall: 'stone#8a7e70' });
  });
  // maize cobs drying under the gallery, marigold garlands for Tihar, pots and a doko by the door
  for (let i = 0; i < 26; i++) ball(b, -W / 2 + 0.3 + i * 0.11, 2.55 - (i % 3) * 0.14, D / 2 + 0.3, 0.05, 0.13, 0.05, `paint${i % 4 ? '#e8b020' : '#c8761c'}`, { seg: 5, rings: 3 });
  for (let i = 0; i <= 20; i++) ball(b, -1.0 + i * 0.1, 2.62 - Math.sin((i / 20) * Math.PI) * 0.22, D / 2 + 0.1, 0.06, 0.06, 0.06, `leaf${i % 5 ? '#f08a0a' : '#f8d018'}`, { seg: 5, rings: 3 });
  pot(b, W / 4, 0.33, D / 2 + 0.5, 1.2, '#9a5a30'); pot(b, W / 4 + 0.55, 0.33, D / 2 + 0.75, 0.9, '#b0703a');
  turned(b, -W / 4, 0.33, D / 2 + 0.55, [[0.13, 0], [0.24, 0.3], [0.34, 0.68], [0.36, 0.72]], 'thatch#a57e48', { seg: 10 });
}

// lakeside lane shops of Pokhara: trekking gear, momo, woollens
function lakeShop(b, v, sign, r) {
  const tone = ['#e8d8b8', '#a8583c', '#c8d8d0', '#e8c890'][v], wall = v === 1 ? `brick${tone}` : `plaster${tone}`, W = 7.6;
  b.box(-4, -1.2, -3, 4, 0.2, 3.2, 'stone#8a8074');
  b.box(-W / 2, 0.2, -3, W / 2, 6.3, 2.4, wall, { top: false });
  b.quad(V(-W / 2, 0.2, 2.42), V(W / 2, 0.2, 2.42), V(W / 2, 2.9, 2.42), V(-W / 2, 2.9, 2.42), 'shop');
  for (const side of [-1, 1]) b.at(side * (W / 2 + 0.012), 0, -0.3, side * HALF_PI, () => { for (const y of [1.0, 4.1]) for (const x of [-1.9, 0.6]) b.opening(x, y, x + 1.2, y + 1.3, 0, 'window', { wall, frame: 'wood#5a3a22', depth: 0.02 }); });
  for (let i = 0; i <= 3; i++) b.box(-W / 2 + i * W / 3 - 0.1, 0.2, 2.35, -W / 2 + i * W / 3 + 0.1, 3.0, 2.56, wall);
  b.sign(sign, 0, 3.3, 2.5, { width: 4.4 });
  for (let i = 0; i < 3; i++) b.opening(-W / 2 + 0.55 + i * 2.5, 4.1, -W / 2 + 2.05 + i * 2.5, 5.5, 2.42, v === 1 ? 'lattice#3a1e10' : 'window', { wall, frame: v === 1 ? 'wood#3a1e10' : 'wood#6a4a2c' });
  b.box(-W / 2 - 0.1, 3.75, 2.4, W / 2 + 0.1, 3.9, 2.9, 'wood#5a3a22', { bottom: true });
  awning(b, -W / 2, W / 2, 3.0, 2.45, 1.2, `fabric${['#2a6a9a', '#c8501c', '#2a7a4a', '#a82a2a'][v]}`, { poles: false, drop: 0.45 });
  if (v % 2) { b.gable(0, 6.3, -0.3, W, 5.4, 1.5, 'metal#8a3a32', { over: 0.45, wall }); }
  else { b.box(-W / 2 - 0.1, 6.3, -3.1, W / 2 + 0.1, 6.5, 2.5, 'concrete#c8bca8'); b.railing(V(-W / 2, 6.5, 2.4), V(W / 2, 6.5, 2.4), 0.85, 'metal#4a5a6a', { gap: 0.3 }); turned(b, 1.8, 6.5, -1.6, [[0.6, 0], [0.6, 1.2], [0.01, 1.45]], 'paint#1a1a1e', { seg: 10 }); flagLine(b, V(-W / 2, 8.3, 2.3), V(W / 2, 7.7, -2.5), { n: 22, sag: 0.5, colors: FLAGS, size: 0.32 }); b.beam(V(-W / 2, 6.5, 2.3), V(-W / 2, 8.35, 2.3), 0.05, 'metal#888888'); }
  // wares on the step: bags, rolled mats, pashminas
  if (v % 2 === 0) {
    b.beam(V(-3.5, 1.86, 2.86), V(-0.4, 1.86, 2.86), 0.035, 'metal#6a6a70');
    for (let i = 0; i < 6; i++) rucksack(b, -3.2 + i * 0.52, 1.36 - (i % 2) * 0.1, 2.9, pick(r, ['#9a2e28', '#24506e', '#2f5e42', '#b07a22', '#34343c']));
    for (let i = 0; i < 6; i++) pad(b, -3.2 + i * 0.52, 0.42, 2.95, 0.22, 0.13, 0.14, `fabric${pick(r, ['#7a2a2a', '#2a4a5a', '#5a5a3a', '#8a6a30'])}`);
  }
  else { b.beam(V(-3.5, 2.52, 2.8), V(-0.1, 2.52, 2.8), 0.035, 'wood#6a4a2c'); for (let i = 0; i < 9; i++) drape(b, -3.4 + i * 0.36, 1.1 + (i % 3) * 0.14, 2.52, 2.82, 0.32, pick(r, ['#d8c8a8', '#8a2a4a', '#1f6a6a', '#b06a22', '#4a4a7a']), i); }
}

// chautari: the stone resting platform built round a pipal for walkers and their loads
function chautari(b) {
  b.box(-3.2, -1, -2.2, 3.2, 0.55, 2.2, 'stone#8a8074').box(-3.3, 0.55, -2.3, 3.3, 0.68, 2.3, 'stone#a49a8c');
  b.box(-2.0, 0.68, -1.4, 2.0, 1.15, 0.9, 'stone#8a8074').box(-2.1, 1.15, -1.5, 2.1, 1.26, 1.0, 'stone#a49a8c');
  const r = rng(12);
  tube(b, [V(0, 0.8, -0.3), V(0.2, 2.6, -0.4), V(-0.1, 4.2, -0.3)], [0.85, 0.55, 0.42], 'bark#7a7060', { seg: 11 });
  for (const [x, y, z] of [[-3, 6.2, -0.4], [2.8, 6.6, -1], [0, 7.8, 0.3], [-1.4, 6.8, 1.4], [1.8, 5.6, 1.2], [-0.3, 6.4, -2.2]]) {
    tube(b, [V(0, 3.8, -0.3), V(x * 0.55, y * 0.82, z * 0.55), V(x, y, z)], [0.3, 0.14, 0.05], 'bark#7a7060', { seg: 6 });
    ball(b, x, y + 0.2, z, 1.35, 0.8, 1.35, 'leaf#3a5c20', { seg: 9, rings: 5 });
    tuftCloud(b, r, V(x, y + 0.2, z), 2.4, 1.5, 2.4, 320, 0.46, ['leaf#3f6e24', 'leaf#55862c', 'leaf#6a9a30'], 0.5);
  }
  turned(b, 1.0, 0.68, 1.75, [[0.14, 0], [0.22, 0.28], [0.32, 0.72], [0.34, 0.78]], 'thatch#a57e48', { seg: 12 });
}

// linge ping: the tall Dashain swing of four lashed bamboo poles
function lingePing(b) {
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    b.beam(V(x * 3.1, -0.4, z * 2.2), V(x * 1.9, 5.0, z * 0.85), 0.15, 'leaf#b0a050');
    b.beam(V(x * 1.9, 5.0, z * 0.85), V(x * 0.55, 8.9, -z * 0.35), 0.11, 'leaf#a89a48');
  }
  b.beam(V(-1.5, 8.2, 0), V(1.5, 8.2, 0), 0.14, 'wood#8a6a40');
  for (const x of [-0.45, 0.45]) b.beam(V(x, 8.2, 0), V(x, 1.9, 2.1), 0.045, 'thatch#c8a868');
  b.box(-0.5, 1.85, 1.95, 0.5, 1.93, 2.25, 'wood#8a5a32', { bottom: true });
  person(b, { x: 0, y: 1.45, z: 2.1, pose: 'sit', outfit: 'sari', top: '#c2242a', bottom: '#d8701a', head: 'hair', bun: true, skin: SKIN.nepal[0], seed: 17 });
  for (let i = 0; i < 16; i++) ball(b, -1.5 + i * 0.2, 8.2 - Math.sin((i / 15) * Math.PI) * 0.35, 0.12, 0.09, 0.09, 0.09, `leaf${i % 2 ? '#f08a0a' : '#f8c818'}`, { seg: 5, rings: 3 });
  folk(b, [{ x: -3.6, z: 2.4, ry: 1.4, outfit: 'shirt', top: '#1f8a6a', bottom: '#2a2a34', head: 'hair', h: 1.25, skin: SKIN.nepal[1], seed: 18 }, { x: 3.4, z: 2.8, ry: -1.2, outfit: 'sari', top: '#a81e2a', bottom: '#a81e2a', head: 'scarf', headColor: '#2a6a4a', skin: SKIN.nepal[2], seed: 19 }, { x: 4.2, z: 2.0, ry: -1.6, outfit: 'kurta', top: '#d8d0c0', bottom: '#d8d0c0', head: 'topi', skin: SKIN.nepal[0], seed: 20 }]);
}

// conical rice-straw stack round its pole
function straw(b, r, x, z, s = 1) {
  b.beam(V(x, 0, z), V(x, 3.6 * s, z), 0.09, 'wood#7a5c38');
  turned(b, x, 0.15, z, [[0.75 * s, 0], [1.25 * s, 0.7 * s], [1.05 * s, 1.6 * s], [0.6 * s, 2.5 * s], [0.1, 3.1 * s]], 'thatch', { seg: 16, color: (i, j) => col(['#c8a448', '#d8b858', '#b89438'][(i + j) % 3]) });
  for (let i = 0; i < 90; i++) {
    const a = r() * TAU, t = r(), rr = lerp(1.25, 0.2, t) * s, y = (0.4 + t * 2.6) * s;
    const p = V(x + Math.sin(a) * rr, y, z + Math.cos(a) * rr);
    b.blade(p, p.clone().add(V(0.05, 0, 0.05)), p.clone().add(V(Math.sin(a) * 0.22, -0.3, Math.cos(a) * 0.22)), 'thatch#d8b858');
  }
}

// long suspension footbridge of steel cable, hung with prayer flags; runs along x
function swingBridge(b) {
  const L = 62, N = 46, sag = (u) => -2.2 * 4 * u * (1 - u);
  for (const s of [-1, 1]) {
    for (let i = 0; i < N; i++) {
      const u = i / N, v = (i + 1) / N, x = -L / 2 + L * u, y = -L / 2 + L * v;
      b.beam(V(x, sag(u), s * 0.7), V(y, sag(v), s * 0.7), 0.09, 'metal#8a9096');
      b.beam(V(x, sag(u) + 1.15, s * 0.78), V(y, sag(v) + 1.15, s * 0.78), 0.06, 'metal#9aa0a6');
      b.beam(V(x, sag(u), s * 0.7), V(x, sag(u) + 1.15, s * 0.78), 0.035, 'metal#8a9096');
      b.beam(V(x, sag(u), s * 0.7), V(y, sag(v) + 1.15, s * 0.78), 0.016, 'metal#8a9096');
    }
    for (const e of [-1, 1]) b.beam(V(e * L / 2, 0, s * 0.75), V(e * (L / 2 + 6), -2.4, s * 0.75), 0.08, 'metal#7a8086');
  }
  for (let i = 0; i < N; i++) { const u = i / N, v = (i + 0.86) / N; b.quad(V(-L / 2 + L * u, sag(u) - 0.02, 0.7), V(-L / 2 + L * v, sag(v) - 0.02, 0.7), V(-L / 2 + L * v, sag(v) - 0.02, -0.7), V(-L / 2 + L * u, sag(u) - 0.02, -0.7), 'metal#a8a49a', { double: true }); }
  for (const e of [-1, 1]) {
    for (const s of [-1, 1]) b.box(e * L / 2 - 0.25, -1.5, s * 0.95 - 0.25, e * L / 2 + 0.25, 2.9, s * 0.95 + 0.25, 'concrete#b8b0a0');
    b.box(e * L / 2 - 0.3, 2.6, -1.2, e * L / 2 + 0.3, 2.95, 1.2, 'concrete#b8b0a0');
    b.box(e * (L / 2 + 1) - 1.6, -9, -2, e * (L / 2 + 1) + 1.6, -0.1, 2, 'stone#7c746a');
  }
  flagLine(b, V(-L / 2, 2.9, 0.8), V(0, -0.9, 0.95), { n: 66, sag: 0.6, colors: FLAGS, size: 0.32 });
  flagLine(b, V(0, -0.9, 0.95), V(L / 2, 2.9, 0.8), { n: 66, sag: 0.6, colors: FLAGS, size: 0.32 });
  folk(b, [{ x: -8, y: sag(0.37), ry: HALF_PI, pose: 'walk', outfit: 'shirt', top: '#8a3a2a', bottom: '#2a2a34', head: 'topi', load: 'doko', skin: SKIN.nepal[0], seed: 22 },
    { x: 6, y: sag(0.6), ry: -HALF_PI, pose: 'walk', outfit: 'salwar', top: '#1f6a8a', bottom: '#c2242a', head: 'scarf', headColor: '#c2242a', load: 'doko', skin: SKIN.nepal[1], seed: 23 }]);
}

// whitewashed chorten with its saffron bands and gilded spire
function chorten(b, x = 0, z = 0, s = 1) {
  b.box(x - 1.7 * s, -0.5, z - 1.7 * s, x + 1.7 * s, 0.5 * s, z + 1.7 * s, 'plaster#eeeae0');
  b.box(x - 1.35 * s, 0.5 * s, z - 1.35 * s, x + 1.35 * s, 1.15 * s, z + 1.35 * s, 'plaster#f4f0e6').box(x - 1.38 * s, 1.02 * s, z - 1.38 * s, x + 1.38 * s, 1.12 * s, z + 1.38 * s, 'paint#c8642a');
  turned(b, x, 1.15 * s, z, [[1.0 * s, 0], [1.15 * s, 0.45 * s], [1.05 * s, 1.05 * s], [0.62 * s, 1.45 * s], [0.3 * s, 1.55 * s]], 'plaster#f6f2e8', { seg: 18 });
  b.box(x - 0.42 * s, 2.68 * s, z - 0.42 * s, x + 0.42 * s, 3.2 * s, z + 0.42 * s, 'paint#e8c040');
  for (let i = 0; i < 9; i++) turned(b, x, (3.2 + i * 0.15) * s, z, [[(0.4 - i * 0.032) * s, 0], [(0.4 - i * 0.032) * s, 0.09 * s], [0.08 * s, 0.14 * s]], 'metal#d8a830', { seg: 12 });
  turned(b, x, 4.55 * s, z, [[0.25 * s, 0], [0.3 * s, 0.07 * s], [0.06 * s, 0.14 * s], [0.14 * s, 0.34 * s], [0.005, 0.6 * s]], 'metal#e8b838', { seg: 10 });
}

// mani wall: carved prayer stones and a row of prayer wheels under a little slate roof
function maniWall(b) {
  b.box(-7, -0.8, -0.55, 7, 1.0, 0.35, 'stone#8a8278');
  const r = rng(26);
  for (let i = 0; i < 46; i++) { const x = -6.7 + i * 0.29; b.box(x, 1.0, -0.4, x + 0.25, 1.22 + r() * 0.2, -0.22, `stone${pick(r, ['#9a948a', '#b0a89a', '#7c766e'])}`); if (i % 3 === 0) for (let k = 0; k < 4; k++) b.box(x + 0.04 + k * 0.05, 1.06, -0.21, x + 0.07 + k * 0.05, 1.18, -0.2, `paint${FLAGS[(i + k) % 5]}`); }
  for (const x of [-6.8, -2.3, 2.3, 6.8]) b.beam(V(x, 0, 0.75), V(x, 2.3, 0.75), 0.14, 'wood#8a2a1c');
  b.quad(V(-7.2, 2.2, 1.15), V(7.2, 2.2, 1.15), V(7.2, 2.75, 0), V(-7.2, 2.75, 0), 'stone#5c5e66', { double: true }).quad(V(-7.2, 2.75, 0), V(7.2, 2.75, 0), V(7.2, 2.25, -0.9), V(-7.2, 2.25, -0.9), 'stone#5c5e66', { double: true });
  b.box(-7, 1.95, 0.68, 7, 2.1, 0.82, 'wood#8a2a1c');
  for (let i = 0; i < 17; i++) {
    const x = -6.3 + i * 0.79;
    turned(b, x, 1.15, 0.75, [[0.05, 0], [0.23, 0.05], [0.23, 0.55], [0.05, 0.62]], 'metal', { seg: 12, color: (u, j) => col(j === 1 || j === 2 ? (u % 2 ? '#d8a030' : '#a83a20') : '#e8c060') });
    b.beam(V(x, 0.95, 0.75), V(x, 1.95, 0.75), 0.03, 'metal#555555');
  }
}

function gompa(b) {
  b.box(-7, -1.5, -5, 7, 0.6, 4.4, 'stone#8a8074');
  b.box(-6, 0.6, -5, 6, 6.2, 3, 'plaster#f2ece0', { top: false });
  b.box(-6.1, 5.0, -5.1, 6.1, 6.2, 3.1, 'paint#7a2420');
  for (let x = -5.6; x <= 5.6; x += 0.56) b.cyl(x, 5.45, 3.14, 0.14, 0.14, 0.04, 'paint#e8c040', { seg: 8 });
  b.box(-6.3, 6.2, -5.3, 6.3, 6.45, 3.3, 'wood#5a2e18');
  b.box(-6.4, 6.45, -5.4, 6.4, 6.6, 3.4, 'stone#6a6a70');
  b.opening(-1.1, 0.62, 1.1, 3.6, 3.01, 'door#8a2a1c', { wall: 'plaster#f2ece0', frame: 'paint#e8a820', depth: 0.25, sill: false });
  for (const x of [-4.8, -3.0, 1.9, 3.7]) { b.opening(x, 2.2, x + 1.1, 3.8, 3.01, 'window', { wall: 'plaster#f2ece0', frame: 'paint#2a1c14' }); b.box(x - 0.2, 3.8, 3.0, x + 1.3, 3.98, 3.3, 'paint#e8c040'); }
  for (const x of [-2.2, -1.5, 1.5, 2.2]) turned(b, x, 0.6, 3.5, [[0.17, 0], [0.14, 2.9], [0.25, 3.2]], 'paint#a82a1c', { seg: 10 });
  b.box(-2.6, 3.75, 3.0, 2.6, 4.2, 3.9, 'paint#8a2420').box(-2.8, 4.2, 2.95, 2.8, 4.34, 4.05, 'paint#e8a820');
  b.hip(0, 6.6, -1, 5, 4, 1.5, 'metal#d8a830', { over: 0.8, lift: 0.25, sag: 0.12 });
  turned(b, 0, 8.05, -1, [[0.3, 0], [0.45, 0.25], [0.1, 0.45], [0.22, 0.7], [0.005, 1.2]], 'metal#e8b838', { seg: 10 });
  // wheel of the law between two deer
  for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU, c = ((i + 1) / 16) * TAU; b.beam(V(Math.sin(a) * 0.45, 7.15 + Math.cos(a) * 0.45, 3.2), V(Math.sin(c) * 0.45, 7.15 + Math.cos(c) * 0.45, 3.2), 0.08, 'metal#e8b838'); if (i % 2) b.beam(V(0, 7.15, 3.2), V(Math.sin(a) * 0.45, 7.15 + Math.cos(a) * 0.45, 3.2), 0.035, 'metal#e8b838'); }
  for (const s of [-1, 1]) { ball(b, s * 0.95, 6.85, 3.2, 0.24, 0.17, 0.16, 'metal#d8a830', { seg: 8, rings: 5 }); tube(b, [V(s * 0.78, 6.9, 3.2), V(s * 0.66, 7.2, 3.2)], [0.08, 0.06], 'metal#d8a830', { seg: 6 }); ball(b, s * 0.63, 7.26, 3.2, 0.09, 0.08, 0.08, 'metal#d8a830', { seg: 6, rings: 4 }); }
  // tall dar cho poles with their long printed flags
  for (const x of [-8.2, 8.2]) { b.beam(V(x, -0.5, 4), V(x, 9.5, 4), 0.14, 'wood#6a4a2c'); for (let i = 0; i < 14; i++) b.quad(V(x, 9.2 - i * 0.5, 4), V(x + 0.55, 9.15 - i * 0.5, 4.06), V(x + 0.55, 8.75 - i * 0.5, 4.06), V(x, 8.72 - i * 0.5, 4), `fabric${FLAGS[i % 5]}`, { double: true }); }
}

function nepalSigns(kit) {
  const s = boards(kit);
  return {
    shops: [s('ट्रेकिङ सामान', 'TREKKING GEAR', '#1c4a7a'), s('मःमः घर', 'MOMO & THUKPA', '#8a2418'), s('पश्मिना', 'WOOL & PASHMINA', '#4a2a5a'), s('चिया पसल', 'MILK TEA', '#2a5a2a')],
    momo: s('मःमः', 'MOMO', '#8a2418', '#ffe9a8', 2.2), tea: s('चिया घर', 'ANNAPURNA TEA HOUSE', '#1c5a4a', '#fff2cc', 3.4), boat: s('डुङ्गा सेवा', 'BOAT HIRE', '#10513a', '#ffffff'),
    school: s('जन विकास माध्यमिक विद्यालय', 'JANA BIKAS SCHOOL', '#1a4a8a', '#ffffff', 4.6),
  };
}

async function nepalInit(assets, kit) {
  await herd(kit, ['horse', { mule: true }], ['buffalo', RIVER], ['goat', { desert: true }], ['yak'], ['dog'], ['dog', { lie: true }]);
  const { parts, make, small, lod } = partsFor(kit, 'np');
  const sg = nepalSigns(kit);
  for (let v = 0; v < 3; v++) make(`house${v}`, (b) => gurungHouse(b, v, rng(40 + v)));
  for (let v = 0; v < 4; v++) make(`shop${v}`, (b) => lakeShop(b, v, sg.shops[v], rng(50 + v)));
  lod('banana', (b) => banana(b, rng(31)), (b) => banana(b, rng(31), 1));
  small('rice', (b) => riceTuft(b, rng(32), { stem: 'leaf#a07c24', heads: ['leaf#d89c1c', 'leaf#c48a14', 'leaf#e0ac30'], h: 0.62, n: 18 }));
  small('marigold', (b) => flowerTuft(b, rng(33), { heads: ['leaf#f28a0a', 'leaf#f8b018'], h: 0.5, n: 14, size: 0.1 }));
  await kit.breathe();
  make('boat0', (b) => doonga(b, { hull: '#1f6ab0', stripe: '#e8c030', seed: 3 }));
  make('boat1', (b) => doonga(b, { hull: '#c22a2a', stripe: '#f2f0e8', people: 3, seed: 5 }));
  make('boat2', (b) => doonga(b, { hull: '#e8b018', stripe: '#1f6a4a', people: 1, seed: 7 }));
  make('moored', (b) => { const tones = [['#1f6ab0', '#e8c030'], ['#c22a2a', '#f2f0e8'], ['#e8b018', '#1f6a4a'], ['#2a8a5a', '#e8c030'], ['#1f6ab0', '#f2f0e8']]; tones.forEach(([h, s], i) => b.at(-4 + i * 2, 0, (i % 2) * 0.4, HALF_PI + 0.06 * (i - 2), () => doonga(b, { hull: h, stripe: s, people: 0 }))); });
  make('wall', (b) => {
    const r = rng(95);
    for (let k = 0; k < 4; k++) for (let x = -3; x < 2.9; ) {
      const w = Math.min(0.24 + r() * 0.42, 3 - x), h = 0.17 + r() * 0.04, y = k * 0.19;
      b.box(x + 0.012, y, -0.22 + r() * 0.06, x + w - 0.012, y + h, 0.2 + r() * 0.06, `stone${pick(r, ['#8c857a', '#9c968a', '#77716a', '#a8a092', '#6c6a62'])}`);
      x += w;
    }
    for (let i = 0; i < 26; i++) ball(b, -3 + r() * 6, 0.77 + r() * 0.04, (r() - 0.5) * 0.3, 0.12 + r() * 0.1, 0.06, 0.11, `leaf${pick(r, ['#4a6a2a', '#5a7a30', '#6a6a58'])}`, { seg: 5, rings: 3 });
  });
  await kit.breathe();
  make('barahi', barahi);
  make('bridge', swingBridge);
  make('gompa', gompa);
  make('mani', maniWall);
  make('chortens', (b) => { chorten(b, 0, 0, 1.15); chorten(b, -4.6, -1.2, 0.72); chorten(b, 4.4, -0.8, 0.8); flagLine(b, V(0, 6, 0), V(-9, 0.4, 2.5), { n: 40, sag: 0.5, colors: FLAGS, size: 0.36 }); flagLine(b, V(0, 6, 0), V(9, 0.4, 2), { n: 40, sag: 0.5, colors: FLAGS, size: 0.36 }); flagLine(b, V(0, 6, 0), V(3, 0.4, -7), { n: 34, sag: 0.4, colors: FLAGS, size: 0.36 }); });
  await kit.breathe();
  make('chautari', chautari);
  make('ping', lingePing);
  make('straws', (b) => { const r = rng(21); straw(b, r, -2.5, 0, 1.05); straw(b, r, 1.2, -1.6, 0.9); straw(b, r, 3.8, 0.8, 0.75); });
  make('harvest', (b) => {
    // threshing: sheaves swung down on a stone
    b.box(1.4, -0.2, 1.3, 2.4, 0.45, 2.2, 'stone#8a8478');
    for (let k = 0; k < 40; k++) b.blade(V(1.25, 1.2, 1.9), V(1.28, 1.2, 1.9), V(1.9 + Math.cos(k) * 0.25, 0.7 + Math.sin(k * 2) * 0.2, 1.8 + Math.sin(k) * 0.3), 'thatch#d8b848');
    for (let i = 0; i < 30; i++) { const a = i * 2.4; ball(b, 2.4 + Math.cos(a) * 0.8 * (i / 30), 0.08, 2.6 + Math.sin(a) * 0.6 * (i / 30), 0.14, 0.07, 0.14, 'thatch#e8c040', { seg: 5, rings: 3 }); }
    for (let i = 0; i < 10; i++) { const x = -4.4 + i * 0.5; for (let k = 0; k < 12; k++) b.blade(V(x, 0.1, -3), V(x + 0.03, 0.1, -3), V(x + Math.cos(k) * 0.16, 0.62, -2.6 + Math.sin(k) * 0.16), 'thatch#c8a838'); }
  });
  make('porters', (b) => {
    // the porters' resting wall: loaded dokos set down with their head straps, sticks leaning by
    const r = rng(42);
    stoneFace(b, -3.2, 3.2, -0.2, 0.85, 0.2, r);
    b.box(-3.25, -0.3, -0.55, 3.25, 0.86, 0.18, 'stone#80786c');
    for (let x = -3.2; x < 3.1; x += 0.6) b.box(x, 0.86, -0.6, x + 0.56, 0.97, 0.3, `stone${r() < 0.5 ? '#9a9488' : '#8c867a'}`);
    [[-2.2, 0.55, 0], [-0.4, 0.62, 1], [1.7, 0.5, 2]].forEach(([x, z, load]) => {
      turned(b, x, 0, z, [[0.14, 0], [0.24, 0.3], [0.36, 0.76], [0.38, 0.8]], 'thatch#a57e48', { seg: 14 });
      for (let k = 0; k < 6; k++) b.beam(V(x + Math.sin(k) * 0.15, 0.02, z + Math.cos(k) * 0.15), V(x + Math.sin(k) * 0.37, 0.8, z + Math.cos(k) * 0.37), 0.02, 'wood#7a5a30');
      if (load === 1) for (let k = 0; k < 16; k++) b.beam(V(x + (r() - 0.5) * 0.36, 0.72, z + (r() - 0.5) * 0.36), V(x + (r() - 0.5) * 0.66, 1.25 + r() * 0.45, z + (r() - 0.5) * 0.66), 0.045, `bark${r() < 0.5 ? '#8a6a48' : '#6a5038'}`);
      else for (let k = 0; k < 70; k++) { const p = V(x + (r() - 0.5) * 0.5, 0.75 + r() * 0.2, z + (r() - 0.5) * 0.5); leaf(b, p, V(r() - 0.5, 0.2 + r() * 0.7, r() - 0.5).normalize().multiplyScalar(0.34), 0.12, load ? 'leaf#a89a44' : r() < 0.5 ? 'leaf#4a7a2a' : 'leaf#6a9436'); }
      b.beam(V(x - 0.34, 0.76, z + 0.1), V(x, 0.04, z + 0.55), 0.03, 'fabric#6a3a28'); b.beam(V(x, 0.04, z + 0.55), V(x + 0.34, 0.76, z + 0.1), 0.03, 'fabric#6a3a28');
    });
    for (const x of [-1.3, 0.8, 2.6]) b.beam(V(x, 0, 0.75), V(x + 0.15, 1.15, 0.36), 0.035, 'wood#6a4a2c');
  });
  make('mules', (b) => {
    for (let i = 0; i < 4; i++) {
      const x = -4.2 + i * 2.6;
      beast(b, 'mule', { x, z: (i % 2) * 0.3, ry: HALF_PI, pose: 'walk', coat: ['#4a3326', '#6a4a30', '#8a7a6a', '#2e2420'][i], seed: 45 + i, cloth: '#8a2a2a', cloth2: '#1f5a6a' });
      for (const s of [-1, 1]) ball(b, x - 0.1, 1.2, s * 0.42 + (i % 2) * 0.3, 0.34, 0.3, 0.19, 'fabric#b59a6a', { seg: 8, rings: 5 });
      for (let k = 0; k < 8; k++) b.blade(V(x + 0.95, 1.85, (i % 2) * 0.3), V(x + 1.05, 1.85, (i % 2) * 0.3), V(x + 1.0 + Math.cos(k) * 0.14, 2.25, (i % 2) * 0.3 + Math.sin(k) * 0.14), 'fabric#c8242a');
      ball(b, x + 0.78, 0.92, (i % 2) * 0.3, 0.07, 0.09, 0.07, 'metal#c8a040', { seg: 6, rings: 4 });
    }
  });
  make('buffalo', (b) => {
    beast(b, 'buffalo', { x: -0.5, ry: 1.2, seed: 50 }); beast(b, 'buffalo', { x: 2.8, z: -1.0, ry: -0.6, s: 0.72, seed: 51 });
    for (let i = 0; i < 60; i++) { const a = i * 2.4, rr = 0.8 * Math.sqrt(i / 60); b.blade(V(-2.4 + Math.cos(a) * rr, 0, Math.sin(a) * rr), V(-2.36 + Math.cos(a) * rr, 0, Math.sin(a) * rr), V(-2.4 + Math.cos(a) * rr * 1.4, 0.35 + (i % 4) * 0.07, Math.sin(a) * rr * 1.4), 'leaf#6a8a2a'); }
  });
  make('goats', (b) => {
    const r = rng(53);
    for (let i = 0; i < 7; i++) beast(b, 'goat', { x: -3.4 + i * 1.1 + r() * 0.4, z: (r() - 0.5) * 2, ry: r() * TAU, coat: pick(r, ['#3a332e', '#8a6a4a', '#e0d8c8', '#2a2420']), pose: i % 3 === 0 ? 'walk' : 'stand', seed: 54 + i });
    b.beam(V(4.4, 0.9, 0.5), V(3.9, 1.7, 0.9), 0.03, 'wood#8a6a40');
  });
  make('yaks', (b) => { beast(b, 'yak', { x: -2.4, ry: 1.1, seed: 62, cloth: '#a8242a', cloth2: '#e8a81a' }); beast(b, 'yak', { x: 1.4, z: -1.6, ry: -0.5, coat: '#4a3a30', seed: 63 }); beast(b, 'yak', { x: 3.8, z: 0.8, ry: 2.5, coat: '#1c1614', s: 0.9, seed: 64 }); });
  make('momo', (b) => {
    b.box(-1.4, 0, -0.55, 1.4, 0.9, 0.35, 'wood#5a3a5a'); b.box(-1.45, 0.9, -0.6, 1.45, 0.96, 0.4, 'metal#b9bcc0');
    for (let k = 0; k < 4; k++) turned(b, -0.6, 0.96 + k * 0.17, -0.1, [[0.34, 0], [0.34, 0.14], [0.37, 0.16]], 'metal#c4c8cc', { seg: 16 });
    turned(b, -0.6, 1.64, -0.1, [[0.37, 0], [0.2, 0.12], [0.04, 0.15], [0.05, 0.2]], 'metal#c4c8cc', { seg: 16 });
    b.cyl(0.45, 0.96, -0.1, 0.34, 0.34, 0.03, 'metal#d0d4d8', { seg: 16 });
    for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU; ball(b, 0.45 + Math.cos(a) * 0.22, 1.04, -0.1 + Math.sin(a) * 0.22, 0.07, 0.065, 0.07, 'paint#e8dcc0', { seg: 7, rings: 4 }); }
    for (const x of [-1.55, 1.55]) b.beam(V(x, 0, -1.0), V(x, 2.5, -1.0), 0.07, 'wood#5a3a22');
    awning(b, -1.8, 1.8, 2.55, -1.05, 1.8, 'fabric#1f5a8a', { drop: 0.34 });
    b.sign(sg.momo, 0, 2.9, -0.95, { width: 2.2 });
  });
  make('school', (b) => {
    // the gate of the village school, its wall painted blue and white
    for (const x of [-1.9, 1.9]) { b.box(x - 0.3, -0.3, -0.3, x + 0.3, 2.9, 0.3, 'brick#b0603c'); b.box(x - 0.38, 2.9, -0.38, x + 0.38, 3.08, 0.38, 'concrete#d8d0c0'); }
    for (let x = -1.55; x <= 1.56; x += 0.155) b.beam(V(x, 0.12, 0.02), V(x, 1.9 + 0.25 * Math.cos(x), 0.02), 0.035, 'metal#1f5a9a');
    for (const y of [0.3, 1.6]) b.beam(V(-1.6, y, 0.02), V(1.6, y, 0.02), 0.06, 'metal#1f5a9a');
    b.sign(sg.school, 0, 3.25, 0.05, { width: 4.6 });
    for (const side of [-1, 1]) { b.box(side * 2.2 - (side < 0 ? 3.6 : 0), -0.4, -0.18, side * 2.2 + (side > 0 ? 3.6 : 0), 0.65, 0.18, 'plaster#2a6aa8'); b.box(side * 2.2 - (side < 0 ? 3.6 : 0), 0.65, -0.2, side * 2.2 + (side > 0 ? 3.6 : 0), 1.45, 0.2, 'plaster#eee8dc'); }
  });
  make('tikadog', (b) => {
    // Kukur Tihar: the day the dogs are thanked with a garland and a red tika
    beast(b, 'dog', { x: 0, ry: 0.5, seed: 77 }); beast(b, 'dog', { x: 1.5, z: 0.5, ry: -0.7, coat: '#2e2620', pose: 'lie', seed: 78 });
    for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; ball(b, Math.sin(0.5) * 0.3 + Math.cos(a) * 0.13, 0.5 + Math.sin(a) * 0.09, Math.cos(0.5) * 0.3 - Math.cos(a) * 0.07, 0.04, 0.04, 0.04, 'leaf#f8a010', { seg: 5, rings: 3 }); }
    ball(b, Math.sin(0.5) * 0.52, 0.7, Math.cos(0.5) * 0.52, 0.025, 0.025, 0.025, 'paint#e8142a', { seg: 5, rings: 3 });
  });
  make('weaver', (b) => {
    // Tibetan carpet loom in the settlement by the road
    for (const x of [-1.6, 1.6]) b.beam(V(x, 0, 0), V(x, 2.3, 0), 0.13, 'wood#6a4428');
    for (const y of [0.35, 2.2]) b.beam(V(-1.7, y, 0), V(1.7, y, 0), 0.12, 'wood#6a4428');
    for (let i = 0; i <= 40; i++) b.beam(V(-1.45 + i * 0.0725, 0.35, 0), V(-1.45 + i * 0.0725, 2.2, 0), 0.012, 'fabric#e8e0c8');
    grid(b, 40, 14, (i, j) => V(-1.45 + i * 0.0725, 0.4 + j * 0.075, 0.03), 'fabric', { color: (i, j) => col((i + j) % 9 === 0 || j === 0 || j === 14 || Math.abs(i - 20) + Math.abs(j - 7) * 2 === 8 ? '#e8c060' : Math.abs(i - 20) + Math.abs(j - 7) * 2 < 8 ? '#1c3a6a' : '#8a1c24') });
    for (let i = 0; i < 6; i++) ball(b, 2.1 + (i % 2) * 0.3, 0.18 + Math.floor(i / 2) * 0.24, 0.6, 0.17, 0.13, 0.17, `fabric${FLAGS[i % 5]}`, { seg: 7, rings: 4 });
    b.quad(V(-2.4, 2.45, 1.4), V(2.4, 2.45, 1.4), V(2.4, 2.85, -0.5), V(-2.4, 2.85, -0.5), 'metal#8a7a6a', { double: true });
    for (const x of [-2.2, 2.2]) b.beam(V(x, 0, 1.3), V(x, 2.46, 1.3), 0.08, 'wood#6a4428');
  });
  make('fishers', (b) => {
    for (let i = 0; i < 3; i++) { b.at(i * 3.2 - 3, 0, (i % 2) * 0.7, 0, () => { b.box(-0.45, -0.6, -0.4, 0.45, 0.15, 0.4, 'stone#7c746a'); b.beam(V(-0.3, i === 1 ? 0.95 : 1.25, 0), V(-3.1, 2.5, 0.3), 0.03, 'wood#a98a52'); b.beam(V(-3.1, 2.5, 0.3), V(-3.6, -0.6, 0.35), 0.006, 'fabric#d8d8d8'); }); }
  });
  make('boathouse', (b) => {
    for (let i = 0; i < 4; i++) b.beam(V(-2.4 + i * 1.6, -1.2, 0.8), V(-2.4 + i * 1.6, 0.25, 0.8), 0.16, 'wood#5a4630');
    b.box(-2.8, 0.18, -0.9, 2.8, 0.3, 1.0, 'wood#8a6e48', { bottom: true });
    for (const x of [-2.4, 2.4]) b.beam(V(x, 0.3, -0.7), V(x, 2.6, -0.7), 0.09, 'wood#6a4428');
    b.sign(sg.boat, 0, 2.35, -0.65, { width: 3.4 });
    for (let i = 0; i < 6; i++) b.beam(V(-2.2 + i * 0.2, 0.3, -0.6), V(-2.0 + i * 0.22, 2.0, -0.75), 0.05, 'wood#c8a868');
    for (let i = 0; i < 10; i++) b.box(1.0 + (i % 5) * 0.28, 0.3 + Math.floor(i / 5) * 0.2, -0.6, 1.24 + (i % 5) * 0.28, 0.48 + Math.floor(i / 5) * 0.2, -0.2, `fabric${i % 2 ? '#e8641a' : '#f0901a'}`);
  });
  make('teahouse', (b) => {
    gurungHouse(b, 1, rng(89));
    b.sign(sg.tea, 0, 2.62, 4.0, { width: 4.2 });
    for (const x of [-2.6, 2.6]) { b.box(x - 0.8, 0.72, 4.6, x + 0.8, 0.8, 5.5, 'wood#8a5a32'); b.box(x - 0.08, 0, 4.95, x + 0.08, 0.72, 5.1, 'wood#5a3a22'); }
  });

  const populate = (f) => {
    for (let s = f.s0; s < f.s0 + f.length; s += 1) {
      const seg = f.segmentAt(s), id = seg.id;
      if (id === 'lakeside' && s % 9 === 4 && (s % 310) < 210) {
        const d = f.half + seg.pavement + 4.2;
        if (f.free(s, d, 3.6)) { f.put(`np_shop${((s / 9) | 0) % 4}`, s, d, { face: 'road', y: f.roadY(s) - 0.1, scale: [1.1, 0.95 + f.rnd() * 0.12, 1] }); f.reserve(s - 4.5, s + 4.5, d - 4, d + 4); }
      }
      if (id === 'village' && s % 13 === 7) for (const side of [-1, 1]) {
        const d = side * (f.half + 8 + f.rnd() * 7), at = s + f.rnd() * 5;
        if (f.rnd() < 0.7 && f.free(at, d, 6.6)) { f.put(`np_house${(f.rnd() * 3) | 0}`, at, d, { face: 'road', rot: (f.rnd() - 0.5) * 0.7, scale: [0.85 + f.rnd() * 0.25, 0.86 + f.rnd() * 0.24, 1], y: Math.max(f.roadY(at) - 0.4, f.groundY(at, d) - 0.1) }); f.reserve(at - 5.5, at + 5.5, d - 4.5, d + 5); }
      }
      // dry-stone garden walls along the lane
      if (id === 'village' && s % 6 === 3) for (const side of [-1, 1]) if (noise(s / 17, side * 4) > 0.38 && f.free(s, side * (f.half + 3.6), 0.4)) f.put('np_wall', s, side * (f.half + 3.7), { y: f.roadY(s) - 0.12, rot: f.heading(s) + HALF_PI });
      if (id === 'terraces' && s % 130 === 60) for (const [side, dist] of [[-1, 17], [1, 24]]) { const d = side * (f.half + dist); if (f.free(s, d, 5)) { f.put(`np_house${(f.rnd() * 3) | 0}`, s, d, { face: 'road', y: f.groundY(s, d + side * 1.5) }); f.reserve(s - 6, s + 6, d - 6, d + 6); } }
      // golden rice on the treads
      if (id === 'terraces' && s % 2 === 0) for (const side of [-1, 1]) for (let i = 0; i < 9; i++) {
        const d = side * (f.half + 4.4 + i * 2.1 + f.rnd());
        if (noise(s / 46, d / 19) > 0.3 && f.free(s, d, 0.5)) f.put('np_rice', s + f.rnd(), d, { y: f.groundY(s, d) - 0.05, rot: f.rnd() * 6, scale: 0.9 + f.rnd() * 0.5 });
      }
      if ((id === 'village' || id === 'lakeside') && s % 3 === 0 && f.rnd() < 0.3) { const d = (f.rnd() < 0.5 ? -1 : 1) * (f.half + 1.3 + f.rnd()); if (f.free(s, d, 0.4)) f.put('np_marigold', s, d, { y: f.roadY(s) - 0.08, scale: 0.8 }); }
      // strings of prayer flags over the high road
      if ((id === 'high' && s % 47 === 20) || (id === 'village' && s % 110 === 55)) {
        const y = f.roadY(s), a = f.pos(s, -(f.half + 4), y + 7.5), c = f.pos(s + 5, f.half + 4, y + 7);
        f.build((b) => { flagLine(b, V(0, 0, 0), c.clone().sub(a), { n: 40, sag: 0.8, colors: FLAGS, size: 0.38 }); b.beam(V(0, 0, 0), V(0, -8, 0), 0.09, 'wood#8a6a40'); b.beam(c.clone().sub(a), c.clone().sub(a).add(V(0, -8, 0)), 0.09, 'wood#8a6a40'); }, s, -(f.half + 4), { y: y + 7.5 });
      }
    }
  };

  const events = {
    boathire(f) {
      f.put('np_boathouse', f.at, -(f.half + 6.2), { y: f.level + 0.25, rot: f.heading(f.at) + HALF_PI });
      f.put('np_moored', f.at + 8, -(f.half + 10), { y: f.level - 0.05, rot: f.heading(f.at) + HALF_PI });
    },
    doongas(f) { return floaters(f, parts, [['np_boat0', 0, -(f.half + 18), HALF_PI, 0.8], ['np_boat1', 26, -(f.half + 34), -HALF_PI, -0.7], ['np_boat2', 55, -(f.half + 15), HALF_PI, 0.5], ['np_boat0', 80, -(f.half + 55), -0.6, 0], ['np_boat1', 110, -(f.half + 24), HALF_PI, 0.6]]); },
    barahi(f) {
      f.put('np_barahi', f.at + 40, -(f.half + 66), { y: f.level + 0.3, rot: HALF_PI });
      return floaters(f, parts, [['np_boat2', 8, -(f.half + 48), 0.3, 0], ['np_boat1', 70, -(f.half + 46), 2.4, 0]]);
    },
    fishers(f) { f.put('np_fishers', f.at, -(f.half + 7.8), { y: f.level + 0.2, rot: f.heading(f.at) }); },
    momo: placer('np')('momo', 2.6, 1),
    chautari: placer('np')('chautari', 5.6, 1),
    harvest: (f) => { const d = f.half + 7.5; f.put('np_harvest', f.at, d, { face: 'road', y: f.groundY(f.at, d) }); f.reserve(f.at - 6, f.at + 6, f.half + 2, f.half + 13); },
    straws: (f) => { const d = -(f.half + 7.5); f.put('np_straws', f.at, d, { face: 'road', y: f.groundY(f.at, d - 1) + 0.05 }); f.reserve(f.at - 6, f.at + 6, -(f.half + 13), -(f.half + 2)); },
    ping: (f) => { f.put('np_ping', f.at, f.half + 8, { face: 'along', y: f.groundY(f.at, f.half + 8) }); },
    buffalo: (f) => { const d = -(f.half + 6); f.put('np_buffalo', f.at, d, { face: 'road', y: f.groundY(f.at, d) }); },
    porters: placer('np')('porters', 1.4, -1),
    mules: placer('np')('mules', 1.7, 1),
    goats: placer('np')('goats', 2.6, -1),
    bridge(f) {
      f.put('np_bridge', f.at, -(f.half + 34), { y: f.roadY(f.at) + 0.2, rot: f.heading(f.at) });
      return null;
    },
    school: placer('np')('school', 1.5, 1),
    teahouse: (f) => { f.put('np_teahouse', f.at, -(f.half + 10), { face: 'road', y: f.roadY(f.at) - 0.3 }); },
    weaver: placer('np')('weaver', 3.2, 1),
    tikadog: placer('np')('tikadog', 2.4, -1),
    mani: placer('np')('mani', 2.6, 1),
    chortens: placer('np')('chortens', 8, -1),
    gompa: (f) => { const d = f.half + 17; f.put('np_gompa', f.at, d, { face: 'road', y: f.roadY(f.at) - 0.2 }); },
    yaks: (f) => { const d = -(f.half + 7); f.put('np_yaks', f.at, d, { face: 'road', y: f.groundY(f.at, d) - 0.05 }); },
  };

  return {
    parts, populate, events,
    backdrop(b) {
      // the Annapurna wall seen from Pokhara: Dhaulagiri far left, Annapurna South, the lone fishtail of
      // Machapuchare ahead, then Annapurna III/IV and Lamjung to the right
      const peaks = [[-158, 290, 30], [-133, 370, 27], [-118, 320, 20], [-98, 455, 15], [-93.5, 425, 9], [-70, 350, 24], [-55, 380, 26], [-36, 310, 28]];
      const wall = (x, z, th, t) => {
        const az = Math.atan2(z, x) / b.DEG;
        let h = 0;
        for (const [a, H, w] of peaks) {
          const u = Math.abs(((az - a + 540) % 360) - 180) / w;
          if (u < 1) h = Math.max(h, H * Math.pow(1 - u, 1.1));
        }
        // one unbroken range under the summits, its long ridges holding snow from end to end
        const base = 225 * smooth(0, 0.35, 1 - Math.abs(((az + 100 + 540) % 360) - 180) / 105);
        const rough = 0.8 + 0.34 * b.ridged(x / 190, z / 190) + 0.12 * b.ridged(x / 55, z / 55);
        return b.crest(t, x, z) * Math.max(h, base * (0.72 + 0.56 * b.ridged(x / 260 + 4, z / 260))) * rough;
      };
      b.range({ r0: 1750, r1: 2500, na: 1080, nr: 34, height: wall }, { rock: '#4c5262', rock2: '#676a76', snow: '#f4f6fc', snowLine: 205, snowAmt: 1, streak: 0.8, haze: 0.3, bump: 1.3, mist: 0.6 }, -34);
      for (const [r0, r1, h, haze, order, seed] of [[900, 1150, 110, 0.26, -22, 2], [1200, 1500, 170, 0.44, -26, 7]]) {
        b.range({ r0, r1, na: 720, nr: 18, height: (x, z, th, t) => b.crest(t, x, z) * b.sunGap(th, 0.3) * h * (0.35 + 0.7 * b.ridged(x / 240 + seed, z / 240) + 0.2 * b.fbm(x / 80, z / 80)) },
          { rock: '#28361f', rock2: '#3a4a2a', veg: '#1c3a18', vegLine: 600, vegAmt: 1, haze: haze * 0.85, bump: 1.4, mist: 0.2 }, order);
      }
    },
    setNight() {},
  };
}

const NP_LAKE = lake({ from: 7, shore: 4, width: 300, depth: 6, far: 90, farScale: 110 });
const NP_HILL = (s, a, ry, level, side) => ry - 0.3 + smooth(20, 170, a) * (side > 0 ? 62 : 46) * (0.45 + 0.8 * ridged(s / 200 + side * 5, a / 160)) + 2 * fbm(s / 24, a / 22) * smooth(12, 40, a);
// terraces whose risers fall exactly between the ground mesh columns, so the treads stay level
const NP_STEPS = [[0, 0], [10, 0], [13, 1], [20, 1], [25, 2], [30, 2], [36, 3], [42, 3], [48, 4], [60, 4], [75, 5.3], [90, 5.3], [130, 8], [180, 10], [260, 13], [700, 16]];
const npStep = (step) => (s, a, ry) => {
  let i = 1;
  while (i < NP_STEPS.length - 1 && a > NP_STEPS[i][0]) i++;
  const [a0, l0] = NP_STEPS[i - 1], [a1, l1] = NP_STEPS[i];
  return ry - 0.45 + step * lerp(l0, l1, clamp01((a - a0) / (a1 - a0))) + 0.35 * fbm(s / 60, l0 * 3 + l1) * smooth(9, 14, a);
};
const NP_UP = npStep(2.6);
const NP_DOWN = npStep(-2.3);
const NP_RISER = [10, 20, 30, 42, 60, 90];
// the gorge: the road on a shelf, the river far below, the far wall climbing to forest
const NP_GORGE = (s, a, ry, level, side) => {
  const lip = 6.6 + 1.2 * fbm(s / 40, side);
  if (a < lip) return ry - 0.3;
  if (a < 30) return lerp(ry - 0.3, level - 2.5, smooth(lip, 30, a)) + 2.4 * fbm(s / 11, a / 9) * smooth(lip, lip + 5, a) * (1 - smooth(24, 30, a));
  if (a < 42) return level - 2.5;
  // the far wall grows out of the hillsides at each end of the gorge (a sudden start read as a dam wall
  // from a kilometre back) and falls away behind its crest
  const along = smooth(2740, 3120, s) * (1 - smooth(3600, 3900, s));
  const wall = ry + 48 * (0.5 + ridged(s / 150 + 2, a / 120)) * (0.12 + 0.88 * along) * (1 - 0.65 * smooth(170, 420, a));
  return lerp(level - 2.5, wall, smooth(42, 120, a)) + 3 * fbm(s / 19, a / 17) * smooth(48, 70, a);
};
const NP_WALL = (s, a, ry, level, side) => {
  const k = smooth(8 + 2 * fbm(s / 30, side), 24, a);
  return ry - 0.3 + k * 22 * (0.7 + 0.5 * fbm(s / 60, 3)) + smooth(30, 160, a) * 55 * (0.4 + ridged(s / 170, a / 130)) + 2 * fbm(s / 9, a / 8) * k;
};
const npHeight = (s) => 2.6 + 33 * smooth(1350, 2900, s) + 17 * smooth(3300, 5000, s);

const NEPAL = {
  id: 'np-pokhara', country: 'Nepal', name: 'Pokhara – Annapurna', flag: '🇳🇵', continent: 'asia', leftHand: true,
  blurb: 'Hồ Phewa soi đỉnh Machapuchare, ruộng bậc thang mùa gặt và đường lên làng núi treo cờ cầu nguyện',
  kind: ['mountain', 'lake', 'village', 'valley'], season: 'autumn',
  road: { lanes: 2, laneWidth: 2.85, shoulder: 0.35, surface: 'asphalt', bend: 0.75, markings: { centre: 'dashed-white', edge: 'white' }, height: npHeight },
  water: { level: 0, color: '#2f6a62', mix: 0.55, waves: 0.12 },
  times: { dawn: 5, day: 4, sunset: 3, night: 1 },
  weather: { clear: 7, overcast: 1.5, rain: 0.3, storm: 0, snow: 0, fog: 0.8 },
  air: { tint: '#c0d2e4', mix: 0.09, near: 300, far: 1500 },
  life: [],
  traffic: {
    density: 0.4,
    mix: { moto: 5, scooter: 4, hatch: 1.5, suv: 2, minivan: 1.5, bus: 1.6, boxtruck: 1, bicycle: 0.6 },
    local: [],
  },
  people: { density: 0.55, dress: ['dhaka topi', 'daura suruwal', 'kurta suruwal', 'sari đỏ', 'khăn choàng len', 'áo khoác leo núi'], activities: ['gùi giỏ doko', 'gặt lúa', 'chèo thuyền', 'quay kinh luân', 'đánh đu Dashain', 'uống trà sữa'] },
  signs: { style: 'vienna', lang: 'ne', name: 'POKHARA', alt: 'पोखरा', board: { bg: '#1c4f9c' } },
  authentic: {
    boathire: 'Bến thuyền doonga gỗ sơn màu ở Lakeside, hồ Phewa',
    doongas: 'Thuyền doonga chèo tay chở khách trên hồ Phewa',
    barahi: 'Đền Tal Barahi hai tầng mái trên đảo nhỏ giữa hồ Phewa',
    fishers: 'Người dân câu cá ven hồ Phewa',
    momo: 'Momo hấp xửng, món ăn đường phố của Nepal',
    paragliders: 'Pokhara là nơi bay dù lượn nổi tiếng, cất cánh từ đồi Sarangkot',
    chautari: 'Chautari, bệ đá quanh gốc bồ đề cho người gánh bộ nghỉ chân',
    harvest: 'Gặt và đập lúa tháng Mười trên ruộng bậc thang',
    straws: 'Đống rơm hình nón quanh cọc của làng đồi Nepal',
    ping: 'Linge ping, đu tre khổng lồ dựng dịp lễ Dashain',
    buffalo: 'Trâu nuôi lấy sữa ở làng trung du',
    porters: 'Giỏ doko và dây đai trán đặt trên bờ đá nghỉ, cách gùi hàng truyền thống',
    mules: 'Đoàn la thồ hàng đeo chuông trên đường Annapurna',
    goats: 'Đàn dê mùa Dashain trên đường làng',
    bridge: 'Cầu treo cáp thép bắc qua sông Modi, lối đi chính giữa các làng',
    waterfall: 'Thác đổ từ vách núi sau mùa mưa',
    school: 'Trường làng tường sơn xanh trắng, cổng sắt, biển tiếng Nepal',
    teahouse: 'Quán trà nhà nghỉ cho người đi trekking Annapurna',
    weaver: 'Dệt thảm Tây Tạng ở khu định cư người Tạng tại Pokhara',
    tikadog: 'Kukur Tihar: chó được đeo vòng hoa cúc và chấm tika để tạ ơn',
    mani: 'Tường đá mani và dãy kinh luân ở cửa làng Gurung, Manang',
    chortens: 'Tháp chorten trắng đánh dấu đường lên cao',
    gompa: 'Tu viện Phật giáo Tây Tạng tường trắng viền đỏ son vùng cao Annapurna',
    yaks: 'Bò yak chỉ sống ở vùng cao giá lạnh',
    birds: 'Kền kền Himalaya lượn theo luồng khí trên thung lũng',
  },
  route: {
    length: 6000, limit: 40,
    zones: [{ from: 0, limit: 35 }, { from: 1350, limit: 40 }, { from: 2750, limit: 35 }, { from: 3900, limit: 25 }, { from: 4800, limit: 35 }],
    blend: 110,
    segments: [
      { at: 0, id: 'lakeside', name: 'Lakeside: hồ Phewa', pavement: 1.6, kerb: '#c4bfb4', verge: 1.2,
        terrain: sides(NP_LAKE, NP_HILL),
        ground: { pave: ['paving', [0.92, 0.82, 0.7]], verge: ['soil', [1.0, 0.86, 0.66]], land: ['meadow', [0.72, 1.02, 0.5]], shore: ['rock', [0.95, 0.9, 0.8]], rock: { above: 46, tint: [0.8, 0.85, 0.7] } },
        plants: [
          { kind: 'broad', per100: 9, d: [7, 9], side: 'left', h: [5, 8], tint: '#c0d890' },
          { kind: 'grass', per100: 60, d: [4, 9], side: 'left', h: [0.25, 0.6], tint: '#98b858' },
          { kind: 'broad', per100: 40, d: [18, 70], side: 'right', h: [7, 13], tints: ['#8ab868', '#9cc870', '#b0c870'] },
          { kind: 'broad', per100: 30, d: [70, 170], side: 'right', h: [9, 15], tint: '#80a860' },
          { kind: 'np_banana', per100: 4, d: [14, 24], side: 'right', scale: [0.8, 1.2] },
          { kind: 'broad', per100: 26, d: [325, 420], side: 'left', h: [10, 17], tint: '#709858' },
        ] },
      { at: 1350, id: 'terraces', name: 'Ruộng bậc thang mùa gặt', pavement: 0, verge: 1.3,
        terrain: sides(NP_DOWN, NP_UP),
        ground: { verge: ['soil', [1.05, 0.86, 0.64]], land: ['meadow', [1.35, 1.2, 0.42]], shore: ['soil', [0.9, 0.75, 0.55]], at: (s, d) => { const a = Math.abs(d); if (a < 6.5) return null; return NP_RISER.some((q) => Math.abs(a - (d < 0 ? q + 3 : q)) < 0.6) ? ['soil', [0.78, 0.66, 0.46]] : noise(s / 46, d / 19) > 0.3 ? ['meadow', [1.55, 1.22, 0.36]] : ['meadow', [0.8, 1.12, 0.45]]; } },
        plants: [
          { kind: 'broad', per100: 2.4, d: [9, 70], h: [6, 11], tint: '#a8c878' },
          { kind: 'np_banana', per100: 3, d: [8, 40], scale: [0.7, 1.1] },
          { kind: 'broad', per100: 24, d: [90, 160], h: [9, 14], tint: '#80a860' },
          { kind: 'grass', per100: 60, d: [3.6, 6.4], h: [0.25, 0.5], tint: '#a8b860' },
        ] },
      { at: 2750, id: 'gorge', name: 'Hẻm sông Modi', pavement: 0, verge: 1.2,
        terrain: sides(NP_GORGE, NP_WALL),
        ground: { verge: ['soil', [0.95, 0.82, 0.66]], land: ['meadow', [0.7, 0.98, 0.48]], shore: ['rock', [1.15, 1.12, 1.02]], rock: { above: 24, tint: [0.54, 0.58, 0.44] },
          // the far wall of the gorge carries forest in patches between its rock bands
          at: (s, d, y) => (d > -44 || y < 2 ? null : noise(s / 34, d / 19 + y / 13) > 0.36 ? ['sand', [0.2, 0.42, 0.22]] : ['meadow', [0.6, 0.86, 0.4]]) },
        plants: [
          { kind: 'broad', per100: 36, d: [56, 140], side: 'left', h: [8, 13], tints: ['#80ac60', '#90b868', '#a8b860'] },
          { kind: 'bush', per100: 40, d: [6.6, 24], side: 'left', h: [0.8, 2], tint: '#88a858' },
          { kind: 'broad', per100: 10, d: [9, 20], side: 'left', h: [4, 8], tint: '#98bc68' },
          { kind: 'bush', per100: 36, d: [6, 30], side: 'right', h: [0.8, 2.4], tint: '#88a858' },
          { kind: 'broad', per100: 26, d: [16, 90], side: 'right', h: [7, 12], tint: '#88ac60' },
          { kind: 'fern', per100: 40, d: [4, 12], side: 'right', h: [0.4, 0.9] },
          { kind: 'rock', per100: 8, d: [32, 42], side: 'left', h: [1, 2.6], tint: '#c8c4b8', wet: true },
          { kind: 'rock', per100: 8, d: [5, 14], side: 'right', h: [0.5, 1.8], tint: '#b0aa9c' },
        ] },
      { at: 3900, id: 'village', name: 'Làng Gurung Ghandruk', pavement: 1.4, kerb: false, verge: 1.2,
        terrain: sides(npStep(-2.1), npStep(2.2)),
        ground: { pave: ['paving', [0.82, 0.8, 0.78]], verge: ['paving', [0.8, 0.78, 0.74]], land: ['meadow', [1.05, 1.05, 0.48]], shore: ['soil', [0.9, 0.75, 0.55]] },
        plants: [
          { kind: 'broad', per100: 8, d: [16, 70], h: [6, 10], tint: '#a0bc70' },
          { kind: 'np_banana', per100: 3, d: [13, 30], scale: [0.6, 1] },
          { kind: 'broad', per100: 20, d: [80, 160], h: [8, 13], tint: '#80a060' },
          { kind: 'grass', per100: 50, d: [4.4, 16], h: [0.2, 0.45], tint: '#b0b868' },
        ] },
      { at: 4800, id: 'high', name: 'Đường cao giữa rừng thông và cờ cầu nguyện', pavement: 0, verge: 1.4,
        terrain: sides(valley({ from: 16, depth: 34, run: 70, floor: 90, rise: 70 }), mountains({ height: 85, from: 12, reach: 190, scale: 140 })),
        ground: { verge: ['soil', [1.02, 0.9, 0.74]], land: ['meadow', [1.18, 0.96, 0.52]], shore: ['rock', [1, 0.98, 0.92]], rock: { above: 30, tint: [1.0, 0.96, 0.9] } },
        plants: [
          { kind: 'pine', per100: 12, d: [10, 60], h: [7, 13], tint: '#b0c098' },
          { kind: 'fir', per100: 16, d: [50, 150], h: [8, 14], tint: '#9ab090' },
          { kind: 'bush', per100: 30, d: [5, 26], h: [0.4, 1.2], tints: ['#a8a860', '#c08848', '#90a058'] },
          { kind: 'rock', per100: 10, d: [6, 50], h: [0.4, 2], tint: '#c0bcb4' },
          { kind: 'grass', per100: 90, d: [3.8, 18], h: [0.2, 0.45], tint: '#c8b868' },
        ] },
    ],
    events: [
      { at: 120, span: 10, kind: 'boathire', name: 'Bến thuyền doonga', clear: [[-14, -3]] },
      { at: 260, span: 110, kind: 'doongas', name: 'Thuyền gỗ trên hồ Phewa', lead: 500, trail: 250 },
      { at: 330, kind: 'paragliders', name: 'Dù lượn Sarangkot', lead: 700, trail: 300, params: { d: 120, count: 7, height: 90 } },
      { at: 500, span: 8, kind: 'momo', name: 'Xửng momo nóng', clear: [3, 8] },
      { at: 660, span: 90, kind: 'barahi', name: 'Đền Tal Barahi giữa hồ', lead: 900, trail: 260, clear: [[-14, -3]] },
      { at: 860, span: 10, kind: 'weaver', name: 'Khung dệt thảm Tạng', clear: [3, 10] },
      { at: 1040, span: 8, kind: 'fishers', name: 'Câu cá ven hồ', clear: [[-12, -3]] },
      { at: 1200, span: 8, kind: 'tikadog', name: 'Ngày của chó (Kukur Tihar)', clear: [[-8, -3]] },
      { at: 1400, span: 12, kind: 'chautari', name: 'Gốc bồ đề nghỉ chân', clear: [3, 13] },
      { at: 1580, span: 10, kind: 'porters', name: 'Bờ đá nghỉ của người gùi doko', clear: [[-7, -3]] },
      { at: 1750, span: 12, kind: 'harvest', name: 'Gặt và đập lúa', clear: [3, 14] },
      { at: 1930, span: 12, kind: 'straws', name: 'Đống rơm vàng', clear: [[-14, -3]] },
      { at: 2110, span: 14, kind: 'ping', name: 'Đu tre ngày Dashain', clear: [3, 14] },
      { at: 2290, span: 8, kind: 'buffalo', name: 'Trâu gặm cỏ', clear: [[-11, -3]] },
      { at: 2460, span: 10, kind: 'goats', name: 'Đàn dê Dashain', clear: [[-8, -3]] },
      { at: 2640, span: 12, kind: 'harvest', name: 'Mùa gặt trên bậc thang', clear: [3, 14] },
      { at: 2820, span: 10, kind: 'mules', name: 'Đoàn la thồ', clear: [3, 7] },
      { at: 3000, kind: 'birds', name: 'Kền kền Himalaya', params: { d: -30, count: 7, height: 26, color: '#4a3c30', size: 2.6 } },
      { at: 3180, span: 20, kind: 'bridge', name: 'Cầu treo cờ cầu nguyện', lead: 800, trail: 250 },
      { at: 3360, span: 30, kind: 'waterfall', name: 'Thác sau mùa mưa', lead: 700, trail: 220, params: { d: 66, height: 46, width: 9 } },
      { at: 3550, span: 10, kind: 'porters', name: 'Giỏ doko bên đường', clear: [[-7, -3]] },
      { at: 3720, span: 10, kind: 'mules', name: 'Chuông la leng keng', clear: [3, 7] },
      { at: 3900, span: 10, kind: 'mani', name: 'Kinh luân cửa làng', clear: [2, 9] },
      { at: 4060, span: 8, kind: 'school', name: 'Cổng trường làng', clear: [3, 6] },
      { at: 4220, span: 14, kind: 'teahouse', name: 'Quán trà người đi núi', clear: [[-17, -3]] },
      { at: 4390, span: 12, kind: 'chautari', name: 'Bóng cây đầu làng', clear: [3, 13] },
      { at: 4560, span: 12, kind: 'ping', name: 'Đu tre sân làng', clear: [3, 14] },
      { at: 4720, span: 8, kind: 'tikadog', name: 'Vòng hoa cho chó', clear: [[-8, -3]] },
      { at: 4900, span: 14, kind: 'chortens', name: 'Tháp chorten trắng', clear: [[-18, -3]] },
      { at: 5080, span: 12, kind: 'yaks', name: 'Bò yak vùng cao', clear: [[-13, -3]] },
      { at: 5260, span: 10, kind: 'mani', name: 'Tường đá mani', clear: [2, 9] },
      { at: 5460, span: 18, kind: 'gompa', name: 'Tu viện trên đèo', lead: 700, trail: 200, clear: [3, 34] },
      { at: 5650, span: 10, kind: 'mules', name: 'La thồ qua đèo', clear: [3, 7] },
      { at: 5820, span: 14, kind: 'chortens', name: 'Cờ lungta trên đỉnh đèo', clear: [[-18, -3]] },
    ],
  },
  init: nepalInit,
};

/* ====================================================================================
   CAPPADOCIA: Goreme among its fairy chimneys, balloons rising at dawn, the capped cones of
   Pasabag, the potters of Avanos on the red river, and Uchisar's castle rock.
   ==================================================================================== */
// (warm cream, honey and rose: the colours of the valleys at sunrise)
const TUFF = ['#e6c49a', '#f0d6ac', '#dcae86', '#ecd0a6', '#d29f7c', '#f3dfbc'];
const tuffColor = (seed, height) => bands(TUFF, height, 1.4, seed);

// the skirt of washed-down ash a cone or a cluster of them grows out of, itself cut by rain runnels
function tuffFoot(b, x, z, rx, rz, h, seed, { seg = 28, rings = 6, y = 0 } = {}) {
  grid(b, seg, rings, (i, j) => {
    const t = j / rings, a = (i / seg) * TAU, sa = Math.sin(a), ca = Math.cos(a);
    const rill = Math.pow(Math.abs(Math.sin(a * 7 + 3 * fbm(sa * 2 + seed, ca * 2))), 0.35);
    const k = Math.pow(1 - t, 0.62) * (1 + 0.3 * fbm(sa * 1.7 + seed, ca * 1.7)) * (1 - 0.14 * (1 - rill) * (1 - t)) + (j === rings ? 0 : 0.04);
    return V(x + sa * rx * k, y - 1 + (h + 1) * t * (0.85 + 0.3 * noise(sa * 2 + seed, ca * 2)), z + ca * rz * k);
  }, 'plaster', { wrap: true, color: tuffColor(seed + 3, 1.3) });
}

// a tuff cone with its grooves, sometimes wearing the dark basalt hat that made it
function chimney(b, x, z, h, r, { cap = true, seed = 1, seg = 18, rings = 12, lean = 0, holes = 0, y = 0 } = {}) {
  r *= 1.18;
  const profile = cap
    ? (t) => (t < 0.14 ? 1.62 - t * 3.6 : t < 0.78 ? lerp(1.12, 0.6, (t - 0.14) / 0.64) : t < 0.9 ? lerp(0.6, 0.4, (t - 0.78) / 0.12) : lerp(0.4, 0.36, (t - 0.9) / 0.1))
    : (t) => (t < 0.14 ? 1.62 - t * 3.6 : Math.max(0.05, Math.pow(1 - (t - 0.14) / 0.86, 0.74) * 1.12));
  // the cone: never round, scored by rain gullies from the shoulder down, ringed where harder beds jut
  const H = h + 0.8, oval = 0.82 + 0.36 * hash(seed * 5.7), turn = hash(seed * 2.3) * TAU, gullies = 7 + Math.floor(hash(seed * 9.1) * 6);
  const beds = [0.2 + 0.1 * hash(seed + 1.2), 0.45 + 0.12 * hash(seed + 4.4), 0.68 + 0.08 * hash(seed + 8.8)];
  grid(b, Math.round(seg * 1.7), Math.round(rings * 1.5), (i, j) => {
    const nu = Math.round(seg * 1.7), nv = Math.round(rings * 1.5), t = j / nv, a = (i / nu) * TAU, sa = Math.sin(a), ca = Math.cos(a);
    let k = profile(t) * (1 + 0.14 * fbm(sa * 1.9 + seed * 3.1, ca * 1.9 + t * h / 6) + 0.05 * fbm(sa * 7 + seed, ca * 7 + t * h / 1.6));
    const cut = Math.pow(Math.abs(Math.sin(a * gullies / 2 + 2.6 * fbm(sa * 2 + seed, ca * 2 - seed))), 0.3);
    k *= 1 - 0.11 * (1 - cut) * smooth(0.05, 0.2, t) * (1 - smooth(0.7, 0.96, t));
    for (const L of beds) k *= 1 + 0.045 * smooth(L - 0.015, L, t) * (1 - smooth(L + 0.015, L + 0.1, t));
    const wide = 1 + (oval - 1) * Math.cos((a - turn) * 2);
    const bend = 0.05 * r * fbm(seed * 1.7, t * 3.2) * smooth(0.1, 0.6, t);
    return V(x + sa * r * k * wide + lean * t * t * h + bend * 4, y - 0.8 + t * H + (j && j < nv ? 0.25 * fbm(sa * 4 + t * 5, ca * 4 + seed) : 0), z + ca * r * k * wide + bend * 2);
  }, 'plaster', { wrap: true, color: tuffColor(seed, 2.6) });
  const tx = x + lean * h;
  // the harder, browner stone that sheltered it: a rough pointed hat sitting a little askew on the neck
  if (cap) {
    const cr = r * (0.56 + 0.14 * hash(seed * 3.9)), sq = 0.85 + 0.3 * hash(seed * 6.1), tip = 0.14 * (hash(seed * 4.3) - 0.5);
    const HAT = [0.62, 1, 1.02, 0.86, 0.64, 0.38, 0.03];
    grid(b, 12, 6, (i, j) => {
      const t = j / 6, a = (i / 12) * TAU, lump = 1 + 0.3 * fbm(Math.sin(a) * 2.4 + seed, Math.cos(a) * 2.4 + t * 3);
      const k = HAT[j] * lump;
      const lx = Math.sin(a) * cr * k * sq, ly = t * cr * 1.6 * (1 + 0.22 * fbm(a, seed));
      return V(tx + lx, y + h - 0.6 + ly + lx * tip, z + Math.cos(a) * cr * k / sq);
    }, 'plaster', { wrap: true, color: bands(['#a98a6c', '#bb9d7c', '#957860'], 0.7, 0.3, seed) });
  }
  // cave doors and pigeon windows cut into the face towards +z
  const rr = rng(seed * 9 + 2);
  for (let i = 0; i < holes; i++) {
    const t = i === 0 ? 0.06 : 0.2 + rr() * 0.42, yy = y + t * h, k = profile(t) * r * 0.97, a = (rr() - 0.5) * 1.1;
    b.at(x + Math.sin(a) * k + lean * t * t * h, yy, z + Math.cos(a) * k, a, () => {
      const w = i === 0 ? 1.2 : 0.42 + rr() * 0.3, hh = i === 0 ? 2.0 : 0.6 + rr() * 0.35;
      archBay(b, { x0: -w / 2 - 0.22, x1: w / 2 + 0.22, y0: -0.15, y1: hh + 0.3, z: 0.14, type: 'round', w, sill: 0, apex: hh, depth: 0.42, wall: 'stone#d8bc94', fill: i === 0 ? 'door#5a3c22' : 'paint#241a14' });
      b.quad(V(-w / 2 - 0.22, -0.15, -0.5), V(-w / 2 - 0.22, -0.15, 0.14), V(-w / 2 - 0.22, hh + 0.3, 0.14), V(-w / 2 - 0.22, hh + 0.3, -0.5), 'stone#c8aa84', { double: true });
      b.quad(V(w / 2 + 0.22, -0.15, 0.14), V(w / 2 + 0.22, -0.15, -0.5), V(w / 2 + 0.22, hh + 0.3, -0.5), V(w / 2 + 0.22, hh + 0.3, 0.14), 'stone#c8aa84', { double: true });
      b.quad(V(-w / 2 - 0.22, hh + 0.3, 0.14), V(w / 2 + 0.22, hh + 0.3, 0.14), V(w / 2 + 0.22, hh + 0.3, -0.5), V(-w / 2 - 0.22, hh + 0.3, -0.5), 'stone#d0b490', { double: true });
    });
  }
}

// an arched cave-stone house: honey ashlar, round arches, flat roof terrace with cushions and kilims
function caveHouse(b, v, sign, r) {
  const stone = `stone${['#d8b988', '#e2c89c', '#caa478'][v]}`, trim = 'stone#f0dcb4';
  const W = [8.6, 7.6, 9.4][v];
  b.box(-W / 2 - 0.2, -1.6, -3.4, W / 2 + 0.2, 0.25, 3.2, 'stone#b49870');
  b.box(-W / 2, 0.25, -3.2, W / 2, 3.6, 2.6, stone, { top: false });
  // the house leans its back on the rock it grew out of
  if (v !== 1) chimney(b, v ? -1.4 : 1.6, -7.2, v ? 13 : 11, v ? 3.6 : 3.2, { seed: 31 + v, cap: v === 2, seg: 14, rings: 9 });
  const win = (x, y, w, h, z) => {
    b.opening(x - w / 2, y, x + w / 2, y + h, z, 'window', { wall: stone, frame: 'wood#6a4426', depth: 0.14 });
    b.box(x - w / 2 - 0.18, y + h + 0.02, z - 0.02, x + w / 2 + 0.18, y + h + 0.24, z + 0.08, trim);
  };
  const bay = (i, n, fill, w = 0.68, apex = 3.05, type = 'pointed') => archBay(b, { x0: -W / 2 + i * W / n, x1: -W / 2 + (i + 1) * W / n, y0: 0.25, y1: 3.6, z: 2.62, type, w: W / n * w, sill: 0.3, apex, depth: 0.45, wall: stone, fill, trim, trimW: 0.15 });
  const bays = 3;
  if (v === 0) for (let i = 0; i < bays; i++) bay(i, bays, i === 1 ? 'door#6a4426' : 'archwindow');
  else if (v === 1) {
    // a carved doorway between plain walls and small shuttered windows
    bay(1, 3, 'door#3a5a58', 0.8, 3.25, 'round');
    for (const i of [0, 2]) { const x0 = -W / 2 + i * W / 3, x1 = x0 + W / 3; b.quad(V(x0, 0.25, 2.62), V(x1, 0.25, 2.62), V(x1, 3.6, 2.62), V(x0, 3.6, 2.62), stone); win((x0 + x1) / 2, 1.35, 0.85, 1.15, 2.64); }
  } else {
    // one wide cellar arch with a studded door, two narrow lancets beside it
    archBay(b, { x0: -W / 2, x1: 0.8, y0: 0.25, y1: 3.6, z: 2.62, type: 'round', w: 3.6, sill: 0.3, apex: 3.2, depth: 0.6, wall: stone, fill: 'door#5a3418', trim, trimW: 0.3 });
    for (let i = 0; i < 3; i++) archBay(b, { x0: 0.8 + i * 1.3, x1: 0.8 + (i + 1) * 1.3, y0: 0.25, y1: 3.6, z: 2.62, type: 'pointed', w: 0.6, sill: 1.1, apex: 2.9, depth: 0.3, wall: stone, fill: 'archwindow', trim, trimW: 0.09 });
    b.quad(V(0.8 + 3.9, 0.25, 2.62), V(W / 2, 0.25, 2.62), V(W / 2, 3.6, 2.62), V(0.8 + 3.9, 3.6, 2.62), stone);
  }
  b.box(-W / 2 - 0.15, 3.6, -3.3, W / 2 + 0.15, 3.85, 2.85, trim);
  // set-back upper room
  const x0 = v === 1 ? -W / 2 : -W / 2 + 2.6, x1 = v === 2 ? W / 2 - 2.4 : W / 2;
  const up = v === 1 ? 2.6 : 0.4;
  b.box(x0, 3.85, -3.2, x1, 6.7, up, stone, { top: false });
  if (v === 1) {
    for (const x of [-2.5, 2.5]) win(x, 4.55, 0.85, 1.25, up + 0.02);
    // a stone bay window carried out on corbels
    b.box(-1.15, 4.1, up, 1.15, 6.3, up + 0.65, stone, { bottom: true });
    for (const x of [-0.95, 0, 0.95]) b.beam(V(x, 3.6, up), V(x, 4.1, up + 0.6), 0.2, trim);
    for (const x of [-0.55, 0.55]) win(x, 4.6, 0.6, 1.2, up + 0.67);
    b.box(-1.3, 6.3, up, 1.3, 6.48, up + 0.8, trim, { bottom: true });
  } else for (let x = x0 + 0.6; x < x1 - 1.2; x += 1.9) archBay(b, { x0: x - 0.35, x1: x + 1.35, y0: 3.85, y1: 6.4, z: up + 0.02, type: 'round', w: v ? 0.7 : 0.95, sill: 4.5, apex: 5.9, depth: 0.25, wall: stone, fill: 'window', trim, trimW: 0.1 });
  b.box(x0 - 0.12, 6.7, -3.3, x1 + 0.12, 6.92, up + 0.18, trim);
  if (v !== 1) b.railing(V(-W / 2, 3.85, 2.7), V(W / 2, 3.85, 2.7), 0.85, 'metal#3a3430', { gap: 0.26 });
  else parapet(b, -W / 2, W / 2, 6.92, up + 0.05, { mat: stone, trim, merlon: false, h: 0.5 });
  // small deep windows in the end walls
  for (const sd of [-1, 1]) b.at(sd * (W / 2 + 0.012), 0, -0.2, sd * HALF_PI, () => { for (const x of [-1.8, 0.7]) b.opening(x, 1.3, x + 0.8, 2.5, 0, 'window', { wall: stone, frame: 'wood#6a4426', depth: 0.03 }); });
  // terrace life: kilim over the rail, cushions, pots of red geraniums
  const kil = pick(r, ['#a82a22', '#8a1c3a', '#1f4a6a']);
  if (v === 0) grid(b, 8, 6, (i, j) => V(-W / 2 + 0.4 + i * 0.22, 4.75 - j * 0.2, 2.76 + (j ? 0.04 : -0.06)), 'fabric', { color: (i, j) => col((i + j) % 4 === 0 ? '#e8c880' : Math.abs(i - 4) + Math.abs(j - 3) < 3 ? '#1c2c4a' : kil) });
  if (v !== 1) for (let i = 0; i < 4; i++) ball(b, W / 2 - 3.2 + i * 0.75, 4.05, 1.0, 0.33, 0.2, 0.3, `fabric${pick(r, ['#a82a22', '#e8a018', '#1f6a6a', '#8a2a5a'])}`, { seg: 8, rings: 4 });
  const pots = [4, 2, 3][v];
  for (let i = 0; i < pots; i++) { const x = -W / 2 + 0.7 + i * (W - 1.4) / Math.max(1, pots - 1); turned(b, x, 0.25, 2.95, [[0.18, 0], [0.24, 0.4], [0.27, 0.44]], 'paint#a85a34', { seg: 9 }); for (let k = 0; k < 14; k++) ball(b, x + (r() - 0.5) * 0.42, 0.75 + r() * 0.25, 2.95 + (r() - 0.5) * 0.35, 0.06, 0.06, 0.06, `leaf${k % 2 ? '#d8242a' : '#3a6a2a'}`, { seg: 5, rings: 3 }); }
  if (sign) b.sign(sign, W / 2 - 1.7, 3.25, 2.95, { width: 2.6 });
}

function hotAir(b, tones) {
  // envelope 19 m tall with vertical gores, mouth, burner frame and wicker basket
  const prof = [[1.15, 2.6], [3.4, 5.2], [6.2, 8.4], [7.9, 11.6], [8.3, 14], [7.8, 16.6], [6.2, 18.8], [3.6, 20.4], [0.02, 21]];
  grid(b, 32, prof.length - 1, (i, j) => { const a = (i / 32) * TAU, [r, y] = prof[j], k = 1 + (i % 2 ? 0.025 : 0); return V(Math.sin(a) * r * k, y, Math.cos(a) * r * k); }, 'fabric', { wrap: true, color: (i, j) => col(tones[((i >> 1) + (j > 4 ? 0 : j > 2 ? 1 : 0)) % tones.length]) });
  for (const [x, z] of [[-0.75, -0.75], [0.75, -0.75], [0.75, 0.75], [-0.75, 0.75]]) b.beam(V(x * 0.9, 1.15, z * 0.9), V(x * 1.1, 2.62, z * 1.1), 0.035, 'metal#555555');
  b.box(-0.9, 0, -0.75, 0.9, 1.15, 0.75, 'thatch#9a6c38', { bottom: true, top: false });
  b.box(-0.95, 1.1, -0.8, 0.95, 1.2, 0.8, 'wood#5a3418', { top: false });
  ball(b, 0, 2.4, 0, 0.22, 0.42, 0.22, { l: 'paint', c: '#ffa830', glow: 3 }, { seg: 7, rings: 5 });
  folk(b, [-0.5, 0.1, 0.6].map((x, i) => ({ x, y: 0.1, z: (i - 1) * 0.25, outfit: 'shirt', top: ['#c8322a', '#1f5a8a', '#e8a018'][i], bottom: '#2a2a34', head: i ? 'hair' : 'cap', headColor: '#1a1a20', skin: SKIN.west[i], seed: 10 + i })));
}
// the fan-filled envelope still lying on the field while the crew hold its mouth open
function inflating(b) {
  const prof = [[0.9, 0], [3.2, 3.2], [5.2, 6.8], [5.6, 10], [4.4, 13.2], [2.2, 15.2], [0.02, 16]];
  grid(b, 28, prof.length - 1, (i, j) => {
    const a = (i / 28) * TAU, [r, y] = prof[j];
    const yy = Math.max(0.05, r * 0.55 + Math.cos(a) * r * 0.62);
    return V(Math.sin(a) * r * 1.15, yy + 0.4 * Math.sin(y * 0.7 + a * 2) * (j > 0 && j < 6 ? 1 : 0), -y);
  }, 'fabric', { wrap: true, color: (i, j) => col(['#c8322a', '#f0b020', '#1f5aa8', '#f2ece0'][(i >> 1) % 4]) });
  b.at(0, 0, 3.4, 0, () => { b.box(-0.9, 0.0, -0.6, 0.9, 1.5, 0.6, 'thatch#9a6c38'); });
  for (const x of [-1.6, 1.6]) { turned(b, x, 0.1, 1.9, [[0.55, 0], [0.55, 0.12]], 'metal#777777', { seg: 12 }); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; b.beam(V(x, 0.7, 1.9), V(x + Math.cos(a) * 0.55, 0.7 + Math.sin(a) * 0.55, 1.9), 0.09, 'metal#3a3a3c'); } }
  b.beam(V(0, 1.4, 3.0), V(0, 1.2, 0.8), 0.22, { l: 'paint', c: '#ff8a20', glow: 3.2 });
  folk(b, [{ x: -2.3, z: -0.4, ry: 1.5, outfit: 'shirt', top: '#2a2a30', bottom: '#2a2a30', head: 'cap', headColor: '#c8322a', hold: true, skin: SKIN.turk[0], seed: 12 }, { x: 2.3, z: -0.2, ry: -1.6, outfit: 'shirt', top: '#c8322a', bottom: '#2a3040', head: 'hair', hold: true, skin: SKIN.turk[1], seed: 13 }, { x: 1.4, z: 3.6, ry: 3.4, outfit: 'shirt', top: '#e8e4da', bottom: '#33302c', head: 'cap', headColor: '#1f4a7a', skin: SKIN.turk[2], seed: 14 }, { x: -3.4, z: 3.9, ry: 2.6, outfit: 'shirt', top: '#5a3a6a', bottom: '#3a3a44', head: 'hair', bun: true, skin: SKIN.west[1], seed: 15 }]);
  // the crew's pickup trailer
  b.box(3.6, 0.55, 1.6, 7.6, 0.85, 3.6, 'metal#3a3e44', { bottom: true });
  for (const x of [4.4, 6.8]) for (const z of [1.6, 3.6]) b.at(x, 0, z, HALF_PI, () => wheel(b, 0, 0.42, 0, 0.42, { w: 0.14, spokes: 6 }));
  b.box(3.7, 0.85, 1.7, 7.5, 1.6, 3.5, 'fabric#c8322a');
}

// the great carved castle rock of Uchisar
function uchisar(b) {
  // one tall citadel of tuff, sheer and split, honeycombed with rooms and pigeon lofts
  const main = jebel(b, { mat: 'plaster', y: -3, rx: 27, rz: 19, h: 52, seed: 7, nu: 112, nv: 30, color: tuffColor(7, 7), clefts: [{ a: -0.75, w: 0.16, d: 0.26, from: 0.1 }, { a: 0.62, w: 0.11, d: 0.2, from: 0.35 }, { a: 2.4, w: 0.2, d: 0.22, from: 0.2 }, { a: -2.2, w: 0.14, d: 0.18, from: 0.3 }] });
  jebel(b, { mat: 'plaster', x: -24, y: -3, z: 6, rx: 11, rz: 10, h: 28, seed: 8, nu: 56, nv: 18, color: tuffColor(8, 5) });
  jebel(b, { mat: 'plaster', x: 26, y: -3, z: 8, rx: 9, rz: 9, h: 21, seed: 9, nu: 48, nv: 16, color: tuffColor(9, 4) });
  const r = rng(77);
  for (let k = 0; k < 190; k++) {
    // a doorway seated on the rock face itself, turned the way the wall looks there
    const i = Math.round(((r() - 0.5) * 2.3 / TAU) * 112 + 112) % 112, j = 3 + Math.floor(r() * 22);
    const p = main(i, j), du = main((i + 1) % 112, j).sub(main((i + 111) % 112, j)), dv = main(i, j + 1).sub(main(i, j - 1));
    const n = du.cross(dv).normalize();
    if (Math.abs(n.y) > 0.55) continue;
    b.at(p.x, p.y - 0.4, p.z, Math.atan2(n.x, n.z), () => {
      const w = 0.5 + r() * 0.7, h = 0.7 + r() * 0.8, o = 0.3 + Math.max(0, -n.y) * 0.4;
      b.quad(V(-w / 2, 0, o), V(w / 2, 0, o), V(w / 2, h * 0.7, o), V(-w / 2, h * 0.7, o), k % 7 === 0 ? 'window' : 'paint#2c2018');
      b.tri(V(-w / 2, h * 0.7, o), V(w / 2, h * 0.7, o), V(0, h, o), 'paint#2c2018');
      b.box(-w / 2 - 0.12, -0.16, -0.35, w / 2 + 0.12, -0.02, o + 0.18, 'stone#c8a880');
    });
  }
  // flag on the summit
  b.beam(V(0, 47.5, 0), V(0, 54, 0), 0.2, 'metal#999999');
  b.quad(V(0, 51.4, 0), V(4, 51.4, 0), V(4, 54, 0), V(0, 54, 0), 'fabric#c8141e', { double: true });
  turned(b, 1.55, 52.7, 0.03, [[0.001, 0], [0.001, 0]], 'fabric', { seg: 6 });
  for (const [x, y, rr] of [[1.35, 52.7, 0.72]]) { for (let i = 0; i < 22; i++) { const a = 0.55 + (i / 21) * (TAU - 1.1); ball(b, x + Math.cos(a) * rr, y + Math.sin(a) * rr, 0.05, 0.13, 0.13, 0.03, 'paint#ffffff', { seg: 5, rings: 3 }); } ball(b, x + 1.1, y, 0.05, 0.2, 0.2, 0.03, 'paint#ffffff', { seg: 6, rings: 3 }); }
}

// Seljuk caravanserai: blind buttressed walls and the tall carved portal of Sarihan
function caravanserai(b) {
  const st = 'stone#d2ac7c', dk = 'stone#a87c54', lt = 'stone#e8cc9c';
  for (const [x0, x1] of [[-19, -4.6], [4.6, 19]]) {
    b.box(x0, -1.5, -14, x1, 6.4, 0, st);
    for (let i = 0; i <= 4; i++) { const x = lerp(x0, x1, i / 4); b.box(x - 0.6, -1.5, -0.1, x + 0.6, 5.2, 0.9, st); b.pyramid?.(x, 5.2, 0.4, 1.2, 1.0, 0.8, st); }
    parapet(b, x0, x1, 6.4, 0.05, { mat: st, trim: lt, merlon: 'square', step: 1.2, h: 1.0 });
  }
  b.box(-4.6, -1.5, -5, -3.2, 10.4, 1.3, st).box(3.2, -1.5, -5, 4.6, 10.4, 1.3, st);
  b.box(-3.2, 7.9, -5, 3.2, 10.4, 1.25, st);
  b.box(-4.8, 10.4, -5.2, 4.8, 10.85, 1.55, lt);
  parapet(b, -4.6, 4.6, 10.85, 1.3, { mat: st, trim: lt, merlon: 'square', step: 0.9 });
  // recessed pointed portal with its stalactite hood and banded frame
  archBay(b, { x0: -3.2, x1: 3.2, y0: -0.2, y1: 7.9, z: 1.2, type: 'pointed', w: 4.6, sill: 0, apex: 7.2, depth: 2.4, wall: lt, reveal: st, fill: 'door#4a2a14', trim: dk, trimW: 0.3 });
  for (let k = 0; k < 4; k++) for (let i = 0; i <= 3 - k; i++) { const x = (i - (3 - k) / 2) * 0.82; archBay(b, { x0: x - 0.41, x1: x + 0.41, y0: 4.3 + k * 0.56, y1: 4.9 + k * 0.56, z: -0.2 - k * 0.04 + 0.25, type: 'pointed', w: 0.62, sill: 4.32 + k * 0.56, apex: 4.84 + k * 0.56, depth: 0.22, wall: k % 2 ? lt : st, fill: dk }); }
  for (const x of [-3.9, 3.9]) for (let i = 0; i < 16; i++) b.box(x - 0.45, 0.3 + i * 0.62, 1.3, x + 0.45, 0.62 + i * 0.62, 1.4, i % 2 ? dk : lt);
  turned(b, 0, 10.85, -6, [[3.0, 0], [2.6, 1.4], [1.4, 2.3], [0.05, 2.7]], st, { seg: 8 });
}

function villageMosque(b) {
  const st = 'stone#e0c8a0';
  b.box(-5, -1.2, -9, 5, 4.6, 0, st);
  for (let i = 0; i < 3; i++) archBay(b, { x0: -5 + i * 10 / 3, x1: -5 + (i + 1) * 10 / 3, y0: 0, y1: 4.6, z: 0.02, type: 'pointed', w: 1.5, sill: i === 1 ? 0.05 : 1.2, apex: 3.6, depth: 0.3, wall: st, fill: i === 1 ? 'door#5a3820' : 'archwindow', trim: 'stone#c8a878' });
  b.box(-5.2, 4.6, -9.2, 5.2, 4.95, 0.2, 'stone#f0dcb4');
  turned(b, 0, 4.95, -4.5, [[3.8, 0], [3.8, 0.9], [3.5, 1.6], [2.6, 2.7], [1.3, 3.4], [0.05, 3.7]], 'metal#8a9096', { seg: 20 });
  turned(b, 0, 8.6, -4.5, [[0.18, 0], [0.24, 0.2], [0.05, 0.35], [0.12, 0.5], [0.005, 1.0]], 'metal#d8b048', { seg: 8 });
  // the slim pencil minaret with its single gallery
  b.box(5.2, -1.2, -1.6, 7.0, 3.2, 0.2, st);
  turned(b, 6.1, 3.2, -0.7, [[0.82, 0], [0.62, 0.8], [0.58, 10.6], [0.66, 10.9], [1.12, 11.4], [1.12, 11.6], [1.05, 11.62], [1.05, 12.5], [0.55, 12.55], [0.5, 15.4], [0.66, 15.6]], st, { seg: 14 });
  turned(b, 6.1, 18.8, -0.7, [[0.68, 0], [0.45, 1.3], [0.12, 2.6], [0.05, 2.9], [0.14, 3.1], [0.005, 3.7]], 'metal#7a8088', { seg: 14 });
}

function cappaSigns(kit) {
  const s = boards(kit);
  return {
    hotel: [s('MAĞARA OTEL', 'CAVE HOTEL', '#5a2a1c'), s('TAŞ KONAK', 'CAVE SUITES', '#2a3a5a'), s('KAYA PANSİYON', 'ROCK PENSION', '#2a4a2a')],
    pottery: s('ÇÖMLEK ATÖLYESİ', 'AVANOS POTTERY', '#7a3012', '#fff0d0', 3.6), carpet: s('HALI · KİLİM', 'EL DOKUMA', '#6a1420'), gozleme: s('GÖZLEME', 'AYRAN · ÇAY', '#8a5a10'),
    tea: s('ÇAY BAHÇESİ', null, '#1c5a3a'), ice: s('MARAŞ DONDURMASI', null, '#a8141e'), horse: s('AT ÇİFTLİĞİ', 'HORSE RANCH', '#4a2e14'), balloon: s('BALON KALKIŞ ALANI', null, '#10513a', '#ffffff', 3.8),
  };
}

async function cappadociaInit(assets, kit) {
  await herd(kit, ['horse'], ['camel'], ['camel', { lie: true }]);
  const { parts, make, small, lod } = partsFor(kit, 'cp');
  const sg = cappaSigns(kit);
  const coneLod = (name, fn) => { lod(name, (b) => fn(b, 1), (b) => fn(b, 0)); };
  // (a chimney never stands alone on bare ground: smaller cones crowd its foot and all rise from one skirt)
  const brood = (b, hi, list) => list.forEach(([x, z, h, r, seed, cap = false]) => chimney(b, x, z, h, r, { cap, seed, seg: hi ? 9 : 5, rings: hi ? 6 : 3 }));
  const foot = (b, hi, x, z, rx, rz, h, seed) => tuffFoot(b, x, z, rx, rz, h, seed, { seg: hi ? 24 : 9, rings: hi ? 5 : 2 });
  coneLod('cone0', (b, hi) => { chimney(b, 0, 0, 12, 3.2, { seed: 2, seg: hi ? 20 : 8, rings: hi ? 14 : 5, holes: hi ? 5 : 0 }); brood(b, hi, [[-4.2, -1.2, 6, 1.9, 61, true], [4.4, -0.6, 4.6, 1.8, 62], [2.6, -3.4, 7.4, 2, 63]]); foot(b, hi, 0, -1.2, 10.5, 8, 2.8, 64); });
  coneLod('cone1', (b, hi) => { chimney(b, -2.2, 0, 14, 2.6, { seed: 3, seg: hi ? 16 : 7, rings: hi ? 12 : 5, holes: hi ? 3 : 0 }); chimney(b, 1.6, -0.8, 10, 2.3, { seed: 4, seg: hi ? 14 : 6, rings: hi ? 10 : 4 }); chimney(b, 3.9, 1.1, 6.5, 1.8, { seed: 5, seg: hi ? 12 : 5, rings: hi ? 8 : 3 }); brood(b, hi, [[-6, 0.8, 4.4, 1.7, 65], [6.4, -0.4, 3.6, 1.5, 66]]); foot(b, hi, 0, 0, 11, 6.5, 3, 67); });
  coneLod('cone2', (b, hi) => { [[0, 0, 9, 4.2], [-4.5, 0.6, 6, 3], [4.2, -0.4, 7.4, 3.2], [1.4, 2.6, 3.6, 2]].forEach(([x, z, h, r], i) => chimney(b, x, z, h, r, { cap: false, seed: 6 + i, seg: hi ? 16 : 7, rings: hi ? 10 : 4, holes: hi && i !== 3 ? 3 : 0 })); foot(b, hi, 0, 0.4, 11.5, 7.5, 2.4, 68); });
  coneLod('cone3', (b, hi) => { chimney(b, 0, 0, 17, 2.7, { seed: 11, seg: hi ? 18 : 8, rings: hi ? 16 : 6, lean: 0.03 }); brood(b, hi, [[-3.8, -1.6, 9, 2, 69, true], [3.6, 0.4, 6.4, 2.1, 70], [0.8, -3.6, 11, 1.9, 71, true]]); foot(b, hi, 0, -1, 9.5, 8, 3.2, 72); });
  await kit.breathe();
  make('pasabag', (b) => {
    // the monks' valley: several-headed chimneys, one with the hermit's cell of St Simeon
    chimney(b, 0, 0, 19, 3.6, { seed: 21, seg: 24, rings: 20, holes: 6 });
    chimney(b, 3.2, -1.4, 14, 2.3, { seed: 22, lean: 0.06 });
    chimney(b, -3.6, -0.6, 12.5, 2.4, { seed: 23, lean: -0.05 });
    chimney(b, -10, 1.5, 15, 2.8, { seed: 24, holes: 2 }); chimney(b, 9.5, 0.5, 11, 2.6, { seed: 25, holes: 2 }); chimney(b, 13.5, -3, 8, 2.1, { seed: 26 }); chimney(b, -14.5, -2, 7, 2.4, { seed: 27, cap: false });
  });
  const valleyWall = (b, near) => {
    // a valley wall of soft tuff, fluted by rain, honeycombed with old pigeon lofts, a few still painted
    const nu = near ? 72 : 30, face = jebel(b, { mat: 'plaster', y: -2, rx: 24, rz: 8, h: 19, seed: 31, nu, nv: near ? 16 : 8, color: tuffColor(31, 3.4), clefts: Array.from({ length: 11 }, (_, k) => ({ a: -1.25 + k * 0.25 + 0.06 * Math.sin(k * 7), w: 0.05 + 0.03 * hash(k + 2), d: 0.1 + 0.16 * hash(k + 5), from: 0.05 + 0.3 * hash(k + 8) })) });
    for (const [x, z, h, sc] of [[-17, 12.5, 12, 1], [14, 13.5, 15, 1.15], [24, 9, 9, 0.8]]) chimney(b, x, z, h, 3.2 * sc, { seed: 40 + x, cap: x !== 23, seg: near ? 10 : 6, rings: near ? 7 : 3 });
    if (!near) return;
    const r = rng(32);
    for (let g = 0; g < 9; g++) {
      // a cluster of niches seated on the rock, turned the way the wall looks there
      const i0 = Math.round((r() - 0.5) * 2.2 / TAU * nu), j0 = 5 + Math.floor(r() * 5), paint = g % 3 === 0 ? (g % 2 ? '#f2e8d8' : '#b86a50') : null;
      for (let n = 0; n < 8; n++) {
        const i = (i0 + (n % 4) + nu) % nu, j = j0 + Math.floor(n / 4) * 2;
        const p = face(i, j), du = face((i + 1) % nu, j).sub(face((i + nu - 1) % nu, j)), dv = face(i, j + 1).sub(face(i, j - 1)), m = du.cross(dv).normalize();
        if (Math.abs(m.y) > 0.6) continue;
        b.at(p.x, p.y, p.z, Math.atan2(m.x, m.z), () => {
          if (paint) b.quad(V(-0.3, -0.12, 0.09), V(0.3, -0.12, 0.09), V(0.3, 0.52, 0.04), V(-0.3, 0.52, 0.04), `plaster${paint}`, { double: true });
          b.quad(V(-0.14, 0, 0.12), V(0.14, 0, 0.12), V(0.14, 0.26, 0.11), V(-0.14, 0.26, 0.11), 'paint#2a1e16');
          b.tri(V(-0.14, 0.26, 0.11), V(0.14, 0.26, 0.11), V(0, 0.42, 0.1), 'paint#2a1e16');
        });
      }
    }
  };
  lod('cliff', (b) => valleyWall(b, true), (b) => valleyWall(b, false));
  make('rim', (b) => valleyWall(b, false)); // (the same wall as seen from very far: no niches, fewer faces)
  await kit.breathe();
  for (let v = 0; v < 3; v++) make(`house${v}`, (b) => caveHouse(b, v, sg.hotel[v], rng(60 + v)));
  for (const gold of [true, false]) lod(gold ? 'poplarG' : 'poplar', (b) => poplar(b, rng(gold ? 3 : 4), gold), (b) => poplar(b, rng(gold ? 3 : 4), gold, 1));
  small('vine', (b) => shrub(b, rng(5), ['leaf#7a8a2a', '#a89a34', 'leaf#b87a26'].map((c) => (c[0] === '#' ? `leaf${c}` : c)), 0.8, 52));
  small('dry', (b) => drybush(b, rng(6), 0.7, '#a89668'));
  small('pumpkin', (b) => { const r = rng(7); for (let i = 0; i < 7; i++) { const x = (r() - 0.5) * 2.4, z = (r() - 0.5) * 2.4, s = 0.14 + r() * 0.08; ball(b, x, s * 0.8, z, s, s * 0.85, s, `paint${pick(r, ['#e8b822', '#d89a1a', '#c8c43a'])}`, { seg: 9, rings: 5 }); b.beam(V(x, s * 1.6, z), V(x + 0.05, s * 1.6 + 0.09, z), 0.03, 'leaf#5a6a2a'); } for (let i = 0; i < 20; i++) leaf(b, V((r() - 0.5) * 2.8, 0.03, (r() - 0.5) * 2.8), V(r() - 0.5, 0.3, r() - 0.5).multiplyScalar(0.34), 0.22, 'leaf#8a8a44'); });
  make('balloonA', (b) => hotAir(b, ['#c8322a', '#f2b820', '#f2ece0']));
  make('balloonB', (b) => hotAir(b, ['#1f5aa8', '#f2ece0', '#28a0c8']));
  make('balloonC', (b) => hotAir(b, ['#7a2a8a', '#e8641a', '#f2c830', '#1f8a5a']));
  make('inflate', inflating);
  await kit.breathe();
  make('uchisar', uchisar);
  make('serai', caravanserai);
  make('mosque', villageMosque);
  await kit.breathe();
  make('landingsign', (b) => { for (const x of [-1.6, 1.6]) b.beam(V(x, 0, 0), V(x, 2.6, 0), 0.1, 'wood#6a4a2c'); b.sign(sg.balloon, 0, 2.25, 0, { width: 3.8 }); });
  make('pottery', (b) => {
    const r = rng(8);
    b.box(-3.4, -0.5, -2.6, 3.4, 0.1, 0.6, 'stone#b49870').box(-3.3, 0.1, -2.6, 3.3, 3.0, -2.4, 'stone#d2ac80');
    for (let k = 0; k < 3; k++) { b.box(-3.1, 0.75 + k * 0.7, -2.4, 3.1, 0.8 + k * 0.7, -1.95, 'wood#6a4428'); for (let i = 0; i < 12; i++) { const x = -2.85 + i * 0.52, s = 0.6 + r() * 0.5; turned(b, x, 0.8 + k * 0.7, -2.18, [[0.07 * s, 0], [0.18 * s, 0.14 * s], [0.15 * s, 0.32 * s], [0.06 * s, 0.44 * s], [0.09 * s, 0.56 * s]], `paint${pick(r, ['#b0603a', '#9a4a2a', '#c87a48', '#1f6a7a', '#d8c4a0'])}`, { seg: 10 }); } }
    b.sign(sg.pottery, 0, 3.35, -2.35, { width: 4 });
    awning(b, -3.5, 3.5, 2.95, -2.4, 2.0, 'fabric#8a3a22', { drop: 0.4 });
    // the master at his kick wheel with a tall wine jar growing under his hands
    b.cyl(0.3, 0.1, 0.1, 0.55, 0.55, 0.1, 'wood#6a4428', { seg: 14 }); b.cyl(0.3, 0.2, 0.1, 0.07, 0.07, 0.55, 'metal#555555'); b.cyl(0.3, 0.75, 0.1, 0.33, 0.33, 0.07, 'wood#8a6a44', { seg: 14 });
    turned(b, 0.3, 0.82, 0.1, [[0.13, 0], [0.22, 0.14], [0.2, 0.3], [0.08, 0.44], [0.12, 0.54]], 'paint#a8643c', { seg: 14 });
    for (let i = 0; i < 6; i++) pot(b, -3.0 + i * 0.5, 0.1, 0.35 - (i % 2) * 0.3, 1 + r() * 0.6, '#b0683c');
  });
  make('pottree', (b) => {
    // a bare tree hung with jugs and blue nazar eyes, as seen on the valley rims
    tube(b, [V(0, -0.4, 0), V(0.15, 1.4, 0), V(-0.05, 2.6, 0)], [0.28, 0.19, 0.15], 'bark#b8a88c', { seg: 8 });
    const r = rng(11);
    for (let i = 0; i < 11; i++) {
      const a = i * 2.4, rr = 1 + r() * 1.3, y = 2.6 + r() * 2.2, q = V(Math.cos(a) * rr, y, Math.sin(a) * rr);
      tube(b, [V(0, 1.6 + r(), 0), q.clone().multiplyScalar(0.55).setY(y * 0.85), q], [0.11, 0.06, 0.025], 'bark#b8a88c', { seg: 5 });
      for (let k = 0; k < 2; k++) {
        const p = q.clone().multiplyScalar(1 - k * 0.25), drop = 0.35 + r() * 0.5;
        b.beam(p, V(p.x, p.y - drop, p.z), 0.012, 'fabric#d8d0c0');
        if ((i + k) % 3 === 0) turned(b, p.x, p.y - drop - 0.32, p.z, [[0.07, 0], [0.17, 0.12], [0.13, 0.24], [0.05, 0.32]], `paint${pick(r, ['#b0603a', '#9a4a2a', '#1f6a7a'])}`, { seg: 9 });
        else { for (const [rad, c, dz] of [[0.13, '#14307a', 0], [0.085, '#f4f4f4', 0.012], [0.055, '#3a9ad8', 0.022], [0.026, '#101418', 0.032]]) for (const s of [-1, 1]) ball(b, p.x, p.y - drop - 0.12, p.z + s * (0.02 + dz), rad, rad, 0.012, `glass${c}`, { seg: 9, rings: 3 }); }
      }
    }
    for (let i = 0; i < 9; i++) pot(b, -1.6 + i * 0.4 + r() * 0.2, 0, 0.9 + r() * 0.5, 0.9 + r() * 0.7, '#a8603a');
  });
  make('carpets', (b) => {
    const r = rng(12), tones = ['#8a1c24', '#a8341c', '#1c3a5a', '#7a2a4a', '#b8621c'];
    const kilim = (x, y, z, w, h, k, flat) => grid(b, 12, 18, (i, j) => (flat ? V(x + (i / 12) * w, 0.04, z + (j / 18) * h) : V(x + (i / 12) * w, y - h + (j / 18) * h, z + 0.04 * Math.sin(i * 0.9 + k))), 'fabric', { flip: flat, color: (i, j) => { const d = Math.abs(i - 6) + Math.abs(((j + 3) % 9) - 4.5); return col(i < 1 || i > 11 || j < 1 || j > 17 ? '#e8d0a0' : d < 2 ? '#e8d0a0' : d < 4 ? tones[(k + 2) % 5] : (i + j) % 5 === 0 ? '#2a2420' : tones[k % 5]); } });
    b.box(-4, -0.5, -2.2, 4, 3.4, -1.9, 'stone#d8b48a');
    for (let i = 0; i < 4; i++) kilim(-3.8 + i * 1.95, 3.2, -1.85, 1.65, 2.5 + (i % 2) * 0.3, i);
    kilim(-3.2, 0, -0.9, 2.2, 3.0, 1, true); kilim(0.9, 0, -0.6, 2.0, 2.6, 3, true);
    for (let i = 0; i < 7; i++) b.at(3.5 + (i % 2) * 0.2, 0.18 + i * 0.16, 0.6 + (i % 3) * 0.1, 0.2 * i, () => tube(b, [V(-0.7, 0, 0), V(0.7, 0, 0)], [0.1, 0.1], `fabric${tones[i % 5]}`, { seg: 8 }));
    b.sign(sg.carpet, 0, 3.75, -1.85, { width: 3.2 });
  });
  make('gozleme', (b) => {
    b.box(-1.6, -0.2, -1.6, 1.6, 0.06, 0.8, 'wood#8a6a44');
    // the round iron sac on its wood fire and the rolling board
    turned(b, -0.6, 0.06, 0, [[0.42, 0], [0.46, 0.2], [0.55, 0.34], [0.42, 0.42], [0.02, 0.5]], 'metal#26262a', { seg: 18 });
    ball(b, -0.6, 0.13, 0.42, 0.18, 0.09, 0.09, { l: 'paint', c: '#ff7a1a', glow: 2.6 }, { seg: 7, rings: 4 });
    ball(b, -0.6, 0.57, 0, 0.3, 0.02, 0.24, 'paint#e0bc78', { seg: 12, rings: 3 });
    b.box(0.35, 0.34, -0.3, 1.25, 0.4, 0.35, 'wood#c8a070');
    ball(b, 0.8, 0.45, 0, 0.3, 0.02, 0.26, 'paint#f2e2c0', { seg: 12, rings: 3 });
    b.beam(V(-2, 0, -1.6), V(-2, 2.4, -1.6), 0.08, 'wood#6a4428').beam(V(2, 0, -1.6), V(2, 2.4, -1.6), 0.08, 'wood#6a4428');
    awning(b, -2.2, 2.2, 2.45, -1.6, 2.2, 'fabric#c8861c', { drop: 0.3 });
    b.sign(sg.gozleme, 0, 2.8, -1.55, { width: 2.8 });
  });
  make('teagarden', (b) => {
    const r = rng(18);
    b.sign(sg.tea, 0, 2.95, -2.0, { width: 2.8 });
    for (const x of [-3.2, 3.2]) b.beam(V(x, 0, -2), V(x, 2.7, -2), 0.1, 'wood#6a4428');
    b.beam(V(-3.2, 2.62, -2), V(3.2, 2.62, -2), 0.08, 'wood#6a4428');
    for (const [x, z] of [[-2.2, 0], [1.6, -0.4]]) {
      b.cyl(x, 0.55, z, 0.45, 0.45, 0.05, 'wood#8a5a30', { seg: 14 }); b.cyl(x, 0, z, 0.05, 0.05, 0.55, 'metal#444444');
      b.box(x - 0.26, 0.6, z - 0.18, x + 0.26, 0.63, z + 0.18, 'wood#c89a58');
      for (let i = 0; i < 6; i++) b.cyl(x - 0.18 + (i % 3) * 0.18, 0.63, z - 0.08 + Math.floor(i / 3) * 0.16, 0.045, 0.045, 0.015, i % 2 ? 'paint#f2ece0' : 'paint#2a1c14', { seg: 7 });
      for (const s of [-1, 1]) { turned(b, x + s * 0.34, 0.6, z + 0.22 * s, [[0.028, 0], [0.042, 0.04], [0.026, 0.07], [0.036, 0.11]], 'glass#b8501c', { seg: 8 }); b.box(x + s * 0.95 - 0.22, 0.42, z - 0.22, x + s * 0.95 + 0.22, 0.48, z + 0.22, 'wood#6a4428'); b.beam(V(x + s * 0.95, 0, z), V(x + s * 0.95, 0.42, z), 0.08, 'wood#5a3a22'); }
    }
  });
  make('dondurma', (b) => {
    b.box(-1.1, 0, -0.4, 1.1, 0.95, 0.4, 'metal#c8a860'); b.box(-1.15, 0.95, -0.45, 1.15, 1.02, 0.45, 'metal#d8c080');
    for (let i = 0; i < 4; i++) turned(b, -0.75 + i * 0.5, 1.02, 0, [[0.18, 0], [0.19, 0.06], [0.1, 0.16], [0.02, 0.2]], 'metal#c89a38', { seg: 12 });
    b.sign(sg.ice, 0, 0.55, 0.42, { width: 2.1 });
    b.beam(V(0.25, 1.2, -0.45), V(0.95, 2.1, 0.45), 0.035, 'metal#c8ccd0');
    ball(b, 0.98, 2.15, 0.48, 0.12, 0.14, 0.12, 'paint#f8f0e0', { seg: 9, rings: 6 });
    turned(b, 0, 2.55, -0.3, [[1.5, 0], [0.9, 0.38], [0.05, 0.62]], 'fabric', { seg: 12, color: (i) => col(i % 2 ? '#c8222a' : '#f2e8d0') });
    b.beam(V(0, 1.0, -0.3), V(0, 2.7, -0.3), 0.06, 'metal#888888');
  });
  make('horses', (b) => {
    const coats = ['#6a3a1c', '#2a1c16', '#b89a70', '#8a5a34', '#d8d0c4'];
    for (let i = 0; i < 5; i++) beast(b, 'horse', { x: -6 + i * 3 + (i % 2), z: -2.6 + (i % 3) * 1.3, ry: [1.4, -0.9, 2.6, 0.5, -2.0][i], coat: coats[i], seed: 30 + i, pose: i % 2 ? 'walk' : 'stand' });
    for (let i = 0; i <= 8; i++) b.beam(V(-9 + i * 2.25, 0, 1.6), V(-9 + i * 2.25, 1.25, 1.6), 0.12, 'wood#7a5a38');
    for (const y of [0.7, 1.15]) b.beam(V(-9, y, 1.6), V(9, y, 1.6), 0.09, 'wood#8a6a44');
    b.sign(sg.horse, -7, 2.0, 1.62, { width: 2.8 });
  });
  make('camels', (b) => { beast(b, 'camel', { x: -1.8, ry: 1.3, seed: 37, cloth: '#8a1c24', cloth2: '#1c3a5a', pose: 'lie' }); beast(b, 'camel', { x: 2.0, z: -1.0, ry: -1.2, seed: 38, cloth: '#1f5a6a' }); });
  make('tractor', (b) => {
    // harvest tractor and trailer heaped with seed pumpkins
    for (const s of [-1, 1]) { b.at(s * 0.85, 0, -0.3, HALF_PI, () => wheel(b, 0, 0.75, 0, 0.75, { w: 0.3, spokes: 8, rim: 'paint#d8d0c0' })); b.at(s * 0.68, 0, 1.6, HALF_PI, () => wheel(b, 0, 0.42, 0, 0.42, { w: 0.18, spokes: 6, rim: 'paint#d8d0c0' })); }
    b.box(-0.45, 0.7, -0.6, 0.45, 1.15, 2.0, 'paint#b82a1c', { bottom: true }).box(-0.4, 1.15, 0.7, 0.4, 1.55, 1.95, 'paint#b82a1c');
    b.cyl(0.25, 1.5, 1.2, 0.06, 0.06, 0.9, 'metal#333333');
    for (const s of [-1, 1]) b.box(s * 1.0 - 0.18, 1.35, -0.85, s * 1.0 + 0.18, 1.55, 0.25, 'paint#b82a1c');
    b.beam(V(0, 0.75, -0.8), V(0, 0.75, -1.8), 0.12, 'metal#444444');
    b.box(-1.05, 0.75, -4.4, 1.05, 0.9, -1.8, 'paint#2a5a8a', { bottom: true });
    for (const s of [-1, 1]) { b.box(s * 1.05 - 0.04, 0.9, -4.4, s * 1.05 + 0.04, 1.35, -1.8, 'paint#2a5a8a'); b.at(s * 1.05, 0, -3.4, HALF_PI, () => wheel(b, 0, 0.45, 0, 0.45, { w: 0.18, spokes: 6 })); }
    const r = rng(41);
    for (let i = 0; i < 46; i++) ball(b, (r() - 0.5) * 1.8, 1.25 + r() * 0.35, -4.2 + r() * 2.2, 0.17, 0.15, 0.17, `paint${pick(r, ['#e8b822', '#d89a1a', '#c8c43a'])}`, { seg: 7, rings: 5 });
  });
  make('drying', (b) => {
    const r = rng(44);
    // apricots and grapes spread on cloths to dry, strings of peppers on the wall
    b.box(-4, -0.5, -2.6, 4, 2.6, -2.3, 'stone#d0a87c');
    for (let k = 0; k < 3; k++) { b.quad(V(-3.6 + k * 2.6, 0.05, 0.8), V(-1.4 + k * 2.6, 0.05, 0.8), V(-1.4 + k * 2.6, 0.05, -1.4), V(-3.6 + k * 2.6, 0.05, -1.4), 'fabric#e8e0cc'); for (let i = 0; i < 60; i++) ball(b, -3.5 + k * 2.6 + r() * 2.0, 0.09, -1.3 + r() * 2.0, 0.055, 0.035, 0.055, `paint${[pick(r, ['#e8861a', '#f0a020']), pick(r, ['#4a1c2a', '#6a2a34']), pick(r, ['#c82a18', '#a81c10'])][k]}`, { seg: 5, rings: 3 }); }
    for (let x = -3.4; x < 3.6; x += 0.62) for (let i = 0; i < 9; i++) ball(b, x + (r() - 0.5) * 0.12, 2.3 - i * 0.12, -2.22, 0.045, 0.1, 0.045, 'paint#b01c10', { seg: 5, rings: 3 });
  });

  const populate = (f) => {
    for (let s = f.s0; s < f.s0 + f.length; s += 1) {
      const seg = f.segmentAt(s), id = seg.id, pave = f.half + seg.pavement;
      if (id === 'goreme' && s % 11 === 5) for (const side of [-1, 1]) {
        const d = side * (pave + 4.6 + f.rnd() * 2);
        if (!f.free(s, d, 4)) { /* an event stands here */ } else if (f.rnd() < 0.62) { f.put(`cp_house${(f.rnd() * 3) | 0}`, s, d, { face: 'road', rot: (f.rnd() - 0.5) * 0.3, y: f.roadY(s) - 0.1, scale: [1, 0.82 + f.rnd() * 0.3, 1] }); f.reserve(s - 5, s + 5, d - 4.5, d + 4.5); }
        else { f.put(`cp_cone${[2, 1, 2, 2, 0][(f.rnd() * 5) | 0]}`, s, d + side * 2.5, { face: 'road', y: f.roadY(s) - 0.5, rot: (f.rnd() - 0.5) * 0.8, scale: 0.75 + f.rnd() * 0.35 }); f.reserve(s - 5, s + 5, d - 4, d + 4); }
      }
      // chimneys: crowding behind the houses in town, standing free in the valleys
      const dens = { goreme: [14, 22, 46], valley: [15, 14, 62], launch: [46, 60, 120], river: [60, 70, 140], uchisar: [26, 30, 90] }[id];
      if (dens && s % dens[0] === 3) for (const side of [-1, 1]) {
        if (id === 'river' && side < 0) continue;
        const d = side * (f.half + dens[1] + f.rnd() * (dens[2] - dens[1])), k = (f.rnd() * 4) | 0;
        if (f.free(s, d, 7)) f.put(`cp_cone${k}`, s, d, { y: f.groundY(s, d) - 0.3, rot: (f.rnd() - 0.5) * 1.4 + (side > 0 ? -HALF_PI : HALF_PI), scale: 0.65 + f.rnd() * 0.6 });
      }
      if (id === 'valley' && s % 38 === 17) for (const side of [-1, 1]) { const d = side * (f.half + 74 + f.rnd() * 20); if (f.rnd() < 0.75) f.put('cp_cliff', s, d, { face: 'road', y: f.groundY(s, d) - 1.5 - f.rnd() * 3, rot: (f.rnd() - 0.5) * 0.5, scale: [0.7 + f.rnd() * 0.5, 0.6 + f.rnd() * 0.8, 1] }); }
      // the rim of the next valley closes the launch field, well beyond the balloons
      if (id === 'launch' && s % 44 === 17) for (const side of [-1, 1]) { const d = side * (f.half + 132 + f.rnd() * 46); f.put('cp_rim', s, d, { face: 'road', y: f.groundY(s, d) - 2.5 - f.rnd() * 3, rot: (f.rnd() - 0.5) * 0.6, scale: [1.05 + f.rnd() * 0.3, 0.55 + f.rnd() * 0.6, 1] }); }
      if (id === 'launch' && s % 6 === 2) for (let i = 0; i < 3; i++) { const d = (f.rnd() < 0.5 ? -1 : 1) * (f.half + 6 + f.rnd() * 30); if (noise(s / 40, d / 20) > 0.55 && f.free(s, d, 1.5)) f.put('cp_pumpkin', s + i * 2, d, { y: f.groundY(s + i * 2, d), rot: f.rnd() * 6 }); }
    }
  };

  // balloons lifting off the field beside the road
  const ascend = (f, list) => {
    const meshes = list.map(([name, ds, d, h]) => ({ m: liveMesh(f, parts, name, f.at + ds, d, f.groundY(f.at + ds, d) + h), y: f.groundY(f.at + ds, d) + h }));
    let t0 = null;
    return { update: ({ t }) => { t0 ??= t; meshes.forEach((q, i) => { q.m.position.y = q.y + Math.min(60, (t - t0) * (0.35 + i * 0.12)) + 0.5 * Math.sin(t * 0.5 + i * 2); q.m.rotation.y = t * 0.02 * (i % 2 ? 1 : -1); }); } };
  };

  const events = {
    cavehotel(f) { f.put('cp_house2', f.at, f.half + 9, { face: 'road', y: f.roadY(f.at) - 0.1 }); f.put('cp_cone0', f.at, f.half + 17, { face: 'road', y: f.roadY(f.at) - 0.5, scale: 1.15 }); },
    carpets: placer('cp')('carpets', 3.6, 1),
    teagarden: placer('cp')('teagarden', 3.6, -1),
    dondurma: placer('cp')('dondurma', 2.2, 1),
    gozleme: placer('cp')('gozleme', 3.0, -1),
    village_mosque: (f) => { f.put('cp_mosque', f.at, f.half + 16, { face: 'road', y: f.roadY(f.at) - 0.2 }); },
    pottree: placer('cp')('pottree', 4.2, 1),
    camels: placer('cp')('camels', 5, -1),
    pasabag: (f) => { f.put('cp_pasabag', f.at, f.half + 26, { face: 'road', y: f.groundY(f.at, f.half + 26) - 0.2 }); f.put('cp_pasabag', f.at + 40, -(f.half + 36), { face: 'road', y: f.groundY(f.at + 40, -(f.half + 36)) - 0.3, scale: 0.8 }); },
    lofts: (f) => { const d = -(f.half + 30); f.put('cp_cliff', f.at, d, { face: 'road', y: f.groundY(f.at, d) - 1 }); },
    horses: (f) => { const d = f.half + 11; f.put('cp_horses', f.at, d, { face: 'road', y: f.groundY(f.at, d) }); },
    launch(f) {
      f.put('cp_landingsign', f.at - 6, f.half + 4, { face: 'driver', y: f.roadY(f.at) - 0.1 });
      f.put('cp_inflate', f.at + 14, f.half + 22, { rot: -0.4, y: f.groundY(f.at + 14, f.half + 22) });
      f.put('cp_inflate', f.at + 40, -(f.half + 26), { rot: 0.7, y: f.groundY(f.at + 40, -(f.half + 26)) });
      return ascend(f, [['cp_balloonA', 30, f.half + 44, 0.2], ['cp_balloonB', 66, -(f.half + 52), 3], ['cp_balloonC', 100, f.half + 26, 8]]);
    },
    liftoff(f) { return ascend(f, [['cp_balloonC', 0, -(f.half + 34), 6], ['cp_balloonA', 45, f.half + 58, 18], ['cp_balloonB', 90, -(f.half + 72), 30]]); },
    pumpkins: (f) => { const d = f.half + 7; f.put('cp_tractor', f.at, d, { face: 'along', y: f.groundY(f.at, d) }); for (let i = 0; i < 40; i++) { const s = f.at - 16 + f.rnd() * 36, dd = f.half + 9 + f.rnd() * 14; f.put('cp_pumpkin', s, dd, { y: f.groundY(s, dd), rot: f.rnd() * 6 }); } },
    pottery: placer('cp')('pottery', 3.8, 1),
    drying: placer('cp')('drying', 3.6, -1),
    serai: (f) => { f.put('cp_serai', f.at, f.half + 30, { face: 'road', y: f.roadY(f.at) - 0.2 }); },
    uchisar: (f) => { const d = -(f.half + 82), s = f.at + 30; f.put('cp_uchisar', s, d, { face: 'road', y: f.groundY(s, d) - 1.5, scale: 1.15 }); },
  };

  return {
    parts, populate, events,
    backdrop(b) {
      // Mount Erciyes under snow, and the flat-topped pink and white tuff tables around the valleys
      const volcano = (x, z) => { const az = Math.atan2(z, x) / b.DEG, u = Math.abs(((az + 62 + 540) % 360) - 180) / 24; return u < 1 ? 430 * Math.pow(1 - u, 1.5) * (0.85 + 0.25 * b.ridged(x / 160, z / 160)) : 0; };
      b.range({ r0: 2200, r1: 2900, na: 900, nr: 30, height: (x, z, th, t) => b.crest(t, x, z) * volcano(x, z) }, { rock: '#6a6470', rock2: '#7c7480', snow: '#f2f0f6', snowLine: 175, snowAmt: 1, streak: 0.9, haze: 0.5, bump: 0.8, mist: 0.6 }, -34);
      for (const [r0, r1, h, haze, order, seed] of [[880, 1100, 66, 0.2, -22, 1], [1300, 1650, 105, 0.42, -26, 6]]) {
        b.range({ r0, r1, na: 1080, nr: 20, height: (x, z, th, t) => { const mesa = b.step(-0.05, 0.22, b.fbm(x / 330 + seed, z / 330)); const flute = 0.86 + 0.2 * b.ridged(x / 34, z / 34); return b.crest(t, x, z) * b.sunGap(th, 0.4) * h * (0.14 + 0.86 * mesa) * flute; } },
          { rock: '#d0aa88', rock2: '#e8d4b4', veg: '#8a7a4a', vegLine: 14, vegAmt: 0.7, strata: 0.8, haze, bump: 1.0, mist: 0.35 }, order);
      }
    },
    setNight() {},
  };
}

// gentle dry country that lifts into valley rims
const CP_ROLL = hills({ amp: 13, from: 20, reach: 75, scale: 95, rise: 9 });
const CP_FLAT = hills({ amp: 7, from: 55, reach: 130, scale: 140, rise: 6 });

const CAPPADOCIA = {
  id: 'tr-cappadocia', country: 'Thổ Nhĩ Kỳ', name: 'Cappadocia', flag: '🇹🇷', continent: 'middle-east', leftHand: false,
  blurb: 'Khinh khí cầu bay lên lúc bình minh giữa những ống khói cổ tích ở Göreme',
  kind: ['desert', 'canyon', 'village', 'monument'], season: 'autumn',
  road: { lanes: 2, laneWidth: 3.1, shoulder: 0.4, surface: 'asphalt', bend: 0.7, markings: { centre: 'dashed-white', edge: 'white' }, height: (s) => 7 + 1.5 * Math.sin(s / 310) - 3.5 * smooth(3900, 4300, s) * (1 - smooth(4900, 5300, s)) },
  water: { level: 0, color: '#8a5a3c', mix: 0.75, waves: 0.14 },
  times: { dawn: 7, sunset: 3, day: 2, night: 1 },
  weather: { clear: 7, overcast: 1.5, rain: 0.4, storm: 0, snow: 0.3, fog: 0.6 },
  air: { tint: '#e4c4ac', mix: 0.11, near: 240, far: 1400 },
  life: [],
  traffic: {
    density: 0.35,
    mix: { hatch: 4, sedan: 4, suv: 2, minivan: 3, van: 2, pickup: 1, boxtruck: 0.6, bus: 1.2, moto: 0.6, scooter: 0.5 },
  },
  people: { density: 0.45, dress: ['quần şalvar và khăn trùm hoa', 'sơ mi và mũ lưỡi trai', 'áo khoác nhẹ', 'đồ du khách'], activities: ['làm gốm', 'dệt thảm', 'cán gözleme', 'uống çay chơi tavla', 'thu hoạch bí lấy hạt', 'chuẩn bị khinh khí cầu'] },
  signs: { style: 'vienna', lang: 'tr', name: 'GÖREME', alt: 'Nevşehir', board: { bg: '#1c4f9c' } },
  authentic: {
    cavehotel: 'Khách sạn hang đục trong đá túp, sân thượng trải kilim',
    carpets: 'Thảm và kilim dệt tay treo bán ở Göreme',
    teagarden: 'Quán çay ly hoa tulip và bàn cờ tavla',
    dondurma: 'Kem dẻo Maraş và màn trêu khách bằng que dài',
    gozleme: 'Phụ nữ cán bánh gözleme nướng trên chảo sac',
    village_mosque: 'Thánh đường làng bằng đá vàng với một tháp minaret mảnh',
    balloons: 'Khinh khí cầu Cappadocia bay mỗi sáng sớm lặng gió',
    launch: 'Bãi phóng khinh khí cầu: quạt thổi, lửa đốt, đội mặt đất',
    liftoff: 'Khinh khí cầu vừa rời mặt đất ngay bên đường',
    pottree: 'Cây treo bình gốm và mắt xanh nazar trừ tà bên rìa thung lũng',
    camels: 'Lạc đà cho khách chụp ảnh ở Göreme',
    pasabag: 'Paşabağ, thung lũng Thầy Tu với ống khói nhiều đầu đội mũ bazan',
    lofts: 'Vách đá đục tổ chim bồ câu lấy phân bón vườn',
    horses: 'Cappadocia nghĩa là xứ của những con ngựa đẹp',
    pumpkins: 'Mùa thu nông dân bổ bí lấy hạt trên đồng Nevşehir',
    pottery: 'Avanos làm gốm từ đất sét đỏ sông Kızılırmak trên bàn xoay đạp chân',
    drying: 'Phơi mơ, nho và ớt để dành mùa đông',
    serai: 'Sarıhan, quán trọ thương đoàn Seljuk trên Con đường Tơ lụa gần Avanos',
    uchisar: 'Lâu đài đá Uçhisar, điểm cao nhất vùng, đục đầy hang',
    birds: 'Bồ câu của thung lũng Bồ Câu',
  },
  route: {
    length: 6200, limit: 50,
    zones: [{ from: 0, limit: 35 }, { from: 1300, limit: 50 }, { from: 4000, limit: 40 }, { from: 5000, limit: 55 }],
    blend: 110,
    segments: [
      { at: 0, id: 'goreme', name: 'Phố hang Göreme', pavement: 2.4, kerb: '#d8c098', terrain: sides(hills({ amp: 7, from: 24, reach: 70, scale: 90, rise: 8 })),
        ground: { pave: ['paving', [1.2, 0.98, 0.74]], verge: ['sand', [1.1, 0.94, 0.72]], land: ['sand', [1.14, 0.96, 0.72]] },
        plants: [
          { kind: 'cp_poplarG', per100: 3, d: [18, 40], scale: [0.7, 1.1] },
          { kind: 'broad', per100: 4, d: [16, 50], h: [4, 7], tints: ['#d8c050', '#a8b060', '#c89040'] },
          { kind: 'cp_dry', per100: 14, d: [14, 40], scale: [0.6, 1.2] },
        ] },
      { at: 1300, id: 'valley', name: 'Thung lũng Paşabağ', pavement: 0, verge: 2,
        terrain: sides(CP_ROLL),
        ground: { verge: ['sand', [1.16, 0.96, 0.72]], land: ['sand', [1.2, 1.02, 0.76]], rock: { above: 9, tint: [1.45, 1.2, 0.92] } },
        plants: [
          { kind: 'cp_vine', per100: 48, d: [6, 34], scale: [0.7, 1.1], bias: 1 },
          { kind: 'cp_dry', per100: 40, d: [5, 60], scale: [0.6, 1.4], bias: 1 },
          { kind: 'grass', per100: 170, d: [4.4, 26], h: [0.2, 0.55], tint: '#d8c078' },
          { kind: 'bush', per100: 10, d: [9, 50], h: [0.7, 1.6], tints: ['#b8a860', '#98a060', '#c89048'] },
          { kind: 'broad', per100: 3, d: [14, 70], h: [3, 6], tints: ['#d8b840', '#c88830'] },
          { kind: 'cp_poplarG', per100: 2, d: [30, 70], scale: [0.7, 1] },
        ] },
      { at: 2700, id: 'launch', name: 'Bãi khinh khí cầu lúc bình minh', pavement: 0, verge: 2,
        terrain: sides(CP_FLAT),
        ground: { verge: ['sand', [1.12, 0.94, 0.7]], land: ['soil', [1.3, 1.08, 0.8]] },
        plants: [
          { kind: 'grass', per100: 90, d: [4.4, 40], h: [0.2, 0.5], tint: '#d8c078', bias: 1 },
          { kind: 'cp_dry', per100: 24, d: [6, 70], scale: [0.6, 1.2], bias: 1 },
          { kind: 'cp_poplarG', per100: 5, d: [56, 90], scale: [0.8, 1.2] },
        ] },
      { at: 4000, id: 'river', name: 'Avanos bên sông Đỏ Kızılırmak', pavement: 2.2, kerb: '#d0b088', verge: 1.4,
        terrain: sides(river({ from: 11, width: 62, depth: 2.4, bank: 1.6, far: 6 }), hills({ amp: 5, from: 40, reach: 120, rise: 6 })),
        ground: { pave: ['paving', [1.15, 0.92, 0.7]], verge: ['sand', [1.05, 0.88, 0.66]], land: ['sand', [1.1, 0.92, 0.68]], shore: ['soil', [1.1, 0.78, 0.55]] },
        plants: [
          { kind: 'broad', per100: 12, d: [7.4, 10], side: 'left', h: [5, 8], tints: ['#c8c858', '#98ac58', '#d8a840'] },
          { kind: 'cp_poplarG', per100: 6, d: [76, 100], side: 'left', scale: [0.8, 1.3] },
          { kind: 'cp_poplar', per100: 7, d: [78, 130], side: 'left', scale: [0.8, 1.2] },
          { kind: 'broad', per100: 14, d: [80, 140], side: 'left', h: [5, 9], tints: ['#a8b058', '#c89838'] },
          { kind: 'grass', per100: 50, d: [6, 12], side: 'left', h: [0.4, 0.9], tint: '#c8b868', wet: true },
        ] },
      { at: 5000, id: 'uchisar', name: 'Đường lên Uçhisar', pavement: 0, verge: 2,
        terrain: sides(hills({ amp: 8, from: 24, reach: 90, scale: 90, rise: 3 }), hills({ amp: 10, from: 20, reach: 80, scale: 110, rise: 8 })),
        ground: { verge: ['sand', [1.16, 0.96, 0.72]], land: ['sand', [1.18, 1.0, 0.76]], rock: { above: 9, tint: [1.45, 1.18, 0.9] } },
        plants: [
          { kind: 'cp_vine', per100: 26, d: [7, 30], scale: [0.7, 1], bias: 1 },
          { kind: 'cp_dry', per100: 30, d: [5, 60], scale: [0.6, 1.3] },
          { kind: 'grass', per100: 70, d: [4.4, 18], h: [0.2, 0.45], tint: '#d8c078' },
          { kind: 'cp_poplarG', every: 24, d: [6.4, 6.8], side: 'right', scale: [0.75, 0.95] },
          { kind: 'broad', per100: 4, d: [12, 60], h: [3, 6], tints: ['#d8b840', '#b87028'] },
        ] },
    ],
    events: [
      { at: 80, kind: 'balloons', name: 'Trời đầy khinh khí cầu', lead: 900, trail: 500, params: { d: -120, count: 30, height: 110 } },
      { at: 200, span: 16, kind: 'cavehotel', name: 'Khách sạn hang đá', clear: [3, 24] },
      { at: 370, span: 10, kind: 'carpets', name: 'Tiệm thảm kilim', clear: [3, 10] },
      { at: 540, span: 10, kind: 'teagarden', name: 'Quán trà đàn ông chơi tavla', clear: [[-11, -3]] },
      { at: 710, span: 8, kind: 'dondurma', name: 'Kem Maraş', clear: [3, 8] },
      { at: 880, span: 24, kind: 'village_mosque', name: 'Thánh đường làng', lead: 700, clear: [3, 28] },
      { at: 1060, span: 8, kind: 'gozleme', name: 'Bánh gözleme nóng', clear: [[-10, -3]] },
      { at: 1220, span: 10, kind: 'pottree', name: 'Cây treo bình và mắt nazar', clear: [3, 11] },
      { at: 1420, span: 10, kind: 'camels', name: 'Lạc đà chờ khách', clear: [[-13, -3]] },
      { at: 1620, span: 50, kind: 'pasabag', name: 'Ống khói cổ tích Paşabağ', lead: 900, trail: 250, clear: [[18, 40], [-48, -28]] },
      { at: 1850, span: 24, kind: 'lofts', name: 'Vách tổ bồ câu', lead: 600, clear: [[-40, -10]] },
      { at: 2000, kind: 'birds', name: 'Đàn bồ câu', params: { d: -34, count: 30, height: 14, color: '#c8ccd4', size: 0.8 } },
      { at: 2180, span: 20, kind: 'horses', name: 'Trại ngựa', clear: [3, 18] },
      { at: 2370, span: 12, kind: 'pottree', name: 'Cây may mắn bên đường', clear: [3, 11] },
      { at: 2540, span: 8, kind: 'teagarden', name: 'Nghỉ chân uống çay', clear: [[-11, -3]] },
      { at: 2780, span: 110, kind: 'launch', name: 'Bơm khinh khí cầu', lead: 600, trail: 260, clear: [[4, 36], [-40, -6]] },
      { at: 3060, kind: 'balloons', name: 'Khinh khí cầu khắp chân trời', lead: 800, trail: 500, params: { d: 100, count: 34, height: 90 } },
      { at: 3200, span: 90, kind: 'liftoff', name: 'Cất cánh sát bên đường', lead: 500, trail: 260 },
      { at: 3440, span: 24, kind: 'pumpkins', name: 'Thu hoạch bí lấy hạt', clear: [3, 26] },
      { at: 3640, span: 90, kind: 'liftoff', name: 'Sắc màu bay lên', lead: 500, trail: 260 },
      { at: 3840, span: 24, kind: 'pumpkins', name: 'Đồng bí vàng', clear: [3, 26] },
      { at: 4060, span: 12, kind: 'pottery', name: 'Xưởng gốm Avanos', clear: [3, 11] },
      { at: 4230, span: 10, kind: 'drying', name: 'Phơi mơ và ớt', clear: [[-11, -3]] },
      { at: 4400, span: 10, kind: 'pottree', name: 'Sân gốm', clear: [3, 11] },
      { at: 4560, span: 10, kind: 'carpets', name: 'Kilim đỏ', clear: [3, 10] },
      { at: 4740, span: 40, kind: 'serai', name: 'Quán trọ thương đoàn Sarıhan', lead: 900, trail: 250, clear: [3, 48] },
      { at: 4940, span: 10, kind: 'gozleme', name: 'Gözleme ven đường', clear: [[-10, -3]] },
      { at: 5130, span: 10, kind: 'camels', name: 'Lạc đà trên đồi', clear: [[-13, -3]] },
      { at: 5300, span: 24, kind: 'lofts', name: 'Vách đá đục hang', lead: 600, clear: [[-40, -10]] },
      { at: 5520, span: 60, kind: 'uchisar', name: 'Lâu đài đá Uçhisar', lead: 1200, trail: 300, clear: [[-130, -40]] },
      { at: 5720, span: 20, kind: 'horses', name: 'Ngựa dưới chân lâu đài', clear: [3, 18] },
      { at: 5900, kind: 'balloons', name: 'Khí cầu trên thung lũng', lead: 800, trail: 300, params: { d: 90, count: 20, height: 80 } },
      { at: 6060, span: 10, kind: 'drying', name: 'Mái nhà phơi nắng', clear: [[-11, -3]] },
    ],
  },
  init: cappadociaInit,
};

/* ====================================================================================
   ISTANBUL in April: the Bosphorus shore with its wooden yali and ferries, the painted houses of
   Balat, Galata bridge and tower, the old tram, and Sultanahmet among tulips and Judas trees.
   ==================================================================================== */
const LEAD = 'metal#8c96a0';
// masonry washed by floodlights after dark, about as bright as a lit window
const floodlit = (l, c) => ({ l, c, glow: 0.13, glowColor: '#d8a460' });

// a lead-sheeted Ottoman dome on its windowed drum with a gilt alem
function leadDome(b, x, y, z, R, { drum = R * 0.32, windows = Math.round(R * 2.4) + 6, seg = 24, stone = 'stone#d8d0c0' } = {}) {
  if (drum > 0.05) {
    turned(b, x, y, z, [[R * 1.04, 0], [R * 1.04, drum * 0.85], [R * 1.1, drum * 0.9], [R * 1.02, drum]], stone, { seg });
    for (let i = 0; i < windows; i++) b.at(x, y, z, (i / windows) * TAU, () => { const w = Math.min(0.9, R * 0.16); b.quad(V(-w / 2, drum * 0.15, R * 1.06), V(w / 2, drum * 0.15, R * 1.06), V(w / 2, drum * 0.7, R * 1.06), V(-w / 2, drum * 0.7, R * 1.06), 'window'); });
  }
  turned(b, x, y + drum, z, [[R * 1.02, 0], [R * 0.98, R * 0.2], [R * 0.88, R * 0.42], [R * 0.68, R * 0.62], [R * 0.42, R * 0.76], [R * 0.16, R * 0.83], [0.02, R * 0.85]], LEAD, { seg, color: (i) => col(i % 2 ? '#848f9a' : '#939da8') });
  const top = y + drum + R * 0.84, a = Math.max(0.12, R * 0.07);
  turned(b, x, top, z, [[a * 1.2, 0], [a * 1.6, a * 1.2], [a * 0.4, a * 2.2], [a, a * 3], [a * 0.3, a * 3.8], [a * 0.7, a * 4.4], [0.01, a * 7]], 'metal#e0b840', { seg: 8 });
}
// pencil minaret with stalactite-carried galleries
function minaretT(b, x, z, h, galleries = 3, r = 1.5, stone = floodlit('stone', '#e2dccc')) {
  b.box(x - r * 1.25, -1, z - r * 1.25, x + r * 1.25, h * 0.14, z + r * 1.25, stone);
  turned(b, x, h * 0.14, z, [[r * 1.15, 0], [r, h * 0.04], [r * 0.82, h * 0.64]], stone, { seg: 14 });
  for (let k = 0; k < galleries; k++) {
    const y = h * (0.42 + (0.34 * k) / Math.max(1, galleries - 1)), rr = r * (0.95 - k * 0.07);
    turned(b, x, y - 1.1, z, [[rr * 0.9, 0], [rr * 1.05, 0.35], [rr * 1.12, 0.45], [rr * 1.3, 0.75], [rr * 1.38, 0.85], [rr * 1.62, 1.1], [rr * 1.62, 1.3], [rr * 1.52, 1.32], [rr * 1.52, 2.2], [rr * 1.6, 2.3], [rr * 0.82, 2.32]], stone, { seg: 16, color: (i, j) => col(j > 6 ? (i % 2 ? '#d8d0bc' : '#c4bcaa') : '#e6e0d0') });
  }
  turned(b, x, h * 0.78, z, [[r * 0.66, 0], [r * 0.64, h * 0.07], [r * 0.8, h * 0.08]], stone, { seg: 14 });
  turned(b, x, h * 0.86, z, [[r * 0.82, 0], [r * 0.5, h * 0.07], [r * 0.14, h * 0.13], [0.06, h * 0.135]], LEAD, { seg: 14 });
  turned(b, x, h * 0.993, z, [[0.12, 0], [0.22, 0.3], [0.05, 0.6], [0.15, 0.9], [0.005, 1.8]], 'metal#e0b840', { seg: 8 });
}

// Sultan Ahmed: the cascade of domes, six minarets and the arcaded forecourt
function blueMosque(b) {
  const st = floodlit('stone', '#cfc9bc'), st2 = floodlit('stone', '#bcb6a8');
  const wall = (x0, x1, y0, y1, z, rows, fill = 'archwindow') => {
    const n = Math.max(1, Math.round((x1 - x0) / 4.2)), w = (x1 - x0) / n, h = (y1 - y0) / rows;
    for (let j = 0; j < rows; j++) for (let i = 0; i < n; i++) archBay(b, { x0: x0 + i * w, x1: x0 + (i + 1) * w, y0: y0 + j * h, y1: y0 + (j + 1) * h, z, type: 'pointed', w: w * 0.5, sill: y0 + j * h + h * 0.18, apex: y0 + (j + 1) * h - h * 0.14, depth: 0.5, wall: st, fill, trim: st2, trimW: 0.18, seg: 8 });
  };
  // prayer hall block
  wall(-27, 27, 0, 15, 0, 3);
  for (const s of [-1, 1]) b.at(s * 27, 0, -26, s * HALF_PI, () => wall(-26, 26, 0, 15, 0, 3));
  b.box(-27, -2, -52, 27, 0, 0, st2);
  b.box(-27.4, 15, -52.4, 27.4, 15.8, 0.4, st2);
  // stepped upper body, the four half domes, weight towers and the great dome
  b.box(-19, 15.8, -45, 19, 21.5, -7, st);
  for (const x of [-22, 22]) for (const z of [-5, -47]) { b.box(x - 4, 15.8, z - 4, x + 4, 17.5, z + 4, st); leadDome(b, x, 17.5, z, 4.2, { seg: 16 }); }
  for (const [x, z] of [[0, -9], [0, -43], [-17, -26], [17, -26]]) leadDome(b, x, 20, z, 9.4, { drum: 2.6, seg: 24 });
  for (const [x, z] of [[-10, -11], [10, -11], [-10, -41], [10, -41], [-16, -17], [16, -17], [-16, -35], [16, -35]]) leadDome(b, x, 18, z, 3.6, { drum: 1.4, seg: 14 });
  b.box(-12.5, 21.5, -38.5, 12.5, 27.5, -13.5, st);
  for (const x of [-13, 13]) for (const z of [-13, -39]) { turned(b, x, 21.5, z, [[2.6, 0], [2.5, 9], [2.8, 9.4], [2.4, 9.8]], st, { seg: 8 }); leadDome(b, x, 31.3, z, 2.6, { drum: 0, seg: 12 }); }
  leadDome(b, 0, 27.5, -26, 12.4, { drum: 4.6, seg: 40 });
  // forecourt: arcade with a line of little domes, the gate in the middle
  wall(-27, -5, 0, 8.6, 34, 1, 'lattice#8a8478'); wall(5, 27, 0, 8.6, 34, 1, 'lattice#8a8478');
  b.box(-5, -1, 31, -3.4, 12.6, 35, st).box(3.4, -1, 31, 5, 12.6, 35, st);
  archBay(b, { x0: -3.4, x1: 3.4, y0: 0, y1: 12.6, z: 34.6, type: 'pointed', w: 5.2, sill: 0.02, apex: 10.6, depth: 1.8, wall: st, fill: 'door#6a4a24', trim: st2, trimW: 0.35 });
  leadDome(b, 0, 12.6, 32.6, 3.0, { drum: 1.0, seg: 16 });
  for (const s of [-1, 1]) { b.at(s * 27, 0, 17, s * HALF_PI, () => wall(-17, 17, 0, 8.6, 0, 1, 'lattice#8a8478')); b.box(s * 27 - 0.9, -1, 0, s * 27 + 0.9, 8.6, 34, st); }
  for (let x = -24; x <= 24; x += 4.4) if (Math.abs(x) > 4.5) leadDome(b, x, 8.6, 32, 2.0, { drum: 0.4, windows: 0, seg: 12 });
  for (const x of [-25, 25]) for (let z = 4; z < 30; z += 4.6) leadDome(b, x, 8.6, z, 2.0, { drum: 0.4, windows: 0, seg: 12 });
  b.box(-27.3, 8.6, 33.4, -5, 9.1, 34.4, st2).box(5, 8.6, 33.4, 27.3, 9.1, 34.4, st2);
  // six minarets: four with three galleries at the corners of the hall, two shorter at the court
  for (const x of [-29, 29]) for (const z of [1, -53]) minaretT(b, x, z, 64, 3, 1.6);
  for (const x of [-29, 29]) minaretT(b, x, 35, 54, 2, 1.45);
}

// Hagia Sophia: the broad shallow dome on its rose-ochre mass with four unequal minarets
function hagia(b) {
  const w = floodlit('plaster', '#c88a72'), w2 = floodlit('plaster', '#b87a64'), trim = 'stone#d8c8b0';
  b.box(-30, -2, -46, 30, 13, 0, w);
  for (let x = -26; x <= 26; x += 5.2) for (const y of [2.5, 7.8]) archBay(b, { x0: x - 1.6, x1: x + 1.6, y0: y - 0.6, y1: y + 3.4, z: 0.05, type: 'round', w: 1.8, sill: y, apex: y + 2.8, depth: 0.35, wall: w, fill: 'archwindow', trim, trimW: 0.12, seg: 8 });
  for (const x of [-21, -7, 7, 21]) { b.box(x - 2.6, -2, -0.5, x + 2.6, 17, 4, w2); b.pyramid(x, 17, 1.7, 5.4, 4.8, 2.0, LEAD); }
  b.box(-30.4, 13, -46.4, 30.4, 13.7, 0.4, trim);
  b.box(-21, 13.7, -40, 21, 22, -6, w);
  for (let x = -16; x <= 16; x += 4) b.quad(V(x - 1, 16, -5.96), V(x + 1, 16, -5.96), V(x + 1, 20, -5.96), V(x - 1, 20, -5.96), 'window');
  for (const x of [-18, 18]) leadDome(b, x, 21, -23, 9, { drum: 1.2, seg: 22, stone: w });
  for (const [x, z] of [[-15, -11], [15, -11], [-15, -35], [15, -35]]) leadDome(b, x, 20.5, z, 4.6, { drum: 1, seg: 14, stone: w });
  b.box(-13, 22, -35, 13, 25.5, -11, w);
  leadDome(b, 0, 25.5, -23, 13.4, { drum: 3.4, seg: 40, stone: w });
  minaretT(b, -34, 0, 56, 1, 1.9, floodlit('brick', '#a85c44')); minaretT(b, 34, 0, 58, 1, 1.5); minaretT(b, -34, -46, 58, 1, 1.5); minaretT(b, 34, -46, 58, 1, 1.5);
}

// Ortakoy: the little baroque mosque at the water's edge with two slender minarets
function ortakoy(b) {
  const st = floodlit('stone', '#e8dcc4'), tr = floodlit('stone', '#f4ecd8');
  b.box(-10, -3, -12, 10, 0.4, 7, 'stone#c8bca4');
  for (const [ry, x, z] of [[0, 0, 0], [HALF_PI, 6.5, -5.5], [-HALF_PI, -6.5, -5.5]]) b.at(x, 0.4, z, ry, () => {
    for (let i = 0; i < 3; i++) archBay(b, { x0: -6.5 + i * 13 / 3, x1: -6.5 + (i + 1) * 13 / 3, y0: 0, y1: 11, z: 0, type: 'round', w: 2.7, sill: 1.4, apex: 9.4, depth: 0.5, wall: st, fill: 'archwindow', trim: tr, trimW: 0.25 });
    for (let i = 0; i <= 3; i++) turned(b, -6.5 + i * 13 / 3, 0, 0.2, [[0.45, 0], [0.34, 0.6], [0.3, 9.6], [0.48, 10.2], [0.5, 11]], tr, { seg: 8 });
    b.box(-6.9, 11, -0.3, 6.9, 11.7, 0.5, tr);
    for (let i = 0; i < 20; i++) b.beam(V(-6.6 + i * 0.695, 11.7, 0.3), V(-6.6 + i * 0.695, 12.6, 0.3), 0.16, tr);
    b.box(-6.8, 12.6, 0.1, 6.8, 12.85, 0.5, tr);
  });
  b.box(-6.5, 0.4, -11.2, 6.5, 11.4, -11, st);
  b.box(-5.6, 11.7, -10.6, 5.6, 13, -0.6, st);
  leadDome(b, 0, 13, -5.6, 5.4, { drum: 2.6, seg: 24, stone: st });
  for (const x of [-5.8, 5.8]) for (const z of [-0.4, -10.8]) { turned(b, x, 13, z, [[0.9, 0], [0.8, 1.4], [0.2, 2.1]], st, { seg: 8 }); leadDome(b, x, 14.9, z, 0.8, { drum: 0, seg: 8 }); }
  for (const x of [-9, 9]) minaretT(b, x, 3.5, 34, 1, 0.85, floodlit('stone', '#ece2cc'));
}

function galataTower(b) {
  const st = floodlit('stone', '#c4ac8c'), dk = floodlit('stone', '#9c8468');
  turned(b, 0, -2, 0, [[9.4, 0], [8.8, 4], [8.2, 6], [8.0, 36], [8.4, 37]], st, { seg: 30 });
  for (let k = 0; k < 6; k++) for (let i = 0; i < 9; i++) b.at(0, 4 + k * 5.2, 0, (i / 9) * TAU + k * 0.35, () => { b.quad(V(-0.42, 0, 8.22 - k * 0.012), V(0.42, 0, 8.22 - k * 0.012), V(0.42, 1.5, 8.22 - k * 0.012), V(-0.42, 1.5, 8.22 - k * 0.012), 'window'); b.box(-0.62, 1.5, 7.9, 0.62, 1.78, 8.3, dk); });
  turned(b, 0, 35, 0, [[8.4, 0], [9.3, 0.8], [9.4, 1.6], [8.4, 1.8]], dk, { seg: 30 });
  turned(b, 0, 36.6, 0, [[7.7, 0], [7.7, 8.6]], st, { seg: 30 });
  for (let i = 0; i < 14; i++) b.at(0, 37.6, 0, (i / 14) * TAU, () => { archBay(b, { x0: -1.6, x1: 1.6, y0: 0, y1: 5.4, z: 7.76, type: 'round', w: 1.9, sill: 0.6, apex: 4.6, depth: 0.3, wall: st, fill: 'archwindow', trim: dk, trimW: 0.18, seg: 8 }); });
  // the open gallery people walk round, and the cone
  turned(b, 0, 45.2, 0, [[7.8, 0], [9.0, 0.5], [9.0, 0.7], [7.0, 0.8]], dk, { seg: 30 });
  for (let i = 0; i < 40; i++) { const a = (i / 40) * TAU; b.beam(V(Math.sin(a) * 8.9, 45.9, Math.cos(a) * 8.9), V(Math.sin(a) * 8.9, 47, Math.cos(a) * 8.9), 0.11, 'metal#4a4a4c'); b.beam(V(Math.sin(a) * 8.9, 47, Math.cos(a) * 8.9), V(Math.sin(a + TAU / 40) * 8.9, 47, Math.cos(a + TAU / 40) * 8.9), 0.14, 'metal#4a4a4c'); }
  turned(b, 0, 46, 0, [[6.4, 0], [6.4, 4.6], [7.1, 5]], st, { seg: 24 });
  for (let i = 0; i < 16; i++) b.at(0, 46.8, 0, (i / 16) * TAU, () => b.quad(V(-0.8, 0, 6.43), V(0.8, 0, 6.43), V(0.8, 3, 6.43), V(-0.8, 3, 6.43), 'window'));
  turned(b, 0, 51, 0, [[7.2, 0], [5.0, 3.6], [2.5, 7.6], [0.5, 11.4], [0.05, 12.2]], LEAD, { seg: 24 });
  turned(b, 0, 63, 0, [[0.2, 0], [0.5, 0.6], [0.1, 1.2], [0.3, 1.7], [0.01, 3.6]], 'metal#e0b840', { seg: 8 });
}

// Bosphorus wooden mansion standing right over the water, deep eaves and bay windows
function yali(b, v, r) {
  const tone = ['#8a2e24', '#e8e0cc', '#c89a5a', '#8aa0b0'][v], W = [14, 12, 15, 11][v], trim = v === 1 ? 'wood#7a5a40' : 'paint#f2ead8', wall = `wood${tone}`;
  b.box(-W / 2 - 0.6, -3.5, -5.2, W / 2 + 0.6, 0.5, 4.8, 'stone#a89c88');
  for (let fl = 0; fl < 2; fl++) {
    const y = 0.5 + fl * 3.4;
    b.box(-W / 2, y, -4.6, W / 2, y + 3.4, 3.6, wall, { top: false });
    for (let x = -W / 2 + 0.5; x < W / 2 - 0.9; x += 1.45) b.opening(x, y + 0.8, x + 0.85, y + 2.8, 3.61, fl ? 'window' : `shutters${v === 1 ? '#4a6a5a' : '#e8e0cc'}`, { wall, frame: trim, depth: 0.08 });
    for (const s of [-1, 1]) b.at(s * (W / 2 + 0.01), 0, -0.5, s * HALF_PI, () => { for (let x = -3.4; x < 3; x += 1.7) b.opening(x, y + 0.8, x + 0.95, y + 2.7, 0, 'window', { wall, frame: trim, depth: 0.05 }); });
    b.box(-W / 2 - 0.12, y + 3.28, -4.72, W / 2 + 0.12, y + 3.44, 3.72, trim);
  }
  // the central cumba jutting over the water on curved brackets
  const bw = W * 0.34;
  b.box(-bw / 2, 3.9, 3.5, bw / 2, 7.3, 4.9, wall);
  for (let i = 0; i < 3; i++) b.opening(-bw / 2 + 0.3 + i * (bw - 0.6) / 3, 4.6, -bw / 2 + 0.3 + (i + 0.8) * (bw - 0.6) / 3, 6.7, 4.91, 'window', { wall, frame: trim, depth: 0.08 });
  for (const x of [-bw / 2 + 0.25, -bw / 6, bw / 6, bw / 2 - 0.25]) { b.beam(V(x, 3.2, 3.6), V(x, 3.9, 4.5), 0.18, 'wood#5a3e2a'); }
  b.hip(0, 7.3, -0.5, W, 8.4, 2.3, 'tile#a0503a', { over: 0.95 });
  b.hip(0, 7.35, 4.0, bw, 1.8, 0.9, 'tile#a0503a', { over: 0.5 });
  // boathouse arch at water level and the little landing
  archBay(b, { x0: -W / 2, x1: -W / 2 + 3.6, y0: -1.6, y1: 0.45, z: 4.82, type: 'round', w: 3.0, sill: -1.55, apex: 0.25, depth: 0.9, wall: 'stone#a89c88', fill: 'paint#141210' });
  for (const x of [-W / 4, W / 4]) b.box(x - 0.25, 8.2, -2.4, x + 0.25, 10.1, -1.9, 'brick#a86048');
  for (let i = 0; i < 9; i++) ball(b, W / 2 - 0.4 - r() * 2.4, 0.6 + r() * 1.2, 4.0 + r() * 0.5, 0.28, 0.3, 0.2, `leaf${i % 3 ? '#3a6a2c' : '#a860b0'}`, { seg: 6, rings: 4 });
}

// a small shop's window: a lit back wall, its own wares on a ledge (grocer, coffee roaster, baker,
// curio dealer), real joinery
function shopWindow(b, x0, x1, y0, y1, z, kind, r) {
  const wood = 'wood#4a3424', y = y0 + 0.42;
  b.quad(V(x0, y0, z), V(x1, y0, z), V(x1, y1, z), V(x0, y1, z), { l: 'paint', c: '#5a4636', glow: 0.32 });
  for (const h of [y0 + 0.36, y0 + 1.1]) b.box(x0 + 0.05, h, z, x1 - 0.05, h + 0.06, z + 0.16, wood);
  for (const [sy, low] of [[y, true], [y0 + 1.16, false]]) {
    for (let x = x0 + 0.24; x < x1 - 0.2; x += 0.3 + r() * 0.1) {
      const h = 0.18 + r() * 0.24;
      if (kind === 'grocer') turned(b, x, sy, z + 0.09, [[0.085, 0], [0.085, h], [0.05, h + 0.03], [0.055, h + 0.07]], `paint${pick(r, ['#b8382a', '#d8a030', '#4a7a3a', '#d8cdb0', '#2a5a8a'])}`, { seg: 8 });
      else if (kind === 'coffee') {
        turned(b, x, sy, z + 0.09, [[0.07, 0], [0.085, h * 0.3], [0.05, h * 0.75], [0.068, h]], 'metal#c07a48', { seg: 8 });
        b.beam(V(x + 0.05, sy + h * 0.85, z + 0.09), V(x + 0.17, sy + h * 1.15, z + 0.11), 0.022, wood);
      } else if (kind === 'baker') {
        if (low) ball(b, x, sy + 0.07, z + 0.09, 0.14, 0.075, 0.08, `paint${pick(r, ['#c8862e', '#b06a22', '#d89a40'])}`, { seg: 8, rings: 4 });
        else tube(b, Array.from({ length: 11 }, (_, i) => V(x + Math.cos((i / 10) * TAU) * 0.11, sy + 0.14 + Math.sin((i / 10) * TAU) * 0.11, z + 0.08)), Array(11).fill(0.028), 'paint#a86420', { seg: 5, cap: false });
      } else {
        turned(b, x, sy, z + 0.09, [[0.05, 0], [0.09 + r() * 0.03, h * 0.4], [0.03, h * 0.78], [0.055, h]], `paint${pick(r, ['#a8642e', '#2a5a8a', '#d8c8a8', '#7a2a22', '#c09a3a', '#2a6a5a'])}`, { seg: 8 });
        if (!low && r() < 0.7) {
          const ly = y1 - 0.1 - r() * 0.2;
          b.beam(V(x, y1, z + 0.07), V(x, ly, z + 0.07), 0.012, 'paint#2a2420');
          ball(b, x, ly - 0.08, z + 0.07, 0.075, 0.095, 0.06, { l: 'paint', c: pick(r, ['#d8862a', '#b8382a', '#2a8a8a', '#d8b040']), glow: 0.9 }, { seg: 7, rings: 4 });
        }
      }
    }
  }
  b.box(x0 - 0.08, y0 - 0.1, z - 0.02, x1 + 0.08, y0, z + 0.2, wood);
  b.box(x0 - 0.08, y1, z - 0.02, x1 + 0.08, y1 + 0.12, z + 0.2, wood);
  for (let i = 0; i <= 3; i++) { const x = lerp(x0, x1, i / 3), w = i % 3 ? 0.028 : 0.07; b.box(x - w, y0, z + 0.13, x + w, y1, z + 0.19, wood); }
}

// painted terrace house of Balat with its jutting cumba
function balatHouse(b, v, sign, r) {
  const tone = ['#c8584a', '#e0a83a', '#4a8a8a', '#e8d8b0', '#8a5a8a', '#6a9a5a'][v], W = 6, floors = 3 + (v % 2);
  const wall = `plaster${tone}`, trim = v === 3 ? 'paint#8a5a40' : 'paint#f4ecdc';
  b.box(-3, -1.5, -3.4, 3, 0.45, 2.4, 'stone#a09280');
  b.box(-3, 0.45, -3.4, 3, 3.4, 2.4, v % 3 === 0 ? 'stone#c8b498' : wall, { top: false });
  b.opening(-2.4, 0.47, -1.3, 2.7, 2.41, `door${['#3a5a4a', '#6a2a1c', '#2a4a6a'][v % 3]}`, { wall, frame: trim, depth: 0.16, sill: false });
  if (sign) { shopWindow(b, -0.6, 2.7, 0.55, 2.6, 2.43, ['grocer', 'coffee', 'baker', 'curio'][v % 4], r); b.sign(sign, 1.05, 2.98, 2.5, { width: 3.2 }); }
  else for (const x of [-0.5, 1.3]) b.opening(x, 1.3, x + 1.1, 2.7, 2.41, 'lattice#3a2a1c', { wall, frame: trim });
  const H = 3.4 + (floors - 1) * 3;
  b.box(-3, 3.4, -3.4, 3, H, 2.4, wall, { top: false });
  // the gable ends show wherever the row breaks: give them their side windows
  for (const side of [-1, 1]) b.at(side * 3.012, 0, -0.5, side * HALF_PI, () => { for (let fl = 1; fl < floors; fl++) b.opening(-0.5, 4.15 + (fl - 1) * 3, 0.5, 5.65 + (fl - 1) * 3, 0, 'window', { wall, frame: trim, depth: 0.03 }); });
  // no two fronts the same: a jutting bay (narrow, broad or twinned), tall arched windows, or iron balconies
  const bays = [[[-1.9, 1.9]], [[-1.35, 1.35]], [], [[-2.75, 2.75]], [[-2.7, -0.45], [0.45, 2.7]], [[-1.6, 1.6]]][v];
  const bayOn = (fl) => v !== 5 || fl === floors - 1;
  const shut = `shutters${['#3a5a4a', '#6a2a1c', '#2a4a6a', '#5a6a3a', '#3a4a5a', '#7a2a2a'][v]}`;
  for (let fl = 1; fl < floors; fl++) {
    const y = 3.4 + (fl - 1) * 3;
    const here = bayOn(fl) ? bays : [];
    for (const [a, c] of here) {
      b.box(a, y + 0.05, 2.35, c, y + 3, 3.35, wall);
      const n = c - a > 3 ? (c - a > 5 ? 4 : 2) : c - a > 2.4 ? 2 : 1, step = (c - a) / n;
      for (let k = 0; k < n; k++) { const x = a + step * (k + 0.5), ww = Math.min(1.3, step - 0.4); b.opening(x - ww / 2, y + 0.75, x + ww / 2, y + 2.45, 3.36, 'window', { wall, frame: trim, depth: 0.1 }); }
      for (const [x, s] of [[a, -1], [c, 1]]) b.quad(V(x + s * 0.01, y + 0.75, s > 0 ? 3.15 : 2.55), V(x + s * 0.01, y + 0.75, s > 0 ? 2.55 : 3.15), V(x + s * 0.01, y + 2.45, s > 0 ? 2.55 : 3.15), V(x + s * 0.01, y + 2.45, s > 0 ? 3.15 : 2.55), 'window');
      if (fl === 1 || v === 5) for (const x of [a + 0.25, c - 0.25]) { b.beam(V(x, y - 0.45, 2.38), V(x, y + 0.05, 3.0), 0.16, 'wood#4a3424'); b.box(x - 0.1, y - 0.18, 2.4, x + 0.1, y + 0.02, 3.2, 'wood#4a3424'); }
    }
    if (!here.length) for (const x of [-1.95, 0, 1.95]) {
      // flat fronts: tall arched windows behind louvred shutters, a shallow iron balcony in the middle
      archBay(b, { x0: x - 0.85, x1: x + 0.85, y0: y + 0.4, y1: y + 2.8, z: 2.42, type: 'round', w: 0.95, sill: y + 0.6, apex: y + 2.55, depth: 0.06, wall, fill: (fl + Math.round(x)) % 3 ? 'window' : shut, trim, trimW: 0.1, seg: 8 });
      if (x === 0) { b.box(-1.1, y + 0.42, 2.4, 1.1, y + 0.52, 3.05, 'stone#c8bca8', { bottom: true }); b.railing(V(-1.05, y + 0.52, 3.0), V(1.05, y + 0.52, 3.0), 0.85, 'metal#2c2c30', { gap: 0.13 }); }
    } else for (const x of [-2.75, 2.15]) if (!here.some(([a, c]) => x + 0.6 > a && x < c)) b.opening(x, y + 0.85, x + 0.6, y + 2.35, 2.41, 'window', { wall, frame: trim, depth: 0.08 });
    b.box(-3.04, y - 0.06, 2.3, 3.04, y + 0.08, 2.5, trim);
  }
  if (v === 2 || v === 5) {
    b.box(-3.08, H, -3.4, 3.08, H + 0.22, 2.6, trim);
    parapet(b, -3, 3, H + 0.22, 2.45, { mat: wall, trim, merlon: false, h: 0.6 });
  } else if (v === 1 || v === 4) {
    // the gable end turned to the lane, with its own little window
    b.tri(V(-3, H, 2.4), V(3, H, 2.4), V(0, H + 1.5, 2.4), wall);
    b.tri(V(3, H, -3.4), V(-3, H, -3.4), V(0, H + 1.5, -3.4), wall);
    for (const s of [-1, 1]) {
      b.quad(V(s * 3.25, H - 0.08, 2.75), V(s * 3.25, H - 0.08, -3.6), V(0, H + 1.62, -3.6), V(0, H + 1.62, 2.75), 'tile#a85438', { double: true });
      b.beam(V(s * 3.2, H - 0.03, 2.78), V(0, H + 1.66, 2.78), 0.14, trim);
    }
    b.opening(-0.35, H + 0.25, 0.35, H + 0.9, 2.42, 'window', { wall, frame: trim, depth: 0.08, sill: false });
    for (const [a, c] of bays) b.box(a - 0.08, H - 0.02, 2.35, c + 0.08, H + 0.12, 3.45, trim);
  } else {
    for (const [a, c] of bays) b.box(a - 0.08, H, 2.35, c + 0.08, H + 0.14, 3.45, trim);
    b.hip(0, H, -0.5, 6, 5.8, 1.35, 'tile#a85438', { over: 0.35 });
  }
  // the flanks have windows too: houses here stand with lanes and gaps between them
  for (const s of [-1, 1]) b.at(s * 3.012, 0, -0.5, s * HALF_PI, () => {
    for (let fl = 1; fl < floors; fl++) for (const x of [-1.9, 0.7]) b.opening(x, 3.4 + (fl - 1) * 3 + 0.85, x + 0.9, 3.4 + (fl - 1) * 3 + 2.35, 0, 'window', { wall, frame: trim, depth: 0.03 });
  });
  // geraniums, a satellite dish, washing
  for (let i = 0; i < 10; i++) ball(b, -1.4 + (i % 5) * 0.14 + (i > 4 ? 1.8 : 0), 4.2 + (i % 2) * 0.08, 3.46, 0.07, 0.07, 0.07, `leaf${i % 3 ? '#d02a30' : '#3a6a2c'}`, { seg: 5, rings: 3 });
  if (v % 2) { flagLine(b, V(-3, 6.2, 2.5), V(-1.9, 6.1, 3.5), { n: 3, sag: 0.1, size: 0.8, colors: ['#f2ece0', '#e8c870', '#6aa89a', '#d8a8a0'], square: false }); }
  turned(b, 2.2, H + 0.5, 0.8, [[0.01, 0], [0.42, 0.08], [0.45, 0.12]], 'metal#d8d8d8', { seg: 10 });
  if (v % 3 === 1) { const c = 'paint#c87a2a'; ball(b, -1.85, 0.72, 2.75, 0.14, 0.17, 0.22, c, { seg: 8, rings: 5 }); ball(b, -1.85, 0.98, 2.92, 0.1, 0.1, 0.1, c, { seg: 8, rings: 5 }); for (const s of [-1, 1]) b.tri(V(-1.85 + s * 0.09, 1.04, 2.9), V(-1.85 + s * 0.04, 1.06, 2.9), V(-1.85 + s * 0.08, 1.14, 2.9), c); }
}

// the white Bosphorus ferry: two decks, black-banded yellow funnel
function vapur(b, { seed = 3 } = {}) {
  b.hull(0, -0.2, 0, 42, 9, 2.6, 'paint#f2f0ea', { sheer: 1.1, stern: 0.6, seg: 24, rim: 'paint#e8b820', deck: 'wood#8a6a48' });
  for (const s of [-1, 1]) for (let i = 0; i < 22; i++) { const u0 = 0.06 + i * 0.04, u1 = u0 + 0.04, w = (u) => 4.5 * (u < 0.5 ? 0.6 + 0.4 * Math.sin(u * Math.PI) : Math.pow(Math.sin(u * Math.PI), 0.7)); b.beam(V((u0 - 0.5) * 42, 0.25, s * w(u0) * 0.91), V((u1 - 0.5) * 42, 0.25, s * w(u1) * 0.91), 0.5, 'paint#8a1c18'); }
  const deck = (y, x0, x1, hw) => {
    b.box(x0, y, -hw, x1, y + 2.5, hw, 'paint#f4f2ec');
    for (let x = x0 + 0.8; x < x1 - 0.8; x += 1.5) for (const s of [-1, 1]) b.quad(V(s > 0 ? x : x + 1, y + 0.8, s * (hw + 0.02)), V(s > 0 ? x + 1 : x, y + 0.8, s * (hw + 0.02)), V(s > 0 ? x + 1 : x, y + 1.9, s * (hw + 0.02)), V(s > 0 ? x : x + 1, y + 1.9, s * (hw + 0.02)), 'window');
    b.box(x0 - 0.5, y + 2.5, -hw - 0.6, x1 + 0.5, y + 2.65, hw + 0.6, 'paint#e8e4da', { bottom: true });
    for (const s of [-1, 1]) b.railing(V(x0, y + 2.65, s * (hw + 0.5)), V(x1, y + 2.65, s * (hw + 0.5)), 0.9, 'paint#f2f0ea', { gap: 1.1 });
  };
  deck(2.4, -15, 14, 3.6);
  deck(5.05, -11, 9, 2.8);
  b.box(9.2, 5.05, -2, 12.5, 7.4, 2, 'wood#8a5a34');
  for (let i = 0; i < 4; i++) b.quad(V(12.52, 5.9, -1.7 + i * 0.9), V(12.52, 5.9, -1.0 + i * 0.9), V(12.52, 7.0, -1.0 + i * 0.9), V(12.52, 7.0, -1.7 + i * 0.9), 'window');
  for (const x of [-4.5]) { turned(b, x, 7.6, 0, [[1.25, 0], [1.15, 4]], 'paint#e8b820', { seg: 16 }); turned(b, x, 11.6, 0, [[1.18, 0], [1.14, 1.1], [0.95, 1.15]], 'paint#17171a', { seg: 16 }); }
  b.beam(V(8, 7.7, 0), V(8, 13, 0), 0.14, 'paint#e8e4da');
  b.quad(V(-21, 4.4, 0), V(-18.5, 4.4, 0), V(-18.5, 6, 0), V(-21, 6, 0), 'fabric#c8141e', { double: true });
  b.beam(V(-21, 2.6, 0), V(-21, 6.1, 0), 0.09, 'metal#d0d0d0');
  const r = rng(seed);
  for (let i = 0; i < 12; i++) person(b, { x: -13 + i * 2.1 + r(), y: 5.05, z: (i % 2 ? 3.3 : -3.3), ry: i % 2 ? 0 : Math.PI, outfit: 'shirt', top: pick(r, ['#2a3a5a', '#c8322a', '#e8e4da', '#4a6a4a', '#33302c']), bottom: '#2a2a34', head: 'hair', skin: pick(r, SKIN.turk), seed: 40 + i });
}

function fishBoat(b) {
  // the gilded balik-ekmek boat rocking at Eminonu with its grill and fez-capped cooks
  b.hull(0, -0.1, 0, 11, 3.4, 1.1, 'wood#8a3a1c', { sheer: 1.2, stern: 0.4, seg: 16, rim: 'metal#e8b838', deck: 'wood#7a5230' });
  for (let i = 0; i < 16; i++) { const x = -4.6 + i * 0.6; for (const s of [-1, 1]) ball(b, x, 0.72 + 0.14 * Math.sin(i), s * 1.62 * Math.sin(Math.PI * clamp01((x + 5.5) / 11) * 0.9 + 0.1), 0.13, 0.13, 0.05, 'metal#f0c850', { seg: 6, rings: 3 }); }
  for (const x of [-2.6, 2.6]) for (const s of [-1, 1]) b.beam(V(x, 1.0, s * 1.1), V(x, 3.2, s * 1.1), 0.1, 'metal#e8b838');
  b.hip(0, 3.2, 0, 5.8, 2.6, 0.9, 'fabric#b81c1c', { over: 0.45, lift: 0.4, sag: 0.15 });
  turned(b, 0, 4.2, 0, [[0.25, 0], [0.3, 0.3], [0.05, 0.6]], 'metal#e8b838', { seg: 8 });
  b.box(-1.6, 1.0, -0.6, 1.6, 1.75, 0.4, 'metal#8a9098');
  for (let i = 0; i < 9; i++) ball(b, -1.2 + i * 0.3, 1.8, -0.1, 0.09, 0.03, 0.22, 'metal#b0a088', { seg: 6, rings: 3 });
  for (const [x, z] of [[-0.8, -0.95], [0.9, -0.95]]) person(b, { x, y: 1.0, z, outfit: 'kurta', top: '#8a1c24', bottom: '#1c1c22', head: 'cap', headColor: '#a8141c', skin: SKIN.turk[x > 0 ? 1 : 0], hold: true, beard: '#1a1410', seed: 61 + x });
  b.cyl(-0.2, 3.9, 0, 0.001, 0.001, 0.01, 'metal#000000');
}

function tram(b) {
  const red = 'paint#b8161c';
  for (const z of [-2.2, 2.2]) for (const s of [-1, 1]) b.at(s * 0.72, 0, z, 0, () => wheel(b, 0, 0.36, 0, 0.36, { w: 0.16, tyre: 'metal#3a3a3e', spokes: 6 }));
  b.box(-1.1, 0.5, -3.9, 1.1, 1.35, 3.9, red, { bottom: true });
  b.box(-1.11, 1.02, -3.91, 1.11, 1.1, 3.91, 'paint#f0d890');
  for (let i = 0; i <= 7; i++) for (const s of [-1, 1]) b.box(s * 1.08 - 0.04, 1.35, -3.6 + i * 1.03 - 0.07, s * 1.08 + 0.04, 2.55, -3.6 + i * 1.03 + 0.07, red);
  for (const s of [-1, 1]) b.quad(V(s * 1.07, 1.35, s > 0 ? 3.6 : -3.6), V(s * 1.07, 1.35, s > 0 ? -3.6 : 3.6), V(s * 1.07, 2.55, s > 0 ? -3.6 : 3.6), V(s * 1.07, 2.55, s > 0 ? 3.6 : -3.6), 'glass#a8c4d0');
  for (const e of [-1, 1]) {
    grid(b, 8, 6, (i, j) => { const u = (i / 8) * 2 - 1, y = 0.5 + j * 0.36; return V(u * 1.1 * e, y, e * (3.9 + 0.55 * Math.cos(u * HALF_PI))); }, 'paint', { color: (i, j) => col(j >= 3 && j <= 5 && i > 0 && i < 8 ? (i % 3 === 0 ? '#b8161c' : '#8aa8b8') : '#b8161c') });
    ball(b, 0, 0.95, e * 4.5, 0.14, 0.14, 0.08, { l: 'paint', c: '#fff0c0', glow: 2.4 }, { seg: 8, rings: 5 });
  }
  b.box(-1.16, 2.55, -4.2, 1.16, 2.75, 4.2, 'paint#f2ead4', { bottom: true });
  b.box(-0.85, 2.75, -3.2, 0.85, 3.05, 3.2, red);
  b.beam(V(0, 3.05, -0.5), V(0, 4.3, 0.6), 0.07, 'metal#333333').beam(V(0, 4.3, 0.6), V(0, 4.9, -0.2), 0.06, 'metal#333333');
  for (let i = 0; i < 6; i++) person(b, { x: (i % 2 ? 0.55 : -0.55), y: 0.62, z: -2.8 + i * 1.1, ry: i % 2 ? -HALF_PI : HALF_PI, pose: 'sit', outfit: 'shirt', top: ['#2a3a5a', '#e8e4da', '#4a6a4a'][i % 3], head: 'hair', skin: SKIN.turk[i % 3], seed: 65 + i });
}

function cat(b, x, y, z, ry, coat, lie = false) {
  figure(b, 'cat', { options: lie ? { loaf: true } : {}, coat: [coat, hex(shade(coat, 0.55)), hex(mix(coat, '#f0e6d4', 0.6))], x, y, z, ry, scale: 1.1, detail: 1 });
}

function istanbulSigns(kit) {
  const s = boards(kit);
  return {
    shops: [s('BAKKAL', null, '#1c4a7a'), s('TÜRK KAHVESİ', null, '#4a2a14'), s('FIRIN · SİMİT', null, '#8a4a10'), s('ANTİKA', null, '#2a4a3a')],
    simit: s('SİMİT', null, '#a8141e', '#fff6dc', 1.6), chestnut: s('KESTANE KEBAP', null, '#7a2a10'), flowers: s('ÇİÇEK', null, '#1c5a3a'), spice: s('BAHARAT · LOKUM', 'MISIR ÇARŞISI', '#6a1420'),
    lamps: s('MOZAİK LAMBA', null, '#1c2a5a'), fish: s('BALIK EKMEK', null, '#10406a', '#ffe28a'), pier: s('İSKELE', 'ORTAKÖY', '#10513a', '#ffffff'), tram: s('NOSTALJİK TRAMVAY', null, '#8a1418'),
  };
}

async function istanbulInit(assets, kit) {
  await herd(kit, ['cat'], ['cat', { loaf: true }]);
  const { parts, make, small, lod } = partsFor(kit, 'is');
  const sg = istanbulSigns(kit);
  for (let v = 0; v < 6; v++) make(`balat${v}`, (b) => balatHouse(b, v, v < 4 ? sg.shops[v] : null, rng(70 + v)));
  for (let v = 0; v < 4; v++) make(`yali${v}`, (b) => yali(b, v, rng(80 + v)));
  // the same houses under another name for the green slopes, where no town is packed in behind them
  for (let v = 0; v < 6; v++) parts[`is_hill${v}`] = { ...parts[`is_balat${v}`] };
  await kit.breathe();
  ['#e0202c', '#ffc818', '#f05894', '#fff6ea', '#9a34ac', '#ff7014'].forEach((hue, k) => small(`tulips${k}`, (b) => {
    const r = rng(9 + k);
    // a tight head of cups on stems, each cup as few faces as reads at walking distance
    for (let i = 0; i < 28; i++) {
      const x = (r() - 0.5) * 1.5, z = (r() - 0.5) * 1.5, h = 0.34 + r() * 0.12;
      b.tri(V(x - 0.01, 0, z), V(x + 0.01, 0, z), V(x, h, z), 'leaf#4a8a2a');
      turned(b, x, h, z, [[0.012, 0], [0.052, 0.045], [0.034, 0.12]], `paint${hue}`, { seg: 4 });
      if (i % 2) b.blade(V(x, 0.02, z), V(x + 0.07, 0.2, z + 0.03), V(x + 0.02, 0.06, z - 0.03), 'leaf#5a9a34');
    }
  }));
  make('vapur', vapur);
  make('fishboat', fishBoat);
  await kit.breathe();
  make('bluemosque', blueMosque);
  make('hagia', hagia);
  await kit.breathe();
  make('ortakoy', ortakoy);
  make('galata', galataTower);
  make('tramstill', (b) => { tram(b); b.sign(sg.tram, 0, 3.3, 0.6, { width: 2.8 }); });
  await kit.breathe();
  make('anglers', (b) => {
    for (let i = -4; i <= 4; i++) {
      const x = i * 1.7 + (i % 2) * 0.3;
      if ((i + 4) % 4 === 3) { turned(b, x, 0, 0.5, [[0.16, 0], [0.2, 0.34], [0.21, 0.36]], `paint${i % 2 ? '#2a5ab0' : '#e8e4da'}`, { seg: 10 }); continue; }
      b.beam(V(x + 0.12, 1.1, 0.55), V(x + 0.3, 3.0, 2.7), 0.025, 'metal#2a2a2c');
      b.beam(V(x + 0.3, 3.0, 2.7), V(x + 0.32, -3.5, 3.0), 0.006, 'fabric#d8d8d8');
      if (i % 2) turned(b, x - 0.6, 0, 0.5, [[0.14, 0], [0.18, 0.3], [0.19, 0.32]], 'paint#e8e4da', { seg: 9 });
      else { b.box(x - 0.75, 0.4, -0.25, x - 0.3, 0.45, 0.15, `fabric${i % 4 ? '#2a5a3a' : '#8a2a22'}`, { bottom: true }); for (const k of [-0.72, -0.33]) b.beam(V(x + k, 0, -0.2), V(x + k, 0.42, 0.1), 0.03, 'metal#666c74'); }
    }
    for (let x = -8; x <= 8; x += 1.6) b.beam(V(x, 0, 0.75), V(x, 1.05, 0.75), 0.1, 'metal#3a4a56');
    b.beam(V(-8, 1.05, 0.75), V(8, 1.05, 0.75), 0.11, 'metal#3a4a56').beam(V(-8, 0.55, 0.75), V(8, 0.55, 0.75), 0.06, 'metal#3a4a56');
    cat(b, 5.4, 0, -0.2, 1.2, '#c87a2a');
  });
  make('bridgelamp', (b) => lamp(b, 'old', 4.8));
  make('rods', (b) => {
    const r = rng(15);
    for (let i = 0; i < 3; i++) {
      const x = -2 + i * 1.9 + r() * 0.5, up = 2.6 + r() * 0.7;
      b.beam(V(x, 0.95, 0.55), V(x + 0.15, up, 2.4), 0.025, 'metal#2a2a2c');
      b.beam(V(x + 0.15, up, 2.4), V(x + 0.17, -3.2, 2.75), 0.006, 'fabric#d8d8d8');
    }
    turned(b, -0.9, 0, 0.35, [[0.15, 0], [0.19, 0.32], [0.2, 0.34]], 'paint#e8e4da', { seg: 9 });
    turned(b, 1.6, 0, 0.3, [[0.16, 0], [0.2, 0.34], [0.21, 0.36]], 'paint#2a5ab0', { seg: 9 });
    b.box(0.4, 0, 0.1, 0.95, 0.3, 0.45, 'paint#c8322a');
  });
  make('cats', (b) => {
    b.box(-3.4, -0.6, -0.4, 3.4, 0.85, 0.1, 'stone#b0a28c').box(-3.5, 0.85, -0.47, 3.5, 0.97, 0.17, 'stone#c8bca6');
    cat(b, -2.6, 0.97, -0.15, 0.4, '#c87a2a'); cat(b, -0.9, 0.97, -0.15, -0.5, '#2a2624', true); cat(b, 0.7, 0.97, -0.15, 0.1, '#d8d0c0'); cat(b, 2.5, 0.97, -0.15, -0.3, '#7a7268', true);
    cat(b, -1.6, 0, 0.75, -0.9, '#8a6a44'); cat(b, 1.7, 0, 0.9, 2.2, '#e8e0d0');
    for (const x of [-2.0, 1.1]) { b.cyl(x, 0, 0.8, 0.16, 0.19, 0.06, 'metal#b0b4b8', { seg: 10 }); }
  });
  const cart = (b, sign, roof, goods, vendorTop) => {
    b.box(-0.8, 0.55, -0.45, 0.8, 1.1, 0.45, 'paint#a8141e', { bottom: true });
    for (const s of [-1, 1]) b.at(s * 0.85, 0, 0.15, HALF_PI, () => wheel(b, 0, 0.34, 0, 0.34, { spokes: 8, rim: 'metal#d8b048' }));
    b.beam(V(-0.6, 0, -0.45), V(-0.6, 0.55, -0.45), 0.06, 'metal#8a1418');
    goods(b);
    for (const x of [-0.75, 0.75]) for (const z of [-0.4, 0.4]) b.beam(V(x, 1.1, z), V(x, 2.05, z), 0.035, 'metal#d8b048');
    b.hip(0, 2.05, 0, 1.7, 1.0, 0.35, `paint${roof}`, { over: 0.12 });
    b.sign(sign, 0, 1.92, 0.54, { width: 1.5 });
  };
  make('simit', (b) => cart(b, sg.simit, '#a8141e', (q) => {
    q.box(-0.72, 1.1, -0.38, 0.72, 1.78, 0.38, 'glass#c8dce4');
    for (let row = 0; row < 3; row++) for (let i = 0; i < 5 - row; i++) for (let k = 0; k < 12; k++) { const a = (k / 12) * TAU, c = ((k + 1) / 12) * TAU, x = -0.5 + i * 0.25 + row * 0.12, y = 1.16 + row * 0.07; q.beam(V(x + Math.cos(a) * 0.1, y, 0.08 + Math.sin(a) * 0.1), V(x + Math.cos(c) * 0.1, y, 0.08 + Math.sin(c) * 0.1), 0.045, 'paint#b06a24'); }
  }, '#e8e4da'));
  make('chestnut', (b) => cart(b, sg.chestnut, '#7a2a10', (q) => {
    q.box(-0.7, 1.1, -0.35, 0.7, 1.18, 0.35, 'metal#2a2a2c');
    for (let i = 0; i < 40; i++) { const x = -0.6 + (i % 10) * 0.133, z = -0.25 + Math.floor(i / 10) * 0.16; ball(q, x, 1.23, z, 0.055, 0.045, 0.05, `paint${i % 7 === 0 ? '#d8a860' : '#5a2a14'}`, { seg: 6, rings: 4 }); }
    ball(q, 0, 1.12, 0.36, 0.2, 0.05, 0.03, { l: 'paint', c: '#ff7a1a', glow: 2.4 }, { seg: 7, rings: 3 });
  }, '#6a6a72'));
  make('flowersellers', (b) => {
    const r = rng(10);
    b.sign(sg.flowers, 0, 2.6, -1.1, { width: 2.4 });
    for (const x of [-1.6, 1.6]) b.beam(V(x, 0, -1.1), V(x, 2.3, -1.1), 0.07, 'wood#6a4a2c');
    for (let row = 0; row < 3; row++) for (let i = 0; i < 7; i++) {
      const x = -1.8 + i * 0.6 + (row % 2) * 0.2, z = -0.5 + row * 0.5, y = 0.45 - row * 0.2;
      turned(b, x, y - 0.3, z, [[0.14, 0], [0.19, 0.36], [0.2, 0.38]], 'metal#7a8a90', { seg: 9 });
      if (y - 0.3 > 0.01) b.box(x - 0.2, 0, z - 0.2, x + 0.2, y - 0.3, z + 0.2, 'wood#7a5a38');
      const c = pick(r, ['#d81e2a', '#f0c018', '#e8508a', '#f4f0e8', '#8a2a9a', '#4a6ad8']);
      for (let k = 0; k < 12; k++) ball(b, x + (r() - 0.5) * 0.32, y + 0.18 + r() * 0.16, z + (r() - 0.5) * 0.32, 0.055, 0.06, 0.055, `leaf${k % 4 === 3 ? '#3a6a2a' : c}`, { seg: 5, rings: 3 });
    }
  });
  make('spices', (b) => {
    const r = rng(11);
    b.box(-3, -0.2, -2.2, 3, 3.2, -2.0, 'stone#d0bc98');
    for (let i = 0; i < 3; i++) archBay(b, { x0: -3 + i * 2, x1: -1 + i * 2, y0: 0, y1: 3.2, z: -1.95, type: 'round', w: 1.6, sill: 0.02, apex: 2.8, depth: 0.2, wall: 'stone#d0bc98', fill: 'shop', trim: 'brick#a85440', trimW: 0.14 });
    b.box(-2.7, 0, -0.5, 2.7, 0.75, 0.5, 'wood#6a4428');
    ['#c82a18', '#e8a81a', '#8a5a1a', '#5a6a2a', '#b8201a', '#d8661a', '#e8d8b0'].forEach((c, i) => turned(b, -2.25 + i * 0.75, 0.75, 0.05, [[0.32, 0], [0.34, 0.06], [0.2, 0.22], [0.02, 0.42]], 'fabric', { seg: 12, color: () => col(c).clone().multiplyScalar(0.88 + r() * 0.24) }));
    for (let i = 0; i < 54; i++) b.box(-2.55 + (i % 18) * 0.29, 0.75 + Math.floor(i / 36) * 0.09, -0.46 + Math.floor((i % 36) / 18) * 0.11, -2.34 + (i % 18) * 0.29, 0.83 + Math.floor(i / 36) * 0.09, -0.37 + Math.floor((i % 36) / 18) * 0.11, `paint${pick(r, ['#e8708a', '#f0e8d8', '#7aa83a', '#e8a838'])}`);
    b.sign(sg.spice, 0, 3.55, -1.95, { width: 4 });
    awning(b, -3.1, 3.1, 3.0, -1.9, 2.2, 'fabric#a8201c', { drop: 0.45 });
  });
  make('lamps', (b) => {
    const r = rng(12);
    b.box(-2.4, -0.2, -1.4, 2.4, 3.0, -1.2, 'wood#3a2414');
    b.sign(sg.lamps, 0, 3.35, -1.2, { width: 3.2 });
    for (let row = 0; row < 3; row++) for (let i = 0; i < 9; i++) {
      const x = -2 + i * 0.5 + (row % 2) * 0.18, y = 2.6 - row * 0.62 - (i % 3) * 0.08, z = -0.75 + (i % 2) * 0.18;
      b.beam(V(x, 3.0, z), V(x, y + 0.34, z), 0.008, 'metal#b8903a');
      const c = pick(r, ['#ff8a1a', '#ff3a4a', '#2a8aff', '#28d8a0', '#ffc81a', '#b83aff']);
      turned(b, x, y, z, [[0.02, 0], [0.13, 0.07], [0.16, 0.17], [0.11, 0.27], [0.05, 0.31]], 'mosaic', { seg: 10, color: (u, j) => col((u + j) % 3 === 0 ? '#f8e8c0' : c) });
      ball(b, x, y + 0.15, z, 0.09, 0.09, 0.09, { l: 'paint', c, glow: 1.6 }, { seg: 6, rings: 4 });
      b.cyl(x, y + 0.31, z, 0.06, 0.02, 0.08, 'metal#b8903a', { seg: 8 });
    }
    for (const x of [-2.5, 2.5]) b.beam(V(x, 0, -0.3), V(x, 3.05, -0.3), 0.1, 'wood#3a2414');
    b.box(-2.55, 3.0, -1.4, 2.55, 3.12, 0, 'wood#3a2414');
  });
  make('shoeshine', (b) => {
    b.box(-0.35, 0, -0.16, 0.35, 0.42, 0.2, 'wood#5a3418');
    for (let i = 0; i < 7; i++) { turned(b, -0.29 + i * 0.097, 0.42, -0.08, [[0.035, 0], [0.04, 0.12], [0.018, 0.17], [0.022, 0.2]], 'metal#e8b838', { seg: 8 }); ball(b, -0.29 + i * 0.097, 0.22, 0.21, 0.035, 0.035, 0.012, 'metal#f0c850', { seg: 6, rings: 3 }); }
    b.box(-0.3, 0.25, 0.85, 0.3, 0.32, 1.35, 'wood#6a4428');
  });
  make('teaman', (b) => {
    for (const [x, z] of [[-1.3, 0], [1.2, -0.3]]) { b.cyl(x, 0.4, z, 0.3, 0.3, 0.04, 'wood#8a5a30', { seg: 12 }); b.cyl(x, 0, z, 0.04, 0.04, 0.4, 'metal#444444'); for (const s of [-1, 1]) { b.box(x + s * 0.62 - 0.18, 0.3, z - 0.18, x + s * 0.62 + 0.18, 0.36, z + 0.18, 'fabric#a8201c'); b.beam(V(x + s * 0.62, 0, z), V(x + s * 0.62, 0.3, z), 0.07, 'wood#5a3a22'); turned(b, x + s * 0.15, 0.44, z, [[0.025, 0], [0.038, 0.035], [0.023, 0.065], [0.033, 0.1]], 'glass#b8501c', { seg: 8 }); } }
  });
  make('musicians', (b) => {
    // second-hand bookseller's tables under a canvas, stacks of books and a rack of old prints
    const r = rng(102);
    for (const x of [-1.5, 0.3]) {
      for (const [lx, lz] of [[-0.7, -0.35], [0.7, -0.35], [-0.7, 0.35], [0.7, 0.35]]) b.beam(V(x + lx, 0, lz), V(x + lx, 0.78, lz), 0.06, 'wood#5a3a22');
      b.box(x - 0.82, 0.78, -0.46, x + 0.82, 0.84, 0.46, 'wood#8a6038', { bottom: true });
      for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) { let y = 0.84; const n = 1 + ((r() * 6) | 0); for (let k = 0; k < n; k++) { const w = 0.1 + r() * 0.02, d = 0.12 + r() * 0.02, th = 0.022 + r() * 0.02; b.box(x - 0.68 + i * 0.27 - w, y, -0.3 + j * 0.3 - d, x - 0.68 + i * 0.27 + w, y + th, -0.3 + j * 0.3 + d, `paint${pick(r, ['#8a2a22', '#22406a', '#2a5a3a', '#d8c8a8', '#6a4a2a', '#c89a40', '#3a3a44'])}`); y += th + 0.003; } }
    }
    for (const x of [-2.5, 1.35]) b.beam(V(x, 0, -0.8), V(x, 2.45, -0.8), 0.07, 'wood#5a3a22');
    awning(b, -2.65, 1.5, 2.5, -0.85, 1.7, 'fabric#1f5a4a', { drop: 0.4 });
    for (let i = 0; i < 3; i++) for (let k = 0; k < 3; k++) { const x = 1.9 + i * 0.42, y = 0.5 + k * 0.48; b.quad(V(x, y, 0.1 - k * 0.1), V(x + 0.34, y, 0.1 - k * 0.1), V(x + 0.34, y + 0.42, -0.02 - k * 0.1), V(x, y + 0.42, -0.02 - k * 0.1), `paint${pick(r, ['#e8dcc0', '#d8c4a0', '#c8d8d0', '#e8d0c0'])}`, { double: true }); b.quad(V(x + 0.05, y + 0.08, 0.095 - k * 0.1), V(x + 0.29, y + 0.08, 0.095 - k * 0.1), V(x + 0.29, y + 0.32, 0.03 - k * 0.1), V(x + 0.05, y + 0.32, 0.03 - k * 0.1), `paint${pick(r, ['#8a4a3a', '#3a5a7a', '#5a6a3a', '#a87a3a'])}`, { double: true }); }
    for (const x of [1.85, 3.15]) b.beam(V(x, 0, 0.25), V(x, 1.9, -0.35), 0.05, 'wood#5a3a22');
  });
  make('fountain', (b) => {
    // the fountain of Ahmed III: a square Ottoman kiosk with sweeping eaves and little domes
    const m = 'marble#e8dcc4';
    b.box(-4.2, -0.6, -4.2, 4.2, 0.4, 4.2, 'stone#c8bca4');
    for (let k = 0; k < 4; k++) b.at(0, 0.4, 0, k * HALF_PI, () => {
      archBay(b, { x0: -2.6, x1: 2.6, y0: 0, y1: 4.2, z: 2.6, type: 'pointed', w: 2.2, sill: 0.9, apex: 3.4, depth: 0.45, wall: m, fill: 'mosaic#2a6a7a', trim: 'metal#c8a040', trimW: 0.14 });
      for (const x of [-2.0, 2.0]) archBay(b, { x0: x - 0.55, x1: x + 0.55, y0: 0.7, y1: 3.6, z: 2.63, type: 'cusped', w: 0.8, sill: 1.0, apex: 3.2, depth: 0.16, wall: m, fill: 'mosaic#c8904a' });
      b.box(-0.6, 0.55, 2.6, 0.6, 0.85, 3.0, m);
      turned(b, 2.6, 0, 2.6, [[0.7, 0], [0.62, 3.9], [0.78, 4.2]], m, { seg: 14 });
      b.box(-2.7, 3.75, 2.55, 2.7, 4.2, 2.72, 'paint#1c3a5a');
      for (let i = 0; i < 14; i++) b.box(-2.4 + i * 0.35, 3.88, 2.72, -2.2 + i * 0.35, 4.06, 2.74, 'metal#d8b048');
    });
    b.hip(0, 4.6, 0, 5.4, 5.4, 1.2, 'metal#8c96a0', { over: 1.8, lift: 0.3, sag: 0.18 });
    leadDome(b, 0, 5.3, 0, 1.5, { drum: 0.9, seg: 14, stone: m });
    for (const x of [-2.2, 2.2]) for (const z of [-2.2, 2.2]) leadDome(b, x, 5.1, z, 0.8, { drum: 0.6, windows: 0, seg: 10, stone: m });
  });
  make('obelisk', (b) => {
    b.box(-2.6, -0.6, -2.6, 2.6, 0.6, 2.6, 'stone#c0b4a0').box(-1.8, 0.6, -1.8, 1.8, 3.2, 1.8, 'marble#d8d0c0').box(-2, 3.2, -2, 2, 3.6, 2, 'marble#e0d8c8');
    for (const x of [-1.1, 1.1]) for (const z of [-1.1, 1.1]) b.box(x - 0.25, 3.6, z - 0.25, x + 0.25, 4.1, z + 0.25, 'metal#6a7a5a');
    grid(b, 4, 1, (i, j) => { const a = (i / 4) * TAU + Math.PI / 4, r = j ? 1.0 : 1.5; return V(Math.sin(a) * r, 4.1 + j * 16, Math.cos(a) * r); }, 'stone#b8806a', { wrap: false });
    b.pyramid(0, 20.1, 0, 1.42, 1.42, 1.7, 'stone#c89078');
    const r = rng(13);
    for (let k = 0; k < 4; k++) b.at(0, 0, 0, k * HALF_PI, () => { for (let i = 0; i < 26; i++) { const y = 4.8 + i * 0.55, z = lerp(1.06, 0.72, (y - 4.1) / 16) + 0.012; for (let c = 0; c < 2; c++) b.box(-0.3 + c * 0.34 + r() * 0.08, y, z - 0.02, -0.14 + c * 0.34 + r() * 0.1, y + 0.1 + r() * 0.3, z, 'stone#8a5a48'); } });
  });
  make('bench', (b) => {
    for (const x of [-1.6, 1.6]) { b.box(x - 1, 0.4, -0.25, x + 1, 0.48, 0.2, 'wood#7a5232'); b.box(x - 1, 0.6, -0.34, x + 1, 1.0, -0.28, 'wood#7a5232'); for (const s of [-0.85, 0.85]) b.box(x + s - 0.05, 0, -0.3, x + s + 0.05, 0.6, 0.15, 'metal#2c3230'); }
    cat(b, 0.9, 0.48, 0, 0.6, '#c87a2a', true);
    b.at(4, 0, 0.2, 0, () => lamp(b, 'old', 4.2));
  });
  make('hisar', (b) => {
    // Rumeli fortress: round towers joined by crenellated walls climbing the slope
    const st = 'stone#b8a890';
    const tower = (x, y, z, r, h) => { turned(b, x, y - 3, z, [[r * 1.08, 0], [r, 5], [r * 0.96, h], [r * 1.08, h + 0.6]], st, { seg: 22 }); for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; b.at(x, y - 3 + h + 0.6, z, a, () => b.box(-r * 0.12, 0, r * 0.86, r * 0.12, 1.5, r * 1.08, st)); } for (let i = 0; i < 7; i++) b.at(x, y, z, (i / 7) * TAU, () => b.quad(V(-0.25, h * 0.5, r * 0.99), V(0.25, h * 0.5, r * 0.99), V(0.25, h * 0.5 + 1.3, r * 0.99), V(-0.25, h * 0.5 + 1.3, r * 0.99), 'paint#1a1612')); };
    const wall = (x0, y0, z0, x1, y1, z1) => {
      const n = 14;
      for (let i = 0; i < n; i++) { const t = i / n, u = (i + 1) / n, ax = lerp(x0, x1, t), bx = lerp(x0, x1, u), az = lerp(z0, z1, t), bz = lerp(z0, z1, u), ay = lerp(y0, y1, t), by = lerp(y0, y1, u); b.quad(V(ax, -4, az), V(bx, -4, bz), V(bx, by + 6, bz), V(ax, ay + 6, az), st, { double: true }); if (i % 2 === 0) b.quad(V(ax, ay + 6, az), V(bx, by + 6, bz), V(bx, by + 7.3, bz), V(ax, ay + 7.3, az), st, { double: true }); }
    };
    tower(-26, 0, 0, 7.5, 24); tower(24, 2, -2, 6.5, 20); tower(-2, 22, -22, 8, 22);
    wall(-26, 2, 0, 24, 4, -2); wall(-26, 6, -2, -2, 24, -22); wall(24, 8, -3, -2, 24, -22);
    b.cyl(-2, 42, -22, 0.12, 0.12, 6, 'metal#999999'); b.quad(V(-2, 45.5, -22), V(1.5, 45.5, -22), V(1.5, 48, -22), V(-2, 48, -22), 'fabric#c8141e', { double: true });
  });
  make('pier', (b) => {
    for (let i = 0; i < 6; i++) for (const z of [-1.4, 1.4]) b.beam(V(-5 + i * 2, -4, z), V(-5 + i * 2, 0.3, z), 0.3, 'wood#4a3a2a');
    b.box(-5.4, 0.2, -1.7, 5.4, 0.45, 1.7, 'wood#8a7050', { bottom: true });
    b.box(-3, 0.45, -1.4, 1, 3.2, 0.6, 'plaster#e8e0cc'); b.hip(-1, 3.2, -0.4, 4, 2, 0.9, 'tile#a0503a', { over: 0.6 });
    for (let i = 0; i < 3; i++) b.opening(-2.7 + i * 1.25, 1.2, -1.9 + i * 1.25, 2.7, 0.61, i === 1 ? 'door#3a5a6a' : 'window', { wall: 'plaster#e8e0cc', frame: 'paint#3a5a6a' });
    b.sign(sg.pier, -1, 3.0, 0.75, { width: 2.8 });
  });
  make('garden', (b) => {
    // raised tulip beds swept in curves, edged with low box hedging
    const r = rng(14), hues = ['#d81e2a', '#f0c018', '#e8508a', '#f4f0e8', '#8a2a9a'];
    for (let k = 0; k < 5; k++) for (let i = 0; i < 110; i++) {
      const u = i / 109, x = -11 + 22 * u + (r() - 0.5) * 0.3, z = -3.6 + k * 1.25 + Math.sin(u * Math.PI * 2 + k * 0.2) * 1.1 + (r() - 0.5) * 0.6, h = 0.34 + r() * 0.12;
      b.blade(V(x - 0.012, 0.1, z), V(x + 0.012, 0.1, z), V(x, h + 0.1, z), 'leaf#4a8a2a');
      turned(b, x, h + 0.1, z, [[0.02, 0], [0.085, 0.06], [0.08, 0.15], [0.05, 0.19]], `paint${hues[(k + (u > 0.5 ? 2 : 0)) % 5]}`, { seg: 5 });
    }
    b.box(-11.4, -0.3, -5.2, 11.4, 0.1, 3.2, 'leaf#4f7c2c');
    for (let x = -11.3; x < 11.5; x += 0.55) for (const z of [-5.2, 3.2]) ball(b, x, 0.2, z, 0.34, 0.22, 0.26, 'leaf#2f5a24', { seg: 6, rings: 4 });
  });

  const populate = (f) => {
    for (let s = f.s0; s < f.s0 + f.length; s += 1) {
      const seg = f.segmentAt(s), id = seg.id, pave = f.half + seg.pavement;
      // yali shoulder to shoulder across a narrow cove, with garden gaps to the water
      if (id === 'yali' && s % 21 === 10) { const d = -(f.half + 34 + f.rnd() * 3); f.put(`is_yali${(f.rnd() * 4) | 0}`, s, d, { face: 'road', y: f.level + 0.6 }); }
      if ((id === 'yali' || id === 'hisar') && s % 17 === 8) { const d = f.half + seg.pavement + 6.5; if (f.free(s, d, 4) && f.rnd() < 0.6) { f.put(`is_hill${(f.rnd() * 6) | 0}`, s, d, { face: 'road', y: f.roadY(s) - 0.1 }); f.reserve(s - 4, s + 4, d - 4, d + 4); } }
      if (id === 'balat' && s % 6 === 3) for (const side of [-1, 1]) {
        const d = side * (pave + 3.5);
        // every so often a stair lane opens between the houses, with washing strung over it
        if (((s / 6) | 0) % 9 === (side > 0 ? 4 : 8)) { f.cable([s - 3, d, f.roadY(s) + 5.4], [s + 3, d, f.roadY(s) + 5.6], { sag: 0.4, radius: 0.012 }); continue; }
        if (f.free(s, d, 2.6)) { const k = (((s / 6) | 0) * (side > 0 ? 5 : 1) + (side > 0 ? 3 : 0)) % 6; f.put(`is_balat${k}`, s, d + side * f.rnd() * 0.9, { face: 'road', y: f.roadY(s) - 0.06, scale: [1.01, 0.76 + f.rnd() * 0.36, 1] }); f.reserve(s - 3, s + 3, d - 3.4, d + 3.4); }
      }
      // tulip beds in the parks, one colour to a bed
      if ((id === 'sultanahmet' || id === 'hisar') && s % 2 === 0) for (const side of id === 'sultanahmet' ? [-1, 1] : [1]) {
        const bed = Math.floor(s / 14);
        if (bed % 3 === 2) continue;
        for (let k = 0; k < 2; k++) { const d = side * (pave + 1.6 + k * 1.5 + Math.sin(s / 5) * 0.5); if (f.free(s, d, 0.5)) f.put(`is_tulips${(bed + k * 2 + (side > 0 ? 3 : 0)) % 6}`, s, d, { y: f.roadY(s) - 0.1, rot: f.rnd() * 6 }); }
      }
      // Galata bridge: iron lamp standards, and rods over the railing all the way across
      if (id === 'galata' && seg.bridge) for (const side of [-1, 1]) {
        if (s % 24 === 6) f.put('is_bridgelamp', s, side * (pave + 0.05), { y: f.roadY(s) + 0.06 });
        if (s % 7 === 2 && f.rnd() < 0.7) f.put('is_rods', s + f.rnd() * 2, side * (f.half + 2.3), { y: f.roadY(s) + 0.06, rot: f.heading(s) + side * HALF_PI });
      }
      // tram rails and wires along the old street
      if (id === 'beyoglu' && s % 26 === 13) { const y = f.roadY(s) + 5.8; f.cable([s, -(f.half + 1.6), y], [s, f.half + 1.6, y], { sag: 0.15, radius: 0.014 }); f.cable([s, 1.6, y - 0.1], [s + 26, 1.6, y - 0.1], { sag: 0.06, radius: 0.012 }); }
      if (id === 'beyoglu' && s % 7 === 3) for (const side of [-1, 1]) {
        const d = side * (pave + 3.5);
        if (f.free(s, d, 3)) { f.put(`is_balat${[3, 1, 3, 2, 0, 3][(((s / 7) | 0) + (side > 0 ? 2 : 0)) % 6]}`, s, d, { face: 'road', y: f.roadY(s) - 0.06, scale: [1.18, 1.12, 1] }); f.reserve(s - 3.5, s + 3.5, d - 3.4, d + 3.4); }
      }
    }
  };

  const events = {
    ferry(f) {
      const d = f.params.d || 90, v = f.params.v || 3.2;
      return floaters(f, parts, [['is_vapur', 0, -(f.half + d), v > 0 ? HALF_PI : -HALF_PI, v]], { lift: -0.85 });
    },
    fishers(f) {
      // their rail is the quay edge, or the bridge's own railing
      const onBridge = !!f.route.segmentAt(f.at).bridge;
      f.put('is_anglers', f.at, -(f.half + (onBridge ? 2.17 : 3.4)), { y: f.roadY(f.at) + (onBridge ? 0.06 : -0.1), rot: f.heading(f.at) - HALF_PI });
    },
    pier(f) { f.put('is_pier', f.at, -(f.half + 8.6), { y: f.level + 0.8, rot: f.heading(f.at) + HALF_PI }); return floaters(f, parts, [['is_vapur', 2, -(f.half + 17), HALF_PI, 0]], { lift: -0.85 }); },
    fishboats(f) { return floaters(f, parts, [['is_fishboat', 0, -(f.half + 10), HALF_PI, 0], ['is_fishboat', 16, -(f.half + 11.5), -HALF_PI, 0]], { lift: -0.4 }); },
    ortakoy(f) { f.put('is_ortakoy', f.at, -(f.half + 24), { y: f.level + 1.1, rot: HALF_PI * 0.55 }); },
    hisar(f) { const d = f.half + 52; f.put('is_hisar', f.at, d, { face: 'road', y: f.groundY(f.at, d - 8) - 1 }); },
    simit: placer('is')('simit', 2.0, 1),
    chestnut: placer('is')('chestnut', 1.8, -1),
    cats: placer('is')('cats', 1.7, 1),
    flowers: placer('is')('flowersellers', 2.6, 1),
    spices: placer('is')('spices', 3.0, 1),
    lamps: placer('is')('lamps', 2.4, -1),
    shoeshine: placer('is')('shoeshine', 1.0, 1),
    teaman: placer('is')('teaman', 2.2, -1),
    musicians: placer('is')('musicians', 1.8, -1),
    bench: placer('is')('bench', 4.4, 1),
    galata(f) { const d = f.half + 30; f.put('is_galata', f.at, d, { face: 'road', y: f.roadY(f.at) - 0.2 }); },
    tramstop(f) { f.put('is_tramstill', f.at, f.half + 2.2, { y: f.roadY(f.at) - 0.05, rot: f.heading(f.at) }); },
    fountain: placer('is')('fountain', 7, 1),
    obelisk: placer('is')('obelisk', 9, -1),
    garden: placer('is')('garden', 9, 1),
    hagia(f) { f.put('is_hagia', f.at, -(f.half + 52), { face: 'road', rot: -0.45, y: f.roadY(f.at) - 0.2 }); },
    bluemosque(f) { f.put('is_bluemosque', f.at + 10, f.half + 76, { face: 'road', rot: 0.45, y: f.roadY(f.at) - 0.1, scale: 1.05 }); },
  };

  return {
    parts, populate, events,
    backdrop(b) {
      // the far shore of the city: green hills, a crowd of roofs, mosque silhouettes and the great bridge
      b.range({ r0: 1100, r1: 1500, na: 900, nr: 20, height: (x, z, th, t) => b.crest(t, x, z) * b.sunGap(th, 0.3) * (34 + 62 * Math.max(0, b.fbm(x / 340, z / 340) + 0.45)) },
        { rock: '#8a7a68', veg: '#3c5a34', vegLine: 300, vegAmt: 0.9, haze: 0.46, bump: 0.5, mist: 0.55 }, -24);
      // two crowds of tiled roofs, the second standing taller behind the first as the hills climb
      b.skyline({ seed: 11, count: 560, height: [10, 24], width: [9, 18], colours: ['#d8c0a8', '#c89078', '#e8dcc8', '#b87860', '#d0d0c8'], haze: 0.4, near: 870, depth: 140, spread: 2.9, roofs: 'pitched' });
      b.skyline({ seed: 12, count: 420, height: [22, 38], width: [9, 16], colours: ['#e8dcc8', '#c89078', '#d8b898', '#a86850', '#e0d8d0'], haze: 0.46, near: 1030, depth: 80, spread: 2.9, roofs: 'pitched' });
      // the domes and pencil minarets of the imperial mosques over the roofs, and the suspension bridge
      const { THREE: T, dress, mergeGeometries: merge } = b;
      const paint = (geo, hex, glow) => dress(geo, new T.Color(hex), glow);
      const mosque = (scale, minarets) => {
        const parts = [];
        const lit = [0.42, 0.29, 0.14], stone = '#d4cabb', lead = '#8f9aa6';
        const add = (g, hex, x, y, z, glow) => { g.translate(x, y, z); parts.push(paint(g, hex, glow)); };
        add(new T.SphereGeometry(1, 16, 6, 0, TAU, 0, HALF_PI).scale(62, 12, 42), '#4f6842', 0, -4, 0);
        add(new T.BoxGeometry(64, 17, 34), stone, 0, 12, 0, lit);
        add(new T.BoxGeometry(40, 9, 30), stone, 0, 24, 0, lit);
        add(new T.CylinderGeometry(14, 15, 7, 20), stone, 0, 32, 0, lit);
        add(new T.SphereGeometry(14, 20, 8, 0, TAU, 0, HALF_PI).scale(1, 0.82, 1), lead, 0, 35.5, 0);
        for (const sx of [-1, 1]) {
          add(new T.SphereGeometry(9, 14, 6, 0, TAU, 0, HALF_PI).scale(1, 0.82, 1), lead, sx * 17, 27.5, 4);
          for (const x of [12, 24]) add(new T.SphereGeometry(4.6, 10, 5, 0, TAU, 0, HALF_PI), lead, sx * x, 20.5, 16);
        }
        add(new T.CylinderGeometry(0.3, 0.3, 4, 5), '#c8a850', 0, 48.5, 0);
        const at = minarets > 2 ? [[-35, 17], [35, 17], [-35, -15], [35, -15]] : [[-35, 14], [35, 14]];
        for (const [x, z] of at) {
          add(new T.CylinderGeometry(1.5, 2.1, 52, 8), stone, x, 28, z, lit);
          for (const y of [36, 47]) add(new T.CylinderGeometry(2.9, 2.1, 1.6, 8), stone, x, y, z, lit);
          add(new T.ConeGeometry(1.9, 14, 8), lead, x, 61, z);
        }
        return merge(parts).scale(scale, scale, scale);
      };
      // turn each silhouette so its wide front looks at the road
      const face = (geo, az) => geo.rotateY(Math.atan2(-Math.cos(az * b.DEG), -Math.sin(az * b.DEG)));
      for (const [az, dist, scale, n] of [[-142, 1040, 1.15, 4], [-164, 960, 0.85, 2], [172, 1060, 1, 4], [-28, 1080, 0.9, 2]]) {
        b.landmark(face(mosque(scale, n), az), az, dist, 0.44, -1);
      }
      const bridge = [];
      const bar = (a, c, w, hex, glow) => {
        const dir = c.clone().sub(a), len = dir.length();
        const g = new T.BoxGeometry(w, len, w).applyQuaternion(new T.Quaternion().setFromUnitVectors(V(0, 1, 0), dir.divideScalar(len)));
        g.translate((a.x + c.x) / 2, (a.y + c.y) / 2, (a.z + c.z) / 2);
        bridge.push(paint(g, hex, glow));
      };
      const red = [0.5, 0.08, 0.12];
      bar(V(-330, 30, 0), V(330, 30, 0), 4, '#9aa0a8', [0.22, 0.1, 0.3]);
      for (const sx of [-1, 1]) {
        for (const z of [-7, 7]) bar(V(sx * 190, -4, z), V(sx * 190, 104, z), 6, '#b8bcc0', red);
        bar(V(sx * 190, 96, -7), V(sx * 190, 96, 7), 4, '#b8bcc0', red);
        bar(V(sx * 190, 102, 0), V(sx * 330, 30, 0), 1.6, '#8a9098');
      }
      const sag = (x) => 36 + 66 * (x / 190) ** 2;
      for (let x = -190; x < 190; x += 19) {
        bar(V(x, sag(x), 0), V(x + 19, sag(x + 19), 0), 1.6, '#8a9098', [0.2, 0.2, 0.24]);
        if (x > -190) bar(V(x, 30, 0), V(x, sag(x), 0), 0.7, '#8a9098');
      }
      b.landmark(face(merge(bridge), -116), -116, 1150, 0.42, -2);
    },
    setNight() {},
  };
}

const IS_SEA = lake({ from: 7.5, shore: 1, width: 620, depth: 8, far: 40, farScale: 160 });
const IS_QUAY = (s, a, ry, level) => (a < 8 ? ry - 0.25 : a < 8.6 ? lerp(ry - 0.25, level - 4, (a - 8) / 0.6) : level - 5);
// the cove in front of the yali: water, then their quays on a strip of shore
const IS_COVE = (s, a, ry, level) => {
  if (a < 8) return ry - 0.25;
  if (a < 8.8) return lerp(ry - 0.25, level - 3, (a - 8) / 0.8);
  if (a < 34) return level - 3;
  if (a < 36) return lerp(level - 3, level + 0.8, (a - 34) / 2);
  return level + 0.8 + smooth(48, 150, a) * 46 * (0.6 + 0.7 * ridged(s / 190, a / 150));
};

const ISTANBUL = {
  id: 'tr-istanbul', country: 'Thổ Nhĩ Kỳ', name: 'Istanbul', flag: '🇹🇷', continent: 'europe', leftHand: false,
  blurb: 'Bosphorus xanh, phà trắng, phố Balat đủ màu và Sultanahmet giữa mùa hoa tulip',
  kind: ['city', 'coast', 'monument'], season: 'spring',
  road: { lanes: 2, laneWidth: 3.2, shoulder: 0.4, surface: 'asphalt', bend: 0.45, markings: { centre: 'dashed-white', edge: 'white' }, height: (s) => 2.6 + 9 * smooth(1800, 2300, s) * (1 - smooth(2900, 3300, s)) + 5 * smooth(4200, 4800, s) },
  water: { level: 0, color: '#1c5a72', mix: 0.65, waves: 0.34 },
  times: { sunset: 5, day: 3, night: 2, dawn: 2 },
  weather: { clear: 5, overcast: 2, rain: 1, storm: 0, snow: 0, fog: 1 },
  air: { tint: '#c8d0dc', mix: 0.11, near: 240, far: 1400 },
  life: ['gulls'],
  traffic: {
    density: 0.6,
    mix: { sedan: 4, hatch: 4, taxi: 2.5, suv: 1.5, minivan: 1.5, van: 1.2, bus: 1, boxtruck: 0.3, moto: 0.8, scooter: 0.8 },
  },
  people: { density: 0.75, dress: ['áo khoác nhẹ', 'khăn trùm đầu', 'vest', 'đồ thường ngày', 'đồng phục học sinh'], activities: ['câu cá trên cầu', 'uống trà ly tulip', 'bán simit', 'đánh giày', 'cho mèo ăn', 'chờ phà'] },
  signs: { style: 'vienna', lang: 'tr', name: 'İSTANBUL', alt: 'Boğaziçi', board: { bg: '#1c4f9c' } },
  authentic: {
    ferry: 'Phà vapur trắng ống khói vàng chạy giữa hai bờ Âu - Á',
    birds: 'Hải âu bám theo phà và quây quanh cầu Galata',
    ortakoy: 'Thánh đường Ortaköy kiểu baroque Ottoman sát mép Bosphorus',
    pier: 'Bến phà iskele ven eo biển',
    simit: 'Xe simit vòng mè, món ăn sáng của người Istanbul',
    teaman: 'Trà Thổ Nhĩ Kỳ rót trong ly hình hoa tulip, uống trên ghế đẩu',
    hisar: 'Rumeli Hisarı, pháo đài xây năm 1452 trên bờ Bosphorus',
    fishers: 'Người đứng câu san sát trên cầu Galata và bờ kè',
    cats: 'Mèo đường phố được cả khu phố chăm, biểu tượng của Istanbul',
    flowers: 'Phụ nữ bán hoa bên quảng trường',
    musicians: 'Sạp sách cũ vỉa hè kiểu chợ Sahaflar của Istanbul',
    dolphins: 'Cá heo vẫn bơi dọc Bosphorus theo đàn cá mùa xuân',
    fishboats: 'Thuyền bánh mì cá balık ekmek chạm trổ ở Eminönü',
    chestnut: 'Hạt dẻ nướng kestane trên xe đẩy đỏ',
    shoeshine: 'Thợ đánh giày với hộp đồng chạm trổ',
    spices: 'Gia vị và kẹo lokum kiểu Chợ Ai Cập (Mısır Çarşısı)',
    lamps: 'Đèn khảm kính màu của các chợ Istanbul',
    galata: 'Tháp Galata thời Genova nhìn xuống Sừng Vàng',
    tramstop: 'Tàu điện hoài cổ màu đỏ của đại lộ İstiklal',
    garden: 'Lễ hội hoa tulip tháng Tư ở các công viên Istanbul',
    fountain: 'Đài nước Ahmed III kiểu Ottoman trước cổng cung điện Topkapı',
    obelisk: 'Tháp đá Ai Cập Theodosius ở quảng trường Hippodrome',
    bench: 'Người ngồi nghỉ cùng mèo trên ghế công viên',
    hagia: 'Hagia Sophia, mái vòm lớn từ thế kỷ 6',
    bluemosque: 'Thánh đường Sultan Ahmed với sáu tháp minaret và vòm chì xếp tầng',
  },
  route: {
    length: 6200, limit: 45,
    zones: [{ from: 0, limit: 50 }, { from: 2050, limit: 25 }, { from: 3350, limit: 45 }, { from: 4300, limit: 25 }, { from: 5050, limit: 30 }],
    blend: 70,
    segments: [
      { at: 0, id: 'yali', name: 'Bờ Bosphorus và những biệt thự gỗ', pavement: 2.6, kerb: '#c8c0b0', verge: 1,
        terrain: sides(IS_COVE, hills({ amp: 6, from: 20, reach: 90, scale: 130, rise: 34 })),
        ground: { pave: ['paving', [0.95, 0.9, 0.82]], verge: ['paving', [0.9, 0.86, 0.8]], land: ['meadow', [0.72, 1.02, 0.55]], shore: ['rock', [1.0, 0.95, 0.85]] },
        plants: [
          { kind: 'sakura', per100: 8, d: [15, 70], side: 'right', h: [4, 7], tint: '#ff9ce0' },
          { kind: 'broad', per100: 30, d: [22, 150], side: 'right', h: [7, 13], tints: ['#a8cc78', '#88b060', '#b8d488'] },
          { kind: 'cypress', per100: 9, d: [20, 110], side: 'right', h: [9, 15], tint: '#789060' },
          { kind: 'broad', per100: 14, d: [50, 130], side: 'left', h: [7, 12], tint: '#98bc70' },
          { kind: 'sakura', per100: 4, d: [44, 70], side: 'left', h: [4, 6], tint: '#ff9ce0' },
        ] },
      { at: 1200, id: 'hisar', name: 'Eo biển rộng và pháo đài Rumeli', pavement: 2.8, kerb: '#c8c0b0', verge: 1,
        terrain: sides(IS_SEA, hills({ amp: 8, from: 26, reach: 80, scale: 100, rise: 38 })),
        ground: { pave: ['paving', [0.95, 0.9, 0.82]], verge: ['paving', [0.9, 0.86, 0.8]], land: ['meadow', [0.7, 1.05, 0.52]], shore: ['rock', [0.95, 0.92, 0.85]] },
        plants: [
          { kind: 'sakura', per100: 11, d: [14, 90], side: 'right', h: [4, 7], tint: '#ff9ce0' },
          { kind: 'broad', per100: 24, d: [18, 140], side: 'right', h: [7, 12], tints: ['#a8cc78', '#88b060'] },
          { kind: 'pine', per100: 10, d: [30, 120], side: 'right', h: [8, 13], tint: '#90b078' },
          { kind: 'sakura', every: 34, d: [6.8, 7], side: 'left', h: [4.5, 6], tint: '#ff9ce0', onPavement: true },
        ] },
      { at: 2150, id: 'balat', name: 'Phố Balat nhiều màu', pavement: 1.8, kerb: '#b8ac98',
        terrain: sides(flat({ drop: 0.1, rough: 0.03 })),
        ground: { pave: ['paving', [0.86, 0.8, 0.72]], verge: ['paving', [0.8, 0.74, 0.66]], land: ['paving', [0.82, 0.74, 0.66]] },
        plants: [{ kind: 'broad', per100: 4, d: [22, 60], h: [7, 11], tint: '#a8c880' }, { kind: 'sakura', per100: 4, d: [22, 55], h: [5, 8], tint: '#ff9ce0' }] },
      { at: 3150, id: 'galata', name: 'Cầu Galata trên Sừng Vàng', pavement: 2.6, kerb: '#c8c4ba', bridge: { rail: 'iron', color: '#5a6a78', pier: 32 },
        terrain: (s, d, ry, level) => level - 7,
        ground: { pave: ['paving', [0.9, 0.9, 0.9]], verge: ['paving', [0.85, 0.85, 0.85]], land: ['rock', [0.6, 0.6, 0.6]], shore: ['rock', [0.6, 0.6, 0.55]] },
        plants: [] },
      { at: 3950, id: 'beyoglu', name: 'Phố cổ Beyoğlu và tháp Galata', pavement: 2.6, kerb: '#c0b8a8',
        terrain: sides(flat({ drop: 0.1, rough: 0.03 })),
        ground: { pave: ['paving', [0.92, 0.86, 0.78]], verge: ['paving', [0.86, 0.8, 0.72]], land: ['paving', [0.85, 0.78, 0.7]] },
        plants: [{ kind: 'broad', per100: 4, d: [24, 60], h: [7, 11], tint: '#a8c880' }] },
      { at: 4950, id: 'sultanahmet', name: 'Sultanahmet mùa hoa tulip', pavement: 3.4, kerb: '#d0c8b8', verge: 1,
        terrain: sides(flat({ drop: 0.15, rough: 0.06 })),
        ground: { pave: ['paving', [1.05, 0.96, 0.84]], verge: ['soil', [0.9, 0.75, 0.55]], land: ['meadow', [0.75, 1.12, 0.52]] },
        plants: [
          { kind: 'broad', per100: 8, d: [16, 40], h: [7, 11], tint: '#b0d080' },
          { kind: 'sakura', per100: 8, d: [11, 30], h: [4, 7], tint: '#ff9ce0' },
          { kind: 'cypress', per100: 4, d: [20, 44], h: [8, 13], tint: '#809868' },
          { kind: 'grass', per100: 70, d: [7.6, 22], h: [0.12, 0.25], tint: '#98cc60' },
        ] },
    ],
    events: [
      { at: 120, span: 50, kind: 'ferry', name: 'Phà trắng trên eo biển', lead: 600, trail: 250, params: { d: 120, v: 3.4 } },
      { at: 280, span: 30, kind: 'ortakoy', name: 'Thánh đường Ortaköy bên nước', lead: 900, trail: 220, clear: [[-48, -3]] },
      { at: 460, span: 12, kind: 'pier', name: 'Bến phà Ortaköy', lead: 500, clear: [[-30, -3]] },
      { at: 620, span: 8, kind: 'simit', name: 'Xe bánh simit', clear: [3, 7] },
      { at: 800, kind: 'dolphins', name: 'Cá heo Bosphorus', lead: 500, trail: 250, params: { d: -60, count: 6 } },
      { at: 960, span: 10, kind: 'teaman', name: 'Trà ly tulip', clear: [[-9, -3]] },
      { at: 1130, span: 50, kind: 'ferry', name: 'Chuyến phà sang châu Á', lead: 600, trail: 250, params: { d: 55, v: -3 } },
      { at: 1400, span: 70, kind: 'hisar', name: 'Pháo đài Rumeli Hisarı', lead: 1100, trail: 320, clear: [[14, 90]] },
      { at: 1580, span: 16, kind: 'fishers', name: 'Người câu cá ven kè', clear: [[-8, -3]] },
      { at: 1760, span: 8, kind: 'chestnut', name: 'Hạt dẻ nướng', clear: [[-8, -3]] },
      { at: 1940, span: 50, kind: 'ferry', name: 'Còi phà chiều', lead: 600, trail: 250, params: { d: 70, v: 3 } },
      { at: 2100, span: 12, kind: 'bench', name: 'Ghế đá ngắm biển', clear: [3, 12] },
      { at: 2260, span: 10, kind: 'cats', name: 'Mèo phố Balat', clear: [3, 7] },
      { at: 2440, span: 10, kind: 'musicians', name: 'Sạp sách cũ', clear: [[-8, -3]] },
      { at: 2600, span: 10, kind: 'shoeshine', name: 'Thợ đánh giày', clear: [3, 5.5] },
      { at: 2760, span: 10, kind: 'flowers', name: 'Hàng hoa góc phố', clear: [3, 8] },
      { at: 2920, span: 10, kind: 'teaman', name: 'Quán trà vỉa hè', clear: [[-8, -3]] },
      { at: 3080, span: 10, kind: 'cats', name: 'Mèo nằm sưởi nắng', clear: [3, 7] },
      { at: 3250, span: 16, kind: 'fishers', name: 'Cần câu trên cầu Galata' },
      { at: 3330, span: 20, kind: 'fishboats', name: 'Thuyền bánh mì cá', lead: 500 },
      { at: 3460, span: 16, kind: 'fishers', name: 'Xô cá bên lan can' },
      { at: 3560, span: 50, kind: 'ferry', name: 'Phà chui qua cầu', lead: 600, trail: 250, params: { d: 60, v: 3 } },
      { at: 3760, span: 16, kind: 'fishers', name: 'Hàng cần câu' },
      { at: 3840, kind: 'birds', name: 'Hải âu quanh cầu', params: { d: -16, count: 26, height: 9, color: '#f2f2f0', size: 1.1 } },
      { at: 4020, span: 8, kind: 'simit', name: 'Simit nóng', clear: [3, 7] },
      { at: 4190, span: 8, kind: 'lamps', name: 'Đèn khảm màu', clear: [[-9, -3]] },
      { at: 4360, span: 20, kind: 'galata', name: 'Tháp Galata', lead: 1200, trail: 260, clear: [3, 44] },
      { at: 4480, span: 10, kind: 'tramstop', name: 'Tàu điện hoài cổ', clear: [3, 5] },
      { at: 4640, span: 10, kind: 'spices', name: 'Gia vị và lokum', clear: [3, 9] },
      { at: 4800, span: 8, kind: 'chestnut', name: 'Kestane kebap', clear: [[-8, -3]] },
      { at: 5000, span: 20, kind: 'fountain', name: 'Đài nước Ahmed III', clear: [3, 16] },
      { at: 5180, span: 70, kind: 'hagia', name: 'Hagia Sophia', lead: 1100, trail: 300, clear: [[-110, -8]] },
      { at: 5330, span: 20, kind: 'garden', name: 'Vườn tulip', clear: [3, 17] },
      { at: 5480, span: 20, kind: 'obelisk', name: 'Tháp đá Theodosius', clear: [[-16, -6]] },
      { at: 5700, span: 90, kind: 'bluemosque', name: 'Thánh đường Sultan Ahmed', lead: 1200, trail: 320, clear: [[8, 130]] },
      { at: 5900, span: 20, kind: 'garden', name: 'Thảm tulip trước thánh đường', clear: [3, 17] },
      { at: 6080, span: 12, kind: 'bench', name: 'Chiều ở công viên', clear: [3, 12] },
    ],
  },
  init: istanbulInit,
};

/* ====================================================================================
   WADI RUM: the old Hejaz railway, Rum village under its mountain, red sand between sheer
   sandstone massifs, the rock bridge, and a Bedouin camp of black goat-hair tents.
   ==================================================================================== */
const SANDSTONE = ['#9e5a3e', '#ac6a4a', '#8e4c36', '#b47656', '#7c4232', '#a46046'];
const PALE = ['#c89c7c', '#d4ac8c', '#bc8a6a'];
// streaked red walls under paler, weathered crowns
const rumColor = (seed, crown) => {
  const low = bands(SANDSTONE, 9, 4, seed), high = bands(PALE, 5, 2, seed + 3);
  return (i, j, p, n) => {
    const c = p.y > crown + 4 * fbm(p.x / 11 + seed, p.z / 11) ? high(i, j, p, n) : low(i, j, p, n);
    return c.multiplyScalar(0.86 + 0.28 * noise(p.x / 1.7 + seed, p.z / 1.7 + p.y / 23));
  };
};

// One block of a jebel: an irregular footprint raised as sheer wall on a skirt of rubble, cut by deep
// clefts and strata ledges, its crown broken and weathered round. Not a column: walls run for tens of metres.
function jebel(b, { x = 0, y = -3, z = 0, rx = 30, rz = 16, h = 60, seed = 1, nu = 128, nv = 36, clefts, color, ry = 0, mat = 'rock' } = {}) {
  const r = rng(seed * 29 + 5);
  const cuts = clefts || Array.from({ length: 7 }, (_, i) => ({ a: (i + r() * 0.8) / 7 * TAU, w: 0.07 + r() * 0.12, d: 0.08 + r() * 0.2, from: r() * 0.45 }));
  const angle = (a, c) => Math.abs(((a - c + Math.PI * 3) % TAU) - Math.PI);
  const ledges = [0.24 + r() * 0.08, 0.5 + r() * 0.08, 0.72 + r() * 0.06];
  const at = (i, j) => {
    const t = j / nv, a = (i / nu) * TAU, sa = Math.sin(a), ca = Math.cos(a);
    // footprint: a squarish oval, never a circle
    let k = 1 / Math.pow(Math.pow(Math.abs(sa), 2.8) + Math.pow(Math.abs(ca), 2.8), 1 / 2.8);
    k *= 1 + 0.2 * fbm(sa * 1.7 + seed * 3.3, ca * 1.7) + 0.09 * fbm(sa * 5.1, ca * 5.1 + seed);
    // profile: rubble skirt, near-vertical wall, stepped shoulder, rounded crown
    let p = t < 0.15 ? 1.38 - (t / 0.15) * 0.36 : t < 0.74 ? 1.02 - (t - 0.15) * 0.07 : t < 0.9 ? 0.98 - ((t - 0.74) / 0.16) * 0.2 : 0.78 * Math.sqrt(Math.max(0, 1 - Math.pow((t - 0.9) / 0.1, 2)));
    for (const L of ledges) p *= 1 - 0.045 * smooth(L - 0.012, L + 0.012, t + 0.03 * fbm(sa * 3 + seed, ca * 3));
    // rounded buttresses between tight water-cut joints
    const flute = Math.pow(Math.abs(Math.sin(a * 11 + 5 * fbm(sa * 2.3, ca * 2.3 + seed))), 0.35);
    p *= 1 - 0.075 * (1 - flute) * smooth(0.1, 0.2, t) * (1 - smooth(0.86, 0.98, t));
    for (const c of cuts) {
      const q = 1 - angle(a, c.a) / c.w;
      if (q > 0) p *= 1 - c.d * Math.pow(q, 0.8) * smooth(c.from, c.from + 0.16, t) * smooth(0.02, 0.14, t);
    }
    p *= 1 + 0.035 * fbm(sa * 13 + t * 7, ca * 13 + t * 19 + seed);
    // the skyline is broken: the top stands higher on some walls than on others
    const lift = 1 + 0.24 * fbm(sa * 2.4 + seed * 1.7, ca * 2.4 + seed);
    let yy = t * h * lerp(1, lift, smooth(0.45, 0.85, t));
    yy = lerp(yy, h * (1.02 + 0.06 * fbm(seed, t * 9)), smooth(0.93, 1, t));
    if (t > 0.86 && j < nv) yy += h * 0.035 * fbm(sa * 9 + seed, ca * 9 + t * 30);
    const lx = sa * k * p * rx, lz = ca * k * p * rz, c = Math.cos(ry), sn = Math.sin(ry);
    return V(x + lx * c + lz * sn, y + yy, z - lx * sn + lz * c);
  };
  grid(b, nu, nv, at, mat, { wrap: true, color });
  return at;
}
// red walls with dark desert varnish running down them and pale crowns
const jebelColor = (seed, crown) => {
  const base = rumColor(seed, crown);
  return (i, j, p, n) => {
    const c = base(i, j, p, n);
    const streak = smooth(0.56, 0.8, noise(p.x / 2.6 + p.z / 2.9 + seed * 7, p.y / 46));
    // great pale scars where slabs have fallen from the face, then the dark varnish running down
    c.lerp(col('#d2a682'), 0.75 * smooth(0.66, 0.74, noise(p.x / 17 + seed * 3, (p.y + p.z * 0.4) / 23)) * (p.y < crown ? 1 : 0));
    if (p.y > 6 && p.y < crown) c.multiplyScalar(1 - 0.34 * streak);
    // thin beds, one upon another
    const bed = (p.y + 1.4 * noise(p.x / 13, p.z / 13)) / 3.1;
    if (bed - Math.floor(bed) < 0.18) c.multiplyScalar(0.84);
    if (p.y < 7) c.lerp(col('#c47248'), 0.45 * (1 - smooth(2, 7, p.y)));
    return c.multiplyScalar(1.12);
  };
};
function talus(b, r, seed, n, spread, depth, color) {
  for (let i = 0; i < n; i++) {
    const s = 0.7 + Math.pow(r(), 2.2) * 3.6, x = (r() - 0.5) * spread, z = depth * (0.95 + r() * 0.6);
    crag(b, { x, y: -0.8, z, r: s, sx: 1 + r() * 0.8, h: s * (0.7 + r() * 0.7), seg: 7, rings: 4, seed: seed + 40 + i, rough: 0.55, mat: 'rock', color, profile: (t) => (t > 0.99 ? 0.05 : 1 - t * t * 0.55) });
  }
}

// a whole mountain: a main wall with a lower shoulder block standing against it and domes on the crown
function massif(b, seed, { w = 60, h = 70, hi = 1 } = {}) {
  const r = rng(seed * 17 + 1);
  const color = jebelColor(seed, h * 0.72);
  const nu = hi ? 132 : 36, nv = hi ? 36 : 12;
  jebel(b, { x: -w * 0.08, rx: w * 0.4, rz: w * 0.2, h, seed, nu, nv, color });
  jebel(b, { x: w * (r() < 0.5 ? 0.34 : -0.42), z: (r() - 0.3) * 8, rx: w * 0.19, rz: w * 0.15, h: h * (0.48 + r() * 0.2), seed: seed + 9, nu: hi ? 64 : 18, nv: hi ? 24 : 8, color, ry: r() * 0.6 - 0.3 });
  if (r() < 0.7) jebel(b, { x: w * (r() - 0.5) * 0.7, z: w * 0.17, rx: w * 0.14, rz: w * 0.09, h: h * (0.26 + r() * 0.16), seed: seed + 17, nu: hi ? 48 : 14, nv: hi ? 18 : 6, color, ry: r() - 0.5 });
  // low weathered domes sunk into the summit plateau
  for (let i = 0; i < (hi ? 6 : 3); i++) {
    const s = w * (0.05 + r() * 0.06);
    crag(b, { x: -w * 0.08 + (r() - 0.5) * w * 0.36, y: h * 0.82, z: (r() - 0.5) * w * 0.1, r: s, h: h * 0.14 + s * (0.3 + r() * 0.6), seg: hi ? 16 : 8, rings: hi ? 9 : 4, seed: seed + 70 + i, rough: 0.2, fluting: 0.1, mat: 'rock', color,
      profile: (t) => Math.max(0.04, Math.sqrt(Math.max(0, 1 - Math.pow(t, 2.8)))) * (1.12 - t * 0.2) });
  }
  talus(b, r, seed, hi ? 26 : 6, w * 1.05, w * 0.22, color);
}

// the Seven Pillars of Wisdom: one long mountain whose face is split into seven tall buttresses
function sevenPillars(b) {
  const r = rng(51), color = jebelColor(51, 46);
  const rx = 42, clefts = [-27, -16, -5.5, 5.5, 16, 27].map((x) => ({ a: Math.asin(x / (rx * 1.04)), w: 0.11, d: 0.42, from: 0.12 }));
  clefts.push({ a: Math.PI - 0.5, w: 0.2, d: 0.2, from: 0.3 }, { a: Math.PI + 0.7, w: 0.16, d: 0.25, from: 0.2 });
  jebel(b, { rx, rz: 14, h: 58, seed: 58, nu: 168, nv: 38, clefts, color });
  // each buttress ends in its own rounded head
  [44, 55, 61, 66, 59, 53, 42].forEach((h, i) => {
    const x = (i - 3) * 10.8;
    crag(b, { x, y: h * 0.64, z: 1.5 - Math.abs(i - 3) * 1.1, r: 5.9, h: h * 0.4, seg: 22, rings: 14, seed: 80 + i, rough: 0.16, fluting: 0.14, mat: 'rock', color,
      profile: (t) => (t < 0.62 ? 1.06 - t * 0.14 : Math.max(0.04, 0.97 * Math.sqrt(Math.max(0, 1 - Math.pow((t - 0.62) / 0.38, 2))))) });
  });
  talus(b, r, 52, 30, 96, 15, color);
}

// Um Fruth: a natural rock bridge you can walk over, two weathered stacks still joined at the top
function rockBridge(b) {
  const color = jebelColor(62, 30);
  for (const s of [-1, 1]) {
    // each pier: a fluted stack that swells into the shoulder of the arch
    jebel(b, { x: s * 12.2, y: -2, rx: 4.6, rz: 4.2, h: 17.5, seed: 63 + s, nu: 56, nv: 22, color, ry: s * 0.5 });
    jebel(b, { x: s * 16.5, y: -2, z: -1.5, rx: 4.4, rz: 3.4, h: 8.5 + s, seed: 66 + s, nu: 36, nv: 12, color, ry: -s * 0.3 });
  }
  // the span: thick and ragged at the roots, worn thin in the middle, its top flat enough to cross
  const n = 34, rows = 14;
  grid(b, rows, n, (i, k) => {
    const u = k / n * 2 - 1, a = (i / rows) * TAU, x = u * 12.4;
    const thick = 2.05 + 2.6 * Math.pow(Math.abs(u), 2.2), deep = 2.7 + 1.6 * u * u;
    const rough = 1 + 0.24 * fbm(x / 3.1 + 7, a * 1.7) + 0.14 * fbm(x * 0.9, a * 3.3);
    const cy = 13.3 + 2.8 * (1 - u * u) + 0.6 * fbm(x / 4, 3);
    const sa = Math.sin(a), ca = Math.cos(a);
    return V(x + 0.3 * fbm(x, a * 2), cy + (ca > 0 ? Math.min(ca * thick, thick * 0.62) : ca * thick) * rough, sa * deep * rough + 0.6 * fbm(x / 5, 9));
  }, 'rock', { wrap: true, color });
  folk(b, [{ x: 0.6, y: 17.35, outfit: 'thobe', top: '#e8e0d0', head: 'shemagh', headColor: '#b02a20', skin: SKIN.arab[0], seed: 4 }, { x: -1.6, y: 17.3, ry: 0.7, outfit: 'shirt', top: '#2a6a8a', bottom: '#5a5248', head: 'cap', skin: SKIN.west[0], seed: 5 }]);
}

// black goat-hair tent, long and low, open along the front, with its woven dividing curtain
function beitShaar(b, seed, w = 12) {
  const r = rng(seed), n = Math.round(w / 3);
  const roof = (u, v) => { const x = (u - 0.5) * w, ridge = 2.55 - Math.abs(Math.sin(u * n * Math.PI)) * -0.22 - 0.22; return V(x, v < 0.5 ? lerp(1.85, ridge, v * 2) : lerp(ridge, 1.35, (v - 0.5) * 2), lerp(1.9, -2.2, v)); };
  grid(b, n * 4, 6, (i, j) => roof(i / (n * 4), j / 6), 'fabric', { color: (i, j) => col(j % 3 === 1 ? '#40342c' : i % 2 ? '#221c1a' : '#2a2320') });
  grid(b, n * 4, 6, (i, j) => roof(i / (n * 4), j / 6).add(V(0, -0.04, 0)), 'fabric', { flip: true, color: () => col('#3a2e26') });
  b.quad(V(-w / 2, 0, -2.2), V(w / 2, 0, -2.2), V(w / 2, 1.38, -2.2), V(-w / 2, 1.38, -2.2), 'fabric#2a2320', { double: true });
  for (const x of [-w / 2, w / 2]) b.quad(V(x, 0, -2.2), V(x, 0, 1.2), V(x, 1.9, 1.2), V(x, 1.4, -2.2), 'fabric#261f1c', { double: true });
  for (let i = 0; i <= n; i++) b.beam(V(-w / 2 + i * w / n, 0, 1.85), V(-w / 2 + i * w / n, 1.9, 1.85), 0.09, 'wood#7a5a38');
  for (const x of [-w / 2 - 1.6, w / 2 + 1.6]) { b.beam(V(x, 0, 2.6), V(x * 0.86, 1.9, 1.85), 0.02, 'fabric#8a7a60'); b.beam(V(x, 0, -3), V(x * 0.86, 1.4, -2.2), 0.02, 'fabric#8a7a60'); }
  // rugs, long cushions, the coffee hearth
  grid(b, 24, 6, (i, j) => V(-w / 2 + 0.3 + i * (w - 0.6) / 24, 0.05, -2 + j * 0.62), 'fabric', { flip: true, color: (i, j) => col(j === 0 || j === 5 ? '#e8d0a0' : (i + j) % 4 === 0 ? '#2a1c18' : '#9a241c') });
  for (let i = 0; i < n * 2; i++) { const x = -w / 2 + 0.9 + i * (w - 1.8) / (n * 2 - 1); b.box(x - 0.55, 0.05, -2.1, x + 0.55, 0.33, -1.5, `fabric${i % 2 ? '#8a1c1c' : '#1c2a44'}`).box(x - 0.55, 0.33, -2.15, x + 0.55, 0.72, -1.9, `fabric${i % 2 ? '#1c2a44' : '#8a1c1c'}`); }
  for (let i = 0; i < 3; i++) if (r() < 0.9) person(b, { x: -w * 0.3 + i * w * 0.28, y: 0.05, z: -1.3 + r() * 0.3, ry: (r() - 0.5) * 1.2, pose: 'ground', outfit: 'thobe', top: pick(r, ['#e8e2d4', '#3a3a44', '#6a5a48', '#f2ece0']), head: 'shemagh', headColor: pick(r, ['#b02a20', '#a82418', '#e8e4da']), skin: pick(r, SKIN.arab), beard: r() < 0.7 ? '#1a1410' : undefined, seed: seed + i });
}

// low embers under a ring of stones with the long-spouted brass coffee pots
function hearth(b) {
  for (let i = 0; i < 11; i++) { const a = (i / 11) * TAU; ball(b, Math.cos(a) * 0.6, 0.08, Math.sin(a) * 0.6, 0.17, 0.12, 0.14, 'stone#6a5a50', { seg: 6, rings: 4 }); }
  for (let i = 0; i < 5; i++) { const a = i * 1.3; b.beam(V(Math.cos(a) * 0.45, 0.08, Math.sin(a) * 0.45), V(0, 0.22, 0), 0.08, 'bark#3a2a1c'); }
  for (let i = 0; i < 7; i++) ball(b, (hash(i) - 0.5) * 0.45, 0.1, (hash(i + 9) - 0.5) * 0.45, 0.09, 0.05, 0.09, { l: 'paint', c: i % 2 ? '#ff6a14' : '#ffb030', glow: 3 }, { seg: 6, rings: 3 });
  for (const [x, z, s] of [[0.42, 0.25, 1], [-0.35, 0.45, 0.75]]) { turned(b, x, 0.1, z, [[0.1 * s, 0], [0.17 * s, 0.14 * s], [0.08 * s, 0.3 * s], [0.11 * s, 0.4 * s], [0.02, 0.52 * s]], 'metal#c8963c', { seg: 12 }); b.beam(V(x + 0.14 * s, 0.1 + 0.14 * s, z), V(x + 0.34 * s, 0.1 + 0.42 * s, z), 0.03, 'metal#c8963c'); }
}

function steamTrain(b) {
  // the restored Ottoman engine and two wooden carriages on the narrow-gauge line
  const bk = 'metal#1c1c20', red = 'paint#8a2018', gold = 'metal#c89c40';
  for (let z = -22; z <= 14; z += 0.75) b.box(-1.15, 0, z - 0.12, 1.15, 0.14, z + 0.12, 'wood#4a3424');
  for (const x of [-0.55, 0.55]) b.box(x - 0.04, 0.14, -22.4, x + 0.04, 0.26, 14.4, 'metal#6a6a70');
  const wheels = (z, r) => { for (const s of [-1, 1]) b.at(s * 0.68, 0, z, 0, () => wheel(b, 0, 0.26 + r, 0, r, { tyre: 'metal#242428', rim: 'paint#8a2018', spokes: 10, w: 0.1 })); };
  [[6.6, 0.42], [8.0, 0.68], [9.5, 0.68], [11.0, 0.42]].forEach(([z, r]) => wheels(z, r));
  b.box(-0.9, 1.25, 5.6, 0.9, 1.55, 12, bk, { bottom: true });
  b.at(0, 2.35, 7.4, 0, () => { tube(b, [V(0, 0, 0), V(0, 0, 3.9)], [0.8, 0.8], bk, { seg: 18 }); for (const z of [0.3, 1.5, 2.7, 3.7]) tube(b, [V(0, 0, z), V(0, 0, z + 0.08)], [0.83, 0.83], gold, { seg: 18 }); });
  turned(b, 0, 3.05, 10.6, [[0.22, 0], [0.2, 0.7], [0.36, 1.15], [0.37, 1.25], [0.26, 1.27]], bk, { seg: 14 });
  turned(b, 0, 3.05, 8.9, [[0.36, 0], [0.34, 0.32], [0.2, 0.46], [0.01, 0.52]], gold, { seg: 12 });
  ball(b, 0, 3.32, 11.45, 0.19, 0.19, 0.12, { l: 'paint', c: '#fff0c0', glow: 2.4 });
  for (let i = 0; i < 6; i++) b.beam(V(-0.9 + i * 0.36, 0.3, 12.7), V(-0.9 + i * 0.36, 1.2, 12), 0.09, red);
  b.box(-1.05, 1.55, 5.6, 1.05, 2.5, 7.4, red);
  for (const s of [-1, 1]) for (const z of [5.65, 7.3]) b.beam(V(s * 1.0, 2.5, z), V(s * 1.0, 3.6, z), 0.1, red);
  b.box(-1.15, 3.6, 5.4, 1.15, 3.8, 7.6, bk, { bottom: true });
  person(b, { x: 0.45, y: 1.55, z: 6.4, ry: HALF_PI, outfit: 'shirt', top: '#2a2a34', bottom: '#2a2a34', head: 'cap', headColor: '#8a1c18', skin: SKIN.arab[0], seed: 8 });
  wheels(3.0, 0.42); wheels(4.6, 0.42);
  b.box(-0.95, 1.1, 2.2, 0.95, 2.6, 5.2, bk, { bottom: true });
  for (let i = 0; i < 20; i++) ball(b, (hash(i) - 0.5) * 1.5, 2.65, 2.5 + hash(i + 5) * 2.4, 0.3, 0.18, 0.3, 'paint#101012', { seg: 6, rings: 4 });
  for (const z0 of [-10.4, -19.4]) {
    for (const z of [z0 + 1.2, z0 + 2.5, z0 + 7.4, z0 + 8.7]) wheels(z - z0 + z0, 0.4);
    b.box(-1.1, 1.0, z0, 1.1, 1.3, z0 + 9.9, bk, { bottom: true });
    b.box(-1.15, 1.3, z0 + 0.7, 1.15, 2.2, z0 + 9.2, 'wood#7a3c1c');
    for (let i = 0; i <= 8; i++) for (const s of [-1, 1]) b.box(s * 1.12 - 0.04, 2.2, z0 + 0.7 + i * 1.06, s * 1.12 + 0.04, 3.2, z0 + 0.86 + i * 1.06, 'wood#7a3c1c');
    for (const s of [-1, 1]) b.quad(V(s * 1.1, 2.2, z0 + 0.8), V(s * 1.1, 2.2, z0 + 9.1), V(s * 1.1, 3.2, z0 + 9.1), V(s * 1.1, 3.2, z0 + 0.8), 'window', { double: true });
    b.box(-1.25, 3.2, z0 + 0.4, 1.25, 3.42, z0 + 9.5, 'paint#d8cbb0', { bottom: true });
    b.box(-0.7, 3.42, z0 + 1, 0.7, 3.62, z0 + 8.9, 'paint#c8bba0');
  }
}

function rumHouse(b, v, r) {
  const tone = ['#e0c098', '#d8ab84', '#e8d4b4'][v], wall = `plaster${tone}`, W = [9, 7, 10][v];
  b.box(-W / 2, -1, -4, W / 2, 3.6, 2, wall, { top: false });
  for (let x = -W / 2 + 0.8; x < W / 2 - 1.4; x += 2.6) b.opening(x, 1.1, x + 1.2, 2.5, 2.01, `shutters${['#3a6a7a', '#7a4a2a', '#4a6a4a'][v]}`, { wall, frame: 'paint#f2ead8', depth: 0.12 });
  b.opening(W / 2 - 1.5, 0.02, W / 2 - 0.5, 2.4, 2.01, `door${['#2a5a6a', '#6a3a1c', '#3a5a3a'][v]}`, { wall, frame: 'paint#f2ead8', depth: 0.15, sill: false });
  b.box(-W / 2 - 0.15, 3.6, -4.15, W / 2 + 0.15, 3.78, 2.15, 'concrete#cdb898');
  parapet(b, -W / 2, W / 2, 3.78, 1.95, { mat: wall, trim: wall, merlon: 'square', step: 0.9, h: 0.5 });
  turned(b, -W / 4, 3.78, -2, [[0.55, 0], [0.55, 1.1], [0.01, 1.3]], 'paint#e8e8e4', { seg: 10 });
  for (const x of [W / 4, W / 2 - 0.2]) b.beam(V(x, 3.6, -3), V(x, 4.9, -3), 0.12, 'concrete#b8a488');
  b.box(-W / 2 - 0.3, -0.3, 2.0, -0.6, 1.3, 2.3, wall);
}

function rumSigns(kit) {
  const s = boards(kit);
  return {
    station: s('محطة وادي رم', 'WADI RUM STATION · HEJAZ RAILWAY', '#5a3418', '#fff0d0', 4.6), visitor: s('مركز زوار وادي رم', 'VISITOR CENTRE', '#7a3a18', '#fff6dc', 4),
    shop: s('بقالة رم', 'RUM MARKET', '#1c5a4a'), camp: s('مخيم بدوي', 'BEDOUIN CAMP', '#4a2a14'), spring: s('عين لورنس', "LAWRENCE'S SPRING", '#5a3418', '#fff6dc', 3.4),
  };
}

async function rumInit(assets, kit) {
  await herd(kit, ['camel'], ['camel', { lie: true }], ['goat', { desert: true }], ['sheep']);
  const { parts, make, small, lod } = partsFor(kit, 'wr');
  const sg = rumSigns(kit);
  // broad mountains, longer than they are tall
  const JEBELS = [{ w: 120, h: 68 }, { w: 100, h: 68 }, { w: 170, h: 58 }];
  for (let v = 0; v < 3; v++) lod(`massif${v}`, (b) => massif(b, 3 + v * 11, JEBELS[v]), (b) => massif(b, 3 + v * 11, { ...JEBELS[v], hi: 0 }));
  await kit.breathe();
  const fallen = (b, seg, rings, list) => {
    for (const [x, z, sc] of list) jebel(b, { x, y: -0.5, z, rx: sc * 1.05, rz: sc * 0.85, h: sc * (0.9 + hash(x + 3) * 0.6), seed: 7 + x, nu: seg, nv: rings, ry: hash(x + 9) * 3, color: jebelColor(9, 99) });
  };
  lod('boulder', (b) => fallen(b, 30, 9, [[0, 0, 3.0], [3.9, 1.4, 1.6], [-3.4, 1.7, 1.3], [1.4, 3.4, 0.8]]), (b) => fallen(b, 10, 4, [[0, 0, 3.0]]));
  make('pillars', sevenPillars);
  make('bridge', rockBridge);
  // the sandstone itself: photographed rock and its beds over the painted colours (rock.js)
  const sandstone = kitStone(kit, { map: 'grey', tile: 13, fine: 2.6, relief: 1.35, hue: 0.2, strata: 0.45, bed: 1.7, streak: 0.3, cracks: 0.85, layer: Object.keys(LAYERS).indexOf('rock'), photo: 1 });
  for (const n of ['massif0', 'massif1', 'massif2', 'boulder', 'pillars', 'bridge']) if (parts[`wr_${n}`].material === kit.material) parts[`wr_${n}`].material = sandstone;
  await kit.breathe();
  for (const tall of [true, false]) lod(tall ? 'acacia' : 'broom', (b) => (tall ? acacia(b, rng(3)) : shrub(b, rng(4), ['leaf#8a9060', 'leaf#a8a870', 'leaf#6a7448'], 0.8, 120)), (b) => (tall ? acacia(b, rng(3), 1) : shrub(b, rng(4), ['leaf#8a9060', 'leaf#a8a870', 'leaf#6a7448'], 0.8, 30)));
  small('tuft', (b) => drybush(b, rng(6), 0.55, '#a89a68'));
  make('train', steamTrain);
  make('station', (b) => {
    const st = 'stone#c89a70';
    b.box(-8, -1, -4.5, 8, 0.5, 2.6, 'stone#a8825c');
    b.box(-6, 0.5, -4, 6, 4.4, 0, st, { top: false });
    for (let i = 0; i < 4; i++) archBay(b, { x0: -6 + i * 3, x1: -3 + i * 3, y0: 0.5, y1: 4.4, z: 0.02, type: 'round', w: 1.5, sill: i === 1 ? 0.55 : 1.4, apex: 3.6, depth: 0.3, wall: st, fill: i === 1 ? 'door#4a6a5a' : 'archwindow', trim: 'stone#e0c8a0' });
    b.hip(0, 4.4, -2, 12, 4, 1.4, 'tile#a0503a', { over: 0.7 });
    b.sign(sg.station, 0, 4.0, 0.6, { width: 5 });
    turned(b, 8.6, 0, -1, [[0.2, 0], [0.18, 3.6]], 'metal#3a3a3e', { seg: 8 }); turned(b, 8.6, 3.6, -1, [[1.1, 0], [1.1, 1.3], [0.9, 1.45]], 'metal#5a4a3a', { seg: 14 });
  });
  for (let v = 0; v < 3; v++) make(`house${v}`, (b) => rumHouse(b, v, rng(90 + v)));
  make('visitor', (b) => {
    const st = 'stone#d0a074';
    b.box(-12, -1, -6, 12, 0.2, 2.4, 'stone#a8825c');
    for (const [x0, x1, h] of [[-12, -4, 4.4], [-4, 4, 6], [4, 12, 4.4]]) { b.box(x0, 0.2, -6, x1, h, -1, st); for (let i = 0; i < 3; i++) archBay(b, { x0: x0 + i * 8 / 3, x1: x0 + (i + 1) * 8 / 3, y0: 0.2, y1: h - 0.3, z: -0.96, type: 'pointed', w: 1.6, sill: 0.25, apex: h - 1, depth: 0.5, wall: st, fill: 'door#4a2a18', trim: 'stone#e8d0a8' }); parapet(b, x0, x1, h, -1.1, { mat: st, trim: 'stone#e8d0a8', merlon: 'square', step: 1.0 }); }
    b.sign(sg.visitor, 0, 6.9, -1, { width: 6 });
    for (const x of [-9, 9]) { b.beam(V(x, 0.2, 1.6), V(x, 7, 1.6), 0.1, 'metal#c8c8c8'); b.quad(V(x, 5.6, 1.6), V(x + 2.1, 5.6, 1.6), V(x + 2.1, 6.9, 1.6), V(x, 6.9, 1.6), x < 0 ? 'fabric#c8141e' : 'fabric#1a6a3a', { double: true }); }
  });
  make('mosque', (b) => {
    const w = 'plaster#ead8b8';
    b.box(-6, -1, -8, 6, 4.2, 0, w);
    for (let i = 0; i < 4; i++) archBay(b, { x0: -6 + i * 3, x1: -3 + i * 3, y0: 0, y1: 4.2, z: 0.02, type: 'pointed', w: 1.4, sill: 1, apex: 3.3, depth: 0.25, wall: w, fill: 'archwindow', trim: 'paint#3a7a5a' });
    parapet(b, -6, 6, 4.2, -0.1, { mat: w, trim: w, merlon: 'square', step: 0.8, h: 0.6 });
    turned(b, 0, 4.2, -4, [[2.6, 0], [2.6, 0.7], [2.4, 1.6], [1.6, 2.5], [0.7, 2.95], [0.04, 3.1]], 'paint#3a7a5a', { seg: 18 });
    turned(b, 7.4, -1, -1, [[0.95, 0], [0.8, 11], [1.2, 11.4], [1.2, 12.4], [0.65, 12.45], [0.6, 14.4], [0.75, 14.6], [0.5, 15.2], [0.02, 16.6]], w, { seg: 12 });
    ball(b, 7.4, 15.9, -1, 0.18, 0.18, 0.18, 'metal#d8b048');
  });
  make('tents', (b) => { b.at(-8, 0, -1, 0.16, () => beitShaar(b, 41, 12)); b.at(7, 0, -2, -0.2, () => beitShaar(b, 47, 9)); b.at(-0.5, 0, 3.2, 0, () => hearth(b)); });
  make('camp', (b) => {
    // the guests' dome tents and lanterns on the sand
    for (const [x, z, rr] of [[-9, 0, 3.2], [0, -5, 3.4], [9.5, 1, 3]]) {
      turned(b, x, 0, z, [[rr, 0], [rr * 0.97, rr * 0.25], [rr * 0.82, rr * 0.56], [rr * 0.52, rr * 0.8], [0.02, rr * 0.9]], 'fabric', { seg: 20, color: (i, j) => col(i % 4 === 0 ? '#c8c0b0' : '#e8e2d4') });
      b.at(x, 0, z, 0, () => { b.quad(V(-0.6, 0, rr * 1.0), V(0.6, 0, rr * 1.0), V(0.5, 1.7, rr * 0.82), V(-0.5, 1.7, rr * 0.82), 'window'); });
    }
    for (let i = 0; i < 9; i++) { const x = -10 + i * 2.5, z = 4.6 + Math.sin(i * 1.7); b.beam(V(x, 0, z), V(x, 0.7, z), 0.05, 'metal#4a3a2a'); ball(b, x, 0.85, z, 0.11, 0.16, 0.11, { l: 'paint', c: '#ffb050', glow: 2.6 }, { seg: 7, rings: 5 }); }
    b.sign(sg.camp, 4.8, 1.7, 4.4, { width: 2.6 }); for (const x of [3.7, 5.9]) b.beam(V(x, 0, 4.4), V(x, 1.5, 4.4), 0.08, 'wood#6a4a2c');
  });
  make('camels', (b) => { const tones = ['#8a1c24', '#1c3a5a', '#7a2a4a']; for (let i = 0; i < 4; i++) beast(b, 'camel', { x: -4.5 + i * 3.1, z: (i % 2) * 1.2 - 0.6, ry: 1.2 + i * 0.25, seed: 55 + i, cloth: tones[i % 3], cloth2: tones[(i + 1) % 3], pose: i === 3 ? 'lie' : 'stand' }); });
  make('caravan', (b) => {
    for (let i = 0; i < 5; i++) {
      const z = -i * 4.2;
      beast(b, 'camel', { z, ry: 0, seed: 70 + i, cloth: i % 2 ? '#1c3a5a' : '#8a1c24', pose: 'walk', walking: true });
      // the lead rope from this camel's nose to the saddle of the one in front
      if (i) b.beam(V(0, 2.06, z + 1.92), V(0.12, 1.95, z + 2.6), 0.02, 'fabric#8a7a60').beam(V(0.12, 1.95, z + 2.6), V(0.12, 2.1, z + 3.75), 0.02, 'fabric#8a7a60');
      if (i % 2 === 0) person(b, { y: 1.7, z: z - 0.1, pose: 'sit', outfit: 'thobe', top: i ? '#6a5a48' : '#e8e2d4', head: 'shemagh', headColor: '#b02a20', skin: SKIN.arab[i % 3], seed: 75 + i });
    }
    folk(b, [{ x: 0.9, z: 3.0, pose: 'walk', outfit: 'thobe', top: '#4a3a34', head: 'shemagh', headColor: '#a82418', skin: SKIN.arab[1], seed: 79 }]);
  });
  make('goats', (b) => { const r = rng(81); for (let i = 0; i < 17; i++) beast(b, i % 4 === 3 ? 'sheep' : 'goat', { x: (r() - 0.5) * 10, z: (r() - 0.5) * 6, ry: r() * 6, coat: pick(r, ['#1c1814', '#2a201a', '#5a3a24', '#e8e0d0']), s: 0.8 + r() * 0.3, pose: r() < 0.4 ? 'walk' : 'stand', detail: 2, seed: 82 + i }); });
  make('pickups', (b) => {
    for (const [x, ry, c] of [[-3.4, 0.5, '#e8e4da'], [2.4, -0.35, '#8a2a1c']]) b.at(x, 0, 0, ry, () => {
      for (const s of [-1, 1]) for (const z of [-1.5, 1.5]) b.at(s * 0.95, 0, z, 0, () => wheel(b, 0, 0.45, 0, 0.45, { w: 0.3, spokes: 6 }));
      b.box(-0.95, 0.55, -2.4, 0.95, 1.1, 2.4, `paint${c}`, { bottom: true }).box(-0.92, 1.1, 0.3, 0.92, 1.95, 1.35, `paint${c}`);
      for (const s of [-1, 1]) { b.quad(V(s * 0.93, 1.3, 0.4), V(s * 0.93, 1.3, 1.25), V(s * 0.93, 1.85, 1.25), V(s * 0.93, 1.85, 0.4), 'glass#8aa8b8', { double: true }); b.box(s * 0.62 - 0.22, 1.1, -2.2, s * 0.62 + 0.22, 1.45, 0.1, 'fabric#8a1c1c'); for (const z of [-2.3, 0.15]) b.beam(V(s * 0.9, 1.1, z), V(s * 0.9, 2.5, z), 0.07, 'metal#3a3a3e'); }
      b.quad(V(-0.82, 1.3, 1.37), V(0.82, 1.3, 1.37), V(0.82, 1.85, 1.37), V(-0.82, 1.85, 1.37), 'glass#8aa8b8');
      b.box(-1.0, 2.5, -2.4, 1.0, 2.58, 0.25, 'fabric#2a2320', { bottom: true });
    });
  });
  make('inscriptions', (b) => {
    // ancient drawings of camels, hunters and script pecked into a dark varnished wall
    rockFace(b, { x0: -11, x1: 11, y: -1, h: 13, depth: 0.7, back: 7, seed: 91, nu: 30, nv: 18, mat: 'plaster', color: rumColor(91, 30), ledge: 6, crack: 0.5, lean: 0.02, carve: (p) => { if (Math.abs(p.x) < 8 && p.y > 0.6 && p.y < 6.5) p.z = 1.3; return p; } });
    b.quad(V(-7.8, 0.8, 1.36), V(7.8, 0.8, 1.36), V(7.8, 6.2, 1.36), V(-7.8, 6.2, 1.36), 'plaster#6a3426');
    const k = 'paint#e8c8a0', line = (a, c, w = 0.09) => b.beam(a, c, w, k);
    const camel = (x, y, s) => { const P = (u, v) => V(x + u * s, y + v * s, 1.42); [[[-0.7, 0.9], [0.5, 0.9]], [[-0.7, 0.9], [-0.1, 1.45]], [[-0.1, 1.45], [0.5, 0.9]], [[0.5, 0.9], [0.95, 1.6]], [[0.95, 1.6], [1.25, 1.55]], [[-0.7, 0.9], [-0.8, 0]], [[-0.45, 0.9], [-0.4, 0]], [[0.25, 0.9], [0.2, 0]], [[0.5, 0.9], [0.6, 0]], [[-0.7, 0.9], [-0.95, 0.6]]].forEach(([a, c]) => line(P(...a), P(...c), 0.08 * s)); };
    camel(-6, 1.4, 1.3); camel(-3.1, 2.0, 1.0); camel(-0.6, 1.5, 0.85); camel(4.6, 3.4, 0.7);
    for (const [x, y] of [[2.0, 1.4], [3.2, 1.6]]) { line(V(x, y + 0.6, 1.42), V(x, y + 1.6, 1.42)); ball(b, x, y + 1.85, 1.38, 0.18, 0.18, 0.04, k); for (const s of [-1, 1]) { line(V(x, y + 0.6, 1.42), V(x + s * 0.4, y, 1.42)); line(V(x, y + 1.3, 1.42), V(x + s * 0.55, y + 1.0, 1.42)); } }
    const r = rng(92);
    for (let i = 0; i < 60; i++) { const x = -6.8 + (i % 20) * 0.34 + r() * 0.08, y = 5.4 - Math.floor(i / 20) * 0.5; line(V(x, y, 1.42), V(x + (r() - 0.5) * 0.28, y + r() * 0.34, 1.42), 0.05); }
  });
  make('spring', (b) => {
    for (const [x, z, s] of [[-3, -1, 2.6], [2.8, -1.5, 3.1], [0, -3, 3.8]]) crag(b, { x, y: -0.5, z, r: s, h: s * 1.7, seg: 16, rings: 10, seed: 95 + x, rough: 0.3, fluting: 0.1, mat: 'plaster', color: rumColor(95, 99), profile: (t) => 1.1 - t * t * 0.8 });
    b.box(-2.2, -0.3, 0.6, 2.2, 0.6, 1.8, 'stone#a8825c'); b.box(-2, 0.4, 0.75, 2, 0.56, 1.65, 'glass#4a8a8a');
    const r = rng(96);
    for (let i = 0; i < 130; i++) ball(b, (r() - 0.5) * 4.6, 0.7 + r() * 2.6 * r(), -0.3 + r() * 0.8, 0.11, 0.09, 0.07, `leaf${pick(r, ['#4a7a2a', '#6a9a34', '#3a6a24'])}`, { seg: 5, rings: 3 });
    b.sign(sg.spring, 4.6, 1.5, 1.6, { width: 2.8 }); for (const x of [3.4, 5.8]) b.beam(V(x, 0, 1.6), V(x, 1.3, 1.6), 0.08, 'wood#6a4a2c');
    beast(b, 'camel', { x: -4.4, z: 1.8, ry: 1.9, seed: 97, cloth: '#1c3a5a' });
  });
  make('shop', (b) => {
    const w = 'plaster#d8b48c';
    b.box(-4, -0.6, -3.6, 4, 3.4, 0, w);
    b.quad(V(-3, 0.05, 0.02), V(3, 0.05, 0.02), V(3, 2.6, 0.02), V(-3, 2.6, 0.02), 'shop');
    b.sign(sg.shop, 0, 3.05, 0.1, { width: 3.6 });
    awning(b, -3.6, 3.6, 2.75, 0.1, 1.7, 'fabric#7a2a1c', { drop: 0.35 });
    const r = rng(98);
    for (let i = 0; i < 4; i++) sack(b, r, -2.6 + i * 0.6, 0, 1.0, '#c8a878');
  });

  const populate = (f) => {
    for (let s = f.s0; s < f.s0 + f.length; s += 1) {
      const seg = f.segmentAt(s), id = seg.id;
      // the great jebels stand apart, the valley floor running between them
      if (id !== 'village' && s % 190 === 40) for (const side of [-1, 1]) {
        const at = s + (side > 0 ? 0 : 95), d = side * (f.half + 92 + f.rnd() * 80), k = (f.rnd() * 3) | 0;
        f.put(`wr_massif${k}`, at, d, { face: 'road', y: f.groundY(at, d) - 2, rot: (f.rnd() - 0.5) * 0.7, scale: 0.8 + f.rnd() * 0.45 });
      }
      if (id === 'village' && s % 330 === 120) f.put('wr_massif1', s, -(f.half + 130), { face: 'road', y: -3, scale: 1.3 });
      if (id !== 'village' && s % 31 === 9) for (const side of [-1, 1]) { const d = side * (f.half + 16 + f.rnd() * 70); if (f.rnd() < 0.6 && f.free(s, d, 4)) f.put('wr_boulder', s, d, { y: f.groundY(s, d) - 0.2, rot: f.rnd() * 6, scale: 0.5 + f.rnd() * 1.1 }); }
      if (id === 'village' && s % 17 === 8) for (const side of [-1, 1]) {
        const d = side * (f.half + 9 + f.rnd() * 5);
        if (f.rnd() < 0.68 && f.free(s, d, 4)) { f.put(`wr_house${(f.rnd() * 3) | 0}`, s, d, { face: 'road', rot: (f.rnd() - 0.5) * 0.4, y: f.roadY(s) - 0.15 }); f.reserve(s - 5.5, s + 5.5, d - 4.5, d + 4.5); }
      }
    }
  };

  const events = {
    train(f) {
      const d = -(f.half + 16), m = liveMesh(f, parts, 'wr_train', f.at, d, f.roadY(f.at) - 0.1, f.heading(f.at));
      let z = 0;
      const base = m.position.clone(), h = f.heading(f.at);
      return { update: ({ dt }) => { z = Math.min(160, z + dt * 3); m.position.set(base.x + Math.sin(h) * z, base.y, base.z + Math.cos(h) * z); } };
    },
    station(f) { f.put('wr_station', f.at, f.half + 13, { face: 'road', y: f.roadY(f.at) - 0.2 }); },
    camels: placer('wr')('camels', 9, 1),
    camels_far: (f) => { f.put('wr_camels', f.at, -(f.half + 17), { face: 'road', y: f.groundY(f.at, -(f.half + 17)), scale: 1.05 }); },
    caravan(f) { return walkers(f, parts, 'wr_caravan', f.params.d || 14); },
    visitor(f) { f.put('wr_visitor', f.at, f.half + 16, { face: 'road', y: f.roadY(f.at) - 0.2 }); },
    mosque(f) { f.put('wr_mosque', f.at, -(f.half + 15), { face: 'road', y: f.roadY(f.at) - 0.2 }); },
    shop: placer('wr')('shop', 6.5, 1),
    pickups: (f) => { const d = -(f.half + 8); f.put('wr_pickups', f.at, d, { face: 'road', y: f.groundY(f.at, d) }); },
    // turned a shoulder to on-coming traffic, so the seven buttresses show on the way in
    pillars(f) { const d = f.half + 96; f.put('wr_pillars', f.at + 70, d, { face: 'road', rot: 0.65, y: f.groundY(f.at + 70, d) - 2 }); },
    spring: (f) => { const d = f.half + 10; f.put('wr_spring', f.at, d, { face: 'road', y: f.groundY(f.at, d) }); },
    inscriptions: (f) => { const d = -(f.half + 13); f.put('wr_inscriptions', f.at, d, { face: 'road', y: f.groundY(f.at, d) - 0.2 }); },
    rockbridge: (f) => { const d = f.params.d || 36; f.put('wr_bridge', f.at, d, { face: 'road', rot: 0.75 * Math.sign(d), y: f.groundY(f.at, d) }); },
    goats: (f) => { const d = -(f.half + 12); f.put('wr_goats', f.at, d, { face: 'road', y: f.groundY(f.at, d) }); },
    tents: (f) => { const d = (f.params.side || 1) * (f.half + 15); f.put('wr_tents', f.at, d, { face: 'road', y: f.groundY(f.at, d) - 0.03 }); },
    camp: (f) => { const d = -(f.half + 20); f.put('wr_camp', f.at, d, { face: 'road', y: f.groundY(f.at, d) - 0.03 }); },
  };

  return {
    parts, populate, events,
    backdrop(b) {
      // ring after ring of flat-topped sandstone, each paler with distance
      for (const [r0, r1, h, haze, order, seed] of [[620, 840, 120, 0.14, -20, 3], [1100, 1420, 190, 0.34, -25, 8], [1900, 2500, 300, 0.55, -32, 13]]) {
        b.range({ r0, r1, na: 1080, nr: 26, height: (x, z, th, t) => {
          const block = b.step(0.02, 0.14, b.fbm(x / (260 + seed * 12) + seed, z / (260 + seed * 12)));
          const tier = 0.62 + 0.38 * b.step(0.14, 0.34, b.fbm(x / 190 + seed, z / 190));
          return b.crest(t, x, z) * b.sunGap(th, 0.34) * h * (0.02 + 0.98 * block * tier) * (0.84 + 0.22 * b.ridged(x / 30, z / 30));
        } }, { rock: '#a85a3a', rock2: '#c88460', veg: '#b87048', vegLine: 6, vegAmt: 0.3, strata: 0.5, haze, bump: 1.6, mist: 0.3 }, order);
      }
    },
    setNight() {},
  };
}

const RUM_SAND = dunes({ height: 3.2, length: 70, from: 20 });

const WADIRUM = {
  id: 'jo-wadirum', country: 'Jordan', name: 'Wadi Rum', flag: '🇯🇴', continent: 'middle-east', leftHand: false,
  blurb: 'Sa mạc cát đỏ giữa những núi sa thạch dựng đứng, lều Bedouin và đoàn lạc đà lúc hoàng hôn',
  kind: ['desert', 'canyon'], season: 'spring',
  road: { lanes: 2, laneWidth: 3.2, shoulder: 0.5, surface: 'asphalt', bend: 0.65, markings: { centre: 'dashed-white', edge: 'white' }, height: (s) => 3 + 1.2 * Math.sin(s / 420) },
  times: { sunset: 6, dawn: 4, day: 2, night: 2 },
  weather: { clear: 9, overcast: 0.5, rain: 0.1, storm: 0.2, snow: 0, fog: 0.2 },
  air: { tint: '#e0a880', mix: 0.12, near: 280, far: 1700 },
  life: [],
  traffic: {
    density: 0.18,
    mix: { pickup: 5, suv: 3, sedan: 1.5, minivan: 1, bus: 0.5, boxtruck: 0.4 },
  },
  people: { density: 0.25, dress: ['áo thobe dài và khăn shemagh đỏ trắng', 'abaya đen', 'đồ du khách quấn khăn'], activities: ['pha cà phê trên than', 'dắt lạc đà', 'chăn dê', 'lái xe bán tải chở khách'] },
  signs: { style: 'vienna', lang: 'ar', name: 'وادي رم', alt: 'Wadi Rum', board: { bg: '#6a3a18' } },
  authentic: {
    train: 'Đầu máy hơi nước của đường sắt Hejaz thời Ottoman, ga gần Wadi Rum',
    station: 'Nhà ga đá của tuyến Hejaz',
    camels: 'Lạc đà một bướu của người Bedouin với yên phủ vải dệt đỏ',
    camels_far: 'Lạc đà nghỉ trên cát',
    caravan: 'Đoàn lạc đà chở khách đi qua thung lũng',
    visitor: 'Trung tâm du khách đá ở cửa khu bảo tồn Wadi Rum',
    mosque: 'Thánh đường nhỏ của làng Rum',
    shop: 'Tiệm tạp hóa làng Rum',
    pickups: 'Xe bán tải 4x4 gắn ghế thùng chở khách dạo sa mạc',
    pillars: 'Bảy Cột Trụ Trí Tuệ, khối núi đặt theo tên cuốn sách của T. E. Lawrence',
    spring: 'Suối Lawrence dưới chân núi, nơi lạc đà uống nước',
    inscriptions: 'Hình khắc đá Thamud và Nabataean ở hẻm Khazali',
    rockbridge: 'Cầu đá tự nhiên Um Fruth',
    goats: 'Đàn dê đen do phụ nữ Bedouin chăn',
    tents: 'Lều bayt al-shaar dệt lông dê và bếp cà phê dallah',
    camp: 'Trại nghỉ lều vòm và đèn lồng giữa cát',
    meteors: 'Trời đêm Wadi Rum nổi tiếng trong vắt, đầy sao và sao băng',
    birds: 'Chim lượn quanh vách núi',
  },
  route: {
    length: 6000, limit: 50,
    zones: [{ from: 0, limit: 50 }, { from: 1100, limit: 30 }, { from: 2100, limit: 50 }, { from: 4800, limit: 40 }],
    blend: 110,
    segments: [
      { at: 0, id: 'station', name: 'Ga đường sắt Hejaz', pavement: 0, verge: 2,
        terrain: sides(flat({ drop: 0.15, rough: 0.12 }), RUM_SAND),
        ground: { verge: ['sand', [1.12, 0.78, 0.56]], land: ['sand', [1.2, 0.76, 0.52]] },
        plants: [
          { kind: 'wr_broom', per100: 10, d: [8, 60], side: 'right', scale: [0.5, 1.1] },
          { kind: 'wr_tuft', per100: 40, d: [5, 40], scale: [0.6, 1.2], bias: 1 },
          { kind: 'wr_acacia', per100: 1.4, d: [24, 70], side: 'right', scale: [0.8, 1.2] },
        ] },
      { at: 1100, id: 'village', name: 'Làng Rum dưới chân núi', pavement: 1.6, kerb: '#c8a080', verge: 2,
        terrain: sides(flat({ drop: 0.1, rough: 0.1 })),
        ground: { pave: ['soil', [1.2, 0.88, 0.66]], verge: ['sand', [1.1, 0.78, 0.56]], land: ['sand', [1.14, 0.78, 0.55]] },
        plants: [
          { kind: 'wr_acacia', per100: 3, d: [6, 9], scale: [0.6, 0.9] },
          { kind: 'palm', per100: 3, d: [18, 40], h: [5, 8] },
          { kind: 'wr_tuft', per100: 20, d: [6, 40], scale: [0.6, 1] },
        ] },
      { at: 2100, id: 'valley', name: 'Thung lũng đỏ', pavement: 0, verge: 2,
        terrain: sides(RUM_SAND),
        ground: { verge: ['sand', [1.18, 0.74, 0.5]], land: ['sand', [1.28, 0.72, 0.46]] },
        plants: [
          { kind: 'wr_broom', per100: 9, d: [7, 70], scale: [0.5, 1.2] },
          { kind: 'wr_tuft', per100: 34, d: [5, 50], scale: [0.6, 1.3], bias: 1 },
          { kind: 'wr_acacia', per100: 1.2, d: [14, 80], scale: [0.8, 1.3] },
        ] },
      { at: 3500, id: 'bridge', name: 'Cầu đá và cát vàng', pavement: 0, verge: 2,
        terrain: sides(dunes({ height: 2, length: 90, from: 16 })),
        ground: { verge: ['sand', [1.2, 0.86, 0.6]], land: ['sand', [1.28, 0.9, 0.6]] },
        plants: [
          { kind: 'wr_broom', per100: 12, d: [7, 60], scale: [0.5, 1.1] },
          { kind: 'wr_tuft', per100: 30, d: [5, 40], scale: [0.6, 1.2], bias: 1 },
          { kind: 'wr_acacia', per100: 1.6, d: [12, 60], scale: [0.8, 1.3] },
        ] },
      { at: 4700, id: 'camps', name: 'Trại Bedouin lúc chiều tà', pavement: 0, verge: 2,
        terrain: sides(dunes({ height: 3.6, length: 80, from: 30 })),
        ground: { verge: ['sand', [1.18, 0.72, 0.48]], land: ['sand', [1.26, 0.68, 0.44]] },
        plants: [
          { kind: 'wr_broom', per100: 7, d: [8, 60], scale: [0.5, 1] },
          { kind: 'wr_tuft', per100: 24, d: [5, 50], scale: [0.6, 1.2], bias: 1 },
          { kind: 'wr_acacia', per100: 1, d: [30, 70], scale: [0.8, 1.2] },
        ] },
    ],
    events: [
      { at: 110, span: 40, kind: 'train', name: 'Tàu hơi nước Hejaz', lead: 700, trail: 300, clear: [[-24, -10]] },
      { at: 260, span: 20, kind: 'station', name: 'Ga đá giữa sa mạc', lead: 600, clear: [3, 26] },
      { at: 450, span: 14, kind: 'camels', name: 'Lạc đà chờ khách', clear: [3, 18] },
      { at: 640, span: 24, kind: 'caravan', name: 'Đoàn lạc đà', lead: 500, params: { d: -15 } },
      { at: 820, span: 14, kind: 'pickups', name: 'Xe bán tải sa mạc', clear: [[-16, -3]] },
      { at: 1010, kind: 'birds', name: 'Chim ưng trên cao', lead: 500, params: { d: 36, height: 26, count: 2, color: '#3a2a1c', size: 1.6 } },
      { at: 1180, span: 26, kind: 'visitor', name: 'Trung tâm du khách', lead: 600, clear: [3, 30] },
      { at: 1360, span: 10, kind: 'shop', name: 'Tiệm tạp hóa làng Rum', clear: [3, 12] },
      { at: 1540, span: 16, kind: 'mosque', name: 'Thánh đường làng Rum', lead: 600, clear: [[-28, -3]] },
      { at: 1720, span: 14, kind: 'pickups', name: 'Bến xe 4x4', clear: [[-16, -3]] },
      { at: 1900, span: 14, kind: 'goats', name: 'Đàn dê về làng', clear: [[-20, -3]] },
      { at: 2060, span: 14, kind: 'camels', name: 'Lạc đà rời làng', clear: [3, 18] },
      { at: 2300, span: 80, kind: 'pillars', name: 'Bảy Cột Trụ Trí Tuệ', lead: 1200, trail: 320, clear: [[50, 140]] },
      { at: 2460, span: 14, kind: 'spring', name: 'Suối Lawrence', clear: [3, 18] },
      { at: 2640, span: 30, kind: 'caravan', name: 'Đoàn lạc đà trong thung lũng', lead: 500, params: { d: 13 } },
      { at: 2830, span: 24, kind: 'inscriptions', name: 'Hình khắc đá cổ Khazali', clear: [[-24, -3]] },
      { at: 3020, span: 24, kind: 'tents', name: 'Lều lông dê mời cà phê', clear: [3, 34], params: { side: 1 } },
      { at: 3200, kind: 'birds', name: 'Chim lượn vách đá', params: { d: -50, count: 12, height: 24, color: '#2a2420', size: 1 } },
      { at: 3380, span: 14, kind: 'camels_far', name: 'Lạc đà trên cát đỏ', clear: [[-26, -8]] },
      { at: 3600, span: 14, kind: 'goats', name: 'Người chăn dê', clear: [[-20, -3]] },
      { at: 3850, span: 40, kind: 'rockbridge', name: 'Cầu đá Um Fruth', lead: 800, trail: 200, clear: [[18, 62]] },
      { at: 4040, span: 14, kind: 'pickups', name: 'Khách leo cầu đá', clear: [[-16, -3]] },
      { at: 4220, span: 30, kind: 'caravan', name: 'Bóng lạc đà dài', lead: 500, params: { d: -14 } },
      { at: 4400, span: 14, kind: 'spring', name: 'Vũng nước dưới đá', clear: [3, 18] },
      { at: 4580, span: 14, kind: 'camels', name: 'Lạc đà nằm nghỉ', clear: [3, 18] },
      { at: 4800, span: 26, kind: 'tents', name: 'Trại Bedouin', clear: [[-34, -3]], params: { side: -1 } },
      { at: 4980, span: 30, kind: 'camp', name: 'Lều vòm và đèn lồng', clear: [[-34, -3]] },
      { at: 5180, span: 26, kind: 'tents', name: 'Bếp lửa chiều', clear: [3, 34], params: { side: 1 } },
      { at: 5360, span: 40, kind: 'rockbridge', name: 'Vòm đá lúc hoàng hôn', lead: 800, clear: [[-62, -18]], params: { d: -42 } },
      { at: 5540, span: 30, kind: 'caravan', name: 'Đoàn lạc đà cuối ngày', lead: 500, params: { d: 16 } },
      { at: 5720, span: 30, kind: 'camp', name: 'Trại đêm', clear: [[-34, -3]] },
      { at: 5800, kind: 'meteors', name: 'Sao băng trên sa mạc', lead: 600 },
      { at: 5900, span: 14, kind: 'camels_far', name: 'Lạc đà dưới trời sao', clear: [[-26, -8]] },
    ],
  },
  init: rumInit,
};

/* ====================================================================================
   DUBAI: dhows and abras on the Creek, the wind towers of Al Fahidi, the spice and gold souk, the
   glass boulevard with its needle tower and fountains, and the red dunes outside the city.
   ==================================================================================== */
// coral-stone courtyard house with its barjeel wind tower and mangrove-pole spouts
function windHouse(b, v, r) {
  const tone = ['#dcc4a0', '#d4b48c', '#e6d4b4'][v], wall = `plaster${tone}`, trim = 'plaster#ecdcc0', W = [9, 7.5, 11][v], H = [4.6, 6.4, 3.9][v];
  const wood = 'wood#4a2e18';
  b.box(-W / 2 - 0.2, -1, -6, W / 2 + 0.2, 0.3, 2.3, 'stone#c4ac88');
  b.box(-W / 2, 0.3, -5.8, W / 2, H, 2, wall, { top: false });
  b.box(-W / 2, H, -5.8, W / 2, H + 0.12, 2, 'plaster#c8b08c');
  // coral-rag footing where the plaster has worn away
  b.box(-W / 2 - 0.02, 0.3, 1.98, W / 2 + 0.02, 0.95, 2.03, 'rubble#c2a882', { top: true });
  parapet(b, -W / 2, W / 2, H + 0.12, 1.95, { mat: wall, trim, merlon: 'square', step: [0.8, 1.1, 0.65][v], h: 0.55 });
  // the tall blind niches that relieve these walls
  const niche = (x, y0, y1, w = 0.62) => archBay(b, { x0: x - w / 2 - 0.08, x1: x + w / 2 + 0.08, y0, y1: y1 + 0.1, z: 2.035, type: 'pointed', w, sill: y0 + 0.06, apex: y1, depth: 0.09, wall, fill: `plaster${['#c2a882', '#bc9c76', '#ccb896'][v]}`, trim, trimW: 0.05, seg: 8 });
  const lattice = (x, y, w = 1, h = 1.3) => b.opening(x - w / 2, y, x + w / 2, y + h, 2.01, 'lattice#4a2e18', { wall, frame: wood, depth: 0.18 });
  if (v === 0) {
    archBay(b, { x0: -1.3, x1: 1.3, y0: 0.3, y1: 3.6, z: 2.02, type: 'pointed', w: 1.6, sill: 0.32, apex: 3.2, depth: 0.3, wall, fill: 'door#5a3418', trim, trimW: 0.2 });
    for (const x of [-W / 2 + 1.1, W / 2 - 1.1]) {
      lattice(x, 1.5);
      archBay(b, { x0: x - 0.6, x1: x + 0.6, y0: 3.0, y1: H - 0.1, z: 2.02, type: 'round', w: 0.7, sill: 3.1, apex: Math.min(H - 0.3, 3.9), depth: 0.16, wall, fill: 'lattice#c8a878', trim });
    }
    for (const x of [-2.05, 2.05]) niche(x, 1.2, 3.5);
  } else if (v === 1) {
    // two floors, with a screened timber balcony over an off-centre door
    archBay(b, { x0: -2.9, x1: -0.7, y0: 0.3, y1: 3.0, z: 2.02, type: 'round', w: 1.35, sill: 0.32, apex: 2.75, depth: 0.28, wall, fill: 'door#3a5a5a', trim, trimW: 0.16 });
    for (const x of [0.7, 2.4]) lattice(x, 1.3, 0.8, 1.1);
    b.box(-2.7, 3.45, 2, 1.1, 3.62, 2.75, wood, { bottom: true });
    for (let x = -2.6; x <= 1.05; x += 0.73) { b.box(x - 0.05, 3.62, 2.66, x + 0.05, 5.45, 2.76, wood); b.beam(V(x, 2.95, 2.02), V(x, 3.45, 2.62), 0.08, wood); }
    for (let x = -2.6; x < 0.9; x += 0.73) b.quad(V(x + 0.05, 3.62, 2.7), V(x + 0.68, 3.62, 2.7), V(x + 0.68, 5.3, 2.7), V(x + 0.05, 5.3, 2.7), 'lattice#6a4424');
    b.quad(V(-2.95, 5.3, 3.0), V(1.35, 5.3, 3.0), V(1.35, 5.65, 2.02), V(-2.95, 5.65, 2.02), 'wood#6a4426', { double: true });
    for (const x of [2.1, 3.0]) niche(x, 3.5, 5.6, 0.55);
    b.box(-W / 2 - 0.05, 3.15, 1.95, -2.75, 3.3, 2.12, trim).box(1.15, 3.15, 1.95, W / 2 + 0.05, 3.3, 2.12, trim);
  } else {
    // a long low courtyard front: a great studded gate between niches, small high windows
    archBay(b, { x0: -1.7, x1: 1.7, y0: 0.3, y1: H - 0.05, z: 2.02, type: 'flat', w: 2.5, sill: 0.32, apex: 3.15, depth: 0.34, wall, fill: 'door#6a3c1c', trim, trimW: 0.24 });
    b.box(-0.05, 0.3, 1.66, 0.05, 3.15, 1.74, wood);
    for (let y = 0.8; y < 3; y += 0.55) for (let x = -1.05; x < 1.1; x += 0.42) ball(b, x, y, 1.72, 0.035, 0.035, 0.03, 'metal#b8903a', { seg: 5, rings: 3 });
    for (const x of [-4.4, -3.3, -2.2, 2.2, 3.3, 4.4]) { niche(x, 1.15, 2.75, 0.55); lattice(x, 3.05, 0.34, 0.45); }
  }
  for (let x = -W / 2 + 0.5; x < W / 2; x += 0.75) tube(b, [V(x, H - 0.35, 1.9), V(x, H - 0.4, 2.55)], [0.06, 0.055], 'wood#4a3320', { seg: 6 });
  // the lane walls: a few high screened windows and the roof spouts
  for (const sd of [-1, 1]) b.at(sd * (W / 2 + 0.012), 0, -1.6, sd * HALF_PI, () => { for (const x of [-2.6, -0.4, 1.8]) b.opening(x, H - 2.0, x + 0.6, H - 1.15, 0, 'lattice#4a2e18', { wall, frame: wood, depth: 0.03 }); for (const x of [-1.5, 0.8]) b.beam(V(x, H - 0.3, 0), V(x, H - 0.36, 0.55), 0.09, wood); });
  // the barjeel: four open faces split by crossed baffles, poles poking out
  const tx = (v === 1 ? -1 : 1) * (W / 2 - [1.8, 1.7, 3.4][v]), tz = [-2.6, -1.2, -3.4][v], y = H + 0.1, t = [1.45, 1.25, 1.6][v], top = y + [6.2, 5.2, 6.8][v], tw = `paint${tone}`;
  // (painted render, not the wall layer: the street dresser must read the house's roof, not the tower's top, as its roof)
  b.box(tx - t, y, tz - t, tx + t, y + 2.2, tz + t, tw);
  for (const [dx, dz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) b.box(tx + dx * t - 0.22, y + 2.2, tz + dz * t - 0.22, tx + dx * t + 0.22, top, tz + dz * t + 0.22, tw);
  for (let k = 0; k < 4; k++) b.at(tx, 0, tz, k * HALF_PI, () => {
    b.box(-0.09, y + 2.2, -0.05, 0.09, top - 0.6, t + 0.05, tw);
    for (const x of [-t * 0.55, t * 0.55]) b.box(x - 0.09, y + 2.2, t - 0.16, x + 0.09, top - 0.9, t, tw);
    archBay(b, { x0: -t + 0.1, x1: 0, y0: top - 1.3, y1: top - 0.25, z: t, type: 'pointed', w: t - 0.45, sill: top - 1.29, apex: top - 0.45, depth: 0.14, wall: tw, fill: 'paint#2a1c10' });
    archBay(b, { x0: 0, x1: t - 0.1, y0: top - 1.3, y1: top - 0.25, z: t, type: 'pointed', w: t - 0.45, sill: top - 1.29, apex: top - 0.45, depth: 0.14, wall: tw, fill: 'paint#2a1c10' });
    for (const x of [-0.8, 0.8]) for (const h of [y + 2.4, top - 1.5]) tube(b, [V(x, h, t), V(x, h, t + 0.55)], [0.05, 0.045], 'wood#4a3320', { seg: 5 });
  });
  b.box(tx - t - 0.15, top - 0.25, tz - t - 0.15, tx + t + 0.15, top, tz + t + 0.15, trim);
  parapet(b, tx - t, tx + t, top, tz + t + 0.1, { mat: tw, trim, merlon: 'square', step: 0.6, h: 0.4 });
  // bougainvillea tumbling over one corner: many small sprays, not balls
  if (v !== 1) for (let i = 0; i < 130; i++) { const u = r(), x = W / 2 - 0.2 - u * u * 1.9, yy = 0.5 + Math.pow(r(), 0.7) * (H - 0.6) * (1 - u * 0.6), z = 2.1 + r() * 0.32; leaf(b, V(x, yy, z), V(r() - 0.5, r() * 0.5 - 0.3, r() * 0.5).normalize().multiplyScalar(0.2 + r() * 0.12), 0.14, r() < 0.45 ? 'leaf#3a6a2c' : r() < 0.6 ? 'leaf#e0448c' : 'leaf#c82a70'); }
  else for (const x of [-W / 2 + 0.6, W / 2 - 0.6]) { turned(b, x, 0.3, 2.55, [[0.22, 0], [0.34, 0.35], [0.28, 0.55], [0.3, 0.6]], 'paint#a8623a', { seg: 10 }); for (let i = 0; i < 40; i++) leaf(b, V(x + (r() - 0.5) * 0.3, 0.9 + r() * 0.5, 2.55 + (r() - 0.5) * 0.3), V(r() - 0.5, 0.3 + r(), r() - 0.5).normalize().multiplyScalar(0.3), 0.12, 'leaf#4a7a30'); }
}

// wooden cargo dhow moored along the Creek with its load under tarpaulin
function dhow(b, seed) {
  const r = rng(seed);
  const rim = ['paint#2a6a8a', 'paint#8a2a1c', 'paint#2a6a4a'][seed % 3];
  b.hull(0, -0.3, 0, 26, 7.2, 3.2, 'wood#8a5830', { sheer: 2.6, stern: 0.3, seg: 24, rim, deck: 'wood#8a6a48' });
  // the planking: strakes following the curve of the hull, a painted wale, the high curved stem and sternpost
  const side = (u, k, sg) => {
    const e = Math.abs(u * 2 - 1), wide = 3.6 * (u < 0.5 ? 0.3 + 0.7 * Math.sin(u * Math.PI) : Math.pow(Math.max(0, Math.sin(u * Math.PI)), 0.7));
    const top = 3.2 + 2.6 * Math.pow(e, 2.4), mid = 3.2 * 0.35 + 2.6 * e ** 4 * 0.6;
    return V((u - 0.5) * 26, -0.3 + lerp(mid, top, k), sg * (wide * lerp(0.82, 1, k) + 0.04));
  };
  for (const sg of [-1, 1]) for (const [k, m, w] of [[0.02, 'wood#5a3618', 0.1], [0.3, 'wood#5a3618', 0.07], [0.55, 'wood#6a421e', 0.07], [0.8, rim, 0.34]]) for (let i = 0; i < 24; i++) b.beam(side(i / 24, k, sg), side((i + 1) / 24, k, sg), w, m);
  tube(b, [V(12.6, 4.6, 0), V(13.9, 6.4, 0), V(14.6, 7.9, 0)], [0.28, 0.2, 0.09], 'wood#5a3618', { seg: 7 });
  tube(b, [V(-12.6, 4.6, 0), V(-13.3, 5.9, 0), V(-13.3, 6.7, 0)], [0.3, 0.22, 0.14], 'wood#5a3618', { seg: 7 });
  b.railing(V(-12.2, 5.0, -1.3), V(-12.2, 5.0, 1.3), 0.8, rim, { gap: 0.35 });
  b.box(-10.5, 2.6, -2.6, -6, 5.0, 2.6, 'wood#9a6a3a').box(-10.8, 5.0, -2.9, -5.6, 5.2, 2.9, 'paint#e8e0cc', { bottom: true });
  for (let i = 0; i < 3; i++) for (const s of [-1, 1]) b.quad(V(-9.8 + i * 1.3, 3.4, s * 2.62), V(-8.9 + i * 1.3, 3.4, s * 2.62), V(-8.9 + i * 1.3, 4.4, s * 2.62), V(-9.8 + i * 1.3, 4.4, s * 2.62), 'window', { double: true });
  b.beam(V(2, 2, 0), V(3, 13, 0), 0.3, 'wood#6a4420').beam(V(-4, 9, 0), V(9, 12.5, 0), 0.14, 'wood#6a4420');
  b.beam(V(3, 13, 0), V(12, 3.4, 0), 0.03, 'fabric#d8d0c0').beam(V(3, 13, 0), V(-8, 5.2, 0), 0.03, 'fabric#d8d0c0');
  for (let i = 0; i < 26; i++) { const x = -4.5 + r() * 12, z = (r() - 0.5) * 3.8, s = 0.45 + r() * 0.55, y = 2.0 + (i > 17 ? 1 : 0); b.box(x - s, y, z - s * 0.7, x + s, y + s * 1.2, z + s * 0.7, pick(r, ['paint#b8904c', 'fabric#2a5a9a', 'fabric#c8c0a8', 'paint#8a6a40', 'fabric#3a7a5a', 'paint#d8d4c8'])); }
  b.quad(V(-10.6, 5.2, 0), V(-9, 5.2, 0), V(-9, 6.4, 0), V(-10.6, 6.4, 0), 'fabric#c8202a', { double: true });
  person(b, { x: 9, y: 2.3, z: 1, ry: 0.4, outfit: 'shirt', top: '#3a5a8a', bottom: '#6a6a72', head: 'cap', skin: SKIN.south[seed % 4], seed });
}
function abra(b, seed) {
  b.hull(0, -0.12, 0, 9.5, 3.0, 0.9, 'wood#8a5428', { sheer: 0.7, stern: 0.55, seg: 16, rim: 'wood#5a3418', deck: 'wood#9a7a52' });
  b.box(-2.4, 0.66, -0.55, 2.4, 1.0, 0.55, 'wood#7a4a26');
  for (const x of [-2.7, 2.7]) for (const z of [-0.9, 0.9]) b.beam(V(x, 0.6, z), V(x, 2.35, z), 0.07, 'metal#8a8a90');
  b.box(-3.1, 2.35, -1.2, 3.1, 2.48, 1.2, seed % 2 ? 'fabric#2a5a9a' : 'fabric#1f6a5a', { bottom: true });
  const r = rng(seed);
  for (let i = 0; i < 9; i++) { const x = -2 + (i % 5), s = i % 2 ? 1 : -1; if (r() < 0.8) person(b, { x, y: 0.56, z: s * 0.5, ry: s > 0 ? 0 : Math.PI, pose: 'sit', outfit: pick(r, ['shirt', 'kandura', 'abaya', 'shirt']), top: pick(r, ['#e8e4da', '#2a3a5a', '#8a3a3a', '#1c1c22', '#4a6a4a']), head: pick(r, ['hair', 'ghutra', 'hijab', 'cap']), headColor: '#e8e4da', skin: pick(r, [...SKIN.arab, ...SKIN.south]), seed: seed * 10 + i }); }
  person(b, { x: -3.7, y: 0.45, pose: 'sit', ry: HALF_PI, outfit: 'kurta', top: '#c8c0b0', bottom: '#4a4a50', head: 'cap', skin: SKIN.south[1], beard: '#2a2420', hold: true, seed: seed + 3 });
}

// covered souk bay: timber roof on arches with shopfronts, lamps hanging
function soukBay(b, v, sign, r) {
  const wall = 'plaster#d8bc94';
  b.box(-4, -0.8, -3.4, 4, 0.12, 1.6, 'stone#b89c78');
  b.box(-4, 0.12, -3.4, 4, 4.8, -0.6, wall, { top: false });
  b.quad(V(-3.2, 0.14, -0.57), V(3.2, 0.14, -0.57), V(3.2, 2.9, -0.57), V(-3.2, 2.9, -0.57), 'shop');
  b.sign(sign, 0, 3.4, -0.5, { width: 4.2 });
  for (const x of [-3.9, 3.9]) b.box(x - 0.16, 0.1, 1.2, x + 0.16, 4.4, 1.5, 'wood#5a3a20');
  b.box(-4, 4.4, 1.15, 4, 4.65, 1.55, 'wood#5a3a20');
  for (let x = -3.75; x <= 3.8; x += 0.75) b.box(x - 0.07, 4.65, -0.7, x + 0.07, 4.82, 2.2, 'wood#6a4426');
  b.box(-4, 4.82, -3.4, 4, 4.92, 2.0, 'thatch#b89460', { bottom: true });
  parapet(b, -4, 4, 4.92, -0.65, { mat: wall, trim: 'plaster#ecdcc0', merlon: 'square', step: 0.9, h: 0.5 });
  for (const x of [-2, 2]) { b.beam(V(x, 4.6, 0.5), V(x, 3.7, 0.5), 0.015, 'metal#8a6a30'); turned(b, x, 3.2, 0.5, [[0.03, 0], [0.18, 0.12], [0.2, 0.34], [0.08, 0.48]], 'metal#b8903a', { seg: 8 }); ball(b, x, 3.45, 0.5, 0.11, 0.15, 0.11, { l: 'paint', c: '#ffc060', glow: 2 }, { seg: 6, rings: 4 }); }
  if (v === 0) { const cols = ['#c82a18', '#e8a81a', '#8a5a1a', '#5a6a2a', '#d8661a', '#e8d8b0', '#7a1c2a']; cols.forEach((c, i) => { const x = -2.6 + i * 0.86; turned(b, x, 0.12, 0.25, [[0.3, 0], [0.4, 0.35], [0.36, 0.5]], 'fabric#c8a878', { seg: 10 }); turned(b, x, 0.55, 0.25, [[0.35, 0], [0.22, 0.2], [0.02, 0.4]], `fabric${c}`, { seg: 10 }); }); }
  else if (v === 1) { b.box(-2.9, 0.12, -0.1, 2.9, 1.0, 0.45, 'wood#3a2414'); for (let i = 0; i < 46; i++) { const x = -2.7 + (i % 23) * 0.245, y = 1.04 + Math.floor(i / 23) * 0.05, z = 0.05 + Math.floor(i / 23) * 0.22; for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU, c = ((k + 1) / 8) * TAU; b.beam(V(x + Math.cos(a) * 0.09, y, z + Math.sin(a) * 0.09), V(x + Math.cos(c) * 0.09, y, z + Math.sin(c) * 0.09), 0.022, 'metal#f0c040'); } } for (let i = 0; i < 16; i++) { const x = -2.6 + i * 0.35; b.beam(V(x, 2.7, -0.45), V(x, 2.05 - (i % 3) * 0.2, -0.45), 0.05, 'metal#ffd060'); ball(b, x, 1.95 - (i % 3) * 0.2, -0.45, 0.1, 0.1, 0.04, 'metal#f8c848', { seg: 8, rings: 4 }); } }
  else if (v === 2) { for (let i = 0; i < 12; i++) b.quad(V(-3.1 + i * 0.52, 1.0, 0.3), V(-2.7 + i * 0.52, 1.0, 0.3), V(-2.7 + i * 0.52, 3.0, 0.05), V(-3.1 + i * 0.52, 3.0, 0.05), `fabric${pick(r, ['#8a1c4a', '#c8761c', '#1f5a7a', '#d8c8a8', '#4a2a6a', '#1f6a4a'])}`, { double: true }); for (let i = 0; i < 7; i++) b.at(-2.7 + i * 0.9, 0.25, 0.8, HALF_PI, () => tube(b, [V(-0.4, 0, 0), V(0.4, 0, 0)], [0.13, 0.13], `fabric${pick(r, ['#8a1c4a', '#c8761c', '#1f5a7a', '#a82a2a'])}`, { seg: 8 })); }
  else { for (let i = 0; i < 11; i++) { const x = -2.8 + i * 0.56; turned(b, x, 1.0, 0.1, [[0.1, 0], [0.19, 0.14], [0.08, 0.34], [0.05, 0.5], [0.09, 0.56], [0.02, 0.7]], 'metal#c8963c', { seg: 10 }); } b.box(-3, 0.12, -0.15, 3, 1.0, 0.35, 'wood#5a3a20'); }
}

// glass towers: floor bands of windows around a plan that steps and turns as it rises
function tower(b, kind, seed) {
  const r = rng(seed), floors = [38, 46, 30, 54][kind], fh = 3.6;
  const skin = ['glass#5a86a8', 'glass#a89068', 'glass#4a8a86', 'glass#8a96a8'][kind];
  const plan = (i) => { const t = i / floors; if (kind === 0) return { w: 14, d: 14, a: t * 1.1 }; if (kind === 1) return { w: 17 - (t > 0.55 ? 3.5 : 0) - (t > 0.82 ? 3.5 : 0), d: 13 - (t > 0.7 ? 3 : 0), a: 0 }; if (kind === 2) return { w: 20 * (0.55 + 0.45 * Math.sin(Math.PI * (0.18 + t * 0.78))), d: 10, a: 0 }; return { w: 15 * (1 - t * 0.55), d: 15 * (1 - t * 0.55), a: Math.PI / 4 * (i % 2 === 0 ? 0 : 0) }; };
  for (let i = 0; i < floors; i++) {
    const { w, d, a } = plan(i);
    b.at(0, i * fh, 0, a, () => {
      const c = [[-w / 2, d / 2], [w / 2, d / 2], [w / 2, -d / 2], [-w / 2, -d / 2]];
      for (let k = 0; k < 4; k++) {
        const [x0, z0] = c[k], [x1, z1] = c[(k + 1) % 4], n = Math.max(1, Math.round(Math.hypot(x1 - x0, z1 - z0) / 4.6));
        for (let j = 0; j < n; j++) {
          const ax = lerp(x0, x1, j / n), az = lerp(z0, z1, j / n), bx = lerp(x0, x1, (j + 1) / n), bz = lerp(z0, z1, (j + 1) / n);
          b.quad(V(ax, 0.5, az), V(bx, 0.5, bz), V(bx, fh, bz), V(ax, fh, az), r() < 0.55 ? 'window' : skin);
        }
        b.quad(V(x0 * 1.02, 0, z0 * 1.02), V(x1 * 1.02, 0, z1 * 1.02), V(x1 * 1.02, 0.5, z1 * 1.02), V(x0 * 1.02, 0.5, z0 * 1.02), 'metal#d8dce0');
      }
    });
  }
  const { w, d, a } = plan(floors - 1), top = floors * fh;
  b.at(0, top, 0, a, () => { b.box(-w / 2, 0, -d / 2, w / 2, 1.4, d / 2, 'metal#c8ccd4'); if (kind === 1) b.pyramid(0, 1.4, 0, w * 0.7, d * 0.7, 9, 'metal#d8b868'); else turned(b, 0, 1.4, 0, [[0.7, 0], [0.35, 8], [0.05, 20]], 'metal#d0d4dc', { seg: 8 }); });
  // a glazed podium of lobbies and shops under a flat canopy
  b.box(-13, -1, -11, 13, 0.3, 11, 'concrete#b8b0a4').box(-12, 0.3, -10, 12, 5, 10, 'glass#3a5a70');
  for (const [ry, half, off] of [[0, 12, 10], [HALF_PI, 10, 12], [Math.PI, 12, 10], [-HALF_PI, 10, 12]]) b.at(0, 0, 0, ry, () => { for (let x = -half + 0.3; x < half - 2; x += 3) { b.quad(V(x, 0.5, off + 0.03), V(x + 2.6, 0.5, off + 0.03), V(x + 2.6, 3.6, off + 0.03), V(x, 3.6, off + 0.03), 'shop'); b.box(x + 2.65, 0.3, off - 0.1, x + 2.95, 5, off + 0.2, 'metal#c8ccd4'); } });
  b.box(-13.5, 4.9, -11.5, 13.5, 5.3, 11.5, 'metal#e0e2e6', { bottom: true });
}
// the needle: three buttressed wings stepping back in a spiral up to a single spire
function needle(b) {
  const wings = 3, H = 330, steps = 9;
  turned(b, 0, -2, 0, [[10, 0], [8, 120], [5.5, 230], [3.4, 290]], 'glass#8aa0b8', { seg: 18, color: (i, j) => col(i % 2 ? '#a8bccc' : '#7890a8') });
  for (let w = 0; w < wings; w++) b.at(0, 0, 0, (w / wings) * TAU, () => {
    for (let k = 0; k < steps; k++) {
      const top = (k + 1 + w / wings) / (steps + 1) * H * 0.82, out = 30 * (1 - k / steps), x = 5.5 - k * 0.28, zz = 6 + out;
      for (let y = k ? (k + w / wings) / (steps + 1) * H * 0.82 - 6 : -2; y < top; y += 4.2) {
        const y1 = Math.min(top, y + 4.2);
        for (const s of [-1, 1]) b.quad(V(s * x, y + 0.5, s > 0 ? zz : 2), V(s * x, y + 0.5, s > 0 ? 2 : zz), V(s * x, y1, s > 0 ? 2 : zz), V(s * x, y1, s > 0 ? zz : 2), hash(y * 3 + s + w + k) < 0.4 ? 'window' : 'glass#8aa4bc');
        b.quad(V(-x, y + 0.5, zz), V(x, y + 0.5, zz), V(x, y1, zz), V(-x, y1, zz), hash(y * 7 + w) < 0.5 ? 'window' : 'glass#9ab4c8');
        b.quad(V(-x, y, zz + 0.1), V(x, y, zz + 0.1), V(x, y + 0.5, zz + 0.1), V(-x, y + 0.5, zz + 0.1), 'metal#e0e4ea');
      }
      b.box(-x, top, 2, x, top + 1, zz, 'metal#d8dce4');
    }
  });
  turned(b, 0, 288, 0, [[3.4, 0], [2.6, 22], [1.4, 34], [1.0, 62], [0.25, 96], [0.05, 112]], 'metal#c8d0da', { seg: 12 });
  ball(b, 0, 401, 0, 0.6, 0.9, 0.6, { l: 'paint', c: '#ff5040', glow: 3 }, { seg: 6, rings: 4 });
}

// the dancing fountain: each jet a slim column of water that breaks into a plume of drops and mist
function fountains(b) {
  const water = { l: 'paint', c: '#e2eef8', glow: 0.45 }, mist = { l: 'paint', c: '#c8dcee', glow: 0.25 };
  for (let i = 0; i < 44; i++) {
    const u = i / 43, x = -34 + 68 * u, z = Math.sin(u * Math.PI * 3) * 6, h = 5 + 16 * Math.pow(Math.sin(u * Math.PI), 2) * (0.6 + 0.4 * Math.abs(Math.sin(u * 17)));
    const lean = Math.sin(u * Math.PI * 6) * 2.4, at = (t) => V(x + lean * t * t, h * t, z);
    tube(b, [at(0), at(0.3), at(0.55), at(0.72)], [0.17, 0.11, 0.06, 0.01], water, { seg: 5, cap: false });
    // drops thrown up out of the column, thinning and widening with height, then drifting down
    for (let k = 0; k < 56; k++) {
      const q = hash(i * 31 + k * 7.3), t = 0.34 + 0.66 * Math.pow(q, 0.8), spread = 0.08 + 1.3 * Math.pow(t - 0.3, 2);
      const a = hash(k * 3.1 + i) * TAU, rad = spread * Math.sqrt(hash(k + i * 5.9)), p = at(t), s = 0.085 - 0.045 * t;
      const fall = k % 3 ? 0 : hash(k * 13 + i) * h * 0.22;
      ball(b, p.x + Math.sin(a) * rad, p.y - fall, p.z + Math.cos(a) * rad, s * 0.7, s * (1.6 + 2 * hash(k + 2)), s * 0.7, k % 4 ? water : mist, { seg: 4, rings: 2 });
    }
    // the churned water round the nozzle and its lamp
    for (let k = 0; k < 7; k++) ball(b, x + (hash(i + k * 9) - 0.5) * 1.6, 0.04, z + (hash(i * 3 + k) - 0.5) * 1.4, 0.3, 0.09, 0.3, mist, { seg: 6, rings: 3 });
    ball(b, x, 0.06, z, 0.28, 0.1, 0.28, { l: 'paint', c: '#ffd890', glow: 1.8 }, { seg: 6, rings: 3 });
  }
}

function dubaiSigns(kit) {
  const s = boards(kit);
  return {
    souk: [s('سوق التوابل', 'SPICE SOUK', '#6a2410'), s('سوق الذهب', 'GOLD SOUK', '#3a2a10', '#ffe28a'), s('الأقمشة', 'TEXTILE SOUK', '#1c3a5a'), s('التحف', 'ANTIQUES', '#2a4a3a')],
    abra: s('محطة العبرة', 'ABRA STATION', '#10513a', '#ffffff', 3.8), coffee: s('قهوة عربية', 'ARABIC COFFEE · DATES', '#4a2a14'), heritage: s('حي الفهيدي التاريخي', 'AL FAHIDI HISTORICAL', '#5a3418', '#fff0d0', 4.6), falcon: s('الصقارة', 'FALCONRY', '#5a3418'),
  };
}

async function dubaiInit(assets, kit) {
  await herd(kit, ['camel'], ['camel', { lie: true }]);
  const { parts, make, small, lod } = partsFor(kit, 'du');
  const sg = dubaiSigns(kit);
  for (let v = 0; v < 3; v++) make(`house${v}`, (b) => windHouse(b, v, rng(150 + v)));
  await kit.breathe();
  for (let v = 0; v < 3; v++) make(`dhow${v}`, (b) => dhow(b, 3 + v));
  make('abra0', (b) => abra(b, 2)); make('abra1', (b) => abra(b, 5));
  for (let v = 0; v < 4; v++) make(`souk${v}`, (b) => soukBay(b, v, sg.souk[v], rng(160 + v)));
  await kit.breathe();
  for (let k = 0; k < 4; k++) make(`tower${k}`, (b) => tower(b, k, 170 + k));
  await kit.breathe();
  make('needle', needle);
  make('fountains', fountains);
  await kit.breathe();
  lod('date', (b) => datePalm(b, rng(3)), (b) => datePalm(b, rng(3), 1));
  lod('ghaf', (b) => ghaf(b, rng(4)), (b) => ghaf(b, rng(4), 1));
  small('dry', (b) => drybush(b, rng(12), 0.75, '#b09868'));
  make('fence', (b) => {
    for (const x of [-2, 0]) b.beam(V(x, -0.3, 0), V(x, 1.15, 0), 0.08, 'wood#8a7456');
    for (const y of [0.45, 0.8, 1.08]) b.beam(V(-2, y, 0), V(2, y, 0), 0.015, 'metal#8a8478');
  });
  small('tuft', (b) => drybush(b, rng(6), 0.5, '#b0a070'));
  make('lamp', (b) => lamp(b, 'modern', 7));
  make('lantern', (b) => lamp(b, 'old', 3.4));
  make('soukbeam', (b) => {
    const wood = 'wood#6a4426', dk = 'wood#4a2e18';
    for (const s of [-1, 1]) {
      b.box(s * 6.45 - 0.16, -0.2, -0.16, s * 6.45 + 0.16, 6.9, 0.16, wood);
      b.beam(V(s * 6.4, 5.0, 0), V(s * 4.9, 6.45, 0), 0.16, dk);
    }
    for (const y of [6.55, 7.25]) b.box(-6.75, y, -0.13, 6.75, y + 0.2, 0.13, wood, { bottom: true });
    for (let x = -5.6; x < 5.7; x += 1.4) b.beam(V(x, 6.75, 0), V(x + 0.7, 7.25, 0), 0.07, dk).beam(V(x + 0.7, 7.25, 0), V(x + 1.4, 6.75, 0), 0.07, dk);
    for (let x = -6.6; x <= 6.65; x += 0.66) b.box(x - 0.06, 7.45, -0.55, x + 0.06, 7.55, 0.55, dk, { bottom: true });
    for (const x of [-3.2, 0, 3.2]) {
      b.beam(V(x, 6.55, 0), V(x, 6.05, 0), 0.02, 'metal#8a6a30');
      turned(b, x, 5.55, 0, [[0.03, 0], [0.17, 0.12], [0.19, 0.32], [0.07, 0.5]], 'metal#b8903a', { seg: 8 });
      ball(b, x, 5.8, 0, 0.11, 0.14, 0.11, { l: 'paint', c: '#ffc060', glow: 2 }, { seg: 6, rings: 4 });
    }
  });
  make('abrastop', (b) => {
    for (let i = 0; i < 5; i++) for (const z of [-1.6, 1.4]) b.beam(V(-5 + i * 2.5, -4, z), V(-5 + i * 2.5, 0.3, z), 0.3, 'wood#4a3624');
    b.box(-5.5, 0.15, -1.9, 5.5, 0.4, 1.8, 'wood#8a6a48', { bottom: true });
    for (const x of [-4, 4]) for (const z of [0.2, 1.4]) b.beam(V(x, 0.4, z), V(x, 3, z), 0.12, 'wood#5a3a20');
    b.hip(0, 3, 0.8, 9, 2.2, 1.0, 'thatch#b89460', { over: 0.5 });
    b.sign(sg.abra, 0, 2.6, 1.6, { width: 4 });
  });
  make('planter', (b) => {
    const r = rng(31);
    b.box(-4.2, -0.2, -0.9, 4.2, 0.42, 0.9, 'stone#d8d0c0');
    b.box(-4.0, 0.42, -0.72, 4.0, 0.5, 0.72, 'leaf#3c6a26');
    for (let x = -3.6; x < 3.7; x += 1.03) ball(b, x, 0.6, -0.4, 0.56, 0.24, 0.28, 'leaf#2f5a20', { seg: 6, rings: 3 });
    for (let i = 0; i < 90; i++) { const x = (r() - 0.5) * 7.8, p = V(x, 0.52 + r() * 0.1, 0.32 + (r() - 0.5) * 0.5); b.tri(p, p.clone().add(V(0.13, 0.04, 0)), p.clone().add(V(0.06, 0.1, -0.08)), `leaf${x < -1.2 || x > 1.6 ? '#e8347a' : '#f4f0e8'}`); }
  });
  for (let v = 0; v < 2; v++) make(`podium${v}`, (b) => {
    const stone = v ? 'stone#d8ccb4' : 'paint#e4e0d8', W = v ? 17 : 19;
    b.box(-W / 2, -0.8, -7, W / 2, 0.15, 3.4, 'paving#c8c0b0');
    b.box(-W / 2 + 0.3, 0.15, -6.6, W / 2 - 0.3, 8.2, 0, stone, { top: false });
    b.quad(V(-W / 2 + 0.6, 0.2, 0.02), V(W / 2 - 0.6, 0.2, 0.02), V(W / 2 - 0.6, 3.7, 0.02), V(-W / 2 + 0.6, 3.7, 0.02), 'shop');
    b.quad(V(-W / 2 + 0.6, 4.6, 0.02), V(W / 2 - 0.6, 4.6, 0.02), V(W / 2 - 0.6, 7.4, 0.02), V(-W / 2 + 0.6, 7.4, 0.02), 'glass#9cc0cc');
    for (let x = -W / 2 + 0.45; x <= W / 2 - 0.4; x += (W - 0.9) / 6) b.box(x - 0.16, 0.15, -0.05, x + 0.16, 8.0, 0.22, stone);
    b.box(-W / 2 + 0.1, 3.75, -0.1, W / 2 - 0.1, 4.45, 0.45, stone, { bottom: true });
    b.box(-W / 2, 8.0, -6.9, W / 2, 8.45, 0.45, stone, { bottom: true });
    for (let i = 0; i < 3; i++) { const x = -W / 2 + 2.6 + i * (W - 5.2) / 2; if (v) awning(b, x - 2.0, x + 2.0, 3.45, 0.2, 1.7, `fabric${['#1f5a5a', '#8a2a2a', '#c89040'][i]}`, { poles: false, drop: 0.45 }); turned(b, x, 0.15, 2.2, [[0.04, 0], [0.04, 0.72], [0.42, 0.74], [0.42, 0.78]], 'metal#8a8a90', { seg: 12 }); for (const sx of [-0.75, 0.75]) b.box(x + sx - 0.22, 0.15, 1.95, x + sx + 0.22, 0.62, 2.45, 'wood#6a4a30'); if (!v) { b.beam(V(x, 0.78, 2.2), V(x, 2.5, 2.2), 0.05, 'metal#c8c8cc'); turned(b, x, 2.2, 2.2, [[1.3, 0], [0.7, 0.28], [0.02, 0.4]], 'fabric#eee6d4', { seg: 12 }); } }
  });
  make('mosque', (b) => {
    // the old quarter's mosque: a low arcaded hall of sandy render and its tall, slender minaret
    const w = floodlit('plaster', '#dcc29a'), t = floodlit('plaster', '#e8d4b0'), dk = 'plaster#c8ac84';
    b.box(-10, -1, -8, 8, 0.3, 1.6, 'stone#c4ac88').box(-9.6, 0.3, -7.6, 3.6, 5.4, -0.4, w, { top: false });
    for (let i = 0; i < 5; i++) archBay(b, { x0: -9.6 + i * 2.64, x1: -9.6 + (i + 1) * 2.64, y0: 0.3, y1: 5.4, z: 0.6, type: 'pointed', w: 1.85, sill: 0.32, apex: 4.3, depth: 1.0, wall: w, fill: i === 2 ? 'door#4a2e18' : 'lattice#8a6a42', trim: t, trimW: 0.14, seg: 10 });
    b.box(-9.7, 5.4, -7.7, 3.7, 5.65, 0.75, dk);
    parapet(b, -9.6, 3.6, 5.65, 0.7, { mat: w, trim: t, merlon: 'square', step: 0.75, h: 0.55 });
    for (const x of [-6.6, -3, 0.6]) { turned(b, x, 5.65, -4, [[1.55, 0], [1.55, 0.5]], w, { seg: 16 }); b.dome(x, 6.15, -4, 1.5, t, { h: 1.35, seg: 16 }); b.beam(V(x, 7.4, -4), V(x, 8.1, -4), 0.06, 'metal#d8b45a'); }
    b.box(4.4, 0.3, -2.8, 7.6, 9, 0.4, w);
    turned(b, 6, 9, -1.2, [[1.55, 0], [1.42, 11]], w, { seg: 8 });
    for (const [y, rr] of [[20, 2.1], [27.6, 1.65]]) {
      turned(b, 6, y - 1, -1.2, [[rr * 0.68, 0], [rr * 0.8, 0.45], [rr, 0.85], [rr, 1], [rr * 0.6, 1]], t, { seg: 8 });
      for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; b.beam(V(6 + Math.sin(a) * rr * 0.93, y, -1.2 + Math.cos(a) * rr * 0.93), V(6 + Math.sin(a) * rr * 0.93, y + 0.95, -1.2 + Math.cos(a) * rr * 0.93), 0.1, t); }
      turned(b, 6, y + 0.95, -1.2, [[rr * 0.98, 0], [rr * 0.98, 0.13], [rr * 0.9, 0.13]], t, { seg: 16 });
    }
    turned(b, 6, 20, -1.2, [[1.12, 0], [1.05, 6.6]], w, { seg: 8 });
    turned(b, 6, 27.6, -1.2, [[0.82, 0], [0.8, 3.2]], w, { seg: 8 });
    b.dome(6, 30.8, -1.2, 0.95, t, { h: 1.25, seg: 12 });
    b.beam(V(6, 31.9, -1.2), V(6, 33.4, -1.2), 0.08, 'metal#d8b45a');
    for (let i = 0; i < 9; i++) { const a = 0.6 + (i / 8) * (TAU - 1.2) + HALF_PI; ball(b, 6 + Math.cos(a) * 0.3, 33.7 + Math.sin(a) * 0.3, -1.2, 0.07, 0.07, 0.05, 'metal#d8b45a', { seg: 5, rings: 3 }); }
    for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU + 0.39; for (const y of [12.5, 16.5]) b.at(6, y, -1.2, a, () => b.quad(V(-0.16, 0, 1.46), V(0.16, 0, 1.46), V(0.16, 1.1, 1.46), V(-0.16, 1.1, 1.46), 'window')); }
  });
  make('coffee', (b) => {
    for (const x of [-3, 3]) for (const z of [-2, 1]) b.beam(V(x, 0, z), V(x, 2.7, z), 0.12, 'wood#6a4426');
    b.box(-3.3, 2.7, -2.3, 3.3, 2.85, 1.3, 'thatch#b89460', { bottom: true });
    grid(b, 20, 8, (i, j) => V(-2.8 + i * 0.28, 0.05, -1.8 + j * 0.34), 'fabric', { flip: true, color: (i, j) => col(j === 0 || j === 8 || i === 0 || i === 20 ? '#e8d0a0' : (i + j) % 4 === 0 ? '#1c1c2a' : '#9a241c') });
    for (let i = 0; i < 5; i++) b.box(-2.7 + i * 1.1, 0.05, -2, -1.75 + i * 1.1, 0.6, -1.65, `fabric${i % 2 ? '#8a1c1c' : '#1c2a44'}`);
    turned(b, 0.3, 0.08, 0.1, [[0.12, 0], [0.19, 0.16], [0.09, 0.34], [0.12, 0.46], [0.02, 0.6]], 'metal#c8963c', { seg: 12 });
    turned(b, -0.4, 0.08, 0.2, [[0.3, 0], [0.34, 0.06]], 'metal#c8a860', { seg: 14 });
    for (let i = 0; i < 14; i++) ball(b, -0.4 + (hash(i) - 0.5) * 0.4, 0.17, 0.2 + (hash(i + 3) - 0.5) * 0.4, 0.045, 0.035, 0.07, 'paint#5a2a14', { seg: 6, rings: 3 });
    b.sign(sg.coffee, 0, 3.2, 1.2, { width: 3.6 });
  });
  make('heritage', (b) => { for (const x of [-2.4, 2.4]) b.box(x - 0.2, 0, -0.2, x + 0.2, 2.6, 0.2, 'plaster#d8bc94'); b.box(-2.6, 2.6, -0.3, 2.6, 2.85, 0.3, 'wood#5a3a20'); b.sign(sg.heritage, 0, 2.0, 0.22, { width: 4.6 }); });
  make('camels', (b) => { const t = ['#8a1c24', '#1c3a5a', '#2a5a3a']; for (let i = 0; i < 3; i++) beast(b, 'camel', { x: -3.6 + i * 3.4, z: (i % 2) * 1.0 - 0.5, ry: 1.3 + i * 0.3, seed: 190 + i, cloth: t[i], cloth2: t[(i + 1) % 3], pose: i === 2 ? 'lie' : 'stand' }); });
  make('caravan', (b) => { for (let i = 0; i < 5; i++) { const z = -i * 4.2; beast(b, 'camel', { z, ry: 0, seed: 200 + i, coat: i % 3 === 2 ? '#e0c8a0' : undefined, cloth: i % 2 ? '#1c3a5a' : '#8a1c24', pose: 'walk', walking: true }); if (i) b.beam(V(0, 2.06, z + 1.92), V(0.12, 1.95, z + 2.6), 0.02, 'fabric#8a7a60').beam(V(0.12, 1.95, z + 2.6), V(0.12, 2.1, z + 3.75), 0.02, 'fabric#8a7a60'); } folk(b, [{ x: 0.9, z: 3.0, pose: 'walk', outfit: 'kandura', top: '#f4f2ec', head: 'ghutra', headColor: '#b02a20', skin: SKIN.arab[1], seed: 206 }]); });
  make('falconer', (b) => {
    const falcon = (x, y, z) => { ball(b, x, y, z, 0.09, 0.15, 0.11, 'fabric#6a5640', { seg: 9, rings: 6 }); ball(b, x, y + 0.17, z + 0.03, 0.065, 0.065, 0.065, 'fabric#4a3a2a', { seg: 8, rings: 5 }); ball(b, x, y - 0.01, z + 0.07, 0.07, 0.11, 0.05, 'fabric#e8dcc8', { seg: 8, rings: 5 }); b.tri(V(x - 0.02, y + 0.17, z + 0.09), V(x + 0.02, y + 0.17, z + 0.09), V(x, y + 0.13, z + 0.14), 'paint#e8b830'); for (const s of [-1, 1]) b.tri(V(x + s * 0.08, y + 0.07, z), V(x + s * 0.1, y - 0.04, z - 0.04), V(x + s * 0.03, y - 0.3, z - 0.12), 'fabric#4a3a2a'); };
    falcon(0.3, 1.45, 0.3);
    for (let i = 0; i < 3; i++) { const x = 1.6 + i * 0.7; turned(b, x, 0, 0, [[0.14, 0], [0.04, 0.1], [0.035, 0.7], [0.13, 0.82], [0.12, 0.9]], 'wood#6a4426', { seg: 9 }); falcon(x, 1.08, 0); }
    b.sign(sg.falcon, -2.2, 1.6, 0, { width: 2.2 }); b.beam(V(-2.2, 0, 0), V(-2.2, 1.4, 0), 0.1, 'wood#6a4426');
  });
  make('camp', (b) => {
    b.at(0, 0, -3, 0, () => beitShaar(b, 210, 12));
    b.at(-1, 0, 2.4, 0, () => hearth(b));
    for (const x of [-8, -5.4, 6, 8.6]) { b.beam(V(x, 0, 2), V(x, 2.2, 2), 0.09, 'wood#5a3a20'); ball(b, x, 2.35, 2, 0.14, 0.2, 0.14, { l: 'paint', c: '#ffb050', glow: 2.8 }, { seg: 7, rings: 5 }); }
  });
  make('oryx', (b) => {
    // white Arabian oryx with their long straight horns
    const r = rng(215);
    for (let i = 0; i < 6; i++) { const x = (r() - 0.5) * 14, z = (r() - 0.5) * 8, ry = r() * 6, s = 0.85 + r() * 0.2; b.at(x, 0, z, ry, () => { ball(b, 0, 0.95 * s, 0, 0.3 * s, 0.34 * s, 0.62 * s, 'fabric#f2eee4', { seg: 12, rings: 8 }); tube(b, [V(0, 1.1 * s, 0.45 * s), V(0, 1.45 * s, 0.75 * s)], [0.17 * s, 0.1 * s], 'fabric#f2eee4', { seg: 7 }); ball(b, 0, 1.52 * s, 0.85 * s, 0.11 * s, 0.11 * s, 0.2 * s, 'fabric#eae4d8', { seg: 9, rings: 6 }); ball(b, 0, 1.46 * s, 1.0 * s, 0.07 * s, 0.07 * s, 0.07 * s, 'fabric#2a2018', { seg: 6, rings: 4 }); for (const sd of [-1, 1]) { tube(b, [V(sd * 0.05, 1.62 * s, 0.8 * s), V(sd * 0.11, 2.25 * s, 0.35 * s)], [0.028, 0.008], 'paint#2a2420', { seg: 5 }); for (const zz of [-0.4, 0.4]) tube(b, [V(sd * 0.17 * s, 0.85 * s, zz * s), V(sd * 0.18 * s, 0.42 * s, zz * s * 1.05), V(sd * 0.18 * s, 0, zz * s)], [0.085 * s, 0.045 * s, 0.035 * s], 'fabric#3a2a20', { seg: 6 }); } tube(b, [V(0, 1.05 * s, -0.6 * s), V(0, 0.55 * s, -0.72 * s)], [0.035, 0.05], 'fabric#2a2018', { seg: 5 }); }); }
  });

  const populate = (f) => {
    for (let s = f.s0; s < f.s0 + f.length; s += 1) {
      const seg = f.segmentAt(s), id = seg.id, pave = f.half + seg.pavement;
      // dhows moored nose to tail along the quay, the old town on the other side
      if (id === 'creek' && s % 34 === 12) f.put(`du_dhow${(f.rnd() * 3) | 0}`, s, -(f.half + 14.5 + f.rnd()), { y: f.level - 1.35, rot: f.heading(s) + HALF_PI });
      if ((id === 'creek' || id === 'fahidi') && s % 12 === 5) for (const side of id === 'creek' ? [1] : [-1, 1]) {
        const d = side * (pave + 6.6 + f.rnd() * 1.5);
        if (f.rnd() < 0.84 && f.free(s, d, 4)) { f.put(`du_house${(f.rnd() * 3) | 0}`, s, d, { face: 'road', y: f.roadY(s) - 0.12, scale: [1, 0.9 + f.rnd() * 0.22, 1] }); f.reserve(s - 5, s + 5, d - 4, d + 5); }
      }
      if (id === 'souk' && s % 8 === 4) for (const side of [-1, 1]) {
        const d = side * (pave + 2.4);
        const slot = ((s / 8) | 0) + (side > 0 ? 5 : 0), deep = side * hash(slot * 3.7) * 0.9;
        if (!f.free(s, d, 3)) continue;
        // stalls in no fixed order, taller and lower, now and then a merchant's house with its wind tower between them
        if (slot % 11 === 6) f.put(`du_house${slot % 3}`, s, d + side * 2.2, { face: 'road', y: f.roadY(s) - 0.12, scale: [0.86, 0.95, 1] });
        else f.put(`du_souk${[0, 2, 1, 3, 2, 0, 3, 1, 0, 1, 2][slot % 11]}`, s, d + deep, { face: 'road', y: f.roadY(s) - 0.05, scale: [1, 0.86 + hash(slot * 9.1) * 0.3, 1] });
        f.reserve(s - 4, s + 4, d - 3, d + 3);
      }
      // the timber roof frames that span the souk lane, lamps hanging from them
      if (id === 'souk' && s % 24 === 8) f.put('du_soukbeam', s, 0, { y: f.roadY(s), rot: f.heading(s) });
      // along the boulevard: clipped garden beds, and on the landward side a low run of cafes under the towers
      if (id === 'downtown' && s % 16 === 6) for (const side of [-1, 1]) { const d = side * (pave + 1.9); if (f.free(s, d, 1.5)) f.put('du_planter', s, d, { y: f.roadY(s) - 0.05, rot: f.heading(s) + HALF_PI }); }
      if (id === 'downtown' && s % 21 === 11) { const d = f.half + 19 + f.rnd() * 3; if (f.free(s, d, 7)) f.put(`du_podium${((s / 21) | 0) % 2}`, s, d, { face: 'road', y: f.roadY(s) - 0.1 }); }
      if (id === 'downtown' && s % 26 === 15) { const side = (s / 26) % 2 < 1 ? -1 : 1; f.put('du_lamp', s, side * (pave - 0.5), { y: f.roadY(s), rot: f.heading(s) - side * HALF_PI }); }
      if (id === 'fahidi' && s % 26 === 13) for (const side of [-1, 1]) f.put('du_lantern', s, side * (pave - 0.2), { y: f.roadY(s) - 0.05 });
      if (id === 'downtown' && s % 46 === 20) for (const side of [-1, 1]) {
        const at = s + (side > 0 ? 0 : 23), d = side * (f.half + 36 + f.rnd() * 36);
        if (f.free(at, d, 14)) f.put(`du_tower${(f.rnd() * 4) | 0}`, at, d, { face: 'road', y: f.roadY(at) - 0.5, scale: [1, 0.75 + f.rnd() * 0.55, 1] });
      }
    }
  };

  const events = {
    abras(f) { const d = f.params.d || 34, v = f.params.v || 2.6; return floaters(f, parts, [['du_abra0', 0, -(f.half + d), v > 0 ? HALF_PI : -HALF_PI, v], ['du_abra1', 26, -(f.half + d + 16), v > 0 ? -HALF_PI : HALF_PI, -v * 0.8]], { lift: -0.4 }); },
    abrastop(f) { f.put('du_abrastop', f.at, -(f.half + 9), { y: f.level + 0.8, rot: f.heading(f.at) + HALF_PI }); return floaters(f, parts, [['du_abra1', 2, -(f.half + 13), HALF_PI, 0]], { lift: -0.4 }); },
    heritage: placer('du')('heritage', 3.2, 1, { face: 'driver' }),
    coffee: placer('du')('coffee', 7, 1),
    mosque(f) { f.put('du_mosque', f.at, -(f.half + 14), { face: 'road', y: f.roadY(f.at) - 0.15 }); },
    spices: (f) => f.put('du_souk0', f.at, f.half + 4.6, { face: 'road', y: f.roadY(f.at) - 0.05 }),
    gold: (f) => f.put('du_souk1', f.at, -(f.half + 4.6), { face: 'road', y: f.roadY(f.at) - 0.05 }),
    textiles: (f) => f.put('du_souk2', f.at, f.half + 4.6, { face: 'road', y: f.roadY(f.at) - 0.05 }),
    towers(f) { const d = f.params.d || 40; for (let i = 0; i < 3; i++) f.put(`du_tower${i}`, f.at + i * 34, (i % 2 ? -1 : 1) * (f.half + d), { face: 'road', y: f.roadY(f.at) - 0.5, scale: [1, 0.9 + i * 0.12, 1] }); },
    needle(f) { const d = f.half + 190; f.put('du_needle', f.at + 120, d, { face: 'road', y: f.roadY(f.at) - 1 }); },
    fountain(f) {
      const d = -(f.half + 40), y = f.level + 0.3;
      const m = liveMesh(f, parts, 'du_fountains', f.at, d, y, f.heading(f.at) + HALF_PI);
      return { update: ({ t }) => { m.scale.y = 0.55 + 0.45 * Math.sin(t * 0.7) * Math.sin(t * 0.23 + 1) + 0.2; } };
    },
    camels: (f) => { const d = f.half + 11; f.put('du_camels', f.at, d, { face: 'road', y: f.groundY(f.at, d) }); },
    caravan(f) { return walkers(f, parts, 'du_caravan', f.params.d || 14); },
    falconry: (f) => { const d = -(f.half + 8); f.put('du_falconer', f.at, d, { face: 'road', y: f.groundY(f.at, d) }); },
    desertcamp: (f) => { const d = f.half + 18; f.put('du_camp', f.at, d, { face: 'road', y: f.groundY(f.at, d) - 0.03 }); },
    oryx: (f) => { const d = -(f.half + 22); f.put('du_oryx', f.at, d, { y: f.groundY(f.at, d) - 0.05 }); },
  };

  return {
    parts, populate, events,
    backdrop(b) {
      b.skyline({ seed: 31, count: 190, height: [20, 120], width: [12, 26], colours: ['#8aa0b8', '#a8b0bc', '#b8a890', '#7890a8', '#c8c4bc'], haze: 0.45, near: 900, depth: 500, spread: 2.2 });
      b.range({ r0: 1500, r1: 2100, na: 720, nr: 16, height: (x, z, th, t) => b.crest(t, x, z) * b.sunGap(th, 0.3) * (18 + 40 * Math.max(0, b.fbm(x / 300, z / 300) + 0.3)) },
        { rock: '#c08858', rock2: '#d0a070', veg: '#c08858', vegLine: 1, vegAmt: 0.2, haze: 0.5, bump: 0.4, mist: 0.5 }, -28);
    },
    setNight() {},
  };
}

const DU_CREEK = lake({ from: 8, shore: 0.8, width: 130, depth: 6, far: 24, farScale: 90 });
const DU_POOL = lake({ from: 14, shore: 1, width: 90, depth: 3, far: 0, farScale: 60 });

const DUBAI = {
  id: 'ae-dubai', country: 'UAE', name: 'Dubai', flag: '🇦🇪', continent: 'middle-east', leftHand: false,
  blurb: 'Thuyền dhow trên lạch Creek, tháp đón gió phố cổ, chợ vàng, rừng cao ốc và cồn cát đỏ',
  kind: ['city', 'desert', 'coast'], season: 'winter',
  road: { lanes: 2, laneWidth: 3.4, shoulder: 0.4, surface: 'asphalt', bend: 0.4, markings: { centre: 'dashed-white', edge: 'white' }, height: (s) => 2.4 + 2 * smooth(4200, 4800, s) },
  water: { level: 0, color: '#1f6e72', mix: 0.65, waves: 0.18 },
  times: { sunset: 5, night: 4, day: 2, dawn: 2 },
  weather: { clear: 9, overcast: 0.4, rain: 0.1, storm: 0.2, snow: 0, fog: 0.4 },
  air: { tint: '#e0bc98', mix: 0.11, near: 240, far: 1400 },
  life: ['gulls'],
  traffic: {
    density: 0.55,
    mix: { sedan: 4, suv: 5, taxi: 2, hatch: 2, minivan: 1.2, pickup: 1, bus: 0.8, boxtruck: 0.4, moto: 0.3 },
  },
  people: { density: 0.55, dress: ['kandura trắng và khăn ghutra', 'abaya đen', 'kurta của người lao động Nam Á', 'đồ công sở', 'sari'], activities: ['đi abra qua lạch', 'bán gia vị', 'uống cà phê Ả Rập ăn chà là', 'huấn luyện chim ưng', 'dắt lạc đà'] },
  signs: { style: 'vienna', lang: 'ar', name: 'دبي', alt: 'Dubai', board: { bg: '#1c4f9c' } },
  authentic: {
    abras: 'Abra, thuyền gỗ chở khách qua lạch Dubai Creek',
    abrastop: 'Bến abra ở Bur Dubai',
    heritage: 'Khu phố cổ Al Fahidi với tháp đón gió barjeel',
    coffee: 'Cà phê Ả Rập rót từ dallah, ăn với chà là trong majlis mái lá cọ',
    mosque: 'Thánh đường tường màu cát và tháp cao mảnh bên khu phố cổ, cạnh lạch Dubai',
    spices: 'Chợ gia vị Deira với bao nghệ tây, ớt khô, trầm',
    gold: 'Chợ vàng Deira với vòng vàng treo kín tủ',
    textiles: 'Chợ vải Bur Dubai dưới mái gỗ',
    towers: 'Cao ốc kính dọc đại lộ Sheikh Zayed',
    needle: 'Tháp chọc trời hình kim nhiều tầng giật cấp ở trung tâm mới',
    fountain: 'Đài phun nước nhảy múa bên hồ trung tâm',
    camels: 'Lạc đà một bướu với yên dệt',
    caravan: 'Đoàn lạc đà trên cồn cát',
    falconry: 'Nuôi chim ưng săn là di sản của vùng Vịnh',
    desertcamp: 'Lều lông dê và lửa trại kiểu Bedouin ngoài sa mạc',
    oryx: 'Linh dương oryx Ả Rập trắng ở khu bảo tồn sa mạc',
    fireworks: 'Pháo hoa đón năm mới trên đường chân trời Dubai',
    birds: 'Hải âu trên lạch Creek mùa đông',
  },
  route: {
    length: 6200, limit: 60,
    zones: [{ from: 0, limit: 40 }, { from: 2100, limit: 30 }, { from: 2900, limit: 80 }, { from: 4500, limit: 70 }],
    blend: 90,
    segments: [
      { at: 0, id: 'creek', name: 'Lạch Dubai Creek', pavement: 3.4, kerb: '#d0c0a0', verge: 1,
        terrain: sides(DU_CREEK, flat({ drop: 0.1, rough: 0.03 })),
        ground: { pave: ['paving', [1.1, 0.98, 0.8]], verge: ['paving', [1.0, 0.9, 0.74]], land: ['sand', [1.15, 0.96, 0.74]], shore: ['rock', [1.1, 0.96, 0.78]] },
        plants: [{ kind: 'du_date', every: 26, d: [8.2, 8.4], side: 'right', scale: [0.8, 1], onPavement: true }] },
      { at: 1100, id: 'fahidi', name: 'Phố cổ Al Fahidi', pavement: 2.6, kerb: '#d0c0a0',
        terrain: sides(flat({ drop: 0.08, rough: 0.02 })),
        ground: { pave: ['paving', [1.15, 1.0, 0.8]], verge: ['sand', [1.15, 0.98, 0.76]], land: ['sand', [1.18, 0.98, 0.76]] },
        plants: [
          { kind: 'du_date', per100: 3, d: [16, 40], scale: [0.7, 1.1] },
          { kind: 'du_ghaf', per100: 2, d: [18, 50], scale: [0.8, 1.1] },
        ] },
      { at: 2100, id: 'souk', name: 'Chợ gia vị và chợ vàng', pavement: 2.4, kerb: '#c8b490',
        terrain: sides(flat({ drop: 0.08, rough: 0.02 })),
        ground: { pave: ['paving', [1.0, 0.86, 0.68]], verge: ['paving', [0.95, 0.82, 0.64]], land: ['sand', [1.1, 0.92, 0.72]] },
        plants: [{ kind: 'du_date', per100: 2, d: [16, 34], scale: [0.7, 1] }] },
      { at: 2900, id: 'downtown', name: 'Đại lộ cao ốc', pavement: 3, kerb: '#c8c4bc', verge: 2.4,
        terrain: sides(DU_POOL, flat({ drop: 0.1, rough: 0.02 })),
        ground: { pave: ['paving', [1.0, 0.96, 0.9]], verge: ['meadow', [0.8, 1.15, 0.55]], land: ['paving', [0.95, 0.9, 0.82]], shore: ['paving', [1.1, 1.06, 1.0]] },
        plants: [
          { kind: 'du_date', every: 15, d: [8.4, 8.6], scale: [0.9, 1.05], onPavement: true },
          { kind: 'poppy', per100: 60, d: [3.8, 5.4], h: [0.2, 0.35] },
        ] },
      { at: 4600, id: 'desert', name: 'Cồn cát đỏ ngoại ô', pavement: 0, verge: 2,
        terrain: sides(dunes({ from: 22, height: 14, length: 120 })),
        ground: { verge: ['sand', [1.22, 0.86, 0.56]], land: ['sand', [1.3, 0.82, 0.5]] },
        plants: [
          { kind: 'du_tuft', per100: 70, d: [5, 60], scale: [0.6, 1.5], bias: 1 },
          { kind: 'du_dry', per100: 8, d: [11, 55], scale: [0.6, 1.3] },
          { kind: 'du_ghaf', per100: 4, d: [13, 80], scale: [0.6, 1.2] },
          // the wire fence that keeps camels off the desert highway, and its tall lamps
          { kind: 'du_fence', every: 4, jitter: 0, d: [10.4, 10.4], face: 'road' },
          { kind: 'du_lamp', every: 62, jitter: 0, d: [6.6, 6.6], side: 'right', face: 'road' },
        ] },
    ],
    events: [
      { at: 130, span: 40, kind: 'abras', name: 'Abra qua lạch', lead: 600, trail: 250, params: { d: 30, v: 2.6 } },
      { at: 310, span: 14, kind: 'abrastop', name: 'Bến abra', clear: [[-18, -3]] },
      { at: 500, kind: 'birds', name: 'Hải âu trên lạch', params: { d: -24, count: 24, height: 10, color: '#f2f2f0', size: 1.1 } },
      { at: 690, span: 40, kind: 'abras', name: 'Thuyền đò ngược xuôi', lead: 600, trail: 250, params: { d: 44, v: -2.8 } },
      { at: 880, span: 14, kind: 'coffee', name: 'Cà phê và chà là', clear: [3, 14] },
      { at: 1060, span: 6, kind: 'heritage', name: 'Cổng phố cổ', clear: [3, 8] },
      { at: 1260, span: 14, kind: 'coffee', name: 'Majlis mái lá cọ', clear: [3, 14] },
      { at: 1360, span: 26, kind: 'mosque', name: 'Thánh đường và tháp gọi cầu nguyện', lead: 700, clear: [[-30, -3]] },
      { at: 1450, span: 14, kind: 'falconry', name: 'Người nuôi chim ưng', clear: [[-13, -3]] },
      { at: 1640, span: 12, kind: 'textiles', name: 'Sạp vải', clear: [3, 9] },
      { at: 1840, span: 14, kind: 'coffee', name: 'Sân trong đón khách', clear: [3, 14] },
      { at: 2030, span: 14, kind: 'camels', name: 'Lạc đà trước phố cổ', clear: [3, 18] },
      { at: 2220, span: 10, kind: 'spices', name: 'Chợ gia vị', clear: [3, 9] },
      { at: 2410, span: 10, kind: 'gold', name: 'Chợ vàng', clear: [[-9, -3]] },
      { at: 2600, span: 10, kind: 'textiles', name: 'Lụa và pashmina', clear: [3, 9] },
      { at: 2780, span: 10, kind: 'gold', name: 'Vàng sáng trong tủ kính', clear: [[-9, -3]] },
      { at: 2960, span: 100, kind: 'towers', name: 'Những tòa tháp kính', lead: 800, trail: 250, params: { d: 34 }, clear: [[24, 60], [-60, -24]] },
      { at: 3120, span: 80, kind: 'needle', name: 'Tháp kim chọc trời', lead: 1400, trail: 300, clear: [[150, 240]] },
      { at: 3300, span: 80, kind: 'fountain', name: 'Đài phun nước nhảy múa', lead: 700, trail: 220 },
      { at: 3500, kind: 'fireworks', name: 'Pháo hoa trên thành phố', lead: 900, trail: 400 },
      { at: 3680, span: 80, kind: 'fountain', name: 'Vũ điệu nước', lead: 700, trail: 220 },
      { at: 3880, span: 100, kind: 'towers', name: 'Hẻm núi cao ốc', lead: 800, trail: 250, params: { d: 30 }, clear: [[22, 56], [-56, -22]] },
      { at: 4060, span: 80, kind: 'fountain', name: 'Hồ nước lung linh', lead: 700, trail: 220 },
      { at: 4250, span: 100, kind: 'towers', name: 'Tháp xoắn và đỉnh vàng', lead: 800, trail: 250, params: { d: 36 }, clear: [[26, 62], [-62, -26]] },
      { at: 4460, span: 14, kind: 'falconry', name: 'Chim ưng cửa ngõ sa mạc', clear: [[-13, -3]] },
      { at: 4660, span: 14, kind: 'camels', name: 'Lạc đà bên đường', clear: [3, 18] },
      { at: 4850, span: 30, kind: 'oryx', name: 'Đàn oryx trắng', clear: [[-32, -12]] },
      { at: 5050, span: 30, kind: 'caravan', name: 'Đoàn lạc đà trên cát', lead: 500, params: { d: 14 } },
      { at: 5250, span: 14, kind: 'falconry', name: 'Thả chim ưng', clear: [[-13, -3]] },
      { at: 5450, span: 26, kind: 'desertcamp', name: 'Trại sa mạc', clear: [3, 36] },
      { at: 5650, span: 30, kind: 'oryx', name: 'Oryx lúc chạng vạng', clear: [[-32, -12]] },
      { at: 5850, span: 30, kind: 'caravan', name: 'Bóng lạc đà hoàng hôn', lead: 500, params: { d: -15 } },
      { at: 6060, span: 26, kind: 'desertcamp', name: 'Lửa trại đêm', clear: [3, 36] },
    ],
  },
  init: dubaiInit,
};
export const PLACES = [AGRA, JAIPUR, KERALA, NEPAL, CAPPADOCIA, ISTANBUL, WADIRUM, DUBAI];
for (const place of PLACES) {
  const build = place.init;
  place.init = async (assets, kit) => {
    const made = await build(assets, kit);
    farLods(made.parts);
    return made;
  };
}
