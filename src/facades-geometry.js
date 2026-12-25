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
  const { quad, box, opening, part, facade } = P;

  Object.defineProperty(P, 'fsw', { get() { return this.swayList || (this.swayList = []); } });

  P.quad = function (p0, p1, p2, p3, mat, o = {}) {
    const m = parse(mat);
    if (m.l === 'fabric' && o.double && !o.uv && !this.busy) return cloth(this, quad, p0, p1, p2, p3, m, mat, o);
    if (!WALLS.has(m.l) || o.double) return quad.call(this, p0, p1, p2, p3, mat, o);
    // large walls get extra corners, so the baked shade has somewhere to live
    const nu = Math.min(5, Math.ceil(Math.max(p0.distanceTo(p1), p3.distanceTo(p2)) / 2.6 - 0.1)) || 1;
    const nv = Math.min(5, Math.ceil(Math.max(p0.distanceTo(p3), p1.distanceTo(p2)) / 2.4 - 0.1)) || 1;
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
    // shop goods: shelf blocks carry a faint glow, counter and hanging ones are plain paint strings
    const goods = typeof mat === 'string' ? mat.slice(0, 6) === 'paint#' && mat.slice(5) : mat.l === 'paint' && mat.glow === 0.12 && mat.c;
    const is = (v, t) => Math.abs(v - t) < 0.002;
    const shelf = typeof mat !== 'string' && is(d, 0.18) && w < 0.6 && h < 0.56;
    const counter = typeof mat === 'string' && is(d, 0.22) && w > 0.155 && w < 0.245 && h < 0.25;
    const hung = typeof mat === 'string' && is(w, 0.09) && is(d, 0.05);
    if (goods && GOODS.has(goods) && (shelf || counter || hung)) {
      stockGoods(this, box, x0, y0, z0, x1, y1, z1, goods);
      return this;
    }
    const from = this.p.length / 3;
    box.call(this, x0, y0, z0, x1, y1, z1, mat, o);
    if (WALLS.has(parse(mat).l) && h > 1.8 && Math.max(w, d) > 1.5 && Math.min(w, d) > 0.3) {
      (this.solids || (this.solids = [])).push({ m: this.matrix.clone(), inv: this.matrix.clone().invert(), lo: [x0, y0, z0], hi: [x1, y1, z1], from, to: this.p.length / 3 });
    }
    return this;
  };

  P.opening = function (x0, y0, x1, y1, z, fill, o = {}) {
    unbury(this, (x0 + x1) / 2, (y0 + y1) / 2, z - (o.depth ?? 0.16));
    opening.call(this, x0, y0, x1, y1, z, fill, o);
    const f = parse(fill), depth = o.depth ?? 0.16, wall = parse(o.wall ?? 'plaster'), frame = o.frame && parse(o.frame);
    const w = x1 - x0, h = y1 - y0;
    if (f.l === 'metal' && h > 1.8 && w > 0.9) rollerDoor(this, x0, y0, x1, y1, z - depth, fill);
    // an arch window is set in the wall around it, whatever that wall is made of
    if (f.l === 'archwindow') spandrels(this, x0, y0, x1, y1, z - depth + 0.012, o.wall ?? 'plaster');
    if (!GLAZED.has(f.l)) return this;
    this.busy = true;
    if (this.joinery === undefined) this.joinery = JOINERY[Math.floor(((Math.abs(x0 * 3.17 + y0 * 1.3 + w * 7.7)) % 1) * JOINERY.length)];
    const wood = { l: 'paint', c: frame?.c || this.joinery, rough: 0.55 };
    const back = z - depth, front = back + 0.055;
    const bar = (a, b, c, d, deep = front) => box.call(this, a, b, back, c, d, deep, wood, d - b > c - a ? { top: false } : { bottom: true });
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

  // Tube houses set their ground-floor front half a metre ahead of the side walls, which left a slot
  // to see through at each end. Two return walls close it; where a wall is already there they are inside it.
  P.facade = function (o) {
    const out = facade.call(this, o);
    const { x0, x1, y0 = 0, z, fh = 3, wall = 'plaster', shop, door, floors = 2 } = o;
    if (y0 < 0.6 && floors === 1 && (shop || door !== undefined)) {
      const top = y0 + fh, back = z - 0.6;
      const L = x0 + 0.015, R = x1 - 0.015;
      this.quad(V(R, y0, z), V(R, y0, back), V(R, top, back), V(R, top, z), wall);
      this.quad(V(L, y0, back), V(L, y0, z), V(L, top, z), V(L, top, back), wall);
    }
    return out;
  };

  P.part = function (kit) {
    const out = part.call(this, kit);
    const material = Array.isArray(out[1]) ? out[1][0] : out[1];
    if (material.userData.facades) shade(this, out[0]);
    return out;
  };
}

