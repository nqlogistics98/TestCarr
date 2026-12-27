// GLSL that src/facades.js adds to the destination kit's surface material: scanned walls and roofs,
// weathering, occlusion, and real openings (rooms behind the glass, shutters, doors, shop interiors).

export const VERTEX_PARS = `
attribute vec3 fex; // baked occlusion, sway in metres, repaint strength (houses only)
uniform float uFacTime;
varying vec3 fLocal, fLocalN; varying float fSeed, fOcc, fCell, fPaint;
`;

export const VERTEX_MAIN = `
{
  vec3 fsc = vec3(1.0);
  fSeed = 0.0;
  mat4 fm = modelMatrix;
  #ifdef USE_INSTANCING
    fsc = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
    fSeed = 1.0 + floor(fract(sin(dot(instanceMatrix[3].xz, vec2(12.9898, 4.1414))) * 43758.5453) * 97.0);
    fm = modelMatrix * instanceMatrix;
  #endif
  fLocal = position * fsc; fLocalN = normal; fOcc = fex.x; fPaint = fex.z;
  fCell = floor(fract(surf.x) * 1000.0 + 0.5);
  if (fex.y > 0.0) { // washing and awnings stir in the wind
    vec3 wp = (fm * vec4(position, 1.0)).xyz;
    float ph = wp.x * 1.7 + wp.z * 1.3 + wp.y * 2.0;
    float gust = 0.55 + 0.45 * sin(uFacTime * 0.43 + wp.z * 0.11 + wp.x * 0.07);
    transformed += vec3(sin(uFacTime * 2.1 + ph), 0.4 * sin(uFacTime * 3.7 + ph * 1.3), sin(uFacTime * 1.6 + ph * 0.7)) * fex.y * gust;
  }
}
`;

