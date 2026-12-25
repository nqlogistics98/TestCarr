// DESTINATION PACK "southasia-mideast": Agra, Jaipur, the Kerala backwaters, the Annapurna road of Nepal,
// Cappadocia, Istanbul, Wadi Rum and Dubai. Everything here is original geometry (no photograph is copied).
import * as THREE from 'three';
import * as terrain from './terrain.js';
import { LAYERS } from './kit.js';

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
const limb = (b, pts, radii, mat) => tube(b, pts, radii, mat, { seg: 5 });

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
      limb(b, [hip, knee, foot], [0.085 * s * thick, 0.062 * s * thick, 0.042 * s], long ? (outfit === 'dhoti' ? legs : cloth) : legs);
      b.box(foot.x - 0.05 * s, foot.y - 0.07 * s, foot.z - 0.06 * s, foot.x + 0.05 * s, foot.y - 0.01, foot.z + 0.15 * s, o.shoe || 'paint#2a211c');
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
    tube(b, [V(0, hipY, 0), V(0, hipY + (chest.y - hipY) * 0.5, chest.z * 0.45), chest, neck], [0.14 * s, 0.13 * s, 0.17 * s, 0.07 * s], cloth, { seg: 8 });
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
        elbow = V(side * 0.25 * s, chest.y - 0.27 * s, chest.z + swing * 0.5); hand = V(side * 0.25 * s, chest.y - 0.52 * s, chest.z + swing + 0.03);
      }
      limb(b, [sh, elbow], [0.062 * s, 0.045 * s], cloth);
      limb(b, [elbow, hand], [0.042 * s, 0.028 * s], outfit === 'sari' || outfit === 'lehenga' ? sk : cloth);
      ball(b, hand.x, hand.y - 0.02, hand.z, 0.032 * s, 0.05 * s, 0.028 * s, sk, { seg: 6, rings: 4 });
      if (load === 'tray' && side > 0) b.cyl(0, chest.y - 0.22 * s, chest.z + 0.34 * s, 0.24, 0.24, 0.03, 'metal#b9a070', { seg: 12 });
    }
    // drapes
    if (outfit === 'sari' || shawl) {
      const c = `fabric${shawl || bottom}`;
      const P = [V(0.16 * s, hipY + 0.02, 0.13 * s), V(-0.04 * s, hipY + 0.3 * s, 0.17 * s + chest.z * 0.6), V(-0.17 * s, chest.y + 0.12 * s, chest.z + 0.06), V(-0.15 * s, chest.y + 0.05 * s, chest.z - 0.14 * s), V(-0.1 * s, hipY - 0.1 * s, -0.19 * s)];
      for (let i = 0; i < P.length - 1; i++) {
        const w = V(0.09 * s, 0.05 * s, 0);
        b.quad(P[i].clone().sub(w), P[i].clone().add(w), P[i + 1].clone().add(w), P[i + 1].clone().sub(w), c, { double: true });
      }
    }
    // neck, head
    limb(b, [neck, V(0, headP.y - 0.07 * s, headP.z)], [0.045 * s, 0.045 * s], sk);
    ball(b, headP.x, headP.y, headP.z, 0.09 * s, 0.115 * s, 0.1 * s, sk, { seg: 10, rings: 7 });
    ball(b, 0, headP.y - 0.015 * s, headP.z + 0.094 * s, 0.014 * s, 0.028 * s, 0.022 * s, sk, { seg: 5, rings: 3 });
    for (const side of [-1, 1]) ball(b, side * 0.032 * s, headP.y + 0.012 * s, headP.z + 0.091 * s, 0.011 * s, 0.006 * s, 0.006 * s, 'paint#1b1210', { seg: 4, rings: 2 });
    const hy = headP.y, hz = headP.z;
    const hair = () => ball(b, 0, hy + 0.028 * s, hz - 0.016 * s, 0.1 * s, 0.1 * s, 0.108 * s, 'paint#171009', { seg: 10, rings: 6 });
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
const BEASTS = {
  cow: { L: 1.45, R: 0.36, H: 0.82, neck: [0.42, 0.55], head: [0.14, 0.16, 0.26], leg: 0.085, coat: '#d8d2c6', hump: 0.2, horns: 'up', ears: 'droop', tail: 'tuft' },
  buffalo: { L: 1.6, R: 0.45, H: 0.72, neck: [0.45, 0.2], head: [0.17, 0.18, 0.3], leg: 0.11, coat: '#28262a', horns: 'back', ears: 'side', tail: 'tuft' },
  camel: { L: 1.55, R: 0.42, H: 1.35, neck: [1.0, 0.75], head: [0.12, 0.13, 0.27], leg: 0.085, coat: '#c29a68', hump: 0.42, ears: 'small', tail: 'short', camel: true },
  donkey: { L: 1.05, R: 0.27, H: 0.72, neck: [0.42, 0.7], head: [0.11, 0.12, 0.25], leg: 0.062, coat: '#8a7f74', ears: 'long', tail: 'tuft', mane: '#3a322c' },
  horse: { L: 1.4, R: 0.34, H: 0.98, neck: [0.66, 0.85], head: [0.12, 0.13, 0.3], leg: 0.075, coat: '#7a4a28', ears: 'small', tail: 'long', mane: '#2a1a10' },
  mule: { L: 1.25, R: 0.31, H: 0.86, neck: [0.52, 0.75], head: [0.11, 0.13, 0.28], leg: 0.07, coat: '#4a3326', ears: 'long', tail: 'long', mane: '#1d140e' },
  goat: { L: 0.66, R: 0.19, H: 0.46, neck: [0.25, 0.8], head: [0.07, 0.08, 0.15], leg: 0.038, coat: '#3a332e', horns: 'goat', ears: 'side', tail: 'up' },
  sheep: { L: 0.72, R: 0.25, H: 0.38, neck: [0.2, 0.5], head: [0.07, 0.085, 0.14], leg: 0.042, coat: '#ddd3bd', ears: 'side', tail: 'short', woolly: true, face: '#5a4636' },
  yak: { L: 1.55, R: 0.47, H: 0.66, neck: [0.34, 0.1], head: [0.17, 0.2, 0.27], leg: 0.11, coat: '#241c18', hump: 0.24, horns: 'wide', ears: 'side', tail: 'bush', shaggy: true },
  dog: { L: 0.58, R: 0.15, H: 0.36, neck: [0.18, 0.8], head: [0.075, 0.08, 0.13], leg: 0.032, coat: '#b08050', ears: 'side', tail: 'up' },
};

