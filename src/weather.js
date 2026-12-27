// Weather: the catalogue of skies and airs, how they follow each other in every region, the falling rain,
// snow and sand, and the wet / snow-covered look of surfaces.
import * as THREE from 'three';
import { place } from './regions.js';
import { quality } from './perf.js';

// cloud 0 clear .. 1 overcast; near/far are fog distances in metres; the rest are strengths 0..1.
const BASE = {
  cloud: 0, storm: 0, haze: 0, rain: 0, snow: 0, wet: 0, cover: 0, near: 260, far: 1400,
  sand: 0, wind: 0.15, aurora: 0, stars: 0.5, rainbow: 0, leaves: 0, petals: 0, sunBehind: 0, mist: 0,
};
const W = (key, name, icon, values) => ({ key, name, icon, ...BASE, ...values });

// The first six keep their positions; `time: 'night'` entries only make sense after dark.
export const WEATHERS = [
  W('clear', 'Trời quang', '☀️', { stars: 0.6 }),
  W('overcast', 'U ám', '☁️', { cloud: 1, haze: 0.2, near: 140, far: 1000, wind: 0.25, stars: 0 }),
  W('rain', 'Mưa', '🌧️', { cloud: 1, rain: 0.55, wet: 1, haze: 0.4, near: 60, far: 700, wind: 0.35, stars: 0 }),
  W('storm', 'Mưa giông', '⛈️', { cloud: 1, storm: 1, rain: 0.82, wet: 1, haze: 0.55, near: 30, far: 500, wind: 0.85, leaves: 0.2, stars: 0 }),
  W('snow', 'Tuyết rơi', '❄️', { cloud: 0.92, snow: 0.6, cover: 1, haze: 0.45, near: 50, far: 620, wind: 0.2, stars: 0 }),
  W('fog', 'Sương mù', '🌫️', { cloud: 0.55, wet: 0.35, haze: 1, near: 6, far: 260, wind: 0.02, mist: 0.7, stars: 0 }),
  W('partly', 'Mây rải rác', '⛅', { cloud: 0.32, wind: 0.25, stars: 0.4 }),
  W('broken', 'Nhiều mây', '🌥️', { cloud: 0.65, haze: 0.08, near: 210, far: 1300, wind: 0.3, stars: 0.15 }),
  W('drizzle', 'Mưa phùn', '🌦️', { cloud: 0.8, rain: 0.09, wet: 0.55, haze: 0.3, near: 90, far: 820, wind: 0.08, mist: 0.2, stars: 0 }),
  W('downpour', 'Mưa như trút', '☔', { cloud: 1, storm: 0.4, rain: 1, wet: 1, haze: 0.75, near: 12, far: 300, wind: 0.5, stars: 0 }),
  W('rainbow', 'Cầu vồng sau mưa', '🌈', { cloud: 0.3, rain: 0.03, wet: 0.85, haze: 0.06, near: 230, far: 1350, wind: 0.2, rainbow: 1, sunBehind: 1, stars: 0 }),
  W('lightsnow', 'Tuyết nhẹ', '🌨️', { cloud: 0.7, snow: 0.2, cover: 0.45, haze: 0.2, near: 110, far: 900, wind: 0.12, stars: 0 }),
  W('blizzard', 'Bão tuyết', '🌬️', { cloud: 1, storm: 0.3, snow: 1, cover: 1, haze: 0.92, near: 4, far: 150, wind: 1, stars: 0 }),
  W('frost', 'Nắng trên tuyết', '⛄', { cloud: 0.12, cover: 0.95, wet: 0.12, near: 260, far: 1400, wind: 0.12, stars: 0.7 }),
  W('mist', 'Sương sớm', '🌁', { cloud: 0.16, wet: 0.22, haze: 0.42, near: 22, far: 560, wind: 0.04, mist: 1, stars: 0.15 }),
  W('sandstorm', 'Bão cát', '🏜️', { cloud: 0.3, sand: 1, haze: 0.85, near: 8, far: 230, wind: 0.95, stars: 0 }),
  W('autumn', 'Gió thu lá bay', '🍂', { cloud: 0.35, haze: 0.06, near: 210, far: 1250, wind: 0.75, leaves: 1, stars: 0.3 }),
  W('blossom', 'Gió hoa anh đào', '🌸', { cloud: 0.18, wind: 0.5, petals: 1, near: 240, far: 1300, stars: 0.4 }),
  W('aurora', 'Đêm cực quang', '🌌', { time: 'night', aurora: 1, stars: 0.85, wind: 0.08, near: 280, far: 1500 }),
  W('starry', 'Đêm đầy sao', '🌠', { time: 'night', stars: 1, wind: 0.07, near: 300, far: 1600 }),
  // mild spring day: gentle sunshine through a soft haze, a few white clouds, no rain
  W('spring', 'Xuân dịu mát', '🍃', { cloud: 0.22, haze: 0.12, near: 190, far: 1200, wind: 0.22, mist: 0.16, stars: 0.35 }),
];
const INDEX = Object.fromEntries(WEATHERS.map((w, i) => [w.key, i]));

