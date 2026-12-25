/* ################################ SYDNEY: Paddington, The Rocks, the Harbour Bridge, Circular Quay and Bondi ################################ */
const SY_WALL = ['#f6ecd4', '#dce8e0', '#f6dccb', '#fdf8ea', '#cfdce8', '#ecd0a4'];
function terrace(b, v, rnd) {
  // a Paddington terrace: two floors of iron-lace verandah between party walls
  const w = 5.2, d = 7, wall = v % 3 === 2 ? 'brick#c87858' : `plaster${SY_WALL[v]}`, white = 'paint#f4f0e6';
  const iron = ['metal#20262a', 'metal#f0ece0', 'metal#24403a'][v % 3], lace = ['lattice#2a3034', 'lattice#f4f0e4', 'lattice#2c4a42'][v % 3];
  b.facade({ x0: -w / 2, x1: w / 2, y0: 0.5, z: 0, floors: 2, fh: 3.2, bays: 2, wall, win: 'window', ww: 0.48, wh: 0.72, frame: 'wood#f4f0e6', door: 0, doorFill: ['door#6a1c1c', 'door#1c3a5a', 'door#22482c'][v % 3], cornice: false });
  b.box(-w / 2, -0.4, -0.02, w / 2, 0.5, 0.02, 'stone#b8a488');
  for (const s of [-1, 1]) {
    b.quad(V(s * w / 2, -0.4, s > 0 ? 0 : -d), V(s * w / 2, -0.4, s > 0 ? -d : 0), V(s * w / 2, 6.9, s > 0 ? -d : 0), V(s * w / 2, 6.9, s > 0 ? 0 : -d), wall);
    // the party walls run forward and end in a scrolled cheek
    prism(b, [[0, -0.4], [0.32, -0.4], [0.32, 7.2], [0, 7.2]], s * w / 2 - 0.1, s * w / 2 + 0.1, white);
    prism(b, [[0.32, -0.4], [1.7, -0.4], [1.7, 0.85], [0.32, 1.5]], s * w / 2 - 0.08, s * w / 2 + 0.08, white);
  }
  b.quad(V(w / 2, -0.4, -d), V(-w / 2, -0.4, -d), V(-w / 2, 6.9, -d), V(w / 2, 6.9, -d), wall);
  // balcony floor, roof of striped corrugated iron, posts and the lace
  b.box(-w / 2, 3.6, 0, w / 2, 3.72, 1.55, 'wood#c8b49a', { bottom: true });
  const stripes = [['#8a3a2c', '#e8e0cc'], ['#3a5a4a', '#e8e0cc'], ['#8a9298', '#8a9298']][v % 3];
  for (let i = 0; i < 12; i++) {
    const x0 = -w / 2 + (i * w) / 12, x1 = x0 + w / 12, m = `metal${stripes[i % 2]}`;
    const pts = [[0.02, 6.75], [0.7, 6.55], [1.3, 6.25], [1.78, 5.85]];
    for (let k = 0; k < 3; k++) b.quad(V(x0, pts[k + 1][1], pts[k + 1][0]), V(x1, pts[k + 1][1], pts[k + 1][0]), V(x1, pts[k][1], pts[k][0]), V(x0, pts[k][1], pts[k][0]), m, { double: true });
  }
  for (const x of [-w / 2 + 0.2, 0, w / 2 - 0.2]) {
    b.cyl(x, 0, 1.6, 0.045, 0.045, 3.6, iron, { seg: 6 });
    b.cyl(x, 3.7, 1.5, 0.035, 0.035, 2.3, iron, { seg: 6 });
  }
  for (const [y, h] of [[3.72, 0.95], [5.5, 0.38], [3.25, 0.36]]) {
    b.quad(V(-w / 2 + 0.15, y, 1.52), V(w / 2 - 0.15, y, 1.52), V(w / 2 - 0.15, y + h, 1.52), V(-w / 2 + 0.15, y + h, 1.52), lace, { double: true });
    b.beam(V(-w / 2 + 0.15, y, 1.52), V(w / 2 - 0.15, y, 1.52), 0.05, iron);
    b.beam(V(-w / 2 + 0.15, y + h, 1.52), V(w / 2 - 0.15, y + h, 1.52), 0.05, iron);
  }
  // parapet with its little pediment and the chimneys
  b.box(-w / 2, 6.9, -0.25, w / 2, 7.55, 0.05, wall);
  b.box(-w / 2 - 0.06, 7.55, -0.3, w / 2 + 0.06, 7.72, 0.12, white);
  prism(b, [[-0.2, 7.72], [0.04, 7.72], [0.04, 8.05], [-0.2, 8.05]], -0.9, 0.9, wall);
  b.quad(V(-w / 2, 7.2, -0.3), V(w / 2, 7.2, -0.3), V(w / 2, 8.3, -d / 2), V(-w / 2, 8.3, -d / 2), 'metal#9aa0a4', { double: true });
  b.quad(V(-w / 2, 8.3, -d / 2), V(w / 2, 8.3, -d / 2), V(w / 2, 6.9, -d), V(-w / 2, 6.9, -d), 'metal#9aa0a4', { double: true });
  b.box(w / 2 - 0.6, 7.3, -2.6, w / 2 + 0.1, 9.3, -2.0, 'brick#b86850');
  for (const x of [-0.45, -0.12]) b.cyl(w / 2 + x, 9.3, -2.3, 0.09, 0.07, 0.32, 'paint#b8603a', { seg: 7 });
  // front fence of iron palings
  for (let x = -w / 2 + 0.15; x < w / 2; x += 0.17) if (Math.abs(x + 1.2) > 0.55) b.box(x, 0, 2.1, x + 0.035, 0.95 + (Math.round(x * 6) % 2) * 0.06, 2.135, iron);
  b.box(-w / 2, 0.82, 2.09, -1.75, 0.87, 2.15, iron); b.box(-0.65, 0.82, 2.09, w / 2, 0.87, 2.15, iron);
  if (rnd() < 0.7) ball(b, rr(rnd, 0.2, 1.8), 0.35, 1.0, 0.42, pick(rnd, ['leaf#3a7032', 'leaf#5a8a36', 'leaf#2c5a30']), { seg: 8, steps: 5 });
}
// sandstone warehouses and old pubs of The Rocks
function rocksHouse(b, v, rnd) {
  const w = [11, 9, 13][v], floors = [3, 2, 4][v], fh = 3.4, H = floors * fh, d = 9;
  const stone = tinted(['stone#d8b47c', 'stone#c89c68', 'stone#e0c28c'][v]);
  b.facade({ x0: -w / 2, x1: w / 2, y0: 0, z: 0, floors, fh, bays: [4, 3, 5][v], wall: stone, win: v === 1 ? 'window' : 'archwindow', ww: 0.46, wh: 0.64, frame: 'wood#f0ead8', door: 1, doorFill: v === 1 ? 'shop' : 'door#2a4438', cornice: true });
  // the gable walls carry windows too: they show over every lower neighbour and down every lane
  for (const s of [-1, 1]) b.at(s * w / 2, 0, -d / 2, s * Math.PI / 2, () => b.facade({ x0: -d / 2, x1: d / 2, y0: 0, z: 0, floors, fh, bays: 3, wall: stone, win: 'window', ww: 0.34, wh: 0.52, frame: 'wood#f0ead8', cornice: true }));
  b.quad(V(w / 2, -0.4, -d), V(-w / 2, -0.4, -d), V(-w / 2, H, -d), V(w / 2, H, -d), stone);
  b.box(-w / 2 - 0.05, -0.4, -d - 0.05, w / 2 + 0.05, 0.25, 0.06, 'stone#8a7458');
  b.gable(0, H, -d / 2, w, d, 2.6, v === 1 ? 'metal#8a4a3a' : 'metal#6a747a', { wall: stone, over: 0.2 });
  for (const x of [-w / 2 + 0.7, w / 2 - 1.3]) {
    b.box(x, H + 0.4, -d / 2 - 0.8, x + 0.6, H + 3.6, -d / 2 - 0.2, 'brick#a86048');
    for (const dx of [0.16, 0.44]) b.cyl(x + dx, H + 3.6, -d / 2 - 0.5, 0.09, 0.07, 0.34, 'paint#b8603a', { seg: 6 });
  }
  if (v === 1) {
    // the pub's wide awning on posts, and its lamps
    b.quad(V(-w / 2 - 0.2, 3.0, 2.4), V(w / 2 + 0.2, 3.0, 2.4), V(w / 2 + 0.2, 3.7, 0.02), V(-w / 2 - 0.2, 3.7, 0.02), 'metal#3a5a48', { double: true });
    b.box(-w / 2 - 0.2, 2.72, 2.34, w / 2 + 0.2, 3.02, 2.46, 'paint#1c3a2c');
    for (let x = -w / 2; x <= w / 2; x += w / 3) { b.cyl(x, 0, 2.3, 0.06, 0.06, 2.8, 'wood#2a3a30', { seg: 6 }); ball(b, x, 2.5, 2.3, 0.13, { l: 'paint', c: '#ffd890', glow: 2.2 }, { seg: 8, steps: 5 }); }
  }
  if (v === 2) { b.box(-0.9, H - 0.2, 0.02, 0.9, H + 1.6, 0.1, stone); b.beam(V(0, H + 1.2, 0), V(0, H + 1.2, 1.5), 0.2, 'wood#4a3422'); }
}
// the Harbour Bridge arch, built along the road; (x, y, z) are relative to the deck at the middle of the span
function harbourArch(b, f, half, edge) {
  const SPAN = 440, steel = 'metal#7c8890', granite = 'stone#c2b8a6';
  const y0 = f.roadY(f.at), x0 = f.roadX(f.at);
  const P = (ds, d, dy) => V(f.roadX(f.at + ds) - x0 + d, f.roadY(f.at + ds) - y0 + dy, -ds);
  const lower = (u) => -26 + 88 * (1 - (2 * u - 1) ** 2);
  const upper = (u) => 22 + 56 * (1 - (2 * u - 1) ** 2);
  const N = 28, D = edge + 2.4;
  for (const side of [-1, 1]) {
    for (let i = 0; i < N; i++) {
      const u0 = i / N, u1 = (i + 1) / N, a = (u0 - 0.5) * SPAN, c = (u1 - 0.5) * SPAN, d = side * D;
      b.beam(P(a, d, lower(u0)), P(c, d, lower(u1)), 2.1, steel);
      b.beam(P(a, d, upper(u0)), P(c, d, upper(u1)), 1.5, steel);
      b.beam(P(a, d, lower(u0)), P(a, d, upper(u0)), 0.8, steel);
      b.beam(i < N / 2 ? P(a, d, upper(u0)) : P(a, d, lower(u0)), i < N / 2 ? P(c, d, lower(u1)) : P(c, d, upper(u1)), 0.65, steel);
      // hangers down to the deck, or posts up to it where the arch passes below
      if (i > 0 && lower(u0) > 2) b.beam(P(a, d - side * 0.9, 0), P(a, d - side * 0.9, lower(u0)), 0.34, steel);
      else if (i > 0 && lower(u0) < -3) b.beam(P(a, d, lower(u0)), P(a, d, -1.2), 0.7, steel);
    }
    b.beam(P(SPAN / 2, side * D, lower(1)), P(SPAN / 2, side * D, upper(1)), 0.8, steel);
  }
  // wind bracing overhead, only where a lorry can pass beneath
  for (let i = 0; i <= N; i++) {
    const u = i / N, a = (u - 0.5) * SPAN;
    if (upper(u) > 16) {
      b.beam(P(a, -D, upper(u)), P(a, D, upper(u)), 0.55, steel);
      if (i < N && upper((i + 1) / N) > 16) { b.beam(P(a, -D, upper(u)), P(a + SPAN / N, D, upper((i + 1) / N)), 0.35, steel); b.beam(P(a, D, upper(u)), P(a + SPAN / N, -D, upper((i + 1) / N)), 0.35, steel); }
    }
    if (lower(u) > 10) b.beam(P(a, -D, lower(u)), P(a, D, lower(u)), 0.5, steel);
    b.beam(P(a, -D, -1.5), P(a, D, -1.5), 0.8, steel);
  }
  // the four granite pylons with their stepped tops and tall slit windows
  for (const end of [-1, 1]) for (const side of [-1, 1]) {
    const ds = end * (SPAN / 2 + 9), d = side * (D + 5.5), c = P(ds, d, 0), foot = -32;
    const stage = (y, hw, hl, h) => b.box(c.x - hw, c.y + y, c.z - hl, c.x + hw, c.y + y + h, c.z + hl, granite);
    stage(foot, 6, 9, -foot + 2);
    stage(2, 4.6, 7, 24);
    stage(26, 5.0, 7.4, 1.4);
    stage(27.4, 4.0, 6.2, 10);
    stage(37.4, 4.4, 6.6, 1.2);
    stage(38.6, 3.0, 5.0, 3.4);
    for (const z of [-3.4, 0, 3.4]) { b.box(c.x - 4.65, c.y + 8, c.z + z - 0.55, c.x + 4.65, c.y + 20, c.z + z + 0.55, 'paint#3a3630'); b.box(c.x - 4.05, c.y + 29, c.z + z - 0.45, c.x + 4.05, c.y + 35.5, c.z + z + 0.45, 'paint#3a3630'); }
    b.cyl(c.x, c.y + 42, c.z, 0.12, 0.08, 9, 'metal#e8e8e4', { seg: 6 });
  }
}
// one vaulted shell of the Opera House: a foot at each side, a low tail and a tall pointed prow facing +z
function operaShell(W, H, L) {
  const out = [];
  for (const side of [-1, 1]) {
    const tail = V(0, H * 0.16, -L * 0.62), prow = V(0, H, L * 0.42), foot = V(side * W / 2, 0, -L * 0.06);
    const ridge = (u) => V(0, lerp(tail.y, prow.y, u) + Math.sin(u * Math.PI) * H * 0.2, lerp(tail.z, prow.z, u));
    const at = (u, v) => {
      const top = ridge(u), p = foot.clone().lerp(top, v), bulge = Math.sin(v * Math.PI) * W * 0.16;
      p.x += side * bulge * (0.35 + 0.65 * u); p.y += bulge * 0.35;
      return p;
    };
    // glazed tile lids fanning out from the foot: cream and white in a fine chevron, a joint between lids
    const g = surface(24, 16, at, '#f4efe4', { tint: (c, p, u, v) => {
      const lid = (Math.round(u * 24) % 3 === 0) ? 0.87 : 1, chevron = ((Math.round(v * 16) + Math.abs((Math.round(u * 24) % 6) - 3)) % 2) ? 1 : 0.94;
      c.multiplyScalar(lid * chevron);
    } });
    if (side > 0) { const i = g.index.array; for (let k = 0; k < i.length; k += 3) { const t = i[k + 1]; i[k + 1] = i[k + 2]; i[k + 2] = t; } g.computeVertexNormals(); }
    out.push(g);
    // the precast ribs show as a pale edge round each sail
    for (const edge of [(t) => at(t, 1), (t) => at(1, t), (t) => at(0, t)]) {
      const pts = Array.from({ length: 11 }, (_, i) => edge(i / 10));
      out.push(painted(loftTube(pts, pts.map(() => W * 0.017), { sides: 4 }), '#dcd2bc'));
    }
  }
  return out;
}
function operaHouse(b, shells) {
  const podium = 'stone#c0906c';
  // the platform of pink granite stepping down into the harbour
  b.box(-44, -6, -74, 44, 3, 58, podium);
  b.box(-38, 3, -68, 38, 7, 34, podium);
  b.box(-32, 7, -62, 32, 9, 20, podium);
  // precast granite panels down every face, a shadowed terrace band, glass balustrades along the top
  for (const [x, y0, y1, z0, z1] of [[44, -2, 3, -74, 58], [38, 3, 7, -68, 34], [32, 7, 9, -62, 20]]) {
    for (const s of [-1, 1]) {
      for (let z = z0 + 1; z < z1 - 1; z += 3.2) b.box(s * x - 0.12, y0, z, s * x + 0.12, y1 - 0.5, z + 2.4, 'stone#b08062');
      b.box(s * x - 0.18, y1 - 0.45, z0, s * x + 0.18, y1 - 0.15, z1, 'stone#d8ac88');
      b.railing(V(s * x, y1, z0), V(s * x, y1, z1), 1.1, 'metal#8a8478', { gap: 3, post: 0.12 });
    }
    b.railing(V(-x, y1, z1), V(x, y1, z1), 1.1, 'metal#8a8478', { gap: 3, post: 0.12 });
  }
  for (let i = 0; i < 12; i++) b.box(-30, -1, 58 + i * 1.1, 30, 3 - i * 0.34, 59.1 + i * 1.1, 'stone#cca080');
  for (let x = -40; x <= 40; x += 5) b.box(x - 1.4, 0.2, 57.9, x + 1.4, 2.2, 58.1, { l: 'glass', c: '#5a4a3a', glow: 0.8, glowColor: '#ffc870' });
  const white = { l: 'paint', c: '#f4efe2', glow: 0.3, glowColor: '#f4ead8' };
  const group = (x, z, k, ry) => {
    // three sails facing the water one behind another, and one looking back
    const list = [[15, 0, 1], [-4, 1, 0.82], [-20, 2, 0.62]];
    b.at(x, 9, z, ry, () => {
      for (const [dz, i] of list) shells[i].forEach((g) => b.mesh(g, white, new THREE.Matrix4().makeScale(k, k, k).setPosition(0, 0, dz * k)));
      shells[2].forEach((g) => b.mesh(g, white, new THREE.Matrix4().compose(V(0, 0, -34 * k), new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), Math.PI), V(k, k, k))));
      // the glass walls filling each mouth
      for (const [dz, i] of list) {
        const [W, H, L] = [[30, 52, 46], [26, 44, 38], [22, 34, 30]][i];
        const tip = V(0, H * k * 0.93, (dz + L * 0.3) * k), a = V(-W * k * 0.45, 0, (dz - L * 0.02) * k), c = V(W * k * 0.45, 0, (dz - L * 0.02) * k), mid = V(0, 0, (dz + L * 0.2) * k);
        for (const [p, q] of [[a, mid], [mid, c]]) {
          b.tri(p, q, tip, { l: 'glass', c: '#7a5a3a', glow: 0.55, glowColor: '#ffc478' }, null);
          for (let t = 0; t <= 5; t++) { const base = p.clone().lerp(q, t / 5); b.beam(base.add(V(0, 0, 0.12)), tip.clone().add(V(0, 0, 0.12)), 0.18, 'metal#5a4a3a'); }
        }
      }
    });
  };
  group(-17, -8, 1, -0.05);
  group(18, -2, 0.82, 0.07);
  b.at(-26, 9, 34, 0, () => { shells[2].forEach((g) => b.mesh(g, white, new THREE.Matrix4().makeScale(0.55, 0.55, 0.55))); });
}
function sydneyTower(b) {
  // the gold turret on its slender shaft, far over the city
  b.cyl(0, 0, 0, 3.4, 2.8, 205, 'concrete#d8d0c0', { seg: 10 });
  for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; b.beam(V(Math.sin(a) * 26, 40, Math.cos(a) * 26), V(Math.sin(a + 2.1) * 4, 205, Math.cos(a + 2.1) * 4), 0.35, 'metal#e8e4dc'); }
  b.lathe(0, 205, 0, [[3, 0], [10, 8], [15, 14], [15.5, 22], [12, 26], [12, 30], [8, 34], [3, 36]], { l: 'metal', c: '#d8a83c' }, { seg: 24 });
  b.cyl(0, 219, 0, 15.6, 15.6, 6, { l: 'glass', c: '#c8a860', glow: 0.6 }, { seg: 24 });
  b.cyl(0, 241, 0, 1.2, 0.3, 40, 'metal#c8c8c4', { seg: 8 });
}
// a flat-sided drum or slab: corners of the plan, pushed up from y0 to y1
function storeys(b, plan, y0, y1, mat, top) {
  for (let i = 0; i < plan.length; i++) {
    const [ax, az] = plan[i], [bx, bz] = plan[(i + 1) % plan.length];
    b.quad(V(ax, y0, az), V(bx, y0, bz), V(bx, y1, bz), V(ax, y1, az), mat);
  }
  if (top) for (let i = 1; i < plan.length - 1; i++) b.tri(V(plan[0][0], y1, plan[0][1]), V(plan[i][0], y1, plan[i][1]), V(plan[i + 1][0], y1, plan[i + 1][1]), top);
}
const planBox = (w, d, c = 0) => [[-w / 2 + c, d / 2], [w / 2 - c, d / 2], [w / 2, d / 2 - c], [w / 2, -d / 2 + c], [w / 2 - c, -d / 2], [-w / 2 + c, -d / 2], [-w / 2, -d / 2 + c], [-w / 2, d / 2 - c]];
// the lines where one floor meets the next, and the piers between the windows
function floorLines(b, plan, y0, y1, step, out, h, mat) {
  const grown = plan.map(([x, z]) => [x * (1 + out / Math.max(6, Math.abs(x))), z * (1 + out / Math.max(6, Math.abs(z)))]);
  for (let y = y0; y <= y1 + 0.01; y += step) storeys(b, grown, y - h / 2, y + h / 2, mat);
}
function piers(b, plan, y0, y1, every, size, mat) {
  for (let i = 0; i < plan.length; i++) {
    const [ax, az] = plan[i], [bx, bz] = plan[(i + 1) % plan.length];
    const n = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / every));
    for (let k = 0; k < n; k++) b.beam(V(lerp(ax, bx, k / n), y0, lerp(az, bz, k / n)), V(lerp(ax, bx, k / n), y1, lerp(az, bz, k / n)), size, mat);
  }
}
function cbdTower(b, v, rnd) {
  const roofPlant = (w, y) => {
    b.box(-w * 0.3, y, -w * 0.24, w * 0.3, y + 3.2, w * 0.24, 'concrete#b8b4ac');
    for (let i = 0; i < 4; i++) b.box(rr(rnd, -w * 0.4, w * 0.3), y, rr(rnd, -w * 0.4, w * 0.3), rr(rnd, -w * 0.1, w * 0.4), y + rr(rnd, 1, 2), rr(rnd, -w * 0.1, w * 0.4), 'metal#8a9096');
  };
  // every tower stands on a podium of stone with tall shop windows and an awning over the footpath
  const pod = [26, 24, 24, 28, 22][v];
  storeys(b, planBox(pod, pod), -4, 7.5, ['stone#c8b08c', 'marble#c8c0b4', 'stone#b89c7c', 'concrete#c8c0b0', 'marble#a8a098'][v], 'concrete#9a968c');
  for (let i = 0; i < 4; i++) b.at(0, 0, 0, (i * Math.PI) / 2, () => {
    for (let x = -pod / 2 + 1.2; x < pod / 2 - 2; x += 3.6) b.quad(V(x, 0.2, pod / 2 + 0.03), V(x + 2.6, 0.2, pod / 2 + 0.03), V(x + 2.6, 4.2, pod / 2 + 0.03), V(x, 4.2, pod / 2 + 0.03), 'shop');
    b.box(-pod / 2, 4.6, pod / 2, pod / 2, 4.9, pod / 2 + 1.8, 'metal#3a4046', { bottom: true });
    b.box(-pod / 2 - 0.1, 7.1, pod / 2, pod / 2 + 0.1, 7.7, pod / 2 + 0.2, 'stone#e0d4bc');
  });
  if (v === 0) { // green-blue glass slab with cut corners, fins and an open crown
    const plan = planBox(21, 17, 3.5);
    storeys(b, plan, 7.5, 116, { l: 'glass', c: '#5a8494' }, 'concrete#8a8c8c');
    floorLines(b, plan, 11, 115, 3.8, 0.16, 0.28, 'metal#c8d0d4');
    piers(b, plan, 7.5, 121, 3.4, 0.26, 'metal#dce0e2');
    floorLines(b, plan, 121, 121, 1, 0.2, 0.7, 'metal#dce0e2');
    roofPlant(14, 116);
  } else if (v === 1) { // stepped sandstone and glass, piers running up into pinnacles
    const tiers = [[20, 7.5, 70], [16, 70, 100], [11, 100, 122]];
    for (const [w, y0, y1] of tiers) {
      storeys(b, planBox(w, w), y0, y1, { l: 'glass', c: '#4a5a68' }, 'concrete#a8a094');
      floorLines(b, planBox(w, w), y0 + 3.6, y1, 3.6, 0.1, 0.9, 'stone#d8bc90');
      piers(b, planBox(w, w), y0, y1 + 2.2, 2.7, 0.75, 'stone#e0c89c');
    }
    b.pyramid(0, 122, 0, 11, 11, 9, 'metal#5a8a7a');
    b.cyl(0, 130, 0, 0.25, 0.06, 13, 'metal#d8d8d4', { seg: 5 });
  } else if (v === 2) { // dark bronze glass drum with a band of light at the top
    const plan = Array.from({ length: 14 }, (_, i) => [Math.sin((i / 14) * TAU) * 11, Math.cos((i / 14) * TAU) * 11]);
    storeys(b, plan, 7.5, 138, { l: 'glass', c: '#7a6a58' }, 'concrete#7a766c');
    for (let y = 11.4; y < 136; y += 3.9) storeys(b, plan.map(([x, z]) => [x * 1.022, z * 1.022]), y, y + 0.3, 'metal#b8a88c');
    storeys(b, plan.map(([x, z]) => [x * 1.05, z * 1.05]), 138, 141, { l: 'glass', c: '#e8d8b0', glow: 0.5 }, 'metal#8a8478');
    for (let i = 0; i < 14; i++) b.beam(V(plan[i][0] * 1.03, 7.5, plan[i][1] * 1.03), V(plan[i][0] * 1.03, 141, plan[i][1] * 1.03), 0.3, 'metal#cabca0');
    roofPlant(12, 141);
  } else if (v === 3) { // white concrete of the seventies: deep sunshades floor by floor
    const plan = planBox(22, 20);
    storeys(b, plan, 7.5, 80, { l: 'glass', c: '#3c4a54' }, 'concrete#c8c4b8');
    floorLines(b, plan, 10.8, 80, 3.3, 0.9, 1.15, 'concrete#e4ddcc');
    piers(b, planBox(23, 21), 7.5, 82, 5.4, 0.55, 'concrete#e8e2d2');
    b.box(-11.6, 80, -10.6, 11.6, 82.6, 10.6, 'concrete#e4ddcc');
    roofPlant(18, 82.6);
  } else { // a slender tapering tower braced across its faces, with a mast
    const sec = (y, w) => planBox(w, w, w * 0.18).map(([x, z]) => V(x, y, z));
    const levels = [[7.5, 19], [45, 18.4], [83, 16.6], [118, 13.6], [146, 9]];
    for (let k = 0; k < levels.length - 1; k++) {
      const lo = sec(...levels[k]), hi = sec(...levels[k + 1]);
      for (let i = 0; i < 8; i++) {
        const j = (i + 1) % 8;
        b.quad(lo[i], lo[j], hi[j], hi[i], { l: 'glass', c: '#6a86a4' });
        b.beam(lo[i], hi[i], 0.4, 'metal#e0e4e6');
        if (i % 2 === 0) { b.beam(lo[i], hi[j], 0.3, 'metal#c8d0d6'); b.beam(lo[j], hi[i], 0.3, 'metal#c8d0d6'); }
      }
      for (let y = levels[k][0] + 3.8; y < levels[k + 1][0]; y += 3.8) {
        const u = (y - levels[k][0]) / (levels[k + 1][0] - levels[k][0]), ring = sec(y, lerp(levels[k][1], levels[k + 1][1], u) + 0.18);
        for (let i = 0; i < 8; i += 2) b.beam(ring[i], ring[i + 1], 0.22, 'metal#b8c2ca');
      }
    }
    b.cyl(0, 146, 0, 0.5, 0.1, 22, 'metal#d8d8d4', { seg: 6 });
    roofPlant(8, 146);
  }
}
// the far side of the harbour: red tiled roofs, a few pale apartment blocks, figs and gums between
function farShore(b, rnd, low) {
  const leaf = () => pick(rnd, ['leaf#3e5c34', 'leaf#4a6a38', 'leaf#35502c', 'leaf#56743c']);
  for (let i = 0; i < (low ? 6 : 13); i++) {
    const x = -38 + (i % 7) * 12 + rr(rnd, -3, 3), z = -22 + ((i * 5) % 4) * 13 + rr(rnd, -3, 3);
    const w = rr(rnd, 7, 11), d = rr(rnd, 6, 9), h = rr(rnd, 3.4, 6.4), wall = pick(rnd, ['plaster#e8ddc4', 'plaster#f2ece0', 'brick#b87858', 'plaster#c8d0d0']);
    b.box(x - w / 2, -3, z - d / 2, x + w / 2, h, z + d / 2, wall);
    for (let k = -1; k <= 1; k += 1) for (const y of h > 5 ? [1.2, 4] : [1.2]) b.quad(V(x + k * w * 0.28 - 0.7, y, z + d / 2 + 0.05), V(x + k * w * 0.28 + 0.7, y, z + d / 2 + 0.05), V(x + k * w * 0.28 + 0.7, y + 1.3, z + d / 2 + 0.05), V(x + k * w * 0.28 - 0.7, y + 1.3, z + d / 2 + 0.05), 'window');
    b.hip(x, h, z, w, d, rr(rnd, 2, 3), pick(rnd, ['tile#b85a38', 'tile#a84c30', 'tile#c06a44', 'metal#8a9298']), { over: 0.5, ridge: false });
  }
  for (let i = 0; i < (low ? 1 : 2); i++) {
    const x = -24 + i * 46 + rr(rnd, -6, 6), z = rr(rnd, -26, -16), h = rr(rnd, 16, 30);
    b.box(x - 6, -3, z - 5, x + 6, h, z + 5, pick(rnd, ['plaster#eee6d4', 'concrete#d8cfc0', 'brick#c89878']));
    if (!low) for (let y = 3; y < h - 2; y += 3.2) b.box(x - 5.4, y, z - 5.06, x + 5.4, y + 1.5, z + 5.06, { l: 'glass', c: '#5a6c7c' });
  }
  for (let i = 0; i < (low ? 14 : 34); i++) {
    const x = rr(rnd, -42, 42), z = rr(rnd, -30, 30), r = rr(rnd, 1.8, 4.2), y = rr(rnd, 0.6, 2.6);
    b.lathe(x, y - r * 0.8, z, [[0.2, 0], [r * 0.85, r * 0.35], [r, r * 0.85], [r * 0.72, r * 1.35], [0.05, r * 1.6]], leaf(), { seg: low ? 5 : 7, flat: true });
  }
}
// a Norfolk Island pine: a straight mast of a trunk with level tiers of upturned boughs
function norfolkPine(b, rnd, low) {
  const H = 15;
  b.cyl(0, -0.4, 0, 0.34, 0.05, H + 0.4, 'bark#6a5440', { seg: low ? 5 : 8 });
  const tiers = low ? 8 : 14;
  for (let t = 0; t < tiers; t++) {
    const u = t / (tiers - 1), y = lerp(3.2, H - 0.5, u), L = lerp(4.1, 0.75, u ** 0.9), n = low ? 4 : 6, turn = t * 0.55;
    for (let i = 0; i < n; i++) {
      const a = turn + (i / n) * TAU + rr(rnd, -0.15, 0.15), dir = V(Math.cos(a), 0, Math.sin(a)), side = V(-dir.z, 0, dir.x), len = L * rr(rnd, 0.85, 1.12);
      const at = (k) => V(0, y, 0).addScaledVector(dir, len * k).add(V(0, len * (0.3 * k * k - 0.1 * k), 0));
      const wide = [0.12, 0.5, 0.42, 0.06].map((w) => w * Math.min(1.2, len * 0.42));
      const tone = `leaf#${pick(rnd, ['2e4a2a', '385832', '2a4226', '406038'])}`;
      for (let k = 0; k < 3; k++) {
        const p = at(k / 3), q = at((k + 1) / 3);
        b.quad(p.clone().addScaledVector(side, -wide[k]), p.clone().addScaledVector(side, wide[k]), q.clone().addScaledVector(side, wide[k + 1]), q.clone().addScaledVector(side, -wide[k + 1]), tone, { double: true });
        if (!low) b.quad(p.clone().add(V(0, -wide[k] * 0.6, 0)), q.clone().add(V(0, -wide[k + 1] * 0.6, 0)), q.clone().add(V(0, wide[k + 1] * 0.7, 0)), p.clone().add(V(0, wide[k] * 0.7, 0)), tone, { double: true });
      }
    }
  }
  b.blade(V(-0.3, H - 0.6, 0), V(0.3, H - 0.6, 0), V(0, H + 0.9, 0), 'leaf#385832');
  b.blade(V(0, H - 0.6, -0.3), V(0, H - 0.6, 0.3), V(0, H + 0.9, 0), 'leaf#385832');
}
// a moored yacht: white hull, mast, boom with the sail furled along it
function yacht(b, rnd) {
  b.hull(0, -0.35, 0, 11, 3.1, 1.15, 'paint#f2f0ea', { sheer: 0.35, rim: pick(rnd, ['paint#1c4a7a', 'paint#8a2420', 'paint#2a3a34']), deck: 'wood#c8a878' });
  b.box(-2.4, 0.8, -0.9, 0.9, 1.45, 0.9, 'paint#f4f2ec');
  b.box(-2.2, 1.05, -0.93, 0.7, 1.3, 0.93, { l: 'glass', c: '#2a3a48' });
  b.cyl(0.8, 0.8, 0, 0.09, 0.05, 13, 'metal#d8d8d4', { seg: 6 });
  b.beam(V(0.8, 2.1, 0), V(-3.8, 1.95, 0), 0.12, 'metal#c8c8c4');
  b.beam(V(0.6, 2.32, 0), V(-3.5, 2.18, 0), 0.3, pick(rnd, ['fabric#1c4a7a', 'fabric#e8e2d0', 'fabric#2a5a48']));
  b.beam(V(0.8, 13.6, 0), V(5.4, 1.0, 0), 0.025, 'metal#8a8c8e');
  b.beam(V(0.8, 13.6, 0), V(-5.3, 1.1, 0), 0.025, 'metal#8a8c8e');
}
// iron garden railings on a low sandstone kerb, one 4 m length
function ironFence(b) {
  b.box(-2, -0.3, -0.16, 2, 0.28, 0.16, 'stone#c8a878');
  for (let x = -1.9; x < 2; x += 0.2) { b.box(x, 0.28, -0.012, x + 0.024, 1.45, 0.012, 'metal#1c2422'); b.pyramid(x + 0.012, 1.45, 0, 0.06, 0.04, 0.1, 'metal#c8a03c'); }
  for (const y of [0.45, 1.3]) b.box(-2, y, -0.02, 2, y + 0.035, 0.02, 'metal#1c2422');
  b.box(-2.08, -0.3, -0.12, -1.92, 1.6, 0.12, 'stone#d0b488');
}
function lifesaverFlag(b) {
  b.cyl(0, -0.3, 0, 0.035, 0.035, 2.9, 'wood#d8c8a0', { seg: 6 });
  b.quad(V(0.03, 2.15, 0), V(0.95, 2.15, 0), V(0.95, 2.55, 0), V(0.03, 2.55, 0), 'fabric#e8201c', { double: true });
  b.quad(V(0.03, 1.75, 0), V(0.95, 1.75, 0), V(0.95, 2.15, 0), V(0.03, 2.15, 0), 'fabric#ffd414', { double: true });
}
function lifeTower(b) {
  for (const x of [-0.9, 0.9]) for (const z of [-0.9, 0.9]) b.beam(V(x * 1.25, -0.3, z * 1.25), V(x, 2.2, z), 0.12, 'wood#e8e0cc');
  b.box(-1.2, 2.2, -1.2, 1.2, 2.34, 1.2, 'wood#e8e0cc', { bottom: true });
  b.box(-1.0, 2.34, -1.0, 1.0, 3.3, 0.4, 'paint#ffd414');
  b.railing(V(-1.15, 2.34, 1.15), V(1.15, 2.34, 1.15), 0.9, 'paint#e8201c', { gap: 0.4 });
  b.hip(0, 4.1, 0, 2.4, 2.4, 0.6, 'paint#e8201c', { over: 0.15 });
  for (const x of [-1, 1]) for (const z of [-1, 1]) b.cyl(x, 3.3, z, 0.04, 0.04, 0.8, 'paint#e8e0cc', { seg: 6 });
}
function pavilion(b) {
  // Bondi's long cream pavilion with arches and tiled roofs
  const wall = 'plaster#f0dcae', tile = 'tile#b85a34';
  const holes = [];
  for (let x = -27; x <= 27; x += 4.5) if (Math.abs(x) > 5) holes.push(archHole(x, 2.8, 2.6, 1.4, 0.02));
  holes.push(archHole(0, 5.4, 4.4, 2.4, 0.02));
  wallWithHoles(b, [[-30, -0.4], [30, -0.4], [30, 5.4], [6, 5.4], [6, 9], [-6, 9], [-6, 5.4], [-30, 5.4]], holes, -0.6, 0, wall);
  b.box(-30, -0.4, -9, 30, 5.4, -3, wall);
  for (const s of [-1, 1]) b.hip(s * 18, 5.4, -4.5, 24, 9, 2.2, tile, { over: 0.4 });
  b.box(-6, 5.4, -9, 6, 9, -0.6, wall);
  b.hip(0, 9, -4.5, 12, 9, 2.6, tile, { over: 0.5 });
  for (let x = -27; x <= 27; x += 4.5) if (Math.abs(x) > 5) b.quad(V(x - 1.4, 0, -2.9), V(x + 1.4, 0, -2.9), V(x + 1.4, 3.6, -2.9), V(x - 1.4, 3.6, -2.9), 'shop');
  for (const x of [-4, -2, 0, 2, 4]) b.opening(x - 0.55, 6.4, x + 0.55, 8.2, 0.001, 'archwindow', { wall, depth: 0.14 });
}
function oceanPool(b) {
  // the white sea pool cut into the rocks at the south end of the beach
  b.box(-26, -5, -8, 26, 0.9, 8, 'concrete#e8e4dc');
  b.box(-24, 0.9, -6, 24, 0.96, 6, { l: 'glass', c: '#2ab8c8' });
  for (let z = -4.5; z <= 4.5; z += 1.5) b.box(-23.5, 0.96, z - 0.05, 23.5, 0.99, z + 0.05, 'paint#f4f4f0');
  for (const z of [-7.8, 7.8]) b.railing(V(-26, 0.9, z), V(26, 0.9, z), 1.0, 'metal#f0f0ec', { gap: 1.6, post: 0.05 });
  b.box(-30, 0, -16, -10, 8, -8, 'plaster#f4f2ec');
  for (let x = -29; x < -11; x += 3) b.box(x, 4.6, -8.05, x + 2.2, 6.8, -7.95, { l: 'glass', c: '#6a98b0', glow: 0.5 });
}
function seaWall(b) {
  b.box(-2, -3, -0.35, 2, 0.35, 0.35, 'stone#c8a474');
  b.box(-2, 0.35, -0.45, 2, 0.55, 0.45, 'stone#d8b888');
}
function quayShelter(b) {
  // a ferry wharf: green and cream sheds on the water with their gangways
  b.box(-7, -3, -4, 7, 0.2, 9, 'concrete#a8a498');
  b.facade({ x0: -6, x1: 6, y0: 0.2, z: 3, floors: 1, fh: 3.6, bays: 4, wall: 'paint#e8e0c4', win: 'window', ww: 0.7, wh: 0.62, frame: 'wood#2a5a48', door: 1, doorFill: 'shop', cornice: false });
  b.at(0, 0, 0, Math.PI, () => b.facade({ x0: -6, x1: 6, y0: 0.2, z: 3, floors: 1, fh: 3.6, bays: 4, wall: 'paint#e8e0c4', win: 'window', ww: 0.7, wh: 0.62, frame: 'wood#2a5a48', cornice: false }));
  for (const x of [-6, 6]) b.quad(V(x, 0.2, x > 0 ? 3 : -3), V(x, 0.2, x > 0 ? -3 : 3), V(x, 3.8, x > 0 ? -3 : 3), V(x, 3.8, x > 0 ? 3 : -3), 'paint#e8e0c4');
  b.gable(0, 3.8, 0, 12, 6, 1.5, 'metal#2a5a48', { wall: 'paint#e8e0c4', over: 0.5 });
}

