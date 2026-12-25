
/* ################################ QUẾ LÂM · DƯƠNG SÓC: sông Li mùa lúa chín ################################ */
const GL_TOWN = [3820, 4880];
const glRoad = (s) => 3.6 + 0.35 * Math.sin(s / 170) + 0.25 * Math.sin(s / 61) + 2.6 * smooth(5050, 5500, s);
const glPaddy = (s, a, ry, level, side) => lerp(ry - 0.4, ry - 1.1, smooth(5.5, 9, a)) + smooth(260, 420, a) * 3 * fbm(s / 90, a / 90);
const glLi = river({ from: 8.5, width: 120, depth: 3, bank: 0.7, far: 3 });
const glYulong = river({ from: 9, width: 34, depth: 1.8, bank: 0.6, far: 2 });
const GL_GROUND = {
  verge: ['soil', [0.98, 0.92, 0.72]], land: ['meadow', [0.78, 1.1, 0.55]], shore: ['soil', [0.82, 0.76, 0.56]],
};
const GL_PADDY = {
  ...GL_GROUND,
  at: (s, d, y, ry) => {
    if (Math.abs(d) < 8 || y < -0.2 || y > ry - 0.6) return null;
    // the grassy dikes between one family's plot and the next
    if ((s + 7 * Math.floor(Math.abs(d) / 23)) % 26 < 2.6 || Math.abs(d) % 23 < 3) return ['meadow', [0.55, 0.95, 0.4]];
    const h = terrain.hash(Math.floor((s + 7 * Math.floor(Math.abs(d) / 23)) / 26) * 5.1 + Math.floor(Math.abs(d) / 23) * 13.7 + (d > 0 ? 3 : 0));
    // golden fields, a few still green, some already cut to pale stubble
    return h < 0.62 ? ['meadow', [1.75, 1.32, 0.34]] : h < 0.82 ? ['meadow', [0.95, 1.42, 0.45]] : ['soil', [1.35, 1.12, 0.66]];
  },
};
const GL_STONE_TOWN = { pave: ['paving', [0.86, 0.82, 0.76]], verge: ['paving', [0.8, 0.76, 0.7]], land: ['paving', [0.68, 0.65, 0.6]], shore: ['soil', [0.6, 0.55, 0.45]] };

