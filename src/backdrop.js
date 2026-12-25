// Far scenery and things in the air: mountain ranges, distant landmarks, boats, gulls and sakura
// petals. Ranges ride along with the camera in x/z. Rain and snow live in weather.js, the aurora and
// other lights of the sky in celestial.js.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { uniforms as skyUniforms } from './sky.js';

const TAU = Math.PI * 2;
const DEG = Math.PI / 180;
const SUN_AZ = Math.atan2(-1, -0.5); // matches sky.js: front left, over the sea
const BASE = -8; // foot of distant land, just under the sea

const clamp01 = (x) => Math.min(1, Math.max(0, x));
const step = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const angle = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
const C = (hex) => new THREE.Color(hex);
const V = (x, y, z) => new THREE.Vector3(x, y, z);

function random(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ---------- noise ---------- */
const PERM = new Uint8Array(512);
{
  const r = random(7);
  const p = Array.from({ length: 256 }, (_, i) => i);
  for (let i = 255; i > 0; i--) { const j = (r() * (i + 1)) | 0; [p[i], p[j]] = [p[j], p[i]]; }
  for (let i = 0; i < 512; i++) PERM[i] = p[i & 255];
}
const GX = [1, -1, 1, -1, 1.4, -1.4, 0, 0], GY = [1, 1, -1, -1, 0, 0, 1.4, -1.4];
function noise(x, y) {
  const fx = Math.floor(x), fy = Math.floor(y), X = fx & 255, Y = fy & 255;
  x -= fx; y -= fy;
  const u = x * x * x * (x * (x * 6 - 15) + 10), v = y * y * y * (y * (y * 6 - 15) + 10);
  const d = (ix, iy, dx, dy) => { const h = PERM[PERM[ix] + iy] & 7; return GX[h] * dx + GY[h] * dy; };
  const a = d(X, Y, x, y), b = d(X + 1, Y, x - 1, y), c = d(X, Y + 1, x, y - 1), e = d(X + 1, Y + 1, x - 1, y - 1);
  return (a + (b - a) * u + (c - a + (a - b - c + e) * u) * v) * 0.8;
}
function fbm(x, y, octaves = 5) {
  let a = 0.5, sum = 0, total = 0;
  for (let i = 0; i < octaves; i++) {
    sum += a * noise(x, y); total += a;
    a *= 0.5; x = x * 2.03 + 11.7; y = y * 2.03 + 5.3;
  }
  return sum / total;
}
// sharp crested noise, roughly 0..1
function ridged(x, y, octaves = 6) {
  let a = 0.55, sum = 0, prev = 1;
  for (let i = 0; i < octaves; i++) {
    let n = 1 - Math.abs(noise(x, y));
    n *= n;
    sum += a * n * prev;
    prev = clamp01(n * 1.5);
    a *= 0.5; x = x * 2.07 + 3.1; y = y * 2.07 + 9.2;
  }
  return sum;
}

/* ---------- the noise the far land is painted with ---------- */
// One tiling picture, mipmapped, so that nothing far away ever shimmers and a pixel costs a few reads.
// r, a: two soft fractal noises; g: sharp crested noise (gullies and ribs); b: rounded tree crowns.
let noiseMap = null;
function noiseTexture() {
  if (noiseMap) return noiseMap;
  const N = 512, data = new Uint8Array(N * N * 4), rnd = random(99);
  // value noise that wraps: cells lattice points across the picture
  const lattice = (cells) => {
    const v = Float32Array.from({ length: cells * cells }, rnd), out = new Float32Array(N * N);
    const fade = (t) => t * t * (3 - 2 * t);
    for (let y = 0; y < N; y++) {
      const fy = (y * cells) / N, y0 = fy | 0, ty = fade(fy - y0), y1 = (y0 + 1) % cells;
      for (let x = 0; x < N; x++) {
        const fx = (x * cells) / N, x0 = fx | 0, tx = fade(fx - x0), x1 = (x0 + 1) % cells;
        const a = v[y0 * cells + x0], b = v[y0 * cells + x1], c = v[y1 * cells + x0], d = v[y1 * cells + x1];
        out[y * N + x] = a + (b - a) * tx + (c - a + (a - b - c + d) * tx) * ty;
      }
    }
    return out;
  };
  const sum = (cells, ridge) => {
    const out = new Float32Array(N * N), prev = new Float32Array(N * N).fill(1);
    for (let o = 0, amp = 0.5; o < cells.length; o++, amp *= 0.55) {
      const l = lattice(cells[o]);
      for (let i = 0; i < out.length; i++) {
        let n = l[i];
        if (ridge) {
          n = 1 - Math.abs(2 * n - 1);
          n *= n;
          out[i] += amp * n * (0.35 + 0.65 * prev[i]);
          prev[i] = n;
        } else out[i] += amp * n;
      }
    }
    // mean a half, spread enough to use the whole range
    let mean = 0, dev = 0;
    for (const v of out) mean += v;
    mean /= out.length;
    for (const v of out) dev += (v - mean) ** 2;
    dev = Math.sqrt(dev / out.length);
    for (let i = 0; i < out.length; i++) out[i] = clamp01(0.5 + ((out[i] - mean) / dev) * 0.2);
    return out;
  };
  const soft = sum([6, 12, 24, 48, 96, 192], false), other = sum([5, 11, 23, 47, 95], false), sharp = sum([8, 17, 35, 71, 143], true);
  // crowns: one dome in every 8 x 8 cell, pushed about, so that they crowd and overlap
  const C8 = 8, n = N / C8;
  const crown = Float32Array.from({ length: n * n * 4 }, rnd);
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const gx = (x / C8) | 0, gy = (y / C8) | 0;
      let best = 0;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const k = (((gy + dy + n) % n) * n + ((gx + dx + n) % n)) * 4;
          const px = (gx + dx + 0.15 + 0.7 * crown[k]) * C8, py = (gy + dy + 0.15 + 0.7 * crown[k + 1]) * C8;
          const r = 4.2 + 3 * crown[k + 2], d2 = ((x - px) ** 2 + (y - py) ** 2) / (r * r);
          if (d2 < 1) best = Math.max(best, Math.sqrt(1 - d2) * (0.62 + 0.38 * crown[k + 3]));
        }
      }
      const i = y * N + x;
      data[i * 4] = soft[i] * 255;
      data[i * 4 + 1] = sharp[i] * 255;
      data[i * 4 + 2] = best * 255;
      data[i * 4 + 3] = other[i] * 255;
    }
  }
  noiseMap = new THREE.DataTexture(data, N, N, THREE.RGBAFormat);
  noiseMap.wrapS = noiseMap.wrapT = THREE.RepeatWrapping;
  noiseMap.magFilter = THREE.LinearFilter;
  noiseMap.minFilter = THREE.LinearMipmapLinearFilter;
  noiseMap.generateMipmaps = true;
  noiseMap.anisotropy = 4;
  noiseMap.needsUpdate = true;
  return noiseMap;
}

/* ---------- shared shader code ---------- */
const HEAD = /* glsl */`
  uniform vec3 uSunDir, uSunCol, uAmb, uAir, fogSky[5];
  uniform float uNight, uGlow, uTime, uWet, uMurk, uFade, uCloudBase, uCloudAmt, uMistBank, uCover;
  float h21(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
  // the colour of the air low in this direction: the same harmonics the sky and the fog use (sky.js)
  vec3 airColour(vec3 dir){
    vec2 n = normalize(dir.xz + vec2(1e-5));
    float c = n.x, s = n.y;
    return uAir * max(1. + fogSky[0] + fogSky[1]*c + fogSky[2]*s + fogSky[3]*(c*c - s*s) + fogSky[4]*(2.*c*s), vec3(0.));
  }
  // Aerial perspective. Blue is scattered more than red, so dark land turns blue with distance while
  // bright snow warms a little; only a very long path is as pale as the horizon itself.
  vec3 aerial(vec3 c, vec3 view, float haze, vec3 tint){
    vec3 dir = normalize(view);
    float high = smoothstep(.03, .32, uSunDir.y);
    float blue = (1. - haze*haze) * (1. - smoothstep(.1, .6, uMurk)) * mix(.55, 1., high);
    vec3 air = airColour(dir) * tint * mix(vec3(1.), vec3(.74, .88, 1.1), blue * (.75 + .25*smoothstep(0., .2, dir.y)));
    // with a low sun the haze over land is gold towards the sun and turns mauve away from it, never khaki
    float away = 1. - pow(max(dot(normalize(dir.xz + vec2(1e-5)), normalize(uSunDir.xz + vec2(1e-5))), 0.), 6.);
    air *= mix(vec3(1.), vec3(.93, .85, 1.12), (1. - high) * (1. - uNight) * (.35 + .65*away) * (1. - smoothstep(.1, .5, uMurk)));
    vec3 through = pow(vec3(max(1. - haze, .001)), vec3(.86, 1., 1.24));
    return c * through + air * (1. - through);
  }
  // how hazy the air is here: the layer's own depth, thicker low in the valleys and in wet weather,
  // banks of mist lying on the low ground and cloud sitting on the tops (wisp: a soft noise, 0..1)
  float hazeAt(float layer, float valley, float y, float wisp){
    float h = 1. - (1. - (.02 + .8*layer)) * (1. - valley * .42 * exp(-max(y, 0.) / 48.));
    h += (1. - h) * uWet * .22;
    float bank = uMistBank * smoothstep(34., -12., y - 48. - (wisp - .5)*130.);
    return 1. - (1. - h) * (1. - .93*bank);
  }
  float cloudAt(float y, float wisp){
    return uCloudAmt * smoothstep(-55., 75., y - uCloudBase - (wisp - .5)*230.);
  }
  // thick weather swallows the farthest things first
  float murkAt(float dist){ return clamp(uMurk*(1.5 + .8*smoothstep(800., 2300., dist)), 0., 1.); }
  // A layer coming or going sinks into the haze first, so two scenes never show through each other.
  vec4 intoMurk(vec3 c, vec3 view){
    float m = murkAt(length(view));
    vec3 air = airColour(view);
    c = mix(c, air, 1. - uFade);
    return vec4(mix(c, air, m), smoothstep(0., .55, uFade) * (1. - smoothstep(.72, 1., m)));
  }
`;
const END = /* glsl */`
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
`;

