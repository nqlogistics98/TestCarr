// The road and the ground right beside it: asphalt with its wear and markings, gravel shoulders and grass
// fringe in the country; gutters, kerbs and paving in town; road studs, pebbles and litter.
//
// Everything is laid out in metres from the road itself (x across, s along), so lines stay crisp at any
// distance and nothing repeats in step with a texture tile. Shared periods divide 20 480 m.
import * as THREE from 'three';
import { roadX, roadY, groundY, biomeAt, hash, ROAD_HALF } from './road.js';
import { region } from './regions.js';
import { bayEdge, bayBreaks } from './parking.js';
import { noiseTexture, wearTexture, ironTexture } from './textures.js';

import asphaltD from '../assets/road/asphalt_d.jpg';
import asphaltN from '../assets/road/asphalt_n.jpg';
import gravelD from '../assets/road/gravel_d.jpg';
import gravelN from '../assets/road/gravel_n.jpg';
import concreteD from '../assets/road/concrete_d.jpg';

const ROWS = 20; // rows per chunk, matching the ground mesh in world.js
const clamp01 = (t) => Math.min(1, Math.max(0, t));
const smooth = (t) => t * t * (3 - 2 * t);
const wrap = (v, m) => ((v % m) + m) % m;

/* ---------- what other modules need to know ---------- */
export const KERB_D = 7; // the kerb face, metres from the centre line
export const PAVEMENT_Y = 0.075; // pavement height above roadY(s) where the city is fully built
export const PAVEMENT_D = 26; // the paving reaches this far out
// How much of the kerb and paving has risen at s (0 = open country, 1 = town).
export const cityBlend = (s) => smooth(clamp01((biomeAt(s)[1] - 0.34) / 0.32));
// Add this to heights that are given relative to roadY(s), so town furniture stands on the paving.
export const lift = (s) => cityBlend(s) * 0.3;
// Height of whatever one walks on beside the road (paving in town, the verge elsewhere), for |d| > 7.
export function walkY(s, d) {
  const c = cityBlend(s), a = Math.abs(d);
  return a >= 7.25 && a <= PAVEMENT_D && c > 0.5 ? roadY(s) - 0.27 + 0.345 * c : groundY(s, d);
}
// Pedestrian crossings: centres at 90 m and 250 m of every 320 m, only in town.
export function crossingsBetween(s0, s1) {
  const list = [];
  for (let base = Math.floor(s0 / 320) * 320; base < s1; base += 320) {
    for (const off of [90, 250]) {
      const s = base + off;
      if (s >= s0 && s < s1 && biomeAt(s)[1] > 0.5) list.push(s);
    }
  }
  return list;
}
const nearestCrossing = (s) => {
  const base = Math.floor(s / 320) * 320, m = s - base;
  return base + (Math.abs(m - 250) < Math.abs(m - 90) ? 250 : 90);
};

/* ---------- conventions and local colour, per region (linear RGB) ---------- */
const v = (...a) => (a.length === 2 ? new THREE.Vector2(...a) : new THREE.Vector3(...a));
const PROFILE = {
  usa: {
    style: 0, asphalt: v(0.098, 0.092, 0.084), grain: 0.8, lane: v(12.8, 3.2), laneW: 0.12, edge: v(1, 1), bar: v(1.2, 0.6),
    centre: v(0.6, 0.34, 0.025), rumble: 1,
    gravel: [v(0.27, 0.21, 0.135), v(0.17, 0.165, 0.155), v(0.33, 0.15, 0.072)],
    soil: [v(0.2, 0.145, 0.082), v(0.11, 0.09, 0.06), v(0.31, 0.125, 0.052)],
    grass: [v(0.15, 0.15, 0.052), v(0.07, 0.11, 0.028), v(0.23, 0.16, 0.062)],
    grassAmt: v(0.45, 0.5, 0.22),
    dust: [v(0.33, 0.25, 0.155), v(0.11, 0.1, 0.085), v(0.34, 0.145, 0.066)], drift: v(1, 0, 0.55),
    litterA: [v(0.4, 0.3, 0.18), v(0.24, 0.13, 0.035), v(0.3, 0.13, 0.06)],
    litterB: [v(0.23, 0.17, 0.1), v(0.12, 0.05, 0.015), v(0.12, 0.055, 0.03)],
    litter: [v(0.022, 0.06), v(0.036, 0.11), v(0.028, 0.1)],
    gutter: 0, slab: [1.6, 1.6, 0, 0.012], slabColor: v(0.23, 0.215, 0.19), slabColor2: v(0.23, 0.215, 0.19),
    kerbLen: 3.2, kerbColor: v(0.29, 0.27, 0.235), gutterColor: v(0.2, 0.185, 0.16), drain: 32, painted: 1,
    stud: [{ x: 0, every: 12.8, phase: 1.6, color: v(0.95, 0.62, 0.06) },
      { x: -3.5, every: 12.8, phase: 8, color: v(0.82, 0.84, 0.86) }, { x: 3.5, every: 12.8, phase: 8, color: v(0.82, 0.84, 0.86) }],
    pebble: [[0.36, 0.27, 0.17], [0.2, 0.19, 0.17], [0.34, 0.14, 0.07]], tuft: [0x94904a, 0x667432, 0xa98c4a], tufts: [160, 0, 90],
  },
  europe: {
    style: 1, asphalt: v(0.083, 0.082, 0.08), grain: 1, lane: v(12.8, 3.2), laneW: 0.12, edge: v(6.4, 3), bar: v(1, 0.5),
    centre: v(0.6, 0.59, 0.55), rumble: 0,
    gravel: [v(0.26, 0.23, 0.17), v(0.19, 0.18, 0.17), v(0.2, 0.19, 0.17)],
    soil: [v(0.17, 0.125, 0.072), v(0.09, 0.078, 0.052), v(0.095, 0.082, 0.05)],
    grass: [v(0.12, 0.125, 0.04), v(0.08, 0.095, 0.03), v(0.095, 0.11, 0.028)],
    grassAmt: v(0.55, 0.4, 0.95),
    dust: [v(0.27, 0.23, 0.16), v(0.11, 0.1, 0.082), v(0.12, 0.11, 0.075)], drift: v(0.55, 0, 0),
    litterA: [v(0.36, 0.27, 0.16), v(0.34, 0.19, 0.025), v(0.3, 0.2, 0.025)],
    litterB: [v(0.2, 0.15, 0.08), v(0.16, 0.06, 0.012), v(0.14, 0.065, 0.015)],
    litter: [v(0.025, 0.05), v(0.04, 0.2), v(0.036, 0.14)],
    gutter: 1, slab: [0.6, 0.8, 0.5, 0.008], slabColor: v(0.2, 0.185, 0.165), slabColor2: v(0.23, 0.2, 0.17),
    kerbLen: 0.8, kerbColor: v(0.2, 0.19, 0.18), gutterColor: v(0.13, 0.125, 0.12), drain: 16, painted: 0,
    stud: [{ x: -6.69, every: 12.8, phase: 4.8, color: v(0.82, 0.84, 0.86) }, { x: 6.69, every: 12.8, phase: 4.8, color: v(0.82, 0.84, 0.86) },
      { x: 0, every: 12.8, phase: 1.6, color: v(0.82, 0.84, 0.86) }],
    pebble: [[0.34, 0.27, 0.18], [0.22, 0.21, 0.19], [0.23, 0.22, 0.2]], tuft: [0x86903e, 0x667432, 0x77852e], tufts: [150, 0, 300],
  },
  japan: {
    style: 2, asphalt: v(0.072, 0.072, 0.074), grain: 0.9, lane: v(10, 5), laneW: 0.15, edge: v(1, 1), bar: v(0.9, 0.45),
    centre: v(0.66, 0.29, 0.018), rumble: 0,
    gravel: [v(0.17, 0.155, 0.125), v(0.15, 0.147, 0.14), v(0.155, 0.148, 0.132)],
    soil: [v(0.11, 0.09, 0.058), v(0.085, 0.072, 0.05), v(0.08, 0.066, 0.042)],
    grass: [v(0.085, 0.1, 0.035), v(0.07, 0.085, 0.028), v(0.08, 0.098, 0.026)],
    grassAmt: v(0.75, 0.4, 1),
    dust: [v(0.21, 0.18, 0.13), v(0.09, 0.085, 0.075), v(0.1, 0.09, 0.065)], drift: v(0.5, 0, 0),
    litterA: [v(0.3, 0.24, 0.16), v(0.85, 0.5, 0.56), v(0.85, 0.48, 0.55)],
    litterB: [v(0.18, 0.14, 0.09), v(0.72, 0.3, 0.4), v(0.75, 0.32, 0.42)],
    litter: [v(0.022, 0.04), v(0.015, 0.34), v(0.016, 0.5)],
    gutter: 2, slab: [0.4, 0.4, 0, 0.006], slabColor: v(0.22, 0.205, 0.185), slabColor2: v(0.17, 0.12, 0.095),
    kerbLen: 0.64, kerbColor: v(0.33, 0.32, 0.29), gutterColor: v(0.24, 0.23, 0.21), drain: 8, painted: 0,
    stud: [{ x: 0, every: 10, phase: 5, color: v(0.95, 0.66, 0.1) }],
    pebble: [[0.24, 0.21, 0.16], [0.2, 0.19, 0.17], [0.2, 0.19, 0.16]], tuft: [0x6e8232, 0x5c6c2c, 0x6a7c2c], tufts: [190, 0, 300],
  },
  iceland: {
    style: 3, asphalt: v(0.066, 0.067, 0.071), grain: 1.55, lane: v(12.8, 3.2), laneW: 0.12, edge: v(1, 1), bar: v(1, 0.5),
    centre: v(0.6, 0.6, 0.57), rumble: 0,
    gravel: [v(0.036, 0.036, 0.04), v(0.13, 0.128, 0.122), v(0.085, 0.077, 0.066)],
    soil: [v(0.05, 0.042, 0.028), v(0.085, 0.072, 0.046), v(0.075, 0.062, 0.032)],
    grass: [v(0.13, 0.105, 0.032), v(0.1, 0.11, 0.036), v(0.12, 0.105, 0.03)],
    grassAmt: v(0.45, 0.35, 0.55),
    dust: [v(0.022, 0.022, 0.025), v(0.075, 0.072, 0.066), v(0.07, 0.058, 0.044)], drift: v(1, 0, 0.3),
    litterA: [v(0.03, 0.03, 0.034), v(0.2, 0.12, 0.022), v(0.12, 0.1, 0.075)],
    litterB: [v(0.1, 0.1, 0.11), v(0.1, 0.055, 0.015), v(0.04, 0.038, 0.036)],
    litter: [v(0.02, 0.14), v(0.026, 0.05), v(0.022, 0.14)],
    gutter: 3, slab: [0.4, 0.4, 0.5, 0.007], slabColor: v(0.2, 0.198, 0.192), slabColor2: v(0.155, 0.155, 0.158),
    kerbLen: 1.6, kerbColor: v(0.24, 0.237, 0.228), gutterColor: v(0.17, 0.168, 0.162), drain: 32, painted: 0,
    stud: [{ x: 0, every: 25.6, phase: 9.6, color: v(0.82, 0.84, 0.86) }],
    pebble: [[0.045, 0.045, 0.05], [0.14, 0.138, 0.13], [0.12, 0.108, 0.09]], tuft: [0xb09c50, 0x7a8438, 0xae9244], tufts: [80, 0, 190],
  },
};

