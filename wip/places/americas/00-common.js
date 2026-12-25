// DESTINATION PACK: the Americas. Havana's Malecón, Guanajuato at Día de Muertos, Rio de Janeiro,
// the Sacred Valley of Peru, the Canadian Rockies, Patagonia and New York in autumn. Every building,
// plant, vehicle, craft and sign below belongs to its own place; the reason for each set piece is
// recorded in that place's `authentic`.
import * as THREE from 'three';
import * as terrain from './terrain.js';
import { standIn } from '../vegetation.js';

const { sides, flat, hills, mountains, coast, lake, river, cliff, valley, terraces, clamp01, smooth, lerp, fbm, noise, ridged, hash, rng } = terrain;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const TAU = Math.PI * 2;
const pick = (rnd, list) => list[(rnd() * list.length) | 0];
const rr = (rnd, a, b) => a + (b - a) * rnd();

/* ================================ shapes ================================ */
// a tapered round limb between two points, smoothly shaded
function limb(b, p0, p1, r0, r1, mat, seg = 6) {
  const dir = V().subVectors(p1, p0);
  if (dir.lengthSq() < 1e-6) return;
  dir.normalize();
  const u = Math.abs(dir.y) > 0.98 ? V(1, 0, 0) : V(0, 1, 0).cross(dir).normalize();
  const v = dir.clone().cross(u);
  const n = [], q0 = [], q1 = [];
  for (let i = 0; i <= seg; i++) {
    const a = (i / seg) * TAU, d = u.clone().multiplyScalar(Math.cos(a)).addScaledVector(v, Math.sin(a));
    n.push(d); q0.push(p0.clone().addScaledVector(d, r0)); q1.push(p1.clone().addScaledVector(d, r1));
  }
  for (let i = 0; i < seg; i++) {
    b.tri(q0[i], q0[i + 1], q1[i + 1], mat, null, [n[i], n[i + 1], n[i + 1]]);
    b.tri(q0[i], q1[i + 1], q1[i], mat, null, [n[i], n[i + 1], n[i]]);
  }
}
// a chain of limbs through points, radius from r0 to r1
function tube(b, pts, r0, r1, mat, seg = 6) {
  for (let i = 0; i < pts.length - 1; i++) {
    limb(b, pts[i], pts[i + 1], lerp(r0, r1, i / (pts.length - 1)), lerp(r0, r1, (i + 1) / (pts.length - 1)), mat, seg);
  }
}
// a round or squashed ball
function ball(b, x, y, z, r, mat, { seg = 10, steps = 6, sy = 1 } = {}) {
  const profile = Array.from({ length: steps + 1 }, (_, i) => {
    const a = (i / steps) * Math.PI;
    return [Math.max(0.001, Math.sin(a) * r), -Math.cos(a) * r * sy];
  });
  b.lathe(x, y, z, profile, mat, { seg });
}
// one double-sided triangle whose lighting follows the given normal
function card(b, p0, p1, p2, mat, n = V(0, 1, 0)) {
  b.tri(p0, p1, p2, mat, null, [n, n, n]);
  b.tri(p0, p2, p1, mat, null, [n, n, n]);
}
// a ring-section arch of thickness t in the plane z, from angle a0 to a1
function arch(b, x, y, z, r, t, depth, mat, { a0 = 0, a1 = Math.PI, seg = 10 } = {}) {
  for (let i = 0; i < seg; i++) {
    const u = a0 + ((a1 - a0) * i) / seg, v = a0 + ((a1 - a0) * (i + 1)) / seg;
    const P = (a, q, dz) => V(x + Math.cos(a) * q, y + Math.sin(a) * q, z + dz);
    const h = depth / 2;
    b.quad(P(u, r + t, h), P(u, r, h), P(v, r, h), P(v, r + t, h), mat);
    b.quad(P(u, r, -h), P(u, r + t, -h), P(v, r + t, -h), P(v, r, -h), mat);
    b.quad(P(u, r, h), P(u, r, -h), P(v, r, -h), P(v, r, h), mat);
    b.quad(P(u, r + t, -h), P(u, r + t, h), P(v, r + t, h), P(v, r + t, -h), mat);
  }
}
// the wall above an arched opening: from the arch up to the flat top
function spandrel(b, x, y, z, r, top, mat, seg = 10) {
  for (let i = 0; i < seg; i++) {
    const u = Math.PI - (Math.PI * i) / seg, v = Math.PI - (Math.PI * (i + 1)) / seg;
    const p = V(x + Math.cos(u) * r, y + Math.sin(u) * r, z), q = V(x + Math.cos(v) * r, y + Math.sin(v) * r, z);
    b.quad(p, q, V(q.x, top, z), V(p.x, top, z), mat);
  }
}
// a classical column with base and capital
function column(b, x, y, z, h, r, mat, seg = 9) {
  b.box(x - r * 1.45, y, z - r * 1.45, x + r * 1.45, y + r * 0.9, z + r * 1.45, mat);
  b.lathe(x, y + r * 0.9, z, [[r * 1.15, 0], [r, r * 0.6], [r * 0.82, h - r * 2.6], [r * 1.05, h - r * 2.2], [r * 1.25, h - r * 1.7]], mat, { seg });
  b.box(x - r * 1.4, y + h - r * 0.8, z - r * 1.4, x + r * 1.4, y + h, z + r * 1.4, mat);
}

