// Runs in headless Chromium: assembles branches, leaf clusters, blossom, palm fronds and
// wild flowers in 3D from photographed Poly Haven leaves and twigs, and photographs each
// one into a cell of the foliage card atlas used by src/vegetation.js.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.setClearColor(0x000000, 0);

let seed = 1;
const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
const range = (a, b) => a + rnd() * (b - a);
const pick = (list) => list[Math.floor(rnd() * list.length)];
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

/* ---------- textures: colour and cut-out mask packed together ---------- */
const loader = new THREE.ImageLoader();
const textures = {};
async function load(name, diff, alpha) {
  const t = new THREE.Texture(await loader.loadAsync(diff));
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.needsUpdate = true;
  let a = null;
  if (alpha) {
    a = new THREE.Texture(await loader.loadAsync(alpha));
    a.needsUpdate = true;
  }
  textures[name] = { map: t, alpha: a };
}

const white = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
white.needsUpdate = true;

// Soft key from the upper front plus darkening with depth, so overlapping parts stay legible.
function material(name, { depth = 0.35, floor = 0.55, flat: even = false, deep = [1, 1, 1] } = {}) {
  const tx = name ? textures[name] : { map: white, alpha: null };
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    vertexColors: true,
    uniforms: {
      map: { value: tx.map }, mask: { value: tx.alpha || white }, depth: { value: depth }, lo: { value: floor },
      // petals are thin and let light through, so they are photographed almost without shading
      amb: { value: even ? 0.77 : 0.62 }, key: { value: even ? 0.29 : 0.5 }, deep: { value: new THREE.Vector3(...deep) },
    },
    vertexShader: `varying vec2 vUv; varying vec3 vN, vC; varying float vZ;
      void main(){ vUv = uv; vC = color; vN = normalize(normal); vZ = position.z;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: `uniform sampler2D map, mask; uniform float depth, lo, amb, key; uniform vec3 deep; varying vec2 vUv; varying vec3 vN, vC; varying float vZ;
      void main(){
        if (texture2D(mask, vUv).g < .5) discard;
        vec3 n = normalize(vN) * (vN.z < 0. ? -1. : 1.);
        float d = max(dot(n, normalize(vec3(-.35, .65, .7))), 0.);
        float front = smoothstep(-depth, depth, vZ);
        float ao = mix(lo, 1.08, front);
        gl_FragColor = vec4(texture2D(map, vUv).rgb * vC * (amb + key * d) * ao * mix(deep, vec3(1.), front), 1.);
        #include <colorspace_fragment>
      }`,
  });
}

/* ---------- building blocks ---------- */
function paint(g, color) {
  const c = new Float32Array(g.attributes.position.count * 3);
  for (let i = 0; i < c.length; i += 3) c.set([color.r, color.g, color.b], i);
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return g;
}

// A leaf or twig photo on a slightly folded, curled blade. box = [x0, y0, x1, y1] in the image,
// `along` says which way the photo grows from its base: 'up', 'right' or 'left'.
function blade(box, { len = 1, wide = null, fold = 0.18, curl = 0.15, color, along = 'up' }) {
  const [x0, y0, x1, y1] = box;
  const aspect = along === 'up' ? (x1 - x0) / (y1 - y0) : (y1 - y0) / (x1 - x0);
  const w = wide ?? len * aspect;
  const g = new THREE.PlaneGeometry(1, 1, 2, 6);
  const p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const s = p.getX(i), t = p.getY(i) + 0.5; // s across (-.5..5), t along (0..1)
    p.setXYZ(i, s * w, t * len, Math.abs(s) * w * fold * 2 - curl * len * t * t);
    let u, v;
    if (along === 'up') { u = x0 + (s + 0.5) * (x1 - x0); v = 1 - (y1 - t * (y1 - y0)); }
    else if (along === 'right') { u = x0 + t * (x1 - x0); v = 1 - (y0 + (s + 0.5) * (y1 - y0)); }
    else { u = x1 - t * (x1 - x0); v = 1 - (y0 + (0.5 - s) * (y1 - y0)); }
    uv.setXY(i, u, v);
  }
  g.computeVertexNormals();
  return paint(g, color);
}

// Point a blade built along +y in direction `dir`, rolled around that axis, then move it.
const UP = V(0, 1, 0);
function aim(g, at, dir, roll = 0) {
  g.rotateY(roll);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, dir.clone().normalize()));
  g.translate(at.x, at.y, at.z);
  return g;
}

// A tapering twig along a smooth curve.
function twig(points, r0, r1, color, sides = 6) {
  const curve = new THREE.CatmullRomCurve3(points);
  const n = 24;
  const g = new THREE.TubeGeometry(curve, n, 1, sides);
  const p = g.attributes.position, v = V();
  for (let i = 0; i <= n; i++) {
    const c = curve.getPointAt(i / n), r = r0 + (r1 - r0) * (i / n);
    for (let j = 0; j <= sides; j++) {
      const k = i * (sides + 1) + j;
      v.fromBufferAttribute(p, k).sub(c).multiplyScalar(r).add(c);
      p.setXYZ(k, v.x, v.y, v.z);
    }
  }
  paint(g, color);
  return { g, curve };
}

const ISLAND = [
  [0.018, 0.021, 0.145, 0.51], [0.166, 0.021, 0.336, 0.393], [0.695, 0.021, 0.816, 0.414], [0.361, 0.033, 0.482, 0.361],
  [0.518, 0.049, 0.648, 0.361], [0.217, 0.578, 0.354, 1], [0.422, 0.605, 0.561, 1], [0.018, 0.631, 0.182, 1],
];
const FIR = {
  big: [[0.654, 0.045, 0.936, 0.369], [0.309, 0.406, 0.641, 0.775], [0.637, 0.453, 0.953, 0.83]],
  mid: [[0.189, 0.049, 0.416, 0.311], [0.494, 0.262, 0.629, 0.4]],
  small: [[0.541, 0.1, 0.588, 0.227], [0.387, 0.291, 0.457, 0.383]],
};
const SEARSIA = [
  [0.055, 0.076, 0.189, 0.211], [0.223, 0.074, 0.332, 0.168], [0.277, 0.137, 0.443, 0.24],
  [0.031, 0.207, 0.172, 0.387], [0.363, 0.229, 0.498, 0.377], [0.182, 0.232, 0.322, 0.395], [0.504, 0.027, 0.584, 0.199],
];
const JACARANDA = [
  { box: [0.162, 0.025, 0.988, 0.471], along: 'right' },
  { box: [0, 0.324, 0.428, 0.695], along: 'right' },
  { box: [0.246, 0.59, 1, 0.994], along: 'left' },
];

const tint = (h, s, l) => new THREE.Color().setHSL(h, s, l, THREE.SRGBColorSpace);
// multiplier close to white with a little hue and brightness jitter
const jitter = (base, amount = 0.14) => {
  const c = new THREE.Color(base);
  const k = 1 + range(-amount, amount);
  c.r *= k * (1 + range(-amount, amount) * 0.6); c.g *= k; c.b *= k * (1 + range(-amount, amount) * 0.6);
  return c;
};
const BARK = () => tint(0.07, 0.2, 0.34);

/* ---------- cards (each in the square -1..1, stem entering at the bottom) ---------- */

// Flat fir bough: a stem with photographed twigs fanning out along both sides.
function firBough(s) {
  seed = s;
  const wood = [], needles = [];
  const stem = [V(0, -1, 0), V(range(-0.08, 0.08), -0.45, 0.02), V(range(-0.1, 0.1), 0.15, 0.03), V(range(-0.05, 0.05), 0.72, 0)];
  const main = twig(stem, 0.035, 0.008, BARK());
  wood.push(main.g);
  for (let i = 0; i < 17; i++) {
    const t = 0.06 + (i / 17) * 0.86 + range(-0.02, 0.02);
    const at = main.curve.getPointAt(t);
    for (const side of [-1, 1]) {
      const reach = (0.82 - t * 0.52) * range(0.8, 1.12);
      const dir = V(side * range(0.7, 1), range(0.35, 0.85), range(-0.22, 0.22));
      needles.push(aim(blade(pick(FIR.big), { len: reach, wide: reach * range(0.62, 0.8), color: jitter('#e6f2d8'), fold: 0.1, curl: 0.12 }),
        at, dir, range(-0.5, 0.5)));
    }
    if (rnd() < 0.7) {
      needles.push(aim(blade(pick(FIR.mid), { len: range(0.22, 0.36), color: jitter('#dcead0'), curl: 0.2 }),
        at, V(range(-0.5, 0.5), 1, range(-0.1, 0.5)), range(-1, 1)));
    }
  }
  needles.push(aim(blade(FIR.big[0], { len: 0.55, color: jitter('#eef6e0') }), main.curve.getPointAt(0.82), V(0, 1, 0), 0.2));
  return [[wood, null], [needles, 'fir']];
}

// The upright tip of a conifer: a leader with short whorls, narrow and pointed.
function firTip(s) {
  seed = s;
  const wood = [], needles = [];
  const main = twig([V(0, -1, 0), V(0.02, -0.2, 0), V(0, 0.55, 0)], 0.03, 0.008, BARK());
  wood.push(main.g);
  for (let i = 0; i < 46; i++) {
    const t = i / 46;
    const at = main.curve.getPointAt(t);
    const reach = 0.72 * (1 - t * 0.78) * range(0.75, 1.15);
    const dir = V((i % 2 ? 1 : -1) * range(0.6, 1), range(0.05, 0.55), range(-0.6, 0.6));
    needles.push(aim(blade(pick(FIR.big), { len: reach, wide: reach * 0.7, color: jitter('#e4f0d6'), curl: 0.18 }), at, dir, range(-1.4, 1.4)));
  }
  needles.push(aim(blade(FIR.big[1], { len: 0.6, wide: 0.3, color: jitter('#eef6e0') }), main.curve.getPointAt(0.8), V(0, 1, 0)));
  return [[wood, null], [needles, 'fir']];
}

// Clumps of long pine needles on the ends of bare shoots.
function pineTuft(s) {
  seed = s;
  const wood = [], needles = [];
  const root = V(0, -1, 0);
  const tips = [];
  for (let i = 0; i < 17; i++) {
    const a = range(-1.5, 1.5), r = i < 5 ? range(0.12, 0.45) : range(0.55, 0.92);
    tips.push(V(Math.sin(a) * r * 0.82, -0.4 + Math.cos(a) * r * 1.08, range(-0.25, 0.25)));
  }
  for (const tip of tips) {
    const mid = root.clone().lerp(tip, 0.55).add(V(range(-0.1, 0.1), range(-0.12, 0.04), 0));
    wood.push(twig([root, mid, tip], 0.017, 0.007, BARK(), 5).g);
    const axis = tip.clone().sub(mid).normalize();
    const hue = range(0.22, 0.27), light = range(0.2, 0.31);
    for (let i = 0; i < 300; i++) {
      const along = range(-0.2, 0.04);
      const at = tip.clone().addScaledVector(axis, along);
      const dir = V(range(-1, 1), range(-1, 1), range(-1, 1)).normalize().addScaledVector(axis, range(0.35, 1.2)).normalize();
      const len = range(0.16, 0.29);
      const g = new THREE.PlaneGeometry(0.0095, len, 1, 1).translate(0, len / 2, 0);
      paint(g, tint(hue + range(-0.02, 0.02), range(0.3, 0.5), light + range(-0.07, 0.12)));
      needles.push(aim(g, at, dir, range(0, 6.3)));
    }
  }
  return [[wood, null], [needles, null]];
}

// A spray of broad leaves on a forking twig.
function leafSpray(s, { leaves, boxes, size, color, tex, spread = 1, petiole = 0.06, gaps = 0, narrow = 0 }) {
  seed = s;
  const wood = [], out = {};
  const root = V(0, -1, 0);
  const shoots = [];
  const main = twig([root, V(range(-0.1, 0.1), -0.45, 0), V(range(-0.15, 0.15), 0.1, 0.02), V(range(-0.1, 0.1), 0.62, 0)], 0.03, 0.006, BARK());
  wood.push(main.g);
  shoots.push(main.curve);
  for (let i = 0; i < 7; i++) {
    const t = 0.16 + i * 0.11;
    const at = main.curve.getPointAt(t);
    const side = i % 2 ? 1 : -1;
    const end = at.clone().add(V(side * range(0.4, 0.68) * spread, range(0.05, 0.45), range(-0.3, 0.3)));
    const mid = at.clone().lerp(end, 0.5).add(V(0, range(0.02, 0.14), range(-0.08, 0.08)));
    const br = twig([at, mid, end], 0.015, 0.004, BARK(), 5);
    wood.push(br.g);
    shoots.push(br.curve);
  }
  for (let i = 0; i < leaves; i++) {
    const curve = shoots[i % shoots.length];
    const t = i % shoots.length === 0 ? range(0.3, 1) : Math.pow(rnd(), 0.65);
    const at = curve.getPointAt(t);
    const tangent = curve.getTangentAt(t);
    const dir = V(range(-1, 1), range(-0.9, 0.8), range(-0.35, 0.55)).normalize().addScaledVector(tangent, 0.55);
    if (rnd() < gaps) continue;
    const len = size * range(0.7, 1.2);
    const base = at.clone().addScaledVector(dir.clone().normalize(), petiole);
    const leaf = pick(boxes), own = !Array.isArray(leaf);
    (out[own ? leaf.tex : tex] ||= []).push(aim(blade(own ? leaf.box : leaf, { len, along: own ? leaf.along : 'up', wide: narrow ? len * narrow : null, color: jitter(color, 0.2), fold: range(0.04, 0.22), curl: range(-0.05, 0.3) }), base, dir, range(-1.1, 1.1)));
  }
  return [[wood, null], ...Object.entries(out).map(([name, list]) => [list, name])];
}

// Ferny compound leaves (jacaranda): light and airy.
function frondSpray(s) {
  seed = s;
  const wood = [], out = [];
  const main = twig([V(0, -1, 0), V(0.05, -0.55, 0), V(-0.03, -0.1, 0), V(0, 0.2, 0)], 0.028, 0.008, BARK());
  wood.push(main.g);
  for (let i = 0; i < 26; i++) {
    const t = 0.25 + rnd() * 0.75;
    const at = main.curve.getPointAt(t);
    const a = -1.7 + (i / 25) * 3.4 + range(-0.25, 0.25);
    const dir = V(Math.sin(a), Math.cos(a) * 0.9 + 0.12, range(-0.35, 0.35));
    const f = pick(JACARANDA), len = range(0.55, 0.9);
    out.push(aim(blade(f.box, { len, wide: len * 0.52, along: f.along, color: jitter('#e8f0cc', 0.18), fold: 0.08, curl: range(0, 0.25) }),
      at, dir, range(-0.6, 0.6)));
  }
  return [[wood, null], [out, 'jacaranda']];
}

/* ---------- cherry blossom ---------- */
// One petal: rounded with the notch at the tip that marks a cherry, cupped upwards.
function petal(len, width, inner, outer) {
  const rows = 8, cols = 6, pos = [], col = [], uv = [], idx = [];
  const c = new THREE.Color();
  for (let i = 0; i <= rows; i++) {
    const t = i / rows;
    const half = width * 0.5 * Math.pow(Math.sin(Math.PI * (0.06 + t * 0.8)), 0.8);
    for (let j = 0; j <= cols; j++) {
      const s = (j / cols) * 2 - 1;
      const notch = Math.max(0, 1 - Math.abs(s) * 3.2) * Math.max(0, t - 0.8) * 0.75;
      pos.push(s * half, len * (t - notch), len * (0.34 * t * t + 0.1 * s * s));
      const vein = 1 - 0.1 * Math.max(0, Math.sin((s * 9 + 1.7) * (1 + t))) * (1 - t * 0.5);
      c.copy(inner).lerp(outer, Math.min(1, t * 1.45)).multiplyScalar(vein * (1 - 0.04 * Math.abs(s)));
      col.push(c.r, c.g, c.b);
      uv.push(0, 0);
    }
  }
  for (let i = 0; i < rows; i++) {
    for (let j = 0; j < cols; j++) {
      const a = i * (cols + 1) + j, b = a + 1, d = a + cols + 1, e = d + 1;
      idx.push(a, b, d, b, e, d);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g.toNonIndexed();
}
const flat = (g, color) => paint(g.index ? g.toNonIndexed() : g, color);

// A Somei Yoshino flower: five notched petals, almost white, blushing towards the heart, long
// pale stamens with yellow tips, on a reddish calyx.
function flower(out, at, facing, size) {
  const parts = [];
  const pale = rnd();
  const inner = tint(0.958, 0.55, 0.80 + pale * 0.1), outer = tint(0.965, range(0.35, 0.7), 0.928 + pale * 0.055);
  const turn = range(0, 6.3);
  for (let i = 0; i < 5; i++) {
    const g = petal(size * range(0.92, 1.06), size * range(0.82, 0.96), inner, outer);
    g.rotateX(range(-0.1, 0.26));
    g.translate(0, size * 0.1, 0);
    g.rotateZ(turn + (i / 5) * Math.PI * 2 + range(-0.09, 0.09));
    parts.push(g);
  }
  parts.push(flat(new THREE.CircleGeometry(size * 0.14, 8).translate(0, 0, size * 0.09), tint(0.95, 0.52, range(0.6, 0.72))));
  for (let i = 0; i < 13; i++) {
    const a = range(0, 6.3), r = size * range(0.1, 0.46), h = size * range(0.3, 0.62);
    const end = V(Math.cos(a) * r, Math.sin(a) * r, h);
    parts.push(flat(twig([V(0, 0, size * 0.08), end.clone().multiplyScalar(0.5).add(V(0, 0, size * 0.14)), end], size * 0.012, size * 0.01, tint(0.95, 0.4, 0.82), 3).g,
      tint(0.95, 0.35, 0.8)));
    parts.push(flat(new THREE.SphereGeometry(size * 0.036, 5, 4).translate(end.x, end.y, end.z), tint(0.11, 0.7, range(0.45, 0.66))));
  }
  const g = mergeGeometries(parts);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), facing.clone().normalize()));
  g.translate(at.x, at.y, at.z);
  out.push(g);
}
function bud(out, at, dir, size) {
  const g = new THREE.SphereGeometry(size * 0.3, 7, 6).scale(1, 1.6, 1).translate(0, size * 0.42, 0);
  out.push(aim(flat(g, tint(0.952, range(0.5, 0.68), range(0.6, 0.76))), at, dir));
  out.push(aim(flat(new THREE.ConeGeometry(size * 0.22, size * 0.4, 6).rotateX(Math.PI).translate(0, size * 0.1, 0), tint(0.99, 0.4, 0.3)), at, dir));
}

const CHERRY_WOOD = () => tint(0.03, 0.16, range(0.17, 0.23));
// One flower bud of the previous year opening into an umbel: 3 to 6 flowers on long stalks.
function umbel(wood, petals, at, away, { n, reach, size, buds = 0.1 }) {
  for (let j = 0; j < n; j++) {
    const dir = V(range(-1, 1), range(-1, 1), range(-0.35, 1)).normalize().addScaledVector(away, 0.55).normalize();
    const end = at.clone().addScaledVector(dir, reach * range(0.65, 1.2));
    wood.push(twig([at, at.clone().lerp(end, 0.6).add(V(0, reach * 0.12, 0)), end], size * 0.075, size * 0.055, tint(range(0.02, 0.2), 0.3, 0.33), 3).g);
    const s = size * range(0.86, 1.14);
    if (rnd() < buds) bud(petals, end, dir, s);
    else flower(petals, end, dir.clone().multiplyScalar(0.8).add(V(range(-0.45, 0.45), range(-0.45, 0.45), range(0.3, 1.25))), s);
  }
}
const cherryLayers = (wood, petals) => [[wood, null, { depth: 0.3, floor: 0.75 }], [petals, null, { depth: 0.3, floor: 0.64, flat: true, deep: [1, 0.9, 0.935] }]];

// A blossoming twig as it grows on a Somei Yoshino: umbels sit close along the dark wood, with
// a stretch of bare bark here and there, so the branch shows through.
function cherryString(s, { nodes, side: sides = 1, size = 0.066, bare = [] }) {
  seed = s;
  const wood = [], petals = [];
  const main = twig([V(0, -1, 0), V(range(-0.07, 0.07), -0.48, 0), V(range(-0.11, 0.11), 0.08, 0.02), V(range(-0.08, 0.08), 0.5, 0), V(range(-0.12, 0.12), 0.8, 0)],
    0.026, 0.008, CHERRY_WOOD(), 6);
  wood.push(main.g);
  const shoots = [{ curve: main.curve, from: 0.07, count: nodes }];
  for (let i = 0; i < sides; i++) {
    const at = main.curve.getPointAt(0.22 + i * 0.27 + range(-0.05, 0.05));
    const d = i % 2 ? 1 : -1;
    const end = at.clone().add(V(d * range(0.12, 0.2), range(0.18, 0.32), range(-0.12, 0.12)));
    const br = twig([at, at.clone().lerp(end, 0.5).add(V(d * 0.05, 0, 0)), end], 0.012, 0.005, CHERRY_WOOD(), 5);
    wood.push(br.g);
    shoots.push({ curve: br.curve, from: 0.3, count: 4 });
  }
  for (const { curve, from, count } of shoots) {
    for (let i = 0; i <= count; i++) {
      const t = Math.min(1, from + (i / count) * (1 - from) + range(-0.035, 0.035));
      if (bare.some(([a, b]) => t > a && t < b)) continue;
      const at = curve.getPointAt(Math.max(0, t));
      const across = V((i % 2 ? 1 : -1) * range(0.4, 1), range(-0.35, 0.6), range(-0.3, 0.7));
      // a short woody spur carries the cluster away from the twig
      const spur = at.clone().addScaledVector(across.clone().normalize(), range(0.015, 0.06));
      wood.push(twig([at, at.clone().lerp(spur, 0.5).add(V(0, 0.012, 0)), spur], 0.0065, 0.005, CHERRY_WOOD(), 4).g);
      umbel(wood, petals, spur, across.normalize(), { n: 4 + Math.floor(rnd() * 3), reach: range(0.07, 0.12), size });
    }
  }
  return cherryLayers(wood, petals);
}

// A rounded tuft of blossom seen end on, for the tips of twigs and the rim of the crown.
function cherryTuft(s, { umbels, size = 0.12, spread = 0.5 }) {
  seed = s;
  const wood = [], petals = [];
  const main = twig([V(0, -1, 0), V(range(-0.08, 0.08), -0.55, 0), V(0, -0.1, 0)], 0.028, 0.014, CHERRY_WOOD(), 5);
  wood.push(main.g);
  for (let i = 0; i < umbels; i++) {
    const a = i * 2.39996 + range(-0.4, 0.4), r = spread * Math.sqrt((i + 0.5) / umbels);
    const at = V(Math.cos(a) * r, Math.sin(a) * r * 0.92 + 0.04, range(-0.18, 0.2));
    const from = main.curve.getPointAt(range(0.6, 1));
    wood.push(twig([from, from.clone().lerp(at, 0.55).add(V(0, 0.04, 0)), at], 0.011, 0.006, CHERRY_WOOD(), 4).g);
    umbel(wood, petals, at, V(Math.cos(a), Math.sin(a), 0.3).normalize(), { n: 3 + Math.floor(rnd() * 3), reach: range(0.13, 0.22), size });
  }
  return cherryLayers(wood, petals);
}

// Cypress foliage: tight upright sprigs packed into a narrow, ragged column.
function cypressSpray(s) {
  seed = s;
  const wood = [], out = [];
  wood.push(twig([V(0, -1, 0), V(0.02, 0, 0), V(0, 0.7, 0)], 0.022, 0.004, BARK(), 5).g);
  for (let i = 0; i < 330; i++) {
    const t = rnd(), half = 0.34 * Math.pow(Math.sin(Math.PI * (0.1 + t * 0.82)), 0.7);
    const x = range(-1, 1) * half * range(0.5, 1);
    const at = V(x, -0.98 + t * 1.7, range(-0.3, 0.3));
    const len = range(0.17, 0.33);
    out.push(aim(blade(pick(FIR.small.concat(FIR.mid)), { len, wide: len * 0.34, color: jitter('#cfdcc8', 0.22), curl: range(-0.1, 0.2) }),
      at, V(x * 0.55 + range(-0.18, 0.18), 1, range(-0.2, 0.2)), range(-1.5, 1.5)));
  }
  return [[wood, null], [out, 'fir']];
}

/* ---------- palm frond: x from -4 (base) to 4 (tip) ---------- */
function leaflet(len, width, color, droop) {
  const n = 7, pos = [], col = [], uv = [], idx = [];
  const c = new THREE.Color();
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const half = width * Math.sin(Math.PI * Math.min(0.97, 0.12 + t * 0.86)) * (1 - t * 0.35);
    for (const s of [-1, 0, 1]) {
      pos.push(s * half - droop * t * t * len, t * len, Math.abs(s) * half * 0.7);
      c.copy(color).multiplyScalar(s === 0 ? 1.35 : s < 0 ? 0.86 : 1.04);
      if (t > 0.86) c.lerp(tint(0.1, 0.45, 0.4), (t - 0.86) * 4.5);
      col.push(c.r, c.g, c.b);
      uv.push(0, 0);
    }
  }
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < 2; j++) {
      const a = i * 3 + j, b = a + 1, d = a + 3, e = d + 1;
      idx.push(a, b, d, b, e, d);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g.toNonIndexed();
}
function palmFrond(s, dead) {
  seed = s;
  const out = [];
  const rib = dead ? tint(0.09, 0.4, 0.35) : tint(0.17, 0.45, 0.42);
  out.push(flat(twig([V(-4, 0, 0.05), V(-1, 0, 0.08), V(1.6, 0, 0.06), V(3.75, 0, 0)], 0.075, 0.012, rib, 6).g, rib));
  const n = 74;
  for (let i = 0; i < n; i++) {
    const t = i / n;
    const x = -3.45 + t * 7.2;
    const reach = 1.12 * Math.pow(Math.sin(Math.PI * (0.16 + t * 0.78)), 0.55) * (1 - Math.max(0, t - 0.82) * 1.8);
    for (const side of [-1, 1]) {
      if (dead && rnd() < 0.18) continue;
      const lean = 0.82 - t * 0.2 + range(-0.1, 0.1); // angle away from straight across
      const len = (reach / Math.cos(lean)) * range(0.82, 1.06) * (dead ? range(0.6, 1) : 1);
      const color = dead
        ? tint(range(0.075, 0.11), range(0.3, 0.5), range(0.28, 0.46))
        : tint(range(0.21, 0.27), range(0.42, 0.62), range(0.22, 0.33));
      const g = leaflet(len, range(0.06, 0.085) * (dead ? 0.8 : 1), color, side * range(0.02, dead ? 0.3 : 0.1));
      g.rotateY(range(-0.5, 0.5));
      g.rotateZ(side > 0 ? -lean : Math.PI + lean);
      g.translate(x + range(-0.04, 0.04), side * 0.04, range(-0.12, 0.12));
      out.push(g);
    }
  }
  return [[out, null, { depth: 0.3, floor: 0.7 }]];
}

/* ---------- wild flowers: -0.5..0.5 wide, -1..1 tall, rooted at the bottom ---------- */
function stemTo(out, x, y, z, lean, color, r = 0.009) {
  const top = V(x, y, z);
  out.push(flat(twig([V(x * 0.3 - lean, -1, z), V(x * 0.7 - lean * 0.4, (y - 1) / 2, z), top], r, r * 0.6, color, 4).g, color));
  return top;
}
function grassBlades(out, n, hue, tall) {
  for (let i = 0; i < n; i++) {
    const g = leaflet(range(0.3, tall), range(0.009, 0.018), tint(hue + range(-0.03, 0.03), 0.42, range(0.2, 0.34)), range(-0.3, 0.3));
    g.rotateY(range(-0.8, 0.8));
    g.rotateZ(range(-0.55, 0.55));
    g.translate(range(-0.3, 0.3), -1, range(-0.2, 0.2));
    out.push(g);
  }
}
// A dense clump of meadow grass with a few seed heads.
function sward(s) {
  seed = s;
  const out = [];
  for (let i = 0; i < 260; i++) {
    const x = range(-0.62, 0.62);
    const len = range(0.5, 1.75) * (1 - Math.abs(x) * 0.45);
    const g = leaflet(len, range(0.014, 0.026), tint(range(0.19, 0.27), range(0.34, 0.5), range(0.24, 0.45)), range(-0.34, 0.34));
    g.rotateY(range(-0.9, 0.9));
    g.rotateZ(-x * 0.5 + range(-0.22, 0.22));
    g.translate(x, -1, range(-0.25, 0.25));
    out.push(g);
  }
  for (let i = 0; i < 9; i++) {
    const x = range(-0.5, 0.5), top = range(0.45, 0.95), z = range(-0.2, 0.2);
    const straw = tint(0.12, 0.4, range(0.45, 0.6));
    stemTo(out, x, top, z, range(-0.18, 0.18), straw, 0.007);
    for (let k = 0; k < 14; k++) {
      const g = new THREE.SphereGeometry(0.016, 5, 4).scale(0.8, 1.9, 0.8);
      g.translate(x + range(-0.035, 0.035), top - k * 0.016, z);
      out.push(flat(g, straw));
    }
  }
  return [[out, null, { depth: 0.3, floor: 0.62 }]];
}
// Nootka lupine: a green mound of palmate leaves with loose, soft violet spikes standing out of it.
function lupine(s) {
  seed = s;
  const out = [];
  const green = () => tint(range(0.23, 0.3), range(0.3, 0.42), range(0.24, 0.42));
  grassBlades(out, 70, 0.22, 0.75);
  for (let k = 0; k < 40; k++) {
    const x = range(-0.38, 0.38), at = V(x, range(-0.9, -0.12) - Math.abs(x) * 0.25, range(-0.24, 0.3));
    stemTo(out, at.x, at.y, at.z, range(-0.1, 0.1), green(), 0.006);
    for (let i = 0; i < 9; i++) {
      const g = leaflet(range(0.09, 0.16), range(0.015, 0.022), green(), 0);
      g.rotateZ((i / 9) * Math.PI * 2 + range(-0.2, 0.2));
      g.rotateX(range(-1.1, -0.35));
      g.translate(at.x, at.y, at.z);
      out.push(g);
    }
  }
  for (let k = 0; k < 9; k++) {
    const x = range(-0.34, 0.34), top = range(0.1, 0.96), z = range(-0.2, 0.2), hue = range(0.69, 0.79);
    const lean = range(-0.07, 0.07), tall = range(0.45, 0.68);
    stemTo(out, x, top, z, lean, green(), 0.01);
    for (let i = 0; i < 64; i++) {
      // whorls of small flowers with gaps between them, closed green-pink buds at the tip
      const t = i / 64, y = top - tall + t * tall + range(-0.012, 0.012), r = 0.082 * (1 - t * 0.8) * range(0.6, 1.15), a = i * 2.4;
      const g = new THREE.SphereGeometry(0.023 * (1 - t * 0.5), 6, 4).scale(1, range(0.55, 0.85), 0.8);
      g.translate(x + Math.cos(a) * r, y, z + Math.sin(a) * r);
      const pale = rnd() < 0.2;
      out.push(flat(g, t > 0.86 ? tint(range(0.2, 0.9), 0.22, 0.52)
        : tint(hue + range(-0.02, 0.02), pale ? 0.22 : range(0.3, 0.52), pale ? 0.74 : range(0.36, 0.6))));
    }
  }
  return [[out, null, { depth: 0.3 }]];
}
function blooms(s, { heads, petals, size, color, centre, hue, broad }) {
  seed = s;
  const out = [];
  grassBlades(out, 90, hue, 0.95);
  for (let k = 0; k < heads; k++) {
    const x = range(-0.37, 0.37), y = range(-0.35, 0.82), z = range(-0.2, 0.25);
    stemTo(out, x, y, z, range(-0.12, 0.12), tint(hue, 0.38, range(0.3, 0.42)), 0.006);
    const tilt = new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), V(range(-0.6, 0.6), range(0, 1.1), 1).normalize());
    const sz = size * range(0.75, 1.15), col = color();
    for (let i = 0; i < petals; i++) {
      const g = petal(sz, sz * broad, col.clone().multiplyScalar(0.7), col);
      g.rotateZ((i / petals) * Math.PI * 2 + range(-0.1, 0.1));
      g.applyQuaternion(tilt);
      g.translate(x, y, z);
      out.push(g);
    }
    const eye = new THREE.SphereGeometry(sz * 0.24, 8, 6).scale(1, 1, 0.55);
    eye.applyQuaternion(tilt);
    eye.translate(x, y, z + sz * 0.1);
    out.push(flat(eye, centre));
  }
  return [[out, null, { depth: 0.3 }]];
}


/* ---------- scanned leaf sets (ambientCG, CC0): every leaf is found by its cut-out ---------- */
const SETS = {};
async function loadSet(name, id, along) {
  await load(name, `/veg/acg/${id}/color.jpg`, `/veg/acg/${id}/opacity.jpg`);
  const N = 512;
  const read = (tex) => {
    const c = document.createElement('canvas');
    c.width = c.height = N;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(tex.image, 0, 0, N, N);
    return g.getImageData(0, 0, N, N).data;
  };
  const mask = read(textures[name].alpha), colour = read(textures[name].map);
  const seen = new Uint8Array(N * N), found = [];
  for (let start = 0; start < N * N; start++) {
    if (seen[start] || mask[start * 4] < 128) continue;
    let x0 = N, y0 = N, x1 = 0, y1 = 0, n = 0;
    const sum = [0, 0, 0], stack = [start];
    seen[start] = 1;
    while (stack.length) {
      const i = stack.pop(), x = i % N, y = (i / N) | 0;
      n++;
      for (let k = 0; k < 3; k++) sum[k] += colour[i * 4 + k];
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
      for (const j of [x > 0 ? i - 1 : -1, x < N - 1 ? i + 1 : -1, i - N, i + N]) {
        if (j >= 0 && j < N * N && !seen[j] && mask[j * 4] >= 128) { seen[j] = 1; stack.push(j); }
      }
    }
    if (n < 500 || x1 - x0 < 16 || y1 - y0 < 16) continue;
    found.push({ box: [x0 / N, y0 / N, (x1 + 1) / N, (y1 + 1) / N], along, tex: name, n, rgb: sum.map((v) => v / n) });
  }
  SETS[name] = found;
  if (!found.length) console.error(`no leaves found in ${id}`);
}

/* ---------- autumn and garden trees ---------- */
const reds = () => [...SETS.maple, ...SETS.maple2].filter((l) => l.rgb[0] > l.rgb[1] * 1.08);
const golds = () => [...SETS.maple, ...SETS.maple2].filter((l) => l.rgb[0] <= l.rgb[1] * 1.3 && l.rgb[0] > l.rgb[2] * 1.5);

// A ginkgo leaf: a fan on a long stalk, notched in the middle, veins running out from the base.
function fanLeaf(size, color) {
  const n = 16, rings = [0.02, 0.55, 1], pos = [], col = [], uv = [], idx = [];
  const A = range(0.95, 1.25);
  for (let r = 0; r < rings.length; r++) {
    for (let i = 0; i <= n; i++) {
      const a = -A + (2 * A * i) / n;
      const notch = 1 - 0.24 * Math.exp(-((a * 7) ** 2)) - 0.04 * Math.abs(Math.sin(a * 11));
      const rad = size * 0.68 * rings[r] * (r === 2 ? notch : 1);
      pos.push(Math.sin(a) * rad, size * 0.34 + Math.cos(a) * rad, size * 0.14 * rings[r] * rings[r] * Math.sin(a * 2.3 + size * 40));
      const vein = (i % 2 ? 1.05 : 0.93) * (0.86 + 0.2 * rings[r]);
      col.push(color.r * vein, color.g * vein * (r === 0 ? 1.02 : 1), color.b * vein);
      uv.push(0, 0);
    }
  }
  for (let r = 0; r < rings.length - 1; r++) {
    for (let i = 0; i < n; i++) {
      const a = r * (n + 1) + i, b = a + 1, d = a + n + 1, e = d + 1;
      idx.push(a, b, d, b, e, d);
    }
  }
  const stalk = new THREE.PlaneGeometry(size * 0.035, size * 0.36).translate(0, size * 0.18, 0).toNonIndexed();
  paint(stalk, color.clone().multiplyScalar(0.7));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return mergeGeometries([g.toNonIndexed(), stalk]);
}
const branchlets = (s, { count = 7, spread = 1, rise = [0.05, 0.45], r = 0.03 } = {}) => {
  seed = s;
  const wood = [], shoots = [];
  const main = twig([V(0, -1, 0), V(range(-0.1, 0.1), -0.45, 0), V(range(-0.15, 0.15), 0.1, 0.02), V(range(-0.1, 0.1), 0.66, 0)], r, r * 0.2, BARK());
  wood.push(main.g);
  shoots.push(main.curve);
  for (let i = 0; i < count; i++) {
    const at = main.curve.getPointAt(0.14 + (i / count) * 0.74);
    const side = i % 2 ? 1 : -1;
    const end = at.clone().add(V(side * range(0.36, 0.7) * spread, range(rise[0], rise[1]), range(-0.3, 0.3)));
    const br = twig([at, at.clone().lerp(end, 0.5).add(V(0, range(0.02, 0.14), range(-0.08, 0.08))), end], r * 0.5, r * 0.13, BARK(), 5);
    wood.push(br.g);
    shoots.push(br.curve);
  }
  return { wood, shoots };
};
function ginkgoSpray(s, { spurs, hue, light }) {
  const { wood, shoots } = branchlets(s, { count: 7, spread: 0.95 });
  const out = [];
  for (let i = 0; i < spurs; i++) {
    const curve = shoots[i % shoots.length];
    const at = curve.getPointAt(i % shoots.length === 0 ? range(0.25, 1) : Math.pow(rnd(), 0.7));
    // ginkgo leaves grow in rosettes from short spurs
    const n = 4 + Math.floor(rnd() * 4), tone = range(-0.015, 0.02);
    for (let k = 0; k < n; k++) {
      const dir = V(range(-1, 1), range(-0.8, 0.9), range(-0.4, 0.6)).normalize();
      const c = tint(hue + tone + range(-0.012, 0.012), range(0.72, 0.95), light * range(0.82, 1.15));
      out.push(aim(fanLeaf(range(0.14, 0.21), c), at.clone().addScaledVector(dir, 0.02), dir, range(-1.4, 1.4)));
    }
  }
  return [[wood, null], [out, null, { depth: 0.35, floor: 0.45, deep: [0.92, 0.78, 0.6] }]];
}

// Flamboyant in flower: heads of scarlet blooms over fine green leaflets.
function scarletFlower(out, at, facing, size) {
  const parts = [], hue = range(0.0, 0.035);
  const red = tint(hue, range(0.85, 0.95), range(0.42, 0.52)), deep = tint(hue - 0.008 < 0 ? 0 : hue - 0.008, 0.9, range(0.33, 0.42));
  for (let i = 0; i < 5; i++) {
    // one petal of five is pale and streaked
    const g = i === 0 ? petal(size * 1.05, size * 0.7, tint(0.02, 0.85, 0.5), tint(0.11, 0.8, 0.82)) : petal(size * range(0.9, 1.1), size * 0.66, deep, red);
    g.rotateX(range(-0.05, 0.3));
    g.translate(0, size * 0.1, 0);
    g.rotateZ((i / 5) * Math.PI * 2 + range(-0.15, 0.15));
    parts.push(g);
  }
  for (let i = 0; i < 6; i++) {
    const a = range(-0.8, 0.8), end = V(Math.sin(a) * size * 0.7, Math.cos(a) * size * 0.7, size * range(0.35, 0.6));
    parts.push(flat(twig([V(0, 0, size * 0.05), end.clone().multiplyScalar(0.55).add(V(0, 0, size * 0.2)), end], size * 0.016, size * 0.014, tint(0.02, 0.8, 0.45), 3).g, tint(0.02, 0.8, 0.45)));
  }
  const g = mergeGeometries(parts);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), facing.clone().normalize()));
  g.translate(at.x, at.y, at.z);
  out.push(g);
}
function flameSpray(s) {
  const { wood, shoots } = branchlets(s, { count: 6, spread: 0.85 });
  const leaves = [], petals = [];
  for (let i = 0; i < 12; i++) {
    const curve = shoots[i % shoots.length], at = curve.getPointAt(range(0.35, 1));
    const f = pick(JACARANDA), len = range(0.35, 0.55);
    leaves.push(aim(blade(f.box, { len, wide: len * 0.5, along: f.along, color: jitter('#cfe4a8', 0.16), curl: range(0, 0.2) }),
      at, V(range(-1, 1), range(-0.5, 0.8), range(-0.4, 0.1)), range(-0.6, 0.6)));
  }
  for (let h = 0; h < 15; h++) {
    const curve = shoots[h % shoots.length];
    const c = curve.getPointAt(h < shoots.length ? 1 : range(0.45, 0.95)).add(V(range(-0.1, 0.1), range(-0.06, 0.12), range(0, 0.2)));
    for (let k = 0; k < 11; k++) {
      const off = V(range(-1, 1), range(-0.8, 0.8), range(-0.6, 0.8)).normalize().multiplyScalar(range(0.04, 0.17));
      scarletFlower(petals, c.clone().add(off), V(off.x * 3, off.y * 3 + 0.3, 1), range(0.065, 0.095));
    }
  }
  return [[wood, null], [leaves, 'jacaranda'], [petals, null, { depth: 0.3, floor: 0.66, flat: true }]];
}

// Sweet osmanthus: dense leathery leaves with knots of tiny orange-gold flowers in their arms.
function osmanSpray(s) {
  const [wood, leaves] = leafSpray(s, { leaves: 330, boxes: SETS.oval, size: 0.19, color: '#93a87e', tex: 'oval', spread: 0.95, narrow: 0.42 });
  const flowers = [];
  seed = s + 7;
  for (let i = 0; i < 70; i++) {
    const c = V(range(-0.62, 0.62), range(-0.55, 0.75), range(-0.05, 0.45));
    const gold = tint(range(0.075, 0.11), 0.92, range(0.52, 0.62));
    for (let k = 0; k < 14; k++) {
      const p = c.clone().add(V(range(-0.04, 0.04), range(-0.035, 0.035), range(-0.03, 0.03)));
      flowers.push(flat(new THREE.CircleGeometry(range(0.011, 0.017), 5).translate(p.x, p.y, p.z), gold.clone().multiplyScalar(range(0.8, 1.15))));
    }
  }
  return [wood, leaves, [flowers, null, { depth: 0.3, floor: 0.7, flat: true }]];
}

// Bamboo: thin wiry twigs, each joint letting go a fan of long narrow leaves.
function bambooSpray(s) {
  seed = s;
  const wood = [], out = [];
  const stem = tint(0.16, 0.45, 0.42);
  const main = twig([V(0, -1, 0), V(range(-0.08, 0.08), -0.3, 0), V(range(-0.12, 0.12), 0.25, 0), V(range(-0.2, 0.2), 0.6, 0)], 0.018, 0.005, stem);
  wood.push(main.g);
  const shoots = [main.curve];
  for (let i = 0; i < 9; i++) {
    const at = main.curve.getPointAt(0.08 + i * 0.1), side = i % 2 ? 1 : -1;
    const end = at.clone().add(V(side * range(0.25, 0.55), range(0.05, 0.4), range(-0.25, 0.25)));
    const br = twig([at, at.clone().lerp(end, 0.55).add(V(0, range(0.05, 0.14), 0)), end], 0.008, 0.003, stem, 4);
    wood.push(br.g);
    shoots.push(br.curve);
  }
  for (const curve of shoots) {
    for (let k = 0; k < 4; k++) {
      const at = curve.getPointAt(0.34 + k * 0.22);
      const n = 3 + Math.floor(rnd() * 4);
      for (let i = 0; i < n; i++) {
        const leaf = pick(SETS.lance);
        const len = range(0.26, 0.46);
        const dir = V(range(-1, 1), range(-0.95, 0.35), range(-0.4, 0.5)).normalize().addScaledVector(curve.getTangentAt(0.34 + k * 0.22), 0.45);
        out.push(aim(blade(leaf.box, { len, wide: len * range(0.13, 0.17), along: leaf.along, color: jitter('#e4f0b4', 0.18), fold: 0.25, curl: range(0, 0.3) }), at, dir, range(-0.9, 0.9)));
      }
    }
  }
  return [[wood, null], [out, 'lance']];
}

// Acacia and khejri: zigzag twigs, thorns, and tiny paired leaflets that let the sky through.
function acaciaSpray(s) {
  seed = s;
  const wood = [], out = [];
  const bark = tint(0.07, 0.18, 0.3);
  const root = V(0, -1, 0), shoots = [];
  const main = twig([root, V(-0.14, -0.55, 0), V(0.1, -0.1, 0), V(-0.08, 0.3, 0), V(0.05, 0.62, 0)], 0.026, 0.006, bark);
  wood.push(main.g); shoots.push(main.curve);
  for (let i = 0; i < 8; i++) {
    const at = main.curve.getPointAt(0.14 + i * 0.105), side = i % 2 ? 1 : -1;
    const end = at.clone().add(V(side * range(0.34, 0.66), range(-0.02, 0.36), range(-0.25, 0.25)));
    const br = twig([at, at.clone().lerp(end, 0.33).add(V(0, range(0.04, 0.1), 0)), at.clone().lerp(end, 0.66).add(V(0, range(-0.05, 0.03), 0)), end], 0.012, 0.003, bark, 4);
    wood.push(br.g); shoots.push(br.curve);
  }
  for (const curve of shoots) {
    for (let k = 0; k < 9; k++) {
      const t = 0.12 + k * 0.105, at = curve.getPointAt(Math.min(1, t));
      // thorns
      if (k % 2) wood.push(aim(flat(new THREE.ConeGeometry(0.006, 0.07, 3).translate(0, 0.035, 0), tint(0.09, 0.2, 0.5)), at, V(range(-1, 1), range(-0.3, 1), range(-0.5, 0.5))));
      const dir = V(range(-1, 1), range(-0.6, 0.9), range(-0.45, 0.55)).normalize();
      const len = range(0.13, 0.24), pairs = 8, hue = range(0.2, 0.26), light = range(0.3, 0.44);
      const parts = [flat(twig([V(0, 0, 0), V(0, len * 0.5, 0.012), V(0, len, 0)], 0.0035, 0.002, tint(hue, 0.25, 0.3), 3).g, tint(hue, 0.25, 0.3))];
      for (let j = 0; j < pairs; j++) {
        for (const side of [-1, 1]) {
          const g = leaflet(range(0.038, 0.056), 0.0095, tint(hue + range(-0.01, 0.01), range(0.22, 0.34), light * range(0.85, 1.15)), 0);
          g.rotateZ(-side * range(1.0, 1.35));
          g.translate(0, len * ((j + 0.6) / pairs), 0);
          parts.push(g);
        }
      }
      out.push(aim(mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g))), at, dir, range(-1.3, 1.3)));
    }
  }
  return [[wood, null], [out, null, { depth: 0.3, floor: 0.66 }]];
}

// Lemon: glossy pointed leaves with the fruit hanging among them.
function lemonSpray(s) {
  const [wood, leaves] = leafSpray(s, { leaves: 270, boxes: SETS.oval, size: 0.22, color: '#a8c488', tex: 'oval', spread: 0.9 });
  seed = s + 3;
  const fruit = [], petals = [];
  for (let i = 0; i < 11; i++) {
    const at = V(range(-0.52, 0.52), range(-0.5, 0.52), range(0.0, 0.36));
    const skin = tint(range(0.128, 0.162), range(0.8, 0.95), range(0.44, 0.56));
    const g = new THREE.SphereGeometry(0.052, 14, 10).scale(1, 1.3, 1);
    const p = g.attributes.position;
    for (let k = 0; k < p.count; k++) if (Math.abs(p.getY(k)) > 0.07) p.setY(k, p.getY(k) * 1.18);
    g.rotateZ(range(-0.6, 0.6));
    g.computeVertexNormals();
    g.translate(at.x, at.y, at.z);
    fruit.push(flat(g, skin));
  }
  for (let i = 0; i < 9; i++) flower(petals, V(range(-0.6, 0.6), range(-0.4, 0.7), range(0.15, 0.4)), V(range(-0.4, 0.4), range(-0.2, 0.6), 1), 0.035);
  return [wood, leaves, [fruit, null, { depth: 0.3, floor: 0.75 }], [petals, null, { depth: 0.3, floor: 0.7, flat: true }]];
}

// Frangipani: long leaves in a rosette at the tip of a blunt branch, white and yellow flowers on top.
function frangiSpray(s) {
  seed = s;
  const wood = [], leaves = [], petals = [];
  const bark = tint(0.09, 0.08, 0.55);
  const tips = [V(-0.34, 0.1, 0.05), V(0.36, 0.24, 0), V(0.0, 0.44, -0.05)];
  for (const tip of tips) {
    wood.push(twig([V(0, -1, 0), V(tip.x * 0.4, -0.45, 0), tip], 0.055, 0.035, bark, 7).g);
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2 + range(-0.2, 0.2), leaf = pick(SETS.oval);
      const dir = V(Math.sin(a), Math.cos(a) * 0.8, range(-0.3, 0.45)).normalize();
      const len = range(0.34, 0.52);
      leaves.push(aim(blade(leaf.box, { len, wide: len * 0.34, along: leaf.along, color: jitter('#bcd896', 0.18), fold: 0.18, curl: range(0, 0.25) }), tip, dir, range(-0.6, 0.6)));
    }
    for (let i = 0; i < 9; i++) {
      const at = tip.clone().add(V(range(-0.11, 0.11), range(0, 0.18), range(0.12, 0.28)));
      const tilt = new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), V(range(-0.5, 0.5), range(0, 0.9), 1).normalize());
      const sz = range(0.07, 0.095), spin = range(0, 6.3);
      for (let k = 0; k < 5; k++) {
        const g = petal(sz, sz * 0.8, tint(0.13, 0.95, 0.6), tint(0.13, 0.3, 0.95));
        g.rotateZ(spin + (k / 5) * Math.PI * 2);
        g.applyQuaternion(tilt);
        g.translate(at.x, at.y, at.z);
        petals.push(g);
      }
    }
  }
  return [[wood, null], [leaves, 'oval'], [petals, null, { depth: 0.3, floor: 0.72, flat: true }]];
}

// Bougainvillea: papery bracts in threes, so thick that the leaves only peep through.
function bractSpray(s) {
  const { wood, shoots } = branchlets(s, { count: 8, spread: 0.95, r: 0.022 });
  const leaves = [], bracts = [];
  for (let i = 0; i < 90; i++) {
    const curve = shoots[i % shoots.length], at = curve.getPointAt(Math.pow(rnd(), 0.6));
    const leaf = pick(SETS.small), len = range(0.11, 0.17);
    leaves.push(aim(blade(leaf.box, { len, along: leaf.along, color: jitter('#b8d490', 0.18), curl: 0.15 }), at, V(range(-1, 1), range(-0.8, 0.8), range(-0.4, 0.2)), range(-1, 1)));
  }
  for (let i = 0; i < 170; i++) {
    const curve = shoots[i % shoots.length];
    const at = curve.getPointAt(range(0.25, 1)).add(V(range(-0.11, 0.11), range(-0.11, 0.11), range(-0.1, 0.24)));
    const tilt = new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), V(range(-0.9, 0.9), range(-0.5, 0.9), 1).normalize());
    const hue = range(0.89, 0.94), l = range(0.42, 0.6), spin = range(0, 6.3), sz = range(0.055, 0.085);
    for (let k = 0; k < 3; k++) {
      const g = petal(sz, sz * 1.02, tint(hue, 0.85, l * 0.82), tint(hue, range(0.7, 0.9), l));
      g.rotateX(range(0.1, 0.5));
      g.rotateZ(spin + (k / 3) * Math.PI * 2);
      g.applyQuaternion(tilt);
      g.translate(at.x, at.y, at.z);
      bracts.push(g);
    }
  }
  return [[wood, null], [leaves, 'small'], [bracts, null, { depth: 0.3, floor: 0.64, flat: true }]];
}

// Birch: whip-thin hanging twigs strung with small serrated leaves.
function birchSpray(s) {
  seed = s;
  const wood = [], out = [];
  const bark = tint(0.04, 0.22, 0.22);
  const main = twig([V(0, -1, 0), V(range(-0.1, 0.1), -0.4, 0), V(range(-0.15, 0.15), 0.2, 0), V(range(-0.1, 0.1), 0.7, 0)], 0.02, 0.004, bark);
  wood.push(main.g);
  const shoots = [main.curve];
  for (let i = 0; i < 13; i++) {
    const at = main.curve.getPointAt(0.08 + i * 0.07), side = i % 2 ? 1 : -1;
    const end = at.clone().add(V(side * range(0.3, 0.62), range(-0.12, 0.3), range(-0.25, 0.25)));
    const br = twig([at, at.clone().lerp(end, 0.55).add(V(0, range(0.05, 0.14), 0)), end], 0.006, 0.0025, bark, 3);
    wood.push(br.g);
    shoots.push(br.curve);
  }
  for (let i = 0; i < 330; i++) {
    const curve = shoots[i % shoots.length], t = range(0.1, 1);
    const at = curve.getPointAt(t), leaf = pick(SETS.small), len = range(0.09, 0.15);
    const dir = V(range(-0.9, 0.9), range(-1, 0.35), range(-0.35, 0.6)).normalize();
    out.push(aim(blade(leaf.box, { len, along: leaf.along, color: jitter('#e8f4b8', 0.2), fold: 0.12, curl: range(0, 0.3) }), at.clone().addScaledVector(dir, 0.025), dir, range(-1.1, 1.1)));
  }
  return [[wood, null], [out, 'small']];
}

// Weeping willow: long strands (rooted at the bottom of the card; the game hangs them downwards).
function willowStrands(s) {
  seed = s;
  const wood = [], out = [];
  const stem = tint(0.15, 0.4, 0.4);
  for (let k = 0; k < 6; k++) {
    const x = -0.34 + (k / 5) * 0.68 + range(-0.05, 0.05), top = range(0.55, 0.96);
    const c = twig([V(x * 0.25, -1, range(-0.05, 0.05)), V(x * 0.8 + range(-0.05, 0.05), -0.45, range(-0.1, 0.1)), V(x + range(-0.05, 0.05), top * 0.3, range(-0.1, 0.1)), V(x * 1.1 + range(-0.06, 0.06), top, 0)], 0.006, 0.002, stem, 3);
    wood.push(c.g);
    for (let i = 0; i < 34; i++) {
      const t = (i + rnd()) / 34, at = c.curve.getPointAt(Math.min(1, t));
      const leaf = pick(SETS.lance), len = range(0.13, 0.22) * (1 - t * 0.3), side = i % 2 ? 1 : -1;
      out.push(aim(blade(leaf.box, { len, wide: len * 0.14, along: leaf.along, color: jitter('#eaf4b0', 0.16), fold: 0.2, curl: range(-0.1, 0.2) }),
        at, V(side * range(0.15, 0.6), 1, range(-0.35, 0.45)), range(-0.8, 0.8)));
    }
  }
  return [[wood, null], [out, 'lance']];
}

// Cards drawn flat: a banana leaf with its midrib, side veins and the tears the wind makes.
function drawnCard(name, w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  const a = new THREE.CanvasTexture((() => {
    const m = document.createElement('canvas');
    m.width = w; m.height = h;
    const g = m.getContext('2d');
    g.drawImage(c, 0, 0);
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = '#fff';
    g.fillRect(0, 0, w, h);
    const flatMask = document.createElement('canvas');
    flatMask.width = w; flatMask.height = h;
    const f = flatMask.getContext('2d');
    f.fillStyle = '#000'; f.fillRect(0, 0, w, h); f.drawImage(m, 0, 0);
    return flatMask;
  })());
  textures[name] = { map: t, alpha: a };
  const g = new THREE.PlaneGeometry((2 * w) / h, 2);
  paint(g, new THREE.Color(1, 1, 1));
  return [[[g], name, { depth: 0.3, floor: 0.9, flat: true }]];
}
function bananaLeaf(s) {
  seed = s;
  return drawnCard(`banana${s}`, 512, 1024, (g, w, h) => {
    const cx = w / 2;
    const half = (y) => { const t = 1 - y / h; return w * 0.47 * Math.pow(Math.max(0, Math.sin(Math.PI * (0.04 + 0.92 * t))), 0.55); };
    // tears split the blade along its veins
    const tears = Array.from({ length: 13 }, () => ({ side: rnd() < 0.5 ? -1 : 1, y: range(0.1, 0.88) * h, deep: range(0.25, 0.92), wide: range(3, 16) }));
    for (let y = 0; y < h; y += 2) {
      const t = 1 - y / h;
      if (t < 0.03 || t > 0.985) continue;
      for (const side of [-1, 1]) {
        let reach = half(y);
        for (const q of tears) {
          if (q.side !== side) continue;
          const u = y - q.y; // veins rise towards the edge
          if (u < 0 && u > -q.wide - 60) reach = Math.min(reach, half(y) * (1 - q.deep * Math.max(0, 1 - Math.abs(u + 30) / (30 + q.wide))));
        }
        const l = 33 + 2.5 * Math.sin(y * 0.11 + side) + 3 * Math.sin(y * 0.031 + s) + 4 * Math.sin(y * 0.0093 + side * 2) + (t > 0.9 ? 5 : 0);
        const gr = g.createLinearGradient(cx, 0, cx + side * reach, 0);
        gr.addColorStop(0, `hsl(78,55%,${l + 8}%)`);
        gr.addColorStop(0.75, `hsl(88,52%,${l - 4}%)`);
        gr.addColorStop(0.93, `hsl(80,48%,${l - 2}%)`);
        gr.addColorStop(1, `hsl(40,45%,${l - 6}%)`);
        g.fillStyle = gr;
        // the veins sweep outwards and up
        g.beginPath(); g.moveTo(cx, y); g.lineTo(cx + side * reach, y - reach * 0.32); g.lineTo(cx + side * reach, y - reach * 0.32 + 3); g.lineTo(cx, y + 3); g.fill();
      }
    }
    for (let y = 20; y < h; y += 17) {
      for (const side of [-1, 1]) {
        g.strokeStyle = 'rgba(225,235,150,.2)'; g.lineWidth = 1.6;
        g.beginPath(); g.moveTo(cx, y); g.quadraticCurveTo(cx + side * half(y) * 0.5, y - half(y) * 0.1, cx + side * half(y) * 0.94, y - half(y) * 0.3); g.stroke();
      }
    }
    g.strokeStyle = '#b9c46a'; g.lineCap = 'round';
    for (let i = 0; i < 20; i++) { g.lineWidth = 15 * (1 - i / 22); g.beginPath(); g.moveTo(cx, h - (i * h) / 20); g.lineTo(cx, h - ((i + 1) * h) / 20); g.stroke(); }
  });
}
// Rice in the paddy: fine blades and heads bowing under their grain.
function ricePlant(s, ripe) {
  seed = s;
  const out = [];
  const leaf = () => (ripe ? tint(range(0.13, 0.19), range(0.45, 0.65), range(0.36, 0.52)) : tint(range(0.21, 0.26), range(0.5, 0.66), range(0.3, 0.46)));
  for (let i = 0; i < 230; i++) {
    const x = range(-0.34, 0.34);
    const g = leaflet(range(0.7, 1.7) * (1 - Math.abs(x) * 0.6), range(0.01, 0.018), leaf(), range(-0.3, 0.3));
    g.rotateY(range(-0.9, 0.9));
    g.rotateZ(-x * 0.55 + range(-0.2, 0.2));
    g.translate(x * 0.8, -1, range(-0.2, 0.2));
    out.push(g);
  }
  for (let i = 0; i < 26; i++) {
    const x = range(-0.3, 0.3), top = range(0.25, 0.86), z = range(-0.16, 0.24), lean = range(-0.3, 0.3);
    const straw = tint(ripe ? range(0.1, 0.13) : range(0.17, 0.22), 0.6, range(0.45, 0.6));
    const tip = V(x + lean, top - 0.2, z);
    const c = twig([V(x * 0.5, -1, z), V(x * 0.8, (top - 1) / 2, z), V(x, top, z), tip], 0.006, 0.004, straw, 3);
    out.push(flat(c.g, straw));
    for (let k = 0; k < 24; k++) {
      const p = c.curve.getPointAt(0.66 + 0.34 * (k / 24));
      const g = new THREE.SphereGeometry(0.013, 5, 4).scale(0.75, 1.9, 0.75);
      g.translate(p.x + range(-0.022, 0.022), p.y - 0.012, p.z);
      out.push(flat(g, straw.clone().multiplyScalar(range(0.85, 1.2))));
    }
  }
  return [[out, null, { depth: 0.3, floor: 0.6 }]];
}
// Dry autumn grass with silver-buff plumes (also silver grass and reeds).
function tussock(s) {
  seed = s;
  const out = [];
  for (let i = 0; i < 300; i++) {
    const x = range(-0.34, 0.34);
    const g = leaflet(range(0.45, 1.55) * (1 - Math.abs(x) * 0.7), range(0.006, 0.014), tint(range(0.095, 0.17), range(0.32, 0.55), range(0.34, 0.62)), range(-0.4, 0.4));
    g.rotateY(range(-0.9, 0.9));
    g.rotateZ(-x * 0.9 + range(-0.3, 0.3));
    g.translate(x * 0.7, -1, range(-0.22, 0.22));
    out.push(g);
  }
  for (let i = 0; i < 17; i++) {
    const x = range(-0.34, 0.34), top = range(0.35, 0.93), z = range(-0.16, 0.2), lean = range(-0.2, 0.2);
    const straw = tint(range(0.085, 0.12), 0.35, range(0.52, 0.66));
    stemTo(out, x + lean, top, z, -x * 0.5, straw, 0.0055);
    for (let k = 0; k < 40; k++) {
      const t = k / 40, g = leaflet(range(0.05, 0.11) * (1 - t * 0.5), 0.0055, tint(range(0.08, 0.12), range(0.18, 0.34), range(0.66, 0.86)), 0);
      g.rotateZ(range(-0.9, 0.9) - Math.sign(lean) * 0.5);
      g.translate(x + lean + range(-0.012, 0.012), top - 0.22 + t * 0.22, z);
      out.push(g);
    }
  }
  return [[out, null, { depth: 0.3, floor: 0.66 }]];
}

/* ---------- field crops and heath (planted in rows and drifts by the packs) ---------- */
// a flower or ear head built of small beads
const bead = (r, sx, sy, at, color) => { const g = new THREE.SphereGeometry(r, 6, 4).scale(sx, sy, sx); g.translate(at.x, at.y, at.z); return flat(g, color); };
function sunflowerPlant(s, turned) {
  seed = s;
  const wood = [], leaves = [], out = [];
  const green = () => tint(range(0.22, 0.26), range(0.36, 0.48), range(0.24, 0.34));
  const top = V(range(-0.04, 0.04), 0.56, 0);
  const stem = twig([V(0, -1, 0), V(range(-0.08, 0.08), -0.45, 0), V(range(-0.07, 0.07), 0.1, -0.02), top], 0.028, 0.017, green(), 6);
  wood.push(stem.g);
  // big rough leaves spiralling up the stem, drooping at the tips
  for (let i = 0; i < 13; i++) {
    const t = 0.08 + i * 0.066, at = stem.curve.getPointAt(t), side = i % 2 ? 1 : -1;
    const leaf = pick(SETS.heart), len = range(0.27, 0.42) * (1 - Math.max(0, t - 0.6));
    const dir = V(side * range(0.6, 1), range(-0.25, 0.45), range(-0.3, 0.5)).normalize();
    leaves.push(aim(blade(leaf.box, { len, along: leaf.along, color: jitter('#c2d690', 0.16), curl: range(0.15, 0.4) }), at.clone().addScaledVector(dir, 0.05), dir, range(-0.8, 0.8)));
  }
  const head = (centre, size, facing) => {
    const q = new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), facing.clone().normalize());
    for (let ring = 0; ring < 2; ring++) {
      for (let i = 0; i < 21; i++) {
        const g = petal(size * range(0.82, 1.08), size * 0.3, tint(0.095, 0.9, 0.4), tint(range(0.122, 0.142), 0.95, range(0.48, 0.58)));
        g.translate(0, size * 0.55, 0);
        g.rotateX(range(-0.25, 0.25));
        g.rotateZ((i / 21) * Math.PI * 2 + ring * 0.15 + range(-0.08, 0.08));
        g.translate(0, 0, -ring * 0.012);
        g.applyQuaternion(q);
        g.translate(centre.x, centre.y, centre.z);
        out.push(g);
      }
    }
    const disc = new THREE.SphereGeometry(size * 0.62, 14, 8).scale(1, 1, 0.34);
    disc.applyQuaternion(q);
    disc.translate(centre.x, centre.y, centre.z);
    out.push(flat(disc, tint(0.075, 0.6, 0.13)));
    for (let i = 0; i < 130; i++) {
      const a = i * 2.39996, d = Math.sqrt(i / 130) * size * 0.58;
      const at = V(Math.cos(a) * d, Math.sin(a) * d, size * 0.2 * (1 - (d / size) ** 2) + 0.012).applyQuaternion(q).add(centre);
      out.push(bead(size * 0.035, 1, 1, at, tint(range(0.07, 0.11), 0.6, i > 90 ? range(0.2, 0.34) : range(0.07, 0.16))));
    }
  };
  head(top.clone().add(V(0, 0.08, 0.06)), 0.23, turned ? V(0.75, -0.12, 0.65) : V(0.08, -0.05, 1));
  if (turned) head(V(-0.27, 0.22, 0.03), 0.12, V(-0.3, 0.2, 0.9));
  return [[wood, null], [leaves, 'heart'], [out, null, { depth: 0.3, floor: 0.74, flat: true }]];
}
function wheatTuft(s) {
  seed = s;
  const out = [];
  for (let i = 0; i < 90; i++) {
    const x = range(-0.34, 0.34), top = range(0.25, 0.82), z = range(-0.2, 0.2), lean = range(-0.07, 0.07);
    const straw = tint(range(0.1, 0.13), range(0.5, 0.66), range(0.42, 0.62));
    const c = twig([V(x * 0.7, -1, z), V(x * 0.9, (top - 1) / 2, z), V(x + lean, top, z)], 0.006, 0.0035, straw.clone().multiplyScalar(0.9), 3);
    out.push(flat(c.g, straw));
    const tip = V(x + lean * 1.2, top + 0.14, z);
    for (let k = 0; k < 9; k++) {
      const t = k / 9, side = k % 2 ? 1 : -1;
      out.push(bead(0.012 * (1 - t * 0.4), 0.9, 2.1, V(x + lean + (tip.x - x - lean) * t + side * 0.01, top + t * 0.15, z), straw.clone().multiplyScalar(range(0.92, 1.18))));
      const awn = leaflet(range(0.07, 0.12), 0.0022, straw.clone().multiplyScalar(1.15), 0);
      awn.rotateZ(-side * range(0.12, 0.36));
      awn.translate(x + lean + (tip.x - x - lean) * t, top + t * 0.15, z);
      out.push(awn);
    }
  }
  for (let i = 0; i < 70; i++) {
    const g = leaflet(range(0.3, 0.9), range(0.008, 0.014), tint(range(0.11, 0.18), range(0.36, 0.56), range(0.3, 0.52)), range(-0.5, 0.5));
    g.rotateZ(range(-0.5, 0.5));
    g.translate(range(-0.3, 0.3), -1, range(-0.2, 0.2));
    out.push(g);
  }
  return [[out, null, { depth: 0.3, floor: 0.56 }]];
}
// Five tulips: leaves and stems on one card, the cups (white, dyed by the game) on another.
function tulipClump(s, part) {
  seed = s;
  const green = [], cups = [];
  const plants = Array.from({ length: 6 }, (_, i) => ({ x: -0.34 + i * 0.136 + range(-0.04, 0.04), h: range(1.15, 1.7), z: range(-0.14, 0.14), lean: range(-0.07, 0.07), spin: range(0, 6.3) }));
  for (const q of plants) {
    const top = V(q.x + q.lean, -1 + q.h, q.z);
    const c = twig([V(q.x, -1, q.z), V(q.x + q.lean * 0.3, -1 + q.h * 0.55, q.z), top], 0.013, 0.01, tint(0.24, 0.45, 0.34), 5);
    green.push(flat(c.g, tint(0.24, 0.45, 0.36)));
    for (let k = 0; k < 3; k++) {
      const g = leaflet(range(0.6, 1.05), range(0.035, 0.06), tint(range(0.25, 0.3), range(0.28, 0.4), range(0.3, 0.42)), range(-0.22, 0.22));
      g.rotateZ(range(-0.42, 0.42));
      g.rotateY(range(-0.7, 0.7));
      g.translate(q.x + range(-0.03, 0.03), -1, q.z + range(-0.05, 0.05));
      green.push(g);
    }
    for (let k = 0; k < 6; k++) {
      const a = q.spin + (k / 6) * Math.PI * 2, shade = k % 2 ? 0.86 : 0.7;
      const g = petal(0.23, 0.13, tint(0, 0, shade * 0.66), tint(0, 0, shade));
      // petals stand up round the axis of the flower, curving in at the tips
      const p = g.attributes.position;
      let low = Infinity, high = -Infinity;
      for (let i = 0; i < p.count; i++) { low = Math.min(low, p.getY(i)); high = Math.max(high, p.getY(i)); }
      for (let i = 0; i < p.count; i++) {
        const t = (p.getY(i) - low) / (high - low), r = 0.058 * Math.sin(Math.PI * (0.16 + t * 0.66));
        const side = p.getX(i) * Math.sin(Math.PI * (0.1 + t * 0.8));
        p.setXYZ(i, top.x + Math.cos(a) * r - Math.sin(a) * side, top.y - 0.02 + t * 0.22, top.z + Math.sin(a) * r + Math.cos(a) * side);
      }
      g.computeVertexNormals();
      cups.push(g);
    }
  }
  return part === 'head' ? [[cups, null, { depth: 0.3, floor: 0.66, flat: true }]] : [[green, null, { depth: 0.3, floor: 0.6 }]];
}
// A tulip bed seen from above: cups packed close, a little green between.
function tulipTop(s) {
  seed = s;
  const out = [];
  for (let iy = 0; iy < 15; iy++) {
    for (let ix = 0; ix < 15; ix++) {
      if (rnd() < 0.08) continue;
      const x = -0.93 + ix * 0.133 + range(-0.05, 0.05), y = -0.93 + iy * 0.133 + range(-0.05, 0.05), a = range(0, 6.3), sz = range(0.055, 0.085), l = range(0.62, 0.9);
      for (let k = 0; k < 6; k++) {
        const g = petal(sz, sz * 0.75, tint(0, 0, l * 0.6), tint(0, 0, l * (k % 2 ? 1 : 0.84)));
        g.rotateZ(a + (k / 6) * Math.PI * 2);
        g.translate(x, y, rnd() * 0.05);
        out.push(g);
      }
      out.push(bead(sz * 0.2, 1, 1, V(x, y, 0.07), tint(0, 0, l * 0.55)));
    }
  }
  return [[out, null, { depth: 0.3, floor: 0.8, flat: true }]];
}
// A mound of lavender: grey-green needles below, a dome of thin stems each ending in a spike.
function lavenderBush(s) {
  seed = s;
  const out = [];
  for (let i = 0; i < 520; i++) {
    const x = range(-0.55, 0.55);
    const g = leaflet(range(0.3, 0.95) * (1 - Math.abs(x) * 0.5), range(0.008, 0.014), tint(range(0.24, 0.32), range(0.12, 0.22), range(0.3, 0.5)), range(-0.3, 0.3));
    g.rotateZ(-x * 1.1 + range(-0.35, 0.35));
    g.rotateY(range(-0.8, 0.8));
    g.translate(x, -1, range(-0.25, 0.25));
    out.push(g);
  }
  for (let i = 0; i < 190; i++) {
    const a = range(-1.25, 1.25), reach = range(1.15, 1.72) * (1 - Math.abs(a) * 0.1), z = range(-0.28, 0.28);
    const tip = V(Math.sin(a) * reach * 0.66 + range(-0.05, 0.05), -1 + Math.cos(a) * reach, z);
    const base = V(Math.sin(a) * 0.14, -1, z * 0.3);
    const stalk = tint(range(0.22, 0.3), 0.18, range(0.38, 0.52));
    out.push(flat(twig([base, base.clone().lerp(tip, 0.55).add(V(0, 0.1, 0)), tip], 0.0045, 0.0035, stalk, 3).g, stalk));
    const dir = tip.clone().sub(base).normalize(), hue = range(0.715, 0.765), l = range(0.34, 0.56);
    for (let k = 0; k < 13; k++) {
      const t = k / 13, at = tip.clone().addScaledVector(dir, -0.2 + t * 0.24).add(V(range(-0.012, 0.012), 0, range(-0.012, 0.012)));
      out.push(bead(0.019 * (1 - t * 0.5), 1, 1.35, at, tint(hue + range(-0.015, 0.015), range(0.3, 0.46), l + range(-0.07, 0.09))));
    }
  }
  return [[out, null, { depth: 0.35, floor: 0.6 }]];
}
// Heather: a low, woody dome of tiny leaves, the shoots ending in little bells.
function heatherMound(s) {
  seed = s;
  const out = [];
  for (let i = 0; i < 300; i++) {
    const a = range(-1.45, 1.45), reach = range(0.55, 1) * (1 - Math.abs(a) * 0.12), z = range(-0.3, 0.3);
    const tip = V(Math.sin(a) * reach * 0.95 + range(-0.04, 0.04), -1 + Math.cos(a) * reach * 0.95, z);
    const base = V(Math.sin(a) * 0.2 + range(-0.1, 0.1), -1, z * 0.4);
    const curve = new THREE.CatmullRomCurve3([base, base.clone().lerp(tip, 0.5).add(V(range(-0.04, 0.04), 0.06, 0)), tip]);
    const woody = tint(range(0.05, 0.1), 0.3, range(0.16, 0.3));
    out.push(flat(twig([curve.getPointAt(0), curve.getPointAt(0.5), curve.getPointAt(1)], 0.005, 0.003, woody, 3).g, woody));
    const flowering = rnd() < 0.62, hue = range(0.82, 0.9);
    for (let k = 0; k < 16; k++) {
      const at = curve.getPointAt(0.3 + (k / 16) * 0.7).add(V(range(-0.025, 0.025), range(-0.02, 0.02), range(-0.02, 0.02)));
      const bloom = flowering && k > 8;
      out.push(bead(bloom ? 0.017 : 0.014, 1, 1.25, at, bloom ? tint(hue, range(0.26, 0.44), range(0.4, 0.62)) : tint(range(0.16, 0.26), range(0.24, 0.4), range(0.18, 0.34))));
    }
  }
  return [[out, null, { depth: 0.35, floor: 0.6 }]];
}
// Jacaranda: loose heads of lilac-blue bells with a little fern-like green among them.
function jacarandaSpray(s) {
  const { wood, shoots } = branchlets(s, { count: 9, spread: 0.95, r: 0.02 });
  const green = [], bells = [];
  for (let i = 0; i < 34; i++) {
    const curve = shoots[i % shoots.length], at = curve.getPointAt(range(0.2, 0.9)), turn = range(-3.1, 3.1), reach = range(0.16, 0.3);
    const colour = tint(range(0.2, 0.25), range(0.26, 0.4), range(0.28, 0.42));
    for (let k = 0; k < 16; k++) {
      const g = leaflet(range(0.035, 0.055), 0.009, colour, 0);
      g.rotateZ((k % 2 ? 1 : -1) * 1.1);
      g.translate(0, (k / 16) * reach, 0);
      g.rotateZ(turn);
      g.translate(at.x, at.y, at.z + range(-0.02, 0.02));
      green.push(g);
    }
  }
  for (let i = 0; i < 60; i++) {
    const curve = shoots[i % shoots.length];
    const c = curve.getPointAt(range(0.3, 1)).add(V(range(-0.13, 0.13), range(-0.12, 0.12), range(-0.08, 0.2)));
    const hue = range(0.705, 0.755), l = range(0.46, 0.7);
    for (let k = 0; k < 20; k++) {
      const at = c.clone().add(V(range(-0.085, 0.085), range(-0.09, 0.07), range(-0.05, 0.05)));
      const g = new THREE.ConeGeometry(range(0.016, 0.024), range(0.04, 0.058), 6, 1, true);
      g.rotateZ(range(-1.1, 1.1));
      g.rotateX(range(-1.1, 1.1));
      g.translate(at.x, at.y, at.z);
      bells.push(flat(g, tint(hue + range(-0.012, 0.012), range(0.34, 0.52), l + range(-0.08, 0.1))));
    }
  }
  return [[wood, null], [green, null, { depth: 0.3 }], [bells, null, { depth: 0.3, floor: 0.68, flat: true }]];
}

/* ---------- photographing ---------- */
const CELLS = {
  fir_a: () => firBough(11),
  fir_b: () => firBough(29),
  fir_tip: () => firTip(7),
  pine: () => pineTuft(5),
  broad_a: () => leafSpray(3, { leaves: 230, boxes: ISLAND, size: 0.27, color: '#e9efd2', tex: 'island' }),
  broad_b: () => leafSpray(41, { leaves: 340, boxes: SEARSIA, size: 0.165, color: '#dce8cc', tex: 'searsia' }),
  airy: () => frondSpray(13),
  olive: () => leafSpray(23, { leaves: 430, boxes: ISLAND, size: 0.15, color: '#c4d4cc', tex: 'island', gaps: 0.1 }),
  cherry_a: () => cherryString(17, { nodes: 20, side: 1 }),
  cherry_b: () => cherryString(59, { nodes: 17, side: 2, bare: [[0.3, 0.4]] }),
  cherry_c: () => cherryString(83, { nodes: 13, side: 2, bare: [[0.18, 0.32], [0.6, 0.68]] }),
  cherry_t: () => cherryTuft(101, { umbels: 17 }),
  cherry_u: () => cherryTuft(131, { umbels: 11, size: 0.12, spread: 0.55 }),
  cypress: () => cypressSpray(31),
  bush: () => leafSpray(77, { leaves: 420, boxes: SEARSIA, size: 0.17, color: '#e4eccc', tex: 'searsia', spread: 0.95 }),
  palm: () => palmFrond(19, false),
  palm_dead: () => palmFrond(43, true),
  grass_a: () => sward(4),
  grass_b: () => sward(68),
  lupine: () => lupine(9),
  poppy: () => blooms(15, { heads: 9, petals: 5, size: 0.11, broad: 1.15, color: () => tint(range(0, 0.025), 0.8, range(0.45, 0.55)), centre: tint(0.1, 0.3, 0.09), hue: 0.23 }),
  daisy: () => blooms(21, { heads: 14, petals: 14, size: 0.075, broad: 0.32, color: () => tint(0.14, range(0, 0.2), range(0.86, 0.96)), centre: tint(0.12, 0.85, 0.52), hue: 0.24 }),
  yellow: () => blooms(27, { heads: 17, petals: 5, size: 0.06, broad: 0.95, color: () => tint(range(0.12, 0.15), 0.9, range(0.5, 0.6)), centre: tint(0.1, 0.8, 0.4), hue: 0.21 }),
  maple_red: () => leafSpray(61, { leaves: 165, boxes: reds(), size: 0.25, color: '#ffd8cc', tex: 'maple', spread: 0.82, gaps: 0.04 }),
  maple_gold: () => leafSpray(67, { leaves: 165, boxes: golds(), size: 0.245, color: '#fff2d8', tex: 'maple', spread: 0.82, gaps: 0.04 }),
  plane: () => leafSpray(71, { leaves: 170, boxes: SETS.plane, size: 0.27, color: '#e4eccc', tex: 'plane', spread: 0.86 }),
  ginkgo: () => ginkgoSpray(5, { spurs: 70, hue: 0.128, light: 0.47 }),
  ginkgo_b: () => ginkgoSpray(19, { spurs: 56, hue: 0.14, light: 0.5 }),
  flame: () => flameSpray(37),
  osman: () => osmanSpray(43),
  bamboo: () => bambooSpray(9),
  acacia: () => acaciaSpray(47),
  lemon: () => lemonSpray(53),
  frangi: () => frangiSpray(3),
  bract: () => bractSpray(73),
  birch: () => birchSpray(83),
  pipal: () => leafSpray(89, { leaves: 190, boxes: SETS.heart, size: 0.27, color: '#dce8d0', tex: 'heart', gaps: 0.05 }),
  willow: () => willowStrands(97),
  banana: () => bananaLeaf(2),
  rice: () => ricePlant(12, false),
  tussock: () => tussock(14),
  sunflower: () => sunflowerPlant(31, false),
  sunflower_b: () => sunflowerPlant(57, true),
  wheat: () => wheatTuft(8),
  tulip_head: () => tulipClump(12, 'head'),
  tulip_leaf: () => tulipClump(12, 'leaf'),
  tulip_top: () => tulipTop(5),
  lavender: () => lavenderBush(23),
  heather: () => heatherMound(17),
  jacaranda: () => jacarandaSpray(61),
};

// cell: [name, width, height] in atlas pixels
function shoot(name, width, height) {
  const scene = new THREE.Scene();
  for (const [geos, tex, opts] of CELLS[name]()) {
    if (!geos.length) continue;
    const merged = mergeGeometries(geos.map((g) => (g.index ? g.toNonIndexed() : g)));
    scene.add(new THREE.Mesh(merged, material(tex, opts)));
  }
  const hw = width >= height ? width / height : 1 * (width / height), hh = 1;
  const cam = new THREE.OrthographicCamera(-hw, hw, hh, -hh, 0.1, 40);
  cam.position.set(0, 0, 12);
  renderer.setSize(width * 3, height * 3, false);
  renderer.render(scene, cam);
  const small = document.createElement('canvas');
  small.width = width; small.height = height;
  const g = small.getContext('2d');
  g.imageSmoothingQuality = 'high';
  g.drawImage(renderer.domElement, 0, 0, width, height);
  return small.toDataURL('image/png');
}

window.prepare = async () => {
  const t = (n) => `/veg/tex/${n}`;
  await load('fir', t('fir_tree_01_diff.png'), t('fir_tree_01_alpha.png'));
  await load('island', t('island_tree_02_diff.png'), t('island_tree_02_alpha.png'));
  await load('searsia', t('searsia_lucida_diff.png'), t('searsia_lucida_alpha.png'));
  await load('jacaranda', t('jacaranda_tree_diff.png'), t('jacaranda_tree_alpha.png'));
  // name, ambientCG set, the way its leaves point away from the stalk
  for (const [name, id, along] of [['maple', 'LeafSet027', 'up'], ['maple2', 'LeafSet028', 'right'], ['plane', 'LeafSet010', 'up'],
    ['lance', 'LeafSet013', 'up'], ['oval', 'LeafSet022', 'up'], ['small', 'LeafSet024', 'up'], ['heart', 'LeafSet004', 'up']]) await loadSet(name, id, along);
};
window.shoot = shoot;
