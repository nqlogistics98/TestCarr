// Living vegetation: procedurally grown trees carrying photographed leaf, needle, blossom and
// frond cards (assets/foliage, built by tools/impostors.mjs), swayed by the wind, drawn with
// three levels of detail: full tree, light tree, and a lit billboard baked from the tree itself.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { hash } from './road.js';
import atlas from '../assets/foliage/atlas.json';

/* ---------- wind ---------- */
// uWind: 0 calm .. 1 storm, set by the caller. uWindTime advances by itself.
export const wind = { uWindTime: { value: 0 }, uWind: { value: 0.35 } };

// sway = (trunk bend, limb swing, leaf flutter, flutter phase), all in the plant's own units.
// Trunk and limbs move by where a point is, so leaves stay on their branches; every cluster of
// leaves or blossom then trembles on its own beat. Gusts cross the land as waves.
const WIND_PARS = /* glsl */ `
attribute vec4 sway;
uniform float uWindTime, uWind;
vec3 vegWind(vec3 p) {
  vec3 ix = vec3(1., 0., 0.), iz = vec3(0., 0., 1.), at = vec3(0.);
  #ifdef USE_INSTANCING
    ix = instanceMatrix[0].xyz; iz = instanceMatrix[2].xyz; at = instanceMatrix[3].xyz;
  #endif
  float seed = fract(sin(ix.x * 12.9898 + ix.z * 78.233 + iz.x * 37.719) * 43758.5453) * 6.2832;
  vec3 blow = vec3(.86, 0., .5);
  vec3 d = vec3(dot(normalize(ix), blow), 0., dot(normalize(iz), blow));
  float t = uWindTime, s = .3 + 1.05 * uWind;   // never quite still
  float travel = at.x * .061 + at.z * .043;
  float gust = .68 + .34 * sin(t * .83 - travel + seed * .3) * sin(t * .31 - travel * .5) + .22 * sin(t * 1.47 - travel * 1.9 + seed);
  float here = dot(p.xz, vec2(3.7, 2.9)) + p.y * 2.1;
  p += d * sway.x * s * (.014 * gust + .009 * sin(t * (1.15 + .09 * seed) + seed));
  p += d * sway.y * s * (.011 * gust + .013 * sin(t * 1.85 + here + seed));
  p.y += sway.y * s * .011 * sin(t * 2.45 + here * 1.6 + seed * 2.);
  p.xz += vec2(-d.z, d.x) * sway.y * s * .006 * sin(t * 1.4 + here * 1.2 + seed * 3.);
  float ph = sway.w * 6.2832 + seed;
  p += sway.z * s * (.45 + .55 * gust) * .0046
    * vec3(sin(t * 4.1 + ph * 7.), .8 * sin(t * 5.3 + ph * 11.), sin(t * 3.6 + ph * 3.));
  return p;
}`;

function addWind(sh) {
  Object.assign(sh.uniforms, wind);
  sh.vertexShader = sh.vertexShader
    .replace('#include <common>', `#include <common>\n${WIND_PARS}`)
    .replace('#include <begin_vertex>', '#include <begin_vertex>\n transformed = vegWind(transformed);');
}

// Screen-door cross-fade between levels of detail: positive keeps that share, negative the rest.
function addFade(sh) {
  sh.vertexShader = sh.vertexShader
    .replace('#include <common>', '#include <common>\nattribute float aFade; varying float vFade;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\n vFade = aFade;');
  sh.fragmentShader = sh.fragmentShader
    .replace('#include <common>', '#include <common>\nvarying float vFade;')
    .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
      {
        float n = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
        if (vFade >= 0. ? n >= vFade : n < -vFade) discard;
      }`);
}

// photographed bark, its furrows a little deeper and its ridges a little lighter than the flat picture
const BARK_DEPTH = `#include <map_fragment>
  {
    float lum = dot(diffuseColor.rgb, vec3(.2126, .7152, .0722));
    diffuseColor.rgb *= clamp(pow(lum / .13 + .001, .45), .55, 1.6);
  }`;

// light coming through leaves and petals when the sun is behind them
const TRANSLUCENCY = `#include <lights_fragment_end>
  #if NUM_DIR_LIGHTS > 0
    {
      float back = pow(saturate(dot(geometryViewDir, -directionalLights[0].direction)), 3.);
      float wrap = saturate(-dot(normal, directionalLights[0].direction) * .5 + .5);
      // what comes through a green leaf is yellower than what bounces off it
      reflectedLight.directDiffuse += diffuseColor.rgb * directionalLights[0].color * RECIPROCAL_PI
        * (back * 1.25 + wrap * .26) * (diffuseColor.r > diffuseColor.g ? vec3(1.) : vec3(1.22, 1.16, .55));
    }
  #endif`;

// Cherry blossom (the atlas box x < 1024, 1024 <= y < 1536, see tools/impostors.mjs). Petals are thin,
// so light comes through into the shaded side of the crown; and blue sky or moonlight on pink must
// never read as purple: in shade and at night blossom looks pale pink to pearl grey.
const BLOSSOM_PARS = /* glsl */ `
vec3 blossomLight(vec3 c, vec3 albedo, vec3 view) {
  vec3 sunC = vec3(0.);
  float back = 0.;
  #if NUM_DIR_LIGHTS > 0
    sunC = directionalLights[0].color;
    back = pow(saturate(dot(view, -directionalLights[0].direction)), 3.);
  #endif
  c += albedo * sunC * (.05 + .09 * back);
  // petals pass light on from flower to flower: the shaded side never sinks to grey
  c = sqrt(c * c + pow(albedo * sunC * .13, vec3(2.)));
  float dim = saturate((sunC.b - sunC.r) / max(sunC.b, 1e-4) * 1.8);
  // pale pink always; under a warm lamp at night it may stay warm
  c.b = clamp(c.b, c.g * mix(.93, .94, dim), c.g * 1.06);
  // moonlight alone would turn it grey-green: keep the faint pink the eye knows is there
  c.r = clamp(c.r, c.g * mix(1.06, 1.15, dim), c.g * mix(1.24, 1.32, dim));
  c *= 1. + .04 * dim;
  return mix(c, vec3(dot(c, vec3(.2126, .7152, .0722))) * vec3(1.07, .99, 1.), dim * .3);
}`;

// Snow and rain (added later by weatherize) judge how much a surface faces the sky by its normal.
// Foliage lends it a clumpy one for that moment, so snow lies in tufts all through the crown
// instead of capping its upper half.
function addSettling(sh, uv) {
  sh.fragmentShader = sh.fragmentShader
    .replace('#include <common>', `#include <common>
      float vegHash(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
      float vegValue(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
        return mix(mix(vegHash(i), vegHash(i + vec2(1., 0.)), f.x), mix(vegHash(i + vec2(0., 1.)), vegHash(i + 1.), f.x), f.y); }`)
    .replace('#include <lights_physical_fragment>', `
      vec3 litNormal = normal;
      {
        vec3 up = normalize((viewMatrix * vec4(0., 1., 0., 0.)).xyz);
        float clump = vegValue(${uv} * 70.) * .65 + vegValue(${uv} * 230.) * .35;
        float lie = clamp(.34 + (clump - .5) * 1.7 + dot(normal, up) * .36, 0., 1.);
        vec3 level = normalize(normal - up * dot(normal, up) + 1e-4);
        normal = normalize(up * lie + level * sqrt(1. - lie * lie));
      }
      #include <lights_physical_fragment>`)
    .replace('#include <lights_fragment_begin>', 'normal = litNormal;\n#include <lights_fragment_begin>');
}

// Cherry bark: rows of short pale lenticels round the trunk, deep contrast and crusts of lichen. It is a
// grey-brown, never black: under its own crown it is lit by all that pale blossom (see below).
const CHERRY_BARK = `#include <map_fragment>
  {
    float lum = dot(diffuseColor.rgb, vec3(.2126, .7152, .0722));
    diffuseColor.rgb = mix(vec3(lum), diffuseColor.rgb, .62) * clamp(pow(lum / .15, 1.15), .72, 2.1);
    vec2 g = vMapUv * vec2(4., 17.);
    // no two rows run quite level
    g.y += .35 * sin(vMapUv.x * 9. + vMapUv.y * 4.) + .2 * sin(vMapUv.x * 23. - vMapUv.y * 7.);
    float row = floor(g.y);
    g.x += fract(sin(row * 91.7) * 43758.5);
    float h = fract(sin(floor(g.x) * 12.9 + row * 78.2) * 43758.5);
    float len = fract(h * 17.3);
    float dash = step(.68, h) * (1. - smoothstep(.06, .2, abs(fract(g.y) - .5))) * (1. - smoothstep(.1 + .25 * len, .2 + .3 * len, abs(fract(g.x) - .5)));
    float near = 1. - smoothstep(.3, .9, fwidth(g.y));
    diffuseColor.rgb *= 1. + (dash * .8 - .05) * near;
    vec2 q = vMapUv * vec2(3., 5.);
    float crust = sin(q.x * 6.2832 + sin(q.y * 2.3) * 2.) * sin(q.y * 1.7 + q.x * 3.1) + .35 * sin(q.x * 25.1327 + q.y * 11.);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.2, .22, .18) * (.6 + lum * 3.), smoothstep(.55, .95, crust) * .55);
  }`;

export function plantMaterial(opts, { leaves = false, fade = false, cherry = false, bark = false } = {}) {
  const m = new THREE.MeshStandardMaterial({ roughness: leaves ? 0.78 : 0.95, envMapIntensity: leaves ? 0.55 : 0.7, ...opts });
  m.onBeforeCompile = (sh) => {
    addWind(sh);
    if (fade) addFade(sh);
    if (cherry) {
      sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', CHERRY_BARK)
        // light thrown down by the petals and up by the fallen ones fills the shade under the crown
        .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
          reflectedLight.indirectDiffuse *= vec3(2.0, 1.75, 1.7);
          #if NUM_DIR_LIGHTS > 0
            reflectedLight.indirectDiffuse += diffuseColor.rgb * directionalLights[0].color * RECIPROCAL_PI * .06;
          #endif`);
    }
    else if (bark) sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', BARK_DEPTH);
    // foliage is lit as a rounded volume, so back faces must not flip their normals
    if (leaves) {
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal = normalize(vNormal);\n nonPerturbedNormal = normal;')
        .replace('#include <lights_fragment_end>', TRANSLUCENCY)
        .replace('#include <lights_physical_pars_fragment>', `#include <lights_physical_pars_fragment>\n${BLOSSOM_PARS}`)
        // a card seen edge on would draw a hard line across the crown: let it melt away
        .replace('#include <alphatest_fragment>', `
          float blossom = step(vMapUv.x, .25) * step(${(1024 / atlas.height).toFixed(5)}, vMapUv.y) * step(vMapUv.y, ${(1536 / atlas.height).toFixed(5)});
          {
            vec3 flatN = normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition)));
            diffuseColor.a *= smoothstep(.02, mix(.13, .3, blossom), abs(dot(flatN, normalize(vViewPosition))));
          }
          #include <alphatest_fragment>`)
        .replace('#include <opaque_fragment>', `
          if (blossom > .5) outgoingLight = blossomLight(outgoingLight, diffuseColor.rgb, geometryViewDir);
          #include <opaque_fragment>`);
      addSettling(sh, '(vMapUv * vec2(2., 1.))');
    }
  };
  m.customProgramCacheKey = () => `veg2${leaves ? '-leaf' : ''}${fade ? '-fade' : ''}${cherry ? '-cherry' : ''}${bark ? '-bark' : ''}`;
  return m;
}

export function depthMaterial() {
  const m = new THREE.MeshDepthMaterial();
  m.onBeforeCompile = addWind;
  m.customProgramCacheKey = () => 'veg2-depth';
  return m;
}

// Wind weights for scanned ground plants (grass, ferns): the taller a point, the more it moves.
export function swayByHeight(geometry, amount = 6) {
  geometry.computeBoundingBox();
  const top = Math.max(0.01, geometry.boundingBox.max.y);
  const p = geometry.attributes.position, sway = new Float32Array(p.count * 4);
  for (let i = 0; i < p.count; i++) {
    const t = Math.max(0, p.getY(i) / top);
    sway.set([t * t * top * amount, 0, t * top * 1.5, hash(Math.round(p.getX(i) * 9) + p.getZ(i) * 3) * 0.3], i * 4);
  }
  geometry.setAttribute('sway', new THREE.BufferAttribute(sway, 4));
  return geometry;
}

/* ---------- card atlas ---------- */
// Each level is the one below halved, colours weighted by their alpha so that nothing picks up the colour
// of empty texels; empty texels then take the colour of their surroundings. Whole texels are read as one
// number (little-endian: alpha is the top byte): ten million of them make this part of the start-up.
function mipChain(levels) {
  while (levels.at(-1).width > 1) {
    const { data, width, height } = levels.at(-1);
    const w = Math.max(1, width >> 1), h = Math.max(1, height >> 1), out = new Uint8Array(w * h * 4);
    const from = new Uint32Array(data.buffer), to = new Uint32Array(out.buffer);
    const down = height > 1 ? width : 0;
    for (let y = 0; y < h; y++) {
      let a = y * (height > 1 ? 2 : 1) * width;
      for (let x = 0, o = y * w; x < w; x++, o++, a += 2) {
        const p = from[a], q = from[a + 1], r = from[a + down], s = from[a + down + 1];
        const wa = p >>> 24, wb = q >>> 24, wc = r >>> 24, wd = s >>> 24, sum = wa + wb + wc + wd;
        if (!sum) continue; // nothing there: filled from the level above, below
        const red = ((p & 255) * wa + (q & 255) * wb + (r & 255) * wc + (s & 255) * wd) / sum | 0;
        const green = (((p >>> 8) & 255) * wa + ((q >>> 8) & 255) * wb + ((r >>> 8) & 255) * wc + ((s >>> 8) & 255) * wd) / sum | 0;
        const blue = (((p >>> 16) & 255) * wa + ((q >>> 16) & 255) * wb + ((r >>> 16) & 255) * wc + ((s >>> 16) & 255) * wd) / sum | 0;
        to[o] = red | (green << 8) | (blue << 16) | ((sum >> 2) << 24);
      }
    }
    levels.push({ data: out, width: w, height: h });
  }
  for (let l = levels.length - 2; l >= 0; l--) {
    const { data, width, height } = levels[l], up = levels[l + 1];
    const own = new Uint32Array(data.buffer), over = new Uint32Array(up.data.buffer);
    for (let y = 0, i = 0; y < height; y++) {
      const row = Math.min(up.height - 1, y >> 1) * up.width;
      for (let x = 0; x < width; x++, i++) {
        const texel = own[i];
        if (texel >>> 24 > 8) continue;
        own[i] = (over[row + Math.min(up.width - 1, x >> 1)] & 0xffffff) | (texel & 0xff000000);
      }
    }
  }
  return levels;
}

// Mipmaps that keep cut-out foliage as dense far away as it is up close, with no dark fringes.
export function atlasTexture(image) {
  const { width: wide, height: high } = atlas;
  const canvas = document.createElement('canvas');
  canvas.width = wide;
  canvas.height = high;
  const g = canvas.getContext('2d', { willReadFrequently: true });
  g.drawImage(image, 0, 0, wide, high);
  const levels = [{ data: new Uint8Array(g.getImageData(0, 0, wide, high).data.buffer), width: wide, height: high }];

  mipChain(levels);
  // scale each level's alpha so every cell covers as much as at full size
  const hist = new Uint32Array(256);
  for (const [x, y, w, h] of Object.values(atlas.cells)) {
    const count = (level) => {
      const { data, width } = levels[level];
      hist.fill(0);
      for (let j = y >> level; j < (y + h) >> level; j++) {
        for (let i = x >> level; i < (x + w) >> level; i++) hist[data[(j * width + i) * 4 + 3]]++;
      }
      return ((h >> level) * (w >> level));
    };
    const total = count(0);
    let covered = 0;
    for (let a = 128; a < 256; a++) covered += hist[a];
    const coverage = covered / total;
    for (let l = 1; l < levels.length && (w >> l) >= 4; l++) {
      const n = count(l);
      let sum = 0, t = 255;
      while (t > 1 && sum < coverage * n) sum += hist[t--];
      const scale = Math.min(3.5, Math.max(1, 128 / (t + 1)));
      const { data, width } = levels[l];
      for (let j = y >> l; j < (y + h) >> l; j++) {
        for (let i = x >> l; i < (x + w) >> l; i++) {
          const o = (j * width + i) * 4 + 3;
          data[o] = Math.min(255, data[o] * scale);
        }
      }
    }
  }
  const t = new THREE.DataTexture(levels[0].data, wide, high);
  t.mipmaps = levels;
  t.generateMipmaps = false;
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}

/* ---------- geometry building ---------- */
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0);
const WHITE = new THREE.Color(1, 1, 1);
const clamp01 = (t) => Math.min(1, Math.max(0, t));
const lerp = (a, b, t) => a + (b - a) * t;

function random(seed) {
  let n = seed * 977 + 13;
  const next = () => hash(n++);
  next.range = (a, b) => a + next() * (b - a);
  return next;
}

class Builder {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.s = []; this.i = []; }
  vertex(p, n, u, v, c, sway) {
    this.p.push(p.x, p.y, p.z);
    this.n.push(n.x, n.y, n.z);
    this.u.push(u, v);
    this.c.push(c[0], c[1], c[2]);
    this.s.push(sway[0], sway[1], sway[2], sway[3]);
    return this.p.length / 3 - 1;
  }
  grid(first, rows, cols) {
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const a = first + r * (cols + 1) + c, b = a + 1, d = a + cols + 1, e = d + 1;
        this.i.push(a, b, d, b, e, d);
      }
    }
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('sway', new THREE.Float32BufferAttribute(this.s, 4));
    g.setIndex(this.i);
    return g;
  }
}

const bend = (y) => clamp01(y) ** 2;

// A tapering limb along a smooth curve. radius(t) in plant units, swing = how freely it bobs.
// foot: rings crowd towards the near end; flare: how far the foot spreads into root ridges that run down
// into the soil, so that a tree grows out of the ground instead of standing on it; collar: the swelling
// where a bough leaves its parent; moss: how green the damp side of the foot has grown.
function limb(b, curve, radius, sides, segments, { tint = [1, 1, 1], swing = 0, swayAt, phase = 0, repeat = 1, stiff = 1, lumps = 0, crook = 0, foot = false, flare = 0, collar = 0, moss = 0 } = {}) {
  const frames = curve.computeFrenetFrames(segments, false);
  const length = curve.getLength();
  const first = b.p.length / 3;
  const p = V(), n = V();
  for (let i = 0; i <= segments; i++) {
    const t = foot ? (i / segments) ** 1.7 : i / segments, c = curve.getPointAt(t);
    const r = radius(t) * (1 + collar * Math.max(0, 1 - t * 6) ** 2);
    // old boughs grow in kinks, not in smooth bends (the ends stay where the next piece joins)
    if (crook) {
      const k = crook * r * Math.sin(t * Math.PI);
      c.addScaledVector(frames.normals[i], k * Math.sin(t * 8.5 + phase * 43)).addScaledVector(frames.binormals[i], k * Math.sin(t * 12.5 + phase * 17));
    }
    const around = Math.max(1, Math.round((6.283 * radius(0.3)) / 0.07));
    for (let j = 0; j <= sides; j++) {
      const a = (j / sides) * Math.PI * 2;
      n.copy(frames.normals[i]).multiplyScalar(Math.cos(a)).addScaledVector(frames.binormals[i], Math.sin(a)).normalize();
      // old bark is never round: knots, ridges and, at the foot, the start of the roots
      const knot = lumps && lumps * (Math.sin(a * 3 + t * 21 + phase * 40) * 0.5 + Math.sin(a * 5 - t * 37) * 0.3 + Math.sin(a * 2 + t * 61) * 0.2);
      p.copy(c).addScaledVector(n, r * (1 + knot));
      if (flare) {
        const low = 1 - clamp01(c.y / (radius(0.2) * 3.2));
        if (low > 0) {
          // five ridges, no two alike, each dipping into the earth as it goes out
          const ridge = Math.max(0, Math.cos(a * 5 + phase * 40 + Math.sin(a * 2 + phase * 7) * 0.9)) ** 3 * (0.65 + 0.35 * Math.sin(a * 2 + phase * 23));
          const out = flare * r * low * low * (0.2 + 1.5 * ridge);
          p.addScaledVector(n, out);
          p.y -= out * 0.3 * ridge;
          n.y += low * (0.35 + ridge * 0.5);
          n.normalize();
        }
      }
      // bark darkens towards the ground and inside the crown
      const shade = lerp(0.72, 1, clamp01(p.y * 6));
      // moss climbs the foot on its damp side, in ragged tongues
      const green = moss && moss * clamp01(1.15 - p.y * 11) * clamp01(0.35 + 0.65 * (n.x * 0.8 - n.z * 0.6) + 0.35 * Math.sin(a * 7 + p.y * 190 + phase * 30));
      b.vertex(p, n, (j / sides) * around, t * length * 9 * repeat,
        [tint[0] * shade * (1 - 0.3 * green), tint[1] * shade * (1 + 0.1 * green), tint[2] * shade * (1 - 0.55 * green)],
        [bend(p.y) * stiff, swayAt ? swayAt(p) : swing * t * t, 0, phase]);
    }
  }
  b.grid(first, segments, sides);
}

