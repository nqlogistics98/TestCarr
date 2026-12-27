// Rock that reads as rock close to the car: photographed stone (colour, relief and height) thrown on from
// three sides at two sizes, with bedding, cracks, water stains and soil or moss on what looks at the sky,
// and the small geometry helpers the built faces share.
//
//   rockSkin(material, options)   patches a MeshStandardMaterial (vertex colours give the stone's own colour)
//   rockGrid(nu, nv, at, options) a sheet of rock with crisp edges where it turns sharply
//   beds(seed, height)            a column of harder and softer beds of uneven thickness
import * as THREE from 'three';
import greyC from '../assets/ground/rock_c.jpg';
import greyN from '../assets/ground/rock_n.jpg';
import warmC from '../assets/ground/rock2_c.jpg';
import warmN from '../assets/ground/rock2_n.jpg';
import canopyC from '../assets/ground/canopy_c.jpg';
import canopyN from '../assets/ground/canopy_n.jpg';
import means from '../assets/ground/ground.json';
import { hash, rng } from './places/terrain.js';

/* ================================ photographs ================================ */
const FILES = { grey: [greyC, greyN, means.rock], warm: [warmC, warmN, means.rock2], canopy: [canopyC, canopyN, means.canopy] };
const loaded = new Map();
function photo(name) {
  let p = loaded.get(name);
  if (p) return p;
  const [c, n, mean] = FILES[name], loader = new THREE.TextureLoader();
  const load = (url, srgb) => {
    const t = loader.load(url);
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 8;
    return t;
  };
  loaded.set(name, p = { map: load(c, true), normal: load(n, false), mean: new THREE.Vector3(...mean) });
  return p;
}
// (for the loading screen: decode the pictures early, so that no rock is black in its first frames)
export const rockPictures = () => ['grey', 'warm'].flatMap((n) => [photo(n).map, photo(n).normal]);

/* ================================ material ================================ */
const VERT_PARS = /* glsl */`
  #ifdef ROCK_AT
    attribute vec3 rockAt;
  #endif
  #ifdef ROCK_VEG
    attribute float veg; varying float vVeg;
  #endif
  varying vec3 vRockP, vRockN;
  varying mat3 vRockView;`;
const VERT_MAIN = /* glsl */`
  {
    vec3 rs = vec3(1.0), off = vec3(0.0);
    mat3 turned = mat3(1.0);
    #ifdef USE_INSTANCING
      rs = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
      turned = mat3(instanceMatrix[0].xyz / rs.x, instanceMatrix[1].xyz / rs.y, instanceMatrix[2].xyz / rs.z);
      off = instanceMatrix[3].xyz;
    #endif
    #ifdef ROCK_AT
      vRockP = rockAt;
    #else
      // (in the stone's own space at its true size; its place shifts the picture, so no two alike, and
      // lifts the beds to the height they stand at, so that they run level from stone to stone)
      vRockP = position * rs + vec3(off.x * .37 + off.z * .29, off.y, off.z * .41 - off.x * .23);
    #endif
    vRockN = normalize(objectNormal / rs);
    vRockView = mat3(viewMatrix * modelMatrix) * turned;
    #ifdef ROCK_VEG
      vVeg = veg;
    #endif
  }`;

