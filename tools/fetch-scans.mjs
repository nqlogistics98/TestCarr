// Downloads the photo-scanned plants, rocks and dead wood of the roadside from polyhaven.com (all CC0)
// into .cache/scans/ (raw data only, never executed). SCANS_CACHE=<dir> puts them somewhere else.
// Behind a proxy: NODE_USE_ENV_PROXY=1 node tools/fetch-scans.mjs
// Then: node tools/process-scans.mjs
import { mkdir, writeFile, stat } from 'node:fs/promises';
import { dirname, join, normalize } from 'node:path';

const OUT = process.env.SCANS_CACHE || new URL('../.cache/scans/', import.meta.url).pathname;
const UA = { 'User-Agent': 'chill-drive-game/1.0' };

export const MODELS = [
  // turf and meadow tufts
  'grass_medium_01', 'grass_medium_02',
  // weeds and wild flowers
  'weed_plant_02', 'nettle_plant', 'dandelion_01', 'celandine_01', 'periwinkle_plant', 'shrub_sorrel_01',
  'flower_gazania', 'flower_ursinia', 'flower_empodium', 'flower_heliophila',
  // ferns, leafy tropical plants, shrubs
  'fern_02', 'calathea_orbifolia_01', 'anthurium_botany_01', 'shrub_02', 'shrub_03', 'shrub_04',
  'wild_rooibos_bush', 'othonna_cerarioides', 'cheiridopsis_succulent', 'crystalline_iceplant', 'searsia_lucida',
  // rocks, boulders, cliffs
  'boulder_01', 'rock_07', 'rock_09', 'rock_face_01', 'rock_face_02', 'rock_moss_set_01', 'rock_moss_set_02', 'stone_01',
  'namaqualand_boulder_02', 'namaqualand_boulder_04', 'namaqualand_rocks_01', 'namaqualand_stones_01', 'namaqualand_cliff_01',
  'namaqualand_boulder_03', 'namaqualand_boulder_05',
  // stumps and dead wood
  'tree_stump_01', 'tree_stump_02', 'dead_tree_trunk', 'dead_tree_trunk_02', 'dry_branches_medium_01', 'single_root',
  'dead_quiver_branch_01',
];

const jobs = [];
const api = async (id) => {
  const res = await fetch(`https://api.polyhaven.com/files/${id}`, { headers: UA });
  if (!res.ok) throw new Error(`${res.status} ${id}`);
  return res.json();
};
function add(url, rel) {
  const safe = normalize(rel);
  if (safe.startsWith('..') || safe.startsWith('/')) throw new Error(`bad path ${rel}`);
  if (new URL(url).host !== 'dl.polyhaven.org') throw new Error(`unexpected host ${url}`);
  jobs.push({ url, path: join(OUT, safe) });
}

await Promise.all(MODELS.map(async (id) => {
  const files = await api(id);
  // leaf cut-outs ship apart from the colour maps
  const alpha = files.Alpha?.['1k']?.png || files.opacity?.['1k']?.png || files.Alpha?.['1k']?.jpg;
  if (alpha) add(alpha.url, `${id}/alpha.${alpha.url.endsWith('.jpg') ? 'jpg' : 'png'}`);
  // grasses come with a second, parched colouring
  if (files.dry_diff) add(files.dry_diff['1k'].jpg.url, `${id}/dry.jpg`);
  const g = files.gltf['1k'].gltf;
  add(g.url, `${id}/${id}.gltf`);
  for (const [rel, f] of Object.entries(g.include)) {
    // only the shape, the colour and the bumps: roughness and occlusion are not used
    if (!/_arm_/.test(rel)) add(f.url, `${id}/${rel}`);
  }
}));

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
