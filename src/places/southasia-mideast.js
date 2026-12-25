// DESTINATION PACK "southasia-mideast": Agra, Jaipur, the Annapurna road of Nepal, Dubai, Cappadocia,
// Wadi Rum and Petra. Everything here is original geometry built from photographs looked at (never copied).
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

// One bay of wall (x0..x1, y0..y1) with an arched opening set back into it.
function archBay(b, o) {
  const { x0, x1, y0, y1, z = 0, type = 'pointed', depth = 0.3, wall = 'plaster', fill = 'window', reveal = wall, trim, trimW = 0.12, seg = 14 } = o;
  const cx = o.cx ?? (x0 + x1) / 2, w = o.w ?? (x1 - x0) * 0.66, sill = o.sill ?? y0 + 0.15;
  const apex = o.apex ?? Math.min(y1 - 0.2, sill + (y1 - y0) * 0.85), spring = o.spring ?? apex - w * (type === 'round' ? 0.5 : 0.46);
  const pts = archPts(cx, sill, w, spring, apex, type, seg);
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
  tube(b, [V(0, -0.2, 0), V(0, h * 0.5, 0), V(0, h * 0.92, 0)], [0.17, 0.11, 0.03], 'bark#8a7a60', { seg: 6 });
  const n = detail ? 70 : 330;
  for (let i = 0; i < n; i++) {
    const t = 0.08 + 0.92 * Math.pow(r(), 0.85), a = r() * TAU, rr = (0.95 - t * 0.72) * (0.6 + r() * 0.6);
    const p = V(Math.sin(a) * rr * 0.55, t * h, Math.cos(a) * rr * 0.55);
    const d = V(Math.sin(a) * 0.45, -0.75 - r() * 0.3, Math.cos(a) * 0.45).multiplyScalar((detail ? 1.3 : 0.75) * (0.8 + r() * 0.4));
    leaf(b, p.add(V(0, 0.45, 0)), d, detail ? 0.5 : 0.24, ['leaf#3f7326', 'leaf#55902c', 'leaf#35621f', 'leaf#6b9b34'][(r() * 4) | 0]);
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
    const n = detail ? 7 : 20, tone = ['leaf#6f8a4a', 'leaf#86a05c', 'leaf#5c7a3e'][f % 3];
    for (let i = 0; i < n; i++) {
      const t = 0.1 + 0.88 * (i / n), p = rib(t), l = 0.85 * Math.sin(Math.PI * (0.15 + t * 0.75));
      for (const s of [-1, 1]) {
        const tip = p.clone().addScaledVector(side, s * l * 0.62).addScaledVector(dir, l * 0.62).add(V(0, l * 0.28 - t * 0.18, 0));
        b.blade(p, rib(t + (detail ? 0.1 : 0.038)), tip, tone);
      }
    }
  }
  if (!detail) for (let k = 0; k < 5; k++) {
    const a = k * 1.3 + r(), p = top.clone().add(V(Math.sin(a) * 0.35, -0.2, Math.cos(a) * 0.35));
    b.beam(top, p, 0.04, 'paint#c98f2a');
    for (let i = 0; i < 14; i++) ball(b, p.x + (r() - 0.5) * 0.22, p.y - r() * 0.45, p.z + (r() - 0.5) * 0.22, 0.05, 0.07, 0.05, 'paint#b8661e', { seg: 5, rings: 3 });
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

// umbrella thorn acacia of the Jordanian desert
function acacia(b, r, detail = 0) {
  const h = 3 + r() * 1.3;
  for (const [ex, ez] of [[-0.9, 0.2], [0.8, -0.5], [0.3, 0.8]]) tube(b, [V(0, -0.2, 0), V(ex * 0.35, h * 0.55, ez * 0.35), V(ex, h, ez)], [0.14, 0.085, 0.03], 'bark#6a5442', { seg: 5 });
  for (let i = 0; i < (detail ? 4 : 9); i++) {
    const a = i * 2.4, rr = i ? 1.3 + r() * 0.8 : 0;
    tuftCloud(b, r, V(Math.sin(a) * rr, h + 0.15 + r() * 0.3, Math.cos(a) * rr), 1.2, 0.22, 1.2, detail ? 18 : 34, detail ? 0.45 : 0.2, ['leaf#6e7c48', 'leaf#85905a', 'leaf#5c6a3a'], 0.05);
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
function banana(b, r) {
  turned(b, 0, -0.2, 0, [[0.15, 0], [0.11, 1.2], [0.08, 2.1]], 'leaf#7d8a45', { seg: 7 });
  for (let f = 0; f < 9; f++) {
    const yaw = f * 2.4 + r(), dir = V(Math.cos(yaw), 0, Math.sin(yaw)), side = V(-dir.z, 0, dir.x);
    const rise = 0.4 + r() * 1.3, len = 1.7 + r() * 0.7;
    const rib = (t) => dir.clone().multiplyScalar(len * t).setY(1.9 + rise * Math.sin(t * 2.1) - t * t * 0.4);
    const half = (t) => 0.34 * Math.sin(Math.PI * clamp01(0.08 + t * 0.9));
    // the blade is torn into ribbons by the wind, on a pale midrib
    for (let i = 0; i < 11; i++) {
      const t0 = i / 11, t1 = (i + 0.9) / 11, m = r() < 0.75 ? 'leaf#4f7a26' : 'leaf#6c8c2e';
      b.beam(rib(t0), rib((i + 1) / 11), 0.035 * (1 - t0 * 0.6), 'leaf#9aaa50');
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
  if (vendor) person(b, { x: 0.25, z: -0.9, ...vendor });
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
    b.quad(V(-0.14, h + 0.235, 1.6), V(0.14, h + 0.235, 1.6), V(0.14, h + 0.235, 2.1), V(-0.14, h + 0.235, 2.1), { l: 'paint', c: glow, glow: 3 });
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
function tonga(b, { seed = 3 } = {}) {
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
  beast(b, 'horse', { z: 1.35, s: 0.92, pose: 'walk', coat: '#7a4a2a', seed, cloth: '#a8322a', trim: '#e8c04a' });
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
function camelCart(b, { seed = 9 } = {}) {
  cartBody(b, { z: -1.6, wheelR: 0.62, rail: true, bed: 'wood#8a6a44' });
  const r = rng(seed);
  for (let i = 0; i < 8; i++) sack(b, r, (i % 2 ? 0.3 : -0.3), 0.78 + Math.floor(i / 4) * 0.32, -2.3 + (Math.floor(i / 2) % 2) * 0.55, '#b89058', 0.24);
  for (const s of [-1, 1]) b.beam(V(s * 0.46, 0.85, -0.7), V(s * 0.5, 1.55, 0.95), 0.07, 'wood#5a3a24');
  beast(b, 'camel', { z: 0.75, pose: 'walk', seed, coat: '#b58a58', cloth: '#b02a2a', trim: '#e8c04a', cloth2: '#2a5a9a' });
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
  beast(b, 'horse', { z: 1.1, s: 0.9, pose: 'walk', coat, seed, cloth: '#2a5a5a', trim: '#e8c04a' });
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
  const make = (name, fn, extra) => { const [geometry, material] = kit.make(fn); parts[`${pk}_${name}`] = { geometry, material, ...extra }; };
  const small = (name, fn) => make(name, fn, { detail: true });
  const lod = (name, fn, farFn, extra) => { parts[`${pk}_${name}`] = { ...kit.makeLod(fn, farFn), ...extra }; };
  const mesh = (name) => new THREE.Mesh(parts[`${pk}_${name}`].geometry, parts[`${pk}_${name}`].material);
  return { parts, make, small, lod, mesh };
}
const shadowed = (m) => { m.castShadow = m.receiveShadow = true; return m; };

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
  b.quad(V(-w / 2, 3.2, 3), V(w / 2, 3.2, 3), V(w / 2, 3.2, -3), V(-w / 2, 3.2, -3), 'concrete#b09a80');
  parapet(b, -w / 2, w / 2, 3.2, 3, { mat: wall, h: 0.6, merlon: v ? 'square' : null });
  for (let i = 0; i < 5; i++) pot(b, -w / 2 + 0.7 + i * 0.5, 0.25, 3.35, 0.55 + r() * 0.3, '#9a4e2c');
  // a charpoy, the rope-strung cot of the north Indian yard
  b.at(w / 2 - 1.4, 0, 4.9, 0.3, () => {
    for (const x of [-0.45, 0.45]) for (const z of [-0.95, 0.95]) b.beam(V(x, 0, z), V(x, 0.52, z), 0.07, 'wood#7a5232');
    for (const x of [-0.45, 0.45]) b.beam(V(x, 0.46, -0.95), V(x, 0.46, 0.95), 0.06, 'wood#8a6238');
    for (const z of [-0.95, 0.95]) b.beam(V(-0.45, 0.46, z), V(0.45, 0.46, z), 0.06, 'wood#8a6238');
    for (let z = -0.85; z < 0.9; z += 0.13) b.beam(V(-0.45, 0.46, z), V(0.45, 0.46, z), 0.04, 'fabric#d8caa0');
    person(b, { x: 0.05, y: 0.02, z: -0.3, ry: Math.PI / 2, pose: 'sit', outfit: 'dhoti', top: '#cfd8e0', bottom: '#e8e2d0', head: 'turban', headColor: '#d8cdb0', beard: '#c8c4bc', h: 1.66, tail: false });
  });
}
// stacked dung cakes drying under a straw cap (bitaura)
function dungStack(b, r) {
  turned(b, 0, -0.1, 0, [[1.25, 0], [1.2, 0.5], [0.95, 1.1], [0.55, 1.6]], 'soil', { seg: 16 });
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
  const { parts, make, small, lod } = partsFor(kit, 'ag');
  const sg = agraSigns(kit);
  const halfRoad = 3.75;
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
  make('tongaT', flip((b) => tonga(b)));
  make('camelT', flip((b) => camelCart(b)));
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
    person(b, { x: -0.4, z: -1.0, outfit: 'shirt', top: '#c8c2b4', bottom: '#4a4038', head: 'hair', hold: true, beard: '#1a1410', seed: 2 });
    for (const x of [-1.45, 1.45]) b.beam(V(x, 0, -1.5), V(x, 2.45, -1.5), 0.07, 'wood#5a3a22');
    b.quad(V(-1.75, 2.1, 0.8), V(1.75, 2.1, 0.8), V(1.75, 2.55, -1.6), V(-1.75, 2.55, -1.6), 'metal#8a7a68', { double: true });
    b.sign(sg.chai, 0, 2.25, 0.82, { width: 1.8 });
    // bench with two customers
    b.box(0.4, 0.4, 1.0, 2.6, 0.48, 1.4, 'wood#7a5232', { bottom: true });
    for (const x of [0.5, 2.5]) b.box(x - 0.05, 0, 1.05, x + 0.05, 0.4, 1.35, 'wood#5a3a22');
    person(b, { x: 0.9, y: -0.02, z: 1.2, pose: 'sit', outfit: 'kurta', top: '#e6ded0', bottom: '#d8d0c0', head: 'turban', headColor: '#e8d8b0', tail: false, seed: 4 });
    person(b, { x: 2.0, y: -0.02, z: 1.2, pose: 'sit', outfit: 'shirt', top: '#4a6a8a', bottom: '#2a2a32', head: 'hair', seed: 7, skin: '#8f5a3a' });
    for (let i = 0; i < 5; i++) heap(b, r, -1.1 + i * 0.5, 0.96, 0.2, ['#d8a028', '#c8701a'][i % 2], 0.1, 8, 0.045);
  });
  make('petha', (b) => {
    const r = rng(2);
    stall(b, r, { w: 2.8, goods: 'sweets', colors: ['#f4efe0', '#e8b820', '#d87820', '#c8e088', '#f4efe0'], cloth: '#a82a22', vendor: { outfit: 'kurta', top: '#f0e8d8', bottom: '#e8e0d0', head: 'topi', headColor: '#eee' , beard: '#2a2018'} });
    b.sign(sg.petha, 0, 2.9, 0.7, { width: 2.9 });
    person(b, { x: -0.8, z: 1.25, ry: Math.PI, outfit: 'sari', top: '#1f6a6a', bottom: '#e08a1a', head: 'odhni', headColor: '#e08a1a', seed: 8 });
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
    person(b, { x: -0.65, y: 0.12, z: 0.1, ry: 1.3, pose: 'ground', outfit: 'kurta', top: '#e8e2d0', bottom: '#d8d0bc', head: 'topi', headColor: '#eee', beard: '#8a8a86', seed: 3 });
    person(b, { x: 1.15, y: 0.12, z: -0.3, ry: -1.2, pose: 'ground', outfit: 'shirt', top: '#5a7a9a', bottom: '#3a3a44', head: 'hair', seed: 9 });
    b.sign(sg.marble, 0, 3.3, -1.5, { width: 3.2 });
    awning(b, -2.6, 2.6, 2.9, -1.55, 1.9, 'fabric#c8a060', { drop: 0.35 });
  });
  make('saree', (b) => {
    const r = rng(4), silks = ['#c8246a', '#e88a12', '#14807a', '#6a2a9a', '#c22a22', '#e8c020', '#1f4aa0'];
    stall(b, r, { w: 2.6, goods: 'cloth', colors: silks, cloth: '#2a4a8a', vendor: { pose: 'stand', outfit: 'kurta', top: '#c8d0d8', bottom: '#e8e2d0', head: 'hair' } });
    // lengths of silk hung from a bamboo pole
    b.beam(V(-2.6, 2.4, -0.2), V(-1.45, 2.4, -0.2), 0.05, 'wood#a98a52').beam(V(-2.55, 0, -0.2), V(-2.55, 2.4, -0.2), 0.05, 'wood#a98a52');
    for (let i = 0; i < 4; i++) b.quad(V(-2.55 + i * 0.28, 0.5, -0.2 + (i % 2) * 0.03), V(-2.3 + i * 0.28, 0.5, -0.2 + (i % 2) * 0.03), V(-2.3 + i * 0.28, 2.38, -0.2), V(-2.55 + i * 0.28, 2.38, -0.2), `fabric${silks[i]}`, { double: true });
    person(b, { x: 0.3, z: 1.3, ry: Math.PI + 0.3, outfit: 'sari', top: '#6a2a7a', bottom: '#c8246a', head: 'odhni', headColor: '#c8246a', seed: 6 });
    person(b, { x: 0.95, z: 1.2, ry: Math.PI - 0.3, outfit: 'sari', top: '#c8a018', bottom: '#14807a', head: 'hair', seed: 11 });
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
    person(b, { x: 2.3, z: 0.4, ry: -0.7, pose: 'ground', outfit: 'sari', top: '#c22a6a', bottom: '#2a5a9a', head: 'odhni', headColor: '#2a5a9a', seed: 12 });
    person(b, { x: -2.6, z: 0.6, ry: 0.6, outfit: 'kurta', top: '#d8c8a8', bottom: '#d8d0bc', head: 'turban', headColor: '#d85a1a', load: 'pot', seed: 5 });
  });
  make('sugar', (b) => {
    cartBody(b, { wheelR: 0.45, bed: 'paint#1f6a5a', rail: false });
    b.box(-0.5, 0.6, -0.85, 0.5, 1.05, 0.5, 'paint#c8442a');
    wheel(b, -0.2, 1.45, -0.2, 0.42, { tyre: 'metal#c8a830', rim: 'metal#c8a830', spokes: 6, w: 0.07 });
    b.cyl(0.25, 1.05, -0.2, 0.14, 0.14, 0.45, 'metal#b8bcc0');
    for (let i = 0; i < 4; i++) turned(b, -0.35 + i * 0.22, 1.05, 0.34, [[0.05, 0], [0.065, 0.16]], 'glass#c8d880', { seg: 8 });
    for (let i = 0; i < 22; i++) { const x = 0.62 + (i % 4) * 0.06, z = -0.8 + i * 0.045; b.beam(V(x + 0.2, 0, z), V(x - 0.12, 2.1 + (i % 3) * 0.12, z - 0.05), 0.04, i % 2 ? 'leaf#9a8a3a' : 'leaf#b8a448'); }
    person(b, { x: -0.25, z: -1.35, outfit: 'shirt', top: '#e8dcc0', bottom: '#5a5048', head: 'turban', headColor: '#2a7a5a', tail: false, hold: true });
    person(b, { x: 0.2, z: 1.3, ry: Math.PI, outfit: 'shirt', top: '#a83a2a', bottom: '#2a2a34', head: 'hair', seed: 13 });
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
    person(b, { x: 0, y: 0.04, z: 0.4, ry: Math.PI, pose: 'sit', outfit: 'shirt', top: '#e8ecf0', bottom: '#4a4038', head: 'hair', seed: 14 });
    person(b, { x: 0.55, z: 0.55, ry: -1.9, outfit: 'shirt', top: '#5a8a8a', bottom: '#33302c', head: 'hair', hold: true, seed: 15, beard: '#1a1410' });
  });
  make('souvenir', (b) => {
    const r = rng(9);
    stall(b, r, { w: 2.4, goods: 'pots', colors: ['#f0ece0', '#c8b898', '#2a5a7a'], cloth: '#8a5a2a', vendor: { outfit: 'shirt', top: '#3a7a9a', bottom: '#2a2a34', head: 'cap', headColor: '#d8d0c0' } });
    for (let i = 0; i < 3; i++) turned(b, -0.8 + i * 0.8, 0.88, 0.3, [[0.14, 0], [0.11, 0.1], [0.14, 0.2], [0.05, 0.28], [0.005, 0.36]], 'marble#f4f1ea', { seg: 10 });
    person(b, { x: -0.3, z: 1.3, ry: Math.PI, outfit: 'shirt', top: '#d8d4cc', bottom: '#8a7a5a', head: 'cap', headColor: '#b84a3a', skin: '#d8ac8c', load: 'sack', seed: 16 });
    person(b, { x: 0.5, z: 1.25, ry: Math.PI + 0.2, outfit: 'shirt', top: '#c86a8a', bottom: '#3a3a4a', head: 'hair', bun: true, skin: '#e0b898', seed: 17 });
  });
  make('autostand', (b) => {
    for (const [x, ry] of [[-3.3, 0.25], [0, -0.1], [3.2, 0.15]]) b.at(x, 0, 0, ry, () => autoRickshaw(b, { riders: 0, driver: x === 0 }));
    person(b, { x: -1.7, z: 1.3, ry: 0.5, outfit: 'shirt', top: '#8a7a4a', bottom: '#3a3630', head: 'hair', seed: 18 });
    person(b, { x: 1.6, z: 1.5, ry: -0.8, outfit: 'kurta', top: '#d8d0c0', bottom: '#d8d0c0', head: 'turban', headColor: '#c8c0a8', tail: false, seed: 19 });
  });
  make('rickrow', (b) => { for (let i = 0; i < 3; i++) b.at(-2.8 + i * 2.6, 0, 0, 0.2 + i * 0.1, () => cycleRickshaw(b, { rider: i === 1, hood: ['#b0322a', '#1f5a8a', '#2a7a4a'][i] })); person(b, { x: 3.9, z: 0.8, ry: -1.2, pose: 'ground', outfit: 'dhoti', top: '#cfc6b0', bottom: '#e0dac8', head: 'turban', headColor: '#b8381e', tail: false, seed: 21 }); });
  make('tongastand', (b) => { b.at(-2.4, 0, 0, -0.15, () => tonga(b, { seed: 22 })); for (let i = 0; i < 2; i++) person(b, { x: 0.6 + i * 0.9, z: 0.6, ry: -1.3 - i, outfit: i ? 'shirt' : 'kurta', top: i ? '#4a5a7a' : '#e8e0d0', bottom: '#3a3630', head: i ? 'hair' : 'turban', headColor: '#d8b040', seed: 23 + i }); for (let i = 0; i < 60; i++) { const r = rng(i + 3); leaf(b, V(1.6 + r() * 0.8, 0.02, -1.6 + r()), V(r() - 0.5, r() * 0.4, r() - 0.5).multiplyScalar(0.3), 0.05, 'leaf#8aa040'); } });
  make('camelstand', (b) => { b.at(0, 0, 0, Math.PI / 2, () => camelCart(b, { seed: 31 })); person(b, { x: 2.0, z: 1.4, ry: -0.5, outfit: 'kurta', top: '#e0d8c4', bottom: '#d0c8b0', head: 'turban', headColor: '#c8341e', load: 'sack', seed: 32 }); });
  make('cows', (b) => {
    beast(b, 'cow', { x: -0.6, z: 0, ry: 1.2, pose: 'lie', coat: '#e4ded2', seed: 1 });
    beast(b, 'cow', { x: 2.0, z: -0.4, ry: -0.7, coat: '#c9bba6', seed: 2 });
    beast(b, 'cow', { x: -3.0, z: -0.9, ry: 2.3, coat: '#8a6a50', s: 0.62, seed: 3 });
    heap(b, rng(3), 1.6, 0, 0.9, '#7a9a34', 0.45, 40, 0.05);
  });
  make('monkeys', (b) => {
    b.box(-6, -1, -0.22, 6, 1.5, 0.22, 'brick#b87a5e').box(-6.1, 1.5, -0.3, 6.1, 1.64, 0.3, 'stone#c9b49a');
    for (const [x, ry, s] of [[-3.6, 0.4, 1], [-2.9, -0.8, 0.62], [0.4, 0.1, 1.05], [3.3, 2.6, 0.95], [4.6, -0.3, 0.8]]) monkey(b, { x, y: 1.64, ry, s: s * 1.15 });
    person(b, { x: 1.9, z: 1.1, ry: 3.6, outfit: 'shirt', top: '#8a3a5a', bottom: '#2a3040', head: 'hair', load: 'sack', seed: 26 });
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
    person(b, { x: -1.5, y: 0.45, z: 1.4, ry: 0.7, outfit: 'dhoti', top: '#e0d8c4', bottom: '#d8d0b8', head: 'turban', headColor: '#d84a1a', h: 1.64, seed: 45 });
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
      person(b, { x, z, ry, pose: 'bend', outfit: 'sari', top: c, bottom: c, head: 'odhni', headColor: c, border: '#e8c040', seed: 47 + x });
    }
    person(b, { x: 1.4, z: 0.9, ry: 1.9, outfit: 'sari', top: '#6a2a8a', bottom: '#c2242a', head: 'odhni', headColor: '#c2242a', load: 'basket', goods: ['#e8c81a', '#8aa028'], seed: 48 });
  });
  make('bullock', (b) => bullockCart(b));
  make('handpump', (b) => {
    const r = rng(50);
    b.box(-1.1, -0.5, -0.9, 1.1, 0.14, 0.9, 'concrete#a89a88');
    turned(b, 0, 0.14, 0, [[0.11, 0], [0.09, 0.9], [0.13, 0.95], [0.1, 1.1]], 'metal#3a5a4a', { seg: 9 });
    b.beam(V(0, 1.15, 0), V(0.75, 1.45, 0), 0.05, 'metal#3a5a4a').beam(V(0, 0.85, 0), V(-0.34, 0.8, 0), 0.07, 'metal#3a5a4a');
    person(b, { x: 0.95, z: 0, ry: -HALF_PI, outfit: 'sari', top: '#1a6a8a', bottom: '#d8342a', head: 'odhni', headColor: '#d8342a', hold: true, seed: 51 });
    pot(b, -0.45, 0.14, 0, 1.2, '#c8a050');
    person(b, { x: -1.9, z: 0.9, ry: -0.5, pose: 'walk', outfit: 'sari', top: '#c8781a', bottom: '#2a6a4a', head: 'odhni', headColor: '#c8781a', load: 'pot', pot: '#b8623a', seed: 52 });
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
      if (id === 'yamuna' && s % 36 === 18 && f.free(s, f.half + 19, 12)) f.put('ag_charbagh', s, f.half + 17, { face: 'road', y: f.roadY(s) - 0.35 });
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
    mehtab: (f) => { f.put('ag_gardeners', f.at, f.half + 17, { face: 'road', y: f.roadY(f.at) - 0.35 }); },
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
          { kind: 'cypress', every: 9, d: [5.3, 5.5], h: [6, 7.2], tint: '#d8f0a8', width: 1.2 },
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
          { kind: 'cypress', per100: 7, d: [19, 28], side: 'right', h: [5, 7] },
          { kind: 'broad', per100: 7, d: [44, 90], side: 'right', h: [7, 12], tint: '#9ab078' },
          { kind: 'broad', per100: 9, d: [9, 40], side: 'left', h: [6, 10], tint: '#b0c088' },
          { kind: 'ag_bouga', per100: 7, d: [7, 9.5], scale: [0.6, 1] },
          { kind: 'cypress', per100: 4, d: [8.5, 10], side: 'right', h: [5, 7], tint: '#d8f0a8', width: 1.15 },
          { kind: 'grass', per100: 60, d: [6.5, 13], h: [0.2, 0.4], tint: '#b8cc80' },
        ] },
      { at: 3350, id: 'yamuna', name: 'Bờ sông Yamuna nhìn sang Taj Mahal', pavement: 0, verge: 1.8,
        terrain: sides(river({ from: 8.5, width: 185, depth: 2.2, bank: 0.3, far: 2 }), flat({ drop: 0.35, rough: 0.1 })),
        ground: { verge: ['soil', [1.1, 0.95, 0.76]], land: ['meadow', [0.9, 1.08, 0.62]], shore: ['sand', [1.0, 0.92, 0.78]] },
        plants: [
          { kind: 'broad', per100: 14, d: [205, 225], side: 'left', h: [5, 9], tint: '#8a9a70', wet: true },
          { kind: 'broad', per100: 14, d: [330, 420], side: 'left', h: [8, 13], tint: '#8a9a70' },
          { kind: 'grass', per100: 45, d: [6.2, 9.5], side: 'left', h: [0.5, 1.2], tint: '#c8b878', wet: true },
          { kind: 'cypress', per100: 7, d: [7.4, 8.4], side: 'right', h: [3.5, 5] },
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
  for (let i = 0; i < 6; i++) if ((i + v) % 2 === 0) { const x = x0 + 0.7 + i * 1.25; b.quad(V(x, 1.2, zf + 0.32), V(x + 0.42, 1.2, zf + 0.34), V(x + 0.4, 3.1, zf + 0.3), V(x + 0.02, 3.1, zf + 0.3), `fabric${silks[(i + v * 2) % 6]}`, { double: true }); }
  if (v === 1) { person(b, { x: -2.6, z: zf + 0.55, ry: 0.5, outfit: 'kurta', top: '#f0e8da', bottom: '#f0e8da', head: 'turban', headColor: '#e83a6a', seed: 61 }); }
  if (v === 3) { person(b, { x: 2.3, y: 0.3, z: zf - 0.1, ry: -0.3, pose: 'ground', outfit: 'kurta', top: '#c8d0d8', bottom: '#e8e2d0', head: 'hair', seed: 62 }); }
}

// the Palace of Winds: a honeycomb of five storeys of little bay windows rising to a curved crown
function hawaMahal(b) {
  const wall = `plaster${PINK}`, pale = `plaster${PINK_L}`, dk = `plaster${PINK_D}`, white = `paint${CHUNA}`;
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
        b.quad(wq(-1, y + 1.25), wq(1, y + 1.25), wq(1, y + h - 1.55), wq(-1, y + h - 1.55), 'lattice#c58a72');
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
  const S = 'stone#e8ce9e', S2 = 'stone#d2ae7c', white = 'paint#f6ead2';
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
    puppet: s('कठपुतली', 'RAJASTHANI PUPPETS'),
    chai: s('चाय की थड़ी', 'MASALA CHAI'),
  };
}

async function jaipurInit(assets, kit) {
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
  await kit.breathe();
  make('tripolia', (b) => tripoliaGate(b, sg.gate, 4.6));
  make('isarlat', isarlat);
  make('albert', albertHall);
  await kit.breathe();
  make('autoT', flip((b) => autoRickshaw(b, { body: '#1f7a3a', hood: '#f2c21a' })));
  make('rickT', flip((b) => cycleRickshaw(b, { passenger: true, frame: '#8a2a2a', hood: '#1f6a8a' })));
  make('camelT', flip((b) => camelCart(b, { seed: 3 })));
  make('boat', (b) => countryBoat(b, { riders: 2 }));

  make('camels', (b) => {
    b.at(-2.6, 0, 0, Math.PI / 2, () => camelCart(b, { seed: 11 }));
    beast(b, 'camel', { x: 3.6, z: -0.6, ry: -0.9, pose: 'lie', seed: 12, cloth: '#c22a5a', cloth2: '#e8a81a' });
    person(b, { x: 2.6, z: 1.1, ry: -0.2, outfit: 'dhoti', top: '#f0ead8', bottom: '#f0ead8', head: 'turban', headColor: '#e8461e', beard: '#c8c4bc', seed: 13 });
  });
  make('turbans', (b) => {
    const tones = ['#e8461e', '#f0c020', '#d82a6a', '#1f8a6a'];
    b.box(-2.4, -0.3, -0.5, 2.4, 0.45, 0.5, 'stone#d8b898');
    for (let i = 0; i < 4; i++) person(b, { x: -1.7 + i * 1.15, y: -0.05, z: 0.1, ry: (i - 1.5) * -0.18, pose: 'sit', outfit: 'kurta', top: i % 2 ? '#f2ece0' : '#e8e0cc', bottom: '#eee8da', head: 'turban', headColor: tones[i], beard: i % 2 ? '#d0ccc4' : '#2a2018', seed: 70 + i });
  });
  make('women', (b) => {
    const looks = [['#d8246a', '#c2163a', '#e8c040'], ['#e88a12', '#e8461e', '#f0d060'], ['#14807a', '#1f5aa8', '#e8c040']];
    looks.forEach(([top, skirt, edge], i) => person(b, { x: -1.3 + i * 1.3, z: (i % 2) * 0.3, ry: (i - 1) * -0.25, pose: i === 1 ? 'walk' : 'stand', outfit: 'lehenga', top, bottom: skirt, head: 'odhni', headColor: top, border: edge, load: i === 2 ? 'pot' : undefined, pot: '#c8a050', seed: 80 + i }));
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
    person(b, { x: -0.6, z: 1.25, ry: Math.PI + 0.2, outfit: 'shirt', top: '#3a5a8a', bottom: '#2a2a30', head: 'hair', seed: 15 });
    person(b, { x: 0.5, z: 1.35, ry: Math.PI - 0.2, outfit: 'sari', top: '#c22a5a', bottom: '#c22a5a', head: 'odhni', headColor: '#c22a5a', border: '#e8c040', seed: 16 });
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
    person(b, { x: 2.8, z: 0.5, ry: -0.6, outfit: 'kurta', top: '#f2ead8', bottom: '#f2ead8', head: 'turban', headColor: '#d8246a', hold: true, seed: 18 });
    person(b, { x: -2.9, y: 0, z: 0.7, ry: 0.6, pose: 'ground', outfit: 'kurta', top: '#d0a85a', bottom: '#e8e0d0', head: 'turban', headColor: '#c2242a', beard: '#1a1410', seed: 19 });
  });
  make('bangles', (b) => {
    const r = rng(20);
    stall(b, r, { w: 2.6, goods: 'bangles', colors: ['#c22a3a', '#e8a81a', '#1f8a5a', '#2a5ab0', '#a82a8a'], cloth: '#8a2a5a', vendor: { outfit: 'kurta', top: '#d8d0c0', bottom: '#d8d0c0', head: 'hair', beard: '#1a1410' } });
    person(b, { x: -0.55, z: 1.25, ry: Math.PI + 0.25, outfit: 'lehenga', top: '#e88a12', bottom: '#1f5aa8', head: 'odhni', headColor: '#e88a12', border: '#e8c040', seed: 21 });
    person(b, { x: 0.45, z: 1.3, ry: Math.PI - 0.25, outfit: 'sari', top: '#14807a', bottom: '#14807a', head: 'hair', seed: 22 });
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
    person(b, { x: 2.5, z: 0.3, ry: -0.8, pose: 'ground', outfit: 'kurta', top: '#f0ead8', bottom: '#d8d0c0', head: 'topi', headColor: '#ddd', hold: true, seed: 24 });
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
    person(b, { x: -3, z: 0.8, ry: 2.8, outfit: 'lehenga', top: '#e8821a', bottom: '#c2242a', head: 'odhni', headColor: '#e8821a', border: '#f0d060', seed: 26 });
    person(b, { x: 2.4, z: 0.7, ry: 3.4, pose: 'bend', outfit: 'dhoti', top: '#d8d0c0', bottom: '#e8e0d0', head: 'turban', headColor: '#1f8a6a', tail: false, seed: 27 });
  });
  make('chai', (b) => {
    const r = rng(28);
    stall(b, r, { w: 2.2, goods: 'pots', colors: ['#b8623a'], cloth: '#7a3a12', vendor: { outfit: 'kurta', top: '#c8c0ac', bottom: '#c8c0ac', head: 'turban', headColor: '#f0c020', beard: '#2a2018' } });
    b.sign(sg.chai, 0, 2.9, 0.82, { width: 2.6 });
    for (let i = 0; i < 2; i++) person(b, { x: -0.6 + i * 1.2, z: 1.3, ry: Math.PI + (i - 0.5) * 0.6, outfit: 'shirt', top: i ? '#8a3a2a' : '#c8c8c0', bottom: '#2a3040', head: 'hair', hold: true, seed: 29 + i });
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
    person(b, { x: -3.4, z: 1.0, ry: 1.2, outfit: 'kurta', top: '#e8e0d0', bottom: '#e8e0d0', head: 'turban', headColor: '#d82a6a', hold: true, seed: 33 });
    person(b, { x: 3.6, z: 0.4, ry: -1.4, outfit: 'shirt', top: '#4a6a8a', bottom: '#2a2a34', head: 'hair', seed: 34, s: 0.72 });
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
    amber(f) { f.put('jp_amber', f.at, f.half + 112, { face: 'road', y: f.groundY(f.at, f.half + 100) - 4, scale: 1.15 }); },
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
    hawamahal(f) { f.put('jp_hawa', f.at, -(f.half + 13), { face: 'road', y: f.roadY(f.at) - 0.1 }); },
    isarlat(f) {
      f.put('jp_isarlat', f.at, f.half + 17, { face: 'road', y: f.roadY(f.at) - 0.2 });
      for (let i = 0; i < 4; i++) f.put(`jp_shop${i}`, f.at - 18 + i * 12, f.half + 30, { face: 'road', y: f.roadY(f.at) - 0.1 });
    },
    fountain(f) { f.put('jp_fountain', f.at, f.half + 8, { y: f.roadY(f.at) - 0.1 }); f.put('jp_turbans', f.at + 8, f.half + 4.5, { face: 'road', y: f.roadY(f.at + 8) - 0.05 }); },
    alberthall(f) {
      f.put('jp_albert', f.at, f.half + 30, { face: 'road', y: f.roadY(f.at) - 0.1 });
      f.build((b) => { for (const x of [-20, 20]) b.box(x - 13, -0.6, -9, x + 13, 0.05, 9, 'leaf#5f8a36'); b.box(-6, -0.6, -12, 6, 0.08, 12, 'stone#d8b8a0'); }, f.at, f.half + 14, { face: 'road', y: f.roadY(f.at) - 0.06 });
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
    turbans: 'Đàn ông Rajasthan quấn khăn safa nhiều màu',
    women: 'Phụ nữ Rajasthan mặc lehenga và trùm odhni, đội bình nước',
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
      { at: 760, span: 8, kind: 'women', name: 'Phụ nữ đội nước về làng', clear: [-10, -4] },
      { at: 980, span: 12, kind: 'monkeys', name: 'Khỉ trên tường đá', clear: [-10, -4] },
      { at: 1180, span: 8, kind: 'turbans', name: 'Các cụ quấn khăn safa', clear: [4, 10] },
      { at: 1390, span: 8, kind: 'camels', name: 'Lạc đà nghỉ chân', clear: [4, 14] },
      { at: 1580, span: 8, kind: 'chai', name: 'Quán chai ven hồ', clear: [4, 10] },
      { at: 1790, span: 12, kind: 'bandhani', name: 'Phơi vải bandhani', clear: [-12, -4] },
      { at: 2100, span: 40, kind: 'jalmahal', name: 'Jal Mahal giữa hồ Man Sagar', lead: 1100, trail: 300 },
      { at: 2330, span: 8, kind: 'women', name: 'Dạo bờ hồ', clear: [-10, -4] },
      { at: 2520, span: 10, kind: 'puppets', name: 'Sạp rối kathputli', clear: [4, 12] },
      { at: 2720, span: 8, kind: 'cows', name: 'Bò thiêng nghỉ trưa', clear: [-10, -4] },
      { at: 2940, kind: 'citygate', name: 'Cổng vào Phố Hồng', clear: [[-16, -4], [4, 16]] },
      { at: 3120, span: 60, kind: 'kites', name: 'Trời đầy diều' },
      { at: 3270, span: 8, kind: 'bangles', name: 'Hàng vòng tay lắc', clear: [-9, -4] },
      { at: 3440, span: 8, kind: 'kachori', name: 'Hàng kachori nóng', clear: [-9, -4] },
      { at: 3610, span: 10, kind: 'bluepottery', name: 'Gốm xanh Jaipur', clear: [4, 9] },
      { at: 3900, span: 30, kind: 'hawamahal', name: 'Hawa Mahal, Cung điện Gió', lead: 900, trail: 200, clear: [-40, -7] },
      { at: 4080, span: 8, kind: 'chai', name: 'Chai nhìn sang Hawa Mahal', clear: [4, 9] },
      { at: 4240, span: 10, kind: 'puppets', name: 'Rối dây phố cổ', clear: [4, 9] },
      { at: 4400, span: 60, kind: 'kites', name: 'Diều trên mái phố' },
      { at: 4540, span: 8, kind: 'bangles', name: 'Tiệm vòng lắc', clear: [-9, -4] },
      { at: 4760, span: 14, kind: 'fountain', name: 'Đài phun Badi Chaupar', clear: [4, 18] },
      { at: 5000, span: 24, kind: 'isarlat', name: 'Tháp Isarlat', lead: 900, clear: [4, 44] },
      { at: 5200, span: 8, kind: 'camels', name: 'Xe lạc đà qua quảng trường', clear: [4, 14] },
      { at: 5380, span: 8, kind: 'kachori', name: 'Sạp ăn vặt', clear: [-12, -4] },
      { at: 5640, span: 10, kind: 'pigeons', name: 'Đàn bồ câu', clear: [4, 14] },
      { at: 5900, span: 40, kind: 'alberthall', name: 'Bảo tàng Albert Hall', lead: 800, trail: 260, clear: [4, 52] },
      { at: 6070, span: 8, kind: 'women', name: 'Dạo vườn Ram Niwas', clear: [-10, -4] },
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
  // brass-studded stern tip
  b.beam(V(X(0), SNAKE_Y(0), 0), V(X(0) + 0.35, SNAKE_Y(0) + 0.45, 0), 0.22, 'metal#d8b048');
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
    const tone = r() < 0.72 ? pick(r, ['#6a4a30', '#7d5a3a', '#5a4030']) : '#ddd6c4';
    b.at(x, 0, z, h, () => {
      ball(b, 0, 0.09, 0, 0.19, 0.11, 0.12, `paint${tone}`, { seg: 6, rings: 4 });
      ball(b, 0.19, 0.25, 0, 0.065, 0.065, 0.06, `paint${tone}`, { seg: 6, rings: 3 });
      b.beam(V(0.13, 0.13, 0), V(0.19, 0.23, 0), 0.055, `paint${tone}`);
      b.tri(V(0.24, 0.26, 0.035), V(0.34, 0.23, 0), V(0.24, 0.26, -0.035), 'paint#e8a018');
      b.tri(V(-0.16, 0.12, 0.06), V(-0.28, 0.2, 0), V(-0.16, 0.12, -0.06), `paint${tone}`);
    });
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
  if (v < 3) person(b, { x: -W / 4 - 0.5, y: 0.5, z: D / 2 + 0.8, pose: v === 1 ? 'stand' : 'sit', outfit: v === 2 ? 'sari' : 'dhoti', top: v === 2 ? '#f0e6cc' : '#8ab0c8', bottom: '#ece4cc', head: 'hair', border: '#c8a038', seed: 4 + v });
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
  const g = 'fabric#57524f', d = 'fabric#46413f';
  tube(b, [V(0, 2.0, -1.55), V(0, 2.05, -0.9), V(0, 1.95, 0), V(0, 2.15, 0.75), V(0, 2.1, 1.15)], [0.55, 0.98, 1.0, 0.92, 0.55], g, { seg: 12 });
  for (const [sx, sz] of [[-0.55, 0.85], [0.55, 0.85], [-0.55, -0.95], [0.55, -0.95]]) {
    tube(b, [V(sx, 1.7, sz), V(sx, 0.9, sz + 0.03), V(sx, 0.12, sz + (sz > 0 ? 0.05 : -0.02))], [0.34, 0.25, 0.25], g, { seg: 9, cap: false });
    for (let i = -1; i <= 1; i++) ball(b, sx + i * 0.13, 0.08, sz + 0.24, 0.06, 0.07, 0.04, 'paint#d8ceb8', { seg: 5, rings: 3 });
  }
  ball(b, 0, 2.62, 1.55, 0.52, 0.62, 0.5, g, { seg: 12, rings: 8 });
  for (const s of [-1, 1]) ball(b, s * 0.2, 3.05, 1.55, 0.27, 0.27, 0.3, g, { seg: 8, rings: 5 });
  tube(b, [V(0, 2.5, 1.9), V(0, 1.9, 2.18), V(0, 1.2, 2.2), V(0.05, 0.65, 2.12), V(0.12, 0.45, 2.34)], [0.3, 0.2, 0.14, 0.1, 0.075], g, { seg: 9 });
  for (const s of [-1, 1]) {
    tube(b, [V(s * 0.24, 2.12, 1.9), V(s * 0.32, 1.65, 2.35), V(s * 0.34, 1.5, 2.75)], [0.085, 0.06, 0.012], 'paint#eee4cc', { seg: 7 });
    grid(b, 6, 6, (i, j) => {
      const u = i / 6, v = j / 6, x = s * (0.45 + 0.68 * u * Math.sin(Math.PI * (0.18 + v * 0.72)));
      return V(x, 1.9 + v * 1.25, 1.42 - 0.3 * u - 0.08 * Math.sin(v * Math.PI));
    }, d, { flip: s > 0 });
    grid(b, 6, 6, (i, j) => {
      const u = i / 6, v = j / 6, x = s * (0.45 + 0.68 * u * Math.sin(Math.PI * (0.18 + v * 0.72)));
      return V(x, 1.9 + v * 1.25, 1.45 - 0.3 * u - 0.08 * Math.sin(v * Math.PI));
    }, g, { flip: s < 0 });
    ball(b, s * 0.4, 2.62, 1.93, 0.035, 0.03, 0.02, 'paint#140f0c', { seg: 5, rings: 3 });
  }
  // nettipattam: the gilded headdress tapering down the trunk
  grid(b, 6, 12, (i, j) => {
    const v = j / 12, u = i / 6 * 2 - 1, w = 0.4 * Math.pow(v, 0.8) + 0.04;
    const y = lerp(1.35, 3.22, v), z = v > 0.62 ? 2.1 - (v - 0.62) * 0.9 : 2.34 - 0.24 * (v / 0.62);
    return V(u * w, y, z - u * u * 0.12 * v);
  }, 'metal', { color: (i, j) => col(i === 0 || i === 6 ? '#a8242a' : (i + j) % 3 === 0 ? '#f4e0a0' : '#d8a830') });
  for (let j = 2; j < 11; j++) for (const s of [-1, 0, 1]) { const v = j / 12, y = lerp(1.35, 3.22, v), z = v > 0.62 ? 2.12 - (v - 0.62) * 0.9 : 2.36 - 0.24 * (v / 0.62); ball(b, s * 0.17 * v, y, z, 0.035, 0.035, 0.02, 'metal#fff0b0', { seg: 5, rings: 3 }); }
  // caparison over the back, bells, riders, the silk parasol
  grid(b, 10, 6, (i, j) => {
    const a = lerp(-2.0, 2.0, i / 10), z = lerp(-0.9, 0.7, j / 6);
    return V(Math.sin(a) * 1.05, 2.0 + Math.cos(a) * 1.05, z);
  }, 'fabric', { color: (i, j) => col(i === 0 || i === 10 || j === 0 || j === 6 ? '#e8c040' : (i + j) % 4 === 0 ? '#e8c040' : '#8a1a24') });
  person(b, { x: 0, y: 2.6, z: 0.6, pose: 'sit', outfit: 'dhoti', top: '#e8e2d2', bottom: '#ece4cc', head: 'turban', headColor: '#c22a2a', tail: false, seed: 9 });
  person(b, { x: 0, y: 2.62, z: -0.45, pose: 'sit', outfit: 'dhoti', top: '#a8703c', bottom: '#ece4cc', head: 'hair', hold: true, seed: 10 });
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
  folk(b, [{ x: -2.3, z: 2.6, ry: 2.7, outfit: 'sari', top: '#ece4cc', bottom: '#ece4cc', head: 'hair', bun: true, border: '#c8a038', seed: 21 },
    { x: 2.2, z: 3.1, ry: 3.5, outfit: 'dhoti', top: '#b98560', bottom: '#ece4cc', head: 'hair', seed: 22 }]);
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
  person(b, { x: 0.1, y: 0.1, z: -1.1, outfit: 'dhoti', top: '#8ab0a0', bottom: '#ece4cc', head: 'hair', hold: true, seed: 31, beard: '#d8d4cc' });
  b.box(-2.6, 0.45, 0.9, -0.5, 0.53, 1.3, 'wood#7a5232', { bottom: true }).box(0.6, 0.45, 0.9, 2.6, 0.53, 1.3, 'wood#7a5232', { bottom: true });
  for (const x of [-2.5, -0.6, 0.7, 2.5]) b.box(x - 0.05, 0, 0.95, x + 0.05, 0.45, 1.25, 'wood#5a3a22');
  folk(b, [{ x: -2.0, z: 1.1, pose: 'sit', outfit: 'dhoti', top: '#e8e2d2', bottom: '#d8d0bc', head: 'hair', seed: 32 },
    { x: -1.0, z: 1.1, pose: 'sit', outfit: 'dhoti', top: '#4a6a9a', bottom: '#ece4cc', head: 'hair', beard: '#1a1410', seed: 33 },
    { x: 1.6, z: 1.1, pose: 'sit', outfit: 'shirt', top: '#a84a3a', bottom: '#33302c', head: 'hair', hold: true, seed: 34 }]);
}

// a roadside counter with an awning, board and goods
function counter(b, r, { sign, cloth = '#2a6a5a', w = 2.8, vendor = {}, goods }) {
  b.box(-w / 2, 0, -0.5, w / 2, 0.85, 0.35, 'wood#7a5232');
  b.box(-w / 2 - 0.05, 0.85, -0.55, w / 2 + 0.05, 0.92, 0.4, 'wood#a8804c');
  for (const x of [-w / 2 - 0.1, w / 2 + 0.1]) b.beam(V(x, 0, -0.9), V(x, 2.55, -0.9), 0.07, 'wood#5a3c24');
  awning(b, -w / 2 - 0.3, w / 2 + 0.3, 2.6, -0.95, 1.8, `fabric${cloth}`, { drop: 0.34 });
  if (sign) b.sign(sign, 0, 2.95, -0.85, { width: w });
  person(b, { x: 0.2, z: -0.95, outfit: 'dhoti', top: '#c8b8a0', bottom: '#ece4cc', head: 'hair', hold: true, ...vendor });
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
  const { parts, make, small, lod } = partsFor(kit, 'kl');
  const sg = keralaSigns(kit);
  lod('banana', (b) => { banana(b, rng(3)); b.at(0.9, 0, 0.6, 1.3, () => banana(b, rng(4))); }, (b) => banana(b, rng(3)));
  small('rice', (b) => flowerTuft(b, rng(2), { stem: 'leaf#7ea82c', heads: ['leaf#a8c43c', 'leaf#c8c84a', 'leaf#90b434'], h: 0.55, n: 13, size: 0.07 }));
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
    for (let i = 0; i < 9; i++) person(b, { x: -3.2 + i * 0.75, y: 0.45, z: (i % 2 ? 0.55 : -0.55), ry: i % 2 ? 0 : Math.PI, pose: i % 3 ? 'sit' : 'stand', h: i < 6 ? 1.3 : 1.66, outfit: i < 6 ? 'shirt' : 'sari', top: i < 6 ? '#e8ecf4' : pick(r, ['#1f8a6a', '#c8246a']), bottom: i < 6 ? '#1c3a6a' : '#e8c040', head: 'hair', bun: i % 2 === 0, seed: 40 + i });
  });
  await kit.breathe();
  make('snakeA', (b) => snakeBoat(b, { shirt: '#f0b818', cloth: '#c22a2a', seed: 5 }));
  make('snakeB', (b) => snakeBoat(b, { shirt: '#2a8ad0', cloth: '#f2eee2', seed: 8 }));
  make('paddles', snakePaddles);
  await kit.breathe();
  make('netframe', netFrame);
  make('netarm', netArm);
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
    person(b, { x: 1.9, z: 0.5, ry: -1.3, pose: 'bend', outfit: 'sari', top: '#1f6a8a', bottom: '#c8501c', head: 'hair', bun: true, seed: 35 });
  } }));
  make('coconuts', (b) => counter(b, rng(4), { sign: sg.water, cloth: '#2a6a3a', w: 2.6, vendor: { top: '#6a8ab0' }, goods: (b, r) => {
    for (let k = 0; k < 3; k++) for (let i = 0; i < 6 - k * 2; i++) ball(b, -1.0 + i * 0.3 + k * 0.3, 0.14 + k * 0.24, 0.72, 0.14, 0.17, 0.14, `paint${r() < 0.5 ? '#6a9a2a' : '#8aa82e'}`, { seg: 8, rings: 5 });
    for (let i = 0; i < 4; i++) ball(b, -0.9 + i * 0.3, 1.08, 0, 0.13, 0.16, 0.13, 'paint#86a830', { seg: 8, rings: 5 });
    folk(b, [{ x: 0.9, z: 1.1, ry: Math.PI + 0.4, outfit: 'shirt', top: '#e8e0d0', bottom: '#5a5a62', head: 'hair', skin: SKIN.west[0], hold: true, seed: 36 }]);
  } }));
  make('lottery', (b) => counter(b, rng(5), { sign: sg.lotto, cloth: '#a8241c', w: 2.2, vendor: { top: '#d8d0c0', head: 'cap', headColor: '#2a4a8a' }, goods: (b, r) => {
    for (let i = 0; i < 36; i++) { const x = -0.95 + (i % 9) * 0.22, z = -0.4 + Math.floor(i / 9) * 0.19; b.quad(V(x, 0.93, z + 0.15), V(x + 0.19, 0.93, z + 0.15), V(x + 0.19, 0.935, z), V(x, 0.935, z), `paint${pick(r, ['#f0d0d8', '#f8e8a0', '#c8e4f0', '#d8f0c8'])}`); }
    folk(b, [{ x: -0.4, z: 1.0, ry: Math.PI - 0.2, outfit: 'dhoti', top: '#8a5a4a', bottom: '#1f4a7a', head: 'hair', seed: 37 }]);
  } }));
  make('fish', (b) => {
    const r = rng(6);
    for (const x of [-2.2, 1.4]) {
      b.box(x - 1.1, 0, -0.5, x + 1.1, 0.6, 0.5, 'wood#5a6a72');
      b.box(x - 1.05, 0.6, -0.46, x + 1.05, 0.68, 0.46, 'glass#d8ecf4');
      for (let i = 0; i < 16; i++) { const px = x - 0.9 + (i % 8) * 0.26, pz = -0.22 + Math.floor(i / 8) * 0.42 + r() * 0.06; ball(b, px, 0.73, pz, 0.075, 0.05, 0.2, `metal${pick(r, ['#c8d0d4', '#a8b4bc', '#d8a090', '#8a98a8'])}`, { seg: 7, rings: 4 }); b.tri(V(px - 0.07, 0.72, pz - 0.27), V(px + 0.07, 0.72, pz - 0.27), V(px, 0.73, pz - 0.16), 'metal#8a949a'); }
      person(b, { x, z: -1.0, outfit: 'dhoti', top: x < 0 ? '#5a7a9a' : '#a84a3a', bottom: '#d8d0bc', head: x < 0 ? 'turban' : 'hair', headColor: '#e8e0d0', tail: false, hold: true, seed: 50 + x });
    }
    b.beam(V(-3.4, 0, -0.8), V(-3.4, 2.4, -0.8), 0.07, 'wood#8a6a40').beam(V(2.6, 0, -0.8), V(2.6, 2.4, -0.8), 0.07, 'wood#8a6a40');
    awning(b, -3.6, 2.8, 2.45, -0.9, 1.6, 'fabric#2a5a8a', { poles: false, drop: 0.3 });
    folk(b, [{ x: -0.6, z: 1.2, ry: Math.PI + 0.3, outfit: 'sari', top: '#1f8a6a', bottom: '#1f8a6a', head: 'odhni', headColor: '#1f8a6a', seed: 53 }, { x: 3.2, z: 0.7, ry: -1.4, outfit: 'shirt', top: '#e8e4da', bottom: '#2a3040', head: 'hair', load: 'sack', seed: 54 }]);
  });
  make('coir', (b) => {
    const r = rng(7);
    b.sign(sg.coir, 0, 2.7, -1.6, { width: 2.2 });
    for (const x of [-1.2, 1.2]) b.beam(V(x, 0, -1.6), V(x, 2.4, -1.6), 0.08, 'wood#8a6a40');
    for (const [x, c] of [[-2.6, '#8a2a5a'], [0.2, '#1f6a7a'], [2.6, '#c8761c']]) {
      wheel(b, x, 0.85, -0.6, 0.55, { tyre: 'wood#6a4428', rim: 'wood#8a6a44', spokes: 6, w: 0.08 });
      b.beam(V(x, 0, -0.9), V(x, 0.85, -0.6), 0.09, 'wood#6a4428').beam(V(x, 0, -0.3), V(x, 0.85, -0.6), 0.09, 'wood#6a4428');
      person(b, { x: x + 0.15, z: 1.0, ry: Math.PI, outfit: 'sari', top: c, bottom: c, head: 'hair', bun: true, hold: true, border: '#e8c040', seed: 55 + x });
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
    for (let i = 0; i < 5; i++) person(b, { x: -2 + i * 0.95, y: 0.36, z: (r() - 0.5) * 0.9, ry: r() - 0.5, h: i % 2 ? 1.28 : 1.64, outfit: i % 2 ? 'shirt' : 'sari', top: i % 2 ? '#e8ecf4' : pick(r, ['#8a2a5a', '#1f6a5a']), bottom: i % 2 ? '#1c3a6a' : '#d8a018', head: 'hair', bun: i === 2, load: i === 1 ? 'sack' : undefined, seed: 60 + i });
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
    folk(b, [{ x: -4, y: 2.55, z: 0.2, ry: HALF_PI, pose: 'walk', outfit: 'sari', top: '#c8246a', bottom: '#c8246a', head: 'hair', bun: true, seed: 63 }, { x: 2, y: 3.0, z: -0.3, ry: -HALF_PI, pose: 'walk', outfit: 'dhoti', top: '#5a7a9a', bottom: '#ece4cc', head: 'hair', load: 'sack', seed: 64 }]);
  });
  make('kadavu', (b) => {
    // stone steps into the water where clothes and pots are washed
    for (let i = 0; i < 6; i++) b.box(-3.5, -2.2, -0.2 + i * 0.45, 3.5, 0.5 - i * 0.2, 0.25 + i * 0.45, 'stone#9a7a62');
    folk(b, [{ x: -1.6, y: -0.3, z: 1.6, ry: 0.4, pose: 'bend', outfit: 'sari', top: '#2a5a9a', bottom: '#d8781a', head: 'hair', bun: true, seed: 65 },
      { x: 0.4, y: 0.1, z: 0.9, ry: -0.2, pose: 'ground', outfit: 'sari', top: '#8a1a3a', bottom: '#1f7a5a', head: 'hair', bun: true, seed: 66 },
      { x: 2.3, y: 0.5, z: 0.1, ry: -0.6, outfit: 'sari', top: '#c8a018', bottom: '#c8246a', head: 'hair', load: 'pot', pot: '#c8a050', seed: 67 }]);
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
    folk(b, [{ x: -1.3, z: 0.8, ry: 0.9, outfit: 'dhoti', top: '#e0d8c4', bottom: '#d8d0bc', head: 'hair', seed: 71 }]);
  });
  make('pookalam', (b) => {
    pookalam(b, 2.0);
    folk(b, [{ x: -2.4, z: 0.8, ry: 1.9, pose: 'bend', outfit: 'sari', top: '#ece4cc', bottom: '#ece4cc', head: 'hair', bun: true, border: '#c8a038', seed: 72 },
      { x: 2.3, z: 1.1, ry: -2, pose: 'ground', outfit: 'lehenga', top: '#1f7a4a', bottom: '#ece4cc', head: 'hair', bun: true, h: 1.3, border: '#c8a038', seed: 73 },
      { x: 0.6, z: -2.9, ry: -0.2, outfit: 'dhoti', top: '#a8382a', bottom: '#ece4cc', head: 'hair', seed: 74 }]);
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
    for (let i = 0; i < 9; i++) person(b, { x: -3.2 + i * 0.8, y: -0.05, z: 3.4 + (i % 2) * 0.7, ry: Math.PI, pose: 'ground', outfit: i % 2 ? 'sari' : 'shirt', top: ['#ece4cc', '#1f6a8a', '#8a2a4a', '#d8d0c0', '#3a7a4a'][i % 5], bottom: '#ece4cc', head: 'hair', bun: i % 2 === 1, seed: 81 + i });
  });
  make('harvest', (b) => {
    for (const [x, z, ry, c] of [[0, 0, 0.3, '#d82a5a'], [3.0, -1.2, -0.6, '#1a6a8a'], [-3.2, -0.6, 1.0, '#e8761a'], [1.0, -3.0, 2.2, '#3a7a3a']]) person(b, { x, z, ry, pose: 'bend', outfit: 'sari', top: c, bottom: c, head: 'turban', headColor: '#e8e0d0', tail: false, seed: 90 + x });
    for (let i = 0; i < 14; i++) { const x = -4 + i * 0.62, z = 1.4 + (i % 2) * 0.5; for (let k = 0; k < 14; k++) b.blade(V(x, 0.1, z), V(x + 0.03, 0.1, z), V(x + Math.cos(k) * 0.14, 0.5 + (k % 3) * 0.05, z + 0.4 + Math.sin(k) * 0.14), 'thatch#d8b848'); }
    person(b, { x: 4.6, z: 0.4, ry: -1.5, pose: 'walk', outfit: 'dhoti', top: '#8a5a40', bottom: '#e8e0cc', head: 'turban', headColor: '#d8d0b8', load: 'basket', goods: ['#d8b848', '#c8a838'], seed: 95 });
  });
  make('pumphouse', (b) => {
    b.box(-2, -1.5, -1.6, 2, 2.4, 1.6, 'brick#a8583c');
    b.gable(0, 2.4, 0, 4.2, 3.4, 1.0, 'tile#8c3a28', { over: 0.4, wall: 'brick#a8583c' });
    b.opening(-0.6, 0.2, 0.5, 2.0, 1.61, 'door#3a5a52', { wall: 'brick#a8583c', sill: false });
    tube(b, [V(2.0, 0.8, 0), V(3.0, 0.9, 0), V(3.7, 0.2, 0), V(3.9, -1.0, 0)], [0.3, 0.3, 0.3, 0.3], 'metal#6a4a3a', { seg: 9 });
    b.cyl(-1.4, 2.4, -0.9, 0.18, 0.15, 2.2, 'metal#4a4a4c', { seg: 8 });
    folk(b, [{ x: -2.8, z: 1.4, ry: 0.8, outfit: 'dhoti', top: '#7a5a40', bottom: '#8aa0b0', head: 'turban', headColor: '#d8d0b8', tail: false, seed: 96 }]);
  });
  make('crowd', (b) => {
    // onlookers along the bank, many under the big black umbrellas of the monsoon
    const r = rng(14);
    for (let i = 0; i < 30; i++) {
      const x = -12 + i * 0.82 + r() * 0.3, z = (i % 3) * 0.75 + r() * 0.3, fem = r() < 0.4, h = 1.55 + r() * 0.2;
      person(b, { x, z, ry: (r() - 0.5) * 0.5, outfit: fem ? 'sari' : r() < 0.55 ? 'dhoti' : 'shirt', top: pick(r, ['#ece4cc', '#a8382a', '#1f6a8a', '#e8b818', '#3a7a4a', '#c8246a', '#e8e8e8']), bottom: pick(r, ['#ece4cc', '#1f4a7a', '#4a4a52', '#8a2a5a']), head: 'hair', bun: fem, h, hold: r() < 0.3, seed: 100 + i });
      if (r() < 0.3) { b.beam(V(x + 0.2, 1.0, z), V(x + 0.1, h + 0.45, z), 0.022, 'metal#555555'); turned(b, x + 0.1, h + 0.28, z, [[0.62, 0], [0.42, 0.17], [0.02, 0.27]], `fabric${r() < 0.75 ? '#1c1c22' : '#2a5a9a'}`, { seg: 10 }); }
    }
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
        const d = f.half + 9 + f.rnd() * 3;
        if (f.free(s, d, 6)) { f.put(`kl_house${(f.rnd() * 4) | 0}`, s, d, { face: 'road', y: f.roadY(s) - 0.25 }); f.reserve(s - 6, s + 6, d - 7, d + 7); }
      }
      if (id === 'grove' && s % 26 === 13) for (const side of [-1, 1]) {
        const d = side * (f.half + 10 + f.rnd() * 6);
        if (f.free(s, d, 6)) { f.put(`kl_house${(f.rnd() * 4) | 0}`, s, d, { face: 'road', y: f.roadY(s) - 0.3 }); f.reserve(s - 6, s + 6, d - 7, d + 7); }
      }
      // across the canal, houses facing the water among the palms
      if (id === 'canal' && s % 34 === 7 && f.rnd() < 0.8) { const d = -(f.half + 36 + f.rnd() * 5); f.put(`kl_house${(f.rnd() * 4) | 0}`, s, d, { face: 'road', y: f.groundY(s, d) - 0.1 }); f.reserve(s - 6, s + 6, d - 6, d + 7); }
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
      return floaters(f, parts, [[f.params.alt ? 'kl_boatB' : 'kl_boatA', 0, -(f.half + (f.params.d || 17)), v > 0 ? HALF_PI : -HALF_PI, v]]);
    },
    houseboats(f) { return floaters(f, parts, [['kl_boatA', 0, -(f.half + 14), HALF_PI, 1.6], ['kl_boatB', 40, -(f.half + 24), -HALF_PI, -1.4], ['kl_boatA', 90, -(f.half + 52), HALF_PI, 1]]); },
    canoes(f) { return floaters(f, parts, [['kl_canoe1', 0, -(f.half + 9.5), HALF_PI, 1.1], ['kl_canoe2', 26, -(f.half + 13), -HALF_PI, -0.9]]); },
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
        f.add(g, f.at + ds, -(f.half + off), { y: f.level - 0.02 });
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
    crowd: 'Dân hai bờ che ô đen đứng xem đua thuyền',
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
      { at: 4330, span: 24, kind: 'crowd', name: 'Khán giả hai bờ', clear: [[-8, -3.4]] },
      { at: 4480, span: 80, kind: 'snakerace', name: 'Đua thuyền rắn vallam kali', lead: 500, trail: 420, clear: [[-9, -3.4]] },
      { at: 4650, span: 24, kind: 'crowd', name: 'Cổ vũ đội chèo', clear: [[-8, -3.4]] },
      { at: 4830, span: 24, kind: 'crowd', name: 'Ô dù bên hồ', clear: [[-8, -3.4]] },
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
  folk(b, [{ x: -1.4, y: 1.75, z: 3.0, ry: 2.9, outfit: 'sari', top: '#c2242a', bottom: '#c2242a', head: 'odhni', headColor: '#c2242a', seed: 3 }, { x: 1.5, y: 1.75, z: 3.1, ry: 3.4, outfit: 'shirt', top: '#e8e2d2', bottom: '#2a2a34', head: 'topi', seed: 4 }]);
  flagLine(b, V(-12.8, 2.6, 0), V(-2.4, 5.4, 0), { n: 34, sag: 0.9, colors: FLAGS, size: 0.36 });
  flagLine(b, V(12.8, 2.6, 0), V(2.4, 5.4, 0), { n: 34, sag: 0.9, colors: FLAGS, size: 0.36 });
}

// Gurung hill house: ochre and lime stone walls, carved wooden upper gallery, slate roof
function gurungHouse(b, v, r) {
  const W = [8.6, 7.4, 9.4][v], D = 5.6, upper = ['plaster#f0e8d8', 'plaster#f4efe4', 'stone#a8988a'][v];
  const lower = ['plaster#b4562c', 'plaster#a84c28', 'stone#8a7c6e'][v], wood = ['wood#2a4a8a', 'wood#5a3018', 'wood#1f5a5a'][v];
  b.box(-W / 2 - 0.3, -1.4, -D / 2 - 0.3, W / 2 + 0.3, 0.35, D / 2 + 1.5, 'stone#7c746a');
  b.box(-W / 2, 0.35, -D / 2, W / 2, 1.5, D / 2, lower, { top: false });
  b.box(-W / 2, 1.5, -D / 2, W / 2, 5.0, D / 2, upper, { top: false });
  b.opening(-0.55, 0.37, 0.55, 2.35, D / 2 + 0.01, 'door#4a2814', { wall: lower, frame: wood, depth: 0.14, sill: false });
  for (const x of [-W / 2 + 0.7, W / 2 - 1.7]) b.opening(x, 1.2, x + 1.0, 2.25, D / 2 + 0.01, 'window', { wall: upper, frame: wood, depth: 0.12 });
  for (let x = -W / 2 + 0.5; x < W / 2 - 1; x += 1.55) b.opening(x, 3.35, x + 0.95, 4.5, D / 2 + 0.01, `shutters${['#2a5a9a', '#6a3a1c', '#1f6a5a'][v]}`, { wall: upper, frame: wood, depth: 0.1 });
  // timber gallery
  b.box(-W / 2, 2.78, D / 2, W / 2, 2.92, D / 2 + 0.85, wood, { bottom: true });
  b.railing(V(-W / 2, 2.92, D / 2 + 0.8), V(W / 2, 2.92, D / 2 + 0.8), 0.8, wood, { gap: 0.2 });
  for (let x = -W / 2 + 0.1; x <= W / 2; x += (W - 0.2) / 4) { b.beam(V(x, 0.35, D / 2 + 0.8), V(x, 4.95, D / 2 + 0.8), 0.13, wood); }
  b.gable(0, 5.0, 0.25, W + 0.3, D + 1.5, 1.9, 'stone#5c5e66', { over: 0.55, wall: upper });
  for (let i = 0; i < 16; i++) ball(b, (r() - 0.5) * W, 5.55 + r() * 0.3, D / 2 + 0.1 - r() * 1.2, 0.16, 0.07, 0.14, 'stone#6a6a70', { seg: 5, rings: 3 });
  // maize cobs drying under the gallery and marigold garlands for Tihar
  for (let i = 0; i < 26; i++) ball(b, -W / 2 + 0.3 + i * 0.11, 2.55 - (i % 3) * 0.14, D / 2 + 0.3, 0.05, 0.13, 0.05, `paint${i % 4 ? '#e8b020' : '#c8761c'}`, { seg: 5, rings: 3 });
  for (let i = 0; i <= 20; i++) ball(b, -1.0 + i * 0.1, 2.62 - Math.sin((i / 20) * Math.PI) * 0.22, D / 2 + 0.1, 0.06, 0.06, 0.06, `leaf${i % 5 ? '#f08a0a' : '#f8d018'}`, { seg: 5, rings: 3 });
  if (v !== 2) person(b, { x: W / 4, y: 0.35, z: D / 2 + 0.55, pose: 'sit', outfit: v ? 'sari' : 'kurta', top: v ? '#a82a3a' : '#6a7a8a', bottom: v ? '#3a2a4a' : '#3a3630', head: v ? 'scarf' : 'topi', headColor: '#2a6a4a', skin: SKIN.nepal[v], seed: 6 + v });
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
  if (v % 2 === 0) for (let i = 0; i < 6; i++) ball(b, -3.2 + i * 0.52, 0.62, 2.95, 0.22, 0.38, 0.16, `fabric${pick(r, ['#c82a2a', '#1f5a8a', '#2a7a4a', '#e8a018', '#3a3a44'])}`, { seg: 8, rings: 5 });
  else { for (let i = 0; i < 9; i++) b.quad(V(-3.4 + i * 0.36, 1.1, 2.9), V(-3.1 + i * 0.36, 1.1, 2.9), V(-3.1 + i * 0.36, 2.5, 2.72), V(-3.4 + i * 0.36, 2.5, 2.72), `fabric${pick(r, ['#d8c8a8', '#8a2a4a', '#1f6a6a', '#c8761c', '#4a4a7a'])}`, { double: true }); }
  if (v < 2) person(b, { x: 1.9, y: 0.2, z: 3.0, ry: -0.3, outfit: 'shirt', top: '#5a6a3a', bottom: '#33302c', head: 'topi', skin: SKIN.nepal[1], seed: 9 + v });
}

// chautari: the stone resting platform built round a pipal for walkers and their loads
function chautari(b) {
  b.box(-3.2, -1, -2.2, 3.2, 0.55, 2.2, 'stone#8a8074').box(-3.3, 0.55, -2.3, 3.3, 0.68, 2.3, 'stone#a49a8c');
  b.box(-2.0, 0.68, -1.4, 2.0, 1.15, 0.9, 'stone#8a8074').box(-2.1, 1.15, -1.5, 2.1, 1.26, 1.0, 'stone#a49a8c');
  const r = rng(12);
  tube(b, [V(0, 0.8, -0.3), V(0.2, 2.6, -0.4), V(-0.1, 4.2, -0.3)], [0.85, 0.55, 0.42], 'bark#7a7060', { seg: 11 });
  for (const [x, y, z] of [[-3, 6.2, -0.4], [2.8, 6.6, -1], [0, 7.8, 0.3], [-1.4, 6.8, 1.4], [1.8, 5.6, 1.2], [-0.3, 6.4, -2.2]]) {
    tube(b, [V(0, 3.8, -0.3), V(x * 0.55, y * 0.82, z * 0.55), V(x, y, z)], [0.3, 0.14, 0.05], 'bark#7a7060', { seg: 6 });
    tuftCloud(b, r, V(x, y + 0.2, z), 2.3, 1.4, 2.3, 210, 0.34, ['leaf#3f6e24', 'leaf#55862c', 'leaf#6a9a30'], 0.5);
  }
  person(b, { x: -2.4, y: 0.2, z: 1.5, pose: 'sit', outfit: 'kurta', top: '#d8d0c0', bottom: '#d8d0c0', head: 'topi', skin: SKIN.nepal[0], beard: '#c8c4bc', seed: 14 });
  person(b, { x: -1.5, y: 0.2, z: 1.5, pose: 'sit', outfit: 'sari', top: '#a81e2a', bottom: '#a81e2a', head: 'scarf', headColor: '#c22a3a', skin: SKIN.nepal[1], seed: 15 });
  person(b, { x: 2.3, y: 0.68, z: 1.2, pose: 'ground', outfit: 'shirt', top: '#4a6a8a', bottom: '#3a3a3a', head: 'topi', skin: SKIN.nepal[2], seed: 16 });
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
  folk(b, [{ x: -1, z: 1.4, ry: HALF_PI, pose: 'walk', outfit: 'thobe', top: '#3a2a24', bottom: '#3a2a24', head: 'hair', bun: true, skin: SKIN.nepal[0], hold: true, seed: 27 }, { x: 3, z: 1.35, ry: HALF_PI, pose: 'walk', outfit: 'monk', top: '#7a1c22', bottom: '#7a1c22', head: 'bald', skin: SKIN.nepal[1], seed: 28 }]);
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
  folk(b, [{ x: -3.4, z: 5.4, ry: 0.7, outfit: 'monk', top: '#7a1c22', bottom: '#7a1c22', head: 'bald', skin: SKIN.nepal[0], seed: 30 }, { x: -2.4, z: 5.6, ry: -0.5, outfit: 'monk', top: '#8a2420', bottom: '#d88a1a', head: 'bald', skin: SKIN.nepal[1], h: 1.4, seed: 31 }]);
}

function nepalSigns(kit) {
  const s = boards(kit);
  return {
    shops: [s('ट्रेकिङ सामान', 'TREKKING GEAR', '#1c4a7a'), s('मःमः घर', 'MOMO & THUKPA', '#8a2418'), s('पश्मिना', 'WOOL & PASHMINA', '#4a2a5a'), s('चिया पसल', 'MILK TEA', '#2a5a2a')],
    momo: s('मःमः', 'MOMO', '#8a2418', '#ffe9a8', 2.2), tea: s('चिया घर', 'ANNAPURNA TEA HOUSE', '#1c5a4a', '#fff2cc', 3.4), boat: s('डुङ्गा सेवा', 'BOAT HIRE', '#10513a', '#ffffff'),
  };
}

async function nepalInit(assets, kit) {
  const { parts, make, small, lod } = partsFor(kit, 'np');
  const sg = nepalSigns(kit);
  for (let v = 0; v < 3; v++) make(`house${v}`, (b) => gurungHouse(b, v, rng(40 + v)));
  for (let v = 0; v < 4; v++) make(`shop${v}`, (b) => lakeShop(b, v, sg.shops[v], rng(50 + v)));
  lod('banana', (b) => banana(b, rng(31)), (b) => banana(b, rng(31)));
  small('rice', (b) => flowerTuft(b, rng(32), { stem: 'leaf#b8a434', heads: ['leaf#e0b828', 'leaf#c8a020', 'leaf#e8c848'], h: 0.62, n: 14, size: 0.08 }));
  small('marigold', (b) => flowerTuft(b, rng(33), { heads: ['leaf#f28a0a', 'leaf#f8b018'], h: 0.5, n: 14, size: 0.1 }));
  await kit.breathe();
  make('boat0', (b) => doonga(b, { hull: '#1f6ab0', stripe: '#e8c030', seed: 3 }));
  make('boat1', (b) => doonga(b, { hull: '#c22a2a', stripe: '#f2f0e8', people: 3, seed: 5 }));
  make('boat2', (b) => doonga(b, { hull: '#e8b018', stripe: '#1f6a4a', people: 1, seed: 7 }));
  make('moored', (b) => { const tones = [['#1f6ab0', '#e8c030'], ['#c22a2a', '#f2f0e8'], ['#e8b018', '#1f6a4a'], ['#2a8a5a', '#e8c030'], ['#1f6ab0', '#f2f0e8']]; tones.forEach(([h, s], i) => b.at(-4 + i * 2, 0, (i % 2) * 0.4, HALF_PI + 0.06 * (i - 2), () => doonga(b, { hull: h, stripe: s, people: 0 }))); });
  make('wall', (b) => {
    const r = rng(95);
    for (let k = 0; k < 4; k++) for (let x = -3; x < 3; ) { const w = 0.35 + r() * 0.45; ball(b, x + w / 2, 0.13 + k * 0.2, (r() - 0.5) * 0.08, w / 2 + 0.03, 0.13 + r() * 0.04, 0.24, `stone${pick(r, ['#8c857a', '#9c968a', '#77716a', '#a8a092'])}`, { seg: 6, rings: 4 }); x += w; }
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
  make('straws', (b) => { const r = rng(21); straw(b, r, -2.5, 0, 1.05); straw(b, r, 1.2, -1.6, 0.9); straw(b, r, 3.8, 0.8, 0.75); folk(b, [{ x: -0.4, z: 1.4, ry: 0.4, pose: 'bend', outfit: 'salwar', top: '#c2242a', bottom: '#2a5a3a', head: 'scarf', headColor: '#1f5a8a', skin: SKIN.nepal[0], seed: 34 }]); });
  make('harvest', (b) => {
    for (const [x, z, ry, c] of [[-2.6, 0, 0.5, '#c2242a'], [0.6, -1.4, -0.4, '#1f6a8a'], [3.4, 0.2, -1.1, '#a8246a']]) person(b, { x, z, ry, pose: 'bend', outfit: 'salwar', top: c, bottom: '#3a2a4a', head: 'scarf', headColor: '#d8b020', skin: SKIN.nepal[(x + 3) & 1], seed: 35 + x });
    // threshing: sheaves swung down on a stone
    b.box(1.4, -0.2, 1.3, 2.4, 0.45, 2.2, 'stone#8a8478');
    person(b, { x: 0.9, z: 1.9, ry: HALF_PI, outfit: 'shirt', top: '#e8e0d0', bottom: '#3a3a44', head: 'topi', skin: SKIN.nepal[2], hold: true, seed: 39 });
    for (let k = 0; k < 40; k++) b.blade(V(1.25, 1.2, 1.9), V(1.28, 1.2, 1.9), V(1.9 + Math.cos(k) * 0.25, 0.7 + Math.sin(k * 2) * 0.2, 1.8 + Math.sin(k) * 0.3), 'thatch#d8b848');
    for (let i = 0; i < 30; i++) { const a = i * 2.4; ball(b, 2.4 + Math.cos(a) * 0.8 * (i / 30), 0.08, 2.6 + Math.sin(a) * 0.6 * (i / 30), 0.14, 0.07, 0.14, 'thatch#e8c040', { seg: 5, rings: 3 }); }
    for (let i = 0; i < 10; i++) { const x = -4.4 + i * 0.5; for (let k = 0; k < 12; k++) b.blade(V(x, 0.1, -3), V(x + 0.03, 0.1, -3), V(x + Math.cos(k) * 0.16, 0.62, -2.6 + Math.sin(k) * 0.16), 'thatch#c8a838'); }
  });
  make('porters', (b) => {
    folk(b, [0, 1, 2, 3].map((i) => ({ x: i * 1.5 - 2.2, z: (i % 2) * 0.35, ry: HALF_PI, pose: 'walk', phase: i % 2, outfit: i === 2 ? 'salwar' : 'shirt', top: ['#4a5a7a', '#8a3a2a', '#1f6a5a', '#6a6a5a'][i], bottom: ['#2a2a30', '#3a3226', '#a8242a', '#33302c'][i], head: i === 2 ? 'scarf' : 'topi', headColor: '#2a6a4a', load: 'doko', goods: [['leaf#4a7a2a', 'thatch#c8a848', 'leaf#5e8a32', 'thatch#b89038'][i]], skin: SKIN.nepal[i % 3], h: 1.6, seed: 42 + i })));
  });
  make('mules', (b) => {
    for (let i = 0; i < 4; i++) {
      const x = -4.2 + i * 2.6;
      beast(b, 'mule', { x, z: (i % 2) * 0.3, ry: HALF_PI, pose: 'walk', coat: ['#4a3326', '#6a4a30', '#8a7a6a', '#2e2420'][i], seed: 45 + i, cloth: '#8a2a2a', cloth2: '#1f5a6a' });
      for (const s of [-1, 1]) ball(b, x - 0.1, 1.2, s * 0.42 + (i % 2) * 0.3, 0.34, 0.3, 0.19, 'fabric#b59a6a', { seg: 8, rings: 5 });
      for (let k = 0; k < 8; k++) b.blade(V(x + 0.95, 1.85, (i % 2) * 0.3), V(x + 1.05, 1.85, (i % 2) * 0.3), V(x + 1.0 + Math.cos(k) * 0.14, 2.25, (i % 2) * 0.3 + Math.sin(k) * 0.14), 'fabric#c8242a');
      ball(b, x + 0.78, 0.92, (i % 2) * 0.3, 0.07, 0.09, 0.07, 'metal#c8a040', { seg: 6, rings: 4 });
    }
    person(b, { x: -5.9, z: 0.3, ry: HALF_PI, pose: 'walk', outfit: 'shirt', top: '#5a5a3a', bottom: '#33302c', head: 'topi', skin: SKIN.nepal[0], seed: 49 });
  });
  make('buffalo', (b) => {
    beast(b, 'buffalo', { x: -0.5, ry: 1.2, seed: 50 }); beast(b, 'buffalo', { x: 2.8, z: -1.0, ry: -0.6, s: 0.72, seed: 51 });
    for (let i = 0; i < 60; i++) { const a = i * 2.4, rr = 0.8 * Math.sqrt(i / 60); b.blade(V(-2.4 + Math.cos(a) * rr, 0, Math.sin(a) * rr), V(-2.36 + Math.cos(a) * rr, 0, Math.sin(a) * rr), V(-2.4 + Math.cos(a) * rr * 1.4, 0.35 + (i % 4) * 0.07, Math.sin(a) * rr * 1.4), 'leaf#6a8a2a'); }
    person(b, { x: -3.5, z: 0.6, ry: 1.3, pose: 'bend', outfit: 'sari', top: '#8a2a5a', bottom: '#8a2a5a', head: 'scarf', headColor: '#c8246a', skin: SKIN.nepal[1], seed: 52 });
  });
  make('goats', (b) => {
    const r = rng(53);
    for (let i = 0; i < 7; i++) beast(b, 'goat', { x: -3.4 + i * 1.1 + r() * 0.4, z: (r() - 0.5) * 2, ry: r() * TAU, coat: pick(r, ['#3a332e', '#8a6a4a', '#e0d8c8', '#2a2420']), pose: i % 3 === 0 ? 'walk' : 'stand', seed: 54 + i });
    person(b, { x: 4.6, z: 0.4, ry: -1.4, outfit: 'shirt', top: '#a8582a', bottom: '#2a3040', head: 'topi', h: 1.4, skin: SKIN.nepal[2], seed: 61 });
    b.beam(V(4.4, 0.9, 0.5), V(3.9, 1.7, 0.9), 0.03, 'wood#8a6a40');
  });
  make('yaks', (b) => { beast(b, 'yak', { x: -2.4, ry: 1.1, seed: 62, cloth: '#a8242a', cloth2: '#e8a81a' }); beast(b, 'yak', { x: 1.4, z: -1.6, ry: -0.5, coat: '#4a3a30', seed: 63 }); beast(b, 'yak', { x: 3.8, z: 0.8, ry: 2.5, coat: '#1c1614', s: 0.9, seed: 64 }); person(b, { x: -4.4, z: 0.6, ry: 1.2, outfit: 'thobe', top: '#4a3a30', head: 'cap', headColor: '#8a2a22', skin: SKIN.nepal[0], seed: 65 }); });
  make('momo', (b) => {
    b.box(-1.4, 0, -0.55, 1.4, 0.9, 0.35, 'wood#5a3a5a'); b.box(-1.45, 0.9, -0.6, 1.45, 0.96, 0.4, 'metal#b9bcc0');
    for (let k = 0; k < 4; k++) turned(b, -0.6, 0.96 + k * 0.17, -0.1, [[0.34, 0], [0.34, 0.14], [0.37, 0.16]], 'metal#c4c8cc', { seg: 16 });
    turned(b, -0.6, 1.64, -0.1, [[0.37, 0], [0.2, 0.12], [0.04, 0.15], [0.05, 0.2]], 'metal#c4c8cc', { seg: 16 });
    b.cyl(0.45, 0.96, -0.1, 0.34, 0.34, 0.03, 'metal#d0d4d8', { seg: 16 });
    for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU; ball(b, 0.45 + Math.cos(a) * 0.22, 1.04, -0.1 + Math.sin(a) * 0.22, 0.07, 0.065, 0.07, 'paint#e8dcc0', { seg: 7, rings: 4 }); }
    for (const x of [-1.55, 1.55]) b.beam(V(x, 0, -1.0), V(x, 2.5, -1.0), 0.07, 'wood#5a3a22');
    awning(b, -1.8, 1.8, 2.55, -1.05, 1.8, 'fabric#1f5a8a', { drop: 0.34 });
    b.sign(sg.momo, 0, 2.9, -0.95, { width: 2.2 });
    person(b, { x: 0, z: -0.95, outfit: 'kurta', top: '#c8322a', bottom: '#2a2a30', head: 'topi', skin: SKIN.nepal[1], hold: true, seed: 66 });
    folk(b, [{ x: -0.8, z: 0.95, ry: Math.PI + 0.3, outfit: 'shirt', top: '#e8a018', bottom: '#3a4a3a', head: 'cap', headColor: '#2a4a6a', load: 'sack', skin: SKIN.west[0], seed: 67 }, { x: 0.3, z: 1.05, ry: Math.PI - 0.2, outfit: 'shirt', top: '#2a8a8a', bottom: '#3a3a48', head: 'hair', bun: true, skin: SKIN.west[2], seed: 68 }]);
  });
  make('school', (b) => {
    for (let i = 0; i < 6; i++) person(b, { x: -3 + i * 1.15, z: (i % 2) * 0.4, ry: HALF_PI, pose: 'walk', phase: i % 2, outfit: 'shirt', top: '#c8d8ec', bottom: '#1c2c5a', head: 'hair', bun: i % 2 === 0, h: 1.18 + (i % 3) * 0.12, skin: SKIN.nepal[i % 3], load: i % 2 ? 'sack' : undefined, seed: 70 + i });
  });
  make('tikadog', (b) => {
    // Kukur Tihar: the day the dogs are thanked with a garland and a red tika
    beast(b, 'dog', { x: 0, ry: 0.5, seed: 77 }); beast(b, 'dog', { x: 1.5, z: 0.5, ry: -0.7, coat: '#2e2620', pose: 'lie', seed: 78 });
    for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; ball(b, Math.sin(0.5) * 0.3 + Math.cos(a) * 0.13, 0.5 + Math.sin(a) * 0.09, Math.cos(0.5) * 0.3 - Math.cos(a) * 0.07, 0.04, 0.04, 0.04, 'leaf#f8a010', { seg: 5, rings: 3 }); }
    ball(b, Math.sin(0.5) * 0.52, 0.7, Math.cos(0.5) * 0.52, 0.025, 0.025, 0.025, 'paint#e8142a', { seg: 5, rings: 3 });
    folk(b, [{ x: -1.0, z: 0.7, ry: 1.9, pose: 'bend', outfit: 'sari', top: '#c2242a', bottom: '#c2242a', head: 'scarf', headColor: '#1f6a4a', skin: SKIN.nepal[0], seed: 79 }, { x: -0.3, z: 1.5, ry: 2.9, outfit: 'shirt', top: '#e8b018', bottom: '#1c2c5a', head: 'hair', h: 1.15, skin: SKIN.nepal[1], seed: 80 }]);
  });
  make('weaver', (b) => {
    // Tibetan carpet loom in the settlement by the road
    for (const x of [-1.6, 1.6]) b.beam(V(x, 0, 0), V(x, 2.3, 0), 0.13, 'wood#6a4428');
    for (const y of [0.35, 2.2]) b.beam(V(-1.7, y, 0), V(1.7, y, 0), 0.12, 'wood#6a4428');
    for (let i = 0; i <= 40; i++) b.beam(V(-1.45 + i * 0.0725, 0.35, 0), V(-1.45 + i * 0.0725, 2.2, 0), 0.012, 'fabric#e8e0c8');
    grid(b, 40, 14, (i, j) => V(-1.45 + i * 0.0725, 0.4 + j * 0.075, 0.03), 'fabric', { color: (i, j) => col((i + j) % 9 === 0 || j === 0 || j === 14 || Math.abs(i - 20) + Math.abs(j - 7) * 2 === 8 ? '#e8c060' : Math.abs(i - 20) + Math.abs(j - 7) * 2 < 8 ? '#1c3a6a' : '#8a1c24') });
    for (const x of [-0.7, 0.7]) person(b, { x, z: 0.75, ry: Math.PI, pose: 'sit', outfit: 'thobe', top: '#3a2a30', head: 'hair', bun: true, skin: SKIN.nepal[x > 0 ? 1 : 0], seed: 81 + x });
    for (let i = 0; i < 6; i++) ball(b, 2.1 + (i % 2) * 0.3, 0.18 + Math.floor(i / 2) * 0.24, 0.6, 0.17, 0.13, 0.17, `fabric${FLAGS[i % 5]}`, { seg: 7, rings: 4 });
    b.quad(V(-2.4, 2.45, 1.4), V(2.4, 2.45, 1.4), V(2.4, 2.85, -0.5), V(-2.4, 2.85, -0.5), 'metal#8a7a6a', { double: true });
    for (const x of [-2.2, 2.2]) b.beam(V(x, 0, 1.3), V(x, 2.46, 1.3), 0.08, 'wood#6a4428');
  });
  make('fishers', (b) => {
    for (let i = 0; i < 3; i++) { b.at(i * 3.2 - 3, 0, (i % 2) * 0.7, 0, () => { b.box(-0.45, -0.6, -0.4, 0.45, 0.15, 0.4, 'stone#7c746a'); person(b, { y: 0.15, ry: -HALF_PI, pose: i === 1 ? 'sit' : 'stand', outfit: 'shirt', top: ['#8a3a2a', '#3a5a7a', '#5a7a4a'][i], bottom: '#33302c', head: i ? 'cap' : 'topi', headColor: '#2a3a4a', skin: SKIN.nepal[i], hold: true, seed: 84 + i }); b.beam(V(-0.3, i === 1 ? 0.95 : 1.25, 0), V(-3.1, 2.5, 0.3), 0.03, 'wood#a98a52'); b.beam(V(-3.1, 2.5, 0.3), V(-3.6, -0.6, 0.35), 0.006, 'fabric#d8d8d8'); }); }
  });
  make('boathouse', (b) => {
    for (let i = 0; i < 4; i++) b.beam(V(-2.4 + i * 1.6, -1.2, 0.8), V(-2.4 + i * 1.6, 0.25, 0.8), 0.16, 'wood#5a4630');
    b.box(-2.8, 0.18, -0.9, 2.8, 0.3, 1.0, 'wood#8a6e48', { bottom: true });
    for (const x of [-2.4, 2.4]) b.beam(V(x, 0.3, -0.7), V(x, 2.6, -0.7), 0.09, 'wood#6a4428');
    b.sign(sg.boat, 0, 2.35, -0.65, { width: 3.4 });
    for (let i = 0; i < 6; i++) b.beam(V(-2.2 + i * 0.2, 0.3, -0.6), V(-2.0 + i * 0.22, 2.0, -0.75), 0.05, 'wood#c8a868');
    for (let i = 0; i < 10; i++) b.box(1.0 + (i % 5) * 0.28, 0.3 + Math.floor(i / 5) * 0.2, -0.6, 1.24 + (i % 5) * 0.28, 0.48 + Math.floor(i / 5) * 0.2, -0.2, `fabric${i % 2 ? '#e8641a' : '#f0901a'}`);
    person(b, { x: -0.4, y: 0.3, z: 0.1, ry: 0.2, outfit: 'shirt', top: '#2a6a8a', bottom: '#33302c', head: 'topi', skin: SKIN.nepal[2], seed: 88 });
  });
  make('teahouse', (b) => {
    gurungHouse(b, 1, rng(89));
    b.sign(sg.tea, 0, 2.62, 4.0, { width: 4.2 });
    for (const x of [-2.6, 2.6]) { b.box(x - 0.8, 0.72, 4.6, x + 0.8, 0.8, 5.5, 'wood#8a5a32'); b.box(x - 0.08, 0, 4.95, x + 0.08, 0.72, 5.1, 'wood#5a3a22'); for (const s of [-1, 1]) person(b, { x: x + s * 1.05, y: -0.03, z: 5.05, ry: -s * HALF_PI, pose: 'sit', outfit: 'shirt', top: ['#c8322a', '#1f6a8a', '#e8a018', '#2a8a5a'][(x > 0 ? 2 : 0) + (s > 0 ? 1 : 0)], bottom: '#3a3a44', head: s > 0 ? 'cap' : 'hair', headColor: '#4a4a52', skin: s > 0 ? SKIN.west[1] : SKIN.nepal[0], seed: 90 + x + s }); }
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
        if (f.rnd() < 0.62 && f.free(at, d, 5)) { f.put(`np_house${(f.rnd() * 3) | 0}`, at, d, { face: 'road', rot: (f.rnd() - 0.5) * 0.7, scale: [0.85 + f.rnd() * 0.25, 0.86 + f.rnd() * 0.24, 1], y: Math.max(f.roadY(at) - 0.4, f.groundY(at, d) - 0.1) }); f.reserve(at - 5.5, at + 5.5, d - 4.5, d + 5); }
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
      const peaks = [[-158, 330, 20], [-133, 440, 17], [-118, 360, 12], [-97, 640, 12.5], [-92.5, 500, 7], [-70, 420, 14], [-55, 470, 16], [-36, 360, 18]];
      const wall = (x, z, th, t) => {
        const az = Math.atan2(z, x) / b.DEG;
        let h = 0;
        for (const [a, H, w] of peaks) {
          const u = Math.abs(((az - a + 540) % 360) - 180) / w;
          if (u < 1) h = Math.max(h, H * Math.pow(1 - u, 1.25));
        }
        const base = 150 * Math.max(0, 1 - Math.abs(((az + 100 + 540) % 360) - 180) / 95);
        const rough = 0.8 + 0.34 * b.ridged(x / 190, z / 190) + 0.12 * b.ridged(x / 55, z / 55);
        return b.crest(t, x, z) * Math.max(h, base * (0.7 + 0.6 * b.ridged(x / 260 + 4, z / 260))) * rough;
      };
      b.range({ r0: 1750, r1: 2500, na: 1080, nr: 34, height: wall }, { rock: '#4c5262', rock2: '#676a76', snow: '#f4f6fc', snowLine: 205, snowAmt: 1, streak: 0.8, haze: 0.3, bump: 1.3, mist: 0.6 }, -34);
      for (const [r0, r1, h, haze, order, seed] of [[900, 1150, 110, 0.26, -22, 2], [1200, 1500, 170, 0.44, -26, 7]]) {
        b.range({ r0, r1, na: 720, nr: 18, height: (x, z, th, t) => b.crest(t, x, z) * b.sunGap(th, 0.3) * h * (0.35 + 0.7 * b.ridged(x / 240 + seed, z / 240) + 0.2 * b.fbm(x / 80, z / 80)) },
          { rock: '#4a4a3a', veg: '#2e4a24', vegLine: 400, vegAmt: 1, haze, bump: 0.8, mist: 0.65 }, order);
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
  return lerp(level - 2.5, ry + 48 * (0.5 + ridged(s / 150 + 2, a / 120)), smooth(42, 120, a)) + 3 * fbm(s / 19, a / 17) * smooth(48, 70, a);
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
    porters: 'Người gùi giỏ doko bằng đai trán, cách vận chuyển truyền thống',
    mules: 'Đoàn la thồ hàng đeo chuông trên đường Annapurna',
    goats: 'Đàn dê mùa Dashain trên đường làng',
    bridge: 'Cầu treo cáp thép bắc qua sông Modi, lối đi chính giữa các làng',
    waterfall: 'Thác đổ từ vách núi sau mùa mưa',
    school: 'Học sinh đồng phục đi bộ đến trường trong làng núi',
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
        ground: { verge: ['soil', [0.95, 0.82, 0.66]], land: ['meadow', [0.7, 0.98, 0.48]], shore: ['rock', [1.15, 1.12, 1.02]], rock: { above: 6, tint: [0.92, 0.9, 0.84] } },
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
      { at: 1580, span: 10, kind: 'porters', name: 'Người gùi giỏ doko', clear: [[-7, -3]] },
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
      { at: 3550, span: 10, kind: 'porters', name: 'Đoàn người gùi hàng', clear: [[-7, -3]] },
      { at: 3720, span: 10, kind: 'mules', name: 'Chuông la leng keng', clear: [3, 7] },
      { at: 3900, span: 10, kind: 'mani', name: 'Kinh luân cửa làng', clear: [2, 9] },
      { at: 4060, span: 8, kind: 'school', name: 'Học trò đến lớp', clear: [3, 6] },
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
export const PLACES = [AGRA, JAIPUR, KERALA, NEPAL];
