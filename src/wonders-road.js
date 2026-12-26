// Things the road passes through or under: mountain tunnels, railway viaducts, each country's own
// gates and the decorations of its festivals. The carriageway and the room above it always stay free.
import * as THREE from 'three';
import {
  V, C, TAU, registerWonder, cache, memo, smooth, lerp, clamp01, countryOf, placeOf, noise3, fbm3, airColour, particles, shrub, cragged, cragMaterial, mergeGeometries,
} from './wonders-core.js';
import { makeTrain, track } from './wonders-rail.js';

const materials = cache();

// a Builder whose coordinates are (distance along the road, offset from its centre, height above it)
function roadBuilder(f) {
  const b = new f.kit.Builder();
  b.P = (s, d, h) => V(f.roadX(s) + d, f.roadY(s) + h, -(s - f.zero));
  return b;
}
function finish(f, b, { cast = true } = {}) {
  const [geo, mat] = b.part(f.kit);
  f.own(geo);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = cast;
  mesh.receiveShadow = true;
  f.group.add(mesh);
  return mesh;
}
// one sign painted once per destination
const boards = new WeakMap();
function board(f, key, spec) {
  let set = boards.get(f.kit);
  if (!set) boards.set(f.kit, set = new Map());
  return memo(set, key, () => f.kit.sign(spec));
}

/* ================================ tunnel ================================ */
const ARID = 'eg jo ma ae sa om qa kw bh dz tn ly ir'.split(' ');

registerWonder('tunnel', {
  lead: 900, trail: 220,
  // built over a few frames: the whole hill at once would be a visible stutter
  *create(f, params = {}) {
    const L = params.length ?? Math.max(90, f.span || 140);
    const s0 = f.at, s1 = s0 + L;
    const w = f.half + 1.5, wall = 3.1, rise = 3.7;
    const R = f.half + 36, H = params.height ?? 24;
    const green = !ARID.includes(countryOf(f));
    // the arch: from the foot of the left wall, over the crown, to the foot of the right one
    const profile = (k) => {
      if (k < 0.16) return [-w, (k / 0.16) * wall];
      if (k > 0.84) return [w, ((1 - k) / 0.16) * wall];
      const a = Math.PI * (1 - (k - 0.16) / 0.68);
      return [Math.cos(a) * w, wall + Math.sin(a) * rise];
    };
    // a broken skyline: two summits and gullies, not a dome
    const outline = (d) => {
      const base = H * Math.pow(Math.max(0, 1 - (d / R) * (d / R)), 0.75);
      const y = base * (1 + fbm3(d * 0.085, 1.3, s0 * 0.01) * 0.9 + fbm3(d * 0.27, 4.1, 0) * 0.3);
      return Math.abs(d) < w + 2 ? Math.max(y, wall + rise + 2.5) : y;
    };
    const height = (s, d) => {
      const edge = smooth(0, 14, Math.min(s - s0, s1 - s));
      const y = outline(d) + (fbm3(s * 0.05, d * 0.07, 2) * 13 + fbm3(s * 0.17, d * 0.2, 5) * 3.5) * edge * Math.min(1, outline(d) / 5);
      return Math.abs(d) < w + 2 ? Math.max(y, wall + rise + 2.5) : y;
    };
    const b = roadBuilder(f);
    const P = b.P;
    // the mountain over the top and the broken rock faces at its two ends, each one smooth grid
    const slabs = [];
    const grid = (nu, nv, point, flip) => {
      const pos = [], idx = [];
      for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const q = point(i, j); pos.push(q.x, q.y, q.z); }
      for (let i = 0; i < nu; i++) {
        for (let j = 0; j < nv; j++) {
          const a = i * (nv + 1) + j, c = a + 1, d = c + nv + 1, e = d - 1;
          if (flip) idx.push(a, d, c, a, e, d); else idx.push(a, c, d, a, d, e);
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setIndex(idx);
      g.computeVertexNormals();
      slabs.push(g);
    };
    const ns = Math.ceil(L / 3.5), nd = 52;
    grid(ns, nd, (i, j) => {
      const s = s0 + (L * i) / ns, d = -R + (2 * R * j) / nd;
      const jag = i > 0 && i < ns && j > 0 && j < nd ? (noise3(i * 1.7, j * 1.3, 4) - 0.5) * 1.2 : 0;
      // the flanks come down to meet the ground beside the road
      const y = j === 0 || j === nd ? Math.min(0, f.groundY(s, d) - f.roadY(s)) - 0.5 : height(s, d);
      return P(s, d + jag, y);
    });
    yield;
    // portals: rock face round the arch, with a ring of dressed stone
    for (const [s, toward] of [[s0, -1], [s1, 1]]) {
      const n = 64, rings = 14;
      // point (i across the arch, j from the arch out to the skyline) of the broken rock face
      grid(n, rings, (i, j) => {
        const k = i / n, t = j / rings;
        const [x, y] = profile(k);
        const d1 = -R + 2 * R * k;
        const top = i === 0 || i === n ? Math.min(0, f.groundY(s, d1) - f.roadY(s)) - 0.5 : outline(d1);
        const d = lerp(x, d1, t), h = lerp(y, top, t);
        const hold = Math.sin(Math.PI * t) * Math.min(1, j / 3);
        const relief = (Math.abs(noise3(d * 0.2, h * 0.07, s * 0.01) - 0.5) * 7 + fbm3(d * 0.35, h * 0.5, 9) * 3 - 1.4) * hold;
        return P(s + toward * relief, d, h);
      }, toward < 0);
      // the ground between the arch and the flanks
      for (const side of [-1, 1]) {
        const g = (d) => Math.min(0, f.groundY(s, side * d) - f.roadY(s)) - 0.5;
        const q = [P(s, side * w, g(w)), P(s, side * R, g(R)), P(s, side * R, 0), P(s, side * w, 0)];
        if ((side > 0) === (toward < 0)) b.quad(q[0], q[1], q[2], q[3], 'rock#b0bccc', { double: true }); else b.quad(q[1], q[0], q[3], q[2], 'rock#b0bccc', { double: true });
      }
      const face = s + toward * 0.55;
      for (let i = 0; i < 28; i++) {
        const k0 = i / 28, k1 = (i + 1) / 28;
        const [x0, y0] = profile(k0), [x1, y1] = profile(k1);
        const out = (x, y) => [x * (1 + 0.95 / w), y > wall ? wall + (y - wall) * (1 + 0.95 / rise) : y];
        const [u0, v0] = out(x0, y0), [u1, v1] = out(x1, y1);
        const mat = i % 2 ? 'stone#b4a48c' : 'stone#a8987e';
        b.quad(P(face, x0, y0), P(face, x1, y1), P(face, u1, v1), P(face, u0, v0), mat, { double: true });
        b.quad(P(s - toward * 0.1, x0, y0), P(s - toward * 0.1, x1, y1), P(face, x1, y1), P(face, x0, y0), mat, { double: true });
        b.quad(P(face, u0, v0), P(face, u1, v1), P(s - toward * 0.1, u1, v1), P(s - toward * 0.1, u0, v0), mat, { double: true });
      }
    }
    yield;
    // the lining
    const nl = Math.ceil(L / 6);
    for (let i = 0; i < nl; i++) {
      const a = s0 + (L * i) / nl, c = s0 + (L * (i + 1)) / nl;
      for (let j = 0; j < 22; j++) {
        const [x0, y0] = profile(j / 22), [x1, y1] = profile((j + 1) / 22);
        const low = y0 < 1.3 && y1 < 1.3;
        b.quad(P(a, x1, y1), P(a, x0, y0), P(c, x0, y0), P(c, x1, y1), low ? 'concrete#b8b4a8' : i % 2 ? 'concrete#57544e' : 'concrete#504d48', { double: true });
      }
    }
    yield;
    const hill = mergeGeometries(slabs);
    slabs.forEach((g) => g.dispose());
    cragged(hill, (q, m) => (green ? smooth(0.2, 0.75, m.y) * 0.8 + 0.22 + (noise3(q.x * 0.09, q.y * 0.12, q.z * 0.09) - 0.45) * 1.8 : 0), green ? '#a19684' : '#c3a47c');
    f.own(hill);
    const mountain = new THREE.Mesh(hill, cragMaterial());
    mountain.castShadow = mountain.receiveShadow = true;
    f.group.add(mountain);
    yield;
    // greenery clinging to the slopes
    if (green) {
      for (let i = 0; i < 170; i++) {
        const s = s0 + 1 + f.rnd() * (L - 2), d = (f.rnd() * 2 - 1) * (R - 3);
        const r = 0.7 + f.rnd() * 1.5, p = P(s, d, height(s, d) + r * 0.1);
        if (Math.abs(d) > w + 3 || (s > s0 + 2.5 && s < s1 - 2.5)) shrub(b, f.rnd, p.x, p.y, p.z, r, ['leaf#3e5a26', 'leaf#566c2e', 'leaf#6b8638'], 36);
        if (i % 25 === 24) yield;
      }
    }
    yield;
    finish(f, b);
    // lamps along the crown, always lit
    const lamps = Math.floor(L / 9);
    const lamp = new THREE.InstancedMesh(memo(materials, 'lampbox', () => new THREE.BoxGeometry(0.22, 0.12, 1.1)), memo(materials, 'tunnellamp', () => new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 1.55, 0.6) })), lamps * 2);
    const o = new THREE.Object3D();
    for (let i = 0; i < lamps * 2; i++) {
      const s = s0 + 5 + Math.floor(i / 2) * 9, side = i % 2 ? 1 : -1;
      // just under the lining: the arch is an ellipse, so its height over the lamp follows from how far out it hangs
      o.position.copy(roadBuilder(f).P(s, side * (w - 1.3), wall + rise * Math.sqrt(1 - ((w - 1.3) / w) ** 2) - 0.08));
      o.updateMatrix();
      lamp.setMatrixAt(i, o.matrix);
    }
    lamp.frustumCulled = false;
    f.group.add(lamp);
    f.own(lamp);
    return {};
  },
});