// ribbed steel door pulled down over a doorway, between two guide rails
function rollerDoor(B, x0, y0, x1, y1, back, mat) {
  // slats tipped to the sky, so each one has a lit face and a line of shade under it
  const slat = { l: 'paint', c: parse(mat).c || '#8c9aa0', rough: 0.4, metal: 0.45 };
  for (let y = y0 + 0.02; y < y1 - 0.1; y += 0.11) {
    B.quad(V(x0, y, back + 0.038), V(x1, y, back + 0.038), V(x1, y + 0.095, back + 0.008), V(x0, y + 0.095, back + 0.008), slat);
  }
  for (const x of [x0 + 0.03, x1 - 0.03]) B.beam(V(x, y0, back + 0.03), V(x, y1, back + 0.03), 0.05, 'metal#5c6064');
  B.beam(V(x0, y0 + 0.09, back + 0.045), V(x1, y0 + 0.09, back + 0.045), 0.05, 'metal#4a4e52');
}

// the wall outside the arch that src/facades-shader.js draws on an arch window (same curve)
function spandrels(B, x0, y0, x1, y1, z, mat) {
  const w = x1 - x0, h = y1 - y0, at = (u, v) => V(x0 + u * w, y0 + v * h, z);
  const quad = (a, b, c, d) => B.quad(at(...a), at(...b), at(...c), at(...d), mat);
  quad([0, 0], [0.06, 0], [0.06, 0.55], [0, 0.55]);
  quad([0.94, 0], [1, 0], [1, 0.55], [0.94, 0.55]);
  const n = 10, arc = (i) => { const a = Math.PI * (1 - i / n); return [0.5 + 0.44 * Math.cos(a), 0.55 + 0.43 * Math.sin(a)]; };
  for (let i = 0; i < n; i++) {
    const p = arc(i), q = arc(i + 1);
    quad(p, q, [i + 1 === n ? 1 : q[0], 1], [i === 0 ? 0 : p[0], 1]);
  }
  B.tri(at(0, 0.55), at(0.06, 0.55), at(0, 1), mat);
  B.tri(at(0.94, 0.55), at(1, 0.55), at(1, 1), mat);
}

/* ============================= buried windows ============================= */
// Several packs draw a solid wall box first and then set windows back into its face, which hides every
// pane, door and shutter behind the plaster: the house comes out as a blank block. When a pane would lie
// inside an earlier box, that face of the box is pushed back behind the pane.
function unbury(B, x, y, z) {
  if (!B.solids) return;
  const at = V(x, y, z).applyMatrix4(B.matrix), out = V(0, 0, 1).transformDirection(B.matrix);
  for (const r of B.solids) {
    const q = at.clone().applyMatrix4(r.inv).toArray();
    if (q.some((v, k) => v <= r.lo[k] + 1e-4 || v >= r.hi[k] - 1e-4)) continue;
    const dir = out.clone().transformDirection(r.inv).toArray();
    const axis = [0, 1, 2].reduce((a, k) => (Math.abs(dir[k]) > Math.abs(dir[a]) ? k : a), 0);
    const side = Math.sign(dir[axis]);
    if (axis === 1 || Math.abs(dir[axis]) < 0.99) continue;
    const face = side > 0 ? r.hi : r.lo, old = face[axis], now = q[axis] - side * 0.04;
    if (side * (old - q[axis]) > 0.7) continue; // deep inside the block: not this face's window
    for (let i = r.from; i < r.to; i++) {
      const p = V(B.p[i * 3], B.p[i * 3 + 1], B.p[i * 3 + 2]).applyMatrix4(r.inv).toArray();
      if (Math.abs(p[axis] - old) > 1e-3) continue;
      const n = V(B.n[i * 3], B.n[i * 3 + 1], B.n[i * 3 + 2]).transformDirection(r.inv).toArray();
      if (n[axis] * side < 0.9) continue;
      p[axis] = now;
      const w = V(...p).applyMatrix4(r.m);
      B.p[i * 3] = w.x; B.p[i * 3 + 1] = w.y; B.p[i * 3 + 2] = w.z;
    }
    face[axis] = now;
    B.unburied = (B.unburied || 0) + 1;
  }
}