/* ---------- mountains ---------- */
const MOUNTAIN_VS = /* glsl */`
  attribute vec3 data;
  attribute vec2 aux; // angle round the ring, 0..1; metres below the nearest crest as seen from the road
  varying vec3 vP, vN, vD, vView;
  varying vec2 vA;
  void main(){
    vP = position; vN = normal; vD = data; vA = aux;
    vec4 w = modelMatrix * vec4(position, 1.);
    vView = w.xyz - cameraPosition;
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;
const MOUNTAIN_FS = /* glsl */`
  ${HEAD}
  uniform sampler2D uNoise;
  uniform vec3 uRock, uRock2, uVeg, uSnow, uIce, uTint;
  uniform float uVegLine, uVegAmt, uSnowLine, uSnowAmt, uStreak, uStrata, uHaze, uBump, uRadial, uMist, uCirc, uFringe, uTrees;
  uniform vec2 uAxis;
  varying vec3 vP, vN, vD, vView;
  varying vec2 vA;

  // whole tiles round the circle, so that the picture never shows a seam
  float tiles(float metres){ return max(1., floor(uCirc / metres + .5)); }

  void main(){
    float dist = length(vView);
    if (murkAt(dist) >= .998) discard;
    vec3 base = normalize(vN);
    float y = vP.y;
    vec2 q = vP.xz - uAxis;
    float rad = length(q);
    vec3 across = vec3(-q.y, 0., q.x) / max(rad, 1.); // the way vA.x grows

    vec4 broad = texture2D(uNoise, vec2(vA.x*tiles(760.), (y + rad*.6)/760.));
    // gullies and ribs running downhill: crested noise drawn out upright and bent by the broad patches
    float warp = ((broad.a - .5)*30. + (broad.r - .5)*20.) * (1. - .7*uStrata);
    vec2 big = vec2(vA.x*tiles(400.) + warp/400., (y + rad*.12)/1250.);
    vec2 small = vec2(vA.x*tiles(150.) + warp*.6/150. + y*.0009, (y + rad*.3)/390.);
    const float E = .006;
    float g = texture2D(uNoise, big).g, gu = texture2D(uNoise, big + vec2(E, 0.)).g;
    float f = texture2D(uNoise, small).g, fu = texture2D(uNoise, small + vec2(E, 0.)).g, fv = texture2D(uNoise, small + vec2(0., E)).g;
    float slope = ((gu - g)*5.5 + (fu - f)*3.6) * uBump;
    vec3 up = vec3(0., 1., 0.) - base*base.y;
    vec3 nrm = normalize(base - across*slope - up*(fv - f)*2.4*uBump);

    vec3 col = mix(uRock, uRock2, smoothstep(.36, .66, broad.r + (g - .5)*.4));
    col *= mix((.7 + .6*g) * (.8 + .4*f), (.74 + .24*g) * (.86 + .28*f), uStrata);
    col *= 1. - .1*uStrata;
    float stain = texture2D(uNoise, vec2(vA.x*tiles(200.) + warp/200., y/1100.)).a;
    float steep = 1. - smoothstep(.3, .66, base.y);
    if (uStrata > 0.) {
      float yy = y + (broad.a - .5)*9. + (broad.r - .5)*5.;
      float band = texture2D(uNoise, vec2(.13, yy/230.)).a;
      float thin = texture2D(uNoise, vec2(.61, yy/120.)).r;
      float cliff = 1. - smoothstep(.45, .85, base.y);
      col = mix(col, col*vec3(1.5, 1.32, 1.12), smoothstep(.54, .66, band)*uStrata);
      col *= 1. - uStrata*(.4*smoothstep(.55, .72, thin) + .28*smoothstep(.44, .3, band));
      // dark varnish streaking down the walls
      float varnish = texture2D(uNoise, vec2(vA.x*tiles(230.), y/1500.)).a;
      col *= 1. - uStrata*.34*cliff*smoothstep(.54, .78, varnish + (f - .5)*.25);
    } else {
      // water stains and joints on steep bare rock
      col *= 1. - .34*steep*smoothstep(.5, .72, stain);
    }

    // forest and grass on the gentler slopes below the tree line; crags break through
    float flatness = nrm.y + (broad.r - .5)*.5 + (g - .5)*.4;
    float cling = smoothstep(300., 450., uVegLine) * smoothstep(.8, 1., uVegAmt);
    float veg = uVegAmt * smoothstep(uVegLine + 40., uVegLine - 50., y + (broad.r - .5)*110. + (broad.a - .5)*90. + (g - .5)*60.)
      * smoothstep(mix(.3, .04, cling), mix(.56, .34, cling), flatness)
      * (1. - .92*cling*steep*smoothstep(.55, .68, stain + (f - .5)*.3));
    vec4 grove = texture2D(uNoise, vec2(vA.x*tiles(260.), (y + rad*.45)/260.));
    vec4 stand = texture2D(uNoise, vec2(vA.x*tiles(110.) + .19, (y + rad*.45)/170.));
    // crowns stand taller than wide and are pushed about, or a far wood turns into honeycomb
    vec2 cuv = vec2(vA.x*tiles(430.), (y + rad*.45)/780.) + (stand.ar - .5)*vec2(.009, .006);
    vec2 toSun = vec2(dot(uSunDir, across), max(uSunDir.y, .3)) * vec2(.0046, .0027);
    float crown = texture2D(uNoise, cuv).b, shade = texture2D(uNoise, cuv + toSun).b;
    vec3 wood = uVeg * (.62 + .76*grove.r);
    wood = mix(wood, wood*vec3(1.5, 1.28, .82), smoothstep(.55, .72, grove.a));
    wood *= .76 + .48*stand.r;
    wood *= mix(.9 + .2*stand.g, max(.42, .76 + .4*crown + .66*(crown - shade)), uTrees);
    float meadow = smoothstep(.6, .7, broad.a) * smoothstep(.5, .8, nrm.y);
    wood = mix(wood, uVeg*vec3(1.75, 1.55, .95)*(.8 + .4*grove.r), meadow);
    col = mix(col, wood, veg);
    nrm = normalize(mix(nrm, base + across*((shade - crown)*.45*uTrees - slope*.45), veg*.7));

    // snow settles on ledges and lies long in the gullies
    float line = mix(uSnowLine, 14., uCover*.92);
    float lie = smoothstep(-22., 30., y - line + (broad.r - .5)*150. + (.5 - g)*200. + (.5 - f)*70.);
    float ledge = texture2D(uNoise, vec2(.37 + vA.x*3., (y + warp*.5)/170.)).r;
    float hold = smoothstep(.4, .7, nrm.y + (.5 - g)*.55 + (.5 - f)*.35 + (ledge - .5)*.6*steep + (y - line)*.0004);
    float snow = max(uSnowAmt, uCover) * lie * hold;
    if (uRadial > .5) {
      // a volcano's cap reaches down its gullies in long fingers
      float wide = texture2D(uNoise, vec2(vA.x*3., y/1500.)).g, thin = texture2D(uNoise, vec2(vA.x*9. + .31, y/760.)).g;
      float fingers = smoothstep(.45, .85, wide)*.75 + smoothstep(.5, .88, thin)*.45;
      float edge = line + 62. - fingers*230. + (broad.r - .5)*70. + (.5 - f)*40.;
      snow = smoothstep(-12., 16., y - edge);
      float rib = smoothstep(.6, .8, texture2D(uNoise, vec2(vA.x*6. + .7, y/950.)).g);
      snow *= 1. - .85*rib*smoothstep(line + 160., line - 30., y);
      snow *= .86 + .14*smoothstep(.25, .6, f);
    }
    if (uStreak > 0.) {
      float s = texture2D(uNoise, vec2(vA.x*tiles(240.) + (warp*.5 + y*.22)/240., y/620.)).g + (f - .5)*.45 + (broad.r - .5)*.3;
      float reach = smoothstep(line*.3, line*1.05, y);
      snow = max(snow, uStreak * .85 * smoothstep(.79 - .22*reach, .87 - .2*reach, s) * smoothstep(.05, .3, reach));
    }
    float crevasse = texture2D(uNoise, vec2(vA.x*tiles(330.) + warp/330., y/150.)).g;
    snow = max(snow, vD.z * smoothstep(.2, .5, nrm.y + (f - .5)*.3));
    vec3 snowCol = uSnow * (.56 + .22*f);
    snowCol = mix(snowCol, uIce, vD.z * (smoothstep(.66, .84, crevasse)*.85 + (1. - smoothstep(60., 190., y))*.45));
    col = mix(col, snowCol, clamp(snow, 0., 1.));
    nrm = normalize(mix(nrm, base - across*slope*.45, clamp(snow, 0., 1.)*.6));
    col *= 1. - uWet*.25;

    float sunSlope = uSunDir.y / max(length(uSunDir.xz), .001);
    // cast shadows break up along ribs and gullies, and still take some light off the far walls
    float lit = smoothstep(vD.x - .05, vD.x + .05, sunSlope + (g - .5)*.22 + (f - .5)*.14);
    float diff = max(dot(nrm, uSunDir), 0.) * (.22 + .78*lit) * (1. - uWet*.7);
    float open = clamp(vD.y * (.7 + .6*g), 0., 1.1);
    vec3 c = col * (uSunCol*(diff + .04*lit*(1. - nrm.y)) + uAmb*(.55 + .45*nrm.y)*open);

    // snow still shows faintly under the moon
    c += clamp(snow, 0., 1.) * vec3(.016, .028, .052) * uNight * (.45 + .55*max(dot(nrm, uSunDir), 0.)) * (.5 + f);
    float haze = hazeAt(uHaze, uMist, y, broad.a);
    float cloud = cloudAt(y, broad.r);
    haze = 1. - (1. - haze)*(1. - .94*cloud);
    // a low shore keeps to the haze of the sea in front of it
    haze += (1. - haze) * .22 * smoothstep(14., -5., y);
    c = aerial(c, vView, haze, uTint);
    gl_FragColor = intoMurk(c, vView);
    gl_FragColor.a *= 1. - .45*cloud;

    // the skyline is never a clean curve: tree tops where it is wooded, broken rock where it is bare
    float teeth = texture2D(uNoise, vec2(vA.x*tiles(330.), .318)).b;
    float clump = texture2D(uNoise, vec2(vA.x*tiles(420.), .707)).r;
    float jag = texture2D(uNoise, vec2(vA.x*tiles(190.), .113)).g;
    float top = mix(3.5*jag*(1. - uStrata*.6)*(1. - snow*.7), 9.5*teeth + 7.*max(0., clump - .4), smoothstep(.12, .5, veg)*uTrees);
    top *= uFringe * smoothstep(8., 34., y);
    if (vA.y < top - .5*min(fwidth(vA.y), 2.) || gl_FragColor.a < .02) discard;
    ${END}
  }
