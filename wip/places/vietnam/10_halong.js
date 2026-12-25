
/* =====================================================================================
   HẠ LONG: limestone towers standing in an emerald bay, sail boats, Hòn Gai's fishing port,
   the Bãi Cháy cable bridge and the causeway out among the islands. Summer, flame trees.
   ===================================================================================== */
const HL_H = (s) => 4.4 + 0.25 * Math.sin(s / 170) + 23 * smooth(2800, 3280, s) * (1 - smooth(3620, 4100, s));

// battened fan sail of the bay's traditional-style boats, in the x-y plane, mast at x = 0
function fanSail(b, x, y0, h, w, colour = '#b0622c') {
  const n = 7;
  const edge = (t) => V(x - w * (0.45 + 0.55 * Math.sin(Math.PI * (0.12 + t * 0.74))), y0 + h * t * (1 - 0.06 * t) + (t > 0.9 ? 0.35 : 0), 0);
  const luff = (t) => V(x + w * 0.14 * (1 - t), y0 + h * t * 0.94, 0);
  for (let i = 0; i < n; i++) {
    const t0 = i / n, t1 = (i + 1) / n, tone = `fabric${i % 2 ? colour : '#c2733a'}`;
    const mid = luff((t0 + t1) / 2).lerp(edge((t0 + t1) / 2), 0.55).add(V(0, 0, 0.14));
    const a = luff(t0), c = edge(t0), d = edge(t1), e = luff(t1);
    b.blade(a, c, mid, tone).blade(c, d, mid, tone).blade(d, e, mid, tone).blade(e, a, mid, tone);
    b.beam(luff(t0), edge(t0), 0.07, 'wood#5a3a22');
  }
  b.beam(luff(1), edge(1), 0.12, 'wood#5a3a22');
  b.beam(V(x, y0 - 1.6, 0), V(x, y0 + h + 0.9, 0), 0.22, 'wood#6a4428');
}
// wooden overnight cruiser with three sails, bow towards +x, about 30 m
function sailBoat(b, flag, { sails = true } = {}) {
  b.hull(0, 0.2, 0, 30, 7, 2.3, 'wood#6b3a22', { sheer: 1.9, rim: 'paint#c8962c', stern: 0.62, seg: 18 });
  b.box(-10.5, 1.7, -2.9, 7.5, 2.05, 2.9, 'wood#8a5a34');
  for (const s of [-1, 1]) {
    b.at(-1.5, 2.05, s * 2.7, s > 0 ? 0 : Math.PI, () => b.facade({ x0: -8.4, x1: 8.4, y0: 0, z: 0, floors: 1, fh: 2.5, bays: 9, wall: 'wood#7a4a2a', win: 'window', ww: 0.66, wh: 0.62, frame: 'wood#c89c58', cornice: false }));
  }
  for (const x of [-9.9, 6.9]) b.box(x - 0.08, 2.05, -2.7, x + 0.08, 4.55, 2.7, 'wood#7a4a2a');
  b.box(-10.4, 4.55, -3.1, 7.6, 4.75, 3.1, 'wood#c29a68', { bottom: true });
  for (const s of [-1, 1]) b.railing(V(-10.2, 4.75, s * 2.95), V(7.4, 4.75, s * 2.95), 0.95, 'wood#8a5a34', { gap: 0.55, post: 0.06 });
  // upper saloon and awning
  for (const s of [-1, 1]) b.at(-4, 4.75, s * 1.9, s > 0 ? 0 : Math.PI, () => b.facade({ x0: -4.2, x1: 4.2, y0: 0, z: 0, floors: 1, fh: 2.2, bays: 5, wall: 'wood#8a5630', win: 'window', ww: 0.7, wh: 0.6, frame: 'wood#d0a868', cornice: false }));
  b.hip(-4, 6.95, 0, 8.8, 4.2, 0.55, 'wood#a8743c', { over: 0.45 });
  for (let i = 0; i < 7; i++) b.lathe(2.4 + i * 0.72, 4.75, i % 2 ? 1.4 : -1.4, [[0.26, 0], [0.3, 0.42], [0.1, 0.45]], 'paint#eeeae0', { seg: 7 });
  // bowsprit dragon-neck and stern gallery
  b.beam(V(14.4, 3.6, 0), V(17.6, 5.0, 0), 0.26, 'paint#b8862a').dome(17.8, 4.95, 0, 0.38, 'paint#c23a1e', { seg: 8, steps: 3 });
  b.box(-14.4, 2.1, -2.4, -10.6, 2.35, 2.4, 'wood#8a5a34', { bottom: true });
  b.railing(V(-14.3, 2.35, -2.3), V(-14.3, 2.35, 2.3), 0.9, 'wood#c29a68', { gap: 0.35, post: 0.07 });
  if (sails) { fanSail(b, -9.2, 6.6, 9.5, 5.6); fanSail(b, 1.5, 7.4, 12.5, 7.2); fanSail(b, 10, 4.6, 8, 4.6); }
  else for (const [x, h] of [[-9.2, 11], [1.5, 14], [10, 9]]) b.beam(V(x, 4, 0), V(x, 4 + h, 0), 0.2, 'wood#6a4428');
  b.sign(flag, -14.9, 4.6, 0, { width: 1.5, back: false }).sign(flag, -14.9, 4.6, 0, { width: 1.5, back: false, ry: Math.PI });
  b.beam(V(-14.2, 2.3, 0), V(-14.3, 5.2, 0), 0.08, 'wood#6a4428');
}
// white day-cruiser with three decks
function cruiseShip(b, flag) {
  b.hull(0, 0.1, 0, 36, 8.4, 2.1, 'paint#eceae4', { sheer: 0.9, rim: 'paint#1f4a7a', stern: 0.75, seg: 18, deck: 'wood#b08a60' });
  b.box(-17, 0.25, -3.6, 12, 0.7, 3.6, 'paint#1f3c66');
  const decks = [[-15, 10, 3.6, 2.2], [-13, 7, 3.3, 5.0], [-9, 3, 2.8, 7.8]];
  decks.forEach(([x0, x1, hw, y], i) => {
    for (const s of [-1, 1]) b.at(0, y, s * hw, s > 0 ? 0 : Math.PI, () => b.facade({ x0: s > 0 ? x0 : -x1, x1: s > 0 ? x1 : -x0, y0: 0, z: 0, floors: 1, fh: 2.6, bays: Math.round((x1 - x0) / 2.3), wall: 'paint#f4f2ec', win: 'window', ww: 0.78, wh: 0.66, frame: 'wood#9a6a3a', cornice: false }));
    for (const x of [x0, x1]) b.box(x - 0.08, y, -hw, x + 0.08, y + 2.6, hw, 'paint#f4f2ec');
    b.box(x0 - 1.4, y + 2.6, -hw - 0.55, x1 + 1.6, y + 2.8, hw + 0.55, 'paint#f4f2ec', { bottom: true });
    for (const s of [-1, 1]) b.railing(V(x0 - 1.3, y + 2.8, s * (hw + 0.45)), V(x1 + 1.5, y + 2.8, s * (hw + 0.45)), 0.95, i === 2 ? 'metal#e8e8e4' : 'wood#8a5a34', { gap: 0.6, post: 0.05 });
  });
  b.beam(V(-3, 10.6, 0), V(-3.6, 14, 0), 0.16, 'metal#d0d4d8');
  b.sign(flag, -16.4, 6, 0, { width: 1.8, back: false }).sign(flag, -16.4, 6, 0, { width: 1.8, back: false, ry: Math.PI });
  b.beam(V(-17.2, 2.2, 0), V(-17.5, 6.7, 0), 0.09, 'metal#d0d4d8');
}
// the blue wooden fishing boats of Hòn Gai, with squid lamps strung on a boom
function fishingBoat(b, flag, rnd, { lamps = true } = {}) {
  const hull = pick(rnd, ['#1f63a0', '#2778b0', '#155a8a', '#2a6a7a']);
  b.hull(0, 0.1, 0, 14, 3.9, 1.35, `paint${hull}`, { sheer: 1.35, rim: 'paint#c23a24', stern: 0.55, seg: 14 });
  b.hull(0, -0.05, 0, 13.4, 3.7, 0.55, 'paint#8c2a20', { sheer: 0.9, rim: 'paint#8c2a20', deck: 'paint#8c2a20', stern: 0.55, seg: 10 });
  b.box(-5.4, 1.2, -1.35, -1.8, 3.2, 1.35, 'paint#3f8cb4');
  for (const s of [-1, 1]) for (const x of [-4.6, -3.3]) b.quad(V(x - 0.45 * s, 2.0, s * 1.37), V(x + 0.45 * s, 2.0, s * 1.37), V(x + 0.45 * s, 2.8, s * 1.37), V(x - 0.45 * s, 2.8, s * 1.37), 'window');
  b.gable(-3.6, 3.2, 0, 3.9, 2.9, 0.45, 'metal#3a7ca0', { over: 0.15, ridge: false });
  for (const x of [-1.2, 3.6]) b.beam(V(x, 1.2, 0), V(x, 5.4, 0), 0.1, 'wood#8a6a44');
  b.beam(V(-1.2, 5.2, 0), V(3.6, 4.9, 0), 0.05, 'wood#8a6a44');
  if (lamps) for (let i = 0; i < 9; i++) { const x = -0.9 + i * 0.52; b.beam(V(x, 5.17 - i * 0.035, 0), V(x, 4.95 - i * 0.035, 0), 0.012, 'paint#111'); blob(b, x, 4.88 - i * 0.035, 0, 0.09, 0.13, 0.09, { l: 'paint', c: '#fff2c4', glow: 2.6 }); }
  for (let i = 0; i < 9; i++) { const x = range(rnd, -0.8, 4.2), z = range(rnd, -1.1, 1.1); if (i % 2) b.cyl(x, 1.3, z, 0.3, 0.36, 0.5, pick(rnd, ['paint#2c6cc0', 'paint#c8322a', 'paint#d8d0c0']), { seg: 8 }); else blob(b, x, 1.45, z, 0.5, 0.22, 0.4, pick(rnd, ['fabric#3c6c5a', 'fabric#2a5a8a'])); }
  for (const s of [-1, 1]) for (let x = -3.5; x < 4; x += 2.4) b.mesh(new THREE.TorusGeometry(0.33, 0.1, 5, 10), 'paint#151515', new THREE.Matrix4().makeTranslation(x, 0.9, s * (1.95 - Math.abs(x) * 0.08)));
  b.beam(V(6.6, 2.4, 0), V(7.0, 4.2, 0), 0.06, 'wood#8a6a44');
  b.sign(flag, 7.45, 3.95, 0, { width: 0.85, back: false }).sign(flag, 7.45, 3.95, 0, { width: 0.85, back: false, ry: Math.PI });
  if (rnd() < 0.7) person(b, { x: 0.8, y: 1.15, z: 0.3, ry: rnd() * 6, pose: pick(rnd, ['stand', 'squat']), top: pick(rnd, SHIRTS), hat: 'non', skin: SKIN[3] });
}
// lighter boats for the anchorage further off
function sailFar(b, flag, { sails = true } = {}) {
  b.hull(0, 0.2, 0, 30, 7, 2.3, 'wood#6b3a22', { sheer: 1.9, rim: 'paint#c8962c', stern: 0.62, seg: 7, deck: 'wood#8a5a34' });
  for (const [x0, x1, hw, y0, y1] of [[-9.9, 6.9, 2.7, 2.0, 4.6], [-8.2, 0.2, 1.9, 4.75, 6.95]]) {
    b.box(x0, y0, -hw, x1, y1, hw, 'wood#7a4a2a');
    for (const s of [-1, 1]) b.quad(V(s > 0 ? x0 + 0.4 : x1 - 0.4, y0 + 0.7, s * (hw + 0.03)), V(s > 0 ? x1 - 0.4 : x0 + 0.4, y0 + 0.7, s * (hw + 0.03)), V(s > 0 ? x1 - 0.4 : x0 + 0.4, y0 + 1.9, s * (hw + 0.03)), V(s > 0 ? x0 + 0.4 : x1 - 0.4, y0 + 1.9, s * (hw + 0.03)), 'window');
  }
  for (const [x, y0, h, w] of [[-9.2, 6.6, 9.5, 5.6], [1.5, 7.4, 12.5, 7.2], [10, 4.6, 8, 4.6]]) {
    b.beam(V(x, y0 - 2, 0), V(x, y0 + h, 0), 0.22, 'wood#6a4428');
    if (!sails) continue;
    const a = V(x + w * 0.14, y0, 0), c = V(x - w * 0.6, y0 + h * 0.12, 0), d = V(x - w * 0.95, y0 + h * 0.6, 0), e = V(x - w * 0.5, y0 + h * 0.96, 0), m = V(x, y0 + h * 0.94, 0);
    b.blade(a, c, d, 'fabric#b0622c').blade(a, d, e, 'fabric#c2733a').blade(a, e, m, 'fabric#b0622c');
  }
  b.sign(flag, -14.9, 4.6, 0, { width: 1.5, back: false }).sign(flag, -14.9, 4.6, 0, { width: 1.5, back: false, ry: Math.PI });
}
function cruiseFar(b, flag) {
  b.hull(0, 0.1, 0, 36, 8.4, 2.1, 'paint#eceae4', { sheer: 0.9, rim: 'paint#1f4a7a', stern: 0.75, seg: 7, deck: 'wood#b08a60' });
  for (const [x0, x1, hw, y] of [[-15, 10, 3.6, 2.2], [-13, 7, 3.3, 5.0], [-9, 3, 2.8, 7.8]]) {
    b.box(x0, y, -hw, x1, y + 2.6, hw, 'paint#f4f2ec').box(x0 - 1.4, y + 2.6, -hw - 0.55, x1 + 1.6, y + 2.8, hw + 0.55, 'paint#f4f2ec');
    for (const s of [-1, 1]) b.quad(V(s > 0 ? x0 + 0.5 : x1 - 0.5, y + 0.8, s * (hw + 0.03)), V(s > 0 ? x1 - 0.5 : x0 + 0.5, y + 0.8, s * (hw + 0.03)), V(s > 0 ? x1 - 0.5 : x0 + 0.5, y + 2.1, s * (hw + 0.03)), V(s > 0 ? x0 + 0.5 : x1 - 0.5, y + 2.1, s * (hw + 0.03)), 'window');
  }
  b.sign(flag, -16.4, 6, 0, { width: 1.8, back: false }).sign(flag, -16.4, 6, 0, { width: 1.8, back: false, ry: Math.PI });
}
function fishingFar(b, flag, rnd) {
  const hull = pick(rnd, ['#1f63a0', '#2778b0', '#155a8a', '#2a6a7a']);
  b.hull(0, 0.1, 0, 14, 3.9, 1.35, `paint${hull}`, { sheer: 1.35, rim: 'paint#c23a24', stern: 0.55, seg: 6, deck: 'paint#8c2a20' });
  b.box(-5.4, 1.2, -1.35, -1.8, 3.4, 1.35, 'paint#3f8cb4');
  for (const x of [-1.2, 3.6]) b.beam(V(x, 1.2, 0), V(x, 5.4, 0), 0.12, 'wood#8a6a44');
  b.beam(V(-1.2, 5.1, 0), V(3.6, 4.85, 0), 0.1, { l: 'paint', c: '#fff2c4', glow: 1.6 });
  b.sign(flag, 7.45, 3.95, 0, { width: 0.85, back: false }).sign(flag, 7.45, 3.95, 0, { width: 0.85, back: false, ry: Math.PI });
}
// bamboo-and-timber sampan rowed standing up
function sampan(b, rnd) {
  b.hull(0, 0, 0, 5.2, 1.5, 0.42, 'wood#7a5230', { sheer: 0.5, rim: 'wood#4a2e1a', stern: 0.3, seg: 12 });
  person(b, { x: -1.5, y: 0.3, z: 0, ry: Math.PI / 2, pose: 'row', top: pick(rnd, ['#6c8c5a', '#7a5a8a', '#c88a9a', '#5a7aa0']), hat: 'non', long: true, mask: rnd() < 0.5 ? '#c8c0b0' : null });
  for (const s of [-1, 1]) b.beam(V(-1.15, 1.35, s * 0.3), V(-0.1, 0.0, s * 2.1), 0.05, 'wood#a9885a').box(-0.45, -0.1, s * 2.1 - 0.12, 0.25, 0.0, s * 2.1 + 0.12, 'wood#a9885a', { bottom: true });
  for (let i = 0; i < 6; i++) b.dome(0.5 + (i % 3) * 0.34, 0.34, (i % 2 - 0.5) * 0.4, 0.16, pick(rnd, ['paint#e8a020', 'leaf#5c8a2a', 'paint#c8d860', 'paint#b83a2a']), { seg: 7, steps: 2 });
}
function kayak(b, colour, rnd) {
  b.hull(0, -0.02, 0, 3.6, 0.82, 0.24, `paint${colour}`, { sheer: 0.14, rim: `paint${colour}`, deck: `paint${colour}`, stern: 0.2, seg: 10 });
  for (const x of [-0.7, 0.5]) {
    person(b, { x, y: -0.2, z: 0, ry: Math.PI / 2, pose: 'sit', top: '#e8621c', bottom: '#33384a', hat: rnd() < 0.5 ? 'non' : 'cap', helmet: '#3a5a8a', skin: pick(rnd, SKIN) });
    b.beam(V(x + 0.34, 0.5, -1.1), V(x + 0.3, 0.72, 1.1), 0.035, 'metal#22262c');
    for (const s of [-1, 1]) blob(b, x + 0.32, 0.6 + s * 0.11, s * 1.22, 0.04, 0.15, 0.24, 'paint#f4c420');
  }
}
// house of a floating fishing village, on its raft of timber and blue drums
function raftHouse(b, v, rnd) {
  const wall = pick(rnd, ['wood#4f7f9c', 'wood#6c9c7c', 'wood#b88a5a', 'wood#c8b48c']);
  b.box(-5.5, 0.18, -4, 5.5, 0.34, 4, 'wood#8a6c48', { bottom: true });
  for (let x = -5; x <= 5; x += 2) for (const z of [-3.5, 3.5]) b.mesh(new THREE.CylinderGeometry(0.34, 0.34, 1.5, 9).rotateZ(Math.PI / 2), 'paint#1f5c9c', new THREE.Matrix4().makeTranslation(x, 0.0, z));
  b.facade({ x0: -3, x1: 3, y0: 0.34, z: 1.6, floors: 1, fh: 2.5, bays: 3, wall, win: 'window', door: 1, doorFill: 'door#7a5a38', frame: 'wood#e8e0cc', cornice: false });
  for (const s of [-1, 1]) b.quad(V(s * 3, 0.34, s * 1.6), V(s * 3, 0.34, -s * 2.4), V(s * 3, 2.84, -s * 2.4), V(s * 3, 2.84, s * 1.6), wall);
  b.quad(V(3, 0.34, -2.4), V(-3, 0.34, -2.4), V(-3, 2.84, -2.4), V(3, 2.84, -2.4), wall);
  b.gable(0, 2.84, -0.4, 6, 4, 1.1, v ? 'metal#2e6ca4' : 'metal#3c8c6c', { over: 0.5, wall });
  for (let i = 0; i < 3; i++) b.cyl(-4.6 + i * 0.85, 0.34, 2.9, 0.32, 0.36, 0.7, pick(rnd, ['paint#2c6cc0', 'paint#c8322a']), { seg: 9 });
  person(b, { x: 3.9, y: 0.34, z: 0.8, ry: rnd() * 6, pose: 'squat', top: pick(rnd, SHIRTS), hat: 'non' });
  b.blade(V(-5.2, 1.6, 0), V(-4.0, 1.5, 0.4), V(-4.6, 0.6, 0.2), 'fabric#4a7a5a');
  b.beam(V(-5.3, 0.3, 0), V(-5.3, 2.0, 0), 0.08, 'wood#6a4a2a').beam(V(-4, 0.3, 0.45), V(-4, 1.9, 0.45), 0.08, 'wood#6a4a2a');
}
function fishPen(b) {
  for (let i = 0; i <= 3; i++) {
    b.box(-9, 0.1, -6 + i * 4 - 0.22, 9, 0.28, -6 + i * 4 + 0.22, 'wood#96784e', { bottom: true });
    b.box(-9 + i * 6 - 0.22, 0.12, -6, -9 + i * 6 + 0.22, 0.3, 6, 'wood#96784e', { bottom: true });
  }
  for (let i = 0; i <= 3; i++) for (let j = 0; j <= 3; j++) b.mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.75, 8), 'paint#1f5c9c', new THREE.Matrix4().makeTranslation(-9 + i * 6, 0.0, -6 + j * 4));
  for (let i = 0; i < 40; i++) b.beam(V(-8.6 + (i % 10) * 1.9, 0.2, -5.7 + Math.floor(i / 10) * 3.8), V(-8.6 + (i % 10) * 1.9, 1.0, -5.7 + Math.floor(i / 10) * 3.8), 0.05, 'wood#8a6c48');
}
function seaWall(b) {
  b.box(-0.3, -5.5, -10.02, 0.3, 0.12, 10.02, 'stone#b0a798');
  b.box(-0.42, 0.12, -10.02, 0.42, 0.3, 10.02, 'stone#d8d2c4');
  for (let z = -9; z <= 9; z += 2) { b.box(-0.12, 0.3, z - 0.12, 0.12, 1.12, z + 0.12, 'stone#e4ded0'); b.dome(0, 1.12, z, 0.15, 'stone#e4ded0', { seg: 8, steps: 3 }); }
  for (const y of [0.62, 0.95]) b.beam(V(0, y, -10), V(0, y, 10), 0.09, 'stone#e4ded0');
}
// timber jetty with a tying post
function jetty(b, rnd) {
  b.box(-1.6, 1.05, -9, 1.6, 1.25, 9, 'wood#9a7a52', { bottom: true });
  for (let z = -8; z <= 8; z += 4) for (const x of [-1.4, 1.4]) b.cyl(x, -3, z, 0.17, 0.17, 4.6, 'wood#5c442c', { seg: 7 });
  for (let z = -7; z <= 7; z += 7) b.mesh(new THREE.TorusGeometry(0.38, 0.12, 5, 10).rotateY(Math.PI / 2), 'paint#151515', new THREE.Matrix4().makeTranslation(1.72, 0.75, z));
  if (rnd() < 0.8) person(b, { x: rnd() - 0.5, y: 1.25, z: range(rnd, -7, 7), ry: rnd() * 6, pose: 'walk', top: pick(rnd, SHIRTS), hat: rnd() < 0.5 ? 'non' : 'cap', helmet: '#2a4a7a' });
}
// Vietnamese temple: triple gate, stone steps and a hall under curling tile roofs
function temple(b, sign, { wall = '#e4b45a', tile = '#a4523a' } = {}) {
  b.box(-12, -3, -11, 12, 0.9, 4, 'stone#a49c8e');
  for (let i = 0; i < 4; i++) b.box(-4, -1, 4 + i * 0.5, 4, 0.9 - (i + 1) * 0.22, 4.5 + i * 0.5, 'stone#b4ac9e');
  b.facade({ x0: -8, x1: 8, y0: 0.9, z: -3, floors: 1, fh: 3.8, bays: 5, wall: `plaster${wall}`, win: 'lattice#9a2e1c', door: 2, doorFill: 'door#8a2418', ww: 0.82, wh: 0.82, frame: 'wood#6e2616', cornice: false });
  for (const s of [-1, 1]) b.quad(V(s * 8, 0.9, -3), V(s * 8, 0.9, -10), V(s * 8, 4.7, -10), V(s * 8, 4.7, -3), `plaster${wall}`, { double: true });
  b.quad(V(8, 0.9, -10), V(-8, 0.9, -10), V(-8, 4.7, -10), V(8, 4.7, -10), `plaster${wall}`);
  for (let i = 0; i < 6; i++) b.cyl(-7.5 + i * 3, 0.9, -1.4, 0.2, 0.18, 3.3, 'wood#8a1e12', { seg: 10 });
  b.hip(0, 4.2, -5.4, 17, 9.4, 1.8, `tile${tile}`, { over: 1.3, lift: 1.1, sag: 0.35 });
  b.box(-5, 5.4, -7.6, 5, 7.0, -3.4, `plaster${wall}`);
  b.hip(0, 7.0, -5.5, 11, 5.4, 2.4, `tile${tile}`, { over: 1.1, lift: 1.0, sag: 0.3 });
  // dragons rising at the ends of the ridge
  for (const s of [-1, 1]) {
    let p = V(s * 3.2, 9.4, -5.5);
    for (const q of [V(s * 3.9, 9.7, -5.5), V(s * 3.7, 10.3, -5.5), V(s * 4.4, 10.7, -5.5)]) { b.beam(p, q, 0.24, 'paint#3f7a6a'); p = q; }
  }
  b.lathe(0, 9.6, -5.5, [[0.05, 0], [0.5, 0.45], [0.05, 0.9]], { l: 'paint', c: '#e8b030', metal: 0.6, rough: 0.35 }, { seg: 10 });
  b.sign(sign, 0, 4.45, -2.9, { width: 4.6, back: true, edge: 'wood#4a1a0e' });
  for (const s of [-1, 1]) {
    // gate piers with lotus caps
    for (const x of [s * 5.6, s * 9]) { b.box(x - 0.42, -1, 7.6, x + 0.42, 4.0, 8.4, `plaster${wall}`); b.hip(x, 4.0, 8, 1.2, 1.2, 0.6, `tile${tile}`, { over: 0.25, lift: 0.3 }); }
    b.box(Math.min(s * 5.6, s * 9), 3.0, 7.8, Math.max(s * 5.6, s * 9), 3.5, 8.2, `plaster${wall}`);
    b.hip(s * 7.3, 3.5, 8, 3.4, 0.9, 0.7, `tile${tile}`, { over: 0.35, lift: 0.4 });
    // stone lions by the steps
    b.box(s * 4.6 - 0.35, 0, 6.0, s * 4.6 + 0.35, 0.7, 6.9, 'stone#c0b8a8');
    blob(b, s * 4.6, 1.0, 6.35, 0.3, 0.38, 0.4, 'stone#c0b8a8'); blob(b, s * 4.6, 1.42, 6.62, 0.24, 0.26, 0.24, 'stone#c0b8a8');
  }
  // bronze incense urn
  b.lathe(0, 0.9, 1.4, [[0.25, 0], [0.62, 0.35], [0.55, 0.85], [0.7, 0.95]], { l: 'metal', c: '#8a6a2c' }, { seg: 14 });
  for (let i = 0; i < 9; i++) b.beam(V((i % 3 - 1) * 0.18, 1.7, 1.4 + (Math.floor(i / 3) - 1) * 0.18), V((i % 3 - 1) * 0.22, 2.35, 1.4 + (Math.floor(i / 3) - 1) * 0.2), 0.025, 'paint#a8321c');
}
function marketStall(b, sign, rnd, kind) {
  for (const [x, z] of [[-1.6, -1], [1.6, -1], [-1.6, 1], [1.6, 1]]) b.beam(V(x, 0, z), V(x, 2.55, z), 0.07, 'metal#8c9096');
  b.quad(V(-1.9, 2.3, 1.5), V(1.9, 2.3, 1.5), V(1.9, 2.75, -0.2), V(-1.9, 2.75, -0.2), `fabric${pick(rnd, ['#2c6cc0', '#c8322a', '#2e8a4c'])}`, { double: true });
  b.quad(V(-1.9, 2.75, -0.2), V(1.9, 2.75, -0.2), V(1.9, 2.5, -1.3), V(-1.9, 2.5, -1.3), 'fabric#d8d0c0', { double: true });
  if (sign) b.sign(sign, 0, 2.85, 0.3, { width: 2.8, back: true });
  const goods = kind === 1 ? ['#f0d8c8', '#e8c0a8', '#d8d4cc'] : kind === 2 ? ['#c86a3a', '#d8481c', '#7a9a8a'] : ['#c8ccd0', '#9aa4ae', '#d8d0c0'];
  for (let i = 0; i < 6; i++) {
    const x = -1.35 + (i % 3) * 1.35, z = i < 3 ? 0.65 : -0.15;
    b.lathe(x, 0.28, z, [[0.3, 0], [0.52, 0.2], [0.56, 0.24]], pick(rnd, ['thatch#b8955c', 'metal#b8bcc0', 'paint#2c6cc0']), { seg: 12 });
    for (let k = 0; k < 16; k++) limb(b, V(x + rnd() * 0.56 - 0.28, 0.5 + rnd() * 0.07, z + rnd() * 0.56 - 0.28), V(x + rnd() * 0.56 - 0.28, 0.52 + rnd() * 0.07, z + rnd() * 0.56 - 0.28), 0.04, `paint${goods[k % 3]}`);
  }
  person(b, { x: rnd() - 0.5, z: -0.85, pose: 'squat', top: pick(rnd, SHIRTS), hat: 'non', long: true, mask: rnd() < 0.4 ? '#c8c0b0' : null });
  if (rnd() < 0.7) person(b, { x: 1.2, z: 1.6, ry: Math.PI + rnd() - 0.5, pose: 'stand', top: pick(rnd, SHIRTS), hat: rnd() < 0.5 ? 'non' : 'none', long: rnd() < 0.5 });
}
function netRack(b) {
  for (const x of [-4, 0, 4]) b.beam(V(x, -0.3, 0), V(x, 2.6, 0), 0.1, 'wood#9a7a4c');
  b.beam(V(-4.3, 2.55, 0), V(4.3, 2.55, 0), 0.08, 'wood#9a7a4c');
  for (let i = 0; i <= 40; i++) { const x = -4 + i * 0.2, sag = 0.25 * Math.abs(Math.sin(i * 0.8)); b.beam(V(x, 2.5, 0), V(x + 0.3, 0.5 + sag, 0.55), 0.012, 'fabric#2f6c6a').beam(V(x + 0.3, 0.5 + sag, 0.55), V(x, 2.5, 0), 0.004, 'fabric#2f6c6a'); }
  for (let j = 1; j < 6; j++) b.beam(V(-4, 2.5 - j * 0.34, j * 0.09), V(4, 2.5 - j * 0.34, j * 0.09), 0.012, 'fabric#2f6c6a');
}
// an elaborate Vietnamese flute kite over the promenade
function kite(b, colour) {
  const arc = (t) => V((t - 0.5) * 5, -1.5 * (2 * t - 1) ** 2, 0);
  for (let i = 0; i < 14; i++) {
    const a = arc(i / 14), c = arc((i + 1) / 14);
    b.blade(a, c, a.clone().lerp(c, 0.5).add(V(0, -1.0 * Math.sin(Math.PI * (i + 0.5) / 14), 0)), `fabric${i % 2 ? colour : '#f4e8c8'}`);
    b.beam(a, c, 0.05, 'wood#8a6a3a');
  }
  b.beam(V(0, 0.2, 0), V(0, -1.6, 0), 0.04, 'wood#8a6a3a');
}
function cargoShip(b) {
  b.hull(0, 0.5, 0, 120, 20, 7, 'paint#2a3c5c', { sheer: 2.2, rim: 'paint#b8382c', deck: 'metal#8a5a3a', stern: 0.7, seg: 20 });
  b.hull(0, -0.3, 0, 116, 19.4, 3, 'paint#8c2a20', { sheer: 1, deck: 'paint#8c2a20', stern: 0.7, seg: 14 });
  const tones = ['#b8382c', '#2c6c9c', '#3c7c4c', '#c8b48c', '#8c9096', '#c87a1c'];
  const r = rng(44);
  for (let i = -5; i < 6; i++) for (let j = -1; j <= 1; j++) { const n = 1 + ((r() * 4) | 0); for (let k = 0; k < n; k++) b.box(i * 7.6 - 3.5, 7 + k * 2.7, j * 6 - 2.8, i * 7.6 + 3.5, 9.6 + k * 2.7, j * 6 + 2.8, `metal${tones[(r() * 6) | 0]}`); }
  b.box(-54, 7, -7, -46, 22, 7, 'paint#e8e6e0');
  for (let k = 0; k < 4; k++) for (let z = -6; z <= 6; z += 2.4) b.quad(V(-45.9, 9 + k * 3.2, z + 0.8), V(-45.9, 9 + k * 3.2, z - 0.8), V(-45.9, 10.6 + k * 3.2, z - 0.8), V(-45.9, 10.6 + k * 3.2, z + 0.8), 'window');
  b.cyl(-50, 22, 0, 2, 1.7, 6, 'paint#b8382c', { seg: 12 });
}
function gantryCrane(b) {
  for (const x of [-12, 12]) for (const z of [-7, 7]) b.beam(V(x, -2, z), V(x * 0.8, 34, z * 0.8), 1.1, 'metal#d8481c');
  b.box(-11, 32, -6, 11, 35, 6, 'metal#d8481c', { bottom: true });
  b.beam(V(-10, 35, 0), V(46, 38, 0), 1.5, 'metal#d8481c').beam(V(-10, 35, 0), V(-26, 36, 0), 1.5, 'metal#d8481c');
  b.beam(V(0, 35, 0), V(0, 50, 0), 0.9, 'metal#d8481c').beam(V(0, 50, 0), V(45, 38.5, 0), 0.25, 'metal#40444a').beam(V(0, 50, 0), V(-25, 36.5, 0), 0.25, 'metal#40444a');
}

