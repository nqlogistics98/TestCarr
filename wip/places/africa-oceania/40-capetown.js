/* ################################ CAPE TOWN: Bo-Kaap, Camps Bay, Chapman's Peak, Hout Bay, Muizenberg, Cape Point ################################ */
const CT_BRIGHT = ['#3aa86a', '#e8548a', '#28a8c0', '#f2bc24', '#2a62b8', '#f07a2a', '#8cc63c', '#a85ab8', '#e8423a', '#48c0a8'];
function kaapHouse(b, v, rnd) {
  // a Cape Malay house: flat roof behind a moulded parapet, white-framed sashes, a raised stoep
  const w = [6, 5, 7, 5.6, 6.4][v % 5], two = v % 2 === 0, h = two ? 6.2 : 3.9, d = 6, wall = `plaster${CT_BRIGHT[[1, 3, 9, 4, 0, 5, 7, 8][v]]}`, white = 'paint#f6f2e8';
  const floor = 0.62;
  b.facade({ x0: -w / 2, x1: w / 2, y0: floor, z: 0, floors: two ? 2 : 1, fh: two ? 2.75 : h - floor, bays: w > 5.5 ? 3 : 2, wall, win: 'window', ww: 0.5, wh: 0.66, frame: 'wood#f4f0e8', door: v % 2 ? 0 : 1, doorFill: ['door#6a3418', 'door#1c4a7a', 'door#2a6a4a'][v % 3], cornice: false });
  for (const s of [-1, 1]) b.quad(V(s * w / 2, -0.3, s > 0 ? 0 : -d), V(s * w / 2, -0.3, s > 0 ? -d : 0), V(s * w / 2, h, s > 0 ? -d : 0), V(s * w / 2, h, s > 0 ? 0 : -d), wall);
  b.quad(V(w / 2, -0.3, -d), V(-w / 2, -0.3, -d), V(-w / 2, h, -d), V(w / 2, h, -d), wall);
  b.box(-w / 2, -0.3, -0.02, w / 2, floor, 0.02, wall);
  b.quad(V(-w / 2, h - 0.2, 0), V(w / 2, h - 0.2, 0), V(w / 2, h - 0.2, -d), V(-w / 2, h - 0.2, -d), 'concrete#9a948a');
  // parapet: white mouldings, sometimes a curved gable in the middle
  b.box(-w / 2 - 0.08, h - 0.42, -0.1, w / 2 + 0.08, h - 0.28, 0.16, white);
  b.box(-w / 2 - 0.04, h - 0.28, -0.22, w / 2 + 0.04, h + 0.32, 0.03, wall);
  b.box(-w / 2 - 0.1, h + 0.32, -0.28, w / 2 + 0.1, h + 0.45, 0.1, white);
  if (v === 1 || v === 4) {
    const pts = [[-w * 0.28, h + 0.4]];
    for (let i = 0; i <= 10; i++) { const a = Math.PI - (i / 10) * Math.PI; pts.push([Math.cos(a) * w * 0.17, h + 0.75 + Math.sin(a) * 0.55]); }
    pts.push([w * 0.28, h + 0.4]);
    wallWithHoles(b, pts, [], -0.2, 0.02, wall);
    for (let i = 0; i < pts.length - 1; i++) b.beam(V(pts[i][0], pts[i][1], 0.04), V(pts[i + 1][0], pts[i + 1][1], 0.04), 0.1, white);
  }
  for (const s of [-1, 1]) b.box(s * w / 2 - 0.12, floor, -0.02, s * w / 2 + 0.12, h - 0.42, 0.07, white);
  // the stoep with its low seat walls and steps
  b.box(-w / 2, -0.3, 0, w / 2, floor, 1.5, 'stone#b8ac9c');
  b.box(-w / 2, floor, 1.28, -0.75, floor + 0.55, 1.5, wall); b.box(0.75, floor, 1.28, w / 2, floor + 0.55, 1.5, wall);
  b.box(-w / 2, floor + 0.55, 1.24, -0.72, floor + 0.64, 1.54, white); b.box(0.72, floor + 0.55, 1.24, w / 2, floor + 0.64, 1.54, white);
  for (let i = 0; i < 3; i++) b.box(-0.7, -0.3, 1.5, 0.7, floor - 0.2 * (i + 1) + 0.01, 1.78 + i * 0.28, 'stone#c8bcac');
  if (rnd() < 0.6) for (const x of [-w / 2 + 0.6, w / 2 - 0.6]) { b.lathe(x, floor, 0.45, [[0.15, 0], [0.24, 0.3], [0.26, 0.32]], 'paint#b0603a', { seg: 9 }); ball(b, x, floor + 0.55, 0.45, 0.28, pick(rnd, ['leaf#3a7a32', 'leaf#5a8a3a']), { seg: 8, steps: 5 }); }
}
function kaapMosque(b) {
  // a small neighbourhood mosque, white and green, among the houses
  const white = 'plaster#f4f0e6', green = 'paint#2a7a52';
  b.box(-6, -0.5, -9, 4, 6.4, -0.3, white);
  wallWithHoles(b, [[-6, -0.5], [4, -0.5], [4, 6.4], [-6, 6.4]], [-4.2, -1.2, 1.8].map((x) => archHole(x, 1.5, 3.3, 1.1, 1.1)), -0.3, 0, white);
  for (const x of [-4.2, -1.2, 1.8]) { b.quad(V(x - 0.75, 1.1, -0.22), V(x + 0.75, 1.1, -0.22), V(x + 0.75, 4.4, -0.22), V(x - 0.75, 4.4, -0.22), x === -1.2 ? 'door#2a5a3a' : 'archwindow'); }
  b.box(-6.1, 6.4, -9.1, 4.1, 6.7, 0.15, green);
  for (let x = -5.8; x < 3.8; x += 0.8) b.box(x, 6.7, -0.1, x + 0.45, 7.2, 0.1, white);
  b.box(4, -0.5, -3, 6.6, 12.5, -0.3, white);
  for (const y of [3, 7, 10]) b.box(5, y, -0.31, 5.6, y + 1.3, -0.26, 'archwindow');
  for (const y of [8.8, 12.5]) b.box(3.8, y, -3.2, 6.8, y + 0.28, -0.1, green);
  b.cyl(5.3, 12.8, -1.65, 0.9, 0.9, 2.2, white, { seg: 10 });
  onionDome(b, 5.3, 15, -1.65, 1.1, green, { seg: 16 });
}
function seaVilla(b, v, rnd) {
  // the houses stacked on the slope above Camps Bay: flat white terraces and glass, a few older hipped
  // roofs, dark stone and timber, pools on the decks, planting everywhere
  const kind = v % 5;
  const w = [13, 10.5, 15, 12, 9][kind], wall = tinted(`plaster${['#f4f1ea', '#f0e2c8', '#e2dcd2', '#efeae0', '#9a9690'][kind]}`);
  const glass = () => ({ l: 'glass', c: pick(rnd, ['#4a7890', '#5a8aa0', '#3c6478']), glow: rnd() < 0.55 ? 0.45 : 0, glowColor: '#ffd090' });
  const green = () => pick(rnd, ['leaf#3a6a34', 'leaf#4c7c3a', 'leaf#2e5a30', 'leaf#5a8444']);
  const shrub = (x, y, z, r) => b.lathe(x, y, z, [[r * 0.4, 0], [r, r * 0.6], [r * 0.85, r * 1.2], [0.04, r * 1.6]], green(), { seg: 7, flat: true });
  // a glazed front between x0..x1 at depth z: recessed panes, slim frames, a sliding door left open here and there
  const front = (x0, x1, y0, h, z) => {
    for (let x = x0; x < x1 - 0.3; x += 1.55) {
      const x2 = Math.min(x1, x + 1.55);
      b.quad(V(x + 0.05, y0 + 0.08, z - 0.12), V(x2 - 0.05, y0 + 0.08, z - 0.12), V(x2 - 0.05, y0 + h, z - 0.12), V(x + 0.05, y0 + h, z - 0.12), glass());
      b.box(x - 0.035, y0, z - 0.14, x + 0.035, y0 + h, z - 0.04, 'metal#3c4448');
      if (rnd() < 0.22) b.quad(V(x + 0.1, y0 + 0.1, z - 0.1), V(x + 0.75, y0 + 0.1, z - 0.1), V(x + 0.75, y0 + h - 0.1, z - 0.1), V(x + 0.1, y0 + h - 0.1, z - 0.1), 'fabric#f2ece0');
    }
    b.box(x0, y0 + h, z - 0.16, x1, y0 + h + 0.09, z - 0.02, 'metal#3c4448');
  };
  const balustrade = (x0, x1, y, z) => {
    b.quad(V(x0, y + 0.08, z), V(x1, y + 0.08, z), V(x1, y + 0.98, z), V(x0, y + 0.98, z), { l: 'glass', c: '#b8d4dc' }, { double: true });
    b.box(x0, y + 0.98, z - 0.04, x1, y + 1.05, z + 0.04, 'metal#d0d4d4');
    for (let x = x0; x <= x1 + 0.01; x += (x1 - x0) / Math.max(1, Math.round((x1 - x0) / 1.8))) b.box(x - 0.025, y, z - 0.03, x + 0.025, y + 1.0, z + 0.03, 'metal#c0c4c4');
  };
  const sideWindows = (x, s, y0, z0, z1) => { for (let z = z0 + 0.8; z < z1 - 1.2; z += 2.3) b.box(x - 0.04, y0 + 0.9, z, x + 0.04, y0 + 2.4, z + 1.1, glass()); };
  // the stone plinth holding the plot on the slope, with a garden wall and hedge along its front
  b.box(-w / 2 - 0.8, -6, -7.4, w / 2 + 0.8, 0, 5.2, ['stone#a89a88', 'rubble#b8a48c', 'rubble#8a8078', 'stone#b0a494', 'rubble#9a8a74'][kind]);
  for (let x = -w / 2 - 0.4; x < w / 2 + 0.6; x += rr(rnd, 0.9, 1.4)) shrub(x, -0.1, 4.7, rr(rnd, 0.4, 0.75));
  if (kind === 1) { // an older house under a hipped tile roof
    b.facade({ x0: -w / 2, x1: w / 2, y0: 0, z: 2.6, floors: 2, fh: 3, bays: 4, wall, win: 'window', ww: 0.62, wh: 0.66, frame: 'wood#f4f0e6', cornice: true });
    for (const s of [-1, 1]) b.quad(V(s * w / 2, 0, s > 0 ? 2.6 : -5), V(s * w / 2, 0, s > 0 ? -5 : 2.6), V(s * w / 2, 6, s > 0 ? -5 : 2.6), V(s * w / 2, 6, s > 0 ? 2.6 : -5), wall);
    b.quad(V(w / 2, 0, -5), V(-w / 2, 0, -5), V(-w / 2, 6, -5), V(w / 2, 6, -5), wall);
    for (const s of [-1, 1]) sideWindows(s * (w / 2 + 0.01), s, 3, -4.6, 2.2);
    b.hip(0, 6, -1.2, w, 7.6, 2.6, 'tile#b4623c', { over: 0.7 });
    b.box(-w / 2, 2.95, 2.6, w / 2, 3.07, 3.9, 'wood#e8e0d0', { bottom: true });
    balustrade(-w / 2, w / 2, 3.07, 3.85);
    for (const x of [-w / 2 + 0.2, 0, w / 2 - 0.2]) b.cyl(x, 0, 3.75, 0.09, 0.09, 2.95, 'paint#f4f0e6', { seg: 6 });
    return;
  }
  const floors = [3, 0, 2, 4, 3][kind];
  let y = 0;
  for (let i = 0; i < floors; i++) {
    const x0 = -w / 2 + (kind === 2 ? i * 2.4 : kind === 0 ? i * 0.6 : kind === 4 && i === 2 ? 1.6 : 0);
    const x1 = w / 2 - (kind === 0 ? i * 1.8 : kind === 2 && i ? -0.8 : 0);
    const zf = 3 - i * [1.7, 0, 1.1, 0.25, 1.4][kind];
    const skin = kind === 4 && i === 1 ? 'wood#8a5c38' : wall;
    b.box(x0 + 0.1, y, -6, x1 - 0.1, y + 2.9, zf - 0.3, skin);
    for (const [x, s] of [[x0 + 0.1, -1], [x1 - 0.1, 1]]) sideWindows(x + s * 0.02, s, y, -5.6, zf - 0.5);
    // solid piers at the ends and one panel of wall or timber slats breaking up the glass
    const gap = x0 + (x1 - x0) * rr(rnd, 0.28, 0.62);
    front(x0 + 0.55, gap, y + 0.05, 2.6, zf - 0.1);
    front(gap + 1.6, x1 - 0.55, y + 0.05, 2.6, zf - 0.1);
    b.box(x0 + 0.1, y, zf - 0.3, x0 + 0.55, y + 2.9, zf + 0.05, skin);
    b.box(x1 - 0.55, y, zf - 0.3, x1 - 0.1, y + 2.9, zf + 0.05, skin);
    b.box(gap, y, zf - 0.3, gap + 1.6, y + 2.9, zf + 0.05, skin);
    if (rnd() < 0.6) for (let x = gap + 0.1; x < gap + 1.55; x += 0.19) b.box(x, y + 0.1, zf + 0.05, x + 0.07, y + 2.8, zf + 0.12, 'wood#a87448');
    // the slab above reaches out as the terrace of the floor over it
    const out = i === floors - 1 ? 0.8 : 1.35;
    b.box(x0 - 0.2, y + 2.9, -6.2, x1 + 0.2, y + 3.2, zf + out, wall, { bottom: true });
    if (i < floors - 1) {
      balustrade(x0 - 0.1, x1 + 0.1, y + 3.2, zf + out - 0.08);
      if (rnd() < 0.7) for (let k = 0; k < 3; k++) shrub(rr(rnd, x0 + 0.5, x1 - 0.5), y + 3.2, zf + out - 0.55, rr(rnd, 0.22, 0.45));
    } else {
      b.box(x0, y + 3.2, -6, x1, y + 3.55, -5.7, wall);
      for (let k = 0; k < 7; k++) shrub(rr(rnd, x0 + 0.6, x1 - 0.6), y + 3.2, rr(rnd, -5.4, -1), rr(rnd, 0.25, 0.6));
      if (rnd() < 0.7) { b.cyl(x0 + 2, y + 3.2, zf - 1, 0.04, 0.04, 2.1, 'metal#d8d8d4', { seg: 5 }); b.lathe(x0 + 2, y + 4.95, zf - 1, [[1.3, 0], [0.02, 0.45]], pick(rnd, ['fabric#f4f0e6', 'fabric#2a5a7a', 'fabric#d8a43c']), { seg: 8, flat: true }); }
    }
    y += 3.2;
  }
  // a plunge pool on the front deck
  if (kind === 0 || kind === 2) {
    b.box(-w / 2 + 1, -0.02, 3.3, -w / 2 + 6, 0.16, 4.4, 'stone#d8d0c0');
    b.quad(V(-w / 2 + 1.2, 0.17, 4.25), V(-w / 2 + 5.8, 0.17, 4.25), V(-w / 2 + 5.8, 0.17, 3.45), V(-w / 2 + 1.2, 0.17, 3.45), { l: 'glass', c: '#2ac8d8', glow: 0.4, glowColor: '#40e0f0' });
  }
}
function beachHut(b, v) {
  // Muizenberg's painted timber bathing boxes on little stilts
  const c = ['#e8342a', '#f2c11c', '#2a7ad0', '#2aa860', '#f07a1c', '#30b4c8'][v], trim = ['#f2c11c', '#2a7ad0', '#e8342a', '#f4f0e6', '#2aa860', '#e8548a'][v];
  for (const x of [-1.1, 1.1]) for (const z of [-1.1, 1.1]) b.box(x - 0.09, -0.8, z - 0.09, x + 0.09, 0.5, z + 0.09, 'wood#8a7458');
  b.box(-1.35, 0.5, -1.35, 1.35, 2.85, 1.35, `paint${c}`);
  for (let x = -1.2; x < 1.3; x += 0.28) b.box(x, 0.5, 1.35, x + 0.02, 2.85, 1.36, 'paint#5a4a3a');
  b.gable(0, 2.85, 0, 2.7, 2.7, 1.1, `paint${trim}`, { wall: `paint${c}`, over: 0.22 });
  b.box(-0.55, 0.55, 1.36, 0.55, 2.45, 1.4, `paint${trim}`);
  b.box(-0.47, 0.6, 1.4, 0.47, 2.37, 1.42, `paint${c}`);
  b.box(0.25, 1.4, 1.42, 0.34, 1.55, 1.46, 'metal#c8a03c');
  b.box(-1.5, 0.42, 1.35, 1.5, 0.55, 2.0, 'wood#a8906c');
  for (let i = 0; i < 3; i++) b.box(-0.6, -0.4, 2.0 + i * 0.3, 0.6, 0.35 - i * 0.22, 2.3 + i * 0.3, 'wood#8a7458');
}
function surfboards(b) {
  for (let i = 0; i < 4; i++) {
    const x = -1.2 + i * 0.8, c = ['#f4f0e6', '#2a9ad0', '#f2c11c', '#e8542a'][i];
    const g = new THREE.SphereGeometry(1, 12, 16).scale(0.28, 1.15, 0.05).rotateX(-0.18).translate(x, 1.05, 0);
    b.mesh(g, `paint${c}`); g.dispose();
    b.box(x - 0.015, 0.2, 0.0, x + 0.015, 1.9, 0.06, 'paint#2a3a4a');
  }
  b.beam(V(-1.8, 1.25, -0.25), V(1.8, 1.25, -0.25), 0.07, 'wood#7a5c3c');
  for (const x of [-1.8, 1.8]) b.cyl(x, 0, -0.25, 0.05, 0.05, 1.3, 'wood#7a5c3c', { seg: 6 });
}
function parapet(b) {
  // the low dry-stone wall of the drive, one 4 m length
  const r = rng(3);
  for (let row = 0; row < 3; row++) for (let x = -2; x < 2;) {
    const w = rr(r, 0.35, 0.75);
    b.box(x, row * 0.22 - 0.35, -0.24 + rr(r, -0.02, 0.02), Math.min(2, x + w - 0.04), row * 0.22 - 0.14, 0.24 + rr(r, -0.02, 0.02), pick(r, ['rubble#b09a80', 'rubble#a0886c', 'rubble#bca890']));
    x += w;
  }
  b.box(-2, 0.31, -0.3, 2, 0.43, 0.3, 'stone#b8a890');
}
function jetty(b) {
  // a timber jetty running out along +z
  for (let z = 0; z < 26; z += 0.42) b.box(-1.6, 0.72, z, 1.6, 0.84, z + 0.36, z % 1.26 < 0.5 ? 'wood#8a7050' : 'wood#9a8060');
  for (let z = 0.3; z < 26; z += 3.2) for (const x of [-1.5, 1.5]) { b.cyl(x, -3, z, 0.17, 0.15, 4.2, 'wood#5a4634', { seg: 7 }); }
  for (const x of [-1.62, 1.62]) b.box(x - 0.08, 0.6, 0, x + 0.08, 0.74, 26, 'wood#6a5438');
}
// Chapman's Peak: the road is cut into the mountain - smooth pale granite below, above it the red and
// ochre sandstone standing in ledges. `edge` gives the foot of the face, metres right of the road.
const cutHeight = (s) => 13 + 9 * noise(s / 37, 4.2) + 3 * fbm(s / 11, 9);
const cutFoot = (s) => 2.2 * noise(s / 23, 1.7) + 0.9 * fbm(s / 6, 2);
function cutRock(f, s0, s1, half) {
  const nu = Math.ceil((s1 - s0) / 1.4), x = (s) => f.roadX(s), y0 = (s) => f.roadY(s);
  const face = (u, v) => {
    const s = s0 + u * (s1 - s0), H = cutHeight(s), y = -0.6 + v * (H + 0.6);
    const bed = y / 2.3 + 0.6 * fbm(s / 29, y / 9), step = Math.floor(bed) + smooth(0.6, 1, bed - Math.floor(bed));
    const sandstone = smooth(4.2, 5.4, y + 1.5 * fbm(s / 13, 1));
    let d = half + 3.4 + cutFoot(s) + lerp(0.2 * y, 0.55 * step * 2.3 * 0.42 + 0.14 * y, sandstone)
      + lerp(0.5 * fbm(s / 4, y / 4), 1.5 * fbm(s / 3.1, step * 1.7) + 0.7 * fbm(s / 1.3, y / 1.1), sandstone) - 1.4 * Math.max(0, noise(s / 8.3, y / 14) - 0.55);
    if (v > 0.93) d += (v - 0.93) * 40; // the lip rolls back into the slope
    return V(x(s) + d, y0(s) + y, -(s - f.zero));
  };
  const rock = surface(nu, 34, face, '#b4825a', { closed: false, tint: (c, p, u, v) => {
    const s = s0 + u * (s1 - s0), y = p.y - y0(s), bed = y / 2.3 + 0.6 * fbm(s / 29, y / 9);
    if (y + 1.5 * fbm(s / 13, 1) < 4.8) c.setStyle('#a89a90').multiplyScalar(0.9 + 0.28 * noise(s * 1.3, y * 1.7) - 0.25 * smooth(0.6, 0.8, noise(s / 1.6, y / 7)));
    else c.multiplyScalar(0.72 + 0.56 * noise(Math.floor(bed) * 7.3, s / 31) - 0.3 * smooth(0.8, 1, bed - Math.floor(bed)) - 0.22 * smooth(0.62, 0.82, noise(s / 2.2, y / 12)));
  } });
  return rock;
}
// the half tunnel: a lip of bedded rock curving out over the inside lane, deepest in the middle
function overhangRock(f, s0, s1, half) {
  const prof = [[half + 4.6, 3.4], [half + 3.8, 5.6], [half + 1.6, 6.9], [-1, 7.4], [-1.4, 8.1], [-0.6, 9.3], [half + 0.8, 10.6], [half + 4, 12.8], [half + 7.5, 13.5]];
  return surface(Math.ceil((s1 - s0) / 1.2), 32, (u, v) => {
    const s = s0 + u * (s1 - s0), k = Math.sin(clamp01(u) * Math.PI) ** 0.55;
    const t = v * (prof.length - 1), i = Math.min(prof.length - 2, Math.floor(t)), w = t - i;
    let d = lerp(prof[i][0], prof[i + 1][0], w), y = lerp(prof[i][1], prof[i + 1][1], w);
    d = lerp(half + 5.4, d, k);
    d += 0.7 * fbm(s / 3.3, v * 9) + 0.35 * fbm(s / 1.2, v * 23);
    y += 0.65 * fbm(s / 2.7 + 4, v * 11) + 0.25 * fbm(s / 0.9, v * 31);
    return V(f.roadX(s) + d, f.roadY(s) + y, -(s - f.zero));
  }, '#9a6c4a', { closed: false, tint: (c, p, u, v) => c.multiplyScalar(0.72 + 0.5 * noise(p.y * 1.7, u * 9) + 0.2 * noise(u * 70, v * 30) - 0.2) });
}
function harbourShed(b, v) {
  const k = v % 4, w = [12, 9, 14, 7][k], d = [8, 7, 8, 6][k], h = [3.6, 3.2, 5.6, 2.9][k], z = d / 2;
  const wall = ['plaster#e8e4da', 'wood#3a6a82', 'metal#c8c8c0', 'plaster#d85a3a'][k];
  const roof = ['metal#8a9498', 'metal#a84a34', 'metal#66707a', 'metal#2a6a5a'][k];
  const trim = 'wood#f4f0e8';
  b.box(-w / 2, -0.4, -z, w / 2, h, z, wall);
  // windows and doors stand a hand proud of the boards, framed in white
  const pane = (x, y, pw, ph, mat) => {
    b.quad(V(x - pw / 2, y, z + 0.05), V(x + pw / 2, y, z + 0.05), V(x + pw / 2, y + ph, z + 0.05), V(x - pw / 2, y + ph, z + 0.05), mat);
    for (const [x0, y0, x1, y1] of [[-pw / 2 - 0.1, -0.1, pw / 2 + 0.1, 0], [-pw / 2 - 0.1, ph, pw / 2 + 0.1, ph + 0.1], [-pw / 2 - 0.1, 0, -pw / 2, ph], [pw / 2, 0, pw / 2 + 0.1, ph], [-0.03, 0, 0.03, ph]]) b.box(x + x0, y + y0, z, x + x1, y + y1, z + 0.09, trim);
  };
  for (let x = -w / 2 + 1.3; x < w / 2 - 0.8; x += 2.3) pane(x, 0.95, 1.1, 1.25, 'window');
  if (k === 2) for (let x = -w / 2 + 1.3; x < w / 2 - 0.8; x += 2.3) pane(x, 3.5, 1.1, 1.0, 'window');
  pane(w / 2 - 1.2 - (k === 3 ? 0.3 : 0), 0, 1.3, 2.3, k === 1 ? 'door#c8a03c' : 'door#1c4a5a');
  for (const s of [-1, 1]) for (let q = -z + 1.6; q < z - 0.8; q += 2.4) b.box(s * w / 2 - 0.05, 1.0, q - 0.55, s * w / 2 + 0.05, 2.2, q + 0.55, 'window');
  if (k === 2) b.hip(0, h, 0, w, d, 2.0, roof, { over: 0.4 });
  else b.gable(0, h, 0, w, d, [2.0, 2.4, 2.0, 1.3][k], roof, { wall, over: 0.4 });
  if (k !== 2) { // a striped awning over the counter and tables before it
    b.quad(V(-w / 2 + 0.3, 2.45, z + 2.1), V(w / 2 - 2.2, 2.45, z + 2.1), V(w / 2 - 2.2, h - 0.15, z + 0.08), V(-w / 2 + 0.3, h - 0.15, z + 0.08), ['fabric#2a6a8a', 'fabric#c8381c', 'fabric#2a6a4a', 'fabric#f2b81c'][k], { double: true });
    for (let x = -w / 2 + 1.4; x < w / 2 - 3; x += 2.2) { b.cyl(x, 0, z + 1.4, 0.04, 0.04, 0.74, 'metal#8a8e92', { seg: 5 }); b.cyl(x, 0.74, z + 1.4, 0.4, 0.4, 0.04, 'wood#a87c4c', { seg: 9 }); for (const s of [-0.7, 0.7]) b.box(x + s - 0.2, 0.42, z + 1.2, x + s + 0.2, 0.48, z + 1.6, 'wood#6a4a32'); }
  }
  // the gear of a fishing harbour: crab pots, crates, floats, a coil of rope
  for (let i = 0; i < 7; i++) {
    const x = w / 2 + 0.7 + (i % 3) * 0.75, q = -1.5 + Math.floor(i / 3) * 0.9 + (i % 2) * 0.2, y = i > 5 ? 0.6 : 0;
    b.box(x - 0.32, y, q - 0.32, x + 0.32, y + 0.55, q + 0.32, i % 3 ? 'lattice#8a6a44' : 'paint#2a6a9a');
  }
  for (let i = 0; i < 5; i++) ball(b, -w / 2 - 0.5, 0.25 + (i % 3) * 0.3, -0.8 + i * 0.42, 0.22, i % 2 ? 'paint#e85a1c' : 'paint#f4f0e6', { seg: 7, steps: 5 });
}
function capeSign(b) {
  // the long wooden board at the end of the peninsula, text above its two posts
  for (const x of [-2.4, 2.4]) b.box(x - 0.14, 0, -0.14, x + 0.14, 1.9, 0.14, 'wood#7a5a38');
  b.box(-3, 1.0, -0.09, 3, 2.05, 0.09, 'wood#c8a468');
  for (let i = 0; i < 30; i++) { const x = -3 + (i % 10) * 0.6 + 0.3; ball(b, x * 1.02, 0.12 + (i % 3) * 0.05, -0.2 + (i % 4) * 0.2, 0.22, 'rubble#9a8c7a', { seg: 7, steps: 4, sy: 0.6 }); }
}
function protea(b, v, far) {
  // a king protea bush: leathery leaves and great pink cup-shaped heads
  const r = rng(40 + v);
  if (far) {
    b.lathe(0, 0, 0, [[0.3, 0], [0.72, 0.35], [0.5, 0.75], [0.04, 0.9]], 'leaf#5a7a48', { seg: 6, flat: true });
    for (let h = 0; h < 4; h++) { const a = h * 1.7, x = Math.cos(a) * 0.35, z = Math.sin(a) * 0.35; b.blade(V(x - 0.1, 0.85, z), V(x + 0.1, 0.85, z), V(x, 1.08, z), 'paint#ee809c'); }
    return;
  }
  for (let i = 0; i < 130; i++) {
    const a = r() * TAU, k = Math.sqrt(r()) * 0.75, y = 0.12 + r() * 0.75 * (1 - k * 0.6);
    const p = V(Math.cos(a) * k, y, Math.sin(a) * k), out = V(Math.cos(a) * 0.19, 0.12 + r() * 0.14, Math.sin(a) * 0.19), side = V(-Math.sin(a) * 0.07, 0, Math.cos(a) * 0.07);
    b.quad(p.clone().sub(side), p.clone().add(out.clone().multiplyScalar(0.5)).add(side), p.clone().add(out), p.clone().add(out.clone().multiplyScalar(0.4)).sub(side), pick(r, ['leaf#5a7a48', 'leaf#6a8a50', 'leaf#4a6a3c']), { double: true });
  }
  for (let h = 0; h < 5; h++) {
    const a = r() * TAU, k = r() * 0.5, cx = Math.cos(a) * k, cz = Math.sin(a) * k, cy = 0.82 + r() * 0.18;
    b.beam(V(cx * 0.6, 0.3, cz * 0.6), V(cx, cy, cz), 0.025, 'wood#5a5a30');
    for (let ring = 0; ring < 2; ring++) for (let i = 0; i < 14; i++) {
      const q = (i / 14) * TAU + ring * 0.22, R = 0.07 + ring * 0.045, p = V(cx + Math.cos(q) * 0.04, cy, cz + Math.sin(q) * 0.04);
      const tip = V(cx + Math.cos(q) * (R + 0.06), cy + 0.17 - ring * 0.05, cz + Math.sin(q) * (R + 0.06)), side = V(-Math.sin(q) * 0.032, 0, Math.cos(q) * 0.032);
      b.blade(p.clone().sub(side), p.clone().add(side), tip, ring ? 'paint#e8688a' : 'paint#f29ab0');
    }
    ball(b, cx, cy + 0.06, cz, 0.055, 'paint#f4e4d8', { seg: 7, steps: 4 });
  }
}
function baboonSkin(pose) {
  // chacma baboon on all fours (pose 0) or sitting on a wall (pose 1)
  const fur = '#6e6048', dk = '#3c342a', face = '#4a3c34';
  let prims;
  if (pose) {
    prims = [
      { a: [0, 0.2, -0.04], b: [0, 0.52, 0.04], r: [0.18, 0.15], sx: 0.9, k: 0.08, c: fur },
      { a: [0, 0.54, 0.05], r: [0.18], k: 0.08, c: fur },
      { a: [0, 0.74, 0.1], r: [0.12], sx: 0.95, k: 0.05, c: fur },
      { a: [0, 0.71, 0.18], b: [0, 0.66, 0.31], r: [0.06, 0.04], k: 0.025, c: face },
      { a: [0, 0.18, -0.2], b: [0.05, 0.02, -0.5], r: [0.04, 0.02], k: 0.02, c: dk },
    ];
    for (const s of [-1, 1]) prims.push(
      { a: [s * 0.13, 0.55, 0.08], b: [s * 0.19, 0.32, 0.18], r: [0.06, 0.042], k: 0.04, c: fur }, { a: [s * 0.19, 0.32, 0.18], b: [s * 0.1, 0.18, 0.3], r: [0.042, 0.028], k: 0.02, c: dk },
      { a: [s * 0.13, 0.16, -0.03], b: [s * 0.22, 0.34, 0.2], r: [0.09, 0.055], k: 0.04, c: fur }, { a: [s * 0.22, 0.34, 0.2], b: [s * 0.2, 0.03, 0.27], r: [0.052, 0.03], k: 0.02, c: dk },
      { a: [s * 0.09, 0.83, 0.07], r: [0.033], k: 0.015, c: face },
    );
  } else {
    prims = [
      { a: [0, 0.56, -0.28], b: [0, 0.62, 0.16], r: [0.15, 0.19], sx: 0.82, k: 0.08, c: fur },
      { a: [0, 0.66, 0.16], r: [0.19], sx: 0.9, k: 0.08, c: fur },
      { a: [0, 0.72, 0.36], b: [0, 0.76, 0.42], r: [0.12, 0.11], k: 0.07, c: fur, rig: [0.6, 0, 0, 0] },
      { a: [0, 0.73, 0.48], b: [0, 0.66, 0.64], r: [0.062, 0.042], k: 0.025, c: face, rig: [1, 0, 0, 0] },
      { a: [0.09, 0.86, 0.4], r: [0.033], k: 0.015, c: face, rig: [1, 0, 0, 0] }, { a: [-0.09, 0.86, 0.4], r: [0.033], k: 0.015, c: face, rig: [1, 0, 0, 0] },
      // the tail: up, then bent sharply down
      { a: [0, 0.64, -0.42], b: [0, 0.82, -0.58], r: [0.045, 0.035], k: 0.02, c: dk }, { a: [0, 0.82, -0.58], b: [0, 0.4, -0.78], r: [0.035, 0.016], k: 0.015, c: dk, rig: [[0, 0, 0, 0], [0, 0, 0, 1]] },
    ];
    legPrims(prims, { x: 0.11, c: fur, low: dk, front: [[0.62, 0.2, 0.075], [0.33, 0.24, 0.04], [0.03, 0.29, 0.035]], hind: [[0.56, -0.32, 0.09], [0.32, -0.26, 0.05], [0.03, -0.36, 0.033]] });
  }
  const eyes = [-1, 1].map((s) => rigged(new THREE.IcosahedronGeometry(0.014, 1).translate(s * 0.042, pose ? 0.755 : 0.775, pose ? 0.205 : 0.505), '#c8881c', [pose ? 0 : 1, 0, 0, 0]));
  return beast(prims, eyes, 0.025);
}
function sealSkin() {
  // a Cape fur seal hauled up, head raised
  const c = '#5a4638', lt = '#86705a';
  const prims = [
    { a: [0, 0.2, -0.5], b: [0, 0.32, 0.2], r: [0.16, 0.28], k: 0.1, c },
    { a: [0, 0.4, 0.3], b: [0, 0.82, 0.5], r: [0.24, 0.12], k: 0.1, c: [c, lt] },
    { a: [0, 0.88, 0.54], r: [0.125], k: 0.05, c: lt },
    { a: [0, 0.86, 0.64], b: [0, 0.84, 0.76], r: [0.065, 0.04], k: 0.03, c: lt },
    { a: [0, 0.14, -0.6], b: [0, 0.07, -0.85], r: [0.1, 0.05], k: 0.04, c },
  ];
  for (const s of [-1, 1]) prims.push(
    { a: [s * 0.18, 0.3, 0.25], b: [s * 0.42, 0.03, 0.42], r: [0.09, 0.035], k: 0.04, c },
    { a: [s * 0.05, 0.07, -0.84], b: [s * 0.2, 0.03, -1.05], r: [0.05, 0.03], k: 0.02, c },
  );
  return beast(prims, [-1, 1].map((s) => rigged(new THREE.IcosahedronGeometry(0.018, 1).translate(s * 0.07, 0.93, 0.62), '#140c08')), 0.036);
}

