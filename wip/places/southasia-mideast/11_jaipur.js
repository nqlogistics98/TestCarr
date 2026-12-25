
/* ====================================================================================
   JAIPUR (Rajasthan): below Amber fort, past the water palace in Man Sagar, through the city gate
   into the pink bazaar streets, the Hawa Mahal, the Isarlat tower and the Albert Hall gardens.
   ==================================================================================== */
const PINK = '#d4785a', PINK_D = '#b9604a', PINK_L = '#e59576', CHUNA = '#f4e8d8';

// the uniform bazaar frontage that Sawai Jai Singh's city is known for
function pinkShop(b, v, sign, r) {
  const w = 8, x0 = -w / 2, x1 = w / 2, zf = 3, H = 3.7;
  const wall = `plaster${PINK}`, dk = `plaster${PINK_D}`, white = `paint${CHUNA}`;
  b.box(x0, -1.2, -3, x1, 0.3, zf + 0.35, 'stone#c49a86');
  // arcade of three shop mouths
  for (let i = 0; i < 3; i++) {
    const a = x0 + (i * w) / 3;
    archBay(b, { x0: a, x1: a + w / 3, y0: 0.3, y1: H, z: zf, type: 'cusped', w: (w / 3) * 0.8, sill: 0.32, apex: 3.25, depth: 0.85, wall: { l: 'plaster', c: PINK, glow: 0.14 }, reveal: dk, fill: 'shop', trim: white, trimW: 0.09, seg: 16 });
  }
  b.box(x0, H, zf - 0.05, x1, H + 0.16, zf + 0.42, white);
  // tin sunshade over the pavement
  b.quad(V(x0, H - 0.3, zf + 1.3), V(x1, H - 0.3, zf + 1.3), V(x1, H + 0.02, zf + 0.3), V(x0, H + 0.02, zf + 0.3), `metal${v % 2 ? '#b4563e' : '#8f9498'}`, { double: true });
  if (sign) b.sign(sign, 0, H + 0.62, zf + 0.06, { width: 4.4, back: false });
  // the floor above: white-bordered niches and windows
  const y = H + 1.0, floors = v === 2 ? 1 : v === 3 ? 3 : 2, fh = 2.9;
  b.quad(V(x0, H, zf), V(x1, H, zf), V(x1, y, zf), V(x0, y, zf), wall);
  for (let f = 0; f < floors; f++) {
    const fy = y + f * fh, bays = f === 1 && v !== 1 ? 5 : 3;
    for (let i = 0; i < bays; i++) {
      const a = x0 + (i * w) / bays;
      if (f === 0 && v !== 2 && i === 1) { b.quad(V(a, fy, zf), V(a + w / bays, fy, zf), V(a + w / bays, fy + fh, zf), V(a, fy + fh, zf), wall); continue; }
      archBay(b, { x0: a, x1: a + w / bays, y0: fy, y1: fy + fh, z: zf, type: 'cusped', w: (w / bays) * 0.5, sill: fy + 0.62, apex: fy + 2.36, depth: 0.14, wall, fill: (i + f + v) % 3 === 0 ? 'lattice#c98a70' : 'shutters#6a8a8a', trim: white, trimW: 0.08, seg: 12 });
      // white painted panel line around each bay
      const bx = a + w / bays / 2, hw = (w / bays) * 0.4;
      b.box(bx - hw, fy + 2.55, zf, bx + hw, fy + 2.6, zf + 0.03, white).box(bx - hw, fy + 0.4, zf, bx + hw, fy + 0.45, zf + 0.03, white);
      for (const s of [-1, 1]) b.box(bx + s * hw - 0.025, fy + 0.4, zf, bx + s * hw + 0.025, fy + 2.6, zf + 0.03, white);
    }
    b.box(x0, fy - 0.06, zf - 0.02, x1, fy + 0.06, zf + 0.14, white);
  }
  if (v !== 2) jharokha(b, 0, y + 0.5, zf, { w: 2.1, h: 2.05, out: 0.65, wall: `plaster${PINK_L}`, trim: white, fill: 'lattice#b97a62', roof: v === 1 ? 'bangla' : 'dome' });
  const top = y + floors * fh;
  b.box(x0, top - 0.04, zf - 0.06, x1, top + 0.16, zf + 0.3, white);
  parapet(b, x0, x1, top + 0.16, zf + 0.02, { mat: wall, trim: white, h: 0.95, step: 0.62 });
  if (v === 0 || v === 3) for (const s of [-1, 1]) chhatri(b, s * (w / 2 - 0.85), top + 0.16, zf - 1.0, { r: 0.78, h: 1.25, cols: 4, stone: `plaster${PINK_L}`, seg: 10 });
  b.quad(V(x1, 0.3, zf), V(x1, 0.3, -3), V(x1, top, -3), V(x1, top, zf), dk);
  b.quad(V(x0, 0.3, -3), V(x0, 0.3, zf), V(x0, top, zf), V(x0, top, -3), dk);
  b.quad(V(x1, 0.3, -3), V(x0, 0.3, -3), V(x0, top, -3), V(x1, top, -3), dk);
  b.quad(V(x0, top, zf), V(x1, top, zf), V(x1, top, -3), V(x0, top, -3), 'concrete#c89a84');
  // goods hung out at the shop mouths
  const silks = ['#c8246a', '#e88a12', '#14807a', '#e8c020', '#7a2a9a', '#d83a22'];
  for (let i = 0; i < 6; i++) if ((i + v) % 2 === 0) { const x = x0 + 0.7 + i * 1.25; b.quad(V(x, 1.2, zf + 0.32), V(x + 0.42, 1.2, zf + 0.34), V(x + 0.4, 3.1, zf + 0.3), V(x + 0.02, 3.1, zf + 0.3), `fabric${silks[(i + v * 2) % 6]}`, { double: true }); }
  if (v === 1) { person(b, { x: -2.6, z: zf + 0.55, ry: 0.5, outfit: 'kurta', top: '#f0e8da', bottom: '#f0e8da', head: 'turban', headColor: '#e83a6a', seed: 61 }); }
  if (v === 3) { person(b, { x: 2.3, y: 0.3, z: zf - 0.1, ry: -0.3, pose: 'ground', outfit: 'kurta', top: '#c8d0d8', bottom: '#e8e2d0', head: 'hair', seed: 62 }); }
}

