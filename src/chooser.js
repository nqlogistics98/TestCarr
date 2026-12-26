// Chooser screens: destinations, vehicles and, when the game passes them, sky
// settings. Plain DOM. While closed the root is display:none, no listener is
// left on window and no animation frame is requested.
//
//   const chooser = createChooser({
//     places:   [{ id, continent, country, flag, name, kind, thumb?, blurb?, tags?,
//                  km? | route?: { length (m), limit (km/h) } }],   kind: string or array
//     vehicles: [{ id, name, category, colors: ['#8e0f18' | { hex, name }], speed?, seats?, note?, thumb? }],
//     current:  { place, vehicle, color, tour },
//     preview:  turntablePreview((id, color) => object3D | { group }),
//     settings: [{ id, label, value, options: [{ value, label }] }],   // optional third tab
//     estimate: (place, vehicle) => minutes,                           // optional
//     onPlace(id, { source }), onVehicle(id, color), onTour(active, ids),
//     onSetting(id, value), onOpen(tab), onClose(),
//   });
//   chooser.open('places' | 'vehicles' | 'sky'); chooser.close(); chooser.toggle();
//   chooser.set({ place, vehicle, color, tour, settings });  // when the game changes them itself
import css from './chooser.css';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { fold, searchEntry, searchEntries, matchedRanges } from './search.js';

/* ---------- text ---------- */
const collator = new Intl.Collator('vi');
const number = (n, digits = 1) => n.toLocaleString('vi-VN', { maximumFractionDigits: digits });
const duration = (min) => {
  const m = Math.max(1, Math.round(min));
  return m < 60 ? `${m} phút` : `${Math.floor(m / 60)} giờ${m % 60 ? ` ${m % 60} phút` : ''}`;
};

// [key, label, other spellings accepted in data and in search]
const CONTINENTS = [
  ['asia', 'Châu Á', 'asia'],
  ['europe', 'Châu Âu', 'europe'],
  ['middle-east', 'Trung Đông', 'middle east'],
  ['africa', 'Châu Phi', 'africa'],
  ['north-america', 'Bắc Mỹ', 'north america'],
  ['south-america', 'Nam Mỹ', 'south america'],
  ['oceania', 'Châu Đại Dương', 'oceania|australia|chau uc'],
  ['antarctica', 'Châu Nam Cực', 'antarctica'],
];
// the order a world tour crosses them
const TOUR = ['asia', 'oceania', 'south-america', 'north-america', 'europe', 'middle-east', 'africa', 'antarctica'];

function continentOf(value) {
  const f = fold(value).replace(/[-_]+/g, ' ').trim();
  const hit = CONTINENTS.find(([key, label, alias]) => f === key.replace('-', ' ') || f === fold(label) || alias.split('|').includes(f));
  return hit ? { key: hit[0], label: hit[1], alias: hit[2].replace(/\|/g, ' ') } : { key: f, label: String(value), alias: '' };
}

const KIND_LABELS = {
  coast: 'Biển', sea: 'Biển', beach: 'Bãi biển', island: 'Đảo', bay: 'Vịnh', city: 'Đô thị', town: 'Thị trấn', 'old-town': 'Phố cổ',
  village: 'Làng quê', mountain: 'Núi', pass: 'Đèo', highland: 'Cao nguyên', volcano: 'Núi lửa', desert: 'Sa mạc', canyon: 'Hẻm núi',
  forest: 'Rừng', countryside: 'Đồng quê', valley: 'Thung lũng', savanna: 'Xavan', steppe: 'Thảo nguyên', lake: 'Hồ',
  river: 'Sông', fjord: 'Vịnh hẹp', snow: 'Băng tuyết', glacier: 'Sông băng', heritage: 'Di sản', oldtown: 'Phố cổ',
  bridge: 'Cầu', harbour: 'Bến cảng', harbor: 'Bến cảng', hills: 'Đồi núi', mountains: 'Núi', plains: 'Đồng bằng', plain: 'Đồng bằng',
  jungle: 'Rừng nhiệt đới', rainforest: 'Rừng mưa', tundra: 'Đài nguyên', polar: 'Vùng cực', suburb: 'Ngoại ô', wetland: 'Đầm lầy',
  waterfall: 'Thác nước', cliff: 'Vách đá', cliffs: 'Vách đá', terraces: 'Ruộng bậc thang', vineyard: 'Vườn nho', oasis: 'Ốc đảo',
  ruins: 'Di tích', garden: 'Vườn', park: 'Công viên', delta: 'Châu thổ', saltflat: 'Cánh đồng muối', reef: 'Rạn san hô',
};
const kindsOf = (kind) => (Array.isArray(kind) ? kind : [kind]).filter(Boolean);
// at most two labels; an unknown machine key (plain ascii, lower case) is left out
const kindLabel = (kind, custom) => kindsOf(kind)
  .map((k) => custom?.[k] ?? KIND_LABELS[fold(k)] ?? (/^[a-z0-9_-]+$/.test(k) ? '' : String(k)))
  .filter(Boolean).slice(0, 2).join(' · ');

// which landscape the stand-in picture paints; accepts Vietnamese or English kinds
function landscapeOf(kind) {
  const rules = [
    ['canyon', /canyon|mesa|hem nui/],
    ['snow', /\bsnow|\bice|glacier|song bang|tuyet|arctic|polar/],
    ['flat', /salt|salar|muoi/],
    ['desert', /desert|dune|sa mac|hoang mac|doi cat/],
    ['plain', /savan|steppe|prairie|plain|thao nguyen|dong bang/],
    ['highland', /\bpass\b|\bdeo\b|highland|cao nguyen/],
    ['mountain', /mountain|\bnui\b|alps|volcan/],
    ['coast', /coast|beach|\bsea\b|ocean|bien|island|\bdao\b|harbou?r|\bvinh\b|\bbay\b|fjord/],
    ['lake', /lake|\bho\b|river|\bsong\b|delta|water/],
    ['forest', /forest|rung|jungle|woods/],
    ['city', /city|town|\bpho\b|metropolis|do thi|thanh pho|suburb|harbour|harbor/],
  ];
  for (const k of kindsOf(kind)) {
    const hit = rules.find(([, re]) => re.test(fold(k)));
    if (hit) return hit[0];
  }
  return 'hills';
}

/* ---------- DOM ---------- */
function el(tag, attrs, ...kids) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') node.className = v;
    else if (k === 'html') node.innerHTML = v;
    else if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
    else node.setAttribute(k, v === true ? '' : v);
  }
  node.append(...kids.filter((x) => x != null && x !== false));
  return node;
}

const svg = (body, box = '0 0 24 24') => `<svg viewBox="${box}" aria-hidden="true" focusable="false">${body}</svg>`;
const ICON = {
  close: svg('<path d="M6 6l12 12M18 6L6 18"/>'),
  search: svg('<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>'),
  star: svg('<path d="M12 3.8l2.5 5.1 5.6.8-4 4 .9 5.6-5-2.7-5 2.7.9-5.6-4-4 5.6-.8z"/>'),
  dice: svg('<rect x="4" y="4" width="16" height="16" rx="4.5"/><path class="dot" d="M8.6 8.6h.01M15.4 15.4h.01M12 12h.01M15.4 8.6h.01M8.6 15.4h.01"/>'),
  globe: svg('<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c3.2 3.2 3.2 13.8 0 17M12 3.5c-3.2 3.2-3.2 13.8 0 17"/>'),
  stop: svg('<rect x="7" y="7" width="10" height="10" rx="2"/>'),
  turn: svg('<path d="M4 12c0-2.5 3.6-4.5 8-4.5s8 2 8 4.5-3.6 4.5-8 4.5c-1 0-2-.1-2.900-.3"/><path d="M11.500 13.500l-2.600 2.700 3 2.300"/>'),
};

// side silhouettes, used until (or instead of) a rendered thumbnail
const SHAPES = {
  car: '<path d="M9 27H5v-5.500c0-2 1.200-3 4-3.500l9-1.500 8-6c1.500-1 3-1.500 5-1.500h9c2.200 0 4 .700 5.500 2l6.500 6 6 1.500c1.700.500 2 1.800 2 3.500V27h-5M19 27h26"/><circle cx="14" cy="27" r="5"/><circle cx="50" cy="27" r="5"/>',
  moto: '<circle cx="13" cy="27" r="7"/><circle cx="51" cy="27" r="7"/><path d="M13 27l8-9h11l5 6h8l6 3M22 18l-7-3M51 27L43 9h-6M26 18c2-5 11-5 13 0"/>',
  bicycle: '<circle cx="14" cy="26" r="9"/><circle cx="50" cy="26" r="9"/><path d="M14 26l10-14h16l-8 14H14M24 12l8 14M22 9h6M50 26L38 7h6"/>',
  tuktuk: '<circle cx="12" cy="31" r="5"/><circle cx="48" cy="30" r="6"/><path d="M12 31l6-15M14 17h7M17 23h13v7h12M19 22l5-14M21 9c9-4 27-4 37 1v17h-4M40 20h13M40 20v10"/>',
  cyclo: '<circle cx="18" cy="29" r="7.5"/><circle cx="51" cy="29" r="7.5"/><path d="M7 15l5 11h18l3-15M33 11c-4-6-15-7-20-1M30 26l12 3h9M42 29l-4-13M34 16h8M38 16l-5-4M51 29l-7-9"/>',
  bus: '<path d="M11 30H5V9c0-2 2-4 4-4h46c2 0 4 2 4 4v21h-6M21 30h22M5 18h54M17 5v13M29 5v13M41 5v13"/><circle cx="16" cy="30" r="4.500"/><circle cx="48" cy="30" r="4.500"/>',
  tram: '<path d="M7 29V11c0-3 2-5 5-5h40c3 0 5 2 5 5v18H7M7 19h50M19 6v13M32 6v23M45 6v13M26 6l6-4 6 4M4 34h56"/><circle cx="17" cy="31" r="2.500"/><circle cx="47" cy="31" r="2.500"/>',
  van: '<path d="M9 28H5V11c0-2 2-4 4-4h31c3 0 5 1 7 4l6 8c3 1 6 2 6 5v4h-5M19 28h24M40 11v9h13M11 12h9v7h-9zM25 12h9v7h-9z"/><circle cx="14" cy="28" r="5"/><circle cx="48" cy="28" r="5"/>',
  truck: '<path d="M7 27H4V17h24v10M28 27V9h13l8 9 9 2v7h-3M17 27h28M33 13h7l5 5H33z"/><circle cx="12" cy="27" r="5"/><circle cx="50" cy="27" r="5"/>',
};
function shapeOf(v) {
  const f = fold(`${v.category} ${v.name}`);
  const rules = [
    ['cyclo', /xich lo|cyclo|pedicab/], ['tuktuk', /rickshaw|tuk|ba banh|lam\b/], ['bicycle', /dap|bicycle/], ['moto', /xe may|mo ?to|motor|scooter|tay ga|phan khoi/],
    ['tram', /tau|tram\b|train|duong ray/], ['bus', /buyt|\bbus\b|coach|xe khach/], ['van', /camper|\bvan\b|cam trai|nha di dong|minivan/],
    ['truck', /ban tai|pickup|truck|xe tai|dia hinh|off.?road/],
  ];
  const key = rules.find(([, re]) => re.test(fold(v.name)))?.[0] ?? rules.find(([, re]) => re.test(f))?.[0] ?? 'car';
  return svg(SHAPES[key], '0 0 64 38');
}