// One photographed card: starts at `base`, grows along `dir`, facing roughly `face`.
function card(b, cell, base, dir, len, width, opts) {
  // curl arches the card along its length (needs two rows); lobe: the clump it belongs to, which shades it
  // as one rounded mass; facet: how much its own facing shows in the light
  const { face = UP, roll = 0, droop = 0, fold = 0, rows = 1, cols = 1, volume, tint = [1, 1, 1], swing = 0, swayAt, flutter = 1, phase = 0, along = false, stiff = 1, spine, curl = 0, lobe, facet = 0.28 } = opts;
  const [x, y, w, h] = atlas.cells[cell];
  const inset = 2;
  const d = dir.clone().normalize();
  const normal = face.clone().addScaledVector(d, -face.dot(d));
  if (normal.lengthSq() < 1e-6) normal.set(1, 0, 0).addScaledVector(d, -d.x);
  normal.normalize().applyAxisAngle(d, roll);
  const side = d.clone().cross(normal).normalize();
  const first = b.p.length / 3;
  const p = V(), n = V(), bough = V();
  for (let r = 0; r <= rows; r++) {
    const t = r / rows;
    for (let c = 0; c <= cols; c++) {
      const s = c / cols - 0.5;
      p.copy(base).addScaledVector(d, len * t).addScaledVector(side, s * width)
        .addScaledVector(normal, -fold * Math.abs(s) * width + curl * len * (1 - (2 * t - 1) ** 2));
      p.y -= droop * len * t * t;
      // shade and normal come from the crown as a whole, not from the flat card
      let ao = 1, blush = 1;
      if (volume) {
        n.copy(p).sub(volume.centre).divide(volume.radii);
        const depth = n.length();
        ao = lerp(volume.core ?? 0.42, 1.08, clamp01((depth - 0.25) / 0.8)) * lerp(volume.under ?? 0.74, 1.05, clamp01(n.y * 0.6 + 0.6));
        // deep inside a blossom crown the light is warmer and pinker, not just darker
        if (volume.blush) blush = lerp(1 - volume.blush, 1, clamp01((depth - 0.35) / 0.6));
        n.normalize();
        n.y += 0.35;
        n.addScaledVector(normal, normal.dot(n) < 0 ? -facet : facet).normalize();
      } else n.copy(normal);
      // the leaves of one bough catch the light on top and shade one another underneath
      if (lobe) {
        bough.copy(p).sub(lobe.p);
        const lift = clamp01(0.5 + bough.y / (lobe.r * 1.5));
        ao *= lerp(0.7, 1.14, lift);
        n.addScaledVector(bough.normalize(), 0.85).normalize();
      }
      // blossom lies on its bough in a thick pad: bright on top, shaded and pinker underneath
      if (spine) {
        bough.copy(p).sub(spine);
        const lift = clamp01(0.5 + bough.y / 0.13);
        ao *= lerp(0.7, 1.12, lift);
        blush *= lerp(0.955, 1, lift);
        bough.y = bough.y * 1.7 + 0.015;
        n.addScaledVector(bough.normalize(), 1.15).normalize();
      }
      const u = along ? x + inset + t * (w - 2 * inset) : x + inset + (s + 0.5) * (w - 2 * inset);
      const v = along ? y + inset + (s + 0.5) * (h - 2 * inset) : y + inset + (1 - t) * (h - 2 * inset);
      b.vertex(p, n, u / atlas.width, v / atlas.height, [tint[0] * ao, tint[1] * ao * blush, tint[2] * ao * blush],
        [bend(p.y) * stiff, swayAt ? swayAt(p) : swing * (0.35 + 0.65 * t), flutter * t, phase]);
    }
  }
  b.grid(first, rows, cols);
}

const dirFrom = (yaw, pitch) => V(Math.cos(yaw) * Math.cos(pitch), Math.sin(pitch), Math.sin(yaw) * Math.cos(pitch));
const curve3 = (...pts) => new THREE.CatmullRomCurve3(pts);
const shade = (rnd, base, spread = 0.12) => {
  const k = 1 + rnd.range(-spread, spread);
  return [base[0] * k * (1 + rnd.range(-spread, spread) * 0.5), base[1] * k, base[2] * k * (1 + rnd.range(-spread, spread) * 0.5)];
};

/* ---------- species (all one unit tall) ---------- */
function conifer(seed, lod) {
  const rnd = random(seed), wood = new Builder(), leaves = new Builder();
  const lean = () => rnd.range(-0.012, 0.012);
  const trunk = curve3(V(0, -0.03, 0), V(lean(), 0.3, lean()), V(lean(), 0.62, lean()), V(0, 0.9, 0));
  const bark = [0.9, 0.82, 0.72];
  limb(wood, trunk, (t) => 0.026 * (1 - t) ** 0.9 + 0.0025 + 0.012 * Math.max(0, 1 - t * 14), lod ? 5 : 20, lod ? 4 : 12, { tint: bark, foot: !lod, flare: lod ? 0 : 0.7, lumps: 0.07, moss: 0.8 });

  const spread = rnd.range(0.27, 0.34), from = rnd.range(0.1, 0.19);
  const volume = { centre: V(0, 0.45, 0), radii: V(spread * 0.95, 0.56, spread * 0.95), core: 0.36 };
  const whorls = 21, per = 6;
  for (let w = 0; w < whorls; w++) {
    const t = from + (w / whorls) * (0.86 - from) + rnd.range(-0.014, 0.014);
    const reach = spread * Math.pow(clamp01(1 - (t - from) / (1.04 - from)), 0.82) + 0.035;
    for (let i = 0; i < per; i++) {
      if (rnd() < 0.07) continue;
      const yaw = w * 2.4 + (i / per) * Math.PI * 2 + rnd.range(-0.45, 0.45);
      const len = reach * rnd.range(0.72, 1.18);
      const pitch = lerp(-0.28, 0.62, t) + rnd.range(-0.16, 0.16);
      const at = trunk.getPointAt(clamp01(t + rnd.range(-0.012, 0.012)));
      const tint = shade(rnd, [0.92, 1.0, 0.95]);
      const phase = rnd();
      const cell = rnd() < 0.5 ? 'fir_a' : 'fir_b';
      const roll = rnd.range(0, 1), under = rnd.range(-0.35, 0.35), hang = rnd.range(1.0, 1.5);
      // the middle distance keeps two boughs in three of the same tree, each a little broader
      if (lod && (i + w) % 3 === 2) continue;
      card(leaves, cell, at, dirFrom(yaw, pitch), len * 1.08, len * (lod ? 1.45 : 0.8), {
        roll: lerp(0.2, lod ? 1.3 : 0.6, roll) * (i % 2 ? 1 : -1), droop: lerp(0.34, 0.06, t), rows: lod ? 1 : 2, volume, tint, swing: len * 2.6, phase,
      });
      // a second, hanging spray gives the bough depth seen from the side
      if (!lod) {
        card(leaves, cell, at, dirFrom(yaw + under, pitch - 0.22), len * 0.82, len * 0.55, {
          roll: hang * (i % 2 ? -1 : 1), droop: 0.3, volume, tint, swing: len * 2.6, phase,
        });
      }
    }
  }
  const spin = rnd.range(0, 3);
  for (let i = 0; i < 3; i++) {
    card(leaves, 'fir_tip', V(0, 0.73, 0), UP, 0.29, 0.19, { face: dirFrom(spin + (i * Math.PI) / 3, 0), volume, tint: [1, 1.08, 1], swing: 0.25, flutter: 0.6 });
  }
  return { wood, leaves };
}

// Crown clumps: cards gather around a number of centres, leaving natural gaps between them.
// squash flattens each clump into a layer; lay turns the leaves face up, as maples hold theirs.
// lod: the middle distance keeps three in ten of the very same cards, drawn larger, so that the
// crown does not change shape as the car comes near.
function clumps(leaves, rnd, { centres, volume, count, size, cell, tint, spray = 0.12, tight = 1, flutter = 1.3, fold = 0, squash = 0.72, lay = 0, lod = 0 }) {
  for (let i = 0; i < count; i++) {
    const c = centres[i % centres.length];
    const off = dirFrom(rnd.range(0, 6.283), Math.asin(rnd.range(-0.85, 1))).multiplyScalar(c.r * Math.pow(rnd(), 0.45) * tight);
    off.y *= squash;
    const at = c.p.clone().add(off);
    const out = at.clone().sub(volume.centre).normalize();
    const dir = dirFrom(rnd.range(0, 6.283), rnd.range(-0.5, 0.9) * (1 - lay * 0.7)).addScaledVector(out, 0.9);
    const len = size * rnd.range(0.75, 1.25);
    const face = out.clone().addScaledVector(dirFrom(rnd.range(0, 6.283), rnd.range(-0.4, 1.2)), 0.9);
    face.y += lay * 2;
    const picture = typeof cell === 'function' ? cell(at) : cell;
    const roll = rnd.range(-0.5, 0.5), tone = shade(rnd, tint, spray), phase = c.phase + rnd.range(0, 0.15);
    const droop = rnd.range(0, 0.18), curl = rnd.range(-0.2, 0.2);
    if (lod && hash(i * 13.17 + 4.2) >= 0.3) continue;
    const long = lod ? len * 1.72 : len;
    card(leaves, picture, at.addScaledVector(dir.clone().normalize(), -long * 0.45), dir, long, long, {
      face, roll, volume, tint: tone, swing: 0.5 + c.p.distanceTo(volume.centre), phase,
      rows: lod ? 1 : 2, flutter, fold, droop, curl: lod ? 0 : curl, lobe: { p: c.p, r: c.r + size * 0.4 }, facet: 0.5,
    });
  }
}

// Trunk forking into limbs and twigs, with leaves clumped where the twigs end.
function broadleaf(seed, lod, style) {
  // both levels of detail take the same numbers from the stream, so they are the same tree
  const rnd = random(seed), wood = new Builder(), leaves = new Builder();
  const { fork, spread, crown, high, limbs, cell, cards, size, tint, spray, trunkR, core = 0.4, twisty = 0.035, droop = 0, squash, lay, bark = [1, 1, 1], pick: choose, extra } = style;
  const j = (a) => rnd.range(-a, a);
  const top = V(j(0.04), fork, j(0.04));
  // short trunks take proportionally smaller kinks
  const kink = twisty * Math.min(1, fork * 2.4);
  const trunk = curve3(V(0, -0.03, 0), V(j(kink), fork * 0.45, j(kink)), V(top.x * 0.6 + j(kink), fork * 0.78, top.z * 0.6 + j(kink)), top);
  limb(wood, trunk, (t) => trunkR * (1 - t * 0.32) + trunkR * 0.7 * Math.max(0, 1 - t * 8), lod ? 6 : 20, lod ? 3 : 10, { tint: bark, foot: !lod, flare: lod ? 0 : 0.85, lumps: 0.11, moss: 0.65 });

  const volume = { centre: V(0, crown, 0), radii: V(spread, high, spread), core };
  const centres = [{ p: V(j(0.06), crown + high * 0.72, j(0.06)), r: spread * 0.5, phase: rnd() }];
  const turn = rnd.range(0, 6);
  for (let i = 0; i < limbs; i++) {
    const yaw = turn + (i / limbs) * Math.PI * 2 + j(0.45);
    const reach = rnd.range(0.66, 0.98);
    const rise = i % 2 ? rnd.range(-0.1, 0.35) : rnd.range(0.2, 0.75);
    const end = V(Math.cos(yaw) * spread * reach * (1 - Math.max(0, rise) * 0.35), crown + high * rise, Math.sin(yaw) * spread * reach * (1 - Math.max(0, rise) * 0.35));
    const start = trunk.getPointAt(rnd.range(0.82, 1));
    const mid = start.clone().lerp(end, 0.45).add(V(j(twisty * 1.5), high * rnd.range(0.08, 0.3), j(twisty * 1.5)));
    end.y -= droop;
    const path = curve3(start, mid, start.clone().lerp(end, 0.78).add(V(j(twisty), high * 0.1, j(twisty))), end);
    const phase = rnd();
    limb(wood, path, (t) => trunkR * 0.55 * (1 - t) + 0.0035, lod ? 4 : 7, lod ? 3 : 8, { swing: 0.45, phase, repeat: 1.4, tint: bark, collar: lod ? 0 : 0.5, lumps: 0.1, crook: lod ? 0 : 0.5 });
    centres.push({ p: end, r: spread * rnd.range(0.3, 0.46), phase });
    for (let k = 0; k < 3; k++) {
      const from = path.getPointAt(0.32 + k * 0.22);
      const yaw2 = yaw + (k % 2 ? 1 : -1) * rnd.range(0.5, 1.5);
      const tip = from.clone().add(V(Math.cos(yaw2) * spread * rnd.range(0.2, 0.45), high * rnd.range(-0.1, 0.55) - droop * 0.5, Math.sin(yaw2) * spread * rnd.range(0.2, 0.45)));
      const elbow = from.clone().lerp(tip, 0.5).add(V(j(0.02), high * 0.09, j(0.02)));
      if (!lod) limb(wood, curve3(from, elbow, tip), (t) => trunkR * 0.2 * (1 - t) + 0.0022, 5, 4, { swing: 0.6, phase, repeat: 2, tint: bark, collar: 0.6 });
      centres.push({ p: tip, r: spread * rnd.range(0.24, 0.36), phase });
    }
  }
  clumps(leaves, rnd, {
    centres, volume, count: cards, size, tint, spray, squash, lay, lod,
    cell: choose ? (at) => choose(at, rnd) : cell.length > 1 ? () => cell[rnd() < 0.7 ? 0 : 1] : cell[0],
  });
  extra?.({ wood, leaves, rnd, lod, centres, trunk, volume });
  return { wood, leaves };
}

const BROAD = [
  { fork: 0.34, spread: 0.36, crown: 0.64, high: 0.34, limbs: 6, cell: ['broad_b', 'broad_a'], cards: 330, size: 0.135, tint: [1.02, 1.08, 0.98], trunkR: 0.028 },
  { fork: 0.27, spread: 0.43, crown: 0.6, high: 0.36, limbs: 7, cell: ['broad_a', 'broad_b'], cards: 370, size: 0.14, tint: [1.0, 1.06, 0.92], trunkR: 0.035 },
  { fork: 0.42, spread: 0.3, crown: 0.68, high: 0.31, limbs: 5, cell: ['broad_b', 'bush'], cards: 290, size: 0.13, tint: [1.08, 1.12, 0.9], trunkR: 0.024 },
];
const OLIVE = [
  { fork: 0.26, spread: 0.46, crown: 0.62, high: 0.32, limbs: 5, cell: ['olive'], cards: 290, size: 0.17, tint: [1.2, 1.32, 1.45], trunkR: 0.052, twisty: 0.06 },
  { fork: 0.2, spread: 0.52, crown: 0.58, high: 0.34, limbs: 6, cell: ['olive'], cards: 310, size: 0.17, tint: [1.15, 1.25, 1.3], trunkR: 0.06, twisty: 0.07 },
];
const AIRY = [
  { fork: 0.24, spread: 0.55, crown: 0.68, high: 0.24, limbs: 6, cell: ['airy'], cards: 190, size: 0.22, tint: [1.05, 1.08, 0.9], trunkR: 0.03, twisty: 0.035 },
  { fork: 0.3, spread: 0.47, crown: 0.7, high: 0.27, limbs: 5, cell: ['airy'], cards: 170, size: 0.2, tint: [1.12, 1.1, 0.82], trunkR: 0.026, twisty: 0.03 },
];
// Somei Yoshino: a short, thick, dark trunk that soon splits into a few heavy limbs; they climb,
// then reach far out and level off into a wide, flattened umbrella. Blossom sits in clusters along
// the twigs all over them, with the black wood showing in the gaps. The skeleton has its own random
// stream, so the near and the middle distance trees are the same tree.
function sakura(seed, lod, style) {
  const bone = random(seed), rnd = random(seed + 4177), wood = new Builder(), leaves = new Builder();
  const { fork, reach, top, limbs, lean = 0.03, droop = 0.04 } = style;
  const j = (a) => bone.range(-a, a);
  const swayAt = (p) => clamp01(Math.hypot(p.x, p.z) / reach) ** 1.4 * 0.95 + clamp01((p.y - fork) / 0.7) * 0.2;
  // cherry bark is a mid grey-brown on old trunks, darker and redder on the young wood
  const BARK = [1.02, 0.88, 0.82], YOUNG = [0.76, 0.6, 0.56];
  const crown = { centre: V(0, fork + (top - fork) * 0.42, 0), radii: V(reach, (top - fork) * 0.62, reach), core: 0.52, under: 0.8, blush: 0.09 };
  const cy = crown.centre.y;
  // Cherries by a road are limbed up: beyond the trunk nothing hangs low, so that even a big tree
  // arches over the traffic (and the camera) instead of trailing its boughs through it.
  const clearance = (p) => lerp(fork + 0.04, 0.47, clamp01((Math.hypot(p.x, p.z) - 0.15) / 0.4));
  const lifted = (p, spare = 0) => { p.y = Math.max(p.y, clearance(p) + spare); return p; };
  // keeps a branch tip under the flattened dome of the crown
  // every cluster a little paler or pinker than its neighbours
  const blush = () => { const v = rnd.range(0, 1); return shade(rnd, [0.99, 0.945 - v * v * 0.11, 0.968 - v * v * 0.075], 0.085); };
  const inside = (p) => {
    const d = Math.hypot(p.x / (reach * 1.04), (p.y - cy) / (top - cy), p.z / (reach * 1.04));
    if (d > 1) { p.x /= d; p.z /= d; p.y = cy + (p.y - cy) / d; }
    return lifted(p);
  };

  const head = V(j(lean), fork, j(lean));
  const trunk = curve3(V(0, -0.035, 0), V(head.x * 0.2 + j(0.006), fork * 0.34, head.z * 0.2 + j(0.006)), V(head.x * 0.55 + j(0.007), fork * 0.7, head.z * 0.55 + j(0.007)), head);
  limb(wood, trunk, (t) => (0.043 * (1 - t * 0.27) + 0.02 * Math.max(0, 1 - t * 5) ** 2) * (1 - 0.35 * clamp01((t - 0.82) / 0.18)),
    lod ? 8 : 20, lod ? 4 : 16, { tint: BARK, lumps: 0.19, swayAt, phase: bone(), foot: !lod, flare: lod ? 0.4 : 0.95, moss: 0.5 });

  // one string of blossom lying along a twig
  const string = (on, along, len) => {
    const at = lifted(on.clone(), 0.05);
    const out = at.clone().sub(crown.centre).normalize();
    const dir = along.clone().multiplyScalar(0.8)
      .add(V(rnd.range(-0.7, 0.7), rnd.range(-0.3, 0.7), rnd.range(-0.7, 0.7))).normalize();
    const face = out.add(V(rnd.range(-0.9, 0.9), rnd.range(-0.2, 1.1), rnd.range(-0.9, 0.9)));
    const cell = `cherry_${'abc'[Math.floor(rnd() * 3)]}`;
    const base = at.clone().addScaledVector(dir, -len * 0.3);
    const opts = { face, roll: rnd.range(-0.4, 0.4), volume: crown, tint: blush(), swayAt, phase: rnd(), flutter: 1.5, spine: V(at.x, at.y - 0.012, at.z) };
    card(leaves, cell, base, dir, len, len * 0.62, opts);
    // a second card across the first, so the cluster is round from every side
    if (!lod && rnd() < 0.5) card(leaves, cell, base, dir, len * 0.92, len * 0.55, { ...opts, roll: opts.roll + Math.PI / 2 });
  };
  // a round tuft facing outwards
  const tuft = (on, len) => {
    const at = lifted(on.clone(), 0.045);
    const out = at.clone().sub(crown.centre).normalize();
    const face = out.clone().add(V(rnd.range(-0.7, 0.7), rnd.range(-0.3, 0.8), rnd.range(-0.7, 0.7)));
    const dir = V(rnd.range(-1, 1), rnd.range(0.1, 1), rnd.range(-1, 1)).normalize();
    card(leaves, rnd() < 0.6 ? 'cherry_t' : 'cherry_u', at.clone().addScaledVector(dir, -len * 0.55), dir, len, len,
      { face, roll: rnd.range(-0.6, 0.6), volume: crown, tint: blush(), swayAt, phase: rnd(), flutter: 1.5, spine: V(at.x, at.y - 0.02, at.z) });
  };
  const dress = (curve, count, len, from = 0.12) => {
    for (let i = 0; i < count; i++) {
      const t = clamp01(from + ((i + rnd()) / count) * (1 - from));
      string(curve.getPointAt(t), curve.getTangentAt(t), len * rnd.range(0.75, 1.25));
    }
  };

  const twig = (from, yaw, len, rise, r) => {
    const tip = inside(from.clone().add(V(Math.cos(yaw) * len, len * rise, Math.sin(yaw) * len)));
    const path = curve3(from, from.clone().lerp(tip, 0.5).add(V(j(len * 0.18), len * 0.16, j(len * 0.18))), tip);
    if (!lod) {
      limb(wood, path, (t) => r * (1 - t) + 0.0016, 3, 3, { tint: YOUNG, swayAt, repeat: 2.5 });
      dress(path, 3, 0.14);
      tuft(tip, rnd.range(0.095, 0.13));
      tuft(path.getPointAt(rnd.range(0.3, 0.75)), rnd.range(0.08, 0.11));
    } else tuft(tip, rnd.range(0.19, 0.245));
  };

  // a side branch off a limb, itself carrying twigs
  const branch = (from, yaw, len, rise, r) => {
    const tip = from.clone().add(V(Math.cos(yaw) * len, len * rise, Math.sin(yaw) * len));
    tip.y -= droop * clamp01(Math.hypot(tip.x, tip.z) / reach);
    inside(tip);
    const path = curve3(from, from.clone().lerp(tip, 0.34).add(V(j(0.03), len * 0.14, j(0.03))),
      from.clone().lerp(tip, 0.68).add(V(j(0.03), len * 0.15, j(0.03))), tip);
    limb(wood, path, (t) => r * (1 - t * 0.75) + 0.0018, lod ? 3 : 4, lod ? 2 : 5, { tint: BARK, swayAt, repeat: 1.8, lumps: 0.1, crook: 0.9, phase: bone() });
    for (let k = 0; k < 3; k++) {
      const t = 0.3 + k * 0.24 + j(0.08);
      twig(path.getPointAt(clamp01(t)), yaw + (k % 2 ? 1 : -1) * bone.range(0.5, 1.5), len * bone.range(0.3, 0.55), bone.range(-0.35, 0.7), r * 0.4);
    }
    if (!lod) {
      dress(path, 7, 0.155);
      tuft(tip, rnd.range(0.11, 0.14));
      for (let k = 0; k < 3; k++) {
        tuft(path.getPointAt(rnd.range(0.2, 0.9)).add(V(rnd.range(-0.035, 0.035), rnd.range(-0.01, 0.045), rnd.range(-0.035, 0.035))), rnd.range(0.085, 0.125));
      }
    } else {
      dress(path, 4, 0.245);
      tuft(tip, rnd.range(0.2, 0.26));
    }
  };

  const turn = bone.range(0, 6.283);
  for (let i = 0; i < limbs; i++) {
    const yaw = turn + (i / limbs) * Math.PI * 2 + j(0.3);
    const far = reach * bone.range(0.72, 1.0);
    const root = trunk.getPointAt(bone.range(0.62, 0.74)), start = trunk.getPointAt(bone.range(0.88, 0.98));
    start.x += Math.cos(yaw) * 0.012; start.z += Math.sin(yaw) * 0.012;
    const high = fork + (top - fork) * (i % 2 ? bone.range(0.24, 0.48) : bone.range(0.45, 0.72));
    const rise = high - start.y;
    const point = (out, up, side = 0.05) => V(start.x + Math.cos(yaw) * far * out + j(side), start.y + rise * up, start.z + Math.sin(yaw) * far * out + j(side));
    const path = curve3(root, start, point(0.14, 0.46, 0.02), point(0.37, 0.86), point(0.66, 1.05), inside(point(0.95, 0.96 - (droop / rise) * 1.4)));
    const r = bone.range(0.026, 0.033);
    limb(wood, path, (t) => (r * (1 - t * 0.82) + 0.0022) * lerp(0.7, 1, clamp01(t * 7)), lod ? 5 : 9, lod ? 7 : 15,
      { tint: BARK, swayAt, lumps: 0.16, crook: 0.75, repeat: 1.5, phase: bone() });
    for (let k = 0; k < 5; k++) {
      const t = 0.32 + k * 0.15 + j(0.05);
      const side = (k + i) % 2 ? 1 : -1;
      branch(path.getPointAt(clamp01(t)), yaw + side * bone.range(0.55, 1.35), reach * bone.range(0.26, 0.45) * (1 - t * 0.3),
        bone.range(-0.1, 0.55) - t * 0.2, r * 0.45 * (1 - t * 0.5));
    }
    // upright shoots that fill the top of the umbrella
    for (let k = 0; k < 2; k++) {
      const t = 0.38 + k * 0.27 + j(0.08);
      branch(path.getPointAt(clamp01(t)), yaw + j(1.6), reach * bone.range(0.2, 0.34), bone.range(0.6, 1.15), r * 0.36);
    }
    branch(path.getPointAt(1), yaw + j(0.4), reach * 0.16, -0.1, r * 0.2);
    if (!lod) dress(path, 7, 0.14, 0.3);
    else dress(path, 4, 0.23, 0.35);
  }
  // the leader, going up through the middle
  const lead = curve3(head, V(head.x + j(0.06), fork + (top - fork) * 0.4, head.z + j(0.06)), V(j(0.1), fork + (top - fork) * 0.82, j(0.1)));
  limb(wood, lead, (t) => 0.026 * (1 - t * 0.85) + 0.002, lod ? 4 : 8, lod ? 3 : 9, { tint: BARK, swayAt, lumps: 0.12, repeat: 1.5 });
  for (let k = 0; k < 6; k++) {
    branch(lead.getPointAt(clamp01(0.3 + k * 0.14)), turn + k * 2.4, reach * bone.range(0.22, 0.4), bone.range(0.1, 0.9), 0.01);
  }
  return { wood, leaves };
}

