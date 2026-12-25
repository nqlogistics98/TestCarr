// Landmarks of the land: the windmill each country actually built, wind turbines, waterfalls,
// geysers and fumaroles, a volcano on the horizon and fields in bloom.
import * as THREE from 'three';
import {
  V, C, TAU, registerWonder, cache, memo, loft, plain, mergeGeometries, particles, sceneOf, airColour, clock,
  presence, smooth, lerp, clamp01, countryOf, noise3, fbm3, sprite, shrub, cragged, cragMaterial,
} from './wonders-core.js';
import { WINDMILL_HOME } from './wonders-schedule.js';

const shapes = cache(), materials = cache();
const UP = V(0, 1, 0);
const finish = (parts) => {
  const g = mergeGeometries(parts);
  parts.forEach((p) => p.dispose());
  g.computeBoundingSphere();
  return g;
};
const P = (geo, colour) => {
  const g = plain(geo, colour);
  g.deleteAttribute('rig');
  return g;
};

/* ================================ windmills ================================ */
// ring of n points at height y
const ring = (n, y, r, turn = 0) => Array.from({ length: n }, (_, i) => V(Math.cos((i / n) * TAU + turn) * r, y, Math.sin((i / n) * TAU + turn) * r));
// a tapered tower with `n` flat faces (flat shaded) or round
function tower(b, n, stations, mat, turn = 0) {
  const g = loft(stations.map(([y, r]) => ring(n, y, r, turn)), { flip: true, capEnd: true });
  b.mesh(n <= 8 ? flatShaded(g) : g, mat);
}
function flatShaded(g) {
  const f = g.toNonIndexed();
  f.computeVertexNormals();
  return f;
}

// a lattice sail on its stock, pointing up from the axle at the origin
function lattice(b, length, width, { cloth, stock = 'wood#4a3826', bar = 'wood#d8cfbc', from = 0.16 } = {}) {
  b.box(-0.14, 0, -0.1, 0.14, length, 0.1, stock);
  const y0 = length * from;
  for (let y = y0; y <= length - 0.1; y += 0.62) b.box(-0.05, y, -0.02, width, y + 0.09, 0.05, bar);
  for (const x of [width * 0.5, width - 0.06]) b.box(x, y0, -0.02, x + 0.07, length - 0.05, 0.05, bar);
  b.box(-0.55, y0, -0.02, -0.14, length - 0.05, 0.04, 'wood#8a7458');
  if (cloth) b.quad(V(0.12, y0 + 0.2, -0.04), V(width - 0.08, y0 + 0.2, -0.04), V(width - 0.08, length * 0.82, -0.04), V(0.12, length * 0.82, -0.04), cloth, { double: true });
}
const spin = (b, count, draw) => {
  for (let i = 0; i < count; i++) {
    const m = b.matrix.clone();
    b.matrix.multiply(new THREE.Matrix4().makeRotationZ((i / count) * TAU));
    draw(b, i);
    b.matrix.copy(m);
  }
};
const win = (b, y, r, w = 0.6, h = 0.8, turn = 0) => b.at(Math.sin(turn) * r, y, Math.cos(turn) * r, turn, () => {
  b.box(-w / 2 - 0.1, -0.1, -0.12, w / 2 + 0.1, h + 0.1, 0.05, 'wood#e8e2d4');
  b.box(-w / 2, 0, 0.02, w / 2, h, 0.07, 'glass#3a4650');
});