// Windows has no flag emoji; there a small country-code tag is shown instead.
let flagFont;
function flagsSupported() {
  if (flagFont === undefined) {
    const g = el('canvas', { width: 24, height: 24 }).getContext('2d', { willReadFrequently: true });
    g.font = '18px sans-serif'; g.textBaseline = 'top'; g.fillStyle = '#000';
    g.fillText('\u{1F1FB}\u{1F1F3}', 0, 2); // red field when a real flag glyph exists
    const d = g.getImageData(0, 0, 24, 24).data;
    flagFont = false;
    for (let i = 0; i < d.length && !flagFont; i += 4) flagFont = d[i + 3] > 200 && d[i] > 150 && d[i + 1] < 90;
  }
  return flagFont;
}
function flagNode(value) {
  if (!value) return null;
  const flag = /^[A-Z]{2}$/.test(value) ? String.fromCodePoint(...[...value].map((c) => c.charCodeAt(0) + 0x1f1a5)) : value;
  const letters = [...flag].map((c) => c.codePointAt(0) - 0x1f1e6);
  const code = letters.length === 2 && letters.every((n) => n >= 0 && n < 26) ? letters.map((n) => String.fromCharCode(65 + n)).join('') : null;
  return code && !flagsSupported() ? el('span', { class: 'chs-cc' }, code) : el('span', { class: 'chs-flag', 'aria-hidden': 'true' }, flag);
}

// write text into node with the matched parts wrapped in <mark>
function highlight(node, text, terms) {
  const src = String(text).normalize('NFC');
  node.textContent = '';
  let done = 0;
  for (const [a, b] of matchedRanges(src, terms)) {
    if (b <= done) continue;
    const from = Math.max(a, done);
    node.append(src.slice(done, from), el('mark', null, src.slice(from, b)));
    done = b;
  }
  node.append(src.slice(done));
}

/* ---------- stand-in pictures ----------
   A place without a thumb gets a painted horizon: sky, light and landform only,
   never buildings, plants or objects that could belong to another culture. */
