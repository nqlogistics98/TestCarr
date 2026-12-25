
/* ============================================================================================
   LONDON: Notting Hill terraces, the West End, Trafalgar Square, Whitehall, Westminster and the
   Thames, the South Bank, Tower Bridge and the warehouses of Shad Thames.
   ============================================================================================ */
const LDN = { stock: '#b79466', red: '#9c5138', portland: '#dcd6c6', stucco: '#f0ece2', slate: '#565b66', iron: '#17181b', gold: '#c9a23a' };
const PASTEL = ['#e8aeb0', '#8fb5d6', '#f1d07c', '#a9d3b6', '#e58f73', '#bda9d3', '#f3efe6', '#7fc4c0'];

// black area railings with pointed finials, len metres along x
function ironRail(b, len, { h = 1.05, mat = `metal${LDN.iron}`, gap = 0.17 } = {}) {
  const n = Math.round(len / gap);
  for (let i = 0; i <= n; i++) {
    const x = -len / 2 + (len * i) / n;
    b.beam(V(x, 0, 0), V(x, h, 0), 0.028, mat);
    b.tri(V(x - 0.035, h, 0), V(x + 0.035, h, 0), V(x, h + 0.09, 0), mat);
    b.tri(V(x + 0.035, h, 0), V(x - 0.035, h, 0), V(x, h + 0.09, 0), mat);
  }
  b.beam(V(-len / 2, h * 0.86, 0), V(len / 2, h * 0.86, 0), 0.05, mat);
  b.beam(V(-len / 2, 0.14, 0), V(len / 2, 0.14, 0), 0.05, mat);
}

// Georgian / Victorian terraced house: rusticated stucco ground floor, sash windows, chimney pots
function terrace(b, rnd, { w = 6.4, paint, brick = LDN.stock, door = '#1f3a5f', portico = true, dormer } = {}) {
  const d = 9, zf = d / 2, wall = paint ? `plaster${paint}` : `brick${brick}`, ground = paint ? `plaster${paint}` : `plaster${LDN.stucco}`;
  const white = 'paint#f2efe8', g = 3.6, f = 3.05, H = 0.3 + g + f * 2;
  b.box(-w / 2, -1.6, -d / 2, w / 2, 0.3, zf, 'stone#8f897d');
  // ground floor: door to one side, one tall window, horizontal rustication
  b.facade({ x0: -w / 2, x1: w / 2, y0: 0.3, z: zf, floors: 1, fh: g, bays: 2, wall: ground, win: 'window', ww: 0.5, wh: 0.66, frame: white, door: 0, doorFill: `door${door}`, cornice: false });
  if (!paint) for (let y = 0.75; y < g; y += 0.45) b.box(-w / 2, y, zf - 0.02, -w / 2 + 0.35, y + 0.05, zf + 0.03, 'plaster#cfc9bc').box(w / 2 - 0.35, y, zf - 0.02, w / 2, y + 0.05, zf + 0.03, 'plaster#cfc9bc');
  b.box(-w / 2 - 0.02, g + 0.2, zf - 0.05, w / 2 + 0.02, g + 0.45, zf + 0.14, white);
  // two upper floors of sashes with white architraves
  for (let k = 0; k < 2; k++) {
    const y = 0.3 + g + k * f;
    b.quad(V(-w / 2, y, zf), V(w / 2, y, zf), V(w / 2, y + f, zf), V(-w / 2, y + f, zf), wall);
    for (const x of [-w * 0.24, w * 0.24]) {
      win(b, x, y + 0.55, zf, 1.05, k ? 1.75 : 2.05, { frame: white, cross: true, bar: 0.11 });
      if (!k) b.box(x - 0.72, y + 2.66, zf - 0.02, x + 0.72, y + 2.82, zf + 0.14, white);
    }
    if (!k && rnd() < 0.45) flowers(b, -w * 0.24, y + 0.45, zf + 0.04, 1.15, rnd, { heads: ['#c8202e', '#f4f0e6', '#d8569a'], n: 18, box: 'paint#1a1c1a' });
  }
  // cornice and parapet
  b.box(-w / 2 - 0.02, H - 0.05, zf - 0.05, w / 2 + 0.02, H + 0.2, zf + 0.22, white);
  b.box(-w / 2, H + 0.2, zf - 0.15, w / 2, H + 0.95, zf + 0.05, wall);
  b.box(-w / 2 - 0.02, H + 0.95, zf - 0.2, w / 2 + 0.02, H + 1.05, zf + 0.1, 'stone#cfc8ba');
  b.gable(0, H + 0.25, -0.4, w, d - 1.2, 1.7, `darktile${LDN.slate}`, { over: 0.1, wall });
  chimney(b, -w / 2 + 0.35, H + 1.2, -0.8, { w: 0.6, d: 1.5, mat: `brick${brick}`, pots: 1, h: 1.1 });
  for (let i = 0; i < 4; i++) b.cyl(-w / 2 + 0.35, H + 2.4, -1.35 + i * 0.37, 0.11, 0.08, 0.36, 'paint#a95c3c', { seg: 6 });
  if (dormer) { b.box(-0.7, H + 0.5, 0.2, 0.7, H + 1.6, 1.6, white); win(b, 0, H + 0.65, 1.58, 0.9, 0.8, { frame: white }); }
  // back and sides
  for (const s of [-1, 1]) b.quad(V(s * w / 2, 0.3, s * zf), V(s * w / 2, 0.3, -s * zf), V(s * w / 2, H, -s * zf), V(s * w / 2, H, s * zf), wall);
  b.quad(V(w / 2, 0.3, -zf), V(-w / 2, 0.3, -zf), V(-w / 2, H, -zf), V(w / 2, H, -zf), wall);
  // door surround, steps, railings in front of the basement area
  const dx = -w / 4;
  if (portico) {
    for (const s of [-1, 1]) b.cyl(dx + s * 0.95, 0.45, zf + 0.85, 0.13, 0.11, 2.7, white, { seg: 9 });
    b.box(dx - 1.18, 3.15, zf, dx + 1.18, 3.5, zf + 1.08, white, { bottom: true });
  } else b.box(dx - 0.85, 3.12, zf, dx + 0.85, 3.28, zf + 0.35, white, { bottom: true });
  for (let i = 0; i < 2; i++) b.box(dx - 0.85, -0.3, zf, dx + 0.85, 0.3 - i * 0.15, zf + 0.45 + i * 0.35, 'stone#b8b2a4');
  b.at(w * 0.19, 0.0, zf + 1.35, 0, () => ironRail(b, w * 0.55));
  if (rnd() < 0.6) b.at(w * 0.36, 0, zf + 0.9, 0, () => { b.cyl(0, 0, 0, 0.2, 0.26, 0.42, 'paint#2c2c2c', { seg: 8 }); shrub(b, rnd, { r: 0.3, h: 0.8, n: 40, size: 0.09 }); });
}

// shop with a painted fascia board, awning and two floors of flats above
function londonShop(b, rnd, { w = 7, fascia, sign, awning, brick = LDN.stock, render } = {}) {
  const d = 9, zf = d / 2, wall = render ? `plaster${render}` : `brick${brick}`, frame = `paint${fascia}`;
  b.box(-w / 2, -1.6, -d / 2, w / 2, 0.14, zf, 'stone#8f897d');
  b.facade({ x0: -w / 2, x1: w / 2, y0: 0.14, z: zf, floors: 1, fh: 3.35, bays: 3, wall: frame, shop: true, win: 'window', frame, door: 1, doorFill: 'door#8a6a44', cornice: false });
  b.box(-w / 2, 3.45, zf - 0.02, w / 2, 4.2, zf + 0.22, frame);
  if (sign) b.sign(sign, 0, 3.82, zf + 0.23, { width: w - 0.7, back: false });
  b.box(-w / 2 - 0.02, 4.2, zf - 0.02, w / 2 + 0.02, 4.34, zf + 0.34, 'paint#e8e4da');
  if (awning) {
    b.quad(V(-w / 2 + 0.2, 2.75, zf + 1.35), V(w / 2 - 0.2, 2.75, zf + 1.35), V(w / 2 - 0.2, 3.42, zf + 0.2), V(-w / 2 + 0.2, 3.42, zf + 0.2), `fabric${awning}`, { double: true });
    for (let x = -w / 2 + 0.2; x < w / 2 - 0.45; x += 0.5) b.tri(V(x, 2.75, zf + 1.35), V(x + 0.25, 2.52, zf + 1.35), V(x + 0.5, 2.75, zf + 1.35), `fabric${awning}`);
  }
  const floors = 2, fh = 3, y0 = 4.34;
  b.facade({ x0: -w / 2, x1: w / 2, y0, z: zf, floors, fh, bays: 3, wall, win: 'window', ww: 0.48, wh: 0.66, frame: 'paint#eeeae0', cornice: false });
  const H = y0 + floors * fh;
  for (const s of [-1, 1]) b.quad(V(s * w / 2, 0.14, s * zf), V(s * w / 2, 0.14, -s * zf), V(s * w / 2, H, -s * zf), V(s * w / 2, H, s * zf), wall);
  b.quad(V(w / 2, 0.14, -zf), V(-w / 2, 0.14, -zf), V(-w / 2, H, -zf), V(w / 2, H, -zf), wall);
  b.box(-w / 2 - 0.02, H, zf - 0.1, w / 2 + 0.02, H + 0.28, zf + 0.3, 'paint#e8e4da');
  b.box(-w / 2, H + 0.28, zf - 0.12, w / 2, H + 1, zf + 0.04, wall);
  b.gable(0, H + 0.3, -0.5, w, d - 1.4, 1.5, `darktile${LDN.slate}`, { over: 0.1, wall });
  chimney(b, w / 2 - 0.4, H + 1.1, -0.6, { w: 0.55, d: 1.3, mat: `brick${brick}`, pots: 1, h: 1 });
}

// a corner-style public house: dark painted timber front, gilt lettering, hanging baskets
function londonPub(b, rnd, sign, hanging) {
  londonShop(b, rnd, { w: 9, fascia: '#1d3b2a', sign, brick: LDN.red });
  const zf = 4.5;
  for (const x of [-3.9, -1.5, 1.5, 3.9]) {
    b.beam(V(x, 3.4, zf), V(x, 3.4, zf + 0.6), 0.04, `metal${LDN.iron}`);
    blob(b, x, 2.9, zf + 0.6, 0.3, 0.18, 0.3, 'wood#5a3a22', { small: true });
    leafCloud(b, rnd, x, 3.0, zf + 0.6, 0.42, 0.28, 0.42, 46, ['leaf#3f6b24', 'leaf#578a2e', 'paint#c8202e', 'paint#8a3aa8', 'paint#f4f0e6'], 0.11);
  }
  b.beam(V(4.5, 5.4, zf), V(4.5, 5.4, zf + 1.5), 0.05, `metal${LDN.iron}`);
  b.sign(hanging, 4.5, 4.75, zf + 0.95, { ry: PI / 2, width: 0.95, back: true, edge: 'wood#1d3b2a' });
  b.sign(hanging, 4.5, 4.75, zf + 0.95, { ry: -PI / 2, width: 0.95, back: false });
}

// theatre front with columns and a lit canopy full of bulbs
function theatre(b, rnd, title, vertical) {
  const w = 18, zf = 5, stone = 'plaster#e7ddc8';
  b.box(-w / 2, -1.6, -5, w / 2, 0.14, zf, 'stone#8f897d');
  b.facade({ x0: -w / 2, x1: w / 2, y0: 0.14, z: zf, floors: 1, fh: 4.2, bays: 5, wall: 'marble#8a3a32', win: 'shop', ww: 0.7, wh: 0.7, frame: `metal${LDN.gold}`, door: [1, 2, 3], doorFill: 'glass#d8b070', cornice: false });
  b.facade({ x0: -w / 2, x1: w / 2, y0: 4.34, z: zf, floors: 2, fh: 3.6, bays: 7, wall: stone, win: 'archwindow', ww: 0.5, wh: 0.72, frame: 'paint#f4efe2', cornice: true });
  for (let i = 0; i <= 6; i++) {
    const x = -w / 2 + 1.3 + (i * (w - 2.6)) / 6;
    b.cyl(x, 4.5, zf + 0.35, 0.24, 0.2, 6.4, 'plaster#f1ead8', { seg: 10 });
    b.box(x - 0.32, 10.9, zf + 0.05, x + 0.32, 11.2, zf + 0.65, 'plaster#f1ead8');
  }
  const H = 11.54;
  b.box(-w / 2 - 0.2, H, zf - 0.1, w / 2 + 0.2, H + 0.6, zf + 0.75, stone);
  extrude(b, [[-5, H + 0.6], [5, H + 0.6], [0, H + 2.9]], zf - 0.2, zf + 0.35, stone);
  for (const s of [-1, 1]) b.quad(V(s * w / 2, 0.14, s * zf), V(s * w / 2, 0.14, -s * zf), V(s * w / 2, H, -s * zf), V(s * w / 2, H, s * zf), 'brick#a9855c');
  b.box(-w / 2, H - 0.3, -5, w / 2, H, zf - 0.2, `darktile${LDN.slate}`);
  // canopy
  b.box(-6.5, 3.55, zf, 6.5, 4.35, zf + 2.3, `paint#7a1420`, { bottom: true });
  b.sign(title, 0, 3.95, zf + 2.31, { width: 11.6, back: false });
  for (let x = -6.4; x <= 6.4; x += 0.4) {
    for (const y of [3.6, 4.3]) blob(b, x, y, zf + 2.33, 0.05, 0.05, 0.04, { l: 'glass', c: '#ffe2a0', glow: 3 }, { small: true });
    blob(b, x, 3.52, zf + 1.8, 0.05, 0.04, 0.05, { l: 'glass', c: '#ffe2a0', glow: 2.5 }, { small: true });
  }
  b.box(w / 2 - 2.2, 4.8, zf + 0.6, w / 2 - 1.1, 10.4, zf + 0.9, `paint#7a1420`);
  b.sign(vertical, w / 2 - 1.65, 7.6, zf + 0.92, { width: 0.95, back: false });
}

// Portland-stone government block with a rusticated base and balustrade
function ministry(b, rnd, { w = 17 } = {}) {
  const zf = 6, stone = `stone${LDN.portland}`;
  b.box(-w / 2, -1.6, -6, w / 2, 0.2, zf, 'stone#97917f');
  b.facade({ x0: -w / 2, x1: w / 2, y0: 0.2, z: zf, floors: 1, fh: 4.6, bays: 5, wall: 'stone#c8c2b0', win: 'archwindow', ww: 0.5, wh: 0.66, frame: 'paint#e8e4d8', door: 2, doorFill: 'door#2a2420', cornice: false });
  for (let y = 0.7; y < 4.4; y += 0.55) b.box(-w / 2, y, zf - 0.02, w / 2, y + 0.05, zf + 0.015, 'stone#a9a391');
  b.box(-w / 2 - 0.1, 4.8, zf - 0.1, w / 2 + 0.1, 5.15, zf + 0.45, stone);
  b.facade({ x0: -w / 2, x1: w / 2, y0: 5.15, z: zf, floors: 3, fh: 3.5, bays: 7, wall: stone, win: 'window', ww: 0.46, wh: 0.64, frame: 'stone#ece7da', cornice: false });
  for (let i = 0; i <= 7; i += 1) {
    const x = -w / 2 + (i * w) / 7;
    b.box(x - 0.2, 5.15, zf, x + 0.2, 15.65, zf + 0.22, stone);
  }
  for (let i = 0; i < 7; i++) {
    const x = -w / 2 + ((i + 0.5) * w) / 7;
    extrude(b, [[x - 0.72, 7.85], [x + 0.72, 7.85], [x, 8.3]], zf - 0.05, zf + 0.2, 'stone#e6e1d2', { back: false });
  }
  const H = 15.65;
  b.box(-w / 2 - 0.3, H, zf - 0.2, w / 2 + 0.3, H + 0.5, zf + 0.7, stone);
  for (let x = -w / 2; x <= w / 2; x += 0.55) b.cyl(x, H + 0.5, zf + 0.3, 0.09, 0.05, 0.75, stone, { seg: 6, cap: false });
  b.box(-w / 2 - 0.1, H + 1.25, zf + 0.1, w / 2 + 0.1, H + 1.42, zf + 0.5, stone);
  for (const s of [-1, 1]) b.at(s * w / 2, 0, 0, s * PI / 2, () => b.facade({ x0: -6, x1: 6, y0: 0.2, z: 0, floors: 4, fh: 3.86, bays: 3, wall: stone, win: 'window', ww: 0.4, wh: 0.6, frame: 'stone#ece7da', cornice: false }));
  b.hip(0, H + 0.1, -0.3, w - 1.4, 10, 2.4, `darktile${LDN.slate}`, { over: 0 });
}