// the Palace of Winds: a honeycomb of five storeys of little bay windows rising to a curved crown
function hawaMahal(b) {
  const wall = `plaster${PINK}`, pale = `plaster${PINK_L}`, dk = `plaster${PINK_D}`, white = `paint${CHUNA}`;
  b.box(-21, -1.5, -8, 21, 0.6, 1.2, 'stone#c49a86');
  const tiers = [[20, 0.6, 5.2], [20, 5.8, 5], [16.5, 10.8, 4.4], [12, 15.2, 4.2], [7.2, 19.4, 4]];
  tiers.forEach(([hw, y, h], t) => {
    b.box(-hw, y, -5 + t * 0.4, hw, y + h, -0.02, wall);
    const n = Math.floor((hw * 2) / 3.05), bw = (hw * 2) / n;
    for (let i = 0; i < n; i++) {
      const cx = -hw + (i + 0.5) * bw;
      if (t === 0) {
        archBay(b, { x0: cx - bw / 2, x1: cx + bw / 2, y0: y, y1: y + h, z: 0.05, type: 'cusped', w: bw * 0.62, sill: y + 0.4, apex: y + 3.6, depth: 0.5, wall, fill: i % 4 === 1 ? 'door#8a4a34' : 'lattice#b0705a', trim: white, trimW: 0.1, seg: 12 });
        continue;
      }
      // a three-sided bay projecting from the wall, each with its own canopy
      const out = 0.85, inner = bw * 0.27, edge = bw * 0.45;
      archBay(b, { x0: cx - inner, x1: cx + inner, y0: y + 0.35, y1: y + h - 0.7, z: out, type: 'cusped', w: inner * 1.55, sill: y + 1.0, apex: y + h - 1.25, depth: 0.1, wall: pale, fill: 'lattice#c58a72', trim: white, trimW: 0.05, seg: 10 });
      for (const s of [-1, 1]) {
        const a = V(cx + s * edge, y + 0.35, 0.02), c = V(cx + s * inner, y + 0.35, out), up = V(0, h - 1.05, 0);
        const q = s < 0 ? [a, c] : [c, a];
        b.quad(q[0], q[1], q[1].clone().add(up), q[0].clone().add(up), pale);
        const m = a.clone().lerp(c, 0.5), dir = c.clone().sub(a).multiplyScalar(s < 0 ? 0.27 : -0.27), nrm = V(s * 0.03, 0, 0.03);
        const wq = (k, yy) => m.clone().addScaledVector(dir, k).add(nrm).setY(yy);
        b.quad(wq(-1, y + 1.25), wq(1, y + 1.25), wq(1, y + h - 1.55), wq(-1, y + h - 1.55), 'lattice#c58a72');
      }
      // corbelled foot and the little curved roof
      for (const [k, yy] of [[0.55, 0.0], [0.8, 0.16]]) b.box(cx - edge * k, y + yy, 0, cx + edge * k, y + yy + 0.18, out * k, white, { bottom: true });
      const e = y + h - 0.7;
      b.quad(V(cx - edge - 0.14, e - 0.06, 0.04), V(cx - inner - 0.08, e - 0.12, out + 0.2), V(cx - inner - 0.08, e + 0.06, out), V(cx - edge, e + 0.1, 0.04), white, { double: true });
      b.quad(V(cx - inner - 0.08, e - 0.12, out + 0.2), V(cx + inner + 0.08, e - 0.12, out + 0.2), V(cx + inner + 0.08, e + 0.06, out), V(cx - inner - 0.08, e + 0.06, out), white, { double: true });
      b.quad(V(cx + inner + 0.08, e - 0.12, out + 0.2), V(cx + edge + 0.14, e - 0.06, 0.04), V(cx + edge, e + 0.1, 0.04), V(cx + inner + 0.08, e + 0.06, out), white, { double: true });
      turned(b, cx, e + 0.02, out * 0.45, [[edge * 0.86, 0], [edge * 0.66, 0.28], [edge * 0.34, 0.46], [0.02, 0.56]], pale, { seg: 8, sz: 0.66 });
      b.beam(V(cx, e + 0.5, out * 0.45), V(cx, e + 0.86, out * 0.45), 0.045, 'metal#d8b45a');
    }
    b.box(-hw - 0.15, y + h - 0.12, -0.1, hw + 0.15, y + h + 0.06, 0.35, white);
    for (const s of [-1, 1]) {
      turned(b, s * hw, y, 0.1, [[0.55, 0], [0.55, h]], pale, { seg: 8 });
      turned(b, s * hw, y + h, 0.1, [[0.75, 0], [0.62, 0.45], [0.3, 0.8], [0.02, 1.0]], pale, { seg: 10 });
      b.beam(V(s * hw, y + h + 0.95, 0.1), V(s * hw, y + h + 1.7, 0.1), 0.06, 'metal#d8b45a');
    }
  });
  // the fanned crown
  for (let i = -3; i <= 3; i++) {
    const x = i * 2.05, y = 23.4 + 1.9 * Math.cos((i / 3.6) * HALF_PI);
    archBay(b, { x0: x - 1.02, x1: x + 1.02, y0: 23.4, y1: y + 0.6, z: 0.1, type: 'cusped', w: 1.2, sill: 23.7, apex: y + 0.25, depth: 0.25, wall, fill: 'lattice#c58a72', trim: white, trimW: 0.06, seg: 10 });
    turned(b, x, y + 0.6, -0.1, [[0.82, 0], [0.62, 0.42], [0.3, 0.72], [0.02, 0.9]], pale, { seg: 10 });
    b.beam(V(x, y + 1.45, -0.1), V(x, y + 2.3, -0.1), 0.05, 'metal#d8b45a');
  }
}

// the water palace: one storey of arcades and four corner kiosks riding on Man Sagar
function jalMahal(b) {
  const S = 'stone#dca27a', S2 = 'stone#c4845c', white = 'paint#f0e2cc';
  b.box(-31, -6, -20, 31, 3.4, 20, S2);
  for (let k = 0; k < 4; k++) {
    const [len, dist] = k % 2 ? [40, 31] : [62, 20];
    b.at(0, 0, 0, k * HALF_PI, () => {
      const n = Math.round(len / 3.6);
      for (let i = 0; i < n; i++) {
        const x = -len / 2 + (i * len) / n, w = len / n;
        archBay(b, { x0: x, x1: x + w, y0: -0.2, y1: 3.4, z: dist + 0.05, type: 'pointed', w: w * 0.6, sill: 0.1, apex: 2.7, depth: 0.5, wall: S2, fill: 'stone#5a3424', trim: white, trimW: 0.07, seg: 8 });
        archBay(b, { x0: x, x1: x + w, y0: 3.4, y1: 9, z: dist + 0.05, type: 'cusped', w: w * 0.6, sill: 4.0, apex: 7.9, depth: 0.45, wall: S, fill: i % 3 === 1 ? 'lattice#c89060' : 'window', trim: white, trimW: 0.11, seg: 12 });
      }
      b.box(-len / 2 - 0.4, 3.25, dist - 0.3, len / 2 + 0.4, 3.55, dist + 0.6, white);
      b.box(-len / 2 - 0.5, 8.9, dist - 0.4, len / 2 + 0.5, 9.2, dist + 0.8, white);
      parapet(b, -len / 2, len / 2, 9.2, dist, { mat: S, trim: white, h: 1.2, step: 1.1 });
    });
  }
  b.quad(V(-31, 9.1, 20), V(31, 9.1, 20), V(31, 9.1, -20), V(-31, 9.1, -20), 'stone#b98a6a');
  for (const [x, z] of [[-29, 18], [29, 18], [-29, -18], [29, -18]]) {
    turned(b, x, -5, z, [[3.9, 0], [3.7, 18]], S, { seg: 8 });
    turned(b, x, 12.6, z, [[4.3, 0], [4.3, 0.6], [3.6, 0.7]], white, { seg: 8 });
    chhatri(b, x, 13.2, z, { r: 3.1, h: 3.4, stone: S, domeMat: 'stone#e0ac84', seg: 14 });
  }
  b.box(-9, 9.1, -7, 9, 13.2, 7, S);
  for (let i = -2; i <= 2; i++) archBay(b, { x0: i * 3.4 - 1.7, x1: i * 3.4 + 1.7, y0: 9.2, y1: 13.2, z: 7.05, type: 'cusped', w: 2.2, sill: 9.5, apex: 12.3, depth: 0.4, wall: S, fill: 'lattice#c89060', trim: white, trimW: 0.09 });
  for (const s of [-1, 1]) chhatri(b, s * 6.6, 13.2, 0, { r: 2.1, h: 2.2, stone: S, seg: 12 });
  grid(b, 12, 4, (i, j) => V(-6 + i, 13.3 + 2.6 * Math.sin((j / 4) * HALF_PI) * (1 - Math.abs(i / 6 - 1) * 0.3), lerp(3.6, 0, j / 4)), 'stone#e0ac84');
  grid(b, 12, 4, (i, j) => V(6 - i, 13.3 + 2.6 * Math.sin((j / 4) * HALF_PI) * (1 - Math.abs(i / 6 - 1) * 0.3), lerp(-3.6, 0, j / 4)), 'stone#e0ac84');
  // the roof garden
  const r = rng(77);
  for (const x of [-21, -15, 15, 21]) for (const z of [-11, 0, 11]) { b.cyl(x, 9.1, z, 0.14, 0.1, 1.5, 'bark#6a5236'); tuftCloud(b, r, V(x, 11.4, z), 1.7, 1.3, 1.7, 60, 0.6, ['leaf#4f7a2e', 'leaf#66903a', 'leaf#3c6428']); }
}

