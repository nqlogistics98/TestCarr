// Where light comes from: lamp colours per country, and emitters read straight out of the painted
// geometry of the buildings, so shop fronts and signs light the pavement wherever they really are.
import * as THREE from 'three';
import { LAYERS } from './places/kit.js';

/* ---------- colour temperatures (linear RGB) ---------- */
export const KELVIN = {
  sodium: [1.0, 0.45, 0.11],   // ~2100 K high-pressure sodium
  warm: [1.0, 0.6, 0.29],      // ~2700 K
  neutral: [1.0, 0.8, 0.6],    // ~4000 K LED
  cool: [0.86, 0.93, 1.0],     // ~5500 K LED
  lantern: [1.0, 0.43, 0.14],  // candle-lit paper
};

// street lamps per region and scenery [coast, city, mountains]
const STREET = {
  usa: [['cobra', 'sodium'], ['cobra', 'neutral'], ['cobra', 'sodium']],
  europe: [['lantern', 'warm'], ['lantern', 'warm'], ['cobra', 'warm']],
  japan: [['slim', 'cool'], ['slim', 'cool'], ['slim', 'neutral']],
  iceland: [['cobra', 'sodium'], ['cobra', 'sodium'], ['cobra', 'sodium']],
};
export function lampSpec(region, weights) {
  let biome = 0;
  for (let i = 1; i < 3; i++) if (weights[i] > weights[biome]) biome = i;
  const [style, tone] = (STREET[region] || STREET.usa)[biome];
  return { style, tone, color: KELVIN[tone] };
}

/* ---------- city light seen in the sky and bounced around streets ---------- */
export const TOWN_GLOW = {
  usa: [0.62, 0.42, 0.3], europe: [0.62, 0.38, 0.19], japan: [0.45, 0.42, 0.55], iceland: [0.6, 0.3, 0.11],
};

/* ---------- emitters painted onto the buildings ---------- */
const GRID = 512;
const images = new Map();
const toLinear = new Float32Array(256);
for (let i = 0; i < 256; i++) toLinear[i] = (i / 255 <= 0.04045) ? i / 255 / 12.92 : ((i / 255 + 0.055) / 1.055) ** 2.4;

function pixels(texture) {
  const image = texture?.image;
  if (!image) return null;
  if (!images.has(image)) {
    const c = document.createElement('canvas');
    c.width = c.height = GRID;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(image, 0, 0, GRID, GRID);
    images.set(image, g.getImageData(0, 0, GRID, GRID).data);
  }
  return images.get(image);
}

const A = new THREE.Vector3(), B = new THREE.Vector3(), Cc = new THREE.Vector3();
const AB = new THREE.Vector3(), AC = new THREE.Vector3(), N = new THREE.Vector3(), M = new THREE.Vector3();
// barycentric sample points covering a triangle fairly evenly
const SAMPLES = [[1 / 3, 1 / 3], [0.6, 0.2], [0.2, 0.6], [0.2, 0.2], [0.45, 0.45], [0.1, 0.45], [0.45, 0.1]];

// Finds the glowing surfaces of a modelled part. Returns emitters in the part's own frame:
// { p: [x,y,z], n: [x,y,z], color: [r,g,b] (radiance x area), flux, size }
export function deriveEmitters(geometry, material) {
  if (!material?.emissiveMap || Array.isArray(material)) return [];
  const data = pixels(material.emissiveMap);
  const pos = geometry.attributes.position, uv = geometry.attributes.uv;
  if (!data || !pos || !uv) return [];
  const cell = geometry.attributes.cell, col = geometry.attributes.color, index = geometry.index;
  const count = index ? index.count : pos.count;
  const clusters = new Map();

  for (let t = 0; t + 2 < count; t += 3) {
    const i0 = index ? index.getX(t) : t, i1 = index ? index.getX(t + 1) : t + 1, i2 = index ? index.getX(t + 2) : t + 2;
    A.fromBufferAttribute(pos, i0); B.fromBufferAttribute(pos, i1); Cc.fromBufferAttribute(pos, i2);
    N.crossVectors(AB.subVectors(B, A), AC.subVectors(Cc, A));
    const area = N.length() / 2;
    if (area < 0.004) continue;
    N.normalize();
    if (N.y > 0.7) continue; // skylights do not light the street

    const id = cell ? Math.round(cell.getX(i0)) : 0;
    let r = 0, g = 0, b = 0;
    if (id === -1 && col) {
      // neon tube: the colour sits in the vertices
      r = col.getX(i0) * 2.4; g = col.getY(i0) * 2.4; b = col.getZ(i0) * 2.4;
    } else {
      for (const [u, v] of SAMPLES) {
        const w = 1 - u - v;
        const su = uv.getX(i0) * w + uv.getX(i1) * u + uv.getX(i2) * v;
        const sv = uv.getY(i0) * w + uv.getY(i1) * u + uv.getY(i2) * v;
        const x = Math.min(GRID - 1, Math.max(0, (su * GRID) | 0)), y = Math.min(GRID - 1, Math.max(0, ((1 - sv) * GRID) | 0));
        const k = (y * GRID + x) * 4;
        r += toLinear[data[k]]; g += toLinear[data[k + 1]]; b += toLinear[data[k + 2]];
      }
      const s = (id > 0 ? 0.3 : id === -2 ? 1.3 : 0.62) / SAMPLES.length;
      r *= s; g *= s; b *= s;
    }
    const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    if (lum < 0.012) continue;

    M.copy(A).add(B).add(Cc).divideScalar(3);
    const ax = Math.abs(N.x) > Math.abs(N.z) ? (N.x > 0 ? 0 : 1) : (N.z > 0 ? 2 : 3);
    const key = `${Math.floor(M.x / 3.8)},${Math.floor(M.y / 3.6)},${Math.floor(M.z / 3.8)},${ax}`;
    let c = clusters.get(key);
    if (!c) clusters.set(key, c = { w: 0, x: 0, y: 0, z: 0, nx: 0, ny: 0, nz: 0, r: 0, g: 0, b: 0, area: 0 });
    const w = lum * area;
    c.w += w; c.x += M.x * w; c.y += M.y * w; c.z += M.z * w;
    c.nx += N.x * w; c.ny += N.y * w; c.nz += N.z * w;
    c.r += r * area; c.g += g * area; c.b += b * area;
    c.area += area;
  }

  return [...clusters.values()]
    .filter((c) => c.w > 0.09)
    .sort((p, q) => q.w - p.w)
    .slice(0, 9)
    .map((c) => {
      const n = [c.nx / c.w, c.ny / c.w, c.nz / c.w];
      const len = Math.hypot(...n) || 1;
      n.forEach((v, i) => { n[i] = v / len; });
      // stand just proud of the wall, so the light also catches awnings and frames around it
      const p = [c.x / c.w + n[0] * 0.3, c.y / c.w + n[1] * 0.3, c.z / c.w + n[2] * 0.3];
      return { p, n, color: [c.r, c.g, c.b], flux: c.w, size: Math.min(2.5, Math.sqrt(c.area) * 0.45) };
    });
}

