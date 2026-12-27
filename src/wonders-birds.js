// Birds: each species with its own silhouette, colours, wing beat and way of flying (skeins, soaring
// circles, loose parties, swallows hawking low, starling murmurations) and flamingos wading.
import * as THREE from 'three';
import {
  V, C, TAU, registerWonder, cache, memo, loft, tube, ribbon, solid, flock, setAt, perInstance, shell,
  mergeGeometries, presence, smooth, lerp, clamp01, countryOf, skinSteps,
} from './wonders-core.js';

/* ---------- species ---------- */
// span and length in metres; neck = how far the head is held out; legs = length trailing behind;
// flap in beats per second; glide = share of the time on still wings
const SPECIES = {
  egret: { span: 1.05, body: 0.42, neck: 0.1, legs: 0.42, flap: 2.5, amp: 0.9, glide: 0.15, chord: 0.2, fly: 'party', count: 14, height: 10, speed: 9,
    c: { body: '#f2efe6', wing: '#f4f2ea', tip: '#ece9e0', head: '#f4f2ea', beak: '#e0a82c', legs: '#201e1a' } },
  stork: { span: 2.0, body: 0.62, neck: 0.36, legs: 0.55, flap: 1.8, amp: 0.65, glide: 0.7, chord: 0.36, fingers: 5, fly: 'circle', count: 7, height: 34, speed: 9,
    c: { body: '#ece8df', wing: '#e8e4da', tip: '#141212', head: '#efebe2', beak: '#c8401e', legs: '#b8482a' } },
  flamingo: { span: 1.5, body: 0.6, neck: 0.62, legs: 0.82, flap: 3.0, amp: 0.8, glide: 0.1, chord: 0.27, fly: 'skein', count: 34, height: 12, speed: 13,
    c: { body: '#f08a86', wing: '#ee7a74', tip: '#171012', head: '#f4a09a', beak: '#2a1c1e', legs: '#e06a78' } },
  gull: { span: 1.25, body: 0.44, neck: 0.06, legs: 0, flap: 2.6, amp: 0.7, glide: 0.55, chord: 0.19, fly: 'circle', count: 14, height: 13, speed: 9,
    c: { body: '#f4f3ee', wing: '#aab2bc', tip: '#24252a', head: '#f6f5f0', beak: '#e8b020', legs: '#d8a23a' } },
  tern: { span: 0.85, body: 0.34, neck: 0.05, legs: 0, flap: 3.4, amp: 0.85, glide: 0.25, chord: 0.11, fork: true, fly: 'circle', count: 14, height: 7, speed: 10,
    c: { body: '#f4f3ef', wing: '#c2c9d0', tip: '#50555e', head: '#141416', beak: '#d8451e', legs: '#d8451e' } },
  crow: { span: 0.95, body: 0.42, neck: 0.06, legs: 0, flap: 3.0, amp: 0.8, glide: 0.2, chord: 0.22, fingers: 4, fly: 'party', count: 9, height: 14, speed: 10,
    c: { body: '#121216', wing: '#14141a', tip: '#0c0c10', head: '#101014', beak: '#1a1a1c', legs: '#141414' } },
  pigeon: { span: 0.66, body: 0.3, neck: 0.04, legs: 0, flap: 5.0, amp: 0.95, glide: 0.2, chord: 0.14, fly: 'wheel', count: 40, height: 18, speed: 13,
    c: { body: '#737b88', wing: '#959ca8', tip: '#2c2e36', head: '#4a5060', beak: '#3a3638', legs: '#a8504a' } },
  swallow: { span: 0.34, body: 0.15, neck: 0.015, legs: 0, flap: 6.5, amp: 0.9, glide: 0.45, chord: 0.055, fork: true, fly: 'hawk', count: 24, height: 4, speed: 11,
    c: { body: '#e8ddd0', wing: '#14203c', tip: '#101828', head: '#14203c', beak: '#101014', legs: '#2a1a14' } },
  goose: { span: 1.65, body: 0.62, neck: 0.34, legs: 0, flap: 2.6, amp: 0.75, glide: 0.05, chord: 0.3, fly: 'skein', count: 17, height: 36, speed: 16,
    c: { body: '#8d7d68', wing: '#6a5c4c', tip: '#2a241e', head: '#1a1816', beak: '#1c1a18', legs: '#2a2622' } },
  crane: { span: 2.15, body: 0.7, neck: 0.52, legs: 0.66, flap: 2.0, amp: 0.7, glide: 0.25, chord: 0.36, fingers: 5, fly: 'skein', count: 11, height: 30, speed: 13,
    c: { body: '#eeeae2', wing: '#eae6de', tip: '#161416', head: '#1c1a1a', beak: '#8a7a52', legs: '#2a2826' } },
  swan: { span: 2.25, body: 0.82, neck: 0.62, legs: 0, flap: 2.2, amp: 0.7, glide: 0.05, chord: 0.38, fly: 'skein', count: 5, height: 7, speed: 14,
    c: { body: '#f6f5f0', wing: '#f4f3ee', tip: '#ecebe4', head: '#f6f5f0', beak: '#e06a1e', legs: '#26221e' } },
  starling: { span: 0.4, body: 0.2, neck: 0.02, legs: 0, flap: 7, amp: 0.9, glide: 0.25, chord: 0.09, fly: 'murmur', count: 900, height: 42, speed: 12,
    c: { body: '#17151c', wing: '#1c1a22', tip: '#121016', head: '#17151c', beak: '#3a3020', legs: '#2a1c18' } },
  eagle: { span: 2.15, body: 0.8, neck: 0.1, legs: 0, flap: 1.7, amp: 0.6, glide: 0.9, chord: 0.52, fingers: 6, fly: 'circle', count: 2, height: 55, speed: 10,
    c: { body: '#3a2a1c', wing: '#34261a', tip: '#1c140e', head: '#8a6a3a', beak: '#3a342c', legs: '#c8a030' } },
  condor: { span: 2.95, body: 1.0, neck: 0.12, legs: 0, flap: 1.3, amp: 0.45, glide: 0.95, chord: 0.66, fingers: 7, fly: 'circle', count: 2, height: 65, speed: 10,
    c: { body: '#141316', wing: '#d8d6d0', tip: '#121116', head: '#8a6462', beak: '#d8ccb0', legs: '#4a4440' } },
  macaw: { span: 1.1, body: 0.42, neck: 0.06, legs: 0, tail: 0.5, flap: 3.4, amp: 0.8, glide: 0.1, chord: 0.2, fly: 'party', count: 8, height: 18, speed: 12,
    c: { body: '#c81e1a', wing: '#1e56b0', tip: '#183a8a', head: '#cc2018', beak: '#e8e0d0', legs: '#4a4642', band: '#f2c01c' } },
  cockatoo: { span: 0.95, body: 0.38, neck: 0.06, legs: 0, flap: 3.2, amp: 0.85, glide: 0.2, chord: 0.22, fly: 'party', count: 14, height: 14, speed: 10,
    c: { body: '#f4f2ea', wing: '#f4f2ea', tip: '#efeadc', head: '#f4f2ea', beak: '#3a3638', legs: '#4a4648', crest: '#f0d020' } },
  puffin: { span: 0.56, body: 0.27, neck: 0.03, legs: 0, flap: 6.5, amp: 0.95, glide: 0.1, chord: 0.11, fly: 'circle', count: 26, height: 10, speed: 13,
    c: { body: '#f0eee8', wing: '#141418', tip: '#101014', head: '#121216', beak: '#e8621a', legs: '#e8621a', cheek: '#e8e6e0' } },
  pelican: { span: 2.7, body: 0.95, neck: 0.12, legs: 0, flap: 1.5, amp: 0.6, glide: 0.6, chord: 0.46, fingers: 5, bill: 0.42, fly: 'skein', count: 9, height: 14, speed: 12,
    c: { body: '#ddd8cc', wing: '#cfc9bc', tip: '#2a2826', head: '#e8e4d8', beak: '#d8a060', legs: '#8a8070' } },
  ibis: { span: 1.15, body: 0.46, neck: 0.3, legs: 0.3, flap: 3.0, amp: 0.85, glide: 0.2, chord: 0.23, fly: 'party', count: 13, height: 12, speed: 11,
    c: { body: '#ebe7dc', wing: '#e8e4d8', tip: '#141214', head: '#161416', beak: '#201c1c', legs: '#2a2624', curve: true } },
};
const COUNTRY_COLOURS = {
  eagle: { us: { head: '#f2efe8', beak: '#e8b020', tail: '#f2efe8' }, ca: { head: '#f2efe8', beak: '#e8b020', tail: '#f2efe8' } },
  crane: { jp: { head: '#c0201a' }, cn: { head: '#c0201a' } },
  goose: { ca: { body: '#8a7a64' }, gb: { body: '#9a948a', head: '#8a847a', beak: '#e88030', legs: '#e8907a' }, is: { body: '#9a948a', head: '#8a847a', beak: '#e88030' } },
  egret: { in: { body: '#f0ecdf' } },
  macaw: { bo: { body: '#e8a41a', head: '#e8b020', wing: '#1466b8' }, pe: { body: '#e8a41a', head: '#2a9a5a', wing: '#1466b8' } },
};

