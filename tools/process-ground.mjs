// Turns the raw scans in .cache/ground/ (tools/fetch-ground.mjs) into the small files under assets/ground/:
//   <name>_c.jpg  colour, 768 px, broad light and dark patches evened out so that the tiling does not show
//   <name>_n.jpg  512 px: R, G = tangent space normal (OpenGL), B = height
//   ground.json   mean linear colour of every layer (src/ground.js matches the places' tints against it)
// The forest canopy layer (hillsides seen from far off) has no scan and is generated here.
import { mkdir, writeFile, stat } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import sharp from 'sharp';
import { ACG_TEXTURES, PH_TEXTURES } from './fetch-ground.list.mjs';

const root = new URL('../', import.meta.url).pathname;
const src = `${root}.cache/ground/`, out = `${root}assets/ground/`;
await mkdir(out, { recursive: true });
const C = 768, N = 512;
const lin = Float64Array.from({ length: 256 }, (_, i) => {
  const c = i / 255;
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
});
const srgb = (l) => {
  const c = l <= 0.0031308 ? l * 12.92 : 1.055 * Math.pow(l, 1 / 2.4) - 0.055;
  return Math.max(0, Math.min(255, Math.round(c * 255)));
};
const exists = (p) => stat(p).then(() => true, () => false);
const raw = async (file, size, channels) => {
  let img = sharp(file).resize(size, size, { fit: 'fill' });
  img = channels === 1 ? img.greyscale() : img.removeAlpha().toColourspace('srgb');
  const { data, info } = await img.raw().toBuffer({ resolveWithObject: true });
  if (info.channels === channels) return data;
  const o = Buffer.alloc(size * size * channels);
  for (let i = 0; i < size * size; i++) for (let k = 0; k < channels; k++) o[i * channels + k] = data[i * info.channels + Math.min(k, info.channels - 1)];
  return o;
};

async function sources() {
  const list = [];
  for (const name of Object.values(PH_TEXTURES)) {
    const dir = `${src}tex/${name}/`, pick = async (k) => (await exists(`${dir}${k}.jpg`) ? `${dir}${k}.jpg` : `${dir}${k}.png`);
    list.push({ name, color: await pick('color'), normal: await pick('normal'), height: await pick('height') });
  }
  for (const [id, name] of Object.entries(ACG_TEXTURES)) {
    const dir = `${src}acgx/${id}/`;
    await mkdir(dir, { recursive: true });
    execFileSync('unzip', ['-o', '-j', '-q', `${src}acg/${id}.zip`, '*_Color.jpg', '*_NormalGL.jpg', '*_Displacement.jpg', '-d', dir]);
    const f = (k) => `${dir}${id}_1K-JPG_${k}.jpg`;
    list.push({ name, color: f('Color'), normal: f('NormalGL'), height: f('Displacement') });
  }
  return list;
}

// Removes the broad light and dark areas of a tile (they are what gives a repeat away), wrapping round.
function flatten(px, size, amount) {
  const G = 12, sum = new Float64Array(G * G * 3), count = new Float64Array(G * G), mean = [0, 0, 0];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 3, c = Math.floor((y / size) * G) * G + Math.floor((x / size) * G);
      for (let k = 0; k < 3; k++) { const v = lin[px[i + k]]; sum[c * 3 + k] += v; mean[k] += v; }
      count[c]++;
    }
  }
  for (let k = 0; k < 3; k++) mean[k] /= size * size;
  const lum = (r, g, b) => 0.21 * r + 0.72 * g + 0.07 * b;
  const cells = Float64Array.from({ length: G * G }, (_, c) => lum(sum[c * 3], sum[c * 3 + 1], sum[c * 3 + 2]) / count[c]);
  const total = lum(...mean);
  for (let y = 0; y < size; y++) {
    const fy = (y / size) * G - 0.5, iy = Math.floor(fy), ty = fy - iy;
    for (let x = 0; x < size; x++) {
      const fx = (x / size) * G - 0.5, ix = Math.floor(fx), tx = fx - ix;
      const at = (a, b) => cells[((b + G) % G) * G + ((a + G) % G)];
      const local = (at(ix, iy) * (1 - tx) + at(ix + 1, iy) * tx) * (1 - ty) + (at(ix, iy + 1) * (1 - tx) + at(ix + 1, iy + 1) * tx) * ty;
      const k = 1 + (Math.min(1.7, total / Math.max(1e-4, local)) - 1) * amount;
      const i = (y * size + x) * 3;
      for (let j = 0; j < 3; j++) px[i + j] = srgb(lin[px[i + j]] * k);
    }
  }
  return mean;
}

const meanOf = (px) => {
  const m = [0, 0, 0];
  for (let i = 0; i < px.length; i += 3) for (let k = 0; k < 3; k++) m[k] += lin[px[i + k]];
  return m.map((v) => +(v / (px.length / 3)).toFixed(4));
};

async function save(name, color, normal) {
  await sharp(color, { raw: { width: C, height: C, channels: 3 } }).jpeg({ quality: 80, mozjpeg: true }).toFile(`${out}${name}_c.jpg`);
  await sharp(normal, { raw: { width: N, height: N, channels: 3 } }).jpeg({ quality: 82, chromaSubsampling: '4:4:4', mozjpeg: true }).toFile(`${out}${name}_n.jpg`);
}