/* ================================ shop goods ================================ */
// The open shop fronts of the packs stock their shelves with flat bright blocks. Those blocks are
// recognised (their paint list, and a shelf or counter size) and become what stands on such shelves:
// jars with lids, stacked tins, labelled cartons, sacks, trays of produce and strings of packets.
const GOODS = new Set(['#c8342a', '#e8b02a', '#2a6a9a', '#e8e0cc', '#3a7a4a', '#a85a2a', '#d87a9a', '#6a4a8a', '#f4f0e4', '#4a3420']);
const mixed = new Map();
const muted = (c, k = 0.45) => {
  const key = c + k;
  if (!mixed.has(key)) mixed.set(key, new THREE.Color(c).lerp(new THREE.Color('#8a765a'), k));
  return mixed.get(key);
};
const chance = (x, y, i) => Math.abs(Math.sin(x * 127.1 + y * 311.7 + i * 74.7) * 43758.5453) % 1;

function stockGoods(B, box, x0, y0, z0, x1, y1, z1, c) {
  const w = x1 - x0, h = y1 - y0, d = z1 - z0, cz = (z0 + z1) / 2;
  const paint = (col, rough = 0.6, metal = 0) => ({ l: 'paint', c: col, rough, metal });
  if (w < 0.11 && d < 0.08) { // hung from the lintel: a cord of packets
    const cx = (x0 + x1) / 2;
    B.blade(V(cx - 0.004, y0, cz), V(cx + 0.004, y0, cz), V(cx, y1, cz), 'paint#3a3026');
    for (let y = y1 - 0.11, i = 0; y > y0 - 0.02; y -= 0.14, i++) {
      const lean = (chance(x0, y, i) - 0.5) * 0.03, a = cx - 0.038 + lean, b = cx + 0.038 + lean;
      B.quad(V(a, y, cz + 0.006), V(b, y, cz + 0.006), V(b, y + 0.095, cz + 0.006), V(a, y + 0.095, cz + 0.006), paint(muted(c, i % 2 ? 0.55 : 0.25), 0.35));
    }
    return;
  }
  const pickOne = chance(x0, y0, 1);
  if (h < 0.26 && d > 0.19) { // counter: a shallow tray with a heap of produce
    box.call(B, x0, y0, z0, x1, y0 + 0.035, z1, 'wood#8a6a44');
    const n = Math.max(2, Math.round(w / 0.075));
    for (let i = 0; i < n; i++) {
      const r = 0.034 + chance(x0, y0, i + 7) * 0.016;
      const px = x0 + r + (w - 2 * r) * ((i + 0.5) / n), pz = z0 + 0.06 + chance(x0, i, 3) * (d - 0.12);
      B.lathe(px, y0 + 0.03, pz, [[r, 0], [r * 0.8, r], [0.002, r * 1.5]], paint(muted(c, 0.15 + 0.35 * chance(i, x0, 2)), 0.45), { seg: 5 });
    }
    return;
  }
  if (pickOne < 0.3) { // a row of jars
    const n = Math.max(1, Math.round(w / 0.16)), r = Math.min(0.068, (w / n) * 0.46);
    const glass = ['#b8862c', '#7a8a4a', '#d8ceb0', '#8a3a22'][Math.floor(chance(x1, y0, 2) * 4)];
    for (let i = 0; i < n; i++) {
      const px = x0 + (w / n) * (i + 0.5), top = Math.min(h, 0.18 + 0.1 * chance(px, y0, i));
      B.lathe(px, y0, cz + 0.02, [[r * 0.86, 0], [r, top * 0.6], [r * 0.6, top * 0.84]], paint(glass, 0.12, 0.3), { seg: 5 });
      B.lathe(px, y0 + top * 0.84, cz + 0.02, [[r * 0.68, 0], [r * 0.68, 0.03], [0.002, 0.034]], paint(muted(c, 0.2), 0.35, 0.4), { seg: 5 });
    }
  } else if (pickOne < 0.48) { // tins, stacked
    const n = Math.max(1, Math.round(w / 0.13)), r = Math.min(0.058, (w / n) * 0.46), tall = 0.13;
    for (let i = 0; i < n; i++) {
      const px = x0 + (w / n) * (i + 0.5), stack = h - chance(px, y0, i) * 0.14 > tall * 2 ? 2 : 1;
      for (let k = 0; k < stack; k++) {
        B.lathe(px, y0 + k * (tall + 0.006), cz + 0.02, [[r, 0], [r, tall], [0.002, tall + 0.002]], paint(muted(c, k % 2 ? 0.55 : 0.2), 0.35, 0.3), { seg: 5 });
      }
    }
  } else if (pickOne < 0.86) { // cartons of uneven height, each with its paper label
    const n = Math.max(1, Math.round(w / 0.17));
    for (let i = 0; i < n; i++) {
      const a = x0 + (w / n) * i + 0.006, b = x0 + (w / n) * (i + 1) - 0.006;
      const top = y0 + h * (0.6 + 0.4 * chance(a, y0, i)), front = z1 - 0.06 * chance(a, i, 9);
      box.call(B, a, y0, z0, b, top, front, paint(muted(c, 0.4 + 0.25 * chance(a, y0, 5)), 0.75));
      const ly = y0 + (top - y0) * 0.28, lh = (top - y0) * 0.34;
      B.quad(V(a + 0.015, ly, front + 0.003), V(b - 0.015, ly, front + 0.003), V(b - 0.015, ly + lh, front + 0.003), V(a + 0.015, ly + lh, front + 0.003), paint(muted('#e8e0cc', 0.15), 0.7));
    }
  } else { // sacks slumped against each other
    const n = Math.max(1, Math.round(w / 0.26)), r = Math.min(0.12, (w / n) * 0.52);
    for (let i = 0; i < n; i++) {
      const px = x0 + (w / n) * (i + 0.5), top = Math.min(h, 0.2 + 0.14 * chance(px, y0, i));
      B.lathe(px, y0, cz + 0.02, [[r * 0.8, 0], [r, top * 0.35], [r * 0.3, top * 0.86], [r * 0.42, top]], paint(muted('#c8b488', 0.2 + 0.4 * chance(px, i, 4)), 0.95), { seg: 6 });
    }
  }
}

