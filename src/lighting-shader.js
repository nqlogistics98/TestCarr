// GLSL for the light field: street lamps, shop fronts, signs and vehicle lamps evaluated per pixel
// from a small data texture, plus their broken reflections on wet ground.
//
// The data texture is a 1-D grid along the road: row = a slice of world z, three texels per light:
//   a = position, range     b = colour * intensity, type     c = axis, parameter

export const SLOTS = 16;   // lights kept per slice
export const BINS = 160;   // slices
export const BIN = 6;      // metres per slice
export const REFS = 32;    // sources that can be mirrored in wet ground

const PARS = /* glsl */`
uniform highp sampler2D uLfData;
uniform vec4 uLfGrid;    // far edge of slice 0, 1/slice length, slices, lights per slice
uniform vec4 uLfAmb;     // street bounce light; w = road height at the camera
uniform vec4 uLfGlow;    // skyglow irradiance; w = road slope
uniform vec4 uLfMisc;    // specular on, reach in metres, time, road distance at z = 0
`;

const REFLECT_PARS = /* glsl */`
uniform vec4 uLfRefP[${REFS}];
uniform vec3 uLfRefC[${REFS}];
uniform vec4 uLfWetRef;  // sources in use, wet-ground strength, rain, water strength
float lfHash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float lfNoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(lfHash(i), lfHash(i + vec2(1, 0)), f.x), mix(lfHash(i + vec2(0, 1)), lfHash(i + vec2(1, 1)), f.x), f.y); }
`;

