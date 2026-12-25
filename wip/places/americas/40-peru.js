
/* =====================================================================================
   THE SACRED VALLEY AND CUSCO, PERU. The salt pans of Maras and the round terraces of Moray, the
   weaving village of Chinchero, the maize fields of the Urubamba under terraced mountains, the Inca
   walls of Ollantaytambo and the blue-doored lanes and great square of Cusco.
   ===================================================================================== */
const PE_WOOL = ['#c8182a', '#e85a1a', '#f0a81a', '#1f8a6a', '#2a5ab0', '#8a2a8a', '#d8247c', '#f4ecd8'];
const PE_STONE = ['rubble#a89880', 'rubble#988870', 'rubble#b4a48a', 'stone#a4947c'];

// a course of Inca masonry: big fitted blocks, each a slightly different, slightly bulging stone
function incaWall(b, rnd, x0, x1, y0, y1, z, { depth = 0.7, course = 0.62, batter = 0.05 } = {}) {
  b.box(x0, y0 - 1.5, z - depth, x1, y1, z - 0.06, 'rubble#6f6252');
  let y = y0, row = 0;
  while (y < y1 - 0.1) {
    const h = Math.min(y1 - y, course * (0.85 + rnd() * 0.4) * (row === 0 ? 1.3 : 1));
    let x = x0;
    while (x < x1 - 0.05) {
      let w = 0.55 + rnd() * 0.85;
      if (x1 - x - w < 0.4) w = x1 - x;
      const zf = z - (y - y0) * batter, tone = pick(rnd, ['stone#a89880', 'stone#988a76', 'stone#b4a48c', 'stone#9c8e7a', 'stone#aa9a84']);
      const g = 0.012, c = 0.07, P = (px, py, pz) => V(px, py, pz);
      // face with bevelled edges, so every block catches the light by itself
      b.quad(P(x + c, y + c, zf + 0.04), P(x + w - c, y + c, zf + 0.04), P(x + w - c, y + h - c, zf + 0.04), P(x + c, y + h - c, zf + 0.04), tone);
      b.quad(P(x + g, y + g, zf - 0.05), P(x + w - g, y + g, zf - 0.05), P(x + w - c, y + c, zf + 0.04), P(x + c, y + c, zf + 0.04), tone);
      b.quad(P(x + c, y + h - c, zf + 0.04), P(x + w - c, y + h - c, zf + 0.04), P(x + w - g, y + h - g, zf - 0.05), P(x + g, y + h - g, zf - 0.05), tone);
      b.quad(P(x + g, y + g, zf - 0.05), P(x + c, y + c, zf + 0.04), P(x + c, y + h - c, zf + 0.04), P(x + g, y + h - g, zf - 0.05), tone);
      b.quad(P(x + w - c, y + c, zf + 0.04), P(x + w - g, y + g, zf - 0.05), P(x + w - g, y + h - g, zf - 0.05), P(x + w - c, y + h - c, zf + 0.04), tone);
      x += w;
    }
    y += h; row++;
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
    b.quad(V(p.x, -3.2, p.z), V(q.x, -3.2, q.z), V(q.x, 0, q.z), V(p.x, 0, p.z), 'plaster#c0a080', { double: true });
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

const TERR = { from: 13, step: 2.7, tread: 8.5, steps: 8 };
const terraced = (s, a, ry) => {
  const u = Math.max(0, a - TERR.from) / TERR.tread, i = Math.min(TERR.steps, Math.floor(u)), q = u - Math.floor(u);
  return ry - 0.5 + TERR.step * (i + (i < TERR.steps ? smooth(0.86, 1, q) : 0));
};

function peruInit(assets, kit) {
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
  parts.pe_wall = kit.make((b) => incaWall(b, kit.rng(780), -4.02, 4.02, -0.2, 2.6, 0, { course: 0.66 }));
  parts.pe_terr = kit.make((b) => { // a terrace retaining wall of rough fieldstone
    b.box(-4.02, -3.2, -0.5, 4.02, 0.22, 0.05, 'rubble#a8947a');
    const rnd = kit.rng(782);
    for (let k = 0; k < 14; k++) { const x = -3.8 + k * 0.57; b.dome(x, 0.16, -0.22, 0.2 + rnd() * 0.12, pick(rnd, PE_STONE), { h: 0.12 + rnd() * 0.1, seg: 6, steps: 2 }); }
  });
  parts.pe_wallB = kit.make((b) => { // dry stone field wall
    const rnd = kit.rng(784);
    for (let row = 0; row < 3; row++) for (let x = -4; x < 3.9; x += 0.5) b.dome(x + (row % 2) * 0.22, row * 0.26 - 0.1, (rnd() - 0.5) * 0.14, 0.28 + rnd() * 0.08, pick(rnd, PE_STONE), { h: 0.3, seg: 6, steps: 2 });
  });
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
  tuft(parts, kit, 'pe_maize', 'rice', 1.9, 0.95, '#d8d884');
  tuft(parts, kit, 'pe_quinoaR', 'poppy', 1.15, 0.8, '#d84a3a');
  tuft(parts, kit, 'pe_quinoaY', 'yellow', 1.1, 0.8, '#f2b840');
  tuft(parts, kit, 'pe_crop', 'grass_a', 0.45, 0.8, '#cfe088');

  const events = {
    salineras(f) {
      // hundreds of pans stepping down the gully below the road
      for (let row = 0; row < 9; row++) {
        for (let i = 0; i < 34; i++) {
          const s = f.at - 14 + i * 4.9 + (row % 2) * 2.4 + f.rnd() * 0.8, d = -(f.half + 6.5 + row * 4.3 + 2.2 * Math.sin(i * 0.5 + row));
          if (f.rnd() < 0.07) continue;
          const y = f.groundY(s, d + 1.6) + 0.45; // each pool sits level, just proud of the slope
          f.put(`pe_pan${(f.rnd() * 4) | 0}`, s, d, { y, rot: f.heading(s) + (f.rnd() - 0.5) * 0.25, scale: 0.96 + f.rnd() * 0.1 });
        }
      }
      f.build((b) => {
        for (const x of [-1.3, 1.3]) b.beam(V(x, 0, 0), V(x, 1.9, 0), 0.1, 'wood#6a4a2e');
        b.sign(signs.sal, 0, 1.7, 0.08, { width: 2.8 });
        for (let k = 0; k < 8; k++) b.lathe(2.3 + (k % 4) * 0.55, 0 + Math.floor(k / 4) * 0.34, -Math.floor(k / 4) * 0.2, [[0.24, 0], [0.3, 0.14], [0.22, 0.3], [0.07, 0.38], [0.1, 0.44]], 'fabric#e8dcc4', { seg: 9 });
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
          b.box(-hw, y + 3.12, z - 4, hw, y + 3.3, z - 0.25, 'soil#a89464');
          herbs(b, rnd, (rnd() - 0.5) * hw, y + 3.3, z - 2, 2.5, 90, ['leaf#8a9a3a', 'leaf#a8a44a'], 0.55);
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
        }
        if (id === 'ollanta') {
          for (const side of [-1, 1]) if (f.free(s, side * (h + 2.4), 1)) f.put('pe_wall', s, side * (h + 2.4), { y: y + 0.02, face: 'road' });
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
const PE_FARM = { land: ['soil', [1.15, 0.86, 0.66]], verge: ['soil', [1.1, 0.86, 0.66]], rock: { above: 40, tint: [1.0, 0.82, 0.64] } };
const PE_STREET = { land: ['paving', [0.78, 0.68, 0.56]], verge: ['paving', [0.72, 0.64, 0.54]], pave: ['paving', [0.86, 0.76, 0.64]], relief: 0 };
const peTown = flat({ drop: 0.05, rough: 0 });
const peSalt = (s, a, ry, level, side) => ry - 0.3 - 7.5 * smooth(8, 46, a) + 46 * smooth(70, 190, a) * (0.6 + noise(s / 120, a / 80));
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
          { kind: 'pe_maize', per100: 130, d: [6, 13], side: 'left', scale: [0.85, 1.1] },
          { kind: 'pe_maize', per100: 100, d: [45, 62], side: 'left' },
          { kind: 'pe_crop', per100: 100, d: [14, 75], side: 'right' },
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
