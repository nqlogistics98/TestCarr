// Far scenery and things in the air: mountain ranges, distant landmarks, boats, gulls, aurora and
// sakura petals. Ranges ride along with the camera in x/z. Rain and snow live in weather.js.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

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

/* ---------- shared shader code ---------- */
const HEAD = /* glsl */`
  uniform vec3 uSunDir, uSunCol, uAmb, uHazeCol, uFogCol;
  uniform float uNight, uGlow, uTime, uWet, uMurk, uFade;
  float h21(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
  float vnoise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
    return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }
  vec3 hazeColour(vec3 view){
    float toSun = pow(max(dot(normalize(view.xz), normalize(uSunDir.xz)), 0.), 6.);
    return uHazeCol * (1. + .12*toSun*(1.-uGlow));
  }
  // thick weather swallows the farthest things first
  float murkAt(float dist){ return clamp(uMurk*(1.5 + .8*smoothstep(800., 2300., dist)), 0., 1.); }
  // A layer coming or going sinks into the haze first, so two scenes never show through each other.
  vec4 intoMurk(vec3 c, float dist){
    float m = murkAt(dist);
    c = mix(c, uHazeCol, 1. - uFade);
    return vec4(mix(c, uFogCol, m), smoothstep(0., .55, uFade) * (1. - smoothstep(.72, 1., m)));
  }
`;
const END = /* glsl */`
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
`;