/* ---------- geometry ---------- */
function tint(geo, colour, rig = [0, 0, 0, 0]) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const p = g.attributes.position, col = new Float32Array(p.count * 3), w = new Float32Array(p.count * 4), q = V();
  const fixed = typeof colour === 'function' ? null : C(colour);
  for (let i = 0; i < p.count; i++) {
    q.fromBufferAttribute(p, i);
    const c = fixed || colour(q);
    col.set([c.r, c.g, c.b], i * 3);
    w.set(typeof rig === 'function' ? rig(q) : rig, i * 4);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('rig', new THREE.BufferAttribute(w, 4));
  if (!g.attributes.normal) g.computeVertexNormals();
  for (const n of Object.keys(g.attributes)) if (!['position', 'normal', 'color', 'rig'].includes(n)) g.deleteAttribute(n);
  return g;
}

// rings along z: [[z, y, half width, half height], ...]
function spindle(stations, sides = 8) {
  return loft(stations.map(([z, y, w, h]) => Array.from({ length: sides }, (_, i) => {
    const a = (i / sides) * TAU;
    return V(Math.cos(a) * w, y + Math.sin(a) * h, z);
  })), { capStart: true, capEnd: true, flip: true });
}

// where the head is carried, and its size
const headOf = (s) => ({
  at: V(0, s.body * 0.11 + (s.fly === 'party' && s.neck < 0.15 ? s.body * 0.06 : 0), s.body * 0.42 + s.neck),
  r: s.body * (s.neck > 0.3 ? 0.062 : 0.095),
});
// body, neck and head as one seamless skin (the near model)
function* skinOf(s) {
  const L = s.body, n = s.neck, { at, r } = headOf(s), low = L * (n > 0.3 ? 0.02 : 0.1), mid = [0, low, L * 0.4 + n * 0.55];
  const thin = L * 0.048 + 0.003;
  const prims = [
    { a: [0, 0, -L * 0.45], b: [0, -L * 0.012, -L * 0.08], r: [L * 0.035, L * 0.158], k: L * 0.08 },
    { a: [0, -L * 0.012, -L * 0.08], b: [0, 0, L * 0.17], r: [L * 0.16, L * 0.172], k: L * 0.1 },
    { a: [0, 0, L * 0.17], b: [0, L * 0.035, L * 0.34], r: [L * 0.15, L * 0.095], k: L * 0.08 },
    { a: [0, L * 0.04, L * 0.32], b: mid, r: [L * 0.09, L * 0.05 + 0.004], k: L * 0.07 },
    { a: mid, b: [0, at.y, at.z - r * 0.4], r: [L * 0.05 + 0.004, thin], k: L * 0.04 },
    { a: [0, at.y, at.z - r * 0.1], b: [0, at.y - r * 0.08, at.z + r * 0.6], r: [r, r * 0.66], k: r * 0.5 },
  ];
  return yield* skinSteps(prims, Math.max(0.0075, Math.min(L * 0.078, thin * 1.12)));
}