`;

const HORIZON_STEPS = [14, 30, 50, 75, 105, 145, 195, 260, 340, 440];

// Catmull-Rom that never overshoots its two middle points, so that walls and flat tops stay what they are
const spline = (a, b, c, d, t) => {
  const v = b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
  return v < (b < c ? b : c) ? (b < c ? b : c) : v > (b > c ? b : c) ? (b > c ? b : c) : v;
};
const EYE = 10; // about where the road's eye is, for working out which crests stand against what

// A heightfield on a polar grid: rings around the camera, or single massifs. The place's height function
// is read on its own grid (never coarser than half a degree), then drawn finer, with a little broken
// ground added, and cut into wedges so that what is behind the camera is not drawn.
function polar({ cx = 0, cz = 0, r0, r1, na, nr, height, ice }, { rough = 1 } = {}) {
  const massif = cx !== 0 || cz !== 0;
  const as = Math.max(1, Math.ceil(600 / na)), ns = na * as;
  const S = new Float32Array((nr + 1) * ns);
  for (let j = 0; j <= nr; j++) {
    const t = j / nr, r = r0 + (r1 - r0) * t;
    for (let i = 0; i < ns; i++) {
      const th = (i / ns) * TAU;
      S[j * ns + i] = Math.max(0, height(cx + r * Math.cos(th), cz + r * Math.sin(th), th, t));
    }
  }
  // about a column every third of a degree; a massif takes up only a part of the view and needs fewer
  const af = Math.max(1, Math.floor((massif ? 720 : 1200) / ns)), n = ns * af;
  const rf = Math.max(1, Math.floor(30 / nr)), m = nr * rf;
  // round the circle first, then outwards
  const A = new Float32Array((nr + 1) * n);
  for (let j = 0; j <= nr; j++) {
    const row = j * ns;
    for (let i = 0; i < n; i++) {
      const k = (i / af) | 0, u = i / af - k;
      A[j * n + i] = u ? spline(S[row + ((k + ns - 1) % ns)], S[row + k], S[row + ((k + 1) % ns)], S[row + ((k + 2) % ns)], u) : S[row + k];
    }
  }
  const cols = n + 1, count = (m + 1) * cols;
  const H = new Float32Array(count), I = new Float32Array(count);
  for (let j = 0; j <= m; j++) {
    const k = (j / rf) | 0, v = j / rf - k, r = r0 + ((r1 - r0) * j) / m;
    const before = Math.max(0, k - 1) * n, here = k * n, after = Math.min(nr, k + 1) * n, beyond = Math.min(nr, k + 2) * n;
    for (let i = 0; i <= n; i++) {
      const o = j * cols + i;
      if (i === n) { H[o] = H[j * cols]; I[o] = I[j * cols]; continue; }
      let h = v ? spline(A[before + i], A[here + i], A[after + i], A[beyond + i], v) : A[here + i];
      const th = (i / n) * TAU, x = cx + r * Math.cos(th), z = cz + r * Math.sin(th);
      if (h > 0.5 && rough > 0) {
        const crag = ridged(x / 170 + 31, z / 170, 3) - 0.45, grit = rough > 0.4 ? ridged(x / 52, z / 52 + 17, 3) - 0.45 : 0;
        h = Math.max(0, h + rough * (crag * Math.min(h * 0.11, 24) + grit * Math.min(h * 0.06, 9)));
      }
      H[o] = h;
      if (ice) I[o] = ice(x, z, h);
    }
  }
  // height at a fractional ring and column
  const sample = (fj, fi) => {
    if (fj <= 0 || fj >= m) return 0;
    if (fi < 0) fi += n; else if (fi >= n) fi -= n;
    const j = fj | 0, i = fi | 0, v = fj - j, u = fi - i, k = j * cols + i;
    return (H[k] * (1 - u) + H[k + 1] * u) * (1 - v) + (H[k + cols] * (1 - u) + H[k + cols + 1] * u) * v;
  };

  const pos = new Float32Array(count * 3), data = new Float32Array(count * 3), aux = new Float32Array(count * 2);
  const sx = Math.cos(SUN_AZ), sz = Math.sin(SUN_AZ);
  for (let j = 0; j <= m; j++) {
    const r = r0 + ((r1 - r0) * j) / m;
    for (let i = 0; i <= n; i++) {
      const k = j * cols + i, th = ((i % n) / n) * TAU;
      const x = cx + r * Math.cos(th), z = cz + r * Math.sin(th);
      pos[k * 3] = x; pos[k * 3 + 1] = BASE + H[k]; pos[k * 3 + 2] = z;
      // skyline towards the sun, for long mountain shadows (the step towards the sun, taken in ring terms)
      let horizon = -0.2;
      if (H[k] > 0) {
        const out = sx * Math.cos(th) + sz * Math.sin(th), round = sz * Math.cos(th) - sx * Math.sin(th);
        for (const s of HORIZON_STEPS) {
          const far = Math.max(1, r + out * s), at = far + (round * round * s * s) / (2 * far);
          const h = sample(((at - r0) / (r1 - r0)) * m, (i % n) + (((round * s) / far) * n) / TAU);
          horizon = Math.max(horizon, (h - H[k]) / s);
        }
      }
      const c = i % n;
      const around = (H[Math.max(0, j - 2 * rf) * cols + c] + H[Math.min(m, j + 2 * rf) * cols + c]
        + H[j * cols + ((i + n - 3 * af) % n)] + H[j * cols + ((i + 3 * af) % n)]) / 4;
      data[k * 3] = horizon; data[k * 3 + 1] = Math.min(1, Math.max(0.35, 1 - (around - H[k]) * 0.035)); data[k * 3 + 2] = I[k];
      aux[k * 2] = i / n;
    }
  }
  // how far each point sits under the crest it belongs to, as the road sees it
  for (let i = 0; i <= n; i++) {
    let above = -1e9, next = -1e9;
    for (let j = m; j >= 0; j--) {
      const k = j * cols + i, r = r0 + ((r1 - r0) * j) / m;
      const e = (BASE + H[k] - EYE) / Math.max(r, 1);
      if (j === m || e >= next) above = e;
      next = e;
      aux[k * 2 + 1] = massif ? 1e3 : Math.max(0, above - e) * r;
    }
  }

  const index = [], wedges = massif ? 1 : 10, slices = Array.from({ length: wedges }, () => []);
  for (let j = 0; j < m; j++) {
    for (let i = 0; i < n; i++) {
      const a = j * cols + i, b = a + cols, c = a + 1, d = b + 1;
      if (H[a] + H[b] + H[c] + H[d] < 1) continue; // nothing above the sea here
      index.push(a, c, b, b, c, d);
      slices[Math.floor((i * wedges) / n)].push(a, c, b, b, c, d);
    }
  }
  const whole = new THREE.BufferGeometry();
  whole.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  whole.setIndex(index);
  whole.computeVertexNormals();
  const normal = whole.attributes.normal;
  for (let j = 0; j <= m; j++) { // close the seam
    const a = j * cols, b = a + n;
    const v = V(normal.getX(a) + normal.getX(b), normal.getY(a) + normal.getY(b), normal.getZ(a) + normal.getZ(b)).normalize();
    normal.setXYZ(a, v.x, v.y, v.z); normal.setXYZ(b, v.x, v.y, v.z);
  }

  const attributes = {
    position: whole.attributes.position, normal, data: new THREE.BufferAttribute(data, 3), aux: new THREE.BufferAttribute(aux, 2),
  };
  const parts = [], p = V();
  for (const own of slices) {
    if (!own.length) continue;
    const g = new THREE.BufferGeometry();
    for (const [name, a] of Object.entries(attributes)) g.setAttribute(name, a);
    g.setIndex(new THREE.BufferAttribute(new Uint32Array(own), 1));
    const box = new THREE.Box3();
    for (const v of own) box.expandByPoint(p.fromArray(pos, v * 3));
    g.boundingBox = box;
    g.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
    parts.push(g);
  }
  return parts;
}

// ridge-shaped cross-section of a ring, crest wandering in and out
const crest = (t, x, z) => Math.pow(Math.max(0, Math.sin(Math.PI * clamp01(t + 0.16 * fbm(x / 420, z / 420, 3) * Math.sin(Math.PI * t)))), 0.75);
// keep the sea side open on the coast
const inland = (th) => step(-0.42, 0.12, Math.cos(th));
// leave a dip where the sun sets
const sunGap = (th, depth) => 1 - depth * Math.exp(-((angle(th, SUN_AZ) / 0.24) ** 2));

/* ---------- man-made landmarks ---------- */
const FAR_VS = /* glsl */`
  attribute vec3 tint, glow;
  varying vec3 vW, vN, vTint, vGlow, vLocal, vFace;
  varying float vSeed, vTall;
  void main(){
    mat4 m = modelMatrix;
    vSeed = 0.; vTall = 0.; vTint = tint; vGlow = glow; vLocal = position; vFace = normal;
    #ifdef USE_INSTANCING
      m = modelMatrix * instanceMatrix;
      vSeed = floor(instanceMatrix[3].x*.13 + instanceMatrix[3].z*.71);
      vTall = length(instanceMatrix[1].xyz);
      vLocal = position * vec3(length(instanceMatrix[0].xyz), vTall, length(instanceMatrix[2].xyz));
    #endif
    #ifdef USE_INSTANCING_COLOR
      vTint *= instanceColor;
    #endif
    vec4 w = m * vec4(position, 1.);
    vW = w.xyz; vN = mat3(m) * normal;
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;
const FAR_FS = /* glsl */`
  ${HEAD}
  uniform float uHaze, uWindows;
  varying vec3 vW, vN, vTint, vGlow, vLocal, vFace;
  varying float vSeed, vTall;
  void main(){
    vec3 n = normalize(vN);
    if (!gl_FrontFacing) n = -n;
    vec3 view = vW - cameraPosition;
    float diff = max(dot(n, uSunDir), 0.) * (1. - uWet*.7);
    vec3 c = vTint * (uSunCol*diff + uAmb*(.7 + .3*n.y));
    vec3 light = vGlow;
    if (uWindows > .5) {
      if (abs(n.y) < .5) {
        // punched windows in masonry, glass curtain walls, ribbon windows or upright fins; only towers are all glass
        float kind = h21(vec2(vSeed*.0137, 3.7)), big = step(42., vTall);
        float glass = big*step(.28, kind)*step(kind, .56), fins = big*step(.82, kind);
        float ribbon = mix(step(.8, kind), step(.56, kind)*step(kind, .82), big), punched = 1. - glass - fins - ribbon;
        float u = dot(vLocal.xz, vec2(-vFace.z, vFace.x));
        vec2 cell = vec2(punched*4.6 + glass*2.9 + fins*3.2 + ribbon*6., 3.7);
        vec2 g = vec2(u, vLocal.y) / cell;
        vec2 f = fract(g), id = floor(g);
        vec2 fw = fwidth(g);
        // windows finer than a pixel or two become their average, or the city would sparkle
        float blur = smoothstep(.28, .75, max(fw.x*mix(1., .2, ribbon), fw.y));
        float pane = punched*step(.22, f.x)*step(f.x, .8)*step(.32, f.y)*step(f.y, .8) + glass*step(.07, f.x)*step(f.x, .93)*step(.2, f.y)
          + ribbon*step(.42, f.y)*step(f.y, .86) + fins*step(.34, f.x)*step(f.x, .88);
        float mean = punched*.28 + glass*.7 + ribbon*.44 + fins*.54;
        pane = mix(pane, mean, blur);
        vec3 r = reflect(normalize(view), n);
        float hue = h21(vec2(vSeed*.029, 1.3));
        vec3 coat = hue < .42 ? vec3(.62, .8, 1.) : hue < .62 ? vec3(.55, .86, .8) : hue < .78 ? vec3(1., .76, .52) : vec3(.6, .63, .68);
        vec3 mirrored = airColour(r) * coat * (.62 + .22*smoothstep(0., .5, r.y)) * (.6 + .4*smoothstep(-.1, .25, r.y));
        c *= mix(vec3(.9), coat*.6, glass);
        c = mix(c, mix(c*.34, mirrored, .45 + .3*glass + .2*diff), pane);
        // floors read as faint bands even far off, plant floors and runs of blinds as stronger ones
        c *= 1. - .12*(1. - smoothstep(.3, .9, fw.y))*step(f.y, .14);
        c *= 1. - .24*big*step(.9, fract(vLocal.y/47. + kind*7.))*(1. - smoothstep(.6, 1.2, fw.y));
        c *= .9 + .2*h21(vec2(floor(id.y/5.), vSeed*.31));
        float on = step(.72, h21(id + vSeed*.37));
        // far off, whole floors and whole towers differ: many are nearly dark
        float busy = .15 + 1.7*pow(h21(vec2(vSeed*.071, 9.1)), 2.);
        float floors = .35 + 1.3*h21(vec2(floor(id.y/3.), vSeed*.19));
        float lamp = mix(pane*on*min(busy, 1.), mean*.09*busy*floors, blur);
        light += lamp * mix(vec3(1.4, .9, .45), vec3(.7, .92, 1.3), step(.8, h21(mix(id.yx, vec2(floor(vSeed*.11)), blur) + 5.3))) * 1.05;
      } else c *= .72;
      // streets between towers are dim
      c *= .66 + .34*smoothstep(0., 34., vLocal.y);
    }
    float haze = hazeAt(uHaze, .25, vW.y, h21(vec2(floor(vSeed*.02), 1.)));
    float cloud = cloudAt(vW.y, .5);
    haze = 1. - (1. - haze)*(1. - .94*cloud);
    haze += (1. - haze) * .3 * smoothstep(26., -4., vW.y);
    c = aerial(c, view, haze, vec3(1.));
    c += light * uGlow * (1. - haze*.45);
    gl_FragColor = intoMurk(c, view);
    gl_FragColor.a *= 1. - .45*cloud;
    if (gl_FragColor.a < .004) discard;
    ${END}
  }
`;

// Far buildings in a unit box (footprint -.5..+.5, height 0..1): slabs with their roof plant, stepped,
// masted, crowned, round and slant-topped towers, low blocks with roof clutter, houses with pitched roofs
// and clumps of trees.
function buildingKinds() {
  const white = C('#ffffff'), roof = C('#8a6458'), dark = C('#8d9096');
  const part = (w, h, d, x, y, z, tint = white) => block(w, h, d, x, y + h / 2, z, tint);
  const drum = (top, foot, h, y, sides, tint = white, turn = 0) => {
    const g = new THREE.CylinderGeometry(top, foot, h, sides, 1).rotateY(turn).translate(0, y + h / 2, 0).toNonIndexed();
    if (sides < 8) g.computeVertexNormals(); // flat faces
    return dress(g, tint);
  };
  const prism = () => {
    const g = new THREE.CylinderGeometry(0.6, 0.6, 1.04, 3, 1).rotateZ(Math.PI / 2);
    // a triangle lying on its side: flat underside at the eaves, the ridge running along x
    g.rotateX(-Math.PI / 2).translate(0, 0.3, 0).scale(1, 0.26 / 0.9, 1).translate(0, 0.76, 0);
    return dress(g, roof);
  };
  const slant = () => {
    const g = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) if (p.getY(i) > 0.5) p.setY(i, p.getX(i) > 0 ? 1 : 0.87);
    g.computeVertexNormals();
    return dress(g, white);
  };
  const leaf = (x, y, z, w, h) => dress(new THREE.IcosahedronGeometry(1, 0).scale(w, h, w).translate(x, y, z), white);
  return {
    slab: mergeGeometries([part(1, 0.965, 1, 0, 0, 0), part(1.04, 0.012, 1.04, 0, 0.962, 0, dark),
      part(0.42, 0.035, 0.3, -0.14, 0.965, 0.08, dark), part(0.14, 0.022, 0.16, 0.26, 0.965, -0.2, dark)]),
    stepped: mergeGeometries([part(1, 0.6, 1, 0, 0, 0), part(0.78, 0.24, 0.8, 0.04, 0.6, 0), part(0.54, 0.13, 0.56, 0, 0.84, 0.03),
      part(0.22, 0.03, 0.22, 0, 0.97, 0, dark)]),
    mast: mergeGeometries([part(1, 0.78, 1, 0, 0, 0), part(0.7, 0.09, 0.7, 0, 0.78, 0), part(0.36, 0.06, 0.36, 0, 0.87, 0, dark),
      part(0.07, 0.14, 0.07, 0, 0.93, 0, dark)]),
    crown: mergeGeometries([part(1, 0.87, 1, 0, 0, 0), part(1.03, 0.012, 1.03, 0, 0.865, 0, dark),
      drum(0.3, 0.68, 0.09, 0.87, 4, dark, Math.PI / 4), drum(0.012, 0.03, 0.09, 0.95, 4, dark)]),
    round: mergeGeometries([drum(0.48, 0.5, 0.955, 0, 12), drum(0.5, 0.5, 0.016, 0.952, 12, dark), drum(0.24, 0.24, 0.036, 0.964, 8, dark)]),
    slant: slant(),
    low: mergeGeometries([part(1, 0.9, 1, 0, 0, 0), part(1.03, 0.05, 1.03, 0, 0.9, 0, dark), part(0.22, 0.2, 0.26, -0.28, 0.9, 0.22, dark),
      part(0.3, 0.12, 0.18, 0.2, 0.9, -0.24, dark)]),
    house: mergeGeometries([part(1, 0.76, 1, 0, 0, 0), prism()]),
    trees: mergeGeometries([leaf(-0.3, 0.4, 0.1, 0.27, 0.42), leaf(0.04, 0.54, -0.1, 0.3, 0.48), leaf(0.34, 0.34, 0.12, 0.25, 0.4),
      leaf(-0.02, 0.28, 0.22, 0.3, 0.32)]),
  };
}

