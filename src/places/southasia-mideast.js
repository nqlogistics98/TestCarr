// DESTINATION PACK "southasia-mideast": Agra, Jaipur, the Annapurna road of Nepal, Dubai, Cappadocia,
// Wadi Rum and Petra. Everything here is original geometry built from photographs looked at (never copied).
import * as THREE from 'three';
import * as terrain from './terrain.js';
import { LAYERS } from './kit.js';

const { sides, flat, hills, mountains, lake, river, dunes, noise, fbm, ridged, smooth, lerp, clamp01, hash, rng } = terrain;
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
    for (let i = 0; i < 5; i++) {
      const t0 = i / 5, t1 = (i + 1) / 5, m = r() < 0.75 ? 'leaf#5f8a2c' : 'leaf#87a53a';
      for (const s of [-1, 1]) b.quad(rib(t0), rib(t1), rib(t1).addScaledVector(side, s * half(t1)).add(V(0, -0.1, 0)), rib(t0).addScaledVector(side, s * half(t0)).add(V(0, -0.1, 0)), m, { double: true });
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
export const PLACES = [AGRA, JAIPUR];