/* ---------- uniforms shared by the three surface materials ---------- */
const shared = {
  uNight: { value: 0 }, uTime: { value: 0 },
  uStyle: { value: 0 }, uHand: { value: 1 }, uAsphalt: { value: v(0.08, 0.08, 0.08) }, uGrain: { value: 1 },
  uLane: { value: v(12.8, 3.2) }, uLaneW: { value: 0.12 }, uEdge: { value: v(1, 1) }, uBar: { value: v(1, 0.5) },
  uCentre: { value: v(0.6, 0.34, 0.03) }, uRumble: { value: 0 },
  uGravel: { value: [v(0, 0, 0), v(0, 0, 0), v(0, 0, 0)] }, uSoil: { value: [v(0, 0, 0), v(0, 0, 0), v(0, 0, 0)] },
  uGrass: { value: [v(0, 0, 0), v(0, 0, 0), v(0, 0, 0)] }, uGrassAmt: { value: v(0, 0, 0) },
  uDust: { value: [v(0, 0, 0), v(0, 0, 0), v(0, 0, 0)] }, uDrift: { value: v(0, 0, 0) },
  uLitterA: { value: [v(0, 0, 0), v(0, 0, 0), v(0, 0, 0)] }, uLitterB: { value: [v(0, 0, 0), v(0, 0, 0), v(0, 0, 0)] },
  uLitter: { value: [v(0, 0), v(0, 0), v(0, 0)] },
  uGutter: { value: 0 }, uSlab: { value: new THREE.Vector4() }, uSlabColor: { value: v(0, 0, 0) }, uSlabColor2: { value: v(0, 0, 0) },
  uKerbLen: { value: 1 }, uKerbColor: { value: v(0, 0, 0) }, uGutterColor: { value: v(0, 0, 0) }, uDrain: { value: 16 }, uPainted: { value: 0 },
};

function applyProfile(id) {
  const p = PROFILE[id];
  shared.uStyle.value = p.style;
  shared.uHand.value = region().leftHand ? -1 : 1;
  for (const [u, key] of [['uAsphalt', 'asphalt'], ['uLane', 'lane'], ['uEdge', 'edge'], ['uBar', 'bar'], ['uCentre', 'centre'],
    ['uGrassAmt', 'grassAmt'], ['uDrift', 'drift'], ['uSlabColor', 'slabColor'], ['uSlabColor2', 'slabColor2'],
    ['uKerbColor', 'kerbColor'], ['uGutterColor', 'gutterColor']]) shared[u].value.copy(p[key]);
  for (const [u, key] of [['uGravel', 'gravel'], ['uSoil', 'soil'], ['uGrass', 'grass'], ['uDust', 'dust'],
    ['uLitterA', 'litterA'], ['uLitterB', 'litterB'], ['uLitter', 'litter']]) shared[u].value.forEach((t, i) => t.copy(p[key][i]));
  for (const [u, key] of [['uGrain', 'grain'], ['uLaneW', 'laneW'], ['uRumble', 'rumble'], ['uGutter', 'gutter'],
    ['uKerbLen', 'kerbLen'], ['uDrain', 'drain'], ['uPainted', 'painted']]) shared[u].value = p[key];
  shared.uSlab.value.set(...p.slab);
  return p;
}

/* ---------- shader pieces ---------- */
const VERT_PARS = /* glsl */`
  attribute vec2 aRs; attribute float aBase; attribute vec3 aBiome; attribute vec2 aFlags;
  varying vec2 vRs; varying float vBase; varying vec3 vBiome; varying vec2 vFlags;
`;
const VERT_MAIN = /* glsl */`
  vRs = aRs; vBase = aBase; vBiome = aBiome; vFlags = aFlags;
`;

const COMMON = /* glsl */`
  uniform sampler2D tNoise;
  uniform float uNight, uStyle, uHand, uGutter;
  uniform vec3 uGravel[3], uSoil[3], uGrass[3], uDust[3], uLitterA[3], uLitterB[3];
  uniform vec2 uLitter[3];
  uniform vec3 uDrift, uGrassAmt;
  varying vec2 vRs; varying float vBase; varying vec3 vBiome; varying vec2 vFlags;
  vec3 gTilt = vec3(0.), gGlow = vec3(0.);
  float gRough = .9, gMetal = 0.;

  float rsHash(vec2 p){ p = fract(p * vec2(.1031, .1137)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
  vec2 rsHash2(vec2 p){ return vec2(rsHash(p), rsHash(p + 17.31)); }
  // how much of a pixel of width fw at x lies inside a stripe of width w centred on c
  float rsStripe(float x, float c, float w, float fw){
    return clamp((min(x + fw * .5, c + w * .5) - max(x - fw * .5, c - w * .5)) / fw, 0., 1.);
  }
  float rsPulseSum(float t, float period, float paint){ float n = floor(t / period); return n * paint + min(t - n * period, paint); }
  // coverage of dashes: the first 'paint' metres of every 'period'
  float rsDash(float m, float period, float paint, float fw){
    return clamp((rsPulseSum(m + fw * .5, period, paint) - rsPulseSum(m - fw * .5, period, paint)) / fw, 0., 1.);
  }
  float rsFill(float sd, float fw){ return clamp(.5 - sd / fw, 0., 1.); }
  vec3 rsMix3(vec3 v[3], vec3 w){ return v[0] * w.x + v[1] * w.y + v[2] * w.z; }

  // two shifted copies of a scan, blended through slow noise, never line up into a visible grid
  struct RsShift { vec2 a, b; float k; };
  RsShift rsShift(vec2 where){
    float n = textureLod(tNoise, where * .041, 0.).r * 9.;
    float i = floor(n);
    return RsShift(fract(sin(vec2(3.1, 7.7) * i) * 9.7), fract(sin(vec2(3.1, 7.7) * (i + 1.)) * 9.7), smoothstep(.3, .7, n - i));
  }
  vec4 rsScan(sampler2D t, vec2 uv, RsShift o, vec2 dx, vec2 dy){
    return mix(textureGrad(t, uv + o.a, dx, dy), textureGrad(t, uv + o.b, dx, dy), o.k);
  }

  // small leaves, petals or stones: at most one in each cell, drawn as a pointed oval
  float rsLitter(vec2 p, float cell, float size, float density, float fw, out float tone){
    vec2 id = floor(p / cell);
    float h = rsHash(id + 3.1);
    tone = fract(h * 37.7);
    if (rsHash(id + 41.7) > density || fw > cell) return 0.;
    vec2 c = (id + .34 + .32 * rsHash2(id)) * cell;
    float a = rsHash(id + 9.7) * 6.283, co = cos(a), si = sin(a);
    vec2 q = mat2(co, -si, si, co) * (p - c);
    float s = size * (.6 + .65 * h);
    float d = (pow(abs(q.x) / s, 1.55) + pow(abs(q.y) / (s * .56), 1.55) - 1.) * s * .42;
    return rsFill(d, fw) * (1. - smoothstep(cell * .5, cell, fw));
  }

  // litter gathers where 'amount' is high; colours follow the scenery
  void rsStrew(inout vec3 col, float x, float amount, float fw){
    if (amount <= 0.) return;
    vec2 p = vec2(x, mod(vBase, 163.84) + vRs.y);
    vec2 style = uLitter[0] * vBiome.x + uLitter[1] * vBiome.y + uLitter[2] * vBiome.z;
    float tone, tone2;
    // drifts, not an even sprinkle
    float drift = smoothstep(.38, .72, textureLod(tNoise, vec2(x * .31, (vBase + vRs.y) * .025), 0.).g);
    float dens = style.y * amount * (.25 + 1.5 * drift);
    float m = rsLitter(p, .16, style.x, dens, fw, tone);
    float m2 = rsLitter(p + vec2(.073, .051), .11, style.x * .7, dens * .8, fw, tone2);
    vec3 a = rsMix3(uLitterA, vBiome), b = rsMix3(uLitterB, vBiome);
    col = mix(col, mix(a, b, tone) * (.75 + .5 * tone2), m);
    col = mix(col, mix(a, b, tone2) * (.7 + .5 * tone), m2 * (1. - m));
  }

  // crushed stone of the shoulders; shared by road edge and verge so the two join invisibly
  uniform sampler2D tGravel, tGravelN;
  vec3 rsGravel(float x, vec2 dx, vec2 dy, out vec2 slope){
    vec2 uv = vec2(x, mod(vBase, 409.6) + vRs.y) / 1.6;
    RsShift o = rsShift(vec2(x, vBase + vRs.y) / 1.6);
    vec3 c = rsScan(tGravel, uv, o, dx / 1.6, dy / 1.6).rgb;
    slope = (rsScan(tGravelN, uv, o, dx / 1.6, dy / 1.6).xy * 2. - 1.);
    float lum = dot(c, vec3(.3, .6, .1)) / .39;
    return rsMix3(uGravel, vBiome) * (lum * lum * .45 + lum * .55);
  }
`;

