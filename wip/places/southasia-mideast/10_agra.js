
/* ====================================================================================
   AGRA (Uttar Pradesh): the avenue into town, the Taj Ganj bazaar, the red sandstone gate and the
   Taj Mahal across the winter Yamuna from the Mehtab Bagh side, then a riverside village.
   ==================================================================================== */
function partsFor(kit, pk) {
  const parts = {};
  const make = (name, fn, extra) => { const [geometry, material] = kit.make(fn); parts[`${pk}_${name}`] = { geometry, material, ...extra }; };
  const small = (name, fn) => make(name, fn, { detail: true });
  const lod = (name, fn, farFn, extra) => { parts[`${pk}_${name}`] = { ...kit.makeLod(fn, farFn), ...extra }; };
  const mesh = (name) => new THREE.Mesh(parts[`${pk}_${name}`].geometry, parts[`${pk}_${name}`].material);
  return { parts, make, small, lod, mesh };
}
const shadowed = (m) => { m.castShadow = m.receiveShadow = true; return m; };

/* ---------- Taj Mahal and its riverfront terrace ---------- */
function chamferRoof(b, a, c, y, mat) {
  const pts = [[a, a - c], [a - c, a], [-(a - c), a], [-a, a - c], [-a, -(a - c)], [-(a - c), -a], [a - c, -a], [a, -(a - c)]];
  for (let i = 0; i < pts.length; i++) {
    const [px, pz] = pts[i], [qx, qz] = pts[(i + 1) % pts.length];
    b.tri(V(0, y, 0), V(px, y, pz), V(qx, y, qz), mat);
  }
}
function minaret(b, x, y, z) {
  const M = 'marble#f2ede3';
  turned(b, x, y, z, [[4.2, 0], [4.2, 1.2], [3.2, 1.4]], M, { seg: 8 });
  turned(b, x, y + 1.2, z, [[2.9, 0], [2.72, 6], [2.55, 11.6], [2.45, 12], [2.36, 18], [2.22, 24], [2.14, 24.4], [2.04, 30], [1.92, 36]], M, {
    seg: 20, color: (i, j, p) => col(Math.floor((p.y - y) / 1.15) % 4 === 0 ? '#d9d2c4' : '#f4f0e7'),
  });
  for (const [h, r] of [[13, 3.5], [25.6, 3.2], [37.2, 3.0]]) {
    turned(b, x, y + h - 1.1, z, [[r * 0.66, 0], [r * 0.9, 0.7], [r, 1.1], [r, 1.4], [r * 0.62, 1.4]], M, { seg: 16 });
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * TAU;
      b.beam(V(x + Math.sin(a) * r * 0.94, y + h + 0.3, z + Math.cos(a) * r * 0.94), V(x + Math.sin(a) * r * 0.94, y + h + 1.35, z + Math.cos(a) * r * 0.94), 0.14, M);
    }
    turned(b, x, y + h + 1.35, z, [[r * 0.98, 0], [r * 0.98, 0.14], [r * 0.9, 0.14]], M, { seg: 16 });
  }
  chhatri(b, x, y + 38.6, z, { r: 2.0, h: 3.3, stone: M, finial: 'metal#d9b65c', seg: 12 });
}
// red sandstone mosque with three white domes (the mosque and its mirror "jawab" beside the tomb)
function mughalMosque(b, seg = 20) {
  const R = 'stone#b4503a', W = 'marble#efe9de', D = 'stone#8c3a2a';
  b.box(-28, 0, -11, 28, 13.5, 8.4, R);
  for (let i = -3; i <= 3; i++) {
    if (!i) continue;
    const x = i * 7.4;
    archBay(b, { x0: x - 3.7, x1: x + 3.7, y0: 0, y1: 13.5, z: 9, depth: 1.6, wall: R, fill: D, trim: W, trimW: 0.3, sill: 0.3, w: 4.8, apex: 10.6, seg: 10 });
  }
  b.box(-28, 0, 8.4, -25.9, 13.5, 9, R).box(25.9, 0, 8.4, 28, 13.5, 9, R);
  b.box(-6.6, 13.5, 4, 6.6, 18.6, 9.6, R);
  archBay(b, { x0: -6.6, x1: 6.6, y0: 0, y1: 18.6, z: 9.62, depth: 2.4, wall: R, fill: D, trim: W, trimW: 0.5, sill: 0.3, w: 9, apex: 15.8, seg: 14 });
  for (const s of [-1, 1]) b.box(s * 6.6 - 0.35, 0, 8.6, s * 6.6 + 0.35, 19.6, 9.9, W);
  b.box(-28.4, 13.5, -11.4, 28.4, 14.2, 9.2, W);
  parapet(b, -28, -6.6, 14.2, 9, { mat: R, trim: W, h: 1.1, step: 1.2 });
  parapet(b, 6.6, 28, 14.2, 9, { mat: R, trim: W, h: 1.1, step: 1.2 });
  for (const [x, r, h] of [[0, 6.4, 10], [-15.5, 4.6, 7.2], [15.5, 4.6, 7.2]]) {
    turned(b, x, 14.2, -2, [[r * 1.05, 0], [r * 1.05, 2.6], [r * 0.97, 2.9]], W, { seg });
    onion(b, x, 16.9, -2, r, h, W, { seg, finial: 'metal#d9b65c' });
  }
  for (const x of [-28, 28]) for (const z of [-11, 9]) {
    turned(b, x, 0, z, [[2.3, 0], [2.1, 16.5]], R, { seg: 8 });
    turned(b, x, 13.5, z, [[2.6, 0], [2.6, 0.5], [2.1, 0.6]], W, { seg: 8 });
    chhatri(b, x, 16.5, z, { r: 1.9, h: 2.6, stone: W, seg: 10 });
  }
}

function tajMahal(b) {
  const M = 'marble#f4f0e7', M2 = 'marble#e6dfd2', IN = 'marble#bdb4a4', R = 'stone#b25039', RD = 'stone#7e3426';
  const TW = 148, TF = 50, TB = -70, TH = 8.4;
  // the riverfront terrace of red sandstone with its blind arcade
  b.quad(V(TW, -5, TF), V(TW, -5, TB), V(TW, TH, TB), V(TW, TH, TF), R);
  b.quad(V(-TW, -5, TB), V(-TW, -5, TF), V(-TW, TH, TF), V(-TW, TH, TB), R);
  b.quad(V(-TW, TH, TF), V(TW, TH, TF), V(TW, TH, TB), V(-TW, TH, TB), 'stone#a8624a');
  b.box(-TW, -5, TF - 1, TW, 0.8, TF + 0.3, RD);
  const nb = 44, bw = (TW * 2 - 12) / nb;
  for (let i = 0; i < nb; i++) {
    const x = -TW + 6 + i * bw;
    archBay(b, { x0: x, x1: x + bw, y0: 0.8, y1: TH - 0.8, z: TF, depth: 0.5, wall: R, fill: RD, trim: M2, trimW: 0.18, sill: 1.2, w: bw * 0.62, apex: TH - 1.6, seg: 8 });
  }
  b.box(-TW - 0.3, TH - 0.8, TF - 0.6, TW + 0.3, TH, TF + 0.45, M2);
  b.quad(V(-TW + 6, 0.8, TF), V(-TW, 0.8, TF), V(-TW, TH - 0.8, TF), V(-TW + 6, TH - 0.8, TF), R);
  b.quad(V(TW, 0.8, TF), V(TW - 6, 0.8, TF), V(TW - 6, TH - 0.8, TF), V(TW, TH - 0.8, TF), R);
  parapet(b, -TW, TW, TH, TF + 0.2, { mat: R, trim: M2, h: 1.1, step: 1.6, merlon: 'round' });
  for (const s of [-1, 1]) {
    turned(b, s * TW, -5, TF, [[6.2, 0], [5.8, TH + 5 + 5.6]], R, { seg: 8 });
    turned(b, s * TW, TH + 5.4, TF, [[6.6, 0], [6.6, 0.7], [5.6, 0.8]], M2, { seg: 8 });
    for (let k = 0; k < 8; k++) b.at(s * TW, TH, TF, (k * TAU) / 8, () => archBay(b, { x0: -2.2, x1: 2.2, y0: 0, y1: 5, z: 5.45, depth: 0.3, wall: R, fill: RD, trim: M2, trimW: 0.14, w: 2.2, apex: 4, seg: 6 }));
    chhatri(b, s * TW, TH + 6, TF, { r: 4.6, h: 4.6, stone: R, domeMat: M, seg: 12 });
  }
  // the white marble plinth
  const PH = 6.7, P = 48, base = TH + PH;
  b.box(-P, TH, -P - 6, P, base, P - 6, M, { top: true });
  for (let i = 0; i < 16; i++) {
    const x = -P + 1 + i * ((2 * P - 2) / 16);
    archBay(b, { x0: x, x1: x + (2 * P - 2) / 16, y0: TH, y1: base - 0.6, z: P - 5.9, depth: 0.35, wall: M, fill: M2, sill: TH + 0.5, w: 3.6, apex: base - 1.3, seg: 6 });
  }
  b.box(-P - 0.4, base - 0.5, -P - 6.4, P + 0.4, base, P - 5.6, M2);
  b.at(0, 0, -6, 0, () => {
    // the tomb itself: a square with chamfered corners
    const a = 28.5, c = 9, H = 31;
    for (let k = 0; k < 4; k++) {
      b.at(0, base, 0, k * HALF_PI, () => {
        const half = a - c;
        // two tiers of arched alcoves either side of the great arch
        for (const s of [-1, 1]) {
          const x0 = s < 0 ? -half : 11.4, x1 = s < 0 ? -11.4 : half;
          for (const [y0, y1] of [[0, 15], [15, 28.6]]) {
            archBay(b, { x0, x1, y0, y1, z: a, depth: 2.2, wall: M, fill: 'none', reveal: M2, trim: IN, trimW: 0.22, sill: y0 + 0.9, w: (x1 - x0) * 0.72, apex: y1 - 1.3, seg: 10 });
            archBay(b, { x0, x1, y0: y0, y1: y1, z: a - 2.2, depth: 0.3, wall: M2, fill: 'lattice#d8d0c0', trim: IN, trimW: 0.12, sill: y0 + 1.4, w: (x1 - x0) * 0.42, apex: y1 - 3.6, seg: 8 });
          }
          b.quad(V(x0, 28.6, a), V(x1, 28.6, a), V(x1, H, a), V(x0, H, a), M);
        }
        // the pishtaq: tall framed portal with the deep iwan
        b.box(-11.4, 0, a - 4.6, -10.4, 34.5, a + 0.9, M).box(10.4, 0, a - 4.6, 11.4, 34.5, a + 0.9, M);
        archBay(b, { x0: -10.4, x1: 10.4, y0: 0, y1: 34.5, z: a + 0.9, depth: 4.6, wall: M, fill: 'none', reveal: M2, trim: IN, trimW: 0.45, sill: 0.1, w: 15.4, apex: 27.5, seg: 18 });
        archBay(b, { x0: -10.4, x1: 10.4, y0: 0, y1: 13.5, z: a - 3.7, depth: 0.7, wall: M2, fill: 'lattice#cfc6b4', trim: IN, trimW: 0.25, sill: 0.2, w: 6.4, apex: 10.8, seg: 10 });
        archBay(b, { x0: -10.4, x1: 10.4, y0: 13.5, y1: 28, z: a - 3.7, depth: 0.7, wall: M2, fill: 'lattice#cfc6b4', trim: IN, trimW: 0.25, sill: 15, w: 7.4, apex: 24.5, seg: 12 });
        b.box(-11.4, 34.5, a - 0.6, 11.4, 35.3, a + 1.0, M2);
        // inlaid frame band (geometric, no lettering)
        for (let i = 0; i < 22; i++) b.box(-9.9 + i * 0.9, 31.4, a + 0.9, -9.5 + i * 0.9, 33.6, a + 0.96, IN);
        for (const x of [-11.4, 11.4]) {
          turned(b, x, 0, a + 0.9, [[0.5, 0], [0.42, 36], [0.66, 36.6], [0.34, 37.4], [0.56, 38.4], [0.25, 39.4], [0.02, 40.6]], M, { seg: 8 });
        }
      });
      b.at(0, base, 0, k * HALF_PI + Math.PI / 4, () => {
        const d = (2 * a - c) / Math.SQRT2, half = c / Math.SQRT2;
        for (const [y0, y1] of [[0, 15], [15, 28.6]]) {
          archBay(b, { x0: -half, x1: half, y0, y1, z: d, depth: 1.8, wall: M, fill: M2, trim: IN, trimW: 0.2, sill: y0 + 0.9, w: half * 1.35, apex: y1 - 1.6, seg: 10 });
        }
        b.quad(V(-half, 28.6, d), V(half, 28.6, d), V(half, H, d), V(-half, H, d), M);
        for (const x of [-half, half]) turned(b, x, 0, d, [[0.4, 0], [0.34, 33], [0.55, 33.6], [0.28, 34.3], [0.45, 35], [0.02, 36.6]], M, { seg: 7 });
      });
    }
    b.at(0, base + H, 0, 0, () => {
      chamferRoof(b, a, c, 0, M2);
      for (let k = 0; k < 4; k++) b.at(0, 0, 0, k * HALF_PI, () => parapet(b, -(a - c), a - c, 0, a, { mat: M, trim: M2, h: 1.3, step: 1.5 }));
    });
    for (const [x, z] of [[-17, -17], [17, -17], [-17, 17], [17, 17]]) chhatri(b, x, base + H, z, { r: 5, h: 5.6, stone: M, seg: 16 });
    // drum and the great dome
    turned(b, 0, base + H, 0, [[11.4, 0], [11.2, 1.4], [10.2, 1.8], [10.2, 8.2], [10.9, 8.8], [10.9, 9.6], [10, 10]], M, { seg: 32 });
    for (let i = 0; i < 24; i++) b.at(0, base + H + 2.2, 0, (i / 24) * TAU, () => archBay(b, { x0: -1.34, x1: 1.34, y0: 0, y1: 5.6, z: 10.26, depth: 0.12, wall: M, fill: M2, w: 1.6, apex: 4.9, seg: 6 }));
    onion(b, 0, base + H + 10, 0, 10, 22, M, { seg: 40, finial: 'metal#d9b65c' });
  });
  for (const x of [-P + 4, P - 4]) for (const z of [-P - 2, P - 10]) minaret(b, x, base, z);
  for (const s of [-1, 1]) b.at(s * 100, TH, -12, -s * HALF_PI, () => mughalMosque(b, 14));
}

