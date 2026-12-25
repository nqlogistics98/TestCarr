// The sky: photographed panoramas blended by time of day and cloud cover, the haze colour that distant
// things melt into (it follows the view direction), the sky the reflections see, and the sea.
import * as THREE from 'three';
import { celestialUniforms, celestialGLSL } from './celestial.js';
import { trimSkies } from './sky-assets.js';

const C = (hex) => new THREE.Color(hex);
const TAU = Math.PI * 2;
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };

/* ---------- times of day ---------- */
// Each has a photo per cloud cover: clear, scattered, broken, overcast, storm.
// [photo, tint of the photo as shown, ambient light it should give the scene, brightening]
export const TIMES = [
  { key: 'sunset', name: 'Hoàng hôn', light: C('#ff9d5c'), lightI: 3.4, hemiI: 0.1, night: 0.3, exposure: 0.62, water: C('#10222e'),
    skies: [['sunsetClear', '#ffffff', 0.56], ['sunsetScattered', '#ffffff', 0.56], ['sunsetBroken', '#f4f0f0', 0.58],
      ['lowOvercast', '#e2d0c8', 0.7, 1.12], ['storm', '#6e626a', 0.46]] },
  { key: 'night', name: 'Đêm trăng', glitter: 0.6, light: C('#9ab2ea'), lightI: 1.0, hemiI: 0.4, night: 1, exposure: 1.0, water: C('#02070f'),
    skies: [['nightClear', '#3c4866', 0.022], ['duskBroken', '#232b44', 0.026], ['duskBroken', '#283148', 0.04],
      ['overcast', '#2e384e', 0.05], ['storm', '#161a28', 0.03]] },
  { key: 'dawn', name: 'Bình minh', light: C('#ffcc9a'), lightI: 3.0, hemiI: 0.1, night: 0.05, exposure: 0.62, water: C('#14303f'),
    skies: [['dawnClear', '#f4f2f2', 0.5], ['dawnScattered', '#ffffff', 0.52], ['dawnBroken', '#fff4ea', 0.55],
      ['lowOvercast', '#efe8e6', 0.75, 1.15], ['storm', '#6c6872', 0.46]] },
  // by day the sun stands off to the side and a little behind, so what we drive past is lit and the sky ahead is blue
  { key: 'day', name: 'Ban ngày', az: Math.atan2(0.4, -1), light: C('#fff1da'), lightI: 3.4, hemiI: 0.15, night: 0, exposure: 0.8, water: C('#0b3644'),
    skies: [['dayClear', '#ffffff', 0.27], ['dayScattered', '#ffffff', 0.33], ['dayBroken', '#ffffff', 0.5],
      ['overcast', '#eef0f4', 0.82, 1.2], ['storm', '#7a808c', 0.48]] },
  // the sun has set: only a faint sheen is left on the water
  { key: 'dusk', name: 'Chạng vạng', glitter: 0.15, light: C('#b4a2dc'), lightI: 0.45, hemiI: 0.25, night: 0.62, exposure: 0.85, water: C('#0a1828'),
    skies: [['duskClear', '#b4aec8', 0.2], ['duskScattered', '#98a2c2', 0.2], ['duskBroken', '#737a9a', 0.2],
      ['overcast', '#606884', 0.22], ['storm', '#40445a', 0.18]] },
];
// the order a day actually runs in: day, sunset, dusk, night, dawn
export const TIME_ORDER = [3, 0, 4, 1, 2];
const NIGHT = 1;

// cloud cover at which the clear, scattered, broken and overcast photos show alone
const RUNGS = [0, 0.32, 0.65, 0.93];
// how much of a hot sun each photo can carry (none where cloud hides it)
const SUN_CORE = {
  dayClear: 1, dayScattered: 0.5, sunsetClear: 0.3, sunsetScattered: 0.22, sunsetBroken: 0.2,
  dawnClear: 0.55, dawnScattered: 0.55, dawnBroken: 0.1,
};

const dirFrom = (az, el) => new THREE.Vector3(Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el));
const AHEAD = Math.atan2(-1, -0.5); // where we want the sun: front left, over the sea
// celestial.js draws its rainbow round this direction, so there the sun stands exactly opposite
const BEHIND = new THREE.Vector3(-0.0931, 0.3538, 0.9307).normalize();
const BEHIND_AZ = Math.atan2(BEHIND.z, BEHIND.x);
const MOON = dirFrom(AHEAD, 0.33);
const SLOTS = 5;

/* ---------- haze colour that follows the view direction ---------- */
// three's fog has one colour. These five vec3 (constant, cos and sin of the azimuth and of twice it),
// relative to fogColor, bend it towards what the sky shows in each direction. All zero = plain fog.
export const fogSky = new Float32Array(15);