const ROAD_PARS = /* glsl */`
  uniform sampler2D tAsphaltN, tWear, tIron;
  uniform float uLaneW, uRumble, uGrain;
  uniform vec3 uAsphalt, uCentre;
  uniform vec2 uLane, uEdge, uBar;

  float rsArrow(vec2 q, float turn, float side){
    // q.x to the driver's right, q.y ahead
    float d = max(abs(q.x) - .085, max(-2. - q.y, q.y - .55));
    d = min(d, max(max(.55 - q.y, q.y - 2.), (abs(q.x) - .36 * (2. - q.y) / 1.45)));
    if (turn > .5) {
      float a = q.x * side;
      d = min(d, max(abs(q.y + .45) - .085, max(-a, a - .42)));
      d = min(d, max(max(.42 - a, a - 1.02), abs(q.y + .45) - .38 * (1.02 - a) / .6));
    }
    return d;
  }
`;

const ROAD_MAIN = /* glsl */`
  float x = vRs.x, sl = vRs.y, z = vBase + vRs.y, ax = abs(x);
  float city = vBiome.y, town = vFlags.x;
  float fwx = max(fwidth(x), 2e-4), fwz = max(fwidth(sl), 2e-4), fw = max(fwx, fwz);
  vec2 ddx = dFdx(vec2(x, sl)), ddy = dFdy(vec2(x, sl));
  float lane = clamp(floor((x + 7.) / 3.5), 0., 3.), lc = lane * 3.5 - 5.25;
  float dist = length(vViewPosition);

  // ---- the asphalt itself
  vec2 auv = vec2(x, mod(vBase, 655.36) + sl) / 2.56, where = vec2(x, z) / 2.56;
  RsShift shift = rsShift(where);
  vec3 scan = rsScan(map, auv, shift, ddx / 2.56, ddy / 2.56).rgb;
  vec2 nm = rsScan(tAsphaltN, auv, shift, ddx / 2.56, ddy / 2.56).xy * 2. - 1.;
  float grainLum = dot(scan, vec3(.3, .6, .1)) / .047;
  // chip seal shows larger stones: a second, finer-scaled look at the same scan
  if (uGrain > 1.2) grainLum = grainLum * .65 + dot(textureGrad(map, auv * 2.37 + .31, ddx * .926, ddy * .926).rgb, vec3(.3, .6, .1)) / .047 * .35;
  grainLum = mix(1., grainLum, uGrain);

  vec4 n1 = texture2D(tNoise, vec2(x * .045, z * .0078125));
  vec4 n2 = texture2D(tNoise, vec2(x * .23, z * .0625));
  vec4 n3 = texture2D(tNoise, vec2(x * .9, z * .21875));
  float stretch = mod(floor(z / 160.), 128.);
  float laneTone = 1. + (rsHash(vec2(lane * 7. + 1., stretch)) - .5) * .22;
  float td = abs(abs(x - lc) - .85);
  float track = (1. - smoothstep(.1, .55, td)) * clamp(.25 + n1.g * 1.3, 0., 1.);

  vec3 col = uAsphalt * mix(vec3(1.), scan / max(dot(scan, vec3(.3, .6, .1)), 1e-3), .35) * grainLum;
  col *= (.72 + n1.r * .36 + n2.g * .2) * laneTone;
  float rough = clamp(.97 - grainLum * .07, .8, .97);
  float bump = 1.1 * uGrain;

  // polished, darker wheel tracks and the drip line between them
  col *= 1. - track * .2;
  rough -= track * .13;
  bump *= 1. - track * .35;
  float drip = (1. - smoothstep(.05, .6, abs(x - lc))) * smoothstep(.35, .85, n2.r);
  col *= 1. - drip * .22;

  // ---- history: repairs, stains, sealed cracks (64 m map, mirrored differently each time)
  float zm = mod(vBase, 512.) + sl, seg = mod(floor(zm / 64.), 8.);
  vec2 flip = step(.5, vec2(rsHash(vec2(seg + 2., 1.7)), rsHash(vec2(seg + 5., 9.3))));
  vec2 wuv = vec2(x / 14. + .5, fract(zm / 64.));
  wuv = mix(wuv, 1. - wuv, flip);
  vec2 wdx = vec2(ddx.x / 14., ddx.y / 64.), wdy = vec2(ddy.x / 14., ddy.y / 64.);
  vec4 wear = textureGrad(tWear, wuv, wdx, wdy);
  vec4 wear2 = textureGrad(tWear, vec2(.5 - x / 14., (mod(vBase, 40.) + sl) / 40. + .37), wdx, wdy * 1.6);
  float patchTone = wear.g - .5;
  float patched = smoothstep(.03, .09, abs(patchTone));
  col *= 1. + patchTone * (patchTone < 0. ? 1.35 : .75);
  bump *= 1. - patched * .35;
  rough -= patched * step(patchTone, 0.) * .05;
  float stain = wear.b;
  col *= 1. - stain * .55;
  rough -= stain * .2;

  float wig = (texture2D(tNoise, vec2(z * .0140625, .37)).b - .5) * .09;
  // a paving seam opens for a stretch and then closes up again: never one ruled line to the horizon
  wig += (n2.b - .5) * .035;
  vec3 seam = smoothstep(vec3(.44), vec3(.6), vec3(texture2D(tNoise, vec2(z * .0046875, .81)).r,
    texture2D(tNoise, vec2(z * .0046875, .19)).g, texture2D(tNoise, vec2(z * .0046875, .57)).r));
  float joint = rsStripe(x, -3.72 + wig, .024, fwx) * seam.x + rsStripe(x, 3.73 - wig, .024, fwx) * seam.y + rsStripe(x, .36 + wig, .014, fwx) * seam.z;
  float zs = mod(vBase, 160.) + sl;
  joint += rsStripe(zs, 0., .035, fwz) + rsStripe(zs, 160., .035, fwz);
  // thermal cracks across the carriageway
  float zt = mod(vBase, 819.2) + sl, ct = mod(floor(zt / 25.6), 32.);
  float tpos = 4. + rsHash(vec2(ct, 8.8)) * 17. + (texture2D(tNoise, vec2(x * .037, ct * .13)).r - .5) * .8
    + (texture2D(tNoise, vec2(x * .061, ct * .29)).b - .5) * .09;
  // the poured band swells and thins along its length
  float cross_ = step(.45, rsHash(vec2(ct, 2.2))) * rsStripe(mod(zt, 25.6), tpos, .028 + rsHash(vec2(ct, 4.)) * .024 + n3.g * .035, fwz) * .9
    * step(x, -7. + 14. * step(.3, rsHash(vec2(ct, 5.))) + 7.);

  float tar = max(smoothstep(.5, .82, wear.r), smoothstep(.66, .9, wear2.r));
  tar = max(tar, cross_);
  float hair = max(smoothstep(.08, .42, wear.r), smoothstep(.1, .42, wear2.r) * .75) * (1. - tar);
  col *= 1. - min(joint, 1.) * .36;
  col *= 1. - hair * .46;

  // ---- paint
  float crossM = mod(mod(vBase, 320.) + sl, 320.);
  float dz = crossM - 90.;
  if (abs(crossM - 250.) < abs(dz)) dz = crossM - 250.;
  float dir = x * uHand > 0. ? 1. : -1.; // +1 where traffic runs toward rising s
  float ahead = dz * dir; // negative before the crossing, for that driver
  float clear = 1. - town * rsStripe(dz, 0., 8.2, fwz);
  float approach = town * step(-26., ahead) * step(ahead, -3.6);
  float studio = step(.5, city);

  float centre = 0.;
  if (uStyle < .5) centre = rsStripe(x, -.15, .115, fwx) + rsStripe(x, .15, .115, fwx);
  else if (uStyle < 1.5) centre = rsStripe(x, -.135, .105, fwx) + rsStripe(x, .135, .105, fwx);
  else if (uStyle < 2.5) centre = rsStripe(x, 0., .16, fwx);
  else centre = rsStripe(x, -.12, .1, fwx) + rsStripe(x, .12, .1, fwx);
  centre = min(centre, 1.) * clear;

  float laneDash = max(rsDash(mod(vBase, uLane.x) + sl, uLane.x, uLane.y, fwz), approach);
  float white = (rsStripe(x, -3.5, uLaneW, fwx) + rsStripe(x, 3.5, uLaneW, fwx)) * laneDash * clear;
  float edgeAt = 6.48 - .26 * city;
  float edgeDash = uEdge.x > 1.5 && studio < .5 ? rsDash(mod(vBase, uEdge.x) + sl, uEdge.x, uEdge.y, fwz) : 1.;
  white += rsStripe(ax, edgeAt, .15, fwx) * edgeDash * clear;

  if (town > .5) {
    // zebra, stop lines, lane arrows and (Japan) the diamonds that warn of a crossing
    float bars = rsStripe(dz, 0., 4., fwz) * rsDash(x + 70. - uBar.y * .5, uBar.x, uBar.y, fwx) * rsFill(ax - (edgeAt - .1), fwx);
    white += bars;
    white += rsStripe(ahead, -3.4, .42, fwz) * rsStripe(ax, 3.35, 6., fwx);
    float right = (x - lc) * dir;
    float outer = step(3.5, abs(lc));
    if (ahead > -17. && ahead < -9.) white += rsFill(rsArrow(vec2(right, ahead + 13.), outer, uHand), fw);
    if (uStyle > 1.5 && uStyle < 2.5) {
      for (int i = 0; i < 2; i++) {
        float b = ahead + 30. + float(i) * 14.;
        if (abs(b) < 2.6) white += rsFill(abs((abs(right) / .75 + abs(b) / 2.3 - 1.) * .68) - .085, fw);
      }
    }
  }
  white = min(white, 1.);

  // paint thins as a whole and then lets the stone tips through, most where tyres cross it
  float worn = clamp((n2.r * .55 + n3.g * .45 - .48) * 2. + track * .4 + studio * .05, 0., 1.);
  float speck = texture2D(tNoise, vec2(x * 3.7, (mod(vBase, 512.) + sl) * 1.25)).b;
  float tips = (grainLum - 1.) * .68 + (speck - .5) * .76;
  float chip = smoothstep(-.12, .2, tips - (.5 - worn * .66));
  float keepPaint = 1. - chip * .8 - worn * .24;
  keepPaint = mix(.92 - worn * .42, keepPaint, 1. - smoothstep(.02, .09, fw));
  float paintW = white * keepPaint, paintC = centre * keepPaint;
  float dirty = .8 + n3.r * .3 + n2.a * .06 - .03 - stain * .3 - track * .12;
  col = mix(col, vec3(.6, .59, .545) * dirty, paintW * .96);
  col = mix(col, uCentre * dirty, paintC * .96);
  float paint = max(paintW, paintC);
  rough = mix(rough, .55, paint);
  bump *= 1. - paint * .55;
  gGlow += (vec3(.6, .59, .545) * paintW + uCentre * paintC) * uNight * .05 * exp(-dist / 55.);

  // cracks run through the paint as well; hot tar lies on top of everything
  col *= 1. - hair * paint * .4;
  col = mix(col, vec3(.017, .016, .016) * (.75 + speck * .5), tar * .86);
  rough = mix(rough, .68, tar);
  bump *= 1. - tar * .6;

  // ---- rumble strips beside the edge line of American country roads
  float rum = uRumble * (1. - studio) * rsStripe(ax, 6.8, .26, fwx);
  if (rum > 0.) {
    float rz = mod(vBase, 409.6) + sl;
    float groove = rsDash(rz, .32, .15, fwz);
    col *= 1. - rum * groove * .38;
    nm.y += rum * (rsDash(rz, .32, .05, fwz) - rsDash(rz + .22, .32, .05, fwz)) * 1.4 * (1. - smoothstep(.05, .2, fwz));
  }

  // ---- ironwork: manhole covers and little valve lids
  float zmh = mod(vBase, 512.) + sl, cm = mod(floor(zmh / 32.), 16.);
  if (rsHash(vec2(cm, 6.6)) < mix(.14, .85, vFlags.y)) {
    vec2 mc = vec2(floor(rsHash(vec2(cm, 4.4)) * 4.) * 3.5 - 5.25 + (rsHash(vec2(cm, 3.3)) - .5) * 1.1, 4. + rsHash(vec2(cm, 9.1)) * 24.);
    vec2 md = vec2(x, mod(zmh, 32.)) - mc;
    float mr = length(md);
    if (mr < .5) {
      const float R = .33;
      vec2 iu = md / (2. * R) + .5;
      float kind = uStyle > 1.5 && uStyle < 2.5 ? 0. : 1.;
      vec4 iron = textureGrad(tIron, vec2((clamp(iu.x, .002, .998) + kind) * .5, iu.y), ddx * vec2(.75, 1.5), ddy * vec2(.75, 1.5));
      float inside = rsFill(mr - R, fw);
      float collar = rsStripe(mr, R + .055, .1, fw);
      col = mix(col, uAsphalt * (.55 + .3 * n3.r), collar);
      col = mix(col, vec3(.052, .046, .04) * (.3 + iron.r * 1.9) + vec3(.02, .008, 0.) * step(.55, n3.g) * (1. - iron.r), inside);
      gMetal = max(gMetal, inside * .55);
      rough = mix(rough, .62 - iron.r * .3, inside);
      nm = mix(nm, (iron.gb * 2. - 1.) * 1.4, inside);
      bump = mix(bump, 1., inside);
    }
  }
  if (town > .5) {
    float zv = mod(vBase, 409.6) + sl, cv = mod(floor(zv / 12.8), 32.);
    vec2 vc = vec2((rsHash(vec2(cv, 14.)) - .5) * 11., 2. + rsHash(vec2(cv, 15.)) * 9.);
    vec2 q = abs(vec2(x, mod(zv, 12.8)) - vc);
    float lid = rsFill(max(q.x, q.y) - .11, fw) * step(rsHash(vec2(cv, 16.)), .55);
    float rimm = lid * (1. - rsFill(max(q.x, q.y) - .082, fw));
    col = mix(col, vec3(.045, .042, .038) * (1. + rimm * 1.4 + n3.b * .5), lid);
    gMetal = max(gMetal, lid * .55);
    rough = mix(rough, .48, lid);
  }

  // ---- the edges: dust, blown sand, broken asphalt going over into the gravel shoulder
  col *= 1. - studio * smoothstep(5.9, 6.6, ax) * (.18 + n2.g * .25); // grime by the gutter
  if (ax > 4.4) {
    float dust = smoothstep(4.9, 6.9, ax) * smoothstep(.25, .8, n2.g + (n3.b - .5) * .4) * (1. - studio * .7);
    col = mix(col, rsMix3(uDust, vBiome), dust * .5);
    float blown = dot(uDrift, vBiome);
    if (blown > .01) {
      float sandy = blown * smoothstep(.56, .74, textureLod(tNoise, vec2(x * .37, z * .03125), 0.).r + (n3.a - .5) * .16
        + smoothstep(5.2, 6.9, ax) * .26 - .14) * smoothstep(4.4, 6.6, ax) * (x < 0. ? 1. : .35);
      col = mix(col, rsMix3(uDust, vBiome) * (.75 + speck * .5), sandy * .85);
      rough = mix(rough, .98, sandy);
      bump *= 1. - sandy * .6;
    }
  }
  float open = 1. - smoothstep(.05, .45, city);
  if (ax > 5.8 && open > 0.) {
    float rag = (textureLod(tNoise, vec2(z * .109375, .21 + step(0., x) * .47), 0.).b - .5) * .34
      + (textureLod(tNoise, vec2(z * .703125, .73 + step(0., x) * .11), 0.).b - .5) * .12;
    float over = 7. - ax - .2 - rag;
    float shoulder = rsFill(over, max(fwx, .012)) * open;
    col *= 1. - rsStripe(over, .035, .06, fw) * open * .45; // the lip of the asphalt
    if (over < .65) {
      vec2 gslope;
      vec3 stones = rsGravel(x, ddx, ddy, gslope);
      // loose chippings spilt onto the tarmac
      float spill = smoothstep(.62, .86, speck + (1. - smoothstep(0., .6, over)) * .3) * step(0., over) * (1. - smoothstep(0., .6, over)) * open;
      col = mix(col, stones, max(shoulder, spill));
      rough = mix(rough, .97, shoulder);
      nm = mix(nm, gslope * 1.3, shoulder);
      bump = mix(bump, 1., shoulder);
    }
  }

  if (ax > 5.) rsStrew(col, x, smoothstep(5.1, 6.9, ax) * (1. - studio * .5), fw);

  diffuseColor.rgb = col;
  gRough = rough;
  gTilt = vec3(nm.x, 0., -nm.y) * bump * .75 * (1. - smoothstep(30., 90., dist));
`;