export const FRAGMENT_PARS = `
uniform highp sampler2DArray uFacAlb; uniform highp sampler2DArray uFacNr;
uniform vec4 uFacMap[32];   // per kit layer: scan slice, uv scale, relief, kind
uniform vec3 uFacTone[32];  // per kit layer: the colour the pack authors expect (linear)
uniform vec3 uFacMean[14];  // per scan: its average colour (linear)
uniform float uFacReady;
varying vec3 fLocal, fLocalN; varying float fSeed, fOcc, fCell, fPaint;

float fHash(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float fNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(fHash(i), fHash(i + vec2(1, 0)), f.x), mix(fHash(i + vec2(0, 1)), fHash(i + 1.0), f.x), f.y);
}
// antialiased "is x inside [a, b]"
float fBand(float x, float a, float b) { float w = fwidth(x) * 0.7 + 1e-5; return smoothstep(a - w, a + w, x) - smoothstep(b - w, b + w, x); }

struct FacRoom { vec3 col; vec3 lamp; float depth; };

// Interior mapping: the view ray continues into a box behind the opening. p is the point on the glass
// in metres from its lower left corner, d the ray in the same frame (z negative = inwards).
FacRoom facRoom(vec2 p, vec3 d, vec2 size, vec2 id, float kind, float px) {
  float h1 = fHash(id + 0.31), h2 = fHash(id * 1.71 + 4.7), h3 = fHash(id * 2.37 + 9.1), h4 = fHash(id * 3.11 + 2.3);
  bool shop = kind > 0.5 && kind < 1.5, office = kind > 1.5;
  vec3 lo = vec3(shop ? -0.15 : -0.35 - h1 * 0.9, shop ? -0.05 : -0.95, 0.0);
  vec3 hi = vec3(size.x + (shop ? 0.15 : 0.35 + h2 * 0.9), size.y + (shop ? 0.25 : 0.4), 0.0);
  float D = shop ? 3.6 + h3 * 1.8 : office ? 5.5 : 2.6 + h3 * 2.0;
  lo.z = -D;
  d.x = abs(d.x) < 1e-4 ? 1e-4 : d.x; d.y = abs(d.y) < 1e-4 ? 1e-4 : d.y; d.z = min(d.z, -0.04);
  vec3 o = vec3(p, 0.0);
  vec3 tv = (mix(lo, hi, step(0.0, d)) - o) / d;
  tv.z = -D / d.z;
  float t = min(min(tv.x, tv.y), tv.z);
  vec3 q = o + d * t;
  vec3 wallC = h2 < 0.24 ? vec3(0.62, 0.52, 0.36) : h2 < 0.42 ? vec3(0.34, 0.5, 0.42) : h2 < 0.58 ? vec3(0.45, 0.55, 0.68)
    : h2 < 0.72 ? vec3(0.66, 0.45, 0.34) : vec3(0.7, 0.68, 0.62);
  vec3 col = wallC;
  float along = t == tv.z ? q.x : -q.z + 7.0;
  if (t == tv.y && d.y > 0.0) col = vec3(0.68, 0.66, 0.62);
  else if (t == tv.y) col = (h4 < 0.5 ? vec3(0.34, 0.27, 0.2) : vec3(0.22, 0.14, 0.08)) * (0.8 + 0.35 * step(0.5, fract(q.x * 2.2) ) * step(0.5, fract(q.z * 2.2)) + 0.15 * fHash(floor(q.xz * 3.0)));
  else if (t == tv.x) col = wallC * 0.82;
  float trade = shop ? floor(fHash(id * 4.3 + 8.0) * 4.0) : -1.0;
  if (shop && t != tv.y) {
    float high = q.y;
    if (trade < 0.5) { // dry goods: cartons, jars and sacks crowded on open shelves
      float rowH = 0.36 + h1 * 0.1, row = floor((q.y + 0.1) / rowH), fy = fract((q.y + 0.1) / rowH);
      float wide = 0.13 + 0.12 * h3, x = along / wide + row * 3.7 + 0.35 * sin(along * 3.1 + row);
      float item = floor(x), fx = fract(x);
      float group = fHash(vec2(floor(x / 4.0), row + h4 * 31.0)), k2 = fHash(vec2(item * 1.7, row + 5.0));
      vec3 goods = mix(vec3(0.22, 0.14, 0.08), vec3(0.55, 0.47, 0.33), k2); // like stands next to like
      if (group > 0.45) goods = mix(vec3(0.3, 0.25, 0.18), 0.26 + 0.22 * cos(6.2832 * (group * 5.0 + vec3(0.0, 0.33, 0.67))), 0.55 + 0.25 * k2);
      float tall = 0.55 + 0.35 * fHash(vec2(floor(x / 4.0), row)) + 0.1 * k2, thin = 0.03 + 0.1 * fHash(vec2(item, row * 3.0));
      float stocked = step(q.y, 2.75) * step(0.11, fy) * step(fy, tall) * step(thin, fx) * step(0.05, k2);
      goods *= (0.55 + 0.6 * sin(3.14 * clamp((fx - thin) / (1.0 - thin), 0.0, 1.0)) * 0.7 + 0.2) ;
      goods = mix(goods, vec3(0.68, 0.64, 0.56), step(abs(fy - tall * 0.55), 0.09) * step(0.55, group) * step(0.25, fx) * step(fx, 0.85));
      vec3 back = wallC * 0.34 * (1.0 - 0.5 * smoothstep(0.55, 1.0, fy));
      col = mix(back, goods, stocked);
      col = mix(col, vec3(0.3, 0.2, 0.1), step(fy, 0.1) * step(q.y, 2.85));
      col = mix(col, vec3(0.12, 0.08, 0.05), step(abs(fract(along / 1.35 + h4) - 0.5), 0.02) * step(q.y, 2.9));
      col = mix(wallC * 0.34, col, clamp(1.6 - px / wide * 1.6, 0.0, 1.0) * 0.6 + 0.4);
    } else if (trade < 1.5) { // cafe: timber dado, pictures, a chalked menu, bottles on one shelf
      col = high < 1.05 ? vec3(0.24, 0.13, 0.06) * (0.8 + 0.35 * step(0.12, fract(along / 0.16))) : mix(wallC, vec3(0.62, 0.45, 0.28), 0.45);
      float bay = floor(along / 1.3 + h4), bx = fract(along / 1.3 + h4) - 0.5;
      float frame = step(abs(bx), 0.24 + 0.1 * fHash(vec2(bay, 1.0))) * step(abs(high - 1.85), 0.34);
      col = mix(col, vec3(0.3, 0.17, 0.07), step(abs(bx), 0.28 + 0.1 * fHash(vec2(bay, 1.0))) * step(abs(high - 1.85), 0.39));
      col = mix(col, fHash(vec2(bay, 2.0)) < 0.45 ? vec3(0.05, 0.075, 0.065) + 0.2 * step(0.45, fNoise(vec2(along * 13.0, floor(high * 9.0)))) * step(abs(fract(high * 9.0) - 0.5), 0.13) * step(abs(bx), 0.17) * step(px, 0.02)
        : (0.22 + 0.2 * cos(6.2832 * (fHash(vec2(bay, 3.0)) + vec3(0.0, 0.33, 0.67)))) * (0.7 + 0.6 * fNoise(vec2(along, high) * 7.0)), frame);
      float bottle = step(2.45, high) * step(high, 2.66 + 0.09 * fHash(vec2(floor(along / 0.12), 5.0))) * step(0.3, fract(along / 0.12));
      col = mix(col, vec3(0.05, 0.12, 0.07) + 0.3 * fHash(vec2(floor(along / 0.12), 9.0)), bottle * step(px, 0.07));
      col = mix(col, vec3(0.2, 0.12, 0.06), step(abs(high - 2.42), 0.03));
      if (t == tv.z) { // the counter stands against the back wall, with cups and a coffee urn on it
        float ax = q.x - (lo.x + (hi.x - lo.x) * (0.2 + 0.6 * h3));
        float body = step(abs(ax), 0.85) * step(high, 1.08);
        col = mix(col, vec3(0.15, 0.075, 0.03) * (0.7 + 0.6 * step(0.12, fract(ax * 3.4))), body);
        col = mix(col, vec3(0.42, 0.33, 0.22), step(abs(ax), 0.92) * step(abs(high - 1.11), 0.035));
        float urn = step(abs(ax - 0.45), 0.13 - 0.05 * step(1.42, high)) * step(1.14, high) * step(high, 1.52);
        float cups = step(1.14, high) * step(high, 1.22) * step(abs(ax + 0.3), 0.36) * step(0.4, fract(ax * 9.0));
        col = mix(mix(col, vec3(0.5, 0.52, 0.55), urn), vec3(0.62, 0.6, 0.55), cups);
      }
    } else if (trade < 2.5) { // clothes: two rails of hanging garments
      col = mix(wallC, vec3(0.72, 0.68, 0.6), 0.5);
      for (float rl = 1.45; rl < 2.6; rl += 1.0) {
        float x = along / 0.2 + rl * 9.0 + 0.3 * sin(along * 5.0), item = floor(x), k = fHash(vec2(item, rl));
        float drop = 0.45 + 0.5 * fHash(vec2(item * 1.9, rl)), fx = fract(x) - 0.5;
        float hem = rl - drop + 0.03 * sin(x * 11.0);
        float wide = 0.34 + 0.14 * clamp((rl - high) / drop, 0.0, 1.0);
        float cloth = step(hem, high) * step(high, rl - 0.04 - 0.3 * abs(fx) * abs(fx)) * step(abs(fx), wide);
        vec3 dye = 0.2 + 0.18 * cos(6.2832 * (k * 0.8 + h1 + vec3(0.0, 0.33, 0.67)));
        dye = mix(dye, k > 0.55 ? vec3(0.42, 0.38, 0.3) : vec3(0.06, 0.07, 0.1), 0.55);
        col = mix(col, dye * (0.6 + 0.4 * cos(fx * 4.5) + 0.12 * sin(fx * 30.0 + k * 9.0)), cloth * step(0.1, k));
        col = mix(col, vec3(0.3), step(abs(high - rl), 0.012));
      }
    } else { // market shop: baskets and crates stacked low, packets strung up above
      col = wallC * 0.75;
      float stack = 0.9 + 0.5 * fHash(vec2(floor(along / 0.55), h4));
      vec2 cr = vec2(along / 0.55, high / 0.3), ci = floor(cr), cf = fract(cr) - 0.5;
      vec3 heap = 0.3 + 0.24 * cos(6.2832 * (fHash(ci + h1) * 0.45 + vec3(0.0, 0.33, 0.67)));
      vec3 crate = cf.y > 0.18 ? mix(heap, heap * 1.5, step(0.6, fNoise(vec2(along, high) * 24.0))) : vec3(0.3, 0.19, 0.09) * (0.7 + 0.5 * step(0.3, fract(cf.y * 6.0)));
      col = mix(col, crate * (0.75 + 0.5 * step(abs(cf.x), 0.45)), step(high, stack));
      float string = abs(fract(along / 0.33 + h3) - 0.5);
      col = mix(col, 0.34 + 0.26 * cos(6.2832 * (fHash(vec2(floor(along / 0.33 + h3), floor(high / 0.13))) + vec3(0.0, 0.33, 0.67))), step(string, 0.2) * step(1.75, high) * step(high, 2.7) * step(0.15, fract(high / 0.13)));
    }
  } else if (!shop && t == tv.z) {
    float fx = (q.x - lo.x) / (hi.x - lo.x), fy = q.y - lo.y;
    float cab = fBand(fx, 0.08 + 0.45 * h3, 0.38 + 0.45 * h3) * step(fy, 0.9 + 1.2 * h1);
    col = mix(col, (vec3(0.16, 0.08, 0.035) + h4 * 0.1) * (0.8 + 0.4 * step(0.08, fract(fx * 9.0))), cab);
    float pic = step(abs(fx - fract(h3 * 3.7) * 0.8 - 0.1), 0.07) * step(abs(fy - 1.95), 0.24) * (1.0 - cab);
    col = mix(col, vec3(0.5 * h1, 0.22, 0.4 * h4), pic);
    float cloth = step(abs(fx - (0.8 - 0.55 * h1)), 0.16) * step(fy, 0.75) * (1.0 - cab);
    col = mix(col, mix(vec3(0.1, 0.16, 0.3), vec3(0.45, 0.12, 0.08), h2), cloth);
  }
  // furniture, stock or somebody standing inside the room
  float tm = -(shop ? 0.7 + h2 * 0.7 : 1.1 + h2) / d.z;
  if (tm < t) {
    vec3 m = o + d * tm;
    float unit = floor(m.x / 0.8 + h1 * 7.0), kind2 = fHash(vec2(unit, h4 * 31.0)), fx = fract(m.x / 0.8 + h1 * 7.0) - 0.5;
    float my = m.y - lo.y - (shop ? 0.0 : 0.05);
    if (shop && trade > 0.5 && trade < 1.5) { // cafe tables and stools
      float top = step(abs(my - 0.72), 0.025) * step(abs(fx), 0.3), legs = step(abs(fx), 0.022) * step(my, 0.72);
      float stool = step(abs(abs(fx) - 0.4), 0.09) * step(abs(my - 0.44), 0.025) + step(abs(abs(fx) - 0.4), 0.018) * step(my, 0.44);
      if (kind2 > 0.3 && my > 0.0 && top + legs + stool > 0.5) col = vec3(0.16, 0.09, 0.04) * (1.0 + 1.5 * top);
    } else if (shop && kind2 > 0.5 && abs(fx) < 0.4 && my > 0.0 && my < 0.45 + (kind2 - 0.5) * 1.2) {
      col = mix(vec3(0.12, 0.07, 0.04), 0.32 + 0.24 * cos(6.2832 * (fHash(vec2(floor(m.x / 0.13), floor(my / 0.2))) + vec3(0.0, 0.33, 0.67))), step(0.12, fract(my / 0.2)) * step(0.1, fract(m.x / 0.13)) * step(0.3, my));
    } else if (!shop && kind2 > 0.62 && abs(fx) < 0.42 && my > 0.0 && my < 0.72) col = vec3(0.14, 0.08, 0.04);
  }
  // far off, the small things in a room would only sparkle: let them settle into one tone
  col = mix(col, wallC * (shop ? 0.4 : 0.55), smoothstep(0.045, 0.14, px));
  // lamp on the ceiling: the room is brightest near it, never one flat colour
  vec3 lp = vec3((lo.x + hi.x) * 0.5 + (h1 - 0.5), hi.y - 0.12, -D * 0.45);
  float dist = length(q - lp);
  vec3 lampC = h4 < (office ? 0.24 : 0.5) ? vec3(1.0, 0.66, 0.34) : h4 < 0.9 ? (office ? vec3(0.95, 0.93, 0.82) : vec3(0.82, 0.93, 0.9)) : (office ? vec3(0.6, 0.72, 0.95) : vec3(0.28, 0.42, 0.85));
  float fitting = 0.0;
  if (t == tv.y && d.y > 0.0) fitting = shop || h4 >= 0.5 ? fBand(q.x - lp.x, -0.6, 0.6) * fBand(q.z - lp.z, -0.06, 0.06) : smoothstep(0.24, 0.1, length((q - lp).xz));
  vec3 lamp = lampC * ((shop ? 2.3 : 1.35) / (1.0 + dist * dist * (shop ? 0.42 : 0.4)) * (0.6 + 0.7 * h2) + fitting * 5.0 / max(col.g, 0.2));
  // corners of the box gather shade
  vec3 edge = min(q - lo, hi - q);
  if (t == tv.x) edge.x = 9.0; else if (t == tv.y) edge.y = 9.0; else edge.z = 9.0;
  float corner = 0.55 + 0.45 * smoothstep(0.0, 0.5, min(min(edge.x, edge.y), edge.z));
  return FacRoom(col * corner, lamp, clamp(-q.z / D, 0.0, 1.0));
}
`;