async function capetownInit(assets, kit) {
  const P = partsFor(kit, 'ct'), parts = P.parts;
  const mats = { walk: coat('ctwalk', { walk: 6 }), stand: coat('ctstand'), wet: coat('ctwet', { roughness: 0.45 }) };
  const board = boardMaker(kit);
  for (let v = 0; v < 8; v++) { P.add(`kaap${v}`, (b) => kaapHouse(b, v, kit.rng(201 + v))); await kit.breathe(); }
  P.add('mosque', (b) => kaapMosque(b));
  for (let v = 0; v < 5; v++) { P.add(`villa${v}`, (b) => seaVilla(b, v, kit.rng(211 + v))); await kit.breathe(); }
  for (let v = 0; v < 6; v++) P.add(`hut${v}`, (b) => beachHut(b, v));
  P.add('boards', (b) => surfboards(b));
  P.add('parapet', (b) => parapet(b));
  P.add('jetty', (b) => jetty(b));
  for (let v = 0; v < 4; v++) P.add(`shed${v}`, (b) => harbourShed(b, v));
  const goodHope = board(['CAPE OF GOOD HOPE', 'KAAP DIE GOEIE HOOP'], { w: 5.8, h: 0.95, bg: '#b8945c', fg: '#2a1a0a', lit: 0.25 });
  P.add('capesign', (b) => { capeSign(b); b.sign(goodHope, 0, 1.53, 0.1, { width: 5.8, back: false }); });
  await kit.breathe();
  for (let v = 0; v < 2; v++) P.lod(`protea${v}`, (b, far) => protea(b, v, far));
  P.add('umbrella', (b) => {
    b.cyl(0, -0.2, 0, 0.03, 0.03, 2.2, 'wood#d8c8a8', { seg: 6 });
    for (let i = 0; i < 10; i++) { const a0 = (i / 10) * TAU, a1 = ((i + 1) / 10) * TAU, R = 1.35; b.tri(V(0, 2.35, 0), V(Math.sin(a0) * R, 1.86, Math.cos(a0) * R), V(Math.sin(a1) * R, 1.86, Math.cos(a1) * R), i % 2 ? 'fabric#f4f0e6' : 'fabric#e8542a', null); b.tri(V(0, 2.35, 0), V(Math.sin(a1) * R, 1.86, Math.cos(a1) * R), V(Math.sin(a0) * R, 1.86, Math.cos(a0) * R), 'fabric#c8b8a0', null); }
    b.box(0.3, 0.02, -0.9, 1.0, 0.05, 0.7, 'fabric#2a7ab8');
  });
  P.mesh('baboon', baboonSkin(0), mats.walk);
  P.mesh('babsit', baboonSkin(1), mats.stand);
  P.mesh('seal', sealSkin(), mats.wet);
  await kit.breathe();

  const sandstone = rockMat({ key: 'ctsand', bed: 0.55, bedScale: 0.55, grain: 0.65, streak: 0.3, streakScale: [0.7, 0.08, 0.7], scale: 2.4 });
  const cutStone = kit.own(rockMat({ key: 'ctcut', bed: 0.2, bedScale: 1.6, grain: 0.75, streak: 0.22, streakScale: [0.9, 0.09, 0.9], lichen: 0.18, scale: 1.7 }));
  const granite = rockMat({ key: 'ctgran', bed: 0.06, grain: 0.75, streak: 0.12, lichen: 0.45, scale: 2.2 });
  for (let i = 0; i < 3; i++) P.mesh(`crag${i}`, boulder(131 + i * 3, 1, 0.9, 1, { colour: ['#a8805c', '#b89068', '#98765a'][i], facets: 0.55, rough: 0.18 }), sandstone);
  for (let i = 0; i < 2; i++) P.mesh(`gran${i}`, boulder(141 + i, 1.2, 0.75, 1, { colour: ['#b0a498', '#a89488'][i], facets: 0.08, rough: 0.07 }), granite);

  P.forest('palm', { species: 'palm', h: 9, tint: '#c8d8a0' });
  P.forest('pine', { species: 'pine', h: 8, w: 1.5, tint: '#b0c090' });
  P.forest('oak', { species: 'broad', h: 6.5, tint: '#a8c078' });
  P.forest('fynbos', { species: 'bush', h: 1.1, w: 1.3, tint: '#a8b078' });
  P.forest('fynbos2', { species: 'bush', h: 0.8, w: 1.4, tint: '#c0a870' });
  P.forest('milkwood', { species: 'bush', h: 3, w: 1.3, tint: '#6a8a58' });
  P.tuft('grass', { clump: 'tussock', h: 0.55, tint: '#c8c088' });
  P.tuft('yellow', { clump: 'yellow', h: 0.4, tint: '#ffe860' });
  P.tuft('daisy', { clump: 'daisy', h: 0.34, tint: '#ffffff' });

  const populate = (f) => {
    const id = f.segmentAt(f.s0 + 40).id;
    if (id === 'bokaap') {
      for (const side of [-1, 1]) {
        let s = f.s0 + 0.3, v = f.k * 3 + (side > 0 ? 2 : 0);
        while (s < f.s0 + 80) {
          const i = ((v % 8) + 8) % 8, w = [6, 5, 7, 5.6, 6.4][i % 5], d = side * (f.half + 4.1);
          if (f.free(s + w / 2, d, 0.5)) f.put(`ct_kaap${i}`, s + w / 2, d, { face: 'road', y: f.roadY(s + w / 2) + 0.02 });
          s += w + 0.02; v++;
        }
        for (let q = f.s0 + 6; q < f.s0 + 80; q += 11) if (f.free(q, side * 19, 3)) f.put(`ct_kaap${f.rnd() * 8 | 0}`, q, side * rr(f.rnd, 16, 22), { face: 'road', y: f.roadY(q) + 2.2 });
      }
    } else if (id === 'campsbay') {
      // villas step up the slope on the mountain side
      for (let s = f.s0 + 8; s < f.s0 + 80; s += 17) for (let row = 0; row < 3; row++) {
        const d = f.half + 12 + row * 17 + f.rnd() * 6, ss = s + row * 6;
        const dd = d + rr(f.rnd, -5, 5), sj = ss + rr(f.rnd, -5, 5);
        if (f.rnd() < 0.66 - row * 0.1 && f.free(sj, dd, 7)) f.put(`ct_villa${f.rnd() * 5 | 0}`, sj, dd, { face: 'road', rot: rr(f.rnd, -0.4, 0.4), y: f.groundY(sj, dd) - 0.4, scale: [rr(f.rnd, 0.7, 1.05), rr(f.rnd, 0.75, 1.05), rr(f.rnd, 0.8, 1)], color: ['#ffffff', '#f2e4d0', '#e4e8ec', '#e8d4c0', '#cfd8d0'][f.rnd() * 5 | 0] });
        else if (f.free(sj, dd, 4)) for (let k = 0; k < 3; k++) f.put(k === 2 ? 'ct_pine' : 'ct_milkwood', sj + rr(f.rnd, -5, 5), dd + rr(f.rnd, -4, 4), { rot: f.rnd() * 6, scale: rr(f.rnd, 0.8, 1.4) });
      }
      for (let s = f.s0 + 4; s < f.s0 + 80; s += 13) if (f.free(s, -9, 1)) f.put('ct_palm', s, -(f.half + 4.5), { rot: f.rnd() * 6, scale: rr(f.rnd, 0.85, 1.15) });
    } else if (id === 'chapman') {
      for (let s = f.s0 + 2; s < f.s0 + 80; s += 4) f.put('ct_parapet', s, -(f.half + 1.3), { rot: Math.PI / 2 + f.heading(s), y: f.roadY(s) });
      // the cut face: ledges of sandstone above pale granite, fallen stones at its foot, scrub on its lip
      {
        const g = cutRock(f, f.s0, f.s0 + 80, f.half), wall = new THREE.Mesh(g, cutStone);
        wall.receiveShadow = wall.castShadow = true;
        f.own(g);
        f.group.add(wall);
        for (let i = 0; i < 9; i++) { const q = f.s0 + f.rnd() * 80, d = f.half + 1.6 + cutFoot(q) + f.rnd() * 1.2; if (f.free(q, d, 0.5)) f.put(`ct_gran${i % 2}`, q, d, { y: f.roadY(q), scale: rr(f.rnd, 0.12, 0.55), rot: f.rnd() * 6 }); }
        for (let i = 0; i < 16; i++) { const q = f.s0 + f.rnd() * 80, d = f.half + 3.4 + cutFoot(q) + cutHeight(q) * 0.33 + rr(f.rnd, 0, 5); f.put(`ct_protea${i % 2}`, q, d, { y: f.roadY(q) + cutHeight(q) - rr(f.rnd, 0.4, 1.4), rot: f.rnd() * 6, scale: rr(f.rnd, 0.9, 2) }); }
      }
      // granite at the water's edge below
      for (let i = 0; i < 8; i++) { const s = f.s0 + f.rnd() * 80, d = -rr(f.rnd, 20, 46); f.put(`ct_gran${i % 2}`, s, d, { y: f.level - 0.4, scale: rr(f.rnd, 1.5, 4), rot: f.rnd() * 6 }); }
    } else if (id === 'capepoint') {
      for (let i = 0; i < 9; i++) { const s = f.s0 + f.rnd() * 80, d = (f.rnd() < 0.65 ? 1 : -1) * (f.half + 2.2 + f.rnd() * f.rnd() * 26); if (f.free(s, d, 1)) f.put(`ct_protea${i % 2}`, s, d, { rot: f.rnd() * 6, scale: rr(f.rnd, 0.8, 1.4) }); }
      for (let i = 0; i < 4; i++) { const s = f.s0 + f.rnd() * 80, d = (f.rnd() < 0.5 ? -1 : 1) * rr(f.rnd, 12, 50); if (f.free(s, d, 3)) f.put(`ct_gran${i % 2}`, s, d, { y: f.groundY(s, d) - 0.3, scale: rr(f.rnd, 0.5, 2), rot: f.rnd() * 6 }); }
    } else if (id === 'muizenberg') {
      for (let i = 0; i < 6; i++) { const s = f.s0 + f.rnd() * 80, d = f.half + 12 + f.rnd() * 30; if (f.free(s, d, 7)) f.put(`ct_villa${f.rnd() * 5 | 0}`, s, d, { face: 'road', y: f.groundY(s, d) - 0.3, rot: rr(f.rnd, -0.3, 0.3), scale: [0.8, rr(f.rnd, 0.6, 0.8), 0.8], color: ['#ffffff', '#f2e4d0', '#e4e8ec', '#e8d4c0'][f.rnd() * 4 | 0] }); }
    } else if (id === 'houtbay') {
      // the sheds stand at all angles, with palms, pines and stacked gear between them
      for (let s = f.s0 + 9; s < f.s0 + 80; s += 21) {
        const q = s + rr(f.rnd, -4, 4), d = f.half + 11 + f.rnd() * 9;
        if (f.rnd() < 0.8 && f.free(q, d, 6)) f.put(`ct_shed${((f.k * 3 + Math.floor(s / 21)) % 4 + 4) % 4}`, q, d, { face: 'road', rot: rr(f.rnd, -0.5, 0.5), y: f.roadY(q) - 0.1 });
        else if (f.free(q, d, 3)) f.put('ct_pine', q, d, { rot: f.rnd() * 6 });
        if (f.rnd() < 0.5 && f.free(q + 8, f.half + 24, 6)) f.put(`ct_shed${f.rnd() * 4 | 0}`, q + 8, f.half + 24 + f.rnd() * 8, { face: 'road', rot: rr(f.rnd, -0.8, 0.8), y: f.groundY(q + 8, f.half + 26) - 0.1 });
      }
    }
  };

  const events = {
    kaapmosque: (f, q) => { f.put('ct_mosque', f.at + 8, q.side * (f.half + 5), { face: 'road', y: f.roadY(f.at) + 0.05 }); },
    mountain: (f) => {
      // Table Mountain fills the view: the sign for it is the clearing itself
      for (let i = 0; i < 8; i++) f.put('ct_pine', f.at + i * 7, f.half + 14 + (i % 2) * 4, { rot: f.rnd() * 6 });
    },
    beach: (f, q) => {
      for (let i = 0; i < 14; i++) {
        const s = f.at + rr(f.rnd, 0, 50), d = -(f.half + 13 + f.rnd() * 9);
        f.put('ct_umbrella', s, d, { rot: f.rnd() * 6, y: f.groundY(s, d) });
      }
      for (let i = 0; i < 6; i++) f.put('ct_gran' + (i % 2), f.at + 56 + i * 3, -rr(f.rnd, 22, 34), { y: f.level - 0.2, scale: rr(f.rnd, 1.6, 3.4), rot: f.rnd() * 6 });
    },
    apostles: (f) => { for (let i = 0; i < 10; i++) { const d = f.half + 60 + f.rnd() * 30, s = f.at + i * 12; f.put(`ct_crag${i % 3}`, s, d, { y: f.groundY(s, d) - 2, scale: [rr(f.rnd, 5, 9), rr(f.rnd, 4, 8), rr(f.rnd, 5, 9)], rot: f.rnd() * 6 }); } },
    lookout: (f) => {
      // a lay-by above the drop, with its wall bulging out
      for (let i = 0; i < 5; i++) f.put('ct_babsit', f.at + i * 5.3, -(f.half + 1.3), { y: f.roadY(f.at + i * 5.3) + 0.43, rot: Math.PI / 2 + rr(f.rnd, -1, 1) });
    },
    overhang: (f) => {
      const g = overhangRock(f, f.at - 6, f.at + 48, f.half), lip = new THREE.Mesh(g, cutStone);
      lip.receiveShadow = lip.castShadow = true;
      f.own(g);
      f.group.add(lip);
      // the catch fence and the low wall under it
      for (let q = f.at - 4; q < f.at + 46; q += 4) f.put('ct_parapet', q, f.half + 1.1, { rot: Math.PI / 2 + f.heading(q), y: f.roadY(q), scale: [1, 0.8, 0.7] });
    },
    harbour: (f) => {
      const list = [];
      for (let k = 0; k < 2; k++) {
        const s = f.at + k * 26;
        f.put('ct_jetty', s, -(f.half + 15), { rot: -Math.PI / 2 + f.heading(s), y: f.level });
        for (let i = 0; i < 6; i++) f.put('ct_seal', s + rr(f.rnd, -1, 1), -(f.half + 22 + i * 2.8), { y: f.level + 0.84, rot: f.rnd() * 6, scale: rr(f.rnd, 0.85, 1.25) });
      }
      for (let i = 0; i < 4; i++) list.push({ part: 'ct_seal', s: f.at + 8 + i * 4.5, d: -(f.half + 20 + i * 5), y: f.level - 0.62, rot: f.rnd() * 6, step: bob(0.09, 0.7, i * 2.1) });
      f.put('ct_shed1', f.at + 12, f.half + 12, { face: 'road' });
      return movers(f, parts, list);
    },
    huts: (f, q) => {
      for (let i = 0; i < 16; i++) {
        const s = f.at + i * 3.9 + Math.floor(i / 4) * 7, d = -(f.half + 12.5) - (Math.floor(i / 4) % 2) * 2;
        f.put(`ct_hut${i % 6}`, s, d, { face: 'road', y: f.groundY(s, d) - 0.1 });
      }
      f.put('ct_boards', f.at - 5, -(f.half + 4), { face: 'road' });
      f.put('ct_boards', f.at + 66, -(f.half + 4), { face: 'road' });
    },
    penguins: (f) => {
      // the colony among round granite boulders on the sand
      for (let i = 0; i < 16; i++) {
        const s = f.at + rr(f.rnd, -8, 48), d = -rr(f.rnd, 13, 30);
        f.put(`ct_gran${i % 2}`, s, d, { y: f.groundY(s, d) - 0.3, scale: rr(f.rnd, 0.6, i % 5 === 0 ? 3.4 : 1.8), rot: f.rnd() * 6 });
      }
    },
    baboons: (f) => {
      const list = [];
      for (let i = 0; i < 7; i++) list.push({ part: 'ct_baboon', s: f.at + rr(f.rnd, 0, 30), d: -(f.half + 1.6 + f.rnd() * 5), rot: rr(f.rnd, -0.6, 0.6), scale: rr(f.rnd, 0.65, 1.15), step: cruise(26, 0.7, i * 3.7) });
      for (let i = 0; i < 3; i++) f.put('ct_babsit', f.at + 6 + i * 8, f.half + 2 + f.rnd() * 2, { rot: -1.2 + f.rnd(), y: f.groundY(f.at + 6 + i * 8, f.half + 3) });
      return movers(f, parts, list);
    },
    capesign: (f) => {
      f.put('ct_capesign', f.at + 10, -(f.half + 4.2), { face: 'driver', rot: 0.3, y: f.roadY(f.at + 10) - 0.1 });
      for (let i = 0; i < 12; i++) f.put(`ct_gran${i % 2}`, f.at + rr(f.rnd, -6, 30), -rr(f.rnd, 9, 22), { y: f.level + rr(f.rnd, -0.4, 0.6), scale: rr(f.rnd, 1, 3), rot: f.rnd() * 6 });
    },
    proteas: (f, q) => { for (let i = 0; i < 40; i++) { const s = f.at + rr(f.rnd, 0, 40), d = q.side * (f.half + 1.6 + f.rnd() * 9); f.put(`ct_protea${i % 2}`, s, d, { rot: f.rnd() * 6, scale: rr(f.rnd, 0.9, 1.6) }); } },
  };

  return {
    parts, populate, events,
    update: ({ t }) => { clock.value = t; },
    backdrop(b) {
      // Table Mountain: a level sandstone top, sheer krantzes, long scree; Devil's Peak at one end, Lion's Head at the other
      const DG = Math.PI / 180;
      const massif = (az, dist, R, height, look, order = -30) => {
        const cx = Math.cos(az * DG) * dist, cz = Math.sin(az * DG) * dist;
        b.range({ cx, cz, r0: 0, r1: R, na: 540, nr: 90, height }, { ...look, axis: [cx, cz] }, order);
      };
      const look = { rock: '#74665e', rock2: '#8c7868', veg: '#3c4c30', vegLine: 210, vegAmt: 0.85, streak: 0.55, strata: 0.4, haze: 0.3, bump: 0.95, mist: 0.35 };
      const across = (-62 + 90) * DG;
      massif(-62, 2950, 1100, (x, z, th, t) => {
        const k = Math.hypot(Math.cos(th - across), Math.sin(th - across) / 0.36);
        const u = t * k * (1 + 0.06 * noise(th * 9, 1.3) + 0.035 * noise(th * 31, t * 5));
        if (u >= 1) return 0;
        const top = 540 + 8 * noise(x / 90, z / 90);
        if (u < 0.56) return top - 6 * fbm(x / 60, z / 60);
        const cliffFoot = 0.57 * top;
        if (u < 0.63) return lerp(top, cliffFoot, (u - 0.56) / 0.07) - 26 * Math.abs(noise(th * 24, 2.2));
        return cliffFoot * ((1 - u) / 0.37) ** 1.5 * (1 + 0.1 * fbm(x / 120, z / 120));
      }, look);
      // neither peak is a neat cone: Devil's Peak throws a long shoulder to one side; Lion's Head has a
      // long low back and the sheer square block of rock that gives it its name
      const peak = (H, shoulder) => (x, z, th, t) => {
        const reach = 1 + 0.9 * Math.max(0, Math.cos(th - shoulder)) ** 3 - 0.18 * noise(th * 2.3, 5);
        const u = (t / reach) * 1.9 * (1 + 0.16 * noise(th * 3, 7) + 0.06 * noise(th * 13, t * 4));
        const rib = 1 - 0.13 * Math.abs(noise(th * 6, t * 5) - 0.5) * 2;
        const h = H * Math.max(0, 1 - u) ** 1.25 * rib + 0.22 * H * Math.max(0, Math.cos(th - shoulder)) ** 5 * smooth(0.12, 0.45, t) * (1 - smooth(0.6, 1, t));
        return h + 12 * fbm(x / 110, z / 110) * smooth(0.05, 0.3, t) * (1 - smooth(0.85, 1, t));
      };
      massif(-44, 3100, 800, peak(500, 0.6), look, -31);
      massif(-95, 3300, 760, (x, z, th, t) => {
        const long = 1 + 1.1 * Math.max(0, Math.cos(th - 3.05)) ** 4, u = (t / long) * 1.7 * (1 + 0.12 * noise(th * 4, 2));
        if (u >= 1) return 0;
        if (u < 0.1) return 292 - 18 * noise(th * 6, u * 30);
        const slope = 205 * Math.max(0, 1 - (u - 0.1) / 0.9) ** 1.7 + 40 * Math.max(0, Math.cos(th - 3.05)) ** 6 * smooth(0.3, 0.55, t) * (1 - smooth(0.7, 1, t));
        return lerp(285, slope, smooth(0.1, 0.17, u)) + 8 * fbm(x / 80, z / 80) * smooth(0.2, 0.4, u);
      }, { ...look, vegLine: 190, haze: 0.42 }, -29);
      // Signal Hill and the far ranges over the bay
      b.range({ r0: 2600, r1: 3200, na: 480, nr: 16, height: (x, z, th, t) => b.inland(th) * b.crest(t, x, z) * b.sunGap(th, 0.5) * (60 + 190 * b.ridged(x / 700, z / 700)) },
        { rock: '#6a6a78', rock2: '#787480', haze: 0.68, bump: 0.6 }, -33);
    },
  };
}

