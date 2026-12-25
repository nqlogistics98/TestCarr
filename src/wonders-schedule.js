// WHERE EACH WONDER MAY APPEAR, and the scheduler that fills a route. Pure data and arithmetic (no
// three.js, no DOM), so destination packs can import it at module top level.
//
//   import { fillRoute } from '../wonders-schedule.js';
//   export const PLACES = [fillRoute({
//     id: 'tr-goreme', season: 'autumn', ...,
//     wonders: [                      // the ONLY things the scheduler may add to this route
//       { kind: 'balloons', reason: 'Sunrise balloon flights are the daily sight of Göreme',
//         name: 'Khinh khí cầu', params: { count: 24 }, max: 3 },
//       { kind: 'animals', reason: '...', name: 'Đàn cừu', params: { species: 'sheep', d: 30 },
//         segments: ['steppe'], side: 'both' },
//     ],
//     route: { length, limit, segments, events: [ ...the pack's own set pieces... ] },
//   }, { seconds: 15 })];
//
// fillRoute() keeps every event already written and adds wonders from `wonders` wherever more than
// about `seconds` of driving would pass with nothing to look at. It never adds anything else: with
// no suitable entry it leaves the gap and lists it in place.gaps. Entry fields:
//   kind, reason (required), name, params, segments: [ids], from, to (metres), max (uses per route,
//   default 3), weight (default 1), span, side: 'left'|'right'|'both' (sets the sign of params.d),
//   lead, bonus: true (does not count towards the rhythm).

const list = (text) => text.split(' ');
const ANY = null;

/* ---------- birds, animals and boats live only where they live ---------- */
export const BIRDS = {
  egret: list('vn th kh la mm ph id my sg cn in lk bd np jp kr tw us mx br au eg fr es it gr pe co ec ke tz za'),
  stork: list('pl de fr es pt ma ua lt lv ee by bg ro hu hr gr tr at za ke tz'),
  flamingo: list('ke tz bw na za bo cl ar pe es fr it mx bs cu in ae ir tn'),
  gull: ANY, tern: ANY, crow: ANY, pigeon: ANY, swallow: ANY,
  goose: list('ca us gb ie nl be de dk se no fi is ru cn jp kr pl ee lv lt mn'),
  crane: list('jp cn kr us de se es in bt ru'),
  swan: list('gb ie de nl dk se fi at ch ru jp is be pl'),
  starling: list('gb ie it dk nl de es fr il'),
  eagle: list('mn kz kg us ca ch at es no ru in ke za np bt jp pl'),
  condor: list('pe cl ar bo co ec'),
  macaw: list('br pe bo co ec cr ve gy sr pa'),
  cockatoo: list('au'),
  puffin: list('is fo no gb ie ca'),
  pelican: list('au us mx gr ro za na pe cl ec tz ke in lk sn'),
  ibis: list('au us br ve in ke eg za'),
};

export const ANIMALS = {
  sheep: list('gb ie is no fo nz au fr es it pt gr tr ro bg de ch at nl mn cn kz kg ir ma za ar cl us pe bo in np ge am al me ba hr si pl sk cz'),
  goat: list('gr it es pt fr ch at ma tr in np pk ir om jo et ke tz za mx pe bo cn mn me al hr is no tn dz lk vn'),
  cow: list('ch at de fr nl be gb ie dk se no fi pl cz sk si it es pt us ca ar uy br nz au ru ee lv lt is hr ro bg ua vn jp kr co cr ec mx za ke'),
  zebu: list('in lk np mm br mg th kh la id pk bd et ke tz'),
  highland: list('gb'),
  water_buffalo: list('vn th kh la mm ph id my in np lk cn it eg pk bd'),
  horse: list('mn kz kg is fr us ca ar uy gb ie ch at de es pt it pl hu ru au nz cl mx br vn cn in ee se no tr ge ro ma jo'),
  deer: list('gb ie us ca de at ch fr es it pl cz sk hu ro jp nz au no se fi ee lv lt dk nl si hr'),
  elephant: list('ke tz za bw na zw zm ug mz lk th in mm la kh np'),
  giraffe: list('ke tz za na bw zw zm ug'),
  zebra: list('ke tz za na bw zw zm ug mz et'),
  camel: list('ae sa om qa kw bh ye jo eg ly tn dz ma mr sd ne ml td in pk ir au mn cn kz uz tm'),
  reindeer: list('no se fi ru is gl'),
  moose: list('ca us se no fi ee lv lt pl ru'),
  llama: list('pe bo cl ar ec'),
  alpaca: list('pe bo cl ec'),
  kangaroo: list('au'),
  yak: list('cn np bt mn in kg tj'),
  penguin: list('aq za na ar cl pe ec au nz fk gs'),
  bison: list('us ca pl by'),
};

