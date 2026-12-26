// Street furniture, pavements, kerbs, crossings, signs, lamps and roadside barriers for the
// four countries. Self-contained: it streams its own 80 m chunks around the car, follows the
// floating origin and disposes what it drops.
//
//   const props = new StreetProps(scene);              // loads its models in the background
//   props.update(s, origin)  every frame;  props.setNight(night, wet)
//
// It notices by itself when the region or scenery changes, and stays empty on a destination that
// brings its own roadside (place.custom). Town pavements step back around parking bays.
// If another module draws the kerbs, paving and crossings (roadsurface.js), pass it in:
//   new StreetProps(scene, { surface: { walkY, crossingsBetween } })
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { roadX, roadY, ROAD_HALF, biomeAt, groundY, hash } from './road.js';
import { region, place as chosen, REGIONS, plateSpeed } from './regions.js';
import { PARKING, bayEdge, bayBreaks, parkingBay } from './parking.js';
import * as weather from './weather.js';
import { loadPropAssets } from './props-assets.js';

const CHUNK = 80;
const BEHIND = 2, AHEAD = 12; // pavements and lamps
const NEAR = 4;               // chunks ahead that get furniture
const CROSSING_EVERY = 240;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const WHITE = new THREE.Color('#ffffff');
const timber = new THREE.Color('#9c8a78');
const lerp = (a, b, t) => a + (b - a) * t;
const clamp01 = (t) => Math.min(1, Math.max(0, t));
const JP = '"Hiragino Kaku Gothic ProN","Yu Gothic","Meiryo","Noto Sans JP",IPAGothic,sans-serif';
const SANS = '"Helvetica Neue",Arial,"Liberation Sans",sans-serif';

// world.js draws the land as a coarse mesh; stand things on that surface, not on the formula.
const OFFSETS = [-600, -300, -150, -90, -60, -48, -42, -36, -30, -25, -20, -14, -10, -7.6, -ROAD_HALF, ROAD_HALF, 7.6, 10, 14, 20, 25, 30, 36, 42, 48, 60, 90, 130, 180, 260, 400, 600];
const STEP = 20;
function surfaceY(s, d) {
  const step = CHUNK / STEP, s1 = Math.floor(s / step) * step, ts = (s - s1) / step;
  let j = 0;
  while (j < OFFSETS.length - 2 && d > OFFSETS[j + 1]) j++;
  const d0 = OFFSETS[j], d1 = OFFSETS[j + 1], td = clamp01((d - d0) / (d1 - d0));
  const at = (a, b) => (Math.abs(b) <= ROAD_HALF ? roadY(a) - 0.05 : groundY(a, b));
  const near = lerp(at(s1, d0), at(s1, d1), td);
  const far = lerp(at(s1 + step, d0), at(s1 + step, d1), td);
  return lerp(near, far, ts);
}
const isCity = (s) => biomeAt(s)[1] > 0.5;
const isCoast = (s) => biomeAt(s)[0] > 0.5;
const isHills = (s) => biomeAt(s)[2] > 0.5;

// seaside footway on the landward side: distances from the middle of the road
const INLAND = { usa: [10.2, 14, 17.8], europe: [9.3, 11, 13.2], japan: [8.7, 10, 11.3] };
// set by StreetProps when another module lays the town's kerbs and paving
let surface = null;

// Distance of the next zebra crossing at or after s, if it falls in a town.
export function crossingAt(s) {
  if (surface?.crossingsBetween) return surface.crossingsBetween(s, s + CROSSING_EVERY)[0] ?? null;
  const c = Math.ceil((s - 96) / CROSSING_EVERY) * CROSSING_EVERY + 96;
  return isCity(c) ? c : null;
}

// Height of the walking surface; people should stand on this.
export function pavementY(s, d) {
  const a = Math.abs(d);
  const edge = isCity(s) ? bayEdge(s, d) : ROAD_HALF, step = edge - ROAD_HALF; // the kerb steps out along a parking bay
  if (a <= edge) return roadY(s);
  if (surface && isCity(s)) return surface.walkY(s, d);
  if (a <= 7.3 + step) return roadY(s) + 0.07;
  if (isCity(s) && a < 8.6 + step) return Math.max(surfaceY(s, d) + 0.02, lerp(roadY(s) + 0.05, roadY(s) - 0.235, (a - 7.3 - step) / 1.3));
  const walk = INLAND[region().id];
  const promenade = isCoast(s) && !isCity(s) && ((d <= -8.3 && d >= -12.4) || (walk && d >= walk[0] && d <= walk[walk.length - 1]));
  return surfaceY(s, d) + (isCity(s) ? 0.026 : promenade ? 0.03 : 0);
}

/* ================================== atlas ====================================== */
const W = 2048, H = 1536;
// solid and textured swatches: colour, roughness, metalness
const SWATCHES = {
  concrete: ['#9b9891', 0.92, 0], kerb: ['#b4b1a9', 0.85, 0], paint: ['#e8e6df', 0.55, 0], black: ['#17181a', 0.5, 0.35],
  grey: ['#6c7075', 0.55, 0.3], galv: ['#a9aeb2', 0.42, 0.85], steel: ['#c9ccce', 0.28, 1], green: ['#1f3a2c', 0.45, 0.35],
  usBlue: ['#1d3f7a', 0.38, 0.45], red: ['#b3241c', 0.35, 0.35], euYellow: ['#e3b514', 0.4, 0.3], brown: ['#5a4430', 0.6, 0.2],
  cream: ['#d9d5c6', 0.5, 0.25], yellow: ['#e8b81c', 0.45, 0.2], orange: ['#e2661a', 0.45, 0.2], rubber: ['#202122', 0.95, 0],
  soil: ['#3b2d20', 1, 0], white: ['#f2f2ee', 0.45, 0.1], leaf: ['#3f5a2a', 0.85, 0], dark: ['#2b2f34', 0.35, 0.5],
  mirror: ['#dfe6ea', 0.04, 1], tactile: ['#d9a513', 0.8, 0], chrome: ['#e8ebee', 0.12, 1], rust: ['#7a5038', 0.85, 0.4],
};
// these glow: colour, emission
const GLOWS = { lamp: ['#fff0cf', '#ffd9a0'], lampCool: ['#eef6ff', '#dcecff'] };
const SIGNALS = {
  sigRed: ['#ff3326', '#ff2a1a'], sigGreen: ['#35ffb0', '#22e89a'],
  redOff: ['#3a0d0a', '#000000'], ambOff: ['#3a2a08', '#000000'], reflect: ['#ff5a30', '#551408'], reflectW: ['#f4f4ea', '#3a3a34'],
};