/* ---------- forest canopy seen from a distance: 40 m of tree crowns ---------- */
async function canopy() {
  let seed = 11;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const col = new Float32Array(C * C * 3), h = new Float32Array(C * C).fill(0);
  for (let i = 0; i < C * C; i++) { const k = 0.6 + rnd() * 0.8; col.set([0.012 * k, 0.018 * k, 0.008 * k], i * 3); }
  const blob = (cx, cy, r, top, c) => {
    for (let y = Math.floor(cy - r); y <= cy + r; y++) {
      for (let x = Math.floor(cx - r); x <= cx + r; x++) {
        const dx = (x - cx) / r, dy = (y - cy) / r, q = dx * dx + dy * dy;
        if (q > 1) continue;
        const i = ((y + C * 4) % C) * C + ((x + C * 4) % C), z = top - q * r * 0.55 + (rnd() - 0.5) * 5;
        if (z <= h[i]) continue;
        h[i] = z;
        const s = 0.72 + rnd() * 0.56 - (dx + dy) * 0.16;
        col[i * 3] = c[0] * s; col[i * 3 + 1] = c[1] * s; col[i * 3 + 2] = c[2] * s;
      }
    }
  };
  const tones = [[0.045, 0.085, 0.022], [0.07, 0.115, 0.028], [0.03, 0.062, 0.028], [0.1, 0.13, 0.03], [0.038, 0.07, 0.02], [0.085, 0.1, 0.035]];
  for (let gy = 0; gy < 12; gy++) {
    for (let gx = 0; gx < 12; gx++) {
      const cx = ((gx + rnd() * 0.9) * C) / 12, cy = ((gy + rnd() * 0.9) * C) / 12, R = 22 + rnd() * rnd() * 30;
      const tone = tones[Math.floor(rnd() * tones.length)], tall = 50 + rnd() * 50, spiky = rnd() < 0.4;
      for (let i = 0; i < 220; i++) {
        const a = rnd() * 6.283, q = Math.sqrt(rnd()), r = R * q;
        const dome = spiky ? (1 - q) * R * 2.2 : Math.sqrt(1 - q * q * 0.9) * R * 1.1;
        const k = 0.6 + 0.6 * (1 - q) + (rnd() - 0.5) * 0.3;
        blob(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 3 + rnd() * 6, tall + dome, tone.map((v) => v * k));
      }
    }
  }
  const color = Buffer.alloc(C * C * 3);
  for (let i = 0; i < C * C * 3; i++) color[i] = srgb(col[i]);
  let max = 0;
  for (let i = 0; i < C * C; i++) max = Math.max(max, h[i]);
  const hz = (x, y) => h[((y + C) % C) * C + ((x + C) % C)];
  const normal = Buffer.alloc(N * N * 3);
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const X = Math.floor((x * C) / N), Y = Math.floor((y * C) / N);
      let dx = 0, dy = 0, z = 0;
      for (let k = -2; k <= 2; k++) {
        dx += hz(X + 4, Y + k) - hz(X - 4, Y + k);
        dy += hz(X + k, Y - 4) - hz(X + k, Y + 4);
        z += hz(X + k, Y) + hz(X, Y + k);
      }
      const nx = -(dx / 5) / 34, ny = -(dy / 5) / 34, l = Math.hypot(nx, ny, 1);
      const i = (y * N + x) * 3;
      normal[i] = Math.round((nx / l) * 127 + 128);
      normal[i + 1] = Math.round((ny / l) * 127 + 128);
      normal[i + 2] = Math.round(Math.min(1, z / 10 / max) * 255);
    }
  }
  await save('canopy', color, normal);
  return meanOf(color);
}

// Parched grass has no scan of its own: the blades of the meadow scan turned to straw, over a little of the
// dead litter scan, so that it keeps the structure of grass.
function straw(blades, litter) {
  let mean = 0;
  for (let i = 0; i < blades.length; i += 3) mean += 0.21 * lin[blades[i]] + 0.72 * lin[blades[i + 1]] + 0.07 * lin[blades[i + 2]];
  mean /= blades.length / 3;
  for (let i = 0; i < litter.length; i += 3) {
    const v = (0.21 * lin[blades[i]] + 0.72 * lin[blades[i + 1]] + 0.07 * lin[blades[i + 2]]) / mean;
    const tone = [0.25 * Math.pow(v, 1.1), 0.185 * Math.pow(v, 1.15), 0.062 * Math.pow(v, 1.3)];
    for (let k = 0; k < 3; k++) litter[i + k] = srgb(tone[k] * 0.72 + lin[litter[i + k]] * [0.82, 0.9, 0.62][k] * 0.28);
  }
  return litter;
}

const info = {};
let blades = null;
const list = await sources();
list.sort((a, b) => (a.name === 'grass' ? -1 : b.name === 'grass' ? 1 : 0));
for (const s of list) {
  let color = await raw(s.color, C, 3);
  flatten(color, C, s.name === 'paving' || s.name.startsWith('rock') ? 0.35 : 0.75);
  if (s.name === 'grass') blades = { color: Buffer.from(color), normal: s.normal, height: s.height };
  if (s.name === 'dry') {
    color = straw(blades.color, color);
    s.normal = blades.normal;
    s.height = blades.height;
  }
  const nor = await raw(s.normal, N, 3), hgt = await raw(s.height, N, 1);
  // height stretched to its own range, so that every layer blends with the same strength
  const sorted = Uint8Array.from(hgt).sort();
  const lo = sorted[Math.floor(sorted.length * 0.02)], hi = sorted[Math.floor(sorted.length * 0.98)];
  for (let i = 0; i < N * N; i++) nor[i * 3 + 2] = Math.max(0, Math.min(255, Math.round(((hgt[i] - lo) / Math.max(1, hi - lo)) * 255)));
  await save(s.name, color, nor);
  info[s.name] = meanOf(color);
}
info.canopy = await canopy();
await writeFile(`${out}ground.json`, `${JSON.stringify(info, null, 1)}\n`);
console.log(info);
