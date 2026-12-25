// Reference photographs from Wikimedia Commons, to compare the game's scenery against reality.
// They are only looked at: everything lands in .cache/refs/ (git-ignored) and is never shipped.
//
//   node tools/fetch-refs.mjs <subject-id> "<search words>"   ask for a subject (returns at once)
//   NODE_USE_ENV_PROXY=1 node tools/fetch-refs.mjs --serve     the one process that downloads
//   NODE_USE_ENV_PROXY=1 node tools/fetch-refs.mjs --pages     work through .cache/refs/pages.txt and exit
//        (one line per subject: id <tab> Wikipedia article|article; used when search is throttled)
//
// The search service is strictly rate limited, so only the server talks to it, slowly.
import { mkdirSync, writeFileSync, readFileSync, existsSync, appendFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '.cache', 'refs');
const QUEUE = join(ROOT, 'queue.txt');
const LATER = join(ROOT, 'later.txt'); // fetched only while nobody is waiting
const UA = 'chill-drive-game/1.0 (reference research; generic client)';
const PHOTOS = 6;
mkdirSync(ROOT, { recursive: true });
const sheet = (id) => join(ROOT, id, 'sheet.jpg');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const queue = (file = QUEUE) => (existsSync(file) ? readFileSync(file, 'utf8') : '')
  .split('\n').filter(Boolean).map((l) => l.split('\t'));

const [first, query] = process.argv.slice(2);
if (first !== '--serve' && first !== '--pages') {
  if (!first || !query || !/^[a-z0-9-]+$/.test(first)) {
    console.error('usage: node tools/fetch-refs.mjs <subject-id a-z0-9-> "<two to four search words>"');
    process.exit(1);
  }
  if (existsSync(sheet(first))) console.log('ready:', sheet(first));
  else {
    if (!queue().some(([id, q]) => id === first && q === query)) appendFileSync(QUEUE, `${first}\t${query.replace(/\s+/g, ' ')}\n`);
    console.log('queued; the sheet will appear at', sheet(first), '(usually within some minutes)');
  }
  process.exit(0);
}

const { default: sharp } = await import('sharp');
// "Too many requests" means wait as long as the site asks, then try again.
const get = async (url) => {
  for (let attempt = 0; attempt < 8; attempt++) {
    const r = await fetch(url, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(40000) }).catch(() => null);
    if (r?.status !== 429) return r;
    const wait = Math.min(600, Math.max(5 + attempt * 5, +r.headers.get('retry-after') || 90));
    console.log('rate limited, waiting', wait, 's');
    await sleep(wait * 1000);
  }
  return null;
};
const plain = (html) => String(html ?? '').replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim().slice(0, 120);

let searchDownUntil = 0;
async function search(words) {
  if (Date.now() < searchDownUntil) return null;
  const api = new URL('https://commons.wikimedia.org/w/api.php');
  api.search = new URLSearchParams({
    action: 'query', format: 'json', generator: 'search', gsrsearch: `${words} filetype:bitmap`, gsrnamespace: '6',
    gsrlimit: '14', prop: 'imageinfo', iiprop: 'url|extmetadata|mime', iiurlwidth: '960',
  });
  for (let attempt = 0; attempt < 2; attempt++) {
    const r = await get(api);
    if (r?.ok) {
      const data = await r.json().catch(() => null);
      if (data && !data.error) return Object.values(data.query?.pages ?? {}).sort((a, b) => a.index - b.index);
      console.log('search error', data?.error?.code);
    }
    await sleep(Math.min(60, +r?.headers.get('retry-after') || 10) * 1000);
  }
  searchDownUntil = Date.now() + 15 * 60000;
  return null; // overloaded: not the same thing as "no results"
}

// When search is overloaded, take the photographs of the matching Wikipedia article instead:
// that lookup goes by title and does not touch the search service.
const VAGUE = new Set(['river', 'bay', 'great', 'city', 'street', 'bridge', 'lake', 'mount', 'old', 'town', 'road', 'north', 'south']);
function titles(words) {
  const w = words.split(' '), out = [];
  for (let n = Math.min(4, w.length); n > 0; n--) for (let i = 0; i + n <= w.length; i++) {
    const t = w.slice(i, i + n).join(' ');
    const proper = /\p{Lu}/u.test(t);
    if (n === 1 && w.length > 1 && (!proper || t.length < 4 || VAGUE.has(t.toLowerCase()))) continue;
    out.push({ t, proper, n });
  }
  return out.sort((a, b) => b.proper - a.proper || b.n - a.n).slice(0, 16).map((o) => o.t);
}