function beast(b, kind, o = {}) {
  const k = BEASTS[kind], { x = 0, y = 0, z = 0, ry = 0, s = 1, pose = 'stand', coat = k.coat, seed = 1 } = o;
  const r = rng(seed * 5.3 + 1), lie = pose === 'lie';
  b.at(x, y, z, ry, () => {
    const L = k.L * s, R = k.R * s, H = (lie ? k.R * 0.25 : k.H) * s;
    const fur = `fabric${coat}`, dark = `fabric${hex(shade(coat, 0.72))}`;
    const cy = H + R * 0.82;
    // body: rump, belly, chest as one smooth mass
    tube(b, [V(0, cy + R * 0.06, -L * 0.5), V(0, cy + R * 0.02, -L * 0.3), V(0, cy - R * 0.1, 0), V(0, cy + R * 0.04, L * 0.26), V(0, cy + R * 0.1, L * 0.43)],
      [R * 0.62, R * 0.94, R * 0.98, R * 0.96, R * 0.62], fur, { seg: 12 });
    if (k.hump) ball(b, 0, cy + R * (k.camel ? 0.78 : 0.72), k.camel ? -L * 0.04 : L * 0.24, R * (k.camel ? 0.62 : 0.55), k.hump * s * 1.15, R * (k.camel ? 1.05 : 0.72), fur, { seg: 12, rings: 7 });
    // legs
    for (const [side, front] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) {
      const hx = side * R * 0.58, hz = front * L * 0.33;
      const lr = k.leg * s;
      if (lie) {
        limb(b, [V(hx, cy - R * 0.4, hz), V(hx * 1.3, lr, hz + front * 0.3 * s), V(hx * 1.3, lr, hz + front * 0.3 * s - 0.3 * s)], [lr * 1.6, lr, lr * 0.8], fur);
        continue;
      }
      const step = pose === 'walk' ? (side * front) * 0.16 * s : 0;
      const top = V(hx, cy - R * 0.25, hz), knee = V(hx, H * 0.5, hz + step * 0.5 + (front > 0 ? 0.02 : -0.09) * s), foot = V(hx, 0.05 * s, hz + step);
      limb(b, [top, V(hx, H * 0.86, hz + step * 0.15), knee, foot], [lr * (k.shaggy ? 1.6 : 2.1), lr * 1.35, lr * 0.85, lr * 0.66], fur);
      b.cyl(foot.x, 0, foot.z + 0.01, lr * (k.camel ? 1.5 : 0.95), lr * 0.8, 0.09 * s, 'paint#2a221d', { seg: 7 });
    }
    // neck and head
    const [nl, up] = k.neck.map((v, i) => (i ? v : v * s));
    const base = V(0, cy + R * (k.camel ? -0.15 : 0.35), L * 0.43);
    const dir = V(0, Math.sin(up), Math.cos(up));
    let top;
    if (k.camel) {
      // the long S-shaped neck of the dromedary
      const a = base.clone(), m = base.clone().add(V(0, -0.06 * s, 0.42 * s)), c = base.clone().add(V(0, 0.45 * s, 0.68 * s)), d = base.clone().add(V(0, 0.92 * s, 0.7 * s));
      tube(b, [a, m, c, d], [R * 0.55, R * 0.38, R * 0.27, R * 0.23], fur, { seg: 9 });
      top = d;
    } else {
      top = base.clone().addScaledVector(dir, nl);
      tube(b, [base.clone().add(V(0, -R * 0.2, -0.05)), base.clone().lerp(top, 0.5), top], [R * 0.66, R * 0.43, R * 0.34], fur, { seg: 9 });
    }
    const [hw, hh, hl] = k.head.map((v) => v * s);
    const hz = top.z + hl * 0.55, hy = top.y + (k.camel ? 0.02 : -0.02) * s;
    const face = k.face ? `fabric${k.face}` : fur;
    tube(b, [V(0, hy + hh * 0.2, hz - hl * 0.8), V(0, hy, hz), V(0, hy - hh * 0.55, hz + hl * 0.85)], [hw * 1.05, hw * 0.95, hw * 0.55], face, { seg: 8 });
    ball(b, 0, hy - hh * 0.6, hz + hl * 0.92, hw * 0.55, hh * 0.45, hw * 0.45, dark, { seg: 7, rings: 4 });
    for (const side of [-1, 1]) {
      ball(b, side * hw * 0.86, hy + hh * 0.2, hz - hl * 0.15, 0.022 * s, 0.022 * s, 0.022 * s, 'paint#14100e', { seg: 5, rings: 3 });
      const e = V(side * hw * 0.8, hy + hh * 0.65, hz - hl * 0.62);
      if (k.ears === 'long') limb(b, [e, e.clone().add(V(side * 0.06 * s, 0.24 * s, -0.04 * s))], [0.045 * s, 0.022 * s], fur);
      else if (k.ears === 'droop') limb(b, [e, e.clone().add(V(side * 0.17 * s, -0.08 * s, 0))], [0.035 * s, 0.04 * s], fur);
      else limb(b, [e, e.clone().add(V(side * 0.09 * s, 0.05 * s, -0.03 * s))], [0.032 * s, 0.014 * s], fur);
      if (k.horns) {
        const h0 = V(side * hw * 0.6, hy + hh * 0.8, hz - hl * 0.55);
        const path = {
          up: [[0, 0, 0], [0.14, 0.08, -0.02], [0.17, 0.24, -0.04]],
          back: [[0, 0, 0], [0.28, 0.06, -0.12], [0.44, 0.1, -0.36], [0.4, 0.14, -0.56]],
          wide: [[0, 0, 0], [0.24, 0.06, 0], [0.34, 0.26, 0.05], [0.28, 0.36, 0.08]],
          goat: [[0, 0, 0], [0.04, 0.13, -0.07], [0.1, 0.18, -0.19]],
        }[k.horns].map(([px, py, pz]) => h0.clone().add(V(side * px * s, py * s, pz * s)));
        tube(b, path, path.map((_, i) => (0.045 - i * 0.011) * s * (kind === 'goat' ? 0.6 : 1)), 'paint#5c5348', { seg: 6 });
      }
    }
    if (kind === 'goat') b.blade(V(-0.02, hy - hh, hz + hl * 0.4), V(0.02, hy - hh, hz + hl * 0.4), V(0, hy - hh - 0.14 * s, hz + hl * 0.3), fur);
    if (k.mane) for (let i = 0; i < 12; i++) {
      const p = base.clone().lerp(top, i / 11).add(V(0, R * (0.42 - i * 0.008), -0.04 * s));
      b.blade(p, p.clone().add(V(0, -0.02, 0.1 * s)), p.clone().add(V((r() - 0.5) * 0.09, 0.13 * s, -0.03)), `fabric${k.mane}`);
    }
    // tail
    const t0 = V(0, cy + R * 0.3, -L * 0.52);
    if (k.tail === 'tuft' || k.tail === 'short') {
      const end = t0.clone().add(V(0.02, k.tail === 'short' ? -0.35 * s : -0.8 * s, -0.12 * s));
      limb(b, [t0, t0.clone().add(V(0, -0.2 * s, -0.11 * s)), end], [0.035 * s, 0.025 * s, 0.018 * s], fur);
      ball(b, end.x, end.y - 0.07 * s, end.z, 0.045 * s, 0.12 * s, 0.045 * s, dark, { seg: 6, rings: 4 });
    } else if (k.tail === 'up') limb(b, [t0, t0.clone().add(V(0, 0.16 * s, -0.08 * s))], [0.04 * s, 0.016 * s], fur);
    else {
      const bush = k.tail === 'bush', n = bush ? 50 : 36;
      for (let i = 0; i < n; i++) {
        const p = t0.clone().add(V((r() - 0.5) * 0.08 * s, -r() * 0.1 * s, -0.04 * s));
        b.blade(p, p.clone().add(V(0.035 * s, 0, 0)), p.clone().add(V((r() - 0.5) * (bush ? 0.42 : 0.22) * s, -(0.45 + r() * 0.35) * s, -(0.14 + r() * 0.2) * s)), `fabric${k.mane || coat}`);
      }
    }
    if (k.shaggy) for (let i = 0; i < 260; i++) {
      const u = r() * 2 - 1, side = r() < 0.5 ? -1 : 1, a = 0.1 + r() * 0.75;
      const p = V(side * R * Math.cos(a) * 0.98, cy - R * Math.sin(a) * 0.9, u * L * 0.45);
      b.blade(p.clone().add(V(0, 0, -0.04 * s)), p.clone().add(V(0, 0, 0.04 * s)), p.clone().add(V(side * 0.05 * s, -(0.25 + r() * 0.2) * s, (r() - 0.5) * 0.08)), r() < 0.3 ? `fabric${hex(shade(coat, 1.45))}` : fur);
    }
    if (k.woolly) for (let i = 0; i < 46; i++) {
      const a = r() * TAU, u = r() * 2 - 1;
      ball(b, Math.cos(a) * R * 0.82, cy + Math.sin(a) * R * 0.78, u * L * 0.4, R * 0.34, R * 0.3, R * 0.36, `fabric${hex(shade(coat, 0.86 + r() * 0.2))}`, { seg: 6, rings: 4 });
    }
    if (o.cloth) {
      // saddle cloth over the back
      grid(b, 8, 4, (i, j) => {
        const a = lerp(-2.0, 2.0, i / 8), u = j / 4;
        return V(Math.sin(a) * R * 1.07, cy + Math.cos(a) * R * 1.07 + (k.camel && Math.abs(a) < 1 ? k.hump * s * 0.7 * Math.cos(a * 1.4) * Math.sin(u * Math.PI) : 0), lerp(-L * 0.28, L * 0.2, u));
      }, 'fabric', { color: (i, j) => col(j === 0 || j === 4 || i === 0 || i === 8 ? o.trim || '#e8c04a' : (i + j) % 3 ? o.cloth : o.cloth2 || o.cloth) });
    }
  });
  return b;
}

