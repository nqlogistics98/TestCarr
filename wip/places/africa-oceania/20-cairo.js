/* ################################ CAIRO: al-Muizz street, the Citadel, the Nile and Giza ################################ */
const CA_STONE = ['#d8b88a', '#c9a473', '#e2c79c', '#bd9a6c'];
// pointed arch outline (four-centred), as [x, y] pairs from the right foot over to the left foot
const pointed = (x, w, spring, rise, n = 7) => {
  const out = [];
  for (let i = 0; i <= n; i++) { const t = i / n; out.push([x + (w / 2) * Math.cos(t * Math.PI / 2), spring + rise * Math.sin(t * Math.PI / 2) ** 0.85]); }
  for (let i = n - 1; i >= 0; i--) { const t = i / n; out.push([x - (w / 2) * Math.cos(t * Math.PI / 2), spring + rise * Math.sin(t * Math.PI / 2) ** 0.85]); }
  return out;
};
const archHole = (x, w, spring, rise, foot = 0.01) => [[x - w / 2, foot], [x + w / 2, foot], ...pointed(x, w, spring, rise)];
// the turned-wood oriel window of old Cairo
function mashrabiya(b, x, y, z, w, h, out = 0.75) {
  const wood = 'wood#6a4526', dark = 'wood#4a2e18';
  b.box(x - w / 2 - 0.08, y - 0.14, z, x + w / 2 + 0.08, y, z + out + 0.08, dark, { bottom: true });
  for (const s of [-0.8, 0, 0.8]) b.beam(V(x + (s * w) / 2, y - 0.75, z + 0.02), V(x + (s * w) / 2, y - 0.12, z + out - 0.1), 0.11, dark);
  const n = Math.max(2, Math.round(w / 0.75));
  for (let i = 0; i < n; i++) {
    const x0 = x - w / 2 + (i * w) / n, x1 = x0 + w / n;
    for (const [y0, y1] of [[y, y + h * 0.3], [y + h * 0.33, y + h]]) b.quad(V(x0 + 0.04, y0, z + out), V(x1 - 0.04, y0, z + out), V(x1 - 0.04, y1, z + out), V(x0 + 0.04, y1, z + out), 'lattice#a87448');
    b.beam(V(x0, y, z + out + 0.02), V(x0, y + h, z + out + 0.02), 0.07, wood);
  }
  for (const s of [-1, 1]) b.quad(V(x + (s * w) / 2, y, z + (s > 0 ? out : 0)), V(x + (s * w) / 2, y, z + (s > 0 ? 0 : out)), V(x + (s * w) / 2, y + h, z + (s > 0 ? 0 : out)), V(x + (s * w) / 2, y + h, z + (s > 0 ? out : 0)), 'lattice#94633c');
  b.beam(V(x + w / 2, y, z + out), V(x + w / 2, y + h, z + out), 0.07, wood);
  b.box(x - w / 2 - 0.14, y + h, z, x + w / 2 + 0.14, y + h + 0.13, z + out + 0.16, dark, { bottom: true });
  b.box(x - w / 2 - 0.02, y + h + 0.13, z, x + w / 2 + 0.02, y + h + 0.32, z + out * 0.7, wood);
}
// a stone house of the old city: striped arched shopfront below, oriels above
function cairoHouse(b, v, sign, rnd) {
  const w = [7.2, 9, 6, 8][v % 4], floors = [3, 3, 4, 2][v % 4], d = 7, gf = 3.6, fh = 3, H = gf + (floors - 1) * fh;
  const stone = `stone${CA_STONE[v % 4]}`, zf = 0;
  const bays = v % 4 === 2 ? 1 : 2, bw = w / bays;
  const holes = [];
  for (let i = 0; i < bays; i++) holes.push(archHole(-w / 2 + (i + 0.5) * bw, bw * 0.68, 2.05, 0.9));
  wallWithHoles(b, [[-w / 2, -0.4], [w / 2, -0.4], [w / 2, gf], [-w / 2, gf]], holes, zf - 0.4, zf, stone);
  for (let i = 0; i < bays; i++) {
    const x = -w / 2 + (i + 0.5) * bw, aw = bw * 0.68;
    b.quad(V(x - aw / 2, 0, zf - 0.7), V(x + aw / 2, 0, zf - 0.7), V(x + aw / 2, 3.0, zf - 0.7), V(x - aw / 2, 3.0, zf - 0.7), i === 1 && v % 2 ? 'door#6a4a2c' : 'shop');
    // ablaq: alternating dark and pale voussoirs round the arch
    const pts = pointed(x, aw + 0.02, 2.05, 0.91, 8), out = pointed(x, aw + 0.6, 2.05, 1.2, 8);
    for (let k = 0; k < pts.length - 1; k++) b.quad(V(out[k][0], out[k][1], zf + 0.03), V(out[k + 1][0], out[k + 1][1], zf + 0.03), V(pts[k + 1][0], pts[k + 1][1], zf + 0.03), V(pts[k][0], pts[k][1], zf + 0.03), k % 2 ? 'stone#8a4a38' : 'stone#e8d8b4');
  }
  // banded courses
  for (let y = 0.25; y < gf - 0.2; y += 0.62) for (const s of [-1, 1]) b.box(s * w / 2 - (s > 0 ? 0.34 : 0), y, zf - 0.02, s * w / 2 + (s > 0 ? 0 : 0.34), y + 0.3, zf + 0.04, 'stone#9a5a40');
  b.box(-w / 2 - 0.06, gf - 0.14, zf - 0.1, w / 2 + 0.06, gf + 0.14, zf + 0.14, 'stone#b08a5c');
  if (sign) b.sign(sign, 0, gf - 0.38, zf + 0.09, { width: Math.min(w * 0.6, sign.w), back: false });
  b.facade({ x0: -w / 2, x1: w / 2, y0: gf, z: zf, floors: floors - 1, fh, bays: v % 4 === 2 ? 2 : 3, wall: v % 4 === 1 ? 'plaster#d8c0a0' : stone, win: v % 2 ? 'shutters#5a7a6a' : 'lattice#8a5c38', ww: 0.46, wh: 0.6, frame: 'wood#5a3c24' });
  mashrabiya(b, v % 2 ? -w / 6 : 0, gf + 0.55, zf, w * (v % 2 ? 0.42 : 0.55), 2.0, 0.8);
  if (floors > 3) mashrabiya(b, w / 5, gf + fh + 0.55, zf, w * 0.34, 1.8, 0.6);
  // sides, back, parapet with little merlons
  for (const s of [-1, 1]) b.quad(V(s * w / 2, -0.4, s > 0 ? zf : -d), V(s * w / 2, -0.4, s > 0 ? -d : zf), V(s * w / 2, H, s > 0 ? -d : zf), V(s * w / 2, H, s > 0 ? zf : -d), stone);
  b.quad(V(w / 2, -0.4, -d), V(-w / 2, -0.4, -d), V(-w / 2, H, -d), V(w / 2, H, -d), stone);
  b.quad(V(-w / 2, H, zf), V(w / 2, H, zf), V(w / 2, H, -d), V(-w / 2, H, -d), 'concrete#b8a488');
  for (let x = -w / 2 + 0.25; x < w / 2 - 0.2; x += 0.62) prism(b, [[zf - 0.24, H], [zf - 0.24, H + 0.55], [zf - 0.12, H + 0.75], [zf, H + 0.55], [zf, H]], x, x + 0.36, stone);
  // a cloth shade stretched over the shopfront
  if (rnd() < 0.7) {
    const c = ['#a8382a', '#2a5a7a', '#c8922c', '#4a6a3a'][(rnd() * 4) | 0], x0 = -w / 2 + 0.3, x1 = w / 2 - 0.3;
    b.quad(V(x0, gf - 0.85, zf + 1.6), V(x1, gf - 0.85, zf + 1.6), V(x1, gf - 0.25, zf + 0.05), V(x0, gf - 0.25, zf + 0.05), `fabric${c}`, { double: true });
    for (const x of [x0, x1]) b.beam(V(x, 0, zf + 1.6), V(x, gf - 0.85, zf + 1.6), 0.04, 'wood#5a4028');
  }
}
// a minaret of the Mamluk kind: square foot, eight-sided shaft, round shaft, pavilion and bulb
function minaret(b, x, y, z, h, { stone = 'stone#d2b286', ott = false } = {}) {
  const k = h / 40;
  const gallery = (yy, r) => {
    b.lathe(x, y + yy, z, [[r * 0.72, -1.3 * k], [r * 0.9, -0.9 * k], [r * 0.86, -0.85 * k], [r * 1.2, -0.45 * k], [r * 1.15, -0.4 * k], [r * 1.5, 0], [r * 1.5, 0.12 * k], [r * 0.6, 0.12 * k]], stone, { seg: 16, flat: true });
    for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; b.beam(V(x + Math.sin(a) * r * 1.42, y + yy + 0.1 * k, z + Math.cos(a) * r * 1.42), V(x + Math.sin(a) * r * 1.42, y + yy + 1.1 * k, z + Math.cos(a) * r * 1.42), 0.14 * k, stone); }
    b.lathe(x, y + yy + 1.05 * k, z, [[r * 1.5, 0], [r * 1.5, 0.22 * k]], stone, { seg: 16, flat: true });
  };
  if (ott) { // the pencil minarets of Muhammad Ali's mosque
    b.lathe(x, y, z, [[2.0 * k, 0], [1.75 * k, h * 0.8], [1.6 * k, h * 0.8]], 'stone#e0d0ac', { seg: 14 });
    gallery(h * 0.36, 1.85 * k); gallery(h * 0.66, 1.75 * k);
    b.lathe(x, y + h * 0.8, z, [[2.0 * k, 0], [1.6 * k, 1 * k], [0.02, h * 0.2]], 'metal#8c97a2', { seg: 14 });
    b.cyl(x, y + h, z, 0.09, 0.05, 2 * k, 'metal#c8a03c', { seg: 6 });
    return;
  }
  b.box(x - 2.4 * k, y, z - 2.4 * k, x + 2.4 * k, y + h * 0.3, z + 2.4 * k, stone);
  b.lathe(x, y + h * 0.3, z, [[2.3 * k, 0], [2.0 * k, h * 0.24]], stone, { seg: 8, flat: true });
  gallery(h * 0.54, 2.0 * k);
  b.lathe(x, y + h * 0.54, z, [[1.55 * k, 0], [1.4 * k, h * 0.2]], stone, { seg: 16 });
  for (let r = 0; r < 5; r++) b.lathe(x, y + h * (0.57 + r * 0.033), z, [[1.6 * k, 0], [1.6 * k, 0.16 * k]], 'stone#a86848', { seg: 16, flat: true });
  gallery(h * 0.74, 1.45 * k);
  for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; b.cyl(x + Math.sin(a) * 0.95 * k, y + h * 0.74, z + Math.cos(a) * 0.95 * k, 0.16 * k, 0.14 * k, h * 0.11, stone, { seg: 7 }); }
  b.lathe(x, y + h * 0.85, z, [[1.3 * k, 0], [1.35 * k, 0.5 * k], [0.55 * k, 1 * k], [0.5 * k, 1.8 * k], [1.0 * k, 2.8 * k], [0.95 * k, 3.6 * k], [0.45 * k, 4.6 * k], [0.04, 5.2 * k]], stone, { seg: 14 });
  b.cyl(x, y + h * 0.85 + 5.1 * k, z, 0.07, 0.04, 1.6 * k, 'metal#c8a03c', { seg: 6 });
  b.lathe(x, y + h * 0.85 + 6.2 * k, z, [[0.01, -0.28], [0.24, 0], [0.01, 0.28]], 'metal#c8a03c', { seg: 8 });
}
const onionDome = (b, x, y, z, r, mat, { h = r * 1.25, seg = 24, ribs = false } = {}) => {
  b.lathe(x, y, z, [[r, 0], [r * 1.03, h * 0.18], [r * 0.99, h * 0.4], [r * 0.86, h * 0.62], [r * 0.6, h * 0.81], [r * 0.3, h * 0.93], [0.03, h]], mat, { seg, flat: ribs });
  b.cyl(x, y + h - 0.1, z, r * 0.03, r * 0.01, r * 0.3, 'metal#c8a03c', { seg: 6 });
  b.lathe(x, y + h + r * 0.16, z, [[0.01, -r * 0.06], [r * 0.055, 0], [0.01, r * 0.06]], 'metal#c8a03c', { seg: 7 });
};
// the front of a Mamluk mosque: tall portal with stalactite hood, striped stone, dome and minaret
function cairoMosque(b) {
  const stone = 'stone#d4b688', band = 'stone#9a5a40', w = 22;
  b.box(-w / 2, -0.5, -14, w / 2, 11.5, -1.2, stone);
  wallWithHoles(b, [[-w / 2, -0.5], [w / 2, -0.5], [w / 2, 11.5], [-w / 2, 11.5]], [archHole(5.2, 3.6, 7.2, 2.4), ...[-8.2, -4.9, -1.6].map((x) => archHole(x, 1.5, 4.8, 1, 1.4))], -1.2, 0, stone);
  for (const x of [-8.2, -4.9, -1.6]) {
    b.quad(V(x - 0.75, 1.4, -0.8), V(x + 0.75, 1.4, -0.8), V(x + 0.75, 5.8, -0.8), V(x - 0.75, 5.8, -0.8), 'lattice#6a5038');
    b.box(x - 1, 1.2, -0.1, x + 1, 1.42, 0.14, stone);
    b.opening(x - 0.5, 7.4, x + 0.5, 9.2, 0.001, 'archwindow', { wall: stone, depth: 0.12 });
  }
  // the portal: steps, door, muqarnas tiers inside the arch
  b.quad(V(3.4, 0, -1.19), V(7, 0, -1.19), V(7, 10, -1.19), V(3.4, 10, -1.19), 'stone#c2a070');
  b.quad(V(4.2, 0.6, -1.15), V(6.2, 0.6, -1.15), V(6.2, 4.4, -1.15), V(4.2, 4.4, -1.15), 'door#5a3a22');
  for (let t = 0; t < 4; t++) for (let i = 0; i < 6 - t; i++) {
    const span = 3.5 - t * 0.75, x = 5.2 - span / 2 + (i + 0.5) * (span / (6 - t));
    b.lathe(x, 6.4 + t * 0.66, -1.15 + t * 0.25, [[0.02, 0], [span / (6 - t) * 0.55, 0.5], [span / (6 - t) * 0.55, 0.66]], t % 2 ? 'stone#e8d4ac' : 'stone#b48c5c', { seg: 6, flat: true });
  }
  for (let i = 0; i < 3; i++) b.box(3.2 - i * 0.3, -0.5, -1.2, 7.2 + i * 0.3, 0.6 - i * 0.2, 0.3 + i * 0.35, stone);
  for (let y = 0.3; y < 10.6; y += 1.0) { b.box(-w / 2, y, 0, 3.3, y + 0.36, 0.03, band); b.box(7.1, y, 0, w / 2, y + 0.36, 0.03, band); }
  b.box(-w / 2 - 0.1, 11.3, -1.3, w / 2 + 0.1, 11.9, 0.25, stone);
  for (let x = -w / 2 + 0.3; x < w / 2 - 0.3; x += 0.75) prism(b, [[-0.2, 11.9], [-0.2, 12.45], [-0.1, 12.75], [0.05, 12.45], [0.05, 11.9]], x, x + 0.45, stone);
  b.cyl(-5.5, 11.5, -8, 4.6, 4.6, 2.6, stone, { seg: 16 });
  for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; b.box(-5.5 + Math.sin(a) * 4.55 - 0.3, 12.3, -8 + Math.cos(a) * 4.55 - 0.3, -5.5 + Math.sin(a) * 4.55 + 0.3, 13.5, -8 + Math.cos(a) * 4.55 + 0.3, 'archwindow'); }
  onionDome(b, -5.5, 14.1, -8, 4.5, 'stone#cbb08a', { h: 6.6, seg: 28, ribs: true });
  minaret(b, 10.2, -0.5, -2.6, 36);
}
function souk(b, rnd, sign) {
  // a stall of the khan: brass lanterns overhead, spice cones, hanging cloth
  b.box(-1.7, 0, -0.7, 1.7, 0.8, 0.5, 'wood#6a4a2c');
  const spices = ['#c85a1c', '#e8b020', '#a8281c', '#6a7a2c', '#8a5a2c', '#d8c48a'];
  for (let i = 0; i < 9; i++) {
    const x = -1.45 + (i % 5) * 0.72 + (i > 4 ? 0.35 : 0), z = i > 4 ? -0.42 : 0.12;
    b.cyl(x, 0.8, z, 0.3, 0.32, 0.14, 'fabric#c8b48a', { seg: 9 });
    b.lathe(x, 0.93, z, [[0.27, 0], [0.16, 0.2], [0.02, 0.44]], `plaster${spices[(i + (rnd() * 6 | 0)) % 6]}`, { seg: 9 });
  }
  for (const x of [-1.8, 1.8]) b.cyl(x, 0, -0.7, 0.04, 0.04, 2.7, 'wood#4a3422', { seg: 6 });
  b.quad(V(-1.95, 2.35, 0.9), V(1.95, 2.35, 0.9), V(1.95, 2.75, -0.8), V(-1.95, 2.75, -0.8), 'fabric#8a2c2c', { double: true });
  for (let i = 0; i < 6; i++) {
    const x = -1.5 + i * 0.6, y = 1.75 + (i % 2) * 0.22, c = i % 3 === 0 ? '#ff9a2a' : i % 3 === 1 ? '#ffd060' : '#e8603a';
    b.beam(V(x, 2.5, 0.55), V(x, y + 0.42, 0.55), 0.012, 'metal#4a3a1c');
    b.lathe(x, y, 0.55, [[0.03, 0], [0.14, 0.1], [0.12, 0.28], [0.15, 0.32], [0.03, 0.44]], { l: 'paint', c, glow: 1.5 }, { seg: 6, flat: true });
    for (let k = 0; k < 6; k++) { const a = (k / 6) * TAU; b.beam(V(x + Math.sin(a) * 0.14, y + 0.08, 0.55 + Math.cos(a) * 0.14), V(x + Math.sin(a) * 0.125, y + 0.3, 0.55 + Math.cos(a) * 0.125), 0.016, 'metal#9a7a2c'); }
  }
  if (sign) b.sign(sign, 0, 2.95, -0.2, { width: 2.2 });
}
function ahwa(b) {
  // pavement cafe: marble-topped tables, bentwood chairs, tea glasses and a shisha
  for (const x of [-1.2, 1.2]) {
    b.cyl(x, 0, 0, 0.04, 0.04, 0.7, 'metal#2a2a2a', { seg: 6 });
    b.cyl(x, 0, 0, 0.24, 0.05, 0.05, 'metal#2a2a2a', { seg: 8 });
    b.cyl(x, 0.7, 0, 0.38, 0.38, 0.04, 'marble', { seg: 16 });
    b.cyl(x + 0.1, 0.74, 0.05, 0.035, 0.04, 0.1, 'paint#8a3a14', { seg: 7 });
    for (const a of [-1.5, 1.6]) b.at(x + Math.sin(a) * 0.75, 0, Math.cos(a) * 0.4, a + Math.PI, () => {
      for (const [px, pz] of [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]]) b.beam(V(px, 0, pz), V(px * 0.9, 0.45, pz * 0.9), 0.035, 'wood#4a2a16');
      b.cyl(0, 0.45, 0, 0.21, 0.21, 0.035, 'wood#6a4222', { seg: 12 });
      b.beam(V(-0.17, 0.48, -0.17), V(-0.15, 0.95, -0.22), 0.035, 'wood#4a2a16'); b.beam(V(0.17, 0.48, -0.17), V(0.15, 0.95, -0.22), 0.035, 'wood#4a2a16'); b.beam(V(-0.16, 0.92, -0.22), V(0.16, 0.92, -0.22), 0.05, 'wood#4a2a16');
    });
  }
  b.lathe(0, 0, 0.5, [[0.14, 0], [0.19, 0.12], [0.06, 0.28], [0.03, 0.34], [0.03, 0.72], [0.09, 0.76], [0.06, 0.84], [0.02, 0.86]], 'metal#b8902c', { seg: 10 });
  tube(b, [V(0, 0.4, 0.5), V(0.35, 0.3, 0.62), V(0.7, 0.55, 0.3), V(0.95, 0.75, 0.15)], 0.018, 0.018, 'fabric#5a1a2a', 5);
}
function breadCart(b, rnd) {
  // racks of flat baladi loaves cooling on palm-frond crates
  for (const x of [-1, 1]) for (const z of [-0.5, 0.5]) b.beam(V(x, 0, z), V(x * 0.95, 1.6, z * 0.9), 0.045, 'wood#a8864c');
  for (const y of [0.55, 1.05, 1.55]) {
    b.box(-1.05, y - 0.04, -0.55, 1.05, y, 0.55, 'thatch#c8a45c', { bottom: true });
    for (let i = 0; i < 16; i++) {
      const x = rr(rnd, -0.85, 0.85), z = rr(rnd, -0.38, 0.38);
      b.cyl(x, y + (i % 3) * 0.028, z, 0.14, 0.13, 0.045, rnd() < 0.5 ? 'plaster#d8a054' : 'plaster#c48a44', { seg: 9 });
    }
  }
}
// a side or back wall that nobody sees up close: flush panes, no reveals
function flank(b, w, d, H, wall, rows, fh, y0 = 0) {
  for (const s of [-1, 1]) {
    b.quad(V(s * w / 2, 0, s * d / 2), V(s * w / 2, 0, -s * d / 2), V(s * w / 2, H, -s * d / 2), V(s * w / 2, H, s * d / 2), wall);
    for (let j = 0; j < rows; j++) for (const z of [-d * 0.26, d * 0.2]) {
      const y = y0 + j * fh + fh * 0.32, x = s * (w / 2 + 0.03);
      b.quad(V(x, y, z + s * 0.55), V(x, y, z - s * 0.55), V(x, y + fh * 0.46, z - s * 0.55), V(x, y + fh * 0.46, z + s * 0.55), 'window');
    }
  }
}
function ironBalcony(b, x0, x1, y, z, mat = 'lattice#62666a') {
  b.quad(V(x0, y, z), V(x1, y, z), V(x1, y + 0.9, z), V(x0, y + 0.9, z), mat, { double: true });
  b.box(x0, y + 0.9, z - 0.04, x1, y + 0.97, z + 0.04, 'metal#26282a');
}
function farBlock(b, w, d, H, wall, fh, trim) {
  b.box(-w / 2, 0, -d / 2, w / 2, H, d / 2, wall);
  for (let y = fh; y < H - 1; y += fh) {
    b.box(-w / 2 - 0.1, y - 0.1, -d / 2 - 0.1, w / 2 + 0.1, y + 0.1, d / 2 + 0.1, trim);
    for (let x = -w / 2 + 1; x < w / 2 - 1.4; x += 2.8) b.quad(V(x, y + 0.6, d / 2 + 0.03), V(x + 1.4, y + 0.6, d / 2 + 0.03), V(x + 1.4, y + 2.3, d / 2 + 0.03), V(x, y + 2.3, d / 2 + 0.03), 'window');
  }
  flank(b, w + 0.01, d, H - 0.1, wall, Math.floor(H / fh) - 1, fh, fh);
}
// the things every Cairo facade collects: air conditioners, washing, a dish or two
function acUnit(b, x, y, z) { b.box(x, y, z, x + 0.82, y + 0.5, z + 0.3, 'paint#dcdcd4'); }
function washing(b, rnd, x, y, z, n = 3) {
  b.beam(V(x, y, z), V(x + n * 0.48, y, z), 0.02, 'metal#555555');
  for (let k = 0; k < n; k++) b.quad(V(x + 0.05 + k * 0.48, y - rr(rnd, 0.5, 0.95), z + 0.02), V(x + 0.45 + k * 0.48, y - rr(rnd, 0.5, 0.95), z + 0.02), V(x + 0.45 + k * 0.48, y, z + 0.01), V(x + 0.05 + k * 0.48, y, z + 0.01), `fabric${pick(rnd, ['#e8e4da', '#3a5a8a', '#a83a2a', '#d8a83c', '#4a7a5a', '#c86888'])}`, { double: true });
}
function dish(b, x, y, z, turn) {
  b.beam(V(x, y, z), V(x, y + 0.8, z), 0.05, 'metal#8a8a88');
  b.at(x, y + 0.82, z, turn, () => { const g = new THREE.SphereGeometry(0.55, 12, 5, 0, TAU, 0, 0.9).rotateX(-2.2); b.mesh(g, 'metal#d8d8d4'); g.dispose(); });
}
function shopFronts(b, rnd, w, z, h, sign) {
  // tall open shops under a concrete lintel: goods out on the pavement, a rolled shutter here and there
  const n = Math.max(2, Math.round(w / 3.2));
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + (i * w) / n, x2 = x + w / n;
    b.opening(x + 0.28, 0.1, x2 - 0.28, h - 0.75, z + 0.01, rnd() < 0.82 ? 'shop' : 'metal#8c9aa0', { wall: 'stone#c8ac84', depth: 0.5, sill: false });
    b.quad(V(x, 0, z), V(x + 0.28, 0, z), V(x + 0.28, h, z), V(x, h, z), 'stone#c8ac84');
    b.quad(V(x2 - 0.28, 0, z), V(x2, 0, z), V(x2, h, z), V(x2 - 0.28, h, z), 'stone#c8ac84');
    b.quad(V(x + 0.28, h - 0.75, z), V(x2 - 0.28, h - 0.75, z), V(x2 - 0.28, h, z), V(x + 0.28, h, z), 'stone#c8ac84');
    if (rnd() < 0.7) {
      const c = pick(rnd, ['#a8382a', '#2a5a7a', '#c8922c', '#3a6a4a', '#e0d8c4']);
      b.quad(V(x + 0.1, h - 1.25, z + 1.25), V(x2 - 0.1, h - 1.25, z + 1.25), V(x2 - 0.1, h - 0.7, z + 0.05), V(x + 0.1, h - 0.7, z + 0.05), `fabric${c}`, { double: true });
    }
    for (let k = 0; k < 4; k++) { const bx = x + 0.4 + rnd() * (w / n - 1); b.box(bx, 0, z + 0.3, bx + 0.45, rr(rnd, 0.3, 0.8), z + 0.75, pick(rnd, ['wood#a8844c', 'paint#c85a2a', 'paint#e8c84a', 'thatch#c8a45c', 'paint#4a7a9a'])); }
  }
  if (sign) b.sign(sign, rr(rnd, -w / 4, w / 4), h - 0.38, z + 0.06, { width: Math.min(sign.w, w * 0.6), back: false });
}
// a block of red brick in a concrete frame, as Cairo builds them: shops below, homes above, the top floor
// left open for the next generation, rebar, water tanks and dishes on the roof
function redBlock(b, rnd, floors = 6, w = 12, d = 9, sign) {
  const fh = 3, H = floors * fh, conc = 'concrete#bfb4a2', brick = tinted('brick#c08468'), z = d / 2, bays = Math.round(w / 3);
  shopFronts(b, rnd, w, z, fh + 0.4, sign);
  b.facade({ x0: -w / 2, x1: w / 2, y0: fh + 0.4, z, floors: floors - 2, fh, bays, wall: brick, win: 'shutters#7a8a7a', ww: 0.46, wh: 0.56, frame: 'wood#e0d8c4', cornice: false });
  b.facade({ x0: -w / 2, x1: w / 2, y0: fh + 0.4, z: z + 0.005, floors: 0, bays, wall: brick });
  const top = fh + 0.4 + (floors - 2) * fh;
  // the open top storey: posts, half-laid courses of brick
  for (let i = 0; i <= bays; i++) { const x = -w / 2 + (i * w) / bays; b.box(x - 0.14, top, z - 0.18, x + 0.14, H + 0.3, z + 0.04, conc); for (let k = 0; k < 4; k++) b.beam(V(x + rr(rnd, -0.08, 0.08), H + 0.25, z - 0.08), V(x + rr(rnd, -0.3, 0.3), H + rr(rnd, 0.8, 1.4), z - 0.08 + rr(rnd, -0.2, 0.2)), 0.024, 'metal#7a4a30'); }
  for (let i = 0; i < bays; i++) if (rnd() < 0.6) b.box(-w / 2 + (i * w) / bays + 0.14, top, z - 0.3, -w / 2 + ((i + 1) * w) / bays - 0.14, top + rr(rnd, 0.5, 1.8), z - 0.15, brick);
  // flanks and back: plain brick with a few small windows
  flank(b, w, d, H, tinted('brick#b87a60'), floors - 1, fh, fh * 0.5);
  b.quad(V(w / 2, 0, -z), V(-w / 2, 0, -z), V(-w / 2, H, -z), V(w / 2, H, -z), tinted('brick#b87a60'));
  for (let j = 1; j <= floors; j++) b.box(-w / 2 - 0.08, j * fh + 0.24, -z - 0.08, w / 2 + 0.08, j * fh + 0.46, z + 0.08, conc);
  // balconies, washing, air conditioners
  for (let j = 1; j < floors - 1; j++) for (let i = 0; i < bays; i++) {
    const x = -w / 2 + (i * w) / bays, y = fh + 0.4 + (j - 1) * fh + 0.45, k = rnd();
    if (k < 0.3) {
      b.box(x + 0.25, y - 0.15, z, x + w / bays - 0.25, y, z + 0.9, conc, { bottom: true });
      ironBalcony(b, x + 0.25, x + w / bays - 0.25, y, z + 0.86);
      if (rnd() < 0.6) washing(b, rnd, x + 0.45, y + 0.9, z + 0.9);
    } else if (k < 0.4) acUnit(b, x + 0.2, y + 0.15, z + 0.02);
  }
  for (let i = 0; i < 4; i++) dish(b, rr(rnd, -w / 2 + 1, w / 2 - 1), H + 0.46, rr(rnd, -z + 1, z - 1.5), rr(rnd, -0.5, 0.5));
  for (let i = 0; i < 2; i++) { const x = rr(rnd, -w / 2 + 1.5, w / 2 - 1.5); b.cyl(x, H + 0.46, -z + 1.4, 0.7, 0.7, 1.3, i ? 'paint#e8e4da' : 'paint#3a4a5a', { seg: 10 }); }
  b.box(-w / 2, H + 0.3, -z, w / 2, H + 0.46, z - 0.3, 'concrete#a89c88');
}
// a downtown apartment house of the old European quarter gone dusty: tall shutters, iron balconies,
// cornices, shops below, as along the corniche
function downtown(b, v, rnd, sign) {
  const floors = [8, 6, 7][v], w = [14, 11, 12][v], d = 9, fh = 3.1, H = 4 + (floors - 1) * fh, z = d / 2;
  const wall = tinted(['plaster#e8d6b0', 'plaster#dcc4a8', 'plaster#eee0c4'][v]), trim = 'stone#f0e4c8';
  shopFronts(b, rnd, w, z, 4, sign);
  const bays = [5, 4, 5][v], bw = w / bays;
  b.facade({ x0: -w / 2, x1: w / 2, y0: 4, z, floors: floors - 1, fh, bays, wall, win: v === 1 ? 'shutters#7a8a70' : v === 2 ? 'shutters#8a6a4a' : 'window', ww: 0.46, wh: 0.72, frame: 'wood#d8ccb0', cornice: false });
  flank(b, w, d, H, wall, floors - 1, fh, 4);
  b.quad(V(w / 2, 0, -z), V(-w / 2, 0, -z), V(-w / 2, H, -z), V(w / 2, H, -z), wall);
  // end pilasters, floor mouldings, hoods over the windows
  for (const x of [-w / 2, w / 2 - 0.5]) b.box(x, 4, z, x + 0.5, H, z + 0.16, trim);
  for (let j = 0; j < floors - 1; j++) {
    const y = 4 + j * fh;
    b.box(-w / 2 - 0.1, y - 0.12, z, w / 2 + 0.1, y + 0.1, z + 0.18, trim, { bottom: true });
    for (let i = 0; i < bays; i++) {
      const x = -w / 2 + (i + 0.5) * bw;
      if (j % 2 === 0) b.box(x - bw * 0.3, y + fh * 0.86, z, x + bw * 0.3, y + fh * 0.93, z + 0.14, trim, { bottom: true });
      if (rnd() < 0.05) acUnit(b, x - 0.4, y + 0.14, z + 0.03);
    }
    const spans = v === 0 ? [[-w / 2 + 0.6, -1.6], [1.6, w / 2 - 0.6]] : v === 1 ? [[-w / 2 + 0.8, w / 2 - 0.8]] : [[-w / 2 + 0.6, -w / 2 + 3.4], [-1.5, 1.5], [w / 2 - 3.4, w / 2 - 0.6]];
    for (const [x0, x1] of spans) {
      if (j % 3 === 2 && v !== 1) continue;
      b.box(x0, y - 0.1, z, x1, y + 0.08, z + 0.85, trim, { bottom: true });
      for (const x of [x0 + 0.15, x1 - 0.27]) b.beam(V(x, y - 0.55, z + 0.04), V(x, y - 0.12, z + 0.6), 0.12, trim);
      ironBalcony(b, x0, x1, y + 0.08, z + 0.8);
      if (rnd() < 0.25) washing(b, rnd, x0 + 0.2, y + 0.95, z + 0.84);
    }
  }
  b.box(-w / 2 - 0.35, H, -z - 0.2, w / 2 + 0.35, H + 0.3, z + 0.45, trim, { bottom: true });
  b.box(-w / 2 - 0.1, H + 0.3, -z, w / 2 + 0.1, H + 0.95, z + 0.1, wall);
  for (let x = -w / 2 + 0.3; x < w / 2 - 0.3; x += 1.1) b.box(x, H - 0.22, z + 0.02, x + 0.3, H, z + 0.3, trim);
  for (let i = 0; i < 4; i++) dish(b, rr(rnd, -w / 2 + 1, w / 2 - 1), H + 0.95, rr(rnd, -z + 1, z - 1.5), rr(rnd, -0.5, 0.5));
  for (let i = 0; i < 2; i++) { const x = rr(rnd, -w / 2 + 2, w / 2 - 3); b.box(x, H + 0.3, -2.5, x + 2.2, H + 2.6, 0, 'plaster#c8b8a0'); }
}
// Bab al-Futuh, the Fatimid north gate at the head of al-Muizz: two round-fronted towers, a great arch
// between them that the road runs through, and the old wall going off on either side
function futuhGate(b) {
  const stone = 'stone#c2a478', pale = 'stone#d4ba8c', dark = 'stone#9a7c56', W = 4.3;
  const merlon = (x, y, z, w = 0.9) => prism(b, [[z - 0.35, y], [z - 0.35, y + 0.8], [z - 0.15, y + 1.15], [z + 0.15, y + 1.15], [z + 0.35, y + 0.8], [z + 0.35, y]], x - w / 2, x + w / 2, stone);
  // the wall above the passage, pierced by the arch
  const arch = [];
  for (let i = 0; i <= 16; i++) { const a = (i / 16) * Math.PI; arch.push([Math.cos(a) * W, 3.7 + Math.sin(a) * W]); }
  for (const [z0, z1] of [[1.4, 2.4], [-3.4, -2.4]]) wallWithHoles(b, [[-W, 3.7], [-W, 12.6], [W, 12.6], [W, 3.7], ...arch], [], z0, z1, stone);
  for (let i = 0; i < 16; i++) { // the vault of the passage
    const [ax, ay] = arch[i], [bx, by] = arch[i + 1];
    b.quad(V(bx, by, 2.4), V(ax, ay, 2.4), V(ax, ay, -3.4), V(bx, by, -3.4), dark, { double: true });
    b.quad(V(ax, ay, 2.43), V(bx, by, 2.43), V(bx * 1.14, 3.7 + (by - 3.7) * 1.14, 2.43), V(ax * 1.14, 3.7 + (ay - 3.7) * 1.14, 2.43), i % 2 ? pale : dark);
  }
  for (let x = -W + 0.7; x < W; x += 1.5) merlon(x, 12.6, 1.9, 1.0);
  b.box(-W, 11.6, 2.4, W, 12.0, 2.7, pale);
  for (let x = -3.2; x <= 3.2; x += 1.6) b.box(x - 0.45, 9.5, 2.4, x + 0.45, 10.9, 2.46, 'paint#2e2014');
  for (const s of [-1, 1]) {
    const cx = s * (W + 3.9);
    // each tower: a square back and a round front
    b.box(cx - 3.9, -0.8, -3.4, cx + 3.9, 15.4, 1.6, stone);
    b.cyl(cx, -0.8, 1.6, 3.9, 3.9, 16.2, stone, { seg: 22, cap: true });
    for (const y of [1.2, 9.2, 13.6]) b.cyl(cx, y, 1.6, 4.0, 4.0, 0.28, pale, { seg: 22, cap: false });
    for (let k = 0; k < 9; k++) {
      const a = -1.45 + (k / 8) * 2.9;
      b.at(cx, 0, 1.6, a, () => { merlon(0, 15.4, 3.6, 0.95); });
    }
    for (const a of [-0.75, 0, 0.75]) b.at(cx, 0, 1.6, a, () => {
      b.box(-0.35, 10.3, 3.86, 0.35, 11.9, 3.93, 'paint#2e2014');
      for (let i = 0; i < 8; i++) { const t0 = (i / 8) * Math.PI, t1 = ((i + 1) / 8) * Math.PI; b.beam(V(Math.cos(t0) * 0.5, 11.9 + Math.sin(t0) * 0.5, 3.92), V(Math.cos(t1) * 0.5, 11.9 + Math.sin(t1) * 0.5, 3.92), 0.16, pale); }
    });
    // the curtain wall running on from the tower
    b.box(s * (W + 7.8), -0.8, -2.4, s * (W + 24), 9.4, 0.4, stone);
    for (let x = W + 8.4; x < W + 23.6; x += 1.6) merlon(s * x, 9.4, -0.6, 1.0);
    for (let y = 1.4; y < 9; y += 1.6) b.box(Math.min(s * (W + 7.8), s * (W + 24)), y, 0.4, Math.max(s * (W + 7.8), s * (W + 24)), y + 0.06, 0.43, dark);
  }
}
// a stool of sugar cane: jointed stalks and long leaves arching over from them
function sugarCane(b, rnd, far) {
  const leaf = () => pick(rnd, ['leaf#6a8a3c', 'leaf#7c9a44', 'leaf#5a7a34', 'leaf#97a452', 'leaf#b0a45c']);
  for (let i = 0; i < (far ? 5 : 8); i++) {
    const a = rnd() * TAU, k = rnd() * 0.55, x = Math.cos(a) * k, z = Math.sin(a) * k, h = rr(rnd, 1.9, 2.7), lean = V(x * 0.16, h, z * 0.16);
    const top = V(x, 0, z).add(lean);
    if (far) { b.blade(V(x - 0.22, 0, z), V(x + 0.22, 0, z), V(top.x, h + 0.45, top.z), leaf()); continue; }
    b.blade(V(x - 0.024, 0, z), V(x + 0.024, 0, z), top, pick(rnd, ['wood#8a7a48', 'wood#7a5a50', 'wood#94905a']));
    for (let j = 0; j < 5; j++) {
      const u = 0.35 + j * 0.16, p = V(x, 0, z).addScaledVector(lean, u), q = rnd() * TAU, len = rr(rnd, 0.55, 1.0);
      const mid = p.clone().add(V(Math.cos(q) * len * 0.5, len * 0.4, Math.sin(q) * len * 0.5)), tip = p.clone().add(V(Math.cos(q) * len, rr(rnd, -0.1, 0.25), Math.sin(q) * len));
      const side = V(-Math.sin(q) * 0.035, 0, Math.cos(q) * 0.035), mat = leaf();
      b.blade(p, mid.clone().add(side), mid.clone().sub(side), mat);
      b.blade(mid.clone().add(side), tip, mid.clone().sub(side), mat);
    }
  }
}
// the Mosque of Muhammad Ali on the walls of the Citadel
function citadel(b) {
  const wall = 'stone#c4a476', pale = 'stone#dccca6', lead = 'metal#9aa6ae';
  // ramparts with round towers
  const ramp = [[-78, 10], [-52, 30], [-10, 38], [34, 32], [70, 14], [88, -16]];
  for (let i = 0; i < ramp.length - 1; i++) {
    const [ax, az] = ramp[i], [bx, bz] = ramp[i + 1], len = Math.hypot(bx - ax, bz - az);
    b.at((ax + bx) / 2, 0, (az + bz) / 2, Math.atan2(-(bz - az), bx - ax), () => {
      b.box(-len / 2, -24, -2.2, len / 2, 13, 0.4, wall);
      for (let x = -len / 2 + 1; x < len / 2 - 1; x += 3.2) b.box(x, 13, -0.6, x + 1.6, 14.6, 0.4, wall);
      for (let x = -len / 2 + 5; x < len / 2 - 3; x += 9) b.box(x, 6, 0.38, x + 0.7, 8.4, 0.45, 'paint#2a2016');
    });
  }
  for (const [x, z] of ramp) { b.cyl(x, -24, z, 6.2, 5.6, 39, wall, { seg: 18 }); for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU; b.box(x + Math.sin(a) * 5.4 - 0.8, 15, z + Math.cos(a) * 5.4 - 0.8, x + Math.sin(a) * 5.4 + 0.8, 16.8, z + Math.cos(a) * 5.4 + 0.8, wall); } }
  // the prayer hall: a cube, four half domes, the great dome and small corner ones
  const y0 = 13;
  b.box(-19, -2, -34, 19, y0 + 15, 6, pale);
  for (let x = -16; x <= 16; x += 4) b.box(x - 0.9, y0 + 6, 6, x + 0.9, y0 + 11.5, 6.25, 'archwindow');
  for (const z of [-28, -20, -12, -4]) for (const s of [-1, 1]) b.box(s * 19 - 0.25, y0 + 6, z - 0.9, s * 19 + 0.25, y0 + 11.5, z + 0.9, 'archwindow');
  b.cyl(0, y0 + 15, -14, 10.6, 10.6, 6, pale, { seg: 24 });
  for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; b.box(Math.sin(a) * 10.6 - 0.7, y0 + 16.5, -14 + Math.cos(a) * 10.6 - 0.7, Math.sin(a) * 10.6 + 0.7, y0 + 19.5, -14 + Math.cos(a) * 10.6 + 0.7, 'archwindow'); }
  onionDome(b, 0, y0 + 21, -14, 10.6, lead, { h: 11.5, seg: 32 });
  for (const [x, z] of [[0, -1], [0, -27], [-13, -14], [13, -14]]) { b.cyl(x, y0 + 15, z, 6.6, 6.6, 2.4, pale, { seg: 18 }); onionDome(b, x, y0 + 17.2, z, 6.6, lead, { h: 6.4, seg: 20 }); }
  for (const x of [-14.5, 14.5]) for (const z of [-29, 1]) { b.cyl(x, y0 + 15, z, 3.2, 3.2, 3.4, pale, { seg: 12 }); onionDome(b, x, y0 + 18.2, z, 3.2, lead, { seg: 14 }); }
  minaret(b, -20, y0 - 4, 7, 72, { ott: true });
  minaret(b, 20, y0 - 4, 7, 72, { ott: true });
  // the courtyard arcade with its little domes, beside the hall
  const holes = [];
  for (let x = -55; x <= -24; x += 5) holes.push(archHole(x, 3.4, y0 + 3.5, 2, y0));
  wallWithHoles(b, [[-58, -2], [-20, -2], [-20, y0 + 8], [-58, y0 + 8]], holes, 4.6, 6, pale);
  b.box(-58, -2, -28, -20, y0 + 7, 1.5, pale);
  for (let x = -55; x <= -22; x += 5.4) onionDome(b, x, y0 + 8, 3, 2.1, lead, { seg: 10 });
}
function nileRail(b) {
  // the corniche balustrade, one bay of 4 m
  b.box(-2, -0.4, -0.22, 2, 0.14, 0.22, 'stone#bfae90');
  for (let x = -1.8; x < 2; x += 0.36) b.lathe(x, 0.14, 0, [[0.07, 0], [0.11, 0.18], [0.045, 0.42], [0.06, 0.66], [0.09, 0.72]], 'stone#d0c0a0', { seg: 7 });
  b.box(-2, 0.86, -0.16, 2, 1.0, 0.16, 'stone#d8c8a8');
  b.box(-2.1, -0.4, -0.2, -1.9, 1.12, 0.2, 'stone#c8b698');
}
function cairoLamp(b) {
  b.cyl(0, 0, 0, 0.11, 0.07, 4.2, 'metal#22302a', { seg: 8 });
  b.cyl(0, 0, 0, 0.2, 0.13, 0.5, 'metal#22302a', { seg: 8 });
  for (const s of [-1, 1]) {
    tube(b, [V(0, 3.9, 0), V(s * 0.45, 4.35, 0), V(s * 0.62, 4.0, 0)], 0.035, 0.03, 'metal#22302a', 5);
    b.lathe(s * 0.62, 3.5, 0, [[0.05, 0], [0.18, 0.12], [0.16, 0.38], [0.21, 0.44], [0.03, 0.62]], { l: 'paint', c: '#ffdc9a', glow: 2.2 }, { seg: 8 });
  }
}
function cairoTower(b) {
  // the lotus-lattice tower on Gezira island
  const conc = 'concrete#cfbfa4', H = 165, R = 8.5;
  b.cyl(0, -4, 0, 17, 15, 16, 'stone#a8765a', { seg: 24 });
  b.cyl(0, 12, 0, R - 0.9, R - 0.9, H - 30, { l: 'glass', c: '#5a6a70' }, { seg: 24 });
  const n = 16, steps = 26;
  for (const dir of [1, -1]) for (let i = 0; i < n; i++) {
    for (let k = 0; k < steps; k++) {
      const at = (q) => { const a = (i / n) * TAU + dir * (q / steps) * TAU * 0.9, y = 12 + (q / steps) * (H - 30); return V(Math.sin(a) * R, y, Math.cos(a) * R); };
      b.beam(at(k), at(k + 1), 0.55, conc);
    }
  }
  b.lathe(0, H - 19, 0, [[R, 0], [R * 1.55, 7], [R * 1.6, 9], [R * 0.9, 9]], conc, { seg: 24 });
  b.cyl(0, H - 10, 0, R * 1.05, R * 1.05, 6, { l: 'glass', c: '#d8a860', glow: 0.5 }, { seg: 24 });
  b.lathe(0, H - 4, 0, [[R * 1.25, 0], [R * 1.3, 1], [R * 0.5, 3], [R * 0.45, 7], [0.6, 9]], conc, { seg: 24 });
  for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; b.beam(V(Math.sin(a) * R, H - 12, Math.cos(a) * R), V(Math.sin(a) * R * 1.7, H - 2, Math.cos(a) * R * 1.7), 0.7, conc); }
  b.cyl(0, H + 5, 0, 0.5, 0.15, 22, 'metal#c8c8c4', { seg: 7 });
}
function riverBoat(b) {
  // a two-deck restaurant boat moored at the corniche
  b.hull(0, -0.5, 0, 34, 9, 2.0, 'paint#e8e4da', { sheer: 0.4, rim: 'paint#8a2a22', deck: 'wood#9a7450' });
  for (const [y, x0, x1] of [[1.5, -13, 11], [4.3, -10, 7]]) {
    b.facade({ x0, x1, y0: y, z: 3.4, floors: 1, fh: 2.6, bays: Math.round((x1 - x0) / 2.2), wall: 'paint#efe8da', win: 'window', ww: 0.82, wh: 0.66, frame: 'wood#7a4a2a' });
    b.at(0, 0, 0, Math.PI, () => b.facade({ x0: -x1, x1: -x0, y0: y, z: 3.4, floors: 1, fh: 2.6, bays: Math.round((x1 - x0) / 2.2), wall: 'paint#efe8da', win: 'window', ww: 0.82, wh: 0.66, frame: 'wood#7a4a2a' }));
    for (const x of [x0, x1]) b.quad(V(x, y, x > 0 ? 3.4 : -3.4), V(x, y, x > 0 ? -3.4 : 3.4), V(x, y + 2.6, x > 0 ? -3.4 : 3.4), V(x, y + 2.6, x > 0 ? 3.4 : -3.4), 'paint#efe8da');
    b.box(x0 - 0.8, y + 2.6, -3.9, x1 + 0.8, y + 2.78, 3.9, 'paint#8a2a22', { bottom: true });
    for (const s of [-1, 1]) b.railing(V(x0 - 0.5, y + 2.78, s * 3.7), V(x1 + 0.5, y + 2.78, s * 3.7), 0.9, 'wood#6a3a1a', { gap: 0.6 });
  }
  for (let i = 0; i <= 24; i++) for (const s of [-1, 1]) b.box(-13 + i - 0.06, 7.0 + Math.sin((i / 24) * Math.PI) * 1.4, s * 3.0 - 0.06, -13 + i + 0.06, 7.12 + Math.sin((i / 24) * Math.PI) * 1.4, s * 3.0 + 0.06, { l: 'paint', c: ['#ffd27a', '#ff6a4a', '#6ad0ff'][i % 3], glow: 2.4 });
}
// a bronze lion of Qasr al-Nil bridge, sitting on its pylon of stone
function lionPylon(b, statue) {
  b.box(-1.6, -8, -2.4, 1.6, 0.6, 2.4, 'stone#bba88a');
  b.box(-1.25, 0.6, -1.9, 1.25, 3.2, 1.9, 'stone#cdbb9a');
  b.box(-1.45, 3.2, -2.15, 1.45, 3.55, 2.15, 'stone#b8a484');
  b.mesh(statue, 'metal#3e5248', new THREE.Matrix4().makeScale(1.7, 1.7, 1.7).setPosition(0, 3.55, 0));
}
function sittingLion() {
  const c = '#44584c';
  const prims = [
    { a: [0, 0.3, -0.5], b: [0, 0.8, 0.12], r: [0.3, 0.3], sx: 0.85, k: 0.12, c },
    { a: [0, 0.78, 0.22], b: [0, 1.22, 0.4], r: [0.3, 0.2], k: 0.08, c },
    { a: [0, 1.34, 0.45], r: [0.19], k: 0.06, c },
    { a: [0, 1.27, 0.62], r: [0.1], sx: 1.1, k: 0.04, c },
    { a: [0, 1.12, 0.32], r: [0.3], sx: 0.9, k: 0.08, c },
  ];
  for (const s of [-1, 1]) prims.push(
    { a: [s * 0.17, 0.75, 0.3], b: [s * 0.18, 0.1, 0.55], r: [0.13, 0.08], k: 0.05, c }, { a: [s * 0.18, 0.07, 0.55], b: [s * 0.18, 0.06, 0.86], r: [0.075, 0.065], k: 0.03, c },
    { a: [s * 0.26, 0.28, -0.45], b: [s * 0.3, 0.1, 0.0], r: [0.2, 0.09], k: 0.05, c }, { a: [s * 0.13, 1.5, 0.4], r: [0.055], k: 0.02, c },
  );
  return skin(prims, 0.045);
}
function nileBridge(b) {
  // a low steel-and-stone bridge of shallow arches, seen from the corniche; runs along +x
  const steel = 'metal#4a5a50', stone = 'stone#b8a68a';
  for (let x = 0; x < 210; x += 35) {
    for (let i = 0; i < 12; i++) {
      const u0 = i / 12, u1 = (i + 1) / 12, y = (u) => 1.6 + Math.sin(u * Math.PI) * 2.3;
      for (const z of [-5.5, 0, 5.5]) {
        b.beam(V(x + u0 * 35, y(u0), z), V(x + u1 * 35, y(u1), z), 0.55, steel);
        if (i % 2 === 0) b.beam(V(x + u0 * 35, y(u0), z), V(x + u0 * 35, 5.2, z), 0.18, steel);
      }
    }
    b.box(x - 1.8, -8, -7, x + 1.8, 4.2, 7, stone);
  }
  b.box(-4, 5.2, -6.4, 212, 5.9, 6.4, 'concrete#a89e8c', { bottom: true });
  for (const z of [-6.2, 6.2]) { b.railing(V(-4, 5.9, z), V(212, 5.9, z), 1.0, steel, { gap: 2.2, post: 0.1 }); for (let x = 10; x < 210; x += 20) { b.cyl(x, 5.9, z, 0.09, 0.06, 3.4, steel, { seg: 6 }); b.box(x - 0.22, 9.3, z - 0.22, x + 0.22, 9.75, z + 0.22, { l: 'paint', c: '#ffdc9a', glow: 2 }); } }
}
function pigeonTower(b, rnd) {
  // the conical mud dovecotes of the Egyptian countryside
  const mud = 'plaster#b89a74';
  const one = (x, z, r, h) => {
    b.lathe(x, -0.3, z, [[r, 0], [r * 0.92, h * 0.3], [r * 0.74, h * 0.62], [r * 0.45, h * 0.86], [r * 0.16, h], [0.02, h + 0.25]], mud, { seg: 16 });
    for (let j = 1; j < 9; j++) {
      const y = h * (0.14 + j * 0.088), rr0 = r * lerp(0.94, 0.3, (j / 9) ** 1.3);
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * TAU + j * 0.26;
        const p = V(x + Math.sin(a) * rr0 * 0.97, y, z + Math.cos(a) * rr0 * 0.97);
        if ((i + j) % 2) b.box(p.x - 0.09, p.y, p.z - 0.09, p.x + 0.09, p.y + 0.16, p.z + 0.09, 'paint#2c2014');
        else b.beam(p, V(x + Math.sin(a) * (rr0 + 0.42), y + 0.05, z + Math.cos(a) * (rr0 + 0.42)), 0.04, 'wood#6a5030');
      }
    }
  };
  one(0, 0, 1.9, 7.5);
  one(2.9, 0.8, 1.35, 5.6);
  one(-2.5, 1.2, 1.2, 5);
  b.box(-4, -0.3, -2.2, 4.4, 2.6, -0.9, mud);
  for (let i = 0; i < 40; i++) {
    const p = V(rr(rnd, -3.5, 3.8), rr(rnd, 5, 10), rr(rnd, -2, 3));
    const a = rnd() * TAU, s = V(Math.cos(a) * 0.17, 0.05, Math.sin(a) * 0.17);
    b.blade(p, p.clone().add(s), V(p.x, p.y - 0.03, p.z + 0.09), 'paint#d8d4cc');
    b.blade(p, p.clone().sub(s), V(p.x, p.y - 0.03, p.z + 0.09), 'paint#b8b4ac');
  }
}
function mudHouse(b, v, rnd) {
  const w = [8, 6.5, 9][v % 3], h = [3.2, 5.8, 3.4][v % 3], d = 6, mud = ['plaster#c2a37a', 'plaster#b5926a', 'plaster#cdb28c'][v % 3];
  b.facade({ x0: -w / 2, x1: w / 2, y0: 0, z: d / 2, floors: h > 4 ? 2 : 1, fh: h > 4 ? 2.9 : h, bays: 3, wall: mud, win: v % 2 ? 'shutters#3a7a9a' : 'shutters#5a8a5a', ww: 0.34, wh: 0.4, frame: 'wood#4a6a7a', door: 1, doorFill: v % 2 ? 'door#3a6a8a' : 'door#7a5a34', cornice: false });
  for (const s of [-1, 1]) b.quad(V(s * w / 2, 0, s * d / 2), V(s * w / 2, 0, -s * d / 2), V(s * w / 2, h > 4 ? 5.8 : h, -s * d / 2), V(s * w / 2, h > 4 ? 5.8 : h, s * d / 2), mud);
  const top = h > 4 ? 5.8 : h;
  b.quad(V(w / 2, 0, -d / 2), V(-w / 2, 0, -d / 2), V(-w / 2, top, -d / 2), V(w / 2, top, -d / 2), mud);
  b.box(-w / 2, top - 0.05, -d / 2, w / 2, top + 0.12, d / 2, 'plaster#a88a62');
  for (const s of [-1, 1]) b.box(-w / 2, top + 0.12, s * (d / 2) - 0.12, w / 2, top + 0.5, s * (d / 2) + 0.12, mud);
  // fuel and fodder stacked on the roof
  for (let i = 0; i < 160; i++) {
    const x = rr(rnd, -w / 2 + 0.3, w / 2 - 0.3), z = rr(rnd, -d / 2 + 0.3, 0), y = top + 0.1 + rnd() * 0.6 * (1 - Math.abs(x) / w);
    b.beam(V(x, y, z), V(x + rr(rnd, -0.6, 0.6), y + rr(rnd, -0.1, 0.3), z + rr(rnd, -0.5, 0.5)), 0.03, rnd() < 0.5 ? 'thatch#c8aa66' : 'wood#8a7048');
  }
}
// donkey in harness with a flat cart heaped with cut berseem clover (the donkey's legs walk)
function donkeyCart() {
  const grey = '#8a807a', belly = '#cdc6bc', dark = '#3a322c';
  const prims = [
    { a: [0, 0.82, 0.55], b: [0, 0.84, 1.15], r: [0.23, 0.25], sx: 0.78, k: 0.1, c: grey },
    { a: [0, 0.72, 0.62], b: [0, 0.72, 1.08], r: [0.17, 0.18], sx: 0.8, k: 0.06, c: belly },
    { a: [0, 0.92, 1.2], b: [0, 1.27, 1.45], r: [0.15, 0.1], sx: 0.6, k: 0.08, c: grey, rig: [[0, 0, 0, 0], [0.7, 0, 0, 0]] },
    { a: [0, 1.32, 1.5], b: [0, 1.08, 1.82], r: [0.11, 0.06], sx: 0.85, k: 0.04, c: grey, rig: [1, 0, 0, 0] },
    { a: [0, 1.06, 1.83], r: [0.072], k: 0.03, c: belly, rig: [1, 0, 0, 0] },
    { a: [0.07, 1.4, 1.45], b: [0.13, 1.7, 1.38], r: [0.05, 0.018], k: 0.015, c: grey, rig: [1, 0, 0, 0] }, { a: [-0.07, 1.4, 1.45], b: [-0.13, 1.7, 1.38], r: [0.05, 0.018], k: 0.015, c: grey, rig: [1, 0, 0, 0] },
    { a: [0, 1.05, 1.15], b: [0, 1.36, 1.38], r: [0.03, 0.03], sx: 0.4, k: 0.02, c: dark },
    { a: [0, 0.88, 0.36], b: [0, 0.45, 0.24], r: [0.03, 0.028], k: 0.02, c: dark, rig: [[0, 0, 0, 0], [0, 0, 0, 0.8]] },
  ];
  legPrims(prims, { x: 0.12, c: grey, low: '#a89e94', front: [[0.75, 1.12, 0.09], [0.42, 1.14, 0.038], [0.04, 1.15, 0.038]], hind: [[0.82, 0.6, 0.12], [0.46, 0.54, 0.042], [0.04, 0.6, 0.038]] });
  const extras = [];
  const box = (x0, y0, z0, x1, y1, z1, c) => extras.push(rigged(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), c));
  box(-0.75, 0.62, -2.1, 0.75, 0.72, 0.25, '#6a4a2c');
  for (const s of [-1, 1]) {
    box(s * 0.75 - 0.03, 0.72, -2.1, s * 0.75 + 0.03, 1.05, 0.25, '#2a7a8a');
    box(s * 0.3 - 0.03, 0.66, 0.2, s * 0.3 + 0.03, 0.73, 1.2, '#5a3c22');
    extras.push(rigged(new THREE.TorusGeometry(0.42, 0.055, 6, 22).rotateY(Math.PI / 2).translate(s * 0.86, 0.47, -1.1), '#20242a'));
    for (let i = 0; i < 8; i++) extras.push(rigged(new THREE.BoxGeometry(0.03, 0.82, 0.045).rotateX((i / 8) * Math.PI).translate(s * 0.86, 0.47, -1.1), '#8a3a2a'));
  }
  const r = rng(5);
  for (let i = 0; i < 620; i++) {
    const x = rr(r, -0.85, 0.85), z = rr(r, -2.2, 0.15), h = 1.55 - Math.abs(x) * 0.6 - Math.abs(z + 1) * 0.28;
    const y = rr(r, 0.75, Math.max(0.8, h));
    const leaf = new THREE.PlaneGeometry(0.06, 0.34).rotateX(rr(r, -1.6, 1.6)).rotateY(rr(r, 0, TAU)).rotateZ(rr(r, -0.7, 0.7)).translate(x, y, z);
    const g = rigged(leaf, ['#4f8a2c', '#62a03a', '#3e7426', '#77ac48'][i % 4]);
    extras.push(g);
  }
  return beast(prims, extras, 0.03);
}
function camelRest() {
  // a saddle camel couched on the sand, waiting for riders: bright saddle cloths
  const tan = '#c29a66', pale = '#d8bc8c';
  const prims = [
    { a: [0, 0.62, -0.55], b: [0, 0.66, 0.45], r: [0.36, 0.4], sx: 0.8, k: 0.14, c: tan },
    { a: [0, 1.0, -0.12], b: [0, 1.22, -0.16], r: [0.36, 0.18], sx: 0.66, k: 0.2, c: tan },
    { a: [0, 0.66, 0.62], b: [0, 0.52, 1.04], r: [0.25, 0.17], sx: 0.7, k: 0.08, c: tan },
    { a: [0, 0.52, 1.04], b: [0, 0.98, 1.34], r: [0.17, 0.13], sx: 0.72, k: 0.07, c: tan, rig: [[0, 0, 0, 0], [0.5, 0, 0, 0]] },
    { a: [0, 0.98, 1.34], b: [0, 1.5, 1.38], r: [0.13, 0.11], sx: 0.8, k: 0.06, c: tan, rig: [[0.5, 0, 0, 0], [1, 0, 0, 0]] },
    { a: [0, 1.55, 1.42], r: [0.13], sx: 0.9, k: 0.05, c: tan, rig: [1, 0, 0, 0] },
    { a: [0, 1.54, 1.47], b: [0, 1.42, 1.76], r: [0.105, 0.075], sx: 0.85, k: 0.035, c: pale, rig: [1, 0, 0, 0] },
    { a: [0.08, 1.66, 1.36], r: [0.035], k: 0.02, c: tan, rig: [1, 0, 0, 0] }, { a: [-0.08, 1.66, 1.36], r: [0.035], k: 0.02, c: tan, rig: [1, 0, 0, 0] },
  ];
  for (const s of [-1, 1]) prims.push(
    { a: [s * 0.24, 0.42, 0.45], b: [s * 0.27, 0.12, 0.72], r: [0.12, 0.085], k: 0.05, c: tan }, { a: [s * 0.27, 0.09, 0.72], b: [s * 0.25, 0.08, 0.32], r: [0.075, 0.07], k: 0.02, c: tan },
    { a: [s * 0.3, 0.45, -0.5], b: [s * 0.45, 0.14, -0.1], r: [0.16, 0.09], k: 0.05, c: tan }, { a: [s * 0.45, 0.1, -0.1], b: [s * 0.42, 0.08, -0.62], r: [0.075, 0.065], k: 0.02, c: tan },
  );
  const extras = [-1, 1].map((s) => rigged(new THREE.IcosahedronGeometry(0.02, 1).translate(s * 0.11, 1.59, 1.5), '#100a06'));
  // the saddle: a woven rug over the hump, red with yellow and blue bands, and two wooden pommels
  const rug = (z0, z1, c, grow) => {
    const g = surface(14, 1, (u, v) => { const a = (u - 0.5) * 3.7; return V(Math.sin(a) * (0.36 + grow), 0.82 + Math.cos(a) * (0.5 + grow), lerp(z0, z1, v)); }, c);
    const g2 = g.clone(), idx = g2.index.array;
    for (let k = 0; k < idx.length; k += 3) { const t = idx[k + 1]; idx[k + 1] = idx[k + 2]; idx[k + 2] = t; }
    g2.computeVertexNormals();
    for (const q of [g, g2]) { const n = q.attributes.position.count; q.setAttribute('rig', new THREE.BufferAttribute(new Float32Array(n * 4), 4)); extras.push(q); }
  };
  rug(-0.55, 0.3, '#a8201c', 0.02);
  rug(-0.5, -0.42, '#e8b41c', 0.028);
  rug(0.16, 0.24, '#1c4a9a', 0.028);
  rug(-0.16, -0.06, '#2a7a4a', 0.028);
  for (const z of [-0.45, 0.2]) extras.push(rigged(new THREE.CylinderGeometry(0.035, 0.045, 0.36, 8).translate(0, 1.5, z), '#6a3c1c'));
  return beast(prims, extras, 0.048);
}
function hantour(b) {
  // the black horse carriage of Giza and the corniche, hood folded back (the horse is put beside it)
  const black = 'paint#141416';
  prism(b, [[-1.3, 0.75], [-1.45, 1.35], [-0.6, 1.35], [-0.4, 0.95], [0.5, 0.95], [0.7, 1.45], [1.05, 1.45], [1.0, 0.7]], -0.7, 0.7, black, { bevel: 0.08 });
  b.box(-0.6, 1.0, -1.25, 0.6, 1.2, -0.65, 'fabric#8a1c1c');
  for (let i = 0; i < 5; i++) {
    const a = 0.3 + i * 0.32;
    b.quad(V(-0.74, 1.35 + Math.sin(a) * 0.8, -1.1 - Math.cos(a) * 0.55), V(0.74, 1.35 + Math.sin(a) * 0.8, -1.1 - Math.cos(a) * 0.55), V(0.74, 1.35 + Math.sin(a + 0.32) * 0.8, -1.1 - Math.cos(a + 0.32) * 0.55), V(-0.74, 1.35 + Math.sin(a + 0.32) * 0.8, -1.1 - Math.cos(a + 0.32) * 0.55), i % 2 ? 'fabric#1a1a1c' : 'fabric#2a2a2e', { double: true });
  }
  for (const s of [-1, 1]) {
    for (const [z, r] of [[-0.95, 0.55], [0.75, 0.38]]) {
      const g = new THREE.TorusGeometry(r, 0.045, 6, 24).rotateY(Math.PI / 2).translate(s * 0.82, r + 0.04, z);
      b.mesh(g, 'paint#8a1c1c'); g.dispose();
      for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; b.beam(V(s * 0.82, r + 0.04, z), V(s * 0.82, r + 0.04 + Math.sin(a) * r, z + Math.cos(a) * r), 0.028, 'paint#8a1c1c'); }
    }
    b.beam(V(s * 0.45, 0.95, 1.0), V(s * 0.38, 1.0, 2.9), 0.05, 'wood#3a2414');
    b.lathe(s * 0.74, 1.4, 0.72, [[0.04, 0], [0.09, 0.08], [0.08, 0.24], [0.02, 0.32]], { l: 'paint', c: '#ffd98a', glow: 1.6 }, { seg: 7 });
  }
}
function hantourHorse() {
  const bay = '#6e4024', dark = '#1a120c';
  const prims = [
    { a: [0, 1.18, -0.4], b: [0, 1.18, 0.3], r: [0.29, 0.3], sx: 0.8, k: 0.12, c: bay },
    { a: [0, 1.3, 0.42], b: [0, 1.78, 0.84], r: [0.2, 0.11], sx: 0.58, k: 0.1, c: bay, rig: [[0, 0, 0, 0], [0.7, 0, 0, 0]] },
    { a: [0, 1.82, 0.9], b: [0, 1.5, 1.22], r: [0.12, 0.062], sx: 0.8, k: 0.05, c: bay, rig: [1, 0, 0, 0] },
    { a: [0, 1.46, 0.36], b: [0, 1.95, 0.82], r: [0.05, 0.035], sx: 0.45, k: 0.03, c: dark },
    { a: [0.055, 1.92, 0.86], b: [0.085, 2.06, 0.85], r: [0.035, 0.012], k: 0.012, c: bay, rig: [1, 0, 0, 0] }, { a: [-0.055, 1.92, 0.86], b: [-0.085, 2.06, 0.85], r: [0.035, 0.012], k: 0.012, c: bay, rig: [1, 0, 0, 0] },
    { a: [0, 1.35, -0.66], b: [0, 0.65, -0.86], r: [0.06, 0.09], sx: 0.6, k: 0.03, c: dark, rig: [[0, 0, 0, 0], [0, 0, 0, 1]] },
  ];
  legPrims(prims, { x: 0.15, c: bay, low: dark, front: [[1.12, 0.36, 0.11], [0.62, 0.39, 0.045], [0.05, 0.4, 0.045]], hind: [[1.2, -0.45, 0.16], [0.66, -0.6, 0.055], [0.05, -0.5, 0.045]] });
  return beast(prims, [rigged(new THREE.TorusGeometry(0.21, 0.04, 6, 18).translate(0, 1.33, 0.46), '#2a1c10'), rigged(new THREE.ConeGeometry(0.06, 0.2, 8).translate(0, 2.14, 0.84), '#c8201c', [1, 0, 0, 0])], 0.035);
}