const FRAG_PARS = /* glsl */`
  uniform sampler2D uRockC, uRockN, uLeafC, uLeafN;
  uniform vec3 uRockMean, uLeafMean, uMoss;
  uniform vec4 uRockK, uRockL; // tile m, fine tile m, relief, hue kept | strata, bed m, streaks, moss
  uniform vec3 uRockM;         // cracks, how strongly the photograph speaks, canopy tile m
  #ifdef ROCK_VEG
    varying float vVeg;
  #endif
  varying vec3 vRockP, vRockN;
  varying mat3 vRockView;
  float rkH1(float n){ return fract(sin(n * 91.3458) * 47453.5453); }
  float rkH2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float rkN(vec2 p){
    vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
    return mix(mix(rkH2(i), rkH2(i + vec2(1., 0.)), f.x), mix(rkH2(i + vec2(0., 1.)), rkH2(i + vec2(1., 1.)), f.x), f.y);
  }
  // the same in three dimensions: what runs down a face must do so whichever way the face looks
  float rkN3(vec3 p){
    vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
    float n = i.x + i.y * 57. + i.z * 113.;
    return mix(mix(mix(rkH1(n), rkH1(n + 1.), f.x), mix(rkH1(n + 57.), rkH1(n + 58.), f.x), f.y),
               mix(mix(rkH1(n + 113.), rkH1(n + 114.), f.x), mix(rkH1(n + 170.), rkH1(n + 171.), f.x), f.y), f.z);
  }
  #ifdef ROCK_LEAFY
    // the nearest of the tree crowns scattered over a plane: offset from its middle, distance, a number of its own
    vec4 rkCrown(vec2 q){
      vec2 i = floor(q), f = fract(q), off = vec2(0.);
      float best = 8., own = 0.;
      for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
        vec2 g = vec2(float(x), float(y)), r = f - g - .1 - .8 * vec2(rkH2(i + g), rkH2(i + g + 19.7));
        float d = dot(r, r);
        if (d < best) { best = d; off = r; own = rkH2(i + g + 3.1); }
      }
      return vec4(off, sqrt(best), own);
    }
  #endif
  // one photograph from three sides: colour, height, and its relief bent onto the surface's own normal
  void rkTri(sampler2D cMap, sampler2D nMap, vec3 p, vec3 dx, vec3 dy, float k, vec3 w, vec3 n, float relief,
             out vec3 col, out float high, out vec3 nrm){
    col = vec3(0.); high = 0.; nrm = vec3(0.);
    float total = 0.;
    if (w.x > .03) {
      vec2 uv = p.zy * k, gx = dx.zy * k, gy = dy.zy * k;
      vec3 t = textureGrad(nMap, uv, gx, gy).rgb; vec2 b = (t.xy * 2. - 1.) * relief;
      vec3 m = vec3(b + n.zy, sqrt(max(.05, 1. - dot(b, b))) * n.x);
      col += textureGrad(cMap, uv, gx, gy).rgb * w.x; high += t.z * w.x; nrm += m.zyx * w.x; total += w.x;
    }
    if (w.y > .03) {
      vec2 uv = p.xz * k, gx = dx.xz * k, gy = dy.xz * k;
      vec3 t = textureGrad(nMap, uv, gx, gy).rgb; vec2 b = (t.xy * 2. - 1.) * relief;
      vec3 m = vec3(b + n.xz, sqrt(max(.05, 1. - dot(b, b))) * n.y);
      col += textureGrad(cMap, uv, gx, gy).rgb * w.y; high += t.z * w.y; nrm += m.xzy * w.y; total += w.y;
    }
    if (w.z > .03) {
      vec2 uv = p.xy * k, gx = dx.xy * k, gy = dy.xy * k;
      vec3 t = textureGrad(nMap, uv, gx, gy).rgb; vec2 b = (t.xy * 2. - 1.) * relief;
      vec3 m = vec3(b + n.xy, sqrt(max(.05, 1. - dot(b, b))) * n.z);
      col += textureGrad(cMap, uv, gx, gy).rgb * w.z; high += t.z * w.z; nrm += m * w.z; total += w.z;
    }
    col /= total; high /= total;
    nrm = normalize(nrm);
  }`;

