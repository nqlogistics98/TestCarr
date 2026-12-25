// The land's surfaces: twelve scanned ground materials in two texture arrays, the material that blends
// them, and the reading of what a place asked for ([layer, tint] pairs) as weights of those materials.
//
// Every place still says 'sand' | 'soil' | 'paving' | 'meadow' | 'rock' with a tint; the tint is read as a
// wanted colour, which picks the right scan (lush, rough or parched grass, forest floor, pale or red
// rock, snow...) and then tints it, gently, the rest of the way.
import * as THREE from 'three';
import { noiseTexture } from './textures.js';
import means from '../assets/ground/ground.json';

import grassC from '../assets/ground/grass_c.jpg';
import grassN from '../assets/ground/grass_n.jpg';
import roughC from '../assets/ground/rough_c.jpg';
import roughN from '../assets/ground/rough_n.jpg';
import dryC from '../assets/ground/dry_c.jpg';
import dryN from '../assets/ground/dry_n.jpg';
import forestC from '../assets/ground/forest_c.jpg';
import forestN from '../assets/ground/forest_n.jpg';
import soilC from '../assets/ground/soil_c.jpg';
import soilN from '../assets/ground/soil_n.jpg';
import stonyC from '../assets/ground/stony_c.jpg';
import stonyN from '../assets/ground/stony_n.jpg';
import sandC from '../assets/ground/sand_c.jpg';
import sandN from '../assets/ground/sand_n.jpg';
import rockC from '../assets/ground/rock_c.jpg';
import rockN from '../assets/ground/rock_n.jpg';
import rock2C from '../assets/ground/rock2_c.jpg';
import rock2N from '../assets/ground/rock2_n.jpg';
import snowC from '../assets/ground/snow_c.jpg';
import snowN from '../assets/ground/snow_n.jpg';
import pavingC from '../assets/ground/paving_c.jpg';
import pavingN from '../assets/ground/paving_n.jpg';
import canopyC from '../assets/ground/canopy_c.jpg';
import canopyN from '../assets/ground/canopy_n.jpg';

export const SURF = { grass: 0, rough: 1, dry: 2, forest: 3, soil: 4, stony: 5, sand: 6, rock: 7, rock2: 8, snow: 9, paving: 10, canopy: 11 };
export const LAYERS = 12;
const FILES = [
  ['grass', grassC, grassN], ['rough', roughC, roughN], ['dry', dryC, dryN], ['forest', forestC, forestN],
  ['soil', soilC, soilN], ['stony', stonyC, stonyN], ['sand', sandC, sandN], ['rock', rockC, rockN],
  ['rock2', rock2C, rock2N], ['snow', snowC, snowN], ['paving', pavingC, pavingN], ['canopy', canopyC, canopyN],
];

/* ================================ what a place asks for ================================ */
// average linear colour of the flat textures the places were tinted against
const ASKED = {
  sand: [0.227, 0.173, 0.11], soil: [0.29, 0.248, 0.118], paving: [0.217, 0.176, 0.135],
  meadow: [0.17, 0.123, 0.027], rock: [0.232, 0.145, 0.084],
};
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const lum = (c) => 0.21 * c[0] + 0.72 * c[1] + 0.07 * c[2];
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
// how far a scan is pushed towards the wanted colour
const ratio = (target, surf, keep = 0.85) => {
  const m = means[surf];
  return [0, 1, 2].map((i) => 1 + (clamp(target[i] / m[i], 0.1, 3) - 1) * keep);
};