function hlInit(assets, kit) {
  const t = toolbox(assets, kit, 120);
  const { parts, R, leafMat, rockMat } = t;
  const flag = flagSign(kit);
  const sg = signSet(kit, [
    ['CHẢ MỰC HẠ LONG', '#a8281c', '#ffe9a0'], ['HẢI SẢN TƯƠI SỐNG', '#1f5c9c'], ['NHÀ HÀNG BIỂN XANH', '#0f6a70'], ['CHO THUÊ KAYAK', '#d86a12'],
    ['NGỌC TRAI HẠ LONG', '#2a2c55', '#f4e8c0'], ['CÀ PHÊ BIỂN', '#4a2e1c', '#f4e8c0'], ['TẠP HÓA', '#2e6a2e'], ['SỬA XE MÁY', '#1c3a6a', '#ffd35c'],
  ]);
  const templeSign = kit.sign({ w: 4.6, h: 0.7, lines: [{ t: 'ĐỀN ĐỨC ÔNG TRẦN QUỐC NGHIỄN', size: 0.3, font: kit.fonts.serif }], bg: '#6a140c', fg: '#f4cf6a', border: '#f4cf6a', lit: 0.3 });
  const portSign = kit.sign({ w: 5, h: 1.1, lines: [{ t: 'CẢNG TÀU KHÁCH TUẦN CHÂU', size: 0.36 }, { t: 'Vịnh Hạ Long · Di sản Thiên nhiên Thế giới', size: 0.24, weight: 500 }], bg: '#0f5a8a', fg: '#ffffff', border: '#ffffff', lit: 0.4 });

  for (let i = 0; i < 3; i++) parts[`hl_karst${i}`] = karstLod(rockMat, leafMat, 201 + i * 13, { h: 62, r: [22, 30, 27][i], kind: [0, 1, 2][i] });
  for (let i = 0; i < 3; i++) parts[`hl_kfar${i}`] = { ...karst(rockMat, leafMat, 231 + i * 17, { h: 62, r: [30, 24, 34][i], kind: [1, 0, 2][i], detail: 0 }), castShadow: false };
  t.lod('hl_sail', (b) => sailBoat(b, flag), (b) => sailFar(b, flag));
  t.lod('hl_moored', (b) => sailBoat(b, flag, { sails: false }), (b) => sailFar(b, flag, { sails: false }));
  t.lod('hl_cruise', (b) => cruiseShip(b, flag), (b) => cruiseFar(b, flag));
  for (let i = 0; i < 2; i++) t.lod(`hl_fish${i}`, (b) => fishingBoat(b, flag, rng(300 + i)), (b) => fishingFar(b, flag, rng(300 + i)));
  t.make('hl_sampan', (b) => sampan(b, rng(310)));
  t.make('hl_kayak0', (b) => kayak(b, '#d8281c', rng(311)));
  t.make('hl_kayak1', (b) => kayak(b, '#e8a010', rng(312)));
  for (let v = 0; v < 2; v++) t.make(`hl_raft${v}`, (b) => raftHouse(b, v, rng(320 + v)));
  t.make('hl_pen', fishPen);
  t.make('hl_wall', seaWall);
  t.make('hl_jetty', (b) => jetty(b, rng(330)));
  t.small('hl_lamp', (b) => streetLamp(b, { h: 5.5, arm: 0.9 }));
  for (let v = 0; v < 4; v++) {
    const o = { w: [4.4, 4, 5, 4.2][v], floors: [3, 4, 3, 5][v], colour: PASTEL[[0, 2, 4, 3][v]], sign: sg[[0, 1, 6, 5][v]], roof: v === 2 ? 'tile' : 'flat' };
    t.lod(`hl_house${v}`, (b) => tubeHouse(b, rng(340 + v), o), (b) => tubeFar(b, o));
  }
  t.tree('hl_coco', (b, s) => coconut(b, s, rng(350)), (b, s) => coconut(b, s, rng(350), { lite: true }));
  t.tree('hl_flame', (b, s) => broadleaf(b, s, rng(351), { h: 8.5, crown: 4.2, flat: 0.5, cards: 46, cell: LEAF.fine, size: 2.1, flower: '#e8381c', flowers: 30, colours: ['#4c7a22', '#64902a', '#7aa434'] }), farCrown(kit, leafMat, ['#5a8426', '#d8441c', '#4c7a22'], 6, 3.6, LEAF.fine));
  t.tree('hl_tree', (b, s) => broadleaf(b, s, rng(352), { h: 7, crown: 3.4, cards: 56 }), farCrown(kit, leafMat, ['#4f7a24', '#628c2c'], 4.6, 3));
  t.leaves('hl_bush', (s) => bush(s, rng(353), { r: 1.4, h: 1.6, n: 22 }), true);
  t.leaves('hl_shrubfar', (s) => bush(s, rng(354), { r: 2.6, h: 3.4, n: 14, size: 2.4 }));
  t.stone('hl_rocks', (s, rnd) => { for (let i = 0; i < 9; i++) boulder(s, rnd, rnd() * 5 - 2.5, rnd() * 0.5, rnd() * 9 - 4.5, 0.5 + rnd() * 1.2, 0.4 + rnd() * 0.7, 0.5 + rnd() * 1.2, pick(rnd, ['#7c776c', '#90897c', '#66625a'])); });
  // Núi Bài Thơ: the limestone hill rising out of Hòn Gai, with the flag on its summit
  parts.hl_peak = { ...karst(rockMat, leafMat, 260, { h: 108, r: 62, kind: 0 }) };
  t.make('hl_peakflag', (b) => flagPole(b, flag, 9));
  t.make('hl_temple', (b) => temple(b, templeSign));
  t.make('hl_portgate', (b) => {
    for (const x of [-3, 3]) b.cyl(x, -0.3, 0, 0.14, 0.14, 5.2, 'metal#e8e6e0', { seg: 9 });
    b.sign(portSign, 0, 4.4, 0.05, { width: 6.4, back: true, edge: 'metal#0f3a5a' });
    b.beam(V(-3, 3.55, 0), V(3, 3.55, 0), 0.1, 'metal#e8e6e0');
  });
  for (let k = 0; k < 3; k++) t.make(`hl_stall${k}`, (b) => marketStall(b, sg[[1, 1, 4][k]], rng(360 + k), k));
  t.make('hl_cart', (b) => foodCart(b, sg[0], rng(365)));
  t.make('hl_eatery', (b) => eatery(b, rng(366)));
  t.make('hl_nets', netRack);
  t.make('hl_kite0', (b) => kite(b, '#d8281c'));
  t.make('hl_kite1', (b) => kite(b, '#1f6cb4'));
  t.make('hl_kiteman', (b) => { person(b, { pose: 'stand', top: '#e9e6de', hat: 'cap', helmet: '#2a4a7a' }); person(b, { x: 1.1, z: 0.2, pose: 'walk', top: '#c24a4a', k: 0.72, skin: SKIN[2] }); });
  t.make('hl_ship', cargoShip);
  t.make('hl_crane', gantryCrane);
  t.make('hl_stroll', (b) => {
    const r = rng(370);
    for (let i = 0; i < 4; i++) person(b, { x: r() * 1.6 - 0.8, z: i * 1.5 - 2.5, ry: r() < 0.5 ? 0 : Math.PI, pose: 'walk', top: pick(r, SHIRTS), skin: pick(r, SKIN), long: r() < 0.5, hat: r() < 0.3 ? 'non' : 'none' });
  });
  t.make('hl_deck', (b) => {
    b.box(-6, -0.2, -4, 6, 0, 4, 'wood#a8845a', { bottom: true });
    for (let x = -5.5; x <= 5.5; x += 2.75) for (const z of [-3.6, 3.6]) b.cyl(x, -9, z, 0.18, 0.18, 9, 'wood#6a5236', { seg: 7 });
    for (const [a, c] of [[V(-6, 0, 4), V(6, 0, 4)], [V(-6, 0, -4), V(-6, 0, 4)], [V(6, 0, -4), V(6, 0, 4)]]) b.railing(a, c, 1.05, 'wood#8a6238', { gap: 0.9, post: 0.09 });
    const r = rng(371);
    for (let i = 0; i < 6; i++) person(b, { x: r() * 10 - 5, z: r() * 3 + 0.3, ry: r() * 0.8 - 0.4, pose: r() < 0.25 ? 'walk' : 'stand', top: pick(r, SHIRTS), hat: r() < 0.4 ? 'non' : 'cap', helmet: pick(r, HELMETS), long: r() < 0.5, skin: pick(r, SKIN) });
  });
  t.make('hl_cavefront', (b) => {
    for (let i = 0; i < 26; i++) b.box(-2.2, -3 + i * 0.3, 9 - i * 0.5, 2.2, -2.7 + i * 0.3, 9.6 - i * 0.5, 'stone#a89c88');
    for (const s of [-1, 1]) for (let i = 0; i < 9; i++) { b.beam(V(s * 2.3, -3 + i * 0.9, 9 - i * 1.5), V(s * 2.3, -2 + i * 0.9, 9 - i * 1.5), 0.1, 'wood#6a4a2a'); blob(b, s * 2.3, -1.85 + i * 0.9, 9 - i * 1.5, 0.14, 0.18, 0.14, { l: 'paint', c: '#ffb050', glow: 2.4 }); }
    // the mouth of the grotto
    b.quad(V(-4.6, 4.4, -4.2), V(4.6, 4.4, -4.2), V(2.8, 9.4, -4.6), V(-2.6, 9.6, -4.6), { l: 'rock', c: '#1a1410', glow: 0.12 });
    b.quad(V(-2.4, 4.4, -4.05), V(2.4, 4.4, -4.05), V(1.6, 7.4, -4.4), V(-1.4, 7.6, -4.4), { l: 'rock', c: '#c87a30', glow: 0.55 });
  });
  t.stone('hl_cave', (s, rnd) => {
    for (let i = 0; i <= 14; i++) { const a = Math.PI * (i / 14); boulder(s, rnd, Math.cos(a) * 6.6, 4 + Math.sin(a) * 6.4, -4.6 - rnd(), 2.3, 2.3, 2.4, pick(rnd, ['#8c877c', '#a09a8c']), 0.8); }
    for (let i = 0; i < 26; i++) boulder(s, rnd, (rnd() - 0.5) * 26, rnd() * 9 - 3, -9 - rnd() * 5, 3 + rnd() * 3, 3 + rnd() * 4, 3 + rnd() * 2, pick(rnd, ['#7c776c', '#90897c']), 0.9);
  });

  const populate = (f) => {
    const v = f.k % 3, r = f.rnd;
    const here = f.segmentAt(f.s0 + 40).id;
    // islands out in the bay: a few near, many far
    for (let i = 0; i < 4; i++) {
      const s = f.s0 + r() * 80, d = 190 + r() * r() * 380;
      f.put(`hl_kfar${(v + i) % 2}`, s, d, { y: f.level - 2, rot: r() * TAU, scale: [0.7 + r() * 1.2, 0.6 + r() * 1.5, 0.7 + r() * 1.2] });
    }
    if (r() < 0.62) f.put(`hl_karst${v}`, f.s0 + r() * 80, 68 + r() * 100, { y: f.level - 1.5, rot: r() * TAU, scale: [0.45 + r() * 0.55, 0.45 + r() * 0.7, 0.45 + r() * 0.55] });
    if (here === 'dao') {
      f.put(`hl_karst${v}`, f.s0 + r() * 80, -(46 + r() * 60), { y: f.level - 1.5, rot: r() * TAU, scale: [0.5 + r() * 0.5, 0.55 + r() * 0.7, 0.5 + r() * 0.5] });
      for (let i = 0; i < 2; i++) f.put(`hl_kfar${(v + i + 1) % 3}`, f.s0 + r() * 80, -(130 + r() * 260), { y: f.level - 2, rot: r() * TAU, scale: 0.8 + r() * 1.2 });
    }
    if (here === 'cau') for (let i = 0; i < 2; i++) f.put(`hl_kfar${(v + i) % 3}`, f.s0 + r() * 80, -(230 + r() * 300), { y: f.level - 2, rot: r() * TAU, scale: 0.8 + r() * 1.4 });

    for (let s = f.s0; s < f.s0 + f.length; s += 1) {
      const seg = f.segmentAt(s), id = seg.id, edge = f.half + seg.pavement;
      // stone embankment with a balustrade along the sea
      if (s % 20 === 10 && (id === 'ben' || id === 'baitho' || id === 'vinh' || id === 'cang' || id === 'dao')) {
        f.put('hl_wall', s, edge + 0.5, { y: f.roadY(s) - 0.1, rot: f.heading(s) });
        f.put('hl_rocks', s + 6, edge + 4.2, { y: f.level - 0.2, rot: r() * 0.4 });
        if (id === 'dao') { f.put('hl_wall', s, -(edge + 0.5), { y: f.roadY(s) - 0.1, rot: f.heading(s) + Math.PI }); f.put('hl_rocks', s + 4, -(edge + 4.2), { y: f.level - 0.2, rot: r() * 0.4 }); }
      }
      if (s % 34 === 20 && id !== 'cau') f.put('hl_lamp', s, edge - 0.5, { y: f.roadY(s), rot: f.heading(s) + Math.PI / 2 * 3 });
      if (s % 40 === 0 && id === 'cau') for (const k of [-1, 1]) f.put('hl_lamp', s, k * (f.half + 0.6), { y: f.roadY(s), rot: f.heading(s) - k * Math.PI / 2 });
      // shophouses of Hòn Gai and Bãi Cháy
      if ((id === 'ben' || id === 'cang') && s % 6 === 3 && (id === 'cang' || r() < 0.75)) {
        const k = (r() * 4) | 0, d = -(edge + 6.2);
        if (f.free(s, d, 3)) { f.put(`hl_house${(f.k + (k & 1)) % 4}`, s, d, { face: 'road', y: f.roadY(s) - 0.05 }); f.reserve(s - 3, s + 3, d - 5, d + 5); }
      }
      // tour boats waiting at the piers of Tuần Châu
      if (id === 'ben' && s % 26 === 13 && s > 90) {
        f.put('hl_jetty', s, edge + 11, { y: f.level - 0.6, rot: f.heading(s) + Math.PI / 2 });
        if (r() < 0.9) f.put(r() < 0.6 ? 'hl_moored' : 'hl_cruise', s + 11 + r() * 3, edge + 24 + r() * 7, { y: f.level - 0.3, rot: f.heading(s) + (r() < 0.5 ? 0 : Math.PI), scale: 0.62 + r() * 0.2 });
      }
      // the fishing fleet packed along the quay at Hòn Gai
      if (id === 'cang' && s % 9 === 4) for (const d of [edge + 9, edge + 17, edge + 31]) {
        if (r() < 0.72 && f.free(s, d, 2)) f.put(`hl_fish${(r() * 2) | 0}`, s + r() * 4, d + r() * 4, { y: f.level - 0.25, rot: f.heading(s) + (r() < 0.5 ? 0.15 : Math.PI - 0.15) + (r() - 0.5) * 0.3, scale: 0.7 + r() * 0.35 });
      }
      // a boat or two out on the water
      if (s % 80 === 37 && r() < 0.65 && id !== 'ben') f.put(r() < 0.55 ? 'hl_sail' : r() < 0.5 ? 'hl_cruise' : 'hl_fish0', s, (r() < 0.8 || id !== 'dao' ? 1 : -1) * (48 + r() * 110), { y: f.level - 0.35, rot: r() * TAU });
    }
  };

  const boats = (f, list) => {
    const meshes = list.map((o) => mover(f, parts[o.part], o.s, o.d, f.level + (o.y || 0), o.rot));
    return {
      update: ({ t: now }) => meshes.forEach((m, i) => {
        const o = list[i];
        const s = o.s + (o.drift || 0) * ((now + i * 37) % 120 - 60);
        m.position.set(f.roadX(s) + o.d, f.level + (o.y || 0) + 0.06 * Math.sin(now * 1.1 + i * 2), -(s - f.zero));
        m.rotation.z = 0.012 * Math.sin(now * 0.8 + i);
      }),
    };
  };
  const along = (f, s) => f.heading(s) + Math.PI / 2;

  const events = {
    portgate(f) { f.put('hl_portgate', f.at, f.half + 4.6, { face: 'driver', y: f.roadY(f.at) - 0.1 }); },
    junks(f) {
      return boats(f, [[0, 46, 0.6], [55, 84, -0.5], [25, 130, 0.35], [105, 58, 0.45]].map(([ds, d, v]) => ({ part: 'hl_sail', s: f.at + ds, d, rot: along(f, f.at + ds) + (v < 0 ? Math.PI : 0), drift: v, y: -0.35 })));
    },
    stroll(f) { for (let i = 0; i < 5; i++) f.put('hl_stroll', f.at + i * 9, (i % 2 ? -1 : 1) * (f.half + 1.8), { y: f.roadY(f.at + i * 9) + 0.1, rot: f.heading(f.at + i * 9) }); },
    gate(f) {
      // two towers standing close together, with boats slipping between them
      f.put('hl_karst0', f.at, 56, { y: f.level - 2, rot: 2.1, scale: [0.62, 1.05, 0.62] });
      f.put('hl_karst2', f.at + 44, 50, { y: f.level - 2, rot: 0.6, scale: [0.5, 0.8, 0.5] });
      return boats(f, [{ part: 'hl_fish0', s: f.at + 22, d: 40, rot: along(f, f.at) + 0.6, drift: 0.4, y: -0.25 }, { part: 'hl_sampan', s: f.at + 8, d: 26, rot: along(f, f.at), drift: -0.2 }]);
    },
    baitho(f) {
      // the hill and its flag rise behind the town
      f.put('hl_peak', f.at + 40, -108, { y: f.roadY(f.at) - 8, rot: 1.2 });
      f.put('hl_peakflag', f.at + 40, -106, { y: f.roadY(f.at) - 8 + 106 });
      for (let i = 0; i < 14; i++) f.put('hl_shrubfar', f.at - 20 + i * 11, -(34 + f.rnd() * 14), { y: f.roadY(f.at) - 0.5, rot: f.rnd() * 6, scale: 1 + f.rnd() });
    },
    temple(f) {
      f.put('hl_temple', f.at + 10, -(f.half + 17), { face: 'road', y: f.roadY(f.at) - 0.2 });
      for (const ds of [-8, 28]) f.put('hl_flame', f.at + ds, -(f.half + 12), { y: f.roadY(f.at) - 0.3, rot: ds, scale: 1.1 });
    },
    promenadecafe(f) { for (let i = 0; i < 4; i++) f.put('hl_eatery', f.at + i * 6.5, -(f.half + 4.6), { face: 'road', y: f.roadY(f.at + i * 6.5) + 0.05 }); },
    kites(f) {
      const list = [];
      for (let i = 0; i < 6; i++) {
        const s = f.at + i * 17 + f.rnd() * 8, base = f.half + 3.4, d = 12 + f.rnd() * 20, h = 17 + f.rnd() * 15;
        f.put('hl_kiteman', s, base, { y: f.roadY(s) + 0.1, rot: f.heading(s) - Math.PI / 2 });
        f.cable([s, base, f.roadY(s) + 1.3], [s + 6, d, f.roadY(s) + h], { sag: 3, radius: 0.012, color: '#d8d8d8' });
        list.push({ s: s + 6, d, y: f.roadY(s) + h });
      }
      const meshes = list.map((o, i) => mover(f, parts[`hl_kite${i % 2}`], o.s, o.d, o.y, f.heading(o.s)));
      return { update: ({ t: now }) => meshes.forEach((m, i) => { m.position.y = list[i].y + Math.sin(now * 0.7 + i) * 0.5; m.rotation.z = Math.sin(now * 0.5 + i * 2) * 0.12; }) };
    },
    kayaks(f) {
      return boats(f, Array.from({ length: 7 }, (_, i) => ({ part: `hl_kayak${i % 2}`, s: f.at + i * 8 + f.rnd() * 5, d: 24 + (i % 3) * 7 + f.rnd() * 4, rot: along(f, f.at) + (f.rnd() - 0.5) * 0.8, drift: 0.35, y: -0.02 })));
    },
    incense(f) {
      // Hòn Đỉnh Hương, the incense burner: a rock on a narrow foot
      f.put('hl_incense', f.at + 30, 62, { y: f.level - 1, rot: 0.4 });
      return boats(f, [{ part: 'hl_fish1', s: f.at + 4, d: 38, rot: along(f, f.at) - 0.3, drift: 0.3, y: -0.25 }]);
    },
    fleet(f) {
      const list = [];
      for (let i = 0; i < 9; i++) list.push({ part: `hl_fish${i % 2}`, s: f.at + i * 8 + f.rnd() * 3, d: f.half + 10 + (i % 3) * 9, rot: along(f, f.at) + (f.rnd() - 0.5) * 0.3 + (i % 2) * Math.PI, y: -0.25 });
      list.push({ part: 'hl_sampan', s: f.at + 20, d: f.half + 40, rot: along(f, f.at) + 1.3, drift: 0.3 });
      return boats(f, list);
    },
    fishmarket(f) {
      for (let i = 0; i < 9; i++) f.put(`hl_stall${i % 3}`, f.at + i * 4.6, f.half + 4.4, { y: f.roadY(f.at + i * 4.6) + 0.05, rot: f.heading(f.at) - Math.PI / 2 });
    },
    nets(f) {
      for (let i = 0; i < 5; i++) { const s = f.at + i * 11; f.put('hl_nets', s, f.half + 5.2, { y: f.roadY(s) + 0.05, rot: f.heading(s) + Math.PI / 2 }); f.build((b) => person(b, { pose: 'squat', top: SHIRTS[i % 5], hat: 'non' }), s + 2, f.half + 3.6, { y: f.roadY(s) + 0.05, rot: Math.PI / 2 }); }
    },
    squidcake(f) { for (let i = 0; i < 3; i++) f.put('hl_cart', f.at + i * 5, -(f.half + 1.9), { face: 'road', y: f.roadY(f.at + i * 5) + 0.05 }); f.put('hl_eatery', f.at + 18, -(f.half + 2.6), { face: 'road', y: f.roadY(f.at + 18) + 0.05 }); },
    baichay(f) {
      // two pylons, legs outside the deck, a single fan of cables down the centre line
      for (const s of [3240, 3640]) {
        const ry = f.roadY(s), top = ry + 46;
        f.build((b) => {
          for (const k of [-1, 1]) {
            const foot = V(k * (f.half + 6), f.level - 6, 0), knee = V(k * (f.half + 2.4), ry + 2, 0), head = V(k * 0.9, top, 0);
            b.beam(foot, knee, 3.4, 'concrete#d8d4cc').beam(knee, head, 2.8, 'concrete#d8d4cc');
          }
          b.beam(V(0, top - 2, 0), V(0, top + 24, 0), 2.6, 'concrete#e4e0d8').box(-f.half - 2.6, ry - 3.4, -2, f.half + 2.6, ry - 1.6, 2, 'concrete#c8c4bc');
          b.dome(0, top + 24, 0, 1.0, { l: 'paint', c: '#ff3020', glow: 3 });
        }, s, 0, { y: 0 });
        for (let i = 1; i <= 11; i++) for (const k of [-1, 1]) {
          const reach = 16 + i * 14;
          f.cable([s, 0, top + 4 + i * 1.7], [s + k * reach, 0, f.roadY(s + k * reach) + 0.15], { sag: 0.4 + i * 0.05, radius: 0.09, color: '#d8dce0', parts: 6 });
        }
      }
    },
    port(f) {
      f.put('hl_ship', f.at + 50, -190, { y: f.level, rot: f.heading(f.at) + Math.PI / 2 });
      for (const ds of [10, 90]) f.put('hl_crane', f.at + ds, -238, { y: f.level + 0.5, rot: f.heading(f.at) });
      f.build((b) => b.box(-30, -6, -90, 14, 1.6, 90, 'concrete#a8a49c'), f.at + 50, -244, { y: f.level });
    },
    floating(f) {
      for (let i = 0; i < 8; i++) {
        const s = f.at + i * 15 + f.rnd() * 6, d = 34 + (i % 3) * 14 + f.rnd() * 5;
        f.put(`hl_raft${i % 2}`, s, d, { y: f.level - 0.1, rot: f.rnd() * TAU });
        if (i % 3 === 1) f.put('hl_pen', s + 8, d + 14, { y: f.level - 0.05, rot: f.rnd() * 3 });
      }
      f.put('hl_karst1', f.at + 60, 118, { y: f.level - 2, rot: 4, scale: [1.1, 1.3, 1.1] });
      return boats(f, [{ part: 'hl_sampan', s: f.at + 14, d: 22, rot: along(f, f.at), drift: 0.3 }, { part: 'hl_sampan', s: f.at + 80, d: 28, rot: along(f, f.at) + Math.PI, drift: -0.25 }]);
    },
    rowers(f) {
      return boats(f, Array.from({ length: 6 }, (_, i) => ({ part: 'hl_sampan', s: f.at + i * 14 + f.rnd() * 6, d: 18 + f.rnd() * 18, rot: along(f, f.at) + (f.rnd() - 0.5) * 0.6 + (i % 3 === 0 ? Math.PI : 0), drift: i % 3 === 0 ? -0.3 : 0.3 })));
    },
    trongmai(f) {
      // Hòn Trống Mái: the two rocks like a cockerel and a hen leaning towards each other
      f.put('hl_cock', f.at + 24, 54, { y: f.level - 0.8, rot: f.heading(f.at) - 0.25 });
      f.put('hl_hen', f.at + 42, 58, { y: f.level - 0.8, rot: f.heading(f.at) + Math.PI - 0.2 });
      return boats(f, [{ part: 'hl_sail', s: f.at + 100, d: 96, rot: along(f, f.at), drift: 0.3, y: -0.35 }]);
    },
    deck(f) { f.put('hl_deck', f.at + 6, f.half + 9, { y: f.roadY(f.at) - 0.15, rot: f.heading(f.at) - Math.PI / 2 }); },
    cave(f) {
      // a grotto above a landing stage in a tower close to the shore
      f.put('hl_karst1', f.at + 20, -52, { y: f.roadY(f.at) - 6, rot: 2.6, scale: [0.85, 1.1, 0.85] });
      f.put('hl_cave', f.at + 20, -23, { y: f.roadY(f.at) - 1, face: 'road' });
      f.put('hl_cavefront', f.at + 20, -23, { y: f.roadY(f.at) - 1, face: 'road' });
    },
    farms(f) {
      for (let i = 0; i < 4; i++) f.put('hl_pen', f.at + i * 24, 30 + (i % 2) * 18, { y: f.level - 0.05, rot: f.heading(f.at) + (i % 2) * 0.1 });
      f.put('hl_raft0', f.at + 36, 52, { y: f.level - 0.1, rot: 1.4 });
      return boats(f, [{ part: 'hl_sampan', s: f.at + 30, d: 22, rot: along(f, f.at), drift: 0.2 }]);
    },
    homecoming(f) {
      return boats(f, [[0, 34, 'hl_fish0'], [26, 52, 'hl_sail'], [52, 30, 'hl_fish1'], [80, 70, 'hl_sail'], [100, 40, 'hl_fish0']].map(([ds, d, part]) => ({ part, s: f.at + ds, d, rot: along(f, f.at), drift: 0.6, y: -0.3 })));
    },
  };
  parts.hl_incense = { ...karst(rockMat, leafMat, 281, { h: 27, r: 10, kind: 3 }) };
  parts.hl_cock = { ...karst(rockMat, leafMat, 283, { h: 19, r: 6.5, kind: 3 }) };
  parts.hl_hen = { ...karst(rockMat, leafMat, 287, { h: 16, r: 7, kind: 3 }) };

  return {
    parts, populate, events,
    backdrop(b) {
      // ranks of limestone islands fading into the haze, green hills behind the town
      const towers = (cell, x, z) => {
        const n = b.noise(x / cell, z / cell), m = b.noise(x / cell * 2.3 + 7, z / cell * 2.3);
        return Math.pow(Math.max(0, (n * 0.7 + m * 0.3 - 0.47) * 2.6), 0.55);
      };
      const bay = (th) => clamp01(0.55 + Math.cos(th) * 1.2);
      b.range({ r0: 760, r1: 1150, na: 900, nr: 34, height: (x, z, th, t) => b.crest(t, x, z) * towers(92, x, z) * (44 + 80 * b.noise(x / 230, z / 230)) * Math.max(bay(th), 0.25) * b.sunGap(th, 0.35) },
        { rock: '#7d7c74', rock2: '#a19d90', veg: '#27432a', vegLine: 700, vegAmt: 0.95, streak: 0.8, strata: 0.2, haze: 0.3, bump: 1.0, mist: 0.6 }, -20);
      b.range({ r0: 1350, r1: 2000, na: 900, nr: 26, height: (x, z, th, t) => b.crest(t, x, z) * towers(150, x + 500, z) * (80 + 130 * b.noise(x / 330, z / 330)) * b.sunGap(th, 0.4) },
        { rock: '#6d7276', veg: '#2b4634', vegLine: 700, vegAmt: 0.9, streak: 0.5, haze: 0.52, bump: 0.8, mist: 0.75 }, -28);
      b.range({ r0: 2300, r1: 2900, na: 640, nr: 16, height: (x, z, th, t) => b.crest(t, x, z) * (60 + 220 * Math.max(0, b.fbm(x / 600, z / 600) + 0.25)) * b.sunGap(th, 0.5) },
        { rock: '#5a6470', veg: '#32504a', vegLine: 700, vegAmt: 0.8, haze: 0.7, bump: 0.5 }, -34);
    },
  };
}