const VERGE_MAIN = /* glsl */`
  float x = vRs.x, z = vBase + vRs.y, ax = abs(x);
  float city = vBiome.y;
  float fwx = max(fwidth(x), 2e-4), fwz = max(fwidth(vRs.y), 2e-4), fw = max(fwx, fwz);
  vec2 ddx = dFdx(vRs), ddy = dFdy(vRs);
  float dist = length(vViewPosition);
  vec4 n2 = texture2D(tNoise, vec2(x * .17, z * .0625));
  vec4 n3 = texture2D(tNoise, vec2(x * .71, z * .25));
  float speck = texture2D(tNoise, vec2(x * 2.3, (mod(vBase, 512.) + vRs.y) * .8125)).b;

  vec2 slope;
  vec3 stones = rsGravel(x, ddx, ddy, slope);
  float gl = dot(stones, vec3(.3, .6, .1)) / max(dot(rsMix3(uGravel, vBiome), vec3(.3, .6, .1)), 1e-3);
  vec3 col = stones;
  // tyres that stray compact a darker strip into the shoulder
  col *= 1. - .22 * (1. - smoothstep(.1, .4, abs(ax - 7.55 - (n2.g - .5) * .3))) * smoothstep(.4, .7, n2.r);
  col *= .82 + n2.g * .36;

  float toSoil = smoothstep(-.3, .35, ax - 8.3 - (n2.r - .5) * 1.5 - (n3.b - .5) * .35);
  vec3 soil = rsMix3(uSoil, vBiome) * (.55 + gl * .45) * (.7 + speck * .6);
  col = mix(col, soil, toSoil);

  // low turf creeping in from the outside
  float amount = dot(uGrassAmt, vBiome);
  float turfN = n3.g * .62 + n2.b * .2 + speck * .36;
  // in clumps some metres long, never as an even band
  float clump = smoothstep(.34, .66, textureLod(tNoise, vec2(x * .061, z * .03125), 0.).g + (amount - .5) * .5);
  float turf = smoothstep(.6, .76, turfN + smoothstep(7.5, 9.4, ax) * .3 + amount * .25 - .27 + smoothstep(8.7, 9.7, ax) * .2 * amount)
    * (.3 + .7 * clump) * step(.05, amount);
  float blades = texture2D(tNoise, vec2(x * 7.3, (mod(vBase, 64.) + vRs.y) * 3.125)).a;
  vec3 green = rsMix3(uGrass, vBiome) * (.45 + blades * .7 + n3.r * .45);
  green = mix(green, green * vec3(1.55, 1.25, .75), smoothstep(.45, .75, n2.g));
  col = mix(col, green, turf);

  float rough = .97;
  slope *= 1. - toSoil * .5;

  // Japan: the covered side ditch that runs along country roads
  if (uStyle > 1.5 && uStyle < 2.5) {
    float lidZ = mod(mod(vBase, 614.4) + vRs.y, .6);
    float lid = rsStripe(ax, 7.3, .42, fwx) * (1. - smoothstep(.05, .5, city));
    if (lid > 0.) {
      float id = floor((mod(vBase, 614.4) + vRs.y) / .6);
      vec3 con = vec3(.33, .32, .29) * (.8 + .34 * rsHash(vec2(id, step(0., x)))) * (.78 + n3.b * .26 + speck * .2);
      con = mix(con, vec3(.07, .085, .035), smoothstep(.72, .9, n3.g + speck * .2) * .7); // moss
      con *= 1. - rsStripe(ax, 7.09, .02, fwx) * .5 - rsStripe(ax, 7.51, .02, fwx) * .5;
      float gap = 1. - rsStripe(lidZ, .3, .578, fwz);
      float hole = rsFill(length(vec2(ax - 7.3, (lidZ - .03) * 2.6)) - .055, fw);
      con *= 1. - max(gap, hole) * .82;
      col = mix(col, con, lid);
      slope *= 1. - lid;
      rough = mix(rough, .85, lid);
      turf *= 1. - lid;
      col = mix(col, con, lid);
    }
  }

  rsStrew(col, x, (1. - smoothstep(8.6, 9.8, ax)) * .8 + .1, fw);

  float fade = ax - 9.75 + step(2.5, uStyle) * .65 - (n2.a - .5) * .5 - (n3.r - .5) * 1.5 - (speck - .5) * .7;
  float alpha = (1. - smoothstep(-.55, .45, fade)) * (1. - smoothstep(.42, .66, city));
  if (alpha < .03) discard;
  diffuseColor.rgb = col;
  diffuseColor.a = alpha;
  gRough = rough;
  gTilt = vec3(slope.x, 0., -slope.y) * .9 * (1. - smoothstep(25., 80., dist));
`;