async function article(words) {
  const keys = words.toLowerCase().split(' ').filter((k) => k.length > 3 && !VAGUE.has(k));
  const found = new Map(), used = [];
  for (const title of titles(words)) {
    if (used.length >= 2) break;
    const api = new URL('https://en.wikipedia.org/w/api.php');
    api.search = new URLSearchParams({
      action: 'query', format: 'json', redirects: '1', titles: title, generator: 'images', gimlimit: '50',
      prop: 'imageinfo', iiprop: 'url|extmetadata|mime', iiurlwidth: '960',
    });
    const r = await get(api);
    const data = r?.ok ? await r.json().catch(() => null) : null;
    const hits = Object.values(data?.query?.pages ?? {}).filter((p) => p.imageinfo && /\.jpe?g$/i.test(p.title)
      && !/portrait|coat of arms|logo|seal|stamp|\bmap\b|satellite|SRTM|diagram/i.test(p.title));
    await sleep(6000);
    if (!hits.length) continue;
    used.push(title);
    for (const p of hits) found.set(p.title, p);
  }
  if (!found.size) return null;
  // Files whose own name mentions the subject come first; within a group, spread across the list.
  const score = (p) => keys.filter((k) => p.title.toLowerCase().includes(k)).length;
  const spread = (list) => {
    const step = Math.max(1, Math.floor(list.length / PHOTOS));
    const some = list.filter((_, i) => i % step === 0);
    return [...some, ...list.filter((p) => !some.includes(p))];
  };
  const all = [...found.values()];
  const best = Math.max(...all.map(score));
  const ranked = [];
  for (let n = best; n >= 0; n--) ranked.push(...spread(all.filter((p) => score(p) === n)));
  return { title: used.join('", "'), pages: ranked };
}

async function fetchSubject(id, words) {
  const dir = join(ROOT, id);
  mkdirSync(dir, { recursive: true });
  let pages = [], via = 'commons search';
  for (let w = words.split(' '); w.length && !pages.length; w = w.slice(0, -1)) {
    const hits = await search(w.join(' '));
    await sleep(4000);
    if (hits) { pages = hits; continue; }
    const a = await article(words);
    if (a) { pages = a.pages; via = `wikipedia article "${a.title}" (less targeted than a search)`; }
    break;
  }
  const sources = [], tiles = [];
  for (const page of pages) {
    if (tiles.length >= PHOTOS) break;
    const info = page.imageinfo?.[0];
    if (!info?.thumburl || !/^image\/(jpeg|png)$/.test(info.mime)) continue;
    if (!new URL(info.thumburl).hostname.endsWith('.wikimedia.org')) continue;
    const r = await get(info.thumburl);
    await sleep(2000);
    if (!r?.ok) continue;
    try {
      const jpg = await sharp(Buffer.from(await r.arrayBuffer()), { limitInputPixels: 4e7 })
        .resize(640, 440, { fit: 'contain', background: '#111' }).jpeg({ quality: 82 }).toBuffer();
      tiles.push(jpg);
      const m = info.extmetadata ?? {};
      sources.push({ title: page.title, author: plain(m.Artist?.value), licence: m.LicenseShortName?.value, page: info.descriptionurl });
    } catch { /* unreadable picture: take the next one */ }
  }
  if (!tiles.length) return false;
  const cols = Math.min(3, tiles.length);
  writeFileSync(join(dir, 'sources.json'), JSON.stringify({ query: words, via, sources }, null, 1));
  await sharp({ create: { width: cols * 640, height: Math.ceil(tiles.length / cols) * 440, channels: 3, background: '#111' } })
    .composite(tiles.map((input, i) => ({ input, left: (i % cols) * 640, top: Math.floor(i / cols) * 440 })))
    .jpeg({ quality: 82 }).toFile(sheet(id));
  return true;
}

/* --------------------------- by named article --------------------------- */
const NOT_A_VIEW = /portrait|coat.of.arms|logo|seal|stamp|flag|locator|[_ ]map|map[_ .]|satellite|SRTM|diagram|plan\.|chart|drawing|engraving|painting|1[89]\d\d/i;
const HOSTS = /(^|\.)(wikimedia\.org|staticflickr\.com)$/;