function column(b, x, y0, z, h, r, mat, seg = 24) {
  for (let i = 0; i < seg; i++) {
    const a0 = (i / seg) * TAU, a1 = ((i + 1) / seg) * TAU, k0 = i % 2 ? 0.93 : 1, k1 = i % 2 ? 1 : 0.93;
    const P = (a, k, q, y) => V(x + Math.sin(a) * r * k * q, y0 + y, z + Math.cos(a) * r * k * q);
    b.quad(P(a0, k0, 1, 0), P(a1, k1, 1, 0), P(a1, k1, 0.86, h), P(a0, k0, 0.86, h), mat);
  }
}

// lying bronze lion, facing +z
function lion(b) {
  const bronze = { l: 'metal', c: '#3d4a44', rough: 0.55, metal: 0.7 };
  blob(b, 0, 0.55, -0.55, 0.52, 0.55, 1.0, bronze);
  blob(b, 0, 0.75, 0.28, 0.5, 0.66, 0.55, bronze);
  blob(b, 0, 1.33, 0.56, 0.44, 0.48, 0.38, bronze);
  blob(b, 0, 1.42, 0.82, 0.28, 0.3, 0.27, bronze);
  blob(b, 0, 1.3, 1.04, 0.15, 0.13, 0.14, bronze, { small: true });
  for (const s of [-1, 1]) {
    blob(b, s * 0.22, 1.68, 0.75, 0.08, 0.09, 0.06, bronze, { small: true });
    limb(b, V(s * 0.3, 0.55, 0.45), V(s * 0.32, 0.18, 0.75), 0.17, 0.14, bronze, 8);
    limb(b, V(s * 0.32, 0.17, 0.72), V(s * 0.33, 0.15, 1.45), 0.14, 0.13, bronze, 8);
    blob(b, s * 0.33, 0.13, 1.52, 0.16, 0.12, 0.2, bronze, { small: true });
    blob(b, s * 0.45, 0.45, -0.95, 0.26, 0.42, 0.5, bronze, { small: true });
    limb(b, V(s * 0.5, 0.2, -0.75), V(s * 0.5, 0.12, 0.0), 0.14, 0.12, bronze, 7);
  }
  horn(b, [V(0.4, 0.35, -1.45), V(0.75, 0.16, -0.9), V(0.78, 0.14, -0.2)], 0.09, bronze);
}

function nelson(b) {
  const stone = 'stone#c9c3b2', granite = 'stone#a89c8c', bronze = { l: 'metal', c: '#3a453f', rough: 0.5, metal: 0.75 };
  for (let i = 0; i < 4; i++) b.box(-8.4 + i * 0.8, i * 0.45 - 0.5, -8.4 + i * 0.8, 8.4 - i * 0.8, i * 0.45, 8.4 - i * 0.8, granite);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    b.box(sx * 6.9 - 1.0, 0, sz * 6.9 - 1.7, sx * 6.9 + 1.0, 2.2, sz * 6.9 + 1.7, granite);
    b.at(sx * 6.9, 2.2, sz * 6.9, sz > 0 ? 0 : PI, () => lion(b));
  }
  b.box(-4.2, 1.3, -4.2, 4.2, 2.6, 4.2, granite);
  b.box(-3.1, 2.6, -3.1, 3.1, 9.4, 3.1, stone);
  for (let k = 0; k < 4; k++) b.at(0, 0, 0, (k * PI) / 2, () => {
    b.quad(V(-2.3, 3.4, 3.12), V(2.3, 3.4, 3.12), V(2.3, 7.6, 3.12), V(-2.3, 7.6, 3.12), bronze);
    for (let i = 0; i < 9; i++) person(b, { x: -1.9 + i * 0.47, y: 3.6 + (i % 3) * 0.25, z: 3.16, h: 2.1 + (i % 2) * 0.4, coat: '#39443e', legs: '#323c37', skin: '#3f4a44', hair: '#323c37', shoe: '#323c37', arms: i % 3 === 0 ? 'wave' : 'down' });
  });
  b.box(-3.5, 9.4, -3.5, 3.5, 10.1, 3.5, stone);
  b.lathe(0, 10.1, 0, [[2.7, 0], [2.4, 0.4], [1.9, 0.9], [1.75, 1.3]], stone, { seg: 20 });
  column(b, 0, 11.4, 0, 31.5, 1.68, stone, 32);
  b.lathe(0, 42.9, 0, [[1.45, 0], [1.6, 0.6], [2.1, 1.7], [2.55, 2.3]], bronze, { seg: 20 });
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU;
    b.blade(V(Math.cos(a - 0.16) * 1.62, 43.5, Math.sin(a - 0.16) * 1.62), V(Math.cos(a + 0.16) * 1.62, 43.5, Math.sin(a + 0.16) * 1.62), V(Math.cos(a) * 2.6, 45, Math.sin(a) * 2.6), bronze);
  }
  b.box(-2.1, 45.2, -2.1, 2.1, 45.8, 2.1, stone);
  b.cyl(0, 45.8, 0, 1.3, 1.1, 1.3, stone, { seg: 16 });
  person(b, { y: 47.1, h: 5, coat: '#bcb6a6', legs: '#bcb6a6', skin: '#c6c0b0', hair: '#bcb6a6', shoe: '#a8a292', hat: 'cap', hatColour: '#b0aa9a' });
}

function fountain(b) {
  const stone = 'stone#bcb6a8';
  b.lathe(0, -0.2, 0, [[5.6, 0], [5.6, 0.75], [5.2, 0.85], [4.9, 0.75], [4.9, 0.4]], stone, { seg: 28 });
  b.lathe(0, 0.1, 0, [[1.3, 0], [0.7, 0.5], [0.6, 1.5], [1.9, 2.0], [2.1, 2.2], [1.8, 2.22], [0.3, 2.1]], stone, { seg: 20 });
  b.lathe(0, 2.1, 0, [[0.45, 0], [0.3, 0.6], [0.9, 0.95], [0.2, 1.0]], stone, { seg: 14 });
}

// a trooper of the Household Cavalry on a black horse
function horseGuard(b, rnd, { coat = '#b3141e', plume = '#f4f2ec' } = {}) {
  horse(b, rnd, {
    coat: '#161210', mane: '#0c0a09',
    extra(b2) {
      b2.box(-0.34, 1.52, -0.35, 0.34, 1.62, 0.42, 'fabric#f0ece0');
      blob(b2, 0, 1.64, -0.02, 0.32, 0.07, 0.42, 'fabric#1a1a1a', { small: true });
      for (const s of [-1, 1]) {
        limb(b2, V(s * 0.16, 1.78, -0.05), V(s * 0.41, 1.55, 0.22), 0.1, 0.075, 'fabric#e8e4d6');
        limb(b2, V(s * 0.41, 1.55, 0.22), V(s * 0.45, 1.05, 0.2), 0.09, 0.065, 'paint#121010');
        limb(b2, V(s * 0.24, 2.3, 0), V(s * 0.3, 2.02, 0.14), 0.07, 0.05, `fabric${coat}`);
        limb(b2, V(s * 0.3, 2.02, 0.14), V(s * 0.1, 1.98, 0.42), 0.055, 0.04, `fabric${coat}`);
      }
      blob(b2, 0, 2.08, -0.03, 0.23, 0.38, 0.17, `fabric${coat}`);
      blob(b2, 0, 2.12, 0.03, 0.2, 0.26, 0.15, { l: 'metal', c: '#d6dae0', rough: 0.2, metal: 0.95 });
      blob(b2, 0, 2.58, 0, 0.11, 0.13, 0.12, 'paint#c8967a');
      b2.lathe(0, 2.6, 0, [[0.16, 0], [0.14, 0.12], [0.07, 0.2], [0.01, 0.23]], { l: 'metal', c: '#d6dae0', rough: 0.2, metal: 0.95 }, { seg: 12 });
      horn(b2, [V(0, 2.82, 0), V(0, 3.02, -0.02), V(0, 2.95, -0.2), V(0, 2.7, -0.28)], 0.085, `fabric${plume}`);
      b2.beam(V(0.14, 1.95, 0.42), V(0.2, 2.75, 0.34), 0.025, 'metal#e0e4ea');
    },
  });
}

function sentryBox(b) {
  const stone = 'stone#cfc8b6';
  for (const s of [-1, 1]) b.box(s * 1.35 - 0.3, -0.4, -1.2, s * 1.35 + 0.3, 3.5, 1.2, stone);
  b.box(-1.65, -0.4, -1.2, 1.65, 3.5, -0.9, stone);
  b.box(-1.8, 3.5, -1.35, 1.8, 3.85, 1.35, stone);
  extrude(b, [[-1.65, 3.85], [1.65, 3.85], [0, 4.7]], -1.2, 1.2, stone);
}

// the clock tower of the Palace of Westminster, about 96 m
function elizabethTower(b, face) {
  const stone = 'stone#d9bd86', dark = 'stone#b79a66', iron = { l: 'metal', c: '#3b4147', rough: 0.55, metal: 0.6 }, gilt = { l: 'metal', c: '#e1b33e', rough: 0.3, metal: 0.95, glow: 0.12 };
  const W = 6;
  b.box(-W, -2, -W, W, 4, W, dark);
  b.box(-W + 0.45, 4, -W + 0.45, W - 0.45, 50, W - 0.45, stone, { top: false });
  for (let k = 0; k < 4; k++) b.at(0, 0, 0, (k * PI) / 2, () => {
    const z = W - 0.45;
    for (let y = 6; y < 49; y += 7.4) {
      b.box(-W + 0.5, y + 6.2, z - 0.05, W - 0.5, y + 6.7, z + 0.28, stone);
      for (let i = 0; i < 6; i++) {
        const x = -3.9 + i * 1.56;
        b.quad(V(x - 0.36, y + 0.9, z + 0.02), V(x + 0.36, y + 0.9, z + 0.02), V(x + 0.36, y + 4.9, z + 0.02), V(x - 0.36, y + 4.9, z + 0.02), { l: 'window', cell: 3 + i });
        b.tri(V(x - 0.36, y + 4.9, z + 0.04), V(x + 0.36, y + 4.9, z + 0.04), V(x, y + 5.7, z + 0.04), dark);
      }
    }
    for (let i = 0; i <= 6; i++) b.box(-4.68 + i * 1.56 - 0.13, 4, z - 0.05, -4.68 + i * 1.56 + 0.13, 50, z + 0.3, stone);
  });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    b.cyl(sx * (W - 0.35), -2, sz * (W - 0.35), 0.95, 0.85, 64, stone, { seg: 8, cap: false });
    for (let y = 8; y < 60; y += 7.4) b.cyl(sx * (W - 0.35), y, sz * (W - 0.35), 1.12, 1.12, 0.4, dark, { seg: 8 });
    b.cyl(sx * (W - 0.35), 62, sz * (W - 0.35), 0.95, 0.6, 3.6, stone, { seg: 8 });
    b.cyl(sx * (W - 0.35), 65.6, sz * (W - 0.35), 0.72, 0.02, 4.2, iron, { seg: 8 });
    blob(b, sx * (W - 0.35), 70, sz * (W - 0.35), 0.18, 0.3, 0.18, gilt, { small: true });
  }
  // clock stage
  b.box(-W - 0.35, 50, -W - 0.35, W + 0.35, 51, W + 0.35, stone, { bottom: true });
  b.box(-W, 51, -W, W, 60.6, W, stone, { top: false });
  for (let k = 0; k < 4; k++) b.at(0, 0, 0, (k * PI) / 2, () => {
    b.box(-4.5, 51.3, W, 4.5, 60.3, W + 0.15, gilt);
    b.sign(face, 0, 55.8, W + 0.2, { width: 8.4, back: false });
    b.box(-4.9, 60.3, W - 0.1, 4.9, 61, W + 0.45, stone);
  });
  b.box(-W - 0.35, 60.9, -W - 0.35, W + 0.35, 61.7, W + 0.35, stone, { bottom: true });
  // belfry arcade
  b.box(-4.6, 61.7, -4.6, 4.6, 66.6, 4.6, 'stone#2a241c', { top: false });
  for (let k = 0; k < 4; k++) b.at(0, 0, 0, (k * PI) / 2, () => {
    for (let i = 0; i <= 7; i++) b.box(-4.9 + i * 1.4 - 0.2, 61.7, 4.55, -4.9 + i * 1.4 + 0.2, 66.6, 5.1, stone);
    for (let i = 0; i < 7; i++) b.tri(V(-4.7 + i * 1.4, 65.3, 5.08), V(-3.6 + i * 1.4, 65.3, 5.08), V(-4.15 + i * 1.4, 66.6, 5.08), stone);
  });
  b.box(-5.6, 66.6, -5.6, 5.6, 67.4, 5.6, stone, { bottom: true });
  // cast-iron roof with gilded dormers, lantern and spire
  const pyr = (y0, r0, y1, r1, mat) => {
    const c = (r, y) => [V(-r, y, r), V(r, y, r), V(r, y, -r), V(-r, y, -r)];
    const a = c(r0, y0), e = c(r1, y1);
    for (let i = 0; i < 4; i++) b.quad(a[i], a[(i + 1) % 4], e[(i + 1) % 4], e[i], mat);
  };
  pyr(67.4, 5.1, 75.5, 2.7, iron);
  for (let k = 0; k < 4; k++) b.at(0, 0, 0, (k * PI) / 2, () => {
    for (const [x, y, z] of [[-1.9, 68.3, 4.7], [1.9, 68.3, 4.7], [0, 70.6, 4.0]]) {
      b.box(x - 0.42, y, z - 0.5, x + 0.42, y + 1.1, z, gilt);
      b.tri(V(x - 0.55, y + 1.1, z + 0.02), V(x + 0.55, y + 1.1, z + 0.02), V(x, y + 1.9, z + 0.02), gilt);
    }
    for (let i = 0; i < 4; i++) b.beam(V(-2.2 + i * 1.47, 75.5, 2.75), V(-2.2 + i * 1.47, 79.2, 2.75), 0.34, gilt);
  });
  b.box(-2.3, 75.5, -2.3, 2.3, 79, 2.3, { l: 'glass', c: '#ffd27a', glow: 0.9 });
  b.box(-3, 79, -3, 3, 79.6, 3, iron);
  pyr(79.6, 2.7, 91, 0.3, iron);
  for (const s of [-1, 1]) for (const t of [-1, 1]) b.beam(V(s * 2.7, 79.6, t * 2.7), V(s * 0.3, 91, t * 0.3), 0.22, gilt);
  b.cyl(0, 91, 0, 0.3, 0.12, 4, gilt, { seg: 8 });
  blob(b, 0, 93.4, 0, 0.6, 0.6, 0.6, gilt);
  b.beam(V(-0.9, 95.6, 0), V(0.9, 95.6, 0), 0.14, gilt).beam(V(0, 94.4, 0), V(0, 97, 0), 0.14, gilt);
}

