/* ################################ MARRAKECH and the High Atlas to Aït Benhaddou ################################ */
const MA_PINK = ['#c8785a', '#bd6c50', '#d08a66', '#b4644a'];
// horseshoe arch outline as [x, y] pairs
const horseshoe = (x, w, spring, foot = 0.01, n = 14) => {
  const r = w / 2 / Math.cos(0.36), out = [[x - w / 2, foot], [x + w / 2, foot]];
  for (let i = 0; i <= n; i++) { const a = -0.36 + (i / n) * (Math.PI + 0.72); out.push([x + Math.cos(a) * r, spring + Math.sin(a) * r]); }
  return out;
};
function riad(b, v, rnd, sign) {
  // a house of the medina: earthen walls in three shades of rose, shops under horseshoe arches, grilled
  // windows with painted shutters, and on the roof the terraces where people sit over mint tea
  const w = [8, 6.5, 10][v], h = [7.2, 6.4, 8][v], d = 6, wall = tinted(`plaster${MA_PINK[v]}`), trim = 'plaster#e8cdb0';
  const shade = () => pick(rnd, ['#7a2e22', '#2a6a5a', '#b4762a', '#e4d8c0', '#8a3a48']);
  // the ground floor: arched openings with deep shops behind
  const n = [3, 2, 4][v], bw = w / n, holes = [];
  for (let i = 0; i < n; i++) holes.push(horseshoe(-w / 2 + (i + 0.5) * bw, Math.min(1.7, bw * 0.66), 1.9, 0.02));
  wallWithHoles(b, [[-w / 2, -0.4], [w / 2, -0.4], [w / 2, 3.5], [-w / 2, 3.5]], holes, -0.3, 0, { ...wall, glow: 0.07, glowColor: '#ffa050' });
  const house = v === 1 ? 1 : -1;
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + (i + 0.5) * bw, aw = Math.min(1.7, bw * 0.66);
    if (i === house) { // one is the door of a house: studded cedar under a hood of green tiles
      b.quad(V(x - aw / 2 - 0.05, 0, -0.26), V(x + aw / 2 + 0.05, 0, -0.26), V(x + aw / 2 + 0.05, 2.9, -0.26), V(x - aw / 2 - 0.05, 2.9, -0.26), v % 2 ? 'door#3a5a48' : 'door#8a5230');
      for (let k = 0; k < 16; k++) ball(b, x - 0.45 + (k % 4) * 0.3, 0.5 + Math.floor(k / 4) * 0.45, -0.25, 0.03, 'metal#3a3028', { seg: 4, steps: 2 });
      prism(b, [[0, 3.05], [0.5, 3.0], [0.02, 3.45]], x - aw / 2 - 0.25, x + aw / 2 + 0.25, 'darktile#4a9a72');
      continue;
    }
    b.quad(V(x - aw / 2 - 0.1, 0, -0.75), V(x + aw / 2 + 0.1, 0, -0.75), V(x + aw / 2 + 0.1, 2.95, -0.75), V(x - aw / 2 - 0.1, 2.95, -0.75), 'shop');
    // goods stacked and hung in the mouth of the shop: slippers, baskets, brass, cloth
    if (rnd() < 0.5) for (let k = 0; k < 10; k++) b.lathe(x - aw / 2 + 0.2 + (k % 5) * ((aw - 0.4) / 4), 1.45 + Math.floor(k / 5) * 0.42, -0.12, [[0.02, 0], [0.09, 0.05], [0.1, 0.17], [0.04, 0.24]], `fabric${pick(rnd, ['#e8b820', '#c8321c', '#f0e8d8', '#2a6a5a', '#d8641c'])}`, { seg: 6 });
    else for (let k = 0; k < 3; k++) { const gx = x - aw / 2 + 0.12 + k * (aw - 0.24) / 3; b.quad(V(gx, 0.95, -0.1), V(gx + (aw - 0.4) / 3, 0.95, -0.1), V(gx + (aw - 0.4) / 3, 2.35, -0.2), V(gx, 2.35, -0.2), `fabric${pick(rnd, ['#a8281c', '#23386a', '#e0d4bc', '#c4581c', '#2a6a4a'])}`); }
    b.box(x - aw / 2 + 0.05, 0, -0.1, x + aw / 2 - 0.05, 0.55, 0.45, 'wood#8a5a34');
    for (let k = 0; k < 4; k++) b.lathe(x - aw / 2 + 0.25 + k * (aw - 0.5) / 3, 0.55, 0.18, [[0.13, 0], [0.17, 0.1], [0.14, 0.14]], pick(rnd, ['thatch#b8904c', 'metal#c8a03c', 'paint#b85a2a', 'paint#2a5a9a']), { seg: 7 });
    if (rnd() < 0.75) b.quad(V(x - aw / 2 - 0.2, 2.72, 1.25), V(x + aw / 2 + 0.2, 2.72, 1.25), V(x + aw / 2 + 0.2, 3.3, 0.04), V(x - aw / 2 - 0.2, 3.3, 0.04), `fabric${shade()}`, { double: true });
    b.lathe(x, 2.3, 0.3, [[0.03, 0], [0.11, 0.09], [0.1, 0.22], [0.02, 0.32]], { l: 'paint', c: '#ffc46a', glow: 2.6 }, { seg: 6, flat: true });
  }
  // the floor above
  b.quad(V(-w / 2, 3.5, -0.3), V(w / 2, 3.5, -0.3), V(w / 2, 3.5, 0), V(-w / 2, 3.5, 0), wall);
  b.facade({ x0: -w / 2, x1: w / 2, y0: 3.5, z: 0, floors: 1, fh: h - 3.5, bays: [3, 2, 4][v], wall, win: ['shutters#4a8a6a', 'lattice#7a4a2a', 'shutters#8a5a38'][v], ww: 0.34, wh: 0.46, frame: trim, cornice: false });
  b.box(-w / 2 - 0.05, 3.42, -0.05, w / 2 + 0.05, 3.62, 0.14, trim);
  for (let i = 0; i < [3, 2, 4][v]; i++) {
    const x = -w / 2 + (i + 0.5) * w / [3, 2, 4][v], y = 3.5 + (h - 3.5) * 0.28;
    for (let k = -2; k <= 2; k++) b.beam(V(x + k * 0.17, y, 0.12), V(x + k * 0.17, y + 1.25, 0.12), 0.022, 'metal#1c1a18');
    b.beam(V(x - 0.42, y + 0.62, 0.12), V(x + 0.42, y + 0.62, 0.12), 0.022, 'metal#1c1a18');
  }
  // flanks, back, roof deck
  for (const s of [-1, 1]) b.quad(V(s * w / 2, -0.4, s > 0 ? 0 : -d), V(s * w / 2, -0.4, s > 0 ? -d : 0), V(s * w / 2, h, s > 0 ? -d : 0), V(s * w / 2, h, s > 0 ? 0 : -d), wall);
  b.quad(V(w / 2, -0.4, -d), V(-w / 2, -0.4, -d), V(-w / 2, h, -d), V(w / 2, h, -d), wall);
  b.quad(V(-w / 2, h, 0), V(w / 2, h, 0), V(w / 2, h, -d), V(-w / 2, h, -d), 'concrete#a87864');
  b.box(-w / 2 - 0.06, h - 0.06, -0.3, w / 2 + 0.06, h + 0.16, 0.12, 'plaster#d89a78');
  for (const s of [-1, 1]) b.box(s * w / 2 - 0.15, h, -d, s * w / 2 + 0.15, h + 0.8, 0, wall);
  b.box(-w / 2, h, -d - 0.1, w / 2, h + 0.8, -d + 0.2, wall);
  if (v !== 1) { // a café terrace: rail, parasols, small tables
    for (let x = -w / 2 + 0.2; x < w / 2; x += 0.55) b.box(x, h + 0.16, -0.04, x + 0.07, h + 0.95, 0.03, 'wood#5a3a24');
    b.box(-w / 2, h + 0.95, -0.08, w / 2, h + 1.03, 0.07, 'wood#5a3a24');
    for (let i = 0; i < (v ? 3 : 2); i++) {
      const x = -w / 2 + 1.6 + i * (w - 3.2) / (v ? 2 : 1), z = -1.6;
      b.cyl(x, h, z, 0.03, 0.03, 2.2, 'wood#c8a878', { seg: 5 });
      b.lathe(x, h + 1.95, z, [[1.25, 0], [0.02, 0.5]], `fabric${pick(rnd, ['#f0e8d4', '#a8382a', '#2a6a5a', '#f0e8d4'])}`, { seg: 8, flat: true });
      b.cyl(x, h + 0.72, z, 0.36, 0.36, 0.04, 'mosaic#4a8aa0', { seg: 10 });
      b.cyl(x, h, z, 0.04, 0.04, 0.72, 'metal#2a2a2a', { seg: 4 });
    }
  } else { // a plain house: a little rooftop room, washing, a dish
    b.box(-w / 2 + 0.3, h, -d + 0.3, -w / 2 + 2.8, h + 2.2, -d + 2.6, wall);
    for (let k = 0; k < 4; k++) b.quad(V(-0.2 + k * 0.6, h + 1.0, -1.2), V(0.3 + k * 0.6, h + 1.0, -1.2), V(0.3 + k * 0.6, h + 1.65, -1.2), V(-0.2 + k * 0.6, h + 1.65, -1.2), `fabric${shade()}`, { double: true });
    b.lathe(1.8, h + 0.9, -3.4, [[0.02, 0], [0.34, 0.1], [0.55, 0.3]], 'metal#d8d8d4', { seg: 9 });
  }
  if (sign && v === 2) b.sign(sign, 1.4, 3.42, 0.17, { width: 2.6, back: false });
}
// a seller's pitch on the square: a big parasol over a low table of dates, nuts, spices or slippers,
// baskets on a mat, a stool
function parasol(b, v, rnd) {
  const cloth = ['fabric#e8dcc0', 'fabric#2a6a4a', 'fabric#a8382a'][v];
  b.cyl(0, 0, 0, 0.035, 0.03, 2.35, 'wood#8a6a44', { seg: 5 });
  b.lathe(0, 2.0, 0, [[1.5, 0], [1.05, 0.28], [0.02, 0.55]], cloth, { seg: 8, flat: true });
  for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU, a1 = ((i + 0.6) / 16) * TAU; b.blade(V(Math.sin(a) * 1.5, 2.0, Math.cos(a) * 1.5), V(Math.sin(a1) * 1.5, 2.0, Math.cos(a1) * 1.5), V(Math.sin(a) * 1.5, 1.86, Math.cos(a) * 1.5), cloth); }
  b.box(-1.2, 0, -0.9, 1.2, 0.025, 1.1, pick(rnd, ['fabric#7a2a20', 'fabric#23386a', 'fabric#8a5a2a']));
  b.box(-0.8, 0, 0.25, 0.8, 0.5, 0.85, 'wood#8a6238');
  const wares = ['plaster#8a4a1c', 'plaster#c8901c', 'plaster#a8281c', 'plaster#6a5a26', 'plaster#d8c48a', 'plaster#e8b820'];
  for (let i = 0; i < 8; i++) {
    const x = -0.6 + (i % 4) * 0.4, z = i > 3 ? 0.68 : 0.4;
    b.cyl(x, 0.5, z, 0.15, 0.18, 0.1, 'thatch#b8904c', { seg: 7 });
    b.lathe(x, 0.59, z, [[0.15, 0], [0.09, 0.09], [0.02, 0.17]], wares[(i + v * 2 + (rnd() * 3 | 0)) % 6], { seg: 6 });
  }
  for (const [x, z, r] of [[-1, -0.5, 0.26], [0.95, -0.35, 0.22], [1.0, 0.85, 0.18]]) { b.lathe(x, 0.02, z, [[r * 0.7, 0], [r, 0.18], [r * 0.95, 0.36]], 'thatch#a8844c', { seg: 9 }); ball(b, x, 0.33, z, r * 0.85, wares[(rnd() * 6) | 0], { seg: 7, steps: 4, sy: 0.45 }); }
  b.cyl(-0.1, 0, -0.45, 0.17, 0.2, 0.34, 'wood#6a4222', { seg: 8 });
  // the gas lamp over the wares
  b.lathe(0.02, 1.62, 0.3, [[0.05, 0], [0.12, 0.08], [0.11, 0.2], [0.03, 0.28]], { l: 'paint', c: '#ffd68a', glow: 3 }, { seg: 7 });
}
function koutoubia(b) {
  // floodlit warm after dark
  const st = { l: 'stone', c: '#cf9268', glow: 0.16, glowColor: '#ffb268' }, dk = 'stone#a86a4c', W = 12.8, H = 58, h = W / 2;
  b.box(-h, -1, -h, h, H, h, st);
  for (let side = 0; side < 4; side++) b.at(0, 0, 0, side * Math.PI / 2, () => {
    const z = h + 0.02;
    // tiers of blind and pierced arches, different on each face
    const tier = (y, n, w, rise, horse) => {
      for (let i = 0; i < n; i++) {
        const x = -h + 1.5 + ((W - 3) * (i + 0.5)) / n;
        const o = horse ? horseshoe(x, w, y + rise, y) : archHole(x, w, y + rise * 0.7, rise * 0.8, y);
        const oo = horse ? horseshoe(x, w + 0.5, y + rise, y - 0.15) : archHole(x, w + 0.5, y + rise * 0.7, rise, y - 0.15);
        wallWithHoles(b, oo, [o], z - 0.02, z + 0.22, i % 2 ? 'stone#e0b088' : dk);
        const g = new THREE.ShapeGeometry(new THREE.Shape(o.map(([px, py]) => new THREE.Vector2(px, py))));
        g.translate(0, 0, z + 0.04);
        b.mesh(g, 'paint#2e1c14'); g.dispose();
      }
    };
    tier(12, 1 + (side % 2), 1.6, 2.4, true);
    tier(23, 2, 1.3, 2.0, side % 2 === 0);
    tier(32, 1 + ((side + 1) % 2), 2.0, 2.6, false);
    tier(41, 3, 1.1, 1.8, true);
    // interlaced arcade under the tile frieze
    for (let i = 0; i < 6; i++) { const x = -h + 1.3 + i * 2.04; for (let k = 0; k < 8; k++) { const a0 = (k / 8) * Math.PI, a1 = ((k + 1) / 8) * Math.PI; b.beam(V(x + Math.cos(a0) * 1.2, 48.5 + Math.sin(a0) * 2.6, z + 0.1), V(x + Math.cos(a1) * 1.2, 48.5 + Math.sin(a1) * 2.6, z + 0.1), 0.2, 'stone#e8bc94'); } }
    b.quad(V(-h, 53.2, z + 0.06), V(h, 53.2, z + 0.06), V(h, 55.6, z + 0.06), V(-h, 55.6, z + 0.06), 'mosaic#7ab8b0');
    for (let x = -h + 0.3; x < h - 0.5; x += 1.3) prism(b, [[h - 0.5, H], [h - 0.5, H + 0.9], [h - 0.25, H + 1.6], [h, H + 0.9], [h, H]], x, x + 0.8, st);
  });
  for (let y = 5; y < 52; y += 9) b.box(-h - 0.1, y, -h - 0.1, h + 0.1, y + 0.25, h + 0.1, dk);
  // the little upper tower, its dome, and the three gilt copper balls
  b.box(-3.4, H, -3.4, 3.4, H + 11, 3.4, st);
  for (let side = 0; side < 4; side++) b.at(0, 0, 0, side * Math.PI / 2, () => {
    b.quad(V(-1.1, H + 2, 3.42), V(1.1, H + 2, 3.42), V(1.1, H + 7, 3.42), V(-1.1, H + 7, 3.42), 'archwindow');
    b.quad(V(-3.4, H + 8.6, 3.43), V(3.4, H + 8.6, 3.43), V(3.4, H + 10.2, 3.43), V(-3.4, H + 10.2, 3.43), 'mosaic#7ab8b0');
  });
  b.dome(0, H + 11, 0, 2.7, 'stone#d8a880', { h: 3.2, seg: 20 });
  b.cyl(0, H + 13.8, 0, 0.14, 0.08, 6, 'metal#c8a03c', { seg: 6 });
  for (const [y, r] of [[15.4, 1.0], [16.9, 0.72], [18.1, 0.5]]) ball(b, 0, H + y, 0, r, 'metal#d8b048', { seg: 14, steps: 9 });
}
function pisewall(b, len, rnd) {
  // rammed earth rampart: lifts of clay, rows of putlog holes, pointed merlons
  const c = 'plaster#c4805c';
  b.box(-len / 2, -1, -1.2, len / 2, 7, 0.4, c);
  for (let y = 0.95; y < 6.6; y += 0.95) {
    b.box(-len / 2, y, 0.4, len / 2, y + 0.035, 0.42, 'plaster#a8684a');
    for (let x = -len / 2 + 0.5 + (y % 1.9 > 1 ? 0.5 : 0); x < len / 2 - 0.3; x += 1.25) if (rnd() < 0.8) b.box(x, y - 0.45, 0.4, x + 0.14, y - 0.3, 0.415, 'paint#3a1c12');
  }
  for (let x = -len / 2 + 0.25; x < len / 2 - 0.6; x += 1.5) { b.box(x, 7, -0.3, x + 0.9, 7.75, 0.4, c); b.pyramid(x + 0.45, 7.75, 0.05, 0.9, 0.7, 0.45, c); }
}
function rampartTower(b, rnd) {
  const c = 'plaster#bd7658';
  b.box(-3, -1, -3, 3, 9.6, 1.6, c);
  for (let x = -2.7; x < 2.4; x += 1.4) { b.box(x, 9.6, 0.9, x + 0.8, 10.4, 1.6, c); b.pyramid(x + 0.4, 10.4, 1.25, 0.8, 0.7, 0.45, c); b.box(x, 9.6, -3, x + 0.8, 10.4, -2.3, c); }
  for (const x of [-1.4, 0.6]) b.box(x, 6.4, 1.58, x + 0.7, 7.6, 1.64, 'paint#2e1810');
}
// Bab Agnaou: a horseshoe arch in rings of carved grey-rose stone within its square frame
function babGate(b, rnd) {
  const c = 'plaster#b8694a', grey = 'stone#a89a9a', rose = 'stone#c08a78';
  wallWithHoles(b, [[-7, -1], [7, -1], [7, 9.6], [-7, 9.6]], [horseshoe(0, 3.6, 3.3, 0.02)], -1.6, 0, c);
  b.quad(V(-2.2, 0, -1.5), V(2.2, 0, -1.5), V(2.2, 5.6, -1.5), V(-2.2, 5.6, -1.5), 'door#6a4028');
  const ring = (r0, r1, z, mat, scallop) => {
    const n = 34;
    for (let i = 0; i < n; i++) {
      const a0 = -0.36 + (i / n) * (Math.PI + 0.72), a1 = -0.36 + ((i + 1) / n) * (Math.PI + 0.72);
      const k = scallop ? 1 + 0.035 * Math.abs(Math.sin(i * 1.3)) : 1;
      const P = (a, r) => V(Math.cos(a) * r, 3.3 + Math.sin(a) * r, z);
      b.quad(P(a0, r0 * k), P(a0, r1), P(a1, r1), P(a1, r0 * k), i % 2 ? mat : grey);
    }
  };
  ring(1.93, 2.45, 0.05, grey, true);
  ring(2.55, 3.05, 0.12, rose, true);
  ring(3.15, 3.75, 0.09, grey, false);
  b.box(-4.6, -1, 0, -3.9, 7.9, 0.18, grey);
  b.box(3.9, -1, 0, 4.6, 7.9, 0.18, grey);
  b.box(-4.6, 7.2, 0, 4.6, 7.95, 0.2, grey);
  for (let x = -4.2; x < 4.2; x += 0.42) b.box(x, 7.35, 0.2, x + 0.24, 7.45 + rnd() * 0.3, 0.24, 'stone#d8c8c0');
  b.box(-4.8, 7.95, -0.2, 4.8, 8.3, 0.28, rose);
  for (let x = -6.8; x < 6.4; x += 1.5) { b.box(x, 9.6, -1.6, x + 0.9, 10.3, 0, c); b.pyramid(x + 0.45, 10.3, -0.8, 0.9, 1.6, 0.45, c); }
}
function foodStall(b, rnd, sign) {
  const steel = 'metal#c8c8c4';
  // counter wrapped in white tile, benches, the grill, a canvas roof with a number board
  b.box(-2.6, 0, -0.45, 2.6, 0.95, 0.45, 'paint#e8e2d4');
  b.box(-2.7, 0.95, -0.6, 2.7, 1.02, 0.6, 'wood#9a7248');
  for (const s of [-1.35, 1.35]) { b.box(-2.6, 0.42, s - 0.16, 2.6, 0.48, s + 0.16, 'wood#7a5634', { bottom: true }); for (const x of [-2.3, 0, 2.3]) b.box(x - 0.05, 0, s - 0.1, x + 0.05, 0.42, s + 0.1, 'wood#5a3c24'); }
  for (let i = 0; i < 26; i++) b.cyl(rr(rnd, -2.4, 2.4), 1.02, rr(rnd, -0.4, 0.4), 0.14, 0.17, 0.09, pick(rnd, ['paint#c84a1c', 'paint#7a9a2a', 'paint#d8a02c', 'paint#8a2a1c', 'paint#e8dcc0']), { seg: 9 });
  b.box(-1.0, 1.02, -0.35, 0.2, 1.18, 0.05, 'metal#2a2a2a');
  for (let i = 0; i < 8; i++) b.beam(V(-0.95 + i * 0.15, 1.21, -0.32), V(-0.95 + i * 0.15, 1.21, 0.02), 0.022, 'paint#7a3a18');
  b.box(-0.9, 1.18, -0.3, 0.1, 1.19, 0.0, { l: 'paint', c: '#ff6a20', glow: 1.8 });
  for (const x of [-2.5, 2.5]) for (const z of [-0.9, 0.9]) b.cyl(x, 0, z, 0.035, 0.035, 2.7, steel, { seg: 6 });
  for (const s of [-1, 1]) b.quad(V(-2.75 * s, 2.55, s * 1.2), V(2.75 * s, 2.55, s * 1.2), V(2.75 * s, 3.3, 0), V(-2.75 * s, 3.3, 0), 'fabric#e8e0cc', { double: true });
  for (let i = 0; i < 6; i++) {
    const x = -2.2 + i * 0.88;
    b.beam(V(x, 2.95, 0.55), V(x, 2.55, 0.55), 0.012, 'metal#333333');
    ball(b, x, 2.45, 0.55, 0.1, { l: 'paint', c: '#ffe2a0', glow: 2.6 }, { seg: 8, steps: 5 });
  }
  if (sign) b.sign(sign, 0, 2.32, 1.22, { width: 2.0 });
}
function juiceCart(b, rnd) {
  // the round orange-juice barrow, oranges stacked up to the roof
  const green = 'paint#2a7a5a', red = 'paint#a82a1c';
  b.box(-1.3, 0.55, -0.6, 1.3, 1.15, 0.6, green);
  for (let i = 0; i < 8; i++) b.box(-1.28 + i * 0.33, 0.62, 0.6, -1.1 + i * 0.33, 1.08, 0.62, i % 2 ? red : 'paint#e8b42c');
  for (const x of [-0.95, 0.95]) for (const s of [-1, 1]) { const g = new THREE.TorusGeometry(0.38, 0.05, 6, 20).translate(x, 0.43, s * 0.66); b.mesh(g, 'paint#1c1a18'); g.dispose(); for (let k = 0; k < 6; k++) b.beam(V(x, 0.43, s * 0.66), V(x + Math.cos(k) * 0.37, 0.43 + Math.sin(k) * 0.37, s * 0.66), 0.03, red); }
  for (let row = 0; row < 5; row++) for (let i = 0; i < 11 - row * 2; i++) ball(b, -(10 - row * 2) * 0.1 + i * 0.2, 1.24 + row * 0.16, 0.36 - row * 0.05, 0.1, i % 7 === 3 ? 'paint#e8a414' : 'paint#f08a12', { seg: 8, steps: 5 });
  for (let i = 0; i < 7; i++) b.cyl(-0.9 + i * 0.3, 1.15, -0.1, 0.045, 0.06, 0.16, { l: 'paint', c: '#ffa42a', glow: 0.3 }, { seg: 8 });
  for (const x of [-1.25, 1.25]) for (const z of [-0.55, 0.55]) b.cyl(x, 1.15, z, 0.025, 0.025, 1.45, 'metal#c8a03c', { seg: 6 });
  b.hip(0, 2.6, 0, 2.7, 1.3, 0.55, 'fabric#2a7a5a', { over: 0.18, lift: 0.12, sag: 0.05, ridge: false });
  for (let i = 0; i < 18; i++) b.blade(V(-1.45 + i * 0.165, 2.54, 0.83), V(-1.3 + i * 0.165, 2.54, 0.83), V(-1.375 + i * 0.165, 2.36, 0.83), i % 2 ? red : 'paint#e8e0c8');
  ball(b, 0, 2.3, 0, 0.11, { l: 'paint', c: '#ffe8b0', glow: 2.4 }, { seg: 8, steps: 5 });
}
function charmerMat(b, rnd) {
  // the snake charmers' carpet: drums, the reed pipe laid down, two cobras raised from their basket
  b.box(-1.6, 0, -1.2, 1.6, 0.03, 1.2, 'fabric#8a2a20');
  for (const x of [-1.2, -0.4, 0.4, 1.2]) b.box(x - 0.09, 0.031, -1.2, x + 0.09, 0.035, 1.2, 'fabric#d8a838');
  for (const [x, z, r] of [[-1.1, -0.7, 0.24], [-0.6, -0.85, 0.19]]) { b.cyl(x, 0.03, z, r * 0.8, r, 0.42, 'wood#8a5a30', { seg: 12 }); b.cyl(x, 0.45, z, r, r, 0.03, 'fabric#e8dcc0', { seg: 12 }); }
  b.lathe(0.7, 0.03, -0.3, [[0.3, 0], [0.42, 0.14], [0.36, 0.26], [0.1, 0.3]], 'thatch#b8904c', { seg: 12 });
  for (const [x, z, s] of [[0.55, 0.1, 1], [0.95, 0.15, 0.85]]) {
    tube(b, [V(x + 0.15, 0.3, z - 0.3), V(x - 0.1, 0.1, z), V(x, 0.12, z + 0.1), V(x, 0.45 * s, z + 0.08), V(x, 0.66 * s, z + 0.14)], 0.045, 0.028, 'paint#3a3428', 7);
    ball(b, x, 0.6 * s, z + 0.12, 0.085, 'paint#4a4030', { seg: 8, steps: 5, sy: 1.25 });
    ball(b, x, 0.69 * s, z + 0.17, 0.035, 'paint#2a2418', { seg: 6, steps: 4 });
  }
  b.beam(V(-0.3, 0.06, 0.6), V(0.25, 0.06, 0.75), 0.04, 'wood#5a3818');
}
function douar(b, v, rnd) {
  // a Berber hamlet: cubes of earth and stone stepped one above another, flat roofs, tiny windows
  const tones = ['plaster#b27a56', 'plaster#a86e4e', 'rubble#b8886a', 'plaster#c08a62'];
  const house = (x, y, z, w, h, d) => {
    const m = tones[(rnd() * 4) | 0];
    b.box(x - w / 2, y - 4, z - d / 2, x + w / 2, y + h, z + d / 2, m);
    b.box(x - w / 2 - 0.12, y + h - 0.05, z - d / 2 - 0.12, x + w / 2 + 0.12, y + h + 0.14, z + d / 2 + 0.12, 'thatch#8a6a4a');
    for (const s of [-1, 1]) b.box(x - w / 2, y + h + 0.14, z + s * d / 2 - 0.1, x + w / 2, y + h + 0.42, z + s * d / 2 + 0.1, m);
    const n = Math.max(1, Math.round(w / 2));
    for (let i = 0; i < n; i++) {
      const wx = x - w / 2 + ((i + 0.5) * w) / n + rr(rnd, -0.2, 0.2);
      b.box(wx - 0.3, y + h - 1.55, z + d / 2, wx + 0.3, y + h - 0.75, z + d / 2 + 0.03, 'plaster#e8d8c0');
      b.box(wx - 0.22, y + h - 1.47, z + d / 2 + 0.02, wx + 0.22, y + h - 0.83, z + d / 2 + 0.045, { l: 'paint', c: '#2a1a12', glow: rnd() < 0.3 ? 1.2 : 0, glowColor: '#ffb050' });
    }
    if (rnd() < 0.5) b.box(x - 0.45, y, z + d / 2, x + 0.45, y + 1.9, z + d / 2 + 0.05, 'door#5a7a9a');
  };
  const rows = [[0, 0, 4], [3.1, -4.4, 3], [6.0, -8.8, 3], [8.6, -13, 2]];
  for (const [y, z, n] of rows) {
    let x = -(n * 5.2) / 2 + rr(rnd, -1.5, 1.5);
    for (let i = 0; i < n; i++) { const w = rr(rnd, 3.8, 6); house(x + w / 2, y + rr(rnd, -0.3, 0.5), z + rr(rnd, -0.8, 0.8), w, rr(rnd, 2.8, 3.8), rr(rnd, 3.6, 4.6)); x += w + rr(rnd, -0.1, 0.8); }
  }
  if (v === 1) { b.box(-9.6, -4, -6.4, -7.6, 12, -4.4, 'plaster#c8946c'); b.pyramid(-8.6, 12, -5.4, 2.2, 2.2, 0.7, 'darktile#4a9a72'); for (let y = 2; y < 11; y += 2.6) b.box(-8.95, y, -4.4, -8.25, y + 1, -4.36, 'paint#2a1a12'); }
}
function potteryStall(b, rnd) {
  // glazed tagines and bowls set out on stone steps by the road
  for (let k = 0; k < 3; k++) {
    const y = k * 0.38, z = -k * 0.6;
    b.box(-2.4, -0.4, z - 0.32, 2.4, y + 0.12, z + 0.3, 'rubble#b08a6a');
    for (let x = -2.1; x <= 2.15; x += 0.53) {
      const c = pick(rnd, ['#b85a2a', '#2a5a9a', '#2a7a5a', '#d8a02c', '#8a2a1c', '#c8a47c']);
      b.lathe(x, y + 0.12, z, [[0.08, 0], [0.23, 0.07], [0.25, 0.1]], `paint${c}`, { seg: 12 });
      if (rnd() < 0.75) b.lathe(x, y + 0.22, z, [[0.24, 0], [0.16, 0.12], [0.06, 0.27], [0.035, 0.34], [0.06, 0.37], [0.001, 0.4]], `paint${c}`, { seg: 12 });
    }
  }
}
function rugRack(b, rnd) {
  // Berber carpets hung over a rail: red grounds, lozenges and bands
  for (const x of [-3, 0, 3]) b.cyl(x, -0.3, 0, 0.07, 0.06, 2.9, 'wood#6a4a2c', { seg: 6 });
  b.beam(V(-3.1, 2.55, 0), V(3.1, 2.55, 0), 0.07, 'wood#6a4a2c');
  for (let r = 0; r < 4; r++) {
    const x0 = -2.95 + r * 1.5, w = 1.35, top = 2.56, bot = rr(rnd, 0.25, 0.55);
    const ground = pick(rnd, ['#a8281c', '#8a1c22', '#c4581c', '#e0d4bc', '#23386a']);
    b.quad(V(x0, bot, 0.05), V(x0 + w, bot, 0.05), V(x0 + w, top, 0.05), V(x0, top, 0.05), `fabric${ground}`, { double: true });
    for (const y of [bot + 0.12, bot + 0.3, top - 0.35, top - 0.18]) b.box(x0, y, 0.052, x0 + w, y + 0.07, 0.06, `fabric${pick(rnd, ['#1c2a4a', '#e8d8a8', '#2a6a4a', '#141414'])}`);
    const cx = x0 + w / 2;
    for (let k = 0; k < 2; k++) {
      const cy = bot + 0.75 + k * 0.7;
      for (const [s, c, z] of [[0.32, '#e8d8a8', 0.062], [0.22, '#1c2a4a', 0.066], [0.1, '#d8a02c', 0.07]]) b.quad(V(cx - s * 1.3, cy, z), V(cx, cy - s, z), V(cx + s * 1.3, cy, z), V(cx, cy + s, z), `fabric${c}`);
    }
    for (let i = 0; i < 16; i++) b.beam(V(x0 + 0.04 + i * 0.084, bot, 0.05), V(x0 + 0.04 + i * 0.084, bot - 0.13, 0.05), 0.014, 'fabric#e8dcc0');
  }
}
// one earthen tower-house of a ksar, narrowing upwards, its top carved with niches and lozenges
function kasbahTower(b, x, y, z, w, h, rnd) {
  const c = pick(rnd, ['plaster#b4724a', 'plaster#a8663f', 'plaster#bd7e56']), deco = 'plaster#c89068', dark = 'paint#3a2014';
  const t = w * 0.07;
  const geo = new THREE.CylinderGeometry((w / 2 - t) * Math.SQRT2, (w / 2) * Math.SQRT2, h + 3, 4, 1).rotateY(Math.PI / 4);
  geo.translate(x, y + (h - 3) / 2, z);
  const flatg = geo.toNonIndexed(); flatg.computeVertexNormals();
  b.mesh(flatg, c); geo.dispose(); flatg.dispose();
  const top = y + h, hw = w / 2 - t * 0.85;
  for (let side = 0; side < 4; side++) b.at(x, 0, z, side * Math.PI / 2, () => {
    const f = hw + 0.03;
    for (let i = -2; i <= 2; i++) b.quad(V(i * w * 0.15 - 0.16, top - 1.75, f + 0.02), V(i * w * 0.15 + 0.16, top - 1.75, f + 0.02), V(i * w * 0.15 + 0.16, top - 0.95, f + 0.02), V(i * w * 0.15 - 0.16, top - 0.95, f + 0.02), dark);
    for (let i = -3; i <= 3; i++) { const cx = i * w * 0.11; b.quad(V(cx - 0.19, top - 2.35, f + 0.04), V(cx, top - 2.62, f + 0.04), V(cx + 0.19, top - 2.35, f + 0.04), V(cx, top - 2.08, f + 0.04), deco); }
    for (const yy of [top - 0.72, top - 2.0, top - 2.85]) b.box(-hw, yy, f - 0.03, hw, yy + 0.14, f + 0.07, deco);
    if (rnd() < 0.8) b.box(-0.25, y + h * 0.35, w / 2 - t * 0.4, 0.25, y + h * 0.35 + 0.7, w / 2 - t * 0.4 + 0.06, dark);
  });
  // stepped merlons at the corners
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const cx = x + sx * (hw - 0.3), cz = z + sz * (hw - 0.3);
    b.box(cx - 0.42, top, cz - 0.42, cx + 0.42, top + 0.45, cz + 0.42, c);
    b.box(cx - 0.27, top + 0.45, cz - 0.27, cx + 0.27, top + 0.85, cz + 0.27, c);
    b.pyramid(cx, top + 0.85, cz, 0.3, 0.3, 0.35, c);
  }
}
function ksar(b, rnd) {
  // Aït Benhaddou: towers and houses climbing the hill to the old granary on top
  const hillY = (x, z) => 24 * Math.exp(-((x / 34) ** 2 + ((z + 24) / 22) ** 2));
  // the bare rocky hill the village is built up, broken ledges showing between the houses
  const hill = surface(56, 30, (u, v) => {
    const x = (u - 0.5) * 128, z = 9 - v * 76;
    const k = 1 + 0.3 * Math.max(0, -z - 32) / 14;
    return V(x, Math.min(27, hillY(x * 0.86, z * 0.94 - 2) * k) - 2.4 + (1.7 * fbm(x / 7, z / 6) + 0.6 * fbm(x / 2.3, z / 2)) * smooth(1, 7, -z + 4), z);
  }, '#b07c54', { closed: false, tint: (c, p) => c.multiplyScalar(0.84 + 0.3 * noise(p.x / 4, p.z / 3) + 0.12 * noise(p.y * 2, p.x)) });
  b.mesh(hill, 'rubble#c08a60');
  hill.dispose();
  for (let row = 0; row < 7; row++) {
    for (let x = -40 + row * 3.4 + rr(rnd, -2, 2); x <= 40 - row * 3.4;) {
      const z = 4 - row * 5.4 + 2.2 * Math.sin(x / 9 + row * 2) + rr(rnd, -1.2, 1.2);
      if (row && rnd() < 0.12) { x += rr(rnd, 2.5, 5); continue; } // a gap where the rock comes through
      const w = rr(rnd, 3.6, 7.6), y = hillY(x, z) - 1.2 + rr(rnd, -0.6, 1.1);
      if (rnd() < (row === 0 ? 0.36 : 0.22)) kasbahTower(b, x + w / 2, y, z + rr(rnd, -1, 1), w * 0.82, rr(rnd, 8.5, 14), rnd);
      else {
        const h = rr(rnd, 3.6, 6.4), c = pick(rnd, ['plaster#b4724a', 'plaster#aa6a44', 'plaster#c08258']);
        b.box(x, y - 8, z - 2.4, x + w, y + h, z + 2.4, c);
        for (let i = 0; i < w - 1; i += 1.3) b.box(x + 0.4 + i, y + h - 1.3, z + 2.4, x + 0.85 + i, y + h - 0.7, z + 2.44, 'paint#32180e');
        b.box(x - 0.08, y + h, z - 2.48, x + w + 0.08, y + h + 0.16, z + 2.48, 'plaster#c8946c');
        for (let i = 0; i < w; i += 1.1) b.box(x + i, y + h + 0.16, z + 2.1, x + i + 0.55, y + h + 0.55, z + 2.45, c);
      }
      x += w + rr(rnd, -0.4, 0.5);
    }
  }
  b.box(-7, 18, -30, 7, 27.5, -20, 'rubble#c08a62');
  for (let x = -6.6; x < 6; x += 1.7) b.box(x, 27.5, -20.8, x + 0.9, 28.4, -20, 'plaster#b4724a');
  b.box(-0.8, 21, -19.98, 0.8, 24, -19.9, 'paint#2a140c');
  // the outer wall with its gate, at the foot
  pisewall(b, 0.01, rnd);
  b.at(-14, 0, 10, 0, () => pisewall(b, 24, rnd));
  b.at(17, 0, 10, 0, () => pisewall(b, 26, rnd));
  kasbahTower(b, -28, -0.5, 9, 5.4, 10, rnd);
  kasbahTower(b, 31, -0.5, 9, 5.4, 11, rnd);
}
function laden(b, rnd) {
  // saddle baskets and a folded blanket for a mule
  for (const s of [-1, 1]) {
    b.lathe(s * 0.42, 0.78, -0.12, [[0.16, 0], [0.26, 0.2], [0.24, 0.48], [0.27, 0.52]], 'thatch#b8945a', { seg: 11 });
    for (let i = 0; i < 26; i++) { const p = V(s * 0.42 + rr(rnd, -0.17, 0.17), 1.3, -0.12 + rr(rnd, -0.17, 0.17)); b.blade(p, p.clone().add(V(0.09, 0.02, 0)), p.clone().add(V(rr(rnd, -0.15, 0.15), rr(rnd, 0.1, 0.35), rr(rnd, -0.15, 0.15))), i % 3 ? 'leaf#5a8a32' : 'thatch#d8b85c'); }
  }
  b.box(-0.3, 1.17, -0.45, 0.3, 1.28, 0.2, 'fabric#a8301c');
  for (const z of [-0.36, -0.14, 0.08]) b.box(-0.31, 1.28, z, 0.31, 1.29, z + 0.07, 'fabric#e8c46a');
}
function stork(b) {
  // a white stork standing on its nest of sticks
  const r = rng(12);
  for (let i = 0; i < 90; i++) { const a = r() * TAU, k = r() * 0.7, p = V(Math.cos(a) * k, r() * 0.3, Math.sin(a) * k); b.beam(p, p.clone().add(V(rr(r, -0.5, 0.5), rr(r, -0.1, 0.15), rr(r, -0.5, 0.5))), 0.025, r() < 0.5 ? 'wood#6a5438' : 'wood#8a7450'); }
  for (const s of [-1, 1]) b.beam(V(s * 0.07, 0.25, 0), V(s * 0.06, 0.75, 0.02), 0.028, 'paint#c8301c');
  ball(b, 0, 0.9, -0.02, 0.17, 'paint#f0ece2', { seg: 10, steps: 7, sy: 1 });
  tube(b, [V(0, 0.9, -0.1), V(0, 0.84, -0.4), V(0, 0.76, -0.56)], 0.12, 0.02, 'paint#17151a', 7);
  tube(b, [V(0, 0.95, 0.1), V(0, 1.18, 0.2), V(0, 1.36, 0.19)], 0.07, 0.04, 'paint#f0ece2', 7);
  ball(b, 0, 1.39, 0.2, 0.055, 'paint#f0ece2', { seg: 8, steps: 5 });
  tube(b, [V(0, 1.39, 0.24), V(0, 1.33, 0.46)], 0.022, 0.006, 'paint#c8301c', 6);
}