async function sydneyInit(assets, kit) {
  const P = partsFor(kit, 'sy'), parts = P.parts;
  const mats = { stand: coat('systand') };
  for (let v = 0; v < 6; v++) { P.add(`terr${v}`, (b) => terrace(b, v, kit.rng(301 + v))); await kit.breathe(); }
  for (let v = 0; v < 3; v++) {
    P.add(`rock${v}`, (b) => rocksHouse(b, v, kit.rng(311 + v)));
    P.add(`rockfar${v}`, (b) => {
      const w = [11, 9, 13][v], H = [3, 2, 4][v] * 3.4, stone = ['stone#d8b47c', 'stone#c89c68', 'stone#e0c28c'][v];
      b.box(-w / 2, -0.4, -9, w / 2, H, 0, stone);
      for (let y = 1; y < H - 2; y += 3.4) for (let x = -w / 2 + 1; x < w / 2 - 1.6; x += 2.6) b.quad(V(x, y, 0.03), V(x + 1.1, y, 0.03), V(x + 1.1, y + 1.9, 0.03), V(x, y + 1.9, 0.03), 'window');
      flank(b, w + 0.01, 9, H - 0.1, stone, [3, 2, 4][v], 3.4);
      b.gable(0, H, -4.5, w, 9, 2.6, v === 1 ? 'metal#8a4a3a' : 'metal#6a747a', { wall: stone, over: 0.2 });
    });
  }
  await kit.breathe();
  const shells = [operaShell(30, 52, 46), operaShell(26, 44, 38), operaShell(22, 34, 30)];
  P.add('opera', (b) => operaHouse(b, shells));
  shells.flat().forEach((g) => g.dispose());
  await kit.breathe();
  P.add('sytower', (b) => sydneyTower(b));
  for (let v = 0; v < 5; v++) { P.add(`cbd${v}`, (b) => cbdTower(b, v, kit.rng(321 + v))); await kit.breathe(); }
  for (let v = 0; v < 2; v++) P.add(`shore${v}`, (b) => farShore(b, kit.rng(331 + v), true), { castShadow: false });
  await kit.breathe();
  P.lod('norfolk', (b) => norfolkPine(b, kit.rng(341), false), (b) => norfolkPine(b, kit.rng(341), true));
  P.add('yacht', (b) => yacht(b, kit.rng(342)));
  P.add('fence', (b) => ironFence(b));
  P.add('flag', (b) => lifesaverFlag(b));
  P.add('lifetower', (b) => lifeTower(b));
  P.add('pavilion', (b) => pavilion(b));
  P.add('pool', (b) => oceanPool(b));
  P.add('seawall', (b) => seaWall(b));
  P.add('wharf', (b) => quayShelter(b));
  P.add('boards', (b) => {
    for (let i = 0; i < 4; i++) {
      const x = -1.2 + i * 0.8, c = ['#f4f0e6', '#2a9ad0', '#f2c11c', '#e8542a'][i];
      const g = new THREE.SphereGeometry(1, 12, 16).scale(0.28, 1.15, 0.05).rotateX(-0.18).translate(x, 1.05, 0);
      b.mesh(g, `paint${c}`); g.dispose();
    }
    b.beam(V(-1.8, 1.25, -0.25), V(1.8, 1.25, -0.25), 0.07, 'wood#7a5c3c');
    for (const x of [-1.8, 1.8]) b.cyl(x, 0, -0.25, 0.05, 0.05, 1.3, 'wood#7a5c3c', { seg: 6 });
  });
  P.add('umbrella', (b) => {
    b.cyl(0, -0.2, 0, 0.03, 0.03, 2.2, 'wood#d8c8a8', { seg: 6 });
    for (let i = 0; i < 10; i++) { const a0 = (i / 10) * TAU, a1 = ((i + 1) / 10) * TAU, R = 1.3; b.tri(V(0, 2.3, 0), V(Math.sin(a0) * R, 1.85, Math.cos(a0) * R), V(Math.sin(a1) * R, 1.85, Math.cos(a1) * R), i % 2 ? 'fabric#f4f0e6' : 'fabric#1c6ac8', null); b.tri(V(0, 2.3, 0), V(Math.sin(a1) * R, 1.85, Math.cos(a1) * R), V(Math.sin(a0) * R, 1.85, Math.cos(a0) * R), 'fabric#b8c0c8', null); }
  });
  P.add('lamp', (b) => { b.cyl(0, 0, 0, 0.1, 0.07, 4.6, 'metal#24403a', { seg: 8 }); b.lathe(0, 4.6, 0, [[0.06, 0], [0.22, 0.2], [0.26, 0.42], [0.04, 0.62]], { l: 'paint', c: '#ffe0a8', glow: 1.3 }, { seg: 8 }); });
  await kit.breathe();
  const sandstone = rockMat({ key: 'sysand', bed: 0.5, bedScale: 0.8, grain: 0.65, streak: 0.28, lichen: 0.2, scale: 2.2 });
  for (let i = 0; i < 2; i++) P.mesh(`crag${i}`, boulder(151 + i * 3, 1.2, 0.85, 1, { colour: ['#c89a62', '#b88a58'][i], facets: 0.6, rough: 0.14 }), sandstone);

  P.forest('jacaranda', { species: 'jacaranda', h: 8.5, w: 1.15 });
  P.forest('plane', { species: 'broad', h: 7, tint: '#c8d890' });
  P.forest('fig', { species: 'broad', h: 11, w: 1.65, tint: '#7a9a58' });
  P.forest('palm', { species: 'palm', h: 11, tint: '#c8d8a0' });
  P.forest('frangi', { species: 'frangipani', h: 4.5 });
  P.forest('gum', { species: 'airy', h: 10, tint: '#b0c4a0' });
  P.forest('shrub', { species: 'bush', h: 1.2, tint: '#90b060' });
  P.tuft('lawn', { clump: 'grass_a', h: 0.18, w: 1.2, tint: '#b8e880' });
  P.tuft('dune', { clump: 'tussock', h: 0.5, tint: '#c8cc88' });
  P.tuft('petals', { clump: 'daisy', h: 0.06, w: 1.5, tint: '#b48cf0' });
  P.tuft('flowers', { clump: 'daisy', h: 0.34, tint: '#ffb0c0' });

  // the land across the water, where the terrain rises again
  const farSide = (f, side, edge) => {
    for (let s = f.s0 + 20; s < f.s0 + 80; s += 62) for (let row = 0; row < 3; row++) {
      const d = side * (edge(s, side) + 52 + row * 62 + f.rnd() * 14);
      f.put(`sy_shore${(row + f.k) & 1}`, s + row * 23, d, { y: f.groundY(s + row * 23, d) - 0.3, rot: side * Math.PI / 2 + rr(f.rnd, -0.25, 0.25) });
    }
  };
  const moorings = (f, near, far) => {
    for (let s = f.s0 + 9; s < f.s0 + 80; s += 37) {
      const d = -rr(f.rnd, near, far);
      f.put('sy_yacht', s, d, { y: f.level, rot: rr(f.rnd, 0.9, 2.2) });
    }
  };
  const populate = (f) => {
    const id = f.segmentAt(f.s0 + 40).id;
    if (id === 'bridge') { for (const side of [-1, 1]) farSide(f, side, (s, k) => 290 + 90 * fbm(s / 260, k * 2)); if (f.k % 2) moorings(f, 150, 250); }
    else if (id === 'quay' || id === 'gardens') { farSide(f, -1, () => 340); moorings(f, 18, id === 'quay' ? 60 : 90); }
    if (id === 'paddington') {
      for (const side of [-1, 1]) {
        let s = f.s0 + 0.2, v = ((f.k * 5 + (side > 0 ? 3 : 0)) % 6 + 6) % 6;
        while (s < f.s0 + 80 - 4) {
          const d = side * (f.half + 5.6);
          if (f.free(s + 2.6, d, 0.5)) f.put(`sy_terr${v % 6}`, s + 2.6, d, { face: 'road', y: f.roadY(s + 2.6) + 0.02 });
          s += 5.22; v++;
        }
        for (let q = f.s0 + 8; q < f.s0 + 80; q += 14) if (f.free(q, side * 22, 3)) f.put(`sy_terr${f.rnd() * 6 | 0}`, q, side * rr(f.rnd, 19, 24), { face: 'road', y: f.roadY(q) - 0.5 });
      }
    } else if (id === 'rocks') {
      for (const side of [-1, 1]) {
        for (const [off, dy] of [[5.4, 0.02], [20, -0.3], [36, -0.5]]) {
          let q = f.s0 + 0.6 + (off > 6 ? f.rnd() * 3 : 0);
          while (q < f.s0 + 80) {
            const i = f.rnd() * 3 | 0, w = [11, 9, 13][i], d = side * (f.half + off + (off > 6 ? f.rnd() * 3 : 0));
            if (side > 0 && off > 30) break; // the sandstone rise takes over on the right
            if (f.free(q + w / 2, d, 1)) f.put(`sy_rock${off > 6 ? 'far' : ''}${i}`, q + w / 2, d, { face: 'road', y: f.roadY(q + w / 2) + dy, color: ['#ffffff', '#f2e6d4', '#e6d8c8'][f.rnd() * 3 | 0] });
            q += w + (off > 6 ? 2.2 : 0.4);
          }
        }
        if (side < 0 && f.k % 2 === 0) f.put(`sy_cbd${f.rnd() * 5 | 0}`, f.s0 + 30, -rr(f.rnd, 80, 130), { y: f.roadY(f.s0) - 2, scale: rr(f.rnd, 0.6, 0.85) });
      }
      // the sandstone the settlers cut through, rising behind on the inland side
      for (let q = f.s0 + 5; q < f.s0 + 80; q += 12) if (f.free(q, 36, 4)) f.put(`sy_crag${f.rnd() * 2 | 0}`, q, rr(f.rnd, 36, 44), { y: f.roadY(q) - 1, scale: [rr(f.rnd, 3, 5), rr(f.rnd, 4, 8), rr(f.rnd, 5, 7)], rot: f.heading(q) });
      every(f, 27, 13, (q) => { if (f.free(q, f.half + 2.2, 1)) f.put('sy_lamp', q, f.half + 1.0, { y: f.roadY(q) + 0.12 }); });
    } else if (id === 'quay' || id === 'gardens') {
      for (let s = f.s0 + 2; s < f.s0 + 80; s += 4) f.put('sy_seawall', s, -(f.half + (id === 'quay' ? 5.6 : 7.6)), { rot: Math.PI / 2 + f.heading(s), y: f.roadY(s) });
      every(f, 28, 10, (s) => f.put('sy_lamp', s, -(f.half + 4.6), { y: f.roadY(s) }));
      if (id === 'gardens') {
        for (let s = f.s0 + 2; s < f.s0 + 80; s += 4) if (f.free(s, f.half + 3.4, 0.3)) f.put('sy_fence', s, f.half + 3.0, { rot: Math.PI / 2 + f.heading(s), y: f.roadY(s) });
        // the city stands behind the park
        if (f.k % 3 === 0) f.put(`sy_cbd${f.rnd() * 5 | 0}`, f.s0 + 40, rr(f.rnd, 190, 260), { y: f.roadY(f.s0) - 2, rot: f.rnd() });
      }
      if (id === 'quay') for (let s = f.s0 + 14; s < f.s0 + 80; s += 27) {
        if (f.free(s, 22, 10)) f.put(`sy_cbd${f.rnd() * 5 | 0}`, s, rr(f.rnd, 34, 52), { rot: rr(f.rnd, -0.2, 0.2), y: f.roadY(s) });
        if (f.rnd() < 0.6 && f.free(s, 90, 10)) f.put(`sy_cbd${f.rnd() * 5 | 0}`, s + 9, rr(f.rnd, 75, 130), { rot: f.rnd(), y: f.roadY(s) - 2 });
        if (f.free(s, 10, 4)) f.put(`sy_rock${f.rnd() * 3 | 0}`, s - 6, f.half + 9, { face: 'road', y: f.roadY(s) + 0.02 });
      }
    } else if (id === 'bondi') {
      for (let s = f.s0 + 7; s < f.s0 + 80; s += 12) for (let row = 0; row < 3; row++) {
        const d = f.half + 17 + row * 17 + f.rnd() * 5, ss = s + row * 5;
        if (f.rnd() < 0.88 - row * 0.12 && f.free(ss, d, 5)) f.put(f.rnd() < 0.5 ? `sy_terr${f.rnd() * 6 | 0}` : `sy_rock${f.rnd() * 2 | 0}`, ss, d, { face: 'road', y: f.groundY(ss, d) - 0.2, color: ['#ffffff', '#f4ece0', '#e8f0f4'][f.rnd() * 3 | 0] });
      }
      every(f, 30, 15, (s) => f.put('sy_lamp', s, -(f.half + 3.6), { y: f.roadY(s) }));
    }
  };

  const events = {
    jacarandas: (f) => {
      // a whole stretch roofed in purple, petals on the footpath
      for (let i = 0; i < 5; i++) for (const side of [-1, 1]) f.put('sy_jacaranda', f.at + i * 16 + (side > 0 ? 8 : 0), side * (f.half + 1.8), { rot: f.rnd() * 6, scale: rr(f.rnd, 0.76, 0.94), y: f.roadY(f.at + i * 16) });
    },
    pub: (f, q) => { f.put('sy_rock1', f.at + 8, q.side * (f.half + 5), { face: 'road', y: f.roadY(f.at + 8) + 0.03 }); f.put('sy_umbrella', f.at + 2, q.side * (f.half + 2.2), {}); f.put('sy_umbrella', f.at + 14, q.side * (f.half + 2.2), {}); },
    bridge: (f) => {
      const edge = f.half + 2.3;
      f.build((b) => harbourArch(b, f, f.half, edge), f.at, 0, { y: f.roadY(f.at) });
      // the city on both shores, seen from the deck
      for (let i = 0; i < 26; i++) { const side = i % 2 ? 1 : -1; f.put(`sy_cbd${i % 5}`, f.at + rr(f.rnd, 120, 560), side * rr(f.rnd, 390, 560), { y: f.level + 6, rot: f.rnd(), scale: rr(f.rnd, 0.6, 1) }); }
    },
    opera: (f) => {
      const s = f.at + 190, d = -150;
      f.put('sy_opera', s, d, { y: f.level + 0.2, rot: -0.93 });
    },
    wharf: (f) => { for (let i = 0; i < 4; i++) f.put('sy_wharf', f.at + i * 20, -(f.half + 17), { rot: Math.PI / 2 + f.heading(f.at), y: f.level + 0.6 }); },
    skyline: (f) => {
      f.put('sy_sytower', f.at + 260, 170, { y: f.roadY(f.at) - 2 });
      for (let i = 0; i < 12; i++) f.put(`sy_cbd${i % 5}`, f.at + 40 + i * 34 + f.rnd() * 20, rr(f.rnd, 80, 210), { rot: f.rnd(), y: f.roadY(f.at) - 2 });
    },
    figs: (f, q) => { for (let i = 0; i < 7; i++) f.put('sy_fig', f.at + i * 12, q.side * (f.half + (q.side < 0 ? 4.6 : 7)) , { rot: f.rnd() * 6, scale: rr(f.rnd, 0.85, 1.15) }); },
    garden: (f) => {
      for (let i = 0; i < 160; i++) f.put('sy_flowers', f.at + rr(f.rnd, 0, 50), f.half + rr(f.rnd, 3, 11), { rot: f.rnd() * 6 });
      for (let i = 0; i < 8; i++) f.put(i % 2 ? 'sy_palm' : 'sy_frangi', f.at + i * 7, f.half + 13 + f.rnd() * 6, { rot: f.rnd() * 6 });
    },
    beach: (f) => {
      for (let i = 0; i < 2; i++) f.put('sy_lifetower', f.at + 14 + i * 60, -(f.half + 17), { rot: -Math.PI / 2 + f.heading(f.at), y: f.groundY(f.at + 14 + i * 60, -(f.half + 17)) });
      for (let i = 0; i < 6; i++) { const s = f.at + i * 14, d = -(f.half + 21 + (i % 2) * 4); f.put('sy_flag', s, d, { y: f.groundY(s, d) }); }
      for (let i = 0; i < 18; i++) { const s = f.at + rr(f.rnd, 0, 80), d = -(f.half + 10 + f.rnd() * 12); f.put('sy_umbrella', s, d, { rot: f.rnd() * 6, y: f.groundY(s, d) }); }
    },
    boards: (f, q) => { for (let i = 0; i < 3; i++) f.put('sy_boards', f.at + i * 6, q.side * (f.half + 5), { face: 'road' }); },
    pavilion: (f) => {
      f.put('sy_pavilion', f.at + 30, f.half + 14, { face: 'road', y: f.roadY(f.at + 30) });
      for (let i = 0; i < 6; i++) f.put('sy_norfolk', f.at + i * 14 - 5, f.half + 4.9, { rot: f.rnd() * 6, scale: rr(f.rnd, 0.7, 0.85) });
    },
    icebergs: (f) => {
      f.put('sy_pool', f.at + 40, -(f.half + 52), { rot: Math.PI / 2 - 0.5, y: f.level + 0.3 });
      for (let i = 0; i < 18; i++) f.put(`sy_crag${i % 2}`, f.at + rr(f.rnd, 30, 90), -rr(f.rnd, 42, 76), { y: f.level - 0.8, scale: rr(f.rnd, 3, 7), rot: f.rnd() * 6 });
    },
  };

  return {
    parts, populate, events,
    update: ({ t }) => { clock.value = t; },
    backdrop(b) {
      b.range({ r0: 1800, r1: 2600, na: 360, nr: 12, height: (x, z, th, t) => b.crest(t, x, z) * b.sunGap(th, 0.5) * Math.max(0, 26 + 46 * b.fbm(x / 500, z / 500)) },
        { rock: '#4a6a58', rock2: '#5a7460', veg: '#2e4a32', vegLine: 200, vegAmt: 1, haze: 0.55, bump: 0.5 }, -30);
    },
  };
}

