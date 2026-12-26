// Paints the sign atlases inside headless Chromium (driven by tools/make-signs.mjs).
// window.bake(fonts) -> { pages: { region: { color, emis, cells } }, neon, missing }
import * as C from '../src/signs-content.js';
import { traceNeon } from './signs-neon.js';
import { placeCells } from './signs-places.js';
import { COUNTRIES } from '../src/signs-places-content.js';

const REGIONS = ['usa', 'europe', 'japan', 'iceland'];
const SIZE = 2048, MAXH = 3072, PAD = 4; // sheets are SIZE wide and only as tall as needed

/* ================================ small helpers ================================ */
function cv(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return [c, c.getContext('2d', { willReadFrequently: true })];
}
const hashStr = (s) => { let h = 2166136261; for (const ch of s) h = Math.imul(h ^ ch.codePointAt(0), 16777619); return h >>> 0; };
function rng(seed) {
  let a = typeof seed === 'string' ? hashStr(seed) : seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rgbOf = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const mix = (a, b, t) => {
  const x = rgbOf(a), y = rgbOf(b);
  return `#${x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('')}`;
};
const rgba = (hex, a) => `rgba(${rgbOf(hex).join(',')},${a})`;
const lum = (hex) => { const [r, g, b] = rgbOf(hex); return 0.299 * r + 0.587 * g + 0.114 * b; };
function linear(g, x0, y0, x1, y1, stops) {
  const gr = g.createLinearGradient(x0, y0, x1, y1);
  stops.forEach(([o, c]) => gr.addColorStop(o, c));
  return gr;
}
function radial(g, x, y, r0, r1, stops) {
  const gr = g.createRadialGradient(x, y, r0, x, y, r1);
  stops.forEach(([o, c]) => gr.addColorStop(o, c));
  return gr;
}
function rect(g, style, x, y, w, h) { g.fillStyle = style; g.fillRect(x, y, w, h); }
function disc(g, style, x, y, r) { g.fillStyle = style; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); }
function poly(g, style, pts) {
  g.fillStyle = style; g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath(); g.fill();
}
function line(g, style, lw, pts, cap = 'round') {
  g.strokeStyle = style; g.lineWidth = lw; g.lineCap = cap; g.lineJoin = 'round'; g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.stroke();
}
function noise(g, w, h, rnd, n, light, dark, size = 1.6) {
  for (let i = 0; i < n; i++) rect(g, rnd() < 0.5 ? light : dark, rnd() * w, rnd() * h, 0.5 + rnd() * size, 0.5 + rnd() * size);
}

/* ---------- text ---------- */
const used = {}; // font key -> Set of characters actually painted, for the coverage check
function note(font, text) {
  const set = (used[font] ||= new Set());
  for (const ch of text) if (ch.trim()) set.add(ch);
}
function setFont(g, font, size) { g.font = `${size}px f_${font}`; }
// Draws text centred on (x, y), shrunk to fit maxW. Returns the size used.
function text(g, str, x, y, font, size, color, { maxW = 1e9, spacing = 0, align = 'center', shadow, outline, gradient, base = 'middle' } = {}) {
  // Overpass gives the middle dot no width of its own, so it would sit against the next word
  if (font.startsWith('overpass')) str = str.replace(/· /g, '·  ');
  note(font, str);
  g.save();
  g.textAlign = 'left'; g.textBaseline = base === 'middle' ? 'alphabetic' : base;
  if (/[\u0590-\u08ff]/.test(str)) g.direction = 'rtl';
  if (/[\u0590-\u0e7f]/.test(str)) spacing = 0; // joined scripts must not be letter-spaced
  let s = size, m, width;
  for (;;) {
    setFont(g, font, s);
    g.letterSpacing = `${spacing * (s / size)}px`;
    m = g.measureText(str);
    width = m.width - spacing * (s / size);
    if (width <= maxW || s <= 6) break;
    s *= Math.max(0.8, Math.min(0.97, maxW / width));
  }
  const asc = m.actualBoundingBoxAscent, desc = m.actualBoundingBoxDescent;
  const px = align === 'center' ? x - width / 2 : align === 'right' ? x - width : x;
  const py = base === 'middle' ? y + (asc - desc) / 2 : y;
  if (outline) { g.strokeStyle = outline[0]; g.lineWidth = outline[1]; g.lineJoin = 'round'; g.strokeText(str, px, py); }
  if (shadow) { g.fillStyle = shadow[0]; g.fillText(str, px + shadow[1], py + shadow[2]); }
  g.fillStyle = gradient ? linear(g, 0, py - asc, 0, py + desc, gradient) : color;
  g.fillText(str, px, py);
  g.restore();
  return { size: s, width, top: py - asc, bottom: py + desc };
}
const goldish = (hex) => { const [r, g, b] = rgbOf(hex); return r > 170 && g > 130 && b < 140; };
const gold = [[0, '#fff0bd'], [0.45, '#e8bd55'], [0.55, '#a87c28'], [1, '#e9c872']];

// Japanese (and stacked Latin) lettering set top to bottom.
const SMALL = 'ゃゅょっぁぃぅぇぉァィゥェォャュョッ';
function vertical(g, str, x, top, bottom, font, color, { maxSize = 80, gap = 1.02, shadow } = {}) {
  const chars = [...str].filter((c) => c !== ' ');
  const step = (bottom - top) / chars.length, size = Math.min(maxSize, step / gap);
  const start = (top + bottom) / 2 - (step * chars.length) / 2;
  chars.forEach((ch, i) => {
    g.save();
    g.translate(x, start + step * (i + 0.5));
    if (ch === 'ー' || ch === '-' || ch === '~' || ch === '〜') g.rotate(Math.PI / 2);
    const off = SMALL.includes(ch) ? size * 0.1 : 0;
    text(g, ch, off, -off, font, size, color, { shadow });
    g.restore();
  });
}

/* ---------- surfaces ---------- */
function woodPlanks(g, w, h, rnd, base = '#8a623c') {
  const n = h > 70 ? 3 : 2, ph = h / n;
  for (let i = 0; i < n; i++) {
    const tone = mix(base, rnd() < 0.5 ? '#000000' : '#ffffff', rnd() * 0.16);
    rect(g, tone, 0, i * ph, w, ph);
    for (let k = 0; k < w / 5; k++) {
      const y = i * ph + rnd() * ph, x = rnd() * w, len = 20 + rnd() * 120;
      g.strokeStyle = rnd() < 0.6 ? `rgba(40,20,8,${0.12 + rnd() * 0.22})` : `rgba(255,220,170,${0.06 + rnd() * 0.12})`;
      g.lineWidth = 0.5 + rnd() * 1.4;
      g.beginPath(); g.moveTo(x, y);
      g.bezierCurveTo(x + len * 0.3, y - 2 + rnd() * 4, x + len * 0.6, y - 3 + rnd() * 6, x + len, y + rnd() * 2 - 1);
      g.stroke();
    }
    if (rnd() < 0.5) { // knot
      const x = rnd() * w, y = i * ph + ph * (0.3 + rnd() * 0.4);
      for (let r = 7; r > 0; r -= 2) { g.strokeStyle = `rgba(35,18,8,${0.5 - r * 0.04})`; g.lineWidth = 1; g.beginPath(); g.ellipse(x, y, r * 1.9, r * 0.8, 0, 0, 7); g.stroke(); }
    }
    rect(g, 'rgba(20,10,4,.55)', 0, i * ph + ph - 1.5, w, 1.5);
    rect(g, 'rgba(255,230,190,.16)', 0, i * ph, w, 1);
  }
}
function paintedWood(g, w, h, rnd, color, worn = 0.25) {
  woodPlanks(g, w, h, rnd);
  g.globalAlpha = 0.93 - worn * 0.12;
  rect(g, color, 0, 0, w, h);
  g.globalAlpha = 1;
  // grain still reads through the paint
  for (let k = 0; k < w / 6; k++) rect(g, rnd() < 0.5 ? 'rgba(0,0,0,.10)' : 'rgba(255,255,255,.07)', rnd() * w, rnd() * h, 10 + rnd() * 60, 0.8);
  // flaked paint along the plank joints and edges
  for (let k = 0; k < worn * 90; k++) {
    const edge = rnd(), x = rnd() * w, y = edge < 0.35 ? rnd() * 5 : edge < 0.7 ? h - rnd() * 6 : (Math.round(rnd() * 3) * h) / 3 + rnd() * 3 - 1.5;
    g.fillStyle = rnd() < 0.5 ? '#9a7450' : '#c2a680';
    g.beginPath(); g.ellipse(x, y, 1 + rnd() * 5, 0.6 + rnd() * 2, rnd() - 0.5, 0, 7); g.fill();
  }
  rect(g, linear(g, 0, 0, 0, h, [[0, 'rgba(255,255,255,.08)'], [0.5, 'rgba(255,255,255,0)'], [1, 'rgba(0,0,0,.18)']]), 0, 0, w, h);
}
function screwHead(g, x, y, r, rnd) {
  disc(g, 'rgba(0,0,0,.35)', x + 0.8, y + 1, r + 0.6);
  disc(g, radial(g, x - r * 0.3, y - r * 0.3, 0, r * 1.3, [[0, '#f4f1ea'], [0.6, '#9b958a'], [1, '#55504a']]), x, y, r);
  const a = rnd() * 3.14;
  line(g, 'rgba(30,25,20,.8)', 1, [[x - Math.cos(a) * r * 0.7, y - Math.sin(a) * r * 0.7], [x + Math.cos(a) * r * 0.7, y + Math.sin(a) * r * 0.7]]);
}
function enamel(g, w, h, rnd, color, worn = 0.3) {
  rect(g, color, 0, 0, w, h);
  rect(g, linear(g, 0, 0, w * 0.6, h * 1.4, [[0, 'rgba(255,255,255,.14)'], [0.35, 'rgba(255,255,255,.02)'], [0.55, 'rgba(255,255,255,.09)'], [1, 'rgba(0,0,0,.16)']]), 0, 0, w, h);
  noise(g, w, h, rnd, (w * h) / 160, 'rgba(255,255,255,.07)', 'rgba(0,0,0,.08)');
  for (let k = 0; k < worn * 16; k++) { // chips down to the steel, ringed with rust
    const x = rnd() < 0.5 ? rnd() * w : rnd() < 0.5 ? rnd() * 12 : w - rnd() * 12;
    const y = x > 14 && x < w - 14 ? (rnd() < 0.5 ? rnd() * 9 : h - rnd() * 9) : rnd() * h;
    const r = 0.8 + rnd() * 3.4;
    disc(g, 'rgba(146,82,36,.55)', x, y, r + 1.6);
    disc(g, '#2a211c', x, y, r);
    if (rnd() < 0.5) line(g, `rgba(140,80,35,${0.18 + rnd() * 0.2})`, 1 + rnd() * 2, [[x, y], [x + rnd() * 2 - 1, y + 8 + rnd() * 26]]);
  }
}
function brushed(g, w, h, rnd, kind) {
  const [hi, mid, lo] = { black: ['#3a3c40', '#202225', '#121315'], brass: ['#e6c67e', '#b48e48', '#7d5f2a'], copper: ['#e0a27a', '#b06d47', '#764228'], steel: ['#dfe2e4', '#a9aeb2', '#70767c'] }[kind];
  rect(g, linear(g, 0, 0, 0, h, [[0, mid], [0.25, hi], [0.5, mid], [0.8, lo], [1, mid]]), 0, 0, w, h);
  for (let i = 0; i < (w * h) / 36; i++) rect(g, rnd() < 0.5 ? 'rgba(255,255,255,.10)' : 'rgba(0,0,0,.12)', rnd() * w - 30, rnd() * h, 8 + rnd() * 70, 0.6);
  for (let i = 0; i < 3; i++) { const x = rnd() * w; rect(g, linear(g, x, 0, x + 90, 0, [[0, 'rgba(255,255,255,0)'], [0.5, 'rgba(255,255,255,.10)'], [1, 'rgba(255,255,255,0)']]), x, 0, 90, h); }
  if (kind === 'copper') for (let i = 0; i < 18; i++) disc(g, 'rgba(70,150,125,.20)', rnd() * w, h - rnd() * 10, 2 + rnd() * 5);
}
function acrylic(g, w, h, rnd, color) {
  rect(g, color, 0, 0, w, h);
  rect(g, radial(g, w / 2, h / 2, 0, Math.max(w, h) * 0.65, [[0, 'rgba(255,255,255,.16)'], [0.7, 'rgba(255,255,255,0)'], [1, 'rgba(0,0,0,.14)']]), 0, 0, w, h);
  noise(g, w, h, rnd, (w * h) / 420, 'rgba(255,255,255,.08)', 'rgba(60,50,30,.10)');
  rect(g, linear(g, 0, h * 0.7, 0, h, [[0, 'rgba(90,75,50,0)'], [1, 'rgba(90,75,50,.14)']]), 0, h * 0.7, w, h * 0.3);
}
function stone(g, w, h, rnd, color) {
  rect(g, color, 0, 0, w, h);
  noise(g, w, h, rnd, (w * h) / 14, 'rgba(255,255,255,.16)', 'rgba(0,0,0,.20)', 2);
  noise(g, w, h, rnd, 90, 'rgba(255,255,255,.12)', 'rgba(70,55,40,.14)', 9);
}
function weatherDirt(g, w, h, rnd, amount = 0.5) {
  rect(g, linear(g, 0, h * 0.6, 0, h, [[0, 'rgba(50,40,28,0)'], [1, `rgba(50,40,28,${0.22 * amount})`]]), 0, h * 0.6, w, h * 0.4);
  for (let i = 0; i < w / 26; i++) {
    const x = rnd() * w, len = 6 + rnd() * h * 0.55;
    rect(g, linear(g, 0, 0, 0, len, [[0, `rgba(40,30,20,${0.17 * amount * rnd()})`], [1, 'rgba(40,30,20,0)']]), x, 0, 1 + rnd() * 3, len);
  }
  noise(g, w, h, rnd, (w * h) / 300, `rgba(255,255,255,${0.10 * amount})`, `rgba(20,15,10,${0.22 * amount})`);
}

