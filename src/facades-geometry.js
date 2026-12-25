// Geometry that src/facades.js adds through the destination kit's Builder, without touching any pack:
// joinery standing in the window recesses, window hoods, air conditioners, awnings and washing that
// stir in the wind, extra corners on big walls, and baked occlusion for every building part.
import * as THREE from 'three';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const parse = (m) => {
  if (typeof m !== 'string') return m || {};
  const i = m.indexOf('#');
  return i < 0 ? { l: m } : { l: m.slice(0, i), c: m.slice(i) };
};
const WALLS = new Set(['plaster', 'brick', 'stone', 'rubble', 'wood', 'concrete', 'marble']);
const GLAZED = new Set(['window', 'shutters', 'lattice', 'archwindow']);
const JOINERY = ['#e6e1d4', '#4e3222', '#8f969a', '#2f5248', '#e6e1d4'];
const SHIRT_W = [0.34, 0.66];

// hang: mark every vertex emitted by fn to swing by up to `amp`, the lowest the most
function hanging(B, amp, fn) {
  const start = B.p.length / 3;
  fn();
  const end = B.p.length / 3;
  let lo = 1e9, hi = -1e9;
  for (let i = start; i < end; i++) { lo = Math.min(lo, B.p[i * 3 + 1]); hi = Math.max(hi, B.p[i * 3 + 1]); }
  if (hi - lo < 1e-3) return;
  for (let i = start; i < end; i++) B.fsw.push([i, amp * (hi - B.p[i * 3 + 1]) / (hi - lo)]);
}

function airConditioner(B, box, x0, y0, z0, x1, y1, z1) {
  const w = x1 - x0, h = y1 - y0;
  box.call(B, x0, y0, z0, x1, y1, z1, { l: 'paint', c: '#d9d8d0', rough: 0.45 }, { bottom: true });
  const cx = x0 + w * 0.36, cy = y0 + h * 0.5, r = Math.min(h * 0.4, w * 0.28), z = z1 + 0.004;
  const ring = (i, k) => V(cx + Math.cos((i / 14) * Math.PI * 2) * r * k, cy + Math.sin((i / 14) * Math.PI * 2) * r * k, z);
  for (let i = 0; i < 14; i++) {
    B.tri(V(cx, cy, z), ring(i, 1), ring(i + 1, 1), { l: 'paint', c: '#23282c', rough: 0.6 });
    B.beam(ring(i, 1.04), ring(i + 1, 1.04), 0.018, 'paint#b9bab4');
  }
  for (let k = -2; k <= 2; k++) {
    const hw = Math.sqrt(1 - (k / 2.6) ** 2) * r;
    B.beam(V(cx - hw, cy + (k / 2.6) * r, z + 0.012), V(cx + hw, cy + (k / 2.6) * r, z + 0.012), 0.008, 'paint#a9aaa4');
  }
  for (let k = 0; k < 4; k++) box.call(B, x0 + w * 0.7, y0 + h * (0.22 + k * 0.17), z1, x1 - 0.05, y0 + h * (0.22 + k * 0.17) + 0.025, z1 + 0.006, 'paint#9a9b96');
  for (const bx of [x0 + 0.07, x1 - 0.11]) box.call(B, bx, y0 - 0.05, z0, bx + 0.04, y0, z1 + 0.03, 'metal#6a6e72');
  B.beam(V(x1 + 0.04, y0 + h * 0.3, z0 + 0.06), V(x1 + 0.04, y0 - 0.55, z0 + 0.05), 0.035, 'paint#cfcabc');
  B.beam(V(x1 - 0.02, y0 + h * 0.3, z0 + 0.06), V(x1 + 0.04, y0 + h * 0.3, z0 + 0.06), 0.035, 'paint#cfcabc');
}