// six different old trees, so that a row of them never repeats
const SAKURA = [
  { fork: 0.2, reach: 0.72, top: 0.98, limbs: 5, droop: 0.05 },
  { fork: 0.25, reach: 0.64, top: 1.02, limbs: 4, droop: 0.02, lean: 0.07 },
  { fork: 0.16, reach: 0.8, top: 0.9, limbs: 5, droop: 0.09 },
  { fork: 0.22, reach: 0.68, top: 0.94, limbs: 4, droop: 0.04, lean: 0.05 },
  { fork: 0.18, reach: 0.76, top: 1.0, limbs: 6, droop: 0.07 },
  { fork: 0.28, reach: 0.6, top: 1.04, limbs: 5, droop: 0.02, lean: 0.04 },
];

// Black pine / umbrella pine: a crooked trunk holding flat clouds of needles.
function pine(seed, lod, { lean = 0.12, from = 0.55, spread = 1, bark = [1, 0.9, 0.82], tint = [0.95, 1.02, 1], slim = 1 } = {}) {
  const rnd = random(seed), wood = new Builder(), leaves = new Builder();
  const j = (a) => rnd.range(-a, a);
  const lx = j(lean), lz = j(lean);
  const trunk = curve3(V(0, -0.03, 0), V(lx * 0.7 + j(lean * 0.33), 0.28, lz * 0.7), V(lx * 0.6 + j(lean * 0.4), 0.54, lz * 0.6 + j(lean * 0.4)), V(lx, 0.82, lz));
  limb(wood, trunk, (t) => (0.036 * (1 - t * 0.7) + 0.018 * Math.max(0, 1 - t * 10)) * slim, lod ? 6 : 20, lod ? 5 : 14, { tint: bark, foot: !lod, flare: lod ? 0 : 0.6, lumps: 0.1, moss: 0.5 });
  const volume = { centre: V(lx, 0.7, lz), radii: V(0.46 * spread, 0.27, 0.46 * spread), core: 0.4 };
  const centres = [{ p: V(lx, 0.89, lz), r: 0.17 * spread, phase: rnd() }];
  const limbs = 8, turn = rnd.range(0, 6);
  for (let i = 0; i < limbs; i++) {
    const t = from + (i / limbs) * (0.97 - from);
    const start = trunk.getPointAt(t);
    const yaw = turn + i * 2.4 + j(0.4);
    const len = rnd.range(0.2, 0.44) * (1 - (i / limbs) * 0.3) * spread;
    const end = start.clone().add(V(Math.cos(yaw) * len, rnd.range(0.02, 0.15), Math.sin(yaw) * len));
    end.y = Math.min(0.9, end.y);
    const phase = rnd();
    limb(wood, curve3(start, start.clone().lerp(end, 0.55).add(V(j(0.03), rnd.range(-0.02, 0.05), j(0.03))), end),
      (s) => 0.014 * (1 - s) + 0.004, lod ? 4 : 6, lod ? 3 : 7, { swing: 0.4, phase, repeat: 1.5, tint: bark, collar: lod ? 0 : 0.6, crook: lod ? 0 : 0.8 });
    centres.push({ p: end, r: rnd.range(0.13, 0.2), phase });
    centres.push({ p: start.clone().lerp(end, 0.6).add(V(j(0.05), 0.06, j(0.05))), r: 0.11, phase });
  }
  const count = 270;
  for (let i = 0; i < count; i++) {
    const c = centres[i % centres.length];
    const yaw = rnd.range(0, 6.283), r = c.r * Math.sqrt(rnd());
    const at = c.p.clone().add(V(Math.cos(yaw) * r, rnd.range(-0.035, 0.03), Math.sin(yaw) * r));
    const len = (lod ? 0.2 : 0.125) * rnd.range(0.8, 1.2);
    // tufts stand up and fan outwards
    const dir = V(Math.cos(yaw) * rnd.range(0.1, 0.9), rnd.range(0.35, 1), Math.sin(yaw) * rnd.range(0.1, 0.9));
    const face = dirFrom(rnd.range(0, 6.283), rnd.range(0, 1)), tone = shade(rnd, tint);
    // (the middle distance keeps three tufts in ten, of the same clouds)
    if (lod && hash(i * 13.17 + 4.2) >= 0.3) continue;
    card(leaves, 'pine', at.addScaledVector(dir.clone().normalize(), -len * 0.4), dir, len, len * 1.1, {
      face, volume, tint: tone, swing: 0.9, phase: c.phase, flutter: 0.7, lobe: { p: c.p.clone().setY(c.p.y - 0.01), r: c.r * 0.6 },
    });
  }
  return { wood, leaves };
}

// Italian cypress: a dense flame of upright sprigs.
function cypress(seed, lod) {
  const rnd = random(seed), wood = new Builder(), leaves = new Builder();
  const fat = rnd.range(0.085, 0.115), lean = rnd.range(-0.02, 0.02);
  limb(wood, curve3(V(0, -0.03, 0), V(lean * 0.3, 0.3, 0), V(lean, 0.86, 0)), (t) => 0.02 * (1 - t) + 0.003, lod ? 4 : 8, 6);
  const profile = (t) => fat * Math.pow(Math.sin(Math.PI * clamp01(0.09 + t * 0.89)), 0.62) * (1 - 0.3 * t * t);
  const count = lod ? 80 : 300;
  const size = lod ? 1.65 : 1;
  for (let i = 0; i < count; i++) {
    const t = i / count, a = i * 2.39996;
    const r = profile(t) * rnd.range(0.35, 0.95);
    const len = rnd.range(0.1, 0.16) * size * (1 - t * 0.35);
    const at = V(Math.cos(a) * r * 0.72 + lean * t, 0.015 + t * 0.9, Math.sin(a) * r * 0.72);
    const out = V(Math.cos(a), 0, Math.sin(a));
    const volume = { centre: V(lean * t, at.y, 0), radii: V(profile(t) + 0.01, 0.4, profile(t) + 0.01), core: 0.45 };
    card(leaves, 'cypress', at, V(out.x * rnd.range(0.1, 0.34), 1, out.z * rnd.range(0.1, 0.34)), len, len * 0.45, {
      face: out, roll: rnd.range(-0.7, 0.7), volume, tint: shade(rnd, [0.82, 0.92, 0.9], 0.1), swing: 0.18, flutter: 0.45, phase: rnd() * 0.2 + t,
    });
  }
  card(leaves, 'cypress', V(lean, 0.86, 0), UP, 0.14, 0.045, { face: V(1, 0, 0), tint: [0.8, 0.92, 0.9], swing: 0.4 });
  card(leaves, 'cypress', V(lean, 0.86, 0), UP, 0.14, 0.045, { face: V(0, 0, 1), tint: [0.8, 0.92, 0.9], swing: 0.4 });
  return { wood, leaves };
}

function coconut(b, at, r, tint, detail = 1) {
  const g = new THREE.IcosahedronGeometry(r, detail);
  const p = g.attributes.position, n = g.attributes.normal, v = V(), m = V();
  const first = b.p.length / 3;
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    // round even with a handful of faces: three's own normals are flat at detail 0 and show every facet
    if (detail) m.fromBufferAttribute(n, i); else m.copy(v).normalize();
    v.y *= 1.25;
    v.add(at);
    b.vertex(v, m, v.x * 20, v.y * 20, tint, [bend(v.y), 0.15, 0, 0]);
  }
  for (let i = 0; i < p.count; i++) b.i.push(first + i);
}

// Coconut palm: leaning ringed trunk, a full head of arching fronds, a skirt of dead ones.
function palm(seed, lod, st = {}) {
  const rnd = random(seed), wood = new Builder(), leaves = new Builder();
  const j = (a) => rnd.range(-a, a);
  const yaw0 = rnd.range(0, 6.283), lean = rnd.range(...(st.lean || [0.07, 0.19]));
  const lx = Math.cos(yaw0) * lean, lz = Math.sin(yaw0) * lean;
  const H = st.high ?? 0.76, girth = st.girth ?? 1;
  // sweeping trunk: it starts at an angle and straightens towards the crown
  const trunk = curve3(V(0, -0.03, 0), V(lx * 0.42, H * 0.25, lz * 0.42), V(lx * 0.74, H * 0.52, lz * 0.74), V(lx * 0.93 + j(0.01), H * 0.78, lz * 0.93 + j(0.01)), V(lx, H, lz));
  const rings = lod ? 0 : 1;
  if (girth) limb(wood, trunk, (t) => ((0.0185 - t * 0.0065) * (1 + rings * 0.13 * Math.max(0, Math.sin(t * 190)) ** 3) + 0.013 * Math.max(0, 1 - t * 11)) * girth,
    lod ? 6 : 12, lod ? 7 : 64, { tint: st.bark || [1.05, 1.0, 0.92], repeat: 1.1, stiff: 1.5 });
  const top = V(lx, H, lz);
  // the green-brown crownshaft where the fronds are sheathed
  const shaft = st.shaft ?? 0.075;
  if (girth) limb(wood, curve3(top.clone().add(V(0, -0.012, 0)), top.clone().add(V(lx * 0.03, shaft * 0.4, lz * 0.03)), top.clone().add(V(lx * 0.05, shaft, lz * 0.05))),
    (t) => (0.02 * (1 - t * 0.55) + 0.004) * girth, lod ? 5 : 10, 4, { tint: [0.55, 0.78, 0.3], stiff: 1.5 });
  const head = top.clone().add(V(lx * 0.05, shaft * 0.67, lz * 0.05));
  const volume = { centre: head.clone().add(V(0, -0.02, 0)), radii: V(0.27, 0.19, 0.27), core: 0.55 };

  const frond = (cell, yaw, pitch, len, droop, tint, origin, swing, half, skip) => {
    const [x, y, w, h] = atlas.cells[cell];
    const rows = lod ? 5 : 11, cols = lod ? 2 : 4;
    const out = V(Math.cos(yaw), 0, Math.sin(yaw)), side = V(-out.z, 0, out.x);
    const twist = j(0.35), phase = rnd();
    if (skip) return;
    const first = leaves.p.length / 3;
    const p = V(), n = V(), tangent = V();
    for (let r = 0; r <= rows; r++) {
      const t = r / rows;
      tangent.copy(out).multiplyScalar(Math.cos(pitch)).setY(Math.sin(pitch) - 2 * droop * t).normalize();
      const across = side.clone().applyAxisAngle(tangent, twist * t);
      const up = across.clone().cross(tangent).normalize();
      if (up.y < 0) up.negate();
      for (let c = 0; c <= cols; c++) {
        const s = c / cols - 0.5;
        const fold = Math.abs(s);
        p.copy(origin).addScaledVector(out, len * Math.cos(pitch) * t)
          .addScaledVector(across, s * half * 2 * (1 - 0.15 * t));
        p.y += len * (Math.sin(pitch) * t - droop * t * t);
        // leaflets rise in a shallow V and their ends hang
        p.addScaledVector(up, half * (fold * 0.55 - fold * fold * 1.9));
        n.copy(p).sub(volume.centre).divide(volume.radii).normalize();
        n.y += 0.3;
        n.addScaledVector(up, 0.6).normalize();
        const inner = lerp(0.55, 1.05, clamp01(t * 1.6));
        leaves.vertex(p, n, (x + 2 + t * (w - 4)) / atlas.width, (y + 2 + (s + 0.5) * (h - 4)) / atlas.height,
          [tint[0] * inner, tint[1] * inner, tint[2] * inner], [bend(p.y) * 1.5, swing * t * t, fold * t * 1.6, phase + t * 0.25]);
      }
    }
    leaves.grid(first, rows, cols);
  };

  const count = Math.round(31 * (st.fronds ?? 1));
  const [steep, low] = st.pitch || [1.38, -0.22], [short, long] = st.len || [0.25, 0.34], [stiff, limp] = st.droop || [0.3, 0.72];
  for (let i = 0; i < count; i++) {
    const age = i / (count - 1); // 0 = the youngest spear in the middle
    const yaw = i * 2.39996 + yaw0 + j(0.25);
    const pitch = lerp(steep, low, Math.pow(age, 0.85)) + j(0.14);
    const len = rnd.range(short, long) * lerp(0.78, 1.06, clamp01(age * 2.2));
    const droop = lerp(stiff, limp, age) + j(0.1);
    const young = 1 - age;
    // stemless palms throw their fronds up from a wide, drowned foot, not from one point in the air
    const from = st.foot ? head.clone().add(V(Math.cos(yaw) * rnd.range(0.02, st.foot), -rnd.range(0.05, 0.13), Math.sin(yaw) * rnd.range(0.02, st.foot))) : head;
    frond('palm', yaw, pitch, len, droop, shade(rnd, [1.0 + young * 0.35 + (age > 0.85 ? 0.45 : 0), 1.02 + young * 0.3, 0.9]), from, 2.2, len * (lod ? 0.205 : 0.155) * (st.wide ?? 1), lod && i % 2 === 1);
  }
  const dead = st.dead === 0 ? 0 : 11;
  for (let i = 0; i < dead; i++) {
    const yaw = (i / dead) * Math.PI * 2 + j(0.5);
    frond('palm_dead', yaw, rnd.range(-1.25, -0.8), rnd.range(0.14, 0.23), rnd.range(0.12, 0.3), shade(rnd, [0.72, 0.78, 0.82]),
      head.clone().add(V(Math.cos(yaw) * 0.012, -0.05 + j(0.015), Math.sin(yaw) * 0.012)), 1.1, lod ? 0.036 : 0.027, lod && i % 2 === 1);
  }
  const nuts = st.nuts ?? 4 + Math.floor(rnd() * 5);
  for (let i = 0; i < (lod ? Math.min(3, nuts) : nuts); i++) {
    const a = i * 2.2 + yaw0;
    coconut(wood, V(head.x + Math.cos(a) * 0.026, H + 0.005 - (i % 3) * 0.014, head.z + Math.sin(a) * 0.026), rnd.range(0.0135, 0.018),
      i % 3 ? [0.75, 0.85, 0.3] : [0.95, 0.65, 0.3]);
  }
  return { wood, leaves };
}