/* ================================ what grows ================================ */
// parts that the game's forest takes over and draws as real plants
function grow(parts, kit, name, spec) { parts[name] = { geometry: standIn(spec), material: kit.material }; }
function tuft(parts, kit, name, clump, h, w, tint) { grow(parts, kit, name, { clump, h, w, tint }); }
// a low drift of small leaves and flowers built from cards, for planters and pots
function herbs(b, rnd, x, y, z, r, n, tones, size = 0.14) {
  for (let i = 0; i < n; i++) {
    const p = V(x + (rnd() - 0.5) * r * 2, y + rnd() * r * 0.8, z + (rnd() - 0.5) * r * 2);
    const t = V(rnd() - 0.5, rnd() * 0.6, rnd() - 0.5).normalize().multiplyScalar(size);
    card(b, p.clone().sub(t), p.clone().add(V(-t.z, 0.02, t.x).multiplyScalar(0.6)), p.clone().add(t), pick(rnd, tones));
  }
}
// bougainvillea or another creeper tumbling down a wall face
function creeper(b, rnd, x, y, z, w, h, n, bloom) {
  for (let i = 0; i < n; i++) {
    const u = rnd(), px = x + (u - 0.5) * w, py = y - rnd() * rnd() * h * (1.2 - Math.abs(u - 0.5) * 1.6) + rnd() * 0.3;
    const p = V(px, py, z + rnd() * 0.3);
    card(b, p, p.clone().add(V(0.16, 0.03, rnd() * 0.08 - 0.04)), p.clone().add(V(0.06, 0.15, rnd() * 0.08)), i % 4 === 0 ? 'leaf#4d7a2a' : pick(rnd, bloom), V(0, 0.5, 1).normalize());
  }
}