// colour, and the normal for the lighting that follows
const FRAG_MAIN = /* glsl */`
  vec3 rkNormal = vec3(0., 0., 1.);
  // (derivatives are taken outside the test below: they are not defined inside one)
  vec3 p = vRockP, dx = dFdx(p), dy = dFdy(p);
  if (rkOn > .5) {
    vec3 n = normalize(vRockN);
    #ifdef DOUBLE_SIDED
      n *= gl_FrontFacing ? 1. : -1.;
    #endif
    vec3 w = abs(n); w *= w; w *= w; w /= w.x + w.y + w.z;
    float dist = length(vViewPosition);
    float near = 1. - smoothstep(38., 75., dist);
    float steep = 1. - smoothstep(.55, .85, abs(n.y));
    vec3 col, nrm; float high;
    // the picture is bent a little here and there, so that its repeats never line up into a grid
    vec3 bent = p + (vec3(rkN(p.yz * .23 + 3.1), rkN(p.xz * .19 + 7.7), rkN(p.xy * .21 + 1.3)) - .5) * (uRockK.x * .22);
    rkTri(uRockC, uRockN, bent, dx, dy, 1. / uRockK.x, w, n, uRockK.z, col, high, nrm);
    vec3 vary = col / uRockMean;
    float lum = dot(vary, vec3(.3, .6, .1));
    diffuseColor.rgb *= mix(vec3(1.), mix(vec3(lum), vary, uRockK.w), uRockM.y);
    float grain = 1.;
    if (near > 0.) {
      vec3 fc, fn; float fh;
      rkTri(uRockC, uRockN, p.zyx + 7.31, dx.zyx, dy.zyx, 1. / uRockK.y, w.zyx, n.zyx, uRockK.z, fc, fh, fn);
      grain = mix(1., clamp(dot(fc / uRockMean, vec3(.3, .6, .1)), .45, 1.6), near * .85);
      nrm = normalize(mix(nrm, normalize(nrm + fn.zyx - n), near));
      high = mix(high, high * .65 + fh * .35, near);
    }
    diffuseColor.rgb *= grain;
    // deep places hold shade and damp
    diffuseColor.rgb *= mix(.66, 1.12, smoothstep(.12, .72, high));
    float tilt = 0.;
    // beds: each a tone of its own, a shadow line under the harder ones, rounded lips. (Finer than a few
    // pixels they would only shimmer: they fade out with distance.)
    float banded = 1. - smoothstep(70. * uRockL.y, 190. * uRockL.y, dist);
    if (uRockL.x > 0. && banded > 0.) {
      float wander = rkN(p.xz * .045) * 1.7 + rkN(p.xz * .19 + 3.7) * .45;
      float by = p.y / uRockL.y + wander;
      by += (rkN(vec2(by * 1.9, (p.x + p.z) * .03)) - .5) * .8; // thick and thin
      float i = floor(by), f = fract(by);
      float here = rkH1(i), above = rkH1(i + 1.), below = rkH1(i - 1.);
      diffuseColor.rgb *= 1. + (here - .5) * uRockL.x * .5 * steep * banded;
      float under = smoothstep(.8, .99, f) * step(here, above) * (above - here);
      float lip = smoothstep(.86, 1., f) * step(above, here) * (here - above);
      float foot = (1. - smoothstep(0., .14, f)) * step(here, below) * (below - here);
      diffuseColor.rgb *= 1. - min(.62, (under * 1.3 + foot * .5) * uRockL.x) * steep * banded;
      tilt = (lip * 1.6 - under * 1.2) * uRockL.x * steep * banded;
    }
    // the long joints that split a face from top to bottom
    if (uRockM.x > 0. && dist < 120.) {
      float c = rkN3(p * vec3(.5, .085, .5)) + .35 * rkN3(p * vec3(1.7, .33, 1.7));
      float wide = .018 + .03 * smoothstep(20., 90., dist);
      float crack = (1. - smoothstep(wide * .4, wide, abs(c - .66))) * smoothstep(.35, .6, rkN(p.xy * .13 + p.z * .07));
      diffuseColor.rgb *= 1. - .55 * crack * steep * uRockM.x * (1. - smoothstep(70., 120., dist));
    }
    // stains left by water running down
    if (uRockL.z > 0.) {
      float st = rkN3(p * vec3(.42, .032, .42)) * .65 + rkN3(p * vec3(1.6, .09, 1.6)) * .35;
      diffuseColor.rgb *= 1. - uRockL.z * smoothstep(.5, .78, st) * steep;
    }
    // soil, moss or turf where something can lie
    if (uRockL.w > 0.) {
      float lie = smoothstep(.42, .78, n.y + (high - .5) * .55 + (rkN(p.xz * .9) - .5) * .55 + (rkN(p.xz * .23) - .5) * .5);
      diffuseColor.rgb = mix(diffuseColor.rgb, uMoss * clamp(lum * grain, .5, 1.5), lie * uRockL.w);
    }
    #ifdef ROCK_LEAFY
    {
      // green parts are the crowns of a forest seen from across a field, not paint on stone
      #ifdef ROCK_VEG
        float leafy = smoothstep(.3, .62, vVeg + (high - .5) * .5 + (rkN(p.xy * .21 + p.z * .11) - .5) * .5);
      #else
        // (green over both red and blue: the blue-grey of some limestone is stone, not leaves)
        float leafy = smoothstep(1.1, 1.45, vColor.g / max(max(vColor.r, vColor.b), .002));
      #endif
      if (leafy > 0.) {
        vec3 lc, ln; float lh;
        rkTri(uLeafC, uLeafN, p, dx, dy, 1. / uRockM.z, w, n, 1.3, lc, lh, ln);
        vec3 lv = lc / uLeafMean;
        vec3 lf, lfn; float lfh;
        rkTri(uLeafC, uLeafN, p.zyx + 3.1, dx.zyx, dy.zyx, 2.9 / uRockM.z, w.zyx, n.zyx, 1.2, lf, lfh, lfn);
        vec3 lv2 = lf / uLeafMean;
        // (where the paint under it is stone, the leaves bring their own dark green)
        vec3 leaves = mix(vColor.rgb, vec3(.052, .094, .026), smoothstep(-.01, .03, vColor.r - vColor.g));
        vec3 crown = leaves * mix(vec3(1.), lv, .8) * mix(1., clamp(dot(lv2, vec3(.3, .6, .1)), .4, 1.9), .7);
        crown *= mix(.62, 1.12, smoothstep(.1, .75, lh * .6 + lfh * .4));
        // and the crowns themselves, each a rounded head with shade between it and the next
        float top = step(.72, abs(n.y));
        float side = step(abs(n.z), abs(n.x)); // which way the face looks: its crowns are laid out on it
        // (the grid they are sown on is pulled about at two scales, or the heads would line up in courses)
        vec2 at = mix(vec2(mix(p.x, p.z, side), p.y * 1.05), p.xz, top)
          + (vec2(rkN3(p * .23), rkN3(p * .23 + 7.3)) - .5) * 6.5 + (vec2(rkN3(p * .8 + 3.1), rkN3(p * .8 + 11.9)) - .5) * 2.2;
        vec4 tree = rkCrown(at / 3.9);
        float solid = 1. - smoothstep(280., 700., dist), tall = .55 + .9 * rkN3(p * .11 + 5.7);
        crown *= mix(1., mix(1.22, .56, smoothstep(.2, .85, tree.z * tall)) * (.72 + .6 * tree.w), solid);
        vec3 u = mix(mix(vec3(1., 0., 0.), vec3(0., 0., 1.), side), vec3(1., 0., 0.), top), v = mix(vec3(0., 1., 0.), vec3(0., 0., 1.), top);
        vec3 bump = (u * tree.x + v * tree.y) * .85 * solid;
        diffuseColor.rgb = mix(diffuseColor.rgb, crown, leafy);
        nrm = normalize(mix(nrm, normalize(ln + lfn.zyx - n + bump), leafy));
        tilt *= 1. - leafy;
      }
    }
    #endif
    rkNormal = normalize(vRockView * normalize(nrm + vec3(0., tilt, 0.)));
  }`;