function makeBird(s, colours, lod = false, skin = null) {
  const c = colours, parts = [];
  const L = s.body, half = s.span / 2, chord = s.chord;
  const sides = lod ? 5 : 9;
  const under = C(c.body), back = C(c.wing);
  // body: white birds are white all over, others dark above
  const dark = s.fly === 'hawk' || s === SPECIES.puffin;
  const n = s.neck, { at: hx, r: hr } = headOf(s);
  const throat = s === SPECIES.goose || s === SPECIES.ibis ? c.head : c.body;
  if (skin) {
    // the mantle of a gull, tern, goose or pigeon is the colour of its wings
    const mantle = s === SPECIES.gull || s === SPECIES.tern || s === SPECIES.goose || s === SPECIES.pigeon;
    const head = C(c.head), body = C(throat), cheek = c.cheek && C(c.cheek), q = new THREE.Color();
    parts.push(tint(skin, (p) => {
      if (p.z > hx.z - hr * 1.15 && p.y > hx.y - hr * 1.6) return cheek && p.y < hx.y + hr * 0.2 && Math.abs(p.x) > hr * 0.45 ? cheek : head;
      if (p.z > L * 0.37) return body;
      if (dark) return q.copy(under).lerp(back, smooth(-L * 0.01, L * 0.03, p.y));
      return mantle ? q.copy(under).lerp(back, smooth(L * 0.04, L * 0.11, p.y) * smooth(L * 0.3, L * 0.18, p.z)) : under;
    }));
    for (const k of [-1, 1]) parts.push(tint(new THREE.IcosahedronGeometry(hr * 0.17, 0).translate(k * hr * 0.9, hx.y + hr * 0.16, hx.z + hr * 0.34), '#0c0a0a'));
  } else {
    parts.push(tint(spindle([[-L * 0.52, 0, L * 0.02, L * 0.02], [-L * 0.34, 0, L * 0.1, L * 0.09], [-L * 0.08, -L * 0.01, L * 0.17, L * 0.16], [L * 0.18, 0, L * 0.165, L * 0.165], [L * 0.38, L * 0.04, L * 0.085, L * 0.09]], sides),
      (p) => (dark && p.y > 0.01 ? back : under)));
    parts.push(tint(tube([V(0, L * 0.04, L * 0.34), V(0, L * (n > 0.3 ? 0.02 : 0.1), L * 0.4 + n * 0.55), hx], [L * 0.09, L * 0.05 + 0.004, L * 0.048 + 0.003], { sides: 4 }), throat));
    parts.push(tint(new THREE.SphereGeometry(hr, 5, 4).scale(1, 0.95, 1.2).translate(hx.x, hx.y, hx.z), c.head));
  }
  const bl = s.bill || (s.neck > 0.3 || s === SPECIES.egret ? L * 0.3 : L * 0.17);
  const droop = c.curve ? bl * 0.55 : s === SPECIES.flamingo ? bl * 0.45 : bl * 0.12;
  parts.push(tint(tube([V(0, hx.y, hx.z + hr * 0.8), V(0, hx.y - droop * 0.2, hx.z + hr + bl * 0.55), V(0, hx.y - droop, hx.z + hr + bl)],
    [hr * (s.bill ? 0.55 : 0.45), hr * (s.bill ? 0.42 : 0.24), 0.003], { sides: lod ? 3 : 6 }), c.beak));
  if (c.crest) for (let i = 0; i < 4; i++) parts.push(tint(ribbon([V(-0.006, hx.y + hr * 0.7, hx.z), V(0, hx.y + hr * 1.6 + i * 0.014, hx.z - 0.03 - i * 0.02)], [V(0.006, hx.y + hr * 0.7, hx.z), V(0.002, hx.y + hr * 1.55 + i * 0.014, hx.z - 0.035 - i * 0.02)]), c.crest));
  // tail
  const tl = s.tail || L * 0.3, tc = c.tail || (s === SPECIES.swallow || s === SPECIES.tern ? c.wing : s === SPECIES.macaw ? c.wing : c.body);
  if (s.fork) {
    for (const k of [-1, 1]) parts.push(tint(ribbon([V(k * L * 0.05, 0, -L * 0.42), V(k * L * 0.2, 0, -L * 0.45 - tl * 1.6)], [V(0, 0, -L * 0.46), V(k * L * 0.16, 0, -L * 0.45 - tl * 1.6)]), tc));
  } else parts.push(tint(ribbon([V(-L * 0.07, 0.005, -L * 0.44), V(s.tail ? -0.012 : -L * 0.17, 0, -L * 0.44 - tl)], [V(L * 0.07, 0.005, -L * 0.44), V(s.tail ? 0.012 : L * 0.17, 0, -L * 0.44 - tl)], { thickness: 0.006 }), tc));
  // legs trail behind the waders
  if (s.legs && !lod) for (const k of [-1, 1]) {
    parts.push(tint(tube([V(k * L * 0.06, -L * 0.07, -L * 0.2), V(k * L * 0.045, -L * 0.06, -L * 0.45 - s.legs * 0.5), V(k * L * 0.03, -L * 0.04, -L * 0.45 - s.legs)], [0.012 + L * 0.008, 0.008, 0.007], { sides: 3 }), c.legs));
  }
  // wings: leading and trailing edge at stations from shoulder to tip
  const shoulder = L * 0.13, wrist = half * 0.46;
  const stations = lod
    ? [[0, 0.5, -0.5], [0.46, 0.58, -0.44], [1, -0.18, -0.4]]
    : [[0, 0.42, -0.5], [0.16, 0.5, -0.52], [0.32, 0.56, -0.49], [0.46, 0.6, -0.44], [0.62, 0.45, -0.47], [0.76, 0.26, -0.47], [0.89, 0.02, -0.46], [1, -0.26, -0.4]];
  const z0 = L * 0.06;
  const tipFrom = s === SPECIES.condor ? 0.99 : s === SPECIES.stork || s === SPECIES.pelican || s === SPECIES.crane ? 0.3 : s === SPECIES.flamingo ? 0.25 : 0.62;
  for (const k of [-1, 1]) {
    const lead = [], trail = [];
    for (const [u, a, b] of stations) {
      const x = k * (shoulder + (half - shoulder) * u), sweep = -Math.max(0, u - 0.46) * chord * 1.1;
      const narrow = s.fingers && u > 0.9 ? 0.7 : 1;
      lead.push(V(x, L * 0.04 * (1 - u), z0 + a * chord * narrow + sweep));
      trail.push(V(x, L * 0.04 * (1 - u), z0 + b * chord * narrow + sweep));
    }
    const rigOf = (q) => {
      const x = Math.abs(q.x);
      return [k, smooth(shoulder, shoulder + (wrist - shoulder) * 0.35, x), clamp01((x - wrist) / (half - wrist)), 0];
    };
    const colourOf = (q) => {
      const u = (Math.abs(q.x) - shoulder) / (half - shoulder);
      const back_ = q.z - z0 < -chord * 0.18 && u < 0.5;
      if (s === SPECIES.condor) return C(u > 0.18 && u < 0.62 && q.z - z0 < 0.05 ? c.wing : c.tip);
      if (s === SPECIES.puffin) return C(c.wing);
      if (u > tipFrom && !(s === SPECIES.macaw)) return C(c.tip);
      if ((s === SPECIES.stork || s === SPECIES.crane || s === SPECIES.ibis) && back_) return C(c.tip);
      if (c.band && u < 0.4 && q.z - z0 > -chord * 0.2) return C(c.band);
      return C(c.wing);
    };
    parts.push(tint(ribbon(lead, trail, { thickness: 0.004 + chord * 0.02 }), colourOf, rigOf));
    // separate flight feathers make the trailing edge of the near model
    if (!lod) for (let i = 1; i < stations.length; i++) {
      const a = trail[i - 1].clone(), b = trail[i].clone();
      const tip = a.clone().lerp(b, 0.62);
      tip.z -= chord * (0.06 + 0.045 * stations[i][0]);
      tip.y -= chord * 0.015;
      a.z += chord * 0.02; b.z += chord * 0.02;
      parts.push(tint(ribbon([a, tip], [b, tip.clone().add(V(k * 0.004, 0, 0))], { thickness: 0.002 }), colourOf, rigOf));
    }
    if (s.fingers && !lod) {
      // splayed primaries at the tip
      const last = stations.length - 2, root = lead[last].clone().lerp(trail[last], 0.3);
      for (let i = 0; i < s.fingers; i++) {
        const t = i / (s.fingers - 1);
        const from = lead[last].clone().lerp(trail[last], t);
        const to = V(k * (half * (1.02 + 0.1 * Math.sin(Math.PI * (0.2 + t * 0.6)))), 0, from.z - chord * (0.02 + t * 0.55));
        const w = V(0, 0, chord * 0.055);
        parts.push(tint(ribbon([from.clone().add(w), to.clone().add(w.clone().multiplyScalar(0.25))], [from.clone().sub(w), to.clone().sub(w.clone().multiplyScalar(0.25))]), c.tip, rigOf));
      }
      void root;
    }
  }
  const geo = mergeGeometries(parts);
  parts.forEach((g) => g.dispose());
  geo.computeBoundingSphere();
  return geo;
}

