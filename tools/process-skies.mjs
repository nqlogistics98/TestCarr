// Turns the raw downloads of fetch-skies.mjs into the files under assets/sky/ that ship with the game:
//   <name>.jpg    the sky from the zenith to a few degrees below the horizon, `width` pixels round
//   <name>_s.jpg  a 512 px copy (reflections, haze colour, stand-in while the big one decodes)
//   skies.json    where the sun or moon stands in each photo, and how far down the crop reaches
import { mkdir, readFile, writeFile, readdir, unlink } from 'node:fs/promises';
import sharp from 'sharp';
import { DataUtils } from 'three';
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js';
import { SKIES } from './sky-list.mjs';

const root = new URL('../', import.meta.url).pathname;
const src = `${root}.cache/skies/`, out = process.env.SKY_OUT || `${root}assets/sky/`;
const BELOW = 6; // degrees kept under the horizon

await mkdir(out, { recursive: true });

// Brightest spot of the 1k HDR: azimuth and elevation in the photo's own frame, radians.
async function findSun(name) {
  const file = await readFile(`${src}${name}.hdr`);
  const { data, width, height } = new HDRLoader().parse(file.buffer.slice(file.byteOffset, file.byteOffset + file.length));
  const lum = new Float32Array(width * height / 2);
  let best = 0, at = 0;
  for (let i = 0; i < lum.length; i++) {
    lum[i] = DataUtils.fromHalfFloat(data[i * 4]) + DataUtils.fromHalfFloat(data[i * 4 + 1]) + DataUtils.fromHalfFloat(data[i * 4 + 2]);
    if (lum[i] > best) { best = lum[i]; at = i; }
  }
  // centroid of the bright pixels around it
  const bx = at % width, by = (at / width) | 0;
  let sx = 0, sy = 0, n = 0;
  for (let y = Math.max(0, by - 6); y <= Math.min(height / 2 - 1, by + 6); y++) {
    for (let dx = -6; dx <= 6; dx++) {
      const l = lum[y * width + ((bx + dx + width) % width)];
      if (l > best * 0.5) { sx += dx * l; sy += y * l; n += l; }
    }
  }
  const u = (bx + sx / n + 0.5) / width, v = (sy / n + 0.5) / height;
  return { az: (u - 0.5) * Math.PI * 2, el: (0.5 - v) * Math.PI };
}

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// Paints the moon and its glow out of the moonlit sky: the half towards it becomes a mirror image of
// the half away from it, joined smoothly at right angles to the moon.
function removeMoon(pixels, width, height, moon) {
  const clean = Buffer.from(pixels);
  const centre = (moon.az / (Math.PI * 2) + 0.5) * width; // column of the moon
  for (let x = 0; x < width; x++) {
    const d = ((((x + 0.5 - centre) / width) % 1) + 1.5) % 1 - 0.5; // turns from the moon, -0.5..0.5
    const k = 1 - smooth(70 / 360, 115 / 360, Math.abs(d));
    if (k <= 0) continue;
    const mirrored = ((Math.floor(centre + (0.5 - d) * width) % width) + width) % width;
    for (let y = 0; y < height; y++) {
      const i = (y * width + x) * 3, j = (y * width + mirrored) * 3;
      for (let n = 0; n < 3; n++) pixels[i + n] = Math.round(clean[i + n] * (1 - k) + clean[j + n] * k);
    }
  }
}

const manifest = {};
const only = process.argv.slice(2);
if (only.length) Object.assign(manifest, JSON.parse(await readFile(`${out}skies.json`, 'utf8')));
for (const [name, sky] of Object.entries(SKIES)) {
  if (only.length && !only.includes(name)) continue;
  const input = sharp(`${src}${name}.jpg`, { limitInputPixels: false });
  const meta = await input.metadata();
  const W = sky.width;
  const H = Math.ceil(((90 + BELOW) / 360) * W / 8) * 8;
  const degPerRow = 360 / W;
  const rows = Math.round((H / (W / 2)) * meta.height);
  const raw = await input.extract({ left: 0, top: 0, width: meta.width, height: rows })
    .resize(W, H, { fit: 'fill', kernel: 'lanczos3' }).removeAlpha().raw().toBuffer();
  if (sky.removeMoon) removeMoon(raw, W, H, await findSun(name));
  const image = () => sharp(raw, { raw: { width: W, height: H, channels: 3 } });
  const big = await image().jpeg({ quality: sky.quality ?? 89, mozjpeg: true }).toBuffer();
  const small = await image().resize(512, Math.round(H * 512 / W), { fit: 'fill' }).jpeg({ quality: 88, mozjpeg: true }).toBuffer();
  await writeFile(`${out}${name}.jpg`, big);
  await writeFile(`${out}${name}_s.jpg`, small);
  const sun = sky.sun === false ? null : await findSun(name);
  manifest[name] = {
    bottom: +(90 - H * degPerRow).toFixed(3), width: W, height: H,
    ...(sun && { sunAz: +sun.az.toFixed(4), sunEl: +sun.el.toFixed(4) }),
  };
  console.log(name, `${meta.width}x${meta.height} -> ${W}x${H}`, `${(big.length / 1024).toFixed(0)} KB + ${(small.length / 1024).toFixed(0)} KB`,
    sun ? `sun el ${(sun.el * 180 / Math.PI).toFixed(1)} az ${(sun.az * 180 / Math.PI).toFixed(1)}` : '');
}
await writeFile(`${out}skies.json`, `${JSON.stringify(manifest, null, 1)}\n`);

// drop files of skies that are no longer listed (not while only some are redone)
if (!only.length) {
  for (const file of await readdir(out)) {
    if (file === 'skies.json') continue;
    if (!manifest[file.replace(/(_s)?\.[a-z]+$/, '')]) await unlink(out + file);
  }
}
let total = 0;
for (const file of await readdir(out)) total += (await readFile(out + file)).length;
console.log(`assets/sky: ${(total / 1e6).toFixed(2)} MB`);