export const BOATS = {
  fishing: ANY, sail: ANY, ferry: ANY, ship: ANY, kayak: ANY, rowing: ANY,
  junk: list('vn cn hk tw mo sg'),
  sampan: list('vn cn hk my sg kh'),
  felucca: list('eg'),
  gondola: list('it'),
  longtail: list('th mm la'),
  dhow: list('om ae qa bh kw sa tz ke in ye mz ir'),
  kaiki: list('gr cy'),
  luzzu: list('mt'),
  rabelo: list('pt'),
  bangka: list('ph'),
  jukung: list('id'),
  reed: list('pe bo'),
  shikara: list('in'),
  dragonboat: list('cn hk tw mo sg my vn'),
  steamer: list('us ch gb at de it mm eg'),
};

export const WINDMILLS = {
  dutch: list('nl be de dk'),
  greek: list('gr cy'),
  spanish: list('es'),
  portuguese: list('pt'),
  english: list('gb'),
  baltic: list('ee lv lt se fi pl by ru'),
  windpump: list('us au za na ar uy bw ca'),
};
export const WINDMILL_HOME = Object.fromEntries(Object.entries(WINDMILLS).flatMap(([style, cs]) => cs.map((c) => [c, style])));

export const TRAINS = {
  steam: list('gb ie in ch de at fr za us ca ar au nz pl ro cz no ec pe mm vn lk'),
  mountain: list('ch it at'),
  bullet: list('jp cn tw kr fr es it de sa ma id tr uz be nl gb at'),
  regional: ANY,
  freight: list('us ca au ru cn kz mn in za br de pl ar mx'),
  india: list('in'),
  vietnam: list('vn'),
  srilanka: list('lk'),
  thai: list('th'),
  alaska: list('us ca no nz'),
  'tram-yellow': list('pt'),
  'tram-hk': list('hk'),
  'tram-melbourne': list('au'),
  tram: list('de at ch fr it es cz pl nl be hu hr ru se no fi pt gb ie tn ma tr br ee lv'),
};

export const FESTIVALS = {
  bunting: list('gb ie fr it es de ch at nl be pt hr gr pl cz dk se no fi us ca au nz mt si sk hu ro'),
  matsuri: list('jp'),
  tet: list('vn'),
  chinese: list('cn hk tw mo sg my'),
  marigold: list('in np'),
  prayerflags: list('np bt cn in mn'),
  papelpicado: list('mx'),
  junina: list('br'),
  thaiflags: list('th la'),
  ramadan: list('eg ae sa jo qa om kw bh ma tn dz lb tr id my'),
};

export const ARCHES = {
  stonegate: list('it fr es de gb pt hr cz pl ee gr tr at ch be nl si me al ro bg lv lt'),
  paifang: list('cn hk tw mo sg my'),
  torii: list('jp'),
  penjor: list('id'),
  horseshoe: list('ma dz tn'),
  welcome: list('in np lk'),
};