// each: hub [y, z] of the sails, their turning speed (rad/s), body(builder), sails(builder)
const MILLS = {
  dutch: {
    hub: [13.6, 3.4], speed: 0.75,
    body(b) {
      tower(b, 8, [[0, 5.2], [3.6, 4.6]], 'brick#a8644c', TAU / 16);
      // the stage the miller works the sails from
      b.lathe(0, 3.6, 0, [[6.4, 0], [6.4, 0.18], [4.4, 0.18]], 'wood#6a5238', { seg: 16, flat: true });
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * TAU, c = Math.cos(a) * 6.3, s = Math.sin(a) * 6.3;
        b.box(c - 0.07, 3.7, s - 0.07, c + 0.07, 4.85, s + 0.07, 'wood#e8e2d4');
        b.beam(V(c, 4.8, s), V(Math.cos(a + TAU / 16) * 6.3, 4.8, Math.sin(a + TAU / 16) * 6.3), 0.09, 'wood#e8e2d4');
        if (!(i % 2)) b.beam(V(c * 0.98, 3.6, s * 0.98), V(Math.cos(a) * 4.9, 1.2, Math.sin(a) * 4.9), 0.14, 'wood#5a442e');
      }
      tower(b, 8, [[3.6, 4.6], [8.4, 3.4], [12.2, 2.75]], 'thatch#9c8662', TAU / 16);
      for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + TAU / 16; b.beam(V(Math.cos(a) * 4.62, 3.6, Math.sin(a) * 4.62), V(Math.cos(a) * 2.78, 12.2, Math.sin(a) * 2.78), 0.16, 'wood#2e2620'); }
      tower(b, 8, [[12.2, 3.0], [12.5, 3.0]], 'wood#e8e2d4', TAU / 16);
      // the cap
      tower(b, 14, [[12.5, 2.95], [13.6, 2.7], [14.6, 2.0], [15.3, 1.0], [15.5, 0.1]], 'wood#5a524a');
      b.box(-0.55, 12.9, 2.2, 0.55, 14.3, 3.0, 'wood#e8e2d4');
      b.beam(V(0, 13.6, 2.2), V(0, 13.6, 3.6), 0.45, 'wood#2a221a');
      b.beam(V(0, 13.2, -2.4), V(0, 4.0, -6.6), 0.3, 'wood#4a3826'); // tail pole that turns the cap
      win(b, 1.1, 4.85, 0.9, 1.1); win(b, 5.6, 4.05, 0.6, 0.8); win(b, 9.2, 3.15, 0.5, 0.7);
      b.box(-0.75, 0, 4.4, 0.75, 2.3, 4.95, 'wood#1e4a34');
    },
    sails(b) { spin(b, 4, () => lattice(b, 11.4, 2.3, { bar: 'wood#d8cfbc' })); b.box(-0.45, -0.45, -0.3, 0.45, 0.45, 0.25, 'wood#2a221a'); },
  },
  greek: {
    hub: [5.6, 3.25], speed: 0.9,
    body(b) {
      tower(b, 20, [[0, 3.05], [6.6, 2.85]], 'plaster#f4f1e8');
      tower(b, 20, [[6.5, 3.05], [6.75, 3.0]], 'wood#8a7a62');
      tower(b, 16, [[6.7, 3.15], [8.2, 1.7], [9.4, 0.08]], 'thatch#a88a58');
      b.box(-0.6, 0, 2.75, 0.6, 1.9, 3.12, 'wood#2a5a8a');
      win(b, 4.1, 2.98, 0.45, 0.55, 0.9); win(b, 4.1, 2.98, 0.45, 0.55, -0.9);
    },
    sails(b) {
      // a wheel of poles, each carrying a little triangular canvas, roped tip to tip
      b.beam(V(0, 0, -1), V(0, 0, 1.3), 0.34, 'wood#5a4028');
      spin(b, 12, () => {
        b.box(-0.05, 0, -0.05, 0.05, 4.7, 0.05, 'wood#8a6a44');
        const a = V(0.05, 0.9, 0.03), c = V(0.03, 4.55, 0.03), d = V(1.7, 3.9, 0.22);
        b.tri(a, d, c, 'fabric#f2eee0'); b.tri(a, c, d, 'fabric#f2eee0');
        const tip = V(0, 4.7, 0), next = V(-Math.sin(TAU / 12) * 4.7, Math.cos(TAU / 12) * 4.7, 0);
        b.beam(tip, next, 0.025, 'wood#4a3a28');
        b.beam(V(0, 0, 1.25), tip, 0.018, 'wood#4a3a28');
      });
    },
  },
  spanish: {
    hub: [8.2, 3.9], speed: 0.6,
    body(b) {
      tower(b, 22, [[0, 3.8], [9.2, 3.45]], 'plaster#f2eee4');
      tower(b, 22, [[0, 3.9], [1.1, 3.86]], 'stone#b8a890');
      tower(b, 18, [[9.1, 3.75], [9.4, 3.7], [12.3, 0.1]], 'darktile#3e3a38');
      for (let i = 0; i < 8; i++) win(b, 8.2, 3.5, 0.38, 0.45, (i / 8) * TAU + 0.4);
      win(b, 4.4, 3.66, 0.55, 0.75, 1.2); win(b, 4.4, 3.66, 0.55, 0.75, -0.6);
      b.box(-0.65, 0, 3.55, 0.65, 2.1, 3.95, 'wood#4a2e1c');
      b.beam(V(0, 10, -2.2), V(0, 0.6, -8.4), 0.28, 'wood#5a442e');
    },
    sails(b) { spin(b, 4, () => lattice(b, 8.6, 1.9, { bar: 'wood#8a7052', stock: 'wood#4a3422' })); b.box(-0.35, -0.35, -0.6, 0.35, 0.35, 0.2, 'wood#2a1c10'); },
  },
  portuguese: {
    hub: [6.6, 3.3], speed: 0.7,
    body(b) {
      tower(b, 20, [[0, 3.2], [7.4, 2.9]], 'plaster#f2eee4');
      tower(b, 20, [[0, 3.26], [1.2, 3.22]], 'paint#2a5a9a');
      tower(b, 20, [[7.25, 3.08], [7.5, 3.06]], 'paint#2a5a9a');
      tower(b, 18, [[7.4, 3.15], [10, 0.1]], 'wood#4a4038');
      b.box(-0.6, 0, 2.95, 0.6, 2, 3.3, 'wood#2a5a9a');
      win(b, 4.4, 3.08, 0.6, 0.7, 1.1); win(b, 4.4, 3.08, 0.6, 0.7, -1.1);
    },
    sails(b) {
      b.beam(V(0, 0, -1), V(0, 0, 0.9), 0.3, 'wood#5a4028');
      spin(b, 4, () => {
        b.box(-0.08, 0, -0.08, 0.08, 6.2, 0.08, 'wood#8a6a44');
        const a = V(0.08, 1.3, 0.05), c = V(0.08, 5.9, 0.05), d = V(2.9, 2.6, 0.45);
        b.tri(a, d, c, 'fabric#f0ead8'); b.tri(a, c, d, 'fabric#f0ead8');
        b.beam(d, V(0.05, 0.6, 0), 0.025, 'wood#4a3a28');
        b.beam(V(0, 6.1, 0), V(-6.1, 0, 0), 0.03, 'wood#4a3a28');
        // the little clay jars that whistle as the sails turn
        for (let k = 1; k < 6; k++) b.lathe(-k * 1.02 + 0.1, 6.1 - k * 1.02, 0.02, [[0.02, -0.14], [0.1, -0.08], [0.09, 0.05], [0.04, 0.1]], 'plaster#a85a34', { seg: 7 });
      });
    },
  },
  english: {
    hub: [13.4, 3.1], speed: 0.65,
    body(b) {
      tower(b, 20, [[0, 4.4], [12.4, 2.55]], 'brick#a05c48');
      tower(b, 20, [[12.3, 2.8], [12.7, 2.8]], 'wood#efebe0');
      tower(b, 16, [[12.6, 2.65], [13.8, 2.55], [14.8, 1.7], [15.6, 0.5], [16.1, 0.06]], 'wood#efebe0');
      b.beam(V(0, 13.4, 1.8), V(0, 13.4, 3.3), 0.4, 'wood#2a221a');
      // fantail that keeps the cap into the wind
      b.beam(V(0, 13.6, -2.4), V(0, 15.2, -4.3), 0.16, 'wood#efebe0');
      for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; b.beam(V(0, 15.3, -4.4), V(Math.cos(a) * 1.3, 15.3 + Math.sin(a) * 1.3, -4.4), 0.05, 'wood#efebe0'); b.beam(V(Math.cos(a) * 1.3, 15.3 + Math.sin(a) * 1.3, -4.4), V(Math.cos(a + 0.45) * 1.2, 15.3 + Math.sin(a + 0.45) * 1.2, -4.4), 0.22, 'wood#efebe0'); }
      for (const [y, t] of [[1.4, 0], [4.8, 0.5], [8.2, -0.5], [11, 0]]) win(b, y, lerp(4.4, 2.55, (y + 0.5) / 12.4) + 0.02, 0.65, 0.95, t);
    },
    sails(b) { spin(b, 4, () => lattice(b, 10.8, 2.4, { stock: 'wood#efebe0', bar: 'wood#efebe0' })); b.box(-0.45, -0.45, -0.4, 0.45, 0.45, 0.25, 'metal#2a2c30'); },
  },
  baltic: {
    hub: [8.6, 3.55], speed: 0.6,
    body(b) {
      // post mill: the whole wooden house turns on one great post
      for (const [x, z] of [[-2.6, 0], [2.6, 0], [0, -2.6], [0, 2.6]]) { b.box(x - 0.45, 0, z - 0.45, x + 0.45, 0.55, z + 0.45, 'stone#8a8278'); b.beam(V(x, 0.5, z), V(0, 3.1, 0), 0.36, 'wood#4a3624'); }
      b.box(-0.42, 0, -0.42, 0.42, 4.6, 0.42, 'wood#3e2e20');
      b.box(-2.4, 4.4, -3, 2.4, 9.8, 2.9, 'wood#8c7458');
      b.gable(0, 9.8, -0.05, 4.8, 5.9, 2.2, 'wood#3a3028', { over: 0.35, wall: 'wood#8c7458' });
      win(b, 6.2, 2.92, 0.55, 0.7, 0); win(b, 7.4, 2.42, 0.5, 0.65, Math.PI / 2);
      b.beam(V(0, 4.8, -2.9), V(0, 0.4, -7.4), 0.28, 'wood#4a3826');
      for (let k = 0; k < 9; k++) b.box(-0.7, 0.4 + k * 0.45, -5.4 + k * 0.28, 0.7, 0.5 + k * 0.45, -5.0 + k * 0.28, 'wood#7a664c');
      b.beam(V(0, 8.6, 2.6), V(0, 8.6, 3.7), 0.42, 'wood#2a221a');
    },
    sails(b) { spin(b, 4, () => lattice(b, 8.4, 1.7, { bar: 'wood#a8977a', stock: 'wood#4a3826' })); },
  },
  windpump: {
    hub: [10.4, 0.75], speed: 3.2,
    body(b) {
      for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) b.beam(V(x * 1.5, 0, z * 1.5), V(x * 0.28, 10, z * 0.28), 0.1, 'metal#8a8e92');
      for (let y = 1.4; y < 10; y += 2.1) {
        const r = lerp(1.5, 0.28, y / 10), r2 = lerp(1.5, 0.28, Math.min(1, (y + 2.1) / 10));
        const c = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
        for (let i = 0; i < 4; i++) { const [x, z] = c[i], [u, w] = c[(i + 1) % 4]; b.beam(V(x * r, y, z * r), V(u * r, y, w * r), 0.045, 'metal#8a8e92'); b.beam(V(x * r, y, z * r), V(u * r2, y + 2.1, w * r2), 0.03, 'metal#8a8e92'); }
      }
      b.box(-0.22, 10, -0.3, 0.22, 10.55, 0.5, 'metal#6a6e72');
      b.beam(V(0, 10.35, -0.2), V(0, 10.35, -2.6), 0.07, 'metal#8a8e92');
      b.quad(V(0, 9.85, -3.5), V(0, 10.05, -2.1), V(0, 10.75, -2.1), V(0, 11.1, -3.5), 'metal#b8bcc0', { double: true });
      // the tank and trough it fills
      b.lathe(3.2, 0, 0.4, [[1.5, 0], [1.5, 1.25], [1.42, 1.25], [1.42, 0.9], [0.01, 0.9]], 'metal#9aa0a4', { seg: 22 });
      b.box(2.4, 0, 2.2, 5.2, 0.55, 3.0, 'metal#8a9094');
    },
    sails(b) {
      spin(b, 18, () => b.quad(V(-0.06, 0.55, 0), V(0.06, 0.55, 0), V(0.22, 1.75, 0.1), V(-0.22, 1.75, -0.06), 'metal#c2c6ca', { double: true }));
      for (const r of [0.6, 1.5]) for (let i = 0; i < 18; i++) { const a = (i / 18) * TAU, c = ((i + 1) / 18) * TAU; b.beam(V(Math.sin(a) * r, Math.cos(a) * r, 0), V(Math.sin(c) * r, Math.cos(c) * r, 0), 0.035, 'metal#8a8e92'); }
    },
  },
};