// bamboo raft with its two upturned ends; canopy = tourist raft
function glRaft(b, rnd, { canopy, people = 0 } = {}) {
  for (let i = 0; i < 7; i++) {
    const z = -0.66 + i * 0.22;
    tube(b, [V(-4.3, 0.36, z * 0.85), V(-3.6, 0.1, z), V(3.2, 0.1, z), V(3.9, 0.22, z * 0.9), V(4.5, 0.55, z * 0.72)], 0.1, 0.085, i % 2 ? 'leaf#b4a45a' : 'leaf#9c9248', 7);
  }
  for (const x of [-3, -1, 1, 3]) b.beam(V(x, 0.2, -0.75), V(x, 0.2, 0.75), 0.09, 'wood#6a5030');
  if (canopy) {
    for (const x of [-1.6, 0.9]) for (const z of [-0.68, 0.68]) b.beam(V(x, 0.15, z), V(x, 1.95, z), 0.05, 'metal#9aa0a6');
    b.gable(-0.35, 1.9, 0, 2.9, 1.5, 0.35, `fabric${canopy}`, { over: 0.14, ridge: false, under: 'fabric#e8e0d0' });
  }
  for (let i = 0; i < people; i++) person(b, rnd, -1.2 + i * 0.85, 0.18, (i % 2 ? 0.25 : -0.25), { pose: 'sit', top: pick(rnd, ['#c43a2a', '#e8a22a', '#2a6a9a', '#e8e4da']), hat: i % 2 ? 'brim' : null }, Math.PI / 2);
  if (people) { person(b, rnd, 3.1, 0.2, 0, { hat: 'cone', arms: 'hold', top: '#3a4a5a' }, Math.PI / 2); b.beam(V(3.4, 1.3, 0.3), V(1.4, -0.9, 1.5), 0.05, 'leaf#a89a58'); }
}
function glCormorant(b, x, y, z, turn = 0) {
  b.at(x, y, z, turn, () => {
    const black = 'fabric#15171a';
    limb(b, V(0, 0.16, -0.16), V(0, 0.34, 0.06), 0.05, 0.13, black, 7);
    ball(b, 0, 0.3, 0.02, 0.12, black, { seg: 8, steps: 5 });
    tube(b, [V(0, 0.36, 0.08), V(0, 0.55, 0.16), V(0, 0.66, 0.1), V(0, 0.72, 0.16)], 0.055, 0.032, black, 6);
    ball(b, 0, 0.73, 0.17, 0.047, black, { seg: 7, steps: 4 });
    limb(b, V(0, 0.73, 0.19), V(0, 0.71, 0.33), 0.022, 0.008, 'paint#d8b45a', 5);
    ball(b, 0, 0.68, 0.19, 0.03, 'paint#d8a03a', { seg: 6, steps: 3 });
    card(b, V(0.03, 0.34, -0.06), V(0, 0.12, -0.42), V(-0.03, 0.34, -0.06), black, V(0, 1, -0.3).normalize());
    for (const s of [-1, 1]) b.beam(V(s * 0.05, 0.2, 0), V(s * 0.06, 0, 0.02), 0.028, 'paint#2a2a2a');
  });
}
// the old cormorant fisherman: straw cape and hat, bamboo baskets, a storm lantern at the bow
function glFisher(b, rnd) {
  glRaft(b, rnd, {});
  person(b, rnd, -0.6, 0.18, 0, {
    pose: 'stand', hat: 'cone', hatColor: '#c8a860', top: '#38495a', legs: '#2a2e34', arms: 'out', skin: '#a87048',
    extra: (bb, { chest, head }) => {
      // shaggy straw rain cape and a white beard
      bb.lathe(0, chest.y - 0.42, chest.z - 0.02, [[0.34, 0], [0.27, 0.2], [0.1, 0.46]], 'thatch#a8905c', { seg: 12 });
      for (let i = 0; i < 26; i++) { const a = (i / 26) * TAU; bb.blade(V(Math.sin(a) * 0.3, chest.y - 0.36, Math.cos(a) * 0.3), V(Math.sin(a + 0.18) * 0.3, chest.y - 0.36, Math.cos(a + 0.18) * 0.3), V(Math.sin(a + 0.09) * 0.36, chest.y - 0.55, Math.cos(a + 0.09) * 0.36), 'thatch#8a7444'); }
      bb.tri(V(-0.06, head.y - 0.05, head.z + 0.1), V(0.06, head.y - 0.05, head.z + 0.1), V(0, head.y - 0.34, head.z + 0.16), 'fabric#e8e6e0');
    },
  }, Math.PI / 2);
  // the shoulder pole the birds perch on
  b.beam(V(0.5, 0.86, -1.05), V(0.5, 0.86, 1.05), 0.055, 'wood#8a6a40');
  b.beam(V(0.5, 0.2, -0.55), V(0.5, 0.86, -0.55), 0.04, 'wood#6a4c2c').beam(V(0.5, 0.2, 0.55), V(0.5, 0.86, 0.55), 0.04, 'wood#6a4c2c');
  glCormorant(b, 0.5, 0.9, -0.92, Math.PI / 2 + 0.3);
  glCormorant(b, 0.5, 0.9, 0.92, Math.PI / 2 - 0.4);
  glCormorant(b, 2.4, 0.2, 0.35, Math.PI / 2);
  for (const [x, z] of [[-2.2, 0.2], [-2.8, -0.25]]) b.lathe(x, 0.18, z, [[0.17, 0], [0.3, 0.2], [0.24, 0.42], [0.27, 0.46]], 'thatch#8a6c3c', { seg: 12 });
  b.beam(V(3.7, 0.2, 0), V(3.7, 1.0, 0), 0.04, 'wood#5a4028');
  ball(b, 3.7, 1.12, 0, 0.14, { l: 'paint', c: '#ffb04a', glow: 3.2 }, { seg: 9, steps: 6, sy: 1.25 });
  b.cyl(3.7, 1.28, 0, 0.1, 0.04, 0.09, 'metal#3a3a3a', { seg: 8 });
}
function glEbike(b, rnd) {
  scooterBike(b, rnd, { body: '#2a6a8a', electric: true, rider: { top: '#a8482a', helmet: '#d8d4c8' } });
  b.beam(V(0, 1.05, -0.35), V(0, 2.02, -0.02), 0.03, 'metal#8a8e94');
  b.lathe(0, 1.96, 0, [[0.7, 0], [0.45, 0.17], [0.02, 0.26]], 'fabric#3a6aa0', { seg: 10, flat: true });
}
// a lone karst peak shaped like the Moon Hill: a limestone fin pierced by a round natural arch
function glMoonHill(b, rnd) {
  const W = 118, H = 172, D = 40, nx = 72, ny = 42, hx = 4, hy = 112, hr = 27;
  const top = (x) => H * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(x) / W, 2.6)), 0.75) * (1 + 0.09 * fbm(x / 26, 3));
  const sample = (i, j, side) => {
    let x = -W + (2 * W * i) / nx, y = -5 + (top(x) + 5) * (j / ny);
    const dx = x - hx, dy = y - hy, r = Math.hypot(dx, dy), rim = hr * (1 + 0.06 * fbm(Math.atan2(dy, dx) * 2.4, 7));
    let edge = false;
    if (r < rim) { x = hx + (dx / (r || 1)) * rim; y = hy + (dy / (r || 1)) * rim; edge = true; }
    const t = clamp01(y / Math.max(1, top(x))), ex = Math.min(1, Math.abs(x) / W);
    const z = D * Math.sqrt(Math.max(0, 1 - ex * ex)) * Math.pow(Math.max(0, 1 - t * t * t), 0.6) * (1 + 0.32 * fbm(x / 21 + side * 5, y / 17) + 0.16 * fbm(x / 8, y / 8 + side * 9));
    return { p: V(x, y, side * Math.max(z, edge ? 5 : 0.2)), in: r < rim * 0.999 };
  };
  const veg = ['#46682c', '#4f7430', '#3f5f28', '#587a32'], rock = ['#b0b0a2', '#9ca094', '#c0bcac', '#8a8e82'];
  const spots = [];
  for (const side of [-1, 1]) {
    const grid = Array.from({ length: nx + 1 }, (_, i) => Array.from({ length: ny + 1 }, (_, j) => sample(i, j, side)));
    for (let i = 0; i < nx; i++) {
      for (let j = 0; j < ny; j++) {
        const a = grid[i][j], c = grid[i + 1][j], d = grid[i + 1][j + 1], e = grid[i][j + 1];
        if (a.in && c.in && d.in && e.in) continue;
        const patch = fbm(i * 0.34 + side * 7, j * 0.09);
        const ringNear = Math.hypot(a.p.x - hx, a.p.y - hy) < hr * 1.45;
        const bare = patch > 0.14 || ringNear && patch > -0.2;
        const mat = bare ? `concrete${patchTone(rock, a.p, 0.07, 5)}` : `leaf${patchTone(veg, a.p, 0.045, 17)}`;
        if (side > 0) { b.tri(a.p, c.p, d.p, mat); b.tri(a.p, d.p, e.p, mat); } else { b.tri(a.p, d.p, c.p, mat); b.tri(a.p, e.p, d.p, mat); }
        if (!bare && (i + j) % 2 === 0) spots.push([a.p, side]);
      }
    }
  }
  // the inside of the arch: bare, pale, with a few hanging stalactites
  const N = 56;
  const ring = (k, side) => {
    const a = (k / N) * TAU, rim = hr * (1 + 0.06 * fbm(a * 2.4, 7)), x = hx + Math.cos(a) * rim, y = hy + Math.sin(a) * rim;
    const t = clamp01(y / Math.max(1, top(x))), ex = Math.min(1, Math.abs(x) / W);
    return V(x, y, side * Math.max(5, D * Math.sqrt(1 - ex * ex) * Math.pow(Math.max(0, 1 - t * t * t), 0.6) * (1 + 0.32 * fbm(x / 21 + side * 5, y / 17) + 0.16 * fbm(x / 8, y / 8 + side * 9))));
  };
  for (let k = 0; k < N; k++) {
    const a = ring(k, 1), c = ring(k + 1, 1), d = ring(k + 1, -1), e = ring(k, -1), mat = `concrete${rock[k % 3]}`;
    b.quad(a, c, d, e, mat, { double: true });
    if (k > 4 && k < N / 2 - 4 && k % 3 === 0) {
      const m = a.clone().lerp(e, 0.3 + rnd() * 0.4);
      limb(b, m, m.clone().add(V(0, -2.5 - rnd() * 4, 0)), 0.9, 0.1, 'rock#9a9280', 5);
    }
  }
  for (let k = 0; k < 1100 && spots.length; k++) {
    const [p, side] = spots[(rnd() * spots.length) | 0], size = 2.4 + rnd() * 1.8;
    const c = p.clone().add(V((rnd() - 0.5) * 3, (rnd() - 0.5) * 3, side * (0.8 + rnd() * 1.6)));
    for (let q = 0; q < 2; q++) {
      const n = V((rnd() - 0.5), 0.6, side).normalize(), u = V(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize().multiplyScalar(size), w = V().crossVectors(u, n).normalize().multiplyScalar(size * 0.7);
      card(b, c.clone().addScaledVector(u, -0.6), c.clone().add(w), c.clone().addScaledVector(u, 0.6), `leaf${veg[(k + q) % veg.length]}`, n);
    }
  }
}
function glStoneBridge(b) {
  // the single tall arch of an old Yulong River bridge, draped with green at its shoulders
  const span = 34, R = 12.5, deck = (x) => 1.2 + 5.6 * Math.pow(Math.max(0, 1 - (x / (span / 2)) ** 2), 0.8);
  const under = (x) => (Math.abs(x) < R ? Math.sqrt(R * R - x * x) * 0.46 - 1.2 : -3);
  const n = 34;
  for (let i = 0; i < n; i++) {
    const x0 = -span / 2 + (i * span) / n, x1 = x0 + span / n;
    for (const z of [-2, 2]) b.quad(V(x0, under(x0), z), V(x1, under(x1), z), V(x1, deck(x1), z), V(x0, deck(x0), z), i % 3 ? 'stone#98907e' : 'stone#8a8272', { double: true });
    b.quad(V(x0, deck(x0), 2), V(x1, deck(x1), 2), V(x1, deck(x1), -2), V(x0, deck(x0), -2), 'paving#a49c8a', { double: true });
    b.quad(V(x0, under(x0), -2), V(x1, under(x1), -2), V(x1, under(x1), 2), V(x0, under(x0), 2), 'stone#7a7364', { double: true });
    if (Math.abs(x0) < R) for (const z of [-2.06, 2.06]) b.beam(V(x0, under(x0) + 0.3, z), V(x1, under(x1) + 0.3, z), 0.6, i % 2 ? 'stone#b4ac98' : 'stone#a49c88');
    for (const z of [-1.8, 1.8]) b.box(x0, deck(x0) - 0.1, z - 0.18, x0 + 0.5, deck(x0) + 0.5, z + 0.18, 'stone#aaa290');
  }
  const r = rng(61);
  for (let i = 0; i < 40; i++) {
    const x = (r() - 0.5) * span, z = r() < 0.5 ? -2.1 : 2.1;
    leaves(b, r, x, deck(x) - 0.5 - r() * 2.2 * (Math.abs(x) / 17), z, 0.9, 0.6, 0.35, 16, 0.3, ['leaf#5a7a2a', 'leaf#466424', 'leaf#35501c'], { droop: 0.6 });
  }
}
function glWaterWheel(b) {
  // tall bamboo noria: spokes, paddles and little tilted tubes that lift the water
  const R = 4.2, n = 20;
  for (const z of [-0.45, 0.45]) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU, c = ((i + 1) / n) * TAU;
      b.beam(V(Math.cos(a) * R, R - 0.8 + Math.sin(a) * R, z), V(Math.cos(c) * R, R - 0.8 + Math.sin(c) * R, z), 0.09, 'leaf#a8944c');
      b.beam(V(0, R - 0.8, z), V(Math.cos(a) * R, R - 0.8 + Math.sin(a) * R, z), 0.06, 'leaf#8a7c3e');
    }
  }
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU, p = V(Math.cos(a) * R, R - 0.8 + Math.sin(a) * R, 0);
    b.quad(V(p.x * 1.06, p.y + Math.sin(a) * 0.25, -0.45), V(p.x * 1.06, p.y + Math.sin(a) * 0.25, 0.45), V(p.x * 0.92, p.y - Math.sin(a) * 0.3, 0.45), V(p.x * 0.92, p.y - Math.sin(a) * 0.3, -0.45), 'thatch#8a7440', { double: true });
    limb(b, V(p.x, p.y, 0.5), V(p.x + Math.cos(a + 1.7) * 0.6, p.y + Math.sin(a + 1.7) * 0.6, 0.62), 0.09, 0.09, 'leaf#b4a456', 6);
  }
  for (const z of [-0.9, 0.9]) for (const x of [-1.6, 1.6]) b.beam(V(x, -2, z * 1.4), V(0, R - 0.8, z), 0.18, 'wood#6a5232');
  b.beam(V(0, R - 0.8, -1.1), V(0, R - 0.8, 1.1), 0.24, 'wood#5a4228');
  b.beam(V(0, 2 * R - 1.3, 0.8), V(7, 2 * R - 2.2, 0.8), 0.18, 'leaf#a8944c');
  for (const x of [3, 6.4]) b.beam(V(x, -2, 0.8), V(x, 2 * R - 2, 0.8), 0.14, 'wood#6a5232');
}
// Yangshuo West Street: two storeys of grey brick and dark timber under curved eaves
function glShop(b, v, { sign, vsign }) {
  const w = [7.4, 6.2, 8.2][v], d = 7, gf = 3.2, uf = 2.7;
  const wall = ['brick#a8a29a', 'plaster#e8e2d4', 'wood#6e4428'][v], timber = 'wood#5a2c18';
  b.box(-w / 2, -1.5, -d / 2, w / 2, 0.14, d / 2 + 0.05, 'stone#8d867a');
  shopfront(b, -w / 2, w / 2, 0.14, d / 2, gf, { bays: 3, wall: v === 1 ? { l: 'plaster', c: '#d8ccb4', glow: 0.14 } : wall, frame: timber });
  b.facade({ x0: -w / 2, x1: w / 2, y0: gf + 0.14, z: d / 2, floors: 1, fh: uf, bays: v === 2 ? 4 : 3, wall: v === 1 ? 'plaster#e8e2d4' : wall, win: 'lattice#8a4a2a', ww: 0.72, wh: 0.66, frame: timber, cornice: false });
  sidesAndBack(b, w, d, gf + uf, wall, { y0: 0.14 });
  // balcony rail and the tiled skirt roof over the shopfront
  b.box(-w / 2, gf + 0.02, d / 2, w / 2, gf + 0.14, d / 2 + 0.75, timber, { bottom: true });
  b.railing(V(-w / 2 + 0.1, gf + 0.14, d / 2 + 0.7), V(w / 2 - 0.1, gf + 0.14, d / 2 + 0.7), 0.85, 'wood#7a3a20', { gap: 0.3, post: 0.05 });
  b.quad(V(-w / 2, gf - 0.5, d / 2 + 1.25), V(w / 2, gf - 0.5, d / 2 + 1.25), V(w / 2, gf, d / 2), V(-w / 2, gf, d / 2), 'darktile#8c8a84', { double: true });
  eastRoof(b, 0, gf + uf + 0.14, 0, w - 0.5, d, 1.7, { tile: 'darktile#86847c', over: 0.75, lift: 0.5, ends: false, rafters: null, under: timber });
  // stepped "horse head" gable walls between neighbours
  for (const s of [-1, 1]) for (let k = 0; k < 3; k++) {
    const z0 = -d / 2 + k * 1.2, z1 = d / 2 - k * 1.2, y = gf + uf + 0.14 + k * 0.62;
    if (v === 1) {
      b.box(s * (w / 2) - 0.16, y - 0.2, z0, s * (w / 2) + 0.16, y + 0.55, z1, 'plaster#eae6da');
      b.box(s * (w / 2) - 0.24, y + 0.55, z0 - 0.15, s * (w / 2) + 0.24, y + 0.7, z1 + 0.15, 'darktile#55554f');
    }
  }
  b.sign(sign, 0, gf - 0.66, d / 2 + 1.2, { width: Math.min(w * 0.55, 3.2), back: true, edge: 'wood#3a1a0a' });
  if (vsign) b.sign(vsign, -w / 2 + 0.5, gf + 1.45, d / 2 + 0.82, { width: 0.45, back: true, edge: 'wood#3a1a0a' });
  for (const x of [-w / 2 + 1.1, 0, w / 2 - 1.1]) {
    ball(b, x, gf + 1.95, d / 2 + 0.85, 0.24, { l: 'fabric', c: '#d8231a', glow: 1.5 }, { seg: 10, steps: 6, sy: 0.84 });
    b.cyl(x, gf + 2.14, d / 2 + 0.85, 0.07, 0.07, 0.06, 'paint#c9a23a', { seg: 8 });
    b.beam(V(x, gf + 1.75, d / 2 + 0.85), V(x, gf + 1.5, d / 2 + 0.85), 0.05, 'fabric#e8b02a');
    b.beam(V(x, gf + 2.2, d / 2 + 0.85), V(x, gf + uf + 0.05, d / 2 + 0.6), 0.015, 'metal#2a2a2a');
  }
}
function glVillageHouse(b, v) {
  const w = [9.5, 8][v], d = 6.4, h = 5.4, wall = v ? 'plaster#e4dccb' : 'brick#b4aea4';
  b.box(-w / 2 - 0.2, -2, -d / 2 - 0.2, w / 2 + 0.2, 0.3, d / 2 + 0.2, 'stone#8d867a');
  b.facade({ x0: -w / 2, x1: w / 2, y0: 0.3, z: d / 2, floors: 2, fh: h / 2, bays: 3, wall, win: 'lattice#6a3a22', ww: 0.5, wh: 0.5, frame: 'stone#b8b2a4', door: 1, doorFill: 'door#7a3a24' });
  sidesAndBack(b, w, d, h, wall, { y0: 0.3 });
  b.gable(0, h + 0.3, 0, w - 0.4, d, 1.7, 'darktile#85837b', { over: 0.55, wall });
  for (const s of [-1, 1]) for (let k = 0; k < 3; k++) {
    const hw = d / 2 - k * 1.05, y = h + 0.05 + k * 0.62;
    b.box(s * (w / 2) - 0.16, y, -hw, s * (w / 2) + 0.16, y + 0.75, hw, 'plaster#e8e4d8');
    b.box(s * (w / 2) - 0.26, y + 0.75, -hw - 0.14, s * (w / 2) + 0.26, y + 0.9, hw + 0.14, 'darktile#4c4c46');
    for (const z of [-hw - 0.1, hw + 0.1]) b.beam(V(s * w / 2, y + 0.9, z), V(s * w / 2, y + 1.15, z * 1.12), 0.14, 'darktile#4c4c46');
  }
}
function glNineHorse(b, rnd) {
  // the great painted cliff that falls straight into the river
  const W = 150, H = 130, nx = 56, ny = 30;
  const P = (i, j) => {
    const x = -W / 2 + (W * i) / nx, top = H * (0.55 + 0.45 * Math.pow(Math.max(0, Math.sin((i / nx) * Math.PI)), 0.5)) * (1 + 0.16 * fbm(i / 7, 2));
    const t = j / ny, y = -6 + (top + 6) * t;
    const z = 30 * Math.sin((i / nx) * Math.PI) * (1 - Math.pow(t, 3)) + 7 * fbm(i / 5, j / 4) + 3 * fbm(i / 1.7, j / 3) - 34 * Math.pow(t, 6);
    return V(x, y, z);
  };
  const tones = ['#ddd8c6', '#c6b898', '#f0ece0', '#9a988e', '#b8b0a0', '#7a7a72', '#d4c6a4'];
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
    const streak = fbm(i * 0.34, j * 0.07 + 3), veg = j > ny * 0.72 || fbm(i * 0.13 + 9, j * 0.22) > 0.2;
    const mat = veg ? `leaf${['#3d5a24', '#4c6b2a', '#31491f'][(i + j) % 3]}` : `concrete${tones[Math.abs(Math.floor((streak + 1) * 11)) % tones.length]}`;
    b.tri(P(i, j), P(i + 1, j), P(i + 1, j + 1), mat); b.tri(P(i, j), P(i + 1, j + 1), P(i, j + 1), mat);
  }
  for (let i = 0; i < nx; i++) b.quad(P(i, ny), P(i + 1, ny), P(i + 1, 0).setZ(-40), P(i, 0).setZ(-40), 'leaf#3a5522', { double: true });
  for (let k = 0; k < 420; k++) {
    const i = (rnd() * nx) | 0, j = (ny * (0.45 + 0.55 * Math.sqrt(rnd()))) | 0;
    const p = P(i, Math.min(ny, j));
    leaves(b, rnd, p.x, p.y, p.z + 1.2, 3, 2.2, 2, 3, 3.4, ['leaf#4c6b2a', 'leaf#3d5a24', 'leaf#31491f'], { shell: 0.3 });
  }
}