const PAVE_PARS = /* glsl */`
  uniform sampler2D tConcrete;
  uniform float uKerbLen, uDrain, uPainted;
  uniform vec4 uSlab;
  uniform vec3 uSlabColor, uSlabColor2, uKerbColor, uGutterColor;
  varying vec2 vKerb; // zone (0 gutter, 1 kerb face, 2 kerb top, 3 paving), height above the road
`;

const PAVE_MAIN = /* glsl */`
  float x = vRs.x, sl = vRs.y, z = vBase + vRs.y, ax = abs(x), side = step(0., x);
  float fwx = max(fwidth(x), 2e-4), fwz = max(fwidth(sl), 2e-4), fw = max(fwx, fwz);
  vec2 ddx = dFdx(vec2(ax, sl)), ddy = dFdy(vec2(ax, sl));
  float dist = length(vViewPosition);
  float zone = floor(vKerb.x + .5);
  vec4 n2 = texture2D(tNoise, vec2(x * .19, z * .0625));
  vec4 n3 = texture2D(tNoise, vec2(x * 1.3, z * .4375));
  float speck = texture2D(tNoise, vec2(x * 3.1, (mod(vBase, 512.) + sl) * 1.125)).b;
  vec3 col; float rough = .9; vec2 slope = vec2(0.);
  float zm = mod(vBase, 409.6) + sl;
  // fine concrete and stone grain, shifted per piece so that no two look alike
  #define GRAIN(uv, id) (dot(textureGrad(tConcrete, (uv) / 1.3 + rsHash2(id), ddx / 1.3, ddy / 1.3).rgb, vec3(.3, .6, .1)) / .092)

  if (zone > 2.5) {
    // ---- paving
    vec2 size = uSlab.xy;
    vec2 p = vec2(ax - 7.25, zm);
    float row = floor(p.x / size.x);
    p.y += mod(row, 2.) * uSlab.z * size.y;
    vec2 cell = vec2(row, floor(p.y / size.y));
    vec2 f = vec2(p.x - row * size.x, p.y - cell.y * size.y);
    vec2 piece = size;
    vec2 id = cell + side * 31.;
    if (uStyle > 1.5 && uStyle < 2.5) {
      // interlocking blocks laid as a basket weave
      float turn = mod(cell.x + cell.y, 2.);
      float half_ = turn < .5 ? step(.2, f.x) : step(.2, f.y);
      if (turn < .5) { f.x -= half_ * .2; piece = vec2(.2, .4); } else { f.y -= half_ * .2; piece = vec2(.4, .2); }
      id = cell * 2. + vec2(half_, side * 31.);
    }
    float h = rsHash(id + 1.3), h2 = rsHash(id + 7.9);
    vec3 base = uStyle > 1.5 && uStyle < 2.5 ? mix(uSlabColor, uSlabColor2, step(.72, h2)) : mix(uSlabColor, uSlabColor2, smoothstep(.3, .7, h2));
    col = base * (.8 + .36 * h) * mix(1., GRAIN(p, id), .75) * (.82 + .26 * n2.r) * (.9 + .2 * n3.g);
    col *= 1. + step(.95, rsHash(id + 4.4)) * .28; // a slab that was replaced
    vec2 edge = min(f, piece - f);
    float jd = min(edge.x, edge.y);
    float gap = rsFill(jd - uSlab.w * .5, fw) * min(1., uSlab.w / fw * 2.);
    float soften = 1. - smoothstep(.006, .03, fw);
    // chamfered arrises catch the light
    vec2 lean = (1. - smoothstep(uSlab.w * .5, uSlab.w * .5 + .014, edge)) * sign(piece * .5 - f);
    slope = -lean * .55 * soften;
    // each slab has settled a little differently
    slope += (rsHash2(id + 21.) - .5) * .06;
    col *= 1. - gap * .6;
    col *= 1. - (1. - smoothstep(0., .07, jd)) * .1 * soften;
    if (rsHash(id + 9.9) < .06 && piece.x > .3) {
      float line = f.x - piece.x * (.2 + .6 * rsHash(id + 2.)) - (f.y - piece.y * .5) * (rsHash(id + 3.) - .5) * 1.6 - (n3.b - .5) * .12;
      col *= 1. - rsStripe(line, 0., .006, fw) * .55;
    }
    // chewing gum, drips and the grime that collects along the kerb and the house fronts
    vec2 gc = floor(vec2(x, zm) / .45);
    float gum = rsFill(length(vec2(x, zm) - (gc + .2 + .6 * rsHash2(gc)) * .45) - .012 - rsHash(gc + 5.) * .016, fw)
      * step(rsHash(gc + 8.), .09 * (1. - smoothstep(9., 17., ax)) + .02);
    col *= 1. - gum * .5;
    col *= 1. - smoothstep(.55, .85, n3.r + (speck - .5) * .3) * .22;
    col *= 1. - (1. - smoothstep(7.27, 7.9, ax)) * (.14 + n2.g * .2) - smoothstep(14., 17., ax) * n2.b * .2;
    rough = .88 - gum * .25;
    // Japan: the yellow tactile guide way
    if (uStyle > 1.5 && uStyle < 2.5) {
      float strip = rsStripe(ax, 9.5, .3, fwx);
      if (strip > 0.) {
        float bx = ax - 9.35;
        float bar = rsDash(bx + .0185, .075, .037, fwx);
        float seam = rsStripe(mod(zm, .3), .0, .008, fwz) + rsStripe(mod(zm, .3), .3, .008, fwz);
        vec3 y = vec3(.55, .33, .022) * (.75 + .3 * speck + .2 * n3.g) * (.8 + .25 * bar) * (1. - seam * .5);
        col = mix(col, y, strip);
        slope = mix(slope, vec2((rsDash(bx + .03, .075, .012, fwx) - rsDash(bx - .006, .075, .012, fwx)) * .8, 0.) * soften, strip);
        rough = mix(rough, .6, strip);
      }
    }
    rsStrew(col, x, (1. - smoothstep(7.3, 8.6, ax)) * .7 + .06, fw);
  } else if (zone > .5) {
    // ---- kerb stones
    float len = uKerbLen;
    float id = floor(zm / len) + side * 700.;
    float h = rsHash(vec2(id, 3.));
    float up = zone < 1.5 ? vKerb.y : ax - 7.;
    col = uKerbColor * (.82 + .34 * h) * mix(1., GRAIN(vec2(up, zm), vec2(id, zone)), .8) * (.85 + .3 * n3.g);
    col = mix(col, col * (.6 + speck), step(.5, uGutter) * step(uGutter, 1.5) * .55); // granite speckle
    if (uPainted > .5) {
      float block = floor(zm / 25.6) + side * 40.;
      float pick = rsHash(vec2(block, 12.));
      vec3 coat = pick < .1 ? vec3(.3, .022, .018) : vec3(.62, .4, .02);
      float chip = smoothstep(.34, .5, n3.b + speck * .25);
      col = mix(col, coat * (.8 + .3 * n3.g), step(pick, .17) * chip);
    }
    float m = mod(zm, len);
    float gap = rsStripe(m, 0., .012, fwz) + rsStripe(m, len, .012, fwz);
    col *= 1. - min(gap, 1.) * .62;
    rough = .82;
    if (zone < 1.5) {
      // splashed and streaked face
      col *= .5 + .42 * smoothstep(-.06, .08, vKerb.y + (n3.r - .5) * .06);
    } else {
      col *= 1. + .12 * (1. - smoothstep(7.0, 7.05, ax)); // worn bright arris
      col *= 1. - smoothstep(.6, .85, n3.r + speck * .2) * .25;
    }
    // rubber where tyres kissed it
    col *= 1. - smoothstep(.72, .9, n2.g + speck * .15) * .35 * step(zone, 1.5);
  } else {
    // ---- gutter
    float len = uGutter < .5 ? 3.2 : uGutter > 2.5 ? 1.6 : uGutter > 1.5 ? .64 : .14;
    vec2 g = vec2(ax - 6.6, zm);
    float row = 0.;
    if (uGutter > .5 && uGutter < 1.5) { row = floor(g.x / .127); g.y += rsHash(vec2(row, side)) * .14; }
    float id = floor(g.y / len) + row * 911. + side * 700.;
    col = uGutterColor * (.82 + .36 * rsHash(vec2(id, 5.))) * mix(1., GRAIN(g, vec2(id, row)), .8) * (.85 + .3 * n3.g);
    float m = g.y - floor(g.y / len) * len;
    float gap = rsStripe(m, 0., .012, fwz) + rsStripe(m, len, .012, fwz);
    if (uGutter > .5 && uGutter < 1.5) {
      // rounded granite setts
      vec2 f = vec2(g.x - row * .127, m);
      vec2 c = (f - vec2(.0635, len * .5)) / vec2(.0635, len * .5);
      slope = c * c * c * .8 * (1. - smoothstep(.01, .04, fw));
      vec2 e = min(f, vec2(.127, len) - f);
      gap = rsFill(min(e.x, e.y) - .007, fw);
      col = mix(col, col * (.55 + speck * .9), .7);
    }
    col *= 1. - min(gap, 1.) * .6;
    // silt line and damp dirt against the kerb
    float silt = smoothstep(6.74, 6.97, ax + (n3.b - .5) * .1) * (.4 + n2.r * .8);
    col = mix(col, vec3(.052, .042, .03) * (.6 + speck), clamp(silt, 0., .8));
    rough = .86;
    // drain grates
    float zd = mod(zm, uDrain);
    float grate = rsStripe(zd, 1.5, .78, fwz) * rsStripe(ax, 6.82, .3, fwx);
    if (grate > 0.) {
      float slot = rsDash(zd - 1.16, .072, .036, fwz) * rsStripe(ax, 6.82, .22, fwx);
      vec3 iron = vec3(.06, .048, .038) * (.7 + n3.g * .7);
      col = mix(col, mix(iron, vec3(.004), slot), grate);
      gMetal = grate * (1. - slot) * .5;
      rough = mix(rough, mix(.5, 1., slot), grate);
      slope = mix(slope, vec2(0., (rsDash(zd - 1.152, .072, .012, fwz) - rsDash(zd - 1.188, .072, .012, fwz))), grate);
    }
    rsStrew(col, x, 1.7, fw);
  }
  diffuseColor.rgb = col;
  gRough = rough;
  // on the upright face the tangent directions differ, so only flat faces are bumped
  gTilt = zone == 1. ? vec3(0.) : vec3(slope.x * (side * 2. - 1.), 0., -slope.y) * (1. - smoothstep(25., 70., dist));
`;