registerWonder('windmills', {
  lead: 1100, trail: 220,
  create(f, params = {}) {
    const style = params.style || WINDMILL_HOME[countryOf(f)] || 'dutch';
    const mill = MILLS[style];
    const count = Math.max(1, Math.round(params.count ?? (style === 'greek' ? 6 : style === 'windpump' ? 1 : 3)));
    const side = Math.sign(params.d ?? -1) || 1, dist = Math.abs(params.d ?? (style === 'windpump' ? 34 : 55));
    const gap = style === 'greek' ? 15 : 55;
    const rotors = [];
    const kit = f.kit;
    const build = (fn) => {
      const b = new kit.Builder();
      fn(b);
      return b.part(kit);
    };
    const [bodyGeo, bodyMat] = build(mill.body);
    const [sailGeo, sailMat] = build(mill.sails);
    f.own(bodyGeo); f.own(sailGeo);
    for (let i = 0; i < count; i++) {
      const s = f.at + i * gap + (f.rnd() - 0.5) * gap * 0.25;
      // greek mills stand shoulder to shoulder along a ridge; the others are scattered
      const d = side * (dist + (style === 'greek' ? f.rnd() * 5 : (f.rnd() - 0.3) * 26 + (i % 2) * 22));
      const g = new THREE.Group();
      const body = new THREE.Mesh(bodyGeo, bodyMat);
      body.castShadow = body.receiveShadow = true;
      const sails = new THREE.Mesh(sailGeo, sailMat);
      sails.castShadow = true;
      sails.position.set(0, mill.hub[0], mill.hub[1]);
      g.add(body, sails);
      g.position.copy(f.pos(s, d, Math.max(f.groundY(s, d), f.level) - 0.15));
      // the sails look out over the road, turned a little towards the arriving driver
      g.rotation.y = f.facing(s, side) - side * 0.45 + (f.rnd() - 0.5) * 0.2;
      f.group.add(g);
      rotors.push({ sails, phase: f.rnd() * TAU, speed: mill.speed * (0.85 + f.rnd() * 0.3) });
    }
    const update = ({ t = 0, weather } = {}) => {
      const wind = 1 + (weather?.storm || 0) * 1.6;
      for (const r of rotors) r.sails.rotation.z = r.phase + t * r.speed * wind;
    };
    update();
    return { update };
  },
});

/* ================================ wind turbines ================================ */
function turbineParts() {
  const towerGeo = loft([[0, 2.3], [30, 1.95], [60, 1.6], [88, 1.25]].map(([y, r]) => ring(20, y, r)), { flip: true, capEnd: true });
  const nacelle = loft([[-5.5, 0.6], [-4.5, 1.55], [0, 1.85], [2.6, 1.7], [3.2, 1.2]].map(([z, r]) => Array.from({ length: 14 }, (_, i) => V(Math.cos((i / 14) * TAU) * r, 89.4 + Math.sin((i / 14) * TAU) * r, z))), { capStart: true, capEnd: true, flip: true });
  const body = finish([P(towerGeo, '#e4e6e6'), P(nacelle, '#e8eaea')]);
  // one blade: a twisting aerofoil 52 m long
  const stations = [[1.5, 1.2, 1.2, 0], [6, 3.6, 0.7, 0.35], [14, 4.1, 0.42, 0.26], [28, 2.8, 0.24, 0.14], [42, 1.7, 0.14, 0.06], [52, 0.5, 0.05, 0]];
  const blade = loft(stations.map(([y, chord, thick, twist]) => Array.from({ length: 10 }, (_, i) => {
    const a = (i / 10) * TAU, x = Math.cos(a) * chord * 0.5 - chord * 0.14, z = Math.sin(a) * thick * 0.5;
    return V(x * Math.cos(twist) - z * Math.sin(twist), y, x * Math.sin(twist) + z * Math.cos(twist));
  })), { capStart: true, capEnd: true });
  const blades = [0, 1, 2].map((k) => P(blade.clone().rotateZ((k / 3) * TAU), '#eceeee'));
  blade.dispose();
  blades.push(P(new THREE.SphereGeometry(1.55, 14, 10).scale(1, 1, 1.5), '#e8eaea'));
  return { body, rotor: finish(blades) };
}

registerWonder('turbines', {
  lead: 1300, trail: 300,
  create(f, params = {}) {
    const count = Math.max(1, Math.round(params.count ?? 7));
    const side = Math.sign(params.d ?? -1) || 1, dist = Math.abs(params.d ?? 260);
    const scale = params.scale ?? 1;
    const parts = memo(shapes, 'turbine', turbineParts);
    const material = memo(materials, 'turbine', () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.05 }));
    const base = f.pos(f.at + 250, side * (dist + 100), 60);
    const bodies = new THREE.InstancedMesh(parts.body, material, count);
    const rotors = new THREE.InstancedMesh(parts.rotor, material, count);
    const lamps = new THREE.InstancedMesh(memo(shapes, 'beacon', () => new THREE.SphereGeometry(0.7, 8, 6)), memo(materials, 'beacon', () => new THREE.MeshBasicMaterial({ color: '#ff2a18' })), count);
    for (const m of [bodies, rotors, lamps]) { m.boundingSphere = new THREE.Sphere(base.clone(), 900); f.group.add(m); f.own(m); }
    const items = Array.from({ length: count }, (_, i) => {
      const s = f.at + i * 120 + f.rnd() * 60, d = side * (dist + (i % 3) * 95 + f.rnd() * 40);
      return { s, d, p: f.pos(s, d, Math.max(f.groundY(s, d), f.level) - 0.5), yaw: f.facing(s, side) - side * 0.6, phase: f.rnd() * TAU, w: 0.95 + f.rnd() * 0.2 };
    });
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), r = new THREE.Quaternion(), s3 = V(scale, scale, scale), z = V(0, 0, 1);
    items.forEach((it, i) => {
      q.setFromAxisAngle(UP, it.yaw);
      bodies.setMatrixAt(i, m.compose(it.p, q, s3));
    });
    const update = ({ t = 0, night = 0, weather } = {}) => {
      const wind = 1 + (weather?.storm || 0) * 0.8;
      items.forEach((it, i) => {
        q.setFromAxisAngle(UP, it.yaw);
        r.setFromAxisAngle(z, -(it.phase + t * it.w * wind));
        const hub = V(0, 89.4, 3.9).multiplyScalar(scale).applyQuaternion(q).add(it.p);
        rotors.setMatrixAt(i, m.compose(hub, q.clone().multiply(r), s3));
        const lamp = V(0, 91.8, -1).multiplyScalar(scale).applyQuaternion(q).add(it.p);
        const blink = night > 0.2 && (t % 2) < 0.6 ? 1 : 0.001;
        lamps.setMatrixAt(i, m.compose(lamp, q, V(blink, blink, blink)));
      });
      rotors.instanceMatrix.needsUpdate = true;
      lamps.instanceMatrix.needsUpdate = true;
    };
    update();
    return { update };
  },
});

/* ================================ rock ================================ */
// a heightfield crag: height(a, x) over a along [-1,1] and x across [0,1]; the grid is denser where
// the face is, and vertices are shoved about for ledges and cracks
export function* crag(nu, nv, point, rough = 1, seed = 1) {
  const g = new THREE.PlaneGeometry(1, 1, nu, nv);
  const p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    if (i % 1200 === 1199) yield;
    const q = point(uv.getX(i), uv.getY(i));
    const n1 = fbm3(q.x * 0.13 + seed, q.y * 0.3, q.z * 0.13), n2 = fbm3(q.x * 0.45, q.y * 0.9 + seed, q.z * 0.45), n3 = noise3(q.x * 1.3, q.y * 2.2, q.z * 1.3) - 0.5;
    const hold = clamp01(Math.min(uv.getX(i), 1 - uv.getX(i)) * 8);
    q.x += (n1 * 3.4 + n2 * 1.3 + n3 * 0.6) * rough * hold;
    q.y += (n2 * 1.6 + n3 * 0.4) * rough * hold * clamp01(q.y * 0.3);
    q.z += (n1 * 2 + n3 * 0.6) * rough * hold;
    p.setXYZ(i, q.x, q.y, q.z);
  }
  g.computeVertexNormals();
  return g;
}

/* ================================ waterfall ================================ */
function fallMaterial() {
  return memo(materials, 'fall', () => new THREE.ShaderMaterial({
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uTime: { value: 0 }, uColour: { value: C('#dfe8ee') } },
    transparent: true, depthWrite: false, fog: true, side: THREE.DoubleSide,
    vertexShader: `
      attribute vec2 aFlow; varying vec2 vUv; varying vec2 vFlow;
      #include <fog_pars_vertex>
      void main(){
        vUv = uv; vFlow = aFlow;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `
      uniform float uTime; uniform vec3 uColour; varying vec2 vUv; varying vec2 vFlow;
      #include <fog_pars_fragment>
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
      void main(){
        // vFlow: metres across and metres fallen
        float fallen = vFlow.y;
        float v = sqrt(fallen + 4.) * 4.4 - uTime * 4.2;
        float x = vFlow.x;
        float streak = n(vec2(x * 1.7 + n(vec2(x * .6, v * .3)) * 1.4, v * .55)) * .55 + n(vec2(x * 4.5, v * 1.3)) * .3 + n(vec2(x * 11., v * 3.1)) * .15;
        float edge = smoothstep(0., .28, vUv.x) * smoothstep(1., .72, vUv.x);
        float break_ = smoothstep(.05, .55, vUv.y);        // thinning into ragged veils lower down
        float a = clamp((streak - .34 + .2 * (1. - break_)) * 2.6, 0., 1.) * edge;
        a = max(a, edge * (1. - smoothstep(0., .1, vUv.y)) * .9);
        vec3 c = uColour * (.72 + .55 * smoothstep(.4, .75, streak));
        if (a < .02) discard;
        gl_FragColor = vec4(c, a * .95);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  }));
}