/* ================================ baked occlusion ================================ */
// Short rays from every corner against a voxel copy of the part; the ground counts as solid.
// Written flat (no allocation per corner): this is most of what the module costs at load time.
const RAYS = Array.from({ length: 9 }, (_, i) => {
  const r = Math.sqrt((i + 0.5) / 9), a = i * 2.39996;
  return [r * Math.cos(a), r * Math.sin(a), Math.sqrt(1 - r * r)];
});
const LOOSE = new Set(['leaf', 'rock', 'bark']); // not built: left alone
const HOUSE = new Set(['window', 'shop', 'shutters', 'door', 'lattice', 'archwindow', 'plaster', 'brick']);
const fans = new Map(); // ray directions for one quantised normal

function fan(code, nx, ny, nz) {
  let out = fans.get(code);
  if (out) return out;
  const flat = Math.abs(ny) > 0.9;
  let tx = flat ? 0 : nz, ty = flat ? -nz : 0, tz = flat ? ny : -nx;
  const tl = Math.hypot(tx, ty, tz) || 1;
  tx /= tl; ty /= tl; tz /= tl;
  const bx = ny * tz - nz * ty, by = nz * tx - nx * tz, bz = nx * ty - ny * tx;
  out = new Float32Array(RAYS.length * 3);
  RAYS.forEach(([a, b, c], i) => out.set([tx * a + bx * b + nx * c, ty * a + by * b + ny * c, tz * a + bz * b + nz * c], i * 3));
  fans.set(code, out);
  return out;
}

