// Sea and shore. One sheet of water that follows the road, knows the real beach under it (road.js groundY)
// and paints everything that happens between the two: swell and wind waves, sky reflection, the glitter
// path of sun or moon, depth colour, breaking surf, the swash running up the sand, wet sand, foam round
// rocks and spray. No extra scene render; wave and foam textures are generated here at start-up.
//
//   const water = createWater({ sky: { glsl, uniforms } });   scene.add(water.group);
//   water.update(dt, { s, origin, camera, region, sunDir, sunColor, fog, weather, ambient, glitter });
//     once a frame, after the sun and fog of that frame are set; origin is the distance drawn at z = 0.
//   water.setRocks(key, [{ x, s, r }]);  water.dropRocks(key);  water.clearRocks();  (x world, s along road)
//   water.setEnvironment(pmremTexture);  water.reset();  water.dispose();
//
// sky.glsl must define `vec3 waterSky(vec3 dir)` (linear HDR radiance of the sky towards dir, dir.y > 0)
// and may `#define WATER_AIR` and define `vec3 waterAir(vec3 dir)` (colour of the air towards the horizon).
// Without it the sheet reflects `setEnvironment`'s PMREM cube map, or a plain gradient of the fog colour.
import * as THREE from 'three';
import { roadX, groundY, biomeAt } from './road.js';
import { place } from './regions.js';

const TAU = Math.PI * 2;
const WRAP = 4096; // every wave pattern repeats after this many metres along the road, so floats stay exact

/* ---------- the four seas (linear albedo of the water body) ---------- */
export const SEAS = {
  // Miami: clear turquoise over pale sand, small lazy surf
  usa: {
    deep: [0.003, 0.038, 0.078], mid: [0.005, 0.1, 0.125], shallow: [0.11, 0.44, 0.37], shallowWidth: 17,
    patch: [0.01, 0.055, 0.045], patchAmount: 0.85, clarity: 1.05,
    swell: 0.2, swellLength: 0.9, spacing: 12, surf: 0.34, zone: 14, runup: 2.7, period: 7.5, foam: 0.9,
  },
  // Mediterranean: deep ultramarine, very clear, short chop, dark sea-grass beds
  europe: {
    deep: [0.0015, 0.014, 0.062], mid: [0.002, 0.045, 0.112], shallow: [0.045, 0.27, 0.3], shallowWidth: 13,
    patch: [0.003, 0.02, 0.022], patchAmount: 0.95, clarity: 0.85,
    swell: 0.14, swellLength: 0.75, spacing: 9, surf: 0.22, zone: 9, runup: 1.9, period: 5.8, foam: 0.75,
  },
  // Shonan: grey-green, a little murky, a steady surfers' swell
  japan: {
    deep: [0.009, 0.028, 0.032], mid: [0.019, 0.056, 0.05], shallow: [0.085, 0.14, 0.1], shallowWidth: 14,
    patch: [0.012, 0.022, 0.016], patchAmount: 0.45, clarity: 2.2,
    swell: 0.3, swellLength: 1, spacing: 14, surf: 0.5, zone: 17, runup: 3.1, period: 8.5, foam: 1,
  },
  // Atlantic off the black sand: dark, cold, heavy
  iceland: {
    deep: [0.003, 0.01, 0.016], mid: [0.006, 0.019, 0.025], shallow: [0.026, 0.052, 0.05], shallowWidth: 11,
    patch: [0.004, 0.008, 0.008], patchAmount: 0.3, clarity: 3,
    swell: 0.55, swellLength: 1.3, spacing: 19, surf: 0.9, zone: 30, runup: 4.8, period: 10.5, foam: 1.15,
  },
};
// away from the coast, how much of the far flat land is water [coast, city, mountains], else hazy land
const BAY = { usa: [1, 1, 0], europe: [1, 0, 0], japan: [1, 1, 0.8], iceland: [1, 1, 0.6] };
const LAND = { usa: [0.16, 0.085, 0.045], europe: [0.06, 0.075, 0.045], japan: [0.05, 0.07, 0.04], iceland: [0.04, 0.045, 0.035] };

/* ---------- generated textures ---------- */
function random(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function fft1(re, im, start, stride, n) {
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      const a = start + i * stride, b = start + j * stride;
      let t = re[a]; re[a] = re[b]; re[b] = t;
      t = im[a]; im[a] = im[b]; im[b] = t;
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = TAU / len, wr = Math.cos(ang), wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let cr = 1, ci = 0;
      for (let k = 0; k < len / 2; k++) {
        const a = start + (i + k) * stride, b = a + (len / 2) * stride;
        const vr = re[b] * cr - im[b] * ci, vi = re[b] * ci + im[b] * cr;
        re[b] = re[a] - vr; im[b] = im[a] - vi;
        re[a] += vr; im[a] += vi;
        const t = cr * wr - ci * wi;
        ci = cr * wi + ci * wr;
        cr = t;
      }
    }
  }
}

function dataTexture(data, n, type, anisotropy) {
  const t = new THREE.DataTexture(data, n, n, THREE.RGBAFormat, type);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = anisotropy;
  t.needsUpdate = true;
  return t;
}

// A tileable patch of wind sea from a directional spectrum, waves running towards +u.
// RG = slope (rms length 1), B = slope squared (so mipmaps keep the roughness they smooth away), A = height.
function waveTexture(n = 256) {
  const rnd = random(11), N = n * n;
  const hr = new Float32Array(N), hi = new Float32Array(N);
  const xr = new Float32Array(N), xi = new Float32Array(N), yr = new Float32Array(N), yi = new Float32Array(N);
  for (let v = 0; v < n; v++) {
    const ky = v < n / 2 ? v : v - n;
    for (let u = 0; u < n; u++) {
      const kx = u < n / 2 ? u : u - n, k = Math.hypot(kx, ky), i = v * n + u;
      const g1 = Math.sqrt(-2 * Math.log(rnd() + 1e-9)), phase = rnd() * TAU;
      if (k === 0) continue;
      const along = kx / k, spread = 0.1 + 0.9 * Math.max(0, along) ** 4 + 0.25 * along * along;
      const amp = g1 * Math.sqrt(spread) * Math.exp(-((4.2 / k) ** 2)) * k ** -2.05 * Math.exp(-((k / 92) ** 2));
      const a = amp * Math.cos(phase), b = amp * Math.sin(phase);
      hr[i] = a; hi[i] = b;
      xr[i] = -kx * b; xi[i] = kx * a; // i k h
      yr[i] = -ky * b; yi[i] = ky * a;
    }
  }
  for (const [re, im] of [[hr, hi], [xr, xi], [yr, yi]]) {
    for (let v = 0; v < n; v++) fft1(re, im, v * n, 1, n);
    for (let u = 0; u < n; u++) fft1(re, im, u, n, n);
  }
  // sharpen the crests a little: real waves are peaked and their troughs broad
  let s2 = 0, h2 = 0;
  for (let i = 0; i < N; i++) h2 += hr[i] * hr[i];
  const hs = 1 / Math.sqrt(h2 / N);
  for (let i = 0; i < N; i++) {
    const sharp = 1 + 0.32 * Math.max(-1.6, Math.min(2.2, hr[i] * hs));
    xr[i] *= sharp; yr[i] *= sharp;
    s2 += xr[i] * xr[i] + yr[i] * yr[i];
  }
  const ss = 1 / Math.sqrt(s2 / N);
  let mx = 0, my = 0;
  for (let i = 0; i < N; i++) { mx += xr[i]; my += yr[i]; }
  mx *= ss / N; my *= ss / N;
  const data = new Uint16Array(N * 4), half = THREE.DataUtils.toHalfFloat;
  for (let i = 0; i < N; i++) {
    const sx = xr[i] * ss - mx, sy = yr[i] * ss - my;
    data[i * 4] = half(sx);
    data[i * 4 + 1] = half(sy);
    data[i * 4 + 2] = half(sx * sx + sy * sy);
    data[i * 4 + 3] = half(hr[i] * hs);
  }
  return dataTexture(data, n, THREE.HalfFloatType, 4);
}