// one bay of the Palace: two tall traceried windows between buttresses with pinnacles
function palaceBay(b, { h = 20 } = {}) {
  const stone = 'stone#d6b980', dark = 'stone#ab9060';
  b.box(-3, -2, -5, 3, 2.2, 0.6, dark);
  b.quad(V(-3, 2.2, 0), V(3, 2.2, 0), V(3, h, 0), V(-3, h, 0), stone);
  for (const [y0, y1] of [[3.4, 8.6], [10, 16.4]]) {
    for (const x of [-1.35, 1.35]) {
      b.quad(V(x - 0.9, y0, 0.03), V(x + 0.9, y0, 0.03), V(x + 0.9, y1, 0.03), V(x - 0.9, y1, 0.03), { l: 'window', cell: (x > 0 ? 7 : 11) + (y0 | 0) });
      for (const dx of [-0.95, -0.32, 0.32, 0.95]) b.box(x + dx - 0.07, y0 - 0.1, 0, x + dx + 0.07, y1, 0.16, stone, { top: false });
      b.box(x - 0.98, (y0 + y1) / 2 - 0.1, 0, x + 0.98, (y0 + y1) / 2 + 0.1, 0.14, stone);
      extrude(b, [[x - 1.02, y1], [x + 1.02, y1], [x, y1 + 0.9]], 0, 0.2, dark, { back: false });
    }
    b.box(-3, y1 + 1, -0.02, 3, y1 + 1.35, 0.35, dark);
  }
  for (const x of [-3, 3]) {
    b.box(x - 0.34, -2, -0.1, x + 0.34, h + 0.6, 0.75, stone);
    b.pyramid(x, h + 0.6, 0.3, 0.78, 0.78, 3.4, dark);
    b.box(x - 0.06, h + 3.6, 0.24, x + 0.06, h + 4.3, 0.36, 'metal#c9a23a');
  }
  for (let x = -2.5; x < 2.6; x += 0.8) b.box(x, h, -0.3, x + 0.45, h + 0.75, 0.2, stone);
  b.box(-3, h - 0.3, -0.35, 3, h, 0.35, dark);
  b.gable(0, h - 0.2, -3, 6, 5.4, 3.6, 'darktile#48505c', { over: 0 });
}

function victoriaTower(b) {
  const stone = 'stone#d2b47a', dark = 'stone#a88c5a', W = 11;
  b.box(-W, -3, -W, W, 72, W, stone, { top: false });
  for (let k = 0; k < 4; k++) b.at(0, 0, 0, (k * PI) / 2, () => {
    for (const [y0, y1] of [[22, 40], [46, 64]]) for (const x of [-5.4, 0, 5.4]) {
      b.quad(V(x - 1.7, y0, W + 0.03), V(x + 1.7, y0, W + 0.03), V(x + 1.7, y1, W + 0.03), V(x - 1.7, y1, W + 0.03), { l: 'archwindow', cell: 9 });
      b.box(x - 0.12, y0, W, x + 0.12, y1 - 1.5, W + 0.25, stone);
    }
    for (const x of [-8, -2.7, 2.7, 8]) b.box(x - 0.4, -3, W, x + 0.4, 74, W + 0.7, stone);
    for (const y of [20, 43, 68]) b.box(-W, y, W - 0.1, W, y + 1, W + 0.8, dark);
    for (let x = -W + 1; x < W - 1; x += 2) b.box(x, 72, W - 0.6, x + 1.1, 73.6, W, stone);
  });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    b.cyl(sx * W, -3, sz * W, 1.7, 1.55, 80, stone, { seg: 8, cap: false });
    b.cyl(sx * W, 77, sz * W, 1.55, 0.04, 11, dark, { seg: 8 });
    b.box(sx * W - 0.1, 87, sz * W - 0.1, sx * W + 0.1, 89.5, sz * W + 0.1, 'metal#c9a23a');
  }
  b.cyl(0, 72, 0, 0.35, 0.2, 22, 'paint#d8d4c8', { seg: 8 });
  flag(b, 0.2, 88, 0, 9, 5.6, FLAGS.uk, { nu: 16, nv: 10, wave: 0.5 });
}

// St Paul's Cathedral seen across the river: drum, colonnade, great dome, lantern and west towers
function stPaul(b) {
  const stone = 'stone#e1ddd0', lead = { l: 'metal', c: '#aab2bc', rough: 0.55, metal: 0.45 };
  b.box(-38, -2, -16, 34, 24, 16, stone);
  for (let x = -34; x <= 30; x += 6) b.quad(V(x, 6, 16.05), V(x + 2.6, 6, 16.05), V(x + 2.6, 14, 16.05), V(x, 14, 16.05), { l: 'archwindow', cell: 5 });
  b.box(-39, 24, -17, 35, 26, 17, stone);
  b.cyl(0, 26, 0, 18, 17, 8, stone, { seg: 28 });
  for (let i = 0; i < 32; i++) {
    const a = (i / 32) * TAU;
    b.cyl(Math.sin(a) * 19, 34, Math.cos(a) * 19, 0.7, 0.6, 11, stone, { seg: 6, cap: false });
  }
  b.cyl(0, 34, 0, 16, 16, 11, stone, { seg: 28 });
  b.cyl(0, 45, 0, 20, 20, 1.6, stone, { seg: 28 });
  b.cyl(0, 46.6, 0, 16.4, 16, 7, stone, { seg: 28 });
  b.dome(0, 53.6, 0, 17, lead, { h: 21, seg: 32, steps: 9 });
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU;
    let prev = V(Math.sin(a) * 17.2, 53.6, Math.cos(a) * 17.2);
    for (let k = 1; k <= 6; k++) {
      const q = (k / 6.6) * (PI / 2), p = V(Math.sin(a) * Math.cos(q) * 17.2, 53.6 + Math.sin(q) * 21.2, Math.cos(a) * Math.cos(q) * 17.2);
      b.beam(prev, p, 0.7, stone);
      prev = p;
    }
  }
  b.cyl(0, 74, 0, 5, 5, 2, stone, { seg: 16 });
  for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; b.cyl(Math.sin(a) * 3.4, 76, Math.cos(a) * 3.4, 0.5, 0.45, 7, stone, { seg: 6 }); }
  b.dome(0, 83, 0, 4.2, lead, { h: 5, seg: 16, steps: 5 });
  blob(b, 0, 90, 0, 1.6, 1.6, 1.6, 'metal#e1b33e');
  b.box(-0.3, 91, -0.3, 0.3, 96, 0.3, 'metal#e1b33e').box(-1.6, 93.6, -0.3, 1.6, 94.4, 0.3, 'metal#e1b33e');
  for (const x of [-34, -24]) for (const z of [-11, 11]) {
    if (x === -24) continue;
    b.box(x - 4.5, 24, z - 4.5, x + 4.5, 42, z + 4.5, stone);
    b.cyl(x, 42, z, 4.6, 3.4, 9, stone, { seg: 10 });
    b.dome(x, 51, z, 3.4, lead, { h: 4.6, seg: 12, steps: 4 });
    b.cyl(x, 55.4, z, 0.5, 0.1, 4, 'metal#e1b33e', { seg: 6 });
  }
}

// a tower of Tower Bridge, straddling the roadway (the road runs along z through the arch)
function bridgeTower(b) {
  const stone = 'stone#cfc3a8', granite = 'stone#948b7e', roof = 'darktile#4b5462';
  const W = 10.5, D = 7, AW = 5.4; // half sizes
  // piers below the deck down into the river
  b.box(-W - 1.5, -16, -D - 2, W + 1.5, -0.1, D + 2, granite);
  extrude(b, [[-W - 1.5, -16], [W + 1.5, -16], [W + 3.6, -12], [-W - 3.6, -12]], -D - 2, D + 2, granite);
  for (const s of [-1, 1]) {
    b.box(s > 0 ? AW : -W, -0.1, -D, s > 0 ? W : -AW, 9.2, D, stone);
    b.box(s > 0 ? AW - 0.2 : -W - 0.2, -0.1, -D - 0.2, s > 0 ? W + 0.2 : -AW + 0.2, 1.4, D + 0.2, granite);
  }
  // pointed arches over the road, front and back
  for (const z of [-D, D - 0.5]) {
    const pts = [[-AW, 7], [-4.4, 8.4], [-2.6, 9.4], [0, 10.1], [2.6, 9.4], [4.4, 8.4], [AW, 7], [AW, 11.2], [-AW, 11.2]];
    extrude(b, pts, z, z + 0.5, stone, { side: granite });
  }
  b.box(-W, 9.2, -D, -AW, 11.2, D, stone, { top: false }).box(AW, 9.2, -D, W, 11.2, D, stone, { top: false });
  b.box(-AW, 10.9, -D, AW, 11.2, D, stone, { bottom: true });
  b.box(-W - 0.3, 11.2, -D - 0.3, W + 0.3, 11.9, D + 0.3, granite, { bottom: true });
  // three storeys of gothic windows
  for (let k = 0; k < 3; k++) {
    const y = 11.9 + k * 8;
    b.box(-W + 0.3, y, -D + 0.3, W - 0.3, y + 7.4, D - 0.3, stone, { top: false });
    for (const s of [-1, 1]) {
      for (const x of [-6.5, -3.4, 0, 3.4, 6.5]) {
        b.at(0, 0, 0, s > 0 ? 0 : PI, () => {
          const z = D - 0.27;
          b.quad(V(x - 0.8, y + 1.2, z + 0.02), V(x + 0.8, y + 1.2, z + 0.02), V(x + 0.8, y + 5.2, z + 0.02), V(x - 0.8, y + 5.2, z + 0.02), { l: 'window', cell: 13 + k * 5 });
          b.box(x - 0.95, y + 1, z, x - 0.8, y + 5.3, z + 0.22, 'stone#e3dac4').box(x + 0.8, y + 1, z, x + 0.95, y + 5.3, z + 0.22, 'stone#e3dac4');
          b.box(x - 0.08, y + 1.2, z, x + 0.08, y + 5.2, z + 0.12, 'stone#e3dac4');
          extrude(b, [[x - 0.95, y + 5.2], [x + 0.95, y + 5.2], [x, y + 6.5]], z, z + 0.22, 'stone#e3dac4', { back: false });
        });
      }
      b.at(0, 0, 0, s * PI / 2, () => {
        for (const x of [-2.8, 0, 2.8]) {
          b.quad(V(x - 0.7, y + 1.2, W - 0.27), V(x + 0.7, y + 1.2, W - 0.27), V(x + 0.7, y + 5.2, W - 0.27), V(x - 0.7, y + 5.2, W - 0.27), { l: 'archwindow', cell: 7 + k });
        }
      });
    }
    b.box(-W, y + 7.4, -D, W, y + 8, D, granite, { bottom: true });
  }
  // corner turrets
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const x = sx * (W - 0.2), z = sz * (D - 0.2);
    b.cyl(x, 0, z, 1.45, 1.35, 39, stone, { seg: 8, cap: false });
    for (const y of [9.2, 19.9, 27.9, 35.9]) b.cyl(x, y, z, 1.7, 1.7, 0.5, granite, { seg: 8 });
    b.cyl(x, 39, z, 1.6, 1.5, 3.4, stone, { seg: 8 });
    b.cyl(x, 42.4, z, 1.7, 0.05, 6.4, roof, { seg: 8 });
    b.cyl(x, 48.8, z, 0.09, 0.02, 1.6, 'metal#c9a23a', { seg: 5 });
  }
  // steep central roof
  b.box(-W + 0.6, 35.9, -D + 0.6, W - 0.6, 39.5, D - 0.6, stone);
  b.hip(0, 39.5, 0, (W - 0.6) * 2, (D - 0.6) * 2, 10.5, roof, { over: 0.2 });
  for (const s of [-1, 1]) extrude(b, [[-2.4, 39.5], [2.4, 39.5], [0, 44.4]], s * (D - 0.55) - 0.2, s * (D - 0.55) + 0.2, stone);
  b.cyl(0, 50, 0, 0.25, 0.03, 4.6, 'metal#c9a23a', { seg: 6 });
}

// the smaller abutment towers at the shore ends
function abutmentTower(b) {
  const stone = 'stone#cfc3a8', granite = 'stone#948b7e', roof = 'darktile#4b5462';
  for (const s of [-1, 1]) {
    b.box(s * 8.2 - 2.3, -16, -3.4, s * 8.2 + 2.3, 14, 3.4, stone);
    b.box(s * 8.2 - 2.5, -16, -3.6, s * 8.2 + 2.5, 1.4, 3.6, granite);
    b.hip(s * 8.2, 14, 0, 4.6, 6.8, 5.2, roof, { over: 0.25 });
    for (const sz of [-1, 1]) { b.cyl(s * 8.2 + s * 2, 0, sz * 3.2, 0.75, 0.7, 15.6, stone, { seg: 8 }); b.cyl(s * 8.2 + s * 2, 15.6, sz * 3.2, 0.85, 0.04, 3, roof, { seg: 8 }); }
  }
  extrude(b, [[-6, 7], [-4.2, 9.1], [0, 10.2], [4.2, 9.1], [6, 7], [6, 11.8], [-6, 11.8]], -2.6, 2.6, stone);
  b.box(-6, 11.8, -2.9, 6, 12.5, 2.9, granite);
}

// brick wharf warehouse with arched windows and loading bays
function warehouse(b, rnd, { w = 11, floors = 5, brick = '#a0643f' } = {}) {
  const zf = 5, fh = 3, H = 0.2 + floors * fh, wall = `brick${brick}`;
  b.box(-w / 2, -1.6, -5, w / 2, 0.2, zf, 'stone#77716a');
  b.facade({ x0: -w / 2, x1: w / 2, y0: 0.2, z: zf, floors, fh, bays: 4, wall, win: 'archwindow', ww: 0.46, wh: 0.62, frame: 'metal#2c2f33', door: 1, doorFill: 'door#3a5a48', cornice: false });
  const x = -w / 2 + (2.5 * w) / 4;
  for (let j = 1; j < floors; j++) {
    b.box(x - 0.85, 0.2 + j * fh, zf - 0.02, x + 0.85, 0.34 + j * fh, zf + 0.75, 'wood#5a4432', { bottom: true });
    b.railing(V(x - 0.8, 0.34 + j * fh, zf + 0.7), V(x + 0.8, 0.34 + j * fh, zf + 0.7), 0.9, `metal${LDN.iron}`, { gap: 0.2 });
  }
  b.box(x - 0.15, H - 0.5, zf, x + 0.15, H - 0.2, zf + 1.6, 'metal#2c2f33');
  b.beam(V(x, H - 0.45, zf + 1.45), V(x, H - 2, zf + 1.45), 0.03, `metal${LDN.iron}`);
  for (let y = 0.2 + fh; y < H; y += fh) b.box(-w / 2, y - 0.18, zf - 0.02, w / 2, y, zf + 0.09, 'brick#7a4a30');
  b.box(-w / 2 - 0.1, H, zf - 0.3, w / 2 + 0.1, H + 0.55, zf + 0.25, 'stone#bdb4a2');
  for (const s of [-1, 1]) b.at(s * w / 2, 0, 0, s * PI / 2, () => b.facade({ x0: -5, x1: 5, y0: 0.2, z: 0, floors, fh, bays: 2, wall, win: 'window', ww: 0.3, wh: 0.55, frame: 'metal#2c2f33', cornice: false }));
  b.gable(0, H + 0.3, -0.4, w, 8.6, 2.1, `darktile${LDN.slate}`, { over: 0.1, wall });
}

