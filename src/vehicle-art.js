// Drawn detail for the traffic vehicles: one shared atlas (lamp lenses, grilles, plates,
// wheel faces) and one side-view sheet per vehicle type (shut lines, handles, sills).
// Everything is painted on a canvas at run time; no brands, no real plate numbers.
// Without a DOM (the headless simulation) the textures are simply empty.
import * as THREE from 'three';

const { PI, cos, sin, max, min } = Math;
const SIZE = 1024;

// [x, y, w, h] in atlas pixels
const CELLS = {
  wheel_alloy: [0, 0, 256, 256], wheel_steel: [256, 0, 256, 256], wheel_truck: [512, 0, 256, 256], wheel_offroad: [768, 0, 256, 256],
  wheel_moto: [0, 256, 256, 256], rotor: [256, 256, 256, 256],
  head_swept: [512, 256, 256, 128], head_led: [768, 256, 256, 128], head_kei: [512, 384, 256, 128], head_van: [768, 384, 256, 128],
  tail_wide: [0, 512, 256, 128], tail_tall: [256, 512, 128, 256], tail_bar: [384, 512, 256, 64], amber: [384, 576, 128, 64],
  reverse: [512, 576, 128, 64], badge: [640, 512, 64, 64], window: [704, 512, 192, 128],
  grille_hex: [384, 640, 256, 128], grille_slat: [640, 640, 256, 128],
  intake: [0, 768, 512, 96], diffuser: [512, 768, 512, 96],
  plate_eu: [0, 864, 256, 56], plate_us: [256, 864, 128, 64], plate_jp: [384, 864, 128, 64], plate_kei: [512, 864, 128, 64],
  plate_vn: [0, 640, 128, 64], plate_th: [128, 640, 128, 64], plate_cn: [0, 704, 128, 64], plate_dark: [128, 704, 128, 64],
  plate_white: [640, 864, 256, 56], plate_yellow: [640, 928, 256, 56],
  // destination blinds: London, Singapore, Seoul, Prague, Lisbon, and a bare route number
  blind_0: [0, 928, 256, 48], blind_1: [256, 928, 256, 48], blind_2: [0, 976, 256, 48], blind_3: [256, 976, 256, 48],
  blind_4: [512, 976, 256, 48], blind_n: [896, 640, 112, 48], blind_bus: [768, 976, 256, 48], blind_jp: [896, 864, 128, 56],
};

// texture rectangle [u0, v0, u1, v1] of a cell (v0 is its bottom edge)
export function cell(name) {
  const [x, y, w, h] = CELLS[name];
  return [(x + 1) / SIZE, 1 - (y + h - 1) / SIZE, (x + w - 1) / SIZE, 1 - (y + 1) / SIZE];
}

const hasDom = () => typeof document !== 'undefined';
function sheet(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return [c, c.getContext('2d')];
}
function texture(c, aniso = 8) {
  const t = c ? new THREE.CanvasTexture(c) : new THREE.DataTexture(new Uint8Array(4), 1, 1);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = aniso;
  if (!c) t.needsUpdate = true;
  return t;
}

/* ---------- drawing helpers ---------- */
const grad = (g, x0, y0, x1, y1, stops) => {
  const l = g.createLinearGradient(x0, y0, x1, y1);
  stops.forEach(([at, c]) => l.addColorStop(at, c));
  return l;
};
const radial = (g, x, y, r0, r1, stops) => {
  const l = g.createRadialGradient(x, y, r0, x, y, r1);
  stops.forEach(([at, c]) => l.addColorStop(at, c));
  return l;
};
const disc = (g, x, y, r, fill) => { g.fillStyle = fill; g.beginPath(); g.arc(x, y, r, 0, PI * 2); g.fill(); };
const ring = (g, x, y, r, w, stroke) => { g.strokeStyle = stroke; g.lineWidth = w; g.beginPath(); g.arc(x, y, r, 0, PI * 2); g.stroke(); };
function path(g, pts) {
  g.beginPath();
  g.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) {
    const p = pts[i];
    if (p.length === 4) g.quadraticCurveTo(p[0], p[1], p[2], p[3]); else g.lineTo(p[0], p[1]);
  }
  g.closePath();
}
function rrect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

