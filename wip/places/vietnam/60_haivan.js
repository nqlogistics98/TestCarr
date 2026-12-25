
/* =====================================================================================
   ĐÈO HẢI VÂN: from the fish-sauce village of Nam Ô the road climbs the green wall above
   the sea, past the railway and the clouds to the old gate at the summit, then down to the
   lagoon of Lăng Cô. Late winter into spring, clouds on the ridge.
   ===================================================================================== */
const HV_H = (s) => 5.6 + 44 * smooth(450, 2800, s) * (1 - smooth(3200, 5050, s)) + 0.4 * Math.sin(s / 80);
const HV_RAIL = (s) => 3.4 + (HV_H(s) - 5.6) * 0.42;
// sea side: the slope steps down to the railway ledge and then into the water
const hvCliffR = (s, a, ry) => {
  const rail = HV_RAIL(s);
  if (a < 7.5) return ry - 0.3;
  if (a < 22) return lerp(ry - 0.6, rail - 0.3, smooth(7.5, 22, a)) + 0.6 * fbm(s / 17, a / 7) * smooth(9, 14, a) * (1 - smooth(16, 21, a));
  if (a < 36) return rail - 0.35;
  return lerp(rail - 0.6, -6, smooth(36, 52 + rail * 1.2, a)) + 1.5 * fbm(s / 23, a / 11) * (1 - smooth(60, 80, a));
};
// mountain side: the cut bank and then the forested wall
// (the crest is levelled into a forecourt where the gate stands)
const hvCrest = (s) => smooth(2835, 2872, s) * (1 - smooth(2938, 2975, s));
const hvCliffL = (s, a, ry) => {
  const wall = ry - 0.3 + smooth(6, 15, a) * (6 + 5 * fbm(s / 30, a / 11)) + Math.max(0, a - 15) * 0.62 + smooth(24, 70, a) * 24 * ridged(s / 110, a / 90);
  const g = hvCrest(s);
  return g > 0 ? lerp(wall, ry - 0.3 + smooth(28, 46, a) * (5 + (a - 28) * 0.55), g) : wall;
};
const hvVillageR = (s, a, ry) => (a < 30 ? ry - 0.3 : lerp(ry - 0.5, -4, smooth(30, 52, a)));
const hvVillageL = (s, a, ry) => ry - 0.3 + smooth(46, 130, a) * (34 + 20 * ridged(s / 130, a / 90));
const hvLagoonL = (s, a, ry) => {
  if (a < 17) return ry - 0.3;
  if (a < 250) return lerp(ry - 0.6, -3, smooth(17, 26, a));
  return -3 + smooth(250, 290, a) * (ry + 3) + smooth(330, 440, a) * (10 + 16 * ridged(s / 170, a / 130));
};

