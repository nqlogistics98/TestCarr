// Bakes every sign in the game into texture atlases under assets/signs/.
// Fonts are open (SIL OFL / Apache) Google Fonts, subsetted to the characters the signs use, downloaded
// once into .cache/signs/ and kept in assets/signs/fonts/ so later runs work offline. Painting happens
// in headless Chromium (tools/signs-page.js) with those files only, never the machine's own fonts.
// Run: node tools/make-signs.mjs   (behind a proxy add NODE_USE_ENV_PROXY=1)
//      --preview DIR also writes PNG sheets for inspection.
import { readFile, writeFile, mkdir, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { build } from 'esbuild';
import sharp from 'sharp';
import * as C from '../src/signs-content.js';
import * as P from '../src/signs-places-content.js';

const { chromium } = createRequire(import.meta.url)('playwright');
const root = new URL('../', import.meta.url).pathname;
const cache = process.env.SIGNS_CACHE || join(root, '.cache/signs');
const out = join(root, 'assets/signs');
const preview = process.argv.includes('--preview') ? process.argv[process.argv.indexOf('--preview') + 1] : null;
const exists = (f) => stat(f).then(() => true, () => false);

/* ---------- which characters does each font need ---------- */
const strings = (v, list = []) => {
  if (typeof v === 'string') list.push(v);
  else if (v && typeof v === 'object') Object.values(v).forEach((x) => strings(x, list));
  return list;
};
const CJK = /[\u3000-\u9fff\uff00-\uffef]/;
const LATIN = Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i)).join('')
  + 'ÀÂÄÇÈÉÊËÎÏÔÖÙÛÜàâäçèéêëîïôöùûüÁÍÓÚÝÞÐÆáíóúýþðæßŒœ·–—’‘“”€°×';
const JAPANESE = ['noto', 'notob', 'notom', 'mincho', 'yuji', 'dela', 'maru', 'yusei', 'njp'];
const everyCjk = strings(C).join('').split('').filter((c) => CJK.test(c));
const FONTS = { ...C.FONTS, ...P.PLACE_FONTS };
const wanted = {};
for (const key of Object.keys(FONTS)) wanted[key] = new Set(JAPANESE.includes(key) ? '0123456789 ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz.,:/()-~!?&' : LATIN);
const visit = (v) => {
  if (!v || typeof v !== 'object') return;
  if (typeof v.font === 'string' && wanted[v.font]) for (const s of strings(v)) for (const c of s) if (CJK.test(c)) wanted[v.font].add(c);
  Object.values(v).forEach(visit);
};
visit(Object.values(C));
// fonts that the painting code picks by itself
for (const key of ['noto', 'notob', 'notom', 'yuji', 'mincho']) everyCjk.forEach((c) => wanted[key].add(c));
[...'ロ営業中～円時'].forEach((c) => JAPANESE.forEach((k) => wanted[k].add(c)));

// destinations: every letter their signs use, plus the whole block of the scripts that shape letters together
const placeChars = strings([P.PLACE_SIGNS, P.COUNTRY]).join('');
for (const c of new Set(placeChars.toUpperCase() + placeChars)) {
  for (const key of ['barlow', 'barlowb', 'overpass', 'overpassb', ...Object.keys(P.PLACE_FONTS)]) if (c >= ' ') wanted[key].add(c);
}
// the words the painting code writes by itself
for (const c of 'SPEED LIMIT MAXIMUM VELOCIDAD MÁXIMA km/h ONE WAY NO PARKING ANY TIME PASSING PLACE 10%') for (const key of ['barlowb', 'overpass', 'overpassb']) wanted[key].add(c);
const block = (key, from, to) => { for (let i = from; i <= to; i++) wanted[key].add(String.fromCharCode(i)); };
block('thai', 0x0e01, 0x0e3a); block('thai', 0x0e3f, 0x0e5b);
block('deva', 0x0900, 0x097f);
block('arab', 0x0621, 0x0655); block('arab', 0x0660, 0x0669);
block('mlym', 0x0d02, 0x0d7f);