export const FLOWERS = {
  lavender: { countries: list('fr hr es it gb jp au nz pt'), seasons: list('summer') },
  tulip: { countries: list('nl tr us ca jp dk gb'), seasons: list('spring') },
  sunflower: { countries: list('fr it es ua us at hu bg ro tr ru cn za ar vn md rs'), seasons: list('summer winter') },
  rapeseed: { countries: list('cn de gb fr jp kr pl cz dk se ca at sk hu lt lv ee'), seasons: list('spring summer') },
  poppy: { countries: list('it fr gb es ge am gr pt tr ir'), seasons: list('spring summer') },
  lupine: { countries: list('is nz no se fi us ca ru'), seasons: list('summer spring') },
  buckwheat: { countries: list('vn cn jp np bt'), seasons: list('autumn winter') },
  mustard: { countries: list('in np vn cn bd pk'), seasons: list('winter spring') },
  cosmos: { countries: list('jp kr vn cn tw in za mx'), seasons: list('autumn summer winter') },
  shibazakura: { countries: list('jp'), seasons: list('spring') },
  daisy: { countries: ANY, seasons: list('spring summer') },
};

/* ---------- one entry per kind ---------- */
// times: the times of day at which it can be seen at all. weather: wherever it cannot be seen is
// listed in `hides`. d: default distance to the side (metres, negative = left). clear: half width of
// ground it needs free of trees and houses (0 = it is in the sky or on the water).
const ALL_TIMES = list('sunset night dawn day');
const LIGHT = list('sunset dawn day');
export const FITS = {
  balloons: { d: -220, clear: 0, times: LIGHT, hides: list('rain storm snow fog'), where: 'sky, in places with real balloon flights',
    countries: list('tr mm eg mx au us ke tz es fr gb it ch jo ma na za nz ca br in lt ar cl cn ae sa lk th la kh') },
  paragliders: { d: -160, clear: 0, times: LIGHT, hides: list('rain storm snow fog'), where: 'sky over hills or sea cliffs that are flown',
    countries: list('tr ch fr at it de si np in co pe br za nz au es us vn tw jp kr ge gr mk me cl ma pt id my gb no mx') },
  birds: { d: -30, clear: 0, times: ALL_TIMES, hides: list('storm'), where: 'the species has to live there', table: BIRDS, key: 'species', fallback: 'swallow' },
  whales: { d: -110, clear: 0, times: ALL_TIMES, hides: [], where: 'open sea where whales are seen from shore', water: true,
    countries: list('is no us ca au nz za to do mx lk ar cl ec co br jp ru gl pt pf') },
  dolphins: { d: -45, clear: 0, times: ALL_TIMES, hides: [], where: 'sea, or the Amazon for river dolphins', water: true,
    countries: list('is no us ca au nz za mx lk ar cl ec co br jp pt es gr hr it fr om ae mv tz ke ph id vn cn hk bs cu do cr pa gb ie mt cy eg tr in sc mu fj pf pe') },
  boats: { d: -45, clear: 0, times: ALL_TIMES, hides: [], where: 'water; each type only in its own waters', water: true, table: BOATS, key: 'type', fallback: 'fishing' },
  animals: { d: 26, clear: 12, times: ALL_TIMES, hides: [], where: 'farmland, range or wilderness where the animal lives', table: ANIMALS, key: 'species' },
  fireworks: { d: -160, clear: 0, times: list('night'), hides: list('storm fog'), where: 'a festival or show night the place is known for' },
  skylanterns: { d: -60, clear: 0, times: list('night sunset'), hides: list('rain storm'), where: 'places with a sky-lantern custom (banned in Vietnam)',
    countries: list('th tw cn la mm ph pl sg') },
  floatinglights: { d: -40, clear: 0, times: list('night sunset'), hides: list('storm'), where: 'river or lake with a floating-lantern custom', water: true,
    countries: list('vn th kh la mm jp in cn tw lk np') },
  waterfall: { d: 70, clear: 30, times: ALL_TIMES, hides: [], where: 'mountain or cliff country with real falls' },
  train: { d: -24, clear: 7, times: ALL_TIMES, hides: [], where: 'a railway or tramway that really runs beside this road', table: TRAINS, key: 'style', fallback: 'regional' },
  cablecar: { d: 70, clear: 6, times: ALL_TIMES, hides: [], where: 'a mountain or city with a working cable car',
    countries: list('vn cn hk my sg ch at fr it de no br bo co ve mx za us ca jp kr tw ge am tr pt es gb nz au cl in ec gr') },
  windmills: { d: -55, clear: 16, times: ALL_TIMES, hides: [], where: 'the local windmill type only', table: WINDMILLS, key: 'style' },
  turbines: { d: 260, clear: 0, times: ALL_TIMES, hides: [], where: 'ridges, plains or coasts with wind farms' },
  lighthouse: { d: -70, clear: 0, times: ALL_TIMES, hides: [], where: 'coast' },
  geyser: { d: -60, clear: 18, times: ALL_TIMES, hides: [], where: 'geothermal field', countries: list('is us nz ru cl') },
  steam: { d: 45, clear: 8, times: ALL_TIMES, hides: [], where: 'hot springs and fumaroles',
    countries: list('is jp nz us it tw ru cl bo ec ph id ke et hu tr') },
  volcano: { d: 1800, clear: 0, times: ALL_TIMES, hides: list('fog rain storm snow'), where: 'a volcano actually seen from the road',
    countries: list('jp id ph it is gt cr ec cl mx ni sv us nz ru tz cd vu co pe ar es') },
  rainbow: { d: 0, clear: 0, times: LIGHT, hides: list('fog snow storm'), where: 'after rain' },
  meteors: { d: 0, clear: 0, times: list('night'), hides: list('overcast rain storm snow fog'), where: 'clear dark skies far from city light' },
  aurora: { d: 0, clear: 0, times: list('night'), hides: list('overcast rain storm snow fog'), where: 'high latitudes',
    countries: list('is no se fi ca us ru gl nz au aq fo') },
  tunnel: { d: 0, clear: 0, times: ALL_TIMES, hides: [], where: 'a mountain road that goes through a ridge', road: true },
  viaduct: { d: 0, clear: 0, times: ALL_TIMES, hides: [], where: 'a valley crossed by an old railway viaduct', road: true,
    countries: list('gb ch fr de it at es pt sk cz in lk za pl ro no') },
  arch: { d: 0, clear: 0, times: ALL_TIMES, hides: [], where: 'the local gate or arch only', road: true, table: ARCHES, key: 'style' },
  festival: { d: 0, clear: 7, times: ALL_TIMES, hides: [], where: 'the local festival decoration only', road: true, table: FESTIVALS, key: 'style' },
  flowerfield: { d: 30, clear: 22, times: ALL_TIMES, hides: [], where: 'fields in their own season', table: FLOWERS, key: 'flower' },
};