// rows of glazed earthen jars fermenting fish sauce
function fishJars(b, rnd) {
  for (let i = 0; i < 4; i++) for (let k = 0; k < 6; k++) {
    const x = i * 1.25 - 1.9 + rnd() * 0.1, z = k * 1.2 - 3, s = 0.85 + rnd() * 0.25;
    b.lathe(x, 0, z, [[0.3 * s, 0], [0.52 * s, 0.32 * s], [0.55 * s, 0.6 * s], [0.4 * s, 0.9 * s], [0.34 * s, 0.98 * s]], pick(rnd, ['paint#6a3a1e', 'paint#7a4a28', 'paint#58301c']), { seg: 12 });
    b.cyl(x, 0.96 * s, z, 0.4 * s, 0.4 * s, 0.05, rnd() < 0.5 ? 'wood#8a6c48' : 'metal#8c9296', { seg: 12 });
    if (rnd() < 0.3) b.cyl(x, 1.0 * s, z, 0.06, 0.1, 0.16, 'stone#8c8474', { seg: 7 });
  }
}
// concrete posts painted white with red caps along the drop
function guardPosts(b) {
  for (let z = -10; z < 10; z += 2.5) b.box(-0.14, -0.4, z, 0.14, 0.72, z + 0.42, 'paint#eeeae0').box(-0.15, 0.5, z - 0.01, 0.15, 0.73, z + 0.43, 'paint#c8281c');
}
function railBed(b) {
  b.box(-2.0, -0.9, -10, 2.0, 0, 10, 'rubble#8c8478');
  for (let z = -10; z < 10; z += 0.9) b.box(-1.25, 0, z, 1.25, 0.14, z + 0.3, 'concrete#a8a49a');
  for (const x of [-0.72, 0.72]) b.beam(V(x, 0.22, -10), V(x, 0.22, 10), 0.1, 'metal#8a7c70');
}
// a diesel locomotive and coach of the north–south line (plain livery, no lettering)
function dieselLoco(b) {
  for (const z of [-4.6, -3.0, 3.0, 4.6]) for (const x of [-0.75, 0.75]) b.mesh(new THREE.CylinderGeometry(0.48, 0.48, 0.14, 14).rotateZ(Math.PI / 2), 'metal#1c1e22', new THREE.Matrix4().makeTranslation(x, 0.5, z));
  b.box(-1.4, 0.85, -6.4, 1.4, 1.25, 6.4, 'metal#2a2c30', { bottom: true });
  b.box(-1.3, 1.25, -5.2, 1.3, 3.3, 3.4, 'paint#b8281c').box(-1.32, 1.9, -5.2, 1.32, 2.35, 3.4, 'paint#f0ece0');
  b.box(-1.4, 1.25, 3.4, 1.4, 3.85, 5.9, 'paint#b8281c').box(-1.42, 1.9, 3.38, 1.42, 2.35, 5.92, 'paint#f0ece0');
  for (const s of [-1, 1]) b.quad(V(s * 1.42, 2.6, 4.0 + (s > 0 ? 1.5 : 0)), V(s * 1.42, 2.6, 4.0 + (s > 0 ? 0 : 1.5)), V(s * 1.42, 3.45, 4.0 + (s > 0 ? 0 : 1.5)), V(s * 1.42, 3.45, 4.0 + (s > 0 ? 1.5 : 0)), 'window');
  b.quad(V(-1.1, 2.6, 5.92), V(1.1, 2.6, 5.92), V(1.1, 3.5, 5.92), V(-1.1, 3.5, 5.92), 'window');
  for (let z = -4.6; z < 3; z += 0.45) for (const s of [-1, 1]) b.box(s * 1.33 - 0.02, 2.55, z, s * 1.33 + 0.02, 3.05, z + 0.18, 'metal#3a2020');
  for (const x of [-0.8, 0.8]) blob(b, x, 1.6, 6.0, 0.16, 0.16, 0.08, { l: 'paint', c: '#fff0b0', glow: 2.6 });
}
function dieselCoach(b) {
  for (const z of [-5.6, -4.2, 4.2, 5.6]) for (const x of [-0.75, 0.75]) b.mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.12, 14).rotateZ(Math.PI / 2), 'metal#1c1e22', new THREE.Matrix4().makeTranslation(x, 0.45, z));
  b.box(-1.38, 0.8, -7.2, 1.38, 1.05, 7.2, 'metal#2a2c30', { bottom: true });
  b.box(-1.42, 1.05, -7, 1.42, 3.45, 7, 'paint#e8e6e0').box(-1.44, 1.05, -7.02, 1.44, 1.9, 7.02, 'paint#1f4c8c').box(-1.445, 1.9, -7.025, 1.445, 2.05, 7.025, 'paint#c82c20');
  for (let z = -6.4; z < 6; z += 1.3) for (const s of [-1, 1]) b.quad(V(s * 1.45, 2.2, z + (s > 0 ? 0.95 : 0)), V(s * 1.45, 2.2, z + (s > 0 ? 0 : 0.95)), V(s * 1.45, 3.0, z + (s > 0 ? 0 : 0.95)), V(s * 1.45, 3.0, z + (s > 0 ? 0.95 : 0)), 'window');
  b.quad(V(-1.3, 3.45, 7), V(0, 3.9, 7), V(0, 3.9, -7), V(-1.3, 3.45, -7), 'metal#9ca0a4').quad(V(0, 3.9, 7), V(1.3, 3.45, 7), V(1.3, 3.45, -7), V(0, 3.9, -7), 'metal#9ca0a4');
}
// Hải Vân Quan: the brick gate of the Nguyễn dynasty on the crest, with its carved plaque
function hvGate(b, plaque) {
  const brick = 'brick#a25a3a', stone = 'stone#9c968a';
  b.box(-10, -3, -3.6, 10, 0.4, 3.6, stone);
  for (const s of [-1, 1]) {
    b.box(s > 0 ? 2.0 : -8, 0.4, -3, s > 0 ? 8 : -2.0, 6.4, 3, brick);
    // weathered stone courses and moss
    b.box(s > 0 ? 1.9 : -8.1, 0.4, -3.1, s > 0 ? 8.1 : -1.9, 1.2, 3.1, stone);
    for (let i = 0; i < 22; i++) blob(b, s * (2.4 + (i % 7) * 0.8), 1.4 + (i % 5) * 1.05, 3.02, 0.28, 0.16, 0.04, i % 2 ? 'leaf#4a6428' : 'leaf#627c30');
  }
  // the arched passage
  for (let i = 0; i < 12; i++) {
    const a = Math.PI * i / 12, c = Math.PI * (i + 1) / 12, R = 2.0, y0 = 2.6;
    for (const z of [3.02, -3.02]) {
      const q = [V(Math.cos(a) * R, y0 + Math.sin(a) * R, z), V(Math.cos(a) * (R + 0.55), y0 + Math.sin(a) * (R + 0.55), z), V(Math.cos(c) * (R + 0.55), y0 + Math.sin(c) * (R + 0.55), z), V(Math.cos(c) * R, y0 + Math.sin(c) * R, z)];
      b.quad(...(z > 0 ? q : [q[3], q[2], q[1], q[0]]), i % 2 ? 'stone#c8c0ac' : 'stone#b4ac98');
      const up = [V(Math.cos(a) * (R + 0.55), y0 + Math.sin(a) * (R + 0.55), z), V(Math.cos(a) * (R + 0.55), 6.4, z), V(Math.cos(c) * (R + 0.55), 6.4, z), V(Math.cos(c) * (R + 0.55), y0 + Math.sin(c) * (R + 0.55), z)];
      b.quad(...(z > 0 ? [up[3], up[2], up[1], up[0]] : up), brick);
    }
    b.quad(V(Math.cos(a) * R, y0 + Math.sin(a) * R, -3), V(Math.cos(a) * R, y0 + Math.sin(a) * R, 3), V(Math.cos(c) * R, y0 + Math.sin(c) * R, 3), V(Math.cos(c) * R, y0 + Math.sin(c) * R, -3), 'brick#7c4430', { double: true });
  }
  for (const s of [-1, 1]) b.quad(V(s * 2.0, 0.4, s * 3), V(s * 2.0, 0.4, -s * 3), V(s * 2.0, 2.6, -s * 3), V(s * 2.0, 2.6, s * 3), 'brick#7c4430', { double: true });
  // cornice, parapet and the plaque above the arch
  b.box(-8.4, 6.4, -3.4, 8.4, 6.9, 3.4, stone);
  for (let x = -8; x < 8; x += 1.5) for (const z of [-3.2, 2.7]) b.box(x, 6.9, z, x + 0.9, 7.7, z + 0.5, brick);
  b.box(-3.4, 4.95, 3.0, 3.4, 6.25, 3.2, 'stone#d8d2c0');
  b.sign(plaque, 0, 5.6, 3.24, { width: 6.4 });
  // the low rampart running off along the ridge
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) b.box(s * (8 + i * 2.2) - 1.1, -3, -1, s * (8 + i * 2.2) + 1.1, 3.2 - i * 0.45, 1, i % 2 ? stone : 'rubble#8c867a');
}
// old hexagonal blockhouse left from the wars
function bunker(b) {
  b.cyl(0, -1, 0, 3.0, 2.9, 3.4, 'concrete#8c8a80', { seg: 6 });
  b.cyl(0, 2.4, 0, 3.35, 3.2, 0.55, 'concrete#7c7a72', { seg: 6 });
  for (let i = 0; i < 6; i++) b.at(0, 0, 0, i * Math.PI / 3 + Math.PI / 6, () => b.box(-0.9, 1.35, 2.5, 0.9, 1.75, 2.62, 'paint#14120e'));
  b.box(-0.6, -0.3, 2.4, 0.6, 1.2, 2.66, 'paint#1a1612');
  for (let i = 0; i < 30; i++) { const a = i * 2.4; blob(b, Math.cos(a) * 2.95, (i % 7) * 0.3, Math.sin(a) * 2.95, 0.3, 0.2, 0.3, 'leaf#4c6828'); }
}
// little roadside shrine where drivers light incense before the pass
function shrine(b) {
  b.box(-1.2, -0.6, -1, 1.2, 0.5, 1, 'stone#a8a294');
  b.box(-0.85, 0.5, -0.7, 0.85, 1.9, 0.5, 'plaster#e8c874', { top: false });
  b.opening(-0.45, 0.6, 0.45, 1.65, 0.52, 'paint#7a1c10', { wall: 'plaster#e8c874', frame: 'paint#c8382c', depth: 0.15, sill: false });
  b.hip(0, 1.9, -0.1, 1.9, 1.4, 0.75, 'tile#b0482c', { over: 0.35, lift: 0.25, sag: 0.15 });
  b.lathe(0, 0.5, 0.78, [[0.12, 0], [0.22, 0.18], [0.2, 0.3]], 'metal#c8a040', { seg: 9 });
  for (let i = -2; i <= 2; i++) { b.beam(V(i * 0.04, 0.75, 0.78), V(i * 0.07, 1.25, 0.8), 0.01, 'wood#8a2a18'); blob(b, i * 0.07, 1.27, 0.8, 0.014, 0.02, 0.014, { l: 'paint', c: '#ff6a20', glow: 2.5 }); }
}
function tourers(b, rnd) {
  for (let i = 0; i < 4; i++) scooter(b, { x: i * 1.1 - 1.6, ry: rnd() * 0.3 - 0.15, paint: pick(rnd, BODIES), cargo: i % 2 === 0 });
  for (let i = 0; i < 5; i++) person(b, { x: range(rnd, -2, 2), z: range(rnd, 1.1, 2.4), ry: rnd() * 6, pose: rnd() < 0.3 ? 'squat' : 'stand', top: pick(rnd, ['#d8382c', '#2c6c9c', '#e8a018', '#3c5c3c', '#44444c']), hat: rnd() < 0.5 ? 'helmet' : 'none', helmet: pick(rnd, HELMETS), skin: pick(rnd, SKIN), long: rnd() < 0.4 });
}

