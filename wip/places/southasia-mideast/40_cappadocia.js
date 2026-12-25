
/* ====================================================================================
   CAPPADOCIA: Goreme among its fairy chimneys, balloons rising at dawn, the capped cones of
   Pasabag, the potters of Avanos on the red river, and Uchisar's castle rock.
   ==================================================================================== */
const TUFF = ['#d4c2a6', '#dfd0b4', '#c6ae92', '#d9c9ac', '#bca088', '#e5dac2'];
const tuffColor = (seed, height) => bands(TUFF, height, 1.4, seed);

// a tuff cone with its grooves, sometimes wearing the dark basalt hat that made it
function chimney(b, x, z, h, r, { cap = true, seed = 1, seg = 18, rings = 12, lean = 0, holes = 0, y = 0 } = {}) {
  const profile = cap
    ? (t) => (t < 0.12 ? 1.35 - t * 2.2 : t < 0.78 ? lerp(1.08, 0.46, (t - 0.12) / 0.66) : t < 0.9 ? lerp(0.46, 0.34, (t - 0.78) / 0.12) : lerp(0.34, 0.28, (t - 0.9) / 0.1))
    : (t) => (t < 0.1 ? 1.35 - t * 2.5 : Math.max(0.04, Math.pow(1 - (t - 0.1) / 0.9, 0.82) * 1.1));
  // the cone: never round, scored by rain gullies from the shoulder down, ringed where harder beds jut
  const H = h + 0.8, oval = 0.82 + 0.36 * hash(seed * 5.7), turn = hash(seed * 2.3) * TAU, gullies = 7 + Math.floor(hash(seed * 9.1) * 6);
  const beds = [0.2 + 0.1 * hash(seed + 1.2), 0.45 + 0.12 * hash(seed + 4.4), 0.68 + 0.08 * hash(seed + 8.8)];
  grid(b, Math.round(seg * 1.7), Math.round(rings * 1.5), (i, j) => {
    const nu = Math.round(seg * 1.7), nv = Math.round(rings * 1.5), t = j / nv, a = (i / nu) * TAU, sa = Math.sin(a), ca = Math.cos(a);
    let k = profile(t) * (1 + 0.14 * fbm(sa * 1.9 + seed * 3.1, ca * 1.9 + t * h / 6) + 0.05 * fbm(sa * 7 + seed, ca * 7 + t * h / 1.6));
    const cut = Math.pow(Math.abs(Math.sin(a * gullies / 2 + 2.6 * fbm(sa * 2 + seed, ca * 2 - seed))), 0.3);
    k *= 1 - 0.11 * (1 - cut) * smooth(0.05, 0.2, t) * (1 - smooth(0.7, 0.96, t));
    for (const L of beds) k *= 1 + 0.045 * smooth(L - 0.015, L, t) * (1 - smooth(L + 0.015, L + 0.1, t));
    const wide = 1 + (oval - 1) * Math.cos((a - turn) * 2);
    const bend = 0.05 * r * fbm(seed * 1.7, t * 3.2) * smooth(0.1, 0.6, t);
    return V(x + sa * r * k * wide + lean * t * t * h + bend * 4, y - 0.8 + t * H + (j && j < nv ? 0.25 * fbm(sa * 4 + t * 5, ca * 4 + seed) : 0), z + ca * r * k * wide + bend * 2);
  }, 'plaster', { wrap: true, color: tuffColor(seed, 2.6) });
  const tx = x + lean * h;
  // the dark basalt that sheltered it: one broken boulder, sitting askew
  if (cap) {
    const cr = r * (0.5 + 0.16 * hash(seed * 3.9)), sq = 0.75 + 0.5 * hash(seed * 6.1), tip = 0.18 * (hash(seed * 4.3) - 0.5);
    grid(b, 11, 6, (i, j) => {
      const t = j / 6, a = (i / 11) * TAU, lump = 1 + 0.42 * fbm(Math.sin(a) * 2.4 + seed, Math.cos(a) * 2.4 + t * 3);
      const k = (j === 0 ? 0.55 : j === 6 ? 0.03 : 0.72 + 0.45 * Math.sin(Math.PI * Math.min(1, t * 0.82 + 0.12))) * lump;
      const lx = Math.sin(a) * cr * k * sq, ly = t * cr * 1.15 * (1 + 0.25 * fbm(a, seed));
      return V(tx + lx, y + h - 0.45 + ly + lx * tip, z + Math.cos(a) * cr * k / sq);
    }, 'rock', { wrap: true, color: bands(['#6e5a4c', '#85705f', '#5e4c40'], 0.6, 0.3, seed) });
  }
  // cave doors and pigeon windows cut into the face towards +z
  const rr = rng(seed * 9 + 2);
  for (let i = 0; i < holes; i++) {
    const t = i === 0 ? 0.06 : 0.2 + rr() * 0.42, yy = y + t * h, k = profile(t) * r * 0.97, a = (rr() - 0.5) * 1.1;
    b.at(x + Math.sin(a) * k + lean * t * t * h, yy, z + Math.cos(a) * k, a, () => {
      const w = i === 0 ? 1.2 : 0.42 + rr() * 0.3, hh = i === 0 ? 2.0 : 0.6 + rr() * 0.35;
      archBay(b, { x0: -w / 2 - 0.22, x1: w / 2 + 0.22, y0: -0.15, y1: hh + 0.3, z: 0.14, type: 'round', w, sill: 0, apex: hh, depth: 0.42, wall: 'stone#d8bc94', fill: i === 0 ? 'door#5a3c22' : 'paint#241a14' });
      b.quad(V(-w / 2 - 0.22, -0.15, -0.5), V(-w / 2 - 0.22, -0.15, 0.14), V(-w / 2 - 0.22, hh + 0.3, 0.14), V(-w / 2 - 0.22, hh + 0.3, -0.5), 'stone#c8aa84', { double: true });
      b.quad(V(w / 2 + 0.22, -0.15, 0.14), V(w / 2 + 0.22, -0.15, -0.5), V(w / 2 + 0.22, hh + 0.3, -0.5), V(w / 2 + 0.22, hh + 0.3, 0.14), 'stone#c8aa84', { double: true });
      b.quad(V(-w / 2 - 0.22, hh + 0.3, 0.14), V(w / 2 + 0.22, hh + 0.3, 0.14), V(w / 2 + 0.22, hh + 0.3, -0.5), V(-w / 2 - 0.22, hh + 0.3, -0.5), 'stone#d0b490', { double: true });
    });
  }
}