const defaults = {
  map: 'grey', tile: 7, fine: 1.7, relief: 1.1, hue: 0.55, strata: 0, bed: 1.6, streak: 0.2, moss: 0, mossColor: '#46561f',
  cracks: 0.6, photo: 0.95, leaf: 9, at: false, veg: false, leafy: false, layer: null, holes: null,
};

export function rockSkin(material, options = {}) {
  const o = { ...defaults, ...options };
  const rock = photo(o.map), leaf = o.leafy || o.veg ? photo('canopy') : null;
  const uniforms = {
    uRockC: { value: rock.map }, uRockN: { value: rock.normal }, uRockMean: { value: rock.mean },
    uRockK: { value: new THREE.Vector4(o.tile, o.fine, o.relief, o.hue) },
    uRockL: { value: new THREE.Vector4(o.strata, o.bed, o.streak, o.moss) },
    uRockM: { value: new THREE.Vector3(o.cracks, o.photo, o.leaf) },
    uMoss: { value: new THREE.Color(o.mossColor) },
    uLeafC: { value: leaf?.map || null }, uLeafN: { value: leaf?.normal || null }, uLeafMean: { value: leaf?.mean || new THREE.Vector3(1, 1, 1) },
  };
  const defines = [o.at && 'ROCK_AT', o.veg && 'ROCK_VEG', (o.leafy || o.veg) && 'ROCK_LEAFY'].filter(Boolean);
  const before = material.onBeforeCompile, key = material.customProgramCacheKey();
  const layered = o.layer !== null; // one material of many surfaces: only its rock layer is treated
  material.onBeforeCompile = (sh, renderer) => {
    before.call(material, sh, renderer);
    Object.assign(sh.uniforms, uniforms);
    const head = defines.map((d) => `#define ${d}\n`).join('');
    sh.vertexShader = head + sh.vertexShader
      .replace('#include <common>', `#include <common>${VERT_PARS}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>${VERT_MAIN}`);
    const main = layered
      ? `vec4 rkBase = diffuseColor;
        float rkOn = step(abs(floor(vLayer + .5) - ${o.layer}.), .5);
        if (rkOn > .5) diffuseColor.rgb = vColor.rgb;
        ${FRAG_MAIN}
        ${o.holes !== null ? `if (abs(floor(vLayer + .5) - ${o.holes}.) < .5) {
          // the scrub's little cards are cut into ragged sprays of leaves
          vec2 q = vTuv * 6.;
          if (rkN(q) * .62 + rkN(q * 2.7 + 5.3) * .38 < .47) discard;
        }` : ''}`
      : `float rkOn = 1.;\n${FRAG_MAIN}`;
    // (the colour comes after the vertex colour has been applied; for a many-surface material the rock
    // layer's own 256 px tile is left out altogether)
    sh.fragmentShader = head + sh.fragmentShader
      .replace('#include <common>', `#include <common>${FRAG_PARS}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${main}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${layered ? 'if (rkOn > .5) ' : ''}normal = rkNormal;`);
  };
  material.customProgramCacheKey = () => `${key}|rock1${defines.join('')}${layered ? `L${o.layer}H${o.holes}` : ''}`;
  return material;
}