// Runs after three.js has added up its own lights, so it shares the material's colour and gloss.
const LIGHTS = (mirrored, retro, slots) => /* glsl */`
{
  vec3 lfP = cameraPosition + (vec4(-vViewPosition, 0.) * viewMatrix).xyz;
  vec3 lfN = inverseTransformDirection(normal, viewMatrix);
  vec3 lfV = normalize(cameraPosition - lfP);
  #ifdef STANDARD
    vec3 lfAlbedo = material.diffuseContribution;
  #else
    vec3 lfAlbedo = material.diffuseColor;
  #endif

  // light bouncing around a lit street from below and the glow of the town from above
  float lfDist = length(vViewPosition);
  float lfH = max(lfP.y - (uLfAmb.w + uLfGlow.w * (cameraPosition.z - lfP.z)), 0.);
  reflectedLight.indirectDiffuse += lfAlbedo * (uLfAmb.rgb * (.68 - .32 * lfN.y) * (.18 + .82 * exp(-lfH / 13.))
    * (1. - smoothstep(180., 500., lfDist)) + uLfGlow.rgb * (.55 + .45 * lfN.y));

  float lfRow = (uLfGrid.x - lfP.z) * uLfGrid.y;
  if (lfRow >= 0. && lfRow < uLfGrid.z && lfDist < uLfMisc.y) {
    int row = int(lfRow);
    int count = int(uLfGrid.w);
    float fade = 1. - smoothstep(uLfMisc.y * .75, uLfMisc.y, lfDist);
    #ifdef STANDARD
      float rough = max(material.roughness, .05);
      // glossy wet ground leaves sharp images to the mirror pass, so nothing is counted twice
      float sheen = ${mirrored ? 'smoothstep(.09, .46, material.roughness)' : '1.'};
      vec3 f0 = material.specularColorBlended;
      float NoV = max(dot(lfN, lfV), 1e-3);
    #endif
    #ifdef USE_CLEARCOAT
      vec3 ccN = inverseTransformDirection(clearcoatNormal, viewMatrix);
      float ccNoV = max(dot(ccN, lfV), 1e-3);
      float ccA = max(pow2(material.clearcoatRoughness), .004);
    #endif
    for (int i = 0; i < ${slots}; i++) {
      if (i >= count) break;
      vec4 a = texelFetch(uLfData, ivec2(i * 3, row), 0);
      if (a.w <= 0.) break;
      vec3 L = a.xyz - lfP;
      float d2 = dot(L, L), r2 = d2 / (a.w * a.w);
      if (r2 >= 1.) continue;
      vec4 b = texelFetch(uLfData, ivec2(i * 3 + 1, row), 0);
      vec4 c = texelFetch(uLfData, ivec2(i * 3 + 2, row), 0);
      float invD = inversesqrt(max(d2, 1e-4));
      vec3 Ld = L * invD;
      float window = 1. - r2 * r2;
      window *= window;
      // grazing headlamps would turn every bump of a normal map into glitter: soften it for them
      float NoL = dot(b.w > 1.5 ? normalize(mix(lfN, vec3(0., max(lfN.y, 0.), 0.) + lfN * .2, .45 * max(lfN.y, 0.))) : lfN, Ld);
      float E, size;
      if (b.w < .5) {
        // street lantern: a cut-off luminaire that throws its light wide along the road
        float down = Ld.y;
        float shape = smoothstep(.14, .55, down) / pow(max(down, .5), 1.35) + .025;
        E = window * shape / (d2 + 3.);
        size = .35;
      } else if (b.w < 1.5) {
        // shop front, sign, lantern or tail lamp: a glowing patch facing c.xyz, c.w = how one-sided.
        // The fraction of b.w carries its radius, which stops the light spiking right next to it.
        float facing = max(dot(-Ld, c.xyz) * .88 + .12, 0.);
        size = (b.w - 1.) * 10.;
        E = window * mix(1., facing, c.w) / (d2 + size * size + .25);
        size = max(size, .15);
      } else {
        // dipped headlamps: flat cut-off, a step up toward the kerb, hot spot just under it
        vec3 fw = c.xyz;
        vec3 v = -L;
        float ahead = dot(v, fw);
        if (ahead < .2) continue;
        vec3 rt = normalize(vec3(-fw.z, 0., fw.x));
        vec3 up = cross(rt, fw);
        float yaw = dot(v, rt) / ahead, pitch = dot(v, up) / ahead;
        float k = c.w; // +1 kerb on the right, -1 left-hand traffic
        float cut = -.008 + .05 * smoothstep(.0, .14, yaw * k);
        float under = 1. - smoothstep(cut - .008, cut + .012, pitch);
        float y1 = yaw - .03 * k, p1 = pitch + .03, p2 = pitch + .075, p3 = pitch + .2;
        float I = under * (exp(-y1 * y1 / .012 - p1 * p1 / .0006)
          + .11 * exp(-yaw * yaw / .17 - p2 * p2 / .0042)
          + .026 * exp(-yaw * yaw / 1.3 - p3 * p3 / .03))
          + .0035 * exp(-yaw * yaw / .5);
        E = window * I / (d2 + 5.);
        // asphalt's grit faces a low lamp far better than a flat plane would
        NoL = sign(NoL) * pow(abs(NoL), .45);
        size = .12;
      }
      if (NoL <= 0.) continue;
      vec3 irr = b.rgb * (E * fade);
      float spec = 1.;
      // the eye squeezes the huge range of a headlamp, bright near and faint far
      if (b.w > 1.5) {
        irr /= 1. + max(irr.r, max(irr.g, irr.b)) * NoL / 5.;
        // gritty asphalt hides the lit faces of its stones from anyone looking into the lamps
        irr *= .4 + .6 * smoothstep(-.7, .7, dot(lfV.xz, Ld.xz) / max(length(lfV.xz) * length(Ld.xz), 1e-3));
        spec = .12;
      }
      // and it squeezes harder on pale ground, so that snow never turns into a white hole
      irr /= 1. + dot(lfAlbedo, vec3(.33)) * max(irr.r, max(irr.g, irr.b)) * .3;
      reflectedLight.directDiffuse += irr * NoL * lfAlbedo * RECIPROCAL_PI;
      #ifdef STANDARD
      if (uLfMisc.x > .5 && sheen > .01) {
        vec3 H = normalize(Ld + lfV);
        float NoH = max(dot(lfN, H), 0.), VoH = max(dot(lfV, H), 0.);
        // widen the highlight by the lamp's own size so wet surfaces do not sparkle
        float al = min(rough * rough + size * invD * .5, 1.);
        float al2 = al * al;
        float den = NoH * NoH * (al2 - 1.) + 1.;
        float D = al2 / (PI * den * den);
        float Vis = .5 / max(NoL * (NoV * (1. - al) + al) + NoV * (NoL * (1. - al) + al), 1e-3);
        vec3 F = f0 + (1. - f0) * pow(1. - VoH, 5.);
        reflectedLight.directSpecular += min(irr * NoL * D * Vis * F, vec3(3.)) * sheen * spec;
      }
      #endif
      ${retro ? `
      // glass beads in paint and reflectors send a headlamp straight back at its driver
      if (b.w > 1.5) reflectedLight.directSpecular += irr * ${retro} * pow(max(dot(lfV, Ld), 0.), 24.);` : ''}
      #ifdef USE_CLEARCOAT
      {
        float ccNoL = max(dot(ccN, Ld), 0.);
        vec3 H = normalize(Ld + lfV);
        float NoH = max(dot(ccN, H), 0.), VoH = max(dot(lfV, H), 0.);
        float al = min(ccA + size * invD * .35, 1.), al2 = al * al;
        float den = NoH * NoH * (al2 - 1.) + 1.;
        float Vis = .5 / max(ccNoL * (ccNoV * (1. - al) + al) + ccNoV * (ccNoL * (1. - al) + al), 1e-3);
        clearcoatSpecularDirect += min(irr * ccNoL * (al2 / (PI * den * den)) * Vis * (.04 + .96 * pow(1. - VoH, 5.)), vec3(1.6));
      }
      #endif
    }
  }
}
`;