// a projector or reflector bowl seen through the lens
function projector(g, x, y, r) {
  // wider than tall and without a bright rim, or a pair of them looks like a pair of eyes
  g.save();
  g.translate(x, y);
  g.scale(1.3, 0.82);
  disc(g, 0, 0, r, radial(g, -r * 0.25, -r * 0.35, r * 0.1, r, [[0, '#c3cdd9'], [0.4, '#6f7b8a'], [0.8, '#2b323c'], [1, '#171b21']]));
  disc(g, 0, 0, r * 0.46, radial(g, 0, r * 0.1, 0, r * 0.5, [[0, '#4a5a6c'], [0.7, '#1c242f'], [1, '#10141a']]));
  disc(g, -r * 0.2, -r * 0.22, r * 0.06, '#dfe6ee');
  g.restore();
}
// glassy sheen across a lens that has just been clipped
function sheen(g, x, y, w, h) {
  g.fillStyle = grad(g, x, y, x, y + h, [[0, 'rgba(200,220,255,.36)'], [0.28, 'rgba(200,220,255,.05)'], [0.7, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,.35)']]);
  g.fillRect(x, y, w, h);
}
function lens(g, name, outline, inner) {
  const [x, y, w, h] = CELLS[name];
  const pts = outline.map((p) => p.map((v, i) => (i % 2 ? y + v * h : x + v * w)));
  g.save();
  path(g, pts);
  g.fillStyle = '#0c0e12';
  g.fill();
  g.clip();
  inner(x, y, w, h);
  g.restore();
  path(g, pts);
  g.strokeStyle = 'rgba(8,9,12,.95)';
  g.lineWidth = 5;
  g.stroke();
}

/* ---------- lamps ---------- */
// lamp cells run from the middle of the car (left) to the corner (right)
function headLamps(g) {
  lens(g, 'head_swept', [[0.02, 0.58], [0.35, 0.36, 0.97, 0.05], [1.02, 0.3, 0.95, 0.58], [0.82, 0.93, 0.55, 0.95], [0.1, 0.9]], (x, y, w, h) => {
    g.fillStyle = grad(g, x, y, x, y + h, [[0, '#8d97a3'], [0.5, '#3a424e'], [1, '#14171d']]);
    path(g, [[x + w * 0.1, y + h * 0.62], [x + w * 0.45, y + h * 0.42, x + w * 0.92, y + h * 0.16], [x + w * 0.86, y + h * 0.72], [x + w * 0.14, y + h * 0.84]]);
    g.fill();
    projector(g, x + w * 0.4, y + h * 0.69, h * 0.2);
    projector(g, x + w * 0.66, y + h * 0.56, h * 0.22);
    g.strokeStyle = '#f2f8ff'; g.lineWidth = 7; g.lineCap = 'round';
    g.beginPath(); g.moveTo(x + w * 0.08, y + h * 0.63); g.quadraticCurveTo(x + w * 0.45, y + h * 0.36, x + w * 0.93, y + h * 0.16); g.stroke();
    sheen(g, x, y, w, h);
  });
  lens(g, 'head_led', [[0.02, 0.2], [0.7, 0.12], [0.99, 0.16, 0.98, 0.45], [0.95, 0.86], [0.1, 0.88], [0.01, 0.75, 0.02, 0.6]], (x, y, w, h) => {
    g.fillStyle = grad(g, x, y, x, y + h, [[0, '#59616d'], [1, '#12151a']]);
    g.fillRect(x + w * 0.05, y + h * 0.24, w * 0.88, h * 0.56);
    for (let i = 0; i < 3; i++) {
      const lx = x + w * (0.14 + i * 0.22);
      rrect(g, lx, y + h * 0.4, w * 0.17, h * 0.34, 8);
      g.fillStyle = '#1b2029'; g.fill();
      projector(g, lx + w * 0.085, y + h * 0.57, h * 0.15);
    }
    g.strokeStyle = '#eef6ff'; g.lineWidth = 7; g.lineJoin = 'round';
    g.beginPath(); g.moveTo(x + w * 0.08, y + h * 0.29); g.lineTo(x + w * 0.89, y + h * 0.24); g.lineTo(x + w * 0.88, y + h * 0.78); g.lineTo(x + w * 0.66, y + h * 0.79); g.stroke();
    sheen(g, x, y, w, h);
  });
  lens(g, 'head_kei', [[0.02, 0.3], [0.04, 0.18, 0.18, 0.16], [0.97, 0.1], [0.98, 0.8, 0.9, 0.82], [0.05, 0.86]], (x, y, w, h) => {
    g.fillStyle = grad(g, x, y, x, y + h, [[0, '#aeb8c4'], [1, '#2a303a']]);
    g.fillRect(x + w * 0.08, y + h * 0.12, w * 0.84, h * 0.76);
    rrect(g, x + w * 0.12, y + h * 0.34, w * 0.34, h * 0.44, 12);
    g.fillStyle = grad(g, x, y + h * 0.34, x, y + h * 0.78, [[0, '#d9e0e8'], [1, '#5b6470']]); g.fill();
    projector(g, x + w * 0.68, y + h * 0.55, h * 0.24);
    g.fillStyle = 'rgba(255,255,255,.3)';
    for (let i = 0; i < 9; i++) g.fillRect(x + w * (0.14 + i * 0.035), y + h * 0.36, 2, h * 0.4);
    g.fillStyle = '#e8f1fa'; g.fillRect(x + w * 0.1, y + h * 0.16, w * 0.8, h * 0.07);
    sheen(g, x, y, w, h);
  });
  lens(g, 'head_van', [[0.03, 0.34], [0.5, 0.2, 0.96, 0.03], [1, 0.3, 0.95, 0.9], [0.5, 0.98, 0.08, 0.88]], (x, y, w, h) => {
    g.fillStyle = grad(g, x, y, x, y + h, [[0, '#9aa4b0'], [1, '#1b1f27']]);
    g.fillRect(x + w * 0.07, y + h * 0.2, w * 0.86, h * 0.68);
    g.fillStyle = 'rgba(255,255,255,.22)';
    for (let i = 0; i < 14; i++) g.fillRect(x + w * (0.1 + i * 0.06), y + h * 0.22, 3, h * 0.62);
    projector(g, x + w * 0.68, y + h * 0.54, h * 0.27);
    projector(g, x + w * 0.34, y + h * 0.62, h * 0.21);
    sheen(g, x, y, w, h);
  });
  lens(g, 'tail_wide', [[0.02, 0.2], [0.6, 0.14], [0.99, 0.02, 0.98, 0.35], [0.96, 0.82, 0.78, 0.92], [0.06, 0.86]], (x, y, w, h) => {
    g.fillStyle = grad(g, x, y, x, y + h, [[0, '#7c0a10'], [0.5, '#4c0509'], [1, '#2a0305']]);
    g.fillRect(x, y, w, h);
    g.strokeStyle = '#d31a22'; g.lineWidth = 9; g.lineCap = 'round'; g.lineJoin = 'round';
    g.beginPath(); g.moveTo(x + w * 0.08, y + h * 0.34); g.lineTo(x + w * 0.66, y + h * 0.28); g.lineTo(x + w * 0.9, y + h * 0.18); g.lineTo(x + w * 0.88, y + h * 0.7); g.lineTo(x + w * 0.62, y + h * 0.72); g.stroke();
    g.lineWidth = 5; g.beginPath(); g.moveTo(x + w * 0.1, y + h * 0.56); g.lineTo(x + w * 0.56, y + h * 0.52); g.stroke();
    sheen(g, x, y, w, h);
  });
  lens(g, 'tail_tall', [[0.14, 0.04], [0.86, 0.01, 0.94, 0.2], [0.98, 0.9, 0.8, 0.97], [0.14, 0.98, 0.08, 0.86], [0.06, 0.1]], (x, y, w, h) => {
    g.fillStyle = grad(g, x, y, x + w, y, [[0, '#35040a'], [0.5, '#7a0a12'], [1, '#3c0508']]);
    g.fillRect(x, y, w, h * 0.66);
    g.fillStyle = '#8b939d'; g.fillRect(x, y + h * 0.66, w, h * 0.16);
    g.fillStyle = '#b8620c'; g.fillRect(x, y + h * 0.82, w, h * 0.18);
    g.strokeStyle = '#d31a22'; g.lineWidth = 9; g.lineJoin = 'round';
    rrect(g, x + w * 0.3, y + h * 0.1, w * 0.42, h * 0.48, 16); g.stroke();
    g.fillStyle = 'rgba(0,0,0,.28)';
    for (let i = 1; i < 16; i++) g.fillRect(x, y + (h * i) / 16, w, 2);
    sheen(g, x, y, w, h);
  });
  lens(g, 'tail_bar', [[0.01, 0.12], [0.99, 0.12], [0.99, 0.9], [0.01, 0.9]], (x, y, w, h) => {
    const colours = ['#5a070c', '#8c0d14', '#b3600c', '#99a1ab'];
    for (let i = 0; i < 4; i++) {
      disc(g, x + w * (0.13 + i * 0.25), y + h * 0.5, h * 0.33, radial(g, x + w * (0.11 + i * 0.25), y + h * 0.4, 1, h * 0.36, [[0, '#d8c2bc'], [0.25, colours[i]], [1, '#22080a']]));
      ring(g, x + w * (0.13 + i * 0.25), y + h * 0.5, h * 0.36, 4, '#8a9099');
    }
  });
  for (const [name, a, b] of [['amber', '#e08310', '#7c4405'], ['reverse', '#c9d0d8', '#6d747e']]) {
    lens(g, name, [[0.03, 0.14], [0.97, 0.08], [0.95, 0.9], [0.05, 0.9]], (x, y, w, h) => {
      g.fillStyle = grad(g, x, y, x, y + h, [[0, a], [1, b]]);
      g.fillRect(x, y, w, h);
      g.fillStyle = 'rgba(255,255,255,.25)';
      for (let i = 0; i < 12; i++) g.fillRect(x + (w * i) / 12, y, 2, h);
      sheen(g, x, y, w, h);
    });
  }
}

/* ---------- grilles, intakes, glass, plates ---------- */
function trim(g) {
  const hex = (x, y, w, h, r) => {
    for (let j = 0, cy = y; cy < y + h + r; j++, cy += r * 1.5) {
      for (let cx = x + (j % 2) * r * 0.87; cx < x + w + r; cx += r * 1.74) {
        g.beginPath();
        for (let k = 0; k < 6; k++) g[k ? 'lineTo' : 'moveTo'](cx + cos((k / 6) * PI * 2 + PI / 6) * r, cy + sin((k / 6) * PI * 2 + PI / 6) * r);
        g.closePath();
        g.strokeStyle = 'rgba(120,128,138,.75)'; g.lineWidth = 2.4; g.stroke();
      }
    }
  };
  const grille = (name, slats) => {
    const [x, y, w, h] = CELLS[name];
    const out = () => path(g, [[x + 4, y + 10], [x + w * 0.5, y + 2, x + w - 4, y + 10], [x + w * 0.9, y + h * 0.75], [x + w * 0.84, y + h - 4, x + w * 0.74, y + h - 4], [x + w * 0.26, y + h - 4], [x + w * 0.16, y + h - 4, x + w * 0.1, y + h * 0.75]]);
    g.save(); out(); g.fillStyle = '#07080a'; g.fill(); g.clip();
    if (slats) {
      for (let i = 1; i < 5; i++) {
        const yy = y + (h * i) / 5;
        g.fillStyle = grad(g, 0, yy - 6, 0, yy + 6, [[0, '#e4e8ee'], [0.5, '#8b929c'], [1, '#2c3036']]);
        g.fillRect(x, yy - 5, w, 10);
      }
    } else {
      hex(x, y, w, h, 9);
      g.fillStyle = grad(g, 0, y, 0, y + h, [[0, 'rgba(0,0,0,.55)'], [0.5, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,.5)']]);
      g.fillRect(x, y, w, h);
    }
    g.restore();
    out(); g.strokeStyle = slats ? '#c8ced7' : '#565d67'; g.lineWidth = slats ? 8 : 6; g.stroke();
  };
  grille('grille_hex', false);
  grille('grille_slat', true);
  {
    const [x, y, w, h] = CELLS.intake;
    const centre = () => path(g, [[x + w * 0.24, y + 14], [x + w * 0.76, y + 14], [x + w * 0.69, y + h - 12], [x + w * 0.31, y + h - 12]]);
    g.save(); centre(); g.fillStyle = '#08090b'; g.fill(); g.clip(); hex(x, y, w, h, 10); g.restore();
    centre(); g.strokeStyle = '#16181c'; g.lineWidth = 7; g.stroke();
    for (const s of [0, 1]) {
      const fx = (u) => x + (s ? w - u * w : u * w);
      path(g, [[fx(0.03), y + 26], [fx(0.2), y + 18], [fx(0.24), y + h - 26], [fx(0.07), y + h - 16]]);
      g.fillStyle = '#0d0f12'; g.fill();
      projector(g, fx(0.12), y + h * 0.54, 13);
      g.strokeStyle = '#9aa2ad'; g.lineWidth = 4; g.beginPath(); g.moveTo(fx(0.05), y + 24); g.lineTo(fx(0.2), y + 17); g.stroke();
    }
    g.fillStyle = 'rgba(14,15,18,.92)'; g.fillRect(x + w * 0.05, y + h - 12, w * 0.9, 9);
  }
  {
    const [x, y, w, h] = CELLS.diffuser;
    path(g, [[x + w * 0.04, y + 10], [x + w * 0.5, y + 4, x + w * 0.96, y + 10], [x + w * 0.88, y + h - 3], [x + w * 0.12, y + h - 3]]);
    g.fillStyle = grad(g, 0, y, 0, y + h, [[0, '#1b1d21'], [1, '#08090b']]); g.fill();
    g.fillStyle = '#33373e';
    for (let i = 0; i < 5; i++) g.fillRect(x + w * (0.36 + i * 0.07), y + h * 0.42, 5, h * 0.52);
    for (const u of [0.22, 0.78]) {
      rrect(g, x + w * u - 34, y + h * 0.36, 68, h * 0.42, 18);
      g.fillStyle = '#050506'; g.fill();
      g.strokeStyle = grad(g, 0, y + h * 0.3, 0, y + h * 0.8, [[0, '#eef1f5'], [1, '#666d77']]); g.lineWidth = 6; g.stroke();
    }
  }
  {
    const [x, y, w, h] = CELLS.window;
    rrect(g, x + 3, y + 3, w - 6, h - 6, 22);
    g.fillStyle = grad(g, x, y, x, y + h, [[0, '#26333f'], [0.5, '#0e1319'], [1, '#090b0e']]); g.fill();
    g.save(); g.clip();
    g.fillStyle = 'rgba(160,190,220,.16)';
    path(g, [[x + w * 0.15, y], [x + w * 0.45, y], [x + w * 0.2, y + h], [x - w * 0.1, y + h]]); g.fill();
    g.restore();
    g.strokeStyle = '#030304'; g.lineWidth = 8; g.stroke();
  }
  {
    const [x, y, w, h] = CELLS.badge;
    const hexagon = (r) => { g.beginPath(); for (let k = 0; k < 6; k++) g[k ? 'lineTo' : 'moveTo'](x + w / 2 + cos((k / 6) * PI * 2) * r, y + h / 2 + sin((k / 6) * PI * 2) * r); g.closePath(); };
    hexagon(29); g.fillStyle = grad(g, x, y, x, y + h, [[0, '#f0f3f7'], [1, '#747b85']]); g.fill();
    hexagon(19); g.fillStyle = '#14171c'; g.fill();
  }
  const plate = (name, bg, fg, text, size, band) => {
    const [x, y, w, h] = CELLS[name];
    rrect(g, x + 2, y + 2, w - 4, h - 4, 7); g.fillStyle = bg; g.fill();
    g.strokeStyle = '#22252a'; g.lineWidth = 3; g.stroke();
    if (band === 'eu') { g.fillStyle = '#173f91'; g.fillRect(x + 4, y + 4, 22, h - 8); g.fillStyle = '#e8c526'; disc(g, x + 15, y + 17, 5, '#e8c526'); }
    if (band === 'us') { g.fillStyle = '#2b4f8c'; g.fillRect(x + 4, y + 4, w - 8, 12); }
    g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `bold ${size}px "Arial Narrow", Arial, sans-serif`;
    if (Array.isArray(text)) {
      g.font = `bold ${size * 0.55}px Arial, sans-serif`; g.fillText(text[0], x + w / 2, y + h * 0.27);
      g.font = `bold ${size}px Arial, sans-serif`; g.fillText(text[1], x + w / 2, y + h * 0.66);
    } else g.fillText(text, x + w / 2 + (band === 'eu' ? 10 : 0), y + h / 2 + (band === 'us' ? 7 : 2), w - (band === 'eu' ? 40 : 14));
  };
  plate('plate_eu', '#eef0ee', '#14161a', 'KX·482 RM', 40, 'eu');
  plate('plate_us', '#eeeee6', '#1c2f57', '7LRK214', 34, 'us');
  plate('plate_jp', '#eef0ea', '#1d6042', ['300  さ', '48-27'], 36);
  plate('plate_kei', '#e2b514', '#17181a', ['580  あ', '16-35'], 36);
  // destination countries, all made up
  plate('plate_vn', '#eef0ee', '#14161a', ['59-X2', '481.26'], 36);
  plate('plate_th', '#eef0ee', '#14161a', ['7กข 4821', 'กรุงเทพ'].reverse(), 30);
  plate('plate_cn', '#1b4fb0', '#f2f4f8', '沪K·7F42X', 27);
  plate('plate_dark', '#101216', '#eef0f2', 'SBK 4821 T', 27);
  plate('plate_white', '#eef0ee', '#14161a', 'DK 48 RM 2175', 36);
  plate('plate_yellow', '#ecc21c', '#14161a', 'LK71 RMD', 42);
  for (const [name, text] of [['blind_0', '27  Portobello Road'], ['blind_1', '961  Marina Bay'], ['blind_2', '370  광화문'], ['blind_3', '9  Spojovací'], ['blind_4', '28  Graça'], ['blind_n', '27'], ['blind_bus', '12  Central'], ['blind_jp', '5 駅前']]) {
    const [x, y, w, h] = CELLS[name];
    g.fillStyle = '#07080a'; g.fillRect(x, y, w, h);
    g.fillStyle = '#ffb628'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `bold 30px "Arial Narrow", Arial, sans-serif`;
    g.fillText(text, x + w / 2, y + h / 2 + 2, w - 12);
  }
}

/* ---------- wheels ---------- */
// face of the wheel, radius 1 = rim edge; what is left clear shows the brake behind
function wheels(g) {
  const face = (name, draw) => {
    const [x, y, w] = CELLS[name];
    g.save();
    g.beginPath(); g.rect(x, y, w, w); g.clip();
    g.translate(x + w / 2, y + w / 2);
    draw(w / 2 - 1);
    g.restore();
  };
  const metal = (R, a, b, c) => grad(g, -R, -R, R, R, [[0, a], [0.5, b], [1, c]]);
  const nuts = (R, n, r, size) => {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * PI * 2;
      disc(g, cos(a) * R * r, sin(a) * R * r, R * size, '#4a5058');
      disc(g, cos(a) * R * r - 1, sin(a) * R * r - 1, R * size * 0.55, '#c3c9d1');
    }
  };
  face('wheel_alloy', (R) => {
    ring(g, 0, 0, R * 0.92, R * 0.15, metal(R, '#eef1f5', '#a9b1bc', '#6d747f'));
    ring(g, 0, 0, R * 0.835, R * 0.035, '#3c424b');
    for (let i = 0; i < 5; i++) {
      g.save(); g.rotate((i / 5) * PI * 2);
      for (const s of [-1, 1]) {
        path(g, [[R * 0.2, s * R * 0.035], [R * 0.86, s * R * 0.17], [R * 0.86, s * R * 0.29], [R * 0.24, s * R * 0.14]]);
        g.fillStyle = grad(g, 0, s * R * 0.04, 0, s * R * 0.3, s > 0 ? [[0, '#dfe3e9'], [1, '#7b838f']] : [[0, '#8d95a0'], [1, '#d5dae1']]);
        g.fill();
        g.strokeStyle = 'rgba(30,34,40,.55)'; g.lineWidth = 2; g.stroke();
      }
      g.restore();
    }
    disc(g, 0, 0, R * 0.3, metal(R * 0.3, '#e9ecf1', '#9ba3ae', '#5d646e'));
    nuts(R, 5, 0.215, 0.045);
    disc(g, 0, 0, R * 0.11, '#2a2e35'); ring(g, 0, 0, R * 0.11, 3, '#c9ced6');
  });
  face('wheel_steel', (R) => {
    disc(g, 0, 0, R, metal(R, '#e3e6ea', '#aab0b8', '#737a83'));
    ring(g, 0, 0, R * 0.94, R * 0.05, '#4c525a');
    for (let i = 0; i < 9; i++) {
      g.save(); g.rotate((i / 9) * PI * 2);
      path(g, [[R * 0.52, -R * 0.09], [R * 0.78, -R * 0.16], [R * 0.86, 0, R * 0.78, R * 0.16], [R * 0.52, R * 0.09]]);
      g.fillStyle = '#17191d'; g.fill();
      g.strokeStyle = '#eef1f4'; g.lineWidth = 2; g.stroke();
      g.restore();
    }
    disc(g, 0, 0, R * 0.34, radial(g, -R * 0.1, -R * 0.1, 2, R * 0.36, [[0, '#f0f2f5'], [1, '#8a919b']]));
    ring(g, 0, 0, R * 0.34, 3, '#5a6069');
  });
  face('wheel_truck', (R) => {
    disc(g, 0, 0, R, metal(R, '#c4c8ce', '#8d939b', '#5b6068'));
    ring(g, 0, 0, R * 0.9, R * 0.09, '#6c727a'); ring(g, 0, 0, R * 0.96, R * 0.05, '#d3d7dc');
    disc(g, 0, 0, R * 0.78, radial(g, 0, 0, R * 0.2, R * 0.8, [[0, '#4d525a'], [0.7, '#9aa0a8'], [1, '#62676f']]));
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * PI * 2;
      disc(g, cos(a) * R * 0.6, sin(a) * R * 0.6, R * 0.1, '#0c0d10');
      ring(g, cos(a) * R * 0.6, sin(a) * R * 0.6, R * 0.1, 2.5, '#c9ced4');
    }
    disc(g, 0, 0, R * 0.38, radial(g, -R * 0.1, -R * 0.12, 2, R * 0.4, [[0, '#d5d9de'], [1, '#585d65']]));
    nuts(R, 10, 0.3, 0.045);
    disc(g, 0, 0, R * 0.17, radial(g, -R * 0.05, -R * 0.05, 1, R * 0.18, [[0, '#e6e9ed'], [1, '#666c75']]));
  });
  face('wheel_offroad', (R) => {
    ring(g, 0, 0, R * 0.9, R * 0.18, metal(R, '#4a4e55', '#22252a', '#0e1013'));
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * PI * 2;
      disc(g, cos(a) * R * 0.91, sin(a) * R * 0.91, R * 0.033, '#c7ccd3');
    }
    for (let i = 0; i < 8; i++) {
      g.save(); g.rotate((i / 8) * PI * 2);
      path(g, [[R * 0.2, -R * 0.075], [R * 0.84, -R * 0.14], [R * 0.84, R * 0.14], [R * 0.2, R * 0.075]]);
      g.fillStyle = grad(g, 0, -R * 0.14, 0, R * 0.14, [[0, '#6b7079'], [0.4, '#2c2f35'], [1, '#121418']]); g.fill();
      g.restore();
    }
    disc(g, 0, 0, R * 0.34, metal(R * 0.34, '#5b6068', '#282b30', '#14161a'));
    nuts(R, 6, 0.22, 0.05);
    disc(g, 0, 0, R * 0.11, '#b8bec6');
  });
  face('wheel_moto', (R) => {
    ring(g, 0, 0, R * 0.92, R * 0.13, metal(R, '#565b63', '#24272d', '#101216'));
    ring(g, 0, 0, R * 0.985, R * 0.02, '#c9ced5');
    g.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
      g.save(); g.rotate((i / 6) * PI * 2);
      g.strokeStyle = '#3a3e46'; g.lineWidth = R * 0.085;
      g.beginPath(); g.moveTo(R * 0.14, 0); g.quadraticCurveTo(R * 0.55, R * 0.12, R * 0.87, -R * 0.02); g.stroke();
      g.strokeStyle = '#9ba2ac'; g.lineWidth = R * 0.02; g.stroke();
      g.restore();
    }
    disc(g, 0, 0, R * 0.2, metal(R * 0.2, '#dfe3e8', '#878e98', '#484e57'));
    disc(g, 0, 0, R * 0.08, '#202328');
  });
  face('rotor', (R) => {
    disc(g, 0, 0, R * 0.98, '#14161a');
    disc(g, 0, 0, R * 0.8, radial(g, 0, 0, R * 0.3, R * 0.82, [[0, '#6a6f76'], [0.35, '#b6bbc2'], [0.75, '#8e939a'], [1, '#6d7278']]));
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * PI * 2, r = i % 2 ? 0.58 : 0.7;
      disc(g, cos(a) * R * r, sin(a) * R * r, R * 0.022, '#22252a');
    }
    g.strokeStyle = '#8e1d18'; g.lineWidth = R * 0.2;
    g.beginPath(); g.arc(0, 0, R * 0.68, -2.5, -1.55); g.stroke();
    disc(g, 0, 0, R * 0.34, '#2b2e33');
  });
}