registerWonder('waterfall', {
  lead: 1100, trail: 220,
  *create(f, params = {}) {
    const side = Math.sign(params.d ?? 1) || 1, dist = Math.abs(params.d ?? 70);
    const H = params.height ?? 38, W = params.width ?? 12;
    const span = W + 30;
    const s0 = f.at + span / 2;
    const d0 = side * Math.max(dist, f.half + 24); // the lip of the cliff
    const floor = Math.max(f.level, Math.min(f.groundY(s0, d0 - side * 6), f.groundY(s0, d0)));
    const X = f.roadX(s0) + d0, Z = -(s0 - f.zero);
    const halfLength = W / 2 + 34;
    const kit = f.kit;
    // height of the cliff top along it: a shoulder either side of the notch where the river spills
    const top = (a) => {
      const z = a * halfLength, notch = 1 - smooth(W * 0.45, W * 0.75, Math.abs(z));
      const ends = 1 - smooth(0.45, 1, Math.abs(a));
      return (H * (0.42 + 0.58 * ends) + (noise3(z * 0.09, 3, 1) - 0.5) * 9 * ends) * (1 - notch) + (H - 2.2) * notch;
    };
    // cross-section from the foot, up the face, over the top and down the back
    const section = (v, h) => {
      if (v < 0.62) { const k = v / 0.62; return [lerp(-2.5, 3.5, Math.pow(k, 2.2)) + Math.sin(k * 9) * 0.8, k * h]; }
      const k = (v - 0.62) / 0.38;
      return [3.5 + k * 46, h * (1 - smooth(0.05, 1, k)) + 1.2 * Math.sin(k * 3.14159)];
    };
    const make = function* () {
      const g = yield* crag(108, 52, (u, v) => {
        const a = u * 2 - 1, h = top(a) * (1 - smooth(0.86, 1, Math.abs(a)));
        const [x, y] = section(v, h);
        const recess = (1 - smooth(W * 0.4, W * 0.9, Math.abs(a * halfLength))) * 2.5;
        const along = a * halfLength, face = v < 0.66 ? 1 : 0;
        const bed = (noise3(y * 0.42 + noise3(along * 0.05, 0, 7) * 1.6, along * 0.02, 5) - 0.5) * 3.2;
        const joint = Math.abs(noise3(along * 0.26, y * 0.035, 2) - 0.5) * 7 + Math.abs(noise3(along * 0.8, y * 0.1, 8) - 0.5) * 1.6;
        return V(side * (x + recess + Math.abs(a) * Math.abs(a) * 8 + face * (bed + joint - 1.4)), y - 1, a * halfLength);
      }, 1.15, 3);
      if (side < 0) { const i = g.index.array; for (let k = 0; k < i.length; k += 3) { const t = i[k + 1]; i[k + 1] = i[k + 2]; i[k + 2] = t; } g.computeVertexNormals(); }
      return g;
    };
    const rock = yield* make();
    yield;
    // normals must look out towards the road
    const n = rock.attributes.normal;
    if (n.getX(34 * 109 + 18) * side > 0) { const i = rock.index.array; for (let k = 0; k < i.length; k += 3) { const t = i[k + 1]; i[k + 1] = i[k + 2]; i[k + 2] = t; } rock.computeVertexNormals(); }
    const b = new kit.Builder();
    const p = rock.attributes.position, nor = rock.attributes.normal;
    // boulders round the pool
    const boulder = new THREE.IcosahedronGeometry(1, 2);
    const bp = boulder.attributes.position;
    for (let i = 0; i < bp.count; i++) { const q = V().fromBufferAttribute(bp, i); q.multiplyScalar(0.72 + noise3(q.x * 2.3, q.y * 2.3, q.z * 2.3) * 0.6); bp.setXYZ(i, q.x, q.y * 0.72, q.z); }
    boulder.computeVertexNormals();
    for (let i = 0; i < 26; i++) {
      const z = (f.rnd() - 0.5) * (W + 24), x = -side * (3 + f.rnd() * 8 + (Math.abs(z) < W * 0.5 ? 5 : 0)), r = 0.5 + Math.pow(f.rnd(), 2) * 2.2;
      b.mesh(boulder, i % 3 ? 'rock#aeb8c6' : 'rock#8d97a6', new THREE.Matrix4().makeRotationY(f.rnd() * 6).scale(V(r, r, r)).setPosition(x, r * 0.25 - 0.3, z));
    }
    yield;
    // shrubs rooted along the brink, on the ledges and round the pool
    const spots = [];
    for (let i = 0; i < p.count; i++) {
      if ((nor.getY(i) > 0.55 && p.getY(i) > 2 && Math.abs(p.getZ(i)) > W * 0.7) && f.rnd() < 0.09) spots.push([p.getX(i), p.getY(i), p.getZ(i)]);
    }
    for (let i = 0; i < Math.min(130, spots.length); i++) {
      const [x, y, z] = spots[Math.floor((i * spots.length) / Math.min(130, spots.length))], r = 0.5 + f.rnd() * f.rnd() * 1.7;
      shrub(b, f.rnd, x, y + r * 0.25, z, r);
      if (i % 25 === 24) yield;
    }
    for (let i = 0; i < 40; i++) {
      const z = (f.rnd() < 0.5 ? -1 : 1) * (W * 0.75 + f.rnd() * 26), r = 0.4 + f.rnd() * 1.1;
      shrub(b, f.rnd, -side * (2 + f.rnd() * 3), r * 0.3, z, r, ['leaf#56762f', 'leaf#718f3e', 'leaf#85a04a']);
    }
    boulder.dispose();
    yield;
    const [geo, mat] = b.part(kit);
    yield;
    f.own(geo);
    const cliff = new THREE.Mesh(geo, mat);
    cliff.castShadow = cliff.receiveShadow = true;
    cliff.position.set(X, floor, Z);
    f.group.add(cliff);
    // the face itself: moss and grass on whatever is flat enough, bare and dark where the water wets it
    const face = cragged(rock, (q, m) => {
      const spray = smooth(W * 0.55, W * 1.1, Math.abs(q.z));
      return (smooth(0.3, 0.75, m.y) * 0.75 + (noise3(q.x * 0.13, q.y * 0.16, q.z * 0.13) - 0.45) * 1.3 + 0.12) * spray;
    });
    const tones = face.attributes.color;
    for (let i = 0; i < tones.count; i++) {
      const q = face.attributes.position, wet = 0.5 + 0.5 * smooth(W * 0.35, W * 1.2, Math.abs(q.getZ(i)));
      tones.setXYZ(i, tones.getX(i) * wet, tones.getY(i) * wet, tones.getZ(i) * wet);
    }
    f.own(face);
    const scarp = new THREE.Mesh(face, cragMaterial());
    scarp.castShadow = scarp.receiveShadow = true;
    scarp.position.copy(cliff.position);
    f.group.add(scarp);
    // the water: two or three ribbons leaping from the notch and falling to the pool
    const ribbons = [[-W * 0.17, W * 0.56, 0], [W * 0.3, W * 0.22, 0.5], [-W * 0.4, W * 0.12, 1]];
    const water = [];
    for (const [off, width, push] of ribbons) {
      const lipY = H - 3 - push * 0.4, rows = 24;
      const pos = [], uv = [], flow = [], idx = [];
      for (let j = 0; j <= rows; j++) {
        const k = j / rows, fallen = k * (lipY + 0.6);
        const out = 2.2 + Math.sqrt(fallen) * (0.95 + push * 0.15) + push * 0.6 - (k < 0.04 ? 3 * (1 - k / 0.04) : 0);
        const spread = width * (1 + k * 0.45);
        for (let i = 0; i <= 6; i++) {
          const u = i / 6;
          pos.push(-side * (out - 3.6 + Math.sin(u * 3.14) * 0.8), lipY - fallen + (j === 0 ? 0.25 : 0), off + (u - 0.5) * spread * side);
          uv.push(u, k); flow.push(u * spread + off, fallen);
        }
        if (j < rows) for (let i = 0; i < 6; i++) { const a = j * 7 + i; idx.push(a, a + 7, a + 1, a + 1, a + 7, a + 8); }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      g.setAttribute('aFlow', new THREE.Float32BufferAttribute(flow, 2));
      g.setIndex(idx);
      water.push(g);
    }
    const waterGeo = mergeGeometries(water);
    water.forEach((g) => g.dispose());
    f.own(waterGeo);
    const fall = new THREE.Mesh(waterGeo, fallMaterial());
    fall.position.set(X, floor, Z);
    fall.renderOrder = 2;
    f.group.add(fall);
    // plunge pool with its foam, and the standing cloud of spray
    const poolX = X - side * 9;
    const pool = new THREE.Mesh(memo(shapes, 'pool', () => new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2)), memo(materials, 'pool', () => new THREE.MeshStandardMaterial({ color: '#173a3a', roughness: 0.08, metalness: 0.35, transparent: true, opacity: 0.93 })));
    pool.scale.set(9, 1, W * 0.9 + 4);
    pool.position.set(poolX + side * 1.5, floor + 0.22, Z);
    pool.receiveShadow = true;
    f.group.add(pool);
    const footX = X - side * (Math.sqrt(H) * 1.1 - 1);
    const foam = new THREE.Mesh(memo(shapes, 'ring', () => new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)), memo(materials, 'fallfoam', () => new THREE.MeshBasicMaterial({ map: sprite('puff'), transparent: true, depthWrite: false, opacity: 0.85 })));
    foam.scale.set(8, 1, W * 1.3);
    foam.position.set(footX - side, floor + 0.3, Z);
    foam.renderOrder = 2;
    f.group.add(foam);
    const mist = particles({ count: 150, from: (i, r) => [(r() - 0.5) * 3, r() * 1.5, (r() - 0.5) * W], vel: [-side * 1.3, 1.5, 0], spread: [1.3, 1, 1.4], drag: 0.35, life: 4.5, size: [1.2, 6], opacity: 0.14 });
    const splash = particles({ count: 160, map: 'spray', from: (i, r) => [(r() - 0.5) * 2, 0, (r() - 0.5) * W * 0.8], vel: [-side * 1.8, 6, 0], spread: [3, 3.5, 2], gravity: -9.8, life: 1.3, size: [0.4, 1.4], opacity: 0.7 });
    mist.at(footX, floor + 0.6, Z); splash.at(footX, floor + 0.3, Z);
    f.group.add(mist.mesh, splash.mesh);
    f.own(mist); f.own(splash);
    const update = ({ t = 0, night = 0 } = {}) => {
      const air = airColour(f, night);
      const m = fallMaterial();
      m.uniforms.uTime.value = t;
      m.uniforms.uColour.value.copy(air);
      mist.uniforms.uColour.value.copy(air); splash.uniforms.uColour.value.copy(air);
      foam.material.color.copy(air);
      mist.set(t); splash.set(t);
    };
    update();
    return { update };
  },
});

