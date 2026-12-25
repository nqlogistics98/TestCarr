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

// light coming through leaves and petals when the sun is behind them
const TRANSLUCENCY = `#include <lights_fragment_end>
  #if NUM_DIR_LIGHTS > 0
    {
      float back = pow(saturate(dot(geometryViewDir, -directionalLights[0].direction)), 4.);
      float wrap = saturate(-dot(normal, directionalLights[0].direction) * .5 + .5);
      reflectedLight.directDiffuse += diffuseColor.rgb * directionalLights[0].color * RECIPROCAL_PI
        * (back * .9 + wrap * .22) * (diffuseColor.r > diffuseColor.g ? vec3(1.) : vec3(1.05, 1.1, .7));
    }
  #endif`;

// Cherry blossom (the atlas box x < .5, .5 < y < .75, see tools/impostors.mjs). Petals are thin,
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

// Cherry bark: rows of short pale lenticels round the trunk, deep contrast and crusts of lichen.
const CHERRY_BARK = `#include <map_fragment>
  {
    float lum = dot(diffuseColor.rgb, vec3(.2126, .7152, .0722));
    diffuseColor.rgb = mix(vec3(lum), diffuseColor.rgb, .55) * clamp(pow(lum / .15, 1.3), .4, 2.2);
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

export function plantMaterial(opts, { leaves = false, fade = false, cherry = false } = {}) {
  const m = new THREE.MeshStandardMaterial({ roughness: leaves ? 0.78 : 0.95, envMapIntensity: leaves ? 0.55 : 0.7, ...opts });
  m.onBeforeCompile = (sh) => {
    addWind(sh);
    if (fade) addFade(sh);
    if (cherry) sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', CHERRY_BARK);
    // foliage is lit as a rounded volume, so back faces must not flip their normals
    if (leaves) {
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal = normalize(vNormal);\n nonPerturbedNormal = normal;')
        .replace('#include <lights_fragment_end>', TRANSLUCENCY)
        .replace('#include <lights_physical_pars_fragment>', `#include <lights_physical_pars_fragment>\n${BLOSSOM_PARS}`)
        // a card seen edge on would draw a hard line across the crown: let it melt away
        .replace('#include <alphatest_fragment>', `
          float blossom = step(vMapUv.x, .5) * step(.5, vMapUv.y) * step(vMapUv.y, .75);
          {
            vec3 flatN = normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition)));
            diffuseColor.a *= smoothstep(.02, mix(.13, .3, blossom), abs(dot(flatN, normalize(vViewPosition))));
          }
          #include <alphatest_fragment>`)
        .replace('#include <opaque_fragment>', `
          if (blossom > .5) outgoingLight = blossomLight(outgoingLight, diffuseColor.rgb, geometryViewDir);
          #include <opaque_fragment>`);
      addSettling(sh, 'vMapUv');
    }
  };
  m.customProgramCacheKey = () => `veg2${leaves ? '-leaf' : ''}${fade ? '-fade' : ''}${cherry ? '-cherry' : ''}`;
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
// Mipmaps that keep cut-out foliage as dense far away as it is up close, with no dark fringes.
export function atlasTexture(image) {
  const size = atlas.size;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const g = canvas.getContext('2d', { willReadFrequently: true });
  g.drawImage(image, 0, 0, size, size);
  const levels = [{ data: new Uint8Array(g.getImageData(0, 0, size, size).data.buffer), width: size, height: size }];

  while (levels.at(-1).width > 1) {
    const { data, width } = levels.at(-1);
    const w = width >> 1, out = new Uint8Array(w * w * 4);
    for (let y = 0; y < w; y++) {
      for (let x = 0; x < w; x++) {
        const a = (y * 2 * width + x * 2) * 4, b = a + 4, c = a + width * 4, d = c + 4, o = (y * w + x) * 4;
        const wa = data[a + 3], wb = data[b + 3], wc = data[c + 3], wd = data[d + 3], sum = wa + wb + wc + wd;
        for (let k = 0; k < 3; k++) {
          out[o + k] = sum ? (data[a + k] * wa + data[b + k] * wb + data[c + k] * wc + data[d + k] * wd) / sum
            : (data[a + k] + data[b + k] + data[c + k] + data[d + k]) / 4;
        }
        out[o + 3] = sum / 4;
      }
    }
    levels.push({ data: out, width: w, height: w });
  }
  // empty texels take the colour of their surroundings
  for (let l = levels.length - 2; l >= 0; l--) {
    const { data, width } = levels[l], up = levels[l + 1];
    for (let y = 0; y < width; y++) {
      for (let x = 0; x < width; x++) {
        const o = (y * width + x) * 4;
        if (data[o + 3] > 8) continue;
        const q = ((y >> 1) * up.width + (x >> 1)) * 4;
        data[o] = up.data[q]; data[o + 1] = up.data[q + 1]; data[o + 2] = up.data[q + 2];
      }
    }
  }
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
  const t = new THREE.DataTexture(levels[0].data, size, size);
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
function limb(b, curve, radius, sides, segments, { tint = [1, 1, 1], swing = 0, swayAt, phase = 0, repeat = 1, stiff = 1, lumps = 0, roots = 0, crook = 0 } = {}) {
  const frames = curve.computeFrenetFrames(segments, false);
  const length = curve.getLength();
  const first = b.p.length / 3;
  const p = V(), n = V();
  for (let i = 0; i <= segments; i++) {
    const t = i / segments, c = curve.getPointAt(t), r = radius(t);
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
      const root = roots && roots * Math.max(0, 1 - t * 4.5) ** 2 * Math.max(0, Math.sin(a * 5 + phase * 9)) ** 2;
      p.copy(c).addScaledVector(n, r * (1 + knot + root));
      // bark darkens towards the ground and inside the crown
      const shade = lerp(0.72, 1, clamp01(p.y * 6));
      b.vertex(p, n, (j / sides) * around, t * length * 9 * repeat, tint.map((v) => v * shade),
        [bend(p.y) * stiff, swayAt ? swayAt(p) : swing * t * t, 0, phase]);
    }
  }
  b.grid(first, segments, sides);
}