// How likely each weather is in each region when it changes by itself (missing = never there).
export const CLIMATE = {
  usa: {
    clear: 5, partly: 4, broken: 1.5, overcast: 1, drizzle: 0.4, rain: 1.2, downpour: 0.7, storm: 1, rainbow: 0.8,
    fog: 0.7, mist: 0.8, sandstorm: 1.2, autumn: 1, blossom: 0.2, starry: 1.6, spring: 1.2,
  },
  europe: {
    clear: 3, partly: 3.5, broken: 2.5, overcast: 2.5, drizzle: 1.8, rain: 1.8, downpour: 0.6, storm: 0.8, rainbow: 1,
    fog: 1.1, mist: 1.4, autumn: 2, blossom: 0.7, lightsnow: 0.8, snow: 0.8, blizzard: 0.2, frost: 0.6, starry: 1.2, spring: 2.5,
  },
  japan: {
    clear: 3.5, partly: 3, broken: 1.5, overcast: 1.5, drizzle: 1.6, rain: 2.2, downpour: 1.2, storm: 0.9, rainbow: 0.9,
    fog: 0.7, mist: 1.4, autumn: 1.2, blossom: 3, lightsnow: 0.6, snow: 0.6, blizzard: 0.1, frost: 0.3, starry: 1, spring: 2.5,
  },
  iceland: {
    clear: 1.5, partly: 2, broken: 2, overcast: 2.5, drizzle: 2, rain: 1.5, downpour: 0.3, storm: 0.4, rainbow: 1.6,
    fog: 1.6, mist: 1, lightsnow: 2.2, snow: 2.2, blizzard: 1.1, frost: 1.5, aurora: 4.5, starry: 1.5, spring: 0.8,
  },
};

// how fast each value moves toward its target, per second
const RATES = {
  cloud: 0.4, storm: 0.45, haze: 0.4, rain: 0.35, snow: 0.35, near: 0.45, far: 0.45, sand: 0.35, wind: 0.5,
  aurora: 0.3, stars: 0.4, rainbow: 0.25, leaves: 0.4, petals: 0.4, sunBehind: 0.45, mist: 0.3,
};
const KEYS = Object.keys(BASE);
const clamp01 = (v) => Math.min(1, Math.max(0, v));
const smooth = (a, b, v) => { const t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t); };

/* ---------- surfaces ---------- */
const surface = {
  uSnow: { value: 0 }, uWet: { value: 0 }, uRain: { value: 0 }, uSandDust: { value: 0 }, uWxTime: { value: 0 },
};

// Noise repeats every 1500 m along the road, which is how far the world origin jumps, so nothing flickers.
const WX_PARS = /* glsl */`
  uniform float uSnow, uWet, uRain, uSandDust, uWxTime;
  float wxHash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float wxNoise(vec2 p, float period){
    vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
    float y0 = mod(i.y, period), y1 = mod(i.y + 1., period);
    return mix(mix(wxHash(vec2(i.x, y0)), wxHash(vec2(i.x + 1., y0)), f.x),
      mix(wxHash(vec2(i.x, y1)), wxHash(vec2(i.x + 1., y1)), f.x), f.y);
  }
`;

// one layer of rings spreading from drops that land in a grid of cells; returns the slope of the water
const WX_RIPPLE = /* glsl */`
  vec2 wxRipple(vec2 p, float scale, float seed){
    vec2 g = p * scale + seed, id = floor(g), f = fract(g) - .5;
    float h = wxHash(id + seed);
    float clock = uWxTime * (1.3 + h * .7) + h * 9.;
    float life = fract(clock), cycle = mod(floor(clock), 61.);
    vec2 c = (vec2(wxHash(id + cycle * 1.7), wxHash(id.yx + cycle * 2.3)) - .5) * .36;
    vec2 d = f - c;
    float r = length(d), band = (r - life * .32) * 42.;
    float amp = (1. - life) * (1. - life) * exp(-band * band * .16) * step(wxHash(id * 1.31 + seed), uRain * 1.4);
    return d / max(r, 1e-4) * sin(band) * amp;
  }
`;