/* ================================ viaduct ================================ */
registerWonder('viaduct', {
  lead: 1100, trail: 220,
  create(f, params = {}) {
    const s = f.at, depth = 5.4;
    const Hd = params.height ?? 16;
    const half = f.half + 2.4; // half of the arch that spans the road
    const bay = half * 2 + 2.4;
    const reach = params.reach ?? 130;
    const brick = ['gb', 'pl', 'sk', 'cz', 'in', 'lk'].includes(countryOf(f));
    const skin = brick ? 'brick#9a5a44' : 'stone#a2947c', dressed = brick ? 'stone#b8aa94' : 'stone#b8ac96';
    const b = roadBuilder(f);
    const base = f.roadY(s), X = f.roadX(s), Z = -(s - f.zero);
    const spring = Hd - 2.4 - half;
    const centres = [];
    for (let x = 0; x - bay / 2 < reach; x += bay) { centres.push(x); if (x) centres.push(-x); }
    const zf = Z + depth / 2, zb = Z - depth / 2;
    const pt = (x, h, z) => V(X + x, base + h, z);
    for (const c of centres) {
      const n = 20;
      for (let i = 0; i < n; i++) {
        const a0 = Math.PI - (i / n) * Math.PI, a1 = Math.PI - ((i + 1) / n) * Math.PI;
        const x0 = c + Math.cos(a0) * half, y0 = spring + Math.sin(a0) * half, x1 = c + Math.cos(a1) * half, y1 = spring + Math.sin(a1) * half;
        // spandrel walls on both faces, the ring of the arch, and its underside
        b.quad(pt(x0, y0, zf), pt(x1, y1, zf), pt(x1, Hd, zf), pt(x0, Hd, zf), skin);
        b.quad(pt(x1, y1, zb), pt(x0, y0, zb), pt(x0, Hd, zb), pt(x1, Hd, zb), skin);
        const ring = (a, k) => [c + Math.cos(a) * (half + k), spring + Math.sin(a) * (half + k)];
        const [u0, v0] = ring(a0, 0.75), [u1, v1] = ring(a1, 0.75);
        for (const [z, out] of [[zf + 0.12, 1], [zb - 0.12, -1]]) {
          if (out > 0) b.quad(pt(x0, y0, z), pt(x1, y1, z), pt(u1, v1, z), pt(u0, v0, z), dressed);
          else b.quad(pt(x1, y1, z), pt(x0, y0, z), pt(u0, v0, z), pt(u1, v1, z), dressed);
        }
        b.quad(pt(x1, y1, zf + 0.12), pt(x0, y0, zf + 0.12), pt(x0, y0, zb - 0.12), pt(x1, y1, zb - 0.12), dressed);
      }
    }
    // piers between the arches, down to whatever ground is there
    const edges = [...new Set(centres.flatMap((c) => [c - bay / 2, c + bay / 2]).map((x) => Math.round(x * 100) / 100))];
    for (const x of edges) {
      const foot = Math.min(f.groundY(s, x), f.level) - base - 1.5;
      const t = bay / 2 - half;
      b.box(X + x - t - 0.02, base + foot, zb - 0.3, X + x + t + 0.02, base + spring, zf + 0.3, skin);
      b.box(X + x - t - 0.25, base + spring - 0.5, zb - 0.55, X + x + t + 0.25, base + spring, zf + 0.55, dressed, { bottom: true });
      b.box(X + x - t, base + spring, zb, X + x + t, base + Hd, zf, skin);
    }
    const full = Math.max(...edges);
    b.box(X - full, base + Hd, zb - 0.45, X + full, base + Hd + 0.45, zf + 0.45, dressed, { bottom: true });
    for (const z of [zf + 0.15, zb - 0.15]) b.box(X - full, base + Hd + 0.45, z - 0.2, X + full, base + Hd + 1.5, z + 0.2, skin);
    finish(f, b);
    // the line it still carries
    const style = params.train ?? 'steam';
    if (style === 'none') return {};
    let train = null;
    const y = base + Hd + 0.75;
    const point = (d) => [X + d, y, Z, y - 0.3];
    track(f, -full, full, point, {});
    train = makeTrain(f, style, params.cars ?? 4);
    let since = null;
    const update = ({ t = 0, night = 0, ds = 0 } = {}) => {
      if (since === null && ds > -320) since = t;
      // crossing as the road runs up to the arches
      const head = -20 + (ds + 140) * Math.min(1, train.speed / 12) + (since === null ? 0 : 0);
      train.place(head, point, 1, { t, night, air: airColour(f, night) });
    };
    update();
    return { update };
  },
});

