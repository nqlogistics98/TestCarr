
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
  flagLine(b, V(-12.8, 2.6, 0), V(-2.4, 5.4, 0), { n: 34, sag: 0.9, colors: FLAGS, size: 0.36 });
  flagLine(b, V(12.8, 2.6, 0), V(2.4, 5.4, 0), { n: 34, sag: 0.9, colors: FLAGS, size: 0.36 });
}

// Gurung hill house: ochre and lime stone walls, carved wooden upper gallery, slate roof
// a roof of split slate: courses of uneven slabs lapping down both slopes, weighted at the ridge
function slateRoof(b, y, z, w, d, rise, r, { over = 0.55, wall } = {}) {
  const hw = w / 2 + over * 0.6, hd = d / 2 + over, k = rise / (d / 2), ye = y - over * k, yt = y + rise;
  const tones = ['#6a6c74', '#5a5d66', '#777680', '#61605f', '#54575f', '#706a64'];
  for (const sg of [1, -1]) {
    const at = (x, t, lift = 0) => V(x * sg, lerp(ye, yt, t) + lift, z + sg * lerp(hd, 0, t));
    const rows = Math.ceil(Math.hypot(hd, yt - ye) / 0.42);
    for (let i = 0; i < rows; i++) {
      let x = -hw - r() * 0.3;
      while (x < hw) {
        const wide = 0.34 + r() * 0.42, x1 = Math.min(hw + 0.06, x + wide), t0 = i / rows - r() * 0.02, t1 = Math.min(1, (i + 1.18) / rows), up = 0.035 + r() * 0.035;
        b.quad(at(x, t0, up), at(x1 - 0.015, t0, up), at(x1 - 0.015, t1, 0.012), at(x, t1, 0.012), `stone${tones[(r() * tones.length) | 0]}`);
        b.quad(at(x, t0, -0.02), at(x1 - 0.015, t0, -0.02), at(x1 - 0.015, t0, up), at(x, t0, up), 'stone#44464c');
        x = x1;
      }
    }
    b.quad(at(hw, 0, -0.06), at(-hw, 0, -0.06), at(-hw, 1, -0.06), at(hw, 1, -0.06), 'wood#4a3426');
  }
  if (wall) {
    b.tri(V(w / 2, y, z + d / 2), V(w / 2, y, z - d / 2), V(w / 2, yt, z), wall);
    b.tri(V(-w / 2, y, z - d / 2), V(-w / 2, y, z + d / 2), V(-w / 2, yt, z), wall);
  }
  for (let x = -hw; x < hw - 0.1; x += 0.62) b.beam(V(x, yt + 0.07, z), V(x + 0.6, yt + 0.07 + r() * 0.05, z), 0.17, `stone${tones[(r() * tones.length) | 0]}`);
}
// a plinth or yard wall faced with single stones, not one smooth block
function stoneFace(b, x0, x1, y0, y1, z, r, tones = ['#8c8478', '#7a7268', '#9a9284', '#6e6860']) {
  b.quad(V(x0, y0, z - 0.03), V(x1, y0, z - 0.03), V(x1, y1, z - 0.03), V(x0, y1, z - 0.03), 'rubble#5e5850');
  const n = Math.max(1, Math.round((y1 - y0) / 0.3)), h = (y1 - y0) / n;
  for (let i = 0; i < n; i++) {
    let x = x0 - r() * 0.3;
    while (x < x1) {
      const a = Math.max(x0, x), c = Math.min(x1, x + 0.35 + r() * 0.5), out = 0.03 + r() * 0.07;
      if (c - a > 0.1) b.box(a + 0.015, y0 + i * h + 0.02, z - 0.03, c - 0.015, y0 + (i + 1) * h - 0.02, z + out, `stone${tones[(r() * tones.length) | 0]}`);
      x = c;
    }
  }
}