/* ================================ streets ================================ */
// a cast or wrought iron street lamp; the glass glows at night
function lamp(b, { h = 3.8, iron = 'metal#23282a', glow = '#ffd9a0', arms = 1 } = {}) {
  b.lathe(0, 0, 0, [[0.2, 0], [0.17, 0.18], [0.08, 0.35], [0.06, h * 0.6], [0.045, h]], iron, { seg: 8 });
  const heads = arms === 1 ? [[0, h]] : [[-0.45, h - 0.15], [0.45, h - 0.15], ...(arms === 3 ? [[0, h + 0.3]] : [])];
  for (const [x, y] of heads) {
    if (x) b.beam(V(0, y - 0.3, 0), V(x, y, 0), 0.04, iron);
    b.cyl(x, y, 0, 0.1, 0.17, 0.34, { l: 'glass', c: '#fff0d0', glow: 2.2, glowColor: glow }, { seg: 6 });
    b.cyl(x, y + 0.34, 0, 0.23, 0.02, 0.18, iron, { seg: 6 });
  }
}
// a park or promenade bench
function bench(b, { wood = 'wood#7a4a2a', iron = 'metal#23282a', w = 1.8 } = {}) {
  for (let i = 0; i < 3; i++) b.box(-w / 2, 0.45, -0.2 + i * 0.16, w / 2, 0.5, -0.08 + i * 0.16, wood, { bottom: true });
  for (let i = 0; i < 3; i++) b.box(-w / 2, 0.62 + i * 0.15, -0.3 - i * 0.03, w / 2, 0.72 + i * 0.15, -0.26 - i * 0.03, wood, { bottom: true });
  for (const x of [-w / 2 + 0.15, w / 2 - 0.15]) {
    b.beam(V(x, 0, 0.18), V(x, 0.47, 0.18), 0.06, iron);
    b.beam(V(x, 0, -0.2), V(x, 1.0, -0.34), 0.06, iron);
    b.beam(V(x, 0.45, -0.22), V(x, 0.45, 0.22), 0.05, iron);
  }
}
// a round cafe table with two chairs
function cafeSet(b, x, y, z, { top = 'marble', iron = 'metal#2a2e30', seat = 'wood#8a5a34' } = {}) {
  b.cyl(x, y, z, 0.04, 0.03, 0.72, iron, { seg: 6 }).cyl(x, y, z, 0.24, 0.05, 0.05, iron, { seg: 8 });
  b.cyl(x, y + 0.72, z, 0.38, 0.38, 0.04, top, { seg: 12 });
  for (const s of [-1, 1]) {
    const cx = x + s * 0.68;
    b.box(cx - 0.2, y + 0.45, z - 0.2, cx + 0.2, y + 0.49, z + 0.2, seat, { bottom: true });
    for (const [a, c] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) b.beam(V(cx + a * 0.17, y, z + c * 0.17), V(cx + a * 0.16, y + 0.46, z + c * 0.16), 0.03, iron);
    for (const c of [-1, 1]) b.beam(V(cx + s * 0.18, y + 0.47, z + c * 0.17), V(cx + s * 0.23, y + 0.95, z + c * 0.17), 0.03, iron);
    b.beam(V(cx + s * 0.22, y + 0.88, z - 0.18), V(cx + s * 0.22, y + 0.88, z + 0.18), 0.07, seat);
  }
}
// a street stall: table, striped cloth roof on four poles, heaps of goods
function stall(b, rnd, { w = 2.6, cloth = ['#c8321e', '#f2ead8'], goods = ['#e8a020', '#c83a1a', '#6a9a2a'], wood = 'wood#8a6a44', roof = true } = {}) {
  b.box(-w / 2, 0.72, -0.55, w / 2, 0.82, 0.55, wood, { bottom: true });
  b.quad(V(-w / 2, 0.1, 0.57), V(w / 2, 0.1, 0.57), V(w / 2, 0.76, 0.57), V(-w / 2, 0.76, 0.57), `fabric${cloth[0]}`, { double: true });
  for (const x of [-w / 2 + 0.08, w / 2 - 0.08]) for (const z of [-0.5, 0.5]) b.beam(V(x, 0, z), V(x, 0.74, z), 0.07, wood);
  const cols = Math.round(w / 0.45);
  for (let i = 0; i < cols; i++) {
    const x = -w / 2 + (i + 0.5) * (w / cols), c = pick(rnd, goods);
    b.box(x - 0.19, 0.82, -0.4, x + 0.19, 0.9, 0.4, wood);
    for (let k = 0; k < 10; k++) ball(b, x + (rnd() - 0.5) * 0.28, 0.93 + rnd() * 0.07 + (k > 6 ? 0.07 : 0), (rnd() - 0.5) * 0.62, 0.065, `paint${c}`, { seg: 6, steps: 3 });
  }
  if (!roof) return;
  for (const x of [-w / 2 - 0.1, w / 2 + 0.1]) { b.beam(V(x, 0, -0.65), V(x, 2.45, -0.65), 0.05, wood); b.beam(V(x, 0, 0.75), V(x, 2.15, 0.75), 0.05, wood); }
  const n = 7;
  for (let i = 0; i < n; i++) {
    const x0 = -w / 2 - 0.2 + ((w + 0.4) * i) / n, x1 = x0 + (w + 0.4) / n, m = `fabric${cloth[i % 2]}`;
    b.quad(V(x0, 2.12, 0.95), V(x1, 2.12, 0.95), V(x1, 2.5, -0.7), V(x0, 2.5, -0.7), m, { double: true });
    b.quad(V(x0, 1.93, 0.95), V(x1, 1.93, 0.95), V(x1, 2.12, 0.95), V(x0, 2.12, 0.95), m, { double: true });
  }
}
// terracotta or glazed pot with a plant
function pot(b, rnd, x, y, z, { r = 0.24, body = 'paint#a8583a', tones = ['leaf#4d7a2a', 'leaf#6b9636'], bloom } = {}) {
  b.lathe(x, y, z, [[r * 0.65, 0], [r, r * 1.3], [r * 0.85, r * 1.7], [r * 0.95, r * 1.75]], body, { seg: 9 });
  herbs(b, rnd, x, y + r * 1.7, z, r * 1.2, 40, tones, 0.13);
  if (bloom) herbs(b, rnd, x, y + r * 2.0, z, r, 16, [bloom], 0.09);
}