const FOG_AROUND = /* glsl */`
  vec3 fogAround(vec3 colour, vec3 dir) {
    vec2 n = normalize(dir.xz + vec2(1e-5));
    float c = n.x, s = n.y;
    return colour * max(1. + fogSky[0] + fogSky[1]*c + fogSky[2]*s + fogSky[3]*(c*c - s*s) + fogSky[4]*(2.*c*s), vec3(0.));
  }
`;

// every material that uses three's fog picks this up (set before anything compiles)
{
  const shared = { value: fogSky }; // a typed array: cloning uniforms keeps it by reference
  THREE.UniformsLib.fog.fogSky = shared;
  for (const lib of Object.values(THREE.ShaderLib)) if (lib.uniforms.fogColor) lib.uniforms.fogSky = shared;
  Object.assign(THREE.ShaderChunk, {
    fog_pars_vertex: /* glsl */`
      #ifdef USE_FOG
        varying float vFogDepth;
        varying vec3 vFogDir;
      #endif`,
    fog_vertex: /* glsl */`
      #ifdef USE_FOG
        vFogDepth = - mvPosition.z;
        vFogDir = (vec4(mvPosition.xyz, 0.) * viewMatrix).xyz;
      #endif`,
    fog_pars_fragment: /* glsl */`
      #ifdef USE_FOG
        uniform vec3 fogColor;
        uniform vec3 fogSky[5];
        varying float vFogDepth;
        varying vec3 vFogDir;
        #ifdef FOG_EXP2
          uniform float fogDensity;
        #else
          uniform float fogNear;
          uniform float fogFar;
        #endif
        ${FOG_AROUND}
      #endif`,
    fog_fragment: /* glsl */`
      #ifdef USE_FOG
        #ifdef FOG_EXP2
          float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
        #else
          float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
        #endif
        gl_FragColor.rgb = mix( gl_FragColor.rgb, fogAround(fogColor, vFogDir), fogFactor );
      #endif`,
  });
}

/* ---------- uniforms and state ---------- */
export const uniforms = {
  uSlot: { value: Array.from({ length: SLOTS }, () => new THREE.Vector4()) }, // yaw, weight, photo's bottom edge
  uSlotTint: { value: Array.from({ length: SLOTS }, () => new THREE.Vector3()) },
  uDrift: { value: 0 }, uDesat: { value: 0 }, uSand: { value: 0 }, uHaze: { value: 0 }, uMist: { value: 0 },
  uFlash: { value: 0 }, uFlashDir: { value: new THREE.Vector3(0, 0.3, -1).normalize() },
  uExposure: { value: 1 }, uCap: { value: 0.8 }, uCore: { value: 0 }, uOpen: { value: 1 }, uWind: { value: 0 }, uGlitter: { value: 1 },
  uSunDir: { value: new THREE.Vector3(0, 0.2, -1) }, uSunCol: { value: new THREE.Color() },
  uFog: { value: new THREE.Color() }, // haze colour of this sky
  uAir: { value: new THREE.Color() }, // the same as the scene's fog actually has it
  uAirRange: { value: new THREE.Vector2(260, 1400) },
  uTime: { value: 0 }, fogSky: { value: fogSky },
};
const maps = () => Object.fromEntries(Array.from({ length: SLOTS }, (_, i) => [`uSky${i}`, { value: null }]));
const sharp = maps(); // full photos for the sky itself
const soft = maps(); // small copies for reflections and the sea

// Current, continuously interpolated sky state.
export const sky = {
  sunDir: uniforms.uSunDir.value, fog: uniforms.uFog.value, light: new THREE.Color(), water: C('#000000'),
  lightI: 0, envI: 1, hemiI: 0, night: 0, exposure: 1, cover: 0,
};

/* ---------- colour ---------- */
const ACES_IN = new THREE.Matrix3().set(0.59719, 0.35458, 0.04823, 0.076, 0.90834, 0.01566, 0.0284, 0.13383, 0.83777).invert();
const ACES_OUT = new THREE.Matrix3().set(1.60475, -0.53108, -0.07367, -0.10208, 1.10813, -0.00605, -0.00327, -0.07276, 1.07602).invert();
const vec = new THREE.Vector3();
const AXES = ['x', 'y', 'z'];

// Inverse of three.js ACES tone mapping, so photographed colours survive the post chain.
function invAces(r, g, b, exposure) {
  vec.set(r, g, b).applyMatrix3(ACES_OUT);
  for (const k of AXES) {
    const y = Math.min(0.93, Math.max(0, vec[k]));
    const a = 1 - 0.983729 * y, q = 0.0245786 - 0.432951 * y, c = -(0.000090537 + 0.238081 * y);
    vec[k] = (-q + Math.sqrt(Math.max(0, q * q - 4 * a * c))) / (2 * a);
  }
  vec.applyMatrix3(ACES_IN).multiplyScalar(0.6 / exposure);
  return vec.set(Math.max(0, vec.x), Math.max(0, vec.y), Math.max(0, vec.z));
}

