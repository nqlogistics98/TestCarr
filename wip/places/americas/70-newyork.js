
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
function nyTower(b, kit, i) {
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
    for (let q = y + 3.6; q < y + h - 0.6; q += 3.2) b.box(-ww / 2 - 0.05, q, -dd / 2 - 0.05, ww / 2 + 0.05, q + 0.7, dd / 2 + 0.06, stone);
    y += h;
    b.box(-ww / 2 - 0.3, y - 0.2, -dd / 2 - 0.3, ww / 2 + 0.3, y + 0.5, dd / 2 + 0.3, 'stone#e0d4bc', { bottom: true });
  }
  if (i % 2) nyTank(b, 0, y + 0.4, 0);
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
  donkey(b, { coat: '#5a3a28', horse: true });
  const black = 'paint#1a1a1e';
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

function newyorkInit(assets, kit) {
  const parts = {};
  const S = (t, o = {}) => kit.sign({ ppm: 120, w: 5, h: 0.6, lines: [{ t, size: 0.36 }], bg: '#1f3a2a', fg: '#f4ead0', border: '#f4ead0', wear: 0.6, lit: 0.5, ...o });
  const M = (t, o = {}) => kit.sign({ ppm: 68, w: 11, h: 1.7, lines: [{ t, size: 0.9, weight: 800 }], bg: '#f8f0d8', fg: '#a81420', border: '#a81420', lit: 0.9, wear: 0, ...o });
  const paintAd = (hue, word) => kit.sign({ ppm: 56, w: 6, h: 4, lines: [{ t: word, size: 0.9, weight: 800 }], bg: hue, fg: '#ffffff', border: '#ffffff', lit: 1, wear: 0 });
  const signs = {
    shops: [S('BOOKS · RECORDS'), S('DELI & GROCERY', { bg: '#7a1f1a' }), S('COFFEE ROASTERS', { bg: '#3a2a20' }), S('GALLERY', { bg: '#f4ead0', fg: '#1a1a1a', border: '#1a1a1a' }), S('PIZZA BY THE SLICE', { bg: '#a8201a' }), S('FLOWERS', { bg: '#2a5a3a' })],
    marquee: [M('NOW PLAYING · AUTUMN SONGS'), M('THE GRAND — A NEW MUSICAL', { bg: '#14204a', fg: '#ffe080', border: '#ffe080' }), M('JAZZ TONIGHT', { bg: '#2a0a2a', fg: '#ff9ad0', border: '#ff9ad0' })],
    ads: [paintAd('#d8205a', 'DANCE'), paintAd('#1a6ad8', 'JAZZ'), paintAd('#e8801a', 'BROADWAY'), paintAd('#6a20a8', 'ENCORE'), paintAd('#108a7a', 'MATINEE')],
    bridge: S('BROOKLYN BRIDGE', { w: 6, h: 0.9 }),
  };
  for (let i = 0; i < 6; i++) parts[`ny_brown${i}`] = kit.make((b) => nyBrownstone(b, kit, i));
  for (let i = 0; i < 6; i++) parts[`ny_loft${i}`] = kit.make((b) => nyLoft(b, kit, i, signs.shops[i]));
  for (let i = 0; i < 4; i++) parts[`ny_tower${i}`] = kit.make((b) => nyTower(b, kit, i));
  for (let i = 0; i < 3; i++) parts[`ny_theatre${i}`] = kit.make((b) => nyTheatre(b, kit, i, signs.marquee[i]));
  for (let i = 0; i < 3; i++) parts[`ny_bill${i}`] = kit.make((b) => nyBillboard(b, kit, i, signs.ads));
  for (let i = 0; i < 3; i++) parts[`ny_rock${i}`] = kit.make((b) => nySchist(b, kit, i));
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
        // the blocks behind the park, and the towers beyond them
        if (id === 'park' && s % 24 < 8) f.put(`ny_tower${Math.floor(hash(s * 0.17) * 4)}`, s, h + 150 + hash(s) * 40, { face: 'road', y: y - 1, scale: [1.3, 1.1 + hash(s * 3) * 0.8, 1] });
      }
    },
    backdrop(b) {
      // Manhattan ahead, New Jersey and Queens low on the horizon
      b.skyline({ seed: 7, count: 340, height: [30, 330], width: [18, 40], spires: 0.05, haze: 0.34, spread: 1.7, near: 1050, depth: 650,
        colours: ['#8d9aa8', '#b8aa98', '#6e7d91', '#c8c0b0', '#8a6a5a', '#a8b8c8'] });
      b.range({ r0: 2000, r1: 2600, na: 400, nr: 10, height: (x, z, th, t) => b.crest(t, x, z) * (16 + 26 * Math.max(0, b.fbm(x / 500, z / 500) + 0.25)) },
        { rock: '#6a6e78', veg: '#5a4a2e', vegLine: 300, vegAmt: 1, haze: 0.66, bump: 0.4 }, -30);
    },
  };
}

const NY_STREET = { land: ['paving', [0.62, 0.6, 0.58]], verge: ['paving', [0.7, 0.68, 0.66]], pave: ['paving', [0.82, 0.8, 0.77]], relief: 0 };
const NY_PARK = { land: ['meadow', [1.05, 0.95, 0.55]], verge: ['soil', [1.0, 0.86, 0.66]], pave: ['paving', [0.86, 0.8, 0.72]], shore: ['soil', [0.9, 0.82, 0.66]] };
const nyBlocks = flat({ drop: 0.02, rough: 0 });
const nyEastRiver = (s, a, ry, level) => level - 6;
const nyLawn = hills({ amp: 3.5, from: 16, reach: 40, scale: 60, rise: 1 });
const nyPond = lake({ from: 14, shore: 6, width: 75, depth: 3, far: 5, farScale: 80 });

const PLACE_NEWYORK = {
  id: 'us-newyork',
  country: 'United States', name: 'New York', flag: '🇺🇸', continent: 'north-america', leftHand: false,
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
        at: 0, id: 'brooklyn', name: 'Brooklyn Heights', terrain: sides(nyBlocks), ground: NY_STREET, pavement: 4.5, verge: 0.2, kerb: '#b8b4ac',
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
        at: 2150, id: 'soho', name: 'SoHo', terrain: sides(nyBlocks), ground: NY_STREET, pavement: 4, verge: 0.2, kerb: '#b8b4ac',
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