/* ================================ gates ================================ */
const GATES = {
  torii(f, b, s, w) {
    const P = b.P, red = 'paint#d8441e', black = 'paint#1c1a1a';
    const H = 8.6, x = w + 0.3;
    for (const k of [-1, 1]) {
      const rings = [[0, 0.5], [H, 0.4]].map(([h, r]) => Array.from({ length: 18 }, (_, i) => P(s - Math.sin((i / 18) * TAU) * r, k * (x - h * 0.028) + Math.cos((i / 18) * TAU) * r, h)));
      for (let i = 0; i < 18; i++) b.quad(rings[0][i], rings[0][(i + 1) % 18], rings[1][(i + 1) % 18], rings[1][i], red);
      b.lathe(f.roadX(s) + k * x, f.roadY(s), -(s - f.zero), [[0.72, -0.3], [0.68, 0.28], [0.56, 0.42], [0.54, 0.9]], black, { seg: 18 });
    }
    const O = P(s, 0, 0);
    b.box(O.x - x - 1.0, O.y + H - 1.9, O.z - 0.16, O.x + x + 1.0, O.y + H - 1.45, O.z + 0.16, red, { bottom: true });
    b.box(O.x - 0.28, O.y + H - 1.45, O.z - 0.14, O.x + 0.28, O.y + H - 0.2, O.z + 0.14, red);
    // the top lintels sweep up at their ends
    const bend = (u) => Math.pow(Math.abs(u), 2.6) * 0.72;
    for (const [y0, y1, out, depth, mat] of [[H - 0.2, H + 0.28, 1.45, 0.34, red], [H + 0.28, H + 0.72, 1.75, 0.45, black]]) {
      for (let i = 0; i < 14; i++) {
        const u0 = i / 7 - 1, u1 = (i + 1) / 7 - 1, a = u0 * (x + out), c = u1 * (x + out), A = bend(u0), B = bend(u1);
        const q = (xx, y, z) => V(O.x + xx, O.y + y, O.z + z);
        b.quad(q(a, y0 + A, depth), q(c, y0 + B, depth), q(c, y1 + B, depth), q(a, y1 + A, depth), mat);
        b.quad(q(c, y0 + B, -depth), q(a, y0 + A, -depth), q(a, y1 + A, -depth), q(c, y1 + B, -depth), mat);
        b.quad(q(a, y1 + A, depth), q(c, y1 + B, depth), q(c, y1 + B, -depth), q(a, y1 + A, -depth), mat);
        b.quad(q(a, y0 + A, -depth), q(c, y0 + B, -depth), q(c, y0 + B, depth), q(a, y0 + A, depth), mat);
      }
    }
  },
  paifang(f, b, s, w, params) {
    const O = b.P(s, 0, 0), red = 'paint#a82a1e', gold = 'paint#d8a838', green = 'paint#1e6a5a', blue = 'paint#22508a', roof = 'darktile#2e6a50';
    const inner = w + 0.45, outer = w + 4.6, H = 7.2;
    for (const [x, h] of [[-outer, 5.2], [-inner, H + 0.9], [inner, H + 0.9], [outer, 5.2]]) {
      b.lathe(O.x + x, O.y, O.z, [[0.34, 0], [0.31, h]], red, { seg: 16 });
      b.box(O.x + x - 0.58, O.y - 0.3, O.z - 0.58, O.x + x + 0.58, O.y + 0.75, O.z + 0.58, 'stone#c0b8a8');
      b.box(O.x + x - 0.25, O.y + 0.75, O.z - 1.0, O.x + x + 0.25, O.y + 1.7, O.z + 1.0, 'stone#b8b0a0');
    }
    const lintel = (x0, x1, y, h, mat) => b.box(O.x + x0, O.y + y, O.z - 0.22, O.x + x1, O.y + y + h, O.z + 0.22, mat, { bottom: true });
    const roofOver = (cx, width, y) => {
      // brackets, then a swept tile roof with upturned corners
      for (let x = -width / 2 + 0.4; x <= width / 2 - 0.3; x += 0.62) {
        b.box(O.x + cx + x - 0.09, O.y + y, O.z - 0.45, O.x + cx + x + 0.09, O.y + y + 0.22, O.z + 0.45, x % 1.24 < 0.62 ? blue : green, { bottom: true });
        b.box(O.x + cx + x - 0.2, O.y + y + 0.22, O.z - 0.62, O.x + cx + x + 0.2, O.y + y + 0.4, O.z + 0.62, gold, { bottom: true });
      }
      b.hip(O.x + cx, O.y + y + 0.4, O.z, width, 1.5, 1.05, roof, { over: 0.55, lift: 0.45, sag: 0.14 });
    };
    lintel(-inner, inner, H - 1.25, 0.42, red); lintel(-inner, inner, H - 0.2, 0.5, green); lintel(-inner, inner, H + 0.3, 0.16, gold);
    roofOver(0, inner * 2 - 0.2, H + 0.5);
    for (const k of [-1, 1]) {
      const cx = k * (inner + outer) / 2, width = outer - inner;
      lintel(cx - width / 2, cx + width / 2, 4.0, 0.36, red); lintel(cx - width / 2, cx + width / 2, 4.45, 0.45, blue);
      roofOver(cx, width - 0.3, 4.9);
    }
    const cc = countryOf(f);
    const region = board(f, 'paifang', { w: 3.6, h: 0.82, lines: [{ t: params.text || '春和景明', size: 0.62, weight: 700 }], bg: cc === 'cn' ? '#8a1a14' : '#10284a', fg: '#f0c850', border: '#d8a838' });
    for (const side of [1, -1]) b.sign(region, O.x, O.y + H - 0.72, O.z + side * 0.25, { ry: side > 0 ? 0 : Math.PI, width: 3.6, back: false });
  },
  stonegate(f, b, s, w) {
    const O = b.P(s, 0, 0), stone = 'stone#a89878', trim = 'stone#c4b498';
    const depth = 3.2, spring = 4.4, H = 10.5, half = w + 0.2;
    const q = (x, y, z) => V(O.x + x, O.y + y, O.z + z);
    for (let i = 0; i < 18; i++) {
      const a0 = Math.PI - (i / 18) * Math.PI, a1 = Math.PI - ((i + 1) / 18) * Math.PI;
      const rise = 3.3;
      const x0 = Math.cos(a0) * half, y0 = spring + Math.sin(a0) * rise, x1 = Math.cos(a1) * half, y1 = spring + Math.sin(a1) * rise;
      b.quad(q(x0, y0, depth), q(x1, y1, depth), q(x1, H, depth), q(x0, H, depth), stone);
      b.quad(q(x1, y1, -depth), q(x0, y0, -depth), q(x0, H, -depth), q(x1, H, -depth), stone);
      b.quad(q(x1, y1, depth), q(x0, y0, depth), q(x0, y0, -depth), q(x1, y1, -depth), 'stone#8a7c62');
      for (const z of [depth + 0.12, -depth - 0.12]) b.quad(q(x0, y0, z), q(x1, y1, z), q(x1 * 1.13, spring + (y1 - spring) * 1.22, z), q(x0 * 1.13, spring + (y0 - spring) * 1.22, z), trim, { double: true });
    }
    const merlons = (x0, x1, y, z, mat) => { for (let x = x0; x < x1 - 0.5; x += 1.35) b.box(O.x + x, O.y + y, O.z + z - 0.3, O.x + x + 0.78, O.y + y + 0.85, O.z + z + 0.3, mat); };
    b.box(O.x - half - 0.02, O.y + H, O.z - depth - 0.25, O.x + half + 0.02, O.y + H + 0.4, O.z + depth + 0.25, trim, { bottom: true });
    for (const z of [-depth, depth]) merlons(-half, half, H + 0.4, z, stone);
    // the arms of the town above the arch, and lookout slits
    b.box(O.x - 0.7, O.y + 8.4, O.z + depth, O.x + 0.7, O.y + 9.8, O.z + depth + 0.14, trim);
    for (const x of [-half * 0.55, half * 0.55]) b.box(O.x + x - 0.18, O.y + 8.2, O.z + depth - 0.02, O.x + x + 0.18, O.y + 9.5, O.z + depth + 0.05, 'paint#14120f');
    for (const k of [-1, 1]) {
      const x = k * (half + 2.6);
      const foot = Math.min(f.groundY(s, x) - f.roadY(s), 0) - 0.6;
      b.box(O.x + k * half, O.y + foot, O.z - depth, O.x + k * (half + 0.9), O.y + H, O.z + depth, stone);
      b.lathe(O.x + x, O.y, O.z, [[3.45, foot], [3.2, 1.4], [3.05, 12.8], [3.35, 13.1], [3.35, 13.9]], stone, { seg: 22 });
      b.lathe(O.x + x, O.y, O.z, [[3.75, 13.8], [2.2, 16.4], [0.9, 18.2], [0.06, 19]], 'tile#8a4230', { seg: 22 });
      for (const y of [5.5, 9.5]) b.box(O.x + x - 0.16, O.y + y, O.z + 3.0, O.x + x + 0.16, O.y + y + 1.1, O.z + 3.2, 'paint#14120f');
      // the town wall running away from the gate
      const from = k * (half + 4.8), to = k * (half + 26);
      const ground = Math.min(foot, f.groundY(s, to) - f.roadY(s) - 0.6);
      b.box(O.x + Math.min(from, to), O.y + ground, O.z - 1.1, O.x + Math.max(from, to), O.y + 6.6, O.z + 1.1, stone);
      merlons(Math.min(from, to), Math.max(from, to), 6.6, 0.8, stone);
    }
  },
  horseshoe(f, b, s, w) {
    const O = b.P(s, 0, 0), wall = 'plaster#c89a68', tile = 'mosaic#1a6a8a', tile2 = 'mosaic#2a8a5a', trim = 'plaster#e8d8b8';
    const depth = 1.7, half = w + 0.3, H = 11.2;
    const q = (x, y, z) => V(O.x + x, O.y + y, O.z + z);
    // a horseshoe: the circle carries on below its centre, so the opening pinches in at the springing
    const R = half * 1.08, cy = 4.6, from = Math.PI + 0.38, to = -0.38;
    const curve = [[-half, 0], [-half, cy - R * Math.sin(0.38) - 0.02]];
    for (let i = 0; i <= 24; i++) { const a = from + ((to - from) * i) / 24; curve.push([Math.cos(a) * R, cy + Math.sin(a) * R]); }
    curve.push([half, cy - R * Math.sin(0.38) - 0.02], [half, 0]);
    const outer = half + 2.0, top = cy + R + 1.1;
    const project = ([x, y]) => (y < cy ? [Math.sign(x) * outer, y] : [clamp01((x / R + 1) / 2) * outer * 2 - outer, top]);
    for (let i = 0; i < curve.length - 1; i++) {
      const [x0, y0] = curve[i], [x1, y1] = curve[i + 1];
      const [u0, v0] = project(curve[i]), [u1, v1] = project(curve[i + 1]);
      for (const [z, turn] of [[depth, false], [-depth, true]]) {
        const pts = [q(x0, y0, z), q(x1, y1, z), q(u1, v1, z), q(u0, v0, z)];
        if (turn) b.quad(pts[1], pts[0], pts[3], pts[2], tile); else b.quad(pts[0], pts[1], pts[2], pts[3], tile);
        const k = 1.1, band = [q(x0, y0, z * 1.06), q(x1, y1, z * 1.06), q(x1 * k, cy + (y1 - cy) * k, z * 1.06), q(x0 * k, cy + (y0 - cy) * k, z * 1.06)];
        if (y0 > 1 && y1 > 1) b.quad(band[0], band[1], band[2], band[3], i % 2 ? trim : tile2, { double: true });
      }
      b.quad(q(x1, y1, depth), q(x0, y0, depth), q(x0, y0, -depth), q(x1, y1, -depth), trim, { double: true });
    }
    b.box(O.x - outer, O.y + top, O.z - depth, O.x + outer, O.y + H, O.z + depth, wall);
    b.box(O.x - outer - 0.1, O.y + top - 0.05, O.z - depth - 0.14, O.x + outer + 0.1, O.y + top + 0.45, O.z + depth + 0.14, tile2, { bottom: true });
    for (const k of [-1, 1]) {
      const x0 = k * outer, x1 = k * (outer + 4.4);
      const foot = Math.min(f.groundY(s, x1) - f.roadY(s), 0) - 0.6;
      b.box(O.x + Math.min(x0, x1), O.y + foot, O.z - depth - 0.6, O.x + Math.max(x0, x1), O.y + H + 1.4, O.z + depth + 0.6, wall);
      b.box(O.x + Math.min(x0, x1) - 0.1, O.y + H + 0.7, O.z - depth - 0.72, O.x + Math.max(x0, x1) + 0.1, O.y + H + 1.1, O.z + depth + 0.72, tile2, { bottom: true });
      const far = k * (outer + 24);
      b.box(O.x + Math.min(x1, far), O.y + Math.min(foot, f.groundY(s, far) - f.roadY(s) - 0.5), O.z - 1, O.x + Math.max(x1, far), O.y + 7.4, O.z + 1, wall);
    }
    // stepped merlons with green tiled caps
    const merlon = (x, y, z) => { b.box(O.x + x - 0.45, O.y + y, O.z + z - 0.28, O.x + x + 0.45, O.y + y + 0.5, O.z + z + 0.28, wall); b.pyramid(O.x + x, O.y + y + 0.5, O.z + z, 0.62, 0.62, 0.55, tile2); };
    for (const z of [-depth + 0.3, depth - 0.3]) for (let x = -outer + 0.6; x <= outer - 0.5; x += 1.3) merlon(x, H, z);
    for (const k of [-1, 1]) for (let x = outer + 0.7; x < outer + 4.2; x += 1.2) for (const z of [-depth - 0.3, depth + 0.3]) merlon(k * x, H + 1.4, z);
  },
  welcome(f, b, s, w) {
    const cc = countryOf(f);
    const O = b.P(s, 0, 0), x = w + 0.55, H = 7.4;
    const bands = ['paint#e8701a', 'paint#f0c020', 'paint#c8202a', 'paint#f4ecd8', 'paint#1a7a4a'];
    for (const k of [-1, 1]) {
      for (let i = 0; i < 12; i++) b.lathe(O.x + k * x, O.y + i * 0.6, O.z, [[0.36, 0], [0.36, 0.6]], bands[i % bands.length], { seg: 12 });
      b.box(O.x + k * x - 0.6, O.y - 0.3, O.z - 0.6, O.x + k * x + 0.6, O.y + 0.5, O.z + 0.6, 'plaster#d8c8a8');
      b.dome(O.x + k * x, O.y + H, O.z, 0.55, 'paint#e8a818', {});
      // banana stems tied to the posts for good fortune
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * TAU, base = V(O.x + k * (x + 0.55), O.y + 2.2, O.z + 0.35);
        const mid = base.clone().add(V(Math.cos(a) * 0.7, 1.4, Math.sin(a) * 0.5)), tip = base.clone().add(V(Math.cos(a) * 1.6, 0.9, Math.sin(a) * 1.1));
        const wide = V(-Math.sin(a) * 0.35, 0, Math.cos(a) * 0.35);
        b.blade(base, mid.clone().add(wide), mid.clone().sub(wide), 'leaf#4e8a2a'); b.blade(mid.clone().add(wide), tip, mid.clone().sub(wide), 'leaf#5c9a30');
      }
      b.box(O.x + k * (x + 0.55) - 0.09, O.y, O.z + 0.26, O.x + k * (x + 0.55) + 0.09, O.y + 2.3, O.z + 0.44, 'bark#6a8a3a');
    }
    b.box(O.x - x - 0.4, O.y + H - 1.5, O.z - 0.16, O.x + x + 0.4, O.y + H - 0.25, O.z + 0.16, 'paint#c8281e', { bottom: true });
    for (let i = 0; i < 24; i++) {
      const a0 = Math.PI - (i / 24) * Math.PI, a1 = Math.PI - ((i + 1) / 24) * Math.PI;
      b.beam(V(O.x + Math.cos(a0) * x, O.y + H - 0.25 + Math.sin(a0) * 1.9, O.z), V(O.x + Math.cos(a1) * x, O.y + H - 0.25 + Math.sin(a1) * 1.9, O.z), 0.3, bands[i % bands.length]);
    }
    const text = cc === 'lk' ? 'ආයුබෝවන්' : 'स्वागतम्';
    const region = board(f, `welcome|${text}`, { w: 4.2, h: 0.9, lines: [{ t: text, size: 0.56, weight: 700 }], bg: '#f4e8c8', fg: '#a81a14', border: '#e8901a' });
    for (const side of [1, -1]) b.sign(region, O.x, O.y + H - 0.86, O.z + side * 0.18, { ry: side > 0 ? 0 : Math.PI, width: 4.2, back: false });
    garland(b, V(O.x - x, O.y + H - 1.55, O.z + 0.2), V(O.x + x, O.y + H - 1.55, O.z + 0.2), 0.55, 4);
  },
  penjor(f, b, s, w) {
    // tall bowed bamboo poles on alternate sides, dressed with young coconut leaf, for Galungan
    for (let i = 0; i < 12; i++) {
      const at = s + i * 6.5, k = i % 2 ? 1 : -1;
      const foot = k * (w + 0.7), pts = [];
      const g = f.groundY(at, foot) - f.roadY(at);
      for (let j = 0; j <= 14; j++) {
        const t = j / 14;
        const x = foot - k * Math.pow(t, 2.4) * (w - 0.4);
        const y = Math.min(0, g) + Math.sin(Math.min(1, t * 1.18) * Math.PI * 0.5) * 9.6 - Math.pow(Math.max(0, t - 0.7) / 0.3, 2) * 2.4;
        pts.push(b.P(at, x, y));
      }
      for (let j = 0; j < 14; j++) b.beam(pts[j], pts[j + 1], 0.13 - j * 0.006, 'wood#c8b060');
      for (let j = 3; j < 14; j++) {
        const p = pts[j];
        for (const e of [-1, 1]) b.blade(p, p.clone().add(V(e * 0.5, -0.4, 0.1)), p.clone().add(V(e * 0.14, -0.9 - (j % 3) * 0.18, -0.05)), j % 4 === 0 ? 'leaf#d8c860' : j % 2 ? 'leaf#e8dca0' : 'leaf#9ab04a');
        if (j % 4 === 1) b.box(p.x - 0.16, p.y - 0.55, p.z - 0.16, p.x + 0.16, p.y - 0.25, p.z + 0.16, 'fabric#f4f0e4', { bottom: true });
      }
      const tip = pts[14];
      b.beam(tip, tip.clone().add(V(0, -1.3, 0)), 0.02, 'wood#8a7a3a');
      b.lathe(tip.x, tip.y - 1.75, tip.z, [[0.02, 0], [0.3, 0.2], [0.2, 0.42], [0.04, 0.5]], 'leaf#e8d888', { seg: 8 });
      // the small offering shrine at the foot
      const O = b.P(at, k * (w + 1.5), Math.min(0, g));
      b.box(O.x - 0.05, O.y, O.z - 0.05, O.x + 0.05, O.y + 1.2, O.z + 0.05, 'wood#c8b060');
      b.box(O.x - 0.28, O.y + 1.2, O.z - 0.28, O.x + 0.28, O.y + 1.3, O.z + 0.28, 'wood#a89048', { bottom: true });
      b.hip(O.x, O.y + 1.65, O.z, 0.6, 0.6, 0.3, 'thatch#8a7048', { over: 0.1 });
      b.box(O.x - 0.2, O.y + 1.3, O.z - 0.2, O.x + 0.2, O.y + 1.4, O.z + 0.2, 'leaf#d8c860');
    }
  },
};