// Wet ground and water mirror bright things as long upright streaks, broken up by grain and ripples.
const MIRROR_FN = /* glsl */`
vec3 lfMirror(vec3 lfP, vec3 lfV, vec3 mirrorN, float rough, float rain){
  float s = mod(uLfMisc.w - lfP.z, 900.);
  vec2 q = vec2(lfP.x, s);
  float n1 = lfNoise(q * vec2(9., 3.1) + vec2(0., uLfMisc.z * rain * 5.));
  float n2 = lfNoise(q * vec2(2.3, .9) - vec2(uLfMisc.z * rain * 1.7, 0.));
  float n3 = lfNoise(q * vec2(21., 8.) + uLfMisc.z * rain * 9.);
  vec3 R = reflect(-lfV, mirrorN);
  R.y += (n1 - .5) * (.035 + .08 * rain) + (n2 - .5) * .03;
  R.x += (n3 - .5) * (.006 + .016 * rain) + (n2 - .5) * .006;
  R = normalize(R);
  float rh = max(length(R.xz), 1e-3);
  float fres = .02 + .98 * pow(1. - clamp(dot(lfV, mirrorN), 0., 1.), 5.);
  vec3 sum = vec3(0.);
  int count = int(uLfWetRef.x);
  for (int i = 0; i < ${REFS}; i++) {
    if (i >= count) break;
    vec3 L = uLfRefP[i].xyz - lfP;
    if (dot(L.xz, R.xz) <= 0.) continue;
    float d2 = dot(L, L), invD = inversesqrt(d2);
    float sz = uLfRefP[i].w * invD;
    float sh = .0035 + rough * .035 + sz * .7;
    float az = (L.x * R.z - L.z * R.x) / max(length(L.xz) * rh, 1e-3);
    float x = az * az / (sh * sh);
    if (x > 9.) continue;
    float sv = .025 + rough * .42 + sz * 1.8;
    float el = L.y * invD - R.y;
    float y = el * el / (sv * sv);
    if (y > 9.) continue;
    sum += uLfRefC[i] * (exp(-x - y) / (d2 * sh * sv * 3.14 + .35));
  }
  sum = sum / (1. + sum * .3);
  return sum * fres * (.55 + .9 * n1);
}
`;

const REFLECT = /* glsl */`
{
  vec3 lfP = cameraPosition + (vec4(-vViewPosition, 0.) * viewMatrix).xyz;
  vec3 lfN = inverseTransformDirection(normal, viewMatrix);
  float up = smoothstep(.75, .96, lfN.y);
  float gloss = (1. - smoothstep(.09, .46, material.roughness)) * up * uLfWetRef.y;
  if (gloss > .004) {
    vec3 mirrorN = normalize(mix(vec3(0., 1., 0.), lfN, .3));
    reflectedLight.directSpecular += lfMirror(lfP, normalize(cameraPosition - lfP), mirrorN, material.roughness, uLfWetRef.z) * gloss;
  }
}
`;

