// Parking bays let into the pavement of city streets: asphalt at road height from the edge
// of the carriageway out to a kerb of their own. traffic.js parks its cars in them; other
// roadside things should keep out of them (see parkingBay).
import * as THREE from 'three';
import { ROAD_HALF, roadX, roadY, groundY, biomeAt, hash } from './road.js';
import { place } from './regions.js';
import { weatherize } from './weather.js';
import asphaltDiff from '../assets/tex/asphalt_diff.jpg';
import asphaltNor from '../assets/tex/asphalt_nor.jpg';

const { floor, max, min, ceil } = Math;

// outer: the kerb face; centre: where a parked car's middle line runs; reach: how far from the
// centre line walkers and furniture should stay where there is a bay
export const PARKING = { outer: 9.45, centre: 8.25, taper: 1.3, slot: 5.6, reach: 10 };
// stretches of every 80 m of road that stay clear of lamp posts (which stand at 9, 12, 36, 52 and 63 m)
const BLOCK = 80;
const SPANS = [[15.5, 33], [39.5, 49], [66.5, 86]];

// bay j of 80 m block i on one side (the sign of the world offset), or null
export function bayAt(i, j, side) {
  if (hash(i * 7.31 + j * 2.17 + side * 0.53 + place.region * 13.7) > 0.8) return null;
  const s0 = i * BLOCK + SPANS[j][0], s1 = i * BLOCK + SPANS[j][1];
  if (biomeAt(s0)[1] < 0.8 || biomeAt(s1)[1] < 0.8) return null;
  const slots = max(1, floor((s1 - s0 - 2) / PARKING.slot));
  return { i, j, side, s0, s1, slots, length: (s1 - s0 - 2) / slots };
}

// The bay that covers s on the side of the road where the world offset has the sign of
// `side`, or null. A bay reaches from ROAD_HALF to PARKING.reach either side of the road.
export function parkingBay(s, side, margin = 0) {
  const i = floor(s / BLOCK);
  for (const k of [i, i - 1]) {
    for (let j = 0; j < SPANS.length; j++) {
      const b = bayAt(k, j, side < 0 ? -1 : 1);
      if (b && s > b.s0 - margin && s < b.s1 + margin) return b;
    }
  }
  return null;
}

// How far out the kerb face is at s: ROAD_HALF, stepping out to PARKING.outer along a bay.
// A road surface with a raised pavement moves its kerb to this distance.
export function bayEdge(s, side) {
  const b = parkingBay(s, side);
  if (!b) return ROAD_HALF;
  return ROAD_HALF + (PARKING.outer - ROAD_HALF) * max(0, min(1, (s - b.s0) / PARKING.taper, (b.s1 - s) / PARKING.taper));
}

// the values of s in (from, to) where a ribbon needs a row of its own to follow the bay edges
export function bayBreaks(from, to) {
  const out = new Set();
  for (let i = floor(from / BLOCK) - 1; i <= floor(to / BLOCK); i++) {
    for (let j = 0; j < SPANS.length; j++) {
      for (const side of [1, -1]) {
        const b = bayAt(i, j, side);
        if (!b) continue;
        for (const s of [b.s0, b.s0 + PARKING.taper, b.s1 - PARKING.taper, b.s1]) if (s > from && s < to) out.add(s);
      }
    }
  }
  return [...out].sort((a, b) => a - b);
}