// the great south gate: red sandstone with white framing and its row of little domed kiosks
function darwaza(b) {
  const R = 'stone#b25039', RD = 'stone#7e3426', W = 'marble#efe9de';
  b.box(-21, -1, -9, 21, 23, 0, R);
  for (const s of [-1, 1]) {
    for (const [y0, y1] of [[0, 11], [11, 23]]) {
      archBay(b, { x0: s < 0 ? -21 : 11.5, x1: s < 0 ? -11.5 : 21, y0, y1, z: 1.2, depth: 1.2, wall: R, fill: RD, trim: W, trimW: 0.28, sill: y0 + 0.6, w: 6.2, apex: y1 - 1.6, seg: 12 });
    }
    turned(b, s * 21.4, -1, 0.6, [[2.9, 0], [2.6, 27.5]], R, { seg: 8 });
    turned(b, s * 21.4, 23, 0.6, [[3.2, 0], [3.2, 0.7], [2.6, 0.9]], W, { seg: 8 });
    chhatri(b, s * 21.4, 26.5, 0.6, { r: 2.7, h: 3.4, stone: R, domeMat: W, seg: 12 });
    b.box(s * 11.5 - 0.5, -1, 0, s * 11.5 + 0.5, 30.5, 3, W);
    turned(b, s * 11.5, 30.5, 1.5, [[0.55, 0], [0.4, 1.6], [0.65, 2.2], [0.02, 3.6]], W, { seg: 8 });
  }
  archBay(b, { x0: -11, x1: 11, y0: 0, y1: 29.5, z: 2.4, depth: 6, wall: R, fill: 'none', reveal: R, trim: W, trimW: 0.6, sill: 0.02, w: 15, apex: 23, seg: 22 });
  archBay(b, { x0: -11, x1: 11, y0: 0, y1: 13, z: -3.6, depth: 1.5, wall: RD, fill: 'door#4a2014', trim: W, trimW: 0.3, sill: 0.05, w: 6.5, apex: 10.5, seg: 12 });
  b.quad(V(-11, 13, -3.6), V(11, 13, -3.6), V(11, 29.5, -3.6), V(-11, 29.5, -3.6), RD);
  b.box(-11.6, 29.5, -1, 11.6, 30.4, 2.9, W);
  // white framing band with inlaid flower panels
  for (const x of [-9.6, 9.6]) for (let y = 2; y < 27; y += 2.6) b.box(x - 0.55, y, 2.4, x + 0.55, y + 1.8, 2.47, W);
  for (let x = -9.6; x <= 9.6; x += 2.4) b.box(x - 0.8, 25.4, 2.4, x + 0.8, 27.6, 2.47, W);
  for (let i = 0; i < 11; i++) chhatri(b, -10 + i * 2, 30.4, 1.6, { r: 0.72, h: 1.15, cols: 4, stone: W, seg: 8, base: 0.1 });
  parapet(b, -21, -11.5, 23, 1.3, { mat: R, trim: W, h: 1.2, step: 1 });
  parapet(b, 11.5, 21, 23, 1.3, { mat: R, trim: W, h: 1.2, step: 1 });
}

// an arched town gate spanning the road, at the mouth of the old quarter
function townGate(b, sign, half) {
  const R = 'stone#b25039', W = 'marble#eee6d8', w = half + 1.6;
  for (const s of [-1, 1]) {
    b.box(s * w, -1, -1.4, s * (w + 2.6), 7.4, 1.4, R);
    for (const z of [-1.41, 1.41]) b.at(s * (w + 1.3), 0, 0, z > 0 ? 0 : Math.PI, () => archBay(b, { x0: -1.3, x1: 1.3, y0: 0, y1: 7.4, z: 1.41, depth: 0.25, wall: R, fill: 'stone#8c3a2a', trim: W, trimW: 0.1, sill: 0.6, w: 1.4, apex: 5.2, seg: 10 }));
    chhatri(b, s * (w + 1.3), 8.6, 0, { r: 1.1, h: 1.6, stone: R, domeMat: W, seg: 10 });
  }
  // the pointed cusped arch over the carriageway
  const pts = archPts(0, 0, w * 2, 3.6, 7.3, 'cusped', 28);
  for (const z of [-1.4, 1.4]) {
    for (let i = 1; i < pts.length - 2; i++) {
      const [ax, ay] = pts[i], [bx, by] = pts[i + 1];
      if (bx - ax > 0.003) {
        const q = [V(ax, ay, z), V(bx, by, z), V(bx, 8.6, z), V(ax, 8.6, z)];
        if (z > 0) b.quad(...q, R); else b.quad(q[1], q[0], q[3], q[2], R);
      }
    }
  }
  for (let i = 1; i < pts.length - 2; i++) {
    const [ax, ay] = pts[i], [bx, by] = pts[i + 1];
    b.quad(V(ax, ay, -1.4), V(bx, by, -1.4), V(bx, by, 1.4), V(ax, ay, 1.4), 'stone#8c3a2a', { double: true });
  }
  b.box(-w - 2.8, 8.6, -1.6, w + 2.8, 9.1, 1.6, W);
  parapet(b, -w - 2.6, w + 2.6, 9.1, 1.5, { mat: R, trim: W, step: 0.8 });
  b.sign(sign, 0, 7.95, 1.44, { width: 3.4, back: false });
  b.at(0, 0, 0, Math.PI, () => b.sign(sign, 0, 7.95, 1.44, { width: 3.4, back: false }));
}

