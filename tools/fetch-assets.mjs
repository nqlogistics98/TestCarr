// Downloads CC0 assets from polyhaven.com into .cache/ (raw data only, never executed).
import { mkdir, writeFile, stat } from 'node:fs/promises';
import { dirname, join, normalize } from 'node:path';

const OUT = new URL('../.cache/', import.meta.url).pathname;
const UA = { 'User-Agent': 'chill-drive-game/1.0' };
const SKIES = {
  sunset: 'belfast_sunset_puresky', night: 'qwantani_night_puresky',
  dawn: 'qwantani_sunrise_puresky', day: 'qwantani_afternoon_puresky', overcast: 'kloofendal_overcast_puresky',
};
const TEXTURES = {
  asphalt: 'asphalt_02', sand: 'coast_sand_01', ground: 'forrest_ground_01', paving: 'concrete_pavement',
  bark: 'palm_tree_bark', brick: 'brick_wall_09', plaster: 'painted_plaster_wall', concrete: 'concrete_wall_003', meadow: 'aerial_grass_rock', rock: 'rock_face_03',
};
const MODELS = ['boulder_01', 'concrete_road_barrier', 'grass_medium_02', 'fern_02',
  'fir_sapling_medium', 'tree_small_02'];

// Leaf cut-outs ship separately from the colour maps.
const ALPHA = { fir_sapling_medium: 'twigs_alpha', tree_small_02: 'leaves_alpha', grass_medium_02: 'Alpha', fern_02: 'Alpha' };

const jobs = [];
const api = async (id) => (await fetch(`https://api.polyhaven.com/files/${id}`, { headers: UA })).json();
function add(url, rel) {
  const safe = normalize(rel);
  if (safe.startsWith('..') || safe.startsWith('/')) throw new Error(`bad path ${rel}`);
  if (new URL(url).host !== 'dl.polyhaven.org') throw new Error(`unexpected host ${url}`);
  jobs.push({ url, path: join(OUT, safe) });
}

await Promise.all([
  ...Object.entries(SKIES).map(async ([name, id]) => {
    const d = await api(id);
    add(d.hdri['1k'].hdr.url, `sky/${name}.hdr`);
    add(d.tonemapped.url, `sky/${name}.jpg`);
  }),
  ...Object.entries(TEXTURES).map(async ([name, id]) => {
    const d = await api(id);
    for (const [key, out] of [['Diffuse', 'diff'], ['nor_gl', 'nor'], ['Rough', 'rough']]) {
      const f = d[key]?.['1k']?.jpg;
      if (f) add(f.url, `tex/${name}_${out}.jpg`);
    }
  }),
  ...MODELS.map(async (id) => {
    const files = await api(id);
    if (ALPHA[id]) add(files[ALPHA[id]]['1k'].png.url, `models/${id}/alpha.png`);
    const g = files.gltf['1k'].gltf;
    add(g.url, `models/${id}/${id}.gltf`);
    for (const [rel, f] of Object.entries(g.include)) add(f.url, `models/${id}/${rel}`);
  }),
]);

let next = 0, bytes = 0;
await Promise.all(Array.from({ length: 8 }, async () => {
  while (next < jobs.length) {
    const { url, path } = jobs[next++];
    if (await stat(path).catch(() => null)) continue;
    const res = await fetch(url, { headers: UA });
    if (!res.ok) throw new Error(`${res.status} ${url}`);
    const buf = Buffer.from(await res.arrayBuffer());
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, buf);
    bytes += buf.length;
  }
}));
console.log(`${jobs.length} files, ${(bytes / 1e6).toFixed(0)} MB downloaded`);