const SIGNS = {
  usa: {
    speed: ['rect', 0.62, 0.78, (g, t, v) => { plate(g, '#f6f6f1', '#111'); t('SPEED', 96, 42, 36); t('LIMIT', 96, 78, 36); t(v, 96, 140, 86); }],
    noPark: ['rect', 0.34, 0.5, (g, t) => { plate(g, '#f6f6f1', '#b3241c'); ring(g, 96, 72, 46, '#b3241c', 12); t('P', 96, 74, 62, '#111'); slash(g, 96, 72, 46, '#b3241c', 12); t('NO PARKING', 96, 150, 24, '#b3241c'); }],
    street: ['rect', 1.05, 0.24, (g, t) => { plate(g, '#0f6b3c', '#f4f4ee', 0, 72, 192, 48); t('PELICAN AVE', 96, 97, 24, '#fff'); }],
    street2: ['rect', 1.05, 0.24, (g, t) => { plate(g, '#0f6b3c', '#f4f4ee', 0, 72, 192, 48); t('MARLIN ST', 96, 97, 26, '#fff'); }],
    warn: ['diamond', 0.95, 0.95, (g, t) => { g.fillStyle = '#f2b61c'; g.fillRect(0, 0, 192, 192); poly(g, [[96, 8], [184, 96], [96, 184], [8, 96]], null, '#111', 6); t('FALLING', 96, 82, 28); t('ROCKS', 96, 114, 28); }],
    guide: ['rect', 2.2, 1.1, (g, t) => { plate(g, '#0f6b3c', '#f4f4ee', 0, 48, 192, 96); t('COPPER MESA 12', 96, 80, 19, '#fff'); t('PELICAN BAY 31', 96, 112, 19, '#fff'); }],
    bus: ['rect', 0.42, 0.5, (g, t) => { plate(g, '#f6f6f1', '#1d3f7a'); t('BUS', 96, 70, 56, '#1d3f7a'); t('STOP', 96, 128, 50, '#1d3f7a'); }],
    // the round blue marker of the storm roads that lead off the beaches
    evac: ['circle', 0.62, 0.62, (g, t) => { disc(g, '#14539a', '#f4f4ee', 8); t('HURRICANE', 96, 46, 23, '#fff'); swirl(g, 96, 96, 30, '#fff'); t('EVACUATION', 96, 144, 20, '#fff'); t('ROUTE', 96, 167, 20, '#fff'); }],
    beach: ['rect', 0.66, 0.66, (g, t) => { plate(g, '#6a4526', '#f4f0e4'); surf(g, 96, 62, '#f4f0e4'); t('BEACH', 96, 118, 40, '#fff'); t('ACCESS', 96, 156, 34, '#fff'); }],
    turtle: ['diamond', 0.9, 0.9, (g) => { g.fillStyle = '#f2b61c'; g.fillRect(0, 0, 192, 192); poly(g, [[96, 8], [184, 96], [96, 184], [8, 96]], null, '#111', 6); walker(g, 96, 100); }],
  },
  europe: {
    speed: ['circle', 0.66, 0.66, (g, t, v) => { disc(g, '#fff', '#c3211a', 24); t(v, 96, 100, 80); }],
    noPark: ['circle', 0.56, 0.56, (g) => { disc(g, '#1c4f9c', '#c3211a', 20); slash(g, 96, 96, 80, '#c3211a', 18); }],
    street: ['rect', 0.9, 0.36, (g, t) => { plate(g, '#1d3f7a', '#e9efe2', 0, 58, 192, 76); t('RUE DES', 96, 82, 24, '#fff'); t('TILLEULS', 96, 112, 28, '#fff'); }],
    street2: ['rect', 0.9, 0.36, (g, t) => { plate(g, '#1d3f7a', '#e9efe2', 0, 58, 192, 76); t('QUAI DU', 96, 82, 24, '#fff'); t('VIEUX PORT', 96, 112, 24, '#fff'); }],
    warn: ['triangle', 0.95, 0.83, (g) => { triangle(g, '#fff', '#c3211a'); rocks(g); }],
    guide: ['rect', 1.6, 0.8, (g, t) => { plate(g, '#f6f6f1', '#111', 0, 48, 192, 96); t('CENTRE-VILLE', 96, 80, 24); t('PLAGE  2 km', 96, 116, 22, '#7a4a1c'); }],
    bus: ['rect', 0.45, 0.45, (g, t) => { plate(g, '#1c4f9c', '#fff'); t('ARRÊT', 96, 72, 40, '#fff'); t('BUS', 96, 128, 52, '#fff'); }],
  },
  japan: {
    speed: ['circle', 0.64, 0.64, (g, t, v) => { disc(g, '#fff', '#c3211a', 22); t(v, 96, 100, 82, '#1c3f8c'); }],
    noPark: ['circle', 0.56, 0.56, (g, t) => { disc(g, '#1c4f9c', '#c3211a', 22); slash(g, 96, 96, 80, '#c3211a', 18); t('駐車禁止', 96, 150, 24, '#fff', JP); }],
    stop: ['inverted', 0.82, 0.72, (g, t) => { g.fillStyle = '#c3211a'; g.fillRect(0, 0, 192, 192); poly(g, [[8, 14], [184, 14], [96, 180]], null, '#fff', 5); t('止まれ', 96, 62, 40, '#fff', JP); }],
    guide: ['rect', 2.2, 1.1, (g, t) => { plate(g, '#14529c', '#f4f4ee', 0, 48, 192, 96); t('湘南海岸  3km', 96, 74, 24, '#fff', JP); t('Shonan Coast', 96, 100, 15, '#fff'); t('富士山 12km', 96, 126, 22, '#fff', JP); }],
    warn: ['diamond', 0.9, 0.9, (g, t) => { g.fillStyle = '#f2b61c'; g.fillRect(0, 0, 192, 192); poly(g, [[96, 8], [184, 96], [96, 184], [8, 96]], null, '#111', 6); t('落石', 96, 76, 38, '#111', JP); t('注意', 96, 120, 38, '#111', JP); }],
    curve: ['rect', 0.6, 0.6, (g, t) => { plate(g, '#f2b61c', '#111'); t('急カーブ', 96, 68, 38, '#111', JP); t('速度落せ', 96, 126, 38, '#111', JP); }],
    bear: ['rect', 0.6, 0.6, (g, t) => { plate(g, '#f2d21c', '#111'); t('熊出没', 96, 66, 46, '#b3241c', JP); t('注意', 96, 130, 56, '#111', JP); }],
    bus: ['circle', 0.45, 0.45, (g, t) => { disc(g, '#f4f4ee', '#14529c', 16); t('バス停', 96, 100, 44, '#14529c', JP); }],
    // how high the ground stands above the sea: on every few poles along a Japanese shore
    sea: ['rect', 0.5, 0.62, (g, t) => { plate(g, '#1457a8', '#f4f4ee'); t('ここは', 96, 30, 28, '#fff', JP); t('海抜', 96, 68, 38, '#fff', JP); t('3.2m', 96, 118, 56, '#fff'); surf(g, 96, 160, '#fff'); }],
    street: ['rect', 1.0, 0.3, (g, t) => { plate(g, '#14529c', '#f4f4ee', 0, 66, 192, 60); t('海岸通り', 96, 90, 28, '#fff', JP); t('Kaigan-dori', 96, 116, 14, '#fff'); }],
  },
  iceland: {
    speed: ['circle', 0.66, 0.66, (g, t, v) => { disc(g, '#f4c51c', '#c3211a', 22); t(v, 96, 100, 80); }],
    warn: ['triangle', 0.95, 0.83, (g) => { triangle(g, '#f4c51c', '#c3211a'); rocks(g); }],
    guide: ['rect', 1.9, 0.95, (g, t) => { plate(g, '#f4c51c', '#111', 0, 48, 192, 96); t('Vík  42', 96, 80, 30); t('Reykjavík  12', 96, 116, 24); }],
    bridge: ['rect', 0.9, 0.45, (g, t) => { plate(g, '#f4c51c', '#111', 0, 48, 192, 96); t('Einbreið brú', 96, 98, 28); }],
    gravel: ['rect', 0.9, 0.45, (g, t) => { plate(g, '#f4c51c', '#111', 0, 48, 192, 96); t('Malbik endar', 96, 98, 28); }],
    street: ['rect', 1.0, 0.25, (g, t) => { plate(g, '#f4f4ee', '#111', 0, 72, 192, 48); t('Hafnargata', 96, 98, 28); }],
    bus: ['rect', 0.45, 0.45, (g, t) => { plate(g, '#1c4f9c', '#fff'); t('Bið-', 96, 70, 46, '#fff'); t('stöð', 96, 128, 46, '#fff'); }],
    noPark: ['circle', 0.56, 0.56, (g) => { disc(g, '#1c4f9c', '#c3211a', 20); slash(g, 96, 96, 80, '#c3211a', 18); }],
  },
};

// what stands by the road on each shore and out in the country: falling rocks only where there are cliffs
const SHORE_SIGNS = { usa: ['speed', 'evac', 'beach', 'turtle', 'noPark'], europe: ['speed', 'warn', 'noPark'], japan: ['speed', 'sea', 'curve', 'noPark'], iceland: ['speed', 'warn', 'noPark'] };
const OPEN_SIGNS = { usa: ['speed', 'warn'], europe: ['speed', 'warn'], japan: ['speed', 'warn', 'curve', 'bear'], iceland: ['speed', 'warn', 'bridge', 'gravel'] };

function plate(g, fill, edge, x = 0, y = 0, w = 192, h = 192) {
  g.fillStyle = fill; g.fillRect(x, y, w, h);
  g.strokeStyle = edge; g.lineWidth = 5; g.strokeRect(x + 6, y + 6, w - 12, h - 12);
}
function poly(g, pts, fill, stroke, width) {
  g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath();
  if (fill) { g.fillStyle = fill; g.fill(); }
  if (stroke) { g.strokeStyle = stroke; g.lineWidth = width; g.stroke(); }
}
function ring(g, x, y, r, colour, width) { g.strokeStyle = colour; g.lineWidth = width; g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke(); }
function slash(g, x, y, r, colour, width) {
  g.strokeStyle = colour; g.lineWidth = width; g.beginPath();
  g.moveTo(x - r * 0.7, y - r * 0.7); g.lineTo(x + r * 0.7, y + r * 0.7); g.stroke();
}
function disc(g, fill, edge, width) {
  g.fillStyle = fill; g.fillRect(0, 0, 192, 192);
  ring(g, 96, 96, 96 - width / 2 - 4, edge, width);
  ring(g, 96, 96, 94, '#e8e8e2', 4);
}
function triangle(g, fill, edge) {
  g.fillStyle = edge; g.fillRect(0, 0, 192, 192);
  poly(g, [[96, 36], [164, 170], [28, 170]], fill);
}
// a storm's eye with its two arms
function swirl(g, x, y, r, colour) {
  g.strokeStyle = colour; g.lineWidth = r * 0.24; g.lineCap = 'round';
  for (const a of [0, Math.PI]) { g.beginPath(); g.arc(x + Math.cos(a) * r * 0.32, y + Math.sin(a) * r * 0.32, r * 0.66, a - 2.5, a + 0.35); g.stroke(); }
  disc2(g, x, y, r * 0.2, colour);
}
function disc2(g, x, y, r, colour) { g.fillStyle = colour; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
// two lines of swell
function surf(g, x, y, colour) {
  g.strokeStyle = colour; g.lineWidth = 7; g.lineCap = 'round';
  for (const dy of [-9, 9]) {
    g.beginPath(); g.moveTo(x - 52, y + dy);
    for (let i = 0; i < 4; i++) g.quadraticCurveTo(x - 39 + i * 26, y + dy - 14, x - 26 + i * 26, y + dy);
    g.stroke();
  }
}
// a person on a crossing
function walker(g, x, y) {
  disc2(g, x + 4, y - 44, 11, '#111');
  g.strokeStyle = '#111'; g.lineCap = 'round'; g.lineJoin = 'round';
  g.lineWidth = 17; g.beginPath(); g.moveTo(x, y - 24); g.lineTo(x - 4, y + 6); g.stroke();
  g.lineWidth = 12; g.beginPath(); g.moveTo(x - 4, y + 6); g.lineTo(x - 24, y + 42); g.moveTo(x - 4, y + 6); g.lineTo(x + 14, y + 22); g.lineTo(x + 18, y + 46); g.stroke();
  g.lineWidth = 9; g.beginPath(); g.moveTo(x - 1, y - 20); g.lineTo(x - 22, y - 2); g.moveTo(x - 1, y - 20); g.lineTo(x + 20, y - 6); g.stroke();
}
function rocks(g) {
  poly(g, [[60, 162], [92, 96], [112, 128], [124, 114], [138, 162]], '#181818');
  for (const [x, y, r] of [[118, 92, 8], [132, 120, 6], [106, 74, 5]]) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
}

// bus shelter posters: paper, ink, headline, line under it (original artwork)
const POSTERS = {
  usa: [['#10343f', '#f4d9a0', 'SUMMER', 'by the sea'], ['#5b1f2a', '#fbe6d4', 'CITY', 'jazz nights']],
  europe: [['#10343f', '#f4d9a0', 'ÉTÉ', 'au bord de l’eau'], ['#5b1f2a', '#fbe6d4', 'JAZZ', 'nuits d’automne']],
  japan: [['#e8e2d2', '#27483a', '山の水', 'さわやか'], ['#5b1f2a', '#fbe6d4', '夏まつり', '海の夕べ']],
  iceland: [['#1b2440', '#b8e6ff', 'NORÐUR', 'ljósin'], ['#10343f', '#f4d9a0', 'SUMAR', 'við sjóinn']],
};

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return [c, c.getContext('2d')];
}