// ramparts, bastions and palaces stepping up the hill
function amberFort(b) {
  const S = 'stone#dcb684', S2 = 'stone#c89a68', white = 'paint#eedfc0', D = 'stone#6a4428';
  const block = (x0, x1, y0, h, z, floors, deep = 10) => {
    b.box(x0, y0 - 6, z - deep, x1, y0 + h, z - 0.3, S);
    const n = Math.max(2, Math.round((x1 - x0) / 3.4)), bw = (x1 - x0) / n, fh = h / floors;
    for (let f = 0; f < floors; f++) for (let i = 0; i < n; i++) {
      archBay(b, { x0: x0 + i * bw, x1: x0 + (i + 1) * bw, y0: y0 + f * fh, y1: y0 + (f + 1) * fh, z, type: f === floors - 1 ? 'cusped' : 'pointed', w: bw * 0.46, sill: y0 + f * fh + fh * 0.25, apex: y0 + f * fh + fh * 0.76, depth: 0.3, wall: S, fill: D, trim: white, trimW: 0.09, seg: 8 });
      if (f === 0 && floors > 1) continue;
    }
    b.box(x0 - 0.3, y0 + h - 0.2, z - deep - 0.2, x1 + 0.3, y0 + h + 0.15, z + 0.4, white);
    parapet(b, x0, x1, y0 + h + 0.15, z + 0.1, { mat: S2, trim: white, h: 1.3, step: 1.5 });
  };
  const bastion = (x, y0, h, z, rad, cap = true) => {
    turned(b, x, y0 - 8, z, [[rad * 1.12, 0], [rad, h + 8]], S2, { seg: 12 });
    turned(b, x, y0 + h - 0.2, z, [[rad * 1.12, 0], [rad * 1.12, 0.6], [rad * 0.95, 0.7]], white, { seg: 12 });
    if (cap) chhatri(b, x, y0 + h + 0.5, z, { r: rad * 0.72, h: rad * 0.75, stone: S, domeMat: 'stone#e8c494', seg: 12 });
  };
  // the long lower wall, then the palace courts stepping back and up
  block(-62, -30, 0, 9, 4, 2); block(-30, 6, 0, 12, 0, 3); block(6, 44, 0, 8, 6, 2);
  block(-46, -12, 9, 10, -9, 2); block(-12, 26, 12, 12, -12, 3); block(28, 52, 8, 9, -8, 2);
  block(-22, 12, 24, 9, -24, 2); block(20, 34, 20, 13, -22, 3, 8);
  for (const [x, y0, h, z, rad] of [[-62, 0, 11, 4, 4], [-30, 0, 14, 1, 3.4], [6, 0, 14, 4, 3.4], [44, 0, 10, 6, 4.2], [-46, 9, 12, -9, 3], [-12, 12, 15, -12, 2.8], [26, 12, 15, -12, 2.8], [-22, 24, 11, -24, 2.6], [12, 24, 11, -24, 2.6], [52, 8, 11, -8, 2.8]]) bastion(x, y0, h, z, rad);
  // the great gate pavilion
  b.box(-8, 12, -8, 2, 24, -5, S);
  archBay(b, { x0: -8, x1: 2, y0: 12, y1: 24, z: -4.95, type: 'cusped', w: 6, sill: 12.2, apex: 21, depth: 1.6, wall: S, fill: D, trim: white, trimW: 0.3, seg: 16 });
  for (const x of [-7.4, 1.4]) chhatri(b, x, 24.2, -6.5, { r: 1.6, h: 1.8, stone: S, seg: 10 });
}
function rampart(b) {
  b.box(-10, -7, -1.1, 10, 4.2, 1.1, 'stone#cfa878');
  for (let i = 0; i < 12; i++) { const x = -9.2 + i * 1.66; b.box(x - 0.5, 4.2, 0.7, x + 0.5, 5.1, 1.1, 'stone#dcb684'); b.dome(x, 5.1, 0.9, 0.5, 'stone#dcb684', { h: 0.32, seg: 8, steps: 2 }); }
  turned(b, -10, -8, 0, [[2.4, 0], [2.1, 14.4]], 'stone#c89a68', { seg: 10 });
  turned(b, -10, 6.4, 0, [[2.35, 0], [2.35, 0.4], [1.9, 0.5]], 'paint#e8d8b8', { seg: 10 });
}
function tripoliaGate(b, sign, half) {
  const wall = `plaster${PINK}`, white = `paint${CHUNA}`, w = half + 0.7;
  for (const s of [-1, 1]) {
    b.box(s * w, -1, -2.2, s * (w + 5.2), 9, 2.2, wall);
    for (const [ry, z] of [[0, 2.22], [Math.PI, 2.22]]) b.at(s * (w + 2.6), 0, 0, ry, () => {
      archBay(b, { x0: -2.6, x1: 2.6, y0: 0, y1: 5.4, z, type: 'cusped', w: 3, sill: 0.05, apex: 4.4, depth: 0.4, wall, fill: 'door#7a3a2a', trim: white, trimW: 0.14 });
      archBay(b, { x0: -2.6, x1: 2.6, y0: 5.4, y1: 9, z, type: 'cusped', w: 1.5, sill: 6, apex: 8.2, depth: 0.25, wall, fill: 'lattice#b97a62', trim: white, trimW: 0.09 });
    });
    chhatri(b, s * (w + 2.6), 9.9, 0, { r: 1.9, h: 2.1, stone: `plaster${PINK_L}`, seg: 12 });
  }
  const pts = archPts(0, 0, w * 2, 4.4, 8.3, 'cusped', 32);
  for (let i = 1; i < pts.length - 2; i++) {
    const [ax, ay] = pts[i], [bx, by] = pts[i + 1];
    if (bx - ax > 0.003) {
      b.quad(V(ax, ay, 2.2), V(bx, by, 2.2), V(bx, 10, 2.2), V(ax, 10, 2.2), wall);
      b.quad(V(bx, by, -2.2), V(ax, ay, -2.2), V(ax, 10, -2.2), V(bx, 10, -2.2), wall);
      b.quad(V(ax, ay, -2.2), V(bx, by, -2.2), V(bx, by, 2.2), V(ax, ay, 2.2), `plaster${PINK_D}`, { double: true });
      for (const z of [-2.23, 2.23]) b.quad(V(ax, ay, z), V(bx, by, z), V(bx, by + 0.22, z), V(ax, ay + 0.22, z), white, { double: true });
    }
  }
  b.box(-w - 5.4, 9, -2.5, w + 5.4, 9.3, 2.5, white).box(-w - 1, 9.3, -2.2, w + 1, 10, 2.2, wall);
  parapet(b, -w - 1, w + 1, 10, 2.2, { mat: wall, trim: white, h: 1.1, step: 0.8 });
  b.sign(sign, 0, 9.1, 2.56, { width: 4, back: false });
  b.at(0, 0, 0, Math.PI, () => b.sign(sign, 0, 9.1, 2.56, { width: 4, back: false }));
  for (const x of [-3, 0, 3]) chhatri(b, x, 10.8, 0, { r: x ? 0.9 : 1.25, h: x ? 1.2 : 1.7, stone: `plaster${PINK_L}`, seg: 10 });
}
// the seven-storey Isarlat (Swargasuli) minaret
function isarlat(b) {
  const wall = `plaster${PINK}`, pale = `plaster${PINK_L}`, white = `paint${CHUNA}`;
  b.box(-6, -1, -6, 6, 1.6, 6, 'stone#c49a86');
  let y = 1.6;
  for (let t = 0; t < 7; t++) {
    const rad = 4.4 - t * 0.33, h = 5.4 - t * 0.2;
    turned(b, 0, y, 0, [[rad, 0], [rad * 0.96, h]], wall, { seg: 8 });
    for (let k = 0; k < 8; k++) b.at(0, y, 0, (k * TAU) / 8 + Math.PI / 8, () => {
      const d = rad * 0.93, hw = rad * 0.34;
      archBay(b, { x0: -hw, x1: hw, y0: 0.3, y1: h - 0.5, z: d + 0.06, type: 'cusped', w: hw * 1.1, sill: 1.1, apex: h - 1.3, depth: 0.12, wall: pale, fill: k % 2 ? 'lattice#b97a62' : 'window', trim: white, trimW: 0.07, seg: 8 });
    });
    y += h;
    turned(b, 0, y - 0.45, 0, [[rad * 0.96, 0], [rad + 0.55, 0.35], [rad + 0.55, 0.55], [rad * 0.9, 0.6]], white, { seg: 8 });
    for (let k = 0; k < 8; k++) { const a = (k * TAU) / 8; turned(b, Math.sin(a) * rad, y - 2, Math.cos(a) * rad, [[0.16, 0], [0.16, 2.4], [0.3, 2.7], [0.02, 3.05]], pale, { seg: 6 }); }
  }
  chhatri(b, 0, y, 0, { r: 2.2, h: 2.8, stone: pale, domeMat: 'paint#f0e0cc', seg: 16 });
}
// Albert Hall: the Indo-Saracenic museum in cream sandstone, arcades under domed kiosks
function albertHall(b) {
  const S = 'stone#e8ce9e', S2 = 'stone#d2ae7c', white = 'paint#f6ead2';
  b.box(-36, -1, -14, 36, 1.8, 3, S2);
  for (let i = -8; i <= 8; i++) {
    const x = i * 4;
    if (Math.abs(i) <= 1) continue;
    archBay(b, { x0: x - 2, x1: x + 2, y0: 1.8, y1: 8, z: 1.6, type: 'pointed', w: 2.9, sill: 1.82, apex: 7, depth: 2.2, wall: S, fill: 'lattice#d8b890', trim: white, trimW: 0.16, seg: 12 });
    archBay(b, { x0: x - 2, x1: x + 2, y0: 8.4, y1: 13, z: -0.4, type: 'cusped', w: 2, sill: 9.1, apex: 12, depth: 0.45, wall: S, fill: 'window', trim: white, trimW: 0.12 });
    b.box(x - 2.2, 1.8, 1.6, x - 1.8, 8, 2.1, S2);
  }
  b.box(-34, 1.8, -12, 34, 13, -0.6, S);
  b.box(-34.4, 8, -0.8, 34.4, 8.4, 2.3, white).box(-34.4, 13, -12.4, 34.4, 13.4, 0.4, white);
  parapet(b, -34, -7, 8.4, 2.2, { mat: S, trim: white, h: 0.9, step: 0.9 });
  parapet(b, 7, 34, 8.4, 2.2, { mat: S, trim: white, h: 0.9, step: 0.9 });
  parapet(b, -34, 34, 13.4, 0, { mat: S, trim: white, h: 1.1, step: 1.1 });
  // central tower
  b.box(-7, 1.8, -10, 7, 20, 2.4, S);
  archBay(b, { x0: -7, x1: 7, y0: 1.8, y1: 13.4, z: 2.8, type: 'cusped', w: 8, sill: 1.82, apex: 11.6, depth: 2.6, wall: S, fill: 'door#6a3a22', trim: white, trimW: 0.35, seg: 18 });
  for (let i = -1; i <= 1; i++) archBay(b, { x0: i * 4.4 - 2.2, x1: i * 4.4 + 2.2, y0: 13.8, y1: 19.6, z: 2.5, type: 'cusped', w: 2.6, sill: 14.6, apex: 18.4, depth: 0.5, wall: S, fill: 'lattice#d8b890', trim: white, trimW: 0.14 });
  b.box(-7.6, 20, -10.6, 7.6, 20.5, 3.2, white);
  parapet(b, -7.4, 7.4, 20.5, 3, { mat: S, trim: white, h: 1.1, step: 0.9 });
  chhatri(b, 0, 21.4, -3.4, { r: 4.4, h: 4.2, stone: S, domeMat: 'stone#d9c4a0', seg: 18 });
  for (const x of [-6.4, 6.4]) for (const z of [-8.6, 1.4]) chhatri(b, x, 20.4, z, { r: 1.5, h: 2.1, stone: S, seg: 10 });
  for (const x of [-32, -22, -12, 12, 22, 32]) chhatri(b, x, 13.4, -2.4, { r: x === -32 || x === 32 ? 2.6 : 1.7, h: x === -32 || x === 32 ? 2.8 : 1.9, stone: S, seg: 12 });
  for (let i = 0; i < 6; i++) b.box(-9 + i * 0.3, -1 + i * 0.4, 3 - i * 0.02, 9 - i * 0.3, -0.6 + i * 0.4, 8 - i * 0.82, 'stone#d8bc8c');
}

