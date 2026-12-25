
/* =====================================================================================
   BANFF AND THE ICEFIELDS PARKWAY, CANADIAN ROCKIES, in late summer. The Bow River and its long
   freight trains, the mountain town with its stone and timber fronts, a turquoise moraine lake with
   red canoes, and the road up among the glaciers.
   ===================================================================================== */

// Banff Avenue front: river stone below, timber and steep gables above
function caShop(b, kit, i, sign) {
  const rnd = kit.rng(900 + i), w = 9.4, d = 8, zf = d / 2;
  const sid = ['wood#8a5a34', 'wood#6a4a32', 'plaster#d8c8a8', 'wood#9a6a40', 'plaster#7a8a78'][i];
  const trim = i % 2 ? 'wood#4a3222' : 'paint#f0e8d4';
  b.box(-w / 2, -3, -d / 2, w / 2, 0.15, zf, 'stone#8a8278');
  for (const x of [-w / 2 + 0.45, -w / 6, w / 6, w / 2 - 0.45]) { // boulder piers
    for (let y = 0.15; y < 3.3; y += 0.34) for (let q = 0; q < 2; q++) b.dome(x - 0.18 + q * 0.34 + (rnd() - 0.5) * 0.08, y, zf - 0.06, 0.24, pick(rnd, ['rubble#9a9084', 'rubble#7a726a', 'rubble#aea496', 'rubble#8a7a6a']), { h: 0.34, seg: 7, steps: 3 });
  }
  b.facade({ x0: -w / 2 + 0.2, x1: w / 2 - 0.2, y0: 0.15, z: zf - 0.25, floors: 1, fh: 3.3, bays: 3, wall: sid, win: 'shop', door: 1, doorFill: 'door#5a3a20', frame: trim, ww: 0.72, wh: 0.72, shop: true });
  b.box(-w / 2, 3.45, -d / 2, w / 2, 3.75, zf + 0.35, 'wood#5a3c26', { bottom: true });
  const H = i % 2 ? 6.8 : 5.9;
  b.box(-w / 2, 3.75, -d / 2, w / 2, H, zf - 0.3, sid, { top: false });
  b.facade({ x0: -w / 2, x1: w / 2, y0: 3.75, z: zf - 0.28, floors: 1, fh: H - 3.75, bays: 4, wall: sid, win: 'window', frame: trim, ww: 0.5, wh: 0.6, cornice: false });
  if (i % 3 === 0) { // one broad gable to the street
    b.at(0, 0, 0, Math.PI / 2, () => b.gable(0.1, H, 0, d - 0.3, w, 3.2, 'tile#4a5a50', { over: 0.6, wall: sid }));
    b.quad(V(-0.6, H + 0.6, zf - 0.02), V(0.6, H + 0.6, zf - 0.02), V(0.6, H + 1.7, zf - 0.02), V(-0.6, H + 1.7, zf - 0.02), 'window');
  } else {
    b.gable(0, H, -0.2, w, d - 0.4, 2.2, i % 2 ? 'tile#5a4438' : 'tile#3f5a52', { over: 0.55, wall: sid });
    for (const x of [-2.4, 2.4]) { // dormers
      b.box(x - 0.8, H + 0.3, zf - 2.2, x + 0.8, H + 1.6, zf - 0.6, sid);
      b.quad(V(x - 0.5, H + 0.6, zf - 0.58), V(x + 0.5, H + 0.6, zf - 0.58), V(x + 0.5, H + 1.4, zf - 0.58), V(x - 0.5, H + 1.4, zf - 0.58), 'window');
      b.gable(x, H + 1.6, zf - 1.4, 1.6, 1.8, 0.6, 'tile#3f5a52', { over: 0.2, wall: sid });
    }
  }
  if (sign) b.sign(sign, 0, 3.6, zf + 0.37, { width: 4.2, back: false });
  for (const x of [-3.2, 3.2]) { // flower barrels and hanging baskets
    b.cyl(x, 0, zf + 0.6, 0.34, 0.4, 0.6, 'wood#7a5232', { seg: 10 });
    herbs(b, rnd, x, 0.6, zf + 0.6, 0.42, 46, ['fabric#e8382a', 'fabric#d8247c', 'fabric#f4f0e8', 'leaf#4d7a2a', 'leaf#6b9636'], 0.18);
    b.beam(V(x * 0.55, 3.45, zf + 0.25), V(x * 0.55, 3.0, zf + 0.25), 0.02, 'metal#2a2a2a');
    herbs(b, rnd, x * 0.55, 2.78, zf + 0.25, 0.3, 36, ['fabric#d8247c', 'fabric#7a3ab0', 'leaf#4d7a2a'], 0.14);
  }
}
// the great mountain hotel: stone walls, steep copper roofs, turrets and dormers
function caHotel(b) {
  const stone = 'stone#b8a68a', dark = 'stone#98866c', copper = 'tile#5f9a86', trim = 'plaster#e8dcc4';
  const win = (x, y, z, w = 0.9, h = 1.5) => b.quad(V(x - w / 2, y, z), V(x + w / 2, y, z), V(x + w / 2, y + h, z), V(x - w / 2, y + h, z), 'window');
  const wing = (x0, x1, H, z0, z1) => {
    b.box(x0, -8, z0, x1, H, z1, stone, { top: false });
    for (let y = 2; y < H - 2; y += 3.3) for (let x = x0 + 1.4; x < x1 - 0.8; x += 2.3) win(x, y, z1 + 0.03);
    for (let y = 8.3; y < H; y += 6.6) b.box(x0 - 0.2, y, z0 - 0.2, x1 + 0.2, y + 0.3, z1 + 0.2, trim, { bottom: true });
    b.gable((x0 + x1) / 2, H, (z0 + z1) / 2, x1 - x0, z1 - z0, (z1 - z0) * 0.55, copper, { over: 0.5, wall: stone });
    for (let x = x0 + 2.6; x < x1 - 2; x += 4.6) {
      b.box(x - 0.9, H, z1 - 1.6, x + 0.9, H + 2.4, z1 + 0.1, stone);
      win(x, H + 0.5, z1 + 0.13, 0.9, 1.4);
      b.tri(V(x - 1.1, H + 2.4, z1 + 0.15), V(x + 1.1, H + 2.4, z1 + 0.15), V(x, H + 4.2, z1 + 0.15), copper);
      for (const s of [-1, 1]) b.quad(V(x, H + 4.2, z1 + 0.15), V(x + s * 1.1, H + 2.4, z1 + 0.15), V(x + s * 1.1, H + 2.4, z1 - 3), V(x, H + 4.2, z1 - 3), copper, { double: true });
    }
  };
  wing(-34, -9, 20, -8, 6);
  wing(9, 34, 18, -8, 6);
  wing(-46, -34, 15, -4, 14);
  wing(34, 46, 13.5, -4, 14);
  // central tower
  b.box(-9, -8, -10, 9, 31, 8, stone, { top: false });
  for (let y = 2; y < 29; y += 3.3) for (let x = -7; x <= 7.1; x += 2.33) win(x, y, 8.03);
  for (const y of [8.3, 22, 30.4]) b.box(-9.3, y, -10.3, 9.3, y + 0.45, 8.3, trim, { bottom: true });
  b.hip(0, 31, -1, 18, 18, 14, copper, { over: 0.6 });
  for (const [x, z] of [[-9, 8], [9, 8], [-9, -10], [9, -10]]) {
    b.cyl(x, 20, z, 1.8, 1.8, 14.5, dark, { seg: 10 });
    for (const y of [23, 26.5, 30]) win(x, y, z + 1.82, 0.7, 1.4);
    b.lathe(x, 34.5, z, [[2.25, 0], [1.3, 2.6], [0.5, 5], [0.05, 7]], copper, { seg: 12 });
  }
  b.box(-11, -8, 8, 11, 3.5, 11, dark);
  b.box(-48, -24, -12, 48, -8, 16, 'rubble#8a7e6e'); // the rock shelf it stands on
  for (let x = -8; x <= 8; x += 4) { arch(b, x, 0.6, 11.05, 1.3, 0.4, 0.2, trim, { seg: 10 }); b.quad(V(x - 1.3, -1.5, 11.02), V(x + 1.3, -1.5, 11.02), V(x + 1.3, 0.6, 11.02), V(x - 1.3, 0.6, 11.02), 'window'); }
}
// a timber lakeside lodge with a long veranda
function caLodge(b, kit, i) {
  const rnd = kit.rng(930 + i), w = 13, d = 7, zf = d / 2;
  b.box(-w / 2 - 0.2, -3, -d / 2 - 0.2, w / 2 + 0.2, 0.9, zf + 2.2, 'rubble#8a8074');
  b.box(-w / 2, 0.9, -d / 2, w / 2, 6.4, zf, 'wood#8a5830', { top: false });
  for (let y = 1.1; y < 6.2; y += 0.42) b.box(-w / 2 - 0.02, y, zf - 0.02, w / 2 + 0.02, y + 0.3, zf + 0.07, pick(rnd, ['wood#8a5830', 'wood#7a4c28', 'wood#96643a']));
  for (const y of [1.6, 4.2]) for (let x = -5; x <= 5.1; x += 2.5) {
    b.box(x - 0.68, y - 0.1, zf, x + 0.68, y + 1.5, zf + 0.12, 'paint#2f6a4a');
    b.quad(V(x - 0.55, y, zf + 0.13), V(x + 0.55, y, zf + 0.13), V(x + 0.55, y + 1.36, zf + 0.13), V(x - 0.55, y + 1.36, zf + 0.13), 'window');
    b.box(x - 0.03, y, zf + 0.12, x + 0.03, y + 1.36, zf + 0.15, 'paint#f0e8d4');
  }
  for (let x = -w / 2 + 0.2; x <= w / 2; x += (w - 0.4) / 5) limb(b, V(x, 0.9, zf + 2), V(x, 3.6, zf + 2), 0.13, 0.11, 'bark#8a6a4a', 8);
  b.quad(V(-w / 2 - 0.4, 3.5, zf + 2.5), V(w / 2 + 0.4, 3.5, zf + 2.5), V(w / 2 + 0.4, 4.05, zf), V(-w / 2 - 0.4, 4.05, zf), 'tile#8a3a2a', { double: true });
  b.railing(V(-w / 2, 0.9, zf + 2.1), V(w / 2, 0.9, zf + 2.1), 0.9, 'wood#7a5636', { gap: 0.4, post: 0.08 });
  b.gable(0, 6.4, 0, w, d, 2.6, i % 2 ? 'tile#8a3a2a' : 'tile#3f5a52', { over: 0.8, wall: 'wood#8a5830' });
  b.box(w / 2 - 2.2, 6.4, -1, w / 2 - 1, 10.4, 0.2, 'rubble#9a8a78');
}
function caCanoe(b, c) {
  b.hull(0, 0, 0, 4.8, 0.95, 0.42, `paint${c}`, { sheer: 0.3, rim: 'wood#c8a060', deck: 'wood#a87a44' });
  for (const x of [-0.9, 0.7]) b.box(x - 0.1, 0.33, -0.4, x + 0.1, 0.38, 0.4, 'wood#c8a060');
  b.beam(V(-0.7, 0.42, -0.1), V(0.9, 0.44, 0.22), 0.035, 'wood#d8b878');
  b.box(0.9, 0.41, 0.17, 1.35, 0.45, 0.31, 'wood#d8b878');
}
function caDock(b) {
  for (let z = 0; z < 12; z += 0.34) b.box(-1.4, 0.32, -z - 0.3, 1.4, 0.4, -z, 'wood#a8865c', { bottom: true });
  for (let z = 0; z <= 12; z += 3) for (const x of [-1.3, 1.3]) b.cyl(x, -3, -z, 0.12, 0.12, 3.8, 'bark#6a5240', { seg: 7 });
}
// the classic lakeside chair, painted red, in pairs
function caChair(b) {
  const red = 'paint#c02a20';
  for (const x of [-0.55, 0.55]) {
    b.at(x, 0, 0, 0, () => {
      for (let k = 0; k < 4; k++) b.box(-0.26 + k * 0.135, 0.33, -0.1, -0.15 + k * 0.135, 0.37, 0.45, red, { bottom: true });
      for (let k = 0; k < 5; k++) { const x0 = -0.3 + k * 0.125; b.beam(V(x0 + 0.05, 0.34, -0.12), V(x0 + 0.05 + (k - 2) * 0.02, 1.1 - Math.abs(k - 2) * 0.06, -0.48), 0.09, red); }
      for (const s of [-1, 1]) { b.box(s * 0.36 - 0.07, 0.58, -0.3, s * 0.36 + 0.07, 0.62, 0.5, red, { bottom: true }); b.beam(V(s * 0.34, 0, 0.4), V(s * 0.34, 0.58, 0.4), 0.08, red); b.beam(V(s * 0.3, 0.4, 0.2), V(s * 0.3, 0, -0.55), 0.08, red); }
    });
  }
}
// a split-rail fence panel, 8 m
function caFence(b) {
  for (const x of [-3, -1, 1, 3]) limb(b, V(x, -0.3, 0), V(x, 1.05, 0), 0.11, 0.1, 'bark#7a6048', 7);
  for (const y of [0.5, 0.9]) limb(b, V(-4.05, y, 0.02), V(4.05, y + 0.02, -0.02), 0.075, 0.07, 'bark#8a6e52', 6);
}
// river boulders
function caRocks(b, kit, i) {
  const rnd = kit.rng(940 + i);
  for (let k = 0; k < 6; k++) b.dome((rnd() - 0.5) * 4, -0.2, (rnd() - 0.5) * 2.4, 0.3 + rnd() * 0.8, pick(rnd, ['stone#9a9a98', 'stone#b4b0a8', 'stone#807e7c']), { h: 0.3 + rnd() * 0.6, seg: 8, steps: 3 });
}
// the glacier: a tongue of broken ice pouring down the valley head
function caIce(seed, W, L, H) {
  const nx = 60, nz = 80, pos = [], col = [], idx = [];
  const c = new THREE.Color();
  for (let j = 0; j <= nz; j++) {
    const t = j / nz;
    const half = (W / 2) * (0.35 + 0.65 * smooth(0, 0.6, t)) * (1 + 0.2 * fbm(t * 6 + seed, 2));
    for (let i = 0; i <= nx; i++) {
      const u = (i / nx) * 2 - 1;
      const dome = (1 - u * u * u * u);
      const serac = Math.pow(ridged(i * 0.16 + seed, j * 0.22), 2) * 7 * smooth(0.25, 0.5, t) * (1 - smooth(0.75, 1, t));
      const crev = Math.abs(Math.sin(j * 1.1 + 2.4 * fbm(i * 0.11, j * 0.05 + seed))) < 0.2 ? -2.4 : 0;
      const y = H * Math.pow(t, 1.5) + dome * (6 + serac + crev * dome) - 1;
      pos.push(u * half, y, -t * L);
      c.set('#e8f2f8');
      if (crev) c.set('#6aaac8');
      else if (serac > 3) c.set('#cfe8f4');
      if (Math.abs(u + 0.15 * Math.sin(t * 5)) < 0.05 || Math.abs(u) > 0.86) c.set('#8a867e'); // moraine stripes
      c.offsetHSL(0, 0, fbm(i * 0.4, j * 0.4) * 0.05);
      col.push(c.r, c.g, c.b);
      if (i < nx && j < nz) { const a = j * (nx + 1) + i, d = a + nx + 1; idx.push(a, a + 1, d, a + 1, d + 1, d); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
// bighorn sheep (curled horns, pale rump) and the white mountain goat; head toward +z
function caBighorn(b, goat, graze) {
  const m = goat ? 'fabric#ece8dc' : 'fabric#7a6248', pale = goat ? m : 'fabric#d8ccb4', dark = 'fabric#2a241c';
  tube(b, [V(0, 0.68, -0.45), V(0, 0.72, 0), V(0, 0.74, 0.38)], 0.22, goat ? 0.26 : 0.23, m, 10);
  ball(b, 0, 0.68, -0.45, 0.23, pale); ball(b, 0, 0.73, 0.36, goat ? 0.28 : 0.23, m);
  const head = graze ? V(0, 0.34, 0.92) : V(0, 1.18, 0.66);
  tube(b, [V(0, 0.82, 0.42), head], 0.14, 0.085, m, 8);
  tube(b, [head.clone(), head.clone().add(V(0, -0.12, 0.2))], 0.09, 0.05, m, 8);
  ball(b, head.x, head.y - 0.12, head.z + 0.21, 0.05, goat ? dark : pale, { seg: 7, steps: 4 });
  for (const s of [-1, 1]) {
    const h = (x, y, z) => head.clone().add(V(s * x, y, z));
    if (goat) tube(b, [h(0.05, 0.08, 0), h(0.06, 0.24, -0.06), h(0.07, 0.34, -0.13)], 0.022, 0.006, dark, 5);
    else tube(b, [h(0.06, 0.09, 0), h(0.15, 0.17, -0.11), h(0.21, 0.04, -0.2), h(0.23, -0.11, -0.1), h(0.22, -0.1, 0.04), h(0.21, -0.01, 0.09)], 0.06, 0.018, 'paint#a89066', 7);
    ball(b, head.x + s * 0.07, head.y + 0.02, head.z + 0.05, 0.015, dark, { seg: 5, steps: 3 });
    for (const z of [-0.38, 0.32]) {
      tube(b, [V(s * 0.14, 0.62, z), V(s * 0.14, 0.3, z + 0.03), V(s * 0.14, 0.04, z)], 0.075, 0.034, m, 7);
      b.cyl(s * 0.14, 0, z, 0.042, 0.035, 0.07, dark, { seg: 6 });
    }
  }
  if (goat) for (let k = 0; k < 14; k++) { const z = -0.35 + k * 0.05; b.blade(V(-0.03, 0.95, z), V(0.03, 0.95, z), V(0, 1.06, z - 0.05), m); }
}
// the big-wheeled ice field coach
function caSnowcoach(b) {
  const white = { l: 'paint', c: '#f4f2ee', rough: 0.35 }, red = { l: 'paint', c: '#c02a20', rough: 0.3 };
  b.box(-1.5, 1.2, -5.2, 1.5, 2.1, 5.2, red, { bottom: true });
  b.box(-1.55, 2.1, -5.2, 1.55, 3.1, 4.4, { l: 'glass', c: '#5a7a90', metal: 0.6 });
  for (let z = -5.2; z <= 4.5; z += 1.6) for (const s of [-1, 1]) b.box(s * 1.55 - 0.05, 2.1, z - 0.07, s * 1.55 + 0.05, 3.1, z + 0.07, white);
  loft(b, [[-5.35, 1.4, 3.1, 3.25], [-4.6, 1.6, 3.1, 3.55], [3.9, 1.6, 3.1, 3.55], [4.6, 1.4, 3.1, 3.2]], white, { round: 0.25 });
  for (const s of [-1, 1]) for (const z of [-3.9, 1.6, 3.8]) wheel(b, s * 1.55, 0.95, z, 0.95, 0.75, { tyre: 'paint#1c1c1e', hub: 'metal#8a8e92' });
}
// motorhome, a very common sight on the parkway; front = -z
function caRV(b) {
  const white = { l: 'paint', c: '#efece4', rough: 0.3 }, glass = { l: 'glass', c: '#4a6a80', metal: 0.6 };
  loft(b, [[-3.3, 0.9, 0.55, 1.05], [-3.0, 1.0, 0.45, 1.35], [-2.3, 1.05, 0.45, 1.45]], white, { round: 0.2 });
  loft(b, [[-2.5, 0.95, 1.4, 1.5], [-2.0, 1.0, 1.4, 2.2], [-1.5, 1.0, 1.4, 2.2]], glass, { round: 0.12 });
  loft(b, [[-2.7, 1.05, 2.2, 2.5], [-2.2, 1.16, 2.15, 2.95], [3.2, 1.16, 2.15, 2.95], [3.3, 1.1, 2.2, 2.9]], white, { round: 0.2 });
  b.box(-1.13, 0.55, -1.5, 1.13, 2.2, 3.3, white, { bottom: true });
  for (const s of [-1, 1]) {
    for (const [z0, z1] of [[-0.9, 0.3], [1.5, 2.6]]) b.box(s * 1.14 - 0.008, 1.4, z0, s * 1.14 + 0.008, 2.0, z1, glass);
    b.box(s * 1.14 - 0.012, 1.0, -1.5, s * 1.14 + 0.012, 1.12, 3.3, 'paint#2a6a5a');
    b.box(s * 1.14 - 0.012, 0.86, -1.5, s * 1.14 + 0.012, 0.94, 3.3, 'paint#c8802a');
    for (const z of [-2.55, 2.2]) wheel(b, s * 1.0, 0.42, z, 0.42, 0.3);
    ball(b, s * 0.7, 0.85, -3.28, 0.11, { l: 'glass', c: '#fff6da', glow: 2 }, { seg: 8, steps: 4 });
    b.box(s * 0.85 - 0.12, 0.9, 3.3, s * 0.85 + 0.12, 1.3, 3.33, { l: 'glass', c: '#c81a12', glow: 1.3 });
  }
  b.box(-0.6, 0.55, -3.34, 0.6, 0.8, -3.3, 'metal#2a2c30');
  b.box(-0.8, 2.95, 0.4, 0.8, 3.2, 1.9, white);
}

function rockiesInit(assets, kit) {
  const parts = {};
  const S = (t, o = {}) => kit.sign({ w: 3.6, h: 0.6, lines: [{ t, size: 0.34, font: kit.fonts.serif }], bg: '#3a2a1a', fg: '#f4e4b8', border: '#f4e4b8', wear: 0.6, lit: 0.45, ...o });
  const signs = {
    gear: S('MOUNTAIN OUTFITTERS'),
    bakery: S('BAKERY · COFFEE', { bg: '#2a4a38' }),
    gallery: S('ART GALLERY', { bg: '#4a2a22' }),
    fudge: S('FUDGE & ICE CREAM', { bg: '#1f3a5a' }),
    inn: S('THE ALPINE INN'),
    rental: S('CANOE RENTAL · LOCATION', { bg: '#7a2018', fg: '#ffffff', border: '#ffffff' }),
    park: S('BANFF NATIONAL PARK · PARC NATIONAL', { w: 7, h: 0.9, bg: '#5a3c22' }),
    ice: S('ICEFIELD · CHAMP DE GLACE', { w: 5, bg: '#5a3c22' }),
  };
  for (let i = 0; i < 5; i++) parts[`ca_shop${i}`] = kit.make((b) => caShop(b, kit, i, [signs.gear, signs.bakery, signs.gallery, signs.fudge, signs.inn][i]));
  for (let i = 0; i < 2; i++) parts[`ca_lodge${i}`] = kit.make((b) => caLodge(b, kit, i));
  parts.ca_fence = kit.make(caFence);
  for (let i = 0; i < 3; i++) parts[`ca_rocks${i}`] = kit.make((b) => caRocks(b, kit, i));
  parts.ca_red = kit.make((b) => caCanoe(b, '#c02a20'));
  parts.ca_yellow = kit.make((b) => caCanoe(b, '#d8a018'));
  parts.ca_chair = kit.make(caChair);
  parts.ca_lamp = kit.make((b) => lamp(b, { h: 3.6, arms: 1, iron: 'metal#2a3a30' }));
  parts.ca_bench = kit.make((b) => bench(b));
  parts.ca_rv = kit.make(caRV);
  parts.ca_ramA = kit.make((b) => caBighorn(b, false, false));
  parts.ca_ramB = kit.make((b) => caBighorn(b, false, true));
  parts.ca_goatA = kit.make((b) => caBighorn(b, true, false));
  parts.ca_goatB = kit.make((b) => caBighorn(b, true, true));
  grow(parts, kit, 'ca_spruce', { species: 'fir', h: 14, w: 0.8 });
  grow(parts, kit, 'ca_pine', { species: 'pine', h: 12, w: 0.75 });
  grow(parts, kit, 'ca_aspen', { species: 'birch', h: 9 });
  tuft(parts, kit, 'ca_grass', 'grass_a', 0.55, 0.8, '#d8d08a');
  tuft(parts, kit, 'ca_fireweed', 'poppy', 0.85, 0.7, '#e850a8');
  tuft(parts, kit, 'ca_brush', 'daisy', 0.6, 0.7, '#f8f4e8');

  const events = {
    bighorns(f) {
      for (let i = 0; i < 8; i++) {
        const s = f.at + (i / 8) * f.span + f.rnd() * 5, d = f.half + 1.6 + f.rnd() * 6;
        f.put(i % 3 ? 'ca_ramB' : 'ca_ramA', s, d, { rot: f.rnd() * 6.28, scale: 0.95 + f.rnd() * 0.25 });
      }
    },
    goats(f) {
      for (let i = 0; i < 6; i++) {
        const s = f.at + (i / 6) * f.span + f.rnd() * 6, d = f.half + 2 + f.rnd() * 7;
        f.put(i % 2 ? 'ca_goatB' : 'ca_goatA', s, d, { rot: f.rnd() * 6.28, scale: 0.9 + f.rnd() * 0.3 });
      }
    },
    parkgate(f) {
      // the park's stone and timber entrance sign
      f.build((b) => {
        for (const x of [-4.2, 4.2]) {
          const rnd = kit.rng(950 + x);
          for (let y = 0; y < 2.2; y += 0.36) for (let q = 0; q < 3; q++) b.dome(x - 0.36 + q * 0.36, y, 0, 0.28, pick(rnd, ['rubble#9a9084', 'rubble#7a726a', 'rubble#aea496']), { h: 0.38, seg: 7, steps: 3 });
        }
        b.box(-4, 0.9, -0.14, 4, 2.0, 0.14, 'wood#6a4426', { bottom: true });
        b.sign(signs.park, 0, 1.45, 0.17, { width: 7.4 });
        limb(b, V(-4.6, 2.35, 0), V(4.6, 2.35, 0), 0.18, 0.18, 'bark#8a6a4a', 9);
        herbs(b, kit.rng(952), 0, 0, 0.7, 2.4, 120, ['fabric#f2b818', 'fabric#e8385a', 'leaf#4d7a2a', 'leaf#6b9636'], 0.22);
      }, f.at, f.half + 4.2, { face: 'driver' });
    },
    overpass(f) {
      // a wildlife crossing: a grassed arch over the whole road with a forest on its back
      f.build((b) => {
        const R = f.half + 3.4, rnd = kit.rng(955);
        for (const z of [-7, 7]) { arch(b, 0, 0.4, z, R, 0.9, 0.5, 'concrete#c8c0b0', { seg: 20 }); spandrel(b, 0, 0.4, z, R + 0.9, R + 1.7, 'concrete#b8b0a0', 20); }
        arch(b, 0, 0.4, 0, R, 0.5, 14, 'concrete#a8a296', { seg: 20 });
        const top = R + 1.7;
        for (const s of [-1, 1]) {
          b.quad(V(s * (R + 0.9), top, 7), V(s * (R + 16), -0.6, 7), V(s * (R + 16), -0.6, -7), V(s * (R + 0.9), top, -7), 'leaf#4a6a30', { double: true });
          b.tri(V(s * (R + 0.9), -0.6, 7), V(s * (R + 16), -0.6, 7), V(s * (R + 0.9), top, 7), 'leaf#56763a');
          b.tri(V(s * (R + 0.9), -0.6, -7), V(s * (R + 16), -0.6, -7), V(s * (R + 0.9), top, -7), 'leaf#56763a');
          b.box(s * (R + 0.45) - 0.45, -1, -7.2, s * (R + 0.45) + 0.45, top, 7.2, 'concrete#c0b8a8');
        }
        b.box(-R - 0.9, top - 0.2, -6.9, R + 0.9, top + 0.1, 6.9, 'soil#6a5a3a', { bottom: true });
        for (let k = 0; k < 110; k++) herbs(b, rnd, (rnd() - 0.5) * (2 * R + 6), top + 0.1, (rnd() - 0.5) * 13, 0.9, 7, ['leaf#56803a', 'leaf#7a9a42', 'leaf#3f5c28'], 0.8);
      }, f.at, 0, { y: f.roadY(f.at), rot: f.heading(f.at) });
      for (let i = 0; i < 26; i++) {
        const side = i % 2 ? 1 : -1, d = f.rnd() * (f.half + 9);
        const h = d < f.half + 4 ? f.half + 5.1 : Math.max(0, (f.half + 5.1) * (1 - (d - f.half - 4) / 15));
        f.put(i % 3 ? 'ca_spruce' : 'ca_pine', f.at + (f.rnd() - 0.5) * 11, side * d, { y: f.roadY(f.at) + h, scale: 0.28 + f.rnd() * 0.18 });
      }
    },
    canoes(f) {
      // a canoe or two being paddled, and more drawn up by a little dock
      const list = [];
      for (let i = 0; i < 6; i++) {
        list.push({ part: i % 3 === 2 ? 'ca_yellow' : 'ca_red', s: f.at + i * 17 + f.rnd() * 9, d: -(f.half + 20 + f.rnd() * 48), y: f.level - 0.12, rot: f.rnd() * 6.28, step: bob(0.05, 1.1, i) });
      }
      return movers(f, parts, list);
    },
    rental(f) {
      f.build(caDock, f.at, -(f.half + 12), { rot: f.heading(f.at) + Math.PI / 2, y: f.level });
      for (let i = 0; i < 6; i++) f.put('ca_red', f.at - 4 + (i % 2) * 8, -(f.half + 15 + i * 1.3), { y: f.level - 0.1, rot: f.heading(f.at) + Math.PI / 2 });
      f.build((b) => {
        b.box(-2.6, 0, -2, 2.6, 2.6, 1.6, 'wood#8a5830');
        b.gable(0, 2.6, -0.2, 5.2, 3.6, 1.5, 'tile#8a3a2a', { over: 0.5, wall: 'wood#8a5830' });
        b.quad(V(-1.8, 0.9, 1.62), V(0.4, 0.9, 1.62), V(0.4, 2.1, 1.62), V(-1.8, 2.1, 1.62), 'window');
        b.quad(V(0.9, 0, 1.62), V(2, 0, 1.62), V(2, 2.1, 1.62), V(0.9, 2.1, 1.62), 'door#5a3a20');
        b.sign(signs.rental, 0, 2.5, 1.66, { width: 3.8, back: false });
      }, f.at + 9, -(f.half + 7.5), { face: 'road' });
    },
    chairs(f) {
      for (let i = 0; i < 5; i++) f.put('ca_chair', f.at + i * 6, -(f.half + 8), { rot: f.heading(f.at) + Math.PI / 2 + (i - 2) * 0.1, y: f.groundY(f.at + i * 6, -(f.half + 8)) });
    },
    hotel(f) {
      f.build(caHotel, f.at + 180, f.half + 78, { face: 'road', rot: 0.6, y: f.roadY(f.at + 180) + 15 });
      // forest banked up round its foot
      for (let i = 0; i < 110; i++) f.put(i % 3 ? 'ca_spruce' : 'ca_pine', f.at + 100 + f.rnd() * 150, f.half + 30 + f.rnd() * 30, { scale: 0.45 + f.rnd() * 0.35 });
      for (let i = 0; i < 40; i++) f.put('ca_spruce', f.at + f.rnd() * 100, f.half + 12 + f.rnd() * 14, { scale: 0.2 + f.rnd() * 0.18 }); // young growth keeps the view open
    },
    lodge(f) {
      f.build((b) => caLodge(b, kit, f.params?.n ?? 0), f.at, f.half + 17, { face: 'road', y: f.roadY(f.at) });
      for (let i = -3; i <= 3; i++) f.put('ca_fence', f.at + i * 8, f.half + 3.6, { rot: f.heading(f.at) + Math.PI / 2 });
    },
    camp(f) {
      // tents, a picnic table and a camp fire in the trees
      f.build((b) => {
        const rnd = kit.rng(960);
        for (const [x, z, c] of [[-4, 0, '#d8601a'], [2.6, -1.6, '#2a6a8a'], [6.4, 0.6, '#6a8a3a']]) {
          b.dome(x, 0, z, 1.5, `fabric${c}`, { h: 1.3, seg: 8, steps: 4 });
          b.tri(V(x - 0.5, 0, z + 1.5), V(x + 0.5, 0, z + 1.5), V(x, 0.95, z + 1.1), 'fabric#2a2a28');
        }
        for (let k = 0; k < 10; k++) { const a = (k / 10) * TAU; b.dome(Math.cos(a) * 0.5 - 0.8, -0.05, Math.sin(a) * 0.5 + 2, 0.18, 'stone#8a8884', { h: 0.2, seg: 6, steps: 2 }); }
        for (let k = 0; k < 5; k++) { const a = (k / 5) * TAU; limb(b, V(-0.8 + Math.cos(a) * 0.35, 0.02, 2 + Math.sin(a) * 0.35), V(-0.8, 0.38, 2), 0.05, 0.04, 'bark#5a4230', 5); }
        for (let k = 0; k < 7; k++) { const a = rnd() * TAU; b.blade(V(-0.8 + Math.cos(a) * 0.12, 0.1, 2 + Math.sin(a) * 0.12), V(-0.8 - Math.cos(a) * 0.12, 0.1, 2 - Math.sin(a) * 0.12), V(-0.8 + (rnd() - 0.5) * 0.15, 0.45 + rnd() * 0.35, 2), { l: 'paint', c: '#ffa020', glow: 2.6, glowColor: '#ff7a18' }); }
        b.box(0.8, 0.72, 1.4, 3, 0.8, 2.3, 'wood#8a5830', { bottom: true });
        for (const z of [0.95, 2.75]) b.box(0.8, 0.42, z - 0.14, 3, 0.48, z + 0.14, 'wood#8a5830', { bottom: true });
        for (const x of [1, 2.8]) b.beam(V(x, 0, 1.0), V(x, 0.75, 1.85), 0.08, 'wood#6a4426'), b.beam(V(x, 0, 2.7), V(x, 0.75, 1.85), 0.08, 'wood#6a4426');
      }, f.at, f.half + 7, { face: 'road' });
    },
    cyclists(f) {
      for (let i = 0; i < 3; i++) f.put('ca_bench', f.at + i * 4, f.half + 4, { face: 'road' });
    },
    glacier(f) {
      const mat = kit.own(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.28, metalness: 0.08, emissive: '#3a6a90', emissiveIntensity: 0.12 }));
      const geo = f.own(caIce(3, 130, 300, 105));
      const m = new THREE.Mesh(geo, mat);
      m.position.copy(f.pos(f.at + 160, -(f.half + 86), f.roadY(f.at) - 1.5));
      m.rotation.y = f.heading(f.at) + Math.PI / 2 * 0.62; // the tongue climbs away to the left
      f.group.add(m);
      // the grey gravel and broken rock it has left behind
      for (let i = 0; i < 90; i++) f.put(`ca_rocks${i % 3}`, f.at + (f.rnd() - 0.5) * 220, -(f.half + 7 + f.rnd() * 50), { scale: 0.4 + f.rnd() * f.rnd() * 2.2, rot: f.rnd() * 6.28 });
      f.build((b) => { for (const x of [-2.4, 2.4]) limb(b, V(x, 0, 0), V(x, 1.7, 0), 0.1, 0.1, 'bark#7a6048', 7); b.sign(signs.ice, 0, 1.5, 0.12, { width: 5 }); }, f.at - 60, -(f.half + 3.4), { face: 'driver' });
    },
    snowcoach(f) {
      for (let i = 0; i < 3; i++) f.build(caSnowcoach, f.at + i * 9, f.half + 9 + i * 1.5, { rot: f.heading(f.at) + 0.25 });
    },
    lookout(f) {
      for (let i = -4; i <= 4; i++) f.put('ca_fence', f.at + i * 8.1, -(f.half + 4.2), { rot: f.heading(f.at + i * 8) + Math.PI / 2 });
      f.build((b) => {
        for (const x of [-0.8, 0.8]) b.beam(V(x, 0, 0), V(x, 1.0, 0), 0.09, 'metal#3a3c40');
        b.box(-1.1, 0.95, -0.4, 1.1, 1.05, 0.25, 'wood#5a3c22');
        for (const x of [2.4, 3.2]) { b.beam(V(x, 0, 0), V(x, 1.35, 0), 0.05, 'metal#4a5258'); tube(b, [V(x, 1.45, -0.2), V(x, 1.4, 0.2)], 0.09, 0.07, 'metal#7a8288', 8); }
      }, f.at, -(f.half + 3.4), { face: 'road' });
    },
  };

  return {
    parts,
    events,
    populate(f) {
      const h = f.half;
      for (let s = f.s0 + 4; s < f.s0 + f.length; s += 8) {
        const seg = f.segmentAt(s), id = seg.id, rot = f.heading(s), y = f.roadY(s);
        if (id === 'bow' || id === 'lake') {
          if (f.free(s, -(h + 3.2), 1) && hash(s * 0.07) > 0.45) f.put('ca_fence', s, -(h + 3.2), { rot: rot + Math.PI / 2 });
          const d = -(h + 9 + 3 * hash(s * 1.3));
          if (hash(s * 0.9) > 0.45 && f.free(s, d, 2)) f.put(`ca_rocks${Math.floor(hash(s * 2.7) * 3)}`, s, d, { y: Math.max(f.groundY(s, d), f.level - 0.2), rot: hash(s) * 6.28, scale: 0.6 + hash(s * 3) * 0.8 });
        }
        if (id === 'town') {
          for (const side of [-1, 1]) {
            if (f.free(s, side * (h + 8.4), 4)) f.put(`ca_shop${Math.floor(hash(s * 0.31 + side * 4) * 5)}`, s, side * (h + 8.2), { face: 'road', y: y + 0.02, scale: [8 / 9.4, 1, 1] });
            if (s % 24 < 8) f.put('ca_lamp', s, side * (h + 0.9));
            if (s % 40 < 8) f.put('ca_bench', s + 4, side * (h + 1.9), { face: 'road' });
            if (hash(s * 1.9 + side) > 0.5 && f.free(s, side * (h + 24), 5)) f.put(`ca_lodge${Math.floor(hash(s) * 2)}`, s, side * (h + 25 + hash(s * 5) * 12), { face: 'road' });
          }
        }
      }
    },
    backdrop(b) {
      // near wooded shoulders
      b.range({ r0: 930, r1: 1500, na: 380, nr: 30, height: (x, z, th, t) => b.crest(t, x, z) * b.sunGap(th, 0.3) * (50 + 100 * Math.max(0, b.ridged(x / 420, z / 420) - 0.2)) },
        { rock: '#6c6a66', rock2: '#8a867e', veg: '#1f3a28', vegLine: 150, vegAmt: 1, haze: 0.32, bump: 0.8 }, -26);
      // the great tilted limestone walls with their snow ledges
      b.range({ r0: 1350, r1: 2900, na: 640, nr: 70, height: (x, z, th, t) => {
        const r = b.ridged(x / 560 + 1.3, z / 560), saw = b.ridged(x / 190, z / 190);
        return b.crest(t, x, z) * b.sunGap(th, 0.3) * (150 + 470 * Math.pow(Math.max(0, r - 0.18), 1.15) + 90 * saw * r);
      } }, { rock: '#6e6c70', rock2: '#a09a94', veg: '#203c2a', vegLine: 120, vegAmt: 0.9, snowLine: 290, snowAmt: 0.85, strata: 0.85, streak: 0.8, haze: 0.36, bump: 1.1, ice: 0.2 }, -24);
    },
  };
}

const CA_VALLEY = { land: ['meadow', [0.85, 1.0, 0.62]], verge: ['soil', [1.05, 0.95, 0.82]], shore: ['sand', [0.95, 0.95, 0.92]], rock: { above: 30, tint: [0.82, 0.84, 0.86] }, forest: 1 };
const CA_TOWN = { land: ['meadow', [0.9, 1.05, 0.66]], verge: ['paving', [0.8, 0.78, 0.74]], pave: ['paving', [0.9, 0.86, 0.8]], relief: 0 };
const CA_HIGH = { land: ['soil', [0.95, 0.94, 0.9]], verge: ['soil', [0.92, 0.9, 0.86]], shore: ['sand', [0.9, 0.92, 0.94]], rock: { above: 16, tint: [0.84, 0.87, 0.92] }, forest: 1 };
const caRiver = river({ from: 12, width: 46, depth: 3, far: 26 });
const caLake = lake({ from: 8.5, shore: 6, width: 270, depth: 6, far: 70, farScale: 100 });
const caWoods = hills({ amp: 16, from: 24, reach: 90, scale: 110, rise: 12 });
const caSlope = mountains({ height: 95, from: 30, reach: 220, scale: 140 });
const caFlat = flat({ drop: 0.1, rough: 0.2 });
const caScree = mountains({ height: 120, from: 22, reach: 190, scale: 110, foot: 6 });
const caValleyFloor = hills({ amp: 4, from: 40, reach: 200, scale: 90, rise: 8 });
const caForest = (side, from = 9, dense = 1) => [
  { kind: 'ca_spruce', per100: 34 * dense, d: [from, 62], side, scale: [0.45, 1.15] },
  { kind: 'ca_pine', per100: 18 * dense, d: [from, 40], side, scale: [0.5, 1.1] },
  { kind: 'fir', per100: 26 * dense, d: [48, 140], side, h: [9, 18], tint: '#2c5040' },
];

const PLACE_ROCKIES = {
  id: 'ca-rockies',
  country: 'Canada', name: 'Banff · Rocky Canada', flag: '🇨🇦', continent: 'north-america', leftHand: false,
  blurb: 'Sông Bow, đoàn tàu hàng dài, phố núi Banff, hồ xanh ngọc với ca nô đỏ và những dòng sông băng',
  kind: ['mountain', 'lake', 'forest'],
  season: 'summer',
  road: { lanes: 2, laneWidth: 3.6, shoulder: 1.4, surface: 'asphalt', bend: 0.7, height: (s) => 3.4 + 2 * Math.sin(s / 260) + 4 * smooth(2000, 2600, s) * (1 - smooth(3000, 3500, s)) + 26 * smooth(4600, 5600, s), markings: { centre: 'double-yellow', edge: 'white' } },
  water: { level: 0, color: '#12a0a8', mix: 0.78, waves: 0.25 },
  times: { day: 5, dawn: 3, sunset: 3, night: 1 },
  weather: { clear: 7, overcast: 2, rain: 1.2, storm: 0.3, snow: 0.3, fog: 0.8 },
  air: { tint: '#bcd2e8', mix: 0.08, near: 350, far: 2800 },
  life: [],
  traffic: {
    density: 0.3,
    mix: { pickup: 2, suv: 2.2, sedan: 1, boxtruck: 0.8, trailer: 0.5, moto: 0.5, bicycle: 0.6, coach: 0.6 },
    local: [{ id: 'nha-di-dong', part: 'ca_rv', kmh: 60, share: 1.4, reason: 'Xe nhà di động (motorhome) rất phổ biến trên Icefields Parkway' }],
  },
  people: {
    density: 0.3,
    dress: ['áo khoác gió', 'áo nỉ kẻ ca rô', 'giày leo núi', 'ba lô', 'mũ len', 'áo phao đỏ'],
    activities: ['chèo ca nô', 'đi bộ đường dài', 'đạp xe', 'chụp ảnh hồ', 'cắm trại', 'ngắm thú qua ống nhòm'],
  },
  signs: { style: 'mutcd', name: 'BANFF', alt: 'Bow Valley Parkway', board: { bg: '#5a3c22' } },
  authentic: {
    parkgate: 'Biển đá và gỗ song ngữ Anh - Pháp của vườn quốc gia Banff',
    train: 'Đoàn tàu hàng rất dài của tuyến đường sắt xuyên Canada chạy dọc sông Bow',
    animals: 'Nai sừng tấm (elk) và hươu ven đường',
    bighorns: 'Cừu sừng lớn (bighorn) liếm muối ven đường',
    goats: 'Dê núi trắng trên đường Icefields',
    overpass: 'Cầu vượt cho thú hoang phủ rừng, biểu tượng của xa lộ qua Banff',
    boats: 'Thuyền nhỏ trên sông',
    hotel: 'Khách sạn lâu đài đá mái đồng giữa rừng thông',
    lodge: 'Nhà nghỉ gỗ bên đường',
    camp: 'Khu cắm trại trong rừng với lều và bếp lửa',
    cyclists: 'Chỗ nghỉ cho người đạp xe',
    canoes: 'Ca nô đỏ trên hồ nước băng màu ngọc',
    rental: 'Bến cho thuê ca nô bên hồ',
    chairs: 'Ghế gỗ đỏ kiểu Adirondack của vườn quốc gia Canada',
    waterfall: 'Thác nước tuyết tan đổ từ vách đá',
    glacier: 'Lưỡi sông băng đổ xuống từ cánh đồng băng Columbia',
    snowcoach: 'Xe bánh lớn chở khách lên mặt băng',
    lookout: 'Điểm dừng ngắm cảnh',
    birds: 'Đại bàng và ngỗng Canada',
  },
  route: {
    length: 6200, limit: 70,
    zones: [{ from: 0, limit: 70 }, { from: 1790, limit: 40 }, { from: 2850, limit: 70 }, { from: 3600, limit: 50 }, { from: 4800, limit: 80 }],
    blend: 120,
    segments: [
      {
        at: 0, id: 'bow', name: 'Sông Bow', terrain: sides(caRiver, caWoods), ground: CA_VALLEY,
        plants: [
          ...caForest('right', 9),
          { kind: 'ca_spruce', per100: 5, d: [8.5, 12], side: 'left', scale: [0.4, 0.8] },
          { kind: 'ca_aspen', per100: 6, d: [8, 24], side: 'right' },
          { kind: 'ca_fireweed', per100: 26, d: [6, 14], side: 'right' },
          { kind: 'ca_brush', per100: 18, d: [6, 12] },
          { kind: 'ca_grass', per100: 80, d: [5.6, 11] },
          { kind: 'ca_spruce', per100: 34, d: [76, 150], side: 'left', scale: [0.8, 1.3] },
        ],
      },
      {
        at: 1790, id: 'town', name: 'Phố núi Banff', terrain: sides(caFlat), ground: CA_TOWN, pavement: 3.4, verge: 0.3, kerb: '#b8b4ac',
        plants: [{ kind: 'ca_spruce', per100: 12, d: [30, 90], scale: [0.6, 1.1] }, { kind: 'ca_aspen', per100: 2, d: [19, 30] }],
      },
      {
        at: 2850, id: 'hotel', name: 'Rừng thông Tunnel Mountain', terrain: sides(caRiver, caWoods), ground: CA_VALLEY,
        plants: [
          ...caForest('right', 9, 1.1),
          { kind: 'ca_spruce', per100: 6, d: [8.5, 12], side: 'left', scale: [0.4, 0.8] },
          { kind: 'ca_grass', per100: 70, d: [5.6, 11] },
          { kind: 'ca_fireweed', per100: 20, d: [6, 16] },
          { kind: 'ca_spruce', per100: 34, d: [76, 150], side: 'left', scale: [0.8, 1.3] },
        ],
      },
      {
        at: 3700, id: 'lake', name: 'Hồ băng xanh ngọc', terrain: sides(caLake, caSlope), ground: CA_VALLEY,
        plants: [
          ...caForest('right', 9, 0.9),
          { kind: 'ca_spruce', per100: 4, d: [7, 10], side: 'left', scale: [0.35, 0.75] },
          { kind: 'ca_brush', per100: 22, d: [5.6, 9] },
          { kind: 'ca_grass', per100: 50, d: [5.6, 9] },
        ],
      },
      {
        at: 4850, id: 'ice', name: 'Icefields Parkway', terrain: sides(caValleyFloor, caScree), ground: CA_HIGH,
        plants: [
          { kind: 'ca_spruce', per100: 9, d: [9, 50], side: 'right', scale: [0.25, 0.7] },
          { kind: 'ca_grass', per100: 30, d: [5.6, 16] },
          { kind: 'rock', per100: 16, d: [7, 60], h: [0.5, 2.6], tint: '#a8a8a6' },
          { kind: 'ca_spruce', per100: 6, d: [60, 130], side: 'left', scale: [0.4, 0.9] },
        ],
      },
    ],
    events: [
      { at: 90, span: 20, kind: 'parkgate', name: 'Cổng vườn quốc gia', clear: [5, 16] },
      { at: 330, span: 300, kind: 'train', name: 'Tàu hàng xuyên Rocky', params: { style: 'freight', d: -68, cars: 26 }, lead: 700 },
      { at: 610, span: 50, kind: 'animals', name: 'Đàn nai sừng tấm', params: { species: 'deer', d: 13, count: 6 }, clear: [8, 24] },
      { at: 840, span: 14, kind: 'overpass', name: 'Cầu cho thú hoang', clear: [-26, 26], lead: 900 },
      { at: 1050, kind: 'birds', name: 'Ngỗng Canada', params: { species: 'goose', d: -30, count: 14, height: 18 } },
      { at: 1210, span: 60, kind: 'canoes', name: 'Chèo ca nô trên sông Bow' },
      { at: 1440, span: 50, kind: 'bighorns', name: 'Cừu sừng lớn', clear: [4, 16] },
      { at: 1640, span: 20, kind: 'lodge', name: 'Nhà gỗ ven đường', clear: [6, 28] },
      { at: 1900, span: 14, kind: 'parkgate', name: 'Vào thị trấn Banff', clear: [5, 9] },
      { at: 2200, span: 16, kind: 'cyclists', name: 'Ghế nghỉ Banff Avenue', clear: [3, 5] },
      { at: 2450, span: 80, kind: 'animals', name: 'Nai dạo phố', params: { species: 'deer', d: -18, count: 3 }, clear: [-24, -13] },
      { at: 2700, span: 20, kind: 'lodge', name: 'Quán trọ núi', params: { n: 1 }, clear: [6, 28] },
      { at: 2960, span: 20, kind: 'camp', name: 'Khu cắm trại', clear: [5, 14] },
      { at: 3140, span: 220, kind: 'hotel', name: 'Khách sạn lâu đài trên đồi', clear: [9, 110], lead: 1200, trail: 320 },
      { at: 3450, kind: 'birds', name: 'Đại bàng', params: { species: 'eagle', d: -40, count: 2, height: 36 } },
      { at: 3640, span: 40, kind: 'animals', name: 'Nai bên bìa rừng', params: { species: 'deer', d: 14, count: 4 } },
      { at: 3900, span: 90, kind: 'canoes', name: 'Ca nô đỏ trên hồ' },
      { at: 4060, span: 30, kind: 'rental', name: 'Bến ca nô', clear: [-30, -5] },
      { at: 4300, span: 30, kind: 'chairs', name: 'Ghế đỏ ngắm hồ', clear: [-13, -5] },
      { at: 4440, span: 110, kind: 'canoes', name: 'Mặt hồ Ten Peaks' },
      { at: 4700, span: 60, kind: 'lookout', name: 'Điểm ngắm hồ', clear: [-8, -3] },
      { at: 4970, kind: 'waterfall', name: 'Thác tuyết tan', params: { d: 40, height: 34, width: 9 }, clear: [10, 52] },
      { at: 5240, span: 70, kind: 'goats', name: 'Dê núi trắng', clear: [4, 18] },
      { at: 5520, span: 200, kind: 'glacier', name: 'Sông băng Athabasca', clear: [-70, -6], lead: 1500, trail: 300 },
      { at: 5760, span: 30, kind: 'snowcoach', name: 'Xe lên mặt băng', clear: [6, 16] },
      { at: 5950, span: 60, kind: 'lookout', name: 'Đỉnh đèo', clear: [-8, -3] },
      { at: 6100, kind: 'birds', name: 'Quạ núi', params: { species: 'crow', d: -15, count: 6, height: 12 } },
    ],
  },
  init: rockiesInit,
};