// a rhesus macaque sitting
function monkey(b, { x = 0, y = 0, z = 0, ry = 0, s = 1 } = {}) {
  b.at(x, y, z, ry, () => {
    const fur = 'fabric#8d6f4c', face = 'paint#c48a72';
    tube(b, [V(0, 0.12 * s, -0.04 * s), V(0, 0.28 * s, 0), V(0, 0.4 * s, 0.04 * s)], [0.12 * s, 0.11 * s, 0.085 * s], fur);
    ball(b, 0, 0.51 * s, 0.08 * s, 0.075 * s, 0.075 * s, 0.072 * s, fur);
    ball(b, 0, 0.495 * s, 0.14 * s, 0.045 * s, 0.05 * s, 0.03 * s, face);
    for (const side of [-1, 1]) {
      ball(b, side * 0.072 * s, 0.53 * s, 0.07 * s, 0.022 * s, 0.028 * s, 0.012 * s, face);
      limb(b, [V(side * 0.07 * s, 0.36 * s, 0.05 * s), V(side * 0.12 * s, 0.2 * s, 0.12 * s), V(side * 0.07 * s, 0.03 * s, 0.17 * s)], [0.035 * s, 0.028 * s, 0.022 * s], fur);
      limb(b, [V(side * 0.07 * s, 0.13 * s, -0.04 * s), V(side * 0.14 * s, 0.17 * s, 0.12 * s), V(side * 0.1 * s, 0.02 * s, 0.1 * s)], [0.055 * s, 0.035 * s, 0.022 * s], fur);
    }
    tube(b, [V(0, 0.12 * s, -0.12 * s), V(0.1 * s, 0.03, -0.3 * s), V(0.3 * s, 0.03, -0.26 * s), V(0.4 * s, 0.06, -0.1 * s)], [0.025 * s, 0.022 * s, 0.02 * s, 0.012 * s], fur, { seg: 5 });
  });
  return b;
}

