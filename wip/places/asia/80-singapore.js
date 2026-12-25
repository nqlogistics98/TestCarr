
/* ################################ SINGAPORE: hoàng hôn và đêm bên vịnh ################################ */
const SG_ROAD = 2.5;
const sgLeft = (s, a, ry, level) => {
  // the river along Boat Quay, the open bay, then the lake in the gardens
  const river = smooth(1300, 1340, s) * (1 - smooth(2460, 2500, s));
  const riverY = a < 12 ? ry - 0.1 : a < 13 ? lerp(ry - 0.1, level - 2.5, a - 12) : a < 50 ? level - 2.5 : a < 51 ? lerp(level - 2.5, ry - 0.8, a - 50) : ry - 0.8;
  const bay = smooth(3300, 3340, s) * (1 - smooth(4520, 4560, s));
  const bayY = a < 12 ? ry - 0.1 : a < 13 ? lerp(ry - 0.1, level - 3, a - 12) : a < 560 ? level - 3 : a < 580 ? lerp(level - 3, level + 1.6, (a - 560) / 20) : level + 1.6;
  const pond = smooth(4620, 4680, s) * (1 - smooth(5450, 5500, s));
  const pondY = a < 30 ? ry - 0.1 : a < 34 ? lerp(ry - 0.1, level - 1.5, (a - 30) / 4) : a < 66 ? level - 1.5 : a < 70 ? lerp(level - 1.5, ry - 0.6, (a - 66) / 4) : ry - 0.6;
  return lerp(lerp(lerp(ry - 0.1, riverY, river), bayY, bay), pondY, pond);
};
const sgTerrain = sides(sgLeft, flat({ drop: 0.1, rough: 0.02 }));
const SG_GROUND = { pave: ['paving', [0.86, 0.8, 0.74]], verge: ['paving', [0.8, 0.75, 0.7]], land: ['paving', [0.62, 0.6, 0.58]], shore: ['paving', [0.5, 0.48, 0.45]] };
const SG_GREEN = { pave: ['paving', [0.86, 0.82, 0.76]], verge: ['meadow', [0.62, 1.0, 0.42]], land: ['meadow', [0.55, 0.95, 0.4]], shore: ['paving', [0.5, 0.48, 0.45]] };
const SG_PASTEL = ['#9fd6c0', '#f2b4ac', '#f4d888', '#a6c8e6', '#ec9a72', '#c6b4e0', '#f4efe2'];