// The photographed sky must stay under the bloom's threshold (a scene luminance of 1.6): only the
// sun may glow. Highlights are eased down before the inverse, keeping their hue, where a gradient
// stays a gradient.
const SKY_PEAK = 1.55, KNEE = 0.82;
const rrt = (v) => (v * (v + 0.0245786) - 0.000090537) / (v * (0.983729 * v + 0.432951) + 0.238081);
function rollOff(r, g, b, cap) {
  const L = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const knee = cap * KNEE;
  const k = L <= knee ? 1 : (cap - (cap - knee) * Math.exp(-(L - knee) / (cap - knee))) / L;
  return [r * k, g * k, b * k];
}

const LINEAR = Float32Array.from({ length: 256 }, (_, i) => {
  const v = i / 255;
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
});
const luma = (r, g, b) => 0.2126 * r + 0.7152 * g + 0.0722 * b;

/* ---------- what the photos hold ---------- */
let skies = null;
const AZ_BINS = 64;

// colour just above the horizon all the way round, in the photo's own azimuth
function horizonStrip(info) {
  const { data, width, height } = info.pixels, span = 90 - info.bottom;
  const row = (el) => Math.min(height - 1, Math.max(0, Math.round(((90 - el) / span) * height - 0.5)));
  const out = new Float32Array(AZ_BINS * 3);
  for (let j = 0; j < AZ_BINS; j++) {
    let n = 0;
    for (let y = row(3.5); y <= row(0.4); y++) {
      for (let x = Math.floor((j * width) / AZ_BINS); x < Math.floor(((j + 1) * width) / AZ_BINS); x++, n++) {
        const i = (y * width + x) * 4;
        for (let k = 0; k < 3; k++) out[j * 3 + k] += LINEAR[data[i + k]];
      }
    }
    for (let k = 0; k < 3; k++) out[j * 3 + k] /= n;
    // a sun sitting on the horizon must not turn the haze into a lamp
    const l = luma(out[j * 3], out[j * 3 + 1], out[j * 3 + 2]);
    if (l > 0.62) for (let k = 0; k < 3; k++) out[j * 3 + k] *= 0.62 / l;
  }
  return out;
}

// cosine-weighted brightness of the upper half as the scene's light sees it, at exposure 1
function irradiance(info, tint) {
  const { data, width, height } = info.pixels, span = 90 - info.bottom;
  let sum = 0, total = 0;
  for (let y = 0; y < height; y += 3) {
    const el = ((90 - ((y + 0.5) / height) * span) * Math.PI) / 180;
    if (el <= 0) break;
    const w = Math.sin(el) * Math.cos(el);
    for (let x = 0; x < width; x += 8) {
      const i = (y * width + x) * 4;
      const c = invAces(LINEAR[data[i]] * tint.r, LINEAR[data[i + 1]] * tint.g, LINEAR[data[i + 2]] * tint.b, 1);
      sum += luma(c.x, c.y, c.z) * w;
      total += w;
    }
  }
  return sum / total;
}

const strips = {};
const photoAz = {}; // where each photo's sun is to stand
let rungs = null; // per time and cover: photo, tint, ambient, e

export function initSky(loaded) {
  skies = loaded;
  for (const name in skies) strips[name] = horizonStrip(skies[name]);
  rungs = TIMES.map((time) => time.skies.map(([photo, hex, ambient, gain = 1]) => {
    const tint = C(hex).multiplyScalar(gain);
    return { photo, tint, ambient, e: irradiance(skies[photo], tint) / time.exposure };
  }));
  // the sun direction of every time and cover: from its photo, else from that time's clear sky
  TIMES.forEach((time, t) => {
    const clear = skies[rungs[t][0].photo];
    const az = time.az ?? AHEAD;
    const fallback = t === NIGHT ? MOON : dirFrom(az, Math.max(clear.sunEl, 0.035));
    for (const r of rungs[t]) {
      const s = skies[r.photo];
      r.sun = t !== NIGHT && s.sunEl !== undefined ? dirFrom(az, Math.max(s.sunEl, 0.035)) : fallback;
      if (s.sunAz !== undefined) photoAz[r.photo] = az;
    }
  });
}

/* ---------- state ---------- */
const timeWeight = TIMES.map((_, i) => (i ? 0 : 1));
let timeIndex = 0, settle = 1, driftPhase = 0, lastFlash = 0, signature = [], auroraAge = 0;

export function setTime(index, instant = false) {
  timeIndex = index;
  if (instant) timeWeight.forEach((_, i) => { timeWeight[i] = i === index ? 1 : 0; });
}

// share of the clear, scattered, broken, overcast and storm photos
function coverWeights(cloud, storm) {
  const w = [0, 0, 0, 0, 0];
  let i = 0;
  while (i < 2 && cloud > RUNGS[i + 1]) i++;
  const k = smooth(0.18, 0.82, (cloud - RUNGS[i]) / (RUNGS[i + 1] - RUNGS[i]));
  w[i] = 1 - k;
  w[i + 1] = k;
  const s = smooth(0.12, 0.9, storm);
  for (let j = 0; j < 4; j++) w[j] *= 1 - s;
  w[4] = s;
  return w;
}