// One photographed card: starts at `base`, grows along `dir`, facing roughly `face`.
function card(b, cell, base, dir, len, width, opts) {
  const { face = UP, roll = 0, droop = 0, fold = 0, rows = 1, cols = 1, volume, tint = [1, 1, 1], swing = 0, swayAt, flutter = 1, phase = 0, along = false, stiff = 1, spine } = opts;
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
        .addScaledVector(normal, -fold * Math.abs(s) * width);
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
        n.addScaledVector(normal, normal.dot(n) < 0 ? -0.28 : 0.28).normalize();
      } else n.copy(normal);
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
      b.vertex(p, n, u / atlas.size, v / atlas.size, [tint[0] * ao, tint[1] * ao * blush, tint[2] * ao * blush],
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
  limb(wood, trunk, (t) => 0.026 * (1 - t) ** 0.9 + 0.0025 + 0.012 * Math.max(0, 1 - t * 14), lod ? 5 : 10, lod ? 4 : 12, { tint: [0.9, 0.82, 0.72] });

  const spread = rnd.range(0.27, 0.34), from = rnd.range(0.1, 0.19);
  const volume = { centre: V(0, 0.45, 0), radii: V(spread * 0.95, 0.56, spread * 0.95), core: 0.36 };
  const whorls = lod ? 14 : 21, per = lod ? 5 : 6;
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
      card(leaves, cell, at, dirFrom(yaw, pitch), len * 1.08, len * (lod ? 1.2 : 0.8), {
        roll: rnd.range(0.2, lod ? 1.3 : 0.6) * (i % 2 ? 1 : -1), droop: lerp(0.34, 0.06, t), rows: lod ? 1 : 2, volume, tint, swing: len * 2.6, phase,
      });
      // a second, hanging spray gives the bough depth seen from the side
      if (!lod) {
        card(leaves, cell, at, dirFrom(yaw + rnd.range(-0.35, 0.35), pitch - 0.22), len * 0.82, len * 0.55, {
          roll: rnd.range(1.0, 1.5) * (i % 2 ? -1 : 1), droop: 0.3, volume, tint, swing: len * 2.6, phase,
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
function clumps(leaves, rnd, { centres, volume, count, size, cell, tint, spray = 0.12, rows = 1, tight = 1, flutter = 1.3, fold = 0 }) {
  for (let i = 0; i < count; i++) {
    const c = centres[i % centres.length];
    const off = dirFrom(rnd.range(0, 6.283), Math.asin(rnd.range(-0.85, 1))).multiplyScalar(c.r * Math.pow(rnd(), 0.45) * tight);
    off.y *= 0.72;
    const at = c.p.clone().add(off);
    const out = at.clone().sub(volume.centre).normalize();
    const dir = dirFrom(rnd.range(0, 6.283), rnd.range(-0.5, 0.9)).addScaledVector(out, 0.9);
    const len = size * rnd.range(0.75, 1.25);
    const face = out.clone().addScaledVector(dirFrom(rnd.range(0, 6.283), rnd.range(-0.4, 1.2)), 0.9);
    card(leaves, typeof cell === 'function' ? cell() : cell, at.addScaledVector(dir.clone().normalize(), -len * 0.45), dir, len, len, {
      face, roll: rnd.range(-0.5, 0.5), volume, tint: shade(rnd, tint, spray), swing: 0.5 + c.p.distanceTo(volume.centre), phase: c.phase + rnd.range(0, 0.15),
      rows, flutter, fold, droop: rnd.range(0, 0.18),
    });
  }
}

// Trunk forking into limbs and twigs, with leaves clumped where the twigs end.
function broadleaf(seed, lod, style) {
  const rnd = random(seed), wood = new Builder(), leaves = new Builder();
  const { fork, spread, crown, high, limbs, cell, cards, size, tint, spray, trunkR, core = 0.4, twisty = 0.035, droop = 0 } = style;
  const j = (a) => rnd.range(-a, a);
  const top = V(j(0.04), fork, j(0.04));
  // short trunks take proportionally smaller kinks
  const kink = twisty * Math.min(1, fork * 2.4);
  const trunk = curve3(V(0, -0.03, 0), V(j(kink), fork * 0.45, j(kink)), V(top.x * 0.6 + j(kink), fork * 0.78, top.z * 0.6 + j(kink)), top);
  limb(wood, trunk, (t) => trunkR * (1 - t * 0.32) + trunkR * 0.7 * Math.max(0, 1 - t * 8), lod ? 6 : 11, lod ? 3 : 8);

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
    limb(wood, path, (t) => trunkR * 0.55 * (1 - t) + 0.0035, lod ? 4 : 7, lod ? 3 : 8, { swing: 0.45, phase, repeat: 1.4 });
    centres.push({ p: end, r: spread * rnd.range(0.3, 0.46), phase });
    for (let k = 0; k < 3; k++) {
      const from = path.getPointAt(0.32 + k * 0.22);
      const yaw2 = yaw + (k % 2 ? 1 : -1) * rnd.range(0.5, 1.5);
      const tip = from.clone().add(V(Math.cos(yaw2) * spread * rnd.range(0.2, 0.45), high * rnd.range(-0.1, 0.55) - droop * 0.5, Math.sin(yaw2) * spread * rnd.range(0.2, 0.45)));
      if (!lod) {
        limb(wood, curve3(from, from.clone().lerp(tip, 0.5).add(V(j(0.02), high * 0.09, j(0.02))), tip),
          (t) => trunkR * 0.2 * (1 - t) + 0.0022, 5, 4, { swing: 0.6, phase, repeat: 2 });
      }
      centres.push({ p: tip, r: spread * rnd.range(0.24, 0.36), phase });
    }
  }
  clumps(leaves, rnd, {
    centres, volume, count: lod ? Math.round(cards * 0.3) : cards, size: lod ? size * 1.72 : size, tint, spray,
    cell: cell.length > 1 ? () => cell[rnd() < 0.7 ? 0 : 1] : cell[0], rows: lod ? 1 : 2, tight: lod ? 0.85 : 1,
  });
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
  // cherry bark is a dark grey-brown, almost black on the young wood
  const BARK = [0.43, 0.43, 0.45], YOUNG = [0.34, 0.29, 0.3];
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
    lod ? 8 : 14, lod ? 4 : 14, { tint: BARK, lumps: 0.19, roots: 0.5, swayAt, phase: bone() });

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
function pine(seed, lod) {
  const rnd = random(seed), wood = new Builder(), leaves = new Builder();
  const j = (a) => rnd.range(-a, a);
  const lx = j(0.12), lz = j(0.12);
  const trunk = curve3(V(0, -0.03, 0), V(lx * 0.7 + j(0.04), 0.28, lz * 0.7), V(lx * 0.6 + j(0.05), 0.54, lz * 0.6 + j(0.05)), V(lx, 0.82, lz));
  limb(wood, trunk, (t) => 0.036 * (1 - t * 0.7) + 0.018 * Math.max(0, 1 - t * 10), lod ? 6 : 11, lod ? 5 : 14, { tint: [1, 0.9, 0.82] });
  const volume = { centre: V(lx, 0.7, lz), radii: V(0.46, 0.27, 0.46), core: 0.4 };
  const centres = [{ p: V(lx, 0.89, lz), r: 0.17, phase: rnd() }];
  const limbs = 8, turn = rnd.range(0, 6);
  for (let i = 0; i < limbs; i++) {
    const t = 0.55 + (i / limbs) * 0.42;
    const start = trunk.getPointAt(t);
    const yaw = turn + i * 2.4 + j(0.4);
    const len = rnd.range(0.2, 0.44) * (1 - (i / limbs) * 0.3);
    const end = start.clone().add(V(Math.cos(yaw) * len, rnd.range(0.02, 0.15), Math.sin(yaw) * len));
    end.y = Math.min(0.9, end.y);
    const phase = rnd();
    limb(wood, curve3(start, start.clone().lerp(end, 0.55).add(V(j(0.03), rnd.range(-0.02, 0.05), j(0.03))), end),
      (s) => 0.014 * (1 - s) + 0.004, lod ? 4 : 6, lod ? 3 : 7, { swing: 0.4, phase, repeat: 1.5, tint: [1, 0.9, 0.82] });
    centres.push({ p: end, r: rnd.range(0.13, 0.2), phase });
    centres.push({ p: start.clone().lerp(end, 0.6).add(V(j(0.05), 0.06, j(0.05))), r: 0.11, phase });
  }
  const count = lod ? 80 : 270;
  for (let i = 0; i < count; i++) {
    const c = centres[i % centres.length];
    const yaw = rnd.range(0, 6.283), r = c.r * Math.sqrt(rnd());
    const at = c.p.clone().add(V(Math.cos(yaw) * r, rnd.range(-0.035, 0.03), Math.sin(yaw) * r));
    const len = (lod ? 0.2 : 0.125) * rnd.range(0.8, 1.2);
    // tufts stand up and fan outwards
    const dir = V(Math.cos(yaw) * rnd.range(0.1, 0.9), rnd.range(0.35, 1), Math.sin(yaw) * rnd.range(0.1, 0.9));
    card(leaves, 'pine', at.addScaledVector(dir.clone().normalize(), -len * 0.4), dir, len, len * 1.1, {
      face: dirFrom(rnd.range(0, 6.283), rnd.range(0, 1)), volume, tint: shade(rnd, [0.95, 1.02, 1]), swing: 0.9, phase: c.phase, flutter: 0.7,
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

function coconut(b, at, r, tint) {
  const g = new THREE.IcosahedronGeometry(r, 1);
  const p = g.attributes.position, n = g.attributes.normal, v = V(), m = V();
  const first = b.p.length / 3;
  for (let i = 0; i < p.count; i++) {
    m.fromBufferAttribute(n, i);
    v.fromBufferAttribute(p, i);
    v.y *= 1.25;
    v.add(at);
    b.vertex(v, m, v.x * 20, v.y * 20, tint, [bend(v.y), 0.15, 0, 0]);
  }
  for (let i = 0; i < p.count; i++) b.i.push(first + i);
}

// Coconut palm: leaning ringed trunk, a full head of arching fronds, a skirt of dead ones.
function palm(seed, lod) {
  const rnd = random(seed), wood = new Builder(), leaves = new Builder();
  const j = (a) => rnd.range(-a, a);
  const yaw0 = rnd.range(0, 6.283), lean = rnd.range(0.07, 0.19);
  const lx = Math.cos(yaw0) * lean, lz = Math.sin(yaw0) * lean;
  const H = 0.76;
  // sweeping trunk: it starts at an angle and straightens towards the crown
  const trunk = curve3(V(0, -0.03, 0), V(lx * 0.42, H * 0.25, lz * 0.42), V(lx * 0.74, H * 0.52, lz * 0.74), V(lx * 0.93 + j(0.01), H * 0.78, lz * 0.93 + j(0.01)), V(lx, H, lz));
  const rings = lod ? 0 : 1;
  limb(wood, trunk, (t) => (0.0185 - t * 0.0065) * (1 + rings * 0.13 * Math.max(0, Math.sin(t * 190)) ** 3) + 0.013 * Math.max(0, 1 - t * 11),
    lod ? 6 : 12, lod ? 7 : 64, { tint: [1.05, 1.0, 0.92], repeat: 1.1, stiff: 1.5 });
  const top = V(lx, H, lz);
  // the green-brown crownshaft where the fronds are sheathed
  limb(wood, curve3(top.clone().add(V(0, -0.012, 0)), top.clone().add(V(lx * 0.03, 0.03, lz * 0.03)), top.clone().add(V(lx * 0.05, 0.075, lz * 0.05))),
    (t) => 0.02 * (1 - t * 0.55) + 0.004, lod ? 5 : 10, 4, { tint: [0.55, 0.78, 0.3], stiff: 1.5 });
  const head = top.clone().add(V(lx * 0.05, 0.05, lz * 0.05));
  const volume = { centre: head.clone().add(V(0, -0.02, 0)), radii: V(0.27, 0.19, 0.27), core: 0.55 };

  const frond = (cell, yaw, pitch, len, droop, tint, origin, swing, half) => {
    const [x, y, w, h] = atlas.cells[cell];
    const rows = lod ? 5 : 11, cols = lod ? 2 : 4;
    const out = V(Math.cos(yaw), 0, Math.sin(yaw)), side = V(-out.z, 0, out.x);
    const twist = j(0.35), phase = rnd();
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
        leaves.vertex(p, n, (x + 2 + t * (w - 4)) / atlas.size, (y + 2 + (s + 0.5) * (h - 4)) / atlas.size,
          [tint[0] * inner, tint[1] * inner, tint[2] * inner], [bend(p.y) * 1.5, swing * t * t, fold * t * 1.6, phase + t * 0.25]);
      }
    }
    leaves.grid(first, rows, cols);
  };

  const count = lod ? 17 : 31;
  for (let i = 0; i < count; i++) {
    const age = i / (count - 1); // 0 = the youngest spear in the middle
    const yaw = i * 2.39996 + yaw0 + j(0.25);
    const pitch = lerp(1.38, -0.22, Math.pow(age, 0.85)) + j(0.14);
    const len = rnd.range(0.25, 0.34) * lerp(0.78, 1.06, clamp01(age * 2.2));
    const droop = lerp(0.3, 0.72, age) + j(0.1);
    const young = 1 - age;
    frond('palm', yaw, pitch, len, droop, shade(rnd, [1.0 + young * 0.35 + (age > 0.85 ? 0.45 : 0), 1.02 + young * 0.3, 0.9]), head, 2.2, len * (lod ? 0.19 : 0.155));
  }
  const dead = lod ? 5 : 11;
  for (let i = 0; i < dead; i++) {
    const yaw = (i / dead) * Math.PI * 2 + j(0.5);
    frond('palm_dead', yaw, rnd.range(-1.25, -0.8), rnd.range(0.14, 0.23), rnd.range(0.12, 0.3), shade(rnd, [0.72, 0.78, 0.82]),
      head.clone().add(V(Math.cos(yaw) * 0.012, -0.05 + j(0.015), Math.sin(yaw) * 0.012)), 1.1, 0.027);
  }
  const nuts = 4 + Math.floor(rnd() * 5);
  for (let i = 0; i < (lod ? 3 : nuts); i++) {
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
  const count = lod ? 16 : 56;
  for (let i = 0; i < count; i++) {
    const yaw = i * 2.39996 + rnd.range(-0.3, 0.3), pitch = rnd.range(0.05, 1.45);
    const len = rnd.range(0.5, 0.85) * (lod ? 1.25 : 1);
    const base = V(Math.cos(yaw) * rnd.range(0, 0.22), rnd.range(-0.04, 0.2), Math.sin(yaw) * rnd.range(0, 0.22));
    card(leaves, seed % 2 ? 'bush' : (i % 3 ? 'broad_b' : 'olive'), base, dirFrom(yaw, pitch), len, len * 0.92, {
      face: dirFrom(yaw + rnd.range(-1.6, 1.6), rnd.range(0.2, 1.3)), volume, tint: shade(rnd, [1, 1.05, 0.95], 0.18), swing: 0.7, phase: rnd(), flutter: 1.2,
    });
  }
  limb(wood, curve3(V(0, -0.05, 0), V(0.02, 0.1, 0), V(0, 0.3, 0)), () => 0.03, 4, 2);
  return { wood, leaves };
}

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
const CELL_W = 256, CELL_H = 384, COLS = 8, PAD = 6;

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
  const size = `vec2(${(COLS * CELL_W).toFixed(1)}, ${(albedo.image.height).toFixed(1)})`;
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uNormals = { value: normals };
    sh.uniforms.uPetals = { value: petalCells };
    Object.assign(sh.uniforms, wind);
    addFade(sh);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
        attribute float aCell; varying vec2 vCell; varying vec3 vRight, vBack; varying float vFlip, vPetal;
        uniform vec2 uPetals; uniform float uWindTime, uWind;`)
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
          + ${PAD}. + vec2(vFlip < 0. ? 1. - uv.x : uv.x, uv.y) * vec2(${CELL_W - 2 * PAD}., ${CELL_H - 2 * PAD}.)) / ${size};`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D uNormals; varying vec2 vCell; varying vec3 vRight, vBack; varying float vFlip, vPetal;')
      .replace('#include <lights_physical_pars_fragment>', `#include <lights_physical_pars_fragment>\n${BLOSSOM_PARS}`)
      .replace('#include <opaque_fragment>', `
        if (vPetal > .5 && diffuseColor.r > .12) outgoingLight = blossomLight(outgoingLight, diffuseColor.rgb, geometryViewDir);
        #include <opaque_fragment>`)
      .replace('#include <map_fragment>', `
        vec4 photo = texture2D(map, vCell);
        vec2 dx = dFdx(vCell * ${size}), dy = dFdy(vCell * ${size});
        float level = max(0., .5 * log2(max(dot(dx, dx), dot(dy, dy))));
        diffuseColor.rgb *= photo.rgb / max(photo.a, .004);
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

/* ---------- the forest ---------- */
const NEAR = 46, MID = 120, BAND0 = 5, BAND1 = 10, SHADOW_REACH = 85;
const CAPACITY = [200, 260, 700], FAR_CAPACITY = 7000;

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
  constructor(scene, { cards: image, barks }) {
    this.group = new THREE.Group();
    this.group.name = 'forest';
    scene.add(this.group);
    const cards = this.cards = atlasTexture(image);

    const wood = {};
    for (const [name, maps] of Object.entries(barks)) {
      wood[name] = plantMaterial({ map: maps.map, normalMap: maps.normal || null, vertexColors: true }, { fade: true, cherry: name === 'sakura' });
      // old cherry bark is deeply ridged
      if (name === 'sakura') wood[name].normalScale.set(1.8, 1.8);
    }
    const leaf = plantMaterial({
      map: cards, vertexColors: true, side: THREE.DoubleSide, alphaTest: 0.5, alphaToCoverage: true,
    }, { leaves: true, fade: true });
    const woodDepth = Object.fromEntries(Object.keys(wood).map((k) => [k, depthMaterial()]));
    const leafDepth = depthMaterial();
    this.materials = [...Object.values(wood), leaf];

    this.variants = [];
    this.species = {};
    for (const [name, [bark, builders]] of Object.entries(SPECIES)) {
      this.species[name] = builders.map((make) => {
        const lods = [make(0), make(1)].map((t) => ({ wood: t.wood.build(), leaves: t.leaves.build() }));
        lods[0].leaves.computeBoundingBox();
        const box = lods[0].leaves.boundingBox;
        const variant = {
          id: this.variants.length, bark, lods,
          radius: Math.max(box.max.x, -box.min.x, box.max.z, -box.min.z),
          top: Math.max(1, box.max.y),
          sheds: name === 'sakura',
        };
        // near / mid with shadows / mid without
        variant.buckets = [0, 1, 1].map((lod, i) => {
          const n = CAPACITY[i];
          const matrix = dynamic(n, 16), color = dynamic(n, 3), fade = dynamic(n, 1);
          const meshes = [[lods[lod].wood, wood[bark], woodDepth[bark]], [lods[lod].leaves, leaf, leafDepth]].map(([geo, mat, depth]) => {
            const mesh = new THREE.InstancedMesh(instanced(geo, { aFade: fade }), mat, 1);
            mesh.instanceMatrix = matrix;
            mesh.instanceColor = color;
            mesh.count = 0;
            mesh.visible = false;
            mesh.frustumCulled = false;
            mesh.castShadow = i < 2;
            mesh.receiveShadow = true;
            mesh.customDepthMaterial = depth;
            this.group.add(mesh);
            return mesh;
          });
          return { matrix, color, fade, meshes, count: 0, capacity: n };
        });
        this.variants.push(variant);
        return variant;
      });
    }

    // billboards for everything further away
    const rows = Math.ceil(this.variants.length / COLS);
    const target = (srgb) => {
      const rt = new THREE.WebGLRenderTarget(COLS * CELL_W, rows * CELL_H, {
        samples: 4, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter,
        colorSpace: srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace,
      });
      rt.texture.anisotropy = 4;
      return rt;
    };
    this.albedo = target(true);
    this.normals = target(false);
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

    this.petals = petalFall();
    this.group.add(this.petals.mesh);
    this.materials.push(this.petals.mesh.material);

    this.baked = false;
    this.frustum = new THREE.Frustum();
    this.projection = new THREE.Matrix4();
    this.sphere = new THREE.Sphere();
    this.barks = barks;
  }

  // Photographs every tree once, colour and normals, for the billboards.
  bake(renderer) {
    this.baked = true;
    // may run in the middle of a frame, so everything touched is put back
    const previous = renderer.getRenderTarget(), autoClear = renderer.autoClear;
    const clear = renderer.getClearColor(new THREE.Color()), alpha = renderer.getClearAlpha();
    renderer.autoClear = true;
    renderer.setClearColor(0x000000, 0);
    const camera = new THREE.OrthographicCamera(-1, 1, 1, 0, 0.1, 20);
    camera.position.set(0, 0, 5);
    for (const [rt, normals] of [[this.albedo, false], [this.normals, true]]) {
      const materials = new Map();
      const material = (map, cutout, cherry) => {
        if (!materials.has(map)) materials.set(map, bakeShader(map, cutout, normals, cherry));
        return materials.get(map);
      };
      rt.scissorTest = true;
      for (const v of this.variants) {
        const scene = new THREE.Scene();
        scene.add(new THREE.Mesh(v.lods[0].wood, material(this.barks[v.bark].map, false, v.bark === 'sakura')),
          new THREE.Mesh(v.lods[0].leaves, material(this.cards, true)));
        camera.left = -v.radius; camera.right = v.radius; camera.top = v.top; camera.bottom = 0;
        camera.updateProjectionMatrix();
        const x = (v.id % COLS) * CELL_W, y = Math.floor(v.id / COLS) * CELL_H;
        rt.viewport.set(x + PAD, y + PAD, CELL_W - 2 * PAD, CELL_H - 2 * PAD);
        rt.scissor.set(x, y, CELL_W, CELL_H);
        renderer.setRenderTarget(rt);
        renderer.render(scene, camera);
      }
      materials.forEach((m) => m.dispose());
    }
    renderer.setRenderTarget(previous);
    renderer.setClearColor(clear, alpha);
    renderer.autoClear = autoClear;
  }

  // One planted tree. y = ground height, z = position within its chunk.
  plant(species, x, y, z, height, { rot = 0, width = 1, color, pick = 0 } = {}) {
    const list = this.species[species];
    const variant = list[Math.floor(pick * list.length) % list.length];
    // cherries planted in a row must not stand like a fence: each gets its own size, its own
    // place along the row and a lean of its own
    let leanX = 0, leanZ = 0;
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
    if (!this.baked) this.bake(renderer);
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
    for (const chunk of chunks.values()) {
      const offset = chunk.group.position.z;
      for (const t of chunk.plants) {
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
        const a = clamp01((d - near + BAND0) / (2 * BAND0)), b = clamp01((d - mid + BAND1) / (2 * BAND1));
        if (a < 1) put(v.buckets[0], t, z, a > 0 ? -a : 1);
        if (a > 0 && b < 1) put(v.buckets[close ? 1 : 2], t, z, a < 1 ? a : b > 0 ? -b : 1);
        if (b > 0 && seen && far.count < FAR_CAPACITY) {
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