const ctTown = sides(flat({ drop: 0.15, rough: 0.2 }), hills({ amp: 4, from: 14, reach: 90, scale: 80, rise: 12 }));
// beach on the sea side; on the other the slope and then the buttresses of the Twelve Apostles
const ctApostles = (s, a, ry) => ry - 0.3 + 22 * smooth(12, 80, a) + 34 * smooth(80, 170, a) + (90 + 55 * Math.abs(Math.sin(s / 41 + 1.4 * fbm(s / 130))) ** 0.6 + 14 * fbm(s / 37, a / 29)) * smooth(175, 215, a);
const ctCamps = sides(openBeach(9.5, 24), ctApostles);
const ctDrop = (s, a, ry, level) => {
  const lip = 8.6 + 2 * fbm(s / 40);
  if (a < lip) return ry - 0.3;
  return lerp(ry - 0.3, level - 6, smooth(lip, lip + 34, a)) + 3 * fbm(s / 11, a / 8) * smooth(lip, lip + 8, a) * (1 - smooth(lip + 24, lip + 40, a));
};
const ctChapman = sides(ctDrop, (s, a, ry, level, side) => cliff({ from: 9, height: 62, run: 40, ledge: 9 })(s, a, ry, level, side) + 40 * smooth(60, 200, a));
const ctHarbour = sides(coast({ from: 8, beach: 6, depth: 6 }), mountains({ height: 130, from: 34, reach: 260, scale: 110, foot: 3 }));
const ctBeach = sides(openBeach(9.5, 27), hills({ amp: 8, from: 26, reach: 120, scale: 120, rise: 8 }));
const ctPoint = sides(coast({ from: 10, beach: 22, depth: 7 }), hills({ amp: 16, from: 14, reach: 100, scale: 90, rise: 10 }));
const CT_SHORE = ['sand', [1.34, 1.28, 1.12]];
// the white beach reaches up to the promenade on the sea side
const ctSand = (s, d) => (d < -9.8 - 0.8 * Math.sin(s / 29) ? ['sand', [1.66, 1.6, 1.46]] : null);
const CT_VELD = { verge: ['soil', [1.2, 1.02, 0.8]], land: ['meadow', [1.12, 1.12, 0.72]], shore: CT_SHORE, rock: { above: 24, tint: [1.18, 1.0, 0.84] } };