// give a geometry the flat colour and night glow attributes, ready to merge
function dress(geo, tint, glow = null) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  g.deleteAttribute('uv');
  const n = g.attributes.position.count, t = new Float32Array(n * 3), e = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    t.set([tint.r, tint.g, tint.b], i * 3);
    if (glow) e.set(glow, i * 3);
  }
  g.setAttribute('tint', new THREE.BufferAttribute(t, 3));
  g.setAttribute('glow', new THREE.BufferAttribute(e, 3));
  return g;
}
const block = (w, h, d, x, y, z, tint, glow) => dress(new THREE.BoxGeometry(w, h, d).translate(x, y, z), tint, glow);
function beam(a, b, w, tint, glow) {
  const dir = b.clone().sub(a), len = dir.length();
  const g = new THREE.BoxGeometry(w, len, w);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), dir.divideScalar(len)));
  g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
  return dress(g, tint, glow);
}
const interp = (keys, x) => {
  let i = 0;
  while (i < keys.length - 2 && x > keys[i + 1][0]) i++;
  const [x0, y0] = keys[i], [x1, y1] = keys[i + 1];
  return y0 + (y1 - y0) * clamp01((x - x0) / (x1 - x0));
};

const CORNERS = [[1, 1], [-1, 1], [-1, -1], [1, -1]];