const codeOf = (def) => def?.id?.slice(0, 2) || null;
const seasonsOf = (def) => String(def?.season || '').toLowerCase().split(/[^a-z]+/).filter(Boolean);

// null when the wonder may appear in this place, otherwise the reason why not
export function refuse(kind, params = {}, def) {
  const fit = FITS[kind];
  if (!fit) return null; // a kind registered by a pack: its own business
  const cc = codeOf(def);
  if (cc && fit.countries && !fit.countries.includes(cc)) return `${kind} does not belong in "${cc}" (${fit.where})`;
  if (fit.table) {
    const value = params[fit.key] ?? (kind === 'windmills' ? WINDMILL_HOME[cc] : fit.fallback);
    if (!value) return `${kind} needs params.${fit.key}`;
    const entry = fit.table[value];
    if (entry === undefined) return `${kind}: unknown ${fit.key} "${value}" (have: ${Object.keys(fit.table).join(' ')})`;
    const countries = Array.isArray(entry) || entry === null ? entry : entry.countries;
    if (cc && countries && !countries.includes(cc)) return `${kind} ${value} does not belong in "${cc}"`;
    if (entry?.seasons && def?.season) {
      const s = seasonsOf(def);
      if (s.some((v) => ['spring', 'summer', 'autumn', 'winter'].includes(v)) && !s.some((v) => entry.seasons.includes(v))) {
        return `${kind} ${value} is not in bloom in ${def.season}`;
      }
    }
  }
  return null;
}

