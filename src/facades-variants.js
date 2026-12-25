// A second build of a house part, made from the first without running the pack again: mirrored
// (door, tank and stair on the other side) and with a storey more or less. Works on the finished
// geometry of src/places/kit.js, so it serves every pack.
import * as THREE from 'three';

const ATTRS = ['position', 'normal', 'tuv', 'color', 'glow', 'surf', 'fex', 'uv'];
const cache = new WeakMap();

export const vertexCount = (g) => g.userData.signStart ?? g.attributes.position.count;

// the upper floors a part was drawn with: [{ y, fh }] from the facade() calls
export function upperFloors(bands = []) {
  const seen = new Map();
  for (const b of bands) if (b.y > 1.5 && b.fh > 2 && b.fh < 4.6) seen.set(Math.round(b.y * 4), b);
  return [...seen.values()].sort((a, b) => a.y - b.y);
}

// tiles: layer id -> metres per texture repeat (0 = drawn once across the quad)
export function variant(geometry, { floors = 0, mirror = false, bands, tiles }) {
  const key = `${floors}|${mirror}`;
  let made = cache.get(geometry);
  if (!made) cache.set(geometry, made = new Map());
  let out = made.get(key);
  if (out) return out;

  const src = ATTRS.filter((n) => geometry.attributes[n]).map((n) => [n, geometry.attributes[n]]);
  const count = geometry.attributes.position.count, solid = vertexCount(geometry);
  const pos = geometry.attributes.position.array, nor = geometry.attributes.normal.array;
  const uppers = upperFloors(bands || geometry.userData.bands);
  // the storey that is repeated (first upper floor) or taken out (the top one)
  const band = floors > 0 ? uppers[0] : floors < 0 && uppers.length > 1 ? uppers[uppers.length - 1] : null;
  const h = band ? floors * band.fh : 0;
  const lo = band ? band.y - 0.2 : 0, cut = band ? lo + band.fh : 0;

  // list of [first source vertex, y shift per corner or null]
  const tris = [], signs = [];
  for (let v = 0; v < count; v += 3) {
    const isSign = v >= solid;
    const list = isSign ? signs : tris;
    if (!band) { list.push([v, null]); continue; }
    const a = pos[v * 3 + 1], b = pos[v * 3 + 4], c = pos[v * 3 + 7];
    if (isSign) { // a board never stretches: it moves as a whole (two triangles)
      const s = v - ((v - solid) % 6);
      let mid = 0;
      for (let i = 0; i < 6; i++) mid += pos[(s + i) * 3 + 1] / 6;
      const d = mid > cut ? h : 0;
      list.push([v, [d, d, d]]);
      continue;
    }
    const min = Math.min(a, b, c), max = Math.max(a, b, c);
    const inBand = min >= lo - 0.02 && max <= cut + 0.02;
    if (min >= cut - 0.02) list.push([v, [h, h, h]]);
    else if (floors < 0 && inBand) continue;
    else if (max <= cut + 0.02) {
      list.push([v, null]);
      if (floors > 0 && inBand) list.push([v, [h, h, h]]);
    } else { // spans the cut: stretched or shortened
      list.push([v, [a, b, c].map((y) => (y > cut - 0.02 ? h : floors < 0 && y > lo ? lo - y : 0))]);
    }
  }

  const all = tris.concat(signs), total = all.length * 3;
  const g = new THREE.BufferGeometry();
  const surf = geometry.attributes.surf.array;
  for (const [name, attr] of src) {
    const size = attr.itemSize, from = attr.array, to = new Float32Array(total * size);
    let o = 0;
    for (const [v, shift] of all) {
      const sign = v >= solid;
      const swap = mirror && !sign;
      for (let i = 0; i < 3; i++) {
        const corner = swap && i ? 3 - i : i, at = v + corner;
        for (let k = 0; k < size; k++) to[o + k] = from[at * size + k];
        const dy = shift ? shift[corner] : 0;
        if (name === 'position') {
          to[o + 1] += dy;
          if (mirror && !sign) to[o] = -to[o];
          else if (mirror) {
            // text must not come out backwards: a board keeps its own reading direction
            const s = v - ((v - solid) % 6);
            let cx = 0, cz = 0;
            for (let j = 0; j < 6; j++) { cx += pos[(s + j) * 3] / 6; cz += pos[(s + j) * 3 + 2] / 6; }
            if (Math.abs(nor[s * 3 + 2]) > Math.abs(nor[s * 3])) to[o] -= 2 * cx;
            else { to[o] = -to[o]; to[o + 2] = 2 * cz - to[o + 2]; }
          }
        } else if (name === 'normal') {
          if (mirror) to[o] = -to[o];
        } else if (name === 'tuv' && dy && !sign) {
          const k2 = tiles[Math.floor(surf[at * 4] + 0.5)];
          if (k2 && Math.abs(nor[at * 3 + 1]) < 0.5) to[o + 1] += dy / k2;
        }
        o += size;
      }
    }
    g.setAttribute(name, new THREE.BufferAttribute(to, size));
  }
  if (geometry.groups.length) {
    g.addGroup(0, tris.length * 3, 0);
    g.addGroup(tris.length * 3, signs.length * 3, 1);
  }
  g.userData = { bands: [], signStart: tris.length * 3, rise: h };
  g.computeBoundingSphere();
  g.computeBoundingBox();
  made.set(key, g);
  return g;
}