// a narrow old-town house: open shop below, jharokha and carved railings above
function haveli(b, v, sign, r) {
  const w = [7.4, 6.6, 7.8, 6.2][v], d = 7, x0 = -w / 2, x1 = w / 2, zf = d / 2;
  const tone = ['#e8cfa0', '#d99a62', '#e3b7a4', '#b9c9b8'][v], wall = `plaster${tone}`, side = `plaster${hex(shade(tone, 0.84))}`;
  const trim = v === 1 ? 'paint#f0e4c8' : 'paint#f4ead6', wood = ['wood#3f7a72', 'wood#6a3a22', 'wood#8a2a22', 'wood#3a5a8a'][v];
  const floors = v === 3 ? 2 : 3, gf = 3.3, fh = 3.0, H = gf + (floors - 1) * fh;
  b.box(x0, -1.6, -zf, x1, 0.25, zf + 0.05, 'stone#a89a86');
  // ground floor: two open shop mouths and a doorway between plastered piers
  const bays = w / 3;
  for (let i = 0; i < 3; i++) {
    const a = x0 + i * bays, door = i === (v % 3);
    archBay(b, {
      x0: a, x1: a + bays, y0: 0.25, y1: gf, z: zf, type: door ? 'cusped' : 'flat', w: bays * (door ? 0.55 : 0.86), sill: 0.27, apex: door ? 2.75 : 2.62,
      depth: door ? 0.3 : 0.7, wall: { l: 'plaster', c: tone, glow: 0.14 }, fill: door ? `door${['#3f7a72', '#7a4a2a', '#8a3a2a', '#3a5a8a'][v]}` : 'shop', trim: door ? trim : null,
    });
  }
  // awning or tin shade
  if (v % 2 === 0) awning(b, x0 + 0.1, x1 - 0.1, gf - 0.05, zf, 1.15, `fabric${['#c2482a', '#2a5a8a', '#4a7a3a', '#c89020'][v]}`, { poles: false, drop: 0.5 });
  else b.quad(V(x0, gf - 0.45, zf + 1.1), V(x1, gf - 0.45, zf + 1.1), V(x1, gf - 0.02, zf), V(x0, gf - 0.02, zf), 'metal#9aa0a4', { double: true });
  if (sign) b.sign(sign, 0, gf + 0.3, zf + 0.09, { width: Math.min(w * 0.62, 4), back: true, edge: 'paint#2a2a2a' });
  // upper floors
  for (let f = 1; f < floors; f++) {
    const y = gf + (f - 1) * fh, three = w / 3;
    for (let i = 0; i < 3; i++) {
      const a = x0 + i * three;
      if (f === 1 && i === 1) { b.quad(V(a, y, zf), V(a + three, y, zf), V(a + three, y + fh, zf), V(a, y + fh, zf), wall); continue; }
      archBay(b, { x0: a, x1: a + three, y0: y, y1: y + fh, z: zf, type: f === 1 ? 'cusped' : 'pointed', w: three * 0.52, sill: y + 0.75, apex: y + 2.55, depth: 0.18, wall, fill: i % 2 ? 'window' : `shutters${['#4a8a7a', '#8a5a34', '#9a3a30', '#4a6a9a'][v]}`, trim, trimW: 0.09 });
    }
    b.box(x0 - 0.05, y - 0.08, zf - 0.02, x1 + 0.05, y + 0.1, zf + 0.12, trim);
  }
  jharokha(b, 0, gf + 0.55, zf, { w: Math.min(2.3, w * 0.34), h: 2.0, out: 0.7, wall: `plaster${hex(shade(tone, 1.07))}`, trim, roof: v % 2 ? 'bangla' : 'dome' });
  // a balcony with a carved railing on the top floor
  if (floors === 3) {
    const y = gf + fh;
    b.box(x0 + 0.15, y - 0.12, zf, x1 - 0.15, y + 0.02, zf + 0.7, trim, { bottom: true });
    b.railing(V(x0 + 0.2, y, zf + 0.66), V(x1 - 0.2, y, zf + 0.66), 0.85, wood, { gap: 0.2, post: 0.04 });
    for (let x = x0 + 0.4; x < x1 - 0.2; x += 1.3) b.box(x - 0.06, y - 0.42, zf, x + 0.06, y - 0.12, zf + 0.4, wood, { bottom: true });
  }
  b.quad(V(x1, 0.25, zf), V(x1, 0.25, -zf), V(x1, H, -zf), V(x1, H, zf), side);
  b.quad(V(x0, 0.25, -zf), V(x0, 0.25, zf), V(x0, H, zf), V(x0, H, -zf), side);
  b.quad(V(x1, 0.25, -zf), V(x0, 0.25, -zf), V(x0, H, -zf), V(x1, H, -zf), side);
  b.quad(V(x0, H, zf), V(x1, H, zf), V(x1, H, -zf), V(x0, H, -zf), 'concrete#b8ac9a');
  parapet(b, x0, x1, H, zf, { mat: wall, trim, h: 0.95, merlon: v % 2 ? 'round' : null });
  // life on the flat roof: water tank, washing line, a bit of a room
  turned(b, w * 0.25, H, -1.5, [[0.55, 0], [0.55, 1.05], [0.42, 1.18], [0.01, 1.22]], 'paint#1d1d20', { seg: 10 });
  if (v % 2) { b.beam(V(x0 + 0.6, H, 0.6), V(x0 + 0.6, H + 2, 0.6), 0.05, 'metal#777777').beam(V(x0 + 3.4, H, 0.6), V(x0 + 3.4, H + 2, 0.6), 0.05, 'metal#777777'); flagLine(b, V(x0 + 0.6, H + 1.95, 0.6), V(x0 + 3.4, H + 1.95, 0.6), { n: 5, sag: 0.12, size: 0.8, colors: ['#e8e0d0', '#c2386a', '#2a6a9a', '#e0a020', '#3a8a6a'] }); }
  else chhatri(b, x0 + 1.4, H, zf - 1.4, { r: 0.95, h: 1.5, cols: 4, stone: wall, seg: 10 });
  // potted plant and a meter box by the door
  b.box(x0 + 0.15, 1.3, zf, x0 + 0.55, 1.85, zf + 0.14, 'metal#6a7078');
}

function villageHouseIN(b, v, r) {
  const w = v ? 7 : 9, wall = v ? 'brick#c98c70' : 'plaster#d9c7a0';
  b.box(-w / 2 - 0.3, -1.2, -3.3, w / 2 + 0.3, 0.25, 3.6, 'stone#a89478');
  for (let i = 0; i < 3; i++) {
    const a = -w / 2 + (i * w) / 3;
    archBay(b, { x0: a, x1: a + w / 3, y0: 0.25, y1: 3.2, z: 3, type: i === 1 ? 'pointed' : 'flat', w: i === 1 ? 1.25 : 1.0, sill: i === 1 ? 0.27 : 1.2, apex: i === 1 ? 2.5 : 2.3, depth: 0.2, wall, fill: i === 1 ? 'door#2a6a8a' : 'shutters#3a7a5a', trim: 'paint#e8dcc0' });
  }
  b.quad(V(w / 2, 0.25, 3), V(w / 2, 0.25, -3), V(w / 2, 3.2, -3), V(w / 2, 3.2, 3), wall);
  b.quad(V(-w / 2, 0.25, -3), V(-w / 2, 0.25, 3), V(-w / 2, 3.2, 3), V(-w / 2, 3.2, -3), wall);
  b.quad(V(w / 2, 0.25, -3), V(-w / 2, 0.25, -3), V(-w / 2, 3.2, -3), V(w / 2, 3.2, -3), wall);
  b.quad(V(-w / 2, 3.2, 3), V(w / 2, 3.2, 3), V(w / 2, 3.2, -3), V(-w / 2, 3.2, -3), 'concrete#b09a80');
  parapet(b, -w / 2, w / 2, 3.2, 3, { mat: wall, h: 0.6, merlon: v ? 'square' : null });
  for (let i = 0; i < 5; i++) pot(b, -w / 2 + 0.7 + i * 0.5, 0.25, 3.35, 0.55 + r() * 0.3, '#9a4e2c');
  // a charpoy, the rope-strung cot of the north Indian yard
  b.at(w / 2 - 1.4, 0, 4.9, 0.3, () => {
    for (const x of [-0.45, 0.45]) for (const z of [-0.95, 0.95]) b.beam(V(x, 0, z), V(x, 0.52, z), 0.07, 'wood#7a5232');
    for (const x of [-0.45, 0.45]) b.beam(V(x, 0.46, -0.95), V(x, 0.46, 0.95), 0.06, 'wood#8a6238');
    for (const z of [-0.95, 0.95]) b.beam(V(-0.45, 0.46, z), V(0.45, 0.46, z), 0.06, 'wood#8a6238');
    for (let z = -0.85; z < 0.9; z += 0.13) b.beam(V(-0.45, 0.46, z), V(0.45, 0.46, z), 0.04, 'fabric#d8caa0');
    person(b, { x: 0.05, y: 0.02, z: -0.3, ry: Math.PI / 2, pose: 'sit', outfit: 'dhoti', top: '#cfd8e0', bottom: '#e8e2d0', head: 'turban', headColor: '#d8cdb0', beard: '#c8c4bc', h: 1.66, tail: false });
  });
}
// stacked dung cakes drying under a straw cap (bitaura)
function dungStack(b, r) {
  turned(b, 0, -0.1, 0, [[1.25, 0], [1.2, 0.5], [0.95, 1.1], [0.55, 1.6]], 'soil', { seg: 16 });
  for (let k = 0; k < 8; k++) {
    const y = 0.12 + k * 0.19, rad = 1.24 - k * 0.095, n = Math.round(rad * 18);
    for (let i = 0; i < n; i++) { const a = (i / n) * TAU + k * 0.3; ball(b, Math.sin(a) * rad, y, Math.cos(a) * rad, 0.17, 0.085, 0.17, `fabric${['#6a5236', '#7a6040', '#5a4630'][(r() * 3) | 0]}`, { seg: 6, rings: 3 }); }
  }
  turned(b, 0, 1.55, 0, [[0.8, 0], [0.35, 0.45], [0.02, 0.85]], 'thatch#c8aa6a', { seg: 14 });
}
// a Mughal charbagh quarter: raised walks, a water channel with little jets, clipped beds
function charbagh(b, r) {
  const S = 'stone#b96a50', L = 'stone#d8c6ae';
  b.box(-18, -1, -12, 18, 0.12, -11, S).box(-18, -1, 11, 18, 0.12, 12, S);
  b.box(-1.6, -1, -12, 1.6, 0.16, 12, L);
  b.box(-0.55, 0.14, -11, 0.55, 0.18, 11, 'glass#6a9ab8');
  b.box(-0.85, 0.16, -11, -0.6, 0.34, 11, S).box(0.6, 0.16, -11, 0.85, 0.34, 11, S);
  for (let z = -9.5; z <= 9.5; z += 2.4) { turned(b, 0, 0.18, z, [[0.09, 0], [0.04, 0.12]], 'metal#c8a860', { seg: 6 }); tube(b, [V(0, 0.3, z), V(0, 0.85, z + 0.06), V(0, 1.05, z + 0.25), V(0, 0.7, z + 0.55)], [0.018, 0.02, 0.018, 0.008], { l: 'glass', c: '#dff0f8' }, { seg: 4, cap: false }); }
  for (const s of [-1, 1]) for (const z of [-6, 5.5]) {
    const cx = s * 9;
    for (const [dx, dz, w, d] of [[0, -4.2, 13, 0.4], [0, 4.2, 13, 0.4], [-6.3, 0, 0.4, 8], [6.3, 0, 0.4, 8]]) b.box(cx + dx - w / 2, -0.2, z + dz - d / 2, cx + dx + w / 2, 0.38, z + dz + d / 2, 'leaf#3f6a2a');
    for (let i = 0; i < 130; i++) {
      const x = cx + (r() - 0.5) * 11.6, zz = z + (r() - 0.5) * 7.4, star = Math.abs(x - cx) + Math.abs(zz - z) < 3.6;
      ball(b, x, 0.16 + r() * 0.06, zz, 0.2, 0.15, 0.2, star ? (r() < 0.5 ? 'leaf#d8481e' : 'leaf#e8a018') : 'leaf#5a8a34', { seg: 5, rings: 3 });
    }
    turned(b, cx, 0, z, [[0.28, 0], [0.22, 0.7], [0.55, 1.0], [0.5, 1.06]], L, { seg: 10 });
    tuftCloud(b, r, V(cx, 1.3, z), 0.45, 0.3, 0.45, 26, 0.3, ['leaf#4a7a2a', 'leaf#c8386a'], 0.2);
  }
}
// a small wooden river boat with its boatman standing to the pole
function countryBoat(b, { boatman = true, hull = '#6a4a30', riders = 0 } = {}) {
  b.hull(0, 0, 0, 7.2, 1.7, 0.45, `wood${hull}`, { sheer: 0.55, rim: 'wood#3a2618' });
  for (const x of [-1.2, 0.2, 1.4]) b.box(x, 0.34, -0.72, x + 0.22, 0.4, 0.72, 'wood#a08258', { bottom: true });
  if (boatman) { person(b, { x: -2.6, y: 0.42, z: 0, ry: Math.PI / 2, outfit: 'dhoti', top: '#d8d4c8', bottom: '#cabf9e', head: 'turban', headColor: '#c8b898', h: 1.66, tail: false }); b.beam(V(-2.3, 1.55, 0.34), V(-3.8, -1.2, 0.8), 0.06, 'wood#b59a62'); }
  for (let i = 0; i < riders; i++) person(b, { x: 0.2 + i * 1.1, y: 0.05, z: 0, ry: Math.PI / 2, pose: 'sit', outfit: i % 2 ? 'sari' : 'shirt', top: i % 2 ? '#c8326a' : '#4a6a9a', bottom: '#3a5a4a', head: i % 2 ? 'odhni' : 'hair', headColor: '#d8a018', h: 1.62, seed: 20 + i });
}