// R = lacy foam (the walls between bubbles), G = fine froth, B and A = two soft noises.
function foamTexture(n = 256) {
  const rnd = random(5);
  const value = (cells) => {
    const g = Float32Array.from({ length: cells * cells }, rnd);
    return (x, y) => { // x, y in tiles
      const fx = x * cells, fy = y * cells, ix = Math.floor(fx), iy = Math.floor(fy);
      let u = fx - ix, v = fy - iy;
      u *= u * (3 - 2 * u); v *= v * (3 - 2 * v);
      const at = (a, b) => g[(((b % cells) + cells) % cells) * cells + (((a % cells) + cells) % cells)];
      const top = at(ix, iy) + (at(ix + 1, iy) - at(ix, iy)) * u;
      const bottom = at(ix, iy + 1) + (at(ix + 1, iy + 1) - at(ix, iy + 1)) * u;
      return top + (bottom - top) * v;
    };
  };
  const fbm = (base) => {
    const o = [value(base), value(base * 2), value(base * 4), value(base * 8)];
    return (x, y) => (o[0](x, y) * 8 + o[1](x, y) * 4 + o[2](x, y) * 2 + o[3](x, y)) / 15;
  };
  // cellular noise: distances to the two nearest of one jittered point per cell
  const cellular = (cells) => {
    const px = Float32Array.from({ length: cells * cells }, rnd), py = Float32Array.from({ length: cells * cells }, rnd);
    return (x, y) => {
      const fx = x * cells, fy = y * cells, ix = Math.floor(fx), iy = Math.floor(fy);
      let a = 9, b = 9;
      for (let j = -1; j <= 1; j++) {
        for (let i = -1; i <= 1; i++) {
          const cx = ix + i, cy = iy + j;
          const k = (((cy % cells) + cells) % cells) * cells + (((cx % cells) + cells) % cells);
          const d = Math.hypot(cx + px[k] - fx, cy + py[k] - fy);
          if (d < a) { b = a; a = d; } else if (d < b) b = d;
        }
      }
      return [a, b];
    };
  };
  const big = cellular(11), small = cellular(27), froth = cellular(58);
  const wx = fbm(6), wy = fbm(6), soft = fbm(5), soft2 = fbm(4), grain = fbm(12);
  const data = new Uint8Array(n * n * 4);
  const clamp = (v) => Math.min(1, Math.max(0, v));
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const x = i / n, y = j / n, k = (j * n + i) * 4;
      const ox = (wx(x, y) - 0.5) * 0.09, oy = (wy(x, y) - 0.5) * 0.09;
      const [a, b] = big(x + ox, y + oy), [c, d] = small(x + ox * 0.7, y + oy * 0.7), [e] = froth(x + ox, y + oy);
      const wall = clamp(1 - (b - a) / 0.42), wall2 = clamp(1 - (d - c) / 0.5);
      const g = grain(x, y);
      data[k] = 255 * clamp(Math.max(wall ** 1.6, wall2 ** 1.8 * 0.82) * (0.62 + 0.72 * g) + (g - 0.55) * 0.3);
      data[k + 1] = 255 * clamp(1.25 - e * 1.6 + (g - 0.5) * 0.5);
      data[k + 2] = 255 * clamp((soft(x, y) - 0.5) * 1.7 + 0.5);
      data[k + 3] = 255 * clamp((soft2(x, y) - 0.5) * 1.8 + 0.5);
    }
  }
  return dataTexture(data, n, THREE.UnsignedByteType, 2);
}

/* ---------- shaders ---------- */
// shared by both stages: the waves that move the surface
const WAVES = /* glsl */`
  #ifndef PI
    #define PI 3.14159265
  #endif
  #define CYCLES(n) (float(n) * .001533980788) // n whole waves in 4096 m
  uniform float uwOrigin, uwSurfT;
  uniform vec4 uwSwell[3];  // wave vector (x, along), phase, amplitude
  uniform vec4 uwSurf;      // crest spacing, height, width of the breaking zone, run-up
  float wobble(float a){ return .2*sin(a*CYCLES(29)) + .12*sin(a*CYCLES(77) + 2.) + .06*sin(a*CYCLES(181) + 4.); }
  // waves come in sets: some are bigger than others, and no crest is equal along its length
  float setSize(float i, float a){ return .72 + .28*sin(i*2.35619449 + a*CYCLES(17)) * (.8 + .2*sin(a*CYCLES(63))); }
  float swellHeight(vec2 P){
    float h = 0.;
    for (int i = 0; i < 3; i++) {
      float c = .5 + .5*sin(dot(P, uwSwell[i].xy) - uwSwell[i].z);
      h += uwSwell[i].w * (2.*c*sqrt(c) - 1.);
    }
    return h;
  }
  // surf rolling in: x height, y slope towards the open sea, z foam, w position in the wave (0 = crest)
  vec4 surfWave(float sd, float along){
    float ph = sd / uwSurf.x + uwSurfT + wobble(along);
    float i = floor(ph), u = ph - i - .5;
    float size = setSize(mod(i, 64.), along), zone = uwSurf.z;
    float shoal = smoothstep(zone*2.6, zone*.85, sd) * smoothstep(.7, 5.5, sd);
    float broken = smoothstep(zone*1.12, zone*.68, sd);
    float w = u < 0. ? .075 : .2;                // steep face to the shore, long back
    float crest = exp(-u*u/(w*w));
    float h = uwSurf.y * size * shoal * crest * (1. - .55*broken);
    float front = exp(-(u - .012)*(u - .012)/.0042);
    float trail = step(0., u) * exp(-u/.17);
    float foam = broken * smoothstep(-.3, .8, sd) * size * (.3 + .7*size) * (1.25*front + .95*trail);
    foam += broken * .26 * smoothstep(zone*.85, 0., sd);   // froth left over from the waves before
    return vec4(h, h * (-2.*u/(w*w)) / uwSurf.x, foam, u);
  }
`;

