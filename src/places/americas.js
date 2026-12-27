// DESTINATION PACK: the Americas. Havana's Malecón, Guanajuato at Día de Muertos, Rio de Janeiro,
// the Sacred Valley of Peru, the Canadian Rockies, Patagonia and New York in autumn. Every building,
// plant, vehicle, craft and sign below belongs to its own place; the reason for each set piece is
// recorded in that place's `authentic`.
import * as THREE from 'three';
import { mergeGeometries, toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { vehiclePart, buildWheel } from '../vehicles.js';
import * as terrain from './terrain.js';
import { standIn } from '../vegetation.js';
import { WONDERS } from '../wonders.js';
import { figure, hug, cloth as drape, strap, prewarm, adopt } from '../animals.js';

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
  for (let fl = arcade ? 1 : 0; fl < floors; fl++) {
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
function donkey(b, { coat = '#7a6a5c', horse = false, still = false } = {}) {
  const kind = horse ? 'horse' : 'donkey';
  const look = { coat: horse ? [coat, '#1c1410', '#d8d0c0'] : [coat, '#241b15', '#cdc2b2'], scale: horse ? 0.86 : 1 };
  const h = hug(kind, look), leather = 'fabric#3a2416';
  figure(b, kind, { ...look, still: still || !horse });
  // headstall: the noseband and cheek pieces
  const [ny, nz, ey, ez] = horse ? [1.56, 1.29, 1.8, 1.08] : [1.19, 1.065, 1.42, 0.88];
  strap(b, h.loop(V(0, ny, nz), V(0, -0.72, 0.62), 16, 0.008, 0.45).slice(0, -1), 0.024, leather, { closed: true });
  for (const s of [-1, 1]) strap(b, [0, 0.33, 0.66, 1].map((u) => { const y = (ny + (ey - ny) * u) * look.scale, z = (nz - 0.03 + (ez - nz) * u) * look.scale; return V(h.flank(z, y, s) + s * 0.007, y, z); }), 0.02, leather);
  if (horse) return;
  // blanket, girth and the pair of panniers with their water jars
  drape(b, h, { z0: -0.34, z1: 0.18, a: 1.6, mat: 'fabric#8a3a2a', trim: 'fabric#e0c070', rows: 4, cols: 12 });
  strap(b, h.ring(-0.06, -3.0, 3.0, 20, 0.024), 0.05, leather);
  for (const s of [-1, 1]) {
    b.box(s * 0.34 - 0.12, 0.74, -0.4, s * 0.34 + 0.12, 0.92, 0.12, 'wood#8a6a44');
    for (const z of [-0.28, 0.0]) b.lathe(s * 0.36, 0.92, z, [[0.06, 0], [0.12, 0.09], [0.105, 0.22], [0.045, 0.27], [0.058, 0.33]], 'paint#a8522a', { seg: 9 });
    b.beam(V(s * 0.3, 0.9, -0.14), V(s * 0.02, h.top(-0.14) + 0.02, -0.14), 0.03, leather);
  }
}



/* =====================================================================================
   LA HABANA, CUBA. East along the Malecón with the sea on the left, past the mouth of the bay and
   the Morro lighthouse, up the Paseo del Prado, by the Capitolio and into the old town.
   ===================================================================================== */
const HV_PASTEL = ['#e9a98c', '#7fc3bd', '#f0cf7a', '#a9c6df', '#eadfc4', '#d98f8f', '#a9cf9c', '#c9a6cf'];

// a lofted body: stations [z, half width, bottom, top], rounded in cross-section
function loft(b, stations, mat, { round = 0.16 } = {}) {
  const ring = ([z, w, y0, y1]) => {
    const r = Math.min(round, w * 0.5, (y1 - y0) * 0.45);
    const half = [[0, y0], [w - r, y0], [w - r * 0.25, y0 + r * 0.35], [w, y0 + r], [w, y1 - r], [w - r * 0.3, y1 - r * 0.3], [w - r, y1], [w * 0.4, y1 + r * 0.18], [0, y1 + r * 0.22]];
    return [...half, ...half.slice(1, -1).reverse().map(([x, y]) => [-x, y])].map(([x, y]) => V(x, y, z));
  };
  const rings = stations.map(ring), n = rings[0].length;
  const pos = [];
  const push = (a, c, d) => pos.push(a.x, a.y, a.z, c.x, c.y, c.z, d.x, d.y, d.z);
  for (let i = 0; i < rings.length - 1; i++) {
    const a = rings[i], c = rings[i + 1];
    for (let j = 0; j < n; j++) {
      const k = (j + 1) % n;
      push(a[j], a[k], c[k]); push(a[j], c[k], c[j]);
    }
  }
  for (const [end, dir] of [[0, -1], [rings.length - 1, 1]]) {
    const r = rings[end], mid = V(0, (stations[end][2] + stations[end][3]) / 2, stations[end][0]);
    for (let j = 0; j < n; j++) {
      const k = (j + 1) % n;
      if (dir < 0) push(mid, r[k], r[j]); else push(mid, r[j], r[k]);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  b.mesh(g, mat);
  g.dispose();
}

// An American sedan of the 1950s, the Cuban "almendrón": rounded body, chrome grille and bumpers,
// tail fins, white-wall tyres, often two-tone. Front = -z. `open` = convertible with the hood down.
function classicCar(b, { body = '#3fb8b0', second = '#f2efe4', open = false, fins = 0.28, seats = '#e8e0d0' } = {}) {
  const paint = { l: 'paint', c: body, rough: 0.22, metal: 0.35 };
  const two = { l: 'paint', c: second, rough: 0.25, metal: 0.25 };
  const chrome = { l: 'metal', c: '#e4e8ec', rough: 0.16, metal: 0.95 };
  const glass = { l: 'glass', c: '#6d8496', rough: 0.05, metal: 0.6 };
  // main body with long bonnet and boot
  loft(b, [[-2.55, 0.7, 0.5, 0.82], [-2.42, 0.9, 0.42, 0.96], [-1.8, 0.97, 0.38, 1.03], [-0.85, 0.97, 0.36, 1.02], [0.0, 0.98, 0.36, 0.98], [1.05, 0.98, 0.36, 1.02], [1.9, 0.96, 0.4, 1.0], [2.45, 0.88, 0.48, 0.9], [2.55, 0.74, 0.55, 0.82]], paint);
  // rounded front wings with the headlamps
  for (const s of [-1, 1]) {
    tube(b, [V(s * 0.76, 0.9, -2.45), V(s * 0.8, 0.97, -1.7), V(s * 0.82, 0.94, -0.8)], 0.19, 0.09, paint, 9);
    ball(b, s * 0.74, 0.86, -2.48, 0.13, { l: 'glass', c: '#fff6da', glow: 2.0, glowColor: '#fff0c8' }, { seg: 10, steps: 6 });
    // fins and tail lamps
    for (let i = 0; i < 6; i++) {
      const z0 = 1.2 + i * 0.23, z1 = z0 + 0.23, h0 = fins * Math.pow(i / 6, 1.6), h1 = fins * Math.pow((i + 1) / 6, 1.6);
      b.quad(V(s * 0.93, 0.94, z0), V(s * 0.93, 0.94, z1), V(s * 0.9, 1.0 + h1, z1), V(s * 0.9, 1.0 + h0, z0), two, { double: true });
      b.beam(V(s * 0.9, 1.0 + h0, z0), V(s * 0.9, 1.0 + h1, z1), 0.035, chrome);
    }
    ball(b, s * 0.86, 0.98, 2.52, 0.09, { l: 'glass', c: '#c81a12', glow: 1.4, glowColor: '#ff2a18' }, { seg: 8, steps: 4 });
    // chrome side spear and two-tone flash
    b.box(s * 0.975 - 0.012, 0.74, -1.9, s * 0.975 + 0.012, 0.79, 2.3, chrome);
    b.box(s * 0.972 - 0.008, 0.6, 0.3, s * 0.972 + 0.008, 0.74, 2.3, two);
    // wheel arches and wheels
    for (const z of [-1.68, 1.55]) {
      for (let i = 0; i < 8; i++) {
        const a0 = (i / 8) * Math.PI, a1 = ((i + 1) / 8) * Math.PI;
        const p = V(s * 0.99, 0.36 + Math.sin(a0) * 0.45, z + Math.cos(a0) * 0.45), q = V(s * 0.99, 0.36 + Math.sin(a1) * 0.45, z + Math.cos(a1) * 0.45);
        b.blade(V(s * 0.985, 0.36, z), p, q, 'paint#0c0c0e');
        b.beam(p, q, 0.03, chrome);
      }
      wheel(b, s * 0.93, 0.34, z, 0.34, 0.2, { white: true, hub: 'metal#dfe4ea' });
    }
    b.box(s * 0.99 - 0.02, 0.98, -0.45, s * 0.99 + 0.02, 1.0, -0.1, chrome); // door handle line
    b.beam(V(s * 0.93, 1.05, -0.75), V(s * 1.08, 1.12, -0.72), 0.02, chrome); // mirror stalk
    ball(b, s * 1.1, 1.14, -0.72, 0.055, chrome, { seg: 7, steps: 4 });
  }
  // grille, bumpers, plate
  b.box(-0.55, 0.55, -2.6, 0.55, 0.8, -2.54, 'metal#2a2c30');
  for (let i = 0; i < 9; i++) b.box(-0.52 + i * 0.13 - 0.012, 0.56, -2.625, -0.52 + i * 0.13 + 0.012, 0.79, -2.6, chrome);
  b.box(-0.58, 0.8, -2.63, 0.58, 0.83, -2.55, chrome);
  for (const z of [-2.64, 2.6]) {
    tube(b, [V(-0.95, 0.47, z * 0.95), V(-0.7, 0.46, z), V(0.7, 0.46, z), V(0.95, 0.47, z * 0.95)], 0.08, 0.08, chrome, 8);
    for (const x of [-0.4, 0.4]) ball(b, x, 0.47, z + Math.sign(z) * 0.06, 0.085, chrome, { seg: 8, steps: 4 });
  }
  b.box(-0.2, 0.58, 2.56, 0.2, 0.72, 2.585, 'paint#e8d860');
  // windscreen
  const ws = open ? 1.38 : 1.52;
  b.quad(V(-0.83, 1.02, -0.78), V(0.83, 1.02, -0.78), V(0.74, ws, -0.45), V(-0.74, ws, -0.45), glass, { double: true });
  for (const s of [-1, 1]) b.beam(V(s * 0.84, 1.02, -0.79), V(s * 0.75, ws, -0.45), 0.045, chrome);
  b.beam(V(-0.75, ws, -0.45), V(0.75, ws, -0.45), 0.045, chrome);
  if (open) {
    for (const z of [0.05, 0.95]) {
      b.box(-0.78, 0.72, z - 0.25, 0.78, 1.04, z + 0.2, `fabric${seats}`);
      b.box(-0.78, 1.0, z + 0.14, 0.78, 1.3, z + 0.3, `fabric${seats}`);
    }
    tube(b, [V(-0.86, 1.04, 1.35), V(-0.6, 1.13, 1.55), V(0.6, 1.13, 1.55), V(0.86, 1.04, 1.35)], 0.13, 0.13, `fabric${second}`, 8);
    const wheelAt = V(-0.42, 1.05, -0.4);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU, c = ((i + 1) / 12) * TAU;
      b.beam(wheelAt.clone().add(V(Math.cos(a) * 0.19, Math.sin(a) * 0.19, 0)), wheelAt.clone().add(V(Math.cos(c) * 0.19, Math.sin(c) * 0.19, 0)), 0.03, 'paint#e8e0d0');
    }
  } else {
    // side glass, pillars and a rounded roof
    for (const s of [-1, 1]) {
      b.quad(V(s * 0.86, 1.02, -0.74), V(s * 0.86, 1.02, 1.28), V(s * 0.76, 1.48, 0.95), V(s * 0.76, 1.5, -0.42), glass, { double: true });
      for (const [z0, z1] of [[0.18, 0.2], [1.3, 0.96]]) b.beam(V(s * 0.865, 1.02, z0), V(s * 0.765, 1.49, z1), 0.08, paint);
      b.beam(V(s * 0.87, 1.02, -0.74), V(s * 0.87, 1.02, 1.3), 0.035, chrome);
    }
    b.quad(V(0.82, 1.0, 1.42), V(-0.82, 1.0, 1.42), V(-0.72, 1.46, 0.98), V(0.72, 1.46, 0.98), glass, { double: true });
    loft(b, [[-0.5, 0.7, 1.46, 1.52], [-0.3, 0.77, 1.47, 1.6], [0.3, 0.78, 1.47, 1.63], [0.85, 0.77, 1.46, 1.59], [1.05, 0.7, 1.44, 1.5]], two, { round: 0.1 });
  }
}

// the egg-shaped yellow "coco taxi" of Havana, three wheels
function cocoTaxi(b) {
  const yellow = { l: 'paint', c: '#f5c115', rough: 0.3, metal: 0.2 };
  const seg = 16;
  // shell: a sphere open towards the front above the waist
  for (let j = 0; j < 8; j++) {
    for (let i = 0; i < seg; i++) {
      const P = (ii, jj) => {
        const a = (ii / seg) * TAU, e = -0.55 + (jj / 8) * 1.95;
        return V(Math.sin(a) * Math.cos(e) * 0.82, 1.12 + Math.sin(e) * 0.92, 0.2 + Math.cos(a) * Math.cos(e) * 0.95);
      };
      const a = ((i + 0.5) / seg) * TAU, open = Math.cos(a) < -0.45 && j > 2 && j < 7;
      if (!open) b.quad(P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1), yellow, { double: true });
    }
  }
  b.box(-0.55, 0.62, 0.15, 0.55, 0.78, 0.7, 'fabric#1c1c1e');
  b.box(-0.55, 0.75, 0.66, 0.55, 1.25, 0.8, 'fabric#1c1c1e');
  b.box(-0.22, 0.7, -0.55, 0.22, 0.8, -0.2, 'fabric#1c1c1e');
  tube(b, [V(0, 0.3, -1.05), V(0, 0.85, -0.85), V(0, 1.15, -0.7)], 0.04, 0.035, 'metal#3a3c40', 6);
  b.beam(V(-0.35, 1.15, -0.7), V(0.35, 1.15, -0.7), 0.04, 'metal#3a3c40');
  b.box(-0.3, 0.45, -1.12, 0.3, 0.72, -0.9, yellow);
  ball(b, 0, 0.72, -1.15, 0.09, { l: 'glass', c: '#fff6da', glow: 1.8 }, { seg: 8, steps: 4 });
  wheel(b, 0.001, 0.26, -1.05, 0.26, 0.11);
  for (const s of [-1, 1]) wheel(b, s * 0.66, 0.26, 0.55, 0.26, 0.13);
}
// bicitaxi: pedal cab with a two-seat bench under a canopy
function biciTaxi(b) {
  const frame = 'metal#2f5a8a';
  wheel(b, 0.001, 0.34, -1.15, 0.34, 0.05, { hub: 'metal#9aa0a6' });
  for (const s of [-1, 1]) wheel(b, s * 0.6, 0.34, 0.62, 0.34, 0.06, { hub: 'metal#9aa0a6' });
  b.beam(V(0, 0.34, -1.15), V(0, 1.02, -0.92), 0.05, frame);
  b.beam(V(0, 1.02, -0.92), V(0, 0.55, -0.3), 0.05, frame);
  b.beam(V(0, 0.55, -0.3), V(0, 0.5, 0.4), 0.06, frame);
  b.beam(V(0, 0.55, -0.3), V(0, 0.92, -0.22), 0.05, frame);
  b.box(-0.1, 0.92, -0.34, 0.1, 0.98, -0.1, 'paint#1a1a1c');
  b.beam(V(-0.28, 1.08, -0.92), V(0.28, 1.08, -0.92), 0.035, frame);
  b.box(-0.6, 0.5, 0.25, 0.6, 0.62, 0.95, 'wood#8a5a34', { bottom: true });
  b.box(-0.55, 0.62, 0.35, 0.55, 0.74, 0.85, 'fabric#a8281e');
  b.box(-0.55, 0.7, 0.84, 0.55, 1.2, 0.98, 'fabric#a8281e');
  for (const s of [-1, 1]) for (const [z, y] of [[0.22, 1.95], [1.0, 2.0]]) b.beam(V(s * 0.6, 0.55, z), V(s * 0.6, y, z), 0.035, frame);
  b.quad(V(-0.68, 1.95, 0.1), V(0.68, 1.95, 0.1), V(0.68, 2.04, 1.12), V(-0.68, 2.04, 1.12), 'fabric#1f6a9a', { double: true });
  b.quad(V(-0.68, 1.82, 0.1), V(0.68, 1.82, 0.1), V(0.68, 1.95, 0.1), V(-0.68, 1.95, 0.1), 'fabric#f0ead8', { double: true });
}

// a Malecón building: arcade below, three worn pastel storeys, salt-eaten patches
function hvMalecon(b, kit, i, sign) {
  const rnd = kit.rng(100 + i), wall = `plaster${HV_PASTEL[i]}`, floors = 3 + (i % 3 === 0 ? 1 : 0), w = 9.4, d = 9, gf = 4.1, fh = 3.5;
  const H = gf + (floors - 1) * fh;
  house(b, rnd, {
    w, d, floors, gf, fh, wall, trim: i % 2 ? 'plaster#efe8d8' : 'plaster#d9cdb4', bays: 3, arcade: true,
    win: ['shutters#3c7a70', 'shutters#2f5c7c', 'shutters#6a4a34', 'shutters#47705a', 'shutters#5c4030', 'shutters#35708a'][i % 6],
    frame: 'plaster#efe9da', door: 1, doorFill: 'door#6a5236', balcony: i % 2 ? [1, 2] : [1], wh: 0.74, ww: 0.52, sign,
  });
  const zf = d / 2;
  for (let k = 0; k <= 3; k++) {
    const x = -w / 2 + (k * w) / 3 + (k === 0 ? 0.16 : k === 3 ? -0.16 : 0);
    b.box(x - 0.13, gf + 0.24, zf - 0.01, x + 0.13, H - 0.08, zf + 0.06, i % 2 ? 'plaster#efe8d8' : 'plaster#d9cdb4');
  }
  // plaster fallen away to brick and patched render, where the sea spray hits hardest
  for (let k = 0; k < 9; k++) {
    const bay = (rnd() * 4) | 0, x = -w / 2 + (bay * w) / 3 + (bay === 0 ? 0.3 : bay === 3 ? -0.3 : 0) + (rnd() - 0.5) * 0.25, y = gf + rnd() * (H - gf - 0.8);
    const pw = 0.25 + rnd() * 0.5, ph = 0.2 + rnd() * 0.9, m = rnd() < 0.4 ? 'brick#b98a70' : rnd() < 0.5 ? 'plaster#a89c8c' : 'concrete#b8ac98';
    b.quad(V(x - pw / 2, y, zf + 0.075), V(x + pw / 2, y + 0.06, zf + 0.075), V(x + pw * 0.3, y + ph, zf + 0.075), V(x - pw * 0.4, y + ph * 0.85, zf + 0.075), m);
  }
  if (i % 3 === 0) { // washing hung on a balcony
    for (let k = 0; k < 5; k++) {
      const x = -2.6 + k * 1.1, y = gf + 0.15 + fh, c = pick(rnd, ['#e8e8e0', '#2a6ab0', '#c8382c', '#e8c030', '#3a8a5a']);
      b.quad(V(x, y + 0.2, zf + 0.9), V(x + 0.55, y + 0.2, zf + 0.9), V(x + 0.52, y + 0.95, zf + 0.9), V(x + 0.03, y + 0.95, zf + 0.9), `fabric${c}`, { double: true });
    }
  }
}
// Habana Vieja: tall colonial house with wooden window grilles and iron balconies
function hvVieja(b, kit, i, sign) {
  const rnd = kit.rng(140 + i);
  const walls = ['plaster#e8b04c', 'plaster#3f9a9a', 'plaster#e6d9b8', 'plaster#c9654a', 'plaster#7aa3c8', 'plaster#d9a0a0'];
  house(b, rnd, {
    w: 8, d: 8, floors: i % 3 === 2 ? 3 : 2, gf: 4.6, fh: 4, wall: walls[i], trim: 'plaster#f2ecdc', bays: 3, win: 'shutters#2f6a7a', door: 1,
    doorFill: i % 2 ? 'door#3a5a6a' : 'door#7a4222', balcony: [1], roof: i % 2 ? 'gable' : 'flat', tile: 'tile#b8684a', grille: true, ww: 0.6, wh: 0.78,
    frame: i % 2 ? 'wood#4a6a74' : 'wood#7a5434', sign, pots: 2, bloom: 'fabric#d8287a',
  });
  if (i === 1 || i === 4) creeper(b, rnd, 2.2, 8.6, 4.15, 2.6, 4, 340, ['fabric#d8247c', 'fabric#ee4a93']);
  lampBracket(b, -3.6, 3.3, 4.05);
}
function lampBracket(b, x, y, z) {
  b.beam(V(x, y, z), V(x, y + 0.12, z + 0.55), 0.035, 'metal#1e2224');
  b.cyl(x, y - 0.28, z + 0.55, 0.07, 0.13, 0.32, { l: 'glass', c: '#fff0d0', glow: 2.4, glowColor: '#ffc878' }, { seg: 6 });
  b.cyl(x, y + 0.04, z + 0.55, 0.17, 0.02, 0.12, 'metal#1e2224', { seg: 6 });
}
// a Vedado mansion: portico of columns over a front porch, iron fence and garden wall
function hvMansion(b, kit, i) {
  const rnd = kit.rng(170 + i), wall = ['plaster#e9dfc6', 'plaster#d9e2da', 'plaster#efd9b8'][i], white = 'plaster#f4f0e4';
  const w = 11, H = i === 1 ? 4.6 : 8.2;
  b.box(-w / 2, -3, -4, w / 2, 1.0, 3, 'stone#a89e8c');
  b.facade({ x0: -w / 2, x1: w / 2, y0: 1.0, z: 2, floors: H > 6 ? 2 : 1, fh: H > 6 ? 3.6 : 3.8, bays: 5, wall, win: 'shutters#4a7a6a', frame: white, door: 2, doorFill: 'door#6a4a2c', ww: 0.5, wh: 0.72 });
  const top = 1.0 + (H > 6 ? 7.2 : 3.8);
  for (const s of [-1, 1]) b.quad(V(s * w / 2, 1, s * 2), V(s * w / 2, 1, -s * 4), V(s * w / 2, top, -s * 4), V(s * w / 2, top, s * 2), wall);
  b.quad(V(w / 2, 1, -4), V(-w / 2, 1, -4), V(-w / 2, top, -4), V(w / 2, top, -4), wall);
  b.box(-w / 2 - 0.2, top, -4.2, w / 2 + 0.2, top + 0.3, 4.2, white, { bottom: true });
  for (let x = -w / 2; x <= w / 2 + 0.01; x += w / 22) b.lathe(x, top + 0.3, 4.0, [[0.09, 0], [0.05, 0.15], [0.11, 0.32], [0.06, 0.55], [0.08, 0.62]], white, { seg: 6 });
  b.box(-w / 2 - 0.1, top + 0.92, 3.88, w / 2 + 0.1, top + 1.06, 4.12, white);
  for (let k = 0; k <= 5; k++) column(b, -w / 2 + 0.4 + (k * (w - 0.8)) / 5, 1.0, 3.8, top - 1.0, 0.24, white, 10);
  for (let k = 0; k < 5; k++) b.box(-1.6 - k * 0.1, 1.0 - (k + 1) * 0.2, 3 + k * 0.3, 1.6 + k * 0.1, 1.0 - k * 0.2, 3.3 + k * 0.3, 'stone#b8ae9c');
  for (const s of [-1, 1]) {
    b.box(s * 2.2, -1, 7.1, s * 6, 0.6, 7.4, 'plaster#d8cdb4');
    for (let x = 2.3; x < 6; x += 0.22) b.beam(V(s * x, 0.6, 7.25), V(s * x, 1.55, 7.25), 0.028, 'metal#24282a');
    b.beam(V(s * 2.2, 1.45, 7.25), V(s * 6, 1.45, 7.25), 0.05, 'metal#24282a');
    b.box(s * 2.0 - 0.22, -1, 7.0, s * 2.0 + 0.22, 1.8, 7.5, white);
    ball(b, s * 2.0, 2.0, 7.25, 0.2, white, { seg: 8, steps: 5 });
    for (let k = 0; k < 3; k++) pot(b, rnd, s * (1.8 + k * 1.3), 1.0, 3.3, { r: 0.22, body: 'paint#b86a48' });
  }
  creeper(b, rnd, -4.4, top, 4.15, 2.4, 3.6, 260, ['fabric#d8247c', 'fabric#ee4a93']);
}
// one 8 m length of the Malecón sea wall (top at +0.62 above the road); origin at road height
function hvSeawall(b) {
  b.box(-0.45, -4.6, -4.02, 0.45, 0.5, 4.02, 'concrete#a69c8a', { top: false });
  b.box(-0.52, 0.5, -4.02, 0.52, 0.66, 4.02, 'stone#b3aa96');
  for (const z of [-2.7, 0, 2.7]) b.box(-0.455, -0.1, z - 0.03, 0.455, 0.5, z + 0.03, 'concrete#8a8274', { top: false });
}

function lion(b) {
  const bronze = { l: 'metal', c: '#4e4636', rough: 0.45, metal: 0.8 };
  b.box(-0.65, 0, -1.25, 0.65, 0.18, 1.25, 'marble#d8d2c6');
  b.box(-0.55, 0.18, -1.12, 0.55, 1.1, 1.12, 'marble#cbc4b4');
  b.box(-0.68, 1.1, -1.28, 0.68, 1.25, 1.28, 'marble#d8d2c6');
  const y = 1.25;
  tube(b, [V(0, y + 0.72, -0.75), V(0, y + 0.82, -0.3), V(0, y + 0.86, 0.25), V(0, y + 1.0, 0.55)], 0.28, 0.36, bronze, 10);
  ball(b, 0, y + 0.82, -0.68, 0.33, bronze);
  ball(b, 0, y + 1.0, 0.5, 0.42, bronze);
  tube(b, [V(0, y + 1.05, 0.5), V(0, y + 1.42, 0.82)], 0.33, 0.24, bronze, 10);
  ball(b, 0, y + 1.45, 0.82, 0.34, bronze);
  for (let i = 0; i < 90; i++) {
    const a = (i * 2.4) % TAU, e = -0.9 + ((i * 0.618) % 1) * 2.1;
    const p = V(Math.cos(a) * Math.cos(e) * 0.36, y + 1.38 + Math.sin(e) * 0.38, 0.72 + Math.sin(a) * Math.cos(e) * 0.3);
    card(b, p.clone().add(V(0.09, 0, 0)), p.clone().add(V(-0.09, 0, 0)), p.clone().add(V((p.x) * 0.35, -0.2, -0.12)), bronze, V(p.x, 0.3, 0.6).normalize());
  }
  ball(b, 0, y + 1.38, 1.13, 0.17, bronze, { seg: 8, steps: 5 });
  ball(b, 0, y + 1.3, 1.2, 0.09, bronze, { seg: 7, steps: 4 });
  for (const s of [-1, 1]) {
    ball(b, s * 0.22, y + 1.72, 0.8, 0.09, bronze, { seg: 7, steps: 4 });
    tube(b, [V(s * 0.24, y + 0.95, 0.55), V(s * 0.26, y + 0.45, 0.72), V(s * 0.26, y + 0.08, 0.82)], 0.14, 0.09, bronze, 8);
    ball(b, s * 0.26, y + 0.07, 0.9, 0.12, bronze, { seg: 8, steps: 4, sy: 0.6 });
    tube(b, [V(s * 0.24, y + 0.82, -0.68), V(s * 0.3, y + 0.4, -0.52), V(s * 0.28, y + 0.08, -0.72)], 0.19, 0.08, bronze, 8);
    ball(b, s * 0.28, y + 0.07, -0.65, 0.11, bronze, { seg: 8, steps: 4, sy: 0.6 });
  }
  tube(b, [V(0, y + 0.85, -0.9), V(0.25, y + 0.4, -1.1), V(0.45, y + 0.15, -0.85), V(0.55, y + 0.14, -0.4)], 0.06, 0.04, bronze, 6);
}

// an easel with a painted canvas
function easel(b, region) {
  for (const x of [-0.45, 0.45]) b.beam(V(x, 0, 0.05), V(x * 0.25, 1.95, -0.1), 0.045, 'wood#8a6a44');
  b.beam(V(0, 0, -0.65), V(0, 1.85, -0.12), 0.045, 'wood#8a6a44');
  b.box(-0.55, 0.68, -0.02, 0.55, 0.74, 0.08, 'wood#8a6a44');
  b.sign(region, 0, 1.2, 0.02, { width: 0.98, edge: 'wood#d8c8a8' });
}

function hvCapitolio(b) {
  const stone = 'stone#d9d0bc', trim = 'plaster#e8e0cc', dome = { l: 'stone', c: '#d8cbae' }, bronze = { l: 'metal', c: '#c8a44a', metal: 0.9, rough: 0.3 };
  // wings with colonnades over a raised terrace
  b.box(-44, -3, -12, 44, 3, 12, stone);
  for (let k = 0; k < 14; k++) b.box(-9 - k * 0.1, 3 - (k + 1) * 0.22, 12 + k * 0.55, 9 + k * 0.1, 3 - k * 0.22, 12.6 + k * 0.55, 'stone#c8beaa');
  for (const s of [-1, 1]) {
    b.facade({ x0: s < 0 ? -43 : 13, x1: s < 0 ? -13 : 43, y0: 3, z: 8, floors: 3, fh: 3.6, bays: 9, wall: stone, win: 'window', frame: trim, ww: 0.44, wh: 0.64 });
    for (let k = 0; k <= 9; k++) column(b, s * (13.4 + (k * 29.2) / 9), 3, 9.6, 10.8, 0.45, trim, 10);
    b.box(s * 13, 13.8, -10, s * 44, 15, 10.4, trim, { bottom: true });
    b.box(s * 13, 15, -9.5, s * 43.5, 16.2, 9.8, stone);
    // end pavilions
    b.facade({ x0: s * 44 - 4.5, x1: s * 44 + 4.5, y0: 3, z: 11, floors: 3, fh: 3.6, bays: 3, wall: stone, win: 'archwindow', frame: trim, door: 1 });
    b.box(s * 44 - 4.5, -3, -11, s * 44 + 4.5, 3, 11, stone);
    for (const x of [s * 44 - 4.5, s * 44 + 4.5]) b.quad(V(x, 3, x > s * 44 ? 11 : -11), V(x, 3, x > s * 44 ? -11 : 11), V(x, 13.8, x > s * 44 ? -11 : 11), V(x, 13.8, x > s * 44 ? 11 : -11), stone);
    b.box(s * 44 - 4.8, 13.8, -11.2, s * 44 + 4.8, 15.4, 11.3, trim);
  }
  // portico with steps and pediment
  b.facade({ x0: -13, x1: 13, y0: 3, z: 6, floors: 3, fh: 3.8, bays: 5, wall: stone, win: 'archwindow', frame: trim, door: [1, 2, 3], doorFill: 'door#6a5030', ww: 0.5 });
  b.box(-13, 3, -10, 13, 14.4, 5.9, stone, { top: true });
  for (let k = 0; k < 12; k++) column(b, -12.1 + k * 2.2, 3, 12.2, 12.2, 0.55, trim, 12);
  b.box(-13.4, 15.2, 5, 13.4, 16.8, 13.2, trim, { bottom: true });
  b.tri(V(-13.4, 16.8, 13.1), V(13.4, 16.8, 13.1), V(0, 20.2, 13.1), trim);
  for (const s of [-1, 1]) b.beam(V(s * 13.6, 16.85, 13.2), V(0, 20.35, 13.2), 0.5, stone);
  // the drum: colonnaded ring, attic, ribbed dome, lantern
  b.cyl(0, 15, -1, 13, 13, 5, stone, { seg: 32 });
  b.cyl(0, 20, -1, 14, 14, 0.8, trim, { seg: 32 });
  b.cyl(0, 20.8, -1, 9.4, 9.4, 9.6, stone, { seg: 32 });
  for (let k = 0; k < 24; k++) {
    const a = (k / 24) * TAU, x = Math.cos(a) * 11.6, z = -1 + Math.sin(a) * 11.6;
    column(b, x, 20.8, z, 9, 0.42, trim, 8);
    b.box(Math.cos(a) * 9.45 - 0.5, 22.5, -1 + Math.sin(a) * 9.45 - 0.5, Math.cos(a) * 9.45 + 0.5, 27.5, -1 + Math.sin(a) * 9.45 + 0.5, 'window');
  }
  b.cyl(0, 29.8, -1, 12.4, 12.4, 1.2, trim, { seg: 32 });
  b.cyl(0, 31, -1, 10.2, 10.0, 3.6, stone, { seg: 32 });
  b.cyl(0, 34.6, -1, 10.8, 10.8, 0.7, trim, { seg: 32 });
  const prof = [];
  for (let i = 0; i <= 10; i++) { const a = (i / 10) * 1.42; prof.push([Math.cos(a) * 10.2, Math.sin(a) * 13.4]); }
  b.lathe(0, 35.3, -1, prof, dome, { seg: 32 });
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * TAU;
    for (let i = 0; i < 10; i++) {
      const P = (j) => V(Math.cos(a) * (prof[j][0] + 0.08), 35.3 + prof[j][1], -1 + Math.sin(a) * (prof[j][0] + 0.08));
      b.beam(P(i), P(i + 1), 0.3, bronze);
    }
  }
  b.cyl(0, 48.3, -1, 2.4, 2.4, 0.6, trim, { seg: 16 });
  for (let k = 0; k < 10; k++) { const a = (k / 10) * TAU; column(b, Math.cos(a) * 1.8, 48.9, -1 + Math.sin(a) * 1.8, 4.2, 0.22, trim, 6); }
  b.cyl(0, 48.9, -1, 1.1, 1.1, 4.2, 'window', { seg: 10 });
  b.cyl(0, 53.1, -1, 2.3, 2.3, 0.5, trim, { seg: 16 });
  b.dome(0, 53.6, -1, 1.7, bronze, { h: 2.4, seg: 16 });
  b.cyl(0, 55.8, -1, 0.12, 0.05, 3, bronze, { seg: 6 });
}

// the Gran Teatro: neo-baroque front with four corner towers, each carrying a winged figure
function hvTeatro(b) {
  const stone = 'stone#e0d6c2', trim = 'plaster#efe8d6', green = { l: 'metal', c: '#5a8a78', rough: 0.5, metal: 0.6 };
  b.box(-17, -3, -10, 17, 0.6, 7, stone);
  b.facade({ x0: -17, x1: 17, y0: 0.6, z: 5, floors: 1, fh: 5.4, bays: 9, wall: stone, win: 'archwindow', frame: trim, door: [3, 4, 5], doorFill: 'door#5a4028', ww: 0.6, wh: 0.76 });
  b.facade({ x0: -17, x1: 17, y0: 6, z: 5, floors: 2, fh: 4.6, bays: 9, wall: stone, win: 'archwindow', frame: trim, balcony: 1, ww: 0.55, wh: 0.72 });
  for (const s of [-1, 1]) b.quad(V(s * 17, 0.6, s * 5), V(s * 17, 0.6, -s * 10), V(s * 17, 15.2, -s * 10), V(s * 17, 15.2, s * 5), stone);
  b.quad(V(17, 0.6, -10), V(-17, 0.6, -10), V(-17, 15.2, -10), V(17, 15.2, -10), stone);
  for (let k = 0; k <= 9; k++) {
    const x = -17 + (k * 34) / 9;
    column(b, x, 6, 5.45, 8.6, 0.26, trim, 8);
    b.lathe(x, 15.9, 5.2, [[0.18, 0], [0.09, 0.3], [0.24, 0.6], [0.05, 1.1]], trim, { seg: 8 });
  }
  for (const y of [5.9, 15.2]) b.box(-17.4, y, -10.3, 17.4, y + 0.7, 5.8, trim, { bottom: true });
  for (const x of [-15.2, -6.4, 6.4, 15.2]) {
    b.box(x - 1.9, 15.9, 1.4, x + 1.9, 20.4, 5.2, stone);
    b.quad(V(x - 0.8, 16.8, 5.25), V(x + 0.8, 16.8, 5.25), V(x + 0.8, 19.4, 5.25), V(x - 0.8, 19.4, 5.25), 'archwindow');
    b.box(x - 2.2, 20.4, 1.1, x + 2.2, 21, 5.5, trim, { bottom: true });
    for (const s of [-1, 1]) for (const q of [-1, 1]) column(b, x + s * 1.4, 21, 3.3 + q * 1.4, 2.6, 0.18, trim, 7);
    b.box(x - 1.9, 23.6, 1.4, x + 1.9, 24.1, 5.2, trim, { bottom: true });
    b.dome(x, 24.1, 3.3, 1.7, green, { h: 2.4, seg: 14 });
    // winged figure in bronze
    b.lathe(x, 26.4, 3.3, [[0.5, 0], [0.22, 1.1], [0.18, 1.7], [0.28, 2.0], [0.12, 2.3]], green, { seg: 8 });
    ball(b, x, 28.95, 3.3, 0.2, green, { seg: 7, steps: 4 });
    for (const s of [-1, 1]) {
      b.blade(V(x, 28.0, 3.2), V(x + s * 1.5, 29.6, 2.9), V(x + s * 0.9, 28.0, 3.0), green);
      b.blade(V(x, 28.0, 3.2), V(x + s * 0.9, 28.0, 3.0), V(x + s * 0.5, 27.2, 3.1), green);
    }
    b.beam(V(x + 0.15, 28.4, 3.4), V(x + 0.6, 29.5, 3.6), 0.09, green);
  }
}

// the Morro castle and its lighthouse on a rock across the mouth of the bay; origin at sea level
function hvMorro(b) {
  const stone = 'rubble#c9b48c', dark = 'rubble#9a8a6c';
  for (let i = 0; i < 26; i++) {
    const x = -52 + i * 4.2, r = 5 + hash(i * 3.3) * 4;
    b.dome(x, -2, hash(i) * 6 - 4, r, i % 3 ? 'rock#8a8068' : 'rock#a09478', { h: 3.5 + hash(i * 7) * 3, seg: 9, steps: 3 });
  }
  const wall = (x0, x1, z, y0, y1) => {
    b.box(x0, y0, z - 3, x1, y1, z + 3, stone);
    for (let x = x0 + 0.6; x < x1 - 1; x += 2.6) b.box(x, y1, z + 2.2, x + 1.5, y1 + 1.1, z + 3, stone);
  };
  wall(-40, -12, 2, 0, 11); wall(-12, 16, -3, 0, 14); wall(16, 40, 0, 0, 8.5);
  for (const [x, y] of [[-40, 11], [-12, 14], [16, 14], [40, 8.5]]) {
    b.cyl(x, 0, 4, 2.6, 2.3, y + 0.6, dark, { seg: 10 });
    b.dome(x, y + 0.6, 4, 1.2, stone, { seg: 10 });
  }
  for (let k = 0; k < 8; k++) b.quad(V(-34 + k * 8.5, 4, k < 4 ? 5.05 : 3.05), V(-33 + k * 8.5, 4, k < 4 ? 5.05 : 3.05), V(-33 + k * 8.5, 5.6, k < 4 ? 5.05 : 3.05), V(-34 + k * 8.5, 5.6, k < 4 ? 5.05 : 3.05), 'paint#141210');
  // the lighthouse
  b.lathe(32, 8.5, 0, [[3.2, 0], [2.3, 4], [1.9, 20], [2.0, 21]], 'plaster#d9cdb0', { seg: 16 });
  b.cyl(32, 29.5, 0, 2.7, 2.7, 0.5, 'stone#b8ac94', { seg: 16 });
  b.cyl(32, 30, 0, 1.5, 1.5, 2.6, { l: 'glass', c: '#fff4cc', glow: 2.8, glowColor: '#ffe8a0' }, { seg: 10 });
  b.dome(32, 32.6, 0, 1.8, 'metal#3a4248', { seg: 12 });
  b.railing(V(29.4, 30, 2.3), V(34.6, 30, 2.3), 1.0, 'metal#2a2e30', { gap: 0.5 });
}

function havanaInit(assets, kit) {
  const parts = {};
  const S = (t, o = {}) => kit.sign({ w: 3.2, h: 0.62, lines: [{ t, size: 0.36, font: kit.fonts.serif }], bg: '#f0e6cc', fg: '#2a3a5a', border: '#2a3a5a', wear: 1, ...o });
  const boards = {
    cafe: S('CAFETERÍA', { bg: '#2a6a7a', fg: '#f4ecd8', border: '#f4ecd8', lit: 0.5 }),
    paladar: S('PALADAR', { bg: '#7a2a22', fg: '#f4ecd8', border: '#f4ecd8', lit: 0.4 }),
    farmacia: S('FARMACIA'),
    barber: S('BARBERÍA', { bg: '#f0ead8', fg: '#a8281e' }),
    hostal: S('HOSTAL · CASA PARTICULAR', { fg: '#1f4a8a' }),
    pan: S('PANADERÍA', { bg: '#e8c870', fg: '#4a2a12' }),
    libro: S('LIBRERÍA'),
    helado: S('HELADOS', { bg: '#e8a0a8', fg: '#4a1a2a', lit: 0.4 }),
  };
  parts.hv_wall = kit.make(hvSeawall);
  for (let i = 0; i < 6; i++) parts[`hv_mal${i}`] = kit.make((b) => hvMalecon(b, kit, i, [boards.cafe, undefined, boards.farmacia, boards.paladar, undefined, boards.hostal][i]));
  for (let i = 0; i < 6; i++) parts[`hv_vj${i}`] = kit.make((b) => hvVieja(b, kit, i, [boards.paladar, boards.barber, boards.pan, boards.libro, boards.cafe, boards.helado][i]));
  for (let i = 0; i < 3; i++) parts[`hv_man${i}`] = kit.make((b) => hvMansion(b, kit, i));
  parts.hv_lamp = kit.make((b) => lamp(b, { h: 4.6, iron: 'metal#2c3a3a' }));
  parts.hv_lamp2 = kit.make((b) => lamp(b, { h: 3.6, arms: 3, iron: 'metal#1e2224' }));
  parts.hv_bench = kit.make((b) => { // the stone benches of the Prado
    b.box(-1.3, 0.38, -0.35, 1.3, 0.5, 0.3, 'marble#cfc8b8', { bottom: true });
    b.box(-1.3, 0.5, -0.42, 1.3, 1.05, -0.28, 'marble#d8d2c4');
    for (const s of [-1, 1]) { b.box(s * 1.35 - 0.14, 0, -0.42, s * 1.35 + 0.14, 0.72, 0.32, 'marble#bfb8a8'); ball(b, s * 1.35, 0.82, -0.05, 0.13, 'marble#d8d2c4', { seg: 8, steps: 4 }); }
  });
  parts.hv_lion = kit.make(lion);
  const cars = [['#35b0a8', '#f2efe4'], ['#e8719a', '#f6e8ea'], ['#c01f18', '#c01f18'], ['#f2c22a', '#f4efe0'], ['#2f62b8', '#e8ecf0'], ['#4a9a52', '#eef0e4']];
  cars.forEach(([body, second], i) => { parts[`hv_car${i}`] = kit.make((b) => classicCar(b, { body, second, open: i === 1 || i === 2, fins: i % 2 ? 0.34 : 0.18 })); });
  parts.hv_coco = kit.make(cocoTaxi);
  parts.hv_bici = kit.make(biciTaxi);
  grow(parts, kit, 'hv_royal', { species: 'areca', h: 15, w: 1.5 });
  grow(parts, kit, 'hv_flame', { species: 'flame', h: 8 });
  grow(parts, kit, 'hv_laurel', { species: 'camphor', h: 8 });
  grow(parts, kit, 'hv_cocop', { species: 'palm', h: 9 });
  grow(parts, kit, 'hv_bouga', { species: 'azalea', h: 1.5, group: 'pink' });
  grow(parts, kit, 'hv_banana', { species: 'banana', h: 3.2 });
  grow(parts, kit, 'hv_ceiba', { species: 'banyan', h: 14 });

  // sea spray: soft drops thrown over the wall
  const sprayCanvas = document.createElement('canvas');
  sprayCanvas.width = sprayCanvas.height = 64;
  const sg = sprayCanvas.getContext('2d'), grad = sg.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,0.95)'); grad.addColorStop(0.4, 'rgba(236,246,250,0.55)'); grad.addColorStop(1, 'rgba(230,244,250,0)');
  sg.fillStyle = grad; sg.fillRect(0, 0, 64, 64);
  const sprayMap = kit.own(new THREE.CanvasTexture(sprayCanvas));
  const sprayMat = kit.own(new THREE.PointsMaterial({ map: sprayMap, size: 0.62, transparent: true, opacity: 0.8, depthWrite: false, sizeAttenuation: true, color: '#e8f2f6' }));

  function waves(f) {
    const N = 2200, bursts = 7, per = (N / bursts) | 0;
    const geo = f.own(new THREE.BufferGeometry()), pos = new Float32Array(N * 3);
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const pts = new THREE.Points(geo, sprayMat);
    pts.frustumCulled = false;
    f.group.add(pts);
    const seeds = Array.from({ length: N }, () => [f.rnd(), f.rnd(), f.rnd()]);
    const spots = Array.from({ length: bursts }, (_, k) => {
      const s = f.at + (k / bursts) * f.span + f.rnd() * 14;
      return { p: f.pos(s, -(f.half + 5.4), f.roadY(s) - 1.6), period: 3.6 + f.rnd() * 2.6, off: f.rnd() * 6 };
    });
    return {
      update({ t, night }) {
        sprayMat.color.setScalar(1 - 0.72 * night);
        for (let k = 0; k < bursts; k++) {
          const sp = spots[k], u = ((t + sp.off) % sp.period);
          for (let i = 0; i < per; i++) {
            const n = k * per + i, [a, c, d] = seeds[n], t1 = u - a * 0.35;
            const vy = 4.5 + c * 7.5, y = vy * t1 - 4.9 * t1 * t1;
            if (t1 < 0 || y < -0.8) { pos[n * 3] = 0; pos[n * 3 + 1] = -50; pos[n * 3 + 2] = 0; continue; }
            pos[n * 3] = sp.p.x + (-0.9 + d * 3.4) * t1;
            pos[n * 3 + 1] = sp.p.y + y;
            pos[n * 3 + 2] = sp.p.z + (a - 0.5) * 5 + (d - 0.5) * 3.5 * t1;
          }
        }
        geo.attributes.position.needsUpdate = true;
      },
    };
  }

  const paintings = [0, 1, 2, 3].map((i) => kit.sign({
    w: 1.0, h: 0.75, bg: ['#6ab8d0', '#f0a858', '#d86a5a', '#88b890'][i], fg: '#1a1a1a', lines: [],
    paint: (g, pw, ph) => {
      const r = kit.rng(31 + i * 7);
      for (let k = 0; k < 7; k++) {
        g.fillStyle = HV_PASTEL[(k + i * 3) % 8];
        const x = (k / 7) * pw, h = ph * (0.3 + r() * 0.3);
        g.fillRect(x, ph * 0.72 - h, pw / 7 + 1, h);
        g.fillStyle = '#3a2a22';
        for (let q = 0; q < 3; q++) g.fillRect(x + pw * 0.03, ph * 0.72 - h + 8 + q * h * 0.3, pw * 0.05, h * 0.16);
      }
      g.fillStyle = '#5a5048'; g.fillRect(0, ph * 0.72, pw, ph * 0.28);
      const cx = pw * (0.25 + r() * 0.3), cy = ph * 0.82;
      g.fillStyle = ['#c8201a', '#1a8a88', '#e8b020', '#d8507a'][i];
      g.beginPath(); g.roundRect(cx, cy - ph * 0.12, pw * 0.42, ph * 0.13, 10); g.fill();
      g.beginPath(); g.roundRect(cx + pw * 0.09, cy - ph * 0.21, pw * 0.2, ph * 0.12, 9); g.fill();
      g.fillStyle = '#111';
      for (const k of [0.09, 0.33]) { g.beginPath(); g.arc(cx + pw * k, cy + 4, ph * 0.045, 0, 7); g.fill(); }
    },
  }));
  const flag = kit.sign({
    w: 1.5, h: 0.75, bg: '#ffffff', lines: [],
    paint: (g, pw, ph) => {
      g.fillStyle = '#1d4a9a';
      for (const k of [0, 2, 4]) g.fillRect(0, (k * ph) / 5, pw, ph / 5 + 1);
      g.fillStyle = '#cf1f2a'; g.beginPath(); g.moveTo(0, 0); g.lineTo(pw * 0.44, ph / 2); g.lineTo(0, ph); g.fill();
      g.fillStyle = '#fff'; g.beginPath();
      for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? ph * 0.07 : ph * 0.17; g.lineTo(pw * 0.15 + Math.cos(a) * r, ph / 2 + Math.sin(a) * r); }
      g.fill();
    },
    wear: 0.6,
  });
  const fortSign = S('CASTILLO DE LA PUNTA', { w: 3.4, bg: '#8a7a5c', fg: '#f4ecd8', border: '#f4ecd8' });

  const events = {
    waves,
    fishers(f) {
      // anglers' gear laid along the sea wall
      for (let i = 0; i < 6; i++) {
        const s = f.at + i * 4.6 + f.rnd() * 2;
        f.build((b) => {
          b.beam(V(0, 0.7, 0), V(-2.4 - f.rnd(), 2.3 + f.rnd() * 0.5, (f.rnd() - 0.5) * 0.6), 0.028, 'wood#c8a860');
          b.beam(V(-2.8, 2.45, 0), V(-4.2, -3.6, 0.1), 0.006, 'paint#d8d8d8');
          b.cyl(0.35, 0.12, 0.7, 0.19, 0.21, 0.36, i % 2 ? 'paint#d8d4c8' : 'paint#2a6ab0', { seg: 10 });
          b.box(0.1, 0.12, -0.95, 0.75, 0.46, -0.55, i % 3 ? 'paint#c8382c' : 'paint#e8e4d8');
        }, s, -(f.half + 3.95), { y: f.roadY(s) });
      }
    },
    almendrones(f) {
      for (let i = 0; i < 4; i++) f.put(`hv_car${(i * 2 + 1) % 6}`, f.at + i * 6.6, f.half + 1.55, { y: f.roadY(f.at + i * 6.6), rot: f.heading(f.at) });
      f.build((b) => {
        b.beam(V(0, 0, 0), V(0, 2.6, 0), 0.07, 'metal#3a3e42');
        b.box(-0.9, 2.2, -0.04, 0.9, 2.75, 0.04, 'metal#1f4a8a');
      }, f.at - 4, f.half + 3.4, { face: 'driver' });
    },
    punta(f) {
      f.build((b) => {
        const st = 'rubble#c4ae86';
        b.box(-9, -6, -9, 9, 2.6, 9, st);
        for (let x = -8.6; x < 8; x += 2.4) for (const z of [-8.6, 8.6]) b.box(x, 2.6, z - 0.4, x + 1.4, 3.5, z + 0.4, st);
        for (let z = -6.6; z < 6; z += 2.4) for (const x of [-8.6, 8.6]) b.box(x - 0.4, 2.6, z, x + 0.4, 3.5, z + 1.4, st);
        for (const [x, z] of [[-9, 9], [9, 9], [-9, -9], [9, -9]]) { b.cyl(x, 0, z, 1.5, 1.4, 4.4, st, { seg: 10 }); b.dome(x, 4.4, z, 1.0, 'stone#b8a888', { seg: 10 }); }
        b.box(-3, 2.6, -3, 3, 5.6, 3, 'rubble#b8a078');
        b.hip(0, 5.6, 0, 6, 6, 1.4, 'tile#a85c40', { over: 0.3 });
        b.sign(fortSign, 0, 1.6, 9.06, { back: false });
        for (let k = -2; k <= 2; k++) {
          limb(b, V(k * 3.2, 3.0, 7.6), V(k * 3.2, 3.15, 10.2), 0.25, 0.16, 'metal#22252a', 9);
          b.box(k * 3.2 - 0.3, 2.6, 7.5, k * 3.2 + 0.3, 2.95, 8.6, 'wood#4a3222');
        }
      }, f.at, -(f.half + 19), { face: 'road', y: f.roadY(f.at) - 1.6 });
    },
    morro(f) {
      f.build(hvMorro, f.at, -235, { face: 'road', y: f.level });
      const beam = new THREE.Mesh(f.own(new THREE.ConeGeometry(9, 190, 12, 1, true).translate(0, -95, 0).rotateX(-Math.PI / 2)),
        f.own(new THREE.MeshBasicMaterial({ color: '#ffe9b0', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false })));
      f.add(beam, f.at, -235, { y: f.level + 31 });
      beam.position.z -= 32; // over the lantern of the turned tower
      return { update({ t, night }) { beam.rotation.y = t * 0.55; beam.material.opacity = 0.11 * night; } };
    },
    lions(f) {
      for (let i = 0; i < 3; i++) {
        const s = f.at + i * 16;
        for (const side of [-1, 1]) f.put('hv_lion', s, side * (f.half + 3.0), { rot: f.heading(s) });
      }
    },
    artmarket(f) {
      for (let i = 0; i < 8; i++) {
        const s = f.at + i * 3.4;
        f.build((b) => { easel(b, paintings[i % 4]); }, s, f.half + 3.6 + (i % 2) * 1.2, { face: 'road' });
      }
    },
    teatro(f) {
      f.build(hvTeatro, f.at, f.half + 24, { face: 'road', y: f.roadY(f.at) - 0.1 });
    },
    capitolio(f) {
      // the Parque Central stays open for a long way before the steps, so the dome stands clear of the roofs
      const at = f.at + 90;
      f.build(hvCapitolio, at, -(f.half + 62), { face: 'road', y: f.roadY(at) - 0.3 });
      for (let i = -7; i <= 4; i++) {
        f.put('hv_royal', at + i * 12, -(f.half + 12 + (Math.abs(i) % 2) * 5), { scale: 0.95 });
        if (Math.abs(i) > 1 && i > -5) f.put(`hv_car${(i + 8) % 6}`, at + i * 7, -(f.half + 8.5), { rot: Math.PI / 2 + f.heading(at) + i * 0.05 });
      }
    },
    domino(f) {
      for (const [ds, side] of [[0, 1], [9, -1]]) {
        f.build((b) => {
          b.box(-0.55, 0.68, -0.55, 0.55, 0.74, 0.55, 'wood#6a4a2a', { bottom: true });
          for (const x of [-0.45, 0.45]) for (const z of [-0.45, 0.45]) b.beam(V(x, 0, z), V(x, 0.68, z), 0.07, 'wood#5a3a22');
          for (let k = 0; k < 22; k++) {
            const x = (f.rnd() - 0.5) * 0.8, z = (f.rnd() - 0.5) * 0.8, turn = f.rnd() < 0.5;
            b.box(x - (turn ? 0.05 : 0.025), 0.74, z - (turn ? 0.025 : 0.05), x + (turn ? 0.05 : 0.025), 0.76, z + (turn ? 0.025 : 0.05), 'paint#f4f0e4');
          }
          for (const [x, z, ry] of [[0, -0.95, 0], [0, 0.95, Math.PI], [-0.95, 0, Math.PI / 2], [0.95, 0, -Math.PI / 2]]) {
            b.at(x, 0, z, ry, () => {
              b.box(-0.22, 0.44, -0.22, 0.22, 0.48, 0.22, 'wood#8a5a34', { bottom: true });
              for (const a of [-0.2, 0.2]) { b.beam(V(a, 0, -0.2), V(a, 0.95, -0.24), 0.045, 'wood#7a4a2a'); b.beam(V(a, 0, 0.2), V(a, 0.46, 0.2), 0.045, 'wood#7a4a2a'); }
              b.box(-0.22, 0.72, -0.26, 0.22, 0.9, -0.22, 'wood#8a5a34');
            });
          }
          b.cyl(0.42, 0.74, 0.4, 0.04, 0.02, 0.26, 'glass#8a5a1a', { seg: 7 });
        }, f.at + ds, side * (f.half + 3.2), { rot: 0.3 });
      }
    },
    trova(f) {
      f.build((b) => {
        b.box(-3.2, 0, -1.8, 3.2, 0.16, 1.8, 'wood#8a6038');
        const chair = (x, z) => {
          b.box(x - 0.22, 0.6, z - 0.22, x + 0.22, 0.64, z + 0.22, 'wood#8a5a34', { bottom: true });
          for (const a of [-0.2, 0.2]) { b.beam(V(x + a, 0.16, z - 0.2), V(x + a, 1.14, z - 0.24), 0.045, 'wood#7a4a2a'); b.beam(V(x + a, 0.16, z + 0.2), V(x + a, 0.62, z + 0.2), 0.045, 'wood#7a4a2a'); }
          b.box(x - 0.22, 0.9, z - 0.26, x + 0.22, 1.08, z - 0.22, 'wood#8a5a34');
        };
        chair(-1.8, -0.5); chair(-0.5, -0.8); chair(1.6, -0.4);
        // double bass
        b.at(2.45, 0.16, -0.5, -0.3, () => {
          ball(b, 0, 0.55, 0, 0.42, 'wood#9a5a22', { sy: 1.15, seg: 14 });
          ball(b, 0, 1.15, 0, 0.3, 'wood#9a5a22', { sy: 1.1, seg: 14 });
          b.beam(V(0, 1.4, 0), V(0, 2.15, 0), 0.08, 'wood#2a1a10');
          ball(b, 0, 2.2, 0, 0.09, 'wood#3a2414', { seg: 7, steps: 4 });
          b.beam(V(0, 0.3, 0.43), V(0, 1.95, 0.08), 0.012, 'metal#d8d8d8');
        });
        // tres guitar on its stand
        b.at(0.55, 0.16, 0.2, 0.2, () => {
          ball(b, 0, 0.42, 0, 0.22, 'wood#c8883a', { sy: 0.8, seg: 12 });
          ball(b, 0, 0.68, 0, 0.16, 'wood#c8883a', { sy: 0.85, seg: 12 });
          b.beam(V(0, 0.8, 0.05), V(0, 1.35, 0), 0.05, 'wood#3a2414');
          b.beam(V(0, 0, -0.2), V(0, 0.45, -0.1), 0.03, 'metal#2a2a2a');
        });
        // conga drums and bongos
        for (const [x, r, h] of [[-2.6, 0.2, 0.82], [-2.15, 0.17, 0.76]]) {
          b.lathe(x, 0.16, 0.6, [[r * 0.7, 0], [r * 1.15, h * 0.62], [r, h]], 'wood#a8551e', { seg: 12 });
          b.cyl(x, 0.16 + h, 0.6, r, r, 0.04, 'paint#e8dcc0', { seg: 12 });
          b.cyl(x, 0.16 + h * 0.8, 0.6, r * 1.1, r * 1.1, 0.05, 'metal#c8ccd0', { seg: 12, cap: false });
        }
        for (const x of [-0.5, -0.26]) { b.cyl(x, 0.66, -0.5, 0.11, 0.12, 0.16, 'wood#a8551e', { seg: 10 }); b.cyl(x, 0.82, -0.5, 0.12, 0.12, 0.02, 'paint#e8dcc0', { seg: 10 }); }
        for (const x of [1.55, 1.75]) { ball(b, x, 0.75, -0.3, 0.085, 'wood#c89048', { seg: 8, steps: 5 }); b.beam(V(x, 0.7, -0.3), V(x, 0.62, -0.18), 0.03, 'wood#6a4a2a'); }
        b.lathe(1.2, 0.16, 0.9, [[0.22, 0], [0.23, 0.02], [0.11, 0.03], [0.1, 0.12], [0.001, 0.14]], 'thatch#e8d8a8', { seg: 12 });
      }, f.at, f.half + 4.2, { face: 'road' });
    },
    fruitcart(f) {
      for (const [ds, side] of [[0, 1], [7, 1]]) {
        f.build((b) => {
          b.box(-0.9, 0.62, -0.55, 0.9, 0.72, 0.55, 'wood#8a6a44', { bottom: true });
          for (const s of [-1, 1]) b.at(0, 0, s * 0.62, Math.PI / 2, () => wheel(b, 0.001, 0.34, 0, 0.34, 0.06, { hub: 'metal#8a6a44' }));
          b.beam(V(0.9, 0.66, -0.4), V(1.5, 0.9, -0.4), 0.05, 'wood#6a4a2a'); b.beam(V(0.9, 0.66, 0.4), V(1.5, 0.9, 0.4), 0.05, 'wood#6a4a2a');
          b.beam(V(-0.85, 0, 0), V(-0.85, 0.62, 0), 0.06, 'wood#6a4a2a');
          for (let k = 0; k < 90; k++) {
            const x = -0.75 + f.rnd() * 1.5, z = -0.42 + f.rnd() * 0.84, kind = x < -0.25 ? 'paint#e8a020' : x < 0.3 ? 'paint#7a9a2a' : 'paint#c8561e';
            ball(b, x, 0.78 + f.rnd() * 0.14, z, 0.075, kind, { seg: 6, steps: 3 });
          }
          for (let k = 0; k < 14; k++) tube(b, [V(-0.7 + k * 0.1, 0.98, -0.1), V(-0.68 + k * 0.1, 1.08, 0.04), V(-0.7 + k * 0.1, 1.1, 0.16)], 0.028, 0.012, 'paint#e8cc30', 5);
          b.beam(V(0, 0.7, -0.45), V(0, 2.2, -0.45), 0.04, 'metal#8a8e92');
          for (let i = 0; i < 8; i++) {
            const a = (i / 8) * TAU, c = ((i + 1) / 8) * TAU;
            b.blade(V(0, 2.45, -0.45), V(Math.cos(a) * 1.15, 2.12, -0.45 + Math.sin(a) * 1.15), V(Math.cos(c) * 1.15, 2.12, -0.45 + Math.sin(c) * 1.15), i % 2 ? 'fabric#c8321e' : 'fabric#f0e8d4');
          }
        }, f.at + ds, side * (f.half + 2.4), { face: 'along' });
      }
    },
    cafe(f) {
      const side = f.params.side || 1;
      for (let i = 0; i < 4; i++) {
        const s = f.at + i * 3;
        f.build((b) => {
          cafeSet(b, 0, 0, 0);
          if (i % 2 === 0) {
            b.beam(V(0, 0.72, 0), V(0, 2.5, 0), 0.04, 'metal#c8c4b8');
            for (let k = 0; k < 8; k++) {
              const a = (k / 8) * TAU, c = ((k + 1) / 8) * TAU;
              b.blade(V(0, 2.72, 0), V(Math.cos(a) * 1.25, 2.36, Math.sin(a) * 1.25), V(Math.cos(c) * 1.25, 2.36, Math.sin(c) * 1.25), k % 2 ? 'fabric#2a6a7a' : 'fabric#f0e8d4');
            }
          }
        }, s, side * (f.half + 3.0), { rot: f.heading(s) + Math.PI / 2 });
      }
    },
    flags(f) {
      // lines of washing and flags strung between the balconies across the old street
      for (let i = 0; i < 5; i++) {
        const s = f.at + i * 9, ry = f.roadY(s), y = ry + 6.4 + (i % 2) * 1.6;
        const a = [s, -(f.half + 2.6), y], c = [s + 2, f.half + 2.6, y + 0.3];
        const pts = f.cable(a, c, { sag: 0.5, radius: 0.012, color: '#8a8a86' });
        f.build((b) => {
          for (let k = 1; k < pts.length - 1; k++) {
            const p = pts[k], x = -(f.half + 2.6) + (k / (pts.length - 1)) * 2 * (f.half + 2.6), yy = p.y - f.roadY(s);
            const col = ['#f2f0e8', '#2a62a8', '#c83a2e', '#e8c438', '#3a9a7a', '#e88aa0'][(k + i * 2) % 6];
            if (i !== 2) b.quad(V(x - 0.34, yy - 0.75 - (k % 3) * 0.12, 0), V(x + 0.3, yy - 0.75, 0), V(x + 0.3, yy, 0), V(x - 0.34, yy, 0), `fabric${col}`, { double: true });
          }
          if (i === 2) { b.sign(flag, 0, y - ry - 1.0, 0, { width: 2.2, back: false }); b.at(0, 0, 0, Math.PI, () => b.sign(flag, 0, y - ry - 1.0, 0, { width: 2.2, back: false })); }
        }, s + 1, 0, { y: ry, rot: f.heading(s) });
      }
    },
    fountain(f) {
      // the square is closed by a further row of tall old houses
      for (let i = -4; i <= 4; i++) f.put(`hv_vj${(i + 10) % 6}`, f.at + i * 8.1, -(f.half + 47), { face: 'road', y: f.roadY(f.at) - 0.1, scale: [1, 1.1, 1] });
      f.build((b) => {
        const m = 'marble#e4ded0';
        b.lathe(0, 0, 0, [[4.4, 0], [4.5, 0.55], [4.2, 0.62], [4.05, 0.3]], m, { seg: 24 });
        b.cyl(0, 0.2, 0, 4.1, 4.1, 0.2, { l: 'glass', c: '#5a9a9a', rough: 0.05, metal: 0.5 }, { seg: 24 });
        b.lathe(0, 0.2, 0, [[0.7, 0], [0.35, 0.6], [0.28, 1.4], [1.8, 1.65], [1.85, 1.85], [0.3, 1.8], [0.22, 2.7], [0.95, 2.9], [0.98, 3.05], [0.16, 3.05], [0.12, 3.6], [0.3, 3.75], [0.03, 4.1]], m, { seg: 18 });
        for (let k = 0; k < 16; k++) {
          const a = (k / 16) * TAU;
          tube(b, [V(Math.cos(a) * 1.82, 1.98, Math.sin(a) * 1.82), V(Math.cos(a) * 2.3, 1.7, Math.sin(a) * 2.3), V(Math.cos(a) * 2.6, 0.45, Math.sin(a) * 2.6)], 0.02, 0.03, 'glass#d8f0f4', 4);
        }
      }, f.at, -(f.half + 11), { face: 'road' });
      for (let i = -3; i <= 3; i++) {
        if (!i) continue;
        f.put('hv_bench', f.at + i * 4.4, -(f.half + 5.4), { face: 'road' });
      }
      for (const [ds, d] of [[-14, -18], [0, -22], [14, -18]]) f.put(`hv_vj${Math.abs(ds + d) % 6}`, f.at + ds, d - f.half, { face: 'road', scale: 1.25 });
    },
    cannons(f) {
      for (let i = 0; i < 6; i++) {
        f.build((b) => {
          limb(b, V(0, 0.75, -0.9), V(0, 0.95, 1.3), 0.26, 0.17, 'metal#1e2226', 10);
          b.box(-0.45, 0.25, -0.8, 0.45, 0.62, 0.4, 'wood#4a3222');
          for (const s of [-1, 1]) wheel(b, s * 0.52, 0.32, -0.3, 0.32, 0.12, { tyre: 'wood#3a2818', hub: 'metal#2a2a2e' });
          for (let k = 0; k < 6; k++) ball(b, 0.9 + (k % 3) * 0.28, k > 2 ? 0.36 : 0.13, k > 2 ? 0.1 : -0.04, 0.13, 'metal#16181a', { seg: 7, steps: 4 });
        }, f.at + i * 5, -(f.half + 4.6), { rot: Math.PI / 2 * -1 + f.heading(f.at) });
      }
    },
  };

  return {
    parts,
    events,
    populate(f) {
      const h = f.half;
      for (let s = f.s0 + 4; s < f.s0 + f.length; s += 8) {
        const seg = f.segmentAt(s), id = seg.id, k = hash(s * 0.173);
        const y = f.roadY(s);
        if (id === 'malecon' || id === 'vedado' || id === 'punta') {
          f.put('hv_wall', s, -(h + 4.6), { y, rot: f.heading(s) });
          if (s % 32 < 8) f.put('hv_lamp', s, h + 0.8, { y: y + 0.1 });
        }
        if (id === 'malecon') {
          if (f.free(s, h + 9, 3) && k > 0.08) f.put(`hv_mal${Math.floor(hash(s * 0.77) * 6)}`, s, h + 9.0, { face: 'road', y: y + 0.05, scale: [8 / 9.4, 0.92 + 0.16 * hash(s), 1] });
          if (hash(s * 2.1) > 0.45) f.put(`hv_mal${Math.floor(hash(s * 1.91) * 6)}`, s, h + 26, { face: 'road', y: y - 0.2, scale: [0.9, 0.8 + hash(s * 3) * 0.5, 1] });
        } else if (id === 'vedado') {
          if (s % 16 < 8 && f.free(s, h + 17, 6)) f.put(`hv_man${Math.floor(hash(s * 0.83) * 3)}`, s + 3, h + 19, { face: 'road', y: y + 0.02 });
          if (hash(s * 2.9) > 0.65) f.put(`hv_mal${Math.floor(hash(s * 1.91) * 6)}`, s, h + 40, { face: 'road', y: y - 0.2, scale: [0.9, 1.1 + hash(s * 3) * 0.7, 1] });
        } else if (id === 'punta') {
          if (s % 24 < 8) f.put('hv_bench', s, h + 3.3, { face: 'road' });
          if (hash(s * 2.1) > 0.3 && f.free(s, h + 28, 4)) f.put(`hv_vj${Math.floor(hash(s * 1.91) * 6)}`, s, h + 28, { face: 'road', y: y - 0.1, scale: [0.98, 1, 1] });
        } else if (id === 'prado') {
          for (const side of [-1, 1]) {
            if (s % 24 < 8) f.put('hv_lamp2', s, side * (h + 1.0));
            else if (f.free(s, side * (h + 3.4), 1.5) && s % 16 < 8) f.put('hv_bench', s, side * (h + 4.3), { face: 'road' });
            if (f.free(s, side * (h + 11), 3.5)) f.put(`hv_${hash(s * side) > 0.45 ? 'vj' : 'mal'}${Math.floor(hash(s * 0.9 + side) * 6)}`, s, side * (h + 11.5), { face: 'road', y: y + 0.02, scale: [0.95, 1, 1] });
          }
        } else if (id === 'parque') {
          if (s % 24 < 8) for (const side of [-1, 1]) f.put('hv_lamp2', s, side * (h + 1.0));
          if (f.free(s, h + 11, 3.5)) f.put(`hv_mal${Math.floor(hash(s * 0.61) * 6)}`, s, h + 12, { face: 'road', y: y + 0.02, scale: [0.85, 1, 1] });
          if (f.free(s, -(h + 30), 4)) f.put(`hv_mal${Math.floor(hash(s * 0.47) * 6)}`, s, -(h + 34), { face: 'road', y: y - 0.2, scale: [0.9, 1, 1] });
          for (const side of [-1, 1]) if (hash(s * 1.37 + side) > 0.25 && f.free(s, side * (h + 62), 4)) f.put(`hv_vj${Math.floor(hash(s * 0.53 + side) * 6)}`, s, side * (h + 60 + hash(s * 2 + side) * 14), { face: 'road', y: y - 0.2, scale: [1.1, 1.1, 1] });
        } else if (id === 'vieja') {
          for (const side of [-1, 1]) {
            if (f.free(s, side * (h + 7.4), 3.8)) f.put(`hv_vj${Math.floor(hash(s * 0.31 + side * 4) * 6)}`, s, side * (h + 7.2), { face: 'road', y: y + 0.02, scale: [1, 0.94 + 0.14 * hash(s + side), 1] });
            if (f.free(s, side * (h + 25), 4)) f.put(`hv_vj${Math.floor(hash(s * 0.71 + side) * 6)}`, s, side * (h + 25), { face: 'road', y: y - 0.1, scale: [1, 1.05 + 0.2 * hash(s * 5 + side), 1] });
            if (hash(s * 3.7 + side) > 0.6 && f.free(s, side * (h + 1.0), 1)) f.build((b) => { b.lathe(0, 0, 0, [[0.14, 0], [0.11, 0.6], [0.16, 0.66], [0.02, 0.78]], 'metal#22262a', { seg: 8 }); }, s, side * (h + 0.7));
          }
        }
      }
    },
    backdrop(b) {
      // the city climbing gently inland, and the towers of Vedado along the shore
      b.range({ r0: 950, r1: 1900, na: 300, nr: 22, height: (x, z, th, t) => b.inland(th) * b.crest(t, x, z) * (16 + 30 * Math.max(0, b.fbm(x / 380, z / 380) + 0.3)) },
        { rock: '#b9a48c', rock2: '#d8c8b0', veg: '#47603a', vegLine: 60, vegAmt: 0.85, haze: 0.5, bump: 0.6 }, -28);
      const boxes = [];
      const r = kit.rng(808);
      for (let i = 0; i < 70; i++) {
        const az = -0.25 + r() * 1.25, dist = 920 + r() * 500, tall = r() < 0.12 ? 70 + r() * 50 : 16 + r() * 34, w = 14 + r() * 20;
        const g = new b.THREE.BoxGeometry(w, tall, w * 0.7).translate(Math.cos(az - Math.PI / 2 + 0.55) * dist, tall / 2, Math.sin(az - Math.PI / 2 + 0.55) * dist);
        boxes.push(b.dress(g, new b.THREE.Color(['#d8c8b0', '#e8d8c0', '#b8c8d0', '#e0b8a0', '#f0ece0'][(r() * 5) | 0])));
      }
      b.landmark(b.mergeGeometries(boxes), 0, 0, 0.42, -2);
    },
  };
}

const HV_CITY = { land: ['paving', [0.82, 0.78, 0.72]], verge: ['paving', [0.8, 0.77, 0.72]], pave: ['paving', [0.92, 0.86, 0.76]], relief: 0 };
const HV_GARDEN = { land: ['meadow', [0.95, 1.05, 0.7]], pave: ['paving', [0.92, 0.86, 0.76]] };
const HV_SEA_GROUND = {
  land: ['paving', [0.82, 0.78, 0.72]], pave: ['paving', [0.95, 0.9, 0.82]], verge: ['paving', [0.85, 0.8, 0.74]], shore: ['rock', [0.95, 0.86, 0.7]], relief: 0,
  at: (s, d, y, ry) => (d < 0 && y < ry - 0.6 ? ['rock', [0.92, 0.84, 0.68]] : null),
};
const hvSea = (s, a, ry, level) => level - 3.5;
const hvBay = (s, a, ry, level) => (a < 205 ? level - 3.5 : level - 3.5 + 8 * smooth(205, 232, a) + 14 * smooth(250, 420, a) * (0.4 + noise(s / 130, a / 110)));
const hvTown = flat({ drop: 0.05, rough: 0 });
const hvReef = { kind: 'rock', per100: 60, d: [9.6, 15], side: 'left', bias: 1.6, h: [0.8, 2.2], wet: true, y: 'water', tint: '#b4a484' };

const PLACE_HAVANA = {
  id: 'cu-havana',
  country: 'Cuba', name: 'La Habana', flag: '🇨🇺', continent: 'north-america', leftHand: false,
  blurb: 'Sóng vỗ tung trên đê Malecón, ô tô cổ màu kẹo, hải đăng Morro và phố cổ rợp ban công',
  kind: ['city', 'coast', 'town'],
  season: 'summer',
  road: { lanes: 2, laneWidth: 3.9, shoulder: 0.4, surface: 'asphalt', tint: '#c4bcae', bend: 0.3, height: () => 4.2, markings: { centre: 'dashed-white', edge: 'white' } },
  water: { level: 0, color: '#10788a', mix: 0.62, waves: 0.85 },
  times: { sunset: 5, day: 3, night: 2, dawn: 2 },
  weather: { clear: 6, overcast: 2, rain: 1.2, storm: 0.4, snow: 0, fog: 0 },
  air: { tint: '#e8d4bc', mix: 0.08, near: 300, far: 2200 },
  life: ['gulls'],
  traffic: {
    density: 0.4,
    mix: { sedan: 0.6, moto: 1, scooter: 0.6, bus: 0.35, bicycle: 0.8 },
    local: [
      { id: 'almendron-xanh', part: 'hv_car0', kmh: 34, share: 1, reason: 'Ô tô Mỹ thập niên 1950 vẫn chạy làm taxi khắp La Habana' },
      { id: 'almendron-hong', part: 'hv_car1', kmh: 30, share: 0.9, reason: 'Xe mui trần chở khách dạo Malecón' },
      { id: 'almendron-do', part: 'hv_car2', kmh: 32, share: 0.7, reason: 'Ô tô cổ mui trần màu đỏ' },
      { id: 'almendron-vang', part: 'hv_car3', kmh: 34, share: 0.7, reason: 'Ô tô cổ hai màu' },
      { id: 'almendron-lam', part: 'hv_car4', kmh: 36, share: 0.6, reason: 'Ô tô cổ có đuôi vây' },
      { id: 'cocotaxi', part: 'hv_coco', kmh: 25, share: 0.8, reason: 'Coco taxi ba bánh hình quả dừa màu vàng, đặc trưng Cuba' },
      { id: 'bicitaxi', part: 'hv_bici', kmh: 11, share: 0.7, lane: 'edge', reason: 'Xích lô đạp (bicitaxi) ở khu phố cổ' },
    ],
  },
  people: {
    density: 0.6,
    dress: ['áo guayabera trắng', 'váy hoa mùa hè', 'áo ba lỗ và quần soóc', 'mũ rơm', 'phụ nữ khăn đội đầu màu', 'đồng phục học sinh đỏ trắng'],
    activities: ['ngồi trên đê Malecón', 'câu cá', 'chơi domino', 'chơi đàn hát trova', 'đẩy xe hoa quả', 'đứng ban công trò chuyện', 'tập bóng chày ngoài phố'],
  },
  signs: { style: 'vienna', name: 'LA HABANA', alt: 'Malecón' },
  authentic: {
    waves: 'Sóng Đại Tây Dương đập vào đê Malecón rồi tung qua mặt đường, cảnh quen thuộc của La Habana',
    fishers: 'Người La Habana câu cá trên đê Malecón: cần câu, xô cá, thùng đá',
    almendrones: 'Dãy ô tô Mỹ thập niên 1950 đỗ chờ khách',
    punta: 'Pháo đài San Salvador de la Punta ở cửa vịnh, có đại bác',
    morro: 'Pháo đài El Morro và ngọn hải đăng bên kia cửa vịnh (Di sản UNESCO)',
    cannons: 'Đại bác cổ đặt dọc bờ vịnh khu pháo đài',
    lions: 'Tượng sư tử đồng trên Paseo del Prado',
    artmarket: 'Chợ tranh cuối tuần trên Paseo del Prado',
    teatro: 'Đại Nhà hát La Habana với bốn tháp góc có tượng thiên thần',
    capitolio: 'El Capitolio, mái vòm lớn giữa thành phố; ô tô cổ đỗ phía trước',
    domino: 'Domino là trò chơi quốc dân, bày bàn ngay trên vỉa hè',
    trova: 'Nhạc trova và son: đàn tres, contrabass, trống conga, bongo, maracas',
    fruitcart: 'Xe đẩy bán xoài, ổi, chuối (carretilla)',
    cafe: 'Quán cà phê hiên phố khu phố cổ',
    flags: 'Quần áo phơi và lá cờ Cuba giăng giữa các ban công phố cổ',
    fountain: 'Quảng trường cổ Plaza Vieja với đài phun nước đá cẩm thạch',
    birds: 'Mòng biển trên đê Malecón',
    boats: 'Thuyền câu nhỏ trên vịnh',
  },
  route: {
    length: 5600, limit: 35,
    zones: [{ from: 0, limit: 40 }, { from: 2500, limit: 30 }, { from: 4500, limit: 20 }],
    blend: 70,
    segments: [
      { at: 0, id: 'malecon', name: 'Đại lộ Malecón', terrain: sides(hvSea, hvTown), ground: HV_SEA_GROUND, pavement: 4, verge: 0.6, kerb: '#b8ae9a', plants: [hvReef] },
      {
        at: 980, id: 'vedado', name: 'Biệt thự Vedado', terrain: sides(hvSea, hvTown), ground: HV_SEA_GROUND, pavement: 4, verge: 0.6, kerb: '#b8ae9a',
        plants: [
          hvReef,
          { kind: 'hv_royal', every: 13, d: [10.4, 10.8], side: 'right', onPavement: true, scale: [0.8, 1.05], clear: 0.3 },
          { kind: 'hv_flame', per100: 5, d: [12.5, 17], side: 'right', scale: [0.8, 1.1] },
          { kind: 'hv_bouga', per100: 10, d: [10.8, 13], side: 'right' },
          { kind: 'hv_laurel', per100: 9, d: [26, 60], side: 'right', scale: [0.8, 1.3] },
          { kind: 'hv_cocop', per100: 4, d: [22, 45], side: 'right' },
        ],
      },
      {
        at: 1900, id: 'punta', name: 'La Punta · cửa vịnh', terrain: sides(hvBay, hvTown), ground: { ...HV_SEA_GROUND, land: ['meadow', [1, 1.05, 0.72]] }, pavement: 4, verge: 0.6,
        plants: [
          hvReef,
          { kind: 'hv_royal', every: 17, d: [11.5, 12], side: 'right', scale: [0.85, 1.1] },
          { kind: 'hv_flame', per100: 4, d: [15, 22], side: 'right', scale: [0.8, 1.15] },
          { kind: 'hv_laurel', per100: 5, d: [34, 60], side: 'right', scale: [0.8, 1.3] },
        ],
      },
      {
        at: 2600, id: 'prado', name: 'Paseo del Prado', terrain: sides(hvTown), ground: HV_CITY, pavement: 5, verge: 0.4, kerb: '#cfc8b8',
        plants: [{ kind: 'hv_laurel', every: 8.5, d: [6.6, 6.8], onPavement: true, scale: [0.72, 0.9], clear: 0.3 }],
      },
      {
        at: 3650, id: 'parque', name: 'Parque Central · Capitolio', terrain: sides(hvTown), ground: HV_GARDEN, pavement: 4, verge: 0.4,
        plants: [
          { kind: 'hv_royal', every: 14, d: [9.8, 10.1], side: 'right', onPavement: true, scale: [0.85, 1.05], clear: 0.3 },
          { kind: 'hv_royal', per100: 7, d: [14, 40], side: 'left', scale: [0.8, 1.1] },
          { kind: 'hv_flame', per100: 5, d: [12, 26], side: 'left', scale: [0.8, 1.1] },
          { kind: 'hv_ceiba', per100: 1.6, d: [30, 55], side: 'left' },
          { kind: 'hv_bouga', per100: 12, d: [10, 24], side: 'left', scale: [0.7, 1.2] },
        ],
      },
      {
        at: 4500, id: 'vieja', name: 'La Habana Vieja', terrain: sides(hvTown), ground: HV_CITY, pavement: 3, verge: 0.3, kerb: '#a89e8c',
        plants: [{ kind: 'hv_banana', per100: 2, d: [20, 36], scale: [0.8, 1.2] }, { kind: 'hv_royal', per100: 2, d: [18, 40], scale: [0.9, 1.2] }],
      },
    ],
    events: [
      { at: 130, span: 30, kind: 'fishers', name: 'Người câu cá trên đê' },
      { at: 300, span: 180, kind: 'waves', name: 'Sóng vỗ Malecón' },
      { at: 560, span: 28, kind: 'almendrones', name: 'Ô tô cổ màu kẹo' },
      { at: 700, kind: 'birds', name: 'Mòng biển', params: { species: 'gull', d: -18, count: 16, height: 11 } },
      { at: 860, span: 60, kind: 'boats', name: 'Thuyền câu', params: { type: 'fishing', d: -55, count: 4 } },
      { at: 1050, span: 30, kind: 'fishers', name: 'Buổi câu chiều' },
      { at: 1200, span: 10, kind: 'fruitcart', name: 'Xe đẩy hoa quả' },
      { at: 1380, span: 220, kind: 'waves', name: 'Sóng tung trắng xóa' },
      { at: 1700, span: 14, kind: 'domino', name: 'Bàn domino vỉa hè' },
      { at: 1880, span: 24, kind: 'almendrones', name: 'Ô tô cổ bên đê', clear: [5, 8] },
      { at: 2050, span: 30, kind: 'cannons', name: 'Đại bác bờ vịnh' },
      { at: 2250, span: 20, kind: 'morro', name: 'Hải đăng El Morro', lead: 1500, trail: 420 },
      { at: 2420, span: 20, kind: 'punta', name: 'Pháo đài La Punta', clear: [-30, -8], lead: 800 },
      { at: 2640, span: 40, kind: 'lions', name: 'Sư tử đồng đầu đại lộ Prado' },
      { at: 2820, span: 28, kind: 'artmarket', name: 'Chợ tranh Prado', clear: [6.5, 10] },
      { at: 3000, span: 12, kind: 'trova', name: 'Ban nhạc trova', clear: [6, 11] },
      { at: 3200, span: 40, kind: 'lions', name: 'Hàng sư tử dưới bóng cây' },
      { at: 3360, span: 10, kind: 'cafe', name: 'Cà phê hiên phố' },
      { at: 3560, span: 34, kind: 'teatro', name: 'Đại Nhà hát La Habana', clear: [[8, 45]], lead: 900 },
      { at: 3780, span: 180, kind: 'capitolio', name: 'El Capitolio', clear: [-110, -8], lead: 1600, trail: 250 },
      { at: 4120, span: 14, kind: 'fruitcart', name: 'Xe xoài chín' },
      { at: 4300, span: 16, kind: 'almendrones', name: 'Bến taxi cổ' },
      { at: 4560, span: 40, kind: 'flags', name: 'Ban công phố cổ' },
      { at: 4700, span: 12, kind: 'domino', name: 'Ván domino' },
      { at: 4880, span: 30, kind: 'fountain', name: 'Plaza Vieja', clear: [-42, -5] },
      { at: 5060, span: 12, kind: 'cafe', name: 'Quán cà phê Plaza', params: { side: 1 } },
      { at: 5200, span: 12, kind: 'trova', name: 'Tiếng đàn son', clear: [5, 11] },
      { at: 5360, span: 40, kind: 'flags', name: 'Cờ bay giữa phố' },
      { at: 5500, span: 10, kind: 'fruitcart', name: 'Gánh trái cây cuối phố' },
    ],
  },
  init: havanaInit,
};

/* =====================================================================================
   GUANAJUATO, MEXICO, at Día de Muertos. Marigold fields and maguey on the road in, the stone
   tunnel-streets, painted houses stacked up both sides of the ravine, the Jardín de la Unión,
   ofrendas and catrinas, and the view from the hillside at dusk.
   ===================================================================================== */
const MX_PAINT = ['#e0551f', '#f2b01e', '#c2255c', '#2a8fc0', '#2f9d74', '#f0809c', '#8a58b0', '#f4e0bc', '#cf3f2b', '#ffd35e'];
const MX_TRIM = ['plaster#f6efdc', 'plaster#a8382a', 'plaster#f6efdc', 'plaster#f0c850'];
const MARIGOLD = ['fabric#ff9a0a', 'fabric#ffb618', 'fabric#f07800', 'fabric#ffa010'];

// a mound or garland of cempasúchil heads
function marigolds(b, rnd, x, y, z, rx, ry, rz, n, size = 0.09) {
  for (let i = 0; i < n; i++) {
    const p = V(x + (rnd() - 0.5) * 2 * rx, y + (rnd() - 0.5) * 2 * ry, z + (rnd() - 0.5) * 2 * rz);
    const a = rnd() * TAU, s = size * (0.7 + rnd() * 0.7), m = pick(rnd, MARIGOLD);
    // three crossed diamonds read as one round pompom from any side
    const h = s * 0.85, e = V(Math.cos(a) * h, 0, Math.sin(a) * h), g = V(-Math.sin(a) * h, 0, Math.cos(a) * h), up = V(0, h, 0);
    for (const [u, v] of [[e, up], [g, up], [e, g]]) {
      card(b, p.clone().add(u), p.clone().add(v), p.clone().sub(u), m, V(0, 1, 0.4).normalize());
      card(b, p.clone().sub(u), p.clone().sub(v), p.clone().add(u), m, V(0, 1, 0.4).normalize());
    }
  }
}
function candle(b, x, y, z, h = 0.22) {
  b.cyl(x, y, z, 0.028, 0.028, h, 'paint#f4ead0', { seg: 6 });
  b.blade(V(x - 0.018, y + h + 0.01, z), V(x + 0.018, y + h + 0.01, z), V(x, y + h + 0.1, z), { l: 'paint', c: '#ffc050', glow: 3, glowColor: '#ffaa30' });
}
function sugarSkull(b, rnd, x, y, z, r = 0.09) {
  ball(b, x, y + r, z, r, 'paint#f8f6ee', { seg: 9, steps: 6 });
  b.box(x - r * 0.55, y, z - r * 0.4, x + r * 0.55, y + r * 0.6, z + r * 0.75, 'paint#f8f6ee');
  const c = pick(rnd, ['#d8247c', '#2a9a8a', '#e8a020', '#5a3ab0']);
  for (const s of [-1, 1]) ball(b, x + s * r * 0.38, y + r * 1.05, z + r * 0.86, r * 0.24, 'paint#1a1410', { seg: 6, steps: 4 });
  for (let i = 0; i < 5; i++) ball(b, x + (i - 2) * r * 0.3, y + r * 1.7 + (i % 2) * r * 0.14, z + r * 0.55, r * 0.13, `paint${c}`, { seg: 5, steps: 3 });
  b.box(x - r * 0.4, y + r * 0.32, z + r * 0.74, x + r * 0.4, y + r * 0.4, z + r * 0.79, `paint${c}`);
}

// a painted Guanajuato house: flat roof, small windows with iron grilles, balconies with geraniums
function mxHouse(b, kit, i) {
  const rnd = kit.rng(200 + i), wall = `plaster${MX_PAINT[i]}`, trim = MX_TRIM[i % 4], floors = [2, 3, 2, 3, 2, 3, 2, 2][i], w = 7.6, d = 7;
  house(b, rnd, {
    w, d, floors, gf: 3.4, fh: 3.1, wall, trim, base: 'rubble#a89478', bays: i % 2 ? 2 : 3, win: i % 3 === 0 ? 'window' : 'shutters#6a4a30', frame: trim,
    door: i % 2, doorFill: ['door#6a3a1c', 'door#3a5a48', 'door#7a2a20'][i % 3], grille: i % 2 === 0, balcony: i % 3 === 2 ? [] : [1], pots: 4,
    bloom: pick(rnd, ['fabric#d8183a', 'fabric#ee3a8a', 'fabric#ff6a10']), ww: 0.48, wh: 0.66,
  });
  const H = 3.4 + (floors - 1) * 3.1, zf = d / 2;
  // a painted band at the foot and a different colour on the side walls
  b.box(-w / 2 - 0.02, 0.14, zf - 0.02, -w / 2 + 0.32, 1.0, zf + 0.06, 'rubble#b8a284');
  if (i % 3 === 0) creeper(b, rnd, -1.6, H + 0.6, zf + 0.12, 3, 3.6, 260, ['fabric#d8247c', 'fabric#ee4a93']);
  if (i % 2 === 1) { // a roof terrace room in another colour, as the hill houses grow
    b.box(-w / 2 + 0.3, H + 0.2, -d / 2 + 0.2, 0.6, H + 2.6, -0.4, `plaster${MX_PAINT[(i + 3) % 10]}`);
    b.quad(V(-w / 2 + 1, H + 0.9, -0.37), V(-w / 2 + 2, H + 0.9, -0.37), V(-w / 2 + 2, H + 2.1, -0.37), V(-w / 2 + 1, H + 2.1, -0.37), 'window');
  }
  lampBracket(b, w / 2 - 0.5, 3.0, zf);
  if (i % 4 === 1) { // marigolds and candles by the door for the night of the dead
    marigolds(b, rnd, -0.9, 0.3, zf + 0.3, 0.3, 0.12, 0.2, 60);
    candle(b, -0.45, 0.14, zf + 0.35); candle(b, -1.3, 0.14, zf + 0.3, 0.3);
  }
}
// the little cubes that climb the hillsides: light models, windows lit at night
function mxHill(b, kit, i) {
  const rnd = kit.rng(260 + i), w = 6 + (i % 3), d = 5.5, H = 3 + (i % 2) * 2.8;
  const wall = `plaster${MX_PAINT[(i * 3 + 1) % 10]}`, trim = MX_TRIM[i % 4], foot = ['plaster#8a3a26', 'rubble#a89478', 'plaster#5a3a4a'][i % 3];
  b.box(-w / 2, -5, -d / 2, w / 2, H, d / 2, wall, { top: false });
  b.box(-w / 2 - 0.02, -0.4, -d / 2 - 0.02, w / 2 + 0.02, 0.85, d / 2 + 0.02, foot, { top: false });
  if (i % 3 === 1) b.hip(0, H, 0, w, d, 1.0, 'tile#b8603c', { over: 0.3 });
  else {
    b.box(-w / 2, H - 0.01, -d / 2, w / 2, H + 0.01, d / 2, 'concrete#9a8a78');
    for (const s of [-1, 1]) {
      b.box(-w / 2 - 0.05, H, s * (d / 2 - 0.08) - 0.13, w / 2 + 0.05, H + 0.45, s * (d / 2 - 0.08) + 0.13, trim);
      b.box(s * (w / 2 - 0.08) - 0.13, H, -d / 2, s * (w / 2 - 0.08) + 0.13, H + 0.45, d / 2, trim);
    }
  }
  // one window on a face: n is the face normal, u its run along the wall
  const win = (nx, nz, at, y, hh, ww, mat) => {
    const off = (nx ? w / 2 : d / 2) + 0.025, ux = nz, uz = -nx;
    const P = (u, v, o = 0) => V(nx * (off + o) + ux * (at + u), v, nz * (off + o) + uz * (at + u));
    const q = (u0, u1, v0, v1, m, o) => b.quad(P(u0, v0, o), P(u1, v0, o), P(u1, v1, o), P(u0, v1, o), m);
    q(-ww / 2 - 0.12, ww / 2 + 0.12, y - 0.12, y + hh + 0.14, trim, 0);
    q(-ww / 2, ww / 2, y, y + hh, mat, 0.015);
    q(-0.03, 0.03, y, y + hh, trim, 0.025);
  };
  const faces = [[0, 1, w, 3], [1, 0, d, 2], [-1, 0, d, 2]];
  for (const [nx, nz, len, n] of faces) {
    for (let fl = 0; fl < (H > 4 ? 2 : 1); fl++) {
      for (let k = 0; k < n; k++) {
        const at = -len / 2 + (len / n) * (k + 0.5), door = fl === 0 && k === (i % n);
        const glass = rnd() < 0.45 ? 'window' : pick(rnd, ['shutters#5a7a8a', 'shutters#6a4a30', 'shutters#3a5a48']);
        if (door) win(nx, nz, at, 0.02, 2.2, 0.95, pick(rnd, ['door#6a3a1c', 'door#3a5a48', 'door#7a2a20']));
        else win(nx, nz, at, 1.0 + fl * 2.7, 1.15 + (fl ? 0.25 : 0), 0.85, glass);
      }
    }
  }
  if (rnd() < 0.6) b.cyl(rnd() * 2 - 1, H, -1, 0.55, 0.55, 1.1, pick(rnd, ['paint#2a2c30', 'paint#3a4a58', 'paint#b8a890']), { seg: 8 });
  if (i % 3 === 0) b.box(-w / 2 + 0.3, H, -d / 2 + 0.3, 0.4, H + 2.2, 0.2, `plaster${MX_PAINT[(i + 5) % 10]}`);
}

// an ofrenda: three draped steps of marigolds, candles, sugar skulls, bread of the dead and fruit
function ofrenda(b, rnd, { w = 2.4, arch: withArch = true } = {}) {
  const cloth = ['fabric#7a2a8a', 'fabric#e8e0d0', 'fabric#c8185a'];
  for (let k = 0; k < 3; k++) {
    const y = 0.5 + k * 0.42, z = -k * 0.38, hw = w / 2 - k * 0.14;
    b.box(-hw, 0, z - 0.42, hw, y, z, cloth[k], { top: true });
    for (let i = 0; i < Math.floor(hw * 2 / 0.24); i++) { // papel picado valance
      const x = -hw + i * 0.24 + 0.02;
      b.blade(V(x, y, z + 0.015), V(x + 0.2, y, z + 0.015), V(x + 0.1, y - 0.22, z + 0.015), `fabric${MX_PAINT[(i + k) % 7]}`);
    }
    for (let x = -hw + 0.2; x < hw - 0.1; x += 0.36) {
      const r = rnd();
      if (r < 0.3) candle(b, x, y, z - 0.2, 0.14 + rnd() * 0.2);
      else if (r < 0.52) sugarSkull(b, rnd, x, y, z - 0.2);
      else if (r < 0.7) { ball(b, x, y + 0.07, z - 0.2, 0.11, 'paint#b8741e', { seg: 9, steps: 5, sy: 0.6 }); for (const a of [0, Math.PI / 2]) b.beam(V(x - Math.cos(a) * 0.1, y + 0.13, z - 0.2 - Math.sin(a) * 0.1), V(x + Math.cos(a) * 0.1, y + 0.13, z - 0.2 + Math.sin(a) * 0.1), 0.028, 'paint#d8a860'); }
      else if (r < 0.85) for (let q = 0; q < 3; q++) ball(b, x + (q - 1) * 0.09, y + 0.055, z - 0.18, 0.06, 'paint#e8901a', { seg: 7, steps: 4 });
      else marigolds(b, rnd, x, y + 0.09, z - 0.2, 0.12, 0.07, 0.1, 24, 0.07);
    }
  }
  // framed remembrance pictures (plain silhouettes) on the top step
  for (const x of [-0.42, 0.42]) {
    b.box(x - 0.19, 1.34, -1.02, x + 0.19, 1.82, -0.98, 'wood#5a3a1c');
    b.box(x - 0.15, 1.38, -0.985, x + 0.15, 1.78, -0.975, 'paint#c8b490');
    ball(b, x, 1.63, -0.985, 0.065, 'paint#6a543a', { seg: 7, steps: 4 });
    b.tri(V(x - 0.11, 1.38, -0.96), V(x + 0.11, 1.38, -0.96), V(x, 1.56, -0.96), 'paint#6a543a');
  }
  for (let k = 0; k < 9; k++) candle(b, -w / 2 + 0.15 + k * (w - 0.3) / 8, 0, 0.3 + (k % 2) * 0.14, 0.16 + (k % 3) * 0.07);
  marigolds(b, rnd, 0, 0.06, 0.55, w / 2, 0.04, 0.18, 130);
  if (withArch) {
    const r = w / 2 + 0.05;
    for (let i = 0; i <= 26; i++) {
      const a = (i / 26) * Math.PI;
      marigolds(b, rnd, Math.cos(a) * r, 1.05 + Math.sin(a) * 1.55, -0.95, 0.13, 0.13, 0.08, 16, 0.085);
    }
    for (const s of [-1, 1]) for (let y = 0.1; y < 1.05; y += 0.14) marigolds(b, rnd, s * r, y, -0.95, 0.08, 0.07, 0.08, 9);
  }
}

// La Catrina: a skeleton lady in a long gown and a great flowered hat
function catrina(b, rnd, { dress = '#8a1a4a', hat = '#1a1418', scale = 1 } = {}) {
  const S = (v) => v * scale, bone = 'paint#f2eee2';
  b.lathe(0, 0, 0, [[S(0.55), 0], [S(0.42), S(0.35)], [S(0.2), S(0.85)], [S(0.14), S(1.1)]], `fabric${dress}`, { seg: 14 });
  for (let k = 0; k < 3; k++) b.lathe(0, S(0.08 + k * 0.24), 0, [[S(0.55 - k * 0.09), 0], [S(0.5 - k * 0.09), S(0.05)]], 'fabric#1a1014', { seg: 14 });
  b.lathe(0, S(1.1), 0, [[S(0.13), 0], [S(0.2), S(0.25)], [S(0.19), S(0.34)], [S(0.05), S(0.42)]], `fabric${dress}`, { seg: 12 });
  b.cyl(0, S(1.5), 0, S(0.035), S(0.03), S(0.09), bone, { seg: 6 });
  ball(b, 0, S(1.71), S(0.01), S(0.14), bone, { seg: 12, steps: 8, sy: 1.12 });
  b.box(S(-0.065), S(1.55), S(0.02), S(0.065), S(1.62), S(0.12), bone);
  for (const s of [-1, 1]) {
    ball(b, s * S(0.055), S(1.73), S(0.123), S(0.038), 'paint#140c10', { seg: 7, steps: 4 });
    tube(b, [V(s * S(0.18), S(1.4), 0), V(s * S(0.36), S(1.14), S(0.06)), V(s * S(0.16), S(1.12), S(0.24))], S(0.045), S(0.022), bone, 6);
    ball(b, s * S(0.15), S(1.12), S(0.26), S(0.038), bone, { seg: 6, steps: 3 });
  }
  b.box(S(-0.015), S(1.66), S(0.135), S(0.015), S(1.69), S(0.15), 'paint#140c10');
  b.box(S(-0.055), S(1.6), S(0.12), S(0.055), S(1.615), S(0.128), 'paint#2a1a14');
  b.lathe(0, S(1.82), 0, [[S(0.5), 0], [S(0.5), S(0.03)], [S(0.17), S(0.05)], [S(0.15), S(0.2)], [S(0.01), S(0.23)]], `fabric${hat}`, { seg: 16 });
  for (let i = 0; i < 22; i++) {
    const a = rnd() * TAU, r = S(0.14 + rnd() * 0.22);
    ball(b, Math.cos(a) * r, S(1.9 + rnd() * 0.06), Math.sin(a) * r, S(0.045 + rnd() * 0.035), `paint${pick(rnd, ['#ff8a10', '#e8185a', '#f8c020', '#f4ece0'])}`, { seg: 6, steps: 4 });
  }
  for (let i = 0; i < 4; i++) tube(b, [V(S(0.2), S(1.9), S(-0.1)), V(S(0.45 + i * 0.07), S(2.2 - i * 0.05), S(-0.25)), V(S(0.7 + i * 0.05), S(2.1 - i * 0.12), S(-0.45))], S(0.035), S(0.005), 'fabric#6a2a8a', 4);
}

// clipped Indian laurel of the Jardín de la Unión: a square canopy on a short trunk
function mxLaurel(b, kit, far = false) {
  const rnd = kit.rng(290);
  b.cyl(0, -0.3, 0, 0.17, 0.13, 3.3, 'bark#9a9080', { seg: far ? 5 : 8 });
  if (!far) for (const [dx, dz] of [[1, 0.4], [-0.9, -0.3], [0.2, -1], [-0.3, 0.9]]) limb(b, V(0, 2.7, 0), V(dx, 3.5, dz), 0.08, 0.04, 'bark#8a8070', 5);
  // the dark heart of the clipped crown, so no sky shows through
  for (const [dx, dz] of [[0, 0], [0.75, 0.75], [-0.75, 0.75], [0.75, -0.75], [-0.75, -0.75]]) ball(b, dx, 3.8, dz, 1.0, 'leaf#2a4418', { seg: far ? 6 : 9, steps: far ? 4 : 6, sy: 0.82 });
  const n = far ? 90 : 620, s = far ? 0.6 : 0.27;
  for (let i = 0; i < n; i++) {
    let x = rnd() * 2 - 1, y = rnd() * 2 - 1, z = rnd() * 2 - 1;
    const k = Math.max(Math.abs(x), Math.abs(y), Math.abs(z)), push = (0.86 + rnd() * 0.16) / k;
    x *= push; y *= push; z *= push;
    const p = V(x * 1.95, 3.8 + y * 1.0, z * 1.95), nrm = V(x, y + 0.5, z).normalize();
    const t = V(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize().multiplyScalar(s);
    card(b, p.clone().add(t), p.clone().add(V(-t.z, t.x, t.y).multiplyScalar(0.8)), p.clone().sub(t), y > 0.4 ? 'leaf#54802c' : rnd() < 0.5 ? 'leaf#37601f' : 'leaf#456d24', nrm);
  }
}

// a stone donkey-track vault: one 4 m ring of the underground street
function mxVault(b, half, i) {
  const r = half + 1.6, spring = 2.6, seg = 12, stone = i % 5 === 0 ? 'stone#a8957a' : 'rubble#b8a082', dark = 'rubble#8a765c';
  for (const s of [-1, 1]) {
    // the walls, facing inwards
    b.quad(V(s * r, -0.3, s * 2.05), V(s * r, -0.3, -s * 2.05), V(s * r, spring, -s * 2.05), V(s * r, spring, s * 2.05), stone, { double: true });
    for (let y = 0.5; y < spring - 0.3; y += 0.55) b.box(s * r - 0.04, y, -2.05, s * r + 0.04, y + 0.05, 2.05, dark); // courses of the stonework
    // the stone pavement up to the wall, and the lamps that light the tunnel
    const x0 = Math.min(s * half, s * r), x1 = Math.max(s * half, s * r);
    b.quad(V(x0, 0.03, 2.05), V(x1, 0.03, 2.05), V(x1, 0.03, -2.05), V(x0, 0.03, -2.05), 'paving#8a7660', { double: true });
    if (i === 0) b.box(s * r - 0.16, 2.0, -0.18, s * r + 0.16, 2.35, 0.18, { l: 'glass', c: '#ffe0a0', glow: 3.5, glowColor: '#ffb850' }, { bottom: true });
    b.box(s * r - 0.12, spring - 0.14, -2.05, s * r + 0.12, spring + 0.05, 2.05, 'stone#c8b696', { bottom: true });
  }
  for (let k = 0; k < seg; k++) {
    const a = (k / seg) * Math.PI, c = ((k + 1) / seg) * Math.PI;
    const p = (t, z) => V(Math.cos(t) * r, spring + Math.sin(t) * r * 0.62, z);
    b.quad(p(a, -2.05), p(c, -2.05), p(c, 2.05), p(a, 2.05), i % 4 === 0 ? 'stone#b8a486' : dark, { double: true });
  }
}
// the arched stone mouth of a tunnel, facing +z
function mxPortal(b, kit, half, region) {
  const r = half + 1.6, spring = 2.6, rnd = kit.rng(300);
  for (const s of [-1, 1]) {
    b.box(s * r, -1, -0.6, s * (r + 1.1), spring, 0.5, 'stone#c0ac8c');
    b.box(s * (r + 1.1), -1, -0.8, s * (r + 9), spring + 3.6, 0.1, 'rubble#a8906c');
    b.box(s * (r + 9), -4, -1.2, s * (r + 16), spring + 1.6, -0.4, 'rubble#9a8262');
  }
  const top = spring + r * 0.62 + 2.6, seg = 16;
  for (let k = 0; k < seg; k++) {
    const a = Math.PI - (k / seg) * Math.PI, c = Math.PI - ((k + 1) / seg) * Math.PI;
    const p = V(Math.cos(a) * r, spring + Math.sin(a) * r * 0.62, 0.3), q = V(Math.cos(c) * r, spring + Math.sin(c) * r * 0.62, 0.3);
    b.quad(p, q, V(q.x, top, 0.3), V(p.x, top, 0.3), 'rubble#b09878');
    // voussoirs
    const P = V(Math.cos(a) * (r + 0.75), spring + Math.sin(a) * (r * 0.62 + 0.75), 0.55), Q = V(Math.cos(c) * (r + 0.75), spring + Math.sin(c) * (r * 0.62 + 0.75), 0.55);
    b.quad(V(p.x, p.y, 0.55), V(q.x, q.y, 0.55), Q, P, k % 2 ? 'stone#d8c4a0' : 'stone#c0aa88');
  }
  b.box(-r - 1.1, top, -0.8, r + 1.1, top + 0.4, 0.6, 'stone#d8c8a8', { bottom: true });
  for (let k = 0; k < 4; k++) creeper(b, rnd, -r + k * (r * 2) / 3, top + 0.4, 0.5, 1.8, 2.2, 90, ['fabric#d8247c', 'leaf#5a8a2a']);
  b.sign(region, 0, top - 0.75, 0.6, { width: 4.2, back: false });
}

// the Teatro Juárez: twelve columns, a frieze with eight muses above, lions on the steps
function mxTeatro(b) {
  const stone = 'stone#d9c8a0', trim = 'plaster#efe2c0', green = { l: 'metal', c: '#4a6a58', metal: 0.7, rough: 0.45 };
  b.box(-14, -3, -10, 14, 1.8, 2, 'stone#8a9a7a');
  for (let k = 0; k < 9; k++) b.box(-11 - k * 0.12, 1.8 - (k + 1) * 0.2, 2 + k * 0.42, 11 + k * 0.12, 1.8 - k * 0.2, 2.45 + k * 0.42, 'stone#c8b890');
  b.facade({ x0: -12.5, x1: 12.5, y0: 1.8, z: -2.2, floors: 2, fh: 4.4, bays: 7, wall: 'plaster#a8382a', win: 'archwindow', frame: trim, door: [2, 3, 4], doorFill: 'door#5a3418', ww: 0.55 });
  for (const s of [-1, 1]) b.quad(V(s * 12.5, 1.8, -2.2 * s), V(s * 12.5, 1.8, -10), V(s * 12.5, 10.6, -10), V(s * 12.5, 10.6, -2.2 * s), stone, { double: true });
  b.box(-12.5, 1.8, -10, 12.5, 10.6, -2.3, stone, { top: true });
  for (let k = 0; k < 12; k++) column(b, -11.6 + k * 2.11, 1.8, 0.9, 8.4, 0.38, trim, 12);
  b.box(-13, 10.2, -3, 13, 11.6, 1.7, trim, { bottom: true });
  for (let x = -12.6; x < 12.6; x += 0.7) b.box(x, 11.6, 1.45, x + 0.3, 11.85, 1.75, stone);
  b.box(-13.2, 11.85, -10.2, 13.2, 12.4, 1.95, stone, { bottom: true });
  for (let k = 0; k < 8; k++) {
    const x = -10.5 + k * 3;
    b.box(x - 0.4, 12.4, 0.6, x + 0.4, 13.0, 1.4, trim);
    b.lathe(x, 13.0, 1.0, [[0.42, 0], [0.2, 0.9], [0.16, 1.45], [0.26, 1.75], [0.08, 1.95]], green, { seg: 9 });
    ball(b, x, 15.14, 1.0, 0.17, green, { seg: 8, steps: 5 });
    b.beam(V(x + 0.18, 14.6, 1.05), V(x + 0.55, 15.3 + (k % 2) * 0.3, 1.2), 0.08, green);
    b.beam(V(x - 0.18, 14.6, 1.05), V(x - 0.42, 14.1, 1.35), 0.08, green);
  }
  for (const s of [-1, 1]) {
    b.box(s * 12.4 - 0.7, -1, 2.4, s * 12.4 + 0.7, 1.7, 4.8, stone);
    b.at(s * 12.4, 0.45, 3.6, 0, () => { // bronze lion lying
      tube(b, [V(0, 1.55, -0.9), V(0, 1.65, 0.1), V(0, 1.9, 0.55)], 0.3, 0.36, green, 9);
      ball(b, 0, 2.25, 0.75, 0.36, green); ball(b, 0, 2.2, 1.06, 0.15, green, { seg: 7, steps: 4 });
      for (const q of [-1, 1]) tube(b, [V(q * 0.25, 1.5, 0.4), V(q * 0.27, 1.36, 1.2)], 0.12, 0.1, green, 7);
    });
    for (const z of [3, 4.6]) b.at(s * 11.2, 1.0, z, 0, () => lamp(b, { h: 3, iron: 'metal#1e2a24' }));
  }
}
// the Basilica of Our Lady of Guanajuato: ochre front, red trim, two unlike towers and a dome
function mxBasilica(b) {
  const ochre = 'plaster#e8a832', red = 'plaster#a8321e', stone = 'stone#e8d4a8';
  b.box(-9, -3, -16, 9, 1.0, 1, 'stone#a89878');
  for (let k = 0; k < 6; k++) b.box(-6, 1 - (k + 1) * 0.2, 1 + k * 0.4, 6, 1 - k * 0.2, 1.4 + k * 0.4, 'stone#c8b490');
  b.facade({ x0: -5, x1: 5, y0: 1, z: 0, floors: 1, fh: 6.4, bays: 3, wall: ochre, win: 'archwindow', door: 1, doorFill: 'door#4a2a14', frame: stone, ww: 0.4, wh: 0.5 });
  b.facade({ x0: -5, x1: 5, y0: 7.4, z: 0, floors: 1, fh: 4.4, bays: 3, wall: ochre, win: 'archwindow', frame: stone, ww: 0.4 });
  for (const x of [-2.2, -1.3, 1.3, 2.2]) column(b, x, 1, 0.45, 5.4, 0.22, stone, 8);
  for (const x of [-1.6, 1.6]) column(b, x, 7.4, 0.3, 3.6, 0.18, stone, 8);
  for (const y of [7.2, 11.6]) b.box(-5.2, y, -0.4, 5.2, y + 0.45, 0.6, red, { bottom: true });
  b.tri(V(-3, 12.05, 0.1), V(3, 12.05, 0.1), V(0, 14, 0.1), ochre);
  b.beam(V(-3.1, 12.1, 0.2), V(0, 14.1, 0.2), 0.3, stone); b.beam(V(3.1, 12.1, 0.2), V(0, 14.1, 0.2), 0.3, stone);
  b.beam(V(0, 14.1, 0.1), V(0, 15.2, 0.1), 0.1, 'metal#2a2a2a'); b.beam(V(-0.3, 14.85, 0.1), V(0.3, 14.85, 0.1), 0.1, 'metal#2a2a2a');
  b.box(-5, 1, -16, 5, 11.6, -0.1, ochre);
  for (const [x, levels] of [[-7, 3], [7, 2]]) {
    b.box(x - 2, 1, -4, x + 2, 11.6, 0.2, ochre);
    b.quad(V(x - 0.5, 8, 0.25), V(x + 0.5, 8, 0.25), V(x + 0.5, 9.8, 0.25), V(x - 0.5, 9.8, 0.25), 'archwindow');
    b.box(x - 2.2, 11.6, -4.2, x + 2.2, 12.1, 0.4, red, { bottom: true });
    for (let l = 0; l < levels; l++) {
      const y = 12.1 + l * 3.5, q = 1.6 - l * 0.3;
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box(x + sx * q - 0.3, y, -1.9 + sz * q - 0.3, x + sx * q + 0.3, y + 3.0, -1.9 + sz * q + 0.3, ochre);
      for (const a of [0, 1, 2, 3]) b.at(x, y, -1.9, (a * Math.PI) / 2, () => arch(b, 0, 2.0, q, q - 0.35, 0.35, 0.3, stone, { seg: 8 }));
      b.cyl(x, y + 1.2, -1.9, 0.45, 0.3, 0.7, 'metal#4a3a1c', { seg: 9 });
      b.box(x - q - 0.45, y + 3.0, -1.9 - q - 0.45, x + q + 0.45, y + 3.5, -1.9 + q + 0.45, stone, { bottom: true });
    }
    const y = 12.1 + levels * 3.5;
    b.dome(x, y, -1.9, 1.1, red, { h: 1.5, seg: 14 });
    b.cyl(x, y + 1.45, -1.9, 0.25, 0.2, 0.6, stone, { seg: 8 });
    b.beam(V(x, y + 2, -1.9), V(x, y + 3, -1.9), 0.08, 'metal#2a2a2a'); b.beam(V(x - 0.3, y + 2.65, -1.9), V(x + 0.3, y + 2.65, -1.9), 0.08, 'metal#2a2a2a');
  }
  b.cyl(0, 11.6, -10, 4.2, 4.2, 3.2, ochre, { seg: 8 });
  for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU + TAU / 16; b.at(0, 0, -10, -a + Math.PI / 2, () => b.quad(V(-0.6, 12.1, 3.92), V(0.6, 12.1, 3.92), V(0.6, 14.2, 3.92), V(-0.6, 14.2, 3.92), 'archwindow')); }
  b.cyl(0, 14.8, -10, 4.5, 4.5, 0.4, stone, { seg: 8 });
  b.dome(0, 15.2, -10, 4.1, red, { h: 4.4, seg: 20 });
  b.cyl(0, 19.4, -10, 0.9, 0.8, 1.6, ochre, { seg: 8 });
  b.dome(0, 21, -10, 0.9, red, { seg: 10 });
  b.beam(V(0, 21.8, -10), V(0, 23.2, -10), 0.1, 'metal#2a2a2a');
}
// the wrought-iron bandstand
function mxKiosk(b) {
  const iron = 'metal#2a4a3c';
  b.cyl(0, -0.5, 0, 3.6, 3.4, 1.5, 'stone#b8a486', { seg: 8 });
  b.cyl(0, 1.0, 0, 3.55, 3.55, 0.12, 'stone#d8c8a8', { seg: 8 });
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * TAU, c = ((k + 1) / 8) * TAU, p = V(Math.sin(a) * 3.0, 1.12, Math.cos(a) * 3.0), q = V(Math.sin(c) * 3.0, 1.12, Math.cos(c) * 3.0);
    b.cyl(p.x, 1.12, p.z, 0.08, 0.06, 2.7, iron, { seg: 7 });
    b.railing(p.clone(), q.clone(), 0.85, iron, { gap: 0.19 });
    for (let i = 0; i < 6; i++) {
      const u = i / 6, v = (i + 1) / 6, y = (t) => 3.82 - 0.55 * (1 - Math.sin(Math.PI * t));
      b.beam(p.clone().lerp(q, u).setY(y(u)), p.clone().lerp(q, v).setY(y(v)), 0.06, iron);
    }
  }
  b.lathe(0, 3.82, 0, [[3.75, 0], [3.5, 0.22], [2.2, 0.62], [1.0, 1.2], [0.35, 1.75], [0.12, 2.0]], { l: 'metal', c: '#3a6252', metal: 0.5, rough: 0.5 }, { seg: 8, flat: true });
  b.lathe(0, 5.82, 0, [[0.18, 0], [0.24, 0.2], [0.04, 0.45], [0.03, 1.0]], 'metal#c8a848', { seg: 8 });
  for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU + TAU / 16; ball(b, Math.sin(a) * 2.7, 3.45, Math.cos(a) * 2.7, 0.14, { l: 'glass', c: '#fff0d0', glow: 2.4, glowColor: '#ffd090' }, { seg: 7, steps: 4 }); }
}
// Mercado Hidalgo: the iron-and-glass market hall with its clock tower
function mxMercado(b, sign) {
  const pink = 'stone#d8b096', iron = 'metal#4a5a52';
  b.box(-13, -3, -16, 13, 0.4, 0.4, 'stone#a89480');
  for (const x of [-12.2, -7.4, -2.8, 2.8, 7.4, 12.2]) b.box(x - 0.8, 0.4, -0.6, x + 0.8, 6.6, 0.2, pink);
  for (const [x, r] of [[-9.8, 1.6], [-5.1, 1.5], [0, 2.0], [5.1, 1.5], [9.8, 1.6]]) {
    arch(b, x, 4.2, -0.2, r, 0.45, 0.8, 'stone#e8c8aa', { seg: 12 });
    spandrel(b, x, 4.2, 0.0, r + 0.4, 6.6, pink, 12);
    for (let k = -3; k <= 3; k++) b.beam(V(x + (k * r) / 4, 2.9, -0.5), V(x + (k * r) / 4, 4.2 + Math.sqrt(Math.max(0, 1 - (k / 4) ** 2)) * r, -0.5), 0.05, iron);
    b.quad(V(x - r, 4.15, -0.55), V(x + r, 4.15, -0.55), V(x + r, 4.3, -0.55), V(x - r, 4.3, -0.55), iron);
  }
  b.box(-13, 6.6, -16, 13, 7.3, 0.4, 'stone#e8d0b4', { bottom: true });
  // the long barrel roof of glass and iron
  for (let k = 0; k < 14; k++) {
    const a = (k / 14) * Math.PI, c = ((k + 1) / 14) * Math.PI, p = (t, z) => V(Math.cos(t) * 9.5, 7.3 + Math.sin(t) * 5.2, z);
    b.quad(p(a, -15.5), p(a, -1), p(c, -1), p(c, -15.5), 'glass#8ab0b0', { double: true });
    b.beam(p(a, -0.95), p(c, -0.95), 0.18, iron);
    b.tri(p(c, -1), p(a, -1), V(0, 7.3, -1), 'glass#7aa0a8');
    b.beam(V(0, 7.3, -0.9), p(a, -0.9), 0.08, iron);
  }
  b.box(-2, 7.3, -2.4, 2, 13.6, 0.0, pink);
  for (let k = 0; k < 24; k++) {
    const a = (k / 24) * TAU, c = ((k + 1) / 24) * TAU;
    b.tri(V(0, 11.5, 0.06), V(Math.cos(a) * 1.25, 11.5 + Math.sin(a) * 1.25, 0.06), V(Math.cos(c) * 1.25, 11.5 + Math.sin(c) * 1.25, 0.06), { l: 'paint', c: '#f6f0dc', glow: 1.2 });
  }
  b.beam(V(0, 11.5, 0.1), V(0, 12.5, 0.1), 0.09, 'metal#1a1a1a'); b.beam(V(0, 11.5, 0.1), V(0.62, 11.2, 0.1), 0.11, 'metal#1a1a1a');
  b.box(-2.3, 13.6, -2.7, 2.3, 14.1, 0.3, 'stone#e8d0b4', { bottom: true });
  b.hip(0, 14.1, -1.2, 4.4, 2.8, 2.6, 'metal#5a7a6a', { over: 0.2 });
  b.sign(sign, 0, 8.4, 0.08, { width: 3.8, back: false });
}
// the hilltop statue: a workman holding a torch high, on a great plinth
function mxPipila(b) {
  const pink = 'stone#c89880';
  b.box(-6, -3, -6, 6, 1.4, 6, pink);
  b.box(-4, 1.4, -4, 4, 2.6, 4, 'stone#d8b098');
  b.box(-2.2, 2.6, -2.2, 2.2, 7.6, 2.2, pink);
  b.box(-2.7, 7.6, -2.7, 2.7, 8.4, 2.7, 'stone#d8b098', { bottom: true });
  const st = 'stone#b8a894';
  for (const s of [-1, 1]) tube(b, [V(s * 1.0, 8.4, s * 0.3), V(s * 0.75, 11.2, 0), V(s * 0.4, 13.0, 0)], 0.55, 0.7, st, 9);
  tube(b, [V(0, 12.8, 0), V(0, 15.0, 0.1), V(0, 16.6, 0.15)], 1.0, 1.25, st, 10);
  ball(b, 0, 18.0, 0.2, 0.8, st, { seg: 12, steps: 8 });
  tube(b, [V(0.9, 16.3, 0), V(2.1, 17.8, 0.1), V(2.3, 20.4, 0.2)], 0.45, 0.3, st, 8);
  tube(b, [V(-0.9, 16.3, 0), V(-1.6, 14.4, 0.6), V(-0.9, 13.6, 1.1)], 0.45, 0.3, st, 8);
  b.cyl(2.3, 20.4, 0.2, 0.2, 0.55, 1.4, st, { seg: 9 });
  for (let k = 0; k < 9; k++) { const a = (k / 9) * TAU; b.blade(V(2.3 + Math.cos(a) * 0.45, 21.8, 0.2 + Math.sin(a) * 0.45), V(2.3 + Math.cos(a + 1) * 0.3, 21.8, 0.2 + Math.sin(a + 1) * 0.3), V(2.3 + Math.cos(a) * 0.15, 23.2 + (k % 3) * 0.3, 0.2), { l: 'paint', c: '#ffa832', glow: 3, glowColor: '#ff8a20' }); }
}
// a grave dressed for the night: low tomb, cross, marigolds and candles
function mxGrave(b, kit, i) {
  const rnd = kit.rng(330 + i), stone = ['plaster#e8e2d4', 'plaster#7aa8c0', 'plaster#e8b8a0'][i];
  b.box(-0.6, -0.5, -1.2, 0.6, 0.35, 1.1, stone);
  b.box(-0.5, 0.35, -1.2, 0.5, 1.0 + i * 0.15, -0.95, stone);
  b.beam(V(0, 1.0, -1.08), V(0, 1.85, -1.08), 0.11, i === 1 ? 'metal#2a2a2a' : 'plaster#f0ece0');
  b.beam(V(-0.28, 1.55, -1.08), V(0.28, 1.55, -1.08), 0.11, i === 1 ? 'metal#2a2a2a' : 'plaster#f0ece0');
  marigolds(b, rnd, 0, 0.45, -0.1, 0.46, 0.08, 0.9, 130);
  marigolds(b, rnd, 0, 1.15, -0.92, 0.4, 0.2, 0.08, 40);
  for (let k = 0; k < 7; k++) candle(b, -0.45 + (k % 2) * 0.9, 0.35, -0.8 + k * 0.28, 0.15 + rnd() * 0.15);
}
// an old rounded family saloon still everywhere in Mexico (the "vocho"); front = -z
function mxVocho(b, colour) {
  const paint = { l: 'paint', c: colour, rough: 0.28, metal: 0.3 }, glass = { l: 'glass', c: '#6d8496', metal: 0.6 };
  loft(b, [[-2.0, 0.42, 0.5, 0.68], [-1.75, 0.62, 0.42, 0.86], [-1.1, 0.72, 0.4, 0.98], [-0.6, 0.78, 0.36, 1.04], [0.4, 0.8, 0.36, 1.06], [1.2, 0.76, 0.4, 1.06], [1.75, 0.64, 0.44, 0.92], [2.0, 0.45, 0.52, 0.72]], paint, { round: 0.3 });
  loft(b, [[-0.72, 0.62, 1.0, 1.1], [-0.35, 0.68, 1.0, 1.46], [0.2, 0.68, 1.0, 1.55], [0.85, 0.66, 1.0, 1.44], [1.35, 0.56, 1.0, 1.14]], paint, { round: 0.34 });
  b.quad(V(-0.52, 1.1, -0.66), V(0.52, 1.1, -0.66), V(0.48, 1.4, -0.41), V(-0.48, 1.4, -0.41), glass, { double: true });
  b.quad(V(0.42, 1.14, 1.34), V(-0.42, 1.14, 1.34), V(-0.42, 1.38, 1.02), V(0.42, 1.38, 1.02), glass, { double: true });
  for (const s of [-1, 1]) {
    b.quad(V(s * 0.692, 1.1, -0.4), V(s * 0.692, 1.1, 0.24), V(s * 0.66, 1.4, 0.22), V(s * 0.66, 1.4, -0.3), glass, { double: true });
    b.quad(V(s * 0.69, 1.1, 0.32), V(s * 0.66, 1.1, 0.95), V(s * 0.64, 1.3, 0.82), V(s * 0.66, 1.4, 0.32), glass, { double: true });
    for (const z of [-1.25, 1.3]) {
      tube(b, [V(s * 0.72, 0.36, z - 0.5), V(s * 0.8, 0.72, z - 0.3), V(s * 0.82, 0.8, z), V(s * 0.8, 0.72, z + 0.3), V(s * 0.72, 0.36, z + 0.5)], 0.13, 0.13, paint, 8);
      wheel(b, s * 0.76, 0.33, z, 0.33, 0.18);
    }
    b.box(s * 0.86 - 0.11, 0.34, -0.72, s * 0.86 + 0.11, 0.4, 0.8, 'metal#3a3c40');
    ball(b, s * 0.55, 0.82, -1.84, 0.12, { l: 'glass', c: '#fff6da', glow: 2 }, { seg: 9, steps: 5 });
    ball(b, s * 0.55, 0.72, 1.92, 0.08, { l: 'glass', c: '#c81a12', glow: 1.3 }, { seg: 7, steps: 4 });
  }
  for (const z of [-2.06, 2.06]) tube(b, [V(-0.78, 0.45, z * 0.92), V(-0.5, 0.45, z), V(0.5, 0.45, z), V(0.78, 0.45, z * 0.92)], 0.05, 0.05, 'metal#dfe4ea', 6);
}
// donkey of the callejoneada, hung with clay jugs
async function guanajuatoInit(assets, kit) {
  await prewarm(kit, [['donkey', {}, 0]]);
  const parts = {};
  const half = 3.4;
  const S = (t, o = {}) => kit.sign({ w: 3.0, h: 0.6, lines: [{ t, size: 0.34, font: kit.fonts.serif }], bg: '#f4ead0', fg: '#7a2418', border: '#7a2418', wear: 0.8, ...o });
  const signs = {
    tunnel: S('CALLE SUBTERRÁNEA', { w: 4.2, h: 0.7, bg: '#e8d8b4' }),
    mercado: S('MERCADO HIDALGO', { w: 3.8, bg: '#3a5a4a', fg: '#f4ead0', border: '#f4ead0' }),
    pan: S('PAN DE MUERTO', { bg: '#7a2a6a', fg: '#ffe0a0', border: '#ffe0a0', lit: 0.5 }),
    elote: S('ELOTES · ESQUITES', { bg: '#1f6a5a', fg: '#fff0c0', border: '#fff0c0', lit: 0.4 }),
    cafe: S('CAFÉ DEL JARDÍN', { lit: 0.3 }),
    dulces: S('DULCES TÍPICOS', { bg: '#a8321e', fg: '#ffe8b0', border: '#ffe8b0', lit: 0.3 }),
    beso: S('CALLEJÓN DEL BESO', { bg: '#f4ead0' }),
  };
  for (let i = 0; i < 8; i++) parts[`mx_cas${i}`] = kit.make((b) => mxHouse(b, kit, i));
  for (let i = 0; i < 6; i++) parts[`mx_hill${i}`] = kit.make((b) => mxHill(b, kit, i));
  parts.mx_laurel = kit.makeLod((b) => mxLaurel(b, kit), (b) => mxLaurel(b, kit, true));
  parts.mx_vault0 = kit.make((b) => mxVault(b, half, 0));
  parts.mx_vault1 = kit.make((b) => mxVault(b, half, 1));
  parts.mx_lamp = kit.make((b) => lamp(b, { h: 3.6, arms: 2, iron: 'metal#1e2a24' }));
  parts.mx_bench = kit.make((b) => bench(b, { wood: 'metal#2a4a3c', iron: 'metal#2a4a3c' }));
  for (let i = 0; i < 3; i++) parts[`mx_grave${i}`] = kit.make((b) => mxGrave(b, kit, i));
  parts.mx_vochoA = kit.make((b) => mxVocho(b, '#2f9a7a'));
  parts.mx_vochoB = kit.make((b) => mxVocho(b, '#e8a820'));
  parts.mx_vochoC = kit.make((b) => mxVocho(b, '#c8301e'));
  grow(parts, kit, 'mx_agave', { species: 'agave', h: 1.8 });
  grow(parts, kit, 'mx_nopal', { species: 'prickly', h: 2.2 });
  grow(parts, kit, 'mx_mezquite', { species: 'acacia', h: 6 });
  grow(parts, kit, 'mx_pirul', { species: 'willow', h: 7 });
  grow(parts, kit, 'mx_jaca', { species: 'jacaranda', h: 8 });
  tuft(parts, kit, 'mx_cempa', 'yellow', 0.72, 0.8, '#ff9a20');
  tuft(parts, kit, 'mx_mano', 'poppy', 0.7, 0.8, '#d8207a'); // mano de león, the crimson cockscomb
  tuft(parts, kit, 'mx_dry', 'tussock', 0.6, 0.7, '#d8c088');
  parts.mx_corn = kit.make((b) => { // dried maize stooks of early November
    const rnd = kit.rng(340);
    for (let i = 0; i < 46; i++) {
      const a = rnd() * TAU, r = rnd() * 0.45, x = Math.cos(a) * r, z = Math.sin(a) * r, top = V(x * 0.25 + (rnd() - 0.5) * 0.2, 1.5 + rnd() * 0.6, z * 0.25);
      card(b, V(x - 0.05, 0, z), V(x + 0.05, 0, z), top, rnd() < 0.5 ? 'thatch#d8b868' : 'thatch#b89850', V(x, 0.5, z).normalize());
    }
    b.cyl(0, 0.85, 0, 0.22, 0.2, 0.08, 'thatch#8a6a38', { seg: 9 });
  });

  const events = {
    cempafield(f) {
      // harvest cart piled with flowers at the edge of the field
      f.build((b) => {
        b.box(-1.4, 0.75, -0.9, 1.4, 0.85, 0.9, 'wood#8a6a44', { bottom: true });
        for (const s of [-1, 1]) {
          b.box(-1.4, 0.85, s * 0.9 - 0.04, 1.4, 1.35, s * 0.9 + 0.04, 'wood#7a5a38');
          b.at(-0.5, 0, s * 1.05, Math.PI / 2, () => wheel(b, 0.001, 0.62, 0, 0.62, 0.1, { tyre: 'wood#4a3420', hub: 'wood#8a6a44' }));
        }
        b.beam(V(1.4, 0.8, 0), V(3, 0.25, 0), 0.1, 'wood#6a4a2a');
        const rnd = kit.rng(352);
        marigolds(b, rnd, 0, 1.35, 0, 1.3, 0.42, 0.85, 520, 0.11);
        for (let k = 0; k < 6; k++) marigolds(b, rnd, 2.2 + rnd() * 1.6, 0.2, 1.4 + rnd() * 1.4, 0.35, 0.22, 0.3, 70, 0.1);
      }, f.at, f.half + 4.6, { rot: 0.5 });
    },
    hacienda(f) {
      f.build((b) => {
        const rnd = kit.rng(354), wall = 'plaster#d8702e';
        b.box(-15, -3, -8, 15, 0.2, 1, 'rubble#a89070');
        for (let i = 0; i < 8; i++) {
          const x = -13.5 + i * 3.4;
          column(b, x, 0.2, 0.6, 2.7, 0.22, 'stone#d8c4a0', 8);
          if (i < 7) { arch(b, x + 1.7, 2.9, 0.6, 1.45, 0.3, 0.45, 'plaster#f4e8d0', { seg: 10 }); spandrel(b, x + 1.7, 2.9, 0.62, 1.7, 4.9, wall, 10); }
        }
        b.facade({ x0: -13.5, x1: 10.3, y0: 0.2, z: -2.2, floors: 1, fh: 3.4, bays: 7, wall, win: 'shutters#3a5a4a', door: 3, frame: 'plaster#f4e8d0' });
        b.box(-13.8, 4.9, -8, 10.7, 5.5, 0.9, 'plaster#f4e8d0', { bottom: true });
        b.box(-13.5, 0.2, -8, 10.3, 4.9, -2.3, wall);
        b.box(11.2, 0, -6, 15, 8, -2, wall); b.hip(13.1, 8, -4, 4, 4.2, 1.6, 'tile#b8603c', { over: 0.35 });
        arch(b, 13.1, 6.3, -1.95, 0.7, 0.2, 0.15, 'plaster#f4e8d0', { seg: 8 });
        b.cyl(13.1, 6.0, -2.3, 0.4, 0.26, 0.6, 'metal#4a3a1c', { seg: 9 });
        for (let k = 0; k < 7; k++) pot(b, rnd, -12 + k * 3.4, 0.2, 0.0, { r: 0.3, bloom: 'fabric#e8185a' });
        creeper(b, rnd, -12, 5.5, 0.9, 5, 3, 340, ['fabric#d8247c', 'fabric#ee4a93']);
      }, f.at + 16, -(f.half + 17), { face: 'road' });
    },
    burro(f) {
      for (let i = 0; i < 2; i++) f.build((b) => donkey(b, { coat: i ? '#8a8078' : '#6a584a' }), f.at + i * 3.4, f.half + 2.4 + i * 0.8, { rot: f.heading(f.at) + Math.PI - 0.3 + i * 0.6 });
      f.build((b) => { // a load of firewood by the wall
        for (let k = 0; k < 26; k++) limb(b, V(-0.9, 0.08 + (k % 4) * 0.15, -0.6 + (k / 26) * 1.2), V(0.9, 0.08 + (k % 4) * 0.15, -0.55 + (k / 26) * 1.2), 0.07, 0.07, 'bark#8a6a4a', 6);
      }, f.at - 4, f.half + 3.4);
    },
    capilla(f) {
      f.build((b) => {
        const rnd = kit.rng(356);
        b.box(-1.8, -1, -1.6, 1.8, 0.2, 1.8, 'rubble#a89070');
        b.box(-1.4, 0.2, -1.2, 1.4, 2.8, 0.8, 'plaster#f4ece0');
        b.dome(0, 2.8, -0.2, 1.25, 'plaster#c8502a', { h: 1.0 });
        b.beam(V(0, 3.75, -0.2), V(0, 4.7, -0.2), 0.09, 'metal#2a2a2a'); b.beam(V(-0.3, 4.35, -0.2), V(0.3, 4.35, -0.2), 0.09, 'metal#2a2a2a');
        b.quad(V(-0.55, 0.3, 0.82), V(0.55, 0.3, 0.82), V(0.55, 1.8, 0.82), V(-0.55, 1.8, 0.82), 'door#3a2a1a');
        arch(b, 0, 1.8, 0.82, 0.55, 0.16, 0.12, 'plaster#c8502a');
        marigolds(b, rnd, 0, 0.35, 1.35, 1.2, 0.14, 0.35, 260);
        for (let k = 0; k < 8; k++) candle(b, -1.3 + k * 0.37, 0.2, 1.55, 0.14 + (k % 3) * 0.08);
      }, f.at, -(f.half + 4.8), { face: 'road' });
    },
    tunastall(f) {
      for (let i = 0; i < 2; i++) f.build((b) => stall(b, kit.rng(360 + i), { cloth: ['#1f6a5a', '#e8dcc0'], goods: ['#c8185a', '#8aaa30', '#e8741a'] }), f.at + i * 4.2, f.half + 3.0, { face: 'road' });
    },
    tunnel(f) {
      const n = Math.round(f.span / 4);
      for (let i = 0; i < n; i++) f.put(i % 4 === 0 ? 'mx_vault0' : 'mx_vault1', f.at + 2 + i * 4, 0, { y: f.roadY(f.at + 2 + i * 4), rot: f.heading(f.at + 2 + i * 4), scale: [1, 1, 1.02] });
      for (let i = 0; i < n; i += 3) {
        for (const side of [-1, 1]) f.build((b) => lampBracket(b, 0, 0, 0), f.at + 4 + i * 4, side * (half + 1.55), { face: 'road', y: f.roadY(f.at) + 3.0 });
      }
      // the sodium lamps along both walls, alight all day as in the real tunnels
      const lamps = new THREE.InstancedMesh(f.own(new THREE.BoxGeometry(0.14, 0.2, 0.55)), kit.own(new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 2.0, 0.85) })), n);
      const m4 = new THREE.Matrix4();
      for (let i = 0; i < n; i++) {
        const s = f.at + 2 + i * 4, side = i % 2 ? 1 : -1;
        const p = f.pos(s, side * (half + 1.48), f.roadY(s) + 2.95);
        lamps.setMatrixAt(i, m4.makeRotationY(f.heading(s)).setPosition(p));
      }
      f.group.add(lamps);
      for (const [s, turn] of [[f.at, 0], [f.at + n * 4, Math.PI]]) {
        f.build((b) => mxPortal(b, kit, half, signs.tunnel), s, 0, { y: f.roadY(s), rot: f.heading(s) + turn });
      }
    },
    beso(f) {
      f.build((b) => {
        const rnd = kit.rng(362);
        for (const s of [-1, 1]) {
          b.at(s * 4.4, 0, -4, -s * Math.PI / 2, () => {
            house(b, rnd, { w: 8, d: 7, floors: 3, gf: 3.2, fh: 3, wall: s < 0 ? 'plaster#e8a020' : 'plaster#c2255c', trim: 'plaster#f6efdc', base: 'rubble#a89478', bays: 2, win: 'shutters#6a4a30', door: s < 0 ? 0 : 1, grille: true });
          });
          b.box(s * 0.88, -0.2, -0.02, s * 7.94, 1.05, 0.06, s < 0 ? 'plaster#9a3418' : 'plaster#5a1a3a');
          b.box(s * 0.88, 1.05, -0.02, s * 7.94, 1.13, 0.09, 'plaster#f6efdc');
          for (const gx of [s * 2.6, s * 5.9]) { // iron grilles with flower boxes on the ground floor
            for (let q = 0; q <= 5; q++) b.beam(V(gx - 0.55 + q * 0.22, 1.05, 0.14), V(gx - 0.55 + q * 0.22, 2.55, 0.14), 0.025, 'metal#1e2224');
            for (const y of [1.05, 2.55]) b.beam(V(gx - 0.56, y, 0.14), V(gx + 0.56, y, 0.14), 0.04, 'metal#1e2224');
            b.box(gx - 0.55, 0.86, 0.02, gx + 0.55, 1.02, 0.24, 'paint#a8583a', { bottom: true });
            herbs(b, rnd, gx, 1.08, 0.18, 0.45, 40, ['leaf#4d7a2a', 'fabric#d8183a'], 0.09);
          }
          lampBracket(b, s * 4.2, 3.0, 0);
          // the two balconies that all but touch
          const x0 = s * 0.95, x1 = s * 0.14;
          b.box(Math.min(x0, x1) , 6.2, -3.4, Math.max(x0, x1), 6.34, -1.6, 'stone#c8b490', { bottom: true });
          b.railing(V(x1, 6.34, -3.4), V(x1, 6.34, -1.6), 0.9, 'metal#1e2224', { gap: 0.16 });
          for (const z of [-3.4, -1.6]) b.railing(V(x0, 6.34, z), V(x1, 6.34, z), 0.9, 'metal#1e2224', { gap: 0.16 });
          for (let k = 0; k < 3; k++) pot(b, rnd, s * 0.6, 6.34, -3.1 + k * 0.65, { r: 0.12, bloom: 'fabric#e8185a' });
        }
        for (let k = 0; k < 9; k++) b.box(-0.9, k * 0.16 - 0.14, -1.2 - k * 0.7, 0.9, k * 0.16 + 0.02, -0.5 - k * 0.7, 'stone#b8a488');
        b.beam(V(-0.92, 4.2, -0.6), V(0.92, 4.2, -0.6), 0.08, 'metal#1e2224');
        b.sign(signs.beso, 0, 3.8, -0.55, { width: 1.8 });
        marigolds(b, rnd, -0.65, 0.2, -0.5, 0.22, 0.14, 0.2, 60);
        for (let k = 0; k < 6; k++) candle(b, 0.55 + (k % 2) * 0.2, 0, -0.3 - k * 0.14);
      }, f.at, f.half + 3.4, { face: 'road' });
    },
    elote(f) {
      f.build((b) => {
        const rnd = kit.rng(364);
        b.box(-0.9, 0.55, -0.45, 0.9, 1.0, 0.45, 'metal#d8d8d4', { bottom: true });
        for (const s of [-1, 1]) wheel(b, s * 0.75, 0.3, 0.5, 0.3, 0.07);
        for (const x of [-0.45, 0.4]) { b.cyl(x, 1.0, 0, 0.3, 0.3, 0.34, 'metal#b8bcc0', { seg: 12 }); for (let k = 0; k < 8; k++) limb(b, V(x - 0.12 + rnd() * 0.24, 1.3, -0.1 + rnd() * 0.2), V(x - 0.15 + rnd() * 0.3, 1.52, -0.12 + rnd() * 0.24), 0.04, 0.03, 'paint#e8c848', 6); }
        b.beam(V(0, 1, -0.3), V(0, 2.5, -0.3), 0.04, 'metal#8a8e92');
        for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU, c = ((i + 1) / 8) * TAU; b.blade(V(0, 2.75, -0.3), V(Math.cos(a) * 1.2, 2.42, -0.3 + Math.sin(a) * 1.2), V(Math.cos(c) * 1.2, 2.42, -0.3 + Math.sin(c) * 1.2), i % 2 ? 'fabric#c8185a' : 'fabric#f4ecd8'); }
        b.sign(signs.elote, 0, 0.78, 0.47, { width: 1.5, back: false });
        ball(b, 0, 2.3, -0.3, 0.09, { l: 'glass', c: '#fff0d0', glow: 2.6 }, { seg: 7, steps: 4 });
      }, f.at, -(f.half + 2.3), { face: 'road' });
    },
    mercado(f) { f.build((b) => mxMercado(b, signs.mercado), f.at, f.half + 12, { face: 'road', y: f.roadY(f.at) }); },
    estudiantina(f) {
      f.build((b) => donkey(b, { coat: '#8a7a6a' }), f.at, f.half + 2.2, { rot: f.heading(f.at) });
      f.build((b) => {
        // the students' black capes with bright ribbons, mandolins and a tambourine
        for (let i = 0; i < 4; i++) {
          const x = -2.4 + i * 1.6;
          b.beam(V(x, 0, 0), V(x, 1.75, 0), 0.05, 'wood#5a3a22'); b.beam(V(x - 0.35, 1.7, 0), V(x + 0.35, 1.7, 0), 0.05, 'wood#5a3a22');
          b.quad(V(x - 0.5, 0.65, 0.05), V(x + 0.5, 0.65, 0.05), V(x + 0.3, 1.7, 0.02), V(x - 0.3, 1.7, 0.02), 'fabric#141216', { double: true });
          for (let k = 0; k < 7; k++) { const rx = x - 0.28 + k * 0.09; b.quad(V(rx, 0.95 + (k % 3) * 0.1, 0.1), V(rx + 0.05, 0.95 + (k % 3) * 0.1, 0.1), V(rx + 0.05, 1.62, 0.08), V(rx, 1.62, 0.08), `fabric${MX_PAINT[(k + i) % 7]}`, { double: true }); }
          ball(b, x + 0.55, 0.32, 0.2, 0.2, 'wood#b8742a', { sy: 1.15, seg: 10 });
          b.beam(V(x + 0.55, 0.5, 0.2), V(x + 0.62, 0.98, 0.12), 0.045, 'wood#3a2414');
        }
      }, f.at + 4, f.half + 4.0, { face: 'road' });
    },
    jardin(f) {
      f.build(mxKiosk, f.at, -(f.half + 13), { face: 'road' });
      for (let i = -2; i <= 2; i++) {
        if (!i) continue;
        f.put('mx_bench', f.at + i * 5, -(f.half + 6.2), { face: 'road' });
        f.put('mx_laurel', f.at + i * 6.5, -(f.half + 17), {});
      }
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * TAU;
        f.build((b) => marigolds(b, kit.rng(366 + i), 0, 0.22, 0, 0.7, 0.18, 0.7, 120, 0.1), f.at + Math.cos(a) * 6, -(f.half + 13) + Math.sin(a) * 5.5);
      }
    },
    teatro(f) { f.build(mxTeatro, f.at, f.half + 17, { face: 'road', y: f.roadY(f.at) - 0.05 }); },
    basilica(f) { f.build(mxBasilica, f.at, -(f.half + 16), { face: 'road', y: f.roadY(f.at) - 0.05 }); },
    portal(f) {
      for (let i = 0; i < 5; i++) f.build((b) => { cafeSet(b, 0, 0, 0, { top: 'mosaic', iron: 'metal#2a4a3c' }); candle(b, 0, 0.76, 0, 0.12); marigolds(b, kit.rng(370 + i), 0.14, 0.82, 0, 0.09, 0.05, 0.09, 22, 0.05); }, f.at + i * 3, f.half + 2.6, { rot: f.heading(f.at) + Math.PI / 2 });
      f.build((b) => b.sign(signs.cafe, 0, 0, 0, { width: 2.6 }), f.at + 6, f.half + 5.0, { face: 'road', y: f.roadY(f.at) + 3.4 });
    },
    flowerarch(f) {
      for (const k of [0, 14, 28]) {
        f.build((b) => {
          const rnd = kit.rng(372 + k), r = half + 1.1;
          for (const s of [-1, 1]) {
            b.beam(V(s * r, 0, 0), V(s * r, 3.0, 0), 0.16, 'wood#5a7a2a');
            for (let y = 0.25; y < 3; y += 0.25) marigolds(b, rnd, s * r, y, 0, 0.24, 0.14, 0.2, 30, 0.12);
          }
          for (let i = 0; i <= 34; i++) {
            const a = (i / 34) * Math.PI;
            marigolds(b, rnd, Math.cos(a) * r, 3.0 + Math.sin(a) * 2.1, 0, 0.24, 0.22, 0.2, 36, 0.13);
            if (i % 6 === 3) marigolds(b, rnd, Math.cos(a) * r, 2.9 + Math.sin(a) * 2.0, 0.1, 0.12, 0.12, 0.1, 10, 0.1);
          }
          for (let i = 1; i < 8; i++) { const x = -r + (i * r) / 4; b.quad(V(x - 0.3, 3.85, 0), V(x + 0.3, 3.85, 0), V(x + 0.3, 4.3, 0), V(x - 0.3, 4.3, 0), `fabric${MX_PAINT[(i + k) % 7]}`, { double: true }); }
          b.beam(V(-r * 0.86, 4.32, 0), V(r * 0.86, 4.32, 0), 0.02, 'paint#e8e0d0');
        }, f.at + k, 0, { y: f.roadY(f.at + k), rot: f.heading(f.at + k) });
      }
    },
    ofrendas(f) {
      for (let i = 0; i < 4; i++) f.build((b) => ofrenda(b, kit.rng(380 + i), { w: 2.6, arch: i % 2 === 0 }), f.at + i * 7, (i % 2 ? -1 : 1) * (f.half + 3.3), { face: 'road' });
    },
    catrinas(f) {
      const gowns = [['#8a1a4a', '#1a1418'], ['#1a4a8a', '#e8e0d0'], ['#e8901a', '#3a1a2a'], ['#2a7a5a', '#1a1418'], ['#5a2a8a', '#c8185a']];
      for (let i = 0; i < 5; i++) f.build((b) => catrina(b, kit.rng(390 + i), { dress: gowns[i][0], hat: gowns[i][1] }), f.at + i * 4.2, f.half + 2.6 + (i % 2) * 0.7, { face: 'road' });
      f.build((b) => { b.box(-1.2, 0, -1.2, 1.2, 0.8, 1.2, 'stone#c8b490'); b.at(0, 0.8, 0, 0, () => catrina(b, kit.rng(397), { dress: '#c8185a', hat: '#1a1418', scale: 2.2 })); marigolds(b, kit.rng(398), 0, 0.85, 0.9, 1.1, 0.1, 0.25, 160); }, f.at + 10, -(f.half + 5.2), { face: 'road' });
    },
    skullstall(f) {
      for (let i = 0; i < 3; i++) {
        f.build((b) => {
          const rnd = kit.rng(400 + i);
          stall(b, rnd, { cloth: ['#7a2a8a', '#e8901a'], goods: ['#f4f0e8'] });
          for (let k = 0; k < 18; k++) sugarSkull(b, rnd, -1.1 + (k % 6) * 0.44, 0.9 + Math.floor(k / 6) * 0.02, -0.35 + Math.floor(k / 6) * 0.34, 0.11);
          if (i !== 1) b.sign(i ? signs.dulces : signs.pan, 0, 1.87, 0.98, { width: 2.0, back: false });
          candle(b, -1.2, 0.83, 0.4); candle(b, 1.2, 0.83, 0.4);
        }, f.at + i * 4.4, -(f.half + 2.9), { face: 'road' });
      }
    },
    tapete(f) {
      // a sand-and-petal carpet laid out along the pavement
      f.build((b) => {
        const cols = ['#e8901a', '#8a2a8a', '#1f8a7a', '#c8185a', '#f4f0e0', '#2a2a2e'];
        const disc = (x, z, r, c, y) => { for (let k = 0; k < 20; k++) { const a = (k / 20) * TAU, q = ((k + 1) / 20) * TAU; b.tri(V(x, y, z), V(x + Math.cos(q) * r, y, z + Math.sin(q) * r), V(x + Math.cos(a) * r, y, z + Math.sin(a) * r), `fabric${c}`); } };
        for (let i = -2; i <= 2; i++) {
          const x = i * 2.7;
          disc(x, 0, 1.3, cols[(i + 4) % 4], 0.012); disc(x, 0, 1.02, '#e8901a', 0.022); disc(x, -0.04, 0.6, '#f4f0e0', 0.032);
          for (const s of [-1, 1]) disc(x + s * 0.21, -0.14, 0.15, '#2a2a2e', 0.042);
          disc(x, 0.16, 0.07, '#2a2a2e', 0.042);
          for (let k = 0; k < 7; k++) disc(x - 0.3 + k * 0.1, 0.4, 0.035, '#2a2a2e', 0.042);
          for (let k = 0; k < 10; k++) disc(x + Math.cos((k / 10) * TAU) * 0.83, Math.sin((k / 10) * TAU) * 0.83, 0.13, cols[(k + i + 6) % 5], 0.036);
        }
        const rnd = kit.rng(410);
        for (const z of [-1.45, 1.45]) { marigolds(b, rnd, 0, 0.07, z, 6.8, 0.05, 0.12, 300, 0.08); for (let k = -6; k <= 6; k++) candle(b, k * 1.1, 0.01, z + 0.22 * Math.sign(z)); }
      }, f.at, f.half + 2.3, { rot: f.heading(f.at) + Math.PI / 2, y: f.roadY(f.at) + 0.12 });
    },
    pipila(f) {
      f.build(mxPipila, f.at, f.half + 24, { face: 'road', y: f.roadY(f.at) + 1 });
    },
    mirador(f) {
      for (let i = 0; i < 10; i++) {
        f.build((b) => {
          b.box(-2.6, -3, -0.3, 2.6, 0.45, 0.1, 'rubble#b89c80');
          b.box(-2.6, 0.45, -0.34, 2.6, 0.6, 0.14, 'stone#d8c4a4');
          b.railing(V(-2.6, 0.6, -0.1), V(2.6, 0.6, -0.1), 0.55, 'metal#1e2a24', { gap: 0.4 });
        }, f.at + i * 5.2, -(f.half + 4.4), { face: 'road' });
      }
      f.put('mx_bench', f.at + 8, -(f.half + 3.2), { face: 'along' });
      f.put('mx_bench', f.at + 34, -(f.half + 3.2), { face: 'along' });
    },
    panteon(f) {
      for (let i = 0; i < 26; i++) f.put(`mx_grave${i % 3}`, f.at + (i % 13) * 3.3, f.half + 5.6 + Math.floor(i / 13) * 3.4 + f.rnd() * 0.5, { face: 'road', scale: 0.95 + f.rnd() * 0.15 });
      for (let i = 0; i < 9; i++) f.build((b) => { b.box(-2.2, -1, -0.2, 2.2, 0.75, 0.2, 'plaster#e8e0cc'); b.box(-2.25, 0.75, -0.25, 2.25, 0.9, 0.25, 'plaster#c8502a'); }, f.at - 2 + i * 5.2, f.half + 3.6, { face: 'road' });
      f.build((b) => {
        for (const s of [-1, 1]) b.box(s * 1.6 - 0.35, -1, -0.35, s * 1.6 + 0.35, 3.6, 0.35, 'plaster#e8e0cc');
        arch(b, 0, 2.9, 0, 1.3, 0.45, 0.5, 'plaster#c8502a');
        b.beam(V(0, 4.6, 0), V(0, 5.6, 0), 0.12, 'metal#2a2a2a'); b.beam(V(-0.35, 5.25, 0), V(0.35, 5.25, 0), 0.12, 'metal#2a2a2a');
        const rnd = kit.rng(420);
        for (let i = 0; i <= 20; i++) { const a = (i / 20) * Math.PI; marigolds(b, rnd, Math.cos(a) * 1.5, 2.9 + Math.sin(a) * 1.5, 0.3, 0.16, 0.14, 0.1, 18, 0.1); }
      }, f.at - 6, f.half + 3.6, { face: 'road' });
    },
  };

  return {
    parts,
    events,
    populate(f) {
      const h = f.half;
      const hill = (s, side, d, salt) => {
        const k = hash(s * 0.41 + salt * 7.7 + side * 3);
        if (k > 0.82 || !f.free(s, side * d, 3.5)) return;
        const y = f.groundY(s, side * d);
        f.put(`mx_hill${Math.floor(hash(k * 91) * 6)}`, s + (k - 0.5) * 3, side * d, { face: 'road', y: y - 0.3, rot: (hash(k * 13) - 0.5) * 0.5, scale: 0.85 + hash(k * 29) * 0.3 });
      };
      for (let s = f.s0 + 4; s < f.s0 + f.length; s += 8) {
        const seg = f.segmentAt(s), id = seg.id, y = f.roadY(s);
        if (id === 'callejon' || id === 'muertos' || id === 'plaza') {
          for (const side of [-1, 1]) {
            const front = id === 'plaza' ? 9.6 : 6.6;
            if (f.free(s, side * (h + front), 3.6)) f.put(`mx_cas${Math.floor(hash(s * 0.31 + side * 4) * 8)}`, s, side * (h + front), { face: 'road', y: y + 0.02, scale: [8 / 7.6, 0.92 + 0.18 * hash(s + side * 3), 1] });
            [20, 29, 40, 53, 68, 86].forEach((d, r) => hill(s + (r % 2) * 4, side, h + d + (id === 'plaza' ? 8 : 0), r));
            if (s % 24 < 8 && f.free(s, side * (h + 1), 1)) f.put('mx_lamp', s, side * (h + 0.9), { scale: 0.95 });
          }
        } else if (id === 'mirador') {
          // the whole city tumbling down into the ravine on one side
          [14, 23, 33, 45, 58, 73, 90, 110].forEach((d, r) => { hill(s + (r % 2) * 4, -1, h + d, r); if (r < 6) hill(s + 2 + (r % 3) * 2.5, -1, h + d + 5, r + 9); });
          [16, 28, 42].forEach((d, r) => hill(s + (r % 2) * 4, 1, h + d + 6, r + 20));
        } else if (id === 'campo') {
          [70, 92].forEach((d, r) => { if (hash(s * 0.9 + r) > 0.8) hill(s, hash(s * 1.3 + r) > 0.5 ? 1 : -1, d, r + 30); });
        }
      }
    },
    backdrop(b) {
      b.range({ r0: 950, r1: 2100, na: 300, nr: 34, height: (x, z, th, t) => b.crest(t, x, z) * b.sunGap(th, 0.35) * (50 + 130 * Math.max(0, b.fbm(x / 420, z / 420) + 0.32)) },
        { rock: '#8a6a4e', rock2: '#a8845e', veg: '#46582a', vegLine: 180, vegAmt: 0.85, strata: 0.3, haze: 0.42, bump: 0.9 }, -26);
      b.range({ r0: 2150, r1: 2900, na: 240, nr: 20, height: (x, z, th, t) => b.crest(t, x, z) * b.sunGap(th, 0.3) * (80 + 200 * b.ridged(x / 700, z / 700)) },
        { rock: '#6a5c60', rock2: '#8a7870', haze: 0.6, bump: 0.7 }, -30);
    },
  };
}

const MX_STREET = { land: ['paving', [0.78, 0.66, 0.54]], verge: ['paving', [0.74, 0.64, 0.54]], pave: ['paving', [0.92, 0.76, 0.62]], relief: 0 };
const MX_SLOPE = {
  ...MX_STREET, land: ['meadow', [1.02, 0.98, 0.62]], rock: { above: 44, tint: [1.05, 0.86, 0.7] },
  at: (s, d, y, ry) => (Math.abs(d) < 15 ? ['paving', [0.78, 0.66, 0.54]] : null),
};
const mxTown = flat({ drop: 0.05, rough: 0 });
const mxRise = (s, a, ry, level, side) => ry - 0.2 + 46 * smooth(16, 120, a) * (0.7 + 0.6 * noise(s / 150 + side * 8, 1.3)) + 2 * fbm(s / 30, a / 30) * smooth(20, 40, a);
const mxPlazaRise = (s, a, ry, level, side) => ry - 0.2 + 40 * smooth(36, 150, a) * (0.6 + 0.7 * noise(s / 170 + side * 8, 4.3));
const mxDrop = (s, a, ry) => ry - 0.3 - 38 * smooth(9, 70, a) + 58 * smooth(120, 260, a);

const PLACE_GUANAJUATO = {
  id: 'mx-guanajuato',
  country: 'Mexico', name: 'Guanajuato', flag: '🇲🇽', continent: 'north-america', leftHand: false,
  blurb: 'Ngày của Người Chết: cánh đồng cúc vạn thọ, đường hầm đá, nhà màu chồng lên sườn đồi và nến lung linh',
  kind: ['town', 'mountain', 'night'],
  season: 'autumn',
  road: { lanes: 2, laneWidth: 3.0, shoulder: 0.4, surface: 'setts', tint: '#d8c4a8', bend: 0.55, height: (s) => 8 + 1.6 * Math.sin(s / 260) + 14 * smooth(4200, 4750, s), markings: { centre: 'none', edge: 'none' } },
  times: { sunset: 5, night: 5, day: 2, dawn: 1 },
  weather: { clear: 8, overcast: 2, rain: 0.3, snow: 0, fog: 0.3 },
  air: { tint: '#e0c0a0', mix: 0.1, near: 260, far: 1900 },
  life: [],
  traffic: {
    density: 0.3,
    mix: { sedan: 1.5, hatch: 2, pickup: 1, van: 0.7, taxi: 1, bus: 0.4, moto: 0.6 },
    local: [
      { id: 'vocho-xanh', part: 'mx_vochoA', kmh: 30, share: 0.8, reason: 'Xe con dáng tròn cũ (vocho) vẫn chạy khắp Mexico' },
      { id: 'vocho-vang', part: 'mx_vochoB', kmh: 28, share: 0.6, reason: 'Vocho màu vàng' },
      { id: 'vocho-do', part: 'mx_vochoC', kmh: 32, share: 0.5, reason: 'Vocho đỏ' },
    ],
  },
  people: {
    density: 0.65,
    dress: ['mặt hóa trang calavera', 'váy thêu Mexico', 'vòng hoa cúc vạn thọ trên đầu', 'mũ sombrero rơm', 'áo choàng đen estudiantina', 'khăn rebozo', 'áo sơ mi trắng guayabera'],
    activities: ['bày ofrenda', 'thắp nến bên mộ', 'đi callejoneada', 'bán cúc vạn thọ', 'bán bánh pan de muerto', 'đánh đàn guitar', 'dắt con lừa'],
  },
  signs: { style: 'vienna', name: 'GUANAJUATO', alt: 'Ciudad patrimonio', board: { bg: '#1c6a40' } },
  authentic: {
    cempafield: 'Cúc vạn thọ cempasúchil thu hoạch đúng dịp Día de Muertos đầu tháng 11',
    hacienda: 'Điền trang hacienda tường cam, hành lang vòm vùng Bajío',
    burro: 'Lừa thồ và đống củi bên đường quê',
    capilla: 'Miếu nhỏ ven đường được trang hoàng hoa và nến',
    tunastall: 'Sạp bán quả xương rồng tuna và nopal',
    tunnel: 'Guanajuato nổi tiếng với các đường phố ngầm bằng đá xuyên dưới thành phố',
    beso: 'Callejón del Beso: hai ban công gần chạm nhau qua con hẻm hẹp',
    elote: 'Xe bán bắp elote và esquites',
    mercado: 'Chợ Hidalgo mái sắt kính có tháp đồng hồ (1910)',
    estudiantina: 'Callejoneada: sinh viên áo choàng đeo ruy băng đàn hát, lừa chở bình',
    jardin: 'Jardín de la Unión: lầu nhạc sắt và hàng cây nguyệt quế cắt vuông',
    teatro: 'Teatro Juárez với mười hai cột và các tượng nữ thần nghệ thuật',
    basilica: 'Vương cung thánh đường Đức Bà Guanajuato màu vàng đất',
    portal: 'Bàn cà phê quanh quảng trường, có nến ngày lễ',
    flowerarch: 'Cổng hoa cempasúchil dựng dịp Día de Muertos để đón linh hồn',
    ofrendas: 'Bàn thờ ofrenda: nến, đầu lâu đường, bánh pan de muerto, hoa, ảnh người thân',
    catrinas: 'Tượng La Catrina, biểu tượng của Día de Muertos',
    skullstall: 'Sạp bán đầu lâu đường và bánh ngày lễ',
    tapete: 'Thảm tranh bằng mùn cưa màu và cánh hoa',
    pipila: 'Tượng đài El Pípila trên đồi nhìn xuống thành phố',
    mirador: 'Đường ngắm cảnh sườn đồi, cả thành phố nhiều màu bên dưới',
    panteon: 'Nghĩa trang đêm Día de Muertos: mộ phủ hoa và nến, nơi gia đình tưởng nhớ người đã khuất',
    festival: 'Giấy cắt papel picado giăng ngang phố dịp lễ',
    birds: 'Chim bồ câu quanh quảng trường',
    fireworks: 'Pháo hoa đêm hội',
  },
  route: {
    length: 5200, limit: 30,
    zones: [{ from: 0, limit: 50 }, { from: 1100, limit: 30 }, { from: 2500, limit: 25 }, { from: 4500, limit: 35 }],
    blend: 90,
    segments: [
      {
        at: 0, id: 'campo', name: 'Đường quê vùng Bajío', terrain: sides(hills({ amp: 12, from: 24, reach: 120, scale: 150, rise: 6 })),
        ground: { land: ['meadow', [1.25, 1.05, 0.6]], verge: ['soil', [1.1, 0.9, 0.7]], rock: { above: 30, tint: [1.05, 0.86, 0.7] } },
        plants: [
          { kind: 'mx_cempa', per100: 190, d: [6.5, 34], side: 'right', bias: 1.1, scale: [0.85, 1.15] },
          { kind: 'mx_mano', per100: 26, d: [24, 36], side: 'right' },
          { kind: 'mx_agave', per100: 14, d: [8, 40], side: 'left', scale: [0.7, 1.3] },
          { kind: 'mx_corn', per100: 8, d: [12, 34], side: 'left', scale: [0.8, 1.15] },
          { kind: 'mx_nopal', per100: 6, d: [8, 50], scale: [0.7, 1.3] },
          { kind: 'mx_mezquite', per100: 4, d: [12, 80], scale: [0.7, 1.3] },
          { kind: 'mx_pirul', per100: 1.4, d: [9, 30], scale: [0.8, 1.2] },
          { kind: 'mx_dry', per100: 60, d: [5, 40], side: 'left' },
          { kind: 'rock', per100: 3, d: [10, 60], h: [0.5, 1.6], tint: '#c8a884' },
        ],
      },
      {
        at: 1080, id: 'ham', name: 'Đường hầm đá', terrain: sides(mxRise), ground: MX_SLOPE,
        plants: [
          { kind: 'mx_mezquite', per100: 6, d: [16, 60], scale: [0.7, 1.2] },
          { kind: 'mx_nopal', per100: 10, d: [10, 45], scale: [0.7, 1.2] },
          { kind: 'mx_agave', per100: 10, d: [10, 45] },
        ],
      },
      {
        at: 1420, id: 'callejon', name: 'Phố nhà màu trên sườn đồi', terrain: sides(mxRise), ground: MX_SLOPE, pavement: 2.2, verge: 0.3, kerb: '#c8b090',
        plants: [{ kind: 'mx_jaca', per100: 0.8, d: [15, 19] }, { kind: 'mx_mezquite', per100: 2, d: [30, 80], scale: [0.6, 1] }],
      },
      {
        at: 2650, id: 'plaza', name: 'Jardín de la Unión', terrain: sides(mxPlazaRise), ground: MX_STREET, pavement: 4.6, verge: 0.3, kerb: '#c8b090',
        plants: [{ kind: 'mx_laurel', every: 4, d: [6.4, 6.6], onPavement: true, scale: [0.86, 0.94], clear: 0.5 }],
      },
      {
        at: 3600, id: 'muertos', name: 'Phố lễ Día de Muertos', terrain: sides(mxRise), ground: MX_SLOPE, pavement: 2.6, verge: 0.3, kerb: '#c8b090',
        plants: [{ kind: 'mx_cempa', per100: 40, d: [4.2, 4.6], onPavement: true, scale: [0.7, 0.9], clear: 0.3 }],
      },
      {
        at: 4520, id: 'mirador', name: 'Mirador trên đồi', terrain: sides(mxDrop, mxRise), ground: { ...MX_SLOPE, at: undefined }, verge: 1.2,
        plants: [
          { kind: 'mx_nopal', per100: 5, d: [7, 13], scale: [0.6, 1] },
          { kind: 'mx_agave', per100: 8, d: [6, 14], side: 'right' },
          { kind: 'mx_pirul', per100: 4, d: [9, 18], side: 'right', scale: [0.8, 1.1] },
          { kind: 'mx_mezquite', per100: 7, d: [30, 120], side: 'left', scale: [0.6, 1.1] },
          { kind: 'mx_cempa', per100: 40, d: [5, 9], side: 'right' },
        ],
      },
    ],
    events: [
      { at: 130, span: 10, kind: 'cempafield', name: 'Cánh đồng cúc vạn thọ', clear: [6, 12] },
      { at: 340, span: 32, kind: 'hacienda', name: 'Điền trang hacienda', clear: [-36, -8] },
      { at: 540, span: 6, kind: 'burro', name: 'Lừa thồ củi' },
      { at: 720, span: 6, kind: 'capilla', name: 'Miếu nhỏ ven đường' },
      { at: 860, kind: 'birds', name: 'Chim bay về tổ', params: { species: 'swallow', d: 14, count: 30, height: 6 } },
      { at: 960, span: 8, kind: 'tunastall', name: 'Sạp quả xương rồng', clear: [5, 9] },
      { at: 1150, span: 200, kind: 'tunnel', name: 'Đường phố ngầm', clear: [-9, 9], lead: 800 },
      { at: 1500, span: 8, kind: 'beso', name: 'Callejón del Beso', clear: [[5, 14]] },
      { at: 1700, span: 6, kind: 'elote', name: 'Xe bắp elote', clear: [-7, -4] },
      { at: 1880, span: 70, kind: 'festival', name: 'Giấy hoa papel picado', params: { style: 'papelpicado', length: 70, stalls: false } },
      { at: 2100, span: 26, kind: 'mercado', name: 'Chợ Hidalgo', clear: [[5, 32]] },
      { at: 2340, span: 10, kind: 'estudiantina', name: 'Callejoneada', clear: [4, 9] },
      { at: 2560, span: 16, kind: 'ofrendas', name: 'Ofrenda đầu phố' },
      { at: 2760, span: 16, kind: 'jardin', name: 'Lầu nhạc Jardín de la Unión', clear: [-26, -7] },
      { at: 3000, span: 30, kind: 'teatro', name: 'Teatro Juárez', clear: [[7, 34]], lead: 800 },
      { at: 3220, span: 20, kind: 'basilica', name: 'Vương cung thánh đường', clear: [[-36, -7]], lead: 800 },
      { at: 3420, span: 14, kind: 'portal', name: 'Cà phê quảng trường', clear: [4, 8] },
      { at: 3640, span: 30, kind: 'flowerarch', name: 'Cổng hoa đón linh hồn', lead: 700 },
      { at: 3820, span: 22, kind: 'ofrendas', name: 'Bàn thờ ofrenda', clear: [[4, 8], [-8, -4]] },
      { at: 3990, span: 18, kind: 'catrinas', name: 'Những nàng Catrina', clear: [[3.5, 7], [-8, -4]] },
      { at: 4140, span: 14, kind: 'skullstall', name: 'Sạp đầu lâu đường', clear: [-8, -4] },
      { at: 4300, span: 14, kind: 'tapete', name: 'Thảm hoa mùn cưa', clear: [3.5, 7] },
      { at: 4420, span: 60, kind: 'festival', name: 'Phố hội rực màu', params: { style: 'papelpicado', length: 60, stalls: false } },
      { at: 4660, span: 14, kind: 'pipila', name: 'Tượng đài El Pípila', clear: [12, 40], lead: 900 },
      { at: 4800, span: 55, kind: 'mirador', name: 'Cả thành phố dưới chân đồi', clear: [-10, -4] },
      { at: 4980, span: 45, kind: 'panteon', name: 'Nghĩa trang đêm nến', clear: [4, 14] },
      { at: 5120, kind: 'fireworks', name: 'Pháo hoa đêm hội', params: { d: -160, height: 40 } },
    ],
  },
  init: guanajuatoInit,
};

/* =====================================================================================
   RIO DE JANEIRO, BRAZIL, in summer. The wave-patterned promenade of Copacabana, Botafogo bay
   under the Sugarloaf, the white arches of Lapa, the hill streets of Santa Teresa with their little
   yellow tram, and the rain forest road below Corcovado.
   ===================================================================================== */
const BR_PAINT = ['#f2c14e', '#e8735a', '#6fb3c9', '#f4ead4', '#8cc084', '#d98cb0', '#f08a3c', '#9fb2e0'];

// one 8 m wave length of the black and white stone promenade; the waves run along the shore
function brWaves(b) {
  const d0 = -3.4, width = 6.8, bands = 8, bw = width / bands, seg = 12;
  b.quad(V(d0, -0.02, 4), V(d0 + width, -0.02, 4), V(d0 + width, -0.02, -4), V(d0, -0.02, -4), 'paving#d8d4ca');
  for (let k = 0; k < bands; k += 2) {
    for (let i = 0; i < seg; i++) {
      const z0 = 4 - (i * 8) / seg, z1 = 4 - ((i + 1) * 8) / seg;
      const off = (z) => Math.sin((z / 8) * TAU) * 0.62;
      const a = Math.max(d0, d0 + k * bw + off(z0)), c = Math.max(d0, d0 + k * bw + off(z1));
      b.quad(V(a, 0, z0), V(Math.min(d0 + width, a + bw), 0, z0), V(Math.min(d0 + width, c + bw), 0, z1), V(c, 0, z1), 'paving#2c2a2a');
    }
  }
}
function brUmbrella(b, a, c, lean = 0.12) {
  const top = V(lean, 2.15, 0);
  b.beam(V(0, -0.3, 0), top, 0.045, 'metal#d8d8d4');
  for (let k = 0; k < 8; k++) {
    const t = (k / 8) * TAU, u = ((k + 1) / 8) * TAU;
    const p = V(top.x + Math.cos(t) * 1.15, 1.75, Math.sin(t) * 1.15), q = V(top.x + Math.cos(u) * 1.15, 1.75, Math.sin(u) * 1.15);
    b.blade(top.clone().add(V(0, 0.08, 0)), p, q, `fabric${k % 2 ? a : c}`);
    b.blade(p, q, p.clone().lerp(q, 0.5).add(V(0, -0.14, 0)), `fabric${k % 2 ? a : c}`);
  }
}
// an umbrella with low beach chairs and a towel
function brBeachSet(b, kit, i) {
  const rnd = kit.rng(500 + i);
  const cols = [['#e8382a', '#f4f0e4'], ['#f6c21c', '#1a6ab0'], ['#1f9a5a', '#f6c21c'], ['#2a7ac8', '#f4f0e4']][i];
  brUmbrella(b, cols[0], cols[1], 0.1 + rnd() * 0.2);
  for (const s of [-1, 1]) {
    if (rnd() < 0.25) continue;
    b.at(s * 0.95, 0, 0.35 + rnd() * 0.4, (rnd() - 0.5) * 0.8, () => {
      const m = `fabric${pick(rnd, BR_PAINT)}`;
      b.quad(V(-0.3, 0.28, 0.35), V(0.3, 0.28, 0.35), V(0.3, 0.3, -0.15), V(-0.3, 0.3, -0.15), m, { double: true });
      b.quad(V(-0.3, 0.3, -0.15), V(0.3, 0.3, -0.15), V(0.3, 0.85, -0.55), V(-0.3, 0.85, -0.55), m, { double: true });
      for (const x of [-0.31, 0.31]) { b.beam(V(x, 0, 0.45), V(x, 0.85, -0.55), 0.035, 'metal#c8ccd0'); b.beam(V(x, 0, -0.5), V(x, 0.32, 0.35), 0.035, 'metal#c8ccd0'); }
    });
  }
  const tx = (rnd() - 0.5) * 2;
  b.quad(V(tx - 0.45, 0.02, 2.4), V(tx + 0.45, 0.02, 2.4), V(tx + 0.45, 0.02, 0.9), V(tx - 0.45, 0.02, 0.9), `fabric${pick(rnd, BR_PAINT)}`);
  b.box(-0.15, 0, 0.55, 0.2, 0.28, 0.85, 'paint#d8e8f0');
}
// volleyball or footvolley net on the sand
function brNet(b) {
  for (const x of [-4.5, 4.5]) { b.cyl(x, -0.3, 0, 0.07, 0.06, 2.8, 'metal#e8c830', { seg: 8 }); b.cyl(x, 0, 0, 0.14, 0.14, 1.1, 'fabric#1a6ab0', { seg: 8 }); }
  for (let i = 0; i <= 36; i++) { const x = -4.5 + i * 0.25; b.beam(V(x, 1.45, 0), V(x, 2.35, 0), 0.008, 'paint#e8e8e8'); }
  for (const y of [1.45, 1.75, 2.05]) b.beam(V(-4.5, y, 0), V(4.5, y, 0), 0.008, 'paint#e8e8e8');
  b.beam(V(-4.5, 2.38, 0), V(4.5, 2.38, 0), 0.07, 'fabric#f4f4f0');
  ball(b, 1.4, 0.13, 1.6, 0.11, 'paint#f4e040', { seg: 8, steps: 5 });
}
// a promenade kiosk selling green coconuts
function brKiosk(b, rnd, sign) {
  b.box(-1.7, 0, -1.2, 1.7, 1.1, 1.2, 'wood#b88858');
  b.box(-1.8, 1.1, -1.3, 1.8, 1.18, 1.3, 'wood#8a5a34', { bottom: true });
  b.box(-1.55, 1.18, -1.05, 1.55, 2.3, -0.9, 'metal#e8ece8');
  for (const x of [-1.6, 1.6]) for (const z of [-1.1, 1.1]) b.beam(V(x, 1.18, z), V(x, 2.65, z), 0.07, 'metal#e8ece8');
  b.hip(0, 2.65, 0, 3.8, 2.8, 0.75, 'fabric#f4f0e4', { over: 0.6, ridge: false, under: 'fabric#d8d4c8' });
  b.sign(sign, 0, 2.45, 1.42, { width: 2.6, back: false });
  for (let k = 0; k < 16; k++) ball(b, -1.4 + (k % 8) * 0.4, 1.3 + Math.floor(k / 8) * 0.2, 0.85 - Math.floor(k / 8) * 0.2, 0.13, k % 3 ? 'leaf#7a9a2a' : 'leaf#9aa83a', { seg: 8, steps: 5 });
  for (let k = 0; k < 30; k++) ball(b, 2.0 + (rnd() - 0.5) * 0.7, 0.13 + (k / 30) * 0.45, (rnd() - 0.5) * 0.8, 0.13, 'leaf#829a30', { seg: 6, steps: 4 });
  for (const x of [-3, 3.3]) { cafeSet(b, x, 0, 0.6, { top: 'paint#e8e8e0', seat: 'paint#e8c020' }); }
}
// a Copacabana apartment block: stacked balconies and window bands, shops below
function brBlock(b, kit, i) {
  const rnd = kit.rng(520 + i), w = 17, d = 10, floors = [10, 12, 9, 11, 13][i];
  const wall = ['plaster#f0ece0', 'plaster#d8c4a8', 'plaster#e8e4dc', 'plaster#c8d4d8', 'plaster#ead8c0'][i];
  const band = ['plaster#c8beae', 'plaster#f4f0e4', 'plaster#a89c8c', 'plaster#f0f0ec', 'plaster#b8a48c'][i];
  b.box(-w / 2, -3, -d / 2, w / 2, 4, d / 2 - 0.5, wall);
  for (let k = 0; k < 5; k++) {
    const x = -w / 2 + 0.3 + k * ((w - 0.6) / 5), x1 = x + (w - 0.6) / 5 - 0.3;
    b.quad(V(x, 0.1, d / 2 - 0.48), V(x1, 0.1, d / 2 - 0.48), V(x1, 3.1, d / 2 - 0.48), V(x, 3.1, d / 2 - 0.48), k === 2 ? 'door#6a5a3a' : 'shop');
  }
  // the street level: granite piers, awnings over the cafes and a canopied entrance to the flats
  const bw = (w - 0.6) / 5, cloth = ['fabric#1f5a4a', 'fabric#a8321e', 'fabric#e8c858', 'fabric#2a4a7a', 'fabric#e8e0d0'];
  for (let k = 0; k <= 5; k++) b.box(-w / 2 + 0.02 + k * bw, -0.1, d / 2 - 0.5, -w / 2 + 0.58 + k * bw, 3.4, d / 2 + 0.05, i % 2 ? 'stone#b8a890' : 'marble');
  for (let k = 0; k < 5; k++) {
    const x = -w / 2 + 0.45 + k * bw, x1 = x + bw - 0.3, c = cloth[(i + k) % 5];
    if (k === 2) { b.box(x, 2.75, d / 2 - 0.5, x1, 2.95, d / 2 + 1.5, band, { bottom: true }); continue; }
    b.quad(V(x, 2.55, d / 2 + 1.25), V(x1, 2.55, d / 2 + 1.25), V(x1, 3.2, d / 2 - 0.4), V(x, 3.2, d / 2 - 0.4), c, { double: true });
    b.quad(V(x, 2.3, d / 2 + 1.25), V(x1, 2.3, d / 2 + 1.25), V(x1, 2.55, d / 2 + 1.25), V(x, 2.55, d / 2 + 1.25), c, { double: true });
    for (const q of [0.25, 0.75]) b.box(x + (x1 - x) * q - 0.03, 0.1, d / 2 - 0.47, x + (x1 - x) * q + 0.03, 2.9, d / 2 - 0.42, 'metal#2a2e30');
  }
  b.box(-w / 2 - 0.2, 3.4, -d / 2, w / 2 + 0.2, 3.9, d / 2 + 0.6, band, { bottom: true });
  for (let f = 0; f < floors; f++) {
    const y = 4 + f * 3.0;
    b.box(-w / 2, y, -d / 2, w / 2, y + 3, d / 2 - 1.0, wall, { top: false });
    const style = i % 3;
    if (style === 1) { // continuous window band
      b.quad(V(-w / 2 + 0.4, y + 0.9, d / 2 - 0.97), V(w / 2 - 0.4, y + 0.9, d / 2 - 0.97), V(w / 2 - 0.4, y + 2.6, d / 2 - 0.97), V(-w / 2 + 0.4, y + 2.6, d / 2 - 0.97), 'glass#9ab4c4', {});
      for (let x = -w / 2 + 2; x < w / 2 - 1; x += 2.1) b.box(x - 0.08, y + 0.9, d / 2 - 0.99, x + 0.08, y + 2.6, d / 2 - 0.9, band);
    } else {
      for (let k = 0; k < 6; k++) {
        const x = -w / 2 + 0.5 + k * ((w - 1) / 6);
        b.quad(V(x + 0.25, y + 0.5, d / 2 - 0.97), V(x + 2.2, y + 0.5, d / 2 - 0.97), V(x + 2.2, y + 2.55, d / 2 - 0.97), V(x + 0.25, y + 2.55, d / 2 - 0.97), 'window');
      }
    }
    b.box(-w / 2, y - 0.1, d / 2 - 1, w / 2, y + 0.1, d / 2 + (style === 2 && f % 2 ? 0.1 : 0.35), band, { bottom: true });
    if (style === 0) for (const x of [-w / 2 + 0.2, -w / 6, w / 6, w / 2 - 0.2]) b.box(x - 0.12, y, d / 2 - 1, x + 0.12, y + 3, d / 2 + 0.3, band);
    else b.railing(V(-w / 2 + 0.2, y + 0.1, d / 2 + 0.25), V(w / 2 - 0.2, y + 0.1, d / 2 + 0.25), 0.9, 'metal#c8ccd0', { gap: 1.1, post: 0.04 });
    for (let k = 0; k < 2; k++) if (rnd() < 0.5) herbs(b, rnd, -w / 2 + 1 + rnd() * (w - 2), y + 0.2, d / 2 - 0.3, 0.4, 14, ['leaf#4d7a2a', 'leaf#6b9636'], 0.22);
    for (let k = 0; k < 2; k++) { const x = -w / 2 + 1 + rnd() * (w - 2); if (rnd() < 0.3) b.box(x, y + 0.45, d / 2 - 0.97, x + 0.75, y + 0.95, d / 2 - 0.7, 'metal#d8d8d4'); }
  }
  const H = 4 + floors * 3;
  // end walls carry windows too: the avenue shows every block's side as you drive past
  for (let f = 0; f < floors; f++) for (const s of [-1, 1]) for (const z of [-d * 0.26, d * 0.14]) {
    const x = s * (w / 2 + 0.025), y = 4.7 + f * 3.0;
    b.quad(V(x, y, z + s * 0.7), V(x, y, z - s * 0.7), V(x, y + 1.6, z - s * 0.7), V(x, y + 1.6, z + s * 0.7), 'window');
    b.box(x - 0.06, y - 0.14, z - 0.82, x + 0.06, y, z + 0.82, band);
  }
  b.box(-w / 2, H, -d / 2, w / 2, H + 1.1, d / 2 - 1, wall);
  b.box(-2, H + 1.1, -3, 2.5, H + 3.4, 0.5, band);
}
// colonial town house of Lapa and Santa Teresa: tall shutters, iron balconies, tiled roof
function brSobrado(b, kit, i, sign) {
  const rnd = kit.rng(540 + i);
  const walls = ['plaster#e8b84a', 'plaster#3f8a9a', 'plaster#d86a4a', 'plaster#f0e4cc', 'plaster#8ab87a', 'plaster#c87a9a'];
  house(b, rnd, {
    w: 7.6, d: 8, floors: i % 3 === 0 ? 3 : 2, gf: 4, fh: 3.7, wall: walls[i], trim: 'plaster#f8f2e2', bays: 3, win: i % 2 ? 'shutters#2f6a5a' : 'shutters#e8e4d8', door: i % 3,
    doorFill: i % 2 ? 'door#2a5a7a' : 'door#7a3a22', balcony: [1], roof: i % 2 ? 'hip' : 'flat', tile: 'tile#c8704a', ww: 0.55, wh: 0.76, sign, pots: 2, bloom: 'fabric#e8285a', grille: i % 3 === 1,
  });
  if (i % 3 === 2) creeper(b, rnd, -2.4, 7.8, 4.2, 2.4, 4, 300, ['fabric#d8247c', 'fabric#ee4a93']);
  lampBracket(b, 3.3, 3.1, 4.0);
}
// hillside houses of the comunidade: bare brick, painted render, water tanks, washing
function brHill(b, kit, i) {
  const rnd = kit.rng(560 + i), w = 5.5 + (i % 3), H = 2.9 + (i % 3) * 1.4;
  const wall = i % 2 ? 'brick#d8926a' : `plaster${BR_PAINT[(i * 3) % 8]}`;
  b.box(-w / 2, -5, -3, w / 2, H, 2.6, wall, { top: false });
  b.box(-w / 2 - 0.1, H, -3.1, w / 2 + 0.1, H + 0.16, 2.7, 'concrete#b0a898');
  for (let fl = 0; fl < (H > 4 ? 2 : 1); fl++) for (let k = 0; k < 2; k++) {
    const x = -w / 2 + 0.6 + k * (w - 2.2);
    b.quad(V(x, 0.9 + fl * 2.6, 2.62), V(x + 1, 0.9 + fl * 2.6, 2.62), V(x + 1, 2.0 + fl * 2.6, 2.62), V(x, 2.0 + fl * 2.6, 2.62), rnd() < 0.6 ? 'window' : 'shutters#3a7ac0');
  }
  b.cyl(-w / 2 + 1, H + 0.16, -1.4, 0.7, 0.75, 0.95, 'paint#2a62b0', { seg: 10 });
  if (i % 2) { b.box(0, H + 0.16, -3, w / 2, H + 2.4, 0, `plaster${BR_PAINT[(i + 2) % 8]}`); b.quad(V(0.4, H + 0.9, 0.02), V(1.4, H + 0.9, 0.02), V(1.4, H + 1.9, 0.02), V(0.4, H + 1.9, 0.02), 'window'); }
  for (let k = 0; k < 4; k++) b.quad(V(-w / 2 + 0.3 + k * 0.55, H + 0.7, 1.8), V(-w / 2 + 0.75 + k * 0.55, H + 0.7, 1.8), V(-w / 2 + 0.75 + k * 0.55, H + 1.3, 1.8), V(-w / 2 + 0.3 + k * 0.55, H + 1.3, 1.8), `fabric${pick(rnd, BR_PAINT)}`, { double: true });
}
// the little yellow tram of Santa Teresa: open sides, running boards, clerestory roof. front = -z
function brTram(b) {
  const yellow = { l: 'paint', c: '#f2b818', rough: 0.35, metal: 0.2 }, wood = 'wood#8a5a30';
  b.box(-1.15, 0.6, -3.6, 1.15, 0.85, 3.6, 'metal#2a2c30', { bottom: true });
  for (const z of [-3.6, 3.6]) {
    b.box(-1.15, 0.85, z - 0.06, 1.15, 1.75, z + 0.06, yellow);
    for (const x of [-1.1, -0.38, 0.38, 1.1]) b.beam(V(x, 1.75, z), V(x, 2.95, z), 0.09, yellow);
    b.box(-1.18, 2.95, z - 0.1, 1.18, 3.2, z + 0.1, yellow);
    ball(b, 0, 1.3, z + Math.sign(z) * 0.14, 0.14, { l: 'glass', c: '#fff6da', glow: 2 }, { seg: 9, steps: 5 });
  }
  for (const s of [-1, 1]) {
    for (let k = 0; k < 6; k++) {
      const z = -3.2 + k * 1.28;
      b.beam(V(s * 1.1, 0.85, z), V(s * 1.1, 2.95, z), 0.07, wood);
      if (k < 5) b.box(-1.05, 1.35, z + 0.55, 1.05, 1.45, z + 0.95, wood, { bottom: true });
    }
    b.box(s * 1.42 - 0.16, 0.45, -3.2, s * 1.42 + 0.16, 0.53, 3.2, wood, { bottom: true });
    b.box(s * 1.14 - 0.05, 2.95, -3.6, s * 1.14 + 0.05, 3.2, 3.6, yellow);
    for (const z of [-2.2, 2.2]) wheel(b, s * 0.8, 0.38, z, 0.38, 0.12, { tyre: 'metal#3a3c40', hub: 'metal#5a5e64' });
  }
  loft(b, [[-3.75, 1.05, 3.18, 3.28], [-3.3, 1.22, 3.2, 3.4], [3.3, 1.22, 3.2, 3.4], [3.75, 1.05, 3.18, 3.28]], 'paint#e8e2d0', { round: 0.1 });
  b.box(-0.6, 3.4, -2.8, 0.6, 3.68, 2.8, yellow);
  b.box(-0.68, 3.68, -2.95, 0.68, 3.76, 2.95, 'paint#e8e2d0', { bottom: true });
  b.beam(V(0, 3.75, 0), V(0, 4.7, 1.6), 0.05, 'metal#2a2c30');
}
// yellow Rio taxi with its blue stripe (no lettering)
function brTaxi(b) {
  const paint = { l: 'paint', c: '#f4c41a', rough: 0.22, metal: 0.3 }, glass = { l: 'glass', c: '#5a7488', metal: 0.6 };
  loft(b, [[-2.2, 0.72, 0.42, 0.66], [-2.05, 0.86, 0.34, 0.8], [-1.0, 0.9, 0.3, 0.98], [0.9, 0.9, 0.3, 1.02], [1.9, 0.88, 0.34, 1.0], [2.2, 0.76, 0.44, 0.86]], paint, { round: 0.2 });
  loft(b, [[-0.95, 0.76, 0.95, 1.02], [-0.3, 0.74, 0.95, 1.46], [0.75, 0.74, 0.95, 1.48], [1.6, 0.72, 0.95, 1.12]], glass, { round: 0.2 });
  loft(b, [[-0.34, 0.66, 1.44, 1.5], [0.2, 0.7, 1.45, 1.55], [0.82, 0.66, 1.44, 1.5]], paint, { round: 0.1 });
  b.box(-0.22, 1.56, 0.0, 0.22, 1.7, 0.2, { l: 'paint', c: '#f8f4e8', glow: 1.4 });
  for (const s of [-1, 1]) {
    for (const z of [-0.32, 0.45]) b.beam(V(s * 0.755, 0.98, z), V(s * 0.735, 1.46, z), 0.07, paint);
    b.box(s * 0.905 - 0.01, 0.66, -1.9, s * 0.905 + 0.01, 0.8, 1.95, 'paint#1a4aa8');
    for (const z of [-1.42, 1.42]) wheel(b, s * 0.82, 0.32, z, 0.32, 0.2);
    ball(b, s * 0.55, 0.66, -2.17, 0.11, { l: 'glass', c: '#fff6da', glow: 2 }, { seg: 8, steps: 4 });
    b.box(s * 0.55 - 0.16, 0.72, 2.18, s * 0.55 + 0.16, 0.86, 2.21, { l: 'glass', c: '#c81a12', glow: 1.3 });
  }
  b.box(-0.35, 0.48, -2.23, 0.35, 0.66, -2.18, 'metal#24262a');
}

function brYacht(b, i) {
  b.hull(0, 0, 0, 8, 2.4, 0.9, i % 2 ? 'paint#f4f2ec' : 'paint#2a5a9a', { sheer: 0.35, rim: 'wood#8a6a44', deck: 'wood#c8a878' });
  b.cyl(0.4, 0.8, 0, 0.08, 0.04, 10, 'metal#e8e8e8', { seg: 7 });
  b.beam(V(0.4, 1.7, 0), V(-3, 1.6, 0), 0.08, 'metal#e8e8e8');
  limb(b, V(0.3, 1.8, 0), V(-2.9, 1.75, 0), 0.16, 0.12, 'fabric#e8e4d8', 8);
  b.beam(V(0.4, 10.7, 0), V(4, 0.95, 0), 0.015, 'metal#8a8e92'); b.beam(V(0.4, 10.7, 0), V(-3.9, 1.1, 0), 0.015, 'metal#8a8e92');
  b.box(-1.8, 0.8, -0.6, -0.2, 1.25, 0.6, 'paint#f4f2ec');
}
// Sugarloaf and Urca hill: smooth granite domes, forest at their feet and on their shoulders
function brDome(rx, rz, H, seed, lean = 0) {
  const na = 56, nr = 30, pos = [], idx = [], sprouts = [];
  for (let j = 0; j <= nr; j++) {
    const t = j / nr;
    for (let i = 0; i <= na; i++) {
      const a = ((i % na) / na) * TAU;
      // steep flanks, rounded crown
      const r = (1 - Math.pow(t, 3.2)) * (1 - t * 0.28) + 0.02 * (1 - t);
      const k = 1 + 0.16 * fbm(Math.cos(a) * 2 + seed, Math.sin(a) * 2 + t * 3) + 0.05 * fbm(a * 9 + seed, t * 2);
      const x = Math.cos(a) * rx * r * k + lean * t * t * rx, z = Math.sin(a) * rz * r * k;
      pos.push(x, t * H - 2, z);
      if (i < na && j < nr && hash(i * 7.1 + j * 13.3 + seed) < (t < 0.3 ? 0.55 : t > 0.93 ? 0.5 : noise(a * 3 + seed, t * 6) > 0.66 ? 0.34 : 0.02)) {
        sprouts.push({ at: V(x, t * H - 3, z), species: hash(i + j * 3.7) > 0.5 ? 'camphor' : 'broad', h: 6 + hash(i * j + 1) * 4, w: 1.2, lod: 2.5 });
      }
    }
  }
  for (let j = 0; j < nr; j++) for (let i = 0; i < na; i++) {
    const a = j * (na + 1) + i, c = a + na + 1;
    idx.push(a, c, a + 1, a + 1, c, c + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return { geometry: g, sprouts };
}

// the white double arches of the Lapa aqueduct, crossing the road; the road passes a wide central arch
function brArcos(b, half) {
  const white = 'plaster#f4f0e6', trim = 'stone#e8e0cc', span = half + 2.2;
  const pier = (x, w, h0, h1) => b.box(x - w / 2, h0, -1.5, x + w / 2, h1, 1.5, white);
  const bay = (x0, x1, spring, top, base) => {
    const cx = (x0 + x1) / 2, r = (x1 - x0) / 2;
    for (const [z, flip] of [[1.45, 1], [-1.45, -1]]) spandrel(b, cx, spring, z, r, top, white, 12);
    arch(b, cx, spring, 0, r - 0.05, 0.35, 3.0, trim, { seg: 12 });
  };
  // great arch over the road, and the rows of small arches to each side
  pier(-span - 0.9, 1.8, -2, 7.2); pier(span + 0.9, 1.8, -2, 7.2);
  for (const z of [1.45, -1.45]) spandrel(b, 0, 2.2, z, span, 9.6, white, 16);
  arch(b, 0, 2.2, 0, span - 0.05, 0.4, 3.0, trim, { seg: 16 });
  for (const s of [-1, 1]) {
    let x = span + 1.8;
    for (let k = 0; k < 9; k++) {
      const a = s * x, c = s * (x + 6);
      bay(Math.min(a, c), Math.max(a, c), 3.8, 9.6, 0);
      pier(s * (x + 6.8), 1.6, -3, 3.8);
      pier(s * (x + 6.8), 1.6, 3.8, 9.6);
      x += 7.6;
    }
  }
  const L = span + 1.8 + 9 * 7.6;
  b.box(-L, 9.6, -1.7, L, 10.1, 1.7, trim, { bottom: true });
  // upper row of arches
  for (let x = -L + 0.6; x < L - 3; x += 3.8) {
    b.box(x - 0.45, 10.1, -1.2, x + 0.45, 13.0, 1.2, white);
    for (const z of [1.15, -1.15]) spandrel(b, x + 1.9, 13.0, z, 1.45, 15.2, white, 8);
    arch(b, x + 1.9, 13.0, 0, 1.4, 0.22, 2.4, trim, { seg: 8 });
  }
  b.box(-L, 15.2, -1.5, L, 15.8, 1.5, trim, { bottom: true });
  for (const z of [-1.4, 1.4]) b.railing(V(-30, 15.8, z), V(30, 15.8, z), 0.8, 'metal#3a4248', { gap: 0.9, post: 0.05 });
}
// a flight of stairs covered in bright ceramic, climbing away from the street
function brStairs(b, rnd) {
  const cols = ['#c8201a', '#f2b818', '#1f7ac0', '#2f9a5a', '#f4f0e0', '#e8601a'];
  const n = 36, run = 0.55, rise = 0.29, w = 6;
  for (let k = 0; k < n; k++) {
    const y = k * rise, z = -k * run;
    b.quad(V(-w / 2, y + rise, z), V(w / 2, y + rise, z), V(w / 2, y + rise, z - run), V(-w / 2, y + rise, z - run), 'concrete#b8ac98');
    for (let i = 0; i < 12; i++) {
      const x = -w / 2 + i * (w / 12), c = rnd() < 0.62 ? (k % 9 < 2 ? '#1f7ac0' : '#c8201a') : pick(rnd, cols);
      b.quad(V(x, y, z + 0.005), V(x + w / 12 - 0.015, y, z + 0.005), V(x + w / 12 - 0.015, y + rise - 0.015, z + 0.005), V(x, y + rise - 0.015, z + 0.005), `mosaic${c}`);
    }
    for (const s of [-1, 1]) b.box(s * (w / 2 + 0.25) - 0.25, -1, z - run, s * (w / 2 + 0.25) + 0.25, y + rise + 0.35, z, k % 4 < 2 ? 'mosaic#c8301e' : 'mosaic#f2b818');
  }
}
// samba school percussion and feathered costume stands, ready for carnival
function brSamba(b, rnd) {
  for (let i = 0; i < 5; i++) {
    const x = -2.6 + i * 1.3, r = i % 2 ? 0.3 : 0.38, h = i % 2 ? 0.45 : 0.6;
    b.cyl(x, 0.35, 0.6, r, r, h, `metal${i % 2 ? '#c8d0d8' : '#2a7ac0'}`, { seg: 14 });
    b.cyl(x, 0.35 + h, 0.6, r * 0.94, r * 0.94, 0.03, 'paint#f4f0e4', { seg: 14 });
    for (const y of [0.37, 0.33 + h]) b.cyl(x, y, 0.6, r + 0.02, r + 0.02, 0.05, 'metal#e8e8e8', { seg: 14, cap: false });
    b.beam(V(x - 0.15, 0, 0.6), V(x, 0.35, 0.6), 0.04, 'metal#3a3c40'); b.beam(V(x + 0.15, 0, 0.6), V(x, 0.35, 0.6), 0.04, 'metal#3a3c40');
  }
  for (let i = 0; i < 4; i++) {
    const x = -2.4 + i * 1.6, c = [['#f2b818', '#1f9a5a'], ['#e8285a', '#f4f0e4'], ['#1f7ac0', '#8a3ab0'], ['#1f9a5a', '#f2b818']][i];
    b.beam(V(x, 0, -0.8), V(x, 1.7, -0.8), 0.06, 'metal#c8a848');
    b.lathe(x, 0.6, -0.8, [[0.5, 0], [0.22, 0.45], [0.17, 0.75], [0.24, 0.9]], `fabric${c[0]}`, { seg: 12 });
    for (let k = 0; k < 17; k++) {
      const a = -1.35 + (k / 16) * 2.7, tip = V(x + Math.sin(a) * 1.25, 1.55 + Math.cos(a) * 1.25, -1.0 - Math.abs(a) * 0.08);
      const mid = V(x + Math.sin(a) * 0.5, 1.55 + Math.cos(a) * 0.5, -0.86), side = V(Math.cos(a) * 0.13, -Math.sin(a) * 0.13, 0);
      b.blade(V(x, 1.55, -0.82), mid.clone().add(side), mid.clone().sub(side), `fabric${c[1]}`);
      b.blade(mid.clone().add(side), tip, mid.clone().sub(side), `fabric${k % 2 ? c[0] : c[1]}`);
    }
    ball(b, x, 1.68, -0.78, 0.13, { l: 'metal', c: '#e8c050', metal: 0.9, rough: 0.25 }, { seg: 9, steps: 5 });
  }
}

function rioInit(assets, kit) {
  const parts = {};
  const S = (t, o = {}) => kit.sign({ w: 3.0, h: 0.6, lines: [{ t, size: 0.34 }], bg: '#f4f0e0', fg: '#1a5a3a', border: '#1a5a3a', wear: 0.8, ...o });
  const signs = {
    coco: S('ÁGUA DE COCO', { bg: '#1f7a4a', fg: '#fff4c0', border: '#fff4c0', lit: 0.5 }),
    lanche: S('LANCHONETE', { bg: '#c8301e', fg: '#fff4e0', border: '#fff4e0', lit: 0.5 }),
    padaria: S('PADARIA', { lit: 0.3 }),
    bar: S('BAR E RESTAURANTE', { bg: '#1a3a6a', fg: '#ffe8a0', border: '#ffe8a0', lit: 0.6 }),
    samba: S('RODA DE SAMBA', { bg: '#2a1a3a', fg: '#ffd040', border: '#ffd040', lit: 0.8 }),
    atelier: S('ATELIÊ · ARTESANATO', { fg: '#7a2a5a', border: '#7a2a5a' }),
  };
  parts.br_waves = kit.make(brWaves);
  for (let i = 0; i < 2; i++) parts[`br_yacht${i}`] = kit.make((b) => brYacht(b, i));
  for (let i = 0; i < 4; i++) parts[`br_beach${i}`] = kit.make((b) => brBeachSet(b, kit, i));
  for (let i = 0; i < 5; i++) parts[`br_block${i}`] = kit.make((b) => brBlock(b, kit, i));
  for (let i = 0; i < 6; i++) parts[`br_sob${i}`] = kit.make((b) => brSobrado(b, kit, i, [signs.bar, signs.padaria, undefined, signs.atelier, signs.lanche, undefined][i]));
  for (let i = 0; i < 6; i++) parts[`br_hill${i}`] = kit.make((b) => brHill(b, kit, i));
  parts.br_lamp = kit.make((b) => lamp(b, { h: 5.2, arms: 2, iron: 'metal#4a5258' }));
  parts.br_bench = kit.make((b) => bench(b));
  parts.br_tram = kit.make(brTram);
  parts.br_taxi = kit.make(brTaxi);
  parts.br_rail = kit.make((b) => { for (const x of [-0.72, 0.72]) b.box(x - 0.04, -0.02, -4.05, x + 0.04, 0.025, 4.05, 'metal#7a7e84'); });
  grow(parts, kit, 'br_coco', { species: 'palm', h: 9 });
  grow(parts, kit, 'br_royal', { species: 'areca', h: 18, w: 1.5 });
  grow(parts, kit, 'br_fig', { species: 'banyan', h: 12 });
  grow(parts, kit, 'br_tree', { species: 'camphor', h: 9 });
  grow(parts, kit, 'br_quaresma', { species: 'jacaranda', h: 8 }); // purple quaresmeira
  grow(parts, kit, 'br_flame', { species: 'flame', h: 9 });
  grow(parts, kit, 'br_banana', { species: 'banana', h: 3.4 });
  grow(parts, kit, 'br_fern', { species: 'treefern', h: 5 });
  grow(parts, kit, 'br_bamboo', { species: 'bamboo', h: 9 });
  grow(parts, kit, 'br_bouga', { species: 'azalea', h: 1.6, group: 'pink' });

  // canopy cloth is thin and daylight comes through it: seen from below the colours stay bright
  let sheer = null;
  const events = {
    paragliders(f) {
      const out = WONDERS.paragliders.create(f, f.params);
      f.group.traverse((o) => {
        if (!o.isMesh || !o.material.vertexColors) return;
        if (!sheer) {
          sheer = o.material.clone();
          sheer.onBeforeCompile = (sh) => {
            sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * 0.45;');
          };
          sheer.customProgramCacheKey = () => 'rio-sheer-wing';
        }
        o.material = sheer;
      });
      return out;
    },
    kiosk(f) {
      f.build((b) => brKiosk(b, kit.rng(600), signs.coco), f.at, -(f.half + 3.6), { face: 'road', y: f.roadY(f.at) + 0.1 });
    },
    volley(f) {
      for (let i = 0; i < 3; i++) f.build(brNet, f.at + i * 15, -(f.half + 17 + (i % 2) * 5), { rot: f.heading(f.at) + Math.PI / 2 * (i % 2 ? 1 : 0.0) });
    },
    umbrellas(f) {
      for (let i = 0; i < 46; i++) {
        const s = f.at + f.rnd() * f.span, d = -(f.half + 11 + f.rnd() * 20);
        f.put(`br_beach${(f.rnd() * 4) | 0}`, s, d, { rot: f.rnd() * 6.28 });
      }
    },
    surf(f) {
      f.build((b) => {
        const rnd = kit.rng(602);
        for (const x of [-2, 2]) b.beam(V(x, 0, 0), V(x, 1.3, 0), 0.1, 'wood#8a6a44');
        b.beam(V(-2.2, 1.15, 0), V(2.2, 1.15, 0), 0.09, 'wood#8a6a44');
        for (let i = 0; i < 7; i++) {
          const x = -1.8 + i * 0.6, c = `paint${pick(rnd, BR_PAINT)}`;
          loftBoard(b, x, c);
        }
      }, f.at, -(f.half + 9.2), { face: 'road' });
    },
    sugarloaf(f) {
      const rockMat = kit.own(new THREE.MeshStandardMaterial({ color: '#8f847a', roughness: 0.92, map: null }));
      const stain = assets.tex.rock;
      if (stain?.image) {
        const t = kit.own(new THREE.Texture(stain.image));
        t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true;
        rockMat.map = t;
        rockMat.color.set('#c8bcae');
      }
      const make = (spec, s, d) => {
        const { geometry, sprouts } = brDome(...spec);
        const p = geometry.attributes.position, uv = [];
        for (let i = 0; i < p.count; i++) uv.push((p.getX(i) + p.getZ(i)) / 24, p.getY(i) / 40);
        geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
        geometry.userData.sprouts = sprouts;
        f.own(geometry);
        const mesh = new THREE.Mesh(geometry, rockMat);
        mesh.castShadow = false;
        f.add(mesh, s, d, { y: f.level });
        return mesh;
      };
      // Urca hill in front and lower, the Sugarloaf behind it
      const urca = [75, 62, 78, 7, 0.1], loaf = [66, 52, 168, 19, -0.12];
      make(urca, f.at - 40, -230);
      make(loaf, f.at + 120, -340);
      const a = [f.at - 40, -230, f.level + 79], c = [f.at + 120, -335, f.level + 163];
      f.cable(a, c, { sag: 7, radius: 0.22, color: '#3a3e44', parts: 24 });
      f.cable([f.at - 110, -92, f.level + 5], a, { sag: 6, radius: 0.22, color: '#3a3e44', parts: 24 });
      const car = () => {
        const b = new kit.Builder();
        const glass = 'glass#b8d0e0';
        b.box(-2.2, -5.4, -1.5, 2.2, -4.7, 1.5, 'paint#c8301e', { bottom: true });
        b.box(-2.3, -4.7, -1.6, 2.3, -2.6, 1.6, glass);
        b.box(-2.4, -2.6, -1.7, 2.4, -2.1, 1.7, 'paint#e8e4da', { bottom: true });
        for (const x of [-0.6, 0.6]) b.beam(V(x, -2.1, 0), V(0, 0, 0), 0.18, 'metal#3a3e44');
        const [g, m] = b.part(kit);
        f.own(g);
        const mesh = new THREE.Mesh(g, m);
        f.group.add(mesh);
        return mesh;
      };
      const cars = [car(), car()];
      const spans = [[f.pos(...a), f.pos(...c), 7], [f.pos(f.at - 110, -92, f.level + 5), f.pos(...a), 6]];
      // low buildings and boats at the foot of the hills
      for (let i = 0; i < 26; i++) f.put(`br_sob${i % 6}`, f.at - 110 + i * 9, -(150 + (i % 3) * 6), { y: f.level + 1.2, rot: Math.PI / 2, scale: 1.1 });
      f.build((b) => { b.box(-4, -3, -125, 4, 1.2, 125, 'stone#c8bca4'); }, f.at + 10, -146, { y: f.level });
      return {
        update({ t }) {
          cars.forEach((m, i) => {
            const [p, q, sag] = spans[i], u = 0.5 - 0.5 * Math.cos(t * 0.11 + i * 2.6);
            m.position.lerpVectors(p, q, u);
            m.position.y -= sag * 4 * u * (1 - u);
          });
        },
      };
    },
    yachts(f) {
      return movers(f, parts, Array.from({ length: 16 }, (_, i) => ({
        part: `br_yacht${i % 2}`, s: f.at + i * 14 + f.rnd() * 9, d: -(26 + f.rnd() * 95), y: f.level - 0.15, rot: 0.6 + f.rnd() * 0.5, step: bob(0.09, 0.9, i),
      })));
    },
    gardens(f) {
      f.build((b) => { // a marble fountain among flower beds in the bayside gardens
        const m = 'marble#e8e4da';
        b.lathe(0, 0, 0, [[3.6, 0], [3.7, 0.5], [3.4, 0.55], [3.3, 0.25]], m, { seg: 24 });
        b.cyl(0, 0.15, 0, 3.3, 3.3, 0.2, { l: 'glass', c: '#4a9aaa', rough: 0.05, metal: 0.5 }, { seg: 24 });
        b.lathe(0, 0.15, 0, [[0.5, 0], [0.25, 0.8], [1.3, 1.1], [1.35, 1.25], [0.2, 1.25], [0.15, 2.2], [0.6, 2.35], [0.62, 2.45], [0.08, 2.5], [0.05, 3.2]], m, { seg: 16 });
        const rnd = kit.rng(604);
        for (let k = 0; k < 14; k++) { const a = (k / 14) * TAU; herbs(b, rnd, Math.cos(a) * 5.4, 0, Math.sin(a) * 5.4, 0.7, 60, ['fabric#e8382a', 'fabric#f2b818', 'leaf#4d7a2a'], 0.2); }
      }, f.at, f.half + 13, {});
      for (let i = -3; i <= 3; i++) f.put('br_bench', f.at + i * 5, f.half + 4.6, { face: 'road' });
    },
    arcos(f) {
      f.build((b) => brArcos(b, f.half), f.at, 0, { y: f.roadY(f.at), rot: f.heading(f.at) });
      // the tram rumbling across the top
      const m = new THREE.Mesh(...partOf(parts, 'br_tram'));
      m.rotation.y = Math.PI / 2;
      f.group.add(m);
      const mid = f.pos(f.at, 0, f.roadY(f.at) + 15.85);
      return { update({ t }) { const u = ((t * 0.07) % 2), k = u < 1 ? u : 2 - u; m.position.set(mid.x + (k - 0.5) * 70, mid.y, mid.z); m.rotation.y = u < 1 ? -Math.PI / 2 : Math.PI / 2; } };
    },
    stairs(f) {
      f.build((b) => brStairs(b, kit.rng(606)), f.at, f.half + 4.2, { face: 'road', y: f.roadY(f.at) + 0.1 });
      for (const ds of [-9, 9]) f.put('br_sob3', f.at + ds, f.half + 9, { face: 'road', y: f.roadY(f.at + ds) });
    },
    samba(f) {
      f.build((b) => {
        brSamba(b, kit.rng(608));
        for (const x of [-3.6, 3.6]) b.beam(V(x, 0, -1.6), V(x, 3.6, -1.6), 0.1, 'wood#5a3a22');
        b.sign(signs.samba, 0, 3.4, -1.55, { width: 4 });
        for (let i = 0; i <= 18; i++) { const x = -3.6 + i * 0.4; ball(b, x, 2.85 - Math.sin((i / 18) * Math.PI) * 0.35, -1.55, 0.07, { l: 'glass', c: pick(kit.rng(i), BR_PAINT), glow: 2.6, glowColor: '#ffc060' }, { seg: 6, steps: 3 }); }
      }, f.at, -(f.half + 5), { face: 'road' });
    },
    feira(f) {
      const goods = [['#f2b818', '#e8741a', '#7aa030'], ['#c8185a', '#f4e040', '#4a8a2a'], ['#e8d8b0', '#b87a3a', '#c83a1a'], ['#7a2a7a', '#e8a020', '#4a8a2a']];
      for (let i = 0; i < 5; i++) f.build((b) => stall(b, kit.rng(610 + i), { cloth: i % 2 ? ['#f2b818', '#f4f0e4'] : ['#1f9a5a', '#f4f0e4'], goods: goods[i % 4] }), f.at + i * 3.6, f.half + 3.6, { face: 'road' });
    },
    tramstop(f) {
      const tram = movers(f, parts, [{ part: 'br_tram', s: f.at, d: -(f.half + 2.2), y: f.roadY(f.at) + 0.06, rot: f.heading(f.at), step: cruise(26, 1.6, 0.2) }]);
      for (let i = -5; i <= 5; i++) f.put('br_rail', f.at + i * 8, -(f.half + 2.2), { y: f.roadY(f.at + i * 8) + 0.02, rot: f.heading(f.at + i * 8) });
      f.build((b) => {
        for (const x of [-1.6, 1.6]) b.beam(V(x, 0, 0), V(x, 2.6, 0), 0.09, 'metal#2a4a3a');
        b.box(-1.9, 2.6, -0.8, 1.9, 2.74, 0.8, 'metal#2a4a3a', { bottom: true });
        b.box(-1.5, 0.45, -0.3, 1.5, 0.52, 0.2, 'wood#7a4a2a', { bottom: true });
      }, f.at - 6, -(f.half + 5.2), { face: 'road' });
      return tram;
    },
    favela(f) {
      for (let i = 0; i < 90; i++) {
        const s = f.at + f.rnd() * f.span, d = -(34 + f.rnd() * 70);
        f.put(`br_hill${(f.rnd() * 6) | 0}`, s, d, { face: 'road', rot: (f.rnd() - 0.5) * 0.5, scale: 0.9 + f.rnd() * 0.25 });
      }
    },
    botequim(f) {
      for (let i = 0; i < 4; i++) f.build((b) => { cafeSet(b, 0, 0, 0, { top: 'metal#d8d8d4', seat: 'paint#c8301e', iron: 'metal#8a8e92' }); b.cyl(0.12, 0.76, 0, 0.05, 0.05, 0.22, 'glass#e8a828', { seg: 8 }); }, f.at + i * 3, f.half + 2.6, { rot: f.heading(f.at) + Math.PI / 2 });
      f.build((b) => b.sign(signs.bar, 0, 0, 0, { width: 2.6 }), f.at + 4, f.half + 5.4, { face: 'road', y: f.roadY(f.at) + 3.6 });
    },
    mirante(f) {
      for (let i = 0; i < 8; i++) {
        f.build((b) => {
          b.box(-2.5, -4, -0.3, 2.5, 0.4, 0.3, 'rubble#a89478');
          b.box(-2.5, 0.4, -0.35, 2.5, 0.56, 0.35, 'stone#c8b89c');
          for (let x = -2.2; x < 2.4; x += 0.55) b.lathe(x, 0.56, 0, [[0.11, 0], [0.06, 0.2], [0.13, 0.4], [0.07, 0.6]], 'plaster#e8e0cc', { seg: 7 });
          b.box(-2.5, 1.16, -0.2, 2.5, 1.3, 0.2, 'stone#c8b89c', { bottom: true });
        }, f.at + i * 5, -(f.half + 4.4), { face: 'road' });
      }
    },
    saguis(f) {
      // marmosets on a wire across the forest road
      const y = f.roadY(f.at) + 6.2;
      f.cable([f.at, -(f.half + 4), y + 0.6], [f.at + 3, f.half + 4, y + 0.4], { sag: 0.6, radius: 0.025 });
      for (const [k, side] of [[0.3, 1], [0.44, -1], [0.62, 1], [0.7, 1]]) {
        const x = -(f.half + 4) + k * 2 * (f.half + 4);
        f.build((b) => {
          const m = 'fabric#8a7a66';
          tube(b, [V(-0.12, 0.12, 0), V(0.1, 0.16, 0)], 0.085, 0.07, m, 8);
          ball(b, 0.17, 0.24, 0, 0.07, m, { seg: 8, steps: 5 });
          for (const s of [-1, 1]) { ball(b, 0.17, 0.27, s * 0.07, 0.035, 'fabric#f4f0e4', { seg: 6, steps: 3 }); tube(b, [V(-0.08, 0.1, s * 0.05), V(-0.02, 0, s * 0.03)], 0.025, 0.018, m, 5); tube(b, [V(0.08, 0.12, s * 0.05), V(0.14, 0, s * 0.03)], 0.02, 0.014, m, 5); }
          const tail = [V(-0.14, 0.12, 0), V(-0.28, 0.05, 0.02), V(-0.34, -0.14, 0.04), V(-0.36, -0.34, 0.03)];
          tube(b, tail, 0.035, 0.022, m, 6);
          for (let q = 0; q < 3; q++) ball(b, tail[q + 1].x, tail[q + 1].y, tail[q + 1].z, 0.032, 'fabric#3a3028', { seg: 6, steps: 3 });
        }, f.at + 3 * k, x, { y: y + 0.5 * (1 - k) + 0.4 - 0.6 * 4 * k * (1 - k), rot: side > 0 ? 0 : Math.PI });
      }
    },
  };
  // a surfboard standing in a rack
  function loftBoard(b, x, c) {
    const n = 9, prof = (t) => Math.sin(Math.PI * clamp01(0.04 + t * 0.94)) * 0.25;
    for (let i = 0; i < n; i++) {
      const t0 = i / n, t1 = (i + 1) / n, P = (t, s) => V(x + s * prof(t), 0.1 + t * 2.1, 0.45 - t * 0.55);
      b.quad(P(t0, -1), P(t0, 1), P(t1, 1), P(t1, -1), i % 4 === 2 ? 'paint#f4f0e4' : c, { double: true });
    }
  }

  return {
    parts,
    events,
    populate(f) {
      const h = f.half;
      const hill = (s, side, d, salt, chance = 0.75) => {
        const k = hash(s * 0.43 + salt * 5.3 + side * 2);
        if (k > chance || !f.free(s, side * d, 3.5)) return;
        f.put(`br_hill${Math.floor(hash(k * 91) * 6)}`, s + (k - 0.5) * 3, side * d, { face: 'road', y: f.groundY(s, side * d) - 0.4, rot: (hash(k * 13) - 0.5) * 0.5, scale: 0.85 + hash(k * 29) * 0.3 });
      };
      const rails = [];
      for (let s = f.s0 + 4; s < f.s0 + f.length; s += 8) {
        const seg = f.segmentAt(s), id = seg.id, y = f.roadY(s);
        if (id === 'copacabana') {
          f.put('br_waves', s, -(h + 4.2), { y: y + 0.125, rot: f.heading(s) });
          if (s % 32 < 8) f.put('br_lamp', s, -(h + 0.9), { y: y + 0.1 });
          if (s % 24 < 8 && f.free(s, h + 14, 8)) f.put(`br_block${Math.floor(hash(s * 0.19) * 5)}`, s + 4, h + 12, { face: 'road', y: y + 0.02, scale: [1.32, 1, 1] });
          if (s % 24 < 8 && hash(s * 0.7) > 0.3) f.put(`br_block${Math.floor(hash(s * 0.41) * 5)}`, s + 14, h + 44, { face: 'road', y: y - 0.3, scale: [1.2, 0.85 + hash(s) * 0.4, 1] });
          if (hash(s * 1.7) > 0.55 && f.free(s, -(h + 18), 2)) f.put(`br_beach${Math.floor(hash(s * 2.3) * 4)}`, s, -(h + 12 + hash(s * 5.1) * 24), { rot: hash(s * 7) * 6.28 });
        } else if (id === 'botafogo') {
          if (s % 32 < 8) f.put('br_lamp', s, -(h + 0.9), { y: y + 0.1 });
          if (s % 24 < 8 && f.free(s, h + 34, 8)) f.put(`br_block${Math.floor(hash(s * 0.29) * 5)}`, s + 4, h + 34, { face: 'road', y: y - 0.1, scale: [1.3, 0.9, 1] });
        } else if (id === 'lapa' || id === 'santa') {
          for (const side of [-1, 1]) {
            if (id === 'santa' && side < 0 && hash(s * 0.11) > 0.3) continue;
            if (f.free(s, side * (h + 7.6), 3.8)) f.put(`br_sob${Math.floor(hash(s * 0.31 + side * 4) * 6)}`, s, side * (h + 7.6), { face: 'road', y: y + 0.02, scale: [8 / 7.6, 0.94 + 0.14 * hash(s + side), 1] });
            if (s % 32 < 8) f.put('br_lamp', s, side * (h + 0.8), { scale: 0.75 });
          }
          if (id === 'santa') {
            rails.push(s);
            [22, 32, 44, 58, 74].forEach((d, r) => hill(s + (r % 2) * 4, 1, h + d, r, 0.7));
          } else {
            [30, 44].forEach((d, r) => hill(s + (r % 2) * 4, 1, h + d, r + 11, 0.5));
          }
        }
      }
      if (rails.length) {
        const o = f.pos(rails[0], 0, 0);
        const at = (s, off) => f.pos(s, f.keep * 2.6 + off, f.roadY(s) + 0.008).sub(o);
        f.build((b) => {
          for (const s of rails) for (const off of [-0.72, 0.72]) for (let j = -4; j < 4; j += 2) b.beam(at(s + j, off), at(s + j + 2, off), 0.05, 'metal#6c7076');
        }, rails[0], 0, { y: 0 });
      }
    },
    backdrop(b) {
      // the granite humps of Rio, forest on their flanks
      const hump = (x, z, cx, cz, r, H) => { const q = Math.hypot(x - cx, z - cz) / r; return q < 1 ? H * Math.pow(1 - Math.pow(q, 2.2), 0.8) : 0; };
      const at = (deg, dist) => [Math.cos(deg * b.DEG) * dist, Math.sin(deg * b.DEG) * dist];
      const peaks = [[-52, 1500, 420, 330], [-28, 1350, 300, 190], [18, 1400, 330, 260], [48, 1600, 380, 210], [78, 1300, 300, 150], [125, 1500, 420, 190], [-128, 1800, 300, 170], [-118, 2000, 340, 120]].map(([deg, dist, r, H]) => [...at(deg, dist), r, H]);
      b.range({ r0: 950, r1: 2300, na: 520, nr: 52, height: (x, z, th, t) => {
        let h = b.inland(th) * b.crest(t, x, z) * (30 + 50 * Math.max(0, b.fbm(x / 330, z / 330) + 0.3));
        for (const [cx, cz, r, H] of peaks) h = Math.max(h, hump(x, z, cx, cz, r, H) * (1 + 0.06 * b.fbm(x / 70, z / 70)));
        return h;
      } }, { rock: '#6f665e', rock2: '#8a8078', veg: '#23421f', vegLine: 215, vegAmt: 1, streak: 0.5, haze: 0.4, bump: 0.8 }, -26);
      // Christ the Redeemer, arms open, on the summit of Corcovado
      const G = b.THREE, list = [];
      const col = new G.Color('#e8e6de');
      const add = (g) => list.push(b.dress(g, col, 0.55));
      add(new G.BoxGeometry(14, 16, 14).translate(0, 4, 0));
      add(new G.CylinderGeometry(4.2, 7, 34, 10).translate(0, 29, 0));
      add(new G.CylinderGeometry(5, 4.2, 9, 10).translate(0, 50.5, 0));
      for (const s of [-1, 1]) {
        add(new G.BoxGeometry(17, 5.4, 4.6).translate(s * 12, 51.5, 0));
        add(new G.BoxGeometry(5, 3.4, 3.2).translate(s * 22.5, 52, 0));
        add(new G.BoxGeometry(9, 7, 4).translate(s * 8, 48, 0));
      }
      add(new G.SphereGeometry(3.6, 10, 8).translate(0, 59.5, 0));
      const statue = b.mergeGeometries(list);
      statue.rotateY(Math.PI / 2 + 52 * b.DEG - Math.PI / 2 * 0.6);
      b.landmark(statue, -52, 1500, 0.18, 322);
    },
  };
}

const BR_PROM = {
  land: ['paving', [0.86, 0.84, 0.8]], pave: ['paving', [0.9, 0.88, 0.84]], verge: ['paving', [0.82, 0.8, 0.76]], shore: ['sand', [1.35, 1.22, 0.98]], relief: 0,
  at: (s, d, y, ry) => (d < -14 ? ['sand', [1.42, 1.28, 1.02]] : null),
};
const BR_BAY = { land: ['meadow', [0.9, 1.1, 0.7]], pave: ['paving', [0.9, 0.86, 0.78]], shore: ['sand', [1.2, 1.1, 0.9]], at: (s, d) => (d < -20 ? ['sand', [1.3, 1.18, 0.95]] : null) };
const BR_STREET = { land: ['paving', [0.78, 0.74, 0.68]], verge: ['paving', [0.74, 0.7, 0.64]], pave: ['paving', [0.86, 0.8, 0.72]], relief: 0 };
const BR_JUNGLE = { land: ['meadow', [0.6, 0.85, 0.5]], verge: ['soil', [1.05, 0.72, 0.56]], rock: { above: 22, tint: [0.75, 0.68, 0.62] }, forest: 1 };
const brTown = flat({ drop: 0.05, rough: 0 });
const brBeach = (s, a, ry, level) => {
  const t = smooth(13, 46, a);
  return lerp(level + 1.5, level - 0.4, t) - 4 * smooth(48, 80, a);
};
const brBayShore = (s, a, ry, level) => lerp(level + 1.3, level - 3, smooth(18, 34, a));
const brHills = (s, a, ry, level, side) => ry - 0.2 + 52 * smooth(20, 120, a) * (0.6 + 0.7 * noise(s / 140 + side * 8, 2.2)) + 2 * fbm(s / 30, a / 30) * smooth(20, 40, a);
const brValley = (s, a, ry) => ry - 0.3 - 30 * smooth(9, 60, a) + 62 * smooth(90, 220, a) * (0.6 + noise(s / 160, a / 90));
const brSteep = (s, a, ry, level, side) => ry - 0.2 + 36 * smooth(8, 45, a) * (0.7 + 0.6 * noise(s / 80 + side * 5, 7)) + 30 * smooth(45, 160, a) + 2.4 * fbm(s / 14, a / 9) * smooth(9, 18, a);
const brGorge = (s, a, ry) => ry - 0.3 - 26 * smooth(8, 44, a) + 2 * fbm(s / 14, a / 9) * smooth(10, 20, a) + 46 * smooth(90, 230, a);
const brForest = (side, near = 5.6) => [
  { kind: 'br_tree', per100: 22, d: [near, 40], side, scale: [0.6, 1.3] },
  { kind: 'br_fern', per100: 9, d: [near, 20], side, scale: [0.6, 1.2] },
  { kind: 'br_banana', per100: 9, d: [near, 18], side, scale: [0.8, 1.4] },
  { kind: 'fern', per100: 40, d: [5, 16], side, h: [0.6, 1.5] },
  { kind: 'broad', per100: 16, d: [14, 80], side, h: [9, 17] },
  { kind: 'br_bamboo', per100: 2.5, d: [near, 14], side, scale: [0.8, 1.1] },
  { kind: 'br_coco', per100: 3, d: [10, 40], side, scale: [0.8, 1.3] },
  { kind: 'br_quaresma', per100: 2.4, d: [8, 24], side },
];

const PLACE_RIO = {
  id: 'br-rio',
  country: 'Brazil', name: 'Rio de Janeiro', flag: '🇧🇷', continent: 'south-america', leftHand: false,
  blurb: 'Vỉa hè lượn sóng Copacabana, núi Đường và cáp treo, vòm trắng Lapa, xe điện vàng và rừng dưới chân Corcovado',
  kind: ['city', 'coast', 'mountain'],
  season: 'summer',
  road: { lanes: 4, laneWidth: 2.9, shoulder: 0.35, surface: 'asphalt', bend: 0.5, height: (s) => 3.2 + 36 * smooth(3600, 5500, s) + 6 * smooth(3300, 3900, s), markings: { centre: 'double-yellow', edge: 'white' } },
  water: { level: 0, color: '#0f7c92', mix: 0.55, waves: 0.75 },
  times: { sunset: 5, day: 4, night: 3, dawn: 2 },
  weather: { clear: 6, overcast: 2, rain: 1.5, storm: 0.4, snow: 0, fog: 0.3 },
  air: { tint: '#cfe0e4', mix: 0.08, near: 300, far: 2400 },
  life: ['gulls'],
  traffic: {
    density: 0.55,
    mix: { sedan: 2, hatch: 3, suv: 1.5, bus: 0.8, moto: 1.6, bicycle: 0.6, van: 0.5 },
    local: [{ id: 'taxi-rio', part: 'br_taxi', kmh: 40, share: 1.6, reason: 'Taxi Rio màu vàng sọc xanh' }],
  },
  people: {
    density: 0.75,
    dress: ['đồ bơi và quần soóc', 'áo ba lỗ', 'dép tông', 'váy hè sặc sỡ', 'áo bóng đá màu vàng', 'mũ lưỡi trai'],
    activities: ['chơi bóng chuyền chân trên cát', 'chạy bộ dọc bãi biển', 'uống nước dừa', 'đạp xe', 'đánh trống samba', 'tắm nắng', 'lướt ván'],
  },
  signs: { style: 'vienna', name: 'RIO DE JANEIRO', alt: 'Copacabana', board: { bg: '#1f6a42' } },
  authentic: {
    kiosk: 'Quiosque bán nước dừa xanh trên bãi Copacabana',
    volley: 'Lưới bóng chuyền bãi biển và futevôlei',
    umbrellas: 'Bãi cát đầy ô và ghế tắm nắng mùa hè',
    surf: 'Giá ván lướt sóng bên bãi',
    sugarloaf: 'Núi Đường (Pão de Açúcar) và đồi Urca nối bằng cáp treo từ 1912',
    yachts: 'Thuyền buồm neo trong vịnh Botafogo',
    gardens: 'Vườn hoa và đài phun nước ven vịnh',
    arcos: 'Arcos da Lapa: cầu dẫn nước thế kỷ 18, nay xe điện chạy bên trên',
    stairs: 'Bậc thang lát gạch men rực rỡ ở khu Lapa',
    samba: 'Trống và trang phục lông vũ của trường samba',
    feira: 'Chợ phiên đường phố (feira) bán xoài, đu đủ, chanh dây',
    tramstop: 'Xe điện vàng bondinho của Santa Teresa',
    favela: 'Nhà gạch và nhà sơn màu chồng trên sườn đồi (comunidade)',
    botequim: 'Quán nhậu vỉa hè botequim',
    mirante: 'Đài ngắm cảnh trên đường rừng Tijuca',
    saguis: 'Khỉ đuôi dài sagui chuyền dây điện ở rừng Tijuca',
    waterfall: 'Thác nước trong rừng quốc gia Tijuca',
    birds: 'Vẹt macaw và hải âu',
    paragliders: 'Dù lượn bay từ đỉnh Pedra Bonita xuống biển',
  },
  route: {
    length: 5600, limit: 40,
    zones: [{ from: 0, limit: 50 }, { from: 2500, limit: 35 }, { from: 3600, limit: 30 }],
    blend: 90,
    segments: [
      {
        at: 0, id: 'copacabana', name: 'Bãi biển Copacabana', terrain: sides(brBeach, brTown), ground: BR_PROM, pavement: 8, verge: 0.3, kerb: '#c8c4bc',
        plants: [{ kind: 'br_coco', every: 11, d: [13.6, 15], side: 'left', scale: [0.75, 1.05] }, { kind: 'br_coco', every: 19, d: [6.6, 6.8], side: 'right', onPavement: true, scale: [0.7, 0.85], clear: 0.3 }],
      },
      {
        at: 1500, id: 'botafogo', name: 'Vịnh Botafogo', terrain: sides(brBayShore, brTown), ground: BR_BAY, pavement: 3.5,
        plants: [
          { kind: 'br_royal', every: 12, d: [10.8, 11.2], side: 'right', scale: [0.9, 1.05] },
          { kind: 'br_coco', per100: 9, d: [11, 20], side: 'left', scale: [0.8, 1.1] },
          { kind: 'br_fig', per100: 3, d: [18, 30], side: 'right' },
          { kind: 'br_flame', per100: 3, d: [13, 24], side: 'right' },
          { kind: 'br_bouga', per100: 16, d: [11, 18], side: 'right', scale: [0.7, 1.2] },
        ],
      },
      {
        at: 2600, id: 'lapa', name: 'Lapa', terrain: sides(brTown, brHills), ground: BR_STREET, pavement: 3.2, verge: 0.3, kerb: '#b8b0a0',
        plants: [{ kind: 'br_tree', per100: 3, d: [20, 60] }, { kind: 'br_royal', per100: 1.2, d: [14, 30] }, { kind: 'br_flame', per100: 2, d: [6.8, 7.2], onPavement: true, scale: [0.6, 0.8] }],
      },
      {
        at: 3500, id: 'santa', name: 'Đồi Santa Teresa', terrain: sides(brValley, brHills), ground: { ...BR_JUNGLE, at: (s, d) => (d > 0 && d < 18 ? ['paving', [0.78, 0.74, 0.68]] : null) }, pavement: 2, verge: 0.4,
        plants: [
          { kind: 'br_tree', per100: 16, d: [10, 70], side: 'left', scale: [0.6, 1.1] },
          { kind: 'br_coco', per100: 4, d: [10, 40], side: 'left' },
          { kind: 'br_banana', per100: 5, d: [9, 24], side: 'left' },
          { kind: 'br_tree', per100: 8, d: [20, 80], side: 'right', scale: [0.5, 0.9] },
          { kind: 'br_bouga', per100: 10, d: [8, 16], side: 'left' },
          { kind: 'br_quaresma', per100: 3, d: [9, 30] },
        ],
      },
      {
        at: 4550, id: 'floresta', name: 'Rừng Tijuca dưới Corcovado', terrain: sides(brGorge, brSteep), ground: BR_JUNGLE, verge: 0.9,
        plants: [...brForest('right', 8.2), ...brForest('left', 10)],
      },
    ],
    events: [
      { at: 120, span: 12, kind: 'kiosk', name: 'Quầy nước dừa', clear: [-13, -7] },
      { at: 330, span: 45, kind: 'volley', name: 'Sân bóng chuyền bãi biển', clear: [-32, -16] },
      { at: 520, span: 90, kind: 'umbrellas', name: 'Rừng ô trên cát' },
      { at: 700, kind: 'paragliders', name: 'Dù lượn từ núi', params: { d: -46, count: 5, height: 36 } },
      { at: 880, span: 8, kind: 'surf', name: 'Giá ván lướt', clear: [-13, -8] },
      { at: 1060, span: 12, kind: 'kiosk', name: 'Quiosque chiều hè', clear: [-13, -7] },
      { at: 1260, span: 80, kind: 'umbrellas', name: 'Bãi tắm Leme' },
      { at: 1540, span: 200, kind: 'yachts', name: 'Du thuyền vịnh Botafogo' },
      { at: 1760, span: 60, kind: 'sugarloaf', name: 'Núi Đường và cáp treo', lead: 1500, trail: 420 },
      { at: 2040, span: 30, kind: 'gardens', name: 'Vườn hoa ven vịnh', clear: [6, 22] },
      { at: 2260, kind: 'birds', name: 'Hải âu trên vịnh', params: { species: 'gull', d: -30, count: 18, height: 14 } },
      { at: 2450, span: 16, kind: 'feira', name: 'Chợ phiên trái cây', clear: [5, 9] },
      { at: 2700, span: 10, kind: 'botequim', name: 'Quán botequim', clear: [3.5, 5] },
      { at: 2940, span: 6, kind: 'arcos', name: 'Vòm trắng Arcos da Lapa', clear: [-40, 40], lead: 1100, trail: 200 },
      { at: 3120, span: 8, kind: 'stairs', name: 'Bậc thang gạch men', clear: [3.5, 26] },
      { at: 3320, span: 12, kind: 'samba', name: 'Roda de samba', clear: [-12, -3] },
      { at: 3560, span: 20, kind: 'tramstop', name: 'Xe điện Santa Teresa', clear: [-10, -3] },
      { at: 3780, span: 90, kind: 'favela', name: 'Sườn đồi nhiều màu' },
      { at: 4040, span: 16, kind: 'feira', name: 'Sạp trái cây lưng đồi', clear: [3.5, 8] },
      { at: 4200, span: 40, kind: 'mirante', name: 'Đài ngắm thành phố', clear: [-12, -5] },
      { at: 4420, span: 20, kind: 'tramstop', name: 'Trạm bondinho', clear: [-10, -3] },
      { at: 4640, span: 6, kind: 'saguis', name: 'Khỉ sagui trên dây' },
      { at: 4830, kind: 'waterfall', name: 'Thác rừng Tijuca', params: { d: 34, height: 26, width: 8 }, clear: [8, 44] },
      { at: 5040, kind: 'birds', name: 'Đàn vẹt macaw', params: { species: 'macaw', d: -20, count: 12, height: 14 } },
      { at: 5240, span: 40, kind: 'mirante', name: 'Mirante Dona Marta', clear: [-14, -5] },
      { at: 5480, span: 30, kind: 'saguis', name: 'Bầy sagui' },
    ],
  },
  init: rioInit,
};

/* =====================================================================================
   THE SACRED VALLEY AND CUSCO, PERU. The salt pans of Maras and the round terraces of Moray, the
   weaving village of Chinchero, the maize fields of the Urubamba under terraced mountains, the Inca
   walls of Ollantaytambo and the blue-doored lanes and great square of Cusco.
   ===================================================================================== */
const PE_WOOL = ['#c8182a', '#e85a1a', '#f0a81a', '#1f8a6a', '#2a5ab0', '#8a2a8a', '#d8247c', '#f4ecd8'];
const PE_STONE = ['rubble#a89880', 'rubble#988870', 'rubble#b4a48a', 'stone#a4947c'];

// Pale granite and andesite in the Andean sun. The lanes are narrow and half the walls stand in shade,
// where stone lit only by the sky went to one dull brown: so each block is shaded in its own paint, a
// lit upper bevel, a darker underside and flanks, and near-black joints between blocks.
const INCA_STONE = ['#dccaab', '#c9b598', '#e6d5b6', '#bfae94', '#d4c2a4', '#cbbda4', '#c4b09a'].map((hex) => {
  const tint = (k) => `rock#${new THREE.Color(hex).multiplyScalar(k).getHexString()}`;
  return [tint(0.46), tint(0.72), tint(1.2), tint(0.72), tint(0.96)]; // underside, right, top, left, face
});

// a course of Inca masonry: big fitted blocks, each a slightly different, slightly bulging stone
function incaWall(b, rnd, x0, x1, y0, y1, z, { depth = 0.7, course = 0.62, batter = 0.05 } = {}) {
  // the core leans back with the face: an upright one stood proud of the upper courses as a black slab
  const core = 'rubble#4e4438', zf = z - 0.06, zt = zf - (y1 - y0) * batter, zb = Math.min(z - depth, zt - 0.05);
  b.box(x0, y0 - 1.5, zb, x1, y0, zf, core);
  b.quad(V(x0, y0, zf), V(x1, y0, zf), V(x1, y1, zt), V(x0, y1, zt), core);
  b.quad(V(x0, y1, zt), V(x1, y1, zt), V(x1, y1, zb), V(x0, y1, zb), core);
  b.quad(V(x1, y0, zf), V(x1, y0, zb), V(x1, y1, zb), V(x1, y1, zt), core);
  b.quad(V(x0, y0, zb), V(x0, y0, zf), V(x0, y1, zt), V(x0, y1, zb), core);
  b.quad(V(x1, y0, zb), V(x0, y0, zb), V(x0, y1, zb), V(x1, y1, zb), core);
  const rows = Math.max(1, Math.round((y1 - y0) / (course * 1.12))), step = (y1 - y0) / rows, phase = rnd() * 40;
  // the top of course k at x: it wanders, so no seam runs dead level
  const Y = (k, x) => (k <= 0 ? y0 : k >= rows ? y1 : y0 + k * step + (noise(x * 1.15 + phase, k * 7.3) - 0.5) * step * 0.55);
  for (let row = 0; row < rows; row++) {
    let x = x0, lean = 0;
    while (x < x1 - 0.05) {
      let w = step * (0.8 + rnd() * 1.35);
      if (x1 - x - w < step * 0.6) w = x1 - x;
      const end = x + w >= x1 - 0.01, next = end ? 0 : (rnd() - 0.5) * step * 0.42;
      const tone = pick(rnd, INCA_STONE);
      const q = [[x - lean, Y(row, x - lean)], [x + w - next, Y(row, x + w - next)], [x + w + next, Y(row + 1, x + w + next)], [x + lean, Y(row + 1, x + lean)]];
      const cx = (q[0][0] + q[1][0] + q[2][0] + q[3][0]) / 4, cy = (q[0][1] + q[1][1] + q[2][1] + q[3][1]) / 4;
      const O = q.map(([px, py]) => V(px + (cx - px) * 0.022, py + (cy - py) * 0.022, z - 0.05 - (py - y0) * batter));
      const I = q.map(([px, py]) => V(px + (cx - px) * 0.14, py + (cy - py) * 0.14, z + 0.07 - (py - y0) * batter));
      b.quad(I[0], I[1], I[2], I[3], tone[4]); // a pillowed face with bevelled edges
      for (let e = 0; e < 4; e++) b.quad(O[e], O[(e + 1) % 4], I[(e + 1) % 4], I[e], tone[e]);
      x += w; lean = next;
    }
  }
}
// the little pair of clay bulls on the ridge of Andean roofs
function toritos(b, y, x = 0) {
  const clay = 'paint#8a3a22';
  for (const s of [-1, 1]) {
    const cx = x + s * 0.3;
    tube(b, [V(cx - 0.13, y + 0.24, 0), V(cx + 0.13, y + 0.24, 0)], 0.09, 0.1, clay, 7);
    ball(b, cx - s * 0.17, y + 0.33, 0, 0.075, clay, { seg: 7, steps: 4 });
    for (const q of [-0.09, 0.09]) b.beam(V(cx + q, y + 0.05, 0), V(cx + q, y + 0.2, 0), 0.045, clay);
    for (const q of [-1, 1]) b.beam(V(cx - s * 0.17, y + 0.39, 0), V(cx - s * 0.17, y + 0.47, q * 0.09), 0.025, 'paint#e8d8b0');
  }
  b.beam(V(x, y, 0), V(x, y + 0.75, 0), 0.04, 'metal#2a2a2a'); b.beam(V(x - 0.2, y + 0.58, 0), V(x + 0.2, y + 0.58, 0), 0.04, 'metal#2a2a2a');
}
// an adobe farmhouse of the highlands: mud brick, stone foot, red tile gable
function peAdobe(b, kit, i) {
  const rnd = kit.rng(700 + i), w = [7.5, 6.2, 8.4, 5.6][i], d = 5.4, H = i % 2 ? 4.6 : 3.1;
  const wall = ['plaster#b8875a', 'plaster#c89a6a', 'plaster#a87a52', 'plaster#e8dcc4'][i];
  b.box(-w / 2 - 0.1, -3, -d / 2 - 0.1, w / 2 + 0.1, 0.7, d / 2 + 0.1, 'rubble#8d806c');
  b.box(-w / 2, 0.7, -d / 2, w / 2, H, d / 2, wall, { top: false });
  b.quad(V(-0.6, 0.1, d / 2 + 0.02), V(0.6, 0.1, d / 2 + 0.02), V(0.6, 2.2, d / 2 + 0.02), V(-0.6, 2.2, d / 2 + 0.02), i % 2 ? 'door#2a6aa0' : 'door#7a5232');
  b.box(-0.75, 2.2, d / 2 - 0.05, 0.75, 2.36, d / 2 + 0.1, 'wood#6a4a2e');
  for (const x of [-w / 2 + 0.7, w / 2 - 1.5]) {
    b.quad(V(x, 1.3, d / 2 + 0.02), V(x + 0.8, 1.3, d / 2 + 0.02), V(x + 0.8, 2.15, d / 2 + 0.02), V(x, 2.15, d / 2 + 0.02), 'shutters#3a6a8a');
    if (H > 4) b.quad(V(x, 3.0, d / 2 + 0.02), V(x + 0.8, 3.0, d / 2 + 0.02), V(x + 0.8, 3.9, d / 2 + 0.02), V(x, 3.9, d / 2 + 0.02), 'window');
  }
  if (H > 4) {
    b.box(-w / 2 + 0.2, 2.55, d / 2, w / 2 - 0.2, 2.68, d / 2 + 0.85, 'wood#7a5636', { bottom: true });
    b.railing(V(-w / 2 + 0.25, 2.68, d / 2 + 0.8), V(w / 2 - 0.25, 2.68, d / 2 + 0.8), 0.8, 'wood#6a4a2e', { gap: 0.35, post: 0.06 });
  }
  b.gable(0, H, 0, w, d, 1.6, i === 3 ? 'tile#b85a3a' : 'tile#a8603e', { over: 0.55, wall });
  toritos(b, H + 1.7);
  // firewood, clay jars and drying maize under the eaves
  for (let k = 0; k < 18; k++) limb(b, V(w / 2 - 1.2 + (k % 6) * 0.18, 0.1 + Math.floor(k / 6) * 0.14, d / 2 + 0.1), V(w / 2 - 1.2 + (k % 6) * 0.18, 0.1 + Math.floor(k / 6) * 0.14, d / 2 + 0.75), 0.06, 0.06, 'bark#7a5a3a', 5);
  for (let k = 0; k < 2; k++) b.lathe(-w / 2 + 0.6 + k * 0.6, 0.05, d / 2 + 0.55, [[0.12, 0], [0.27, 0.24], [0.2, 0.46], [0.1, 0.52], [0.14, 0.62]], 'paint#9a5232', { seg: 10 });
  if (rnd() < 0.8) for (let k = 0; k < 26; k++) { const x = -1.9 + rnd() * 1.2, y = 2.35 - rnd() * 0.55; limb(b, V(x, y, d / 2 + 0.12), V(x + 0.02, y - 0.2, d / 2 + 0.14), 0.04, 0.02, `paint${pick(rnd, ['#e8b020', '#8a2a3a', '#f0e4c0', '#c8661a'])}`, 5); }
}
// Cusco houses: whitewash over an Inca stone base, carved wooden balconies painted blue
function peCusco(b, kit, i) {
  const rnd = kit.rng(720 + i), w = 7.8, d = 7, H = i % 3 === 1 ? 6.6 : 5.8, zf = d / 2;
  const blue = ['wood#1f5a9a', 'wood#2a6ab0', 'wood#6a3a22', 'wood#1f6a7a'][i % 4];
  incaWall(b, rnd, -w / 2, w / 2, 0, 1.7 + (i % 2) * 0.9, zf + 0.06, { depth: 0.4, course: 0.5 });
  const base = 1.7 + (i % 2) * 0.9;
  b.box(-w / 2, -3, -d / 2, w / 2, H, zf - 0.08, 'plaster#f2ede0', { top: false });
  const dx = i % 2 ? 1.6 : -1.6;
  b.box(dx - 0.85, 0, zf - 0.02, dx + 0.85, 2.55, zf + 0.14, 'stone#948670');
  b.quad(V(dx - 0.62, 0, zf + 0.15), V(dx + 0.62, 0, zf + 0.15), V(dx + 0.62, 2.32, zf + 0.15), V(dx - 0.62, 2.32, zf + 0.15), `door${blue.slice(4)}`);
  for (const x of [-2.6, 0.4, 2.7]) {
    if (Math.abs(x - dx) < 1.3) continue;
    b.quad(V(x - 0.4, base + 0.5, zf), V(x + 0.4, base + 0.5, zf), V(x + 0.4, base + 1.5, zf), V(x - 0.4, base + 1.5, zf), 'window');
    b.box(x - 0.5, base + 0.4, zf - 0.04, x + 0.5, base + 0.5, zf + 0.1, blue);
  }
  if (i % 3 !== 2) { // the enclosed wooden balcony
    const y = 3.45, bw = i % 2 ? 4.6 : 6.6, bx = i % 2 ? -1 : 0;
    b.box(bx - bw / 2, y, zf - 0.05, bx + bw / 2, y + 0.9, zf + 0.75, blue, { bottom: true });
    for (let x = bx - bw / 2 + 0.12; x < bx + bw / 2 - 0.3; x += 0.62) {
      b.quad(V(x, y + 0.95, zf + 0.68), V(x + 0.5, y + 0.95, zf + 0.68), V(x + 0.5, y + 1.95, zf + 0.68), V(x, y + 1.95, zf + 0.68), 'lattice#3a6a9a');
      b.box(x - 0.08, y + 0.9, zf + 0.6, x, y + 2.05, zf + 0.74, blue);
      b.box(x + 0.08, y + 0.15, zf + 0.75, x + 0.42, y + 0.7, zf + 0.78, `wood#163e6e`);
    }
    b.box(bx - bw / 2, y + 0.9, zf - 0.05, bx + bw / 2, y + 0.98, zf + 0.8, blue);
    b.box(bx - bw / 2 - 0.1, y + 2.0, zf - 0.05, bx + bw / 2 + 0.1, y + 2.16, zf + 0.85, blue, { bottom: true });
    for (let x = bx - bw / 2 + 0.2; x <= bx + bw / 2; x += (bw - 0.4) / 4) b.beam(V(x, y - 0.5, zf), V(x, y, zf + 0.6), 0.11, blue);
  } else {
    for (const x of [-2, 2]) pot(b, rnd, x, base + 0.45, zf + 0.12, { r: 0.14, bloom: 'fabric#e8285a' });
  }
  b.gable(0, H, 0, w, d, 1.7, 'tile#a85a38', { over: 0.75, wall: 'plaster#f2ede0' });
  lampBracket(b, i % 2 ? -3.3 : 3.3, 3.2, zf);
  if (i % 4 === 0) toritos(b, H + 1.8, 1.5);
}
// arcaded front of the great square: stone arches below, long wooden balconies above, tile roof
function pePortal(b, kit, i) {
  const rnd = kit.rng(740 + i), w = 9.6, d = 8, blue = i % 2 ? 'wood#1f5a9a' : 'wood#5a321c', zf = d / 2;
  b.box(-w / 2, -3, -d / 2, w / 2, 0.1, zf, 'stone#8a7c68');
  for (let k = 0; k <= 3; k++) column(b, -w / 2 + 0.25 + (k * (w - 0.5)) / 3, 0.1, zf - 0.25, 2.55, 0.2, 'stone#b09a80', 9);
  for (let k = 0; k < 3; k++) {
    const x = -w / 2 + 0.25 + ((k + 0.5) * (w - 0.5)) / 3, r = (w - 0.5) / 6 - 0.16;
    arch(b, x, 2.65, zf - 0.25, r, 0.2, 0.42, 'stone#b8a488', { seg: 10 });
    spandrel(b, x, 2.65, zf - 0.06, r + 0.16, 4.35, 'stone#a8947a', 10);
  }
  b.quad(V(-w / 2, 0.1, zf - 2.4), V(w / 2, 0.1, zf - 2.4), V(w / 2, 4.3, zf - 2.4), V(-w / 2, 4.3, zf - 2.4), 'plaster#e8dcc0');
  for (const x of [-3, 0, 3]) b.quad(V(x - 0.8, 0.1, zf - 2.38), V(x + 0.8, 0.1, zf - 2.38), V(x + 0.8, 2.7, zf - 2.38), V(x - 0.8, 2.7, zf - 2.38), x ? 'shop' : `door${blue.slice(4)}`);
  b.box(-w / 2, 4.35, -d / 2, w / 2, 4.55, zf, 'stone#8a7c68', { bottom: true });
  b.box(-w / 2, 4.55, -d / 2, w / 2, 7.6, zf - 0.5, 'plaster#f0e8d8', { top: false });
  b.facade({ x0: -w / 2, x1: w / 2, y0: 4.55, z: zf - 0.48, floors: 1, fh: 3.0, bays: 4, wall: 'plaster#f0e8d8', win: 'shutters#e8e0cc', frame: blue, ww: 0.5, wh: 0.8, cornice: false });
  b.box(-w / 2 + 0.2, 4.55, zf - 0.5, w / 2 - 0.2, 4.68, zf + 0.35, blue, { bottom: true });
  b.railing(V(-w / 2 + 0.25, 4.68, zf + 0.3), V(w / 2 - 0.25, 4.68, zf + 0.3), 0.95, blue, { gap: 0.3, post: 0.07 });
  for (let k = 0; k <= 4; k++) b.beam(V(-w / 2 + 0.25 + (k * (w - 0.5)) / 4, 4.68, zf + 0.3), V(-w / 2 + 0.25 + (k * (w - 0.5)) / 4, 7.45, zf + 0.3), 0.13, blue);
  b.gable(0, 7.6, -0.1, w, d, 1.8, 'tile#a85a38', { over: 0.7, wall: 'plaster#f0e8d8' });
  lampBracket(b, -w / 4, 3.4, zf);
}
// Cusco cathedral and its companion churches: warm brown andesite, broad towers, carved portals
function peCathedral(b) {
  const stone = 'stone#b08660', dark = 'stone#8a6848', trim = 'stone#c8a07a';
  b.box(-26, -4, -16, 26, 2.4, 3, 'stone#9a8a74');
  for (let k = 0; k < 12; k++) b.box(-20 - k * 0.2, 2.4 - (k + 1) * 0.2, 3 + k * 0.4, 20 + k * 0.2, 2.4 - k * 0.2, 3.45 + k * 0.4, 'stone#b0a08a');
  b.box(-12, 2.4, -16, 12, 17, -0.1, stone);
  b.facade({ x0: -12, x1: 12, y0: 2.4, z: 0, floors: 2, fh: 6.6, bays: 3, wall: stone, win: 'archwindow', door: [0, 1, 2], doorFill: 'door#4a2e18', frame: trim, ww: 0.4, wh: 0.5 });
  // carved central portal
  for (const x of [-2.6, -1.7, 1.7, 2.6]) { column(b, x, 2.4, 0.55, 6.8, 0.26, trim, 9); column(b, x * 0.85, 10, 0.45, 4.6, 0.2, trim, 8); }
  for (const y of [9.4, 15.4]) b.box(-12.4, y, -0.5, 12.4, y + 0.6, 0.8, dark, { bottom: true });
  arch(b, 0, 16, 0.2, 2.8, 0.7, 0.8, trim, { seg: 14 });
  spandrel(b, 0, 16, 0.15, 2.8, 19.6, stone, 14);
  b.beam(V(0, 19.6, 0.2), V(0, 21.4, 0.2), 0.18, 'metal#2a2a2a'); b.beam(V(-0.55, 20.8, 0.2), V(0.55, 20.8, 0.2), 0.18, 'metal#2a2a2a');
  for (const x of [-8, 8]) { arch(b, x, 16, 0.1, 2.6, 0.5, 0.7, trim, { seg: 10 }); spandrel(b, x, 16, 0.05, 3.1, 19.2, stone, 10); }
  // the two broad towers with open belfries and low domes
  for (const s of [-1, 1]) {
    const x = s * 17;
    b.box(x - 5, 2.4, -10, x + 5, 16.6, 0.6, stone);
    b.quad(V(x - 0.8, 9, 0.65), V(x + 0.8, 9, 0.65), V(x + 0.8, 11.6, 0.65), V(x - 0.8, 11.6, 0.65), 'archwindow');
    b.box(x - 5.4, 16.6, -10.4, x + 5.4, 17.4, 1.0, dark, { bottom: true });
    for (const a of [0, 1, 2, 3]) b.at(x, 17.4, -4.7, (a * Math.PI) / 2, () => {
      for (const px of [-4.2, -1.45, 1.45, 4.2]) column(b, px, 0, 4.4, 4.4, 0.4, trim, 8);
      for (const px of [-2.85, 0, 2.85]) { arch(b, px, 3.4, 4.3, 0.95, 0.35, 0.6, stone, { seg: 8 }); }
      b.box(-4.8, 4.6, 3.9, 4.8, 5.4, 4.9, dark, { bottom: true });
    });
    b.cyl(x, 19.4, -4.7, 1.0, 0.7, 1.3, 'metal#4a3a1c', { seg: 10 });
    b.dome(x, 22.8, -4.7, 4.0, stone, { h: 3.6, seg: 18 });
    b.cyl(x, 26.2, -4.7, 0.9, 0.7, 1.6, trim, { seg: 8 });
    b.dome(x, 27.8, -4.7, 0.8, dark, { seg: 8 });
    b.beam(V(x, 28.4, -4.7), V(x, 30, -4.7), 0.14, 'metal#2a2a2a'); b.beam(V(x - 0.5, 29.4, -4.7), V(x + 0.5, 29.4, -4.7), 0.14, 'metal#2a2a2a');
    for (const [px, pz] of [[-4.8, 0.4], [4.8, 0.4], [-4.8, -9.8], [4.8, -9.8]]) b.lathe(x + px, 22.8, pz, [[0.35, 0], [0.18, 0.5], [0.32, 0.9], [0.05, 1.8]], trim, { seg: 7 });
  }
  // the low side chapels
  for (const s of [-1, 1]) {
    b.facade({ x0: s * 26 - 4, x1: s * 26 + 4, y0: 2.4, z: -1.5, floors: 1, fh: 7, bays: 1, wall: 'stone#c09a72', win: 'archwindow', door: 0, doorFill: 'door#4a2e18', frame: trim });
    b.box(s * 26 - 4, 2.4, -12, s * 26 + 4, 9.4, -1.6, stone);
    b.tri(V(s * 26 - 4, 9.4, -1.5), V(s * 26 + 4, 9.4, -1.5), V(s * 26, 12, -1.5), stone);
  }
}
// the fountain of the Plaza de Armas, crowned by a golden Inca
function peFountain(b) {
  const m = 'stone#b8ac98', gold = { l: 'metal', c: '#e0b840', metal: 0.95, rough: 0.28 };
  b.lathe(0, 0, 0, [[5, 0], [5.1, 0.6], [4.7, 0.68], [4.55, 0.3]], m, { seg: 8, flat: true });
  b.cyl(0, 0.2, 0, 4.5, 4.5, 0.22, { l: 'glass', c: '#5a9aa0', rough: 0.05, metal: 0.5 }, { seg: 8 });
  b.lathe(0, 0.2, 0, [[0.9, 0], [0.5, 0.7], [0.42, 1.5], [2.1, 1.8], [2.15, 2.0], [0.4, 1.95], [0.3, 3.0], [1.15, 3.2], [1.18, 3.35], [0.2, 3.35], [0.18, 4.1], [0.55, 4.25], [0.3, 4.5]], 'metal#3a4a40', { seg: 20 });
  // the figure
  for (const s of [-1, 1]) tube(b, [V(s * 0.14, 4.6, 0), V(s * 0.1, 5.25, 0)], 0.08, 0.1, gold, 8);
  b.lathe(0, 5.15, 0, [[0.28, 0], [0.19, 0.35], [0.24, 0.72], [0.08, 0.85]], gold, { seg: 10 });
  ball(b, 0, 6.2, 0, 0.17, gold, { seg: 10, steps: 6 });
  for (let k = 0; k < 7; k++) { const a = -0.9 + k * 0.3; b.blade(V(Math.sin(a) * 0.14, 6.32, 0), V(Math.sin(a + 0.16) * 0.14, 6.32, 0), V(Math.sin(a + 0.08) * 0.42, 6.32 + Math.cos(a) * 0.36, -0.05), gold); }
  tube(b, [V(0.22, 5.9, 0), V(0.55, 6.1, 0.1), V(0.62, 6.55, 0.15)], 0.075, 0.055, gold, 7);
  b.beam(V(0.62, 5.0, 0.15), V(0.62, 7.2, 0.15), 0.05, gold);
  b.blade(V(0.52, 7.05, 0.15), V(0.72, 7.05, 0.15), V(0.62, 7.45, 0.15), gold);
  tube(b, [V(-0.22, 5.9, 0), V(-0.5, 5.6, 0.2), V(-0.3, 5.45, 0.35)], 0.075, 0.055, gold, 7);
  for (let k = 0; k < 12; k++) { const a = (k / 12) * TAU; tube(b, [V(Math.cos(a) * 2.1, 2.12, Math.sin(a) * 2.1), V(Math.cos(a) * 2.8, 1.85, Math.sin(a) * 2.8), V(Math.cos(a) * 3.2, 0.45, Math.sin(a) * 3.2)], 0.025, 0.035, 'glass#e0f4f8', 4); }
}
// a backstrap loom staked out, with skeins and pots of natural dye
function peLoom(b, rnd) {
  b.beam(V(-0.55, 0, -1.3), V(-0.55, 0.85, -1.3), 0.07, 'wood#6a4a2e'); b.beam(V(0.55, 0, -1.3), V(0.55, 0.85, -1.3), 0.07, 'wood#6a4a2e');
  b.beam(V(-0.62, 0.78, -1.3), V(0.62, 0.78, -1.3), 0.06, 'wood#8a6a44'); b.beam(V(-0.62, 0.35, 0.55), V(0.62, 0.35, 0.55), 0.06, 'wood#8a6a44');
  const n = 22;
  for (let i = 0; i < n; i++) {
    const x = -0.5 + (i * 1.0) / n, c = i < 3 || i > n - 4 ? '#c8182a' : PE_WOOL[[0, 0, 2, 7, 5, 7, 3, 0][i % 8]];
    b.quad(V(x, 0.34, 0.55), V(x + 0.042, 0.34, 0.55), V(x + 0.042, 0.78, -1.3), V(x, 0.78, -1.3), `fabric${c}`, { double: true });
  }
  for (let k = 0; k < 6; k++) {
    const x = -1.5 + (k % 3) * 0.3 - (k > 2 ? 0.1 : 0), z = -0.4 + Math.floor(k / 3) * 0.6;
    ball(b, x, 0.14, z, 0.15, `fabric${PE_WOOL[k]}`, { seg: 9, steps: 5, sy: 0.75 });
  }
  for (let k = 0; k < 3; k++) {
    const x = 1.25 + (k % 2) * 0.5, z = -0.8 + k * 0.5;
    b.lathe(x, 0, z, [[0.14, 0], [0.3, 0.2], [0.27, 0.42], [0.3, 0.46]], 'paint#5a3a28', { seg: 10 });
    b.cyl(x, 0.4, z, 0.26, 0.26, 0.02, `paint${pick(rnd, PE_WOOL)}`, { seg: 10 });
  }
}
// folded textiles and hung blankets of a weavers' stall
function peTextiles(b, rnd) {
  for (const x of [-1.7, 1.7]) b.beam(V(x, 0, -0.5), V(x, 2.4, -0.5), 0.08, 'wood#7a5636');
  b.beam(V(-1.8, 2.3, -0.5), V(1.8, 2.3, -0.5), 0.07, 'wood#7a5636');
  for (let k = 0; k < 4; k++) {
    const x = -1.6 + k * 0.82, base = pick(rnd, PE_WOOL);
    let y = 2.28;
    for (let j = 0; j < 9; j++) {
      const h = j % 3 === 0 ? 0.24 : 0.08, c = j % 3 === 0 ? base : pick(rnd, PE_WOOL);
      b.quad(V(x, y - h, -0.46), V(x + 0.74, y - h, -0.46), V(x + 0.74, y, -0.46), V(x, y, -0.46), `fabric${c}`, { double: true });
      if (j % 3 === 0) for (let q = 0; q < 5; q++) { const px = x + 0.08 + q * 0.14; b.blade(V(px, y - 0.04, -0.45), V(px + 0.1, y - 0.04, -0.45), V(px + 0.05, y - h + 0.03, -0.45), `fabric${PE_WOOL[(q + j) % 8]}`); }
      y -= h;
    }
  }
  b.box(-1.6, 0, 0, 1.6, 0.35, 0.9, 'fabric#7a2a22');
  for (let k = 0; k < 16; k++) { const x = -1.45 + (k % 8) * 0.38, z = 0.12 + Math.floor(k / 8) * 0.4; for (let j = 0; j < 1 + (k % 3); j++) b.box(x, 0.35 + j * 0.07, z, x + 0.32, 0.41 + j * 0.07, z + 0.32, `fabric${pick(rnd, PE_WOOL)}`); }
}
// one salt pan of Maras: a shallow irregular pool with its raised clay rim
function peSaltPan(b, kit, i) {
  const rnd = kit.rng(760 + i), r = () => (rnd() - 0.5) * 0.8;
  const c = [V(-2.4 + r(), 0, 2 + r()), V(2.4 + r(), 0, 2 + r()), V(2.3 + r(), 0, -2 + r()), V(-2.3 + r(), 0, -2 + r())];
  const water = [{ l: 'paint', c: '#f4f1ea', rough: 0.5 }, { l: 'paint', c: '#e8dccb', rough: 0.35 }, { l: 'glass', c: '#c8a888', rough: 0.08, metal: 0.3 }, { l: 'paint', c: '#d9c3a8', rough: 0.2 }][i];
  b.quad(c[0], c[1], c[2], c[3], water);
  for (let k = 0; k < 4; k++) {
    const p = c[k], q = c[(k + 1) % 4];
    b.beam(p.clone().setY(0.03), q.clone().setY(0.03), 0.28, 'plaster#d8c0a0');
    // the retaining lip is crusted white with salt, bare earth only at its foot
    b.quad(V(p.x, -1.1, p.z), V(q.x, -1.1, q.z), V(q.x, 0, q.z), V(p.x, 0, p.z), i === 2 ? 'plaster#e4d4bc' : 'plaster#f2ece0', { double: true });
    b.quad(V(p.x, -3.2, p.z), V(q.x, -3.2, q.z), V(q.x, -1.1, q.z), V(p.x, -1.1, p.z), 'plaster#c8a684', { double: true });
  }
  if (i === 0) for (let k = 0; k < 3; k++) b.dome(-1 + k * 0.8, 0, -0.5 + r(), 0.32, 'paint#fbf8f2', { h: 0.34, seg: 9 });
}
// a three-wheeled mototaxi with its canvas hood; front = -z
function peMototaxi(b, body, hood) {
  const paint = { l: 'paint', c: body, rough: 0.3, metal: 0.2 };
  wheel(b, 0.001, 0.29, -1.15, 0.29, 0.1);
  for (const s of [-1, 1]) wheel(b, s * 0.66, 0.29, 0.65, 0.29, 0.14);
  loft(b, [[-1.2, 0.2, 0.5, 0.75], [-0.95, 0.34, 0.42, 1.0], [-0.7, 0.36, 0.42, 0.95]], paint, { round: 0.14 });
  b.box(-0.62, 0.38, -0.7, 0.62, 0.5, 1.05, 'metal#2a2c30', { bottom: true });
  b.box(-0.68, 0.5, 0.3, 0.68, 1.0, 1.05, paint);
  b.box(-0.55, 1.0, 0.45, 0.55, 1.08, 0.85, 'fabric#1c1c20');
  b.box(-0.55, 1.0, 0.86, 0.55, 1.5, 0.98, 'fabric#1c1c20');
  b.box(-0.14, 0.75, -0.45, 0.14, 0.84, -0.05, 'fabric#1c1c20');
  b.beam(V(-0.3, 1.1, -0.82), V(0.3, 1.1, -0.82), 0.04, 'metal#3a3c40');
  for (const s of [-1, 1]) {
    for (const [z, top] of [[-0.75, 1.78], [1.0, 1.84]]) b.beam(V(s * 0.66, 0.5, z), V(s * 0.64, top, z), 0.04, 'metal#3a3c40');
    b.quad(V(s * 0.65, 1.0, 0.55), V(s * 0.65, 1.0, 1.04), V(s * 0.65, 1.8, 1.04), V(s * 0.65, 1.8, 0.75), `fabric${hood}`, { double: true });
  }
  b.quad(V(-0.66, 0.9, 1.06), V(0.66, 0.9, 1.06), V(0.66, 1.8, 1.02), V(-0.66, 1.8, 1.02), `fabric${hood}`, { double: true });
  loft(b, [[-0.95, 0.55, 1.72, 1.78], [-0.5, 0.72, 1.76, 1.88], [0.6, 0.72, 1.8, 1.92], [1.1, 0.66, 1.76, 1.84]], { l: 'fabric', c: hood }, { round: 0.06 });
  b.quad(V(-0.5, 1.05, -0.78), V(0.5, 1.05, -0.78), V(0.5, 1.7, -0.76), V(-0.5, 1.7, -0.76), { l: 'glass', c: '#7a98a8', metal: 0.6 }, { double: true });
  ball(b, 0, 0.72, -1.22, 0.085, { l: 'glass', c: '#fff6da', glow: 2 }, { seg: 8, steps: 4 });
}

// one rough block of a dry-stone wall: a box with every corner knocked askew (front, top and ends)
function roughStone(b, rnd, x0, x1, y0, y1, z0, z1, mat, j = 0.04) {
  const p = (x, y, z) => V(x + (rnd() - 0.5) * 2 * j, y + (rnd() - 0.5) * 2 * j, z + (rnd() - 0.5) * 2 * j);
  const a = p(x0, y0, z1), c = p(x1, y1, z1), d = p(x0, y1, z1), e = p(x1, y0, z1), f = p(x0, y1, z0), g = p(x1, y1, z0), h = p(x0, y0, z0), i = p(x1, y0, z0);
  b.quad(a, e, c, d, mat);
  b.quad(d, c, g, f, mat);
  b.quad(e, i, g, c, mat);
  b.quad(h, a, d, f, mat);
  return [h, i, g, f];
}
// courses of such blocks, no two alike, from y0 up to y1
function dryWall(b, rnd, x0, x1, y0, y1, z0, z1, course, wide, tones, back = false) {
  const rows = Math.max(1, Math.round((y1 - y0) / course)), step = (y1 - y0) / rows;
  for (let row = 0; row < rows; row++) {
    for (let x = x0, first = true; x < x1 - 0.04; first = false) {
      let w = wide * (0.6 + rnd() * 0.8) * (first && row % 2 ? 0.6 : 1);
      if (x1 - x - w < wide * 0.35) w = x1 - x;
      const out = (rnd() - 0.5) * 0.09, y = y0 + row * step, mat = pick(rnd, tones);
      const [h, i, g, f] = roughStone(b, rnd, x, x + w - 0.02, y, y + step * (0.9 + rnd() * 0.12), z0 + out, z1 + out, mat);
      if (back) b.quad(i, h, f, g, mat);
      x += w;
    }
  }
}
const PE_DRY = ['rubble#cdbc9e', 'rubble#b8a488', 'rubble#dccaaa', 'rubble#ab9a80', 'stone#c8b89c'];
// a stand of Urubamba maize at harvest: jointed stalks, long drooping leaves turning straw-gold, tassels
function maizeStand(b, rnd) {
  const stalks = ['thatch#a89458', 'thatch#b8a468', 'leaf#8a8a42'];
  const leaves = ['thatch#d8bc74', 'thatch#c8a85c', 'leaf#a8a048', 'leaf#84903e', 'thatch#b89850'];
  for (let n = 0; n < 9; n++) {
    const x = ((n % 3) - 1) * 0.56 + (rnd() - 0.5) * 0.34, z = (Math.floor(n / 3) - 1) * 0.56 + (rnd() - 0.5) * 0.34, h = 1.45 + rnd() * 0.75;
    b.cyl(x, -0.12, z, 0.02, 0.011, h + 0.12, pick(rnd, stalks), { seg: 3 });
    for (let k = 0; k < 6; k++) {
      const a = k * 2.4 + rnd() * 1.3, y = h * (0.14 + 0.13 * k), len = 0.46 + rnd() * 0.3, m = pick(rnd, leaves);
      const dx = Math.cos(a), dz = Math.sin(a), droop = -0.08 - rnd() * 0.26;
      const at = (u, dy, w) => [V(x + dx * len * u + dz * w, y + dy, z + dz * len * u - dx * w), V(x + dx * len * u - dz * w, y + dy, z + dz * len * u + dx * w)];
      const r = [at(0, 0, 0.012), at(0.36, 0.2, 0.048), at(0.72, 0.17, 0.034), at(1, droop, 0.003)];
      for (let j = 0; j < 3; j++) b.quad(r[j][0], r[j][1], r[j + 1][1], r[j + 1][0], m, { double: true });
    }
    for (let k = 0; k < 4; k++) { // the tassel
      const a = k * 1.6 + rnd();
      card(b, V(x - 0.01, h - 0.02, z), V(x + 0.01, h - 0.02, z), V(x + Math.cos(a) * 0.14, h + 0.2 + rnd() * 0.14, z + Math.sin(a) * 0.14), 'thatch#dcc888');
    }
  }
}
// the same stand from far off: two crossed blades to a plant
function maizeFar(b, rnd) {
  const leaves = ['thatch#c8aa60', 'leaf#988c42', 'thatch#b89850'];
  for (let n = 0; n < 9; n++) {
    const x = ((n % 3) - 1) * 0.56 + (rnd() - 0.5) * 0.34, z = (Math.floor(n / 3) - 1) * 0.56 + (rnd() - 0.5) * 0.34, h = 1.5 + rnd() * 0.75, m = pick(rnd, leaves);
    for (const [dx, dz] of [[0.2, 0.06], [-0.06, 0.2]]) b.quad(V(x - dx * 0.2, 0, z - dz * 0.2), V(x + dx, h * 0.6, z + dz), V(x, h + 0.1, z), V(x - dx, h * 0.6, z - dz), m, { double: true });
  }
}

const TERR = { from: 13, step: 2.7, tread: 8.5, steps: 8 };
const terraced = (s, a, ry) => {
  const u = Math.max(0, a - TERR.from) / TERR.tread, i = Math.min(TERR.steps, Math.floor(u)), q = u - Math.floor(u);
  return ry - 0.5 + TERR.step * (i + (i < TERR.steps ? smooth(0.86, 1, q) : 0));
};

async function peruInit(assets, kit) {
  await prewarm(kit, [['donkey', {}, 0]]);
  const parts = {};
  const S = (t, o = {}) => kit.sign({ w: 2.8, h: 0.6, lines: [{ t, size: 0.34, font: kit.fonts.serif }], bg: '#f4ead0', fg: '#1f4a8a', border: '#1f4a8a', wear: 1, ...o });
  const signs = {
    chicha: S('CHICHERÍA', { fg: '#8a1a1a', border: '#8a1a1a' }),
    textil: S('CENTRO TEXTIL', { w: 3.2, bg: '#7a2a22', fg: '#f4ead0', border: '#f4ead0' }),
    sal: S('SAL DE MARAS', { bg: '#f8f4ea', fg: '#7a4a2a', border: '#7a4a2a' }),
    moray: S('MORAY', { bg: '#6a4a2a', fg: '#f4ead0', border: '#f4ead0' }),
    san: S('SAN BLAS', { bg: '#1f5a9a', fg: '#ffffff', border: '#ffffff' }),
  };
  for (let i = 0; i < 4; i++) parts[`pe_ado${i}`] = kit.make((b) => peAdobe(b, kit, i));
  for (let i = 0; i < 6; i++) parts[`pe_cus${i}`] = kit.make((b) => peCusco(b, kit, i));
  for (let i = 0; i < 2; i++) parts[`pe_port${i}`] = kit.make((b) => pePortal(b, kit, i));
  for (let i = 0; i < 4; i++) parts[`pe_pan${i}`] = kit.make((b) => peSaltPan(b, kit, i));
  parts.pe_wall = kit.make((b) => incaWall(b, kit.rng(780), -4.02, 4.02, -0.2, 2.15, 0, { course: 0.66 }));
  parts.pe_wallD = kit.make((b) => { // the same wall with one of the town's trapezoid doorways under a great lintel
    const rnd = kit.rng(781);
    incaWall(b, rnd, -4.02, -1.0, -0.2, 2.15, 0, { course: 0.66 });
    incaWall(b, rnd, 1.0, 4.02, -0.2, 2.15, 0, { course: 0.66 });
    for (const s of [-1, 1]) { // leaning jambs
      b.quad(V(s * 1.0, -0.2, 0.08), V(s * 0.72, -0.2, 0.08), V(s * 0.55, 2.15, 0.02), V(s * 1.0, 2.15, 0.02), 'stone#b4a48c', { double: true });
      b.quad(V(s * 0.72, -0.2, 0.08), V(s * 0.72, -0.2, -0.45), V(s * 0.55, 2.15, -0.45), V(s * 0.55, 2.15, 0.02), 'stone#8e8272', { double: true });
    }
    b.quad(V(-0.72, -0.2, -0.45), V(0.72, -0.2, -0.45), V(0.55, 2.15, -0.45), V(-0.55, 2.15, -0.45), 'door#5a7a72');
    b.box(-1.15, 2.15, -0.5, 1.15, 2.62, 0.14, 'stone#aa9a84', { bottom: true });
  });
  { // a terrace retaining wall of rough fieldstone under flat capstones
    const near = (b) => {
      const rnd = kit.rng(782);
      b.box(-4.02, -3.2, -0.5, 4.02, 0.08, -0.05, 'rubble#6c5e4c');
      dryWall(b, rnd, -4.02, 4.02, -2.75, 0.1, -0.16, 0.05, 0.46, 0.7, PE_DRY);
      dryWall(b, rnd, -4.02, 4.02, 0.1, 0.27, -0.52, 0.13, 0.17, 0.95, ['stone#bcac92', 'rubble#c4b298', 'stone#a89880']);
    };
    parts.pe_terr = kit.makeLod(near, (b) => b.box(-4.02, -3.2, -0.5, 4.02, 0.26, 0.05, 'rubble#a49076'));
  }
  // dry stone field wall
  parts.pe_wallB = kit.makeLod((b) => dryWall(b, kit.rng(784), -4.02, 4.02, -0.14, 0.74, -0.22, 0.2, 0.28, 0.52, PE_DRY, true),
    (b) => b.box(-4.02, -0.14, -0.2, 4.02, 0.72, 0.18, 'rubble#a89478'));
  parts.pe_maize = { ...kit.makeLod((b) => maizeStand(b, kit.rng(788)), (b) => maizeFar(b, kit.rng(788))), castShadow: false }; // too fine to be worth a shadow pass
  parts.pe_maizeF = kit.make((b) => maizeFar(b, kit.rng(789)));
  parts.pe_lamp = kit.make((b) => lamp(b, { h: 3.8, arms: 3, iron: 'metal#1e2a30' }));
  parts.pe_mtA = kit.make((b) => peMototaxi(b, '#c8201a', '#1f4a9a'));
  parts.pe_mtB = kit.make((b) => peMototaxi(b, '#1f7a5a', '#c8301e'));
  grow(parts, kit, 'pe_euca', { species: 'poplar', h: 14, w: 1.5 }); // tall eucalyptus
  grow(parts, kit, 'pe_tree', { species: 'willow', h: 7 });
  grow(parts, kit, 'pe_queun', { species: 'olive', h: 5 });
  grow(parts, kit, 'pe_agave', { species: 'agave', h: 2 });
  grow(parts, kit, 'pe_cactus', { species: 'prickly', h: 1.8 });
  grow(parts, kit, 'pe_retama', { species: 'azalea', h: 1.8, group: 'gold' });
  tuft(parts, kit, 'pe_ichu', 'tussock', 0.62, 0.75, '#e0c47a');
  tuft(parts, kit, 'pe_quinoaR', 'poppy', 1.15, 0.8, '#d84a3a');
  tuft(parts, kit, 'pe_quinoaY', 'yellow', 1.1, 0.8, '#f2b840');
  tuft(parts, kit, 'pe_crop', 'grass_a', 0.45, 0.8, '#cfe088');

  const events = {
    salineras(f) {
      // hundreds of pans stepping up the side of the gully
      for (let row = 0; row < 9; row++) {
        for (let i = 0; i < 34; i++) {
          const s = f.at - 14 + i * 4.9 + (row % 2) * 2.4 + f.rnd() * 0.8, d = -(f.half + 6.5 + row * 4.3 + 2.2 * Math.sin(i * 0.5 + row));
          if (f.rnd() < 0.07) continue;
          const y = f.groundY(s, d - 1.6) + 0.3; // each pool sits level, just proud of the slope above it
          f.put(`pe_pan${(f.rnd() * 4) | 0}`, s, d, { y, rot: f.heading(s) + (f.rnd() - 0.5) * 0.25, scale: 0.96 + f.rnd() * 0.1 });
        }
      }
      f.build((b) => {
        for (const x of [-1.3, 1.3]) b.beam(V(x, 0, 0), V(x, 1.9, 0), 0.1, 'wood#6a4a2e');
        b.sign(signs.sal, 0, 1.7, 0.08, { width: 2.8 });
        for (let k = 0; k < 8; k++) b.lathe(2.3 + (k % 4) * 0.55, 0 + Math.floor(k / 4) * 0.34, -Math.floor(k / 4) * 0.2, [[0.24, 0], [0.3, 0.14], [0.22, 0.3], [0.07, 0.38], [0.1, 0.44]], 'fabric#b89c70', { seg: 9 });
      }, f.at + 4, f.half + 2.6, { face: 'driver' });
    },
    moray(f) {
      // the concentric ring terraces, sunk into the plain
      f.build((b) => {
        const rnd = kit.rng(786), cx = 0;
        const rings = 7, seg = 44;
        const R = (k) => 30 - k * 3.6, Y = (k) => -k * 2.0;
        for (let k = 0; k < rings; k++) {
          for (let i = 0; i < seg; i++) {
            const a = (i / seg) * TAU, c = ((i + 1) / seg) * TAU;
            const P = (r, ang, y) => V(cx + Math.cos(ang) * r * 1.12, y, Math.sin(ang) * r * 0.92);
            const inner = k === rings - 1 ? 0.1 : R(k + 1);
            b.quad(P(R(k), a, Y(k)), P(R(k), c, Y(k)), P(inner, c, Y(k)), P(inner, a, Y(k)), { l: 'leaf', c: k % 2 ? '#8a9a42' : '#a2a04e' }, { double: true });
            if (k < rings - 1) {
              b.quad(P(inner, c, Y(k)), P(inner, a, Y(k)), P(inner, a, Y(k + 1)), P(inner, c, Y(k + 1)), pick(rnd, PE_STONE), { double: true });
              b.beam(P(inner, a, Y(k) + 0.06), P(inner, c, Y(k) + 0.06), 0.35, 'stone#c0ae92');
            }
          }
        }
      }, f.at, -(f.half + 40), { y: f.roadY(f.at) + 0.1 });
      f.build((b) => { for (const x of [-0.9, 0.9]) b.beam(V(x, 0, 0), V(x, 1.7, 0), 0.1, 'wood#6a4a2e'); b.sign(signs.moray, 0, 1.6, 0.08, { width: 2.2 }); }, f.at - 26, -(f.half + 2.6), { face: 'driver' });
    },
    saltcart(f) {
      for (let i = 0; i < 2; i++) f.build((b) => donkey(b, { coat: i ? '#8a7462' : '#5a4a3c' }), f.at + i * 3.2, f.half + 2.6 + i, { rot: f.heading(f.at) + 0.4 - i });
    },
    weaving(f) {
      for (let i = 0; i < 4; i++) f.build((b) => peLoom(b, kit.rng(790 + i)), f.at + i * 5.5, f.half + 4.6 + (i % 2), { face: 'road' });
      f.build((b) => { peTextiles(b, kit.rng(795)); b.sign(signs.textil, 0, 2.75, -0.46, { width: 3.2 }); }, f.at + 24, f.half + 6, { face: 'road' });
    },
    textiles(f) {
      for (let i = 0; i < 6; i++) f.build((b) => peTextiles(b, kit.rng(800 + i)), f.at + i * 4.6, (i % 2 ? -1 : 1) * (f.half + 4), { face: 'road' });
    },
    church(f) {
      // the colonial adobe church standing on an Inca wall with trapezoid niches
      f.build((b) => {
        const rnd = kit.rng(806);
        incaWall(b, rnd, -18, 18, 0, 3.2, 8, { course: 0.7 });
        for (let k = -4; k <= 4; k++) if (k) b.quad(V(k * 3.6 - 0.5, 0.9, 8.1), V(k * 3.6 + 0.5, 0.9, 8.1), V(k * 3.6 + 0.35, 2.4, 8.02), V(k * 3.6 - 0.35, 2.4, 8.02), 'paint#2a241c');
        b.box(-18, -2, -10, 18, 3.2, 7.4, 'soil#a89070');
        b.box(-6, 3.2, -8, 6, 10.4, 3, 'plaster#f0e8d8', { top: false });
        b.gable(0, 10.4, -2.5, 12, 11, 2.8, 'tile#a85a38', { over: 0.7, wall: 'plaster#f0e8d8' });
        b.at(0, 0, 0, 0, () => { arch(b, 0, 5.6, 3.05, 1.3, 0.4, 0.3, 'stone#b09a80', { seg: 10 }); b.quad(V(-1.3, 3.2, 3.02), V(1.3, 3.2, 3.02), V(1.3, 5.6, 3.02), V(-1.3, 5.6, 3.02), 'door#5a3a20'); });
        b.box(7, 3.2, -1, 11, 12.6, 3, 'plaster#f0e8d8');
        for (const x of [8.1, 9.9]) { b.quad(V(x - 0.55, 9.4, 3.02), V(x + 0.55, 9.4, 3.02), V(x + 0.55, 11.2, 3.02), V(x - 0.55, 11.2, 3.02), 'paint#2a2018'); arch(b, x, 11.2, 3.02, 0.55, 0.18, 0.2, 'stone#c8b498', { seg: 8 }); b.cyl(x, 10.2, 2.9, 0.4, 0.25, 0.65, 'metal#4a3a1c', { seg: 8 }); }
        b.hip(9, 12.6, 1, 4, 4, 1.8, 'tile#a85a38', { over: 0.45 });
        toritos(b, 13.3);
        b.beam(V(-13, 3.2, 6), V(-13, 6, 6), 0.3, 'stone#c0ae94'); b.beam(V(-14, 5.2, 6), V(-12, 5.2, 6), 0.26, 'stone#c0ae94');
        for (let k = 0; k < 5; k++) pot(b, rnd, -16 + k * 3, 3.2, 6.4, { r: 0.3, bloom: 'fabric#e8285a' });
      }, f.at, -(f.half + 20), { face: 'road' });
    },
    pachamanca(f) {
      // food cooked in a pit of hot stones, under an awning
      f.build((b) => {
        const rnd = kit.rng(808);
        for (let k = 0; k < 40; k++) { const a = rnd() * TAU, r = Math.sqrt(rnd()) * 1.1; b.dome(Math.cos(a) * r, 0.1 + (1.1 - r) * 0.3, Math.sin(a) * r, 0.17 + rnd() * 0.12, pick(rnd, ['rubble#8a7a66', 'rubble#6a5a4a', 'rubble#9a8a74']), { seg: 6, steps: 2 }); }
        for (let k = 0; k < 14; k++) herbs(b, rnd, (rnd() - 0.5) * 1.2, 0.5, (rnd() - 0.5) * 1.2, 0.2, 8, ['leaf#4d7a2a', 'leaf#6b9636'], 0.24);
        b.at(3.3, 0, 0, 0, () => stall(b, kit.rng(809), { cloth: ['#c8182a', '#f0a81a'], goods: ['#e8c030', '#8a2a3a', '#d8b888'] }));
        for (const x of [-1.6, 1.6]) for (const z of [-1.4, 1.4]) b.beam(V(x, 0, z), V(x, 2.6, z), 0.09, 'wood#7a5636');
        b.hip(0, 2.6, 0, 3.4, 3.0, 0.9, 'thatch', { over: 0.45 });
      }, f.at, f.half + 4.6, { face: 'road' });
    },
    maizedry(f) {
      // blankets of many-coloured maize spread to dry
      for (let i = 0; i < 6; i++) {
        f.build((b) => {
          const rnd = kit.rng(810 + i), col = pick(rnd, ['#e8b020', '#8a2438', '#f0e0b0', '#c8661a', '#e8c850']);
          b.quad(V(-1.6, 0.03, 1.2), V(1.6, 0.03, 1.2), V(1.6, 0.03, -1.2), V(-1.6, 0.03, -1.2), `fabric${pick(rnd, PE_WOOL)}`);
          for (let k = 0; k < 150; k++) {
            const x = (rnd() - 0.5) * 2.9, z = (rnd() - 0.5) * 2.1, a = rnd() * TAU;
            limb(b, V(x, 0.07, z), V(x + Math.cos(a) * 0.17, 0.08, z + Math.sin(a) * 0.17), 0.038, 0.022, `paint${col}`, 5);
          }
        }, f.at + i * 3.8, f.half + 3.2 + (i % 2) * 0.8, {});
      }
    },
    chicheria(f) {
      f.build((b) => {
        peAdobe(b, kit, 2);
        // the red bag on a long pole that says fresh maize beer is ready
        b.beam(V(-3.4, 2.4, 2.7), V(-4.6, 4.4, 5.4), 0.08, 'wood#8a6a44');
        ball(b, -4.65, 4.35, 5.5, 0.3, 'fabric#d8182a', { seg: 9, steps: 6, sy: 1.2 });
        b.sign(signs.chicha, 1.9, 2.55, 2.76, { width: 2.4 });
        b.box(0.8, 0, 3.6, 3.4, 0.45, 4.0, 'wood#7a5636');
        for (let k = 0; k < 4; k++) b.lathe(1.1 + k * 0.6, 0.45, 3.8, [[0.06, 0], [0.09, 0.12], [0.085, 0.22]], 'glass#d8b048', { seg: 8 });
      }, f.at, -(f.half + 6), { face: 'road' });
    },
    ropebridge(f) {
      // a grass rope footbridge across the Urubamba
      const s = f.at, y = f.roadY(s) - 1.5, grassMat = 'thatch#c8aa6a';
      f.build((b) => {
        const L = 46, sag = 3.2, yy = (t) => -sag * 4 * t * (1 - t);
        for (let i = 0; i < 46; i++) {
          const t = i / 46, u = (i + 1) / 46, z0 = -L / 2 + t * L, z1 = -L / 2 + u * L;
          b.quad(V(-0.8, yy(t), z0), V(0.8, yy(t), z0), V(0.8, yy(u), z1), V(-0.8, yy(u), z1), grassMat, { double: true });
          for (const x of [-0.85, 0.85]) {
            b.beam(V(x, yy(t) + 1.1, z0), V(x, yy(u) + 1.1, z1), 0.1, grassMat);
            b.beam(V(x, yy(t), z0), V(x, yy(t) + 1.1, z0), 0.03, grassMat);
            b.beam(V(x, yy(t), z0), V(x, yy(u) + 1.1, z1), 0.02, grassMat);
          }
        }
        for (const z of [-L / 2 - 1, L / 2 + 1]) b.box(-1.6, -8, z - 1.2, 1.6, 0.9, z + 1.2, 'rubble#9a8a72');
      }, s, -(f.half + 30), { y: y + 0.5, rot: Math.PI / 2 });
    },
    donkeys(f) {
      for (let i = 0; i < 3; i++) f.build((b) => donkey(b, { coat: ['#7a6a5c', '#5a4a40', '#8a7c6c'][i] }), f.at + i * 3, f.half + 1.6, { rot: f.heading(f.at) + Math.PI });
    },
    sacks(f) {
      // the potato market: sacks and open cloths of native potatoes
      for (let i = 0; i < 5; i++) {
        f.build((b) => {
          const rnd = kit.rng(820 + i);
          b.quad(V(-1.2, 0.03, 0.9), V(1.2, 0.03, 0.9), V(1.2, 0.03, -0.9), V(-1.2, 0.03, -0.9), `fabric${pick(rnd, PE_WOOL)}`);
          for (let k = 0; k < 3; k++) {
            const x = -0.75 + k * 0.75, c = pick(rnd, ['#8a5a3a', '#6a2a4a', '#c8a068', '#a84a32', '#d8b868']);
            b.lathe(x, 0.03, -0.35, [[0.26, 0], [0.33, 0.3], [0.27, 0.52], [0.31, 0.56]], 'fabric#d8c8a0', { seg: 10 });
            for (let q = 0; q < 18; q++) ball(b, x + (rnd() - 0.5) * 0.4, 0.56 + rnd() * 0.1, -0.35 + (rnd() - 0.5) * 0.4, 0.075, `paint${c}`, { seg: 6, steps: 3 });
            for (let q = 0; q < 16; q++) ball(b, x + (rnd() - 0.5) * 0.5, 0.09 + rnd() * 0.05, 0.4 + (rnd() - 0.5) * 0.45, 0.072, `paint${c}`, { seg: 6, steps: 3 });
          }
        }, f.at + i * 3, f.half + 3.4, { face: 'road' });
      }
    },
    fortress(f) {
      // Ollantaytambo: steep terraces with fine walls climbing the spur to the temple stones
      f.build((b) => {
        const rnd = kit.rng(830);
        for (let k = 0; k < 11; k++) {
          const hw = 34 - k * 1.9, y = k * 3.3, z = -k * 3.7;
          incaWall(b, rnd, -hw, hw, y, y + 3.3, z, { depth: 4, course: 1.05, batter: 0.09 });
          // the returns at either end are fitted stone too: they are what a driver coming up sees first
          for (const e of [-1, 1]) b.at(e * (hw + 0.08), 0, z - 2, e * Math.PI / 2, () => incaWall(b, rnd, -2, 2, y, y + 3.3, 0, { depth: 0.3, course: 1.05, batter: 0 }));
          b.box(-hw, y + 3.12, z - 4, hw, y + 3.3, z - 0.25, 'soil#a89464');
          for (let j = 0; j < 7; j++) herbs(b, rnd, (rnd() - 0.5) * hw * 1.8, y + 3.3, z - 0.7 - rnd(), 0.4, 16, ['leaf#8a9a3a', 'leaf#a8a44a'], 0.16); // low tufts, rooted
        }
        // the great stair
        for (let k = 0; k < 110; k++) b.box(-18, k * 0.33, -k * 0.37 + 1.1, -15, k * 0.33 + 0.33, -k * 0.37 + 1.5, 'stone#b8a890');
        // six upright monoliths of the unfinished temple
        for (let k = 0; k < 6; k++) b.box(-6.6 + k * 2.2, 36.3, -44, -4.6 + k * 2.2, 41.2 - (k % 2) * 0.3, -42.6, 'stone#c89a80');
        incaWall(b, rnd, -16, -8, 36.3, 39.4, -44, { course: 0.8 });
        incaWall(b, rnd, 8, 15, 36.3, 38.6, -42, { course: 0.8 });
      }, f.at + 40, -(f.half + 24), { face: 'road', y: f.roadY(f.at) - 0.4 });
    },
    canal(f) {
      // the Inca water channel beside the street, still running
      const mat = kit.water('#6aa0a8', { opacity: 0.8, ripple: 2.2 });
      f.build((b) => {
        for (let z = -24; z < 24; z += 2) {
          b.box(-0.75, -0.4, z, -0.45, 0.16, z + 1.96, pick(kit.rng(z + 900), PE_STONE));
          b.box(0.45, -0.4, z, 0.75, 0.16, z + 1.96, pick(kit.rng(z + 901), PE_STONE));
        }
      }, f.at + 24, f.half + 1.6, { rot: f.heading(f.at), y: f.roadY(f.at) });
      const geo = f.own(new THREE.PlaneGeometry(0.9, 48).rotateX(-Math.PI / 2));
      const m = new THREE.Mesh(geo, mat);
      m.position.copy(f.pos(f.at + 24, f.half + 1.6, f.roadY(f.at) + 0.04));
      f.group.add(m);
    },
    qolqa(f) {
      // old storehouses high on the mountain face opposite
      for (let row = 0; row < 3; row++) {
        for (let i = 0; i < 5 - row; i++) {
          const s = f.at + i * 9 + row * 5, d = f.half + 58 + row * 13;
          f.build((b) => {
            incaWall(b, kit.rng(840 + i + row * 7), -3.5, 3.5, 0, 3.4, 2, { depth: 3.5, course: 0.8 });
            b.gable(0, 3.4, 0.2, 7, 3.6, 2.0, 'thatch#b89a64', { over: 0.3, wall: 'rubble#a89478' });
            for (const x of [-1.6, 1.6]) b.quad(V(x - 0.4, 1.0, 2.1), V(x + 0.4, 1.0, 2.1), V(x + 0.3, 2.2, 2.05), V(x - 0.3, 2.2, 2.05), 'paint#1f1a14');
          }, s, d, { face: 'road' });
        }
      }
    },
    sanblas(f) {
      f.build((b) => {
        incaWall(b, kit.rng(850), -4, 4, 0, 2.6, 0, { course: 0.55 });
        b.sign(signs.san, 0, 3.0, 0.1, { width: 2.6 });
        for (const x of [-2.6, 2.6]) b.quad(V(x - 0.55, 0.5, 0.12), V(x + 0.55, 0.5, 0.12), V(x + 0.38, 2.0, 0.1), V(x - 0.38, 2.0, 0.1), 'paint#2a241c');
        for (let k = 0; k < 6; k++) pot(b, kit.rng(851 + k), -3.4 + k * 1.36, 2.6, -0.2, { r: 0.18, bloom: 'fabric#e8285a' });
      }, f.at, -(f.half + 3.4), { face: 'road' });
    },
    spring(f) {
      // a neighbourhood fountain of carved stone with its spouts
      f.build((b) => {
        const rnd = kit.rng(860);
        incaWall(b, rnd, -2.6, 2.6, 0, 3, -0.4, { course: 0.5 });
        arch(b, 0, 1.6, -0.3, 1.0, 0.32, 0.25, 'stone#c0ac90', { seg: 10 });
        b.box(-1.6, 0, -0.3, 1.6, 0.55, 1.0, 'stone#a89880');
        b.box(-1.45, 0.55, -0.25, 1.45, 0.58, 0.85, { l: 'glass', c: '#6aa0a8', rough: 0.05, metal: 0.5 });
        for (const x of [-0.7, 0, 0.7]) { b.box(x - 0.09, 1.1, -0.36, x + 0.09, 1.26, -0.05, 'stone#948670'); tube(b, [V(x, 1.13, -0.05), V(x, 0.95, 0.16), V(x, 0.58, 0.24)], 0.02, 0.028, 'glass#e0f4f8', 4); }
      }, f.at, f.half + 3.0, { face: 'road' });
    },
    artisans(f) {
      for (let i = 0; i < 4; i++) f.build((b) => {
        const rnd = kit.rng(870 + i);
        stall(b, rnd, { cloth: [pick(rnd, PE_WOOL), '#f4ecd8'], goods: [pick(rnd, PE_WOOL), pick(rnd, PE_WOOL), pick(rnd, PE_WOOL)] });
        for (let k = 0; k < 7; k++) b.lathe(-1.05 + k * 0.35, 0.95, 0.45, [[0.08, 0], [0.13, 0.12], [0.06, 0.24], [0.09, 0.3]], `paint${pick(rnd, ['#a8522a', '#c8a068', '#5a2a1a'])}`, { seg: 8 });
      }, f.at + i * 3.8, f.half + 3.0, { face: 'road' });
    },
    plaza(f) {
      f.build(peCathedral, f.at + 30, -(f.half + 40), { face: 'road', y: f.roadY(f.at) - 0.2 });
      f.build(peFountain, f.at + 6, -(f.half + 17), { y: f.roadY(f.at) });
      f.build((b) => { // flower beds of the square
        const rnd = kit.rng(880);
        for (let k = 0; k < 10; k++) { const x = -22 + k * 4.9; herbs(b, rnd, x, 0, 0, 1.3, 130, ['fabric#e8382a', 'fabric#f2b818', 'leaf#4d7a2a', 'leaf#6b9636'], 0.24); b.cyl(x, -0.1, 0, 1.7, 1.7, 0.22, 'stone#a89880', { seg: 12, cap: false }); }
      }, f.at + 24, -(f.half + 8), { rot: f.heading(f.at) + Math.PI / 2 });
    },
    compania(f) {
      // the Jesuit church with its richly carved pink front and twin belfries
      f.build((b) => {
        const stone = 'stone#c08a68', trim = 'stone#d8a882';
        b.box(-11, -3, -18, 11, 1.6, 2, 'stone#9a8a74');
        b.facade({ x0: -6, x1: 6, y0: 1.6, z: 0, floors: 3, fh: 5, bays: 3, wall: stone, win: 'archwindow', door: 1, doorFill: 'door#4a2e18', frame: trim, ww: 0.45, wh: 0.6 });
        for (const x of [-4.6, -2.4, 2.4, 4.6]) for (const [y, h] of [[1.6, 4.6], [6.8, 4.6], [12, 4]]) column(b, x, y, 0.45, h, 0.24, trim, 8);
        for (const y of [6.4, 11.4, 16.4]) b.box(-6.4, y, -0.3, 6.4, y + 0.45, 0.7, trim, { bottom: true });
        arch(b, 0, 16.9, 0.1, 3.4, 0.7, 0.8, trim, { seg: 14 }); spandrel(b, 0, 16.9, 0.05, 3.4, 20.6, stone, 14);
        b.box(-6, 1.6, -18, 6, 16.4, -0.1, stone);
        for (const s of [-1, 1]) {
          const x = s * 8.8;
          b.box(x - 2.8, 1.6, -5, x + 2.8, 17, 0.4, stone);
          for (const a of [0, 1, 2, 3]) b.at(x, 17, -2.3, (a * Math.PI) / 2, () => { for (const px of [-2.2, 0, 2.2]) column(b, px, 0, 2.3, 3.8, 0.24, trim, 7); for (const px of [-1.1, 1.1]) arch(b, px, 2.9, 2.2, 0.75, 0.28, 0.4, stone, { seg: 8 }); b.box(-2.7, 3.8, 1.9, 2.7, 4.5, 2.8, trim, { bottom: true }); });
          b.dome(x, 21.5, -2.3, 2.4, stone, { h: 2.6, seg: 14 });
          b.cyl(x, 23.9, -2.3, 0.5, 0.4, 1.2, trim, { seg: 8 });
          b.beam(V(x, 25, -2.3), V(x, 26.6, -2.3), 0.12, 'metal#2a2a2a'); b.beam(V(x - 0.45, 26, -2.3), V(x + 0.45, 26, -2.3), 0.12, 'metal#2a2a2a');
        }
        b.cyl(0, 16.4, -13, 4.2, 4.2, 3, stone, { seg: 8 });
        b.dome(0, 19.4, -13, 4.3, 'tile#a85a38', { h: 3.6, seg: 18 });
      }, f.at, f.half + 24, { face: 'road', y: f.roadY(f.at) - 0.1 });
    },
    flags(f) {
      // the rainbow banner of Cusco over the lane
      const bands = ['#d8201e', '#f08a1a', '#f8d81a', '#3aa040', '#30b0c8', '#2a50b0', '#7a2a8a'];
      for (let i = 0; i < 5; i++) {
        const s = f.at + i * 8, side = i % 2 ? -1 : 1;
        f.build((b) => {
          b.beam(V(0, 4.5, 0), V(0, 5.2, 1.6), 0.06, 'wood#6a4a2e');
          for (let k = 0; k < 7; k++) {
            const y = 5.15 - k * 0.17;
            b.quad(V(0.02, y - 0.17 - 0.3, 1.55), V(0.02, y - 0.17, 0.1), V(0.02, y, 0.1), V(0.02, y - 0.3, 1.55), `fabric${bands[k]}`, { double: true });
          }
        }, s, side * (f.half + 2.6), { face: 'road' });
      }
    },
  };

  return {
    parts,
    events,
    populate(f) {
      const h = f.half;
      for (let s = f.s0 + 4; s < f.s0 + f.length; s += 8) {
        const seg = f.segmentAt(s), id = seg.id, y = f.roadY(s), rot = f.heading(s);
        if (id === 'valle' || id === 'ollanta') {
          // terrace walls up the right-hand mountain (and the left beyond the river at Ollantaytambo)
          for (let k = 1; k <= TERR.steps; k++) {
            const d = TERR.from + k * TERR.tread - 0.4;
            if (f.free(s, d, 1)) f.put('pe_terr', s, d, { y: y - 0.5 + TERR.step * k, rot: rot - Math.PI / 2 });
          }
          if (id === 'valle' && f.free(s, -(h + 3), 1)) f.put('pe_wallB', s, -(h + 3), { y: f.groundY(s, -(h + 3)), rot: rot + Math.PI / 2 });
          // Ollantaytambo is walled on both flanks: without stone the shaded risers read as black bands
          if (id === 'ollanta') for (let k = 1; k <= TERR.steps; k++) {
            const d = -(TERR.from + k * TERR.tread - 0.4);
            if (f.free(s, d, 1)) f.put('pe_terr', s, d, { y: y - 0.5 + TERR.step * k, rot: rot + Math.PI / 2 });
          }
        }
        if (id === 'ollanta') {
          for (const side of [-1, 1]) if (f.free(s, side * (h + 2.4), 1)) f.put(hash(s * 0.37 + side) > 0.66 ? 'pe_wallD' : 'pe_wall', s, side * (h + 2.4), { y: y + 0.02, face: 'road' });
          if (s % 16 < 8) for (const side of [-1, 1]) if (f.free(s, side * (h + 7), 4)) f.put(`pe_ado${Math.floor(hash(s * 0.3 + side) * 4)}`, s, side * (h + 7), { face: 'road', y: y + 0.4 });
        } else if (id === 'chinchero') {
          for (const side of [-1, 1]) {
            if (s % 16 < 8 && f.free(s, side * (h + 9), 4)) f.put(`pe_ado${Math.floor(hash(s * 0.23 + side * 7) * 4)}`, s + (hash(s) - 0.5) * 5, side * (h + 8.5 + hash(s * side) * 4), { face: 'road' });
            if (hash(s * 1.3 + side) > 0.6 && f.free(s, side * (h + 24), 4)) f.put(`pe_ado${Math.floor(hash(s * 0.91) * 4)}`, s, side * (h + 22 + hash(s * 3) * 30), { face: 'road' });
            if (f.free(s, side * (h + 3.6), 1) && hash(s * 2.7 + side) > 0.3) f.put('pe_wallB', s, side * (h + 3.6), { y: f.groundY(s, side * (h + 3.6)), rot: rot + Math.PI / 2 });
          }
        } else if (id === 'cusco') {
          for (const side of [-1, 1]) {
            if (f.free(s, side * (h + 5.8), 3.8)) f.put(`pe_cus${Math.floor(hash(s * 0.31 + side * 4) * 6)}`, s, side * (h + 5.6), { face: 'road', y: y + 0.02, scale: [8 / 7.8, 0.94 + 0.16 * hash(s + side), 1] });
            if (f.free(s, side * (h + 20), 4) && hash(s * 1.9 + side) > 0.35) f.put(`pe_ado${Math.floor(hash(s * 0.91) * 4)}`, s, side * (h + 17 + hash(s) * 6), { face: 'road', y: f.groundY(s, side * (h + 20)), scale: 1.2 });
          }
        } else if (id === 'armas') {
          if (s % 16 < 8) f.put('pe_lamp', s, -(h + 1.4));
          if (s % 24 < 8) f.put('pe_lamp', s + 8, h + 1.4);
          if (f.free(s, h + 11, 4)) f.put(`pe_port${Math.floor(hash(s * 0.37) * 2)}`, s, h + 11, { face: 'road', y: y + 0.02, scale: [8 / 9.6, 1, 1] });
          if (f.free(s, -(h + 44), 4)) f.put(`pe_port${Math.floor(hash(s * 0.67) * 2)}`, s, -(h + 46), { face: 'road', y: y + 0.02, scale: [8 / 9.6, 1, 1] });
        }
      }
    },
    backdrop(b) {
      b.range({ r0: 930, r1: 2000, na: 420, nr: 46, height: (x, z, th, t) => b.crest(t, x, z) * b.sunGap(th, 0.3) * (110 + 230 * Math.max(0, b.ridged(x / 520, z / 520) - 0.2)) },
        { rock: '#85684c', rock2: '#a88a64', veg: '#62622e', vegLine: 210, vegAmt: 0.75, snowLine: 330, snowAmt: 0.6, strata: 0.35, streak: 0.4, haze: 0.34, bump: 1 }, -24);
      // the great snow peaks of the Vilcabamba range
      b.range({ r0: 2100, r1: 3200, na: 360, nr: 36, height: (x, z, th, t) => b.crest(t, x, z) * b.sunGap(th, 0.25) * (240 + 520 * Math.pow(Math.max(0, b.ridged(x / 760 + 3, z / 760) - 0.3), 1.2)) },
        { rock: '#5c5a62', rock2: '#77747a', snowLine: 380, snowAmt: 1, streak: 1, haze: 0.48, bump: 1 }, -30);
    },
  };
}

const PE_HIGH = { land: ['meadow', [1.2, 1.0, 0.58]], verge: ['soil', [1.12, 0.84, 0.64]], rock: { above: 26, tint: [1.02, 0.82, 0.64] } };
// each terrace tread is its own small field: green barley, straw-gold stubble or turned earth
const peFields = (s, d) => {
  const k = Math.floor((Math.abs(d) - TERR.from) / TERR.tread);
  if (k < 0 || k >= TERR.steps + 2) return null;
  const h = hash(k * 7.31 + Math.floor((s + k * 37) / 54) * 3.7 + (d < 0 ? 19 : 0));
  return h < 0.36 ? ['meadow', [0.92, 1.14, 0.62]] : h < 0.72 ? ['meadow', [1.6, 1.24, 0.62]] : null;
};
const PE_FARM = { land: ['soil', [1.15, 0.86, 0.66]], verge: ['soil', [1.1, 0.86, 0.66]], rock: { above: 40, tint: [1.0, 0.82, 0.64] }, at: peFields };
const PE_STREET = { land: ['paving', [0.78, 0.68, 0.56]], verge: ['paving', [0.72, 0.64, 0.54]], pave: ['paving', [0.86, 0.76, 0.64]], relief: 0 };
const peTown = flat({ drop: 0.05, rough: 0 });
const peSalt = (s, a, ry, level, side) => {
  const maras = -1.8 * smooth(7, 13, a) + 11 * smooth(13, 52, a); // the salt terraces stand up beside the road
  const moray = -13.5 * clamp01((31 - Math.hypot((s - 760) / 1.12, (a - 43) / 0.92)) / 24); // a bowl for the ring terraces
  return ry - 0.3 + lerp(maras, moray, smooth(360, 520, s)) + 46 * smooth(70, 190, a) * (0.6 + noise(s / 120, a / 80));
};
const peRise = (s, a, ry, level, side) => ry - 0.3 + 40 * smooth(24, 130, a) * (0.5 + noise(s / 150 + side * 9, 1.7)) + 2.4 * fbm(s / 40, a / 40) * smooth(14, 30, a);
const pePlain = hills({ amp: 7, from: 26, reach: 90, scale: 120, rise: 4 });
const peRiver = (s, a, ry, level, side) => {
  if (a < 16) return ry - 0.3 - 3.4 * smooth(9, 15, a);
  if (a < 44) return ry - 3.7 - 2.2 * smooth(16, 22, a) * (1 - smooth(38, 44, a));
  return ry - 3.2 + 70 * smooth(66, 210, a) * (0.55 + 0.8 * noise(s / 130 + 4, a / 90));
};
const peCity = (s, a, ry, level, side) => ry - 0.1 + 26 * smooth(30, 120, a) * (0.5 + noise(s / 140 + side * 7, 3.1));

const PLACE_CUSCO = {
  id: 'pe-cusco',
  country: 'Peru', name: 'Thung lũng Thiêng · Cusco', flag: '🇵🇪', continent: 'south-america', leftHand: false,
  blurb: 'Ruộng muối Maras, bậc thang tròn Moray, làng dệt, tường đá Inca và quảng trường Cusco giữa dãy Andes',
  kind: ['mountain', 'valley', 'town'],
  season: 'winter',
  road: { lanes: 2, laneWidth: 3.1, shoulder: 0.4, surface: 'asphalt', tint: '#c8c0b4', bend: 0.75, height: (s) => 16 - 8 * smooth(1700, 2400, s) + 2.2 * Math.sin(s / 210) + 9 * smooth(3900, 4500, s), markings: { centre: 'dashed-yellow', edge: 'white' } },
  water: { level: 4, color: '#6a6a4a', mix: 0.6, waves: 0.35 },
  times: { day: 4, sunset: 4, dawn: 3, night: 1 },
  weather: { clear: 8, overcast: 2, rain: 0.6, snow: 0, fog: 0.5 },
  air: { tint: '#c0cce0', mix: 0.08, near: 350, far: 2600 },
  life: [],
  traffic: {
    density: 0.25,
    mix: { van: 2, pickup: 1.4, hatch: 1, sedan: 0.6, boxtruck: 0.5, bus: 0.5, moto: 1 },
    local: [
      { id: 'mototaxi-do', part: 'pe_mtA', kmh: 30, share: 1.2, reason: 'Mototaxi ba bánh là phương tiện quen thuộc ở thung lũng Urubamba' },
      { id: 'mototaxi-xanh', part: 'pe_mtB', kmh: 26, share: 1, reason: 'Mototaxi mui bạt' },
    ],
  },
  people: {
    density: 0.45,
    dress: ['váy pollera nhiều lớp', 'áo lliclla dệt khoác vai', 'mũ montera', 'mũ phớt cao', 'poncho đỏ', 'mũ len chullo', 'áo len alpaca'],
    activities: ['dệt khung đeo lưng', 'cõng trẻ trong khăn dệt', 'dắt llama', 'cào muối', 'phơi ngô', 'bán khoai tây', 'đi chợ'],
  },
  signs: { style: 'vienna', name: 'CUSCO', alt: 'Valle Sagrado', board: { bg: '#1f5a3a' } },
  authentic: {
    salineras: 'Salineras de Maras: hàng nghìn ô ruộng muối bậc thang dùng từ thời Inca',
    saltcart: 'Lừa chở bao muối từ Maras',
    moray: 'Moray: các bậc thang hình tròn đồng tâm người Inca dùng thử giống cây',
    animals: 'Llama và alpaca chăn thả trên cao nguyên',
    weaving: 'Phụ nữ Chinchero dệt khung đeo lưng, nhuộm len bằng cây cỏ',
    textiles: 'Sạp vải dệt Andes nhiều màu',
    church: 'Nhà thờ thuộc địa Chinchero dựng trên nền tường Inca có hốc hình thang',
    pachamanca: 'Pachamanca: nấu thức ăn trong hố đá nóng',
    maizedry: 'Ngô Urubamba nhiều màu phơi trên tấm dệt',
    chicheria: 'Cờ túi đỏ trên sào báo quán chicha (bia ngô) mới ủ',
    ropebridge: 'Cầu dây cỏ kiểu Q’eswachaka, dệt lại hằng năm',
    donkeys: 'Đàn lừa thồ đi ven đường',
    train: 'Tàu hỏa chạy dọc sông Urubamba',
    sacks: 'Chợ khoai tây bản địa nhiều giống',
    fortress: 'Pháo đài Ollantaytambo: bậc thang đá và các khối đá nguyên khối trên đỉnh',
    canal: 'Kênh đá thời Inca vẫn chảy trong thị trấn Ollantaytambo',
    qolqa: 'Kho lương qolqa trên sườn núi đối diện Ollantaytambo',
    sanblas: 'Khu phố San Blas của Cusco: tường Inca và tường vôi trắng',
    spring: 'Vòi nước đá khu phố',
    artisans: 'Sạp gốm và đồ thủ công của nghệ nhân San Blas',
    plaza: 'Plaza de Armas: nhà thờ chính tòa và đài phun nước tượng Inca vàng',
    compania: 'Nhà thờ La Compañía de Jesús bên quảng trường',
    flags: 'Lá cờ cầu vồng của thành phố Cusco',
    birds: 'Thần ưng condor lượn trên thung lũng',
  },
  route: {
    length: 5400, limit: 35,
    zones: [{ from: 0, limit: 45 }, { from: 1100, limit: 30 }, { from: 2100, limit: 50 }, { from: 3250, limit: 25 }],
    blend: 90,
    segments: [
      {
        at: 0, id: 'maras', name: 'Ruộng muối Maras · Moray', terrain: sides(peSalt, peRise), ground: PE_HIGH,
        plants: [
          { kind: 'pe_ichu', per100: 150, d: [5, 40], side: 'right' },
          { kind: 'pe_ichu', per100: 36, d: [5, 9], side: 'left' },
          { kind: 'pe_retama', per100: 5, d: [8, 24], side: 'right' },
          { kind: 'pe_agave', per100: 3, d: [8, 22], side: 'right' },
          { kind: 'pe_queun', per100: 4, d: [16, 90], side: 'right', scale: [0.6, 1.2] },
          { kind: 'rock', per100: 7, d: [8, 60], side: 'right', h: [0.5, 2.2], tint: '#b89c7c' },
        ],
      },
      {
        at: 1050, id: 'chinchero', name: 'Làng dệt Chinchero', terrain: sides(pePlain), ground: PE_HIGH,
        plants: [
          { kind: 'pe_crop', per100: 90, d: [8, 32], side: 'left' },
          { kind: 'pe_quinoaR', per100: 40, d: [30, 48], side: 'left' },
          { kind: 'pe_quinoaY', per100: 30, d: [32, 52], side: 'right' },
          { kind: 'pe_ichu', per100: 40, d: [5, 60] },
          { kind: 'pe_euca', per100: 3, d: [20, 80], scale: [0.6, 1.1] },
          { kind: 'pe_retama', per100: 3, d: [7, 20] },
        ],
      },
      {
        at: 2100, id: 'valle', name: 'Thung lũng Urubamba', terrain: sides(peRiver, terraced), ground: PE_FARM,
        plants: [
          { kind: 'pe_maize', per100: 108, d: [6.6, 11.4], side: 'left', scale: [0.85, 1.1] },
          { kind: 'pe_maizeF', per100: 80, d: [45, 62], side: 'left' },
          { kind: 'pe_crop', per100: 260, d: [14, 75], side: 'right' },
          { kind: 'pe_ichu', per100: 70, d: [13.5, 48], side: 'right' },
          { kind: 'pe_quinoaR', per100: 36, d: [30, 38], side: 'right' },
          { kind: 'pe_tree', per100: 5, d: [13, 16], side: 'left', scale: [0.8, 1.1] },
          { kind: 'pe_euca', per100: 3, d: [47, 66], side: 'left' },
          { kind: 'pe_cactus', per100: 3, d: [5.5, 10], side: 'right' },
          { kind: 'pe_retama', per100: 4, d: [5.5, 10] },
        ],
      },
      {
        at: 3150, id: 'ollanta', name: 'Ollantaytambo', terrain: sides(terraced), ground: PE_FARM, verge: 2.4,
        plants: [
          { kind: 'pe_queun', per100: 2, d: [30, 80], scale: [0.6, 1] },
          { kind: 'pe_tree', per100: 1.6, d: [6, 9], side: 'left', scale: [0.6, 0.8] },
          { kind: 'pe_crop', per100: 60, d: [15, 75] },
        ],
      },
      {
        at: 4150, id: 'cusco', name: 'Phố San Blas', terrain: sides(peCity), ground: PE_STREET, pavement: 1.6, verge: 0.2, kerb: '#a89880',
        plants: [{ kind: 'pe_euca', per100: 1, d: [40, 90], scale: [0.6, 1] }],
      },
      {
        at: 4850, id: 'armas', name: 'Plaza de Armas', terrain: sides(peCity), ground: PE_STREET, pavement: 4, verge: 0.3, kerb: '#a89880',
        plants: [{ kind: 'pe_queun', every: 15, d: [6.8, 7], side: 'left', onPavement: true, scale: [0.7, 0.85], clear: 0.4 }],
      },
    ],
    events: [
      { at: 130, span: 150, kind: 'salineras', name: 'Ruộng muối Maras', clear: [-48, -6], lead: 800 },
      { at: 340, span: 8, kind: 'saltcart', name: 'Lừa chở muối' },
      { at: 520, span: 60, kind: 'animals', name: 'Đàn llama', params: { species: 'llama', d: 14, count: 9 } },
      { at: 760, span: 30, kind: 'moray', name: 'Bậc thang tròn Moray', clear: [-80, -8], lead: 800 },
      { at: 940, kind: 'birds', name: 'Thần ưng Andes', params: { species: 'condor', d: -50, count: 2, height: 40 } },
      { at: 1140, span: 30, kind: 'weaving', name: 'Nghề dệt Chinchero', clear: [5, 12] },
      { at: 1340, span: 40, kind: 'animals', name: 'Alpaca gặm cỏ', params: { species: 'alpaca', d: -13, count: 8 } },
      { at: 1520, span: 30, kind: 'textiles', name: 'Chợ vải', clear: [[5, 10], [-10, -5]] },
      { at: 1730, span: 30, kind: 'church', name: 'Nhà thờ Chinchero', clear: [-40, -5], lead: 800 },
      { at: 1950, span: 10, kind: 'pachamanca', name: 'Bếp đất pachamanca', clear: [5, 12] },
      { at: 2150, span: 26, kind: 'maizedry', name: 'Phơi ngô nhiều màu', clear: [5, 9] },
      { at: 2340, span: 8, kind: 'chicheria', name: 'Quán chicha', clear: [-12, -5] },
      { at: 2520, span: 10, kind: 'ropebridge', name: 'Cầu dây cỏ', clear: [-55, -9] },
      { at: 2700, span: 300, kind: 'train', name: 'Tàu dọc sông Urubamba', params: { style: 'regional', d: -50, cars: 4 } },
      { at: 2950, span: 10, kind: 'donkeys', name: 'Đàn lừa thồ' },
      { at: 3120, span: 16, kind: 'sacks', name: 'Chợ khoai tây', clear: [4.5, 8] },
      { at: 3330, span: 80, kind: 'fortress', name: 'Pháo đài Ollantaytambo', clear: [-80, -6], lead: 1000 },
      { at: 3580, span: 48, kind: 'canal', name: 'Kênh đá Inca', clear: [4, 7] },
      { at: 3800, span: 40, kind: 'qolqa', name: 'Kho qolqa trên núi', clear: [55, 100], lead: 900 },
      { at: 4040, span: 16, kind: 'textiles', name: 'Sạp dệt trong thị trấn', clear: [[4, 8], [-8, -4]] },
      { at: 4260, span: 12, kind: 'sanblas', name: 'Khu San Blas', clear: [-10, -4] },
      { at: 4440, span: 8, kind: 'spring', name: 'Vòi nước đá', clear: [4, 9] },
      { at: 4600, span: 30, kind: 'flags', name: 'Cờ cầu vồng Cusco' },
      { at: 4740, span: 16, kind: 'artisans', name: 'Nghệ nhân San Blas', clear: [4, 9] },
      { at: 4920, span: 60, kind: 'plaza', name: 'Plaza de Armas', clear: [-58, -5], lead: 1000 },
      { at: 5140, span: 30, kind: 'compania', name: 'Nhà thờ La Compañía', clear: [[6, 48]], lead: 900 },
      { at: 5300, span: 30, kind: 'artisans', name: 'Chợ thủ công', clear: [4, 9] },
    ],
  },
  init: peruInit,
};

/* =====================================================================================
   BANFF AND THE ICEFIELDS PARKWAY, CANADIAN ROCKIES, in late summer. The Bow River and its long
   freight trains, the mountain town with its stone and timber fronts, a turquoise moraine lake with
   red canoes, and the road up among the glaciers.
   ===================================================================================== */

// Banff Avenue front: river stone below, timber and steep gables above
function caShop(b, kit, i, sign) {
  const rnd = kit.rng(900 + i), w = 9.4, d = 8, zf = d / 2;
  const sid = ['wood#8a5a34', 'wood#6a4a32', 'plaster#d8c8a8', 'wood#9a6a40', 'plaster#7a8a78'][i];
  const trim = i % 2 ? 'wood#4a3222' : 'paint#f0e8d4';
  b.box(-w / 2, -3, -d / 2, w / 2, 0.15, zf, 'stone#8a8278');
  for (const x of [-w / 2 + 0.45, -w / 6, w / 6, w / 2 - 0.45]) { // tapered fieldstone piers on a wider footing
    const stone = pick(rnd, ['rubble#8a8076', 'rubble#7a726a', 'rubble#968a7c']);
    b.box(x - 0.36, 0.15, zf - 0.3, x + 0.36, 1.15, zf + 0.18, stone);
    b.box(x - 0.42, 1.15, zf - 0.3, x + 0.42, 1.26, zf + 0.24, 'stone#b8b0a2');
    b.box(x - 0.22, 1.26, zf - 0.3, x + 0.22, 3.45, zf + 0.04, stone);
  }
  b.facade({ x0: -w / 2 + 0.2, x1: w / 2 - 0.2, y0: 0.15, z: zf - 0.25, floors: 1, fh: 3.3, bays: 3, wall: sid, win: 'shop', door: 1, doorFill: 'door#5a3a20', frame: trim, ww: 0.72, wh: 0.72, shop: true });
  b.box(-w / 2, 3.45, -d / 2, w / 2, 3.75, zf + 0.35, 'wood#5a3c26', { bottom: true });
  const H = i % 2 ? 6.8 : 5.9;
  b.box(-w / 2, 3.75, -d / 2, w / 2, H, zf - 0.3, sid, { top: false });
  b.facade({ x0: -w / 2, x1: w / 2, y0: 3.75, z: zf - 0.28, floors: 1, fh: H - 3.75, bays: 4, wall: sid, win: 'window', frame: trim, ww: 0.5, wh: 0.6, cornice: false });
  if (i % 3 === 0) { // one broad gable to the street
    b.at(0, 0, 0, Math.PI / 2, () => b.gable(0.1, H, 0, d - 0.3, w, 3.2, 'tile#4a5a50', { over: 0.6, wall: sid }));
    b.quad(V(-0.6, H + 0.6, zf - 0.02), V(0.6, H + 0.6, zf - 0.02), V(0.6, H + 1.7, zf - 0.02), V(-0.6, H + 1.7, zf - 0.02), 'window');
  } else {
    b.gable(0, H, -0.2, w, d - 0.4, 2.2, i % 2 ? 'tile#5a4438' : 'tile#3f5a52', { over: 0.55, wall: sid });
    for (const x of [-2.4, 2.4]) { // dormers
      b.box(x - 0.8, H + 0.3, zf - 2.2, x + 0.8, H + 1.6, zf - 0.6, sid);
      b.quad(V(x - 0.5, H + 0.6, zf - 0.58), V(x + 0.5, H + 0.6, zf - 0.58), V(x + 0.5, H + 1.4, zf - 0.58), V(x - 0.5, H + 1.4, zf - 0.58), 'window');
      b.gable(x, H + 1.6, zf - 1.4, 1.6, 1.8, 0.6, 'tile#3f5a52', { over: 0.2, wall: sid });
    }
  }
  if (sign) b.sign(sign, 0, 3.6, zf + 0.37, { width: 4.2, back: false });
  for (const x of [-3.2, 3.2]) { // flower barrels and hanging baskets
    b.cyl(x, 0, zf + 0.6, 0.34, 0.4, 0.6, 'wood#7a5232', { seg: 10 });
    herbs(b, rnd, x, 0.6, zf + 0.6, 0.42, 46, ['fabric#e8382a', 'fabric#d8247c', 'fabric#f4f0e8', 'leaf#4d7a2a', 'leaf#6b9636'], 0.18);
    b.beam(V(x * 0.55, 3.45, zf + 0.25), V(x * 0.55, 3.0, zf + 0.25), 0.02, 'metal#2a2a2a');
    herbs(b, rnd, x * 0.55, 2.78, zf + 0.25, 0.3, 36, ['fabric#d8247c', 'fabric#7a3ab0', 'leaf#4d7a2a'], 0.14);
  }
}
// the great mountain hotel: stone walls, steep copper roofs, turrets and dormers
function caHotel(b) {
  const stone = 'stone#b8a68a', dark = 'stone#98866c', copper = 'tile#5f9a86', trim = 'plaster#e8dcc4';
  const win = (x, y, z, w = 0.9, h = 1.5) => b.quad(V(x - w / 2, y, z), V(x + w / 2, y, z), V(x + w / 2, y + h, z), V(x - w / 2, y + h, z), 'window');
  const wing = (x0, x1, H, z0, z1) => {
    b.box(x0, -8, z0, x1, H, z1, stone, { top: false });
    for (let y = 2; y < H - 2; y += 3.3) for (let x = x0 + 1.4; x < x1 - 0.8; x += 2.3) win(x, y, z1 + 0.03);
    for (let y = 8.3; y < H; y += 6.6) b.box(x0 - 0.2, y, z0 - 0.2, x1 + 0.2, y + 0.3, z1 + 0.2, trim, { bottom: true });
    b.gable((x0 + x1) / 2, H, (z0 + z1) / 2, x1 - x0, z1 - z0, (z1 - z0) * 0.55, copper, { over: 0.5, wall: stone });
    for (let x = x0 + 2.6; x < x1 - 2; x += 4.6) {
      b.box(x - 0.9, H, z1 - 1.6, x + 0.9, H + 2.4, z1 + 0.1, stone);
      win(x, H + 0.5, z1 + 0.13, 0.9, 1.4);
      b.tri(V(x - 1.1, H + 2.4, z1 + 0.15), V(x + 1.1, H + 2.4, z1 + 0.15), V(x, H + 4.2, z1 + 0.15), copper);
      for (const s of [-1, 1]) b.quad(V(x, H + 4.2, z1 + 0.15), V(x + s * 1.1, H + 2.4, z1 + 0.15), V(x + s * 1.1, H + 2.4, z1 - 3), V(x, H + 4.2, z1 - 3), copper, { double: true });
    }
  };
  wing(-34, -9, 20, -8, 6);
  wing(9, 34, 18, -8, 6);
  wing(-46, -34, 15, -4, 14);
  wing(34, 46, 13.5, -4, 14);
  // central tower
  b.box(-9, -8, -10, 9, 31, 8, stone, { top: false });
  for (let y = 2; y < 29; y += 3.3) for (let x = -7; x <= 7.1; x += 2.33) win(x, y, 8.03);
  for (const y of [8.3, 22, 30.4]) b.box(-9.3, y, -10.3, 9.3, y + 0.45, 8.3, trim, { bottom: true });
  b.hip(0, 31, -1, 18, 18, 14, copper, { over: 0.6 });
  for (const [x, z] of [[-9, 8], [9, 8], [-9, -10], [9, -10]]) {
    b.cyl(x, 20, z, 1.8, 1.8, 14.5, dark, { seg: 10 });
    for (const y of [23, 26.5, 30]) win(x, y, z + 1.82, 0.7, 1.4);
    b.lathe(x, 34.5, z, [[2.25, 0], [1.3, 2.6], [0.5, 5], [0.05, 7]], copper, { seg: 12 });
  }
  b.box(-11, -8, 8, 11, 3.5, 11, dark);
  b.box(-48, -24, -12, 48, -8, 16, 'rubble#8a7e6e'); // the rock shelf it stands on
  for (let x = -8; x <= 8; x += 4) { arch(b, x, 0.6, 11.05, 1.3, 0.4, 0.2, trim, { seg: 10 }); b.quad(V(x - 1.3, -1.5, 11.02), V(x + 1.3, -1.5, 11.02), V(x + 1.3, 0.6, 11.02), V(x - 1.3, 0.6, 11.02), 'window'); }
}
// a timber lakeside lodge with a long veranda
function caLodge(b, kit, i) {
  const rnd = kit.rng(930 + i), w = 13, d = 7, zf = d / 2;
  b.box(-w / 2 - 0.2, -3, -d / 2 - 0.2, w / 2 + 0.2, 0.9, zf + 2.2, 'rubble#8a8074');
  b.box(-w / 2, 0.9, -d / 2, w / 2, 6.4, zf, 'wood#8a5830', { top: false });
  for (let y = 1.1; y < 6.2; y += 0.42) b.box(-w / 2 - 0.02, y, zf - 0.02, w / 2 + 0.02, y + 0.3, zf + 0.07, pick(rnd, ['wood#8a5830', 'wood#7a4c28', 'wood#96643a']));
  for (const y of [1.6, 4.2]) for (let x = -5; x <= 5.1; x += 2.5) {
    b.box(x - 0.68, y - 0.1, zf, x + 0.68, y + 1.5, zf + 0.12, 'paint#2f6a4a');
    b.quad(V(x - 0.55, y, zf + 0.13), V(x + 0.55, y, zf + 0.13), V(x + 0.55, y + 1.36, zf + 0.13), V(x - 0.55, y + 1.36, zf + 0.13), 'window');
    b.box(x - 0.03, y, zf + 0.12, x + 0.03, y + 1.36, zf + 0.15, 'paint#f0e8d4');
  }
  for (let x = -w / 2 + 0.2; x <= w / 2; x += (w - 0.4) / 5) limb(b, V(x, 0.9, zf + 2), V(x, 3.6, zf + 2), 0.13, 0.11, 'bark#8a6a4a', 8);
  b.quad(V(-w / 2 - 0.4, 3.5, zf + 2.5), V(w / 2 + 0.4, 3.5, zf + 2.5), V(w / 2 + 0.4, 4.05, zf), V(-w / 2 - 0.4, 4.05, zf), 'tile#8a3a2a', { double: true });
  b.railing(V(-w / 2, 0.9, zf + 2.1), V(w / 2, 0.9, zf + 2.1), 0.9, 'wood#7a5636', { gap: 0.4, post: 0.08 });
  b.gable(0, 6.4, 0, w, d, 2.6, i % 2 ? 'tile#8a3a2a' : 'tile#3f5a52', { over: 0.8, wall: 'wood#8a5830' });
  b.box(w / 2 - 2.2, 6.4, -1, w / 2 - 1, 10.4, 0.2, 'rubble#9a8a78');
}
function caCanoe(b, c) {
  b.hull(0, 0, 0, 4.8, 0.95, 0.42, `paint${c}`, { sheer: 0.3, rim: 'wood#c8a060', deck: 'wood#a87a44' });
  for (const x of [-0.9, 0.7]) b.box(x - 0.1, 0.33, -0.4, x + 0.1, 0.38, 0.4, 'wood#c8a060');
  b.beam(V(-0.7, 0.42, -0.1), V(0.9, 0.44, 0.22), 0.035, 'wood#d8b878');
  b.box(0.9, 0.41, 0.17, 1.35, 0.45, 0.31, 'wood#d8b878');
}
function caDock(b) {
  for (let z = 0; z < 12; z += 0.34) b.box(-1.4, 0.32, -z - 0.3, 1.4, 0.4, -z, 'wood#a8865c', { bottom: true });
  for (let z = 0; z <= 12; z += 3) for (const x of [-1.3, 1.3]) b.cyl(x, -3, -z, 0.12, 0.12, 3.8, 'bark#6a5240', { seg: 7 });
}
// the classic lakeside chair, painted red, in pairs
function caChair(b) {
  const red = 'paint#c02a20';
  for (const x of [-0.55, 0.55]) {
    b.at(x, 0, 0, 0, () => {
      for (let k = 0; k < 4; k++) b.box(-0.26 + k * 0.135, 0.33, -0.1, -0.15 + k * 0.135, 0.37, 0.45, red, { bottom: true });
      for (let k = 0; k < 5; k++) { const x0 = -0.3 + k * 0.125; b.beam(V(x0 + 0.05, 0.34, -0.12), V(x0 + 0.05 + (k - 2) * 0.02, 1.1 - Math.abs(k - 2) * 0.06, -0.48), 0.09, red); }
      for (const s of [-1, 1]) { b.box(s * 0.36 - 0.07, 0.58, -0.3, s * 0.36 + 0.07, 0.62, 0.5, red, { bottom: true }); b.beam(V(s * 0.34, 0, 0.4), V(s * 0.34, 0.58, 0.4), 0.08, red); b.beam(V(s * 0.3, 0.4, 0.2), V(s * 0.3, 0, -0.55), 0.08, red); }
    });
  }
}
// a split-rail fence panel, 8 m
function caFence(b) {
  for (const x of [-3, -1, 1, 3]) limb(b, V(x, -0.3, 0), V(x, 1.05, 0), 0.11, 0.1, 'bark#7a6048', 7);
  for (const y of [0.5, 0.9]) limb(b, V(-4.05, y, 0.02), V(4.05, y + 0.02, -0.02), 0.075, 0.07, 'bark#8a6e52', 6);
}
// river boulders
function caRocks(b, kit, i) {
  const rnd = kit.rng(940 + i);
  for (let k = 0; k < 6; k++) b.dome((rnd() - 0.5) * 4, -0.2, (rnd() - 0.5) * 2.4, 0.3 + rnd() * 0.8, pick(rnd, ['stone#9a9a98', 'stone#b4b0a8', 'stone#807e7c']), { h: 0.3 + rnd() * 0.6, seg: 8, steps: 3 });
}
// the glacier: a tongue of broken ice pouring down the valley head
function caIce(seed, W, L, H) {
  const nx = 60, nz = 80, pos = [], col = [], idx = [];
  const c = new THREE.Color();
  for (let j = 0; j <= nz; j++) {
    const t = j / nz;
    const half = (W / 2) * (0.35 + 0.65 * smooth(0, 0.6, t)) * (1 + 0.2 * fbm(t * 6 + seed, 2));
    for (let i = 0; i <= nx; i++) {
      const u = (i / nx) * 2 - 1;
      const dome = (1 - u * u * u * u);
      const serac = Math.pow(ridged(i * 0.16 + seed, j * 0.22), 2) * 7 * smooth(0.25, 0.5, t) * (1 - smooth(0.75, 1, t));
      const crev = Math.abs(Math.sin(j * 1.1 + 2.4 * fbm(i * 0.11, j * 0.05 + seed))) < 0.2 ? -2.4 : 0;
      const y = H * Math.pow(t, 1.5) + dome * (6 + serac + crev * dome) - 1;
      pos.push(u * half, y, -t * L);
      c.set('#e8f2f8');
      if (crev) c.set('#6aaac8');
      else if (serac > 3) c.set('#cfe8f4');
      if (Math.abs(u + 0.15 * Math.sin(t * 5)) < 0.05 || Math.abs(u) > 0.86) c.set('#8a867e'); // moraine stripes
      c.offsetHSL(0, 0, fbm(i * 0.4, j * 0.4) * 0.05);
      col.push(c.r, c.g, c.b);
      if (i < nx && j < nz) { const a = j * (nx + 1) + i, d = a + nx + 1; idx.push(a, a + 1, d, a + 1, d + 1, d); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
// bighorn sheep (curled horns, pale rump) and the white mountain goat; head toward +z
function caBighorn(b, goat, graze) {
  figure(b, 'goat', { options: goat ? { mountain: true } : { bighorn: true }, coat: goat ? 'mountaingoat' : 'bighorn', pose: graze ? 'graze' : 'stand', scale: goat ? 1.08 : 1.14, detail: 1 });
}
// the big-wheeled ice field coach
function caSnowcoach(b) {
  const white = { l: 'paint', c: '#f4f2ee', rough: 0.35 }, red = { l: 'paint', c: '#c02a20', rough: 0.3 };
  b.box(-1.5, 1.2, -5.2, 1.5, 2.1, 5.2, red, { bottom: true });
  b.box(-1.55, 2.1, -5.2, 1.55, 3.1, 4.4, { l: 'glass', c: '#5a7a90', metal: 0.6 });
  for (let z = -5.2; z <= 4.5; z += 1.6) for (const s of [-1, 1]) b.box(s * 1.55 - 0.05, 2.1, z - 0.07, s * 1.55 + 0.05, 3.1, z + 0.07, white);
  loft(b, [[-5.35, 1.4, 3.1, 3.25], [-4.6, 1.6, 3.1, 3.55], [3.9, 1.6, 3.1, 3.55], [4.6, 1.4, 3.1, 3.2]], white, { round: 0.25 });
  for (const s of [-1, 1]) for (const z of [-3.9, 1.6, 3.8]) wheel(b, s * 1.55, 0.95, z, 0.95, 0.75, { tyre: 'paint#1c1c1e', hub: 'metal#8a8e92' });
}
// motorhome, a very common sight on the parkway; front = -z
function caRV(b) {
  const white = { l: 'paint', c: '#efece4', rough: 0.3 }, glass = { l: 'glass', c: '#4a6a80', metal: 0.6 };
  loft(b, [[-3.3, 0.9, 0.55, 1.05], [-3.0, 1.0, 0.45, 1.35], [-2.3, 1.05, 0.45, 1.45]], white, { round: 0.2 });
  loft(b, [[-2.5, 0.95, 1.4, 1.5], [-2.0, 1.0, 1.4, 2.2], [-1.5, 1.0, 1.4, 2.2]], glass, { round: 0.12 });
  loft(b, [[-2.7, 1.05, 2.2, 2.5], [-2.2, 1.16, 2.15, 2.95], [3.2, 1.16, 2.15, 2.95], [3.3, 1.1, 2.2, 2.9]], white, { round: 0.2 });
  b.box(-1.13, 0.55, -1.5, 1.13, 2.2, 3.3, white, { bottom: true });
  for (const s of [-1, 1]) {
    for (const [z0, z1] of [[-0.9, 0.3], [1.5, 2.6]]) b.box(s * 1.14 - 0.008, 1.4, z0, s * 1.14 + 0.008, 2.0, z1, glass);
    b.box(s * 1.14 - 0.012, 1.0, -1.5, s * 1.14 + 0.012, 1.12, 3.3, 'paint#2a6a5a');
    b.box(s * 1.14 - 0.012, 0.86, -1.5, s * 1.14 + 0.012, 0.94, 3.3, 'paint#c8802a');
    for (const z of [-2.55, 2.2]) wheel(b, s * 1.0, 0.42, z, 0.42, 0.3);
    ball(b, s * 0.7, 0.85, -3.28, 0.11, { l: 'glass', c: '#fff6da', glow: 2 }, { seg: 8, steps: 4 });
    b.box(s * 0.85 - 0.12, 0.9, 3.3, s * 0.85 + 0.12, 1.3, 3.33, { l: 'glass', c: '#c81a12', glow: 1.3 });
  }
  b.box(-0.6, 0.55, -3.34, 0.6, 0.8, -3.3, 'metal#2a2c30');
  b.box(-0.8, 2.95, 0.4, 0.8, 3.2, 1.9, white);
}

async function rockiesInit(assets, kit) {
  await prewarm(kit, [['goat', { bighorn: true }, 1], ['goat', { mountain: true }, 1], ['goat', { bighorn: true }, 3], ['goat', { mountain: true }, 3]]);
  const parts = {};
  const S = (t, o = {}) => kit.sign({ w: 3.6, h: 0.6, lines: [{ t, size: 0.34, font: kit.fonts.serif }], bg: '#3a2a1a', fg: '#f4e4b8', border: '#f4e4b8', wear: 0.6, lit: 0.45, ...o });
  const signs = {
    gear: S('MOUNTAIN OUTFITTERS'),
    bakery: S('BAKERY · COFFEE', { bg: '#2a4a38' }),
    gallery: S('ART GALLERY', { bg: '#4a2a22' }),
    fudge: S('FUDGE & ICE CREAM', { bg: '#1f3a5a' }),
    inn: S('THE ALPINE INN'),
    rental: S('CANOE RENTAL · LOCATION', { bg: '#7a2018', fg: '#ffffff', border: '#ffffff' }),
    park: S('BANFF NATIONAL PARK · PARC NATIONAL', { w: 7, h: 0.9, bg: '#5a3c22' }),
    ice: S('ICEFIELD · CHAMP DE GLACE', { w: 5, bg: '#5a3c22' }),
  };
  for (let i = 0; i < 5; i++) parts[`ca_shop${i}`] = kit.make((b) => caShop(b, kit, i, [signs.gear, signs.bakery, signs.gallery, signs.fudge, signs.inn][i]));
  for (let i = 0; i < 2; i++) parts[`ca_lodge${i}`] = kit.make((b) => caLodge(b, kit, i));
  parts.ca_fence = kit.make(caFence);
  for (let i = 0; i < 3; i++) parts[`ca_rocks${i}`] = kit.make((b) => caRocks(b, kit, i));
  parts.ca_red = kit.make((b) => caCanoe(b, '#c02a20'));
  parts.ca_yellow = kit.make((b) => caCanoe(b, '#d8a018'));
  parts.ca_chair = kit.make(caChair);
  parts.ca_lamp = kit.make((b) => lamp(b, { h: 3.6, arms: 1, iron: 'metal#2a3a30' }));
  parts.ca_bench = kit.make((b) => bench(b));
  parts.ca_rv = kit.make(caRV);
  const flock = (goat, graze) => { const [geometry, material] = kit.make((b) => caBighorn(b, goat, graze)); return adopt({ geometry, material }); };
  parts.ca_ramA = flock(false, false);
  parts.ca_ramB = flock(false, true);
  parts.ca_goatA = flock(true, false);
  parts.ca_goatB = flock(true, true);
  grow(parts, kit, 'ca_spruce', { species: 'fir', h: 14, w: 0.8 });
  grow(parts, kit, 'ca_pine', { species: 'pine', h: 12, w: 0.75 });
  grow(parts, kit, 'ca_aspen', { species: 'birch', h: 9 });
  tuft(parts, kit, 'ca_grass', 'grass_a', 0.55, 0.8, '#d8d08a');
  tuft(parts, kit, 'ca_fireweed', 'poppy', 0.85, 0.7, '#e850a8');
  tuft(parts, kit, 'ca_brush', 'daisy', 0.6, 0.7, '#f8f4e8');

  const events = {
    bighorns(f) {
      for (let i = 0; i < 8; i++) {
        const s = f.at + (i / 8) * f.span + f.rnd() * 5, d = f.half + 1.6 + f.rnd() * 6;
        f.put(i % 3 ? 'ca_ramB' : 'ca_ramA', s, d, { rot: f.rnd() * 6.28, scale: 0.95 + f.rnd() * 0.25 });
      }
    },
    goats(f) {
      for (let i = 0; i < 6; i++) {
        const s = f.at + (i / 6) * f.span + f.rnd() * 6, d = f.half + 2 + f.rnd() * 7;
        f.put(i % 2 ? 'ca_goatB' : 'ca_goatA', s, d, { rot: f.rnd() * 6.28, scale: 0.9 + f.rnd() * 0.3 });
      }
    },
    parkgate(f) {
      // the park's stone and timber entrance sign
      f.build((b) => {
        for (const x of [-4.2, 4.2]) {
          const rnd = kit.rng(950 + x);
          for (let y = 0; y < 2.2; y += 0.36) for (let q = 0; q < 3; q++) b.dome(x - 0.36 + q * 0.36, y, 0, 0.28, pick(rnd, ['rubble#9a9084', 'rubble#7a726a', 'rubble#aea496']), { h: 0.38, seg: 7, steps: 3 });
        }
        b.box(-4, 0.9, -0.14, 4, 2.0, 0.14, 'wood#6a4426', { bottom: true });
        b.sign(signs.park, 0, 1.45, 0.17, { width: 7.4 });
        limb(b, V(-4.6, 2.35, 0), V(4.6, 2.35, 0), 0.18, 0.18, 'bark#8a6a4a', 9);
        const bed = kit.rng(952); // a low bed of flowers along the foot, clear of the lettering
        for (let x = -2.4; x <= 2.4; x += 0.6) herbs(b, bed, x, 0, 0.7, 0.34, 18, ['fabric#f2b818', 'fabric#e8385a', 'leaf#4d7a2a', 'leaf#6b9636'], 0.13);
      }, f.at, f.half + 4.2, { face: 'driver' });
    },
    overpass(f) {
      // a wildlife crossing: a grassed arch over the whole road with a forest on its back
      f.build((b) => {
        const R = f.half + 3.4, rnd = kit.rng(955);
        for (const z of [-7, 7]) { arch(b, 0, 0.4, z, R, 0.9, 0.5, 'concrete#c8c0b0', { seg: 20 }); spandrel(b, 0, 0.4, z, R + 0.9, R + 1.7, 'concrete#b8b0a0', 20); }
        arch(b, 0, 0.4, 0, R, 0.5, 14, 'concrete#a8a296', { seg: 20 });
        const top = R + 1.7;
        for (const s of [-1, 1]) {
          b.quad(V(s * (R + 0.9), top, 7), V(s * (R + 16), -0.6, 7), V(s * (R + 16), -0.6, -7), V(s * (R + 0.9), top, -7), 'leaf#4a6a30', { double: true });
          b.tri(V(s * (R + 0.9), -0.6, 7), V(s * (R + 16), -0.6, 7), V(s * (R + 0.9), top, 7), 'leaf#56763a');
          b.tri(V(s * (R + 0.9), -0.6, -7), V(s * (R + 16), -0.6, -7), V(s * (R + 0.9), top, -7), 'leaf#56763a');
          b.box(s * (R + 0.45) - 0.45, -1, -7.2, s * (R + 0.45) + 0.45, top, 7.2, 'concrete#c0b8a8');
        }
        b.box(-R - 0.9, top - 0.2, -6.9, R + 0.9, top + 0.1, 6.9, 'soil#6a5a3a', { bottom: true });
        for (let k = 0; k < 110; k++) herbs(b, rnd, (rnd() - 0.5) * (2 * R + 6), top + 0.1, (rnd() - 0.5) * 13, 0.9, 7, ['leaf#56803a', 'leaf#7a9a42', 'leaf#3f5c28'], 0.8);
      }, f.at, 0, { y: f.roadY(f.at), rot: f.heading(f.at) });
      for (let i = 0; i < 26; i++) {
        const side = i % 2 ? 1 : -1, d = f.rnd() * (f.half + 9);
        const h = d < f.half + 4 ? f.half + 5.1 : Math.max(0, (f.half + 5.1) * (1 - (d - f.half - 4) / 15));
        f.put(i % 3 ? 'ca_spruce' : 'ca_pine', f.at + (f.rnd() - 0.5) * 11, side * d, { y: f.roadY(f.at) + h, scale: 0.28 + f.rnd() * 0.18 });
      }
    },
    canoes(f) {
      // a canoe or two being paddled, and more drawn up by a little dock
      const list = [];
      for (let i = 0; i < 6; i++) {
        list.push({ part: i % 3 === 2 ? 'ca_yellow' : 'ca_red', s: f.at + i * 17 + f.rnd() * 9, d: -(f.half + 20 + f.rnd() * 48), y: f.level - 0.12, rot: f.rnd() * 6.28, step: bob(0.05, 1.1, i) });
      }
      return movers(f, parts, list);
    },
    rental(f) {
      f.build(caDock, f.at, -(f.half + 12), { rot: f.heading(f.at) + Math.PI / 2, y: f.level });
      for (let i = 0; i < 6; i++) f.put('ca_red', f.at - 4 + (i % 2) * 8, -(f.half + 15 + i * 1.3), { y: f.level - 0.1, rot: f.heading(f.at) + Math.PI / 2 });
      f.build((b) => {
        b.box(-2.6, 0, -2, 2.6, 2.6, 1.6, 'wood#8a5830');
        b.gable(0, 2.6, -0.2, 5.2, 3.6, 1.5, 'tile#8a3a2a', { over: 0.5, wall: 'wood#8a5830' });
        b.quad(V(-1.8, 0.9, 1.62), V(0.4, 0.9, 1.62), V(0.4, 2.1, 1.62), V(-1.8, 2.1, 1.62), 'window');
        b.quad(V(0.9, 0, 1.62), V(2, 0, 1.62), V(2, 2.1, 1.62), V(0.9, 2.1, 1.62), 'door#5a3a20');
        b.sign(signs.rental, 0, 2.5, 1.66, { width: 3.8, back: false });
      }, f.at + 9, -(f.half + 7.5), { face: 'road' });
    },
    chairs(f) {
      for (let i = 0; i < 5; i++) f.put('ca_chair', f.at + i * 6, -(f.half + 8), { rot: f.heading(f.at) + Math.PI / 2 + (i - 2) * 0.1, y: f.groundY(f.at + i * 6, -(f.half + 8)) });
    },
    hotel(f) {
      f.build(caHotel, f.at + 180, f.half + 78, { face: 'road', rot: 0.6, y: f.roadY(f.at + 180) + 15 });
      // forest banked up round its foot
      for (let i = 0; i < 110; i++) f.put(i % 3 ? 'ca_spruce' : 'ca_pine', f.at + 100 + f.rnd() * 150, f.half + 30 + f.rnd() * 30, { scale: 0.45 + f.rnd() * 0.35 });
      for (let i = 0; i < 40; i++) f.put('ca_spruce', f.at + f.rnd() * 100, f.half + 12 + f.rnd() * 14, { scale: 0.2 + f.rnd() * 0.18 }); // young growth keeps the view open
    },
    lodge(f) {
      f.build((b) => caLodge(b, kit, f.params?.n ?? 0), f.at, f.half + 17, { face: 'road', y: f.roadY(f.at) });
      for (let i = -3; i <= 3; i++) f.put('ca_fence', f.at + i * 8, f.half + 3.6, { rot: f.heading(f.at) + Math.PI / 2 });
    },
    camp(f) {
      // tents, a picnic table and a camp fire in the trees
      f.build((b) => {
        const rnd = kit.rng(960);
        for (const [x, z, c] of [[-4, 0, '#d8601a'], [2.6, -1.6, '#2a6a8a'], [6.4, 0.6, '#6a8a3a']]) {
          b.dome(x, 0, z, 1.5, `fabric${c}`, { h: 1.3, seg: 8, steps: 4 });
          b.tri(V(x - 0.5, 0, z + 1.5), V(x + 0.5, 0, z + 1.5), V(x, 0.95, z + 1.1), 'fabric#2a2a28');
        }
        for (let k = 0; k < 10; k++) { const a = (k / 10) * TAU; b.dome(Math.cos(a) * 0.5 - 0.8, -0.05, Math.sin(a) * 0.5 + 2, 0.18, 'stone#8a8884', { h: 0.2, seg: 6, steps: 2 }); }
        for (let k = 0; k < 5; k++) { const a = (k / 5) * TAU; limb(b, V(-0.8 + Math.cos(a) * 0.35, 0.02, 2 + Math.sin(a) * 0.35), V(-0.8, 0.38, 2), 0.05, 0.04, 'bark#5a4230', 5); }
        for (let k = 0; k < 7; k++) { const a = rnd() * TAU; b.blade(V(-0.8 + Math.cos(a) * 0.12, 0.1, 2 + Math.sin(a) * 0.12), V(-0.8 - Math.cos(a) * 0.12, 0.1, 2 - Math.sin(a) * 0.12), V(-0.8 + (rnd() - 0.5) * 0.15, 0.45 + rnd() * 0.35, 2), { l: 'paint', c: '#ffa020', glow: 2.6, glowColor: '#ff7a18' }); }
        b.box(0.8, 0.72, 1.4, 3, 0.8, 2.3, 'wood#8a5830', { bottom: true });
        for (const z of [0.95, 2.75]) b.box(0.8, 0.42, z - 0.14, 3, 0.48, z + 0.14, 'wood#8a5830', { bottom: true });
        for (const x of [1, 2.8]) b.beam(V(x, 0, 1.0), V(x, 0.75, 1.85), 0.08, 'wood#6a4426'), b.beam(V(x, 0, 2.7), V(x, 0.75, 1.85), 0.08, 'wood#6a4426');
      }, f.at, f.half + 7, { face: 'road' });
    },
    cyclists(f) {
      for (let i = 0; i < 3; i++) f.put('ca_bench', f.at + i * 4, f.half + 4, { face: 'road' });
    },
    glacier(f) {
      const mat = kit.own(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.28, metalness: 0.08, emissive: '#3a6a90', emissiveIntensity: 0.12 }));
      const geo = f.own(caIce(3, 130, 300, 105));
      const m = new THREE.Mesh(geo, mat);
      m.position.copy(f.pos(f.at + 160, -(f.half + 86), f.roadY(f.at) - 1.5));
      m.rotation.y = f.heading(f.at) + Math.PI / 2 * 0.62; // the tongue climbs away to the left
      f.group.add(m);
      // the grey gravel and broken rock it has left behind
      for (let i = 0; i < 90; i++) f.put(`ca_rocks${i % 3}`, f.at + (f.rnd() - 0.5) * 220, -(f.half + 7 + f.rnd() * 50), { scale: 0.4 + f.rnd() * f.rnd() * 2.2, rot: f.rnd() * 6.28 });
      f.build((b) => { for (const x of [-2.4, 2.4]) limb(b, V(x, 0, 0), V(x, 1.7, 0), 0.1, 0.1, 'bark#7a6048', 7); b.sign(signs.ice, 0, 1.5, 0.12, { width: 5 }); }, f.at - 60, -(f.half + 3.4), { face: 'driver' });
    },
    snowcoach(f) {
      for (let i = 0; i < 3; i++) f.build(caSnowcoach, f.at + i * 9, f.half + 9 + i * 1.5, { rot: f.heading(f.at) + 0.25 });
    },
    lookout(f) {
      for (let i = -4; i <= 4; i++) f.put('ca_fence', f.at + i * 8.1, -(f.half + 4.2), { rot: f.heading(f.at + i * 8) + Math.PI / 2 });
      f.build((b) => {
        for (const x of [-0.8, 0.8]) b.beam(V(x, 0, 0), V(x, 1.0, 0), 0.09, 'metal#3a3c40');
        b.box(-1.1, 0.95, -0.4, 1.1, 1.05, 0.25, 'wood#5a3c22');
        for (const x of [2.4, 3.2]) { b.beam(V(x, 0, 0), V(x, 1.35, 0), 0.05, 'metal#4a5258'); tube(b, [V(x, 1.45, -0.2), V(x, 1.4, 0.2)], 0.09, 0.07, 'metal#7a8288', 8); }
      }, f.at, -(f.half + 3.4), { face: 'road' });
    },
  };

  return {
    parts,
    events,
    populate(f) {
      const h = f.half;
      for (let s = f.s0 + 4; s < f.s0 + f.length; s += 8) {
        const seg = f.segmentAt(s), id = seg.id, rot = f.heading(s), y = f.roadY(s);
        if (id === 'bow' || id === 'lake') {
          if (f.free(s, -(h + 3.2), 1) && hash(s * 0.07) > 0.45) f.put('ca_fence', s, -(h + 3.2), { rot: rot + Math.PI / 2 });
          const d = -(h + 9 + 3 * hash(s * 1.3));
          if (hash(s * 0.9) > 0.45 && f.free(s, d, 2)) f.put(`ca_rocks${Math.floor(hash(s * 2.7) * 3)}`, s, d, { y: Math.max(f.groundY(s, d), f.level - 0.2), rot: hash(s) * 6.28, scale: 0.6 + hash(s * 3) * 0.8 });
        }
        if (id === 'town') {
          for (const side of [-1, 1]) {
            if (f.free(s, side * (h + 8.4), 4)) f.put(`ca_shop${Math.floor(hash(s * 0.31 + side * 4) * 5)}`, s, side * (h + 8.2), { face: 'road', y: y + 0.02, scale: [8 / 9.4, 0.86 + 0.3 * hash(s * 0.77 + side), 1] });
            if (s % 24 < 8) f.put('ca_lamp', s, side * (h + 0.9));
            if (s % 40 < 8) f.put('ca_bench', s + 4, side * (h + 1.9), { face: 'road' });
            if (hash(s * 1.9 + side) > 0.5 && f.free(s, side * (h + 24), 5)) f.put(`ca_lodge${Math.floor(hash(s) * 2)}`, s, side * (h + 25 + hash(s * 5) * 12), { face: 'road' });
          }
        }
      }
    },
    backdrop(b) {
      // near wooded shoulders
      b.range({ r0: 930, r1: 1500, na: 380, nr: 30, height: (x, z, th, t) => b.crest(t, x, z) * b.sunGap(th, 0.3) * (50 + 100 * Math.max(0, b.ridged(x / 420, z / 420) - 0.2)) },
        { rock: '#6c6a66', rock2: '#8a867e', veg: '#1f3a28', vegLine: 150, vegAmt: 1, haze: 0.32, bump: 0.8 }, -26);
      // the great tilted limestone walls with their snow ledges
      b.range({ r0: 1350, r1: 2900, na: 640, nr: 70, height: (x, z, th, t) => {
        const r = b.ridged(x / 560 + 1.3, z / 560), saw = b.ridged(x / 190, z / 190);
        return b.crest(t, x, z) * b.sunGap(th, 0.3) * (150 + 470 * Math.pow(Math.max(0, r - 0.18), 1.15) + 90 * saw * r);
      } }, { rock: '#6e6c70', rock2: '#a09a94', veg: '#203c2a', vegLine: 120, vegAmt: 0.9, snowLine: 290, snowAmt: 0.85, strata: 0.85, streak: 0.8, haze: 0.36, bump: 1.1, ice: 0.2 }, -24);
    },
  };
}

const CA_VALLEY = { land: ['meadow', [0.85, 1.0, 0.62]], verge: ['soil', [1.05, 0.95, 0.82]], shore: ['sand', [0.95, 0.95, 0.92]], rock: { above: 30, tint: [0.82, 0.84, 0.86] }, forest: 1 };
const CA_TOWN = { land: ['meadow', [0.9, 1.05, 0.66]], verge: ['paving', [0.8, 0.78, 0.74]], pave: ['paving', [0.9, 0.86, 0.8]], relief: 0 };
const CA_HIGH = { land: ['soil', [0.95, 0.94, 0.9]], verge: ['soil', [0.92, 0.9, 0.86]], shore: ['sand', [0.9, 0.92, 0.94]], rock: { above: 16, tint: [0.84, 0.87, 0.92] }, forest: 1 };
const caRiver = river({ from: 12, width: 46, depth: 3, far: 26 });
const caLake = lake({ from: 8.5, shore: 6, width: 270, depth: 6, far: 70, farScale: 100 });
const caWoods = hills({ amp: 16, from: 24, reach: 90, scale: 110, rise: 12 });
const caSlope = mountains({ height: 95, from: 30, reach: 220, scale: 140 });
const caFlat = flat({ drop: 0.1, rough: 0.2 });
const caScree = mountains({ height: 120, from: 22, reach: 190, scale: 110, foot: 6 });
const caValleyFloor = hills({ amp: 4, from: 40, reach: 200, scale: 90, rise: 8 });
const caForest = (side, from = 9, dense = 1) => [
  { kind: 'ca_spruce', per100: 34 * dense, d: [from, 62], side, scale: [0.45, 1.15] },
  { kind: 'ca_pine', per100: 18 * dense, d: [from, 40], side, scale: [0.5, 1.1] },
  { kind: 'fir', per100: 26 * dense, d: [48, 140], side, h: [9, 18], tint: '#2c5040' },
];

const PLACE_ROCKIES = {
  id: 'ca-rockies',
  country: 'Canada', name: 'Banff · Rocky Canada', flag: '🇨🇦', continent: 'north-america', leftHand: false,
  blurb: 'Sông Bow, đoàn tàu hàng dài, phố núi Banff, hồ xanh ngọc với ca nô đỏ và những dòng sông băng',
  kind: ['mountain', 'lake', 'forest'],
  season: 'summer',
  road: { lanes: 2, laneWidth: 3.6, shoulder: 1.4, surface: 'asphalt', bend: 0.7, height: (s) => 3.4 + 2 * Math.sin(s / 260) + 4 * smooth(2000, 2600, s) * (1 - smooth(3000, 3500, s)) + 26 * smooth(4600, 5600, s), markings: { centre: 'double-yellow', edge: 'white' } },
  water: { level: 0, color: '#12a0a8', mix: 0.78, waves: 0.25 },
  times: { day: 5, dawn: 3, sunset: 3, night: 1 },
  weather: { clear: 7, overcast: 2, rain: 1.2, storm: 0.3, snow: 0.3, fog: 0.8 },
  air: { tint: '#bcd2e8', mix: 0.08, near: 350, far: 2800 },
  life: [],
  traffic: {
    density: 0.3,
    mix: { pickup: 2, suv: 2.2, sedan: 1, boxtruck: 0.8, trailer: 0.5, moto: 0.5, bicycle: 0.6, coach: 0.6 },
    local: [{ id: 'nha-di-dong', part: 'ca_rv', kmh: 60, share: 1.4, reason: 'Xe nhà di động (motorhome) rất phổ biến trên Icefields Parkway' }],
  },
  people: {
    density: 0.3,
    dress: ['áo khoác gió', 'áo nỉ kẻ ca rô', 'giày leo núi', 'ba lô', 'mũ len', 'áo phao đỏ'],
    activities: ['chèo ca nô', 'đi bộ đường dài', 'đạp xe', 'chụp ảnh hồ', 'cắm trại', 'ngắm thú qua ống nhòm'],
  },
  signs: { style: 'mutcd', name: 'BANFF', alt: 'Bow Valley Parkway', board: { bg: '#5a3c22' } },
  authentic: {
    parkgate: 'Biển đá và gỗ song ngữ Anh - Pháp của vườn quốc gia Banff',
    train: 'Đoàn tàu hàng rất dài của tuyến đường sắt xuyên Canada chạy dọc sông Bow',
    animals: 'Nai sừng tấm (elk) và hươu ven đường',
    bighorns: 'Cừu sừng lớn (bighorn) liếm muối ven đường',
    goats: 'Dê núi trắng trên đường Icefields',
    overpass: 'Cầu vượt cho thú hoang phủ rừng, biểu tượng của xa lộ qua Banff',
    boats: 'Thuyền nhỏ trên sông',
    hotel: 'Khách sạn lâu đài đá mái đồng giữa rừng thông',
    lodge: 'Nhà nghỉ gỗ bên đường',
    camp: 'Khu cắm trại trong rừng với lều và bếp lửa',
    cyclists: 'Chỗ nghỉ cho người đạp xe',
    canoes: 'Ca nô đỏ trên hồ nước băng màu ngọc',
    rental: 'Bến cho thuê ca nô bên hồ',
    chairs: 'Ghế gỗ đỏ kiểu Adirondack của vườn quốc gia Canada',
    waterfall: 'Thác nước tuyết tan đổ từ vách đá',
    glacier: 'Lưỡi sông băng đổ xuống từ cánh đồng băng Columbia',
    snowcoach: 'Xe bánh lớn chở khách lên mặt băng',
    lookout: 'Điểm dừng ngắm cảnh',
    birds: 'Đại bàng và ngỗng Canada',
  },
  route: {
    length: 6200, limit: 70,
    zones: [{ from: 0, limit: 70 }, { from: 1790, limit: 40 }, { from: 2850, limit: 70 }, { from: 3600, limit: 50 }, { from: 4800, limit: 80 }],
    blend: 120,
    segments: [
      {
        at: 0, id: 'bow', name: 'Sông Bow', terrain: sides(caRiver, caWoods), ground: CA_VALLEY,
        plants: [
          ...caForest('right', 9),
          { kind: 'ca_spruce', per100: 5, d: [8.5, 12], side: 'left', scale: [0.4, 0.8] },
          { kind: 'ca_aspen', per100: 6, d: [8, 24], side: 'right' },
          { kind: 'ca_fireweed', per100: 26, d: [6, 14], side: 'right' },
          { kind: 'ca_brush', per100: 18, d: [6, 12] },
          { kind: 'ca_grass', per100: 80, d: [5.6, 11] },
          { kind: 'ca_spruce', per100: 34, d: [76, 150], side: 'left', scale: [0.8, 1.3] },
        ],
      },
      {
        at: 1790, id: 'town', name: 'Phố núi Banff', terrain: sides(caFlat), ground: CA_TOWN, pavement: 3.4, verge: 0.3, kerb: '#b8b4ac',
        plants: [{ kind: 'ca_spruce', per100: 12, d: [30, 90], scale: [0.6, 1.1] }, { kind: 'ca_aspen', per100: 2, d: [19, 30] }],
      },
      {
        at: 2850, id: 'hotel', name: 'Rừng thông Tunnel Mountain', terrain: sides(caRiver, caWoods), ground: CA_VALLEY,
        plants: [
          ...caForest('right', 9, 1.1),
          { kind: 'ca_spruce', per100: 6, d: [8.5, 12], side: 'left', scale: [0.4, 0.8] },
          { kind: 'ca_grass', per100: 70, d: [5.6, 11] },
          { kind: 'ca_fireweed', per100: 20, d: [6, 16] },
          { kind: 'ca_spruce', per100: 34, d: [76, 150], side: 'left', scale: [0.8, 1.3] },
        ],
      },
      {
        at: 3700, id: 'lake', name: 'Hồ băng xanh ngọc', terrain: sides(caLake, caSlope), ground: CA_VALLEY,
        plants: [
          ...caForest('right', 9, 0.9),
          { kind: 'ca_spruce', per100: 4, d: [7, 10], side: 'left', scale: [0.35, 0.75] },
          { kind: 'ca_brush', per100: 22, d: [5.6, 9] },
          { kind: 'ca_grass', per100: 50, d: [5.6, 9] },
        ],
      },
      {
        at: 4850, id: 'ice', name: 'Icefields Parkway', terrain: sides(caValleyFloor, caScree), ground: CA_HIGH,
        plants: [
          { kind: 'ca_spruce', per100: 9, d: [9, 50], side: 'right', scale: [0.25, 0.7] },
          { kind: 'ca_grass', per100: 30, d: [5.6, 16] },
          { kind: 'rock', per100: 16, d: [7, 60], h: [0.5, 2.6], tint: '#a8a8a6' },
          { kind: 'ca_spruce', per100: 6, d: [60, 130], side: 'left', scale: [0.4, 0.9] },
        ],
      },
    ],
    events: [
      { at: 90, span: 20, kind: 'parkgate', name: 'Cổng vườn quốc gia', clear: [5, 16] },
      { at: 330, span: 300, kind: 'train', name: 'Tàu hàng xuyên Rocky', params: { style: 'freight', d: -68, cars: 26 }, lead: 700 },
      { at: 610, span: 50, kind: 'animals', name: 'Đàn nai sừng tấm', params: { species: 'deer', d: 13, count: 6 }, clear: [8, 24] },
      { at: 840, span: 14, kind: 'overpass', name: 'Cầu cho thú hoang', clear: [-26, 26], lead: 900 },
      { at: 1050, kind: 'birds', name: 'Ngỗng Canada', params: { species: 'goose', d: -30, count: 14, height: 18 } },
      { at: 1210, span: 60, kind: 'canoes', name: 'Chèo ca nô trên sông Bow' },
      { at: 1440, span: 50, kind: 'bighorns', name: 'Cừu sừng lớn', clear: [4, 16] },
      { at: 1640, span: 20, kind: 'lodge', name: 'Nhà gỗ ven đường', clear: [6, 28] },
      { at: 1900, span: 14, kind: 'parkgate', name: 'Vào thị trấn Banff', clear: [5, 9] },
      { at: 2200, span: 16, kind: 'cyclists', name: 'Ghế nghỉ Banff Avenue', clear: [3, 5] },
      { at: 2450, span: 80, kind: 'animals', name: 'Nai dạo phố', params: { species: 'deer', d: -18, count: 3 }, clear: [-24, -13] },
      { at: 2700, span: 20, kind: 'lodge', name: 'Quán trọ núi', params: { n: 1 }, clear: [6, 28] },
      { at: 2960, span: 20, kind: 'camp', name: 'Khu cắm trại', clear: [5, 14] },
      { at: 3140, span: 220, kind: 'hotel', name: 'Khách sạn lâu đài trên đồi', clear: [9, 110], lead: 1200, trail: 320 },
      { at: 3450, kind: 'birds', name: 'Đại bàng', params: { species: 'eagle', d: -40, count: 2, height: 36 } },
      { at: 3640, span: 40, kind: 'animals', name: 'Nai bên bìa rừng', params: { species: 'deer', d: 14, count: 4 } },
      { at: 3900, span: 90, kind: 'canoes', name: 'Ca nô đỏ trên hồ' },
      { at: 4060, span: 30, kind: 'rental', name: 'Bến ca nô', clear: [-30, -5] },
      { at: 4300, span: 30, kind: 'chairs', name: 'Ghế đỏ ngắm hồ', clear: [-13, -5] },
      { at: 4440, span: 110, kind: 'canoes', name: 'Mặt hồ Ten Peaks' },
      { at: 4700, span: 60, kind: 'lookout', name: 'Điểm ngắm hồ', clear: [-8, -3] },
      { at: 4970, kind: 'waterfall', name: 'Thác tuyết tan', params: { d: 40, height: 34, width: 9 }, clear: [10, 52] },
      { at: 5240, span: 70, kind: 'goats', name: 'Dê núi trắng', clear: [4, 18] },
      { at: 5520, span: 200, kind: 'glacier', name: 'Sông băng Athabasca', clear: [-70, -6], lead: 1500, trail: 300 },
      { at: 5760, span: 30, kind: 'snowcoach', name: 'Xe lên mặt băng', clear: [6, 16] },
      { at: 5950, span: 60, kind: 'lookout', name: 'Đỉnh đèo', clear: [-8, -3] },
      { at: 6100, kind: 'birds', name: 'Quạ núi', params: { species: 'crow', d: -15, count: 6, height: 12 } },
    ],
  },
  init: rockiesInit,
};

/* =====================================================================================
   PATAGONIA, ARGENTINA, in autumn. Route 40 across the steppe with its guanacos and rheas, a sheep
   estancia behind its poplar windbreak, the village of El Chaltén under the granite towers of Fitz
   Roy, the red and gold lenga woods, and the blue wall of the Perito Moreno glacier.
   ===================================================================================== */

// the sheep station's long shed and house: corrugated iron walls, red tin roofs
function arShed(b, kit, i) {
  const rnd = kit.rng(1000 + i), w = [16, 10, 8][i], d = [8, 7, 6][i], H = [3.2, 3.4, 2.8][i];
  const wall = ['metal#c8c4b8', 'plaster#f0ebe0', 'metal#8a9a98'][i], roof = ['metal#a8382a', 'metal#b03a28', 'metal#4a6a58'][i];
  b.box(-w / 2, -3, -d / 2, w / 2, H, d / 2, wall, { top: false });
  if (i !== 1) for (let x = -w / 2 + 0.2; x < w / 2; x += 0.45) b.box(x, 0.1, d / 2 - 0.02, x + 0.1, H - 0.05, d / 2 + 0.05, pick(rnd, [wall, 'metal#b4b0a4', 'metal#989488']));
  b.gable(0, H, 0, w, d, 1.7, roof, { over: 0.5, wall });
  for (let x = -w / 2 + 0.2; x < w / 2; x += 0.6) for (const s of [-1, 1]) b.beam(V(x, H + 1.74, 0), V(x, H - 0.02, s * (d / 2 + 0.5)), 0.05, roof);
  if (i === 0) {
    for (const x of [-4.5, 3.5]) b.quad(V(x - 1.2, 0, d / 2 + 0.07), V(x + 1.2, 0, d / 2 + 0.07), V(x + 1.2, 2.3, d / 2 + 0.07), V(x - 1.2, 2.3, d / 2 + 0.07), 'wood#6a4a34');
    b.box(-1, H + 1.5, -0.8, 1, H + 2.4, 0.8, wall); b.gable(0, H + 2.4, 0, 2, 1.6, 0.6, roof, { over: 0.2, wall });
  } else {
    for (const x of [-w / 4 - 0.6, w / 4]) b.quad(V(x - 0.5, 1.0, d / 2 + 0.07), V(x + 0.7, 1.0, d / 2 + 0.07), V(x + 0.7, 2.2, d / 2 + 0.07), V(x - 0.5, 2.2, d / 2 + 0.07), 'window');
    b.quad(V(-0.5, 0, d / 2 + 0.08), V(0.5, 0, d / 2 + 0.08), V(0.5, 2.15, d / 2 + 0.08), V(-0.5, 2.15, d / 2 + 0.08), 'door#2a5a4a');
    b.box(w / 2 - 1.6, H, -0.8, w / 2 - 1, H + 2.6, -0.2, 'brick#a86a50');
  }
}
// post and wire fence of the steppe, 8 m
function arFence(b) {
  for (let x = -4; x < 4; x += 2) b.beam(V(x, -0.3, 0), V(x + 0.02, 1.1, 0), 0.09, 'wood#8a7a66');
  for (const y of [0.35, 0.6, 0.85, 1.05]) b.beam(V(-4.02, y, 0), V(4.02, y, 0), 0.014, 'metal#6a6a68');
}
// split log sheep pens, 4 m square
function arPen(b) {
  for (let a = 0; a < 4; a++) {
    if (a === 0) continue;
    b.at(0, 0, 0, (a * Math.PI) / 2, () => {
      for (const x of [-4, -2, 0, 2, 4]) b.beam(V(x, -0.2, 4), V(x, 1.15, 4), 0.11, 'wood#9a8670');
      for (const y of [0.35, 0.7, 1.05]) b.beam(V(-4, y, 4), V(4, y, 4), 0.08, 'wood#a8947c');
    });
  }
}
// the windmill water pump of the estancias
function arMill(b) {
  const steel = 'metal#8a8e8a';
  for (const [x, z] of [[-1.3, -1.3], [1.3, -1.3], [1.3, 1.3], [-1.3, 1.3]]) b.beam(V(x, -0.3, z), V(x * 0.18, 8, z * 0.18), 0.09, steel);
  for (let y = 1.2; y < 7.5; y += 1.6) { const k = 1.3 * (1 - (y / 8) * 0.82); for (const [p, q] of [[[-k, -k], [k, k]], [[k, -k], [-k, k]], [[-k, -k], [k, -k]], [[-k, k], [k, k]]]) b.beam(V(p[0], y, p[1]), V(q[0], y + 0.2, q[1]), 0.035, steel); }
  for (let k = 0; k < 18; k++) {
    const a = (k / 18) * TAU, c = a + 0.24;
    b.quad(V(Math.cos(a) * 0.45, 8 + Math.sin(a) * 0.45, 0.45), V(Math.cos(c) * 0.45, 8 + Math.sin(c) * 0.45, 0.45), V(Math.cos(c) * 1.6, 8 + Math.sin(c) * 1.6, 0.55), V(Math.cos(a) * 1.6, 8 + Math.sin(a) * 1.6, 0.55), 'metal#b8bcb8', { double: true });
  }
  b.beam(V(0, 8, 0.4), V(0, 8, -2), 0.08, steel);
  b.quad(V(0, 7.6, -2.6), V(0, 8.4, -2.6), V(0, 8.2, -1.6), V(0, 7.8, -1.6), 'metal#a8382a', { double: true });
  b.cyl(2.8, -0.2, 0, 1.3, 1.3, 1.0, 'metal#7a8280', { seg: 14 });
}
// Chaltén houses: small steep-roofed timber and tin, painted brightly
function arHouse(b, kit, i) {
  const rnd = kit.rng(1020 + i), w = 6 + (i % 3), d = 6, H = i % 2 ? 4.2 : 3;
  const wall = ['wood#a86a3a', 'metal#3a6a8a', 'plaster#e8c060', 'wood#6a4630', 'metal#b8433a', 'plaster#e8e4d8'][i];
  const roof = ['metal#b03a28', 'metal#9aa0a4', 'metal#3a5a48', 'metal#9a3428', 'metal#c8c8c4', 'metal#2a5a78'][i];
  b.box(-w / 2 - 0.1, -3, -d / 2 - 0.1, w / 2 + 0.1, 0.5, d / 2 + 0.1, 'rubble#8a8076');
  b.box(-w / 2, 0.5, -d / 2, w / 2, H, d / 2, wall, { top: false });
  for (let y = 0.7; y < H - 0.1; y += 0.28) b.box(-w / 2 - 0.02, y, d / 2 - 0.02, w / 2 + 0.02, y + 0.05, d / 2 + 0.04, wall);
  b.at(0, 0, 0, i % 2 ? Math.PI / 2 : 0, () => b.gable(0, H, 0, i % 2 ? d : w, i % 2 ? w : d, 2.4, roof, { over: 0.45, wall }));
  for (const x of [-w / 2 + 0.7, w / 2 - 1.9]) {
    b.box(x - 0.1, 1.15, d / 2, x + 1.3, 2.35, d / 2 + 0.07, 'paint#f4f0e4');
    b.quad(V(x, 1.25, d / 2 + 0.08), V(x + 1.2, 1.25, d / 2 + 0.08), V(x + 1.2, 2.25, d / 2 + 0.08), V(x, 2.25, d / 2 + 0.08), 'window');
  }
  b.quad(V(-0.45, 0.1, d / 2 + 0.09), V(0.45, 0.1, d / 2 + 0.09), V(0.45, 2.2, d / 2 + 0.09), V(-0.45, 2.2, d / 2 + 0.09), pick(rnd, ['door#2a5a4a', 'door#7a3a22', 'door#d8a030']));
  if (i % 2) b.quad(V(-0.6, H + 0.4, d / 2 + 0.04), V(0.6, H + 0.4, d / 2 + 0.04), V(0.6, H + 1.4, d / 2 + 0.04), V(-0.6, H + 1.4, d / 2 + 0.04), 'window');
  b.cyl(w / 4, H + 0.6, -1, 0.13, 0.13, 2.4, 'metal#3a3c40', { seg: 8 });
  for (let k = 0; k < 24; k++) limb(b, V(-w / 2 - 0.55, 0.12 + Math.floor(k / 6) * 0.15, -1.2 + (k % 6) * 0.17), V(-w / 2 - 0.05, 0.12 + Math.floor(k / 6) * 0.15, -1.2 + (k % 6) * 0.17), 0.07, 0.07, 'bark#8a6244', 5);
}
// a lesser rhea (choique)
function arRhea(b, pose) {
  const m = 'fabric#8a7a66', leg = 'paint#a89878';
  for (const s of [-1, 1]) {
    tube(b, [V(s * 0.12, 0, 0.06 * s), V(s * 0.11, 0.3, -0.08), V(s * 0.1, 0.62, 0.02)], 0.025, 0.055, leg, 6);
  }
  ball(b, 0, 0.82, 0, 0.3, m, { seg: 11, steps: 7, sy: 0.85 });
  ball(b, 0, 0.82, -0.22, 0.22, 'fabric#b0a088', { seg: 9, steps: 6 });
  const head = pose ? V(0, 0.45, 0.72) : V(0, 1.45, 0.42);
  tube(b, [V(0, 0.95, 0.2), V(0, pose ? 0.82 : 1.15, pose ? 0.55 : 0.42), head], 0.07, 0.035, m, 7);
  ball(b, head.x, head.y, head.z + 0.03, 0.06, m, { seg: 8, steps: 5 });
  tube(b, [head.clone().add(V(0, -0.01, 0.07)), head.clone().add(V(0, -0.04, 0.16))], 0.025, 0.01, 'paint#4a3c30', 5);
}
/* The campers of Route 40 are the game's own camper van and pickup (the same bodywork, paint, wheels,
   glass and lamps as everything else on the road) with what travellers bolt on: an awning, a ladder,
   jerrycans, a spare wheel, and on the pickup a proper cab-over living box. Front = -z. */
// codes of src/vehicles.js for what a vertex is made of
const VP = { paint: 0, gloss: 2, matte: 3, chrome: 4, tail: 6, paint2: 14, pane: 30, red: 38, green: 40, khaki: 49 };
// more pieces in the vehicle's own per-vertex language: bits = [[geometry, code], ...]
function outfit(base, bits) {
  const more = bits.map(([g, code]) => {
    const flat = g.index ? g.toNonIndexed() : g, n = flat.attributes.position.count, out = new THREE.BufferGeometry();
    for (const [name, like] of Object.entries(base.attributes)) {
      if (flat.attributes[name] && name !== 'uv') { out.setAttribute(name, flat.attributes[name].clone()); continue; }
      const k = like.itemSize, a = new Float32Array(n * k);
      for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) a[i * k + j] = name === 'part' ? code : name === 'ao' ? 1 : name === 'drv' || name === 'limb' ? 0 : name === 'duv' ? -1 : like.array[j];
      out.setAttribute(name, new THREE.BufferAttribute(a, k));
    }
    if (base.index) out.setIndex([...Array(n).keys()]); // the fleet's bodies are indexed: so must these be
    return out;
  });
  const g = mergeGeometries([base, ...more]);
  g.computeBoundingBox();
  g.computeBoundingSphere();
  return g;
}
const slab = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
const rod = (a, b, r, seg = 7) => {
  const d = b.clone().sub(a), g = new THREE.CylinderGeometry(r, r, d.length(), seg);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize()));
  return g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
};
// a rounded-off prism: the outline is given in (z, y) as seen from the side, extruded across the width
function sideProfile(points, width, bevel) {
  const shape = new THREE.Shape(points.map(([z, y]) => new THREE.Vector2(z, y)));
  const g = new THREE.ExtrudeGeometry(shape, { depth: width - bevel * 2, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 3, curveSegments: 4 });
  g.rotateY(-Math.PI / 2).translate(width / 2 - bevel, 0, 0);
  return toCreasedNormals(g, Math.PI * 0.3);
}
// a window in a side or end wall: black rubber surround, glass proud of it
function camperPane(bits, axis, at, u0, u1, y0, y1) {
  const s = Math.sign(at) || 1;
  const put = (grow, out, code) => {
    const w = u1 - u0 + grow * 2, h = y1 - y0 + grow * 2, u = (u0 + u1) / 2, y = (y0 + y1) / 2;
    bits.push([axis === 'x' ? slab(0.02, h, w, at + s * out, y, u) : slab(w, h, 0.02, u, y, at + s * out), code]);
  };
  put(0.045, 0, VP.matte);
  put(0, 0.012, VP.pane);
}
function ladder(bits, x, z, y0, y1) {
  for (const s of [-0.17, 0.17]) bits.push([rod(V(x + s, y0, z), V(x + s, y1, z), 0.018), VP.chrome]);
  for (let y = y0 + 0.14; y < y1 - 0.05; y += 0.3) bits.push([rod(V(x - 0.17, y, z), V(x + 0.17, y, z), 0.014, 6), VP.chrome]);
}
function jerrycan(bits, x, y, z, code) {
  bits.push([slab(0.34, 0.46, 0.17, x, y, z), code], [slab(0.1, 0.06, 0.1, x - 0.07, y + 0.26, z), VP.matte], [slab(0.2, 0.03, 0.04, x + 0.04, y + 0.25, z), code], [slab(0.38, 0.04, 0.2, x, y - 0.25, z), VP.matte]);
}
function arCamperVan(kit, paint, paint2) {
  const [body, material] = vehiclePart('camper', { paint, paint2, metal: 0.2, seed: 0.62 });
  const bits = [];
  // the awning in its case along the side, the ladder to the roof rack, a roof box and two cans
  bits.push([rod(V(1.06, 2.12, -0.85), V(1.06, 2.12, 1.95), 0.075, 10), VP.khaki], [slab(0.1, 0.05, 2.9, 1.0, 2.2, 0.55), VP.matte]);
  for (const z of [-0.87, 1.97]) bits.push([slab(0.17, 0.17, 0.08, 1.06, 2.12, z), VP.matte]);
  ladder(bits, -0.52, 2.69, 0.62, 2.42);
  bits.push([sideProfile([[0.35, 2.38], [1.75, 2.38], [1.75, 2.62], [1.5, 2.72], [0.55, 2.72], [0.3, 2.56]], 1.2, 0.07), VP.paint2]);
  jerrycan(bits, 0.55, 0.95, 2.76, VP.red);
  jerrycan(bits, 0.16, 0.95, 2.76, VP.green);
  return { geometry: kit.own(outfit(body, bits)), material, shared: true };
}
function arTruckCamper(kit, paint) {
  const [body, material] = vehiclePart('pickup', { paint, paint2: '#e9e6dc', metal: 0.3, seed: 0.35 });
  const bits = [], W = 2.08, side = W / 2;
  // the living box sits in the bed and reaches forward over the cab roof
  bits.push([sideProfile([[0.76, 1.22], [2.86, 1.22], [2.94, 1.34], [2.94, 2.74], [2.8, 2.9], [-0.62, 2.9], [-0.98, 2.74], [-1.08, 2.36], [-0.82, 2.03], [0.76, 2.01]], W, 0.09), VP.paint2]);
  // a two-tone skirt in the truck's colour and a shadow line under the cab-over
  for (const s of [-1, 1]) {
    bits.push([slab(0.012, 0.2, 2.02, s * (side + 0.002), 1.42, 1.86), VP.paint], [slab(0.012, 0.045, 3.4, s * (side + 0.002), 2.66, 1.05), VP.paint]);
    camperPane(bits, 'x', s * side, -0.62, 0.22, 2.24, 2.55);
    camperPane(bits, 'x', s * side, 1.02, 1.86, 1.85, 2.4);
    for (const z of [-0.95, 1.0, 2.84]) bits.push([slab(0.03, 0.05, 0.1, s * (side + 0.01), z < 0 ? 2.5 : 2.72, z), VP.tail]);
  }
  camperPane(bits, 'x', -side, 2.2, 2.66, 2.02, 2.4);
  // the back door with its window, handle and step; lamps; the ladder; a spare wheel and a can
  const back = 2.94;
  for (const [w, h, x, y] of [[0.03, 1.36, -0.02, 1.98], [0.03, 1.36, 0.72, 1.98], [0.77, 0.03, 0.35, 2.66], [0.77, 0.03, 0.35, 1.3]]) bits.push([slab(w, h, 0.02, x, y, back + 0.008), VP.matte]);
  camperPane(bits, 'z', back, 0.14, 0.56, 2.14, 2.48);
  bits.push([slab(0.05, 0.14, 0.05, 0.62, 1.86, back + 0.035), VP.chrome], [slab(0.7, 0.04, 0.24, 0.35, 0.92, back + 0.08), VP.matte]);
  for (const x of [0.08, 0.62]) bits.push([rod(V(x, 0.92, back + 0.12), V(x, 1.24, back + 0.01), 0.018, 6), VP.matte]);
  for (const s of [-1, 1]) bits.push([slab(0.1, 0.2, 0.03, s * 0.93, 1.62, back + 0.012), VP.tail]);
  ladder(bits, 0.86, back + 0.06, 1.3, 3.02);
  const spare = buildWheel('alloy', 1).applyMatrix4(new THREE.Matrix4().compose(V(-0.5, 1.86, back + 0.15), new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), -Math.PI / 2), V(0.26, 0.39, 0.39)));
  bits.push([spare, 0]);
  jerrycan(bits, -0.55, 1.2, back + 0.12, VP.red);
  // on the roof: a solar panel, a vent hatch, rack rails, and the awning along the kerb side
  bits.push([slab(1.3, 0.04, 1.05, -0.15, 2.945, 0.55), VP.gloss], [slab(1.36, 0.02, 1.11, -0.15, 2.925, 0.55), VP.chrome], [slab(0.5, 0.11, 0.5, 0.3, 2.96, 1.95), VP.paint2], [slab(0.4, 0.04, 0.4, -0.45, 2.93, 1.9), VP.pane]);
  for (const s of [-1, 1]) {
    bits.push([rod(V(s * 0.88, 3.02, -0.3), V(s * 0.88, 3.02, 2.6), 0.026, 7), VP.matte]);
    for (const z of [-0.2, 1.2, 2.5]) bits.push([slab(0.05, 0.11, 0.07, s * 0.88, 2.95, z), VP.matte]);
  }
  bits.push([rod(V(side + 0.06, 2.76, 0.0), V(side + 0.06, 2.76, 2.5), 0.07, 10), VP.khaki]);
  for (const z of [-0.02, 2.52]) bits.push([slab(0.17, 0.16, 0.08, side + 0.04, 2.76, z), VP.matte]);
  return { geometry: kit.own(outfit(body, bits)), material, shared: true };
}

/* Glacier ice. Every piece is shaded half way between smooth and broken (rounded shoulders that keep
   their sharp arêtes), carries `deep`, the depth of blue inside it, and takes its striations and
   grain from noise in the shader, so no facet ever reads as a flat plane. */
const ICE = { snow: '#f6fbfd', white: '#e2eff6', pale: '#bfe0f1', mid: '#6cb8e2', blue: '#2a86c2', deep: '#0c4a7c', dirt: '#8b969a' };
const iceTone = Object.fromEntries(Object.entries(ICE).map(([k, v]) => [k, new THREE.Color(v)]));

function iceGeometry(pos, col, deep, idx, facet = 0.42) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  const sm = g.attributes.normal, n = idx.length;
  const P = new Float32Array(n * 3), N = new Float32Array(n * 3), C = new Float32Array(n * 3), D = new Float32Array(n);
  const a = V(), b = V(), c = V(), face = V(), v = V();
  for (let i = 0; i < n; i += 3) {
    a.fromArray(pos, idx[i] * 3); b.fromArray(pos, idx[i + 1] * 3); c.fromArray(pos, idx[i + 2] * 3);
    face.subVectors(b, a).cross(c.sub(a)).normalize();
    for (let k = 0; k < 3; k++) {
      const q = idx[i + k], o = (i + k) * 3;
      v.fromBufferAttribute(sm, q).multiplyScalar(1 - facet).addScaledVector(face, facet).normalize().toArray(N, o);
      for (let j = 0; j < 3; j++) { P[o + j] = pos[q * 3 + j]; C[o + j] = col[q * 3 + j]; }
      D[i + k] = deep[q];
    }
  }
  g.dispose();
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(P, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(N, 3));
  out.setAttribute('color', new THREE.BufferAttribute(C, 3));
  out.setAttribute('deep', new THREE.BufferAttribute(D, 1));
  out.computeBoundingSphere(); out.computeBoundingBox();
  return out;
}

function iceMaterial(glow) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: 0, envMapIntensity: 0.85 });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uIceGlow = glow;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float deep; varying float vDeep; varying vec3 vIce;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        { vec4 ip = vec4(position, 1.);
          #ifdef USE_INSTANCING
            ip = instanceMatrix * ip;
            ip.xyz -= instanceMatrix[3].xyz; // grain travels with each floating piece
          #endif
          vIce = ip.xyz; vDeep = deep; }`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform float uIceGlow; varying float vDeep; varying vec3 vIce;
        float iceH(vec3 p){ p = fract(p * .3183099 + vec3(.71, .113, .419)); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
        float iceN(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
          return mix(mix(mix(iceH(i), iceH(i+vec3(1,0,0)), f.x), mix(iceH(i+vec3(0,1,0)), iceH(i+vec3(1,1,0)), f.x), f.y),
                     mix(mix(iceH(i+vec3(0,0,1)), iceH(i+vec3(1,0,1)), f.x), mix(iceH(i+vec3(0,1,1)), iceH(i+vec3(1,1,1)), f.x), f.y), f.z); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float iceStreak = .55 * iceN(vIce * vec3(.55, .07, .55)) + .45 * iceN(vIce * vec3(1.7, .09, 1.7));
        float iceGrain = iceN(vIce * vec3(1.3, .8, 1.3));
        float iceNear = smoothstep(420., 120., length(vViewPosition));
        float iceCrack = smoothstep(.035, .0, abs(iceN(vIce * vec3(.3, .09, .3) + 7.3) - .5));
        diffuseColor.rgb *= .84 + .28 * iceStreak + .08 * iceGrain * iceNear;
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.55, .8, 1.02), smoothstep(.48, .24, iceStreak) * .55 * iceNear + iceCrack * .4 * iceNear);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        {
          float h = (iceN(vIce * vec3(.42, .14, .42)) + iceN(vIce * vec3(1.05, .45, 1.05)) * .3) * smoothstep(420., 120., length(vViewPosition));
          vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition);
          vec3 r1 = cross(sy, normal), r2 = cross(normal, sx);
          float det = dot(sx, r1);
          vec3 grad = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2);
          normal = normalize(abs(det) * normal - grad * .6);
        }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        // light carried through the ice: white faces stay bright in shade, the hollows glow blue
        totalEmissiveRadiance += (vec3(.0, .045, .12) * vDeep + diffuseColor.rgb * .17) * uIceGlow;`);
  };
  m.customProgramCacheKey = () => 'ar-ice';
  return m;
}

// a broken block of ice: a floating berg, brash at the foot of the wall, a falling slab
function iceBlock(seed, sx, sy, sz, detail = 2) {
  const geo = new THREE.IcosahedronGeometry(1, detail), p = geo.attributes.position, v = V(), c = new THREE.Color();
  const pos = [], col = [], deep = [], idx = [], at = new Map();
  const cuts = [0, 1, 2].map((i) => ({ n: V(hash(seed + i) - 0.5, hash(seed + i * 3.1) * 0.7 - 0.1, hash(seed + i * 5.7) - 0.5).normalize(), at: 0.6 + hash(seed + i * 9.3) * 0.25 }));
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const key = `${v.x.toFixed(3)},${v.y.toFixed(3)},${v.z.toFixed(3)}`;
    let k = at.get(key);
    if (k === undefined) {
      v.multiplyScalar(1 + 0.45 * fbm(v.x * 1.6 + seed, v.y * 1.6 + v.z * 1.3) + 0.7 * Math.pow(Math.max(0, ridged(v.x * 1.9 + seed, v.z * 1.9) - 0.45), 1.3) * Math.max(0, v.y));
      for (const cut of cuts) { const over = v.dot(cut.n) - cut.at; if (over > 0) v.addScaledVector(cut.n, -over); }
      if (v.y < 0) v.y *= 0.32;
      k = pos.length / 3; at.set(key, k);
      pos.push(v.x * sx, v.y * sy, v.z * sz);
      const low = 1 - smooth(-0.05, 0.42, v.y), band = noise(v.x * 2.3 + seed, v.y * 5);
      c.copy(iceTone.white).lerp(iceTone.snow, smooth(0.35, 0.8, v.y)).lerp(iceTone.mid, clamp01(low * 0.75 + (band > 0.62 ? (band - 0.62) * 1.8 : 0))).lerp(iceTone.blue, low * low * 0.5);
      col.push(c.r, c.g, c.b);
      deep.push(low * 0.55);
    }
    idx.push(k);
  }
  geo.dispose();
  return iceGeometry(pos, col, deep, idx, 0.5);
}

// The front of the Perito Moreno glacier: a rank of ice towers rising from the lake, each its own
// block with a pointed crest, parted by crevasses that show the dense blue ice; behind them the
// broken surface of the glacier climbs back up the valley. x runs along the face, the face looks
// toward +z, the glacier runs back toward -z.
function arGlacier(seed, L, H) {
  const r = rng(seed);
  const towers = [];
  for (let x = -L / 2 - 10; x < L / 2 + 10;) {
    const w = 3.4 + r() * r() * 11;
    towers.push({
      c: x + w / 2, w, o: 12 * fbm(x / 85 + seed, 0.3) + (r() - 0.5) * 6.5, // bays and buttresses, then each tower's own stand
      h: H * (0.74 + 0.28 * fbm(x / 140 + 2, 1.7) + (r() - 0.5) * 0.34), k: 1 + r() * 1.7, lean: (r() - 0.5) * 0.2, fresh: r() < 0.2, tone: (r() - 0.5) * 0.12,
    });
    x += w * (0.7 + r() * 0.36);
  }
  const nx = Math.round(L / 0.8), ny = 30;
  const near = []; // the towers that reach each column of the grid, and the line their faces stand on
  for (let i = 0; i <= nx; i++) {
    const x = (i / nx - 0.5) * L, list = [];
    let env = -20;
    for (const t of towers) {
      const d = Math.abs(x - t.c);
      if (d < t.w * 0.62 + 7) list.push(t);
      if (d < t.w * 0.5 + 6) env = Math.max(env, t.o);
    }
    near.push({ list, env: env > -20 ? env : 0 });
  }
  const end = (x) => smooth(0, 0.06, x / L + 0.5) * smooth(0, 0.06, 0.5 - x / L);
  const topAt = (x, i) => {
    let y = 0;
    for (const t of near[i].list) {
      const q = Math.abs(x - t.c) / (t.w * 0.62);
      if (q <= 1) y = Math.max(y, t.h * (1 - 0.34 * Math.pow(q, t.k)));
    }
    if (!y) y = H * 0.46;
    return (y + 6.5 * Math.pow(ridged(x * 0.31 + seed, 3.5), 3) + 2.2 * fbm(x * 0.9, 9)) * (0.35 + 0.65 * end(x));
  };
  // the front surface at height y: the union of the towers, so their edges meet in sharp clefts
  const faceAt = (x, y, i) => {
    let z = -99, who = null;
    for (const t of near[i].list) {
      const q = Math.abs(x - t.c - t.lean * y) / (t.w * 0.62);
      if (q > 1) continue;
      const f = t.o - Math.min(t.w, 9) * 0.85 * Math.pow(q, 1.7); // bladed: the flanks meet in arêtes
      if (f > z) { z = f; who = t; }
    }
    if (!who) z = near[i].env - 10;
    return [z, who];
  };
  // thin fissures running up the face, leaning, never quite straight
  const slotAt = (x, y) => Math.pow(1 - Math.abs(noise((x + 0.12 * y + 2.5 * noise(y * 0.09, x * 0.05)) * 0.42 + seed * 5, 0.5) * 2 - 1), 14) * smooth(0.3, 0.55, noise(x * 0.06, y * 0.05 + seed));
  const pos = [], col = [], deep = [], idx = [], c = new THREE.Color();
  const tops = [], crest = [];
  for (let j = 0; j <= ny; j++) {
    for (let i = 0; i <= nx; i++) {
      const x0 = (i / nx - 0.5) * L;
      if (!j) tops.push(topAt(x0, i));
      const top = tops[i], t = j ? Math.pow((j - 1) / (ny - 1), 0.92) : 0, y = j ? t * top : -1.8;
      const x = x0 + 0.3 * fbm(x0 * 1.1, y * 0.4);
      const [zf, who] = faceAt(x, Math.max(0, y), i);
      // where blocks have dropped away: stepped breaks across the towers
      const broken = smooth(0.52, 0.6, noise(x * 0.11 + seed, y * 0.13)) + 0.7 * smooth(0.6, 0.66, noise(x * 0.27, y * 0.31 + seed));
      const rough = 1.15 * fbm(x * 0.55 + seed, y * 0.06, 3) + 0.4 * fbm(x * 1.8, y * 0.55, 2); // fluted downwards
      const slot = j && j < ny ? slotAt(x, y) : 0;
      const z = zf - 2.3 * broken * smooth(0.06, 0.25, t) - 6.5 * t * t - 3.2 * smooth(4, 0.4, y) - 7 * Math.max(0, t - 0.88) + rough - 3.8 * slot;
      pos.push(x, y, z);
      if (j === ny) crest.push([x, top, z]);
      const cav = clamp01((near[i].env - zf) / 6.5 + slot * 0.9);
      const fresh = who?.fresh ? 1 : 0;
      c.copy(iceTone.white).lerp(iceTone.pale, clamp01(0.2 + 1.1 * fbm(x * 0.08 + 4, y * 0.06)));
      c.lerp(iceTone.mid, clamp01(cav * 1.35 - 0.34 + (1 - t) * 0.16 + fresh * 0.34 + broken * 0.12));
      c.lerp(iceTone.blue, clamp01(cav * 1.7 - 0.82 + fresh * 0.22 * (1 - t)));
      c.lerp(iceTone.deep, clamp01(cav * 2.1 - 1.4 + (y < 2 ? 0.25 : 0)));
      const band = noise(x * 0.018 + seed * 3, y * 0.15 + 0.6 * fbm(x / 40, 1));
      if (band > 0.68) c.lerp(iceTone.dirt, (band - 0.68) * 2);
      if (t > 0.8) c.lerp(iceTone.snow, clamp01((t - 0.8) * 4) * (1 - cav));
      c.multiplyScalar(1 + (who?.tone ?? 0));
      col.push(c.r, c.g, c.b);
      deep.push(clamp01(cav * 0.85 - 0.12 + (1 - t) * 0.06 + fresh * 0.15));
    }
  }
  const stitch = (base, cols, rows) => {
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const a = base + j * (cols + 1) + i, d = a + cols + 1;
      idx.push(a, a + 1, d, a + 1, d + 1, d);
    }
  };
  stitch(0, nx, ny);
  // the surface behind: ridges and crevasses lying across the flow, rising up the valley
  const back = [0, 2.5, 6, 11, 17, 25, 36, 50, 70, 98, 140, 200, 270, 345];
  const nb = nx >> 1, base = pos.length / 3;
  back.forEach((dist) => {
    for (let i = 0; i <= nb; i++) {
      const [x, top, z0] = crest[Math.min(nx, i * 2)], z = z0 - dist - (dist ? 3 * fbm(x * 0.09, dist * 0.2) : 0);
      const ridge = ridged(x * 0.028 + 0.6 * fbm(x / 60, z / 60), z * 0.085 + seed);
      const surf = (H * 0.66 + dist * 0.13 + 9 * ridge + 5 * fbm(x / 70, z / 70)) * (0.35 + 0.65 * end(x));
      const k = smooth(0, 16, dist), y = lerp(top, surf, k);
      pos.push(x, dist === back[back.length - 1] ? y - 4 : y, z);
      const crack = clamp01((0.42 - ridge) * 3);
      c.copy(iceTone.white).lerp(iceTone.snow, clamp01(ridge * 1.6 - 0.5)).lerp(iceTone.mid, crack * 0.8).lerp(iceTone.blue, clamp01(crack - 0.55)).lerp(iceTone.pale, clamp01(0.3 + fbm(x / 25, z / 25)));
      const band = noise(x * 0.01 + seed, z * 0.045);
      if (band > 0.7) c.lerp(iceTone.dirt, (band - 0.7) * 1.6);
      col.push(c.r, c.g, c.b);
      deep.push(crack * 0.6);
    }
  });
  stitch(base, nb, back.length - 1);
  const wall = iceGeometry(pos, col, deep, idx, 0.62);
  // brash and calved blocks crowding the foot of the wall
  const lumps = [0, 1, 2].map((v) => iceBlock(seed + v * 13, 1, 0.8, 1, 0));
  const parts = [wall], m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  for (let i = 0; i < 300; i++) {
    const at = Math.floor(r() * nx), x = (at / nx - 0.5) * L, [zf] = faceAt(x, 0, at), out = r() * r() * 30;
    const size = (0.35 + r() * r() * r() * 3.6) * (1 - out / 45);
    m.compose(V(x, 0.05, zf + 0.5 + out), q.setFromEuler(e.set((r() - 0.5) * 0.5, r() * 6.28, (r() - 0.5) * 0.5)), V(size * (0.8 + r() * 0.6), size * (0.4 + r() * 0.5), size));
    parts.push(lumps[i % 3].clone().applyMatrix4(m));
  }
  const out = mergeGeometries(parts);
  out.computeBoundingSphere(); out.computeBoundingBox();
  for (const g of parts) g.dispose();
  for (const g of lumps) g.dispose();
  return out;
}

// Fitz Roy and its neighbour needles: granite towers, polygonal in plan so they carry flat walls and sharp
// arêtes, near vertical for most of their height, with a broken, slanting summit
function arSpire(THREE_, x, z, h, rx, rz, seed, lean = 0) {
  const na = 48, nr = 46, pos = [], idx = [], sides = 5 + (Math.round(seed) % 3);
  const cs = Array.from({ length: sides }, (_, i) => {
    const a = ((i + 0.6 * hash(seed * 7.1 + i * 3.3)) / sides) * TAU, r = 0.72 + 0.55 * hash(seed * 11.3 + i * 5.7);
    return [a, Math.cos(a) * r, Math.sin(a) * r];
  });
  const plan = (a) => { // distance to the polygon along angle a
    let i = cs.findIndex((c) => c[0] > a) - 1;
    if (i < 0) i = sides - 1;
    const p = cs[i], q = cs[(i + 1) % sides], ex = q[1] - p[1], ez = q[2] - p[2], dx = Math.cos(a), dz = Math.sin(a);
    return (p[1] * ez - p[2] * ex) / (dx * ez - dz * ex);
  };
  const pa = hash(seed * 5.3) * TAU;
  for (let j = 0; j <= nr; j++) {
    const t = j / nr;
    for (let i = 0; i <= na; i++) {
      const a = ((i % na) / na) * TAU, ca = Math.cos(a), sa = Math.sin(a);
      const taper = t < 0.24 ? 1.75 - t * 2.9 : t < 0.74 ? 1.054 - (t - 0.24) * 0.5 : 0.804 * (1 - 0.95 * Math.pow((t - 0.74) / 0.26, 1.5));
      const groove = Math.pow(1 - Math.abs(noise(ca * 5.5 + seed, sa * 5.5 + t * 0.9) * 2 - 1), 5);
      const k = plan(a) * taper * (1 - 0.17 * groove + 0.13 * fbm(ca * 2.2 + seed, sa * 2.2 + t * 5) + 0.07 * fbm((i % na) * 1.7 + seed, j * 0.45)) * (j === nr ? 0.05 : 1);
      const slant = 1 - 0.2 * smooth(0.55, 1, t) * (0.5 - 0.5 * Math.cos(a - pa)) - 0.09 * smooth(0.7, 1, t) * noise(ca * 3 + seed * 2, sa * 3);
      pos.push(x + ca * rx * k + lean * t * rx, t * h * slant, z + sa * rz * k);
    }
  }
  for (let j = 0; j < nr; j++) for (let i = 0; i < na; i++) { const a = j * (na + 1) + i, c = a + na + 1; idx.push(a, c, a + 1, a + 1, c, c + 1); }
  const g = new THREE_.BufferGeometry();
  g.setAttribute('position', new THREE_.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  const out = g.toNonIndexed();
  out.computeVertexNormals();
  return out;
}

// snow lying wherever the granite is flat enough to hold it, and dark water streaks down the walls
function arSnow(g, above) {
  const p = g.attributes.position, n = g.attributes.normal, c = g.attributes.color;
  if (!c || !n) return g;
  for (let i = 0; i < p.count; i += 3) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), ny = (n.getY(i) + n.getY(i + 1) + n.getY(i + 2)) / 3;
    const snow = y > above && ny + 0.35 * (noise(x / 9, y / 9 + z / 9) - 0.5) > 0.34;
    const dark = !snow && noise((x + z) / 6, y / 70) > 0.66;
    if (!snow && !dark) continue;
    for (let v = i; v < i + 3; v++) for (let j = 0; j < 3; j++) c.setComponent(v, j, snow ? 0.8 + 0.06 * j : c.getComponent(v, j) * 0.68);
  }
  return g;
}

// streaks of darker rock and ledges of snow (or bare rock on the ice) painted into a far silhouette
function weather(g, streak, ledge, above) {
  const p = g.attributes.position, c = g.attributes.color;
  if (!c) return g;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const k = 1 + streak * fbm((x + z) / 13, y / 90) + 0.12 * fbm(x / 6, y / 7);
    const snowy = above && y > above && noise((x + z) / 24, y / 11) > ledge;
    const rocky = !above && noise((x + z) / 30, y / 16) > 0.68;
    for (let j = 0; j < 3; j++) {
      const v = c.getComponent(i, j) * k;
      c.setComponent(i, j, snowy ? 0.82 + 0.06 * j : rocky ? v * 0.55 : v);
    }
  }
  return g;
}

async function patagoniaInit(assets, kit) {
  const parts = {};
  await prewarm(kit, [['horse', {}, 0], ['sheep', {}, 2], ['sheep', {}, 3]]);
  const S = (t, o = {}) => kit.sign({ w: 3.4, h: 0.7, lines: [{ t, size: 0.38 }], bg: '#5a3a22', fg: '#f4e8c8', border: '#f4e8c8', wear: 1, ...o });
  const signs = {
    r40: S('RUTA 40', { w: 2.4, bg: '#f4f2ea', fg: '#14161a', border: '#14161a' }),
    estancia: S('ESTANCIA LA SOLEDAD', { w: 4.4 }),
    chalten: S('EL CHALTÉN · CAPITAL DEL TREKKING', { w: 6 }),
    cerveza: S('CERVECERÍA ARTESANAL', { w: 4, bg: '#2a3a2a', lit: 0.6 }),
    hostel: S('HOSTERÍA · HOSTEL', { w: 3.6, bg: '#1f4a6a', lit: 0.5 }),
    asado: S('PARRILLA · CORDERO PATAGÓNICO', { w: 5, bg: '#7a2018', lit: 0.5 }),
    glaciar: S('GLACIAR PERITO MORENO', { w: 4.6 }),
  };
  for (let i = 0; i < 3; i++) parts[`ar_shed${i}`] = kit.make((b) => arShed(b, kit, i));
  for (let i = 0; i < 6; i++) parts[`ar_casa${i}`] = kit.make((b) => arHouse(b, kit, i));
  parts.ar_fence = kit.make(arFence);
  parts.ar_pen = kit.make(arPen);
  parts.ar_mill = kit.make(arMill);
  parts.ar_rheaA = kit.make((b) => arRhea(b, false));
  parts.ar_rheaB = kit.make((b) => arRhea(b, true));
  parts.ar_camperA = arCamperVan(kit, '#e6e0cc', '#c8701e');
  parts.ar_camperB = arTruckCamper(kit, '#2f5a4c');
  // ice: the floating bergs and the glacier front share one material, whose inner blue fades with the day
  const iceGlow = { value: 1 }, ice = kit.own(iceMaterial(iceGlow));
  [[2.9, 1.9, 2.1], [2.2, 3.1, 1.8], [3.6, 1.1, 2.6]].forEach(([x, y, z], v) => { parts[`ar_berg${v}`] = { geometry: iceBlock(1040 + v * 7, x, y, z, 3), material: ice, castShadow: false }; });
  await kit.breathe();
  const front = kit.own(arGlacier(5, 640, 56)); // built once, here, not on the road
  await kit.breathe();
  const slab = kit.own(iceBlock(77, 2.6, 2.2, 2.2, 1));
  grow(parts, kit, 'ar_poplar', { species: 'poplar', h: 15, w: 0.9 });
  grow(parts, kit, 'ar_willow', { species: 'willow', h: 7 });
  tuft(parts, kit, 'ar_coiron', 'tussock', 0.6, 0.85, '#f0cc70');
  tuft(parts, kit, 'ar_coiron2', 'tussock', 0.42, 0.65, '#d8b868');
  tuft(parts, kit, 'ar_neneo', 'grass_a', 0.4, 1.0, '#a8a860');
  tuft(parts, kit, 'ar_calafate', 'grass_a', 0.9, 1.0, '#c88038');

  const sign = (f, region, width, s, d) => f.build((b) => { for (const x of [-width / 2 + 0.2, width / 2 - 0.2]) b.beam(V(x, 0, 0), V(x, 1.9, 0), 0.11, 'wood#6a4a2e'); b.sign(region, 0, 1.7, 0.09, { width }); }, s, d, { face: 'driver' });
  const events = {
    r40(f) {
      sign(f, signs.r40, 2.4, f.at, f.half + 2.2);
      for (let i = -3; i < 4; i++) f.put('ar_fence', f.at + i * 8, f.half + 6, { rot: f.heading(f.at) + Math.PI / 2 });
    },
    rheas(f) {
      for (let i = 0; i < 9; i++) {
        const s = f.at + f.rnd() * f.span, d = -(f.half + 7 + f.rnd() * 18);
        f.put(i % 3 ? 'ar_rheaA' : 'ar_rheaB', s, d, { rot: f.rnd() * 6.28, scale: 0.9 + f.rnd() * 0.25 });
      }
    },
    mill(f) {
      f.build(arMill, f.at, -(f.half + 14), { rot: 0.5 });
      for (let i = 0; i < 3; i++) f.put('ar_willow', f.at - 6 + i * 6, -(f.half + 22), {});
    },
    estancia(f) {
      sign(f, signs.estancia, 4.4, f.at - 40, f.half + 3.6);
      f.build((b) => arShed(b, kit, 0), f.at + 8, f.half + 22, { face: 'road' });
      f.build((b) => arShed(b, kit, 1), f.at - 18, f.half + 18, { face: 'road' });
      for (let i = 0; i < 20; i++) f.put('ar_poplar', f.at - 34 + i * 3.6, f.half + 34 + (i % 2) * 1.6, { scale: 0.85 + f.rnd() * 0.3 });
      for (let i = -5; i <= 5; i++) f.put('ar_fence', f.at + i * 8, f.half + 6, { rot: f.heading(f.at) + Math.PI / 2 });
    },
    shearing(f) {
      f.put('ar_pen', f.at, f.half + 11, {});
      f.put('ar_pen', f.at + 9, f.half + 11, {});
      f.build((b) => {
        const rnd = kit.rng(1050);
        for (let k = 0; k < 16; k++) { // penned sheep, seen close: merinos crowded nose to tail
          const x = -3 + (k % 6) * 1.2 + rnd() * 0.3 + (k > 11 ? 8 : 0), z = -2.5 + Math.floor((k % 12) / 6) * 2.2 + rnd();
          figure(b, 'sheep', { coat: 'merino', pose: k % 5 === 2 ? 'graze' : 'stand', turn: (rnd() - 0.5) * 0.9, x: x + 0.2, z, ry: Math.PI / 2 + (rnd() - 0.5) * 1.3, scale: 0.9 + rnd() * 0.12, detail: 2 });
        }
        for (let k = 0; k < 10; k++) ball(b, 6.5 + (k % 4) * 0.5, 0.2 + Math.floor(k / 4) * 0.3, 2.6, 0.3, 'fabric#f0e8d4', { seg: 8, steps: 5, sy: 0.75 });
      }, f.at, f.half + 11);
    },
    gauchos(f) {
      // saddled criollo horses at the hitching rail
      for (let i = 0; i < 3; i++) f.build((b) => {
        const coat = ['#7a3a1c', '#2a1c14', '#b89466'][i];
        donkey(b, { coat, horse: true });
        // the recado: a blanket, the sheepskin over it and a broad girth
        const h = hug('horse', { coat: [coat, '#1c1410', '#d8d0c0'], scale: 0.86 });
        drape(b, h, { z0: -0.36, z1: 0.24, a: 1.45, mat: 'fabric#8a2a22', trim: 'fabric#e8e0c8', rows: 5, cols: 12 });
        drape(b, h, { z0: -0.24, z1: 0.14, a: 0.95, lift: 0.05, mat: 'fabric#e8e0c8', rows: 4, cols: 10 });
        strap(b, h.ring(-0.02, -3.0, 3.0, 20, 0.055), 0.08, 'fabric#4a3018');
      }, f.at + i * 3, f.half + 4.6, { rot: f.heading(f.at) + Math.PI / 2 + 0.2 * (i - 1), scale: 1.2 });
      f.build((b) => { for (const x of [-4.5, 0, 4.5]) b.beam(V(x, 0, 0), V(x, 1.2, 0), 0.12, 'wood#6a4a2e'); b.beam(V(-4.8, 1.1, 0), V(4.8, 1.1, 0), 0.1, 'wood#7a5a3a'); }, f.at + 3, f.half + 3.4, { face: 'road' });
    },
    asado(f) {
      // lamb on iron crosses around a wood fire
      f.build((b) => {
        const rnd = kit.rng(1060);
        for (let k = 0; k < 4; k++) {
          const a = (k / 4) * TAU + 0.6, x = Math.cos(a) * 1.25, z = Math.sin(a) * 1.25;
          const top = V(x * 0.55, 1.5, z * 0.55), side = V(-Math.sin(a), 0, Math.cos(a));
          b.beam(V(x, 0, z), top, 0.05, 'metal#2a2a2a');
          for (const q of [0.55, 0.85]) b.beam(V(x, 0, z).lerp(top, q).addScaledVector(side, -0.35), V(x, 0, z).lerp(top, q).addScaledVector(side, 0.35), 0.04, 'metal#2a2a2a');
          limb(b, V(x, 0, z).lerp(top, 0.45), V(x, 0, z).lerp(top, 0.92), 0.2, 0.14, 'paint#8a3a18', 7);
        }
        for (let k = 0; k < 7; k++) { const a = rnd() * TAU; limb(b, V(Math.cos(a) * 0.45, 0.03, Math.sin(a) * 0.45), V(0, 0.25, 0), 0.06, 0.05, 'bark#3a2a20', 5); }
        for (let k = 0; k < 9; k++) { const a = rnd() * TAU; b.blade(V(Math.cos(a) * 0.18, 0.1, Math.sin(a) * 0.18), V(-Math.cos(a) * 0.18, 0.1, -Math.sin(a) * 0.18), V((rnd() - 0.5) * 0.2, 0.45 + rnd() * 0.45, 0), { l: 'paint', c: '#ffa020', glow: 2.8, glowColor: '#ff7a18' }); }
        for (const x of [-2.6, 3.6]) for (const z of [-1.8, 1.4]) b.beam(V(x, 0, z), V(x, 2.6, z), 0.12, 'wood#6a4a2e');
        b.sign(signs.asado, 0.5, 3.0, 1.45, { width: 4.6 });
      }, f.at, -(f.half + 6), { face: 'road' });
    },
    village(f) {
      sign(f, signs.chalten, 6, f.at, f.half + 4);
    },
    brewery(f) {
      f.build((b) => {
        arHouse(b, kit, 3);
        b.sign(signs.cerveza, 0, 2.75, 3.2, { width: 4 });
        for (let k = 0; k < 2; k++) cafeSet(b, -2 + k * 3.6, 0, 4.6, { top: 'wood#8a5a34', seat: 'wood#6a4426' });
        for (let k = 0; k < 5; k++) { b.cyl(4.4, k < 3 ? 0 : 0.8, 1 + (k % 3) * 0.7, 0.3, 0.3, 0.8, 'wood#7a5232', { seg: 10 }); }
      }, f.at, -(f.half + 8), { face: 'road' });
    },
    hostel(f) {
      f.build((b) => { arHouse(b, kit, 1); b.sign(signs.hostel, 0, 2.8, 3.2, { width: 3.6 }); }, f.at, f.half + 8, { face: 'road' });
    },
    trek(f) {
      // trailhead: wooden map board and resting packs
      f.build((b) => {
        for (const x of [-1.2, 1.2]) b.beam(V(x, 0, 0), V(x, 2.2, 0), 0.12, 'wood#6a4a2e');
        b.box(-1.35, 0.9, -0.05, 1.35, 1.95, 0.05, 'wood#5a3a22', { bottom: true });
        b.quad(V(-1.2, 1.0, 0.06), V(1.2, 1.0, 0.06), V(1.2, 1.85, 0.06), V(-1.2, 1.85, 0.06), 'paint#d8d4b0');
        for (let k = 0; k < 14; k++) b.beam(V(-1 + k * 0.15, 1.3 + 0.25 * noise(k * 0.7, 3), 0.075), V(-0.85 + k * 0.15, 1.3 + 0.25 * noise((k + 1) * 0.7, 3), 0.075), 0.02, 'paint#c8301e');
        b.gable(0, 2.2, 0, 2.9, 0.6, 0.3, 'wood#6a4a2e', { over: 0.15, wall: 'wood#6a4a2e' });
        for (let k = 0; k < 3; k++) { const x = 2 + k * 0.6; b.box(x, 0, -0.2, x + 0.4, 0.62, 0.15, `fabric${['#c8301e', '#1f6a9a', '#d8901a'][k]}`); ball(b, x + 0.2, 0.72, -0.02, 0.16, 'fabric#3a4a3a', { seg: 7, steps: 4 }); b.beam(V(x + 0.5, 0, 0.3), V(x + 0.45, 1.2, 0.1), 0.025, 'metal#a8acb0'); }
      }, f.at, -(f.half + 3.6), { face: 'road' });
    },
    bridge(f) {
      // a timber footbridge over a milky glacial stream beside the road
      f.build((b) => {
        for (let x = -7; x < 7; x += 0.5) { const y = 1.1 - (x * x) / 80; b.box(x, y, -0.9, x + 0.46, y + 0.1, 0.9, 'wood#9a7a56', { bottom: true }); }
        for (const z of [-0.85, 0.85]) for (let x = -7; x <= 7; x += 1.75) { const y = 1.15 - (x * x) / 80; b.beam(V(x, y, z), V(x, y + 0.95, z), 0.09, 'wood#7a5a3a'); if (x < 7) b.beam(V(x, y + 0.95, z), V(x + 1.75, 1.15 - ((x + 1.75) ** 2) / 80 + 0.95, z), 0.07, 'wood#8a6a46'); }
      }, f.at, f.half + 13, { rot: f.heading(f.at) });
    },
    bergs(f) {
      for (let i = 0; i < 36; i++) f.put(`ar_berg${i % 3}`, f.at + (f.rnd() - 0.5) * f.span, -(f.half + 18 + f.rnd() * f.rnd() * 105), { y: f.level - 0.15, rot: f.rnd() * 6.28, scale: 0.35 + f.rnd() * f.rnd() * 1.9 });
    },
    glacier(f) {
      const m = new THREE.Mesh(front, ice);
      m.position.copy(f.pos(f.at, -(f.half + 135), f.level));
      m.rotation.y = f.heading(f.at) + Math.PI / 2; // the face looks across the lake at the road
      f.group.add(m);
      // slabs breaking from the face and the spray they raise
      const bits = [];
      for (let i = 0; i < 14; i++) { const c = new THREE.Mesh(slab, ice); c.visible = false; f.group.add(c); bits.push(c); }
      const base = f.pos(f.at + 25, -(f.half + 126), f.level);
      return {
        update({ t }) {
          const u = (t % 14) / 3.2;
          bits.forEach((c, i) => {
            const k = u - i * 0.02;
            c.visible = k > 0 && k < 1.5;
            if (!c.visible) return;
            const fall = Math.min(1, k), h = 34 * (1 - fall * fall), sp = Math.max(0, k - 1);
            const a = hash(i * 7.3) * TAU;
            c.position.set(base.x + Math.cos(a) * (2 + i * 0.4 + sp * 22), base.y + h + hash(i) * 6 * (1 - fall) + Math.sin(sp * 6) * 4, base.z + Math.sin(a) * (2 + i * 0.4 + sp * 22));
            c.scale.setScalar(k < 1 ? 0.5 + hash(i * 3) * 1.2 : Math.max(0.05, (1.5 - k) * 1.6));
            c.rotation.set(t * 2 + i, t + i * 2, 0);
          });
        },
      };
    },
    walkway(f) {
      // the steel walkways and balconies facing the ice
      for (let k = -5; k <= 5; k++) {
        f.build((b) => {
          b.box(-4, -0.05, -1.2, 4, 0.06, 1.2, 'metal#6a7074', { bottom: true });
          for (let x = -4; x <= 4; x += 2) { b.beam(V(x, -3, -1.1), V(x, 0, -1.1), 0.1, 'metal#5a5e62'); b.beam(V(x, 0, -1.15), V(x, 1.1, -1.15), 0.06, 'metal#4a4e52'); }
          for (const y of [0.55, 1.1]) b.beam(V(-4, y, -1.15), V(4, y, -1.15), 0.06, 'metal#7a8084');
        }, f.at + k * 8, -(f.half + 7 + (Math.abs(k) % 2) * 1.2), { rot: f.heading(f.at + k * 8) + Math.PI / 2, y: f.roadY(f.at + k * 8) - 0.2 });
      }
      sign(f, signs.glaciar, 4.6, f.at - 50, f.half + 3.2);
    },
  };

  return {
    parts,
    events,
    setNight(n) { iceGlow.value = 1 - 0.88 * n; },
    populate(f) {
      const h = f.half;
      for (let s = f.s0 + 4; s < f.s0 + f.length; s += 8) {
        const seg = f.segmentAt(s), id = seg.id, rot = f.heading(s);
        if (id === 'estepa' || id === 'estancia') {
          for (const side of [-1, 1]) if (f.free(s, side * (h + 7.5), 0.5) && (id === 'estepa' || side < 0)) f.put('ar_fence', s, side * (h + 7.5), { rot: rot + Math.PI / 2 });
        } else if (id === 'chalten') {
          for (const side of [-1, 1]) {
            if (s % 16 < 8 && f.free(s, side * (h + 10), 4)) f.put(`ar_casa${Math.floor(hash(s * 0.31 + side * 4) * 6)}`, s + (hash(s) - 0.5) * 4, side * (h + 9 + hash(s * side) * 4), { face: 'road' });
            if (hash(s * 1.9 + side) > 0.55 && f.free(s, side * (h + 26), 4)) f.put(`ar_casa${Math.floor(hash(s * 0.91) * 6)}`, s, side * (h + 24 + hash(s * 3) * 22), { face: 'road', rot: (hash(s) - 0.5) * 0.8 });
          }
        }
      }
    },
    backdrop(b) {
      // bare steppe ranges and, behind them, the ice-capped Andes
      b.range({ r0: 950, r1: 1900, na: 340, nr: 30, height: (x, z, th, t) => b.crest(t, x, z) * b.sunGap(th, 0.35) * (20 + 90 * Math.max(0, b.ridged(x / 520, z / 520) - 0.3)) },
        { rock: '#8a7058', rock2: '#a89474', veg: '#8a7438', vegLine: 130, vegAmt: 0.8, strata: 0.4, haze: 0.4, bump: 0.7 }, -26);
      b.range({ r0: 2000, r1: 3200, na: 420, nr: 44, height: (x, z, th, t) => b.crest(t, x, z) * b.sunGap(th, 0.3) * (90 + 330 * Math.pow(Math.max(0, b.ridged(x / 640 + 7, z / 640) - 0.25), 1.2)) },
        { rock: '#5a5660', rock2: '#77727a', snowLine: 170, snowAmt: 1, streak: 1, haze: 0.45, bump: 1, ice: 0.5 }, -30);
      // Fitz Roy with Poincenot and the other needles, above El Chaltén
      const G = b.THREE, granite = new G.Color('#a59a92'), snow = new G.Color('#eef2f8');
      const rock = [
        arSpire(G, 0, 0, 440, 95, 75, 1, 0.1), arSpire(G, -105, 25, 300, 55, 50, 2, -0.2), arSpire(G, -170, 35, 250, 30, 28, 3, -0.3),
        arSpire(G, 112, 10, 340, 46, 44, 4, 0.25), arSpire(G, 180, 30, 262, 34, 34, 5, 0.2), arSpire(G, 238, 40, 215, 26, 28, 6), arSpire(G, 55, 45, 300, 60, 40, 8),
      ].map((g) => arSnow(weather(b.dress(g, granite, 0), 0.3, 0.74, 150), 60));
      b.landmark(b.mergeGeometries(rock), -99, 1600, 0.24, -20);
      const white = [[-250, 70, 190, 120], [-80, 110, 150, 150], [90, 105, 165, 140], [270, 80, 150, 110], [0, 140, 105, 260]].map(([x, z, h, r], i) => weather(b.dress(arSpire(G, x, z, h, r, r * 0.6, 20 + i), snow, 0), 0.2, 0.3, 0));
      b.landmark(b.mergeGeometries(white), -99, 1600, 0.24, -30);
    },
  };
}

const AR_STEPPE = { land: ['soil', [1.3, 1.08, 0.72]], verge: ['soil', [1.18, 1.02, 0.8]], shore: ['sand', [1.0, 0.98, 0.9]], rock: { above: 30, tint: [1.0, 0.86, 0.68] } };
const AR_WOOD = { land: ['meadow', [1.25, 0.9, 0.45]], verge: ['soil', [1.05, 0.92, 0.76]], shore: ['sand', [0.9, 0.92, 0.94]], rock: { above: 24, tint: [0.84, 0.82, 0.84] }, forest: 1 };
const arPlain = hills({ amp: 6, from: 30, reach: 140, scale: 140, rise: 3 });
const arRise = hills({ amp: 20, from: 40, reach: 140, scale: 170, rise: 8 });
const arTownLand = flat({ drop: 0.1, rough: 0.6 });
const arFoot = hills({ amp: 22, from: 30, reach: 110, scale: 100, rise: 26 });
const arStream = river({ from: 18, width: 16, depth: 2, far: 18 });
const arLakeSide = lake({ from: 9, shore: 5, width: 330, depth: 8, far: 90, farScale: 110 });
const arHill = mountains({ height: 80, from: 26, reach: 200, scale: 130 });
const arLenga = (side, from = 7, k = 1) => [
  { kind: 'broad', per100: 14 * k, d: [from, 40], side, h: [4.5, 9], tint: '#ff7428' },
  { kind: 'broad', per100: 12 * k, d: [from + 2, 60], side, h: [5, 11], tint: '#ffbc30' },
  { kind: 'broad', per100: 6 * k, d: [from, 50], side, h: [3, 7], tint: '#e8442a' },
  { kind: 'ar_calafate', per100: 22 * k, d: [5, 12], side },
];

const PLACE_PATAGONIA = {
  id: 'ar-patagonia',
  country: 'Argentina', name: 'Patagonia · Ruta 40', flag: '🇦🇷', continent: 'south-america', leftHand: false,
  blurb: 'Thảo nguyên lộng gió của Ruta 40, đàn guanaco, tháp đá Fitz Roy, rừng lenga đỏ vàng và bức tường băng Perito Moreno',
  kind: ['desert', 'mountain', 'lake'],
  season: 'autumn',
  road: { lanes: 2, laneWidth: 3.5, shoulder: 0.8, surface: 'asphalt', tint: '#d0c8bc', bend: 0.45, height: (s) => 4.2 + 2.4 * Math.sin(s / 330) + 5 * smooth(1800, 2600, s) * (1 - smooth(4200, 4700, s)), markings: { centre: 'dashed-yellow', edge: 'white' } },
  water: { level: 0, color: '#4aa8b0', mix: 0.85, waves: 0.35 },
  times: { dawn: 4, day: 4, sunset: 4, night: 1 },
  weather: { clear: 6, overcast: 3, rain: 0.6, storm: 0.2, snow: 0.5, fog: 0.4 },
  air: { tint: '#c4d4e8', mix: 0.07, near: 400, far: 3000 },
  life: [],
  traffic: {
    density: 0.12,
    mix: { pickup: 2.5, suv: 1, sedan: 0.6, trailer: 0.6, moto: 0.7, bicycle: 0.3, bus: 0.4 },
    local: [
      { id: 'camper-cam', part: 'ar_camperA', kmh: 70, share: 1.2, reason: 'Xe phượt cắm trại của khách đi dọc Ruta 40' },
      { id: 'camper-xanh', part: 'ar_camperB', kmh: 65, share: 0.8, reason: 'Xe du lịch đường dài ở Patagonia' },
    ],
  },
  people: {
    density: 0.15,
    dress: ['boina (mũ nồi gaucho)', 'khăn quàng cổ', 'quần bombacha', 'ủng da', 'poncho len', 'áo gió chống lạnh', 'ba lô leo núi'],
    activities: ['cưỡi ngựa lùa cừu', 'uống trà mate', 'nướng cừu asado', 'đi bộ đường dài', 'chụp ảnh sông băng', 'đạp xe đường dài'],
  },
  signs: { style: 'vienna', name: 'RUTA 40', alt: 'Santa Cruz' },
  authentic: {
    r40: 'Quốc lộ 40 huyền thoại chạy dọc chân dãy Andes',
    animals: 'Guanaco hoang trên thảo nguyên, cừu và ngựa của estancia',
    rheas: 'Đà điểu choique (rhea nhỏ) của Patagonia',
    mill: 'Cối xay gió bơm nước cho gia súc',
    estancia: 'Estancia chăn cừu: nhà mái tôn đỏ sau hàng dương chắn gió',
    shearing: 'Mùa xén lông: cừu trong chuồng gỗ và bao len',
    gauchos: 'Ngựa criollo của gaucho buộc bên thanh gỗ',
    asado: 'Cordero al asador: cừu nướng trên giá sắt quanh bếp củi',
    village: 'Làng El Chaltén dưới chân Fitz Roy',
    brewery: 'Quán bia thủ công của dân leo núi',
    hostel: 'Nhà trọ cho khách đi bộ đường dài',
    trek: 'Điểm xuất phát đường mòn đi Laguna de los Tres',
    bridge: 'Cầu gỗ qua suối nước băng tan',
    bergs: 'Tảng băng trôi trên hồ Argentino',
    glacier: 'Sông băng Perito Moreno: vách băng cao hàng chục mét, từng khối đổ xuống hồ',
    walkway: 'Hệ thống lối đi bằng thép ngắm sông băng',
    birds: 'Thần ưng Andes và hồng hạc Chile ở các hồ Santa Cruz',
    waterfall: 'Thác Chorrillo del Salto gần El Chaltén',
  },
  route: {
    length: 6400, limit: 80,
    zones: [{ from: 0, limit: 90 }, { from: 2500, limit: 40 }, { from: 3450, limit: 70 }, { from: 5000, limit: 50 }],
    blend: 140,
    segments: [
      {
        at: 0, id: 'estepa', name: 'Thảo nguyên Ruta 40', terrain: sides(arPlain, arRise), ground: AR_STEPPE,
        plants: [
          { kind: 'ar_coiron', per100: 150, d: [6.5, 34] },
          { kind: 'ar_coiron2', per100: 110, d: [5.4, 60] },
          { kind: 'ar_neneo', per100: 26, d: [6, 30] },
          { kind: 'rock', per100: 4, d: [8, 50], h: [0.3, 1.2], tint: '#b09474' },
        ],
      },
      {
        at: 1400, id: 'estancia', name: 'Estancia chăn cừu', terrain: sides(arPlain), ground: AR_STEPPE,
        plants: [
          { kind: 'ar_coiron', per100: 110, d: [5.6, 50] },
          { kind: 'ar_neneo', per100: 20, d: [6, 30] },
          { kind: 'ar_poplar', every: 9, d: [62, 63], side: 'right', scale: [0.8, 1.1] },
          { kind: 'ar_poplar', per100: 4, d: [26, 60], side: 'left', scale: [0.7, 1.1] },
          { kind: 'ar_willow', per100: 2, d: [14, 30], side: 'left' },
        ],
      },
      {
        at: 2550, id: 'chalten', name: 'El Chaltén dưới Fitz Roy', terrain: sides(arTownLand, arFoot), ground: AR_STEPPE, verge: 1.4,
        plants: [
          { kind: 'ar_coiron', per100: 70, d: [5.6, 40] },
          { kind: 'ar_calafate', per100: 14, d: [6, 30] },
          { kind: 'broad', per100: 8, d: [18, 60], h: [4, 8], tint: '#e8961c' },
          { kind: 'ar_poplar', per100: 3, d: [20, 50], scale: [0.6, 0.9] },
        ],
      },
      {
        at: 3500, id: 'lenga', name: 'Rừng lenga mùa thu', terrain: sides(arStream, arFoot), ground: AR_WOOD,
        plants: [
          ...arLenga('right', 6.5, 1.5),
          ...arLenga('left', 6.5, 0.8),
          { kind: 'fir', per100: 8, d: [30, 110], h: [8, 15], tint: '#3a5438' },
          { kind: 'ar_coiron', per100: 40, d: [5.4, 16] },
          { kind: 'rock', per100: 8, d: [8, 40], h: [0.4, 1.6], tint: '#a8a49c' },
        ],
      },
      {
        at: 4950, id: 'glaciar', name: 'Sông băng Perito Moreno', terrain: sides(arLakeSide, arHill), ground: AR_WOOD,
        plants: [
          ...arLenga('right', 7, 1.2),
          { kind: 'fir', per100: 14, d: [24, 90], side: 'right', h: [8, 14], tint: '#35503a' },
          { kind: 'broad', per100: 3, d: [6, 7.5], side: 'left', h: [1.5, 3], tint: '#d8521c' },
          { kind: 'rock', per100: 24, d: [8, 14], side: 'left', h: [0.6, 2], tint: '#9a968e' },
        ],
      },
    ],
    events: [
      { at: 110, span: 30, kind: 'r40', name: 'Ruta 40' },
      { at: 330, span: 90, kind: 'animals', name: 'Đàn guanaco', params: { species: 'llama', d: 15, count: 11 }, clear: [9, 30] },
      { at: 600, span: 50, kind: 'rheas', name: 'Choique chạy trên đồng' },
      { at: 870, span: 12, kind: 'mill', name: 'Cối xay gió', clear: [-28, -8] },
      { at: 1100, kind: 'birds', name: 'Thần ưng Andes', params: { species: 'condor', d: -45, count: 3, height: 38 } },
      { at: 1290, span: 60, kind: 'animals', name: 'Guanaco bên đường', params: { species: 'llama', d: -12, count: 6 } },
      { at: 1540, span: 70, kind: 'estancia', name: 'Estancia La Soledad', clear: [6, 42], lead: 900 },
      { at: 1750, span: 16, kind: 'shearing', name: 'Chuồng xén lông cừu', clear: [5, 18] },
      { at: 1960, span: 80, kind: 'animals', name: 'Đàn cừu', params: { species: 'sheep', d: -16, count: 22 }, clear: [-32, -9] },
      { at: 2180, span: 10, kind: 'gauchos', name: 'Ngựa của gaucho', clear: [3, 8] },
      { at: 2390, span: 10, kind: 'asado', name: 'Cừu nướng kiểu Patagonia', clear: [-12, -3] },
      { at: 2600, span: 16, kind: 'village', name: 'Chào mừng tới El Chaltén', clear: [3, 8] },
      { at: 2850, span: 14, kind: 'brewery', name: 'Quán bia leo núi', clear: [-16, -4] },
      { at: 3080, span: 14, kind: 'hostel', name: 'Nhà trọ', clear: [5, 14] },
      { at: 3330, span: 10, kind: 'trek', name: 'Đầu đường mòn', clear: [-7, -3] },
      { at: 3600, span: 20, kind: 'bridge', name: 'Cầu gỗ', clear: [8, 20] },
      { at: 3880, span: 60, kind: 'animals', name: 'Ngựa trong rừng thu', params: { species: 'horse', d: 10, count: 5 }, clear: [8, 18] },
      { at: 4150, kind: 'waterfall', name: 'Chorrillo del Salto', params: { d: 40, height: 22, width: 7 }, clear: [8, 52] },
      { at: 4420, kind: 'birds', name: 'Hồng hạc trên hồ', params: { species: 'flamingo', d: -26, count: 12, height: 12 } },
      { at: 4640, span: 10, kind: 'trek', name: 'Lối đi ngắm núi', clear: [-7, -3] },
      { at: 4850, span: 20, kind: 'bridge', name: 'Cầu qua suối băng', clear: [8, 20] },
      { at: 5120, span: 220, kind: 'bergs', name: 'Băng trôi' },
      { at: 5400, span: 40, kind: 'glacier', name: 'Vách băng Perito Moreno', lead: 1500, trail: 500 },
      { at: 5620, span: 90, kind: 'walkway', name: 'Lối đi trên cao ngắm băng', clear: [-12, -5] },
      { at: 5900, span: 220, kind: 'bergs', name: 'Vịnh băng' },
      { at: 6120, kind: 'birds', name: 'Thần ưng trên sông băng', params: { species: 'condor', d: -60, count: 2, height: 45 } },
      { at: 6300, span: 30, kind: 'r40', name: 'Đường về' },
    ],
  },
  init: patagoniaInit,
};

/* =====================================================================================
   NEW YORK, in autumn. Brooklyn's brownstone stoops, the gothic stone arches and web of cables of
   the Brooklyn Bridge with Manhattan ahead, cast-iron lofts and rooftop water tanks downtown,
   the Washington Square arch, the theatre district and Central Park in full colour.
   ===================================================================================== */
const NY_AUTUMN = ['fabric#d8641c', 'fabric#e8a020', 'fabric#b83a1c', 'fabric#c88a1c'];

// a window with its stone lintel and sill, on the plane z
function nyWindow(b, x, y, z, w, h, stone) {
  b.quad(V(x - w / 2, y, z + 0.02), V(x + w / 2, y, z + 0.02), V(x + w / 2, y + h, z + 0.02), V(x - w / 2, y + h, z + 0.02), 'window');
  b.box(x - w / 2 - 0.12, y + h, z - 0.02, x + w / 2 + 0.12, y + h + 0.24, z + 0.14, stone);
  b.box(x - w / 2 - 0.08, y - 0.14, z - 0.02, x + w / 2 + 0.08, y, z + 0.16, stone);
  b.box(x - 0.03, y, z + 0.02, x + 0.03, y + h, z + 0.05, 'paint#f0ece0');
  b.box(x - w / 2, y + h * 0.52, z + 0.02, x + w / 2, y + h * 0.52 + 0.05, z + 0.05, 'paint#f0ece0');
}
// iron fire escape zig-zagging down a front
function nyFireEscape(b, x, y0, floors, fh, z, w = 3.2) {
  const iron = 'metal#24282a';
  for (let f = 0; f < floors; f++) {
    const y = y0 + f * fh;
    b.box(x - w / 2, y - 0.06, z, x + w / 2, y, z + 0.95, iron, { bottom: true });
    b.railing(V(x - w / 2, y, z + 0.92), V(x + w / 2, y, z + 0.92), 0.95, iron, { gap: 0.28, post: 0.03 });
    for (const s of [-1, 1]) b.railing(V(x + (s * w) / 2, y, z), V(x + (s * w) / 2, y, z + 0.92), 0.95, iron, { gap: 0.3, post: 0.03 });
    if (f > 0) {
      const dir = f % 2 ? 1 : -1;
      for (const q of [0.35, 0.8]) b.beam(V(x - dir * (w / 2 - 0.5), y - fh, z + q), V(x + dir * (w / 2 - 0.5), y, z + q), 0.07, iron);
      for (let k = 1; k < 9; k++) { const t = k / 9, px = x - dir * (w / 2 - 0.5) * (1 - 2 * t), py = y - fh + fh * t; b.beam(V(px, py, z + 0.35), V(px, py, z + 0.8), 0.045, iron); }
    }
  }
}
// wooden water tank on its steel legs
function nyTank(b, x, y, z) {
  for (const [p, q] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) b.beam(V(x + p * 1.1, y, z + q * 1.1), V(x + p * 1.0, y + 2, z + q * 1.0), 0.14, 'metal#3a3c3e');
  b.cyl(x, y + 2, z, 1.6, 1.55, 3.0, 'wood#7a5a3c', { seg: 14 });
  for (const q of [2.4, 3.4, 4.5]) b.cyl(x, y + q, z, 1.62, 1.62, 0.08, 'metal#2a2c2e', { seg: 14, cap: false });
  b.lathe(x, y + 5, z, [[1.75, 0], [0.1, 1.0]], 'wood#4a3828', { seg: 14 });
}
// the Brooklyn brownstone: high stoop, bay or flat front, heavy cornice
function nyBrownstone(b, kit, i) {
  const rnd = kit.rng(1100 + i), w = 6.2, d = 8, zf = d / 2, floors = i % 3 === 2 ? 4 : 3, fh = 3.3, base = 1.9;
  const stone = ['stone#8a5a46', 'stone#7a4a38', 'brick#a8543c', 'stone#9a6a50', 'brick#8a3a2c', 'stone#b8947a'][i];
  const trim = i % 2 ? 'stone#c8a88a' : 'stone#6a4032';
  const H = base + floors * fh;
  b.box(-w / 2, -3, -d / 2, w / 2, base, zf, 'stone#7a5a4a');
  b.box(-w / 2, base, -d / 2, w / 2, H, zf - 0.02, stone, { top: false });
  const bayX = i % 2 ? -1.4 : 1.4;
  if (i % 3 !== 1) { // the three-sided bay
    b.at(bayX, 0, zf - 0.02, 0, () => {
      const P = [[-1.5, 0], [-0.9, 0.75], [0.9, 0.75], [1.5, 0]];
      for (let k = 0; k < 3; k++) {
        const [x0, z0] = P[k], [x1, z1] = P[k + 1];
        b.quad(V(x0, -1, z0), V(x1, -1, z1), V(x1, H - fh * (floors > 3 ? 1 : 0), z1), V(x0, H - fh * (floors > 3 ? 1 : 0), z0), stone);
      }
      const top = H - fh * (floors > 3 ? 1 : 0);
      b.quad(V(-1.5, top, 0), V(-0.9, top, 0.75), V(0.9, top, 0.75), V(1.5, top, 0), trim);
      for (let f = 0; f * fh + base < top - 0.5; f++) {
        nyWindow(b, 0, base + f * fh + 0.8, 0.75, 1.15, 1.9, trim);
        for (const s of [-1, 1]) b.at(s * 1.2, 0, 0.375, s * 0.896, () => nyWindow(b, 0, base + f * fh + 0.8, 0, 0.6, 1.9, trim));
      }
      nyWindow(b, 0, 0.35, 0.75, 1.1, 1.0, trim);
    });
  } else {
    for (let f = 0; f < floors; f++) nyWindow(b, bayX, base + f * fh + 0.8, zf, 1.3, 1.9, trim), nyWindow(b, bayX + 1.55 * (bayX > 0 ? -1 : 1), base + f * fh + 0.8, zf, 0.9, 1.9, trim);
    nyWindow(b, bayX, 0.35, zf, 1.1, 1.0, trim);
  }
  const dx = -bayX;
  for (let f = 1; f < floors; f++) nyWindow(b, dx, base + f * fh + 0.8, zf, 1.2, 1.9, trim);
  // the doorway with its hood, and the stoop coming down to the pavement
  b.box(dx - 0.9, base, zf - 0.02, dx + 0.9, base + 3.0, zf + 0.12, trim);
  b.quad(V(dx - 0.62, base, zf + 0.13), V(dx + 0.62, base, zf + 0.13), V(dx + 0.62, base + 2.6, zf + 0.13), V(dx - 0.62, base + 2.6, zf + 0.13), pick(rnd, ['door#3a2418', 'door#1f3a2a', 'door#7a1f1a', 'door#1f2a3a']));
  b.box(dx - 1.05, base + 3.0, zf - 0.02, dx + 1.05, base + 3.22, zf + 0.5, trim, { bottom: true });
  const steps = 10;
  for (let k = 0; k < steps; k++) b.box(dx - 0.95, -0.2, zf + k * 0.27, dx + 0.95, base - (k * base) / steps, zf + 0.9 + k * 0.27, 'stone#9a7a66');
  for (const s of [-1, 1]) {
    const top = V(dx + s * 0.92, base + 0.95, zf + 0.4), foot = V(dx + s * 0.92, 0.95, zf + steps * 0.27 + 0.6);
    b.beam(top, foot, 0.07, 'metal#1e2224');
    for (let k = 0; k <= 8; k++) { const p = top.clone().lerp(foot, k / 8); b.beam(p, V(p.x, p.y - 0.95, p.z), 0.04, 'metal#1e2224'); }
    b.box(foot.x - 0.16, 0, foot.z - 0.02, foot.x + 0.16, 1.2, foot.z + 0.3, 'stone#7a5a4a');
  }
  // pumpkins and mums for autumn
  for (let k = 0; k < 4; k++) if (rnd() < 0.7) {
    const s = k % 2 ? 1 : -1, z = zf + 0.7 + k * 0.6, y = base - (Math.floor((z - zf) / 0.27) * base) / steps, r = 0.15 + rnd() * 0.1;
    ball(b, dx + s * 0.62, y + r * 0.7, z, r, 'paint#e06a10', { seg: 10, steps: 6, sy: 0.75 });
    b.beam(V(dx + s * 0.62, y + r * 1.3, z), V(dx + s * 0.62, y + r * 1.75, z), 0.035, 'wood#5a6a2a');
  }
  herbs(b, rnd, bayX, 0.55, zf + 1.4, 0.45, 60, NY_AUTUMN, 0.16);
  b.box(bayX - 0.55, 0, zf + 0.95, bayX + 0.55, 0.45, zf + 1.85, 'wood#3a2a22');
  // iron area railing
  b.railing(V(bayX - 1.6, 0, zf + 2.4), V(bayX + 1.6, 0, zf + 2.4), 1.0, 'metal#1e2224', { gap: 0.2, post: 0.035 });
  // bracketed cornice
  b.box(-w / 2, H, zf - 0.3, w / 2, H + 0.3, zf + 0.35, trim, { bottom: true });
  b.box(-w / 2, H + 0.3, zf - 0.2, w / 2, H + 0.62, zf + 0.6, trim, { bottom: true });
  for (let x = -w / 2 + 0.3; x < w / 2; x += 0.62) b.box(x - 0.09, H - 0.25, zf, x + 0.09, H + 0.3, zf + 0.5, trim);
  b.box(-w / 2, H, -d / 2, w / 2, H + 0.1, zf - 0.2, 'concrete#4a4642');
}
// red brick walk-up and cast-iron loft fronts with shops, fire escapes and rooftop tanks
function nyLoft(b, kit, i, sign) {
  const rnd = kit.rng(1130 + i), w = 9.6, d = 9, zf = d / 2, floors = [5, 6, 4, 7, 5, 6][i], fh = 3.5, gf = 4.2;
  const H = gf + floors * fh;
  const cast = i % 3 === 0;
  const wall = cast ? ['paint#e8e2d0', 'paint#a8b8b0'][i ? 1 : 0] : ['brick#a84a36', 'brick#8a3a2c', 'brick#c08a5a', 'brick#7a4636', 'brick#b0604a', 'brick#9a5240'][i];
  const trim = cast ? wall : 'stone#d8cab0';
  b.box(-w / 2, -3, -d / 2, w / 2, 0.12, zf, 'stone#6a6662');
  b.facade({ x0: -w / 2, x1: w / 2, y0: 0.12, z: zf, floors: 1, fh: gf, bays: 3, wall: cast ? wall : 'paint#2a3430', win: 'shop', shop: true, door: 1, doorFill: 'door#3a2a20', frame: 'paint#1f2624', ww: 0.8, wh: 0.74 });
  b.box(-w / 2 - 0.1, gf, zf - 0.1, w / 2 + 0.1, gf + 0.4, zf + 0.3, cast ? trim : 'paint#1f2624', { bottom: true });
  b.box(-w / 2, gf + 0.4, -d / 2, w / 2, H, zf - 0.05, wall, { top: false });
  for (let f = 0; f < floors; f++) {
    const y = gf + f * fh;
    if (cast) { // arched cast-iron bays between slim columns
      b.quad(V(-w / 2 + 0.2, y + 0.6, zf - 0.04), V(w / 2 - 0.2, y + 0.6, zf - 0.04), V(w / 2 - 0.2, y + 3.0, zf - 0.04), V(-w / 2 + 0.2, y + 3.0, zf - 0.04), 'window');
      for (let k = 0; k <= 5; k++) column(b, -w / 2 + 0.2 + (k * (w - 0.4)) / 5, y + 0.4, zf + 0.06, 2.3, 0.13, wall, 7);
      for (let k = 0; k < 5; k++) { const x = -w / 2 + 0.2 + ((k + 0.5) * (w - 0.4)) / 5; arch(b, x, y + 2.35, zf, 0.82, 0.16, 0.14, wall, { seg: 8 }); spandrel(b, x, y + 2.35, zf + 0.02, 0.98, y + 3.5, wall, 8); }
      b.box(-w / 2 - 0.1, y + 0.35, zf - 0.1, w / 2 + 0.1, y + 0.6, zf + 0.24, trim, { bottom: true });
    } else for (let k = 0; k < 4; k++) nyWindow(b, -w / 2 + 1.3 + k * ((w - 2.6) / 3), y + 0.9, zf - 0.05, 1.15, 2.0, trim);
  }
  b.box(-w / 2 - 0.15, H, zf - 0.4, w / 2 + 0.15, H + 0.7, zf + 0.5, cast ? trim : 'metal#5a6a60', { bottom: true });
  for (let x = -w / 2 + 0.4; x < w / 2; x += 0.8) b.box(x - 0.1, H - 0.35, zf - 0.05, x + 0.1, H, zf + 0.35, cast ? trim : 'metal#5a6a60');
  b.box(-w / 2, H, -d / 2, w / 2, H + 0.12, zf - 0.3, 'concrete#4a4642');
  if (i % 2 === 0) nyTank(b, (rnd() - 0.5) * 3, H, -1.2);
  if (!cast) nyFireEscape(b, i % 2 ? 1.6 : -1.6, gf + 0.95, floors, fh, zf, 3.4);
  if (sign) b.sign(sign, 0, gf - 0.35, zf + 0.34, { width: 5, back: false });
  if (i % 2) for (let k = 0; k < 2; k++) { // shop awning
    const x = -w / 2 + 1.6 + k * 6.4;
    b.quad(V(x - 1.3, 2.75, zf + 1.3), V(x + 1.3, 2.75, zf + 1.3), V(x + 1.3, 3.5, zf + 0.05), V(x - 1.3, 3.5, zf + 0.05), pick(rnd, ['fabric#7a1f1a', 'fabric#1f4a3a', 'fabric#1f2a4a']), { double: true });
  }
}
// midtown tower with setbacks, for the close foreground of the avenues
function nyTower(b, kit, i, signs) {
  const rnd = kit.rng(1160 + i), w = 16, d = 14;
  const stone = ['stone#c8b89a', 'stone#a89a8a', 'brick#b08a6a', 'stone#d8ccb4'][i];
  let y = 0, ww = w, dd = d;
  const tiers = [[18 + i * 3, 1], [12, 0.78], [10, 0.56]];
  b.box(-w / 2, -3, -d / 2, w / 2, 0.2, d / 2, 'stone#5a5652');
  for (const [h, k] of tiers) {
    ww = w * k; dd = d * k;
    b.box(-ww / 2, y, -dd / 2, ww / 2, y + h, dd / 2, stone, { top: false });
    const n = Math.round(ww / 1.6);
    for (let c = 0; c < n; c++) {
      const x = -ww / 2 + ((c + 0.5) * ww) / n;
      b.quad(V(x - 0.45, y + 1, dd / 2 + 0.02), V(x + 0.45, y + 1, dd / 2 + 0.02), V(x + 0.45, y + h - 0.7, dd / 2 + 0.02), V(x - 0.45, y + h - 0.7, dd / 2 + 0.02), 'window');
      for (const s of [-1, 1]) if (c < n * (dd / ww)) { const z = -dd / 2 + ((c + 0.5) * ww) / n; b.quad(V(s * (ww / 2 + 0.02), y + 1, z + s * 0.45), V(s * (ww / 2 + 0.02), y + 1, z - s * 0.45), V(s * (ww / 2 + 0.02), y + h - 0.7, z - s * 0.45), V(s * (ww / 2 + 0.02), y + h - 0.7, z + s * 0.45), 'window'); }
    }
    for (let q = y + (y ? 3.6 : 5.4); q < y + h - 0.6; q += 3.2) b.box(-ww / 2 - 0.05, q, -dd / 2 - 0.05, ww / 2 + 0.05, q + 0.7, dd / 2 + 0.06, stone);
    y += h;
    b.box(-ww / 2 - 0.3, y - 0.2, -dd / 2 - 0.3, ww / 2 + 0.3, y + 0.5, dd / 2 + 0.3, 'stone#e0d4bc', { bottom: true });
  }
  if (i % 2) nyTank(b, 0, y + 0.4, 0);
  if (signs) nyStreetFront(b, i, w, d / 2, stone, signs);
}
// the lit street level of an avenue block: shopfronts between stone piers, a sign band, canopies and, on
// Broadway, screens above and upright blade signs that face the traffic
function nyStreetFront(b, i, w, zf, stone, signs) {
  const bay = w / 4;
  b.box(-w / 2 - 0.06, 0.2, zf - 0.05, w / 2 + 0.06, 5.2, zf + 0.06, stone, { top: false });
  for (let k = 0; k <= 4; k++) b.box(-w / 2 + k * bay - 0.3, 0.2, zf, -w / 2 + k * bay + 0.3, 3.6, zf + 0.3, 'stone#4a4440');
  for (let k = 0; k < 4; k++) {
    const x0 = -w / 2 + k * bay + 0.3, x1 = x0 + bay - 0.6, xm = (x0 + x1) / 2;
    b.quad(V(x0, 0.45, zf + 0.08), V(x1, 0.45, zf + 0.08), V(x1, 3.3, zf + 0.08), V(x0, 3.3, zf + 0.08), 'shop');
    b.box(x0, 0.2, zf, x1, 0.45, zf + 0.18, 'stone#3a3634');
    for (const x of [xm - 0.55, xm + 0.55]) b.box(x - 0.04, 0.45, zf + 0.08, x + 0.04, 3.3, zf + 0.13, 'metal#26282c');
    b.box(x0, 2.6, zf + 0.08, x1, 2.68, zf + 0.13, 'metal#26282c');
  }
  b.box(-w / 2 - 0.1, 3.5, zf, w / 2 + 0.1, 4.35, zf + 0.36, 'metal#1e2024', { bottom: true });
  for (const [n, k] of [0, 2].entries()) b.sign(signs.shops[(i * 2 + n) % 6], -w / 2 + (k + 0.5) * bay, 3.92, zf + 0.39, { width: bay - 0.5, back: false });
  for (const k of [1, 3]) { // canopy over a doorway
    const x = -w / 2 + (k + 0.5) * bay, hue = ['fabric#7a1f1a', 'fabric#1f4a3a', 'fabric#1f2a4a', 'fabric#22222a'][(i + k) % 4];
    b.quad(V(x - 1.4, 3.0, zf + 1.4), V(x + 1.4, 3.0, zf + 1.4), V(x + 1.4, 3.48, zf + 0.1), V(x - 1.4, 3.48, zf + 0.1), hue, { double: true });
    b.quad(V(x - 1.4, 2.72, zf + 1.4), V(x + 1.4, 2.72, zf + 1.4), V(x + 1.4, 3.0, zf + 1.4), V(x - 1.4, 3.0, zf + 1.4), hue, { double: true });
  }
  const ad = (n) => signs.ads[(i * 2 + n) % signs.ads.length];
  b.sign(ad(0), -w / 4, 8.1, zf + 0.34, { width: w * 0.46, back: false });
  b.sign(ad(1), w / 4, 11.4 + (i % 2) * 2.4, zf + 0.34, { width: w * 0.42, back: false });
  if (i % 2) b.sign(ad(2), -w / 4 + 0.6, 14.6, zf + 0.34, { width: w * 0.36, back: false });
  for (const [n, x] of [-w / 2 + bay, w / 2 - bay].entries()) { // upright blade signs
    b.box(x - 0.1, 5.2, zf, x + 0.1, 11.2, zf + 1.3, 'metal#22242a', { bottom: true });
    for (const s of [-1, 1]) b.at(x + s * 0.115, 0, zf + 0.68, (s * Math.PI) / 2, () => b.sign(signs.blades[(i + n) % signs.blades.length], 0, 8.2, 0, { width: 1.15, back: false }));
  }
}
// theatre front with a lit marquee
function nyTheatre(b, kit, i, sign, board) {
  const rnd = kit.rng(1180 + i), w = 14;
  b.box(-w / 2, -3, -8, w / 2, 17, 2, ['brick#8a4436', 'stone#c8b89a', 'brick#5a3a34'][i], { top: true });
  for (let y = 7.5; y < 15; y += 3.4) for (let x = -5; x <= 5.1; x += 2.5) nyWindow(b, x, y, 2, 1.2, 2, 'stone#d8ccb4');
  b.quad(V(-5.5, 0.1, 2.03), V(5.5, 0.1, 2.03), V(5.5, 3.4, 2.03), V(-5.5, 3.4, 2.03), 'shop');
  b.box(-6, 3.7, 2, 6, 5.5, 4.6, 'metal#2a2024', { bottom: true });
  b.sign(sign, 0, 4.6, 4.64, { width: 11, back: false });
  for (let x = -5.9; x <= 5.9; x += 0.36) for (const y of [3.74, 5.46]) ball(b, x, y, 4.66, 0.06, { l: 'glass', c: '#fff2b0', glow: 3.5, glowColor: '#ffc040' }, { seg: 5, steps: 3 });
  for (let x = -5.6; x <= 5.6; x += 0.7) for (let z = 2.4; z < 4.4; z += 0.7) ball(b, x, 3.68, z, 0.055, { l: 'glass', c: '#fff6d0', glow: 3, glowColor: '#ffd060' }, { seg: 5, steps: 3 });
  if (board) b.sign(board, -w / 2 + 1.0, 11, 2.3, { width: 1.6 });
  b.box(-w / 2 - 0.2, 17, -8.2, w / 2 + 0.2, 17.6, 2.3, 'stone#d8ccb4', { bottom: true });
}
// glowing billboard wall of the theatre district (abstract colour, generic words)
function nyBillboard(b, kit, i, faces) {
  b.box(-6, -2, -4, 6, 26, 0, 'metal#2a2c34');
  for (const [k, [y, h]] of [[4, 6], [10.6, 8], [19.2, 6.4]].entries()) b.sign(faces[(i + k) % faces.length], 0, y + h / 2, 0.06, { width: 11.2, back: false });
  for (let y = 3.6; y < 26; y += 0.9) for (const x of [-5.85, 5.85]) ball(b, x, y, 0.12, 0.09, { l: 'glass', c: pick(kit.rng(i * 50 + Math.round(y * 3)), ['#ff4080', '#40d8ff', '#ffd040']), glow: 3, glowColor: '#ffffff' }, { seg: 5, steps: 3 });
}
// street things
function nyHydrant(b) {
  const m = 'paint#c8301e';
  b.lathe(0, 0, 0, [[0.2, 0], [0.14, 0.08], [0.13, 0.55], [0.17, 0.6], [0.15, 0.66], [0.02, 0.8]], m, { seg: 10 });
  for (const s of [-1, 1]) tube(b, [V(s * 0.1, 0.42, 0), V(s * 0.24, 0.42, 0)], 0.07, 0.07, m, 8);
}
function nySubway(b) {
  const green = 'paint#1f4a30';
  b.box(-1.3, -0.3, -2.6, 1.3, 0.04, 2.6, 'paint#141414');
  for (const x of [-1.35, 1.35]) b.railing(V(x, 0, -2.6), V(x, 0, 2.6), 1.05, 'metal#1f4a30', { gap: 0.22, post: 0.05 });
  b.railing(V(-1.35, 0, -2.6), V(1.35, 0, -2.6), 1.05, 'metal#1f4a30', { gap: 0.22, post: 0.05 });
  for (let k = 0; k < 6; k++) b.box(-1.2, -0.06 - k * 0.04, 2.2 - k * 0.55, 1.2, -0.02 - k * 0.04, 2.5 - k * 0.55, 'concrete#8a8680');
  for (const x of [-1.35, 1.35]) { b.cyl(x, 0, 2.7, 0.07, 0.06, 2.3, green, { seg: 8 }); ball(b, x, 2.5, 2.7, 0.22, { l: 'glass', c: '#4ad870', glow: 2.4, glowColor: '#30d860' }, { seg: 10, steps: 7 }); }
}
function nyHotdog(b, rnd) {
  b.box(-1.1, 0.45, -0.55, 1.1, 1.3, 0.55, 'metal#c8ccd0', { bottom: true });
  b.box(-1.15, 1.3, -0.6, 1.15, 1.38, 0.6, 'metal#e0e4e8');
  for (const [x, z] of [[-0.8, 0.6], [0.8, 0.6], [-0.8, -0.6], [0.8, -0.6]]) wheel(b, x, 0.3, z, 0.3, 0.08);
  b.beam(V(0, 1.38, 0), V(0, 2.5, 0), 0.05, 'metal#9a9ea2');
  for (let k = 0; k < 8; k++) {
    const t = (k / 8) * TAU, u = ((k + 1) / 8) * TAU;
    b.blade(V(0, 2.75, 0), V(Math.cos(t) * 1.3, 2.3, Math.sin(t) * 1.3), V(Math.cos(u) * 1.3, 2.3, Math.sin(u) * 1.3), `fabric${k % 2 ? '#f4c020' : '#2a6ab0'}`);
  }
  for (let k = 0; k < 9; k++) b.cyl(-0.9 + (k % 3) * 0.2, 1.38, -0.3 + Math.floor(k / 3) * 0.25, 0.05, 0.035, 0.22, `paint${['#c8301e', '#e8c020', '#f4f0e0'][k % 3]}`, { seg: 7 });
  b.box(0.2, 1.38, -0.4, 1.0, 1.55, 0.4, 'metal#a8acb0');
}
// horse-drawn carriage of the park
function nyCarriage(b) {
  donkey(b, { coat: '#5a3a28', horse: true, still: true });
  const black = 'paint#1a1a1e';
  // the collar it pulls against, the saddle pad with its girth, and the reins back to the driver's seat
  const h = hug('horse', { coat: ['#5a3a28', '#1c1410', '#d8d0c0'], scale: 0.86 }), leather = 'fabric#1a100a';
  strap(b, h.loop(V(0, 1.33, 0.56), V(0, 0.62, 0.79), 20, 0.014, 0.8).slice(0, -1), 0.075, leather, { closed: true });
  drape(b, h, { z0: -0.02, z1: 0.22, a: 1.1, mat: 'fabric#7a1a1a', trim: 'fabric#c8a040', rows: 3, cols: 10 });
  strap(b, h.ring(0.09, -2.8, 2.8, 18, 0.024), 0.05, leather);
  strap(b, h.ring(-0.5, -2.2, 2.2, 14, 0.012), 0.05, leather);
  for (const s of [-1, 1]) b.beam(V(s * 0.08, 1.33, 1.12), V(s * 0.2, 1.75, -2.2), 0.012, leather);
  for (const x of [-0.45, 0.45]) b.beam(V(x, 0.95, 0.3), V(x, 0.85, -2.0), 0.06, 'wood#3a2a1a');
  b.box(-0.85, 0.75, -3.8, 0.85, 1.15, -2.0, 'paint#7a1a1a', { bottom: true });
  b.box(-0.8, 1.15, -3.75, 0.8, 1.8, -3.45, black);
  b.box(-0.8, 1.15, -2.9, 0.8, 1.35, -2.5, 'fabric#2a1a1a');
  b.box(-0.6, 1.15, -2.2, 0.6, 1.6, -2.0, black);
  b.quad(V(-0.85, 2.3, -3.9), V(0.85, 2.3, -3.9), V(0.85, 2.05, -3.1), V(-0.85, 2.05, -3.1), black, { double: true });
  for (const s of [-1, 1]) {
    b.beam(V(s * 0.82, 1.8, -3.65), V(s * 0.82, 2.3, -3.85), 0.05, black);
    wheel(b, s * 1.0, 0.62, -3.35, 0.62, 0.08, { tyre: 'paint#1a1a1a', hub: 'paint#c8a040' });
    wheel(b, s * 0.95, 0.42, -2.15, 0.42, 0.08, { tyre: 'paint#1a1a1a', hub: 'paint#c8a040' });
    ball(b, s * 0.9, 1.6, -2.05, 0.09, { l: 'glass', c: '#ffe8a0', glow: 2.5, glowColor: '#ffc050' }, { seg: 8, steps: 4 });
  }
}
// the marble arch at the foot of Fifth Avenue, spanning the road
function nySquareArch(b, half) {
  const m = 'marble#e8e2d4', trim = 'marble#d8d0be', R = half + 0.9;
  for (const s of [-1, 1]) {
    b.box(s * (R + 1.9) - 1.9, 0, -2.4, s * (R + 1.9) + 1.9, 9.5, 2.4, m);
    b.box(s * (R + 1.9) - 2.1, 0, -2.6, s * (R + 1.9) + 2.1, 1.3, 2.6, trim);
    for (const z of [-2.42, 2.42]) {
      b.box(s * (R + 1.9) - 1.0, 2.2, z - 0.12, s * (R + 1.9) + 1.0, 7.0, z + 0.12, trim);
      ball(b, s * (R + 1.9), 5.4, z + Math.sign(z) * 0.2, 0.55, trim, { seg: 9, steps: 6, sy: 1.5 });
    }
  }
  const top = 9.5 + R + 1.2;
  for (const z of [-2.38, 2.38]) spandrel(b, 0, 9.5, z, R, top, m, 18);
  arch(b, 0, 9.5, 0, R - 0.02, 0.5, 4.7, trim, { seg: 20 });
  for (const s of [-1, 1]) b.box(s * (R + 1.9) - 1.9, 9.5, -2.4, s * (R + 1.9) + 1.9, top, 2.4, m);
  b.box(-R - 4.1, top, -2.7, R + 4.1, top + 0.8, 2.7, trim, { bottom: true });
  b.box(-R - 3.7, top + 0.8, -2.3, R + 3.7, top + 3.4, 2.3, m);
  b.box(-R - 4.0, top + 3.4, -2.6, R + 4.0, top + 3.9, 2.6, trim, { bottom: true });
  for (const z of [-2.45, 2.45]) for (let x = -R - 2.4; x <= R + 2.5; x += 1.2) ball(b, x, top + 0.4, z + Math.sign(z) * 0.25, 0.22, trim, { seg: 7, steps: 4 });
  b.box(-R + 0.2, top + 1.3, 2.3, R - 0.2, top + 2.9, 2.38, trim);
}
// one tower of the Brooklyn Bridge: two pointed arches, one each way, in buff and grey stone
function nyBridgeTower(b, half) {
  const stone = 'stone#b4a086', dark = 'stone#8a7a66';
  const inner = 0.55, outer = half + 0.7, cx = (inner + outer) / 2, r = (outer - inner) / 2;
  const spring = 12, apex = spring + r * 1.75, top = 40;
  b.box(-inner, -30, -2.6, inner, apex + 1.5, 2.6, stone);
  for (const s of [-1, 1]) {
    b.box(s * (outer + 1.9) - 1.9, -30, -3.2, s * (outer + 1.9) + 1.9, spring + 2, 3.2, stone);
    b.box(s * (outer + 1.7) - 1.7, spring + 2, -2.8, s * (outer + 1.7) + 1.7, apex + 1.5, 2.8, stone);
    // pointed arch: two curves meeting at the apex
    const c = s * cx, n = 8;
    for (const z of [-2.5, 2.5]) for (const k of [-1, 1]) for (let i = 0; i < n; i++) {
      const t0 = i / n, t1 = (i + 1) / n;
      const P = (t) => V(c + k * r * Math.cos((t * Math.PI) / 2.4) - k * r * Math.cos(Math.PI / 2.4) * t, spring + r * 1.75 * Math.sin((t * Math.PI) / 2), z);
      const a = P(t0), d = P(t1);
      b.quad(a, d, V(d.x, apex + 1.5, z), V(a.x, apex + 1.5, z), stone, { double: true });
      b.quad(V(a.x, a.y, -2.5), V(d.x, d.y, -2.5), V(d.x, d.y, 2.5), V(a.x, a.y, 2.5), dark, { double: true });
    }
  }
  const W = outer + 3.6;
  b.box(-W, apex + 1.5, -3.0, W, apex + 2.8, 3.0, dark, { bottom: true });
  b.box(-W + 0.4, apex + 2.8, -2.6, W - 0.4, top, 2.6, stone);
  for (const x of [-outer - 1.8, 0, outer + 1.8]) b.box(x - 0.7, apex + 2.8, -2.9, x + 0.7, top, 2.9, stone);
  b.box(-W - 0.2, top, -3.1, W + 0.2, top + 1.1, 3.1, dark, { bottom: true });
  b.box(-W + 0.2, top + 1.1, -2.7, W - 0.2, top + 2.4, 2.7, stone);
  b.box(-W - 0.1, top + 2.4, -3.0, W + 0.1, top + 3.0, 3.0, dark, { bottom: true });
  b.beam(V(0, top + 3, 0), V(0, top + 8, 0), 0.12, 'metal#8a8e92');
  b.quad(V(0.06, top + 6.5, 0), V(2.4, top + 6.5, 0), V(2.4, top + 7.9, 0), V(0.06, top + 7.9, 0), 'fabric#b8303a', { double: true });
  b.quad(V(0.06, top + 7.2, 0.01), V(1.1, top + 7.2, 0.01), V(1.1, top + 7.9, 0.01), V(0.06, top + 7.9, 0.01), 'fabric#2a3a7a', { double: true });
}
// the park's cast-iron bow-shaped footbridge
function nyBowBridge(b) {
  const iron = 'paint#d8d0bc', y = (x) => 0.6 + 2.4 * (1 - (x / 14) ** 2);
  for (let x = -14; x < 14; x += 1) {
    b.quad(V(x, y(x), -1.3), V(x + 1, y(x + 1), -1.3), V(x + 1, y(x + 1), 1.3), V(x, y(x), 1.3), 'wood#8a6a4a', { double: true });
    for (const z of [-1.3, 1.3]) {
      b.quad(V(x, y(x) - 0.5, z), V(x + 1, y(x + 1) - 0.5, z), V(x + 1, y(x + 1), z), V(x, y(x), z), iron, { double: true });
      b.beam(V(x, y(x), z), V(x, y(x) + 1.0, z), 0.09, iron);
      b.beam(V(x, y(x) + 1.0, z), V(x + 1, y(x + 1) + 1.0, z), 0.1, iron);
      for (let k = 0; k < 8; k++) { // interlaced circles of the balustrade
        const a = (k / 8) * TAU, c = ((k + 1) / 8) * TAU, cx = x + 0.5, cy = (y(x) + y(x + 1)) / 2 + 0.5;
        b.beam(V(cx + Math.cos(a) * 0.4, cy + Math.sin(a) * 0.4, z), V(cx + Math.cos(c) * 0.4, cy + Math.sin(c) * 0.4, z), 0.05, iron);
      }
    }
  }
  for (const x of [-14, 14]) b.box(x - 1, -3, -1.8, x + 1, 1.4, 1.8, 'stone#a89c88');
  for (const x of [-9, -4, 4, 9]) for (const z of [-1.5, 1.5]) pot(b, rngOf(x * 7 + z), x, y(x) + 1.0, z * 0.9, { r: 0.16, bloom: 'fabric#e8a020' });
}
function rngOf(seed) { let a = Math.abs(Math.round(seed * 97)) + 1; return () => ((a = (a * 16807) % 2147483647) / 2147483647); }
// Manhattan schist showing through the park lawns
function nySchist(b, kit, i) {
  const rnd = kit.rng(1200 + i);
  for (let k = 0; k < 4; k++) b.dome((rnd() - 0.5) * 7, -0.6, (rnd() - 0.5) * 4, 2 + rnd() * 2.5, pick(rnd, ['stone#6a6a6e', 'stone#7a7678', 'stone#5a5c60']), { h: 0.8 + rnd() * 1.4, seg: 9, steps: 3 });
}
// yellow cab and the big yellow school bus
function nyCab(b) {
  const paint = { l: 'paint', c: '#f2b60c', rough: 0.22, metal: 0.3 }, glass = { l: 'glass', c: '#4a6478', metal: 0.6 };
  loft(b, [[-2.45, 0.74, 0.44, 0.7], [-2.25, 0.9, 0.36, 0.85], [-1.1, 0.94, 0.32, 1.02], [1.1, 0.94, 0.32, 1.06], [2.15, 0.92, 0.36, 1.04], [2.45, 0.8, 0.48, 0.9]], paint, { round: 0.18 });
  loft(b, [[-1.05, 0.8, 1.0, 1.06], [-0.35, 0.78, 1.0, 1.56], [1.1, 0.78, 1.0, 1.58], [1.9, 0.76, 1.0, 1.1]], glass, { round: 0.2 });
  loft(b, [[-0.4, 0.7, 1.54, 1.6], [0.3, 0.74, 1.55, 1.65], [1.16, 0.7, 1.54, 1.6]], paint, { round: 0.1 });
  b.box(-0.3, 1.66, 0.15, 0.3, 1.86, 0.42, { l: 'paint', c: '#f8f4e0', glow: 1.5 });
  for (const s of [-1, 1]) {
    for (const z of [-0.36, 0.55]) b.beam(V(s * 0.795, 1.02, z), V(s * 0.775, 1.56, z), 0.07, paint);
    for (let k = 0; k < 12; k++) if (k % 2 === 0) b.box(s * 0.945 - 0.008, 0.72, -1.2 + k * 0.2, s * 0.945 + 0.008, 0.82, -1.0 + k * 0.2, 'paint#141414');
    for (const z of [-1.6, 1.6]) wheel(b, s * 0.86, 0.34, z, 0.34, 0.22);
    ball(b, s * 0.6, 0.7, -2.42, 0.11, { l: 'glass', c: '#fff6da', glow: 2 }, { seg: 8, steps: 4 });
    b.box(s * 0.6 - 0.17, 0.76, 2.43, s * 0.6 + 0.17, 0.92, 2.46, { l: 'glass', c: '#c81a12', glow: 1.3 });
  }
  b.box(-0.4, 0.5, -2.48, 0.4, 0.7, -2.43, 'metal#24262a');
}
function nySchoolBus(b) {
  const paint = { l: 'paint', c: '#f0a808', rough: 0.3, metal: 0.2 }, glass = { l: 'glass', c: '#4a6478', metal: 0.6 };
  loft(b, [[-4.9, 0.85, 0.7, 1.35], [-4.6, 1.0, 0.6, 1.55], [-3.6, 1.05, 0.6, 1.7]], paint, { round: 0.2 });
  b.box(-1.2, 0.7, -3.6, 1.2, 1.9, 4.9, paint, { bottom: true });
  b.box(-1.18, 1.9, -3.55, 1.18, 2.75, 4.86, glass);
  for (let z = -3.6; z <= 4.9; z += 0.94) for (const s of [-1, 1]) b.box(s * 1.19 - 0.04, 1.9, z - 0.08, s * 1.19 + 0.04, 2.75, z + 0.08, paint);
  for (const z of [-3.62, 4.92]) { b.box(-1.2, 1.9, z - 0.05, -0.95, 2.75, z + 0.05, paint); b.box(0.95, 1.9, z - 0.05, 1.2, 2.75, z + 0.05, paint); }
  loft(b, [[-3.65, 1.15, 2.74, 2.95], [-3.2, 1.22, 2.75, 3.15], [4.5, 1.22, 2.75, 3.15], [4.95, 1.15, 2.74, 2.95]], paint, { round: 0.3 });
  for (const s of [-1, 1]) {
    for (const y of [1.05, 1.45]) b.box(s * 1.205 - 0.008, y, -3.6, s * 1.205 + 0.008, y + 0.08, 4.9, 'paint#141414');
    for (const z of [-3.9, 3.1]) wheel(b, s * 1.05, 0.52, z, 0.52, 0.34);
    ball(b, s * 0.72, 1.05, -4.88, 0.13, { l: 'glass', c: '#fff6da', glow: 2 }, { seg: 8, steps: 4 });
    ball(b, s * 0.8, 2.95, 4.93, 0.11, { l: 'glass', c: '#c81a12', glow: 1.4 }, { seg: 8, steps: 4 });
    ball(b, s * 0.8, 2.95, -3.68, 0.11, { l: 'glass', c: '#ffa020', glow: 1.4 }, { seg: 8, steps: 4 });
  }
}

async function newyorkInit(assets, kit) {
  await prewarm(kit, [['horse', {}, 0]]);
  const parts = {};
  const S = (t, o = {}) => kit.sign({ ppm: 120, w: 5, h: 0.6, lines: [{ t, size: 0.36 }], bg: '#1f3a2a', fg: '#f4ead0', border: '#f4ead0', wear: 0.6, lit: 0.5, ...o });
  const M = (t, o = {}) => kit.sign({ ppm: 68, w: 11, h: 1.7, lines: [{ t, size: 0.9, weight: 800 }], bg: '#f8f0d8', fg: '#a81420', border: '#a81420', lit: 0.9, wear: 0, ...o });
  const paintAd = (hue, word, more) => kit.sign({ ppm: 56, w: 6, h: 4, lines: [{ t: word, size: 1.15, weight: 800 }, { t: more, size: 0.42, weight: 600 }], bg: hue, fg: '#ffffff', border: '#ffffff', lit: 1, wear: 0 });
  const blade = (word, hue) => kit.sign({ ppm: 64, w: 1.2, h: 5.6, lines: [...word].map((t) => ({ t, size: 0.66, weight: 800 })), bg: hue, fg: '#fff4d0', border: '#fff4d0', lit: 0.9, wear: 0.1 });
  const signs = {
    shops: [S('BOOKS · RECORDS'), S('DELI & GROCERY', { bg: '#7a1f1a' }), S('COFFEE ROASTERS', { bg: '#3a2a20' }), S('GALLERY', { bg: '#f4ead0', fg: '#1a1a1a', border: '#1a1a1a' }), S('PIZZA BY THE SLICE', { bg: '#a8201a' }), S('FLOWERS', { bg: '#2a5a3a' })],
    marquee: [M('NOW PLAYING · AUTUMN SONGS'), M('THE GRAND — A NEW MUSICAL', { bg: '#14204a', fg: '#ffe080', border: '#ffe080' }), M('JAZZ TONIGHT', { bg: '#2a0a2a', fg: '#ff9ad0', border: '#ff9ad0' })],
    ads: [paintAd('#d8205a', 'DANCE', 'TONIGHT AT EIGHT'), paintAd('#1a6ad8', 'JAZZ', 'LIVE EVERY NIGHT'), paintAd('#e8801a', 'BROADWAY', 'THE AUTUMN SEASON'), paintAd('#6a20a8', 'ENCORE', 'A NEW REVUE'), paintAd('#108a7a', 'MATINEE', 'WEDNESDAY & SATURDAY')],
    blades: [blade('HOTEL', '#8a1a1a'), blade('DINER', '#14406a'), blade('MUSIC', '#4a1a5a')],
    bridge: S('BROOKLYN BRIDGE', { w: 6, h: 0.9 }),
  };
  for (let i = 0; i < 6; i++) parts[`ny_brown${i}`] = kit.make((b) => nyBrownstone(b, kit, i));
  for (let i = 0; i < 6; i++) parts[`ny_loft${i}`] = kit.make((b) => nyLoft(b, kit, i, signs.shops[i]));
  for (let i = 0; i < 4; i++) parts[`ny_tower${i}`] = kit.make((b) => nyTower(b, kit, i, signs));
  for (let i = 0; i < 3; i++) parts[`ny_theatre${i}`] = kit.make((b) => nyTheatre(b, kit, i, signs.marquee[i]));
  for (let i = 0; i < 3; i++) parts[`ny_bill${i}`] = kit.make((b) => nyBillboard(b, kit, i, signs.ads));
  for (let i = 0; i < 3; i++) parts[`ny_rock${i}`] = kit.make((b) => nySchist(b, kit, i));
  for (let i = 0; i < 4; i++) parts[`ny_shore${i}`] = kit.make((b) => nyShore(b, kit, i));
  parts.ny_hydrant = kit.make(nyHydrant);
  parts.ny_lamp = kit.make((b) => lamp(b, { h: 4.2, arms: 1, iron: 'metal#1e2420' }));
  parts.ny_bench = kit.make((b) => bench(b, { wood: 'wood#4a6a3a', iron: 'metal#24282a', w: 2.2 }));
  parts.ny_cab = kit.make(nyCab);
  parts.ny_bus = kit.make(nySchoolBus);
  grow(parts, kit, 'ny_plane', { species: 'plane', h: 11 });
  grow(parts, kit, 'ny_maple', { species: 'maple', h: 10 });
  grow(parts, kit, 'ny_ginkgo', { species: 'ginkgo', h: 9 });
  grow(parts, kit, 'ny_elm', { species: 'maple', h: 15, w: 1.2 });
  grow(parts, kit, 'ny_willow', { species: 'willow', h: 9 });
  tuft(parts, kit, 'ny_leaves', 'grass_a', 0.16, 1.2, '#e89028');

  const events = {
    stoops(f) {
      for (let i = 0; i < 8; i++) f.put('ny_hydrant', f.at + i * 9, (i % 2 ? 1 : -1) * (f.half + 0.7), {});
    },
    hydrant(f) {
      // a corner flower-and-pumpkin stand outside the grocery
      for (let i = 0; i < 3; i++) f.build((b) => stall(b, kit.rng(1210 + i), { cloth: ['#1f4a3a', '#f4ead0'], goods: ['#e06a10', '#d8b020', '#a82a1a'] }), f.at + i * 3.6, f.half + 3.0, { face: 'road' });
    },
    cafe(f) {
      for (let i = 0; i < 4; i++) f.build((b) => cafeSet(b, 0, 0, 0, { top: 'metal#2a2c2e', seat: 'wood#7a5232' }), f.at + i * 2.6, -(f.half + 2.2), {});
    },
    bridgesign(f) {
      f.build((b) => {
        for (const x of [-f.half - 1, f.half + 1]) b.beam(V(x, 0, 0), V(x, 6, 0), 0.2, 'metal#3a4a42');
        b.beam(V(-f.half - 1, 5.9, 0), V(f.half + 1, 5.9, 0), 0.2, 'metal#3a4a42');
        b.sign(signs.bridge, 0, 5.3, 0.1, { width: 6.4 });
      }, f.at, 0, { face: 'driver', y: f.roadY(f.at) });
    },
    bridge(f) {
      // both towers, the four great cables, the suspenders and the diagonal stays that make the web
      const L = f.span, s0 = f.at - L / 2, s1 = f.at + L / 2, deck = (s) => f.roadY(s);
      for (const s of [s0, s1]) f.build((b) => nyBridgeTower(b, f.half), s, 0, { y: deck(s), rot: f.heading(s) });
      const H = 41, side = f.half + 1.1, col = '#6a6258';
      for (const d of [-side, -0.3, 0.3, side]) {
        const centre = Math.abs(d) < 1, y1 = (s) => deck(s) + (centre ? 3.6 : 1.4);
        // main span: a chain of straight pieces on the catenary, with hangers
        const at = (t) => [s0 + L * t, d, deck(s0 + L * t) + 1.6 + (centre ? 3 : 0) + (H - 1.6 - (centre ? 3 : 0)) * (2 * t - 1) ** 2];
        for (let i = 0; i < 20; i++) {
          f.cable(at(i / 20), at((i + 1) / 20), { sag: 0, radius: 0.17, color: col, parts: 1 });
          if (i && !centre) f.cable(at(i / 20), [s0 + (L * i) / 20, d, y1(s0 + (L * i) / 20) - 1], { sag: 0, radius: 0.025, color: col, parts: 1 });
        }
        // side spans down to the anchorages
        for (const [from, dir] of [[s0, -1], [s1, 1]]) {
          const end = from + dir * L * 0.55;
          f.cable([from, d, deck(from) + H], [end, d, deck(end) + 1.5 + (centre ? 3 : 0)], { sag: 7, radius: 0.17, color: col, parts: 14 });
          if (!centre) for (let k = 1; k <= 8; k++) f.cable([from, d, deck(from) + H - 1], [from + dir * k * 9, d, deck(from + dir * k * 9) + 0.6], { sag: 0, radius: 0.028, color: col, parts: 1 });
        }
        if (!centre) for (const [from, dir] of [[s0, 1], [s1, -1]]) for (let k = 1; k <= 10; k++) f.cable([from, d, deck(from) + H - 1], [from + dir * k * 9, d, deck(from + dir * k * 9) + 0.6], { sag: 0, radius: 0.028, color: col, parts: 1 });
      }
    },
    river(f) {
      // tugboat, ferry and water taxi on the East River
      const boat = (body, cabin, L) => {
        const b = new kit.Builder();
        b.hull(0, 0, 0, L, L * 0.28, 1.6, body, { sheer: 0.5, rim: 'paint#1a1a1a', deck: 'metal#8a8e92' });
        b.box(-L * 0.28, 1.4, -L * 0.1, L * 0.22, 3.4, L * 0.1, cabin);
        for (let x = -L * 0.26; x < L * 0.2; x += 1.1) for (const s of [-1, 1]) b.quad(V(x, 2.2, s * (L * 0.1 + 0.02)), V(x + 0.8, 2.2, s * (L * 0.1 + 0.02)), V(x + 0.8, 3.0, s * (L * 0.1 + 0.02)), V(x, 3.0, s * (L * 0.1 + 0.02)), 'window', { double: true });
        b.box(-L * 0.12, 3.4, -L * 0.07, L * 0.08, 4.8, L * 0.07, cabin);
        b.cyl(-L * 0.18, 3.4, 0, 0.35, 0.3, 2.2, 'paint#c8301e', { seg: 9 });
        const [g, m] = b.part(kit);
        f.own(g);
        const mesh = new THREE.Mesh(g, m);
        f.group.add(mesh);
        return mesh;
      };
      const fleet = [[boat('paint#e8801a', 'paint#e88a1a', 34), -120, 2.4, 0], [boat('paint#8a2a1a', 'paint#f4f0e4', 14), 70, -4, 1.7], [boat('paint#f2b60c', 'paint#f2b60c', 16), 150, 7, 3.1], [boat('paint#1a2a4a', 'paint#f4f0e4', 22), -230, -3, 4.4]];
      const base = fleet.map(([, d], i) => f.pos(f.at - 120 + i * 90, d, f.level - 0.2));
      return {
        update({ t }) {
          fleet.forEach(([m, , v, ph], i) => {
            const u = ((t * v + i * 131) % 340 + 340) % 340 - 170;
            m.position.set(base[i].x, base[i].y + Math.sin(t + ph) * 0.12, base[i].z - u);
            m.rotation.y = v > 0 ? Math.PI / 2 : -Math.PI / 2;
          });
        },
      };
    },
    bridgelamps(f) {
      // old twin-globe lamps and benches along the promenade
      for (let i = 0; i < 5; i++) for (const side of [-1, 1]) {
        const s = f.at + i * 16;
        f.build((b) => lamp(b, { h: 3.6, arms: 2, iron: 'metal#2a3a34' }), s, side * (f.half + 0.9), { y: f.roadY(s) + 0.1 });
        if (i % 2) f.put('ny_bench', s + 8, side * (f.half + 1.9), { face: 'road', y: f.roadY(s + 8) + 0.1 });
      }
    },
    hotdog(f) {
      f.build((b) => nyHotdog(b, kit.rng(1220)), f.at, f.half + 1.9, { face: 'road' });
      f.build((b) => nyHotdog(b, kit.rng(1221)), f.at + 30, -(f.half + 1.9), { face: 'road' });
    },
    subway(f) {
      f.build(nySubway, f.at, -(f.half + 2.6), { rot: f.heading(f.at), y: f.roadY(f.at) + 0.1 });
    },
    squarearch(f) {
      f.build((b) => nySquareArch(b, f.half), f.at, 0, { y: f.roadY(f.at), rot: f.heading(f.at) });
    },
    musicians(f) {
      // a street piano and a jazz trio's instruments on the square
      f.build((b) => {
        b.box(-0.8, 0, -0.4, 0.8, 1.3, 0.2, 'paint#2a6a8a');
        b.box(-0.8, 0.72, 0.2, 0.8, 0.82, 0.5, 'paint#f4f0e4');
        for (let k = 0; k < 14; k++) b.box(-0.72 + k * 0.105, 0.82, 0.22, -0.66 + k * 0.105, 0.84, 0.4, 'paint#141414');
        b.box(-0.4, 0, 0.75, 0.4, 0.45, 1.05, 'wood#4a3222');
        const wood = 'wood#8a3a18';
        ball(b, 2.2, 0.62, 0.3, 0.42, wood, { seg: 12, steps: 8, sy: 1.25 });
        ball(b, 2.2, 1.18, 0.3, 0.28, wood, { seg: 10, steps: 6 });
        b.beam(V(2.2, 1.35, 0.34), V(2.2, 2.3, 0.34), 0.08, 'wood#2a1a10');
        for (const x of [-2.2, -1.7]) { b.cyl(x, 0.45, 0.6, 0.2, 0.2, 0.22, 'metal#c8a040', { seg: 12 }); b.beam(V(x, 0, 0.6), V(x, 0.45, 0.6), 0.04, 'metal#8a8e92'); }
        b.cyl(-1.95, 1.1, 0.4, 0.34, 0.34, 0.02, { l: 'metal', c: '#d8b040', metal: 0.95, rough: 0.2 }, { seg: 16 }); b.beam(V(-1.95, 0, 0.4), V(-1.95, 1.1, 0.4), 0.04, 'metal#8a8e92');
      }, f.at, -(f.half + 4.2), { face: 'road' });
    },
    theatres(f) {
      for (let i = 0; i < 5; i++) f.put(`ny_theatre${i % 3}`, f.at + i * 14.4, (i % 2 ? -1 : 1) * (f.half + 8), { face: 'road' });
    },
    billboards(f) {
      for (let i = 0; i < 6; i++) {
        const side = i % 2 ? -1 : 1;
        f.put(`ny_bill${i % 3}`, f.at + i * 13, side * (f.half + 8), { face: 'road', rot: side * 0.5 });
      }
    },
    carriage(f) {
      f.build(nyCarriage, f.at, f.half + 2.4, { rot: f.heading(f.at) + Math.PI });
    },
    bowbridge(f) {
      const mid = f.at + 130; // the trees are cleared from well before it, to open the view over the water
      f.build(nyBowBridge, mid, -(f.half + 30), { rot: f.heading(mid) + Math.PI / 2, y: f.level + 1 });
      // wooded rocky points carry the two ends of the bridge
      for (const side of [-1, 1]) for (let i = 0; i < 4; i++) {
        const at = mid + side * (17 + i * 6), d = -(f.half + 30 + (i % 2) * 5 - 2);
        f.put(`ny_rock${i % 3}`, at, d, { y: f.level + 0.2, rot: i * 1.7, scale: 1.2 });
        f.put(i % 2 ? 'ny_maple' : 'ny_willow', at + side * 3, d - 4, { y: f.level + 0.8, scale: 0.8 });
      }
      for (let i = 0; i < 6; i++) f.put('ny_willow', mid - 45 + i * 18, -(f.half + 96 + (i % 2) * 8), { y: f.level + 0.6 });
    },
    rocks(f) {
      for (let i = 0; i < 10; i++) f.put(`ny_rock${i % 3}`, f.at + f.rnd() * f.span, f.half + 9 + f.rnd() * 26, { rot: f.rnd() * 6.28 });
    },
    benches(f) {
      for (let i = -5; i <= 5; i++) f.put('ny_bench', f.at + i * 4.5, f.half + 3.2, { face: 'road' });
    },
  };

  return {
    parts,
    events,
    populate(f) {
      const h = f.half;
      for (let s = f.s0 + 4; s < f.s0 + f.length; s += 8) {
        const seg = f.segmentAt(s), id = seg.id, y = f.roadY(s);
        for (const side of [-1, 1]) {
          const k = hash(s * 0.31 + side * 4);
          if (id === 'brooklyn') {
            if (f.free(s, side * (h + 9), 3.4)) f.put(`ny_brown${Math.floor(k * 6)}`, s, side * (h + 9.4), { face: 'road', y: y + 0.08, scale: [8 / 6.2, 0.95 + 0.1 * hash(s + side), 1] });
          } else if (id === 'soho') {
            if (f.free(s, side * (h + 8.4), 4)) f.put(`ny_loft${Math.floor(k * 6)}`, s, side * (h + 8.2), { face: 'road', y: y + 0.08, scale: [8 / 9.6, 1, 1] });
          } else if (id === 'midtown') {
            if (s % 16 < 8 && f.free(s, side * (h + 13), 7)) f.put(`ny_tower${Math.floor(k * 4)}`, s + 4, side * (h + 12), { face: 'road', y: y + 0.08, scale: [1, 0.9 + hash(s * side) * 0.9, 1] });
          } else if (id === 'square') {
            if (f.free(s, side * (h + 20), 4)) f.put(`ny_brown${Math.floor(k * 6)}`, s, side * (h + 22), { face: 'road', y: y + 0.08, scale: [8 / 6.2, 1.1, 1] });
          }
          if ((id === 'brooklyn' || id === 'soho' || id === 'midtown' || id === 'square') && s % 32 < 8) f.put('ny_lamp', s + (side > 0 ? 16 : 0), side * (h + 0.7));
          if ((id === 'brooklyn' || id === 'soho') && hash(s * 2.7 + side) > 0.8) f.put('ny_hydrant', s + 3, side * (h + 0.7), {});
          if (id === 'park' && side > 0 && s % 16 < 8 && f.free(s, h + 2.6, 0.5)) f.put('ny_lamp', s, h + 0.9);
        }
        // both banks of the East River are wall-to-wall city, which the bridge looks straight down on
        if (((id === 'brooklyn' && s > 700) || (id === 'soho' && s < 2460)) && s % 128 < 8) {
          for (const side of [-1, 1]) for (let d = h + 82; d < 480; d += 61) {
            const at = s + (hash(d * 0.7 + side) - 0.5) * 30, k = (hash(at * 0.13 + d * side) * 4) | 0;
            f.put(`ny_shore${k}`, at, side * d, { y: f.groundY(at, side * d), rot: f.heading(at), scale: [1, 0.75 + hash(at + d) * 0.55, 1] });
          }
        }
        // the blocks behind the park, and the towers beyond them
        if (id === 'park' && s % 24 < 8) f.put(`ny_tower${Math.floor(hash(s * 0.17) * 4)}`, s, h + 150 + hash(s) * 40, { face: 'road', y: y - 1, scale: [1.3, 1.1 + hash(s * 3) * 0.8, 1] });
      }
    },
    backdrop(b) {
      // Manhattan ahead, New Jersey and Queens low on the horizon
      b.skyline({ seed: 7, count: 340, height: [30, 330], width: [18, 40], spires: 0.05, haze: 0.34, spread: 1.7, near: 1050, depth: 650,
        colours: ['#8d9aa8', '#b8aa98', '#6e7d91', '#c8c0b0', '#8a6a5a', '#a8b8c8'] });
      b.range({ r0: 2000, r1: 2600, na: 400, nr: 10, height: (x, z, th, t) => b.crest(t, x, z) * (16 + 26 * Math.max(0, b.fbm(x / 500, z / 500) + 0.25)) },
        { rock: '#6a6e78', veg: '#3a4a34', vegLine: 300, vegAmt: 1, haze: 0.66, bump: 0.4 }, -30);
    },
  };
}

const NY_STREET = { land: ['paving', [0.62, 0.6, 0.58]], verge: ['paving', [0.7, 0.68, 0.66]], pave: ['paving', [0.82, 0.8, 0.77]], relief: 0 };
const NY_PARK = { land: ['meadow', [1.05, 0.95, 0.55]], verge: ['soil', [1.0, 0.86, 0.66]], pave: ['paving', [0.86, 0.8, 0.72]], shore: ['soil', [0.9, 0.82, 0.66]] };
const nyBlocks = flat({ drop: 0.02, rough: 0 });
const nyEastRiver = (s, a, ry, level) => level - 6;
// the bridge approaches are viaducts: the road climbs, the city either side stays down by the water
const nyApproach = (s, a, ry, level) => lerp(ry - 0.02, Math.min(ry - 0.02, level + 4), smooth(30, 44, a));
// a block of the far shore, 60 m along the water: brick and glass of different heights, floor on floor of
// windows, the wooden water tanks of New York on the roofs and a strip of park along the quay
function nyShore(b, kit, i) {
  const rnd = kit.rng(1260 + i);
  const stones = ['brick#8a4434', 'brick#a2604a', 'stone#b8a488', 'concrete#9a9a98', 'glass#5a7488', 'brick#6e3a30', 'stone#c8bca8', 'glass#46606e'];
  let x = -30;
  while (x < 28) {
    const w = Math.min(rr(rnd, 9, 17), 30 - x), d = rr(rnd, 10, 18), z = rr(rnd, -8, 4), tall = rnd() < 0.22;
    const H = tall ? rr(rnd, 34, 56) : rr(rnd, 12, 27), mat = stones[tall && rnd() < 0.6 ? (rnd() < 0.5 ? 4 : 7) : (rnd() * stones.length) | 0];
    const x1 = x + w - 0.8;
    b.box(x, -8, z - d / 2, x1, H, z + d / 2, mat);
    for (let y = 3.4; y < H - 2; y += 3.4) b.box(x - 0.05, y, z - d / 2 - 0.05, x1 + 0.05, y + 1.5, z + d / 2 + 0.05, mat.startsWith('glass') ? 'concrete#b8bcc0' : 'glass#2e3a48', { top: false });
    b.box(x - 0.2, H, z - d / 2 - 0.2, x1 + 0.2, H + 0.6, z + d / 2 + 0.2, mat.startsWith('glass') ? 'metal#7a8288' : mat);
    const tx = x + rr(rnd, 2.2, Math.max(2.4, w - 3)), tz = z + rr(rnd, -d / 4, d / 4);
    if (!tall && rnd() < 0.6) {
      for (const [dx, dz] of [[-0.9, -0.9], [0.9, -0.9], [0.9, 0.9], [-0.9, 0.9]]) b.box(tx + dx - 0.12, H + 0.6, tz + dz - 0.12, tx + dx + 0.12, H + 2.6, tz + dz + 0.12, 'metal#3a3432');
      b.cyl(tx, H + 2.6, tz, 1.5, 1.4, 2.8, 'wood#7a5638', { seg: 9, cap: false });
      b.cyl(tx, H + 5.4, tz, 1.55, 0.05, 1.1, 'wood#4a3a2c', { seg: 9, cap: false });
    } else b.box(tx - 1.4, H + 0.6, tz - 1.6, tx + 1.4, H + 2.8, tz + 1.6, 'concrete#8a8884');
    x += w;
  }
  b.box(-30, -8, 9, 30, 0.5, 18, 'stone#6a665e'); // the quay
  for (let k = 0; k < 11; k++) ball(b, -27 + k * 5.4 + rr(rnd, -1.5, 1.5), rr(rnd, 2.6, 3.4), rr(rnd, 11.5, 15), rr(rnd, 2, 3.2), pick(rnd, ['leaf#6a5a20', 'leaf#8a5418', 'leaf#3e5a26', 'leaf#7a3a1c']), { seg: 6, steps: 3, sy: 0.9 });
}
const nyLawn = hills({ amp: 3.5, from: 16, reach: 40, scale: 60, rise: 1 });
const nyPond = lake({ from: 14, shore: 6, width: 75, depth: 3, far: 5, farScale: 80 });

const PLACE_NEWYORK = {
  id: 'us-newyork',
  country: 'Mỹ', name: 'New York', flag: '🇺🇸', continent: 'north-america', leftHand: false,
  blurb: 'Bậc thềm Brooklyn, vòm gothic cầu Brooklyn, Manhattan trước mặt, khải hoàn môn Washington Square và Central Park lá đỏ',
  kind: ['city'],
  season: 'autumn',
  road: {
    lanes: 4, laneWidth: 3.1, shoulder: 0.3, surface: 'asphalt', bend: 0.3,
    height: (s) => 7 + 17 * smooth(720, 1180, s) * (1 - smooth(2050, 2500, s)),
    markings: { centre: 'double-yellow', edge: 'white' },
  },
  water: { level: 0, color: '#2a4a58', mix: 0.6, waves: 0.4 },
  times: { sunset: 5, day: 4, night: 4, dawn: 2 },
  weather: { clear: 6, overcast: 2.5, rain: 1.5, storm: 0.3, snow: 0, fog: 0.6 },
  air: { tint: '#c8ccd6', mix: 0.1, near: 300, far: 2400 },
  life: [],
  traffic: {
    density: 0.6,
    mix: { sedan: 2, suv: 2, hatch: 0.8, van: 1.2, boxtruck: 0.7, bus: 0.6, moto: 0.2, bicycle: 1 },
    local: [
      { id: 'taxi-ny', part: 'ny_cab', kmh: 40, share: 3.4, reason: 'Taxi vàng New York' },
      { id: 'xe-hoc-sinh', part: 'ny_bus', kmh: 35, share: 0.35, reason: 'Xe buýt học sinh màu vàng' },
    ],
  },
  people: {
    density: 0.85,
    dress: ['áo khoác dài', 'áo len cổ lọ', 'mũ beanie', 'giày sneaker', 'vest công sở', 'khăn quàng', 'ba lô'],
    activities: ['đi bộ vội với cốc cà phê', 'dắt nhiều chó', 'chạy bộ trong công viên', 'đạp xe', 'vẫy taxi', 'chơi nhạc đường phố', 'đọc sách trên ghế'],
  },
  signs: { style: 'mutcd', name: 'NEW YORK', alt: 'Brooklyn', board: { bg: '#1f6a42' } },
  authentic: {
    stoops: 'Nhà brownstone Brooklyn với bậc thềm cao và trụ cứu hỏa',
    hydrant: 'Quầy hoa và bí ngô mùa thu trước tiệm tạp hóa góc phố',
    cafe: 'Quán cà phê vỉa hè Brooklyn',
    bridgesign: 'Đường lên cầu Brooklyn',
    bridge: 'Cầu Brooklyn (1883): tháp đá vòm nhọn và lưới dây cáp đan chéo',
    bridgelamps: 'Đèn cổ và ghế trên lối đi bộ của cầu Brooklyn',
    river: 'Phà, tàu kéo và taxi nước trên East River',
    hotdog: 'Xe bánh mì xúc xích có ô vàng xanh',
    subway: 'Lối xuống tàu điện ngầm với đèn cầu xanh',
    steam: 'Hơi nước bốc lên từ nắp cống Manhattan',
    squarearch: 'Khải hoàn môn đá cẩm thạch ở Washington Square',
    musicians: 'Đàn piano và nhạc jazz đường phố ở quảng trường Washington',
    theatres: 'Mái hiên đèn của các nhà hát Broadway',
    billboards: 'Biển đèn khổng lồ quanh Times Square',
    carriage: 'Xe ngựa dạo quanh Central Park',
    bowbridge: 'Cầu gang cong Bow Bridge trên hồ Central Park',
    rocks: 'Đá phiến Manhattan nhô lên giữa bãi cỏ công viên',
    benches: 'Hàng ghế gỗ xanh dưới tán cây mùa thu',
    birds: 'Bồ câu thành phố và ngỗng trên hồ',
  },
  route: {
    length: 6000, limit: 40,
    zones: [{ from: 0, limit: 40 }, { from: 900, limit: 55 }, { from: 2500, limit: 35 }, { from: 4700, limit: 30 }],
    blend: 90,
    segments: [
      {
        at: 0, id: 'brooklyn', name: 'Brooklyn Heights', terrain: sides(nyApproach), ground: NY_STREET, pavement: 4.5, verge: 0.2, kerb: '#b8b4ac',
        plants: [
          { kind: 'ny_plane', every: 12, d: [7.6, 7.8], onPavement: true, scale: [0.6, 0.8], clear: 0.3 },
          { kind: 'ny_leaves', per100: 40, d: [6.6, 7.6], onPavement: true },
        ],
      },
      {
        at: 1050, id: 'bridge', name: 'Cầu Brooklyn', terrain: sides(nyEastRiver), ground: NY_STREET, pavement: 2.6, verge: 0.2, kerb: '#8a8680',
        bridge: { rail: 'iron', color: '#8a8074', pier: 4000 }, plants: [],
      },
      {
        at: 2150, id: 'soho', name: 'SoHo', terrain: sides(nyApproach), ground: NY_STREET, pavement: 4, verge: 0.2, kerb: '#b8b4ac',
        plants: [{ kind: 'ny_ginkgo', every: 24, d: [7.6, 7.8], onPavement: true, scale: [0.6, 0.75], clear: 0.3 }],
      },
      {
        at: 3150, id: 'square', name: 'Washington Square', terrain: sides(nyBlocks), ground: NY_PARK, pavement: 5, verge: 0.6, kerb: '#b8b4ac',
        plants: [
          { kind: 'ny_maple', per100: 12, d: [12, 26] },
          { kind: 'ny_ginkgo', per100: 6, d: [12, 28] },
          { kind: 'ny_leaves', per100: 120, d: [6.6, 20] },
        ],
      },
      {
        at: 3650, id: 'midtown', name: 'Broadway · Times Square', terrain: sides(nyBlocks), ground: NY_STREET, pavement: 4.5, verge: 0.2, kerb: '#b8b4ac', plants: [],
      },
      {
        at: 4700, id: 'park', name: 'Central Park', terrain: sides(nyPond, nyLawn), ground: NY_PARK, pavement: 3, verge: 1,
        plants: [
          { kind: 'ny_elm', every: 11, d: [11, 11.6], side: 'right', scale: [0.9, 1.1] },
          { kind: 'ny_maple', per100: 14, d: [13, 50], side: 'right', scale: [0.8, 1.2] },
          { kind: 'ny_ginkgo', per100: 7, d: [13, 40], side: 'right' },
          { kind: 'ny_plane', per100: 6, d: [30, 90], side: 'right', scale: [0.9, 1.3] },
          { kind: 'ny_maple', per100: 9, d: [9.5, 13], side: 'left', scale: [0.6, 0.9] },
          { kind: 'ny_maple', per100: 16, d: [96, 130], side: 'left', scale: [1, 1.5] },
          { kind: 'ny_leaves', per100: 200, d: [9.5, 13.5] },
        ],
      },
    ],
    events: [
      { at: 130, span: 80, kind: 'stoops', name: 'Thềm nhà brownstone' },
      { at: 340, span: 12, kind: 'hydrant', name: 'Tiệm tạp hóa góc phố', clear: [5, 10] },
      { at: 560, span: 12, kind: 'cafe', name: 'Cà phê Brooklyn', clear: [-9, -4] },
      { at: 790, span: 8, kind: 'bridgesign', name: 'Lên cầu Brooklyn' },
      { at: 1000, kind: 'birds', name: 'Bồ câu', params: { species: 'pigeon', d: 12, count: 14, height: 16 } },
      { at: 1200, span: 70, kind: 'bridgelamps', name: 'Đèn cổ trên cầu' },
      { at: 1420, kind: 'birds', name: 'Đàn chim qua sông', params: { species: 'gull', d: 30, count: 9, height: 20 } },
      { at: 1600, span: 440, kind: 'bridge', name: 'Cầu Brooklyn', lead: 1300, trail: 500 },
      { at: 1630, span: 300, kind: 'river', name: 'Tàu thuyền East River', lead: 700 },
      { at: 1890, kind: 'birds', name: 'Mòng biển sông Đông', params: { species: 'gull', d: -26, count: 16, height: 14 } },
      { at: 2000, span: 70, kind: 'bridgelamps', name: 'Lối đi bộ trên cầu' },
      { at: 2150, span: 20, kind: 'bridgesign', name: 'Vào Manhattan' },
      { at: 2360, span: 40, kind: 'hotdog', name: 'Xe hot dog' },
      { at: 2540, span: 10, kind: 'subway', name: 'Ga tàu điện ngầm', clear: [-9, -3] },
      { at: 2780, kind: 'steam', name: 'Hơi nước mặt đường', params: { d: 2, count: 3 } },
      { at: 3000, span: 14, kind: 'cafe', name: 'Cà phê SoHo', clear: [-8, -3] },
      { at: 3270, span: 12, kind: 'musicians', name: 'Nhạc đường phố', clear: [-10, -3] },
      { at: 3450, span: 8, kind: 'squarearch', name: 'Washington Square Arch', clear: [-16, 16], lead: 1000 },
      { at: 3720, span: 12, kind: 'subway', name: 'Lối xuống metro', clear: [-9, -3] },
      { at: 3960, span: 70, kind: 'theatres', name: 'Nhà hát Broadway', clear: [[5, 22], [-22, -5]] },
      { at: 4240, span: 80, kind: 'billboards', name: 'Biển đèn Times Square', clear: [[5, 22], [-22, -5]], lead: 900 },
      { at: 4480, span: 40, kind: 'hotdog', name: 'Quầy xúc xích', clear: [[4, 6], [-6, -4]] },
      { at: 4800, span: 10, kind: 'carriage', name: 'Xe ngựa Central Park' },
      { at: 5050, span: 60, kind: 'benches', name: 'Ghế công viên', clear: [5, 10] },
      { at: 5230, span: 180, kind: 'bowbridge', name: 'Bow Bridge', clear: [-70, -9], lead: 900 },
      { at: 5520, span: 80, kind: 'rocks', name: 'Đá phiến công viên' },
      { at: 5650, kind: 'birds', name: 'Ngỗng trên hồ', params: { species: 'goose', d: -30, count: 12, height: 10 } },
      { at: 5830, span: 10, kind: 'carriage', name: 'Vòng xe ngựa cuối' },
    ],
  },
  init: newyorkInit,
};

export const PLACES = [PLACE_HAVANA, PLACE_GUANAJUATO, PLACE_RIO, PLACE_CUSCO, PLACE_ROCKIES, PLACE_PATAGONIA, PLACE_NEWYORK];