/* ---------- fonts ---------- */
const UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36';
async function get(url, host) {
  if (new URL(url).host !== host) throw new Error(`unexpected host ${url}`);
  const res = await fetch(url, { headers: { 'User-Agent': UA } });
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return Buffer.from(await res.arrayBuffer());
}
await mkdir(cache, { recursive: true });
await mkdir(join(out, 'fonts/licences'), { recursive: true });
const manifestFile = join(out, 'fonts/fonts.json');
const manifest = (await exists(manifestFile)) ? JSON.parse(await readFile(manifestFile, 'utf8')) : {};
const fonts = {};
for (const [key, [family, weight]] of Object.entries(FONTS)) {
  const text = [...wanted[key]].sort().join('');
  const file = join(out, `fonts/${key}.woff2`);
  const have = manifest[key];
  if (!(have && have.family === family && have.weight === weight && [...text].every((c) => have.text.includes(c)) && await exists(file))) {
    const css = (await get(`https://fonts.googleapis.com/css2?family=${encodeURIComponent(family).replaceAll('%20', '+')}:wght@${weight}&text=${encodeURIComponent(text)}`, 'fonts.googleapis.com')).toString();
    const url = css.match(/src:\s*url\((https:\/\/fonts\.gstatic\.com\/[^)]+)\)/)?.[1];
    if (!url) throw new Error(`no font file for ${family}: ${css.slice(0, 200)}`);
    const bytes = await get(url, 'fonts.gstatic.com');
    if (bytes.subarray(0, 4).toString() !== 'wOF2') throw new Error(`${family}: not a woff2 file`);
    await writeFile(join(cache, `${key}.woff2`), bytes);
    await writeFile(file, bytes);
    manifest[key] = { family, weight, text };
    console.log(`font ${family} ${weight}: ${text.length} characters, ${(bytes.length / 1024).toFixed(1)} KB`);
  }
  fonts[key] = (await readFile(file)).toString('base64');
  // the licence travels with the font
  const dir = family.toLowerCase().replaceAll(' ', '');
  const licence = join(out, `fonts/licences/${dir}.txt`);
  if (!(await exists(licence))) {
    let got = null;
    const repoDir = { mplusrounded1c: 'roundedmplus1c' }[dir] || dir; // the repository keeps its older folder name
    for (const path of [`ofl/${repoDir}/OFL.txt`, `apache/${repoDir}/LICENSE.txt`]) {
      got = await get(`https://raw.githubusercontent.com/google/fonts/main/${path}`, 'raw.githubusercontent.com').catch(() => null);
      if (got) break;
    }
    if (!got) throw new Error(`no licence found for ${family}`);
    await writeFile(licence, got);
  }
}
await writeFile(manifestFile, `${JSON.stringify(manifest, null, 1)}\n`);

/* ---------- paint ---------- */
const bundle = await build({ entryPoints: [join(root, 'tools/signs-page.js')], bundle: true, format: 'iife', write: false });
const browser = await chromium.launch();
const page = await browser.newPage();
page.on('console', (m) => console.log('page:', m.text()));
page.on('pageerror', (e) => { console.error(e.message); process.exitCode = 1; });
await page.addScriptTag({ content: bundle.outputFiles[0].text });
const baked = await page.evaluate((f) => window.bake(f), fonts);
await browser.close();
if (baked.missing.length) throw new Error(`characters missing from the fonts: ${baked.missing.join(' ')}`);

/* ---------- write ---------- */
// colour under fully transparent pixels is pulled from the neighbours so mipmaps get no dark fringes
function dilate(data, size, [x0, y0, w, h], passes = 6) {
  const px = 4;
  let solid = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) solid[y * w + x] = data[((y0 + y) * size + x0 + x) * px + 3] > 8 ? 1 : 0;
  for (let p = 0; p < passes; p++) {
    const next = solid.slice();
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (solid[y * w + x]) continue;
        let r = 0, g = 0, b = 0, n = 0;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const u = x + dx, v = y + dy;
          if (u < 0 || v < 0 || u >= w || v >= h || !solid[v * w + u]) continue;
          const i = ((y0 + v) * size + x0 + u) * px;
          r += data[i]; g += data[i + 1]; b += data[i + 2]; n++;
        }
        if (!n) continue;
        const i = ((y0 + y) * size + x0 + x) * px;
        data[i] = r / n; data[i + 1] = g / n; data[i + 2] = b / n;
        next[y * w + x] = 1;
      }
    }
    solid = next;
  }
}
const SIZE = 2048;
const atlas = { width: SIZE, heights: {}, regions: {} };
let total = 0;
for (const [region, p] of Object.entries(baked.pages)) {
  const png = (url) => Buffer.from(url.slice(url.indexOf(',') + 1), 'base64');
  const { data } = await sharp(png(p.color)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  for (const cell of Object.values(p.cells)) dilate(data, SIZE, cell);
  const color = await sharp(data, { raw: { width: SIZE, height: p.height, channels: 4 } })
    .webp({ quality: 63, alphaQuality: 72, effort: 6, smartSubsample: true }).toBuffer();
  const emis = p.emis ? await sharp(png(p.emis)).resize(SIZE / 2, p.height / 2).removeAlpha().webp({ quality: 50, effort: 6 }).toBuffer() : Buffer.alloc(0);
  await writeFile(join(out, `${region}.webp`), color);
  if (p.emis) await writeFile(join(out, `${region}_e.webp`), emis);
  total += color.length + emis.length;
  atlas.regions[region] = p.cells;
  atlas.heights[region] = p.height;
  console.log(`${region}: ${Object.keys(p.cells).length} cells, ${p.used}px used of ${SIZE}x${p.height}, colour ${(color.length / 1024).toFixed(0)} KB + emissive ${(emis.length / 1024).toFixed(0)} KB`);
  if (preview) {
    await mkdir(preview, { recursive: true });
    await sharp({ create: { width: SIZE, height: p.height, channels: 4, background: '#808890' } }).composite([{ input: png(p.color) }]).png().toFile(join(preview, `${region}.png`));
    if (p.emis) await writeFile(join(preview, `${region}_e.png`), png(p.emis));
  }
}
await writeFile(join(out, 'atlas.json'), JSON.stringify(atlas));
await writeFile(join(out, 'neon.json'), JSON.stringify(baked.neon));
console.log(`atlases total ${(total / 1024).toFixed(0)} KB`);