function jaipurSigns(kit) {
  // the old city paints its shop boards in one style: white with black Devanagari lettering
  const s = (hi, en) => kit.sign({ w: 4.4, h: 0.74, lines: [{ t: hi, size: 0.3 }, { t: en, size: 0.17, weight: 600 }], bg: '#f4ede0', fg: '#22160e', border: '#b9604a', lit: 0.18, wear: 0.8 });
  return {
    shops: [s('जयपुर बंधेज साड़ी', 'BANDHEJ & LEHERIYA'), s('राजस्थान जूती घर', 'JUTTI · MOJARI'), s('लाख की चूड़ियाँ', 'LAC BANGLES'), s('ब्लू पॉटरी', 'BLUE POTTERY')],
    gate: kit.sign({ w: 4, h: 0.55, lines: [{ t: 'त्रिपोलिया बाज़ार · TRIPOLIA BAZAR', size: 0.24 }], bg: '#f4ede0', fg: '#22160e', border: '#b9604a', lit: 0.3 }),
    kachori: s('प्याज़ कचौरी', 'MIRCHI BADA · LASSI'),
    puppet: s('कठपुतली', 'RAJASTHANI PUPPETS'),
    chai: s('चाय की थड़ी', 'MASALA CHAI'),
  };
}

async function jaipurInit(assets, kit) {
  const { parts, make, small, lod } = partsFor(kit, 'jp');
  const sg = jaipurSigns(kit);
  const flip = (fn) => (b) => b.at(0, 0, 0, Math.PI, () => fn(b));
  for (let v = 0; v < 4; v++) { make(`shop${v}`, (b) => pinkShop(b, v, sg.shops[v], rng(70 + v))); await kit.breathe(); }
  lod('khejri', (b) => ghaf(b, rng(5)), (b) => ghaf(b, rng(5), 1));
  make('scrub', (b) => shrub(b, rng(6), ['leaf#7a7a42', 'leaf#8a8448', 'leaf#66703a'], 1.2, 70));
  make('dry', (b) => drybush(b, rng(7), 0.9, '#9a8660'));
  make('rampart', rampart);
  make('amber', amberFort);
  await kit.breathe();
  make('jalmahal', jalMahal);
  make('hawa', hawaMahal);
  await kit.breathe();
  make('tripolia', (b) => tripoliaGate(b, sg.gate, 4.6));
  make('isarlat', isarlat);
  make('albert', albertHall);
  await kit.breathe();
  make('autoT', flip((b) => autoRickshaw(b, { body: '#1f7a3a', hood: '#f2c21a' })));
  make('rickT', flip((b) => cycleRickshaw(b, { passenger: true, frame: '#8a2a2a', hood: '#1f6a8a' })));
  make('camelT', flip((b) => camelCart(b, { seed: 3 })));
  make('boat', (b) => countryBoat(b, { riders: 2 }));

  make('camels', (b) => {
    b.at(-2.6, 0, 0, Math.PI / 2, () => camelCart(b, { seed: 11 }));
    beast(b, 'camel', { x: 3.6, z: -0.6, ry: -0.9, pose: 'lie', seed: 12, cloth: '#c22a5a', cloth2: '#e8a81a' });
    person(b, { x: 2.6, z: 1.1, ry: -0.2, outfit: 'dhoti', top: '#f0ead8', bottom: '#f0ead8', head: 'turban', headColor: '#e8461e', beard: '#c8c4bc', seed: 13 });
  });
  make('turbans', (b) => {
    const tones = ['#e8461e', '#f0c020', '#d82a6a', '#1f8a6a'];
    b.box(-2.4, -0.3, -0.5, 2.4, 0.45, 0.5, 'stone#d8b898');
    for (let i = 0; i < 4; i++) person(b, { x: -1.7 + i * 1.15, y: -0.05, z: 0.1, ry: (i - 1.5) * -0.18, pose: 'sit', outfit: 'kurta', top: i % 2 ? '#f2ece0' : '#e8e0cc', bottom: '#eee8da', head: 'turban', headColor: tones[i], beard: i % 2 ? '#d0ccc4' : '#2a2018', seed: 70 + i });
  });
  make('women', (b) => {
    const looks = [['#d8246a', '#c2163a', '#e8c040'], ['#e88a12', '#e8461e', '#f0d060'], ['#14807a', '#1f5aa8', '#e8c040']];
    looks.forEach(([top, skirt, edge], i) => person(b, { x: -1.3 + i * 1.3, z: (i % 2) * 0.3, ry: (i - 1) * -0.25, pose: i === 1 ? 'walk' : 'stand', outfit: 'lehenga', top, bottom: skirt, head: 'odhni', headColor: top, border: edge, load: i === 2 ? 'pot' : undefined, pot: '#c8a050', seed: 80 + i }));
  });
  make('peacocks', (b) => {
    peacock(b, { x: 0, ry: 0.2, fan: true, seed: 8 }); peacock(b, { x: 2.3, z: 0.7, ry: -1.9, seed: 9 }); peacock(b, { x: -2, z: -0.4, ry: 2, seed: 10 });
    const r = rng(9); for (let i = 0; i < 9; i++) b.at((r() - 0.5) * 7, 0, (r() - 0.5) * 3 - 1.2, 0, () => drybush(b, r, 0.5, '#9a8a60'));
  });
  make('monkeys', (b) => {
    b.box(-5, -1.5, -0.35, 5, 1.1, 0.35, 'stone#cfa878').box(-5.1, 1.1, -0.42, 5.1, 1.26, 0.42, 'stone#e0c090');
    for (const [x, ry, s] of [[-3.4, 0.5, 1.1], [-2.6, -0.4, 0.6], [0.2, 0, 1.2], [1.2, 2.8, 0.9], [3.8, -0.9, 1]]) monkey(b, { x, y: 1.26, ry, s: s * 1.15 });
  });
  make('kachori', (b) => {
    const r = rng(14);
    stall(b, r, { w: 2.8, goods: 'fruit', colors: ['#c8821e', '#d89a2a', '#b8701a'], cloth: '#1f6a5a', vendor: { outfit: 'shirt', top: '#e8e4da', bottom: '#4a443a', head: 'cap', headColor: '#e8e4da' } });
    turned(b, -1.0, 0.88, -0.1, [[0.2, 0], [0.42, 0.14], [0.45, 0.17], [0.4, 0.17], [0.02, 0.04]], 'metal#2a2a2c', { seg: 14 });
    b.sign(sg.kachori, 0, 2.95, 0.82, { width: 3 });
    person(b, { x: -0.6, z: 1.25, ry: Math.PI + 0.2, outfit: 'shirt', top: '#3a5a8a', bottom: '#2a2a30', head: 'hair', seed: 15 });
    person(b, { x: 0.5, z: 1.35, ry: Math.PI - 0.2, outfit: 'sari', top: '#c22a5a', bottom: '#c22a5a', head: 'odhni', headColor: '#c22a5a', border: '#e8c040', seed: 16 });
  });
  make('puppets', (b) => {
    // kathputli: wooden-headed string puppets in bright skirts, hung in rows
    const r = rng(17), tones = ['#d8246a', '#e8821a', '#c2242a', '#1f8a6a', '#2a4aa0', '#8a2a8a', '#e8c020'];
    for (const x of [-2, 2]) b.beam(V(x, 0, 0), V(x, 2.6, 0), 0.08, 'wood#6a4428');
    for (const y of [2.55, 1.45]) b.beam(V(-2.1, y, 0), V(2.1, y, 0), 0.06, 'wood#6a4428');
    for (let row = 0; row < 2; row++) for (let i = 0; i < 9; i++) {
      const x = -1.68 + i * 0.42, y = 2.45 - row * 1.1, c = tones[(i + row * 3) % 7];
      b.beam(V(x, y + 0.1, 0.02), V(x, y - 0.05, 0.04), 0.008, 'fabric#222222');
      ball(b, x, y - 0.12, 0.05, 0.055, 0.07, 0.05, 'paint#c89a72', { seg: 7, rings: 5 });
      ball(b, x, y - 0.05, 0.045, 0.065, 0.045, 0.055, `fabric${tones[(i + 2) % 7]}`, { seg: 7, rings: 4 });
      for (const s of [-1, 1]) { ball(b, x + s * 0.018, y - 0.11, 0.098, 0.009, 0.007, 0.005, 'paint#141010', { seg: 4, rings: 2 }); limb(b, [V(x + s * 0.07, y - 0.24, 0.05), V(x + s * 0.17, y - 0.4, 0.09)], [0.02, 0.012], `fabric${c}`); }
      turned(b, x, y - 0.78, 0.05, [[0.16 + r() * 0.02, 0], [0.09, 0.3], [0.05, 0.56]], `fabric${c}`, { seg: 10, sz: 0.55, color: (u, j) => col(j === 0 ? '#e8c040' : c) });
    }
    b.sign(sg.puppet, 0, 2.98, 0.06, { width: 3.4 });
    person(b, { x: 2.8, z: 0.5, ry: -0.6, outfit: 'kurta', top: '#f2ead8', bottom: '#f2ead8', head: 'turban', headColor: '#d8246a', hold: true, seed: 18 });
    person(b, { x: -2.9, y: 0, z: 0.7, ry: 0.6, pose: 'ground', outfit: 'kurta', top: '#d0a85a', bottom: '#e8e0d0', head: 'turban', headColor: '#c2242a', beard: '#1a1410', seed: 19 });
  });
  make('bangles', (b) => {
    const r = rng(20);
    stall(b, r, { w: 2.6, goods: 'bangles', colors: ['#c22a3a', '#e8a81a', '#1f8a5a', '#2a5ab0', '#a82a8a'], cloth: '#8a2a5a', vendor: { outfit: 'kurta', top: '#d8d0c0', bottom: '#d8d0c0', head: 'hair', beard: '#1a1410' } });
    person(b, { x: -0.55, z: 1.25, ry: Math.PI + 0.25, outfit: 'lehenga', top: '#e88a12', bottom: '#1f5aa8', head: 'odhni', headColor: '#e88a12', border: '#e8c040', seed: 21 });
    person(b, { x: 0.45, z: 1.3, ry: Math.PI - 0.25, outfit: 'sari', top: '#14807a', bottom: '#14807a', head: 'hair', seed: 22 });
  });
  make('bluepottery', (b) => {
    const r = rng(23);
    b.box(-2.2, -0.3, -1, 2.2, 0.1, 0.9, 'stone#c8ac94');
    for (let k = 0; k < 3; k++) {
      b.box(-2.0, 0.55 + k * 0.6, -0.8, 2.0, 0.6 + k * 0.6, -0.25 + (2 - k) * 0.1, 'wood#6a4428');
      for (let i = 0; i < 9; i++) {
        const x = -1.76 + i * 0.44, y = 0.6 + k * 0.6, c = (i + k) % 3 ? '#1f4aa8' : '#1f8a9a', sc = 0.7 + r() * 0.4;
        if ((i + k * 2) % 4 === 0) turned(b, x, y, -0.5, [[0.08, 0], [0.19 * sc, 0.03], [0.21 * sc, 0.06]], `paint${c}`, { seg: 12, color: (u, j) => col(j === 1 && u % 2 ? '#eef2f4' : c) });
        else turned(b, x, y, -0.5, [[0.07 * sc, 0], [0.16 * sc, 0.12 * sc], [0.15 * sc, 0.24 * sc], [0.06 * sc, 0.34 * sc], [0.09 * sc, 0.42 * sc]], `paint${c}`, { seg: 12, color: (u, j) => col(j === 2 && u % 2 === 0 ? '#eef2f4' : c) });
      }
    }
    for (let i = 0; i < 6; i++) pot(b, -1.8 + i * 0.7, 0.1, 0.5, 0.8 + r() * 0.3, i % 2 ? '#1f4aa8' : '#2a9aa8');
    person(b, { x: 2.5, z: 0.3, ry: -0.8, pose: 'ground', outfit: 'kurta', top: '#f0ead8', bottom: '#d8d0c0', head: 'topi', headColor: '#ddd', hold: true, seed: 24 });
    awning(b, -2.3, 2.3, 2.75, -0.85, 1.7, 'fabric#2a5a9a', { drop: 0.35 });
  });
  make('bandhani', (b) => {
    // long lengths of tie-dyed cloth drying on a bamboo frame
    const r = rng(25), tones = ['#d8246a', '#e8821a', '#c2242a', '#1f8a6a', '#e8c020', '#7a2aa0'];
    for (const x of [-6, -2, 2, 6]) b.beam(V(x, 0, -0.6), V(x, 4.4, -0.6), 0.11, 'wood#a98a52');
    b.beam(V(-6.2, 4.35, -0.6), V(6.2, 4.35, -0.6), 0.09, 'wood#a98a52');
    for (let i = 0; i < 9; i++) {
      const x = -5.6 + i * 1.28, c = tones[i % 6], wave = r() * 6;
      grid(b, 3, 12, (u, v) => V(x + u * 0.36, 4.35 - (1 - v / 12) * 3.9, -0.6 + 0.14 * Math.sin(v / 12 * 7 + wave) * (1 - v / 12)), 'fabric', { color: (u, v) => col((u + v * 2) % 5 === 0 ? '#f8eede' : c) });
      grid(b, 3, 12, (u, v) => V(x + (3 - u) * 0.36, 4.35 - (1 - v / 12) * 3.9, -0.62 + 0.14 * Math.sin(v / 12 * 7 + wave) * (1 - v / 12)), 'fabric', { color: (u, v) => col((u + v * 2) % 5 === 0 ? '#f8eede' : c) });
    }
    person(b, { x: -3, z: 0.8, ry: 2.8, outfit: 'lehenga', top: '#e8821a', bottom: '#c2242a', head: 'odhni', headColor: '#e8821a', border: '#f0d060', seed: 26 });
    person(b, { x: 2.4, z: 0.7, ry: 3.4, pose: 'bend', outfit: 'dhoti', top: '#d8d0c0', bottom: '#e8e0d0', head: 'turban', headColor: '#1f8a6a', tail: false, seed: 27 });
  });
  make('chai', (b) => {
    const r = rng(28);
    stall(b, r, { w: 2.2, goods: 'pots', colors: ['#b8623a'], cloth: '#7a3a12', vendor: { outfit: 'kurta', top: '#c8c0ac', bottom: '#c8c0ac', head: 'turban', headColor: '#f0c020', beard: '#2a2018' } });
    b.sign(sg.chai, 0, 2.9, 0.82, { width: 2.6 });
    for (let i = 0; i < 2; i++) person(b, { x: -0.6 + i * 1.2, z: 1.3, ry: Math.PI + (i - 0.5) * 0.6, outfit: 'shirt', top: i ? '#8a3a2a' : '#c8c8c0', bottom: '#2a3040', head: 'hair', hold: true, seed: 29 + i });
  });
  make('cows', (b) => { beast(b, 'cow', { x: 0, ry: 1.4, pose: 'lie', coat: '#e8e2d6', seed: 30 }); beast(b, 'cow', { x: 2.6, z: -0.3, ry: -0.5, coat: '#b8a890', seed: 31 }); heap(b, rng(2), 1.4, 0, 0.8, '#8a9a34', 0.4, 36, 0.05); });
  make('pigeonsgrain', (b) => {
    const r = rng(32);
    for (let i = 0; i < 46; i++) {
      const x = (r() - 0.5) * 7, z = (r() - 0.5) * 3.4, a = r() * TAU, tone = r() < 0.7 ? '#7a828c' : '#b8b8b4';
      ball(b, x, 0.11, z, 0.07, 0.065, 0.13, `paint${tone}`, { rot: [0.15, a, 0], seg: 7, rings: 4 });
      ball(b, x + Math.sin(a) * 0.11, 0.18, z + Math.cos(a) * 0.11, 0.038, 0.04, 0.042, 'paint#4a5a70', { seg: 6, rings: 3 });
      b.blade(V(x - Math.sin(a) * 0.1, 0.12, z - Math.cos(a) * 0.1), V(x - Math.sin(a) * 0.24 + 0.03, 0.09, z - Math.cos(a) * 0.24), V(x - Math.sin(a) * 0.24 - 0.03, 0.09, z - Math.cos(a) * 0.24), 'paint#5a626c');
    }
    person(b, { x: -3.4, z: 1.0, ry: 1.2, outfit: 'kurta', top: '#e8e0d0', bottom: '#e8e0d0', head: 'turban', headColor: '#d82a6a', hold: true, seed: 33 });
    person(b, { x: 3.6, z: 0.4, ry: -1.4, outfit: 'shirt', top: '#4a6a8a', bottom: '#2a2a34', head: 'hair', seed: 34, s: 0.72 });
  });
  make('fountain', (b) => {
    turned(b, 0, -0.3, 0, [[4.6, 0], [4.6, 0.8], [4.2, 0.85], [4.2, 0.55], [0.3, 0.5]], 'stone#d8ac94', { seg: 20 });
    turned(b, 0, 0.3, 0, [[0.5, 0], [0.32, 1.1], [1.6, 1.4], [1.5, 1.55], [0.2, 1.5], [0.16, 2.6], [0.75, 2.8], [0.7, 2.92], [0.08, 2.9], [0.05, 3.5]], 'stone#e8c4ac', { seg: 16 });
    turned(b, 0, 0.5, 0, [[4.15, 0], [0.01, 0.01]], 'glass#6a9ab8', { seg: 20 });
  });

  const kites = (f, count, spread) => {
    const tones = ['#e8244a', '#f0c020', '#1f8ae8', '#28b06a', '#f07a18', '#8a3ad8', '#f0f0f0'];
    const list = Array.from({ length: count }, (_, i) => ({ s: f.at - spread / 2 + f.rnd() * spread, d: (f.rnd() < 0.5 ? -1 : 1) * (8 + f.rnd() * 36), h: 18 + f.rnd() * 34, ph: f.rnd() * 6, c: tones[i % 7] }));
    const geo = f.own(new THREE.BufferGeometry());
    geo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0.55, 0, -0.45, 0, 0, 0, -0.55, 0, 0, 0.55, 0, 0, -0.55, 0, 0.45, 0, 0], 3));
    geo.computeVertexNormals();
    const mat = f.own(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.7, emissive: '#000000' }));
    const mesh = f.own(new THREE.InstancedMesh(geo, mat, count));
    const c = new THREE.Color();
    list.forEach((k, i) => mesh.setColorAt(i, c.set(k.c)));
    const lines = new Float32Array(count * 6), lineGeo = f.own(new THREE.BufferGeometry());
    lineGeo.setAttribute('position', new THREE.BufferAttribute(lines, 3));
    const line = new THREE.LineSegments(lineGeo, f.own(new THREE.LineBasicMaterial({ color: '#d8d4cc', transparent: true, opacity: 0.45 })));
    mesh.frustumCulled = line.frustumCulled = false;
    f.group.add(mesh, line);
    const o = new THREE.Object3D();
    const update = ({ t } = { t: 0 }) => {
      list.forEach((k, i) => {
        const p = f.pos(k.s, k.d, f.roadY(k.s) + k.h + Math.sin(t * 0.9 + k.ph) * 1.6);
        p.x += Math.sin(t * 0.55 + k.ph) * 2.6; p.z += Math.cos(t * 0.4 + k.ph) * 1.4;
        o.position.copy(p); o.rotation.set(-0.3, Math.sin(t * 0.3 + k.ph) * 0.4, Math.sin(t * 1.7 + k.ph) * 0.3); o.scale.setScalar(1.25); o.updateMatrix();
        mesh.setMatrixAt(i, o.matrix);
        const q = f.pos(k.s + 6, Math.sign(k.d) * (f.half + 8), f.roadY(k.s) + 11);
        lines.set([p.x, p.y - 0.6, p.z, q.x, q.y, q.z], i * 6);
      });
      mesh.instanceMatrix.needsUpdate = true; lineGeo.attributes.position.needsUpdate = true;
    };
    update();
    return { update };
  };
  const place = (name, dist, side, { dz = 0, face = 'road', y = 0, rot = 0 } = {}) => (f) => {
    const s = f.at + dz; f.put(`jp_${name}`, s, side * (f.half + dist), { face, rot, y: f.roadY(s) - 0.06 + y });
  };

  const populate = (f) => {
    for (let s = f.s0; s < f.s0 + f.length; s += 1) {
      const seg = f.segmentAt(s), id = seg.id, pave = f.half + seg.pavement;
      if (id === 'bazaar' && s % 8 === 4) {
        for (const side of [-1, 1]) {
          const d = side * (pave + 3.4), v = [0, 1, 2, 3, 1, 0][((s / 8) | 0) % 6] ?? 0;
          if (!f.free(s, d, 3.4)) continue;
          f.put(`jp_shop${(v + (side > 0 ? 2 : 0)) % 4}`, s, d, { face: 'road', y: f.roadY(s) - 0.05, scale: [1.015, 1, 1] });
          f.reserve(s - 4, s + 4, d - 3.6, d + 3.6);
          if (f.rnd() < 0.28) f.put(`jp_shop${(v + 1) % 4}`, s + 2, side * (pave + 14), { face: 'road', y: f.roadY(s) - 0.4, scale: [1.1, 1.2, 1] });
        }
      }
      if (id === 'amber' && s % 20 === 10) {
        for (const side of [-1, 1]) {
          const d = side * (side > 0 ? 150 : 118);
          if (f.free(s, d, 14)) f.put('jp_rampart', s, d, { face: 'road', y: f.groundY(s, d) - 0.5, scale: [1.06, 1, 1] });
        }
      }
    }
  };

  const events = {
    amber(f) { f.put('jp_amber', f.at, f.half + 112, { face: 'road', y: f.groundY(f.at, f.half + 100) - 4, scale: 1.15 }); },
    peacocks: place('peacocks', 4.5, -1),
    camels: place('camels', 3.6, 1),
    monkeys: place('monkeys', 2.4, -1),
    turbans: place('turbans', 2.4, 1),
    women: place('women', 2.2, -1),
    jalmahal(f) {
      f.put('jp_jalmahal', f.at, -(f.half + 112), { face: 'road', y: f.level + 0.1 });
      const boats = [[-60, -52, 1.5], [46, -74, -1.3]].map(([ds, d, ry]) => {
        const m = shadowed(new THREE.Mesh(parts.jp_boat.geometry, parts.jp_boat.material));
        f.add(m, f.at + ds, d, { y: f.level - 0.08 }); m.rotation.y = ry; return m;
      });
      return { update: ({ t }) => boats.forEach((m, i) => { m.position.y = f.level - 0.1 + 0.04 * Math.sin(t + i * 3); }) };
    },
    kites(f) { return kites(f, 26, 160); },
    citygate(f) { f.put('jp_tripolia', f.at, 0, { y: f.roadY(f.at) - 0.05, rot: f.heading(f.at) }); },
    kachori: place('kachori', 1.6, -1),
    puppets: place('puppets', 1.8, 1),
    bangles: place('bangles', 1.6, -1),
    bluepottery: place('bluepottery', 1.6, 1),
    bandhani: place('bandhani', 3.6, -1),
    chai: place('chai', 1.6, 1),
    cows: place('cows', 3.0, -1),
    hawamahal(f) { f.put('jp_hawa', f.at, -(f.half + 13), { face: 'road', y: f.roadY(f.at) - 0.1 }); },
    isarlat(f) {
      f.put('jp_isarlat', f.at, f.half + 17, { face: 'road', y: f.roadY(f.at) - 0.2 });
      for (let i = 0; i < 4; i++) f.put(`jp_shop${i}`, f.at - 18 + i * 12, f.half + 30, { face: 'road', y: f.roadY(f.at) - 0.1 });
    },
    fountain(f) { f.put('jp_fountain', f.at, f.half + 8, { y: f.roadY(f.at) - 0.1 }); f.put('jp_turbans', f.at + 8, f.half + 4.5, { face: 'road', y: f.roadY(f.at + 8) - 0.05 }); },
    alberthall(f) {
      f.put('jp_albert', f.at, f.half + 30, { face: 'road', y: f.roadY(f.at) - 0.1 });
      f.build((b) => { for (const x of [-20, 20]) b.box(x - 13, -0.6, -9, x + 13, 0.05, 9, 'leaf#5f8a36'); b.box(-6, -0.6, -12, 6, 0.08, 12, 'stone#d8b8a0'); }, f.at, f.half + 14, { face: 'road', y: f.roadY(f.at) - 0.06 });
    },
    pigeons: (f) => { place('pigeonsgrain', 3.4, 1)(f); },
  };

  return {
    parts, populate, events,
    backdrop(b) {
      // the Aravalli: old rounded rocky ridges with scrub, crowned here and there by walls
      for (const [r0, r1, h, haze, order, seed] of [[950, 1200, 120, 0.42, -22, 0], [1500, 1950, 210, 0.62, -30, 5]]) {
        b.range({ r0, r1, na: 720, nr: 16, height: (x, z, th, t) => b.crest(t, x, z) * b.sunGap(th, 0.4) * h * Math.max(0.1, b.fbm(x / 260 + seed, z / 260) * 0.9 + 0.55 + 0.18 * b.ridged(x / 90, z / 90)) },
          { rock: '#9a7458', rock2: '#b08a68', veg: '#6a6a3c', vegLine: h * 0.7, vegAmt: 0.75, haze, bump: 0.8, mist: 0.45, tint: [1.02, 0.97, 0.94] }, order);
      }
      b.skyline({ seed: 9, count: 150, height: [6, 16], width: [10, 22], colours: ['#c9795c', '#d89880', '#b86a52', '#e8d0c0'], haze: 0.6, near: 850, depth: 380, spread: 2.2 });
    },
    setNight() {},
  };
}