// Indian peafowl: iridescent neck, crest, the long train (folded or fanned)
function peacock(b, { x = 0, y = 0, z = 0, ry = 0, fan = false, seed = 2 } = {}) {
  const r = rng(seed);
  b.at(x, y, z, ry, () => {
    for (const s of [-1, 1]) limb(b, [V(s * 0.07, 0.38, 0), V(s * 0.08, 0.02, 0.03)], [0.022, 0.014], 'paint#8a7a62');
    ball(b, 0, 0.5, 0, 0.16, 0.17, 0.27, 'paint#1a4f9c', { rot: [-0.25, 0, 0] });
    tube(b, [V(0, 0.55, 0.2), V(0, 0.74, 0.3), V(0, 0.92, 0.28)], [0.08, 0.048, 0.035], 'paint#1d5fb8', { seg: 8 });
    ball(b, 0, 0.95, 0.3, 0.045, 0.05, 0.065, 'paint#1d5fb8');
    b.blade(V(0, 0.94, 0.36), V(0, 0.965, 0.36), V(0, 0.93, 0.43), 'paint#d9d2b8');
    for (let i = -2; i <= 2; i++) { b.beam(V(0, 0.99, 0.28), V(i * 0.025, 1.08, 0.27), 0.006, 'paint#1a3f7a'); ball(b, i * 0.025, 1.085, 0.27, 0.011, 0.011, 0.011, 'paint#1f8f7a', { seg: 4, rings: 3 }); }
    for (const s of [-1, 1]) ball(b, s * 0.14, 0.52, -0.02, 0.05, 0.11, 0.2, 'paint#8a7658', { rot: [-0.2, 0, 0] });
    const eye = (p, d, w) => {
      const side = V().crossVectors(d, V(0, 0, 1)).normalize();
      if (!side.lengthSq()) side.set(1, 0, 0);
      const tip = p.clone().addScaledVector(d, w);
      b.blade(p.clone().addScaledVector(side, -w * 0.33), p.clone().addScaledVector(side, w * 0.33), tip, 'leaf#2c7a3c');
      const c = p.clone().addScaledVector(d, w * 0.45).add(V(0, 0, 0.006));
      ball(b, c.x, c.y, c.z, w * 0.13, w * 0.15, 0.006, 'paint#c9a93a', { seg: 6, rings: 3 });
      ball(b, c.x, c.y, c.z + 0.007, w * 0.065, w * 0.08, 0.004, 'paint#141c6a', { seg: 5, rings: 3 });
    };
    if (fan) {
      for (let ring = 0; ring < 3; ring++) for (let i = 0; i <= 20; i++) {
        const a = lerp(-1.45, 1.45, i / 20) + (r() - 0.5) * 0.06, len = 0.55 + ring * 0.3;
        const d = V(Math.sin(a), Math.cos(a), 0), p = V(0, 0.5, -0.2 - ring * 0.02).addScaledVector(d, len);
        b.beam(V(0, 0.5, -0.2), p, 0.006, 'leaf#4a6a34');
        eye(p, d, 0.26);
      }
    } else for (let i = 0; i < 90; i++) {
      const u = r(), p = V((r() - 0.5) * 0.24 * (1 - u * 0.5), 0.5 - u * 0.38 + r() * 0.04, -0.22 - u * 1.05);
      b.blade(p, p.clone().add(V(0.07, 0, -0.02)), p.clone().add(V((r() - 0.5) * 0.08, -0.04, -0.3)), r() < 0.55 ? 'leaf#2c7a3c' : r() < 0.6 ? 'leaf#1a5a7a' : 'leaf#8a7a30');
    }
  });
  return b;
}