// an arched cave-stone house: honey ashlar, round arches, flat roof terrace with cushions and kilims
function caveHouse(b, v, sign, r) {
  const stone = `stone${['#d8b988', '#e2c89c', '#caa478'][v]}`, trim = 'stone#f0dcb4';
  const W = [8.6, 7.6, 9.4][v];
  b.box(-W / 2 - 0.2, -1.6, -3.4, W / 2 + 0.2, 0.25, 3.2, 'stone#b49870');
  b.box(-W / 2, 0.25, -3.2, W / 2, 3.6, 2.6, stone, { top: false });
  // the house leans its back on the rock it grew out of
  if (v !== 1) chimney(b, v ? -1.4 : 1.6, -7.2, v ? 13 : 11, v ? 3.6 : 3.2, { seed: 31 + v, cap: v === 2, seg: 14, rings: 9 });
  const win = (x, y, w, h, z) => {
    b.opening(x - w / 2, y, x + w / 2, y + h, z, 'window', { wall: stone, frame: 'wood#6a4426', depth: 0.14 });
    b.box(x - w / 2 - 0.18, y + h + 0.02, z - 0.02, x + w / 2 + 0.18, y + h + 0.24, z + 0.08, trim);
  };
  const bay = (i, n, fill, w = 0.68, apex = 3.05, type = 'pointed') => archBay(b, { x0: -W / 2 + i * W / n, x1: -W / 2 + (i + 1) * W / n, y0: 0.25, y1: 3.6, z: 2.62, type, w: W / n * w, sill: 0.3, apex, depth: 0.45, wall: stone, fill, trim, trimW: 0.15 });
  const bays = 3;
  if (v === 0) for (let i = 0; i < bays; i++) bay(i, bays, i === 1 ? 'door#6a4426' : 'archwindow');
  else if (v === 1) {
    // a carved doorway between plain walls and small shuttered windows
    bay(1, 3, 'door#3a5a58', 0.8, 3.25, 'round');
    for (const i of [0, 2]) { const x0 = -W / 2 + i * W / 3, x1 = x0 + W / 3; b.quad(V(x0, 0.25, 2.62), V(x1, 0.25, 2.62), V(x1, 3.6, 2.62), V(x0, 3.6, 2.62), stone); win((x0 + x1) / 2, 1.35, 0.85, 1.15, 2.64); }
  } else {
    // one wide cellar arch with a studded door, two narrow lancets beside it
    archBay(b, { x0: -W / 2, x1: 0.8, y0: 0.25, y1: 3.6, z: 2.62, type: 'round', w: 3.6, sill: 0.3, apex: 3.2, depth: 0.6, wall: stone, fill: 'door#5a3418', trim, trimW: 0.3 });
    for (let i = 0; i < 3; i++) archBay(b, { x0: 0.8 + i * 1.3, x1: 0.8 + (i + 1) * 1.3, y0: 0.25, y1: 3.6, z: 2.62, type: 'pointed', w: 0.6, sill: 1.1, apex: 2.9, depth: 0.3, wall: stone, fill: 'archwindow', trim, trimW: 0.09 });
    b.quad(V(0.8 + 3.9, 0.25, 2.62), V(W / 2, 0.25, 2.62), V(W / 2, 3.6, 2.62), V(0.8 + 3.9, 3.6, 2.62), stone);
  }
  b.box(-W / 2 - 0.15, 3.6, -3.3, W / 2 + 0.15, 3.85, 2.85, trim);
  // set-back upper room
  const x0 = v === 1 ? -W / 2 : -W / 2 + 2.6, x1 = v === 2 ? W / 2 - 2.4 : W / 2;
  const up = v === 1 ? 2.6 : 0.4;
  b.box(x0, 3.85, -3.2, x1, 6.7, up, stone, { top: false });
  if (v === 1) {
    for (const x of [-2.5, 2.5]) win(x, 4.55, 0.85, 1.25, up + 0.02);
    // a stone bay window carried out on corbels
    b.box(-1.15, 4.1, up, 1.15, 6.3, up + 0.65, stone, { bottom: true });
    for (const x of [-0.95, 0, 0.95]) b.beam(V(x, 3.6, up), V(x, 4.1, up + 0.6), 0.2, trim);
    for (const x of [-0.55, 0.55]) win(x, 4.6, 0.6, 1.2, up + 0.67);
    b.box(-1.3, 6.3, up, 1.3, 6.48, up + 0.8, trim, { bottom: true });
  } else for (let x = x0 + 0.6; x < x1 - 1.2; x += 1.9) archBay(b, { x0: x - 0.35, x1: x + 1.35, y0: 3.85, y1: 6.4, z: up + 0.02, type: 'round', w: v ? 0.7 : 0.95, sill: 4.5, apex: 5.9, depth: 0.25, wall: stone, fill: 'window', trim, trimW: 0.1 });
  b.box(x0 - 0.12, 6.7, -3.3, x1 + 0.12, 6.92, up + 0.18, trim);
  if (v !== 1) b.railing(V(-W / 2, 3.85, 2.7), V(W / 2, 3.85, 2.7), 0.85, 'metal#3a3430', { gap: 0.26 });
  else parapet(b, -W / 2, W / 2, 6.92, up + 0.05, { mat: stone, trim, merlon: false, h: 0.5 });
  // small deep windows in the end walls
  for (const sd of [-1, 1]) b.at(sd * (W / 2 + 0.012), 0, -0.2, sd * HALF_PI, () => { for (const x of [-1.8, 0.7]) b.opening(x, 1.3, x + 0.8, 2.5, 0, 'window', { wall: stone, frame: 'wood#6a4426', depth: 0.03 }); });
  // terrace life: kilim over the rail, cushions, pots of red geraniums
  const kil = pick(r, ['#a82a22', '#8a1c3a', '#1f4a6a']);
  if (v === 0) grid(b, 8, 6, (i, j) => V(-W / 2 + 0.4 + i * 0.22, 4.75 - j * 0.2, 2.76 + (j ? 0.04 : -0.06)), 'fabric', { color: (i, j) => col((i + j) % 4 === 0 ? '#e8c880' : Math.abs(i - 4) + Math.abs(j - 3) < 3 ? '#1c2c4a' : kil) });
  if (v !== 1) for (let i = 0; i < 4; i++) ball(b, W / 2 - 3.2 + i * 0.75, 4.05, 1.0, 0.33, 0.2, 0.3, `fabric${pick(r, ['#a82a22', '#e8a018', '#1f6a6a', '#8a2a5a'])}`, { seg: 8, rings: 4 });
  const pots = [4, 2, 3][v];
  for (let i = 0; i < pots; i++) { const x = -W / 2 + 0.7 + i * (W - 1.4) / Math.max(1, pots - 1); turned(b, x, 0.25, 2.95, [[0.18, 0], [0.24, 0.4], [0.27, 0.44]], 'paint#a85a34', { seg: 9 }); for (let k = 0; k < 14; k++) ball(b, x + (r() - 0.5) * 0.42, 0.75 + r() * 0.25, 2.95 + (r() - 0.5) * 0.35, 0.06, 0.06, 0.06, `leaf${k % 2 ? '#d8242a' : '#3a6a2a'}`, { seg: 5, rings: 3 }); }
  if (sign) b.sign(sign, W / 2 - 1.7, 3.25, 2.95, { width: 2.6 });
}

function hotAir(b, tones) {
  // envelope 19 m tall with vertical gores, mouth, burner frame and wicker basket
  const prof = [[1.15, 2.6], [3.4, 5.2], [6.2, 8.4], [7.9, 11.6], [8.3, 14], [7.8, 16.6], [6.2, 18.8], [3.6, 20.4], [0.02, 21]];
  grid(b, 32, prof.length - 1, (i, j) => { const a = (i / 32) * TAU, [r, y] = prof[j], k = 1 + (i % 2 ? 0.025 : 0); return V(Math.sin(a) * r * k, y, Math.cos(a) * r * k); }, 'fabric', { wrap: true, color: (i, j) => col(tones[((i >> 1) + (j > 4 ? 0 : j > 2 ? 1 : 0)) % tones.length]) });
  for (const [x, z] of [[-0.75, -0.75], [0.75, -0.75], [0.75, 0.75], [-0.75, 0.75]]) b.beam(V(x * 0.9, 1.15, z * 0.9), V(x * 1.1, 2.62, z * 1.1), 0.035, 'metal#555555');
  b.box(-0.9, 0, -0.75, 0.9, 1.15, 0.75, 'thatch#9a6c38', { bottom: true, top: false });
  b.box(-0.95, 1.1, -0.8, 0.95, 1.2, 0.8, 'wood#5a3418', { top: false });
  ball(b, 0, 2.4, 0, 0.22, 0.42, 0.22, { l: 'paint', c: '#ffa830', glow: 3 }, { seg: 7, rings: 5 });
  folk(b, [-0.5, 0.1, 0.6].map((x, i) => ({ x, y: 0.1, z: (i - 1) * 0.25, outfit: 'shirt', top: ['#c8322a', '#1f5a8a', '#e8a018'][i], bottom: '#2a2a34', head: i ? 'hair' : 'cap', headColor: '#1a1a20', skin: SKIN.west[i], seed: 10 + i })));
}
// the fan-filled envelope still lying on the field while the crew hold its mouth open
function inflating(b) {
  const prof = [[0.9, 0], [3.2, 3.2], [5.2, 6.8], [5.6, 10], [4.4, 13.2], [2.2, 15.2], [0.02, 16]];
  grid(b, 28, prof.length - 1, (i, j) => {
    const a = (i / 28) * TAU, [r, y] = prof[j];
    const yy = Math.max(0.05, r * 0.55 + Math.cos(a) * r * 0.62);
    return V(Math.sin(a) * r * 1.15, yy + 0.4 * Math.sin(y * 0.7 + a * 2) * (j > 0 && j < 6 ? 1 : 0), -y);
  }, 'fabric', { wrap: true, color: (i, j) => col(['#c8322a', '#f0b020', '#1f5aa8', '#f2ece0'][(i >> 1) % 4]) });
  b.at(0, 0, 3.4, 0, () => { b.box(-0.9, 0.0, -0.6, 0.9, 1.5, 0.6, 'thatch#9a6c38'); });
  for (const x of [-1.6, 1.6]) { turned(b, x, 0.1, 1.9, [[0.55, 0], [0.55, 0.12]], 'metal#777777', { seg: 12 }); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; b.beam(V(x, 0.7, 1.9), V(x + Math.cos(a) * 0.55, 0.7 + Math.sin(a) * 0.55, 1.9), 0.09, 'metal#3a3a3c'); } }
  b.beam(V(0, 1.4, 3.0), V(0, 1.2, 0.8), 0.22, { l: 'paint', c: '#ff8a20', glow: 3.2 });
  folk(b, [{ x: -2.3, z: -0.4, ry: 1.5, outfit: 'shirt', top: '#2a2a30', bottom: '#2a2a30', head: 'cap', headColor: '#c8322a', hold: true, skin: SKIN.turk[0], seed: 12 }, { x: 2.3, z: -0.2, ry: -1.6, outfit: 'shirt', top: '#c8322a', bottom: '#2a3040', head: 'hair', hold: true, skin: SKIN.turk[1], seed: 13 }, { x: 1.4, z: 3.6, ry: 3.4, outfit: 'shirt', top: '#e8e4da', bottom: '#33302c', head: 'cap', headColor: '#1f4a7a', skin: SKIN.turk[2], seed: 14 }, { x: -3.4, z: 3.9, ry: 2.6, outfit: 'shirt', top: '#5a3a6a', bottom: '#3a3a44', head: 'hair', bun: true, skin: SKIN.west[1], seed: 15 }]);
  // the crew's pickup trailer
  b.box(3.6, 0.55, 1.6, 7.6, 0.85, 3.6, 'metal#3a3e44', { bottom: true });
  for (const x of [4.4, 6.8]) for (const z of [1.6, 3.6]) b.at(x, 0, z, HALF_PI, () => wheel(b, 0, 0.42, 0, 0.42, { w: 0.14, spokes: 6 }));
  b.box(3.7, 0.85, 1.7, 7.5, 1.6, 3.5, 'fabric#c8322a');
}

