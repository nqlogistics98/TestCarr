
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

// painted terrace house of Balat with its jutting cumba
function balatHouse(b, v, sign, r) {
  const tone = ['#c8584a', '#e0a83a', '#4a8a8a', '#e8d8b0', '#8a5a8a', '#6a9a5a'][v], W = 6, floors = 3 + (v % 2);
  const wall = `plaster${tone}`, trim = v === 3 ? 'paint#8a5a40' : 'paint#f4ecdc';
  b.box(-3, -1.5, -3.4, 3, 0.45, 2.4, 'stone#a09280');
  b.box(-3, 0.45, -3.4, 3, 3.4, 2.4, v % 3 === 0 ? 'stone#c8b498' : wall, { top: false });
  b.opening(-2.4, 0.47, -1.3, 2.7, 2.41, `door${['#3a5a4a', '#6a2a1c', '#2a4a6a'][v % 3]}`, { wall, frame: trim, depth: 0.16, sill: false });
  if (sign) { b.quad(V(-0.6, 0.55, 2.43), V(2.7, 0.55, 2.43), V(2.7, 2.6, 2.43), V(-0.6, 2.6, 2.43), 'shop'); b.sign(sign, 1.05, 2.98, 2.5, { width: 3.2 }); }
  else for (const x of [-0.5, 1.3]) b.opening(x, 1.3, x + 1.1, 2.7, 2.41, 'lattice#3a2a1c', { wall, frame: trim });
  const H = 3.4 + (floors - 1) * 3;
  b.box(-3, 3.4, -3.4, 3, H, 2.4, wall, { top: false });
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
  b.at(x, y, z, ry, () => {
    const c = `fabric${coat}`;
    if (lie) { ball(b, 0, 0.11, 0, 0.13, 0.11, 0.24, c, { seg: 9, rings: 6 }); ball(b, 0.02, 0.18, 0.24, 0.085, 0.08, 0.08, c, { seg: 9, rings: 6 }); }
    else { ball(b, 0, 0.17, -0.04, 0.11, 0.15, 0.15, c, { seg: 9, rings: 6 }); ball(b, 0, 0.3, 0.05, 0.08, 0.11, 0.08, c, { seg: 8, rings: 5 }); ball(b, 0, 0.43, 0.09, 0.085, 0.08, 0.075, c, { seg: 9, rings: 6 }); for (const s of [-1, 1]) limb(b, [V(s * 0.05, 0.24, 0.1), V(s * 0.05, 0.02, 0.12)], [0.032, 0.026], c); }
    const hy = lie ? 0.18 : 0.43, hz = lie ? 0.24 : 0.09;
    for (const s of [-1, 1]) { b.tri(V(s * 0.08, hy + 0.04, hz), V(s * 0.025, hy + 0.06, hz), V(s * 0.065, hy + 0.14, hz), c); ball(b, s * 0.033, hy + 0.012, hz + 0.07, 0.013, 0.011, 0.008, 'paint#b8a020', { seg: 5, rings: 3 }); }
    tube(b, [V(0, 0.07, -0.18), V(0.14, 0.03, -0.24), V(0.22, 0.05, -0.08), V(0.18, 0.09, 0.05)], [0.035, 0.03, 0.028, 0.02], c, { seg: 5 });
  });
}

function istanbulSigns(kit) {
  const s = boards(kit);
  return {
    shops: [s('BAKKAL', null, '#1c4a7a'), s('KAHVE DÜNYASI', null, '#4a2a14'), s('FIRIN · SİMİT', null, '#8a4a10'), s('ANTİKA', null, '#2a4a3a')],
    simit: s('SİMİT', null, '#a8141e', '#fff6dc', 1.6), chestnut: s('KESTANE KEBAP', null, '#7a2a10'), flowers: s('ÇİÇEK', null, '#1c5a3a'), spice: s('BAHARAT · LOKUM', 'MISIR ÇARŞISI', '#6a1420'),
    lamps: s('MOZAİK LAMBA', null, '#1c2a5a'), fish: s('BALIK EKMEK', null, '#10406a', '#ffe28a'), pier: s('İSKELE', 'ORTAKÖY', '#10513a', '#ffffff'), tram: s('NOSTALJİK TRAMVAY', null, '#8a1418'),
  };
}

async function istanbulInit(assets, kit) {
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
      b.skyline({ seed: 11, count: 420, height: [8, 22], width: [8, 18], colours: ['#d8c0a8', '#c89078', '#e8dcc8', '#b87860', '#d0d0c8'], haze: 0.45, near: 880, depth: 300, spread: 2.9 });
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