function hvInit(assets, kit) {
  const t = toolbox(assets, kit, 610);
  const { parts, leafMat } = t;
  const flag = flagSign(kit);
  const sg = signSet(kit, [
    ['NƯỚC MẮM NAM Ô', '#7a2a14', '#ffe9a0'], ['CÀ PHÊ ĐỈNH ĐÈO', '#4a2e1c', '#f4e8c0'], ['QUÀ LƯU NIỆM', '#1f5c5c'], ['HẢI SẢN LĂNG CÔ', '#1f5c9c'], ['HÀU SỮA NƯỚNG', '#b8481c', '#fff0c0'], ['GỎI CÁ NAM Ô', '#1f6c3c'], ['TẠP HOÁ', '#b81c1c', '#ffe070'],
  ]);
  const plaque = kit.sign({ w: 6.4, h: 1.05, lines: [{ t: '關雄一第下天', size: 0.72, font: kit.fonts.serif }], bg: '#c8c2b0', fg: '#241c14', border: '#5c5446', lit: 0 });
  const board = kit.sign({ w: 3.6, h: 1.4, lines: [{ t: 'HẢI VÂN QUAN', size: 0.46, font: kit.fonts.serif }, { t: 'Đỉnh đèo Hải Vân · cao khoảng 500 m', size: 0.22 }, { t: 'Thiên hạ đệ nhất hùng quan', size: 0.2, weight: 500 }], bg: '#2c4c34', fg: '#f4ecd0', border: '#f4ecd0', lit: 0.25 });

  t.leaves('hv_forest', (s) => { const r = rng(611); for (let i = 0; i < 5; i++) bush(s, r, { r: 3.2, h: 4.8, n: 12, size: 3.0, x: r() * 13 - 6.5, z: r() * 13 - 6.5, colours: ['#2e4c20', '#3c5e26', '#4e702c', '#62842e'] }); });
  t.leaves('hv_bush', (s) => bush(s, rng(612), { r: 1.3, h: 1.4, n: 20, colours: ['#3c6020', '#507826', '#688c2e'] }), true);
  t.tree('hv_tree', (b, s) => broadleaf(b, s, rng(613), { h: 6.5, crown: 3.1, flat: 0.66, cards: 50, colours: ['#3c6024', '#507428', '#688a2e'] }), farCrown(kit, leafMat, ['#46702a', '#5a822e'], 4.4, 2.8));
  t.tree('hv_casu', (b, s) => casuarina(b, s, rng(614)), (b, s) => casuarina(b, s, rng(614), { lite: true }));
  t.tree('hv_coco', (b, s) => coconut(b, s, rng(615)), (b, s) => coconut(b, s, rng(615), { lite: true }));
  t.tree('hv_banana', (b, s) => banana(b, s, rng(616)));
  t.tuft('hv_grass', LEAF.grass, ['#7c9440', '#a8a858', '#5c7c30'], { n: 3, spread: 0.9, w: 0.9, h: 0.6 });
  t.tuft('hv_lau', LEAF.grass, ['#c8c098', '#e0d8b8', '#8c9448'], { n: 4, spread: 0.7, w: 1.0, h: 1.4 });
  t.stone('hv_rock', (s, r) => { boulder(s, r, 0, 0.7, 0, 1.8, 1.4, 1.5, '#7c746a', 0.45); boulder(s, r, 1.6, 0.3, 0.7, 1.0, 0.8, 0.9, '#948a7c', 0.3); });
  t.stone('hv_cliff', (s, r) => { for (let i = 0; i < 11; i++) boulder(s, r, r() * 4 - 2, r() * 3.6 - 1, r() * 14 - 7, 0.8 + r() * 1.3, 0.7 + r() * 1.3, 1 + r() * 1.5, pick(r, ['#a89e8c', '#bab09a', '#928a78']), 0.72); });
  t.stone('hv_searock', (s, r) => { for (let i = 0; i < 9; i++) boulder(s, r, r() * 12 - 6, r() * 1.4, r() * 12 - 6, 1.2 + r() * 2.2, 0.9 + r() * 1.6, 1.2 + r() * 2, pick(r, ['#827a6c', '#9a9080']), 0.1); });
  t.make('hv_surf', (b) => { const r = rng(617); for (let i = 0; i < 40; i++) { const z = i - 20, x = Math.sin(i * 0.6) * 1.2 + r() * 0.8, w = 0.6 + r() * 1.6; b.quad(V(x - w, 0, z), V(x + w * 0.4, 0, z + 1.2), V(x + w, 0.02, z - 0.1), V(x - w * 0.2, 0.02, z - 1), 'paint#f4f8f8'); } });
  t.make('hv_jars', (b) => fishJars(b, rng(618)));
  t.make('hv_posts', guardPosts);
  t.make('hv_rail', railBed);
  parts.hv_rail.castShadow = false;
  t.make('hv_loco', dieselLoco);
  t.make('hv_coach', dieselCoach);
  t.make('hv_gate', (b) => hvGate(b, plaque));
  t.make('hv_board', (b) => { for (const x of [-1.5, 1.5]) b.cyl(x, -0.3, 0, 0.07, 0.07, 2.6, 'wood#5a4028', { seg: 7 }); b.sign(board, 0, 1.9, 0.02, { width: 3.6, back: true, edge: 'wood#3a2814' }); });
  t.make('hv_bunker', bunker);
  t.make('hv_shrine', shrine);
  for (let v = 0; v < 2; v++) t.make(`hv_tour${v}`, (b) => tourers(b, rng(620 + v)));
  for (let v = 0; v < 3; v++) t.make(`hv_stall${v}`, (b) => marketStall(b, sg[[1, 2, 1][v]], rng(622 + v), v));
  t.make('hv_eat', (b) => eatery(b, rng(626)));
  for (let v = 0; v < 2; v++) t.make(`hv_thung${v}`, (b) => thung(b, rng(627 + v)));
  for (let v = 0; v < 2; v++) t.make(`hv_boat${v}`, (b) => bluBoat(b, flag, rng(629 + v)));
  for (let v = 0; v < 3; v++) {
    const o = { w: [4.6, 5.2, 4.2][v], floors: [2, 2, 3][v], colour: PASTEL[[4, 1, 7][v]], sign: sg[[0, 5, 6][v]], roof: 'tile', d: 7 };
    t.lod(`hv_house${v}`, (b) => tubeHouse(b, rng(631 + v), o), (b) => tubeFar(b, o));
    const n = { ...o, sign: sg[[3, 4, 1][v]] };
    t.lod(`hv_langco${v}`, (b) => tubeHouse(b, rng(641 + v), n), (b) => tubeFar(b, n));
  }
  for (let v = 0; v < 2; v++) t.make(`hv_raft${v}`, (b) => raftHouse(b, v, rng(635 + v)));
  t.make('hv_pen', fishPen);
  t.make('hv_deck', (b) => {
    b.box(-4, -0.25, -2.4, 4, 0, 2.4, 'concrete#b8b4a8');
    for (const x of [-3.6, 0, 3.6]) b.beam(V(x, -0.2, 2.2), V(x, -9, -2), 0.4, 'concrete#8c8a82');
    for (const [a, c] of [[V(-4, 0, 2.4), V(4, 0, 2.4)], [V(-4, 0, -2.4), V(-4, 0, 2.4)], [V(4, 0, -2.4), V(4, 0, 2.4)]]) b.railing(a, c, 1.05, 'metal#e8e4d8', { gap: 0.8, post: 0.09 });
    const r = rng(640);
    for (let i = 0; i < 6; i++) person(b, { x: r() * 6.6 - 3.3, z: r() * 2 - 0.2, ry: r() * 0.8 - 0.4, pose: r() < 0.2 ? 'squat' : 'stand', top: pick(r, SHIRTS), hat: r() < 0.3 ? 'non' : 'cap', helmet: pick(r, HELMETS), long: r() < 0.5, skin: pick(r, SKIN) });
    flagPole(b, flag, 4.5);
  });
  const falls = kit.own(fallsTexture());
  const fallsMat = kit.own(new THREE.MeshStandardMaterial({ map: falls, transparent: true, depthWrite: false, roughness: 0.4, emissive: '#8c9cb0', emissiveIntensity: 0.3, side: THREE.DoubleSide }));
  const mist = mistMaterial(0.66);
  kit.own(mist); kit.own(mist.userData.tex);

  const populate = (f) => {
    const r = f.rnd;
    for (let s = f.s0; s < f.s0 + f.length; s += 1) {
      const seg = f.segmentAt(s), id = seg.id, edge = f.half + seg.pavement;
      const climb = id === 'leo' || id === 'vach' || id === 'dinh' || id === 'xuong';
      if (climb) {
        if (s % 20 === 10) f.put('hv_posts', s, f.half + 2.0, { y: f.roadY(s) - 0.12, rot: f.heading(s) });
        if (s % 20 === 4) f.put('hv_rail', s, 29, { y: HV_RAIL(s) - 0.3, rot: f.heading(s) });
        if (s % 17 === 5 && r() < 0.42 && !hvCrest(s)) f.put('hv_cliff', s, -(11.5 + r() * 3), { y: f.roadY(s) - 0.6, rot: r() * 6, scale: 0.5 + r() * 0.45 });
        if (s % 13 === 2 && r() < 0.6) f.put('hv_searock', s, 50 + HV_RAIL(s) * 1.1 + r() * 8, { y: -0.6, rot: r() * 6, scale: 0.6 + r() * 0.9 });
        if (s % 40 === 20) f.put('hv_surf', s, 55 + HV_RAIL(s) * 1.1, { y: f.level + 0.07, rot: f.heading(s) });
      }
      if (id === 'namo' || id === 'langco') {
        if (s % 40 === 20) f.put('hv_surf', s, 45.5 + 2 * Math.sin(s / 30), { y: f.level + 0.07, rot: f.heading(s) });
        if (s % 7 === 3) for (const side of id === 'namo' ? [-1] : [1]) {
          const d = side * (edge + 6);
          if (r() < 0.75 && f.free(s, d, 3)) { f.put(`${id === 'namo' ? 'hv_house' : 'hv_langco'}${(r() * 3) | 0}`, s, d, { face: 'road', y: f.roadY(s) - 0.05 }); f.reserve(s - 3.5, s + 3.5, d - 5, d + 5); }
        }
        if (s % 90 === 44) f.put(`hv_boat${(r() * 2) | 0}`, s, 70 + r() * 80, { y: f.level - 0.2, rot: r() * TAU });
        if (s % 14 === 7 && r() < 0.5) { const d = 33 + r() * 9; f.put(`hv_thung${(r() * 2) | 0}`, s, d, { y: f.groundY(s, d) - 0.03, rot: r() * 6 }); }
      }
      if (id === 'langco' && s % 6 === 2) { const d = -(262 + r() * 90); f.put('hv_forest', s, d, { y: f.groundY(s, d) - 1.2, rot: r() * TAU, scale: 0.8 + r() * 0.8 }); }
      if (id === 'langco' && s % 18 === 6 && r() < 0.6) f.put('hv_pen', s, -(46 + r() * 130), { y: f.level - 0.15, rot: r() * 0.5 });
      // the forest on the mountain wall
      if (climb && s % 3 === 0) { const d = -(19 + r() * r() * 120); if (f.free(s, d, 2)) f.put('hv_forest', s, d, { y: f.groundY(s, d) - 1.6, rot: r() * TAU, scale: 0.7 + r() * 0.8 }); }
    }
  };

  const waterfall = (f, s, d, height, width) => {
    const y = f.roadY(s) - 0.5;
    f.put('hv_cliff', s, d - 3, { y: y - 0.5, scale: 1.8 });
    f.put('hv_cliff', s + 4, d - 4.5, { y: y + 5, scale: 1.3, rot: 2 });
    const geo = f.own(new THREE.PlaneGeometry(width, height, 1, 8)), uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) * 2);
    const sheet = f.add(new THREE.Mesh(geo, fallsMat), s, d + 1.8, { y: y + height / 2 });
    sheet.rotation.y = f.facing(s, -1);
    const spray = cloudBank(f, mist, [0, 1, 2, 3].map((i) => ({ s: s + i - 1.5, d: d + 3, y: y + 0.8 + (i % 2), w: 3.6, h: 2 })));
    return { update: (q) => { falls.offset.y = (q.t * 0.55) % 1; spray.update(q); } };
  };
  const clouds = (f, seed, span, side, lo, hi, n = 20) => {
    const r = rng(seed), puffs = Array.from({ length: n }, () => ({ s: f.at - 60 + r() * span, d: side(r), y: f.roadY(f.at) + lo + r() * (hi - lo), w: 28 + r() * 46, h: 7 + r() * 9 }));
    return { update: cloudBank(f, mist, puffs).update };
  };

  const events = {
    nuocmam(f) { for (let i = 0; i < 7; i++) f.put('hv_jars', f.at + i * 9, f.half + 6.4 + (i % 2) * 3.4, { y: f.roadY(f.at + i * 9) - 0.05, rot: f.heading(f.at) }); f.put('hv_stall0', f.at + 16, f.half + 3.2, { y: f.roadY(f.at + 16), rot: f.heading(f.at) - Math.PI / 2 }); f.reserve(f.at - 8, f.at + 66, 5, 16); },
    namoreef(f) {
      for (let i = 0; i < 8; i++) f.put('hv_searock', f.at + i * 9 + f.rnd() * 4, 46 + f.rnd() * 9, { y: f.level - 0.5, rot: f.rnd() * 6 });
      for (let i = 0; i < 6; i++) { const s = f.at + i * 10; f.put(`hv_thung${i % 2}`, s, 36 + (i % 3) * 3, { y: f.groundY(s, 36 + (i % 3) * 3), rot: i }); }
      for (let i = 0; i < 4; i++) f.put(`hv_boat${i % 2}`, f.at + i * 17, 62 + (i % 2) * 18, { y: f.level - 0.2, rot: f.heading(f.at) + Math.PI / 2 + i * 0.3 });
    },
    train(f) {
      const d = 29;
      const cars = [['hv_loco', 0], ['hv_coach', -14.6], ['hv_coach', -29.6], ['hv_coach', -44.6], ['hv_coach', -59.6]].map(([p, off]) => ({ off, m: mover(f, parts[p], f.at + off, d, HV_RAIL(f.at), 0) }));
      const dir = f.params?.dir || 1;
      return {
        update: (q) => {
          // the train keeps pace with the traveller for a while, so it is seen rounding the bends
          const lead = f.at + dir * ((q.s - f.at) * 0.3 + 20);
          cars.forEach((c) => {
            const at = lead + dir * c.off;
            c.m.position.set(f.roadX(at) + d, HV_RAIL(at) - 0.05, -(at - f.zero));
            c.m.rotation.set(Math.atan2(HV_RAIL(at + 4) - HV_RAIL(at - 4), 8) * dir, f.heading(at) + (dir > 0 ? Math.PI : 0), 0, 'YXZ');
          });
        },
      };
    },
    suoi(f) { f.reserve(f.at - 6, f.at + 24, -20, -6); return waterfall(f, f.at + 8, -13.5, 9, 2.8); },
    vongcanh(f) { f.put('hv_deck', f.at, f.half + 5.2, { y: f.roadY(f.at) - 0.12, rot: f.heading(f.at) - Math.PI / 2 }); f.put('hv_tour0', f.at + 13, f.half + 1.2, { y: f.roadY(f.at + 13) - 0.05, rot: f.heading(f.at) + 1.4, scale: 0.9 }); f.reserve(f.at - 8, f.at + 18, 4, 14); },
    phuot(f) { for (let i = 0; i < 2; i++) f.put(`hv_tour${i}`, f.at + i * 13, f.half + 1.5, { y: f.roadY(f.at + i * 13) - 0.05, rot: f.heading(f.at) + Math.PI / 2 }); },
    may(f) { return clouds(f, 650 + Math.round(f.at), 240, (r) => (r() < 0.65 ? 40 + r() * 130 : -(30 + r() * 80)), -14, 14, 24); },
    maydinh(f) { return clouds(f, 660, 420, (r) => (r() < 0.5 ? 24 + r() * 90 : -(20 + r() * 70)), -6, 22, 34); },
    caphe(f) { for (let i = 0; i < 3; i++) f.put(i === 1 ? 'hv_stall2' : 'hv_eat', f.at + i * 7, -(f.half + 2.8), { face: 'road', y: f.roadY(f.at + i * 7) + 0.02 }); f.reserve(f.at - 6, f.at + 22, -10, -5); },
    bunker(f) { f.put('hv_bunker', f.at, -(f.half + 7), { y: f.roadY(f.at) - 0.2, rot: 0.4 }); f.put('hv_bunker', f.at + 34, f.half + 7.5, { y: f.roadY(f.at + 34) - 1.0, rot: -0.3, scale: 0.85 }); f.reserve(f.at - 6, f.at + 6, -16, -5); f.reserve(f.at + 28, f.at + 40, 5, 14); },
    haivanquan(f) {
      // the gate stands on the crest just above the road, its plaque towards the Đà Nẵng side
      const s = f.at + 26, y = f.roadY(s);
      f.put('hv_gate', s, -(f.half + 13), { y: y + 0.2, rot: f.heading(s) + 0.62, scale: 1.15 });
      f.put('hv_board', s - 24, -(f.half + 3.4), { y: y - 0.05, rot: f.heading(s) + 0.5 });
      for (let i = 0; i < 7; i++) f.build((b) => person(b, { pose: i % 3 ? 'stand' : 'walk', top: SHIRTS[(i * 3) % SHIRTS.length], hat: i % 2 ? 'cap' : 'non', helmet: HELMETS[i], long: i % 2 === 0, skin: SKIN[i % 4] }), s - 10 + i * 2.8, -(f.half + 4 + (i % 3)), { y: y - 0.05, rot: Math.PI + (i - 3) * 0.3 });
      f.reserve(s - 30, s + 26, -38, -4);
    },
    hangrong(f) { for (let i = 0; i < 4; i++) f.put(`hv_stall${i % 3}`, f.at + i * 6, f.half + 3.4, { y: f.roadY(f.at + i * 6) - 0.02, rot: f.heading(f.at) - Math.PI / 2 }); f.put('hv_tour1', f.at + 28, -(f.half + 1.5), { y: f.roadY(f.at + 28) - 0.05, rot: f.heading(f.at) + Math.PI / 2 }); f.reserve(f.at - 6, f.at + 26, 4, 9); },
    mieu(f) { f.put('hv_shrine', f.at, -(f.half + 2.6), { face: 'road', y: f.roadY(f.at) - 0.05 }); f.put('hv_tree', f.at + 7, -(f.half + 6), { y: f.roadY(f.at + 7) - 0.3, scale: 1.1 }); f.reserve(f.at - 6, f.at + 10, -11, -4); },
    lau(f) { for (let i = 0; i < 70; i++) { const s = f.at + i * 1.5 + f.rnd(), d = (i % 2 ? -1 : 1) * (f.half + 1.8 + f.rnd() * 3); f.put('hv_lau', s, d, { y: f.groundY(s, d) - 0.1, rot: f.rnd() * 6, scale: 0.8 + f.rnd() * 0.6 }); } },
    nuoihau(f) {
      // the oyster stakes and raft houses of Lập An lagoon
      for (let i = 0; i < 40; i++) { const s = f.at + (i % 10) * 6, d = -(27 + Math.floor(i / 10) * 7); f.put('hv_pen', s, d, { y: f.level - 0.25, rot: 0.05 * i }); }
      for (let i = 0; i < 4; i++) f.put(`hv_raft${i % 2}`, f.at + i * 26, -(56 + (i % 2) * 20), { y: f.level - 0.1, rot: f.heading(f.at) + i });
      for (let i = 0; i < 5; i++) f.build((b) => { thung(b, rng(670 + i)); person(b, { y: 0.1, pose: 'sit', top: '#4a5c7c', hat: 'non', skin: SKIN[3] }); }, f.at + 6 + i * 13, -(22 + (i % 2) * 9), { y: f.level - 0.12, rot: i * 2 });
    },
    hau(f) { for (let i = 0; i < 4; i++) f.put('hv_eat', f.at + i * 6.5, f.half + 3, { face: 'road', y: f.roadY(f.at + i * 6.5) + 0.02 }); f.put('hv_langco1', f.at + 30, f.half + 9, { face: 'road', y: f.roadY(f.at + 30) }); },
  };

  return {
    parts, populate, events,
    backdrop(b) {
      // the Bạch Mã range running down into the sea: inland to the left, headlands ahead
      const land = (th) => smooth(0.45, -0.15, Math.cos(th));
      b.range({ r0: 780, r1: 1300, na: 900, nr: 34, height: (x, z, th, t) => { const m = land(th); return m < 0.03 ? 0 : b.crest(t, x, z) * b.sunGap(th, 0.4) * m * (80 + 210 * b.ridged(x / 360, z / 360)); } },
        { rock: '#445044', veg: '#2a4a2a', vegLine: 700, vegAmt: 1, haze: 0.33, bump: 0.95, mist: 1 }, -20);
      b.range({ r0: 1700, r1: 2600, na: 720, nr: 26, height: (x, z, th, t) => { const m = land(th) + Math.exp(-((b.angle(th, -68 * b.DEG) / 0.2) ** 2)) * 0.9; return m < 0.03 ? 0 : b.crest(t, x, z) * b.sunGap(th, 0.4) * m * (90 + 260 * b.ridged(x / 640 + 5, z / 640)); } },
        { rock: '#546272', veg: '#36505a', vegLine: 480, vegAmt: 0.75, haze: 0.6, bump: 0.7, mist: 0.7 }, -28);
      // far back across the bay, the towers of Đà Nẵng and Sơn Trà
      b.range({ r0: 2400, r1: 3000, na: 720, nr: 14, height: (x, z, th, t) => { const m = Math.exp(-((b.angle(th, 62 * b.DEG) / 0.3) ** 2)); return m < 0.03 ? 0 : b.crest(t, x, z) * m * (110 + 60 * b.ridged(x / 500, z / 500)); } },
        { rock: '#66788c', veg: '#4c6470', vegLine: 500, vegAmt: 0.5, haze: 0.78 }, -34);
    },
  };
}