/* ---------- icons: drawn centred on (x, y) inside radius r ---------- */
function icon(g, name, x, y, r, c, c2 = c) {
  g.save(); g.translate(x, y); g.scale(r / 50, r / 50);
  const L = (pts, lw = 6, col = c) => line(g, col, lw, pts);
  const curve = (col, lw, start, ...seg) => { g.strokeStyle = col; g.lineWidth = lw; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); g.moveTo(...start); for (const s of seg) g.bezierCurveTo(...s); g.stroke(); };
  const shape = (col, start, ...seg) => { g.fillStyle = col; g.beginPath(); g.moveTo(...start); for (const s of seg) (s.length === 6 ? g.bezierCurveTo(...s) : g.lineTo(...s)); g.closePath(); g.fill(); };
  switch (name) {
    case 'cup':
      shape(c, [-28, -8], [26, -8], [22, 18, 14, 30, 4, 30], [-6, 30], [-18, 30, -26, 18, -28, -8]);
      curve(c, 6, [26, -2], [44, -4, 44, 20, 20, 18]);
      L([[-36, 38], [34, 38]], 6);
      for (const dx of [-12, 2, 16]) curve(c2, 4, [dx, -18], [dx - 8, -26, dx + 8, -32, dx, -44]);
      break;
    case 'sun':
      disc(g, c2, 0, 0, 18);
      for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283; L([[Math.cos(a) * 26, Math.sin(a) * 26], [Math.cos(a) * (i % 2 ? 36 : 44), Math.sin(a) * (i % 2 ? 36 : 44)]], 5, c2); }
      break;
    case 'book':
      shape(c, [0, -20], [-12, -32, -30, -30, -42, -24], [-42, 26], [-30, 20, -12, 20, 0, 30]);
      shape(c, [0, -20], [12, -32, 30, -30, 42, -24], [42, 26], [30, 20, 12, 20, 0, 30]);
      for (const sx of [-1, 1]) for (const yy of [-14, -2, 10]) curve('rgba(0,0,0,.45)', 2.5, [sx * 8, yy], [sx * 18, yy - 6, sx * 28, yy - 6, sx * 35, yy - 3]);
      break;
    case 'wave':
      for (const [dy, col] of [[-10, c], [8, c2], [26, c]]) curve(col, 7, [-44, dy], [-30, dy - 16, -16, dy - 16, -2, dy], [12, dy + 14, 28, dy + 14, 44, dy - 4]);
      break;
    case 'palm':
      curve(c, 7, [6, 44], [0, 20, -2, 0, 4, -18]);
      for (const [ex, ey] of [[-40, -10], [-30, -34], [2, -44], [34, -34], [42, -8]]) shape(c2, [4, -18], [4 + ex * 0.3, -34 + ey * 0.3, ex * 0.9, ey - 6, ex, ey], [ex * 0.6, ey + 2, 6 + ex * 0.2, -12, 4, -18]);
      disc(g, c, -2, -14, 5); disc(g, c, 9, -12, 5);
      break;
    case 'scissors':
      for (const s of [-1, 1]) { L([[s * 24, -38], [s * -12, 22]], 6); g.strokeStyle = c; g.lineWidth = 6; g.beginPath(); g.arc(s * -20, 32, 11, 0, 7); g.stroke(); }
      disc(g, c2, 0, 3, 4);
      break;
    case 'disc':
      disc(g, c, 0, 0, 42);
      for (const rr of [34, 27, 21]) { g.strokeStyle = 'rgba(255,255,255,.22)'; g.lineWidth = 1.5; g.beginPath(); g.arc(0, 0, rr, 0, 7); g.stroke(); }
      disc(g, c2, 0, 0, 14); disc(g, '#eee', 0, 0, 3);
      break;
    case 'cross':
      rect(g, c2, -14, -42, 28, 84); rect(g, c2, -42, -14, 84, 28);
      break;
    case 'icecream':
      shape('#c98f4e', [-20, 2], [20, 2], [0, 46]);
      L([[-14, 10], [6, 34]], 2, 'rgba(90,50,20,.6)'); L([[14, 10], [-6, 34]], 2, 'rgba(90,50,20,.6)');
      disc(g, c, -11, -6, 16); disc(g, c2, 11, -6, 16); disc(g, mix('#fff2c8', '#ffffff', 0.2), 0, -24, 17); disc(g, '#c0272d', 3, -42, 6);
      break;
    case 'bubbles':
      for (const [bx, by, br] of [[-16, 10, 22], [18, -8, 16], [6, 28, 10], [-20, -26, 11], [26, 24, 7]]) { g.strokeStyle = c2; g.lineWidth = 4; g.beginPath(); g.arc(bx, by, br, 0, 7); g.stroke(); disc(g, c, bx - br * 0.35, by - br * 0.35, br * 0.18); }
      break;
    case 'wheat':
      L([[0, 46], [0, -18]], 4);
      for (let i = 0; i < 5; i++) for (const s of [-1, 1]) { g.save(); g.translate(s * 8, 14 - i * 12); g.rotate(s * 0.65); g.fillStyle = c; g.beginPath(); g.ellipse(0, 0, 5.5, 11, 0, 0, 7); g.fill(); g.restore(); }
      g.fillStyle = c; g.beginPath(); g.ellipse(0, -38, 5.5, 11, 0, 0, 7); g.fill();
      break;
    case 'flower':
      for (let i = 0; i < 6; i++) { g.save(); g.rotate((i / 6) * 6.283); g.fillStyle = c2; g.beginPath(); g.ellipse(0, -24, 11, 19, 0, 0, 7); g.fill(); g.restore(); }
      disc(g, '#e9b93c', 0, 0, 11);
      break;
    case 'glass':
      shape(c, [-20, -40], [20, -40], [22, -10, 10, 4, 0, 4], [-10, 4, -22, -10, -20, -40]);
      shape(c2, [-18, -24], [18, -24], [17, -8, 8, 1, 0, 1], [-8, 1, -17, -8, -18, -24]);
      L([[0, 4], [0, 36]], 5); L([[-18, 40], [18, 40]], 6);
      break;
    case 'grape':
      for (const [gx, gy] of [[-18, -12], [0, -12], [18, -12], [-9, 4], [9, 4], [0, 20], [-9, -27], [9, -27]]) { disc(g, c, gx, gy, 10); disc(g, 'rgba(255,255,255,.35)', gx - 3, gy - 3, 3); }
      L([[0, -34], [4, -46]], 4, c2); shape(c2, [4, -40], [14, -52, 30, -46, 32, -36], [22, -34, 10, -34, 4, -40]);
      break;
    case 'fish':
      shape(c, [-30, 0], [-14, -26, 22, -24, 40, 0], [22, 24, -14, 26, -30, 0]);
      shape(c, [-28, 0], [-46, -18], [-40, 0], [-46, 18]);
      disc(g, 'rgba(0,0,0,.6)', 24, -5, 4); curve('rgba(0,0,0,.35)', 3, [12, -15], [6, -5, 6, 5, 12, 15]);
      break;
    case 'pretzel':
      curve(c, 10, [-16, 30], [8, 6, 22, -10, 20, -24], [16, -40, -2, -30, 0, -6], [2, -30, -16, -40, -20, -24], [-22, -10, -8, 6, 16, 30]);
      for (const [sx, sy] of [[18, -26], [-18, -26], [8, 8], [-8, 8], [0, -8]]) disc(g, '#fff', sx, sy, 2);
      break;
    case 'mountain':
      poly(g, c, [[-46, 30], [-14, -28], [2, -2], [14, -18], [46, 30]]);
      poly(g, '#ffffff', [[-22, -13], [-14, -28], [-6, -13], [-11, -16], [-15, -10], [-18, -15]]);
      L([[-46, 38], [46, 38]], 4, c2);
      break;
    case 'bowl':
      shape(c2, [-42, -2], [42, -2], [38, 24, 20, 34, 0, 34], [-20, 34, -38, 24, -42, -2]);
      L([[-30, 40], [30, 40]], 6, c2);
      for (const dx of [-18, 0, 18]) curve(c, 4, [dx, -10], [dx - 9, -20, dx + 9, -28, dx, -42]);
      L([[4, -6], [44, -30]], 4, c); L([[10, -2], [48, -20]], 4, c);
      break;
    case 'wool':
      disc(g, c2, 0, 0, 32);
      for (let i = -2; i <= 2; i++) curve('rgba(255,255,255,.55)', 3, [-30, i * 11 - 8], [-10, i * 11 + 10, 10, i * 11 + 10, 30, i * 11 - 6]);
      curve(c2, 4, [24, 22], [36, 34, 20, 44, 44, 44]);
      L([[-40, -40], [28, 28]], 4, c); L([[40, -40], [-28, 28]], 4, c); disc(g, c, -40, -40, 6); disc(g, c, 40, -40, 6);
      break;
    case 'bed':
      L([[-42, -20], [-42, 30]], 7); L([[-42, 14], [42, 14]], 7); L([[42, 14], [42, 30]], 7);
      shape(c, [-36, 10], [-36, -2], [38, -2, 38, 2, 38, 10]); disc(g, c2, -24, -10, 8);
      break;
    case 'bike':
      g.strokeStyle = c; g.lineWidth = 5;
      for (const bx of [-28, 28]) { g.beginPath(); g.arc(bx, 14, 19, 0, 7); g.stroke(); }
      L([[-28, 14], [-8, -14], [18, -14], [28, 14], [2, 14], [-8, -14]], 5); L([[2, 14], [20, -24], [32, -24]], 5); L([[-16, -20], [-2, -20]], 6);
      break;
    case 'fork':
      for (const dx of [-24, -16, -8]) L([[dx, -40], [dx, -16]], 3);
      shape(c, [-26, -18], [-6, -18], [-8, -4, -13, -2, -16, -2], [-19, -2, -24, -4, -26, -18]); L([[-16, -4], [-16, 40]], 6);
      shape(c, [16, -42], [32, -34, 32, -6, 22, 4], [16, 4]); L([[18, 0], [18, 40]], 6);
      break;
    case 'maruya':
      disc(g, c, 0, 0, 44); disc(g, '#ffffff', 0, 0, 33);
      disc(g, c2, 0, 0, 22);
      break;
    case 'note':
      disc(g, c, -18, 28, 12); disc(g, c, 24, 18, 12); L([[-7, 26], [-7, -30], [35, -40], [35, 16]], 5); L([[-7, -18], [35, -28]], 7);
      break;
    case 'pizza':
      shape('#d99a3d', [-36, -30], [-10, -46, 10, -46, 36, -30], [0, 46]);
      shape('#f2c94c', [-29, -27], [-8, -38, 8, -38, 29, -27], [0, 36]);
      for (const [px, py] of [[-10, -20], [12, -16], [0, 4]]) disc(g, '#b93a26', px, py, 7);
      break;
    default:
  }
  g.restore();
}