const WORLD_BINS = 32;
const horizonColour = new Float32Array(WORLD_BINS * 3);
const stripSum = new Float32Array(WORLD_BINS * 3);

// Haze colour per direction: the horizon of the photos on show, fitted to the five fog harmonics.
function hazeColours(layers, haze, sand, desat, tintBright) {
  stripSum.fill(0);
  for (const l of layers) {
    const strip = strips[l.photo];
    for (let j = 0; j < WORLD_BINS; j++) {
      const az = ((j + 0.5) / WORLD_BINS) * TAU - Math.PI;
      const u = (((az - l.yaw - uniforms.uDrift.value * 0.36) / TAU + 0.5) % 1 + 1) % 1;
      const at = u * AZ_BINS - 0.5, i0 = Math.floor(at), f = at - i0;
      const a = ((i0 % AZ_BINS) + AZ_BINS) % AZ_BINS, b = (a + 1) % AZ_BINS;
      stripSum[j * 3] += (strip[a * 3] * (1 - f) + strip[b * 3] * f) * l.tint.x * l.weight;
      stripSum[j * 3 + 1] += (strip[a * 3 + 1] * (1 - f) + strip[b * 3 + 1] * f) * l.tint.y * l.weight;
      stripSum[j * 3 + 2] += (strip[a * 3 + 2] * (1 - f) + strip[b * 3 + 2] * f) * l.tint.z * l.weight;
    }
  }
  const base = [0, 0, 0];
  const sunAz = (Math.atan2(sky.sunDir.z, sky.sunDir.x) * 180) / Math.PI;
  let n = 0;
  for (let j = 0; j < WORLD_BINS; j++) {
    let r = stripSum[j * 3], g = stripSum[j * 3 + 1], b = stripSum[j * 3 + 2];
    const l = luma(r, g, b);
    r += (l - r) * desat; g += (l - g) * desat; b += (l - b) * desat;
    if (sand > 0) {
      const k = sand * 0.85, s = 0.3 * tintBright + 0.9 * l;
      r += (0.5 * s - r) * k; g += (0.29 * s - g) * k; b += (0.14 * s - b) * k;
    }
    const cap = uniforms.uCap.value;
    const c = invAces(...rollOff(r, g, b, cap), sky.exposure);
    horizonColour.set([c.x, c.y, c.z], j * 3);
    // what lies ahead and to the sides, clear of the sun's own glare, sets the base colour
    const az = ((j + 0.5) / WORLD_BINS) * 360 - 180;
    if (az > -175 && az < -5 && Math.abs((((az - sunAz) % 360) + 540) % 360 - 180) > 25) {
      base[0] += c.x; base[1] += c.y; base[2] += c.z; n++;
    }
  }
  for (let k = 0; k < 3; k++) base[k] /= n;
  sky.fog.setRGB(base[0], base[1], base[2]);
  // thick air is the same colour every way
  const keep = 1 - 0.75 * haze;
  for (let h = 0; h < 5; h++) {
    for (let k = 0; k < 3; k++) {
      let sum = 0;
      for (let j = 0; j < WORLD_BINS; j++) {
        const az = ((j + 0.5) / WORLD_BINS) * TAU - Math.PI;
        const basis = h === 0 ? 0.5 : h === 1 ? Math.cos(az) : h === 2 ? Math.sin(az) : h === 3 ? Math.cos(2 * az) : Math.sin(2 * az);
        sum += horizonColour[j * 3 + k] * basis;
      }
      const coefficient = (sum * 2) / WORLD_BINS / Math.max(base[k], 1e-5);
      fogSky[h * 3 + k] = (h ? coefficient : coefficient - 1) * keep;
    }
  }
}