// window bands of a high-rise: one quad per face, lit rooms come from the window texture
// lit offices come in irregular runs, the rest of the glass stays dark
function sgWindows(b, x0, x1, y0, y1, z0, z1, mat, { floor = 3.4, bay = 3, lit = 0.42, seed = 1 } = {}) {
  const nx = Math.max(1, Math.round((x1 - x0) / bay)), nz = Math.max(1, Math.round((z1 - z0) / bay)), ny = Math.max(1, Math.round((y1 - y0) / floor));
  const rnd = rng(seed * 131 + nx * 7 + ny * 13 + Math.round(x1 * 3 + z1));
  const q = (a, c, n) => {
    const P = (u, y) => V(lerp(a[0], c[0], u), y, lerp(a[1], c[1], u));
    for (let j = 0; j < ny; j += 2) {
      const h0 = y0 + ((y1 - y0) * j) / ny, h1 = y0 + ((y1 - y0) * Math.min(ny, j + 2)) / ny;
      for (let i = 0; i < n;) {
        const run = Math.min(n - i, 2 + ((rnd() * 4) | 0)), u = i / n, v = (i + run) / n;
        b.quad(P(u, h0), P(v, h0), P(v, h1), P(u, h1), rnd() < lit ? mat : { l: 'glass', c: '#8aa0b4' }, { uv: [[i, j], [i + run, j], [i + run, Math.min(ny, j + 2)], [i, Math.min(ny, j + 2)]] });
        i += run;
      }
    }
  };
  q([x0, z1], [x1, z1], nx); q([x1, z1], [x1, z0], nz); q([x1, z0], [x0, z0], nx); q([x0, z0], [x0, z1], nz);
}
// an office tower of the financial district
function sgTower(b, v) {
  const [w, d, h] = [[26, 22, 130], [22, 22, 165], [32, 20, 96]][v];
  const tone = { l: 'window', c: ['#8aa8c4', '#b4c4d4', '#a89c88'][v] };
  b.box(-w / 2 - 2, -2, -d / 2 - 2, w / 2 + 2, 9, d / 2 + 2, 'stone#c8c2b6');
  for (let x = -w / 2; x < w / 2 - 1; x += 3.2) {
    b.quad(V(x + 0.3, 0.6, d / 2 + 2.05), V(x + 2.9, 0.6, d / 2 + 2.05), V(x + 2.9, 4.4, d / 2 + 2.05), V(x + 0.3, 4.4, d / 2 + 2.05), { l: 'glass', c: '#c8a878', glow: 0.26 });
    b.box(x + 1.55, 0.6, d / 2 + 2.04, x + 1.65, 4.4, d / 2 + 2.12, 'metal#5a6068');
    b.quad(V(x + 0.3, 5.3, d / 2 + 2.05), V(x + 2.9, 5.3, d / 2 + 2.05), V(x + 2.9, 8, d / 2 + 2.05), V(x + 0.3, 8, d / 2 + 2.05), { l: 'window', c: '#8a9cb0' }, { uv: [[0, 0], [1, 0], [1, 1], [0, 1]] });
  }
  b.box(-w / 2 - 2.4, 4.6, -d / 2 - 2.4, w / 2 + 2.4, 5.1, d / 2 + 2.6, 'metal#8a929c', { bottom: true });
  sgWindows(b, -w / 2, w / 2, 9, h * 0.82, -d / 2, d / 2, tone);
  sgWindows(b, -w * 0.4, w * 0.4, h * 0.82, h, -d * 0.4, d * 0.4, tone);
  for (const y of [9, h * 0.82, h]) { const k = y < h * 0.82 ? 1 : 0.82; b.box((-w / 2) * k - 0.4, y - 0.4, (-d / 2) * k - 0.4, (w / 2) * k + 0.4, y + 0.6, (d / 2) * k + 0.4, 'metal#c8d0d8'); }
  for (const x of [-w / 2, -w / 6, w / 6, w / 2]) b.box(x - 0.3, 9, d / 2, x + 0.3, h * 0.82, d / 2 + 0.5, 'metal#aab4be');
  if (v === 1) b.pyramid(0, h + 0.6, 0, w * 0.7, d * 0.7, 14, 'metal#8fa0b0');
  b.box(-0.2, h, -0.2, 0.2, h + 12, 0.2, 'metal#b9c2ca');
  ball(b, 0, h + 12.4, 0, 0.6, { l: 'paint', c: '#ff3a2a', glow: 3 }, { seg: 6, steps: 3 });
}
// a Peranakan shophouse: covered five-foot way, carved half doors, louvred shutters, painted stucco
function sgShop(b, rnd, v, sign) {
  const w = 6, d = 9, front = d / 2, back = front - 1.7, gf = 3.5, top = 7.2;
  const wall = `plaster${SG_PASTEL[v]}`, trim = 'plaster#fbf7ee', shutter = ['wood#2a6a5c', 'wood#2e5a8a', 'wood#3c6a3a', 'wood#7a3a2a', 'wood#2a6a5c', 'wood#4a3a78', 'wood#2a5a7a'][v];
  b.box(-w / 2, -0.6, -d / 2, w / 2, 0.14, front + 0.1, 'paving#c87858');
  // the wall behind the five-foot way, with its door and two windows
  b.box(-w / 2, 0.14, -d / 2, w / 2, gf, back, wall);
  b.quad(V(-0.75, 0.14, back + 0.02), V(0.75, 0.14, back + 0.02), V(0.75, 2.7, back + 0.02), V(-0.75, 2.7, back + 0.02), { l: 'door', c: '#7a3a22', glow: 0.1 });
  for (const s of [-1, 1]) {
    // pintu pagar: the pair of low swing doors
    b.box(s * 0.04, 0.45, back + 0.12, s * 0.7, 1.7, back + 0.17, shutter);
    ball(b, s * 0.38, 1.72, back + 0.14, 0.1, 'metal#d8b048', { seg: 7, steps: 3 });
    b.quad(V(s * 1.9 - 0.62, 0.9, back + 0.03), V(s * 1.9 + 0.62, 0.9, back + 0.03), V(s * 1.9 + 0.62, 2.5, back + 0.03), V(s * 1.9 - 0.62, 2.5, back + 0.03), { l: 'lattice', c: '#d8b060', glow: 0.8 });
    b.box(s * 1.9 - 0.72, 0.8, back, s * 1.9 + 0.72, 0.9, back + 0.1, trim);
    // glazed Peranakan tiles below the windows
    for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) {
      const x = s * 1.9 - 0.6 + i * 0.3, y = 0.2 + j * 0.3;
      b.quad(V(x, y, back + 0.03), V(x + 0.28, y, back + 0.03), V(x + 0.28, y + 0.28, back + 0.03), V(x, y + 0.28, back + 0.03), `mosaic${['#2a8a7a', '#e8708a', '#f4f0e0', '#2a5a9a'][(i + j + v) % 4]}`);
      ball(b, x + 0.14, y + 0.14, back + 0.04, 0.06, `paint${(i + j) % 2 ? '#f4c848' : '#c8386a'}`, { seg: 6, steps: 2, sy: 1 });
    }
    // columns of the five-foot way
    const x = s * (w / 2 - 0.16);
    b.box(x - 0.18, 0.14, front - 0.3, x + 0.18, gf, front, wall);
    b.box(x - 0.24, 0.14, front - 0.36, x + 0.24, 0.55, front + 0.04, trim);
    b.box(x - 0.26, 2.95, front - 0.36, x + 0.26, 3.2, front + 0.06, trim);
  }
  b.box(-w / 2, gf - 0.35, front - 0.32, w / 2, gf, front, wall);
  b.box(-w / 2, gf, -d / 2, w / 2, gf + 0.25, front + 0.14, trim, { bottom: true });
  ball(b, 0, 3.05, front - 0.9, 0.2, { l: 'paint', c: '#d8281c', glow: 1.4 }, { seg: 9, steps: 6, sy: 0.85 });
  // the upper floor with three tall shuttered windows under fanlights
  b.box(-w / 2, gf + 0.25, -d / 2, w / 2, top, front - 0.06, wall);
  for (let i = -1; i <= 1; i++) {
    const x = i * 1.8;
    b.quad(V(x - 0.56, 4.15, front - 0.04), V(x + 0.56, 4.15, front - 0.04), V(x + 0.56, 6.0, front - 0.04), V(x - 0.56, 6.0, front - 0.04), { l: 'window', c: '#e8d8b0' }, { uv: [[0, 0], [1, 0], [1, 1], [0, 1]] });
    for (const s of [-1, 1]) {
      const a = x + s * 0.56, c = x + s * (0.56 + 0.26);
      b.box(Math.min(a, c), 4.15, front - 0.04, Math.max(a, c), 6.0, front + 0.06, shutter);
      for (let y = 4.3; y < 5.9; y += 0.2) b.box(Math.min(a, c) + 0.04, y, front + 0.06, Math.max(a, c) - 0.04, y + 0.07, front + 0.09, shutter);
    }
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI, c = ((k + 1) / 8) * Math.PI;
      b.tri(V(x, 6.08, front - 0.03), V(x + Math.cos(a) * 0.62, 6.08 + Math.sin(a) * 0.45, front - 0.03), V(x + Math.cos(c) * 0.62, 6.08 + Math.sin(c) * 0.45, front - 0.03), { l: 'glass', c: k % 2 ? '#ffd890' : '#a8d8c0', glow: 0.4 });
      b.beam(V(x + Math.cos(a) * 0.66, 6.08 + Math.sin(a) * 0.5, front), V(x + Math.cos(c) * 0.66, 6.08 + Math.sin(c) * 0.5, front), 0.09, trim);
    }
    b.box(x - 0.9, 4.0, front - 0.06, x + 0.9, 4.13, front + 0.14, trim);
  }
  for (const x of [-2.86, -0.9, 0.9, 2.86]) {
    b.box(x - 0.11, gf + 0.25, front - 0.06, x + 0.11, 6.65, front + 0.08, trim);
    b.box(x - 0.16, 6.45, front - 0.06, x + 0.16, 6.65, front + 0.14, trim);
  }
  b.box(-w / 2, 6.65, front - 0.1, w / 2, 6.75, front + 0.16, trim);
  for (let i = 0; i < 11; i++) { const x = -2.6 + i * 0.52; ball(b, x, 6.98, front - 0.04, 0.11, `paint${i % 2 ? '#e8688a' : '#4aa878'}`, { seg: 6, steps: 3 }); ball(b, x + 0.26, 6.92, front - 0.04, 0.07, 'paint#f4c848', { seg: 5, steps: 2 }); }
  b.box(-w / 2, top, front - 0.2, w / 2, top + 0.3, front + 0.12, trim);
  b.gable(0, top + 0.2, -0.3, w, d - 0.6, 1.7, v % 2 ? 'tile#b4563a' : 'tile#5a7a68', { over: 0.05, wall });
  if (sign) b.sign(sign, 0, 3.32, front + 0.06, { width: 3.4, back: false });
  if (rnd() < 0.6) person(b, rnd, -1.6 + rnd() * 3.2, 0.14, back + 0.8, { pose: rnd() < 0.5 ? 'stand' : 'walk' }, (rnd() - 0.5) * 3);
}
function sgShopFar(b, v) {
  const w = 6, d = 9, front = d / 2, wall = `plaster${SG_PASTEL[v]}`;
  b.box(-w / 2, -0.6, -d / 2, w / 2, 7.2, front - 1.7, wall);
  b.box(-w / 2, 3.5, front - 1.7, w / 2, 7.2, front, wall, { bottom: true });
  for (const x of [-2.84, 2.84]) b.box(x - 0.18, 0, front - 0.3, x + 0.18, 3.5, front, wall);
  for (let i = -1; i <= 1; i++) b.quad(V(i * 1.8 - 0.8, 4.15, front + 0.03), V(i * 1.8 + 0.8, 4.15, front + 0.03), V(i * 1.8 + 0.8, 6.3, front + 0.03), V(i * 1.8 - 0.8, 6.3, front + 0.03), { l: 'shutters', c: '#3a7a68' });
  b.quad(V(-2.4, 0.3, front - 1.68), V(2.4, 0.3, front - 1.68), V(2.4, 2.8, front - 1.68), V(-2.4, 2.8, front - 1.68), { l: 'lattice', c: '#d8b060', glow: 0.7 });
  b.gable(0, 7.4, -0.3, w, d - 0.6, 1.7, v % 2 ? 'tile#b4563a' : 'tile#5a7a68', { over: 0.05, wall });
}
// the painted entrance tower of a South Indian temple, tier upon tier of figures
function sgGopuram(b, rnd) {
  const tones = ['#2a9a98', '#e86a8a', '#f4c030', '#3a6ac0', '#e8602a', '#58a848', '#8a54a8'];
  b.box(-6, -0.6, -2.6, 6, 6.2, 2.6, 'stone#e8dcc4');
  b.quad(V(-1.8, 0, 2.62), V(1.8, 0, 2.62), V(1.8, 4.4, 2.62), V(-1.8, 4.4, 2.62), { l: 'door', c: '#c8822a', glow: 0.4 });
  for (const x of [-4.8, -3.2, 3.2, 4.8]) { b.cyl(x, 0, 2.75, 0.22, 0.2, 5.4, `plaster${tones[x > 0 ? 3 : 0]}`, { seg: 8 }); b.box(x - 0.36, 5.4, 2.4, x + 0.36, 5.8, 3.0, 'plaster#f4c030'); }
  let y = 6.2, w = 11, d = 4.6;
  for (let t = 0; t < 5; t++) {
    b.box(-w / 2 - 0.35, y, -d / 2 - 0.35, w / 2 + 0.35, y + 0.35, d / 2 + 0.35, `plaster${tones[(t + 2) % 7]}`);
    b.box(-w / 2 + 0.3, y + 0.35, -d / 2 + 0.3, w / 2 - 0.3, y + 1.9, d / 2 - 0.3, `plaster${tones[t % 7]}`);
    for (const z of [1, -1]) for (let x = -w / 2 + 0.55; x <= w / 2 - 0.5; x += 0.72) {
      const c = tones[(rnd() * 7) | 0], zz = z * (d / 2 - 0.14);
      b.box(x - 0.16, y + 0.4, zz - 0.14, x + 0.16, y + 1.05, zz + 0.14, `paint${c}`);
      ball(b, x, y + 1.24, zz, 0.17, 'paint#e8b890', { seg: 6, steps: 3 });
      ball(b, x, y + 1.46, zz, 0.1, 'metal#e8c048', { seg: 5, steps: 3 });
    }
    b.box(-0.55, y + 0.4, -d / 2 + 0.22, 0.55, y + 1.8, d / 2 - 0.22, 'plaster#7a2a20');
    y += 1.9; w *= 0.84; d *= 0.86;
  }
  // barrel roof with its row of golden pots
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI, c = ((k + 1) / 8) * Math.PI, r = d / 2 + 0.2;
    b.quad(V(-w / 2, y + Math.sin(a) * 1.5, Math.cos(a) * r), V(w / 2, y + Math.sin(a) * 1.5, Math.cos(a) * r), V(w / 2, y + Math.sin(c) * 1.5, Math.cos(c) * r), V(-w / 2, y + Math.sin(c) * 1.5, Math.cos(c) * r), `plaster${tones[k % 2 ? 0 : 2]}`, { double: true });
  }
  for (let x = -w / 2 + 0.5; x <= w / 2 - 0.4; x += 0.9) b.lathe(x, y + 1.5, 0, [[0.05, 0], [0.26, 0.22], [0.08, 0.45], [0.16, 0.62], [0.01, 1.05]], { l: 'metal', c: '#f0c848', glow: 0.25 }, { seg: 8 });
  // the striped compound wall
  for (const s of [-1, 1]) for (let i = 0; i < 16; i++) { const x = s * (6 + i * 0.6 + 0.3); b.box(x - 0.3, -0.6, 0.8, x + 0.3, 2.6, 1.3, i % 2 ? 'plaster#b8261c' : 'plaster#f4efe0'); }
  for (const s of [-1, 1]) { b.box(s * 10.8 - 4.8, 2.6, 0.75, s * 10.8 + 4.8, 2.85, 1.35, 'plaster#f4c030'); for (let i = 0; i < 4; i++) ball(b, s * (7.4 + i * 2.2), 3.2, 1.05, 0.36, `paint${tones[i]}`, { seg: 8, steps: 4, sy: 1.15 }); }
}
function sgKopitiam(b, rnd, sign) {
  b.box(-5, -0.4, -3, 5, 0.12, 2.4, 'paving#c8886a');
  b.box(-5, 0.12, -3.2, 5, 3.6, -2.8, 'plaster#f2e6cc');
  b.quad(V(-4.6, 0.4, -2.78), V(4.6, 0.4, -2.78), V(4.6, 2.9, -2.78), V(-4.6, 2.9, -2.78), { l: 'plaster', c: '#e8d0a0', glow: 0.55 });
  for (const x of [-4.9, -1.7, 1.7, 4.9]) b.cyl(x, 0.12, 2.2, 0.1, 0.1, 3.0, 'wood#2a5a4a', { seg: 8 });
  b.box(-5.1, 3.1, -3.2, 5.1, 3.45, 2.5, 'wood#2a5a4a', { bottom: true });
  b.sign(sign, 0, 3.85, 2.4, { width: 6.0, back: true });
  for (let x = -4; x <= 4; x += 2.0) for (const h of [1.3, 2.0]) b.box(x - 0.7, h, -2.78, x + 0.7, h + 0.06, -2.5, 'wood#6a4428');
  for (let i = 0; i < 40; i++) b.cyl(-4.5 + (i % 20) * 0.47, i < 20 ? 1.36 : 2.06, -2.62, 0.09, 0.09, 0.22 + rnd() * 0.16, `paint${pick(rnd, ['#c8342a', '#e8b02a', '#e8e0cc', '#3a7a4a', '#2a5a8a'])}`, { seg: 7 });
  for (const [x, z] of [[-3, -0.2], [0, 0.8], [3, -0.1]]) {
    b.cyl(x, 0.12, z, 0.06, 0.06, 0.7, 'metal#3a3c40', { seg: 6 });
    b.cyl(x, 0.82, z, 0.52, 0.52, 0.05, 'marble#ece8e0', { seg: 16 });
    for (let k = 0; k < 3; k++) { const a = k * 2.1 + rnd(); b.cyl(x + Math.cos(a) * 0.24, 0.87, z + Math.sin(a) * 0.24, 0.05, 0.065, 0.09, 'paint#f4f0e4', { seg: 8 }); }
    for (const s of [-1, 1]) person(b, rnd, x + s * 0.78, 0.1, z, { pose: 'sit', arms: 'hold' }, -s * Math.PI / 2);
  }
  person(b, rnd, -1.6, 0.12, -1.8, { pose: 'stand', arms: 'hold', top: '#f4f0e4' });
  for (const x of [-3.4, 0, 3.4]) ball(b, x, 2.85, 0.6, 0.14, { l: 'paint', c: '#ffe4a8', glow: 2.6 }, { seg: 7, steps: 4 });
}
function sgDurian(b, rnd, sign) {
  b.box(-2.6, 0.75, -0.8, 2.6, 0.9, 0.8, 'wood#9a7448', { bottom: true });
  for (const x of [-2.4, 2.4]) for (const z of [-0.65, 0.65]) b.box(x - 0.07, 0, z - 0.07, x + 0.07, 0.75, z + 0.07, 'wood#6a4a30');
  for (let i = 0; i < 46; i++) {
    const layer = i < 28 ? 0 : i < 40 ? 1 : 2;
    const x = -2.2 + rnd() * 4.4 * (1 - layer * 0.22), z = -0.55 + rnd() * 1.1 * (1 - layer * 0.3), y = 1.05 + layer * 0.24, r = 0.15 + rnd() * 0.05;
    const tone = rnd() < 0.6 ? 'leaf#8a9a34' : 'leaf#a89a38';
    ball(b, x, y, z, r, tone, { seg: 8, steps: 5 });
    for (let k = 0; k < 9; k++) { const a = rnd() * TAU, e = rnd() * 1.5 - 0.3, dir = V(Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)); limb(b, V(x, y, z).addScaledVector(dir, r * 0.85), V(x, y, z).addScaledVector(dir, r * 1.4), r * 0.2, 0.004, tone, 4); }
  }
  for (const x of [-2.7, 2.7]) b.beam(V(x, 0, -0.9), V(x, 2.7, -0.9), 0.08, 'metal#6a6e74');
  b.gable(0, 2.7, -0.3, 5.8, 2.2, 0.35, 'fabric#2a7a4a', { over: 0.1 });
  b.sign(sign, 0, 2.45, 0.82, { width: 3.0, back: true });
  person(b, rnd, -0.8, 0, -1.25, { arms: 'hold', top: '#c8c4bc' });
  for (const [x, ry] of [[0.4, Math.PI], [1.6, Math.PI + 0.4]]) person(b, rnd, x, 0, 1.4, { pose: 'stand' }, ry);
  for (const x of [-1.8, 1.8]) ball(b, x, 2.4, 0.3, 0.11, { l: 'paint', c: '#fff0c0', glow: 3 }, { seg: 6, steps: 3 });
}
// an overhead footbridge hung with bougainvillea, as all over the island
function sgFlowerBridge(b, rnd, half) {
  const X = half + 4.2;
  b.box(-X - 1, 5.6, -1.6, X + 1, 6.1, 1.6, 'concrete#d8d4ca', { bottom: true });
  for (const z of [-1.55, 1.55]) {
    rail(b, -X - 1, X + 1, z, { mat: 'metal#4a5a52', gap: 2, y: 6.1, h: 1.0 });
    b.box(-X - 1, 5.75, z * 1.02, X + 1, 6.15, z * 1.22, 'concrete#b4b0a6');
    for (let x = -X; x <= X; x += 0.85) leaves(b, rnd, x, 6.1, z * 1.18, 0.6, 0.45, 0.35, 20, 0.2, rnd() < 0.72 ? ['fabric#e8307a', 'fabric#f4509a', 'fabric#c81c68'] : ['leaf#5a8a30', 'leaf#3e6c24']);
    for (let x = -X; x <= X; x += 1.6) if (rnd() < 0.6) leaves(b, rnd, x, 5.5, z * 1.25, 0.3, 0.6, 0.2, 9, 0.18, ['fabric#e8307a', 'leaf#4a7a2c']);
  }
  for (const z of [-1.45, 1.45]) b.box(-X - 1, 8.4, z - 0.05, X + 1, 8.5, z + 0.05, 'metal#4a5a52');
  b.box(-X - 1, 8.5, -1.7, X + 1, 8.62, 1.7, 'metal#7a8a82', { bottom: true });
  for (let x = -X; x <= X; x += 3.2) for (const z of [-1.45, 1.45]) b.box(x - 0.05, 6.1, z - 0.05, x + 0.05, 8.4, z + 0.05, 'metal#4a5a52');
  for (const s of [-1, 1]) {
    b.cyl(s * X, -0.4, 0, 0.45, 0.4, 6.0, 'concrete#c8c4ba', { seg: 10 });
    for (let i = 0; i < 14; i++) b.box(s * (X + 1) - 0.8, 6.1 - (i + 1) * 0.42, 1.6 + i * 0.34, s * (X + 1) + 0.8, 6.1 - i * 0.42, 1.94 + i * 0.34, 'concrete#c0bcb2', { bottom: true });
  }
  person(b, rnd, -2, 6.1, 0, { pose: 'walk' }, Math.PI / 2);
  person(b, rnd, 3, 6.1, 0.4, { pose: 'walk' }, -Math.PI / 2);
}
// the river bumboat: broad wooden hull, flat roof, strings of red lanterns, old tyres as fenders
function sgBumboat(b, rnd) {
  smallBoat(b, { len: 13, beam: 3.4, wood: '#6a3a22', rim: '#c8381c', depth: 0.9 });
  for (const x of [-3.6, -1.2, 1.2, 3.6]) for (const z of [-1.35, 1.35]) b.cyl(x, 0.45, z, 0.05, 0.05, 1.9, 'wood#8a5a34', { seg: 6 });
  b.hip(0, 2.3, 0, 8.4, 3.2, 0.55, 'wood#8a2a1c', { over: 0.25, lift: 0.1, sag: 0.05 });
  for (const z of [-1.55, 1.55]) for (let x = -3.9; x <= 3.9; x += 0.78) ball(b, x, 2.06, z, 0.17, { l: 'paint', c: '#ff4a24', glow: 2.2 }, { seg: 7, steps: 5, sy: 0.85 });
  for (const z of [-1.72, 1.72]) for (const x of [-4, -1.5, 1.5, 4]) b.cyl(x, 0.18, z, 0.26, 0.26, 0.2, 'paint#1a1a1c', { seg: 10 });
  for (let i = 0; i < 8; i++) person(b, rnd, -3.2 + (i % 4) * 2.1, 0.55, i < 4 ? -0.8 : 0.8, { pose: 'sit' }, i < 4 ? 0 : Math.PI);
  person(b, rnd, -5.0, 0.6, 0, { pose: 'stand', arms: 'hold', hat: 'cap' }, -Math.PI / 2);
}
// a row of restaurants on the far quay, under umbrellas and strings of lights
function sgQuay(b, rnd) {
  b.box(-15, -5, -5, 15, 0, 7, 'stone#b4aea2');
  for (let i = 0; i < 5; i++) {
    const x = -12 + i * 6, v = (rnd() * 7) | 0;
    b.at(x, 0, -4, 0, () => sgShopFar(b, v));
  }
  for (let x = -13; x <= 13; x += 3.7) {
    b.cyl(x, 0, 3.8, 0.04, 0.04, 2.4, 'metal#3a3c40', { seg: 5 });
    b.lathe(x, 2.1, 3.8, [[1.5, 0], [0.04, 0.6]], `fabric${pick(rnd, ['#c8342a', '#f4f0e4', '#2a6a8a', '#e8b02a'])}`, { seg: 10, flat: true });
    b.cyl(x, 0, 3.8, 0.5, 0.5, 0.75, 'wood#6a4428', { seg: 10 });
    for (const s of [-1, 1]) if (rnd() < 0.7) person(b, rnd, x + s * 0.8, 0, 3.8, { pose: 'sit', arms: 'hold' }, -s * Math.PI / 2);
  }
  for (let x = -15; x <= 15; x += 1.0) ball(b, x, 3.2 - 0.3 * Math.sin((((x + 15) % 5) / 5) * Math.PI), 6.3, 0.09, { l: 'paint', c: x % 2 ? '#ffe0a0' : '#ffb070', glow: 3 }, { seg: 5, steps: 3 });
  rail(b, -15, 15, 6.8, { mat: 'metal#3a4048', gap: 2.5 });
}
// the white 1869 suspension footbridge over the river (runs along local x)
function sgCavenagh(b) {
  const L = 40, white = { l: 'metal', c: '#eef0ee', glow: 0.14 };
  b.box(-L / 2, 0.6, -3, L / 2, 1.1, 3, 'metal#c8ccc8', { bottom: true });
  for (const z of [-2.9, 2.9]) {
    for (const x of [-L / 4, L / 4]) { b.box(x - 0.45, -2, z - 0.3, x + 0.45, 6.6, z + 0.3, white); b.box(x - 0.65, 6.6, z - 0.45, x + 0.65, 7.0, z + 0.45, white); ball(b, x, 7.35, z, 0.36, white, { seg: 8, steps: 5 }); }
    const top = (x) => { const a = Math.abs(x); return a <= L / 4 ? 2.4 + 4.0 * Math.pow(a / (L / 4), 2) : lerp(6.4, 1.2, (a - L / 4) / (L / 4)); };
    for (let x = -L / 2; x < L / 2 - 0.1; x += 2) {
      b.beam(V(x, top(x), z), V(x + 2, top(x + 2), z), 0.2, white);
      b.beam(V(x, 1.1, z), V(x, top(x), z), 0.07, white);
      b.beam(V(x, 1.1, z), V(x + 2, top(x + 2), z), 0.05, white);
      ball(b, x + 1, top(x + 1) + 0.16, z, 0.07, { l: 'paint', c: '#fff0c8', glow: 3 }, { seg: 5, steps: 3 });
    }
    rail(b, -L / 2, L / 2, z, { mat: 'metal#eef0ee', gap: 1.4, y: 1.1, h: 1.0 });
  }
  for (const x of [-L / 4, L / 4]) b.box(x - 0.3, 5.6, -2.9, x + 0.3, 6.0, 2.9, white, { bottom: true });
}
// a great neo-classical stone building with its giant order of columns, floodlit at night
function sgHotel(b) {
  const stone = { l: 'stone', c: '#e4dccb', glow: 0.22 }, W = 52;
  b.box(-W / 2, -5, -11, W / 2, 6, 9, stone);
  for (let x = -W / 2 + 2; x < W / 2 - 1; x += 3) b.quad(V(x, 0.8, 9.03), V(x + 1.6, 0.8, 9.03), V(x + 1.6, 4.6, 9.03), V(x, 4.6, 9.03), { l: 'archwindow', c: '#e8d8b0' });
  b.box(-W / 2 - 0.5, 6, -11.5, W / 2 + 0.5, 7, 9.8, stone);
  b.box(-W / 2 + 1, 7, -10, W / 2 - 1, 21, 6.4, stone);
  for (let x = -W / 2 + 2; x <= W / 2 - 1.5; x += 3.55) {
    b.cyl(x, 7, 8.2, 0.55, 0.48, 12.6, stone, { seg: 12 });
    b.box(x - 0.75, 19.6, 7.4, x + 0.75, 20.4, 9, stone);
    b.box(x - 0.75, 7, 7.4, x + 0.75, 7.6, 9, stone);
  }
  for (let x = -W / 2 + 3.2; x < W / 2 - 3; x += 3.55) for (const y of [8.4, 12.6, 16.8]) b.quad(V(x, y, 6.43), V(x + 1.4, y, 6.43), V(x + 1.4, y + 2.6, 6.43), V(x, y + 2.6, 6.43), { l: 'window', c: '#d8d0bc' }, { uv: [[0, 0], [1, 0], [1, 1], [0, 1]] });
  b.box(-W / 2 - 0.3, 20.4, -11.3, W / 2 + 0.3, 22, 9.6, stone);
  b.box(-W / 2 + 2, 22, -9, W / 2 - 2, 25.5, 5, stone);
  for (let x = -W / 2 + 4; x < W / 2 - 4; x += 3.2) b.quad(V(x, 22.7, 5.03), V(x + 1.3, 22.7, 5.03), V(x + 1.3, 24.8, 5.03), V(x, 24.8, 5.03), { l: 'window', c: '#d8d0bc' }, { uv: [[0, 0], [1, 0], [1, 1], [0, 1]] });
  b.box(-W / 2 + 1.5, 25.5, -9.5, W / 2 - 1.5, 26.2, 5.5, stone);
}
// the old octagonal cast-iron market with its little clock tower
function sgMarket(b, rnd) {
  const white = 'metal#eeeee6', green = 'metal#4a8a6a', R = 15;
  b.cyl(0, -0.6, 0, R + 0.6, R + 0.6, 0.8, 'paving#c89070', { seg: 8 });
  for (let i = 0; i < 8; i++) {
    const a0 = (i / 8) * TAU + TAU / 16, a1 = ((i + 1) / 8) * TAU + TAU / 16;
    const P = (r, a, y) => V(Math.sin(a) * r, y, Math.cos(a) * r);
    for (let k = 0; k < 3; k++) {
      const p = P(R, a0, 0).lerp(P(R, a1, 0), k / 3), q = P(R, a0, 0).lerp(P(R, a1, 0), (k + 1) / 3);
      b.cyl(p.x, 0.2, p.z, 0.17, 0.13, 4.4, white, { seg: 8 });
      // lace ironwork arch between the columns
      let prev = null;
      for (let j = 0; j <= 8; j++) { const u = j / 8, x = p.clone().lerp(q, u).setY(3.3 + Math.sin(u * Math.PI) * 1.15); if (prev) b.beam(prev, x, 0.12, green); if (j % 2) b.beam(x, V(x.x, 4.6, x.z), 0.05, white); prev = x; }
    }
    b.beam(P(R, a0, 4.7), P(R, a1, 4.7), 0.35, green);
    b.quad(P(R + 1.0, a0, 4.7), P(R + 1.0, a1, 4.7), P(8.5, a1, 7.0), P(8.5, a0, 7.0), 'tile#8a4a3a', { double: true });
    b.quad(P(8.5, a0, 7.0), P(8.5, a1, 7.0), P(8.5, a1, 8.4), P(8.5, a0, 8.4), { l: 'lattice', c: '#e8d8a0', glow: 0.8 }, { double: true });
    b.quad(P(9.3, a0, 8.4), P(9.3, a1, 8.4), P(2.6, a1, 10.8), P(2.6, a0, 10.8), 'tile#8a4a3a', { double: true });
    for (let k = 0; k < 2; k++) ball(b, Math.sin(a0 + k * 0.39) * 11, 3.9, Math.cos(a0 + k * 0.39) * 11, 0.26, { l: 'paint', c: '#ffd890', glow: 2.6 }, { seg: 7, steps: 4 });
  }
  b.cyl(0, 10.4, 0, 2.6, 2.6, 2.2, white, { seg: 8 });
  b.cyl(0, 12.6, 0, 2.0, 2.0, 3.0, 'plaster#f0ece0', { seg: 8 });
  for (let i = 0; i < 4; i++) b.at(0, 0, 0, (i * Math.PI) / 2, () => { b.cyl(0, 14.2, 2.0, 0.01, 0.01, 0.1, white, { seg: 4 }); for (let k = 0; k < 12; k++) { const a = (k / 12) * TAU, c = ((k + 1) / 12) * TAU; b.tri(V(0, 14.1, 2.04), V(Math.cos(a) * 0.9, 14.1 + Math.sin(a) * 0.9, 2.04), V(Math.cos(c) * 0.9, 14.1 + Math.sin(c) * 0.9, 2.04), { l: 'paint', c: '#fff8e0', glow: 1.3 }); } b.beam(V(0, 14.1, 2.08), V(0, 14.75, 2.08), 0.07, 'metal#1a1a1a'); b.beam(V(0, 14.1, 2.08), V(0.45, 14.1, 2.08), 0.07, 'metal#1a1a1a'); });
  b.lathe(0, 15.6, 0, [[2.3, 0], [2.0, 0.5], [1.3, 1.3], [0.4, 1.9], [0.12, 2.2], [0.04, 3.6]], green, { seg: 8 });
  for (let i = 0; i < 10; i++) { const a = rnd() * TAU, k = 4 + rnd() * 8, x = Math.sin(a) * k, z = Math.cos(a) * k; b.cyl(x, 0.2, z, 0.6, 0.6, 0.05, 'wood#8a6038', { seg: 10 }); b.cyl(x, 0.2, z, 0.05, 0.05, 0.7, 'metal#3a3c40', { seg: 5 }); person(b, rnd, x + 0.8, -0.04, z, { pose: 'sit', arms: 'hold' }, -Math.PI / 2); }
}
// satay grilling over charcoal at the roadside, with low tables
function sgSatay(b, rnd, sign) {
  b.box(-1.6, 0.6, -0.4, 1.6, 0.9, 0.4, 'metal#6a6e74', { bottom: true });
  for (const x of [-1.45, 1.45]) b.box(x - 0.06, 0, -0.3, x + 0.06, 0.6, 0.3, 'metal#4a4c50');
  b.box(-1.5, 0.9, -0.28, 1.5, 0.94, 0.28, { l: 'paint', c: '#ff6a1a', glow: 2.6 });
  for (let x = -1.4; x < 1.4; x += 0.09) { b.beam(V(x, 0.99, -0.45), V(x, 0.99, 0.45), 0.012, 'wood#c8a060'); for (let k = 0; k < 4; k++) ball(b, x, 1.0, -0.2 + k * 0.13, 0.033, rnd() < 0.5 ? 'paint#8a3a14' : 'paint#a85a1c', { seg: 5, steps: 3 }); }
  person(b, rnd, -0.3, 0, -0.85, { arms: 'hold', top: '#2a2a2e', hat: 'cap' });
  for (const x of [-2, 2]) b.beam(V(x, 0, -0.9), V(x, 2.7, -0.9), 0.07, 'metal#8a8e94');
  b.sign(sign, 0, 2.55, -0.82, { width: 2.8, back: true });
  for (let x = -2; x <= 2; x += 0.5) ball(b, x, 2.2 - 0.12 * Math.cos(x * 1.5), -0.7, 0.07, { l: 'paint', c: '#ffd070', glow: 3 }, { seg: 5, steps: 3 });
  for (const x of [-3.6, 3.6]) {
    b.cyl(x, 0, 0.2, 0.05, 0.05, 0.55, 'metal#3a3c40', { seg: 5 }); b.cyl(x, 0.55, 0.2, 0.55, 0.55, 0.05, 'paint#d8342a', { seg: 12 });
    b.cyl(x, 0.6, 0.2, 0.22, 0.24, 0.05, 'leaf#4a8a30', { seg: 10 });
    for (const s of [-1, 1]) person(b, rnd, x + s * 0.8, -0.1, 0.2, { pose: 'sit', arms: 'hold' }, -s * Math.PI / 2);
  }
}
// three hotel towers carrying one long sky garden shaped like a ship (seen across the bay)
function sgThreeTowers(b, rnd) {
  const lit = { l: 'window', c: '#c8d4dc' }, H = 190;
  for (let t = 0; t < 3; t++) {
    const cx = (t - 1) * 100;
    // each tower is two curved blades leaning together
    for (const s of [-1, 1]) {
      const n = 9;
      for (let j = 0; j < n; j++) {
        const y0 = -4 + ((H + 4) * j) / n, y1 = -4 + ((H + 4) * (j + 1)) / n;
        const off = (u) => s * (8 + 22 * Math.pow(Math.max(0, 1 - u / 0.75), 2) * (s > 0 ? 1 : 0.25));
        const z0 = off(j / n), z1 = off((j + 1) / n), w = 26, th = 7;
        for (const zz of [th, -th]) for (let i = 0; i < 8;) {
          const run = Math.min(8 - i, 1 + ((rnd() * 3) | 0)), u = cx - w + (i * w) / 4, v = cx - w + ((i + run) * w) / 4;
          b.quad(V(u, y0, z0 + zz), V(v, y0, z0 + zz), V(v, y1, z1 + zz), V(u, y1, z1 + zz), rnd() < 0.6 ? lit : { l: 'glass', c: '#8aa4b8' }, { uv: [[i, j * 6], [i + run, j * 6], [i + run, j * 6 + 6], [i, j * 6 + 6]], double: true });
          i += run;
        }
        for (const x of [cx - w, cx + w]) b.quad(V(x, y0, z0 - th), V(x, y0, z0 + th), V(x, y1, z1 + th), V(x, y1, z1 - th), 'concrete#d8d4cc', { double: true });
      }
    }
  }
  // the ship-shaped deck: longer than the towers, bow cantilevered beyond the last one
  const hull = { l: 'metal', c: '#d8dce0', glow: 0.14 }, x0 = -140, x1 = 196, N = 24;
  const sec = (i) => { const u = i / N, x = lerp(x0, x1, u), k = Math.pow(Math.sin(Math.PI * clamp01(0.04 + u * 0.93)), 0.42); return { x, w: 21 * k, y: H + 6 * (1 - k) }; };
  for (let i = 0; i < N; i++) {
    const a = sec(i), c = sec(i + 1);
    for (const s of [-1, 1]) {
      b.quad(V(a.x, H - 2, s * a.w * 0.5), V(c.x, H - 2, s * c.w * 0.5), V(c.x, H + 8, s * c.w), V(a.x, H + 8, s * a.w), hull, { double: true });
      b.beam(V(a.x, H + 8.4, s * a.w), V(c.x, H + 8.4, s * c.w), 0.8, { l: 'paint', c: '#ffe8b0', glow: 2.4 });
    }
    b.quad(V(a.x, H + 8, -a.w), V(a.x, H + 8, a.w), V(c.x, H + 8, c.w), V(c.x, H + 8, -c.w), 'paving#b8a890', { double: true });
    b.quad(V(a.x, H - 2, a.w * 0.5), V(a.x, H - 2, -a.w * 0.5), V(c.x, H - 2, -c.w * 0.5), V(c.x, H - 2, c.w * 0.5), hull, { double: true });
    if (i > 1 && i < N - 3) for (let k = 0; k < 2; k++) { const x = a.x + rnd() * 10, z = (rnd() - 0.5) * a.w * 1.4; ball(b, x, H + 12, z, 3 + rnd() * 1.6, 'leaf#3a6a2c', { seg: 6, steps: 4 }); }
  }
  // podium
  b.box(-150, -4, -34, 150, 18, 52, 'concrete#c8c4bc');
  sgWindows(b, -150.1, 150.1, 3, 15, -34.1, 52.1, { l: 'window', c: '#c8c0a8' }, { floor: 4, bay: 5 });
  for (let x = -140; x <= 140; x += 20) b.box(x - 7, 18, 38, x + 7, 22, 52, { l: 'glass', c: '#ffdc98', glow: 0.9 });
}
// the lotus-like museum: ten white petals of different heights opening from a ring
function sgLotus(b) {
  const white = { l: 'plaster', c: '#e8e6e0', glow: 0.1 };
  b.cyl(0, -3, 0, 16, 16, 6, 'glass#8ab0c0', { seg: 20 });
  for (let p = 0; p < 10; p++) {
    const a = (p / 10) * TAU, reach = 34 + 10 * Math.sin(p * 2.3), high = 30 + 24 * (0.5 + 0.5 * Math.sin(p * 1.3 + 0.6));
    const dir = V(Math.cos(a), 0, Math.sin(a)), side = V(-dir.z, 0, dir.x);
    const P = (u, s, lift) => dir.clone().multiplyScalar(7 + reach * u).addScaledVector(side, s * (2 + 6 * Math.sin(Math.min(1, u * 1.1) * Math.PI * 0.62))).setY(3 + high * Math.pow(u, 1.5) + lift);
    for (let i = 0; i < 6; i++) {
      const u = i / 6, v = (i + 1) / 6;
      b.quad(P(u, -1, 0), P(u, 1, 0), P(v, 1, 0), P(v, -1, 0), white, { double: true });
      for (const s of [-1, 1]) b.quad(P(u, s, 0), P(v, s, 0), P(v, s * 0.6, 5 * (1 - v * 0.5)), P(u, s * 0.6, 5 * (1 - u * 0.5)), white, { double: true });
    }
    b.quad(P(1, -1, 0), P(1, 1, 0), P(1, 0.6, 2.5), P(1, -0.6, 2.5), { l: 'glass', c: '#ffe8b8', glow: 0.8 }, { double: true });
  }
}
// two bristling domes of the concert hall by the water
function sgDomes(b) {
  b.box(-62, -4, -30, 62, 6, 30, 'stone#c8c2b4');
  sgWindows(b, -62.1, 62.1, 0.5, 5.5, -30.1, 30.1, { l: 'window', c: '#d8d0b8' }, { floor: 5, bay: 4 });
  for (const [cx, rx, ry, rz] of [[-28, 30, 24, 24], [30, 27, 21, 22]]) {
    const nu = 26, nv = 9;
    const P = (i, j, k = 1) => { const a = (i / nu) * TAU, e = (j / nv) * (Math.PI / 2) * 0.98; return V(cx + Math.cos(a) * Math.cos(e) * rx * k, 6 + Math.sin(e) * ry * k, Math.sin(a) * Math.cos(e) * rz * k); };
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
      b.quad(P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1), { l: 'glass', c: '#c8c0a0', glow: 0.34 }, { double: true });
      // the pointed aluminium sunshades
      if ((i + j) % 1 === 0) { const tip = P(i + 0.5, j + 1.25, 1.14); b.tri(P(i + 0.08, j + 0.15, 1.01), P(i + 0.92, j + 0.15, 1.01), tip, 'metal#c4c2b4'); b.tri(P(i + 0.92, j + 0.15, 1.01), P(i + 0.08, j + 0.15, 1.01), tip, 'metal#8a887c'); }
    }
  }
}
// the double-helix footbridge: two steel tubes winding round one another
function sgHelix(b) {
  const L = 96, steel = 'metal#c8d0d8';
  b.box(-L / 2, -0.6, -3, L / 2, 0, 3, 'metal#8a949c', { bottom: true });
  for (let x = -L / 2 + 8; x < L / 2; x += 26) { b.cyl(x - 1.6, -5, 0, 0.6, 0.5, 4.4, steel, { seg: 8 }); b.cyl(x + 1.6, -5, 0, 0.6, 0.5, 4.4, steel, { seg: 8 }); }
  const n = 120;
  for (const [phase, r, col] of [[0, 4.2, '#7ad8ff'], [Math.PI, 3.5, '#ff9ad8']]) {
    let prev = null;
    for (let i = 0; i <= n; i++) {
      const x = -L / 2 + (L * i) / n, a = (i / n) * TAU * 6 + phase, p = V(x, 2.4 + Math.sin(a) * r * 0.8, Math.cos(a) * r);
      if (prev) b.beam(prev, p, 0.28, steel);
      if (i % 3 === 0) ball(b, p.x, p.y, p.z, 0.2, { l: 'paint', c: col, glow: 3 }, { seg: 5, steps: 3 });
      if (i % 6 === 0) b.beam(p, V(x, 2.4, 0).lerp(p, 0.55), 0.08, steel);
      prev = p;
    }
  }
  rail(b, -L / 2, L / 2, -2.8, { mat: 'metal#c8d0d8', gap: 3 });
  rail(b, -L / 2, L / 2, 2.8, { mat: 'metal#c8d0d8', gap: 3 });
}
// a vertical garden tree: ribbed trunk clothed in plants, a wide steel crown
function sgSupertree(b, rnd, H, far) {
  const n = far ? 7 : 16, R = (u) => 1.3 + 1.4 * Math.pow(u, 3) + 1.1 * Math.pow(1 - u, 4);
  b.lathe(0, -0.5, 0, [[R(0), 0], [R(0.25), H * 0.2], [R(0.5), H * 0.42], [R(0.8), H * 0.66], [R(1), H * 0.8]], 'concrete#6a4a58', { seg: far ? 8 : 14 });
  // the living skin: ferns, bromeliads and orchids
  for (let i = 0; i < (far ? 70 : 420); i++) {
    const u = rnd(), a = rnd() * TAU, r = R(u) + 0.15;
    leaves(b, rnd, Math.cos(a) * r, u * H * 0.8, Math.sin(a) * r, 0.4, 0.55, 0.4, 1, far ? 1.3 : 0.62, rnd() < 0.62 ? ['leaf#4a7a2c', 'leaf#6a9a34'] : rnd() < 0.5 ? ['leaf#8a3a6a'] : ['leaf#a8582a']);
  }
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    const P = (r, y, k = 0) => V(Math.cos(a + k) * r, y, Math.sin(a + k) * r);
    const R1 = H * 0.34;
    tube(b, [P(2.4, H * 0.78), P(R1 * 0.45, H * 0.9), P(R1, H * 0.97)], 0.34, 0.1, 'metal#7a3a68', far ? 4 : 6);
    b.beam(P(R1, H * 0.97), P(R1 * 0.98, H * 0.97, TAU / n), 0.14, 'metal#8a4a78');
    if (!far) { b.beam(P(R1 * 0.45, H * 0.9), P(R1 * 0.45, H * 0.9, TAU / n), 0.12, 'metal#8a4a78'); b.beam(P(R1 * 0.45, H * 0.9), P(R1 * 0.8, H * 1.0, 0.16), 0.08, 'metal#8a4a78'); b.beam(P(R1 * 0.45, H * 0.9), P(R1 * 0.8, H * 1.0, -0.16), 0.08, 'metal#8a4a78'); }
  }
}
// cooled glass conservatories: a long low shell and a tall one, on white ribs
function sgGlassHouses(b) {
  for (const [cx, rx, ry, rz, tilt] of [[-45, 52, 30, 30, 0.3], [48, 34, 46, 30, -0.45]]) {
    const nu = 28, nv = 10;
    const P = (i, j) => { const a = (i / nu) * TAU, e = (j / nv) * (Math.PI / 2); const y = Math.sin(e) * ry; return V(cx + Math.cos(a) * Math.cos(e) * rx + tilt * y, y, Math.sin(a) * Math.cos(e) * rz); };
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) b.quad(P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1), { l: 'glass', c: (i + j) % 5 ? '#9ac8c8' : '#b8e0d8', glow: 0.22 }, { double: true });
    for (let i = 0; i < nu; i += 2) for (let j = 0; j < nv; j++) b.beam(P(i, j), P(i, j + 1), 0.6, 'metal#eef2f0');
    for (const j of [0, 4, 7]) for (let i = 0; i < nu; i++) b.beam(P(i, j), P(i + 1, j), 0.35, 'metal#dce2e0');
  }
}
function sgLampPost(b) {
  b.cyl(0, -0.3, 0, 0.16, 0.09, 8.6, 'metal#3a4248', { seg: 8 });
  b.beam(V(0, 8.2, 0), V(0, 8.5, 1.8), 0.08, 'metal#3a4248');
  b.box(-0.18, 8.34, 1.5, 0.18, 8.54, 2.15, 'metal#44504c').box(-0.14, 8.3, 1.6, 0.14, 8.36, 2.06, { l: 'glass', c: '#fff0d0', glow: 2.6 });
}
function sgWheel(b) {
  const R = 72, steel = 'metal#d8dce4';
  for (let i = 0; i < 56; i++) {
    const a = (i / 56) * TAU, c = ((i + 1) / 56) * TAU;
    for (const z of [-2.4, 2.4]) { b.beam(V(Math.cos(a) * R, Math.sin(a) * R, z), V(Math.cos(c) * R, Math.sin(c) * R, z), 1.0, steel); }
    b.beam(V(Math.cos(a) * R, Math.sin(a) * R, -2.4), V(Math.cos(c) * R, Math.sin(c) * R, 2.4), 0.4, steel);
    ball(b, Math.cos(a) * (R + 1), Math.sin(a) * (R + 1), 2.6, 0.8, { l: 'paint', c: i % 2 ? '#8ad0ff' : '#ff9ac8', glow: 2.4 }, { seg: 5, steps: 3 });
  }
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * TAU;
    for (const z of [-2.4, 2.4]) b.beam(V(0, 0, z * 0.4), V(Math.cos(a) * R, Math.sin(a) * R, z), 0.16, steel);
    const x = Math.cos(a) * (R + 4.5), y = Math.sin(a) * (R + 4.5);
    ball(b, x, y, 0, 2.6, { l: 'glass', c: '#ffeac0', glow: 1.1 }, { seg: 10, steps: 6, sy: 0.72 });
  }
  b.cyl(0, -1.4, 0, 3, 3, 2.8, steel, { seg: 10 });
}
function sgWheelStand(b) {
  for (const z of [-9, 9]) for (const x of [-20, 20]) b.beam(V(x, -92, z * 2), V(0, 0, z * 0.35), 2.4, 'metal#c8ccd4');
  b.box(-34, -96, -22, 34, -80, 22, 'concrete#c8c4bc');
  sgWindows(b, -34.1, 34.1, -90, -81, -22.1, 22.1, { l: 'window', c: '#d8d0b8' }, { floor: 4, bay: 4 });
}