// Lattice tower: splayed legs, cross bracing, decks and an antenna.
function latticeTower({ profile, levels, split, decks, tint, glow }) {
  const parts = [], top = levels[levels.length - 1];
  const half = (y) => interp(profile, y);
  const bar = (a, b, w) => { const y = (a.y + b.y) / 2; parts.push(beam(a, b, w, tint(y), glow(y))); };
  for (let l = 0; l < levels.length - 1; l++) {
    const y0 = levels[l], y1 = levels[l + 1], w = 4.6 - 2.6 * (y0 / top);
    if (y1 <= split) {
      // four separate latticed legs
      const size = (y) => 17 - 8 * (y / split);
      for (const [sx, sz] of CORNERS) {
        const corner = (y, k) => {
          const c = half(y) - size(y) / 2;
          return V(sx * c + (CORNERS[k][0] * size(y)) / 2, y, sz * c + (CORNERS[k][1] * size(y)) / 2);
        };
        for (let k = 0; k < 4; k++) {
          bar(corner(y0, k), corner(y1, k), w * 0.7);
          bar(corner(y0, k), corner(y1, (k + 1) % 4), 1.3);
          bar(corner(y1, k), corner(y0, (k + 1) % 4), 1.3);
          bar(corner(y1, k), corner(y1, (k + 1) % 4), 1.4);
        }
      }
    } else {
      const corner = (y, k) => V(CORNERS[k][0] * half(y), y, CORNERS[k][1] * half(y));
      for (let k = 0; k < 4; k++) {
        bar(corner(y0, k), corner(y1, k), w);
        bar(corner(y0, k), corner(y1, (k + 1) % 4), 1.3);
        bar(corner(y1, k), corner(y0, (k + 1) % 4), 1.3);
        bar(corner(y1, k), corner(y1, (k + 1) % 4), 1.6);
      }
    }
  }
  for (const [y, width, h] of decks) {
    parts.push(block(width, h, width, 0, y, 0, tint(y), glow(y).map((v) => v * 0.3)));
    parts.push(block(width + 1.2, h * 0.22, width + 1.2, 0, y, 0, C('#2a2a30'), glow(y).map((v) => v * 1.5)));
  }
  parts.push(beam(V(0, top, 0), V(0, top + 26, 0), 1.8, tint(top), glow(top)));
  parts.push(block(3, 3, 3, 0, top + 27, 0, C('#551111'), [2.5, 0.12, 0.08]));
  return parts;
}

function eiffel() {
  const bronze = C('#6f5a46'), warm = [1.15, 0.6, 0.16];
  const parts = latticeTower({
    profile: [[0, 62], [57, 35], [115, 20], [170, 11], [230, 6.5], [276, 4.5], [300, 3]],
    levels: [0, 19, 38, 57, 76, 95, 115, 134, 153, 173, 194, 215, 236, 256, 276, 300],
    split: 57,
    decks: [[57, 82, 7], [115, 49, 6], [276, 16, 6]],
    tint: () => bronze, glow: () => warm,
  });
  // the great arches under the first deck
  for (let face = 0; face < 4; face++) {
    const turn = (face * Math.PI) / 2;
    const at = (a) => V(-Math.cos(a) * 40, 6 + Math.sin(a) * 43, 46 - Math.sin(a) * 7).applyAxisAngle(V(0, 1, 0), turn);
    for (let i = 0; i < 16; i++) parts.push(beam(at((i / 16) * Math.PI), at(((i + 1) / 16) * Math.PI), 3, bronze, warm));
  }
  return mergeGeometries(parts);
}

function tokyoTower() {
  const orange = C('#d9481a'), white = C('#e9e4d8');
  const band = (y) => Math.floor((300 - y) / 43 + 10) % 2 === 0;
  return mergeGeometries(latticeTower({
    profile: [[0, 45], [40, 30], [90, 18], [150, 11], [250, 5.5], [300, 3]],
    levels: [0, 20, 40, 60, 78, 96, 114, 132, 150, 170, 190, 210, 230, 250, 272, 300],
    split: 60,
    decks: [[60, 66, 5], [150, 36, 14], [250, 19, 9]],
    tint: (y) => (band(y) ? orange : white),
    glow: (y) => (band(y) ? [1.8, 0.5, 0.07] : [1.5, 1.1, 0.55]),
  }));
}

function boat() {
  const white = C('#e8e6e0'), hullTint = C('#27384f');
  const hull = new THREE.BoxGeometry(4.2, 2.4, 15, 1, 1, 6);
  const p = hull.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const z = p.getZ(i) / 7.5, low = p.getY(i) < 0;
    const beamW = z < -0.3 ? Math.max(0.03, 1 - ((-z - 0.3) / 0.7) ** 2) : 1 - 0.22 * Math.max(0, z);
    p.setX(i, p.getX(i) * beamW * (low ? 0.55 : 1));
    if (low) p.setZ(i, p.getZ(i) * 0.86);
    else p.setY(i, p.getY(i) + 0.5 * z * z);
  }
  hull.computeVertexNormals();
  const sail = (pts) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    g.computeVertexNormals();
    return dress(g, white);
  };
  return mergeGeometries([
    dress(hull.translate(0, 0.7, 0), hullTint),
    block(4, 0.35, 11, 0, 2.0, 1, white),
    block(2.4, 1.2, 3.4, 0, 2.6, 3, white, [0.9, 0.55, 0.2]),
    block(0.25, 22, 0.25, 0, 13, -0.4, white),
    sail([0.1, 3.8, -0.2, 0.9, 7, 6, 0.1, 23.5, -0.3]),
    sail([0.1, 3.8, -0.2, 0.1, 3.6, 7.2, 0.9, 7, 6]),
    sail([0.1, 3.2, -7.2, 0.8, 5, -1.2, 0.1, 19, -0.5]),
  ]);
}

/* ---------- air ---------- */
const PETAL_VS = /* glsl */`
  attribute vec4 seed;
  uniform float uTime, uTravel;
  uniform vec3 uCenter, uSunDir;
  varying vec2 vUv;
  varying float vShade, vNear;
  void main(){
    vUv = uv - .5;
    vec3 box = vec3(40., 16., 56.);
    vec3 p = seed.xyz * box;
    p.y -= uTime * .9 * (.65 + .7*seed.w);
    p.x += sin(uTime*(.6 + seed.w) + seed.w*40.)*1.3 + uTime*.55;
    p.z += uTravel + cos(uTime*.8 + seed.x*30.)*.8;
    p = mod(p, box) - vec3(20., 6., 48.);
    vec3 world = uCenter + p;
    vNear = smoothstep(1.2, 4., length(p)) * smoothstep(20., 14., abs(p.x));
    vec2 q = position.xy * .13 * (.65 + .7*fract(seed.w*7.3));
    float a = uTime*(1.6 + seed.w*2.5) + seed.x*40.;
    vec3 ax = normalize(vec3(cos(a), sin(a*.7)*.6, sin(a)));
    vec3 ay = normalize(cross(ax, vec3(sin(a*.53), .5, cos(a*.91))));
    world += ax*q.x + ay*q.y*.8;
    vShade = .55 + .6*abs(dot(cross(ax, ay), uSunDir));
    gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.);
  }
`;
const PETAL_FS = /* glsl */`
  ${HEAD}
  uniform vec3 uColor;
  varying vec2 vUv;
  varying float vShade, vNear;
  void main(){
    if (vUv.x > .28 && abs(vUv.y) < (vUv.x - .28)*.7) discard; // the notch of a sakura petal
    float a = smoothstep(.5, .4, length(vUv * vec2(1., 1.35)));
    vec3 c = uColor * (uSunCol*.3*vShade + uAmb*1.1 + uAir*.25 + vec3(.05)*uGlow);
    gl_FragColor = vec4(c, a * uFade * vNear);
    ${END}
  }
`;

const GULL_VS = /* glsl */`
  attribute vec4 seed;
  attribute float wing;
  uniform float uTime, uTravel;
  uniform vec3 uCenter;
  varying float vWing, vEdge, vDist;
  void main(){
    vec3 p = position;
    float glide = smoothstep(-.35, .45, sin(uTime*.45 + seed.y*30.));
    float flap = sin(uTime*(6. + seed.w*2.) + seed.x*40.);
    p.y += wing*wing*.42*flap*glide + wing*.1*(1. - glide);
    p.y += sin(wing*3.14159)*.06;
    float turn = seed.y > .5 ? 1. : -1.;
    float th = uTime*(.22 + .2*seed.z)*turn + seed.x*6.283;
    float radius = 5. + seed.w*12.;
    vec3 centre = vec3(-(13. + seed.x*55.), 6. + seed.y*17., mod(seed.z*300. + uTravel*.85, 300.) - 250.);
    vec3 world = uCenter + centre + vec3(cos(th)*radius, sin(uTime*.7 + seed.z*20.)*1.2, sin(th)*radius);
    vec3 fwd = vec3(-sin(th), 0., cos(th)) * turn;
    vec3 side = vec3(-fwd.z, 0., fwd.x);
    world += (side*p.x + vec3(0., p.y, 0.) - fwd*p.z) * 1.35;
    vWing = wing;
    vDist = length(world - cameraPosition);
    vEdge = smoothstep(-250., -200., centre.z) * smoothstep(50., 20., centre.z);
    gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.);
  }
`;
const GULL_FS = /* glsl */`
  ${HEAD}
  varying float vWing, vEdge, vDist;
  void main(){
    vec3 col = mix(vec3(.72, .72, .7), vec3(.3, .32, .35), smoothstep(.35, .7, vWing));
    col = mix(col, vec3(.02), smoothstep(.78, .88, vWing));
    vec3 c = col * (uSunCol*.35 + uAmb*1.1);
    c = mix(c, uAir, clamp(uMurk*vDist/140., 0., 1.));
    gl_FragColor = vec4(c, uFade * vEdge * (1. - smoothstep(.5, .95, uMurk)));
    ${END}
  }
`;

function gullGeometry() {
  const pos = [], wing = [];
  const tri = (...pts) => { for (const [x, y, z] of pts) { pos.push(x, y, z); wing.push(Math.min(1, Math.max(0, (Math.abs(x) - 0.06) / 0.9))); } };
  const nose = [0, 0, -0.34], tail = [0, 0, 0.36], l = [-0.08, 0, 0], r = [0.08, 0, 0], up = [0, 0.09, -0.03], down = [0, -0.08, -0.03];
  for (const y of [up, down]) { tri(nose, l, y); tri(nose, y, r); tri(y, l, tail); tri(r, y, tail); }
  for (const s of [-1, 1]) {
    const a = [s * 0.06, 0, -0.13], b = [s * 0.06, 0, 0.1], c = [s * 0.48, 0.02, -0.17], d = [s * 0.46, 0.02, 0.07], tip = [s * 0.96, 0, 0.1];
    tri(a, c, b); tri(b, c, d); tri(c, tip, d);
  }
  return { pos, wing };
}

function instanced(attributes, index, count, seed) {
  const g = new THREE.InstancedBufferGeometry();
  for (const [name, [array, size]] of Object.entries(attributes)) {
    g.setAttribute(name, new THREE.Float32BufferAttribute(array, size));
  }
  if (index) g.setIndex(index);
  const r = random(seed);
  g.setAttribute('seed', new THREE.InstancedBufferAttribute(Float32Array.from({ length: count * 4 }, r), 4));
  g.instanceCount = count;
  return g;
}