/* ---------- footprint: how much road and ground a wonder occupies ---------- */
export function footprint(kind, params = {}, half = 4) {
  const fit = FITS[kind];
  if (!fit) return { span: 0 };
  const d = params.d ?? fit.d;
  const side = Math.sign(d) || 1;
  const off = Math.max(Math.abs(d), half + 4) * side;
  const out = { span: 0 };
  const band = (a, b) => [Math.min(a, b), Math.max(a, b)];
  if (kind === 'animals') {
    out.span = params.length ?? Math.min(90, 16 + (params.count ?? 7) * 5);
    out.clear = band(off - side * 10, off + side * 14);
  } else if (kind === 'flowerfield') {
    out.span = params.length ?? 150;
    out.clear = band(side * (params.near ?? half + 4), side * (params.far ?? 75));
  } else if (kind === 'festival') {
    out.span = params.length ?? 70;
    out.clear = [[-half - 8, -half - 0.8], [half + 0.8, half + 8]];
  } else if (kind === 'train') {
    // `at` is where the track begins and `span` its length, so that all of it is kept free
    out.span = params.crossing ? 0 : params.length ?? 420;
    if (!params.crossing) out.clear = band(off - 4.5, off + 4.5);
  } else if (kind === 'tunnel') {
    out.span = params.length ?? 140;
    out.clear = [-half - 30, half + 30];
  } else if (kind === 'windmills') {
    out.span = (params.count ?? (params.style === 'greek' ? 6 : 3)) * (params.style === 'greek' ? 16 : 55);
    out.clear = band(off - side * 14, off + side * 22);
  } else if (kind === 'cablecar') {
    out.span = 0;
  } else if (kind === 'waterfall') {
    out.span = (params.width ?? 14) + 30;
    out.clear = band(side * Math.max(half + 4, Math.abs(d) - 45), side * (Math.abs(d) + 30));
  } else if (fit.clear) out.clear = band(off - side * fit.clear, off + side * fit.clear);
  return out;
}

/* ---------- the scheduler ---------- */
const hash = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const textSeed = (text) => [...String(text)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 100003, 7);

// could this ever be seen at the hours the place offers? (fireworks in a daytime place could not)
const shareOfTimes = (def, fit) => {
  const odds = Object.entries(def.times || { day: 1 }).filter(([, w]) => w > 0);
  const total = odds.reduce((a, [, w]) => a + w, 0) || 1;
  return odds.reduce((a, [k, w]) => a + (fit?.times.includes(k) === false ? 0 : w), 0) / total;
};

