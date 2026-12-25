// The shape of the land beside a road: one grid of rows (along the road) and columns (across it), shared by
// the built-in regions (world.js) and the destinations (places/engine.js). The places give the broad shape;
// this adds what makes it read as land on slopes: spurs and gullies, rock ledges and crags.
//
// Everything is a pure function of (row, column), cached, so neighbouring chunks meet exactly, normals are
// smooth across their seams, and whatever is planted or built with surfaceY() stands on the drawn ground.
import * as THREE from 'three';
import { fbm, noise, ridged, smooth } from './places/terrain.js';
import { paint, LAYERS, SURF } from './ground.js';

export const ROWS = 32; // rows per chunk

// distances from the centre line at which the ground has a vertex, both sides of a road `half` wide
export function columns(half, extra = []) {
  const set = [half];
  const add = (v, gap = 0.3) => { if (v > half && set.every((q) => Math.abs(q - v) > gap)) set.push(v); };
  for (const v of extra) add(v, 0.12); // two segments may name the same kerb
  for (const v of [0.3, 1.2, 2.4, 3.8, 5.4, 7.2]) add(half + v);
  for (let v = half + 9.4; v < 64; v += v < half + 30 ? 2.8 : 3.8) add(v);
  for (const v of [66, 72, 79, 87, 96, 107, 120, 135, 153, 175, 201, 233, 272, 322, 390, 480, 600]) add(v);
  const right = set.sort((a, b) => a - b);
  return [...right.map((v) => -v).reverse(), ...right];
}

export class Terrain {
  // base(s, d): the height the place asks for. describe(s, d, y, slope): what lies there, see ground.js.
  constructor({ chunk = 80, offsets, half, roadX, roadY, base, describe, level = 0 }) {
    Object.assign(this, { chunk, offsets, half, roadX, roadY, base, describe, level });
    this.step = chunk / ROWS;
    this.bases = new Map();
    this.rows = new Map();
    // the columns a slope is measured between: a few metres either side, so that steps do not count
    this.span = offsets.map((d, j) => {
      let a = j, b = j;
      while (a > 0 && d - offsets[a] < 3.5) a--;
      while (b < offsets.length - 1 && offsets[b] - d < 3.5) b++;
      return [a, b];
    });
  }

  reset() { this.bases.clear(); this.rows.clear(); }

  baseRow(r) {
    let row = this.bases.get(r);
    if (row) return row;
    const s = r * this.step, off = this.offsets;
    row = new Float32Array(off.length);
    for (let j = 0; j < off.length; j++) row[j] = Math.abs(off[j]) <= this.half ? this.roadY(s) - 0.05 : this.base(s, off[j]);
    this.bases.set(r, row);
    return row;
  }

  // returns the change of height; this.hollow says how deep in a gully (-1) or high on a spur (1) it is
  relief(s, d, y, slope, scale) {
    const a = Math.abs(d), half = this.half;
    this.hollow = 0;
    if (scale <= 0.01 || a <= half + 1.5) return 0;
    // (a rock face that rises from the verge is rough from its very foot)
    const face = smooth(0.8, 1.6, slope);
    let k = smooth(0.2, 0.72, slope) * scale * smooth(half + 4 - 2.5 * face, half + 12 - 6 * face, a);
    k *= smooth(this.level + 0.5, this.level + 1.8, y); // nothing moves at or under the water
    if (k <= 0) return 0;
    const side = d < 0 ? 3 : 8;
    const amp = Math.min(3.6, 0.8 + (a - 10) * 0.05) + smooth(80, 210, a) * 9;
    const u = s + fbm(s / 27 + side, a / 33, 2) * 11 + a * 0.3 * fbm(a / 61, side);
    const fine = 1 - smooth(45, 95, a); // columns are too far apart out there for anything small
    let h = (ridged(u / (19 + a * 0.24), a / (85 + a * 0.6) + side, 3) - 0.55) * amp * 1.8;
    this.hollow = Math.max(-1, Math.min(1, h / amp)) * k;
    h += Math.max(0, noise(s / 23 + side, a / (17 + a * 0.12)) - 0.56) * amp * 2.2; // crags standing proud
    if (fine > 0) {
      h += (ridged(u / 6.5 + 31, a / 23, 2) - 0.55) * Math.min(1.5, amp * 0.55) * fine;
      h += fbm(s / 5.7, d / 4.9, 2) * Math.min(1.1, amp * 0.34) * fine;
      // beds of harder rock stand out of a steep face as ledges
      if (slope > 0.75) {
        const step = 3.2 + 2.4 * noise(s / 41, side);
        const t = (y + h * 0.4 + fbm(s / 29, a / 29, 2) * 3.5) / step, f = t - Math.floor(t);
        h += (smooth(0.45, 0.92, f) - f) * step * smooth(0.75, 1.5, slope) * 0.8 * fine;
      }
    }
    return h * k;
  }