// Low dome of leafy sprays (also used for dwarf birch and desert scrub).
function bush(seed, lod) {
  const rnd = random(seed), wood = new Builder(), leaves = new Builder();
  const volume = { centre: V(0, 0.34, 0), radii: V(0.72, 0.62, 0.72), core: 0.34 };
  const count = 56;
  for (let i = 0; i < count; i++) {
    const yaw = i * 2.39996 + rnd.range(-0.3, 0.3), pitch = rnd.range(0.05, 1.45);
    const len = rnd.range(0.5, 0.85) * (lod ? 1.25 : 1);
    const base = V(Math.cos(yaw) * rnd.range(0, 0.22), rnd.range(-0.04, 0.2), Math.sin(yaw) * rnd.range(0, 0.22));
    const opts = { face: dirFrom(yaw + rnd.range(-1.6, 1.6), rnd.range(0.2, 1.3)), volume, tint: shade(rnd, [1, 1.05, 0.95], 0.18), swing: 0.7, phase: rnd(), flutter: 1.2 };
    if (lod && i % 7 > 1) continue;
    card(leaves, seed % 2 ? 'bush' : (i % 3 ? 'broad_b' : 'olive'), base, dirFrom(yaw, pitch), len, len * 0.92, { ...opts, rows: lod ? 1 : 2, curl: lod ? 0 : 0.1 });
  }
  limb(wood, curve3(V(0, -0.05, 0), V(0.02, 0.1, 0), V(0, 0.3, 0)), () => 0.03, 4, 2);
  return { wood, leaves };
}

/* ---------- autumn, garden and tropical trees ---------- */
// Ginkgo: one straight leader with steeply rising boughs, fan leaves in rosettes all along them.
function ginkgo(seed, lod, { spread, from, cards }) {
  const rnd = random(seed), wood = new Builder(), leaves = new Builder();
  const j = (a) => rnd.range(-a, a);
  const bark = [1.5, 1.35, 1.1];
  const trunk = curve3(V(0, -0.03, 0), V(j(0.02), 0.32, j(0.02)), V(j(0.025), 0.66, j(0.025)), V(j(0.02), 0.95, j(0.02)));
  limb(wood, trunk, (t) => 0.026 * (1 - t) ** 0.8 + 0.003 + 0.014 * Math.max(0, 1 - t * 12), lod ? 6 : 20, lod ? 5 : 14, { tint: bark, foot: !lod, flare: lod ? 0 : 0.6, lumps: 0.08, moss: 0.4 });
  const volume = { centre: V(0, 0.6, 0), radii: V(spread * 1.1, 0.46, spread * 1.1), core: 0.44 };
  const centres = [{ p: V(0, 0.94, 0), r: 0.07, phase: rnd() }, { p: V(0, 0.84, 0), r: 0.1, phase: rnd() }];
  const count = 17, turn = rnd.range(0, 6);
  for (let i = 0; i < count; i++) {
    const t = clamp01(from + (i / count) * (0.86 - from) + j(0.02));
    const start = trunk.getPointAt(t);
    const yaw = turn + i * 2.39996 + j(0.35);
    const wide = Math.pow(Math.sin(Math.PI * clamp01(0.2 + (0.75 * (t - from)) / (1 - from))), 0.6);
    const reach = spread * wide * rnd.range(0.75, 1.2), rise = reach * rnd.range(0.65, 1.25);
    const end = start.clone().add(V(Math.cos(yaw) * reach, rise * 0.75, Math.sin(yaw) * reach));
    end.y = Math.min(end.y, 0.93);
    const phase = rnd();
    const path = curve3(start, start.clone().lerp(end, 0.5).add(V(0, -rise * 0.12, 0)), end);
    if (!lod || i % 2 === 0) limb(wood, path, (s) => 0.0095 * (1 - s) + 0.0025, lod ? 3 : 5, lod ? 3 : 6, { swing: 0.45, phase, repeat: 1.6, tint: bark });
    for (let k = 0; k < 3; k++) centres.push({ p: path.getPointAt(0.4 + k * 0.3), r: 0.07 + 0.025 * wide, phase });
  }
  clumps(leaves, rnd, { centres, volume, count: cards, size: 0.112, cell: () => (rnd() < 0.6 ? 'ginkgo' : 'ginkgo_b'), tint: [1, 1, 1], spray: 0.08, squash: 1, lod });
  return { wood, leaves };
}

// Banyan and old pipal: roots let down from the boughs thicken into new trunks.
const aerialRoots = ({ wood, rnd, lod, centres }) => {
  for (let i = 0; i < (lod ? 9 : 26); i++) {
    const c = centres[1 + Math.floor(rnd() * (centres.length - 1))];
    const near = i < 7; // strands wrapped round the old trunk
    const a = rnd.range(0, 6.283), out = near ? rnd.range(0.03, 0.08) : 0;
    const top = near ? V(Math.cos(a) * 0.03, rnd.range(0.2, 0.36), Math.sin(a) * 0.03) : c.p.clone();
    const foot = near ? V(Math.cos(a) * out, -0.02, Math.sin(a) * out) : V(top.x * rnd.range(0.8, 0.98), -0.02, top.z * rnd.range(0.8, 0.98));
    const thick = near ? rnd.range(0.012, 0.022) : rnd.range(0.0015, 0.006);
    limb(wood, curve3(top, top.clone().lerp(foot, 0.5).add(V(rnd.range(-0.02, 0.02), 0, rnd.range(-0.02, 0.02))), foot), (t) => thick * (0.6 + 0.4 * t * t), near ? 6 : 3, 5, { tint: [1.35, 1.25, 1.1], stiff: 0.3 });
  }
};
// Mangroves stand on a cage of arching stilt roots.
const stiltRoots = ({ wood, rnd, lod }) => {
  for (let i = 0; i < (lod ? 8 : 18); i++) {
    const a = rnd.range(0, 6.283), out = rnd.range(0.12, 0.3), from = V(0, rnd.range(0.05, 0.2), 0);
    const foot = V(Math.cos(a) * out, -0.05, Math.sin(a) * out);
    const knee = from.clone().lerp(foot, 0.5).add(V(Math.cos(a) * 0.02, 0.085, Math.sin(a) * 0.02));
    limb(wood, curve3(from, knee, foot), (t) => 0.011 * (1 - t * 0.5), lod ? 3 : 5, lod ? 3 : 6, { tint: [1.1, 0.95, 0.8], stiff: 0.2 });
  }
};
// Traveller's palm: leaves on long stalks, spread flat like a great fan.
function traveller(seed, lod) {
  const rnd = random(seed), wood = new Builder(), leaves = new Builder();
  const volume = { centre: V(0, 0.66, 0), radii: V(0.5, 0.4, 0.25), core: 0.6 };
  limb(wood, curve3(V(0, -0.02, 0), V(0.004, 0.18, 0), V(0, 0.36, 0)), (t) => 0.042 * (1 - t * 0.3), lod ? 6 : 10, 4, { tint: [0.26, 0.24, 0.14], stiff: 0.4 });
  const n = 19;
  for (let i = 0; i < n; i++) {
    const a = ((i / (n - 1)) * 2 - 1) * 1.45 + rnd.range(-0.04, 0.04);
    const d = V(Math.sin(a), Math.cos(a), rnd.range(-0.03, 0.03)).normalize();
    const from = V(Math.sin(a) * 0.02, 0.3 + Math.cos(a) * 0.04, 0), end = from.clone().addScaledVector(d, 0.3);
    const phase = rnd();
    limb(wood, curve3(from, from.clone().lerp(end, 0.5), end), (t) => 0.012 * (1 - t * 0.6), lod ? 3 : 5, 2, { tint: [0.3, 0.36, 0.08], swing: 0.5, phase, stiff: 0.4 });
    const len = rnd.range(0.32, 0.4);
    card(leaves, 'banana', end.clone().addScaledVector(d, -0.03), d, len, len * 0.34, { face: V(0, 0, i % 2 ? 1 : -1), roll: rnd.range(-0.2, 0.2), droop: rnd.range(0.02, 0.16) * Math.abs(Math.sin(a)), rows: lod ? 2 : 5, cols: 2, fold: -0.1, volume, tint: shade(rnd, [0.95, 1.02, 0.9], 0.08), swing: 0.8, phase });
  }
  return { wood, leaves };
}

// Persimmon after the leaves have gone: dark crooked boughs hung with orange fruit, each some 8 cm on a
// five-metre tree, in twos and threes close under the twigs.
const persimmonFruit = ({ wood, rnd, lod, centres }) => {
  for (let i = 0; i < (lod ? 26 : 64); i++) {
    const c = centres[Math.floor(rnd() * centres.length)];
    // (close about the twig's end, among its last leaves: further out they would hang in the air)
    const at = c.p.clone().add(V(rnd.range(-0.45, 0.45) * c.r, rnd.range(-0.45, 0.15) * c.r, rnd.range(-0.45, 0.45) * c.r));
    const n = lod ? 1 : 1 + Math.floor(rnd() * 2.6), tint = i % 4 ? [0.8, 0.25, 0.012] : [0.62, 0.11, 0.008];
    for (let j = 0; j < n; j++) {
      const r = (lod ? 0.012 : 0.0082) * rnd.range(0.85, 1.15);
      coconut(wood, at.clone().add(V(rnd.range(-1.7, 1.7) * r, rnd.range(-1.2, 0.8) * r - j * r, rnd.range(-1.7, 1.7) * r)), r, tint, 0);
    }
  }
};

// Tree fern (Cyathea, of the wet mountain forests): a dark, fibrous trunk and one flat crown of long,
// finely cut fronds that arch out and down, with last year's hanging brown beneath.
function treefern(seed, lod) {
  const rnd = random(seed), wood = new Builder(), leaves = new Builder();
  const H = rnd.range(0.56, 0.68), lx = rnd.range(-0.05, 0.05), lz = rnd.range(-0.05, 0.05);
  limb(wood, curve3(V(0, -0.03, 0), V(lx * 0.3, H * 0.5, lz * 0.3), V(lx, H, lz)),
    (t) => 0.026 + 0.014 * Math.max(0, 1 - t * 6) + 0.004 * Math.sin(t * 70) ** 2, lod ? 6 : 10, lod ? 4 : 18, { tint: [0.2, 0.13, 0.08], repeat: 2.4, lumps: 0.2, stiff: 1.5 });
  const head = V(lx, H, lz);
  const volume = { centre: head.clone().add(V(0, -0.05, 0)), radii: V(0.36, 0.2, 0.36), core: 0.55 };
  const count = lod ? 12 : 21;
  for (let i = 0; i < count; i++) {
    const age = i / (count - 1), yaw = i * 2.39996 + rnd.range(-0.2, 0.2);
    const len = rnd.range(0.34, 0.44) * lerp(0.72, 1, clamp01(age * 2.5));
    card(leaves, 'airy', head, dirFrom(yaw, lerp(0.95, 0.04, age) + rnd.range(-0.1, 0.1)), len, len * (lod ? 0.6 : 0.46),
      { face: UP, droop: lerp(0.3, 0.6, age), fold: 0.22, rows: lod ? 3 : 7, cols: 2, volume, tint: shade(rnd, [0.8, 1.0, 0.74], 0.1), swing: 1.6, phase: rnd() });
  }
  for (let i = 0; i < (lod ? 3 : 7); i++) {
    const yaw = i * 2.1 + rnd.range(-0.4, 0.4);
    card(leaves, 'palm_dead', head.clone().add(V(0, -0.015, 0)), dirFrom(yaw, rnd.range(-1.15, -0.85)), rnd.range(0.14, 0.2), 0.05,
      { face: dirFrom(yaw, 0.4), along: true, rows: 2, volume, tint: shade(rnd, [0.62, 0.6, 0.6]), swing: 0.7, phase: rnd() });
  }
  return { wood, leaves };
}

// Frangipani: blunt grey candelabra branches, a rosette of leaves and flowers at every tip.
function frangipani(seed, lod) {
  const rnd = random(seed), wood = new Builder(), leaves = new Builder();
  const bark = [0.3, 0.27, 0.23], tips = [];
  const branch = (p, d, len, r, depth) => {
    const q = p.clone().addScaledVector(d, len);
    limb(wood, curve3(p, p.clone().lerp(q, 0.5).add(V(0, len * 0.06, 0)), q), (t) => r * (1 - 0.22 * t), lod ? 4 : 8, lod ? 2 : 4, { tint: bark, swing: depth === 2 ? 0 : 0.25 });
    if (depth === 0) { tips.push(q); return; }
    const turn = rnd.range(0, 6);
    for (let i = 0; i < (depth === 2 ? 3 : 2 + (rnd() < 0.5 ? 1 : 0)); i++) {
      const a = turn + i * 2.2 + rnd.range(-0.4, 0.4);
      branch(q, d.clone().multiplyScalar(0.55).add(V(Math.cos(a) * 0.75, rnd.range(0.35, 0.75), Math.sin(a) * 0.75)).normalize(), len * rnd.range(0.7, 0.9), r * 0.66, depth - 1);
    }
  };
  branch(V(0, -0.03, 0), UP, 0.3, 0.05, 2);
  const volume = { centre: V(0, 0.66, 0), radii: V(0.52, 0.34, 0.52), core: 0.55 };
  for (const tip of tips) {
    const phase = rnd();
    for (let k = 0; k < (lod ? 4 : 10); k++) {
      const d = dirFrom(rnd.range(0, 6.283), rnd.range(0.35, 1.5));
      const len = (lod ? 0.3 : 0.24) * rnd.range(0.85, 1.15);
      card(leaves, 'frangi', tip.clone().addScaledVector(d, -len * 0.55), d, len, len, { face: V(rnd.range(-1, 1), rnd.range(0.15, 0.9), rnd.range(-1, 1)), volume, tint: shade(rnd, [1, 1.02, 0.96], 0.08), swing: 0.6, phase });
    }
  }
  return { wood, leaves };
}

// Weeping willow: boughs that climb and bend over, and long curtains of strands below them.
function willow(seed, lod) {
  const rnd = random(seed), wood = new Builder(), leaves = new Builder();
  const j = (a) => rnd.range(-a, a);
  const bark = [1.15, 1.05, 0.85];
  const trunk = curve3(V(0, -0.03, 0), V(j(0.04), 0.18, j(0.04)), V(j(0.06), 0.36, j(0.06)));
  limb(wood, trunk, (t) => 0.048 * (1 - t * 0.35) + 0.02 * Math.max(0, 1 - t * 6), lod ? 6 : 20, lod ? 3 : 8, { tint: bark, lumps: 0.14, foot: !lod, flare: lod ? 0 : 0.8, moss: 0.7 });
  const volume = { centre: V(0, 0.6, 0), radii: V(0.52, 0.45, 0.52), core: 0.55 };
  const boughs = 8, turn = rnd.range(0, 6);
  for (let i = 0; i < boughs; i++) {
    const yaw = turn + (i / boughs) * 6.283 + j(0.35), cx = Math.cos(yaw), cz = Math.sin(yaw);
    const start = trunk.getPointAt(rnd.range(0.75, 1));
    const r1 = rnd.range(0.12, 0.26), r2 = r1 + rnd.range(0.14, 0.24);
    const top = V(cx * r1, rnd.range(0.76, 0.96), cz * r1), end = V(cx * r2, top.y - rnd.range(0.06, 0.2), cz * r2);
    const path = curve3(start, start.clone().lerp(top, 0.5).add(V(0, 0.08, 0)), top, end);
    const phase = rnd();
    // thin boughs, so that none shows as a black arc against the sky
    limb(wood, path, (t) => 0.016 * (1 - t) ** 1.4 + 0.0016, lod ? 4 : 7, lod ? 4 : 10, { tint: bark, swing: 0.4, phase });
    const own = random(seed * 31 + i), o = (a) => own.range(-a, a);
    const hang = lod ? 9 : 30;
    for (let k = 0; k < hang; k++) {
      const at = path.getPointAt(0.34 + ((k + own()) / hang) * 0.66).add(V(o(0.045), o(0.02), o(0.045)));
      const len = Math.min(at.y - 0.09, own.range(0.22, 0.5));
      if (len < 0.08) continue;
      card(leaves, 'willow', at, V(o(0.16), -1, o(0.16)), len, len * (lod ? 0.7 : 0.48), {
        face: V(cx + o(0.9), o(0.3), cz + o(0.9)), roll: o(0.7), volume, tint: shade(own, [1, 1.05, 0.9], 0.12), swing: 1.7, flutter: 1.7, phase: phase + own() * 0.2, rows: lod ? 1 : 3,
      });
    }
    // short sprigs fill the dome above the curtains and clothe the tops of the boughs
    for (let k = 0; k < (lod ? 5 : 17); k++) {
      const at = path.getPointAt(0.3 + ((k + own()) / (lod ? 5 : 17)) * 0.7);
      const d = V(cx * 0.6 + o(1), own.range(-0.1, 1), cz * 0.6 + o(1)).normalize(), len = own.range(0.13, 0.22) * (lod ? 1.4 : 1);
      card(leaves, 'willow', at.addScaledVector(d, -len * 0.3), d, len, len * 0.7, { face: V(o(1), 1, o(1)), droop: 0.8, volume, tint: shade(own, [1.05, 1.1, 0.92], 0.12), swing: 0.8, phase, rows: lod ? 1 : 2 });
    }
  }
  return { wood, leaves };
}

// A clump of bamboo: jointed canes arching outwards, feathered with narrow leaves higher up.
function bamboo(seed, lod, { culms, lean: most = 0.2 }) {
  const rnd = random(seed), wood = new Builder(), leaves = new Builder();
  const j = (a) => rnd.range(-a, a);
  const volume = { centre: V(0, 0.66, 0), radii: V(0.36, 0.42, 0.36), core: 0.5 };
  // (the middle distance leaves out every third cane)
  for (let c = 0; c < culms; c++) {
    const a = c * 2.39996 + j(0.4), r = Math.sqrt(rnd()) * 0.08;
    const foot = V(Math.cos(a) * r, -0.02, Math.sin(a) * r);
    const high = rnd.range(0.66, 0.98), lean = rnd.range(0.03, most), d = V(Math.cos(a + j(0.5)), 0, Math.sin(a + j(0.5)));
    const at = (k, y) => foot.clone().addScaledVector(d, lean * k).setY(high * y);
    const path = curve3(foot, at(0.2, 0.38), at(0.6, 0.74), at(1.45, 0.95));
    const phase = rnd(), tone = rnd() < 0.7 ? shade(rnd, [0.2, 0.3, 0.05]) : shade(rnd, [0.44, 0.38, 0.08]);
    if (lod && c % 3 === 2) continue;
    limb(wood, path, (t) => 0.0082 * (1 - t * 0.66) * (1 + 0.45 * Math.max(0, Math.sin(t * high * 105)) ** 12), lod ? 3 : 6, lod ? 5 : 36, { tint: tone, swing: 0.55, phase, repeat: 0.5 });
    const own = random(seed * 41 + c), o = (a) => own.range(-a, a);
    const sprays = lod ? 6 : 15;
    for (let k = 0; k < sprays; k++) {
      const t = 0.34 + ((k + own()) / sprays) * 0.66;
      const p = path.getPointAt(Math.min(1, t));
      const dir = dirFrom(own.range(0, 6.283), own.range(-0.55, 0.55));
      const len = own.range(0.12, 0.19) * (lod ? 1.55 : 1) * (1 - 0.25 * Math.max(0, t - 0.8) * 5);
      card(leaves, 'bamboo', p.addScaledVector(dir, -len * 0.12), dir, len, len, {
        face: V(o(0.9), 1, o(0.9)), roll: o(0.8), droop: own.range(0.1, 0.4), volume, tint: shade(own, [1.05, 1.1, 0.9], 0.14), swing: 0.9, flutter: 1.5, phase: phase + own() * 0.2,
      });
    }
  }
  return { wood, leaves };
}

// Banana: a few soft stems, each with its great torn leaves.
function banana(seed, lod) {
  const rnd = random(seed), wood = new Builder(), leaves = new Builder();
  const j = (a) => rnd.range(-a, a);
  const volume = { centre: V(0, 0.66, 0), radii: V(0.56, 0.42, 0.56), core: 0.62 };
  for (let i = 0; i < 4; i++) {
    const x = i ? j(0.28) : 0, z = i ? j(0.28) : 0, h = i ? rnd.range(0.16, 0.36) : 0.42;
    const top = V(x + j(0.03), h, z + j(0.03));
    limb(wood, curve3(V(x, -0.02, z), V(x + j(0.012), h * 0.5, z + j(0.012)), top), (t) => 0.034 * (1 - t * 0.45), lod ? 5 : 9, lod ? 2 : 5, { tint: [0.2, 0.26, 0.055], swing: 0.25 });
    const n = lod ? 7 : 10, turn = rnd.range(0, 6), phase = rnd();
    for (let f = 0; f < n; f++) {
      const up = lerp(1.45, 0.15, f / (n - 1)) + j(0.12);
      const d = dirFrom(turn + f * 2.39996, up), len = rnd.range(0.48, 0.68) * (i ? 0.82 : 1);
      card(leaves, 'banana', top, d, len, len * 0.42, { face: UP, roll: j(0.25), droop: rnd.range(0.2, 0.55) * (1.5 - up), fold: -0.12, rows: lod ? 3 : 8, cols: 2, volume, tint: shade(rnd, f === n - 1 ? [1.5, 1.05, 0.45] : [1, 1.04, 0.92], 0.1), swing: 1.1, flutter: 0.5, phase });
    }
  }
  return { wood, leaves };
}