const JAIPUR_AMBER = (s, a, ry, level, side) => ry - 0.4 + smooth(22, 150, a) * (side > 0 ? 40 : 26) * (0.55 + 0.75 * ridged(s / 190 + side * 3, a / 170)) + 1.6 * fbm(s / 21, a / 19) * smooth(9, 30, a);

const JAIPUR = {
  id: 'in-jaipur', country: 'Ấn Độ', name: 'Jaipur', flag: '🇮🇳', continent: 'asia', leftHand: true,
  blurb: 'Thành phố Hồng: Hawa Mahal, cung điện nước Jal Mahal và pháo đài Amber trên núi Aravalli',
  kind: ['city', 'monument', 'lake', 'hills'], season: 'winter',
  road: { lanes: 2, laneWidth: 3.4, shoulder: 0.5, surface: 'asphalt', bend: 0.35, markings: { centre: 'dashed-white', edge: 'white' }, height: (s) => 6 + 1.2 * Math.sin(s / 260) * (1 - smooth(2500, 3000, s)) },
  water: { level: 0, color: '#4a6a6a', mix: 0.5, waves: 0.18 },
  times: { sunset: 4, day: 3, dawn: 2, night: 2 },
  weather: { clear: 6, overcast: 2, rain: 0.6, storm: 0, snow: 0, fog: 0.8 },
  air: { tint: '#e0bba0', mix: 0.13, near: 220, far: 1350 },
  life: [],
  traffic: {
    density: 0.8,
    mix: { scooter: 6, moto: 6, hatch: 3, sedan: 1.5, suv: 1.2, bus: 0.8, bicycle: 2.5, minivan: 0.5 },
    local: [
      { id: 'auto', part: 'jp_autoT', kmh: 30, share: 2, reason: 'Xe tuk-tuk xanh vàng của Jaipur' },
      { id: 'rickshaw', part: 'jp_rickT', kmh: 11, share: 1, lane: 'edge', reason: 'Xích lô đạp trong phố cổ' },
      { id: 'camel', part: 'jp_camelT', kmh: 6, share: 0.6, lane: 'edge', reason: 'Xe lạc đà kéo hàng, đặc trưng Rajasthan' },
    ],
  },
  people: { density: 0.95, dress: ['khăn safa sặc sỡ', 'lehenga', 'sari', 'kurta pyjama', 'odhni trùm đầu', 'áo len mùa đông'], activities: ['thả diều', 'bán vòng tay lắc', 'nhuộm vải bandhani', 'múa rối', 'uống chai', 'cho bồ câu ăn'] },
  signs: { style: 'vienna', lang: 'hi', name: 'JAIPUR', alt: 'जयपुर', board: { bg: '#10513a' } },
  authentic: {
    amber: 'Pháo đài Amber trên sườn núi Aravalli, cách Jaipur 11 km',
    peacocks: 'Công xanh sống hoang trên đồi Aravalli',
    camels: 'Lạc đà kéo xe là cảnh quen thuộc của Rajasthan',
    monkeys: 'Khỉ rhesus trên tường thành Amber',
    turbans: 'Đàn ông Rajasthan quấn khăn safa nhiều màu',
    women: 'Phụ nữ Rajasthan mặc lehenga và trùm odhni, đội bình nước',
    jalmahal: 'Jal Mahal, cung điện nổi giữa hồ Man Sagar',
    kites: 'Tháng Giêng Jaipur thả diều dày đặc trời mừng Makar Sankranti',
    citygate: 'Cổng ba nhịp kiểu Tripolia của thành cổ Jaipur',
    kachori: 'Kachori nhân hành là món ăn vặt nổi tiếng Jaipur',
    puppets: 'Kathputli, rối dây truyền thống Rajasthan',
    bangles: 'Vòng tay lắc (lac) làm ở phố Maniharon ka Rasta',
    bluepottery: 'Gốm xanh Jaipur, nghề thủ công trứ danh',
    bandhani: 'Vải nhuộm buộc bandhani phơi trên sào ở Rajasthan',
    chai: 'Quán chai vỉa hè',
    cows: 'Bò nằm thảnh thơi giữa phố Ấn Độ',
    hawamahal: 'Hawa Mahal, Cung điện Gió với 953 ô cửa sổ',
    isarlat: 'Tháp Isarlat bảy tầng giữa phố cổ',
    fountain: 'Quảng trường chaupar có đài phun nước ở ngã tư phố cổ',
    alberthall: 'Bảo tàng Albert Hall kiến trúc Indo-Saracenic trong vườn Ram Niwas',
    pigeons: 'Người dân rải thóc cho bồ câu trước Albert Hall',
  },
  route: {
    length: 6400, limit: 45,
    zones: [{ from: 0, limit: 50 }, { from: 2650, limit: 30 }, { from: 5500, limit: 45 }],
    blend: 90,
    segments: [
      { at: 0, id: 'amber', name: 'Đường dưới pháo đài Amber', pavement: 0, verge: 2,
        terrain: sides(JAIPUR_AMBER), ground: { verge: ['sand', [1.15, 0.9, 0.68]], land: ['soil', [1.3, 1.02, 0.72]], shore: ['sand', [1, 0.85, 0.65]], rock: { above: 16, tint: [1.35, 1.0, 0.76] } },
        plants: [
          { kind: 'jp_khejri', per100: 7, d: [8, 60], scale: [0.7, 1.15] },
          { kind: 'jp_scrub', per100: 40, d: [6, 130], scale: [0.6, 1.4], bias: 1 },
          { kind: 'jp_dry', per100: 30, d: [5.5, 40], scale: [0.6, 1.2] },
          { kind: 'rock', per100: 8, d: [9, 90], h: [0.6, 2.4], tint: '#d8a880' },
          { kind: 'grass', per100: 70, d: [5.4, 14], h: [0.2, 0.5], tint: '#d8c488' },
        ] },
      { at: 1500, id: 'lake', name: 'Hồ Man Sagar và Jal Mahal', pavement: 2.4, kerb: '#d8a890', verge: 1.2,
        terrain: sides(river({ from: 8.6, width: 210, depth: 2.6, bank: 0.4, far: 30 }), (s, a, ry, level) => ry - 0.3 + smooth(40, 190, a) * 38 * (0.5 + ridged(s / 170, a / 150)) + fbm(s / 20, a / 20) * smooth(10, 30, a)),
        ground: { verge: ['soil', [1.2, 1.0, 0.76]], pave: ['paving', [1.1, 0.72, 0.58]], land: ['soil', [1.25, 1.0, 0.72]], shore: ['rock', [1.1, 0.9, 0.75]], rock: { above: 18, tint: [1.3, 1, 0.78] } },
        plants: [
          { kind: 'palm', every: 26, d: [6.6, 7], side: 'left', h: [6, 8], onPavement: true },
          { kind: 'jp_khejri', per100: 9, d: [8, 80], side: 'right', scale: [0.8, 1.2] },
          { kind: 'jp_scrub', per100: 30, d: [6, 120], side: 'right', scale: [0.6, 1.4], bias: 1 },
          { kind: 'broad', per100: 12, d: [230, 300], side: 'left', h: [6, 10], tint: '#9aa870', wet: true },
          { kind: 'grass', per100: 40, d: [6, 12], side: 'right', h: [0.2, 0.4], tint: '#d0c080' },
        ] },
      { at: 2650, id: 'walls', name: 'Tường thành Phố Hồng', pavement: 2.2, kerb: '#c8907a', terrain: sides(flat({ drop: 0.15, rough: 0.08 })),
        ground: { pave: ['paving', [1.12, 0.7, 0.55]], verge: ['soil', [1.15, 0.85, 0.65]], land: ['soil', [1.25, 0.95, 0.7]] },
        plants: [
          { kind: 'jp_khejri', per100: 6, d: [9, 30], scale: [0.8, 1.1] },
          { kind: 'broad', per100: 7, d: [20, 60], h: [6, 9], tint: '#b0bc80' },
          { kind: 'grass', per100: 30, d: [6.5, 12], h: [0.2, 0.4], tint: '#c8bc78' },
        ] },
      { at: 2980, id: 'bazaar', name: 'Phố Hồng: chợ Johari', pavement: 3.2, kerb: '#d89a80', terrain: sides(flat({ drop: 0.1, rough: 0.04 })),
        ground: { pave: ['paving', [1.1, 0.72, 0.58]], verge: ['paving', [1.0, 0.7, 0.56]], land: ['paving', [0.95, 0.72, 0.6]] },
        plants: [{ kind: 'broad', per100: 2.4, d: [28, 60], h: [7, 10], tint: '#a8b880' }, { kind: 'broad', per100: 8, d: [60, 130], h: [7, 11], tint: '#a0ac78' }] },
      { at: 4700, id: 'chaupar', name: 'Quảng trường và tháp Isarlat', pavement: 3.6, kerb: '#d89a80', terrain: sides(flat({ drop: 0.1, rough: 0.04 })),
        ground: { pave: ['paving', [1.1, 0.74, 0.6]], verge: ['paving', [1.0, 0.72, 0.58]], land: ['paving', [1.05, 0.78, 0.64]] },
        plants: [{ kind: 'broad', per100: 4, d: [28, 60], h: [6, 9], tint: '#a8b880' }, { kind: 'palm', per100: 2.4, d: [9, 26], h: [6, 9], side: 'left' }] },
      { at: 5450, id: 'ramniwas', name: 'Vườn Ram Niwas và Albert Hall', pavement: 2.4, kerb: '#d8b898', terrain: sides(flat({ drop: 0.2, rough: 0.1 })),
        ground: { pave: ['paving', [1.0, 0.8, 0.68]], verge: ['soil', [1.1, 0.9, 0.7]], land: ['meadow', [0.85, 1.12, 0.6]] },
        plants: [
          { kind: 'palm', every: 22, d: [7, 7.2], h: [7, 9], onPavement: false },
          { kind: 'broad', per100: 9, d: [10, 70], h: [6, 10], tints: ['#b8c888', '#a8c078'] },
          { kind: 'grass', per100: 80, d: [6.8, 18], h: [0.15, 0.3], tint: '#a8d070' },
          { kind: 'jp_scrub', per100: 16, d: [8, 14], scale: [0.6, 0.9] },
        ] },
    ],
    events: [
      { at: 140, span: 8, kind: 'camels', name: 'Đoàn xe lạc đà', clear: [4, 14] },
      { at: 340, span: 8, kind: 'peacocks', name: 'Chim công trên đồi', clear: [-14, -4] },
      { at: 560, span: 40, kind: 'amber', name: 'Pháo đài Amber', lead: 1100, trail: 320, clear: [60, 180] },
      { at: 760, span: 8, kind: 'women', name: 'Phụ nữ đội nước về làng', clear: [-10, -4] },
      { at: 980, span: 12, kind: 'monkeys', name: 'Khỉ trên tường đá', clear: [-10, -4] },
      { at: 1180, span: 8, kind: 'turbans', name: 'Các cụ quấn khăn safa', clear: [4, 10] },
      { at: 1390, span: 8, kind: 'camels', name: 'Lạc đà nghỉ chân', clear: [4, 14] },
      { at: 1580, span: 8, kind: 'chai', name: 'Quán chai ven hồ', clear: [4, 10] },
      { at: 1790, span: 12, kind: 'bandhani', name: 'Phơi vải bandhani', clear: [-12, -4] },
      { at: 2100, span: 40, kind: 'jalmahal', name: 'Jal Mahal giữa hồ Man Sagar', lead: 1100, trail: 300 },
      { at: 2330, span: 8, kind: 'women', name: 'Dạo bờ hồ', clear: [-10, -4] },
      { at: 2520, span: 10, kind: 'puppets', name: 'Sạp rối kathputli', clear: [4, 12] },
      { at: 2720, span: 8, kind: 'cows', name: 'Bò thiêng nghỉ trưa', clear: [-10, -4] },
      { at: 2940, kind: 'citygate', name: 'Cổng vào Phố Hồng', clear: [[-16, -4], [4, 16]] },
      { at: 3120, span: 60, kind: 'kites', name: 'Trời đầy diều' },
      { at: 3270, span: 8, kind: 'bangles', name: 'Hàng vòng tay lắc', clear: [-9, -4] },
      { at: 3440, span: 8, kind: 'kachori', name: 'Hàng kachori nóng', clear: [-9, -4] },
      { at: 3610, span: 10, kind: 'bluepottery', name: 'Gốm xanh Jaipur', clear: [4, 9] },
      { at: 3900, span: 30, kind: 'hawamahal', name: 'Hawa Mahal, Cung điện Gió', lead: 900, trail: 200, clear: [-40, -7] },
      { at: 4080, span: 8, kind: 'chai', name: 'Chai nhìn sang Hawa Mahal', clear: [4, 9] },
      { at: 4240, span: 10, kind: 'puppets', name: 'Rối dây phố cổ', clear: [4, 9] },
      { at: 4400, span: 60, kind: 'kites', name: 'Diều trên mái phố' },
      { at: 4540, span: 8, kind: 'bangles', name: 'Tiệm vòng lắc', clear: [-9, -4] },
      { at: 4760, span: 14, kind: 'fountain', name: 'Đài phun Badi Chaupar', clear: [4, 18] },
      { at: 5000, span: 24, kind: 'isarlat', name: 'Tháp Isarlat', lead: 900, clear: [4, 44] },
      { at: 5200, span: 8, kind: 'camels', name: 'Xe lạc đà qua quảng trường', clear: [4, 14] },
      { at: 5380, span: 8, kind: 'kachori', name: 'Sạp ăn vặt', clear: [-12, -4] },
      { at: 5640, span: 10, kind: 'pigeons', name: 'Đàn bồ câu', clear: [4, 14] },
      { at: 5900, span: 40, kind: 'alberthall', name: 'Bảo tàng Albert Hall', lead: 800, trail: 260, clear: [4, 52] },
      { at: 6070, span: 8, kind: 'women', name: 'Dạo vườn Ram Niwas', clear: [-10, -4] },
      { at: 6230, span: 8, kind: 'peacocks', name: 'Công múa trong vườn', clear: [-14, -4] },
      { at: 6340, span: 40, kind: 'kites', name: 'Diều chiều' },
    ],
  },
  init: jaipurInit,
};