// For a custom water shader (a ShaderMaterial with a world position varying): lamps drawn on the water.
export function injectWaterMirror(shader, position = 'vW') {
  if (shader.fragmentShader.includes('lfMirror')) return true;
  const fs = shader.fragmentShader, hook = '#include <tonemapping_fragment>';
  if (!fs.includes(hook) || !new RegExp(`varying[^;]*\\b${position}\\b`).test(fs)) return false;
  const body = `{
    vec3 lfP = ${position};
    vec3 lfV = normalize(cameraPosition - lfP);
    float s = mod(uLfMisc.w - lfP.z, 900.);
    float t = uLfMisc.z;
    vec2 w = vec2(lfNoise(vec2(lfP.x * .9 + t * .35, s * .55)), lfNoise(vec2(lfP.x * .7, s * .8 - t * .3))) - .5;
    w += .5 * (vec2(lfNoise(vec2(lfP.x * 2.7 - t * .8, s * 2.1)), lfNoise(vec2(lfP.x * 2.2, s * 2.6 + t * .7))) - .5);
    float far = smoothstep(40., 300., length(cameraPosition - lfP));
    vec3 n = normalize(vec3(w.x * .09 * (1. - far), 1., w.y * .09 * (1. - far)));
    // longer streaks and more of them than on wet asphalt: open water is the better mirror
    gl_FragColor.rgb += min(lfMirror(lfP, lfV, n, .3 + far * .08, uLfWetRef.z) * uLfWetRef.w, vec3(1.3)) * gl_FragColor.a;
  }
  ${hook}`;
  const at = fs.indexOf('void main');
  shader.fragmentShader = 'uniform vec4 uLfMisc;\n' + REFLECT_PARS + MIRROR_FN
    + fs.slice(0, at) + fs.slice(at).replace(hook, body);
  return true;
}

// Windows of the modelled buildings: every household has its own lamps, some only a flickering TV.
const WINDOWS = /* glsl */`
{
  float cid = floor(vCell + .5);
  float facing = clamp(dot(normal, normalize(vViewPosition)), 0., 1.);
  if (cid > .5) {
    float h = fract(sin(cid * 12.9898 + floor(vSeed + .5) * 78.233) * 43758.5453);
    vec3 tint = vec3(1.);
    if (h < .07) tint = vec3(.42, .58, 1.) * (.75 + .35 * sin(uLfMisc.z * 6.3 + h * 900.) * sin(uLfMisc.z * 1.7 + h * 40.));
    else if (h < .34) tint = vec3(1.04, .82, .6);
    else if (h < .5) tint = vec3(.92, .98, 1.06);
    else if (h < .62) tint = vec3(1.1, .68, .42) * .7;
    totalEmissiveRadiance *= tint * (.42 + .95 * fract(h * 17.));
  } else if (cid > -.5) {
    totalEmissiveRadiance *= .5; // shop fronts were clipping to flat white
  }
  totalEmissiveRadiance *= 1. - .55 * pow(1. - facing, 3.); // glass mirrors more, shows less, edge on
}
`;

const TOWERS = /* glsl */`
{
  vec2 cellUv = floor(vEmissiveMapUv * 4.);
  float h = fract(sin(dot(cellUv, vec2(41.31, 289.17)) + floor(vSeed + .5) * 1.93) * 43758.5453);
  vec3 tint = h < .1 ? vec3(.62, .8, 1.15) : h < .42 ? vec3(1.06, .84, .62) : h < .55 ? vec3(.9, 1., 1.05) : vec3(1.);
  float facing = clamp(dot(normal, normalize(vViewPosition)), 0., 1.);
  totalEmissiveRadiance *= tint * (.55 + .7 * fract(h * 23.)) * (1. - .5 * pow(1. - facing, 3.));
}
`;

// road paint is the only bright thing on a road texture
const PAINT = 'smoothstep(.16, .34, dot(diffuseColor.rgb, vec3(.33))) * diffuseColor.rgb * .35';

export function injectLightField(shader, { mirrored = false, paint = false, retro = null, towers = false, slots = SLOTS } = {}) {
  if (shader.fragmentShader.includes('uLfData')) return true; // already wired in further up the chain
  let fs = shader.fragmentShader;
  if (!fs.includes('#include <lights_fragment_end>')) return false;
  let windows = '';
  if (/varying float[^;]*\bvCell\b/.test(fs)) windows = WINDOWS;
  else if (towers && /varying float vSeed;/.test(fs) && fs.includes('emissivemap_fragment')) windows = TOWERS;
  const back = retro ? `vec3(${retro.map((v) => v.toFixed(3)).join(', ')})` : paint ? PAINT : null;
  fs = fs.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\n${LIGHTS(mirrored, back, slots)}${mirrored ? REFLECT : ''}`);
  if (windows) fs = fs.replace('#include <lights_physical_fragment>', `${windows}\n#include <lights_physical_fragment>`);
  shader.fragmentShader = PARS + (mirrored ? REFLECT_PARS + MIRROR_FN : '') + fs;
  return true;
}