// Azalea, chrysanthemum, marigold and the like: a low dome of leaves thick with flowers.
function flowerBush(seed, lod, cell, few = false) {
  const rnd = random(seed), wood = new Builder(), leaves = new Builder();
  const volume = { centre: V(0, 0.36, 0), radii: V(0.72, 0.62, 0.72), core: 0.5 };
  const count = 60;
  for (let i = 0; i < count; i++) {
    const yaw = i * 2.39996 + rnd.range(-0.3, 0.3), pitch = rnd.range(0.1, 1.45);
    const bloom = few ? i % 3 > 0 : i % 5 > 1;
    const len = rnd.range(0.48, 0.76) * (lod ? 1.2 : 1);
    const base = V(Math.cos(yaw) * rnd.range(0, 0.3), rnd.range(-0.04, 0.18), Math.sin(yaw) * rnd.range(0, 0.3));
    const square = !bloom || cell === 'bract' || cell.startsWith('maple');
    const opts = { face: dirFrom(yaw + rnd.range(-1.4, 1.4), rnd.range(0.2, 1.3)), volume, tint: shade(rnd, [1, 1.04, 0.96], 0.12), swing: 0.7, phase: rnd(), flutter: 1.1 };
    if (lod && i % 10 > 2) continue;
    card(leaves, bloom ? cell : 'bush', base, dirFrom(yaw, pitch), len, square ? len * 0.92 : len * 0.6, opts);
  }
  limb(wood, curve3(V(0, -0.05, 0), V(0.02, 0.1, 0), V(0, 0.3, 0)), () => 0.03, 4, 2);
  return { wood, leaves };
}

/* ---------- succulents of dry and southern coasts ---------- */
// Prickly pear: flat pads grown one out of another, red and yellow fruit on the young ones.
function prickly(seed, lod) {
  const rnd = random(seed), wood = new Builder(), leaves = new Builder();
  const blob = (centre, up, face, rx, ry, rz, tint, around, rings, sway) => {
    const side = up.clone().cross(face).normalize(), out = side.clone().cross(up).normalize();
    const first = wood.p.length / 3, p = V(), n = V();
    for (let r = 0; r <= rings; r++) {
      const v = (r / rings) * Math.PI - Math.PI / 2;
      for (let c = 0; c <= around; c++) {
        const u = (c / around) * Math.PI * 2;
        const x = Math.cos(v) * Math.cos(u), y = Math.sin(v), z = Math.cos(v) * Math.sin(u);
        const wide = rx * (1 + 0.12 * y); // pads are broader above the joint
        p.copy(centre).addScaledVector(side, x * wide).addScaledVector(up, y * ry).addScaledVector(out, z * rz);
        n.set(0, 0, 0).addScaledVector(side, x / rx).addScaledVector(up, y / ry).addScaledVector(out, z / rz).normalize();
        const shadeDown = lerp(0.7, 1.05, clamp01(y * 0.5 + 0.5));
        wood.vertex(p, n, (c / around) * 2, (r / rings) * 1.3, tint.map((t) => t * shadeDown), [bend(p.y) * 0.3, sway, 0, 0]);
      }
    }
    for (let r = 0; r < rings; r++) {
      for (let c = 0; c < around; c++) {
        const a = first + r * (around + 1) + c, b = a + 1, d = a + around + 1, e = d + 1;
        wood.i.push(a, d, b, b, d, e);
      }
    }
  };
  const pad = (foot, up, size, depth) => {
    const face = V(rnd.range(-1, 1), rnd.range(-0.2, 0.2), rnd.range(-1, 1)).normalize();
    const centre = foot.clone().addScaledVector(up, size * 0.86);
    const tone = shade(rnd, depth > 1 ? [0.14, 0.23, 0.08] : [0.2, 0.33, 0.09], 0.16);
    blob(centre, up, face, size * 0.66, size, size * 0.15, tone, lod ? 6 : 12, lod ? 4 : 8, 0.04);
    const side = up.clone().cross(face).normalize();
    if (depth === 0) {
      for (let i = 0; i < 5; i++) {
        if (rnd() < 0.4) continue;
        const a = (i / 4 - 0.5) * 1.7, at = centre.clone().addScaledVector(up, Math.cos(a) * size).addScaledVector(side, Math.sin(a) * size * 0.66);
        blob(at, up, face, 0.021, 0.034, 0.021, rnd() < 0.5 ? [0.6, 0.03, 0.04] : [0.75, 0.36, 0.02], 5, 3, 0.04);
      }
      return;
    }
    const n = 2 + (rnd() < 0.45 ? 1 : 0);
    for (let i = 0; i < n; i++) {
      const a = (i / (n - 1) - 0.5) * rnd.range(1.3, 2) + rnd.range(-0.15, 0.15);
      const from = centre.clone().addScaledVector(up, Math.cos(a) * size * 0.84).addScaledVector(side, Math.sin(a) * size * 0.55);
      const next = up.clone().multiplyScalar(Math.cos(a)).addScaledVector(side, Math.sin(a)).add(V(rnd.range(-0.4, 0.4), 0.45, rnd.range(-0.4, 0.4))).normalize();
      pad(from, next, size * rnd.range(0.7, 0.88), depth - 1);
    }
  };
  for (let i = 0; i < 3; i++) {
    const a = i * 2.2 + rnd.range(0, 2);
    pad(V(Math.cos(a) * 0.1 * i, -0.04, Math.sin(a) * 0.1 * i), V(Math.cos(a) * 0.32 * i, 1, Math.sin(a) * 0.32 * i).normalize(), rnd.range(0.15, 0.19), i ? 1 : 2);
  }
  return { wood, leaves };
}

// Agave: a rosette of thick, pointed, grey-blue blades.
function agave(seed, lod) {
  const rnd = random(seed), wood = new Builder(), leaves = new Builder();
  const n = lod ? 16 : 32, rows = lod ? 3 : 7;
  for (let i = 0; i < n; i++) {
    const age = i / n, yaw = i * 2.39996 + rnd.range(-0.2, 0.2), pitch = lerp(1.45, 0.22, age) + rnd.range(-0.12, 0.12);
    const len = lerp(0.72, 1.05, Math.min(1, age * 2)) * rnd.range(0.85, 1.1), width = 0.15 * rnd.range(0.85, 1.15);
    const tone = shade(rnd, [0.2, 0.3, 0.24], 0.14), droop = rnd.range(-0.08, 0.16) * age;
    const out = V(Math.cos(yaw), 0, Math.sin(yaw)), side = V(-out.z, 0, out.x);
    const first = wood.p.length / 3, p = V(), nrm = V();
    for (let r = 0; r <= rows; r++) {
      const t = r / rows;
      const half = width * Math.sin(Math.PI * Math.min(0.94, 0.26 + t * 0.7)) * (1 - t * t * 0.55);
      p.copy(out).multiplyScalar(Math.cos(pitch) * len * t).setY(Math.sin(pitch) * len * t - droop * t * t * len + 0.02);
      for (const c of [-1, 0, 1]) {
        const at = p.clone().addScaledVector(side, c * half);
        at.y += Math.abs(c) * half * 0.75;
        nrm.copy(side).multiplyScalar(-c * 0.6).add(V(-Math.sin(pitch) * out.x, Math.cos(pitch), -Math.sin(pitch) * out.z)).normalize();
        // darker down in the heart, a brown thorn at the tip
        const k = lerp(0.55, 1.12, Math.min(1, t * 1.8));
        const col = r === rows ? [0.09, 0.05, 0.03] : c ? [tone[0] * k * 1.35, tone[1] * k * 1.28, tone[2] * k] : [tone[0] * k, tone[1] * k, tone[2] * k];
        wood.vertex(at, nrm, (c + 1) * 0.5, t * 2, col, [bend(at.y) * 0.2, t * t * 0.08, 0, 0]);
      }
    }
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < 2; c++) {
        const a = first + r * 3 + c, b = a + 1, d = a + 3, e = d + 1;
        wood.i.push(a, b, d, b, e, d, a, d, b, b, d, e);
      }
    }
  }
  return { wood, leaves };
}

const LEAFY = {
  camphor: [
    { fork: 0.25, spread: 0.46, crown: 0.63, high: 0.35, limbs: 7, cell: ['broad_b', 'broad_a'], cards: 360, size: 0.13, tint: [1.2, 1.3, 0.95], trunkR: 0.04 },
    { fork: 0.2, spread: 0.52, crown: 0.6, high: 0.36, limbs: 7, cell: ['broad_b', 'bush'], cards: 370, size: 0.135, tint: [1.02, 1.14, 0.86], trunkR: 0.046 },
  ],
  plane: [
    { fork: 0.34, spread: 0.42, crown: 0.66, high: 0.34, limbs: 6, cell: ['plane'], cards: 260, size: 0.15, tint: [1, 1.02, 0.95], trunkR: 0.03, bark: [1.9, 1.85, 1.6] },
    { fork: 0.3, spread: 0.46, crown: 0.64, high: 0.35, limbs: 7, cell: ['plane'], cards: 280, size: 0.148, tint: [1.08, 1.06, 0.85], trunkR: 0.033, bark: [1.8, 1.75, 1.5] },
  ],
  maple: [['maple_red', [1.05, 0.86, 0.8]], ['maple_red', [1.2, 0.62, 0.55]], ['maple_gold', [1.15, 0.7, 0.44]], ['maple_gold', [1.05, 1, 0.82]]].map(([cell, tint], i) => (
    { fork: 0.16 + (i % 2) * 0.05, spread: 0.55 - (i % 2) * 0.05, crown: 0.62, high: 0.33, limbs: 6, cell: [cell], cards: 290, size: 0.158, tint, trunkR: 0.032, twisty: 0.05, squash: 0.45, lay: 0.7, core: 0.5 })),
  flame: [
    { fork: 0.24, spread: 0.68, crown: 0.7, high: 0.21, limbs: 7, cell: ['airy'], cards: 330, size: 0.165, tint: [1, 1.04, 0.9], trunkR: 0.038, twisty: 0.055, squash: 0.45, pick: (at, rnd) => (at.y > 0.69 + rnd.range(-0.12, 0.08) ? 'flame' : 'airy') },
    { fork: 0.28, spread: 0.6, crown: 0.7, high: 0.23, limbs: 6, cell: ['airy'], cards: 300, size: 0.165, tint: [1, 1.04, 0.9], trunkR: 0.034, twisty: 0.05, squash: 0.5, pick: (at, rnd) => (at.y > 0.66 + rnd.range(-0.14, 0.1) ? 'flame' : 'airy') },
  ],
  raintree: [
    { fork: 0.24, spread: 0.8, crown: 0.69, high: 0.22, limbs: 8, cell: ['airy'], cards: 420, size: 0.17, tint: [0.66, 0.85, 0.62], trunkR: 0.048, twisty: 0.05, squash: 0.45 },
    { fork: 0.3, spread: 0.72, crown: 0.71, high: 0.22, limbs: 7, cell: ['airy'], cards: 380, size: 0.17, tint: [0.75, 0.94, 0.66], trunkR: 0.042, twisty: 0.05, squash: 0.45 },
  ],
  tamarind: [
    { fork: 0.26, spread: 0.45, crown: 0.64, high: 0.33, limbs: 6, cell: ['airy', 'broad_b'], cards: 300, size: 0.14, tint: [0.85, 1, 0.8], trunkR: 0.034 },
    { fork: 0.22, spread: 0.5, crown: 0.62, high: 0.33, limbs: 7, cell: ['airy', 'broad_b'], cards: 320, size: 0.14, tint: [0.75, 0.94, 0.74], trunkR: 0.04 },
  ],
  sao: [
    { fork: 0.62, spread: 0.24, crown: 0.82, high: 0.18, limbs: 6, cell: ['broad_b', 'broad_a'], cards: 240, size: 0.11, tint: [0.95, 1.08, 0.86], trunkR: 0.026, twisty: 0.02, bark: [1.5, 1.4, 1.2] },
    { fork: 0.55, spread: 0.27, crown: 0.78, high: 0.22, limbs: 5, cell: ['broad_b', 'broad_a'], cards: 260, size: 0.115, tint: [0.88, 1, 0.8], trunkR: 0.028, twisty: 0.02, bark: [1.5, 1.4, 1.2] },
  ],
  pipal: [
    { fork: 0.2, spread: 0.6, crown: 0.62, high: 0.34, limbs: 8, cell: ['pipal'], cards: 400, size: 0.14, tint: [1.15, 1.22, 1], trunkR: 0.06, twisty: 0.06, bark: [1.4, 1.3, 1.15] },
    { fork: 0.26, spread: 0.52, crown: 0.64, high: 0.34, limbs: 7, cell: ['pipal', 'broad_b'], cards: 380, size: 0.14, tint: [1.25, 1.3, 1], trunkR: 0.05, twisty: 0.05, bark: [1.4, 1.3, 1.15] },
  ],
  banyan: [
    { fork: 0.18, spread: 0.72, crown: 0.62, high: 0.3, limbs: 9, cell: ['pipal', 'broad_b'], cards: 470, size: 0.14, tint: [0.98, 1.08, 0.9], trunkR: 0.075, twisty: 0.06, bark: [1.4, 1.3, 1.12], extra: aerialRoots },
    { fork: 0.22, spread: 0.66, crown: 0.64, high: 0.31, limbs: 8, cell: ['pipal', 'broad_b'], cards: 440, size: 0.14, tint: [1.05, 1.16, 0.92], trunkR: 0.065, twisty: 0.06, bark: [1.4, 1.3, 1.12], extra: aerialRoots },
  ],
  acacia: [
    { fork: 0.34, spread: 0.55, crown: 0.74, high: 0.2, limbs: 5, cell: ['acacia'], cards: 390, size: 0.22, tint: [1.2, 1.2, 1.08], trunkR: 0.036, twisty: 0.09, squash: 0.5, lay: 0.3, core: 0.6 },
    { fork: 0.26, spread: 0.5, crown: 0.68, high: 0.27, limbs: 6, cell: ['acacia'], cards: 420, size: 0.21, tint: [1.3, 1.28, 1], trunkR: 0.04, twisty: 0.1, squash: 0.6, core: 0.55 },
    { fork: 0.18, spread: 0.46, crown: 0.64, high: 0.3, limbs: 6, cell: ['acacia', 'olive'], cards: 400, size: 0.18, tint: [1.2, 1.24, 0.92], trunkR: 0.042, twisty: 0.08, core: 0.5 },
  ],
  lemon: [
    { fork: 0.2, spread: 0.42, crown: 0.62, high: 0.35, limbs: 6, cell: ['lemon'], cards: 125, size: 0.22, tint: [1.05, 1.08, 1], trunkR: 0.032, core: 0.55 },
    { fork: 0.24, spread: 0.38, crown: 0.64, high: 0.33, limbs: 5, cell: ['lemon'], cards: 105, size: 0.22, tint: [0.95, 1.02, 0.95], trunkR: 0.03, core: 0.55 },
  ],
  osman: [
    { fork: 0.15, spread: 0.46, crown: 0.6, high: 0.38, limbs: 7, cell: ['osman'], cards: 220, size: 0.18, tint: [1, 1.05, 0.95], trunkR: 0.035 },
    { fork: 0.2, spread: 0.4, crown: 0.64, high: 0.35, limbs: 6, cell: ['osman'], cards: 190, size: 0.175, tint: [0.9, 0.98, 0.9], trunkR: 0.03 },
  ],
  birch: [
    { fork: 0.52, spread: 0.27, crown: 0.69, high: 0.32, limbs: 6, cell: ['birch'], cards: 230, size: 0.14, tint: [1.05, 1.1, 0.9], trunkR: 0.019, twisty: 0.02, droop: 0.06, core: 0.55 },
    { fork: 0.42, spread: 0.3, crown: 0.66, high: 0.35, limbs: 6, cell: ['birch'], cards: 260, size: 0.14, tint: [0.95, 1.04, 0.85], trunkR: 0.022, twisty: 0.022, droop: 0.05, core: 0.55 },
  ],
  // trees in full flower: bougainvillea and crape myrtle pink, the yellow Tet blossom of the south
  blossom: [[[1.05, 1, 1.05], 0.28], [[0.9, 1.1, 1.6], 0.2], [[1.1, 11, 0.12], 0.3], [[1.05, 9, 0.1], 0.2]].map(([tint, green], i) => (
    { fork: 0.24 - (i % 2) * 0.05, spread: 0.46, crown: 0.64, high: 0.32, limbs: 6, cell: ['bract'], cards: 190, size: 0.165, tint, trunkR: 0.032, twisty: 0.06, core: 0.55, pick: (at, rnd) => (rnd() < green && tint[1] < 5 ? 'broad_b' : 'bract') })),
  // columnar poplars, green or turned
  poplar: [[['birch'], [1.05, 1.1, 0.85]], [['birch'], [0.9, 1.02, 0.8]], [['ginkgo'], [1.02, 1, 0.9]], [['ginkgo', 'ginkgo_b'], [1.1, 0.9, 0.7]]].map(([cell, tint], i) => (
    { fork: 0.08 + (i % 2) * 0.03, spread: 0.15, crown: 0.53, high: 0.46, limbs: 9, cell, cards: 430, size: 0.12, tint, trunkR: 0.02, twisty: 0.008, core: 0.6, bark: [1.7, 1.6, 1.4] })),
  // jacaranda in November and May: loose lilac-blue heads of bells on an open, spreading crown
  jacaranda: [0, 1].map((i) => ({ fork: 0.25 + i * 0.04, spread: 0.6 - i * 0.05, crown: 0.67, high: 0.28, limbs: 7, cell: ['jacaranda'], cards: 250, size: 0.19, tint: i ? [1.12, 1.05, 1.1] : [1, 1, 1.06], trunkR: 0.033, twisty: 0.06, core: 0.62, squash: 0.6 })),
  mangrove: [
    { fork: 0.22, spread: 0.55, crown: 0.6, high: 0.32, limbs: 6, cell: ['broad_b', 'broad_a'], cards: 260, size: 0.17, tint: [0.86, 1.02, 0.74], trunkR: 0.03, extra: stiltRoots },
    { fork: 0.18, spread: 0.6, crown: 0.54, high: 0.34, limbs: 7, cell: ['broad_b', 'bush'], cards: 280, size: 0.17, tint: [0.92, 1.1, 0.8], trunkR: 0.03, extra: stiltRoots },
  ],
  // Utah juniper: a short, twisted, shaggy trunk under a dense, dark, grey-green head
  juniper: [[0.08, 0.42, 0.52, 0.42], [0.12, 0.34, 0.54, 0.44], [0.06, 0.48, 0.46, 0.38]].map(([fork, spread, crown, high], i) => (
    { fork, spread, crown, high, limbs: 6 + (i % 2), cell: ['cypress'], cards: 390, size: 0.15, tint: [1.08, 1.1, 1.02], trunkR: 0.058, twisty: 0.1, core: 0.5 })),
  persimmon: [0, 1].map((i) => ({ fork: 0.2 + i * 0.05, spread: 0.46, crown: 0.62, high: 0.3, limbs: 6 - i, cell: ['maple_gold'], cards: 40 + i * 30, size: 0.14, tint: [1.2, 0.66, 0.4], trunkR: 0.03, twisty: 0.085, bark: [0.4, 0.33, 0.27], extra: persimmonFruit })),
};
const leafy = (name, bark = 'broad') => [bark, LEAFY[name].map((style, i) => (lod) => broadleaf(200 + name.length * 31 + i * 7, lod, style))];