async function articlePhotos(title) {
  const r = await get(`https://en.wikipedia.org/api/rest_v1/page/media-list/${encodeURIComponent(title.replace(/ /g, '_'))}`);
  const data = r?.ok ? await r.json().catch(() => null) : null;
  const list = (data?.items ?? []).filter((i) => i.type === 'image' && i.showInGallery !== false
    && /\.jpe?g$/i.test(i.title ?? '') && !NOT_A_VIEW.test(i.title) && i.srcset?.[0]?.src)
    .map((i) => ({ title: i.title, url: new URL(i.srcset[0].src, 'https://en.wikipedia.org').href,
      page: `https://commons.wikimedia.org/wiki/${encodeURIComponent(i.title)}`, lead: !!i.leadImage }));
  const step = Math.max(1, Math.floor(list.length / PHOTOS));
  const spread = list.filter((_, i) => i % step === 0);
  return [...spread, ...list.filter((i) => !spread.includes(i))];
}

async function flickrPhotos(words) {
  const tags = words.toLowerCase().replace(/[^a-z ]/g, '').split(' ').filter((w) => w.length > 2).slice(0, 2).join(',');
  const r = await get(`https://www.flickr.com/services/feeds/photos_public.gne?tags=${tags}&tagmode=all&format=json&nojsoncallback=1`);
  const data = r?.ok ? await r.json().catch(() => null) : null;
  return (data?.items ?? []).filter((i) => i.media?.m).map((i) => ({ title: i.title, url: i.media.m.replace('_m.', '_b.'), page: i.link }));
}

async function fromArticles(id, titleList) {
  const titles = titleList.split('|'), lists = [];
  for (const t of titles) { lists.push(await articlePhotos(t)); await sleep(2500); }
  const picked = [], tiles = [];
  // take turns between the articles so that the sheet shows several sides of the place
  const queueUp = async () => {
    for (let n = 0; n < 40 && tiles.length < PHOTOS; n++) for (const list of lists) {
      const p = list[n];
      if (!p || tiles.length >= PHOTOS || picked.some((q) => q.url === p.url) || !HOSTS.test(new URL(p.url).hostname)) continue;
      const r = await get(p.url);
      await sleep(1500);
      if (!r?.ok) continue;
      try {
        tiles.push(await sharp(Buffer.from(await r.arrayBuffer()), { limitInputPixels: 4e7 })
          .resize(640, 440, { fit: 'contain', background: '#111' }).jpeg({ quality: 82 }).toBuffer());
        picked.push(p);
      } catch { /* unreadable picture: take the next one */ }
    }
  };
  await queueUp();
  if (tiles.length < 3) { lists.splice(0, lists.length, await flickrPhotos(titles[0])); await queueUp(); }
  if (!tiles.length) return false;
  const dir = join(ROOT, id), cols = Math.min(3, tiles.length);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'sources.json'), JSON.stringify({ articles: titles, sources: picked.map(({ title, page }) => ({ title, page })) }, null, 1));
  await sharp({ create: { width: cols * 640, height: Math.ceil(tiles.length / cols) * 440, channels: 3, background: '#111' } })
    .composite(tiles.map((input, i) => ({ input, left: (i % cols) * 640, top: Math.floor(i / cols) * 440 })))
    .jpeg({ quality: 82 }).toFile(sheet(id));
  return true;
}

if (first === '--pages') {
  const stop = Date.now() + 110 * 60000;
  for (let round = 0; round < 3 && Date.now() < stop; round++) {
    for (const [id, titles] of queue(join(ROOT, 'pages.txt'))) {
      if (existsSync(sheet(id)) || Date.now() > stop) continue;
      const ok = await fromArticles(id, titles).catch((e) => { console.log(e.message); return false; });
      console.log(new Date().toISOString().slice(11, 19), ok ? 'saved' : 'nothing for', id);
      await sleep(3000);
    }
  }
  const left = queue(join(ROOT, 'pages.txt')).filter(([id]) => !existsSync(sheet(id))).map(([id]) => id);
  console.log('done; still without photos:', left.join(' ') || 'none');
  process.exit(0);
}

const tries = new Map(); // a subject that failed (usually rate limits) is tried again after the others
const end = Date.now() + 115 * 60000;
while (Date.now() < end) {
  const next = [...queue(), ...queue(LATER)]
    .filter(([id]) => !existsSync(sheet(id)) && (tries.get(id) ?? 0) < 3)
    .sort((a, b) => (tries.get(a[0]) ?? 0) - (tries.get(b[0]) ?? 0))[0];
  if (!next) { await sleep(5000); continue; }
  tries.set(next[0], (tries.get(next[0]) ?? 0) + 1);
  const ok = await fetchSubject(...next).catch((e) => { console.log(e.message); return false; });
  console.log(new Date().toISOString().slice(11, 19), ok ? 'saved' : 'nothing for', next[0]);
  await sleep(8000);
}