// iron footbridge between the warehouses of Shad Thames
function shadBridge(b, span) {
  const iron = 'metal#2d3236';
  b.box(-span / 2, -0.15, -0.8, span / 2, 0, 0.8, 'wood#6a5036', { bottom: true });
  for (const z of [-0.8, 0.8]) {
    b.beam(V(-span / 2, 1.1, z), V(span / 2, 1.1, z), 0.09, iron).beam(V(-span / 2, -0.1, z), V(span / 2, -0.1, z), 0.14, iron);
    for (let x = -span / 2; x < span / 2 - 1; x += 1.3) {
      b.beam(V(x, 0, z), V(x, 1.1, z), 0.06, iron).beam(V(x, 0, z), V(x + 1.3, 1.1, z), 0.045, iron).beam(V(x, 1.1, z), V(x + 1.3, 0, z), 0.045, iron);
    }
  }
}

// a red double-decker, front towards -z (traffic part)
function redBus(b, side, front) {
  const red = { l: 'paint', c: '#b3101c', rough: 0.25, metal: 0.15 }, black = 'paint#14161a', glass = { l: 'glass', c: '#31404a', glow: 0, cell: 2 };
  const L = 5.3, W = 1.26;
  b.at(0, 0, 0, PI / 2, () => extrude(b, [[-L, 0.45], [L - 0.15, 0.45], [L, 0.8], [L, 3.9], [L - 0.4, 4.3], [L - 1.2, 4.4], [-L + 0.6, 4.4], [-L + 0.1, 4.15], [-L, 3.7]], -W, W, red));
  for (const [y0, y1] of [[1.55, 2.5], [3.0, 3.85]]) {
    for (const k of [-1, 1]) {
      for (let z = -4.6; z < 4.4; z += 1.12) {
        const q = [V(k * (W + 0.012), y0, z + 0.98), V(k * (W + 0.012), y0, z), V(k * (W + 0.012), y1, z), V(k * (W + 0.012), y1, z + 0.98)];
        if (k > 0) b.quad(q[0], q[1], q[2], q[3], 'glass#aebccc'); else b.quad(q[1], q[0], q[3], q[2], 'glass#aebccc');
      }
    }
    b.quad(V(1.12, y0, -L - 0.012), V(-1.12, y0, -L - 0.012), V(-1.12, y1, -L - 0.012), V(1.12, y1, -L - 0.012), 'glass#9fb0c2');
    b.quad(V(-1.1, y0, L + 0.012), V(1.1, y0, L + 0.012), V(1.1, y1 - 0.1, L + 0.012), V(-1.1, y1 - 0.1, L + 0.012), 'glass#8fa0b2');
  }
  b.box(-W - 0.02, 2.55, -L - 0.01, W + 0.02, 2.72, L + 0.01, 'paint#e8d9a8', { top: false });
  b.at(0, 2.78, -L - 0.03, PI, () => b.sign(front, 0, 0, 0, { width: 1.5, back: true, edge: black }));
  for (const k of [-1, 1]) b.sign(side, k * (W + 0.03), 2.73, 0, { ry: (k * PI) / 2, width: 4.6, back: false });
  b.quad(V(W + 0.02, 0.45, -3.6), V(W + 0.02, 0.45, -4.7), V(W + 0.02, 2.45, -4.7), V(W + 0.02, 2.45, -3.6), 'glass#8899aa');
  for (const z of [-3.6, 3.4]) for (const k of [-1, 1]) {
    b.at(k * (W - 0.12), 0.5, z, 0, () => {
      b.mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.34, 14).rotateZ(PI / 2), 'paint#151515');
      b.mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.36, 10).rotateZ(PI / 2), 'metal#c8ccd2');
    });
  }
  for (const k of [-0.85, 0.85]) {
    blob(b, k, 1.0, -L - 0.01, 0.14, 0.11, 0.05, { l: 'glass', c: '#fff2c8', glow: 2 }, { small: true });
    blob(b, k, 1.0, L + 0.01, 0.1, 0.13, 0.04, { l: 'glass', c: '#ff3020', glow: 1.5 }, { small: true });
  }
  b.quad(V(0.9, 0.55, -L - 0.014), V(-0.9, 0.55, -L - 0.014), V(-0.9, 1.3, -L - 0.014), V(0.9, 1.3, -L - 0.014), black);
}

// a London black cab (hackney carriage shape, no maker's mark), front towards -z
function blackCab(b) {
  const paint = { l: 'paint', c: '#0e1013', rough: 0.15, metal: 0.35 }, glass = 'glass#8798a8';
  b.at(0, 0, 0, PI / 2, () => extrude(b, [[-2.25, 0.42], [2.18, 0.42], [2.32, 0.6], [2.26, 0.98], [1.55, 1.14], [0.95, 1.2], [0.5, 1.82], [-0.2, 1.95], [-1.45, 1.9], [-2.1, 1.3], [-2.3, 0.85]], -0.9, 0.9, paint));
  for (const k of [-1, 1]) {
    for (const [z0, z1] of [[-0.55, 0.35], [0.45, 1.35]]) {
      const x = k * 0.91, q = [V(x, 1.22, z1), V(x, 1.22, z0), V(x, 1.76, z0), V(x, 1.76, z1)];
      if (k > 0) b.quad(...q, glass); else b.quad(q[1], q[0], q[3], q[2], glass);
    }
    for (const z of [-1.45, 1.5]) b.at(k * 0.82, 0.38, z, 0, () => {
      b.mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.24, 14).rotateZ(PI / 2), 'paint#141414');
      b.mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.26, 10).rotateZ(PI / 2), 'metal#d0d4da');
    });
    blob(b, k * 0.66, 0.82, -2.3, 0.15, 0.13, 0.06, { l: 'glass', c: '#fff2c8', glow: 2 }, { small: true });
    blob(b, k * 0.72, 0.9, 2.28, 0.09, 0.14, 0.04, { l: 'glass', c: '#ff3020', glow: 1.5 }, { small: true });
  }
  b.quad(V(0.76, 1.24, -0.93), V(-0.76, 1.24, -0.93), V(-0.7, 1.76, -0.55), V(0.7, 1.76, -0.55), glass);
  b.quad(V(-0.66, 1.34, 1.99), V(0.66, 1.34, 1.99), V(0.66, 1.78, 1.56), V(-0.66, 1.78, 1.56), glass);
  b.box(-0.3, 1.93, -0.35, 0.3, 2.14, -0.12, { l: 'glass', c: '#ffb52e', glow: 2.4 });
  b.box(-0.4, 0.55, -2.36, 0.4, 0.82, -2.28, 'metal#c8ccd2');
}

function phoneBox(b, sign) {
  const red = 'paint#b0121e';
  b.box(-0.48, 0, -0.48, 0.48, 0.14, 0.48, 'stone#8a847a');
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box(sx * 0.45 - 0.06, 0.14, sz * 0.45 - 0.06, sx * 0.45 + 0.06, 2.4, sz * 0.45 + 0.06, red);
  for (let k = 0; k < 4; k++) b.at(0, 0, 0, (k * PI) / 2, () => {
    b.quad(V(-0.39, 0.3, 0.44), V(0.39, 0.3, 0.44), V(0.39, 2.1, 0.44), V(-0.39, 2.1, 0.44), { l: 'glass', c: '#c8d0d0', glow: 0.5 });
    for (let y = 0.52; y < 2.1; y += 0.27) b.box(-0.39, y, 0.43, 0.39, y + 0.035, 0.475, red);
    for (const x of [-0.14, 0.14]) b.box(x - 0.015, 0.3, 0.43, x + 0.015, 2.1, 0.475, red);
    b.box(-0.45, 0.14, 0.43, 0.45, 0.34, 0.5, red);
    b.sign(sign, 0, 2.22, 0.47, { width: 0.72, back: false });
  });
  b.box(-0.54, 2.36, -0.54, 0.54, 2.5, 0.54, red);
  b.dome(0, 2.48, 0, 0.55, red, { h: 0.22, seg: 14, steps: 3 });
}
function pillarBox(b) {
  const red = 'paint#b4101e';
  b.cyl(0, -0.1, 0, 0.31, 0.31, 0.25, 'paint#141414', { seg: 14 }).cyl(0, 0.14, 0, 0.27, 0.27, 1.22, red, { seg: 16 });
  b.cyl(0, 1.34, 0, 0.33, 0.33, 0.1, red, { seg: 16 });
  b.dome(0, 1.44, 0, 0.31, red, { h: 0.17, seg: 16, steps: 3 });
  b.box(-0.13, 1.14, 0.24, 0.13, 1.19, 0.29, 'paint#050505');
  b.box(-0.09, 0.72, 0.25, 0.09, 0.95, 0.285, 'paint#f2efe6');
}
// zebra-crossing beacon: black and white post with an amber globe
function belisha(b) {
  for (let i = 0; i < 7; i++) b.cyl(0, i * 0.34, 0, 0.06, 0.06, 0.34, i % 2 ? 'paint#f2efe6' : 'paint#111111', { seg: 8, cap: false });
  blob(b, 0, 2.58, 0, 0.2, 0.2, 0.2, { l: 'glass', c: '#ff9b1a', glow: 3 });
}
function tubeEntrance(b, sign) {
  const iron = 'metal#1c2a33';
  b.box(-1.9, -0.2, -2.3, 1.9, 0.12, 2.3, 'stone#8d877c');
  for (const x of [-1.8, 1.8]) b.at(x, 0.1, 0, PI / 2, () => ironRail(b, 4.4, { h: 1.1 }));
  b.at(0, 0.1, -2.2, 0, () => ironRail(b, 3.6, { h: 1.1 }));
  for (let i = 0; i < 7; i++) b.box(-1.6, -1.2 - i * 0.2, 1.4 - i * 0.45, 1.6, 0.1 - i * 0.2, 1.85 - i * 0.45, 'stone#6d685f');
  for (const x of [-1.75, 1.75]) b.cyl(x, 0, 2.2, 0.07, 0.06, 2.9, iron, { seg: 8 });
  b.box(-1.8, 2.55, 2.14, 1.8, 3.15, 2.26, 'paint#1c3f94');
  b.sign(sign, 0, 2.85, 2.28, { width: 3.4, back: false });
  for (const x of [-1.75, 1.75]) blob(b, x, 3.05, 2.2, 0.16, 0.16, 0.16, { l: 'glass', c: '#fff2d0', glow: 2.5 }, { small: true });
}
function pigeons(b, rnd, n = 24, r = 3.5) {
  for (let i = 0; i < n; i++) {
    const x = (rnd() - 0.5) * r * 2, z = (rnd() - 0.5) * r * 2, a = rnd() * TAU;
    b.at(x, 0, z, a, () => {
      blob(b, 0, 0.12, 0, 0.07, 0.07, 0.13, rnd() < 0.7 ? 'fabric#6f757f' : 'fabric#8a8078', { small: true });
      blob(b, 0, 0.22, 0.09, 0.04, 0.045, 0.045, 'fabric#4a5560', { small: true });
      b.blade(V(-0.03, 0.14, -0.1), V(0.03, 0.14, -0.1), V(0, 0.1, -0.24), 'fabric#4f555e');
    });
  }
}
// bronze statue of a statesman on a stone plinth (an invented figure)
function statue(b, rnd) {
  b.box(-1.2, -0.3, -1.2, 1.2, 0.4, 1.2, 'stone#a89e8e').box(-0.85, 0.4, -0.85, 0.85, 3.2, 0.85, 'stone#c4bca8').box(-1.0, 3.2, -1.0, 1.0, 3.5, 1.0, 'stone#a89e8e');
  person(b, { y: 3.5, h: 2.7, coat: '#3c463f', legs: '#343d37', skin: '#414b44', hair: '#343d37', shoe: '#2c342f', skirt: '#3a443d', arms: rnd() < 0.5 ? 'wave' : 'down' });
}
// Thames sightseeing launch along x
function launch(b) {
  b.hull(0, 0, 0, 22, 5, 1.6, 'paint#1f2f4c', { sheer: 0.6, rim: 'paint#f0ece0', deck: 'wood#a8885a', stern: 0.6 });
  b.box(-7, 1.6, -2, 5, 2.0, 2, 'paint#f2efe8');
  for (let x = -6.6; x < 4.6; x += 1.4) for (const z of [-2.01, 2.01]) b.quad(V(z > 0 ? x : x + 1.1, 2.0, z), V(z > 0 ? x + 1.1 : x, 2.0, z), V(z > 0 ? x + 1.1 : x, 3.0, z), V(z > 0 ? x : x + 1.1, 3.0, z), { l: 'window', cell: 4 });
  b.box(-7, 3.0, -2.05, 5, 3.15, 2.05, 'paint#f2efe8');
  b.railing(V(-7, 3.15, 2), V(5, 3.15, 2), 0.9, 'paint#f2efe8', { gap: 1.2 });
  b.railing(V(-7, 3.15, -2), V(5, 3.15, -2), 0.9, 'paint#f2efe8', { gap: 1.2 });
  for (let i = 0; i < 10; i++) person(b, { x: -5.5 + i * 1.1, y: 3.1, z: (i % 2 ? 1 : -1) * 1.2, pose: 'sit', coat: ['#8a2a2a', '#2a4a7a', '#e0d8c8', '#3a6a4a'][i % 4], ry: (i % 2 ? 0 : PI) });
}
function sturgeonLamp(b) {
  const bronze = 'metal#1f2a24';
  b.box(-0.45, 0, -0.45, 0.45, 0.7, 0.45, 'stone#8d877c');
  for (let i = 0; i < 2; i++) {
    let prev = V(0.22, 0.7, 0);
    for (let k = 1; k <= 14; k++) {
      const a = k * 0.55 + i * PI, r = 0.22 - k * 0.006, p = V(Math.cos(a) * r, 0.7 + k * 0.13, Math.sin(a) * r);
      limb(b, prev, p, 0.1 - k * 0.004, 0.098 - k * 0.004, bronze, 5);
      prev = p;
    }
  }
  b.cyl(0, 0.7, 0, 0.08, 0.06, 3, bronze, { seg: 8 });
  blob(b, 0, 3.95, 0, 0.26, 0.33, 0.26, { l: 'glass', c: '#ffe6b4', glow: 2.6 });
  b.pyramid(0, 4.25, 0, 0.34, 0.34, 0.3, bronze);
}

const LDN_BRIDGE_A = 3260, LDN_TOWER = 4640, LDN_SPAN = 61;
const ldnHeight = (s) => 5 + 2.6 * smooth(LDN_BRIDGE_A - 60, LDN_BRIDGE_A + 90, s) * (1 - smooth(LDN_BRIDGE_A + 200, LDN_BRIDGE_A + 420, s))
  + 3.6 * smooth(LDN_TOWER - 190, LDN_TOWER - 30, s) * (1 - smooth(LDN_TOWER + 110, LDN_TOWER + 290, s));