// Grown only when a place first plants them. groups: which variants carry which autumn colour.
const LATER = {
  ...Object.fromEntries(['camphor', 'plane', 'flame', 'raintree', 'tamarind', 'sao', 'pipal', 'banyan', 'acacia', 'lemon', 'osman'].map((n) => [n, leafy(n)])),
  maple: leafy('maple'),
  birch: leafy('birch', 'birch'),
  persimmon: leafy('persimmon', 'broad'),
  juniper: leafy('juniper', 'pine'),
  mangrove: leafy('mangrove'),
  blossom: leafy('blossom'),
  jacaranda: leafy('jacaranda'),
  poplar: leafy('poplar'),
  datepalm: ['palm', [5, 14].map((s) => (lod) => palm(s, lod, { high: 0.72, lean: [0.02, 0.09], girth: 1.45, shaft: 0.03, bark: [0.85, 0.7, 0.52], fronds: 1.05, pitch: [1.35, -0.1], len: [0.27, 0.35], droop: [0.2, 0.52], nuts: 9 }))],
  traveller: ['smooth', [3, 11].map((s) => (lod) => traveller(s, lod))],
  casuarina: ['pine', [12, 37].map((s) => (lod) => pine(s, lod, { lean: 0.05, from: 0.28, spread: 0.62, slim: 0.7, bark: [1.4, 1.2, 1.05], tint: [1.3, 1.34, 1.15] }))],
  autumnbush: ['broad', ['maple_red', 'maple_gold', 'maple_red'].map((cell, i) => (lod) => flowerBush(90 + i, lod, cell, true))],
  ginkgo: ['broad', [{ spread: 0.23, from: 0.22, cards: 250 }, { spread: 0.19, from: 0.26, cards: 210 }, { spread: 0.27, from: 0.2, cards: 270 }].map((st, i) => (lod) => ginkgo(310 + i * 11, lod, st))],
  willow: ['broad', [3, 14].map((s) => (lod) => willow(s, lod))],
  frangipani: ['smooth', [5, 8].map((s) => (lod) => frangipani(s, lod))],
  bamboo: ['smooth', [{ culms: 15 }, { culms: 11, lean: 0.14 }, { culms: 18, lean: 0.24 }].map((st, i) => (lod) => bamboo(40 + i * 13, lod, st))],
  banana: ['smooth', [2, 9].map((s) => (lod) => banana(s, lod))],
  areca: ['palm', [4, 19].map((s) => (lod) => palm(s, lod, { high: 0.86, lean: [0, 0.035], girth: 0.6, shaft: 0.11, fronds: 0.4, pitch: [1.3, 0], len: [0.2, 0.28], droop: [0.25, 0.62], dead: 0, nuts: 12, bark: [1.5, 1.55, 1.3] }))],
  treefern: ['palm', [8, 21].map((sd) => (lod) => treefern(sd, lod))],
  nypa: ['palm', [6, 17, 25].map((s) => (lod) => palm(s, lod, { high: 0.02, lean: [0, 0.02], girth: 0, shaft: 0, fronds: 1.05, foot: 0.24, wide: 1.2, pitch: [1.45, 0.34], len: [0.56, 0.95], droop: [0.1, 0.46], dead: 0, nuts: 0 }))],
  redpine: ['pine', [7, 23].map((s) => (lod) => pine(s, lod, { lean: 0.17, from: 0.5, spread: 0.95, bark: [1.7, 1.02, 0.68] }))],
  dalatpine: ['pine', [9, 31, 44].map((s) => (lod) => pine(s, lod, { lean: 0.035, from: 0.5, spread: 0.66, slim: 0.72, bark: [1.3, 0.95, 0.72], tint: [1.08, 1.14, 0.95] }))],
  azalea: ['broad', ['bract', 'daisy', 'yellow', 'poppy', 'lupine'].map((cell, i) => (lod) => flowerBush(70 + i, lod, cell))],
  prickly: ['cactus', [6, 29].map((s) => (lod) => prickly(s, lod))],
  agave: ['smooth', [4, 18].map((s) => (lod) => agave(s, lod))],
};
// pack colours pick the variant of a kind that comes in several
const GROUPS = {
  maple: { red: [0, 1], orange: [2], gold: [3], green: [3] },
  azalea: { pink: [0], red: [3], orange: [2], gold: [2], white: [1], purple: [4], green: [1] },
  autumnbush: { red: [0, 2], orange: [0, 1], gold: [1], green: [1] },
  blossom: { pink: [0], red: [0], purple: [1], gold: [2, 3], orange: [2], white: [1], green: [0] },
  poplar: { green: [0, 1], gold: [2, 3], orange: [3], red: [3] },
};

// name -> [bark, variants]; each variant builds one level of detail
const SPECIES = {
  fir: ['pine', [3, 8, 21].map((s) => (lod) => conifer(s, lod))],
  pine: ['pine', [4, 15].map((s) => (lod) => pine(s, lod))],
  broad: ['broad', BROAD.map((style, i) => (lod) => broadleaf(30 + i * 7, lod, style))],
  olive: ['broad', OLIVE.map((style, i) => (lod) => broadleaf(90 + i * 5, lod, style))],
  airy: ['broad', AIRY.map((style, i) => (lod) => broadleaf(130 + i * 11, lod, style))],
  sakura: ['sakura', SAKURA.map((style, i) => (lod) => sakura(60 + i * 9, lod, style))],
  cypress: ['pine', [2, 6].map((s) => (lod) => cypress(s, lod))],
  palm: ['palm', [1, 12, 27].map((s) => (lod) => palm(s, lod))],
  bush: ['broad', [5, 10].map((s) => (lod) => bush(s, lod))],
};

// Clump of crossed flower or grass photos, one unit tall.
export function clumpGeometry(cell, width = 0.5) {
  const b = new Builder();
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI + 0.3;
    card(b, cell, V(Math.sin(a) * 0.05, 0, Math.cos(a) * 0.05), V(Math.sin(a * 5) * 0.08, 1, 0), 1, width, {
      face: dirFrom(a, 0), rows: 2, flutter: 1.5, swing: 1.4, stiff: 3,
    });
  }
  const g = b.build();
  const n = g.attributes.normal;
  for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0);
  return g;
}

/* ---------- far billboards ---------- */
// room for every kind there is on a sheet no graphics chip refuses (10 x 12 pictures, 1920 x 3456)
const CELL_W = 192, CELL_H = 288, COLS = 10, PAD = 5;

const bakeShader = (map, cutout, normals, cherry = false) => new THREE.ShaderMaterial({
  side: THREE.DoubleSide,
  uniforms: { map: { value: map }, cutout: { value: cutout ? 0.5 : -1 } },
  vertexShader: `attribute vec3 color; varying vec2 vUv; varying vec3 vN, vC;
    void main(){ vUv = uv; vC = color; vN = normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
  fragmentShader: `uniform sampler2D map; uniform float cutout; varying vec2 vUv; varying vec3 vN, vC;
    void main(){
      vec4 t = texture2D(map, vUv);
      if (t.a < cutout) discard;
      ${normals ? `vec3 n = normalize(vN);
      if (cutout < 0. && !gl_FrontFacing) n = -n;
      gl_FragColor = vec4(n * .5 + .5, 1.);` : `${cherry ? `float lum = dot(t.rgb, vec3(.2126, .7152, .0722));
      t.rgb = mix(vec3(lum), t.rgb, .55) * clamp(pow(lum / .15, 1.3), .4, 2.2) * .55;` : ''}
      gl_FragColor = vec4(t.rgb * vC, 1.);`}
    }`,
});

function billboardMaterial(albedo, normals, petalCells) {
  const m = new THREE.MeshStandardMaterial({ map: albedo, alphaTest: 0.5, alphaToCoverage: true, roughness: 0.9, envMapIntensity: 0.5 });
  const size = { value: new THREE.Vector2(COLS * CELL_W, CELL_H) };
  m.userData.size = size.value;
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uSize = size;
    sh.uniforms.uNormals = { value: normals };
    sh.uniforms.uPetals = { value: petalCells };
    Object.assign(sh.uniforms, wind);
    addFade(sh);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
        attribute float aCell; varying vec2 vCell; varying vec3 vRight, vBack; varying float vFlip, vPetal;
        uniform vec2 uPetals, uSize; uniform float uWindTime, uWind;`)
      .replace('#include <project_vertex>', `
        vec3 centre = (modelMatrix * instanceMatrix * vec4(0., 0., 0., 1.)).xyz;
        vec3 back = cameraPosition - centre; back.y = 0.; back = normalize(back);
        vec3 right = vec3(back.z, 0., -back.x);
        float tall = length(instanceMatrix[1].xyz);
        float seed = fract(centre.x * 7.31 + tall * 13.7);
        // half of the copies are mirrored, and their tops nod in the wind
        vFlip = seed < .5 ? -1. : 1.;
        vPetal = step(uPetals.x - .5, aCell) * step(aCell, uPetals.y + .5);
        vec3 corner = centre + right * position.x * length(instanceMatrix[0].xyz) + vec3(0., position.y * tall, 0.);
        corner += right * position.y * position.y * tall * (.3 + 1.05 * uWind) * .008 * sin(uWindTime * 1.7 + seed * 40. - centre.x * .06);
        vec4 mvPosition = viewMatrix * vec4(corner, 1.);
        gl_Position = projectionMatrix * mvPosition;
        vRight = mat3(viewMatrix) * right; vBack = mat3(viewMatrix) * back;
        vCell = (vec2(mod(aCell, ${COLS}.), floor(aCell / ${COLS}.)) * vec2(${CELL_W}., ${CELL_H}.)
          + ${PAD}. + vec2(vFlip < 0. ? 1. - uv.x : uv.x, uv.y) * vec2(${CELL_W - 2 * PAD}., ${CELL_H - 2 * PAD}.)) / uSize;`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D uNormals; uniform vec2 uSize; varying vec2 vCell; varying vec3 vRight, vBack; varying float vFlip, vPetal;')
      .replace('#include <lights_physical_pars_fragment>', `#include <lights_physical_pars_fragment>\n${BLOSSOM_PARS}`)
      .replace('#include <opaque_fragment>', `
        if (vPetal > .5 && diffuseColor.r > .12) outgoingLight = blossomLight(outgoingLight, diffuseColor.rgb, geometryViewDir);
        #include <opaque_fragment>`)
      .replace('#include <map_fragment>', `
        vec4 photo = texture2D(map, vCell);
        vec2 dx = dFdx(vCell * uSize), dy = dFdy(vCell * uSize);
        float level = max(0., .5 * log2(max(dot(dx, dx), dot(dy, dy))));
        // (a picture casts no shadow on itself: a little darker, or a tree would brighten as it drew away)
        diffuseColor.rgb *= photo.rgb / max(photo.a, .004) * .86;
        diffuseColor.a = photo.a * (1. + level * .28);`)
      .replace('#include <normal_fragment_maps>', `
        vec4 bump = texture2D(uNormals, vCell);
        vec3 baked = bump.rgb / max(bump.a, .004) * 2. - 1.;
        normal = normalize(vRight * baked.x * vFlip + mat3(viewMatrix) * vec3(0., baked.y, 0.) + vBack * baked.z);
        nonPerturbedNormal = normal;`)
      .replace('#include <lights_fragment_end>', TRANSLUCENCY);
    addSettling(sh, '(vCell * vec2(3.2, 1.8))');
  };
  m.customProgramCacheKey = () => 'veg2-billboard';
  return m;
}

/* ---------- petals letting go of the cherry trees ---------- */
// The nearest trees shed all the time, even in calm air: each petal slips out of a crown, rocks
// and tumbles down with the wind, rests a moment on the ground and starts again up in the tree.
const PETAL_TREES = 20, PETALS_EACH = 70, PETAL_REACH = 75;

function petalFall() {
  // a single petal: rounded, with the notch at its tip
  const outline = [[0, -0.5], [-0.27, -0.24], [-0.4, 0.08], [-0.33, 0.38], [-0.14, 0.5], [0, 0.34], [0.14, 0.5], [0.33, 0.38], [0.4, 0.08], [0.27, -0.24]];
  const pos = [0, 0, 0], col = [0.9, 0.73, 0.77], idx = [];
  for (const [x, y] of outline) {
    pos.push(x, y, x * x * 0.7 + y * y * 0.25);
    const t = clamp01(y + 0.5);
    col.push(lerp(0.86, 0.97, t), lerp(0.58, 0.87, t), lerp(0.66, 0.89, t));
  }
  for (let i = 0; i < outline.length; i++) idx.push(0, 1 + i, 1 + ((i + 1) % outline.length));
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 2 ? 1 : 0)), 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geometry.setIndex(idx);
  const n = PETAL_TREES * PETALS_EACH, seed = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) seed.set([i % PETAL_TREES, hash(i * 3 + 1), hash(i * 3 + 2) * 6.2832, hash(i * 3 + 3)], i * 4);
  geometry.setAttribute('seed', new THREE.InstancedBufferAttribute(seed, 4));
  geometry.instanceCount = n;

  // x, y, z of the foot of each shedding tree, w = its height (0 = none)
  const trees = Array.from({ length: PETAL_TREES }, () => new THREE.Vector4());
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.8, envMapIntensity: 0.6 });
  material.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, wind);
    sh.uniforms.uTrees = { value: trees };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec4 seed;
        uniform vec4 uTrees[${PETAL_TREES}];
        uniform float uWindTime, uWind;`)
      .replace('#include <beginnormal_vertex>', `
        vec4 tree = uTrees[int(seed.x + .5)];
        float t = uWindTime;
        float cycle = fract(t * (.065 + .045 * fract(seed.w * 7.3)) + seed.w);
        float fall = min(cycle / .84, 1.);
        float landed = step(.999, fall);
        float spread = sqrt(seed.y) * .66 * tree.w;
        vec3 petalAt = tree.xyz + vec3(cos(seed.z) * spread, mix((.38 + .42 * fract(seed.w * 13.7)) * tree.w, .13, fall), sin(seed.z) * spread);
        // carried down wind, rocking from side to side as it goes
        petalAt.xz += vec2(.86, .5) * fall * tree.w * (.1 + uWind * .8);
        float rock = sin(t * (1.6 + fract(seed.y * 5.)) + seed.w * 40.);
        petalAt.x += rock * .28 * (1. - landed);
        petalAt.z += cos(t * 1.3 + seed.w * 23. + fall * 8.) * .22 * (1. - landed);
        petalAt.y += abs(rock) * .07 * (1. - landed);
        float roll = landed > .5 ? -1.5708 : t * (1.4 + 2.6 * fract(seed.y * 17.)) + seed.w * 50.;
        float turn = landed > .5 ? seed.z * 3. : seed.z + t * (fract(seed.w * 3.1) - .5) * 2.;
        mat3 tumble = mat3(cos(turn), 0., -sin(turn), 0., 1., 0., sin(turn), 0., cos(turn))
          * mat3(1., 0., 0., 0., cos(roll), sin(roll), 0., -sin(roll), cos(roll));
        float size = (.036 + .02 * fract(seed.y * 9.1)) * step(.01, tree.w) * smoothstep(0., .03, cycle) * (1. - smoothstep(.95, 1., cycle));
        vec3 objectNormal = tumble * normal;`)
      .replace('#include <begin_vertex>', 'vec3 transformed = petalAt + tumble * position * size;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <lights_physical_pars_fragment>', `#include <lights_physical_pars_fragment>\n${BLOSSOM_PARS}`)
      .replace('#include <opaque_fragment>', 'outgoingLight = blossomLight(outgoingLight, diffuseColor.rgb, geometryViewDir);\n#include <opaque_fragment>');
  };
  material.customProgramCacheKey = () => 'veg-petals';
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'petal-fall';
  mesh.frustumCulled = false;
  mesh.visible = false;
  return { mesh, trees, held: new Array(PETAL_TREES).fill(null) };
}

/* ---------- what destination packs plant ---------- */
// A part that stands for something that grows: packs put() and plant it like any other part, and the
// forest takes it over and draws the real thing. spec: { species, h (metres at scale 1), w (width
// factor), tint } or { clump: atlas cell, h, w, tint } for tufts of grass and crops. species may be
// 'autumn': the planting colour then decides between maples, ginkgo and evergreens.
export function standIn(spec) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(9), 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(9), 3));
  g.userData.grows = spec;
  return g;
}

// A geometry may also carry sprouts: userData.sprouts = [{ at: Vector3, species, h, lod }], trees
// that grow out of it (on a karst peak, along a far bank) wherever it is put.

// a knot of trees standing together, to be put as one part: far woods, flower thickets
export function standWood(sprouts) {
  const g = standIn(undefined);
  Object.assign(g.userData, { grows: undefined, sprouts, hollow: true });
  return g;
}

// Packs that build their trees out of flat triangles are recognised by the names of their parts; the
// height and width of their own model carry over.
const ADOPT = {
  jp_khejri: { species: 'acacia' }, jp_scrub: { species: 'bush', tint: '#c9c6a0' },
  kl_banana: { species: 'banana' }, np_banana: { species: 'banana' },
  ag_bouga: { species: 'azalea', group: 'pink' }, eut_willow: { species: 'willow' },
  am_lemon: { species: 'lemon' }, am_ginestra: { species: 'azalea', group: 'gold' },
  am_fico: { species: 'prickly' }, am_agave: { species: 'agave' },
  cp_poplar: { species: 'poplar', group: 'green' }, cp_poplarG: { species: 'poplar', group: 'gold' },
  du_date: { species: 'datepalm' }, du_ghaf: { species: 'acacia' }, wr_acacia: { species: 'acacia' }, wr_broom: { species: 'bush', tint: '#cfcca8' },
  sn_agave: { species: 'agave' }, sn_fico: { species: 'prickly' }, sn_oleander: { species: 'azalea', group: 'pink' }, sn_caper: { species: 'bush', tint: '#d8dcb8' },
  lx_jaca: { species: 'jacaranda' },
  // dry desert tufts
  jp_dry: { clump: 'tussock', tint: '#c4b498' }, cp_dry: { clump: 'tussock', tint: '#c8bc9c' }, wr_tuft: { clump: 'tussock', tint: '#d0b890' }, du_tuft: { clump: 'tussock', tint: '#d4c094' },
  ts_rose: { species: 'azalea', group: 'red' }, cp_vine: { species: 'autumnbush' },
  // the desert scrub of the built-in scenes (needs world.js to name its meshes)
  st_juniper0: { species: 'juniper' }, st_juniper1: { species: 'juniper' }, st_juniper2: { species: 'juniper' }, st_pear: { species: 'prickly' },
  // flower and rice tufts that were loose triangles
  ag_mustard: { clump: 'yellow', w: 0.62 }, ag_marigold: { clump: 'yellow', tint: '#ffaa48', w: 0.55 }, np_marigold: { clump: 'yellow', tint: '#ffaa48', w: 0.62 },
  kl_rice: { clump: 'rice', tint: '#f2ffd4', w: 0.62 }, np_rice: { clump: 'rice', tint: '#ffe890', w: 0.62 },
  // Hội An (example.js): water coconut, betel palms, bananas, bamboo and the paddies
  vn1_nypa0: { species: 'nypa', tint: '#b4c29c' }, vn1_nypa1: { species: 'nypa', tint: '#b4c29c' }, vn1_nypa2: { species: 'nypa', tint: '#b4c29c' },
  vn1_nypamid0: { species: 'nypa', tint: '#b4c29c' }, vn1_nypamid1: { species: 'nypa', tint: '#b4c29c' }, vn1_nypafar: { species: 'nypa', tint: '#a8b890', lod: 1.8 },
  vn1_areca: { species: 'areca' }, vn1_banana: { species: 'banana' }, vn1_bamboo0: { species: 'bamboo' }, vn1_bamboo1: { species: 'bamboo' },
  vn1_rice: { clump: 'grass_a', h: 0.46, w: 0.85, tint: '#e6ffaa' },
};

/* ---------- field crops, flower beds and heath ---------- */
// Packs that draw their fields with flat triangles or painted sheets are recognised by part name; the
// forest builds each part again from photographed-looking plant cards, over the same ground.
const CROPS = {
  ts_sun: { crop: 'sun' }, pv_sun: { crop: 'sun', seed: 3 },
  pv_lav: { crop: 'lav' }, pv_lav2: { crop: 'lav', seed: 5 }, pv_lavfar: { crop: 'lavblock' },
  ts_wheat: { crop: 'wheat' }, pv_wheat: { crop: 'wheat', seed: 2 }, ts_wheatbig: { crop: 'wheat', size: 7, seed: 4 },
  ts_vine: { crop: 'vine', keep: true },
  eut_bed: { crop: 'bed' }, eut_bedfar: { crop: 'bedfar' },
  eut_bloom0: { crop: 'bloom', colour: '#d8141f' }, eut_bloom1: { crop: 'bloom', colour: '#ffc800', seed: 2 }, eut_bloom2: { crop: 'bloom', colour: '#ee5f96', seed: 3 },
  enh_heather: { crop: 'heather' },
  // creepers and flowers tumbling over walls: photographed leaves through the same space
  am_ivy: { crop: 'tumble', cells: ['bush', 'broad_b'], colour: '#cfe0b0' }, am_bouga: { crop: 'tumble', cells: ['bract', 'bract', 'bract', 'bush'] },
};