function gurungHouse(b, v, r) {
  const W = [8.6, 7.4, 9.4][v], D = 5.6, upper = ['plaster#f0e8d8', 'plaster#f4efe4', 'stone#a8988a'][v];
  const lower = ['plaster#b4562c', 'plaster#a84c28', 'stone#8a7c6e'][v], wood = ['wood#2a4a8a', 'wood#5a3018', 'wood#1f5a5a'][v];
  const yard = D / 2 + 1.5, side0 = v === 1 ? 1 : -1;
  // flagstone terrace on a dry-stone face, with steps down to the lane
  b.box(-W / 2 - 0.3, -1.4, -D / 2 - 0.3, W / 2 + 0.3, 0.3, yard - 0.06, 'stone#7c746a');
  stoneFace(b, -W / 2 - 0.3, -0.75, -0.6, 0.3, yard, r);
  stoneFace(b, 0.75, W / 2 + 0.3, -0.6, 0.3, yard, r);
  for (let i = 0; i < 3; i++) b.box(-0.75, -0.6, yard + i * 0.3 - 0.06, 0.75, 0.1 - i * 0.2, yard + (i + 1) * 0.3 - 0.06, i % 2 ? 'stone#968e82' : 'stone#8a8276');
  for (let x = -W / 2 - 0.3; x < W / 2 + 0.25; x += 0.66) for (let z = D / 2 + 0.05; z < yard - 0.2; z += 0.5) b.box(x + 0.02, 0.3, z + 0.02, Math.min(W / 2 + 0.3, x + 0.64), 0.33 + r() * 0.02, z + 0.48, `stone${['#948c80', '#a49c8e', '#847c72'][(r() * 3) | 0]}`);
  b.box(-W / 2, 0.35, -D / 2, W / 2, 1.5, D / 2, lower, { top: false });
  b.box(-W / 2, 1.5, -D / 2, W / 2, 5.0, D / 2, upper, { top: false });
  // stone quoins up the corners
  for (const x of [-W / 2, W / 2]) for (let y = 0.35; y < 4.8; y += 0.34) { const l = Math.round(y / 0.34) % 2 ? 0.34 : 0.2; b.box(x - (x > 0 ? l : 0.02), y, D / 2 - 0.02, x + (x > 0 ? 0.02 : l), y + 0.3, D / 2 + 0.035, `stone${r() < 0.5 ? '#9a8e80' : '#85796c'}`); }
  b.opening(-0.55, 0.37, 0.55, 2.35, D / 2 + 0.01, 'door#4a2814', { wall: lower, frame: wood, depth: 0.14, sill: false });
  b.box(-0.8, 2.35, D / 2, 0.8, 2.52, D / 2 + 0.1, wood);
  for (const x of [-W / 2 + 0.7, W / 2 - 1.7]) { b.opening(x, 1.2, x + 1.0, 2.25, D / 2 + 0.01, 'window', { wall: upper, frame: wood, depth: 0.12 }); b.box(x - 0.16, 2.25, D / 2, x + 1.16, 2.37, D / 2 + 0.09, wood); }
  for (let x = -W / 2 + 0.5; x < W / 2 - 1; x += 1.55) b.opening(x, 3.35, x + 0.95, 4.5, D / 2 + 0.01, `shutters${['#2a5a9a', '#6a3a1c', '#1f6a5a'][v]}`, { wall: upper, frame: wood, depth: 0.1 });
  // timber gallery with carved brackets
  b.box(-W / 2, 2.78, D / 2, W / 2, 2.92, D / 2 + 0.85, wood, { bottom: true });
  b.railing(V(-W / 2, 2.92, D / 2 + 0.8), V(W / 2, 2.92, D / 2 + 0.8), 0.8, wood, { gap: 0.2 });
  for (let x = -W / 2 + 0.1; x <= W / 2; x += (W - 0.2) / 4) { b.beam(V(x, 0.35, D / 2 + 0.8), V(x, 4.95, D / 2 + 0.8), 0.13, wood); for (const s of [-1, 1]) b.beam(V(x + s * 0.32, 2.78, D / 2 + 0.8), V(x, 2.42, D / 2 + 0.8), 0.07, wood); }
  slateRoof(b, 5.0, 0.25, W + 0.3, D + 1.5, 1.9, r, { wall: upper });
  // the end walls have their own carved windows and a stack of firewood
  for (const side of [-1, 1]) {
    b.at(side * (W / 2 + 0.012), 0, 0, side * HALF_PI, () => { for (const x of [-2.0, 0.9]) { b.opening(x, 3.35, x + 1.0, 4.5, 0, `shutters${['#2a5a9a', '#6a3a1c', '#1f6a5a'][v]}`, { wall: upper, frame: wood, depth: 0.04 }); b.opening(x, 1.75, x + 1.0, 2.6, 0, 'window', { wall: upper, frame: wood, depth: 0.04 }); } });
    if (side === side0) continue;
    for (let i = 0; i < 22; i++) b.at(side * (W / 2 + 0.3), 0.5 + Math.floor(i / 11) * 0.24, -1.8 + (i % 11) * 0.3 + r() * 0.05, 0, () => tube(b, [V(-0.28, 0, 0), V(0.28, 0, 0)], [0.1, 0.09], `bark${i % 3 ? '#8a6a48' : '#a8845c'}`, { seg: 6 }));
  }
  // a low stone byre under its own slate against one end
  b.at(side0 * (W / 2 + 1.25), 0, -0.6, 0, () => {
    b.box(-1.25, -1, -1.7, 1.25, 2.1, 1.5, 'stone#8a7e70', { top: false });
    b.opening(-0.45, 0.1, 0.45, 1.75, 1.51, 'door#3a2414', { wall: 'stone#8a7e70', frame: wood, depth: 0.14, sill: false });
    slateRoof(b, 2.1, -0.1, 2.5, 3.2, 0.8, r, { over: 0.4, wall: 'stone#8a7e70' });
  });
  // maize cobs drying under the gallery, marigold garlands for Tihar, pots and a doko by the door
  for (let i = 0; i < 26; i++) ball(b, -W / 2 + 0.3 + i * 0.11, 2.55 - (i % 3) * 0.14, D / 2 + 0.3, 0.05, 0.13, 0.05, `paint${i % 4 ? '#e8b020' : '#c8761c'}`, { seg: 5, rings: 3 });
  for (let i = 0; i <= 20; i++) ball(b, -1.0 + i * 0.1, 2.62 - Math.sin((i / 20) * Math.PI) * 0.22, D / 2 + 0.1, 0.06, 0.06, 0.06, `leaf${i % 5 ? '#f08a0a' : '#f8d018'}`, { seg: 5, rings: 3 });
  pot(b, W / 4, 0.33, D / 2 + 0.5, 1.2, '#9a5a30'); pot(b, W / 4 + 0.55, 0.33, D / 2 + 0.75, 0.9, '#b0703a');
  turned(b, -W / 4, 0.33, D / 2 + 0.55, [[0.13, 0], [0.24, 0.3], [0.34, 0.68], [0.36, 0.72]], 'thatch#a57e48', { seg: 10 });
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
}