const cache = new Map();
// { parts: [[surface index, share]], tint: rgb, rock: share of parts that are rock (tinted apart),
//   rockTint, warm, rockable, relief, green }
export function reading(layer, tint = [1, 1, 1]) {
  const key = `${layer}|${tint[0]}|${tint[1]}|${tint[2]}`;
  let r = cache.get(key);
  if (r) return r;
  const asked = ASKED[layer] || ASKED.meadow;
  const target = [0, 1, 2].map((i) => asked[i] * tint[i] * 1.05);
  const gr = target[1] / Math.max(target[0], 1e-3), light = lum(target);
  const warmth = 1 - smooth(0.62, 0.96, tint[2] / Math.max(tint[0], 1e-3));
  r = { parts: [], tint: [1, 1, 1], stone: 0, stoneTint: null, warm: 0, rockable: 1, relief: 1, green: 0 };
  const add = (name, share) => { if (share > 0.001) r.parts.push([SURF[name], share]); };
  // plants are never without some blue, however saturated the old tint was
  const leafy = () => { target[2] = Math.max(target[2], target[1] * 0.22); };
  const blend = (list) => {
    const out = [0, 0, 0];
    let total = 0;
    for (const [i, share] of r.parts) {
      const t = list(FILES[i][0]);
      for (let k = 0; k < 3; k++) out[k] += t[k] * share;
      total += share;
    }
    return out.map((v) => v / Math.max(total, 1e-4));
  };

  if (tint[0] > 2.2 && tint[2] >= tint[0]) { // places ask for snow as a blown-out sand
    add('snow', 1);
    r.rockable = 0.4;
    r.relief = 0.4;
  } else if (layer === 'meadow') {
    const lush = smooth(0.86, 1.1, gr), dry = 1 - smooth(0.58, 0.82, gr), rough = Math.max(0, 1 - lush - dry);
    add('grass', lush * 0.72 + (1 - lush) * 0.16); // fresh tufts survive everywhere
    add('rough', (rough * 0.84 + lush * 0.28));
    add('dry', dry * 0.72);
    add('rough', dry * 0.12);
    leafy();
    r.green = 1 - dry;
    r.tint = blend((n) => ratio(target, n, 0.8));
  } else if (layer === 'soil') {
    const wood = smooth(0.87, 1.04, gr);
    const sandy = (1 - wood) * smooth(0.2, 0.31, light);
    add('forest', wood * 0.65);
    add('rough', wood * 0.35);
    add('sand', sandy * 0.6);
    add('dry', sandy * 0.15);
    add('stony', sandy * 0.25);
    add('soil', Math.max(0, 1 - wood - sandy));
    if (wood > 0.3) leafy();
    r.green = wood;
    r.tint = blend((n) => ratio(target, n, 0.75));
    r.warm = sandy;
  } else if (layer === 'sand') {
    add('sand', 1);
    const red = smooth(1.5, 1.9, tint[0] / Math.max(tint[2], 1e-3));
    r.rockable = red; // red earth breaks into cliffs; a beach or a dune does not
    r.relief = red;
    r.warm = red;
    r.tint = ratio(target, 'sand', 0.9);
  } else if (layer === 'rock') {
    const grey = lum(target);
    const cool = 1 - warmth;
    const want = target.map((v) => v + (grey * 1.15 - v) * cool * 0.75);
    add('rock2', warmth);
    add('rock', cool);
    r.stone = 1;
    r.warm = warmth;
    r.stoneTint = blend((n) => ratio(want, n, 0.85));
    r.tint = r.stoneTint;
    r.relief = 1.15;
  } else if (layer === 'paving') {
    add('paving', 1);
    r.rockable = 0;
    r.relief = 0;
    r.tint = ratio(target, 'paving', 0.95);
  }
  cache.set(key, r);
  return r;
}

// the rock that breaks through steep ground where a place names no colour for it
const STONE = { warm: ratio([0.25, 0.15, 0.085], 'rock2'), cool: ratio([0.17, 0.158, 0.13], 'rock') };