function texture(url, colour) {
  if (typeof Image === 'undefined') return null; // headless runs
  const t = new THREE.TextureLoader().load(url);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  if (colour) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// vertex colours multiply the asphalt photograph, which is dark: hence values above one
const SURFACE = [0.86, 0.86, 0.88], KERB = [2.8, 2.7, 2.45], APRON = [1.75, 1.68, 1.55], PAINT = [5.2, 5.1, 4.8];

export class ParkingBays {
  constructor(parent) {
    this.parent = parent;
    this.chunks = new Map(); // 80 m block index -> mesh or null
    this.material = new THREE.MeshStandardMaterial({
      map: texture(asphaltDiff, true), normalMap: texture(asphaltNor), vertexColors: true, roughness: 0.88, metalness: 0,
    });
    weatherize(this.material);
  }

  build(i) {
    const pos = [], uv = [], col = [], idx = [];
    const base = i * BLOCK;
    // a strip between two rows of points given as [d, y, s]; wound to face the sky (or the road)
    const strip = (rows, side, color) => {
      const first = pos.length / 3, n = rows[0].length;
      for (const row of rows) {
        for (const [d, y, s] of row) {
          pos.push(roadX(s) + side * d, y, -(s - base));
          uv.push(d / 5 + y, (s % 400) / 5);
          col.push(...color);
        }
      }
      for (let r = 0; r < rows.length - 1; r++) {
        for (let k = 0; k < n - 1; k++) {
          const a = first + r * n + k, b = a + n, c = b + 1, d = a + 1;
          if (side > 0) idx.push(a, b, c, a, c, d);
          else idx.push(a, c, b, a, d, c);
        }
      }
    };

    for (const side of [1, -1]) {
      for (let j = 0; j < SPANS.length; j++) {
        const bay = bayAt(i, j, side);
        if (!bay) continue;
        const { s0, s1 } = bay, T = PARKING.taper;
        const at = [s0, s0 + T];
        for (let s = ceil((s0 + T + 0.3) / 4) * 4; s < s1 - T - 0.3; s += 4) at.push(s);
        at.push(s1 - T, s1);
        const outer = (s) => ROAD_HALF + (PARKING.outer - ROAD_HALF) * max(0, min(1, (s - s0) / T, (s1 - s) / T));
        const top = (s) => roadY(s) - 0.004, lip = (s) => roadY(s) + 0.055;
        const row = (d, y) => at.map((s) => [d(s), y(s), s]);
        const kerbIn = row(outer, top), kerbUp = row(outer, lip), kerbOut = row((s) => outer(s) + 0.19, lip);
        const down = row((s) => outer(s) + 0.75, (s) => groundY(s, side * (outer(s) + 0.75)) - 0.02);
        strip([row(() => ROAD_HALF - 0.08, (s) => roadY(s) - 0.012), kerbIn], side, SURFACE);
        strip([kerbIn.map((p) => [...p]), kerbUp], side, KERB);
        strip([kerbUp.map((p) => [...p]), kerbOut], side, KERB);
        strip([kerbOut.map((p) => [...p]), down], side, APRON);

        // the dashed line between the lane and the bay, and a tick between neighbouring places
        const paint = (d0, d1, a, b) => strip([[[d0, roadY(a) + 0.002, a], [d0, roadY(b) + 0.002, b]], [[d1, roadY(a) + 0.002, a], [d1, roadY(b) + 0.002, b]]], side, PAINT);
        for (let s = s0 + 0.6; s + 0.9 < s1 - 0.5; s += 1.8) paint(ROAD_HALF + 0.04, ROAD_HALF + 0.14, s, s + 0.9);
        for (let n = 0; n <= bay.slots; n++) {
          const s = s0 + 1 + n * bay.length;
          const far = min(outer(s) - 0.1, PARKING.outer - 0.1);
          if (far > ROAD_HALF + 0.5) paint(ROAD_HALF + 0.14, far, s - 0.05, s + 0.05);
        }
      }
    }
    if (!pos.length) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    const mesh = new THREE.Mesh(g, this.material);
    mesh.receiveShadow = true;
    this.parent.add(mesh);
    return mesh;
  }

  // keep the bays between s = from and s = to in place
  update(from, to, origin) {
    const i0 = floor(from / BLOCK), i1 = floor(to / BLOCK);
    for (const [i, mesh] of this.chunks) {
      if (i < i0 - 1 || i > i1 + 1) this.drop(i, mesh);
    }
    for (let i = i0; i <= i1; i++) {
      if (!this.chunks.has(i)) this.chunks.set(i, this.build(i));
    }
    for (const [i, mesh] of this.chunks) if (mesh) mesh.position.z = -(i * BLOCK - origin);
  }

  drop(i, mesh) {
    if (mesh) {
      this.parent.remove(mesh);
      mesh.geometry.dispose();
    }
    this.chunks.delete(i);
  }

  clear() {
    for (const [i, mesh] of this.chunks) this.drop(i, mesh);
  }
}
