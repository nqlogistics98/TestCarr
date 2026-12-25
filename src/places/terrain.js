// Pure terrain profiles and noise (no DOM, no three.js), so destinations stay plain data at import time.
//
// A SIDE PROFILE is (s, a, ry, level, side) => absolute ground height y, where
//   s     route distance in metres            a     metres from the road centre line (>= 0)
//   ry    road height at s                    level water level of the destination
//   side  -1 left of travel, +1 right
// terrain.sides(left, right) turns two profiles into the (s, d, ry, level) function a segment needs.

export const clamp01 = (t) => (t < 0 ? 0 : t > 1 ? 1 : t);
export const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const lerp = (a, b, t) => a + (b - a) * t;

export function hash(n) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}
export function rng(seed) {
  let n = seed * 7.31 + 1.7;
  return () => hash(n += 1.37);
}
const cell = (x, y) => hash(x * 57.31 + y * 113.97);
export function noise(x, y = 0) { // value noise, 0..1
  const i = Math.floor(x), j = Math.floor(y);
  let u = x - i, v = y - j;
  u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
  return lerp(lerp(cell(i, j), cell(i + 1, j), u), lerp(cell(i, j + 1), cell(i + 1, j + 1), u), v);
}
export function fbm(x, y = 0, octaves = 4) { // -1..1
  let a = 0.5, sum = 0, total = 0;
  for (let i = 0; i < octaves; i++) {
    sum += a * (noise(x, y) * 2 - 1); total += a;
    a *= 0.5; x = x * 2.03 + 11.7; y = y * 2.03 + 5.3;
  }
  return sum / total;
}
export function ridged(x, y = 0, octaves = 4) { // sharp crests, 0..1
  let a = 0.55, sum = 0, total = 0;
  for (let i = 0; i < octaves; i++) {
    const n = 1 - Math.abs(noise(x, y) * 2 - 1);
    sum += a * n * n; total += a;
    a *= 0.5; x = x * 2.07 + 3.1; y = y * 2.07 + 9.2;
  }
  return sum / total;
}

export const sides = (left, right = left) => (s, d, ry, level) => (d < 0 ? left : right)(s, Math.abs(d), ry, level, d < 0 ? -1 : 1);

// Level ground beside the road: fields, town blocks, plains. drop = metres below the road.
export const flat = ({ drop = 0.3, rough = 0.3, scale = 40 } = {}) => (s, a, ry, level, side) =>
  ry - drop + rough * fbm(s / scale, (a * side) / scale) * smooth(10, 30, a);

// Rolling countryside.
export const hills = ({ amp = 14, from = 16, reach = 90, scale = 130, drop = 0.3, rise = 0 } = {}) => (s, a, ry, level, side) => {
  const k = smooth(from, from + reach, a);
  return ry - drop + k * (amp * fbm(s / scale, (a * side) / scale) + rise) + 0.3 * fbm(s / 17, (a * side) / 17) * smooth(9, 20, a);
};

// Mountain flank climbing away from the road, with a ragged skyline.
export const mountains = ({ height = 110, from = 18, reach = 260, scale = 150, foot = 0 } = {}) => (s, a, ry, level, side) => {
  const k = smooth(from, from + reach, a);
  return ry - 0.3 + foot * smooth(from, from + 30, a) + k * height * (0.3 + 0.9 * ridged(s / scale + side * 7, a / scale))
    + 2.5 * fbm(s / 23, a / 23) * smooth(from, from + 25, a);
};

// Sea: verge, beach, then the sea bed. beach = width of sand, from = metres of verge before it starts.
export const coast = ({ from = 9, beach = 24, depth = 5, dune = 0 } = {}) => (s, a, ry, level) => {
  const start = from + 3 * fbm(s / 90);
  const top = level + 1.0 + dune * Math.max(0, fbm(s / 14, a / 9)) * smooth(start + 4, start + 8, a) * (1 - smooth(start + beach * 0.5, start + beach * 0.7, a));
  if (a < start + 6) return lerp(ry - 0.3, top, smooth(start, start + 6, a));
  return lerp(top, level - depth, smooth(start + 8, start + 8 + beach, a));
};

// Still water with a far shore that climbs again (lake, fjord, lagoon, wide river).
export const lake = ({ from = 11, shore = 10, width = 260, depth = 5, far = 30, farScale = 120 } = {}) => (s, a, ry, level, side) => {
  const start = from + 4 * fbm(s / 70, side);
  if (a < start + shore) return lerp(ry - 0.3, level - 1, smooth(start, start + shore, a));
  const back = start + shore + width + 40 * fbm(s / 190, side * 3);
  if (a < back - 14) return lerp(level - 1, level - depth, smooth(start + shore, start + shore + 25, a));
  const bank = level + 1.2 + smooth(back + 4, back + 160, a) * far * (0.5 + fbm(s / farScale + 3, a / farScale));
  return lerp(level - depth, bank, smooth(back - 14, back + 4, a));
};

// River of a given width; far bank is low ground (build the other side of town on it) then rises.
export const river = ({ from = 9, width = 70, depth = 3, bank = 1.2, far = 4 } = {}) =>
  lake({ from, shore: 4, width, depth, far, farScale: 90 });

// Rock wall climbing steeply (canyon side, road cut, cliff).
export const cliff = ({ from = 9, height = 35, run = 10, ledge = 6 } = {}) => (s, a, ry, level, side) => {
  const k = smooth(from + 3 * fbm(s / 31, side), from + run, a);
  let h = k * height * (0.75 + 0.35 * fbm(s / 90, side * 5));
  if (ledge) { const t = h / ledge, f = t - Math.floor(t); h = (Math.floor(t) + smooth(0.55, 1, f)) * ledge; }
  return ry - 0.3 + h + 1.5 * fbm(s / 9, a / 7) * k;
};

// Land falling away into a valley (mountain road, gorge), with the far side rising again.
export const valley = ({ from = 9, depth = 45, run = 60, floor = 120, rise = 90 } = {}) => (s, a, ry, level, side) => {
  const down = smooth(from, from + run, a), up = smooth(from + run + floor, from + run + floor + 200, a);
  return ry - 0.3 - depth * down * (0.85 + 0.25 * fbm(s / 80, a / 60)) + up * (depth + rise * (0.4 + ridged(s / 160 + side * 4, a / 150)));
};

export const dunes = ({ from = 12, height = 16, length = 110 } = {}) => (s, a, ry, level, side) => {
  const k = smooth(from, from + 45, a);
  const u = (s + a * side * 0.7 + 45 * fbm(s / 150, a / 120)) / length;
  const f = u - Math.floor(u);
  const crest = f < 0.72 ? smooth(0, 0.72, f) : 1 - smooth(0.72, 1, f);
  return ry - 0.4 + k * height * crest * (0.45 + 0.8 * noise(s / 260 + side * 9, a / 200));
};

// Stepped fields (rice, vines, tea). up = climbing away from the road, else falling.
export const terraces = ({ from = 9, step = 2.2, tread = 13, steps = 10, up = true } = {}) => (s, a, ry, level, side) => {
  const u = Math.max(0, a - from + 9 * fbm(s / 75, side * 2) * smooth(from, from + 20, a)) / tread;
  const i = Math.min(steps, Math.floor(u)), f = smooth(0.82, 1, u - Math.floor(u));
  return ry - 0.5 + (up ? 1 : -1) * step * (i + (i < steps ? f : 0));
};