// the bay floor under the water, the embankment the road runs on, the hills behind the town
const hlSea = (s, a, ry, level) => (a < 12.5 ? ry - 0.6 : level - 5);
const hlTown = flat({ drop: 0.2, rough: 0.2 });
const hlHill = (s, a, ry, level, side) => ry - 0.3 + smooth(26, 110, a) * (22 + 26 * ridged(s / 130, a / 110)) + 1.6 * fbm(s / 19, a / 19) * smooth(20, 40, a);
const HL_GROUND = { verge: ['paving', [0.86, 0.82, 0.74]], pave: ['paving', [1.0, 0.86, 0.74]], land: ['meadow', [0.7, 0.98, 0.52]], shore: ['soil', [0.62, 0.58, 0.5]] };

const HALONG = {
  id: 'vn-halong',
  country: 'Việt Nam', name: 'Vịnh Hạ Long', flag: '🇻🇳', continent: 'asia', leftHand: false,
  blurb: 'Ngàn đảo đá vôi trên mặt vịnh xanh ngọc, thuyền buồm nâu và cầu Bãi Cháy',
  kind: ['sea', 'karst', 'port', 'bridge'],
  season: 'summer',
  road: { lanes: 4, laneWidth: 3.25, shoulder: 0.4, surface: 'asphalt', bend: 0.55, height: HL_H, markings: { centre: 'double-yellow', edge: 'white' } },
  water: { level: 0, color: '#1f8a7a', mix: 0.72, waves: 0.2 },
  times: { dawn: 3, sunset: 4, day: 3, night: 1 },
  weather: { clear: 5, overcast: 2, rain: 1, storm: 0, snow: 0, fog: 2 },
  air: { tint: '#b8ccd4', mix: 0.14, near: 320, far: 2100 },
  life: [],
  traffic: {
    density: 0.45,
    mix: { scooter: 6, moto: 3, suv: 2, sedan: 1.5, van: 1.2, bus: 0.8, boxtruck: 0.5 },
    local: [],
  },
  people: { density: 0.5, dress: ['nón lá', 'áo chống nắng', 'áo phao cam (chèo kayak)', 'áo thun mùa hè', 'quần áo ngư dân'], activities: ['chèo đò', 'thả diều', 'bán hải sản', 'vá lưới', 'ngắm vịnh', 'đi dạo ven biển'] },
  signs: { style: 'vienna', lang: 'vi', name: 'HẠ LONG', alt: 'Quảng Ninh' },
  authentic: {
    portgate: 'Cảng tàu khách Tuần Châu là nơi tàu du lịch xuất bến ra vịnh',
    junks: 'Thuyền gỗ buồm nâu là hình ảnh quen thuộc của tàu du lịch trên vịnh Hạ Long',
    stroll: 'Người dân đi dạo đường bao biển buổi sáng sớm và chiều mát',
    gate: 'Những đảo đá vôi đứng sát nhau tạo thành lạch thuyền đặc trưng của vịnh',
    baitho: 'Núi Bài Thơ bên vịnh ở Hòn Gai, trên đỉnh cắm cờ Tổ quốc',
    temple: 'Đền Đức ông Trần Quốc Nghiễn nằm dưới chân núi Bài Thơ, nhìn ra vịnh',
    promenadecafe: 'Quán cóc vỉa hè ghế nhựa ven biển',
    kites: 'Thả diều sáo trên đường bao biển vào mùa hè',
    kayaks: 'Chèo kayak luồn giữa các đảo là trải nghiệm phổ biến trên vịnh',
    incense: 'Hòn Đỉnh Hương, khối đá hình lư hương, biểu tượng in trên tờ tiền Việt Nam',
    fleet: 'Bến tàu cá vỏ gỗ sơn xanh ở Hòn Gai, có dàn đèn câu mực',
    fishmarket: 'Chợ hải sản ven bến Hòn Gai',
    nets: 'Ngư dân phơi và vá lưới trên bờ',
    squidcake: 'Chả mực giã tay là đặc sản Hạ Long',
    baichay: 'Cầu dây văng Bãi Cháy bắc qua eo Cửa Lục, một mặt phẳng dây',
    port: 'Cảng nước sâu Cái Lân nằm ngay cạnh cầu Bãi Cháy',
    floating: 'Làng chài nổi trên vịnh: nhà bè và lồng cá',
    rowers: 'Đò chèo tay của phụ nữ làng chài đội nón lá',
    trongmai: 'Hòn Trống Mái, biểu tượng của vịnh Hạ Long',
    deck: 'Điểm ngắm cảnh ven vịnh',
    cave: 'Hang động trong núi đá vôi với lối bậc và đèn, đặc trưng karst Hạ Long',
    farms: 'Lồng bè nuôi cá biển và trai lấy ngọc trên vịnh',
    homecoming: 'Đoàn thuyền cá và tàu du lịch về bến cuối ngày',
    birds: 'Diều hâu và chim biển lượn quanh các đảo đá',
  },
  route: {
    length: 6000, limit: 50,
    zones: [{ from: 0, limit: 40 }, { from: 900, limit: 50 }, { from: 2950, limit: 60 }, { from: 3900, limit: 50 }, { from: 5000, limit: 40 }],
    blend: 90,
    segments: [
      { at: 0, id: 'ben', name: 'Cảng tàu Tuần Châu', terrain: sides(hlTown, hlSea), ground: HL_GROUND, pavement: 3.6, verge: 0.4,
        plants: [
          { kind: 'hl_coco', every: 17, d: [10.9, 11.2], side: 'right', onPavement: true, scale: [0.75, 0.95] },
          { kind: 'hl_flame', per100: 3, d: [22, 40], side: 'left', scale: [0.8, 1.15] },
          { kind: 'hl_tree', per100: 8, d: [30, 120], side: 'left', scale: [0.9, 1.5] },
          { kind: 'hl_coco', per100: 3, d: [22, 60], side: 'left', scale: [0.8, 1.2] },
          { kind: 'grass', per100: 50, d: [12, 24], side: 'left', h: [0.2, 0.45], tint: '#c4d490' },
        ] },
      { at: 900, id: 'baitho', name: 'Đường bao biển dưới núi Bài Thơ', terrain: sides(hlHill, hlSea), ground: { ...HL_GROUND, rock: { above: 18, tint: [0.9, 0.92, 0.88] } }, pavement: 3.6, verge: 0.4,
        plants: [
          { kind: 'hl_flame', every: 23, d: [10.6, 11], side: 'right', onPavement: true, scale: [0.7, 0.9] },
          { kind: 'hl_tree', per100: 16, d: [14, 70], side: 'left', scale: [0.8, 1.4] },
          { kind: 'hl_shrubfar', per100: 16, d: [40, 160], side: 'left', scale: [0.9, 1.8] },
          { kind: 'hl_coco', per100: 2, d: [12, 26], side: 'left', scale: [0.8, 1.1] },
          { kind: 'hl_bush', per100: 14, d: [11, 26], side: 'left', scale: [0.7, 1.3] },
        ] },
      { at: 1950, id: 'cang', name: 'Bến cá Hòn Gai', terrain: sides(hlTown, hlSea), ground: HL_GROUND, pavement: 3.6, verge: 0.4,
        plants: [
          { kind: 'hl_flame', per100: 2, d: [24, 40], side: 'left' },
          { kind: 'hl_tree', per100: 9, d: [26, 110], side: 'left', scale: [0.9, 1.4] },
        ] },
      { at: 2950, id: 'cau', name: 'Cầu Bãi Cháy', bridge: { rail: 'iron', color: '#e4e0d6', pier: 44 }, pavement: 1.1,
        terrain: sides((s, a, ry, level) => (a < 120 ? level - 6 : level - 6 + (a - 120) * 0.12), (s, a, ry, level) => level - 6), ground: HL_GROUND, plants: [
          { kind: 'hl_shrubfar', per100: 14, d: [170, 330], side: 'left', scale: [1.4, 2.6] },
        ] },
      { at: 3950, id: 'vinh', name: 'Ngắm vịnh Bãi Cháy', terrain: sides(hlHill, hlSea), ground: { ...HL_GROUND, rock: { above: 18, tint: [0.9, 0.92, 0.88] } }, pavement: 3.6, verge: 0.4,
        plants: [
          { kind: 'hl_coco', every: 19, d: [10.8, 11.2], side: 'right', onPavement: true, scale: [0.7, 0.9] },
          { kind: 'hl_tree', per100: 18, d: [13, 70], side: 'left', scale: [0.8, 1.5] },
          { kind: 'hl_flame', per100: 3, d: [13, 40], side: 'left' },
          { kind: 'hl_shrubfar', per100: 18, d: [40, 160], side: 'left', scale: [1, 2] },
          { kind: 'hl_bush', per100: 16, d: [10.6, 24], side: 'left' },
        ] },
      { at: 5000, id: 'dao', name: 'Đường xuyên đảo giữa vịnh', terrain: sides(hlSea, hlSea), ground: HL_GROUND, pavement: 2.6, verge: 0.4,
        plants: [
          { kind: 'hl_bush', per100: 8, d: [10.4, 12], scale: [0.6, 1] },
        ] },
    ],
    events: [
      { at: 120, kind: 'portgate', name: 'Cảng tàu khách Tuần Châu', clear: [6, 14] },
      { at: 250, span: 110, kind: 'junks', name: 'Thuyền buồm nâu trên vịnh' },
      { at: 470, span: 45, kind: 'stroll', name: 'Dạo bộ ven biển' },
      { at: 640, span: 44, kind: 'gate', name: 'Lạch giữa hai đảo đá' },
      { at: 830, kind: 'birds', name: 'Chim biển chao liệng', params: { d: 40, count: 14, height: 16, color: '#6a4a30', size: 1.6 } },
      { at: 1050, span: 80, kind: 'baitho', name: 'Núi Bài Thơ', lead: 1200, clear: [-44, -18] },
      { at: 1290, span: 36, kind: 'temple', name: 'Đền Đức ông Trần Quốc Nghiễn', clear: [-40, -7] },
      { at: 1450, span: 24, kind: 'promenadecafe', name: 'Quán cóc ven biển' },
      { at: 1610, span: 100, kind: 'kites', name: 'Thả diều sáo chiều hè' },
      { at: 1830, span: 60, kind: 'kayaks', name: 'Chèo kayak' },
      { at: 1990, span: 50, kind: 'incense', name: 'Hòn Đỉnh Hương', lead: 900 },
      { at: 2170, span: 70, kind: 'fleet', name: 'Bến thuyền cá Hòn Gai' },
      { at: 2360, span: 44, kind: 'fishmarket', name: 'Chợ hải sản đầu bến', clear: [7, 13] },
      { at: 2530, span: 50, kind: 'nets', name: 'Phơi lưới' },
      { at: 2680, span: 22, kind: 'squidcake', name: 'Chả mực Hạ Long' },
      { at: 2830, span: 70, kind: 'fleet', name: 'Thuyền câu mực' },
      { at: 3020, span: 500, kind: 'baichay', name: 'Cầu Bãi Cháy', lead: 1300, trail: 300 },
      { at: 3560, span: 100, kind: 'port', name: 'Cảng Cái Lân', lead: 1000 },
      { at: 3760, span: 130, kind: 'junks', name: 'Đội thuyền rời bến' },
      { at: 4020, span: 110, kind: 'floating', name: 'Làng chài trên vịnh', lead: 900 },
      { at: 4250, span: 90, kind: 'rowers', name: 'Đò chèo tay' },
      { at: 4420, span: 60, kind: 'trongmai', name: 'Hòn Trống Mái', lead: 1000, clear: [8, 12] },
      { at: 4640, span: 16, kind: 'deck', name: 'Đài ngắm vịnh', clear: [6, 20] },
      { at: 4780, span: 100, kind: 'junks', name: 'Buồm trong nắng' },
      { at: 4960, span: 40, kind: 'cave', name: 'Cửa hang ven vịnh', lead: 900, clear: [-40, -8] },
      { at: 5150, span: 90, kind: 'farms', name: 'Lồng bè nuôi cá' },
      { at: 5320, span: 60, kind: 'gate', name: 'Đảo đá sát đường' },
      { at: 5460, span: 50, kind: 'kayaks', name: 'Kayak quanh chân đảo' },
      { at: 5640, span: 110, kind: 'homecoming', name: 'Thuyền về bến' },
      { at: 5880, kind: 'birds', name: 'Đàn chim về tổ', params: { d: 50, count: 20, height: 18, color: '#e8e4dc', size: 1.2 } },
    ],
  },
  init: hlInit,
};