/* ---------- mountains ---------- */
const MOUNTAIN_VS = /* glsl */`
  attribute vec3 data;
  varying vec3 vP, vN, vD, vView;
  void main(){
    vP = position; vN = normal; vD = data;
    vec4 w = modelMatrix * vec4(position, 1.);
    vView = w.xyz - cameraPosition;
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;
const MOUNTAIN_FS = /* glsl */`
  ${HEAD}
  uniform vec3 uRock, uRock2, uVeg, uSnow, uIce;
  uniform float uVegLine, uVegAmt, uSnowLine, uSnowAmt, uStreak, uStrata, uHaze, uBump, uRadial, uMist;
  uniform vec3 uTint;
  uniform vec2 uAxis;
  varying vec3 vP, vN, vD, vView;

  float h31(vec3 p){ p = fract(p*.3183099 + .1); p *= 17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
  // value noise in x, gradient in yzw
  vec4 noised(vec3 x){
    vec3 i = floor(x), w = fract(x);
    vec3 u = w*w*(3.-2.*w), du = 6.*w*(1.-w);
    float a=h31(i), b=h31(i+vec3(1,0,0)), c=h31(i+vec3(0,1,0)), d=h31(i+vec3(1,1,0));
    float e=h31(i+vec3(0,0,1)), f=h31(i+vec3(1,0,1)), g=h31(i+vec3(0,1,1)), h=h31(i+vec3(1,1,1));
    float k1=b-a, k2=c-a, k3=e-a, k4=a-b-c+d, k5=a-c-e+g, k6=a-b-e+f, k7=-a+b+c-d+e-f-g+h;
    return vec4(a+k1*u.x+k2*u.y+k3*u.z+k4*u.x*u.y+k5*u.y*u.z+k6*u.z*u.x+k7*u.x*u.y*u.z,
      du*vec3(k1+k4*u.y+k6*u.z+k7*u.y*u.z, k2+k5*u.z+k4*u.x+k7*u.z*u.x, k3+k6*u.x+k5*u.y+k7*u.x*u.y));
  }

  void main(){
    float dist = length(vView);
    if (murkAt(dist) >= .998) discard;
    vec3 base = normalize(vN);
    // fine gullies and ridges as a bumped normal
    vec3 grad = vec3(0.);
    float freq = 1./95., amp = .55;
    for (int i = 0; i < 3; i++) {
      vec4 n = noised(vP * freq * vec3(1., .55, 1.));
      float s = n.x*2. - 1.;
      grad += amp * (-s / sqrt(s*s + .03)) * n.yzw * vec3(1., .55, 1.);
      freq *= 2.3; amp *= .65;
    }
    vec3 nrm = normalize(base - (grad - base*dot(base, grad)) * uBump);

    float n1 = noised(vP*.006).x, n2 = noised(vP*.028).x, n3 = noised(vP*.11).x;
    vec3 col = mix(uRock, uRock2, smoothstep(.32, .68, n1 + (n2-.5)*.5));
    col *= .8 + .4*n3;
    if (uStrata > 0.) {
      float y = vP.y + (noised(vP*.004).x - .5)*34.;
      float band = noised(vec3(y*.085, 3.5, 7.1)).x;
      float thin = noised(vec3(y*.31, 9.2, 1.7)).x;
      col = mix(col, col*vec3(1.55, 1.35, 1.15), smoothstep(.55, .72, band)*uStrata);
      col *= 1. - uStrata*(.45*smoothstep(.6, .8, thin) + .3*smoothstep(.45, .25, band));
      // vertical weathering on the cliffs
      col *= 1. - uStrata*.35*smoothstep(.55, .85, noised(vP*vec3(.075, .006, .075)).x)*(1. - smoothstep(.5, .9, base.y));
    }
    // forest and grass on the gentler lower slopes
    float veg = uVegAmt * smoothstep(uVegLine+35., uVegLine-45., vP.y + (n2-.5)*90. + (n1-.5)*60.)
      * smoothstep(.42, .72, nrm.y + (n1-.5)*.35);
    col = mix(col, uVeg * (.55 + .55*n2 + .35*n3), veg);

    // snow settles on ledges, stays in gullies
    float snow = uSnowAmt * smoothstep(-22., 30., vP.y - uSnowLine + (n1-.5)*130. + (n2-.5)*70.)
      * smoothstep(.34, .6, nrm.y + (n2-.5)*.4 + (vP.y - uSnowLine)*.0006);
    if (uRadial > .5) {
      vec2 d = vP.xz - uAxis, f = normalize(-uAxis); // the seam of the angle faces away
      float a = atan(d.x*f.y - d.y*f.x, dot(d, f));
      float wide = noised(vec3(a*13., vP.y*.004, 1.7)).x, thin = noised(vec3(a*46., vP.y*.009, 5.1)).x;
      float fingers = smoothstep(.4, .85, wide)*.7 + smoothstep(.45, .85, thin)*.5;
      float edge = uSnowLine + 55. - fingers*200. + (n1-.5)*80. + (n2-.5)*45.;
      snow = smoothstep(-12., 16., vP.y - edge);
      float rib = smoothstep(.6, .8, noised(vec3(a*30., vP.y*.008, 9.)).x);
      snow *= 1. - .85*rib*smoothstep(uSnowLine + 130., uSnowLine - 30., vP.y);
      snow *= .93 + .07*smoothstep(.2, .6, thin);
    }
    if (uStreak > 0.) {
      vec3 q = vP*vec3(.042, .0045, .042);
      float s = noised(q).x + (noised(q*2.7 + 9.).x - .5)*.55;
      float reach = smoothstep(uSnowLine*.3, uSnowLine*1.05, vP.y);
      snow = max(snow, uStreak * smoothstep(.7 - .24*reach, .76 - .22*reach, s) * smoothstep(.05, .3, reach));
    }
    snow = max(snow, vD.z * smoothstep(.2, .5, nrm.y + (n2-.5)*.3));
    vec3 snowCol = uSnow * (.9 + .1*n2);
    if (vD.z > 0.) {
      float crev = smoothstep(.62, .78, noised(vP*vec3(.028, .085, .028) + n1*4.).x);
      snowCol = mix(snowCol, uIce, vD.z * (crev*.85 + (1. - smoothstep(60., 190., vP.y))*.45));
    }
    col = mix(col, snowCol, clamp(snow, 0., 1.));
    col *= 1. - uWet*.25;

    float sunSlope = uSunDir.y / max(length(uSunDir.xz), .001);
    float lit = smoothstep(vD.x - .05, vD.x + .05, sunSlope);
    float diff = max(dot(nrm, uSunDir), 0.) * lit * (1. - uWet*.7);
    float open = clamp(vD.y + (n3-.5)*.2, 0., 1.);
    vec3 c = col * (uSunCol*diff + uAmb*(.5 + .5*nrm.y)*open);

    // aerial perspective, thicker down in the valleys
    float haze = uHaze + (1. - uHaze)*uMist*smoothstep(150., 5., vP.y);
    haze = mix(haze, 1., smoothstep(14., -5., vP.y));
    haze = clamp(haze + uWet*.28, 0., 1.);
    c = mix(c, hazeColour(vView)*uTint, haze);
    gl_FragColor = intoMurk(c, dist);
    ${END}
  }
`;

const HORIZON_STEPS = [14, 30, 50, 75, 105, 145, 195, 260, 340, 440];

// A heightfield on a polar grid: rings around the camera, or single massifs.
function polar({ cx = 0, cz = 0, r0, r1, na, nr, height, ice }) {
  const cols = na + 1, count = (nr + 1) * cols;
  const H = new Float32Array(count), I = new Float32Array(count);
  for (let j = 0; j <= nr; j++) {
    const t = j / nr, r = r0 + (r1 - r0) * t;
    for (let i = 0; i <= na; i++) {
      const k = j * cols + i;
      if (i === na) { H[k] = H[j * cols]; I[k] = I[j * cols]; continue; }
      const th = (i / na) * TAU, x = cx + r * Math.cos(th), z = cz + r * Math.sin(th);
      H[k] = Math.max(0, height(x, z, th, t));
      if (ice) I[k] = ice(x, z, H[k]);
    }
  }
  const sample = (x, z) => {
    const r = Math.hypot(x - cx, z - cz);
    if (r <= r0 || r >= r1) return 0;
    let th = Math.atan2(z - cz, x - cx);
    if (th < 0) th += TAU;
    const fj = ((r - r0) / (r1 - r0)) * nr, fi = (th / TAU) * na;
    const j = Math.min(nr - 1, fj | 0), i = Math.min(na - 1, fi | 0), v = fj - j, u = fi - i, k = j * cols + i;
    return (H[k] * (1 - u) + H[k + 1] * u) * (1 - v) + (H[k + cols] * (1 - u) + H[k + cols + 1] * u) * v;
  };

  const pos = new Float32Array(count * 3), data = new Float32Array(count * 3), idx = [];
  const sx = Math.cos(SUN_AZ), sz = Math.sin(SUN_AZ);
  for (let j = 0; j <= nr; j++) {
    const r = r0 + ((r1 - r0) * j) / nr;
    for (let i = 0; i <= na; i++) {
      const k = j * cols + i, th = ((i % na) / na) * TAU;
      const x = cx + r * Math.cos(th), z = cz + r * Math.sin(th);
      pos.set([x, BASE + H[k], z], k * 3);
      // skyline towards the sun, for long mountain shadows
      let horizon = -0.2;
      if (H[k] > 0) for (const s of HORIZON_STEPS) horizon = Math.max(horizon, (sample(x + sx * s, z + sz * s) - H[k]) / s);
      const at = (dj, di) => H[Math.min(nr, Math.max(0, j + dj)) * cols + ((i + di + na) % na)];
      const around = (at(-2, 0) + at(2, 0) + at(0, -3) + at(0, 3)) / 4;
      data.set([horizon, Math.min(1, Math.max(0.35, 1 - (around - H[k]) * 0.035)), I[k]], k * 3);
    }
  }
  for (let j = 0; j < nr; j++) {
    for (let i = 0; i < na; i++) {
      const a = j * cols + i, b = a + cols, c = a + 1, d = b + 1;
      if (H[a] + H[b] + H[c] + H[d] < 1) continue; // nothing above the sea here
      idx.push(a, c, b, b, c, d);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('data', new THREE.BufferAttribute(data, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  const n = g.attributes.normal;
  for (let j = 0; j <= nr; j++) { // close the seam
    const a = j * cols, b = a + na;
    const v = V(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize();
    n.setXYZ(a, v.x, v.y, v.z); n.setXYZ(b, v.x, v.y, v.z);
  }
  return g;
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
  varying vec3 vW, vN, vTint, vGlow, vLocal;
  varying float vSeed;
  void main(){
    mat4 m = modelMatrix;
    vSeed = 0.; vTint = tint; vGlow = glow; vLocal = position;
    #ifdef USE_INSTANCING
      m = modelMatrix * instanceMatrix;
      vSeed = floor(instanceMatrix[3].x*.13 + instanceMatrix[3].z*.71);
      vLocal = position * vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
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
  varying vec3 vW, vN, vTint, vGlow, vLocal;
  varying float vSeed;
  void main(){
    vec3 n = normalize(vN);
    if (!gl_FrontFacing) n = -n;
    float diff = max(dot(n, uSunDir), 0.) * (1. - uWet*.7);
    vec3 c = vTint * (uSunCol*diff + uAmb*(.7 + .3*n.y));
    vec3 light = vGlow;
    if (uWindows > .5 && abs(n.y) < .5) {
      vec2 g = vec2(vLocal.x + vLocal.z, vLocal.y) / vec2(5.5, 5.);
      vec2 f = fract(g), id = floor(g);
      float pane = step(.2, f.x)*step(f.x, .8)*step(.3, f.y)*step(f.y, .75);
      c *= 1. - .35*pane;
      float on = step(.68, h21(id + vSeed*1.37));
      light += pane * on * mix(vec3(1.5, .95, .45), vec3(.7, .95, 1.4), step(.8, h21(id.yx + vSeed))) * 1.1;
    }
    vec3 view = vW - cameraPosition;
    float haze = clamp(uHaze + smoothstep(28., -4., vW.y)*.4 + uWet*.28, 0., 1.);
    c = mix(c, hazeColour(view), haze);
    c += light * uGlow * (1. - haze*.45);
    gl_FragColor = intoMurk(c, length(view));
    if (gl_FragColor.a < .004) discard;
    ${END}
  }
`;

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

function bridge() {
  const red = C('#b9361c'), stone = C('#8a8178'), parts = [];
  const lamp = [2.4, 1.6, 0.7], wash = [0.3, 0.07, 0.02];
  const T = 200, END_X = 460, DECK = 44, TOP = 176, Z = 15;
  parts.push(block(END_X * 2, 7, Z * 2 + 4, 0, DECK, 0, red, wash));
  parts.push(block(END_X * 2, 1.4, Z * 2 + 6, 0, DECK + 7, 0, red, wash));
  for (let x = -END_X; x < END_X; x += 20) {
    for (const z of [-Z, Z]) parts.push(beam(V(x, DECK, z), V(x + 20, DECK + 7, z), 1.3, red, wash));
  }
  for (const tx of [-T, T]) {
    for (const z of [-Z, Z]) {
      parts.push(block(10, 88, 7, tx, 40, z, red, wash));
      parts.push(block(7.5, TOP - 84, 5.5, tx, (TOP + 84) / 2, z, red, wash));
    }
    for (const y of [28, 82, 118, 150, TOP - 4]) parts.push(block(6, 8, Z * 2, tx, y, 0, red, wash));
    parts.push(block(26, 16, Z * 2 + 22, tx, 0, 0, stone));
    parts.push(block(3, 3, 3, tx, TOP + 3, 0, red, [3, 0.1, 0.05]));
  }
  const cable = (x0, x1, y, z) => {
    const n = Math.round(Math.abs(x1 - x0) / 20);
    for (let i = 0; i < n; i++) {
      const a = x0 + ((x1 - x0) * i) / n, b = x0 + ((x1 - x0) * (i + 1)) / n;
      parts.push(beam(V(a, y(a), z), V(b, y(b), z), 2.6, red, wash));
      if (y(a) - DECK > 8) parts.push(beam(V(a, DECK, z), V(a, y(a), z), 1, red, wash));
    }
  };
  for (const z of [-Z, Z]) {
    cable(-T, T, (x) => DECK + 10 + (TOP - DECK - 10) * (x / T) ** 2, z);
    for (const s of [-1, 1]) {
      cable(s * T, s * END_X, (x) => { const u = (END_X - Math.abs(x)) / (END_X - T); return DECK + 4 + (TOP - DECK - 4) * u * u; }, z);
    }
  }
  for (let x = -END_X; x <= END_X; x += 38) parts.push(block(1.8, 1.8, 1.8, x, DECK + 10, Z + 2, stone, lamp));
  for (const x of [-END_X, -340, -270, 270, 340, END_X]) parts.push(block(8, DECK + 8, 18, x, DECK / 2 - 4, 0, stone));
  return mergeGeometries(parts);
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
const AURORA_VS = /* glsl */`
  uniform float uTime, uPhase, uRadius, uBase, uHeight;
  uniform vec2 uArc;
  varying vec2 vUv;
  void main(){
    vUv = uv;
    float u = uv.x;
    float a = mix(uArc.x, uArc.y, u) + sin(u*9. + uTime*.05 + uPhase)*.07;
    float r = uRadius + sin(u*19. - uTime*.09 + uPhase*3.)*130. + sin(u*7. + uTime*.06 + uPhase)*190.;
    float y = uBase + uv.y*uHeight + sin(u*11. + uTime*.07 + uPhase*2.)*150. + sin(u*4.3 - uTime*.035 + uPhase)*210.;
    vec3 p = vec3(cos(a)*r + cameraPosition.x, y, sin(a)*r + cameraPosition.z);
    gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
  }
`;
const AURORA_FS = /* glsl */`
  ${HEAD}
  uniform float uPhase, uPower;
  varying vec2 vUv;
  void main(){
    float u = vUv.x, v = vUv.y;
    float fold = vnoise(vec2(u*13. + uTime*.04, uPhase));
    float rays = vnoise(vec2(u*210. + fold*14. + v*3., uTime*.22 + uPhase)) * .7
               + vnoise(vec2(u*520. - uTime*.5, uPhase*3.)) * .3;
    float hem = .06 + .12*vnoise(vec2(u*16. - uTime*.05, uPhase*5.));
    float body = smoothstep(hem - .09, hem + .07, v) * exp(-max(v - hem, 0.)*(3.4 - 1.6*fold));
    float patches = smoothstep(.22, .72, vnoise(vec2(u*5.5 - uTime*.03, uPhase*7.)));
    float edge = smoothstep(0., .14, u) * smoothstep(1., .86, u) * smoothstep(1., .7, v);
    vec3 col = mix(vec3(.06, 1., .38), vec3(.05, .55, .55), smoothstep(.12, .4, v));
    col = mix(col, vec3(.42, .08, .62), smoothstep(.3, .78, v));
    float i = body * (.18 + 1.6*rays*rays) * (.15 + .85*patches) * edge * uPower * uFade
            * (1. - smoothstep(0., .48, uMurk));
    gl_FragColor = vec4(col * i, 1.);
    ${END}
  }
`;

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
    vec3 c = uColor * (uSunCol*.3*vShade + uAmb*1.1 + uHazeCol*.25 + vec3(.05)*uGlow);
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
    c = mix(c, uFogCol, clamp(uMurk*vDist/140., 0., 1.));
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
  usBridge: (r, w) => (r === 'usa' ? w[0] : 0),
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
  aurora: (r, w, wet, night) => (r === 'iceland' ? step(0.55, 1, night) * (1 - wet) : 0),
  petals: (r, w, wet) => (r === 'japan' ? w[2] * (1 - wet * 0.8) : 0),
};
const BELONGS = {
  usa: /^(us|boats|gulls)/, europe: /^(eu|boats|gulls)/, japan: /^(jp|boats|gulls|petals)/,
  iceland: /^(is|boats|gulls|aurora)/,
};

export class Backdrop {
  constructor(scene) {
    this.root = new THREE.Group();
    this.air = new THREE.Group();
    scene.add(this.root, this.air);
    this.u = {
      uSunDir: { value: V(0, 0.2, -1) }, uSunCol: { value: new THREE.Color() }, uAmb: { value: new THREE.Color() },
      uHazeCol: { value: new THREE.Color() }, uFogCol: { value: new THREE.Color() }, uNight: { value: 0 },
      uGlow: { value: 0 }, uTime: { value: 0 }, uWet: { value: 0 }, uMurk: { value: 0 },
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
      snowLine: 1e4, snowAmt: 0, streak: 0, strata: 0, haze: 0.35, bump: 0.9, axis: null, mist: 0.55, tint: [1, 1, 1], ...look,
    };
    const num = (v) => ({ value: v });
    const material = this.material(layer, {
      vertexShader: MOUNTAIN_VS, fragmentShader: MOUNTAIN_FS,
      uniforms: {
        uRock: num(C(o.rock)), uRock2: num(C(o.rock2)), uVeg: num(C(o.veg)), uSnow: num(C(o.snow)), uIce: num(C(o.ice)),
        uVegLine: num(o.vegLine), uVegAmt: num(o.vegAmt), uSnowLine: num(o.snowLine), uSnowAmt: num(o.snowAmt),
        uStreak: num(o.streak), uStrata: num(o.strata), uHaze: num(o.haze), uBump: num(o.bump),
        uRadial: num(o.axis ? 1 : 0), uMist: num(o.mist), uTint: num(V(...o.tint)), uAxis: num(new THREE.Vector2(...(o.axis || [0, 0]))),
      },
    });
    this.add(layer, polar(shape), material, order);
  }

  far(layer, haze, { windows = false, side = THREE.FrontSide } = {}) {
    return this.material(layer, {
      vertexShader: FAR_VS, fragmentShader: FAR_FS, side,
      uniforms: { uHaze: { value: haze }, uWindows: { value: windows ? 1 : 0 } },
    });
  }

  skyline(layer, { seed, count, height, width, colours, haze, spread = 1.45, near = 1180, depth = 620, spires = 0 }) {
    const r = random(seed);
    const geo = dress(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), C('#ffffff'));
    const mesh = new THREE.InstancedMesh(geo, this.far(layer, haze, { windows: true }), count);
    const m = new THREE.Matrix4();
    for (let i = 0; i < count; i++) {
      const th = -Math.PI / 2 + (r() + r() - 1) * spread, d = near + r() * depth;
      const tall = r() < spires, w = tall ? 9 : width[0] + r() * (width[1] - width[0]);
      const h = height[0] + r() ** 2.6 * (height[1] - height[0]) * Math.exp(-(((th + Math.PI / 2) / 0.9) ** 2)) + (tall ? 30 : 0);
      m.compose(V(Math.cos(th) * d, -4, Math.sin(th) * d), new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), r() * 0.7),
        V(w, h, w * (0.7 + r() * 0.6)));
      mesh.setMatrixAt(i, m);
      mesh.setColorAt(i, C(colours[(r() * colours.length) | 0]));
    }
    mesh.renderOrder = -6;
    mesh.frustumCulled = false;
    layer.group.add(mesh);
  }

  landmark(layer, geometry, azimuth, distance, haze, y = 0) {
    const mesh = this.add(layer, geometry, this.far(layer, haze), -5);
    mesh.position.set(Math.cos(azimuth * DEG) * distance, y, Math.sin(azimuth * DEG) * distance);
    return mesh;
  }

  build(name) {
    const layer = { group: new THREE.Group(), fades: [], solid: [], fade: 0 };
    (name === 'petals' || name === 'gulls' || name === 'aurora' ? this.air : this.root).add(layer.group);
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

      usBridge: (l) => {
        const mesh = this.landmark(l, bridge(), -119, 1150, 0.24);
        const az = -119 * DEG;
        mesh.rotation.y = Math.atan2(-Math.cos(az), -Math.sin(az)) + 0.22;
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
          seed: 23, count: 420, height: [13, 40], width: [16, 42], spires: 0.025, haze: 0.46, near: 1150, depth: 700,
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
          rock: '#5d5f63', rock2: '#7c776e', veg: '#22361d', vegLine: 165, vegAmt: 1, snowLine: 215, snowAmt: 1,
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
          rock: '#4f535c', rock2: '#6f6d6b', snowLine: 215, snowAmt: 1, streak: 0.85, haze: 0.38, bump: 1.25,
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
        const az = -71 * DEG, dist = 2500, cx = Math.cos(az) * dist, cz = Math.sin(az) * dist, R = 1150, H = 780;
        this.range(l, {
          cx, cz, r0: 0, r1: R, na: 720, nr: 110,
          height: (x, z, th, t) => {
            const u = t + 0.018 * noise(th * 5, t * 9) * step(0, 0.2, t);
            const flank = H * Math.max(0, 1 - u) ** 1.72;
            const summit = H * (1 - 0.078) ** 1.72;
            let h = Math.min(flank, summit + 9 * noise(Math.cos(th) * 5, Math.sin(th) * 5) + 7 * noise(th * 14, 3));
            if (t < 0.06) h -= 26 * (1 - (t / 0.06) ** 2); // the crater
            const gully = (1 - Math.abs(noise(Math.cos(th) * 17 + noise(t * 8, th) * 0.6, Math.sin(th) * 17))) ** 3;
            h -= gully * 17 * step(0.08, 0.2, t) * step(0.75, 0.3, t);
            h += 14 * fbm(x / 170, z / 170, 4) * step(0.1, 0.4, t);
            return h * step(1, 0.9, t);
          },
        }, {
          rock: '#453d4c', rock2: '#5d4a4c', veg: '#1f3424', vegLine: 150, vegAmt: 0.9,
          snowLine: H * 0.57, snowAmt: 1, haze: 0.31, bump: 0.3, axis: [cx, cz], mist: 0.45,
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

      aurora: (l) => {
        const geo = new THREE.PlaneGeometry(1, 1, 260, 14);
        for (const a of [
          { phase: 0.3, radius: 2850, base: 420, height: 900, arc: [-215, 35], power: 0.52 },
          { phase: 2.1, radius: 2900, base: 640, height: 760, arc: [-165, -20], power: 0.36 },
          { phase: 4.4, radius: 2950, base: 260, height: 620, arc: [-130, 75], power: 0.26 },
        ]) {
          const material = this.material(l, {
            vertexShader: AURORA_VS, fragmentShader: AURORA_FS, side: THREE.DoubleSide,
            depthWrite: false, blending: THREE.AdditiveBlending,
            uniforms: {
              uPhase: { value: a.phase }, uRadius: { value: a.radius }, uBase: { value: a.base }, uHeight: { value: a.height },
              uArc: { value: new THREE.Vector2(a.arc[0] * DEG, a.arc[1] * DEG) }, uPower: { value: a.power },
            },
          });
          this.add(l, geo, material, -40);
        }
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
      strata: 0.3, haze: 0.27, bump: 0.95,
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
    // under cloud the direct sun goes and the haze turns neutral
    const cloud = ctx.cloud ?? step(0, 0.3, murk);
    u.uSunCol.value.copy(sky.light).multiplyScalar((2.3 + (0.2 - 2.3) * dark) * (1 - 0.88 * cloud));
    u.uAmb.value.setRGB(0.3, 0.43, 0.72).lerp(sky.fog, 0.3).multiplyScalar(1 - 0.93 * dark);
    u.uHazeCol.value.setRGB(sky.fog.r * 0.86, sky.fog.g * 0.94, sky.fog.b * 1.08).lerp(sky.fog, cloud);
    u.uFogCol.value.copy(sky.fog);
    u.uNight.value = night;
    u.uGlow.value = step(0.15, 1, night);
    u.uWet.value = wet;
    u.uMurk.value = murk;
    this.travel += speed * dt;
    this.root.position.set(camera.position.x, 0, camera.position.z);

    // build everything this region can show up front, so nothing hitches mid drive
    const jumped = region !== this.region || weights.some((w, i) => Math.abs(w - this.weights[i]) > 0.4);
    this.weights = [...weights];
    if (region !== this.region) {
      this.region = region;
      for (const name of Object.keys(SHOW)) if (BELONGS[region].test(name) && !this.layers[name]) this.build(name);
    }

    const k = jumped ? 1 : 1 - Math.exp(-dt * 2.2);
    for (const [name, layer] of Object.entries(this.layers)) {
      const target = Math.min(1, SHOW[name](region, weights, wet, night)) * (name === 'aurora' ? 1 - cloud : 1);
      layer.fade += (target - layer.fade) * k;
      if (Math.abs(target - layer.fade) < 0.004) layer.fade = target;
      const swallowed = name !== 'petals' && (murk > 0.99 || (name === 'aurora' && murk >= 0.48));
      layer.group.visible = layer.fade > 0.003 && !swallowed;
      if (!layer.group.visible) continue;
      for (const f of layer.fades) f.value = layer.fade;
      for (const m of layer.solid) m.depthWrite = layer.fade > 0.35; // a faint layer must not punch holes
      layer.tick?.(t, ctx);
    }
  }
}