function shade(B, geometry) {
  const count = geometry.attributes.position.count;
  const ex = new Float32Array(count * 2);
  geometry.setAttribute('fex', new THREE.BufferAttribute(ex, 2));
  for (const [i, v] of B.fsw) ex[i * 2 + 1] = v;

  const p = B.p, n = B.n, names = B.layerNames, tris = p.length / 9;
  if (!tris || tris > 70000) return;
  let built = 0;
  const skip = new Uint8Array(tris);
  for (let t = 0; t < tris; t++) {
    const name = names[Math.floor(B.s[t * 12] + 0.5)];
    if (LOOSE.has(name)) skip[t] = 1;
    else if (HOUSE.has(name)) built++;
  }
  if (!built) return;
  let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9;
  for (let i = 0; i < p.length; i += 3) {
    const x = p[i], y = p[i + 1], z = p[i + 2];
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (z < z0) z0 = z; if (z > z1) z1 = z;
  }
  y0 = Math.max(y0, -1);
  const cell = Math.max(0.3, Math.cbrt(((x1 - x0 + 1) * (y1 - y0 + 1) * (z1 - z0 + 1)) / 9e5));
  if (cell > 0.75) return; // too big to be a building
  const sx = Math.ceil((x1 - x0) / cell) + 3, sy = Math.ceil((y1 - y0) / cell) + 3, sz = Math.ceil((z1 - z0) / cell) + 3;
  const grid = new Uint8Array(sx * sy * sz), per = 1 / cell;
  const ox = x0 - cell, oy = y0 - cell, oz = z0 - cell; // one empty cell all round
  for (let t = 0; t < tris; t++) {
    if (skip[t]) continue;
    const a = t * 9, ax = p[a], ay = p[a + 1], az = p[a + 2];
    const ux = p[a + 3] - ax, uy = p[a + 4] - ay, uz = p[a + 5] - az;
    const vx = p[a + 6] - ax, vy = p[a + 7] - ay, vz = p[a + 8] - az;
    const nu = Math.ceil(Math.sqrt(ux * ux + uy * uy + uz * uz) * per * 1.4) || 1;
    const nv = Math.ceil(Math.sqrt(vx * vx + vy * vy + vz * vz) * per * 1.4) || 1;
    for (let i = 0; i <= nu; i++) {
      for (let j = 0; j <= nv; j++) {
        let s = i / nu, r = j / nv;
        if (s + r > 1) { s = 1 - s; r = 1 - r; }
        const gx = ((ax + ux * s + vx * r - ox) * per) | 0, gy = ((ay + uy * s + vy * r - oy) * per) | 0, gz = ((az + uz * s + vz * r - oz) * per) | 0;
        if (gx >= 0 && gy >= 0 && gz >= 0 && gx < sx && gy < sy && gz < sz) grid[gx + sx * (gy + sy * gz)] = 1;
      }
    }
  }
  const memo = new Map();
  const corner = (i) => {
    const x = p[i * 3], y = p[i * 3 + 1], z = p[i * 3 + 2], nx = n[i * 3], ny = n[i * 3 + 1], nz = n[i * 3 + 2];
    const code = (Math.round(nx * 4) + 4) * 81 + (Math.round(ny * 4) + 4) * 9 + Math.round(nz * 4) + 4;
    // 13 bits for each coordinate in steps of 5 cm (400 m), 10 for the normal
    const key = ((((Math.round(x * 20) & 8191) * 8192 + (Math.round(y * 20) & 8191)) * 8192 + (Math.round(z * 20) & 8191)) * 1024) + code;
    let value = memo.get(key);
    if (value !== undefined) return value;
    const rays = fan(code, nx, ny, nz), px = x + nx * 0.1 - ox, py = y + ny * 0.1 - oy, pz = z + nz * 0.1 - oz, ground = -0.05 - oy;
    let shut = 0;
    for (let k = 0; k < rays.length; k += 3) {
      const dx = rays[k], dy = rays[k + 1], dz = rays[k + 2];
      for (let step = 0.36; step < 2.2; step += cell) {
        const qy = py + dy * step;
        if (qy < ground && y > -0.05) { shut += (1 - step / 2.2) * 0.8; break; }
        const gx = ((px + dx * step) * per) | 0, gy = (qy * per) | 0, gz = ((pz + dz * step) * per) | 0;
        if (gx >= 0 && gy >= 0 && gz >= 0 && gx < sx && gy < sy && gz < sz && grid[gx + sx * (gy + sy * gz)]) { shut += 1 - (step / 2.2) * 0.75; break; }
      }
    }
    value = Math.min(0.85, Math.max(0, shut / RAYS.length - 0.06) * 1.15);
    memo.set(key, value);
    return value;
  };
  for (let t = 0; t < tris; t++) {
    if (skip[t]) continue;
    const a = t * 9;
    // jars, ribs, grille bars: one value for the whole triangle is enough
    const small = Math.abs(p[a + 3] - p[a]) + Math.abs(p[a + 4] - p[a + 1]) + Math.abs(p[a + 5] - p[a + 2]) < 0.3
      && Math.abs(p[a + 6] - p[a]) + Math.abs(p[a + 7] - p[a + 1]) + Math.abs(p[a + 8] - p[a + 2]) < 0.3;
    if (small) ex[t * 6] = ex[t * 6 + 2] = ex[t * 6 + 4] = corner(t * 3);
    else for (let k = 0; k < 3; k++) ex[(t * 3 + k) * 2] = corner(t * 3 + k);
  }
}