// Returns true while the reflections need refreshing.
export function updateSky(dt = 0, state = {}, flash = 0) {
  // the older call passed (dt, cloud, haze, flash)
  if (typeof state === 'number') [state, flash] = [{ cloud: state, haze: flash }, arguments[3] ?? 0];
  const {
    cloud = 0, storm = 0, haze = 0, rain = 0, snow = 0, sand = 0, mist = 0, wind = 0.15,
    aurora = 0, stars = 0.5, rainbow = 0, sunBehind = 0,
  } = state;

  // the time of day cross-fades over seven seconds, from wherever it had got to
  const rest = 1 - timeWeight[timeIndex];
  if (rest > 0) {
    const k = Math.min(1, dt / 7 / rest);
    timeWeight.forEach((w, i) => { timeWeight[i] = i === timeIndex ? w + rest * k : w * (1 - k); });
  }

  // clouds drift slowly round, faster overhead than on the horizon, faster in wind
  driftPhase += dt * (0.55 + 1.6 * wind);
  uniforms.uDrift.value = 0.2 * Math.sin((driftPhase * TAU) / 700);

  sky.lightI = sky.hemiI = sky.night = sky.exposure = 0;
  sky.light.setRGB(0, 0, 0);
  sky.water.setRGB(0, 0, 0);
  const cover = coverWeights(cloud, storm);
  const merged = new Map();
  const sun = vec.set(0, 0, 0).clone();
  let ambient = 0, light = 0, core = 0, bright = 0, glitter = 0;
  TIMES.forEach((time, t) => {
    const tw = timeWeight[t];
    if (tw <= 0) return;
    for (const key of ['lightI', 'hemiI', 'night', 'exposure']) sky[key] += time[key] * tw;
    glitter += (time.glitter ?? 1) * tw;
    for (const k of ['r', 'g', 'b']) {
      sky.light[k] += time.light[k] * tw;
      sky.water[k] += time.water[k] * tw;
    }
    cover.forEach((cw, c) => {
      const w = tw * cw;
      if (w <= 0) return;
      const r = rungs[t][c];
      ambient += r.ambient * w;
      light += r.e * w;
      core += (SUN_CORE[r.photo] ?? 0) * w;
      bright += luma(r.tint.r, r.tint.g, r.tint.b) * w;
      sun.addScaledVector(r.sun, w * (1 - sunBehind)).addScaledVector(BEHIND, w * sunBehind);
      // the sun in front, or behind the driver
      for (const [behind, share] of [[0, 1 - sunBehind], [1, sunBehind]]) {
        if (w * share <= 0.001) continue;
        const id = `${r.photo}${behind}`;
        let l = merged.get(id);
        if (!l) merged.set(id, l = { photo: r.photo, behind, weight: 0, tint: new THREE.Vector3() });
        l.weight += w * share;
        l.tint.x += r.tint.r * w * share;
        l.tint.y += r.tint.g * w * share;
        l.tint.z += r.tint.b * w * share;
      }
    });
  });

  const layers = [...merged.values()].sort((a, b) => b.weight - a.weight).slice(0, SLOTS);
  const total = layers.reduce((n, l) => n + l.weight, 0) || 1;
  // thick fog and falling snow are bright things by day
  const lift = 1 + (0.24 * smooth(0.5, 1, haze) + 0.16 * snow) * (1 - sky.night);
  for (const l of layers) {
    const info = skies[l.photo];
    l.tint.divideScalar(l.weight).multiplyScalar(lift);
    l.weight /= total;
    // photos without a sun or moon keep their own orientation
    l.yaw = info.sunAz === undefined ? (l.behind ? Math.PI : 0) : (l.behind ? BEHIND_AZ : photoAz[l.photo]) - info.sunAz;
  }
  for (let i = 0; i < SLOTS; i++) {
    const l = layers[i];
    if (!l) {
      uniforms.uSlot.value[i].set(0, 0, 0, 0);
      sharp[`uSky${i}`].value = soft[`uSky${i}`].value = skies.sunsetClear.small;
      continue;
    }
    const info = skies[l.photo];
    uniforms.uSlot.value[i].set(l.yaw, l.weight, (info.bottom * Math.PI) / 180, 0);
    uniforms.uSlotTint.value[i].copy(l.tint);
    sharp[`uSky${i}`].value = info.want() ?? info.small;
    soft[`uSky${i}`].value = info.small;
  }
  trimSkies(skies, dt);

  // drift turns the sun along with the photo it is in
  if (sun.lengthSq() < 1e-6) sun.set(0, 1, 0);
  sun.normalize();
  const turn = uniforms.uDrift.value * (0.35 + 1.3 * smooth(0, 1, Math.asin(sun.y))) * (1 - sunBehind) * (1 - timeWeight[NIGHT]);
  sky.sunDir.set(sun.x * Math.cos(turn) - sun.z * Math.sin(turn), sun.y, sun.x * Math.sin(turn) + sun.z * Math.cos(turn)).normalize();

  sky.envI = ambient / Math.max(light, 1e-4);
  uniforms.uExposure.value = sky.exposure;
  uniforms.uCap.value = rrt((SKY_PEAK * sky.exposure) / 0.6);
  uniforms.uSunCol.value.copy(sky.light);
  sky.cover = state.cover ?? 0; // snow lying on the land: the far hills whiten with it
  uniforms.uHaze.value = haze;
  uniforms.uMist.value = mist;
  uniforms.uSand.value = sand;
  uniforms.uDesat.value = Math.min(0.6, Math.max(snow * 0.5, rain * 0.22, storm * 0.18));
  uniforms.uWind.value = wind;
  uniforms.uCore.value = core * (1 - haze) * (1 - 0.7 * sand) * (1 - smooth(0.4, 0.8, sky.night));
  uniforms.uGlitter.value = glitter * (1 - smooth(0.2, 0.8, cloud)) * (1 - haze) * (1 - sand);
  uniforms.uOpen.value = (1 - smooth(0.1, 0.9, cloud)) * (1 - storm) * (1 - smooth(0.3, 0.9, haze)) * (1 - sand);

  // lightning lights up one part of the cloud deck
  if (flash > lastFlash + 0.3 && lastFlash < 0.05) {
    uniforms.uFlashDir.value.copy(dirFrom(AHEAD + (Math.random() - 0.3) * 2.6, 0.12 + Math.random() * 0.35));
  }
  lastFlash = flash;
  uniforms.uFlash.value = flash;

  hazeColours(layers, haze, sand, uniforms.uDesat.value, bright);
  uniforms.uAir.value.copy(sky.fog);
  if (sand > 0) sky.light.lerp(C('#ff9440'), sand * 0.6);

  celestialUniforms.uAurora.value = aurora * smooth(0.55, 1, sky.night);
  celestialUniforms.uStars.value = stars * smooth(0.5, 1, sky.night);
  celestialUniforms.uRainbow.value = rainbow * (1 - smooth(0.3, 0.7, sky.night));
  celestialUniforms.uMoonGlow.value = timeWeight[NIGHT] * (1 - 0.7 * smooth(0.75, 1, stars)) * (1 - sunBehind);
  celestialUniforms.uMoonDir.value.copy(MOON);

  // refresh the reflections while anything on show is changing (and once more after it stops)
  const now = [...timeWeight, cloud, storm, haze, sand, snow, rain, sunBehind, rainbow, aurora, flash > 0.3 ? 1 : 0];
  if (now.some((v, i) => Math.abs(v - (signature[i] ?? -1)) > 0.012)) {
    signature = now;
    settle = 1;
  } else settle -= dt;
  // the aurora moves, so its reflection has to as well
  if (celestialUniforms.uAurora.value > 0.2 && (auroraAge += dt) > 1.5) {
    auroraAge = 0;
    return true;
  }
  return settle > 0;
}