registerWonder('arch', {
  lead: 900, trail: 160,
  create(f, params = {}) {
    const cc = countryOf(f);
    const style = params.style || { jp: 'torii', cn: 'paifang', tw: 'paifang', hk: 'paifang', mo: 'paifang', id: 'penjor', ma: 'horseshoe', tn: 'horseshoe', dz: 'horseshoe', in: 'welcome', np: 'welcome', lk: 'welcome' }[cc] || 'stonegate';
    const gate = GATES[style];
    if (!gate) return {};
    const b = roadBuilder(f);
    gate(f, b, f.at + (style === 'penjor' ? -20 : 0), f.half + 1.0, params);
    finish(f, b);
    return {};
  },
});

/* ================================ festivals ================================ */
// little beads of marigold along a sagging cord, with strands hanging from it
function garland(b, from, to, sag, strands = 0, colours = ['#f08a10', '#f8b818']) {
  const n = Math.ceil(from.distanceTo(to) / 0.17);
  const bead = beadGeometry();
  const m = new THREE.Matrix4();
  const put = (p, i, r) => b.mesh(bead, `paint${colours[i % colours.length]}`, m.makeScale(r, r, r).setPosition(p.x, p.y, p.z));
  for (let i = 0; i <= n; i++) {
    const t = i / n, p = from.clone().lerp(to, t);
    p.y -= sag * 4 * t * (1 - t);
    put(p, Math.floor(i / 3), 0.11);
    if (strands && i % Math.round(n / (strands * 2 + 1)) === 0) for (let k = 1; k < 7; k++) put(p.clone().add(V(0, -k * 0.16, 0)), k, 0.085);
  }
}
let BEAD = null;
const beadGeometry = () => (BEAD ||= new THREE.OctahedronGeometry(1, 0));