function surfaceMaterial(name, { pars = '', main, uniforms, extraVert = ['', ''], opts = {} }) {
  const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0, envMapIntensity: 0.9, ...opts });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, shared, uniforms);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>\n${VERT_PARS}${extraVert[0]}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${VERT_MAIN}${extraVert[1]}`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\n${COMMON}${pars}`)
      .replace('#include <map_fragment>', main)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = roughness * gRough;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = max(metalness, gMetal);')
      .replace('#include <normal_fragment_maps>', 'normal = normalize(normal + (viewMatrix * vec4(gTilt, 0.)).xyz);')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += gGlow;');
  };
  m.customProgramCacheKey = () => `roadsurface-${name}`;
  return m;
}

/* ---------- road studs, pebbles, grass fringe ---------- */
function studGeometry() {
  // a low cat's eye: sloped reflectors face up and down the road
  const b = [0.052, 0.072], t = [0.04, 0.032], h = 0.021;
  const P = (x, y, z) => [x, y, z];
  const lo = [P(-b[0], 0, -b[1]), P(b[0], 0, -b[1]), P(b[0], 0, b[1]), P(-b[0], 0, b[1])];
  const hi = [P(-t[0], h, -t[1]), P(t[0], h, -t[1]), P(t[0], h, t[1]), P(-t[0], h, t[1])];
  const pos = [], refl = [];
  const quad = (a, c, d, e, r) => { for (const q of [a, c, d, a, d, e]) { pos.push(...q); refl.push(r); } };
  quad(hi[0], hi[3], hi[2], hi[1], 0);
  quad(lo[3], lo[2], hi[2], hi[3], 1);
  quad(lo[1], lo[0], hi[0], hi[1], 1);
  quad(lo[2], lo[1], hi[1], hi[2], 0);
  quad(lo[0], lo[3], hi[3], hi[0], 0);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aRefl', new THREE.Float32BufferAttribute(refl, 1));
  g.computeVertexNormals();
  return g;
}