const WX_ROAD = /* glsl */`
  {
    vec3 wxN = inverseTransformDirection(normal, viewMatrix);
    float wxUp = smoothstep(.2, .85, wxN.y);
    vec2 wxR = vec2(vMapUv.x * 14., vMapUv.y * 20.); // metres across and along the road
    // wheel tracks
    float wxTrack = 0.;
    // two tracks in each of the four 3.5 m lanes
    float wxLane = clamp(floor(wxR.x / 3.5), 0., 3.) * 3.5 + 1.75;
    wxTrack = 1. - smoothstep(.25, .6, abs(abs(wxR.x - wxLane) - .85));
    if (uSandDust > .01) {
      float drift = smoothstep(.35, .8, wxNoise(wxR * vec2(.5, .07), 1e6) * .7 + wxNoise(wxR * vec2(2.5, 1.1), 1e6) * .3);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.36, .22, .11), uSandDust * drift * (1. - .7 * wxTrack) * .8 * wxUp);
    }
    if (uWet > .01) {
      float big = wxNoise(wxR * vec2(.5, .065), 1e6), fine = wxNoise(wxR * vec2(2.3, .6), 1e6);
      // drying starts on the high spots and under the tyres, water lingers in the hollows
      float wet = clamp(uWet * 1.9 - (big * .5 + fine * .3 + wxTrack * .12) * (1. - uWet) * 2.2, 0., 1.) * wxUp;
      float puddle = smoothstep(.5, .74, big * .7 + fine * .3 + wxTrack * .07) * smoothstep(.45, .95, uWet) * wxUp;
      diffuseColor.rgb *= mix(1., .46, wet) * mix(1., .7, puddle);
      roughnessFactor = mix(roughnessFactor, mix(.2 + fine * .14, .06, puddle), wet);
      normal = normalize(mix(normal, nonPerturbedNormal, puddle * .96 + wet * .35 * (1. - puddle)));
      float fade = (1. - smoothstep(16., 42., length(vViewPosition))) * wet;
      if (uRain > .01 && fade > .01) {
        vec2 slope = wxRipple(wxR, 2.6, 0.) + wxRipple(wxR, 3.7, 17.3) + wxRipple(wxR, 1.9, 41.7);
        vec3 tilt = vec3(slope.x, 0., -slope.y) * fade * (.08 + .09 * puddle);
        normal = normalize(normal + (viewMatrix * vec4(tilt, 0.)).xyz);
      }
    }
    if (uSnow > .001) {
      float patchy = wxNoise(vMapUv * vec2(9., 14.), 1e6) * .65 + wxNoise(vMapUv * vec2(37., 55.), 1e6) * .35;
      // the tracks wander, widen and fill in, the way real traffic leaves them
      float wob = (wxNoise(vec2(wxR.y * .11, 1.), 1e6) - .5) * .022 + (wxNoise(vec2(wxR.y * .9, 5.), 1e6) - .5) * .009;
      float tx = abs(abs(vMapUv.x + wob - .5) - .25);
      float crumbs = wxNoise(wxR * vec2(6., 2.4), 1e6);
      float rut = (1. - smoothstep(.035, .12, tx + (crumbs - .5) * .07)) * (.5 + .5 * smoothstep(.2, .7, wxNoise(wxR * vec2(.3, .06), 1e6)));
      wxTrack = rut;
      float snow = uSnow * wxUp * clamp(.28 + patchy * 1.15 - rut * .8, 0., .94);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.72, .76, .83) * (.85 + patchy * .2), snow);
      // packed slush in the tracks stays dark and shiny
      diffuseColor.rgb *= 1. - .3 * uSnow * wxTrack * wxUp;
      roughnessFactor = mix(mix(roughnessFactor, .35, uSnow * wxTrack * .7), .82, snow);
      normal = normalize(mix(normal, nonPerturbedNormal, snow * .8));
    }
  }
`;