async function marrakechInit(assets, kit) {
  const P = partsFor(kit, 'mk'), parts = P.parts;
  const mats = { walk: coat('mkwalk', { walk: 5 }), stand: coat('mkstand') };
  const board = boardMaker(kit);
  const sRiad = board(['رياض النخيل', 'Riad · Artisanat'], { w: 2.8, h: 0.75, bg: '#2a4a3a', fg: '#f4e8c8' });
  const sStall = ['١٤ · شواء', '٣٢ · حريرة', '٧ · طاجين'].map((t) => board(t, { w: 2.0, h: 0.42, bg: '#f0e8d4', fg: '#8a2418', lit: 0.5 }));
  for (let v = 0; v < 3; v++) { P.add(`riad${v}`, (b) => riad(b, v, kit.rng(101 + v), sRiad)); await kit.breathe(); }
  P.add('koutoubia', (b) => koutoubia(b));
  await kit.breathe();
  P.add('wall', (b) => pisewall(b, 14, kit.rng(5)));
  P.add('tower', (b) => rampartTower(b, kit.rng(6)));
  P.add('bab', (b) => babGate(b, kit.rng(7)));
  for (let i = 0; i < 3; i++) P.add(`stall${i}`, (b) => foodStall(b, kit.rng(111 + i), sStall[i]));
  P.add('juice', (b) => juiceCart(b, kit.rng(9)));
  for (let v = 0; v < 3; v++) P.add(`parasol${v}`, (b) => parasol(b, v, kit.rng(117 + v)));
  P.add('charmer', (b) => charmerMat(b, kit.rng(10)));
  P.add('bulbs', (b) => {
    // a sagging wire of bare bulbs, one 8 m span running along the stalls
    for (let i = 0; i < 9; i++) {
      const u = i / 8, y = -Math.sin(u * Math.PI) * 0.45;
      ball(b, 0, y, -u * 8, 0.085, { l: 'paint', c: '#ffdc96', glow: 3.2 }, { seg: 5, steps: 3 });
      if (i < 8) b.beam(V(0, y + 0.07, -u * 8), V(0, -Math.sin(((i + 1) / 8) * Math.PI) * 0.45 + 0.07, -(i + 1)), 0.015, 'paint#2a2016');
    }
  }, { castShadow: false });
  await kit.breathe();
  for (let v = 0; v < 2; v++) { P.add(`douar${v}`, (b) => douar(b, v, kit.rng(121 + v))); await kit.breathe(); }
  P.add('pottery', (b) => potteryStall(b, kit.rng(13)));
  P.add('rugs', (b) => rugRack(b, kit.rng(14)));
  P.add('laden', (b) => laden(b, kit.rng(15)));
  P.add('stork', (b) => stork(b));
  await kit.breathe();
  P.add('ksar', (b) => ksar(b, kit.rng(131)));
  await kit.breathe();
  // the mule: a bay with pale muzzle, built like the donkey of the Nile but standing under its load
  const mule = () => {
    const c = '#5e4434', pale = '#c4b4a0', dk = '#241a12';
    const prims = [
      { a: [0, 0.94, -0.36], b: [0, 0.96, 0.24], r: [0.25, 0.27], sx: 0.78, k: 0.1, c },
      { a: [0, 1.04, 0.3], b: [0, 1.42, 0.56], r: [0.17, 0.1], sx: 0.6, k: 0.08, c, rig: [[0, 0, 0, 0], [0.7, 0, 0, 0]] },
      { a: [0, 1.47, 0.6], b: [0, 1.2, 0.94], r: [0.115, 0.062], sx: 0.82, k: 0.04, c, rig: [1, 0, 0, 0] },
      { a: [0, 1.18, 0.95], r: [0.075], k: 0.03, c: pale, rig: [1, 0, 0, 0] },
      { a: [0.07, 1.56, 0.56], b: [0.13, 1.86, 0.5], r: [0.048, 0.016], k: 0.015, c, rig: [1, 0, 0, 0] }, { a: [-0.07, 1.56, 0.56], b: [-0.13, 1.86, 0.5], r: [0.048, 0.016], k: 0.015, c, rig: [1, 0, 0, 0] },
      { a: [0, 1.2, 0.28], b: [0, 1.52, 0.5], r: [0.03, 0.03], sx: 0.4, k: 0.02, c: dk },
      { a: [0, 1.02, -0.56], b: [0, 0.54, -0.68], r: [0.035, 0.05], k: 0.02, c: dk, rig: [[0, 0, 0, 0], [0, 0, 0, 0.8]] },
    ];
    legPrims(prims, { x: 0.13, c, low: dk, front: [[0.86, 0.22, 0.095], [0.48, 0.24, 0.042], [0.04, 0.25, 0.04]], hind: [[0.94, -0.34, 0.13], [0.52, -0.42, 0.048], [0.04, -0.34, 0.04]] });
    return beast(prims, [], 0.03);
  };
  P.mesh('mule', mule(), mats.stand);
  P.mesh('camel', camelRest(), mats.stand);
  P.mesh('horse', hantourHorse(), mats.stand);
  P.add('caleche', (b) => hantour(b));
  await kit.breathe();

  const red = rockMat({ key: 'atlas', bed: 0.5, bedScale: 0.7, grain: 0.6, streak: 0.3, streakScale: [0.6, 0.07, 0.6], scale: 2.6 });
  for (let i = 0; i < 3; i++) P.mesh(`rock${i}`, boulder(91 + i * 5, 1, 0.85, 1, { colour: ['#a85c40', '#b87450', '#98584a'][i], facets: 0.45, rough: 0.2 }), red);

  P.forest('date', { species: 'datepalm', h: 11, tint: '#dce4b0' });
  P.forest('date2', { species: 'datepalm', h: 7.5, tint: '#d4dca0' });
  P.forest('orange', { species: 'lemon', h: 4.2, tint: '#d0e8b0' });
  P.forest('walnut', { species: 'broad', h: 7.5, w: 1.2, tint: '#b8d080' });
  P.forest('olive', { species: 'olive', h: 4.5 });
  P.forest('cedar', { species: 'cypress', h: 6, w: 1.6, tint: '#98b098' });
  P.forest('juniper', { species: 'bush', h: 2.6, tint: '#8a9a6a' });
  P.forest('oleander', { species: 'azalea', h: 2.2, tint: '#f0c8d8' });
  parts.mk_oleander.geometry.userData.grows = { species: 'azalea', group: 'pink', h: 2.2, tint: '#ffffff' };
  P.tuft('dry', { clump: 'tussock', h: 0.45, tint: '#c4a878' });
  P.tuft('barley', { clump: 'rice', h: 0.6, w: 0.8, tint: '#7e9c40' });

  const still = (f, name, s, d, o = {}) => f.put(`mk_${name}`, s, d, o);
  const populate = (f) => {
    const id = f.segmentAt(f.s0 + 40).id;
    if (id === 'jemaa') {
      // café and shop fronts ringing the square, barrows along the roadside
      for (const side of [-1, 1]) {
        let s = f.s0 + 0.5, v = f.k + side + 3;
        while (s < f.s0 + 80) {
          const i = ((v % 3) + 3) % 3, w = [8, 6.5, 10][i], d = side * (side < 0 ? 30 : 17);
          // the square's edge is ragged: every house its own height, shade and step forward or back
          if (f.free(s + w / 2, d, 1)) f.put(`mk_riad${i}`, s + w / 2, d + side * rr(f.rnd, -0.6, 2.2), { face: 'road', y: f.roadY(s) - 0.1, scale: [1, rr(f.rnd, 0.82, 1.22), 1], color: ['#ffffff', '#f4e0d0', '#ffd8c0', '#e0c8bc', '#fff0e0', '#eccbb0'][f.rnd() * 6 | 0] });
          s += w + 0.1; v = v + 1 + (f.rnd() * 2 | 0);
        }
      }
      every(f, 37, 11, (s) => { if (f.free(s, -16, 3)) f.put(`mk_stall${(((s | 0) % 3) + 3) % 3}`, s, -16 - f.rnd() * 6, { face: 'road' }); });
      every(f, 53, 30, (s) => { if (f.free(s, 7, 2)) f.put('mk_juice', s, f.half + 3.2, { face: 'road' }); });
      // the square itself is full: sellers under their parasols all over it, more barrows of oranges
      for (const [side, n, d0, d1] of [[1, 9, 5.5, 14], [-1, 8, 5.5, 26]]) for (let i = 0; i < n; i++) {
        const s = f.s0 + rr(f.rnd, 0, 80), d = side * rr(f.rnd, f.half + d0 - 3, f.half + d1 - 3);
        if (f.free(s, d, 1.2)) f.put(f.rnd() < 0.82 ? `mk_parasol${f.rnd() * 3 | 0}` : 'mk_juice', s, d, { face: 'road', rot: rr(f.rnd, -0.7, 0.7), y: f.roadY(s) - 0.02 });
      }
    } else if (id === 'ramparts') {
      for (let s = f.s0 + 7; s < f.s0 + 80; s += 14) {
        if (f.free(s, -15, 3)) f.put('mk_wall', s, -15, { face: 'road', y: f.roadY(s) - 0.2 });
        if (f.free(s, 13, 3)) f.put(`mk_riad${((Math.floor(s / 14) % 3) + 3) % 3}`, s, f.half + 7.5, { face: 'road', y: f.roadY(s) + 0.05 });
        if (f.free(s, 24, 3) && f.rnd() < 0.7) f.put(`mk_riad${(((Math.floor(s / 14) + 1) % 3) + 3) % 3}`, s + 4, 22 + f.rnd() * 6, { face: 'road', y: f.roadY(s) - 0.5 });
      }
      every(f, 56, 0, (s) => { if (f.free(s, -15, 3)) f.put('mk_tower', s, -15.2, { face: 'road', y: f.roadY(s) - 0.2 }); });
    } else if (id === 'palmeraie') {
      // low earth walls between the gardens
      for (let s = f.s0 + 7; s < f.s0 + 80; s += 14) if (Math.floor(s / 112) % 2 === 0 && f.free(s, 18, 3)) f.put('mk_wall', s, 19, { face: 'road', scale: [1, 0.3, 0.6] });
    } else if (id === 'ourika') {
      if (f.k % 2 === 0) {
        const s = f.s0 + 30 + f.rnd() * 20, d = -rr(f.rnd, 36, 56);
        if (f.free(s, d, 14)) f.put(`mk_douar${f.k % 4 ? 0 : 1}`, s, d, { face: 'road', y: f.groundY(s, d) - 0.4 });
      }
      for (let i = 0; i < 6; i++) { const s = f.s0 + f.rnd() * 80, d = rr(f.rnd, 14, 40); f.put(`mk_rock${i % 3}`, s, d, { scale: rr(f.rnd, 0.3, 1.1), rot: f.rnd() * 6 }); }
    } else {
      for (let i = 0; i < (id === 'tichka' ? 22 : 9); i++) {
        const s = f.s0 + f.rnd() * 80, side = f.rnd() < 0.5 ? -1 : 1, d = side * (f.half + 2.5 + f.rnd() * f.rnd() * 50);
        if (!f.free(s, d, 2)) continue;
        f.put(`mk_rock${i % 3}`, s, d, { scale: (id === 'tichka' && Math.abs(d) > 12 ? rr(f.rnd, 1, 4.5) : rr(f.rnd, 0.15, 0.8)), rot: f.rnd() * 6, sink: 0.2 });
      }
      // kilometre stones of the mountain road
      every(f, 100, 40, (s) => f.put('mk_rock2', s, f.half + 0.8, { scale: [0.18, 0.55, 0.18] }));
    }
  };

  const events = {
    souks: (f) => {
      // the night market of the square: rows of stalls under lamps, smoke rising
      const fires = [];
      for (let r = 0; r < 3; r++) for (let i = 0; i < 6; i++) {
        const s = f.at + i * 7.5 + (r % 2) * 2, d = -(10 + r * 6.5);
        f.put(`mk_stall${(i + r) % 3}`, s, d, { face: 'road' });
        if (r < 2 && i % 2 === 0) fires.push(smoke(f, s, d - 0.2, f.roadY(s) + 1.3, { count: 18, size: [0.4, 3], rise: 1, opacity: 0.22, colour: '#d8ccc0' }));
      }
      for (let r = 0; r < 4; r++) for (let i = 0; i < 6; i++) f.put('mk_bulbs', f.at + i * 8, -(7 + r * 6.5), { y: f.roadY(f.at) + 3.5 });
      return { update: ({ t }) => fires.forEach((p) => p.set(t)) };
    },
    juice: (f, q) => { for (let i = 0; i < 4; i++) f.put('mk_juice', f.at + i * 4.2, q.side * (f.half + 2), { face: 'road' }); },
    charmers: (f, q) => {
      for (let i = 0; i < 3; i++) f.put('mk_charmer', f.at + i * 6, q.side * (f.half + 3.2), { face: 'road', rot: rr(f.rnd, -0.3, 0.3) });
      f.put('mk_juice', f.at + 22, q.side * (f.half + 2.5), { face: 'road' });
    },
    koutoubia: (f) => {
      f.put('mk_koutoubia', f.at + 30, -48, { face: 'road', rot: 0.5 });
      // its garden of palms, orange trees and the low mosque wall
      for (let i = 0; i < 5; i++) f.put('mk_wall', f.at - 26 + i * 14, -55, { face: 'road', scale: [1, 0.8, 1] });
      for (let i = 0; i < 16; i++) f.put(i % 2 ? 'mk_date' : 'mk_orange', f.at + rr(f.rnd, -20, 70), -rr(f.rnd, 18, 36), { rot: f.rnd() * 6 });
    },
    storks: (f, q) => {
      const d = q.side < 0 ? -15.4 : 15;
      f.put('mk_wall', f.at, d, { face: 'road', y: f.roadY(f.at) - 0.2 });
      f.put('mk_tower', f.at + 10, d, { face: 'road', y: f.roadY(f.at) - 0.2 });
      for (const [ds, h] of [[-5, 7.7], [2, 7.7], [10, 10.3]]) f.put('mk_stork', f.at + ds, d, { y: f.roadY(f.at) - 0.2 + h, rot: f.rnd() * 6 });
    },
    bab: (f, q) => {
      f.put('mk_bab', f.at + 8, q.side * 11.5, { face: 'road', y: f.roadY(f.at) - 0.1 });
      for (const ds of [-6, 22]) f.put('mk_wall', f.at + ds, q.side * 12.2, { face: 'road', y: f.roadY(f.at) - 0.2 });
      f.put('mk_stork', f.at + 3, q.side * 12.4, { y: f.roadY(f.at) + 9.5 });
    },
    caleche: (f, q) => {
      for (let i = 0; i < 3; i++) {
        const s = f.at + i * 9, d = q.side * (f.half + 1.8);
        f.put('mk_caleche', s, d, { face: 'along', y: f.roadY(s) + 0.05 });
        f.put('mk_horse', s + 2.4, d, { face: 'along', y: f.roadY(s) + 0.05 });
      }
    },
    camels: (f, q) => {
      for (let i = 0; i < 6; i++) still(f, 'camel', f.at + i * 4.4, q.side * (10 + (i % 2) * 2.4), { rot: -q.side * 1.5 + rr(f.rnd, -0.4, 0.4), scale: rr(f.rnd, 0.95, 1.08) });
    },
    pottery: (f, q) => { for (let i = 0; i < 3; i++) f.put('mk_pottery', f.at + i * 5.6, q.side * (f.half + 2.6), { face: 'road' }); },
    rugs: (f, q) => { for (let i = 0; i < 3; i++) f.put('mk_rugs', f.at + i * 7, q.side * (f.half + 3.2), { face: 'road', rot: rr(f.rnd, -0.15, 0.15) }); },
    mules: (f, q) => {
      for (let i = 0; i < 3; i++) {
        const s = f.at + i * 6.5, d = q.side * (f.half + 1.7), rot = i % 2 ? 0.3 : -0.2;
        f.put('mk_mule', s, d, { face: 'along', rot });
        f.put('mk_laden', s, d, { face: 'along', rot });
      }
    },
    village: (f, q) => {
      const d = q.side * 30;
      f.put('mk_douar1', f.at + 16, d, { face: 'road', y: f.groundY(f.at + 16, d) - 0.3 });
      f.put('mk_douar0', f.at + 46, d + q.side * 12, { face: 'road', y: f.groundY(f.at + 46, d + q.side * 12) - 0.3 });
      for (let i = 0; i < 9; i++) f.put('mk_walnut', f.at + rr(f.rnd, -10, 60), q.side * rr(f.rnd, 9, 18), { rot: f.rnd() * 6 });
    },
    cliffs: (f, q) => {
      // the pass is cut through banded red rock
      for (let i = 0; i < 14; i++) {
        const s = f.at + i * 5 + rr(f.rnd, -2, 2), d = q.side * (f.half + 9 + f.rnd() * 5);
        f.put(`mk_rock${i % 3}`, s, d, { y: f.groundY(s, d) + rr(f.rnd, 0, 3), scale: [rr(f.rnd, 4, 6), rr(f.rnd, 5, 11), rr(f.rnd, 4, 6)], rot: f.rnd() * 6 });
      }
    },
    ksar: (f) => {
      const s = f.at + 430, d = -96;
      f.put('mk_ksar', s, d, { y: f.groundY(s, d) - 0.5, rot: 0.62 });
      for (let i = 0; i < 130; i++) {
        const ss = f.at + rr(f.rnd, 180, 560), dd = -rr(f.rnd, 26, 56);
        f.put(i % 3 === 0 ? 'mk_date' : i % 3 === 1 ? 'mk_date2' : 'mk_oleander', ss, dd, { rot: f.rnd() * 6 });
      }
    },
  };

  return {
    parts, populate, events,
    update: ({ t }) => { clock.value = t; },
    backdrop(b) {
      // the High Atlas, snow on the summits, ahead and to the sides
      b.range({ r0: 1500, r1: 2300, na: 720, nr: 30, height: (x, z, th, t) => b.crest(t, x, z) * b.sunGap(th, 0.3) * (40 + 210 * b.ridged(x / 620, z / 620)) },
        { rock: '#8a6450', rock2: '#9a7458', veg: '#6a6a3a', vegLine: 120, vegAmt: 0.5, snowLine: 215, snowAmt: 0.8, streak: 0.6, strata: 0.3, haze: 0.45, bump: 0.95 }, -24);
      b.range({ r0: 2400, r1: 3200, na: 600, nr: 22, height: (x, z, th, t) => b.crest(t, x, z) * b.sunGap(th, 0.4) * (150 + 330 * b.ridged(x / 820 + 5, z / 820)) },
        { rock: '#6c6472', rock2: '#78707c', snowLine: 260, snowAmt: 1, streak: 1, haze: 0.66, bump: 0.8 }, -32);
    },
  };
}