function seeded(text) {
  let h = 2166136261;
  for (const c of String(text)) h = Math.imul(h ^ c.codePointAt(0), 16777619);
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const mixColor = (a, b, t) => {
  const A = rgb(a), B = rgb(b);
  return `#${A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join('')}`;
};
const alpha = (hex, a) => `rgba(${rgb(hex).join(',')},${a})`;
const MOODS = {
  dawn: { sky: ['#31477a', '#b783a0', '#f5c4a2'], sun: '#ffe6c4', land: '#2b2a48' },
  day: { sky: ['#3f74ad', '#82b1d6', '#d6e7ee'], sun: '#fff8e2', land: '#1f4148' },
  golden: { sky: ['#56628f', '#d99a6c', '#f8d69c'], sun: '#fff0c4', land: '#3a2a27' },
  dusk: { sky: ['#1e2450', '#6d4c7d', '#ee916f'], sun: '#ffc69c', land: '#19152b' },
  night: { sky: ['#070c1f', '#152445', '#3a4d74'], sun: '#e6edff', land: '#090d18' },
};
const MOOD_FOR = {
  coast: ['golden', 'day', 'dusk', 'dawn'], lake: ['dawn', 'day', 'dusk'], mountain: ['dawn', 'day', 'golden'], snow: ['dawn', 'day', 'night'],
  desert: ['golden', 'dusk', 'day'], canyon: ['golden', 'day'], forest: ['dawn', 'day'], city: ['dusk', 'night'], hills: ['golden', 'day', 'dawn'],
  highland: ['dawn', 'day', 'golden'], plain: ['golden', 'dusk', 'day'], flat: ['day', 'dawn', 'dusk'],
};

function noise(r, step) {
  const v = Array.from({ length: 64 }, () => r());
  const at = (x) => {
    const i = Math.floor(x), t = x - i, k = t * t * (3 - 2 * t);
    return v[i & 63] * (1 - k) + v[(i + 1) & 63] * k;
  };
  return (x) => at(x / step) * 0.66 + at((x / step) * 2.3 + 17) * 0.24 + at((x / step) * 5.7 + 31) * 0.1;
}

let grain;
function paintPlace(canvas, place) {
  const W = (canvas.width = 320), H = (canvas.height = 200);
  const g = canvas.getContext('2d');
  const r = seeded(`${place.id}:${place.name}`);
  let land = landscapeOf(place.kind);
  if (land === 'desert' && /muoi|salt|salar/.test(fold(place.name))) land = 'flat';
  const moods = MOOD_FOR[land];
  const name = moods[Math.floor(r() * moods.length)];
  const mood = MOODS[name];
  const [top, mid, low] = mood.sky;
  const horizon = H * (land === 'city' ? 0.66 : 0.62);
  const fill = (style, x = 0, y = 0, w = W, h = H) => { g.fillStyle = style; g.fillRect(x, y, w, h); };
  const gradient = (y0, y1, stops) => {
    const gr = g.createLinearGradient(0, y0, 0, y1);
    stops.forEach((c, i) => gr.addColorStop(i / (stops.length - 1), c));
    return gr;
  };
  const glow = (x, y, radius, color, a) => {
    const gr = g.createRadialGradient(x, y, 0, x, y, radius);
    gr.addColorStop(0, alpha(color, a));
    gr.addColorStop(1, alpha(color, 0));
    fill(gr, x - radius, y - radius, radius * 2, radius * 2);
  };

  fill(gradient(0, horizon, [top, mid, low]));
  if (name === 'night' || name === 'dusk') {
    for (let i = 0; i < 46; i++) fill(`rgba(255,255,255,${(name === 'night' ? 0.8 : 0.35) * r()})`, r() * W, r() * horizon * 0.6, 1, 1);
  }
  const sunX = W * (0.18 + r() * 0.64), sunY = horizon - H * (0.1 + r() * 0.24);
  glow(sunX, sunY, name === 'night' ? 44 : 100, mood.sun, name === 'night' ? 0.4 : 0.75);
  g.fillStyle = mood.sun;
  g.beginPath();
  g.arc(sunX, sunY, name === 'night' ? 5 : 8, 0, Math.PI * 2);
  g.fill();
  // thin high cloud
  for (let i = 0; i < 7; i++) {
    g.save();
    g.translate(r() * W, 14 + r() * horizon * 0.55);
    g.scale(3.2 + r() * 3, 0.35 + r() * 0.2);
    glow(0, 0, 16 + r() * 12, mixColor(low, '#ffffff', name === 'night' ? 0 : 0.4), 0.3);
    g.restore();
  }

  // one landform layer; depth 0 = lost in haze, 1 = nearest
  const layer = (depth, profile, shade) => {
    const color = mixColor(low, mood.land, depth);
    g.beginPath();
    g.moveTo(0, H);
    for (let x = 0; x <= W; x += 2) g.lineTo(x, profile(x));
    g.lineTo(W, H);
    g.closePath();
    g.fillStyle = shade ? gradient(H * 0.3, H, [color, mixColor(color, shade, 0.55)]) : color;
    g.fill();
    return color;
  };
  const rolling = (base, amp, step) => { const n = noise(r, step); return (x) => base - amp * (n(x) - 0.35) * 1.8; };
  const peaks = (base, amp, step) => {
    const n = noise(r, step), m = noise(r, step / 3.4);
    return (x) => base - amp * (1 - Math.abs(n(x) * 2 - 1)) ** 1.6 - amp * 0.16 * m(x);
  };
  // haze pooling between layers
  const mist = (y, a) => fill(gradient(y - 22, y + 14, [alpha(low, 0), alpha(low, a), alpha(low, 0)]), 0, y - 22, W, 36);
  const snowCaps = (profile, line) => {
    const n = noise(r, 9);
    g.save();
    g.beginPath();
    g.moveTo(0, H);
    for (let x = 0; x <= W; x += 2) g.lineTo(x, profile(x));
    g.lineTo(W, H);
    g.clip();
    g.beginPath();
    g.moveTo(0, 0);
    for (let x = 0; x <= W; x += 3) g.lineTo(x, line + (n(x) - 0.5) * 34);
    g.lineTo(W, 0);
    g.fillStyle = alpha(mixColor('#ffffff', mood.sun, 0.35), name === 'night' ? 0.55 : 0.88);
    g.fill();
    g.restore();
  };
  // water below `from`, with the light broken into a path of short strokes
  const water = (from) => {
    fill(gradient(from, H, [mixColor(low, mid, 0.35), mixColor(mid, mood.land, 0.55), mixColor(top, mood.land, 0.7)]), 0, from, W, H - from);
    for (let i = 0; i < 150; i++) {
      const k = r() ** 1.5, y = from + 2 + k * (H - from - 4), spread = 6 + k * 42;
      fill(alpha(mood.sun, 0.65 * (1 - k)), sunX + (r() - 0.5) * spread - 4, y, 3 + r() * 10 * (0.4 + k), 1);
    }
    for (let i = 0; i < 90; i++) fill(alpha(low, 0.2 * r()), r() * W, from + r() * (H - from), 6 + r() * 26, 1);
  };

  if (land === 'mountain' || land === 'snow') {
    const far = peaks(horizon + 4, 62, 62);
    layer(0.3, far);
    if (land === 'snow') snowCaps(far, horizon - 22); // only where the kind says there is snow
    mist(horizon, 0.55);
    const near = peaks(horizon + 34, 46, 74);
    layer(0.66, near);
    if (land === 'snow') snowCaps(near, horizon + 6);
    mist(horizon + 30, 0.35);
    if (land === 'snow') {
      g.globalAlpha = 0.9;
      const drift = rolling(H - 24, 14, 90);
      g.beginPath(); g.moveTo(0, H);
      for (let x = 0; x <= W; x += 2) g.lineTo(x, drift(x));
      g.lineTo(W, H);
      g.fillStyle = gradient(H - 40, H, [mixColor('#eef3fb', mid, name === 'night' ? 0.7 : 0.2), mixColor('#8fa3c4', mood.land, 0.3)]);
      g.fill();
      g.globalAlpha = 1;
    } else layer(1, rolling(H - 18, 22, 80));
  } else if (land === 'coast') {
    const n = noise(r, 34), side = sunX > W / 2 ? 0 : W;
    layer(0.42, (x) => Math.min(horizon + 1, horizon + 1 - Math.max(0, 1 - Math.abs(x - side) / (W * 0.55)) * (18 + 20 * n(x))));
    water(horizon);
    const m = noise(r, 26), far = W - side;
    layer(1, (x) => H - Math.max(0, 1 - Math.abs(x - far) / (W * 0.62)) ** 1.4 * (38 + 16 * m(x)) + 2);
  } else if (land === 'lake') {
    const far = peaks(horizon - 2, 46, 70), near = rolling(horizon - 6, 16, 46);
    layer(0.34, far);
    layer(0.7, near);
    water(horizon);
    g.save();
    g.globalAlpha = 0.3;
    g.translate(0, horizon * 2);
    g.scale(1, -1);
    layer(0.34, far);
    layer(0.7, near);
    g.restore();
    for (let i = 0; i < 60; i++) fill(alpha(low, 0.35 * r()), r() * W, horizon + 2 + r() * 40, 14 + r() * 40, 1);
    layer(1, (x) => H - 10 - Math.max(0, 1 - x / (W * 0.45)) * 22);
  } else if (land === 'desert') {
    // wind-shaped dunes: a long lit back, a sharp crest, a short shaded slip face
    const dune = (base, amp, depth, length) => {
      const shift = r(), q = r() * 6, crest = 0.7;
      const phase = (x) => (((x / length + shift) % 1) + 1) % 1;
      const profile = (x) => {
        const t = phase(x);
        const h = t < crest ? (1 - Math.cos((t / crest) * Math.PI)) / 2 : ((1 - t) / (1 - crest)) ** 1.7;
        return base - amp * h * (0.8 + 0.2 * Math.sin(x * 0.019 + q));
      };
      const color = layer(depth, profile, mood.sun);
      g.fillStyle = alpha(mixColor(color, mood.land, 0.7), 0.5);
      for (let k = Math.floor(shift) - 1; k <= W / length + 1; k++) {
        const top = (k + crest - shift) * length, foot = (k + 1 - shift) * length;
        g.beginPath();
        g.moveTo(top, profile(top));
        for (let x = top; x <= foot; x += 2) g.lineTo(x, profile(x));
        g.quadraticCurveTo(top + (foot - top) * 0.25, base + amp * 0.3, top, profile(top));
        g.fill();
      }
      g.beginPath();
      for (let x = 0; x <= W; x += 2) g.lineTo(x, profile(x));
      g.strokeStyle = alpha(mood.sun, 0.4);
      g.lineWidth = 1;
      g.stroke();
    };
    dune(horizon + 6, 15, 0.28, 130);
    dune(horizon + 30, 28, 0.55, 210);
    dune(H - 6, 40, 0.9, 340);
  } else if (land === 'canyon') {
    const mesa = (base, amp, step) => {
      const n = noise(r, step);
      return (x) => base - amp * Math.round(Math.min(1, Math.max(0, (n(x) - 0.34) * 3.4)) * 3) / 3 - 3 * n(x * 3.1);
    };
    layer(0.3, mesa(horizon + 8, 46, 44));
    mist(horizon + 6, 0.5);
    layer(0.62, mesa(horizon + 34, 52, 58), '#8a3b22');
    layer(0.95, rolling(H - 14, 20, 60));
  } else if (land === 'city') {
    layer(0.45, rolling(horizon - 4, 16, 80));
    mist(horizon - 4, 0.6);
    layer(0.82, rolling(horizon + 3, 5, 40));
    // the town is only its lights
    const warm = ['#ffd9a0', '#ffc070', '#fff2d6', '#ff9d6c', '#cfe2ff'];
    for (let i = 0; i < 300; i++) {
      const x = W / 2 + (r() + r() + r() - 1.5) * W * 0.62, y = horizon - 4 + r() * r() * 22;
      const c = warm[Math.floor(r() * warm.length)];
      fill(alpha(c, 0.45 + r() * 0.55), x, y, r() < 0.85 ? 1.4 : 2.4, 1.4);
      if (i % 5 === 0) fill(gradient(horizon + 22, horizon + 62, [alpha(c, 0.4), alpha(c, 0)]), x, horizon + 22, 1.4, 40);
    }
    for (let i = 0; i < 14; i++) glow(r() * W, horizon + 16 + r() * 46, 4 + r() * 9, warm[Math.floor(r() * 4)], 0.3);
  } else if (land === 'forest') {
    const pine = /thong|pine|taiga|conifer|fir\b/.test(fold(`${place.kind} ${place.name}`));
    const canopy = (depth, base, amp, size) => {
      const n = rolling(base, amp, 70);
      const color = layer(depth, (x) => n(x) + size);
      g.fillStyle = color;
      for (let x = -4; x <= W + 4; x += size * 0.7) {
        const cx = x + (r() - 0.5) * 3, cy = n(x) + size + (r() - 0.6) * 4, rad = size * (0.55 + r() * 0.6);
        g.beginPath();
        if (pine) { g.moveTo(cx, cy - rad * 2.6); g.lineTo(cx + rad * 0.85, cy + rad * 0.5); g.lineTo(cx - rad * 0.85, cy + rad * 0.5); }
        else g.arc(cx, cy, rad, 0, Math.PI * 2);
        g.fill();
      }
    };
    canopy(0.28, horizon - 8, 26, 6);
    mist(horizon + 4, 0.75);
    canopy(0.58, horizon + 22, 24, 9);
    mist(horizon + 34, 0.5);
    canopy(0.96, H - 26, 24, 13);
  } else if (land === 'highland') {
    layer(0.28, peaks(horizon + 8, 58, 92));
    mist(horizon + 2, 0.7);
    layer(0.55, rolling(horizon + 24, 40, 62));
    mist(horizon + 30, 0.45);
    layer(0.9, (x) => H - 14 - Math.max(0, 1 - x / (W * 0.8)) * 44 + 4 * Math.sin(x * 0.07));
  } else if (land === 'plain') {
    layer(0.3, rolling(horizon + 1, 9, 90));
    mist(horizon, 0.6);
    layer(0.62, rolling(horizon + 12, 5, 60));
    layer(0.86, rolling(horizon + 38, 8, 140), mood.sun);
    // grass catching the low light
    for (let i = 0; i < 420; i++) {
      const k = r() ** 0.7, x = r() * W, y = horizon + 40 + k * (H - horizon - 40);
      fill(alpha(r() < 0.5 ? mood.sun : mood.land, 0.35), x, y - 1 - k * 4, 1, 1 + k * 5);
    }
  } else if (land === 'flat') {
    // a salt pan mirroring the sky
    const far = peaks(horizon + 1, 15, 46);
    layer(0.3, far);
    fill(gradient(horizon, H, [low, mixColor(mid, '#ffffff', 0.25), mixColor(top, '#ffffff', 0.35)]), 0, horizon, W, H - horizon);
    g.save();
    g.globalAlpha = 0.28;
    g.translate(0, horizon * 2);
    g.scale(1, -1);
    layer(0.3, far);
    g.restore();
    glow(sunX, horizon * 2 - sunY, 40, mood.sun, 0.6);
    g.strokeStyle = 'rgba(255,255,255,.34)';
    g.lineWidth = 1;
    const vx = W * 0.5;
    for (let i = -7; i <= 7; i++) { g.beginPath(); g.moveTo(vx + i * 7, horizon + 22); g.lineTo(vx + i * 56 + (r() - 0.5) * 20, H); g.stroke(); }
    for (let y = horizon + 24, step = 7; y < H; y += step, step *= 1.45) {
      g.beginPath();
      for (let x = 0; x <= W; x += 16) g.lineTo(x, y + (r() - 0.5) * step * 0.35);
      g.stroke();
    }
  } else {
    layer(0.26, rolling(horizon + 2, 34, 76));
    mist(horizon + 2, 0.6);
    layer(0.56, rolling(horizon + 24, 26, 90));
    mist(horizon + 30, 0.3);
    layer(0.86, rolling(H - 28, 24, 120), mood.sun);
  }

  if (!grain) {
    grain = el('canvas', { width: 64, height: 64 });
    const n = grain.getContext('2d'), rn = seeded('grain'), img = n.createImageData(64, 64);
    for (let i = 0; i < img.data.length; i += 4) {
      const v = rn() < 0.5 ? 0 : 255;
      img.data.set([v, v, v, 10], i);
    }
    n.putImageData(img, 0, 0);
  }
  fill(g.createPattern(grain, 'repeat'));
  const vig = g.createRadialGradient(W / 2, H * 0.45, H * 0.35, W / 2, H * 0.5, W * 0.72);
  vig.addColorStop(0, 'rgba(4,6,16,0)');
  vig.addColorStop(1, 'rgba(4,6,16,.34)');
  fill(vig);
}

/* ---------- colours ---------- */
function colorName(hex) {
  const [r, g, b] = rgb(hex).map((v) => v / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2, d = max - min;
  const s = d ? d / (1 - Math.abs(2 * l - 1)) : 0;
  if (l > 0.86) return s > 0.35 ? 'Kem' : 'Trắng';
  if (l < 0.11) return 'Đen';
  if (s < 0.16) return l > 0.6 ? 'Bạc' : 'Xám';
  let h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h = (h * 60 + 360) % 360;
  const tone = l < 0.3 ? ' đậm' : l > 0.68 ? ' nhạt' : '';
  const hue = h < 14 || h >= 340 ? 'Đỏ' : h < 40 ? (l < 0.38 ? 'Nâu' : 'Cam') : h < 66 ? 'Vàng' : h < 165 ? 'Xanh lá'
    : h < 196 ? 'Xanh ngọc' : h < 255 ? 'Xanh dương' : h < 290 ? 'Tím' : 'Hồng';
  return hue === 'Nâu' ? hue : hue + tone;
}
const colorsOf = (v) => (v.colors?.length ? v.colors : ['#8e0f18']).map((c) => {
  const hex = typeof c === 'string' ? c : c.hex;
  const full = hex.length === 4 ? `#${[...hex.slice(1)].map((x) => x + x).join('')}` : hex;
  return { hex, name: (typeof c === 'object' && c.name) || colorName(full) };
});

/* ---------- session favourites ---------- */
const FAV_KEY = 'chill-drive-favourites';
function loadFavourites() {
  try { return new Set(JSON.parse(sessionStorage.getItem(FAV_KEY)) || []); } catch { return new Set(); }
}
function saveFavourites(set) {
  try { sessionStorage.setItem(FAV_KEY, JSON.stringify([...set])); } catch { /* storage may be blocked on file:// */ }
}

// world tour: continent by continent, countries together, starting from where we are
export function tourOrder(places, current, only) {
  const keys = places.map((p) => continentOf(p.continent).key);
  const rank = (i) => { const n = TOUR.indexOf(keys[i]); return n < 0 ? TOUR.length : n; };
  const countries = [...new Set(places.map((p) => p.country))];
  const all = places.map((_, i) => i)
    .sort((a, b) => rank(a) - rank(b) || countries.indexOf(places[a].country) - countries.indexOf(places[b].country) || a - b)
    .map((i) => places[i].id);
  const from = Math.max(0, all.indexOf(current));
  const ring = [...all.slice(from), ...all.slice(0, from)];
  return only ? ring.filter((id) => only.has(id)) : ring;
}

/* ---------- chooser ---------- */
const TABS = [['places', 'Điểm đến'], ['vehicles', 'Chọn xe'], ['sky', 'Trời & giờ']];
let cssAdded = false;
let uid = 0;

export function createChooser(options) {
  const {
    places = [], vehicles = [], preview, estimate, kindLabels, container = document.body,
    onPlace, onVehicle, onTour, onSetting, onOpen, onClose,
  } = options;
  if (!cssAdded) { cssAdded = true; document.head.append(el('style', { 'data-chooser': true }, css)); }

  const id = `chs${++uid}`;
  const state = {
    open: false, tab: 'places', query: '', continent: null, favOnly: false, category: null,
    place: options.current?.place ?? places[0]?.id,
    vehicle: options.current?.vehicle ?? vehicles[0]?.id,
    color: options.current?.color,
    tour: !!options.current?.tour,
    pick: null, // vehicle shown in the preview, not necessarily driven yet
  };
  let settings = options.settings ?? null;
  const favourites = loadFavourites();
  const chosenColor = new Map(); // vehicle id -> colour last looked at
  const placeById = new Map(places.map((p) => [p.id, p]));
  const vehicleById = new Map(vehicles.map((v) => [v.id, v]));
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const coarse = matchMedia('(pointer: coarse)');

  const drivenColor = () => state.color ?? colorsOf(vehicleById.get(state.vehicle) ?? {})[0].hex;
  const colorFor = (v) => chosenColor.get(v.id) ?? (v.id === state.vehicle ? drivenColor() : colorsOf(v)[0].hex);
  const kmOf = (p) => p.km ?? (p.route?.length ? p.route.length / 1000 : null);
  const minutesFor = (p) => {
    const v = vehicleById.get(state.vehicle), km = kmOf(p);
    if (estimate) return estimate(p, v);
    return km && v?.speed ? (km / Math.min(v.speed, p.route?.limit ?? v.speed)) * 60 : null;
  };

  /* ----- frame ----- */
  const tabBar = el('div', { class: 'chs-tabs', role: 'tablist', 'aria-label': 'Mục chọn' });
  const tabs = {}, panes = {};
  const closeButton = el('button', { class: 'chs-close', type: 'button', 'aria-label': 'Đóng', title: 'Đóng (Esc)', html: ICON.close, onclick: () => close() });
  const body = el('div', { class: 'chs-body' });
  const foot = el('div', { class: 'chs-foot' });
  const live = el('div', { class: 'chs-sr', role: 'status', 'aria-live': 'polite' });
  const panel = el('div', { class: 'chs-panel', tabindex: '-1' },
    el('div', { class: 'chs-head' }, el('div', { class: 'chs-title', id: `${id}-title` }, 'Chọn hành trình'), tabBar, closeButton),
    body, foot, live);
  const root = el('div', { class: 'chs', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': `${id}-title`, hidden: true }, panel);
  // close on a press *and* release on the backdrop, not when a drag merely ends there
  let pressedBackdrop = false;
  root.addEventListener('pointerdown', (e) => { pressedBackdrop = e.target === root; });
  root.addEventListener('click', (e) => { if (e.target === root && pressedBackdrop) close(); });

  for (const [key, label] of TABS) {
    if (key === 'sky' && !settings) continue;
    if (key === 'vehicles' && !vehicles.length) continue;
    tabs[key] = el('button', { type: 'button', role: 'tab', id: `${id}-tab-${key}`, 'aria-controls': `${id}-${key}`, class: 'chs-tab', onclick: () => show(key) }, label);
    panes[key] = el('div', { class: `chs-pane chs-pane-${key}`, role: 'tabpanel', id: `${id}-${key}`, 'aria-labelledby': `${id}-tab-${key}`, hidden: true });
    tabBar.append(tabs[key]);
    body.append(panes[key]);
  }

  /* ----- destinations ----- */
  const search = el('input', {
    type: 'search', class: 'chs-input', placeholder: 'Tìm thành phố, quốc gia…', 'aria-label': 'Tìm điểm đến',
    autocomplete: 'off', spellcheck: 'false', enterkeyhint: 'go',
    oninput: () => { state.query = search.value; filterPlaces(true); },
  });
  const clearSearch = el('button', { class: 'chs-clear', type: 'button', 'aria-label': 'Xoá tìm kiếm', html: ICON.close, hidden: true, onclick: () => { resetSearch(); search.focus(); } });
  const contChips = el('div', { class: 'chs-chips chs-conts', role: 'group', 'aria-label': 'Lọc theo châu lục' });
  const placeScroll = el('div', { class: 'chs-scroll' });
  const empty = el('div', { class: 'chs-empty', hidden: true },
    el('p', null), el('button', { type: 'button', class: 'chs-btn', onclick: () => { state.continent = null; state.favOnly = false; resetSearch(); } }, 'Xem tất cả điểm đến'));

  // continent -> country -> cards, keeping the order of the data inside a country
  const groups = new Map();
  for (const p of places) {
    const c = continentOf(p.continent);
    if (!groups.has(c.key)) groups.set(c.key, { ...c, countries: new Map() });
    const g = groups.get(c.key);
    if (!g.countries.has(p.country)) g.countries.set(p.country, []);
    g.countries.get(p.country).push(p);
  }
  const order = (key) => { const i = CONTINENTS.findIndex((c) => c[0] === key); return i < 0 ? 99 : i; };
  const conts = [...groups.values()].sort((a, b) => order(a.key) - order(b.key));

  const cards = new Map(); // place id -> record
  const sections = [];
  const lazy = 'IntersectionObserver' in window
    ? new IntersectionObserver((list) => {
      for (const e of list) {
        if (!e.isIntersecting) continue;
        lazy.unobserve(e.target);
        paintQueue.push(e.target);
      }
      paintSoon();
    }, { root: placeScroll, rootMargin: '300px' })
    : null;
  const paintQueue = [];
  let painting = 0;
  function paintSoon() {
    if (!painting && paintQueue.length && state.open) painting = requestAnimationFrame(paintSome);
  }
  // a few milliseconds a frame, so opening and scrolling never hitch
  function paintSome() {
    painting = 0;
    const start = performance.now();
    while (paintQueue.length && performance.now() - start < 7) {
      const canvas = paintQueue.shift();
      paintPlace(canvas, cards.get(canvas.dataset.id).place);
    }
    paintSoon();
  }

  for (const cont of conts) {
    const grid = el('div', { class: 'chs-grid' });
    const count = el('span', { class: 'chs-count' });
    const section = el('section', { class: 'chs-cont' }, el('h3', null, cont.label, count), grid);
    const countries = [];
    const home = (name) => (fold(name) === 'viet nam' ? 0 : 1); // the player's own country leads
    const names = [...cont.countries.keys()].sort((a, b) => home(a) - home(b) || collator.compare(a, b));
    for (const country of names) {
      const list = cont.countries.get(country);
      const title = el('span', { class: 'chs-cname' }, country);
      const block = el('div', { class: 'chs-country', role: 'group', 'aria-label': country },
        el('h4', null, flagNode(list[0].flag), title));
      const records = [];
      for (const p of list) {
        const key = String(p.id);
        const picture = p.thumb ? el('img', { src: p.thumb, alt: '', loading: 'lazy', decoding: 'async' })
          : el('canvas', { 'data-id': key, width: 2, height: 2, 'aria-hidden': 'true' });
        const name = el('span', { class: 'chs-name' }, p.name);
        const meta = el('span', { class: 'chs-meta' });
        const go = el('button', {
          type: 'button', class: 'chs-go', tabindex: '-1', 'data-id': key, title: p.blurb, 'aria-keyshortcuts': 'F', onclick: () => pickPlace(p.id, 'card'),
        }, el('span', { class: 'chs-thumb' }, picture, el('span', { class: 'chs-badge' }, 'Đang ở đây')),
        el('span', { class: 'chs-text' }, name, p.blurb ? el('span', { class: 'chs-blurb' }, p.blurb) : null, meta));
        const fav = el('button', { type: 'button', class: 'chs-fav', tabindex: '-1', html: ICON.star, onclick: () => toggleFavourite(p.id) });
        const card = el('div', { class: 'chs-card' }, go, fav);
        const search = searchEntry({ name: p.name, country: p.country, blurb: p.blurb,
          extra: [cont.label, ...cont.alias.split(' '), ...kindsOf(p.kind), kindLabel(p.kind, kindLabels), ...(p.tags ?? [])] });
        const rec = { id: p.id, place: p, card, go, fav, name, meta, search, rank: 0, cont: cont.key, visible: true };
        cards.set(key, rec);
        records.push(rec);
        block.append(card);
      }
      grid.append(block);
      countries.push({ block, title, country, records });
    }
    placeScroll.append(section);
    sections.push({ cont, section, grid, count, countries });
  }
  placeScroll.append(empty);
  const placeRecords = sections.flatMap((s) => s.countries.flatMap((c) => c.records));
  for (const rec of placeRecords) {
    const canvas = rec.go.querySelector('canvas');
    if (!canvas) continue;
    if (lazy) lazy.observe(canvas); else paintPlace(canvas, rec.place);
  }

  const contButtons = [];
  const contChip = (label, key, onclick) => {
    const n = el('span', { class: 'chs-count' });
    const button = el('button', { type: 'button', class: 'chs-chip', onclick }, el('span', { class: 'chs-label' }, label), n);
    if (key === 'fav') button.firstChild.prepend(el('span', { class: 'chs-mini', html: ICON.star }));
    contChips.append(button);
    contButtons.push({ key, button, n });
  };
  contChip('Tất cả', null, () => { state.continent = null; state.favOnly = false; filterPlaces(true); });
  for (const s of sections) contChip(s.cont.label, s.cont.key, () => { state.continent = s.cont.key; state.favOnly = false; filterPlaces(true); });
  contChip('Yêu thích', 'fav', () => { state.favOnly = !state.favOnly; state.continent = null; filterPlaces(true); });

  panes.places.append(
    el('div', { class: 'chs-side' },
      el('label', { class: 'chs-search' }, el('span', { class: 'chs-mini', html: ICON.search }), search, clearSearch),
      contChips,
      el('p', { class: 'chs-keys' }, '↑ ↓ ← → di chuyển · Enter đến đó · F yêu thích · / tìm')),
    placeScroll);

  function resetSearch() {
    search.value = '';
    state.query = '';
    filterPlaces(true);
  }

  // the card Enter goes to: the best match that is shown, the first of equals
  let best = null;

  function filterPlaces(toTop) {
    const { terms, rank } = searchEntries(placeRecords.map((r) => r.search), state.query);
    placeRecords.forEach((rec, i) => { rec.rank = rank[i]; });
    const matched = placeRecords.filter((rec) => rec.rank < Infinity);
    const top = (list) => Math.min(Infinity, ...list.map((r) => r.rank));
    // a search that finds nothing in the chosen continent looks everywhere instead, and so does the full
    // name of a place or a country that is somewhere else (ranks 0 and 1)
    if (terms.length && state.continent) {
      const here = top(matched.filter((r) => r.cont === state.continent)), anywhere = top(matched);
      if (here === Infinity || (anywhere <= 1 && here > anywhere)) state.continent = null;
    }
    if (terms.length && state.favOnly && !matched.some((r) => favourites.has(r.id))) state.favOnly = false;
    let total = 0;
    best = null;
    for (const s of sections) {
      let inCont = 0;
      for (const c of s.countries) {
        let shown = 0;
        for (const rec of c.records) {
          rec.visible = rec.rank < Infinity && (!state.continent || rec.cont === state.continent) && (!state.favOnly || favourites.has(rec.id));
          rec.card.hidden = !rec.visible;
          if (rec.visible) shown++;
          if (rec.visible && terms.length && (!best || rec.rank < best.rank)) best = rec;
          highlight(rec.name, rec.place.name, terms);
        }
        c.block.hidden = !shown;
        c.shown = shown;
        highlight(c.title, c.country, terms);
        inCont += shown;
      }
      s.section.hidden = !inCont;
      s.count.textContent = inCont;
      total += inCont;
    }
    for (const rec of placeRecords) rec.card.toggleAttribute('data-enter', rec === best);
    for (const b of contButtons) {
      b.n.textContent = b.key === 'fav' ? matched.filter((r) => favourites.has(r.id)).length
        : b.key ? matched.filter((r) => r.cont === b.key).length : matched.length;
      b.button.setAttribute('aria-pressed', String(b.key === 'fav' ? state.favOnly : !state.favOnly && b.key === state.continent));
    }
    clearSearch.hidden = !state.query;
    empty.hidden = total > 0;
    empty.firstChild.textContent = state.favOnly && !state.query ? 'Chưa có điểm yêu thích. Bấm ngôi sao trên một điểm đến để lưu lại.'
      : `Không tìm thấy điểm đến nào cho “${state.query.trim()}”.`;
    layout();
    if (toTop) {
      placeScroll.scrollTop = 0;
      if (best) { // the list keeps its order by continent: bring the card Enter goes to into view
        state.cursor = String(best.id);
        bringIntoView(best.card, placeScroll);
      }
    }
    rove(placeRecords, state.cursor, state.place);
    live.textContent = state.query ? `${total} điểm đến` : '';
    refreshFoot();
  }

  // countries share rows: each block spans as many columns as it has cards
  function layout() {
    const width = placeScroll.clientWidth - 2 * parseFloat(getComputedStyle(placeScroll).paddingLeft || 0);
    if (width <= 0) return;
    const min = width < 520 ? 140 : 178;
    const cols = Math.max(2, Math.floor((width + 14) / (min + 14)));
    for (const s of sections) {
      s.grid.style.setProperty('--cols', cols);
      for (const c of s.countries) c.block.style.setProperty('--span', Math.max(1, Math.min(cols, c.shown ?? c.records.length)));
    }
  }

  // one card of a grid is in the tab order; arrows move from there
  function rove(records, wanted, otherwise) {
    const visible = records.filter((r) => r.visible);
    const at = visible.find((r) => String(r.id) === String(wanted)) ?? visible.find((r) => r.id === otherwise) ?? visible[0];
    for (const r of records) {
      r.go.tabIndex = r === at ? 0 : -1;
      if (r.fav) r.fav.tabIndex = r === at ? 0 : -1;
    }
  }
  placeScroll.addEventListener('focusin', (e) => {
    const key = e.target.closest?.('.chs-go')?.dataset.id;
    if (key != null) { state.cursor = key; rove(placeRecords, key, state.place); }
  });

  function refreshPlaces() {
    for (const rec of placeRecords) {
      const p = rec.place, here = p.id === state.place, fav = favourites.has(p.id);
      rec.card.toggleAttribute('data-current', here);
      if (here) rec.go.setAttribute('aria-current', 'location'); else rec.go.removeAttribute('aria-current');
      rec.fav.setAttribute('aria-pressed', String(fav));
      rec.fav.setAttribute('aria-label', `${fav ? 'Bỏ yêu thích' : 'Yêu thích'}: ${p.name}`);
      const min = minutesFor(p);
      const km = kmOf(p), label = kindLabel(p.kind, kindLabels);
      const route = [km ? `${number(km)} km` : null, min ? duration(min) : null].filter(Boolean).join(' · ');
      rec.meta.replaceChildren(...(label ? [el('span', null, label)] : []), ...(route ? [el('span', { class: 'chs-route' }, route)] : []));
    }
  }

  function toggleFavourite(pid) {
    if (favourites.has(pid)) favourites.delete(pid); else favourites.add(pid);
    saveFavourites(favourites);
    refreshPlaces();
    filterPlaces();
  }

  function pickPlace(pid, source) {
    state.place = pid;
    const touring = state.tour;
    state.tour = false;
    refreshPlaces();
    close();
    if (touring) onTour?.(false, []);
    onPlace?.(pid, { source });
  }

  function randomPlace() {
    let pool = placeRecords.filter((r) => r.visible && r.id !== state.place);
    if (!pool.length) pool = placeRecords.filter((r) => r.id !== state.place);
    if (pool.length) pickPlace(pool[Math.floor(Math.random() * pool.length)].id, 'random');
  }

  function toggleTour() {
    if (state.tour) {
      state.tour = false;
      refreshFoot();
      onTour?.(false, []);
      return;
    }
    const only = state.favOnly && favourites.size > 1 ? favourites : null;
    state.tour = true;
    refreshFoot();
    close();
    onTour?.(true, tourOrder(places, state.place, only));
  }

  /* ----- vehicles ----- */
  const vehicleRecords = [];
  const categories = [...new Set(vehicles.map((v) => v.category))];
  const vehicleSections = [];
  const catChips = el('div', { class: 'chs-chips chs-cats', role: 'group', 'aria-label': 'Loại xe' });
  const vehicleScroll = el('div', { class: 'chs-scroll' });
  const catButtons = [];
  for (const cat of [null, ...categories]) {
    const button = el('button', { type: 'button', class: 'chs-chip', onclick: () => { state.category = cat; filterVehicles(); vehicleScroll.scrollTop = 0; } },
      el('span', { class: 'chs-label' }, cat ?? 'Tất cả'), el('span', { class: 'chs-count' }, String(vehicles.filter((v) => !cat || v.category === cat).length)));
    catChips.append(button);
    catButtons.push({ cat, button });
  }
  for (const cat of categories) {
    const grid = el('div', { class: 'chs-vgrid' });
    const section = el('section', { class: 'chs-cont' }, el('h3', null, cat), grid);
    for (const v of vehicles.filter((x) => x.category === cat)) {
      const picture = el('span', { class: 'chs-vthumb', html: v.thumb ? '' : shapeOf(v) }, v.thumb ? el('img', { src: v.thumb, alt: '' }) : null);
      const dots = el('span', { class: 'chs-dots', 'aria-hidden': 'true' },
        ...colorsOf(v).slice(0, 6).map((c) => { const d = el('i'); d.style.background = c.hex; return d; }));
      const go = el('button', {
        type: 'button', class: 'chs-veh', tabindex: '-1', 'data-id': String(v.id),
        onclick: () => look(v.id), ondblclick: () => drive(),
      }, picture, el('span', { class: 'chs-badge' }, 'Đang lái'), el('span', { class: 'chs-name' }, v.name), dots);
      grid.append(go);
      vehicleRecords.push({ id: v.id, v, go, picture, visible: true, cat, seen: !('IntersectionObserver' in window), shotColor: null });
    }
    vehicleScroll.append(section);
    vehicleSections.push({ cat, section });
  }
  const tiles = 'IntersectionObserver' in window
    ? new IntersectionObserver((list) => {
      for (const e of list) {
        if (!e.isIntersecting) continue;
        tiles.unobserve(e.target);
        vehicleRecords.find((r) => r.go === e.target).seen = true;
      }
      nextShot();
    }, { root: vehicleScroll, rootMargin: '80px' })
    : null;
  for (const r of vehicleRecords) tiles?.observe(r.go);
  vehicleScroll.addEventListener('focusin', (e) => {
    const key = e.target.closest?.('.chs-veh')?.dataset.id;
    if (key != null) rove(vehicleRecords, key, state.vehicle);
  });

  const stageCanvas = el('canvas', { 'aria-hidden': 'true' });
  const stageNote = el('div', { class: 'chs-nostage', hidden: true });
  const stage = el('div', {
    class: 'chs-stage', tabindex: '0', role: 'img', 'aria-label': 'Xem xe 3D. Phím trái phải để xoay.',
  }, stageCanvas, stageNote, el('div', { class: 'chs-hint' }, el('span', { class: 'chs-mini', html: ICON.turn }), 'Kéo để xoay'));
  const vName = el('h3', null), vMeta = el('p', { class: 'chs-vmeta' }), vNote = el('p', { class: 'chs-vnote' });
  const swatches = el('div', { class: 'chs-swatches', role: 'radiogroup', 'aria-label': 'Màu xe' });
  const colorLabel = el('span', { class: 'chs-colorname' });
  const driveButton = el('button', { type: 'button', class: 'chs-btn chs-primary chs-drive', onclick: () => drive() });
  panes.vehicles?.append(
    el('div', { class: 'chs-vlist' }, catChips, vehicleScroll),
    el('div', { class: 'chs-side chs-show' }, stage,
      el('div', { class: 'chs-info' },
        el('div', { class: 'chs-idline' }, vName, vMeta),
        el('div', { class: 'chs-colors' }, swatches, colorLabel),
        vNote, driveButton)));

  function filterVehicles() {
    for (const r of vehicleRecords) {
      r.visible = !state.category || r.cat === state.category;
      r.go.hidden = !r.visible;
    }
    // (tiles that appear now are reported by the observer)
    for (const s of vehicleSections) s.section.hidden = !!state.category && s.cat !== state.category;
    for (const b of catButtons) b.button.setAttribute('aria-pressed', String(b.cat === state.category));
    rove(vehicleRecords, state.pick, state.vehicle);
  }

  function refreshVehicle() {
    const v = vehicleById.get(state.pick) ?? vehicleById.get(state.vehicle);
    if (!v) return;
    const color = colorFor(v);
    for (const r of vehicleRecords) {
      r.go.toggleAttribute('data-current', r.id === state.vehicle);
      r.go.setAttribute('aria-pressed', String(r.id === v.id));
    }
    vName.textContent = v.name;
    vMeta.textContent = [v.category, v.speed ? `khoảng ${number(v.speed, 0)} km/h` : null, v.seats ? `${v.seats} chỗ` : null].filter(Boolean).join(' · ');
    vNote.textContent = v.note ?? '';
    vNote.hidden = !v.note;
    const list = colorsOf(v);
    if (swatches.dataset.id !== String(v.id)) {
      swatches.dataset.id = String(v.id);
      swatches.replaceChildren(...list.map((c) => {
        const b = el('button', { type: 'button', role: 'radio', class: 'chs-swatch', 'aria-label': c.name, title: c.name, 'data-hex': c.hex, onclick: () => paint(c.hex) });
        b.style.setProperty('--paint', c.hex);
        return b;
      }));
    }
    for (const b of swatches.children) {
      const on = b.dataset.hex === color;
      b.setAttribute('aria-checked', String(on));
      b.tabIndex = on ? 0 : -1;
    }
    colorLabel.textContent = list.find((c) => c.hex === color)?.name ?? '';
    const driving = v.id === state.vehicle && color === drivenColor();
    driveButton.textContent = driving ? 'Đang lái chiếc này' : 'Lái xe này';
    driveButton.toggleAttribute('data-same', driving);
  }

  function look(vid) {
    state.pick = vid;
    refreshVehicle();
    showOnStage();
  }

  function paint(hex) {
    chosenColor.set(state.pick ?? state.vehicle, hex);
    refreshVehicle();
    showOnStage();
  }

  function drive() {
    const v = vehicleById.get(state.pick ?? state.vehicle);
    if (!v) return;
    const color = colorFor(v);
    const changed = v.id !== state.vehicle || color !== drivenColor();
    state.vehicle = v.id;
    state.color = color;
    refreshPlaces(); // route times follow the vehicle
    refreshVehicle();
    close();
    if (changed) onVehicle?.(v.id, color);
  }

  function randomVehicle() {
    const pool = vehicleRecords.filter((r) => r.visible && r.id !== state.pick);
    if (!pool.length) return;
    const r = pool[Math.floor(Math.random() * pool.length)];
    const colors = colorsOf(r.v);
    chosenColor.set(r.id, colors[Math.floor(Math.random() * colors.length)].hex);
    look(r.id);
    rove(vehicleRecords, r.id, state.vehicle);
    r.go.scrollIntoView({ block: 'nearest' });
  }

  /* ----- sideways chip rows ----- */
  const chipRows = [contChips, catChips];
  function edge(row) {
    row.toggleAttribute('data-more', row.scrollWidth - row.clientWidth - row.scrollLeft > 4);
  }
  for (const row of chipRows) {
    row.addEventListener('scroll', () => edge(row), { passive: true });
    row.addEventListener('wheel', (e) => {
      if (row.scrollWidth <= row.clientWidth || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      row.scrollLeft += e.deltaY;
      e.preventDefault();
    }, { passive: false });
  }

  /* ----- 3D turntable ----- */
  let view = null, viewFailed = false, frame = 0, last = 0, yaw = -0.72, spin = 0.32, touched = -1e9, drag = null, dirty = true, shotTimer = 0;
  const stageActive = () => state.open && state.tab === 'vehicles';

  function ensureView() {
    if (view || viewFailed) return;
    try {
      if (!preview) throw new Error('no preview');
      view = preview(stageCanvas);
    } catch (e) {
      if (preview) console.warn('vehicle preview unavailable', e);
      viewFailed = true;
      stage.classList.add('flat');
      stageNote.hidden = false;
    }
  }
  function sizeStage() {
    const w = stage.clientWidth, h = stage.clientHeight;
    if (view && w && h) { view.resize?.(w, h, Math.min(devicePixelRatio || 1, 2)); dirty = true; }
  }
  function showOnStage() {
    const v = vehicleById.get(state.pick ?? state.vehicle);
    if (!v) return;
    if (viewFailed) { stageNote.innerHTML = shapeOf(v); return; }
    if (!view) return;
    try { view.show(v.id, colorFor(v)); } catch (e) { console.warn('vehicle preview failed', e); }
    dirty = true;
  }
  function tick(now) {
    frame = requestAnimationFrame(tick);
    const dt = Math.min(0.05, (now - last) / 1000 || 0);
    last = now;
    if (!drag) {
      const idle = now - touched > 2500 && !reduced.matches;
      spin += ((idle ? 0.32 : 0) - spin) * Math.min(1, dt * (idle ? 1.2 : 3.5));
      if (Math.abs(spin) > 0.002) { yaw += spin * dt; dirty = true; }
    }
    if (dirty && view) { dirty = false; view.render(yaw, dt); }
  }
  // Small rendered pictures for the tiles that have been on screen, one at a time.
  // Building a model can take a while, so the next waits several times that long.
  const shotColorOf = (rec) => (rec.id === state.vehicle ? drivenColor() : colorsOf(rec.v)[0].hex);
  let shotCost = 0;
  function nextShot() {
    clearTimeout(shotTimer);
    if (!stageActive() || !view?.snapshot) return;
    const rec = vehicleRecords.find((r) => r.seen && r.visible && !r.v.thumb && r.shotColor !== shotColorOf(r));
    if (!rec) return;
    shotTimer = setTimeout(() => {
      if (!stageActive() || drag || performance.now() - touched < 400) { nextShot(); return; }
      const color = shotColorOf(rec), start = performance.now();
      let url = '';
      try { url = view.snapshot(rec.id, color, 264, 165); } catch (e) { console.warn('vehicle picture failed', rec.id, e); }
      if (url === null) return; // the stage has no size yet; a later call retries
      shotCost = performance.now() - start;
      rec.shotColor = color;
      if (url) rec.picture.replaceChildren(el('img', { src: url, alt: '' }));
      dirty = true;
      nextShot();
    }, Math.min(600, 80 + shotCost * 3));
  }
  function startStage() {
    ensureView();
    sizeStage();
    showOnStage();
    if (!frame && view) { last = performance.now(); frame = requestAnimationFrame(tick); }
    nextShot();
  }
  function stopStage() {
    cancelAnimationFrame(frame);
    clearTimeout(shotTimer);
    shotCost = 0;
    frame = 0;
    drag = null;
  }
  stage.addEventListener('pointerdown', (e) => {
    if (e.button) return;
    drag = { x: e.clientX, t: performance.now(), id: e.pointerId };
    spin = 0;
    stage.setPointerCapture?.(e.pointerId);
  });
  stage.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const now = performance.now(), d = (e.clientX - drag.x) * 0.011;
    yaw += d;
    spin = d / Math.max(0.016, (now - drag.t) / 1000);
    drag.x = e.clientX;
    drag.t = now;
    dirty = true;
  });
  const release = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    if (performance.now() - drag.t > 80) spin = 0;
    spin = Math.max(-5, Math.min(5, spin));
    drag = null;
    touched = performance.now();
  };
  stage.addEventListener('pointerup', release);
  stage.addEventListener('pointercancel', release);

  /* ----- sky settings ----- */
  function refreshSettings() {
    if (!panes.sky) return;
    panes.sky.replaceChildren(el('div', { class: 'chs-scroll' }, ...(settings ?? []).map((s) =>
      el('section', { class: 'chs-cont' }, el('h3', null, s.label),
        el('div', { class: 'chs-chips chs-wrap', role: 'group', 'aria-label': s.label }, ...s.options.map((o) =>
          el('button', {
            type: 'button', class: 'chs-chip', 'aria-pressed': String(o.value === s.value), 'data-key': `${s.id}:${o.value}`,
            onclick: (e) => {
              s.value = o.value;
              for (const b of e.currentTarget.parentNode.children) b.setAttribute('aria-pressed', String(b === e.currentTarget));
              onSetting?.(s.id, o.value);
            },
          }, o.label)))))));
  }

  /* ----- footer ----- */
  const now = el('div', { class: 'chs-now' });
  const footButton = (cls, icon, label, onclick) =>
    el('button', { type: 'button', class: `chs-btn ${cls}`, onclick }, el('span', { class: 'chs-mini', html: icon }), el('span', null, label));
  const randomPlaceButton = footButton('chs-random', ICON.dice, 'Ngẫu nhiên', randomPlace);
  const randomVehicleButton = footButton('chs-random', ICON.dice, 'Xe ngẫu nhiên', randomVehicle);
  const tourButton = footButton('chs-tour', ICON.globe, 'Vòng quanh thế giới', toggleTour);
  const doneButton = el('button', { type: 'button', class: 'chs-btn chs-done', onclick: () => close() }, 'Xong');
  foot.append(now, randomPlaceButton, randomVehicleButton, tourButton, doneButton);

  function refreshFoot() {
    const p = placeById.get(state.place), v = vehicleById.get(state.vehicle);
    const dot = el('i', { class: 'chs-dot' });
    dot.style.background = v ? drivenColor() : 'transparent';
    now.replaceChildren(
      el('span', { class: 'chs-now-label' }, state.tour ? 'Đang du lịch vòng quanh' : 'Đang đi'),
      el('span', { class: 'chs-now-value' }, flagNode(p?.flag), el('b', null, p ? `${p.name}, ${p.country}` : ''), v ? dot : null, v?.name ?? ''));
    randomPlaceButton.hidden = tourButton.hidden = state.tab !== 'places';
    randomVehicleButton.hidden = state.tab !== 'vehicles';
    doneButton.hidden = state.tab === 'vehicles';
    foot.dataset.tab = state.tab;
    const onlyFav = state.favOnly && favourites.size > 1;
    tourButton.firstChild.innerHTML = state.tour ? ICON.stop : ICON.globe;
    tourButton.lastChild.textContent = state.tour ? 'Dừng vòng quanh' : onlyFav ? 'Vòng quanh điểm yêu thích' : 'Vòng quanh thế giới';
    tourButton.setAttribute('aria-pressed', String(state.tour));
  }

  /* ----- open, close, keys ----- */
  let hideTimer = 0, returnFocus = null;
  function show(key) {
    if (!panes[key]) key = 'places';
    state.tab = key;
    for (const k of Object.keys(panes)) {
      panes[k].hidden = k !== key;
      tabs[k].setAttribute('aria-selected', String(k === key));
      tabs[k].tabIndex = k === key ? 0 : -1;
    }
    root.dataset.tab = key;
    refreshFoot();
    if (key === 'places') { stopStage(); layout(); }
    else if (key === 'vehicles') {
      state.pick ??= state.vehicle;
      refreshVehicle();
      filterVehicles();
      startStage();
    } else stopStage();
    chipRows.forEach(edge);
  }

  function focusStart() {
    if (coarse.matches) { panel.focus({ preventScroll: true }); return; } // no keyboard popping up on phones
    if (state.tab === 'places') search.focus({ preventScroll: true });
    else if (state.tab === 'vehicles') vehicleRecords.find((r) => r.go.tabIndex === 0)?.go.focus({ preventScroll: true });
    else tabs[state.tab].focus({ preventScroll: true });
  }

  function reveal() {
    const rec = state.tab === 'places' ? placeRecords.find((r) => r.id === state.place && r.visible)
      : state.tab === 'vehicles' ? vehicleRecords.find((r) => r.id === state.vehicle && r.visible) : null;
    if (!rec) return;
    bringIntoView(rec.card ?? rec.go, state.tab === 'places' ? placeScroll : vehicleScroll);
  }

  // scrolls a card (with its country heading, when both fit) below the sticky continent heading
  function bringIntoView(node, box) {
    const a = node.getBoundingClientRect(), b = box.getBoundingClientRect();
    if (a.top >= b.top + 70 && a.bottom <= b.bottom) return;
    const heading = node.closest('.chs-country') ?? node;
    const from = a.bottom - heading.getBoundingClientRect().top <= b.height - 50 ? heading : node;
    box.scrollTop += from.getBoundingClientRect().top - b.top - 50;
  }

  function open(tab = state.tab) {
    clearTimeout(hideTimer);
    const was = state.open;
    if (!was) {
      returnFocus = document.activeElement;
      state.open = true;
      state.pick = state.vehicle;
      state.cursor = null;
      search.value = state.query = '';
      root.hidden = false;
      root.inert = false;
      addEventListener('keydown', onKey, true);
      paintSoon();
      void root.offsetWidth; // start the fade from the hidden state
      root.classList.add('is-open');
    }
    refreshPlaces();
    show(tab);
    filterPlaces();
    reveal();
    focusStart();
    if (!was) onOpen?.(state.tab);
  }

  function close() {
    if (!state.open) return;
    state.open = false;
    stopStage();
    cancelAnimationFrame(painting);
    painting = 0;
    removeEventListener('keydown', onKey, true);
    root.classList.remove('is-open');
    root.inert = true; // clicks fall through to the drive while the panel fades out
    hideTimer = setTimeout(() => { root.hidden = true; }, reduced.matches ? 0 : 240);
    if (root.contains(document.activeElement)) document.activeElement.blur();
    if (returnFocus?.isConnected && returnFocus !== document.body && returnFocus.getClientRects().length) returnFocus.focus({ preventScroll: true });
    onClose?.();
  }

  // nearest card in the arrow's direction
  function neighbour(nodes, from, key) {
    const a = from.getBoundingClientRect();
    const horizontal = key === 'ArrowLeft' || key === 'ArrowRight';
    const sign = key === 'ArrowRight' || key === 'ArrowDown' ? 1 : -1;
    let best = null, score = Infinity;
    for (const node of nodes) {
      if (node === from) continue;
      const b = node.getBoundingClientRect();
      const dx = b.left - a.left, dy = b.top - a.top;
      if (horizontal) {
        if (Math.abs(dy) > a.height * 0.5 || dx * sign <= 4) continue;
        if (dx * sign < score) { best = node; score = dx * sign; }
      } else {
        if (dy * sign <= a.height * 0.5) continue;
        const s = dy * sign * 4 + Math.abs(dx);
        if (s < score) { best = node; score = s; }
      }
    }
    if (!best && horizontal) {
      // end of a row: continue on the next one
      const sorted = [...nodes].sort((p, q) => {
        const m = p.getBoundingClientRect(), n = q.getBoundingClientRect();
        return Math.abs(m.top - n.top) > a.height * 0.5 ? m.top - n.top : m.left - n.left;
      });
      best = sorted[sorted.indexOf(from) + sign] ?? null;
    }
    return best;
  }

  function onKey(e) {
    e.stopPropagation(); // the game's one-letter shortcuts stay quiet meanwhile
    if (e.isComposing || e.keyCode === 229) return;
    const target = e.target, typing = target === search, key = e.key;
    if (key === 'Escape') {
      e.preventDefault();
      if (state.tab === 'places' && state.query) { resetSearch(); search.focus(); } else close();
      return;
    }
    if (key === 'Tab') {
      const list = [...panel.querySelectorAll('button, input, [tabindex="0"]')]
        .filter((n) => n.tabIndex >= 0 && !n.disabled && n.getClientRects().length);
      const first = list[0], end = list[list.length - 1];
      if (!root.contains(target) || (e.shiftKey ? target === first : target === end) || target === panel) {
        e.preventDefault();
        (e.shiftKey ? end : first)?.focus();
      }
      return;
    }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const arrow = key.startsWith('Arrow');
    const card = target.closest?.('.chs-go, .chs-veh');
    const inCard = card ?? target.closest?.('.chs-card')?.querySelector('.chs-go');
    if (target.classList?.contains('chs-tab') && (key === 'ArrowLeft' || key === 'ArrowRight')) {
      const keys = Object.keys(tabs);
      const next = keys[(keys.indexOf(state.tab) + (key === 'ArrowRight' ? 1 : keys.length - 1)) % keys.length];
      show(next);
      tabs[next].focus();
      e.preventDefault();
    } else if (target === stage && (key === 'ArrowLeft' || key === 'ArrowRight')) {
      yaw += key === 'ArrowRight' ? 0.26 : -0.26;
      spin = 0;
      touched = performance.now();
      dirty = true;
      e.preventDefault();
    } else if (target.classList?.contains('chs-swatch') && arrow) {
      const list = [...swatches.children];
      const next = list[(list.indexOf(target) + (key === 'ArrowRight' || key === 'ArrowDown' ? 1 : list.length - 1)) % list.length];
      paint(next.dataset.hex);
      next.focus();
      e.preventDefault();
    } else if (arrow && inCard) {
      const records = state.tab === 'places' ? placeRecords : vehicleRecords;
      const nodes = records.filter((r) => r.visible).map((r) => r.go);
      const next = neighbour(nodes, inCard, key);
      if (next) { next.focus(); next.scrollIntoView({ block: 'nearest' }); }
      else if (key === 'ArrowUp' && state.tab === 'places') search.focus();
      e.preventDefault();
    } else if (typing && key === 'ArrowDown') {
      (best?.visible ? best : placeRecords.find((r) => r.visible))?.go.focus();
      e.preventDefault();
    } else if (typing && key === 'Enter') {
      e.preventDefault();
      if (state.query.trim() && best?.visible) pickPlace(best.id, 'card');
    } else if (!typing && key === '/' && state.tab === 'places') {
      search.focus();
      e.preventDefault();
    } else if (!typing && (key === 'f' || key === 'F') && inCard && state.tab === 'places') {
      const rec = cards.get(inCard.dataset.id);
      toggleFavourite(rec.id);
      if (rec.visible) rec.go.focus(); else placeRecords.find((r) => r.visible)?.go.focus();
      e.preventDefault();
    } else if (!typing && (key === 'b' || key === 'B')) {
      close();
      e.preventDefault();
    } else if (key === 'Enter' && card?.classList.contains('chs-veh') && String(state.pick) === card.dataset.id) {
      e.preventDefault(); // second Enter on the shown vehicle drives it
      drive();
    }
  }

  const resized = 'ResizeObserver' in window ? new ResizeObserver(() => {
    if (!state.open) return;
    chipRows.forEach(edge);
    if (state.tab === 'places') layout();
    if (state.tab === 'vehicles') { sizeStage(); if (view) view.render(yaw, 0); }
  }) : null;
  resized?.observe(placeScroll);
  resized?.observe(stage);

  refreshSettings();
  refreshPlaces();
  filterPlaces();
  container.append(root);
  root.inert = true;

  return {
    element: root,
    get isOpen() { return state.open; },
    get current() { return { place: state.place, vehicle: state.vehicle, color: drivenColor(), tour: state.tour }; },
    get favourites() { return [...favourites]; },
    open,
    close,
    toggle(tab) { if (state.open && (!tab || tab === state.tab)) close(); else open(tab); },
    // keep the screens in step when the game changes something itself (world tour, keys)
    set(next) {
      if (next.place !== undefined) state.place = next.place;
      if (next.vehicle !== undefined) { state.vehicle = next.vehicle; state.color = next.color; state.pick = next.vehicle; }
      else if (next.color !== undefined) state.color = next.color;
      if (next.tour !== undefined) state.tour = !!next.tour;
      if (next.settings !== undefined) { settings = next.settings; refreshSettings(); }
      refreshPlaces();
      refreshFoot();
      if (state.open && state.tab === 'vehicles') { refreshVehicle(); showOnStage(); }
    },
    destroy() {
      close();
      clearTimeout(hideTimer);
      lazy?.disconnect();
      tiles?.disconnect();
      resized?.disconnect();
      view?.dispose?.();
      root.remove();
    },
  };
}

/* ---------- studio turntable ----------
   build(id, color) returns an Object3D, or { group, dispose? }, standing on
   y = 0. Geometry and materials stay owned by the builder (they may be shared
   with the game): nothing of a vehicle is freed here except through dispose. */
export function turntablePreview(build, { exposure = 1.0 } = {}) {
  return (canvas) => {
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = exposure;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.setClearColor(0x000000, 0);

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    const room = new RoomEnvironment();
    const env = pmrem.fromScene(room, 0.04);
    scene.environment = env.texture;
    scene.environmentIntensity = 0.85;
    room.dispose?.();

    const key = new THREE.DirectionalLight('#fff1dc', 1.7);
    key.position.set(4, 9, 6);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.bias = -0.0005;
    key.shadow.normalBias = 0.03;
    key.shadow.radius = 4;
    const rim = new THREE.DirectionalLight('#a9c4ff', 1.1);
    rim.position.set(-6, 4, -5);
    scene.add(key, rim);

    const disc = (stops) => {
      const c = el('canvas', { width: 256, height: 256 }), g = c.getContext('2d');
      const gr = g.createRadialGradient(128, 128, 0, 128, 128, 128);
      for (const [at, color] of stops) gr.addColorStop(at, color);
      g.fillStyle = gr;
      g.fillRect(0, 0, 256, 256);
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      return t;
    };
    const flat = (mesh, y) => { mesh.rotation.x = -Math.PI / 2; mesh.position.y = y; return mesh; };
    const plane = new THREE.PlaneGeometry(1, 1);
    const floorTex = disc([[0, 'rgba(190,198,235,.20)'], [0.55, 'rgba(160,168,210,.11)'], [0.9, 'rgba(160,168,210,.03)'], [1, 'rgba(160,168,210,0)']]);
    const floor = flat(new THREE.Mesh(plane, new THREE.MeshBasicMaterial({ map: floorTex, transparent: true, depthWrite: false, toneMapped: false })), -0.004);
    const softTex = disc([[0, 'rgba(0,0,0,.30)'], [0.45, 'rgba(0,0,0,.17)'], [1, 'rgba(0,0,0,0)']]);
    const soft = flat(new THREE.Mesh(plane, new THREE.MeshBasicMaterial({ map: softTex, transparent: true, depthWrite: false })), 0.002);
    const catcher = flat(new THREE.Mesh(plane, new THREE.ShadowMaterial({ opacity: 0.34, depthWrite: false })), 0.004);
    catcher.receiveShadow = true;
    const pivot = new THREE.Group();
    scene.add(floor, soft, catcher, pivot);

    const camera = new THREE.PerspectiveCamera(26, 1.6, 0.1, 400);
    const models = new Map();
    const picture = el('canvas');
    let current = null, last = { w: 0, h: 0, dpr: 1 }, angle = 0;

    function model(id, color) {
      const k = `${id}|${color}`;
      if (models.has(k)) { // most recently used goes last
        const hit = models.get(k);
        models.delete(k);
        models.set(k, hit);
      } else {
        const made = build(id, color);
        const object = made?.isObject3D ? made : made.group;
        object.traverse((o) => {
          if (o.isLight) o.visible = false;
          if (o.isMesh && !o.material?.transparent) o.castShadow = true;
        });
        object.updateMatrixWorld(true);
        const box = new THREE.Box3().setFromObject(object);
        const size = box.getSize(new THREE.Vector3()), center = box.getCenter(new THREE.Vector3());
        const holder = new THREE.Group();
        holder.add(object);
        holder.position.set(-center.x, 0, -center.z);
        models.set(k, { holder, size, dispose: made.dispose });
        for (const [old, entry] of models) {
          if (models.size <= 48) break;
          if (entry === current) continue;
          models.delete(old);
          entry.dispose?.();
        }
      }
      return models.get(k);
    }

    // frame the model so it fits at every angle of the turn
    function fit() {
      if (!current) return;
      const { size } = current;
      const radius = Math.hypot(size.x, size.z) / 2 || 1;
      const tanV = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)), tanH = tanV * camera.aspect;
      const elev = THREE.MathUtils.degToRad(13);
      const wide = (radius * 0.94) / tanH, tall = (size.y / 2 + radius * Math.sin(elev)) * 1.12 / tanV;
      const distance = Math.max(wide, tall) + radius * 0.56;
      const mid = size.y * 0.46;
      camera.position.set(0, mid + Math.sin(elev) * distance, Math.cos(elev) * distance);
      camera.lookAt(0, mid, 0);
      floor.scale.setScalar(radius * 3.3);
      catcher.scale.setScalar(radius * 4);
      const s = key.shadow.camera, reach = radius * 1.5;
      s.left = s.bottom = -reach;
      s.right = s.top = reach;
      s.near = 1;
      s.far = 40 + radius * 4;
      key.position.set(4, 9, 6).normalize().multiplyScalar(radius * 3 + size.y + 6);
      s.updateProjectionMatrix();
    }

    function render(yaw) {
      angle = yaw;
      pivot.rotation.y = yaw;
      if (current) {
        soft.scale.set(current.size.x * 1.7, current.size.z * 1.35, 1);
        soft.rotation.z = yaw;
      }
      renderer.render(scene, camera);
    }

    function resize(w, h, dpr) {
      last = { w, h, dpr };
      renderer.setPixelRatio(dpr);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      fit();
    }

    function show(id, color) {
      current = model(id, color);
      pivot.clear();
      pivot.add(current.holder);
      fit();
    }

    return {
      show,
      render,
      resize,
      // Renders a small picture in a corner of the stage (no reallocation), copies
      // it out, then redraws the stage before the browser paints. null = no size yet.
      snapshot(id, color, w, h) {
        if (!last.w) return null;
        const keep = current, yaw = angle;
        const full = renderer.getDrawingBufferSize(new THREE.Vector2());
        const k = Math.min(1, full.x / w, full.y / h), tw = Math.floor(w * k), th = Math.floor(h * k);
        picture.width = w;
        picture.height = h;
        show(id, color);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        fit();
        renderer.setViewport(0, 0, tw / last.dpr, th / last.dpr);
        renderer.setScissor(0, 0, tw / last.dpr, th / last.dpr);
        renderer.setScissorTest(true);
        render(-0.72);
        picture.getContext('2d').drawImage(canvas, 0, full.y - th, tw, th, 0, 0, w, h);
        renderer.setScissorTest(false);
        renderer.setViewport(0, 0, last.w, last.h);
        camera.aspect = last.w / last.h;
        camera.updateProjectionMatrix();
        current = keep;
        pivot.clear();
        if (keep) pivot.add(keep.holder);
        fit();
        render(yaw);
        return picture.toDataURL('image/png');
      },
      dispose() {
        for (const entry of models.values()) entry.dispose?.();
        models.clear();
        pivot.clear();
        for (const m of [floor, soft, catcher]) m.material.dispose();
        plane.dispose();
        floorTex.dispose();
        softTex.dispose();
        env.dispose();
        pmrem.dispose();
        renderer.dispose();
        renderer.forceContextLoss();
      },
    };
  };
}