const CAPETOWN = {
  id: 'za-capetown', country: 'Nam Phi', name: 'Cape Town', flag: '🇿🇦', continent: 'africa',
  blurb: 'Nhà sắc màu Bo-Kaap, núi Bàn, đường vách đá Chapman’s Peak và chim cánh cụt trên bãi biển',
  leftHand: true, kind: ['city', 'coast', 'mountain'], season: 'summer',
  road: { lanes: 2, laneWidth: 3.1, shoulder: 0.5, surface: 'asphalt', markings: { centre: 'solid-white', edge: 'yellow' }, bend: 0.62, height: (s) => 5 + 3 * (1 - smooth(500, 1100, s)) + 22 * smooth(2350, 3000, s) - 23 * smooth(3900, 4400, s) + 5 * smooth(5900, 6400, s) + 0.6 * Math.sin(s / 170) },
  water: { level: 1.2, color: '#1c6478', mix: 0.75, waves: 1 },
  times: { sunset: 5, day: 4, night: 1.5, dawn: 1.5 },
  weather: { clear: 7, overcast: 1.5, rain: 0.4, fog: 0.8 },
  air: { tint: '#b4cce0', mix: 0.12, near: 300, far: 2000 },
  life: ['gulls'],
  traffic: { density: 0.35, mix: { sedan: 3, hatch: 3, pickup: 2.5, minivan: 2.5, suv: 2, bus: 0.4, moto: 0.5, bicycle: 0.8 } },
  people: { density: 0.45, dress: ['áo thun quần short', 'đồ lướt sóng', 'khăn hijab và mũ fez ở Bo-Kaap', 'váy hè'], activities: ['chạy bộ ven biển', 'lướt sóng', 'ngồi bậc thềm trò chuyện', 'sửa lưới cá', 'chụp ảnh'] },
  signs: { style: 'uk', name: 'Kaapstad', alt: 'Cape Town' },
  authentic: {
    kaapmosque: 'Bo-Kaap là khu người Cape Malay với những thánh đường nhỏ lâu đời nhất Nam Phi',
    mountain: 'Núi Bàn phẳng đỉnh, hai bên là Devil’s Peak và Lion’s Head',
    paragliders: 'Dù lượn cất cánh từ Lion’s Head xuống biển',
    beach: 'Bãi Camps Bay cát trắng, dù che và đá granite tròn',
    apostles: 'Dãy Twelve Apostles dựng đứng sau lưng Camps Bay',
    lookout: 'Khỉ đầu chó ngồi trên tường đá các bãi dừng ven đường vách',
    overhang: 'Đường Chapman’s Peak có đoạn nửa hầm đục vào vách đá',
    boats: 'Thuyền cá của làng chài Hout Bay',
    harbour: 'Cảng Hout Bay: cầu gỗ và hải cẩu lông Cape',
    huts: 'Dãy chòi tắm sặc sỡ ở bãi Muizenberg',
    penguins: 'Đàn chim cánh cụt châu Phi giữa đá granite ở bãi Boulders',
    animals: 'Chim cánh cụt và ngựa vằn núi của bán đảo Cape',
    baboons: 'Đàn khỉ đầu chó chacma sống ở mũi Cape',
    proteas: 'Hoa protea chúa, quốc hoa Nam Phi, nở trong thảm cây fynbos',
    whales: 'Cá voi lưng gù và cá voi đầu bò phương nam ghé vịnh False Bay',
    lighthouse: 'Hải đăng Cape Point trên mũi đá',
    capesign: 'Tấm biển gỗ mũi Hảo Vọng mà ai đến cũng dừng chụp',
    birds: 'Hải âu và bồ nông ven biển',
  },
  route: {
    length: 6800, limit: 60, blend: 120,
    zones: [{ from: 0, limit: 40 }, { from: 900, limit: 60 }, { from: 2500, limit: 40 }, { from: 4400, limit: 60 }],
    segments: [
      { at: 0, id: 'bokaap', name: 'Phố sắc màu Bo-Kaap', people: { density: 0.6 }, terrain: ctTown, pavement: 2.6, kerb: '#c8c0b0', ground: { land: ['paving', [0.92, 0.88, 0.84]], pave: ['paving', [1.0, 0.94, 0.9]] }, plants: [] },
      { at: 900, id: 'campsbay', name: 'Camps Bay dưới dãy Mười Hai Tông Đồ', people: { density: 0.55 }, terrain: ctCamps, pavement: 2.4, kerb: '#d0c8b8', ground: { ...CT_VELD, at: ctSand }, plants: [
        { kind: 'ct_milkwood', per100: 6, d: [30, 160], side: 'right' }, { kind: 'ct_pine', per100: 3, d: [50, 150], side: 'right' }, { kind: 'ct_fynbos', per100: 14, d: [12, 130], side: 'right' }, { kind: 'ct_grass', per100: 50, d: [6, 9.5], side: 'left' },
      ] },
      { at: 2450, id: 'chapman', name: 'Chapman’s Peak Drive', terrain: ctChapman, ground: { ...CT_VELD, land: ['meadow', [1.2, 1.1, 0.74]], rock: { above: 6, tint: [1.25, 1.02, 0.82] } }, plants: [
        { kind: 'ct_fynbos', per100: 22, d: [9, 90] }, { kind: 'ct_fynbos2', per100: 16, d: [9, 40] }, { kind: 'ct_yellow', per100: 40, d: [5, 10], side: 'left' },
      ] },
      { at: 4200, id: 'houtbay', name: 'Làng chài Hout Bay', terrain: ctHarbour, pavement: 2.2, kerb: '#d0c8b8', ground: CT_VELD, plants: [
        { kind: 'ct_pine', per100: 4, d: [26, 90], side: 'right' }, { kind: 'ct_oak', per100: 2, d: [20, 60], side: 'right' }, { kind: 'ct_fynbos', per100: 10, d: [24, 150], side: 'right' }, { kind: 'ct_gran0', per100: 2, d: [60, 130], side: 'right', scale: [2, 5] },
      ] },
      { at: 5000, id: 'muizenberg', name: 'Bãi biển Muizenberg', people: { density: 0.5 }, terrain: ctBeach, pavement: 2.2, kerb: '#d0c8b8', ground: { ...CT_VELD, verge: ['sand', [1.28, 1.2, 1.04]], at: ctSand }, plants: [
        { kind: 'ct_grass', per100: 60, d: [5, 9.5] }, { kind: 'ct_grass', per100: 40, d: [10, 24], side: 'right' }, { kind: 'ct_palm', per100: 1.5, d: [8, 14], side: 'right' }, { kind: 'ct_milkwood', per100: 5, d: [20, 80], side: 'right' },
      ] },
      { at: 5900, id: 'capepoint', name: 'Mũi Cape Point', terrain: ctPoint, ground: { ...CT_VELD, rock: { above: 16, tint: [1.15, 1.02, 0.9] } }, plants: [
        { kind: 'ct_fynbos', per100: 36, d: [5, 70] }, { kind: 'ct_fynbos2', per100: 30, d: [4, 50] }, { kind: 'ct_grass', per100: 60, d: [4, 30] }, { kind: 'ct_daisy', per100: 50, d: [4, 14] }, { kind: 'ct_yellow', per100: 30, d: [5, 22] },
      ] },
    ],
    events: [
      { at: 130, span: 30, kind: 'mountain', name: 'Núi Bàn hiện ra', clear: [14, 60], lead: 500 },
      { at: 320, span: 30, kind: 'kaapmosque', name: 'Thánh đường nhỏ ở Bo-Kaap', params: { side: 1 }, clear: [4, 18] },
      { at: 500, span: 30, kind: 'birds', name: 'Bồ câu trên mái nhà sắc màu', params: { species: 'pigeon', d: 14, count: 20 } },
      { at: 690, span: 30, kind: 'kaapmosque', name: 'Góc phố hồng và xanh', params: { side: -1 }, clear: [-18, -4] },
      { at: 890, span: 30, kind: 'paragliders', name: 'Dù lượn từ Lion’s Head', params: { count: 5, d: -40 } },
      { at: 1100, span: 70, kind: 'beach', name: 'Bãi Camps Bay', clear: [-40, -7] },
      { at: 1330, span: 120, kind: 'apostles', name: 'Dãy Mười Hai Tông Đồ', clear: [40, 100] },
      { at: 1560, span: 60, kind: 'boats', name: 'Thuyền buồm ngoài khơi', params: { type: 'sail', d: -150, count: 6, spread: 260 } },
      { at: 1750, span: 70, kind: 'beach', name: 'Bãi cát trắng và đá tròn', clear: [-40, -7] },
      { at: 1980, span: 30, kind: 'birds', name: 'Đàn hải âu', params: { species: 'gull', d: -25, count: 18 } },
      { at: 2200, span: 60, kind: 'paragliders', name: 'Dù lượn đón gió biển', params: { count: 4, d: -60 } },
      { at: 2420, span: 60, kind: 'whales', name: 'Cá voi ngoài khơi', params: { d: -130, count: 3 } },
      { at: 2680, span: 30, kind: 'lookout', name: 'Bãi dừng trên vách', clear: [-9, -5] },
      { at: 2930, span: 50, kind: 'overhang', name: 'Nửa hầm đá Chapman’s Peak', clear: [3, 26], lead: 600 },
      { at: 3180, span: 30, kind: 'birds', name: 'Chim biển bay dưới chân vách', params: { species: 'gull', d: -22, count: 14 } },
      { at: 3370, span: 60, kind: 'whales', name: 'Cá voi phun nước', params: { d: -100, count: 2 } },
      { at: 3560, span: 50, kind: 'overhang', name: 'Vách đá chìa ra đường', clear: [3, 26], lead: 600 },
      { at: 3800, span: 30, kind: 'lookout', name: 'Góc ngắm vịnh Hout', clear: [-9, -5] },
      { at: 4040, span: 60, kind: 'boats', name: 'Thuyền cá về vịnh', params: { type: 'fishing', d: -90, count: 5, spread: 150 } },
      { at: 4310, span: 50, kind: 'harbour', name: 'Cảng Hout Bay và hải cẩu', clear: [-46, -6] },
      { at: 4520, span: 60, kind: 'boats', name: 'Đội thuyền đánh cá', params: { type: 'fishing', d: -55, count: 6, spread: 140 } },
      { at: 4750, span: 50, kind: 'harbour', name: 'Cầu gỗ bến cá', clear: [-46, -6] },
      { at: 5060, span: 64, kind: 'huts', name: 'Chòi tắm Muizenberg', clear: [-12, -4] },
      { at: 5270, span: 50, kind: 'penguins', name: 'Chim cánh cụt bãi Boulders', clear: [-34, -9] },
      { at: 5290, span: 40, kind: 'animals', name: 'Đàn cánh cụt lạch bạch', params: { species: 'penguin', d: -13, count: 24 }, clear: [-22, -9] },
      { at: 5480, span: 30, kind: 'birds', name: 'Bồ nông lượn sóng', params: { species: 'pelican', d: -26, count: 6 } },
      { at: 5660, span: 64, kind: 'huts', name: 'Dãy chòi sắc màu', clear: [-12, -4] },
      { at: 5890, span: 40, kind: 'animals', name: 'Ngựa vằn núi Cape', params: { species: 'zebra', d: 17, count: 5 }, clear: [9, 30] },
      { at: 6070, span: 40, kind: 'baboons', name: 'Đàn khỉ đầu chó', clear: [-10, -4] },
      { at: 6240, span: 40, kind: 'proteas', name: 'Hoa protea chúa nở rộ', params: { side: 1 }, clear: [4, 12] },
      { at: 6410, span: 30, kind: 'lighthouse', name: 'Hải đăng Cape Point', params: { d: -52 }, lead: 900, clear: [-64, -40] },
      { at: 6620, span: 30, kind: 'capesign', name: 'Mũi Hảo Vọng', clear: [-24, -4] },
    ],
  },
  init: capetownInit,
};