function paintAtlas(img, id, limit) {
  const [map, g] = makeCanvas(W, H), [arm, a] = makeCanvas(W, H), [nor, n] = makeCanvas(W, H), [emi, e] = makeCanvas(W, H);
  a.fillStyle = 'rgb(255,200,0)'; a.fillRect(0, 0, W, H);
  n.fillStyle = 'rgb(128,128,255)'; n.fillRect(0, 0, W, H);
  e.fillStyle = '#000'; e.fillRect(0, 0, W, H);
  g.drawImage(img.atlas_diff, 0, 0); a.drawImage(img.atlas_arm, 0, 0); n.drawImage(img.atlas_nor, 0, 0);
  const rect = {};
  // scanned stone and timber, large enough to read as texture
  [['drystone', 0, 1024], ['planks', 384, 1024]].forEach(([name, x, y]) => {
    g.drawImage(img[`${name}_diff`], x, y, 384, 384);
    n.drawImage(img[`${name}_nor`], x, y, 384, 384);
    a.fillStyle = 'rgb(255,225,0)'; a.fillRect(x, y, 384, 384);
    rect[name] = [x + 4, y + 4, 376, 376];
  });
  let i = 0;
  const swatch = (name, colour, rough, metal, glow) => {
    const x = 1280 + (i % 12) * 64, y = Math.floor(i / 12) * 64;
    g.fillStyle = colour; g.fillRect(x, y, 64, 64);
    a.fillStyle = `rgb(255,${rough * 255 | 0},${metal * 255 | 0})`; a.fillRect(x, y, 64, 64);
    if (glow) { e.fillStyle = glow; e.fillRect(x, y, 64, 64); }
    rect[name] = [x + 24, y + 24, 16, 16];
    i++;
  };
  for (const [name, [c, r, m]] of Object.entries(SWATCHES)) swatch(name, c, r, m);
  for (const [name, [c, glow]] of Object.entries(GLOWS)) swatch(name, c, 0.25, 0, glow);
  for (const [name, [c, glow]] of Object.entries(SIGNALS)) swatch(name, c, 0.25, 0, glow);
  // one tactile guide tile: four rounded bars along the walking direction, with its joint
  g.fillStyle = '#8d7a45'; g.fillRect(800, 1040, 128, 128);
  g.fillStyle = '#c09a2c'; g.fillRect(804, 1044, 120, 120);
  for (let k = 0; k < 4; k++) {
    g.fillStyle = '#80661d'; g.fillRect(818 + k * 27, 1052, 14, 104);
    g.fillStyle = '#d9b445'; g.fillRect(815 + k * 27, 1052, 12, 102);
  }
  a.fillStyle = 'rgb(255,205,0)'; a.fillRect(800, 1040, 128, 128);
  rect.guideTile = [801, 1041, 126, 126];

  Object.entries(SIGNS[id]).forEach(([name, [, , , draw]], k) => {
    const x = 1280 + (k % 4) * 192, y = 256 + Math.floor(k / 4) * 192;
    for (const c of [g, a]) { c.save(); c.translate(x, y); c.beginPath(); c.rect(0, 0, 192, 192); c.clip(); }
    const text = (str, cx, cy, size, colour = '#111', font = SANS) => {
      g.fillStyle = colour; g.font = `bold ${size}px ${font}`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(str, cx, cy, 176);
    };
    a.fillStyle = 'rgb(255,110,40)'; a.fillRect(0, 0, 192, 192);
    draw(g, text, limit);
    g.restore(); a.restore();
    rect[`sign_${name}`] = [x + 1, y + 1, 190, 190];
  });
  // bus shelter posters, lit from behind at night
  POSTERS[id].forEach(([bg, fg, big, small], k) => {
    const pale = bg.startsWith('#e8'), jp = id === 'japan';
    const x = 1280 + k * 192, y = 1152;
    const gr = g.createLinearGradient(x, y, x, y + 288);
    gr.addColorStop(0, bg); gr.addColorStop(1, '#0b0c10');
    g.fillStyle = pale ? bg : gr; g.fillRect(x, y, 192, 288);
    g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `bold 44px ${jp ? JP : 'Georgia, serif'}`; g.fillText(big, x + 96, y + 52, 176);
    g.font = `italic 26px ${jp ? JP : 'Georgia, serif'}`; g.fillText(small, x + 96, y + 94, 176);
    for (let j = 0; j < 4; j++) {
      g.fillStyle = `hsla(${(k * 80 + j * 35) % 360},55%,${40 + j * 9}%,.9)`;
      g.beginPath(); g.moveTo(x, y + 190 + j * 24);
      for (let px = 0; px <= 192; px += 24) g.lineTo(x + px, y + 185 + j * 24 + Math.sin(px / 30 + j * 2 + k) * 16);
      g.lineTo(x + 192, y + 288); g.lineTo(x, y + 288); g.fill();
    }
    e.globalAlpha = 0.55; e.drawImage(map, x, y, 192, 288, x, y, 192, 288); e.globalAlpha = 1;
    a.fillStyle = 'rgb(255,40,0)'; a.fillRect(x, y, 192, 288);
    rect[`poster${k}`] = [x + 2, y + 2, 188, 284];
  });
  const make = (c, srgb) => {
    const t = new THREE.CanvasTexture(c);
    t.flipY = false;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  };
  // colour at full size, the other layers at half
  const half = (c) => {
    const [s, ctx] = makeCanvas(W / 2, H / 2);
    ctx.drawImage(c, 0, 0, W / 2, H / 2);
    c.width = c.height = 1;
    return s;
  };
  return { rect, map: make(map, true), arm: make(half(arm), false), normal: make(half(nor), false), emissive: make(half(emi), true) };
}

/* ================================== meshing ==================================== */
const templates = new Map();
function template(key, make) {
  let t = templates.get(key);
  if (!t) {
    const g = make();
    const position = g.attributes.position.array, normal = g.attributes.normal.array, uv = g.attributes.uv.array;
    const index = g.index ? g.index.array : Array.from({ length: position.length / 3 }, (_, i) => i);
    t = { position, normal, uv, index };
    templates.set(key, t);
  }
  return t;
}
const boxT = (w, h, d, bevel) => template(`b${w},${h},${d},${bevel}`, () => (bevel
  ? new RoundedBoxGeometry(w, h, d, 1, bevel) : new THREE.BoxGeometry(w, h, d)));
const cylT = (r0, r1, h, n, open) => template(`c${r0},${r1},${h},${n},${open}`, () => new THREE.CylinderGeometry(r1, r0, h, n, 1, open));
const torusT = (r, tube, arc) => template(`t${r},${tube},${arc}`, () => new THREE.TorusGeometry(r, tube, 6, 14, arc));
const sphereT = (r) => template(`s${r}`, () => new THREE.SphereGeometry(r, 10, 7));

const _m = new THREE.Matrix4(), _m2 = new THREE.Matrix4(), _n = new THREE.Matrix3(), _p = V(), _q = new THREE.Quaternion(), _e = new THREE.Euler();
const frame = (x, y, z, ry = 0, scale = 1) => new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), V(scale, scale, scale));

class Mesher {
  constructor(atlas) { this.atlas = atlas; this.p = []; this.n = []; this.u = []; this.c = []; this.i = []; }

  raw(position, normal, uvs, index, matrix, tint = WHITE) {
    const base = this.p.length / 3;
    _n.getNormalMatrix(matrix);
    for (let k = 0; k < position.length; k += 3) {
      _p.set(position[k], position[k + 1], position[k + 2]).applyMatrix4(matrix);
      this.p.push(_p.x, _p.y, _p.z);
      _p.set(normal[k], normal[k + 1], normal[k + 2]).applyMatrix3(_n).normalize();
      this.n.push(_p.x, _p.y, _p.z);
      this.c.push(tint.r, tint.g, tint.b);
    }
    for (let k = 0; k < uvs.length; k++) this.u.push(uvs[k]);
    for (let k = 0; k < index.length; k++) this.i.push(base + index[k]);
  }

  // a primitive placed in the frame f, painted with the swatch or atlas cell `name`
  put(t, f, x, y, z, name, { rx = 0, ry = 0, rz = 0, tint, sx = 1, sy = 1, sz = 1 } = {}) {
    _q.setFromEuler(_e.set(rx, ry, rz));
    _m.compose(_p.set(x, y, z), _q, V(sx, sy, sz));
    _m2.multiplyMatrices(f, _m);
    const [rxp, ryp, rw, rh] = this.atlas.rect[name];
    const uvs = new Array(t.uv.length);
    for (let k = 0; k < uvs.length; k += 2) {
      uvs[k] = (rxp + clamp01(t.uv[k]) * rw) / W;
      uvs[k + 1] = (ryp + (1 - clamp01(t.uv[k + 1])) * rh) / H;
    }
    this.raw(t.position, t.normal, uvs, t.index, _m2.clone(), tint);
    return this;
  }

  // box with its bottom centre at (x, y, z)
  box(f, x, y, z, w, h, d, name, o, bevel = 0) { return this.put(boxT(w, h, d, bevel), f, x, y + h / 2, z, name, o); }

  cyl(f, x, y, z, r, h, name, { r1 = r, n = 10, open = false, ...o } = {}) {
    return this.put(cylT(r, r1, h, n, open), f, x, y + h / 2, z, name, o);
  }