// a flamingo standing in the shallows, feet at y = 0
function wader(c) {
  const parts = [];
  parts.push(tint(spindle([[-0.36, 0.86, 0.015, 0.015], [-0.3, 0.875, 0.05, 0.055], [-0.22, 0.897, 0.088, 0.1], [-0.11, 0.912, 0.117, 0.133], [0, 0.922, 0.13, 0.148], [0.09, 0.933, 0.125, 0.14], [0.17, 0.945, 0.104, 0.113], [0.22, 0.958, 0.076, 0.085], [0.26, 0.975, 0.032, 0.04]], 16), (p) => C(p.z < -0.22 ? c.tip : c.body)));
  const neck = [V(0, 0.97, 0.2), V(0, 1.1, 0.34), V(0, 1.24, 0.3), V(0, 1.36, 0.23), V(0, 1.45, 0.29)];
  const down = (q) => [clamp01((q.z - 0.19) * 3 + (q.y - 0.98) * 1.6), 0, 0, 0];
  parts.push(tint(tube(new THREE.CatmullRomCurve3(neck).getPoints(14), [0.045, 0.036, 0.03, 0.028, 0.027, 0.026, 0.025, 0.025, 0.025, 0.025, 0.025, 0.026, 0.028, 0.03, 0.032], { sides: 7 }), c.head, down));
  parts.push(tint(new THREE.SphereGeometry(0.036, 9, 7).scale(1, 0.9, 1.3).translate(0, 1.45, 0.31), c.head, [1, 0, 0, 0]));
  parts.push(tint(tube([V(0, 1.445, 0.345), V(0, 1.425, 0.41), V(0, 1.35, 0.43)], [0.022, 0.018, 0.005], { sides: 6 }), (p) => C(p.y < 1.4 ? '#181214' : '#f0c8c4'), [1, 0, 0, 0]));
  for (const k of [-1, 1]) {
    parts.push(tint(tube([V(k * 0.05, 0.86, -0.02), V(k * 0.05, 0.46, -0.1), V(k * 0.05, 0.02, 0.01)], [0.016, 0.014, 0.009], { sides: 5 }), c.legs));
    parts.push(tint(new THREE.SphereGeometry(0.019, 6, 5).translate(k * 0.05, 0.46, -0.1), c.legs));
  }
  parts.push(tint(spindle([[-0.36, 0.885, 0.008, 0.008], [-0.24, 0.915, 0.092, 0.07], [-0.12, 0.93, 0.136, 0.098], [0, 0.942, 0.14, 0.1], [0.12, 0.95, 0.122, 0.083], [0.18, 0.957, 0.07, 0.05], [0.21, 0.962, 0.015, 0.015]], 16), c.wing));
  const geo = mergeGeometries(parts);
  parts.forEach((g) => g.dispose());
  geo.computeBoundingSphere();
  return geo;
}