const HV_GROUND = { verge: ['soil', [0.82, 0.7, 0.56]], land: ['meadow', [0.62, 0.84, 0.42]], shore: ['sand', [0.96, 0.9, 0.74]], rock: { above: 14, tint: [0.52, 0.56, 0.42] } };

const HAIVAN = {
  id: 'vn-haivan',
  country: 'Việt Nam', name: 'Đèo Hải Vân', flag: '🇻🇳', continent: 'asia', leftHand: false,
  blurb: 'Đèo mây bên biển: đường ray ven núi, Hải Vân Quan cổ kính và đầm Lăng Cô',
  kind: ['mountain', 'coast', 'road'],
  season: 'spring',
  road: { lanes: 2, laneWidth: 3.3, shoulder: 0.5, surface: 'asphalt', bend: 1.5, height: HV_H, markings: { centre: 'solid-yellow', edge: 'white' } },
  water: { level: 0, color: '#136c84', mix: 0.75, waves: 0.55 },
  times: { dawn: 4, day: 4, sunset: 3, night: 0.5 },
  weather: { clear: 6, overcast: 3, rain: 1, storm: 0.2, snow: 0, fog: 1.5 },
  air: { tint: '#b8d0e4', mix: 0.14, near: 220, far: 2200 },
  life: ['gulls'],
  traffic: { density: 0.25, mix: { scooter: 6, moto: 5, suv: 1, minivan: 1, pickup: 0.6, boxtruck: 0.8, bus: 0.5 }, local: [] },
  people: { density: 0.35, dress: ['áo gió', 'mũ bảo hiểm', 'nón lá', 'áo khoác'], activities: ['phượt xe máy', 'chụp ảnh', 'bán cà phê', 'kéo thúng', 'làm nước mắm'] },
  signs: { style: 'vienna', lang: 'vi', name: 'ĐÈO HẢI VÂN', alt: 'Lăng Cô' },
  authentic: {
    nuocmam: 'Chum nước mắm của làng nghề Nam Ô dưới chân đèo',
    namoreef: 'Ghềnh đá và thuyền thúng Nam Ô',
    train: 'Đường sắt Bắc Nam chạy men sườn đèo Hải Vân',
    suoi: 'Suối đổ từ dãy Bạch Mã',
    vongcanh: 'Điểm dừng ngắm vịnh Đà Nẵng',
    phuot: 'Phượt thủ đi xe máy qua đèo',
    may: 'Mây vờn sườn núi, gốc của tên Hải Vân',
    maydinh: 'Mây phủ đỉnh đèo',
    caphe: 'Quán cà phê ven đèo',
    bunker: 'Lô cốt cũ còn lại trên đỉnh và sườn đèo',
    haivanquan: 'Di tích Hải Vân Quan thời Nguyễn trên đỉnh đèo, biển đá Thiên hạ đệ nhất hùng quan phía Đà Nẵng',
    hangrong: 'Hàng quán lưu niệm đỉnh đèo',
    mieu: 'Miếu nhỏ tài xế thắp hương cầu bình an trên đèo',
    lau: 'Cỏ lau trắng ven đèo',
    nuoihau: 'Cọc nuôi hàu và nhà bè trên đầm Lập An, Lăng Cô',
    hau: 'Quán hàu và hải sản Lăng Cô',
    birds: 'Chim biển',
  },
  route: {
    length: 5800, limit: 45,
    zones: [{ from: 0, limit: 40 }, { from: 550, limit: 35 }, { from: 5000, limit: 45 }],
    blend: 120,
    segments: [
      { at: 0, id: 'namo', name: 'Làng Nam Ô', terrain: sides(hvVillageL, hvVillageR), ground: HV_GROUND, pavement: 2, verge: 1,
        plants: [
          { kind: 'hv_coco', per100: 8, d: [13, 26], side: 'right', scale: [0.8, 1.1] },
          { kind: 'hv_casu', per100: 7, d: [20, 34], side: 'right', scale: [0.7, 1.0] },
          { kind: 'hv_banana', per100: 5, d: [15, 30], side: 'left', scale: [0.8, 1.1] },
          { kind: 'hv_tree', per100: 10, d: [18, 60], side: 'left', scale: [0.8, 1.1] },
          { kind: 'hv_forest', per100: 14, d: [55, 150], side: 'left', scale: [0.8, 1.4] },
          { kind: 'hv_grass', per100: 60, d: [5, 14], scale: [0.6, 1.0] },
        ] },
      { at: 600, id: 'leo', name: 'Đường lên đèo', terrain: sides(hvCliffL, hvCliffR), ground: HV_GROUND, verge: 0.8,
        plants: [
          { kind: 'hv_tree', per100: 14, d: [7, 18], side: 'left', scale: [0.6, 1.1] },
          { kind: 'hv_bush', per100: 40, d: [4.6, 18], scale: [0.5, 1.2] },
          { kind: 'hv_bush', per100: 22, d: [10, 21], side: 'right', scale: [0.8, 1.5] },
          { kind: 'hv_tree', per100: 5, d: [15, 21], side: 'right', scale: [0.4, 0.7] },
          { kind: 'hv_grass', per100: 90, d: [4.6, 12], scale: [0.6, 1.1] },
          { kind: 'hv_lau', per100: 7, d: [5, 10], scale: [0.6, 1.0] },
        ] },
      { at: 1650, id: 'vach', name: 'Vách đá trên biển', terrain: sides(hvCliffL, hvCliffR), ground: { ...HV_GROUND, rock: { above: 9, tint: [0.6, 0.58, 0.5] } }, verge: 0.6,
        plants: [
          { kind: 'hv_rock', per100: 14, d: [7, 16], side: 'left', scale: [0.7, 1.6] },
          { kind: 'hv_bush', per100: 30, d: [4.6, 14], scale: [0.5, 1.0] },
          { kind: 'hv_bush', per100: 14, d: [10, 21], side: 'right', scale: [0.8, 1.3] },
          { kind: 'hv_lau', per100: 16, d: [4.6, 10], scale: [0.7, 1.2] },
          { kind: 'hv_grass', per100: 80, d: [4.6, 12], scale: [0.6, 1.1] },
          { kind: 'hv_tree', per100: 5, d: [8, 16], side: 'left', scale: [0.5, 0.8] },
        ] },
      { at: 2650, id: 'dinh', name: 'Đỉnh đèo · Hải Vân Quan', terrain: sides(hvCliffL, hvCliffR), ground: HV_GROUND, pavement: 1.6, verge: 1,
        plants: [
          { kind: 'hv_bush', per100: 36, d: [5, 20], scale: [0.5, 1.1] },
          { kind: 'hv_tree', per100: 7, d: [13, 26], side: 'left', scale: [0.5, 0.9] },
          { kind: 'hv_grass', per100: 110, d: [5, 14], scale: [0.7, 1.2] },
        ] },
      { at: 3400, id: 'xuong', name: 'Đổ đèo ra Lăng Cô', terrain: sides(hvCliffL, hvCliffR), ground: HV_GROUND, verge: 0.8,
        plants: [
          { kind: 'hv_tree', per100: 16, d: [7, 18], side: 'left', scale: [0.6, 1.2] },
          { kind: 'hv_bush', per100: 40, d: [4.6, 18], scale: [0.5, 1.2] },
          { kind: 'hv_bush', per100: 20, d: [10, 21], side: 'right', scale: [0.8, 1.5] },
          { kind: 'hv_banana', per100: 3, d: [6, 12], side: 'left', scale: [0.7, 1.0] },
          { kind: 'hv_grass', per100: 80, d: [4.6, 12], scale: [0.6, 1.1] },
        ] },
      { at: 4950, id: 'langco', name: 'Lăng Cô · Đầm Lập An', terrain: sides(hvLagoonL, hvVillageR), ground: HV_GROUND, pavement: 2, verge: 1,
        plants: [
          { kind: 'hv_coco', per100: 12, d: [15, 30], side: 'right', scale: [0.8, 1.15] },
          { kind: 'hv_casu', per100: 10, d: [22, 36], side: 'right', scale: [0.7, 1.0] },
          { kind: 'hv_coco', per100: 6, d: [8, 14], side: 'left', scale: [0.8, 1.1] },
          { kind: 'hv_grass', per100: 60, d: [5, 14], scale: [0.6, 1.0] },
        ] },
    ],
    events: [
      { at: 90, span: 60, kind: 'nuocmam', name: 'Làng nước mắm Nam Ô', clear: [6, 17] },
      { at: 320, span: 60, kind: 'namoreef', name: 'Ghềnh Nam Ô' },
      { at: 600, span: 30, kind: 'mieu', name: 'Miếu chân đèo' },
      { at: 800, span: 90, kind: 'train', name: 'Tàu Bắc Nam', lead: 500, trail: 320 },
      { at: 1060, span: 20, kind: 'suoi', name: 'Suối trên núi', clear: [-24, -5] },
      { at: 1270, span: 20, kind: 'vongcanh', name: 'Ngắm vịnh Đà Nẵng', clear: [4, 12] },
      { at: 1500, span: 30, kind: 'phuot', name: 'Đoàn phượt', clear: [3, 7] },
      { at: 1700, span: 90, kind: 'may', name: 'Mây sườn đèo' },
      { at: 1980, span: 20, kind: 'caphe', name: 'Cà phê ven đèo', clear: [-10, -4] },
      { at: 2180, span: 100, kind: 'lau', name: 'Cỏ lau trắng' },
      { at: 2420, span: 90, kind: 'train', name: 'Tàu qua khúc cua', lead: 500, trail: 320, params: { dir: -1 } },
      { at: 2640, span: 40, kind: 'bunker', name: 'Lô cốt cũ' },
      { at: 2880, span: 40, kind: 'haivanquan', name: 'Hải Vân Quan', lead: 900, trail: 180, clear: [-30, -5] },
      { at: 3060, span: 34, kind: 'hangrong', name: 'Hàng quán đỉnh đèo', clear: [[4, 9], [-7, -3]] },
      { at: 3100, span: 100, kind: 'maydinh', name: 'Biển mây đỉnh đèo', lead: 1000 },
      { at: 3450, span: 30, kind: 'vongcanh', name: 'Nhìn về Lăng Cô', clear: [4, 12] },
      { at: 3660, kind: 'birds', name: 'Chim biển', params: { d: 70, count: 14, height: 4, color: '#e8ecf0', size: 0.6 } },
      { at: 3850, span: 20, kind: 'suoi', name: 'Suối đổ đèo', clear: [-24, -5] },
      { at: 4080, span: 90, kind: 'train', name: 'Tàu xuống Lăng Cô', lead: 500, trail: 320 },
      { at: 4330, span: 100, kind: 'lau', name: 'Lau bên đường' },
      { at: 4560, span: 30, kind: 'phuot', name: 'Phượt thủ nghỉ chân', clear: [3, 7] },
      { at: 4800, span: 90, kind: 'may', name: 'Mây xuống núi' },
      { at: 5080, span: 78, kind: 'nuoihau', name: 'Đầm Lập An nuôi hàu', lead: 900 },
      { at: 5320, span: 34, kind: 'hau', name: 'Quán hàu Lăng Cô', clear: [4, 14] },
      { at: 5500, span: 78, kind: 'nuoihau', name: 'Nhà bè trên đầm' },
    ],
  },
  init: hvInit,
};