// One part's worth of plants. `far` is the lighter patch that takes over further off.
function cropGeometry({ crop, size, seed = 1, colour, cells }, far, box) {
  const b = new Builder(), dye = [], rnd = random(seed * 31 + crop.length);
  const own = !cells && colour && new THREE.Color(colour);
  // a card standing (or, for `flat`, lying) at x, z; returns nothing, fills the builder
  // `dir` leans the card right over (domed plants), shaded by height over the ground, not over its foot
  const add = (cell, x, z, h, w, yaw, { y = -0.05, dyed = 0, tint = [1, 1, 1], flat = false, lean = 0.08, give = 1, dir, over } = {}) => {
    const first = b.p.length / 3, phase = rnd();
    if (flat) card(b, cell, V(x, y, z + h / 2), V(0, 0, -1), h, w, { face: UP, tint, rows: 1 });
    else card(b, cell, V(x, y, z), dir || V(rnd.range(-lean, lean), 1, rnd.range(-lean, lean)), h, w, { face: dirFrom(yaw, 0), tint, rows: 1 });
    for (let i = first; i < b.p.length / 3; i++) {
      const t = flat ? 0 : clamp01((b.p[i * 3 + 1] - (over ? -0.05 : y)) / (over || h));
      // shaded down among the stems, light on top; lit as ground cover, not as a wall
      const k = flat ? 1 : lerp(0.66, 1.08, t);
      for (let c = 0; c < 3; c++) b.c[i * 3 + c] *= k;
      b.n.splice(i * 3, 3, 0, 1, 0);
      b.s.splice(i * 4, 4, t * t * h * 0.9 * give, 0, t * h * 0.5 * give, phase);
      dye[i] = dyed;
    }
  };
  const grid = (cols, rows, wide, deep, jitter, plant) => {
    for (let i = 0; i < cols; i++) {
      for (let j = 0; j < rows; j++) {
        plant(((i + 0.5) / cols - 0.5) * wide + rnd.range(-jitter, jitter), ((j + 0.5) / rows - 0.5) * deep + rnd.range(-jitter, jitter), i, j);
      }
    }
  };
  const face = Math.PI / 2; // local +z
  if (crop === 'sun') {
    grid(far ? 2 : 3, far ? 3 : 4, 2.4, 2.4, 0.22, (x, z) => {
      const h = rnd.range(1.18, 1.8), cell = rnd() < 0.3 ? 'sunflower_b' : 'sunflower', yaw = face + rnd.range(-0.45, 0.45);
      add(cell, x, z, h, h * (far ? 0.66 : 0.5), yaw, { give: 0.5, tint: shade(rnd, [0.96, 0.86, 0.66], 0.1) });
      if (!far) add(cell, x + rnd.range(-0.2, 0.2), z + rnd.range(-0.2, 0.2), h * 0.88, h * 0.44, yaw + Math.PI / 2, { give: 0.5, tint: shade(rnd, [0.84, 0.82, 0.62], 0.1) });
    });
  } else if (crop === 'lav') {
    // closed domes about 1.1 m wide: seen from above the row is a band of flower, not a line
    const n = far ? 6 : 10;
    for (let i = 0; i < n; i++) {
      const x = -3.15 + ((i + 0.5) * 6.3) / n + rnd.range(-0.08, 0.08), h = rnd.range(0.6, 0.76), tint = shade(rnd, [1, 1, 1], 0.14);
      const w = far ? 1.6 : 1.12;
      add('lavender', x, rnd.range(-0.08, 0.08), h, w, face + rnd.range(-0.5, 0.5), { tint, over: h });
      // the shoulders: near, spikes fan out to either side; far off they meet in a purple crown
      for (const side of [-1, 1]) add('lavender', x + rnd.range(-0.12, 0.12), side * (far ? 0.52 : 0.04), h * 1.12, w, face, { tint, dir: V(rnd.range(-0.1, 0.1), 0.72, (far ? -side : side) * rnd.range(0.68, 0.84)), over: h });
      // and near the car the crest closes over them: spikes turned in from both flanks
      if (!far) for (const side of [-1, 1]) add('lavender', x + rnd.range(-0.18, 0.18), side * 0.4, 0.52, 0.8, face, { y: h * 0.54, tint, dir: V(rnd.range(-0.15, 0.15), 0.34, -side * 0.94), over: h });
    }
  } else if (crop === 'lavblock') {
    for (let r = -5.25; r <= 5.3; r += 1.75) {
      for (let i = 0; i < 7; i++) {
        const x = -5.22 + i * 1.74 + rnd.range(-0.15, 0.15), tint = shade(rnd, [1, 1, 1], 0.14);
        for (const side of [-1, 1]) add('lavender', x, r + side * 0.55, 0.86, 1.95, face, { tint, dir: V(0, 0.72, -side * 0.76), over: 0.66 });
      }
    }
  } else if (crop === 'wheat') {
    const wide = size || 3.2, n = size ? 7 : 4;
    grid(n, n, wide, wide, wide / n / 2.5, (x, z) => {
      const h = rnd.range(0.62, 0.82) * (size ? 1.1 : 1), yaw = rnd.range(0, 3.14), tint = shade(rnd, [1, 1, 0.96], 0.1);
      add('wheat', x, z, h, h * 0.9, yaw, { tint });
      if (!far) add('wheat', x, z, h * 0.92, h * 0.85, yaw + 1.57, { tint });
    });
  } else if (crop === 'vine') {
    // a trained hedge of lobed leaves along the wires, running along x, open below
    const n = far ? 6 : 17;
    for (let i = 0; i < n; i++) {
      const x = -1.9 + ((i + 0.5) / n) * 3.8 + rnd.range(-0.12, 0.12), s = rnd.range(0.62, 0.85) * (far ? 1.45 : 1);
      add('plane', x, rnd.range(-0.14, 0.14), s, s, face + rnd.range(-0.9, 0.9), { y: rnd.range(0.38, 0.72), tint: shade(rnd, [0.82, 1, 0.55], 0.16), lean: 0.3, give: 0.3 });
    }
  } else if (crop === 'bed' || crop === 'bedfar' || crop === 'bloom') {
    const bed = crop !== 'bloom', light = far || crop === 'bedfar';
    // the cups take the planting's colour (or their own); leaves and stems stay green
    // (beds are laid a hand's depth below the verge: the plants stand up out of that)
    const head = own ? [own.r * 1.6, own.g * 1.6, own.b * 1.6] : [1.6, 1.6, 1.6], dyed = own ? 0 : 1;
    const clump = (x, z, w, yaw, h = rnd.range(0.58, 0.68)) => {
      add('tulip_leaf', x, z, h, w, yaw, { y: 0.02, lean: 0.03 });
      add('tulip_head', x, z, h, w, yaw, { y: 0.02, tint: shade(rnd, head, 0.08), dyed, lean: 0.03 });
    };
    if (!bed) grid(3, 3, 1.5, 1.5, 0.14, (x, z) => clump(x, z, 0.5, rnd.range(0, 3.14), rnd.range(0.44, 0.54)));
    else {
      // the mass of bloom: heads packed close, seen from above between the standing flowers
      grid(2, light ? 3 : 6, 2.1, 7.9, 0, (x, z) => add('tulip_top', x, z, light ? 2.66 : 1.34, 1.1, 0, { y: light ? 0.5 : 0.42, flat: true, dyed, tint: shade(rnd, head, 0.05) }));
      // across and along by turns, so that the bed is full from the road and from along it
      if (light) grid(2, 6, 1.7, 7.8, 0.1, (x, z, i, j) => clump(x, z, 1.05, (i + j) % 2 ? face + rnd.range(-0.4, 0.4) : rnd.range(-0.4, 0.4)));
      else grid(4, 14, 2.1, 7.8, 0.12, (x, z, i, j) => clump(x, z, 0.6, (i + j) % 2 ? face + rnd.range(-0.5, 0.5) : rnd.range(-0.5, 0.5)));
    }
  } else if (crop === 'tumble') {
    // fill the space of the pack's own curtain with sprays that point outwards and down
    const wide = box.max.x - box.min.x, high = box.max.y - box.min.y, deep = Math.max(0.3, box.max.z - box.min.z);
    const s = Math.min(0.85, Math.max(0.45, high * 0.29)), n = Math.min(far ? 20 : 80, Math.round(((wide * high) / (s * s)) * (far ? 2 : 6.5)) + 8);
    for (let i = 0; i < n; i++) {
      const u = (i * 0.618034 + rnd() * 0.12) % 1, v = (i + rnd()) / n;
      const x = box.min.x + u * wide, top = box.min.y + v * high, z = box.min.z + deep * (0.2 + 0.7 * rnd());
      const cell = cells[(rnd() * cells.length) | 0], len = s * rnd.range(0.75, 1.2) * (far ? 1.4 : 1);
      card(b, cell, V(x, Math.min(box.max.y, top + len * 0.3), z), V(rnd.range(-0.5, 0.5), -1, rnd.range(-0.25, 0.45)), len, len, {
        face: V(rnd.range(-0.6, 0.6), rnd.range(0.1, 0.7), 1), rows: 1, roll: rnd.range(-0.4, 0.4), tint: shade(rnd, [1, 1, 1], 0.14).map((t) => t * lerp(0.72, 1.08, v)),
      });
    }
    for (let i = 0; i < b.p.length / 3; i++) { b.n.splice(i * 3, 3, 0, 0.8, 0.6); b.s.splice(i * 4, 4, 0.02, 0, 0.5, hash(i >> 2)); }
  } else if (crop === 'heather') {
    for (let i = 0; i < (far ? 3 : 5); i++) {
      const a = i * 2.4, r = i ? rnd.range(0.2, 0.5) : 0, h = rnd.range(0.26, 0.4);
      add('heather', Math.cos(a) * r, Math.sin(a) * r, h, h * 2, rnd.range(0, 3.14), { tint: shade(rnd, [0.95, 0.95, 0.95], 0.16) });
    }
  }
  const g = b.build();
  g.setAttribute('aDye', new THREE.Float32BufferAttribute(Array.from({ length: b.p.length / 3 }, (_, i) => dye[i] || 0), 1));
  return g;
}

// Keeps a part's posts and wires (every group but the last, which is its painted foliage) and puts
// the new cards in the foliage's place.
function withPosts(part, cards) {
  const solid = part.groups.slice(0, -1).reduce((n, g) => n + g.count, 0);
  const g = new THREE.BufferGeometry(), own = cards.index ? cards.toNonIndexed() : cards;
  const extra = own.attributes.position.count;
  for (const name of new Set([...Object.keys(part.attributes), ...Object.keys(own.attributes)])) {
    const a = part.attributes[name], c = own.attributes[name], size = (a || c).itemSize;
    const out = new Float32Array((solid + extra) * size);
    if (a) out.set(a.array.subarray(0, solid * size), 0);
    if (c) out.set(c.array, solid * size);
    g.setAttribute(name, new THREE.BufferAttribute(out, size));
  }
  g.addGroup(0, solid, 0);
  g.addGroup(solid, extra, 1);
  g.computeBoundingSphere();
  g.computeBoundingBox();
  return g;
}

// Rock painted green where plants would cling to it (a 'veg' attribute, 0..1) gets real ones.
function clinging(geometry) {
  const p = geometry.attributes.position, veg = geometry.attributes.veg, index = geometry.index;
  const a = V(), b = V(), c = V(), n = V(), faces = [];
  let total = 0;
  for (let i = 0, end = index ? index.count : p.count; i < end; i += 3) {
    const [ia, ib, ic] = [i, i + 1, i + 2].map((k) => (index ? index.getX(k) : k));
    const green = (veg.getX(ia) + veg.getX(ib) + veg.getX(ic)) / 3;
    if (green < 0.4) continue;
    a.fromBufferAttribute(p, ia); b.fromBufferAttribute(p, ib); c.fromBufferAttribute(p, ic);
    n.subVectors(b, a).cross(V().subVectors(c, a));
    const area = n.length() / 2;
    if (area < 1e-4 || n.y / (2 * area) < 0.05 || a.y < 0.6) continue;
    total += area * green;
    faces.push([ia, ib, ic, total]);
  }
  const list = [], count = Math.min(300, Math.floor(total / 3)), r = random(faces.length);
  for (let k = 0; k < count; k++) {
    const want = r() * total;
    let lo = 0, hi = faces.length - 1;
    while (lo < hi) { const mid = (lo + hi) >> 1; if (faces[mid][3] < want) lo = mid + 1; else hi = mid; }
    const [ia, ib, ic] = faces[lo];
    let u = r(), v = r();
    if (u + v > 1) { u = 1 - u; v = 1 - v; }
    a.fromBufferAttribute(p, ia); b.fromBufferAttribute(p, ib).sub(a); c.fromBufferAttribute(p, ic).sub(a);
    const kind = r();
    list.push({ at: a.clone().addScaledVector(b, u).addScaledVector(c, v).add(V(0, -0.45, 0)), h: kind < 0.2 ? r.range(2, 3.8) : r.range(1.1, 2.4), species: kind < 0.2 ? 'camphor' : 'bush', w: kind < 0.2 ? 1.15 : 1.5, fixed: true, lod: 2.5 });
  }
  return list;
}

const HSL = { h: 0, s: 0, l: 0 };
const hueName = (c) => {
  c.getHSL(HSL, THREE.SRGBColorSpace);
  const h = HSL.h;
  if (HSL.s < 0.2 && HSL.l > 0.7) return 'white';
  if (h < 0.035 || h > 0.955) return 'red';
  if (h < 0.105) return 'orange';
  if (h < 0.175) return 'gold';
  if (h < 0.45) return 'green';
  return h < 0.84 ? 'purple' : 'pink';
};

/* ---------- barks that are painted rather than photographed ---------- */
function paintedBark(kind) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 512;
  const g = c.getContext('2d');
  const r = random(kind === 'birch' ? 5 : 9);
  g.fillStyle = kind === 'birch' ? '#cfccc2' : '#e4e4de';
  g.fillRect(0, 0, 256, 512);
  if (kind === 'cactus') {
    for (let i = 0; i < 1500; i++) {
      g.fillStyle = `rgba(${r() < 0.5 ? '255,255,235' : '80,100,60'},${r.range(0.05, 0.22)})`;
      g.beginPath(); g.ellipse(r() * 256, r() * 512, r.range(2, 12), r.range(2, 12), 0, 0, 7); g.fill();
    }
    // the little felted eyes and their spines, set in slanting rows
    for (let row = 0; row < 12; row++) {
      for (let col = 0; col < 5; col++) {
        const x = col * 51 + (row % 2) * 26 + r.range(-4, 4), y = row * 43 + r.range(-4, 4);
        g.fillStyle = 'rgba(90,72,40,.75)';
        g.beginPath(); g.arc(x, y, r.range(2.5, 4), 0, 7); g.fill();
        g.strokeStyle = 'rgba(255,248,215,.9)'; g.lineWidth = 1.2;
        for (let k = 0; k < 4; k++) { const a = r.range(0, 6.3), l = r.range(6, 13); g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
      }
    }
  }
  for (let i = 0; i < (kind === 'cactus' ? 0 : 900); i++) {
    g.fillStyle = r() < 0.5 ? `rgba(255,255,255,${r.range(0.05, 0.25)})` : `rgba(70,62,50,${r.range(0.03, 0.16)})`;
    g.fillRect(r() * 256, r() * 512, kind === 'birch' ? r.range(6, 40) : r.range(1, 4), kind === 'birch' ? r.range(1, 3) : r.range(10, 70));
  }
  if (kind === 'birch') {
    // dark lenticels in level dashes, and the black chevrons under old branches
    for (let i = 0; i < 170; i++) {
      g.fillStyle = `rgba(38,32,26,${r.range(0.45, 0.9)})`;
      g.beginPath(); g.ellipse(r() * 256, r() * 512, r.range(4, 22), r.range(1, 3.2), 0, 0, 7); g.fill();
    }
    for (let i = 0; i < 7; i++) {
      const x = r() * 256, y = r() * 512, w = r.range(16, 44);
      g.fillStyle = 'rgba(30,26,22,.85)';
      g.beginPath(); g.moveTo(x - w, y + w * 0.45); g.quadraticCurveTo(x, y - w * 0.5, x + w, y + w * 0.45); g.quadraticCurveTo(x, y + w * 0.1, x - w, y + w * 0.45); g.fill();
    }
  }
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 4;
  return { map, normal: null };
}

/* ---------- the forest ---------- */
const NEAR = 32, MID = 92, BAND0 = 4, BAND1 = 10, SHADOW_REACH = 62;
const CAPACITY = [200, 260, 700], FAR_CAPACITY = 14000;

// Geometry that shares vertex data but carries its own per-instance attributes.
function instanced(geo, extra) {
  const g = new THREE.BufferGeometry();
  for (const [name, a] of Object.entries(geo.attributes)) g.setAttribute(name, a);
  g.setIndex(geo.index);
  for (const [name, a] of Object.entries(extra)) g.setAttribute(name, a);
  return g;
}
const dynamic = (n, size) => new THREE.InstancedBufferAttribute(new Float32Array(n * size), size).setUsage(THREE.DynamicDrawUsage);