/* ---------- the backdrop ---------- */
// which layer shows where: weight from the region and [coast, city, hills]
const SHOW = {
  usFlats: (r, w) => (r === 'usa' ? w[0] : 0),
  usCity: (r, w) => (r === 'usa' ? w[1] : 0),
  usMesas: (r, w) => (r === 'usa' ? w[2] : 0),
  euCoast: (r, w) => (r === 'europe' ? w[0] : 0),
  euCity: (r, w) => (r === 'europe' ? w[1] : 0),
  euAlps: (r, w) => (r === 'europe' ? w[2] : 0),
  jpLand: (r, w) => (r === 'japan' ? w[0] + w[2] : 0),
  jpCity: (r, w) => (r === 'japan' ? w[1] : 0),
  isLand: (r) => (r === 'iceland' ? 1 : 0),
  isBay: (r, w) => (r === 'iceland' ? w[1] + w[2] : 0),
  isGlacier: (r, w) => (r === 'iceland' ? w[2] : 0),
  boats: (r, w) => w[0],
  gulls: (r, w, wet) => w[0] * (1 - wet),
  petals: (r, w, wet) => (r === 'japan' ? w[2] * (1 - wet * 0.8) : 0),
};
const BELONGS = {
  usa: /^(us|boats|gulls)/, europe: /^(eu|boats|gulls)/, japan: /^(jp|boats|gulls|petals)/,
  iceland: /^(is|boats|gulls)/,
};

export { dress, beam, latticeTower, crest, inland, sunGap, fbm, noise, ridged, step, angle };

export class Backdrop {
  constructor(scene) {
    this.root = new THREE.Group();
    this.air = new THREE.Group();
    scene.add(this.root, this.air);
    this.u = {
      uSunDir: { value: V(0, 0.2, -1) }, uSunCol: { value: new THREE.Color() }, uAmb: { value: new THREE.Color() },
      uAir: skyUniforms.uAir, fogSky: skyUniforms.fogSky, // the sky's own haze, so land melts into it
      uNight: { value: 0 }, uGlow: { value: 0 }, uTime: { value: 0 }, uWet: { value: 0 }, uMurk: { value: 0 },
      uCloudBase: { value: 1000 }, uCloudAmt: { value: 0 }, uMistBank: { value: 0 }, uCover: { value: 0 },
    };
    this.layers = {};
    this.travel = 0;
    this.region = null;
    this.weights = [0, 0, 0];
  }

  /* materials, each with its own fade */
  material(layer, opts) {
    const uFade = { value: 0 };
    layer.fades.push(uFade);
    const material = new THREE.ShaderMaterial({ transparent: true, ...opts, uniforms: { ...this.u, ...opts.uniforms, uFade } });
    if (material.depthWrite) layer.solid.push(material);
    return material;
  }

