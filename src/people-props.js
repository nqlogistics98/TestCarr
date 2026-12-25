// Local things people wear, carry and sit among. Built once per cast with the shapes handed over
// by people-assets.js; all of them share the avatars' single draw call.
import * as THREE from 'three';

export function localProps({ part, box, cyl, ball, soft, leaf, rod, gores, FIXED, TINT, TINT2, LAMP, SLOT }) {
  const list = {};
  const add = (name, parts, reach) => { list[name] = [parts, reach]; };
  const HEAD = { slot: SLOT.HEAD }, BACK = { slot: SLOT.BACK }, HANDR = { slot: SLOT.HAND_R };
  const straw = '#d8bd82', strawDark = '#a98b54', bamboo = '#b4935c', wood = '#8a5a33', dark = '#4a3524', steel = '#9aa0a6', white = '#e8e6e0';
  const lathe = (points, n = 18) => new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), n);
  let seed = 11;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  /* ----- hats: modelled around a unit head, scaled to each person ----- */
  // Vietnamese nón lá: a smooth straw cone with its bamboo rings showing
  add('nonla', [
    part(lathe([[2.25, 0.3], [1.55, 0.82], [0.8, 1.34], [0.04, 1.8]], 24), straw, { ...HEAD, tex: 'wicker' }),
    ...[[1.9, 0.56], [1.45, 0.89], [0.95, 1.24], [0.45, 1.56]].map(([r, y]) => part(new THREE.TorusGeometry(r, 0.022, 3, 24).rotateX(Math.PI / 2).translate(0, y, 0), strawDark, HEAD)),
    part(new THREE.TorusGeometry(2.25, 0.035, 3, 24).rotateX(Math.PI / 2).translate(0, 0.3, 0), strawDark, HEAD),
  ]);
  // the wide, low bamboo hat of the Li river boatmen and farmers
  add('widehat', [
    part(lathe([[2.75, 0.36], [1.9, 0.72], [1.05, 1.02], [0.55, 1.42], [0.04, 1.55]], 22), bamboo, { ...HEAD, tex: 'wicker' }),
    part(new THREE.TorusGeometry(2.75, 0.05, 3, 24).rotateX(Math.PI / 2).translate(0, 0.36, 0), dark, HEAD),
  ]);
  const dome = (r, sy, theta = Math.PI / 2) => new THREE.SphereGeometry(r, 14, 7, 0, Math.PI * 2, 0, theta).scale(1, sy, 1);
  // wound turban
  add('turban', [
    part(dome(1.05, 0.9).translate(0, 0.28, -0.05), '#ffffff', { ...HEAD, code: TINT, tex: 'cloth' }),
    ...[0, 1, 2, 3].map((i) => part(new THREE.TorusGeometry(1.0 - i * 0.04, 0.23, 6, 18).rotateX(Math.PI / 2 + (i % 2 ? 0.2 : -0.16)).translate(0, 0.22 + i * 0.17, -0.04), '#ffffff', { ...HEAD, code: TINT, tex: 'cloth' })),
  ]);
  // head cloth folded round the head with a knot (udeng, khăn vấn, Dao and H'Mông wraps)
  add('headwrap', [
    part(new THREE.CylinderGeometry(1.06, 1.08, 0.55, 18, 1, true).translate(0, 0.22, -0.03), '#ffffff', { ...HEAD, code: TINT, tex: 'cloth' }),
    part(dome(1.05, 0.55).translate(0, 0.48, -0.03), '#ffffff', { ...HEAD, code: TINT, tex: 'cloth' }),
    part(soft(0.5, 0.45, 0.32, 0.14, 0.25, 0.42, 1.0, { crumple: 0.03, n: 3 }), '#ffffff', { ...HEAD, code: TINT, tex: 'cloth' }),
  ]);
  // Arab ghutra with its black cords; a cloth fall behind and at the sides
  add('ghutra', [
    part(dome(1.1, 0.95).translate(0, 0.12, -0.04), '#ffffff', { ...HEAD, code: TINT, tex: 'cloth' }),
    part(new THREE.CylinderGeometry(1.1, 1.45, 1.55, 18, 3, true, Math.PI * 0.32, Math.PI * 1.36).translate(0, -0.62, -0.06), '#ffffff', { ...HEAD, code: TINT, tex: 'cloth' }),
    ...[0.42, 0.58].map((y) => part(new THREE.TorusGeometry(1.02, 0.07, 4, 20).rotateX(Math.PI / 2).translate(0, y, -0.04), '#111111', HEAD)),
  ]);
  // conical felt hat of Andean women, a low round crown with a brim
  add('bowler', [
    part(dome(0.95, 1.05).translate(0, 0.35, 0), '#ffffff', { ...HEAD, code: TINT }),
    part(cyl(1.6, 1.65, 0.09, 0, 0.36, 0, 20), '#ffffff', { ...HEAD, code: TINT }),
    part(cyl(0.97, 0.97, 0.18, 0, 0.5, 0, 16), '#1c1a18', HEAD),
  ]);
  // cloth face mask, ear loops and all: drawn round the cheeks and narrower under the chin
  const mask = new THREE.CylinderGeometry(1, 0.8, 0.6, 12, 3, true, -1.25, 2.5);
  add('facemask', [
    part(mask.scale(0.8, 1, 0.62).translate(0, 0, 0.46), '#ffffff', { ...HEAD, code: TINT, tex: 'cloth' }),
    ...[-1, 1].map((side) => part(rod([side * 0.76, 0.24, 0.66], [side * 0.98, 0.2, 0.02], 0.025, 3), '#d8d8d4', HEAD)),
  ]);

  /* ----- carried ----- */
  // quang gánh: a sprung bamboo pole on the right shoulder with a flat basket hanging at each end
  const pole = [], sx = -0.15, sy = 0.19;
  const curve = (z) => sy - (z * z) * 0.09;
  for (let i = -5; i < 5; i++) pole.push(part(rod([sx, curve(i * 0.19), i * 0.19], [sx, curve((i + 1) * 0.19), (i + 1) * 0.19], 0.019, 5), bamboo, { ...BACK, tex: 'wood' }));
  const goods = ['#c8321e', '#e8891a', '#6c8a2c', '#d9b21f'];
  for (const [end, hex, tint] of [[-0.9, goods[2], 0], [0.9, goods[1], 1]]) {
    const y = -0.66;
    for (let j = 0; j < 3; j++) {
      const a = (j / 3) * Math.PI * 2 + 0.5;
      pole.push(part(rod([sx, curve(end), end], [sx + Math.cos(a) * 0.23, y + 0.05, end + Math.sin(a) * 0.23], 0.004, 3), '#6a543a', BACK));
    }
    pole.push(part(cyl(0.25, 0.19, 0.09, sx, y, end, 16), straw, { ...BACK, tex: 'wicker' }));
    pole.push(part(new THREE.TorusGeometry(0.25, 0.012, 4, 20).rotateX(Math.PI / 2).translate(sx, y + 0.046, end), strawDark, BACK));
    for (let i = 0; i < 16; i++) {
      const a = rnd() * 6.28, r = Math.sqrt(rnd()) * 0.18;
      pole.push(part(ball(0.045 + rnd() * 0.012, sx + Math.cos(a) * r, y + 0.07 + (0.18 - r) * 0.35, end + Math.sin(a) * r, 6, 4), tint ? hex : i % 3 ? goods[2] : goods[0], BACK));
    }
  }
  add('ganh', pole, [[-1.4, -0.2, -1.4], [1.4, 2.6, 1.4]]);
  // gùi: the upland back basket, narrow at the foot
  add('gui', [
    part(lathe([[0.02, -0.3], [0.12, -0.3], [0.14, -0.08], [0.2, 0.2], [0.21, 0.22]], 14).translate(0, -0.02, -0.29), bamboo, { ...BACK, tex: 'wicker' }),
    part(new THREE.TorusGeometry(0.21, 0.016, 5, 18).rotateX(Math.PI / 2).translate(0, 0.2, -0.29), dark, BACK),
    ...[-0.09, 0.09].flatMap((x) => [part(rod([x, 0.15, -0.16], [x, 0.19, 0.0], 0.012), dark, BACK), part(rod([x, 0.19, 0.0], [x * 1.2, -0.05, 0.11], 0.012), dark, BACK)]),
    ...[...Array(14)].map((_, i) => part(leaf(0.07, 0.2).rotateX(-0.5 + rnd()).rotateY(i * 0.9).translate((rnd() - 0.5) * 0.22, 0.17 + rnd() * 0.04, -0.29 + (rnd() - 0.5) * 0.18), i % 3 ? '#5c7a2e' : '#8aa04a', BACK)),
  ]);
  // a tray of offerings or a metal water pot carried on the head
  add('headbasket', [
    part(cyl(1.9, 1.35, 0.55, 0, 1.3, 0, 18), bamboo, { ...HEAD, tex: 'wicker' }),
    ...[...Array(18)].map((_, i) => part(ball(0.34 + rnd() * 0.12, Math.cos(i * 2.4) * Math.sqrt(i / 18) * 1.5, 1.68 + (18 - i) * 0.035, Math.sin(i * 2.4) * Math.sqrt(i / 18) * 1.5, 6, 4), ['#e8891a', '#d9b21f', '#c8321e', '#f2e9d8', '#6c8a2c'][i % 5], HEAD)),
  ]);
  add('headpot', [
    part(lathe([[0.02, 1.02], [1.0, 1.1], [1.55, 1.8], [1.35, 2.45], [0.6, 2.8], [0.55, 3.05], [0.85, 3.15]], 16), '#c0894a', HEAD),
  ]);
  // alms bowl held at the waist
  add('almsbowl', [
    part(lathe([[0.01, 0], [0.08, 0.01], [0.135, 0.09], [0.115, 0.17], [0.1, 0.18]], 16).translate(0, 0.98, 0.3), '#1b1918'),
    part(cyl(0.1, 0.1, 0.02, 0, 1.165, 0.3, 14), '#2a2624'),
  ]);

  /* ----- pavement life ----- */
  // the low plastic stool and table of South-East Asian pavement cafés
  add('stool', [
    part(box(0.3, 0.035, 0.3, 0, 0.268, 0), '#ffffff', { code: TINT }),
    ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, z]) => part(rod([x * 0.16, 0, z * 0.16], [x * 0.12, 0.26, z * 0.12], 0.018, 4), '#ffffff', { code: TINT })),
  ]);
  add('lowtable', [
    part(box(0.55, 0.03, 0.55, 0, 0.44, 0), '#ffffff', { code: TINT }),
    ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, z]) => part(rod([x * 0.25, 0, z * 0.25], [x * 0.22, 0.44, z * 0.22], 0.02, 4), '#ffffff', { code: TINT })),
    ...[[-0.14, -0.1], [0.13, 0.08], [0.08, -0.16]].flatMap(([x, z], i) => [
      part(cyl(0.035, 0.028, 0.1, x, 0.51, z, 8), i ? '#c9b27a' : '#6a3f22'),
      part(cyl(0.05, 0.05, 0.008, x, 0.46, z, 10), white),
    ]),
    part(cyl(0.085, 0.05, 0.055, -0.12, 0.482, 0.14, 12), '#dfe6ea'),
  ]);
  // Chinese chess on a folding table
  add('chessboard', [
    part(box(0.6, 0.025, 0.6, 0, 0.5, 0), '#caa56a', { tex: 'wood' }),
    ...[...Array(9)].map((_, i) => part(box(0.5, 0.002, 0.004, 0, 0.514, -0.22 + i * 0.055), '#3a2a18')),
    ...[...Array(9)].map((_, i) => part(box(0.004, 0.002, 0.44, -0.22 + i * 0.055, 0.514, 0), '#3a2a18')),
    ...[...Array(22)].map((_, i) => part(cyl(0.022, 0.022, 0.014, -0.22 + Math.floor(rnd() * 9) * 0.055, 0.52, -0.22 + Math.floor(rnd() * 9) * 0.055, 10), i % 2 ? '#e9dcc0' : '#8c2b1e')),
    ...[[-1, -1], [1, 1]].map(([x, z]) => part(rod([x * 0.24, 0, z * 0.24], [-x * 0.18, 0.49, -z * 0.18], 0.016), '#4a4f55')),
  ]);
  // goods spread on a mat on the ground: greens, fruit, roots and fish on woven trays
  const mat = [part(box(1.5, 0.012, 0.95, 0, 0.006, 0), '#9a8a68', { tex: 'wicker' })];
  const tray = (x, z, hex, r, n, size) => {
    mat.push(part(cyl(r, r * 0.86, 0.06, x, 0.042, z, 16), straw, { tex: 'wicker' }));
    for (let i = 0; i < n; i++) {
      const a = rnd() * 6.28, d = Math.sqrt(rnd()) * (r - size);
      mat.push(part(ball(size * (0.8 + rnd() * 0.4), x + Math.cos(a) * d, 0.08 + size * 0.5 + (r - d) * 0.1, z + Math.sin(a) * d, 6, 4), hex));
    }
  };
  tray(-0.48, 0.18, '#c8321e', 0.22, 24, 0.04);
  tray(0.02, 0.22, '#e8a51a', 0.21, 20, 0.045);
  tray(0.5, 0.15, '#8a3a6a', 0.2, 16, 0.045);
  tray(0.34, -0.25, '#d8c49a', 0.2, 14, 0.05);
  mat.push(part(cyl(0.24, 0.2, 0.05, -0.3, 0.037, -0.24, 16), straw, { tex: 'wicker' }));
  for (let i = 0; i < 26; i++) mat.push(part(leaf(0.06, 0.24).rotateX(1.45).rotateY(rnd() * 0.7 - 0.35).translate(-0.3 + (rnd() - 0.5) * 0.3, 0.075 + rnd() * 0.05, -0.36 + rnd() * 0.1), i % 3 ? '#4f8a2a' : '#79a63a'));
  add('mat', mat);
  // fishing net heaped for mending, with its floats
  const net = [];
  for (let i = 0; i < 46; i++) {
    const a = [(rnd() - 0.5) * 1.3, 0.02 + rnd() * 0.16, (rnd() - 0.5) * 0.9];
    const b = [a[0] + (rnd() - 0.5) * 0.7, 0.02 + rnd() * 0.14, a[2] + (rnd() - 0.5) * 0.6];
    net.push(part(rod(a, b, 0.006, 3), i % 4 ? '#3f6e62' : '#2f5a7a'));
    if (i % 6 === 0) net.push(part(ball(0.035, ...b, 6, 4), '#d8702a'));
  }
  net.push(part(soft(0.7, 0.09, 0.5, 0.04, 0, 0.05, 0, { crumple: 0.03, n: 8 }), '#3c6258', { tex: 'wicker' }));
  add('net', net);
  // a woven basket of produce set down on the ground
  add('basket', [
    part(lathe([[0.02, 0], [0.17, 0.01], [0.23, 0.24], [0.24, 0.26]], 14), bamboo, { tex: 'wicker' }),
    part(new THREE.TorusGeometry(0.235, 0.015, 5, 18).rotateX(Math.PI / 2).translate(0, 0.255, 0), dark),
    ...[...Array(20)].map(() => part(ball(0.045 + rnd() * 0.015, (rnd() - 0.5) * 0.3, 0.22 + rnd() * 0.06, (rnd() - 0.5) * 0.3, 6, 4), '#ffffff', { code: TINT })),
  ]);
  // a charcoal grill with skewers and corn, for night food
  add('grill', [
    part(box(0.62, 0.14, 0.3, 0, 0.45, 0), '#2a2a2c'),
    part(box(0.56, 0.012, 0.24, 0, 0.526, 0), '#ff5a18', { code: LAMP }),
    ...[-0.26, 0.26].flatMap((x) => [-0.11, 0.11].map((z) => part(rod([x, 0, z], [x, 0.4, z], 0.012, 4), '#2a2a2c'))),
    ...[...Array(8)].map((_, i) => part(cyl(0.022, 0.018, 0.2, 0, 0, 0, 6).rotateX(Math.PI / 2).translate(-0.24 + i * 0.068, 0.555, 0), i % 3 ? '#b8862e' : '#8a3a1a')),
  ], [[-0.6, -0.2, -0.6], [0.6, 1.0, 0.6]]);
  // a kite on a long line from the flyer's hands
  const kx = 1.2, ky = 9.5, kz = 6.5;
  const sail = new THREE.BufferGeometry();
  const T = [kx, ky + 0.62, kz + 0.12], L = [kx - 0.45, ky + 0.12, kz], R = [kx + 0.45, ky + 0.12, kz], Bt = [kx, ky - 0.6, kz - 0.1];
  sail.setAttribute('position', new THREE.Float32BufferAttribute([...T, ...L, ...R, ...L, ...Bt, ...R], 3));
  sail.setAttribute('uv', new THREE.Float32BufferAttribute([0.5, 1, 0, 0.5, 1, 0.5, 0, 0.5, 0.5, 0, 1, 0.5], 2));
  sail.computeVertexNormals();
  const tail = [];
  for (let i = 0; i < 9; i++) tail.push(part(rod([kx + Math.sin(i * 0.9) * 0.14, ky - 0.6 - i * 0.22, kz - 0.1 - i * 0.05], [kx + Math.sin((i + 1) * 0.9) * 0.14, ky - 0.82 - i * 0.22, kz - 0.15 - i * 0.05], 0.014, 3), i % 2 ? '#f0e4c8' : '#c8321e'));
  add('kite', [
    part(sail, '#ffffff', { code: TINT, tex: 'cloth' }),
    part(rod(T, Bt, 0.012, 3), dark), part(rod(L, R, 0.012, 3), dark),
    part(rod([0, 1.22, 0.36], [kx, ky - 0.15, kz - 0.04], 0.0035, 3), '#dfe4e8'),
    ...tail,
  ], [[-1, -0.2, -1], [3, 11, 8]]);

  /* ----- head cloths and hats of the destinations ----- */
  const cloth = (extra) => ({ ...HEAD, code: TINT, tex: 'cloth', ...extra });
  const tube = (r0, r1, h, y, z, n, open = true, from = 0, sweep = Math.PI * 2) => new THREE.CylinderGeometry(r0, r1, h, n, 1, open, from, sweep).translate(0, y, z);
  const ring = (r, t, y, z = 0, n = 20) => new THREE.TorusGeometry(r, t, 4, n).rotateX(Math.PI / 2).translate(0, y, z);
  // the fall of a head cloth: behind and beside the face, open in front
  const fall = (r0, r1, h, top) => new THREE.CylinderGeometry(r0, r1, h, 18, 3, true, Math.PI * 0.33, Math.PI * 1.34).translate(0, top - h / 2, -0.08);
  // headscarf, odhni, veil: one cloth over the head and down the back, open in an oval round the face,
  // drawn close under the chin and spread on the shoulders
  const scarf = new THREE.BufferGeometry();
  const rows_ = [[1.12, 0.05], [0.92, 0.72], [0.45, 1.08], [0.18, 1.13], [-0.2, 1.15], [-0.6, 1.14], [-1.05, 1.09], [-1.42, 0.97], [-1.85, 1.04], [-2.5, 1.4], [-3.05, 1.34]];
  const around = 12, sv = [], su = [], si = [];
  for (const [y, r] of rows_) {
    const t = (y + 0.6) / 0.83, open = Math.abs(t) < 1 ? Math.PI * 0.29 * Math.sqrt(1 - t * t) : 0;
    const wide = 1 + 0.2 * Math.min(1, Math.max(0, (-1.4 - y) / 0.8));
    for (let i = 0; i <= around; i++) {
      const a = open + (i / around) * (Math.PI * 2 - open * 2);
      sv.push(Math.sin(a) * r * wide, y, Math.cos(a) * r * 0.93 - 0.08);
      su.push(i / around, (y + 3.05) / 4.2);
    }
  }
  for (let j = 0; j < rows_.length - 1; j++) for (let i = 0; i < around; i++) {
    const a = j * (around + 1) + i, b = a + around + 1;
    si.push(a, b, a + 1, a + 1, b, b + 1);
  }
  scarf.setAttribute('position', new THREE.Float32BufferAttribute(sv, 3));
  scarf.setAttribute('uv', new THREE.Float32BufferAttribute(su, 2));
  scarf.setIndex(si);
  scarf.computeVertexNormals();
  add('veil', [part(scarf, '#ffffff', cloth())]);
  // the red-and-white shemagh with its black cords
  add('shemagh', [
    part(new THREE.SphereGeometry(1.11, 12, 5, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.95, 1).translate(0, 0.12, -0.04), '#ffffff', { ...HEAD, print: 0 }),
    part(new THREE.CylinderGeometry(1.11, 1.48, 1.6, 12, 2, true, Math.PI * 0.33, Math.PI * 1.34).translate(0, -0.64, -0.08), '#ffffff', { ...HEAD, print: 0 }),
    ...[0.42, 0.58].map((y) => part(new THREE.TorusGeometry(1.03, 0.07, 3, 14).rotateX(Math.PI / 2).translate(0, y, -0.04), '#111111', HEAD)),
  ]);
  // the open half helmet of a motorbike rider, with its chin strap
  add('motohelmet', [
    part(new THREE.SphereGeometry(1.06, 14, 7, 0, Math.PI * 2, 0, Math.PI * 0.52).scale(1, 0.98, 1.1).translate(0, 0.1, -0.05), '#ffffff', { ...HEAD, code: TINT }),
    part(box(1.1, 0.1, 0.34, 0, 0.14, 1.1), '#1c1d20', HEAD),
    ...[-1, 1].map((side) => part(rod([side * 0.98, 0.05, -0.12], [side * 0.5, -1.38, 0.42], 0.024, 3), '#17181a', HEAD)),
  ]);
  add('fez', [
    part(tube(0.78, 0.94, 0.95, 0.83, -0.05, 16, false), '#ffffff', cloth()),
    part(rod([0, 1.33, -0.05], [0.55, 1.24, -0.55], 0.035, 3), '#101012', HEAD),
    part(rod([0.55, 1.24, -0.55], [0.62, 0.62, -0.66], 0.08, 4), '#101012', HEAD),
  ]);
  // Nepali dhaka topi: a soft cap, taller at the front, of hand-woven cloth
  const topi = new THREE.CylinderGeometry(0.72, 1.04, 0.8, 16, 2, false);
  const tp = topi.attributes.position;
  for (let i = 0; i < tp.count; i++) if (tp.getY(i) > 0.1) tp.setY(i, tp.getY(i) + tp.getZ(i) * 0.24);
  topi.computeVertexNormals();
  add('dhaka', [part(topi.translate(0, 0.72, -0.05), '#ffffff', { ...HEAD, print: 3 })]);
  // gaucho boina, the Provençal béret
  add('beret', [
    part(dome(1.3, 0.4).translate(0.14, 0.38, -0.08), '#ffffff', cloth()),
    part(tube(1.3, 1.02, 0.2, 0.3, -0.06, 18), '#ffffff', cloth()),
    part(rod([0.14, 0.86, -0.08], [0.16, 1.02, -0.08], 0.05, 4), '#101012', HEAD),
  ]);
  // felt stockman's hat with a wide brim; also the straw trilby of Lisbon
  add('felthat', [
    part(dome(0.95, 0.75).translate(0, 0.72, 0), '#ffffff', cloth()),
    part(tube(0.95, 1.0, 0.56, 0.45, 0, 18), '#ffffff', cloth()),
    part(tube(1.02, 1.05, 0.17, 0.3, 0, 18), '#3a2a1c', HEAD),
    part(tube(1.0, 1.85, 0.12, 0.2, 0, 22), '#ffffff', cloth()),
  ]);
  add('sombrero', [
    part(dome(0.85, 0.9).translate(0, 1.05, 0), '#d9bd7a', { ...HEAD, tex: 'wicker' }),
    part(tube(0.85, 1.02, 0.9, 0.62, 0, 18), '#d9bd7a', { ...HEAD, tex: 'wicker' }),
    part(tube(1.02, 1.04, 0.18, 0.3, 0, 18), '#ffffff', cloth()),
    part(tube(1.02, 2.5, 0.06, 0.2, 0, 24), '#d9bd7a', { ...HEAD, tex: 'wicker' }),
    part(ring(2.52, 0.11, 0.24, 0, 28), '#c8a866', { ...HEAD, tex: 'wicker' }),
  ]);
  // Andean chullo: knitted, with ear flaps and a bobble
  add('chullo', [
    part(dome(1.06, 1.12).translate(0, 0.16, -0.02), '#ffffff', { ...HEAD, print: 3 }),
    ...[-1, 1].map((side) => part(soft(0.14, 1.15, 0.6, 0.06, side * 1.05, -0.28, -0.06, { taper: 0.55, crumple: 0, n: 3 }), '#ffffff', { ...HEAD, print: 3 })),
    part(ball(0.24, 0, 1.45, -0.02, 6, 5), '#ffffff', cloth()),
  ]);
  // the flat montera of Chinchero
  add('montera', [
    part(tube(1.62, 1.72, 0.2, 0.42, 0, 20, false), '#ffffff', cloth()),
    part(tube(1.05, 1.1, 0.42, 0.24, 0, 16), '#161214', HEAD),
    part(ring(1.62, 0.09, 0.54), '#d8b23a', HEAD),
    part(tube(0.5, 0.95, 0.2, 0.6, 0, 14, false), '#ffffff', cloth()),
  ]);
  // the tall white stovepipe hat of Cusco's market women
  add('tallhat', [
    part(tube(0.82, 0.98, 1.3, 0.98, -0.03, 18, false), '#ffffff', cloth()),
    part(tube(1.0, 1.02, 0.22, 0.45, -0.03, 18), '#2a211c', HEAD),
    part(tube(1.55, 1.58, 0.09, 0.32, -0.03, 20, false), '#ffffff', cloth()),
  ]);
  // flower crowns: white and pink of the islands, marigolds of the Day of the Dead
  const crown = (name, colours, size) => add(name, [
    part(ring(1.04, 0.11, 0.5, -0.04, 18), '#3f6b2e', HEAD),
    ...[...Array(17)].map((_, i) => {
      const a = (i / 17) * Math.PI * 2;
      return part(ball(size * (0.85 + rnd() * 0.3), Math.cos(a) * 1.08, 0.53 + rnd() * 0.12, Math.sin(a) * 1.08 - 0.04, 5, 3), colours[i % colours.length], HEAD);
    }),
  ]);
  crown('crown', ['#f6f1e4', '#f6f1e4', '#e0447a', '#f6f1e4', '#f2b21c'], 0.22);
  crown('marigolds', ['#e9820e', '#f0a012', '#d8600a', '#b8201c', '#e9820e'], 0.27);
  // a tiare behind the ear
  add('tiare', [...[...Array(5)].map((_, i) => part(ball(0.13, -1.02, 0.02 + Math.sin(i * 1.26) * 0.15, 0.12 + Math.cos(i * 1.26) * 0.15, 5, 3), '#f8f4ea', HEAD)), part(ball(0.09, -1.1, 0.02, 0.12, 5, 3), '#f0c020', HEAD)]);

  /* ----- worn about the neck and back ----- */
  add('lei', [...Array(22)].map((_, i) => {
    const a = (i / 22) * Math.PI * 2, front = Math.max(0, Math.cos(a));
    return part(ball(0.025 + rnd() * 0.007, Math.sin(a) * (0.085 + front * 0.03), 0.165 - front * front * 0.19, -0.025 + Math.cos(a) * 0.1 + front * 0.05, 5, 3), ['#f4efe2', '#e8508a', '#f4efe2', '#f0b41e'][i % 4], BACK);
  }));
  // the wide beaded collar of the Maasai
  add('beads', [[0.092, '#f2efe6', 0.176], [0.108, '#1d4a9a', 0.162], [0.124, '#c22a1c', 0.15], [0.138, '#f2efe6', 0.14], [0.15, '#e8a51a', 0.132]].map(([r, hex, y]) =>
    part(new THREE.TorusGeometry(r, 0.0085, 3, 14).rotateX(Math.PI / 2 - 0.24).scale(1, 1, 0.98).translate(0, y, -0.02), hex, BACK)));
  // the hood of a djellaba, lying down the back
  add('hood', [part(new THREE.ConeGeometry(0.11, 0.25, 10, 3, true).rotateX(Math.PI - 0.1).scale(1, 1, 0.36).translate(0, 0.01, -0.135), '#ffffff', { ...BACK, code: TINT, tex: 'cloth' })]);
  // a baby or a load carried in the woven lliclla
  add('manta', [
    part(soft(0.34, 0.3, 0.2, 0.09, 0, -0.06, -0.2, { taper: 0.12, crumple: 0.012, n: 4 }), '#ffffff', { ...BACK, print: 3 }),
    ...[-1, 1].map((side) => part(rod([side * 0.13, -0.02, -0.14], [side * 0.03, 0.12, 0.11], 0.028), '#ffffff', { ...BACK, print: 3 })),
  ]);

  /* ----- in the hand ----- */
  // herding staff, planted at the walker's side
  add('staff', [part(rod([0.0, -0.9, 0.06], [-0.02, 0.68, -0.02], 0.017, 5), '#7a5a34', { ...HANDR, tex: 'wood' })], [[-1, -0.2, -1], [1, 2.6, 1]]);
  // a falcon on the glove
  add('falcon', [
    part(soft(0.1, 0.075, 0.085, 0.035, 0.0, 0.0, 0.02, { n: 3, crumple: 0 }), '#4a3520', HANDR),
    part(new THREE.SphereGeometry(0.075, 10, 8).scale(0.85, 1.5, 0.9).rotateX(0.35).translate(0, 0.15, 0.0), '#5a4636', HANDR),
    part(new THREE.SphereGeometry(0.065, 8, 6).scale(0.7, 1.25, 0.6).rotateX(0.35).translate(0, 0.13, 0.04), '#cdbb9c', HANDR),
    part(ball(0.043, 0, 0.29, 0.045, 8, 6), '#3a2c22', HANDR),
    part(new THREE.ConeGeometry(0.014, 0.04, 6).rotateX(Math.PI / 2 + 0.5).translate(0, 0.282, 0.095), '#d8a82a', HANDR),
    ...[-0.028, 0.028].map((x) => part(rod([x, 0.14, -0.06], [x * 0.6, -0.04, -0.2], 0.016, 4), '#3a2c22', HANDR)),
  ]);

  /* ----- under the arm and played ----- */
  // surfboard carried along the hip
  const board = new THREE.SphereGeometry(1, 18, 12).scale(0.038, 0.27, 0.98);
  add('surfboard', [
    part(board.translate(-0.27, 0.16, 0.02), '#ffffff', { slot: SLOT.HIP, code: TINT }),
    part(box(0.008, 0.035, 1.55, -0.309, 0.16, 0.02), '#e8e6e0', { slot: SLOT.HIP }),
    part(box(0.012, 0.12, 0.09, -0.27, 0.34, -0.74), '#20242a', { slot: SLOT.HIP }),
  ], [[-1.3, -0.2, -1.3], [1.3, 2.4, 1.3]]);
  const lute = (name, size) => {
    const k = size, at = (g) => g.scale(k, k, k).rotateZ(0.32).translate(-0.06, -0.2, 0.17);
    add(name, [
      part(at(new THREE.CylinderGeometry(0.16, 0.16, 0.085, 18).rotateX(Math.PI / 2).translate(-0.12, 0, 0)), '#b4722c', { ...BACK, tex: 'wood' }),
      part(at(new THREE.CylinderGeometry(0.12, 0.12, 0.09, 16).rotateX(Math.PI / 2).translate(0.09, 0, 0)), '#b4722c', { ...BACK, tex: 'wood' }),
      part(at(new THREE.CylinderGeometry(0.045, 0.045, 0.094, 12).rotateX(Math.PI / 2).translate(-0.01, 0, 0)), '#1a120c', BACK),
      part(at(box(0.42, 0.05, 0.035, 0.38, 0, 0.035)), '#4a2c18', { ...BACK, tex: 'wood' }),
      part(at(box(0.11, 0.075, 0.028, 0.63, 0, 0.035)), '#2c1a0e', BACK),
      part(at(box(0.66, 0.004, 0.004, 0.23, 0.008, 0.058)), '#d8d4c8', BACK),
    ]);
  };
  lute('guitar', 1);
  lute('ukulele', 0.62);
  add('drum', [
    part(cyl(0.17, 0.17, 0.3, -0.02, -0.34, 0.3, 18), '#ffffff', { ...BACK, code: TINT }),
    ...[-0.19, -0.49].map((y) => part(new THREE.TorusGeometry(0.172, 0.012, 4, 22).rotateX(Math.PI / 2).translate(-0.02, y, 0.3), steel, BACK)),
    part(cyl(0.165, 0.165, 0.006, -0.02, -0.185, 0.3, 18), '#e9e2d0', BACK),
    part(rod([0.1, 0.12, -0.02], [0.02, -0.2, 0.17], 0.018), '#2c2420', BACK),
  ]);
  // round flat breads on a wooden rack, carried on the head in Cairo
  add('breadtray', [
    ...[-3.4, -1.7, 0, 1.7, 3.4].map((z) => part(box(11.4, 0.22, 0.55, 0, 1.22, z), '#b8955c', { ...HEAD, tex: 'wood' })),
    ...[-5.6, 5.6].map((x) => part(box(0.55, 0.3, 7.6, x, 1.27, 0), '#8a6a3c', { ...HEAD, tex: 'wood' })),
    ...[...Array(12)].map((_, i) => part(new THREE.SphereGeometry(1.5, 7, 4).scale(1, 0.32, 1).translate(-3.9 + (i % 4) * 2.6 + rnd() * 0.3, 1.7 + rnd() * 0.25, -2.4 + Math.floor(i / 4) * 2.4), i % 3 ? '#c88a3c' : '#dca858', HEAD)),
  ]);

  /* ----- stalls, tables and workplaces ----- */
  const legs = (w, d, h, hex) => [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, z]) => part(rod([x * w, 0, z * d], [x * w * 0.92, h, z * d * 0.92], 0.02, 4), hex));
  // chess or draughts, dominoes, backgammon
  add('chesstable', [
    part(box(0.66, 0.035, 0.66, 0, 0.56, 0), '#7a5232', { tex: 'wood' }),
    part(box(0.464, 0.003, 0.464, 0, 0.578, 0), '#e2cfa4'),
    ...[...Array(32)].map((_, i) => part(box(0.058, 0.003, 0.058, -0.203 + ((i % 4) * 2 + (Math.floor(i / 4) % 2)) * 0.058, 0.5805, -0.203 + Math.floor(i / 4) * 0.058), '#3a2416')),
    ...[...Array(16)].map((_, i) => part(cyl(0.013, 0.019, 0.04 + rnd() * 0.03, -0.203 + Math.floor(rnd() * 8) * 0.058, 0.61, -0.203 + Math.floor(rnd() * 8) * 0.058, 8), i % 2 ? '#efe6d0' : '#1c1410')),
    ...legs(0.26, 0.26, 0.55, '#3a2a1c'),
  ]);
  add('domino', [
    part(box(0.72, 0.04, 0.72, 0, 0.62, 0), '#2f6a52', { tex: 'cloth' }),
    ...[...Array(22)].map((_, i) => part(box(0.028, 0.014, 0.056, 0, 0, 0).rotateY(Math.floor(rnd() * 4) * 1.57 + rnd() * 0.2).translate(-0.2 + (i % 8) * 0.055 + rnd() * 0.02, 0.648, -0.1 + Math.floor(i / 8) * 0.1 + rnd() * 0.03), '#f0ead8')),
    ...legs(0.31, 0.31, 0.6, '#6a4626'),
  ]);
  add('tavla', [
    part(box(0.62, 0.045, 0.46, 0, 0.55, 0), '#6a3a1e', { tex: 'wood' }),
    ...[...Array(12)].map((_, i) => part(new THREE.ConeGeometry(0.02, 0.15, 3).rotateX(i % 2 ? Math.PI / 2 : -Math.PI / 2).scale(1, 0.12, 1).translate(-0.25 + Math.floor(i / 2) * 0.1, 0.576, i % 2 ? -0.13 : 0.13), i % 4 < 2 ? '#e8d6ac' : '#1f4a3a')),
    ...[...Array(14)].map((_, i) => part(cyl(0.018, 0.018, 0.012, -0.25 + Math.floor(rnd() * 6) * 0.1, 0.582, (rnd() - 0.5) * 0.3, 10), i % 2 ? '#efe6d0' : '#2a1a10')),
    ...[-0.09, 0.11].map((x) => part(cyl(0.03, 0.022, 0.085, x, 0.615, 0.19, 8), '#a8321c')),
    ...legs(0.24, 0.17, 0.54, '#3a2a1c'),
  ]);
  add('boules', [
    ...[[0, 0], [0.34, 0.2], [-0.25, 0.35], [0.5, -0.15], [-0.45, -0.1], [0.12, 0.55]].map(([x, z], i) => part(ball(0.045, x, 0.045, z, 10, 8), i % 2 ? '#8c9298' : '#62666c')),
    part(ball(0.018, 0.1, 0.018, 0.14, 8, 6), '#d8a020'),
  ]);
  // easel with a half-finished view
  add('easel', [
    part(rod([-0.34, 0, 0.1], [-0.05, 1.62, -0.02], 0.018, 4), wood), part(rod([0.34, 0, 0.1], [0.05, 1.62, -0.02], 0.018, 4), wood), part(rod([0, 0, -0.42], [0, 1.55, -0.04], 0.018, 4), wood),
    part(box(0.62, 0.5, 0.025, 0, 1.18, 0.055), '#f2eee2'),
    part(box(0.56, 0.18, 0.004, 0, 1.31, 0.07), '#8fb8d8'), part(box(0.56, 0.11, 0.004, 0, 1.165, 0.07), '#c08a5a'), part(box(0.56, 0.12, 0.004, 0, 1.05, 0.07), '#3a6a7a'),
    part(box(0.16, 0.13, 0.005, -0.1, 1.21, 0.072), '#e8ddc4'), part(box(0.1, 0.08, 0.006, 0.13, 1.19, 0.072), '#a8482c'),
    part(box(0.66, 0.025, 0.07, 0, 0.91, 0.07), wood),
  ]);
  // backstrap loom: the warp stretched from a post to the weaver's waist
  const warp = new THREE.PlaneGeometry(0.5, 1.15, 1, 1).rotateX(-Math.PI / 2 - 0.24).translate(0, 0.5, 0.82);
  add('loom', [
    part(warp, '#ffffff', { print: 3 }),
    part(rod([0, 0, 1.43], [0, 0.72, 1.4], 0.035), dark),
    ...[0.27, 0.82, 1.37].map((z) => part(rod([-0.29, 0.37 + (z - 0.27) * 0.245, z], [0.29, 0.37 + (z - 0.27) * 0.245, z], 0.016), wood)),
  ]);
  // upright carpet loom with the half-woven rug
  add('carpet', [
    ...[-0.72, 0.72].map((x) => part(box(0.07, 1.75, 0.07, x, 0.87, 0), wood, { tex: 'wood' })),
    ...[0.2, 1.68].map((y) => part(box(1.55, 0.08, 0.08, 0, y, 0), wood, { tex: 'wood' })),
    part(new THREE.PlaneGeometry(1.24, 0.84).translate(0, 0.66, 0.05), '#ffffff', { print: 3 }),
    part(new THREE.PlaneGeometry(1.24, 0.84).translate(0, 0.66, -0.01).rotateY(0), '#ffffff', { print: 3 }),
    ...[...Array(32)].map((_, i) => part(rod([-0.6 + i * 0.039, 1.08, 0.02], [-0.6 + i * 0.039, 1.66, 0.02], 0.0025, 3), '#e8e0c8')),
  ]);
  // a tea seller's counter with his kettle and glasses
  add('chaistall', [
    part(box(1.05, 0.8, 0.5, 0, 0.4, 0), '#ffffff', { code: TINT, tex: 'wood' }), part(box(1.15, 0.04, 0.6, 0, 0.82, 0), wood, { tex: 'wood' }),
    part(cyl(0.11, 0.13, 0.05, -0.28, 0.865, 0, 12), '#202022'), part(cyl(0.085, 0.085, 0.02, -0.28, 0.895, 0, 12), '#ff6a20', { code: LAMP }),
    part(new THREE.SphereGeometry(0.13, 12, 10).scale(1, 0.82, 1).translate(-0.28, 1.0, 0), '#b88a48'),
    part(rod([-0.2, 1.0, 0.04], [-0.06, 1.11, 0.08], 0.016), '#b88a48'), part(new THREE.TorusGeometry(0.075, 0.009, 4, 12, Math.PI).translate(-0.28, 1.08, 0), '#202022'),
    ...[...Array(8)].map((_, i) => part(cyl(0.028, 0.022, 0.075, 0.06 + (i % 4) * 0.085, 0.878, -0.06 + Math.floor(i / 4) * 0.13, 8), '#9a5a2a')),
    ...[0.1, 0.27, 0.42].map((x) => part(cyl(0.065, 0.065, 0.14, x, 0.91, 0.19, 10), '#c8d0d4')),
  ]);
  // lamb spread on its cross over the embers, the Patagonian way
  add('asado', [
    part(cyl(0.5, 0.55, 0.05, 0, 0.025, 0, 14), '#6a6460'), part(cyl(0.34, 0.38, 0.04, 0, 0.06, 0, 12), '#e8601a', { code: LAMP }),
    ...[...Array(9)].map((_, i) => part(rod([(rnd() - 0.5) * 0.6, 0.06, (rnd() - 0.5) * 0.5], [(rnd() - 0.5) * 0.6, 0.11, (rnd() - 0.5) * 0.5], 0.028), '#2a2220')),
    part(rod([0, 0, -0.62], [0, 1.3, -0.3], 0.022), '#2c2c30'),
    ...[0.52, 1.02].map((y) => part(rod([-0.34, y, -0.62 + y * 0.245], [0.34, y, -0.62 + y * 0.245], 0.016), '#2c2c30')),
    part(soft(0.42, 0.62, 0.09, 0.04, 0, 0.78, -0.4, { taper: 0.18, crumple: 0.022, n: 4 }), '#8a3c18', { tex: 'cloth' }),
    ...[[-0.3, 1.06], [0.3, 1.06], [-0.27, 0.5], [0.27, 0.5]].map(([x, y]) => part(rod([x * 0.55, y > 0.8 ? 0.98 : 0.6, -0.4], [x, y, -0.62 + y * 0.245], 0.042), '#9a4a20')),
  ]);
  return list;
}