function agraSigns(kit) {
  const s = (text, sub, bg, fg = '#fff6dc', w = 3.6) => kit.sign({ w, h: 0.72, lines: sub ? [{ t: text, size: 0.3 }, { t: sub, size: 0.18, weight: 600 }] : [{ t: text, size: 0.36 }], bg, fg, border: fg, lit: 0.3, wear: 0.9 });
  return {
    shops: [s('पेठा भंडार', 'AGRA PETHA', '#8a1f1f'), s('ताज मार्बल कला', 'MARBLE INLAY', '#1c4a6a'), s('साड़ी महल', 'SAREE CENTRE', '#7a1a5a'), s('मसाले · चाय', 'SPICES & TEA', '#2a5a2a'),
      s('मिठाई घर', 'SWEETS · LASSI', '#9a5a12'), s('चमड़ा जूते', 'LEATHER SHOES', '#3a2a1a')],
    petha: s('पेठा भंडार', 'ताजा अंगूरी पेठा', '#8a1f1f', '#ffe28a', 3),
    marble: s('संगमरमर कारीगर', 'PIETRA DURA WORKSHOP', '#20303a', '#f0e6d0', 3),
    chai: s('चाय', 'कुल्हड़ वाली', '#7a3a12', '#ffe9b0', 1.8),
    gate: s('ताज गंज', 'TAJ GANJ', '#10513a', '#ffffff', 3.4),
  };
}