function guilinInit(assets, kit) {
  const R = kit.rng(202);
  const board = boardMaker(kit), vboard = vertical(kit);
  const P = partsFor(kit, 'gl');
  const shopSigns = [board('桂林米粉', { w: 3.2 }), board('啤酒鱼 · 农家菜', { w: 3.2, bg: '#1f3a2a' }), board('手工扇 · 书画', { w: 3.2, bg: '#2a1c12' }),
    board('桂花糕', { w: 3.2, bg: '#8a5a12' }), board('茶馆', { w: 3.2, bg: '#3a2414' }), board('阳朔客栈', { w: 3.2, bg: '#5a1a10' })];
  const hung = [vboard('米粉'), vboard('客栈', { bg: '#1c2a3a' }), vboard('茶', { bg: '#1f3a2a' })];
  const names = { arch: board('阳朔西街', { w: 4.6, h: 0.8, bg: '#1c140e', fg: '#f2c94a' }), bridge: board('遇龙桥', { w: 1.8, h: 0.5, bg: '#b4ae9e', fg: '#2a221a' }), view: board('黄布倒影', { w: 2.2, h: 0.5 }), pomelo: board('沙田柚', { w: 1.9, h: 0.5, bg: '#8a6a0e' }), noodle: board('桂林米粉', { w: 2.2, h: 0.5 }), fan: board('书画纸扇', { w: 2.2, h: 0.5, bg: '#2a1c12' }) };

  for (let i = 0; i < 4; i++) {
    const o = [{ r: 34, h: 104, blunt: 0.56 }, { r: 46, h: 88, blunt: 0.7, lean: 0.2 }, { r: 30, h: 122, blunt: 0.46, lean: 0.06 }, { r: 55, h: 72, blunt: 0.62 }][i];
    P.lod(`karst${i}`, (b, far) => karst(b, kit.rng(300 + i), far ? { ...o, seg: 15, rings: 8, tufts: 90, tuft: 2.4 } : { ...o, seg: 32, rings: 17, tufts: 560 }), { castShadow: false });
  }
  for (let i = 0; i < 2; i++) P.lod(`bamboo${i}`, (b, far) => bambooClump(b, kit.rng(310 + i), { h: 9, canes: 14, far }));
  P.lod('osmanthus', (b, far) => {
    const r = kit.rng(320);
    broadTree(b, r, { h: 4.6, r: 2.2, tones: ['leaf#4c6e2a', 'leaf#36561e', 'leaf#253c16'], far, fork: 0.2, clumps: 5 });
    if (!far) leaves(b, r, 0, 3.2, 0, 2.3, 1.7, 2.3, 230, 0.13, ['fabric#f4b422', 'fabric#e89a14', 'fabric#d8880e'], { shell: 0.85 });
  });
  P.lod('camphor', (b, far) => broadTree(b, kit.rng(321), { h: 9.5, r: 4.4, tones: ['leaf#6a9032', 'leaf#4e7426', 'leaf#35541c'], far, clumps: 7 }));
  P.add('camphorfar', (b) => broadTree(b, kit.rng(322), { h: 7.5, r: 3.6, tones: ['leaf#5a7e2e', 'leaf#466824', 'leaf#30501a'], far: true, fork: 0.2 }), { castShadow: false });
  P.lod('pomelotree', (b, far) => {
    const r = kit.rng(323);
    broadTree(b, r, { h: 3.8, r: 1.9, tones: ['leaf#4a7426', 'leaf#35591c', 'leaf#264216'], fork: 0.18, clumps: 5, density: 0.65, far });
    for (let i = 0; i < (far ? 0 : 22); i++) { const a = r() * TAU, k = 1 + r() * 0.8; ball(b, Math.cos(a) * k, 1.5 + r() * 1.8, Math.sin(a) * k, 0.15, r() < 0.5 ? 'paint#e8cc3a' : 'paint#d8c41e', { seg: 5, steps: 3 }); }
  });
  P.add('banana', (b) => banana(b, kit.rng(324)));
  P.small('rice', (b) => tuft(b, kit.rng(325), { h: 0.55, n: 24, r: 0.55, tones: ['leaf#e8bc3a', 'leaf#d8a428', 'leaf#c8a43a'], heads: 'leaf#f4d466' }));
  P.small('grass', (b) => tuft(b, kit.rng(326), { h: 0.5, n: 18, tones: ['leaf#8aae3a', 'leaf#6a9030', 'leaf#b4b448'] }));
  P.small('reed', (b) => tuft(b, kit.rng(327), { h: 1.15, n: 20, r: 0.4, tones: ['leaf#7a9a3a', 'leaf#5e8030'], heads: 'leaf#d8ccae' }));
  P.add('straw', (b) => {
    b.lathe(0, 0, 0, [[0.2, -0.1], [0.62, 0.35], [0.5, 0.9], [0.2, 1.3], [0.02, 1.55]], 'thatch#d8b456', { seg: 11 });
    b.beam(V(0, 1.4, 0), V(0, 1.85, 0), 0.05, 'wood#7a5a30');
  });
  for (let v = 0; v < 3; v++) P.add(`shop${v}`, (b) => glShop(b, v, { sign: shopSigns[v], vsign: hung[v] }));
  for (let v = 0; v < 3; v++) P.add(`shopb${v}`, (b) => glShop(b, v, { sign: shopSigns[v + 3], vsign: hung[(v + 1) % 3] }));
  for (let v = 0; v < 2; v++) P.add(`house${v}`, (b) => glVillageHouse(b, v));
  P.add('raft', (b) => glRaft(b, kit.rng(330), { canopy: '#b8342a', people: 3 }));
  P.add('raftb', (b) => glRaft(b, kit.rng(331), { canopy: '#2a6a8a', people: 2 }));
  P.add('fisher', (b) => glFisher(b, kit.rng(332)));
  P.add('ebike', (b) => glEbike(b, kit.rng(333)));
  P.add('buffalo', (b) => buffalo(b));
  P.add('duck', (b) => duck(b));

  const karstAt = (f, s, d, k, scale, sink = 0) => f.put(`gl_karst${k}`, s, d, { y: Math.min(f.groundY(s, d), f.roadY(s)) - 2 - sink, rot: hash(s * 0.37 + d) * 6.28, scale });
  const populate = (f) => {
    // the karst towers: deterministic per cell, so chunks can be rebuilt in any order
    every(f, 40, 7, (s) => {
      for (const side of [-1, 1]) {
        const id = seg(s);
        const nearRiver = side < 0 && id === 'liriver', inTown = id === 'town';
        for (let ring = 0; ring < 3; ring++) {
          const key = s * 0.713 + side * 11.3 + ring * 41.7;
          if (hash(key) > (ring === 0 ? 0.3 : 0.56)) continue;
          let d = [52, 135, 270][ring] + hash(key + 1) * [55, 100, 150][ring];
          if (nearRiver) d += 112;
          if (inTown && ring === 0) d += 40;
          if (Math.abs(s - 5520) < 230 && side > 0) continue;
          const k = (hash(key + 2) * 4) | 0, size = [0.34, 0.8, 1.05][ring] + hash(key + 3) * [0.36, 0.55, 0.75][ring];
          karstAt(f, s + hash(key + 4) * 30, side * d, k, [size, size * (0.8 + hash(key + 5) * 0.55), size]);
          if (ring === 0) f.reserve(s - 25, s + 55, side * d - 30 * size, side * d + 30 * size);
        }
      }
    });
    for (let s = f.s0; s < f.s0 + f.length; s += 1) {
      const sg = f.segmentAt(s);
      if (sg.id === 'town') {
        if (s % 9 === 4) for (const side of [-1, 1]) {
          const d = side * (f.half + sg.pavement + 5);
          if (!f.free(s, d, 4)) continue;
          const v = (hash(s * 1.9 + side) * 3) | 0, w = [7.4, 6.2, 8.2][v];
          f.put(`gl_shop${hash(s * 2.3 + side) < 0.5 ? '' : 'b'}${v}`, s, d, { face: 'road', y: f.roadY(s) - 0.08, scale: [(9.1) / w, 0.93 + hash(s + side * 3) * 0.16, 1] });
          f.reserve(s - 4.5, s + 4.5, d - 4, d + 4);
        }
      } else if (sg.id === 'liriver' && s % 180 === 90) {
        for (const [ds, d, v] of [[0, 17, 0], [13, 19, 1], [29, 17.5, 1]]) f.put(`gl_house${v}`, s + ds, d, { face: 'road', y: f.groundY(s + ds, d) - 0.1 });
        f.reserve(s - 8, s + 38, 11, 24);
      }
    }
    function seg(s) { return f.segmentAt(s).id; }
  };

  const river = (f, list) => movers(f, P.parts, list);
  const field = (f, side, a) => Math.max(f.groundY(f.at, side * a), -0.1);
  const events = {
    rafts(f, o) {
      const d0 = o.d ?? -40;
      return river(f, Array.from({ length: 5 }, (_, i) => ({ part: i % 2 ? 'gl_raft' : 'gl_raftb', s: f.at + i * 22 + f.rnd() * 8, d: d0 - Math.sign(d0 || -1) * -1 * ((i % 3) * 11), y: -0.14, rot: Math.PI / 2 + (i % 2) * Math.PI + (f.rnd() - 0.5) * 0.25, step: cruise(24, 0.9, i / 5) })));
    },
    cormorant(f) {
      return river(f, [
        { part: 'gl_fisher', s: f.at + 12, d: -18, y: -0.12, rot: Math.PI / 2 + 0.25, step: bob(0.04, 1.1) },
        { part: 'gl_fisher', s: f.at + 46, d: -31, y: -0.12, rot: -Math.PI / 2 + 0.5, step: bob(0.05, 1.3, 2) },
        { part: 'gl_fisher', s: f.at + 95, d: -52, y: -0.12, rot: Math.PI / 2 - 0.4, step: bob(0.04, 0.9, 4) },
      ]);
    },
    bamboogrove(f) {
      // phoenix bamboo leaning over the road from both banks
      for (let i = 0; i < 26; i++) for (const side of [-1, 1]) {
        const s = f.at + i * 5.2 + f.rnd() * 2, d = side * (f.half + 1.7 + f.rnd() * 0.9);
        f.put(`gl_bamboo${(i + (side > 0 ? 1 : 0)) % 2}`, s, d, { y: f.groundY(s, d) - 0.1, rot: f.rnd() * 6, scale: 1 + f.rnd() * 0.25, tilt: side * 0.2 });
      }
    },
    ninehorse(f) {
      f.build((b) => glNineHorse(b, kit.rng(340)), f.at, -212, { face: 'road', y: -2 });
    },
    osmanthus(f) {
      for (let i = 0; i < 24; i++) {
        const s = f.at + i * 5.5 + f.rnd() * 2, side = i % 2 ? 1 : -1, d = side * (f.half + 2.8 + f.rnd() * 1.4);
        f.put('gl_osmanthus', s, d, { y: f.groundY(s, d) - 0.1, rot: f.rnd() * 6, scale: 0.85 + f.rnd() * 0.3 });
      }
    },
    fishvillage(f) {
      for (const [ds, d, v] of [[0, 16, 0], [12, 27, 1], [26, 15.5, 1], [44, 25, 0], [58, 16, 0], [72, 28, 1]]) f.put(`gl_house${v}`, f.at + ds, d, { face: 'road', y: f.groundY(f.at + ds, d) - 0.1 });
      // stone jetty steps down to the boats
      f.build((b) => {
        for (let i = 0; i < 9; i++) b.box(-6, -i * 0.42 - 3, i * 0.6, 6, -i * 0.42, i * 0.6 + 0.6, 'stone#a09886');
        const r = kit.rng(341);
        person(b, r, -2, -0.42, 0.9, { pose: 'crouch', top: '#7a3a3a', hat: 'cone' });
        person(b, r, 2.5, 0, -0.6, { pose: 'stand', arms: 'hold', top: '#2a4a6a' });
      }, f.at + 30, -(f.half + 4.5), { face: 'road', y: f.roadY(f.at + 30) - 0.15, rot: Math.PI });
      return river(f, [0, 1, 2, 3].map((i) => ({ part: i % 2 ? 'gl_raft' : 'gl_raftb', s: f.at + 12 + i * 12, d: -(17 + (i % 2) * 3), y: -0.15, rot: Math.PI / 2 + 0.1 * i, step: bob(0.03, 1.2, i) })));
    },
    yellowcloth(f) {
      const d = -(f.half + 4);
      f.build((b) => {
        b.box(-8, -4, -2.2, 8, 0.1, 2.2, 'stone#a8a090');
        rail(b, -8, 8, 2, { mat: 'stone#c2bcac', gap: 1.3 });
        const r = kit.rng(342);
        for (let i = 0; i < 6; i++) person(b, r, -5.6 + i * 2.2 + r() * 0.6, 0.1, 1.2, { arms: i % 2 ? 'hold' : 'down', hat: i % 3 === 1 ? 'brim' : null }, (r() - 0.5) * 0.8);
        b.sign(names.view, 7.2, 1.9, -1.6, { width: 1.7 }); b.beam(V(7.2, 0, -1.65), V(7.2, 1.8, -1.65), 0.09, 'wood#6a4a30');
      }, f.at, d, { face: 'road', y: f.roadY(f.at) - 0.1, rot: Math.PI });
    },
    buffalo(f) {
      for (let i = 0; i < 5; i++) {
        const side = i % 2 ? 1 : -1, s = f.at + i * 14 + f.rnd() * 6, d = side * (10 + f.rnd() * 14);
        f.put('gl_buffalo', s, d, { y: f.groundY(s, d) - 0.05, rot: f.rnd() * 6, scale: 0.95 + f.rnd() * 0.15 });
      }
      f.build((b) => person(b, kit.rng(343), 0, 0, 0, { hat: 'cone', top: '#4a5a6a', arms: 'hold' }, 1.2), f.at + 8, -11.5, { y: f.groundY(f.at + 8, -11.5) });
    },
    harvest(f) {
      for (let i = 0; i < 26; i++) {
        const side = i % 2 ? 1 : -1, s = f.at + f.rnd() * 90, d = side * (9 + f.rnd() * 34);
        f.put('gl_straw', s, d, { y: f.groundY(s, d) - 0.05, rot: f.rnd() * 6, scale: 0.8 + f.rnd() * 0.4 });
      }
      for (const [ds, d] of [[8, -10], [22, 11], [50, -12.5], [66, 10]]) {
        f.build((b) => {
          const r = kit.rng(350 + ds);
          for (let i = 0; i < 4; i++) {
            person(b, r, -2.4 + i * 1.6, 0, (r() - 0.5), { pose: 'bend', hat: 'cone', top: pick(r, ['#7a3a3a', '#3a5a6a', '#5a5a3a', '#c4c0b4']), arms: 'out' }, r() - 0.5);
            for (let k = 0; k < 12; k++) b.blade(V(-2.4 + i * 1.6 + (r() - 0.5) * 0.5, 0.45, 0.7), V(-2.35 + i * 1.6 + (r() - 0.5) * 0.5, 0.45, 0.72), V(-2.4 + i * 1.6 + (r() - 0.5) * 0.9, 1.05, 0.8 + (r() - 0.5) * 0.5), 'leaf#e8c044');
          }
        }, f.at + ds, d, { face: 'road', y: f.groundY(f.at + ds, d) });
      }
    },
    ducks(f) {
      // a duck keeper walks his flock along the dike with a long bamboo pole
      const list = Array.from({ length: 36 }, () => ({ part: 'gl_duck', s: f.at + f.rnd() * 22, d: f.half + 3.6 + f.rnd() * 3.2, y: f.roadY(f.at) - 0.55, rot: Math.PI + (f.rnd() - 0.5), scale: 0.9 + f.rnd() * 0.2 }));
      list.forEach((o, i) => { const ph = i * 1.7; o.step = (t, m, home) => { m.position.z = home.z - ((t * 0.35) % 30); m.position.y = home.y + Math.abs(Math.sin(t * 5 + ph)) * 0.04; m.rotation.z = Math.sin(t * 5 + ph) * 0.12; }; });
      f.build((b) => { person(b, kit.rng(344), 0, 0, 0, { hat: 'cone', arms: 'hold', top: '#2f4a3a' }); b.beam(V(0.12, 1.05, 0.3), V(0.6, 3.1, 1.4), 0.03, 'wood#a8884a'); b.quad(V(0.6, 3.1, 1.4), V(0.6, 2.75, 1.4), V(1.1, 2.8, 1.7), V(1.1, 3.05, 1.7), 'fabric#c8301a', { double: true }); }, f.at - 4, f.half + 5, { y: f.roadY(f.at) - 0.55, face: 'along' });
      return river(f, list);
    },
    lotuspond(f) {
      // a pond with an uneven bank, not a tank
      const water = f.own(new THREE.CircleGeometry(0.62, 26).rotateX(-Math.PI / 2));
      const wp = water.attributes.position;
      for (let i = 1; i < wp.count; i++) { const k = 0.8 + 0.32 * hash((i % 26) * 7.7); wp.setXYZ(i, wp.getX(i) * k, 0, wp.getZ(i) * k); }
      const pond = f.add(new THREE.Mesh(water, kit.water('#465a3c', { ripple: 0.5 })), f.at + 30, -(f.half + 17), { y: f.roadY(f.at) - 0.85 });
      pond.scale.set(20, 1, 64);
      for (let i = 0; i < 26; i++) f.put('gl_lotus', f.at + f.rnd() * 60, -(f.half + 9 + f.rnd() * 16), { y: f.roadY(f.at) - 0.83, rot: f.rnd() * 6 });
      f.put('gl_pavilion', f.at + 30, -(f.half + 29), { y: f.roadY(f.at) - 0.4, face: 'road' });
    },
    ricedrying(f) {
      // harvested grain spread on the roadside in long golden mats and raked by hand
      f.build((b) => {
        const r = kit.rng(345);
        for (let i = 0; i < 6; i++) {
          b.box(-13 + i * 4.4, -0.6, -1.3, -9.2 + i * 4.4, 0.02, 1.3, 'thatch#e8b83a');
          for (let k = 0; k < 60; k++) { const x = -12.8 + i * 4.4 + r() * 3.4, z = -1.1 + r() * 2.2; b.blade(V(x, 0.03, z), V(x + 0.2, 0.03, z + 0.03), V(x + 0.1, 0.06, z + 0.09), 'leaf#f4d45a'); }
        }
        for (const [x, c] of [[-6, '#8a3a32'], [7, '#3a5a7a']]) { person(b, r, x, 0.02, 0, { hat: 'cone', arms: 'hold', top: c, pose: 'walk' }, 1.3); b.beam(V(x + 0.3, 0.95, 0.1), V(x + 1.6, 0.06, 0.1), 0.04, 'wood#8a6a40'); b.box(x + 1.5, 0.02, -0.25, x + 1.7, 0.16, 0.45, 'wood#8a6a40'); }
      }, f.at, f.half + 3.4, { face: 'road', y: f.roadY(f.at) - 0.22 });
    },
    pomeloorchard(f) {
      for (let i = 0; i < 40; i++) {
        const s = f.at + (i % 10) * 8 + f.rnd(), side = i % 20 < 10 ? 1 : -1, d = side * (f.half + 3.5 + Math.floor((i % 40) / 20) * 7);
        f.put('gl_pomelotree', s, d, { y: f.groundY(s, d) - 0.1, rot: f.rnd() * 6, scale: 0.9 + f.rnd() * 0.25 });
      }
    },
    pomelostall(f) {
      f.build((b) => {
        const r = kit.rng(346);
        stallFrame(b, r, { cloth: '#c8961a', goods: ['#e8cc3a', '#d8bc1e', '#c8c83a'], board: names.pomelo });
        for (let i = 0; i < 22; i++) ball(b, -1.9 + (i % 5) * 0.24, 0.14 + Math.floor(i / 10) * 0.22, 0.7 + Math.floor((i % 10) / 5) * 0.24, 0.13, 'paint#e4cc32', { seg: 8, steps: 5 });
        person(b, r, 0.3, 0, -1.1, { top: '#8a3a32', hat: 'cone', arms: 'hold' });
      }, f.at, f.half + 2.7, { face: 'road', y: f.roadY(f.at) - 0.18 });
    },
    yulongbridge(f) {
      f.build((b) => { glStoneBridge(b); b.sign(names.bridge, 0, 5.0, 2.14, { width: 2, back: false }); }, f.at, f.half + 34, { face: 'road', y: 0.1 });
      return river(f, [{ part: 'gl_raftb', s: f.at - 20, d: 24, y: -0.14, rot: Math.PI / 2, step: cruise(18, 0.7) }, { part: 'gl_raft', s: f.at + 26, d: 30, y: -0.14, rot: Math.PI / 2, step: cruise(14, 0.8, 0.5) }]);
    },
    banyan(f) {
      // the ancient great banyan of Yangshuo, its roots dropping to the ground
      f.build((b) => {
        const r = kit.rng(347);
        for (let i = 0; i < 9; i++) { const a = i * 0.7, k = i ? 1.1 : 0; tube(b, [V(Math.cos(a) * k * 1.6, -0.4, Math.sin(a) * k * 1.6), V(Math.cos(a) * k, 2.4, Math.sin(a) * k), V(Math.cos(a) * k * 0.7, 5, Math.sin(a) * k * 0.7)], i ? 0.45 : 0.9, i ? 0.25 : 0.7, 'bark#8a7a68', 8); }
        const limbs = [];
        for (let i = 0; i < 11; i++) { const a = (i / 11) * TAU + r() * 0.4, k = 6 + r() * 5, end = V(Math.cos(a) * k, 7 + r() * 3.5, Math.sin(a) * k); tube(b, [V(0, 4.4, 0), V(Math.cos(a) * k * 0.45, 6.6 + r(), Math.sin(a) * k * 0.45), end], 0.42, 0.14, 'bark#857562', 7); limbs.push(end); }
        for (const e of limbs.concat([V(0, 11.5, 0), V(3, 10.5, -2), V(-3, 10, 3)])) {
          leaves(b, r, e.x, e.y + 1, e.z, 4.2, 2.3, 4.2, 300, 0.62, ['leaf#628a30', 'leaf#466c22', 'leaf#2c4a18']);
          for (let k = 0; k < 7; k++) { const p = e.clone().add(V((r() - 0.5) * 5, 0, (r() - 0.5) * 5)); b.beam(p, V(p.x + (r() - 0.5), r() < 0.35 ? -0.3 : p.y - 2 - r() * 3, p.z), 0.035, 'bark#9a8a74'); }
        }
        for (let i = 0; i < 16; i++) { const a = r() * TAU; b.quad(V(Math.cos(a) * 1.9, 2.4, Math.sin(a) * 1.9), V(Math.cos(a + 0.16) * 1.9, 2.4, Math.sin(a + 0.16) * 1.9), V(Math.cos(a + 0.16) * 1.95, 1.5, Math.sin(a + 0.16) * 1.95), V(Math.cos(a) * 1.95, 1.5, Math.sin(a) * 1.95), 'fabric#c8241a', { double: true }); }
        b.lathe(0, -0.6, 0, [[4.6, 0], [4.6, 0.9], [4.2, 0.95]], 'stone#a8a090', { seg: 18 });
        for (let i = 0; i < 5; i++) person(b, r, 3.6 + r() * 2, 0.0, -4 + i * 2, { pose: i % 2 ? 'sit' : 'stand' }, -1.6);
      }, f.at, -(f.half + 14), { y: f.roadY(f.at) - 0.2 });
    },
    waterwheel(f) {
      const s = f.at, d = f.half + 11;
      const made = [];
      for (const [ds, dd] of [[0, 0], [14, 2.5]]) {
        const water = f.own(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2));
        if (!ds) { const w = f.add(new THREE.Mesh(water, kit.water('#47603e', { ripple: 1.3 })), s + 7, d + 4, { y: 0.04 }); w.scale.set(12, 1, 30); }
        made.push(f.build(glWaterWheel, s + ds, d + dd, { y: 0.3, rot: -Math.PI / 2 + f.heading(s) }));
      }
      f.put('gl_house1', s + 30, d + 6, { face: 'road', y: f.groundY(s + 30, d + 6) - 0.1 });
    },
    archway(f) {
      f.build((b) => {
        for (const s of [-1, 1]) {
          b.cyl(s * 4.4, -1, 0, 0.32, 0.28, 6.6, 'wood#8a2416', { seg: 11 });
          b.box(s * 4.4 - 0.55, -1, -0.55, s * 4.4 + 0.55, 0.6, 0.55, 'stone#a8a090');
          eastRoof(b, s * 4.4, 6.2, 0, 1.8, 1.1, 0.8, { tile: 'darktile#6a7a6a', over: 0.5, lift: 0.4, ends: false, rafters: null });
        }
        b.box(-4.4, 4.7, -0.2, 4.4, 5.0, 0.2, 'wood#2f5a6a').box(-4.4, 6.0, -0.2, 4.4, 6.35, 0.2, 'wood#8a2416');
        brackets(b, -3.6, 3.6, 6.35, 0, { step: 0.9 });
        eastRoof(b, 0, 6.9, 0, 7, 1.6, 1.25, { tile: 'darktile#6a7a6a', over: 0.75, lift: 0.7, sag: 0.28, rafters: null });
        b.sign(names.arch, 0, 5.5, 0.22, { width: 4.4, back: false }).at(0, 0, 0, Math.PI, () => b.sign(names.arch, 0, 5.5, 0.22, { width: 4.4, back: false }));
        for (const x of [-3.2, -2, 2, 3.2]) ball(b, x, 4.3, 0, 0.32, { l: 'fabric', c: '#d8231a', glow: 1.5 }, { seg: 11, steps: 7, sy: 0.84 });
      }, f.at, 0, { face: 'driver', y: f.roadY(f.at) - 0.1 });
    },
    streetlife(f, o) {
      const stalls = [
        { cloth: '#b82a1a', goods: ['#e8dcc0', '#8a3a1a', '#4a7a2a'], board: names.noodle },
        { cloth: '#2a3a5a', goods: ['#e8e0cc', '#c8341a', '#d8a02a'], board: names.fan },
      ];
      const st = stalls[o.kind || 0];
      f.build((b) => {
        const r = kit.rng(348 + (o.kind || 0));
        stallFrame(b, r, st);
        person(b, r, -0.4, 0, -1.1, { top: '#8a2a24', arms: 'hold' });
        person(b, r, 0.9, 0, 1.4, { pose: 'stand' }, Math.PI);
        for (const x of [2.1, 2.9]) { b.cyl(x, 0, 0.3, 0.17, 0.17, 0.42, 'wood#8a6038', { seg: 8 }); person(b, r, x, -0.05, 0.3, { pose: 'sit', arms: 'hold' }, -0.3); }
        b.cyl(2.5, 0, 0.95, 0.05, 0.05, 0.7, 'wood#6a4a30', { seg: 6 }).cyl(2.5, 0.7, 0.95, 0.4, 0.4, 0.05, 'wood#9a7448', { seg: 12 });
        if (o.kind === 1) for (let i = 0; i < 6; i++) { const x = -1 + i * 0.4; for (let k = 0; k < 9; k++) { const a = (k / 9) * Math.PI, c = ((k + 1) / 9) * Math.PI; b.blade(V(x, 1.25, 0.66), V(x + Math.cos(a) * 0.22, 1.25 + Math.sin(a) * 0.22, 0.66), V(x + Math.cos(c) * 0.22, 1.25 + Math.sin(c) * 0.22, 0.66), k % 2 ? 'fabric#e8e0cc' : ['fabric#c8341a', 'fabric#2a5a8a'][i % 2]); } }
      }, f.at, f.half + 2.3, { face: 'road', y: f.roadY(f.at) + 0.08 });
    },
    erhu(f) {
      f.build((b) => {
        const r = kit.rng(349);
        b.cyl(0, 0, 0, 0.22, 0.22, 0.45, 'wood#7a5030', { seg: 9 });
        person(b, r, 0, -0.02, 0, { pose: 'sit', arms: 'hold', top: '#23384a', hair: '#c8c4bc', skin: '#b88054' });
        b.cyl(0.12, 0.55, 0.3, 0.09, 0.09, 0.18, 'wood#4a2010', { seg: 8 }).beam(V(0.12, 0.7, 0.3), V(0.06, 1.55, 0.2), 0.035, 'wood#4a2010').beam(V(-0.3, 0.75, 0.42), V(0.4, 0.85, 0.36), 0.012, 'wood#c8a060');
        for (let i = 0; i < 4; i++) person(b, r, -1.8 + i * 1.2 + (i > 1 ? 0.6 : 0), 0, 2 + r() * 0.5, {}, Math.PI + (r() - 0.5) * 0.7);
      }, f.at, f.half + 2.2, { face: 'road', y: f.roadY(f.at) + 0.08 });
    },
    cyclists(f) {
      const list = Array.from({ length: 6 }, (_, i) => ({ part: 'gl_bike', s: f.at + i * 3.4, d: f.half + 2.1 + (i % 2) * 0.6, y: f.roadY(f.at) - 0.3, rot: 0, step: (t, m, home) => { m.position.z = home.z - ((t * 3.2) % 60); } }));
      return river(f, list);
    },
    moonhill(f) {
      f.put('gl_moonarch', f.at, 178, { y: f.roadY(f.at) - 6, rot: -Math.PI / 2 - 0.38 });
      for (let i = 0; i < 30; i++) {
        const s = f.at - 110 + f.rnd() * 220, d = 30 + f.rnd() * 85;
        f.put('gl_camphorfar', s, d, { y: f.groundY(s, d) - 0.3, rot: f.rnd() * 6, scale: 0.8 + f.rnd() * 0.6 });
      }
    },
  };

  P.add('moonarch', (b) => glMoonHill(b, kit.rng(360)), { castShadow: false });
  P.add('pavilion', (b) => gwPavilion(b, { tile: 'darktile#5a7a62', col: 'wood#a8281a' }));
  P.add('lotus', (b) => lotus(b, kit.rng(361), {}));
  P.add('bike', (b) => {
    const r = kit.rng(362);
    wheelAt(b, 0, -0.55, 0.34, { w: 0.045 }); wheelAt(b, 0, 0.55, 0.34, { w: 0.045 });
    for (const [a, c] of [[V(0, 0.34, -0.55), V(0, 0.92, -0.4)], [V(0, 0.34, 0.55), V(0, 0.85, 0.2)], [V(0, 0.36, 0.05), V(0, 0.85, 0.2)], [V(0, 0.36, 0.05), V(0, 0.92, -0.4)], [V(0, 0.85, 0.2), V(0, 0.88, -0.4)], [V(-0.25, 1.0, -0.4), V(0.25, 1.0, -0.4)]]) b.beam(a, c, 0.035, 'paint#c8641a');
    person(b, r, 0, 0.12, 0.2, { pose: 'sit', arms: 'out', hat: 'cap', top: '#e8e4da' }, Math.PI);
    b.box(-0.2, 0.78, 0.45, 0.2, 1.02, 0.72, 'thatch#a8844a');
  });

  return {
    parts: P.parts, populate, events,
    backdrop(b) {
      const layer = (r0, r1, cell, radius, h, seed, look, order) => {
        const field = karstField(cell, radius, h, seed);
        b.range({ r0, r1, na: 1500, nr: 26, height: (x, z, th, t) => ringWindow(t) * (field(x, z) * b.sunGap(th, 0.12) + 7 + 5 * b.fbm(x / 120, z / 120)) }, look, order);
      };
      layer(930, 1350, 150, 74, 200, 5, { rock: '#8d8a74', rock2: '#a8a48c', veg: '#31481f', vegLine: 500, vegAmt: 1, haze: 0.36, bump: 0.9, mist: 0.75 }, -22);
      layer(1500, 2200, 210, 108, 290, 9, { rock: '#79807e', veg: '#3a5040', vegLine: 500, vegAmt: 1, haze: 0.6, bump: 0.7, mist: 0.8 }, -26);
      layer(2400, 3200, 300, 150, 400, 17, { rock: '#6c7884', veg: '#4a5e62', vegLine: 600, vegAmt: 1, haze: 0.76, bump: 0.5, mist: 0.7 }, -32);
    },
  };
}