  // Terraces (flat, riser, flat): made by hand, and often paved or walled over by the place, so they are
  // left exactly as given. A riser taller than a few metres is no terrace: it is a cliff with a flat top.
  stepped(heights, j) {
    const off = this.offsets;
    let changes = 0, state = -1, climb = 0;
    for (let c = Math.max(1, j - 5); c <= Math.min(off.length - 1, j + 5); c++) {
      if (Math.abs(off[c]) <= this.half || Math.abs(off[c - 1]) <= this.half) continue;
      const rise = heights[c] - heights[c - 1], slope = Math.abs(rise) / (off[c] - off[c - 1]);
      climb = slope > 0.3 ? climb + rise : 0;
      if (Math.abs(climb) > 6) return false;
      const now = slope < 0.08 ? 0 : slope > 0.3 ? 1 : -1;
      if (now < 0) continue;
      if (state >= 0 && now !== state) changes++;
      state = now;
    }
    return changes >= 2;
  }

  row(r) {
    let row = this.rows.get(r);
    if (row) return row;
    if (this.rows.size > 1400) this.reset(); // some 3 km of road
    const off = this.offsets, n = off.length, s = r * this.step;
    const mid = this.baseRow(r), back = this.baseRow(r - 2), ahead = this.baseRow(r + 2);
    row = {
      y: new Float32Array(n), w: new Float32Array(n * LAYERS), tint: new Float32Array(n * 3),
      stone: new Float32Array(n * 4), warm: new Float32Array(n), verge: new Float32Array(n),
    };
    for (let j = 0; j < n; j++) {
      const d = off[j], a = Math.abs(d), [p, q] = this.span[j];
      const across = (mid[q] - mid[p]) / (off[q] - off[p]), along = (ahead[j] - back[j]) / (4 * this.step);
      const slope = a <= this.half ? 0 : Math.hypot(across, along);
      const look = this.describe(s, d, mid[j], slope);
      // hillsides that carry trees are forest when seen from far off
      let canopy = 0;
      if (look.forest > 0 && a > 80) {
        canopy = look.forest * smooth(80, 150, a) * smooth(-0.16, 0.1, fbm(s / 140 + 3, d / 110, 3))
          * smooth(0.06, 0.2, slope) * (1 - smooth(110, 170, mid[j] - this.roadY(s)));
      }
      let scale = paint(look.mix, look.steep, canopy, look.shade ?? 1, row, j) * (look.relief ?? 1);
      if (a > this.half + 4 && Math.abs(d) < 160 && this.stepped(mid, j)) {
        scale = 0;
        row.stone[j * 4 + 3] = 0; // earth banks, not crags
      }
      let y = mid[j];
      if (a > this.half) {
        y += this.relief(s, d, y, slope, scale);
        if (mid[j] > this.level + 0.4) y = Math.max(y, this.level + 0.35);
        this.erode(row, j);
      }
      row.y[j] = y;
      row.verge[j] = look.verge ?? 0;
    }
    this.rows.set(r, row);
    return row;
  }

  // spurs catch the light and dry out; gullies are shaded and full of fallen stone
  erode(row, j) {
    const h = this.hollow;
    if (!h) return;
    const k = 1 + 0.24 * h;
    for (let c = 0; c < 3; c++) { row.tint[j * 3 + c] *= k; row.stone[j * 4 + c] *= k; }
    if (h < -0.2 && row.stone[j * 4 + 3] > 0.5) {
      const share = Math.min(0.55, (-h - 0.2) * 1.2), W = j * LAYERS;
      for (let c = 0; c < LAYERS; c++) row.w[W + c] *= 1 - share;
      row.w[W + SURF.stony] += share;
    }
  }

  // works out a few rows of chunk k before it is needed, so that building it does not stall a frame
  prepare(k, count = 2) {
    for (let r = k * ROWS - 1; r <= (k + 1) * ROWS + 1 && count > 0; r++) {
      if (!this.rows.has(r)) { this.row(r); count--; }
    }
  }