/* ================================ houses ================================ */
// A street house with its front at z = +d/2, storeys of real openings, then a flat parapet roof or a
// tiled gable. `balcony`: list of floors with an iron or wooden balcony. `arcade`: a ground-floor portal
// of arches (the shop front then sits back). Everything stands on a deep footing so slopes never show.
function house(b, rnd, o) {
  const {
    w = 7, d = 8, floors = 2, gf = 3.6, fh = 3.3, wall = 'plaster#e8d8b0', trim = 'plaster#f4efe0', base = 'stone#8d8478',
    roof = 'flat', tile = 'tile#c8704a', bays = 3, win = 'shutters#4a7a6a', frame = trim, door = 1, doorFill = 'door#7a4a2a',
    shop = false, balcony = [], rail = 'metal#23282a', balconyWood, awning, arcade = false, sign, plinth = 0.5, ww = 0.56, wh = 0.66,
    cornice = true, grille = false, pots = 0, bloom,
  } = o;
  const x0 = -w / 2, x1 = w / 2, zf = d / 2, H = gf + (floors - 1) * fh;
  b.box(x0, -4, -d / 2, x1, 0.14, zf + 0.04, base);
  const back = arcade ? zf - 2.2 : zf;
  // ground floor
  b.facade({ x0, x1, y0: 0.14, z: back, floors: 1, fh: gf, bays, wall, win: shop ? 'shop' : win, ww, wh, frame, door, doorFill, shop, cornice: false, awning: arcade ? undefined : awning });
  b.box(x0, 0.14, back - 0.02, x0 + 0.02, plinth, back + 0.05, base);
  for (const s of [-1, 1]) if (!shop || s) b.box(s * (w / 2) - 0.12, 0.14, back - 0.02, s * (w / 2) + 0.12, plinth + 0.4, back + 0.07, base);
  if (floors > 1) b.facade({ x0, x1, y0: gf + 0.14, z: zf, floors: floors - 1, fh, bays, wall, win, ww, wh: 0.74, frame, cornice });
  if (arcade) {
    const bw = w / bays, spring = gf - 0.55 - bw * 0.36, r = bw * 0.36;
    for (let i = 0; i <= bays; i++) column(b, x0 + i * bw + (i === 0 ? 0.2 : i === bays ? -0.2 : 0), 0.14, zf - 0.2, spring, 0.17, trim, 8);
    for (let i = 0; i < bays; i++) {
      const cx = x0 + (i + 0.5) * bw;
      spandrel(b, cx, spring + 0.14, zf - 0.02, r, gf + 0.14, wall, 8);
      for (const s of [-1, 1]) {
        const a = cx + s * r, c = cx + s * bw / 2;
        b.quad(V(Math.min(a, c), spring + 0.14, zf - 0.02), V(Math.max(a, c), spring + 0.14, zf - 0.02), V(Math.max(a, c), gf + 0.14, zf - 0.02), V(Math.min(a, c), gf + 0.14, zf - 0.02), wall);
      }
      arch(b, cx, spring + 0.14, zf - 0.02, r - 0.02, 0.14, 0.1, trim, { seg: 8 });
    }
    b.quad(V(x0, gf + 0.1, zf), V(x1, gf + 0.1, zf), V(x1, gf + 0.1, back), V(x0, gf + 0.1, back), wall);
    b.box(x0, gf + 0.02, zf - 0.05, x1, gf + 0.22, zf + 0.12, trim, { bottom: true });
    for (const s of [-1, 1]) b.quad(V(s * w / 2, 0.14, back), V(s * w / 2, 0.14, -d / 2), V(s * w / 2, gf + 0.14, -d / 2), V(s * w / 2, gf + 0.14, back), wall, { double: true });
  }
  // sides and back
  const sideFrom = arcade ? gf + 0.14 : 0.14;
  b.quad(V(x1, sideFrom, zf), V(x1, sideFrom, -d / 2), V(x1, H + 0.14, -d / 2), V(x1, H + 0.14, zf), wall);
  b.quad(V(x0, sideFrom, -d / 2), V(x0, sideFrom, zf), V(x0, H + 0.14, zf), V(x0, H + 0.14, -d / 2), wall);
  b.quad(V(x1, 0.14, -d / 2), V(x0, 0.14, -d / 2), V(x0, H + 0.14, -d / 2), V(x1, H + 0.14, -d / 2), wall);
  // windows on the end walls, so a house seen along the street is never a blank block
  for (let fl = floors === 1 ? 0 : 1; fl < floors; fl++) {
    const y = fl === 0 ? 1.1 : gf + 0.14 + (fl - 1) * fh + 0.75, wh2 = fl === 0 ? 1.4 : Math.min(2.2, fh * 0.55);
    for (const s of [-1, 1]) for (const zc of [-d * 0.26, d * 0.2]) {
      const x = s * (w / 2 + 0.025);
      b.quad(V(x, y, zc + s * 0.45), V(x, y, zc - s * 0.45), V(x, y + wh2, zc - s * 0.45), V(x, y + wh2, zc + s * 0.45), 'window');
      b.box(x - 0.07, y - 0.12, zc - 0.58, x + 0.07, y, zc + 0.58, trim);
      b.box(x - 0.05, y + wh2, zc - 0.55, x + 0.05, y + wh2 + 0.14, zc + 0.55, trim);
    }
  }
  if (roof === 'flat') {
    b.box(x0 - 0.12, H - 0.06, zf - 0.2, x1 + 0.12, H + 0.22, zf + 0.22, trim, { bottom: true });
    b.box(x0, H + 0.22, zf - 0.22, x1, H + 0.85, zf, wall);
    b.box(x0 - 0.05, H + 0.85, zf - 0.27, x1 + 0.05, H + 0.97, zf + 0.05, trim);
    for (const s of [-1, 1]) b.box(s * (w / 2) - 0.11, H + 0.14, -d / 2, s * (w / 2) + 0.11, H + 0.75, zf - 0.22, wall);
    b.box(x0, H + 0.14, -d / 2, x1, H + 0.2, zf - 0.2, 'concrete#8d8578');
    if (rnd() < 0.5) b.cyl(x0 + 1 + rnd() * (w - 2), H + 0.2, -d / 4, 0.55, 0.55, 1.0, pick(rnd, ['metal#8a8e92', 'paint#4a5a68', 'concrete#a8a094']), { seg: 10 });
  } else if (roof === 'gable') {
    b.gable(0, H + 0.14, 0, w, d, d * 0.22, tile, { over: 0.55, wall });
  } else if (roof === 'hip') {
    b.hip(0, H + 0.14, 0, w, d, d * 0.24, tile, { over: 0.55 });
  }
  for (const f of balcony) {
    const y = gf + 0.14 + (f - 1) * fh, mat = balconyWood || trim, out = balconyWood ? 0.75 : 0.85;
    b.box(x0 + 0.35, y - 0.14, zf, x1 - 0.35, y, zf + out, mat, { bottom: true });
    for (let x = x0 + 0.6; x <= x1 - 0.55; x += (w - 1.2) / 3) b.beam(V(x, y - 0.55, zf + 0.04), V(x, y - 0.14, zf + out - 0.15), 0.1, mat);
    const gap = balconyWood ? 0.2 : 0.17;
    b.railing(V(x0 + 0.38, y, zf + out - 0.05), V(x1 - 0.38, y, zf + out - 0.05), 0.95, balconyWood || rail, { gap, post: balconyWood ? 0.07 : 0.028 });
    for (const s of [-1, 1]) b.railing(V(s * (w / 2 - 0.38), y, zf), V(s * (w / 2 - 0.38), y, zf + out - 0.05), 0.95, balconyWood || rail, { gap: 0.3, post: 0.03 });
    for (let k = 0; k < pots; k++) pot(b, rnd, x0 + 0.8 + rnd() * (w - 1.6), y, zf + out - 0.3, { r: 0.13, bloom });
  }
  if (grille && floors > 0) {
    const bw = w / bays;
    for (let i = 0; i < bays; i++) {
      if (i === door) continue;
      const cx = x0 + (i + 0.5) * bw, gw = bw * ww + 0.2;
      for (let q = 0; q <= 6; q++) b.beam(V(cx - gw / 2 + (gw * q) / 6, 0.9, back + 0.14), V(cx - gw / 2 + (gw * q) / 6, gf * 0.82, back + 0.14), 0.025, rail);
      for (const y of [0.9, gf * 0.82]) b.beam(V(cx - gw / 2, y, back + 0.14), V(cx + gw / 2, y, back + 0.14), 0.04, rail);
    }
  }
  if (sign) {
    const sw = Math.min(w * 0.55, sign.w);
    b.sign(sign, 0, gf - 0.18, (arcade ? zf : back) + 0.16, { width: sw, back: false });
  }
}