/* ---------- shaders ---------- */
export const noiseGLSL = /* glsl */`
  float h21(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
  float vnoise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
    return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }
`;

const mat3GLSL = (m) => `mat3(${m.elements.map((v) => v.toFixed(7)).join(',')})`;

const skyColorGLSL = /* glsl */`
  uniform sampler2D ${Array.from({ length: SLOTS }, (_, i) => `uSky${i}`).join(', ')};
  uniform vec4 uSlot[${SLOTS}];
  uniform vec3 uSlotTint[${SLOTS}];
  uniform vec3 uSunDir, uSunCol, uAir, uFlashDir, fogSky[5];
  uniform float uDrift, uDesat, uSand, uHaze, uMist, uFlash, uExposure, uCap, uCore, uOpen, uTime;
  ${FOG_AROUND}
  vec3 invAces(vec3 c){
    vec3 y = clamp(${mat3GLSL(ACES_OUT)} * c, 0., .93);
    vec3 qa = 1. - .983729*y, qb = .0245786 - .432951*y, qc = -(.000090537 + .238081*y);
    vec3 v = (-qb + sqrt(max(qb*qb - 4.*qa*qc, vec3(0.)))) / (2.*qa);
    return max(${mat3GLSL(ACES_IN)} * v, vec3(0.)) * .6 / uExposure;
  }
  vec3 rollOff(vec3 v){
    float L = dot(v, vec3(.2126, .7152, .0722)), knee = uCap * ${KNEE};
    return L <= knee ? v : v * ((uCap - (uCap - knee) * exp(-(L - knee) / (uCap - knee))) / L);
  }
  vec3 slotColour(sampler2D map, vec4 s, vec3 tint, float az, float el, vec2 warp){
    float turn = s.x + uDrift * (.35 + 1.3*smoothstep(0., 1., el));
    vec2 uv = vec2((az - turn) * .15915494 + .5, (1.5707963 - el) / (1.5707963 - s.z));
    return texture2D(map, uv + warp).rgb * tint * s.y;
  }
  // the photographs as blended, then coloured by the weather; still in display-referred linear colour
  vec3 photoSky(vec3 d, vec2 warp){
    float az = atan(d.z, d.x), el = max(asin(clamp(d.y, -1., 1.)), .004);
    vec3 c = vec3(0.);
    ${Array.from({ length: SLOTS }, (_, i) => `if (uSlot[${i}].y > 0.) c += slotColour(uSky${i}, uSlot[${i}], uSlotTint[${i}], az, el, warp);`).join('\n    ')}
    float l = dot(c, vec3(.2126, .7152, .0722));
    c = mix(c, vec3(l), uDesat);
    vec3 dust = vec3(.5, .29, .14) * (.3 * dot(uSlotTint[0], vec3(.2126, .7152, .0722)) + .9 * l);
    return mix(c, dust, uSand * (.85 - .45 * smoothstep(0., .9, d.y)));
  }
  // weather haze, the soft band where the sky meets the land, and lightning
  vec3 throughAir(vec3 c, vec3 d){
    vec3 air = fogAround(uAir, d);
    float haze = uHaze * (1. - .75 * (1. - .85 * smoothstep(.6, 1., uHaze)) * smoothstep(.02, .55, d.y));
    float low = (.6 + .35 * uMist) * exp(-max(d.y, 0.) / (.022 + .06 * uMist));
    c = mix(c, air, 1. - (1. - haze) * (1. - low));
    return mix(c, air, smoothstep(.004, -.018, d.y));
  }
  vec3 lightning(vec3 c, vec3 d){
    if (uFlash <= 0.) return c;
    float near = exp(-(1. - dot(d, uFlashDir)) / .07);
    float up = smoothstep(-.01, .12, d.y);
    return c + uFlash * up * (c * (1.2 + 9. * near) + vec3(.55, .65, 1.) * (.04 + .5 * near * near));
  }
`;