const sySuburb = sides(flat({ drop: 0.2, rough: 0.2 }));
const syRocks = sides(flat({ drop: 0.2, rough: 0.2 }), hills({ amp: 4, from: 12, reach: 50, scale: 60, rise: 9 }));
const syHarbour = (s, a, ry, level, side) => {
  // the deck stands high over the water; far shores rise again
  const shore = 290 + 90 * fbm(s / 260, side * 2);
  return a < shore ? level - 7 : lerp(level - 7, level + 8 + 14 * fbm(s / 120, a / 100), smooth(shore, shore + 40, a));
};
const syBridge = sides(syHarbour);
const syQuayWater = (s, a, ry, level) => (a < 8.8 ? ry - 0.2 : a < 9.6 ? level - 2 : a < 330 ? level - 6 : lerp(level - 6, level + 10 + 10 * fbm(s / 130, a / 90), smooth(330, 380, a)));
const syQuay = sides(syQuayWater, flat({ drop: 0.15, rough: 0.2 }));
const syGarden = sides((s, a, ry, level) => (a < 11 ? ry - 0.2 : a < 12 ? level - 2 : a < 330 ? level - 6 : lerp(level - 6, level + 12, smooth(330, 390, a))), hills({ amp: 4, from: 14, reach: 70, scale: 70, rise: 5 }));
const syBondi = sides(openBeach(9, 36), hills({ amp: 6, from: 12, reach: 80, scale: 80, rise: 14 }));
const SY_GREEN = { verge: ['meadow', [0.66, 1.22, 0.5]], land: ['meadow', [0.66, 1.18, 0.5]], shore: ['soil', [0.9, 0.8, 0.66]] };