/* ================================ geysers and fumaroles ================================ */
// pale sinter crust with a steaming pool in the middle
function sinter(b, x, y, z, r, rnd, tint) {
  const n = 26;
  const radius = Array.from({ length: n }, () => r * (0.75 + rnd() * 0.5));
  const at = (i, k, h) => { const a = (i / n) * TAU, q = radius[i % n] * k; return V(x + Math.cos(a) * q, y + h, z + Math.sin(a) * q); };
  for (let i = 0; i < n; i++) {
    const rings = [[1, 0.02], [0.72, 0.3], [0.42, 0.55], [0.28, 0.72], [0.22, 0.6]];
    for (let k = 0; k < rings.length - 1; k++) {
      const [a0, h0] = rings[k], [a1, h1] = rings[k + 1];
      b.quad(at(i + 1, a0, h0 * r * 0.16), at(i, a0, h0 * r * 0.16), at(i, a1, h1 * r * 0.16), at(i + 1, a1, h1 * r * 0.16), k === 0 ? tint[0] : k === 1 ? tint[1] : tint[2]);
    }
    b.tri(V(x, y + 0.56 * r * 0.16, z), at(i + 1, 0.22, 0.6 * r * 0.16), at(i, 0.22, 0.6 * r * 0.16), 'glass#3aa8b0');
  }
}
const SINTER = { is: ['rubble#8a7a64', 'plaster#c8bca4', 'plaster#d8cfbc'], us: ['rubble#b89a78', 'plaster#d8c8a8', 'plaster#c87a3a'], nz: ['rubble#a89a84', 'plaster#d8d0bc', 'plaster#c8b060'] };

registerWonder('geyser', {
  lead: 800, trail: 180,
  create(f, params = {}) {
    const side = Math.sign(params.d ?? -1) || 1, dist = Math.abs(params.d ?? 48);
    const H = params.height ?? 24;
    const d = side * Math.max(dist, f.half + 16);
    const y = Math.max(f.groundY(f.at, d), f.level);
    const tint = SINTER[countryOf(f)] || SINTER.is;
    f.build((b) => {
      sinter(b, 0, 0, 0, 9, f.rnd, tint);
      for (let i = 0; i < 5; i++) sinter(b, (f.rnd() - 0.5) * 22, -0.05, (f.rnd() - 0.5) * 24, 1.6 + f.rnd() * 2, f.rnd, tint);
    }, f.at, d, { y: y + 0.02 });
    const X = f.roadX(f.at) + d, Z = -(f.at - f.zero);
    const jet = particles({ count: 340, map: 'spray', from: (i, r) => [(r() - 0.5) * 0.8, 0, (r() - 0.5) * 0.8], vel: [0, Math.sqrt(2 * 9.8 * H) * 0.82, 0], spread: [1.6, 4.5, 1.6], gravity: -9.8, life: 3.6, size: [0.7, 3.4], opacity: 0.85, once: true });
    const column = particles({ count: 150, from: (i, r) => [(r() - 0.5) * 2, r() * H * 0.7, (r() - 0.5) * 2], vel: [0.4, 3, 0], spread: [1.5, 2.5, 1.5], wind: [0.55, 0.1, 0], drag: 0.5, life: 6, size: [2, 9], opacity: 0.55, once: true });
    const idle = particles({ count: 50, vel: [0.3, 1.4, 0], spread: [0.6, 0.5, 0.6], wind: [0.25, 0, 0], life: 5, size: [1, 5], opacity: 0.35 });
    for (const p of [jet, column, idle]) { p.at(X, y + 0.9, Z); f.group.add(p.mesh); f.own(p); }
    let next = null;
    const update = ({ t = 0, night = 0, ds = 0 } = {}) => {
      const air = airColour(f, night);
      if (next === null && ds > -330) next = t + 1.5;
      if (next !== null && t >= next) { jet.fire(t); column.fire(t + 0.5); next = t + 8.5; }
      for (const p of [jet, column, idle]) { p.set(t); p.uniforms.uColour.value.copy(air); }
    };
    update();
    return { update };
  },
});

registerWonder('steam', {
  lead: 800, trail: 180,
  create(f, params = {}) {
    const side = Math.sign(params.d ?? 1) || 1, dist = Math.abs(params.d ?? 30);
    const count = Math.max(1, Math.round(params.count ?? 7));
    const tint = SINTER[countryOf(f)] || SINTER.is;
    const vents = [];
    for (let i = 0; i < count; i++) {
      const s = f.at + (f.rnd() - 0.4) * 80, d = side * Math.max(f.half + 8, dist + (f.rnd() - 0.4) * 34);
      vents.push({ s, d, y: Math.max(f.groundY(s, d), f.level), big: 0.6 + f.rnd() * 0.8 });
    }
    const origin = { s: f.at, d: side * dist };
    f.build((b) => {
      for (const v of vents) sinter(b, v.d - origin.d, v.y, -(v.s - origin.s), 1.5 + v.big * 1.8, f.rnd, tint);
    }, origin.s, origin.d, { y: 0.02 });
    const clouds = vents.map((v) => {
      const p = particles({ count: 46, vel: [0.35, 1.5 * v.big + 0.6, 0], spread: [0.45, 0.5, 0.45], wind: [0.22, 0.02, 0], drag: 0.12, life: 7, size: [0.8, 6 * v.big + 2], opacity: 0.38 });
      p.at(f.roadX(v.s) + v.d, v.y + 0.3, -(v.s - f.zero));
      f.group.add(p.mesh);
      f.own(p);
      return p;
    });
    const update = ({ t = 0, night = 0 } = {}) => {
      const air = airColour(f, night);
      clouds.forEach((p, i) => { p.set(t + i * 1.7); p.uniforms.uColour.value.copy(air); });
    };
    update();
    return { update };
  },
});