export function makeSky() {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { ...uniforms, ...celestialUniforms, ...sharp },
    vertexShader: `varying vec3 vDir; void main(){ vDir = position;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`,
    fragmentShader: `varying vec3 vDir; ${noiseGLSL} ${skyColorGLSL} ${celestialGLSL}
      void main(){
        vec3 d = normalize(vDir);
        // the faintest billowing, calm around the sun and along the horizon
        vec2 p = d.xz / (abs(d.y) + .25) * 5.;
        float calm = smoothstep(.03, .25, d.y) * smoothstep(.005, .08, 1. - dot(d, uSunDir));
        vec2 warp = (vec2(vnoise(p + uTime * .03), vnoise(p + 17. - uTime * .024)) - .5) * .0022 * calm;
        vec3 c = invAces(rollOff(photoSky(d, warp)));
        c = celestial(d, c, uOpen);
        // a hot core inside the photographed glow, so that bloom treats it as the sun it is
        float r = length(d - uSunDir);
        c += uSunCol * (exp(-r * r / 4e-5) * 11. + exp(-r / .02) * .45 + exp(-r / .1) * .06) * uCore * smoothstep(-.006, .012, d.y);
        c = lightning(throughAir(c, d), d);
        gl_FragColor = vec4(c, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(3000, 48, 32), mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = -1;
  // meet the fog exactly as whoever runs the scene has set it
  mesh.onBeforeRender = (renderer, scene) => {
    if (!scene.fog) return;
    uniforms.uAir.value.copy(scene.fog.color);
    uniforms.uAirRange.value.set(scene.fog.near, scene.fog.far);
  };
  return mesh;
}

// The sky with a dim ground below, rendered into the reflection map.
export function makeEnvSky() {
  return new THREE.Mesh(new THREE.SphereGeometry(100, 48, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide, uniforms: { ...uniforms, ...celestialUniforms, ...soft },
    vertexShader: `varying vec3 vDir; void main(){ vDir = position;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`,
    fragmentShader: `varying vec3 vDir; ${skyColorGLSL} ${celestialGLSL}
      void main(){
        vec3 d = normalize(vDir);
        vec3 c = celestialReflect(d, invAces(photoSky(d, vec2(0.))), uOpen);
        float r = length(d - uSunDir);
        c += uSunCol * exp(-r * r / 2e-3) * 3. * uCore;
        c = lightning(min(c, vec3(6.)), d);
        c = mix(c, uAir * fogAround(vec3(1.), d) * .22, smoothstep(.02, -.12, d.y));
        gl_FragColor = vec4(c, 1.);
      }`,
  }));
}

// what water.js reflects for the coasts it draws: the sky as it stands now
export const skyForWater = {
  uniforms: { ...uniforms, ...celestialUniforms, ...soft },
  glsl: `${skyColorGLSL} ${celestialGLSL}
    vec3 waterSky(vec3 d){ return lightning(celestialReflect(d, invAces(rollOff(photoSky(d, vec2(0.)))), uOpen), d); }`,
};

/* ---------- the sea ---------- */
export function makeOcean() {
  // uAmp calms lakes and rivers, uTint/uTintMix give them their own colour
  const own = { uWater: { value: sky.water }, uScroll: { value: 0 }, uAmp: { value: 1 }, uTint: { value: new THREE.Color() }, uTintMix: { value: 0 } };
  const mat = new THREE.ShaderMaterial({
    uniforms: { ...uniforms, ...celestialUniforms, ...soft, ...own, uGlitter: uniforms.uGlitter, uWind: uniforms.uWind, uAirRange: uniforms.uAirRange },
    vertexShader: `varying vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz;
      gl_Position = projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `varying vec3 vW; uniform vec3 uWater; uniform float uScroll, uGlitter, uWind, uAmp, uTintMix; uniform vec3 uTint; uniform vec2 uAirRange;
      ${skyColorGLSL} ${celestialGLSL}
      float seaHash(vec2 i){ i = mod(i, 64.); vec3 q = fract(vec3(i.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      // slope of value noise
      vec2 seaSlope(vec2 p){
        vec2 i = floor(p), f = fract(p), u = f*f*f*(f*(f*6. - 15.) + 10.), du = 30.*f*f*(f*(f - 2.) + 1.);
        float a = seaHash(i), b = seaHash(i + vec2(1,0)), c = seaHash(i + vec2(0,1)), d = seaHash(i + vec2(1,1));
        return du * (vec2(b - a, c - a) + (a - b - c + d) * u.yx);
      }
      void main(){
        vec3 toEye = cameraPosition - vW;
        float dist = length(toEye);
        vec3 V = toEye / dist;
        vec2 p = vec2(vW.x, vW.z - uScroll);
        float foot = max(length(dFdx(p)), length(dFdy(p)));
        vec2 slope = vec2(0.), at;
        float lost = 0., wave, keep;
        float choppy = .55 + 1.1 * uWind;
        // swell, then ever smaller wind waves; each drops out before it gets finer than a pixel
        #define WAVE(LEN, STEEP, VX, VZ, ROT) \\
          keep = 1. - smoothstep(.22, .9, foot / LEN); \\
          if (keep > 0.) { \\
            at = vec2(p.x, mod(p.y, 320. * LEN)); \\
            slope += keep * STEEP * (seaSlope(ROT * at / LEN + vec2(VX, VZ) * uTime) * ROT); \\
          } \\
          lost += (1. - keep) * STEEP * STEEP;
        const mat2 R1 = mat2(.8, .6, -.6, .8), R2 = mat2(.6, -.8, .8, .6), R0 = mat2(1., 0., 0., 1.);
        WAVE(23., .055, .21, .09, R1)
        WAVE(9.5, .065 * choppy, -.14, .33, R2)
        WAVE(4.1, .07 * choppy, .52, .17, R0)
        WAVE(1.7, .06 * choppy, -.35, -.7, R1)
        WAVE(.62, .045 * choppy, .9, -.6, R2)
        vec3 N = normalize(vec3(-slope.x * uAmp, 1., -slope.y * uAmp));
        // waves too small to draw still spread the reflection
        float rough = sqrt(.0016 + lost * 1.3 + .004 * uWind);
        vec3 R = reflect(-V, N);
        R.y = max(abs(R.y), rough * .55);
        R = normalize(R);
        float facing = max(dot(N, V), 0.);
        float F = .02 + .98 * pow(1. - facing, 5.);
        F *= 1. - .45 * smoothstep(0., .25, rough); // a rough sea never mirrors fully
        vec3 refl = invAces(rollOff(photoSky(R, vec2(0.))));
        refl = celestialReflect(R, refl, uOpen);
        refl = lightning(refl, R);
        // the water's own colour, lit by the sky overhead and glowing where a wave faces the eye
        float day = .35 + 2.2 * dot(uAir, vec3(.3, .6, .1));
        vec3 body = mix(uWater, uTint * .3, uTintMix) * day * (.7 + .9 * pow(max(dot(N, V), 0.), 2.));
        vec3 c = mix(body, refl, F);
        // glitter path under the sun or moon
        if (uSunDir.y > -.02) {
          vec3 H = normalize(uSunDir + V);
          float a2 = rough * rough * 1.6, nh = max(dot(N, H), 0.);
          float D = a2 / (3.14159 * pow(nh * nh * (a2 - 1.) + 1., 2.));
          float Fs = .02 + .98 * pow(1. - max(dot(V, H), 0.), 5.);
          // broken into flecks, a pixel or so each, so the path twinkles instead of glaring
          float grain = max(foot * 1.6, .3);
          float fleck = seaHash(floor(p / grain + uTime * vec2(1.7, 2.3))) * seaHash(floor(p.yx / (grain * 2.3) - uTime * 1.3));
          c += uSunCol * min(D * Fs / (4. * max(facing, .12)), 3.5) * uGlitter * (.25 + 4. * fleck * fleck);
        }
        // whitecaps once the wind gets up
        if (uWind > .5) {
          float cap = smoothstep(.16, .34, length(slope)) * smoothstep(.5, .9, uWind) * (1. - smoothstep(150., 700., dist));
          c = mix(c, vec3(day * .34), cap * smoothstep(.25, .75, seaHash(floor(p * 2.3))) * .8);
        }
        // into the distance: the weather's fog, and the thick air at the horizon
        vec3 air = fogAround(uAir, -V);
        float fog = max(smoothstep(uAirRange.x, uAirRange.y * 1.6, dist), smoothstep(500., 3000., dist) * .55);
        c = mix(c, air, fog);
        gl_FragColor = vec4(c, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(6000, 6000).rotateX(-Math.PI / 2), mat);
  return { mesh, uniforms: own };
}