export function dressBuilder(Builder) {
  const P = Builder.prototype;
  if (P.facadesDressed) return;
  P.facadesDressed = true;
  const { quad, box, opening, part } = P;

  Object.defineProperty(P, 'fsw', { get() { return this.swayList || (this.swayList = []); } });

  P.quad = function (p0, p1, p2, p3, mat, o = {}) {
    const m = parse(mat);
    if (m.l === 'fabric' && o.double && !o.uv && !this.busy) return cloth(this, quad, p0, p1, p2, p3, m, mat, o);
    if (!WALLS.has(m.l) || o.double) return quad.call(this, p0, p1, p2, p3, mat, o);
    // large walls get extra corners, so the baked shade has somewhere to live
    const nu = Math.min(7, Math.ceil(Math.max(p0.distanceTo(p1), p3.distanceTo(p2)) / 1.7)) || 1;
    const nv = Math.min(7, Math.ceil(Math.max(p0.distanceTo(p3), p1.distanceTo(p2)) / 1.5)) || 1;
    if (nu * nv === 1) return quad.call(this, p0, p1, p2, p3, mat, o);
    const at = (u, v) => V().lerpVectors(p0, p1, u).lerp(V().lerpVectors(p3, p2, u), v);
    const uvAt = (u, v) => {
      const [a, b, c, d] = o.uv;
      return [0, 1].map((k) => (a[k] + (b[k] - a[k]) * u) * (1 - v) + (d[k] + (c[k] - d[k]) * u) * v);
    };
    for (let i = 0; i < nu; i++) {
      for (let j = 0; j < nv; j++) {
        const c = [[i / nu, j / nv], [(i + 1) / nu, j / nv], [(i + 1) / nu, (j + 1) / nv], [i / nu, (j + 1) / nv]];
        quad.call(this, at(...c[0]), at(...c[1]), at(...c[2]), at(...c[3]), mat, o.uv ? { ...o, uv: c.map((k) => uvAt(...k)) } : o);
      }
    }
    return this;
  };

  // washing on a line and awnings, both recognised from the double-sided cloth quads packs draw
  function cloth(B, plain, p0, p1, p2, p3, m, mat, o) {
    const wide = p0.distanceTo(p1), high = p0.distanceTo(p3);
    const up = V().subVectors(p3, p0);
    const slope = Math.abs(up.z) > 0.45 && up.y > 0.15;
    if (slope && wide > 1.4) { // awning: striped canvas with a scalloped valance
      const colour = new THREE.Color(m.c || '#a8382c');
      const pale = colour.clone().lerp(new THREE.Color('#e8e2d2'), 0.72);
      const striped = ((Math.abs(p0.x * 13.7 + p0.y * 5.3)) % 1) < 0.62;
      const n = Math.max(2, Math.round(wide / 0.32));
      const at = (u, v) => V().lerpVectors(p0, p1, u).lerp(V().lerpVectors(p3, p2, u), v);
      const sag = (p) => { p.y -= 0.02; return p; };
      for (let i = 0; i < n; i++) {
        const u0 = i / n, u1 = (i + 1) / n, um = (u0 + u1) / 2;
        const c = striped && i % 2 ? pale : colour;
        const s = { l: 'fabric', c };
        hanging(B, 0.022, () => {
          const a = at(u0, 0), b = at(u1, 0), mid = sag(at(um, 0.5));
          plain.call(B, a, at(um, 0), mid, at(u0, 0.5), s, { double: true });
          plain.call(B, at(um, 0), b, at(u1, 0.5), mid, s, { double: true });
          plain.call(B, at(u0, 0.5), mid, at(um, 1), at(u0, 1), s, { double: true });
          plain.call(B, mid, at(u1, 0.5), at(u1, 1), at(um, 1), s, { double: true });
        });
        hanging(B, 0.04, () => {
          const a = at(u0, 0), b = at(u1, 0);
          const down = (p, y) => p.clone().add(V(0, -y, 0));
          B.blade(a, down(a, 0.13), down(at(um, 0), 0.21), s).blade(a, down(at(um, 0), 0.21), b, s).blade(b, down(at(um, 0), 0.21), down(b, 0.13), s);
        });
      }
      B.beam(at(0, 0), at(1, 0), 0.028, 'metal#70767c');
      for (const u of [0.02, 0.98]) B.beam(at(u, 0.04), at(u, 0.96), 0.02, 'metal#70767c');
      return B;
    }
    const flat = Math.abs(p0.y - p1.y) < 0.4;
    if (!slope && flat && wide > SHIRT_W[0] && wide < SHIRT_W[1] && high > 0.42 && high < 1.1 && up.y > 0.4) { // washing
      const at = (u, v) => V().lerpVectors(p0, p1, u).lerp(V().lerpVectors(p3, p2, u), v);
      const kind = Math.floor(((Math.abs(p0.x * 7.31 + p0.y * 3.1)) % 1) * 3);
      const s = mat;
      hanging(B, 0.085, () => {
        const q = (a, b, c, d) => plain.call(B, at(...a), at(...b), at(...c), at(...d), s, { double: true });
        if (kind === 0) { // shirt: body and two sleeves
          q([0.22, 0.08], [0.78, 0.08], [0.76, 0.6], [0.24, 0.6]); q([0.24, 0.6], [0.76, 0.6], [0.72, 1], [0.28, 1]);
          q([0, 0.55], [0.22, 0.7], [0.28, 1], [0.04, 0.86]); q([0.78, 0.7], [1, 0.55], [0.96, 0.86], [0.72, 1]);
        } else if (kind === 1) { // trousers
          q([0.16, 0], [0.45, 0.02], [0.5, 0.66], [0.2, 0.72]); q([0.55, 0.02], [0.84, 0], [0.8, 0.72], [0.5, 0.66]);
          q([0.2, 0.72], [0.8, 0.72], [0.78, 1], [0.22, 1]);
        } else { // towel or sheet, hanging in soft folds
          for (let i = 0; i < 4; i++) {
            const bow = (i % 2 ? -0.035 : 0.035);
            const a = at(i / 4, 0.05), b = at((i + 1) / 4, 0.05), c = at((i + 1) / 4, 1), d = at(i / 4, 1);
            a.z += i % 2 ? bow : -bow; b.z += i % 2 ? -bow : bow;
            plain.call(B, a, b, c, d, s, { double: true });
          }
        }
      });
      return B;
    }
    return plain.call(B, p0, p1, p2, p3, mat, o);
  }

  P.box = function (x0, y0, z0, x1, y1, z1, mat, o) {
    const w = x1 - x0, h = y1 - y0, d = z1 - z0;
    if (mat === 'paint#dcdcd4' && w > 0.6 && w < 1.05 && h > 0.38 && h < 0.66 && d > 0.2 && d < 0.45) {
      airConditioner(this, box, x0, y0, z0, x1, y1, z1);
      return this;
    }
    return box.call(this, x0, y0, z0, x1, y1, z1, mat, o);
  };

  P.opening = function (x0, y0, x1, y1, z, fill, o = {}) {
    opening.call(this, x0, y0, x1, y1, z, fill, o);
    const f = parse(fill), depth = o.depth ?? 0.16, wall = parse(o.wall ?? 'plaster'), frame = o.frame && parse(o.frame);
    const w = x1 - x0, h = y1 - y0;
    if (!GLAZED.has(f.l)) return this;
    this.busy = true;
    if (this.joinery === undefined) this.joinery = JOINERY[Math.floor(((Math.abs(x0 * 3.17 + y0 * 1.3 + w * 7.7)) % 1) * JOINERY.length)];
    const wood = { l: 'paint', c: frame?.c || this.joinery, rough: 0.55 };
    const back = z - depth, front = back + 0.055;
    const bar = (a, b, c, d, deep = front) => box.call(this, a, b, back, c, d, deep, wood, { bottom: true });
    if (f.l !== 'lattice' && f.l !== 'archwindow') {
      bar(x0, y0, x0 + 0.055, y1); bar(x1 - 0.055, y0, x1, y1);
      bar(x0 + 0.055, y1 - 0.055, x1 - 0.055, y1); bar(x0 + 0.055, y0, x1 - 0.055, y0 + 0.055);
      if (f.l === 'window') {
        if (w > 0.8) bar(x0 + w / 2 - 0.026, y0 + 0.055, x0 + w / 2 + 0.026, y1 - 0.055, back + 0.04);
        if (h > 1.45) bar(x0 + 0.055, y0 + h * 0.72 - 0.022, x1 - 0.055, y0 + h * 0.72 + 0.022, back + 0.035);
      }
    }
    // a hood that keeps the rain off the window and casts a line of shade
    if (o.sill !== false && (wall.l === 'plaster' || wall.l === 'brick' || wall.l === 'rubble') && f.l !== 'archwindow') {
      box.call(this, x0 - 0.1, y1 + 0.02, z - 0.02, x1 + 0.1, y1 + 0.1, z + 0.1, frame || o.wall || 'plaster', { bottom: true });
    }
    this.busy = false;
    return this;
  };

  P.part = function (kit) {
    const out = part.call(this, kit);
    const material = Array.isArray(out[1]) ? out[1][0] : out[1];
    if (material.userData.facades) shade(this, out[0]);
    return out;
  };
}