async function londonInit(assets, kit) {
  const R = kit.rng(101), fx = effects(kit);
  const serif = kit.fonts.serif;
  const board = (lines, w, h, bg, fg = '#f4ead0', o = {}) => kit.sign({ w, h, lines, bg, fg, border: o.border ?? fg, lit: o.lit ?? 0.3, wear: 0.6, font: o.font });
  const fascia = (text, bg, fg) => board([{ t: text, size: 0.36, font: serif }], 6.2, 0.55, bg, fg, { border: bg });
  const shops = [
    ['#17324a', 'ANTIQUES & BOOKS'], ['#6a1f2a', 'THE TEA ROOMS'], ['#1f4636', 'GREENGROCER'], ['#2a2a2e', 'RECORDS · VINTAGE'],
    ['#24406a', 'FISH & CHIPS'], ['#5a2a4a', 'FLOWERS'],
  ];
  const shopSigns = shops.map(([bg, t]) => fascia(t, bg, '#f2dc9a'));
  const pubSign = fascia('THE RED LION', '#1d3b2a', '#e4bd55');
  const pubHang = kit.sign({
    w: 0.9, h: 1.1, bg: '#1d3b2a', fg: '#e4bd55', border: '#e4bd55', lines: [], lit: 0.2,
    paint(g, pw, ph) {
      g.fillStyle = '#c0291f'; g.beginPath(); g.ellipse(pw * 0.5, ph * 0.52, pw * 0.2, ph * 0.2, 0, 0, TAU); g.fill();
      g.beginPath(); g.arc(pw * 0.5, ph * 0.29, pw * 0.15, 0, TAU); g.fill();
      g.strokeStyle = '#c0291f'; g.lineWidth = pw * 0.06; g.beginPath(); g.moveTo(pw * 0.68, ph * 0.55); g.quadraticCurveTo(pw * 0.92, ph * 0.3, pw * 0.72, ph * 0.18); g.stroke();
      g.fillStyle = '#e4bd55'; g.font = `700 ${ph * 0.11}px ${serif}`; g.textAlign = 'center'; g.fillText('RED LION', pw / 2, ph * 0.88);
    },
  });
  const clockFace = kit.sign({
    w: 5.6, h: 5.6, bg: '#d9bd86', lines: [], lit: 0.85, wear: 0.1, ppm: 90,
    paint(g, pw) {
      const c = pw / 2;
      g.fillStyle = '#f3efdf'; g.beginPath(); g.arc(c, c, c * 0.95, 0, TAU); g.fill();
      g.strokeStyle = '#1d2a52'; g.lineWidth = pw * 0.028; g.beginPath(); g.arc(c, c, c * 0.93, 0, TAU); g.stroke();
      g.lineWidth = pw * 0.012; g.beginPath(); g.arc(c, c, c * 0.68, 0, TAU); g.stroke(); g.beginPath(); g.arc(c, c, c * 0.3, 0, TAU); g.stroke();
      for (let i = 0; i < 24; i++) { const a = (i / 24) * TAU; g.beginPath(); g.moveTo(c + Math.cos(a) * c * 0.3, c + Math.sin(a) * c * 0.3); g.lineTo(c + Math.cos(a) * c * 0.68, c + Math.sin(a) * c * 0.68); g.lineWidth = pw * 0.006; g.stroke(); }
      g.fillStyle = '#1d2a52'; g.font = `700 ${pw * 0.085}px ${serif}`; g.textAlign = 'center'; g.textBaseline = 'middle';
      ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'].forEach((n, i) => {
        const a = (i / 12) * TAU - PI / 2;
        g.save(); g.translate(c + Math.cos(a) * c * 0.8, c + Math.sin(a) * c * 0.8); g.rotate(a + PI / 2); g.fillText(n, 0, 0); g.restore();
      });
      const hand = (a, len, w) => { g.strokeStyle = '#101632'; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(c - Math.cos(a) * len * 0.18, c - Math.sin(a) * len * 0.18); g.lineTo(c + Math.cos(a) * len, c + Math.sin(a) * len); g.stroke(); };
      hand((-60) * PI / 180, c * 0.56, pw * 0.035); hand((-148) * PI / 180, c * 0.84, pw * 0.022);
      g.fillStyle = '#101632'; g.beginPath(); g.arc(c, c, pw * 0.035, 0, TAU); g.fill();
    },
  });
  const theatreTitle = board([{ t: 'THE TEMPEST · W. SHAKESPEARE', size: 0.4, font: serif }], 11, 0.6, '#f4ecd8', '#7a1420', { lit: 0.9 });
  const vertical = kit.sign({ w: 0.9, h: 5.2, bg: '#7a1420', fg: '#ffe9b0', border: '#ffe9b0', lines: 'THEATRE'.split('').map((t) => ({ t, size: 0.52, font: serif })), lit: 0.9, ppm: 90 });
  const busSide = board([{ t: 'SEE LONDON BY BUS', size: 0.3 }], 4.6, 0.42, '#e9d9a4', '#7a1018', { border: '#e9d9a4' });
  const busFront = board([{ t: '15  TRAFALGAR SQ', size: 0.2 }], 1.5, 0.32, '#0c0e10', '#ffe27a', { lit: 1, border: '#0c0e10' });
  const phoneSign = board([{ t: 'TELEPHONE', size: 0.09 }], 0.72, 0.13, '#f4f0e2', '#141414', { lit: 0.8 });
  const tubeSign = board([{ t: 'UNDERGROUND', size: 0.3 }], 3.4, 0.45, '#1c3f94', '#ffffff', { lit: 0.7, border: '#1c3f94' });
  const stallSign = board([{ t: 'PORTOBELLO ROAD W11', size: 0.2, font: serif }], 2.6, 0.36, '#f4f2ea', '#141414', { border: '#141414' });
  const street = (text, w = 3.2) => board([{ t: text, size: 0.24, font: serif }], w, 0.42, '#f6f4ec', '#111111', { border: '#111111', lit: 0.12 });
  const streets = { porto: street('PORTOBELLO ROAD W11'), shaft: street('SHAFTESBURY AVE. W1'), traf: street('TRAFALGAR SQUARE SW1'), hall: street('WHITEHALL SW1', 2.6), west: street('WESTMINSTER BRIDGE SE1'), south: street('SOUTH BANK SE1', 2.6), shad: street('SHAD THAMES SE1', 2.8) };

  const parts = {};
  await makeParts(kit, parts, {
    enl_pastel0: (b) => terrace(b, kit.rng(1), { paint: PASTEL[0], door: '#2f5d7a', portico: false }),
    enl_pastel1: (b) => terrace(b, kit.rng(2), { paint: PASTEL[1], door: '#e8c23a', portico: false }),
    enl_pastel2: (b) => terrace(b, kit.rng(3), { paint: PASTEL[2], door: '#8a2a2a' }),
    enl_pastel3: (b) => terrace(b, kit.rng(4), { paint: PASTEL[3], door: '#2a3a5a', portico: false, dormer: true }),
    enl_terrace: (b) => terrace(b, kit.rng(5), { door: '#111418' }),
    enl_terrace2: (b) => terrace(b, kit.rng(6), { brick: LDN.red, door: '#8a1a22', dormer: true }),
    enl_shop0: (b) => londonShop(b, kit.rng(7), { fascia: shops[0][0], sign: shopSigns[0] }),
    enl_shop1: (b) => londonShop(b, kit.rng(8), { fascia: shops[1][0], sign: shopSigns[1], awning: '#a8262c', brick: LDN.red }),
    enl_shop2: (b) => londonShop(b, kit.rng(9), { fascia: shops[2][0], sign: shopSigns[2], awning: '#2e6a4a', render: '#e9e2d0' }),
    enl_shop3: (b) => londonShop(b, kit.rng(10), { fascia: shops[3][0], sign: shopSigns[3], brick: '#8a6a4a' }),
    enl_shop4: (b) => londonShop(b, kit.rng(11), { fascia: shops[4][0], sign: shopSigns[4], awning: '#24406a' }),
    enl_shop5: (b) => londonShop(b, kit.rng(12), { fascia: shops[5][0], sign: shopSigns[5], awning: '#7a3a6a', render: '#d8c4c0' }),
    enl_ministry: (b) => ministry(b, kit.rng(13)),
    enl_warehouse0: (b) => warehouse(b, kit.rng(14), {}),
    enl_warehouse1: (b) => warehouse(b, kit.rng(15), { floors: 4, brick: '#b08a5a' }),
    enl_rail: (b) => ironRail(b, 8),
    enl_lamp: (b) => lamp(b, 'london'),
    enl_plane: [(b) => tree(b, kit.rng(16), { h: 13, crown: 5, trunk: 'bark#b9b49c', patches: ['#d8d2b4', '#8c8a6a', '#a8a284'] }), (b) => tree(b, kit.rng(16), { h: 13, crown: 5, trunk: 'bark#b9b49c', far: true })],
    enl_walker: { fn: (b) => person(b, { pose: 'walk', tint: true, hair: '#3a2a1c' }) },
    enl_walker2: { fn: (b) => person(b, { pose: 'walk', tint: true, hat: 'cap', hatColour: '#2a2a30', legs: '#3b4a63', h: 1.8 }) },
    enl_stander: { fn: (b) => person(b, { tint: true, skirt: '#2a2c33', hair: '#7a5a34', h: 1.66 }) },
    enl_sitter: { fn: (b) => person(b, { pose: 'sit', tint: true, hair: '#141210' }) },
    enl_bench: (b) => bench(b),
  });

  const make = async (table) => makeParts(kit, parts, table);
  await make({
    enl_bus: (b) => redBus(b, busSide, busFront),
    enl_cab: (b) => blackCab(b),
    enl_phone: (b) => phoneBox(b, phoneSign),
    enl_pillar: (b) => pillarBox(b),
    enl_belisha: (b) => belisha(b),
    enl_bigben: (b) => elizabethTower(b, clockFace),
    enl_palace: (b) => palaceBay(b),
    enl_victoria: (b) => victoriaTower(b),
    enl_stpaul: (b) => stPaul(b),
    enl_tbtower: (b) => bridgeTower(b),
    enl_tbabut: (b) => abutmentTower(b),
    enl_pub: (b) => londonPub(b, kit.rng(20), pubSign, pubHang),
    enl_theatre: (b) => theatre(b, kit.rng(21), theatreTitle, vertical),
  });
  await make({
    enl_nelson: (b) => nelson(b),
    enl_fountain: (b) => fountain(b),
    enl_guard: (b) => horseGuard(b, kit.rng(22)),
    enl_guard2: (b) => horseGuard(b, kit.rng(23), { coat: '#1a2a5a', plume: '#b3141e' }),
    enl_sentry: (b) => sentryBox(b),
    enl_statue: (b) => statue(b, kit.rng(24)),
    enl_pigeons: { fn: (b) => pigeons(b, kit.rng(25), 40, 4), detail: true },
    enl_launch: (b) => launch(b),
    enl_tube: (b) => tubeEntrance(b, tubeSign),
    enl_sturgeon: (b) => sturgeonLamp(b),
  });

  const T = ['#b03038', '#24406a', '#e2d8c2', '#3f6b52', '#2c2c34', '#b9872e', '#7a4a7a', '#4a7aa0', '#8a8a90'];
  const walker = (f, s, d, rot = 0) => f.put(at(f.rnd, ['enl_walker', 'enl_walker2', 'enl_walker', 'enl_stander']), s, d, { rot: f.heading(s) + rot + (f.rnd() - 0.5) * 0.3, y: f.roadY(s) + 0.1, color: at(f.rnd, T) });
  const nameplate = (f, s, side, sign) => f.build((b) => {
    for (const x of [-sign.w / 2 + 0.3, sign.w / 2 - 0.3]) b.cyl(x, 0, 0, 0.04, 0.04, 2.4, `metal${LDN.iron}`, { seg: 6 });
    b.sign(sign, 0, 2.55, 0.02, { back: true, edge: `metal${LDN.iron}` });
  }, s, side * (f.half + 1.0), { face: 'driver', y: f.roadY(s) + 0.1 });

  // the two ranks of buildings along the streets
  const row = (f, s, side, list, width, d0, extra) => {
    const name = at(f.rnd, list), d = side * d0;
    if (!f.free(s, d, width / 2 - 0.3)) return;
    f.put(name, s, d, { face: 'road', y: f.roadY(s) - 0.02, scale: [width / (extra || width), 1, 1] });
    f.reserve(s - width / 2, s + width / 2, d - 5, d + 5);
  };

  const populate = (f) => {
    const h = f.half;
    // double yellow lines at both kerbs
    f.build((b) => {
      for (let s = f.s0; s < f.s0 + f.length - 0.1; s += 4) {
        for (const k of [-1, 1]) for (const off of [0.22, 0.4]) {
          const P = (q, d) => V(f.roadX(q) - f.roadX(f.s0) + d, f.roadY(q) - f.roadY(f.s0) + 0.008, -(q - f.s0));
          const d = k * (h - off);
          b.quad(P(s, d - 0.055), P(s, d + 0.055), P(s + 4, d + 0.055), P(s + 4, d - 0.055), 'paint#d8a91c');
        }
      }
    }, f.s0, 0, { y: f.roadY(f.s0) }).position.x = f.roadX(f.s0);
    for (let s = f.s0; s < f.s0 + f.length; s += 1) {
      const seg = f.segmentAt(s), id = seg.id, pave = h + seg.pavement;
      if (id === 'notting') {
        if (s % 7 === 3) for (const side of [-1, 1]) row(f, s, side, ['enl_pastel0', 'enl_pastel1', 'enl_pastel2', 'enl_pastel3', 'enl_terrace', 'enl_pastel1', 'enl_pastel0'], 6.4, pave + 5.6, 6.4);
        if (s % 24 === 12) f.put('enl_plane', s, (s % 48 === 12 ? 1 : -1) * (h + 1.0), { scale: 0.6 + f.rnd() * 0.12, rot: f.rnd() * 6 });
        if (s % 6 === 1 && f.rnd() < 0.4) walker(f, s, (f.rnd() < 0.5 ? -1 : 1) * (h + 1.4 + f.rnd() * 1.6), f.rnd() < 0.5 ? 0 : PI);
      } else if (id === 'westend') {
        if (s % 8 === 4) for (const side of [-1, 1]) row(f, s, side, ['enl_shop0', 'enl_shop1', 'enl_shop2', 'enl_shop3', 'enl_shop4', 'enl_shop5'], 7.6, pave + 4.7, 7);
        if (s % 5 === 2 && f.rnd() < 0.7) walker(f, s, (f.rnd() < 0.5 ? -1 : 1) * (h + 0.9 + f.rnd() * 2.2), f.rnd() < 0.5 ? 0 : PI);
        if (s % 40 === 20) for (const side of [-1, 1]) f.put('enl_lamp', s, side * (h + 0.6), { y: f.roadY(s) + 0.08 });
      } else if (id === 'whitehall') {
        if (s % 19 === 8) for (const side of [-1, 1]) if (!(side > 0 && s > 3130)) row(f, s, side, ['enl_ministry'], 18, pave + 7.5, 17);
        if (s % 14 === 2) for (const side of [-1, 1]) f.put('enl_plane', s, side * (h + 1.3), { scale: 0.78 + f.rnd() * 0.15, rot: f.rnd() * 6 });
        if (s % 9 === 5 && f.rnd() < 0.5) walker(f, s, (f.rnd() < 0.5 ? -1 : 1) * (h + 1.8 + f.rnd() * 1.4), f.rnd() < 0.5 ? 0 : PI);
        if (s % 36 === 18) for (const side of [-1, 1]) f.put('enl_lamp', s, side * (h + 0.6), { y: f.roadY(s) + 0.08 });
      } else if (id === 'trafalgar') {
        if (s % 9 === 4) walker(f, s, (f.rnd() < 0.5 ? -1 : 1) * (h + 1.2 + f.rnd() * 4), f.rnd() * 6);
        if (s % 19 === 9 && s > 2000) row(f, s, -1, ['enl_shop1', 'enl_ministry'], 13, pave + 24, 12);
        if (s % 32 === 16) for (const side of [-1, 1]) f.put('enl_lamp', s, side * (h + 0.6), { y: f.roadY(s) + 0.08 });
      } else if (seg.bridge) {
        if (s % 22 === 11) for (const side of [-1, 1]) f.put('enl_lamp', s, side * (h + seg.pavement - 0.2), { y: f.roadY(s) + 0.05 });
        if (s % 11 === 3 && f.rnd() < 0.5) walker(f, s, (f.rnd() < 0.5 ? -1 : 1) * (h + 1.1 + f.rnd() * 1.6), f.rnd() < 0.5 ? 0 : PI);
      } else if (id === 'southbank') {
        if (s % 17 === 6) f.put('enl_sturgeon', s, -(h + seg.pavement - 0.3), { y: f.roadY(s) + 0.08 });
        if (s % 6 === 0) f.put('enl_rail', s, -(h + seg.pavement + 0.55), { rot: f.heading(s) + PI / 2, y: f.roadY(s) - 0.05 });
        if (s % 15 === 3) f.put('enl_plane', s, -(h + 1.4), { scale: 0.62, rot: f.rnd() * 6 });
        if (s % 7 === 1 && f.rnd() < 0.55) walker(f, s, -(h + 1.3 + f.rnd() * 2), f.rnd() < 0.5 ? 0 : PI);
        if (s % 9 === 4) row(f, s, 1, ['enl_warehouse1', 'enl_shop0', 'enl_shop3', 'enl_warehouse0'], 8.4, pave + 7, 8);
        if (s % 26 === 13) for (let k = 0; k < 4; k++) f.put(at(f.rnd, ['enl_warehouse0', 'enl_warehouse1', 'enl_terrace2', 'enl_terrace']), s + k * 6, -(240 + f.rnd() * 30), { face: 'road', y: f.level + 1.2, scale: 1.2 + f.rnd() * 0.7 });
      } else if (id === 'shad') {
        if (s % 11 === 5) for (const side of [-1, 1]) row(f, s, side, ['enl_warehouse0', 'enl_warehouse1'], 11, pave + 4.9, 11);
        if (s % 34 === 17) f.build((b) => shadBridge(b, (pave + 0.1) * 2), s, 0, { y: f.roadY(s) + (s % 68 === 17 ? 8.6 : 11.8), face: 'driver' });
        if (s % 13 === 6 && f.rnd() < 0.6) walker(f, s, (f.rnd() < 0.5 ? -1 : 1) * (h + 0.6 + f.rnd() * 0.6), f.rnd() < 0.5 ? 0 : PI);
      }
    }
  };

  const events = {
    market(f) {
      const cloths = [['#b3232c', '#f0ebe0'], ['#24508a', '#f0ebe0'], ['#2f6a44', '#f0ebe0'], ['#e0a21c', '#7a2a2a']];
      for (let k = 0; k < 6; k++) {
        f.build((b) => {
          stall(b, cloths[k % 4], (q) => {
            for (let i = 0; i < 26; i++) {
              const x = -1.05 + (i % 9) * 0.25 + f.rnd() * 0.05, z = -0.35 + (i / 9 | 0) * 0.3;
              if (k % 2) blob(q, x, 0.92, z, 0.08, 0.08, 0.08, `paint${at(f.rnd, ['#d8391c', '#f0a018', '#7aa028', '#c8c020', '#6a2a6a'])}`, { small: true });
              else if (f.rnd() < 0.5) q.cyl(x, 0.84, z, 0.05, 0.07, 0.2 + f.rnd() * 0.12, `metal${at(f.rnd, ['#c9a227', '#c8ccd2', '#a8603a'])}`, { seg: 7 });
              else q.box(x - 0.1, 0.84, z - 0.08, x + 0.1, 0.9 + f.rnd() * 0.1, z + 0.08, `fabric${at(f.rnd, ['#6a2a22', '#2a3a5a', '#2f4a32', '#b9a278'])}`);
            }
          });
          if (k === 2) b.sign(stallSign, 0, 2.3, 0.8, { back: true });
        }, f.at + k * 3.3, f.half + 2.3, { face: 'road', y: f.roadY(f.at + k * 3.3) + 0.1 });
        f.put('enl_stander', f.at + k * 3.3 + 0.4, f.half + 3.5, { face: 'road', y: f.roadY(f.at) + 0.1, color: at(f.rnd, T) });
        walker(f, f.at + k * 3.3 + 1.4, f.half + 1.0, f.rnd() < 0.5 ? 0 : PI);
      }
      nameplate(f, f.at - 7, -1, streets.porto);
    },
    busker(f) {
      const s = f.at;
      f.build((b) => {
        person(b, { coat: '#6a3a22', legs: '#33415a', hat: 'brim', hatColour: '#3a2a1a', arms: 'front' });
        blob(b, 0.02, 1.08, 0.3, 0.2, 0.24, 0.07, 'wood#b8742c');
        blob(b, 0.02, 1.32, 0.3, 0.13, 0.15, 0.065, 'wood#b8742c');
        b.beam(V(0.02, 1.4, 0.3), V(0.55, 1.68, 0.3), 0.055, 'wood#4a2a18');
        b.box(-0.45, 0, 0.55, 0.45, 0.12, 0.95, 'fabric#1a1a1c').box(-0.4, 0.11, 0.6, 0.4, 0.13, 0.9, 'fabric#7a1a20');
      }, s, f.half + 2.2, { face: 'road', y: f.roadY(s) + 0.1 });
      for (let i = 0; i < 5; i++) f.put(i % 2 ? 'enl_stander' : 'enl_walker', s - 1.6 + i * 0.8, f.half + 3.6 + (i % 2) * 0.5, { face: 'road', y: f.roadY(s) + 0.1, color: at(f.rnd, T) });
      f.put('enl_bench', s + 6, f.half + 2.6, { face: 'road', y: f.roadY(s) + 0.1 });
      f.put('enl_sitter', s + 6, f.half + 2.55, { face: 'road', y: f.roadY(s) + 0.08, color: '#b9872e' });
    },
    phonebox(f) {
      const s = f.at, d = -(f.half + 1.0), y = f.roadY(s) + 0.1;
      f.put('enl_phone', s, d, { face: 'road', y });
      f.put('enl_phone', s + 1.3, d, { face: 'road', y });
      f.put('enl_pillar', s - 3, -(f.half + 0.8), { face: 'road', y });
      walker(f, s + 4, -(f.half + 1.4), PI);
      walker(f, s - 6, -(f.half + 2), 0);
      f.put('enl_pillar', s + 36, f.half + 0.8, { face: 'road', y: f.roadY(s + 36) + 0.1 });
    },
    florist(f) {
      for (let k = 0; k < 3; k++) {
        const s = f.at + k * 3.2;
        f.build((b) => {
          for (let t = 0; t < 3; t++) {
            b.box(-1.4, t * 0.34, -t * 0.34 - 0.2, 1.4, t * 0.34 + 0.34, -t * 0.34 + 0.14, 'wood#6a4c30');
            for (let i = 0; i < 6; i++) {
              const x = -1.18 + i * 0.47;
              b.cyl(x, t * 0.34 + 0.34, -t * 0.34 - 0.03, 0.12, 0.15, 0.28, 'metal#8a9298', { seg: 8, cap: false });
              leafCloud(b, f.rnd, x, t * 0.34 + 0.76, -t * 0.34 - 0.03, 0.19, 0.17, 0.19, 30, ['leaf#3f6b24', `paint${at(f.rnd, ['#d8202e', '#f4a0c0', '#ffd83a', '#f4f0e6', '#7a5ad0', '#ff7a2a'])}`, `paint${at(f.rnd, ['#d8202e', '#f4a0c0', '#ffd83a', '#f4f0e6', '#7a5ad0'])}`], 0.085);
            }
          }
        }, s, f.half + 2.9, { face: 'road', y: f.roadY(s) + 0.1 });
      }
      f.put('enl_stander', f.at + 1.6, f.half + 1.7, { face: 'driver', y: f.roadY(f.at) + 0.1, color: '#3f6b52' });
      walker(f, f.at + 9, f.half + 1.6, PI);
    },
    square(f) {
      // a garden square behind railings on the left
      for (let s = f.at - 20; s <= f.at + 28; s += 8) f.put('enl_rail', s, -(f.half + 4), { rot: f.heading(s) + PI / 2, y: f.roadY(s) + 0.05 });
      for (let i = 0; i < 9; i++) f.put('enl_plane', f.at - 18 + i * 6 + f.rnd() * 3, -(f.half + 9 + f.rnd() * 14), { scale: 0.6 + f.rnd() * 0.35, rot: f.rnd() * 6, y: f.roadY(f.at) - 0.1 });
      for (let i = 0; i < 5; i++) {
        const s = f.at - 14 + i * 9;
        f.put('enl_bench', s, -(f.half + 5.5), { face: 'road', y: f.roadY(s) - 0.05 });
        if (i % 2) f.put('enl_sitter', s, -(f.half + 5.55), { face: 'road', y: f.roadY(s) - 0.07, color: at(f.rnd, T) });
      }
      f.build((b) => { for (let i = 0; i < 14; i++) b.at((f.rnd() - 0.5) * 24, 0, (f.rnd() - 0.5) * 9, 0, () => shrub(b, f.rnd, { r: 0.9, h: 1, n: 90, blooms: i % 3 ? null : ['paint#f0e0ea', 'paint#d8569a'] })); }, f.at, -(f.half + 8), { y: f.roadY(f.at) - 0.1, rot: PI / 2 });
    },
    busstop(f) {
      const s = f.at, y = f.roadY(s) + 0.1;
      f.build((b) => {
        for (const x of [-1.7, 1.7]) b.beam(V(x, 0, -0.5), V(x, 2.4, -0.5), 0.09, `metal${LDN.iron}`);
        b.box(-1.9, 2.4, -0.8, 1.9, 2.52, 0.55, 'paint#22262a');
        b.quad(V(-1.7, 0.3, -0.52), V(1.7, 0.3, -0.52), V(1.7, 2.3, -0.52), V(-1.7, 2.3, -0.52), { l: 'glass', c: '#b8c8d0', glow: 0.15 }, { double: true });
        b.cyl(2.5, 0, 0.3, 0.05, 0.05, 2.9, `metal${LDN.iron}`, { seg: 7 });
        b.box(2.25, 2.55, 0.27, 2.75, 3.05, 0.33, 'paint#b3101c');
      }, s, -(f.half + 2.2), { face: 'road', y });
      for (let i = 0; i < 4; i++) f.put(i % 2 ? 'enl_stander' : 'enl_walker', s - 1.5 + i * 1.0, -(f.half + 1.4 + (i % 2) * 0.4), { face: 'road', y, color: at(f.rnd, T) });
      const bus = f.add(meshOf(parts.enl_bus), s + 9, -(f.half - 1.25), { y: f.roadY(s + 9) });
      bus.rotation.y = f.heading(s + 9) + PI;
    },
    pub(f) {
      const s = f.at + 6;
      f.put('enl_pub', s, f.half + f.route.segmentAt(s).pavement + 4.7, { face: 'road', y: f.roadY(s) - 0.02 });
      for (let i = 0; i < 7; i++) {
        const q = s - 4 + i * 1.3;
        f.put(i % 3 ? 'enl_stander' : 'enl_walker', q, f.half + 2.2 + (i % 2) * 0.8, { rot: f.rnd() * 6, y: f.roadY(q) + 0.1, color: at(f.rnd, T) });
      }
      f.build((b) => { for (const x of [-2.2, 2.2]) barrel(b, x, 0, 0, 0.36, 1.05); }, s, f.half + 2.9, { face: 'road', y: f.roadY(s) + 0.1 });
    },
    theatre(f) {
      f.put('enl_theatre', f.at + 10, f.half + f.route.segmentAt(f.at).pavement + 5.2, { face: 'road', y: f.roadY(f.at) - 0.02 });
      for (let i = 0; i < 16; i++) {
        const s = f.at + 1 + i * 1.15;
        f.put(i % 4 ? 'enl_stander' : 'enl_walker', s, f.half + 1.5 + (i % 3) * 0.45, { face: 'road', y: f.roadY(s) + 0.1, color: at(f.rnd, T) });
      }
      nameplate(f, f.at - 8, -1, streets.shaft);
    },
    tube(f) {
      f.put('enl_tube', f.at, -(f.half + 2.4), { face: 'driver', y: f.roadY(f.at) + 0.05 });
      for (let i = 0; i < 8; i++) walker(f, f.at - 6 + i * 1.8, -(f.half + 0.9 + (i % 3) * 1.2), i % 2 ? 0 : PI);
    },
    cafe(f) {
      for (let k = 0; k < 4; k++) {
        const s = f.at + k * 2.6, y = f.roadY(s) + 0.1;
        f.build((b) => {
          b.cyl(0, 0.7, 0, 0.36, 0.36, 0.04, 'metal#c8ccd2', { seg: 12 }).cyl(0, 0, 0, 0.03, 0.03, 0.7, `metal${LDN.iron}`, { seg: 6 });
          b.cyl(0.1, 0.74, 0.05, 0.04, 0.035, 0.1, 'paint#f4f2ec', { seg: 8 });
          person(b, { x: -0.62, pose: 'sit', ry: PI / 2, coat: at(f.rnd, T) });
          person(b, { x: 0.62, pose: 'sit', ry: -PI / 2, coat: at(f.rnd, T), hair: '#8a6a3a' });
          if (k % 2 === 0) {
            b.cyl(0.0, 0.74, -0.2, 0.025, 0.02, 1.6, 'wood#6a5036', { seg: 6 });
            b.lathe(0, 2.1, -0.2, [[1.15, 0], [0.7, 0.22], [0.02, 0.36]], `fabric${k ? '#2e5a46' : '#8a2a30'}`, { seg: 8, flat: true });
            b.lathe(0, 2.1, -0.2, [[0.02, 0.3], [1.15, -0.005]], 'fabric#cfc8b8', { seg: 8, flat: true });
          }
        }, s, f.half + 2.5, { face: 'road', y });
      }
    },
    zebra(f) {
      const s = f.at, y = f.roadY(s) + 0.012;
      f.build((b) => {
        for (let x = -f.half + 0.25; x < f.half - 0.2; x += 0.95) b.quad(V(x, 0, 1.6), V(x + 0.5, 0, 1.6), V(x + 0.5, 0, -1.6), V(x, 0, -1.6), 'paint#e9e6de');
      }, s, 0, { y, face: 'driver' });
      for (const k of [-1, 1]) {
        for (const ds of [-2.2, 2.2]) f.put('enl_belisha', s + ds, k * (f.half + 0.45), { y: f.roadY(s) + 0.1 });
        for (let i = 0; i < 4; i++) f.put('enl_stander', s - 1.2 + i * 0.8, k * (f.half + 0.9 + (i % 2) * 0.5), { face: 'road', y: f.roadY(s) + 0.1, color: at(f.rnd, T) });
      }
    },
    nelson(f) {
      const s = f.at, y = f.roadY(s) + 0.1;
      f.put('enl_nelson', s, f.half + 26, { face: 'road', y });
      for (const ds of [-30, 34]) f.put('enl_statue', s + ds, f.half + 17, { face: 'road', y });
      for (let i = 0; i < 26; i++) f.put(at(f.rnd, ['enl_stander', 'enl_walker', 'enl_walker2']), s - 20 + f.rnd() * 40, f.half + 3 + f.rnd() * 13, { rot: f.rnd() * 6, y, color: at(f.rnd, T) });
      f.put('enl_pigeons', s - 9, f.half + 9, { y });
      f.put('enl_pigeons', s + 11, f.half + 12, { y });
      nameplate(f, s - 46, 1, streets.traf);
      f.reserve(s - 40, s + 44, f.half + 2, f.half + 50);
    },
    fountains(f) {
      const s = f.at, y = f.roadY(s) + 0.1;
      const water = kit.water('#3f6f78');
      const updates = [];
      for (const ds of [0, 24]) {
        const d = f.half + 15;
        f.put('enl_fountain', s + ds, d, { y });
        const pool = f.own(new THREE.CircleGeometry(5.0, 28).rotateX(-PI / 2));
        f.add(new THREE.Mesh(pool, water), s + ds, d, { y: y + 0.42 });
        updates.push(fx.puffs(f, s + ds, d, y + 3.1, { n: 12, rise: 3.4, size: 0.9, speed: 0.55, spread: 0.4, opacity: 0.65, colour: '#ffffff' }));
        for (let k = 0; k < 8; k++) {
          const a = (k / 8) * TAU;
          updates.push(fx.puffs(f, s + ds + Math.cos(a) * 3.4, d + Math.sin(a) * 3.4, y + 0.5, { n: 4, rise: 1.3, size: 0.5, speed: 0.8, spread: 0.1, opacity: 0.6, colour: '#ffffff' }));
        }
      }
      f.put('enl_pigeons', s + 12, f.half + 7, { y });
      for (let i = 0; i < 10; i++) f.put('enl_sitter', s - 4 + i * 3.1, f.half + 9.6 + (i % 2), { rot: f.rnd() * 6, y: y + 0.12, color: at(f.rnd, T) });
      return { update: ({ t }) => updates.forEach((u) => u(t)) };
    },
    gallery(f) {
      // the long classical front with its pillared porch, closing the north side of the square
      const s = f.at, y = f.roadY(s) - 0.05;
      f.build((b) => {
        const stone = 'stone#ded8c6';
        b.box(-42, -2, -9, 42, 2.6, 0, 'stone#bbb4a2');
        for (let i = 0; i < 6; i++) b.box(-11, i * 0.42 - 0.4, 3.6 - i * 0.6, 11, i * 0.42 + 0.02, 4.2 - i * 0.6, stone);
        b.facade({ x0: -42, x1: -10, y0: 2.6, z: 0, floors: 1, fh: 9, bays: 8, wall: stone, win: 'archwindow', ww: 0.46, wh: 0.66, frame: 'stone#efeadc', cornice: false });
        b.facade({ x0: 10, x1: 42, y0: 2.6, z: 0, floors: 1, fh: 9, bays: 8, wall: stone, win: 'archwindow', ww: 0.46, wh: 0.66, frame: 'stone#efeadc', cornice: false });
        b.facade({ x0: -10, x1: 10, y0: 2.6, z: -1.6, floors: 1, fh: 9, bays: 5, wall: stone, win: 'archwindow', door: [1, 2, 3], doorFill: 'door#3a2a1c', cornice: false });
        for (let x = -41; x <= -11; x += 4) b.box(x - 0.3, 2.6, -0.02, x + 0.3, 11.6, 0.35, stone).box(-x - 0.3, 2.6, -0.02, -x + 0.3, 11.6, 0.35, stone);
        for (let i = 0; i < 8; i++) {
          const x = -9.1 + i * 2.6;
          column(b, x, 2.6, 2.4, 8.4, 0.55, stone, 20);
          b.box(x - 0.75, 10.95, 1.65, x + 0.75, 11.45, 3.15, stone);
        }
        b.box(-10.6, 11.45, -2, 10.6, 12.6, 3.3, stone);
        extrude(b, [[-10.9, 12.6], [10.9, 12.6], [0, 16]], -1.5, 3.4, stone);
        b.box(-42.3, 11.6, -9.3, -10.3, 12.5, 0.55, stone).box(10.3, 11.6, -9.3, 42.3, 12.5, 0.55, stone);
        for (let x = -41.5; x < -10; x += 0.8) b.cyl(x, 12.5, 0.2, 0.14, 0.1, 0.9, stone, { seg: 6, cap: false }).cyl(-x, 12.5, 0.2, 0.14, 0.1, 0.9, stone, { seg: 6, cap: false });
        b.cyl(0, 12, -5, 4.4, 4.4, 5, stone, { seg: 20 });
        b.dome(0, 17, -5, 4.6, 'metal#7a8a86', { h: 5.2, seg: 22, steps: 6 });
        b.cyl(0, 22, -5, 0.9, 0.7, 2, stone, { seg: 10 });
        b.quad(V(42, 2.6, -9), V(-42, 2.6, -9), V(-42, 11.6, -9), V(42, 11.6, -9), stone);
        for (const k of [-1, 1]) b.quad(V(k * 42, 2.6, k * 0), V(k * 42, 2.6, -9 * (k > 0 ? 1 : 0)), V(k * 42, 11.6, -9 * (k > 0 ? 1 : 0)), V(k * 42, 11.6, 0), stone);
      }, s + 26, f.half + 41, { face: 'road', y });
      for (let i = 0; i < 20; i++) f.put(at(f.rnd, ['enl_stander', 'enl_walker']), s + i * 3.4 + f.rnd() * 2, f.half + 26 + f.rnd() * 10, { rot: f.rnd() * 6, y: y + 0.15, color: at(f.rnd, T) });
      f.reserve(s - 20, s + 72, f.half + 20, f.half + 60);
    },
    whitehall(f) {
      nameplate(f, f.at, -1, streets.hall);
      for (let i = 0; i < 5; i++) f.put('enl_statue', f.at + 14 + i * 13, -(f.half + 2.6), { face: 'road', y: f.roadY(f.at) - 0.6, scale: 0.75 });
    },
    horseguards(f) {
      const s = f.at, y = f.roadY(s) + 0.08;
      for (const [ds, part] of [[0, 'enl_guard'], [9, 'enl_guard2']]) {
        f.put('enl_sentry', s + ds, -(f.half + 4.6), { face: 'road', y });
        f.put(part, s + ds, -(f.half + 4.5), { face: 'road', y: y + 0.05 });
      }
      f.put('enl_guard', s - 14, -(f.half - 1.2), { face: 'driver', y: f.roadY(s - 14) });
      for (let ds = -22; ds <= 30; ds += 8) f.put('enl_rail', s + ds, -(f.half + 7.6), { rot: f.heading(s + ds) + PI / 2, y });
      for (let i = 0; i < 12; i++) f.put(at(f.rnd, ['enl_stander', 'enl_walker']), s - 8 + i * 2.2, -(f.half + 1.0 + (i % 2) * 0.7), { face: 'road', rot: PI, y, color: at(f.rnd, T) });
      f.reserve(s - 26, s + 36, -(f.half + 30), -(f.half + 2));
    },
    flags(f) {
      // union flags on poles along both pavements
      for (let i = 0; i < 6; i++) {
        const s = f.at + i * 14;
        for (const k of [-1, 1]) f.build((b) => flagPole(b, 0, 0, 7.5, FLAGS.uk, { w: 2.1 }), s, k * (f.half + 0.9), { y: f.roadY(s) + 0.05, rot: f.rnd() * 0.4 });
      }
    },
    statues(f) {
      for (let i = 0; i < 3; i++) f.put('enl_statue', f.at + i * 12, -(f.half + 9), { face: 'road', y: f.roadY(f.at) - 0.1 });
      for (let i = 0; i < 6; i++) f.put('enl_plane', f.at - 6 + i * 8, -(f.half + 17 + f.rnd() * 8), { scale: 0.75, rot: f.rnd() * 6, y: f.roadY(f.at) - 0.1 });
      f.reserve(f.at - 10, f.at + 40, -(f.half + 40), -(f.half + 4));
    },
    bigben(f) {
      // Elizabeth Tower at the corner of the bridge, the Palace running back along the road and river
      const base = ldnHeight(LDN_BRIDGE_A - 40) - 0.1, T0 = LDN_BRIDGE_A - 22, d0 = f.half + 15;
      f.put('enl_bigben', T0, d0, { face: 'road', y: base });
      for (let i = 0; i < 12; i++) f.put('enl_palace', T0 - 9.5 - i * 6, d0 + 3, { face: 'road', y: base });
      for (let i = 0; i < 36; i++) f.put('enl_palace', T0 + 5, d0 + 9.5 + i * 6, { face: 'along', y: base - 2.4 });
      f.put('enl_victoria', T0 - 16, d0 + 216, { face: 'road', y: base });
      for (let ds = -86; ds <= -2; ds += 8) f.put('enl_rail', T0 + ds, f.half + 5.6, { rot: f.heading(T0 + ds) + PI / 2, y: base + 0.12, scale: [1, 2.2, 1] });
      for (let i = 0; i < 22; i++) walker(f, T0 - 60 + i * 3.2, f.half + 1 + f.rnd() * 3, f.rnd() < 0.5 ? 0 : PI);
      f.reserve(T0 - 90, T0 + 14, f.half + 8, f.half + 260);
      nameplate(f, T0 - 30, -1, streets.west);
      const glow = fx.glows(f, [[T0, d0 - 7, base + 56], [T0, d0, base + 78]], { colour: '#ffd9a0', size: 14 });
      return { setNight: glow };
    },
    riverboats(f) {
      const boats = [[0, -32, 0.2], [70, -90, 1], [40, 60, -0.3], [120, -55, 0.4]].map(([ds, d, v]) => ({ s: f.at + ds, d: f.params.side ? -Math.abs(d) - 14 : d, v }));
      const meshes = boats.map((o) => {
        const m = f.add(meshOf(parts.enl_launch), o.s, o.d, { y: f.level - 0.2 });
        m.rotation.y = f.heading(o.s) + PI / 2 + (o.v > 0 ? 0 : PI) + (o.d > 0 ? 0 : 0);
        return m;
      });
      return {
        update: ({ t }) => meshes.forEach((m, i) => {
          m.position.z = -(boats[i].s - f.at) - ((t * boats[i].v * 2) % 60);
          m.position.y = f.level - 0.2 + 0.08 * Math.sin(t * 1.1 + i);
        }),
      };
    },
    eye(f) {
      const R0 = 58, s = f.at, d = -(f.half + 52), ground = f.level + 1.5, hubY = ground + R0 + 6;
      const white = { l: 'paint', c: '#e8ecf0', rough: 0.3 };
      const hub = f.pos(s, d, hubY);
      const wheel = new THREE.Group();
      wheel.position.copy(hub);
      const b = new kit.Builder();
      b.mesh(new THREE.TorusGeometry(R0, 0.55, 6, 96), white);
      b.mesh(new THREE.TorusGeometry(R0 - 3, 0.32, 5, 96), white);
      for (let i = 0; i < 64; i++) {
        const a = (i / 64) * TAU, c = Math.cos(a), n = Math.sin(a);
        b.beam(V(c * R0, n * R0, 0), V(Math.cos(a + TAU / 64) * (R0 - 3), Math.sin(a + TAU / 64) * (R0 - 3), 0), 0.24, white);
        if (i % 2 === 0) b.beam(V(c * 2.5, n * 2.5, i % 4 ? 2 : -2), V(c * (R0 - 3), n * (R0 - 3), 0), 0.1, 'metal#c8ccd2');
      }
      for (let i = 0; i < 32; i++) {
        const a = (i / 32) * TAU, x = Math.cos(a) * (R0 + 2), y = Math.sin(a) * (R0 + 2);
        blob(b, x, y, 0, 1.5, 1.3, 2.4, { l: 'glass', c: '#cfe4f4', glow: 0.55 });
        b.mesh(new THREE.TorusGeometry(1.5, 0.12, 5, 14), white, mtx(x, y, 0, { s: [1, 0.88, 1] }));
      }
      b.mesh(new THREE.CylinderGeometry(2.6, 2.6, 6, 16).rotateX(PI / 2), 'metal#b8bec6');
      const [g, m] = b.part(kit);
      f.own(g);
      const rim = new THREE.Mesh(g, m);
      rim.castShadow = true;
      wheel.add(rim);
      f.group.add(wheel);
      // the leaning A-frame and its stays
      f.build((q) => {
        const top = V(0, hubY - ground, 0);
        for (const x of [-20, 20]) limb(q, V(x, -3, -24), top.clone().add(V(x * 0.05, 0, -3)), 1.5, 1.0, white, 10);
        for (const x of [-9, 9]) q.beam(V(x, -1, -48), top.clone().add(V(0, 0, -5)), 0.3, 'metal#b8bec6');
        limb(q, top.clone().add(V(0, 0, -5)), top.clone().add(V(0, 0, 3)), 1.6, 1.6, white, 10);
        q.box(-14, -2, -10, 14, 0.6, 12, 'concrete#b8b2a8');
      }, s, d, { y: ground });
      for (let i = 0; i < 24; i++) walker(f, s - 25 + f.rnd() * 50, -(f.half + 4 + f.rnd() * 10), f.rnd() * 6);
      f.reserve(s - 40, s + 40, -(f.half + 130), -(f.half + 20));
      return { update: ({ t }) => { wheel.rotation.z = t * 0.012; } };
    },
    buskers(f) {
      const s = f.at, y = f.roadY(s) + 0.1;
      f.build((b) => {
        // a human statue on a crate, a juggler and a fiddler
        crate(b, 0, 0, 0, 0.7);
        person(b, { y: 0.42, coat: '#b9b9c4', legs: '#a8a8b4', skin: '#c4c4cc', hair: '#9a9aa4', shoe: '#8a8a94', hat: 'brim', hatColour: '#a8a8b4', arms: 'wave' });
        person(b, { x: 3.4, coat: '#b32a2a', legs: '#20222a', arms: 'front' });
        for (let i = 0; i < 4; i++) blob(b, 3.4 + Math.cos(i * 1.6) * 0.45, 2.0 + Math.sin(i * 1.6) * 0.45, 0.35, 0.08, 0.08, 0.08, `paint${['#e8c23a', '#2a7ad0', '#d8362a', '#3aa050'][i]}`, { small: true });
        person(b, { x: -3.2, coat: '#2a3a5a', legs: '#2a2a30', skirt: '#2a3a5a', arms: 'front' });
        blob(b, -3.05, 1.42, 0.24, 0.1, 0.24, 0.05, 'wood#8a3a1c');
        b.beam(V(-3.4, 1.55, 0.3), V(-2.75, 1.32, 0.34), 0.02, 'wood#4a2a18');
      }, s, -(f.half + 3.4), { face: 'road', y });
      for (let i = 0; i < 16; i++) {
        const q = s - 7 + f.rnd() * 14;
        f.put('enl_stander', q, -(f.half + 1.0 + f.rnd() * 0.9), { rot: f.heading(q) - PI / 2, y, color: at(f.rnd, T) });
      }
    },
    promenade(f) {
      for (let i = 0; i < 7; i++) {
        const s = f.at + i * 6, y = f.roadY(s) + 0.1;
        f.put('enl_bench', s, -(f.half + 3.6), { rot: f.heading(s) - PI / 2, y });
        if (i % 2 === 0) f.put('enl_sitter', s, -(f.half + 3.65), { rot: f.heading(s) - PI / 2, y: y - 0.02, color: at(f.rnd, T) });
        else walker(f, s + 2, -(f.half + 1.6), f.rnd() < 0.5 ? 0 : PI);
      }
      nameplate(f, f.at - 6, 1, streets.south);
    },
    stpaul(f) {
      f.put('enl_stpaul', f.at + 130, -(f.half + 278), { face: 'road', y: f.level + 1.5 });
      for (let i = 0; i < 12; i++) f.put(at(f.rnd, ['enl_warehouse0', 'enl_warehouse1', 'enl_terrace2', 'enl_shop2']), f.at + 40 + i * 17 + f.rnd() * 6, -(f.half + 255 + f.rnd() * 14), { face: 'road', y: f.level + 1.2, scale: 1.1 + f.rnd() * 0.5 });
      const glow = fx.glows(f, [[f.at + 130, -(f.half + 270), f.level + 62]], { colour: '#e8f0ff', size: 34 });
      return { setNight: glow };
    },
    towerbridge(f) {
      const A = LDN_TOWER, B = LDN_TOWER + LDN_SPAN, y = (s) => f.roadY(s);
      f.put('enl_tbtower', A, 0, { face: 'driver', y: y(A) });
      f.put('enl_tbtower', B, 0, { face: 'driver', y: y(B) });
      f.put('enl_tbabut', A - 82, 0, { face: 'driver', y: y(A - 82) });
      f.put('enl_tbabut', B + 82, 0, { face: 'driver', y: y(B + 82) });
      // the two high walkways and the blue suspension chains
      f.build((b) => {
        const blue = 'paint#5f8fb8', white = 'paint#e8ecf2';
        const P = (s, d, h) => V(f.roadX(s) - f.roadX(A) + d, y(s) - y(A) + h, -(s - A));
        for (const d of [-5.6, 5.6]) {
          for (let s = A + 6.5; s < B - 6.5; s += 4) {
            const e = Math.min(B - 6.5, s + 4);
            b.beam(P(s, d, 33), P(e, d, 33), 0.55, blue).beam(P(s, d, 37), P(e, d, 37), 0.55, blue);
            b.beam(P(s, d, 33), P(s, d, 37), 0.28, white).beam(P(s, d, 33), P(e, d, 37), 0.2, white).beam(P(s, d, 37), P(e, d, 33), 0.2, white);
          }
          b.quad(P(A + 6.5, d - 1.6, 33), P(A + 6.5, d + 1.6, 33), P(B - 6.5, d + 1.6, 33), P(B - 6.5, d - 1.6, 33), 'paint#44546a', { double: true });
          b.quad(P(B - 6.5, d - 1.7, 37.1), P(B - 6.5, d + 1.7, 37.1), P(A + 6.5, d + 1.7, 37.1), P(A + 6.5, d - 1.7, 37.1), white, { double: true });
        }
        for (const [s0, s1] of [[A - 6, A - 79], [B + 6, B + 79]]) {
          for (const d of [-8.4, 8.4]) {
            const chain = (u) => P(lerp(s0, s1, u), d, lerp(31, 12, u) - 13 * Math.sin(PI * u) * (1 - 0.35 * u));
            const lower = (u) => chain(u).add(V(0, -2.6 * Math.sin(PI * Math.min(1, u * 1.05)) - 0.5, 0));
            for (let i = 0; i < 16; i++) {
              const u = i / 16, v = (i + 1) / 16;
              b.beam(chain(u), chain(v), 0.5, blue).beam(lower(u), lower(v), 0.36, blue);
              b.beam(chain(u), lower(v), 0.18, white).beam(lower(u), chain(v), 0.18, white).beam(chain(v), lower(v), 0.2, white);
              const s = lerp(s0, s1, v);
              if (i < 15 && i % 2) b.beam(lower(v), P(s, d, 0.3), 0.16, white);
            }
          }
        }
        // river lamps along the deck
        for (let s = A - 76; s < B + 80; s += 9) for (const d of [-7.6, 7.6]) {
          b.beam(P(s, d, 0.1), P(s, d, 2.2), 0.1, blue);
          blob(b, P(s, d, 2.35).x, P(s, d, 2.35).y, P(s, d, 2.35).z, 0.16, 0.2, 0.16, { l: 'glass', c: '#fff0c8', glow: 2.6 }, { small: true });
        }
      }, A, 0, { y: y(A) }).position.x = f.roadX(A);
      const pts = [];
      for (const s of [A, B]) for (const d of [-9, 9]) pts.push([s, d, y(s) + 44], [s, d, y(s) + 16]);
      const glow = fx.glows(f, pts, { colour: '#bcd8ff', size: 9 });
      return { setNight: glow };
    },
    shadthames(f) {
      nameplate(f, f.at, -1, streets.shad);
      for (let i = 0; i < 6; i++) {
        const s = f.at + 6 + i * 8;
        f.build((b) => { for (let k = 0; k < 3; k++) barrel(b, -0.7 + k * 0.72, 0, (k % 2) * 0.3, 0.33, 0.95); crate(b, 1.6, 0, 0, 0.8); }, s, (i % 2 ? 1 : -1) * (f.half + 1.0), { face: 'road', y: f.roadY(s) + 0.1 });
      }
    },
  };

  return {
    parts, populate, events,
    backdrop(b) {
      // the distant city: mid-rise blocks, glass towers to the east and a tall spire of glass
      b.skyline({ seed: 7, count: 260, height: [14, 46], width: [16, 40], colours: ['#8d8478', '#a9a092', '#7a6a5a', '#b9b4aa', '#6f7680'], haze: 0.45, near: 900, depth: 700, spread: 3.1 });
      b.skyline({ seed: 9, count: 26, height: [60, 150], width: [20, 32], colours: ['#7f97ab', '#9ab0c0', '#6a7f92'], haze: 0.5, near: 1100, depth: 500, spread: 0.9 });
      const g = new THREE.ConeGeometry(36, 280, 4).translate(0, 140, 0);
      b.landmark(b.dress(g, new THREE.Color('#9fb6c8'), [0.18, 0.2, 0.26]), -38, 1500, 0.45, -4);
    },
    update({ t }) { fx.update(t); },
  };
}