/* ---------- emitters in the destination kit's geometry (places/kit.js) ---------- */
// Those parts carry `glow` (rgb, shines at night) and `surf.x` (surface layer; windows and shop layers
// glow by themselves). Average light of the lit layers, linear:
const LAYER_GLOW = { shop: [0.3, 0.17, 0.07], window: [0.16, 0.1, 0.045], archwindow: [0.15, 0.095, 0.045], lattice: [0.17, 0.1, 0.045] };
const LIT_LAYERS = new Map(Object.keys(LAYERS).map((name, i) => [i, LAYER_GLOW[name]]).filter(([, g]) => g));
const glowCache = new WeakMap();

// Returns [{ p, n, color, flux, size, oneSided, peak, area, down }] in the geometry's frame.
export function glowEmitters(geometry) {
  let out = glowCache.get(geometry);
  if (out) return out;
  const pos = geometry.attributes.position, glow = geometry.attributes.glow, surf = geometry.attributes.surf;
  const clusters = new Map();
  for (let t = 0; t + 2 < pos.count; t += 3) {
    let r = glow.getX(t), g = glow.getY(t), b = glow.getZ(t);
    const layer = LIT_LAYERS.get(Math.floor(surf.getX(t) + 0.5));
    const peak = Math.max(r, g, b);
    if (layer) { r += layer[0]; g += layer[1]; b += layer[2]; }
    const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    if (lum < 0.025) continue;
    A.fromBufferAttribute(pos, t); B.fromBufferAttribute(pos, t + 1); Cc.fromBufferAttribute(pos, t + 2);
    N.crossVectors(AB.subVectors(B, A), AC.subVectors(Cc, A));
    const area = N.length() / 2;
    if (area < 1e-4) continue;
    N.normalize();
    M.copy(A).add(B).add(Cc).divideScalar(3);
    // bright small lamps keep to themselves; dim surfaces gather in wider patches
    const lamp = peak >= 0.8, cell = lamp ? 1.6 : 3.8;
    const key = `${lamp},${Math.floor(M.x / cell)},${Math.floor(M.y / cell)},${Math.floor(M.z / cell)}`;
    let c = clusters.get(key);
    if (!c) clusters.set(key, c = { w: 0, x: 0, y: 0, z: 0, nx: 0, ny: 0, nz: 0, r: 0, g: 0, b: 0, area: 0, peak: 0 });
    const w = lum * area;
    c.w += w; c.x += M.x * w; c.y += M.y * w; c.z += M.z * w;
    c.nx += N.x * area; c.ny += N.y * area; c.nz += N.z * area;
    c.r += r * area; c.g += g * area; c.b += b * area;
    c.area += area; c.peak = Math.max(c.peak, peak);
  }
  out = [...clusters.values()]
    .filter((c) => c.w > 0.05)
    .sort((p, q) => q.peak * q.w - p.peak * p.w)
    .slice(0, 9)
    .map((c) => {
      const len = Math.hypot(c.nx, c.ny, c.nz);
      const n = len > 1e-6 ? [c.nx / len, c.ny / len, c.nz / len] : [0, -1, 0];
      return {
        p: [c.x / c.w + n[0] * 0.3, c.y / c.w + n[1] * 0.3, c.z / c.w + n[2] * 0.3], n, color: [c.r, c.g, c.b], flux: c.w,
        size: Math.min(2.5, Math.sqrt(c.area) * 0.45), oneSided: Math.min(1, len / c.area) * 0.85, peak: c.peak, area: c.area,
        down: c.ny / c.area,
      };
    });
  glowCache.set(geometry, out);
  return out;
}

// Things whose lamps are too small to find by area, or are not painted on the atlas.
export function fixedEmitters(name) {
  if (name === 'st_lantern') return [{ p: [0, 1.78, 0], n: [0, 1, 0], color: KELVIN.lantern.map((v) => v * 1.6), flux: 0.8, size: 0.35, omni: true, glow: true }];
  return null;
}