/* ================================ baked occlusion ================================ */
// Short rays from every corner against a voxel copy of the part; the ground counts as solid.
const RAYS = Array.from({ length: 12 }, (_, i) => {
  const r = Math.sqrt((i + 0.5) / 12), a = i * 2.39996;
  return [r * Math.cos(a), r * Math.sin(a), Math.sqrt(1 - r * r)];
});

function shade(B, geometry) {
  const count = geometry.attributes.position.count;
  const ex = new Float32Array(count * 2);
  geometry.setAttribute('fex', new THREE.BufferAttribute(ex, 2));
  for (const [i, v] of B.fsw) ex[i * 2 + 1] = v;

  const p = B.p, n = B.n, names = B.layerNames, tris = p.length / 9;
  if (!tris || tris > 70000) return;
  // only things that are built: leaves, people, boats' rigging and rock are left alone
  let built = 0;
  const skip = new Uint8Array(tris);
  for (let t = 0; t < tris; t++) {
    const name = names[Math.floor(B.s[t * 12] + 0.5)];
    if (name === 'leaf' || name === 'rock' || name === 'bark') skip[t] = 1;
    else if (name === 'window' || name === 'shop' || name === 'shutters' || name === 'door' || name === 'lattice' || name === 'archwindow' || name === 'plaster' || name === 'brick') built++;
  }
  if (!built) return;
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (let i = 0; i < p.length; i++) { const k = i % 3; if (p[i] < lo[k]) lo[k] = p[i]; if (p[i] > hi[k]) hi[k] = p[i]; }
  lo[1] = Math.max(lo[1], -1);
  const cell = Math.max(0.28, Math.cbrt(((hi[0] - lo[0] + 1) * (hi[1] - lo[1] + 1) * (hi[2] - lo[2] + 1)) / 1.2e6));
  if (cell > 0.7) return; // too big to be a building
  const size = [0, 1, 2].map((k) => Math.ceil((hi[k] - lo[k]) / cell) + 3);
  const grid = new Uint8Array(size[0] * size[1] * size[2]);
  const index = (x, y, z) => {
    const i = Math.floor((x - lo[0]) / cell) + 1, j = Math.floor((y - lo[1]) / cell) + 1, k = Math.floor((z - lo[2]) / cell) + 1;
    return i < 0 || j < 0 || k < 0 || i >= size[0] || j >= size[1] || k >= size[2] ? -1 : i + size[0] * (j + size[1] * k);
  };
  for (let t = 0; t < tris; t++) {
    if (skip[t]) continue;
    const a = t * 9;
    const ux = p[a + 3] - p[a], uy = p[a + 4] - p[a + 1], uz = p[a + 5] - p[a + 2];
    const vx = p[a + 6] - p[a], vy = p[a + 7] - p[a + 1], vz = p[a + 8] - p[a + 2];
    const nu = Math.ceil(Math.hypot(ux, uy, uz) / (cell * 0.7)) || 1, nv = Math.ceil(Math.hypot(vx, vy, vz) / (cell * 0.7)) || 1;
    for (let i = 0; i <= nu; i++) {
      for (let j = 0; j <= nv; j++) {
        let s = i / nu, r = j / nv;
        if (s + r > 1) { s = 1 - s; r = 1 - r; }
        const at = index(p[a] + ux * s + vx * r, p[a + 1] + uy * s + vy * r, p[a + 2] + uz * s + vz * r);
        if (at >= 0) grid[at] = 1;
      }
    }
  }
  const memo = new Map();
  for (let i = 0; i < p.length / 3; i++) {
    if (skip[(i / 3) | 0]) continue;
    const x = p[i * 3], y = p[i * 3 + 1], z = p[i * 3 + 2], nx = n[i * 3], ny = n[i * 3 + 1], nz = n[i * 3 + 2];
    const key = `${Math.round(x * 20)},${Math.round(y * 20)},${Math.round(z * 20)},${Math.round(nx * 4)},${Math.round(ny * 4)},${Math.round(nz * 4)}`;
    let value = memo.get(key);
    if (value === undefined) {
      const flat = Math.abs(ny) > 0.9;
      let tx = flat ? 0 : nz, ty = flat ? -nz : 0, tz = flat ? ny : -nx;
      const tl = Math.hypot(tx, ty, tz) || 1;
      tx /= tl; ty /= tl; tz /= tl;
      const bx = ny * tz - nz * ty, by = nz * tx - nx * tz, bz = nx * ty - ny * tx;
      let shut = 0;
      for (const [a, b, c] of RAYS) {
        const dx = tx * a + bx * b + nx * c, dy = ty * a + by * b + ny * c, dz = tz * a + bz * b + nz * c;
        for (let step = 0.36; step < 2.2; step += cell) {
          const qy = y + dy * step + ny * 0.1;
          if (qy < -0.05 && y > -0.05) { shut += (1 - step / 2.2) * 0.8; break; }
          const at = index(x + dx * step + nx * 0.1, qy, z + dz * step + nz * 0.1);
          if (at >= 0 && grid[at]) { shut += 1 - (step / 2.2) * 0.75; break; }
        }
      }
      value = Math.min(0.85, Math.max(0, shut / RAYS.length - 0.06) * 1.15);
      memo.set(key, value);
    }
    ex[i * 2] = value;
  }
}