const sagged = (from, to, sag, t) => { const p = from.clone().lerp(to, t); p.y -= sag * 4 * t * (1 - t); return p; };
function cord(b, from, to, sag, mat = 'paint#3a342c', r = 0.02) {
  for (let i = 0; i < 12; i++) b.beam(sagged(from, to, sag, i / 12), sagged(from, to, sag, (i + 1) / 12), r, mat);
}
// a flag hanging from the cord: corners in (along the cord, down)
function flag(b, p, shape, mat) {
  const q = shape.map(([x, y]) => V(p.x + x, p.y - y, p.z));
  for (let i = 1; i < q.length - 1; i++) { b.tri(q[0], q[i], q[i + 1], mat); b.tri(q[0], q[i + 1], q[i], mat); }
}
// round paper or silk lantern with cap, base and tassel
function lantern(b, p, r, colour, { tall = 1, tassel = '#f0c040', ribs = false } = {}) {
  const h = r * 2 * tall;
  const stations = [[0.42, 0], [0.82, 0.12], [1, 0.35], [1, 0.65], [0.82, 0.88], [0.42, 1]].map(([k, y]) => [k * r, y * h]);
  b.lathe(p.x, p.y - h - 0.14, p.z, stations, { l: 'fabric', c: colour, glow: 1.5 }, { seg: 10 });
  for (const y of [-0.14, -h - 0.16]) b.lathe(p.x, p.y + y, p.z, [[r * 0.45, 0], [r * 0.45, 0.07]], 'paint#2a2018', { seg: 8 });
  if (ribs) for (const y of [0.28, 0.5, 0.72]) b.lathe(p.x, p.y - h - 0.14 + y * h, p.z, [[r * 1.02, 0], [r * 1.02, 0.015]], 'paint#2a1a14', { seg: 10 });
  b.box(p.x - 0.01, p.y - 0.14, p.z - 0.01, p.x + 0.01, p.y, p.z + 0.01, 'paint#2a2018');
  if (tassel) for (let i = 0; i < 4; i++) b.box(p.x - 0.045 + i * 0.026, p.y - h - 0.52, p.z, p.x - 0.03 + i * 0.026, p.y - h - 0.16, p.z + 0.012, `fabric${tassel}`);
}
// a market stall facing the road from one side
function stall(b, f, s, side, style) {
  const d = side * (f.half + 3.6);
  const O = b.P(s, d, f.groundY(s, d) - f.roadY(s));
  const k = -side; // towards the road
  const box = (x0, y0, z0, x1, y1, z1, mat) => b.box(O.x + Math.min(x0 * k, x1 * k), O.y + y0, O.z + z0, O.x + Math.max(x0 * k, x1 * k), O.y + y1, O.z + z1, mat, { bottom: true });
  const awnings = { matsuri: ['#d8241c', '#f4f0e6'], tet: ['#c81e18', '#e8b830'], chinese: ['#b81a16', '#e0a828'], marigold: ['#e8701a', '#c82858'], papelpicado: ['#d82870', '#1a9a8a'], junina: ['#e8c020', '#1a7a3a'], thaiflags: ['#1a3a8a', '#e8e4da'], ramadan: ['#1a4a6a', '#d8a838'], prayerflags: ['#2a5a8a', '#b83a2a'] }[style] || ['#2a6a4a', '#f0ead8'];
  for (const x of [-1, 1]) for (const z of [-1.3, 1.3]) box(x - 0.04, 0, z - 0.04, x + 0.04, 2.4, z + 0.04, 'wood#6a4c30');
  box(-0.6, 0.75, -1.25, 1.05, 0.9, 1.25, 'wood#8a6a44');
  box(0.98, 0.05, -1.25, 1.04, 0.78, 1.25, `fabric${awnings[0]}`);
  // striped awning sloping down to the road, with a short valance
  for (let i = 0; i < 8; i++) {
    const z0 = -1.5 + i * 0.375, z1 = z0 + 0.375, mat = `fabric${awnings[i % 2]}`;
    b.quad(V(O.x + 1.55 * k, O.y + 2.25, O.z + z0), V(O.x + 1.55 * k, O.y + 2.25, O.z + z1), V(O.x - 1.0 * k, O.y + 2.85, O.z + z1), V(O.x - 1.0 * k, O.y + 2.85, O.z + z0), mat, { double: true });
    b.quad(V(O.x + 1.55 * k, O.y + 2.0, O.z + z0), V(O.x + 1.55 * k, O.y + 2.0, O.z + z1), V(O.x + 1.55 * k, O.y + 2.25, O.z + z1), V(O.x + 1.55 * k, O.y + 2.25, O.z + z0), mat, { double: true });
  }
  const goods = ['#d8301a', '#f0a018', '#e8d860', '#5a9a2a', '#8a2a6a', '#e87840'];
  for (let i = 0; i < 22; i++) {
    const x = -0.45 + f.rnd() * 1.3, z = -1.1 + f.rnd() * 2.2, r = 0.07 + f.rnd() * 0.09;
    b.lathe(O.x + x * k, O.y + 0.9, O.z + z, [[r, 0], [r * 1.05, r * 0.8], [r * 0.5, r * 1.6], [0.01, r * 1.8]], `paint${goods[(i + Math.floor(s)) % goods.length]}`, { seg: 6 });
  }
  b.box(O.x - 0.07 + 0.9 * k, O.y + 1.95, O.z - 0.07, O.x + 0.07 + 0.9 * k, O.y + 2.1, O.z + 0.07, { l: 'paint', c: '#ffd890', glow: 3 });
}
// pots of blossom for the lunar new year: yellow mai in the south, pink peach in the north
function blossomPot(b, f, s, side, peach) {
  const d = side * (f.half + 2.1);
  const O = b.P(s, d, f.groundY(s, d) - f.roadY(s));
  b.lathe(O.x, O.y, O.z, [[0.2, 0], [0.38, 0.14], [0.42, 0.45], [0.34, 0.55]], peach ? 'glass#2a4a6a' : 'glass#3a6a5a', { seg: 12 });
  const leaf = beadGeometry(), m = new THREE.Matrix4();
  const branch = (from, dir, len, depth) => {
    const to = from.clone().addScaledVector(dir, len);
    b.beam(from, to, 0.02 + depth * 0.018, 'bark#4a3426');
    for (let i = 0; i < 9; i++) {
      const p = from.clone().lerp(to, f.rnd()).add(V((f.rnd() - 0.5) * 0.22, (f.rnd() - 0.5) * 0.22, (f.rnd() - 0.5) * 0.22));
      b.mesh(leaf, peach ? (i % 3 ? 'paint#f8789a' : 'paint#ffb0c4') : (i % 3 ? 'paint#ffd018' : 'paint#ffe458'), m.makeScale(0.055, 0.04, 0.055).setPosition(p));
    }
    if (depth > 0) for (let i = 0; i < 3; i++) branch(from.clone().lerp(to, 0.45 + i * 0.27), dir.clone().add(V((f.rnd() - 0.5) * 1.6, f.rnd() * 0.5, (f.rnd() - 0.5) * 1.6)).normalize(), len * 0.66, depth - 1);
  };
  branch(O.clone().add(V(0, 0.5, 0)), V(0.05, 1, 0), 0.8, 2);
}
// cut tissue paper: a banner with its pattern punched out
function picado(colour) {
  return memo(materials, `picado|${colour}`, () => {
    const c = document.createElement('canvas');
    c.width = 128; c.height = 96;
    const g = c.getContext('2d');
    g.fillStyle = colour; g.fillRect(0, 0, 128, 88);
    for (let x = 8; x < 128; x += 16) { g.beginPath(); g.arc(x, 88, 8, 0, Math.PI); g.fill(); }
    g.globalCompositeOperation = 'destination-out';
    const hole = (x, y, r) => { g.beginPath(); g.moveTo(x, y - r); g.lineTo(x + r * 0.7, y); g.lineTo(x, y + r); g.lineTo(x - r * 0.7, y); g.fill(); };
    for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; hole(64 + Math.cos(a) * 26, 46 + Math.sin(a) * 26, 7); hole(64 + Math.cos(a + 0.26) * 14, 46 + Math.sin(a + 0.26) * 14, 4); }
    hole(64, 46, 8);
    for (let x = 10; x < 128; x += 13) { hole(x, 10, 5); hole(x, 80, 5); }
    for (const x of [16, 112]) for (const y of [30, 46, 62]) hole(x, y, 8);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return new THREE.MeshStandardMaterial({ map: t, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.9, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: 0.12 });
  });
}