const VERTEX = /* glsl */`
  attribute float aShore, aSea;
  varying vec3 vW;
  varying float vShore, vGround, vSea, vCrest;
  ${WAVES}
  void main(){
    vec4 w = modelMatrix * vec4(position, 1.);
    vec2 P = vec2(w.x, uwOrigin - w.z);
    float ground = position.y, sd = aShore;
    float away = distance(w.xz, cameraPosition.xz);
    float near = 1. - smoothstep(140., 650., away);
    float h = 0.;
    // (the mesh only carries the broad shape, so it stays flat in the last metres before the sand)
    if (near > 0. && sd > 1.) h = (swellHeight(P) * smoothstep(2., 34., sd) + surfWave(sd, P.y).x * smoothstep(2., 13., sd)) * near * aSea;
    // the film clears the sand by more where the depth buffer can no longer tell them apart
    w.y = max(h, ground + .028 + max(away - 150., 0.) * .0003);
    vW = w.xyz; vShore = sd; vGround = ground; vSea = aSea; vCrest = h;
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;

const ENV_SKY = /* glsl */`
  uniform samplerCube uwEnv; uniform float uwEnvOn; uniform vec3 uwZenith;
  vec3 waterSky(vec3 d){
    if (uwEnvOn > .5) return textureLod(uwEnv, d, 0.).rgb;
    return mix(uwFogColor, uwZenith, pow(clamp(d.y, 0., 1.), .45));
  }
`;

const LIGHT_PARS = /* glsl */`
  #ifndef PI
    #define PI 3.14159265
  #endif
  uniform vec3 uwSunDir, uwSunCol, uwAmbient, uwFogColor;
  uniform vec2 uwFogRange;
`;
const LIGHT = /* glsl */`
  #ifndef WATER_AIR
    vec3 waterAir(vec3 dir){ return uwFogColor; }
  #endif
  // froth is a white diffuser, lit by the sun from the side and by the whole sky
  vec3 foamLight(){ return vec3(.78, .81, .83) * (uwSunCol * (max(uwSunDir.y, 0.) * .6 + .2) / PI + uwAmbient * 1.25); }
  // distance: the weather's fog, and the thick air lying along the horizon
  float airAt(float dist){
    return max(smoothstep(uwFogRange.x, uwFogRange.y * 1.6, dist), smoothstep(700., 5000., dist) * .4);
  }