// chautari: the stone resting platform built round a pipal for walkers and their loads
function chautari(b) {
  b.box(-3.2, -1, -2.2, 3.2, 0.55, 2.2, 'stone#8a8074').box(-3.3, 0.55, -2.3, 3.3, 0.68, 2.3, 'stone#a49a8c');
  b.box(-2.0, 0.68, -1.4, 2.0, 1.15, 0.9, 'stone#8a8074').box(-2.1, 1.15, -1.5, 2.1, 1.26, 1.0, 'stone#a49a8c');
  const r = rng(12);
  tube(b, [V(0, 0.8, -0.3), V(0.2, 2.6, -0.4), V(-0.1, 4.2, -0.3)], [0.85, 0.55, 0.42], 'bark#7a7060', { seg: 11 });
  for (const [x, y, z] of [[-3, 6.2, -0.4], [2.8, 6.6, -1], [0, 7.8, 0.3], [-1.4, 6.8, 1.4], [1.8, 5.6, 1.2], [-0.3, 6.4, -2.2]]) {
    tube(b, [V(0, 3.8, -0.3), V(x * 0.55, y * 0.82, z * 0.55), V(x, y, z)], [0.3, 0.14, 0.05], 'bark#7a7060', { seg: 6 });
    ball(b, x, y + 0.2, z, 1.35, 0.8, 1.35, 'leaf#3a5c20', { seg: 9, rings: 5 });
    tuftCloud(b, r, V(x, y + 0.2, z), 2.4, 1.5, 2.4, 320, 0.46, ['leaf#3f6e24', 'leaf#55862c', 'leaf#6a9a30'], 0.5);
  }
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
}

function nepalSigns(kit) {
  const s = boards(kit);
  return {
    shops: [s('ट्रेकिङ सामान', 'TREKKING GEAR', '#1c4a7a'), s('मःमः घर', 'MOMO & THUKPA', '#8a2418'), s('पश्मिना', 'WOOL & PASHMINA', '#4a2a5a'), s('चिया पसल', 'MILK TEA', '#2a5a2a')],
    momo: s('मःमः', 'MOMO', '#8a2418', '#ffe9a8', 2.2), tea: s('चिया घर', 'ANNAPURNA TEA HOUSE', '#1c5a4a', '#fff2cc', 3.4), boat: s('डुङ्गा सेवा', 'BOAT HIRE', '#10513a', '#ffffff'),
    school: s('जन विकास माध्यमिक विद्यालय', 'JANA BIKAS SCHOOL', '#1a4a8a', '#ffffff', 4.6),
  };
}