// Runs just before lighting: may rewrite colour, roughness, metalness, normal and emission.
export const FRAGMENT_MAIN = `
float facOcc = fOcc;
if (uFacReady > 0.5) {
  int lid = int(floor(vLayer + 0.5));
  vec4 fmap = uFacMap[lid];
  int kind = int(fmap.w + 0.5);
  float night = clamp(emissive.r / 1.4, 0.0, 1.0);
  vec3 vp = -vViewPosition;
  vec3 dpx = dFdx(vp), dpy = dFdy(vp);
  vec2 dux = dFdx(vTuv), duy = dFdy(vTuv);
  float det = dux.x * duy.y - dux.y * duy.x;
  float idet = abs(det) > 1e-14 ? 1.0 / det : 0.0;
  vec3 Pu = (dpx * duy.y - dpy * dux.y) * idet, Pv = (dpy * dux.x - dpx * duy.x) * idet;
  vec3 N = normal;
  vec3 T = normalize(Pu - N * dot(Pu, N) + vec3(1e-7, 0.0, 0.0));
  vec3 B = cross(N, T); if (dot(B, Pv) < 0.0) B = -B;
  float seed = floor(fSeed + 0.5), cellNo = floor(fCell + 0.5);
  vec2 bid = vec2(seed, floor(seed * 0.37)); // one per building
  vec3 base = vColor.rgb;
  float up = fLocalN.y / max(length(fLocalN), 1e-4);
  float along = dot(fLocal.xz, vec2(-fLocalN.z, fLocalN.x)) / max(length(fLocalN.xz), 1e-3);

  // corners of a recessed pane are all in shade; spread over the whole pane that reads as a black hole
  if (kind >= 4) facOcc *= 0.2;
  // some houses were painted last year, others not since they were built
  float worn = 0.2 + 0.8 * fHash(bid + 5.0) * fHash(bid + 5.0);

  if (kind >= 1 && kind <= 3) { // scanned walls, roofs and painted things
    vec2 uv = vTuv * fmap.y + fract(vec2(seed * 0.137, seed * 0.713));
    int s = int(fmap.x + 0.5);
    vec3 alb = texture(uFacAlb, vec3(uv, fmap.x)).rgb / uFacMean[s];
    vec4 nr = texture(uFacNr, vec3(uv, fmap.x));
    vec2 nxy = (nr.xy * 2.0 - 1.0) * fmap.z;
    float rough = clamp(vRm.x * (0.45 + nr.b * 0.72), 0.06, 1.0);
    vec3 c = uFacTone[lid] * base * (kind == 3 ? mix(vec3(1.0), alb, 0.6) : lid == 0 ? mix(vec3(1.0), alb, 0.8) : alb);
    float n1 = fNoise(vec2(along * 0.42 + seed * 3.1, fLocal.y * 0.42 + up * fLocal.z * 0.4));
    float n2 = fNoise(vec2(along * 1.9 - seed, fLocal.y * 1.9 + up * fLocal.z * 1.9));
    float n3 = fNoise(vec2(along * 9.0, fLocal.y * 9.0 + fLocal.z * 3.0));
    if (kind == 1) { // walls: patched paint, rain streaks, splashed foot
      float side = 1.0 - smoothstep(0.35, 0.65, abs(up));
      if (lid == 0) { // old render has lost its skin in places, mostly low down
        float peel = smoothstep(0.66, 0.7, n1 * 0.62 + n2 * 0.26 + n3 * 0.12) * (0.25 + 0.75 * smoothstep(3.0, 0.3, fLocal.y)) * side * smoothstep(0.35, 0.7, worn);
        vec3 under = texture(uFacAlb, vec3(uv * 1.3, 1.0)).rgb / uFacMean[1];
        c = mix(c, mix(vec3(0.3, 0.27, 0.22), c * 0.75, 0.3) * under, peel * 0.85);
        rough = mix(rough, 1.0, peel);
      }
      c *= 1.0 + (n1 - 0.5) * (0.08 + 0.1 * worn) + 0.04 * (n2 - 0.5);
      float run = fNoise(vec2(along * 4.3 + seed * 5.0 + n2 * 1.4, fLocal.y * 0.45)) * 0.7 + fNoise(vec2(along * 11.0 - seed, fLocal.y * 0.9)) * 0.3;
      float streak = smoothstep(0.52, 0.85, run) * smoothstep(0.42, 0.8, fNoise(vec2(along * 0.8 + 3.0, fLocal.y * 0.6 + seed))) * side;
      if (lid == 9) { // bare concrete ends
        streak *= smoothstep(0.3, 0.7, fNoise(vec2(along * 0.23 + seed, fLocal.y * 0.17)));
        float joint = fBand(fract(fLocal.y / 3.1), 0.0, 0.02) * step(2.0, fLocal.y) * clamp(1.4 - fwidth(fLocal.y) * 8.0, 0.0, 1.0);
        c *= 1.0 - side * (0.22 * joint + 0.1 * step(0.55, fNoise(floor(vec2(along / 2.4, fLocal.y / 3.1)) * 7.3 + seed)));
      }
      c *= 1.0 - 0.26 * worn * streak * vec3(0.85, 0.95, 1.1);
      float foot = smoothstep(1.35, 0.05, fLocal.y + (n2 - 0.5) * 0.9 + (n3 - 0.5) * 0.25) * side * step(-2.0, fLocal.y);
      c = mix(c, c * vec3(0.55, 0.5, 0.4), foot * (0.35 + 0.45 * worn));
      float moss = foot * smoothstep(0.55, 0.8, n1) + facOcc * smoothstep(0.6, 0.85, n2) * 0.5;
      c = mix(c, c * vec3(0.55, 0.72, 0.4), moss * 0.55 * worn);
      if (seed > 0.0) c *= (0.9 + 0.2 * fHash(bid)) * mix(vec3(1.04, 1.0, 0.94), vec3(0.95, 1.0, 1.05), fHash(bid + 7.0));
      if (seed > 0.0 && fPaint > 0.0) { // each owner chose their own wash
        float pot = floor(fHash(bid + 11.0) * 8.0);
        vec3 wash = pot < 1.0 ? vec3(1.0) : pot < 2.0 ? vec3(1.1, 0.94, 0.82) : pot < 3.0 ? vec3(0.84, 1.0, 1.1)
          : pot < 4.0 ? vec3(0.8, 0.8, 0.79) : pot < 5.0 ? vec3(1.14, 1.09, 0.9) : pot < 6.0 ? vec3(0.9, 1.08, 0.91)
          : pot < 7.0 ? vec3(1.12, 0.86, 0.84) : vec3(1.16, 1.15, 1.12);
        c *= mix(vec3(1.0), wash, fPaint);
      }
      if (seed > 0.0 && fPaint < 0.0) { // one yellow, mixed by every owner and faded by every year
        float pot = floor(fHash(bid + 11.0) * 7.0);
        vec3 lime = pot < 1.0 ? vec3(1.04) : pot < 2.0 ? vec3(1.05, 0.78, 0.5) : pot < 3.0 ? vec3(0.66, 0.6, 0.5)
          : pot < 4.0 ? vec3(1.1, 1.3, 1.9) : pot < 5.0 ? vec3(1.15, 1.55, 3.2) : pot < 6.0 ? vec3(0.62, 0.74, 0.7)
          : vec3(1.05, 0.66, 0.5);
        c *= mix(vec3(1.0), lime, -fPaint);
      }
    } else if (kind == 2) { // roofs: odd tiles, moss, soot running down the slope
      c *= 0.78 + 0.45 * n1 + 0.16 * (n3 - 0.5);
      float moss = smoothstep(0.56, 0.78, fNoise(fLocal.xz * 0.8 + seed) * 0.7 + n3 * 0.3);
      c = mix(c, c * vec3(0.62, 0.74, 0.42) + vec3(0.012, 0.018, 0.0), moss * 0.6);
      c *= 1.0 - 0.3 * smoothstep(0.55, 0.85, fNoise(vec2(dot(vTuv, vec2(5.0, 0.0)), vTuv.y * 0.5)));
    } else {
      c *= 0.93 + 0.12 * n1;
      c *= 1.0 - 0.18 * smoothstep(0.9, 0.0, fLocal.y + (n2 - 0.5)) * step(-1.0, fLocal.y);
    }
    diffuseColor.rgb = c;
    roughnessFactor = rough;
    if (s == 9) metalnessFactor = min(metalnessFactor, 0.45);
    normal = normalize(T * nxy.x + B * nxy.y + N * sqrt(max(0.05, 1.0 - dot(nxy, nxy))));
    totalEmissiveRadiance = emissive * vGlow;
    if (kind == 1 && max(vGlow.r, max(vGlow.g, vGlow.b)) < 0.6)
      totalEmissiveRadiance *= min(alb, vec3(1.3)) * (0.12 + 0.95 * smoothstep(3.4, 0.3, fLocal.y)) * (0.45 + 0.8 * n1);
  } else if (kind >= 4) {
    vec2 size = max(vec2(length(Pu), length(Pv)), vec2(0.05));
    vec2 uv = vTuv, p = uv * size;
    vec3 V = normalize(vp);
    float px = length(dpx) + length(dpy); px *= 0.5; // metres per pixel
    vec3 d = vec3(dot(V, T), dot(V, B), dot(V, N));
    vec2 id = vec2(cellNo, seed + 1.0);
    float h1 = fHash(id + 11.3), h2 = fHash(id * 1.3 + 27.0), h3 = fHash(id * 1.9 + 41.0);
    float edge = min(min(p.x, size.x - p.x), min(p.y, size.y - p.y));
    bool lit = fHash(id * 0.77 + 5.0) > 0.52;
    float dayl = 1.0 - night;
    // grain of the joinery, in metres
    vec3 grainRaw = texture(uFacAlb, vec3(p * 0.5 + h1, 5.0)).rgb / uFacMean[5];
    float grain = dot(grainRaw, vec3(0.33));
    vec2 tilt = vec2(0.0);
    vec3 c = vec3(0.0), em = vec3(0.0);
    float paneGlow = 1.0;
    float rough = 0.6, metal = 0.0;

    if (kind == 4 || kind == 8 || kind == 10) { // glazed: windows, arched windows, curtain walls
      float frame = 0.0, shape = 1.0;
      vec3 frameC = vec3(0.6, 0.57, 0.5);
      float hb = fHash(bid + 3.0);
      if (hb > 0.45) frameC = vec3(0.13, 0.065, 0.03) * grain;
      if (hb > 0.75) frameC = vec3(0.3, 0.32, 0.34);
      if (hb > 0.9) frameC = vec3(0.04, 0.16, 0.13) * grain;
      vec2 rp = p, rsize = size;
      float rkind = 0.0;
      if (kind == 10) { // curtain wall: 1.07 m mullions, a floor every 3.2 m
        vec2 g = vec2(vTuv.x * 3.0, vTuv.y);
        rp = fract(g) * vec2(1.07, 3.2); rsize = vec2(1.07, 3.2);
        id = vec2(floor(g.x * 0.34) + cellNo, floor(g.y) * 7.0 + seed);
        rkind = 2.0;
        lit = fHash(id * 0.91 + 2.0) > 0.6;
        frame = max(max(1.0 - fBand(rp.x, 0.03, 1.04), 1.0 - fBand(rp.y, 0.05, 3.15)), fBand(rp.y, 2.45, 2.5));
        frameC = vec3(0.06, 0.07, 0.08);
      } else {
        frame = 1.0 - fBand(edge, 0.065, 1e3);
        if (size.x > 0.8) frame = max(frame, fBand(p.x - size.x * 0.5, -0.028, 0.028));
        if (size.y > 1.45) frame = max(frame, fBand(p.y - size.y * 0.72, -0.024, 0.024));
        if (h2 > 0.7 && size.x > 0.8) frame = max(frame, fBand(abs(p.x - size.x * 0.5) - size.x * 0.25, -0.012, 0.012));
      }
      if (kind == 8) { // arch in a rendered surround
        vec2 a = vec2((uv.x - 0.5) / 0.44, (uv.y - 0.55) / 0.43);
        float r = uv.y > 0.55 ? length(a) : abs(a.x);
        shape = 1.0 - smoothstep(0.985, 1.015, r);
        frame = max(frame, step(0.86, r));
        frame = max(frame, fBand(p.y - size.y * 0.55, -0.025, 0.025));
      }
      FacRoom room = facRoom(rp, d, rsize, id, rkind, px);
      vec3 light = room.lamp * (lit ? mix(0.05, 1.0, night) : 0.004 * night);
      vec3 inside = room.col * (dayl * 0.32 * (1.0 - 0.6 * room.depth) + light);
      float mirror = kind == 10 ? 0.55 + 0.12 * h3 : 0.13 + 0.17 * h3;
      c = vec3(mirror); metal = 1.0; rough = 0.035;
      em = inside * 0.92;
      // curtains and blinds hang just behind the glass
      if (kind != 10) {
        float sty = fHash(id * 2.9 + 13.0);
        vec2 q = rp + d.xy * (-0.1 / min(d.z, -0.04));
        float ux = q.x / rsize.x, uy = q.y / rsize.y;
        float cover = 0.0, fold = 1.0, sheer = 0.0;
        vec3 cloth = h1 < 0.35 ? vec3(0.62, 0.58, 0.5) : h1 < 0.5 ? vec3(0.5, 0.38, 0.2) : h1 < 0.63 ? vec3(0.34, 0.055, 0.04)
          : h1 < 0.76 ? vec3(0.04, 0.2, 0.2) : h1 < 0.88 ? vec3(0.22, 0.32, 0.5) : vec3(0.3, 0.34, 0.18);
        if (sty < 0.36) { // drawn to the sides, gathered
          float l = 0.1 + 0.3 * h2, rr = sty < 0.14 ? 0.0 : 0.08 + 0.3 * h3;
          float hang = 0.035 * sin(uy * 3.0 + h1 * 6.0);
          cover = max(1.0 - smoothstep(l + hang - 0.01, l + hang + 0.01, ux), smoothstep(1.0 - rr - hang - 0.01, 1.0 - rr - hang + 0.01, ux));
          fold = 0.62 + 0.38 * sin(q.x * 46.0 + 2.0 * sin(q.x * 13.0 + h1 * 9.0));
        } else if (sty < 0.52) { // venetian blind, part way down
          cover = step(1.0 - 0.25 - 0.7 * h2, uy);
          cloth = vec3(0.5, 0.47, 0.4);
          float sl = q.y / 0.075;
          fold = mix(0.35 + 0.65 * smoothstep(0.15, 0.32, abs(fract(sl) - 0.5)), 0.72, clamp(fwidth(sl) * 1.6 - 0.3, 0.0, 1.0));
        } else if (sty < 0.66) { // roller blind
          cover = step(1.0 - 0.15 - 0.55 * h2, uy);
          fold = 0.92 + 0.08 * sin(q.x * 7.0);
          cloth *= 1.0 - 0.35 * fBand(uy, 0.85 - 0.55 * h2, 0.87 - 0.55 * h2);
        } else if (sty < 0.8) { // net curtain
          cover = 1.0; sheer = 0.55; cloth = vec3(0.68, 0.66, 0.6);
          fold = 0.78 + 0.22 * sin(q.x * 31.0 + 3.0 * sin(q.x * 7.0));
        }
        cover *= 1.0 - sheer;
        if (kind == 8) cover *= 0.7;
        c = mix(c, cloth * fold * 0.55, cover);
        metal = mix(metal, 0.0, cover);
        em = mix(em, cloth * fold * (room.lamp * (lit ? night * 0.35 : 0.0) + dayl * 0.012), cover);
      }
      // the pane mirrors sky above and the houses and trees across the street below
      vec2 wave = vec2(h1 - 0.5, h2 - 0.5) * 0.045 + vec2(sin(p.y * 2.3 + h1 * 6.0), sin(p.x * 1.9 + h2 * 6.0)) * 0.006;
      vec3 R = inverseTransformDirection(reflect(V, normalize(N + T * wave.x + B * wave.y)), viewMatrix);
      float az = atan(R.z, R.x) * 7.0;
      float skyline = 0.04 + 0.3 * fNoise(vec2(az, 1.7)) + 0.08 * fNoise(vec2(az * 4.0, 3.0));
      float below = 1.0 - smoothstep(skyline - 0.03, skyline + 0.03, R.y);
      c *= mix(1.0, kind == 10 ? 0.6 : 0.55, below * metal);
#ifdef USE_FOG
      { // horizon haze stands for the sky in the pane, so glass in shade is never a black hole
        float fres = (0.06 + 0.3 * pow(1.0 - clamp(-d.z, 0.0, 1.0), 3.0)) * (kind == 10 ? 0.4 : 1.0);
        vec3 sky = fogColor * mix(0.9, 0.5, smoothstep(0.0, 0.5, R.y));
        vec3 street = fogColor * vec3(0.17, 0.155, 0.135) * (0.4 + 1.2 * fNoise(vec2(az * 2.5, R.y * 11.0)));
        em += mix(sky, street, below) * fres;
      }
#endif
      // shade under the lintel, dirt in the lower corners
      em *= 1.0 - 0.45 * smoothstep(0.22, 0.0, size.y - p.y) * dayl;
      float dust = smoothstep(0.3, 0.0, p.y + (fNoise(p * 14.0) - 0.5) * 0.2) * step(float(kind), 9.0);
      c = mix(c, vec3(0.16, 0.13, 0.09), dust * 0.6); rough = mix(rough, 0.8, dust); metal *= 1.0 - dust; em *= 1.0 - 0.5 * dust;
      tilt = wave;
      if (kind == 10) { vec3 tint = base / max(max(base.r, max(base.g, base.b)), 0.05); c *= mix(vec3(1.0), tint, 0.75); }
      // joinery
      vec3 fc = frameC * (kind == 10 ? vec3(1.0) : min(base, vec3(1.0)));
      c = mix(c, fc, frame); em *= 1.0 - frame; metal = mix(metal, kind == 10 ? 0.6 : 0.0, frame); rough = mix(rough, 0.5, frame);
      tilt *= 1.0 - frame;
      if (kind == 8 && shape < 1.0) {
        vec3 wall = base * vec3(0.66, 0.63, 0.57) * texture(uFacAlb, vec3(p * 0.42, 0.0)).rgb / uFacMean[0];
        c = mix(wall, c, shape); em *= shape; metal *= shape; rough = mix(0.9, rough, shape); tilt *= shape;
      }
    } else if (kind == 5) { // open shop front
      FacRoom room = facRoom(p, d, size, id, 1.0, px);
      bool open = h2 > 0.08;
      vec3 inside = room.col;
      c = inside * 0.34 * (1.0 - 0.75 * room.depth);
      em = inside * (dayl * 0.11 * (1.0 - 0.5 * room.depth) + room.lamp * (open ? mix(0.03, 1.15, night) : 0.0));
      rough = 0.85;
      // roller shutter rolled up (or half down) above the goods
      float drop = size.y - (open ? 0.16 + 0.55 * step(0.78, h3) : size.y * 0.97);
      float shut = smoothstep(drop - 0.01, drop + 0.01, p.y);
      float rib = fract(p.y / 0.085);
      c = mix(c, vec3(0.2, 0.23, 0.25) * (0.8 + 0.35 * grain) * (0.7 + 0.5 * sin(rib * 3.14)), shut);
      em *= 1.0 - shut; metal = 0.45 * shut; rough = mix(rough, 0.45, shut);
      tilt.y = (rib - 0.5) * 0.9 * shut * clamp(1.3 - fwidth(p.y / 0.085) * 1.6, 0.0, 1.0);
      float post = 1.0 - fBand(min(p.x, size.x - p.x), 0.07, 1e3);
      c = mix(c, vec3(0.09, 0.075, 0.065), post); em *= 1.0 - post;
      // worn threshold
      float step0 = 1.0 - smoothstep(0.05, 0.07, p.y);
      c = mix(c, vec3(0.2, 0.19, 0.17), step0); em *= 1.0 - step0;
    } else if (kind == 6) { // louvred shutters, some ajar
      float ajar = h2 > 0.72 ? 0.05 + 0.14 * h3 : 0.006;
      float cx = p.x - size.x * 0.5, lw = size.x * 0.5;
      float leaf = abs(cx) - ajar;
      float stile = 1.0 - fBand(leaf, 0.07, lw - ajar - 0.07);
      float rail = max(1.0 - fBand(p.y, 0.09, size.y - 0.09), fBand(p.y - size.y * 0.45, -0.045, 0.045));
      float solid = max(stile, rail);
      float f = fract(p.y / 0.085), far = clamp(fwidth(p.y / 0.085) * 1.6 - 0.3, 0.0, 1.0);
      vec3 paintC = uFacTone[lid] * base * (0.76 + 0.34 * grain);
      if (seed > 0.0 && fPaint > 0.5) { // along a painted street each house has its own shutter paint too
        float pot = floor(fHash(bid + 17.0) * 6.0);
        float l = dot(paintC, vec3(0.3, 0.55, 0.15));
        if (pot >= 2.0) paintC = l * (pot < 3.0 ? vec3(0.65, 0.95, 1.6) : pot < 4.0 ? vec3(1.6, 0.85, 0.55)
          : pot < 5.0 ? vec3(1.24, 1.14, 0.92) : vec3(0.6, 1.2, 1.1));
      }
      // (worn paint shows close by; from across the street it would only read as speckles)
      float chip = smoothstep(0.71, 0.81, fNoise(p * vec2(11.0, 4.0) + h1 * 9.0) * 0.7 + fNoise(p * 40.0) * 0.3)
        * clamp(1.0 - fwidth(p.y) * 30.0, 0.0, 1.0);
      paintC = mix(paintC, vec3(0.16, 0.11, 0.07) * grain, chip * 0.7);
      paintC *= 0.88 + 0.24 * fNoise(p * 2.0 + h1 * 5.0);
      c = paintC * mix(mix((0.45 + 0.95 * f) * (0.35 + 0.65 * smoothstep(0.02, 0.22, f)), 0.55, far), 1.0, solid);
      // far off the slats merge, but the shadow where the two leaves meet and round the frame still shows
      float seam = 1.0 - fBand(abs(cx), ajar + 0.022, 1e3);
      float reveal = 1.0 - fBand(min(min(p.x, size.x - p.x), size.y - p.y), 0.04, 1e3);
      c *= 1.0 - 0.62 * max(seam, reveal) * far;
      // a lamp behind closed louvres shows as warm lines between the slats
      if (lit) em = vec3(1.0, 0.58, 0.24) * night * (0.25 + 0.75 * h3) * (1.0 - solid)
        * mix(1.0 - smoothstep(0.1, 0.26, f), 0.17, far) * (0.35 + 0.65 * smoothstep(1.0, 0.2, p.y / size.y + 0.3 * h1 - 0.3)) * 0.55;
      tilt.y = mix((f - 0.55) * 1.3, 0.0, max(solid, far));
      tilt.x = stile * sign(cx) * (step(leaf, 0.035) * -0.5 + step(lw - ajar - 0.035, leaf) * 0.5);
      // hinges
      float hinge = fBand(leaf, lw - ajar - 0.06, lw) * fBand(abs(p.y - size.y * 0.5) - size.y * 0.33, -0.03, 0.03);
      c = mix(c, vec3(0.05), hinge);
      rough = mix(0.62, 0.95, chip);
      if (leaf < 0.0) {
        FacRoom room = facRoom(p, d, size, id, 0.0, px);
        c = vec3(0.012); rough = 0.3; tilt = vec2(0.0);
        em = room.col * (dayl * 0.1 + room.lamp * (lit ? night : 0.0));
      }
    } else if (kind == 7) { // wooden lattice over paper or glass
      float border = 1.0 - fBand(edge, 0.085, 1e3);
      vec2 g = (p - size * 0.5) / vec2(0.15, 0.19);
      vec2 gf = abs(fract(g) - 0.5);
      float bars = max(1.0 - fBand(gf.x, -1.0, 0.44), 1.0 - fBand(gf.y, -1.0, 0.45));
      if (h2 > 0.55) bars = max(bars, fBand(abs(gf.x - gf.y), -0.04, 0.04) * fBand(max(gf.x, gf.y), 0.2, 0.5));
      float post = fBand(p.x - size.x * 0.5, -0.045, 0.045);
      // upper lattice, lower boards, as on the old timber doors of China and Viet Nam
      float low = size.y > 1.75 ? 0.34 * size.y : 0.0;
      float under = 1.0 - smoothstep(low - 0.006, low + 0.006, p.y);
      bars = max(bars * (1.0 - under), max(fBand(p.y - low, -0.05, 0.05) * step(1.75, size.y), under));
      float wood = max(border, max(bars, post));
      vec3 woodC = uFacTone[lid] * base * (0.7 + 1.5 * grain);
      FacRoom room = facRoom(p, d, size, id, 0.0, px);
      vec3 behind = vec3(0.07, 0.065, 0.055) + room.col * 0.06;
      // boards with a raised panel in each leaf
      float leafW = size.x * 0.5, lx = abs(mod(p.x, leafW) - leafW * 0.5);
      float panel = under * fBand(lx, -1.0, leafW * 0.5 - 0.09) * fBand(p.y, 0.14, low - 0.11);
      woodC *= 1.0 + under * (0.16 * panel - 0.12) + under * 0.1 * sin(p.x * 57.0 + fNoise(p * 9.0) * 4.0) * fNoise(p * vec2(20.0, 1.5));
      c = mix(behind, woodC, wood);
      vec2 away = (p - size * vec2(0.3 + 0.4 * h1, 0.55 + 0.3 * h3)) / size.y;
      float pool = 0.12 + 0.7 / (1.0 + 5.0 * dot(away, away));
      float shape = 1.0 - 0.65 * smoothstep(0.55, 0.35, fNoise(p * vec2(2.6, 1.4) + h1 * 20.0)) * smoothstep(size.y * 0.75, size.y * 0.2, p.y);
      em = vec3(1.0, 0.6, 0.27) * pool * shape * (0.8 + 0.3 * fNoise(p * 9.0)) * (lit ? night * (0.16 + 0.42 * h3 * h3) : 0.0) * (1.0 - wood);
#ifdef USE_FOG
      em += fogColor * (0.02 + 0.08 * smoothstep(0.0, size.y, p.y + p.x * 0.4)) * (1.0 - night) * (1.0 - wood);
#endif
      // a pack's own glow lights the paper, not the timber in front of it
      paneGlow = (1.0 - 0.92 * wood) * min(1.0, 0.3 + pool) * shape;
      rough = mix(0.8, 0.55, wood);
      tilt = (fract(g) - 0.5) * step(0.3, max(gf.x, gf.y)) * 0.6 * bars * (1.0 - border) * (1.0 - under);
      if (border > 0.5) tilt = vec2(p.x < 0.04 ? -0.5 : p.x > size.x - 0.04 ? 0.5 : 0.0, p.y < 0.04 ? -0.5 : p.y > size.y - 0.04 ? 0.5 : 0.0);
    } else if (kind == 9) { // panelled timber door, two leaves when wide
      bool twin = size.x > 1.1;
      float lw = twin ? size.x * 0.5 : size.x;
      float x = twin ? mod(p.x, lw) : p.x;
      float rows = 3.0, ph = size.y / rows;
      vec2 q = vec2(x - lw * 0.5, mod(p.y, ph) - ph * 0.5);
      vec2 hsize = vec2(lw * 0.5 - 0.13, ph * 0.5 - 0.11);
      vec2 e2 = hsize - abs(q);
      float inPanel = step(0.0, min(e2.x, e2.y));
      float bevel = inPanel * (1.0 - smoothstep(0.02, 0.05, min(e2.x, e2.y)));
      tilt = bevel * (e2.x < e2.y ? vec2(sign(q.x), 0.0) : vec2(0.0, sign(q.y))) * 0.75;
      vec3 woodC = uFacTone[lid] * base * grainRaw * 1.2;
      c = woodC * (1.0 - 0.25 * inPanel + 0.3 * bevel) * (1.0 - 0.3 * smoothstep(0.02, 0.0, abs(min(e2.x, e2.y))));
      c *= 0.82 + 0.3 * fNoise(p * vec2(3.0, 1.2) + h1 * 7.0);
      float gap = twin ? fBand(p.x - lw, -0.008, 0.008) : 0.0;
      gap = max(gap, 1.0 - fBand(edge, 0.012, 1e3));
      c *= 1.0 - 0.85 * gap;
      float knob = smoothstep(0.035, 0.028, length(vec2((twin ? abs(p.x - lw) - 0.09 : p.x - lw + 0.12), p.y - 1.02)));
      c = mix(c, vec3(0.55, 0.37, 0.12), knob); metal = knob * 0.85;
      float foot = smoothstep(0.35, 0.0, p.y + (fNoise(p * 9.0) - 0.5) * 0.25);
      c = mix(c, c * vec3(0.55, 0.5, 0.42), foot);
      rough = mix(0.55, 0.3, knob) + 0.35 * foot;
    }
    diffuseColor.rgb = c;
    roughnessFactor = rough;
    metalnessFactor = metal;
    normal = normalize(N + T * tilt.x + B * tilt.y);
    totalEmissiveRadiance = em + emissive * vGlow * paneGlow;
  }
#ifdef USE_FOG
  totalEmissiveRadiance += diffuseColor.rgb * (1.0 - metalnessFactor) * fogColor * (0.2 * (1.0 - night) * max(0.0, 1.0 - up * up) * (1.0 - 0.7 * facOcc));
#endif
  diffuseColor.rgb *= 1.0 - 0.18 * facOcc;
}
`;

export const AO_MAIN = `
reflectedLight.indirectDiffuse *= 1.0 - 0.42 * facOcc;
reflectedLight.indirectSpecular *= 1.0 - 0.45 * facOcc;
`;