// Houses along a side in fixed slots, so neighbouring chunks agree. `names` are parts.
function row(f, side, names, { d, slot = 8, width = 7.6, chance = 1, jitter = 0.1, scaleY = [1, 1], seed = 0, face = 'road', y, from = 0, to = 1e9, sink = 0, colors } = {}) {
  for (let s = Math.ceil(f.s0 / slot) * slot + slot / 2; s < f.s0 + f.length + slot / 2; s += slot) {
    if (s >= f.s0 + f.length || s < from || s > to) continue;
    const k = hash(s * 0.37 + side * 11.3 + seed);
    if (hash(k * 71.3 + 2) > chance) continue;
    const half = width / 2;
    if (!f.free(s, side * d, half) || !f.free(s - half, side * d, 0.5) || !f.free(s + half, side * d, 0.5)) continue;
    const name = names[Math.floor(hash(k * 13.7 + 5) * names.length) % names.length];
    const sy = lerp(scaleY[0], scaleY[1], hash(k * 31.1));
    f.put(name, s, side * (d + (hash(k * 5.1) - 0.5) * jitter), { face, scale: [slot / width, sy, 1], y: y === 'road' ? f.roadY(s) + 0.1 : y, sink, color: colors && colors[Math.floor(hash(k * 3.3) * colors.length)] });
  }
}