const LONDON = {
  id: 'gb-london',
  country: 'Anh', name: 'London', flag: '🇬🇧', continent: 'europe', leftHand: true,
  blurb: 'Nhà phố Notting Hill, Big Ben bên sông Thames và Cầu Tháp',
  kind: ['city', 'river', 'bridge', 'landmark'],
  season: 'summer',
  road: {
    lanes: 2, laneWidth: 3.25, shoulder: 0.5, surface: 'asphalt', bend: 0.3, height: ldnHeight,
    markings: { centre: 'dashed-white', edge: 'none' },
  },
  water: { level: 0, color: '#54605a', mix: 0.55, waves: 0.3 },
  times: { sunset: 3, night: 3, day: 2, dawn: 2 },
  weather: { clear: 3, overcast: 4, rain: 3, storm: 0, snow: 0, fog: 1 },
  air: { tint: '#c4c8d2', mix: 0.14, near: 220, far: 1300 },
  life: [],
  traffic: {
    density: 0.75,
    mix: { hatch: 4, sedan: 2, suv: 1.5, van: 2, bicycle: 1.5 },
    local: [
      { id: 'redbus', part: 'enl_bus', kmh: 26, share: 0.6, lane: 'road', reason: 'Xe buýt hai tầng màu đỏ chạy khắp London' },
      { id: 'blackcab', part: 'enl_cab', kmh: 30, share: 1, lane: 'road', reason: 'Taxi đen là xe đặc trưng của London' },
    ],
  },
  people: { density: 0.8, dress: ['áo khoác mỏng', 'áo măng tô', 'quần jeans', 'đồ công sở', 'mũ lưỡi trai'], activities: ['đi bộ', 'chờ xe buýt', 'ngồi quán cà phê', 'xem nghệ sĩ đường phố', 'đi chợ Portobello'] },
  signs: { style: 'uk', name: 'LONDON', alt: 'City of Westminster', board: { bg: '#f4f2ea', fg: '#141414' } },
  authentic: {
    market: 'Chợ đồ cổ và rau quả trên Portobello Road, Notting Hill',
    busker: 'Nghệ sĩ đàn guitar đường phố ở khu Notting Hill',
    phonebox: 'Bốt điện thoại đỏ và hộp thư đỏ kiểu Anh',
    florist: 'Sạp hoa vỉa hè quen thuộc ở London',
    square: 'Vườn quảng trường có hàng rào sắt đen của khu nhà Georgia',
    busstop: 'Trạm và xe buýt hai tầng đỏ',
    pub: 'Quán rượu (pub) truyền thống treo giỏ hoa',
    theatre: 'Nhà hát khu West End trên Shaftesbury Avenue, diễn kịch Shakespeare',
    tube: 'Lối xuống tàu điện ngầm (Underground), mạng tàu ngầm đầu tiên trên thế giới',
    cafe: 'Bàn cà phê vỉa hè',
    zebra: 'Vạch qua đường kẻ sọc với đèn Belisha màu hổ phách, chỉ có ở Anh và một số nước theo',
    nelson: 'Cột Nelson và bốn sư tử đồng ở Quảng trường Trafalgar',
    fountains: 'Đài phun nước Trafalgar và đàn bồ câu',
    gallery: 'Bảo tàng Quốc gia (National Gallery) phía bắc quảng trường',
    whitehall: 'Đại lộ Whitehall với các bộ ngành bằng đá Portland',
    horseguards: 'Kỵ binh cận vệ Hoàng gia gác ở Horse Guards trên Whitehall',
    flags: 'Cờ Liên hiệp Anh treo dọc đại lộ nghi lễ',
    statues: 'Tượng đài ở Quảng trường Quốc hội',
    bigben: 'Tháp Elizabeth (Big Ben) và Cung điện Westminster bên đầu cầu',
    riverboats: 'Du thuyền ngắm cảnh trên sông Thames',
    eye: 'Vòng quay London Eye ở bờ Nam',
    buskers: 'Nghệ sĩ đường phố ở South Bank, nơi nổi tiếng với biểu diễn ngoài trời',
    promenade: 'Đường dạo ven sông South Bank với đèn cá tầm',
    stpaul: 'Nhà thờ Thánh Paul nhìn từ bờ Nam sông Thames',
    towerbridge: 'Cầu Tháp (Tower Bridge), biểu tượng London',
    shadthames: 'Phố kho bến cũ Shad Thames với cầu sắt nối các toà nhà',
    birds: 'Mòng biển trên sông Thames',
  },
  route: {
    length: 5300, limit: 32,
    zones: [{ from: 0, limit: 32 }, { from: 3600, limit: 40 }, { from: 4900, limit: 32 }],
    blend: 70,
    segments: [
      { at: 0, id: 'notting', name: 'Notting Hill · Portobello Road', pavement: 3.2, terrain: sides(flat({ drop: 0.1, rough: 0.05 })), ground: { pave: ['paving', [0.82, 0.8, 0.78]], land: ['paving', [0.62, 0.6, 0.57]], verge: ['paving', [0.7, 0.68, 0.64]] }, plants: [{ kind: 'broad', per100: 3, d: [26, 60], h: [9, 14] }] },
      { at: 920, id: 'westend', name: 'West End · Shaftesbury Avenue', pavement: 3.2, terrain: sides(flat({ drop: 0.1, rough: 0.05 })), ground: { pave: ['paving', [0.84, 0.82, 0.8]], land: ['paving', [0.6, 0.58, 0.55]], verge: ['paving', [0.7, 0.68, 0.64]] }, plants: [] },
      { at: 1910, id: 'trafalgar', name: 'Quảng trường Trafalgar', pavement: 4, terrain: sides(flat({ drop: 0.05, rough: 0.02 })), ground: { pave: ['paving', [0.95, 0.92, 0.88]], land: ['paving', [0.88, 0.85, 0.8]], verge: ['paving', [0.9, 0.86, 0.82]] }, plants: [{ kind: 'enl_plane', per100: 2, d: [30, 50], side: 'left', scale: [0.6, 0.85] }] },
      { at: 2480, id: 'whitehall', name: 'Whitehall', pavement: 3.4, terrain: sides(flat({ drop: 0.1, rough: 0.04 })), ground: { pave: ['paving', [0.86, 0.84, 0.8]], land: ['paving', [0.7, 0.68, 0.64]], verge: ['paving', [0.75, 0.73, 0.7]] }, plants: [{ kind: 'broad', per100: 4, d: [34, 80], h: [10, 14] }] },
      { at: LDN_BRIDGE_A, id: 'westminster', name: 'Cầu Westminster', pavement: 2.8, bridge: { rail: 'stone', color: '#5d7a54', pier: 46 }, terrain: sides((s, a, ry, level) => level - 4), ground: {}, plants: [] },
      {
        at: 3600, id: 'southbank', name: 'Bờ Nam sông Thames', pavement: 3.6,
        terrain: sides((s, a, ry, level) => (a < 13 ? ry - 0.25 : a < 220 ? level - 4 : level + 1.2), flat({ drop: 0.1, rough: 0.05 })),
        ground: { pave: ['paving', [0.92, 0.88, 0.84]], land: ['paving', [0.66, 0.63, 0.58]], verge: ['paving', [0.75, 0.73, 0.7]], shore: ['paving', [0.5, 0.47, 0.42]] },
        plants: [{ kind: 'broad', per100: 4, d: [20, 40], side: 'right', h: [8, 12] }, { kind: 'broad', per100: 5, d: [230, 300], side: 'left', h: [9, 14] }],
      },
      { at: 4440, id: 'towerbridge', name: 'Cầu Tháp', pavement: 2.6, bridge: { rail: 'iron', color: '#8a867c', pier: 400 }, terrain: sides((s, a, ry, level) => level - 4), ground: {}, plants: [] },
      { at: 4900, id: 'shad', name: 'Shad Thames', pavement: 1.6, kerb: '#a89c8c', terrain: sides(flat({ drop: 0.1, rough: 0.05 })), ground: { pave: ['paving', [0.66, 0.55, 0.46]], land: ['paving', [0.56, 0.5, 0.44]], verge: ['paving', [0.62, 0.55, 0.48]] }, plants: [] },
    ],
    events: [
      { at: 130, span: 20, kind: 'market', name: 'Chợ Portobello', clear: [4, 7.5] },
      { at: 300, span: 8, kind: 'busker', name: 'Nhạc công đường phố' },
      { at: 450, kind: 'phonebox', name: 'Bốt điện thoại đỏ' },
      { at: 600, span: 10, kind: 'florist', name: 'Sạp hoa' },
      { at: 760, span: 28, kind: 'square', name: 'Vườn quảng trường', clear: [-40, -6] },
      { at: 960, span: 12, kind: 'busstop', name: 'Xe buýt hai tầng' },
      { at: 1130, span: 12, kind: 'pub', name: 'Quán rượu The Red Lion', clear: [6, 18] },
      { at: 1300, span: 20, kind: 'theatre', name: 'Nhà hát West End', clear: [6, 20] },
      { at: 1480, kind: 'tube', name: 'Ga tàu điện ngầm' },
      { at: 1640, span: 8, kind: 'cafe', name: 'Cà phê vỉa hè' },
      { at: 1800, kind: 'zebra', name: 'Vạch qua đường Belisha' },
      { at: 2060, span: 30, kind: 'nelson', name: 'Cột Nelson · Trafalgar Square', lead: 900, trail: 180, clear: [4, 50] },
      { at: 2160, span: 40, kind: 'fountains', name: 'Đài phun nước', clear: [4, 24] },
      { at: 2250, span: 60, kind: 'gallery', name: 'Bảo tàng Quốc gia', lead: 800, trail: 180, clear: [20, 60] },
      { at: 2500, span: 60, kind: 'whitehall', name: 'Đại lộ Whitehall' },
      { at: 2680, span: 36, kind: 'horseguards', name: 'Kỵ binh cận vệ', clear: [-34, -5] },
      { at: 2860, span: 72, kind: 'flags', name: 'Cờ Liên hiệp Anh' },
      { at: 3060, span: 40, kind: 'statues', name: 'Quảng trường Quốc hội', clear: [-40, -8] },
      { at: LDN_BRIDGE_A - 60, span: 80, kind: 'bigben', name: 'Big Ben và Cung điện Westminster', lead: 1200, trail: 380, clear: [8, 200] },
      { at: LDN_BRIDGE_A + 80, span: 100, kind: 'riverboats', name: 'Sông Thames' },
      { at: 3760, kind: 'eye', name: 'London Eye', lead: 900, trail: 250, clear: [-120, -30] },
      { at: 3920, span: 14, kind: 'buskers', name: 'Nghệ sĩ South Bank' },
      { at: 4060, span: 42, kind: 'promenade', name: 'Đường dạo ven sông' },
      { at: 4180, span: 60, kind: 'stpaul', name: 'Nhà thờ Thánh Paul', lead: 900, trail: 300 },
      { at: 4330, kind: 'birds', name: 'Mòng biển trên sông', params: { d: -40, count: 20, height: 14, color: '#f0f0ee' } },
      { at: LDN_TOWER, span: LDN_SPAN, kind: 'towerbridge', name: 'Cầu Tháp', lead: 900, trail: 200 },
      { at: 4800, span: 60, kind: 'riverboats', name: 'Thuyền dưới Cầu Tháp', params: { side: 1 } },
      { at: 4960, span: 60, kind: 'shadthames', name: 'Shad Thames' },
      { at: 5180, kind: 'phonebox', name: 'Góc phố cũ' },
    ],
  },
  init: londonInit,
};