function studMaterial() {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.3, metalness: 0.15 });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uNight = shared.uNight;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aRefl; uniform float uNight; varying float vRefl, vFar;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vec3 stud = (modelMatrix * instanceMatrix * vec4(0., 0., 0., 1.)).xyz;
        vFar = distance(cameraPosition, stud); vRefl = aRefl;
        // far studs are widened so the night-time string of lights does not break up
        transformed *= mix(1., clamp(vFar / 26., 1., 2.6), uNight);`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uNight; varying float vRefl, vFar;')
      .replace('#include <color_fragment>',
        '#include <color_fragment>\nvec3 studHue = diffuseColor.rgb; diffuseColor.rgb = mix(mix(vec3(.16), studHue, .4), studHue * .6, vRefl);')
      .replace('#include <emissivemap_fragment>',
        'totalEmissiveRadiance += studHue * uNight * (vRefl * 5. + .16) * smoothstep(210., 40., vFar) * (.25 + .75 * smoothstep(4., 30., vFar));');
  };
  m.customProgramCacheKey = () => 'roadsurface-stud';
  return m;
}

function pebbleGeometry() {
  const g = new THREE.IcosahedronGeometry(1, 0);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const k = 0.65 + hash(Math.round(p.getX(i) * 31) + Math.round(p.getY(i) * 57) + Math.round(p.getZ(i) * 91)) * 0.7;
    p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * 0.62, p.getZ(i) * k * 1.15);
  }
  g.computeVertexNormals();
  return g;
}

// a clump of bent blades, 1 unit tall
function tuftGeometry() {
  const pos = [], col = [], nor = [];
  for (let i = 0; i < 9; i++) {
    const a = i * 2.39996, r = 0.06 + hash(i + 3) * 0.5, h = 0.55 + hash(i + 11) * 0.45;
    const cx = Math.cos(a) * r, cz = Math.sin(a) * r, bend = 0.25 + hash(i + 7) * 0.55;
    const dx = Math.cos(a) * bend, dz = Math.sin(a) * bend, wx = -Math.sin(a) * 0.055, wz = Math.cos(a) * 0.055;
    const mid = [cx + dx * 0.3, h * 0.68, cz + dz * 0.3], tip = [cx + dx, h * (1 - bend * 0.3), cz + dz];
    const l0 = [cx - wx, 0, cz - wz], r0 = [cx + wx, 0, cz + wz];
    const l1 = [mid[0] - wx * 0.65, mid[1], mid[2] - wz * 0.65], r1 = [mid[0] + wx * 0.65, mid[1], mid[2] + wz * 0.65];
    for (const q of [l0, r0, r1, l0, r1, l1, l1, r1, tip]) {
      pos.push(...q);
      const shade = 0.34 + q[1] * 0.85;
      col.push(shade, shade, shade * 0.9);
      nor.push(dx * 0.35, 1, dz * 0.35);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  return g;
}

function tuftMaterial() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.92, envMapIntensity: 0.55 });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = shared.uTime;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        float phase = instanceMatrix[3].x * 1.7 + instanceMatrix[3].z * .9;
        float sway = transformed.y * transformed.y * (sin(uTime * 2.1 + phase) * .12 + sin(uTime * 5.3 + phase * 2.3) * .05);
        transformed.x += sway; transformed.z += sway * .6;`);
    // blades are lit from above whichever side faces us
    sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>',
      '#include <normal_fragment_begin>\n normal = normalize(vNormal);');
  };
  m.customProgramCacheKey = () => 'roadsurface-tuft';
  return m;
}

/* ---------- geometry ---------- */
// a strip of quads through the rows of a chunk; columns are built per row by 'column(row, i)'
function strip(rows, columns, column, out) {
  const base = out.pos.length / 3;
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    for (let j = 0; j < columns; j++) {
      const c = column(r, j); // [d, y, zone, height]
      out.pos.push(r.x + c[0], c[1], -r.ds);
      out.uv.push((c[0] + ROAD_HALF) / (2 * ROAD_HALF), r.v);
      out.rs.push(c[0], r.ds);
      out.base.push(r.base);
      out.biome.push(...r.biome);
      out.flags.push(...r.flags);
      out.kerb.push(c[2] || 0, c[3] || 0);
    }
  }
  for (let i = 0; i < rows.length - 1; i++) {
    if (rows[i].skip) continue;
    for (let j = 0; j < columns - 1; j++) {
      const a = base + i * columns + j, b = a + 1, c = a + columns, d = c + 1;
      out.idx.push(a, b, c, b, d, c);
    }
  }
}
const buffers = () => ({ pos: [], uv: [], rs: [], base: [], biome: [], flags: [], kerb: [], idx: [] });
function toGeometry(o) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(o.pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(o.uv, 2));
  g.setAttribute('aRs', new THREE.Float32BufferAttribute(o.rs, 2));
  g.setAttribute('aBase', new THREE.Float32BufferAttribute(o.base, 1));
  g.setAttribute('aBiome', new THREE.Float32BufferAttribute(o.biome, 3));
  g.setAttribute('aFlags', new THREE.Float32BufferAttribute(o.flags, 2));
  g.setAttribute('aKerb', new THREE.Float32BufferAttribute(o.kerb, 2));
  g.setIndex(o.idx);
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

// height of the ground mesh of world.js beside the road, including its straight facets
const FACETS = [7, 7.6, 10, 14];
function groundAt(s, d) {
  const a = Math.abs(d), side = Math.sign(d) || 1;
  let j = 0;
  while (j < FACETS.length - 2 && a > FACETS[j + 1]) j++;
  const at = (q) => (q <= ROAD_HALF ? roadY(s) - 0.05 : groundY(s, side * q));
  const t = (a - FACETS[j]) / (FACETS[j + 1] - FACETS[j]);
  return at(FACETS[j]) + (at(FACETS[j + 1]) - at(FACETS[j])) * t;
}