/* ================================ volcano ================================ */
registerWonder('volcano', {
  lead: 2200, trail: 900,
  create(f, params = {}) {
    const side = Math.sign(params.d ?? -1) || 1, dist = Math.abs(params.d ?? 1800);
    const H = params.height ?? 520, R = H * 2.1;
    const snow = params.snow ?? false;
    const s0 = f.at + 900;
    const X = f.roadX(f.at) + side * dist, Z = -(s0 - f.zero);
    const nr = 40, na = 96, pos = [], col = [], idx = [];
    for (let i = 0; i <= nr; i++) {
      const k = i / nr; // 0 rim .. 1 foot
      for (let j = 0; j <= na; j++) {
        const a = (j / na) * TAU;
        const gully = fbm3(Math.cos(a) * 9, k * 2.2, Math.sin(a) * 9) * (0.25 + k) + fbm3(Math.cos(a) * 26, k * 6, Math.sin(a) * 26) * 0.3;
        const r = (0.085 + Math.pow(k, 1.15) * 0.915) * R * (1 + gully * 0.12);
        const y = H * (Math.pow(1 - k, 1.75)) - (i === 0 ? 0 : 0) + gully * H * 0.085 * Math.sin(Math.PI * Math.min(1, k * 1.2)) + (i < 2 ? fbm3(a * 3, 1, 2) * H * 0.05 : 0);
        pos.push(Math.cos(a) * r, y, Math.sin(a) * r);
        const rock = C('#4a3c36').lerp(C('#6e5a4a'), clamp01(noise3(a * 7, k * 9, 1)));
        const green = C('#34502c').lerp(C('#4e6436'), noise3(a * 19, k * 23, 2));
        const c = rock.lerp(green, smooth(0.42, 0.72, k + gully * 0.5));
        if (snow) c.lerp(C('#e8edf4'), 1 - smooth(0.16, 0.34, k + gully * 0.55));
        col.push(c.r, c.g, c.b);
      }
    }
    for (let i = 0; i < nr; i++) for (let j = 0; j < na; j++) { const a = i * (na + 1) + j, b = a + na + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const material = new THREE.ShaderMaterial({
      uniforms: { uAir: { value: C('#b9c8da') }, uSun: { value: V(0.4, 0.6, 0.5).normalize() }, uLight: { value: 1 }, uHaze: { value: 0.42 }, uBase: { value: 0 }, uTop: { value: H }, uGlow: { value: 0 } },
      vertexColors: true, fog: false,
      vertexShader: 'varying vec3 vC, vN; varying float vY; uniform float uTop; void main(){ vC = color; vN = normalize(normalMatrix * normal); vY = position.y / uTop; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `
        uniform vec3 uAir, uSun; uniform float uLight, uHaze, uGlow; varying vec3 vC, vN; varying float vY;
        void main(){
          vec3 sun = normalize((viewMatrix * vec4(uSun, 0.)).xyz);
          float lit = .42 + .9 * max(dot(normalize(vN), sun), 0.);
          vec3 c = vC * lit * uLight + vec3(1., .3, .05) * uGlow * smoothstep(.95, 1., vY);
          // the air between grows thicker towards the foot of the mountain
          c = mix(c, uAir, clamp(uHaze + (1. - smoothstep(0., .5, vY)) * .42, 0., 1.));
          gl_FragColor = vec4(c, 1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    const hill = new THREE.Mesh(geo, material);
    hill.position.set(X, f.level - 12, Z);
    hill.renderOrder = -1;
    f.group.add(hill);
    f.own(geo); f.own(material);
    const plume = particles({ count: 60, vel: [14, 16, 0], spread: [5, 5, 6], wind: [0.5, -0.12, 0], drag: 0.03, life: 26, size: [60, 260], opacity: 0.6 });
    plume.mesh.material.fog = false;
    plume.at(X, f.level - 12 + H - 8, Z);
    f.group.add(plume.mesh);
    f.own(plume);
    const update = ({ t = 0, night = 0, weather } = {}) => {
      const seen = presence('volcano', { night, weather });
      hill.visible = plume.mesh.visible = seen > 0.2;
      const scene = sceneOf(f.group);
      if (scene?.fog) material.uniforms.uAir.value.copy(scene.fog.color);
      material.uniforms.uLight.value = lerp(1, 0.08, night);
      material.uniforms.uHaze.value = 0.36 + (1 - seen) * 0.6;
      material.uniforms.uGlow.value = smooth(0.4, 0.8, night) * (0.7 + 0.3 * Math.sin(t * 0.9) * Math.sin(t * 2.3));
      plume.uniforms.uColour.value.copy(airColour(f, night)).multiplyScalar(0.85);
      plume.set(t);
    };
    update();
    return { update };
  },
});

/* ================================ fields in bloom ================================ */
// A field is thousands of crossed cards, each a clump painted leaf by leaf and flower by flower.
const TAU_ = Math.PI * 2;
function brush(g, r) {
  return {
    stem(x0, y0, x1, y1, w, colour, bend = 0) {
      g.strokeStyle = colour; g.lineWidth = w; g.lineCap = 'round';
      g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo((x0 + x1) / 2 + bend, (y0 + y1) / 2, x1, y1); g.stroke();
    },
    oval(x, y, rx, ry, colour, turn = 0) { g.fillStyle = colour; g.beginPath(); g.ellipse(x, y, rx, ry, turn, 0, TAU_); g.fill(); },
    flower(x, y, n, len, wide, colour, centre, squash = 1, turn = r() * TAU_) {
      g.save(); g.translate(x, y); g.scale(1, squash);
      for (let i = 0; i < n; i++) {
        const a = turn + (i / n) * TAU_;
        g.fillStyle = i % 3 ? colour : shade(colour, 0.88);
        g.beginPath(); g.ellipse(Math.cos(a) * len * 0.55, Math.sin(a) * len * 0.55, len * 0.55, wide, a, 0, TAU_); g.fill();
      }
      if (centre) { g.fillStyle = centre; g.beginPath(); g.arc(0, 0, len * 0.32, 0, TAU_); g.fill(); }
      g.restore();
    },
  };
}
const shade = (hex, k) => {
  const n = parseInt(hex.slice(1), 16);
  const part = (v) => Math.max(0, Math.min(255, Math.round(v * k)));
  return `#${((part(n >> 16) << 16) | (part((n >> 8) & 255) << 8) | part(n & 255)).toString(16).padStart(6, '0')}`;
};

// size in metres [width, height]; side(g, b, r, colour) paints a 256 px square, ground line at the bottom;
// top paints the same clump seen from above
const BLOOMS = {
  lavender: { size: [0.8, 0.68], rows: 1.6, step: 0.5, ground: '#7a6450',
    side(b, r) {
      for (let i = 0; i < 150; i++) { const x = 128 + (r() - 0.5) * 70; b.stem(x, 256, 128 + (r() - 0.5) * 230, 60 + r() * 150, 1.6, shade('#76896a', 0.7 + r() * 0.5), (r() - 0.5) * 20); }
      for (let i = 0; i < 90; i++) {
        const a = (r() - 0.5) * 2.1, len = 130 + r() * 90, x = 128 + Math.sin(a) * len * 0.62, y = 256 - Math.cos(a * 0.9) * len;
        b.stem(128 + (r() - 0.5) * 50, 250, x, y, 1.8, '#718264');
        const hue = r() < 0.5 ? '#8a68d4' : '#6a4cb4';
        for (let k = 0; k < 11; k++) b.oval(x - Math.sin(a) * k * 3.3 + (r() - 0.5) * 5, y + k * 3.6, 3.6, 5.4, shade(hue, 0.75 + r() * 0.55), a);
      }
    },
    top(b, r) { for (let i = 0; i < 420; i++) { const a = r() * TAU_, k = Math.sqrt(r()) * 112; b.oval(128 + Math.cos(a) * k, 128 + Math.sin(a) * k, 6, 4, shade(r() < 0.75 ? '#7c5cc4' : '#6e8260', 0.7 + r() * 0.6), a); } } },
  tulip: { size: [0.6, 0.55], rows: 1.05, step: 0.34, ground: '#4a3826', colours: ['#d8201c', '#f4c214', '#e8508a', '#f4f0e4', '#8a2a8a', '#f07014'], bands: true,
    side(b, r, c) {
      for (let i = 0; i < 26; i++) { const x = 30 + r() * 196; b.oval(x + (r() - 0.5) * 30, 205 - r() * 40, 9, 46 + r() * 20, shade('#5a8a3c', 0.7 + r() * 0.5), (r() - 0.5) * 0.9); }
      for (let i = 0; i < 16; i++) {
        const x = 24 + r() * 208, y = 40 + r() * 80;
        b.stem(x + (r() - 0.5) * 20, 256, x, y + 14, 4.5, '#4f7c32');
        const k = 0.85 + r() * 0.25;
        b.oval(x, y, 14, 21, shade(c, k * 0.82));
        b.oval(x - 7, y - 3, 8, 20, shade(c, k), -0.16); b.oval(x + 7, y - 3, 8, 20, shade(c, k * 1.1), 0.16); b.oval(x, y + 2, 8, 19, shade(c, k * 1.02));
      }
    },
    top(b, r, c) { for (let i = 0; i < 60; i++) b.oval(20 + r() * 216, 20 + r() * 216, 9, 24, shade('#5a8a3c', 0.6 + r() * 0.5), r() * 3); for (let i = 0; i < 26; i++) b.flower(30 + r() * 196, 30 + r() * 196, 6, 17, 8, shade(c, 0.85 + r() * 0.25), shade(c, 0.6)); } },
  sunflower: { size: [0.9, 1.75], rows: 1.0, step: 0.55, ground: '#5a4a30',
    side(b, r) {
      for (const [x, y, s] of [[92, 52, 1], [176, 88, 0.86], [126, 132, 0.7]]) {
        const jx = x + (r() - 0.5) * 30, jy = y + (r() - 0.5) * 20;
        b.stem(jx + (r() - 0.5) * 20, 256, jx, jy + 8, 5.5, '#56782a', (r() - 0.5) * 16);
        for (let k = 0; k < 7; k++) { const ly = jy + 30 + k * ((256 - jy - 40) / 7), side = k % 2 ? 1 : -1; b.oval(jx + side * (20 + r() * 14), ly, 25 * s + 6, 9 * s + 3, shade('#4e7a28', 0.65 + r() * 0.6), side * (0.35 + r() * 0.3)); }
        // the head: seen nearly face on, squashed because the pictel is twice as tall as wide
        b.flower(jx, jy, 20, 46 * s, 8 * s, '#f8b808', null, 0.52);
        b.flower(jx, jy, 14, 36 * s, 7 * s, '#ffcc18', null, 0.52);
        b.oval(jx, jy, 19 * s, 10 * s, '#4a2a10'); b.oval(jx, jy, 12 * s, 6 * s, '#70481c');
      }
    },
    top(b, r) { for (let i = 0; i < 26; i++) b.oval(20 + r() * 216, 20 + r() * 216, 34, 18, shade('#4e7a28', 0.6 + r() * 0.6), r() * 3); for (let i = 0; i < 4; i++) { const x = 56 + r() * 144, y = 56 + r() * 144; b.flower(x, y, 18, 40, 7, '#f8b808', '#4a2a10'); } } },
  rapeseed: { size: [0.85, 0.95], step: 0.55, ground: '#5c7a22', side: (b, r) => sprays(b, r, '#f8e018', '#6a8a2a', 46, 40, 5), top: (b, r) => heads(b, r, '#f8e018', '#6a8a2a', 130, 7) },
  mustard: { size: [0.8, 0.82], step: 0.55, ground: '#647a26', side: (b, r) => sprays(b, r, '#f4cc08', '#5e7c2a', 42, 36, 5), top: (b, r) => heads(b, r, '#f4cc08', '#5e7c2a', 120, 7) },
  buckwheat: { size: [0.75, 0.62], step: 0.5, ground: '#5a6a34', side: (b, r) => sprays(b, r, '#faf6f0', '#8a5a44', 40, 34, 5.5, '#f0b8c8'), top: (b, r) => heads(b, r, '#faf6f0', '#5a7a34', 120, 7, '#f0b8c8') },
  poppy: { size: [0.8, 0.6], step: 0.62, ground: '#6e7c30',
    side(b, r) {
      for (let i = 0; i < 150; i++) { const x = r() * 256; b.stem(x, 258, x + (r() - 0.5) * 60, 130 + r() * 110, 2.2, shade('#7e9038', 0.6 + r() * 0.7), (r() - 0.5) * 30); }
      for (let i = 0; i < 17; i++) { const x = 22 + r() * 212, y = 22 + r() * 140, s = 0.7 + r() * 0.5; b.stem(x + (r() - 0.5) * 40, 256, x, y, 2, '#6a8432', (r() - 0.5) * 30); b.oval(x - 8 * s, y, 15 * s, 13 * s, shade('#e02414', 0.82)); b.oval(x + 9 * s, y + 1, 15 * s, 13 * s, '#e8300f'); b.oval(x, y + 4 * s, 16 * s, 11 * s, '#f03818'); b.oval(x, y - 1, 5 * s, 4 * s, '#20100c'); }
    },
    top(b, r) { for (let i = 0; i < 220; i++) b.oval(r() * 256, r() * 256, 3, 14, shade('#7e9038', 0.6 + r() * 0.7), r() * 3); for (let i = 0; i < 17; i++) b.flower(20 + r() * 216, 20 + r() * 216, 4, 19, 14, '#e8280f', '#20100c'); } },
  lupine: { size: [0.85, 0.85], step: 0.7, ground: '#566a2c', colours: ['#6a4ac8', '#4a5ac8', '#c05aa8', '#8a50c0'],
    side(b, r, c) {
      for (let i = 0; i < 40; i++) b.flower(20 + r() * 216, 180 + r() * 70, 7, 22 + r() * 10, 5, shade('#4e7a2c', 0.65 + r() * 0.6), null, 0.6);
      for (let i = 0; i < 11; i++) {
        const x = 26 + r() * 204, y = 14 + r() * 80;
        b.stem(x + (r() - 0.5) * 26, 240, x, y, 3.4, '#587a30');
        for (let k = 0; k < 17; k++) { const w = 3 + k * 0.6; for (const s of [-1, 0, 1]) b.oval(x + s * w * 0.8 + (r() - 0.5) * 3, y + k * 6.2, 4.6, 4, shade(k < 3 ? '#e8e0f4' : c, 0.78 + r() * 0.45)); }
      }
    },
    top(b, r, c) { for (let i = 0; i < 46; i++) b.flower(20 + r() * 216, 20 + r() * 216, 7, 24, 5, shade('#4e7a2c', 0.65 + r() * 0.6), null); for (let i = 0; i < 70; i++) b.oval(30 + r() * 196, 30 + r() * 196, 8, 8, shade(c, 0.75 + r() * 0.5)); } },
  cosmos: { size: [0.85, 1.0], step: 0.6, ground: '#5e7a34', colours: ['#f07ab0', '#e83c88', '#f8d0e0', '#f6f2ee'],
    side(b, r, c) {
      for (let i = 0; i < 130; i++) { const x = 40 + r() * 176; b.stem(x, 250 - r() * 20, x + (r() - 0.5) * 90, 80 + r() * 150, 1.3, shade('#6e9040', 0.65 + r() * 0.6), (r() - 0.5) * 30); }
      for (let i = 0; i < 17; i++) { const x = 24 + r() * 208, y = 20 + r() * 130; b.stem(x + (r() - 0.5) * 40, 256, x, y, 2, '#70903c', (r() - 0.5) * 26); b.flower(x, y, 8, 17 + r() * 5, 6.5, shade(c, 0.9 + r() * 0.2), '#e8b410', 0.62 + r() * 0.35); }
    },
    top(b, r, c) { for (let i = 0; i < 200; i++) b.stem(r() * 256, r() * 256, r() * 256, r() * 256, 1, shade('#6e9040', 0.6 + r() * 0.5)); for (let i = 0; i < 24; i++) b.flower(20 + r() * 216, 20 + r() * 216, 8, 18, 7, shade(c, 0.9 + r() * 0.2), '#e8b410'); } },
  daisy: { size: [0.8, 0.36], step: 0.65, ground: '#5c7a30',
    side(b, r) {
      for (let i = 0; i < 170; i++) { const x = r() * 256; b.stem(x, 258, x + (r() - 0.5) * 40, 160 + r() * 80, 3, shade('#668c34', 0.6 + r() * 0.7)); }
      for (let i = 0; i < 20; i++) { const x = 16 + r() * 224, y = 40 + r() * 130; b.stem(x, 256, x, y, 2.4, '#5e8432'); b.flower(x, y, 11, 17, 5, '#f8f6f0', '#e8b410', 0.9); }
    },
    top(b, r) { for (let i = 0; i < 300; i++) b.oval(r() * 256, r() * 256, 3, 11, shade('#668c34', 0.6 + r() * 0.7), r() * 3); for (let i = 0; i < 24; i++) b.flower(16 + r() * 224, 16 + r() * 224, 11, 13, 3.6, '#f8f6f0', '#e8b410'); } },
  shibazakura: { size: [0.75, 0.2], step: 0.46, ground: '#c2588c', colours: ['#f06aa8', '#e04a92', '#f8b4d0', '#f4f0f4', '#c478c8'], bands: true,
    side(b, r, c) { for (let i = 0; i < 260; i++) { const x = r() * 256, y = 90 + r() * 150 - Math.sin((x / 256) * Math.PI) * 60; b.flower(x, y, 5, 11, 7, shade(c, 0.82 + r() * 0.35), shade(c, 0.6), 2.6); } },
    top(b, r, c) { for (let i = 0; i < 520; i++) { const a = r() * TAU_, k = Math.sqrt(r()) * 120; b.flower(128 + Math.cos(a) * k, 128 + Math.sin(a) * k, 5, 9, 5.5, shade(c, 0.82 + r() * 0.35), shade(c, 0.6)); } } },
};
function sprays(b, r, flower, leaf, stems, clusters, size, second) {
  for (let i = 0; i < 70; i++) { const x = 40 + r() * 176; b.oval(x + (r() - 0.5) * 60, 150 + r() * 100, 4, 18, shade(leaf, 0.7 + r() * 0.5), (r() - 0.5) * 2); }
  for (let i = 0; i < stems; i++) {
    const x = 16 + r() * 224, y = 16 + r() * 120;
    b.stem(128 + (r() - 0.5) * 120, 256, x, y, 2.2, shade(leaf, 0.85 + r() * 0.3), (r() - 0.5) * 30);
    const colour = second && r() < 0.28 ? second : flower;
    for (let k = 0; k < clusters / 3; k++) b.flower(x + (r() - 0.5) * 24, y + r() * 38 - 6, 4, size * (0.8 + r() * 0.5), size * 0.62, shade(colour, 0.85 + r() * 0.3), null);
  }
}
function heads(b, r, flower, leaf, n, size, second) {
  for (let i = 0; i < 120; i++) b.oval(r() * 256, r() * 256, 5, 16, shade(leaf, 0.6 + r() * 0.5), r() * 3);
  for (let i = 0; i < n; i++) {
    const a = r() * TAU_, k = Math.sqrt(r()) * 116, x = 128 + Math.cos(a) * k, y = 128 + Math.sin(a) * k, colour = second && r() < 0.28 ? second : flower;
    for (let j = 0; j < 4; j++) b.flower(x + (r() - 0.5) * 16, y + (r() - 0.5) * 16, 4, size, size * 0.6, shade(colour, 0.85 + r() * 0.3), null);
  }
}

function painted(name, colour, view, variant) {
  return memo(shapes, `bloom|${name}|${colour}|${view}|${variant}`, () => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 256;
    const g = canvas.getContext('2d');
    let seed = variant * 91 + name.length * 13 + (view === 'top' ? 5 : 0);
    const r = () => { const x = Math.sin((seed += 1.618) * 127.1) * 43758.5453; return x - Math.floor(x); };
    BLOOMS[name][view](brush(g, r), r, colour);
    const t = new THREE.CanvasTexture(canvas);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  });
}
function cardMaterial(map) {
  return memo(materials, `card|${map.uuid}`, () => {
    const m = new THREE.MeshStandardMaterial({ map, alphaTest: 0.42, side: THREE.DoubleSide, roughness: 1 });
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uClock = clock;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uClock;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          #ifdef USE_INSTANCING
          float k = position.y * position.y;
          transformed.x += sin(uClock * 1.7 + instanceMatrix[3].x * .9 + instanceMatrix[3].z * .6) * .05 * k;
          #endif`);
      // both faces of a card are lit from above, and distance must not thin the flowers away
      sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal *= faceDirection;')
        .replace('#include <alphatest_fragment>', 'diffuseColor.a *= 1. + max(0., log2(length(fwidth(vMapUv)) * 256.)) * .3;\n#include <alphatest_fragment>');
    };
    m.customProgramCacheKey = () => 'wonder-card';
    return m;
  });
}
// crossed upright cards, and one lying near the top for looking down on
function cards(width, height, upright) {
  const pos = [], uv = [], nor = [], idx = [];
  const quad = (pts) => {
    const at = pos.length / 3;
    pts.forEach(([x, y, z, u, v]) => { pos.push(x, y, z); uv.push(u, v); nor.push(0, 1, 0); });
    idx.push(at, at + 1, at + 2, at, at + 2, at + 3);
  };
  const w = width / 2;
  if (upright) {
    for (const a of [0, Math.PI / 3, (2 * Math.PI) / 3]) {
      const c = Math.cos(a) * w, s = Math.sin(a) * w;
      quad([[-c, 0, -s, 0, 0], [c, 0, s, 1, 0], [c, height, s, 1, 1], [-c, height, -s, 0, 1]]);
    }
  } else quad([[-w * 0.9, height * 0.72, w * 0.9, 0, 0], [w * 0.9, height * 0.72, w * 0.9, 1, 0], [w * 0.9, height * 0.72, -w * 0.9, 1, 1], [-w * 0.9, height * 0.72, -w * 0.9, 0, 1]]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(idx);
  return g;
}

registerWonder('flowerfield', {
  lead: 650, trail: 120,
  create(f, params = {}) {
    const name = params.flower || 'daisy';
    const bloom = BLOOMS[name];
    const side = Math.sign(params.d ?? 1) || 1;
    const near = params.near ?? f.half + 4, far = params.far ?? 75;
    const length = params.length ?? (f.span || 150);
    const colours = params.color ? [params.color] : bloom.colours || ['#ffffff'];
    const [width, height] = bloom.size;
    const variants = colours.length;
    // two paintings per colour; spacing grows with distance
    const spots = Array.from({ length: variants * 2 }, () => []);
    const step = bloom.step;
    let total = 0;
    const maxClumps = params.max ?? 9000;
    for (let d = near; d < far && total < maxClumps;) {
      const thin = d > near + 36 ? 1.9 : d > near + 22 ? 1.45 : d > near + 10 ? 1.15 : 1;
      for (let s = f.at; s < f.at + length && total < maxClumps; s += step * thin * (bloom.rows ? 0.85 : 1)) {
        const js = s + (f.rnd() - 0.5) * step * (bloom.rows ? 0.25 : 0.9), jd = side * (d + (f.rnd() - 0.5) * step * (bloom.rows ? 0.15 : 0.9));
        const y = f.groundY(js, jd);
        if (y < f.level + 0.05) continue;
        const colour = bloom.bands ? Math.floor((d - near) / 7) % variants : Math.min(variants - 1, Math.floor(noise3(js * 0.07, jd * 0.07, 3) * variants * 1.3));
        spots[colour * 2 + (total % 2)].push([js, jd, y, f.rnd(), thin]);
        total++;
      }
      d += (bloom.rows ?? step) * thin;
    }
    const centre = f.pos(f.at + length / 2, side * (near + far) / 2);
    const radius = Math.hypot(length, far - near) * 0.62 + 4;
    const o = new THREE.Object3D();
    const upright = memo(shapes, `cards|${name}`, () => cards(width, height, true));
    const flatCard = memo(shapes, `flat|${name}`, () => cards(width, height, false));
    spots.forEach((list, g) => {
      if (!list.length) return;
      for (const [geo, view] of [[upright, 'side'], [flatCard, 'top']]) {
        const mesh = new THREE.InstancedMesh(geo, cardMaterial(painted(name, colours[g >> 1], view, g % 2)), list.length);
        mesh.boundingSphere = new THREE.Sphere(centre.clone(), radius);
        mesh.receiveShadow = true;
        list.forEach(([s, d, y, k, thin], i) => {
          o.position.set(f.roadX(s) + d, y - 0.03, -(s - f.zero));
          o.rotation.set(0, bloom.rows ? f.heading(s) + (k - 0.5) * 0.5 : k * TAU, 0);
          o.scale.set(thin * (0.88 + k * 0.28), 0.86 + ((k * 7) % 1) * 0.28, thin * (0.88 + k * 0.28));
          o.updateMatrix();
          mesh.setMatrixAt(i, o.matrix);
        });
        f.group.add(mesh);
        f.own(mesh);
      }
    });
    // the tilled or grassy floor of the field, tinted so that gaps read as more of the same
    const cols = Math.ceil(length / 4), rowsN = 20, pos = [], col = [], idx = [];
    const floor = C(bloom.ground);
    for (let i = 0; i <= cols; i++) {
      const s = f.at + (i / cols) * length;
      for (let j = 0; j <= rowsN; j++) {
        const ragged = (noise3(s * 0.15, j, 4) - 0.5) * 1.2;
        const d = lerp(near - 0.5, far + 0.8, j / rowsN) + (j === 0 || j === rowsN ? ragged : 0), y = f.groundY(s, side * d);
        pos.push(f.roadX(s) + side * d, y + 0.035, -(s - f.zero));
        const c = bloom.bands ? C(colours[Math.floor(Math.max(0, d - near) / 7) % variants]).lerp(floor, 0.45) : floor;
        const tone = 0.75 + 0.5 * noise3(s * 0.45, d * 0.45, 1);
        col.push(c.r * tone, c.g * tone, c.b * tone);
        if (i < cols && j < rowsN) { const a = i * (rowsN + 1) + j, b = a + rowsN + 1; if (side > 0) idx.push(a, a + 1, b, a + 1, b + 1, b); else idx.push(a, b, a + 1, a + 1, b, b + 1); }
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const floorMesh = new THREE.Mesh(geo, memo(materials, 'fieldfloor', () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, polygonOffset: true, polygonOffsetFactor: -1 })));
    floorMesh.receiveShadow = true;
    f.group.add(floorMesh);
    f.own(geo);
    return { update: ({ t = 0 } = {}) => { clock.value = t; } };
  },
});