/* ================================ movers ================================ */
// meshes of parts that drift, sail or swing while their set piece is alive
// list: [{ part, s, d, y, rot, scale, step: (t, o, frame) }]
const partOf = (parts, name) => { const p = parts[name]; return Array.isArray(p) ? p : [p.geometry, p.material]; };
function movers(f, parts, list) {
  const all = list.map((it) => {
    const [geometry, material] = partOf(parts, it.part);
    const m = new THREE.Mesh(geometry, material);
    m.castShadow = true;
    f.add(m, it.s, it.d, { y: it.y, rot: it.rot || 0, face: it.face });
    if (it.scale) m.scale.setScalar(it.scale);
    return { m, at: m.position.clone(), ry: m.rotation.y, step: it.step };
  });
  return {
    update(frame) {
      for (const o of all) o.step?.(frame.t, o, frame);
    },
  };
}
const bob = (amp = 0.1, speed = 0.8, seed = 0) => (t, o) => {
  o.m.position.y = o.at.y + Math.sin(t * speed + seed) * amp;
  o.m.rotation.z = Math.sin(t * speed * 0.7 + seed) * 0.04;
};
// to and fro along the model's own length axis
const cruise = (len, speed, phase = 0) => (t, o) => {
  const u = ((t * speed) / len + phase) % 2, k = u < 1 ? u : 2 - u;
  o.m.position.x = o.at.x + Math.sin(o.ry) * (k - 0.5) * len;
  o.m.position.z = o.at.z + Math.cos(o.ry) * (k - 0.5) * len;
  o.m.position.y = o.at.y + Math.sin(t * 0.8 + phase * 9) * 0.08;
  o.m.rotation.y = o.ry + (u < 1 ? 0 : Math.PI);
};