export class Forest {
  constructor(scene, { cards: image, barks: photographed }) {
    this.group = new THREE.Group();
    this.group.name = 'forest';
    scene.add(this.group);
    const cards = this.cards = atlasTexture(image);
    const barks = { ...photographed, birch: paintedBark('birch'), smooth: paintedBark('smooth'), cactus: paintedBark('cactus') };

    const wood = this.wood = {};
    for (const [name, maps] of Object.entries(barks)) {
      wood[name] = plantMaterial({ map: maps.map, normalMap: maps.normal || null, vertexColors: true }, { fade: true, cherry: name === 'sakura', bark: !!maps.normal && name !== 'sakura' });
      // the relief of the bark has to read from a moving car; old cherry bark is deeply ridged
      if (maps.normal) wood[name].normalScale.setScalar(name === 'sakura' ? 2.3 : name === 'palm' ? 1.4 : 1.8);
    }
    const cutout = { map: cards, vertexColors: true, side: THREE.DoubleSide, alphaTest: 0.5, alphaToCoverage: true };
    this.leaf = plantMaterial(cutout, { leaves: true, fade: true });
    // grass, rice and reeds that packs plant: drawn by their own instanced meshes
    this.tuft = plantMaterial({ ...cutout, envMapIntensity: 0.5 }, { leaves: true });
    // field crops: the same, with the flower cups of a bed taking the planting's colour
    this.crop = plantMaterial({ ...cutout, envMapIntensity: 0.5 }, { leaves: true });
    const lit = this.crop.onBeforeCompile;
    this.crop.onBeforeCompile = (sh) => {
      lit(sh);
      // the cards are all lit as ground cover, which would let snow bury a whole field: only dust it
      sh.fragmentShader = sh.fragmentShader.replace('.34 + (clump - .5) * 1.7 + dot(normal, up) * .36', '.3 + (clump - .5) * 1.8')
        // their normals point straight up, which leaves no sideways direction to lean towards
        .replace('normalize(normal - up * dot(normal, up) + 1e-4)', 'normalize(vViewPosition - up * dot(vViewPosition, up) + 1e-4)');
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nattribute float aDye;')
        .replace('#include <color_vertex>', `#include <color_vertex>
          #ifdef USE_INSTANCING_COLOR
            vColor.rgb = color.rgb * mix(vec3(1.), instanceColor.rgb, aDye);
          #endif`);
    };
    this.crop.customProgramCacheKey = () => 'veg2-crop';
    this.sown = new Map();
    this.woodDepth = Object.fromEntries(Object.keys(wood).map((k) => [k, depthMaterial()]));
    this.leafDepth = depthMaterial();
    this.materials = [...Object.values(wood), this.leaf, this.tuft, this.crop];

    this.variants = [];
    this.species = {};
    for (const [name, [bark, builders]] of Object.entries(SPECIES)) {
      this.species[name] = builders.map((make) => this.variant(name, bark, make));
    }

    // billboards for everything further away: each tree is photographed with multisampling into a
    // target the size of one picture and copied to the sheet, which needs none of its own
    const target = (srgb, width, height, more) => new THREE.WebGLRenderTarget(width, height, { colorSpace: srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace, ...more });
    const sheet = (srgb) => {
      const rt = target(srgb, COLS * CELL_W, CELL_H, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, depthBuffer: false });
      rt.texture.anisotropy = 4;
      return rt;
    };
    this.albedo = sheet(true);
    this.normals = sheet(false);
    const shot = (srgb) => target(srgb, CELL_W - 2 * PAD, CELL_H - 2 * PAD, { samples: 4 });
    this.shots = [shot(true), shot(false)];
    this.rows = 1;
    const quad = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0);
    const matrix = dynamic(FAR_CAPACITY, 16), color = dynamic(FAR_CAPACITY, 3), fade = dynamic(FAR_CAPACITY, 1), cell = dynamic(FAR_CAPACITY, 1);
    const cherries = this.species.sakura;
    const mat = billboardMaterial(this.albedo.texture, this.normals.texture, new THREE.Vector2(cherries[0].id, cherries.at(-1).id));
    const mesh = new THREE.InstancedMesh(instanced(quad, { aFade: fade, aCell: cell }), mat, 1);
    mesh.instanceMatrix = matrix;
    mesh.instanceColor = color;
    mesh.count = 0;
    mesh.visible = false;
    mesh.frustumCulled = false;
    this.group.add(mesh);
    this.far = { matrix, color, fade, cell, mesh, count: 0 };
    this.materials.push(mat);
    this.billboards = mat;

    this.petals = petalFall();
    this.group.add(this.petals.mesh);
    this.materials.push(this.petals.mesh.material);

    this.baked = 0; // variants already photographed
    this.adopted = new Set(); // groups whose stand-in parts are now plants
    this.clumps = new Map();
    this.frustum = new THREE.Frustum();
    this.projection = new THREE.Matrix4();
    this.sphere = new THREE.Sphere();
    this.barks = barks;
  }

  // One shape of one kind of tree: its two levels of detail and their instanced meshes.
  variant(name, bark, make) {
    const lods = [make(0), make(1)].map((t) => ({ wood: t.wood.build(), leaves: t.leaves.build() }));
    const box = new THREE.Box3();
    for (const g of [lods[0].wood, lods[0].leaves]) {
      if (!g.attributes.position.count) continue;
      g.computeBoundingBox();
      box.union(g.boundingBox);
    }
    const variant = {
      id: this.variants.length, bark, lods,
      radius: Math.max(box.max.x, -box.min.x, box.max.z, -box.min.z),
      top: Math.max(1, box.max.y),
      sheds: name === 'sakura',
    };
    // near / mid with shadows / mid without / out of view, there for its shadow only
    variant.buckets = [0, 1, 1, 1].map((lod, i) => {
      const n = CAPACITY[i === 3 ? 1 : i];
      const matrix = dynamic(n, 16), color = dynamic(n, 3), fade = dynamic(n, 1);
      const meshes = [[lods[lod].wood, this.wood[bark], this.woodDepth[bark], lods[1].wood], [lods[lod].leaves, this.leaf, this.leafDepth, lods[1].leaves]].filter(([geo]) => geo.attributes.position.count).map(([geo, mat, depth, light]) => {
        // A shadow has no use for the full tree's detail: the near mesh carries the light tree after the
        // full one, and the shadow pass draws that part alone.
        const both = i === 0 && geo.index && light.attributes.position.count ? mergeGeometries([geo, light]) : null;
        const mesh = new THREE.InstancedMesh(instanced(both || geo, { aFade: fade }), mat, 1);
        if (both) {
          const full = geo.index.count, rest = both.index.count - full, g = mesh.geometry;
          g.setDrawRange(0, full);
          mesh.onBeforeShadow = () => g.setDrawRange(full, rest);
          mesh.onAfterShadow = () => g.setDrawRange(0, full);
        }
        mesh.instanceMatrix = matrix;
        mesh.instanceColor = color;
        mesh.count = 0;
        mesh.visible = false;
        mesh.frustumCulled = false;
        mesh.castShadow = i !== 2;
        if (i === 3) {
          const g = mesh.geometry;
          g.setDrawRange(0, 0);
          mesh.onBeforeShadow = () => g.setDrawRange(0, Infinity);
          mesh.onAfterShadow = () => g.setDrawRange(0, 0);
        }
        mesh.receiveShadow = true;
        mesh.customDepthMaterial = depth;
        this.group.add(mesh);
        return mesh;
      });
      return { matrix, color, fade, meshes, count: 0, capacity: n };
    });
    this.variants.push(variant);
    return variant;
  }

  // The shapes of a kind, grown the first time a place asks for it.
  kind(name) {
    if (!this.species[name]) {
      const later = LATER[name] || LATER.camphor;
      this.species[name] = LATER[name] ? later[1].map((make) => this.variant(name, later[0], make)) : this.kind('camphor');
    }
    return this.species[name];
  }

  // Photographs every tree once, colour and normals, for the billboards.
  bake(renderer) {
    const rows = Math.ceil(this.variants.length / COLS);
    if (rows > this.rows) {
      this.rows = rows + (rows % 2);
      for (const rt of [this.albedo, this.normals]) rt.setSize(COLS * CELL_W, this.rows * CELL_H);
      this.billboards.userData.size.set(COLS * CELL_W, this.rows * CELL_H);
      this.baked = 0;
    }
    const fresh = this.variants.slice(this.baked);
    this.baked = this.variants.length;
    // may run in the middle of a frame, so everything touched is put back
    const previous = renderer.getRenderTarget(), autoClear = renderer.autoClear;
    const clear = renderer.getClearColor(new THREE.Color()), alpha = renderer.getClearAlpha();
    renderer.autoClear = true;
    renderer.setClearColor(0x000000, 0);
    const camera = new THREE.OrthographicCamera(-1, 1, 1, 0, 0.1, 20);
    camera.position.set(0, 0, 5);
    const print = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      uniforms: { map: { value: null } }, blending: THREE.NoBlending, depthTest: false, depthWrite: false,
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
      fragmentShader: 'uniform sampler2D map; varying vec2 vUv; void main(){ gl_FragColor = texture2D(map, vUv); }',
    }));
    print.frustumCulled = false;
    for (const [rt, shot, normals] of [[this.albedo, this.shots[0], false], [this.normals, this.shots[1], true]]) {
      const materials = new Map();
      const material = (map, cutout, cherry) => {
        if (!materials.has(map)) materials.set(map, bakeShader(map, cutout, normals, cherry));
        return materials.get(map);
      };
      print.material.uniforms.map.value = shot.texture;
      rt.texture.generateMipmaps = true; // so that the sheet is made with room for all its sizes
      renderer.initRenderTarget(rt);
      for (const [i, v] of fresh.entries()) {
        const scene = new THREE.Scene();
        scene.add(new THREE.Mesh(v.lods[0].wood, material(this.barks[v.bark].map, false, v.bark === 'sakura')),
          new THREE.Mesh(v.lods[0].leaves, material(this.cards, true)));
        camera.left = -v.radius; camera.right = v.radius; camera.top = v.top; camera.bottom = 0;
        camera.updateProjectionMatrix();
        renderer.setRenderTarget(shot);
        renderer.render(scene, camera);
        // onto the sheet; its smaller sizes are worked out once, after the last picture
        const x = (v.id % COLS) * CELL_W, y = Math.floor(v.id / COLS) * CELL_H;
        rt.viewport.set(x + PAD, y + PAD, CELL_W - 2 * PAD, CELL_H - 2 * PAD);
        rt.texture.generateMipmaps = i === fresh.length - 1;
        renderer.setRenderTarget(rt);
        renderer.autoClear = false;
        renderer.render(print, camera);
        renderer.autoClear = true;
      }
      materials.forEach((m) => m.dispose());
    }
    print.material.dispose();
    print.geometry.dispose();
    renderer.setRenderTarget(previous);
    renderer.setClearColor(clear, alpha);
    renderer.autoClear = autoClear;
  }

  // One planted tree. y = ground height, z = position within its chunk.
  plant(species, x, y, z, height, { rot = 0, width = 1, color, pick = 0, lean } = {}) {
    const list = this.kind(species);
    const variant = list[Math.floor(pick * list.length) % list.length];
    // cherries planted in a row must not stand like a fence: each gets its own size, its own
    // place along the row and a lean of its own
    let leanX = lean?.[0] || 0, leanZ = lean?.[1] || 0;
    if (species === 'sakura') {
      const own = (k) => hash(x * 1.73 + z * 0.91 + k * 37.1);
      height *= 0.8 + own(1) * 0.42;
      width *= 0.9 + own(2) * 0.22;
      z += (own(3) - 0.5) * 3;
      leanX = (own(4) - 0.5) * 0.13;
      leanZ = (own(5) - 0.5) * 0.13;
    }
    const c = Math.cos(rot) * height * width, s = Math.sin(rot) * height * width;
    // every tree a slightly different shade
    const k = 0.86 + hash(x * 3.1 + z * 7.7) * 0.28, warm = (hash(x * 9.3 + z * 1.9) - 0.5) * 0.16;
    return {
      variant, x, y, z, height,
      matrix: [c, 0, -s, 0, leanX * height, height, leanZ * height, 0, s, 0, c, 0, x, y, z, 1],
      r: (color?.r ?? 1) * k * (1 + warm), g: (color?.g ?? 1) * k, b: (color?.b ?? 1) * k * (1 - warm),
      lod: Math.min(1.7, Math.max(0.75, Math.sqrt(9 / height))),
      half: variant.radius * height * width, width,
    };
  }

  // Sorts every tree into a level of detail for this camera.
  update(renderer, camera, chunks, quality = 1) {
    this.gather();
    if (this.baked !== this.variants.length) this.bake(renderer);
    wind.uWindTime.value = (performance.now() / 1000) % 3600;
    this.projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    this.frustum.setFromProjectionMatrix(this.projection);
    const eye = camera.position;
    const near = NEAR * quality, mid = MID * quality;
    for (const v of this.variants) for (const b of v.buckets) b.count = 0;
    const far = this.far;
    far.count = 0;

    const put = (bucket, t, z, fade) => {
      const i = bucket.count;
      if (i >= bucket.capacity) return;
      bucket.count++;
      const m = bucket.matrix.array, o = i * 16;
      for (let k = 0; k < 16; k++) m[o + k] = t.matrix[k];
      m[o + 14] = z;
      const c = bucket.color.array;
      c[i * 3] = t.r; c[i * 3 + 1] = t.g; c[i * 3 + 2] = t.b;
      bucket.fade.array[i] = fade;
    };

    const shedding = [];
    const groves = [];
    for (const chunk of chunks.values()) groves.push([chunk.group, chunk.plants]);
    for (const root of this.adopted) groves.push([root, root.userData.plants]);
    for (const [root, plants] of groves) {
      const offset = root.position.z;
      for (const t of plants) {
        const z = t.z + offset;
        const dx = t.x - eye.x, dz = z - eye.z, flat = dx * dx + dz * dz;
        this.sphere.center.set(t.x, t.y + t.height * 0.55, z);
        this.sphere.radius = t.height * 0.55 + t.half;
        const seen = this.frustum.intersectsSphere(this.sphere);
        const close = flat < SHADOW_REACH * SHADOW_REACH;
        if (t.variant.sheds && flat < PETAL_REACH * PETAL_REACH && (seen || flat < 900)) shedding.push({ t, z, flat });
        if (!seen && !close) continue;
        const d = Math.sqrt(flat) * t.lod;
        const v = t.variant;
        // behind the camera or beside it: its shadow may still fall into view, the tree itself cannot be seen
        if (!seen) { put(v.buckets[3], t, z, 1); continue; }
        const a = clamp01((d - near + BAND0) / (2 * BAND0)), b = clamp01((d - mid + BAND1) / (2 * BAND1));
        if (a < 1) put(v.buckets[0], t, z, a > 0 ? -a : 1);
        if (a > 0 && b < 1) put(v.buckets[close ? 1 : 2], t, z, a < 1 ? a : b > 0 ? -b : 1);
        // (small shrubs are not worth a picture half a kilometre off)
        if (b > 0 && seen && far.count < FAR_CAPACITY && (t.height > 2.2 || flat < 240 * 240)) {
          const i = far.count++, m = far.matrix.array, o = i * 16;
          const w = 2 * v.radius * t.height * t.width, h = v.top * t.height;
          m[o] = w; m[o + 1] = 0; m[o + 2] = 0; m[o + 3] = 0;
          m[o + 4] = 0; m[o + 5] = h; m[o + 6] = 0; m[o + 7] = 0;
          m[o + 8] = 0; m[o + 9] = 0; m[o + 10] = w; m[o + 11] = 0;
          m[o + 12] = t.x; m[o + 13] = t.y; m[o + 14] = z; m[o + 15] = 1;
          const c = far.color.array;
          c[i * 3] = t.r; c[i * 3 + 1] = t.g; c[i * 3 + 2] = t.b;
          far.fade.array[i] = b < 1 ? b : 1;
          far.cell.array[i] = v.id;
        }
      }
    }

    this.shed(shedding, quality);

    const upload = (attribute, count) => {
      attribute.clearUpdateRanges();
      attribute.addUpdateRange(0, count * attribute.itemSize);
      attribute.needsUpdate = true;
    };
    for (const v of this.variants) {
      for (const b of v.buckets) {
        for (const mesh of b.meshes) { mesh.count = b.count; mesh.visible = b.count > 0; }
        if (!b.count) continue;
        upload(b.matrix, b.count); upload(b.color, b.count); upload(b.fade, b.count);
      }
    }
    far.mesh.count = far.count;
    far.mesh.visible = far.count > 0;
    if (far.count) for (const a of [far.matrix, far.color, far.fade, far.cell]) upload(a, far.count);
  }

  // Finds the chunks and set pieces that have appeared (and forgets those that are gone), and takes
  // over every stand-in part they carry.
  gather() {
    for (const root of this.adopted) if (!root.parent) this.adopted.delete(root);
    for (const root of this.group.parent.children) {
      if (!root.isGroup || root === this.group || root.userData.plants) continue;
      root.userData.plants = [];
      for (const mesh of root.children.filter((m) => m.isMesh)) {
        const geometry = mesh.userData.near || mesh.geometry;
        const spec = geometry.userData.grows || (mesh.isInstancedMesh && (ADOPT[mesh.name] || CROPS[mesh.name]));
        const sprouts = geometry.userData.sprouts || (geometry.attributes.veg && (geometry.userData.sprouts = clinging(geometry)));
        if (spec?.crop) this.sow(mesh, spec);
        else if (spec && mesh.isInstancedMesh) this.adopt(root, mesh, spec);
        else if (sprouts) {
          const m = new THREE.Matrix4();
          if (mesh.isInstancedMesh) for (let i = 0; i < mesh.count; i++) { mesh.getMatrixAt(i, m); this.sprout(root, sprouts, m); }
          else { mesh.updateMatrix(); this.sprout(root, sprouts, mesh.matrix); }
          if (geometry.userData.hollow) root.remove(mesh); // there was nothing else to the part
        }
      }
      if (root.userData.plants.length) this.adopted.add(root);
    }
  }

  sprout(root, sprouts, matrix) {
    const at = new THREE.Vector3(), size = new THREE.Vector3().setFromMatrixScale(matrix);
    for (const p of sprouts) {
      at.copy(p.at).applyMatrix4(matrix);
      const k = hash(at.x * 1.7 + at.z * 2.3 + p.at.y);
      const t = this.plant(p.species, at.x, at.y, at.z, p.fixed ? p.h : p.h * size.y, { rot: k * 6.283, width: p.w ?? 1, color: p.color, pick: hash(k * 91.7) });
      if (p.lod) t.lod *= p.lod;
      root.userData.plants.push(t);
    }
  }

  // One part's instances become trees of the forest, or tufts that keep the part's own mesh.
  adopt(root, mesh, spec) {
    let { h, w } = spec;
    if (!h) {
      const g = mesh.userData.near || mesh.geometry;
      g.computeBoundingBox();
      const b = g.boundingBox;
      h = Math.max(0.2, b.max.y);
      if (spec.clump) w = Math.max(0.3, (b.max.x - b.min.x) * 0.75);
    }
    w ??= 1;
    const tint = new THREE.Color(spec.tint || '#ffffff'), own = new THREE.Color();
    if (spec.clump) {
      mesh.geometry = this.tuftGeometry(spec.clump, h, w);
      mesh.material = this.tuft;
      mesh.userData.near = mesh.userData.lod = undefined;
      mesh.castShadow = false;
      mesh.customDepthMaterial = undefined;
      const tints = spec.tints?.map((c) => new THREE.Color(c));
      for (let i = 0; i < mesh.count; i++) {
        if (mesh.instanceColor) mesh.getColorAt(i, own); else own.set('#ffffff');
        mesh.setColorAt(i, own.lerp(WHITE, 0.6).multiply(tints ? tints[(i * 7 + (i >> 3)) % tints.length] : tint));
      }
      mesh.instanceColor.needsUpdate = true;
      mesh.computeBoundingSphere();
      return;
    }
    const m = new THREE.Matrix4(), at = new THREE.Vector3(), turn = new THREE.Quaternion(), size = new THREE.Vector3(), euler = new THREE.Euler(), up = new THREE.Vector3();
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, m);
      m.decompose(at, turn, size);
      const own1 = (k) => hash(at.x * 1.37 + at.z * 2.11 + k * 19.7);
      let species = spec.species, group = spec.group, color = null;
      if (mesh.instanceColor) {
        mesh.getColorAt(i, own);
        if (own.r + own.g + own.b < 2.97) color = own;
      }
      const hue = color && hueName(color);
      if (species === 'autumn') {
        if (hue === 'green') species = 'camphor';
        else if (hue === 'gold' && own1(3) < 0.5) species = 'ginkgo';
        else { species = 'maple'; group = hue || (own1(4) < 0.4 ? 'red' : own1(4) < 0.7 ? 'orange' : 'gold'); }
      } else if (GROUPS[species] && !group) group = hue;
      const list = this.kind(species);
      const members = GROUPS[species]?.[group];
      const pick = members ? (members[Math.floor(own1(5) * members.length)] + 0.5) / list.length : own1(5);
      // the colour asked for only leans the leaves: they already carry their own
      const lean = new THREE.Color(1, 1, 1);
      if (color && !members && species !== 'ginkgo') {
        const top = Math.max(color.r, color.g, color.b, 0.05);
        lean.lerp(own.clone().multiplyScalar(1 / top), spec.mix ?? 0.25);
      }
      const height = h * size.y * (0.9 + own1(1) * 0.22);
      up.set(0, 1, 0).applyQuaternion(turn);
      const t = this.plant(species, at.x, at.y, at.z, height, {
        rot: euler.setFromQuaternion(turn, 'YXZ').y, width: w * Math.min(1.35, Math.max(0.75, size.x / size.y)),
        color: lean.multiply(tint), pick, lean: [up.x / Math.max(0.5, up.y), up.z / Math.max(0.5, up.y)],
      });
      if (spec.lod) t.lod *= spec.lod;
      root.userData.plants.push(t);
    }
    root.remove(mesh);
  }

  // One field part's instances keep their places and get the crop cards for a mesh.
  sow(mesh, spec) {
    const posts = spec.keep && Array.isArray(mesh.material);
    let made = this.sown.get(mesh.name);
    if (!made) {
      const build = (far, original) => {
        original.computeBoundingBox();
        const cards = cropGeometry(spec, far, original.boundingBox);
        // the pack's colours tint its own painted leaves; ours carry theirs
        if (spec.cells && spec.colour) {
          const tint = new THREE.Color(spec.colour), c = cards.attributes.color.array;
          for (let i = 0; i < c.length; i += 3) { c[i] *= tint.r; c[i + 1] *= tint.g; c[i + 2] *= tint.b; }
        }
        if (!posts) { cards.computeBoundingSphere(); cards.computeBoundingBox(); return cards; }
        return withPosts(original, cards);
      };
      made = [build(false, mesh.userData.near || mesh.geometry), build(true, mesh.userData.lod || mesh.geometry)];
      this.sown.set(mesh.name, made);
    }
    // the world swaps the two by distance, for parts that came with a lighter model
    if (mesh.userData.lod) [mesh.userData.near, mesh.userData.lod] = made;
    mesh.geometry = made[0];
    mesh.material = posts ? [mesh.material[0], this.crop] : this.crop;
    mesh.castShadow = false;
    mesh.customDepthMaterial = undefined;
    mesh.computeBoundingSphere();
  }

  tuftGeometry(cell, h, w) {
    const key = `${cell}/${h}/${w}`;
    let g = this.clumps.get(key);
    if (!g) {
      this.clumps.set(key, g = clumpGeometry(cell, w / h).scale(h, h, h));
      // the wind moves things in their own units, which have just grown or shrunk
      const sway = g.attributes.sway;
      for (let i = 0; i < sway.count; i++) sway.setXYZ(i, sway.getX(i) * h, sway.getY(i) * h, sway.getZ(i) * h);
    }
    return g;
  }

  // Gives the nearest cherries their falling petals; a tree keeps its petals while it stays near.
  shed(near, quality) {
    const { mesh, trees, held } = this.petals;
    near.sort((a, b) => a.flat - b.flat);
    if (near.length > PETAL_TREES) near.length = PETAL_TREES;
    const wanted = new Map(near.map((n) => [n.t, n.z]));
    held.forEach((t, i) => { if (t && !wanted.has(t)) held[i] = null; });
    for (const { t } of near) {
      if (!held.includes(t)) held[held.indexOf(null)] = t;
    }
    let any = false;
    held.forEach((t, i) => {
      if (!t) { trees[i].w = 0; return; }
      any = true;
      trees[i].set(t.x, t.y, wanted.get(t), t.height);
    });
    mesh.visible = any;
    mesh.geometry.instanceCount = Math.round(PETAL_TREES * PETALS_EACH * (quality < 1 ? 0.5 : 1));
  }
}