const BANNERS = {
  tet: () => 'CHÚC MỪNG NĂM MỚI',
  chinese: (cc) => (cc === 'cn' || cc === 'sg' || cc === 'my' ? '恭喜发财' : '恭喜發財'),
  ramadan: (cc) => ({ tr: 'HOŞ GELDİN RAMAZAN', id: 'MARHABAN YA RAMADHAN', my: 'SELAMAT MENYAMBUT RAMADAN' }[cc] || 'رمضان كريم'),
};
const NORTH = /hanoi|sapa|halong|ninhbinh|hagiang|mocchau|north/;

registerWonder('festival', {
  lead: 700, trail: 130,
  create(f, params = {}) {
    const cc = countryOf(f);
    const style = params.style || { jp: 'matsuri', vn: 'tet', cn: 'chinese', tw: 'chinese', hk: 'chinese', mo: 'chinese', sg: 'chinese', in: 'marigold', np: 'prayerflags', bt: 'prayerflags', mx: 'papelpicado', br: 'junina', th: 'thaiflags', la: 'thaiflags', eg: 'ramadan', jo: 'ramadan', ae: 'ramadan', ma: 'ramadan' }[cc] || 'bunting';
    const length = params.length ?? (f.span || 70);
    const gap = style === 'papelpicado' || style === 'junina' || style === 'bunting' ? 5 : 7;
    const b = roadBuilder(f);
    const x = f.half + 1.1, H = 6.3;
    const rows = Math.floor(length / gap) + 1;
    const posts = [];
    for (let i = 0; i < rows; i++) {
      const s = f.at + i * gap;
      for (const k of [-1, 1]) {
        const g = f.groundY(s, k * x) - f.roadY(s);
        const top = b.P(s, k * x, style === 'prayerflags' ? H + 1.6 : H + 0.15);
        b.beam(b.P(s, k * x, Math.min(0, g) - 0.2), top, 0.11, style === 'matsuri' || style === 'chinese' || style === 'tet' ? 'paint#8a1c14' : 'wood#7a6248');
      }
      posts.push([b.P(s, -x, H), b.P(s, x, H), s]);
    }
    const picadoQuads = new Map();
    for (const [i, [a, c, s]] of posts.entries()) {
      const sag = style === 'prayerflags' ? 1.1 : 0.42;
      if (style === 'marigold') {
        garland(b, a, c, 0.6, 5);
        const next = posts[i + 1];
        if (next) for (const k of [0, 1]) garland(b, k ? c : a, next[k], 0.45, 0, ['#f08a10', '#f4f0e0']);
        continue;
      }
      cord(b, a, c, sag);
      const n = Math.floor(a.distanceTo(c) / (style === 'matsuri' ? 0.82 : style === 'tet' || style === 'chinese' ? 1.7 : style === 'ramadan' ? 1.5 : style === 'papelpicado' ? 0.66 : 0.42));
      for (let k = 1; k < n; k++) {
        const p = sagged(a, c, sag, k / n);
        if (style === 'matsuri') lantern(b, p, 0.21, (k + i) % 2 ? '#e8301c' : '#f8ecd4', { tall: 1.25, tassel: null, ribs: true });
        else if (style === 'tet' || style === 'chinese') lantern(b, p, 0.3, '#d81a12', { tall: 0.82 });
        else if (style === 'bunting') flag(b, p, [[-0.17, 0], [0.17, 0], [0, 0.44]], `fabric${['#d8301e', '#f4f0e6', '#1a4ab0', '#f0b818', '#1a8a4a'][(k + i) % 5]}`);
        else if (style === 'junina') flag(b, p, [[-0.15, 0], [0.15, 0], [0.15, 0.42], [0, 0.28], [-0.15, 0.42]], `fabric${['#e8301e', '#f8d018', '#1a9a3a', '#1a6ad8', '#e82a8a', '#f87818'][(k * 5 + i) % 6]}`);
        else if (style === 'prayerflags') flag(b, p, [[-0.17, 0.02], [0.17, 0.02], [0.15, 0.42], [-0.15, 0.42]], `fabric${['#1a5ab8', '#f4f2ea', '#c82820', '#1a8a48', '#f0c018'][(k + i) % 5]}`);
        else if (style === 'thaiflags') {
          if (k % 2) flag(b, p, [[-0.14, 0], [0.14, 0], [0, 0.38]], `fabric${['#f0c018', '#1a3a9a', '#e8701a'][(k + i) % 3]}`);
          else [['#c8202a', 0, 0.05], ['#f4f2ee', 0.05, 0.1], ['#1c2a6a', 0.1, 0.2], ['#f4f2ee', 0.2, 0.25], ['#c8202a', 0.25, 0.3]].forEach(([col, y0, y1]) => flag(b, p, [[-0.22, y0], [0.22, y0], [0.22, y1], [-0.22, y1]], `fabric${col}`));
        } else if (style === 'papelpicado') {
          const colour = ['#e8287a', '#f8a018', '#18a0a0', '#7a3ab8', '#48a828', '#e83828'][(k + i * 2) % 6];
          if (!picadoQuads.has(colour)) picadoQuads.set(colour, []);
          picadoQuads.get(colour).push(p);
        } else if (style === 'ramadan') {
          if (k % 2) {
            // a fanous: pointed cap, coloured glass in a brass frame
            const col = ['#d8481a', '#1a8a7a', '#c81a48', '#d8a018'][(k + i) % 4];
            b.box(p.x - 0.01, p.y - 0.22, p.z - 0.01, p.x + 0.01, p.y, p.z + 0.01, 'metal#c8a040');
            b.lathe(p.x, p.y - 0.95, p.z, [[0.06, 0], [0.16, 0.1], [0.19, 0.42]], { l: 'glass', c: col, glow: 2.2 }, { seg: 6, flat: true });
            b.lathe(p.x, p.y - 0.53, p.z, [[0.22, 0], [0.14, 0.14], [0.03, 0.32]], 'metal#c8a040', { seg: 6, flat: true });
            b.lathe(p.x, p.y - 1.02, p.z, [[0.1, 0], [0.11, 0.08]], 'metal#c8a040', { seg: 6, flat: true });
          } else {
            const pts = (r, off) => Array.from({ length: 13 }, (_, j) => { const t = -2.2 + (j / 12) * 4.4; return V(p.x - Math.cos(t) * r + off, p.y - 0.45 - Math.sin(t) * r, p.z); });
            const out = pts(0.3, 0), inn = pts(0.22, 0.09);
            for (let j = 0; j < 12; j++) b.quad(out[j], inn[j], inn[j + 1], out[j + 1], { l: 'paint', c: '#f8d060', glow: 1.6 }, { double: true });
          }
        }
      }
    }
    // the greeting stretched across at the entrance
    const text = BANNERS[style]?.(cc);
    if (text) {
      const O = b.P(f.at - 1.5, 0, 0);
      const region = board(f, `festival|${text}`, { w: 7.2, h: 1.05, lines: [{ t: text, size: 0.56, weight: 700 }], bg: style === 'ramadan' ? '#14305a' : '#c01812', fg: '#f8d858', border: '#f0c040' });
      b.sign(region, O.x, O.y + 6.55, O.z, { width: 7.2 });
      for (const k of [-1, 1]) b.beam(V(O.x + k * x, O.y, O.z), V(O.x + k * x, O.y + 7.2, O.z), 0.12, 'paint#8a1c14');
    }
    const peach = params.peach ?? NORTH.test(placeOf(f)?.id || '');
    for (let i = 0; i < Math.floor(length / 9); i++) {
      const s = f.at + 4 + i * 9, side = i % 2 ? 1 : -1;
      if (params.stalls !== false) stall(b, f, s, side, style);
      if (style === 'tet') { blossomPot(b, f, s + 3.4, side, peach); blossomPot(b, f, s - 0.5, -side, peach); }
    }
    finish(f, b, { cast: true });
    for (const [colour, list] of picadoQuads) {
      const mesh = new THREE.InstancedMesh(memo(materials, 'picadoquad', () => new THREE.PlaneGeometry(0.56, 0.42).translate(0, -0.21, 0)), picado(colour), list.length);
      const m = new THREE.Matrix4();
      list.forEach((p, i) => mesh.setMatrixAt(i, m.makeTranslation(p.x, p.y, p.z)));
      mesh.frustumCulled = false;
      f.group.add(mesh);
      f.own(mesh);
    }
    // the June fire
    let flame = null, spark = null;
    if (style === 'junina') {
      const s = f.at + length * 0.6, d = f.half + 9, y = f.groundY(s, d);
      const at = V(f.roadX(s) + d, y, -(s - f.zero));
      const logs = roadBuilder(f);
      for (let k = 0; k < 5; k++) {
        const r = 1.0 - k * 0.14, h = k * 0.26;
        for (const e of [-1, 1]) { const q = k % 2 ? [V(e * r * 0.7, h, -r), V(e * r * 0.7, h, r)] : [V(-r, h, e * r * 0.7), V(r, h, e * r * 0.7)]; logs.beam(at.clone().add(q[0]), at.clone().add(q[1]), 0.22, 'bark#5a3c26'); }
      }
      finish(f, logs);
      flame = particles({ count: 60, map: 'glow', from: (i, r) => [(r() - 0.5) * 1, r() * 0.5, (r() - 0.5) * 1], vel: [0, 2.2, 0], spread: [0.3, 0.8, 0.3], life: 0.9, size: [1.1, 0.25], colour: '#ff8a20', opacity: 0.85, additive: true });
      spark = particles({ count: 50, map: 'spark', vel: [0, 2.8, 0], spread: [0.9, 1.4, 0.9], wind: [0.3, 0, 0], life: 2.2, size: [0.16, 0.08], colour: '#ffc040', opacity: 1, additive: true });
      for (const p of [flame, spark]) { p.at(at.x, at.y + 0.7, at.z); f.group.add(p.mesh); f.own(p); }
    }
    if (!flame) return {};
    return { update: ({ t = 0 } = {}) => { flame.set(t); spark.set(t); } };
  },
});