export function fillRoute(def, { seconds = 15, maxGap = 270 } = {}) {
  const route = def.route;
  const speed = (s) => {
    let v = route.limit;
    for (const z of route.zones || []) if (s >= z.from) v = z.limit;
    return v / 3.6;
  };
  const segmentAt = (s) => {
    let id = route.segments[0].id;
    for (const seg of [...route.segments].sort((a, b) => a.at - b.at)) if (s >= seg.at) id = seg.id;
    return id;
  };
  const authentic = { ...def.authentic };
  const problems = [];
  const offer = (def.wonders || []).filter((w) => {
    let why = !w.reason ? `${w.kind}: every wonder needs a reason` : refuse(w.kind, w.params, def);
    if (!why && FITS[w.kind] && shareOfTimes(def, FITS[w.kind]) === 0) why = `${w.kind} cannot be seen at any time of day this place offers`;
    if (why) problems.push(why);
    else authentic[w.kind] ||= w.reason;
    return !why;
  });
  const half = def.road ? ((def.road.lanes ?? 2) * (def.road.laneWidth ?? 3.25)) / 2 + (def.road.shoulder ?? 0.45) : 4;
  const dress = (e) => {
    if (!FITS[e.kind]) return e;
    const foot = footprint(e.kind, e.params, half);
    return { ...e, span: e.span ?? foot.span, clear: e.clear ?? foot.clear };
  };
  const events = (route.events || []).map(dress).sort((a, b) => a.at - b.at);
  const uses = new Map(), lastAt = new Map();
  const r = (n) => hash(textSeed(def.id) + n * 1.618);
  const added = [], gaps = [];
  let reach = 0, i = 0, step = 0, previous = [];
  const note = (e) => {
    reach = Math.max(reach, e.at + (e.span || 0));
    lastAt.set(e.kind, e.at);
    previous = [previous[1], e.kind];
  };
  while (reach < route.length - 80 && step < 400) {
    step++;
    const interval = Math.min(maxGap, speed(reach) * seconds);
    const next = events[i];
    if (next && next.at <= reach + Math.min(maxGap, interval * 1.45)) {
      note(next);
      i++;
      continue;
    }
    let chosen = null;
    // try the ideal spot first, then a little earlier and later
    for (const k of [1, 0.8, 1.2, 0.6]) {
      const at = Math.round(reach + Math.min(maxGap, interval * k * (0.9 + 0.2 * r(step))));
      if (at > route.length - 40) continue;
      const seg = segmentAt(at + 40);
      const open = offer.filter((w) => (!w.segments || w.segments.includes(seg))
        && at >= (w.from ?? 0) && at <= (w.to ?? route.length)
        && (uses.get(w) || 0) < (w.max ?? 3)
        && !(previous[0] === w.kind && previous[1] === w.kind)
        && at - (lastAt.get(w.kind) ?? -1e9) > interval * 1.7
        && !w.bonus && shareOfTimes(def, FITS[w.kind]) > 0.99);
      if (!open.length) continue;
      const total = open.reduce((a, w) => a + (w.weight ?? 1) / (1 + (uses.get(w) || 0)), 0);
      let pick = r(step * 7 + 3) * total;
      chosen = { at, item: open.find((w) => (pick -= (w.weight ?? 1) / (1 + (uses.get(w) || 0))) <= 0) || open[open.length - 1] };
      break;
    }
    if (!chosen) {
      if (next && next.at < reach + maxGap * 2) { note(next); i++; continue; }
      gaps.push([Math.round(reach), Math.round(reach + interval)]);
      reach += interval;
      continue;
    }
    const { at, item } = chosen;
    const n = uses.get(item) || 0;
    const params = { ...item.params };
    const fit = FITS[item.kind];
    if (item.side && fit) {
      const d = Math.abs(params.d ?? fit.d) || 20;
      params.d = d * (item.side === 'left' ? -1 : item.side === 'right' ? 1 : (n + step) % 2 ? 1 : -1);
    }
    if (params.count) params.count = Math.max(1, Math.round(params.count * (0.75 + 0.5 * r(step * 13))));
    const event = dress({ at, kind: item.kind, name: item.name || '', params, span: item.span, ...(item.lead ? { lead: item.lead } : {}) });
    uses.set(item, n + 1);
    added.push(event);
    note(event);
  }
  // bonus wonders (night-only, weather-only ...) are sprinkled in without counting towards the rhythm
  for (const [k, item] of offer.filter((w) => w.bonus || shareOfTimes(def, FITS[w.kind]) <= 0.99).entries()) {
    const max = item.max ?? 2;
    for (let n = 0; n < max; n++) {
      const from = item.from ?? 200, to = item.to ?? route.length - 200;
      const at = Math.round(from + (to - from) * (n + 0.25 + 0.5 * r(k * 31 + n)) / max);
      if (item.segments && !item.segments.includes(segmentAt(at))) continue;
      added.push(dress({ at, kind: item.kind, name: item.name || '', params: { ...item.params }, span: item.span }));
    }
  }
  if (problems.length) console.warn(`[${def.id}] wonders left out: ${problems.join('; ')}`);
  return { ...def, authentic, gaps, refused: problems, route: { ...route, events: [...events, ...added].sort((a, b) => a.at - b.at) } };
}