export function createRoadSurface() {
  const loader = new THREE.TextureLoader();
  const scan = (url, srgb) => {
    const t = loader.load(url);
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 16;
    return t;
  };
  const tex = {
    asphalt: scan(asphaltD, true), asphaltN: scan(asphaltN), gravel: scan(gravelD, true), gravelN: scan(gravelN),
    concrete: scan(concreteD, true), noise: noiseTexture(), wear: wearTexture(), iron: ironTexture(),
  };
  const common = { tNoise: { value: tex.noise }, tGravel: { value: tex.gravel }, tGravelN: { value: tex.gravelN } };

  const road = surfaceMaterial('road', {
    pars: ROAD_PARS, main: ROAD_MAIN, opts: { map: tex.asphalt },
    uniforms: { ...common, tAsphaltN: { value: tex.asphaltN }, tWear: { value: tex.wear }, tIron: { value: tex.iron } },
  });
  const verge = surfaceMaterial('verge', {
    main: VERGE_MAIN, uniforms: common,
    opts: { alphaToCoverage: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2, envMapIntensity: 0.6 },
  });
  const pavement = surfaceMaterial('pavement', {
    pars: PAVE_PARS, main: PAVE_MAIN, uniforms: { ...common, tConcrete: { value: tex.concrete } },
    extraVert: ['attribute vec2 aKerb; varying vec2 vKerb;', 'vKerb = aKerb;'],
    opts: { envMapIntensity: 0.7 },
  });

  const geo = { stud: studGeometry(), pebble: pebbleGeometry(), tuft: tuftGeometry() };
  const studs = studMaterial();
  const pebbles = new THREE.MeshStandardMaterial({ roughness: 0.95, flatShading: true });
  const tufts = tuftMaterial();
  const dummy = new THREE.Object3D(), colour = new THREE.Color();

  // height of the road ribbon and ground mesh between rows, so that small things sit on the facets
  const between = (rows, s0, step, s, f) => {
    const i = Math.min(rows.length - 2, Math.max(0, Math.floor((s - s0) / step))), t = (s - rows[i].s) / step;
    return f(rows[i]) + (f(rows[i + 1]) - f(rows[i])) * t;
  };

  function instances(list, geometry, material, { shadow = false, receive = true } = {}) {
    const mesh = new THREE.InstancedMesh(geometry, material, list.length);
    list.forEach((it, i) => {
      dummy.position.set(it.x, it.y, it.z);
      dummy.rotation.set(it.rx || 0, it.ry || 0, it.rz || 0);
      dummy.scale.set(it.sx, it.sy, it.sz);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      mesh.setColorAt(i, it.color);
    });
    mesh.computeBoundingSphere();
    mesh.castShadow = shadow;
    mesh.receiveShadow = receive;
    return mesh;
  }

  // Everything for the stretch of chunk k, in the same local frame as the ground mesh (z = -(s - s0)).
  // 'detail' holds the small things that only need drawing close to the car.
  function chunk({ k, s0, length }) {
    const id = region().id, p = applyProfile(id);
    const step = length / ROWS, base = wrap(k, 256) * length;
    const rowAt = (s) => ({
      s, ds: s - s0, x: roadX(s), y: roadY(s), c: cityBlend(s), biome: biomeAt(s), base,
      v: (s - s0) / 20 + wrap(k, 256) * (length / 20),
      flags: [biomeAt(nearestCrossing(s))[1] > 0.5 ? 1 : 0, biomeAt(Math.floor(s / 32) * 32 + 16)[1] > 0.5 ? 1 : 0],
    });
    const rows = [];
    for (let i = 0; i <= ROWS; i++) rows.push(rowAt(s0 + i * step));
    const meshes = [], owned = [], detail = [];
    const add = (mesh, isDetail) => {
      mesh.receiveShadow = true;
      meshes.push(mesh);
      if (isDetail) detail.push(mesh);
      owned.push(mesh.isInstancedMesh ? mesh : mesh.geometry);
      return mesh;
    };

    // carriageway: narrows to make room for the gutter in town
    const o = buffers();
    strip(rows, 2, (r, j) => [(j ? 1 : -1) * (7 - 0.4 * r.c), r.y], o);
    add(new THREE.Mesh(toGeometry(o), road));

    const minCity = Math.min(...rows.map((r) => r.c)), maxCity = Math.max(...rows.map((r) => r.c));

    if (minCity < 0.98) {
      const g = buffers();
      const cols = [7, 7.6, 8.5, 10, 11.2];
      for (const side of [-1, 1]) {
        strip(rows, cols.length, (r, j) => {
          const d = cols[side > 0 ? j : cols.length - 1 - j] * side;
          return [d, Math.abs(d) <= 7 ? r.y - 0.003 : groundAt(r.s, d) + 0.014];
        }, g);
      }
      add(new THREE.Mesh(toGeometry(g), verge));
    }

    if (maxCity > 0.001) {
      const g = buffers();
      // the pavement needs rows of its own where its kerb steps back around a parking bay
      const breaks = bayBreaks(s0, s0 + length);
      const flat = (breaks.length ? [...rows, ...breaks.map(rowAt)].sort((a, b) => a.s - b.s) : rows)
        .map((r) => ({ ...r, skip: false }));
      flat.forEach((r, i) => { r.skip = i < flat.length - 1 && r.c <= 0.001 && flat[i + 1].c <= 0.001; });
      // [distance from centre, height when built, height when not built (relative to the road), zone]
      const bands = [
        [[6.6, 0.001, 0.001], [6.74, -0.035, -0.06], [6.985, -0.055, -0.07], 0],
        [[7.0, -0.055, -0.07], [7.0, 0.06, -0.27], 1],
        [[7.0, 0.06, -0.27], [7.035, 0.078, -0.27], [7.25, PAVEMENT_Y, -0.27], 2],
        [[7.25, PAVEMENT_Y, -0.27], [9, PAVEMENT_Y, -0.272], [13, PAVEMENT_Y, -0.272], [18, PAVEMENT_Y, -0.28], [PAVEMENT_D, PAVEMENT_Y, -0.3], 3],
        [[PAVEMENT_D, PAVEMENT_Y, -0.3], [PAVEMENT_D + 0.12, -0.32, -0.32], 1],
      ];
      for (const side of [-1, 1]) {
        for (const band of bands) {
          const zone = band[band.length - 1], pts = band.slice(0, -1);
          strip(flat, pts.length, (r, j) => {
            const [d, up, down] = pts[side > 0 ? j : pts.length - 1 - j];
            // the gutter closes up and the carriageway widens to 7 m as the town thins away
            let dd = d < 7 ? 7 - (7 - d) * r.c : d;
            // kerb, gutter edge and the first slabs move out behind a parking bay (a hair in front of its kerb)
            if (d >= 6.7 && d <= 9.5) dd += Math.max(0, bayEdge(r.s, side) - ROAD_HALF - 0.012);
            let h = down + (up - down) * r.c;
            // the outer edge reaches down to the land, which falls away toward the sea between scenes
            if (d > PAVEMENT_D && j === (side > 0 ? 1 : 0)) h = Math.min(h, groundY(r.s, side * d) - r.y - 0.25);
            return [dd * side, r.y + h, zone, h];
          }, g);
        }
      }
      add(new THREE.Mesh(toGeometry(g), pavement));
    }

    let seed = k * 733 + 19;
    const rnd = () => hash(seed++);

    // road studs, placed on the same 20 480 m grid as the painted dashes
    const list = [];
    const sm = base; // metres along the repeating grid at the start of the chunk
    for (const line of p.stud) {
      for (let a = Math.ceil((sm - line.phase) / line.every); a * line.every + line.phase < sm + length; a++) {
        const s = s0 + (a * line.every + line.phase - sm);
        const c = biomeAt(s)[1], cz = nearestCrossing(s);
        if (biomeAt(cz)[1] > 0.5 && Math.abs(s - cz) < 6) continue;
        if (line.x !== 0 && Math.abs(line.x) > 6 && c > 0.3) continue;
        const r = between(rows, s0, step, s, (q) => q.y), x = between(rows, s0, step, s, (q) => q.x);
        list.push({
          x: x + line.x, y: r, z: -(s - s0), ry: -Math.atan((roadX(s + 1) - roadX(s - 1)) / 2),
          sx: 1, sy: 1, sz: 1, color: colour.setRGB(line.color.x, line.color.y, line.color.z).clone(),
        });
      }
    }
    if (list.length) add(instances(list, geo.stud, studs), true);

    // loose stones along the shoulders
    const stones = [];
    for (let i = 0; i < 380; i++) {
      const s = s0 + rnd() * length, side = rnd() < 0.5 ? -1 : 1;
      const t = rnd(), big = rnd();
      const d = 6.86 + t * t * 2.1;
      const b = biomeAt(s), c = cityBlend(s);
      if (c > 0.05 || (id === 'japan' && d > 7.06 && d < 7.54)) continue;
      const w = rnd();
      const tone = p.pebble[w < b[0] ? 0 : w < b[0] + b[1] ? 1 : 2];
      const size = (0.012 + big * big * big * 0.05) * (d < 7 ? 0.6 : 1);
      const x = between(rows, s0, step, s, (q) => q.x);
      const y = d < 7 ? between(rows, s0, step, s, (q) => q.y) : between(rows, s0, step, s, (q) => groundAt(q.s, side * d)) + 0.014;
      stones.push({
        x: x + side * d, y: y + size * 0.25, z: -(s - s0), rx: rnd() * 0.5, ry: rnd() * 6.3, rz: rnd() * 0.5,
        sx: size, sy: size, sz: size, color: colour.setRGB(tone[0], tone[1], tone[2]).multiplyScalar(0.55 + rnd() * 0.9).clone(),
      });
    }
    if (stones.length) add(instances(stones, geo.pebble, pebbles), true);

    // short grass that softens the line between shoulder and open ground
    const grass = [];
    for (const side of [-1, 1]) {
      let s = s0;
      while (s < s0 + length) {
        const b = biomeAt(s);
        const want = p.tufts[0] * b[0] + p.tufts[2] * b[2];
        const gap = want > 1 ? length / want : 4;
        s += gap * (0.3 + rnd() * 1.4);
        const t = rnd(), h = rnd(), turn = rnd(), shade = rnd(), clump = Math.sin(s * 0.37 + side * 2) + Math.sin(s * 0.131 + side);
        if (s >= s0 + length || want < 1 || cityBlend(s) > 0.05 || clump < -0.9) continue;
        // a few weeds push right up against the tarmac
        const d = t < 0.07 ? 7.05 + t * 3 : 7.75 + Math.pow(t, 1.3) * 3.1 - (clump > 0.8 ? 0.25 : 0);
        if (id === 'japan' && d < 7.56) continue;
        const which = shade < b[0] ? 0 : shade < b[0] + b[1] ? 1 : 2;
        const size = (0.07 + h * h * 0.2) * (d < 7.6 ? 0.55 : 1) * (d > 8.6 ? 1.25 : 1);
        grass.push({
          x: between(rows, s0, step, s, (q) => q.x) + side * d, y: between(rows, s0, step, s, (q) => groundAt(q.s, side * d)) - 0.008,
          z: -(s - s0), ry: turn * 6.3, sx: size * (1.1 + h * 0.5), sy: size, sz: size * (1.1 + h * 0.5),
          color: new THREE.Color(p.tuft[which]).multiplyScalar(0.72 + ((shade * 17.3) % 1) * 0.56),
        });
      }
    }
    // shuffled, so that drawing only the first part of the list (as world.js does far off) thins it evenly
    for (let i = grass.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [grass[i], grass[j]] = [grass[j], grass[i]];
    }
    if (grass.length) {
      const mesh = add(instances(grass, geo.tuft, tufts), true);
      mesh.onBeforeRender = () => { shared.uTime.value = performance.now() / 1000; };
    }

    return { meshes, owned, detail };
  }

  return {
    road,
    materials: [road, verge, pavement],
    chunk,
    // n: 0 by day .. 1 at night (studs and paint answer the headlights)
    setNight(n) { shared.uNight.value = n; },
  };
}
