// Local things people wear, carry and sit among. Built once per cast with the shapes handed over
// by people-assets.js; all of them share the avatars' single draw call.
import * as THREE from 'three';

export function localProps({ part, box, cyl, ball, soft, leaf, rod, gores, FIXED, TINT, LAMP, SLOT }) {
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
  // cloth face mask, ear loops and all
  const mask = new THREE.CylinderGeometry(1, 1, 0.62, 12, 3, true, -0.85, 1.7);
  add('facemask', [part(mask.scale(0.92, 1, 0.3).translate(0, 0, 0.82), '#ffffff', { ...HEAD, code: TINT, tex: 'cloth' })]);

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
  return list;
}