// the great carved castle rock of Uchisar
function uchisar(b) {
  // one tall citadel of tuff, sheer and split, honeycombed with rooms and pigeon lofts
  const main = jebel(b, { y: -3, rx: 27, rz: 19, h: 52, seed: 7, nu: 112, nv: 30, color: tuffColor(7, 7), clefts: [{ a: -0.75, w: 0.16, d: 0.26, from: 0.1 }, { a: 0.62, w: 0.11, d: 0.2, from: 0.35 }, { a: 2.4, w: 0.2, d: 0.22, from: 0.2 }, { a: -2.2, w: 0.14, d: 0.18, from: 0.3 }] });
  jebel(b, { x: -24, y: -3, z: 6, rx: 11, rz: 10, h: 28, seed: 8, nu: 56, nv: 18, color: tuffColor(8, 5) });
  jebel(b, { x: 26, y: -3, z: 8, rx: 9, rz: 9, h: 21, seed: 9, nu: 48, nv: 16, color: tuffColor(9, 4) });
  const r = rng(77);
  for (let k = 0; k < 190; k++) {
    // a doorway seated on the rock face itself, turned the way the wall looks there
    const i = Math.round(((r() - 0.5) * 2.3 / TAU) * 112 + 112) % 112, j = 3 + Math.floor(r() * 22);
    const p = main(i, j), du = main((i + 1) % 112, j).sub(main((i + 111) % 112, j)), dv = main(i, j + 1).sub(main(i, j - 1));
    const n = du.cross(dv).normalize();
    if (Math.abs(n.y) > 0.55) continue;
    b.at(p.x, p.y - 0.4, p.z, Math.atan2(n.x, n.z), () => {
      const w = 0.5 + r() * 0.7, h = 0.7 + r() * 0.8, o = 0.3 + Math.max(0, -n.y) * 0.4;
      b.quad(V(-w / 2, 0, o), V(w / 2, 0, o), V(w / 2, h * 0.7, o), V(-w / 2, h * 0.7, o), k % 7 === 0 ? 'window' : 'paint#2c2018');
      b.tri(V(-w / 2, h * 0.7, o), V(w / 2, h * 0.7, o), V(0, h, o), 'paint#2c2018');
      b.box(-w / 2 - 0.12, -0.16, -0.35, w / 2 + 0.12, -0.02, o + 0.18, 'stone#c8a880');
    });
  }
  // flag on the summit
  b.beam(V(0, 47.5, 0), V(0, 54, 0), 0.2, 'metal#999999');
  b.quad(V(0, 51.4, 0), V(4, 51.4, 0), V(4, 54, 0), V(0, 54, 0), 'fabric#c8141e', { double: true });
  turned(b, 1.55, 52.7, 0.03, [[0.001, 0], [0.001, 0]], 'fabric', { seg: 6 });
  for (const [x, y, rr] of [[1.35, 52.7, 0.72]]) { for (let i = 0; i < 22; i++) { const a = 0.55 + (i / 21) * (TAU - 1.1); ball(b, x + Math.cos(a) * rr, y + Math.sin(a) * rr, 0.05, 0.13, 0.13, 0.03, 'paint#ffffff', { seg: 5, rings: 3 }); } ball(b, x + 1.1, y, 0.05, 0.2, 0.2, 0.03, 'paint#ffffff', { seg: 6, rings: 3 }); }
}

// Seljuk caravanserai: blind buttressed walls and the tall carved portal of Sarihan
function caravanserai(b) {
  const st = 'stone#d2ac7c', dk = 'stone#a87c54', lt = 'stone#e8cc9c';
  for (const [x0, x1] of [[-19, -4.6], [4.6, 19]]) {
    b.box(x0, -1.5, -14, x1, 6.4, 0, st);
    for (let i = 0; i <= 4; i++) { const x = lerp(x0, x1, i / 4); b.box(x - 0.6, -1.5, -0.1, x + 0.6, 5.2, 0.9, st); b.pyramid?.(x, 5.2, 0.4, 1.2, 1.0, 0.8, st); }
    parapet(b, x0, x1, 6.4, 0.05, { mat: st, trim: lt, merlon: 'square', step: 1.2, h: 1.0 });
  }
  b.box(-4.6, -1.5, -5, -3.2, 10.4, 1.3, st).box(3.2, -1.5, -5, 4.6, 10.4, 1.3, st);
  b.box(-3.2, 7.9, -5, 3.2, 10.4, 1.25, st);
  b.box(-4.8, 10.4, -5.2, 4.8, 10.85, 1.55, lt);
  parapet(b, -4.6, 4.6, 10.85, 1.3, { mat: st, trim: lt, merlon: 'square', step: 0.9 });
  // recessed pointed portal with its stalactite hood and banded frame
  archBay(b, { x0: -3.2, x1: 3.2, y0: -0.2, y1: 7.9, z: 1.2, type: 'pointed', w: 4.6, sill: 0, apex: 7.2, depth: 2.4, wall: lt, reveal: st, fill: 'door#4a2a14', trim: dk, trimW: 0.3 });
  for (let k = 0; k < 4; k++) for (let i = 0; i <= 3 - k; i++) { const x = (i - (3 - k) / 2) * 0.82; archBay(b, { x0: x - 0.41, x1: x + 0.41, y0: 4.3 + k * 0.56, y1: 4.9 + k * 0.56, z: -0.2 - k * 0.04 + 0.25, type: 'pointed', w: 0.62, sill: 4.32 + k * 0.56, apex: 4.84 + k * 0.56, depth: 0.22, wall: k % 2 ? lt : st, fill: dk }); }
  for (const x of [-3.9, 3.9]) for (let i = 0; i < 16; i++) b.box(x - 0.45, 0.3 + i * 0.62, 1.3, x + 0.45, 0.62 + i * 0.62, 1.4, i % 2 ? dk : lt);
  turned(b, 0, 10.85, -6, [[3.0, 0], [2.6, 1.4], [1.4, 2.3], [0.05, 2.7]], st, { seg: 8 });
}

function villageMosque(b) {
  const st = 'stone#e0c8a0';
  b.box(-5, -1.2, -9, 5, 4.6, 0, st);
  for (let i = 0; i < 3; i++) archBay(b, { x0: -5 + i * 10 / 3, x1: -5 + (i + 1) * 10 / 3, y0: 0, y1: 4.6, z: 0.02, type: 'pointed', w: 1.5, sill: i === 1 ? 0.05 : 1.2, apex: 3.6, depth: 0.3, wall: st, fill: i === 1 ? 'door#5a3820' : 'archwindow', trim: 'stone#c8a878' });
  b.box(-5.2, 4.6, -9.2, 5.2, 4.95, 0.2, 'stone#f0dcb4');
  turned(b, 0, 4.95, -4.5, [[3.8, 0], [3.8, 0.9], [3.5, 1.6], [2.6, 2.7], [1.3, 3.4], [0.05, 3.7]], 'metal#8a9096', { seg: 20 });
  turned(b, 0, 8.6, -4.5, [[0.18, 0], [0.24, 0.2], [0.05, 0.35], [0.12, 0.5], [0.005, 1.0]], 'metal#d8b048', { seg: 8 });
  // the slim pencil minaret with its single gallery
  b.box(5.2, -1.2, -1.6, 7.0, 3.2, 0.2, st);
  turned(b, 6.1, 3.2, -0.7, [[0.82, 0], [0.62, 0.8], [0.58, 10.6], [0.66, 10.9], [1.12, 11.4], [1.12, 11.6], [1.05, 11.62], [1.05, 12.5], [0.55, 12.55], [0.5, 15.4], [0.66, 15.6]], st, { seg: 14 });
  turned(b, 6.1, 18.8, -0.7, [[0.68, 0], [0.45, 1.3], [0.12, 2.6], [0.05, 2.9], [0.14, 3.1], [0.005, 3.7]], 'metal#7a8088', { seg: 14 });
}

function cappaSigns(kit) {
  const s = boards(kit);
  return {
    hotel: [s('MAĞARA OTEL', 'CAVE HOTEL', '#5a2a1c'), s('TAŞ KONAK', 'CAVE SUITES', '#2a3a5a'), s('KAYA PANSİYON', 'ROCK PENSION', '#2a4a2a')],
    pottery: s('ÇÖMLEK ATÖLYESİ', 'AVANOS POTTERY', '#7a3012', '#fff0d0', 3.6), carpet: s('HALI · KİLİM', 'EL DOKUMA', '#6a1420'), gozleme: s('GÖZLEME', 'AYRAN · ÇAY', '#8a5a10'),
    tea: s('ÇAY BAHÇESİ', null, '#1c5a3a'), ice: s('MARAŞ DONDURMASI', null, '#a8141e'), horse: s('AT ÇİFTLİĞİ', 'HORSE RANCH', '#4a2e14'), balloon: s('BALON KALKIŞ ALANI', null, '#10513a', '#ffffff', 3.8),
  };
}

