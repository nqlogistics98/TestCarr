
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