// a pyramid as it stands today: courses of blocks, ragged edges; `cap` keeps smooth casing at the top
function pyramid(base, height, { seed = 1, cap = 0, granite = 0 } = {}) {
  const tiers = Math.round(height / 2.1), pos = [], col = [], idx = [], r = rng(seed);
  const stone = new THREE.Color('#c9a56e'), pale = new THREE.Color('#e6d6b4'), red = new THREE.Color('#b8906a'), c = new THREE.Color();
  const quad = (a, b, cc, d, tone) => {
    const n = pos.length / 3;
    for (const p of [a, b, cc, d]) { pos.push(p.x, p.y, p.z); col.push(tone.r, tone.g, tone.b); }
    idx.push(n, n + 1, n + 2, n, n + 2, n + 3);
  };
  const nseg = 18;
  let prev = null;
  const ring = (k, y, smoothFace) => {
    const half = (base / 2) * (1 - k / tiers), out = [];
    for (let side = 0; side < 4; side++) {
      const ca = Math.cos(side * Math.PI / 2), sa = Math.sin(side * Math.PI / 2);
      for (let i = 0; i < nseg; i++) {
        const u = -1 + (2 * i) / nseg;
        const wob = smoothFace || i === 0 ? 0 : (r() - 0.62) * 1.7;
        const x = u * half, z = half + wob;
        out.push(V(x * ca + z * sa, y, -x * sa + z * ca));
      }
    }
    return out;
  };
  for (let k = 0; k < tiers; k++) {
    const y0 = (k / tiers) * height, y1 = ((k + 1) / tiers) * height, top = cap && y0 > height * (1 - cap);
    const low = ring(k, y0, top), high = low.map((p) => V(p.x, y1, p.z));
    const next = ring(k + 1, y1, top);
    for (let i = 0; i < low.length; i++) {
      const j = (i + 1) % low.length;
      c.copy(top ? pale : granite && y0 < height * granite ? red : stone).multiplyScalar(0.9 + r() * 0.2);
      if (top) quad(low[i], low[j], next[j], next[i], c);
      else { quad(low[i], low[j], high[j], high[i], c); quad(high[i], high[j], next[j], next[i], c.clone().multiplyScalar(1.12)); }
    }
    prev = next;
  }
  // the foot goes down into the plateau
  const foot = ring(0, 0, true);
  for (let i = 0; i < foot.length; i++) { const j = (i + 1) % foot.length; quad(V(foot[i].x, -14, foot[i].z), V(foot[j].x, -14, foot[j].z), foot[j], foot[i], stone); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
// the Great Sphinx in metres, facing +z, floor of its quarry at y = 0 (the long forepaws are a part of their own)
function sphinx() {
  const stone = '#c9a169', face = '#c99c66', dark = '#8a6438';
  const parts = [];
  // a skin of rounded-square sections: rows of [along, half width, height] laid along z, standing on the floor
  const at = (rows, t) => {
    const k = Math.min(rows.length - 2, Math.floor(t * (rows.length - 1))), u = t * (rows.length - 1) - k;
    return rows[k].map((v, i) => lerp(v, rows[k + 1][i], u));
  };
  const loaf = (rows, cx, nu, nv, power = 2.7) => surface(nu, nv, (u, v) => {
    const [z, w, h] = at(rows, v), a = u * Math.PI, c = Math.cos(a), s = Math.sin(a);
    return V(cx + w * Math.sign(c) * Math.abs(c) ** (2 / power), s > 1e-6 ? -0.6 + (h + 0.6) * s ** (2 / power) : -0.6, z);
  }, stone);
  // the lion's body: rump, great haunches, the waist, the shoulders and the upright chest
  parts.push(loaf([[-32, 0.1, 0.1], [-31, 4.6, 5], [-28, 7.8, 9], [-23, 9.2, 11.4], [-18, 8, 11], [-13, 6.6, 10.2], [-7, 5.9, 10], [0, 5.8, 10.8], [6, 6.3, 12.2], [10, 5.9, 12.6], [13, 5.2, 11.4], [14.8, 4.6, 9.4], [15.4, 4.2, 9]], 0, 36, 64));
  // the breast is a flat eroded face
  parts.push(surface(22, 24, (u, v) => {
    const k = u * 2 - 1, top = -0.6 + 9.6 * Math.max(0, 1 - Math.abs(k) ** 2.7) ** (1 / 2.7);
    const x = k * 4.2, y = lerp(-0.6, top, v);
    return V(x, y, 15.4 + 0.5 * fbm(x / 1.4, y * 1.3) * (1 - k * k));
  }, stone, { closed: false }));
  for (const s of [-1, 1]) {
    // hind legs folded along the flanks, their paws forward on the floor
    parts.push(loaf([[-27, 0.1, 0.1], [-25.5, 2.4, 6.4], [-21, 3, 7.6], [-17, 2.2, 4.6], [-13, 1.7, 2.9], [-7.6, 1.8, 2.7], [-6.6, 1.3, 2], [-6.4, 0.1, 0.1]], s * 8.4, 18, 30, 2.4));
    // the forelegs running out from the shoulders into the paws
    parts.push(loaf([[2, 0.1, 0.1], [4.5, 2.2, 6.8], [9, 2.3, 6.2], [12.5, 2.1, 4.6], [14.5, 1.95, 3.9], [15, 0.1, 0.1]], s * 4.9, 18, 24, 2.6));
  }
  // the tail brought round over the right haunch
  const tail = new THREE.CatmullRomCurve3([V(-3, 2, -31), V(-8, 1.4, -30.5), V(-11.6, 1.2, -25), V(-12, 1.1, -19), V(-10.8, 0.9, -15)]).getPoints(24);
  parts.push(painted(loftTube(tail, tail.map((_, i) => lerp(1.3, 0.7, i / 24)), { sides: 8 }), stone));
  // closed sections stacked upward: rows of [y, half width, back z, front z]
  const column = (rows, cx, nu, nv, power, colour = stone) => surface(nu, nv, (u, v) => {
    const [y, w, zb, zf] = at(rows, v), a = -u * TAU, c = Math.cos(a), s = Math.sin(a);
    return V(cx + w * Math.sign(c) * Math.abs(c) ** (2 / power), y, (zb + zf) / 2 + ((zf - zb) / 2) * Math.sign(s) * Math.abs(s) ** (2 / power));
  }, colour);
  parts.push(column([[8, 3.6, 7, 14], [10.5, 2.9, 8, 13.4], [12.4, 2.3, 8.8, 13.2], [13.6, 2.2, 9.2, 13.6], [15, 2.3, 9.4, 13.4]], 0, 28, 30, 2.3));
  // the face: brows, long eyes, the broken nose, full lips and a square chin
  const g = (x, w) => Math.exp(-((x / w) ** 2));
  const relief = (x, y) => {
    const ax = Math.abs(x), fx = x / 2.45, fy = (y - 15.6) / 2.9;
    let z = 12.6 + 2.4 * Math.max(0, 1 - fx * fx * 0.62 - fy * fy * 0.55) ** 0.55;
    z += 0.34 * g(y - 17.0 + 0.06 * ax, 0.16) * g(Math.max(0, ax - 1.4), 0.25);      // brow
    z -= 0.42 * g(ax - 0.95, 0.55) * g(y - 16.5, 0.25);                               // eye hollow
    z += 0.3 * g(ax - 0.95, 0.4) * g(y - 16.47, 0.13);                                // eyeball
    z += 0.3 * g(x, 0.24) * clamp01((y - 15.7) * 2.5) * clamp01((16.9 - y) * 2.5);    // what is left of the bridge
    z -= 0.16 * g(x, 0.5) * g(y - 15.45, 0.3);                                        // the scar of the nose
    z += 0.18 * g(ax - 1.2, 0.5) * g(y - 15.7, 0.5);                                  // cheeks
    z += 0.3 * g(x, 0.95) * g(y - 14.68, 0.13) + 0.24 * g(x, 0.72) * g(y - 14.28, 0.14) - 0.22 * g(x, 0.95) * g(y - 14.49, 0.055);
    z += 0.26 * g(x, 0.8) * g(y - 13.55, 0.34);                                       // chin
    return z;
  };
  parts.push(surface(56, 60, (u, v) => {
    const y = lerp(12.9, 17.75, v), t = (y - 15.6) / 2.9;
    const half = 2.45 * Math.max(0.2, 1 - Math.max(0, -t) ** 2.4 * 0.62);
    const x = (u - 0.5) * 2 * half, edge = Math.abs(u - 0.5) * 2;
    return V(x, y, relief(x, y) - 1.1 * clamp01((edge - 0.86) / 0.14) ** 2);
  }, face, { closed: false, tint: (c, p) => {
    const ax = Math.abs(p.x), eye = g(ax - 0.95, 0.48) * g(p.y - 16.47, 0.09), lid = g(ax - 0.95, 0.55) * g(p.y - 16.68, 0.05);
    const line = g(p.x, 0.9) * g(p.y - 14.49, 0.05), nose = g(p.x, 0.42) * g(p.y - 15.42, 0.26);
    c.multiplyScalar(1 - 0.34 * eye - 0.42 * lid - 0.5 * line - 0.16 * nose);
  } }));
  for (const s of [-1, 1]) {
    // ears standing out below the headcloth
    parts.push(column([[14.9, 0.1, 12.5, 13.1], [15.3, 0.3, 12.3, 13.3], [16.4, 0.45, 12.1, 13.4], [17.1, 0.4, 12.2, 13.3], [17.4, 0.1, 12.5, 13]], s * 2.55, 12, 12, 2.2, face));
  }
  // the royal headcloth: flat crown, the two wings flaring behind the ears, the lappets on the chest
  parts.push(column([[17.3, 2.75, 9.2, 14.5], [17.75, 3.05, 8.9, 14.75], [18.6, 2.85, 9, 14.45], [19.5, 2.25, 9.6, 13.7], [20, 1.35, 10.2, 12.9], [20.15, 0.1, 11.4, 11.6]], 0, 40, 26, 2.8));
  const wing = [[10.8, 1.3, 2.9, 13.2, 15.45], [12, 1.45, 3.15, 12.6, 15.1], [13, 1.7, 3.5, 11.2, 14.5], [13.9, 2.1, 4.6, 10.4, 13], [15, 2.4, 4.75, 10.1, 12.6], [16.4, 2.4, 4.3, 10, 12.9], [17.7, 2.2, 3.6, 10, 13.7], [18.7, 1.6, 2.7, 10.4, 13.8], [19.1, 1.2, 1.9, 11, 13]];
  const striped = (c, p) => c.multiplyScalar(p.y < 19 && ((p.y * 2.3) % 1) < 0.42 ? 0.74 : 1.02);
  for (const s of [-1, 1]) {
    parts.push(surface(20, 56, (u, v) => {
      const [y, x0, x1, zb, zf] = at(wing, v), a = -u * TAU, c = Math.cos(a), k = Math.sin(a);
      return V(s * (x0 + x1) / 2 + ((x1 - x0) / 2) * Math.sign(c) * Math.abs(c) ** 0.5, y, (zb + zf) / 2 + ((zf - zb) / 2) * Math.sign(k) * Math.abs(k) ** 0.5);
    }, stone, { tint: striped }));
  }
  // what remains of the cobra on the brow
  parts.push(column([[17.5, 0.34, 14.4, 15.15], [18.1, 0.26, 14.5, 15.05], [18.55, 0.12, 14.5, 14.8]], 0, 8, 4, 2.4, dark));

  // wind and sand have cut the softer beds back: deep grooves at the neck, ledges down the body
  const band = (y, c, w) => Math.exp(-(((y - c) / w) ** 2));
  const cut = (y) => 0.3 * band(y, 2.4, 0.3) + 0.36 * band(y, 4.5, 0.35) + 0.26 * band(y, 6.3, 0.25) + 0.4 * band(y, 8.2, 0.4) + 0.3 * band(y, 10.1, 0.25) + 0.55 * band(y, 11.5, 0.35) + 0.36 * band(y, 12.6, 0.25);
  const flat = parts.map((part, n) => {
    const p = part.attributes.position, m = part.attributes.normal, c = part.attributes.color;
    const carved = n <= 7; // body, breast, legs, tail and neck; the head keeps its carving
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const smoothFace = z > 12 && y > 12.9 && Math.abs(x) < 4.9;
      const d = smoothFace || !carved ? 0.04 * fbm(x * 1.7, y * 1.7 + z) : cut(y + 0.25 * fbm(x / 3, z / 3)) * (0.75 + 0.5 * noise(x / 2.5, z / 2.5)) + 0.28 * fbm(x / 1.6 + y, z / 1.6);
      const nx = m.getX(i), nz = m.getZ(i), len = Math.hypot(nx, nz) || 1, flatness = Math.min(1, len * 1.4);
      p.setX(i, x - (nx / len) * d * flatness);
      p.setZ(i, z - (nz / len) * d * flatness);
      const tone = 1 - (smoothFace ? 0 : 0.34 * clamp01(cut(y) * 1.8)) + 0.16 * (noise(x / 5, y * 1.3 + z / 7) - 0.5) + 0.1 * (noise(x, y * 3 + z) - 0.5);
      c.setXYZ(i, c.getX(i) * tone, c.getY(i) * tone, c.getZ(i) * tone * (y > 12 ? 0.98 : 1));
    }
    part.computeVertexNormals();
    const out = part.index ? part.toNonIndexed() : part.clone();
    for (const name of Object.keys(out.attributes)) if (!['position', 'normal', 'color'].includes(name)) out.deleteAttribute(name);
    part.dispose();
    return out;
  });
  const whole = mergeGeometries(flat);
  flat.forEach((q) => q.dispose());
  return whole;
}

async function cairoInit(assets, kit) {
  const P = partsFor(kit, 'cr'), parts = P.parts;
  const mats = { walk: coat('crwalk', { walk: 5.2 }), stand: coat('crstand') };
  const board = boardMaker(kit);
  const names = ['خان الخليلي', 'عطارة الحسين', 'قهوة المعز', 'نحاس وفضة', 'أقمشة القاهرة', 'فول وطعمية'];
  const signs = names.map((t, i) => board(t, { w: 2.8, h: 0.55, bg: ['#1f4a3a', '#6a2a1a', '#22384a', '#4a3418', '#5a1c2a', '#28522a'][i], fg: '#f4e2b0' }));
  for (let v = 0; v < 4; v++) {
    P.add(`house${v}`, (b) => cairoHouse(b, v, signs[v], kit.rng(21 + v)));
    await kit.breathe();
  }
  P.add('mosque', (b) => cairoMosque(b));
  P.add('gate', (b) => futuhGate(b));
  P.add('minaretFar', (b) => { minaret(b, 0, 0, 0, 34); b.box(-9, -1, -8, 9, 9, 6, 'stone#c8a878'); onionDome(b, -4, 9, -1, 4.2, 'stone#c4aa80', { h: 6, ribs: true }); });
  P.add('souk', (b) => souk(b, kit.rng(31), signs[0]));
  P.add('souk2', (b) => souk(b, kit.rng(37), signs[1]));
  P.add('ahwa', (b) => ahwa(b));
  P.add('bread', (b) => breadCart(b, kit.rng(41)));
  P.add('lamp', (b) => cairoLamp(b));
  P.add('fanous', (b) => {
    // a garland of lanterns strung across the lane: rope with small lamps
    for (let i = 0; i < 9; i++) {
      const x = -6 + i * 1.5, y = -Math.sin((i / 8) * Math.PI) * 0.6, c = ['#ff9a2a', '#ffd060', '#e8503a', '#3ab0a0'][i % 4];
      b.lathe(x, y - 0.55, 0, [[0.03, 0], [0.15, 0.11], [0.13, 0.32], [0.17, 0.36], [0.03, 0.5]], { l: 'paint', c, glow: 1.6 }, { seg: 6, flat: true });
      if (i < 8) b.beam(V(x, y, 0), V(x + 1.5, -Math.sin(((i + 1) / 8) * Math.PI) * 0.6, 0), 0.025, 'paint#2a2016');
    }
  }, { castShadow: false });
  await kit.breathe();
  P.lod('block', (b) => redBlock(b, kit.rng(43), 6, 12, 9, signs[5]), (b) => { b.box(-6, 0, -4.5, 6, 18, 4.5, 'brick#c07452'); for (let j = 1; j <= 6; j++) b.box(-6.1, j * 3 + 0.25, -4.6, 6.1, j * 3 + 0.45, 4.6, 'concrete#bfb4a2'); for (let j = 1; j < 5; j++) for (let x = -4.6; x < 5; x += 3) b.box(x - 0.6, j * 3 + 1.1, 4.5, x + 0.6, j * 3 + 2.6, 4.53, 'window'); });
  P.lod('block2', (b) => redBlock(b, kit.rng(47), 5, 10, 8, signs[3]), (b) => farBlock(b, 10, 8, 15.4, 'brick#c87a56', 3, 'concrete#bfb4a2'));
  P.add('citadel', (b) => citadel(b));
  for (let v = 0; v < 3; v++) { P.lod(`town${v}`, (b) => downtown(b, v, kit.rng(91 + v), signs[[1, 4, 2][v]]), (b) => farBlock(b, [14, 11, 12][v], 9, 4 + [7, 5, 6][v] * 3.1, ['plaster#e8d6b0', 'plaster#dcc4a8', 'plaster#eee0c4'][v], 3.1, 'stone#f0e4c8')); await kit.breathe(); }
  await kit.breathe();
  P.add('rail', (b) => nileRail(b));
  P.add('tower', (b) => cairoTower(b));
  P.add('nboat', (b) => riverBoat(b));
  const lionStatue = sittingLion();
  P.add('lion', (b) => lionPylon(b, lionStatue));
  lionStatue.dispose();
  P.add('bridge', (b) => nileBridge(b));
  await kit.breathe();
  P.add('pigeon', (b) => pigeonTower(b, kit.rng(53)));
  for (let v = 0; v < 3; v++) P.add(`mud${v}`, (b) => mudHouse(b, v, kit.rng(61 + v)));
  P.mesh('donkey', donkeyCart(), mats.walk);
  P.mesh('camel', camelRest(), mats.stand);
  P.mesh('horse', hantourHorse(), mats.stand);
  P.add('hantour', (b) => hantour(b));
  // stand-in the traffic system needs under the name of its own built-in auto rickshaw model
  P.add('kl_autoT', (b) => b.box(-0.6, 0.3, -1.2, 0.6, 1.7, 1.2, 'paint#141416'));
  parts.kl_autoT = parts.cr_kl_autoT;
  await kit.breathe();

  const limestone = rockMat({ key: 'pyr', bed: 0.16, grain: 0.55, streak: 0.14, courses: 1.05, block: 2.1 });
  P.mesh('khufu', pyramid(208, 134, { seed: 3 }), limestone);
  await kit.breathe();
  P.mesh('khafre', pyramid(196, 134, { seed: 7, cap: 0.22 }), limestone);
  P.mesh('menkaure', pyramid(100, 62, { seed: 11, granite: 0.2 }), limestone);
  await kit.breathe();
  // the long forepaws, cased in courses of small blocks, with their squared toes
  P.add('paws', (b) => {
    const r = kit.rng(77);
    for (const side of [-1, 1]) {
      const x = side * 4.8;
      for (let row = 0; row < 5; row++) {
        const inset = row === 4 ? 0.5 : row === 3 ? 0.18 : 0;
        for (let z = 13.5; z < 29;) {
          const len = Math.min(rr(r, 1.1, 2.4), 29 - z);
          b.box(x - 1.95 + inset + rr(r, -0.06, 0.06), row * 0.82 - 0.4, z, x + 1.95 - inset + rr(r, -0.06, 0.06), row * 0.82 + 0.39, z + len - 0.04, pick(r, ['stone#d0ac74', 'stone#c49e68', 'stone#d8b680']));
          z += len;
        }
      }
      for (let t = 0; t < 4; t++) {
        const tx = x - 1.95 + t * 0.98;
        prism(b, [[29, -0.4], [31.6, -0.4], [31.6, 1.1], [30.9, 2.0], [29, 2.5]], tx + 0.04, tx + 0.94, 'stone#cca870');
      }
    }
  });
  P.mesh('sphinx', sphinx(), rockMat({ key: 'sphinx', bed: 0.45, bedScale: 6, grain: 0.6, streak: 0.18, streakScale: [3, 0.6, 3], scale: 0.6 }));
  P.add('stele', (b) => {
    // the Dream Stele of red granite standing between the paws, with its little altar
    prism(b, [[15.7, -0.4], [16.15, -0.4], [16.15, 3.5], [15.7, 3.5]], -1.25, 1.25, 'stone#8a5a48');
    wallWithHoles(b, [[-1.25, 3.5], [1.25, 3.5], [1.05, 3.95], [0.55, 4.25], [0, 4.35], [-0.55, 4.25], [-1.05, 3.95]], [], 15.7, 16.15, 'stone#8a5a48');
    for (let y = 0.5; y < 2.8; y += 0.27) for (let x = -1; x < 0.95; x += 0.2) b.box(x, y, 16.15, x + 0.12, y + 0.15, 16.17, 'stone#5a3a30');
    for (const s of [-1, 1]) b.box(s * 0.25, 2.9, 16.15, s * 0.95, 3.45, 16.18, 'stone#6a4438');
    b.box(-0.9, -0.4, 17.2, 0.9, 0.7, 18.2, 'stone#c4a474');
  });
  await kit.breathe();
  for (let i = 0; i < 2; i++) P.mesh(`block${i}s`, boulder(71 + i, 1, 0.8, 1, { detail: 2, colour: '#c8a672', facets: 0.5, rough: 0.12 }), rockMat({ key: 'ruin', bed: 0.2, grain: 0.6, streak: 0.1, scale: 2.5 }));

  P.forest('date', { species: 'datepalm', h: 11, tint: '#e0e8b8' });
  P.forest('date2', { species: 'datepalm', h: 8, tint: '#d8e0a8' });
  P.forest('tree', { species: 'broad', h: 6, tint: '#b8c890' });
  P.lod('cane', (b, far) => sugarCane(b, kit.rng(57), far), { castShadow: false });
  P.tuft('clover', { clump: 'grass_a', h: 0.34, w: 1.1, tint: '#b8f08a' });
  P.tuft('dry', { clump: 'tussock', h: 0.4, tint: '#d8c090' });

  const pave = (f) => f.half + 2.6;
  // two rows of old houses, shoulder to shoulder, stalls and tables before them
  const street = (f) => {
    for (const side of [-1, 1]) {
      let s = f.s0 + 0.5, v = f.k + (side > 0 ? 2 : 0);
      while (s < f.s0 + 80) {
        const i = ((v % 4) + 4) % 4, w = [7.2, 9, 6, 8][i];
        const d = side * (pave(f) + 0.2);
        if (f.free(s + w / 2, d + side * 2, 0.5)) {
          f.put(`cr_house${i}`, s + w / 2, d, { face: 'road', y: f.roadY(s) + 0.1 });
          if (f.rnd() < 0.3) f.put(f.rnd() < 0.5 ? 'cr_souk' : 'cr_souk2', s + w / 2, side * (f.half + 1.5), { face: 'road', y: f.roadY(s) + 0.1, scale: 0.85 });
          else if (f.rnd() < 0.2) f.put('cr_ahwa', s + w / 2, side * (f.half + 1.4), { face: 'road', y: f.roadY(s) + 0.1 });
        }
        s += w + 0.05; v++;
      }
      // what stands behind the front row
      for (let q = f.s0 + 10; q < f.s0 + 80; q += 26) if (f.free(q, side * 20, 6)) f.put(f.rnd() < 0.55 ? 'cr_block2' : 'cr_block', q + f.rnd() * 6, side * rr(f.rnd, 19, 26), { face: 'road', y: f.roadY(q) - 0.3 });
    }
    every(f, 23, 5, (s) => f.put('cr_fanous', s, 0, { y: f.roadY(s) + 5.6, face: 'driver', scale: [(f.half + 2.7) / 6, 1, 1] }));
    if (f.k % 3 === 1) f.put('cr_minaretFar', f.s0 + 40, (f.k % 2 ? 1 : -1) * 38, { face: 'road', y: f.roadY(f.s0) - 0.5 });
  };
  const populate = (f) => {
    const id = f.segmentAt(f.s0 + 40).id;
    if (id === 'muizz') street(f);
    else if (id === 'citadel') {
      // the right side is packed with the brick quarters; the left stays low so the Citadel stands clear above
      const tint = ['#ffffff', '#f4e4d4', '#e0ccb8', '#c8b4a4', '#fff0dc', '#d8d0c4'];
      for (let s = f.s0 + 7; s < f.s0 + 80; s += 13) {
        const d = pave(f) + 5.5 + f.rnd() * 3;
        if (f.free(s, d, 4)) {
          const k = f.rnd();
          if (k < 0.34) f.put(`cr_house${f.rnd() * 4 | 0}`, s, pave(f) + 4, { face: 'road', y: f.roadY(s) - 0.1 });
          else if (k < 0.56) f.put(`cr_town${1 + (f.rnd() * 2 | 0)}`, s, d + 2, { face: 'road', y: f.roadY(s) - 0.3, scale: [1, rr(f.rnd, 0.55, 0.8), 1], color: tint[f.rnd() * 6 | 0] });
          else f.put(k < 0.8 ? 'cr_block' : 'cr_block2', s, d + rr(f.rnd, -1, 2), { face: 'road', y: f.roadY(s) - 0.3, rot: rr(f.rnd, -0.12, 0.12), scale: [rr(f.rnd, 0.85, 1.1), rr(f.rnd, 0.6, 1.1), 1], color: tint[f.rnd() * 6 | 0] });
        }
        const d2 = rr(f.rnd, 30, 60);
        if (f.free(s, d2, 5)) f.put('cr_block', s + 4, d2, { rot: f.rnd() * 6, y: f.roadY(s) - 1 });
        const dl = -(pave(f) + 6 + f.rnd() * 12);
        if (f.rnd() < 0.5 && f.free(s, dl, 4)) f.put(`cr_house${f.rnd() * 4 | 0}`, s, dl, { face: 'road', y: f.roadY(s) - 1.2, scale: [0.9, 0.55, 0.9] });
        else if (f.free(s, dl, 2)) f.put(f.rnd() < 0.5 ? 'cr_tree' : 'cr_date2', s, dl, { rot: f.rnd() * 6 });
      }
      if (f.k % 2 === 0) f.put('cr_minaretFar', f.s0 + 24, 36, { face: 'road', y: f.roadY(f.s0) - 0.5 });
      every(f, 34, 0, (s) => f.put('cr_lamp', s, f.half + 0.9, { face: 'along', y: f.roadY(s) + 0.1 }));
    } else if (id === 'nile') {
      for (let s = f.s0 + 2; s < f.s0 + 80; s += 4) f.put('cr_rail', s, f.half + 3.2, { rot: Math.PI / 2 + f.heading(s), y: f.roadY(s) + 0.1 });
      every(f, 26, 8, (s) => f.put('cr_lamp', s, f.half + 2.4, { face: 'along', y: f.roadY(s) + 0.1 }));
      for (let s = f.s0 + 7; s < f.s0 + 80; s += 16) {
        if (f.free(s, -f.half - 9, 4)) f.put(`cr_town${f.rnd() * 3 | 0}`, s, -(f.half + 12 + f.rnd() * 5), { face: 'road', y: f.roadY(s) - 0.3, scale: [1, rr(f.rnd, 0.82, 1.18), 1], color: ['#ffffff', '#f0e0cc', '#e0d4c4', '#fff4e4', '#dcc8b8'][f.rnd() * 5 | 0] });
      }
    } else if (id === 'fields') {
      for (let i = 0; i < 2; i++) {
        const s = f.s0 + 10 + i * 40 + f.rnd() * 14, side = i % 2 ? 1 : -1, d = side * rr(f.rnd, 24, 60);
        if (f.rnd() < 0.75 && f.free(s, d, 9)) {
          f.reserve(s - 8, s + 8, d - 8, d + 8);
          for (let k = 0; k < 3; k++) f.put(`cr_mud${k}`, s + (k - 1) * 8, d + (k % 2) * side * 6, { face: 'road', rot: rr(f.rnd, -0.2, 0.2) });
          f.put('cr_date', s + 9, d + side * 3, { rot: f.rnd() * 6 });
          if (f.rnd() < 0.45) f.put('cr_pigeon', s - 11, d - side * 2, { face: 'road' });
        }
      }
    } else if (id === 'giza') {
      for (let i = 0; i < 16; i++) {
        const s = f.s0 + f.rnd() * 80, d = (f.rnd() < 0.5 ? -1 : 1) * (f.half + 2 + f.rnd() * f.rnd() * 55);
        if (f.free(s, d, 1)) f.put(`cr_block${i % 2}s`, s, d, { scale: 0.1 + f.rnd() * f.rnd() * 0.9, rot: f.rnd() * 6, sink: 0.05 });
      }
      every(f, 40, 0, (s) => f.put('cr_lamp', s, -(f.half + 1.2), { face: 'along' }));
    }
  };

  const still = (f, name, s, d, o = {}) => f.put(`cr_${name}`, s, d, { ...o });
  const events = {
    khan: (f) => {
      // Khan el-Khalili opening off the lane: stalls two deep under strings of lamps
      for (let i = 0; i < 4; i++) for (const side of [-1, 1]) {
        f.put(i % 2 ? 'cr_souk' : 'cr_souk2', f.at + i * 5 + 1, side * (f.half + 1.7), { face: 'road' });
        if (i < 3) f.put('cr_house' + ((i + (side > 0 ? 1 : 0)) % 4), f.at + i * 9 + 3, side * (f.half + 5), { face: 'road' });
      }
      for (let i = 0; i < 6; i++) f.put('cr_fanous', f.at + i * 4, 0, { y: f.roadY(f.at) + 4.6 + (i % 2) * 0.5, face: 'driver', scale: [(f.half + 2.5) / 6, 1, 1] });
    },
    gate: (f) => { f.put('cr_gate', f.at + 4, 0, { face: 'driver', y: f.roadY(f.at + 4) }); },
    mosque: (f, q) => { f.put('cr_mosque', f.at + 14, q.side * (pave(f) + 1), { face: 'road' }); f.put('cr_bread', f.at - 6, q.side * (f.half + 1.6), { face: 'road' }); },
    ahwa: (f, q) => {
      for (let i = 0; i < 4; i++) f.put('cr_ahwa', f.at + i * 3.4, q.side * (f.half + 1.4), { face: 'road', y: f.roadY(f.at) + 0.1 });
      f.put('cr_house0', f.at + 5, q.side * (pave(f) + 0.2), { face: 'road' });
    },
    bread: (f, q) => { for (let i = 0; i < 3; i++) f.put('cr_bread', f.at + i * 3, q.side * (f.half + 1.5), { face: 'road', rot: rr(f.rnd, -0.3, 0.3), y: f.roadY(f.at) + 0.1 }); },
    citadel: (f, q) => {
      const s = f.at + 330, d = -172;
      f.put('cr_citadel', s, d, { y: f.roadY(s) + 26, rot: Math.PI / 2 - 0.35 });
      // the limestone spur it stands on
      for (let i = 0; i < 26; i++) {
        const ss = s + rr(f.rnd, -90, 90), dd = d + rr(f.rnd, 12, 60);
        f.put(`cr_block${i % 2}s`, ss, dd, { y: f.roadY(s) - 4 + rr(f.rnd, 0, 9), scale: [rr(f.rnd, 9, 20), rr(f.rnd, 7, 16), rr(f.rnd, 9, 18)], rot: f.rnd() * 6 });
      }
    },
    felucca: (f) => {
      const list = [];
      f.put('cr_nboat', f.at + 30, f.half + 14, { rot: Math.PI / 2 + f.heading(f.at), y: f.level });
      return movers(f, parts, list);
    },
    tower: (f) => {
      f.put('cr_tower', f.at + 430, 300, { y: f.level + 3 });
      for (let i = 0; i < 26; i++) f.put(`cr_town${i % 3}`, f.at + rr(f.rnd, 150, 620), rr(f.rnd, 300, 400), { rot: -Math.PI / 2 + rr(f.rnd, -0.3, 0.3), y: f.level + 1 });
      for (let i = 0; i < 40; i++) f.put(i % 3 ? 'cr_tree' : 'cr_date', f.at + rr(f.rnd, 150, 620), rr(f.rnd, 268, 290), { y: f.level + 1.2, rot: f.rnd() * 6, scale: 1.2 });
    },
    qasr: (f) => {
      f.put('cr_bridge', f.at, f.half + 6, { y: f.roadY(f.at) - 5.6, rot: f.heading(f.at) });
      for (const ds of [-9, 9]) { f.put('cr_lion', f.at + ds, f.half + 4.8, { face: 'road' }); f.put('cr_lion', f.at + ds, -(f.half + 4.8), { face: 'road' }); }
    },
    promenade: (f) => {
      for (let i = 0; i < 6; i++) f.put('cr_date', f.at + i * 8, f.half + 2.1, { rot: f.rnd() * 6, y: f.roadY(f.at) });
      f.put('cr_bread', f.at + 12, -(f.half + 1.6), { face: 'road' });
      const horseS = f.at + 30, d = -(f.half + 1.6);
      f.put('cr_hantour', horseS, d, { face: 'along', y: f.roadY(horseS) + 0.1 });
      f.put('cr_horse', horseS + 2.4, d, { face: 'along', y: f.roadY(horseS) + 0.1 });
    },
    dovecote: (f, q) => {
      const d = q.side * 17;
      f.put('cr_pigeon', f.at, d, { face: 'road', scale: 1.15 });
      f.put('cr_pigeon', f.at + 13, d + q.side * 6, { face: 'road', scale: 0.9 });
      f.put('cr_mud1', f.at - 11, d + q.side * 2, { face: 'road' });
      f.put('cr_date', f.at + 6, d + q.side * 5, {});
      f.put('cr_date2', f.at - 4, d - q.side * 3, {});
    },
    donkey: (f) => {
      const list = [
        { part: 'cr_donkey', s: f.at, d: f.half + 1.2, step: null },
        { part: 'cr_donkey', s: f.at + 34, d: f.half + 1.3, step: null },
      ];
      const made = movers(f, parts, list);
      // they plod along the verge the way the traffic goes
      const meshes = f.group.children.filter((m) => m.geometry === parts.cr_donkey.geometry);
      return {
        update: (fr) => {
          made.update(fr);
          meshes.forEach((m, i) => {
            const s = f.at + i * 34 + ((fr.t * 1.3) % 40);
            m.position.set(f.roadX(s) + f.half + 1.25, f.roadY(s) - 0.12, -(s - f.zero));
            m.rotation.y = Math.PI + f.heading(s);
          });
        },
      };
    },
    village: (f, q) => {
      const side = q.side;
      for (let i = 0; i < 5; i++) f.put(`cr_mud${i % 3}`, f.at + i * 9, side * (10 + (i % 2) * 3), { face: 'road', rot: rr(f.rnd, -0.15, 0.15) });
      for (let i = 0; i < 6; i++) f.put(i % 2 ? 'cr_date' : 'cr_date2', f.at + i * 8 - 3, side * rr(f.rnd, 16, 24), { rot: f.rnd() * 6 });
      f.put('cr_bread', f.at + 14, side * 6, { face: 'road' });
    },
    pyramids: (f) => {
      // They stand beyond the end of the drive, so that they grow ahead of the car all the way: Khufu to the
      // left, Khafre with its cap further on, little Menkaure and the queens' pyramids to the right
      const y = f.roadY(f.at);
      f.put('cr_khufu', f.at + 1080, -225, { y: y - 1, rot: 0.18 });
      f.put('cr_khafre', f.at + 1720, -125, { y: y + 4, rot: 0.2 });
      f.put('cr_menkaure', f.at + 1820, 175, { y: y + 2, rot: 0.16 });
      for (const [ds, d, k] of [[1620, 118, 0.34], [1690, 160, 0.3], [1560, 80, 0.28]]) f.put('cr_menkaure', f.at + ds, d, { y, rot: 0.16, scale: k });
    },
    sphinx: (f) => {
      // it looks out towards the road and the oncoming car
      for (const name of ['sphinx', 'paws', 'stele']) f.put(`cr_${name}`, f.at + 420, -52, { y: f.roadY(f.at) - 1.4, rot: 0.75 });
      for (let i = 0; i < 16; i++) f.put(`cr_block${i % 2}s`, f.at + rr(f.rnd, 370, 450), -rr(f.rnd, 18, 30), { scale: rr(f.rnd, 0.8, 2), rot: f.rnd() * 6 });
    },
    camelrank: (f, q) => {
      for (let i = 0; i < 5; i++) still(f, 'camel', f.at + i * 4.2, q.side * (9 + (i % 2) * 2.2), { rot: q.side > 0 ? -1.5 - rr(f.rnd, -0.5, 0.5) : 1.5 + rr(f.rnd, -0.5, 0.5), scale: rr(f.rnd, 0.95, 1.1) });
    },
    hantour: (f, q) => {
      for (let i = 0; i < 2; i++) {
        const s = f.at + i * 12, d = q.side * (f.half + 2.2);
        f.put('cr_hantour', s, d, { face: 'along' });
        f.put('cr_horse', s + 2.4, d, { face: 'along' });
      }
    },
  };

  return {
    parts, populate, events,
    update: ({ t }) => { clock.value = t; },
    backdrop(b) {
      // the far bank of the city: a jumble of pale towers and blocks in the dust
      b.skyline({ seed: 81, count: 240, height: [14, 60], width: [18, 46], colours: ['#c8a888', '#b89880', '#d8c4a4', '#a89484'], haze: 0.5, spread: 1.3, near: 1100, depth: 800, spires: 0.04 });
      b.range({ r0: 2000, r1: 2900, na: 360, nr: 12, height: (x, z, th, t) => b.crest(t, x, z) * Math.max(0, 30 + 50 * b.fbm(x / 800, z / 800)) * b.sunGap(th, 0.3) },
        { rock: '#b89a70', rock2: '#a8906a', haze: 0.66, bump: 0.6 }, -28);
    },
  };
}

const crStreet = sides(flat({ drop: 0.1, rough: 0.1 }));
const crHill = (s, a, ry, level, side) => ry - 0.3 + (side < 0 ? 26 * smooth(70, 160, a) * smooth(1350, 1500, s) * (1 - smooth(2150, 2300, s)) : 0) + 0.3 * fbm(s / 40, a / 40) * smooth(12, 30, a);
const crNile = sides(flat({ drop: 0.2, rough: 0.2 }), lake({ from: 8.5, shore: 2.5, width: 250, depth: 5, far: 6 }));
const crDesert = sides(hills({ amp: 4, from: 60, reach: 120, scale: 170 }));

const CAIRO = {
  id: 'eg-cairo', country: 'Ai Cập', name: 'Cairo – Giza', flag: '🇪🇬', continent: 'africa',
  blurb: 'Phố cổ al-Muizz, Thành Saladin, thuyền felucca trên sông Nile và kim tự tháp Giza',
  leftHand: false, kind: ['city', 'river', 'desert'], season: 'winter',
  road: { lanes: 2, laneWidth: 3, shoulder: 0.3, surface: 'asphalt', markings: { centre: 'dashed-white', edge: 'none' }, bend: 0.22, height: (s) => 7 + 0.6 * Math.sin(s / 310) + 3.5 * smooth(4400, 4900, s) },
  water: { level: 2.6, color: '#3e6a5e', mix: 0.7, waves: 0.18 },
  times: { sunset: 5, day: 3, night: 2, dawn: 2 },
  weather: { clear: 8, overcast: 1, rain: 0.1, fog: 0.8 },
  air: { tint: '#dcc29c', mix: 0.18, near: 220, far: 2400 },
  life: [],
  traffic: { density: 0.6, mix: { sedan: 4, minivan: 3, pickup: 1.5, bus: 1, moto: 2, hatch: 2, taxi: 0 }, local: [{ id: 'toktok', part: 'kl_autoT', kmh: 30, share: 1.4, lane: 'edge', reason: 'Tuk tuk (toktok) chở khách khắp các khu phố Cairo và Giza' }] },
  people: { density: 0.6, dress: ['áo galabeya dài', 'khăn trùm hijab', 'sơ mi quần tây', 'khăn quấn đầu của nông dân'], activities: ['uống trà ở quán ahwa', 'bán bánh mì baladi', 'đội khay bánh trên đầu đạp xe', 'mặc cả ở chợ', 'câu cá trên bờ sông Nile', 'dắt lạc đà'] },
  signs: { style: 'vienna', name: 'القاهرة', alt: 'Cairo' },
  authentic: {
    gate: 'Bab al-Futuh, cổng thành phía bắc thời Fatimid, mở đầu phố al-Muizz',
    khan: 'Chợ Khan el-Khalili bán đèn lồng fanous bằng đồng và gia vị từ thời Mamluk',
    mosque: 'Phố al-Muizz dày đặc thánh đường Mamluk với cổng muqarnas, đá sọc và tháp ba tầng',
    ahwa: 'Quán ahwa vỉa hè với bàn mặt đá, trà và shisha',
    bread: 'Bánh mì dẹt baladi xếp trên giá lá cọ là cảnh hằng ngày',
    citadel: 'Thành Saladin với thánh đường Muhammad Ali, hai tháp mảnh nhìn khắp Cairo',
    felucca: 'Thuyền nhà hàng neo ở bờ sông Nile',
    boats: 'Thuyền buồm felucca trên sông Nile',
    tower: 'Tháp Cairo hình hoa sen trên đảo Gezira',
    qasr: 'Cầu Qasr al-Nil với những tượng sư tử đồng ở hai đầu',
    promenade: 'Đường Corniche ven sông: chà là, xe ngựa hantour và hàng rong',
    dovecote: 'Tháp nuôi bồ câu bằng đất nung hình nón của làng quê Ai Cập',
    donkey: 'Xe lừa chở cỏ ba lá berseem về làng',
    village: 'Làng nhà gạch bùn giữa ruộng mía và chà là ven Nile',
    animals: 'Trâu nước, bò và lạc đà ở vùng này',
    birds: 'Cò trắng ruộng và bồ câu',
    pyramids: 'Ba kim tự tháp Khufu, Khafre (còn lớp ốp ở đỉnh) và Menkaure trên cao nguyên Giza',
    sphinx: 'Tượng Nhân sư lớn canh trước kim tự tháp Khafre',
    camelrank: 'Lạc đà phủ thảm đỏ chờ khách ở Giza',
    hantour: 'Xe ngựa mui đen chở khách quanh Giza',
  },
  route: {
    length: 6400, limit: 45, blend: 100,
    segments: [
      { at: 0, id: 'muizz', name: 'Phố cổ al-Muizz', people: { density: 0.85 }, terrain: crStreet, pavement: 2.6, kerb: '#c8b694', ground: { land: ['paving', [1.0, 0.9, 0.74]], pave: ['paving', [1.05, 0.94, 0.76]] }, plants: [] },
      { at: 1250, id: 'citadel', name: 'Dưới chân Thành Saladin', terrain: sides(crHill), pavement: 2.2, kerb: '#c8b694', ground: { land: ['soil', [1.2, 1.02, 0.78]], pave: ['paving', [0.95, 0.86, 0.72]] }, plants: [{ kind: 'cr_tree', every: 31, d: [7.2, 7.8] }] },
      { at: 2250, id: 'nile', name: 'Đường Corniche bên sông Nile', terrain: crNile, pavement: 2.6, kerb: '#c8b694', ground: { land: ['paving', [0.95, 0.86, 0.72]], pave: ['paving', [1.05, 0.95, 0.8]], shore: ['soil', [0.7, 0.65, 0.45]] }, plants: [{ kind: 'cr_date', every: 34, d: [7.4, 8], side: 'left' }, { kind: 'cr_tree', every: 17, d: [9, 11], side: 'left' }] },
      { at: 3550, id: 'fields', name: 'Ruộng đồng châu thổ', terrain: sides(flat({ drop: 0.7, rough: 0.15 })), ground: { verge: ['soil', [1.0, 0.88, 0.66]], land: ['meadow', [0.8, 1.15, 0.5]] }, plants: [
        { kind: 'cr_cane', per100: 150, d: [8, 22], side: 'left', scale: [0.85, 1.15] }, { kind: 'cr_clover', per100: 300, d: [5, 26], side: 'right' }, { kind: 'cr_clover', per100: 90, d: [24, 44], side: 'left' },
        { kind: 'cr_date', per100: 3.2, d: [6, 90] }, { kind: 'cr_date2', per100: 3, d: [8, 60] }, { kind: 'cr_tree', per100: 1.6, d: [10, 110] },
      ] },
      { at: 4650, id: 'giza', name: 'Cao nguyên Giza', terrain: crDesert, ground: { verge: ['soil', [1.35, 1.14, 0.84]], land: ['sand', [1.12, 0.98, 0.76]] }, plants: [{ kind: 'cr_dry', per100: 8, d: [6, 40] }, { kind: 'cr_date', per100: 0.4, d: [30, 70] }] },
    ],
    events: [
      { at: 62, span: 8, kind: 'gate', name: 'Cổng Bab al-Futuh', clear: [-30, 30], lead: 900, trail: 120 },
      { at: 140, span: 40, kind: 'mosque', name: 'Thánh đường Mamluk trên phố al-Muizz', params: { side: -1 }, clear: [-30, -4] },
      { at: 340, span: 16, kind: 'ahwa', name: 'Quán cà phê vỉa hè', params: { side: 1 }, clear: [4, 16] },
      { at: 500, span: 40, kind: 'khan', name: 'Chợ Khan el-Khalili', clear: [[-16, -4], [4, 16]] },
      { at: 700, span: 10, kind: 'bread', name: 'Hàng bánh mì baladi', params: { side: -1 }, clear: [-7, -4] },
      { at: 860, span: 40, kind: 'mosque', name: 'Cổng muqarnas và tháp ba tầng', params: { side: 1 }, clear: [4, 30] },
      { at: 1070, span: 40, kind: 'khan', name: 'Hàng đèn đồng', clear: [[-16, -4], [4, 16]] },
      { at: 1280, span: 30, kind: 'birds', name: 'Đàn bồ câu trên mái phố cổ', params: { species: 'pigeon', d: -18, count: 30 } },
      { at: 1500, span: 120, kind: 'citadel', name: 'Thành Saladin và thánh đường Muhammad Ali', lead: 1400, trail: 450, clear: [-240, -30] },
      { at: 1820, span: 16, kind: 'ahwa', name: 'Quán trà góc phố', params: { side: -1 }, clear: [-16, -4] },
      { at: 2040, span: 40, kind: 'mosque', name: 'Thánh đường dưới chân thành', params: { side: 1 }, clear: [4, 30] },
      { at: 2300, span: 40, kind: 'promenade', name: 'Đường Corniche' },
      { at: 2520, span: 60, kind: 'boats', name: 'Thuyền felucca trên sông Nile', params: { type: 'felucca', d: 55, count: 6, spread: 150 } },
      { at: 2720, span: 60, kind: 'felucca', name: 'Thuyền nhà hàng bên bờ', clear: [6, 30] },
      { at: 2900, span: 30, kind: 'tower', name: 'Tháp Cairo trên đảo Gezira', lead: 1200, trail: 350 },
      { at: 3130, span: 30, kind: 'qasr', name: 'Cầu Qasr al-Nil và những con sư tử', lead: 800, trail: 250 },
      { at: 3360, span: 60, kind: 'boats', name: 'Đoàn felucca đón gió', params: { type: 'felucca', d: 40, count: 5, spread: 110 } },
      { at: 3600, span: 30, kind: 'dovecote', name: 'Tháp bồ câu', params: { side: 1 }, clear: [8, 30] },
      { at: 3800, span: 50, kind: 'donkey', name: 'Xe lừa chở cỏ', clear: [3.5, 6] },
      { at: 3990, span: 40, kind: 'animals', name: 'Đàn trâu nước', params: { species: 'water_buffalo', d: -17, count: 6 }, clear: [-34, -9] },
      { at: 4160, span: 45, kind: 'village', name: 'Làng gạch bùn', params: { side: -1 }, clear: [-32, -6] },
      { at: 4350, span: 40, kind: 'birds', name: 'Cò trắng trên ruộng', params: { species: 'egret', d: 18, count: 16 } },
      { at: 4550, span: 30, kind: 'dovecote', name: 'Tổ bồ câu bằng đất', params: { side: -1 }, clear: [-30, -8] },
      { at: 4720, span: 40, kind: 'pyramids', name: 'Kim tự tháp Giza', lead: 2400, trail: 2400 },
      { at: 4930, span: 24, kind: 'camelrank', name: 'Lạc đà phủ thảm chờ khách', params: { side: 1 }, clear: [6, 16] },
      { at: 5140, span: 26, kind: 'hantour', name: 'Xe ngựa Giza', params: { side: -1 }, clear: [-9, -3] },
      { at: 5340, span: 450, kind: 'sphinx', name: 'Tượng Nhân sư', lead: 1300, trail: 300, clear: [-90, -12] },
      { at: 5600, span: 24, kind: 'camelrank', name: 'Đoàn lạc đà nghỉ chân', params: { side: -1 }, clear: [-16, -6] },
      { at: 5750, span: 60, kind: 'animals', name: 'Đàn lạc đà đi trên cát', params: { species: 'camel', d: 24, count: 7 }, clear: [12, 44] },
      { at: 5980, span: 26, kind: 'hantour', name: 'Xe ngựa dưới chân kim tự tháp', params: { side: 1 }, clear: [3, 9] },
      { at: 6170, span: 24, kind: 'camelrank', name: 'Lạc đà bên đường', params: { side: -1 }, clear: [-16, -6] },
      { at: 6300, span: 40, kind: 'birds', name: 'Chim én lượn trên cao nguyên', params: { species: 'swallow', d: -20, count: 20 } },
    ],
  },
  init: cairoInit,
};