/* ---------- materials ---------- */
const shapes = cache(), materials = cache();

function flyingMaterial(s) {
  return memo(materials, `fly|${s.span}|${s.body}`, () => solid({
    key: `bird-${s.span}-${s.body}`, side: THREE.DoubleSide, roughness: 0.82,
    uniforms: { uWing: { value: new THREE.Vector2(s.body * 0.13, (s.span / 2) * 0.46) } },
    head: 'attribute vec4 aFly; uniform vec2 uWing;',
    // aFly: phase, beat amplitude, beats (rad/s), bank
    vertex: `
      float ph = uClock * aFly.z + aFly.x;
      float a1 = sin(ph) * .62 * aFly.y + .09;
      float a2 = sin(ph - 1.0) * .7 * aFly.y - .04;
      if (rig.x != 0.) {
        vec3 root = vec3(rig.x * uWing.x, 0., 0.);
        mat3 m = rotZ(rig.x * a1 * rig.y);
        wPos = root + m * (wPos - root); wNor = m * wNor;
        if (rig.z > 0.) {
          vec3 wr = root + rotZ(rig.x * a1) * vec3(rig.x * (uWing.y - uWing.x), 0., 0.);
          mat3 n = rotZ(rig.x * a2 * rig.z);
          wPos = wr + n * (wPos - wr); wNor = n * wNor;
        }
      }
      wPos.y -= sin(ph) * aFly.y * uWing.y * .09;`,
  }));
}
function waderMaterial() {
  return memo(materials, 'wader', () => solid({
    key: 'wader', side: THREE.DoubleSide, roughness: 0.8,
    head: 'attribute vec4 aFly;',
    vertex: `
      if (rig.x > 0.) {
        float down = smoothstep(.0, .5, sin(uClock * aFly.z + aFly.x)) * aFly.y;
        vec3 base = vec3(0., .97, .18);
        mat3 m = rotX(down * 2.35 * rig.x);
        wPos = base + m * (wPos - base); wNor = m * wNor;
      }`,
  }));
}