const GUILIN = {
  id: 'cn-guilin',
  country: 'Trung Quốc', name: 'Quế Lâm · Dương Sóc', flag: '🇨🇳', continent: 'asia', leftHand: false,
  blurb: 'Núi đá vôi soi bóng sông Li, ngư ông chim cốc, đồng lúa vàng và phố Tây',
  kind: ['river', 'mountain', 'countryside', 'town'],
  season: 'autumn',
  road: { lanes: 2, laneWidth: 2.9, shoulder: 0.35, surface: 'asphalt', bend: 0.6, height: glRoad, markings: { centre: 'dashed-yellow', edge: 'white' } },
  water: { level: 0, color: '#3c5e4a', mix: 0.65, waves: 0.12 },
  times: { dawn: 3, sunset: 4, day: 3, night: 1 },
  weather: { clear: 5, overcast: 3, rain: 1.2, storm: 0, snow: 0, fog: 2 },
  air: { tint: '#cbd6dc', mix: 0.14, near: 200, far: 1700 },
  life: [],
  traffic: {
    density: 0.45,
    mix: { sedan: 2, suv: 2, van: 1.5, minivan: 1, bus: 0.4, scooter: 5, bicycle: 4, moto: 1 },
    local: [{ id: 'ebike', part: 'gl_ebike', kmh: 25, share: 0.8, reason: 'Xe đạp điện che dù là phương tiện phổ biến nhất ở Dương Sóc' }],
  },
  people: {
    density: 0.5,
    dress: ['nón rộng vành đan tre (đấu lạp)', 'áo tơi lá', 'áo mỏng mùa thu', 'du khách đeo ba lô'],
    activities: ['gặt lúa', 'phơi thóc', 'đánh cá bằng chim cốc', 'đi bè tre', 'đạp xe', 'bán bưởi', 'kéo đàn nhị'],
  },
  signs: { style: 'vienna', name: '阳朔', alt: 'Dương Sóc · Quế Lâm' },
  authentic: {
    rafts: 'Bè tre chở khách trên sông Li và sông Ngọc Long',
    cormorant: 'Nghề đánh cá bằng chim cốc của ngư ông sông Li, áo tơi nón lá, đèn bão',
    bamboogrove: 'Trúc đuôi phượng mọc thành bụi dọc hai bờ sông Li',
    ninehorse: 'Vách Cửu Mã Họa Sơn, thắng cảnh nổi tiếng trên sông Li',
    osmanthus: 'Hoa quế nở rộ mùa thu, loài cây làm nên tên Quế Lâm',
    fishvillage: 'Làng cổ Hưng Bình nhà tường đầu ngựa bên bến sông',
    yellowcloth: 'Bãi Hoàng Bố: cảnh in trên tờ 20 tệ',
    buffalo: 'Trâu nước cày ruộng ở Quảng Tây',
    harvest: 'Mùa gặt lúa tháng mười, rơm đụn giữa đồng',
    ducks: 'Người chăn vịt lùa đàn trên bờ ruộng',
    lotuspond: 'Ao sen và đình ngắm cảnh ở làng quê Quảng Tây',
    ricedrying: 'Phơi thóc vàng ngay mép đường làng sau vụ gặt',
    pomeloorchard: 'Vườn bưởi Sa Điền của Dương Sóc chín vào mùa thu',
    pomelostall: 'Bưởi Sa Điền bán ven đường',
    yulongbridge: 'Cầu vòm đá cổ Ngộ Long (thời Minh) trên sông Ngọc Long',
    banyan: 'Đại Dong Thụ, cây đa nghìn năm nổi tiếng của Dương Sóc',
    waterwheel: 'Guồng nước tre đưa nước lên ruộng ở Quảng Tây',
    archway: 'Cổng gỗ đầu Phố Tây Dương Sóc',
    streetlife: 'Bún Quế Lâm và quạt thư pháp, nghề và món của địa phương',
    erhu: 'Nhạc công già kéo đàn nhị trên phố cổ',
    cyclists: 'Đạp xe giữa núi đá là thú du ngoạn nổi tiếng ở Dương Sóc',
    moonhill: 'Núi Mặt Trăng (Nguyệt Lượng Sơn) với vòm đá tròn xuyên núi',
    birds: 'Cò trắng kiếm ăn trên ruộng và bãi sông',
  },
  route: {
    length: 6000, limit: 40,
    zones: [{ from: 0, limit: 45 }, { from: 2700, limit: 40 }, { from: 3800, limit: 25 }, { from: 4900, limit: 45 }],
    blend: 120,
    segments: [
      {
        at: 0, id: 'liriver', name: 'Đôi bờ sông Li', terrain: sides(glLi, glPaddy), ground: GL_PADDY,
        plants: [
          { kind: 'gl_bamboo0', per100: 4, d: [6, 9], side: 'left', scale: [0.75, 1.05] },
          { kind: 'gl_bamboo1', per100: 3, d: [130, 160], side: 'left', scale: [0.9, 1.3] },
          { kind: 'gl_camphorfar', per100: 30, d: [134, 250], side: 'left', scale: [0.8, 1.5], bias: 1 },
          { kind: 'gl_reed', per100: 40, d: [8, 13], side: 'left', scale: [0.7, 1.2], wet: true },
          { kind: 'gl_rice', per100: 380, d: [8.5, 30], side: 'right', scale: [0.8, 1.2], bias: 1 },
          { kind: 'gl_rice', per100: 140, d: [30, 80], side: 'right', scale: [1.3, 1.9], bias: 1 },
          { kind: 'gl_banana', per100: 2, d: [6.5, 9], side: 'right', scale: [0.8, 1.1] },
          { kind: 'gl_bamboo0', per100: 2, d: [50, 110], side: 'right', scale: [0.8, 1.2] },
          { kind: 'gl_camphor', per100: 2, d: [40, 90], side: 'right', scale: [0.8, 1.2] },
          { kind: 'gl_grass', per100: 130, d: [3.6, 9], scale: [0.6, 1.2] },
        ],
      },
      {
        at: 1450, id: 'paddy', name: 'Cánh đồng lúa chín', terrain: sides(glPaddy), ground: GL_PADDY,
        plants: [
          { kind: 'gl_rice', per100: 420, d: [8.5, 32], scale: [0.85, 1.25], bias: 1 },
          { kind: 'gl_rice', per100: 200, d: [32, 90], scale: [1.4, 2], bias: 1 },
          { kind: 'gl_bamboo0', per100: 1.6, d: [30, 80], scale: [0.8, 1.2] },
          { kind: 'gl_camphor', per100: 1.6, d: [50, 120], scale: [0.8, 1.3] },
          { kind: 'gl_banana', per100: 2, d: [6.5, 10], scale: [0.8, 1.1] },
          { kind: 'gl_camphorfar', per100: 14, d: [95, 260], scale: [0.8, 1.4], bias: 1 },
          { kind: 'gl_grass', per100: 130, d: [3.6, 8.6], scale: [0.6, 1.2] },
        ],
      },
      {
        at: 2700, id: 'yulong', name: 'Sông Ngọc Long', terrain: sides(glPaddy, glYulong), ground: GL_PADDY,
        plants: [
          { kind: 'gl_bamboo0', per100: 7, d: [6, 9], side: 'right', scale: [0.7, 1] },
          { kind: 'gl_bamboo1', per100: 9, d: [48, 66], side: 'right', scale: [0.8, 1.3] },
          { kind: 'gl_camphorfar', per100: 26, d: [56, 200], side: 'right', scale: [0.8, 1.5], bias: 1 },
          { kind: 'gl_reed', per100: 46, d: [8, 14], side: 'right', scale: [0.7, 1.2], wet: true },
          { kind: 'gl_rice', per100: 360, d: [8.5, 34], side: 'left', scale: [0.85, 1.25], bias: 1 },
          { kind: 'gl_rice', per100: 120, d: [34, 80], side: 'left', scale: [1.4, 2], bias: 1 },
          { kind: 'gl_camphor', per100: 3, d: [36, 100], side: 'left', scale: [0.8, 1.2] },
          { kind: 'gl_banana', per100: 3, d: [6.5, 10], side: 'left', scale: [0.8, 1.1] },
          { kind: 'gl_grass', per100: 130, d: [3.6, 8.6], scale: [0.6, 1.2] },
        ],
      },
      {
        at: GL_TOWN[0], id: 'town', name: 'Phố Tây Dương Sóc', terrain: sides(flat({ drop: 0.12, rough: 0.04 })), ground: GL_STONE_TOWN, pavement: 2.4, kerb: '#b4ac9c',
        plants: [
          { kind: 'gl_osmanthus', every: 34, d: [4.6, 4.8], onPavement: true, scale: [0.6, 0.75], clear: 1 },
          { kind: 'gl_camphor', per100: 6, d: [20, 60], scale: [0.8, 1.2] },
          { kind: 'gl_camphorfar', per100: 10, d: [60, 130], scale: [0.8, 1.4] },
        ],
      },
      {
        at: GL_TOWN[1], id: 'moonhill', name: 'Đường tới Núi Mặt Trăng', terrain: sides(hills({ amp: 7, from: 22, reach: 90, scale: 90, drop: 0.5 })), ground: GL_GROUND,
        plants: [
          { kind: 'gl_pomelotree', per100: 7, d: [6.5, 30], scale: [0.8, 1.2] },
          { kind: 'gl_bamboo0', per100: 3, d: [8, 45], scale: [0.8, 1.2] },
          { kind: 'gl_osmanthus', per100: 4, d: [6, 40], scale: [0.8, 1.2] },
          { kind: 'gl_camphor', per100: 5, d: [18, 70], scale: [0.8, 1.2] },
          { kind: 'gl_camphorfar', per100: 26, d: [45, 160], scale: [0.8, 1.5], bias: 1 },
          { kind: 'gl_grass', per100: 180, d: [3.6, 16], scale: [0.6, 1.3] },
        ],
      },
    ],
    events: [
      { at: 120, span: 90, kind: 'rafts', name: 'Bè tre trên sông Li' },
      { at: 300, span: 100, kind: 'cormorant', name: 'Ngư ông và chim cốc', clear: [-22, -6] },
      { at: 480, span: 130, kind: 'bamboogrove', name: 'Đường trúc đuôi phượng', clear: [[3, 9], [-9, -3]] },
      { at: 720, kind: 'ninehorse', name: 'Vách Cửu Mã Họa Sơn', lead: 1200, trail: 500 },
      { at: 850, span: 120, kind: 'osmanthus', name: 'Đường hoa quế vàng', clear: [[4, 9], [-9, -4]] },
      { at: 1060, span: 74, kind: 'fishvillage', name: 'Làng cổ Hưng Bình', clear: [[11, 33], [-8, -4]] },
      { at: 1290, span: 14, kind: 'yellowcloth', name: 'Bãi Hoàng Bố', clear: [-12, -3] },
      { at: 1500, span: 70, kind: 'buffalo', name: 'Đàn trâu giữa đồng' },
      { at: 1680, span: 90, kind: 'harvest', name: 'Mùa gặt' },
      { at: 1900, span: 30, kind: 'ducks', name: 'Lùa vịt ra đồng', clear: [3, 10] },
      { at: 2050, span: 60, kind: 'lotuspond', name: 'Ao sen', clear: [-36, -7] },
      { at: 2250, span: 20, kind: 'ricedrying', name: 'Phơi thóc bên đường', clear: [3, 8] },
      { at: 2400, kind: 'birds', name: 'Đàn cò trên đồng', params: { d: 28, count: 18, height: 8, size: 1.1 } },
      { at: 2580, span: 74, kind: 'pomeloorchard', name: 'Vườn bưởi', clear: [[4, 16], [-16, -4]] },
      { at: 2830, span: 90, kind: 'rafts', name: 'Bè tre sông Ngọc Long', params: { d: 20 } },
      { at: 3060, span: 30, kind: 'yulongbridge', name: 'Cầu Ngộ Long', clear: [8, 50], lead: 900 },
      { at: 3300, span: 16, kind: 'banyan', name: 'Cây đa nghìn tuổi', clear: [-32, -4] },
      { at: 3520, span: 34, kind: 'waterwheel', name: 'Guồng nước tre', clear: [6, 24] },
      { at: 3760, kind: 'archway', name: 'Cổng Phố Tây' },
      { at: 3930, span: 8, kind: 'streetlife', name: 'Quán bún Quế Lâm', params: { kind: 0 }, clear: [3, 8] },
      { at: 4120, span: 8, kind: 'erhu', name: 'Tiếng đàn nhị', clear: [3, 8] },
      { at: 4320, span: 8, kind: 'streetlife', name: 'Hàng quạt thư pháp', params: { kind: 1 }, clear: [3, 8] },
      { at: 4530, span: 8, kind: 'streetlife', name: 'Quán đêm Phố Tây', params: { kind: 0 }, clear: [3, 8] },
      { at: 4700, span: 8, kind: 'pomelostall', name: 'Bưởi Sa Điền', clear: [3, 8] },
      { at: 4960, span: 30, kind: 'cyclists', name: 'Đoàn xe đạp', clear: [3, 7] },
      { at: 5150, span: 8, kind: 'pomelostall', name: 'Sạp bưởi ven đường', clear: [3, 8] },
      { at: 5330, span: 16, kind: 'yellowcloth', name: 'Đài ngắm Núi Mặt Trăng', clear: [-12, -3] },
      { at: 5520, kind: 'moonhill', name: 'Núi Mặt Trăng', lead: 1300, trail: 300, clear: [30, 140] },
      { at: 5700, span: 70, kind: 'harvest', name: 'Đụn rơm chiều' },
      { at: 5880, span: 20, kind: 'ricedrying', name: 'Sân thóc cuối làng', clear: [3, 8] },
    ],
  },
  init: guilinInit,
};