/* ================================ fascias ================================ */
function fascia(spec, g, e, w, h, rnd) {
  const { style, bg, fg, ac } = spec;
  const worn = spec.worn ?? 0.3;
  let ink = fg, textOpts = {};
  if (style === 'wood') {
    paintedWood(g, w, h, rnd, bg, worn);
    g.strokeStyle = goldish(ac) ? linear(g, 0, 0, 0, h, gold) : ac;
    g.lineWidth = 2.6; g.strokeRect(7, 7, w - 14, h - 14);
    g.lineWidth = 1; g.strokeRect(11.5, 11.5, w - 23, h - 23);
    textOpts = { shadow: [lum(fg) > 120 ? 'rgba(0,0,0,.55)' : 'rgba(255,255,255,.35)', 2, 2.5], ...(goldish(fg) ? { gradient: gold, outline: ['rgba(30,15,0,.75)', 2.5] } : {}) };
  } else if (style === 'enamel') {
    enamel(g, w, h, rnd, bg, worn);
    g.strokeStyle = ac; g.lineWidth = 3.5; g.beginPath(); g.roundRect(7, 7, w - 14, h - 14, 14); g.stroke();
    for (const [sx, sy] of [[15, 15], [w - 15, 15], [15, h - 15], [w - 15, h - 15]]) screwHead(g, sx, sy, 3.6, rnd);
    textOpts = { shadow: ['rgba(0,0,0,.28)', 1.5, 2] };
  } else if (style === 'metal') {
    brushed(g, w, h, rnd, bg);
    g.strokeStyle = 'rgba(0,0,0,.5)'; g.lineWidth = 3; g.strokeRect(6, 6, w - 12, h - 12);
    g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 1; g.strokeRect(8.5, 8.5, w - 17, h - 17);
    for (const [sx, sy] of [[16, 16], [w - 16, 16], [16, h - 16], [w - 16, h - 16]]) screwHead(g, sx, sy, 3.2, rnd);
    textOpts = bg === 'black' ? { shadow: ['rgba(0,0,0,.7)', 2.5, 3], outline: ['rgba(255,255,255,.18)', 2] } : { shadow: ['rgba(255,240,200,.55)', 0.8, 1.6] };
  } else if (style === 'box') {
    acrylic(g, w, h, rnd, bg);
    if (spec.stripes) { rect(g, spec.stripes[0], 0, 0, w, 11); rect(g, spec.stripes[1], 0, 11, w, 5); rect(g, spec.stripes[1], 0, h - 9, w, 4); rect(g, spec.stripes[0], 0, h - 5, w, 5); } else {
      rect(g, ac, 0, h - 10, w, 10); rect(g, rgba(ac, 0.55), 0, h - 14, w, 2);
    }
  } else if (style === 'stone') {
    stone(g, w, h, rnd, bg);
    g.strokeStyle = rgba(ac, 0.75); g.lineWidth = 2; g.strokeRect(9, 9, w - 18, h - 18);
    textOpts = { shadow: [lum(bg) > 120 ? 'rgba(255,255,255,.6)' : 'rgba(0,0,0,.8)', 1.2, 1.6], ...(goldish(fg) ? { gradient: gold } : {}) };
  }

  const letters = style === 'letters';
  // an emblem at both ends; the lettering keeps clear of them
  const ix = spec.icon ? h * 0.47 : 0;
  const left = spec.icon ? ix + h * 0.37 : 16, right = w - left;
  const cx = w / 2;
  const maxW = right - left - 6;
  const latin = !/[\u3000-\u9fff]/.test(spec.text);
  const size = spec.sub ? (latin ? h * 0.52 : h * 0.47) : h * (latin ? 0.64 : 0.56);
  const caps = spec.text === spec.text.toUpperCase() && latin;
  if (letters) {
    // cut-out letters: only the faces, the depth is built from layers in the scene
    const opts = { maxW: w - 30, spacing: caps ? 3 : 0, gradient: [[0, mix(fg, '#ffffff', 0.45)], [0.5, fg], [1, mix(ac, '#000000', 0.15)]], outline: [spec.lettersBack, 3] };
    const main = text(g, spec.text, w / 2, spec.sub ? h * 0.4 : h * 0.5, spec.font, spec.sub ? h * 0.66 : h * 0.8, fg, opts);
    if (spec.sub) text(g, spec.sub, w / 2, h * 0.84, 'josefin', h * 0.2, fg, { maxW: main.width, spacing: 9, gradient: opts.gradient, outline: opts.outline });
  } else {
    text(g, spec.text, cx, spec.sub ? h * 0.415 : h * 0.51, spec.font, size, ink, { maxW, spacing: caps ? 2.5 : 0, ...textOpts });
    if (spec.sub) {
      const y = h * 0.775;
      const sub = text(g, spec.sub, cx, y, latin ? 'josefin' : 'notom', h * 0.155, style === 'box' ? ac : style === 'metal' && spec.bg === 'black' ? ac : ink, { maxW: maxW * 0.92, spacing: 1.5 });
      const room = (maxW - sub.width) / 2 - 8;
      if (room > 14) for (const s of [-1, 1]) line(g, rgba(ac.startsWith('#') ? ac : '#000000', 0.7), 1.5, [[cx + s * (sub.width / 2 + 9), y], [cx + s * (sub.width / 2 + 9 + Math.min(34, room)), y]]);
    }
    if (spec.icon) {
      const col = style === 'metal' && spec.bg !== 'black' ? fg : ac, col2 = style === 'metal' && spec.bg !== 'black' ? fg : fg;
      const c1 = col, c2 = spec.icon === 'palm' ? col : spec.icon === 'cross' ? fg : col2;
      icon(g, spec.icon, ix, h * 0.5, h * 0.27, c1, c2);
      // the chain store's mark stands alone, everything else is mirrored at the other end
      if (spec.icon !== 'maruya') icon(g, spec.icon, w - ix, h * 0.5, h * 0.27, c1, c2);
    }
    if (style !== 'box') weatherDirt(g, w, h, rnd, worn + 0.25);
    else weatherDirt(g, w, h, rnd, 0.18);
  }

  // what the sign looks like at night
  if (spec.light === 'box') {
    e.drawImage(g.canvas, 0, 0);
    rect(e, radial(e, w / 2, h / 2, h * 0.3, w * 0.6, [[0, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,.3)']]), 0, 0, w, h);
  } else if (spec.light === 'lamps') {
    lampLit(e, g.canvas, w, h, [0.2, 0.5, 0.8]);
  } else if (spec.light === 'glow') {
    const [c, m] = cv(w, h);
    const main = text(m, spec.text, letters ? w / 2 : cx, letters ? (spec.sub ? h * 0.4 : h * 0.5) : spec.sub ? h * 0.415 : h * 0.51, spec.font, letters ? (spec.sub ? h * 0.66 : h * 0.8) : size, '#ffdca0', { maxW: letters ? w - 30 : maxW, spacing: caps ? (letters ? 3 : 2.5) : 0 });
    if (spec.sub) text(m, spec.sub, letters ? w / 2 : cx, letters ? h * 0.84 : h * 0.775, letters ? 'josefin' : 'josefin', letters ? h * 0.2 : h * 0.155, '#ffdca0', { maxW: letters ? main.width : maxW * 0.92, spacing: letters ? 9 : 1.5 });
    e.shadowColor = '#ffb050'; e.shadowBlur = 7; e.drawImage(c, 0, 0); e.shadowBlur = 0; e.drawImage(c, 0, 0);
  }
}
// albedo seen under small warm lamps mounted along the top
function lampLit(e, src, w, h, at, strength = 1) {
  const [c, m] = cv(w, h);
  m.drawImage(src, 0, 0);
  m.globalCompositeOperation = 'multiply';
  const [l, lg] = cv(w, h);
  rect(lg, '#1d140c', 0, 0, w, h);
  lg.globalCompositeOperation = 'lighter';
  for (const u of at) {
    lg.save(); lg.translate(u * w, -h * 0.12); lg.scale(1.35, 1);
    lg.fillStyle = radial(lg, 0, 0, 0, h * 1.25, [[0, `rgba(255,224,170,${strength})`], [0.55, `rgba(235,170,100,${0.45 * strength})`], [1, 'rgba(160,100,50,0)']]);
    lg.fillRect(-h * 1.3, 0, h * 2.6, h * 1.4);
    lg.restore();
  }
  m.drawImage(l, 0, 0);
  m.globalCompositeOperation = 'destination-in';
  m.drawImage(src, 0, 0);
  e.drawImage(c, 0, 0);
}

/* ================================ tall, tenant, hanging ================================ */
function verticalSign(spec, g, e, w, h, rnd) {
  const { style, bg, fg, ac } = spec;
  if (style === 'box') acrylic(g, w, h, rnd, bg);
  else if (style === 'enamel') enamel(g, w, h, rnd, bg, 0.4);
  else if (style === 'metal') brushed(g, w, h, rnd, bg);
  else paintedWood(g, w, h, rnd, bg, 0.5);
  g.strokeStyle = ac; g.lineWidth = 3.5; g.beginPath(); g.roundRect(6, 6, w - 12, h - 12, 10); g.stroke();
  const latin = !/[\u3000-\u9fff]/.test(spec.text);
  let top = 16, bottom = h - 16;
  if (latin) { // a star above and below the stacked letters
    for (const y of [30, h - 30]) {
      const pts = Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * 6.283 - 1.571, r = i % 2 ? 6 : 15; return [w / 2 + Math.cos(a) * r, y + Math.sin(a) * r]; });
      poly(g, ac, pts);
    }
    top = 52; bottom = h - 52;
  } else if (style !== 'wood') {
    rect(g, ac, 6, h - 44, w - 12, 5);
    text(g, spec.id.includes('hotel') ? 'HOTEL' : spec.id.includes('karaoke') ? '2～5F' : '営業中', w / 2, h - 25, spec.id.includes('hotel') ? 'josefin' : 'notob', 20, ac, { maxW: w - 24 });
    bottom = h - 50;
  }
  vertical(g, spec.text, w / 2, top, bottom, spec.font, fg, { maxSize: w * 0.74, gap: latin ? 1.08 : 1.04, shadow: style === 'box' ? null : ['rgba(0,0,0,.45)', 2, 2] });
  weatherDirt(g, w, h, rnd, style === 'box' ? 0.2 : 0.6);
  if (spec.light === 'box') e.drawImage(g.canvas, 0, 0);
  else if (spec.light === 'lamps') lampLit(e, g.canvas, w, h, [0.5], 0.8);
  else {
    const [c, m] = cv(w, h);
    vertical(m, spec.text, w / 2, top, bottom, spec.font, '#ffe2a8', { maxSize: w * 0.74, gap: latin ? 1.08 : 1.04 });
    e.shadowColor = '#ffab48'; e.shadowBlur = 8; e.drawImage(c, 0, 0); e.shadowBlur = 0; e.drawImage(c, 0, 0);
  }
}

function tenant(spec, g, e, w, h, rnd) {
  acrylic(g, w, h, rnd, spec.bg);
  rect(g, spec.ac, 0, 0, 14, h);
  const cx = 14 + (w - 14) / 2;
  text(g, spec.text, cx, spec.sub ? h * 0.4 : h * 0.5, spec.font, spec.sub ? h * 0.44 : h * 0.5, spec.fg, { maxW: w - 30 });
  if (spec.sub) text(g, spec.sub, cx, h * 0.8, 'notom', h * 0.2, spec.fg, { maxW: w - 34, spacing: 1 });
  g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 3; g.strokeRect(1.5, 1.5, w - 3, h - 3);
  weatherDirt(g, w, h, rnd, 0.25);
  e.drawImage(g.canvas, 0, 0);
}

function hanging(spec, g, e, w, h, rnd) {
  const { shape, bg, fg, ac } = spec;
  const path = (inset) => {
    g.beginPath();
    if (shape === 'round') g.arc(w / 2, h / 2, w / 2 - inset, 0, 7);
    else if (shape === 'oval') g.ellipse(w / 2, h / 2, w / 2 - inset, h * 0.38 - inset, 0, 0, 7);
    else {
      const i = inset;
      g.moveTo(i, i + 14); g.bezierCurveTo(w * 0.25, i, w * 0.35, i + 20, w / 2, i);
      g.bezierCurveTo(w * 0.65, i + 20, w * 0.75, i, w - i, i + 14);
      g.bezierCurveTo(w - i, h * 0.6, w * 0.8, h * 0.82, w / 2, h - i);
      g.bezierCurveTo(w * 0.2, h * 0.82, i, h * 0.6, i, i + 14);
    }
  };
  g.save(); path(0); g.clip();
  paintedWood(g, w, h, rnd, bg, 0.3);
  g.restore();
  g.strokeStyle = goldish(ac) ? linear(g, 0, 0, 0, h, gold) : ac;
  g.lineWidth = 7; path(10); g.stroke(); g.lineWidth = 2; path(19); g.stroke();
  const oval = shape === 'oval', shield = shape === 'shield';
  icon(g, spec.icon, w / 2, h * (oval ? 0.4 : shield ? 0.33 : 0.36), oval ? 28 : shield ? 36 : 40, fg, ac);
  text(g, spec.text, w / 2, h * (oval ? 0.65 : shield ? 0.64 : 0.71), spec.font, oval ? 42 : 46, fg, { maxW: w * (shield ? 0.54 : 0.62), shadow: ['rgba(0,0,0,.45)', 2, 2], ...(goldish(fg) ? { gradient: gold } : {}) });
  e.globalAlpha = 0.45; lampLit(e, g.canvas, w, h, [0.5], 0.9); e.globalAlpha = 1;
}

/* ================================ A-boards, posters ================================ */
function aboard(spec, g, e, w, h, rnd) {
  rect(g, '#232825', 0, 0, w, h);
  noise(g, w, h, rnd, 900, 'rgba(255,255,255,.04)', 'rgba(0,0,0,.2)', 2);
  for (let i = 0; i < 14; i++) { // wiped chalk
    const x = rnd() * w, y = rnd() * h;
    rect(g, radial(g, x, y, 0, 30 + rnd() * 40, [[0, 'rgba(255,255,255,.055)'], [1, 'rgba(255,255,255,0)']]), 0, 0, w, h);
  }
  const [c, m] = cv(w, h);
  const jp = spec.font === 'yusei';
  const colours = ['#f3efe4', '#ffe28a', '#f3efe4', '#a9e0ea'];
  const fonts = jp ? ['yusei', 'yusei', 'yusei', 'yusei'] : ['amatic', 'caveat', 'amatic', 'caveat'];
  const ys = [0.11, 0.25, 0.43, 0.55], sizes = jp ? [19, 22, 24, 17] : [34, 30, 32, 24];
  spec.lines.forEach((s, i) => text(m, s, w / 2 + (rnd() - 0.5) * 6, h * ys[i], fonts[i], sizes[i], colours[i], { maxW: w - 18 }));
  line(m, '#f3efe4', 1.6, [[w * 0.24, h * 0.335], [w * 0.5, h * 0.325], [w * 0.76, h * 0.338]]);
  icon(m, spec.icon, w / 2, h * 0.79, 34, '#f3efe4', '#ffb27a');
  m.globalCompositeOperation = 'destination-out';
  noise(m, w, h, rnd, 2600, 'rgba(0,0,0,.75)', 'rgba(0,0,0,.45)', 1.3);
  g.drawImage(c, 0, 0);
}

const ART = {
  moon(g, w, h, s, rnd) {
    disc(g, s.fg, w * 0.66, h * 0.3, w * 0.2); disc(g, s.bg, w * 0.74, h * 0.26, w * 0.18);
    for (let i = 0; i < 60; i++) disc(g, rgba('#ffffff', 0.5 * rnd()), rnd() * w, rnd() * h * 0.6, rnd() * 1.4);
    for (let i = 0; i < 22; i++) rect(g, rgba(s.ac, 0.85), w * 0.08 + i * w * 0.04, h * 0.52 - Math.abs(Math.sin(i * 1.7)) * h * 0.14, w * 0.022, Math.abs(Math.sin(i * 1.7)) * h * 0.14 + 3);
  },
  market(g, w, h, s, rnd) {
    for (let i = 0; i < 6; i++) poly(g, i % 2 ? s.ac : '#f7f1df', [[w * (0.1 + i * 0.133), h * 0.16], [w * (0.233 + i * 0.133), h * 0.16], [w * (0.25 + i * 0.14), h * 0.27], [w * (0.07 + i * 0.14), h * 0.27]]);
    for (const [x, c] of [[0.24, '#c8321f'], [0.4, '#e8922a'], [0.55, '#6e9a3a'], [0.7, '#d8b92f'], [0.32, '#7a3a6a'], [0.62, '#c8321f']]) {
      disc(g, c, w * x, h * (0.44 + rnd() * 0.05), w * 0.09); disc(g, 'rgba(255,255,255,.35)', w * x - 5, h * 0.43, 3);
    }
    poly(g, '#8a5a30', [[w * 0.12, h * 0.48], [w * 0.88, h * 0.48], [w * 0.82, h * 0.57], [w * 0.18, h * 0.57]]);
    for (let i = 0; i < 6; i++) rect(g, 'rgba(0,0,0,.25)', w * (0.17 + i * 0.12), h * 0.49, 2, h * 0.075);
  },
  palmsunset(g, w, h, s) {
    disc(g, linear(g, 0, h * 0.15, 0, h * 0.5, [[0, '#ffd25e'], [1, '#ff5f8a']]), w / 2, h * 0.34, w * 0.27);
    for (let i = 0; i < 5; i++) rect(g, s.bg, 0, h * (0.36 + i * 0.033), w, 2 + i);
    rect(g, rgba(s.ac, 0.9), 0, h * 0.52, w, 3);
    for (const [x, k] of [[0.2, 1], [0.84, 0.75]]) icon(g, 'palm', w * x, h * (0.52 - 0.14 * k), w * 0.22 * k, '#120a1e', '#120a1e');
  },
  shapes(g, w, h, s, rnd) {
    const cols = [s.ac, s.fg, '#e9b63a', '#3a7f6a'];
    disc(g, cols[0], w * 0.36, h * 0.3, w * 0.22);
    rect(g, cols[2], w * 0.44, h * 0.26, w * 0.4, h * 0.2);
    poly(g, cols[3], [[w * 0.18, h * 0.55], [w * 0.42, h * 0.3], [w * 0.66, h * 0.55]]);
    for (let i = 0; i < 7; i++) line(g, cols[1], 2, [[w * 0.12 + i * 9, h * 0.14], [w * 0.12 + i * 9 + 22, h * 0.1 + rnd() * 6]]);
  },
  snow(g, w, h, s, rnd) {
    for (const [x, y, k] of [[0.3, 0.52, 1], [0.55, 0.5, 1.35], [0.78, 0.53, 0.8]]) {
      for (let i = 0; i < 3; i++) poly(g, i % 2 ? '#2f6a45' : '#24543a', [[w * x - w * (0.13 - i * 0.02) * k, h * (y - i * 0.07 * k)], [w * x, h * (y - (0.13 + i * 0.07) * k)], [w * x + w * (0.13 - i * 0.02) * k, h * (y - i * 0.07 * k)]]);
      rect(g, '#5a3a22', w * x - 3, h * y, 6, h * 0.025);
    }
    icon(g, 'sun', w * 0.55, h * 0.18, w * 0.07, s.ac, s.ac);
    for (let i = 0; i < 90; i++) disc(g, 'rgba(255,255,255,.85)', rnd() * w, rnd() * h * 0.6, 0.5 + rnd() * 1.8);
  },
  lanterns(g, w, h, s) {
    line(g, s.fg, 1.5, [[0, h * 0.14], [w * 0.5, h * 0.19], [w, h * 0.13]]);
    for (let i = 0; i < 4; i++) {
      const x = w * (0.15 + i * 0.235), y = h * (0.27 + (i % 2) * 0.02);
      g.fillStyle = radial(g, x, y, 0, w * 0.13, [[0, '#ffe9a8'], [0.55, '#ffb13d'], [1, '#e2541f']]);
      g.beginPath(); g.ellipse(x, y, w * 0.085, w * 0.11, 0, 0, 7); g.fill();
      for (let k = -2; k <= 2; k++) rect(g, 'rgba(90,20,0,.3)', x - w * 0.08, y + k * w * 0.036, w * 0.16, 1);
      rect(g, '#1a0d08', x - w * 0.04, y - w * 0.13, w * 0.08, w * 0.03); rect(g, '#1a0d08', x - w * 0.04, y + w * 0.1, w * 0.08, w * 0.03);
    }
    ART.shapesDots(g, w, h, s);
  },
  shapesDots(g, w, h, s) { for (let i = 0; i < 9; i++) icon(g, 'flower', w * (0.08 + i * 0.105), h * (0.47 + (i % 3) * 0.02), 7, s.ac, s.ac); },
  fireworks(g, w, h, s, rnd) {
    for (const [x, y, r, c] of [[0.35, 0.26, 0.26, '#ff8fb8'], [0.72, 0.38, 0.19, '#ffe27a'], [0.68, 0.14, 0.13, '#7fe0ff']]) {
      for (let i = 0; i < 34; i++) {
        const a = (i / 34) * 6.283, r1 = w * r * (0.75 + rnd() * 0.25);
        line(g, c, 1.6, [[w * x + Math.cos(a) * r1 * 0.35, h * y + Math.sin(a) * r1 * 0.35], [w * x + Math.cos(a) * r1, h * y + Math.sin(a) * r1 + 4]]);
        disc(g, '#ffffff', w * x + Math.cos(a) * r1, h * y + Math.sin(a) * r1 + 5, 1.4);
      }
    }
    poly(g, '#04060f', [[0, h * 0.6], [0, h * 0.53], [w * 0.2, h * 0.5], [w * 0.45, h * 0.55], [w * 0.7, h * 0.5], [w, h * 0.54], [w, h * 0.6]]);
  },
  aurora(g, w, h, s, rnd) {
    for (let k = 0; k < 3; k++) {
      for (let x = 0; x < w; x += 2) {
        const y = h * (0.16 + k * 0.08) + Math.sin(x * 0.05 + k * 2) * h * 0.06;
        rect(g, linear(g, 0, y - h * 0.14, 0, y + h * 0.06, [[0, 'rgba(90,255,180,0)'], [0.72, `rgba(90,235,170,${0.16 + rnd() * 0.2})`], [1, 'rgba(90,255,180,0)']]), x, y - h * 0.14, 2, h * 0.2);
      }
    }
    for (let i = 0; i < 80; i++) disc(g, rgba('#ffffff', rnd()), rnd() * w, rnd() * h * 0.5, rnd() * 1.1);
    poly(g, '#04080c', [[0, h * 0.6], [0, h * 0.52], [w * 0.22, h * 0.42], [w * 0.4, h * 0.52], [w * 0.64, h * 0.39], [w, h * 0.55], [w, h * 0.6]]);
  },
};

function poster(spec, g, e, w, h, rnd) {
  rect(g, spec.bg, 0, 0, w, h);
  ART[spec.art](g, w, h, spec, rnd);
  const jp = /[\u3000-\u9fff]/.test(spec.title);
  // long titles take two lines
  const words = spec.title.split(' ');
  if (!jp && words.length > 1 && spec.title.length > 9) {
    const half = Math.ceil(words.length / 2);
    text(g, words.slice(0, half).join(' '), w / 2, h * 0.65, spec.font, 30, spec.fg, { maxW: w - 20 });
    text(g, words.slice(half).join(' '), w / 2, h * 0.755, spec.font, 30, spec.fg, { maxW: w - 20 });
  } else text(g, spec.title, w / 2, h * 0.69, spec.font, jp ? 38 : 36, spec.fg, { maxW: w - 18 });
  rect(g, spec.ac, w * 0.3, h * 0.815, w * 0.4, 2.5);
  const small = jp ? 'notom' : 'josefin';
  text(g, spec.line1, w / 2, h * 0.865, small, 15, spec.fg, { maxW: w - 20 });
  text(g, spec.line2, w / 2, h * 0.93, small, 14, spec.ac === spec.bg ? spec.fg : spec.ac, { maxW: w - 16 });
  // paper: grain, paste wrinkles and a pale margin
  noise(g, w, h, rnd, 1400, 'rgba(255,255,255,.08)', 'rgba(0,0,0,.09)');
  for (let i = 0; i < 4; i++) {
    const x = rnd() * w;
    rect(g, linear(g, x, 0, x + 16, 0, [[0, 'rgba(255,255,255,0)'], [0.4, 'rgba(255,255,255,.07)'], [0.6, 'rgba(0,0,0,.06)'], [1, 'rgba(0,0,0,0)']]), x, 0, 16, h);
  }
  g.strokeStyle = '#ece7da'; g.lineWidth = 7; g.strokeRect(3.5, 3.5, w - 7, h - 7);
  weatherDirt(g, w, h, rnd, 0.4);
  e.drawImage(g.canvas, 0, 0);
}

/* ================================ billboards ================================ */
const SCENE = {
  desert(g, w, h, s, rnd) {
    rect(g, linear(g, 0, 0, 0, h, [[0, '#f29a52'], [0.6, '#f8d77e'], [1, '#fbe6ae']]), 0, 0, w, h);
    disc(g, 'rgba(255,244,200,.9)', w * 0.76, h * 0.34, h * 0.17);
    poly(g, '#b0562c', [[w * 0.42, h * 0.8], [w * 0.52, h * 0.44], [w * 0.64, h * 0.43], [w * 0.68, h * 0.62], [w * 0.8, h * 0.6], [w * 0.84, h * 0.4], [w * 0.95, h * 0.41], [w, h * 0.56], [w, h * 0.8]]);
    poly(g, '#d98a4a', [[w * 0.3, h * 0.82], [w, h * 0.66], [w, h], [w * 0.3, h]]);
    for (const [x, k] of [[0.88, 1], [0.74, 0.6]]) {
      line(g, '#2f5a35', h * 0.055 * k, [[w * x, h * 0.83], [w * x, h * (0.83 - 0.34 * k)]]);
      line(g, '#2f5a35', h * 0.035 * k, [[w * x, h * (0.83 - 0.16 * k)], [w * (x - 0.035 * k), h * (0.83 - 0.16 * k)], [w * (x - 0.035 * k), h * (0.83 - 0.26 * k)]]);
      line(g, '#2f5a35', h * 0.035 * k, [[w * x, h * (0.83 - 0.11 * k)], [w * (x + 0.035 * k), h * (0.83 - 0.11 * k)], [w * (x + 0.035 * k), h * (0.83 - 0.23 * k)]]);
    }
  },
  oranges(g, w, h, s, rnd) {
    rect(g, s.bg, 0, 0, w, h);
    disc(g, '#ffd46a', w * 0.83, h * 0.45, h * 0.6);
    for (const [x, y, r] of [[0.8, 0.5, 0.25], [0.93, 0.62, 0.19], [0.68, 0.66, 0.15]]) {
      disc(g, radial(g, w * x - h * r * 0.3, h * y - h * r * 0.3, 2, h * r * 1.3, [[0, '#ffc45a'], [0.6, '#f28c1e'], [1, '#c4600e']]), w * x, h * y, h * r);
      for (let i = 0; i < 90; i++) { const a = rnd() * 6.3, d = Math.sqrt(rnd()) * h * r * 0.95; rect(g, 'rgba(255,230,170,.35)', w * x + Math.cos(a) * d, h * y + Math.sin(a) * d, 1.6, 1.6); }
      g.fillStyle = '#3d7a30'; g.beginPath(); g.ellipse(w * x + 10, h * (y - r) - 2, 17, 8, -0.6, 0, 7); g.fill();
    }
  },
  palmsunset(g, w, h, s) {
    rect(g, linear(g, 0, 0, 0, h, [[0, '#1d1045'], [0.55, '#7a2a78'], [0.8, '#ef6a6a'], [1, '#ffb45a']]), 0, 0, w, h);
    disc(g, linear(g, 0, h * 0.3, 0, h * 0.8, [[0, '#ffe27a'], [1, '#ff5f8a']]), w * 0.78, h * 0.56, h * 0.27);
    for (let i = 0; i < 6; i++) rect(g, '#7a2a78', w * 0.55, h * (0.58 + i * 0.04), w * 0.45, 1 + i);
    rect(g, '#1a0b2a', 0, h * 0.82, w, h * 0.18);
    for (const [x, k] of [[0.66, 1], [0.92, 0.8], [0.57, 0.55]]) icon(g, 'palm', w * x, h * (0.82 - 0.22 * k), h * 0.3 * k, '#140820', '#140820');
  },
  pie(g, w, h, s) {
    rect(g, s.bg, 0, 0, w, h);
    for (let x = 0; x < w; x += 32) rect(g, 'rgba(255,255,255,.04)', x, 0, 16, h);
    const x = w * 0.79, y = h * 0.56, r = h * 0.3;
    g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.ellipse(x, y + 24, r * 1.25, r * 0.55, 0, 0, 7); g.fill();
    g.fillStyle = '#d5d2cc'; g.beginPath(); g.ellipse(x, y + 14, r * 1.2, r * 0.58, 0, 0, 7); g.fill();
    g.fillStyle = '#b5752f'; g.beginPath(); g.ellipse(x, y, r * 1.1, r * 0.56, 0, 0, 7); g.fill();
    g.fillStyle = '#e2a851'; g.beginPath(); g.ellipse(x, y - 4, r * 0.96, r * 0.46, 0, 0, 7); g.fill();
    for (let i = -3; i <= 3; i++) { line(g, '#c4873a', 7, [[x + i * 20 - 26, y - 24], [x + i * 20 + 26, y + 16]]); line(g, '#d79a48', 7, [[x + i * 20 + 26, y - 24], [x + i * 20 - 26, y + 16]]); }
    g.strokeStyle = '#d79a48'; g.lineWidth = 9; g.beginPath(); g.ellipse(x, y - 4, r * 0.98, r * 0.48, 0, 0, 7); g.stroke();
    for (const dx of [-24, 6, 36]) line(g, 'rgba(255,255,255,.55)', 4, [[x + dx, y - 40], [x + dx - 10, y - 56], [x + dx + 8, y - 72], [x + dx, y - 86]]);
  },
  alps(g, w, h, s, rnd) {
    rect(g, linear(g, 0, 0, 0, h, [[0, '#6fa8d8'], [1, '#e4f1f7']]), 0, 0, w, h);
    for (const [base, col, k] of [[0.74, '#8aa0b8', 0.8], [0.82, '#546d8a', 1]]) {
      for (const [x, p] of [[0.5, 0.45], [0.74, 0.25], [0.93, 0.4], [0.3, 0.55]]) {
        const top = h * (p + (1 - k) * 0.2);
        poly(g, col, [[w * (x - 0.22), h * base], [w * x, top], [w * (x + 0.22), h * base]]);
        poly(g, '#f6fafc', [[w * (x - 0.065), top + h * 0.12], [w * x, top], [w * (x + 0.065), top + h * 0.12], [w * (x + 0.02), top + h * 0.09], [w * (x - 0.012), top + h * 0.14], [w * (x - 0.035), top + h * 0.1]]);
      }
    }
    rect(g, '#3f6b4a', 0, h * 0.8, w, h * 0.2);
    for (let i = 0; i < 60; i++) { const x = rnd() * w, y = h * (0.82 + rnd() * 0.14); poly(g, '#2b4c36', [[x - 6, y], [x, y - 18 - rnd() * 10], [x + 6, y]]); }
  },
  coast(g, w, h, s, rnd) {
    rect(g, linear(g, 0, 0, 0, h * 0.62, [[0, '#8cc6ea'], [1, '#f4ecd2']]), 0, 0, w, h);
    disc(g, '#fff2c0', w * 0.82, h * 0.26, h * 0.12);
    rect(g, linear(g, 0, h * 0.6, 0, h, [[0, '#4a94b0'], [1, '#175a78']]), 0, h * 0.6, w, h * 0.4);
    for (let i = 0; i < 70; i++) rect(g, 'rgba(255,255,255,.35)', rnd() * w, h * (0.62 + rnd() * 0.36), 6 + rnd() * 22, 1.5);
    poly(g, '#ffffff', [[w * 0.66, h * 0.62], [w * 0.72, h * 0.3], [w * 0.72, h * 0.62]]); poly(g, s.ac, [[w * 0.73, h * 0.62], [w * 0.73, h * 0.38], [w * 0.79, h * 0.62]]);
    poly(g, '#7a3a22', [[w * 0.63, h * 0.64], [w * 0.82, h * 0.64], [w * 0.79, h * 0.7], [w * 0.66, h * 0.7]]);
    poly(g, '#3d6b45', [[0, h], [0, h * 0.54], [w * 0.14, h * 0.6], [w * 0.3, h * 0.84], [w * 0.4, h]]);
  },
  fuji(g, w, h, s, rnd) {
    rect(g, linear(g, 0, 0, 0, h, [[0, '#8fc3ea'], [1, '#eef7fb']]), 0, 0, w, h);
    poly(g, '#3e6a9a', [[w * 0.42, h * 0.86], [w * 0.66, h * 0.28], [w * 0.78, h * 0.28], [w * 1.02, h * 0.86]]);
    poly(g, '#f8fbfd', [[w * 0.598, h * 0.43], [w * 0.66, h * 0.28], [w * 0.78, h * 0.28], [w * 0.842, h * 0.43], [w * 0.81, h * 0.39], [w * 0.77, h * 0.48], [w * 0.73, h * 0.38], [w * 0.69, h * 0.47], [w * 0.65, h * 0.39]]);
    rect(g, '#cfe3ee', 0, h * 0.84, w, h * 0.16);
    for (let i = 0; i < 140; i++) icon(g, 'flower', w * (0.46 + rnd() * 0.54), h * (0.8 + rnd() * 0.18), 4 + rnd() * 4, '#f4b6c6', '#f4b6c6');
  },
  shapes(g, w, h, s) {
    rect(g, s.bg, 0, 0, w, h);
    disc(g, '#ffffff', w * 0.84, h * 0.46, h * 0.37); disc(g, s.ac, w * 0.84, h * 0.46, h * 0.31);
    text(g, 'ABC', w * 0.84, h * 0.46, 'alfa', h * 0.22, '#ffffff', {});
    for (let i = 0; i < 6; i++) rect(g, i % 2 ? s.ac : s.fg, i * 20 - 10, 0, 10, 10);
  },
  moonfield(g, w, h, s, rnd) {
    rect(g, linear(g, 0, 0, 0, h, [[0, '#0d1130'], [1, '#3a2a5a']]), 0, 0, w, h);
    for (let i = 0; i < 120; i++) disc(g, rgba('#ffffff', rnd()), rnd() * w, rnd() * h * 0.75, rnd() * 1.3);
    disc(g, '#f6ecc4', w * 0.82, h * 0.3, h * 0.17); disc(g, '#141a3c', w * 0.855, h * 0.26, h * 0.15);
    poly(g, '#0a0c1e', [[0, h], [0, h * 0.78], [w * 0.3, h * 0.7], [w * 0.55, h * 0.82], [w * 0.8, h * 0.72], [w, h * 0.8], [w, h]]);
  },
  mapboard(g, w, h, s, rnd) {
    rect(g, s.bg, 0, 0, w, h);
    rect(g, '#9fc3d2', w * 0.45, h * 0.08, w * 0.52, h * 0.84);
    g.fillStyle = '#cfd6b4'; g.beginPath();
    const n = 26;
    for (let i = 0; i <= n; i++) { const a = (i / n) * 6.283, r = 0.72 + 0.28 * rng(i + 5)(); const x = w * 0.71 + Math.cos(a) * w * 0.23 * r, y = h * 0.5 + Math.sin(a) * h * 0.36 * r; if (i) g.lineTo(x, y); else g.moveTo(x, y); }
    g.fill();
    for (const [x, y] of [[0.66, 0.42], [0.76, 0.55], [0.6, 0.6]]) { disc(g, '#f4f6f4', w * x, h * y - 12, 9); }
    line(g, '#c4452f', 3, [[w * 0.55, h * 0.66], [w * 0.62, h * 0.72], [w * 0.74, h * 0.7], [w * 0.86, h * 0.56], [w * 0.82, h * 0.36], [w * 0.68, h * 0.28], [w * 0.58, h * 0.36], [w * 0.55, h * 0.66]]);
    disc(g, '#c4452f', w * 0.55, h * 0.66, 8); disc(g, '#fff', w * 0.55, h * 0.66, 3);
    for (const [x, y] of [[0.62, 0.72], [0.82, 0.36], [0.68, 0.28]]) disc(g, '#233a4a', w * x, h * y, 4.5);
  },
};
function billboard(spec, g, e, w, h, rnd) {
  SCENE[spec.art](g, w, h, spec, rnd);
  const map = spec.art === 'mapboard';
  const dark = lum(spec.fg) > 150;
  rect(g, linear(g, 0, 0, w * 0.64, 0, [[0, rgba(spec.bg, map ? 0 : 0.88)], [0.75, rgba(spec.bg, map ? 0 : 0.6)], [1, rgba(spec.bg, 0)]]), 0, 0, w * 0.64, h * 0.82);
  const shadow = [dark ? 'rgba(0,0,0,.5)' : 'rgba(255,255,255,.55)', 2, 2.5];
  const x = w * 0.045, jp = /[\u3000-\u9fff]/.test(spec.title);
  text(g, spec.title, x, h * 0.28, spec.font, h * 0.23, spec.fg, { align: 'left', maxW: w * (map ? 0.36 : 0.62), shadow });
  text(g, spec.sub, x + 2, h * 0.54, jp ? 'noto' : 'josefin', h * 0.125, spec.fg, { align: 'left', maxW: w * (map ? 0.38 : 0.56), shadow });
  rect(g, spec.ac, 0, h * 0.82, w, h * 0.18);
  text(g, spec.tag, w / 2, h * 0.91, jp ? 'notob' : 'oswald', h * 0.11, lum(spec.ac) > 150 ? '#161616' : '#ffffff', { maxW: w - 30, spacing: 2 });
  // printed vinyl: panel seams, fading and grime
  for (const u of [0.25, 0.5, 0.75]) { rect(g, 'rgba(0,0,0,.10)', w * u, 0, 1, h); rect(g, 'rgba(255,255,255,.10)', w * u + 1, 0, 1, h); }
  rect(g, linear(g, 0, 0, 0, h, [[0, 'rgba(255,255,255,.08)'], [1, 'rgba(0,0,0,.06)']]), 0, 0, w, h);
  weatherDirt(g, w, h, rnd, 0.5);
  lampLit(e, g.canvas, w, h * 1, [0.18, 0.5, 0.82], 1);
}

/* ================================ street plates and numbers ================================ */
function plate(spec, g, e, w, h, rnd) {
  if (spec.style === 'us') {
    rect(g, '#1d6846', 0, 0, w, h);
    g.strokeStyle = '#f2f4ee'; g.lineWidth = 3.5; g.beginPath(); g.roundRect(4, 4, w - 8, h - 8, 7); g.stroke();
    text(g, spec.text, w / 2 - 14, h / 2 + 1, 'overpass', 44, '#f6f7f2', { maxW: w - 70 });
    const n = String(100 * (1 + (hashStr(spec.id) % 19)));
    text(g, n, w - 30, h * 0.3, 'overpassb', 17, '#f6f7f2', { maxW: 40 });
  } else if (spec.style === 'fr') {
    enamel(g, w, h, rnd, '#163a70', 0.15);
    g.strokeStyle = '#2c7a55'; g.lineWidth = 7; g.strokeRect(3.5, 3.5, w - 7, h - 7);
    g.strokeStyle = '#e9ecea'; g.lineWidth = 2; g.strokeRect(9, 9, w - 18, h - 18);
    if (spec.extra) {
      const r = text(g, spec.extra, w / 2 - 14, 23, 'barlow', 15, '#f4f4ee', {});
      text(g, 'e', w / 2 - 14 + r.width / 2 + 3.5, 20, 'barlow', 10, '#f4f4ee', {});
      text(g, 'Arrt', w / 2 + 12 + r.width / 2, 23, 'barlow', 15, '#f4f4ee', {});
    }
    text(g, spec.text.toUpperCase(), w / 2, spec.extra ? 52 : h / 2 + 1, 'barlowb', spec.extra ? 29 : 34, '#f6f6f0', { maxW: w - 34, spacing: 1 });
  } else if (spec.style === 'jp') {
    rect(g, '#f4f5f0', 0, 0, w, h);
    g.strokeStyle = '#17448c'; g.lineWidth = 5; g.beginPath(); g.roundRect(3, 3, w - 6, h - 6, 9); g.stroke();
    text(g, spec.text, w / 2, h * 0.39, 'noto', 34, '#132e66', { maxW: w - 30, spacing: 3 });
    text(g, spec.extra, w / 2, h * 0.78, 'barlow', 19, '#132e66', { maxW: w - 30 });
    weatherDirt(g, w, h, rnd, 0.3);
  } else {
    enamel(g, w, h, rnd, '#173c66', 0.12);
    g.strokeStyle = '#eef0ec'; g.lineWidth = 3; g.strokeRect(6, 6, w - 12, h - 12);
    text(g, spec.text, w / 2, h / 2 + 1, 'barlow', 40, '#f6f6f0', { maxW: w - 36 });
  }
}
function numberPlate(str, region, g, w, h, rnd) {
  if (region === 'japan') {
    stone(g, w, h, rnd, '#d9d4c8');
    text(g, str, w / 2, h / 2, 'mincho', 30, '#1b1b1b', { maxW: w - 12, spacing: 4, shadow: ['rgba(255,255,255,.7)', 1, 1] });
  } else if (region === 'iceland') {
    paintedWood(g, w, h, rnd, '#2a3b33', 0.3);
    g.strokeStyle = '#d9cfae'; g.lineWidth = 2; g.strokeRect(5, 5, w - 10, h - 10);
    text(g, str, w / 2, h / 2, 'cormorant', 30, '#f0e8cc', { maxW: w - 16 });
  } else {
    enamel(g, w, h, rnd, region === 'europe' ? '#163a70' : '#16181a', 0.15);
    g.strokeStyle = '#eceee8'; g.lineWidth = 2.5; g.strokeRect(5, 5, w - 10, h - 10);
    text(g, str, w / 2, h / 2, region === 'europe' ? 'barlowb' : 'josefin', 34, '#f4f4ee', { maxW: w - 18 });
  }
}

/* ================================ road signs ================================ */
const unit = (shape, w, h) => C.SHAPES[shape].map(([x, y]) => [x * w, (1 - y) * h]);
function shapeFill(g, style, shape, w, h, inset = 0) {
  const pts = unit(shape === 'circle' ? 'circle' : shape, w, h);
  const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length, cy = pts.reduce((s, p) => s + p[1], 0) / pts.length;
  const k = 1 - inset;
  poly(g, style, pts.map(([x, y]) => [cx + (x - cx) * k, cy + (y - cy) * k]));
}
function panel(g, w, h, bg, fg, { border = 5, margin = 5, radius = 14 } = {}) {
  rect(g, bg, 0, 0, w, h);
  g.strokeStyle = fg; g.lineWidth = border; g.beginPath(); g.roundRect(margin + border / 2, margin + border / 2, w - 2 * margin - border, h - 2 * margin - border, radius); g.stroke();
}
function arrow(g, color, x, y, angle, len, lw) {
  g.save(); g.translate(x, y); g.rotate(angle);
  line(g, color, lw, [[0, len / 2], [0, -len / 2 + lw]], 'butt');
  poly(g, color, [[-lw * 1.35, -len / 2 + lw * 1.5], [0, -len / 2 - lw * 0.55], [lw * 1.35, -len / 2 + lw * 1.5]]);
  g.restore();
}
// black (or coloured) silhouettes, drawn in a 100 x 100 box centred on (x, y)
function pictogram(g, name, x, y, size, c = '#151515') {
  g.save(); g.translate(x, y); g.scale(size / 100, size / 100);
  const P = (pts) => poly(g, c, pts);
  const L = (pts, lw) => line(g, c, lw, pts);
  if (name === 'deer' || name === 'reindeer') {
    P([[-30, -2], [-6, -8], [14, -10], [24, -24], [28, -34], [36, -34], [46, -26], [44, -22], [36, -24], [34, -8], [28, 6], [8, 12], [-18, 12], [-30, 8]]);
    L([[-24, 6], [-34, 20], [-26, 34], [-30, 42]], 6); L([[-16, 8], [-20, 24], [-10, 36]], 5);
    L([[22, 4], [36, 14], [46, 8]], 5); L([[16, 8], [24, 24], [36, 28]], 5);
    L([[-30, 0], [-38, -6]], 5);
    if (name === 'reindeer') { L([[30, -34], [22, -46], [6, -48], [-2, -42]], 3.5); L([[22, -46], [22, -54]], 3.5); L([[10, -48], [8, -56]], 3.5); L([[34, -36], [40, -50], [52, -52]], 3.5); L([[40, -50], [38, -58]], 3.5); }
    else { L([[31, -33], [24, -46], [14, -47]], 3.5); L([[25, -44], [24, -54]], 3.5); L([[35, -34], [38, -48], [48, -52]], 3.5); L([[37, -45], [32, -55]], 3.5); }
  } else if (name === 'sheep') {
    for (const [px, py, r] of [[-22, -4, 14], [-6, -10, 15], [10, -8, 14], [-14, 8, 14], [4, 9, 14], [20, 4, 12]]) disc(g, c, px, py, r);
    g.fillStyle = c; g.beginPath(); g.ellipse(36, -10, 9, 13, 0.6, 0, 7); g.fill(); L([[30, -18], [23, -22]], 5);
    for (const lx of [-22, -10, 8, 20]) L([[lx, 14], [lx, 34]], 6);
  } else if (name === 'rocks') {
    P([[-44, 36], [-44, -38], [-30, -36], [-18, -18], [-10, -16], [2, 6], [14, 14], [26, 36]]);
    for (const [px, py, r] of [[2, -20, 8], [20, -6, 10], [34, 16, 8], [16, -30, 5], [38, 34, 6], [30, -20, 4]]) P([[px - r, py], [px - r * 0.3, py - r], [px + r * 0.8, py - r * 0.6], [px + r, py + r * 0.4], [px, py + r]]);
  } else if (name === 'curve') {
    g.strokeStyle = c; g.lineWidth = 14; g.beginPath(); g.moveTo(-10, 40); g.bezierCurveTo(-10, 0, -8, -16, 18, -22); g.stroke();
    P([[10, -42], [42, -24], [16, -4]]);
  } else if (name === 'bends') {
    g.strokeStyle = c; g.lineWidth = 12; g.beginPath(); g.moveTo(6, 42); g.bezierCurveTo(6, 22, -22, 16, -16, 0); g.bezierCurveTo(-10, -14, 8, -10, 8, -30); g.stroke();
    P([[-9, -24], [8, -48], [25, -24]]);
  } else if (name === 'walker') {
    disc(g, c, 4, -38, 8);
    L([[0, -26], [-6, 2]], 11); L([[-6, 2], [-18, 22], [-28, 40]], 9); L([[-6, 2], [10, 16], [14, 40]], 9);
    L([[0, -24], [-16, -12], [-22, 2]], 6); L([[0, -24], [14, -10], [26, -6]], 6);
  } else if (name === 'narrow') {
    L([[-22, 42], [-22, 18], [-9, 4], [-9, -12], [-22, -26], [-22, -44]], 7); L([[22, 42], [22, 18], [9, 4], [9, -12], [22, -26], [22, -44]], 7);
  } else if (name === 'crest') {
    g.fillStyle = c; g.beginPath(); g.moveTo(-46, 22); g.bezierCurveTo(-18, 20, -18, -18, 0, -18); g.bezierCurveTo(18, -18, 18, 20, 46, 22); g.lineTo(46, 32); g.lineTo(-46, 32); g.fill();
  } else if (name === 'gravel') {
    P([[-42, 14], [-38, -2], [-24, -6], [-12, -20], [14, -20], [24, -4], [36, 0], [38, 14]]);
    disc(g, c, -24, 18, 10); disc(g, c, 20, 18, 10);
    for (const [px, py, r] of [[34, 30, 4], [44, 18, 3], [46, 34, 3], [40, 4, 2.5], [30, 40, 3]]) disc(g, c, px, py, r);
  } else if (name === 'mountain') {
    P([[-46, 28], [-16, -26], [0, 0], [14, -16], [46, 28]]);
  } else if (name === 'car') {
    P([[-40, 8], [-36, -6], [-22, -8], [-10, -24], [20, -24], [32, -8], [42, -4], [42, 14], [-40, 14]]);
    disc(g, c, -22, 16, 10); disc(g, c, 24, 16, 10);
  } else if (name === 'palm') {
    icon(g, 'palm', 0, 0, 50, c, c);
  }
  g.restore();
}

const ROAD = {
  usSpeed(g, w, h, s) {
    panel(g, w, h, '#f5f5ef', '#141414', { border: 4, margin: 4, radius: 9 });
    text(g, 'SPEED', w / 2, h * 0.17, 'overpass', h * 0.155, '#141414', { maxW: w - 22 });
    text(g, 'LIMIT', w / 2, h * 0.335, 'overpass', h * 0.155, '#141414', { maxW: w - 22 });
    text(g, s.v, w / 2, h * 0.67, 'overpass', h * 0.46, '#141414', { maxW: w - 18 });
  },
  usWarn(g, w, h, s) {
    const bg = s.ylg ? '#c6ee2c' : '#f5c518';
    shapeFill(g, bg, 'diamond', w, h);
    shapeFill(g, '#141414', 'diamond', w, h, 0.07); shapeFill(g, bg, 'diamond', w, h, 0.14);
    pictogram(g, s.art, w / 2, h / 2, w * 0.56);
  },
  usGuide(g, w, h, s) {
    const top = s.tab ? h * 0.2 : 0;
    g.clearRect(0, 0, w, h);
    rect(g, '#0f6b48', 0, 0, w, h);
    g.strokeStyle = '#f2f4ee'; g.lineWidth = 4; g.beginPath(); g.roundRect(6, 6 + top, w - 12, h - 12 - top, 12); g.stroke();
    if (s.tab) {
      g.beginPath(); g.roundRect(w - 150, 5, 144, top + 1, [10, 10, 0, 0]); g.stroke();
      text(g, s.tab, w - 78, top * 0.57, 'overpass', top * 0.62, '#f6f7f2', { maxW: 128 });
    }
    const n = s.lines.length, H = h - top, side = s.arrow === 'upright' || s.arrow === 'right';
    const rows = s.foot ? n + 1 : n;
    s.lines.forEach((entry, i) => {
      const [name, km] = entry.split('|');
      const y = top + (H * (i + 0.72)) / (rows + 0.45);
      const size = Math.min(H * 0.23, 52);
      if (km) {
        text(g, name, 28, y, 'overpassb', size, '#f6f7f2', { align: 'left', maxW: w - 130 });
        text(g, km, w - 30, y, 'overpassb', size, '#f6f7f2', { align: 'right', maxW: 90 });
      } else text(g, name, side ? (w - 60) / 2 + 8 : w / 2, y, 'overpassb', size, '#f6f7f2', { maxW: w - (side ? 110 : 44) });
    });
    if (s.foot) text(g, s.foot, side ? (w - 60) / 2 + 8 : w / 2, top + (H * (n + 0.72)) / (rows + 0.45), 'overpass', H * 0.17, '#f6f7f2', { maxW: w - 130 });
    if (side) arrow(g, '#f6f7f2', w - 52, top + H * 0.55, s.arrow === 'upright' ? Math.PI / 4 : Math.PI / 2, H * 0.42, 11);
  },
  usBrown(g, w, h, s) {
    panel(g, w, h, '#6b4223', '#f3ecd8', { border: 4, radius: 10 });
    pictogram(g, s.art, w * 0.13, h * 0.5, h * 0.55, '#f6f1e0');
    text(g, s.lines[0], w * 0.6, h * 0.36, 'overpassb', h * 0.25, '#f6f1e0', { maxW: w * 0.66 });
    text(g, s.lines[1], w * 0.6, h * 0.69, 'overpass', h * 0.23, '#f6f1e0', { maxW: w * 0.6 });
  },
  usRoute(g, w, h, s) {
    rect(g, '#f5f5ef', 0, 0, w, h);
    g.strokeStyle = '#141414'; g.lineWidth = 6; g.strokeRect(7, 7, w - 14, h - 14);
    text(g, s.dir, w / 2, h * 0.24, 'overpass', h * 0.17, '#141414', { maxW: w - 24 });
    text(g, s.v, w / 2, h * 0.63, 'overpass', h * 0.52, '#141414', { maxW: w - 24 });
  },
  usNoPark(g, w, h) {
    panel(g, w, h, '#f5f5ef', '#b41f24', { border: 3, margin: 3, radius: 6 });
    text(g, 'NO', w / 2, h * 0.15, 'overpass', h * 0.15, '#b41f24', {});
    text(g, 'PARKING', w / 2, h * 0.31, 'overpass', h * 0.14, '#b41f24', { maxW: w - 14 });
    g.strokeStyle = '#b41f24'; g.lineWidth = 7; g.beginPath(); g.arc(w / 2, h * 0.58, w * 0.23, 0, 7); g.stroke();
    text(g, 'P', w / 2, h * 0.58, 'overpass', w * 0.34, '#141414', {});
    line(g, '#b41f24', 7, [[w / 2 - w * 0.16, h * 0.58 - w * 0.16], [w / 2 + w * 0.16, h * 0.58 + w * 0.16]]);
    text(g, 'ANY TIME', w / 2, h * 0.86, 'overpass', h * 0.11, '#b41f24', { maxW: w - 14 });
  },
  usOneWay(g, w, h) {
    rect(g, '#141414', 0, 0, w, h);
    g.strokeStyle = '#f5f5ef'; g.lineWidth = 3; g.strokeRect(4, 4, w - 8, h - 8);
    poly(g, '#f5f5ef', [[12, h * 0.27], [w - 46, h * 0.27], [w - 46, h * 0.13], [w - 10, h * 0.5], [w - 46, h * 0.87], [w - 46, h * 0.73], [12, h * 0.73]]);
    text(g, 'ONE WAY', (w - 34) / 2, h * 0.5, 'overpass', h * 0.36, '#141414', { maxW: w - 74 });
  },
  usMile(g, w, h, s) {
    panel(g, w, h, '#0f6b48', '#f2f4ee', { border: 3, margin: 3, radius: 6 });
    text(g, 'MILE', w / 2, h * 0.2, 'overpass', w * 0.3, '#f6f7f2', { maxW: w - 10 });
    text(g, s.v, w / 2, h * 0.58, 'overpass', w * 0.55, '#f6f7f2', { maxW: w - 8 });
  },
  welcome(g, w, h, s, rnd) {
    paintedWood(g, w, h, rnd, s.bg, 0.3);
    g.strokeStyle = linear(g, 0, 0, 0, h, gold); g.lineWidth = 7; g.strokeRect(10, 10, w - 20, h - 20);
    text(g, s.top, w / 2, h * 0.2, 'oswald', h * 0.13, s.fg, { spacing: 8 });
    text(g, s.main, w / 2, h * 0.49, 'alfa', h * 0.3, s.fg, { maxW: w - 140, shadow: ['rgba(0,0,0,.45)', 3, 4] });
    text(g, s.foot, w / 2, h * 0.79, 'josefin', h * 0.1, s.fg, { maxW: w - 60, spacing: 3 });
    for (const x of [50, w - 50]) icon(g, 'palm', x, h * 0.5, 34, '#f0c566', '#f0c566');
    weatherDirt(g, w, h, rnd, 0.5);
  },

  euSpeed(g, w, h, s) {
    disc(g, '#f5f5f0', w / 2, h / 2, w / 2);
    disc(g, '#c31d24', w / 2, h / 2, w * 0.47); disc(g, '#f7f7f2', w / 2, h / 2, w * 0.365);
    text(g, s.v, w / 2, h / 2 + 1, 'barlowb', h * 0.45, '#141414', { maxW: w * 0.6 });
  },
  euPlate(g, w, h, s) {
    panel(g, w, h, '#f5f5ef', '#141414', { border: 3, margin: 2, radius: 5 });
    text(g, s.text, w / 2, h / 2 + 1, 'barlowb', h * 0.56, '#141414', { maxW: w - 18, spacing: 2 });
  },
  euNoOvertake(g, w, h) {
    disc(g, '#f5f5f0', w / 2, h / 2, w / 2);
    disc(g, '#c31d24', w / 2, h / 2, w * 0.47); disc(g, '#f7f7f2', w / 2, h / 2, w * 0.385);
    pictogram(g, 'car', w * 0.33, h * 0.52, w * 0.32, '#c31d24');
    pictogram(g, 'car', w * 0.67, h * 0.52, w * 0.32, '#161616');
  },
  euWarn(g, w, h, s) {
    shapeFill(g, '#f5f5f0', 'triangle', w, h);
    shapeFill(g, '#c31d24', 'triangle', w, h, 0.055); shapeFill(g, '#f7f7f2', 'triangle', w, h, 0.29);
    pictogram(g, s.art, w / 2, h * 0.64, w * 0.38);
  },
  euCrossing(g, w, h) {
    panel(g, w, h, '#1456a8', '#f5f5f0', { border: 3, margin: 3, radius: 9 });
    poly(g, '#f7f7f2', [[w / 2, h * 0.11], [w * 0.91, h * 0.82], [w * 0.09, h * 0.82]]);
    pictogram(g, 'walker', w / 2, h * 0.57, w * 0.4);
    for (let i = 0; i < 5; i++) rect(g, '#141414', w * (0.22 + i * 0.12), h * 0.755, w * 0.06, h * 0.045);
  },
  euParking(g, w, h) {
    panel(g, w, h, '#1456a8', '#f5f5f0', { border: 3, margin: 3, radius: 9 });
    text(g, 'P', w / 2, h / 2 + 1, 'barlowb', h * 0.78, '#f7f7f2', {});
  },
  euTown(g, w, h, s) {
    if (s.swiss) { // a Swiss side-road name board: plain white, black lettering, no red rim
      panel(g, w, h, '#f6f6f1', '#141414', { border: 3, margin: 3, radius: 8 });
      text(g, s.text, w / 2, h * 0.42, 'barlowb', h * 0.38, '#141414', { maxW: w - 40 });
      text(g, s.foot, w / 2, h * 0.76, 'barlow', h * 0.17, '#141414', { maxW: w - 40 });
      if (s.end) line(g, '#c31d24', 12, [[14, h - 14], [w - 14, 14]]);
      return;
    }
    panel(g, w, h, '#f6f6f1', '#c31d24', { border: 9, margin: 3, radius: 10 });
    text(g, s.text, w / 2, h * 0.45, 'barlowb', h * 0.33, '#141414', { maxW: w - 44 });
    rect(g, '#f2cf2e', w / 2 - 34, h * 0.68, 68, h * 0.18);
    text(g, s.foot, w / 2, h * 0.775, 'barlowb', h * 0.14, '#141414', {});
    if (s.end) line(g, '#c31d24', 12, [[14, h - 14], [w - 14, 14]]);
  },
  euDir(g, w, h, s) {
    const right = s.shape === 'arrowR';
    shapeFill(g, s.bg, s.shape, w, h);
    g.save(); g.beginPath(); unit(s.shape, w, h).forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.clip();
    g.strokeStyle = s.fg; g.lineWidth = 7; g.stroke(); g.restore();
    const x0 = right ? 16 : w * 0.14, x1 = right ? w * 0.86 : w - 16;
    text(g, s.text, x0 + 4, h / 2 + 1, 'barlowb', h * 0.54, s.fg, { align: 'left', maxW: x1 - x0 - (s.km ? 70 : 8) });
    if (s.km) text(g, s.km, x1 - 4, h / 2 + 1, 'barlow', h * 0.5, s.fg, { align: 'right', maxW: 56 });
  },

  jpSpeed(g, w, h, s) {
    disc(g, '#f5f5f0', w / 2, h / 2, w / 2);
    disc(g, '#cc1f2a', w / 2, h / 2, w * 0.475); disc(g, '#f7f7f2', w / 2, h / 2, w * 0.355);
    text(g, s.v, w / 2, h / 2 + 1, 'barlowb', h * 0.46, '#1c3f94', { maxW: w * 0.6 });
  },
  jpStop(g, w, h) {
    shapeFill(g, '#f5f5f0', 'invtriangle', w, h);
    shapeFill(g, '#c81f27', 'invtriangle', w, h, 0.07);
    text(g, '止まれ', w / 2, h * 0.25, 'notob', h * 0.19, '#ffffff', { maxW: w * 0.68 });
    text(g, 'STOP', w / 2, h * 0.455, 'barlowb', h * 0.14, '#ffffff', { maxW: w * 0.4 });
  },
  jpNoPark(g, w, h) {
    disc(g, '#f5f5f0', w / 2, h / 2, w / 2); disc(g, '#cc1f2a', w / 2, h / 2, w * 0.47); disc(g, '#1c4f9e', w / 2, h / 2, w * 0.355);
    line(g, '#cc1f2a', w * 0.105, [[w * 0.24, h * 0.24], [w * 0.76, h * 0.76]], 'butt');
  },
  jpWarn(g, w, h, s) {
    shapeFill(g, '#f6c90e', 'diamond', w, h);
    shapeFill(g, '#141414', 'diamond', w, h, 0.07); shapeFill(g, '#f6c90e', 'diamond', w, h, 0.13);
    pictogram(g, s.art, w / 2, h / 2, w * 0.56);
  },
  jpPlate(g, w, h, s) {
    panel(g, w, h, '#f5f5ef', '#141414', { border: 2.5, margin: 2, radius: 4 });
    text(g, s.text, w / 2, h / 2 + 1, 'noto', h * 0.58, '#141414', { maxW: w - 14, spacing: 3 });
  },
  jpGuide(g, w, h, s) {
    panel(g, w, h, '#0f4ea8', '#f5f6f2', { border: 4, margin: 6, radius: 18 });
    const cx = w / 2, jy = h * 0.66, W = '#f7f8f4';
    // the junction as a driver meets it
    line(g, W, 17, [[cx, h - 20], [cx, h * 0.46]], 'butt');
    poly(g, W, [[cx - 21, h * 0.47], [cx, h * 0.34], [cx + 21, h * 0.47]]);
    for (const d of [-1, 1]) {
      line(g, W, 14, [[cx, jy + 14], [cx + d * 26, jy], [cx + d * 72, jy]], 'butt');
      poly(g, W, [[cx + d * 70, jy - 17], [cx + d * 98, jy], [cx + d * 70, jy + 17]]);
    }
    const [tj, tr, km] = s.top;
    text(g, tj, cx - 22, h * 0.155, 'noto', h * 0.155, W, { maxW: w * 0.5 });
    text(g, tr, cx - 22, h * 0.28, 'barlow', h * 0.085, W, { maxW: w * 0.5 });
    text(g, `${km}km`, w * 0.86, h * 0.215, 'barlowb', h * 0.105, W, { maxW: w * 0.2 });
    for (const [d, [j, r]] of [[-1, s.left], [1, s.right]]) {
      const x = cx + d * w * 0.305;
      text(g, j, x, h * 0.535, 'noto', h * 0.14, W, { maxW: w * 0.32 });
      text(g, r, x, h * 0.83, 'barlow', h * 0.083, W, { maxW: w * 0.32 });
    }
    // route number in its blue-and-white shield
    g.save(); g.translate(cx + w * 0.085, h * 0.9);
    poly(g, W, [[-24, -15], [24, -15], [0, 16]]); poly(g, '#0f4ea8', [[-19, -12], [19, -12], [0, 12]]);
    text(g, s.route, 0, -6, 'barlowb', 14, W, { maxW: 30 });
    g.restore();
  },
  jpRoute(g, w, h, s) {
    g.clearRect(0, 0, w, h);
    rect(g, '#0f4ea8', 0, 0, w, h);
    g.strokeStyle = '#f5f6f2'; g.lineWidth = 4; g.beginPath(); g.roundRect(6, 6, w - 12, h - 12, 16); g.stroke();
    text(g, '国道', w / 2, h * 0.23, 'notob', h * 0.17, '#f7f8f4', {});
    text(g, s.v, w / 2, h * 0.55, 'barlowb', h * 0.4, '#f7f8f4', { maxW: w - 22 });
    text(g, 'ROUTE', w / 2, h * 0.83, 'barlowb', h * 0.13, '#f7f8f4', { maxW: w - 22 });
  },
  jpCity(g, w, h, s) {
    panel(g, w, h, '#f5f5f0', '#1c4f9e', { border: 5, margin: 5, radius: 12 });
    text(g, s.pref, w / 2, h * 0.21, 'notom', h * 0.14, '#17336e', {});
    text(g, s.city, w / 2, h * 0.5, 'notob', h * 0.29, '#17336e', { maxW: w - 36, spacing: 4 });
    text(g, s.roma, w / 2, h * 0.8, 'barlow', h * 0.15, '#17336e', { maxW: w - 30 });
  },

  isSpeed(g, w, h, s) {
    disc(g, '#f3cf1e', w / 2, h / 2, w / 2);
    disc(g, '#c31d24', w / 2, h / 2, w * 0.47); disc(g, '#f6d21f', w / 2, h / 2, w * 0.365);
    text(g, s.v, w / 2, h / 2 + 1, 'barlowb', h * 0.45, '#141414', { maxW: w * 0.6 });
  },
  isWarn(g, w, h, s) {
    shapeFill(g, '#c31d24', 'triangle', w, h);
    shapeFill(g, '#f6cc16', 'triangle', w, h, 0.27);
    pictogram(g, s.art, w / 2, h * 0.64, w * 0.38);
  },
  isPlate(g, w, h, s) {
    panel(g, w, h, '#f6cc16', '#141414', { border: 2.5, margin: 2.5, radius: 5 });
    text(g, s.text, w / 2, h / 2 + 1, 'barlowb', h * 0.56, '#141414', { maxW: w - 16 });
  },
  isDir(g, w, h, s) {
    panel(g, w, h, '#f6cc16', '#141414', { border: 3.5, margin: 5, radius: 10 });
    s.rows.forEach(([name, km], i) => {
      const y = h * (0.21 + i * 0.29);
      text(g, name, 22, y, 'barlowb', h * 0.21, '#141414', { align: 'left', maxW: w * 0.62 });
      text(g, km, w - 22, y, 'barlowb', h * 0.21, '#141414', { align: 'right' });
    });
    rect(g, '#141414', w * 0.72 - 16, h * 0.08, 30, h * 0.14);
    text(g, s.road, w * 0.72 - 1, h * 0.152, 'barlowb', h * 0.11, '#f6cc16', {});
  },
  isTown(g, w, h, s) {
    panel(g, w, h, '#1556a0', '#f5f6f2', { border: 4, margin: 5, radius: 10 });
    const c = '#f7f8f4';
    for (const [x, hh, ww] of [[0.3, 0.2, 0.09], [0.42, 0.34, 0.08], [0.52, 0.23, 0.1], [0.65, 0.15, 0.09]]) {
      const X = w * x, base = h * 0.5;
      poly(g, c, [[X, base], [X, base - h * hh], [X + (w * ww) / 2, base - h * (hh + 0.1)], [X + w * ww, base - h * hh], [X + w * ww, base]]);
      for (let k = 0; k < 2; k++) rect(g, '#1556a0', X + 5 + k * 12, base - h * hh + 7, 6, 8);
    }
    rect(g, c, w * 0.22, h * 0.5, w * 0.6, 4);
    text(g, s.text, w / 2, h * 0.76, 'barlowb', h * 0.24, c, { maxW: w - 34 });
  },
  isSight(g, w, h, s) {
    panel(g, w, h, '#6b3f20', '#f5f1e2', { border: 3, margin: 4, radius: 8 });
    // the Nordic looped square that marks a place worth stopping at
    const x = h * 0.55, y = h / 2, r = h * 0.11, d = h * 0.17;
    g.strokeStyle = '#f7f3e4'; g.lineWidth = 4;
    g.strokeRect(x - d, y - d, 2 * d, 2 * d);
    for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { g.beginPath(); g.arc(x + sx * (d + r * 0.6), y + sy * (d + r * 0.6), r, 0, 7); g.stroke(); }
    text(g, s.text, w * 0.55, h / 2 + 1, 'barlowb', h * 0.42, '#f7f3e4', { maxW: w * 0.52 });
    text(g, s.km, w - 22, h / 2 + 1, 'barlow', h * 0.4, '#f7f3e4', { align: 'right' });
  },
};
function roadSign(spec, g, e, w, h, rnd) {
  ROAD[spec.type](g, w, h, spec, rnd);
  // a little road film and a few scratches: nothing on a roadside stays perfectly clean
  g.save();
  g.globalCompositeOperation = 'source-atop';
  rect(g, linear(g, 0, h * 0.55, 0, h, [[0, 'rgba(90,75,55,0)'], [1, 'rgba(90,75,55,.16)']]), 0, 0, w, h);
  noise(g, w, h, rnd, (w * h) / 240, 'rgba(255,255,255,.09)', 'rgba(40,30,20,.14)');
  for (let i = 0; i < 3; i++) { const x = rnd() * w, y = rnd() * h; line(g, 'rgba(255,255,255,.12)', 0.7, [[x, y], [x + rnd() * 30 - 15, y + rnd() * 16 - 8]]); }
  g.restore();
}

/* ================================ pylons, lanterns, noren ================================ */
function pylonArt(spec, g, e, cw, ch, rnd) {
  // painted at 384 x 384; top: name board (0 .. 0.62), bottom: letter board (0.66 .. 1)
  const w = 384, h = 384;
  g.scale(cw / w, ch / h); e.scale(cw / w, ch / h);
  const nameH = h * 0.62;
  enamel(g, w, nameH, rnd, spec.bg, 0.35);
  g.strokeStyle = spec.ac; g.lineWidth = 9; g.beginPath(); g.roundRect(10, 10, w - 20, nameH - 20, 36); g.stroke();
  icon(g, spec.id.includes('dusty') ? 'sun' : spec.id.includes('spray') ? 'wave' : 'palm', w / 2, nameH * 0.2, 34, spec.ac, spec.ac);
  text(g, spec.name, w / 2, nameH * 0.47, 'yellowtail', 84, spec.fg, { maxW: w - 50, shadow: ['rgba(0,0,0,.5)', 3, 4] });
  text(g, spec.kind, w / 2, nameH * 0.76, 'alfa', 70, spec.ac, { maxW: w - 50, spacing: 8, shadow: ['rgba(0,0,0,.5)', 3, 4] });
  const y0 = h * 0.66, hh = h - y0;
  rect(g, '#efebdd', 0, y0, w, hh);
  for (let i = 0; i < 4; i++) rect(g, 'rgba(0,0,0,.14)', 0, y0 + 14 + (i * (hh - 20)) / 4, w, 1.5);
  text(g, 'VACANCY', w / 2, y0 + hh * 0.25, 'oswald', 46, '#c8201c', { spacing: 10 });
  spec.lines.forEach((s, i) => text(g, s, w / 2, y0 + hh * (0.56 + i * 0.27), 'oswald', 30, '#1a1a1a', { maxW: w - 40, spacing: 2 }));
  weatherDirt(g, w, h, rnd, 0.6);
  e.drawImage(g.canvas, 0, 0, w, h);
  rect(e, 'rgba(0,0,0,.25)', 0, 0, w, nameH);
}
function lantern(spec, g, e, w, h, rnd) {
  // wraps a paper lantern: u goes round, the lettering sits front and back
  rect(g, spec.color, 0, 0, w, h);
  rect(g, linear(g, 0, 0, 0, h, [[0, 'rgba(0,0,0,.3)'], [0.3, 'rgba(255,230,190,.08)'], [0.7, 'rgba(255,230,190,.08)'], [1, 'rgba(0,0,0,.3)']]), 0, 0, w, h);
  for (let y = 16; y < h - 14; y += 9) { rect(g, 'rgba(0,0,0,.22)', 0, y, w, 1.6); rect(g, 'rgba(255,255,255,.14)', 0, y + 1.6, w, 1); }
  noise(g, w, h, rnd, 900, 'rgba(255,255,255,.1)', 'rgba(0,0,0,.12)');
  rect(g, '#17110d', 0, 0, w, 13); rect(g, '#17110d', 0, h - 13, w, 13);
  for (const u of [0.25, 0.75]) vertical(g, spec.text, w * u, 22, h - 22, 'yuji', spec.ink, { maxSize: w * 0.2, gap: 1.02 });
  e.drawImage(g.canvas, 0, 0);
  rect(e, 'rgba(0,0,0,.85)', 0, 0, w, 13); rect(e, 'rgba(0,0,0,.85)', 0, h - 13, w, 13);
}
function noren(spec, g, e, w, h, rnd) {
  rect(g, spec.color, 0, 0, w, h);
  for (let x = 0; x < w; x += 3) rect(g, rnd() < 0.5 ? 'rgba(255,255,255,.05)' : 'rgba(0,0,0,.09)', x, 0, 1.4, h);
  for (let y = 0; y < h; y += 3) rect(g, rnd() < 0.5 ? 'rgba(255,255,255,.04)' : 'rgba(0,0,0,.07)', 0, y, w, 1.4);
  const chars = [...spec.text];
  const n = 4, cw = w / n;
  chars.forEach((ch, i) => {
    const x = chars.length === 3 ? cw * (i + 1) : cw * (i + 0.5);
    text(g, ch, x, h * 0.56, 'yuji', cw * 0.8, spec.ink, {});
  });
  for (let i = 0; i < n; i++) rect(g, linear(g, i * cw, 0, (i + 1) * cw, 0, [[0, 'rgba(0,0,0,.3)'], [0.25, 'rgba(0,0,0,0)'], [0.6, 'rgba(255,255,255,.07)'], [1, 'rgba(0,0,0,.22)']]), i * cw, 0, cw, h);
  g.globalCompositeOperation = 'destination-out';
  for (let i = 1; i < n; i++) rect(g, '#000', i * cw - 1.5, h * 0.24, 3, h * 0.76);
  g.globalCompositeOperation = 'source-over';
  lampLit(e, g.canvas, w, h, [0.5], 0.7);
}
function plaque(spec, g, e, w, h, rnd) {
  rect(g, '#141010', 0, 0, w, h);
  noise(g, w, h, rnd, 500, 'rgba(255,255,255,.07)', 'rgba(0,0,0,.3)');
  g.strokeStyle = linear(g, 0, 0, w, h, gold); g.lineWidth = 11; g.strokeRect(8, 8, w - 16, h - 16);
  g.lineWidth = 2.5; g.strokeRect(19, 19, w - 38, h - 38);
  vertical(g, spec.text, w / 2, 30, h - 30, 'yuji', '#e8c268', { maxSize: w * 0.5 });
}

/* ================================ neon halos and effects ================================ */
function halo(spec, design, g, w, h) {
  const { x0, y0, x1, y1 } = design.box;
  const X = (x) => ((x - x0) / (x1 - x0)) * w, Y = (y) => h - ((y - y0) / (y1 - y0)) * h;
  g.globalCompositeOperation = 'lighter';
  for (const [lw, blur, a] of [[20, 24, 0.3], [9, 12, 0.45], [4, 5, 0.6]]) {
    for (const s of design.strokes) {
      g.save();
      g.shadowColor = s.color; g.shadowBlur = blur; g.shadowOffsetX = 2000;
      g.globalAlpha = a;
      line(g, s.color, (lw * w) / 384, s.points.map(([x, y]) => [X(x) - 2000, Y(y)]));
      g.restore();
    }
  }
}
const FX = {
  white(g, w, h) { rect(g, '#ffffff', 0, 0, w, h); },
  shadow(g, w, h) { // soft rounded rectangle
    g.save(); g.shadowColor = 'rgba(0,0,0,1)'; g.shadowBlur = w * 0.18; g.shadowOffsetX = 500;
    g.fillStyle = '#000'; g.beginPath(); g.roundRect(w * 0.16 - 500, h * 0.16, w * 0.68, h * 0.68, w * 0.06); g.fill(); g.restore();
  },
  disc(g, w, h) { rect(g, radial(g, w / 2, h / 2, 0, w / 2, [[0, 'rgba(255,255,255,1)'], [0.35, 'rgba(255,255,255,.55)'], [0.7, 'rgba(255,255,255,.14)'], [1, 'rgba(255,255,255,0)']]), 0, 0, w, h); },
  cone(g, w, h) { // light thrown down a wall by a lamp at the top centre
    g.save(); g.translate(w / 2, 0); g.scale(1, h / (w / 2));
    g.fillStyle = radial(g, 0, 0, 0, w / 2, [[0, 'rgba(255,255,255,.95)'], [0.4, 'rgba(255,255,255,.4)'], [1, 'rgba(255,255,255,0)']]);
    g.fillRect(-w / 2, 0, w, w / 2);
    g.restore();
  },
};

/* ================================ layout ================================ */
function cellList(region, neon) {
  const list = [];
  const add = (id, w, h, draw, alpha = false) => list.push({ id, w, h, draw, alpha });
  for (const [name, w, h] of [['white', 40, 40], ['shadow', 128, 128], ['disc', 128, 128], ['cone', 128, 160]]) add(name, w, h, (g) => FX[name](g, w, h), name !== 'white');
  for (const s of C.FASCIA[region]) add(s.id, 464, 100, (g, e, w, h, rnd) => fascia(s, g, e, w, h, rnd), s.style === 'letters');
  for (const s of C.VERTICAL[region]) add(s.id, 112, 448, (g, e, w, h, rnd) => verticalSign(s, g, e, w, h, rnd));
  for (const s of C.HANGING[region]) add(s.id, 224, 224, (g, e, w, h, rnd) => hanging(s, g, e, w, h, rnd), true);
  for (const s of C.ABOARD[region]) add(s.id, 160, 240, (g, e, w, h, rnd) => aboard(s, g, e, w, h, rnd));
  for (const s of C.POSTER[region]) add(s.id, 176, 248, (g, e, w, h, rnd) => poster(s, g, e, w, h, rnd));
  for (const s of C.BILLBOARD[region]) add(s.id, 480, 240, (g, e, w, h, rnd) => billboard(s, g, e, w, h, rnd));
  for (const s of C.PLATES[region]) add(s.id, 320, 80, (g, e, w, h, rnd) => plate(s, g, e, w, h, rnd));
  C.NUMBERS[region].forEach((str, i) => add(`num${i}`, 112, 56, (g, e, w, h, rnd) => numberPlate(str, region, g, w, h, rnd)));
  for (const s of C.ROAD[region]) {
    // pixels per metre by size, so small plates stay crisp and big boards stay affordable
    const ppm = s.w >= 3.5 ? 112 : s.w >= 1.8 ? 140 : s.w >= 0.9 ? 160 : 200;
    add(s.id, Math.round(s.w * ppm), Math.round(s.h * ppm), (g, e, w, h, rnd) => roadSign(s, g, e, w, h, rnd), ['circle', 'triangle', 'invtriangle', 'diamond', 'arrowR', 'arrowL'].includes(s.shape));
  }
  for (const s of C.PYLON[region]) add(s.id, 320, 320, (g, e, w, h, rnd) => pylonArt(s, g, e, w, h, rnd));
  if (region === 'japan') {
    for (const s of C.TENANTS) add(s.id, 256, 80, (g, e, w, h, rnd) => tenant(s, g, e, w, h, rnd));
    for (let n = 2; n <= 7; n++) { // the floor column of the tenant boards
      add(`fl${n}`, 48, 80, (g, e, w, h) => {
        rect(g, '#23262b', 0, 0, w, h);
        text(g, `${n}F`, w / 2, h / 2, 'bebas', 34, '#f2f2ee', { maxW: w - 8 });
        e.drawImage(g.canvas, 0, 0);
      });
    }
    for (const s of C.LANTERN) add(s.id, 224, 160, (g, e, w, h, rnd) => lantern(s, g, e, w, h, rnd));
    for (const s of C.NOREN) add(s.id, 256, 144, (g, e, w, h, rnd) => noren(s, g, e, w, h, rnd), true);
    for (const s of C.PLAQUE) add(s.id, 128, 176, (g, e, w, h, rnd) => plaque(s, g, e, w, h, rnd));
  }
  for (const s of C.NEON[region]) {
    const d = neon[s.id];
    const aspect = (d.box.x1 - d.box.x0) / (d.box.y1 - d.box.y0);
    const h = 112, w = Math.min(320, Math.round(h * aspect));
    add(`halo_${s.id}`, w, h, (g) => halo(s, d, g, w, h), true);
  }
  return list;
}

// MaxRects, biggest first, best short-side fit
function pack(list) {
  const order = [...list].sort((a, b) => Math.max(b.w, b.h) - Math.max(a.w, a.h) || b.w * b.h - a.w * a.h);
  let free = [{ x: 0, y: 0, w: SIZE, h: MAXH }], used = 0;
  for (const c of order) {
    const w = c.w + 2 * PAD, h = c.h + 2 * PAD;
    let best = null, score = Infinity;
    for (const f of free) {
      if (f.w < w || f.h < h) continue;
      const s = f.y * 4 + Math.min(f.w - w, f.h - h);
      if (s < score) { score = s; best = f; }
    }
    if (!best) throw new Error(`atlas overflow at ${c.id} (${order.indexOf(c)}/${order.length})`);
    const r = { x: best.x, y: best.y, w, h };
    c.x = r.x + PAD; c.y = r.y + PAD;
    used = Math.max(used, r.y + h);
    const next = [];
    for (const f of free) {
      if (r.x >= f.x + f.w || r.x + r.w <= f.x || r.y >= f.y + f.h || r.y + r.h <= f.y) { next.push(f); continue; }
      if (r.x > f.x) next.push({ x: f.x, y: f.y, w: r.x - f.x, h: f.h });
      if (r.x + r.w < f.x + f.w) next.push({ x: r.x + r.w, y: f.y, w: f.x + f.w - r.x - r.w, h: f.h });
      if (r.y > f.y) next.push({ x: f.x, y: f.y, w: f.w, h: r.y - f.y });
      if (r.y + r.h < f.y + f.h) next.push({ x: f.x, y: r.y + r.h, w: f.w, h: f.y + f.h - r.y - r.h });
    }
    free = next.filter((a, i) => !next.some((b, j) => j !== i && a.x >= b.x && a.y >= b.y && a.x + a.w <= b.x + b.w && a.y + a.h <= b.y + b.h && (j < i || a.w * a.h < b.w * b.h)));
  }
  return used;
}

// copies a cell into the sheet, stretching its border into the padding so mipmaps do not bleed
function blit(g, src, x, y, w, h, alpha) {
  if (!alpha) {
    const P = PAD;
    g.drawImage(src, 0, 0, w, 1, x, y - P, w, P); g.drawImage(src, 0, h - 1, w, 1, x, y + h, w, P);
    g.drawImage(src, 0, 0, 1, h, x - P, y, P, h); g.drawImage(src, w - 1, 0, 1, h, x + w, y, P, h);
    for (const [sx, sy, dx, dy] of [[0, 0, x - P, y - P], [w - 1, 0, x + w, y - P], [0, h - 1, x - P, y + h], [w - 1, h - 1, x + w, y + h]]) g.drawImage(src, sx, sy, 1, 1, dx, dy, P, P);
  }
  g.drawImage(src, x, y);
}

// characters that the painted font does not contain would silently come from a system font
function coverage() {
  const [, g] = cv(80, 80);
  const shot = (ch, font) => {
    g.clearRect(0, 0, 80, 80); g.font = `48px ${font}`; g.fillStyle = '#000'; g.textBaseline = 'middle'; g.textAlign = 'center';
    g.fillText(ch, 40, 40);
    return g.getImageData(0, 0, 80, 80).data.join();
  };
  const missing = [];
  for (const [font, chars] of Object.entries(used)) {
    for (const ch of chars) {
      if (shot(ch, `f_${font}, monospace`) === shot(ch, 'monospace') && shot(ch, `f_${font}, serif`) === shot(ch, 'serif')) missing.push(`${font}:${ch}`);
    }
  }
  return missing;
}

window.bake = async (fonts) => {
  for (const [key, b64] of Object.entries(fonts)) {
    const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    const face = new FontFace(`f_${key}`, bytes.buffer);
    await face.load();
    document.fonts.add(face);
  }
  await document.fonts.ready;
  const neon = {};
  for (const region of REGIONS) for (const s of C.NEON[region]) neon[s.id] = traceNeon(s, icon, note);

  const pages = {};
  for (const region of REGIONS) {
    const list = cellList(region, neon);
    const used = pack(list), height = Math.ceil(used / 128) * 128;
    const [color, g] = cv(SIZE, height), [emis, x] = cv(SIZE, height);
    rect(x, '#000', 0, 0, SIZE, height);
    const cells = {};
    for (const c of list) {
      const [cc, cg] = cv(c.w, c.h), [ec, eg] = cv(c.w, c.h);
      c.draw(cg, eg, c.w, c.h, rng(c.id));
      blit(g, cc, c.x, c.y, c.w, c.h, c.alpha);
      blit(x, ec, c.x, c.y, c.w, c.h, c.alpha);
      cells[c.id] = [c.x, c.y, c.w, c.h];
    }
    pages[region] = { color: color.toDataURL('image/png'), emis: emis.toDataURL('image/png'), cells, height, used };
  }
  // the destinations' road signs: one sheet per country, no glow (their sheeting only reflects)
  const paintPlaces = placeCells({ text, rect, poly, line, disc, linear, noise, weatherDirt, shapeFill, pictogram, arrow });
  for (const cc of COUNTRIES) {
    const list = [];
    const add = (id, w, h, draw, alpha = false) => list.push({ id, w, h, draw, alpha });
    for (const [name, w, h] of [['white', 40, 40], ['shadow', 128, 128]]) add(name, w, h, (g) => FX[name](g, w, h), name !== 'white');
    paintPlaces(cc, add);
    const used = pack(list), height = Math.ceil(used / 128) * 128;
    const [color, g] = cv(SIZE, height);
    const cells = {};
    for (const c of list) {
      const [cc2, cg] = cv(c.w, c.h), [, eg] = cv(c.w, c.h);
      c.draw(cg, eg, c.w, c.h, rng(c.id));
      blit(g, cc2, c.x, c.y, c.w, c.h, c.alpha);
      cells[c.id] = [c.x, c.y, c.w, c.h];
    }
    pages[`rd_${cc}`] = { color: color.toDataURL('image/png'), emis: null, cells, height, used };
  }
  return { pages, neon, missing: coverage() };
};