  // the height of the drawn ground at any point
  surfaceY(s, d) {
    const off = this.offsets, r = Math.floor(s / this.step), ts = s / this.step - r;
    let j = 0, hi = off.length - 2;
    while (j < hi) { const m = (j + hi + 1) >> 1; if (d > off[m]) j = m; else hi = m - 1; }
    const td = (d - off[j]) / (off[j + 1] - off[j]);
    const p = this.row(r).y, q = this.row(r + 1).y;
    // the same two triangles as the mesh
    return td + ts <= 1 ? p[j] + (p[j + 1] - p[j]) * td + (q[j] - p[j]) * ts
      : q[j + 1] + (q[j] - q[j + 1]) * (1 - td) + (p[j + 1] - q[j + 1]) * (1 - ts);
  }

  // the ground mesh of chunk k, in chunk-local coordinates (z = 0 at its start), with a gap for the road
  geometry(k) {
    const off = this.offsets, n = off.length, s0 = k * this.chunk, first = k * ROWS;
    const count = (ROWS + 1) * n;
    const pos = new Float32Array(count * 3), nor = new Float32Array(count * 3);
    const w0 = new Float32Array(count * 4), w1 = new Float32Array(count * 4), w2 = new Float32Array(count * 4);
    const tint = new Float32Array(count * 3), stone = new Float32Array(count * 4), warm = new Float32Array(count);
    const gnd = new Float32Array(count * 4);
    // the along-road coordinate repeats every 720 m, which every texture's size divides
    const along = (((k % 9) + 9) % 9) * this.chunk;
    const xs = Array.from({ length: ROWS + 3 }, (_, i) => this.roadX((first + i - 1) * this.step));
    for (let i = 0; i <= ROWS; i++) {
      const row = this.row(first + i), back = this.row(first + i - 1).y, ahead = this.row(first + i + 1).y;
      const x0 = xs[i + 1], run = xs[i + 2] - xs[i];
      for (let j = 0; j < n; j++) {
        const v = i * n + j, d = off[j];
        pos[v * 3] = x0 + d; pos[v * 3 + 1] = row.y[j]; pos[v * 3 + 2] = -i * this.step;
        // normal from the neighbours: across the row (dx, dy, 0) x along the road (run, rise, -2 steps)
        const p = j ? j - 1 : j, q = j < n - 1 ? j + 1 : j;
        const dx = off[q] - off[p], dy = row.y[q] - row.y[p];
        const rise = ahead[j] - back[j], len = 2 * this.step;
        const nx = -dy * len, ny = dx * len, nz = dx * rise - dy * run;
        const l = Math.hypot(nx, ny, nz) || 1;
        nor[v * 3] = nx / l; nor[v * 3 + 1] = ny / l; nor[v * 3 + 2] = nz / l;
        for (let c = 0; c < 4; c++) {
          w0[v * 4 + c] = row.w[j * LAYERS + c];
          w1[v * 4 + c] = row.w[j * LAYERS + 4 + c];
          w2[v * 4 + c] = row.w[j * LAYERS + 8 + c];
          stone[v * 4 + c] = row.stone[j * 4 + c];
        }
        for (let c = 0; c < 3; c++) tint[v * 3 + c] = row.tint[j * 3 + c];
        warm[v] = row.warm[j];
        gnd[v * 4] = x0 + d; gnd[v * 4 + 1] = along + i * this.step;
        gnd[v * 4 + 2] = Math.abs(d) - this.half; gnd[v * 4 + 3] = row.verge[j];
      }
    }
    const skip = off.indexOf(-this.half);
    const idx = [];
    for (let i = 0; i < ROWS; i++) {
      for (let j = 0; j < n - 1; j++) {
        if (skip === j) continue;
        const a = i * n + j, b = a + 1, c = a + n, d = c + 1;
        idx.push(a, b, c, b, d, c);
      }
    }
    const g = new THREE.BufferGeometry();
    const set = (name, data, size) => g.setAttribute(name, new THREE.BufferAttribute(data, size));
    set('position', pos, 3); set('normal', nor, 3);
    set('aW0', w0, 4); set('aW1', w1, 4); set('aW2', w2, 4);
    set('aTint', tint, 3); set('aStone', stone, 4); set('aWarm', warm, 1); set('aGnd', gnd, 4);
    g.setIndex(idx);
    g.computeBoundingSphere();
    return g;
  }
}