/* ================================ road vehicles ================================ */
// vehicle parts: front = -z, as car.js
function wheel(b, x, y, z, r, w, { tyre = 'paint#17181a', hub = 'metal#c8ccd0', white = false } = {}) {
  const side = Math.sign(x) || 1;
  const ring = (q, x0, x1, mat) => limb(b, V(x0, y, z), V(x1, y, z), q, q, mat, 14);
  ring(r, x - w / 2, x + w / 2, tyre);
  const face = x + side * (w / 2 + 0.005);
  const disc = (q, mat, off) => {
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * TAU, c = ((i + 1) / 14) * TAU, X = face + side * off;
      const p = V(X, y + Math.sin(a) * q, z + Math.cos(a) * q), s = V(X, y + Math.sin(c) * q, z + Math.cos(c) * q), o = V(X, y, z);
      if (side > 0) b.tri(o, s, p, mat); else b.tri(o, p, s, mat);
    }
  };
  disc(r, tyre, 0);
  if (white) disc(r * 0.72, 'paint#ecebe4', 0.004);
  disc(r * 0.5, hub, 0.008);
  disc(r * 0.14, 'metal#8a8e94', 0.012);
}

// a donkey with its load, or (horse: true) a horse: short ears, full tail, no load
function donkey(b, { coat = '#7a6a5c', horse = false } = {}) {
  const m = `fabric${coat}`, dark = 'fabric#2a221c', pale = 'fabric#d8ccbc';
  tube(b, [V(0, 0.95, -0.62), V(0, 1.0, -0.3), V(0, 0.95, 0.2), V(0, 1.02, 0.55)], 0.24, 0.27, m, 10);
  ball(b, 0, 0.95, -0.58, 0.27, m); ball(b, 0, 1.0, 0.5, 0.28, m);
  tube(b, [V(0, 1.1, 0.55), V(0, 1.42, 0.85), V(0, 1.55, 0.98)], 0.17, 0.11, m, 9);
  tube(b, [V(0, 1.56, 0.95), V(0, 1.45, 1.22), V(0, 1.33, 1.38)], 0.13, 0.08, m, 9);
  ball(b, 0, 1.32, 1.4, 0.082, pale);
  for (const s of [-1, 1]) {
    tube(b, horse ? [V(s * 0.08, 1.66, 0.96), V(s * 0.1, 1.8, 0.95)] : [V(s * 0.08, 1.66, 0.96), V(s * 0.14, 1.88, 0.92), V(s * 0.16, 2.0, 0.9)], 0.05, 0.015, m, 6);
    ball(b, s * 0.09, 1.55, 1.12, 0.022, dark, { seg: 6, steps: 3 });
    for (const z of [-0.55, 0.48]) {
      tube(b, [V(s * 0.17, 0.9, z), V(s * 0.18, 0.45, z + 0.04), V(s * 0.18, 0.06, z)], 0.085, 0.045, m, 7);
      b.cyl(s * 0.18, 0, z, 0.06, 0.05, 0.09, dark, { seg: 7 });
    }
    if (horse) continue;
    b.box(s * 0.3 - 0.14, 0.78, -0.42, s * 0.3 + 0.14, 0.95, 0.12, 'wood#8a6a44');
    for (const z of [-0.3, 0.0]) b.lathe(s * 0.34, 0.95, z, [[0.07, 0], [0.14, 0.1], [0.12, 0.24], [0.05, 0.3], [0.065, 0.36]], 'paint#a8522a', { seg: 9 });
  }
  for (let i = 0; i < 12; i++) b.blade(V(0, 1.3 + i * 0.03, 0.62 + i * 0.03), V(0, 1.34 + i * 0.03, 0.68 + i * 0.03), V(0, 1.45 + i * 0.03, 0.56 + i * 0.03), dark);
  tube(b, [V(0, 1.05, -0.82), V(0, 0.75, -0.96), V(0, 0.45, -0.95)], 0.035, 0.05, dark, 5);
  if (horse) tube(b, [V(0, 1.0, -0.9), V(0, 0.6, -1.06), V(0, 0.3, -1.0)], 0.09, 0.03, dark, 7);
}