function singaporeInit(assets, kit) {
  const board = boardMaker(kit);
  const P = partsFor(kit, 'sg');
  const names = {
    joo: board(['JOO CHIAT ROAD', '如切路'], { w: 2.6, h: 0.8, bg: '#00643c', fg: '#ffffff', lit: 0.25 }),
    kopi: board(['KOPITIAM · 咖啡店', 'Kopi · Teh · Kaya Toast'], { w: 5.6, h: 1.0, bg: '#1c4a3a', fg: '#f4ecd0', lit: 0.5 }),
    durian: board(['DURIAN 榴莲'], { w: 2.8, h: 0.6, bg: '#e8c81c', fg: '#1c3a14', lit: 0.5 }),
    satay: board(['SATAY 沙爹'], { w: 2.6, h: 0.6, bg: '#8a1c14', fg: '#ffe8a8', lit: 0.8 }),
    quay: board(['BOAT QUAY', '驳船码头'], { w: 2.8, h: 0.8, bg: '#00643c', fg: '#ffffff', lit: 0.3 }),
    pasat: board(['LAU PA SAT', '老巴刹'], { w: 3.4, h: 0.9, bg: '#2a5a48', fg: '#f4ecd0', lit: 0.5 }),
    bay: board(['MARINA BAY', '滨海湾'], { w: 3.0, h: 0.8, bg: '#00643c', fg: '#ffffff', lit: 0.3 }),
    gardens: board(['GARDENS BY THE BAY', '滨海湾花园'], { w: 3.8, h: 0.8, bg: '#3a2a4a', fg: '#f4ecf8', lit: 0.5 }),
  };
  const shopSigns = [board('海南鸡饭', { w: 3.4, h: 0.55, bg: '#8a1c14' }), board('叻沙 LAKSA', { w: 3.4, h: 0.55, bg: '#1c3a5a', fg: '#f4ecd0' }), board('娘惹糕 KUEH', { w: 3.4, h: 0.55, bg: '#6a2a4a', fg: '#ffe8f0' })];
  for (let v = 0; v < 7; v++) P.lod(`shop${v}`, (b, far) => (far ? sgShopFar(b, v) : sgShop(b, kit.rng(800 + v), v, v % 2 ? shopSigns[v % 3] : null)));
  for (let v = 0; v < 3; v++) P.add(`tower${v}`, (b) => sgTower(b, v), { castShadow: false });
  P.add('lamp', (b) => sgLampPost(b));
  P.add('gopuram', (b) => sgGopuram(b, kit.rng(810)));
  P.add('kopitiam', (b) => sgKopitiam(b, kit.rng(811), names.kopi));
  P.add('durian', (b) => sgDurian(b, kit.rng(812), names.durian));
  P.add('flowerbridge', (b) => sgFlowerBridge(b, kit.rng(813), 6.8));
  P.add('bumboat', (b) => sgBumboat(b, kit.rng(814)));
  P.add('quay', (b) => sgQuay(b, kit.rng(815)), { castShadow: false });
  P.add('cavenagh', (b) => sgCavenagh(b));
  P.add('hotel', (b) => sgHotel(b), { castShadow: false });
  P.add('market', (b) => sgMarket(b, kit.rng(816)));
  P.add('satay', (b) => sgSatay(b, kit.rng(817), names.satay));
  P.add('towers3', (b) => sgThreeTowers(b, kit.rng(818)), { castShadow: false });
  P.add('lotus', (b) => sgLotus(b), { castShadow: false });
  P.add('domes', (b) => sgDomes(b), { castShadow: false });
  P.add('helix', (b) => sgHelix(b), { castShadow: false });
  P.add('wheel', (b) => sgWheel(b), { castShadow: false });
  P.add('wheelstand', (b) => sgWheelStand(b), { castShadow: false });
  P.add('glasshouses', (b) => sgGlassHouses(b), { castShadow: false });
  [28, 38, 48].forEach((H, v) => P.lod(`super${v}`, (b, far) => sgSupertree(b, kit.rng(820 + v), H, far)));
  P.lod('raintree', (b, far) => broadTree(b, kit.rng(830), { h: 12, r: 6.6, tones: ['leaf#5a9a34', 'leaf#3c7a26', 'leaf#245418'], far, fork: 0.3, clumps: 9, squash: 0.5 }));
  P.lod('frangipani', (b, far) => (far ? shrub(b, kit.rng(831), { r: 1.8, tones: ['leaf#6f9a3a', 'leaf#4f7a2c', 'leaf#3c6024'], n: 16, leaf: 0.9 }) : frangipani(b, kit.rng(831))));
  P.lod('palm', (b, far) => {
    // royal palm: smooth grey bulging trunk, green crownshaft, drooping fronds
    const r = kit.rng(832);
    b.lathe(0, -0.3, 0, [[0.32, 0], [0.36, 2.4], [0.24, 7.6]], 'concrete#c4c0b4', { seg: far ? 6 : 10 });
    b.cyl(0, 7.3, 0, 0.24, 0.16, 1.5, 'leaf#5a8a34', { seg: far ? 6 : 10 });
    for (let f = 0; f < (far ? 7 : 12); f++) {
      const yaw = f * 2.4 + r(), dir = V(Math.cos(yaw), 0, Math.sin(yaw)), side = V(-dir.z, 0, dir.x), rise = r() * 1.6, len = 3 + r();
      const rib = (t) => dir.clone().multiplyScalar(len * t).setY(8.7 + rise * Math.sin(t * 2.4) - t * t * 2.0);
      const n = far ? 3 : 9;
      for (let i = 0; i < n; i++) for (const s of [-1, 1]) { const a = rib(i / n), c = rib((i + 1) / n), k = 0.75 * Math.sin(Math.PI * clamp01(0.1 + (i / n) * 0.85)); card(b, a, c.clone(), a.clone().addScaledVector(side, s * k).add(V(0, -k * 0.55, 0)), i % 2 ? 'leaf#35661c' : 'leaf#264e14', V(0, 1, 0)); }
    }
  });
  P.lod('traveller', (b, far) => {
    // the traveller's tree: one flat fan of great paddle leaves
    const r = kit.rng(833);
    b.cyl(0, -0.2, 0, 0.24, 0.2, 3.0, 'bark#8a7a60', { seg: 8 });
    const n = far ? 9 : 19;
    for (let i = 0; i < n; i++) {
      const a = -1.25 + (2.5 * i) / (n - 1), dir = V(Math.sin(a), Math.cos(a), 0), base = V(0, 2.8, 0);
      const mid = base.clone().addScaledVector(dir, 2.4), tip = base.clone().addScaledVector(dir, 4.4 + r() * 0.6);
      b.beam(base, mid, 0.09, 'leaf#8aa844');
      const side = V(Math.cos(a), -Math.sin(a), 0).multiplyScalar((far ? 0.9 : 0.42)), z = (i % 2 ? 0.06 : -0.06);
      card(b, mid.clone().addScaledVector(dir, -0.6), mid.clone().add(side).setZ(z), tip, i % 2 ? 'leaf#4e8a2e' : 'leaf#629a34', V(0, 0.2, 1).normalize());
      card(b, mid.clone().addScaledVector(dir, -0.6), tip, mid.clone().sub(side).setZ(z), i % 2 ? 'leaf#4e8a2e' : 'leaf#629a34', V(0, 0.2, 1).normalize());
    }
  });
  P.small('heliconia', (b) => { const r = kit.rng(834); shrub(b, r, { r: 0.7, tones: ['leaf#5a9a30', 'leaf#3c7624', 'leaf#285418'], n: 46, leaf: 0.3 }); for (let i = 0; i < 6; i++) { const x = (r() - 0.5) * 1.1, z = (r() - 0.5) * 1.1, y = 0.7 + r() * 0.5; for (let k = 0; k < 4; k++) card(b, V(x, y + k * 0.11, z), V(x + (k % 2 ? 0.2 : -0.2), y + k * 0.11 + 0.08, z), V(x, y + k * 0.11 + 0.13, z), 'fabric#e8381c', V(0, 0.4, 1).normalize()); } });
  P.small('flowers', (b) => shrub(b, kit.rng(835), { r: 0.6, tones: ['leaf#5a9a30', 'leaf#3c7624'], bloom: 'fabric#e8307a', n: 60, leaf: 0.14 }));
  P.small('orchid', (b) => shrub(b, kit.rng(836), { r: 0.5, tones: ['leaf#6aa838', 'leaf#3c7624'], bloom: 'fabric#b04ad0', n: 55, leaf: 0.12 }));
  P.add('bus', (b) => {
    // a double-decker city bus
    const white = 'paint#e8ece8', green = 'paint#1c7a4a';
    b.box(-1.25, 0.45, -5.6, 1.25, 1.35, 5.6, green, { bottom: true });
    b.box(-1.24, 1.35, -5.58, 1.24, 4.4, 5.58, white);
    for (const y of [1.6, 3.1]) {
      for (const s of [-1, 1]) b.quad(V(s * 1.255, y, -5.2), V(s * 1.255, y, 5.2), V(s * 1.255, y + 0.95, 5.2), V(s * 1.255, y + 0.95, -5.2), { l: 'glass', c: '#c8d8d8', glow: 0.35 }, { double: true });
      for (const z of [-5.59, 5.59]) b.quad(V(-1.12, y, z), V(1.12, y, z), V(1.12, y + 0.95, z), V(-1.12, y + 0.95, z), { l: 'glass', c: '#a8b8c0', glow: 0.25 }, { double: true });
      for (let z = -4.2; z < 5; z += 1.3) for (const s of [-1, 1]) b.box(s * 1.26 - 0.02, y, z - 0.04, s * 1.26 + 0.02, y + 0.95, z + 0.04, green);
    }
    for (const s of [-1, 1]) for (const z of [-3.9, 2.6, 4.1]) wheelAt(b, s * 1.12, z, 0.5, { w: 0.34 });
    for (const x of [-0.8, 0.8]) { b.box(x - 0.18, 0.8, -5.66, x + 0.18, 1.0, -5.6, { l: 'glass', c: '#fff6e0', glow: 2.2 }); b.box(x - 0.16, 0.85, 5.6, x + 0.16, 1.15, 5.66, { l: 'paint', c: '#e8201a', glow: 1.8 }); }
    b.box(-0.9, 2.72, -5.62, 0.9, 3.0, -5.56, { l: 'paint', c: '#ffb020', glow: 1.6 });
  });
  P.add('trishaw', (b) => {
    const r = kit.rng(840);
    for (const [x, z, rad] of [[0.55, 0.55, 0.33], [0.55, -0.55, 0.33], [-0.3, 0.55, 0.33]]) wheelAt(b, x, z, rad, { w: 0.06 });
    b.box(0.2, 0.55, -0.6, 0.95, 0.72, 0.4, 'fabric#b8261c');
    b.box(0.85, 0.72, -0.6, 1.0, 1.25, 0.4, 'fabric#b8261c');
    for (const z of [-0.6, 0.4]) b.beam(V(0.95, 1.2, z), V(0.75, 1.95, z), 0.04, 'metal#3a3c40');
    b.quad(V(0.2, 1.9, -0.65), V(0.9, 2.0, -0.65), V(0.9, 2.0, 0.45), V(0.2, 1.9, 0.45), 'fabric#e8b81c', { double: true });
    person(b, r, 0.55, 0.3, -0.1, { pose: 'sit', arms: 'lap', hat: 'brim' }, -Math.PI / 2);
    person(b, r, -0.45, 0.42, 0.55, { pose: 'sit', arms: 'hold', top: '#2a6a8a', hat: 'cap' }, -Math.PI / 2);
  });

  const populate = (f) => {
    for (let s = f.s0; s < f.s0 + f.length; s += 1) {
      const sg = f.segmentAt(s), id = sg.id, y = f.roadY(s), pave = f.half + sg.pavement;
      if (s % 32 === 16) for (const side of [-1, 1]) f.put('sg_lamp', s, side * (f.half + 0.7), { y: f.roadY(s) - 0.05, rot: f.heading(s) - side * Math.PI / 2 });
      if (id === 'katong') {
        // two unbroken terraces of shophouses with their covered walkways
        if (s % 6 === 3) for (const side of [-1, 1]) {
          const d = side * (pave + 4.5);
          if (!f.free(s, d, 3.4)) continue;
          const k = Math.floor(s / 6), v = (k * (side > 0 ? 3 : 5) + (side > 0 ? 2 : 0)) % 7;
          f.put(`sg_shop${v}`, s, d, { face: 'road', y: y - 0.1 });
        }
        if (s % 70 === 35) for (const side of [-1, 1]) f.put(`sg_tower${(hash(s + side) * 3) | 0}`, s, side * (110 + hash(s * 3 + side) * 60), { face: 'road', y: y - 0.5, scale: 0.55 });
      }
      if (id === 'river') {
        if (s % 6 === 3) { const d = pave + 4.5; if (f.free(s, d, 3.4)) f.put(`sg_shop${Math.floor(s / 6) % 7}`, s, d, { face: 'road', y: y - 0.1 }); }
        if (s % 31 === 0 && s > 1340 && s < 2440 && f.free(s, -62, 16)) f.put('sg_quay', s, -55, { face: 'road', y: y - 0.8, scale: 1.0 });
        if (s % 34 === 17) f.put(`sg_tower${(hash(s) * 3) | 0}`, s, -(92 + hash(s * 3) * 60), { face: 'road', y: y - 0.8 });
        if (s % 58 === 29) f.put(`sg_tower${(hash(s * 5) * 3) | 0}`, s, 55 + hash(s * 3) * 30, { face: 'road', y: y - 0.3, scale: 0.8 });
      }
      if (id === 'cbd') {
        if (s % 38 === 19) for (const side of [-1, 1]) {
          const d = side * (pave + 22 + hash(s + side) * 6);
          if (!f.free(s, d, 16)) continue;
          f.put(`sg_tower${(hash(s * 1.7 + side) * 3) | 0}`, s, d, { face: 'road', y: y - 0.2, scale: [1, 0.75 + hash(s * 2 + side) * 0.45, 1] });
          f.reserve(s - 18, s + 18, d - 14, d + 14);
        }
        if (s % 52 === 26) for (const side of [-1, 1]) f.put(`sg_tower${(hash(s * 4 + side) * 3) | 0}`, s, side * (75 + hash(s + side * 2) * 40), { face: 'road', y: y - 0.5 });
      }
      if (id === 'marina') {
        if (s % 44 === 22) f.put(`sg_tower${(hash(s) * 3) | 0}`, s, pave + 48 + hash(s * 3) * 40, { face: 'road', y: y - 0.3, scale: 0.55 });
        if (s % 90 === 45) f.put(`sg_tower${(hash(s * 5) * 3) | 0}`, s, -(610 + hash(s * 3) * 90), { face: 'road', y: 1.1 });
      }
      if (id === 'gardens') {
        if (s % 75 === 40) f.put(`sg_tower${(hash(s * 5) * 3) | 0}`, s, pave + 120 + hash(s * 3) * 60, { face: 'road', y: y - 0.5, scale: 0.7 });
      }
    }
  };

  const strollers = (b, r, n, x0, x1, z, o = {}) => { for (let i = 0; i < n; i++) person(b, r, x0 + ((x1 - x0) * (i + r() * 0.6)) / n, o.y || 0, z + (r() - 0.5) * (o.dz ?? 1), { pose: r() < 0.6 ? 'walk' : 'stand', top: pick(r, ['#f4f0e4', '#2a6a8a', '#c8342a', '#e8b02a', '#3a3a40', '#6aa878', '#e890a8']), ...o }, (r() < 0.5 ? Math.PI / 2 : -Math.PI / 2) + (r() - 0.5) * 0.6); };
  for (let v = 0; v < 2; v++) P.add(`crowd${v}`, (b) => strollers(b, kit.rng(841 + v), 9, -16, 16, 0, { dz: 1.4 }));
  const post = (f, s, d, sign, width) => f.build((b) => { for (const x of [-width / 2 + 0.2, width / 2 - 0.2]) b.beam(V(x, 0, 0), V(x, 2.3, 0), 0.09, 'metal#5a6064'); b.sign(sign, 0, 2.5, 0.06, { width }); }, s, d, { face: 'driver', y: f.roadY(s) - 0.1 });
  // strings of coloured light down the branches of the supertrees, cycling after dark
  const treeLights = (f, list) => {
    const pos = [], col = [];
    const c = new THREE.Color();
    for (const { x, z, H, k } of list) {
      const n = 16, R1 = H * 0.34;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU;
        const P = (r, y) => V(x + Math.cos(a) * r, y - 0.5, z + Math.sin(a) * r);
        const pts = [P(2.6, H * 0.79), P(R1 * 0.45, H * 0.905), P(R1 * 1.02, H * 0.975)];
        c.setHSL((0.76 + k * 0.13 + (i % 4) * 0.04) % 1, 0.9, 0.62);
        for (let j = 0; j < 2; j++) for (let t = 0; t < 6; t++) {
          const p = pts[j].clone().lerp(pts[j + 1], (t + 0.5) / 6);
          for (const q of [V(-0.22, 0, 0), V(0.22, 0, 0), V(0, 0.34, 0), V(0, 0, -0.22), V(0, 0, 0.22), V(0, 0.34, 0)]) { pos.push(p.x + q.x, p.y + q.y, p.z + q.z); col.push(c.r, c.g, c.b); }
        }
        for (let t = 1; t < 9; t++) { const y = (t / 9) * H * 0.76, r = 1.5 + 1.4 * Math.pow(y / H / 0.8, 3) + 1.2 * Math.pow(1 - y / H / 0.8, 4); if (i % 2) continue; const p = P(r + 0.2, y); for (const q of [V(-0.1, 0, 0), V(0.1, 0, 0), V(0, 0.2, 0)]) { pos.push(p.x + q.x, p.y + q.y, p.z + q.z); col.push(c.r, c.g, c.b); } }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    const mat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
    f.own(g); f.own(mat);
    return { mesh: new THREE.Mesh(g, mat), mat };
  };
  const grove = (f, trees) => {
    const made = trees.map(({ ds, d, v }, k) => {
      const s = f.at + ds, y = f.roadY(s) - 0.6;
      f.put(`sg_super${v}`, s, d, { y, rot: 0 });
      const { mesh, mat } = treeLights(f, [{ x: 0, z: 0, H: [28, 38, 48][v], k }]);
      f.add(mesh, s, d, { y });
      mesh.visible = false;
      return { mesh, mat, k };
    });
    return {
      update: ({ t }) => { for (const { mat, k } of made) mat.color.setHSL(0, 0, 0.75 + 0.25 * Math.sin(t * 2.2 - k * 0.9)); },
      setNight: (n) => { for (const { mesh } of made) mesh.visible = n > 0.2; },
    };
  };
  const events = {
    shophouses(f) {
      post(f, f.at, -(f.half + 1.4), names.joo, 2.4);
      for (const side of [-1, 1]) f.put(`sg_crowd${side > 0 ? 1 : 0}`, f.at + 24, side * (f.half + 2.2), { face: 'road', y: f.roadY(f.at + 24) - 0.05 });
    },
    kopitiam(f) {
      f.put('sg_kopitiam', f.at, -(f.half + 6), { face: 'road', y: f.roadY(f.at) - 0.08, scale: 1 });
      f.reserve(f.at - 9, f.at + 9, -(f.half + 14), -(f.half + 2));
    },
    flowerbridge(f) {
      f.put('sg_flowerbridge', f.at, 0, { y: f.roadY(f.at), rot: f.heading(f.at) });
      f.reserve(f.at - 3, f.at + 8, -(f.half + 7), f.half + 7);
    },
    hindutemple(f) {
      const d = f.half + 10;
      f.put('sg_gopuram', f.at, d, { face: 'road', y: f.roadY(f.at) - 0.1 });
      f.put('sg_crowd0', f.at, f.half + 4, { face: 'road', y: f.roadY(f.at) - 0.06 });
      f.reserve(f.at - 16, f.at + 16, f.half + 3, f.half + 18);
    },
    durianstall(f) {
      f.put('sg_durian', f.at, f.half + 4.2, { face: 'road', y: f.roadY(f.at) - 0.08 });
      f.reserve(f.at - 4, f.at + 4, f.half + 2, f.half + 14);
    },
    trishaws(f) {
      return movers(f, P.parts, [0, 1, 2, 3].map((i) => ({ part: 'sg_trishaw', s: f.at + i * 9, d: -(f.half + 1.3), y: f.roadY(f.at + i * 9) - 0.02, rot: 0, step: (t, m, home) => { m.position.z = home.z - (((t * 2.4 + i * 9) % 60) - 30); } })));
    },
    raintrees(f) {
      for (let i = 0; i < 6; i++) for (const side of [-1, 1]) f.put('sg_raintree', f.at + i * 14, side * (f.half + 2.9), { y: f.roadY(f.at + i * 14) - 0.2, rot: i + side, scale: 1.05 });
    },
    boatquay(f) {
      post(f, f.at, -(f.half + 2), names.quay, 2.6);
      f.put('sg_crowd1', f.at + 20, -(f.half + 3.4), { face: 'road', y: f.roadY(f.at + 20) - 0.05 });
      for (let i = 0; i < 3; i++) f.put('sg_bumboat', f.at + 14 + i * 26, -17, { y: f.level - 0.35, rot: Math.PI / 2 });
    },
    bumboats(f) {
      return movers(f, P.parts, [0, 1, 2].map((i) => ({ part: 'sg_bumboat', s: f.at + i * 30, d: -(24 + i * 9), y: f.level - 0.35, rot: Math.PI / 2, step: cruise(70, 2.2, i / 3) })));
    },
    cavenagh(f) {
      f.put('sg_cavenagh', f.at, -31, { y: f.level + 0.9, rot: f.heading(f.at) });
    },
    grandhotel(f) {
      f.put('sg_hotel', f.at, -72, { face: 'road', y: f.roadY(f.at) - 0.6, scale: 1 });
      f.reserve(f.at - 30, f.at + 30, -90, -52);
    },
    riverwalk(f) {
      for (const k of [0, 1]) f.put(`sg_crowd${k}`, f.at + k * 34, -(f.half + 3.6), { face: 'road', y: f.roadY(f.at + k * 34) - 0.05 });
      for (let i = 0; i < 8; i++) f.put('sg_palm', f.at - 10 + i * 9, -(f.half + 4.6), { y: f.roadY(f.at - 10 + i * 9) - 0.2, rot: i });
    },
    oldmarket(f) {
      const d = f.half + 24;
      f.put('sg_market', f.at, d, { y: f.roadY(f.at) - 0.1, rot: f.heading(f.at) });
      post(f, f.at - 22, f.half + 1.6, names.pasat, 3.0);
      f.reserve(f.at - 26, f.at + 26, f.half + 3, f.half + 44);
    },
    satayrow(f) {
      for (let i = 0; i < 5; i++) f.put('sg_satay', f.at + i * 10, -(f.half + 3.4), { face: 'road', y: f.roadY(f.at + i * 10) - 0.08 });
      f.put('sg_crowd0', f.at + 22, -(f.half + 6.4), { face: 'road', y: f.roadY(f.at + 22) - 0.08 });
      f.reserve(f.at - 6, f.at + 48, -(f.half + 9), -(f.half + 1));
    },
    skyscrapers(f) {
      for (let i = 0; i < 5; i++) f.put(`sg_tower${(i + 1) % 3}`, f.at + 120 + i * 40, (i % 2 ? 1 : -1) * (48 + i * 7), { face: 'road', y: f.roadY(f.at) - 0.3, scale: [1, 1.25, 1] });
      for (const side of [-1, 1]) f.put(`sg_crowd${side > 0 ? 1 : 0}`, f.at, side * (f.half + 2.4), { face: 'road', y: f.roadY(f.at) - 0.05 });
    },
    concerthall(f) {
      post(f, f.at - 40, -(f.half + 2), names.bay, 2.8);
      f.put('sg_domes', f.at + 40, -110, { face: 'road', y: f.level + 3 });
      for (let i = 0; i < 10; i++) f.put('sg_palm', f.at - 30 + i * 12, -(f.half + 4.6), { y: f.roadY(f.at - 30 + i * 12) - 0.2, rot: i * 2 });
    },
    helixbridge(f) {
      f.put('sg_helix', f.at, -46, { y: f.level + 5, rot: f.heading(f.at) + Math.PI / 2 - 0.35 });
      f.put('sg_crowd0', f.at, -(f.half + 3.6), { face: 'road', y: f.roadY(f.at) - 0.05 });
    },
    threetowers(f) {
      // across the water, long side towards the drive
      f.put('sg_towers3', f.at + 420, -300, { y: f.level + 1, rot: f.heading(f.at + 420) + Math.PI / 2, scale: 0.76 });
    },
    lotusmuseum(f) {
      f.put('sg_lotus', f.at + 170, -170, { y: f.level + 1.5 });
      f.put('sg_crowd1', f.at, -(f.half + 3.6), { face: 'road', y: f.roadY(f.at) - 0.05 });
    },
    bigwheel(f) {
      const s = f.at + 420, d = -330, y = f.level + 96;
      f.put('sg_wheelstand', s, d, { y, rot: f.heading(s) + Math.PI / 2 - 0.25 });
      const p = P.parts.sg_wheel, wheel = new THREE.Mesh(p.geometry, p.material), g = new THREE.Group();
      g.add(wheel);
      f.add(g, s, d, { y });
      g.rotation.y = f.heading(s) + Math.PI / 2 - 0.25;
      return { update: ({ t }) => { wheel.rotation.z = t * 0.035; } };
    },
    lightshow(f) {
      // fountains and beams on the water in front of the far shore after dark
      const pos = [], col = [];
      const c = new THREE.Color();
      for (let i = 0; i < 34; i++) {
        const x = -66 + i * 4, h = 8 + 14 * Math.sin((i / 33) * Math.PI) + (i % 3) * 3;
        c.setHSL(0.5 + (i / 33) * 0.45, 0.85, 0.66);
        for (let j = 0; j < 8; j++) {
          const u = j / 8, v = (j + 1) / 8, w0 = 0.2 + u * 1.3, w1 = 0.2 + v * 1.3;
          for (const q of [V(x - w0, u * h, 0), V(x + w0, u * h, 0), V(x + w1, v * h, 0), V(x - w0, u * h, 0), V(x + w1, v * h, 0), V(x - w1, v * h, 0)]) { pos.push(q.x, q.y, q.z); col.push(c.r * (1 - u * 0.5), c.g * (1 - u * 0.5), c.b * (1 - u * 0.5)); }
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      const mat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.5, depthWrite: false, side: THREE.DoubleSide });
      const beamGeo = new THREE.BufferGeometry(), bp = [];
      for (let i = 0; i < 5; i++) { const x = -40 + i * 20; bp.push(x - 0.3, 0, 0, x + 0.3, 0, 0, x + 3, 160, 0, x - 0.3, 0, 0, x + 3, 160, 0, x - 3, 160, 0); }
      beamGeo.setAttribute('position', new THREE.Float32BufferAttribute(bp, 3));
      const beamMat = new THREE.MeshBasicMaterial({ color: '#7ac8ff', transparent: true, opacity: 0.12, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
      f.own(g); f.own(mat); f.own(beamGeo); f.own(beamMat);
      const jets = new THREE.Mesh(g, mat), beams = new THREE.Mesh(beamGeo, beamMat), group = new THREE.Group();
      group.add(jets, beams);
      f.add(group, f.at + 40, -96, { y: f.level });
      group.rotation.y = f.heading(f.at + 40) + Math.PI / 2;
      return {
        update: ({ t }) => { jets.scale.y = 0.75 + 0.25 * Math.sin(t * 1.3); mat.color.setHSL((t * 0.05) % 1, 0.4, 0.8); beams.rotation.z = Math.sin(t * 0.4) * 0.12; beamMat.color.setHSL((t * 0.08) % 1, 0.7, 0.65); },
        setNight: (n) => { beams.visible = n > 0.25; mat.opacity = n > 0.25 ? 0.7 : 0.35; },
      };
    },
    glassdomes(f) {
      post(f, f.at - 30, -(f.half + 2), names.gardens, 3.6);
      f.put('sg_glasshouses', f.at + 90, -150, { face: 'road', y: f.roadY(f.at) - 0.6 });
      f.reserve(f.at - 10, f.at + 190, -200, -100);
    },
    supertrees(f) {
      const made = grove(f, [{ ds: 0, d: -20, v: 1 }, { ds: 24, d: 17, v: 0 }, { ds: 50, d: -24, v: 2 }, { ds: 70, d: 22, v: 1 }, { ds: 96, d: -18, v: 0 }, { ds: 110, d: 40, v: 2 }, { ds: 30, d: -84, v: 2 }, { ds: 80, d: -90, v: 1 }, { ds: 130, d: -78, v: 0 }]);
      f.reserve(f.at - 14, f.at + 140, -30, 30);
      return made;
    },
    skywalk(f) {
      // a walkway strung high between two of the trees, across the road
      const made = grove(f, [{ ds: 0, d: -16, v: 1 }, { ds: 26, d: 16, v: 1 }, { ds: 58, d: -34, v: 0 }, { ds: 70, d: 30, v: 2 }]);
      f.build((b) => {
        const A = V(-16, 22, 0), B = V(16, 22, -26);
        let prev = null;
        for (let i = 0; i <= 16; i++) {
          const u = i / 16, p = A.clone().lerp(B, u);
          p.x += Math.sin(u * Math.PI) * 6;
          if (prev) { b.beam(prev, p, 1.5, 'metal#e8a828'); b.beam(prev.clone().add(V(0, 1.5, 0)), p.clone().add(V(0, 1.5, 0)), 0.1, { l: 'paint', c: '#ffdc80', glow: 2.6 }); b.beam(p, p.clone().add(V(0, 1.5, 0)), 0.07, 'metal#c8ccd0'); }
          if (i % 5 === 2) person(b, kit.rng(850 + i), p.x, p.y + 0.75, p.z, { pose: 'stand' }, 0);
          prev = p;
        }
      }, f.at, 0, { y: f.roadY(f.at) - 0.6, rot: f.heading(f.at) });
      f.reserve(f.at - 14, f.at + 80, -38, 34);
      return made;
    },
    orchidlake(f) {
      for (let i = 0; i < 30; i++) { const s = f.at + i * 3, d = -(f.half + 4 + (i % 4) * 1.6); f.put(i % 3 ? 'sg_orchid' : 'sg_heliconia', s, d, { y: f.groundY(s, d) - 0.1, rot: i }); }
      for (let i = 0; i < 4; i++) f.put('sg_traveller', f.at + i * 24, -(f.half + 13), { y: f.roadY(f.at + i * 24) - 0.4, rot: f.heading(f.at) + Math.PI / 2 });
      f.put('sg_crowd0', f.at + 40, -(f.half + 9), { face: 'road', y: f.roadY(f.at + 40) - 0.1 });
    },
  };

  return {
    parts: P.parts, populate, events,
    backdrop(b) {
      // the city all round the bay
      b.skyline({ seed: 71, count: 140, height: [60, 200], width: [20, 46], colours: ['#5a6a80', '#6a7a90', '#4a5870', '#7a8090'], haze: 0.45, spread: 250, near: 900, depth: 300 });
      b.skyline({ seed: 72, count: 90, height: [20, 70], width: [24, 60], colours: ['#4a5868', '#5a6478', '#3e4a5c'], haze: 0.35, spread: 200, near: 720, depth: 120 });
    },
  };
}

const SINGAPORE = {
  id: 'sg-marina',
  country: 'Singapore', name: 'Singapore', flag: '🇸🇬', continent: 'asia', leftHand: true,
  blurb: 'Từ phố Peranakan Katong qua bến sông đến vịnh Marina lên đèn và vườn siêu cây',
  kind: ['city', 'night', 'tropical'],
  season: 'summer',
  road: { lanes: 4, laneWidth: 3.2, shoulder: 0.3, surface: 'asphalt', bend: 0.45, height: () => SG_ROAD, markings: { centre: 'double-yellow', edge: 'white' } },
  water: { level: 0, color: '#1c3c4c', mix: 0.6, waves: 0.22 },
  times: { night: 6, sunset: 5, day: 1.5, dawn: 1 },
  weather: { clear: 7, overcast: 1.5, rain: 0.8, storm: 0.3, snow: 0, fog: 0.1 },
  air: { tint: '#b8c8e0', mix: 0.1, near: 350, far: 2400 },
  life: [],
  traffic: {
    density: 0.55,
    mix: { sedan: 4, suv: 3, van: 2, truck: 0.4, bus: 0.3, scooter: 1.5 },
    local: [
      { id: 'doubledecker', part: 'sg_bus', kmh: 40, share: 1, reason: 'Xe buýt hai tầng chạy khắp Singapore' },
    ],
  },
  people: {
    density: 0.55,
    dress: ['áo thun và quần short vì trời nóng ẩm', 'đồ công sở ở khu tài chính', 'áo sa ri gần đền Ấn Độ giáo'],
    activities: ['uống kopi ở kopitiam', 'ăn satay ngoài trời', 'đi dạo bến sông', 'ngắm trình diễn ánh sáng'],
  },
  signs: { style: 'vienna', name: 'Marina Bay', alt: 'Singapore · 新加坡' },
  authentic: {
    shophouses: 'Dãy shophouse Peranakan ở Katong và Joo Chiat với hành lang năm bộ',
    kopitiam: 'Kopitiam bàn đá cẩm thạch, cà phê kopi và bánh mì kaya',
    flowerbridge: 'Cầu vượt đi bộ treo hoa giấy, hình ảnh quen thuộc trên đảo',
    hindutemple: 'Đền Ấn Độ giáo với tháp cổng gopuram và tường sọc đỏ trắng ở Katong',
    durianstall: 'Sạp sầu riêng đêm',
    trishaws: 'Xe xích lô ba bánh chở khách',
    raintrees: 'Hàng cây me tây (rain tree) che đường của thành phố vườn',
    boatquay: 'Boat Quay: quán ăn trong shophouse bên sông Singapore',
    bumboats: 'Thuyền bumboat treo đèn lồng chở khách trên sông',
    cavenagh: 'Cầu treo Cavenagh xây năm 1869 bắc qua sông Singapore',
    grandhotel: 'Tòa nhà đá tân cổ điển bên cửa sông (nay là khách sạn)',
    riverwalk: 'Lối đi bộ ven sông rợp cọ vua',
    skyscrapers: 'Cụm cao ốc khu tài chính Raffles Place',
    oldmarket: 'Chợ Lau Pa Sat khung gang bát giác thời thuộc địa có tháp đồng hồ',
    satayrow: 'Phố satay đêm cạnh Lau Pa Sat',
    concerthall: 'Hai mái vòm gai của nhà hát Esplanade bên vịnh',
    helixbridge: 'Cầu đi bộ xoắn kép Helix',
    threetowers: 'Ba tòa tháp đội vườn trên không hình con thuyền bên kia vịnh',
    lotusmuseum: 'Bảo tàng hình hoa sen bên vịnh Marina',
    bigwheel: 'Vòng đu quay khổng lồ bên vịnh',
    lightshow: 'Trình diễn nước và ánh sáng buổi tối trên vịnh Marina',
    glassdomes: 'Hai nhà kính mái vòm Flower Dome và Cloud Forest',
    supertrees: 'Siêu cây Supertree phủ cây sống, sáng đèn buổi tối ở Gardens by the Bay',
    skywalk: 'Đường đi bộ trên không nối giữa các siêu cây',
    orchidlake: 'Vườn lan và hoa nhiệt đới bên hồ',
  },
  route: {
    length: 5600, limit: 50,
    zones: [{ from: 0, limit: 40 }, { from: 1300, limit: 45 }, { from: 2500, limit: 50 }, { from: 3300, limit: 60 }, { from: 4550, limit: 40 }],
    blend: 80,
    segments: [
      {
        at: 0, id: 'katong', name: 'Phố Peranakan Katong', terrain: sgTerrain, ground: SG_GROUND, pavement: 2.4,
        plants: [
          { kind: 'sg_frangipani', every: 37, d: [8.1, 8.3], onPavement: true, scale: [0.7, 0.9], clear: 0.3 },
          { kind: 'sg_palm', every: 53, phase: 20, d: [8.1, 8.3], onPavement: true, scale: [0.85, 1.05], clear: 0.3 },
          { kind: 'sg_raintree', per100: 8, d: [22, 60], scale: [0.7, 1.1] },
        ],
      },
      {
        at: 1300, id: 'river', name: 'Sông Singapore · Boat Quay', terrain: sgTerrain, ground: SG_GROUND, pavement: 3.0,
        plants: [
          { kind: 'sg_raintree', every: 27, d: [9.6, 10], side: 'right', onPavement: true, scale: [0.55, 0.75], clear: 0.3 },
          { kind: 'sg_frangipani', every: 19, d: [9.8, 10.4], side: 'left', scale: [0.7, 1], clear: 0.5 },
          { kind: 'sg_flowers', per100: 14, d: [10, 11], side: 'left' },
        ],
      },
      {
        at: 2500, id: 'cbd', name: 'Khu tài chính · Lau Pa Sat', terrain: sgTerrain, ground: SG_GROUND, pavement: 3.4,
        plants: [
          { kind: 'sg_raintree', every: 24, d: [9.8, 10.2], onPavement: true, scale: [0.6, 0.8], clear: 0.3 },
          { kind: 'sg_heliconia', per100: 12, d: [10.6, 13] },
        ],
      },
      {
        at: 3300, id: 'marina', name: 'Vịnh Marina', terrain: sgTerrain, ground: SG_GROUND, pavement: 3.2,
        plants: [
          { kind: 'sg_palm', every: 17, d: [9.8, 10], side: 'left', scale: [0.85, 1.05], clear: 0.3 },
          { kind: 'sg_raintree', every: 23, d: [10, 11], side: 'right', scale: [0.7, 1], clear: 0.5 },
          { kind: 'sg_flowers', per100: 12, d: [10.6, 11.6], side: 'left' },
          { kind: 'sg_raintree', per100: 12, d: [18, 34], side: 'right', scale: [0.7, 1] },
        ],
      },
      {
        at: 4550, id: 'gardens', name: 'Vườn bên Vịnh', terrain: sgTerrain, ground: SG_GREEN, pavement: 2.4,
        plants: [
          { kind: 'sg_palm', per100: 7, d: [9, 28], scale: [0.8, 1.15] },
          { kind: 'sg_traveller', per100: 3, d: [10, 28], scale: [0.7, 1], face: 'road' },
          { kind: 'sg_raintree', per100: 12, d: [30, 110], side: 'right', scale: [0.7, 1.2] },
          { kind: 'sg_heliconia', per100: 40, d: [8.6, 20], scale: [0.7, 1.4] },
          { kind: 'sg_flowers', per100: 30, d: [8.6, 14] },
        ],
      },
    ],
    events: [
      { at: 80, span: 40, kind: 'shophouses', name: 'Phố Joo Chiat' },
      { at: 280, span: 12, kind: 'kopitiam', name: 'Kopitiam' },
      { at: 500, span: 6, kind: 'flowerbridge', name: 'Cầu hoa giấy' },
      { at: 720, span: 20, kind: 'hindutemple', name: 'Đền Ấn Độ giáo' },
      { at: 940, span: 10, kind: 'durianstall', name: 'Sạp sầu riêng' },
      { at: 1120, span: 30, kind: 'trishaws', name: 'Xích lô ba bánh' },
      { at: 1210, span: 70, kind: 'raintrees', name: 'Vòm me tây' },
      { at: 1400, span: 70, kind: 'boatquay', name: 'Boat Quay' },
      { at: 1620, span: 80, kind: 'bumboats', name: 'Thuyền bumboat' },
      { at: 1850, span: 40, kind: 'cavenagh', name: 'Cầu Cavenagh' },
      { at: 2080, span: 50, kind: 'grandhotel', name: 'Tòa nhà đá bên cửa sông', lead: 500 },
      { at: 2300, span: 60, kind: 'riverwalk', name: 'Lối đi bộ ven sông' },
      { at: 2560, span: 80, kind: 'skyscrapers', name: 'Raffles Place', lead: 500, trail: 300 },
      { at: 2800, span: 40, kind: 'oldmarket', name: 'Chợ Lau Pa Sat' },
      { at: 2980, span: 44, kind: 'satayrow', name: 'Phố satay đêm' },
      { at: 3200, span: 6, kind: 'flowerbridge', name: 'Cầu hoa giấy' },
      { at: 3420, span: 80, kind: 'concerthall', name: 'Nhà hát Esplanade', lead: 500, trail: 200 },
      { at: 3640, span: 40, kind: 'helixbridge', name: 'Cầu xoắn Helix' },
      { at: 3760, span: 200, kind: 'threetowers', name: 'Ba tháp bên vịnh', lead: 900, trail: 600 },
      { at: 3900, span: 60, kind: 'lotusmuseum', name: 'Bảo tàng hoa sen', lead: 600, trail: 300 },
      { at: 4080, span: 100, kind: 'bigwheel', name: 'Vòng đu quay', lead: 500, trail: 600 },
      { at: 4300, span: 80, kind: 'lightshow', name: 'Nhạc nước trên vịnh', lead: 500 },
      { at: 4560, span: 90, kind: 'glassdomes', name: 'Nhà kính mái vòm', lead: 600, trail: 300 },
      { at: 4780, span: 130, kind: 'supertrees', name: 'Rừng siêu cây', lead: 700, trail: 200 },
      { at: 5050, span: 80, kind: 'orchidlake', name: 'Vườn lan bên hồ' },
      { at: 5260, span: 70, kind: 'skywalk', name: 'Đường đi trên không', lead: 600 },
      { at: 5480, span: 60, kind: 'raintrees', name: 'Vòm cây cuối đường' },
    ],
  },
  init: singaporeInit,
};