let atlas = null;
export function decalAtlas() {
  if (atlas) return atlas;
  let c = null;
  if (hasDom()) {
    const [canvas, g] = sheet(SIZE, SIZE);
    headLamps(g);
    trim(g);
    wheels(g);
    c = canvas;
  }
  atlas = texture(c);
  return atlas;
}

/* ---------- the side of a vehicle ---------- */
// info: { zf, zr, h, low(z), belt(z), arches, seams, handles, kind, rail, bumpers }
export function sideSheet(info) {
  if (!hasDom()) return texture(null);
  const W = 1024, H = 256;
  const [c, g] = sheet(W, H);
  const { zf, zr, h, low, belt, arches = [], seams = [], handles = [], kind = 'car' } = info;
  const X = (z) => ((z - zf) / (zr - zf)) * W, Y = (y) => (1 - y / h) * H;
  const sx = W / (zr - zf), sy = H / h;
  const archTop = (z) => {
    let top = 0;
    for (const [zw, r, R] of arches) if (Math.abs(z - zw) < R + 0.04) top = max(top, r + Math.sqrt(max(0, (R + 0.04) ** 2 - (z - zw) ** 2)));
    return top;
  };
  const trace = (pts, dx = 0, dy = 0) => {
    g.beginPath();
    pts.forEach(([z, y], i) => g[i ? 'lineTo' : 'moveTo'](X(z) + dx, Y(y) + dy));
    g.stroke();
  };
  // a panel gap: a dark slot with the lit edge of the next panel beside it
  const gap = (pts, w = 1) => {
    g.lineJoin = g.lineCap = 'round';
    g.strokeStyle = 'rgba(118,126,138,.12)'; g.lineWidth = 2 * w; trace(pts, 2, 1.5);
    g.strokeStyle = 'rgba(4,5,7,.88)'; g.lineWidth = 2.2 * w; trace(pts);
  };
  const along = (z0, z1, f, n = 24) => Array.from({ length: n + 1 }, (_, i) => { const z = z0 + ((z1 - z0) * i) / n; return [z, f(z)]; });

  // darker towards the road: sill shadow and the film of grime that collects there
  for (const [from, to, colour] of [[0.3, 0.02, '14,12,10'], [0.5, 0.2, '70,58,44']]) {
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * (from - to) + to;
      g.fillStyle = `rgba(${colour},${0.3 * (1 - i / 10) ** 2})`;
      for (let x = 0; x < W; x += 16) {
        const z = zf + ((x + 8) / W) * (zr - zf);
        g.fillRect(x, Y(low(z) + a), 16, ((from - to) / 10) * sy + 0.6);
      }
    }
  }
  // wheel arches: a shaded recess and a rolled edge around it
  for (const [zw, r, R] of arches) {
    const arc = (rad) => along(zw - rad, zw + rad, (z) => r + Math.sqrt(max(0, rad * rad - (z - zw) ** 2)), 40);
    g.strokeStyle = 'rgba(0,0,0,.30)'; g.lineWidth = 0.09 * sy; trace(arc(R + 0.045));
    g.strokeStyle = 'rgba(0,0,0,.72)'; g.lineWidth = 0.03 * sy; trace(arc(R + 0.012));
    g.strokeStyle = 'rgba(118,126,138,.14)'; g.lineWidth = 0.014 * sy; trace(arc(R + 0.055));
  }
  // doors: each pair of neighbouring seams is one, dipping round the wheel arches
  const floorY = (z) => max(low(z) + 0.12, archTop(z));
  for (let i = 0; i < seams.length; i++) {
    const z = seams[i];
    gap([[z - 0.015, belt(z) - 0.015], [z + 0.01, max(floorY(z), low(z) + 0.45)], [z + 0.03, floorY(z) + 0.04], [z + 0.07, floorY(z + 0.07)]]);
    if (i + 1 < seams.length) gap(along(z + 0.07, seams[i + 1], floorY, 20));
  }
  for (const z of handles) {
    const y = belt(z) - 0.11, w = 0.165 * sx, hh = 0.042 * sy;
    rrect(g, X(z) - w / 2, Y(y) - hh, w, hh * 2, hh); g.fillStyle = 'rgba(0,0,0,.45)'; g.fill();
    rrect(g, X(z) - w / 2 + 3, Y(y) - hh * 0.8, w - 6, hh * 0.95, hh * 0.45); g.fillStyle = 'rgba(140,150,164,.4)'; g.fill();
  }
  if (kind === 'car' || kind === 'van') {
    // fuel flap, bumper joints, the little repeater on the front wing
    const rear = arches[arches.length - 1], front = arches[0];
    if (rear) {
      g.strokeStyle = 'rgba(4,5,7,.7)'; g.lineWidth = 1.6;
      rrect(g, X(rear[0] + 0.12), Y(belt(rear[0]) - 0.1), 0.17 * sx, 0.13 * sy, 9); g.stroke();
      gap([[rear[0] + rear[2] + 0.03, rear[1] + 0.2], [zr - 0.16, rear[1] + 0.23], [zr, rear[1] + 0.22]], 0.8);
    }
    if (front) {
      gap([[zf, front[1] + 0.2], [zf + 0.16, front[1] + 0.22], [front[0] - front[2] - 0.03, front[1] + 0.19]], 0.8);
      const z = front[0] + front[2] + 0.1;
      if (kind === 'car') { g.fillStyle = 'rgba(225,135,20,.95)'; rrect(g, X(z), Y(belt(z) - 0.13), 0.09 * sx, 0.028 * sy, 3); g.fill(); }
    }
    // rubbing strip low on the doors
    if (front && rear) {
      const y = (z) => low(z) + 0.27;
      g.strokeStyle = 'rgba(12,13,16,.5)'; g.lineWidth = 0.045 * sy; trace(along(front[0] + front[2] + 0.04, rear[0] - rear[2] - 0.04, y));
      g.strokeStyle = 'rgba(118,126,138,.12)'; g.lineWidth = 1.5; trace(along(front[0] + front[2] + 0.04, rear[0] - rear[2] - 0.04, (z) => y(z) + 0.03));
    }
  }
  if (info.rail) { // the track a sliding door runs on
    const [a, b, y] = info.rail;
    g.strokeStyle = 'rgba(5,6,8,.85)'; g.lineWidth = 0.035 * sy; trace([[a, y], [b, y]]);
    g.strokeStyle = 'rgba(118,126,138,.14)'; g.lineWidth = 1.5; trace([[a, y - 0.03], [b, y - 0.03]]);
  }
  if (kind === 'bus') {
    // service flaps along the skirt
    for (let z = zf + 0.55; z < zr - 1.2; z += 1.35) {
      if (archTop(z) > 0.3 || archTop(z + 1.2) > 0.3 || archTop(z + 0.6) > 0.3) continue;
      gap([[z, low(z) + 0.14], [z + 1.22, low(z) + 0.14], [z + 1.22, 0.92], [z, 0.92], [z, low(z) + 0.14]], 0.8);
      g.fillStyle = 'rgba(8,9,11,.8)'; g.fillRect(X(z + 0.55), Y(0.86), 0.12 * sx, 0.03 * sy);
    }
    g.fillStyle = 'rgba(230,140,20,.95)';
    for (let z = zf + 1; z < zr - 0.5; z += 2.3) g.fillRect(X(z), Y(0.99), 0.09 * sx, 0.035 * sy);
  }
  const t = texture(c);
  return t;
}
