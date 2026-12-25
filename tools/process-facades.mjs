// Turns the raw scans in .cache/facade/ (tools/fetch-facades.mjs) into assets/facade/:
//   <layer>_c.webp  colour, large blotches evened out so the tile does not show when it repeats
//   <layer>_n.jpg   normal x, normal y and roughness in r, g, b
import { mkdir, writeFile, readFile } from 'node:fs/promises';
import sharp from 'sharp';

const root = new URL('../', import.meta.url).pathname;
const src = `${root}.cache/facade/`, out = `${root}assets/facade/`;
const SIZE = 512;
// layer: [chroma kept, share of the large-scale light and dark that is removed]
const LAYERS = {
  plaster: [0.25, 0.35], peel: [0.6, 0.3], brick: [1, 0.3], stone: [0.55, 0.4], rubble: [0.9, 0.4],
  wood: [0.6, 0.35], tile: [0.9, 0.35], darktile: [0.3, 0.4], thatch: [0.9, 0.3], metal: [0.5, 0.3],
  concrete: [0.4, 0.4], marble: [0.4, 0.2], rock: [0.3, 0.2], paint: [0.1, 0.5],
};
await mkdir(out, { recursive: true });
const raw = (img) => img.resize(SIZE, SIZE).removeAlpha().raw().toBuffer();

for (const [name, [chroma, flatten]] of Object.entries(LAYERS)) {
  const diff = await raw(sharp(`${src}${name}_diff.jpg`));
  // blur on a 3x3 tiling, so the blurred light wraps round the edges
  const small = await sharp(diff, { raw: { width: SIZE, height: SIZE, channels: 3 } }).resize(96, 96).raw().toBuffer();
  const tiled = await sharp({ create: { width: 288, height: 288, channels: 3, background: '#000' } })
    .composite(Array.from({ length: 9 }, (_, i) => ({ input: small, raw: { width: 96, height: 96, channels: 3 }, left: (i % 3) * 96, top: Math.floor(i / 3) * 96 })))
    .raw().toBuffer();
  const blur = await sharp(tiled, { raw: { width: 288, height: 288, channels: 3 } }).blur(11).raw().toBuffer();
  const low = await sharp(blur, { raw: { width: 288, height: 288, channels: 3 } }).extract({ left: 96, top: 96, width: 96, height: 96 }).resize(SIZE, SIZE).raw().toBuffer();
  const lum = (b, i) => b[i] * 0.3 + b[i + 1] * 0.59 + b[i + 2] * 0.11;
  let mean = 0;
  for (let i = 0; i < diff.length; i += 3) mean += lum(diff, i);
  mean /= SIZE * SIZE;
  const col = Buffer.alloc(diff.length);
  for (let i = 0; i < diff.length; i += 3) {
    const y = lum(diff, i), gain = 1 + (mean / Math.max(20, lum(low, i)) - 1) * flatten;
    for (let c = 0; c < 3; c++) col[i + c] = Math.max(0, Math.min(255, (y + (diff[i + c] - y) * chroma) * gain));
  }
  await sharp(col, { raw: { width: SIZE, height: SIZE, channels: 3 } }).webp({ quality: 76, effort: 6 }).toFile(`${out}${name}_c.webp`);
  const nor = await raw(sharp(`${src}${name}_nor.jpg`));
  const rough = await raw(sharp(`${src}${name}_rough.jpg`));
  for (let i = 0; i < nor.length; i += 3) nor[i + 2] = rough[i];
  await sharp(nor, { raw: { width: SIZE, height: SIZE, channels: 3 } }).jpeg({ quality: 80, chromaSubsampling: '4:4:4' }).toFile(`${out}${name}_n.jpg`);
}

const sizes = JSON.parse(await readFile(`${src}sizes.json`, 'utf8'));
await writeFile(`${out}LICENSE.txt`, `Wall and roof scans from https://polyhaven.com, licence CC0 1.0 (public domain).
Resized and recombined by tools/process-facades.mjs.
${Object.keys(LAYERS).map((n) => `  ${n}: scan ${sizes[n].toFixed(1)} m wide`).join('\n')}
white_plaster_02, worn_plaster_wall, red_brick_03, sandstone_blocks_05, rustic_stone_wall, weathered_planks,
clay_roof_tiles_02, ceramic_roof_01, reed_roof_03, worn_corrugated_iron, concrete_wall_006, marble_01,
marble_cliff_02, painted_plaster_wall.
`);