`;

const fragment = (sky) => /* glsl */`
  uniform sampler2D uwWaves, uwFoam;
  uniform vec4 uwOct[5];     // wave vector of the tile (x, along), slope amplitude, -
  uniform vec2 uwOctOff[5];
  uniform vec3 uwDeep, uwMid, uwShallow, uwPatch, uwLand;
  uniform float uwShallowWidth, uwPatchAmount, uwClarity, uwFoamAmount, uwWhitecap, uwRough, uwRain, uwTime, uwGlitter;
  uniform vec2 uwDrift, uwWindDir;
  varying vec3 vW;
  varying float vShore, vGround, vSea, vCrest;
  vec2 seaP;
  ${WAVES}
  ${LIGHT_PARS}
  ${sky}
  ${LIGHT}

  // the water running up the beach: x how far it is now (m), y how far this one gets, z its age,
  // w how far the one before got (the cycle number changes along the shore, so nothing may jump with it)
  vec4 swash(float along){
    float t = uwSurfT + wobble(along) - .5;
    float i = floor(t), v = t - i;
    float cusp = 1. + .24*sin(along*CYCLES(137))*sin(along*CYCLES(53) + 1.) + .1*sin(along*CYCLES(331) + 2.);
    float reach = uwSurf.w * setSize(mod(i, 64.), along) * cusp;
    float r = v < .3 ? sin(v / .3 * PI * .5) : pow(max(cos((v - .3) / .7 * PI * .5), 0.), 1.2);
    return vec4(mix(-.25, reach, r), reach, v, uwSurf.w * setSize(mod(i - 1., 64.), along) * cusp);
  }

  // Fetches below sit in if blocks that fade to nothing at their edges, never in a loop with break or
  // continue (ANGLE on Direct3D would sample the finest mip there and the sea would sparkle).
  vec4 wavesAt(vec2 k, vec2 off){ return texture2D(uwWaves, vec2(dot(seaP, k), dot(seaP, vec2(-k.y, k.x))) - off); }
  vec4 foamAt(float cycles, vec2 off){ return texture2D(uwFoam, seaP * cycles + off); }
  vec4 foamTurned(float cycles, vec2 off){ return texture2D(uwFoam, seaP.yx * cycles + off); }

  vec2 waterHash(vec2 p){ vec3 q = fract(vec3(p.xyx) * vec3(.1031, .103, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
  // rings spreading from raindrops
  vec2 rainRings(vec2 p, float scale, float seed){
    vec2 g = p * scale + seed, id = floor(g), f = fract(g) - .5;
    vec2 h = waterHash(mod(id, 289.) + seed);
    float clock = uwTime * (1.2 + h.x * .8) + h.y * 9.;
    float life = fract(clock);
    vec2 d = f - (waterHash(mod(id, 289.) + mod(floor(clock), 31.) * 1.7) - .5) * .36;
    float r = length(d), band = (r - life * .34) * 38.;
    float amp = (1. - life) * (1. - life) * exp(-band * band * .16) * step(h.x, uwRain * 1.2);
    return d / max(r, 1e-4) * sin(band) * amp;
  }

  void main(){
    float sd = vShore;                        // metres out from the still waterline, negative on the sand
    float maxReach = uwSurf.w * 1.55 + 1.3;
    if (sd < -maxReach) discard;
    vec3 toEye = cameraPosition - vW;
    float dist = length(toEye);
    vec3 V = toEye / dist;
    vec2 P = vec2(vW.x, uwOrigin - vW.z);      // metres across, metres along the road
    seaP = P;
    float lenX = length(dFdx(P)), lenY = length(dFdy(P)), foot = max(lenX, lenY);
    // what anisotropic filtering cannot keep apart
    float blur = max(min(lenX, lenY), foot * .25);
    float sea = vSea;

    /* ----- how far the water covers the sand ----- */
    float inFilm = 1., front = 0., reach = 0., age = 0., before = 0., b = -sd;
    vec4 noise = foamAt(CYCLES(199) * .1591549, uwDrift * .13);
    if (sd < 2.5) {
      vec4 s = swash(P.y);
      front = s.x; reach = s.y; age = s.z; before = s.w;
      // scalloped, with little tongues running ahead
      float tongue = foamAt(CYCLES(1100) * .1591549, uwDrift * .4).b;
      b += (noise.b - .5) * 1.1 + (noise.a - .5) * .45 + (tongue - .5) * .42;
      inFilm = smoothstep(front + .05 + foot * .5, front - .07 - foot * .5, b);
      // the sheet cannot sink into the sea it runs back to
      inFilm = max(inFilm, smoothstep(0., .7, -b));
    }

    /* ----- waves ----- */
    vec2 slope = vec2(0.);
    float lost = 0.;
    float gust = texture2D(uwFoam, P * vec2(CYCLES(13), CYCLES(7)) * .1591549 - uwDrift * .07).b;
    float cat = mix(.45, 1.5, smoothstep(.28, .72, gust));      // cat's paws and slicks
    float shallowCalm = mix(.3, 1., smoothstep(0., 9., sd));
    for (int i = 0; i < 5; i++) {
      vec2 k = uwOct[i].xy;
      float amp = uwOct[i].z * shallowCalm * (i > 1 ? cat : 1.);
      // tiles finer than the pixel are not fetched: only the roughness they leave remains
      float fade = 1. - smoothstep(.12, .26, blur * length(k));
      if (fade > 0.) {
        vec2 e1 = normalize(k);
        vec4 t = wavesAt(k, uwOctOff[i]);
        slope += fade * amp * (e1 * t.r + vec2(-e1.y, e1.x) * t.g);
        lost += amp * amp * mix(1., max(t.b - dot(t.rg, t.rg), 0.), fade * fade);
      } else lost += amp * amp;
    }
    float open = smoothstep(2., 34., sd) * sea;
    for (int i = 0; i < 3; i++) {
      vec2 k = uwSwell[i].xy;
      float th = dot(P, k) - uwSwell[i].z, c = .5 + .5*sin(th);
      float keep = 1. - smoothstep(.6, 1.8, foot * length(k));
      slope += keep * open * uwSwell[i].w * 3. * sqrt(c) * cos(th) * .5 * k;
      lost += (1. - keep) * .5 * pow(uwSwell[i].w * length(k), 2.) * open;
    }
    vec4 surf = vec4(0.);
    if (sd < uwSurf.z * 2.7 && sea > .001) {
      surf = surfWave(sd, P.y);
      float keep = 1. - smoothstep(.5, 3., foot);
      slope.x -= surf.y * keep * sea;
    }
    float ringFade = (1. - smoothstep(10., 34., dist)) * step(.01, uwRain);
    if (ringFade > 0.) slope += (rainRings(P, 2.4, 0.) + rainRings(P, 3.6, 17.3) + rainRings(P, 1.7, 41.7)) * ringFade * .3;
    vec3 N = normalize(vec3(-slope.x, 1., slope.y));
    float rough2 = uwRough + lost + uwRain * .012;      // Beckmann alpha squared of what cannot be drawn
    float rough = sqrt(rough2);

    /* ----- what the surface mirrors ----- */
    float NV = max(dot(N, V), 0.);
    vec3 R = reflect(-V, N);
    R.y = max(abs(R.y), rough * .6 + .004);    // at a low angle the slopes mirror the sky well above the horizon
    R = normalize(R);
    // from a low viewpoint mostly the near faces of the waves are seen, so a rough sea never turns into a mirror
    float cosF = max(NV, rough * 1.15);
    float F = .02 + .98 * pow(1. - cosF, 5.);
    vec3 refl = waterSky(R);

    /* ----- the water itself ----- */
    float off = max(sd, 0.);
    float wander = (noise.a - .5) * 9. + (gust - .5) * 14.;
    vec3 albedo = mix(uwDeep, uwMid, exp(-off / 130.));
    albedo = mix(albedo, uwShallow, exp(-max(off + wander * .5, 0.) / uwShallowWidth));
    // beds of weed and reef showing through, and banks of pale sand
    float inshore = smoothstep(2., 11., off + wander * .4) * (1. - smoothstep(34., 95., off));
    if (inshore > 0.) {
      float bed = foamAt(CYCLES(47) * .1591549, vec2(.37, .11)).a * .7 + noise.b * .3;
      albedo = mix(albedo, uwPatch, smoothstep(.56, .7, bed) * uwPatchAmount * inshore);
    }
    albedo *= .86 + .28 * gust;
    vec3 E = uwSunCol * max(uwSunDir.y, .03) / PI + uwAmbient;
    vec3 body = albedo * E;
    // light shining through thin crests when looking towards the sun
    float against = pow(max(dot(-V.xz, uwSunDir.xz) / max(length(V.xz) * length(uwSunDir.xz), 1e-4), 0.), 3.);
    float thin = clamp(vCrest * 2.2, 0., 1.) + smoothstep(.02, .3, -dot(slope, normalize(-V.xz + 1e-4))) * .35;
    body += uwShallow * uwSunCol * (thin * .09) * against * (1. - clamp(uwSunDir.y, 0., 1.) * .7);
    // the standing face of a breaker is glassy and pale
    body += uwShallow * E * exp(-surf.w * surf.w / .006) * clamp(surf.x * 1.6, 0., .55) * sea;

    // how much of the sand is still visible through it
    float depth = max(vW.y - vGround - .028 - max(dist - 150., 0.) * .0003, 0.) + clamp(sd * .02, 0., .1);
    // near the edge the thickness follows the ragged front of the swash, not the mesh
    if (sd < 6.) depth = max(min(depth, max(-b, 0.) * .2), clamp((front - b) * .07, 0., .12) * inFilm);
    float hide = 1. - exp(-depth * uwClarity - .045);
    hide = mix(hide, 1., smoothstep(6., 16., sd));

    vec3 colour = F * refl + (1. - F) * hide * body;
    float cover = 1. - (1. - hide) * (1. - F);
    // the net of light the ripples cast on the bottom
    if (sd < 7. && dist < 90.) {
      float c1 = foamAt(CYCLES(610) * .1591549, uwDrift * .8).r;
      float c2 = foamTurned(CYCLES(530) * .1591549, -uwDrift * .6).r;
      colour += uwSunCol * max(uwSunDir.y, 0.) * pow(c1 * c2, 1.5) * .16 * (1. - hide) * (1. - smoothstep(40., 90., dist));
    }

    /* ----- wet sand, still glassy where the water has just left ----- */
    if (sd < 1.) {
      float up = b - (noise.g - .5) * .25, high = age < .3 ? front : reach;
      float soaked = smoothstep(high + .7, high - .5, up);
      float last = smoothstep(before + .7, before - .5, up);
      float older = smoothstep(uwSurf.w * 1.3 + .5, uwSurf.w * .55, b + (noise.a - .5) * .9);
      float wet = max(max(soaked, older), last * (1. - smoothstep(.6, 1., age)));
      float sheen = max(soaked * (1. - .7 * smoothstep(.35, .98, age)), last * .3 * (1. - smoothstep(.3, .9, age)))
        + older * .22;
      // the sand has its own, constant gloss: the waves' roughness must not reach it (it steps between triangles)
      vec3 Nw = normalize(vec3(-slope.x * .05, 1., slope.y * .05));
      vec3 Rw = reflect(-V, Nw);
      Rw.y = abs(Rw.y) + .01;
      float Fw = (.02 + .98 * pow(1. - max(dot(Nw, V), .08 + .04 * uwRain), 5.)) * (.1 + .7 * sheen) * wet;
      vec3 sand = vec3(0.);
      if (Fw > .004 && inFilm < .996) sand = Fw * waterSky(normalize(Rw));
      float dark = 1. - (1. - .45 * wet) * (1. - Fw);
      colour = mix(sand, colour, inFilm);
      cover = mix(dark, cover, inFilm);
    }

    /* ----- foam ----- */
    float cov = 0.;
    float amount = surf.z * uwFoamAmount * sea * inFilm;
    bool caps = uwWhitecap > .001 && sd > 8.;
    if (amount > .004 || caps || sd < 2.5) {
      vec2 carried = uwDrift * (sd < uwSurf.z ? 1. : 3.);
      vec4 lace = foamAt(CYCLES(520) * .1591549, carried);
      float lace2 = foamTurned(CYCLES(1240) * .1591549, -carried * 1.9).r;
      amount *= .45 + 1.1 * foamAt(CYCLES(91) * .1591549, carried * .5).b;
      if (sd < 2.5) {
        float lead = exp(-max(front - b, 0.) / (.22 + .1 * reach)) * (1. - smoothstep(.36, .85, age)) * smoothstep(0., .1, age);
        amount += lead * 1.35 * inFilm * smoothstep(-.6, .1, front) * uwFoamAmount;
        // bubbles stranded on the sand as the sheet drains away
        amount += .27 * uwFoamAmount * smoothstep(reach + .2, reach - .3, b) * (1. - inFilm)
          * smoothstep(.45, .7, age) * (1. - smoothstep(.7, 1., age)) * smoothstep(.35, .65, noise.r + noise.g * .3);
        amount += .25 * inFilm * smoothstep(1.6, 0., abs(sd)) * uwFoamAmount;
      }
      if (caps) {
        // whitecaps: broken crests drawn out downwind
        vec2 across = vec2(-uwWindDir.y, uwWindDir.x);
        vec2 w = vec2(dot(P, uwWindDir), dot(P, across)), stretch = vec2(CYCLES(37), CYCLES(97)) * .1591549;
        vec4 big = wavesAt(uwOct[1].xy, uwOctOff[1]);
        float patchy = texture2D(uwFoam, w * stretch - vec2(uwTime * .012, 0.)).b;
        float cap = smoothstep(1.55 - uwWhitecap * .8, 2.6 - uwWhitecap * .8, big.a + (patchy - .5) * 3.2 + max(-big.r, 0.) * .3);
        amount += cap * 1.15 * smoothstep(8., 30., sd) * sea;
      }
      float texel = lace.r * .62 + lace2 * .38;
      cov = smoothstep(1. - amount * .92, 1.24 - amount * .74, texel + lace.g * .12);
      cov = max(cov, smoothstep(1.15, 2.3, amount) * (.62 + .38 * lace.g));
      // close up even the thickest foam is a mass of bubbles with water showing between them
      float grain = smoothstep(.04, .62, lace.r * .55 + lace.g * .3 + lace2 * .3);
      cov *= mix(.42 + .58 * grain, 1., smoothstep(1.7, 3., amount) * .6);
      cov = mix(cov, clamp(amount * .45, 0., .85), smoothstep(.12, .8, foot));
      vec3 froth = foamLight() * (.66 + .3 * grain + .12 * lace2);
      colour = mix(colour, froth, cov);
      cover = mix(cover, 1., cov * .96);
    }

    /* ----- glitter path of the sun or moon ----- */
    if (uwSunDir.y > -.015 && uwGlitter > 0.) {
      vec3 H = normalize(uwSunDir + V);
      float nh = max(dot(N, H), .02), a2 = rough2 + .0009;
      float D = exp((nh * nh - 1.) / (a2 * nh * nh)) / (PI * a2 * nh * nh * nh * nh);
      float Fs = .02 + .98 * pow(1. - max(dot(V, H), 0.), 5.);
      float spec = D * Fs / (4. * max(NV, .1));
      // a moon's path is a soft silver one, far below what bloom would turn into a second sun
      float most = mix(1.6, 8., smoothstep(.6, 1.4, dot(uwSunCol, vec3(.2126, .7152, .0722))));
      colour += uwSunCol * min(spec, most) * uwGlitter * (1. - cov) * inFilm * smoothstep(-.015, .05, uwSunDir.y)
        * mix(1., hide, .7);
    }

    /* ----- not a coast: the far flats are hazy land ----- */
    if (sea < .999) {
      vec3 land = uwLand * (uwSunCol * max(uwSunDir.y, .1) / PI + uwAmbient) * (.75 + .5 * noise.a);
      colour = mix(land, colour, sea);
      cover = mix(step(0., sd), cover, sea);
    }

    float haze = airAt(dist);
    colour = mix(colour, waterAir(-V) * cover, haze);
    gl_FragColor = vec4(colour, cover);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

// foam that boils round the foot of rocks standing in the water
const ROCK_VS = /* glsl */`
  attribute vec4 aRock; // x, distance along the road, radius, metres out from the waterline
  varying vec3 vW; varying vec2 vQ; varying float vSeed, vPush;
  uniform float uwOriginFull;
  ${WAVES}
  void main(){
    float r = aRock.z;
    vec3 w = vec3(aRock.x + position.x * r * 2.5, 0., aRock.y - uwOriginFull);
    w.z = -w.z + position.z * r * 2.5;
    vec2 P = vec2(w.x, uwOrigin - w.z);
    float c = .5 + .5*sin(dot(P, uwSwell[0].xy) - uwSwell[0].z);
    float sd = aRock.w - position.x * r * 2.5;
    float surface = swellHeight(P) * smoothstep(2., 34., sd) + surfWave(sd, P.y).x;
    // on the sand side of the waterline the skirt lies on the slope of the beach
    w.y = max(surface, min(-sd * .2, .5)) + .07;
    vQ = position.xz * 2.5; vSeed = fract(aRock.y * .731 + aRock.x * .377); vPush = c;
    vW = w;
    gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.);
  }
`;
const rockFragment = (sky) => /* glsl */`
  uniform sampler2D uwFoam; uniform float uwOrigin, uwTime; uniform vec2 uwDrift;
  ${LIGHT_PARS}
  ${sky}
  ${LIGHT}
  varying vec3 vW; varying vec2 vQ; varying float vSeed, vPush;
  void main(){
    vec2 P = vec2(vW.x, uwOrigin - vW.z);
    float r = length(vQ);
    vec4 lace = texture2D(uwFoam, P * .128 + uwDrift * 2.);
    float wob = texture2D(uwFoam, P * .046 - uwDrift).b;
    float surge = .55 + .45 * sin(uwTime * (.8 + vSeed * .5) + vSeed * 40. + vPush * 2.);
    float edge = 1.05 + wob * .75 + surge * .35;
    float amount = smoothstep(edge + .45, edge - .4, r) * smoothstep(.4, .75, r) * (.6 + .55 * surge);
    float cov = smoothstep(1. - amount * .95, 1.26 - amount * .74, lace.r * .68 + lace.g * .32);
    float dist = length(cameraPosition - vW);
    cov = mix(cov, amount * .4, smoothstep(60., 260., dist)) * (1. - smoothstep(2.1, 2.5, r)) * .8;
    if (cov < .01) discard;
    vec3 c = mix(foamLight() * (.66 + .34 * lace.g), waterAir(normalize(vW - cameraPosition)), airAt(dist));
    gl_FragColor = vec4(c * cov, cov);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

const SPRAY_VS = /* glsl */`
  attribute vec4 aSpray; // world x, y, z, size
  attribute float aFade;
  varying vec2 vQ; varying vec3 vW; varying float vFade;
  void main(){
    vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
    vec3 up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
    vec3 w = aSpray.xyz + (right * position.x * 1.15 + up * position.y) * aSpray.w;
    vQ = position.xy; vW = w; vFade = aFade;
    gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.);
  }
`;
const sprayFragment = (sky) => /* glsl */`
  uniform sampler2D uwFoam; uniform float uwOrigin, uwTime;
  ${LIGHT_PARS}
  ${sky}
  ${LIGHT}
  varying vec2 vQ; varying vec3 vW; varying float vFade;
  void main(){
    float r = length(vQ);
    vec4 n = texture2D(uwFoam, vQ * .41 + vec2(vW.z * .11 + vW.x * .07, uwTime * .09));
    float a = smoothstep(1., .1, r + (n.b - .5) * .7) * smoothstep(.08, .62, n.g * .55 + n.r * .5 + n.a * .2) * vFade;
    float dist = length(cameraPosition - vW);
    a *= smoothstep(3., 14., dist);
    if (a < .004) discard;
    vec3 c = mix(foamLight() * (.72 + .3 * n.r), waterAir(normalize(vW - cameraPosition)), airAt(dist));
    gl_FragColor = vec4(c * a, a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

/* ---------- geometry ---------- */
// the lateral offsets at which road.js ground is meshed (world.js); heights in between are linear
const GROUND = [-600, -300, -150, -90, -60, -48, -42, -36, -30, -25, -20, -14, -10];
// Lateral vertex positions of one row: fixed ones, plus a fan that follows the waterline (metres out from it),
// so the film lies flat on the sand wherever the shore happens to run. Far inland only fills the horizon.
const FIXED = [-5200, -2800, -1600, -950, -600, -430, -300, -220, -150, -112, -90, -74, -60, -52, -48, -42, -36, -30, -25, -20, -14, -10];
const FAN = [27, 20, 14, 9, 5.5, 3.2, 1.9, 1.05, 0.45, 0, -0.5, -1.1, -1.9, -2.9, -4.2, -6];
const INLAND = [600, 1600, 5200];
const COLS = FIXED.length + FAN.length + INLAND.length;
// no water between the sea side and far inland: that is the land with the road on it
const SKIP = FIXED.length + FAN.length - 1;
const ROW = 4, CHUNK = 160, ROWS = CHUNK / ROW + 1, BEHIND = 240, AHEAD = 1200;
const FAR = [0, 90, 260, 650, 1400, 2800, 5200];
const SPRAY = 720, BURST = 8, ROCKS = 700;
// [length m, direction from the shore normal (rad), share]: swell trains, then the tiles of wind waves
const SWELLS = [[61, -0.1, 0.5], [38, 0.33, 0.31], [23.5, -0.52, 0.19]];
const OCTAVES = [[389, 0.2, 0.07], [127, -0.48, 0.13], [41.3, 0.6, 0.23], [13.1, -0.85, 0.29], [4.3, 1.15, 0.28]];

function stripIndex(rows) {
  const idx = [], n = COLS;
  for (let i = 0; i < rows - 1; i++) {
    for (let j = 0; j < n - 1; j++) {
      if (j === SKIP) continue;
      const a = i * n + j, b = a + 1, c = a + n, d = c + 1;
      idx.push(a, b, c, b, d, c);
    }
  }
  return idx;
}

export class Water {
  constructor({ sky = null, groundAt = groundY, groundOffsets = GROUND } = {}) {
    this.groundAt = groundAt;
    this.offsets = groundOffsets;
    this.group = new THREE.Group();
    this.across = new Float32Array(COLS);
    this.chunks = new Map();
    this.rocks = new Map();
    this.rows = new Map();
    this.where = '';
    this.surfT = 0;
    this.sea = null; // eased wind, storm
    this.phase = [0, 0, 0];
    this.drift = new THREE.Vector2();
    const v4 = (n) => Array.from({ length: n }, () => new THREE.Vector4());
    const num = (v = 0) => ({ value: v });
    const colour = () => ({ value: new THREE.Color() });
    this.uniforms = {
      uwOrigin: num(), uwOriginFull: num(), uwSurfT: num(), uwTime: num(),
      uwSwell: { value: v4(3) }, uwSurf: { value: new THREE.Vector4(12, 0.3, 14, 2.5) },
      uwOct: { value: v4(5) }, uwOctOff: { value: Array.from({ length: 5 }, () => new THREE.Vector2()) },
      uwWaves: { value: waveTexture() }, uwFoam: { value: foamTexture() },
      uwSunDir: { value: new THREE.Vector3(0, 0.3, -1).normalize() }, uwSunCol: colour(), uwAmbient: colour(),
      uwFogColor: colour(), uwFogRange: { value: new THREE.Vector2(260, 1400) }, uwZenith: colour(),
      uwEnv: { value: null }, uwEnvOn: num(),
      uwDeep: colour(), uwMid: colour(), uwShallow: colour(), uwPatch: colour(), uwLand: colour(),
      uwShallowWidth: num(15), uwPatchAmount: num(0.5), uwClarity: num(1), uwFoamAmount: num(1), uwWhitecap: num(),
      uwRough: num(0.001), uwRain: num(), uwGlitter: num(1),
      uwDrift: { value: this.drift }, uwWindDir: { value: new THREE.Vector2(0.94, 0.34) },
      ...(sky?.uniforms || {}),
    };
    const glsl = sky?.glsl || ENV_SKY;
    const material = (vertexShader, fragmentShader, extra = {}) => new THREE.ShaderMaterial({
      uniforms: this.uniforms, vertexShader, fragmentShader, transparent: true,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      ...extra,
    });
    this.material = material(VERTEX, fragment(glsl), { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 });
    this.index = stripIndex(ROWS);

    const run = stripIndex(FAR.length);
    this.far = this.mesh(new Float32Array(FAR.length * 2 * COLS * 3),
      run.concat(run.map((v) => v + FAR.length * COLS)));
    this.farKey = '';

    // foam skirts round rocks
    const quad = new THREE.PlaneGeometry(2, 2, 6, 6).rotateX(-Math.PI / 2);
    this.rockGeo = new THREE.InstancedBufferGeometry();
    this.rockGeo.index = quad.index;
    this.rockGeo.setAttribute('position', quad.attributes.position);
    this.rockData = new THREE.InstancedBufferAttribute(new Float32Array(ROCKS * 4), 4);
    this.rockGeo.setAttribute('aRock', this.rockData);
    this.rockGeo.instanceCount = 0;
    this.rockMesh = new THREE.Mesh(this.rockGeo, material(ROCK_VS, rockFragment(glsl), { depthWrite: false }));

    // spray thrown up where heavy surf breaks
    const card = new THREE.PlaneGeometry(2, 2);
    this.sprayGeo = new THREE.InstancedBufferGeometry();
    this.sprayGeo.index = card.index;
    this.sprayGeo.setAttribute('position', card.attributes.position);
    this.sprayData = new THREE.InstancedBufferAttribute(new Float32Array(SPRAY * 4), 4).setUsage(THREE.DynamicDrawUsage);
    this.sprayFade = new THREE.InstancedBufferAttribute(new Float32Array(SPRAY), 1).setUsage(THREE.DynamicDrawUsage);
    this.sprayGeo.setAttribute('aSpray', this.sprayData);
    this.sprayGeo.setAttribute('aFade', this.sprayFade);
    this.sprayMesh = new THREE.Mesh(this.sprayGeo, material(SPRAY_VS, sprayFragment(glsl), { depthWrite: false }));
    const rnd = random(3);
    this.sprayRnd = Float32Array.from({ length: SPRAY * 4 }, rnd);

    for (const [mesh, order] of [[this.rockMesh, -1.5], [this.sprayMesh, -1]]) {
      mesh.frustumCulled = false;
      mesh.renderOrder = order;
      mesh.visible = false;
      this.group.add(mesh);
    }
  }

  mesh(positions, index) {
    const g = new THREE.BufferGeometry();
    const n = positions.length / 3;
    g.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    g.setAttribute('aShore', new THREE.BufferAttribute(new Float32Array(n), 1));
    g.setAttribute('aSea', new THREE.BufferAttribute(new Float32Array(n), 1));
    g.setIndex(index);
    const m = new THREE.Mesh(g, this.material);
    m.frustumCulled = false;
    m.renderOrder = -2; // first of the see-through things
    this.group.add(m);
    return m;
  }

  // ground heights of one row on world.js's offsets, the waterline, and how much of this row is sea
  row(s) {
    let row = this.rows.get(s);
    if (row) return row;
    const off = this.offsets, g = off.map((d) => this.groundAt(s, d));
    let line = -600;
    for (let i = off.length - 2; i >= 0; i--) {
      if (g[i] < 0) { // first place, walking out from the road, where the ground dips under the sea
        line = off[i] + (off[i + 1] - off[i]) * (-g[i] / Math.max(g[i + 1] - g[i], 1e-4));
        break;
      }
    }
    const [coast, city, hills] = biomeAt(s), bay = BAY[this.region] || BAY.usa;
    row = { g, line, sea: Math.min(1, coast * bay[0] + city * bay[1] + hills * bay[2]) };
    this.rows.set(s, row);
    return row;
  }

  // one row of vertices into the buffers; open = beyond the ground mesh, nothing but water
  writeRow(mesh, at, s, z, open) {
    const { position, aShore, aSea } = mesh.geometry.attributes;
    const r = this.row(s), off = this.offsets, x = roadX(s);
    const across = this.across, seaSide = FIXED.length + FAN.length;
    for (let j = 0; j < FIXED.length; j++) across[j] = FIXED[j];
    for (let j = 0; j < FAN.length; j++) {
      across[FIXED.length + j] = Math.min(-10.02 - j * 0.001, Math.max(-640, r.line - FAN[j]));
    }
    across.subarray(0, seaSide).sort();
    across.set(INLAND, seaSide);
    let k = off.length - 2;
    for (let j = COLS - 1; j >= 0; j--) {
      const d = across[j], i = at + j;
      let ground = -10, shore = 2000;
      if (d < 0 && !open) {
        shore = r.line - d;
        if (d >= off[0]) {
          while (k > 0 && d < off[k]) k--;
          ground = r.g[k] + (r.g[k + 1] - r.g[k]) * ((d - off[k]) / (off[k + 1] - off[k]));
        }
        // on the far flats of a city or a valley there is no beach to draw
        if (r.sea < 0.02) { ground = d >= off[0] ? Math.max(ground, 0.2) : -10; shore = d >= off[0] ? -100 : 2000; }
      }
      position.setXYZ(i, x + d, ground, z);
      aShore.setX(i, shore);
      aSea.setX(i, r.sea);
    }
  }

  buildChunk(k) {
    const m = this.mesh(new Float32Array(ROWS * COLS * 3), this.index);
    for (let i = 0; i < ROWS; i++) this.writeRow(m, i * COLS, k * CHUNK + i * ROW, -i * ROW, false);
    return m;
  }

  drop(mesh) {
    this.group.remove(mesh);
    mesh.geometry.dispose();
  }

  // Forget the built shoreline (called by itself when the region or scenery changes).
  reset() {
    for (const m of this.chunks.values()) this.drop(m);
    this.chunks.clear();
    this.rows.clear();
    this.farKey = '';
  }

  // Rocks that may stand in the water: x world metres, s distance along the road, r radius.
  setRocks(key, list) {
    this.rocks.set(key, list.filter((o) => this.groundAt(o.s, o.x - roadX(o.s)) < 0.25));
    this.rocksDirty = true;
  }

  dropRocks(key) {
    if (this.rocks.delete(key)) this.rocksDirty = true;
  }

  clearRocks() {
    this.rocks.clear();
    this.rocksDirty = true;
  }

  writeRocks() {
    const a = this.rockData.array;
    let n = 0;
    for (const list of this.rocks.values()) {
      for (const o of list) {
        if (n >= ROCKS) break;
        a.set([o.x, o.s, o.r, this.row(Math.round(o.s / ROW) * ROW).line - (o.x - roadX(o.s))], n * 4);
        n++;
      }
    }
    this.rockData.needsUpdate = true;
    this.rockGeo.instanceCount = n;
    this.rockMesh.visible = n > 0;
    this.rocksDirty = false;
  }

  setEnvironment(texture) {
    this.uniforms.uwEnv.value = texture;
    this.uniforms.uwEnvOn.value = texture?.isCubeTexture || texture?.isPMREMTexture ? 1 : 0;
  }

  // state: { s, origin, camera, region, sunDir, sunColor (light colour x intensity), fog (THREE.Fog),
  //          weather ({ wind, storm, rain, cloud, haze }), ambient?, glitter? }
  update(dt, { s, origin, camera, region, sunDir, sunColor, fog, weather = {}, ambient, glitter }) {
    const u = this.uniforms, sea = SEAS[region] || SEAS.usa;
    const where = `${region}/${place.scene}`;
    if (where !== this.where) {
      this.where = where;
      this.region = region;
      this.reset();
      u.uwDeep.value.setRGB(...sea.deep);
      u.uwMid.value.setRGB(...sea.mid);
      u.uwShallow.value.setRGB(...sea.shallow);
      u.uwPatch.value.setRGB(...sea.patch);
      u.uwLand.value.setRGB(...(LAND[region] || LAND.usa));
      u.uwShallowWidth.value = sea.shallowWidth;
      u.uwPatchAmount.value = sea.patchAmount;
      u.uwClarity.value = sea.clarity;
    }

    /* the state of the sea follows the wind, but more slowly */
    const storm = weather.storm || 0, rain = weather.rain || 0;
    const wind = Math.min(1, weather.wind ?? 0.18 + 0.6 * storm + 0.2 * rain);
    const target = Math.min(1, wind * 0.85 + storm * 0.3);
    if (!this.sea || dt > 1) this.sea = { wind: target, storm };
    this.sea.wind += (target - this.sea.wind) * (1 - Math.exp(-dt * 0.25));
    this.sea.storm += (storm - this.sea.storm) * (1 - Math.exp(-dt * 0.25));
    const w = this.sea.wind, st = this.sea.storm;

    const surfHeight = sea.surf * (0.55 + 1.15 * w);
    u.uwSurf.value.set(sea.spacing, surfHeight, sea.zone * (0.75 + 0.6 * w), sea.runup * (0.62 + 0.85 * w));
    this.surfT = (this.surfT + dt / (sea.period * (1 - 0.14 * w))) % 64;
    u.uwSurfT.value = this.surfT;
    u.uwFoamAmount.value = sea.foam * (0.8 + 0.5 * w);
    u.uwWhitecap.value = THREE.MathUtils.smoothstep(w, 0.42, 0.95) + st * 0.15;
    u.uwRain.value = rain;
    u.uwRough.value = 0.0006 + 0.004 * w;

    // swell
    const height = sea.swell * (0.3 + 1.5 * w + 0.5 * st);
    for (let i = 0; i < SWELLS.length; i++) {
      const [len, angle, share] = SWELLS[i], n = WRAP / (len * sea.swellLength);
      const kx = (Math.round(n * Math.cos(angle)) * TAU) / WRAP, ks = (Math.round(n * Math.sin(angle)) * TAU) / WRAP;
      this.phase[i] = (this.phase[i] + Math.sqrt(9.81 * Math.hypot(kx, ks)) * dt) % TAU;
      u.uwSwell.value[i].set(kx, ks, this.phase[i], height * share);
    }

    // wind waves: five tiles of the wave texture at incommensurate sizes, each running at its own speed
    const variance = 0.015 + 0.045 * w * w + 0.016 * w;
    for (let i = 0; i < OCTAVES.length; i++) {
      const [len, angle, share] = OCTAVES[i], n = WRAP / len;
      const a = Math.round(n * Math.cos(angle)), b = Math.round(n * Math.sin(angle));
      u.uwOct.value[i].set(a / WRAP, b / WRAP, Math.sqrt(variance * share), 0);
      const tile = WRAP / Math.hypot(a, b), speed = Math.sqrt((9.81 * tile) / 5 / TAU) * 0.8;
      const off = u.uwOctOff.value[i];
      off.set((off.x + (speed * dt) / tile) % 1, (off.y + (dt * 0.003 * (i + 1)) % 1) % 1);
    }
    this.drift.set((this.drift.x + dt * 0.012 * (0.5 + w)) % 1, (this.drift.y + dt * 0.0047) % 1);

    u.uwTime.value = (u.uwTime.value + dt) % 3600;
    u.uwOrigin.value = ((origin % WRAP) + WRAP) % WRAP;
    u.uwOriginFull.value = origin;

    /* light and air */
    if (sunDir) u.uwSunDir.value.copy(sunDir);
    if (sunColor) u.uwSunCol.value.copy(sunColor);
    if (fog) {
      u.uwFogColor.value.copy(fog.color);
      u.uwFogRange.value.set(fog.near, fog.far);
    }
    u.uwAmbient.value.copy(ambient || u.uwFogColor.value).multiplyScalar(ambient ? 1 : 0.85);
    u.uwZenith.value.copy(u.uwFogColor.value).multiply(tmp.setRGB(0.42, 0.55, 0.85));
    u.uwGlitter.value = glitter ?? Math.max(0, 1 - (weather.cloud || 0)) ** 2 * (1 - (weather.haze || 0) * 0.8);

    /* shoreline pieces around the car */
    const first = Math.floor((s - BEHIND) / CHUNK), last = Math.floor((s + AHEAD) / CHUNK);
    for (const [k, m] of this.chunks) {
      if (k < first || k > last) { this.drop(m); this.chunks.delete(k); }
    }
    let budget = this.chunks.size ? 1 : 99;
    const here = Math.floor(s / CHUNK);
    // nearest first
    for (let step = 0; step <= (last - first) * 2 + 1 && budget > 0; step++) {
      const k = here + (step & 1 ? (step + 1) >> 1 : -(step >> 1)); // here, here+1, here-1, ...
      if (k < first || k > last || this.chunks.has(k)) continue;
      this.chunks.set(k, this.buildChunk(k));
      budget--;
    }
    for (const [k, m] of this.chunks) m.position.z = -(k * CHUNK - origin);
    this.writeFar(first, last, origin);
    for (const key of this.rows.keys()) if (key < (first - 2) * CHUNK) this.rows.delete(key);

    if (this.rocksDirty) this.writeRocks();
    this.writeSpray(s, origin, camera, surfHeight);
  }

  // the open sea behind the first piece and ahead of the last one
  writeFar(first, last, origin) {
    let lo = first, hi = last;
    while (lo <= last && !this.chunks.has(lo)) lo++;
    while (hi >= lo && !this.chunks.has(hi)) hi--;
    const key = `${lo}/${hi}`;
    const base = lo * CHUNK;
    if (key !== this.farKey) {
      this.farKey = key;
      const n = FAR.length, start = lo * CHUNK, end = (hi + 1) * CHUNK;
      for (let i = 0; i < n; i++) {
        // two runs of rows: behind (furthest first) and ahead; the join is skipped in the index
        const back = start - FAR[n - 1 - i], ahead = end + FAR[i];
        this.writeRow(this.far, i * COLS, back, -(back - base), back !== start);
        this.writeRow(this.far, (n + i) * COLS, ahead, -(ahead - base), ahead !== end);
      }
      for (const a of Object.values(this.far.geometry.attributes)) a.needsUpdate = true;
    }
    this.far.position.z = -(base - origin);
  }

  writeSpray(s, origin, camera, surfHeight) {
    const u = this.uniforms, strength = THREE.MathUtils.smoothstep(surfHeight, 0.45, 1.25);
    let n = 0;
    if (strength > 0.01) {
      const { x: lambda, y: height, z: zone } = u.uwSurf.value;
      const R = this.sprayRnd, T = this.surfT, SPAN = 300;
      const sc = camera ? origin - camera.position.z : s;
      for (let i = 0; i < SPRAY; i++) {
        // puffs come in bursts that share a stretch of crest
        const g = (i - (i % BURST)) * 4, o = R[g] * SPAN + (R[i * 4] - 0.5) * 8;
        const at = Math.round((sc + 90 - o) / SPAN) * SPAN + o;
        const along = ((at % WRAP) + WRAP) % WRAP;
        const wob = wobble(along);
        const crest = Math.floor((zone * 0.95) / lambda + T + wob - R[g + 1] * 0.06);
        const sd = lambda * (crest + 0.5 - T - wob) - R[i * 4 + 2] * 1.8;
        const life = 1 - sd / zone; // 0 as it starts to break
        if (life < -0.02 || life > 0.75) continue;
        const row = this.row(Math.round(at / ROW) * ROW);
        if (row.sea < 0.5 || row.line <= -599) continue;
        const size = setSize(((crest % 64) + 64) % 64, along);
        const fade = strength * size * size * THREE.MathUtils.smoothstep(life, -0.02, 0.14) * (1 - THREE.MathUtils.smoothstep(life, 0.2, 0.75));
        if (fade < 0.02) continue;
        const rise = Math.sin(Math.PI * Math.min(1, Math.max(0, life) * 1.5)) * height;
        const d = row.line - sd;
        const up = R[i * 4 + 3] ** 1.25;
        const out = this.sprayData.array, j = n * 4;
        out[j] = roadX(at) + d + (R[i * 4 + 1] - 0.5) * 2.4;
        out[j + 1] = height * 0.35 + rise * (0.1 + up * 2.3);
        out[j + 2] = -(at - origin);
        out[j + 3] = 0.2 + height * (0.18 + R[i * 4 + 1] * 0.45) * (1.3 - up * 0.7) + life * 0.5;
        this.sprayFade.array[n] = Math.min(1, fade) * 0.34 * (1 - up * 0.55);
        n++;
      }
    }
    this.sprayGeo.instanceCount = n;
    this.sprayMesh.visible = n > 0;
    if (n) { this.sprayData.needsUpdate = true; this.sprayFade.needsUpdate = true; }
  }

  dispose() {
    this.reset();
    this.drop(this.far);
    this.rockGeo.dispose();
    this.sprayGeo.dispose();
    this.material.dispose();
    this.rockMesh.material.dispose();
    this.sprayMesh.material.dispose();
    this.uniforms.uwWaves.value.dispose();
    this.uniforms.uwFoam.value.dispose();
  }
}

const tmp = new THREE.Color();
// the same two functions as in the shader, for placing spray on the crests
const cycles = (n) => (n * TAU) / WRAP;
const wobble = (a) => 0.2 * Math.sin(a * cycles(29)) + 0.12 * Math.sin(a * cycles(77) + 2) + 0.06 * Math.sin(a * cycles(181) + 4);
const setSize = (i, a) => 0.72 + 0.28 * Math.sin(i * 2.35619449 + a * cycles(17)) * (0.8 + 0.2 * Math.sin(a * cycles(63)));

export const createWater = (options) => new Water(options);