// Turns a vertex's list of [layer, tint, share] into the numbers the shader wants, written at row `at`
// of out = { w: 12 per vertex, tint: 3, stone: 4 (rgb + how readily rock shows), warm: 1 }.
// Returns how much of the terrain's ridges and gullies this ground may carry.
export function paint(list, steep, canopy, shade, out, at) {
  const w = out.w, W = at * LAYERS;
  w.fill(0, W, W + LAYERS);
  let total = 0, soft = 0, stoned = 0, relief = 0, rockable = 0, warm = 0;
  const tint = [0, 0, 0], stone = [0, 0, 0];
  for (const [layer, t, share] of list) {
    if (share <= 0) continue;
    const r = reading(layer, t);
    total += share;
    relief += r.relief * share;
    rockable += r.rockable * share;
    warm += r.warm * share;
    for (const [i, part] of r.parts) w[W + i] += part * share;
    if (r.stone) {
      stoned += share;
      for (let k = 0; k < 3; k++) stone[k] += r.stoneTint[k] * share;
    } else {
      soft += share;
      for (let k = 0; k < 3; k++) tint[k] += r.tint[k] * share;
    }
  }
  if (!total) total = 1;
  warm /= total;
  for (let i = 0; i < LAYERS; i++) w[W + i] /= total;
  if (canopy > 0) {
    for (let i = 0; i < LAYERS; i++) w[W + i] *= 1 - canopy;
    w[W + SURF.canopy] += canopy;
  }
  let rock;
  if (steep) rock = reading('rock', steep).stoneTint;
  else rock = [0, 1, 2].map((k) => STONE.cool[k] + (STONE.warm[k] - STONE.cool[k]) * warm);
  if (steep) warm = reading('rock', steep).warm;
  for (let k = 0; k < 3; k++) {
    const own = stoned ? stone[k] / stoned : rock[k];
    out.stone[at * 4 + k] = own * shade;
    out.tint[at * 3 + k] = (soft ? tint[k] / soft : 1) * shade;
  }
  out.stone[at * 4 + 3] = rockable / total;
  out.warm[at] = stoned ? (w[W + SURF.rock2] / Math.max(1e-4, w[W + SURF.rock] + w[W + SURF.rock2])) : warm;
  return relief / total;
}

/* ================================ textures ================================ */
const image = async (url) => {
  const img = new Image();
  img.src = url;
  await img.decode();
  return img;
};

// a flat stand-in of the right colour until the scans are decoded
function blank(colours, srgb) {
  const data = new Uint8Array(LAYERS * 4);
  colours.forEach((c, i) => data.set([...c, 255], i * 4));
  return finish(new THREE.DataArrayTexture(data, 1, 1, LAYERS), srgb);
}