/* ================================ what a house is like ================================ */
const WALL_LAYERS = new Set(['plaster', 'brick', 'stone', 'rubble', 'wood', 'concrete', 'marble']);
const ROOF_LAYERS = new Set(['tile', 'darktile', 'thatch', 'metal', 'paint', 'wood', 'concrete']);
const infos = new WeakMap();

// footprint, eaves, ridge and roof type, read from the walls and roofs of the part
export function measure(geometry, names) {
  let out = infos.get(geometry);
  if (out !== undefined) return out;
  const p = geometry.attributes.position.array, n = geometry.attributes.normal.array, s = geometry.attributes.surf.array;
  const solid = vertexCount(geometry);
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9, side = -1e9, H = 0, ridge = 0;
  const slopes = []; // [top, area, foot] of every sloping face that could be a roof
  const flats = []; // heights of wide faces that look at the sky: roof decks
  for (let v = 0; v < solid; v += 3) {
    const name = names[Math.floor(s[v * 4] + 0.5)];
    const nx = n[v * 3], ny = n[v * 3 + 1], nz = n[v * 3 + 2];
    const a = v * 3, b = a + 3, c = a + 6;
    const minY = Math.min(p[a + 1], p[b + 1], p[c + 1]), maxY = Math.max(p[a + 1], p[b + 1], p[c + 1]);
    const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2];
    const wx = p[c] - p[a], wy = p[c + 1] - p[a + 1], wz = p[c + 2] - p[a + 2];
    const area = 0.5 * Math.hypot(uy * wz - uz * wy, uz * wx - ux * wz, ux * wy - uy * wx);
    if (ny > 0.97 && area > 2.5 && minY > 2.4) flats.push(minY);
    if (ny > 0.3 && ny < 0.97 && ROOF_LAYERS.has(name) && minY > 2.4 && area > 0.25) slopes.push([maxY, area, minY]);
    // some packs render their stucco as plain paint: a large upright sheet of it is a wall too
    const masonry = WALL_LAYERS.has(name) || (name === 'paint' && area > 6);
    if (!masonry || Math.abs(ny) > 0.3 || maxY - minY < 1.2 || minY < -3 && maxY < 0.5) continue;
    const xs = [p[a], p[b], p[c]], zs = [p[a + 2], p[b + 2], p[c + 2]];
    if (maxY < 1.3) continue;
    if (Math.abs(nx) > 0.9 && area > 0.8) {
      x0 = Math.min(x0, ...xs); x1 = Math.max(x1, ...xs); z0 = Math.min(z0, ...zs);
      side = Math.max(side, ...zs);
      H = Math.max(H, maxY);
    }
    if (Math.abs(nz) > 0.9) { z1 = Math.max(z1, ...zs); z0 = Math.min(z0, ...zs); x0 = Math.min(x0, ...xs); x1 = Math.max(x1, ...xs); }
  }
  geometry.computeBoundingBox();
  const box = geometry.boundingBox;
  if (x0 > x1) { x0 = box.min.x; x1 = box.max.x; }
  if (z0 > z1) z0 = box.min.z;
  if (z1 < -1e8) z1 = box.max.z;
  if (side < -1e8) side = z1;
  if (!H) H = box.max.y * 0.75;
  const w = x1 - x0, d = z1 - z0;
  let slope = 0, eave = 1e9;
  // not porches or awnings lower down
  for (const [y, area, foot] of slopes) if (y > H - 0.8) { slope += area; ridge = Math.max(ridge, y); eave = Math.min(eave, foot); }
  const pitched = slope > 0.45 * w * d;
  // the gable ends reach the ridge: the walls proper stop at the eaves
  if (pitched) { ridge = Math.max(ridge, H); H = Math.max(2.4, Math.min(H, eave + 0.2)); }
  out = w > 1.8 && w < 40 && d > 1 && H > 2.2
    ? { x0, x1, z0, z1, side, H, w, d, ridge: Math.max(ridge, H), pitched, top: box.max.y,
      // where things stand on a flat roof: the slab itself, which a parapet may rise well above
      deck: flats.reduce((a, y) => (y <= H + 0.25 && y > H - 1.4 && y > a ? y : a), 0) || H + 0.1 }
    : null;
  infos.set(geometry, out);
  return out;
}