// A destination's kit draws all its surfaces with one material. This is that material once more, with its
// rock layer alone made into real stone (options.layer is the layer's number): parts that are rock take it
// and still cost one draw call.
export function kitStone(kit, options) {
  const m = kit.own(kit.material.clone());
  m.onBeforeCompile = kit.material.onBeforeCompile;
  const key = kit.material.customProgramCacheKey();
  m.customProgramCacheKey = () => key;
  return rockSkin(m, options);
}

/* ================================ geometry ================================ */
// beds of uneven thickness up a column: at(y) -> { i, f, hard, above, below } (hard 0..1)
export function beds(seed, height, { thin = 0.5, thick = 3 } = {}) {
  const r = rng(seed), list = [];
  for (let y = -6; y < height + 6;) {
    const t = thin + r() * r() * (thick - thin);
    list.push({ y, t, hard: r() });
    y += t;
  }
  return (y) => {
    let lo = 0, hi = list.length - 1;
    while (lo < hi) { const m = (lo + hi + 1) >> 1; if (list[m].y <= y) lo = m; else hi = m - 1; }
    const b = list[lo];
    return { i: lo, f: Math.min(1, Math.max(0, (y - b.y) / b.t)), hard: b.hard, above: list[lo + 1]?.hard ?? b.hard, below: list[lo - 1]?.hard ?? b.hard, t: b.t };
  };
}

// The joints of a rock mass: irregular upright blocks. cell(a) -> { i, f, edge (metres to the crack), w }
export function joints(seed, length, { min = 1.2, max = 5 } = {}) {
  const r = rng(seed + 11), list = [];
  for (let a = -20; a < length + 20;) {
    const w = min + r() * r() * (max - min);
    list.push({ a, w, k: r() });
    a += w;
  }
  return (a) => {
    let lo = 0, hi = list.length - 1;
    while (lo < hi) { const m = (lo + hi + 1) >> 1; if (list[m].a <= a) lo = m; else hi = m - 1; }
    const c = list[lo], f = Math.min(1, Math.max(0, (a - c.a) / c.w));
    return { i: lo, f, w: c.w, k: c.k, edge: Math.min(f, 1 - f) * c.w };
  };
}
export const blockRandom = (i, j, seed = 0) => hash(i * 17.31 + j * 5.93 + seed * 1.77);