  // cylinder between two points of the frame
  rod(f, a, b, r, name, n = 6) {
    const dir = V().subVectors(b, a), len = dir.length();
    _q.setFromUnitVectors(V(0, 1, 0), dir.normalize());
    _e.setFromQuaternion(_q);
    return this.put(cylT(r, r, 1, n, false), f, (a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2, name, { rx: _e.x, ry: _e.y, rz: _e.z, sy: len });
  }

  // a scanned model, uv already in the shipped atlas
  model(mesh, f, x = 0, y = 0, z = 0, { ry = 0, scale = 1, tint, name } = {}) {
    _q.setFromEuler(_e.set(0, ry, 0));
    _m.compose(_p.set(x, y, z), _q, V(scale, scale, scale));
    _m2.multiplyMatrices(f, _m);
    const uvs = new Array(mesh.uv.length);
    if (name) { // flat swatch instead of the scan
      const [rx, ry2, rw, rh] = this.atlas.rect[name];
      for (let k = 0; k < uvs.length; k += 2) { uvs[k] = (rx + rw / 2) / W; uvs[k + 1] = (ry2 + rh / 2) / H; }
    } else {
      for (let k = 0; k < uvs.length; k += 2) { uvs[k] = mesh.uv[k] * 1280 / W; uvs[k + 1] = mesh.uv[k + 1] * 1024 / H; }
    }
    this.raw(mesh.position, mesh.normal, uvs, mesh.index, _m2.clone(), tint);
    return this;
  }

  // flat convex polygon in the frame's x-y plane, facing +z, with a sign cell mapped over w x h
  face(f, pts, z, name, w, h, cy, flip = false) {
    const [rx, ry, rw, rh] = this.atlas.rect[name], position = [], normal = [], uvs = [], index = [];
    const cell = name.startsWith('sign_');
    for (const [px, py] of pts) {
      position.push(px, cy + py, z);
      normal.push(0, 0, flip ? -1 : 1);
      const u = cell ? 0.5 + px / w : 0.5, v = cell ? 0.5 - py / Math.max(w, h) : 0.5;
      uvs.push((rx + u * rw) / W, (ry + v * rh) / H);
    }
    for (let i = 1; i < pts.length - 1; i++) index.push(0, flip ? i + 1 : i, flip ? i : i + 1);
    this.raw(position, normal, uvs, index, f);
    return this;
  }

  mesh(material, { cast = true, receive = true } = {}) {
    if (!this.i.length) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setIndex(this.i);
    g.computeBoundingSphere();
    const m = new THREE.Mesh(g, material);
    m.castShadow = cast;
    m.receiveShadow = receive;
    return m;
  }
}

// outline of each sign shape, w x h, centred
function outline(shape, w, h) {
  const x = w / 2, y = h / 2;
  if (shape === 'circle') return Array.from({ length: 24 }, (_, i) => [Math.cos((i / 24) * 6.2832) * x, Math.sin((i / 24) * 6.2832) * y]);
  if (shape === 'diamond') return [[0, -y], [x, 0], [0, y], [-x, 0]];
  if (shape === 'triangle') return [[-x, -y], [x, -y], [0, y]];
  if (shape === 'inverted') return [[0, -y], [x, y], [-x, y]];
  return [[-x, -y], [x, -y], [x, y], [-x, y]];
}

/* ================================ street pieces ================================ */
// Each piece is built in its own frame: +z faces the road, y = 0 is the ground.
function bench(b, f) {
  for (const x of [-0.78, 0.78]) {
    b.box(f, x, 0, 0.17, 0.07, 0.45, 0.07, 'black');
    b.box(f, x, 0, -0.19, 0.07, 0.86, 0.07, 'black', { rx: -0.1 });
    b.box(f, x, 0.4, 0, 0.07, 0.06, 0.48, 'black');
    b.box(f, x, 0.6, 0.02, 0.06, 0.05, 0.42, 'black');
    b.box(f, x, 0.45, 0.18, 0.05, 0.17, 0.05, 'black');
  }
  for (const z of [0.17, 0.02, -0.13]) b.box(f, 0, 0.455, z, 1.82, 0.042, 0.125, 'planks', {}, 0.012);
  for (const y of [0.6, 0.76]) b.box(f, 0, y, -0.225 - (y - 0.6) * 0.12, 1.82, 0.12, 0.035, 'planks', { rx: -0.12 }, 0.012);
}
function bollard(b, f, name = 'black') {
  b.cyl(f, 0, 0, 0, 0.075, 0.82, name, { r1: 0.055 });
  b.put(sphereT(0.072), f, 0, 0.87, 0, name);
  b.cyl(f, 0, 0.68, 0, 0.068, 0.04, 'galv');
}
function meter(b, f) {
  b.cyl(f, 0, 0, 0, 0.035, 1.05, 'galv');
  b.box(f, 0, 1.05, 0, 0.22, 0.32, 0.14, 'dark', {}, 0.06);
  b.box(f, 0, 1.2, 0.072, 0.13, 0.1, 0.008, 'paint');
}
function bikeRack(b, f) {
  for (let i = 0; i < 4; i++) {
    const x = i * 0.6 - 0.9;
    b.cyl(f, x, 0, -0.3, 0.025, 0.55, 'galv', { n: 8 });
    b.cyl(f, x, 0, 0.3, 0.025, 0.55, 'galv', { n: 8 });
    b.put(torusT(0.3, 0.025, Math.PI), f, x, 0.55, 0, 'galv', { ry: Math.PI / 2 });
  }
}
function mailbox(b, f, id) {
  if (id === 'usa') { // blue collection box with a rounded hood
    for (const x of [-0.22, 0.22]) for (const z of [-0.2, 0.2]) b.box(f, x, 0, z, 0.05, 0.22, 0.05, 'usBlue');
    b.box(f, 0, 0.2, 0, 0.56, 0.72, 0.5, 'usBlue', {}, 0.035);
    b.put(cylT(0.25, 0.25, 0.56, 16, false), f, 0, 0.92, 0, 'usBlue', { rz: Math.PI / 2 });
    b.box(f, 0, 0.93, 0.245, 0.42, 0.05, 0.03, 'dark');
    b.box(f, 0, 0.62, 0.256, 0.3, 0.18, 0.006, 'paint');
  } else if (id === 'japan') { // round red pillar box
    b.cyl(f, 0, 0, 0, 0.2, 0.18, 'dark', { n: 16 });
    b.cyl(f, 0, 0.16, 0, 0.23, 1.05, 'red', { n: 20 });
    b.cyl(f, 0, 1.2, 0, 0.27, 0.09, 'red', { n: 20 });
    b.put(sphereT(0.25), f, 0, 1.28, 0, 'red', { sy: 0.34 });
    b.box(f, 0, 0.98, 0.222, 0.24, 0.035, 0.03, 'black');
    b.box(f, 0, 0.62, 0.228, 0.2, 0.24, 0.008, 'paint');
  } else {
    const c = id === 'iceland' ? 'red' : 'euYellow';
    b.box(f, 0, 0, 0, 0.09, 0.72, 0.09, 'dark');
    b.box(f, 0, 0.7, 0, 0.46, 0.62, 0.32, c, {}, 0.07);
    b.box(f, 0, 1.14, 0.162, 0.3, 0.035, 0.012, 'black');
    b.box(f, 0, 0.86, 0.163, 0.26, 0.17, 0.006, 'paint');
  }
}
function newsBoxes(b, f) {
  ['red', 'usBlue', 'green'].forEach((c, i) => {
    const x = (i - 1) * 0.55;
    b.box(f, x, 0, 0, 0.1, 0.22, 0.1, 'dark');
    b.box(f, x, 0.2, 0, 0.46, 0.86, 0.38, c, {}, 0.04);
    b.box(f, x, 0.62, 0.192, 0.34, 0.34, 0.006, 'chrome');
    b.box(f, x, 0.67, 0.196, 0.26, 0.24, 0.004, 'paint');
  });
}
function shelter(b, glass, f, poster) {
  for (const x of [-1.75, 1.75]) for (const z of [-0.6, 0.6]) b.box(f, x, 0, z, 0.08, 2.45, 0.08, 'dark', {}, 0.015);
  b.box(f, 0, 2.45, 0.08, 3.9, 0.11, 1.75, 'dark', {}, 0.04);
  b.box(f, 0, 2.43, 0.08, 3.7, 0.02, 1.55, 'galv');
  b.box(f, 0, 2.41, 0.3, 1.6, 0.02, 0.16, 'lampCool');
  for (let i = 0; i < 3; i++) {
    const x = -1.14 + i * 1.14;
    glass.box(f, x, 0.18, -0.6, 1.08, 2.05, 0.014, 'white');
    b.box(f, x + 0.57, 0.1, -0.6, 0.05, 2.25, 0.05, 'dark');
  }
  b.box(f, 0, 2.24, -0.6, 3.5, 0.06, 0.05, 'dark');
  b.box(f, 0, 0.14, -0.6, 3.5, 0.05, 0.05, 'dark');
  // lit advertising panel closing one end
  b.box(f, -1.75, 0.3, 0, 0.14, 1.95, 1.12, 'dark', {}, 0.02);
  const side = new THREE.Matrix4().makeRotationY(Math.PI / 2).premultiply(new THREE.Matrix4().makeTranslation(-1.67, 0, 0)).premultiply(f);
  const other = new THREE.Matrix4().makeRotationY(-Math.PI / 2).premultiply(new THREE.Matrix4().makeTranslation(-1.83, 0, 0)).premultiply(f);
  for (const m of [side, other]) posterFace(b, m, `poster${poster}`, 0.98, 1.75, 1.3);
  b.box(f, 0.2, 0.42, -0.34, 2.2, 0.06, 0.32, 'planks', {}, 0.012);
  for (const x of [-0.7, 1.1]) b.box(f, x, 0, -0.34, 0.07, 0.43, 0.24, 'black');
}
function posterFace(b, f, name, w, h, cy) {
  const [rx, ry, rw, rh] = b.atlas.rect[name], x = w / 2, y = h / 2;
  const position = [-x, cy - y, 0, x, cy - y, 0, x, cy + y, 0, -x, cy + y, 0];
  const uv = [rx / W, (ry + rh) / H, (rx + rw) / W, (ry + rh) / H, (rx + rw) / W, ry / H, rx / W, ry / H];
  b.raw(position, [0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], uv, [0, 1, 2, 0, 2, 3], f);
}
// pole with one or two plates; the faces look along +z of f
function signPost(b, f, id, names, height = 2.2) {
  let y = height;
  if (!names.every((n) => SIGNS[id][n])) return;
  const specs = names.map((n) => [n, SIGNS[id][n]]);
  const top = specs.reduce((a, [, s]) => a + s[2] + 0.06, height);
  b.cyl(f, 0, 0, -0.035, 0.032, top - 0.1, 'galv', { n: 8 });
  for (const [name, [shape, w, h]] of specs) {
    const pts = outline(shape, w, h);
    b.face(f, pts, 0.008, `sign_${name}`, w, h, y + h / 2);
    b.face(f, pts, -0.008, 'galv', w, h, y + h / 2, true);
    y += h + 0.06;
  }
}
// big direction board on two posts
function guideSign(b, f, id) {
  const [, w, h] = SIGNS[id].guide;
  for (const x of [-w * 0.32, w * 0.32]) b.cyl(f, x, 0, -0.06, 0.05, 2.1 + h, 'galv', { n: 8 });
  // the painted plate occupies the middle half of its square cell
  const [rx, ry, rw, rh] = b.atlas.rect.sign_guide, x = w / 2;
  const uv = [rx / W, (ry + rh * 0.75) / H, (rx + rw) / W, (ry + rh * 0.75) / H, (rx + rw) / W, (ry + rh * 0.25) / H, rx / W, (ry + rh * 0.25) / H];
  b.raw([-x, 2.1, 0.01, x, 2.1, 0.01, x, 2.1 + h, 0.01, -x, 2.1 + h, 0.01], [0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], uv, [0, 1, 2, 0, 2, 3], f);
  b.box(f, 0, 2.1, -0.012, w, h, 0.02, 'galv');
}
// street name blades: only the middle strip of the cell is painted
function nameBlade(b, f, id, name, y) {
  const [, w, h] = SIGNS[id][name], [rx, ry, rw, rh] = b.atlas.rect[`sign_${name}`];
  const half = (h / w) / 2;
  for (const [flip, z] of [[0, 0.012], [1, -0.012]]) {
    const xa = flip ? w / 2 : -w / 2, xb = -xa;
    const uv = [rx / W, (ry + rh * (0.5 + half)) / H, (rx + rw) / W, (ry + rh * (0.5 + half)) / H,
      (rx + rw) / W, (ry + rh * (0.5 - half)) / H, rx / W, (ry + rh * (0.5 - half)) / H];
    const nz = flip ? -1 : 1;
    b.raw([xa, y, z, xb, y, z, xb, y + h, z, xa, y + h, z], [0, 0, nz, 0, 0, nz, 0, 0, nz, 0, 0, nz], uv, [0, 1, 2, 0, 2, 3], f);
  }
}
// traffic lights: the heads face +z; `reach` puts an arm out over the road along -x
function signalHead(b, f, x, y, horizontal, body) {
  const dx = horizontal ? 0.3 : 0, dy = horizontal ? 0 : 0.3;
  b.box(f, x + dx, y - dy * 2 - 0.16, -0.02, horizontal ? 0.96 : 0.34, horizontal ? 0.36 : 0.96, 0.2, body, {}, 0.04);
  (horizontal ? ['sigGreen', 'ambOff', 'redOff'] : ['redOff', 'ambOff', 'sigGreen']).forEach((c, i) => {
    const px = x + (horizontal ? i * 0.3 : 0), py = y + 0.02 - (horizontal ? 0 : i * 0.3);
    b.put(cylT(0.1, 0.1, 0.02, 14, false), f, px, py, 0.085, c, { rx: Math.PI / 2 });
    b.put(torusT(0.115, 0.018, Math.PI), f, px, py, 0.13, 'black');
  });
}
function trafficLight(b, f, id, reach) {
  const pole = id === 'europe' || id === 'iceland' ? 'black' : 'galv';
  const body = id === 'usa' ? 'yellow' : pole === 'black' ? 'black' : 'dark';
  if (id === 'usa' || id === 'japan') { // mast arm over the lanes
    b.cyl(f, 0, 0, 0, 0.14, 6.3, pole, { r1: 0.1 });
    b.rod(f, V(0, 6, 0), V(-reach, 6.15, 0), 0.07, pole);
    b.rod(f, V(0, 5.2, 0), V(-reach * 0.45, 6.05, 0), 0.03, pole);
    signalHead(b, f, -reach + 0.4 * Math.sign(reach), id === 'japan' ? 5.95 : 6.12, id === 'japan', body);
    signalHead(b, f, -reach * 0.5, id === 'japan' ? 5.95 : 6.12, id === 'japan', body);
  } else {
    b.cyl(f, 0, 0, 0, 0.07, 3.6, pole, { r1: 0.055 });
    signalHead(b, f, 0, 3.75, false, body);
  }
  // pedestrian box and push button
  b.box(f, 0, 2.6, 0.1, 0.24, 0.42, 0.14, 'black', {}, 0.03);
  b.box(f, 0, 2.83, 0.172, 0.14, 0.14, 0.006, 'red');
  b.box(f, 0, 1.05, 0.1, 0.09, 0.15, 0.06, 'yellow');
}
// street lamp; returns the height and reach of the light
function lamp(b, f, id, models) {
  if (id === 'europe') {
    b.model(models.lantern, f, 0, 0, 0, { scale: 1.18 });
    b.model(models.lanternglass, f, 0, 0, 0, { scale: 1.18, name: 'lamp' });
    return { y: 3.9, z: 0 };
  }
  if (id === 'usa') { // cobra head on a tapered steel pole
    b.cyl(f, 0, 0, 0, 0.19, 0.35, 'concrete', { n: 10 });
    b.cyl(f, 0, 0.3, 0, 0.11, 7.3, 'galv', { r1: 0.07 });
    b.rod(f, V(0, 7.55, 0), V(0, 8.15, 0.8), 0.055, 'galv', 8);
    b.rod(f, V(0, 8.15, 0.8), V(0, 8.3, 2.1), 0.05, 'galv', 8);
    b.box(f, 0, 8.2, 2.35, 0.34, 0.17, 0.72, 'galv', {}, 0.07);
    b.box(f, 0, 8.17, 2.45, 0.22, 0.04, 0.42, 'lamp', {}, 0.015);
    return { y: 8.1, z: 2.45 };
  }
  if (id === 'japan') {
    b.cyl(f, 0, 0, 0, 0.09, 0.5, 'dark');
    b.cyl(f, 0, 0.4, 0, 0.075, 7, 'galv', { r1: 0.05 });
    b.rod(f, V(0, 7.35, 0), V(0, 7.62, 1.6), 0.042, 'galv', 8);
    b.box(f, 0, 7.55, 1.85, 0.3, 0.11, 0.62, 'cream', {}, 0.045);
    b.box(f, 0, 7.535, 1.85, 0.22, 0.02, 0.48, 'lampCool');
    return { y: 7.5, z: 1.85 };
  }
  b.cyl(f, 0, 0, 0, 0.085, 5.6, 'dark', { r1: 0.06 });
  b.rod(f, V(0, 5.5, 0), V(0, 5.62, 0.55), 0.035, 'dark');
  b.cyl(f, 0, 5.52, 0.75, 0.3, 0.12, 'dark', { r1: 0.12, n: 14 });
  b.cyl(f, 0, 5.49, 0.75, 0.2, 0.035, 'lamp', { n: 14 });
  return { y: 5.45, z: 0.75 };
}
// W-beam crash barrier between two points of the chunk
const BEAM = [[0, 0.44], [0.055, 0.5], [0.005, 0.585], [0.055, 0.67], [0, 0.73]];
function guardrail(b, a, c, side) {
  const dir = V().subVectors(c, a), len = dir.length();
  const f = new THREE.Matrix4().makeBasis(V().copy(dir).normalize(), V(0, 1, 0), V().crossVectors(dir, V(0, 1, 0)).normalize()).setPosition(a);
  const [rx, ry, rw, rh] = b.atlas.rect.galv, u = (rx + rw / 2) / W, v = (ry + rh / 2) / H;
  const face = side > 0 ? -1 : 1; // the corrugation faces the road
  for (let i = 0; i < BEAM.length - 1; i++) {
    const [z0, y0] = BEAM[i], [z1, y1] = BEAM[i + 1];
    const ny = -(z1 - z0), nz = (y1 - y0), l = Math.hypot(ny, nz);
    for (const s of [1, -1]) {
      const pos = [0, y0, z0 * face, len, y0, z0 * face, len, y1, z1 * face, 0, y1, z1 * face];
      const n = [0, (s * ny) / l, (s * face * nz) / l];
      b.raw(pos, [...n, ...n, ...n, ...n], [u, v, u, v, u, v, u, v], (s * face > 0) ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2], f);
    }
  }
  b.box(f, len * 0.5, 0, -0.09 * face, 0.1, 0.72, 0.09, 'galv');
  b.box(f, len * 0.5, 0.56, -0.035 * face, 0.06, 0.06, 0.06, 'reflectW');
}
function kerbMirror(b, f) {
  b.cyl(f, 0, 0, 0, 0.045, 2.6, 'orange');
  b.put(cylT(0.42, 0.42, 0.09, 20, false), f, 0, 2.9, 0, 'orange', { rx: Math.PI / 2 });
  b.put(sphereT(0.37), f, 0, 2.9, 0.035, 'mirror', { sz: 0.22 });
  b.box(f, 0, 3.3, 0.04, 0.72, 0.05, 0.16, 'orange');
}
function snowPole(b, f) {
  b.cyl(f, 0, 0, 0, 0.038, 1.45, 'yellow', { n: 8 });
  b.cyl(f, 0, 1.02, 0, 0.042, 0.2, 'reflect', { n: 8 });
  b.cyl(f, 0, 1.45, 0, 0.042, 0.12, 'black', { n: 8 });
}
// dry stone wall along the frame's x axis
function stoneWall(b, f, len, seed) {
  for (let x = 0, i = 0; x < len - 0.01; x += 1.3, i++) {
    const w = Math.min(1.3, len - x), h = 0.72 + hash(seed + i) * 0.14;
    b.box(f, x + w / 2, -0.15, 0, w + 0.02, h, 0.44, 'drystone', {}, 0.07);
    for (let k = 0; k < 3; k++) {
      const sx = 0.26 + hash(seed + i * 7 + k) * 0.2;
      b.box(f, x + (k + 0.5) * (w / 3), h - 0.19, (hash(seed + k + i) - 0.5) * 0.08, sx, 0.15 + hash(seed - k - i) * 0.1, 0.36, 'drystone', { ry: (hash(seed + i + k * 3) - 0.5) * 0.5 }, 0.06);
    }
  }
}
function seaRailing(b, f, len) {
  for (let x = 0; x < len; x += 2) b.cyl(f, x, -0.3, 0, 0.032, 1.32, 'white', { n: 8 });
  b.rod(f, V(0, 1.02, 0), V(len, 1.02, 0), 0.04, 'white', 8);
  for (const y of [0.4, 0.72]) b.rod(f, V(0, y, 0), V(len, y, 0), 0.014, 'white', 5);
}
function pipeRail(b, f, len, name) {
  const n = Math.max(1, Math.round(len / 2));
  for (let i = 0; i <= n; i++) b.cyl(f, (i / n) * len, 0, 0, 0.038, 0.82, name, { n: 8 });
  for (const y of [0.45, 0.76]) b.rod(f, V(0, y, 0), V(len, y, 0), 0.028, name, 6);
}