async function cappadociaInit(assets, kit) {
  const { parts, make, small, lod } = partsFor(kit, 'cp');
  const sg = cappaSigns(kit);
  const coneLod = (name, fn) => { lod(name, (b) => fn(b, 1), (b) => fn(b, 0)); };
  coneLod('cone0', (b, hi) => chimney(b, 0, 0, 12, 3.2, { seed: 2, seg: hi ? 20 : 7, rings: hi ? 14 : 4, holes: hi ? 5 : 0 }));
  coneLod('cone1', (b, hi) => { chimney(b, -2.2, 0, 14, 2.6, { seed: 3, seg: hi ? 16 : 6, rings: hi ? 12 : 4, holes: hi ? 3 : 0 }); chimney(b, 1.6, -0.8, 10, 2.3, { seed: 4, seg: hi ? 14 : 6, rings: hi ? 10 : 4 }); chimney(b, 3.9, 1.1, 6.5, 1.8, { seed: 5, seg: hi ? 12 : 5, rings: hi ? 8 : 3 }); });
  coneLod('cone2', (b, hi) => { [[0, 0, 9, 4.2], [-4.5, 0.6, 6, 3], [4.2, -0.4, 7.4, 3.2], [1.4, 2.6, 3.6, 2]].forEach(([x, z, h, r], i) => chimney(b, x, z, h, r, { cap: false, seed: 6 + i, seg: hi ? 16 : 6, rings: hi ? 10 : 3, holes: hi && i !== 3 ? 3 : 0 })); });
  coneLod('cone3', (b, hi) => chimney(b, 0, 0, 17, 2.7, { seed: 11, seg: hi ? 18 : 7, rings: hi ? 16 : 4, lean: 0.03 }));
  await kit.breathe();
  make('pasabag', (b) => {
    // the monks' valley: several-headed chimneys, one with the hermit's cell of St Simeon
    chimney(b, 0, 0, 19, 3.6, { seed: 21, seg: 24, rings: 20, holes: 6 });
    chimney(b, 3.2, -1.4, 14, 2.3, { seed: 22, lean: 0.06 });
    chimney(b, -3.6, -0.6, 12.5, 2.4, { seed: 23, lean: -0.05 });
    chimney(b, -10, 1.5, 15, 2.8, { seed: 24, holes: 2 }); chimney(b, 9.5, 0.5, 11, 2.6, { seed: 25, holes: 2 }); chimney(b, 13.5, -3, 8, 2.1, { seed: 26 }); chimney(b, -14.5, -2, 7, 2.4, { seed: 27, cap: false });
  });
  const valleyWall = (b, near) => {
    // a valley wall of soft tuff, fluted by rain, honeycombed with old pigeon lofts, a few still painted
    const nu = near ? 72 : 30, face = jebel(b, { y: -2, rx: 24, rz: 8, h: 19, seed: 31, nu, nv: near ? 16 : 8, color: tuffColor(31, 3.4), clefts: Array.from({ length: 11 }, (_, k) => ({ a: -1.25 + k * 0.25 + 0.06 * Math.sin(k * 7), w: 0.05 + 0.03 * hash(k + 2), d: 0.1 + 0.16 * hash(k + 5), from: 0.05 + 0.3 * hash(k + 8) })) });
    for (const [x, h, sc] of [[-17, 12, 1], [14, 15, 1.15], [23, 9, 0.8]]) chimney(b, x, 3 + 3 * hash(x), h, 3.2 * sc, { seed: 40 + x, cap: x !== 23, seg: near ? 10 : 6, rings: near ? 7 : 3 });
    if (!near) return;
    const r = rng(32);
    for (let g = 0; g < 9; g++) {
      // a cluster of niches seated on the rock, turned the way the wall looks there
      const i0 = Math.round((r() - 0.5) * 2.2 / TAU * nu), j0 = 5 + Math.floor(r() * 5), paint = g % 3 === 0 ? (g % 2 ? '#f2e8d8' : '#b86a50') : null;
      for (let n = 0; n < 8; n++) {
        const i = (i0 + (n % 4) + nu) % nu, j = j0 + Math.floor(n / 4) * 2;
        const p = face(i, j), du = face((i + 1) % nu, j).sub(face((i + nu - 1) % nu, j)), dv = face(i, j + 1).sub(face(i, j - 1)), m = du.cross(dv).normalize();
        if (Math.abs(m.y) > 0.6) continue;
        b.at(p.x, p.y, p.z, Math.atan2(m.x, m.z), () => {
          if (paint) b.quad(V(-0.3, -0.12, 0.09), V(0.3, -0.12, 0.09), V(0.3, 0.52, 0.04), V(-0.3, 0.52, 0.04), `plaster${paint}`, { double: true });
          b.quad(V(-0.14, 0, 0.12), V(0.14, 0, 0.12), V(0.14, 0.26, 0.11), V(-0.14, 0.26, 0.11), 'paint#2a1e16');
          b.tri(V(-0.14, 0.26, 0.11), V(0.14, 0.26, 0.11), V(0, 0.42, 0.1), 'paint#2a1e16');
        });
      }
    }
  };
  lod('cliff', (b) => valleyWall(b, true), (b) => valleyWall(b, false));
  await kit.breathe();
  for (let v = 0; v < 3; v++) make(`house${v}`, (b) => caveHouse(b, v, sg.hotel[v], rng(60 + v)));
  for (const gold of [true, false]) lod(gold ? 'poplarG' : 'poplar', (b) => poplar(b, rng(gold ? 3 : 4), gold), (b) => poplar(b, rng(gold ? 3 : 4), gold, 1));
  small('vine', (b) => shrub(b, rng(5), ['leaf#7a8a2a', '#a89a34', 'leaf#b87a26'].map((c) => (c[0] === '#' ? `leaf${c}` : c)), 0.8, 52));
  small('dry', (b) => drybush(b, rng(6), 0.7, '#a89668'));
  small('pumpkin', (b) => { const r = rng(7); for (let i = 0; i < 7; i++) { const x = (r() - 0.5) * 2.4, z = (r() - 0.5) * 2.4, s = 0.14 + r() * 0.08; ball(b, x, s * 0.8, z, s, s * 0.85, s, `paint${pick(r, ['#e8b822', '#d89a1a', '#c8c43a'])}`, { seg: 9, rings: 5 }); b.beam(V(x, s * 1.6, z), V(x + 0.05, s * 1.6 + 0.09, z), 0.03, 'leaf#5a6a2a'); } for (let i = 0; i < 20; i++) leaf(b, V((r() - 0.5) * 2.8, 0.03, (r() - 0.5) * 2.8), V(r() - 0.5, 0.3, r() - 0.5).multiplyScalar(0.34), 0.22, 'leaf#8a8a44'); });
  make('balloonA', (b) => hotAir(b, ['#c8322a', '#f2b820', '#f2ece0']));
  make('balloonB', (b) => hotAir(b, ['#1f5aa8', '#f2ece0', '#28a0c8']));
  make('balloonC', (b) => hotAir(b, ['#7a2a8a', '#e8641a', '#f2c830', '#1f8a5a']));
  make('inflate', inflating);
  await kit.breathe();
  make('uchisar', uchisar);
  make('serai', caravanserai);
  make('mosque', villageMosque);
  await kit.breathe();
  make('landingsign', (b) => { for (const x of [-1.6, 1.6]) b.beam(V(x, 0, 0), V(x, 2.6, 0), 0.1, 'wood#6a4a2c'); b.sign(sg.balloon, 0, 2.25, 0, { width: 3.8 }); });
  make('pottery', (b) => {
    const r = rng(8);
    b.box(-3.4, -0.5, -2.6, 3.4, 0.1, 0.6, 'stone#b49870').box(-3.3, 0.1, -2.6, 3.3, 3.0, -2.4, 'stone#d2ac80');
    for (let k = 0; k < 3; k++) { b.box(-3.1, 0.75 + k * 0.7, -2.4, 3.1, 0.8 + k * 0.7, -1.95, 'wood#6a4428'); for (let i = 0; i < 12; i++) { const x = -2.85 + i * 0.52, s = 0.6 + r() * 0.5; turned(b, x, 0.8 + k * 0.7, -2.18, [[0.07 * s, 0], [0.18 * s, 0.14 * s], [0.15 * s, 0.32 * s], [0.06 * s, 0.44 * s], [0.09 * s, 0.56 * s]], `paint${pick(r, ['#b0603a', '#9a4a2a', '#c87a48', '#1f6a7a', '#d8c4a0'])}`, { seg: 10 }); } }
    b.sign(sg.pottery, 0, 3.35, -2.35, { width: 4 });
    awning(b, -3.5, 3.5, 2.95, -2.4, 2.0, 'fabric#8a3a22', { drop: 0.4 });
    // the master at his kick wheel with a tall wine jar growing under his hands
    b.cyl(0.3, 0.1, 0.1, 0.55, 0.55, 0.1, 'wood#6a4428', { seg: 14 }); b.cyl(0.3, 0.2, 0.1, 0.07, 0.07, 0.55, 'metal#555555'); b.cyl(0.3, 0.75, 0.1, 0.33, 0.33, 0.07, 'wood#8a6a44', { seg: 14 });
    turned(b, 0.3, 0.82, 0.1, [[0.13, 0], [0.22, 0.14], [0.2, 0.3], [0.08, 0.44], [0.12, 0.54]], 'paint#a8643c', { seg: 14 });
    for (let i = 0; i < 6; i++) pot(b, -3.0 + i * 0.5, 0.1, 0.35 - (i % 2) * 0.3, 1 + r() * 0.6, '#b0683c');
  });
  make('pottree', (b) => {
    // a bare tree hung with jugs and blue nazar eyes, as seen on the valley rims
    tube(b, [V(0, -0.4, 0), V(0.15, 1.4, 0), V(-0.05, 2.6, 0)], [0.28, 0.19, 0.15], 'bark#b8a88c', { seg: 8 });
    const r = rng(11);
    for (let i = 0; i < 11; i++) {
      const a = i * 2.4, rr = 1 + r() * 1.3, y = 2.6 + r() * 2.2, q = V(Math.cos(a) * rr, y, Math.sin(a) * rr);
      tube(b, [V(0, 1.6 + r(), 0), q.clone().multiplyScalar(0.55).setY(y * 0.85), q], [0.11, 0.06, 0.025], 'bark#b8a88c', { seg: 5 });
      for (let k = 0; k < 2; k++) {
        const p = q.clone().multiplyScalar(1 - k * 0.25), drop = 0.35 + r() * 0.5;
        b.beam(p, V(p.x, p.y - drop, p.z), 0.012, 'fabric#d8d0c0');
        if ((i + k) % 3 === 0) turned(b, p.x, p.y - drop - 0.32, p.z, [[0.07, 0], [0.17, 0.12], [0.13, 0.24], [0.05, 0.32]], `paint${pick(r, ['#b0603a', '#9a4a2a', '#1f6a7a'])}`, { seg: 9 });
        else { for (const [rad, c, dz] of [[0.13, '#14307a', 0], [0.085, '#f4f4f4', 0.012], [0.055, '#3a9ad8', 0.022], [0.026, '#101418', 0.032]]) for (const s of [-1, 1]) ball(b, p.x, p.y - drop - 0.12, p.z + s * (0.02 + dz), rad, rad, 0.012, `glass${c}`, { seg: 9, rings: 3 }); }
      }
    }
    for (let i = 0; i < 9; i++) pot(b, -1.6 + i * 0.4 + r() * 0.2, 0, 0.9 + r() * 0.5, 0.9 + r() * 0.7, '#a8603a');
  });
  make('carpets', (b) => {
    const r = rng(12), tones = ['#8a1c24', '#a8341c', '#1c3a5a', '#7a2a4a', '#b8621c'];
    const kilim = (x, y, z, w, h, k, flat) => grid(b, 12, 18, (i, j) => (flat ? V(x + (i / 12) * w, 0.04, z + (j / 18) * h) : V(x + (i / 12) * w, y - h + (j / 18) * h, z + 0.04 * Math.sin(i * 0.9 + k))), 'fabric', { flip: flat, color: (i, j) => { const d = Math.abs(i - 6) + Math.abs(((j + 3) % 9) - 4.5); return col(i < 1 || i > 11 || j < 1 || j > 17 ? '#e8d0a0' : d < 2 ? '#e8d0a0' : d < 4 ? tones[(k + 2) % 5] : (i + j) % 5 === 0 ? '#2a2420' : tones[k % 5]); } });
    b.box(-4, -0.5, -2.2, 4, 3.4, -1.9, 'stone#d8b48a');
    for (let i = 0; i < 4; i++) kilim(-3.8 + i * 1.95, 3.2, -1.85, 1.65, 2.5 + (i % 2) * 0.3, i);
    kilim(-3.2, 0, -0.9, 2.2, 3.0, 1, true); kilim(0.9, 0, -0.6, 2.0, 2.6, 3, true);
    for (let i = 0; i < 7; i++) b.at(3.5 + (i % 2) * 0.2, 0.18 + i * 0.16, 0.6 + (i % 3) * 0.1, 0.2 * i, () => tube(b, [V(-0.7, 0, 0), V(0.7, 0, 0)], [0.1, 0.1], `fabric${tones[i % 5]}`, { seg: 8 }));
    b.sign(sg.carpet, 0, 3.75, -1.85, { width: 3.2 });
  });
  make('gozleme', (b) => {
    b.box(-1.6, -0.2, -1.6, 1.6, 0.06, 0.8, 'wood#8a6a44');
    // the round iron sac on its wood fire and the rolling board
    turned(b, -0.6, 0.06, 0, [[0.42, 0], [0.46, 0.2], [0.55, 0.34], [0.42, 0.42], [0.02, 0.5]], 'metal#26262a', { seg: 18 });
    ball(b, -0.6, 0.13, 0.42, 0.18, 0.09, 0.09, { l: 'paint', c: '#ff7a1a', glow: 2.6 }, { seg: 7, rings: 4 });
    ball(b, -0.6, 0.57, 0, 0.3, 0.02, 0.24, 'paint#e0bc78', { seg: 12, rings: 3 });
    b.box(0.35, 0.34, -0.3, 1.25, 0.4, 0.35, 'wood#c8a070');
    ball(b, 0.8, 0.45, 0, 0.3, 0.02, 0.26, 'paint#f2e2c0', { seg: 12, rings: 3 });
    b.beam(V(-2, 0, -1.6), V(-2, 2.4, -1.6), 0.08, 'wood#6a4428').beam(V(2, 0, -1.6), V(2, 2.4, -1.6), 0.08, 'wood#6a4428');
    awning(b, -2.2, 2.2, 2.45, -1.6, 2.2, 'fabric#c8861c', { drop: 0.3 });
    b.sign(sg.gozleme, 0, 2.8, -1.55, { width: 2.8 });
  });
  make('teagarden', (b) => {
    const r = rng(18);
    b.sign(sg.tea, 0, 2.95, -2.0, { width: 2.8 });
    for (const x of [-3.2, 3.2]) b.beam(V(x, 0, -2), V(x, 2.7, -2), 0.1, 'wood#6a4428');
    b.beam(V(-3.2, 2.62, -2), V(3.2, 2.62, -2), 0.08, 'wood#6a4428');
    for (const [x, z] of [[-2.2, 0], [1.6, -0.4]]) {
      b.cyl(x, 0.55, z, 0.45, 0.45, 0.05, 'wood#8a5a30', { seg: 14 }); b.cyl(x, 0, z, 0.05, 0.05, 0.55, 'metal#444444');
      b.box(x - 0.26, 0.6, z - 0.18, x + 0.26, 0.63, z + 0.18, 'wood#c89a58');
      for (let i = 0; i < 6; i++) b.cyl(x - 0.18 + (i % 3) * 0.18, 0.63, z - 0.08 + Math.floor(i / 3) * 0.16, 0.045, 0.045, 0.015, i % 2 ? 'paint#f2ece0' : 'paint#2a1c14', { seg: 7 });
      for (const s of [-1, 1]) { turned(b, x + s * 0.34, 0.6, z + 0.22 * s, [[0.028, 0], [0.042, 0.04], [0.026, 0.07], [0.036, 0.11]], 'glass#b8501c', { seg: 8 }); b.box(x + s * 0.95 - 0.22, 0.42, z - 0.22, x + s * 0.95 + 0.22, 0.48, z + 0.22, 'wood#6a4428'); b.beam(V(x + s * 0.95, 0, z), V(x + s * 0.95, 0.42, z), 0.08, 'wood#5a3a22'); }
    }
  });
  make('dondurma', (b) => {
    b.box(-1.1, 0, -0.4, 1.1, 0.95, 0.4, 'metal#c8a860'); b.box(-1.15, 0.95, -0.45, 1.15, 1.02, 0.45, 'metal#d8c080');
    for (let i = 0; i < 4; i++) turned(b, -0.75 + i * 0.5, 1.02, 0, [[0.18, 0], [0.19, 0.06], [0.1, 0.16], [0.02, 0.2]], 'metal#c89a38', { seg: 12 });
    b.sign(sg.ice, 0, 0.55, 0.42, { width: 2.1 });
    b.beam(V(0.25, 1.2, -0.45), V(0.95, 2.1, 0.45), 0.035, 'metal#c8ccd0');
    ball(b, 0.98, 2.15, 0.48, 0.12, 0.14, 0.12, 'paint#f8f0e0', { seg: 9, rings: 6 });
    turned(b, 0, 2.55, -0.3, [[1.5, 0], [0.9, 0.38], [0.05, 0.62]], 'fabric', { seg: 12, color: (i) => col(i % 2 ? '#c8222a' : '#f2e8d0') });
    b.beam(V(0, 1.0, -0.3), V(0, 2.7, -0.3), 0.06, 'metal#888888');
  });
  make('horses', (b) => {
    const coats = ['#6a3a1c', '#2a1c16', '#b89a70', '#8a5a34', '#d8d0c4'];
    for (let i = 0; i < 5; i++) beast(b, 'horse', { x: -6 + i * 3 + (i % 2), z: -2.6 + (i % 3) * 1.3, ry: [1.4, -0.9, 2.6, 0.5, -2.0][i], coat: coats[i], seed: 30 + i, pose: i % 2 ? 'walk' : 'stand' });
    for (let i = 0; i <= 8; i++) b.beam(V(-9 + i * 2.25, 0, 1.6), V(-9 + i * 2.25, 1.25, 1.6), 0.12, 'wood#7a5a38');
    for (const y of [0.7, 1.15]) b.beam(V(-9, y, 1.6), V(9, y, 1.6), 0.09, 'wood#8a6a44');
    b.sign(sg.horse, -7, 2.0, 1.62, { width: 2.8 });
  });
  make('camels', (b) => { beast(b, 'camel', { x: -1.8, ry: 1.3, seed: 37, cloth: '#8a1c24', cloth2: '#1c3a5a', pose: 'lie' }); beast(b, 'camel', { x: 2.0, z: -1.0, ry: -1.2, seed: 38, cloth: '#1f5a6a' }); });
  make('tractor', (b) => {
    // harvest tractor and trailer heaped with seed pumpkins
    for (const s of [-1, 1]) { b.at(s * 0.85, 0, -0.3, HALF_PI, () => wheel(b, 0, 0.75, 0, 0.75, { w: 0.3, spokes: 8, rim: 'paint#d8d0c0' })); b.at(s * 0.68, 0, 1.6, HALF_PI, () => wheel(b, 0, 0.42, 0, 0.42, { w: 0.18, spokes: 6, rim: 'paint#d8d0c0' })); }
    b.box(-0.45, 0.7, -0.6, 0.45, 1.15, 2.0, 'paint#b82a1c', { bottom: true }).box(-0.4, 1.15, 0.7, 0.4, 1.55, 1.95, 'paint#b82a1c');
    b.cyl(0.25, 1.5, 1.2, 0.06, 0.06, 0.9, 'metal#333333');
    for (const s of [-1, 1]) b.box(s * 1.0 - 0.18, 1.35, -0.85, s * 1.0 + 0.18, 1.55, 0.25, 'paint#b82a1c');
    b.beam(V(0, 0.75, -0.8), V(0, 0.75, -1.8), 0.12, 'metal#444444');
    b.box(-1.05, 0.75, -4.4, 1.05, 0.9, -1.8, 'paint#2a5a8a', { bottom: true });
    for (const s of [-1, 1]) { b.box(s * 1.05 - 0.04, 0.9, -4.4, s * 1.05 + 0.04, 1.35, -1.8, 'paint#2a5a8a'); b.at(s * 1.05, 0, -3.4, HALF_PI, () => wheel(b, 0, 0.45, 0, 0.45, { w: 0.18, spokes: 6 })); }
    const r = rng(41);
    for (let i = 0; i < 46; i++) ball(b, (r() - 0.5) * 1.8, 1.25 + r() * 0.35, -4.2 + r() * 2.2, 0.17, 0.15, 0.17, `paint${pick(r, ['#e8b822', '#d89a1a', '#c8c43a'])}`, { seg: 7, rings: 5 });
  });
  make('drying', (b) => {
    const r = rng(44);
    // apricots and grapes spread on cloths to dry, strings of peppers on the wall
    b.box(-4, -0.5, -2.6, 4, 2.6, -2.3, 'stone#d0a87c');
    for (let k = 0; k < 3; k++) { b.quad(V(-3.6 + k * 2.6, 0.05, 0.8), V(-1.4 + k * 2.6, 0.05, 0.8), V(-1.4 + k * 2.6, 0.05, -1.4), V(-3.6 + k * 2.6, 0.05, -1.4), 'fabric#e8e0cc'); for (let i = 0; i < 60; i++) ball(b, -3.5 + k * 2.6 + r() * 2.0, 0.09, -1.3 + r() * 2.0, 0.055, 0.035, 0.055, `paint${[pick(r, ['#e8861a', '#f0a020']), pick(r, ['#4a1c2a', '#6a2a34']), pick(r, ['#c82a18', '#a81c10'])][k]}`, { seg: 5, rings: 3 }); }
    for (let x = -3.4; x < 3.6; x += 0.62) for (let i = 0; i < 9; i++) ball(b, x + (r() - 0.5) * 0.12, 2.3 - i * 0.12, -2.22, 0.045, 0.1, 0.045, 'paint#b01c10', { seg: 5, rings: 3 });
  });

  const populate = (f) => {
    for (let s = f.s0; s < f.s0 + f.length; s += 1) {
      const seg = f.segmentAt(s), id = seg.id, pave = f.half + seg.pavement;
      if (id === 'goreme' && s % 11 === 5) for (const side of [-1, 1]) {
        const d = side * (pave + 4.6 + f.rnd() * 2);
        if (!f.free(s, d, 4)) { /* an event stands here */ } else if (f.rnd() < 0.62) { f.put(`cp_house${(f.rnd() * 3) | 0}`, s, d, { face: 'road', rot: (f.rnd() - 0.5) * 0.3, y: f.roadY(s) - 0.1, scale: [1, 0.82 + f.rnd() * 0.3, 1] }); f.reserve(s - 5, s + 5, d - 4.5, d + 4.5); }
        else { f.put(`cp_cone${[2, 1, 2, 2, 0][(f.rnd() * 5) | 0]}`, s, d + side * 2.5, { face: 'road', y: f.roadY(s) - 0.5, rot: (f.rnd() - 0.5) * 0.8, scale: 0.75 + f.rnd() * 0.35 }); f.reserve(s - 5, s + 5, d - 4, d + 4); }
      }
      // chimneys: crowding behind the houses in town, standing free in the valleys
      const dens = { goreme: [14, 22, 46], valley: [15, 14, 62], launch: [46, 60, 120], river: [60, 70, 140], uchisar: [26, 30, 90] }[id];
      if (dens && s % dens[0] === 3) for (const side of [-1, 1]) {
        if (id === 'river' && side < 0) continue;
        const d = side * (f.half + dens[1] + f.rnd() * (dens[2] - dens[1])), k = (f.rnd() * 4) | 0;
        if (f.free(s, d, 7)) f.put(`cp_cone${k}`, s, d, { y: f.groundY(s, d) - 0.3, rot: (f.rnd() - 0.5) * 1.4 + (side > 0 ? -HALF_PI : HALF_PI), scale: 0.65 + f.rnd() * 0.6 });
      }
      if (id === 'valley' && s % 38 === 17) for (const side of [-1, 1]) { const d = side * (f.half + 74 + f.rnd() * 20); if (f.rnd() < 0.75) f.put('cp_cliff', s, d, { face: 'road', y: f.groundY(s, d) - 1.5 - f.rnd() * 3, rot: (f.rnd() - 0.5) * 0.5, scale: [0.7 + f.rnd() * 0.5, 0.6 + f.rnd() * 0.8, 1] }); }
      if (id === 'launch' && s % 6 === 2) for (let i = 0; i < 3; i++) { const d = (f.rnd() < 0.5 ? -1 : 1) * (f.half + 6 + f.rnd() * 30); if (noise(s / 40, d / 20) > 0.55 && f.free(s, d, 1.5)) f.put('cp_pumpkin', s + i * 2, d, { y: f.groundY(s + i * 2, d), rot: f.rnd() * 6 }); }
    }
  };

  // balloons lifting off the field beside the road
  const ascend = (f, list) => {
    const meshes = list.map(([name, ds, d, h]) => ({ m: liveMesh(f, parts, name, f.at + ds, d, f.groundY(f.at + ds, d) + h), y: f.groundY(f.at + ds, d) + h }));
    let t0 = null;
    return { update: ({ t }) => { t0 ??= t; meshes.forEach((q, i) => { q.m.position.y = q.y + Math.min(60, (t - t0) * (0.35 + i * 0.12)) + 0.5 * Math.sin(t * 0.5 + i * 2); q.m.rotation.y = t * 0.02 * (i % 2 ? 1 : -1); }); } };
  };

  const events = {
    cavehotel(f) { f.put('cp_house2', f.at, f.half + 9, { face: 'road', y: f.roadY(f.at) - 0.1 }); f.put('cp_cone0', f.at, f.half + 17, { face: 'road', y: f.roadY(f.at) - 0.5, scale: 1.15 }); },
    carpets: placer('cp')('carpets', 3.6, 1),
    teagarden: placer('cp')('teagarden', 3.6, -1),
    dondurma: placer('cp')('dondurma', 2.2, 1),
    gozleme: placer('cp')('gozleme', 3.0, -1),
    village_mosque: (f) => { f.put('cp_mosque', f.at, f.half + 16, { face: 'road', y: f.roadY(f.at) - 0.2 }); },
    pottree: placer('cp')('pottree', 4.2, 1),
    camels: placer('cp')('camels', 5, -1),
    pasabag: (f) => { f.put('cp_pasabag', f.at, f.half + 26, { face: 'road', y: f.groundY(f.at, f.half + 26) - 0.2 }); f.put('cp_pasabag', f.at + 40, -(f.half + 36), { face: 'road', y: f.groundY(f.at + 40, -(f.half + 36)) - 0.3, scale: 0.8 }); },
    lofts: (f) => { const d = -(f.half + 30); f.put('cp_cliff', f.at, d, { face: 'road', y: f.groundY(f.at, d) - 1 }); },
    horses: (f) => { const d = f.half + 11; f.put('cp_horses', f.at, d, { face: 'road', y: f.groundY(f.at, d) }); },
    launch(f) {
      f.put('cp_landingsign', f.at - 6, f.half + 4, { face: 'driver', y: f.roadY(f.at) - 0.1 });
      f.put('cp_inflate', f.at + 14, f.half + 22, { rot: -0.4, y: f.groundY(f.at + 14, f.half + 22) });
      f.put('cp_inflate', f.at + 40, -(f.half + 26), { rot: 0.7, y: f.groundY(f.at + 40, -(f.half + 26)) });
      return ascend(f, [['cp_balloonA', 30, f.half + 44, 0.2], ['cp_balloonB', 66, -(f.half + 52), 3], ['cp_balloonC', 100, f.half + 26, 8]]);
    },
    liftoff(f) { return ascend(f, [['cp_balloonC', 0, -(f.half + 34), 6], ['cp_balloonA', 45, f.half + 58, 18], ['cp_balloonB', 90, -(f.half + 72), 30]]); },
    pumpkins: (f) => { const d = f.half + 7; f.put('cp_tractor', f.at, d, { face: 'along', y: f.groundY(f.at, d) }); for (let i = 0; i < 40; i++) { const s = f.at - 16 + f.rnd() * 36, dd = f.half + 9 + f.rnd() * 14; f.put('cp_pumpkin', s, dd, { y: f.groundY(s, dd), rot: f.rnd() * 6 }); } },
    pottery: placer('cp')('pottery', 3.8, 1),
    drying: placer('cp')('drying', 3.6, -1),
    serai: (f) => { f.put('cp_serai', f.at, f.half + 30, { face: 'road', y: f.roadY(f.at) - 0.2 }); },
    uchisar: (f) => { const d = -(f.half + 82), s = f.at + 30; f.put('cp_uchisar', s, d, { face: 'road', y: f.groundY(s, d) - 1.5, scale: 1.15 }); },
  };

  return {
    parts, populate, events,
    backdrop(b) {
      // Mount Erciyes under snow, and the flat-topped pink and white tuff tables around the valleys
      const volcano = (x, z) => { const az = Math.atan2(z, x) / b.DEG, u = Math.abs(((az + 62 + 540) % 360) - 180) / 24; return u < 1 ? 430 * Math.pow(1 - u, 1.5) * (0.85 + 0.25 * b.ridged(x / 160, z / 160)) : 0; };
      b.range({ r0: 2200, r1: 2900, na: 900, nr: 30, height: (x, z, th, t) => b.crest(t, x, z) * volcano(x, z) }, { rock: '#6a6470', rock2: '#7c7480', snow: '#f2f0f6', snowLine: 175, snowAmt: 1, streak: 0.9, haze: 0.5, bump: 0.8, mist: 0.6 }, -34);
      for (const [r0, r1, h, haze, order, seed] of [[880, 1100, 66, 0.2, -22, 1], [1300, 1650, 105, 0.42, -26, 6]]) {
        b.range({ r0, r1, na: 1080, nr: 20, height: (x, z, th, t) => { const mesa = b.step(-0.05, 0.22, b.fbm(x / 330 + seed, z / 330)); const flute = 0.86 + 0.2 * b.ridged(x / 34, z / 34); return b.crest(t, x, z) * b.sunGap(th, 0.4) * h * (0.14 + 0.86 * mesa) * flute; } },
          { rock: '#d0aa88', rock2: '#e8d4b4', veg: '#8a7a4a', vegLine: 14, vegAmt: 0.7, strata: 0.8, haze, bump: 1.0, mist: 0.35 }, order);
      }
    },
    setNight() {},
  };
}