const SYDNEY = {
  id: 'au-sydney', country: 'Úc', name: 'Sydney', flag: '🇦🇺', continent: 'oceania',
  blurb: 'Nhà ban công sắt và hoa phượng tím, cầu Cảng, nhà hát Con Sò và bãi biển Bondi',
  leftHand: true, kind: ['city', 'coast'], season: 'spring',
  road: { lanes: 2, laneWidth: 3.3, shoulder: 0.4, surface: 'asphalt', markings: { centre: 'dashed-white', edge: 'white' }, bend: 0.14, height: (s) => 12 + 2.5 * Math.sin(s / 160) * (1 - smooth(1300, 1600, s)) + 18 * smooth(1500, 2100, s) - 24 * smooth(2900, 3400, s) + 1.5 * smooth(5200, 5600, s) },
  water: { level: 2, color: '#14586e', mix: 0.75, waves: 0.7 },
  times: { sunset: 5, day: 4, night: 2, dawn: 1 },
  weather: { clear: 7, overcast: 1.5, rain: 0.7, storm: 0.3 },
  air: { tint: '#b8d0e8', mix: 0.1, near: 300, far: 2000 },
  life: ['gulls'],
  traffic: { density: 0.55, mix: { sedan: 3, hatch: 2.5, suv: 3, pickup: 2, van: 1, bus: 1, moto: 0.6, bicycle: 0.7 } },
  people: { density: 0.55, dress: ['áo thun quần short', 'đồ công sở', 'đồ bơi và mũ rộng vành', 'đồng phục cứu hộ đỏ vàng'], activities: ['chạy bộ', 'lướt sóng', 'uống cà phê vỉa hè', 'dắt chó đi dạo', 'chèo ván', 'chờ phà'] },
  signs: { style: 'uk', name: 'Sydney', alt: 'NSW' },
  authentic: {
    jacarandas: 'Cuối xuân, phượng tím jacaranda nở kín các phố Paddington',
    birds: 'Vẹt mào sulphur-crested và hải âu là chim quen của Sydney',
    pub: 'Quán pub lâu đời hiên rộng ở The Rocks',
    bridge: 'Cầu Cảng Sydney: vòm thép khổng lồ và bốn trụ đá granite',
    opera: 'Nhà hát Con Sò trên mũi Bennelong',
    boats: 'Phà xanh vàng và thuyền buồm trên cảng Sydney',
    wharf: 'Các bến phà Circular Quay',
    skyline: 'Khu trung tâm với tháp Sydney mạ vàng',
    figs: 'Những cây đa Moreton Bay khổng lồ trong Vườn Bách Thảo',
    garden: 'Vườn Bách Thảo Hoàng Gia sát mép cảng',
    fireworks: 'Pháo hoa trên cảng Sydney',
    beach: 'Bãi Bondi với cờ đỏ vàng của đội cứu hộ',
    boards: 'Lướt sóng là nhịp sống ở Bondi',
    pavilion: 'Nhà Bondi Pavilion màu kem sau bãi cát, hàng thông Norfolk',
    icebergs: 'Hồ bơi nước biển trắng ở mũi nam Bondi',
    whales: 'Cá voi lưng gù di cư ngang bờ biển Sydney',
    paragliders: 'Dù lượn trên vách biển phía đông',
  },
  route: {
    length: 6600, limit: 50, blend: 100,
    segments: [
      { at: 0, id: 'paddington', name: 'Phố Paddington mùa phượng tím', people: { density: 0.5 }, terrain: sySuburb, pavement: 2.8, kerb: '#c8c0b0', ground: { land: ['paving', [0.96, 0.92, 0.88]], pave: ['paving', [1.02, 0.96, 0.9]] }, plants: [{ kind: 'sy_jacaranda', every: 34, d: [5.2, 5.5], scale: [0.64, 0.8] }, { kind: 'sy_petals', per100: 50, d: [3.6, 6] }] },
      { at: 1100, id: 'rocks', name: 'Khu cổ The Rocks', people: { density: 0.6 }, terrain: syRocks, pavement: 2.8, kerb: '#c8c0b0', ground: { land: ['paving', [0.8, 0.76, 0.72]], pave: ['paving', [1.04, 0.94, 0.8]] }, plants: [{ kind: 'sy_plane', every: 26, d: [5.2, 5.6], side: 'left' }] },
      { at: 2050, id: 'bridge', name: 'Qua cầu Cảng Sydney', terrain: syBridge, pavement: 1.6, kerb: '#c8c0b0', bridge: { rail: 'iron', color: '#8a9298', pier: 420 }, ground: { land: ['meadow', [0.62, 0.92, 0.5]], shore: ['meadow', [0.58, 0.82, 0.48]] }, plants: [] },
      { at: 3000, id: 'quay', name: 'Bến Circular Quay', people: { density: 0.75 }, terrain: syQuay, pavement: 3.4, kerb: '#c8c0b0', ground: { land: ['paving', [1.02, 0.94, 0.84]], pave: ['paving', [1.08, 0.98, 0.86]], shore: ['soil', [0.8, 0.74, 0.62]] }, plants: [{ kind: 'sy_palm', every: 21, d: [7.6, 8], side: 'right' }] },
      { at: 4150, id: 'gardens', name: 'Vườn Bách Thảo Hoàng Gia', terrain: syGarden, pavement: 2.4, kerb: '#c8c0b0', ground: SY_GREEN, plants: [
        { kind: 'sy_fig', per100: 7, d: [14, 100], side: 'right' }, { kind: 'sy_gum', per100: 6, d: [12, 160], side: 'right' }, { kind: 'sy_palm', per100: 3.5, d: [9, 30], side: 'right' }, { kind: 'sy_frangi', per100: 4, d: [8, 24], side: 'right' }, { kind: 'sy_lawn', per100: 300, d: [8, 30], side: 'right' }, { kind: 'sy_shrub', per100: 16, d: [10, 60], side: 'right' }, { kind: 'sy_flowers', per100: 70, d: [7.4, 9.5], side: 'right' }, { kind: 'sy_plane', per100: 1.6, d: [30, 90], side: 'right' },
      ] },
      { at: 5200, id: 'bondi', name: 'Bãi biển Bondi', people: { density: 0.65 }, terrain: syBondi, pavement: 2.6, kerb: '#d0c8b8', ground: { verge: ['meadow', [1.0, 1.16, 0.72]], land: ['meadow', [1.05, 1.14, 0.74]], shore: ['sand', [1.38, 1.26, 1.04]], at: (s, d) => (d < -9.4 - 0.8 * Math.sin(s / 31) ? ['sand', [1.58, 1.45, 1.16]] : null) }, plants: [
        { kind: 'sy_norfolk', every: 19, d: [7.4, 7.8], side: 'right', scale: [0.75, 0.95] }, { kind: 'sy_dune', per100: 40, d: [7, 10], side: 'left' }, { kind: 'sy_shrub', per100: 7, d: [12, 80], side: 'right' }, { kind: 'sy_gum', per100: 2, d: [30, 120], side: 'right' },
      ] },
    ],
    events: [
      { at: 120, span: 70, kind: 'jacarandas', name: 'Đường hầm hoa phượng tím', clear: [-6.4, 6.4] },
      { at: 370, span: 30, kind: 'birds', name: 'Đàn vẹt mào trắng', params: { species: 'cockatoo', d: 12, count: 14 } },
      { at: 560, span: 70, kind: 'jacarandas', name: 'Phố tím Oxford', clear: [-6.4, 6.4] },
      { at: 850, span: 30, kind: 'birds', name: 'Vẹt mào bay về tổ', params: { species: 'cockatoo', d: -12, count: 16 } },
      { at: 1180, span: 20, kind: 'pub', name: 'Quán pub ở The Rocks', params: { side: 1 }, clear: [4, 16] },
      { at: 1420, span: 20, kind: 'pub', name: 'Góc phố đá sa thạch', params: { side: -1 }, clear: [-16, -4] },
      { at: 1650, span: 30, kind: 'birds', name: 'Hải âu từ bến cảng', params: { species: 'gull', d: -14, count: 14 } },
      { at: 1870, span: 40, kind: 'boats', name: 'Thuyền buồm dưới chân cầu', params: { type: 'sail', d: -170, count: 6, spread: 240 } },
      { at: 2080, span: 30, kind: 'birds', name: 'Hải âu trên nhịp dẫn', params: { species: 'gull', d: 24, count: 8 } },
      { at: 2300, span: 40, kind: 'boats', name: 'Phà rẽ sóng dưới nhịp cầu', params: { type: 'ferry', d: 100, count: 2, spread: 160 } },
      { at: 2520, span: 440, kind: 'bridge', name: 'Vòm thép cầu Cảng', lead: 1000, trail: 700, clear: [-10, 10] },
      { at: 2640, span: 60, kind: 'boats', name: 'Phà xanh vàng qua cảng', params: { type: 'ferry', d: -120, count: 3, spread: 220 } },
      { at: 2860, span: 30, kind: 'boats', name: 'Buồm trắng trên cảng', params: { type: 'sail', d: 130, count: 7, spread: 240 } },
      { at: 3090, span: 40, kind: 'opera', name: 'Nhà hát Con Sò', lead: 1100, trail: 700, clear: [-30, -6] },
      { at: 3300, span: 70, kind: 'wharf', name: 'Bến phà Circular Quay', clear: [-40, -6] },
      { at: 3480, span: 40, kind: 'boats', name: 'Phà cập bến', params: { type: 'ferry', d: -55, count: 2, spread: 90 } },
      { at: 3560, span: 60, kind: 'skyline', name: 'Tháp Sydney và trung tâm', lead: 700, trail: 500, clear: [50, 220] },
      { at: 3720, span: 30, kind: 'fireworks', name: 'Pháo hoa trên cảng', params: { d: -150, count: 3 } },
      { at: 3940, span: 30, kind: 'birds', name: 'Vẹt mào trắng ven cảng', params: { species: 'cockatoo', d: -14, count: 14 } },
      { at: 4200, span: 80, kind: 'figs', name: 'Hàng đa Moreton Bay', params: { side: 1 }, clear: [4, 14] },
      { at: 4420, span: 50, kind: 'garden', name: 'Vườn hoa bên cảng', clear: [4, 22] },
      { at: 4640, span: 40, kind: 'boats', name: 'Du thuyền ngoài vịnh', params: { type: 'sail', d: -90, count: 6, spread: 180 } },
      { at: 4860, span: 80, kind: 'figs', name: 'Đa cổ thụ toả bóng', params: { side: -1 }, clear: [-10, -4] },
      { at: 5080, span: 30, kind: 'birds', name: 'Đàn cò quăm trắng', params: { species: 'ibis', d: 16, count: 10 } },
      { at: 5300, span: 90, kind: 'beach', name: 'Bãi Bondi', clear: [-46, -8] },
      { at: 5520, span: 70, kind: 'pavilion', name: 'Bondi Pavilion', clear: [4, 30] },
      { at: 5720, span: 30, kind: 'boards', name: 'Giá ván lướt', params: { side: -1 }, clear: [-9, -4] },
      { at: 5910, span: 40, kind: 'whales', name: 'Cá voi lưng gù ngoài khơi', params: { d: -140, count: 2 } },
      { at: 6100, span: 90, kind: 'beach', name: 'Cát vàng và sóng', clear: [-46, -8] },
      { at: 6300, span: 60, kind: 'icebergs', name: 'Hồ bơi bên mũi đá', lead: 900, clear: [-80, -20] },
      { at: 6500, span: 30, kind: 'paragliders', name: 'Dù lượn đầu vách', params: { count: 4, d: -60 } },
    ],
  },
  init: sydneyInit,
};