async function agraInit(assets, kit) {
  const { parts, make, small, lod } = partsFor(kit, 'ag');
  const sg = agraSigns(kit);
  const halfRoad = 3.75;
  lod('ashoka0', (b) => ashoka(b, rng(11)), (b) => ashoka(b, rng(11), 1));
  lod('ashoka1', (b) => ashoka(b, rng(12)), (b) => ashoka(b, rng(12), 1));
  make('bouga', (b) => { const r = rng(5); tuftCloud(b, r, V(0, 0.9, 0), 1.2, 0.85, 1.2, 190, 0.24, ['leaf#d5247a', 'leaf#e8489a', 'leaf#4a7a2c', 'leaf#3e6a26'], 0.2); });
  small('mustard', (b) => flowerTuft(b, rng(8), { heads: ['leaf#f4d40a', 'leaf#ffe52a'], h: 0.95, n: 12, size: 0.085 }));
  small('marigold', (b) => flowerTuft(b, rng(9), { heads: ['leaf#f28a0a', 'leaf#f8b018'], h: 0.4, n: 14, size: 0.09 }));
  await kit.breathe();
  for (let v = 0; v < 4; v++) { make(`haveli${v}a`, (b) => haveli(b, v, sg.shops[v], rng(30 + v))); make(`haveli${v}b`, (b) => haveli(b, v, sg.shops[(v + 3) % 6], rng(40 + v))); await kit.breathe(); }
  make('village0', (b) => villageHouseIN(b, 0, rng(3)));
  make('village1', (b) => villageHouseIN(b, 1, rng(4)));
  make('dung', (b) => dungStack(b, rng(7)));
  // traffic and parked vehicles
  const flip = (fn) => (b) => b.at(0, 0, 0, Math.PI, () => fn(b));
  make('autoT', flip((b) => autoRickshaw(b)));
  make('autoT2', flip((b) => autoRickshaw(b, { body: '#1c6a3a', hood: '#e8e2c8', riders: 2 })));
  make('rickT', flip((b) => cycleRickshaw(b, { passenger: true })));
  make('tongaT', flip((b) => tonga(b)));
  make('camelT', flip((b) => camelCart(b)));
  make('auto', (b) => autoRickshaw(b, { riders: 0 }));
  await kit.breathe();

  make('chai', (b) => {
    const r = rng(1);
    b.box(-1.3, 0, -0.5, 1.3, 0.9, 0.3, 'wood#6a4428');
    b.box(-1.35, 0.9, -0.55, 1.35, 0.96, 0.36, 'metal#b9bcc0');
    turned(b, -0.5, 0.96, -0.1, [[0.14, 0], [0.19, 0.1], [0.15, 0.26], [0.06, 0.3], [0.05, 0.34]], 'metal#c8ccd0', { seg: 10 });
    tube(b, [V(-0.34, 1.08, -0.1), V(-0.2, 1.18, -0.1), V(-0.14, 1.28, -0.1)], [0.035, 0.022, 0.012], 'metal#c8ccd0', { seg: 5 });
    for (let i = 0; i < 12; i++) turned(b, 0.1 + (i % 6) * 0.17, 0.96, -0.24 + Math.floor(i / 6) * 0.22, [[0.035, 0], [0.055, 0.09]], 'paint#b8623a', { seg: 7 });
    b.cyl(-1.0, 0.96, -0.1, 0.2, 0.2, 0.12, 'metal#3a3a3c').dome(-1.0, 1.08, -0.1, 0.12, { l: 'paint', c: '#ff8a20', glow: 2.4 }, { h: 0.05, seg: 8, steps: 2 });
    person(b, { x: -0.4, z: -1.0, outfit: 'shirt', top: '#c8c2b4', bottom: '#4a4038', head: 'hair', hold: true, beard: '#1a1410', seed: 2 });
    for (const x of [-1.45, 1.45]) b.beam(V(x, 0, -1.5), V(x, 2.45, -1.5), 0.07, 'wood#5a3a22');
    b.quad(V(-1.75, 2.1, 0.8), V(1.75, 2.1, 0.8), V(1.75, 2.55, -1.6), V(-1.75, 2.55, -1.6), 'metal#8a7a68', { double: true });
    b.sign(sg.chai, 0, 2.25, 0.82, { width: 1.8 });
    // bench with two customers
    b.box(0.4, 0.4, 1.0, 2.6, 0.48, 1.4, 'wood#7a5232', { bottom: true });
    for (const x of [0.5, 2.5]) b.box(x - 0.05, 0, 1.05, x + 0.05, 0.4, 1.35, 'wood#5a3a22');
    person(b, { x: 0.9, y: -0.02, z: 1.2, pose: 'sit', outfit: 'kurta', top: '#e6ded0', bottom: '#d8d0c0', head: 'turban', headColor: '#e8d8b0', tail: false, seed: 4 });
    person(b, { x: 2.0, y: -0.02, z: 1.2, pose: 'sit', outfit: 'shirt', top: '#4a6a8a', bottom: '#2a2a32', head: 'hair', seed: 7, skin: '#8f5a3a' });
    for (let i = 0; i < 5; i++) heap(b, r, -1.1 + i * 0.5, 0.96, 0.2, ['#d8a028', '#c8701a'][i % 2], 0.1, 8, 0.045);
  });
  make('petha', (b) => {
    const r = rng(2);
    stall(b, r, { w: 2.8, goods: 'sweets', colors: ['#f4efe0', '#e8b820', '#d87820', '#c8e088', '#f4efe0'], cloth: '#a82a22', vendor: { outfit: 'kurta', top: '#f0e8d8', bottom: '#e8e0d0', head: 'topi', headColor: '#eee' , beard: '#2a2018'} });
    b.sign(sg.petha, 0, 2.9, 0.7, { width: 2.9 });
    person(b, { x: -0.8, z: 1.25, ry: Math.PI, outfit: 'sari', top: '#1f6a6a', bottom: '#e08a1a', head: 'odhni', headColor: '#e08a1a', seed: 8 });
  });
  make('marbleshop', (b) => {
    const r = rng(3);
    b.box(-2.4, -0.3, -1.6, 2.4, 0.12, 1.2, 'stone#b8a890');
    b.box(-2.4, 0.12, -1.7, 2.4, 2.9, -1.55, 'plaster#d8c8a8');
    for (let k = 0; k < 3; k++) {
      b.box(-2.2, 0.8 + k * 0.62, -1.55, 2.2, 0.86 + k * 0.62, -1.2, 'wood#6a4428');
      for (let i = 0; i < 8; i++) {
        const x = -1.9 + i * 0.54, y = 0.86 + k * 0.62;
        if ((i + k) % 3 === 0) { turned(b, x, y, -1.36, [[0.12, 0], [0.09, 0.14], [0.13, 0.26], [0.05, 0.34], [0.01, 0.4]], 'marble#f2eee6', { seg: 10 }); }
        else {
          b.at(x, y + 0.2, -1.42, 0, () => {
            ball(b, 0, 0, 0, 0.19, 0.19, 0.02, 'marble#f4f1ea', { seg: 12, rings: 4 });
            for (let p = 0; p < 6; p++) { const a = (p / 6) * TAU; ball(b, Math.cos(a) * 0.09, Math.sin(a) * 0.09, 0.022, 0.03, 0.03, 0.006, `paint${['#a8242a', '#1f6a4a', '#1a3a8a', '#d89018'][(i + k) % 4]}`, { seg: 6, rings: 3 }); }
          });
        }
      }
    }
    // the craftsman at work on a table top, seated on the floor
    turned(b, 0.2, 0.12, 0.2, [[0.55, 0], [0.55, 0.22], [0.5, 0.24]], 'marble#f4f1ea', { seg: 20 });
    for (let i = 0; i < 40; i++) { const a = (i / 40) * TAU, rr = i % 2 ? 0.36 : 0.22; ball(b, 0.2 + Math.cos(a) * rr, 0.365, 0.2 + Math.sin(a) * rr, 0.028, 0.008, 0.028, `paint${['#a8242a', '#1f6a4a', '#1a3a8a', '#d89018'][i % 4]}`, { seg: 6, rings: 3 }); }
    person(b, { x: -0.65, y: 0.12, z: 0.1, ry: 1.3, pose: 'ground', outfit: 'kurta', top: '#e8e2d0', bottom: '#d8d0bc', head: 'topi', headColor: '#eee', beard: '#8a8a86', seed: 3 });
    person(b, { x: 1.15, y: 0.12, z: -0.3, ry: -1.2, pose: 'ground', outfit: 'shirt', top: '#5a7a9a', bottom: '#3a3a44', head: 'hair', seed: 9 });
    b.sign(sg.marble, 0, 3.3, -1.5, { width: 3.2 });
    awning(b, -2.6, 2.6, 2.9, -1.55, 1.9, 'fabric#c8a060', { drop: 0.35 });
  });
  make('saree', (b) => {
    const r = rng(4), silks = ['#c8246a', '#e88a12', '#14807a', '#6a2a9a', '#c22a22', '#e8c020', '#1f4aa0'];
    stall(b, r, { w: 2.6, goods: 'cloth', colors: silks, cloth: '#2a4a8a', vendor: { pose: 'stand', outfit: 'kurta', top: '#c8d0d8', bottom: '#e8e2d0', head: 'hair' } });
    // lengths of silk hung from a bamboo pole
    b.beam(V(-2.6, 2.4, -0.2), V(-1.45, 2.4, -0.2), 0.05, 'wood#a98a52').beam(V(-2.55, 0, -0.2), V(-2.55, 2.4, -0.2), 0.05, 'wood#a98a52');
    for (let i = 0; i < 4; i++) b.quad(V(-2.55 + i * 0.28, 0.5, -0.2 + (i % 2) * 0.03), V(-2.3 + i * 0.28, 0.5, -0.2 + (i % 2) * 0.03), V(-2.3 + i * 0.28, 2.38, -0.2), V(-2.55 + i * 0.28, 2.38, -0.2), `fabric${silks[i]}`, { double: true });
    person(b, { x: 0.3, z: 1.3, ry: Math.PI + 0.3, outfit: 'sari', top: '#6a2a7a', bottom: '#c8246a', head: 'odhni', headColor: '#c8246a', seed: 6 });
    person(b, { x: 0.95, z: 1.2, ry: Math.PI - 0.3, outfit: 'sari', top: '#c8a018', bottom: '#14807a', head: 'hair', seed: 11 });
  });
  make('spice', (b) => {
    const r = rng(5);
    stall(b, r, { w: 2.6, goods: 'spice', colors: ['#c22a1a', '#e8a81a', '#8a5a1a', '#5a6a2a', '#d8661a', '#e8d8b0'], cloth: '#3a6a3a', vendor: { outfit: 'kurta', top: '#8a9ab0', bottom: '#e0d8c8', head: 'turban', headColor: '#2a5a8a', beard: '#3a2a20' } });
    for (let i = 0; i < 5; i++) sack(b, r, -1.3 + i * 0.66, 0, 0.82, ['#c22a1a', '#e8a81a', '#a86a1a', '#6a7a2a', '#d8661a'][i], 0.24);
  });
  make('flowers', (b) => {
    const r = rng(6);
    stall(b, r, { w: 2.4, goods: 'flowers', colors: ['#f08a0a', '#f8c018', '#d8243a', '#f4f0e4'], cloth: '#6a2a6a', vendor: { outfit: 'sari', top: '#1a6a4a', bottom: '#c22a3a', head: 'odhni', headColor: '#c22a3a' } });
    // marigold garlands hanging from a pole
    b.beam(V(-1.5, 2.15, 0.45), V(1.5, 2.15, 0.45), 0.05, 'wood#a98a52');
    for (let i = 0; i < 13; i++) {
      const x = -1.36 + i * 0.226, n = 10 + (i % 3) * 3;
      for (let k = 0; k < n; k++) ball(b, x + Math.sin(k) * 0.012, 2.1 - k * 0.075, 0.47, 0.052, 0.045, 0.052, `leaf${i % 4 === 3 ? '#f4f0e4' : k % 7 === 6 ? '#d8243a' : i % 2 ? '#f8b012' : '#f07a0a'}`, { seg: 6, rings: 3 });
    }
    for (let i = 0; i < 4; i++) { turned(b, -1.2 + i * 0.8, 0, 0.9, [[0.2, 0], [0.3, 0.3], [0.33, 0.32]], 'thatch#b89058', { seg: 12 }); heap(b, r, -1.2 + i * 0.8, 0.24, 0.9, ['#f08a0a', '#f8c018', '#d8243a', '#f07a0a'][i], 0.27, 34, 0.055); }
  });
  make('pots', (b) => {
    const r = rng(7);
    for (let k = 0; k < 4; k++) for (let i = 0; i < 9 - k * 2; i++) pot(b, -2 + i * 0.5 + k * 0.5, k * 0.37, r() * 0.1 - k * 0.04, 1, ['#a5532e', '#b8623a', '#9a4a2a'][(r() * 3) | 0]);
    for (let i = 0; i < 6; i++) pot(b, -1.8 + i * 0.66 + r() * 0.2, 0, 0.7, 0.75 + r() * 0.5, '#a5532e');
    person(b, { x: 2.3, z: 0.4, ry: -0.7, pose: 'ground', outfit: 'sari', top: '#c22a6a', bottom: '#2a5a9a', head: 'odhni', headColor: '#2a5a9a', seed: 12 });
    person(b, { x: -2.6, z: 0.6, ry: 0.6, outfit: 'kurta', top: '#d8c8a8', bottom: '#d8d0bc', head: 'turban', headColor: '#d85a1a', load: 'pot', seed: 5 });
  });
  make('sugar', (b) => {
    cartBody(b, { wheelR: 0.45, bed: 'paint#1f6a5a', rail: false });
    b.box(-0.5, 0.6, -0.85, 0.5, 1.05, 0.5, 'paint#c8442a');
    wheel(b, -0.2, 1.45, -0.2, 0.42, { tyre: 'metal#c8a830', rim: 'metal#c8a830', spokes: 6, w: 0.07 });
    b.cyl(0.25, 1.05, -0.2, 0.14, 0.14, 0.45, 'metal#b8bcc0');
    for (let i = 0; i < 4; i++) turned(b, -0.35 + i * 0.22, 1.05, 0.34, [[0.05, 0], [0.065, 0.16]], 'glass#c8d880', { seg: 8 });
    for (let i = 0; i < 22; i++) { const x = 0.62 + (i % 4) * 0.06, z = -0.8 + i * 0.045; b.beam(V(x + 0.2, 0, z), V(x - 0.12, 2.1 + (i % 3) * 0.12, z - 0.05), 0.04, i % 2 ? 'leaf#9a8a3a' : 'leaf#b8a448'); }
    person(b, { x: -0.25, z: -1.35, outfit: 'shirt', top: '#e8dcc0', bottom: '#5a5048', head: 'turban', headColor: '#2a7a5a', tail: false, hold: true });
    person(b, { x: 0.2, z: 1.3, ry: Math.PI, outfit: 'shirt', top: '#a83a2a', bottom: '#2a2a34', head: 'hair', seed: 13 });
    b.beam(V(-0.75, 0, -0.7), V(-0.75, 2.3, -0.7), 0.05, 'metal#777').beam(V(0.75, 0, 0.6), V(0.75, 2.3, 0.6), 0.05, 'metal#777');
    b.quad(V(-1, 2.3, 0.75), V(1, 2.3, 0.75), V(1, 2.5, -0.9), V(-1, 2.5, -0.9), 'fabric#d8a020', { double: true });
  });
  make('barber', (b) => {
    const r = rng(8);
    tube(b, [V(0, -0.2, -1), V(0.1, 1.6, -1.05), V(-0.15, 3.0, -0.9)], [0.34, 0.26, 0.2], 'bark#7a6a54', { seg: 9 });
    for (const q of [V(-1.8, 4.4, -0.6), V(1.6, 4.8, -1.2), V(0.1, 5.6, -0.3)]) { tube(b, [V(-0.1, 2.9, -0.95), q.clone().multiplyScalar(0.6).setY(3.9), q], [0.16, 0.09, 0.03], 'bark#7a6a54', { seg: 5 }); tuftCloud(b, r, q, 1.8, 1.1, 1.8, 170, 0.34, ['leaf#4a7a2a', 'leaf#5e8a32', 'leaf#3d6a24'], 0.4); }
    b.box(-0.3, 1.25, -0.72, 0.3, 2.0, -0.68, 'glass#a8c4d4'); b.box(-0.36, 1.2, -0.74, 0.36, 2.06, -0.71, 'wood#6a3a22');
    b.box(-0.3, 0.45, 0.1, 0.3, 0.52, 0.65, 'wood#8a2a22', { bottom: true }).box(-0.3, 0.52, 0.62, 0.3, 1.2, 0.68, 'wood#8a2a22');
    for (const x of [-0.26, 0.26]) for (const z of [0.14, 0.62]) b.beam(V(x, 0, z), V(x, 0.45, z), 0.05, 'wood#5a3a22');
    person(b, { x: 0, y: 0.04, z: 0.4, ry: Math.PI, pose: 'sit', outfit: 'shirt', top: '#e8ecf0', bottom: '#4a4038', head: 'hair', seed: 14 });
    person(b, { x: 0.55, z: 0.55, ry: -1.9, outfit: 'shirt', top: '#5a8a8a', bottom: '#33302c', head: 'hair', hold: true, seed: 15, beard: '#1a1410' });
  });
  make('souvenir', (b) => {
    const r = rng(9);
    stall(b, r, { w: 2.4, goods: 'pots', colors: ['#f0ece0', '#c8b898', '#2a5a7a'], cloth: '#8a5a2a', vendor: { outfit: 'shirt', top: '#3a7a9a', bottom: '#2a2a34', head: 'cap', headColor: '#d8d0c0' } });
    for (let i = 0; i < 3; i++) turned(b, -0.8 + i * 0.8, 0.88, 0.3, [[0.14, 0], [0.11, 0.1], [0.14, 0.2], [0.05, 0.28], [0.005, 0.36]], 'marble#f4f1ea', { seg: 10 });
    person(b, { x: -0.3, z: 1.3, ry: Math.PI, outfit: 'shirt', top: '#d8d4cc', bottom: '#8a7a5a', head: 'cap', headColor: '#b84a3a', skin: '#d8ac8c', load: 'sack', seed: 16 });
    person(b, { x: 0.5, z: 1.25, ry: Math.PI + 0.2, outfit: 'shirt', top: '#c86a8a', bottom: '#3a3a4a', head: 'hair', bun: true, skin: '#e0b898', seed: 17 });
  });
  make('autostand', (b) => {
    for (const [x, ry] of [[-3.3, 0.25], [0, -0.1], [3.2, 0.15]]) b.at(x, 0, 0, ry, () => autoRickshaw(b, { riders: 0, driver: x === 0 }));
    person(b, { x: -1.7, z: 1.3, ry: 0.5, outfit: 'shirt', top: '#8a7a4a', bottom: '#3a3630', head: 'hair', seed: 18 });
    person(b, { x: 1.6, z: 1.5, ry: -0.8, outfit: 'kurta', top: '#d8d0c0', bottom: '#d8d0c0', head: 'turban', headColor: '#c8c0a8', tail: false, seed: 19 });
  });
  make('rickrow', (b) => { for (let i = 0; i < 3; i++) b.at(-2.8 + i * 2.6, 0, 0, 0.2 + i * 0.1, () => cycleRickshaw(b, { rider: i === 1, hood: ['#b0322a', '#1f5a8a', '#2a7a4a'][i] })); person(b, { x: 3.9, z: 0.8, ry: -1.2, pose: 'ground', outfit: 'dhoti', top: '#cfc6b0', bottom: '#e0dac8', head: 'turban', headColor: '#b8381e', tail: false, seed: 21 }); });
  make('tongastand', (b) => { b.at(-2.4, 0, 0, -0.15, () => tonga(b, { seed: 22 })); for (let i = 0; i < 2; i++) person(b, { x: 0.6 + i * 0.9, z: 0.6, ry: -1.3 - i, outfit: i ? 'shirt' : 'kurta', top: i ? '#4a5a7a' : '#e8e0d0', bottom: '#3a3630', head: i ? 'hair' : 'turban', headColor: '#d8b040', seed: 23 + i }); for (let i = 0; i < 60; i++) { const r = rng(i + 3); leaf(b, V(1.6 + r() * 0.8, 0.02, -1.6 + r()), V(r() - 0.5, r() * 0.4, r() - 0.5).multiplyScalar(0.3), 0.05, 'leaf#8aa040'); } });
  make('camelstand', (b) => { b.at(0, 0, 0, Math.PI / 2, () => camelCart(b, { seed: 31 })); person(b, { x: 2.0, z: 1.4, ry: -0.5, outfit: 'kurta', top: '#e0d8c4', bottom: '#d0c8b0', head: 'turban', headColor: '#c8341e', load: 'sack', seed: 32 }); });
  make('cows', (b) => {
    beast(b, 'cow', { x: -0.6, z: 0, ry: 1.2, pose: 'lie', coat: '#e4ded2', seed: 1 });
    beast(b, 'cow', { x: 2.0, z: -0.4, ry: -0.7, coat: '#c9bba6', seed: 2 });
    beast(b, 'cow', { x: -3.0, z: -0.9, ry: 2.3, coat: '#8a6a50', s: 0.62, seed: 3 });
    heap(b, rng(3), 1.6, 0, 0.9, '#7a9a34', 0.45, 40, 0.05);
  });
  make('monkeys', (b) => {
    b.box(-6, -1, -0.22, 6, 1.5, 0.22, 'brick#b87a5e').box(-6.1, 1.5, -0.3, 6.1, 1.64, 0.3, 'stone#c9b49a');
    for (const [x, ry, s] of [[-3.6, 0.4, 1], [-2.9, -0.8, 0.62], [0.4, 0.1, 1.05], [3.3, 2.6, 0.95], [4.6, -0.3, 0.8]]) monkey(b, { x, y: 1.64, ry, s: s * 1.15 });
    person(b, { x: 1.9, z: 1.1, ry: 3.6, outfit: 'shirt', top: '#8a3a5a', bottom: '#2a3040', head: 'hair', load: 'sack', seed: 26 });
  });
  make('townGate', (b) => townGate(b, sg.gate, halfRoad + 1.8));
  await kit.breathe();

  make('wall', (b) => {
    // red sandstone enclosure with blind arches, 16 m long
    b.box(-8, -1.5, -0.8, 8, 4.2, 0, 'stone#b25039');
    for (let i = 0; i < 4; i++) archBay(b, { x0: -8 + i * 4, x1: -4 + i * 4, y0: 0, y1: 4.2, z: 0.3, depth: 0.3, wall: 'stone#b25039', fill: 'stone#8c3a2a', trim: 'marble#e8e0d0', trimW: 0.11, sill: 0.5, w: 2.6, apex: 3.6 });
    b.box(-8, 4.2, -0.85, 8, 4.45, 0.42, 'marble#e8e0d0');
    parapet(b, -8, 8, 4.45, 0.2, { mat: 'stone#b25039', trim: 'marble#e8e0d0', h: 0.8, step: 0.9 });
    chhatri(b, -8, 4.45, -0.25, { r: 0.85, h: 1.2, stone: 'stone#b25039', domeMat: 'marble#efe9de', seg: 10 });
  });
  make('darwaza', darwaza);
  make('mosque', (b) => mughalMosque(b, 22));
  make('taj', tajMahal);
  await kit.breathe();
  make('charbagh', (b) => charbagh(b, rng(33)));
  make('gardeners', (b) => {
    const r = rng(34);
    charbagh(b, r);
    for (const [x, z, ry] of [[-9, 0, 0.6], [6, 3, -1.8]]) person(b, { x, z, ry, pose: 'bend', outfit: 'kurta', top: '#8a6a4a', bottom: '#d0c8b0', head: 'turban', headColor: '#c8b888', tail: false, seed: 35 });
    person(b, { x: 0.9, z: 8, ry: 3, outfit: 'sari', top: '#1a5a7a', bottom: '#d8781a', head: 'odhni', headColor: '#d8781a', seed: 36 });
  });
  make('boat', (b) => countryBoat(b));
  make('boat2', (b) => countryBoat(b, { riders: 2, hull: '#2a5a6a' }));
  make('dhobi', (b) => {
    const r = rng(41);
    for (const [x, z, ry] of [[-5, 0, 0.2], [-1, 0.6, -0.4], [3.4, -0.2, 0.5]]) {
      b.box(x - 0.45, -0.4, z + 0.45, x + 0.45, 0.3, z + 1.1, 'stone#8a8074');
      person(b, { x, z: z - 0.1, ry: ry * 0.3, pose: 'bend', outfit: 'dhoti', top: ['#e8e2d4', '#5a7a8a', '#d8c8a8'][(r() * 3) | 0], bottom: '#e0dac8', head: 'turban', headColor: '#d8d0b8', tail: false, seed: 42 + x });
      b.beam(V(x - 0.1, 0.55, z + 0.3), V(x + 0.3, 0.35, z + 0.9), 0.1, `fabric${['#c22a5a', '#2a7ab0', '#e0a018'][(r() * 3) | 0]}`);
    }
    // washed cloth spread on the sand to dry
    const cloth = ['#c2244a', '#f2ede0', '#1f7aa8', '#e8a81a', '#f2ede0', '#3a8a5a', '#8a2a8a'];
    for (let i = 0; i < 14; i++) {
      const x = -7 + (i % 7) * 2.2 + r() * 0.3, z = -3.6 - Math.floor(i / 7) * 2.6 - r() * 0.3;
      grid(b, 4, 3, (u, v) => V(x + u * 0.42, 0.04 + 0.04 * noise(u + i, v), z + v * 0.62), `fabric${cloth[(i * 3) % 7]}`, { flip: true });
    }
    for (let i = 0; i < 6; i++) ball(b, 5.6 + r(), 0.22, -1 + r() * 2, 0.34, 0.24, 0.34, `fabric${cloth[i]}`);
    person(b, { x: 5.2, z: -1.8, ry: -1, outfit: 'sari', top: '#6a2a7a', bottom: '#2a8a6a', head: 'odhni', headColor: '#2a8a6a', load: 'sack', seed: 44 });
  });
  make('buffalo', (b) => {
    beast(b, 'buffalo', { x: 0, ry: 0.4, seed: 5 });
    beast(b, 'buffalo', { x: 3.4, z: 2.0, ry: -0.9, seed: 6, s: 0.94 });
    beast(b, 'buffalo', { x: -3.6, z: -1.4, ry: 2.4, seed: 7 });
    beast(b, 'buffalo', { x: 1.2, z: -3.4, ry: 1.7, s: 0.66, seed: 8 });
    person(b, { x: -1.5, y: 0.45, z: 1.4, ry: 0.7, outfit: 'dhoti', top: '#e0d8c4', bottom: '#d8d0b8', head: 'turban', headColor: '#d84a1a', h: 1.64, seed: 45 });
    b.beam(V(-1.15, 1.45, 1.7), V(-0.5, 2.5, 2.4), 0.04, 'wood#a98a52');
  });
  make('peacocks', (b) => {
    peacock(b, { x: 0, ry: 0.3, fan: true, seed: 4 });
    peacock(b, { x: 2.4, z: 0.8, ry: -1.7, seed: 5 });
    peacock(b, { x: -2.1, z: -0.7, ry: 2.4, seed: 6 });
    const r = rng(46);
    for (let i = 0; i < 16; i++) { const x = (r() - 0.5) * 7, z = (r() - 0.5) * 4 - 1.5; tuftCloud(b, r, V(x, 0.25, z), 0.4, 0.3, 0.4, 14, 0.24, ['leaf#4a7a2a', 'leaf#6a8a32']); }
  });
  make('farmers', (b) => {
    for (const [x, z, ry, c] of [[0, 0, 0.3, '#d82a5a'], [3.1, -1.2, -0.6, '#e8921a'], [-3.4, -0.6, 1.0, '#1a8a7a']]) {
      person(b, { x, z, ry, pose: 'bend', outfit: 'sari', top: c, bottom: c, head: 'odhni', headColor: c, border: '#e8c040', seed: 47 + x });
    }
    person(b, { x: 1.4, z: 0.9, ry: 1.9, outfit: 'sari', top: '#6a2a8a', bottom: '#c2242a', head: 'odhni', headColor: '#c2242a', load: 'basket', goods: ['#e8c81a', '#8aa028'], seed: 48 });
  });
  make('bullock', (b) => bullockCart(b));
  make('handpump', (b) => {
    const r = rng(50);
    b.box(-1.1, -0.5, -0.9, 1.1, 0.14, 0.9, 'concrete#a89a88');
    turned(b, 0, 0.14, 0, [[0.11, 0], [0.09, 0.9], [0.13, 0.95], [0.1, 1.1]], 'metal#3a5a4a', { seg: 9 });
    b.beam(V(0, 1.15, 0), V(0.75, 1.45, 0), 0.05, 'metal#3a5a4a').beam(V(0, 0.85, 0), V(-0.34, 0.8, 0), 0.07, 'metal#3a5a4a');
    person(b, { x: 0.95, z: 0, ry: -HALF_PI, outfit: 'sari', top: '#1a6a8a', bottom: '#d8342a', head: 'odhni', headColor: '#d8342a', hold: true, seed: 51 });
    pot(b, -0.45, 0.14, 0, 1.2, '#c8a050');
    person(b, { x: -1.9, z: 0.9, ry: -0.5, pose: 'walk', outfit: 'sari', top: '#c8781a', bottom: '#2a6a4a', head: 'odhni', headColor: '#c8781a', load: 'pot', pot: '#b8623a', seed: 52 });
    for (let i = 0; i < 3; i++) pot(b, 1.6 + i * 0.4, 0, -0.8 + r() * 0.3, 1, '#b8623a');
  });

  const wire = (f, s) => {
    const d = f.half + 2.1, y = f.roadY(s) + 5.6 + f.rnd() * 1.2;
    f.cable([s, -d, y], [s + (f.rnd() - 0.5) * 10, d, y + (f.rnd() - 0.5)], { sag: 0.5, radius: 0.012 });
    f.cable([s + 2, -d, y - 0.4], [s + 16, -d, y - 0.2], { sag: 0.3, radius: 0.012 });
    f.cable([s + 5, d, y - 0.6], [s + 19, d, y - 0.3], { sag: 0.3, radius: 0.012 });
  };

  const populate = (f) => {
    for (let s = f.s0; s < f.s0 + f.length; s += 1) {
      const seg = f.segmentAt(s), id = seg.id, pave = f.half + seg.pavement;
      if (id === 'fatehabad' && s % 9 === 4) for (const side of [-1, 1]) if (f.free(s, side * (f.half + 1.4), 0.6)) f.put(`ag_ashoka${(s / 9) & 1}`, s, side * (f.half + 1.5), { y: f.roadY(s) - 0.05, rot: f.rnd() * 6, scale: 0.72 + f.rnd() * 0.16 });
      if (id === 'fatehabad' && s % 3 === 0) f.put('ag_marigold', s, (s % 2 ? -1 : 1) * (f.half + 2.4), { y: f.roadY(s) - 0.05, rot: f.rnd() * 6, scale: 0.8 });
      if (id === 'tajganj' && s % 8 === 2) {
        for (const side of [-1, 1]) {
          const v = (f.rnd() * 4) | 0, width = [7.4, 6.6, 7.8, 6.2][v], d = side * (pave + 3.6);
          if (!f.free(s, d, 3.6)) continue;
          f.put(`ag_haveli${v}${f.rnd() < 0.5 ? 'a' : 'b'}`, s, d, { face: 'road', y: f.roadY(s) - 0.05, scale: [8.05 / width, 0.9 + f.rnd() * 0.2, 1] });
          f.reserve(s - 4, s + 4, d - 4, d + 4);
          if (f.rnd() < 0.4) f.put(`ag_haveli${(v + 1) % 4}a`, s + 3, side * (pave + 13 + f.rnd() * 3), { face: 'road', y: f.roadY(s) - 0.3, scale: [1, 1.15 + f.rnd() * 0.25, 1] });
        }
      }
      if (id === 'tajganj' && s % 17 === 5) wire(f, s);
      if (id === 'gate' && s % 16 === 8 && f.free(s, f.half + 13, 8)) f.put('ag_wall', s, f.half + 13, { face: 'road', y: f.roadY(s) - 0.2 });
      if (id === 'yamuna' && s % 36 === 18 && f.free(s, f.half + 19, 12)) f.put('ag_charbagh', s, f.half + 17, { face: 'road', y: f.roadY(s) - 0.35 });
      if (id === 'yamuna' && s % 36 === 0 && f.rnd() < 0.8) f.put('ag_wall', s, f.half + 36, { face: 'road', y: f.roadY(s) - 0.3, scale: [1.6, 0.7, 1] });
      if (id === 'village' && s % 46 === 10) {
        const side = f.rnd() < 0.5 ? -1 : 1, d = side * (f.half + 13 + f.rnd() * 6);
        if (f.free(s, d, 7)) { f.put(`ag_village${f.rnd() < 0.5 ? 0 : 1}`, s, d, { face: 'road', y: f.groundY(s, d) }); f.reserve(s - 6, s + 6, d - 7, d + 7); }
        const d2 = -side * (f.half + 8 + f.rnd() * 5);
        if (f.free(s + 9, d2, 2)) f.put('ag_dung', s + 9, d2, { y: f.groundY(s + 9, d2), rot: f.rnd() * 6, scale: 0.8 + f.rnd() * 0.3 });
      }
    }
  };

  const place = (name, dist, { dz = 0, face = 'road', y = 0, rot = 0, side } = {}) => (f) => {
    const s = f.at + dz, d = side ? side * (f.half + dist) : dist;
    f.put(`ag_${name}`, s, d, { face, rot, y: f.roadY(s) - 0.06 + y });
  };
  const bobbers = (f, list) => {
    const meshes = list.map(([name, ds, d, rot]) => {
      const p = parts[`ag_${name}`], m = shadowed(new THREE.Mesh(p.geometry, p.material));
      f.add(m, f.at + ds, d, { y: f.level - 0.08 });
      m.rotation.y = rot;
      return m;
    });
    return { update: ({ t }) => meshes.forEach((m, i) => { m.position.y = f.level - 0.1 + 0.05 * Math.sin(t * 1.1 + i * 2.3); m.rotation.z = 0.02 * Math.sin(t * 0.8 + i); }) };
  };

  const events = {
    chai: place('chai', 3.2, { side: -1 }),
    autostand: place('autostand', 3.4, { side: 1 }),
    cows: place('cows', 3.6, { side: -1 }),
    sugar: place('sugar', 2.6, { side: 1 }),
    tonga: (f) => place('tongastand', 3.0, { side: -1, face: 'along' })(f),
    monkeys: place('monkeys', 3.2, { side: 1 }),
    gatearch: (f) => { f.put('ag_townGate', f.at, 0, { y: f.roadY(f.at) - 0.05, rot: f.heading(f.at) }); },
    petha: place('petha', 2.9, { side: -1 }),
    marble: place('marbleshop', 3.3, { side: 1 }),
    saree: place('saree', 2.9, { side: -1 }),
    spice: place('spice', 2.9, { side: 1 }),
    cyclerick: place('rickrow', 3.0, { side: -1 }),
    flowers: place('flowers', 2.9, { side: 1 }),
    barber: place('barber', 3.2, { side: -1 }),
    pots: place('pots', 3.2, { side: 1 }),
    darwaza(f) {
      f.put('ag_darwaza', f.at, f.half + 34, { face: 'road', y: f.roadY(f.at) - 0.1 });
      for (let i = 0; i < 6; i++) f.put('ag_wall', f.at + (i < 3 ? -40 - i * 16 : 40 + (i - 3) * 16), f.half + 34, { face: 'road', y: f.roadY(f.at) - 0.2 });
      // water channel and lawns before the gate
      f.build((b) => {
        b.box(-3, -0.4, 0, 3, 0.1, 24, 'stone#d8c6ae').box(-1.2, 0.09, 0, 1.2, 0.13, 23, 'glass#5a8ab0');
        for (const x of [-14, 14]) b.box(x - 8, -0.4, 2, x + 8, 0.06, 22, 'leaf#5a8a34');
      }, f.at, f.half + 30, { face: 'road', y: f.roadY(f.at) - 0.05 });
    },
    souvenir: place('souvenir', 2.9, { side: -1 }),
    camelcart: place('camelstand', 3.4, { side: -1 }),
    mosque(f) { f.put('ag_mosque', f.at, f.half + 36, { face: 'road', y: f.roadY(f.at) - 0.3 }); },
    dhobi(f) { f.put('ag_dhobi', f.at, -(f.half + 8.6), { face: 'road', y: f.level + 0.45 }); },
    buffalo(f) { f.put('ag_buffalo', f.at, -(f.half + 17), { y: f.level - 0.75, rot: f.heading(f.at) + 0.6 }); },
    mehtab: (f) => { f.put('ag_gardeners', f.at, f.half + 17, { face: 'road', y: f.roadY(f.at) - 0.35 }); },
    boats(f) { return bobbers(f, [['boat', 0, -(f.half + 24), 1.4], ['boat2', 34, -(f.half + 52), -1.7], ['boat', 66, -(f.half + 38), 1.9]]); },
    taj(f) {
      const d = -(f.half + 232), s = f.at + 130;
      f.put('ag_taj', s, d, { face: 'road', y: f.level + 0.6 });
      return bobbers(f, [['boat', 40, -(f.half + 60), 1.55], ['boat2', 150, -(f.half + 120), -1.5], ['boat', 210, -(f.half + 34), 1.7]]);
    },
    peacocks: place('peacocks', 6.5, { side: 1 }),
    mustard(f) {
      for (let s = f.at - 8; s < f.at + 70; s += 1.25) for (let k = 0; k < 9; k++) {
        const d = f.half + 4.5 + k * 1.35 + f.rnd() * 0.5;
        f.put('ag_mustard', s + f.rnd() * 0.6, d, { rot: f.rnd() * 6, scale: 0.85 + f.rnd() * 0.3, y: f.groundY(s, d) });
      }
      place('farmers', 6.5, { side: 1, dz: 24 })(f);
    },
    dung(f) { for (let i = 0; i < 4; i++) f.put('ag_dung', f.at + i * 3.6 + f.rnd(), -(f.half + 4.5 + (i % 2) * 2), { y: f.roadY(f.at) - 0.2, rot: f.rnd() * 6, scale: 0.75 + f.rnd() * 0.35 }); f.put('ag_village1', f.at + 7, -(f.half + 13), { face: 'road', y: f.roadY(f.at) - 0.2 }); },
    bullock: place('bullock', 2.8, { side: 1, face: 'along' }),
    handpump: place('handpump', 3.4, { side: -1 }),
  };

  return {
    parts, populate, events,
    backdrop(b) {
      // the flat Gangetic plain: a hazy line of trees and the low roofs of the city
      b.range({ r0: 1000, r1: 1250, na: 900, nr: 6, height: (x, z, th, t) => b.crest(t, x, z) * (8 + 9 * Math.abs(b.noise(x / 24, z / 24)) + 6 * b.fbm(x / 150, z / 150)) },
        { rock: '#4a5a3a', veg: '#34502c', vegLine: 100, vegAmt: 1, haze: 0.55, bump: 0.2, mist: 0.6 }, -22);
      b.range({ r0: 1500, r1: 1900, na: 600, nr: 8, height: (x, z, th, t) => b.crest(t, x, z) * (14 + 16 * Math.max(0, b.fbm(x / 260, z / 260) + 0.3)) },
        { rock: '#6a6a5a', veg: '#4a5a48', vegLine: 100, vegAmt: 1, haze: 0.75, bump: 0.2, mist: 0.7 }, -30);
      b.skyline({ seed: 5, count: 190, height: [6, 17], width: [10, 24], colours: ['#c9a488', '#d8c4a8', '#b98a70', '#e0d0b8'], haze: 0.68, near: 900, depth: 500, spread: 2.4 });
    },
    setNight() {},
  };
}