// gentle dry country that lifts into valley rims
const CP_ROLL = hills({ amp: 13, from: 20, reach: 75, scale: 95, rise: 9 });
const CP_FLAT = hills({ amp: 7, from: 55, reach: 130, scale: 140, rise: 6 });

const CAPPADOCIA = {
  id: 'tr-cappadocia', country: 'Thổ Nhĩ Kỳ', name: 'Cappadocia', flag: '🇹🇷', continent: 'middle-east', leftHand: false,
  blurb: 'Khinh khí cầu bay lên lúc bình minh giữa những ống khói cổ tích ở Göreme',
  kind: ['desert', 'canyon', 'village', 'monument'], season: 'autumn',
  road: { lanes: 2, laneWidth: 3.1, shoulder: 0.4, surface: 'asphalt', bend: 0.7, markings: { centre: 'dashed-white', edge: 'white' }, height: (s) => 7 + 1.5 * Math.sin(s / 310) - 3.5 * smooth(3900, 4300, s) * (1 - smooth(4900, 5300, s)) },
  water: { level: 0, color: '#8a5a3c', mix: 0.75, waves: 0.14 },
  times: { dawn: 7, sunset: 3, day: 2, night: 1 },
  weather: { clear: 7, overcast: 1.5, rain: 0.4, storm: 0, snow: 0.3, fog: 0.6 },
  air: { tint: '#e4c4ac', mix: 0.11, near: 240, far: 1400 },
  life: [],
  traffic: {
    density: 0.35,
    mix: { hatch: 4, sedan: 4, suv: 2, minivan: 3, van: 2, pickup: 1, boxtruck: 0.6, bus: 1.2, moto: 0.6, scooter: 0.5 },
  },
  people: { density: 0.45, dress: ['quần şalvar và khăn trùm hoa', 'sơ mi và mũ lưỡi trai', 'áo khoác nhẹ', 'đồ du khách'], activities: ['làm gốm', 'dệt thảm', 'cán gözleme', 'uống çay chơi tavla', 'thu hoạch bí lấy hạt', 'chuẩn bị khinh khí cầu'] },
  signs: { style: 'vienna', lang: 'tr', name: 'GÖREME', alt: 'Nevşehir', board: { bg: '#1c4f9c' } },
  authentic: {
    cavehotel: 'Khách sạn hang đục trong đá túp, sân thượng trải kilim',
    carpets: 'Thảm và kilim dệt tay treo bán ở Göreme',
    teagarden: 'Quán çay ly hoa tulip và bàn cờ tavla',
    dondurma: 'Kem dẻo Maraş và màn trêu khách bằng que dài',
    gozleme: 'Phụ nữ cán bánh gözleme nướng trên chảo sac',
    village_mosque: 'Thánh đường làng bằng đá vàng với một tháp minaret mảnh',
    balloons: 'Khinh khí cầu Cappadocia bay mỗi sáng sớm lặng gió',
    launch: 'Bãi phóng khinh khí cầu: quạt thổi, lửa đốt, đội mặt đất',
    liftoff: 'Khinh khí cầu vừa rời mặt đất ngay bên đường',
    pottree: 'Cây treo bình gốm và mắt xanh nazar trừ tà bên rìa thung lũng',
    camels: 'Lạc đà cho khách chụp ảnh ở Göreme',
    pasabag: 'Paşabağ, thung lũng Thầy Tu với ống khói nhiều đầu đội mũ bazan',
    lofts: 'Vách đá đục tổ chim bồ câu lấy phân bón vườn',
    horses: 'Cappadocia nghĩa là xứ của những con ngựa đẹp',
    pumpkins: 'Mùa thu nông dân bổ bí lấy hạt trên đồng Nevşehir',
    pottery: 'Avanos làm gốm từ đất sét đỏ sông Kızılırmak trên bàn xoay đạp chân',
    drying: 'Phơi mơ, nho và ớt để dành mùa đông',
    serai: 'Sarıhan, quán trọ thương đoàn Seljuk trên Con đường Tơ lụa gần Avanos',
    uchisar: 'Lâu đài đá Uçhisar, điểm cao nhất vùng, đục đầy hang',
    birds: 'Bồ câu của thung lũng Bồ Câu',
  },
  route: {
    length: 6200, limit: 50,
    zones: [{ from: 0, limit: 35 }, { from: 1300, limit: 50 }, { from: 4000, limit: 40 }, { from: 5000, limit: 55 }],
    blend: 110,
    segments: [
      { at: 0, id: 'goreme', name: 'Phố hang Göreme', pavement: 2.4, kerb: '#d8c098', terrain: sides(hills({ amp: 7, from: 24, reach: 70, scale: 90, rise: 8 })),
        ground: { pave: ['paving', [1.2, 0.98, 0.74]], verge: ['sand', [1.1, 0.94, 0.72]], land: ['sand', [1.14, 0.96, 0.72]] },
        plants: [
          { kind: 'cp_poplarG', per100: 3, d: [18, 40], scale: [0.7, 1.1] },
          { kind: 'broad', per100: 4, d: [16, 50], h: [4, 7], tints: ['#d8c050', '#a8b060', '#c89040'] },
          { kind: 'cp_dry', per100: 14, d: [14, 40], scale: [0.6, 1.2] },
        ] },
      { at: 1300, id: 'valley', name: 'Thung lũng Paşabağ', pavement: 0, verge: 2,
        terrain: sides(CP_ROLL),
        ground: { verge: ['sand', [1.16, 0.96, 0.72]], land: ['sand', [1.2, 1.02, 0.76]], rock: { above: 9, tint: [1.45, 1.2, 0.92] } },
        plants: [
          { kind: 'cp_vine', per100: 48, d: [6, 34], scale: [0.7, 1.1], bias: 1 },
          { kind: 'cp_dry', per100: 40, d: [5, 60], scale: [0.6, 1.4], bias: 1 },
          { kind: 'grass', per100: 170, d: [4.4, 26], h: [0.2, 0.55], tint: '#d8c078' },
          { kind: 'bush', per100: 10, d: [9, 50], h: [0.7, 1.6], tints: ['#b8a860', '#98a060', '#c89048'] },
          { kind: 'broad', per100: 3, d: [14, 70], h: [3, 6], tints: ['#d8b840', '#c88830'] },
          { kind: 'cp_poplarG', per100: 2, d: [30, 70], scale: [0.7, 1] },
        ] },
      { at: 2700, id: 'launch', name: 'Bãi khinh khí cầu lúc bình minh', pavement: 0, verge: 2,
        terrain: sides(CP_FLAT),
        ground: { verge: ['sand', [1.12, 0.94, 0.7]], land: ['soil', [1.3, 1.08, 0.8]] },
        plants: [
          { kind: 'grass', per100: 90, d: [4.4, 40], h: [0.2, 0.5], tint: '#d8c078', bias: 1 },
          { kind: 'cp_dry', per100: 24, d: [6, 70], scale: [0.6, 1.2], bias: 1 },
          { kind: 'cp_poplarG', per100: 5, d: [56, 90], scale: [0.8, 1.2] },
        ] },
      { at: 4000, id: 'river', name: 'Avanos bên sông Đỏ Kızılırmak', pavement: 2.2, kerb: '#d0b088', verge: 1.4,
        terrain: sides(river({ from: 11, width: 62, depth: 2.4, bank: 1.6, far: 6 }), hills({ amp: 5, from: 40, reach: 120, rise: 6 })),
        ground: { pave: ['paving', [1.15, 0.92, 0.7]], verge: ['sand', [1.05, 0.88, 0.66]], land: ['sand', [1.1, 0.92, 0.68]], shore: ['soil', [1.1, 0.78, 0.55]] },
        plants: [
          { kind: 'broad', per100: 12, d: [7.4, 10], side: 'left', h: [5, 8], tints: ['#c8c858', '#98ac58', '#d8a840'] },
          { kind: 'cp_poplarG', per100: 6, d: [76, 100], side: 'left', scale: [0.8, 1.3] },
          { kind: 'cp_poplar', per100: 7, d: [78, 130], side: 'left', scale: [0.8, 1.2] },
          { kind: 'broad', per100: 14, d: [80, 140], side: 'left', h: [5, 9], tints: ['#a8b058', '#c89838'] },
          { kind: 'grass', per100: 50, d: [6, 12], side: 'left', h: [0.4, 0.9], tint: '#c8b868', wet: true },
        ] },
      { at: 5000, id: 'uchisar', name: 'Đường lên Uçhisar', pavement: 0, verge: 2,
        terrain: sides(hills({ amp: 8, from: 24, reach: 90, scale: 90, rise: 3 }), hills({ amp: 10, from: 20, reach: 80, scale: 110, rise: 8 })),
        ground: { verge: ['sand', [1.16, 0.96, 0.72]], land: ['sand', [1.18, 1.0, 0.76]], rock: { above: 9, tint: [1.45, 1.18, 0.9] } },
        plants: [
          { kind: 'cp_vine', per100: 26, d: [7, 30], scale: [0.7, 1], bias: 1 },
          { kind: 'cp_dry', per100: 30, d: [5, 60], scale: [0.6, 1.3] },
          { kind: 'grass', per100: 70, d: [4.4, 18], h: [0.2, 0.45], tint: '#d8c078' },
          { kind: 'cp_poplarG', every: 24, d: [6.4, 6.8], side: 'right', scale: [0.75, 0.95] },
          { kind: 'broad', per100: 4, d: [12, 60], h: [3, 6], tints: ['#d8b840', '#b87028'] },
        ] },
    ],
    events: [
      { at: 80, kind: 'balloons', name: 'Trời đầy khinh khí cầu', lead: 900, trail: 500, params: { d: -120, count: 30, height: 110 } },
      { at: 200, span: 16, kind: 'cavehotel', name: 'Khách sạn hang đá', clear: [3, 24] },
      { at: 370, span: 10, kind: 'carpets', name: 'Tiệm thảm kilim', clear: [3, 10] },
      { at: 540, span: 10, kind: 'teagarden', name: 'Quán trà đàn ông chơi tavla', clear: [[-11, -3]] },
      { at: 710, span: 8, kind: 'dondurma', name: 'Kem Maraş', clear: [3, 8] },
      { at: 880, span: 24, kind: 'village_mosque', name: 'Thánh đường làng', lead: 700, clear: [3, 28] },
      { at: 1060, span: 8, kind: 'gozleme', name: 'Bánh gözleme nóng', clear: [[-10, -3]] },
      { at: 1220, span: 10, kind: 'pottree', name: 'Cây treo bình và mắt nazar', clear: [3, 11] },
      { at: 1420, span: 10, kind: 'camels', name: 'Lạc đà chờ khách', clear: [[-13, -3]] },
      { at: 1620, span: 50, kind: 'pasabag', name: 'Ống khói cổ tích Paşabağ', lead: 900, trail: 250, clear: [[18, 40], [-48, -28]] },
      { at: 1850, span: 24, kind: 'lofts', name: 'Vách tổ bồ câu', lead: 600, clear: [[-40, -10]] },
      { at: 2000, kind: 'birds', name: 'Đàn bồ câu', params: { d: -34, count: 30, height: 14, color: '#c8ccd4', size: 0.8 } },
      { at: 2180, span: 20, kind: 'horses', name: 'Trại ngựa', clear: [3, 18] },
      { at: 2370, span: 12, kind: 'pottree', name: 'Cây may mắn bên đường', clear: [3, 11] },
      { at: 2540, span: 8, kind: 'teagarden', name: 'Nghỉ chân uống çay', clear: [[-11, -3]] },
      { at: 2780, span: 110, kind: 'launch', name: 'Bơm khinh khí cầu', lead: 600, trail: 260, clear: [[4, 36], [-40, -6]] },
      { at: 3060, kind: 'balloons', name: 'Khinh khí cầu khắp chân trời', lead: 800, trail: 500, params: { d: 100, count: 34, height: 90 } },
      { at: 3200, span: 90, kind: 'liftoff', name: 'Cất cánh sát bên đường', lead: 500, trail: 260 },
      { at: 3440, span: 24, kind: 'pumpkins', name: 'Thu hoạch bí lấy hạt', clear: [3, 26] },
      { at: 3640, span: 90, kind: 'liftoff', name: 'Sắc màu bay lên', lead: 500, trail: 260 },
      { at: 3840, span: 24, kind: 'pumpkins', name: 'Đồng bí vàng', clear: [3, 26] },
      { at: 4060, span: 12, kind: 'pottery', name: 'Xưởng gốm Avanos', clear: [3, 11] },
      { at: 4230, span: 10, kind: 'drying', name: 'Phơi mơ và ớt', clear: [[-11, -3]] },
      { at: 4400, span: 10, kind: 'pottree', name: 'Sân gốm', clear: [3, 11] },
      { at: 4560, span: 10, kind: 'carpets', name: 'Kilim đỏ', clear: [3, 10] },
      { at: 4740, span: 40, kind: 'serai', name: 'Quán trọ thương đoàn Sarıhan', lead: 900, trail: 250, clear: [3, 48] },
      { at: 4940, span: 10, kind: 'gozleme', name: 'Gözleme ven đường', clear: [[-10, -3]] },
      { at: 5130, span: 10, kind: 'camels', name: 'Lạc đà trên đồi', clear: [[-13, -3]] },
      { at: 5300, span: 24, kind: 'lofts', name: 'Vách đá đục hang', lead: 600, clear: [[-40, -10]] },
      { at: 5520, span: 60, kind: 'uchisar', name: 'Lâu đài đá Uçhisar', lead: 1200, trail: 300, clear: [[-130, -40]] },
      { at: 5720, span: 20, kind: 'horses', name: 'Ngựa dưới chân lâu đài', clear: [3, 18] },
      { at: 5900, kind: 'balloons', name: 'Khí cầu trên thung lũng', lead: 800, trail: 300, params: { d: 90, count: 20, height: 80 } },
      { at: 6060, span: 10, kind: 'drying', name: 'Mái nhà phơi nắng', clear: [[-11, -3]] },
    ],
  },
  init: cappadociaInit,
};