// A sheet of (nu + 1) x (nv + 1) points from at(u, v, out) -> out = { p: Vector3, c: Color, t: Vector3 (the
// point the photograph is thrown from, if not p), veg: how much is grown over (0..1) }. Edges that turn by more than `crease` stay sharp;
// each cell is split along its shorter diagonal, so that ridges run where the shape puts them.
export function rockGrid(nu, nv, at, { crease = 34, flip = false } = {}) {
  const W = nu + 1, n = W * (nv + 1);
  const P = new Float32Array(n * 3), C = new Float32Array(n * 3), T = new Float32Array(n * 3), G = new Float32Array(n);
  const out = { p: new THREE.Vector3(), c: new THREE.Color(), t: new THREE.Vector3(), veg: 0 };
  let anyT = false, anyG = false;
  for (let j = 0; j <= nv; j++) {
    for (let i = 0; i <= nu; i++) {
      out.t.set(NaN, 0, 0);
      out.veg = 0;
      at(i / nu, j / nv, out);
      G[j * W + i] = out.veg;
      anyG ||= out.veg > 0;
      const k = (j * W + i) * 3;
      P[k] = out.p.x; P[k + 1] = out.p.y; P[k + 2] = out.p.z;
      C[k] = out.c.r; C[k + 1] = out.c.g; C[k + 2] = out.c.b;
      if (Number.isNaN(out.t.x)) { T[k] = P[k]; T[k + 1] = P[k + 1]; T[k + 2] = P[k + 2]; } else { anyT = true; T[k] = out.t.x; T[k + 1] = out.t.y; T[k + 2] = out.t.z; }
    }
  }
  // triangles, two to a cell
  const tris = nu * nv * 2, idx = new Uint32Array(tris * 3);
  const d2 = (a, b) => (P[a * 3] - P[b * 3]) ** 2 + (P[a * 3 + 1] - P[b * 3 + 1]) ** 2 + (P[a * 3 + 2] - P[b * 3 + 2]) ** 2;
  let q = 0;
  for (let j = 0; j < nv; j++) {
    for (let i = 0; i < nu; i++) {
      const a = j * W + i, b = a + 1, c = a + W, d = c + 1;
      const six = d2(a, d) < d2(b, c) ? [a, b, d, a, d, c] : [a, b, c, b, d, c];
      for (let k = 0; k < 6; k++) idx[q++] = six[flip ? k - (k % 3) + [0, 2, 1][k % 3] : k];
    }
  }
  // face normals, and which faces meet at each point
  const F = new Float32Array(tris * 3), head = new Int32Array(n).fill(-1), next = new Int32Array(tris * 3);
  for (let t = 0; t < tris; t++) {
    const a = idx[t * 3] * 3, b = idx[t * 3 + 1] * 3, c = idx[t * 3 + 2] * 3;
    const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2];
    const vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, l = Math.hypot(x, y, z) || 1;
    F[t * 3] = x / l; F[t * 3 + 1] = y / l; F[t * 3 + 2] = z / l;
    for (let k = 0; k < 3; k++) { const v = idx[t * 3 + k], at3 = t * 3 + k; next[at3] = head[v]; head[v] = at3; }
  }
  const limit = Math.cos((crease * Math.PI) / 180);
  const pos = new Float32Array(tris * 9), nor = new Float32Array(tris * 9), col = new Float32Array(tris * 9), rock = anyT ? new Float32Array(tris * 9) : null;
  const green = anyG ? new Float32Array(tris * 3) : null;
  for (let t = 0; t < tris; t++) {
    const fx = F[t * 3], fy = F[t * 3 + 1], fz = F[t * 3 + 2];
    for (let k = 0; k < 3; k++) {
      const v = idx[t * 3 + k];
      let x = 0, y = 0, z = 0;
      for (let e = head[v]; e >= 0; e = next[e]) {
        const u = (e / 3) | 0, ax = F[u * 3], ay = F[u * 3 + 1], az = F[u * 3 + 2];
        if (ax * fx + ay * fy + az * fz > limit) { x += ax; y += ay; z += az; }
      }
      const l = Math.hypot(x, y, z) || 1, o = t * 9 + k * 3;
      nor[o] = x / l; nor[o + 1] = y / l; nor[o + 2] = z / l;
      for (let c = 0; c < 3; c++) { pos[o + c] = P[v * 3 + c]; col[o + c] = C[v * 3 + c]; if (rock) rock[o + c] = T[v * 3 + c]; }
      if (green) green[t * 3 + k] = G[v];
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  if (rock) g.setAttribute('rockAt', new THREE.BufferAttribute(rock, 3));
  if (green) g.setAttribute('veg', new THREE.BufferAttribute(green, 1));
  g.computeBoundingSphere();
  g.computeBoundingBox();
  return g;
}