const WX_SURFACE = /* glsl */`
  if (uWet > .01 || uSnow > .001 || uSandDust > .01) {
    vec3 wxN = inverseTransformDirection(normal, viewMatrix);
    float wxUp = smoothstep(.2, .85, wxN.y);
    vec3 wxW = cameraPosition + (vec4(-vViewPosition, 0.) * viewMatrix).xyz;
    float n1 = wxNoise(wxW.xz * .2, 300.), n2 = wxNoise(wxW.xz * 1.6 + wxW.y * .7, 2400.);
    if (uWet > .01) {
      float wet = uWet * (.45 + .55 * wxUp);
      diffuseColor.rgb *= 1. - .4 * smoothstep(.2, .85, roughnessFactor) * wet;
      roughnessFactor = mix(roughnessFactor, roughnessFactor * .5, wet * (.4 + .6 * wxUp * smoothstep(.4, .75, n1)));
    }
    if (uSandDust > .01) {
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.4, .25, .13), uSandDust * wxUp * (.25 + .4 * n1));
    }
    if (uSnow > .001) {
      // patches first, on whatever faces the sky, then a full blanket
      float snow = smoothstep(0., .34, uSnow * 1.45 - (1. - (n1 * .62 + n2 * .38)) * .95)
        * smoothstep(.22, .72, wxN.y + (n2 - .5) * .5);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.76, .8, .87) * (.86 + n2 * .16 + n1 * .06), snow);
      roughnessFactor = mix(roughnessFactor, .84, snow);
      normal = normalize(mix(normal, nonPerturbedNormal, snow * .6));
    }
  }
`;

// Adds rain sheen, ripples, settled snow and blown sand to any lit material.
export function weatherize(material, isRoad = false) {
  if (Array.isArray(material)) return material.forEach((m) => weatherize(m));
  if (!material.isMeshStandardMaterial || material.userData.weathered) return;
  material.userData.weathered = true;
  const before = material.onBeforeCompile;
  const key = material.customProgramCacheKey();
  material.onBeforeCompile = (sh, renderer) => {
    before.call(material, sh, renderer);
    Object.assign(sh.uniforms, surface);
    sh.fragmentShader = WX_PARS + (isRoad ? WX_RIPPLE : '') + sh.fragmentShader.replace(
      '#include <lights_physical_fragment>',
      `${isRoad ? WX_ROAD : WX_SURFACE}\n#include <lights_physical_fragment>`,
    );
  };
  material.customProgramCacheKey = () => `${key}|weather2${isRoad ? '-road' : ''}`;
}

/* ---------- precipitation ---------- */
// Lamps that light up falling drops and flakes; effects.js moves them with the player's car.
export const precipLights = {
  uLampPos: { value: new THREE.Vector3() }, uLampDir: { value: new THREE.Vector3(0, -0.08, -1).normalize() },
  uLampI: { value: 0 }, uTailPos: { value: new THREE.Vector3() }, uTailI: { value: 0 },
};