/* ================================== streaming ================================== */
export class StreetProps {
  constructor(scene, options = {}) {
    surface = options.surface || null;
    this.scene = scene;
    this.chunks = new Map();
    this.night = 0;
    this.ready = false;
    this.loading = loadPropAssets().then((assets) => {
      this.assets = assets;
      this.setup();
      this.ready = true;
    }).catch((err) => console.error(err));
  }

  setup() {
    const std = (o) => {
      const m = new THREE.MeshStandardMaterial(o);
      weather.weatherize?.(m);
      return m;
    };
    this.mat = std({ vertexColors: true, roughness: 1, metalness: 1, emissive: '#ffffff', emissiveIntensity: 1, aoMapIntensity: 0.9 });
    this.lampMat = std({ vertexColors: true, roughness: 1, metalness: 1, emissive: '#ffffff', emissiveIntensity: 0.1 });
    this.glass = std({ color: '#9fb6bd', roughness: 0.06, metalness: 0.4, transparent: true, opacity: 0.22, depthWrite: false });
    const paving = this.assets.paving;
    const pave = (p, color) => std({ map: p.map, normalMap: p.normalMap, color, vertexColors: true, roughness: 0.93 });
    this.paving = {
      usa: pave(paving.slab, '#e6e3dc'), europe: pave(paving.sett, '#e4ded2'), japan: pave(paving.lock, '#dfd9d1'), iceland: pave(paving.slab, '#cfd1d0'),
    };
    this.roadPaint = std({ color: '#dedbd0', vertexColors: true, roughness: 0.72, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 });
    const [c, g] = makeCanvas(64, 64);
    const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, 'rgba(255,255,255,1)'); grad.addColorStop(0.45, 'rgba(255,255,255,.42)'); grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad; g.fillRect(0, 0, 64, 64);
    this.pool = new THREE.MeshBasicMaterial({
      map: new THREE.CanvasTexture(c), color: '#ffc98a', transparent: true, opacity: 0, depthWrite: false,
      blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8,
    });
    this.wire = new THREE.LineBasicMaterial({ color: '#17171a', transparent: true, opacity: 0.8 });
  }

  useRegion(id) {
    // one country's atlas at a time; its signs and posters are repainted on arrival, the speed plate
    // with the limit of the scene being driven
    const limit = String(plateSpeed(REGIONS.find((r) => r.id === id), chosen.scene)), key = `${id}|${limit}`;
    if (this.atlas?.key !== key) {
      if (this.atlas) for (const t of [this.atlas.map, this.atlas.arm, this.atlas.normal, this.atlas.emissive]) t.dispose();
      this.atlas = { key, ...paintAtlas(this.assets.images, id, limit) };
    }
    const atlas = this.atlas;
    for (const m of [this.mat, this.lampMat]) {
      m.map = atlas.map; m.normalMap = atlas.normal; m.roughnessMap = atlas.arm; m.metalnessMap = atlas.arm; m.aoMap = atlas.arm; m.emissiveMap = atlas.emissive;
      m.normalScale.set(1, -1);
      m.needsUpdate = true;
    }
    this.region = id;
  }

  drop(chunk) {
    this.scene.remove(chunk.group);
    chunk.group.traverse((o) => o.geometry?.dispose());
  }

  // Drops every chunk; call after the region or the scenery changes.
  reset() {
    for (const c of this.chunks.values()) this.drop(c);
    this.chunks.clear();
    this.region = null;
  }

  setNight(night, wet = 0) {
    this.night = night;
    if (!this.mat) return;
    this.lampMat.emissiveIntensity = 0.08 + night * 3.2;
    this.mat.emissiveIntensity = 0.35 + night * 0.9;
    this.pool.opacity = night * (0.34 + wet * 0.2);
  }

  // s: the car's distance; origin: the distance that maps to z = 0.
  update(s, origin, budget = 1) {
    if (!this.ready) return;
    const id = region().id;
    if (chosen.custom || !SIGNS[id]) { if (this.chunks.size) this.reset(); return; }
    if (this.region !== id || this.sceneKind !== chosen.scene) {
      this.reset();
      this.useRegion(id);
      this.sceneKind = chosen.scene;
      this.setNight(this.night);
      budget = 99;
    }
    const here = Math.floor(s / CHUNK), first = here - BEHIND, last = here + AHEAD;
    // The frame that crosses into a new chunk is left to the landscape, and after that at most one
    // piece of work (ground or furniture) is done per frame, so no single frame stutters.
    const crossed = here !== this.here && budget < 99;
    this.here = here;
    if (crossed) budget = 0;
    let furniture = crossed ? 0 : budget;
    for (const [k, c] of this.chunks) {
      if (k < first || k > last) { this.drop(c); this.chunks.delete(k); }
    }
    for (let n = 0; n <= AHEAD + BEHIND && budget > 0; n++) {
      const k = here + (n <= AHEAD ? n : AHEAD - n); // nearest first
      if (this.chunks.has(k)) continue;
      const c = this.build(k);
      this.scene.add(c.group);
      this.chunks.set(k, c);
      budget--;
      furniture--;
    }
    for (const [k, c] of this.chunks) {
      c.group.position.z = -(k * CHUNK - origin);
      const near = k - here <= NEAR && here - k <= 1;
      // (the chunk under the car never waits)
      if (near && !c.near && (furniture > 0 || Math.abs(k - here) < 1)) { c.near = this.furnish(k); c.group.add(c.near); furniture--; }
      if (c.near) c.near.visible = near;
    }
  }

  // ground works: pavement, kerb, road markings and the lamps (seen from far off at night)
  build(k) {
    const id = this.region, s0 = k * CHUNK, group = new THREE.Group();
    const b = new Mesher(this.atlas), lamps = new Mesher(this.atlas);
    const at = (s, d, y = surfaceY(s, d)) => V(roadX(s) + d, y, -(s - s0));
    const pave = { p: [], u: [], c: [], i: [] };
    const paint = { p: [], u: [], c: [], i: [] };
    const pools = { p: [], u: [], c: [], i: [] };
    const quad = (out, pts, uvs, cols) => {
      const n = out.p.length / 3;
      pts.forEach((p, i) => { out.p.push(p.x, p.y, p.z); out.u.push(...uvs[i]); const c = cols[i]; out.c.push(c, c, c); });
      out.i.push(n, n + 1, n + 2, n, n + 2, n + 3);
    };
    // strip from d0 to d1 over s..s+len, facing up
    const strip = (out, s, len, d0, d1, y0, y1, c0, c1, scale = 2.2) => {
      const uv = (ss, d) => [(roadX(ss) + d) / scale, (ss % 1760) / scale];
      const pts = [at(s, d0, y0(s)), at(s, d1, y1(s)), at(s + len, d1, y1(s + len)), at(s + len, d0, y0(s + len))];
      const uvs = [uv(s, d0), uv(s, d1), uv(s + len, d1), uv(s + len, d0)];
      const cols = [c0, c1, c1, c0];
      if (d1 < d0) { pts.reverse(); uvs.reverse(); cols.reverse(); }
      quad(out, pts, uvs, cols);
    };

    const crossing = crossingAt(s0);
    const zebra = crossing !== null && crossing >= s0 && crossing < s0 + CHUNK ? crossing : null;

    // pavement distances, squeezed outwards where the kerb steps back around a parking bay
    const squeeze = (ss, d) => {
      const edge = bayEdge(ss, d), a = Math.abs(d);
      return a < 13.2 ? Math.sign(d) * (edge + 0.3 + ((a - 7.3) * (13.2 - edge - 0.3)) / 5.9) : d;
    };
    for (let j = 0; j < 20; j++) {
      const s = s0 + j * 4, mid = s + 2;
      if (isCity(mid)) {
        if (surface) continue;
        const rows = [s, s + 2, ...bayBreaks(s, s + 4), s + 4].sort((x, y) => x - y);
        for (const side of [-1, 1]) {
          const kerbUv = this.atlas.rect.kerb, u = (kerbUv[0] + 8) / W, v = (kerbUv[1] + 8) / H;
          const stain = (d) => 0.9 + hash(k * 97 + j * 13 + d * 7 + side) * 0.16;
          const cols = [[7.3, 0.72], [8.6, 0.92], [9.9, 1], [11.5, 0.97], [13.2, 1], [15.2, 0.86], [17.6, 0.62]];
          for (let q = 0; q < rows.length - 1; q++) {
            const a = rows[q], c2 = rows[q + 1];
            if (c2 - a < 0.05) continue;
            // kerb stones (a parking bay has a kerb of its own)
            if (bayEdge(a + 0.02, side) <= ROAD_HALF && bayEdge(c2 - 0.02, side) <= ROAD_HALF) {
              const tone = new THREE.Color().setScalar(0.86 + hash(k * 41 + j + side) * 0.24 - (q % 2) * 0.1);
              const y0 = (ss) => roadY(ss) + 0.075;
              const face = (pts, n) => b.raw(pts.flatMap((p) => [p.x, p.y, p.z]), [...n, ...n, ...n, ...n], [u, v, u, v, u, v, u, v], [0, 1, 2, 0, 2, 3], new THREE.Matrix4(), tone);
              const inner = side * 7.0, outer = side * 7.3, a1 = a + 0.02, c1 = c2 - 0.02;
              const top = [at(a1, inner, y0(a1)), at(a1, outer, y0(a1)), at(c1, outer, y0(c1)), at(c1, inner, y0(c1))];
              const wall = [at(a1, inner, roadY(a1) - 0.06), at(a1, inner, y0(a1)), at(c1, inner, y0(c1)), at(c1, inner, roadY(c1) - 0.06)];
              if (side < 0) { top.reverse(); wall.reverse(); }
              face(top, [0, 1, 0]);
              face(wall, [-side, 0, 0]);
            }
            // pavement: a shallow ramp behind the kerb, then flat to the shop fronts
            for (let c = 0; c < cols.length - 1; c++) {
              const [d0, s00] = cols[c], [d1, s11] = cols[c + 1];
              const da = squeeze(a, side * d0), db = squeeze(a, side * d1), dc = squeeze(c2, side * d1), dd = squeeze(c2, side * d0);
              const lift = c === 0 ? 0.001 : 0;
              const pts = [at(a, da, pavementY(a, da) + lift), at(a, db, pavementY(a, db)), at(c2, dc, pavementY(c2, dc)), at(c2, dd, pavementY(c2, dd) + lift)];
              const uv = (ss, d) => [(roadX(ss) + d) / 2.2, (ss % 1760) / 2.2];
              const uvs = [uv(a, da), uv(a, db), uv(c2, dc), uv(c2, dd)];
              const tones = [s00 * stain(d0), s11 * stain(d1), s11 * stain(d1), s00 * stain(d0)];
              if (side < 0) { pts.reverse(); uvs.reverse(); tones.reverse(); }
              quad(pave, pts, uvs, tones);
            }
          }
          if (id === 'japan') { // tactile guide blocks, tile by tile
            const [rx, ry, rw, rh] = this.atlas.rect.guideTile;
            const uv = [rx / W, ry / H, (rx + rw) / W, ry / H, (rx + rw) / W, (ry + rh) / H, rx / W, (ry + rh) / H];
            const y = (ss, d) => pavementY(ss, d) + 0.012;
            for (let t = 0; t < 4 / 0.3 - 0.01; t++) {
              const sa = s + t * 0.3, sb = Math.min(s + 4, sa + 0.3);
              const i0 = squeeze(sa, side * 9.45), o0 = squeeze(sa, side * 9.75), i1 = squeeze(sb, side * 9.45), o1 = squeeze(sb, side * 9.75);
              const pts = [at(sa, i0, y(sa, i0)), at(sa, o0, y(sa, o0)), at(sb, o1, y(sb, o1)), at(sb, i1, y(sb, i1))];
              if (side < 0) pts.reverse();
              b.raw(pts.flatMap((p) => [p.x, p.y, p.z]), [0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], uv, [0, 1, 2, 0, 2, 3], new THREE.Matrix4());
            }
          }
        }
      } else if (isCoast(mid)) {
        // seaside promenade behind the barrier
        const cols = [[8.3, 0.8], [10, 1], [12.4, 0.85]];
        for (let c = 0; c < 2; c++) {
          const [d0, s00] = cols[c], [d1, s11] = cols[c + 1];
          strip(pave, s, 4, -d0, -d1, (ss) => surfaceY(ss, -d0) + 0.02, (ss) => surfaceY(ss, -d1) + 0.02, s00, s11);
        }
        // and a footway in front of the houses and hotels, beyond a planted verge
        const walk = INLAND[id];
        if (walk) {
          const lift = (d) => (ss) => surfaceY(ss, d) + 0.03;
          strip(pave, s, 4, walk[0] - 0.18, walk[0], lift(walk[0] - 0.18), (ss) => surfaceY(ss, walk[0]) + 0.075, 1.25, 1.25);
          for (let c = 0; c < walk.length - 1; c++) {
            const tone = 0.9 + hash(k * 31 + j * 5 + c) * 0.14;
            strip(pave, s, 4, walk[c], walk[c + 1], lift(walk[c]), lift(walk[c + 1]), tone, tone);
          }
        }
      }
    }

    // the roadside stop with its tables stands on a surfaced pad, not on bare ground
    if (k % 7 === 5 && isHills(s0 + 40)) {
      const side = region().leftHand ? 1 : -1;
      for (let s = s0 + 27; s < s0 + 43; s += 4) {
        for (const [d0, d1] of [[7.4, 10], [10, 12.6]]) {
          const lift = (d) => (ss) => surfaceY(ss, side * d) + 0.035;
          const tone = 0.72 + hash(s + d0) * 0.1;
          strip(pave, s, 4, side * d0, side * d1, lift(d0), lift(d1), tone, tone);
        }
      }
    }

    if (zebra !== null && !surface) {
      const flat = (s, d0, d1, len) => {
        const y = (ss) => roadY(ss) + 0.012;
        strip(paint, s, len, d0, d1, y, y, 0.9 + hash(s + d0) * 0.15, 0.9 + hash(s + d1) * 0.15);
      };
      if (id === 'usa') {
        for (const s of [zebra - 1.6, zebra + 1.45]) flat(s, -6.8, 6.8, 0.15);
        for (let d = -6.4; d < 6.2; d += 1.2) flat(zebra - 1.45, d, d + 0.5, 2.9);
      } else {
        for (let d = -6.6; d < 6.4; d += 0.95) flat(zebra - 1.6, d, d + 0.48, 3.2);
      }
      const ahead = region().leftHand ? -1 : 1; // side of the lanes going our way
      flat(zebra - 4, ahead * 0.25, ahead * 6.7, 0.35);
      flat(zebra + 3.7, -ahead * 0.25, -ahead * 6.7, 0.35);
    }

    // lamps, alternating sides
    for (let i = 0; i < 3; i++) {
      const s = s0 + 9 + i * 27;
      const city = isCity(s), coast = isCoast(s);
      if (!city && !coast) continue;
      let side = (k * 3 + i) % 2 ? -1 : 1;
      if (coast && !city) side = i % 2 ? 1 : -1;
      if (zebra !== null && Math.abs(s - zebra) < 7) continue;
      const d = side * (city ? 7.75 : 8.55);
      const f = frame(roadX(s) + d, pavementY(s, d) - 0.03, -(s - s0), this.facing(s, side));
      const light = lamp(lamps, f, id, this.assets.models);
      (group.userData.lights ||= []).push({ lamp: id, height: light.y, position: V(0, light.y - 0.15, light.z).applyMatrix4(f) });
      const ld = d - side * light.z, r = light.y > 6 ? 7.5 : 5;
      const y = (ss, dd) => (Math.abs(dd) <= 7.3 ? roadY(ss) + 0.02 : pavementY(ss, dd) + 0.02);
      const xs = [ld - r, ld, ld + r];
      for (let c = 0; c < 2; c++) {
        // split at the kerb so the pool follows the step
        const d0 = xs[c], d1 = xs[c + 1];
        for (let q = 0; q < 4; q++) {
          const a = s - r + (q * r) / 2, e2 = a + r / 2;
          const pts = [at(a, d0, y(a, d0)), at(a, d1, y(a, d1)), at(e2, d1, y(e2, d1)), at(e2, d0, y(e2, d0))];
          const u0 = c / 2, u1 = (c + 1) / 2;
          quad(pools, pts, [[u0, q / 4], [u1, q / 4], [u1, (q + 1) / 4], [u0, (q + 1) / 4]], [1, 1, 1, 1]);
        }
      }
    }

    const toMesh = (data, material, order = 0) => {
      if (!data.i.length) return;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(data.p, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(data.u, 2));
      g.setAttribute('color', new THREE.Float32BufferAttribute(data.c, 3));
      g.setIndex(data.i);
      g.computeVertexNormals();
      const m = new THREE.Mesh(g, material);
      m.receiveShadow = true;
      m.renderOrder = order;
      group.add(m);
    };
    toMesh(pave, this.paving[id]);
    toMesh(paint, this.roadPaint);
    for (const [mesher, material] of [[b, this.mat], [lamps, this.lampMat]]) {
      const m = mesher.mesh(material);
      if (m) group.add(m);
    }
    return { group, near: null };
  }

  // rotation that turns a piece's front (+z) to the road
  facing(s, side) {
    const slope = (roadX(s + 1) - roadX(s - 1)) / 2;
    return -Math.atan(slope) - (side * Math.PI) / 2;
  }

  // everything that stands by the road
  furnish(k) {
    const id = this.region, models = this.assets.models, s0 = k * CHUNK, group = new THREE.Group();
    const b = new Mesher(this.atlas), glass = new Mesher(this.atlas), wires = [];
    let seed = k * 7919 + 13;
    const rnd = () => hash(seed++);
    const pick = (list) => list[Math.floor(rnd() * list.length)];
    const heading = (s) => -Math.atan((roadX(s + 1) - roadX(s - 1)) / 2);
    // where cars are parked, whatever stood by the kerb moves to the far side of the bay
    const clear = (s, d) => (Math.abs(d) < PARKING.reach && isCity(s) && parkingBay(s, d, 1.5) ? d + Math.sign(d) * (PARKING.outer - ROAD_HALF) : d);
    // frame at (s, d) standing on the ground, front to the road
    const place = (s, d, turn = 0, y) => {
      const at = clear(s, d);
      return frame(roadX(s) + at, (y ?? pavementY(s, at)) - 0.012, -(s - s0), this.facing(s, Math.sign(d) || 1) + turn);
    };
    // frame with +x running along the road
    const run = (s, d, y) => {
      const at = clear(s, d);
      return frame(roadX(s) + at, y ?? pavementY(s, at), -(s - s0), heading(s) + Math.PI / 2);
    };
    // frame whose front faces traffic coming from behind (dir 1) or from ahead (-1)
    const facingTraffic = (s, d, dir = 1) => {
      const at = clear(s, d);
      return frame(roadX(s) + at, pavementY(s, at) - 0.02, -(s - s0), heading(s) + (dir > 0 ? 0 : Math.PI));
    };
    const ours = region().leftHand ? -1 : 1;
    const crossing = crossingAt(s0 - 20);
    const nearZebra = (s) => crossing !== null && Math.abs(s - crossing) < 8;
    const lampNear = (s) => [9, 36, 63].some((o) => Math.abs((((s - o) % CHUNK) + CHUNK) % CHUNK) < 1.6);

    if (crossing !== null && crossing >= s0 && crossing < s0 + CHUNK) {
      const beyond = id === 'usa' || id === 'japan' ? 1 : -1; // America and Japan hang them across the junction
      for (const dir of [1, -1]) {
        // the mast arm reaches in towards the middle of the road
        trafficLight(b, facingTraffic(crossing + 4.4 * beyond * dir, ours * dir * 7.75, dir), id, 5.2 * ours);
      }
      const corner = facingTraffic(crossing + 5.6, ours * 8.2, 1);
      b.cyl(corner, 0, 0, 0, 0.04, 3, 'galv');
      nameBlade(b, corner, id, 'street', 2.75);
      if (SIGNS[id].street2) nameBlade(b, corner.clone().multiply(new THREE.Matrix4().makeRotationY(Math.PI / 2)), id, 'street2', 3.02);
      if (id === 'japan') signPost(b, facingTraffic(crossing - 9, ours * 7.8, 1), id, ['stop'], 2.1);
    }

    for (const side of [-1, 1]) {
      /* ---------- town ---------- */
      for (let s = s0 + 3 + rnd() * 4; s < s0 + CHUNK - 2; s += 7 + rnd() * 5) {
        if (!isCity(s)) continue;
        if (nearZebra(s) || lampNear(s)) continue;
        if (k % 4 === 1 && side === (k % 8 === 1 ? ours : -ours) && Math.abs(s - s0 - 45) < 4) continue; // the bus stop
        const d = side * 7.95, r = rnd();
        if (r < 0.11) bench(b, place(s, side * 8.25, rnd() < 0.5 ? 0 : Math.PI));
        else if (r < 0.21) {
          if (id === 'japan') pipeRail(b, run(s, side * 7.6), 5 + rnd() * 4, rnd() < 0.5 ? 'white' : 'brown');
          else b.model(models.trashcan, place(s, d, rnd() * 6), 0, 0, 0, id === 'europe' ? { tint: new THREE.Color('#7b9c86') } : {});
        } else if (r < 0.27) {
          if (id === 'usa') b.model(models.hydrant, place(s, d));
          else if (id === 'europe') for (let i = 0; i < 5; i++) bollard(b, place(s + i * 1.5, side * 7.55));
          else if (id === 'japan') b.model(models.cabinet2, place(s, side * 8.1));
          else bollard(b, place(s, d), 'yellow');
        } else if (r < 0.34) bikeRack(b, place(s, side * 8.2, Math.PI / 2));
        else if (r < 0.39) mailbox(b, place(s, d), id);
        else if (r < 0.47) {
          if (id === 'usa') { if (rnd() < 0.5) newsBoxes(b, place(s, d)); else for (let i = 0; i < 3; i++) meter(b, place(s + i * 6, side * 7.6)); }
          else if (id === 'europe') {
            b.model(models.planter, place(s, d, 0), 0, 0, 0, { scale: 1.2 });
            for (let i = 0; i < 9; i++) b.put(sphereT(0.11 + rnd() * 0.07), place(s, d), rnd() * 0.8 - 0.4, 0.52 + rnd() * 0.08, rnd() * 0.24 - 0.12, rnd() < 0.2 ? 'red' : 'leaf');
          } else signPost(b, facingTraffic(s, side * 7.8, side * ours), id, [rnd() < 0.5 ? 'noPark' : 'speed']);
        } else if (r < 0.55) signPost(b, facingTraffic(s, side * 7.8, side * ours), id, [rnd() < 0.5 ? 'speed' : 'noPark']);
        else if (r < 0.62) b.model(models.cabinet, place(s, side * 8.2, rnd() < 0.5 ? 0 : Math.PI));
      }
      // against the buildings: the clutter of daily trade
      for (let s = s0 + 2 + rnd() * 9; s < s0 + CHUNK - 2; s += 9 + rnd() * 12) {
        if (!isCity(s) || nearZebra(s)) continue;
        const d = side * (id === 'japan' ? 14.6 : id === 'iceland' ? 15.4 : 14.9), r = rnd();
        const f = place(s, d, 0);
        if (id === 'japan') {
          if (r < 0.3) b.model(models.aircon, f, 0, 0.08, -0.2);
          else if (r < 0.5) for (let i = 0; i < 3; i++) b.model(models.plcrate, f, (i % 2) * 0.04, i * 0.25, 0, { ry: rnd() * 0.15 });
          else if (r < 0.62) { // collection day
            for (let i = 0; i < 4; i++) b.model(models.trashbag, f, (i - 1.5) * 0.46 + rnd() * 0.1, 0, rnd() * 0.3, { ry: rnd() * 6, scale: 0.85 + rnd() * 0.3 });
            b.model(models.carton, f, 1.1, 0, 0.2, { ry: rnd() });
          } else if (r < 0.8) for (let i = 0; i < 4; i++) { b.model(models.claypot, f, i * 0.34 - 0.5, 0, rnd() * 0.15, { scale: 1.2 }); b.put(sphereT(0.15), f, i * 0.34 - 0.5, 0.38, 0.05, 'leaf', { sy: 1.2 + rnd() }); }
        } else if (id === 'europe') {
          if (r < 0.25) { b.model(models.barrel, f); b.model(models.claypot, f, 0, 0.92, 0, { scale: 1.3 }); }
          else if (r < 0.45) { b.model(models.crate, f, 0, 0, 0, { ry: Math.PI / 2 }); b.model(models.crate, f, 0.1, 0.46, 0, { ry: Math.PI / 2 + 0.2 }); }
          else if (r < 0.75) for (const x of [-0.45, 0.45]) { b.model(models.claypot, f, x, 0, 0, { scale: 1.9 }); b.put(sphereT(0.26), f, x, 0.66, 0, 'leaf', { sy: 1.25 }); }
        } else if (id === 'usa') {
          if (r < 0.25) b.model(models.cabinet2, f);
          else if (r < 0.45) { b.model(models.carton, f, 0, 0, 0, { ry: rnd() }); b.model(models.carton, f, 0.45, 0, 0.1, { ry: rnd() }); b.model(models.carton, f, 0.2, 0.34, 0, { ry: rnd() }); }
          else if (r < 0.7) for (const x of [-0.6, 0.6]) { b.model(models.claypot, f, x, 0, 0, { scale: 2.1 }); b.put(sphereT(0.3), f, x, 0.72, 0, 'leaf', { sy: 1.1 }); }
        } else if (r < 0.3) b.model(models.trashcan, f, 0, 0, 0, { ry: rnd() * 6 });
      }
      // manholes and drain gratings
      for (let i = 0; i < 2; i++) {
        const s = s0 + rnd() * CHUNK, d = side * (1.6 + rnd() * 4.2);
        if (!surface && isCity(s) && !nearZebra(s)) b.model(models.manhole, frame(roadX(s) + d, roadY(s) - 0.061, -(s - s0), rnd() * 6), 0, 0, 0);
        const g = s0 + i * 40 + rnd() * 30;
        if (!surface && isCity(g) && !parkingBay(g, side)) {
          const f = frame(roadX(g) + side * 6.72, roadY(g) + 0.004, -(g - s0), heading(g));
          b.box(f, 0, 0, 0, 0.42, 0.006, 0.62, 'black');
          for (let q = 0; q < 5; q++) b.box(f, 0, 0.004, q * 0.11 - 0.22, 0.36, 0.006, 0.04, 'grey');
        }
      }
    }

    // a bus shelter now and then
    if (k % 4 === 1) {
      const s = s0 + 44, side = k % 8 === 1 ? ours : -ours;
      if (isCity(s) && !nearZebra(s)) {
        shelter(b, glass, place(s, side * 9.3), Math.floor(rnd() * 2));
        signPost(b, facingTraffic(s + 2.6, side * 7.8, side * ours), id, ['bus'], 2.3);
      }
    }

    /* ---------- seaside ---------- */
    if (isCoast(s0 + 40)) {
      for (let s = s0; s < s0 + CHUNK; s += 8) {
        if (!isCoast(s + 4) || isCity(s + 4)) continue;
        const a = at2(s, -12.3), c = at2(s + 8, -12.3);
        const dir = V().subVectors(c, a), len = dir.length();
        const f = new THREE.Matrix4().makeBasis(dir.clone().normalize(), V(0, 1, 0), V().crossVectors(dir, V(0, 1, 0)).normalize()).setPosition(a);
        seaRailing(b, f, len);
      }
      for (let s = s0 + 5; s < s0 + CHUNK; s += 13 + rnd() * 6) {
        if (!isCoast(s)) continue;
        const r = rnd();
        if (r < 0.45) bench(b, place(s, -10.6, Math.PI, surfaceY(s, -10.6) + 0.02));
        else if (r < 0.57) b.model(models.trashcan, place(s, -9.3, rnd() * 6, surfaceY(s, -9.3) + 0.02));
        else if (r < 0.67) { // lifebuoy station
          const f = place(s, -11.6, Math.PI, surfaceY(s, -11.6) + 0.02);
          // two posts carrying a hooded board, the ring hung in front of it
          for (const x of [-0.5, 0.5]) b.box(f, x, 0, 0, 0.08, 1.72, 0.08, 'galv');
          b.box(f, 0, 0.66, 0, 1.0, 0.98, 0.05, 'white');
          b.box(f, 0, 0.7, -0.01, 0.92, 0.9, 0.05, 'red');
          b.box(f, 0, 1.7, -0.06, 1.16, 0.07, 0.24, 'red', {}, 0.02);
          b.model(models.lifebuoy, f, 0, 0.74, -0.14);
        } else if (r < 0.74) b.model(models.picnic, place(s, -11.5, Math.PI / 2, surfaceY(s, -11.5) + 0.02), 0, 0, 0, { scale: 0.7 }); // between walkers and rail
      }
      // road signs on the landward side
      const s = s0 + 30;
      if (k % 2 === 0 && isCoast(s)) signPost(b, facingTraffic(s, ours * 8.4, 1), id, [pick(SHORE_SIGNS[id])]);
      else if (k % 5 === 3 && isCoast(s)) guideSign(b, facingTraffic(s, ours * 9.6, 1), id);
    }

    /* ---------- open road ---------- */
    const hills = isHills(s0 + 40);
    if (hills) {
      const bendAt = (s) => (roadX(s + 12) - 2 * roadX(s) + roadX(s - 12)) / 144;
      for (let s = s0; s < s0 + CHUNK; s += 4) {
        const bend = bendAt(s + 2);
        for (const side of [-1, 1]) {
          // barriers on the outside of the bends
          if (Math.abs(bend) > 0.0016 && Math.sign(bend) === -side) {
            guardrail(b, at2(s, side * 8.3), at2(s + 4, side * 8.3), side);
          }
        }
      }
      // a sign every now and then, in the language of the country
      const signs = OPEN_SIGNS[id];
      if (k % 2 === 0) signPost(b, facingTraffic(s0 + 22, ours * 9, 1), id, [pick(signs)]);
      else if (k % 2 === 1 && rnd() < 0.4) signPost(b, facingTraffic(s0 + 55, -ours * 9, -1), id, [pick(signs)]);
      if (k % 6 === 3) guideSign(b, facingTraffic(s0 + 60, ours * 10, 1), id);
      // dry stone walls or post-and-wire fences border the fields
      for (const side of [-1, 1]) {
        const patch = hash(Math.floor(k / 2) * 17 + side * 5 + 3);
        if ((id === 'europe' || id === 'japan') && patch < (id === 'europe' ? 0.5 : 0.25)) {
          for (let s = s0; s < s0 + CHUNK; s += 8) {
            if (Math.abs(bendAt(s + 4)) > 0.0016 && Math.sign(bendAt(s + 4)) === -side) continue;
            const a = at2(s, side * 9.4), c = at2(s + 8, side * 9.4), dir = V().subVectors(c, a);
            const f = new THREE.Matrix4().makeBasis(dir.clone().normalize(), V(0, 1, 0), V().crossVectors(dir, V(0, 1, 0)).normalize()).setPosition(a);
            stoneWall(b, f, dir.length(), k * 100 + s);
          }
        } else if (id === 'iceland' && patch < 0.6) {
          let last = null;
          for (let s = s0; s <= s0 + CHUNK; s += 5) {
            const p = at2(s, side * 9.6);
            if (s < s0 + CHUNK) b.cyl(frame(p.x, p.y, p.z), 0, -0.1, 0, 0.055, 1.15, 'planks', { n: 7, ry: hash(s) * 3, rz: (hash(s + side) - 0.5) * 0.12 });
            if (last) for (const h of [0.45, 0.72, 0.98]) wires.push(last.x, last.y + h, last.z, p.x, p.y + h, p.z);
            last = p;
          }
        }
        if (id === 'iceland') for (let s = s0 + 3; s < s0 + CHUNK; s += 10) snowPole(b, place(s, side * 7.75, 0, surfaceY(s, side * 7.75)));
      }
      if (id === 'japan') {
        const s = s0 + 40, bend = bendAt(s);
        if (Math.abs(bend) > 0.0022) kerbMirror(b, facingTraffic(s, -Math.sign(bend) * 9.1, 1));
      }
      // a place to stop
      if (k % 7 === 5) {
        const side = -ours, s = s0 + 30;
        for (let i = 0; i < 2; i++) b.model(models.picnic, place(s + i * 4.5, side * 11, 0, surfaceY(s + i * 4.5, side * 11)), 0, 0, 0, { scale: 0.85 });
        b.model(models.trashcan, place(s + 9, side * 9.6, 0, surfaceY(s + 9, side * 9.6)));
      }
    }

    // overhead lines on wooden poles follow the open road
    const wired = { usa: hills, iceland: hills || (isCoast(s0 + 40) && !isCity(s0 + 40)), japan: hills, europe: false }[id];
    if (wired) {
      const side = id === 'japan' ? -1 : 1, scale = 1.55;
      const spot = (s) => at2(s, side * 11.6);
      for (const s of [s0, s0 + 40]) {
        const p = spot(s);
        const f = frame(p.x, p.y - 0.5, p.z, heading(s), scale);
        // the scan carries the crossarms and insulators; the weathered trunk is turned here
        b.cyl(f, 0, 0, 0, 0.1, 5.9, 'planks', { r1: 0.068, n: 9, tint: timber });
        b.model(models.powerpole, f, 0, 0, 0);
        const q = spot(s + 40), top = 6.13 * scale - 0.75;
        for (const dx of [-0.75, -0.3, 0.45]) {
          for (let i = 0; i < 8; i++) {
            for (const t of [i / 8, (i + 1) / 8]) {
              wires.push(lerp(p.x, q.x, t) + dx, lerp(p.y, q.y, t) + top - 1.6 * t * (1 - t) - (dx === 0.45 ? 0.5 : 0), lerp(p.z, q.z, t));
            }
          }
        }
      }
    }

    function at2(s, d) { return V(roadX(s) + d, surfaceY(s, d), -(s - s0)); }

    const body = b.mesh(this.mat);
    if (body) group.add(body);
    const panes = glass.mesh(this.glass, { cast: false, receive: false });
    if (panes) { panes.renderOrder = 4; group.add(panes); }
    if (wires.length) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(wires, 3));
      group.add(new THREE.LineSegments(g, this.wire));
    }
    return group;
  }
}