async function nepalInit(assets, kit) {
  const { parts, make, small, lod } = partsFor(kit, 'np');
  const sg = nepalSigns(kit);
  for (let v = 0; v < 3; v++) make(`house${v}`, (b) => gurungHouse(b, v, rng(40 + v)));
  for (let v = 0; v < 4; v++) make(`shop${v}`, (b) => lakeShop(b, v, sg.shops[v], rng(50 + v)));
  lod('banana', (b) => banana(b, rng(31)), (b) => banana(b, rng(31), 1));
  small('rice', (b) => riceTuft(b, rng(32), { stem: 'leaf#a07c24', heads: ['leaf#d89c1c', 'leaf#c48a14', 'leaf#e0ac30'], h: 0.62, n: 18 }));
  small('marigold', (b) => flowerTuft(b, rng(33), { heads: ['leaf#f28a0a', 'leaf#f8b018'], h: 0.5, n: 14, size: 0.1 }));
  await kit.breathe();
  make('boat0', (b) => doonga(b, { hull: '#1f6ab0', stripe: '#e8c030', seed: 3 }));
  make('boat1', (b) => doonga(b, { hull: '#c22a2a', stripe: '#f2f0e8', people: 3, seed: 5 }));
  make('boat2', (b) => doonga(b, { hull: '#e8b018', stripe: '#1f6a4a', people: 1, seed: 7 }));
  make('moored', (b) => { const tones = [['#1f6ab0', '#e8c030'], ['#c22a2a', '#f2f0e8'], ['#e8b018', '#1f6a4a'], ['#2a8a5a', '#e8c030'], ['#1f6ab0', '#f2f0e8']]; tones.forEach(([h, s], i) => b.at(-4 + i * 2, 0, (i % 2) * 0.4, HALF_PI + 0.06 * (i - 2), () => doonga(b, { hull: h, stripe: s, people: 0 }))); });
  make('wall', (b) => {
    const r = rng(95);
    for (let k = 0; k < 4; k++) for (let x = -3; x < 2.9; ) {
      const w = Math.min(0.24 + r() * 0.42, 3 - x), h = 0.17 + r() * 0.04, y = k * 0.19;
      b.box(x + 0.012, y, -0.22 + r() * 0.06, x + w - 0.012, y + h, 0.2 + r() * 0.06, `stone${pick(r, ['#8c857a', '#9c968a', '#77716a', '#a8a092', '#6c6a62'])}`);
      x += w;
    }
    for (let i = 0; i < 26; i++) ball(b, -3 + r() * 6, 0.77 + r() * 0.04, (r() - 0.5) * 0.3, 0.12 + r() * 0.1, 0.06, 0.11, `leaf${pick(r, ['#4a6a2a', '#5a7a30', '#6a6a58'])}`, { seg: 5, rings: 3 });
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
  make('straws', (b) => { const r = rng(21); straw(b, r, -2.5, 0, 1.05); straw(b, r, 1.2, -1.6, 0.9); straw(b, r, 3.8, 0.8, 0.75); });
  make('harvest', (b) => {
    // threshing: sheaves swung down on a stone
    b.box(1.4, -0.2, 1.3, 2.4, 0.45, 2.2, 'stone#8a8478');
    for (let k = 0; k < 40; k++) b.blade(V(1.25, 1.2, 1.9), V(1.28, 1.2, 1.9), V(1.9 + Math.cos(k) * 0.25, 0.7 + Math.sin(k * 2) * 0.2, 1.8 + Math.sin(k) * 0.3), 'thatch#d8b848');
    for (let i = 0; i < 30; i++) { const a = i * 2.4; ball(b, 2.4 + Math.cos(a) * 0.8 * (i / 30), 0.08, 2.6 + Math.sin(a) * 0.6 * (i / 30), 0.14, 0.07, 0.14, 'thatch#e8c040', { seg: 5, rings: 3 }); }
    for (let i = 0; i < 10; i++) { const x = -4.4 + i * 0.5; for (let k = 0; k < 12; k++) b.blade(V(x, 0.1, -3), V(x + 0.03, 0.1, -3), V(x + Math.cos(k) * 0.16, 0.62, -2.6 + Math.sin(k) * 0.16), 'thatch#c8a838'); }
  });
  make('porters', (b) => {
    // the porters' resting wall: loaded dokos set down with their head straps, sticks leaning by
    const r = rng(42);
    stoneFace(b, -3.2, 3.2, -0.2, 0.85, 0.2, r);
    b.box(-3.25, -0.3, -0.55, 3.25, 0.86, 0.18, 'stone#80786c');
    for (let x = -3.2; x < 3.1; x += 0.6) b.box(x, 0.86, -0.6, x + 0.56, 0.97, 0.3, `stone${r() < 0.5 ? '#9a9488' : '#8c867a'}`);
    [[-2.2, 0.55, 0], [-0.4, 0.62, 1], [1.7, 0.5, 2]].forEach(([x, z, load]) => {
      turned(b, x, 0, z, [[0.14, 0], [0.24, 0.3], [0.36, 0.76], [0.38, 0.8]], 'thatch#a57e48', { seg: 14 });
      for (let k = 0; k < 6; k++) b.beam(V(x + Math.sin(k) * 0.15, 0.02, z + Math.cos(k) * 0.15), V(x + Math.sin(k) * 0.37, 0.8, z + Math.cos(k) * 0.37), 0.02, 'wood#7a5a30');
      if (load === 1) for (let k = 0; k < 16; k++) b.beam(V(x + (r() - 0.5) * 0.36, 0.72, z + (r() - 0.5) * 0.36), V(x + (r() - 0.5) * 0.66, 1.25 + r() * 0.45, z + (r() - 0.5) * 0.66), 0.045, `bark${r() < 0.5 ? '#8a6a48' : '#6a5038'}`);
      else for (let k = 0; k < 70; k++) { const p = V(x + (r() - 0.5) * 0.5, 0.75 + r() * 0.2, z + (r() - 0.5) * 0.5); leaf(b, p, V(r() - 0.5, 0.2 + r() * 0.7, r() - 0.5).normalize().multiplyScalar(0.34), 0.12, load ? 'leaf#a89a44' : r() < 0.5 ? 'leaf#4a7a2a' : 'leaf#6a9436'); }
      b.beam(V(x - 0.34, 0.76, z + 0.1), V(x, 0.04, z + 0.55), 0.03, 'fabric#6a3a28'); b.beam(V(x, 0.04, z + 0.55), V(x + 0.34, 0.76, z + 0.1), 0.03, 'fabric#6a3a28');
    });
    for (const x of [-1.3, 0.8, 2.6]) b.beam(V(x, 0, 0.75), V(x + 0.15, 1.15, 0.36), 0.035, 'wood#6a4a2c');
  });
  make('mules', (b) => {
    for (let i = 0; i < 4; i++) {
      const x = -4.2 + i * 2.6;
      beast(b, 'mule', { x, z: (i % 2) * 0.3, ry: HALF_PI, pose: 'walk', coat: ['#4a3326', '#6a4a30', '#8a7a6a', '#2e2420'][i], seed: 45 + i, cloth: '#8a2a2a', cloth2: '#1f5a6a' });
      for (const s of [-1, 1]) ball(b, x - 0.1, 1.2, s * 0.42 + (i % 2) * 0.3, 0.34, 0.3, 0.19, 'fabric#b59a6a', { seg: 8, rings: 5 });
      for (let k = 0; k < 8; k++) b.blade(V(x + 0.95, 1.85, (i % 2) * 0.3), V(x + 1.05, 1.85, (i % 2) * 0.3), V(x + 1.0 + Math.cos(k) * 0.14, 2.25, (i % 2) * 0.3 + Math.sin(k) * 0.14), 'fabric#c8242a');
      ball(b, x + 0.78, 0.92, (i % 2) * 0.3, 0.07, 0.09, 0.07, 'metal#c8a040', { seg: 6, rings: 4 });
    }
  });
  make('buffalo', (b) => {
    beast(b, 'buffalo', { x: -0.5, ry: 1.2, seed: 50 }); beast(b, 'buffalo', { x: 2.8, z: -1.0, ry: -0.6, s: 0.72, seed: 51 });
    for (let i = 0; i < 60; i++) { const a = i * 2.4, rr = 0.8 * Math.sqrt(i / 60); b.blade(V(-2.4 + Math.cos(a) * rr, 0, Math.sin(a) * rr), V(-2.36 + Math.cos(a) * rr, 0, Math.sin(a) * rr), V(-2.4 + Math.cos(a) * rr * 1.4, 0.35 + (i % 4) * 0.07, Math.sin(a) * rr * 1.4), 'leaf#6a8a2a'); }
  });
  make('goats', (b) => {
    const r = rng(53);
    for (let i = 0; i < 7; i++) beast(b, 'goat', { x: -3.4 + i * 1.1 + r() * 0.4, z: (r() - 0.5) * 2, ry: r() * TAU, coat: pick(r, ['#3a332e', '#8a6a4a', '#e0d8c8', '#2a2420']), pose: i % 3 === 0 ? 'walk' : 'stand', seed: 54 + i });
    b.beam(V(4.4, 0.9, 0.5), V(3.9, 1.7, 0.9), 0.03, 'wood#8a6a40');
  });
  make('yaks', (b) => { beast(b, 'yak', { x: -2.4, ry: 1.1, seed: 62, cloth: '#a8242a', cloth2: '#e8a81a' }); beast(b, 'yak', { x: 1.4, z: -1.6, ry: -0.5, coat: '#4a3a30', seed: 63 }); beast(b, 'yak', { x: 3.8, z: 0.8, ry: 2.5, coat: '#1c1614', s: 0.9, seed: 64 }); });
  make('momo', (b) => {
    b.box(-1.4, 0, -0.55, 1.4, 0.9, 0.35, 'wood#5a3a5a'); b.box(-1.45, 0.9, -0.6, 1.45, 0.96, 0.4, 'metal#b9bcc0');
    for (let k = 0; k < 4; k++) turned(b, -0.6, 0.96 + k * 0.17, -0.1, [[0.34, 0], [0.34, 0.14], [0.37, 0.16]], 'metal#c4c8cc', { seg: 16 });
    turned(b, -0.6, 1.64, -0.1, [[0.37, 0], [0.2, 0.12], [0.04, 0.15], [0.05, 0.2]], 'metal#c4c8cc', { seg: 16 });
    b.cyl(0.45, 0.96, -0.1, 0.34, 0.34, 0.03, 'metal#d0d4d8', { seg: 16 });
    for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU; ball(b, 0.45 + Math.cos(a) * 0.22, 1.04, -0.1 + Math.sin(a) * 0.22, 0.07, 0.065, 0.07, 'paint#e8dcc0', { seg: 7, rings: 4 }); }
    for (const x of [-1.55, 1.55]) b.beam(V(x, 0, -1.0), V(x, 2.5, -1.0), 0.07, 'wood#5a3a22');
    awning(b, -1.8, 1.8, 2.55, -1.05, 1.8, 'fabric#1f5a8a', { drop: 0.34 });
    b.sign(sg.momo, 0, 2.9, -0.95, { width: 2.2 });
  });
  make('school', (b) => {
    // the gate of the village school, its wall painted blue and white
    for (const x of [-1.9, 1.9]) { b.box(x - 0.3, -0.3, -0.3, x + 0.3, 2.9, 0.3, 'brick#b0603c'); b.box(x - 0.38, 2.9, -0.38, x + 0.38, 3.08, 0.38, 'concrete#d8d0c0'); }
    for (let x = -1.55; x <= 1.56; x += 0.155) b.beam(V(x, 0.12, 0.02), V(x, 1.9 + 0.25 * Math.cos(x), 0.02), 0.035, 'metal#1f5a9a');
    for (const y of [0.3, 1.6]) b.beam(V(-1.6, y, 0.02), V(1.6, y, 0.02), 0.06, 'metal#1f5a9a');
    b.sign(sg.school, 0, 3.25, 0.05, { width: 4.6 });
    for (const side of [-1, 1]) { b.box(side * 2.2 - (side < 0 ? 3.6 : 0), -0.4, -0.18, side * 2.2 + (side > 0 ? 3.6 : 0), 0.65, 0.18, 'plaster#2a6aa8'); b.box(side * 2.2 - (side < 0 ? 3.6 : 0), 0.65, -0.2, side * 2.2 + (side > 0 ? 3.6 : 0), 1.45, 0.2, 'plaster#eee8dc'); }
  });
  make('tikadog', (b) => {
    // Kukur Tihar: the day the dogs are thanked with a garland and a red tika
    beast(b, 'dog', { x: 0, ry: 0.5, seed: 77 }); beast(b, 'dog', { x: 1.5, z: 0.5, ry: -0.7, coat: '#2e2620', pose: 'lie', seed: 78 });
    for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; ball(b, Math.sin(0.5) * 0.3 + Math.cos(a) * 0.13, 0.5 + Math.sin(a) * 0.09, Math.cos(0.5) * 0.3 - Math.cos(a) * 0.07, 0.04, 0.04, 0.04, 'leaf#f8a010', { seg: 5, rings: 3 }); }
    ball(b, Math.sin(0.5) * 0.52, 0.7, Math.cos(0.5) * 0.52, 0.025, 0.025, 0.025, 'paint#e8142a', { seg: 5, rings: 3 });
  });
  make('weaver', (b) => {
    // Tibetan carpet loom in the settlement by the road
    for (const x of [-1.6, 1.6]) b.beam(V(x, 0, 0), V(x, 2.3, 0), 0.13, 'wood#6a4428');
    for (const y of [0.35, 2.2]) b.beam(V(-1.7, y, 0), V(1.7, y, 0), 0.12, 'wood#6a4428');
    for (let i = 0; i <= 40; i++) b.beam(V(-1.45 + i * 0.0725, 0.35, 0), V(-1.45 + i * 0.0725, 2.2, 0), 0.012, 'fabric#e8e0c8');
    grid(b, 40, 14, (i, j) => V(-1.45 + i * 0.0725, 0.4 + j * 0.075, 0.03), 'fabric', { color: (i, j) => col((i + j) % 9 === 0 || j === 0 || j === 14 || Math.abs(i - 20) + Math.abs(j - 7) * 2 === 8 ? '#e8c060' : Math.abs(i - 20) + Math.abs(j - 7) * 2 < 8 ? '#1c3a6a' : '#8a1c24') });
    for (let i = 0; i < 6; i++) ball(b, 2.1 + (i % 2) * 0.3, 0.18 + Math.floor(i / 2) * 0.24, 0.6, 0.17, 0.13, 0.17, `fabric${FLAGS[i % 5]}`, { seg: 7, rings: 4 });
    b.quad(V(-2.4, 2.45, 1.4), V(2.4, 2.45, 1.4), V(2.4, 2.85, -0.5), V(-2.4, 2.85, -0.5), 'metal#8a7a6a', { double: true });
    for (const x of [-2.2, 2.2]) b.beam(V(x, 0, 1.3), V(x, 2.46, 1.3), 0.08, 'wood#6a4428');
  });
  make('fishers', (b) => {
    for (let i = 0; i < 3; i++) { b.at(i * 3.2 - 3, 0, (i % 2) * 0.7, 0, () => { b.box(-0.45, -0.6, -0.4, 0.45, 0.15, 0.4, 'stone#7c746a'); b.beam(V(-0.3, i === 1 ? 0.95 : 1.25, 0), V(-3.1, 2.5, 0.3), 0.03, 'wood#a98a52'); b.beam(V(-3.1, 2.5, 0.3), V(-3.6, -0.6, 0.35), 0.006, 'fabric#d8d8d8'); }); }
  });
  make('boathouse', (b) => {
    for (let i = 0; i < 4; i++) b.beam(V(-2.4 + i * 1.6, -1.2, 0.8), V(-2.4 + i * 1.6, 0.25, 0.8), 0.16, 'wood#5a4630');
    b.box(-2.8, 0.18, -0.9, 2.8, 0.3, 1.0, 'wood#8a6e48', { bottom: true });
    for (const x of [-2.4, 2.4]) b.beam(V(x, 0.3, -0.7), V(x, 2.6, -0.7), 0.09, 'wood#6a4428');
    b.sign(sg.boat, 0, 2.35, -0.65, { width: 3.4 });
    for (let i = 0; i < 6; i++) b.beam(V(-2.2 + i * 0.2, 0.3, -0.6), V(-2.0 + i * 0.22, 2.0, -0.75), 0.05, 'wood#c8a868');
    for (let i = 0; i < 10; i++) b.box(1.0 + (i % 5) * 0.28, 0.3 + Math.floor(i / 5) * 0.2, -0.6, 1.24 + (i % 5) * 0.28, 0.48 + Math.floor(i / 5) * 0.2, -0.2, `fabric${i % 2 ? '#e8641a' : '#f0901a'}`);
  });
  make('teahouse', (b) => {
    gurungHouse(b, 1, rng(89));
    b.sign(sg.tea, 0, 2.62, 4.0, { width: 4.2 });
    for (const x of [-2.6, 2.6]) { b.box(x - 0.8, 0.72, 4.6, x + 0.8, 0.8, 5.5, 'wood#8a5a32'); b.box(x - 0.08, 0, 4.95, x + 0.08, 0.72, 5.1, 'wood#5a3a22'); }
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
        if (f.rnd() < 0.7 && f.free(at, d, 6.6)) { f.put(`np_house${(f.rnd() * 3) | 0}`, at, d, { face: 'road', rot: (f.rnd() - 0.5) * 0.7, scale: [0.85 + f.rnd() * 0.25, 0.86 + f.rnd() * 0.24, 1], y: Math.max(f.roadY(at) - 0.4, f.groundY(at, d) - 0.1) }); f.reserve(at - 5.5, at + 5.5, d - 4.5, d + 5); }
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
      const peaks = [[-158, 290, 30], [-133, 370, 27], [-118, 320, 20], [-98, 455, 15], [-93.5, 425, 9], [-70, 350, 24], [-55, 380, 26], [-36, 310, 28]];
      const wall = (x, z, th, t) => {
        const az = Math.atan2(z, x) / b.DEG;
        let h = 0;
        for (const [a, H, w] of peaks) {
          const u = Math.abs(((az - a + 540) % 360) - 180) / w;
          if (u < 1) h = Math.max(h, H * Math.pow(1 - u, 1.1));
        }
        // one unbroken range under the summits, its long ridges holding snow from end to end
        const base = 225 * smooth(0, 0.35, 1 - Math.abs(((az + 100 + 540) % 360) - 180) / 105);
        const rough = 0.8 + 0.34 * b.ridged(x / 190, z / 190) + 0.12 * b.ridged(x / 55, z / 55);
        return b.crest(t, x, z) * Math.max(h, base * (0.72 + 0.56 * b.ridged(x / 260 + 4, z / 260))) * rough;
      };
      b.range({ r0: 1750, r1: 2500, na: 1080, nr: 34, height: wall }, { rock: '#4c5262', rock2: '#676a76', snow: '#f4f6fc', snowLine: 205, snowAmt: 1, streak: 0.8, haze: 0.3, bump: 1.3, mist: 0.6 }, -34);
      for (const [r0, r1, h, haze, order, seed] of [[900, 1150, 110, 0.26, -22, 2], [1200, 1500, 170, 0.44, -26, 7]]) {
        b.range({ r0, r1, na: 720, nr: 18, height: (x, z, th, t) => b.crest(t, x, z) * b.sunGap(th, 0.3) * h * (0.35 + 0.7 * b.ridged(x / 240 + seed, z / 240) + 0.2 * b.fbm(x / 80, z / 80)) },
          { rock: '#28361f', rock2: '#3a4a2a', veg: '#1c3a18', vegLine: 600, vegAmt: 1, haze: haze * 0.85, bump: 1.4, mist: 0.2 }, order);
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
    porters: 'Giỏ doko và dây đai trán đặt trên bờ đá nghỉ, cách gùi hàng truyền thống',
    mules: 'Đoàn la thồ hàng đeo chuông trên đường Annapurna',
    goats: 'Đàn dê mùa Dashain trên đường làng',
    bridge: 'Cầu treo cáp thép bắc qua sông Modi, lối đi chính giữa các làng',
    waterfall: 'Thác đổ từ vách núi sau mùa mưa',
    school: 'Trường làng tường sơn xanh trắng, cổng sắt, biển tiếng Nepal',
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
      { at: 1580, span: 10, kind: 'porters', name: 'Bờ đá nghỉ của người gùi doko', clear: [[-7, -3]] },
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
      { at: 3550, span: 10, kind: 'porters', name: 'Giỏ doko bên đường', clear: [[-7, -3]] },
      { at: 3720, span: 10, kind: 'mules', name: 'Chuông la leng keng', clear: [3, 7] },
      { at: 3900, span: 10, kind: 'mani', name: 'Kinh luân cửa làng', clear: [2, 9] },
      { at: 4060, span: 8, kind: 'school', name: 'Cổng trường làng', clear: [3, 6] },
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