const maFlat = sides(flat({ drop: 0.15, rough: 0.12 }));
const maPalm = sides(hills({ amp: 2.5, from: 30, reach: 80, scale: 90 }));
const maValley = sides(mountains({ height: 90, from: 22, reach: 210, scale: 120, foot: 3 }), river({ from: 12, width: 14, depth: 1.4, bank: 1.5, far: 70 }));
const maPass = sides(cliff({ from: 11, height: 30, run: 34, ledge: 6 }), valley({ from: 9, depth: 15, run: 40, floor: 50, rise: 90 }));
const maKsar = (s, a, ry, level, side) => ry - 0.3 - (side < 0 ? 4 * smooth(16, 30, a) * (1 - smooth(52, 66, a)) : 0) + (side > 0 ? 40 * smooth(90, 300, a) * (0.4 + ridged(s / 150, a / 150)) : 0) + 0.5 * fbm(s / 30, a / 30) * smooth(10, 30, a);
const MA_RED = { verge: ['soil', [1.3, 0.86, 0.62]], land: ['soil', [1.3, 0.84, 0.6]], rock: { above: 12, tint: [1.35, 0.85, 0.66] } };

const MARRAKECH = {
  id: 'ma-marrakech', country: 'Maroc', name: 'Marrakech – Atlas', flag: '🇲🇦', continent: 'africa',
  blurb: 'Quảng trường Jemaa el-Fnaa, tường thành đỏ, vườn chà là, làng Berber và thành đất Aït Benhaddou',
  leftHand: false, kind: ['town', 'mountain', 'desert'], season: 'spring',
  road: { lanes: 2, laneWidth: 3, shoulder: 0.3, surface: 'asphalt', markings: { centre: 'dashed-white', edge: 'white' }, bend: 0.55, height: (s) => 5.5 + 0.5 * Math.sin(s / 230) + 16 * smooth(2900, 4600, s) - 12 * smooth(5000, 5800, s) },
  water: { level: 2.2, color: '#6a5a40', mix: 0.7, waves: 0.2 },
  times: { sunset: 5, day: 3, night: 2, dawn: 2 },
  weather: { clear: 7, overcast: 1.5, rain: 0.4, fog: 0.3 },
  air: { tint: '#e2bc98', mix: 0.14, near: 260, far: 1700 },
  life: [],
  traffic: { density: 0.35, mix: { sedan: 4, hatch: 2, van: 2, moto: 3, bicycle: 1.2, pickup: 1, bus: 0.4, boxtruck: 0.6 } },
  people: { density: 0.5, dress: ['djellaba có mũ trùm', 'khăn trùm đầu', 'giày da babouche vàng', 'khăn turban Berber'], activities: ['bán nước cam', 'uống trà bạc hà', 'thổi kèn dụ rắn', 'dệt thảm', 'chăn dê', 'dắt la thồ hàng'] },
  signs: { style: 'vienna', name: 'مراكش', alt: 'Marrakech' },
  authentic: {
    souks: 'Chợ đêm Jemaa el-Fnaa: hàng quán nướng, súp harira và tagine dưới đèn',
    juice: 'Xe bán nước cam vắt là hình ảnh của quảng trường Jemaa el-Fnaa',
    charmers: 'Người dụ rắn trải thảm trên quảng trường, một phần di sản truyền khẩu UNESCO ghi nhận',
    koutoubia: 'Tháp giáo đường Koutoubia thế kỷ 12 với ba quả cầu đồng trên đỉnh',
    storks: 'Cò trắng làm tổ trên tường thành đất của Marrakech',
    bab: 'Cổng Bab Agnaou chạm đá vào khu Kasbah',
    caleche: 'Xe ngựa calèche xanh đen đón khách quanh tường thành',
    camels: 'Lạc đà trong rừng chà là Palmeraie',
    balloons: 'Khinh khí cầu bay lúc bình minh ngoài Marrakech',
    pottery: 'Hàng gốm tagine tráng men bên đường lên Ourika',
    rugs: 'Thảm Berber dệt tay treo bán ven đường núi',
    mules: 'La thồ hàng là phương tiện của làng núi Atlas',
    village: 'Làng Berber nhà đất mái bằng xếp tầng trên sườn núi, dưới bóng óc chó',
    cliffs: 'Đường đèo Tizi n’Tichka cắt qua núi đá đỏ',
    animals: 'Đàn dê và cừu trên sườn núi Atlas',
    birds: 'Chim én và đại bàng núi',
    ksar: 'Ksar Aït Benhaddou, thành đất nhiều tháp bên bờ suối cạn, di sản UNESCO',
  },
  route: {
    length: 6600, limit: 55, blend: 120,
    zones: [{ from: 0, limit: 40 }, { from: 1900, limit: 60 }],
    segments: [
      { at: 0, id: 'jemaa', name: 'Quảng trường Jemaa el-Fnaa', people: { density: 0.95 }, terrain: maFlat, pavement: 2.6, kerb: '#c89a7c', ground: { land: ['paving', [1.1, 0.84, 0.68]], pave: ['paving', [1.05, 0.82, 0.68]] }, plants: [{ kind: 'mk_orange', every: 29, d: [7.6, 8] }] },
      { at: 900, id: 'ramparts', name: 'Dọc tường thành đỏ', terrain: maFlat, pavement: 2.4, kerb: '#c89a7c', ground: { land: ['soil', [1.3, 0.86, 0.62]], pave: ['paving', [1.1, 0.84, 0.68]] }, plants: [{ kind: 'mk_orange', every: 15, d: [6.4, 6.8] }, { kind: 'mk_date', per100: 3, d: [8.5, 11.5], side: 'left' }] },
      { at: 1900, id: 'palmeraie', name: 'Vườn chà là Palmeraie', terrain: maPalm, ground: MA_RED, plants: [
        { kind: 'mk_date', per100: 11, d: [6, 70], bias: 1.3 }, { kind: 'mk_date2', per100: 9, d: [7, 50] }, { kind: 'mk_barley', per100: 120, d: [8, 30], side: 'left' }, { kind: 'mk_dry', per100: 40, d: [4, 30] }, { kind: 'mk_olive', per100: 2, d: [12, 60] },
      ] },
      { at: 2900, id: 'ourika', name: 'Thung lũng Ourika', terrain: maValley, ground: { ...MA_RED, land: ['soil', [1.2, 0.9, 0.62]], shore: ['soil', [1.0, 0.82, 0.62]] }, plants: [
        { kind: 'mk_walnut', per100: 6, d: [8, 34], side: 'right' }, { kind: 'mk_walnut', per100: 2, d: [30, 80], side: 'left' }, { kind: 'mk_olive', per100: 5, d: [9, 60], side: 'left' }, { kind: 'mk_oleander', per100: 8, d: [8, 13], side: 'right' }, { kind: 'mk_barley', per100: 140, d: [6, 22], side: 'left' }, { kind: 'mk_juniper', per100: 5, d: [20, 110] },
      ] },
      { at: 4300, id: 'tichka', name: 'Đèo Tizi n’Tichka', terrain: maPass, ground: MA_RED, plants: [
        { kind: 'mk_juniper', per100: 9, d: [7, 90] }, { kind: 'mk_cedar', per100: 1.2, d: [14, 80], side: 'left' }, { kind: 'mk_dry', per100: 40, d: [4, 24] },
      ] },
      { at: 5500, id: 'benhaddou', name: 'Aït Benhaddou', terrain: sides(maKsar), ground: { ...MA_RED, shore: ['soil', [1.1, 0.9, 0.7]] }, plants: [
        { kind: 'mk_dry', per100: 30, d: [5, 26] }, { kind: 'mk_date2', per100: 3, d: [8, 24], side: 'right' }, { kind: 'mk_juniper', per100: 3, d: [20, 80], side: 'right' },
      ] },
    ],
    events: [
      { at: 130, span: 40, kind: 'souks', name: 'Chợ đêm Jemaa el-Fnaa', clear: [[-34, -5], [4, 8]] },
      { at: 310, span: 20, kind: 'juice', name: 'Hàng nước cam', params: { side: 1 }, clear: [4, 10] },
      { at: 500, span: 40, kind: 'koutoubia', name: 'Tháp Koutoubia', lead: 1100, trail: 350, clear: [-60, -5] },
      { at: 700, span: 26, kind: 'charmers', name: 'Góc người dụ rắn', params: { side: 1 }, clear: [4, 12] },
      { at: 870, span: 26, kind: 'caleche', name: 'Bến xe ngựa', params: { side: -1 }, clear: [-9, -3] },
      { at: 1080, span: 14, kind: 'storks', name: 'Tổ cò trên tường thành', params: { side: -1 }, clear: [-22, -8] },
      { at: 1300, span: 60, kind: 'bab', name: 'Cổng Bab Agnaou', params: { side: 1 }, clear: [4.5, 24], lead: 700 },
      { at: 1520, span: 26, kind: 'caleche', name: 'Xe ngựa calèche', params: { side: 1 }, clear: [3, 9] },
      { at: 1740, span: 14, kind: 'storks', name: 'Đàn cò trên thành', params: { side: -1 }, clear: [-22, -8] },
      { at: 1980, span: 30, kind: 'camels', name: 'Lạc đà trong vườn chà là', params: { side: 1 }, clear: [6, 18] },
      { at: 2160, span: 40, kind: 'balloons', name: 'Khinh khí cầu bình minh', params: { count: 5, d: -140 } },
      { at: 2350, span: 20, kind: 'mules', name: 'Đàn la thồ cỏ', params: { side: -1 }, clear: [-9, -3] },
      { at: 2540, span: 60, kind: 'animals', name: 'Đàn lạc đà', params: { species: 'camel', d: -18, count: 6 }, clear: [-36, -9] },
      { at: 2760, span: 20, kind: 'pottery', name: 'Hàng gốm tagine', params: { side: 1 }, clear: [4, 11] },
      { at: 2980, span: 60, kind: 'village', name: 'Làng Berber', params: { side: -1 }, clear: [-48, -8], lead: 800 },
      { at: 3200, span: 22, kind: 'rugs', name: 'Thảm Berber phơi nắng', params: { side: -1 }, clear: [-10, -4] },
      { at: 3390, span: 60, kind: 'animals', name: 'Đàn dê trên nương', params: { species: 'goat', d: -14, count: 16 }, clear: [-28, -7] },
      { at: 3620, span: 20, kind: 'pottery', name: 'Gốm men xanh', params: { side: -1 }, clear: [-11, -4] },
      { at: 3810, span: 60, kind: 'village', name: 'Bản đất đỏ trên sườn núi', params: { side: -1 }, clear: [-48, -8], lead: 800 },
      { at: 4060, span: 20, kind: 'mules', name: 'La thồ hàng về làng', params: { side: -1 }, clear: [-9, -3] },
      { at: 4230, span: 40, kind: 'birds', name: 'Đại bàng liệng trên đèo', params: { species: 'eagle', d: 40, count: 4 } },
      { at: 4420, span: 70, kind: 'cliffs', name: 'Vách đá đỏ đèo Tichka', params: { side: -1 }, clear: [-22, -8] },
      { at: 4650, span: 20, kind: 'rugs', name: 'Sạp thảm trên đèo', params: { side: -1 }, clear: [-10, -4] },
      { at: 4830, span: 50, kind: 'animals', name: 'Đàn dê núi', params: { species: 'goat', d: -10, count: 12 }, clear: [-18, -6] },
      { at: 5060, span: 70, kind: 'cliffs', name: 'Hẻm núi đá đỏ', params: { side: -1 }, clear: [-22, -8] },
      { at: 5290, span: 20, kind: 'pottery', name: 'Hàng gốm chân đèo', params: { side: -1 }, clear: [-11, -4] },
      { at: 5520, span: 470, kind: 'ksar', name: 'Ksar Aït Benhaddou', lead: 1500, trail: 600, clear: [-160, -18] },
      { at: 5930, span: 30, kind: 'camels', name: 'Lạc đà bên suối cạn', params: { side: 1 }, clear: [6, 18] },
      { at: 6150, span: 20, kind: 'rugs', name: 'Thảm treo dưới chân thành', params: { side: 1 }, clear: [4, 10] },
      { at: 6340, span: 20, kind: 'mules', name: 'La nghỉ bên đường', params: { side: 1 }, clear: [3, 9] },
      { at: 6480, span: 30, kind: 'birds', name: 'Chim én chiều', params: { species: 'swallow', d: -18, count: 22 } },
    ],
  },
  init: marrakechInit,
};