/* ---------- flight ---------- */
registerWonder('birds', {
  lead: 800, trail: 180,
  *create(f, params = {}) {
    const name = params.species || 'swallow';
    const s = SPECIES[name];
    const cc = countryOf(f);
    const colours = { ...s.c, ...(COUNTRY_COLOURS[name]?.[cc] || {}) };
    if (params.color) colours.body = colours.wing = params.color;
    const size = params.size ?? 1;
    const side = Math.sign(params.d ?? -1) || 1;
    const count = Math.max(1, Math.round(params.count ?? s.count));
    const dist = Math.abs(params.d ?? (s.fly === 'hawk' ? 12 : s.fly === 'party' ? 18 : 30));
    const height = params.height ?? s.height;
    // flamingos (and swans) gather on shallow water when there is some beside the road
    let mode = params.mode || s.fly;
    const shallow = [];
    if (name === 'flamingo' && params.mode !== 'skein') {
      for (let i = 0; i < count * 30 && shallow.length < count * 2; i++) {
        const at = f.at + f.rnd() * 90 - 20, d = side * (f.half + 8 + f.rnd() * 60);
        const y = f.groundY(at, d);
        if (y < f.level - 0.02 && y > f.level - 1.8) shallow.push([at, d, y]);
      }
      mode = shallow.length > 8 ? 'wade' : 'skein';
    }
    const key = `${name}|${cc && COUNTRY_COLOURS[name]?.[cc] ? cc : ''}|${params.color || ''}`;
    const out = [];
    const base = f.pos(f.at, side * dist, Math.max(f.roadY(f.at), f.level) + height);

    if (mode === 'wade') {
      const geo = shell(memo(shapes, `wade|${key}`, () => wader(colours)));
      const attr = perInstance(geo, 'aFly', 4, shallow.flatMap(() => [f.rnd() * TAU, f.rnd() < 0.65 ? 1 : 0, 0.18 + f.rnd() * 0.3, 0]));
      const mesh = flock(geo, waderMaterial(), shallow.length, { centre: base, radius: 120 });
      shallow.forEach(([at, d], i) => {
        const k = 0.9 + f.rnd() * 0.2;
        setAt(mesh, i, f.roadX(at) + d, f.level - 0.28 - f.rnd() * 0.12, -(at - f.zero), f.rnd() * TAU, 0, 0, k * size);
      });
      attr.needsUpdate = true;
      f.group.add(mesh);
      f.own(mesh);
      out.push(() => {});
      return { update() {} };
    }

    if (!shapes.has(`near|${key}`)) {
      const skin = yield* skinOf(s);
      memo(shapes, `near|${key}`, () => makeBird(s, colours, false, skin));
    }
    const near = shell(shapes.get(`near|${key}`));
    const far = shell(memo(shapes, `far|${key}`, () => makeBird(s, colours, true)));
    const fly = new Float32Array(count * 4);
    const attr = perInstance(near, 'aFly', 4, fly);
    far.setAttribute('aFly', attr);
    const beats = s.flap * TAU;
    const birds = Array.from({ length: count }, (_, i) => ({
      u: f.rnd(), v: f.rnd(), w: f.rnd(), phase: f.rnd() * TAU, rate: 0.9 + f.rnd() * 0.2, size: (0.9 + f.rnd() * 0.2) * size,
      glide: f.rnd(),
      // place in the skein: alternately on the two arms of the V
      arm: i === 0 ? 0 : i % 2 ? 1 : -1, rank: Math.ceil(i / 2),
    }));
    const mesh = flock(near, flyingMaterial(s), count, { centre: base, radius: mode === 'skein' || mode === 'murmur' ? 320 : 200, shadow: s.span > 1 && height < 14 });
    f.group.add(mesh);
    f.own(mesh);
    let isFar = false, since = null;
    const heading = f.heading(f.at);
    const update = ({ t = 0, ds = 0, camera, night = 0, weather } = {}) => {
      const seen = presence('birds', { night, weather });
      mesh.visible = seen > 0.3;
      if (!mesh.visible) return;
      // flocks that cross the scene keep their own clock from when the car comes within sight,
      // so they are always where they should be however long the drive has been going
      if (since === null && ds > -340) since = t;
      const el = since === null ? 0 : t - since;
      birds.forEach((b, i) => {
        let x, y, z, yaw, pitch = 0, roll = 0, amp = s.amp, gliding;
        // long glides between bouts of beating
        gliding = smooth(1 - s.glide - 0.12, 1 - s.glide + 0.12, 0.5 + 0.5 * Math.sin(t * 0.55 * b.rate + b.glide * TAU));
        amp *= 1 - gliding;
        if (mode === 'circle' || mode === 'wheel') {
          const tight = mode === 'wheel';
          const r = tight ? 16 + b.u * 7 : (s.span > 1.8 ? 26 : 12) + b.u * (s.span > 1.8 ? 26 : 16);
          const dir = tight || b.w > 0.2 ? 1 : -1;
          const w = (s.speed / r) * dir * b.rate * (tight ? 0.9 : 0.75);
          const a = b.phase * (tight ? 0.22 : 1) + t * w;
          const drift = tight ? 14 * Math.sin(t * 0.13) : 0;
          x = base.x + Math.cos(a) * r + drift;
          z = base.z - Math.sin(a) * r + (tight ? b.v * 5 : (b.v - 0.5) * 24);
          y = base.y + (b.w - 0.5) * (tight ? 4 : height * 0.35) + Math.sin(t * 0.7 + b.phase) * 0.8;
          // velocity gives the heading
          const vx = -Math.sin(a) * w, vz = -Math.cos(a) * w;
          yaw = Math.atan2(vx, vz);
          roll = -dir * Math.atan2(s.speed * s.speed, 9.8 * r) * 0.6 * -1;
        } else if (mode === 'skein') {
          // the whole skein crosses the sky, placed so that it is on show as the car arrives
          const run = ds + 240 + el * 2.5;
          const cross = side * (dist + 70) - side * run * 0.42;
          const along = f.at + 70 - run * 0.12;
          const gap = s.span * 0.95;
          const hx = -side * 0.96, hz = 0.28;
          const bx = f.roadX(f.at) + cross, bz = -(along - f.zero);
          const back = b.rank * gap * 1.05 + b.u * 0.5, wide = b.arm * b.rank * gap * (name === 'flamingo' ? 0.45 : 0.75) + (b.v - 0.5) * 0.8;
          x = bx - hx * back + hz * wide;
          z = bz - hz * back - hx * wide;
          y = base.y + (b.w - 0.5) * 1.6 + Math.sin(t * 0.9 - b.rank * 0.5) * 0.7 - b.rank * 0.08;
          yaw = Math.atan2(hx, hz);
        } else if (mode === 'murmur') {
          // a shape-shifting cloud: every bird follows the same folding flow
          const a = b.u * TAU, k = Math.cbrt(b.v), e = (b.w - 0.5) * 2;
          const T = t * 0.34;
          const swell = 1 + 0.45 * Math.sin(T * 1.7 + a * 2);
          const px = Math.cos(a + T + e * 1.4) * 34 * k * swell + Math.sin(T * 0.9 + e * 3) * 14;
          const py = e * 9 * (1 - k * 0.3) + Math.sin(a * 2 + T * 2.1) * 6 * k;
          const pz = Math.sin(a + T * 0.8) * 20 * k + Math.cos(e * 2 + T * 1.3) * 10;
          const lean = Math.sin(T * 0.6);
          x = base.x + px + py * lean * 0.8 + Math.sin(T * 0.45) * 22;
          y = base.y + py + px * lean * 0.22 + Math.cos(T * 0.62) * 8;
          z = base.z + pz + Math.sin(T * 0.3) * 18;
          yaw = a + T + Math.PI * 0.5 + Math.sin(T + e) * 0.5;
          roll = Math.sin(T * 2 + a) * 0.5;
        } else if (mode === 'hawk') {
          // swallows: fast swoops and sharp turns close to the ground
          const T = t * 0.9 * b.rate + b.phase;
          const r = 9 + b.u * 12;
          x = base.x + Math.sin(T) * r + (b.v - 0.5) * 14;
          z = base.z + Math.sin(T * 1.7 + b.w * 4) * r * 0.8 + (b.w - 0.5) * 40;
          y = base.y - height * 0.3 + Math.sin(T * 2.3 + b.v * 6) * height * 0.45 + b.v * 2;
          const vx = Math.cos(T) * r, vz = Math.cos(T * 1.7 + b.w * 4) * r * 1.36;
          yaw = Math.atan2(vx, vz);
          roll = Math.sin(T * 1.3) * 0.9;
          pitch = -Math.cos(T * 2.3 + b.v * 6) * 0.3;
        } else {
          // a loose party making its way along
          const run = ((((ds + el * s.speed * 0.45 + b.u * 46 - 23 + 300) % 600) + 600) % 600) - 300;
          const cross = side * (dist + (b.v - 0.5) * 18 + 14 * Math.sin(t * 0.11 + b.phase));
          const at = f.at + 40 - run * 0.55 + (b.u - 0.5) * 26;
          x = f.roadX(f.at) + cross;
          z = -(at - f.zero);
          y = base.y + (b.w - 0.5) * height * 0.45 + Math.sin(t * 1.1 + b.phase) * 0.5;
          yaw = heading + Math.sin(t * 0.4 + b.phase) * 0.18 + (name === 'crow' ? Math.sin(t * 1.1 + b.phase * 3) * 0.5 : 0);
        }
        setAt(mesh, i, x, y, z, yaw, pitch, roll, b.size);
        fly.set([b.phase, amp, beats * b.rate, 0], i * 4);
      });
      mesh.instanceMatrix.needsUpdate = true;
      attr.needsUpdate = true;
      if (camera) {
        const want = Math.hypot(camera.position.x - base.x, camera.position.z - (base.z + f.group.position.z)) > 70 * Math.max(0.6, s.span) || mode === 'murmur';
        if (want !== isFar) { isFar = want; mesh.geometry = want ? far : near; }
      }
    };
    update();
    return { update };
  },
});
