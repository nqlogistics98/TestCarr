// Data check for a pack without rendering:  node src/places/check.mjs src/places/<pack>.js
import { build } from 'esbuild';
import { readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const file = resolve(process.argv[2] || '');
const out = resolve(`.check-${process.pid}.mjs`);
const stub = { name: 'stub-assets', setup(b) { b.onLoad({ filter: /\.(jpg|webp|hdr|glb|png)$/ }, () => ({ contents: 'export default ""', loader: 'js' })); } };
await build({ entryPoints: [file], bundle: true, format: 'esm', platform: 'node', outfile: out, plugins: [stub], logLevel: 'silent' });
let PLACES;
try { ({ PLACES } = await import(pathToFileURL(out))); } finally { unlinkSync(out); }

const SPECIES = new Set('palm broad olive airy bush fir pine cypress sakura grass fern rock lupine poppy daisy yellow'.split(' '));
const CONTINENTS = new Set('asia middle-east europe africa north-america south-america oceania antarctica'.split(' '));
const WONDER = new Set('balloons birds whales dolphins boats fireworks waterfall skylanterns floatinglights train windmills turbines animals rainbow meteors aurora lighthouse paragliders geyser steam volcano'.split(' '));
const LAYERS = new Set('sand soil paving meadow rock'.split(' '));
const source = readFileSync(file, 'utf8');
let bad = 0;
for (const p of PLACES) {
  const errors = [], warn = [];
  const need = (ok, msg) => { if (!ok) errors.push(msg); };
  need(/^[a-z]{2}-[a-z0-9-]+$/.test(p.id), 'id must look like "vn-hoian"');
  for (const k of ['country', 'name', 'flag', 'blurb']) need(typeof p[k] === 'string' && p[k], `missing ${k}`);
  need(CONTINENTS.has(p.continent), 'unknown continent');
  need(typeof p.leftHand === 'boolean', 'leftHand must be true or false');
  need(Array.isArray(p.kind) && p.kind.length, 'kind[] missing');
  need(typeof p.init === 'function', 'init() missing');
  need(p.times && Object.keys(p.times).every((k) => ['dawn', 'day', 'sunset', 'night'].includes(k)), 'times missing or bad key');
  need(p.weather && Object.keys(p.weather).every((k) => ['clear', 'overcast', 'rain', 'storm', 'snow', 'fog', 'drizzle', 'mist', 'spring'].includes(k)), 'weather missing or bad key');
  need(['vienna', 'mutcd', 'uk', 'japan', 'nordic'].includes(p.signs?.style), 'signs.style missing');
  need(p.traffic?.mix || p.traffic?.local, 'traffic missing');
  need(p.people, 'people missing');
  const r = p.route;
  need(r && r.length >= 4000 && r.length <= 9000, 'route.length must be 4000..9000 m');
  need(r && r.limit >= 15 && r.limit <= 110, 'route.limit (km/h) missing or unrealistic');
  if (!r) { console.log(p.id, errors); bad++; continue; }
  const segs = [...r.segments].sort((a, b) => a.at - b.at);
  need(segs[0]?.at === 0, 'first segment must start at 0');
  need(segs.length >= 4, 'at least 4 segments of different scenery');
  segs.forEach((s, i) => {
    const len = (segs[i + 1]?.at ?? r.length) - s.at;
    need(len >= 250, `segment ${s.id}: shorter than 250 m`);
    if (len > 1800) warn.push(`segment ${s.id}: ${len} m of one scenery is long`);
    need(s.id && s.name, `segment at ${s.at}: id and Vietnamese name`);
    for (const v of Object.values(s.ground || {})) if (Array.isArray(v)) need(LAYERS.has(v[0]), `segment ${s.id}: unknown ground layer ${v[0]}`);
    if (typeof s.terrain === 'function') {
      for (let q = s.at; q < s.at + len; q += 37) for (const d of [-200, -40, -12, 12, 40, 200]) {
        const y = s.terrain(q, d, 6, p.water?.level ?? -60);
        if (!Number.isFinite(y)) { errors.push(`segment ${s.id}: terrain(${q}, ${d}) is ${y}`); return; }
      }
    }
    for (const rule of s.plants || []) if (!SPECIES.has(rule.kind)) need(source.includes(rule.kind.replace(/^.*?_/, '').replace(/\d+$/, '')), `segment ${s.id}: plant kind ${rule.kind} is not a species or a part`);
  });
  const ev = [...(r.events || [])].sort((a, b) => a.at - b.at);
  let reach = 0, limit = r.limit, worst = 0, where = 0;
  for (const e of ev) {
    need(e.at >= 0 && e.at + (e.span || 0) <= r.length + 100, `event ${e.kind}@${e.at} outside the route`);
    need(p.authentic?.[e.kind], `authentic["${e.kind}"] missing: why does it belong here?`);
    need(e.name, `event ${e.kind}@${e.at}: Vietnamese name`);
    if (e.at - reach > worst) { worst = e.at - reach; where = reach; }
    reach = Math.max(reach, e.at + (e.span || 0));
    if (!WONDER.has(e.kind) && !source.includes(e.kind)) errors.push(`event kind ${e.kind} is neither a wonder nor defined in this pack`);
  }
  worst = Math.max(worst, r.length - reach);
  for (const z of r.zones || []) limit = Math.max(limit, z.limit);
  need(worst <= 300, `gap of ${Math.round(worst)} m with no set piece (after ${Math.round(where)} m); at most 300 m`);
  if (ev.length < r.length / 260) warn.push(`only ${ev.length} events for ${r.length} m`);
  console.log(`${errors.length ? 'FAIL' : 'ok  '} ${p.id}: ${r.length} m, ${segs.length} segments, ${ev.length} events, longest gap ${Math.round(worst)} m, about ${Math.round(r.length / (r.limit / 3.6) / 60)} min`);
  for (const e of errors) console.log('   error:', e);
  for (const w of warn) console.log('   note :', w);
  if (errors.length) bad++;
}
process.exit(bad ? 1 : 0);