const PRECIP_VS = /* glsl */`
  attribute vec4 seed;
  uniform vec3 uCentre, uBox, uDrift, uVel, uLampPos, uLampDir, uTailPos;
  uniform float uShutter, uWidth, uSwirl, uTime, uLampI, uTailI, uLow;
  uniform vec2 uRes;
  varying vec2 vShape; varying float vAlpha, vLen; varying vec3 vLit;
  void main(){
    float k = .8 + floor(seed.w * 5.) * .1;                    // five fall speeds
    vec3 s = seed.xyz; s.y = mix(s.y, s.y * s.y, uLow);
    vec3 p = s * uBox + uDrift * k;
    p.x += sin(uTime * (.7 + seed.w) + seed.y * 37.) * uSwirl + sin(uTime * .53 + seed.z * 11.) * uSwirl * .6;
    p.y += sin(uTime * (1.1 + seed.x) + seed.z * 23.) * uSwirl * .45;
    p.z += cos(uTime * (.9 + seed.z) + seed.x * 31.) * uSwirl;
    vec3 rel = mod(p - uCentre + uBox * .5, uBox) - uBox * .5;
    vec3 head = uCentre + rel;
    // the streak is the path covered while the shutter is open
    vec3 tail = head - uVel * k * uShutter * (.55 + fract(seed.w * 7.31) * .9);
    vec4 hv = viewMatrix * vec4(head, 1.), tv = viewMatrix * vec4(tail, 1.);
    if (hv.z > -.5) { gl_Position = vec4(2., 2., 2., 1.); return; }
    if (tv.z > -.4) tv.xyz = mix(hv.xyz, tv.xyz, (-.4 - hv.z) / (tv.z - hv.z));
    vec4 hc = projectionMatrix * hv, tc = projectionMatrix * tv;
    vec2 along = (hc.xy / hc.w - tc.xy / tc.w) * uRes * .5;
    float len = length(along);
    along = len > .001 ? along / len : vec2(0., 1.);
    float dist = -hv.z;
    float px = uWidth * (.55 + .9 * fract(seed.w * 3.17)) * projectionMatrix[1][1] * uRes.y * .5 / dist;
    float width = clamp(px, 1.15, 14.);
    vec4 c = position.y > .5 ? hc : tc;
    vec2 off = vec2(-along.y, along.x) * position.x * width * .5 + along * (position.y * 2. - 1.) * width * .5;
    c.xy += off / (uRes * .5) * c.w;
    gl_Position = c;
    vShape = position.xy;
    vLen = len / width;
    vec3 a = abs(rel) / uBox;
    vAlpha = clamp(px / 1.15, .55, 1.) * smoothstep(.7, 2.8, dist) * (1. - smoothstep(.38, .5, max(a.x, max(a.y, a.z))))
      * (1. - .6 * smoothstep(6., 16., px));
    vec3 d = head - uLampPos; float dl = max(length(d), .001);
    float beam = smoothstep(.9, .985, dot(d / dl, uLampDir)) * uLampI / (1. + dl * dl * .012);
    vec3 t = head - uTailPos;
    vLit = vec3(1., .92, .78) * beam + vec3(1., .07, .02) * uTailI / (1. + dot(t, t) * 1.4);
  }
`;
const PRECIP_FS = /* glsl */`
  uniform vec3 uColor; uniform float uOpacity, uSoft, uTaper, uFlash;
  varying vec2 vShape; varying float vAlpha, vLen; varying vec3 vLit;
  void main(){
    vec2 q = vec2(vShape.x * .5, (vShape.y - .5) * (vLen + 1.));
    float d = length(vec2(q.x, max(abs(q.y) - vLen * .5, 0.))) * 2.;
    float a = 1. - smoothstep(uSoft, 1., d);
    // a drop smears into a faint tail that brightens toward where it is now
    a *= mix(1., smoothstep(-.05, .75, vShape.y) * (1. - .3 * smoothstep(.85, 1., vShape.y)), uTaper);
    a *= uOpacity * vAlpha / (1. + vLen * .012 * uTaper);
    float lit = dot(vLit, vec3(.4));
    vec3 c = uColor + vLit * 1.3 + uFlash * vec3(.9, 1.05, 1.5);
    a *= 1. + min(lit, 1.6);
    if (a < .004) discard;
    gl_FragColor = vec4(c, min(a, .95));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

const scratch = new THREE.Vector3();
const PLAIN_AIR = new THREE.Color(0.5, 0.55, 0.62);

function makePrecip(scene, count, { box, ahead, soft, taper, low = 0, order = 20 }) {
  const geo = new THREE.InstancedBufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, -1, 1, 0, 1, 1, 0], 3));
  geo.setIndex([0, 1, 2, 2, 1, 3]);
  const seeds = new Float32Array(count * 4);
  for (let i = 0; i < seeds.length; i++) seeds[i] = Math.random();
  geo.setAttribute('seed', new THREE.InstancedBufferAttribute(seeds, 4));
  geo.instanceCount = 0;
  const u = {
    uCentre: { value: new THREE.Vector3() }, uBox: { value: new THREE.Vector3(...box) }, uDrift: { value: new THREE.Vector3() },
    uVel: { value: new THREE.Vector3(0, -8, 0) }, uShutter: { value: 1 / 60 }, uWidth: { value: 0.01 }, uSwirl: { value: 0 },
    uTime: { value: 0 }, uRes: { value: new THREE.Vector2(1280, 720) }, uColor: { value: new THREE.Color() },
    uOpacity: { value: 0 }, uSoft: { value: soft }, uTaper: { value: taper }, uFlash: { value: 0 }, uLow: { value: low },
    ...precipLights,
  };
  const mat = new THREE.ShaderMaterial({
    uniforms: u, vertexShader: PRECIP_VS, fragmentShader: PRECIP_FS, transparent: true, depthWrite: false,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = order;
  mesh.visible = false;
  mesh.onBeforeRender = (renderer, _scene, camera) => {
    // the pixels being drawn into: the scene's buffer may be smaller than the canvas (perf.js)
    const target = renderer.getRenderTarget();
    if (target) u.uRes.value.set(target.width, target.height);
    else renderer.getDrawingBufferSize(u.uRes.value);
    camera.getWorldDirection(scratch);
    u.uCentre.value.copy(camera.position).addScaledVector(scratch, ahead);
  };
  scene.add(mesh);
  const vel = new THREE.Vector3();
  return {
    mesh, u,
    // amount 0..1 of the pool; wind/fall in m/s; camSpeed stretches the streaks
    set(dt, t, amount, vx, vy, vz, camSpeed) {
      const n = Math.floor(count * clamp01(amount) * quality.particles); // fewer on a struggling machine
      mesh.visible = n > 0;
      geo.instanceCount = n;
      if (!n) return;
      vel.set(vx, vy, vz);
      const d = u.uDrift.value, b = u.uBox.value;
      d.addScaledVector(vel, dt);
      // wrapped at ten boxes, so each of the five speeds stays continuous
      d.set(d.x % (b.x * 10), d.y % (b.y * 10), d.z % (b.z * 10));
      u.uVel.value.set(vx, vy, vz + camSpeed);
      u.uTime.value = t % 3600;
    },
  };
}

// Distant sheets of falling water (or driven snow) that give a downpour its depth.
function makeVeil(scene) {
  const u = {
    uColor: { value: new THREE.Color() }, uOpacity: { value: 0 }, uTime: { value: 0 }, uFall: { value: 0 },
    uSlant: { value: 0 }, uSnowy: { value: 0 },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false, side: THREE.BackSide,
    vertexShader: `varying vec2 vUv; varying float vY; void main(){ vUv = uv; vY = position.y;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: `uniform vec3 uColor; uniform float uOpacity, uTime, uFall, uSlant, uSnowy; varying vec2 vUv; varying float vY;
      float h(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float vn(vec2 p, float wrap){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
        float x0 = mod(i.x, wrap), x1 = mod(i.x + 1., wrap);
        return mix(mix(h(vec2(x0, i.y)), h(vec2(x1, i.y)), f.x), mix(h(vec2(x0, i.y + 1.)), h(vec2(x1, i.y + 1.)), f.x), f.y); }
      void main(){
        float u = vUv.x + vY * uSlant * .002;
        float gusts = vn(vec2(u * 24. - uTime * .25 * (1. + uSnowy * 3.), vY * .06 + uTime * .12), 24.);
        float fine = vn(vec2(u * mix(900., 260., uSnowy), vY * mix(.5, 1.3, uSnowy) + uFall), mix(900., 260., uSnowy));
        float a = uOpacity * (smoothstep(.3, .85, gusts) * .65 + .35) * (.45 + 1.1 * smoothstep(.45, .9, fine));
        a *= smoothstep(-9., 3., vY) * (1. - smoothstep(8., 30., vY));
        gl_FragColor = vec4(uColor, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(48, 48, 44, 64, 1, true).translate(0, 12, 0), mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 18;
  mesh.visible = false;
  mesh.onBeforeRender = (_r, _s, camera) => {
    mesh.position.set(camera.position.x, camera.position.y - 3, camera.position.z);
    mesh.updateMatrixWorld();
  };
  scene.add(mesh);
  return { mesh, u };
}

/* ---------- the weather itself ---------- */
export class Weather {
  constructor(scene) {
    this.scene = scene;
    this.mode = 0; // 0 = changes by itself, else index into WEATHERS + 1
    this.current = 0;
    this.timer = 0;
    this.duration = 80;
    this.strike = 3;
    this.flash = 0;
    this.thunder = null;
    this.blend = Object.fromEntries(KEYS.map((k) => [k, WEATHERS[0][k]]));
    this.state = { ...this.blend, key: 'clear' };

    this.rain = makePrecip(scene, 5200, { box: [30, 20, 34], ahead: 13, soft: 0.25, taper: 1 });
    this.rainFar = makePrecip(scene, 7000, { box: [84, 34, 84], ahead: 40, soft: 0.2, taper: 1, order: 19 });
    this.snow = makePrecip(scene, 10000, { box: [34, 18, 36], ahead: 14, soft: 0.15, taper: 0 });
    this.snowFar = makePrecip(scene, 9000, { box: [96, 34, 96], ahead: 42, soft: 0.2, taper: 0, order: 19 });
    this.grit = makePrecip(scene, 6000, { box: [36, 9, 40], ahead: 14, soft: 0.3, taper: 0.5, low: 1 });
    this.veil = makeVeil(scene);
  }

  // Index into WEATHERS, or null to let it change by itself.
  choose(index, instant = false) {
    this.mode = index === null ? 0 : index + 1;
    if (index !== null) this.current = index;
    this.timer = 0;
    if (instant) {
      for (const k of KEYS) this.blend[k] = WEATHERS[this.current][k];
      Object.assign(this.state, this.blend, { key: WEATHERS[this.current].key });
    }
  }

  get label() {
    const w = WEATHERS[this.current];
    return this.mode ? w.name : `${w.name} (tự đổi)`;
  }

  get icon() { return WEATHERS[this.current].icon; }

  // 'night' when the chosen weather only makes sense after dark, else null.
  get time() { return WEATHERS[this.current].time || null; }

  // climate: a destination's own odds by weather key, which stand in for the region table
  pick(regionId, night) {
    const climate = this.climate || CLIMATE[regionId] || CLIMATE.europe;
    const last = WEATHERS[this.current];
    const rained = last.rain > 0.1, snowed = last.snow > 0.1, day = night < 0.45;
    const odds = WEATHERS.map((w, i) => {
      let v = climate[w.key] || 0;
      if (i === this.current) return 0;
      if (w.time === 'night') v *= night > 0.65 ? 3 : 0;
      if (w.key === 'rainbow') v = day ? v * (rained ? 6 : 0.4) : 0;
      if (w.key === 'frost') v *= snowed ? 4 : 1;
      if (w.key === 'mist') v *= night > 0.02 && night < 0.2 ? 3 : 1;
      // dust storms belong to the canyon
      if (w.key === 'sandstorm' && !this.climate) v *= place.scene === 2 ? 2 : place.scene < 0 ? 0.7 : 0;
      return v;
    });
    let roll = Math.random() * odds.reduce((a, b) => a + b, 0);
    const found = odds.findIndex((v) => (roll -= v) < 0);
    return found < 0 ? INDEX.clear : found;
  }

  // Returns true when the automatic weather moved on.
  update(dt, t, camera, speed, regionId, night = 0) {
    let changed = false;
    if (!this.mode) {
      this.timer += dt;
      const w = WEATHERS[this.current];
      const climate = this.climate || CLIMATE[regionId];
      const misplaced = (climate && !climate[w.key]) || (w.time === 'night' && night < 0.35)
        || (w.key === 'sandstorm' && !this.climate && (place.scene === 0 || place.scene === 1));
      if (this.timer > this.duration || misplaced) {
        const next = this.pick(regionId, night);
        this.current = next;
        this.timer = 0;
        this.duration = 65 + Math.random() * 55;
        changed = true;
      }
    }

    const target = WEATHERS[this.current], b = this.blend, s = this.state;
    const ease = (rate) => 1 - Math.exp(-dt * rate);
    for (const k in RATES) b[k] += (target[k] - b[k]) * ease(RATES[k]);
    // ground soaks quickly, dries slowly; snow takes a while to settle and to melt
    b.wet += (target.wet - b.wet) * ease(target.wet > b.wet ? 0.3 : 0.07);
    b.cover += (target.cover - b.cover) * ease(target.cover > b.cover ? 0.18 : 0.14);

    Object.assign(s, b);
    s.key = target.key;
    const gust = Math.sin(t * 0.37) * Math.sin(t * 0.91 + 1.3) * 0.7 + Math.sin(t * 1.7 + Math.sin(t * 0.6) * 2) * 0.3;
    s.wind = clamp01(b.wind * (1 + gust * 0.4));
    const dark = smooth(0.5, 0.9, night);
    // Iceland's clear nights often carry a faint aurora of their own
    const faint = regionId === 'iceland' ? 0.35 * Math.max(0, 1 - b.cloud * 2.2) * (1 - b.haze) : 0;
    s.aurora = Math.max(b.aurora, faint) * dark;
    s.stars = b.stars * smooth(0.3, 0.92, night);
    const sunUp = 1 - smooth(0.35, 0.6, night);
    s.rainbow = b.rainbow * sunUp * (1 - smooth(0.12, 0.45, b.rain));
    s.sunBehind = b.sunBehind * sunUp;

    surface.uWet.value = s.wet;
    surface.uSnow.value = s.cover;
    surface.uRain.value = s.rain;
    surface.uSandDust.value = s.sand;
    surface.uWxTime.value = t % 600;

    // lightning: a double flicker, thunder following behind
    this.flash = Math.max(0, this.flash - dt * 4.5);
    if (s.storm > 0.6 && (this.strike -= dt) < 0) {
      this.strike = 5 + Math.random() * 11;
      this.flash = 1;
      setTimeout(() => { this.flash = Math.max(this.flash, 0.75); }, 130);
      setTimeout(() => this.thunder?.(), 300 + Math.random() * 1800);
    }

    this.precipitate(dt, t, speed, night, gust);
    return changed;
  }

  precipitate(dt, t, speed, night, gust) {
    const s = this.state, day = 1 - smooth(0.1, 0.95, night);
    // drops and flakes are lit by the sky around them, which the fog colour already carries
    const air = this.scene.fog ? this.scene.fog.color : PLAIN_AIR;
    const paint = (layer, mul, r, g, b, opacity) => {
      layer.u.uColor.value.setRGB(air.r * mul + r, air.g * mul + g, air.b * mul + b);
      layer.u.uOpacity.value = opacity;
      layer.u.uFlash.value = this.flash;
    };

    const rain = s.rain, heavy = smooth(0.55, 1, rain);
    const fall = 4.5 + 6.5 * Math.sqrt(rain) + s.storm * 1.5, side = (0.3 + s.wind * 4.5) * (1 + gust * 0.35);
    const amount = rain > 0.015 ? Math.pow(rain, 0.75) : 0;
    this.rain.set(dt, t, amount, side, -fall, 0, speed * 0.75);
    this.rain.u.uWidth.value = 0.0085 + rain * 0.007;
    this.rain.u.uShutter.value = 1 / 34;
    paint(this.rain, 1.6, 0.16 * day + 0.014, 0.175 * day + 0.017, 0.2 * day + 0.022, 0.34 + rain * 0.3);
    this.rainFar.set(dt, t, amount * (0.45 + 0.55 * heavy), side, -fall, 0, speed * 0.6);
    this.rainFar.u.uWidth.value = 0.014 + rain * 0.012;
    this.rainFar.u.uShutter.value = 1 / 16;
    paint(this.rainFar, 1.5, 0.11 * day + 0.008, 0.12 * day + 0.01, 0.14 * day + 0.014, 0.18 + rain * 0.18);

    const snow = s.snow > 0.015 ? Math.pow(s.snow, 0.8) : 0;
    const blow = 0.25 + s.wind * s.wind * 13 * (1 + gust * 0.3);
    const sink = -(0.85 + s.wind * 0.9);
    this.snow.set(dt, t, snow, blow, sink, 0, speed * 0.55);
    this.snow.u.uWidth.value = 0.032;
    this.snow.u.uShutter.value = 1 / 140;
    this.snow.u.uSwirl.value = 0.35 + s.wind * 0.5;
    paint(this.snow, 0.75, 0.42 * day + 0.035, 0.45 * day + 0.04, 0.5 * day + 0.055, 0.88);
    this.snowFar.set(dt, t, snow, blow, sink, 0, speed * 0.35);
    this.snowFar.u.uWidth.value = 0.06;
    this.snowFar.u.uShutter.value = 1 / 110;
    this.snowFar.u.uSwirl.value = 0.5 + s.wind * 0.8;
    paint(this.snowFar, 0.85, 0.3 * day + 0.02, 0.32 * day + 0.025, 0.36 * day + 0.035, 0.7);

    const sand = s.sand > 0.02 ? s.sand : 0;
    this.grit.set(dt, t, sand, (9 + s.wind * 10) * (1 + gust * 0.35), -0.25, 1.2, speed * 0.5);
    this.grit.u.uWidth.value = 0.013;
    this.grit.u.uShutter.value = 1 / 110; // short, or blown grains read as rain
    this.grit.u.uSwirl.value = 0.55;
    paint(this.grit, 0.15, 0.36 * day + 0.03, 0.22 * day + 0.022, 0.11 * day + 0.015, 0.45 * sand);

    // sheets further off: downpours and driven snow
    const sheets = heavy * 0.14, drift = smooth(0.55, 1, s.snow) * smooth(0.4, 1, s.wind) * 0.2;
    const v = this.veil;
    v.mesh.visible = sheets + drift > 0.004;
    if (v.mesh.visible) {
      const snowy = drift > sheets ? 1 : 0;
      v.u.uSnowy.value = snowy;
      v.u.uOpacity.value = Math.max(sheets, drift);
      v.u.uColor.value.copy(air).multiplyScalar(1.12).addScalar(snowy ? 0.12 * day + 0.01 : 0.035 * day + 0.004)
        .addScalar(this.flash * 0.3);
      v.u.uTime.value = t % 3600;
      v.u.uSlant.value = 6 + s.wind * 16;
      v.u.uFall.value = (v.u.uFall.value + dt * (snowy ? 3 : 9)) % 4096;
    }
  }
}