function finish(t, srgb) {
  t.format = THREE.RGBAFormat;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

async function stack(urls, size, srgb) {
  const images = await Promise.all(urls.map(image));
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d', { willReadFrequently: true });
  const data = new Uint8Array(size * size * 4 * LAYERS), row = size * 4;
  images.forEach((img, layer) => {
    g.drawImage(img, 0, 0, size, size);
    const px = g.getImageData(0, 0, size, size).data;
    // rows are turned over: v grows up the picture, as the normal maps expect
    for (let y = 0; y < size; y++) data.set(px.subarray((size - 1 - y) * row, (size - y) * row), layer * size * row + y * row);
  });
  return finish(new THREE.DataArrayTexture(data, size, size, LAYERS), srgb);
}

const toByte = (l) => Math.round(255 * (l <= 0.0031308 ? l * 12.92 : 1.055 * Math.pow(l, 1 / 2.4) - 0.055));
const uniforms = {
  uGC: { value: null }, uGN: { value: null }, uGNoise: { value: null },
  uGNear: { value: 110 }, // metres up to which the tiles are sampled twice over
};
// weaker machines (perf.js quality level 0..3) pay for the fine sampling only close to the car
export let detail = 3;
export function setGroundDetail(level) { detail = level; uniforms.uGNear.value = [18, 35, 70, 110][level] ?? 110; }
let loading = null;
export function loadGround() {
  return loading ||= Promise.all([stack(FILES.map((f) => f[1]), 768, true), stack(FILES.map((f) => f[2]), 512, false)])
    .then(([colour, normal]) => {
      const old = [uniforms.uGC.value, uniforms.uGN.value];
      uniforms.uGC.value = colour;
      uniforms.uGN.value = normal;
      old.forEach((t) => t?.dispose());
    })
    .catch((e) => console.error('ground textures', e));
}

/* ================================ material ================================ */
// centroid: with multisampling, a sliver of a far ridge would otherwise be shaded from far outside its
// triangle, and one wild pixel blooms into a glowing ball
const VERT_PARS = /* glsl */`
  attribute vec4 aW0, aW1, aW2, aGnd, aStone; attribute vec3 aTint; attribute float aWarm;
  centroid varying vec4 vW0, vW1, vW2, vGnd, vStone; centroid varying vec3 vTint, vWN; centroid varying float vWarm, vWY;
`;

const FRAG_PARS = /* glsl */`
  precision highp sampler2DArray;
  uniform sampler2DArray uGC, uGN;
  uniform sampler2D uGNoise;
  uniform float uGNear;
  centroid varying vec4 vW0, vW1, vW2, vGnd, vStone; centroid varying vec3 vTint, vWN; centroid varying float vWarm, vWY;

  // metres covered by one repeat (all divide 720, the period of the coordinate along the road)
  const float G_TILE[12] = float[12](2.5, 3.2, 3.0, 3.6, 3.0, 3.6, 4.0, 9.0, 12.0, 6.0, 3.0, 45.0);
  const float G_ROUGH[12] = float[12](.9, .93, .94, .92, .95, .9, .94, .84, .84, .6, .8, .95);
  const float G_BUMP[12] = float[12](1.1, 1.1, 1.0, 1.0, 1.1, 1.2, .8, 1.3, 1.2, .7, .7, 1.6);
  const float G_LUM[12] = float[12](${FILES.map(([n]) => Math.max(0.01, lum(means[n])).toFixed(4)).join(', ')});
  vec3 gNormalW; float gRough;

  // two shifted copies of a tile, chosen by slow noise, so that no repeat can be seen
  void gSample(float layer, vec2 uv, vec2 dx, vec2 dy, float k, bool both, out vec3 alb, out vec3 nh) {
    float l = k * 8., f = fract(l), i = floor(l);
    vec2 a = uv + sin(vec2(3., 7.) * i), b = uv + sin(vec2(3., 7.) * (i + 1.));
    vec3 ca = textureGrad(uGC, vec3(a, layer), dx, dy).rgb;
    float m = step(.5, f);
    if (both && f > .15 && f < .85) {
      vec3 cb = textureGrad(uGC, vec3(b, layer), dx, dy).rgb;
      m = smoothstep(.2, .8, f - .1 * dot(ca - cb, vec3(1.)));
      alb = mix(ca, cb, m);
      nh = mix(textureGrad(uGN, vec3(a, layer), dx, dy).rgb, textureGrad(uGN, vec3(b, layer), dx, dy).rgb, m);
    } else {
      vec2 at = m < .5 ? a : b;
      alb = m < .5 ? ca : textureGrad(uGC, vec3(b, layer), dx, dy).rgb;
      nh = textureGrad(uGN, vec3(at, layer), dx, dy).rgb;
    }
  }
`;

const FRAG_MAIN = /* glsl */`
  {
    vec3 N = normalize(vWN);
    float dist = length(vViewPosition);
    bool near = dist < uGNear;
    vec2 P = vGnd.xy; // metres: across the world, along the road
    vec2 Px = dFdx(P), Py = dFdy(P);
    float Yx = dFdx(vWY), Yy = dFdy(vWY);
    vec4 nA = texture2D(uGNoise, P / 48.), nB = texture2D(uGNoise, P / 240. + .21), nC = texture2D(uGNoise, P / 720. + .57);
    float nF = texture2D(uGNoise, P / 12. + .4).r;

    float w[12];
    w[0] = vW0.x; w[1] = vW0.y; w[2] = vW0.z; w[3] = vW0.w;
    w[4] = vW1.x; w[5] = vW1.y; w[6] = vW1.z; w[7] = vW1.w;
    w[8] = vW2.x; w[9] = vW2.y; w[10] = vW2.z; w[11] = vW2.w;
    // patches: where two grounds share a vertex they break up into islands, not an even wash
    for (int i = 0; i < 12; i++) if (w[i] > 0.) {
      float q = i == 0 ? nA.r : i == 1 ? nA.g : i == 2 ? nB.r : i == 4 ? nB.g : i == 5 ? nF : i == 11 ? nB.r : .5;
      w[i] *= .35 + 1.3 * smoothstep(.25, .75, q);
    }
    float sum = 0.; for (int i = 0; i < 12; i++) sum += w[i];
    for (int i = 0; i < 12; i++) w[i] /= max(sum, 1e-4);

    // flat stone underfoot is rubble; the jointed faces belong to cliffs
    float flatness = smoothstep(.84, .95, N.y) * (1. - w[10]) * .8;
    w[5] += (w[7] + w[8]) * flatness; w[7] *= 1. - flatness; w[8] *= 1. - flatness;

    // rock breaks through steep ground, with scree where it is nearly as steep
    float ny = N.y + (nA.g - .5) * .24 + (nB.r - .5) * .12 + (nF - .5) * .08;
    float steep = vStone.a * (1. - smoothstep(.6, .8, ny)) * (1. - .8 * w[11]);
    float scree = vStone.a * (1. - smoothstep(.76, .9, ny)) * (1. - steep) * smoothstep(.42, .7, nA.b * .4 + nB.g * .6) * (1. - w[11]);
    // bare knuckles of rock show on the open slopes, and stones run down from them in streaks
    float tilt = vStone.a * (1. - w[11]) * smoothstep(.04, .16, 1. - N.y);
    float knob = tilt * smoothstep(.63 - .06 * vWarm, .72, texture2D(uGNoise, P / 144. + .63).r * .65 + nA.b * .2 + nF * .15);
    float run = tilt * smoothstep(.64, .76, texture2D(uGNoise, vec2(P.y / 90., P.x / 360.) + .31).r * .8 + nF * .2);
    steep = max(steep, knob * .92);
    scree = max(scree, run * (1. - steep) * .8);
    for (int i = 0; i < 12; i++) if (i != 7 && i != 8) w[i] *= (1. - steep) * (1. - .7 * scree);
    w[7] += steep * (1. - vWarm); w[8] += steep * vWarm; w[5] += scree * .7;

    // the gravel shoulder, with a ragged edge to whatever lies beyond it
    float verge = 0.;
    if (vGnd.w > .01) {
      float e = vGnd.z + (nA.r - .5) * 2.2 + (nF - .5) * 1.1 + (texture2D(uGNoise, P / 8.).b - .5) * .35;
      verge = vGnd.w * (1. - smoothstep(.45, .8, e));
      float sandy = clamp(w[6] + w[2] * .5 + w[8], 0., 1.);
      for (int i = 0; i < 12; i++) w[i] *= 1. - verge;
      w[5] += verge * (1. - sandy * .8); w[6] += verge * sandy * .8;
    }

    // the three strongest, fading to nothing as they drop out of the three
    int i0 = 0, i1 = 0, i2 = 0; float a0 = 0., a1 = 0., a2 = 0., a3 = 0.;
    for (int i = 0; i < 12; i++) {
      float x = w[i];
      if (x > a0) { a3 = a2; a2 = a1; i2 = i1; a1 = a0; i1 = i0; a0 = x; i0 = i; }
      else if (x > a1) { a3 = a2; a2 = a1; i2 = i1; a1 = x; i1 = i; }
      else if (x > a2) { a3 = a2; a2 = x; i2 = i; }
      else if (x > a3) a3 = x;
    }
    int ids[3] = int[3](i0, i1, i2);
    // (never all nothing: four equal weights would leave a black mirror that blooms like a lamp)
    float ws[3] = float[3](a0 - a3 + .004, a1 - a3, a2 - a3);
    float norm = max(ws[0] + ws[1] + ws[2], 1e-4);

    float k = texture2D(uGNoise, P / 45.).r;
    vec3 col[3], bump[3]; float score[3], rough[3];
    float top = 0.;
    for (int n = 0; n < 3; n++) {
      float share = ws[n] / norm;
      score[n] = -1.; col[n] = vec3(0.); bump[n] = vec3(0.); rough[n] = 1.;
      if (share < .012) continue;
      int L = ids[n];
      float layer = float(L), tile = G_TILE[L], height;
      vec3 alb, nh, dn;
      bool stone = L == 7 || L == 8;
      // far slopes of forest or rock are read at a larger size as well
      if (dist > 180. && (stone || L == 11)) tile *= 3.;
      if (stone && N.y < .86) {
        vec3 b = N * N; b *= b; b /= b.x + b.y + b.z;
        vec3 c = vec3(0.), d = vec3(0.); float h = 0.;
        if (b.x > .04) {
          vec2 uv = vec2(P.y, vWY) / tile;
          vec3 t = textureGrad(uGC, vec3(uv, layer), vec2(Px.y, Yx) / tile, vec2(Py.y, Yy) / tile).rgb;
          vec3 m = textureGrad(uGN, vec3(uv, layer), vec2(Px.y, Yx) / tile, vec2(Py.y, Yy) / tile).rgb;
          vec2 q = (m.xy * 2. - 1.) * G_BUMP[L];
          c += t * b.x; h += m.z * b.x; d += vec3(0., q.y, -q.x) * b.x;
        } else b.x = 0.;
        if (b.z > .04) {
          vec2 uv = vec2(P.x, vWY) / tile;
          vec3 t = textureGrad(uGC, vec3(uv, layer), vec2(Px.x, Yx) / tile, vec2(Py.x, Yy) / tile).rgb;
          vec3 m = textureGrad(uGN, vec3(uv, layer), vec2(Px.x, Yx) / tile, vec2(Py.x, Yy) / tile).rgb;
          vec2 q = (m.xy * 2. - 1.) * G_BUMP[L];
          c += t * b.z; h += m.z * b.z; d += vec3(q.x, q.y, 0.) * b.z;
        } else b.z = 0.;
        if (b.y > .04) {
          gSample(layer, P / tile, Px / tile, Py / tile, k, near, alb, nh);
          vec2 q = (nh.xy * 2. - 1.) * G_BUMP[L];
          c += alb * b.y; h += nh.z * b.y; d += vec3(q.x, 0., -q.y) * b.y;
        } else b.y = 0.;
        float t = b.x + b.y + b.z;
        alb = c / t; height = h / t; dn = d / t;
      } else {
        gSample(layer, P / tile, Px / tile, Py / tile, k, near, alb, nh);
        vec2 q = (nh.xy * 2. - 1.) * G_BUMP[L];
        dn = vec3(q.x, 0., -q.y); height = nh.z;
      }
      // the same scan read several times larger, so that its grain is still there when the fine one has
      // blurred away into flat paint
      float coarse = smoothstep(22., 90., dist) * (1. - .5 * smoothstep(260., 500., dist));
      if (coarse > .01 && !stone && L != 10 && share > .25) {
        vec2 uv = P / (tile * 7.) + .37;
        vec3 big = textureGrad(uGC, vec3(uv, layer), Px / (tile * 7.), Py / (tile * 7.)).rgb;
        float light = dot(big, vec3(.21, .72, .07)) / G_LUM[L];
        alb *= mix(1., clamp(light, .45, 1.7), coarse * (L == 9 ? .25 : .75));
      }
      // (fresh grass stays fresher than its surroundings)
      vec3 tint = stone ? vStone.rgb : L == 9 ? vec3(1.) : L == 11 ? mix(vec3(1.), vTint, .2) : L == 0 ? mix(vTint, vec3(1.), .4) : vTint;
      if (L == 5 || L == 6) tint = mix(tint, mix(vec3(1.), vStone.rgb, .45), max(verge, scree * .8));
      // crevices are darker than the crests
      col[n] = alb * tint * (.76 + .48 * height);
      bump[n] = dn;
      rough[n] = G_ROUGH[L];
      score[n] = share + height * .55;
      top = max(top, score[n]);
    }
    vec3 alb = vec3(0.), dn = vec3(0.); float r = 0., total = 0.;
    for (int n = 0; n < 3; n++) {
      float b = max(score[n] - top + .24, 0.) * min(1., ws[n] / norm * 7.);
      alb += col[n] * b; dn += bump[n] * b; r += rough[n] * b; total += b;
    }
    total = max(total, 1e-4);
    alb /= total; dn /= total; gRough = clamp(r / total, .55, 1.);

    // slopes are furrowed down the fall line by water and streaked with bare stone
    float slant = smoothstep(.025, .2, 1. - N.y) * (1. - w[10]);
    if (slant > .01) {
      float furrow = texture2D(uGNoise, vec2(P.y / 48., P.x / 240.) + .13).g * .65 + texture2D(uGNoise, vec2(P.y / 16., P.x / 90.) + .77).r * .35;
      alb *= 1. + slant * (furrow - .5) * .75;
      // lichen and damp on the rock faces
      float stain = w[7] + w[8];
      alb *= mix(vec3(1.), mix(vec3(.72, .74, .66), vec3(1.18, 1.13, 1.04), smoothstep(.3, .7, nB.r * .5 + nA.g * .5)), stain * .8);
    }

    // a rock face is bedded and stained, not one grey sheet
    float bare = clamp(w[7] + w[8], 0., 1.) * smoothstep(.06, .3, 1. - N.y);
    if (bare > .01) {
      float bed = vWY * 1.35 + nB.r * 7. + nA.g * 3.5 + nF * 1.5;
      float crack = smoothstep(.72, .97, sin(bed)) * smoothstep(.35, .6, nA.b + nF * .4);
      alb *= 1. - bare * crack * .42 * (1. - smoothstep(120., 300., dist));
      alb *= 1. + bare * (smoothstep(.3, .7, texture2D(uGNoise, vec2(P.y, vWY * 3.) / 60. + .31).r) - .5) * .55;
      alb *= mix(vec3(1.), vec3(1.16, .97, .76), bare * smoothstep(.5, .68, texture2D(uGNoise, vec2(P.y, vWY * 1.6) / 96. + .77).g));
    }

    // broad changes of light and colour, the way real land is never one shade
    float plants = 0.; for (int i = 0; i < 4; i++) plants += w[i];
    alb *= .7 + .6 * (nB.r * .55 + nC.g * .45);
    alb *= mix(vec3(1.), vec3(1.24, 1.04, .7), smoothstep(.5, .74, nC.r * .6 + nA.g * .4) * plants * .7);
    alb *= mix(vec3(1.), vec3(.78, .88, .8), smoothstep(.55, .76, nB.g * .7 + nF * .3) * plants * .75);
    // from a distance a slope shows ribs, ledges and hollows far larger than its own grain: the joints of
    // the fractured rock scan, read large over the face of the hill
    float relief = slant * smoothstep(25., 90., dist);
    if (relief > .01) {
      vec3 m = textureGrad(uGN, vec3(vec2(P.y, vWY * 1.7) / 60. + nB.g * .2, 8.), vec2(Px.y, Yx * 1.7) / 60., vec2(Py.y, Yy * 1.7) / 60.).rgb;
      dn += vec3(0., m.y * 2. - 1., -(m.x * 2. - 1.)) * relief * 1.5;
      alb *= 1. + (m.z - .5) * relief * .45;
    }
    // dry hills are freckled with thorn scrub, thickest in the gullies
    float parched = vWarm * smoothstep(30., 75., dist) * (1. - steep) * (.45 + .55 * slant) * step(.0001, vStone.a);
    if (parched > .01) {
      float bush = smoothstep(.66, .8, texture2D(uGNoise, P / 135. + .83).b * .72 + nF * .28);
      alb *= mix(vec3(1.), vec3(.55, .6, .46), bush * min(1., parched));
    }
    // green and tawny hills are never one colour either: heather and bracken in broad stands, and the dark
    // dots of tussocks and low bushes over them
    float grown = (w[0] * .5 + w[1] + w[2] * .8 + w[3] * .6) * (1. - vWarm) * (1. - steep);
    if (grown > .01) {
      float stand = smoothstep(.52, .62, texture2D(uGNoise, P / 180. + .47).g * .6 + nF * .15 + nA.b * .25);
      alb *= mix(vec3(1.), vec3(.74, .62, .56), stand * grown * .75 * smoothstep(8., 40., dist));
      float clod = smoothstep(.6, .74, texture2D(uGNoise, P / 96. + .27).r * .65 + nF * .35);
      alb *= mix(vec3(1.), vec3(.55, .62, .5), clod * grown * smoothstep(40., 110., dist));
    }
    // tussocks and hollows, still read where the single plants are too far off to draw
    float tuft = texture2D(uGNoise, P / 90. + .19).b - .5;
    alb *= 1. + tuft * plants * .55 * smoothstep(14., 45., dist);
    // turf grows in clumps: fresh and tired patches a few steps across, with shade between the tufts
    float turf = (w[0] + w[1] * .7) * (1. - smoothstep(60., 200., dist)) * (1. - steep);
    if (turf > .05) {
      float clump = texture2D(uGNoise, P / 24. + .71).r;
      alb *= 1. + (smoothstep(.32, .68, clump) - .5) * .5 * turf;
      alb *= mix(vec3(1.), vec3(1.3, 1.14, .72), smoothstep(.56, .7, texture2D(uGNoise, P / 60. + .05).g * .6 + nF * .4) * turf * .8);
    }
    // open sand is not one sheet: darker pans of gravel, and pale streaks that the wind has laid down
    float flats = w[6] * smoothstep(.9, .98, N.y);
    if (flats > .05) {
      float pan = smoothstep(.52, .66, texture2D(uGNoise, P / 70. + .91).r * .7 + nF * .3);
      alb *= mix(vec3(1.), vec3(.72, .68, .66), pan * flats);
      float drift = smoothstep(.45, .72, texture2D(uGNoise, vec2(P.x / 16., P.y / 140.) + .33).g);
      alb *= mix(vec3(1.), vec3(1.2, 1.15, 1.06), drift * flats * .75);
    }
    // canyon walls keep their beds
    alb *= 1. + .2 * vWarm * steep * sin(vWY * .83 + nB.r * 3.) * sin(vWY * .29 + 1.3);
    // a distant slope still has grain
    float far = smoothstep(90., 260., dist);
    alb *= 1. + far * ((texture2D(uGNoise, vec2(P.x + vWY * 2., P.y) / 90.).r - .5) * .5 + (texture2D(uGNoise, vec2(P.x, P.y + vWY * 3.) / 30.).g - .5) * .3);

    diffuseColor.rgb *= clamp(alb, 0., .9);
    gNormalW = normalize(N + dn * (1. - smoothstep(120., 420., dist) * .7));
  }
`;

export function groundMaterial() {
  if (!uniforms.uGC.value) {
    uniforms.uGC.value = blank(FILES.map(([n]) => means[n].map(toByte)), true);
    uniforms.uGN.value = blank(FILES.map(() => [128, 128, 128]), false);
    uniforms.uGNoise.value = noiseTexture();
    loadGround();
  }
  const m = new THREE.MeshStandardMaterial({ roughness: 0.95 });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>\n${VERT_PARS}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vW0 = aW0; vW1 = aW1; vW2 = aW2; vGnd = aGnd; vStone = aStone; vTint = aTint; vWarm = aWarm;
        vWY = (modelMatrix * vec4(transformed, 1.)).y;
        vWN = mat3(modelMatrix) * objectNormal;`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\n${FRAG_PARS}`)
      .replace('#include <map_fragment>', FRAG_MAIN)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gRough;')
      .replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(gNormalW, 0.)).xyz);');
  };
  m.customProgramCacheKey = () => 'ground-scans-1';
  return m;
}