  add(layer, geometry, material, order) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.renderOrder = order;
    mesh.frustumCulled = false;
    layer.group.add(mesh);
    return mesh;
  }

  range(layer, shape, look, order) {
    const o = {
      rock: '#555a60', rock2: '#77746e', veg: '#2e4024', snow: '#e9eef7', ice: '#6f9fc0', vegLine: 0, vegAmt: 0,
      snowLine: 1e4, snowAmt: 0, streak: 0, strata: 0, haze: 0.35, bump: 0.9, axis: null, mist: 0.55, tint: [1, 1, 1], trees: 1, ...look,
    };
    const num = (v) => ({ value: v });
    const radius = shape.r0 === 0 ? shape.r1 * 0.45 : (shape.r0 + shape.r1) / 2;
    const material = this.material(layer, {
      vertexShader: MOUNTAIN_VS, fragmentShader: MOUNTAIN_FS,
      uniforms: {
        uRock: num(C(o.rock)), uRock2: num(C(o.rock2)), uVeg: num(C(o.veg)), uSnow: num(C(o.snow)), uIce: num(C(o.ice)),
        uVegLine: num(o.vegLine), uVegAmt: num(o.vegAmt), uSnowLine: num(o.snowLine), uSnowAmt: num(o.snowAmt),
        uStreak: num(o.streak), uStrata: num(o.strata), uHaze: num(o.haze), uBump: num(o.bump),
        uRadial: num(o.axis ? 1 : 0), uMist: num(o.mist), uTint: num(V(...o.tint)), uAxis: num(new THREE.Vector2(...(o.axis || [0, 0]))),
        uNoise: num(noiseTexture()), uCirc: num(TAU * radius), uFringe: num(o.axis ? 0 : 1), uTrees: num(o.trees),
      },
    });
    // how broken the ground is: wild rock most, woods less, flat-topped desert rock and volcanoes hardly
    const rough = o.rough ?? (o.axis ? 0.15 : o.strata > 0.2 ? 0.25 : o.vegAmt >= 0.8 && !o.snowAmt ? 0.55 : 1);
    for (const geometry of polar(shape, { rough })) this.add(layer, geometry, material, order).frustumCulled = true;
  }

  far(layer, haze, { windows = false, side = THREE.FrontSide } = {}) {
    return this.material(layer, {
      vertexShader: FAR_VS, fragmentShader: FAR_FS, side,
      uniforms: { uHaze: { value: haze }, uWindows: { value: windows ? 1 : 0 } },
    });
  }

  skyline(layer, { seed, count, height, width, colours, haze, spread = 1.45, near = 1180, depth = 620, spires = 0, roofs }) {
    const r = random(seed), pick = random(seed + 1000), under = random(seed + 2000);
    const kinds = buildingKinds(), lists = {};
    const up = V(0, 1, 0), low = height[1] <= 60;
    // only villages and old towns have pitched roofs unless the place says otherwise
    const steep = (roofs ?? (height[1] <= 13 ? 'pitched' : 'flat')) === 'pitched';
    const place = (kind, th, d, w, h, deep, colour, turn) => {
      const matrix = new THREE.Matrix4().compose(V(Math.cos(th) * d, -4, Math.sin(th) * d),
        new THREE.Quaternion().setFromAxisAngle(up, turn), V(w, h, deep));
      (lists[kind] ||= []).push({ matrix, colour });
    };
    for (let i = 0; i < count; i++) {
      const th = -Math.PI / 2 + (r() + r() - 1) * spread, d = near + r() * depth;
      const tall = r() < spires, w = tall ? 9 : width[0] + r() * (width[1] - width[0]);
      const h = height[0] + r() ** 2.6 * (height[1] - height[0]) * Math.exp(-((angle(th, -Math.PI / 2) / 0.9) ** 2)) + (tall ? 30 : 0);
      const turn = r() * 0.7, deep = w * (0.7 + r() * 0.6);
      const colour = C(colours[(r() * colours.length) | 0]).multiplyScalar(0.76 + 0.3 * pick());
      const roll = pick();
      // flat roofs unless the town is one of pitched roofs; a tall city mixes its tower tops
      const kind = tall ? 'mast' : steep && (low || h < 45) && roll < 0.72 ? 'house' : low || h < 45 ? (roll < 0.7 ? 'low' : 'slab')
        : roll < 0.3 ? 'slab' : roll < 0.48 ? 'stepped' : roll < 0.6 ? 'mast' : roll < 0.71 ? 'crown' : roll < 0.8 ? 'round' : roll < 0.88 ? 'slant' : 'slab';
      place(kind, th, d, w, h, deep, colour, turn);
    }
    // no city is towers alone: a carpet of low blocks, and trees among them, in front and between
    if (height[1] >= 40) {
      const warm = colours.reduce((sum, hex) => { const c = C(hex); return sum + c.r - c.b; }, 0) / colours.length > 0.12;
      for (let i = 0, n = Math.min(560, Math.round(count * 1.5)); i < n; i++) {
        const th = -Math.PI / 2 + (under() + under() - 1) * Math.min(spread * 1.15, Math.PI), d = near - 70 + under() * depth * 0.85;
        const turn = under() * 0.8, shadeOf = under();
        if (under() < (warm ? 0.08 : 0.24)) {
          const w = 18 + under() * 26;
          place('trees', th, d, w, 8 + under() * 9, w * 0.7, C(warm ? '#56603c' : '#3f5634').multiplyScalar(0.75 + 0.5 * shadeOf), turn);
        } else {
          const w = 11 + under() * 20, h = 6 + under() ** 1.7 * Math.min(26, height[1] * 0.25);
          const colour = C(colours[(under() * colours.length) | 0]).multiplyScalar(0.52 + 0.42 * shadeOf);
          place(steep && under() < 0.6 ? 'house' : 'low', th, d, w, h, w * (0.6 + under() * 0.7), colour, turn);
        }
      }
    }
    const material = this.far(layer, haze, { windows: true }), plain = lists.trees && this.far(layer, haze);
    for (const [kind, list] of Object.entries(lists)) {
      const mesh = new THREE.InstancedMesh(kinds[kind], kind === 'trees' ? plain : material, list.length);
      list.forEach((b, i) => { mesh.setMatrixAt(i, b.matrix); mesh.setColorAt(i, b.colour); });
      mesh.renderOrder = -6;
      mesh.frustumCulled = false;
      layer.group.add(mesh);
      delete kinds[kind];
    }
    for (const g of Object.values(kinds)) g.dispose();
  }

  landmark(layer, geometry, azimuth, distance, haze, y = 0) {
    const mesh = this.add(layer, geometry, this.far(layer, haze), -5);
    mesh.position.set(Math.cos(azimuth * DEG) * distance, y, Math.sin(azimuth * DEG) * distance);
    return mesh;
  }

  build(name) {
    const layer = { group: new THREE.Group(), fades: [], solid: [], fade: 0 };
    (name === 'petals' || name === 'gulls' ? this.air : this.root).add(layer.group);
    this.layers[name] = layer;
    this.builders[name].call(this, layer);
    return layer;
  }

  get builders() {
    return {
      usFlats: (l) => {
        this.range(l, {
          r0: 1500, r1: 2300, na: 600, nr: 14,
          height: (x, z, th, t) => inland(th) * crest(t, x, z) * (16 + 34 * Math.max(0, fbm(x / 500, z / 500) + 0.2)),
        }, { rock: '#6f7a5c', rock2: '#8a8a6a', veg: '#2c4a2a', vegLine: 300, vegAmt: 1, haze: 0.56, bump: 0.5 }, -30);
        // barrier islands far out to sea
        this.range(l, {
          r0: 2250, r1: 2600, na: 600, nr: 8,
          height: (x, z, th, t) => Math.exp(-((angle(th, -148 * DEG) / 0.2) ** 2)) * crest(t, x, z) * (20 + 18 * fbm(x / 200, z / 200) * 2),
        }, { rock: '#5d6a58', veg: '#2b4230', vegLine: 300, vegAmt: 1, haze: 0.6, bump: 0.4 }, -32);
      },

      usCity: (l) => {
        this.skyline(l, {
          seed: 11, count: 260, height: [24, 260], width: [22, 46], spires: 0.03, haze: 0.42,
          colours: ['#8d9aa8', '#a39b90', '#6e7d91', '#b7b2a8', '#7b6d66'],
        });
        this.range(l, {
          r0: 2000, r1: 2600, na: 600, nr: 10,
          height: (x, z, th, t) => crest(t, x, z) * (22 + 34 * Math.max(0, fbm(x / 500, z / 500) + 0.25)),
        }, { rock: '#656c78', veg: '#33462e', vegLine: 300, vegAmt: 1, haze: 0.66, bump: 0.4 }, -30);
      },

      usMesas: (l) => {
        // Monument-valley country: talus aprons, stepped cliffs, flat tops
        const buttes = [
          [-98, 1430, 42, 258], [-93.5, 1470, 18, 205], [-80, 1640, 88, 232], [-71, 1330, 30, 190],
          [-106, 1720, 66, 215], [-59, 1520, 150, 168], [-119, 1600, 100, 160], [-28, 1500, 125, 205],
          [-150, 1560, 115, 170], [12, 1450, 140, 190], [48, 1600, 90, 230], [100, 1500, 170, 180],
          [160, 1520, 120, 200], [-175, 1450, 90, 150],
        ].map(([az, d, rad, h]) => ({ x: Math.cos(az * DEG) * d, z: Math.sin(az * DEG) * d, rad, h }));
        this.range(l, {
          r0: 1220, r1: 2000, na: 1080, nr: 76,
          height: (x, z, th, t) => {
            const edge = step(0, 0.1, t) * step(1, 0.86, t);
            const n = fbm(x / 430, z / 430, 5) + 0.05 * noise(x / 42, z / 42);
            const rough = fbm(x / 90, z / 90, 4);
            let h = 12 + 10 * rough + 36 * step(-0.12, 0.13, n) + (62 + 6 * rough) * step(0.13, 0.17, n) + 46 * step(0.29, 0.325, n);
            for (const b of buttes) {
              const dx = x - b.x, dz = z - b.z, dist = Math.hypot(dx, dz);
              if (dist > b.rad * 3.6) continue;
              const around = Math.atan2(dz, dx);
              const flute = 1 + 0.2 * noise(around * 3.1, b.h) + 0.09 * noise(around * 11, b.rad) + 0.05 * noise(around * 27, 3);
              const u = dist / (b.rad * flute);
              const talus = b.h * 0.34 * clamp01(1 - (u - 1) / 2.1) ** 1.7;
              const wall = b.h * (0.3 * (1 - step(1.08, 1.22, u)) + 0.7 * (1 - step(0.93, 1.02, u)));
              h = Math.max(h, talus + 8 * rough, wall > 0 ? wall + 5 * rough : 0);
            }
            return h * edge;
          },
        }, { rock: '#8c331a', rock2: '#bd622f', veg: '#6a5a34', vegLine: 55, vegAmt: 0.75, strata: 1, haze: 0.17, bump: 0.55, mist: 0.2, tint: [1.04, 0.95, 0.9] }, -20);
        this.range(l, {
          r0: 2200, r1: 2850, na: 900, nr: 30,
          height: (x, z, th, t) => {
            const n = fbm(x / 600 + 9, z / 600, 5);
            return step(0, 0.15, t) * step(1, 0.8, t) * sunGap(th, 0.5)
              * (30 + 60 * step(-0.15, 0.15, n) + 110 * step(0.08, 0.14, n) + 80 * step(0.26, 0.31, n) + 14 * fbm(x / 80, z / 80));
          },
        }, { rock: '#8a4a3a', rock2: '#a86c50', strata: 0.7, haze: 0.48, bump: 0.45, mist: 0.35, tint: [1.02, 0.96, 0.94] }, -30);
      },

      euCoast: (l) => {
        // limestone headlands falling into the sea
        this.range(l, {
          r0: 1250, r1: 2150, na: 1080, nr: 44,
          height: (x, z, th, t) => {
            const land = inland(th + 0.16 * fbm(x / 260, z / 260, 4));
            const h = crest(t, x, z) * (26 + 270 * ridged(x / 620, z / 620) ** 1.4);
            return land > 0 ? h * (0.35 + 0.65 * land) * step(0, 0.12, land) : 0;
          },
        }, { rock: '#b7a488', rock2: '#8f7c63', veg: '#3d4e27', vegLine: 420, vegAmt: 0.95, haze: 0.34, bump: 1 }, -20);
        this.range(l, {
          r0: 2250, r1: 2750, na: 720, nr: 20,
          height: (x, z, th, t) => crest(t, x, z) * (ridged(x / 500, z / 500) * 260 - 20)
            * Math.max(inland(th + 0.5), 0.55 * Math.exp(-((angle(th, -152 * DEG) / 0.24) ** 2))),
        }, { rock: '#8d8478', veg: '#3a4a30', vegLine: 300, vegAmt: 0.7, haze: 0.6, bump: 0.6 }, -30);
      },

      euCity: (l) => {
        this.skyline(l, {
          seed: 23, count: 420, height: [13, 40], width: [16, 42], spires: 0.025, haze: 0.46, near: 1150, depth: 700, roofs: 'pitched',
          colours: ['#cdbfa4', '#d8ccb4', '#b9ab94', '#8f939c', '#c4b39b'],
        });
        this.range(l, {
          r0: 2050, r1: 2700, na: 600, nr: 12,
          height: (x, z, th, t) => crest(t, x, z) * sunGap(th, 0.4) * (28 + 60 * Math.max(0, fbm(x / 560, z / 560) + 0.25)),
        }, { rock: '#6e7280', veg: '#35482f', vegLine: 300, vegAmt: 1, haze: 0.64, bump: 0.5 }, -30);
        this.landmark(l, eiffel(), -85.5, 1020, 0.2);
      },

      euAlps: (l) => {
        this.range(l, {
          r0: 1220, r1: 1950, na: 1080, nr: 40,
          height: (x, z, th, t) => {
            const wx = x + 90 * fbm(z / 300, x / 300, 3), wz = z + 90 * fbm(x / 300, z / 300 + 7, 3);
            return crest(t, x, z) * sunGap(th, 0.45) * (20 + 250 * ridged(wx / 480, wz / 480)) * (0.85 + 0.3 * fbm(x / 800, z / 800, 2));
          },
        }, {
          rock: '#5d5f63', rock2: '#7c776e', veg: '#22361d', vegLine: 170, vegAmt: 1, snowLine: 240, snowAmt: 1,
          haze: 0.24, bump: 1.1,
        }, -20);
        this.range(l, {
          r0: 1900, r1: 2900, na: 1080, nr: 56,
          height: (x, z, th, t) => {
            const wx = x + 150 * fbm(z / 420, x / 420, 3), wz = z + 150 * fbm(x / 420, z / 420 + 7, 3);
            const tall = 1 + 0.45 * Math.exp(-((angle(th, -76 * DEG) / 0.13) ** 2)) + 0.25 * Math.exp(-((angle(th, -101 * DEG) / 0.1) ** 2));
            return crest(t, x, z) * sunGap(th, 0.38) * (50 + 470 * ridged(wx / 640 + 3, wz / 640) ** 1.25) * tall;
          },
        }, {
          rock: '#4f535c', rock2: '#716e6a', snowLine: 285, snowAmt: 1, streak: 0.85, haze: 0.4, bump: 1.25,
        }, -30);
      },

      jpLand: (l) => {
        // soft wooded ridges, one behind another
        this.range(l, {
          r0: 1220, r1: 1750, na: 900, nr: 22,
          height: (x, z, th, t) => inland(th) * crest(t, x, z) * sunGap(th, 0.6)
            * (18 + 120 * Math.max(0, fbm(x / 430, z / 430, 4) + 0.28)) * (1 - 0.55 * Math.exp(-((angle(th, -76 * DEG) / 0.22) ** 2))),
        }, { rock: '#4a5648', rock2: '#5c6050', veg: '#213a26', vegLine: 500, vegAmt: 1, haze: 0.33, bump: 0.55 }, -20);
        this.range(l, {
          r0: 1750, r1: 2250, na: 900, nr: 22,
          height: (x, z, th, t) => inland(th + 0.25) * crest(t, x, z) * sunGap(th, 0.5)
            * (40 + 190 * Math.max(0, fbm(x / 520 + 5, z / 520, 4) + 0.22)) * (1 - 0.5 * Math.exp(-((angle(th, -72 * DEG) / 0.25) ** 2))),
        }, { rock: '#48566a', veg: '#2a4050', vegLine: 500, vegAmt: 1, haze: 0.53, bump: 0.5 }, -28);
        // Mount Fuji
        const az = -71 * DEG, dist = 2550, cx = Math.cos(az) * dist, cz = Math.sin(az) * dist, R = 1420, H = 660;
        this.range(l, {
          cx, cz, r0: 0, r1: R, na: 720, nr: 110,
          height: (x, z, th, t) => {
            const u = t + 0.018 * noise(th * 5, t * 9) * step(0, 0.2, t);
            const flank = H * Math.max(0, 1 - u) ** 1.78;
            const summit = H * (1 - 0.07) ** 1.78;
            let h = Math.min(flank, summit + 11 * noise(Math.cos(th) * 4, Math.sin(th) * 4) + 6 * noise(Math.cos(th) * 13, Math.sin(th) * 13));
            if (t < 0.055) h -= 22 * (1 - (t / 0.055) ** 2); // the crater
            const gully = (1 - Math.abs(noise(Math.cos(th) * 17 + noise(t * 8, th) * 0.6, Math.sin(th) * 17))) ** 3;
            h -= gully * 13 * step(0.08, 0.2, t) * step(0.75, 0.3, t);
            h += 14 * fbm(x / 170, z / 170, 4) * step(0.1, 0.4, t);
            return h * step(1, 0.9, t);
          },
        }, {
          rock: '#3f3a48', rock2: '#56464a', veg: '#1c3022', vegLine: 140, vegAmt: 0.9,
          snowLine: H * 0.6, snowAmt: 1, haze: 0.42, bump: 0.3, axis: [cx, cz], mist: 0.6,
        }, -32);
      },

      jpCity: (l) => {
        this.skyline(l, {
          seed: 37, count: 360, height: [18, 170], width: [16, 36], spires: 0.02, haze: 0.42, near: 1100,
          colours: ['#aab0b8', '#c6c1b8', '#8b939f', '#9d8f88', '#d5d3ce'],
        });
        this.range(l, {
          r0: 2000, r1: 2600, na: 600, nr: 12,
          height: (x, z, th, t) => crest(t, x, z) * sunGap(th, 0.4) * (30 + 110 * Math.max(0, fbm(x / 500, z / 500) + 0.22)),
        }, { rock: '#56627a', veg: '#2d4250', vegLine: 400, vegAmt: 1, haze: 0.62, bump: 0.45 }, -30);
        this.landmark(l, tokyoTower(), -83.5, 950, 0.18);
      },

      // dark basalt ranges with snow in the gullies
      isLand: (l) => this.iceland(l, (th) => inland(th), 0),
      isBay: (l) => this.iceland(l, (th) => 1 - inland(th), 3),

      isGlacier: (l) => {
        const az = -77 * DEG, dist = 2250, cx = Math.cos(az) * dist, cz = Math.sin(az) * dist, R = 900;
        this.range(l, {
          cx, cz, r0: 0, r1: R, na: 600, nr: 80,
          height: (x, z, th, t) => {
            const u = t * (1 + 0.3 * fbm(x / 260, z / 260, 4));
            const dome = Math.max(0, 1 - u * u) ** 0.8 * 330;
            return (dome + 34 * fbm(x / 190, z / 190, 4) * step(0.05, 0.4, t) + 70 * ridged(x / 330, z / 330, 5) * step(0.35, 0.7, t)) * step(1, 0.8, t);
          },
          ice: (x, z, h) => step(95, 165, h + 85 * fbm(x / 130, z / 130, 4)
            + 90 * Math.exp(-(((x - cx * 0.72) ** 2 + (z - cz * 0.72) ** 2) / 130 ** 2))),
        }, { rock: '#26272a', rock2: '#3a3634', veg: '#545f1c', vegLine: 75, vegAmt: 0.8, snowLine: 260, snowAmt: 1, haze: 0.3, bump: 0.6 }, -31);
      },

      boats: (l) => {
        const r = random(5), count = 7;
        const mesh = new THREE.InstancedMesh(boat(), this.far(l, 0.14, { side: THREE.DoubleSide }), count);
        mesh.frustumCulled = false;
        mesh.renderOrder = -2;
        l.group.add(mesh);
        const fleet = Array.from({ length: count }, (_, i) => ({
          d: -(120 + r() * 420), z: (i / count) * 1700 + r() * 150, yaw: r() * TAU, size: 0.85 + r() * 0.6, phase: r() * TAU,
        }));
        const dummy = new THREE.Object3D();
        l.tick = (t) => {
          fleet.forEach((b, i) => {
            const z = ((b.z + this.travel) % 1700) - 1300;
            const fade = step(-1300, -1150, z) * step(400, 300, z);
            dummy.position.set(b.d, 0.25 + 0.2 * Math.sin(t * 1.1 + b.phase), z);
            dummy.rotation.set(0.02 * Math.sin(t * 0.9 + b.phase), b.yaw, 0.06 * Math.sin(t * 0.7 + b.phase * 2));
            dummy.scale.setScalar(b.size * Math.max(0.001, fade));
            dummy.updateMatrix();
            mesh.setMatrixAt(i, dummy.matrix);
          });
          mesh.instanceMatrix.needsUpdate = true;
        };
      },

      gulls: (l) => {
        const g = gullGeometry();
        const centre = { value: V(0, 0, 0) }, travel = { value: 0 };
        const material = this.material(l, {
          vertexShader: GULL_VS, fragmentShader: GULL_FS, side: THREE.DoubleSide,
          uniforms: { uCenter: centre, uTravel: travel },
        });
        this.add(l, instanced({ position: [g.pos, 3], wing: [g.wing, 1] }, null, 16, 9), material, 1);
        l.tick = (t, ctx) => {
          centre.value.set(ctx.camera.position.x, ctx.roadY, ctx.camera.position.z);
          travel.value = this.travel % 300000;
        };
      },

      petals: (l) => {
        const plane = new THREE.PlaneGeometry(1, 1);
        const centre = { value: V(0, 0, 0) }, travel = { value: 0 };
        const material = this.material(l, {
          vertexShader: PETAL_VS, fragmentShader: PETAL_FS, side: THREE.DoubleSide, depthWrite: false,
          uniforms: { uCenter: centre, uTravel: travel, uColor: { value: C('#ff94b8') } },
        });
        this.add(l, instanced({ position: [plane.attributes.position.array, 3], uv: [plane.attributes.uv.array, 2] },
          plane.index, 650, 61), material, 5);
        l.tick = (t, ctx) => {
          centre.value.copy(ctx.camera.position);
          travel.value = this.travel % 56000;
        };
      },
    };
  }

  // far scenery of a destination: build(api) with range(), skyline(), landmark()
  setPlace(build, life = null) {
    const old = this.layers.place;
    if (old) {
      this.root.remove(old.group);
      old.group.traverse((o) => { o.geometry?.dispose(); o.material?.dispose?.(); });
      delete this.layers.place;
    }
    for (const name of ['gulls', 'petals']) {
      if (life?.includes(name) && !this.layers[name]) this.build(name);
      if (this.layers[name]) this.layers[name].always = life ? (life.includes(name) ? 1 : 0) : undefined;
    }
    if (!build) return;
    const layer = { group: new THREE.Group(), fades: [], solid: [], fade: 1, always: 1 };
    this.root.add(layer.group);
    this.layers.place = layer;
    build({
      range: (shape, look, order = -20) => this.range(layer, shape, look, order),
      skyline: (options) => this.skyline(layer, options),
      landmark: (geometry, azimuth, distance, haze = 0.2, y = 0) => this.landmark(layer, geometry, azimuth, distance, haze, y),
      dress, beam, latticeTower, crest, inland, sunGap, fbm, noise, ridged, step, angle, DEG, THREE, mergeGeometries,
    });
  }

  iceland(layer, mask, seed) {
    const basalt = (h) => { const s = h / 34, f = s - Math.floor(s); return (Math.floor(s) + step(0.35, 0.95, f)) * 34; };
    this.range(layer, {
      r0: 1230, r1: 1980, na: 1080, nr: 40,
      height: (x, z, th, t) => {
        const m = mask(th);
        if (m <= 0) return 0;
        const h = crest(t, x, z) * sunGap(th, 0.55) * (16 + 250 * ridged(x / 610 + seed, z / 610) ** 1.15);
        return (h * 0.45 + basalt(h) * 0.55) * m;
      },
    }, {
      rock: '#232427', rock2: '#3b3532', veg: '#59651d', vegLine: 85, vegAmt: 0.85, snowLine: 205, snowAmt: 1, streak: 1,
      trees: 0, strata: 0.3, haze: 0.27, bump: 0.95,
    }, -20);
    this.range(layer, {
      r0: 2150, r1: 2800, na: 720, nr: 24,
      height: (x, z, th, t) => crest(t, x, z) * sunGap(th, 0.4) * mask(th) * (40 + 300 * ridged(x / 700 + seed + 8, z / 700)),
    }, { rock: '#343a46', rock2: '#454652', snowLine: 165, snowAmt: 1, streak: 1, haze: 0.52, bump: 0.8 }, -30);
  }

  update(ctx) {
    const { dt, t, camera, region, weights, sky, speed = 0, wet = 0, murk = 0 } = ctx;
    const night = sky.night, dark = step(0.3, 1, night), u = this.u;
    u.uTime.value = t % 3600;
    u.uSunDir.value.copy(sky.sunDir);
    // under cloud the direct sun goes
    const cloud = ctx.cloud ?? step(0, 0.3, murk);
    u.uSunCol.value.copy(sky.light).multiplyScalar((2.3 + (0.2 - 2.3) * dark) * (1 - 0.88 * cloud));
    u.uAmb.value.setRGB(0.3, 0.43, 0.72).lerp(sky.fog, 0.3).multiplyScalar(1 - 0.93 * dark);
    u.uNight.value = night;
    u.uGlow.value = step(0.15, 1, night);
    u.uWet.value = wet;
    u.uMurk.value = murk;
    // weather sits on the land as well as in front of it: a low deck hides the tops on a closed grey day,
    // morning mist lies in the valleys, snow that covers the road covers the hills
    const low = clamp01(wet * 0.6 + murk * 0.8);
    u.uCloudAmt.value = step(0.8, 1, cloud) * (0.3 + 0.7 * low);
    u.uCloudBase.value = 520 - 300 * low;
    u.uMistBank.value = skyUniforms.uMist.value;
    u.uCover.value = sky.cover ?? 0;
    this.travel += speed * dt;
    this.root.position.set(camera.position.x, 0, camera.position.z);

    // build everything this region can show up front, so nothing hitches mid drive
    const jumped = region !== this.region || weights.some((w, i) => Math.abs(w - this.weights[i]) > 0.4);
    this.weights = [...weights];
    if (region !== this.region) {
      this.region = region;
      for (const name of Object.keys(SHOW)) if (BELONGS[region]?.test(name) && !this.layers[name]) this.build(name);
    }

    const k = jumped ? 1 : 1 - Math.exp(-dt * 2.2);
    for (const [name, layer] of Object.entries(this.layers)) {
      // layers a destination asked for stay on; the built-in ones follow region and scenery
      const target = layer.always !== undefined ? layer.always * (name === 'gulls' ? 1 - wet : 1)
        : Math.min(1, SHOW[name](region, weights, wet));
      layer.fade += (target - layer.fade) * k;
      if (Math.abs(target - layer.fade) < 0.004) layer.fade = target;
      const swallowed = name !== 'petals' && murk > 0.99;
      layer.group.visible = layer.fade > 0.003 && !swallowed;
      if (!layer.group.visible) continue;
      for (const f of layer.fades) f.value = layer.fade;
      for (const m of layer.solid) m.depthWrite = layer.fade > 0.35; // a faint layer must not punch holes
      layer.tick?.(t, ctx);
    }
  }
}