const AGRA = {
  id: 'in-agra', country: 'Ấn Độ', name: 'Agra', flag: '🇮🇳', continent: 'asia', leftHand: true,
  blurb: 'Taj Mahal soi bóng sông Yamuna, chợ Taj Ganj và cổng đá sa thạch đỏ',
  kind: ['city', 'river', 'monument', 'countryside'], season: 'winter',
  road: { lanes: 2, laneWidth: 3.25, shoulder: 0.5, surface: 'asphalt', bend: 0.3, markings: { centre: 'dashed-white', edge: 'white' }, height: (s) => 5.2 + 0.4 * Math.sin(s / 190) },
  water: { level: 0, color: '#6e745a', mix: 0.55, waves: 0.14 },
  times: { dawn: 5, sunset: 3, day: 2, night: 1 },
  weather: { clear: 5, overcast: 2, rain: 1, storm: 0, snow: 0, fog: 3 },
  air: { tint: '#dcbcae', mix: 0.16, near: 150, far: 1300 },
  life: [],
  traffic: {
    density: 0.85,
    mix: { scooter: 5, moto: 6, hatch: 3, sedan: 1, suv: 1, bus: 0.7, boxtruck: 0.4, bicycle: 3, minivan: 0.4 },
    local: [
      { id: 'auto', part: 'ag_autoT', kmh: 32, share: 1.8, reason: 'Xe tuk-tuk ba bánh là phương tiện đặc trưng của Agra' },
      { id: 'auto2', part: 'ag_autoT2', kmh: 30, share: 1.2, reason: 'Xe tuk-tuk chở khách' },
      { id: 'rickshaw', part: 'ag_rickT', kmh: 11, share: 1, lane: 'edge', reason: 'Xích lô đạp chở khách quanh Taj Ganj' },
      { id: 'tonga', part: 'ag_tongaT', kmh: 12, share: 0.5, lane: 'edge', reason: 'Xe ngựa tonga vẫn chạy ở Agra' },
      { id: 'camel', part: 'ag_camelT', kmh: 6, share: 0.35, lane: 'edge', reason: 'Xe lạc đà kéo hàng ở Uttar Pradesh và Rajasthan' },
    ],
  },
  people: { density: 0.9, dress: ['sari', 'salwar kameez', 'kurta pyjama', 'dhoti', 'khăn turban', 'áo len mùa đông'], activities: ['bán trà chai', 'đạp xích lô', 'khảm đá cẩm thạch', 'giặt đồ bên sông', 'gặt cải', 'đội bình nước'] },
  signs: { style: 'vienna', lang: 'hi', name: 'AGRA', alt: 'आगरा', board: { bg: '#10513a' } },
  authentic: {
    birds: 'Vẹt cổ hồng (rose-ringed parakeet) bay từng đàn ở Agra',
    chai: 'Quầy trà chai đun bếp, uống bằng ly đất kulhad',
    autostand: 'Bến tuk-tuk xanh vàng chạy khí CNG của Agra',
    cows: 'Bò zebu nằm nghỉ ven đường, hình ảnh quen thuộc ở Bắc Ấn',
    sugar: 'Xe nép mía mùa đông vụ thu hoạch mía Uttar Pradesh',
    tonga: 'Xe ngựa tonga chở khách quanh khu Taj',
    monkeys: 'Khỉ macaque rhesus sống khắp phố Agra',
    gatearch: 'Cổng vòm vào khu phố cổ Taj Ganj bằng sa thạch đỏ',
    petha: 'Petha (bí đao tẩm đường) là đặc sản nổi tiếng nhất Agra',
    marble: 'Nghề khảm đá parchin kari có từ thời xây Taj Mahal, thợ Agra còn giữ',
    saree: 'Sạp sari lụa ở chợ Taj Ganj',
    spice: 'Sạp gia vị masala ở chợ Ấn Độ',
    cyclerick: 'Xích lô đạp đưa khách vào khu cấm xe quanh Taj',
    flowers: 'Vòng hoa cúc vạn thọ dùng trong lễ cúng và cưới hỏi',
    barber: 'Thợ cắt tóc vỉa hè dưới bóng cây neem',
    pots: 'Nồi đất matka giữ mát nước, thợ gốm bán ven đường',
    darwaza: 'Darwaza-i-Rauza, đại môn sa thạch đỏ dẫn vào vườn Taj Mahal',
    souvenir: 'Đồ lưu niệm đá cẩm thạch bán quanh cổng Taj',
    camelcart: 'Xe lạc đà kéo hàng phổ biến ở vùng Agra',
    mosque: 'Thánh đường sa thạch đỏ mái vòm trắng kiểu Mughal',
    dhobi: 'Thợ giặt dhobi giặt và phơi đồ trên bãi sông Yamuna',
    buffalo: 'Trâu nước đầm mình dưới sông Yamuna gần Taj Mahal',
    mehtab: 'Mehtab Bagh, vườn charbagh Mughal ngắm Taj từ bờ bắc sông Yamuna',
    boats: 'Thuyền gỗ chèo sào trên sông Yamuna',
    taj: 'Taj Mahal nhìn qua sông Yamuna, đúng góc ngắm nổi tiếng từ bờ bắc; ban đêm không chiếu đèn',
    peacocks: 'Công xanh Ấn Độ sống trong vườn và đồng quanh Agra',
    mustard: 'Ruộng cải vàng nở rộ mùa đông ở Bắc Ấn, phụ nữ gặt tỉa',
    dung: 'Bánh phân bò phơi và chất thành đống (bitaura) làm chất đốt ở làng Bắc Ấn',
    bullock: 'Xe bò kéo rơm ở làng quê Uttar Pradesh',
    handpump: 'Giếng bơm tay và phụ nữ đội bình nước ở làng',
  },
  route: {
    length: 6200, limit: 45,
    zones: [{ from: 0, limit: 45 }, { from: 1150, limit: 30 }, { from: 2450, limit: 35 }, { from: 3400, limit: 40 }, { from: 5350, limit: 45 }],
    blend: 90,
    segments: [
      { at: 0, id: 'fatehabad', name: 'Đại lộ cây xanh vào Agra', pavement: 2.6, kerb: '#c9a93a', terrain: sides(flat({ drop: 0.2, rough: 0.2 })),
        ground: { verge: ['soil', [1.1, 0.92, 0.72]], land: ['meadow', [1.05, 0.98, 0.62]], pave: ['paving', [0.95, 0.68, 0.55]], shore: ['soil', [0.8, 0.7, 0.55]] },
        plants: [
          { kind: 'broad', per100: 8, d: [9, 34], h: [6, 10], tints: ['#b8c890', '#a8c080', '#cad49c'] },
          { kind: 'broad', per100: 8, d: [34, 90], h: [7, 12], tint: '#a8b888' },
          { kind: 'ag_bouga', per100: 5, d: [7.5, 12], scale: [0.7, 1.25] },
          { kind: 'palm', per100: 1.6, d: [12, 26], h: [7, 10] },
          { kind: 'grass', per100: 70, d: [6.6, 14], h: [0.2, 0.45], tint: '#c8c088' },
        ] },
      { at: 1150, id: 'tajganj', name: 'Chợ Taj Ganj', pavement: 2.0, kerb: '#b9a890', terrain: sides(flat({ drop: 0.1, rough: 0.05 })),
        ground: { pave: ['paving', [0.82, 0.74, 0.64]], verge: ['paving', [0.75, 0.66, 0.55]], land: ['soil', [1.0, 0.85, 0.66]] },
        plants: [{ kind: 'broad', per100: 3, d: [24, 50], h: [7, 11], tint: '#a8b880' }, { kind: 'broad', per100: 8, d: [50, 110], h: [7, 11], tint: '#98a878' }] },
      { at: 2450, id: 'gate', name: 'Quần thể Taj Mahal: đại môn đá đỏ', pavement: 2.2, kerb: '#b25039', terrain: sides(flat({ drop: 0.2, rough: 0.1 })),
        ground: { pave: ['paving', [1.1, 0.62, 0.48]], verge: ['soil', [1.05, 0.8, 0.6]], land: ['meadow', [0.8, 1.1, 0.58]] },
        plants: [
          { kind: 'cypress', per100: 7, d: [19, 28], side: 'right', h: [5, 7] },
          { kind: 'broad', per100: 7, d: [44, 90], side: 'right', h: [7, 12], tint: '#9ab078' },
          { kind: 'broad', per100: 9, d: [9, 40], side: 'left', h: [6, 10], tint: '#b0c088' },
          { kind: 'ag_bouga', per100: 7, d: [7, 9.5], scale: [0.6, 1] },
          { kind: 'ag_ashoka0', per100: 4, d: [8.5, 10], side: 'right', scale: [0.6, 0.8] },
          { kind: 'grass', per100: 60, d: [6.5, 13], h: [0.2, 0.4], tint: '#b8cc80' },
        ] },
      { at: 3350, id: 'yamuna', name: 'Bờ sông Yamuna nhìn sang Taj Mahal', pavement: 0, verge: 1.8,
        terrain: sides(river({ from: 8.5, width: 185, depth: 2.2, bank: 0.3, far: 2 }), flat({ drop: 0.35, rough: 0.1 })),
        ground: { verge: ['soil', [1.1, 0.95, 0.76]], land: ['meadow', [0.9, 1.08, 0.62]], shore: ['sand', [1.0, 0.92, 0.78]] },
        plants: [
          { kind: 'broad', per100: 14, d: [205, 225], side: 'left', h: [5, 9], tint: '#8a9a70', wet: true },
          { kind: 'broad', per100: 14, d: [330, 420], side: 'left', h: [8, 13], tint: '#8a9a70' },
          { kind: 'grass', per100: 45, d: [6.2, 9.5], side: 'left', h: [0.5, 1.2], tint: '#c8b878', wet: true },
          { kind: 'cypress', per100: 7, d: [7.4, 8.4], side: 'right', h: [3.5, 5] },
          { kind: 'broad', per100: 8, d: [44, 90], side: 'right', h: [7, 11], tint: '#a8b880' },
          { kind: 'grass', per100: 60, d: [5.6, 8], side: 'right', h: [0.2, 0.4], tint: '#c0c880' },
        ] },
      { at: 5350, id: 'village', name: 'Làng ven sông giữa đồng cải', pavement: 0, verge: 1.6, terrain: sides(flat({ drop: 0.4, rough: 0.3 })),
        ground: { verge: ['soil', [1.12, 0.94, 0.72]], land: ['meadow', [1.02, 1.1, 0.55]], shore: ['soil', [0.8, 0.7, 0.5]] },
        plants: [
          { kind: 'ag_mustard', per100: 420, d: [20, 46], scale: [1.1, 1.5], bias: 1 },
          { kind: 'ag_mustard', per100: 160, d: [7, 20], scale: [0.8, 1.1], bias: 1 },
          { kind: 'broad', per100: 5, d: [8, 60], h: [6, 10], tints: ['#a8bc80', '#b8c890'] },
          { kind: 'broad', per100: 10, d: [70, 160], h: [7, 11], tint: '#8a9a70' },
          { kind: 'palm', per100: 1.4, d: [20, 70], h: [8, 11] },
          { kind: 'grass', per100: 90, d: [4.6, 9], h: [0.2, 0.45], tint: '#c4c478' },
        ] },
    ],
    events: [
      { at: 90, kind: 'birds', name: 'Đàn vẹt xanh', params: { d: -20, count: 18, height: 10, color: '#4f9c3a', size: 0.7 } },
      { at: 170, span: 6, kind: 'chai', name: 'Quầy trà chai', clear: [-12, -4] },
      { at: 340, span: 12, kind: 'autostand', name: 'Bến xe tuk-tuk', clear: [4, 12] },
      { at: 510, span: 8, kind: 'cows', name: 'Bò nằm nghỉ', clear: [-12, -4] },
      { at: 680, span: 6, kind: 'sugar', name: 'Xe nước mía', clear: [4, 10] },
      { at: 850, span: 10, kind: 'tonga', name: 'Bến xe ngựa tonga', clear: [-11, -4] },
      { at: 1020, span: 12, kind: 'monkeys', name: 'Đàn khỉ trên tường', clear: [4, 10] },
      { at: 1190, kind: 'gatearch', name: 'Cổng vào Taj Ganj', clear: [[-12, -4], [4, 12]] },
      { at: 1340, span: 8, kind: 'petha', name: 'Hiệu kẹo petha Agra', clear: [-12, -4] },
      { at: 1500, span: 8, kind: 'marble', name: 'Xưởng khảm đá cẩm thạch', clear: [4, 12] },
      { at: 1660, span: 8, kind: 'saree', name: 'Sạp sari lụa', clear: [-12, -4] },
      { at: 1820, span: 8, kind: 'spice', name: 'Sạp gia vị', clear: [4, 12] },
      { at: 1980, span: 10, kind: 'cyclerick', name: 'Dãy xích lô đạp', clear: [-12, -4] },
      { at: 2130, span: 8, kind: 'flowers', name: 'Hàng hoa cúc vạn thọ', clear: [4, 12] },
      { at: 2280, span: 8, kind: 'barber', name: 'Thợ cắt tóc dưới gốc cây', clear: [-12, -4] },
      { at: 2400, span: 10, kind: 'pots', name: 'Hàng nồi đất matka', clear: [4, 12] },
      { at: 2640, span: 30, kind: 'darwaza', name: 'Đại môn Darwaza-i-Rauza', lead: 900, trail: 220, clear: [3, 60] },
      { at: 2840, span: 8, kind: 'souvenir', name: 'Đồ lưu niệm đá trắng', clear: [-12, -4] },
      { at: 3010, span: 8, kind: 'camelcart', name: 'Xe lạc đà', clear: [-12, -4] },
      { at: 3180, span: 30, kind: 'mosque', name: 'Thánh đường sa thạch đỏ', trail: 200, clear: [3, 60] },
      { at: 3450, span: 16, kind: 'dhobi', name: 'Thợ giặt bên sông Yamuna', clear: [-22, -4] },
      { at: 3640, span: 12, kind: 'buffalo', name: 'Đàn trâu tắm sông' },
      { at: 3830, span: 30, kind: 'mehtab', name: 'Vườn Mehtab Bagh', clear: [4, 30] },
      { at: 3990, span: 70, kind: 'boats', name: 'Thuyền trên sông Yamuna' },
      { at: 4210, span: 260, kind: 'taj', name: 'Taj Mahal', lead: 1400, trail: 420 },
      { at: 4520, kind: 'birds', name: 'Đàn cò trắng trên sông', params: { d: -50, count: 20, height: 7 } },
      { at: 4700, span: 30, kind: 'mehtab', name: 'Người làm vườn Mughal', clear: [4, 30] },
      { at: 4900, span: 70, kind: 'boats', name: 'Thuyền chài buổi sớm' },
      { at: 5090, span: 12, kind: 'buffalo', name: 'Trâu nước bên bãi cát' },
      { at: 5250, span: 8, kind: 'peacocks', name: 'Chim công trong vườn', clear: [6, 18] },
      { at: 5430, span: 70, kind: 'mustard', name: 'Ruộng cải vàng', clear: [4, 20] },
      { at: 5620, span: 16, kind: 'dung', name: 'Đống phân bò phơi làm chất đốt', clear: [-20, -4] },
      { at: 5790, span: 8, kind: 'bullock', name: 'Xe bò chở rơm', clear: [4, 10] },
      { at: 5950, span: 8, kind: 'handpump', name: 'Giếng bơm tay đầu làng', clear: [-12, -4] },
      { at: 6120, kind: 'birds', name: 'Vẹt về tổ', params: { d: 24, count: 16, height: 9, color: '#4f9c3a', size: 0.7 } },
    ],
  },
  init: agraInit,
};
