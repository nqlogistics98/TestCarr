// Man-made and regional scenery beside the road: houses, towers, rocks, water and signs.
// Buildings are modelled from small pieces that all share one atlas (colour, normal,
// roughness/metal, night lights). Each 80 m chunk merges its buildings into one mesh, with
// baked ambient occlusion, weathering and rooms behind the glass done in that one material.
import * as THREE from 'three';
import { initSigns } from './signs.js';
import { rockSkin } from './rock.js';
import { surfaceImages } from './props-assets.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const C = (hex) => new THREE.Color(hex);
const WHITE = C('#ffffff');
const noise1 = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const rng = (seed) => { let n = seed * 7.31 + 1.7; return () => noise1(n += 1.37); };
const pick = (list, r) => list[Math.min(list.length - 1, Math.floor(r * list.length))];
const lerp = (a, b, t) => a + (b - a) * t;

/* ================================ texture atlas ================================ */
const ATLAS_W = 2048, ATLAS_H = 3072, TILE = 256;
const AUX = (tint, rough, metal) => `rgb(${tint},${rough},${metal})`; // tintable, roughness, metalness
const FLAT = 'rgb(128,128,255)';
const JP = '"Hiragino Kaku Gothic ProN","Yu Gothic","Meiryo","Noto Sans JP",IPAGothic,sans-serif';

function canvas(w, h = w) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return [c, c.getContext('2d', { willReadFrequently: true })];
}

function speckle(g, w, h, count, light, dark, seed, size = 2) {
  const r = rng(seed);
  for (let i = 0; i < count; i++) {
    g.fillStyle = r() < 0.5 ? light : dark;
    g.fillRect(r() * w, r() * h, 1 + r() * size, 1 + r() * size);
  }
}


// Paints (or repaints, once the scans have decoded) the four atlas layers.
function paintAtlas(tex, S, layers) {
  const [[cc, g], [ac, x], [ec, e], [nc, n]] = layers;
  for (const c of [g, x, e, n]) { c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; c.clearRect(0, 0, ATLAS_W, ATLAS_H); }
  x.fillStyle = AUX(0, 230, 0); x.fillRect(0, 0, ATLAS_W, ATLAS_H);
  e.fillStyle = '#000'; e.fillRect(0, 0, ATLAS_W, ATLAS_H);
  n.fillStyle = FLAT; n.fillRect(0, 0, ATLAS_W, ATLAS_H);
  const T = {};
  const tile = (name, px, py, w, h, paint) => {
    T[name] = { x: px, y: py, w, h };
    for (const c of [g, x, e, n]) { c.save(); c.translate(px, py); c.beginPath(); c.rect(0, 0, w, h); c.clip(); }
    paint(w, h, T[name]);
    for (const c of [g, x, e, n]) c.restore();
  };
  const fill = (ctx, style, rx = 0, ry = 0, rw = TILE, rh = TILE) => { ctx.fillStyle = style; ctx.fillRect(rx, ry, rw, rh); };
  const mask = (t, rough, metal, rx, ry, rw, rh) => fill(x, AUX(t, rough, metal), rx, ry, rw, rh);
  const grad = (ctx, x0, y0, x1, y1, ...stops) => {
    const gr = ctx.createLinearGradient(x0, y0, x1, y1);
    stops.forEach((s, i) => gr.addColorStop(i / (stops.length - 1), s));
    return gr;
  };
  const repeat = (ctx, img, w, h, size) => {
    for (let y = 0; y < h; y += size) for (let px = 0; px < w; px += size) ctx.drawImage(img, px, y, size, size);
  };
  const tone = (colour, mode, alpha, w, h) => {
    g.globalCompositeOperation = mode; g.globalAlpha = alpha;
    fill(g, colour, 0, 0, w, h);
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
  };
  // a scanned surface: colour and relief
  const scan = (name, w, h, size = TILE) => {
    if (!S[`${name}_diff`]) return false;
    repeat(g, S[`${name}_diff`], w, h, size);
    repeat(n, S[`${name}_nor`], w, h, size);
    return true;
  };
  const relief = (name, w, h, size = TILE) => { if (S[`${name}_nor`]) repeat(n, S[`${name}_nor`], w, h, size); };
  // relief for painted surfaces, taken from how dark each pixel is
  const emboss = (w, h, t, strength) => {
    if (!S.brick_nor) return; // first pass, before the scans have decoded
    const src = g.getImageData(t.x, t.y, w, h).data, out = n.createImageData(w, h);
    const lum = (i, j) => { const k = (((j + h) % h) * w + ((i + w) % w)) * 4; return (src[k] + src[k + 1] + src[k + 2]) / 765; };
    for (let j = 0; j < h; j++) {
      for (let i = 0; i < w; i++) {
        const dx = (lum(i + 1, j) - lum(i - 1, j)) * strength, dy = (lum(i, j - 1) - lum(i, j + 1)) * strength;
        const len = Math.hypot(dx, dy, 1), k = (j * w + i) * 4;
        out.data[k] = 128 - (dx / len) * 127; out.data[k + 1] = 128 - (dy / len) * 127; out.data[k + 2] = 128 + 127 / len; out.data[k + 3] = 255;
      }
    }
    n.putImageData(out, t.x, t.y);
  };
  // raised (or sunk) rectangular moulding with sloped edges
  const bevel = (rx, ry, rw, rh, b = 5, sunk = false) => {
    const up = 'rgb(128,205,218)', down = 'rgb(128,51,218)', left = 'rgb(51,128,218)', right = 'rgb(205,128,218)';
    const quad = (colour, pts) => { n.fillStyle = colour; n.beginPath(); pts.forEach(([px, py], i) => (i ? n.lineTo(px, py) : n.moveTo(px, py))); n.fill(); };
    const x1 = rx + rw, y1 = ry + rh;
    quad(sunk ? down : up, [[rx, ry], [x1, ry], [x1 - b, ry + b], [rx + b, ry + b]]);
    quad(sunk ? up : down, [[rx, y1], [x1, y1], [x1 - b, y1 - b], [rx + b, y1 - b]]);
    quad(sunk ? right : left, [[rx, ry], [rx + b, ry + b], [rx + b, y1 - b], [rx, y1]]);
    quad(sunk ? left : right, [[x1, ry], [x1 - b, ry + b], [x1 - b, y1 - b], [x1, y1]]);
    fill(n, FLAT, rx + b, ry + b, rw - 2 * b, rh - 2 * b);
  };

  /* ---- walls: tintable by the instance colour ---- */
  const WALLS = {
    plaster: (w, h) => {
      g.drawImage(tex.plaster.image, 0, 0, w, h);
      fill(g, 'rgba(247,243,235,.62)', 0, 0, w, h);
      speckle(g, w, h, 700, 'rgba(255,255,255,.14)', 'rgba(70,55,40,.09)', 3);
      relief('plaster', w, h);
    },
    ashlar: (w, h) => {
      if (scan('ashlar', w, h)) { tone('#f3ead6', 'multiply', 0.35, w, h); tone('#f1e8d4', 'source-over', 0.34, w, h); return; }
      fill(g, '#dbcfb4', 0, 0, w, h);
      speckle(g, w, h, 500, 'rgba(255,255,255,.12)', 'rgba(70,55,40,.12)', 5);
    },
    siding: (w, h, t) => {
      fill(g, '#e7e5df', 0, 0, w, h);
      for (let y = 0; y < h; y += 21.33) {
        fill(g, grad(g, 0, y, 0, y + 21.33, 'rgba(255,255,255,.35)', 'rgba(0,0,0,.05)'), 0, y, w, 21.33);
        fill(g, 'rgba(40,40,45,.35)', 0, y + 19.5, w, 2);
      }
      speckle(g, w, h, 300, 'rgba(255,255,255,.1)', 'rgba(60,55,50,.1)', 7);
      emboss(w, h, t, 3);
    },
    corrugated: (w, h) => {
      if (scan('corrugated', w, h)) { tone('#eeeeea', 'source-over', 0.56, w, h); speckle(g, w, h, 90, 'rgba(120,70,40,.14)', 'rgba(60,40,30,.12)', 9, 3); return; }
      fill(g, '#dcdcda', 0, 0, w, h);
    },
    timber: (w, h) => {
      if (scan('planks', w, h, 128)) { tone('#e0b890', 'multiply', 0.3, w, h); return; }
      fill(g, '#6b462c', 0, 0, w, h);
    },
    concrete: (w, h) => {
      // the scan's big dark stains, repeated every three metres, read as blotches pasted on the walls:
      // keep only a breath of them under cast panels with their tie holes
      fill(g, '#c9c7c0', 0, 0, w, h);
      g.globalAlpha = 0.2; g.drawImage(tex.concrete.image, 0, 0, w, h); g.globalAlpha = 1;
      speckle(g, w, h, 900, 'rgba(255,255,255,.1)', 'rgba(70,66,60,.08)', 17);
      for (const y of [0, h / 2]) fill(g, 'rgba(60,58,54,.22)', 0, y, w, 1.5);
      fill(g, 'rgba(60,58,54,.18)', 0, 0, 1.5, h);
      for (const x of [w * 0.25, w * 0.75]) for (const y of [h * 0.25, h * 0.75]) fill(g, 'rgba(45,42,38,.35)', x - 2, y - 2, 4, 4);
      relief('concrete', w, h);
    },
    brick: (w, h) => { g.drawImage(tex.brick.image, 0, 0, w, h); fill(g, 'rgba(210,180,160,.15)', 0, 0, w, h); relief('brick', w, h); },
    tiles: (w, h, t) => {
      fill(g, '#b9b5ac', 0, 0, w, h);
      const r = rng(13);
      for (let y = 0; y < h; y += 8) {
        for (let cx = (y / 8 % 2) * 10; cx < w + 20; cx += 20) {
          const k = 205 + r() * 40;
          fill(g, `rgb(${k | 0},${k * 0.98 | 0},${k * 0.94 | 0})`, cx - 20 + 1, y + 1, 18, 6);
        }
      }
      emboss(w, h, t, 2.2);
    },
    rubble: (w, h) => {
      if (scan('rubble', w, h, 128)) { tone('#fff4e2', 'source-over', 0.1, w, h); return; }
      fill(g, '#726b62', 0, 0, w, h);
    },
    white: (w, h) => { fill(g, '#f3f1ec', 0, 0, w, h); speckle(g, w, h, 300, 'rgba(255,255,255,.2)', 'rgba(60,55,50,.07)', 23); },
  };
  const SPARE = { rubble: [768, 1536], white: [256, 1280] };
  Object.keys(WALLS).forEach((name, i) => {
    const [px, py] = SPARE[name] || [i * TILE, 0];
    tile(name, px, py, TILE, TILE, (w, h, t) => { WALLS[name](w, h, t); mask(255, 232, 0, 0, 0, w, h); });
  });

  /* ---- windows: wall around a framed opening; the shader puts a room behind the glass ---- */
  function pane(rx, ry, rw, rh, seed, frame, cols, rows, curtain) {
    const r = rng(seed), b = 7;
    fill(g, frame, rx, ry, rw, rh); mask(0, 150, 0, rx, ry, rw, rh);
    bevel(rx, ry, rw, rh, 4);
    const gx = rx + b, gy = ry + b, gw = rw - 2 * b, gh = rh - 2 * b;
    fill(g, grad(g, gx, gy, gx + gw * 0.5, gy + gh, '#93aabf', '#55697d', '#2c3643'), gx, gy, gw, gh);
    mask(0, 16, 185, gx, gy, gw, gh);
    bevel(gx - 3, gy - 3, gw + 6, gh + 6, 3, true);
    if (curtain) {
      const cw = gw * (0.14 + r() * 0.14);
      for (const cx of r() < 0.5 ? [gx] : [gx, gx + gw - cw]) {
        fill(g, '#d9d0bf', cx, gy, cw, gh); mask(0, 210, 0, cx, gy, cw, gh);
        for (let f = 4; f < cw; f += 9) fill(g, 'rgba(90,76,58,.28)', cx + f, gy, 3, gh);
        fill(e, 'rgba(255,215,160,.75)', cx, gy, cw, gh);
      }
    }
    const bar = (bx, by, bw, bh) => { fill(g, frame, bx, by, bw, bh); mask(0, 150, 0, bx, by, bw, bh); fill(e, '#000', bx, by, bw, bh); bevel(bx, by, bw, bh, 2); };
    for (let i = 1; i <= cols; i++) bar(gx + (gw * i) / (cols + 1) - 3, gy, 6, gh);
    for (let j = 1; j <= rows; j++) bar(gx, gy + (gh * j) / (rows + 1) - 2, gw, 4);
  }
  const WINDOWS = [
    ['winMed', 'plaster', [0.3, 0.7, 0.2, 0.78], '#f1ede2', 1, 2, true, true],
    ['winHaus', 'ashlar', [0.28, 0.72, 0.05, 0.82], '#efebe1', 1, 3, true, true],
    ['winCorr', 'corrugated', [0.26, 0.74, 0.3, 0.76], '#f6f5f0', 1, 1, true, false],
    ['winJp', 'siding', [0.14, 0.86, 0.3, 0.76], '#8d9197', 1, 0, true, false],
    ['winChalet', 'timber', [0.3, 0.7, 0.24, 0.74], '#e9dfc8', 1, 1, true, true],
    ['winDeco', 'plaster', [0.03, 0.97, 0.3, 0.72], '#e9e6dc', 3, 0, false, false],
    ['winTokyo', 'tiles', [0.05, 0.95, 0.22, 0.8], '#4c5158', 2, 0, false, false],
    ['winChurch', 'white', [0.34, 0.66, 0.16, 0.84], '#6b6156', 1, 4, false, false],
  ];
  WINDOWS.forEach(([name, wall, open, frame, cols, rows, curtain, trim], i) => {
    tile(name, i * TILE, TILE, TILE, TILE, (w, h, t) => {
      WALLS[wall](w, h, t); mask(255, 232, 0, 0, 0, w, h);
      const [u0, u1, v0, v1] = open;
      t.open = open;
      pane(u0 * w, (1 - v1) * h, (u1 - u0) * w, (v1 - v0) * h, i + 31, frame, cols, rows, curtain);
      if (trim) {
        for (const ty of [(1 - v1) * h - 10, (1 - v0) * h]) {
          fill(g, '#cfc4ad', u0 * w - 10, ty, (u1 - u0) * w + 20, 10); mask(0, 220, 0, u0 * w - 10, ty, (u1 - u0) * w + 20, 10);
          bevel(u0 * w - 10, ty, (u1 - u0) * w + 20, 10, 4);
          fill(g, 'rgba(0,0,0,.25)', u0 * w - 10, ty + 10, (u1 - u0) * w + 20, 4);
        }
        // rain has washed dirt down from the sill
        const drip = rng(i + 7);
        for (let k = 0; k < 14; k++) {
          const sx = u0 * w - 8 + drip() * ((u1 - u0) * w + 16), sy = (1 - v0) * h + 14, len = 10 + drip() * (h - sy);
          fill(g, grad(g, 0, sy, 0, sy + len, 'rgba(60,48,34,.2)', 'rgba(60,48,34,0)'), sx, sy, 1.5 + drip() * 4, len);
        }
      }
    });
  });

  /* ---- ground floors ---- */
  function shop(frame, wallTop) {
    return (w, h) => {
      fill(g, frame, 0, 0, w, h); mask(0, 170, 0, 0, 0, w, h);
      const gx = 14, gy = 26, gw = w - 28, gh = h - 52;
      fill(g, grad(g, gx, gy, gx, gy + gh, '#5a646c', '#343a3e', '#1f2325'), gx, gy, gw, gh);
      mask(0, 30, 120, gx, gy, gw, gh);
      bevel(gx - 6, gy - 6, gw + 12, gh + 12, 6, true);
      fill(e, grad(e, 0, gy, 0, gy + gh, ...wallTop), gx, gy, gw, gh);
      const bar = (rx, ry, rw, rh) => { fill(g, frame, rx, ry, rw, rh); fill(e, '#000', rx, ry, rw, rh); mask(0, 150, 0, rx, ry, rw, rh); bevel(rx, ry, rw, rh, 2); };
      for (const mx of [gx + gw * 0.34, gx + gw * 0.68]) bar(mx, gy, 7, gh);
      bar(gx, gy + 30, gw, 5);
      bar(gx, gy + gh - 26, gw, 26); // stall riser
      fill(g, 'rgba(0,0,0,.25)', gx, gy + gh - 22, gw, 18);
      fill(g, '#6d665c', 0, h - 22, w, 22); mask(0, 220, 0, 0, h - 22, w, 22);
      // a door handle and a few stickers catch the eye
      fill(g, '#cfc6ae', gx + gw * 0.36 + 8, gy + gh * 0.52, 4, 26);
    };
  }
  const G1 = (i) => [i * TILE, 2 * TILE, TILE, TILE];
  tile('shopA', ...G1(0), shop('#2b3b34', ['#ffcf87', '#b8672c']));
  tile('shopB', ...G1(1), shop('#e9e4da', ['#fff0d2', '#c9996a']));
  tile('konbini', ...G1(2), (w, h) => {
    shop('#dfe3e4', ['#ffffff', '#cfe8ee'])(w, h);
    fill(g, '#15998e', 0, 4, w, 14); fill(g, '#f08a24', 0, 18, w, 7); fill(e, '#2fe0cf', 0, 4, w, 14); fill(e, '#ffa23a', 0, 18, w, 7);
  });
  tile('izakaya', ...G1(3), (w, h) => {
    fill(g, '#3b261a', 0, 0, w, h); mask(0, 210, 0, 0, 0, w, h);
    fill(g, '#2a1a10', 16, 40, w - 32, h - 40);
    fill(e, grad(e, 0, 40, 0, h, '#8a5c2c', '#241206'), 16, 40, w - 32, h - 40);
    for (let cx = 16; cx < w - 16; cx += 14) { fill(g, '#54361f', cx, 40, 5, h - 40); fill(e, '#000', cx, 40, 5, h - 40); bevel(cx, 40, 5, h - 40, 2); }
  });
  tile('lobby', ...G1(4), (w, h) => {
    fill(g, '#cfc6b4', 0, 0, w, h); mask(255, 220, 0, 0, 0, w, h);
    fill(g, '#8d7a4d', 40, 34, w - 80, h - 34); mask(0, 70, 200, 40, 34, w - 80, h - 34);
    fill(g, grad(g, 0, 44, 0, h, '#5b6d7a', '#27313a'), 50, 44, w - 100, h - 44); mask(0, 25, 160, 50, 44, w - 100, h - 44);
    for (let cx = 50; cx <= w - 50; cx += 39) { fill(g, '#b59a5c', cx - 2, 44, 4, h - 44); mask(0, 70, 200, cx - 2, 44, 4, h - 44); bevel(cx - 2, 44, 4, h - 44, 2); }
  });
  tile('garage', ...G1(5), (w, h, t) => {
    fill(g, '#9ea2a4', 0, 0, w, h); mask(0, 120, 90, 0, 0, w, h);
    for (let y = 0; y < h; y += 18) { fill(g, 'rgba(0,0,0,.3)', 0, y, w, 3); fill(g, 'rgba(255,255,255,.25)', 0, y + 3, w, 2); }
    emboss(w, h, t, 3);
  });
  tile('barn', ...G1(6), (w, h, t) => {
    WALLS.timber(w, h, t); mask(0, 230, 0, 0, 0, w, h);
    g.strokeStyle = '#d8c7a2'; g.lineWidth = 12; g.strokeRect(8, 8, w - 16, h - 16);
    g.beginPath(); g.moveTo(10, 10); g.lineTo(w - 10, h - 10); g.moveTo(w - 10, 10); g.lineTo(10, h - 10); g.stroke();
  });
  const door = (base, panel, glow) => (w, h) => {
    fill(g, base, 0, 0, w, h); mask(0, 160, 0, 0, 0, w, h);
    fill(g, panel, 20, 16, w - 40, h - 16);
    bevel(12, 8, w - 24, h - 8, 9);
    for (const [px, py, pw, ph] of [[40, 90, 76, 66], [140, 90, 76, 66], [40, 170, 76, 70], [140, 170, 76, 70]]) {
      fill(g, 'rgba(0,0,0,.28)', px, py, pw, ph); fill(g, 'rgba(255,255,255,.14)', px + 4, py + 4, pw - 8, ph - 8);
      bevel(px, py, pw, ph, 7, true);
    }
    fill(g, '#40505c', 60, 34, w - 120, 36); mask(0, 30, 150, 60, 34, w - 120, 36); fill(e, glow, 60, 34, w - 120, 36);
    fill(g, '#d9b35a', w / 2 + 6, 150, 10, 10);
  };
  tile('door', ...G1(7), door('#efe9dc', '#5d3b27', '#e8a95a'));
  tile('doorArch', 0, 4 * TILE, TILE, TILE, (w, h, t) => {
    WALLS.ashlar(w, h, t); mask(255, 232, 0, 0, 0, w, h);
    const arch = (c, m) => { c.beginPath(); c.moveTo(50, h); c.lineTo(50, 96); c.arc(w / 2, 96, w / 2 - 50, Math.PI, 0); c.lineTo(w - 50, h); c.fillStyle = m; c.fill(); };
    arch(g, '#23443a'); arch(x, AUX(0, 120, 30)); arch(n, FLAT);
    fill(g, 'rgba(0,0,0,.45)', w / 2 - 2, 70, 4, h - 70);
    for (const px of [66, 138]) for (const py of [112, 180]) { fill(g, 'rgba(0,0,0,.3)', px, py, 52, 56); fill(g, 'rgba(255,255,255,.1)', px + 5, py + 5, 42, 46); bevel(px, py, 52, 56, 6, true); }
    fill(e, '#c98a46', 92, 50, 72, 30); fill(g, '#56636b', 92, 50, 72, 30);
  });

  /* ---- roofs ---- */
  const R1 = (i) => [i * TILE, 3 * TILE, TILE, TILE];
  tile('terracotta', ...R1(0), (w, h) => {
    if (scan('terracotta', w, h)) tone('#c9a28c', 'multiply', 0.45, w, h); else fill(g, '#a4532f', 0, 0, w, h);
    mask(0, 210, 0, 0, 0, w, h);
  });
  tile('slate', ...R1(1), (w, h) => {
    if (scan('shingle', w, h)) tone('#6d7b8e', 'multiply', 0.85, w, h); else fill(g, '#687582', 0, 0, w, h);
    mask(0, 165, 30, 0, 0, w, h);
  });
  tile('kawara', ...R1(2), (w, h) => {
    if (scan('kawara', w, h)) { tone('#8a919c', 'color', 0.85, w, h); tone('#9aa0aa', 'multiply', 0.6, w, h); } else fill(g, '#40454d', 0, 0, w, h);
    mask(0, 150, 30, 0, 0, w, h);
  });
  tile('tin', ...R1(3), (w, h, t) => { WALLS.corrugated(w, h, t); tone('#c4c4c4', 'multiply', 0.8, w, h); mask(0, 140, 60, 0, 0, w, h); });
  tile('shingle', ...R1(4), (w, h) => {
    if (scan('shingle', w, h)) tone('#80603f', 'multiply', 0.9, w, h); else fill(g, '#60483a', 0, 0, w, h);
    mask(0, 225, 0, 0, 0, w, h);
  });
  tile('turf', ...R1(5), (w, h, t) => {
    fill(g, '#5e7229', 0, 0, w, h);
    const r = rng(59);
    for (let i = 0; i < 5000; i++) {
      fill(g, `hsl(${62 + r() * 40},${35 + r() * 30}%,${22 + r() * 34}%)`, r() * w, r() * h, 2, 3 + r() * 8);
    }
    mask(0, 250, 0, 0, 0, w, h);
    emboss(w, h, t, 1.6);
  });
  tile('gravel', ...R1(6), (w, h, t) => {
    fill(g, '#77746e', 0, 0, w, h); speckle(g, w, h, 5000, '#aaa69d', '#45423d', 61, 3); mask(0, 240, 0, 0, 0, w, h);
    emboss(w, h, t, 1.5);
  });
  tile('dormer', ...R1(7), (w, h) => {
    fill(g, '#e7e1d3', 0, 0, w, h); mask(0, 200, 0, 0, 0, w, h);
    pane(48, 54, w - 96, h - 74, 63, '#f2eee4', 1, 1, true);
  });

  /* ---- small things ---- */
  const M4 = (i) => [i * TILE, 4 * TILE, TILE, TILE];
  const clear = (w, h) => { g.clearRect(0, 0, w, h); mask(0, 130, 110, 0, 0, w, h); };
  tile('railIron', ...M4(1), (w, h) => {
    clear(w, h);
    fill(g, '#15171a', 0, 6, w, 22); fill(g, '#15171a', 0, h - 26, w, 18); fill(g, '#15171a', 0, h * 0.55, w, 7);
    for (let cx = 6; cx < w; cx += 25) fill(g, '#15171a', cx, 6, 8, h - 6);
    g.strokeStyle = '#15171a'; g.lineWidth = 6;
    for (let cx = 31; cx < w; cx += 50) { g.beginPath(); g.arc(cx, h * 0.36, 11, 0, 7); g.stroke(); }
  });
  tile('railWood', ...M4(2), (w, h) => {
    clear(w, h);
    fill(g, '#5a3820', 0, 0, w, 34); fill(g, '#5a3820', 0, h - 30, w, 30);
    for (let cx = 4; cx < w; cx += 42) {
      fill(g, '#80522e', cx, 30, 30, h - 56);
      g.save(); g.globalCompositeOperation = 'destination-out';
      g.beginPath(); g.ellipse(cx + 15, h * 0.52, 7, 26, 0, 0, 7); g.fill(); g.restore();
    }
    mask(0, 210, 0, 0, 0, w, h);
  });
  tile('flowers', ...M4(3), (w, h) => {
    clear(w, h);
    const r = rng(67);
    for (let i = 0; i < 900; i++) {
      const y = h * 0.35 + r() * h * 0.62, red = r() < 0.42 && y < h * 0.8;
      g.fillStyle = red ? `hsl(${345 + r() * 20},72%,${40 + r() * 18}%)` : `hsl(${95 + r() * 30},45%,${18 + r() * 20}%)`;
      g.beginPath(); g.arc(r() * w, y, 5 + r() * 7, 0, 7); g.fill();
    }
    mask(0, 220, 0, 0, 0, w, h);
  });
  tile('light', ...M4(4), (w, h) => { fill(g, '#ffffff', 0, 0, w, h); fill(e, '#ffffff', 0, 0, w, h); mask(0, 90, 0, 0, 0, w, h); });
  tile('glow', ...M4(5), (w, h) => {
    fill(g, '#e9c794', 0, 0, w, h); fill(e, grad(e, 0, 0, 0, h, '#ffdca0', '#ff9c40'), 0, 0, w, h);
    for (const c of [g, e]) { fill(c, '#3a2c1c', w / 2 - 5, 0, 10, h); fill(c, '#3a2c1c', 0, h / 2 - 5, w, 10); }
  });
  tile('vending', ...M4(6), (w, h) => {
    fill(g, '#e8eaec', 0, 0, w, h); mask(0, 100, 40, 0, 0, w, h);
    fill(g, '#cfe4ee', 20, 16, w - 40, 168); fill(e, '#e8f8ff', 20, 16, w - 40, 168);
    bevel(14, 10, w - 28, 180, 6, true);
    const r = rng(71);
    for (let row = 0; row < 3; row++) {
      for (let cx = 30; cx < w - 40; cx += 29) {
        const c = `hsl(${r() * 360},70%,${42 + r() * 20}%)`;
        fill(g, c, cx, 30 + row * 54, 18, 38); fill(e, c, cx, 30 + row * 54, 18, 38);
        fill(g, '#2a7de1', cx, 72 + row * 54, 18, 7); fill(e, '#3a90ff', cx, 72 + row * 54, 18, 7);
      }
    }
    fill(g, '#22262b', 34, 200, w - 68, 34); bevel(34, 200, w - 68, 34, 5, true);
  });
  tile('awning', ...M4(7), (w, h, t) => {
    for (let cx = 0; cx < w; cx += 64) { fill(g, '#ffffff', cx, 0, 32, h); fill(g, '#cfc8ba', cx + 32, 0, 32, h); }
    speckle(g, w, h, 500, 'rgba(255,255,255,.2)', 'rgba(0,0,0,.12)', 73);
    for (let cx = 0; cx < w; cx += 32) fill(g, grad(g, cx, 0, cx + 32, 0, 'rgba(0,0,0,.14)', 'rgba(0,0,0,0)', 'rgba(0,0,0,.14)'), cx, 0, 32, h);
    mask(0, 235, 0, 0, 0, w, h);
    emboss(w, h, t, 1);
  });
  const S5 = (i) => [i * TILE, 5 * TILE, TILE, TILE];
  ['#3f6b57', '#3f6590', '#6e4527', '#8e3128'].forEach((c, i) => {
    tile(['shutGreen', 'shutBlue', 'shutBrown', 'shutRed'][i], i * 64, 5 * TILE, 64, TILE, (w, h, t) => {
      fill(g, c, 0, 0, w, h); mask(0, 190, 0, 0, 0, w, h);
      for (let y = 14; y < h - 10; y += 15) { fill(g, 'rgba(0,0,0,.38)', 7, y, w - 14, 6); fill(g, 'rgba(255,255,255,.18)', 7, y + 6, w - 14, 3); }
      emboss(w, h, t, 3);
    });
  });
  tile('clock', ...S5(2), (w, h, t) => {
    WALLS.white(w, h, t); mask(0, 200, 0, 0, 0, w, h);
    g.fillStyle = '#f7f1dc'; g.strokeStyle = '#3b3128'; g.lineWidth = 10;
    g.beginPath(); g.arc(w / 2, h / 2, 100, 0, 7); g.fill(); g.stroke();
    for (let i = 0; i < 12; i++) { g.save(); g.translate(w / 2, h / 2); g.rotate((i * Math.PI) / 6); fill(g, '#3b3128', -4, -90, 8, 20); g.restore(); }
    fill(g, '#22201c', w / 2 - 4, 50, 8, 82); fill(g, '#22201c', w / 2 - 4, h / 2 - 4, 60, 8);
    e.beginPath(); e.arc(w / 2, h / 2, 92, 0, 7); e.fillStyle = '#7a6a48'; e.fill();
  });
  tile('plaque', ...S5(3), (w, h) => {
    fill(g, '#14100d', 0, 0, w, h); mask(0, 120, 40, 0, 0, w, h);
    g.strokeStyle = '#d8ac48'; g.lineWidth = 16; g.strokeRect(12, 12, w - 24, h - 24);
  });

  /* ---- painted words over a few fronts (no one's trade name) ---- */
  [['CAFÉ DES PLATANES', '#5e1f1c'], ['BOULANGERIE', '#1f3b31'], ['FLEURISTE', '#24384f'], ['MÉTRO', '#1f3d30'], ['SUBWAY', '#1c2326']].forEach(([word, ground], i) => {
    tile(`word${i}`, (i % 4) * 512, 1792 + Math.floor(i / 4) * 96, 512, 96, (w, h) => {
      fill(g, ground, 0, 0, w, h); mask(0, 120, 20, 0, 0, w, h);
      g.strokeStyle = '#c9a55a'; g.lineWidth = 4; g.strokeRect(7, 7, w - 14, h - 14);
      for (const [c, ink] of [[g, '#ead39a'], [e, '#6a5a34']]) {
        c.fillStyle = ink; c.font = 'bold 54px Georgia, "Times New Roman", serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText(word, w / 2, h / 2 + 3, w - 34);
      }
    });
  });

  /* ---- tower facades (11 x 13 m per tile) and the street level under them ---- */
  for (let i = 0; i < 5; i++) {
    tile(i < 4 ? `tower${i}` : 'towerLobby', (i % 4) * 512, 2048 + Math.floor(i / 4) * 512, 512, 512, (w, h, t) => {
      const art = towerArt(i, tex);
      g.drawImage(art.map, 0, 0); e.drawImage(art.emissive, 0, 0); x.drawImage(art.aux, 0, 0);
      x.globalCompositeOperation = 'lighter'; fill(x, 'rgb(255,0,0)', 0, 0, w, h); x.globalCompositeOperation = 'source-over';
      emboss(w, h, t, 1.4);
    });
  }

  /* ---- clutter ---- */
  tile('grille', 512, 2560, TILE, TILE, (w, h, t) => {
    fill(g, '#d4d3cc', 0, 0, w, h); mask(0, 130, 40, 0, 0, w, h);
    g.fillStyle = '#2b2e31'; g.beginPath(); g.arc(w * 0.4, h / 2, h * 0.4, 0, 7); g.fill();
    g.strokeStyle = '#b9b8b2'; g.lineWidth = 3;
    for (let r = 12; r < h * 0.42; r += 11) { g.beginPath(); g.arc(w * 0.4, h / 2, r, 0, 7); g.stroke(); }
    for (let a = 0; a < 6.28; a += 0.52) { g.beginPath(); g.moveTo(w * 0.4, h / 2); g.lineTo(w * 0.4 + Math.cos(a) * h * 0.4, h / 2 + Math.sin(a) * h * 0.4); g.stroke(); }
    for (let y = 30; y < h - 30; y += 14) fill(g, '#8e8d87', w * 0.84, y, w * 0.1, 5);
    speckle(g, w, h, 140, 'rgba(120,80,40,.3)', 'rgba(60,50,40,.2)', 81, 3);
    emboss(w, h, t, 2.5);
  });
  tile('louver', 768, 2560, TILE, TILE, (w, h, t) => {
    fill(g, '#8f9498', 0, 0, w, h); mask(0, 120, 120, 0, 0, w, h);
    for (let y = 8; y < h; y += 24) fill(g, grad(g, 0, y, 0, y + 24, '#c2c6c8', '#2f3336'), 0, y, w, 18);
    emboss(w, h, t, 2);
  });
  tile('grate', 1024, 2560, TILE, TILE, (w, h) => {
    clear(w, h);
    for (let px = 0; px < w; px += 32) fill(g, '#22252a', px, 0, 12, h);
    for (let y = 0; y < h; y += 64) fill(g, '#22252a', 0, y, w, 16);
    mask(0, 150, 160, 0, 0, w, h);
  });
  return T;
}

// Canvases for the atlas and the textures made from them (all but colour at half size).
function makeAtlas(tex) {
  const layers = [0, 1, 2, 3].map(() => canvas(ATLAS_W, ATLAS_H));
  const half = [1, 2, 3].map(() => canvas(ATLAS_W / 2, ATLAS_H / 2));
  const make = (c, srgb) => {
    const t = new THREE.CanvasTexture(c);
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  };
  const textures = { map: make(layers[0][0], true), aux: make(half[0][0]), emissive: make(half[1][0], true), normal: make(half[2][0]) };
  const paint = (S) => {
    const T = paintAtlas(tex, S, layers);
    half.forEach(([c, ctx], i) => { ctx.clearRect(0, 0, c.width, c.height); ctx.drawImage(layers[i + 1][0], 0, 0, c.width, c.height); });
    for (const t of Object.values(textures)) t.needsUpdate = true;
    return T;
  };
  const T = paint({});
  surfaceImages().then((S) => {
    paint(S);
    // only the half-size copies are uploaded: let the working canvases go
    for (const [c] of layers.slice(1)) c.width = c.height = 1;
  }).catch((err) => console.error(err));
  return { T, ...textures };
}

/* ================================== material ================================== */
const KIT_PARS = `
  uniform float uNight;
  varying vec3 vPaint, vInst, vLocal, vUpV; varying float vAO, vCell, vSeed, vHeight, vTint; varying vec4 vWin;
  float kHash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
  float kNoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
    return mix(mix(kHash(i), kHash(i+vec2(1,0)), f.x), mix(kHash(i+vec2(0,1)), kHash(i+vec2(1,1)), f.x), f.y); }
`;

// Runs after the emissive map: night lights, the room behind every pane, grime and baked AO.
const KIT_SURFACE = `
  float kCell = floor(vCell + 0.5), kSeed = floor(vSeed + 0.5);
  bool kNeon = kCell > -1.5 && kCell < -0.5, kSign = kCell > -2.5 && kCell < -1.5;
  bool kShop = kCell > -9.5 && kCell < -2.5, kTower = kCell < -9.5, kWindow = kCell > 0.5;
  float kLit = fract(sin(kCell * 91.345 + kSeed * 4.1713) * 47453.5453);
  if (kWindow) {
    totalEmissiveRadiance *= step(0.5, kLit) * vec3(1.0, 0.86, 0.68) * (0.45 + fract(kLit * 13.0));
  } else if (kSign) {
    totalEmissiveRadiance *= 1.3;
  } else if (kNeon) {
    totalEmissiveRadiance = vPaint * emissive * 2.4;
  }
  bool kGlass = (kWindow || kShop || kTower) && roughnessFactor < 0.16;
  float kAo = vAO;
  if (kGlass) {
    vec3 N = normalize(vNormal);
    vec3 B = normalize(vUpV - N * dot(vUpV, N));
    vec3 T = cross(B, N);
    vec3 E = normalize(vViewPosition);
    vec3 d = vec3(-dot(E, T), -dot(E, B), min(-dot(E, N), -0.08));
    d.x = abs(d.x) < 1e-4 ? 1e-4 : d.x;
    d.y = abs(d.y) < 1e-4 ? 1e-4 : d.y;
    vec2 size = max(vWin.zw, vec2(0.5));
    vec2 p = clamp(vWin.xy, vec2(0.0), size);
    vec2 id = vec2(mod(kCell, 977.0), kSeed);
    if (kTower) { // towers hold sixteen rooms per facade tile
      vec2 pane = size / 4.0;
      vec2 ij = min(floor(p / pane), vec2(3.0));
      p -= ij * pane; size = pane;
      id = vec2(ij.x + ij.y * 4.0 - kCell * 16.0, kSeed);
    }
    float h1 = kHash(id + 0.37), h2 = kHash(id * 1.7 + 5.1), h3 = kHash(id * 2.3 + 9.7), h4 = kHash(id * 3.1 + 1.9);
    bool lit = kShop || (kWindow ? kLit > 0.5 : h4 > 0.56);
    float depth = kShop ? 4.6 : 3.2 + 2.5 * h1;
    vec3 o = vec3(p, 0.0);
    vec3 tv = vec3((step(0.0, d.x) * size.x - o.x) / d.x, (step(0.0, d.y) * size.y - o.y) / d.y, -depth / d.z);
    float t = min(min(tv.x, tv.y), tv.z);
    vec3 q = o + d * t;
    float into = clamp(-q.z / depth, 0.0, 1.0);
    vec3 wallC = h2 < 0.3 ? vec3(0.74, 0.66, 0.54) : h2 < 0.5 ? vec3(0.52, 0.58, 0.54) : h2 < 0.65 ? vec3(0.62, 0.42, 0.3)
      : h2 < 0.8 ? vec3(0.42, 0.5, 0.62) : vec3(0.8, 0.77, 0.72);
    vec3 room;
    float fitting = 0.0;
    if (t == tv.y && d.y < 0.0) {
      room = kShop ? vec3(0.42, 0.39, 0.35) * (0.85 + 0.15 * step(0.5, fract(q.x * 1.7))) : vec3(0.26, 0.16, 0.09) * (0.75 + 0.5 * kHash(floor(vec2(q.x * 7.0, q.z * 0.8))));
    } else if (t == tv.y) {
      room = vec3(0.78);
      fitting = kShop ? step(0.55, fract(q.z * 0.6)) * step(abs(fract(q.x * 0.6) - 0.5), 0.1)
        : smoothstep(0.42, 0.18, length(vec2(q.x - size.x * 0.5, q.z + depth * 0.45)));
    } else if (kShop) {
      float along = t == tv.z ? q.x : -q.z;
      if (h3 < 0.26) { // stocked shelves: cartons, bottles, folded goods
        float shelf = floor(q.y / 0.5);
        float item = floor(along / (0.19 + 0.2 * h1) + shelf * 3.1);
        float k = kHash(vec2(item, shelf + h4 * 17.0)), k2 = kHash(vec2(item * 1.3, shelf + 4.0));
        vec3 goods = mix(vec3(0.16, 0.11, 0.08), vec3(0.62, 0.55, 0.43), k);
        goods = mix(goods, 0.3 + 0.24 * cos(6.2831 * (k2 + vec3(0.0, 0.33, 0.67))), step(0.62, k2));
        float fy = fract(q.y / 0.5);
        float stocked = step(q.y, 2.1) * step(0.12, fy) * step(fy, 0.38 + 0.5 * kHash(vec2(item * 2.3, shelf)))
          * step(0.08, fract(along / (0.19 + 0.2 * h1) + shelf * 3.1)) * step(0.14, k);
        float unit = kHash(vec2(floor(along / 1.35 + h4), h1 * 13.0)); // some bays of shelving hold less than others
        room = mix(wallC * 0.6, goods * (0.6 + 0.6 * unit), stocked * step(0.22, unit));
        room = mix(room, vec3(0.12, 0.08, 0.05), step(fy, 0.09) * step(q.y, 2.15));
        room = mix(room, vec3(0.1, 0.07, 0.05), step(abs(fract(along / 1.35 + h4) - 0.5), 0.02) * step(q.y, 2.2));
      } else if (h3 < 0.64) { // boutique: pale wall, framed displays, a rail of clothes
        room = mix(wallC, vec3(0.78, 0.74, 0.68), 0.6);
        float bay = fract(along / 1.25 + h4);
        float frame = step(abs(bay - 0.5), 0.3) * step(abs(q.y - 1.85), 0.42);
        room = mix(room, vec3(0.1 + 0.3 * h1, 0.16, 0.14 + 0.2 * h2), frame);
        float hung = step(0.55, q.y) * step(q.y, 1.35 - 0.12 * kHash(vec2(floor(along / 0.09), 2.0))) * step(0.5, fract(along / 2.6 + h2));
        room = mix(room, 0.22 + 0.2 * cos(6.2831 * (kHash(vec2(floor(along / 0.09), h4)) * 0.35 + h1 + vec3(0.0, 0.33, 0.67))), hung);
      } else { // cafe or bar: panelled wall, back bar with bottles, chalk board
        room = mix(vec3(0.3, 0.17, 0.09), wallC, step(1.15, q.y));
        room *= 0.85 + 0.15 * step(0.08, fract(along / 0.4));
        float bottle = step(1.2, q.y) * step(q.y, 1.55 + 0.1 * kHash(vec2(floor(along / 0.11), 5.0))) * step(0.25, fract(along / 0.11)) * step(abs(q.x - size.x * (0.3 + 0.4 * h1)), 0.9);
        room = mix(room, vec3(0.08, 0.14, 0.09) + 0.2 * kHash(vec2(floor(along / 0.11), 9.0)), bottle);
        room = mix(room, vec3(0.04, 0.05, 0.05), step(abs(q.x - size.x * (0.8 - 0.6 * h1)), 0.4) * step(abs(q.y - 1.85), 0.35));
      }
    } else if (t == tv.z) {
      room = wallC;
      float fx = q.x / size.x;
      float cab = step(abs(fx - (0.2 + 0.6 * h3)), 0.15) * step(q.y, 0.75 + 1.3 * h1);
      room = mix(room, vec3(0.18, 0.1, 0.05) + h4 * 0.14, cab);
      float pic = step(abs(fx - fract(h3 * 3.7) * 0.7 - 0.15), 0.09) * step(abs(q.y - 1.65), 0.25) * (1.0 - cab);
      room = mix(room, vec3(0.45 * h1, 0.3, 0.5 * h4), pic);
      float sofa = step(abs(fx - (0.75 - 0.5 * h1)), 0.2) * step(q.y, 0.82) * (1.0 - cab);
      room = mix(room, mix(vec3(0.14, 0.18, 0.28), vec3(0.42, 0.14, 0.1), h2), sofa);
    } else {
      room = wallC * 0.8;
      room = mix(room, vec3(0.12, 0.09, 0.07), step(abs(-q.z - depth * 0.6), 0.45) * step(q.y, 2.0) * step(0.5, h4));
    }
    if (kShop) {
      float tp = -(1.1 + h2) / d.z;
      vec3 m = o + d * tp;
      float unit = floor(m.x / 0.85 + h1 * 7.0), kind = kHash(vec2(unit, h4 * 31.0));
      float fx = fract(m.x / 0.85 + h1 * 7.0) - 0.5;
      bool stand = tp < t && kind > 0.45 && abs(fx) < 0.34 && m.y > 0.0 && m.y < 0.55 + kind * 0.6;
      // or somebody's silhouette, a mannequin, a tall plant
      bool figure = tp < t && kind < 0.14 && (length(vec2(fx * 0.85, (m.y - 1.52) * 1.0)) < 0.13 || (abs(fx) * 0.85 < 0.2 - 0.06 * step(m.y, 0.8) && m.y > 0.0 && m.y < 1.38));
      if (stand) room = mix(vec3(0.09, 0.06, 0.04), vec3(0.5, 0.4, 0.28), kHash(vec2(unit, floor(m.y / 0.24)))) * (0.55 + 0.45 * step(0.06, fract(m.y / 0.24)));
      if (figure) room = vec3(0.05 + 0.08 * h4, 0.045, 0.06);
    }
    float shown = 0.0; // what stands in the window itself catches the daylight
    if (kShop) {
      // a display just behind the glass, so that the eye has something near to set the depth of the room by
      float tq = -0.42 / d.z;
      vec3 m = o + d * tq;
      float slot = m.x / (0.46 + 0.22 * h2) + h3 * 11.0, unit = floor(slot), fx = fract(slot) - 0.5;
      float k = kHash(vec2(unit, h1 * 47.0)), k2 = kHash(vec2(unit, h2 * 23.0 + 3.0));
      if (tq < t && m.x > 0.06 && m.x < size.x - 0.06 && m.y > 0.0) {
        float deck = 0.42 + 0.16 * h4;
        vec3 tint = 0.33 + 0.17 * cos(6.2831 * (k2 * 0.6 + h1 + vec3(0.0, 0.33, 0.67))); // quiet colours, not sweets
        if (m.y < deck) { room = mix(vec3(0.34, 0.27, 0.2), wallC, 0.3) * (0.75 + 0.25 * step(0.06, fract(m.x / 0.31))); shown = 1.0; }
        else if (k < 0.13 && abs(fx) < 0.24 && m.y < deck + 0.16 + k * 1.6) { // cartons and tins, stacked
          room = mix(tint, vec3(0.72, 0.66, 0.54), step(0.5, k2)) * (0.7 + 0.3 * step(0.1, fract((m.y - deck) / 0.17))); shown = 1.0;
        } else if (k > 0.2 && k < 0.34) { // a vase of flowers or a potted plant
          if (abs(fx) < 0.09 && m.y < deck + 0.24) { room = vec3(0.62, 0.6, 0.55); shown = 1.0; }
          else if (length(vec2(fx * 0.6, m.y - deck - 0.4)) < 0.17 + 0.05 * kHash(floor(vec2(m.x, m.y) * 26.0))) { room = mix(vec3(0.1, 0.19, 0.06), tint, step(0.78, kHash(floor(vec2(m.x, m.y) * 31.0)))); shown = 1.0; }
        } else if (k > 0.34 && k < 0.41) { // a dress form
          float hy = m.y - deck;
          float wide = hy < 0.45 ? 0.03 : mix(0.3, 0.17, smoothstep(0.55, 0.9, hy)) + 0.12 * smoothstep(0.95, 1.12, hy);
          if (abs(fx) < wide && hy < 1.22) { room = hy < 0.45 ? vec3(0.07) : tint; shown = 1.0; }
        }
      }
    }
    float blind = (!kShop && h3 > 0.64) ? step(size.y * (0.48 + 0.26 * h1), p.y) : 0.0;
    float day = 1.0 - uNight;
    float daylight = day * (kShop ? 0.14 : 0.1) * (1.0 - 0.6 * into) + day * shown * 0.3;
    vec3 lamp = (kLit > 0.91 ? vec3(0.72, 0.86, 1.1) : vec3(1.0, 0.76, 0.5)) * (kShop ? 0.5 + 0.5 * h4 : 0.62 + 0.55 * h2)
      * (1.0 - 0.4 * into) * (0.55 + 0.45 * clamp(q.y / size.y, 0.0, 1.0));
    float power = lit ? mix(kShop ? 0.26 : 0.035, 1.0, uNight) : 0.0;
    if (kShop && h4 > 0.86) power *= 0.25; // shut for the night
    vec3 inside = room * (daylight + lamp * power + uNight * 0.01) + fitting * power * lamp * 2.5;
    vec3 blindC = vec3(0.66, 0.61, 0.52) * (0.86 + 0.14 * step(0.5, fract(p.y * 16.0)));
    inside = mix(inside, blindC * (daylight * 2.4 + lamp * power * 0.6), blind);
    // the recess above and beside the opening shades the pane a little
    totalEmissiveRadiance = inside;
    // the pane itself: a mirror of the street, every sheet hung a hair differently
    float mirror = (kShop ? 0.07 : 0.12) + (kShop ? 0.09 : 0.17) * kHash(id + 3.3);
    diffuseColor.rgb = vec3(mirror) * (kTower ? mix(vec3(0.85, 0.95, 1.1), vec3(1.15, 1.0, 0.82), step(0.6, fract(kSeed * 0.137))) : vec3(0.95, 1.0, 1.05));
    metalnessFactor = 1.0;
    roughnessFactor = 0.025 + blind * 0.1;
    normal = normalize(N + T * ((kHash(id + 7.7) - 0.5) * 0.05 + sin(p.y * 2.1 + h1 * 6.0) * 0.007)
      + B * ((kHash(id + 8.8) - 0.5) * 0.05 + sin(p.x * 1.7 + h2 * 6.0) * 0.007));
    vec3 R = inverseTransformDirection(reflect(-E, normal), viewMatrix);
    float az = atan(R.z, R.x) * 6.0;
    float skyline = 0.05 + 0.36 * kHash(vec2(floor(az + kNoise(vec2(az * 0.6, 1.0))), 3.0));
    float under = 1.0 - smoothstep(skyline - 0.02, skyline + 0.02, R.y);
    float opposite = smoothstep(0.35, 0.65, kNoise(vec2(az * 4.0, R.y * 14.0))) * 0.7;
    diffuseColor.rgb *= mix(vec3(1.0), mix(vec3(0.5, 0.46, 0.42), vec3(0.24, 0.26, 0.29), opposite), under);
    kAo = 0.6 + 0.4 * vAO;
  } else if (!kNeon && !kSign) {
    float wn = kNoise(vLocal.xz * 0.9 + vec2(vLocal.y * 0.37, 0.0));
    float grime = 1.0 - smoothstep(0.02, 1.5, vHeight + (wn - 0.5) * 0.9);
    float streak = smoothstep(0.55, 0.9, kNoise(vec2((vLocal.x + vLocal.z) * 3.7, vLocal.y * 0.3))) * wallMask;
    float patchy = kNoise(vLocal.xz * 0.13 + vec2(vLocal.y * 0.09, kSeed * 0.31));
    diffuseColor.rgb *= (1.0 - 0.36 * grime) * (1.0 - 0.14 * streak) * (0.9 + 0.2 * patchy);
    diffuseColor.rgb *= 0.72 + 0.28 * vAO;
    kAo = 0.34 + 0.66 * vAO;
    roughnessFactor = mix(roughnessFactor, 1.0, grime * 0.6);
  }
`;

// One material for every modelled building.
function kitMaterial({ map, emissive, aux, normal }) {
  const uniforms = { uNight: { value: 0 } };
  const m = new THREE.MeshStandardMaterial({
    map, emissiveMap: emissive, roughnessMap: aux, metalnessMap: aux, normalMap: normal,
    emissive: '#ffffff', emissiveIntensity: 0, roughness: 1, metalness: 1, alphaTest: 0.35,
  });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec4 paint; attribute vec4 inst; attribute vec4 info; attribute vec4 win;
        varying vec3 vPaint, vInst, vLocal, vUpV; varying float vAO, vCell, vSeed, vHeight, vTint; varying vec4 vWin;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vPaint = paint.rgb; vAO = paint.a; vInst = inst.rgb;
        vCell = info.x; vSeed = info.y; vHeight = info.z * 0.01; vTint = info.w;
        vWin = win * 64.0; vLocal = position; vUpV = normalMatrix * vec3(0.0, 1.0, 0.0);`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>${KIT_PARS}`)
      .replace('#include <color_fragment>', `
        float wallMask = texture2D(roughnessMap, vRoughnessMapUv).r * vTint;
        diffuseColor.rgb *= vPaint * mix(vec3(1.0), vInst, wallMask);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${KIT_SURFACE}`)
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>
        reflectedLight.indirectDiffuse *= kAo;
        reflectedLight.indirectSpecular *= kGlass ? 1.0 : kAo;`);
  };
  m.customProgramCacheKey = () => 'structure-kit-4';
  return { material: m, uniforms };
}

/* ============================== geometry builder ============================== */
class Build {
  constructor(T, counter = { n: 0 }) {
    this.T = T;
    this.p = []; this.n = []; this.uv = []; this.c = []; this.t = []; this.id = []; this.w = []; this.idx = [];
    this.counter = counter;
  }

  // small clutter, drawn only when the camera is near
  get detail() { return (this.extra ||= new Build(this.T, this.counter)); }

  nextCell() { return ++this.counter.n; }

  // Convex polygon, counter-clockwise from outside; fr holds a tile fraction per corner.
  // `win` places each corner (metres) inside the room seen through the glass.
  poly(pts, fr, name, { color = WHITE, tint = 0, cell = 0, win } = {}) {
    const tile = this.T[name];
    const n = V().subVectors(pts[1], pts[0]).cross(V().subVectors(pts[2], pts[0])).normalize();
    if (name === 'white' || name === 'light') fr = fr.map(([u, v]) => [0.35 + u * 0.3, 0.35 + v * 0.3]);
    if (cell && !win) {
      const w = pts[1].distanceTo(pts[0]), h = pts[pts.length - 1].distanceTo(pts[0]);
      win = { w, h, at: pts.length === 3 ? [[0, 0], [w, 0], [w / 2, h]] : [[0, 0], [w, 0], [w, h], [0, h]] };
    }
    const base = this.p.length / 3;
    for (let k = 0; k < pts.length; k++) {
      const p = pts[k], [fu, fv] = fr[k];
      this.p.push(p.x, p.y, p.z);
      this.n.push(n.x, n.y, n.z);
      this.uv.push((tile.x + 1.5 + fu * (tile.w - 3)) / ATLAS_W, 1 - (tile.y + 1.5 + (1 - fv) * (tile.h - 3)) / ATLAS_H);
      this.c.push(color.r, color.g, color.b);
      this.t.push(tint);
      this.id.push(cell);
      if (win) this.w.push(win.at[k][0], win.at[k][1], win.w, win.h);
      else this.w.push(0, 0, 0, 0);
    }
    for (let i = 1; i < pts.length - 1; i++) this.idx.push(base, base + i, base + i + 1);
    return this;
  }

  quad(a, b, c, d, name, o, [u0, u1, v0, v1] = [0, 1, 0, 1]) {
    return this.poly([a, b, c, d], [[u0, v0], [u1, v0], [u1, v1], [u0, v1]], name, o);
  }

  tri(a, b, c, name, o) { return this.poly([a, b, c], [[0, 0], [1, 0], [0.5, 1]], name, o); }

  // large surface, split so the texture keeps its scale
  sheet(a, b, c, d, name, o, size = 2.6) {
    const nx = Math.max(1, Math.ceil(a.distanceTo(b) / size)), ny = Math.max(1, Math.ceil(a.distanceTo(d) / size));
    const at = (u, v) => V().lerpVectors(a, b, u).lerp(V().lerpVectors(d, c, u), v);
    for (let i = 0; i < nx; i++) {
      for (let j = 0; j < ny; j++) this.quad(at(i / nx, j / ny), at((i + 1) / nx, j / ny), at((i + 1) / nx, (j + 1) / ny), at(i / nx, (j + 1) / ny), name, o);
    }
    return this;
  }

  // vertical plane starting at origin, running along `right`
  face(origin, right) {
    const normal = V().crossVectors(right, V(0, 1, 0));
    return { at: (x, y, z = 0) => V().copy(origin).addScaledVector(right, x).addScaledVector(normal, z).setY(origin.y + y) };
  }

  rect(f, x0, y0, x1, y1, name, o, z = 0, fr) {
    return this.quad(f.at(x0, y0, z), f.at(x1, y0, z), f.at(x1, y1, z), f.at(x0, y1, z), name, o, fr);
  }

  wall(f, x0, y0, x1, y1, name, o, cw = 3, ch = 3, z = 0) {
    for (let a = x0; a < x1 - 0.01; a += cw) {
      const b = Math.min(x1, a + cw);
      for (let c = y0; c < y1 - 0.01; c += ch) {
        const d = Math.min(y1, c + ch);
        this.rect(f, a, c, b, d, name, o, z, [0, (b - a) / cw, 0, (d - c) / ch]);
      }
    }
    return this;
  }

  // wall with a recessed window
  bay(f, x, y, w, h, name, o = {}, depth = 0.2) {
    const [u0, u1, v0, v1] = this.T[name].open;
    const xa = x + u0 * w, xb = x + u1 * w, ya = y + v0 * h, yb = y + v1 * h;
    this.rect(f, x, y, xa, y + h, name, o, 0, [0, u0, 0, 1]);
    this.rect(f, xb, y, x + w, y + h, name, o, 0, [u1, 1, 0, 1]);
    this.rect(f, xa, y, xb, ya, name, o, 0, [u0, u1, 0, v0]);
    this.rect(f, xa, yb, xb, y + h, name, o, 0, [u0, u1, v1, 1]);
    const side = { ...o, color: (o.color || WHITE).clone().multiplyScalar(0.8) };
    this.quad(f.at(xa, ya), f.at(xa, ya, -depth), f.at(xa, yb, -depth), f.at(xa, yb), 'white', side);
    this.quad(f.at(xb, ya, -depth), f.at(xb, ya), f.at(xb, yb), f.at(xb, yb, -depth), 'white', side);
    this.quad(f.at(xa, ya), f.at(xb, ya), f.at(xb, ya, -depth), f.at(xa, ya, -depth), 'white', side);
    this.quad(f.at(xa, yb, -depth), f.at(xb, yb, -depth), f.at(xb, yb), f.at(xa, yb), 'white', side);
    const win = { w, h, at: [[xa - x, ya - y], [xb - x, ya - y], [xb - x, yb - y], [xa - x, yb - y]] };
    return this.rect(f, xa, ya, xb, yb, name, { cell: this.nextCell(), win }, -depth, [u0, u1, v0, v1]);
  }

  // box in the coordinates of a wall face: from z0 to z1 out from it
  slab(f, x0, y0, x1, y1, z0, z1, name, o, front = name) {
    this.quad(f.at(x0, y0, z1), f.at(x1, y0, z1), f.at(x1, y1, z1), f.at(x0, y1, z1), front, o);
    this.quad(f.at(x1, y0, z1), f.at(x1, y0, z0), f.at(x1, y1, z0), f.at(x1, y1, z1), name, o);
    this.quad(f.at(x0, y0, z0), f.at(x0, y0, z1), f.at(x0, y1, z1), f.at(x0, y1, z0), name, o);
    this.quad(f.at(x0, y1, z1), f.at(x1, y1, z1), f.at(x1, y1, z0), f.at(x0, y1, z0), name, o);
    this.quad(f.at(x0, y0, z0), f.at(x1, y0, z0), f.at(x1, y0, z1), f.at(x0, y0, z1), name, o);
    return this;
  }

  box(x0, y0, z0, x1, y1, z1, name, o, { top = true, bottom = false, back = true, cw = 3, ch = 3 } = {}) {
    this.wall(this.face(V(x0, 0, z1), V(1, 0, 0)), 0, y0, x1 - x0, y1, name, o, cw, ch);
    if (back) this.wall(this.face(V(x1, 0, z0), V(-1, 0, 0)), 0, y0, x1 - x0, y1, name, o, cw, ch);
    this.wall(this.face(V(x1, 0, z1), V(0, 0, -1)), 0, y0, z1 - z0, y1, name, o, cw, ch);
    this.wall(this.face(V(x0, 0, z0), V(0, 0, 1)), 0, y0, z1 - z0, y1, name, o, cw, ch);
    if (top) this.quad(V(x0, y1, z1), V(x1, y1, z1), V(x1, y1, z0), V(x0, y1, z0), name, o);
    if (bottom) this.quad(V(x0, y0, z0), V(x1, y0, z0), V(x1, y0, z1), V(x0, y0, z1), name, o);
    return this;
  }

  cyl(cx, y0, cz, r0, r1, h, n, name, o, cap = true) {
    const at = (i, r, y) => V(cx + Math.cos((i / n) * Math.PI * 2) * r, y, cz - Math.sin((i / n) * Math.PI * 2) * r);
    for (let i = 0; i < n; i++) {
      this.quad(at(i, r0, y0), at(i + 1, r0, y0), at(i + 1, r1, y0 + h), at(i, r1, y0 + h), name, o);
      if (cap && r1 > 0.01) this.tri(V(cx, y0 + h, cz), at(i, r1, y0 + h), at(i + 1, r1, y0 + h), name, o);
    }
    return this;
  }

  // gable roof with its ridge parallel to x (axis 'x') or pointing forward (axis 'z')
  roof(axis, cx, y, cz, w, d, rise, over, name, o, gable, gableO) {
    const span = axis === 'x' ? d : w, len = axis === 'x' ? w : d;
    const hs = span / 2 + over, hl = len / 2 + over, eave = y - (over * rise) / (span / 2), top = y + rise;
    // (a, y, b): a across the slopes, b along the ridge
    const P = axis === 'x' ? (a, py, b) => V(cx + b, py, cz + a) : (a, py, b) => V(cx - a, py, cz + b);
    const under = { color: C('#5a4634') };
    for (const s of [1, -1]) {
      const c = [P(s * hs, eave, -s * hl), P(s * hs, eave, s * hl), P(0, top, s * hl), P(0, top, -s * hl)];
      this.sheet(c[0], c[1], c[2], c[3], name, o);
      const low = c.map((p) => V(p.x, p.y - 0.12, p.z));
      this.quad(low[1], low[0], low[3], low[2], 'timber', under);
      this.quad(low[0], low[1], c[1], c[0], 'white', under);
      this.quad(low[1], low[2], c[2], c[1], 'white', under);
      this.quad(low[3], low[0], c[0], c[3], 'white', under);
      // gutter under the eave and a ridge cap
      this.detail.quad(V().copy(low[0]).add(V(0, -0.1, 0)), V().copy(low[1]).add(V(0, -0.1, 0)), c[1], c[0], 'white', { color: C('#4d5054') });
    }
    this.detail.quad(P(0.16, top - 0.03, -hl), P(0.16, top - 0.03, hl), P(0, top + 0.12, hl), P(0, top + 0.12, -hl), name, o);
    this.detail.quad(P(-0.16, top - 0.03, hl), P(-0.16, top - 0.03, -hl), P(0, top + 0.12, -hl), P(0, top + 0.12, hl), name, o);
    if (gable) {
      for (const s of [1, -1]) this.tri(P(s * span / 2, y, s * len / 2), P(-s * span / 2, y, s * len / 2), P(0, top, s * len / 2), gable, gableO);
    }
    return this;
  }

  mansard(cx, y, cz, w, d, h, ix, iz, name, o) {
    const B = (sx, sz) => V(cx + (sx * w) / 2, y, cz + (sz * d) / 2);
    const U = (sx, sz) => V(cx + sx * (w / 2 - ix), y + h, cz + sz * (d / 2 - iz));
    this.sheet(B(-1, 1), B(1, 1), U(1, 1), U(-1, 1), name, o);
    this.sheet(B(1, -1), B(-1, -1), U(-1, -1), U(1, -1), name, o);
    this.sheet(B(1, 1), B(1, -1), U(1, -1), U(1, 1), name, o);
    this.sheet(B(-1, -1), B(-1, 1), U(-1, 1), U(-1, -1), name, o);
    return this.sheet(U(-1, 1), U(1, 1), U(1, -1), U(-1, -1), 'gravel', {});
  }

  pyramid(cx, y, cz, w, d, h, name, o) {
    const P = (sx, sz) => V(cx + (sx * w) / 2, y, cz + (sz * d) / 2), a = V(cx, y + h, cz);
    for (const [p, q] of [[[-1, 1], [1, 1]], [[1, 1], [1, -1]], [[1, -1], [-1, -1]], [[-1, -1], [-1, 1]]]) this.tri(P(...p), P(...q), a, name, o);
    return this;
  }

  // thin cut-out panel seen from both sides (railings, flower boxes)
  screen(a, b, h, name, o, size = 2) {
    const n = Math.max(1, Math.round(a.distanceTo(b) / size));
    for (let i = 0; i < n; i++) {
      const p = V().lerpVectors(a, b, i / n), q = V().lerpVectors(a, b, (i + 1) / n);
      const pt = V(p.x, p.y + h, p.z), qt = V(q.x, q.y + h, q.z);
      this.quad(p, q, qt, pt, name, o);
      this.quad(q, p, pt, qt, name, o);
    }
    return this;
  }

  data() {
    return {
      p: Float32Array.from(this.p), n: Float32Array.from(this.n), uv: Float32Array.from(this.uv), c: Float32Array.from(this.c),
      t: Uint8Array.from(this.t), id: Int16Array.from(this.id), w: Float32Array.from(this.w), idx: Uint32Array.from(this.idx),
    };
  }
}

/* ============================= baked occlusion ============================== */
// Casts short rays from every vertex against a voxel copy of the building.
function bakeAO(parts, cell = 0.3, reach = 2.4) {
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (const g of parts) for (let i = 0; i < g.p.length; i++) { lo[i % 3] = Math.min(lo[i % 3], g.p[i]); hi[i % 3] = Math.max(hi[i % 3], g.p[i]); }
  lo[1] = Math.max(lo[1], -1);
  const size = [0, 1, 2].map((k) => Math.ceil((hi[k] - lo[k]) / cell) + 3);
  // one grid of the masonry and one with the clutter as well: air conditioners and pipes shade each
  // other, but baked into a wall's sparse corners they would leave metre-wide dark stains
  const solidGrid = new Uint8Array(size[0] * size[1] * size[2]), grid = new Uint8Array(solidGrid.length);
  const index = (x, y, z) => {
    const i = Math.floor((x - lo[0]) / cell) + 1, j = Math.floor((y - lo[1]) / cell) + 1, k = Math.floor((z - lo[2]) / cell) + 1;
    return i < 0 || j < 0 || k < 0 || i >= size[0] || j >= size[1] || k >= size[2] ? -1 : i + size[0] * (j + size[1] * k);
  };
  for (const g of parts) {
    for (let t = 0; t < g.idx.length; t += 3) {
      const [a, b, c] = [g.idx[t] * 3, g.idx[t + 1] * 3, g.idx[t + 2] * 3];
      const u = [g.p[b] - g.p[a], g.p[b + 1] - g.p[a + 1], g.p[b + 2] - g.p[a + 2]], v = [g.p[c] - g.p[a], g.p[c + 1] - g.p[a + 1], g.p[c + 2] - g.p[a + 2]];
      const nu = Math.ceil(Math.hypot(...u) / (cell * 0.7)) || 1, nv = Math.ceil(Math.hypot(...v) / (cell * 0.7)) || 1;
      for (let i = 0; i <= nu; i++) {
        for (let j = 0; j <= nv; j++) {
          let s = i / nu, r = j / nv;
          if (s + r > 1) { s = 1 - s; r = 1 - r; }
          const at = index(g.p[a] + u[0] * s + v[0] * r, g.p[a + 1] + u[1] * s + v[1] * r, g.p[a + 2] + u[2] * s + v[2] * r);
          if (at >= 0) { grid[at] = 1; if (g === parts[0]) solidGrid[at] = 1; }
        }
      }
    }
  }
  // cosine-weighted directions around +z
  const rays = Array.from({ length: 14 }, (_, i) => {
    const r = Math.sqrt((i + 0.5) / 14), a = i * 2.39996;
    return [r * Math.cos(a), r * Math.sin(a), Math.sqrt(1 - r * r)];
  });
  return parts.map((g) => {
    const shading = g === parts[0] ? solidGrid : grid;
    const ao = new Uint8Array(g.p.length / 3), memo = new Map();
    for (let i = 0; i < ao.length; i++) {
      const p = [g.p[i * 3], g.p[i * 3 + 1], g.p[i * 3 + 2]], n = [g.n[i * 3], g.n[i * 3 + 1], g.n[i * 3 + 2]];
      const key = `${p.map((v) => Math.round(v * 20))}|${n.map((v) => Math.round(v * 4))}`;
      let value = memo.get(key);
      if (value === undefined) {
        const up = Math.abs(n[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
        const t = [up[1] * n[2] - up[2] * n[1], up[2] * n[0] - up[0] * n[2], up[0] * n[1] - up[1] * n[0]];
        const tl = Math.hypot(...t) || 1;
        const tx = t.map((v) => v / tl), ty = [n[1] * tx[2] - n[2] * tx[1], n[2] * tx[0] - n[0] * tx[2], n[0] * tx[1] - n[1] * tx[0]];
        let shut = 0;
        for (const [x, y, z] of rays) {
          const d = [0, 1, 2].map((k) => tx[k] * x + ty[k] * y + n[k] * z);
          for (let step = 0.42; step < reach; step += cell) {
            const at = index(p[0] + d[0] * step + n[0] * 0.12, p[1] + d[1] * step + n[1] * 0.12, p[2] + d[2] * step + n[2] * 0.12);
            if (at >= 0 && shading[at]) { shut += 1 - (step / reach) * 0.7; break; }
          }
        }
        value = Math.round(255 * Math.max(0.25, 1 - (shut / rays.length) * 1.05));
        memo.set(key, value);
      }
      ao[i] = value;
    }
    return ao;
  });
}

// A finished building type: typed arrays for the body and the clutter, with its occlusion.
function prefab(build, occlude = true) {
  const parts = [build.data(), (build.extra || new Build(build.T)).data()];
  const ao = occlude ? bakeAO(parts) : parts.map((g) => new Uint8Array(g.p.length / 3).fill(255));
  parts.forEach((g, i) => { g.ao = ao[i]; });
  // the footprint casts a soft contact shadow on the ground
  const g = parts[0];
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
  for (let i = 0; i < g.p.length; i += 3) {
    if (g.p[i + 1] > 0.6 || g.p[i + 1] < -0.4) continue;
    x0 = Math.min(x0, g.p[i]); x1 = Math.max(x1, g.p[i]); z0 = Math.min(z0, g.p[i + 2]); z1 = Math.max(z1, g.p[i + 2]);
  }
  if (x0 > x1) { // foundations reach far below ground: use every corner near the base
    for (let i = 0; i < g.p.length; i += 3) {
      if (g.p[i + 1] > 3.2) continue;
      x0 = Math.min(x0, g.p[i]); x1 = Math.max(x1, g.p[i]); z0 = Math.min(z0, g.p[i + 2]); z1 = Math.max(z1, g.p[i + 2]);
    }
  }
  return { base: g, detail: parts[1], foot: x0 < x1 ? [x0, x1, z0, z1] : null };
}

/* ================================ clutter ================================ */
const metal = () => ({ color: C('#7d8287') });
const downpipe = (D, x, z, y1, color = '#8c9196') => {
  D.cyl(x, 0, z, 0.055, 0.055, y1, 6, 'white', { color: C(color) }, false);
  for (let y = 1.4; y < y1; y += 2.6) D.box(x - 0.09, y, z - 0.09, x + 0.09, y + 0.07, z + 0.04, 'white', metal());
};
// an air conditioner's outdoor unit hung on a wall
const aircon = (D, f, x, y) => {
  const o = { color: C('#dcdad2') };
  D.slab(f, x, y, x + 0.82, y + 0.56, 0.06, 0.36, 'white', o, 'grille');
  for (const bx of [x + 0.08, x + 0.68]) D.slab(f, bx, y - 0.07, bx + 0.06, y, 0, 0.36, 'white', metal());
  D.slab(f, x + 0.9, y - 0.9, x + 0.94, y + 0.3, 0.01, 0.05, 'white', metal());
};
// alternating corner stones
const quoins = (D, f, width, y0, y1, o) => {
  let big = true;
  for (let y = y0; y < y1 - 0.2; y += 0.36, big = !big) {
    const w = big ? 0.55 : 0.34;
    D.slab(f, -0.03, y, w, y + 0.32, -0.05, 0.05, 'ashlar', o);
    D.slab(f, width - w, y, width + 0.03, y + 0.32, -0.05, 0.05, 'ashlar', o);
  }
};
const tvAntenna = (D, x, y, z, h = 2.4) => {
  D.cyl(x, y, z, 0.025, 0.02, h, 5, 'white', metal(), false);
  for (let i = 0; i < 5; i++) D.box(x - 0.45 + i * 0.03, y + h - 0.1 - i * 0.16, z - 0.012, x + 0.45 - i * 0.03, y + h - 0.075 - i * 0.16, z + 0.012, 'white', metal());
};
const dish = (D, x, y, z) => {
  D.cyl(x, y, z, 0.03, 0.03, 0.55, 5, 'white', metal(), false);
  D.cyl(x, y + 0.45, z + 0.06, 0.34, 0.3, 0.06, 12, 'white', { color: C('#cfd2d4') });
};
// mechanical plant and pipes on a flat roof
const roofClutter = (D, x0, x1, z0, z1, y, r, count = 4) => {
  for (let i = 0; i < count; i++) {
    const w = 0.8 + r() * 1.4, d = 0.7 + r() * 1.1, h = 0.45 + r() * 0.7;
    const x = lerp(x0, x1 - w, r()), z = lerp(z0, z1 - d, r());
    D.box(x, y, z, x + w, y + h, z + d, 'white', { color: C(pick(['#bfc2c3', '#9aa0a4', '#d0cec6'], r())) }, { cw: 3 });
    D.quad(V(x + 0.1, y + 0.1, z + d + 0.012), V(x + w - 0.1, y + 0.1, z + d + 0.012), V(x + w - 0.1, y + h - 0.1, z + d + 0.012), V(x + 0.1, y + h - 0.1, z + d + 0.012), r() < 0.5 ? 'grille' : 'louver', {});
    if (r() < 0.6) D.cyl(x + w / 2, y + h, z + d / 2, 0.13, 0.13, 0.35 + r() * 0.5, 7, 'white', metal());
  }
  for (let i = 0; i < 2; i++) {
    const z = lerp(z0, z1, r());
    D.box(x0, y + 0.12, z, x1, y + 0.24, z + 0.12, 'white', metal(), { cw: 4 });
  }
};
// iron fire stairs zig-zagging down a facade
const fireEscape = (D, f, x0, x1, first, step, floors) => {
  const iron = { color: C('#33363a') };
  for (let j = 0; j < floors; j++) {
    const y = first + j * step;
    D.slab(f, x0, y - 0.07, x1, y, 0, 0.95, 'white', iron, 'white');
    D.quad(f.at(x0, y + 0.005, 0.95), f.at(x1, y + 0.005, 0.95), f.at(x1, y + 0.005, 0), f.at(x0, y + 0.005, 0), 'grate', {});
    D.screen(f.at(x0, y, 0.93), f.at(x1, y, 0.93), 1.0, 'railIron', {}, 1.3);
    D.screen(f.at(x0, y, 0), f.at(x0, y, 0.93), 1.0, 'railIron', {}, 1.3);
    D.screen(f.at(x1, y, 0.93), f.at(x1, y, 0), 1.0, 'railIron', {}, 1.3);
    if (j < floors - 1) {
      const a = j % 2 ? x1 - 0.2 : x0 + 0.2, b = j % 2 ? x0 + 0.2 : x1 - 0.2;
      for (const z of [0.25, 0.8]) D.quad(f.at(a, y, z), f.at(b, y + step, z), f.at(b, y + step + 0.09, z), f.at(a, y + 0.09, z), 'white', iron);
      for (let k = 1; k < 10; k++) {
        const x = lerp(a, b, k / 10), yy = y + (step * k) / 10;
        D.slab(f, x - 0.13, yy, x + 0.13, yy + 0.03, 0.25, 0.8, 'white', iron);
      }
    }
  }
};

/* ================================ architecture ================================ */
const WALL = { tint: 1 };
const col = (hex, extra) => ({ color: C(hex), ...extra });

function shutters(B, f, x, y, w, h, win, name) {
  const [u0, u1, v0, v1] = B.T[win].open;
  const xa = x + u0 * w, xb = x + u1 * w, ya = y + v0 * h, yb = y + v1 * h, sw = (xb - xa) * 0.48;
  for (const [a, b] of [[xa - sw, xa - 0.02], [xb + 0.02, xb + sw]]) B.rect(f, a, ya, b, yb, name, {}, 0.07);
}

function medHouse(T, v, e = 0) {
  const B = new Build(T), w = [9, 7.6, 11, 6.2][v], d = 7, floors = [2, 3, 2, 3][v] + e, fh = 3.05, H = floors * fh;
  const shut = ['shutGreen', 'shutBlue', 'shutBrown', 'shutGreen'][v];
  B.box(-w / 2 - 0.2, -6, -d / 2 - 0.2, w / 2 + 0.2, 0.05, d / 2 + 0.2, 'rubble', col('#c4b8a2'));
  const f = B.face(V(-w / 2, 0, d / 2), V(1, 0, 0)), bays = Math.round(w / 2.5), bw = w / bays;
  for (let j = 0; j < floors; j++) {
    for (let i = 0; i < bays; i++) {
      if (j === 0 && i === Math.floor(bays / 2)) {
        B.wall(f, i * bw, 0, (i + 1) * bw, fh, 'plaster', WALL);
        B.rect(f, i * bw + bw * 0.22, 0, i * bw + bw * 0.78, 2.4, 'door', {}, 0.04);
      } else {
        B.bay(f, i * bw, j * fh, bw, fh, 'winMed', WALL);
        shutters(B, f, i * bw, j * fh, bw, fh, 'winMed', shut);
      }
    }
  }
  const sides = [B.face(V(w / 2, 0, d / 2), V(0, 0, -1)), B.face(V(-w / 2, 0, -d / 2), V(0, 0, 1))];
  for (const s of sides) {
    for (let j = 0; j < floors; j++) {
      for (const x of [0.5, 4]) {
        B.bay(s, x, j * fh, 2.5, fh, 'winMed', WALL);
        shutters(B, s, x, j * fh, 2.5, fh, 'winMed', shut);
      }
      B.wall(s, 0, j * fh, 0.5, (j + 1) * fh, 'plaster', WALL);
      B.wall(s, 3, j * fh, 4, (j + 1) * fh, 'plaster', WALL);
      B.wall(s, 6.5, j * fh, d, (j + 1) * fh, 'plaster', WALL);
    }
  }
  backWall(B, B.face(V(w / 2, 0, -d / 2), V(-1, 0, 0)), w, 0, floors, fh, 'plaster', 'winMed', bays);
  // balcony on the first floor
  B.box(-w * 0.32, fh - 0.14, d / 2, w * 0.32, fh, d / 2 + 0.75, 'concrete', col('#cabfae'), { bottom: true });
  B.screen(V(-w * 0.32, fh, d / 2 + 0.73), V(w * 0.32, fh, d / 2 + 0.73), 0.95, 'railIron');
  if (v === 3) {
    B.sheet(V(-w / 2, H, d / 2), V(w / 2, H, d / 2), V(w / 2, H, -d / 2), V(-w / 2, H, -d / 2), 'terracotta', col('#e8d4c0'));
    for (const [x0, z0, x1, z1] of [[-w / 2, d / 2 - 0.2, w / 2, d / 2], [-w / 2, -d / 2, w / 2, -d / 2 + 0.2], [-w / 2, -d / 2, -w / 2 + 0.2, d / 2], [w / 2 - 0.2, -d / 2, w / 2, d / 2]]) {
      B.box(x0, H, z0, x1, H + 0.8, z1, 'plaster', WALL);
    }
    B.box(-w / 2, H, -d / 2, -w / 2 + 2.6, H + 2.4, -d / 2 + 2.6, 'plaster', WALL, { top: false });
    B.pyramid(-w / 2 + 1.3, H + 2.4, -d / 2 + 1.3, 3, 3, 1, 'terracotta');
  } else {
    B.roof('x', 0, H, 0, w, d, 1.7, 0.45, 'terracotta', {}, 'plaster', WALL);
    B.box(w * 0.22, H + 0.4, -1.4, w * 0.22 + 0.7, H + 2.3, -0.7, 'plaster', WALL);
    B.box(w * 0.22 - 0.1, H + 2.3, -1.5, w * 0.22 + 0.8, H + 2.5, -0.6, 'terracotta');
  }
  const D = B.detail, z = d / 2, [u0, u1, v0] = B.T.winMed.open;
  downpipe(D, -w / 2 + 0.12, z + 0.08, H);
  aircon(D, sides[v % 2], 1.1, fh + 0.35);
  for (let j = 0; j < floors; j++) {
    for (let i = 0; i < bays; i++) {
      if (j === 0 && i === Math.floor(bays / 2)) {
        D.slab(f, i * bw + bw * 0.18, -0.4, i * bw + bw * 0.82, 0.12, 0, 0.38, 'rubble', col('#bdb4a2'));
        D.slab(f, i * bw + bw * 0.8, 2.05, i * bw + bw * 0.88, 2.42, 0, 0.16, 'glow', {});
        continue;
      }
      D.slab(f, i * bw + u0 * bw - 0.09, j * fh + v0 * fh - 0.09, i * bw + u1 * bw + 0.09, j * fh + v0 * fh, 0, 0.11, 'white', col('#d9d2c2'));
      if ((i + j + v) % 3 === 0) D.screen(f.at(i * bw + u0 * bw, j * fh + v0 * fh, 0.12), f.at(i * bw + u1 * bw, j * fh + v0 * fh, 0.12), 0.34, 'flowers', {}, 1);
    }
  }
  if (v !== 3) tvAntenna(D, -w * 0.25, H + 1.2, 0, 1.6);
  if (v === 0 || v === 2) bougainvillea(D, f, v === 0 ? w - 0.5 : 0.45, H - 0.5, v);
  return prefab(B);
}

// a climber that has taken over one corner of the house and started along the eaves
function bougainvillea(D, f, x, top, seed) {
  const r = rng(seed + 700), flower = ['#b8246e', '#d63d86', '#9c1f62', '#e0679d'], leaf = ['#3f5e2a', '#557a32'];
  const inward = seed === 0 ? -1 : 1;
  for (let i = 0; i < 380; i++) {
    const along2 = i > 280; // the last of it runs under the eaves
    const t = r(), cx = along2 ? x + inward * t * 3.2 : x + (r() - 0.5) * (0.5 + t * 1.1), cy = along2 ? top - r() * r() * 0.8 : 0.15 + t * (top - 0.3);
    const size = 0.07 + r() * 0.085, out = 0.08 + r() * 0.18, a = r() * 6.3, dx = Math.cos(a) * size, dy = Math.sin(a) * size;
    const tint = col(cy > 1.2 && r() < 0.68 ? pick(flower, r()) : pick(leaf, r()));
    D.quad(f.at(cx - dx, cy - dy, out), f.at(cx + dy, cy - dx, out + 0.03), f.at(cx + dx, cy + dy, out), f.at(cx - dy, cy + dx, out - 0.03), 'white', tint);
  }
  D.slab(f, x - 0.05, 0, x + 0.05, 2.2, 0.02, 0.1, 'timber', col('#6a4a30'));
}

// the courtyard side of a house: the same windows, flat, with no trim (rows behind the first show these)
function backWall(B, f, w, ground, floors, fh, stuff, win, bays, skin = WALL) {
  if (ground > 0) B.wall(f, 0, 0, w, ground, stuff, skin, 4, 4);
  const bw = w / bays;
  for (let j = 0; j < floors; j++) {
    const y = ground + j * fh;
    for (let i = 0; i < bays; i++) B.rect(f, i * bw, y, (i + 1) * bw, y + fh, win, { tint: 1, cell: B.nextCell() });
  }
}

// a Riviera villa: two storeys under a shallow roof, a square belvedere at one end, round-headed
// loggia below and a pergola hung with vine on the sea side
function villa(T) {
  const B = new Build(T), w = 10.4, d = 7.4, fh = 3.2, H = fh * 2, x = w / 2, z = d / 2, stone = col('#e9e0cc');
  B.box(-x - 0.2, -6, -z - 0.2, x + 0.2, 0.3, z + 0.2, 'rubble', col('#c4b8a2'));
  const f = B.face(V(-x, 0.3, z), V(1, 0, 0)), bw = w / 4;
  for (let i = 0; i < 4; i++) {
    if (i < 3) { // the loggia: a dark recess behind three arches
      B.rect(f, i * bw + 0.15, 0, (i + 1) * bw - 0.15, 2.7, i === 1 ? 'door' : 'winChurch', i === 1 ? {} : { cell: B.nextCell() }, -0.5);
      B.wall(f, i * bw, 2.7, (i + 1) * bw, fh, 'plaster', WALL);
      for (const [a, b] of [[i * bw, i * bw + 0.15], [(i + 1) * bw - 0.15, (i + 1) * bw]]) B.rect(f, a, 0, b, 2.7, 'plaster', WALL);
      const mid = i * bw + bw / 2, r = bw / 2 - 0.15;
      for (let k = 0; k < 6; k++) {
        const a0 = Math.PI - (k / 6) * Math.PI, a1 = Math.PI - ((k + 1) / 6) * Math.PI;
        B.quad(f.at(mid + Math.cos(a0) * r, 2.7 - 0.62 + Math.sin(a0) * 0.62), f.at(mid + Math.cos(a1) * r, 2.7 - 0.62 + Math.sin(a1) * 0.62), f.at(mid + Math.cos(a1) * r, 2.7), f.at(mid + Math.cos(a0) * r, 2.7), 'plaster', WALL);
      }
      B.quad(f.at(i * bw + 0.15, 0, -0.5), f.at(i * bw + 0.15, 0), f.at(i * bw + 0.15, 2.7), f.at(i * bw + 0.15, 2.7, -0.5), 'white', col('#8d8270'));
      B.quad(f.at((i + 1) * bw - 0.15, 0), f.at((i + 1) * bw - 0.15, 0, -0.5), f.at((i + 1) * bw - 0.15, 2.7, -0.5), f.at((i + 1) * bw - 0.15, 2.7), 'white', col('#8d8270'));
    } else B.bay(f, i * bw, 0, bw, fh, 'winMed', WALL);
    B.bay(f, i * bw, fh, bw, fh, 'winMed', WALL);
    shutters(B, f, i * bw, fh, bw, fh, 'winMed', 'shutBlue');
  }
  B.box(-x - 0.1, 0.3 + fh - 0.08, z - 0.05, x + 0.1, 0.3 + fh + 0.1, z + 0.14, 'white', stone, { back: false, cw: 3 });
  for (const s of [B.face(V(x, 0.3, z), V(0, 0, -1)), B.face(V(-x, 0.3, -z), V(0, 0, 1))]) {
    for (let j = 0; j < 2; j++) {
      for (const a of [0.6, 4.2]) B.bay(s, a, j * fh, 2.6, fh, 'winMed', WALL);
      B.wall(s, 0, j * fh, 0.6, (j + 1) * fh, 'plaster', WALL); B.wall(s, 3.2, j * fh, 4.2, (j + 1) * fh, 'plaster', WALL); B.wall(s, 6.8, j * fh, d, (j + 1) * fh, 'plaster', WALL);
    }
  }
  backWall(B, B.face(V(x, 0.3, -z), V(-1, 0, 0)), w, 0, 2, fh, 'plaster', 'winMed', 4);
  B.roof('x', 0, H + 0.3, 0, w, d, 1.4, 0.55, 'terracotta', {}, 'plaster', WALL);
  // belvedere
  const tx = x - 1.7, top = H + 3.4;
  B.box(tx - 1.6, H, -1.6, tx + 1.6, top, 1.6, 'plaster', WALL, { top: false });
  for (const s of [B.face(V(tx - 1.6, 0, 1.6), V(1, 0, 0)), B.face(V(tx + 1.6, 0, 1.6), V(0, 0, -1)), B.face(V(tx + 1.6, 0, -1.6), V(-1, 0, 0)), B.face(V(tx - 1.6, 0, -1.6), V(0, 0, 1))]) {
    for (const a of [0.35, 1.75]) B.rect(s, a, H + 1.7, a + 1.1, H + 2.95, 'winChurch', { cell: B.nextCell() }, 0.03);
  }
  B.box(tx - 1.8, top, -1.8, tx + 1.8, top + 0.16, 1.8, 'white', stone, { bottom: true, cw: 4 });
  B.pyramid(tx, top + 0.16, 0, 3.7, 3.7, 1.25, 'terracotta');
  // pergola
  const D = B.detail, wood = col('#8a6a4a'), r = rng(911);
  for (let px = -x + 0.3; px <= 0.9; px += 2.2) B.box(px - 0.09, -1, z + 2.6, px + 0.09, 2.75, z + 2.78, 'timber', wood, { cw: 1 });
  for (let px = -x + 0.3; px <= 1; px += 0.55) D.box(px - 0.04, 2.75, z, px + 0.04, 2.83, z + 2.85, 'timber', wood, { cw: 3 });
  B.box(-x + 0.1, 2.63, z + 2.62, 1.2, 2.77, z + 2.76, 'timber', wood, { cw: 3, bottom: true });
  for (let i = 0; i < 170; i++) {
    const px = -x + 0.2 + r() * (x + 0.9), pz = z + r() * 2.9, py = 2.86 + r() * 0.18 - (pz > z + 2.6 ? r() * 0.6 : 0), size = 0.16 + r() * 0.18, a = r() * 6.3;
    const dx = Math.cos(a) * size, dz = Math.sin(a) * size;
    D.quad(V(px - dx, py, pz - dz), V(px - dz, py + 0.04, pz + dx), V(px + dx, py, pz + dz), V(px + dz, py - 0.04, pz - dx), 'white', col(pick(['#4f7a2e', '#6a913a', '#3d6226'], r())));
    D.quad(V(px + dz, py - 0.04, pz - dx), V(px + dx, py, pz + dz), V(px - dz, py + 0.04, pz + dx), V(px - dx, py, pz - dz), 'white', col('#4a6e2c'));
  }
  return prefab(B);
}

// the low rendered wall of a Riviera front garden: stone footing, a capping of canal tiles, two
// piers and an iron gate, a bougainvillea tumbling over one end. 8 m along local x.
function gardenWall(T, v) {
  const B = new Build(T), render = col(v ? '#e9d3ae' : '#efe6d4'), tile = col('#c9825c'), stone = col('#b9ad97');
  const run = (x0, x1) => {
    B.box(x0, -1.6, -0.17, x1, 0.22, 0.17, 'rubble', stone, { top: false });
    B.box(x0, 0.22, -0.13, x1, 0.95, 0.13, 'plaster', render, { top: false });
    B.box(x0, 0.95, -0.19, x1, 1.04, 0.19, 'white', tile);
  };
  const gate = v ? 1.5 : -1.3;
  run(-4, gate - 0.75); run(gate + 0.75, 4);
  for (const x of [-4, gate - 0.75, gate + 0.75, 4]) {
    B.box(x - 0.19, -1.6, -0.2, x + 0.19, 1.28, 0.2, 'plaster', render, { top: false });
    B.box(x - 0.25, 1.28, -0.26, x + 0.25, 1.38, 0.26, 'white', col('#d8cfbc'), { bottom: true });
  }
  B.box(gate - 0.56, -0.3, -0.4, gate + 0.56, 0.1, 0.4, 'concrete', col('#a9a294'));
  B.screen(V(gate - 0.56, 0.1, 0), V(gate + 0.56, 0.1, 0), 1.02, 'railIron', {}, 1.2);
  const f = B.face(V(-4, 0, 0.16), V(1, 0, 0));
  bougainvillea(B.detail, f, v ? 0.9 : 6.9, 1.35, 11 + v * 6);
  return prefab(B);
}

// a restanque: the dry stone walls that hold the terraces on the hills above the sea
function restanque(T, v) {
  const B = new Build(T), stone = col(v ? '#c2b294' : '#b4a68c');
  // (laid in three lengths that step and wander: a ruled line looks poured)
  [[-6, -2.2, 0, 1.15], [-2.2, 2.6, 0.22, 0.95], [2.6, 6, -0.12, 1.25]].forEach(([x0, x1, out, h], i) => {
    B.box(x0, -2.5, out - 0.3, x1, h, out + 0.22, 'rubble', stone, { top: false, cw: 1.6, ch: 1.2 });
    B.box(x0 - 0.04, h, out - 0.36, x1 + 0.04, h + 0.13, out + 0.28, 'rubble', col(i === 1 ? '#cdbf9f' : '#d6c9ad'), { cw: 1.2 });
  });
  return prefab(B);
}

function awning(B, x0, x1, y, z, out, color) {
  const o = { color };
  B.quad(V(x0, y, z + out), V(x1, y, z + out), V(x1, y + 0.55, z + 0.02), V(x0, y + 0.55, z + 0.02), 'awning', o);
  B.quad(V(x0, y + 0.55, z + 0.02), V(x1, y + 0.55, z + 0.02), V(x1, y, z + out), V(x0, y, z + out), 'awning', o);
  B.screen(V(x0, y - 0.24, z + out), V(x1, y - 0.24, z + out), 0.25, 'awning', o, 1.6);
}

function haussmann(T, v, e = 0) {
  const B = new Build(T), w = 15.9, d = 12, gh = 4.5, fh = 3.1, floors = 5 + e, H = gh + floors * fh, z = d / 2;
  const f = B.face(V(-w / 2, 0, z), V(1, 0, 0)), bw = w / 4;
  // 3 has the rounded bow and dome of a street corner; 4 is a paler house under zinc with a cafe terrace
  const awn = [['#a33b34', '#2f5d48'], ['#27406a', '#8c2f3b'], ['#35654f', '#b07a2a'], ['#2f5d48', '#2f5d48'], ['#8e2a24', '#8e2a24']][v];
  const shops = [['shopA', 'shopB', 'doorArch', 'shopA'], ['shopB', 'doorArch', 'shopA', 'shopB'], ['shopA', 'shopA', 'shopB', 'doorArch'],
    ['shopA', 'doorArch', 'shopB', 'shopA'], ['shopA', 'shopA', 'doorArch', 'shopB']][v];
  let s = 0;
  shops.forEach((kind, i) => {
    const a = i * bw, b = a + bw;
    B.rect(f, a, 0, a + 0.28, gh - 0.3, 'ashlar', col('#e4dccb', WALL), 0.04);
    if (kind === 'doorArch') {
      B.wall(f, a + 0.28, 0, b, gh - 0.3, 'ashlar', WALL);
      B.rect(f, a + 0.6, 0, b - 0.35, 3.7, 'doorArch', WALL, 0.03);
    } else {
      B.rect(f, a + 0.28, 0, b, 3.35, kind, { cell: -3 - ((i + v * 2) % 6) }, -0.22);
      B.quad(f.at(a + 0.28, 0), f.at(a + 0.28, 0, -0.22), f.at(a + 0.28, 3.35, -0.22), f.at(a + 0.28, 3.35), 'white', col('#6a655c'));
      B.quad(f.at(a + 0.28, 3.35, -0.22), f.at(b, 3.35, -0.22), f.at(b, 3.35), f.at(a + 0.28, 3.35), 'white', col('#4a463f'));
      B.wall(f, a + 0.28, 3.35, b, gh - 0.3, 'ashlar', WALL);
      awning(B, -w / 2 + a + 0.4, -w / 2 + b - 0.15, 2.65, z + 0.02, v === 4 && i < 2 ? 1.9 : 1.15, C(awn[s % 2]));
      if (v > 2) B.rect(f, a + 0.45, 3.42, b - 0.15, 3.98, `word${v === 4 ? (i < 2 ? 0 : 1) : i === 0 ? 2 : 1}`, {}, 0.06);
      s++;
    }
  });
  const trim = col('#e9e0cc');
  B.box(-w / 2 - 0.08, gh - 0.3, z - 0.1, w / 2 + 0.08, gh, z + 0.35, 'white', trim, { bottom: true, back: false });
  B.box(-w / 2 - 0.12, H, z - 0.3, w / 2 + 0.12, H + 0.35, z + 0.55, 'white', trim, { bottom: true });
  const n = 6, ww = w / n;
  for (let j = 0; j < floors; j++) {
    const y = gh + j * fh;
    for (let i = 0; i < n; i++) B.bay(f, i * ww, y, ww, fh, 'winHaus', WALL, 0.24);
    if (j === 1 || j === floors - 1) { // the two long iron balconies
      B.box(-w / 2, y - 0.16, z, w / 2, y + 0.02, z + 0.62, 'white', trim, { bottom: true, back: false });
      B.screen(V(-w / 2, y + 0.02, z + 0.6), V(w / 2, y + 0.02, z + 0.6), 0.98, 'railIron');
    } else {
      for (let i = 0; i < n; i++) B.screen(f.at(i * ww + ww * 0.27, j * fh + gh + 0.08, 0.06), f.at(i * ww + ww * 0.73, j * fh + gh + 0.08, 0.06), 0.8, 'railIron');
    }
    if (j === 0) B.box(-w / 2 - 0.02, y + fh - 0.08, z - 0.05, w / 2 + 0.02, y + fh + 0.08, z + 0.12, 'white', trim, { back: false });
  }
  // ends and courtyard side: flat windows are enough
  for (const s2 of [B.face(V(w / 2, 0, z), V(0, 0, -1)), B.face(V(-w / 2, 0, -z), V(0, 0, 1))]) {
    B.wall(s2, 0, 0, d, gh, 'ashlar', WALL);
    for (let j = 0; j < floors; j++) {
      const y = gh + j * fh;
      for (const [a, b, win] of [[0, 2, 0], [2, 4.8, 1], [4.8, 7.2, 0], [7.2, 10, 1], [10, d, 0]]) {
        if (win) B.rect(s2, a, y, b, y + fh, 'winHaus', { tint: 1, cell: B.nextCell() });
        else B.wall(s2, a, y, b, y + fh, 'ashlar', WALL);
      }
    }
  }
  backWall(B, B.face(V(w / 2, 0, -z), V(-1, 0, 0)), w, gh, floors, fh, 'ashlar', 'winHaus', 6);
  const zinc = v === 4 ? col('#c3ccd2') : {};
  B.mansard(0, H + 0.35, 0, w, d, 3.2, 0.5, 1.9, v === 4 ? 'tin' : 'slate', zinc);
  if (v === 3) { // the bow that turns the corner, and its dome
    const pts = [[-3.3, z], [-2.1, z + 1.15], [2.1, z + 1.15], [3.3, z]];
    for (let k = 0; k < 3; k++) {
      const a = V(pts[k][0], 0, pts[k][1]), b = V(pts[k + 1][0], 0, pts[k + 1][1]), len = a.distanceTo(b);
      const face = B.face(a, V().subVectors(b, a).normalize()), bays = k === 1 ? 2 : 1;
      for (let j = 0; j < floors; j++) for (let i = 0; i < bays; i++) B.bay(face, (i * len) / bays, gh + j * fh, len / bays, fh, 'winHaus', WALL, 0.18);
      B.wall(face, 0, H, len, H + 0.8, 'ashlar', WALL, 4, 1);
      for (const y of [gh - 0.05, gh + fh, gh + (floors - 1) * fh, H]) B.slab(face, -0.05, y - 0.08, len + 0.05, y + 0.1, -0.05, 0.3, 'white', trim);
      B.detail.screen(face.at(0, gh + fh + 0.1, 0.28), face.at(len, gh + fh + 0.1, 0.28), 0.95, 'railIron', {}, 1.2);
    }
    B.tri(V(-3.3, gh, z), V(-2.1, gh, z + 1.15), V(2.1, gh, z + 1.15), 'white', trim);
    B.tri(V(-3.3, gh, z), V(2.1, gh, z + 1.15), V(3.3, gh, z), 'white', trim);
    const cz = z - 0.55, base = H + 0.35;
    B.cyl(0, base, cz, 2.55, 2.55, 2.1, 12, 'ashlar', WALL, false);
    B.cyl(0, base + 2.1, cz, 2.8, 2.8, 0.22, 12, 'white', trim);
    let r0 = 2.6, y0 = base + 2.32;
    for (const [r1, hh] of [[2.45, 0.8], [2.0, 0.85], [1.3, 0.75], [0.55, 0.55]]) { B.cyl(0, y0, cz, r0, r1, hh, 12, 'slate', col('#c9d0d8'), false); r0 = r1; y0 += hh; }
    B.cyl(0, y0, cz, 0.55, 0.55, 0.75, 8, 'white', trim, false);
    B.cyl(0, y0 + 0.75, cz, 0.7, 0.02, 0.9, 8, 'slate', col('#c9d0d8'), false);
    for (let k = 0; k < 5; k++) {
      const a = Math.PI * (0.1 + k * 0.2), x = Math.cos(a) * 2.56, zz = cz + Math.sin(a) * 2.56;
      B.rect(B.face(V(x + Math.sin(a) * 0.4, 0, zz - Math.cos(a) * 0.4), V(-Math.sin(a), 0, Math.cos(a))), 0, base + 0.4, 0.8, base + 1.7, 'winHaus', { tint: 1, cell: B.nextCell() }, 0.04);
    }
  }
  if (v === 4) { // tables and cane chairs under the long awning
    const D = B.detail, iron = col('#2c2f2e'), cane = col('#c2a06a'), top = col('#d9d5cb');
    for (let x = 0.9; x < w / 2 - 0.6; x += 1.55) {
      for (const row of [1.0, 2.35]) {
        const p = f.at(x + (row > 2 ? 0.35 : 0), 0, row);
        D.cyl(p.x, 0, p.z, 0.03, 0.03, 0.72, 5, 'white', iron, false);
        D.cyl(p.x, 0.72, p.z, 0.33, 0.33, 0.03, 9, 'white', top);
        for (const dx of [-0.52, 0.52]) {
          const cx = x + (row > 2 ? 0.35 : 0) + dx, back = cx + Math.sign(dx) * 0.19;
          D.slab(f, cx - 0.2, 0.43, cx + 0.2, 0.48, row - 0.2, row + 0.2, 'white', cane);
          D.slab(f, back - 0.025, 0.48, back + 0.025, 0.9, row - 0.2, row + 0.2, 'white', cane);
          for (const lz of [-0.17, 0.14]) D.slab(f, cx - 0.17, 0, cx - 0.14, 0.43, row + lz, row + lz + 0.03, 'white', iron);
        }
      }
    }
    for (const x of [0.2, w / 2 - 0.3]) { D.slab(f, x - 0.15, 0, x + 0.15, 0.6, 0.5, 2.8, 'timber', col('#5a4030')); D.slab(f, x - 0.12, 0.6, x + 0.12, 1.0, 0.55, 2.75, 'turf', {}); }
  }
  for (let i = 0; i < 5; i++) { // dormers
    const x = -w / 2 + 1.9 + i * ((w - 3.8) / 4);
    B.box(x - 0.6, H + 0.55, z - 1.9, x + 0.6, H + 2.25, z - 0.45, 'white', trim, { top: false, back: false });
    B.rect(B.face(V(x - 0.6, 0, z - 0.45), V(1, 0, 0)), 0, H + 0.55, 1.2, H + 2.25, 'dormer', { cell: B.nextCell() }, 0.02);
    B.pyramid(x, H + 2.25, z - 1.15, 1.45, 1.55, 0.55, 'slate');
  }
  for (const x of v === 3 ? [-w / 2 + 0.7, w / 2 - 1.3] : [-w / 2 + 0.7, -1.6, w / 2 - 1.3]) {
    B.box(x, H + 2.6, -1.7, x + 0.65, H + 5, 0.2, 'brick', col('#c9a999'));
    for (let k = 0; k < 4; k++) B.cyl(x + 0.32, H + 5, -1.45 + k * 0.45, 0.12, 0.09, 0.45, 6, 'terracotta');
  }
  const D = B.detail, sill = col('#e6ddc8'), [u0, u1, , v1] = B.T.winHaus.open;
  for (let j = 0; j < floors; j++) {
    const y = gh + j * fh;
    for (let i = 0; i < n; i++) {
      D.slab(f, i * ww + u0 * ww - 0.11, y + v1 * fh + 0.02, i * ww + u1 * ww + 0.11, y + v1 * fh + 0.17, 0, 0.13, 'white', sill);
      if (j === 2 && (i + v + e) % 3 === 1) D.screen(f.at(i * ww + u0 * ww, y + 0.1, 0.16), f.at(i * ww + u1 * ww, y + 0.1, 0.16), 0.34, 'flowers', {}, 1);
    }
  }
  for (let x = 0.2; x < w - 0.2; x += 0.6) D.slab(f, x, H - 0.17, x + 0.24, H, 0, 0.42, 'white', sill);
  quoins(D, f, w, gh, H - 0.2, col('#e4dac4', WALL));
  downpipe(D, -w / 2 + 0.7, z + 0.07, H, '#7b807c');
  downpipe(D, w / 2 - 0.7, z + 0.07, H, '#7b807c');
  for (const x of [-4.2, 3.4]) tvAntenna(D, x, H + 3.55, -1.2, 1.7);
  dish(D, 5.4, H + 3.55, -2.2);
  return prefab(B);
}

function farBlock(T, v) {
  const B = new Build(T), w = 15.9, d = 12, gh = 4.5, fh = 3.1, floors = 5 - (v % 2), H = gh + floors * fh, z = d / 2;
  for (const [face, len, bays] of [[B.face(V(-w / 2, 0, z), V(1, 0, 0)), w, 6], [B.face(V(w / 2, 0, z), V(0, 0, -1)), d, 3],
    [B.face(V(w / 2, 0, -z), V(-1, 0, 0)), w, 6], [B.face(V(-w / 2, 0, -z), V(0, 0, 1)), d, 3]]) {
    B.rect(face, 0, 0, len, gh, 'ashlar', WALL);
    for (let j = 0; j < floors; j++) for (let i = 0; i < bays; i++) B.rect(face, (i * len) / bays, gh + j * fh, ((i + 1) * len) / bays, gh + (j + 1) * fh, 'winHaus', { tint: 1, cell: B.nextCell() });
    B.slab(face, -0.1, H, len + 0.1, H + 0.3, -0.2, 0.35, 'white', col('#e9e0cc'));
  }
  B.mansard(0, H + 0.3, 0, w, d, 3, 0.5, 1.9, v === 2 ? 'tin' : 'slate', v === 2 ? col('#c3ccd2') : {});
  for (const x of v === 1 ? [-6, 4.5] : [-w / 2 + 0.7, -1.6, w / 2 - 1.3]) B.box(x, H + 2.4, -1.7, x + 0.65, H + 4.8, 0.2, 'brick', col('#c9a999'));
  return prefab(B);
}

// the second rank of a Tokyo street: seen only over the roofs in front, so windows, a parapet
// and the tank on top are all there is to it
function farTokyo(T, v) {
  const [w, floors, win, skin] = [[9, 9, 'winTokyo', 'tiles'], [7, 11, 'winCorr', 'concrete'], [10, 7, 'winJp', 'tiles']][v];
  const B = new Build(T), d = 10, gh = 3.7, fh = 3, H = gh + floors * fh, x = w / 2, z = d / 2;
  for (const [face, len] of [[B.face(V(-x, 0, z), V(1, 0, 0)), w], [B.face(V(x, 0, z), V(0, 0, -1)), d], [B.face(V(x, 0, -z), V(-1, 0, 0)), w], [B.face(V(-x, 0, -z), V(0, 0, 1)), d]]) {
    B.rect(face, 0, -1, len, gh, 'concrete', WALL);
    for (let j = 0; j < floors; j++) {
      for (let i = 0; i < 2; i++) B.rect(face, (i * len) / 2, gh + j * fh, ((i + 1) * len) / 2, gh + (j + 1) * fh, win, { tint: 1, cell: B.nextCell() });
    }
    B.rect(face, 0, H, len, H + 0.9, skin, WALL, 0.01);
  }
  B.quad(V(-x, H, z), V(x, H, z), V(x, H, -z), V(-x, H, -z), 'gravel', {});
  B.box(-w / 4, H, -3, w / 8, H + 1.2, -1, 'white', col('#b9bcbd'));
  B.cyl(w / 4, H, -2, 0.9, 0.9, 1.8, 8, 'white', col('#9aa2a6'));
  return prefab(B);
}

function artDeco(T, v) {
  const B = new Build(T), w = [15, 12.5, 16][v], d = 9, floors = [3, 2, 3][v], fh = 3.3, H = floors * fh, r = 2;
  const neon = C(['#ff3f9a', '#31e3e8', '#ffb13d'][v]);
  const path = [[-w / 2, -d / 2]];
  const line = (x, z) => {
    const [px, pz] = path[path.length - 1], n = Math.max(1, Math.ceil(Math.hypot(x - px, z - pz) / 2.6));
    for (let i = 1; i <= n; i++) path.push([lerp(px, x, i / n), lerp(pz, z, i / n)]);
  };
  const arc = (cx, cz, a0, a1) => {
    for (let i = 1; i <= 5; i++) { const a = lerp(a0, a1, i / 5); path.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r]); }
  };
  line(-w / 2, d / 2 - r); arc(-w / 2 + r, d / 2 - r, Math.PI, Math.PI / 2);
  line(w / 2 - r, d / 2); arc(w / 2 - r, d / 2 - r, Math.PI / 2, 0);
  line(w / 2, -d / 2);
  const front = path.length - 1;
  line(-w / 2, -d / 2);
  const out = path.map(([x, z], i) => {
    const [ax, az] = path[Math.max(0, i - 1)], [bx, bz] = path[Math.min(path.length - 1, i + 1)];
    const len = Math.hypot(bx - ax, bz - az) || 1;
    return [-(bz - az) / len, (bx - ax) / len];
  });
  const at = (i, y, off = 0) => V(path[i][0] + out[i][0] * off, y, path[i][1] + out[i][1] * off);
  const band = (y0, y1, off, name, o, last = front) => {
    for (let i = 0; i < last; i++) {
      const len = at(i, 0).distanceTo(at(i + 1, 0));
      B.quad(at(i, y0, off), at(i + 1, y0, off), at(i + 1, y1, off), at(i, y1, off), name, typeof o === 'function' ? o() : o, [0, Math.min(1, len / 2.6), 0, 1]);
    }
  };
  const slab = (y, o, depth = 0.55) => {
    for (let i = 0; i < front; i++) {
      B.quad(at(i, y + 0.14, depth), at(i + 1, y + 0.14, depth), at(i + 1, y + 0.14), at(i, y + 0.14), 'white', o);
      B.quad(at(i, y), at(i + 1, y), at(i + 1, y, depth), at(i, y, depth), 'white', o);
    }
    band(y, y + 0.14, depth, 'white', o);
  };
  band(-1.5, 0.05, 0, 'concrete', col('#b9b2a6'), path.length - 1);
  for (let i = 0; i < front; i++) {
    const len = at(i, 0).distanceTo(at(i + 1, 0));
    B.quad(at(i, 0), at(i + 1, 0), at(i + 1, fh), at(i, fh), i % 3 === 1 ? 'shopB' : 'shopA', { cell: -3 - (i % 6) }, [0, Math.min(1, len / 2.6), 0, 1]);
  }
  for (let j = 0; j < floors; j++) {
    if (j > 0) band(j * fh, (j + 1) * fh, 0, 'winDeco', () => ({ tint: 1, cell: B.nextCell() }));
    slab(j * fh + fh * 0.76, col('#f6f2ea'));
    if (j > 0) band(j * fh + 0.45, j * fh + 0.57, 0.02, 'light', { color: neon, cell: -1 });
  }
  for (let i = front; i < path.length - 1; i++) {
    B.quad(at(i, 0), at(i + 1, 0), at(i + 1, H), at(i, H), 'plaster', WALL);
  }
  band(H, H + 0.9, 0, 'plaster', WALL, path.length - 1);
  band(H + 0.72, H + 0.86, 0.05, 'light', { color: neon, cell: -1 });
  const lid = (x0, z0, x1, z1) => B.sheet(V(x0, H + 0.3, z1), V(x1, H + 0.3, z1), V(x1, H + 0.3, z0), V(x0, H + 0.3, z0), 'gravel', {}, 3);
  lid(-w / 2 + r, -d / 2, w / 2 - r, d / 2);
  lid(-w / 2, -d / 2, -w / 2 + r, d / 2 - r);
  lid(w / 2 - r, -d / 2, w / 2, d / 2 - r);
  for (const sx of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      const c = (k) => { const a = (k / 5) * (Math.PI / 2); return V(sx * (w / 2 - r + Math.sin(a) * r), H + 0.3, d / 2 - r + Math.cos(a) * r); };
      const o = V(sx * (w / 2 - r), H + 0.3, d / 2 - r);
      if (sx > 0) B.tri(o, c(i), c(i + 1), 'gravel'); else B.tri(o, c(i + 1), c(i), 'gravel');
    }
  }
  // central fin with its blade sign
  B.box(-1, fh, d / 2 - 0.2, 1, H + 2.4, d / 2 + 0.7, 'plaster', WALL, { bottom: true });
  B.box(-0.65, H + 2.4, d / 2, 0.65, H + 3.4, d / 2 + 0.55, 'white', col('#f4efe6'));
  B.box(-0.3, H + 3.4, d / 2 + 0.1, 0.3, H + 4.4, d / 2 + 0.45, 'light', { color: neon, cell: -1 });
  for (const x of [-1.02, 1.02]) B.box(x - 0.04, fh, d / 2 + 0.55, x + 0.04, H + 2.4, d / 2 + 0.72, 'light', { color: neon, cell: -1 });
  awning(B, -2.6, 2.6, 2.7, d / 2 + 0.02, 1.5, neon.clone().lerp(WHITE, 0.45));
  roofClutter(B.detail, -w / 2 + 1, w / 2 - 1, -d / 2 + 0.4, d / 2 - 1.6, H + 0.3, rng(v + 3), 3);
  downpipe(B.detail, -w / 2 - 0.02, -d / 2 + 0.4, H);
  downpipe(B.detail, w / 2 + 0.02, -d / 2 + 0.4, H);
  return prefab(B);
}

// Alpine farmhouses: timber over a masonry foot, deep eaves, balconies of sawn boards. They are
// not copies of one another: stone or render below, one balcony or two, gable or eaves to the road.
// cafe tables under striped umbrellas, the thing Ocean Drive's pavements are made of
function terrace(B, x0, x1, z, tints) {
  const D = B.detail, iron = col('#d9dcdc');
  for (let x = x0, i = 0; x < x1 - 0.2; x += 2.5, i++) {
    D.cyl(x, 0, z, 0.03, 0.03, 2.3, 5, 'white', iron, false);
    D.cyl(x, 0.72, z, 0.4, 0.4, 0.035, 9, 'white', col('#eceae4'));
    const tint = C(tints[i % tints.length]);
    for (let k = 0; k < 8; k++) {
      const at = (j, r, y) => V(x + Math.cos((j / 8) * Math.PI * 2) * r, y, z - Math.sin((j / 8) * Math.PI * 2) * r);
      const o = { color: k % 2 ? tint : C('#f4f0e6') };
      D.tri(at(k, 1.15, 2.05), at(k + 1, 1.15, 2.05), V(x, 2.45, z), 'awning', o);
      D.tri(at(k + 1, 1.15, 2.05), at(k, 1.15, 2.05), V(x, 2.43, z), 'awning', o);
    }
    for (const dx of [-0.65, 0.65]) {
      D.box(x + dx - 0.2, 0.42, z - 0.2, x + dx + 0.2, 0.47, z + 0.2, 'white', iron);
      const b = x + dx + Math.sign(dx) * 0.18;
      D.box(b - 0.025, 0.47, z - 0.2, b + 0.025, 0.9, z + 0.2, 'white', iron);
      D.box(x + dx - 0.03, 0, z - 0.03, x + dx + 0.03, 0.42, z + 0.03, 'white', iron);
    }
  }
}

// more of Miami Beach: 0 is a narrow hotel with a stepped pylon of portholes and "eyebrows" over
// its windows; 1 is the cream Mediterranean house with a tiled porch that stands between them
function moderne(T, v) {
  const B = new Build(T), D = B.detail, d = 9, z = d / 2, white = col('#f6f2ea');
  const [w, floors, fh] = v ? [13.5, 2, 3.4] : [12, 3, 3.2], H = floors * fh;
  B.box(-w / 2, -1.5, -z, w / 2, 0.05, z, 'concrete', col('#b9b2a6'), { top: false });
  const f = B.face(V(-w / 2, 0, z), V(1, 0, 0));
  const sides = [B.face(V(w / 2, 0, z), V(0, 0, -1)), B.face(V(-w / 2, 0, -z), V(0, 0, 1))];
  for (const s of sides) {
    for (let j = 0; j < floors; j++) {
      for (let i = 0; i < 3; i++) B.bay(s, i * 3, j * fh, 3, fh, 'winMed', WALL, 0.16);
    }
    if (!v) for (let j = 1; j < floors; j++) B.slab(s, 0, j * fh + 2.55, d, j * fh + 2.68, 0, 0.45, 'white', white);
  }
  backWall(B, B.face(V(w / 2, 0, -z), V(-1, 0, 0)), w, 0, floors, fh, 'plaster', 'winMed', 4);
  B.sheet(V(-w / 2, H + 0.25, z), V(w / 2, H + 0.25, z), V(w / 2, H + 0.25, -z), V(-w / 2, H + 0.25, -z), 'gravel', {}, 4);
  if (!v) {
    const wing = 4.3;
    for (const x0 of [0, w - wing]) {
      for (let i = 0; i < 2; i++) B.rect(f, x0 + i * (wing / 2), 0, x0 + (i + 1) * (wing / 2), 3, i ? 'shopB' : 'shopA', { cell: -3 - i }, 0);
      B.wall(f, x0, 3, x0 + wing, fh, 'plaster', WALL, 4.3, 1);
      for (let j = 1; j < floors; j++) {
        for (let i = 0; i < 2; i++) B.bay(f, x0 + i * (wing / 2), j * fh, wing / 2, fh, 'winMed', WALL, 0.16);
      }
      for (let j = 1; j <= floors; j++) B.slab(f, x0 - 0.45 * (x0 === 0), j * fh - 0.62, x0 + wing + 0.45 * (x0 > 0), j * fh - 0.48, 0, 0.55, 'white', white);
      B.slab(f, x0, H, x0 + wing, H + 0.75, -0.25, 0.04, 'plaster', WALL);
      for (const y of [H + 0.28, H + 0.48]) B.rect(f, x0, y, x0 + wing, y + 0.08, 'light', { color: C('#38c7c0'), cell: -1 }, 0.06);
    }
    // the pylon: proud of the wall, stepping up past the roof
    const a = wing, b = w - wing, mid = w / 2;
    B.wall(f, a, 3, b, H + 1.2, 'plaster', WALL, 3.4, 3, 0.55);
    for (const x of [a, b]) B.quad(f.at(x, 3, x === a ? 0 : 0.55), f.at(x, 3, x === a ? 0.55 : 0), f.at(x, H + 1.2, x === a ? 0.55 : 0), f.at(x, H + 1.2, x === a ? 0 : 0.55), 'plaster', WALL);
    for (const [half, y0, y1] of [[1.2, H + 1.2, H + 2], [0.65, H + 2, H + 2.9]]) B.slab(f, mid - half, y0, mid + half, y1, -0.3, 0.55, 'plaster', WALL);
    B.slab(f, mid - 0.09, H + 2.9, mid + 0.09, H + 4.3, 0.1, 0.3, 'white', white);
    for (let j = 1; j < floors; j++) { // portholes
      const cy = j * fh + 1.7;
      const p = (k, r, out) => f.at(mid + Math.cos((k / 12) * Math.PI * 2) * r, cy + Math.sin((k / 12) * Math.PI * 2) * r, out);
      for (let k = 0; k < 12; k++) {
        B.quad(p(k, 0.55, 0.63), p(k, 0.75, 0.63), p(k + 1, 0.75, 0.63), p(k + 1, 0.55, 0.63), 'white', white);
        B.tri(f.at(mid, cy, 0.6), p(k, 0.56, 0.6), p(k + 1, 0.56, 0.6), 'winCorr', { cell: B.nextCell() });
      }
    }
    for (const dx of [-1.45, 1.35]) B.slab(f, mid + dx, 3, mid + dx + 0.1, H + 1.2, 0.55, 0.66, 'light', { color: C('#ff5d9e'), cell: -1 });
    // the door under its canopy
    B.rect(f, a, 0, b, 3, 'shopB', { cell: -5 }, -0.02);
    B.slab(f, a - 0.6, 2.85, b + 0.6, 3.1, 0, 1.6, 'white', white);
    for (const x of [a - 0.45, b + 0.45]) D.cyl(f.at(x, 0, 1.45).x, 0, f.at(x, 0, 1.45).z, 0.05, 0.05, 2.85, 6, 'white', col('#c9cdd0'), false);
    terrace(B, -w / 2 + 1.1, -w / 2 + 4.3, z + 2.2, ['#38c7c0', '#f07ba0']);
    terrace(B, w / 2 - 3.9, w / 2 - 0.4, z + 2.2, ['#f2a43c', '#38c7c0']);
  } else {
    const n = 5, bw = w / n;
    for (let i = 0; i < n; i++) {
      B.rect(f, i * bw, 0, (i + 1) * bw, fh, i % 2 ? 'shopA' : 'shopB', { cell: -3 - i }, 0);
      B.bay(f, i * bw, fh, bw, fh, 'winMed', WALL, 0.18);
      if (i !== 2) shutters(B, f, i * bw, fh, bw, fh, 'winMed', i % 2 ? 'shutBlue' : 'shutGreen');
    }
    // porch: posts, beam, a lean-to of barrel tiles
    for (let i = 0; i <= n; i++) {
      const x = -w / 2 + i * bw;
      B.cyl(x, 0, z + 1.9, 0.13, 0.11, 2.75, 8, 'white', white, false);
      B.box(x - 0.18, 2.75, z + 1.72, x + 0.18, 2.95, z + 2.08, 'white', white);
    }
    B.box(-w / 2 - 0.15, 2.95, z + 1.75, w / 2 + 0.15, 3.15, z + 2.05, 'plaster', WALL, { bottom: true });
    B.sheet(V(-w / 2 - 0.25, 3.12, z + 2.25), V(w / 2 + 0.25, 3.12, z + 2.25), V(w / 2 + 0.25, 3.75, z), V(-w / 2 - 0.25, 3.75, z), 'terracotta');
    B.quad(V(w / 2 + 0.25, 3.06, z + 2.25), V(-w / 2 - 0.25, 3.06, z + 2.25), V(-w / 2 - 0.25, 3.69, z), V(w / 2 + 0.25, 3.69, z), 'timber', col('#6a4a34'));
    // a parapet with a curved crest
    B.slab(f, 0, H, w, H + 0.55, -0.25, 0.04, 'plaster', WALL);
    for (const [half, h] of [[3, 1.0], [2.1, 1.4], [1.1, 1.72]]) B.slab(f, w / 2 - half, H + 0.55, w / 2 + half, H + h, -0.2, 0.02, 'plaster', WALL);
    B.slab(f, -0.1, H + 0.55, w + 0.1, H + 0.68, -0.3, 0.14, 'terracotta', {});
    terrace(B, -w / 2 + 1.3, w / 2 - 0.5, z + 3.2, ['#d8503c', '#2f7a8c', '#e9b23c']);
  }
  roofClutter(D, -w / 2 + 1, w / 2 - 1, -z + 0.4, z - 1.6, H + 0.25, rng(v + 33), 2);
  return prefab(B);
}

function chalet(T, v, e = 0) {
  const [w, foot, mid, ridge, roofing, floors0, shut] = [
    [10, 'plaster', 'timber', 'z', 'shingle', 2, 'shutRed'], [8.4, 'rubble', 'timber', 'z', 'slate', 2, 'shutGreen'],
    [11.6, 'plaster', 'plaster', 'z', 'shingle', 2, 'shutBrown'], [13, 'plaster', 'timber', 'x', 'slate', 2, 'shutGreen'],
  ][v];
  const B = new Build(T), d = 9, gh = 2.8, fh = 2.7, floors = floors0 + e, H = gh + floors * fh, z = d / 2;
  const white = col('#efe8da', WALL), stone = col('#c9c0b0'), wood = col(v === 1 ? '#6d4a30' : '#8a5c38');
  const low = foot === 'rubble' ? stone : white;
  B.box(-w / 2 - 0.1, -6, -z - 0.1, w / 2 + 0.1, 0.05, z + 0.1, 'rubble', col('#b9b0a2'));
  const f = B.face(V(-w / 2, 0, z), V(1, 0, 0)), n = v === 3 ? 5 : v === 2 ? 4 : 3, bw = w / n, door = v === 3 ? 2 : 1;
  const [u0, u1, v0, v1] = B.T.winMed.open;
  // a window in the masonry, with its stone or painted surround
  const small = (face, x, y, width, height) => {
    B.bay(face, x, y, width, height, foot === 'rubble' ? 'winChurch' : 'winMed', low);
  };
  for (let i = 0; i < n; i++) {
    if (i === door) {
      B.wall(f, i * bw, 0, (i + 1) * bw, gh, foot, low);
      B.rect(f, i * bw + bw * 0.28, 0, i * bw + bw * 0.72, 2.3, v % 2 ? 'barn' : 'door', {}, 0.04);
    } else small(f, i * bw, 0, bw, gh);
  }
  const winName = mid === 'timber' ? 'winChalet' : 'winMed', skin = mid === 'timber' ? WALL : white;
  for (let j = 0; j < floors; j++) {
    for (let i = 0; i < n; i++) {
      B.bay(f, i * bw, gh + j * fh, bw, fh, winName, skin, 0.14);
      if ((i + j + v) % 4 !== 3) shutters(B, f, i * bw, gh + j * fh, bw, fh, winName, shut);
    }
  }
  // the sides: windows downstairs and up, never a blank slab
  for (const s of [B.face(V(w / 2, 0, z), V(0, 0, -1)), B.face(V(-w / 2, 0, -z), V(0, 0, 1))]) {
    for (const [a, b, win] of [[0, 1.3, 0], [1.3, 3.7, 1], [3.7, 5.3, 0], [5.3, 7.7, 1], [7.7, d, 0]]) {
      if (win) small(s, a, 0, b - a, gh);
      else B.wall(s, a, 0, b, gh, foot, low);
      for (let j = 0; j < floors; j++) {
        const y = gh + j * fh;
        if (win && (j + (a > 4 ? 1 : 0) + v) % 3 !== 2) B.bay(s, a, y, b - a, fh, winName, skin, 0.14);
        else B.wall(s, a, y, b, y + fh, mid, skin);
      }
    }
  }
  backWall(B, B.face(V(w / 2, 0, -z), V(-1, 0, 0)), w, gh, floors, fh, mid, winName, n, skin);
  // balconies: two across the front, or one that turns the corner
  const decks = v !== 2 && floors > 1 ? [[gh, 1.15], [gh + fh, 0.85]] : [[gh, 1.15]];
  for (const [y, deep] of decks) {
    const side = v === 3 && y === gh ? 1 : 0.3;
    B.box(-w / 2 - 0.3, y - 0.18, z, w / 2 + side, y, z + deep, 'timber', wood, { bottom: true, back: false });
    B.screen(V(-w / 2 - 0.3, y, z + deep - 0.03), V(w / 2 + side, y, z + deep - 0.03), 0.95, 'railWood', {}, 1.5);
    B.screen(V(-w / 2 - 0.3, y, z), V(-w / 2 - 0.3, y, z + deep), 0.95, 'railWood', {}, 1.5);
    B.screen(V(w / 2 + side, y, z + deep), V(w / 2 + side, y, z), 0.95, 'railWood', {}, 1.5);
    if (side === 1) {
      B.box(w / 2, y - 0.18, -z + 0.6, w / 2 + 1, y, z, 'timber', wood, { bottom: true, back: false });
      B.screen(V(w / 2 + 1, y, z), V(w / 2 + 1, y, -z + 0.6), 0.95, 'railWood', {}, 1.5);
    }
    if (v !== 1) B.screen(V(-w / 2 - 0.2, y + 0.68, z + deep + 0.04), V(w / 2 + 0.2, y + 0.68, z + deep + 0.04), 0.55, 'flowers', {}, 1.1);
  }
  const rise = ridge === 'z' ? w * 0.27 : d * 0.34;
  B.roof(ridge, 0, H, 0.2, w, d + 0.4, rise, ridge === 'z' ? 1.35 : 1.1, roofing, v === 2 ? col('#c99a86') : {}, mid === 'plaster' ? 'timber' : mid, WALL);
  if (ridge === 'z') B.rect(f, w / 2 - 0.55, H + 0.3, w / 2 + 0.55, H + 1.5, 'winChalet', { tint: 1, cell: B.nextCell() }, 0.03);
  else { // a little gable dormer breaks the long roof
    const top = H + rise * 0.72, zz = z * 0.55;
    B.box(-1, H + rise * 0.2, zz - 1.4, 1, top, zz, 'timber', WALL, { top: false, back: false });
    B.rect(B.face(V(-1, 0, zz), V(1, 0, 0)), 0.35, H + rise * 0.3, 1.65, top - 0.1, 'winChalet', { tint: 1, cell: B.nextCell() }, 0.02);
    B.roof('z', 0, top, zz - 0.7, 2, 1.4, 0.6, 0.25, roofing, {}, 'timber', WALL);
  }
  for (const [cx, cz] of v === 3 ? [[-w * 0.3, -1], [w * 0.26, -2]] : [[w * 0.2, -1.6]]) {
    B.box(cx, H + 0.5, cz, cx + 0.8, H + rise + 0.9, cz + 0.8, 'rubble', col('#cfc6b6'));
    B.box(cx - 0.1, H + rise + 0.9, cz - 0.1, cx + 0.9, H + rise + 1.05, cz + 0.9, 'gravel', col('#8a867f'));
  }
  const D = B.detail;
  for (let i = 0; i < n; i++) {
    if (i === door) continue;
    D.slab(f, i * bw + u0 * bw - 0.08, v0 * gh - 0.09, i * bw + u1 * bw + 0.08, v0 * gh, 0, 0.12, 'white', col('#d6cdbb'));
    D.slab(f, i * bw + u0 * bw - 0.06, v1 * gh, i * bw + u1 * bw + 0.06, v1 * gh + 0.12, 0, 0.08, 'timber', wood);
  }
  downpipe(D, -w / 2 - 0.03, z + 0.1, gh - 0.2, '#6d5a48');
  D.slab(f, door * bw + bw * 0.74, 1.9, door * bw + bw * 0.8, 2.2, 0, 0.14, 'glow', {});
  // a bench by the door, firewood stacked under the eaves against the side wall
  const bx = door * bw + bw * 1.06;
  D.slab(f, bx, 0.42, bx + 1.4, 0.5, 0.05, 0.45, 'timber', wood);
  for (const x of [bx + 0.06, bx + 1.26]) D.slab(f, x, 0, x + 0.08, 0.42, 0.08, 0.42, 'timber', wood);
  const stack = v === 3 ? -1 : 1;
  for (let row = 0; row < 5; row++) {
    for (let i = 0; i < 9 - row; i++) {
      const zz = -z + 0.5 + i * 0.22 + row * 0.11, y = row * 0.19, x = stack > 0 ? w / 2 : -w / 2 - 0.5;
      D.box(x, y, zz, x + 0.42 + noise1(row * 7 + i + v) * 0.1, y + 0.18, zz + 0.2, 'timber', col(pick(['#b98c5c', '#8f6a45', '#c7a274', '#73543a'], noise1(row * 31 + i))), { cw: 1.4, ch: 1.4 });
    }
  }
  tvAntenna(D, -w * 0.22, H + rise * 0.5, -2, 1.6);
  dish(D, w / 2 + 0.3, gh + fh + 1.4, -z + 1.2);
  return prefab(B);
}

// a raccard: the little granary of the Valais, blackened logs held off the mice on stone discs
function mazot(T) {
  const B = new Build(T), w = 4.6, d = 4.2, z = d / 2, w2 = w / 2, dark = col('#a97e5c', WALL), stone = col('#b4ada0');
  B.box(-w2 - 0.1, -3, -z - 0.1, w2 + 0.1, 0.25, z + 0.1, 'rubble', col('#8d877c'));
  for (const x of [-w2 + 0.45, w2 - 0.45]) {
    for (const zz of [-z + 0.45, z - 0.45]) {
      B.cyl(x, 0.25, zz, 0.2, 0.15, 0.6, 7, 'timber', col('#6e5038'), false);
      B.cyl(x, 0.85, zz, 0.5, 0.48, 0.14, 10, 'white', stone);
    }
  }
  B.box(-w2, 0.99, -z, w2, 3.4, z, 'timber', dark, { top: false, bottom: true });
  const f = B.face(V(-w2, 0, z), V(1, 0, 0));
  B.rect(f, 1.75, 1.05, 2.85, 2.7, 'barn', {}, 0.04);
  B.rect(f, 0.4, 1.9, 1.15, 2.6, 'winCorr', { cell: B.nextCell() }, 0.03);
  // the crossed log ends at the corners
  for (const x of [-w2, w2]) for (const zz of [-z, z]) for (let y = 1.1; y < 3.3; y += 0.3) B.box(x - 0.14, y, zz - 0.14, x + 0.14, y + 0.17, zz + 0.14, 'timber', col('#8a6548'), { cw: 1, ch: 1 });
  B.roof('z', 0, 3.4, 0, w, d, 1.5, 0.75, 'slate', col('#b4aa9c'), 'timber', dark);
  B.slab(f, 0.9, 0.2, 3.7, 0.34, 0, 0.7, 'timber', col('#7a5b40'));
  return prefab(B);
}

function church(T) {
  const B = new Build(T), white = col('#f4efe2');
  B.box(-4.2, -5, -7.2, 4.2, 0.05, 7.2, 'rubble');
  for (const [face, len] of [[B.face(V(4, 0, 7), V(0, 0, -1)), 14], [B.face(V(-4, 0, -7), V(0, 0, 1)), 14]]) {
    for (let i = 0; i < 4; i++) B.bay(face, (i * len) / 4, 0, len / 4, 6, 'winChurch', white, 0.3);
  }
  B.wall(B.face(V(-4, 0, 7), V(1, 0, 0)), 0, 0, 8, 6, 'white', white);
  B.wall(B.face(V(4, 0, -7), V(-1, 0, 0)), 0, 0, 8, 6, 'white', white);
  B.roof('z', 0, 6, 0, 8, 14, 4.2, 0.5, 'slate', {}, 'white', white);
  B.box(-2.2, 0, 6, 2.2, 14, 10.4, 'white', white, { top: false });
  B.rect(B.face(V(-2.2, 0, 10.4), V(1, 0, 0)), 1.3, 0, 3.1, 3.1, 'door', {}, 0.04);
  for (const f of [B.face(V(-2.2, 0, 10.4), V(1, 0, 0)), B.face(V(2.2, 0, 10.4), V(0, 0, -1)), B.face(V(-2.2, 0, 6), V(0, 0, 1))]) {
    B.rect(f, 1.1, 10.6, 3.3, 12.8, 'clock', {}, 0.04);
    B.rect(f, 1.6, 6, 2.8, 9, 'winChurch', { cell: B.nextCell() }, 0.04);
  }
  B.box(-2.5, 14, 5.7, 2.5, 14.35, 10.7, 'white', col('#d8cfbc'), { bottom: true });
  B.cyl(0, 14.35, 8.2, 1.9, 1.7, 2.2, 8, 'white', white);
  B.cyl(0, 16.55, 8.2, 2.5, 0, 8.5, 8, 'slate', col('#c9a090'), false);
  B.box(-0.07, 24.8, 8.13, 0.07, 26.6, 8.27, 'white', col('#d9a83c'));
  B.box(-0.45, 25.8, 8.13, 0.45, 25.95, 8.27, 'white', col('#d9a83c'));
  const stone = col('#d8d0bd');
  quoins(B.detail, B.face(V(-2.2, 0, 10.4), V(1, 0, 0)), 4.4, 0, 14, stone);
  quoins(B.detail, B.face(V(2.2, 0, 10.4), V(0, 0, -1)), 4.4, 0, 14, stone);
  quoins(B.detail, B.face(V(-2.2, 0, 6), V(0, 0, 1)), 4.4, 0, 14, stone);
  for (const x of [-4.05, 4.05]) for (const z of [-4.6, -1.1, 2.4]) B.box(x - 0.3, 0, z - 0.3, x + 0.3, 4.2, z + 0.3, 'rubble', col('#c9c2b2'), { cw: 1.5, ch: 1.5 });
  return prefab(B);
}

// the other village church of the Alps: a low nave and a slim tower under an onion of green copper
function onionChurch(T) {
  const B = new Build(T), white = col('#f6f1e4'), trim = col('#c9a86a'), copper = col('#8fd0b4');
  B.box(-3.8, -5, -6, 3.8, 0.05, 6, 'rubble');
  for (const [face, len] of [[B.face(V(3.6, 0, 5.8), V(0, 0, -1)), 11.6], [B.face(V(-3.6, 0, -5.8), V(0, 0, 1)), 11.6]]) {
    for (let i = 0; i < 3; i++) B.bay(face, (i * len) / 3, 0, len / 3, 5, 'winChurch', white, 0.3);
  }
  B.wall(B.face(V(-3.6, 0, 5.8), V(1, 0, 0)), 0, 0, 7.2, 5, 'white', white);
  B.wall(B.face(V(3.6, 0, -5.8), V(-1, 0, 0)), 0, 0, 7.2, 5, 'white', white);
  B.roof('z', 0, 5, 0, 7.2, 11.6, 3.4, 0.5, 'shingle', col('#c9b7a4'), 'white', white);
  // the tower stands beside the nave
  const x = 5.2, z = 3;
  B.box(x - 1.6, -5, z - 1.6, x + 1.6, 13, z + 1.6, 'white', white, { top: false, cw: 3.2 });
  for (const y of [8.6, 13]) B.box(x - 1.8, y, z - 1.8, x + 1.8, y + 0.22, z + 1.8, 'white', trim, { bottom: true });
  for (const f of [B.face(V(x - 1.6, 0, z + 1.6), V(1, 0, 0)), B.face(V(x + 1.6, 0, z + 1.6), V(0, 0, -1)), B.face(V(x + 1.6, 0, z - 1.6), V(-1, 0, 0))]) {
    B.rect(f, 0.9, 9.6, 2.3, 11.8, 'winChurch', { cell: B.nextCell() }, 0.03);
    B.rect(f, 0.9, 6.3, 2.3, 7.7, 'clock', {}, 0.04);
  }
  let r = 1.75, y = 13.22;
  for (const [r1, h] of [[1.2, 0.6], [1.85, 0.8], [1.95, 0.7], [1.45, 0.8], [0.7, 0.8], [0.3, 0.6]]) { B.cyl(x, y, z, r, r1, h, 12, 'white', copper, false); r = r1; y += h; }
  B.cyl(x, y, z, 0.42, 0.42, 0.7, 8, 'white', white, false);
  B.cyl(x, y + 0.7, z, 0.55, 0.04, 1.3, 8, 'white', copper, false);
  B.box(x - 0.05, y + 1.9, z - 0.05, x + 0.05, y + 3, z + 0.05, 'white', col('#d9a83c'));
  B.box(x - 0.32, y + 2.5, z - 0.05, x + 0.32, y + 2.6, z + 0.05, 'white', col('#d9a83c'));
  B.rect(B.face(V(-3.6, 0, 5.8), V(1, 0, 0)), 2.8, 0, 4.4, 2.9, 'doorArch', {}, 0.04);
  return prefab(B);
}

// a little timber church of the Icelandic countryside: boards, a red or green roof, a square
// turret with its own cap over the door, a white fence round the yard. 1 is tarred black
function kirkja(T, v) {
  const B = new Build(T), board = col(v ? '#34353a' : '#f3f1ea'), roof = col(v ? '#8a3a30' : '#a83a2e'), white = col('#f6f4ee');
  B.box(-3.2, -5, -4.6, 3.2, 0.3, 4.6, 'rubble', col('#77726a'));
  B.box(-3, 0.3, -4.4, 3, 3.6, 4.4, 'corrugated', board, { top: false, cw: 2 });
  for (const [f, len] of [[B.face(V(3, 0.3, 4.4), V(0, 0, -1)), 8.8], [B.face(V(-3, 0.3, -4.4), V(0, 0, 1)), 8.8]]) {
    for (let i = 0; i < 3; i++) {
      const a = 0.9 + i * (len - 2.8) / 2;
      B.rect(f, a, 0.9, a + 1, 2.7, 'winChurch', { cell: B.nextCell() }, 0.03);
      for (const [x0, y0, x1, y1] of [[a - 0.12, 0.78, a + 1.12, 0.9], [a - 0.12, 2.7, a + 1.12, 2.88], [a - 0.12, 0.9, a, 2.7], [a + 1, 0.9, a + 1.12, 2.7]]) B.rect(f, x0, y0, x1, y1, 'white', white, 0.05);
    }
  }
  B.roof('z', 0, 3.6, 0, 6, 8.8, 2.8, 0.35, 'tin', roof, 'corrugated', board);
  B.box(-1.1, 5, 2.4, 1.1, 8.2, 4.6, 'corrugated', board, { top: false, cw: 2.2 });
  B.box(-1.3, 8.2, 2.2, 1.3, 8.4, 4.8, 'white', white, { bottom: true });
  B.pyramid(0, 8.4, 3.5, 2.4, 2.4, 2.6, 'tin', roof);
  B.box(-0.05, 11, 3.45, 0.05, 12, 3.55, 'white', white);
  B.box(-0.32, 11.5, 3.45, 0.32, 11.6, 3.55, 'white', white);
  const f = B.face(V(-3, 0.3, 4.4), V(1, 0, 0));
  B.rect(f, 2.3, 0, 3.7, 2.5, 'door', {}, 0.05);
  for (const [x0, y0, x1, y1] of [[2.15, 2.5, 3.85, 2.7], [2.15, 0, 2.3, 2.5], [3.7, 0, 3.85, 2.5]]) B.rect(f, x0, y0, x1, y1, 'white', white, 0.07);
  B.rect(B.face(V(-1.1, 0, 4.62), V(1, 0, 0)), 0.75, 6.6, 1.45, 7.6, 'winChurch', { cell: B.nextCell() }, 0.01);
  for (const x of [-3.02, 2.9]) B.box(x, 0.3, 4.3, x + 0.14, 3.6, 4.44, 'white', white);
  return prefab(B);
}

function barn(T) {
  const B = new Build(T);
  B.box(-6.1, -5, -4.6, 6.1, 0.3, 4.6, 'rubble');
  B.box(-6, 0.3, -4.5, 6, 4.4, 4.5, 'timber', WALL, { top: false });
  const f = B.face(V(-6, 0, 4.5), V(1, 0, 0));
  B.rect(f, 4.3, 0.3, 7.7, 3.7, 'barn', {}, 0.04);
  B.roof('x', 0, 4.4, 0, 12, 9, 2.6, 0.8, 'shingle', col('#b8aca0'), 'timber', WALL);
  return prefab(B);
}

// 4 m of split-rail fence running along local x
function fence(T) {
  const B = new Build(T), o = col('#a98763');
  for (const x of [-2, 0]) B.box(x - 0.08, -0.3, -0.08, x + 0.08, 1.15, 0.08, 'timber', o, { cw: 1.5, ch: 1.5 });
  for (const y of [0.5, 0.92]) B.box(-2, y, -0.04, 2, y + 0.11, 0.04, 'timber', o, { bottom: true, ch: 1 });
  return prefab(B);
}

function jpHouse(T, v, e = 0) {
  const B = new Build(T), w = [8.4, 7.2, 9.4][v], d = 8, fh = 2.85, floors = 2 + e, H = floors * fh, z = d / 2;
  B.box(-w / 2 - 0.1, -5, -z - 0.1, w / 2 + 0.1, 0.05, z + 0.1, 'concrete', col('#b8b5ae'));
  const f = B.face(V(-w / 2, 0, z), V(1, 0, 0)), bw = w / 2;
  B.bay(f, v === 1 ? bw : 0, 0, bw, fh, 'winJp', WALL, 0.14);
  const dx = v === 1 ? 0 : bw;
  B.wall(f, dx, 0, dx + bw, fh, 'siding', WALL);
  B.rect(f, dx + bw * 0.3, 0, dx + bw * 0.62, 2.2, 'door', {}, 0.04);
  for (let j = 1; j < floors; j++) for (let i = 0; i < 2; i++) B.bay(f, i * bw, j * fh, bw, fh, 'winJp', WALL, 0.14);
  for (const s of [B.face(V(w / 2, 0, z), V(0, 0, -1)), B.face(V(-w / 2, 0, -z), V(0, 0, 1))]) {
    for (let j = 0; j < floors; j++) {
      B.wall(s, 0, j * fh, 2.5, (j + 1) * fh, 'siding', WALL);
      B.bay(s, 2.5, j * fh, 3, fh, 'winJp', WALL, 0.12);
      B.wall(s, 5.5, j * fh, d, (j + 1) * fh, 'siding', WALL);
    }
    aircon(B.detail, s, 5.9, 0.3);
    downpipe(B.detail, s.at(0.25, 0, 0.07).x, s.at(0.25, 0, 0.07).z, H - 0.1, '#5e5a55');
  }
  backWall(B, B.face(V(w / 2, 0, -z), V(-1, 0, 0)), w, 0, floors, fh, 'siding', 'winJp', 2);
  // tiled eave over the ground floor, then the balcony
  B.quad(V(-w / 2 - 0.4, fh - 0.25, z + 0.95), V(w / 2 + 0.4, fh - 0.25, z + 0.95), V(w / 2 + 0.4, fh + 0.2, z), V(-w / 2 - 0.4, fh + 0.2, z), 'kawara');
  B.quad(V(-w / 2 - 0.4, fh + 0.15, z), V(w / 2 + 0.4, fh + 0.15, z), V(w / 2 + 0.4, fh - 0.33, z + 0.95), V(-w / 2 - 0.4, fh - 0.33, z + 0.95), 'white', col('#4a443c'));
  if (floors > 1) B.screen(V(-w / 2, fh + 0.22, z + 0.5), V(w / 2, fh + 0.22, z + 0.5), 0.85, 'railIron');
  if (floors > 2) { // the third floor's own little balcony
    B.box(-w / 2, 2 * fh - 0.12, z, w * 0.1, 2 * fh, z + 0.7, 'concrete', col('#cfccc4'), { bottom: true });
    B.screen(V(-w / 2, 2 * fh, z + 0.68), V(w * 0.1, 2 * fh, z + 0.68), 0.9, 'railIron');
  }
  B.roof('x', 0, H, 0, w, d, 1.75, 0.75, 'kawara', v === 2 ? col('#a8c0d8') : {}, 'siding', WALL);
  B.box(-w / 2 - 0.75, H + 1.66, -0.2, w / 2 + 0.75, H + 1.95, 0.2, 'kawara', col('#8d949c'), { cw: 1.5 });
  // block wall with a gap for the gate
  for (const [a, b] of [[-w / 2 - 0.5, v === 1 ? -w / 2 + 0.8 : 0.6], [v === 1 ? -w / 2 + 2.4 : 2.6, w / 2 + 0.5]]) {
    if (b - a > 0.4) {
      B.box(a, -1.5, z + 1.7, b, 1.05, z + 1.86, 'concrete', col('#c6c2b8'), { cw: 2 });
      B.box(a, 1.05, z + 1.66, b, 1.16, z + 1.9, 'kawara', {}, { cw: 2 });
    }
  }
  const D = B.detail;
  downpipe(D, w / 2 - 0.08, z + 0.07, H - 0.1, '#5e5a55');
  aircon(D, f, v === 1 ? 0.2 : w - 1.05, 0.08);
  D.slab(f, dx + bw * 0.68, 1.1, dx + bw * 0.68 + 0.42, 1.65, 0, 0.13, 'white', col('#c9c8c2'));
  D.slab(f, dx + bw * 0.08, 1.12, dx + bw * 0.08 + 0.34, 1.38, 0, 0.11, 'white', col('#8c2f2a'));
  D.slab(f, dx + bw * 0.26, 2.3, dx + bw * 0.66, 2.38, 0, 0.55, 'kawara', col('#9aa0a8'));
  tvAntenna(D, w * 0.22, H + 1.8, 0, 1.4);
  return prefab(B);
}

// a kura, the family storehouse: thick white walls over a skirt of dark tiles pointed in a white
// lattice, one heavy little window, black roof
function kura(T) {
  const B = new Build(T), w = 6.4, d = 5.2, x = w / 2, z = d / 2, H = 5.3, white = col('#f2efe6'), dark = col('#3a3f46');
  B.box(-x - 0.15, -5, -z - 0.15, x + 0.15, 0.35, z + 0.15, 'rubble', col('#a29c90'));
  B.box(-x, 0.35, -z, x, H, z, 'white', white, { top: false, cw: 2.2 });
  const faces = [[B.face(V(-x, 0, z), V(1, 0, 0)), w], [B.face(V(x, 0, z), V(0, 0, -1)), d], [B.face(V(x, 0, -z), V(-1, 0, 0)), w], [B.face(V(-x, 0, -z), V(0, 0, 1)), d]];
  for (const [f, len] of faces) {
    B.rect(f, -0.02, 0.35, len + 0.02, 1.95, 'tiles', dark, 0.03);
    for (let k = -1.6; k < len; k += 0.62) {
      for (const dir of [1, -1]) {
        const a0 = Math.max(0, k), a1 = Math.min(len, k + 1.6);
        if (a1 - a0 < 0.1) continue;
        const y = (a) => (dir > 0 ? 0.35 + (a - k) : 1.95 - (a - k));
        B.quad(f.at(a0, y(a0) - 0.04, 0.045), f.at(a1, y(a1) - 0.04, 0.045), f.at(a1, y(a1) + 0.04, 0.045), f.at(a0, y(a0) + 0.04, 0.045), 'white', white);
      }
    }
    B.slab(f, -0.05, 1.93, len + 0.05, 2.05, -0.02, 0.09, 'white', white);
    B.slab(f, -0.1, H - 0.35, len + 0.1, H, -0.02, 0.16, 'white', white);
  }
  const f = faces[0][0];
  B.slab(f, w / 2 - 0.8, 3.0, w / 2 + 0.8, 4.3, -0.02, 0.18, 'white', col('#d9d6cc'));
  B.rect(f, w / 2 - 0.5, 3.2, w / 2 + 0.5, 4.1, 'winCorr', { cell: B.nextCell() }, 0.2);
  for (const sx of [-0.98, 0.62]) B.slab(f, w / 2 + sx, 3.05, w / 2 + sx + 0.36, 4.25, 0.18, 0.28, 'white', dark);
  B.rect(f, w / 2 - 0.75, 0.35, w / 2 + 0.75, 2.5, 'door', col('#8a8a8a'), 0.07);
  B.slab(f, w / 2 - 1.2, 2.55, w / 2 + 1.2, 2.72, 0, 0.75, 'kawara', col('#8d949c'));
  B.roof('z', 0, H, 0, w, d, 1.55, 0.55, 'kawara', col('#7c848e'), 'white', white);
  B.box(-0.18, H + 1.5, -z - 0.5, 0.18, H + 1.82, z + 0.5, 'kawara', col('#6d747d'), { cw: 1.5 });
  return prefab(B);
}

// an old farmhouse: low walls of dark boards and paper screens, a veranda, and a great steep
// hipped roof of thatch
function minka(T) {
  const B = new Build(T), w = 11, d = 7.4, x = w / 2, z = d / 2, H = 2.75, wood = col('#5c4230'), straw = col('#e8d8ae');
  B.box(-x - 0.2, -5, -z - 0.2, x + 0.2, 0.3, z + 0.2, 'rubble', col('#8f897d'));
  B.box(-x, 0.3, -z, x, H, z, 'siding', col('#6e5543'), { top: false, cw: 2 });
  const f = B.face(V(-x, 0, z), V(1, 0, 0));
  for (let i = 0; i < 5; i++) B.rect(f, 0.5 + i * 2, 0.55, 2.3 + i * 2, 2.45, i === 2 ? 'door' : 'winJp', i === 2 ? {} : { tint: 1, cell: B.nextCell() }, 0.03);
  for (const s of [B.face(V(x, 0, z), V(0, 0, -1)), B.face(V(-x, 0, -z), V(0, 0, 1))]) B.rect(s, 2, 0.9, 4.4, 2.3, 'winJp', { tint: 1, cell: B.nextCell() }, 0.03);
  B.box(-x - 0.1, 0.3, z, x + 0.1, 0.5, z + 1.1, 'timber', col('#8a6a48'), { bottom: true, cw: 2 });
  for (let i = 0; i <= 5; i++) B.box(-x + i * 2.2 - 0.07, 0.3, z + 0.98, -x + i * 2.2 + 0.07, H, z + 1.12, 'timber', wood, { cw: 1 });
  // the roof: eaves low and wide, the ridge short
  const ex = x + 0.9, ez = z + 1.4, rx = x - 2.6, eave = H - 0.05, top = H + 4.1;
  const A = V(-ex, eave, ez), C1 = V(ex, eave, ez), E = V(ex, eave, -ez), G = V(-ex, eave, -ez), R0 = V(-rx, top, 0), R1 = V(rx, top, 0);
  B.sheet(A, C1, R1, R0, 'shingle', straw, 2);
  B.sheet(E, G, R0, R1, 'shingle', straw, 2);
  B.tri(C1, E, R1, 'shingle', straw);
  B.tri(G, A, R0, 'shingle', straw);
  const low = (p) => V(p.x, p.y - 0.3, p.z);
  for (const [a, b] of [[A, C1], [C1, E], [E, G], [G, A]]) B.quad(low(a), low(b), b, a, 'shingle', col('#8f7a55'));
  B.quad(low(A), low(G), low(E), low(C1), 'timber', col('#3f2f22'));
  B.box(-rx - 0.2, top - 0.1, -0.35, rx + 0.2, top + 0.3, 0.35, 'kawara', col('#6d747d'), { cw: 1.5 });
  for (let i = 0; i < 4; i++) B.detail.box(-rx + 0.4 + i * ((2 * rx - 0.8) / 3) - 0.1, top + 0.3, -0.55, -rx + 0.4 + i * ((2 * rx - 0.8) / 3) + 0.1, top + 0.48, 0.55, 'timber', wood, { cw: 1.2 });
  return prefab(B);
}

// a lean-to added against the side of a house: a store, a kitchen, a workshop
function annex(T, v) {
  const [wall, roof, tint, w, d] = [['siding', 'kawara', {}, 2.6, 4.2], ['corrugated', 'tin', col('#8d9499'), 3, 4], ['plaster', 'terracotta', {}, 2.8, 4.4]][v];
  const B = new Build(T), x = w / 2, z = d / 2, low = 2.45, high = 3.15;
  B.box(-x, -5, -z, x, low, z, wall, WALL, { top: false });
  for (const [f, len] of [[B.face(V(x, 0, z), V(0, 0, -1)), d], [B.face(V(-x, 0, -z), V(0, 0, 1)), d]]) {
    B.rect(f, len * 0.35, 1, len * 0.35 + 1, 2, v === 0 ? 'winJp' : 'winCorr', { tint: 1, cell: B.nextCell() }, 0.02);
  }
  B.rect(B.face(V(-x, 0, z), V(1, 0, 0)), w * 0.5 - 0.5, 0, w * 0.5 + 0.5, 2.15, 'door', {}, 0.03);
  B.tri(V(x, low, z), V(x, low, -z), V(x, high, -z), wall, WALL);
  B.tri(V(-x, low, -z), V(-x, low, z), V(-x, high, -z), wall, WALL);
  B.quad(V(x, low, -z), V(-x, low, -z), V(-x, high, -z), V(x, high, -z), wall, WALL);
  const a = V(-x - 0.2, low - 0.08, z + 0.35), b = V(x + 0.2, low - 0.08, z + 0.35), c = V(x + 0.2, high + 0.06, -z - 0.1), e = V(-x - 0.2, high + 0.06, -z - 0.1);
  B.sheet(a, b, c, e, roof, tint);
  B.quad(b.clone().setY(b.y - 0.1), a.clone().setY(a.y - 0.1), e.clone().setY(e.y - 0.1), c.clone().setY(c.y - 0.1), 'timber', col('#5a4634'));
  B.quad(a.clone().setY(a.y - 0.1), b.clone().setY(b.y - 0.1), b, a, 'white', col('#4d5054'));
  downpipe(B.detail, x - 0.1, z + 0.06, low);
  return prefab(B);
}
// one alternative build for some house types, and the lean-to each region builds
const OTHER_HEIGHT = { st_med0: 1, st_med1: -1, st_med2: 1, st_med3: -1, st_haus0: -1, st_haus1: 1, st_jp0: -1, st_jp2: 1, st_isle1: -1, st_isle3: 1, st_isle5: 1, st_chalet0: -1 };
const LEAN_TO = [[/^st_jp/, 'st_annex0', 0.45], [/^st_isle/, 'st_annex1', 0.4], [/^st_med/, 'st_annex2', 0.4]];

function utilityPole(T) {
  const B = new Build(T), grey = col('#a8a49b'), steel = col('#55585e');
  B.cyl(0, -0.5, 0, 0.19, 0.13, 12, 9, 'concrete', grey);
  for (const [y, half] of [[10.95, 1.05], [10.3, 0.8]]) {
    B.box(-half, y - 0.07, -0.06, half, y + 0.03, 0.06, 'white', steel, { bottom: true });
    for (const x of [-half + 0.08, -half * 0.5, half * 0.5, half - 0.08]) B.cyl(x, y + 0.03, 0, 0.055, 0.04, 0.14, 6, 'white', col('#dfe2e4'));
  }
  B.cyl(0.42, 8.3, 0, 0.34, 0.34, 0.95, 10, 'white', col('#8f969b'));
  B.box(0, 8.55, -0.05, 0.45, 8.65, 0.05, 'white', steel);
  B.box(-0.2, 6.9, -0.18, 0.2, 7.5, 0.2, 'white', col('#c9c6bd'));
  B.box(-0.22, 1.4, 0.14, 0.22, 2.9, 0.2, 'white', col('#e6c51f'));
  return prefab(B);
}

// a shrine gate standing across the road (pillars at x = ±10.4)
function roadTorii(T) {
  const B = new Build(T), red = col('#d23a1c'), black = col('#1c1a19');
  for (const s of [-1, 1]) {
    B.cyl(s * 10.4, -1, 0, 0.52, 0.42, 11.4, 14, 'white', red);
    B.cyl(s * 10.4, -1, 0, 0.66, 0.6, 1.9, 14, 'white', black);
  }
  B.box(-11.5, 8.65, -0.2, 11.5, 9.2, 0.2, 'white', red, { bottom: true });
  B.box(-0.32, 9.2, -0.18, 0.32, 10.25, 0.18, 'white', red);
  for (const z of [0.22, -0.22]) {
    const face = z > 0 ? B.face(V(-0.55, 0, z), V(1, 0, 0)) : B.face(V(0.55, 0, z), V(-1, 0, 0));
    B.rect(face, 0, 8.75, 1.1, 10.2, 'plaque', {});
  }
  // two curved top beams
  const curve = (x) => 0.85 * (x / 12.6) ** 4;
  for (const [y0, h, half, deep, o] of [[10.25, 0.45, 11.9, 0.32, red], [10.7, 0.42, 12.7, 0.5, black]]) {
    for (let i = 0; i < 16; i++) {
      const a = -half + (i * half) / 8, b = a + half / 8, ya = y0 + curve(a), yb = y0 + curve(b);
      B.quad(V(a, ya, deep), V(b, yb, deep), V(b, yb + h, deep), V(a, ya + h, deep), 'white', o);
      B.quad(V(b, yb, -deep), V(a, ya, -deep), V(a, ya + h, -deep), V(b, yb + h, -deep), 'white', o);
      B.quad(V(a, ya + h, deep), V(b, yb + h, deep), V(b, yb + h, -deep), V(a, ya + h, -deep), 'white', o);
      B.quad(V(a, ya, -deep), V(b, yb, -deep), V(b, yb, deep), V(a, ya, deep), 'white', o);
    }
    for (const s of [-1, 1]) {
      const y = y0 + curve(half), x = s * half;
      const q = [V(x, y, deep), V(x, y, -deep), V(x, y + h, -deep), V(x, y + h, deep)];
      if (s > 0) B.quad(q[0], q[1], q[2], q[3], 'white', o); else B.quad(q[1], q[0], q[3], q[2], 'white', o);
    }
  }
  return prefab(B);
}

// the great gate that stands in the sea
function seaTorii(T) {
  const B = new Build(T), red = col('#cf3b1d'), black = col('#1c1a19');
  for (const s of [-1, 1]) {
    B.cyl(s * 6.2, -4, 0, 0.95, 0.72, 17, 14, 'white', red);
    for (const z of [-3.2, 3.2]) {
      B.cyl(s * 6.2, -4, z, 0.42, 0.38, 9, 10, 'white', red);
      B.pyramid(s * 6.2, 5, z, 1.4, 1.4, 0.6, 'kawara');
    }
    for (const y of [2.2, 4.2]) B.box(s * 6.2 - 0.2, y, -3.2, s * 6.2 + 0.2, y + 0.35, 3.2, 'white', red, { bottom: true });
  }
  B.box(-8.6, 9.6, -0.3, 8.6, 10.5, 0.3, 'white', red, { bottom: true });
  B.box(-9.6, 13, -0.55, 9.6, 14, 0.55, 'white', red, { bottom: true });
  B.box(-10.4, 14, -0.8, 10.4, 14.45, 0.8, 'kawara', col('#70757c'), { bottom: true });
  for (const s of [-1, 1]) B.box(s * 10.4 - 0.8, 14.2, -0.8, s * 10.4 + 0.8, 14.75, 0.8, 'white', black, { bottom: true });
  B.box(-0.9, 10.5, -0.34, 0.9, 13, 0.34, 'white', red);
  B.rect(B.face(V(-0.75, 0, 0.36), V(1, 0, 0)), 0, 10.65, 1.5, 12.85, 'plaque', {});
  B.rect(B.face(V(0.75, 0, -0.36), V(-1, 0, 0)), 0, 10.65, 1.5, 12.85, 'plaque', {});
  return prefab(B);
}

function lantern(T) {
  const B = new Build(T), stone = col('#9a958a'), dark = col('#7d786e');
  B.cyl(0, -0.3, 0, 0.5, 0.42, 0.55, 8, 'concrete', dark);
  B.cyl(0, 0.25, 0, 0.19, 0.16, 1.05, 10, 'concrete', stone);
  B.cyl(0, 1.3, 0, 0.3, 0.45, 0.22, 8, 'concrete', stone);
  B.box(-0.29, 1.52, -0.29, 0.29, 2.04, 0.29, 'concrete', stone, { cw: 1 });
  for (const f of [B.face(V(-0.29, 0, 0.29), V(1, 0, 0)), B.face(V(0.29, 0, 0.29), V(0, 0, -1)), B.face(V(0.29, 0, -0.29), V(-1, 0, 0)), B.face(V(-0.29, 0, -0.29), V(0, 0, 1))]) {
    B.rect(f, 0.12, 1.62, 0.46, 1.94, 'glow', {}, 0.01);
  }
  B.cyl(0, 2.04, 0, 0.7, 0.62, 0.1, 6, 'concrete', dark);
  B.cyl(0, 2.14, 0, 0.62, 0.1, 0.38, 6, 'concrete', stone);
  B.cyl(0, 2.5, 0, 0.13, 0.03, 0.26, 8, 'concrete', dark);
  return prefab(B);
}

// wide tiled roof whose corners curl upwards
function eaves(B, y, inner, outer, drop, lift, name, o) {
  const under = col('#5b2a1c');
  for (let side = 0; side < 4; side++) {
    const a = (side * Math.PI) / 2, out = V(Math.sin(a), 0, Math.cos(a)), along = V(Math.cos(a), 0, -Math.sin(a));
    const rim = (t) => V().addScaledVector(out, outer).addScaledVector(along, t * outer).setY(y - drop + lift * Math.abs(t) ** 3);
    const hub = (t) => V().addScaledVector(out, inner).addScaledVector(along, t * inner).setY(y);
    for (let i = 0; i < 6; i++) {
      const t0 = i / 3 - 1, t1 = (i + 1) / 3 - 1;
      B.quad(rim(t0), rim(t1), hub(t1), hub(t0), name, o);
      const down = (p) => V(p.x, p.y - 0.18, p.z);
      B.quad(down(hub(t0)), down(hub(t1)), down(rim(t1)), down(rim(t0)), 'white', under);
      B.quad(down(rim(t0)), down(rim(t1)), rim(t1), rim(t0), 'white', under);
    }
  }
}

function pagoda(T) {
  const B = new Build(T), red = col('#b9331d'), white = col('#efe8da');
  B.box(-4.4, -5, -4.4, 4.4, 0.8, 4.4, 'rubble');
  let y = 0.8;
  for (let i = 0; i < 5; i++) {
    const r = 3 - i * 0.3, h = 3.1 - i * 0.12;
    B.box(-r, y, -r, r, y + h, r, 'white', white, { top: false });
    for (let side = 0; side < 4; side++) {
      const a = (side * Math.PI) / 2, along = V(Math.cos(a), 0, -Math.sin(a)), out = V(Math.sin(a), 0, Math.cos(a));
      const f = B.face(V().addScaledVector(out, r).addScaledVector(along, -r), along);
      for (const x of [0, r * 0.66, r * 1.34, r * 2]) B.rect(f, x - 0.14, y, x + 0.14, y + h, 'white', red, 0.06);
      B.rect(f, 0, y + h - 0.45, 2 * r, y + h, 'white', red, 0.08);
      B.rect(f, r * 0.72, y + 0.2, r * 1.28, y + 1.9, 'glow', { cell: B.nextCell() }, 0.05);
    }
    eaves(B, y + h + 0.9, r * 0.55, r + 2.2 - i * 0.05, 0.95, 0.75, 'kawara', col('#b9bfc6'));
    y += h + 0.9;
  }
  B.cyl(0, y, 0, 0.14, 0.1, 6, 8, 'white', col('#8a7440'));
  for (let i = 0; i < 6; i++) B.cyl(0, y + 1.2 + i * 0.6, 0, 0.6 - i * 0.05, 0.6 - i * 0.05, 0.14, 10, 'white', col('#a88a45'));
  return prefab(B);
}

function tokyoBuilding(T, v) {
  const [w, floors, style, shop, sign] = [
    [7.2, 6, 'band', 'konbini', 0], [9, 9, 'balcony', 'shopA', 1], [5.8, 8, 'small', 'izakaya', 2], [8.2, 5, 'balcony', 'shopB', 3],
    [10, 11, 'band', 'shopB', 5], [6.4, 4, 'small', 'izakaya', 4], [7.8, 7, 'band', 'shopA', 6], [9.4, 8, 'small', 'konbini', 2],
  ][v];
  const B = new Build(T), d = 10, gh = 3.7, fh = 3, H = gh + floors * fh, z = d / 2, r = rng(v + 90);
  const f = B.face(V(-w / 2, 0, z), V(1, 0, 0));
  B.box(-w / 2, -2, -z, w / 2, 0.05, z, 'concrete', col('#8d8a84'), { top: false });
  const n = Math.max(1, Math.round((w - 0.4) / 3.6)), sw = (w - 0.4) / n;
  B.rect(f, 0, 0, 0.2, gh, 'concrete', WALL); B.rect(f, w - 0.2, 0, w, gh, 'concrete', WALL);
  for (let i = 0; i < n; i++) B.rect(f, 0.2 + i * sw, 0, 0.2 + (i + 1) * sw, 2.9, i && shop === 'konbini' ? 'konbini' : shop, { cell: -3 - ((i + v) % 6) }, -0.1);
  B.wall(f, 0.2, 2.9, w - 0.2, gh, 'concrete', WALL);
  if (shop !== 'konbini') awning(B, -w / 2 + 0.3, w / 2 - 0.3, 2.3, z, 0.8, C(pick(['#8c2f2a', '#23456b', '#2e5f48'], r())));
  const bays = Math.max(2, Math.round(w / 2.3)), bw = w / bays;
  for (let j = 0; j < floors; j++) {
    const y = gh + j * fh;
    if (style === 'band') {
      for (let i = 0; i < bays; i++) B.bay(f, i * bw, y, bw, fh, 'winTokyo', WALL, 0.12);
    } else if (style === 'balcony') {
      for (let i = 0; i < bays; i++) B.bay(f, i * bw, y, bw, fh, 'winJp', col('#d9d6cf', WALL), 0.3);
      B.box(-w / 2, y - 0.1, z, w / 2, y + 0.04, z + 0.6, 'concrete', col('#cfccc4'), { bottom: true, back: false });
      if (v === 3) B.screen(V(-w / 2, y + 0.04, z + 0.58), V(w / 2, y + 0.04, z + 0.58), 0.95, 'railIron');
      else B.box(-w / 2, y + 0.04, z + 0.52, w / 2, y + 0.95, z + 0.6, 'tiles', WALL, { back: true });
    } else {
      for (let i = 0; i < bays; i++) B.bay(f, i * bw, y, bw, fh, 'winCorr', col('#c9c4b8', WALL), 0.16);
    }
  }
  // the ends matter: they are what a driver sees first
  for (const s of [B.face(V(w / 2, 0, z), V(0, 0, -1)), B.face(V(-w / 2, 0, -z), V(0, 0, 1))]) {
    B.wall(s, 0, 0, d, gh, 'concrete', WALL);
    for (let j = 0; j < floors; j++) {
      const y = gh + j * fh;
      B.wall(s, 0, y, 2, y + fh, 'tiles', WALL);
      B.rect(s, 2, y, 5, y + fh, 'winTokyo', { tint: 1, cell: B.nextCell() });
      B.wall(s, 5, y, 7, y + fh, 'tiles', WALL);
      B.rect(s, 7, y, 9, y + fh, 'winCorr', { tint: 1, cell: B.nextCell() });
      B.wall(s, 9, y, d, y + fh, 'tiles', WALL);
    }
  }
  B.wall(B.face(V(w / 2, 0, -z), V(-1, 0, 0)), 0, 0, w, H, 'concrete', WALL, 4, 4);
  B.sheet(V(-w / 2, H, z), V(w / 2, H, z), V(w / 2, H, -z), V(-w / 2, H, -z), 'gravel');
  for (const [x0, z0, x1, z1] of [[-w / 2, z - 0.2, w / 2, z], [-w / 2, -z, w / 2, -z + 0.2], [-w / 2, -z, -w / 2 + 0.2, z], [w / 2 - 0.2, -z, w / 2, z]]) {
    B.box(x0, H, z0, x1, H + 0.9, z1, 'concrete', WALL);
  }
  B.box(-w / 4, H, -3, w / 8, H + 1.2, -1, 'white', col('#b9bcbd'));
  B.cyl(w / 4, H, -2, 0.9, 0.9, 1.8, 10, 'white', col('#9aa2a6'));
  const D = B.detail, rr = rng(v * 13 + 5);
  // air conditioners, pipes and vents crowd every Japanese facade
  for (let j = 0; j < floors; j++) {
    const y = gh + j * fh;
    for (let i = 0; i < bays; i++) {
      if (style === 'balcony') {
        if (rr() < 0.65) aircon(D, f, i * bw + bw - 1.05, y + 0.07);
        D.slab(f, i * bw - 0.02, y, i * bw + 0.02, y + fh - 0.1, 0, 0.58, 'white', col('#e4e2da'));
      } else if (rr() < 0.2) aircon(D, f, i * bw + 0.1, y + 0.05);
    }
    if (style === 'band') D.slab(f, 0, y - 0.09, w, y + 0.03, 0, 0.14, 'white', col('#d5d2ca'));
  }
  for (const s of [B.face(V(w / 2, 0, z), V(0, 0, -1)), B.face(V(-w / 2, 0, -z), V(0, 0, 1))]) {
    for (let j = 0; j < floors; j++) {
      if (rr() < 0.55) aircon(D, s, 0.35 + rr() * 0.6, gh + j * fh + 0.5);
      if (rr() < 0.5) D.slab(s, 5.6, gh + j * fh + 1.9, 5.95, gh + j * fh + 2.2, 0, 0.16, 'louver', {});
    }
    D.slab(s, 1.75, 0, 1.87, H, 0, 0.12, 'white', col('#7f848a'));
  }
  downpipe(D, w / 2 - 0.12, z + 0.08, H);
  roofClutter(D, -w / 2 + 0.4, w / 2 - 0.4, -0.6, z - 0.9, H, rr, 3);
  for (const zz of [z - 0.1, -z + 0.1]) D.screen(V(-w / 2, H + 0.9, zz), V(w / 2, H + 0.9, zz), 0.7, 'railIron');
  // shutter box over the shopfront and a lantern or two
  D.slab(f, 0.2, 2.86, w - 0.2, 3.02, 0, 0.2, 'white', col('#6b7076'));
  return prefab(B);
}

function vending(T, hex) {
  const B = new Build(T);
  B.box(-0.55, 0, -0.38, 0.55, 1.95, 0.36, 'white', col(hex), { cw: 2 });
  B.rect(B.face(V(-0.52, 0, 0.36), V(1, 0, 0)), 0, 0.06, 1.04, 1.9, 'vending', {}, 0.01);
  return prefab(B);
}

// boards round a window standing proud of the wall, with a deeper sill. The faces that give them
// depth are near-only detail, so that a street far off costs what it did when they were painted on.
function casing(B, f, a, c, b, e, o) {
  const D = B.detail, sill = 0.15, head = 0.11, side = 0.07;
  B.rect(f, a - 0.16, c - 0.11, b + 0.16, c, 'white', o, sill);
  B.rect(f, a - 0.15, e, b + 0.15, e + 0.18, 'white', o, head);
  for (const [x0, x1] of [[a - 0.11, a], [b, b + 0.11]]) B.rect(f, x0, c, x1, e, 'white', o, side);
  const flat = (x0, x1, y, z, up) => {
    const q = [f.at(x0, y, z), f.at(x1, y, z), f.at(x1, y, 0), f.at(x0, y, 0)];
    if (up) D.quad(q[0], q[1], q[2], q[3], 'white', o); else D.quad(q[3], q[2], q[1], q[0], 'white', o);
  };
  flat(a - 0.16, b + 0.16, c, sill, true);
  flat(a - 0.16, b + 0.16, c - 0.11, sill, false);
  flat(a - 0.15, b + 0.15, e, head, false);
  flat(a - 0.15, b + 0.15, e + 0.18, head, true);
  D.quad(f.at(a, c, side), f.at(a, c, 0), f.at(a, e, 0), f.at(a, e, side), 'white', o);
  D.quad(f.at(b, c, 0), f.at(b, c, side), f.at(b, e, side), f.at(b, e, 0), 'white', o);
}

// verge boards up both gable ends of a roof made by Build.roof (same arguments)
function verges(B, axis, cx, y, cz, w, d, rise, over, o) {
  const span = axis === 'x' ? d : w, len = axis === 'x' ? w : d;
  const hs = span / 2 + over, hl = len / 2 + over + 0.025, eave = y - (over * rise) / (span / 2), top = y + rise;
  const P = axis === 'x' ? (a, py, b) => V(cx + b, py, cz + a) : (a, py, b) => V(cx - a, py, cz + b);
  for (const end of [-1, 1]) {
    for (const side of [-1, 1]) {
      const q = [P(side * hs, eave - 0.2, end * hl), P(0, top - 0.2, end * hl), P(0, top + 0.03, end * hl), P(side * hs, eave + 0.03, end * hl)];
      B.quad(q[0], q[1], q[2], q[3], 'white', o);
      B.quad(q[1], q[0], q[3], q[2], 'white', o);
    }
  }
}

function isHouse(T, variant, e = 0) {
  // 4 and 5 are houses 1 and 3 with a shop sign
  const v = variant < 4 ? variant : variant === 4 ? 1 : 3;
  const [w, base, axis, roofColor] = [[7.6, 2, 'x', '#c0483a'], [9.4, 2, 'x', '#6d7378'], [6.8, 2, 'z', '#4b7a5a'], [8.2, 1, 'z', '#8a3b34']][v];
  const floors = base + e, B = new Build(T), d = 7, fh = 2.8, H = floors * fh, z = d / 2, white = col('#f3f2ee');
  B.box(-w / 2 - 0.08, -5, -z - 0.08, w / 2 + 0.08, 0.35, z + 0.08, 'concrete', col('#6e6b66'));
  const windowed = (f, x, y, bw) => {
    B.bay(f, x, y, bw, fh, 'winCorr', WALL, 0.1);
    const [u0, u1, v0, v1] = B.T.winCorr.open, a = x + u0 * bw, b = x + u1 * bw, c = y + v0 * fh, e = y + v1 * fh;
    casing(B, f, a, c, b, e, white);
  };
  const f = B.face(V(-w / 2, 0.3, z), V(1, 0, 0)), bays = Math.round(w / 2.6), bw = w / bays;
  for (let j = 0; j < floors; j++) {
    for (let i = 0; i < bays; i++) {
      if (j === 0 && i === (v % 2 ? bays - 1 : 0)) {
        B.wall(f, i * bw, 0, (i + 1) * bw, fh, 'corrugated', WALL);
        B.rect(f, i * bw + bw * 0.24, 0, i * bw + bw * 0.76, 2.3, 'door', {}, 0.05);
        B.box(-w / 2 + i * bw + bw * 0.15, 2.75, z, -w / 2 + i * bw + bw * 0.85, 2.88, z + 0.7, 'white', white, { bottom: true });
      } else windowed(f, i * bw, j * fh, bw);
    }
  }
  for (const s of [B.face(V(w / 2, 0.3, z), V(0, 0, -1)), B.face(V(-w / 2, 0.3, -z), V(0, 0, 1))]) {
    for (let j = 0; j < floors; j++) {
      B.wall(s, 0, j * fh, 2.2, (j + 1) * fh, 'corrugated', WALL);
      windowed(s, 2.2, j * fh, 2.6);
      B.wall(s, 4.8, j * fh, d, (j + 1) * fh, 'corrugated', WALL);
    }
  }
  backWall(B, B.face(V(w / 2, 0.3, -z), V(-1, 0, 0)), w, 0, floors, fh, 'corrugated', 'winCorr', bays);
  for (const [x, zz] of [[-w / 2, z], [w / 2, z], [-w / 2, -z], [w / 2, -z]]) B.box(x - 0.09, 0.3, zz - 0.09, x + 0.09, H + 0.3, zz + 0.09, 'white', white);
  const span = axis === 'x' ? d : w;
  B.roof(axis, 0, H + 0.3, 0, w, d, span * 0.33, 0.35, 'tin', col(roofColor), 'corrugated', WALL);
  verges(B, axis, 0, H + 0.3, 0, w, d, span * 0.33, 0.35, white);
  if (v === 2) B.rect(f, w / 2 - 0.5, H + 0.35, w / 2 + 0.5, H + 1.4, 'winCorr', { tint: 1, cell: B.nextCell() }, 0.04);
  B.box(w * 0.18, H + 0.8, -0.9, w * 0.18 + 0.55, H + span * 0.33 + 0.9, -0.35, 'white', col('#cfcdc6'));
  const D = B.detail;
  for (const x of [-w / 2 + 0.16, w / 2 - 0.16]) downpipe(D, x, z + 0.12, H + 0.2, '#d8d8d4');
  if (v % 2) dish(D, w * 0.34, H + 0.9, 0.6);
  else tvAntenna(D, -w * 0.3, H + 1, -0.5, 1.5);
  const porch = v % 2 ? bays - 1 : 0;
  D.slab(f, porch * bw + bw * 0.16, -0.5, porch * bw + bw * 0.84, 0.02, 0, 0.75, 'timber', col('#9a8266'));
  D.slab(f, porch * bw + bw * 0.8, 1.9, porch * bw + bw * 0.87, 2.2, 0, 0.14, 'glow', {});
  return prefab(B);
}

// the old timber houses of the centre: tall, a steep roof, a gable of its own over the door, stone steps.
// 1 is the low one-and-a-half storey cottage with a big dormer
function timburHouse(T, v) {
  const B = new Build(T), w = v ? 7 : 8.6, d = 7.4, fh = 2.75, floors = v ? 1 : 2, base = v ? 0.55 : 1.15, H = base + floors * fh, z = d / 2;
  const white = col('#f3f2ee'), wall = 'corrugated', roofColor = col(v ? '#3d4248' : '#a8402f'), rise = v ? 3.2 : 2.7;
  B.box(-w / 2 - 0.08, -5, -z - 0.08, w / 2 + 0.08, base, z + 0.08, 'rubble', col('#8a857c'));
  const [u0, u1, v0, v1] = B.T.winCorr.open;
  const windowed = (f, x, y, bw, h = fh) => {
    B.bay(f, x, y, bw, h, 'winCorr', WALL, 0.1);
    const a = x + u0 * bw, b = x + u1 * bw, c = y + v0 * h, e = y + v1 * h;
    casing(B, f, a, c, b, e, white);
  };
  const f = B.face(V(-w / 2, base, z), V(1, 0, 0)), bays = v ? 3 : 4, bw = w / bays, door = v ? 1 : 1;
  for (let j = 0; j < floors; j++) {
    for (let i = 0; i < bays; i++) {
      if (j === 0 && i === door) {
        B.wall(f, i * bw, 0, (i + 1) * bw, fh, wall, WALL);
        B.rect(f, i * bw + bw * 0.2, 0, i * bw + bw * 0.8, 2.3, 'door', {}, 0.05);
      } else windowed(f, i * bw, j * fh, bw);
    }
  }
  for (const s of [B.face(V(w / 2, base, z), V(0, 0, -1)), B.face(V(-w / 2, base, -z), V(0, 0, 1))]) {
    for (let j = 0; j < floors; j++) {
      B.wall(s, 0, j * fh, 1.2, (j + 1) * fh, wall, WALL);
      windowed(s, 1.2, j * fh, 2.1);
      B.wall(s, 3.3, j * fh, 4.2, (j + 1) * fh, wall, WALL);
      windowed(s, 4.2, j * fh, 2.1);
      B.wall(s, 6.3, j * fh, d, (j + 1) * fh, wall, WALL);
    }
  }
  backWall(B, B.face(V(w / 2, base, -z), V(-1, 0, 0)), w, 0, floors, fh, wall, 'winCorr', bays);
  for (const [x, zz] of [[-w / 2, z], [w / 2, z], [-w / 2, -z], [w / 2, -z]]) B.box(x - 0.09, base, zz - 0.09, x + 0.09, H, zz + 0.09, 'white', white);
  B.roof('x', 0, H, 0, w, d, rise, 0.4, 'tin', roofColor, wall, WALL);
  verges(B, 'x', 0, H, 0, w, d, rise, 0.4, white);
  // windows high in both gables
  for (const s of [B.face(V(w / 2 + 0.01, H, 1.2), V(0, 0, -1)), B.face(V(-w / 2 - 0.01, H, -1.2), V(0, 0, 1))]) B.rect(s, 0.6, 0.35, 1.8, 1.55, 'winCorr', { cell: B.nextCell() }, 0.04);
  // the front gable, standing proud of the roof
  const gw = v ? 3.6 : 3, gx = v ? 0 : -w / 2 + (door + 0.5) * bw, gh = v ? 1.9 : 1.6, gz = z + 0.02;
  B.box(gx - gw / 2, H - 0.1, 0.2, gx + gw / 2, H + gh, gz, wall, WALL, { top: false, back: false });
  windowed(B.face(V(gx - 0.95, H - 0.05, gz + 0.005), V(1, 0, 0)), 0, 0, 1.9, gh);
  B.roof('z', gx, H + gh, (gz + 0.2) / 2, gw, gz - 0.2, gw * 0.36, 0.3, 'tin', roofColor, wall, WALL);
  verges(B, 'z', gx, H + gh, (gz + 0.2) / 2, gw, gz - 0.2, gw * 0.36, 0.3, white);
  // steps and rails up to the door
  const dx = -w / 2 + (door + 0.5) * bw, n = Math.round(base / 0.18);
  for (let i = 0; i < n; i++) B.box(dx - 0.85, -1, z, dx + 0.85, base - i * (base / n), z + 0.35 + i * 0.28, 'concrete', col('#97938a'), { back: false });
  for (const x of [dx - 0.85, dx + 0.85]) B.detail.screen(V(x, base * 0.55, z + 0.3 + n * 0.2), V(x, base, z), 0.85, 'railIron', {}, 1.2);
  B.box(-w * 0.3, H + rise * 0.6, -0.9, -w * 0.3 + 0.6, H + rise + 0.8, -0.3, 'brick', col('#b88a78'));
  const D = B.detail;
  for (const x of [-w / 2 + 0.16, w / 2 - 0.16]) downpipe(D, x, z + 0.12, H, '#d8d8d4');
  D.slab(f, door * bw + bw * 0.84, 1.9, door * bw + bw * 0.91, 2.2, 0, 0.14, 'glow', {});
  return prefab(B);
}

// a patch of garden grass, 8 by 6, laid just over the paving
function lawn(T) {
  const B = new Build(T), green = col('#aebf8c');
  B.sheet(V(-4, 0.05, 3), V(4, 0.05, 3), V(4, 0.05, -3), V(-4, 0.05, -3), 'turf', green, 4);
  return prefab(B, false);
}

// 4 m of white picket fence along local x, with its gate post
function picket(T) {
  const B = new Build(T), o = col('#eae8e0');
  for (let i = 0; i < 16; i++) B.quad(V(-2 + i * 0.25, -0.1, 0), V(-1.87 + i * 0.25, -0.1, 0), V(-1.87 + i * 0.25, 0.92 + (i % 16 === 0 ? 0.18 : 0), 0), V(-2 + i * 0.25, 0.92 + (i % 16 === 0 ? 0.18 : 0), 0), 'white', o);
  for (let i = 0; i < 16; i++) B.quad(V(-1.87 + i * 0.25, -0.1, 0), V(-2 + i * 0.25, -0.1, 0), V(-2 + i * 0.25, 0.92, 0), V(-1.87 + i * 0.25, 0.92, 0), 'white', o);
  for (const y of [0.2, 0.68]) B.box(-2, y, -0.05, 2, y + 0.09, -0.012, 'white', o, { bottom: true, cw: 2 });
  return prefab(B);
}

// stepped concrete church, after Icelandic basalt columns
function icelandChurch(T) {
  const B = new Build(T), stone = col('#cfd0cd'), shade = col('#b6b8b6');
  B.box(-17, -5, -20, 17, 0.1, 5, 'rubble', col('#8d8880'));
  B.box(-3.6, 0, -3.6, 3.6, 34, 3.6, 'white', stone, { top: false });
  B.box(-2.9, 34, -2.9, 2.9, 39, 2.9, 'white', shade, { top: false });
  B.pyramid(0, 39, 0, 6.4, 6.4, 9, 'slate', col('#b9c0c6'));
  for (let i = 1; i <= 9; i++) {
    const h = 4 + 27 * (1 - i / 10) ** 1.5, depth = 3.2 - i * 0.12;
    for (const s of [-1, 1]) {
      const x = s * (3.2 + i * 1.28);
      B.box(x - 0.64, 0, -depth, x + 0.64, h, depth - (i % 2) * 0.35, 'white', i % 2 ? shade : stone, { cw: 1.5 });
      B.pyramid(x, h, 0, 1.28, 2 * depth - (i % 2) * 0.35, 1.1, 'white', shade);
    }
  }
  const f = B.face(V(-3.6, 0, 3.62), V(1, 0, 0));
  B.rect(f, 2.2, 0, 5, 5.4, 'door', {});
  B.rect(f, 2.6, 7, 4.6, 17, 'winChurch', { cell: B.nextCell() }, 0.02);
  for (const x of [1.4, 3, 4.6]) B.rect(f, x, 24, x + 1, 30, 'winChurch', { cell: B.nextCell() }, 0.02);
  B.rect(B.face(V(-2.9, 0, 2.92), V(1, 0, 0)), 1.6, 34.5, 4.2, 37.1, 'clock', {});
  B.box(-7, 0, -18, 7, 10, -3.6, 'white', stone, { top: false });
  B.roof('z', 0, 10, -10.8, 14, 14.4, 6, 0.3, 'slate', col('#aeb6bd'), 'white', stone);
  return prefab(B);
}

function turfHouse(T, v) {
  // A row of gabled timber fronts with walls of stone and cut turf a metre thick between them,
  // humped grass roofs that run back into the ground, and earth banked up round sides and back.
  const B = new Build(T), units = [3, 2][v], uw = 3.7, wt = 0.95, d = 7, wh = 2.15, rise = 1.75, z = d / 2;
  const total = units * uw + (units + 1) * wt, left = -total / 2;
  const soil = col('#93795a'), stone = col('#8d877c'), white = col('#e6e1d4');
  // (grass the colour of the moor, never a lawn: straw on the crowns, olive on the flanks)
  const sward = col('#c9b486'), flank = col('#a9a472'), brow = col('#bfae7c');
  B.box(left + 0.1, -5, -z, -left - 0.1, 0.12, z - 0.1, 'rubble', stone);
  const hump = (cx, half, y0, h, u) => V(cx + (u * 2 - 1) * half, y0 + h * (1 - Math.pow(Math.abs(u * 2 - 1), 1.7)), 0);
  const at = (p, zz) => V(p.x, p.y, zz);
  // a rounded turf roof running from front to back: sods on top, a lip of soil at the front edge
  const sod = (cx, half, y0, h, zf, zb, tint) => {
    const n = 6;
    for (let i = 0; i < n; i++) {
      const p = hump(cx, half, y0, h, i / n), q = hump(cx, half, y0, h, (i + 1) / n);
      B.sheet(at(p, zf), at(q, zf), at(q, zb), at(p, zb), 'turf', tint, 1.6);
      B.quad(V(p.x, p.y - 0.24, zf), V(q.x, q.y - 0.24, zf), at(q, zf), at(p, zf), 'turf', soil);
      B.quad(V(q.x, q.y - 0.24, zb), V(p.x, p.y - 0.24, zb), at(p, zb), at(q, zb), 'turf', soil);
    }
  };
  // the walls between and outside the fronts: a stone footing, then courses of turf
  for (let i = 0; i <= units; i++) {
    const x0 = left + i * (uw + wt), cx = x0 + wt / 2;
    B.box(x0 - 0.06, 0, -z, x0 + wt + 0.06, 0.8, z + 0.3, 'rubble', stone, { cw: 1.2, ch: 1.2 });
    for (let c = 0; c < 4; c++) {
      const y = 0.8 + c * 0.34, inset = c * 0.03;
      B.box(x0 + inset, y, -z, x0 + wt - inset, y + 0.34, z + 0.24 - inset + (c % 2 ? 0 : 0.04), 'turf', c % 2 ? soil : col('#7d6a4c'), { top: c === 3, back: false });
    }
    sod(cx, wt / 2 + 0.12, 2.12, 0.4, z + 0.3, -z, brow);
  }
  for (let i = 0; i < units; i++) {
    const x0 = left + wt + i * (uw + wt), cx = x0 + uw / 2, door = i === Math.floor(units / 2);
    const front = col(v === 1 ? '#d9d4c6' : i % 2 ? '#4a3a30' : '#8b4a32', WALL);
    const f = B.face(V(x0, 0, z), V(1, 0, 0));
    B.wall(f, 0, 0.1, uw, wh, 'siding', front);
    if (door) {
      B.rect(f, uw / 2 - 0.68, 0.1, uw / 2 + 0.68, 2.2, 'white', white, 0.02);
      B.rect(f, uw / 2 - 0.55, 0.1, uw / 2 + 0.55, 2.08, 'door', {}, 0.04);
    } else {
      B.rect(f, uw / 2 - 0.72, 0.68, uw / 2 + 0.72, 1.86, 'white', white, 0.02);
      B.rect(f, uw / 2 - 0.6, 0.8, uw / 2 + 0.6, 1.74, 'winCorr', { cell: B.nextCell() }, 0.04);
    }
    // the boarded gable, its bargeboards and the little loft window
    const top = wh + rise - 0.2, l = V(x0, wh, z), r = V(x0 + uw, wh, z), a = V(cx, top, z);
    B.tri(l, r, a, 'siding', col(v === 1 ? '#d9d4c6' : i % 2 ? '#4a3a30' : '#8b4a32'));
    B.rect(f, uw / 2 - 0.36, wh + 0.2, uw / 2 + 0.36, wh + 0.86, 'white', white, 0.02);
    B.rect(f, uw / 2 - 0.28, wh + 0.28, uw / 2 + 0.28, wh + 0.78, 'winCorr', { cell: B.nextCell() }, 0.035);
    for (const [p, q] of [[l, a], [a, r]]) B.quad(V(p.x, p.y - 0.02, z + 0.07), V(q.x, q.y - 0.02, z + 0.07), V(q.x, q.y + 0.17, z + 0.07), V(p.x, p.y + 0.17, z + 0.07), 'white', white);
    // the roof, steep sides under a softened ridge
    const half = uw / 2 + 0.42;
    const edge = [[-half, wh - 0.05], [-half * 0.55, wh + rise * 0.6], [-half * 0.18, top + 0.22], [0, top + 0.3], [half * 0.18, top + 0.22], [half * 0.55, wh + rise * 0.6], [half, wh - 0.05]];
    for (let j = 0; j < edge.length - 1; j++) {
      const [px, py] = edge[j], [qx, qy] = edge[j + 1];
      B.sheet(V(cx + px, py, z + 0.22), V(cx + qx, qy, z + 0.22), V(cx + qx, qy, -z), V(cx + px, py, -z), 'turf', j === 0 || j === edge.length - 2 ? flank : sward, 1.6);
      B.quad(V(cx + px, py - 0.18, z + 0.22), V(cx + qx, qy - 0.18, z + 0.22), V(cx + qx, qy, z + 0.22), V(cx + px, py, z + 0.22), 'turf', soil);
      B.tri(V(cx, wh, -z), V(cx + px, py, -z), V(cx + qx, qy, -z), 'turf', flank);
    }
    if (i === 0) B.box(cx - 0.18, top - 0.1, -0.9, cx + 0.18, top + 0.85, -0.55, 'timber', col('#6a5846'));
  }
  // earth banked up round the back and both sides until the house is half a mound
  const zb = -z - 2.6, yb = wh + 0.3;
  B.sheet(V(left, yb, -z), V(-left, yb, -z), V(-left + 0.8, -0.3, zb), V(left - 0.8, -0.3, zb), 'turf', flank, 1.8);
  for (const s of [-1, 1]) {
    const x = s * total / 2, out = x + s * 1.9;
    const a = V(x, yb, z - 0.1), b = V(x, yb, -z), c = V(out, -0.3, -z), e = V(out, -0.3, z - 0.5);
    if (s > 0) B.sheet(e, c, b, a, 'turf', flank, 1.8); else B.sheet(c, e, a, b, 'turf', flank, 1.8);
    const k = V(s * (total / 2 + 0.8), -0.3, zb);
    if (s > 0) { B.tri(V(x, -0.3, z - 0.1), e, a, 'turf', soil); B.tri(b, c, k, 'turf', flank); }
    else { B.tri(e, V(x, -0.3, z - 0.1), a, 'turf', soil); B.tri(c, b, k, 'turf', flank); }
  }
  // flagstones along the fronts
  B.box(left + 0.4, -0.2, z + 0.1, -left - 0.4, 0.16, z + 1.1, 'rubble', col('#9a958a'), { back: false, cw: 1.5 });
  return prefab(B);
}

function waterTank(T) {
  const B = new Build(T), steel = col('#3b3d42');
  for (const x of [-1.3, 1.3]) for (const z of [-1.3, 1.3]) B.box(x - 0.09, 0, z - 0.09, x + 0.09, 2.4, z + 0.09, 'white', steel);
  B.box(-1.6, 2.3, -1.6, 1.6, 2.5, 1.6, 'white', steel, { bottom: true });
  B.cyl(0, 2.5, 0, 1.75, 1.68, 3, 14, 'timber', col('#d8c0a0'), false);
  for (const y of [2.8, 3.8, 4.8]) B.cyl(0, y, 0, 1.8, 1.8, 0.09, 14, 'white', steel, false);
  B.cyl(0, 5.5, 0, 2, 0, 1.3, 14, 'shingle', col('#a89a90'), false);
  return prefab(B);
}

function antenna(T) {
  const B = new Build(T), steel = col('#8b8f96');
  B.cyl(0, 0, 0, 0.22, 0.05, 11, 6, 'white', steel);
  for (const [y, half] of [[3, 0.9], [5.5, 0.65], [8, 0.4]]) B.box(-half, y, -0.04, half, y + 0.08, 0.04, 'white', steel);
  B.box(-0.14, 11, -0.14, 0.14, 11.3, 0.14, 'light', { color: C('#ff2a1a'), cell: -1 });
  return prefab(B);
}

function column(T) {
  const B = new Build(T), green = col('#1f3d30');
  B.cyl(0, 0, 0, 0.75, 0.75, 0.35, 12, 'white', green);
  for (let i = 0; i < 6; i++) {
    const at = (j, y) => V(Math.cos((j / 6) * Math.PI * 2) * 0.66, y, -Math.sin((j / 6) * Math.PI * 2) * 0.66);
    B.quad(at(i, 0.35), at(i + 1, 0.35), at(i + 1, 2.9), at(i, 2.9), 'white', green);
  }
  B.cyl(0, 2.9, 0, 0.85, 0.8, 0.25, 12, 'white', green);
  B.cyl(0, 3.15, 0, 0.8, 0.1, 0.65, 12, 'slate', col('#6f9a7a'));
  return prefab(B);
}

// a newsstand: green cast iron, a zinc cap with a scalloped edge, papers on every side
function kiosk(T) {
  const B = new Build(T), D = B.detail, green = col('#24493a'), dark = col('#183127');
  B.cyl(0, 0, 0, 1.15, 1.15, 2.55, 8, 'white', green, false);
  B.cyl(0, 2.55, 0, 1.5, 1.5, 0.18, 8, 'white', dark);
  B.cyl(0, 2.73, 0, 1.45, 0.5, 0.75, 8, 'slate', col('#7fa08e'), false);
  B.cyl(0, 3.48, 0, 0.5, 0.05, 0.55, 8, 'white', dark, false);
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) / 8) * Math.PI * 2, out = 1.075, nx = Math.cos(a), nz = -Math.sin(a);
    const f = B.face(V(nx * out - nz * -0.36, 0, nz * out + nx * -0.36), V(nz, 0, -nx));
    B.rect(f, 0, 0.95, 0.72, 2.3, 'glow', {}, 0.012);
    for (let row = 0; row < 3; row++) {
      for (let k = 0; k < 3; k++) D.rect(f, 0.03 + k * 0.235, 1.0 + row * 0.42, 0.23 + k * 0.235, 1.34 + row * 0.42, 'white', col(pick(['#c33a2f', '#2b5fa8', '#e3b23c', '#e9e6dc', '#3f7a4a', '#8a3f7a'], noise1(i * 7 + row * 3 + k))), 0.025);
    }
    D.slab(f, -0.02, 0.88, 0.74, 0.95, 0, 0.14, 'white', dark);
  }
  return prefab(B);
}

// the mouth of a metro station: a stairwell railed in green, two lamp posts and the word between them
function metro(T) {
  const B = new Build(T), D = B.detail, green = col('#2c5a45');
  B.quad(V(-1.1, 0.04, 1.7), V(1.1, 0.04, 1.7), V(1.1, 0.04, -1.7), V(-1.1, 0.04, -1.7), 'white', col('#0b0b0c'));
  for (let i = 0; i < 6; i++) B.quad(V(-1.05, 0.05 + i * 0.001, 1.6 - i * 0.34), V(1.05, 0.05 + i * 0.001, 1.6 - i * 0.34), V(1.05, 0.05 + i * 0.001, 1.46 - i * 0.34), V(-1.05, 0.05 + i * 0.001, 1.46 - i * 0.34), 'concrete', col(['#9a968c', '#7b786f', '#5f5c55', '#46443f', '#302e2b', '#201f1d'][i]));
  for (const [x0, z0, x1, z1] of [[-1.2, -1.8, 1.2, -1.66], [-1.2, -1.8, -1.06, 1.8], [1.06, -1.8, 1.2, 1.8]]) B.box(x0, 0, z0, x1, 0.32, z1, 'concrete', col('#b7b2a6'), { cw: 2 });
  D.screen(V(-1.13, 0.3, 1.8), V(-1.13, 0.3, -1.73), 0.85, 'railIron', col('#3a7a5c'), 1.2);
  D.screen(V(-1.13, 0.3, -1.73), V(1.13, 0.3, -1.73), 0.85, 'railIron', col('#3a7a5c'), 1.2);
  D.screen(V(1.13, 0.3, -1.73), V(1.13, 0.3, 1.8), 0.85, 'railIron', col('#3a7a5c'), 1.2);
  for (const x of [-1.13, 1.13]) {
    B.cyl(x, 0, 1.8, 0.09, 0.055, 3.1, 7, 'white', green, false);
    B.cyl(x, 3.05, 1.8, 0.07, 0.17, 0.22, 8, 'white', green, false);
    B.cyl(x, 3.27, 1.8, 0.17, 0.05, 0.26, 8, 'light', { color: C('#ff9a3c'), cell: -1 });
  }
  const f = B.face(V(-1.1, 0, 1.8), V(1, 0, 0));
  B.rect(f, 0, 2.5, 2.2, 2.95, 'word3', {}, 0.02);
  B.rect(B.face(V(1.1, 0, 1.8), V(-1, 0, 0)), 0, 2.5, 2.2, 2.95, 'word3', {}, 0.02);
  D.box(-1.13, 2.95, 1.76, 1.13, 3.03, 1.84, 'white', green, { cw: 3 });
  return prefab(B);
}

// a Wallace fountain: dark green iron, four figures holding up a little dome
function wallace(T) {
  const B = new Build(T), green = col('#23503c');
  B.cyl(0, 0, 0, 0.46, 0.42, 0.22, 8, 'white', green);
  B.cyl(0, 0.22, 0, 0.3, 0.26, 0.75, 8, 'white', green);
  B.cyl(0, 0.97, 0, 0.42, 0.42, 0.1, 12, 'white', green);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.78, x = Math.cos(a) * 0.27, z = Math.sin(a) * 0.27;
    B.cyl(x, 1.07, z, 0.085, 0.055, 0.45, 6, 'white', green, false);
    B.cyl(x, 1.52, z, 0.055, 0.075, 0.3, 6, 'white', green, false);
    B.cyl(x, 1.82, z, 0.07, 0.07, 0.13, 6, 'white', green);
  }
  B.cyl(0, 1.95, 0, 0.45, 0.45, 0.12, 12, 'white', green);
  B.cyl(0, 2.07, 0, 0.4, 0.26, 0.24, 12, 'white', green, false);
  B.cyl(0, 2.31, 0, 0.26, 0.04, 0.22, 12, 'white', green, false);
  B.cyl(0, 2.53, 0, 0.04, 0.01, 0.2, 5, 'white', green, false);
  return prefab(B);
}

// the stair down to a New York subway: a steel rail round the hole, two green lamps and its name
function subway(T) {
  const B = new Build(T), D = B.detail, green = col('#1f4a37');
  B.quad(V(-1.2, 0.04, 2.2), V(1.2, 0.04, 2.2), V(1.2, 0.04, -2.2), V(-1.2, 0.04, -2.2), 'white', col('#0b0b0c'));
  for (let i = 0; i < 7; i++) B.quad(V(-1.15, 0.05 + i * 0.001, 2.1 - i * 0.36), V(1.15, 0.05 + i * 0.001, 2.1 - i * 0.36), V(1.15, 0.05 + i * 0.001, 1.95 - i * 0.36), V(-1.15, 0.05 + i * 0.001, 1.95 - i * 0.36), 'concrete', col(['#a5a198', '#86837b', '#6a675f', '#504e48', '#3a3834', '#292725', '#1a1918'][i]));
  for (const [x0, z0, x1, z1] of [[-1.3, -2.3, 1.3, -2.16], [-1.3, -2.3, -1.16, 2.3], [1.16, -2.3, 1.3, 2.3]]) B.box(x0, 0, z0, x1, 0.14, z1, 'concrete', col('#8f8b83'), { cw: 2 });
  for (const [a, b] of [[V(-1.23, 0.14, 2.3), V(-1.23, 0.14, -2.23)], [V(-1.23, 0.14, -2.23), V(1.23, 0.14, -2.23)], [V(1.23, 0.14, -2.23), V(1.23, 0.14, 2.3)]]) D.screen(a, b, 0.95, 'railIron', green, 1.2);
  for (const x of [-1.23, 1.23]) {
    B.cyl(x, 0, 2.3, 0.07, 0.06, 2.5, 7, 'white', green, false);
    B.cyl(x, 2.5, 2.3, 0.08, 0.2, 0.18, 10, 'white', green, false);
    B.cyl(x, 2.68, 2.3, 0.2, 0.19, 0.2, 10, 'light', { color: C('#9dffc0'), cell: -1 });
    B.cyl(x, 2.88, 2.3, 0.19, 0.04, 0.14, 10, 'white', col('#e8ece8'));
  }
  D.box(-1.23, 2.02, 2.28, 1.23, 2.08, 2.32, 'white', green, { cw: 3 });
  const f = B.face(V(-1.05, 0, 2.3), V(1, 0, 0)), b = B.face(V(1.05, 0, 2.28), V(-1, 0, 0));
  B.rect(f, 0, 1.62, 2.1, 2.02, 'word4', {}, 0.01);
  B.rect(b, 0, 1.62, 2.1, 2.02, 'word4', {}, 0.01);
  return prefab(B);
}

// a street-food cart: stainless box on two wheels, a counter, a striped umbrella
function cart(T) {
  const B = new Build(T), D = B.detail, steel = col('#c4c9cd'), dark = col('#2a2c30');
  B.box(-1.05, 0.45, -0.55, 1.05, 1.15, 0.55, 'white', steel, { bottom: true, cw: 3 });
  B.box(-1.15, 1.15, -0.65, 1.15, 1.22, 0.65, 'white', col('#9aa0a5'), { bottom: true, cw: 3 });
  for (const x of [-0.7, 0.7]) for (const z of [-0.6, 0.56]) B.cyl(x, 0.1, z, 0.04, 0.04, 0.4, 6, 'white', dark, false);
  for (const z of [-0.62, 0.62]) for (const x of [-0.7, 0.7]) {
    const at = (i) => V(x + Math.cos((i / 12) * 6.283) * 0.27, 0.27 + Math.sin((i / 12) * 6.283) * 0.27, z);
    for (let i = 0; i < 12; i++) { D.tri(V(x, 0.27, z), at(i), at(i + 1), 'white', dark); D.tri(V(x, 0.27, z), at(i + 1), at(i), 'white', dark); }
  }
  // glass case, urns, cups, a menu board
  B.box(-0.9, 1.22, -0.35, -0.05, 1.62, 0.25, 'glow', {}, { cw: 3 });
  for (const x of [0.25, 0.6]) B.cyl(x, 1.22, -0.1, 0.14, 0.14, 0.36, 9, 'white', steel);
  for (let i = 0; i < 5; i++) D.cyl(0.85, 1.22 + i * 0.035, 0.3, 0.05, 0.06, 0.05, 7, 'white', col('#eee9dd'));
  D.box(-0.85, 0.6, 0.56, 0.15, 1.02, 0.58, 'white', col('#1d2a24'), { cw: 2 });
  for (let i = 0; i < 4; i++) D.box(-0.75, 0.68 + i * 0.08, 0.58, -0.75 + 0.55 + (i % 2) * 0.2, 0.7 + i * 0.08, 0.585, 'white', col('#e8e4d0'), { cw: 2 });
  D.box(0.35, 0.62, 0.56, 0.95, 1.0, 0.575, 'white', col('#c9382c'), { cw: 2 });
  B.cyl(0.1, 1.22, -0.45, 0.03, 0.03, 1.3, 6, 'white', steel, false);
  for (let k = 0; k < 10; k++) {
    const at = (j, r, y) => V(0.1 + Math.cos((j / 10) * 6.283) * r, y, -0.45 - Math.sin((j / 10) * 6.283) * r);
    const o = { color: C(k % 2 ? '#e0a92c' : '#2f62a0') };
    B.tri(at(k, 1.3, 2.3), at(k + 1, 1.3, 2.3), V(0.1, 2.72, -0.45), 'awning', o);
    B.tri(at(k + 1, 1.3, 2.3), at(k, 1.3, 2.3), V(0.1, 2.7, -0.45), 'awning', o);
  }
  return prefab(B);
}

// the bell tower of a hill village: ochre render, open arches under a tiled cap
function campanile(T) {
  const B = new Build(T), D = B.detail, wall = col('#e2c088'), stone = col('#d9cdb4');
  B.box(-2.1, -6, -2.1, 2.1, 0.5, 2.1, 'rubble', col('#b9ab92'));
  B.box(-1.9, 0.5, -1.9, 1.9, 12.5, 1.9, 'plaster', wall, { top: false, cw: 2, ch: 3 });
  for (const y of [8.6, 12.5]) B.box(-2.15, y, -2.15, 2.15, y + 0.3, 2.15, 'white', stone, { bottom: true, cw: 3 });
  // belfry: corner piers and round-headed openings
  for (const x of [-1.9, 1.1]) for (const z of [-1.9, 1.1]) B.box(x, 12.8, z, x + 0.8, 16.2, z + 0.8, 'plaster', wall, { top: false, cw: 1, ch: 2 });
  for (const f of [B.face(V(-1.1, 0, 1.9), V(1, 0, 0)), B.face(V(1.9, 0, 1.1), V(0, 0, -1)), B.face(V(1.1, 0, -1.9), V(-1, 0, 0)), B.face(V(-1.9, 0, -1.1), V(0, 0, 1))]) {
    for (let i = 0; i < 6; i++) {
      const a0 = Math.PI - (i / 6) * Math.PI, a1 = Math.PI - ((i + 1) / 6) * Math.PI;
      const p = (a) => [1.1 + Math.cos(a) * 1.1, 14.6 + Math.sin(a) * 1.1];
      const [x0, y0] = p(a0), [x1, y1] = p(a1);
      B.quad(f.at(x0, y0, -0.02), f.at(x1, y1, -0.02), f.at(x1, 16.2, -0.02), f.at(x0, 16.2, -0.02), 'plaster', wall);
    }
    D.slab(f, -0.05, 12.8, 2.25, 13.5, -0.12, 0, 'white', stone);
  }
  B.cyl(0, 13.3, 0, 0.55, 0.3, 1.0, 10, 'white', col('#6a5a34'), false);
  D.box(-1.2, 14.35, -0.07, 1.2, 14.5, 0.07, 'timber', col('#4a3424'));
  B.box(-2.2, 16.2, -2.2, 2.2, 16.55, 2.2, 'white', stone, { bottom: true, cw: 3 });
  B.pyramid(0, 16.55, 0, 4.2, 4.2, 2.5, 'terracotta');
  D.box(-0.05, 18.9, -0.05, 0.05, 20.2, 0.05, 'white', col('#3a3c40'));
  D.box(-0.3, 19.7, -0.04, 0.3, 19.78, 0.04, 'white', col('#3a3c40'));
  const f = B.face(V(-1.9, 0, 1.9), V(1, 0, 0));
  B.rect(f, 1.3, 9.6, 2.5, 10.8, 'clock', {}, 0.04);
  B.rect(f, 1.3, 0.5, 2.5, 2.8, 'door', {}, 0.04);
  B.rect(f, 1.6, 4.5, 2.2, 6, 'winChurch', { cell: B.nextCell() }, 0.04);
  return prefab(B);
}

// an "umi no ie", the summer houses on a Japanese beach: a raised deck open to the sea under a
// flat roof spread with reed blinds, a counter, a paper lantern or two, surfboards in their rack
function beachHouse(T) {
  const B = new Build(T), D = B.detail, wood = col('#f0d6ac'), dark = col('#c8a57c'), reed = col('#fff0bc');
  const w = 8, d = 5, x = w / 2, z = d / 2, deck = 0.9, H = 3.5;
  for (const px of [-x, -x / 3, x / 3, x]) {
    for (const pz of [-z, z]) B.box(px - 0.08, -3, pz - 0.08, px + 0.08, H, pz + 0.08, 'timber', dark, { cw: 1, ch: 2 });
  }
  B.box(-x - 0.2, deck - 0.15, -z - 0.2, x + 0.2, deck, z + 0.9, 'timber', wood, { bottom: true, cw: 2 });
  // back wall of boards, half-height ends
  B.box(-x, deck, -z, x, H - 0.3, -z + 0.12, 'siding', col('#d8c6a4'), { cw: 2 });
  for (const px of [-x, x - 0.1]) B.box(px, deck, -z, px + 0.1, deck + 1.05, z - 1, 'timber', wood, { cw: 2 });
  B.box(-x, deck, -z + 0.6, -x + 2.6, deck + 1.05, -z + 1.1, 'timber', dark, { cw: 2 });
  // the roof of reeds and the blue awning across the front
  B.box(-x - 0.5, H, -z - 0.4, x + 0.5, H + 0.14, z + 0.9, 'shingle', reed, { bottom: true, cw: 2 });
  awning(B, -x - 0.3, x + 0.3, H - 0.65, z + 0.9, 0.55, C('#2b5b92'));
  for (let i = 0; i < 4; i++) B.detail.cyl(-x + 1 + i * 2, H - 1.05, z + 0.85, 0.17, 0.17, 0.36, 9, 'light', { color: C(i % 2 ? '#ff6a4a' : '#ffe0b0'), cell: -1 });
  for (const px of [-1.4, 1.2, 3]) {
    D.box(px - 0.45, deck, 0.4, px + 0.45, deck + 0.38, 1.3, 'timber', col('#8a6a48'), { cw: 1 });
    for (const dx of [-0.75, 0.75]) D.box(px + dx - 0.18, deck, 0.7, px + dx + 0.18, deck + 0.14, 1.05, 'white', col('#c9403a'), { cw: 1 });
  }
  for (let i = 0; i < 6; i++) B.box(-0.9, 0.05 + i * 0.14, z + 0.9 + (5 - i) * 0.22, 0.9, 0.19 + i * 0.14, z + 1.12 + (5 - i) * 0.22, 'timber', wood, { cw: 2 });
  // surfboards standing in a rack beside the house
  const boards = ['#f2efe6', '#2f9ab0', '#e9b23c', '#d8503c', '#f2efe6', '#3d6a52'];
  boards.forEach((hex, i) => {
    const bx = x + 0.8 + i * 0.42, lean = 0.35;
    const at = (u, y) => V(bx + u, y, z - 0.6 - (y / 2.3) * lean);
    const outline = [[-0.04, 0], [-0.17, 0.35], [-0.18, 1.3], [-0.11, 1.95], [0, 2.3], [0.11, 1.95], [0.18, 1.3], [0.17, 0.35], [0.04, 0]];
    for (let k = 1; k < outline.length - 1; k++) {
      B.tri(at(...outline[0]), at(...outline[k + 1]), at(...outline[k]), 'white', col(hex));
      D.tri(at(...outline[0]), at(...outline[k]), at(...outline[k + 1]), 'white', col(hex));
    }
  });
  for (const y of [0.5, 1.5]) B.box(x + 0.4, y, z - 0.9, x + 3.3, y + 0.07, z - 0.83, 'timber', dark, { cw: 3 });
  for (const px of [x + 0.45, x + 3.25]) B.box(px - 0.05, -2, z - 0.95, px + 0.05, 1.6, z - 0.85, 'timber', dark, { cw: 1, ch: 2 });
  return prefab(B);
}

// the orange and white chimney New York stands over a leaking steam main
function steamStack(T) {
  const B = new Build(T);
  for (let i = 0; i < 5; i++) B.cyl(0, i * 0.4, 0, 0.3 - i * 0.012, 0.3 - (i + 1) * 0.012, 0.4, 10, 'white', col(i % 2 ? '#f2efe6' : '#e2651c'), false);
  B.cyl(0, 0, 0, 0.46, 0.42, 0.12, 10, 'white', col('#2a2c30'));
  return prefab(B);
}

// the frost fans that stand over Japanese tea fields, keeping the spring air stirring
function teaFan(T) {
  const B = new Build(T), grey = col('#c4c7c6'), dark = col('#8d9294');
  B.cyl(0, -0.5, 0, 0.13, 0.09, 6.9, 8, 'white', grey, false);
  B.box(-0.22, 6.3, -0.3, 0.22, 6.75, 0.35, 'white', dark, { bottom: true });
  const hub = V(0, 6.52, 0.42);
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2 + 0.5, ca = Math.cos(a), sa = Math.sin(a);
    const at = (r, w) => V(hub.x + ca * r - sa * w, hub.y + sa * r + ca * w, hub.z);
    B.quad(at(0.1, -0.06), at(0.95, -0.17), at(0.95, 0.12), at(0.1, 0.07), 'white', grey);
    B.quad(at(0.1, 0.07), at(0.95, 0.12), at(0.95, -0.17), at(0.1, -0.06), 'white', grey);
  }
  return prefab(B);
}

function lighthouse(T) {
  const B = new Build(T), white = col('#efe9dc'), stone = col('#b9ae98'), iron = col('#3b403f');
  B.cyl(0, 0, 0, 2.9, 2.7, 2.2, 16, 'rubble', stone, false);
  B.cyl(0, 2.2, 0, 2.95, 2.95, 0.25, 16, 'white', col('#d8d0bd'));
  let y = 2.45, r = 2.25;
  for (let i = 0; i < 5; i++) {
    B.cyl(0, y, 0, r, r - 0.14, 2.8, 16, 'white', white, false);
    y += 2.8; r -= 0.14;
  }
  B.cyl(0, y, 0, 2.15, 2.15, 0.35, 16, 'white', col('#cfc6b2'));
  B.cyl(0, y + 0.35, 0, 1.2, 1.2, 0.35, 12, 'white', iron, false);
  B.cyl(0, y + 0.7, 0, 1.15, 1.15, 1.5, 12, 'light', { color: C('#fff1b8'), cell: -1 }, false);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    B.box(Math.cos(a) * 1.18 - 0.04, y + 0.7, Math.sin(a) * 1.18 - 0.04, Math.cos(a) * 1.18 + 0.04, y + 2.2, Math.sin(a) * 1.18 + 0.04, 'white', iron);
    B.cyl(Math.cos(a) * 2, y + 0.35, Math.sin(a) * 2, 0.035, 0.035, 0.95, 5, 'white', iron, false);
  }
  B.cyl(0, y + 1.3, 0, 2.04, 2.04, 0.07, 20, 'white', iron, false);
  B.cyl(0, y + 2.2, 0, 1.55, 0.1, 1.25, 16, 'terracotta', col('#e8b0a0'), false);
  B.cyl(0, y + 3.45, 0, 0.12, 0.02, 0.8, 6, 'white', iron);
  for (let i = 0; i < 3; i++) B.rect(B.face(V(-0.3, 0, 2.3 - i * 0.29), V(1, 0, 0)), 0, 4 + i * 3.9, 0.6, 5.1 + i * 3.9, 'winChurch', { cell: B.nextCell() }, 0);
  B.rect(B.face(V(-0.7, 0, 2.94), V(1, 0, 0)), 0, 0, 1.4, 2, 'door', {});
  // the keeper's house at the foot
  B.box(-7.4, -1, -2.2, -2.4, 3, 2.2, 'plaster', white, { top: false });
  const f = B.face(V(-7.4, 0, 2.2), V(1, 0, 0));
  for (const x of [0.5, 3.2]) B.rect(f, x, 0.9, x + 1, 2.3, 'winMed', { tint: 1, cell: B.nextCell() }, 0.03);
  B.roof('x', -4.9, 3, 0, 5, 4.4, 1.2, 0.3, 'terracotta', {}, 'plaster', white);
  return prefab(B);
}

// The lifeguard towers of Miami Beach: small huts on stilts above the sand, painted like sweets,
// every one a different shape, with a ramp up and a flag flying. Front (+z) looks out to sea.
function lifeguard(T, v) {
  const B = new Build(T), D = B.detail;
  const [body, trim, roof] = [['#f2a7b8', '#3fb6b0', '#f7f1e4'], ['#8fd3d0', '#f0c53c', '#e8603c'], ['#f6d35b', '#7a5ba8', '#f7f1e4']][v];
  const paint = (hex) => col(hex);
  const post = col('#d9d3c4'), deck = 2.1;
  for (const x of [-1.5, 1.5]) {
    for (const z of [-1.3, 1.3]) B.box(x - 0.09, -3, z - 0.09, x + 0.09, deck, z + 0.09, 'timber', post, { cw: 1.5, ch: 2 });
    D.quad(V(x, 0.2, -1.3), V(x, 0.34, -1.3), V(x, deck - 0.2, 1.3), V(x, deck - 0.34, 1.3), 'timber', post);
    D.quad(V(x, deck - 0.34, 1.3), V(x, deck - 0.2, 1.3), V(x, 0.34, -1.3), V(x, 0.2, -1.3), 'timber', post);
  }
  B.box(-2, deck, -1.8, 2, deck + 0.16, 1.9, 'timber', paint(trim), { bottom: true, cw: 2 });
  // the cabin, boards painted in two colours, with a wide shutter propped open towards the water
  const top = deck + 2.35;
  B.box(-1.35, deck + 0.16, -1.25, 1.35, top, 0.75, 'siding', paint(body), { top: false, cw: 1.4 });
  for (const y of [deck + 0.55, deck + 1.75]) B.box(-1.37, y, -1.27, 1.37, y + 0.14, 0.77, 'white', paint(trim), { top: false, cw: 1.4 });
  const f = B.face(V(-1.35, 0, 0.75), V(1, 0, 0));
  B.rect(f, 0.3, deck + 0.8, 2.4, deck + 1.7, 'winCorr', { cell: B.nextCell() }, 0.04);
  B.quad(V(-1.1, deck + 1.82, 0.78), V(1.1, deck + 1.82, 0.78), V(1.1, deck + 2.05, 1.55), V(-1.1, deck + 2.05, 1.55), 'white', paint(trim));
  B.quad(V(-1.1, deck + 2.05, 1.55), V(1.1, deck + 2.05, 1.55), V(1.1, deck + 1.82, 0.78), V(-1.1, deck + 1.82, 0.78), 'white', paint(body));
  B.rect(B.face(V(1.35, 0, 0.75), V(0, 0, -1)), 0.5, deck + 0.16, 1.4, deck + 1.95, 'door', {}, 0.03);
  B.rect(B.face(V(-1.35, 0, -1.25), V(0, 0, 1)), 0.55, deck + 0.9, 1.45, deck + 1.6, 'winCorr', { cell: B.nextCell() }, 0.03);
  if (v === 0) { // a shallow arched roof
    const n = 6, at = (i, z) => V(-1.75 + (3.5 * i) / n, top + Math.sin((i / n) * Math.PI) * 0.7, z);
    for (let i = 0; i < n; i++) {
      B.quad(at(i, 1.35), at(i + 1, 1.35), at(i + 1, -1.55), at(i, -1.55), 'white', paint(i % 2 ? roof : trim));
      B.quad(at(i, -1.55), at(i + 1, -1.55), at(i + 1, 1.35), at(i, 1.35), 'white', paint(body));
      for (const [z, flip] of [[0.75, 0], [-1.25, 1]]) {
        const a = V(at(i, z).x * 0.77, top, z), b = V(at(i + 1, z).x * 0.77, top, z), c = V(b.x, at(i + 1, z).y - 0.04, z), e = V(a.x, at(i, z).y - 0.04, z);
        if (flip) B.quad(b, a, e, c, 'white', paint(body)); else B.quad(a, b, c, e, 'white', paint(body));
      }
    }
  } else if (v === 1) { // a hipped hat with deep eaves
    B.box(-1.8, top, -1.7, 1.8, top + 0.14, 1.35, 'white', paint(roof), { bottom: true, cw: 2 });
    B.pyramid(0, top + 0.14, -0.18, 3.6, 3.05, 1.1, 'white', paint(roof));
    B.cyl(0, top + 1.2, -0.18, 0.1, 0.1, 0.25, 8, 'white', paint(trim));
  } else { // two tiers like a little pagoda
    B.box(-1.75, top, -1.65, 1.75, top + 0.12, 1.3, 'white', paint(roof), { bottom: true, cw: 2 });
    B.box(-0.85, top + 0.12, -0.9, 0.85, top + 0.75, 0.4, 'siding', paint(trim), { top: false });
    B.pyramid(0, top + 0.75, -0.25, 2.2, 1.9, 0.75, 'white', paint(body));
  }
  // rails round the deck and the ramp down to the sand behind
  for (const [a, b] of [[V(-2, deck + 0.16, 1.88), V(2, deck + 0.16, 1.88)], [V(-2, deck + 0.16, -1.78), V(-2, deck + 0.16, 1.88)], [V(2, deck + 0.16, 1.88), V(2, deck + 0.16, -1.78)]]) {
    const n = Math.max(2, Math.round(a.distanceTo(b) / 0.9));
    for (let i = 0; i <= n; i++) { const q = V().lerpVectors(a, b, i / n); B.box(q.x - 0.035, q.y, q.z - 0.035, q.x + 0.035, q.y + 0.95, q.z + 0.035, 'white', paint('#f4efe4')); }
    const q0 = V().lerpVectors(a, b, 0), q1 = V().lerpVectors(a, b, 1);
    for (const y of [0.5, 0.95]) B.box(Math.min(q0.x, q1.x) - 0.035, q0.y + y - 0.04, Math.min(q0.z, q1.z) - 0.035, Math.max(q0.x, q1.x) + 0.035, q0.y + y + 0.04, Math.max(q0.z, q1.z) + 0.035, 'white', paint('#f4efe4'), { cw: 5 });
  }
  for (const x of [-0.6, 0.6]) {
    B.quad(V(x - 0.05, deck, -1.8), V(x + 0.05, deck, -1.8), V(x + 0.05, 0.5, -5), V(x - 0.05, 0.5, -5), 'timber', post);
    B.quad(V(x - 0.05, deck + 0.95, -1.8), V(x + 0.05, deck + 0.95, -1.8), V(x + 0.05, 1.45, -5), V(x - 0.05, 1.45, -5), 'white', paint('#f4efe4'));
  }
  B.quad(V(-0.6, deck + 0.02, -1.8), V(0.6, deck + 0.02, -1.8), V(0.6, 0.52, -5), V(-0.6, 0.52, -5), 'timber', col('#b89a74'));
  B.box(-0.6, -2, -5.1, 0.6, 0.55, -4.9, 'timber', post);
  D.cyl(1.7, deck + 0.16, -1.5, 0.03, 0.02, 3.6, 5, 'white', paint('#d8d8d8'), false);
  D.quad(V(1.7, deck + 3.1, -1.5), V(2.5, deck + 3.2, -1.5), V(2.5, deck + 3.7, -1.5), V(1.7, deck + 3.75, -1.5), 'white', paint(v === 1 ? '#e2b81c' : '#d63b2a'));
  D.quad(V(2.5, deck + 3.2, -1.5), V(1.7, deck + 3.1, -1.5), V(1.7, deck + 3.75, -1.5), V(2.5, deck + 3.7, -1.5), 'white', paint(v === 1 ? '#e2b81c' : '#d63b2a'));
  return prefab(B);
}

function ledge(T) {
  const B = new Build(T);
  B.box(-0.5, 0, -0.5, 0.5, 1, 0.5, 'concrete', col('#bdb7aa'), { bottom: true, cw: 1, ch: 1 });
  return prefab(B);
}

/* ============================== glass towers ============================== */
// Facade art for one 11 x 13 m tile (style 4: the street level, 11 x 4.8 m).
// aux: green = roughness, blue = metalness.
function towerArt(style, tex) {
  const [c, g] = canvas(512), [e, eg] = canvas(512), [r, rg] = canvas(512);
  const rect = (ctx, s, x, y, w, h) => { ctx.fillStyle = s; ctx.fillRect(x, y, w, h); };
  const rand = rng(style + 200);
  rect(eg, '#000', 0, 0, 512, 512);
  rect(rg, 'rgb(0,215,0)', 0, 0, 512, 512);
  const glassAt = (x, y, w, h) => {
    const gr = g.createLinearGradient(x, y, x + w * 0.3, y + h);
    gr.addColorStop(0, '#8ea6ba'); gr.addColorStop(1, '#2b3a48');
    rect(g, gr, x, y, w, h);
    rect(rg, 'rgb(0,14,210)', x, y, w, h);
  };
  if (style === 4) { // street level: stone piers, shop windows, awnings and names
    rect(g, '#b4aa97', 0, 0, 512, 512);
    for (let i = 0; i < 4; i++) {
      const x = i * 128;
      glassAt(x + 12, 108, 104, 372);
      for (const [cx, w] of [[x + 12, 4], [x + 62, 5], [x + 112, 4]]) { rect(g, '#2c2a26', cx, 108, w, 372); rect(rg, 'rgb(0,110,150)', cx, 108, w, 372); }
      rect(g, '#2c2a26', x + 12, 190, 104, 6); rect(rg, 'rgb(0,110,150)', x + 12, 190, 104, 6);
      if (i % 2 === 0) { // awning
        const col2 = i ? '#284a6e' : '#8a2f2a';
        rect(g, col2, x + 6, 112, 116, 66); rect(rg, 'rgb(0,235,0)', x + 6, 112, 116, 66);
        for (let k = 6; k < 116; k += 29) rect(g, 'rgba(255,255,255,.22)', x + k, 112, 14, 66);
        rect(g, 'rgba(0,0,0,.35)', x + 6, 168, 116, 10);
      }
      rect(g, '#1d1f22', x + 10, 46, 108, 46); rect(eg, '#141210', x + 10, 46, 108, 46);
      rect(g, '#8f8575', x, 0, 10, 512); rect(rg, 'rgb(0,200,0)', x, 0, 10, 512);
    }
    rect(g, '#6f665a', 0, 480, 512, 32);
    rect(g, '#d6cdbb', 0, 0, 512, 22);
  } else if (style === 1) { // curtain wall
    glassAt(0, 0, 512, 512);
    for (let x = 0; x <= 512; x += 32) {
      const w = x % 128 === 0 ? 8 : 3;
      rect(g, '#222c36', x - w / 2, 0, w, 512); rect(rg, 'rgb(0,90,200)', x - w / 2, 0, w, 512);
    }
    for (let y = 0; y < 512; y += 128) { rect(g, '#2c3844', 0, y, 512, 22); rect(rg, 'rgb(0,100,160)', 0, y, 512, 22); rect(g, '#8796a4', 0, y + 22, 512, 3); }
  } else {
    const img = [tex.plaster.image, null, tex.concrete.image, tex.brick.image][style];
    for (let y = 0; y < 512; y += 256) for (let x = 0; x < 512; x += 256) g.drawImage(img, x, y, 256, 256);
    rect(g, ['rgba(214,196,160,.55)', '', 'rgba(200,198,194,.35)', 'rgba(120,60,40,.15)'][style], 0, 0, 512, 512);
    for (let j = 0; j < 4; j++) {
      const y = j * 128;
      if (style === 2) { // ribbon windows
        rect(g, '#2f343a', 0, y + 30, 512, 72); glassAt(0, y + 34, 512, 64);
        for (let x = 0; x <= 512; x += 32) { rect(g, '#353b42', x - 2, y + 30, 4, 72); rect(rg, 'rgb(0,100,150)', x - 2, y + 30, 4, 72); }
      } else {
        rect(g, 'rgba(255,250,235,.4)', 0, y + 4, 512, 8); rect(g, 'rgba(0,0,0,.25)', 0, y + 12, 512, 4);
        for (let x = 8; x < 512; x += 64) {
          rect(g, style === 3 ? '#e6e0d2' : '#4a4740', x + 6, y + 30, 36, 76);
          glassAt(x + 10, y + 34, 28, 68);
          rect(g, style === 3 ? '#e6e0d2' : '#5a564e', x + 10, y + 66, 28, 4); rect(rg, 'rgb(0,150,0)', x + 10, y + 66, 28, 4);
          rect(g, '#d8cfb8', x + 2, y + 106, 44, 7); rect(g, 'rgba(0,0,0,.3)', x + 2, y + 113, 44, 5);
        }
      }
    }
  }
  return { map: c, emissive: e, aux: r };
}

// A high-rise shaft of any size, with whole window bays on every face, floor ledges or
// fins standing proud of the glass and a parapet.
function towerShaft(T, style, w, h, d) {
  const B = new Build(T), D = B.detail;
  const floors = Math.max(1, Math.round(h / 3.25)), fh = h / floors;
  const faces = [
    [B.face(V(-w / 2, 0, d / 2), V(1, 0, 0)), w], [B.face(V(w / 2, 0, d / 2), V(0, 0, -1)), d],
    [B.face(V(w / 2, 0, -d / 2), V(-1, 0, 0)), w], [B.face(V(-w / 2, 0, -d / 2), V(0, 0, 1)), d],
  ];
  let n = 0;
  const trim = { color: C(style === 1 ? '#8c99a6' : style === 3 ? '#d8cdbb' : '#c6c3bb') };
  for (const [f, len] of faces) {
    const bays = Math.max(1, Math.round(len / 2.75)), bw = len / bays, cw = bw * 4, ch = fh * 4;
    for (let a = 0; a < bays; a += 4) {
      const fu = Math.min(4, bays - a) / 4;
      for (let j = 0; j < floors; j += 4) {
        const fv = Math.min(4, floors - j) / 4;
        const x0 = a * bw, x1 = x0 + fu * cw, y0 = j * fh, y1 = y0 + fv * ch;
        const win = { w: cw, h: ch, at: [[0, 0], [fu * cw, 0], [fu * cw, fv * ch], [0, fv * ch]] };
        B.rect(f, x0, y0, x1, y1, `tower${style}`, { tint: 1, cell: -(10 + (n++ % 2500)), win }, 0, [0, fu, 0, fv]);
      }
    }
    if (style === 1) { // vertical fins
      for (let i = 0; i <= bays; i++) D.slab(f, i * bw - 0.04, 0, i * bw + 0.04, h, -0.02, 0.16, 'white', trim);
    } else {
      for (let j = 1; j < floors; j++) D.slab(f, 0, j * fh - 0.11, len, j * fh + 0.05, -0.02, style === 2 ? 0.3 : 0.16, 'white', trim);
    }
    // corner piers and the parapet
    for (const x of [-0.06, len - 0.34]) B.slab(f, x, 0, x + 0.4, h, -0.1, 0.12, 'concrete', { color: trim.color, tint: 1 });
    B.slab(f, -0.1, h - 0.05, len + 0.1, h + 0.55, -0.3, 0.16, 'concrete', { color: trim.color, tint: 1 });
  }
  B.quad(V(-w / 2, h, d / 2), V(w / 2, h, d / 2), V(w / 2, h, -d / 2), V(-w / 2, h, -d / 2), 'gravel', {});
  if (w > 7 && d > 7) roofClutter(D, -w / 2 + 0.8, w / 2 - 0.8, -d / 2 + 0.8, d / 2 - 0.8, h, rng(Math.floor(w * 31 + h * 7)), 3);
  if (style === 3 && h < 42 && w > 9) { // brick walk-ups carry iron fire stairs
    fireEscape(D, faces[0][0], w / 2 - 2.6, w / 2 + 0.3, 3.25, fh, Math.min(floors - 1, 7));
  }
  return B;
}

// Street level of a high-rise: not one glass band but a row of tenants, each with its own front:
// shops set back behind a stall riser, cafes under canvas, the office door under its marquee, a
// shuttered loading bay. The slots are the ones signs.js hangs its shop names on (at 3.9 m).
// The rows behind (near = false) are never looked into: one band of glass does for them.
function towerLobby(T, w, h, d, near = true) {
  const B = new Build(T), D = B.detail, r = rng(Math.floor(w * 317 + d * 91));
  const stone = col(pick(['#cfc6b4', '#8d8a86', '#b7a88f', '#d9d3c6', '#77655a', '#9aa0a2'], r()));
  const steel = col(pick(['#3a3e42', '#8b9096', '#6e5a3a', '#2f3a36'], r()));
  const canvasTints = ['#a33b34', '#2f5d48', '#27406a', '#b07a2a', '#5e2f55', '#1f5f63', '#c9bfa8'];
  let cells = 0;
  const cell = () => ({ cell: -3 - (cells++ % 6) });
  const planter = (face, x, z) => {
    D.slab(face, x - 0.3, 0, x + 0.3, 0.55, z - 0.3, z + 0.3, 'concrete', col('#77736c'));
    D.slab(face, x - 0.2, 0.55, x + 0.2, 1.05, z - 0.2, z + 0.2, 'turf', {});
  };
  // a recess: jambs, soffit and floor around an opening set back by `deep`
  const recess = (face, a, b, top, deep) => {
    const shade = { color: stone.color.clone().multiplyScalar(0.62) };
    B.quad(face.at(a, 0), face.at(a, 0, -deep), face.at(a, top, -deep), face.at(a, top), 'ashlar', shade);
    B.quad(face.at(b, 0, -deep), face.at(b, 0), face.at(b, top), face.at(b, top, -deep), 'ashlar', shade);
    B.quad(face.at(a, top, -deep), face.at(b, top, -deep), face.at(b, top), face.at(a, top), 'white', { color: C('#4c4943') });
    B.quad(face.at(a, 0.02), face.at(b, 0.02), face.at(b, 0.02, -deep), face.at(a, 0.02, -deep), 'concrete', col('#8f8b83'));
  };
  const glazing = (face, a, b, y0, y1, z, name, panes) => {
    const pw = (b - a) / panes;
    for (let i = 0; i < panes; i++) B.rect(face, a + i * pw, y0, a + (i + 1) * pw, y1, name, cell(), z);
    for (let i = 0; i <= panes; i++) B.slab(face, a + i * pw - 0.035, y0, a + i * pw + 0.035, y1, z, z + 0.07, 'white', steel);
    D.slab(face, a, y1 - 0.62, b, y1 - 0.55, z, z + 0.08, 'white', steel);
  };
  const shop = (face, a, b, front) => {
    const kind = r(), mid = (a + b) / 2, span = b - a;
    if (kind < 0.62) { // two display windows either side of a deeper door
      const dw = Math.min(1.5, span * 0.3), da = mid - dw / 2 + (r() - 0.5) * (span - dw) * 0.4, deep = 0.32;
      recess(face, a, b, 3.3, deep);
      const tile = r() < 0.5 ? 'shopA' : 'shopB';
      for (const [x0, x1] of [[a, da], [da + dw, b]]) {
        if (x1 - x0 < 0.3) continue;
        B.slab(face, x0, 0, x1, 0.48, -deep - 0.02, -deep + 0.12, 'ashlar', { color: stone.color.clone().multiplyScalar(0.8) });
        glazing(face, x0, x1, 0.48, 3.3, -deep, tile, Math.max(1, Math.round((x1 - x0) / 1.7)));
      }
      recess(face, da, da + dw, 2.75, deep + 0.55);
      glazing(face, da, da + dw, 0, 2.75, -deep - 0.55, tile, 2);
      B.rect(face, da, 2.75, da + dw, 3.3, 'white', steel, -deep);
      D.slab(face, da + dw * 0.56, 0.95, da + dw * 0.6, 1.4, -deep - 0.5, -deep - 0.44, 'white', col('#cfb46a'));
      if (front && r() < 0.6) awning(B, face.at(a + 0.1, 0).x, face.at(b - 0.1, 0).x, 2.72, face.at(0, 0).z + 0.02, 1.05 + r() * 0.5, C(pick(canvasTints, r())));
    } else if (kind < 0.8) { // cafe: folding glass thrown open under canvas, tables on the pavement
      recess(face, a, b, 3.2, 0.7);
      glazing(face, a, b, 0, 3.2, -0.7, 'shopA', Math.max(2, Math.round(span / 1.3)));
      if (front) {
        awning(B, face.at(a + 0.05, 0).x, face.at(b - 0.05, 0).x, 2.7, face.at(0, 0).z + 0.02, 1.7, C(pick(canvasTints, r())));
        for (let x = a + 0.8; x < b - 0.6; x += 1.9) { // tables close under the window
          const t = face.at(x, 0, 0.5);
          D.cyl(t.x, 0, t.z, 0.035, 0.035, 0.72, 5, 'white', steel, false);
          D.cyl(t.x, 0.72, t.z, 0.34, 0.34, 0.035, 8, 'white', col('#d9d6ce'));
          for (const dx of [-0.55, 0.55]) {
            D.slab(face, x + dx - 0.2, 0.42, x + dx + 0.2, 0.47, 0.3, 0.7, 'white', steel);
            D.slab(face, x + dx + Math.sign(dx) * 0.17 - 0.03, 0.47, x + dx + Math.sign(dx) * 0.17 + 0.03, 0.92, 0.3, 0.7, 'timber', col('#8a6a48'));
            D.slab(face, x + dx - 0.03, 0, x + dx + 0.03, 0.42, 0.48, 0.52, 'white', steel);
          }
        }
        for (const x of [a + 0.2, b - 0.2]) planter(face, x, 0.35);
      }
    } else if (kind < 0.92) { // tall narrow windows deep in stone: a bank, a grill room
      const n = Math.max(2, Math.round(span / 1.7)), bw = span / n;
      for (let i = 0; i < n; i++) {
        const x0 = a + i * bw;
        B.rect(face, x0, 0, x0 + bw * 0.22, 3.3, 'ashlar', stone);
        B.rect(face, x0 + bw * 0.78, 0, x0 + bw, 3.3, 'ashlar', stone);
        B.rect(face, x0 + bw * 0.22, 0, x0 + bw * 0.78, 0.7, 'ashlar', { color: stone.color.clone().multiplyScalar(0.75) });
        B.rect(face, x0 + bw * 0.22, 3.0, x0 + bw * 0.78, 3.3, 'ashlar', stone);
        recess(face, x0 + bw * 0.22, x0 + bw * 0.78, 3.0, 0.28);
        glazing(face, x0 + bw * 0.22, x0 + bw * 0.78, 0.7, 3.0, -0.28, 'shopB', 1);
      }
    } else { // loading bay with its shutter half down
      B.rect(face, a, 0, a + span * 0.18, 3.3, 'ashlar', stone);
      B.rect(face, b - span * 0.18, 0, b, 3.3, 'ashlar', stone);
      recess(face, a + span * 0.18, b - span * 0.18, 3.3, 0.45);
      B.rect(face, a + span * 0.18, 0, b - span * 0.18, 3.3, 'garage', {}, -0.45);
      D.slab(face, a + span * 0.18, 3.02, b - span * 0.18, 3.3, -0.45, -0.1, 'white', steel);
    }
  };
  const entrance = (face, a, b) => {
    const mid = (a + b) / 2, half = Math.min(2.1, (b - a) / 2 - 0.3);
    for (const [x0, x1] of [[a, mid - half], [mid + half, b]]) {
      if (x1 - x0 < 0.05) continue;
      glazing(face, x0, x1, 0.3, 3.4, -0.1, 'shopB', Math.max(1, Math.round((x1 - x0) / 1.4)));
      B.slab(face, x0, 0, x1, 0.3, -0.12, 0.06, 'ashlar', stone);
    }
    recess(face, mid - half, mid + half, 3.4, 1.2);
    glazing(face, mid - half, mid + half, 0, 3.4, -1.2, 'shopB', 4);
    // revolving door in its drum
    const c = face.at(mid, 0, -0.55);
    D.cyl(c.x, 0, c.z, 0.95, 0.95, 0.04, 14, 'white', steel);
    D.cyl(c.x, 2.45, c.z, 0.98, 0.98, 0.2, 14, 'white', steel);
    for (let i = 0; i < 4; i++) {
      const ang = (i / 4) * Math.PI * 2 + 0.6, q = face.at(mid + Math.cos(ang) * 0.9, 0, -0.55 + Math.sin(ang) * 0.9);
      D.cyl(q.x, 0, q.z, 0.028, 0.028, 2.45, 5, 'white', steel, false);
      D.quad(V(c.x, 1.02, c.z), V(q.x, 1.02, q.z), V(q.x, 1.08, q.z), V(c.x, 1.08, c.z), 'white', col('#c9b27a'));
      D.quad(V(q.x, 1.02, q.z), V(c.x, 1.02, c.z), V(c.x, 1.08, c.z), V(q.x, 1.08, q.z), 'white', col('#c9b27a'));
    }
    // marquee with lamps in its belly
    B.slab(face, mid - half - 0.3, 3.0, mid + half + 0.3, 3.3, -0.1, 1.9, 'white', steel);
    B.quad(face.at(mid - half - 0.2, 2.99, 1.8), face.at(mid + half + 0.2, 2.99, 1.8), face.at(mid + half + 0.2, 2.99, 0), face.at(mid - half - 0.2, 2.99, 0), 'white', col('#e8e4d8'));
    for (let x = mid - half + 0.3; x < mid + half; x += 0.8) D.slab(face, x, 2.94, x + 0.18, 2.99, 0.7, 0.9, 'light', { color: C('#ffe2b0'), cell: -1 });
    for (const x of [mid - half - 0.45, mid + half + 0.45]) planter(face, x, 0.45);
  };
  const faces = [
    [B.face(V(-w / 2, 0, d / 2), V(1, 0, 0)), w], [B.face(V(w / 2, 0, d / 2), V(0, 0, -1)), d],
    [B.face(V(w / 2, 0, -d / 2), V(-1, 0, 0)), w], [B.face(V(-w / 2, 0, -d / 2), V(0, 0, 1)), d],
  ];
  if (!near) {
    for (const [face, len] of faces) B.rect(face, 0, 0, len, h, 'towerLobby', { cell: -3 - (cells++ % 6), win: { w: len, h, at: [[0, 0], [len, 0], [len, h], [0, h]] } }, 0, [0, Math.min(1, len / 11), 0, 1]);
    return B;
  }
  faces.forEach(([face, len], side) => {
    const front = side === 0, n = Math.max(1, Math.floor((len - 0.6) / 4.3)), slot = (len - 0.6) / n;
    // the fascia band the names hang on, and the string course over it
    B.wall(face, 0, 3.3, len, h, 'ashlar', stone, 3, h - 3.3);
    B.slab(face, -0.06, 4.42, len + 0.06, 4.62, -0.05, 0.14, 'ashlar', stone);
    for (let i = 0; i <= n; i++) { // piers between tenants
      const x = 0.3 + i * slot;
      B.slab(face, x - 0.3, -0.4, x + 0.3, h, -0.08, 0.2, 'ashlar', stone);
      B.slab(face, x - 0.36, 0, x + 0.36, 0.55, -0.08, 0.26, 'ashlar', { color: stone.color.clone().multiplyScalar(0.7) });
    }
    if (side === 2) { // the back: service doors and blank stone
      for (let i = 0; i < n; i++) {
        const a = 0.6 + i * slot, b = a + slot - 0.6;
        B.wall(face, a, 0, b, 3.3, 'concrete', col('#a8a59e'), 3, 3.3);
        D.rect(face, a + 0.6, 0, a + 1.9, 2.5, 'garage', {}, 0.02);
      }
      return;
    }
    const door = front ? Math.floor(r() * n) : -1;
    for (let i = 0; i < n; i++) {
      const a = 0.6 + i * slot, b = a + slot - 0.6;
      if (i === door) entrance(face, a, b);
      else shop(face, a, b, front);
    }
  });
  B.box(-w / 2, -2, -d / 2, w / 2, 0.01, d / 2, 'concrete', { color: C('#77736a') }, { top: false });
  return B;
}

function ledgeBox(T, w, h, d) {
  const B = new Build(T);
  B.box(-w / 2, 0, -d / 2, w / 2, h, d / 2, 'concrete', { color: C('#bdb7aa') }, { bottom: true });
  return B;
}

/* ================================== rocks ================================== */
// photographed rock (rock.js) thrown over the colours painted on the vertices: red sandstone with its beds
// for the canyon, dark basalt for Iceland
const stoneSkin = (options) => rockSkin(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.93 }), options);
const redStone = () => stoneSkin({ map: 'grey', tile: 8, fine: 2, relief: 1.35, hue: 0.2, strata: 0.5, bed: 0.85, streak: 0.34, cracks: 0.9, moss: 0.25, mossColor: '#a86e48', photo: 1 });
const darkStone = () => stoneSkin({ map: 'grey', tile: 5.5, fine: 1.3, relief: 1.3, hue: 0.35, streak: 0.25, cracks: 0.55, moss: 0, photo: 1 });

function noise3(x, y, z) {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z), fx = x - ix, fy = y - iy, fz = z - iz;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), w = fz * fz * (3 - 2 * fz);
  const h = (i, j, k) => noise1((ix + i) * 0.7131 + (iy + j) * 1.9137 + (iz + k) * 3.1717);
  return lerp(lerp(lerp(h(0, 0, 0), h(1, 0, 0), u), lerp(h(0, 1, 0), h(1, 1, 0), u), v),
    lerp(lerp(h(0, 0, 1), h(1, 0, 1), u), lerp(h(0, 1, 1), h(1, 1, 1), u), v), w);
}
// centred on zero, three octaves
const fbm3 = (x, y, z) => noise3(x, y, z) * 0.57 + noise3(x * 2.3 + 7, y * 2.3, z * 2.3) * 0.29 + noise3(x * 5.1, y * 5.1 + 3, z * 5.1) * 0.14 - 0.5;

// a broken block of stone, for the foot of a cliff or a pinnacle
function boulder(pos, idx, cx, cy, cz, size, seed) {
  const ico = new THREE.IcosahedronGeometry(1, 1), p = ico.attributes.position, base = pos.length / 3;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 0.72 + 0.62 * noise3(x * 1.7 + seed, y * 1.7, z * 1.7);
    pos.push(cx + x * size * k * 1.2, cy + y * size * k * 0.72, cz + z * size * k);
    idx.push(base + i);
  }
  ico.dispose();
}

function meshGeo(pos, idx, colorAt) {
  let g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g = g.toNonIndexed();
  g.computeVertexNormals();
  const p = g.attributes.position, n = g.attributes.normal, col2 = new Float32Array(p.count * 3), c = new THREE.Color();
  for (let i = 0; i < p.count; i += 3) {
    const x = (p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3;
    for (let k = 0; k < 3; k++) {
      // height per corner, so beds run level instead of zig-zagging across facets
      colorAt(c, p.getY(i + k), n.getY(i), x);
      c.toArray(col2, (i + k) * 3);
    }
  }
  g.setAttribute('color', new THREE.BufferAttribute(col2, 3));
  g.computeBoundingSphere();
  return g;
}

// a noisy column of revolution
function lathe(h, rings, seg, radius, colorAt, rough) {
  const pos = [], idx = [];
  for (let i = 0; i <= rings; i++) {
    for (let j = 0; j <= seg; j++) {
      const t = i / rings, a = ((j % seg) / seg) * Math.PI * 2, rr = radius(t, a);
      pos.push(Math.cos(a) * rr, t * h, -Math.sin(a) * rr);
    }
  }
  for (let i = 0; i < rings; i++) {
    for (let j = 0; j < seg; j++) {
      const a = i * (seg + 1) + j, b = a + 1, c = a + seg + 1, d = c + 1;
      idx.push(a, b, c, b, d, c);
    }
  }
  const top = pos.length / 3;
  pos.push(0, h * 1.02, 0);
  for (let j = 0; j < seg; j++) idx.push(top, rings * (seg + 1) + j, rings * (seg + 1) + j + 1);
  if (rough) rough(pos);
  return meshGeo(pos, idx, colorAt);
}

const wobble = (seed, list) => {
  const r = rng(seed), ph = list.map(() => [r() * 6.3, r() * 14 - 7]);
  return (t, a) => list.reduce((s, [freq, amp], i) => s + Math.sin(a * freq + ph[i][0] + t * ph[i][1]) * amp, 0);
};

const RED_BANDS = ['#8e3f24', '#a9532d', '#b96c42', '#9a4627', '#c98f62', '#7d3820', '#b35f36'].map(C);
const redRock = (c, y, ny) => {
  const band = Math.floor(y * 0.75 + Math.sin(y * 2.3) * 0.6);
  c.copy(RED_BANDS[((band % RED_BANDS.length) + RED_BANDS.length) % RED_BANDS.length]);
  if (ny > 0.6) c.lerp(C('#c28a5c'), 0.5);
};

function hoodoo(v) {
  const fallen = { pos: [], idx: [] };
  const h = [13, 9, 17][v], base = [3.1, 2.4, 3.4][v], n = wobble(v + 5, [[2, 0.17], [3, 0.13], [5, 0.09], [9, 0.05]]);
  // hard and soft beds of uneven thickness
  const r = rng(v + 900), beds = [];
  for (let y = 0; y < h + 1; y += 0.5 + r() * r() * 2.6) beds.push([y, (r() - 0.5) * 0.3]);
  const bed = (y) => {
    let i = 0;
    while (i < beds.length - 1 && beds[i + 1][0] < y) i++;
    const f = Math.min(1, Math.max(0, (y - beds[i][0]) / 0.35));
    return lerp(beds[Math.max(0, i - 1)][1], beds[i][1], f);
  };
  const g = lathe(h, 32, 26, (t, a) => {
    const taper = 1 - (v === 2 ? 0.5 : 0.42) * t + (t > 0.84 ? 0.16 : 0) - (t > 0.74 && t < 0.84 ? 0.1 : 0);
    const talus = 1 + 2.6 * Math.max(0, 0.2 - t) * (1 + 0.35 * Math.sin(a * 5 + v * 2));
    const flute = 0.11 * (Math.abs(Math.sin(a * 4.5 + Math.sin(a * 2 + v) * 1.5)) - 0.6);
    return base * (taper * talus + bed(t * h) * 0.75 + n(t * 0.7, a) + flute) * (t > 0.985 ? 0.6 : 1);
  }, redRock, (pos) => {
    for (let i = 0; i < pos.length; i += 3) {
      const x = pos[i], y = pos[i + 1], z = pos[i + 2], rr = Math.hypot(x, z) || 1;
      // blocky weathering, and deep joints running up the face
      const lump = fbm3(x * 0.75 + v * 9, y * 0.55, z * 0.75) * 1.7;
      const joint = Math.max(0, 0.09 - Math.abs(noise3(x * 0.9 + v, y * 0.09, z * 0.9) - 0.5)) * 7;
      const k = Math.max(0.45, 1 + (lump - joint) / rr);
      pos[i] = x * k * 1.18; pos[i + 2] = z * k * 0.82;
    }
    // blocks that have come down lie about its foot
    for (let j = 0; j < 7; j++) {
      const a = r() * 6.3, out = base * (2.2 + r() * 1.3), size = 0.35 + r() * r() * 1.2;
      boulder(fallen.pos, fallen.idx, Math.cos(a) * out, 0.6 + size * 0.3, Math.sin(a) * out, size, j + v * 11);
    }
  });
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const t = p.getY(i) / h;
    p.setX(i, p.getX(i) + Math.sin(t * 3.4 + v) * 0.55 * t);
    p.setZ(i, p.getZ(i) + Math.sin(t * 4.7 + v * 2) * 0.4 * t);
  }
  g.computeVertexNormals();
  return mergeFlat([g, meshGeo(fallen.pos, fallen.idx, redRock)]);
}

// flat-topped mesa, unit size
function butte(v) {
  const n = wobble(v + 31, [[2, 0.14], [5, 0.08], [11, 0.05], [23, 0.035]]);
  const g = lathe(1, 24, 64, (t, a) => {
    const gully = t < 0.45 ? (0.45 - t) * 0.45 * (Math.abs(Math.sin(a * 9 + Math.sin(a * 3 + v) * 2)) - 0.5) : 0;
    const profile = t < 0.45 ? 1.7 - t * 1.45 : 1.02 - (t - 0.45) * 0.22 + 0.03 * Math.sin(t * 38) + 0.035 * Math.sin(t * 17 + v);
    const flute = t > 0.45 ? 0.05 * (Math.abs(Math.sin(a * 13 + Math.sin(a * 4) * 2)) - 0.6) : 0;
    return (profile + gully + flute) * (1 + n(t * 0.4, a)) * (t > 0.99 ? 0.94 : 1);
  }, (c, y, ny) => redRock(c, y * 24, ny), (pos) => {
    for (let i = 0; i < pos.length; i += 3) {
      const x = pos[i], y = pos[i + 1], z = pos[i + 2], rr = Math.hypot(x, z) || 1;
      // alcoves and buttresses, a ragged rim
      const lump = fbm3(x * 3.2 + v * 5, y * 2.1, z * 3.2) * (y > 0.45 ? 0.32 : 0.2);
      const k = 1 + lump / Math.max(0.6, rr);
      pos[i] = x * k; pos[i + 2] = z * k;
      if (y > 0.97) pos[i + 1] = y + fbm3(x * 2.5, v, z * 2.5) * 0.09;
    }
  });
  return g;
}

// joins non-indexed position/normal/colour geometries
function mergeFlat(list) {
  const g = new THREE.BufferGeometry();
  for (const name of ['position', 'normal', 'color']) {
    const data = new Float32Array(list.reduce((n, p) => n + p.attributes[name].array.length, 0));
    let at = 0;
    for (const p of list) { data.set(p.attributes[name].array, at); at += p.attributes[name].array.length; }
    g.setAttribute(name, new THREE.BufferAttribute(data, 3));
  }
  g.computeBoundingSphere();
  return g;
}

// Columnar basalt is a bundle of crooked polygonal posts, broken across into drums that sit a little off
// one another; this adds one post. radius(t) and the drum offsets shape it; top is lopsided.
function column6(out, r, { x, z, y0, y1, radius, sides = 6, lean = [0, 0], drum = 2.2, taper = 0.08 }) {
  const corners = Array.from({ length: sides }, (_, k) => ({ a: ((k + (r() - 0.5) * 0.45) / sides) * Math.PI * 2 + 0.3, q: 0.85 + r() * 0.3 }));
  const ring = (y, ox, oz, shrink, slope) => corners.map((c) => [
    x + ox + Math.cos(c.a) * radius * c.q * shrink, y + Math.cos(c.a) * slope[0] + Math.sin(c.a) * slope[1], z + oz - Math.sin(c.a) * radius * c.q * shrink,
  ]);
  const wall = (lo, hi) => {
    for (let k = 0; k < sides; k++) {
      const n = (k + 1) % sides, base = out.pos.length / 3;
      for (const p of [lo[k], lo[n], hi[n], hi[k]]) out.pos.push(...p);
      out.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
  };
  const cap = (at, rise) => {
    const base = out.pos.length / 3, mid = at.reduce((m, p) => [m[0] + p[0] / sides, m[1] + p[1] / sides, m[2] + p[2] / sides], [0, 0, 0]);
    out.pos.push(mid[0], mid[1] + rise, mid[2]);
    for (const p of at) out.pos.push(...p);
    for (let k = 0; k < sides; k++) out.idx.push(base, base + 1 + k, base + 1 + ((k + 1) % sides));
  };
  let y = y0, ox = 0, oz = 0, below = null;
  while (y < y1 - 0.05) {
    const h = Math.min(y1 - y, drum * (0.55 + r() * 0.9)), t0 = (y - y0) / (y1 - y0), t1 = (y + h - y0) / (y1 - y0), last = y + h >= y1 - 0.05;
    const slope = last ? [(r() - 0.5) * radius * 1.3, (r() - 0.5) * radius * 1.3] : [(r() - 0.5) * 0.16, (r() - 0.5) * 0.16];
    const lo = ring(y, ox + lean[0] * t0, oz + lean[1] * t0, (1 - taper * t0) * 0.99, below || [0, 0]);
    const hi = ring(y + h, ox + lean[0] * t1, oz + lean[1] * t1, 1 - taper * t1, slope);
    wall(lo, hi);
    // (the top of each drum also shows as a ledge where the one above does not sit square)
    cap(hi, last ? (r() - 0.3) * radius * 0.5 : 0);
    y += h;
    below = slope;
    ox += (r() - 0.5) * radius * 0.3; oz += (r() - 0.5) * radius * 0.3;
  }
}
const BASALT = ['#4a4c50', '#56575a', '#404348', '#5e5c58', '#46484c'].map(C);
const basaltColour = (v, { guano = 0, sea = false } = {}) => (c, y, ny, x) => {
  const col = Math.floor(x * 1.15 + v * 3);
  c.copy(BASALT[((col % BASALT.length) + BASALT.length) % BASALT.length]).multiplyScalar(0.82 + 0.34 * noise3(x * 0.8, y * 0.35, v));
  // rust where water seeps from the joints, ochre lichen, black wrack at the tide line
  if (noise3(x * 0.33 + 9, y * 0.5, v) > 0.66) c.lerp(C('#6e543c'), 0.55);
  if (sea && y < 3.2) c.lerp(C('#1f2420'), Math.min(0.75, (3.2 - y) / 1.6));
  if (guano && y > guano * 0.45 && noise3(x * 1.3, y * 0.09 + v, 4) > 0.6) c.lerp(C('#b9b6aa'), 0.5 * Math.min(1, (y - guano * 0.45) / 4));
  if (ny > 0.55 && y > 2.6 && noise3(x * 0.9, y * 0.9, v + 2) > 0.6) c.set('#4c5a2a').multiplyScalar(0.8 + 0.4 * noise3(x * 3, y * 3, 1));
};

// tall dark rock standing in the sea: a jagged spire of broken columns leaning on one another, a lower
// shoulder beside it and fallen blocks in the surf
function seaStack(v) {
  const h = [20, 13, 26][v], R = [3.8, 4.6, 4.2][v], r = rng(v + 61), out = { pos: [], idx: [] };
  const spire = (cx, cz, height, radius, count) => {
    const apex = [cx + (r() - 0.5) * radius * 0.7, cz + (r() - 0.5) * radius * 0.5];
    for (let i = 0; i < count; i++) {
      // a sunflower spread, so that the posts fill the footing without lining up
      const a = i * 2.39996, q = Math.sqrt((i + 0.4) / count) * radius * (0.85 + r() * 0.35);
      const x = cx + Math.cos(a) * q * 1.12, z = cz + Math.sin(a) * q * 0.85;
      const near = 1 - Math.min(1, Math.hypot(x - apex[0], z - apex[1]) / (radius * 1.25));
      const top = height * (0.16 + 0.84 * near ** 1.25) * (0.78 + r() * 0.34);
      column6(out, r, {
        x, z, y0: -3, y1: top, radius: radius * (0.2 + r() * 0.14) * (1 + 0.7 * (1 - near)), sides: 5 + Math.floor(r() * 3),
        lean: [(apex[0] - x) * 0.42 * near, (apex[1] - z) * 0.42 * near], drum: 2.8 + r() * 3.2, taper: 0.25 + near * 0.3,
      });
    }
  };
  spire(0, 0, h, R, 34);
  spire(R * (v % 2 ? -1.3 : 1.3), R * 0.25, h * 0.42, R * 0.66, 15);
  for (let i = 0; i < 12; i++) {
    const a = r() * 6.3, q = R * (1.25 + r() * 0.8), size = 0.5 + r() * r() * 1.6;
    boulder(out.pos, out.idx, Math.cos(a) * q * 1.15, 0.9 + size * 0.3, Math.sin(a) * q * 0.8, size, i + v * 17);
  }
  return meshGeo(out.pos, out.idx, basaltColour(v, { guano: h, sea: true }));
}

// organ-pipe basalt
function basalt(v) {
  const out = { pos: [], idx: [] }, r = rng(v + 77), R = 0.6;
  for (let iz = -4; iz <= 4; iz++) {
    for (let ix = -8; ix <= 8; ix++) {
      const x = ix * R * 1.74 + (iz & 1) * R * 0.87 + (r() - 0.5) * 0.14, z = iz * R * 1.5 + (r() - 0.5) * 0.14, q = (x / 8.5) ** 2 + (z / 4.5) ** 2;
      if (q > 1) continue;
      // the pipes stand in steps down to the shore, a few broken short, a few missing
      const broken = r() < 0.12 ? 0.35 + r() * 0.3 : 1;
      const h = (0.6 + (1 - q) * (5 + v * 1.6) * Math.max(0.15, 0.55 - z * 0.13) * (0.8 + 0.4 * r()) + Math.floor(r() * 4) * 0.35) * broken;
      if (r() < 0.04) continue;
      column6(out, r, { x, z, y0: -3, y1: h, radius: R * (0.92 + r() * 0.14), lean: [(r() - 0.5) * 0.25 - x * 0.015, (r() - 0.5) * 0.2], drum: 2 + r() * 1.8, taper: 0.03 });
    }
  }
  // the drums that have dropped off, heaped before it
  for (let i = 0; i < 26; i++) {
    const x = (r() - 0.5) * 17, z = 3.6 + r() * 2.6, size = 0.3 + r() * r() * 0.8;
    boulder(out.pos, out.idx, x, size * 0.3 - 0.1, z - (x / 8.5) ** 2 * 2.4, size, i + v * 29);
  }
  return meshGeo(out.pos, out.idx, basaltColour(v + 1));
}

// cliff: front face is +z, a notch in the middle takes the waterfall. Lava flows lie one on
// another; each breaks into columns of its own width, some fallen out, with turf on every ledge.
function cliffShape(v) {
  const W = [48, 40][v], Hh = [27, 21][v];
  const env = (x) => Math.max(0, Math.sin(Math.PI * (x / W + 0.5))) ** 0.55;
  const top = (x) => Hh * env(x) * (1 + 0.07 * Math.sin(x * 0.33 + v) + 0.22 * fbm3(x * 0.17, v * 3, 0.5)) - (Math.abs(x) < 3.6 ? 1.5 : 0);
  // which flow a point lies in, and which column of that flow
  const flow = (x, y) => {
    const u = (y + 3.4 * fbm3(x * 0.075, v * 7, 1.5)) / 6.2, level = Math.floor(u);
    const at = (x + 2.6 * noise3(x * 0.31, level * 3.7, v)) / (1.05 + noise1(level * 5.3 + v) * 1.2), id = Math.floor(at);
    return { level, lip: u - level, col: id * 7.13 + level * 31.7 + v, edge: Math.min(at - id, 1 - (at - id)) };
  };
  const front = (x, y) => {
    const calm = Math.min(1, Math.max(0, (Math.abs(x) - 4.2) / 2.5)), f = flow(x, y);
    const set = noise1(f.col), gone = noise1(f.col * 1.7 + 3) < 0.13 ? -1.3 : 0; // a fallen column leaves a slot
    const column2 = set * 1.35 + gone - Math.max(0, 0.16 - f.edge) * 4;
    const ledge2 = -0.62 * f.level + (f.lip > 0.82 ? -(f.lip - 0.82) * 4.5 : 0);
    const big = 1.8 * Math.sin(x * 0.16 + v * 2) + 3.4 * fbm3(x * 0.085, y * 0.07, v * 2 + 0.5);
    return big + ledge2 - y * 0.05 + 2 + (column2 + fbm3(x * 0.9, y * 0.9, v) * 1.1) * calm - 1.1 * (1 - calm);
  };
  return { W, H: Hh, top, front, flow };
}

function cliff(v) {
  const s = cliffShape(v), nu = 128, nf = 34, nt = 4, nb = 6, rows = nf + nt + nb + 1, pos = [], idx = [];
  const scree = (x, y) => Math.max(0, 5.2 - y + 2.2 * fbm3(x * 0.3, 0, v)) * Math.min(1, Math.max(0, (Math.abs(x) - 5) / 4)) * 1.15;
  for (let i = 0; i <= nu; i++) {
    const x = -s.W / 2 + (s.W * i) / nu, h = s.top(x);
    for (let j = 0; j <= nf; j++) {
      const y = -4 + ((h + 4) * j) / nf, heap = scree(x, y);
      pos.push(x, y + (heap > 0.3 ? fbm3(x * 1.3, y * 1.3, 4) * 0.7 : 0), s.front(x, y) + heap);
    }
    const lip = s.front(x, h);
    for (let j = 1; j <= nt; j++) {
      const t = j / nt;
      pos.push(x, h + Math.sin(t * 2.6) * 2.4 * noise3(x * 0.35, t * 3, v) - t * h * 0.12 - (Math.abs(x) < 3.6 ? 0.3 : 0), lerp(lip, -15, t));
    }
    // a long grassed back, so that seen end-on it is a hill with a cliff face and not a tower
    for (let j = 1; j <= nb; j++) pos.push(x, lerp(h * 0.88, -5, (j / nb) ** 1.15) + (j < nb ? fbm3(x * 0.12, j * 2, v) * 4 * (h / s.H) : 0), lerp(-15, -44, j / nb) * (0.45 + 0.55 * Math.min(1, h / s.H)));
  }
  for (let i = 0; i < nu; i++) {
    for (let j = 0; j < rows - 1; j++) {
      const a = i * rows + j, c = a + rows;
      idx.push(a, c, a + 1, c, c + 1, a + 1);
    }
  }
  const paint = (c, y, ny, x) => {
    const patch = fbm3(x * 0.33, y * 0.4, v + 2) + 0.5, f = s.flow(x, y);
    const heap = scree(x, y) > 0.3;
    if ((ny > 0.45 && patch > (y > s.top(x) - 2.5 ? 0.25 : 0.42)) || (heap && ny > 0.3 && patch > 0.38) || (y > s.top(x) - 1.1 && patch > 0.4)) {
      c.set('#4f5c22').lerp(C('#8a8a3c'), Math.min(1, Math.max(0, fbm3(x * 0.9, y, 7) * 2.2 + 0.5)));
      return;
    }
    // dark basalt, rusty where water has stood between two flows, black where it still runs
    c.set('#64625f').multiplyScalar(0.72 + 0.5 * noise1(f.col * 2.1) + fbm3(x * 1.7, y * 1.7, 2) * 0.5);
    if (f.lip > 0.8 || noise1(f.level * 9.1 + v) > 0.7) c.lerp(C('#6e5a45'), Math.min(0.75, noise3(x * 0.4, y * 0.8, 3)));
    c.multiplyScalar(1 - 0.5 * Math.max(0, noise3(x * 0.55, y * 0.06, 9 + v) - 0.62) * 2.6);
    if (patch > 0.72 && y < s.top(x) * 0.6) c.lerp(C('#59632a'), (patch - 0.72) * 2.4);
  };
  const face = meshGeo(pos, idx, paint);
  // what has fallen off it, heaped along the foot
  const rp = [], ri = [], r = rng(v + 510);
  for (let i = 0; i < 34; i++) {
    const x = (r() - 0.5) * s.W * 0.92;
    if (Math.abs(x) < 6) continue;
    const out = r(), size = 0.4 + r() * r() * r() * 2.6, y = 0.4 - out * 1.2 + size * 0.2;
    boulder(rp, ri, x, y, s.front(x, y) + 2.2 + out * 4.5, size, i + v * 40);
  }
  return mergeFlat([face, meshGeo(rp, ri, (c, y, ny, x) => {
    c.set('#5f5e5a').multiplyScalar(0.75 + 0.45 * noise1(Math.floor(x * 0.7) + v));
    if (ny > 0.6 && noise3(x, y, v) > 0.45) c.set('#66722f');
  })]);
}

// a hot spring's crust: a low pale mound, rusty and sulphur-stained, a dark pool in its mouth
function sinter(v) {
  const n = wobble(v + 61, [[2, 0.18], [3, 0.12], [7, 0.08]]);
  return lathe(1, 12, 34, (t, a) => (4.6 - 3.6 * t ** 1.6) * (1 + n(t, a)) * (t > 0.99 ? 0.7 : 1), (c, y, ny, x) => {
    // pale crust at the lip, rust and sulphur running down and away
    const k = y + (noise3(x * 0.45, y * 2, v) - 0.5) * 0.5;
    c.set(y > 0.93 ? '#33504e' : k > 0.74 ? '#d6cfbc' : k > 0.52 ? '#bfa25a' : k > 0.3 ? '#9a6a48' : '#7f7a6e');
    c.multiplyScalar(0.86 + 0.28 * noise3(x * 1.7, y * 9, v + 3));
  });
}

// ten metres of a tea bush row, clipped round: the fields under Fuji are combed out of these
function teaRow(v) {
  const pos = [], idx = [], along2 = 20, across = 7;
  for (let i = 0; i <= along2; i++) {
    const z = -5.05 + (i / along2) * 10.1;
    for (let j = 0; j <= across; j++) {
      const a = (j / across) * Math.PI, k = 1 + fbm3(i * 0.9 + v * 7, j * 1.1, v) * 0.34;
      pos.push(Math.cos(a) * 0.78 * k, Math.max(-0.15, Math.sin(a) ** 0.7 * 0.82 * k - 0.04), z);
    }
  }
  for (let i = 0; i < along2; i++) {
    for (let j = 0; j < across; j++) {
      const a = i * (across + 1) + j, b = a + 1, c = a + across + 1, d = c + 1;
      idx.push(a, b, c, b, d, c);
    }
  }
  return meshGeo(pos, idx, (c, y, ny, x) => {
    c.set('#2f4f22').lerp(C('#6f9438'), Math.min(1, Math.max(0, y * 1.1 - 0.25 + noise3(x * 5, y * 6, ny * 3) * 0.45)));
  });
}

function cairn(v) {
  const r = rng(v + 400), pos = [], idx = [];
  const ico = new THREE.IcosahedronGeometry(1, 1), p = ico.attributes.position;
  let y = 0, size = 0.55;
  for (let k = 0; k < 4 + v; k++) {
    const base = pos.length / 3, ox = (r() - 0.5) * 0.18, oz = (r() - 0.5) * 0.18;
    for (let i = 0; i < p.count; i++) {
      const j = 0.75 + 0.5 * noise1(Math.round((p.getX(i) * 7 + p.getY(i) * 13 + p.getZ(i) * 29) * 100) + k);
      pos.push(ox + p.getX(i) * size * j, y + size * 0.4 + p.getY(i) * size * 0.55 * j, oz + p.getZ(i) * size * j);
      idx.push(base + i);
    }
    y += size * 0.78;
    size *= 0.8;
  }
  return meshGeo(pos, idx, (c, yy, ny) => { c.set('#55534e'); if (ny > 0.7) c.set('#6b6a4a'); });
}

/* ============================= canyon-country plants ========================= */
// Utah juniper, its bleached dead snags, narrow-leaf yucca and prickly pear: what really grows
// among red-rock cliffs.
function plantGeo(build) {
  const out = { pos: [], nor: [], col: [] };
  // one triangle with its own normals; `face` says which way its front must point
  out.tri = (a, b, c, color, na, nb = na, nc = na, face = na) => {
    const n = V().subVectors(b, a).cross(V().subVectors(c, a));
    if (n.dot(face) < 0) { [b, c] = [c, b]; [nb, nc] = [nc, nb]; }
    for (const [p, m] of [[a, na], [b, nb], [c, nc]]) {
      out.pos.push(p.x, p.y, p.z);
      out.nor.push(m.x, m.y, m.z);
      out.col.push(color.r, color.g, color.b);
    }
  };
  build(out);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(out.pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(out.nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(out.col, 3));
  g.computeBoundingSphere();
  return g;
}

// a tapering, crooked limb with stringy bark
function limb(out, r, path, r0, r1, bark, sides = 6) {
  let last = null;
  path.forEach((P, i) => {
    const T = V().subVectors(path[Math.min(path.length - 1, i + 1)], path[Math.max(0, i - 1)]).normalize();
    const U = V(0, 0, 1).cross(T).normalize(), W = V().crossVectors(T, U);
    const radius = lerp(r0, r1, i / (path.length - 1));
    const ring = [];
    for (let j = 0; j < sides; j++) {
      const a = (j / sides) * Math.PI * 2 + i * 0.5;
      const n = V().copy(U).multiplyScalar(Math.cos(a)).addScaledVector(W, Math.sin(a));
      ring.push({ p: V().copy(P).addScaledVector(n, radius * (0.8 + r() * 0.45)), n });
    }
    if (last) {
      for (let j = 0; j < sides; j++) {
        const a = last[j], b = last[(j + 1) % sides], c = ring[j], d = ring[(j + 1) % sides];
        const tone = C(bark).multiplyScalar(0.7 + 0.6 * r());
        out.tri(a.p, b.p, c.p, tone, a.n, b.n, c.n);
        out.tri(b.p, d.p, c.p, tone, b.n, d.n, c.n);
      }
    }
    last = ring;
  });
}

const crooked = (r, from, to, bend = 0.25, steps = 4) => Array.from({ length: steps + 1 }, (_, i) => {
  const t = i / steps, k = Math.sin(t * Math.PI) * bend;
  return V().lerpVectors(from, to, t).add(V((r() - 0.5) * k * 2, (r() - 0.5) * k, (r() - 0.5) * k * 2));
});

const unit = (r) => V(r() - 0.5, r() - 0.5, r() - 0.5).normalize();

// a tuft of scale leaves: small triangles lit as parts of one rounded mass
function tuft(out, r, at, size, base) {
  const core = new THREE.IcosahedronGeometry(size * 0.55, 0).attributes.position;
  const dark = C(base).multiplyScalar(0.55);
  for (let i = 0; i < core.count; i += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => V().fromBufferAttribute(core, i + k).add(at));
    const n = V().addVectors(a, b).add(c).divideScalar(3).sub(at).normalize();
    out.tri(a, b, c, dark, n);
  }
  for (let i = 0; i < 90; i++) {
    const d = unit(r), p = V(d.x, d.y * 0.75, d.z).multiplyScalar(size * (0.62 + r() * 0.5)).add(at);
    const u = unit(r).cross(d).normalize(), v = V().crossVectors(d, u), len = size * (0.2 + r() * 0.16);
    const n = V(d.x, d.y + 0.45, d.z).normalize();
    out.tri(
      V().copy(p).addScaledVector(u, -len * 0.5), V().copy(p).addScaledVector(u, len * 0.5),
      V().copy(p).addScaledVector(v, len * 0.45).addScaledVector(d, len * 0.8),
      C(base).multiplyScalar(0.75 + r() * 0.6), n,
    );
  }
}

function juniper(v) {
  const r = rng(v * 31 + 5);
  return plantGeo((out) => {
    const h = [3.1, 2.3, 3.8][v];
    const fork = V((r() - 0.5) * 0.4, h * 0.28, (r() - 0.5) * 0.4);
    limb(out, r, crooked(r, V(0, -0.2, 0), fork, 0.2, 3), 0.27, 0.19, '#76634f', 7);
    const boughs = 5 + v;
    for (let i = 0; i < boughs; i++) {
      const a = (i / boughs) * Math.PI * 2 + r(), top = i === 0;
      const reach = top ? 0.15 : h * (0.24 + r() * 0.2);
      const tip = V(Math.cos(a) * reach, top ? h * 0.82 : h * (0.38 + r() * 0.34), Math.sin(a) * reach);
      limb(out, r, crooked(r, fork, tip, 0.3), 0.13, 0.03, '#7a6854', 5);
      tuft(out, r, tip, h * (0.2 + r() * 0.07), r() < 0.5 ? '#46543a' : '#52603f');
      tuft(out, r, V().lerpVectors(fork, tip, 0.62).add(V((r() - 0.5) * 0.7, 0.25, (r() - 0.5) * 0.7)), h * 0.17, '#4c5a3d');
    }
  });
}

// the twisted silver skeleton of a juniper that died of drought
function snag(v) {
  const r = rng(v * 17 + 9);
  return plantGeo((out) => {
    const crown = V(0.25, 1.35, 0);
    limb(out, r, crooked(r, V(0, -0.2, 0), crown, 0.35, 5), 0.3, 0.14, '#a89c8c', 7);
    for (let i = 0; i < 5 + v; i++) {
      const a = r() * 6.3, from = V().lerpVectors(V(0, 0.5, 0), crown, 0.4 + r() * 0.6);
      const tip = V(Math.cos(a) * (0.5 + r() * 0.9), 1.3 + r() * 1.5, Math.sin(a) * (0.5 + r() * 0.9));
      limb(out, r, crooked(r, from, tip, 0.35), 0.09, 0.012, '#b4a999', 4);
      limb(out, r, crooked(r, V().lerpVectors(from, tip, 0.55), V().copy(tip).add(V((r() - 0.5) * 0.8, 0.3 + r() * 0.3, (r() - 0.5) * 0.8)), 0.12, 2), 0.035, 0.008, '#b4a999', 3);
    }
  });
}

function blade(out, r, root, dir, length, width, color) {
  const side = V(-dir.z, 0, dir.x).normalize().multiplyScalar(width);
  const tip = V().copy(root).addScaledVector(dir, length);
  const mid = V().copy(root).addScaledVector(dir, length * 0.45);
  const up = V(dir.x * 0.4, 1, dir.z * 0.4).normalize();
  const a = V().copy(mid).add(side), b = V().copy(mid).sub(side);
  for (const face of [up, V().copy(up).negate()]) {
    out.tri(root, a, tip, color, up, up, up, face);
    out.tri(root, tip, b, C(color).multiplyScalar(0.8), up, up, up, face);
  }
}

function yucca(v) {
  const r = rng(v * 13 + 2);
  return plantGeo((out) => {
    const heads = v ? [[0, 0, 1], [0.6, 0.25, 0.7]] : [[0, 0, 1]];
    for (const [x, z, s] of heads) {
      const root = V(x, 0.12 * s, z);
      for (let i = 0; i < 80; i++) {
        const a = r() * Math.PI * 2, up = r() * r() * 1.5 - 0.1;
        const dir = V(Math.cos(a), up, Math.sin(a)).normalize();
        const dry = up < 0.05 && r() < 0.6;
        blade(out, r, root, dir, s * (0.55 + r() * 0.35), 0.022 * s, C(dry ? '#a8976a' : r() < 0.5 ? '#788560' : '#8b9670'));
      }
    }
    if (v) { // the dry seed stalk
      limb(out, r, crooked(r, V(0, 0.2, 0), V(0.08, 1.75, 0.02), 0.06, 3), 0.028, 0.012, '#b09a6c', 4);
      for (let i = 0; i < 22; i++) {
        const y = 1.15 + r() * 0.65, a = r() * 6.3, p = V(Math.cos(a) * 0.09 + 0.05, y, Math.sin(a) * 0.09);
        blade(out, r, p, V(Math.cos(a), -0.5, Math.sin(a)).normalize(), 0.12, 0.035, C('#c2ab78'));
      }
    }
  });
}

function pricklyPear() {
  const r = rng(77);
  return plantGeo((out) => {
    const pad = (at, rx, ry, turn, lean) => {
      const g = new THREE.IcosahedronGeometry(1, 1).attributes.position;
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, turn, lean, 'YXZ'));
      const tone = C(r() < 0.5 ? '#6f8450' : '#7d8c58');
      for (let i = 0; i < g.count; i += 3) {
        const p = [0, 1, 2].map((k) => V().fromBufferAttribute(g, i + k));
        const n = p.map((u) => V(u.x / rx, u.y / ry, u.z / 0.05).normalize().applyQuaternion(q));
        const [a, b, c] = p.map((u) => V(u.x * rx, u.y * ry + ry * 0.85, u.z * 0.05).applyQuaternion(q).add(at));
        out.tri(a, b, c, C(tone).multiplyScalar(0.85 + r() * 0.3), n[0], n[1], n[2]);
      }
      return V(0, ry * 1.7, 0).applyQuaternion(q).add(at);
    };
    for (let i = 0; i < 6; i++) {
      const a = r() * 6.3, at = V(Math.cos(a) * r() * 0.55, -0.05, Math.sin(a) * r() * 0.55);
      const top = pad(at, 0.17 + r() * 0.08, 0.2 + r() * 0.07, r() * 6.3, (r() - 0.5) * 1.1);
      if (r() < 0.75) pad(top.add(V(0, -0.05, 0)), 0.12 + r() * 0.05, 0.14 + r() * 0.05, r() * 6.3, (r() - 0.5) * 1.4);
    }
  });
}

/* ================================== water ================================== */
function waterMaterials() {
  const shared = { uTime: { value: 0 }, uNight: { value: 0 } };
  const noise = `
    float h21(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
    float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
      return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }`;
  const make = (vertex, fragment) => {
    const m = new THREE.ShaderMaterial({
      uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), ...shared },
      transparent: true, depthWrite: false, fog: true,
      vertexShader: `uniform float uTime; varying vec2 vUv;
        #include <fog_pars_vertex>
        void main(){ vUv = uv; ${vertex}
          gl_Position = projectionMatrix * mvPosition;
          #include <fog_vertex>
        }`,
      fragmentShader: `uniform float uTime, uNight; varying vec2 vUv; ${noise}
        #include <fog_pars_fragment>
        void main(){ ${fragment}
          gl_FragColor.rgb *= mix(1., .16, uNight);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          #include <fog_fragment>
        }`,
    });
    m.onBeforeRender = () => { shared.uTime.value = (performance.now() / 1000) % 3600; };
    return m;
  };
  const plain = 'vec4 mvPosition = modelViewMatrix * vec4(position, 1.);';
  return {
    shared,
    // falling sheet: uv.x across 0..1, uv.y metres fallen
    fall: make(plain, `
      float edge = smoothstep(0., .22, vUv.x) * smoothstep(1., .78, vUv.x);
      float a = vn(vec2(vUv.x*11., vUv.y*.28 - uTime*2.6));
      float b = vn(vec2(vUv.x*34., vUv.y*.75 - uTime*6.));
      float streak = a*.62 + b*.38;
      vec3 c = mix(vec3(.42,.55,.62), vec3(1.05,1.08,1.1), smoothstep(.3,.75,streak));
      gl_FragColor = vec4(c, edge * smoothstep(.05,.6, streak + .25) * .96);`),
    // churning white water: a flat disc or ring, uv = position in the unit circle
    foam: make(plain, `
      float r = length(vUv);
      float n = vn(vUv*7. + vec2(uTime*.6, -uTime*.45)) * .6 + vn(vUv*17. - uTime*1.2) * .4;
      float a = smoothstep(1., .35, r) * smoothstep(.38, .72, n + (1.-r)*.25);
      gl_FragColor = vec4(vec3(.92,.95,.97), a * .9);`),
    // camera-facing puff of spray; its size is the mesh scale
    mist: make(`
      vec4 mvPosition = modelViewMatrix * vec4(0., 0., 0., 1.);
      mvPosition.xy += position.xy * vec2(length(modelMatrix[0].xyz), length(modelMatrix[1].xyz));`, `
      vec2 p = vUv*2. - 1.;
      float n = vn(vUv*4. + vec2(0., -uTime*.8)) * .7 + vn(vUv*9. - vec2(uTime*.3, uTime*1.3)) * .3;
      float a = smoothstep(1., 0., length(p)) * n;
      gl_FragColor = vec4(vec3(.85,.9,.93), a * .55);`),
  };
}

function waterfall(v) {
  const s = cliffShape(v), nx = 10, ny = 44, top = s.top(0), pos = [], uv = [], idx = [];
  const lip = s.front(0, top);
  for (let j = 0; j <= ny; j++) {
    const back = 6, drop = top - 1.2, len = back + drop, l = (len * j) / ny;
    for (let i = 0; i <= nx; i++) {
      const u = i / nx, fall = Math.max(0, l - back), spread = 4.2 * (1 + (fall / drop) * 0.75), x = (u - 0.5) * spread;
      const y = top + 0.12 - fall, z = l < back ? lerp(lip - back, lip + 0.5, l / back) : s.front(Math.max(-4, Math.min(4, x)), y) + 0.55 + 2 * (fall / drop) ** 2;
      pos.push(x, y, z);
      uv.push(u, l);
    }
  }
  for (let j = 0; j < ny; j++) {
    for (let i = 0; i < nx; i++) {
      const a = j * (nx + 1) + i, c = a + nx + 1;
      idx.push(a, c, a + 1, c, c + 1, a + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return { geo: g, foot: s.front(0, 1.5) + 2.4 };
}

// flat ring (inner = 0 for a disc) whose uv is its position in the unit circle
function foamRing(inner) {
  const g = new THREE.RingGeometry(inner, 1, 28, 3);
  const p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i), p.getY(i));
  return g.rotateX(-Math.PI / 2);
}

/* ================================ chunk merging ================================ */
const clamp255 = (v) => (v <= 0 ? 0 : v >= 1 ? 255 : (v * 255 + 0.5) | 0);

// Everything about a piece that does not depend on where it is put, packed once.
function pack(g) {
  const count = g.p.length / 3;
  const uv = new Uint16Array(count * 2), paint = new Uint8Array(count * 4), info = new Int16Array(count * 4), win = new Uint16Array(count * 4);
  for (let i = 0; i < count * 2; i++) uv[i] = g.uv[i] * 65535 + 0.5;
  for (let i = 0; i < count; i++) {
    paint[i * 4] = clamp255(g.c[i * 3]); paint[i * 4 + 1] = clamp255(g.c[i * 3 + 1]); paint[i * 4 + 2] = clamp255(g.c[i * 3 + 2]);
    paint[i * 4 + 3] = g.ao[i];
    info[i * 4] = g.id[i]; info[i * 4 + 3] = g.t[i];
  }
  for (let i = 0; i < count * 4; i++) win[i] = Math.max(0, Math.min(65535, g.w[i] * (65535 / 64) + 0.5));
  return (g.packed = { uv, paint, info, win });
}

// Bakes many placed pieces into one indexed mesh. items: { g, m, color, seed, ground }
function merge(items) {
  let nv = 0, ni = 0;
  for (const { g } of items) { nv += g.p.length / 3; ni += g.idx.length; }
  if (!ni) return null;
  const pos = new Float32Array(nv * 3), nor = new Int8Array(nv * 4), uv = new Uint16Array(nv * 2), paint = new Uint8Array(nv * 4);
  const inst = new Uint8Array(nv * 4), info = new Int16Array(nv * 4), win = new Uint16Array(nv * 4), idx = new Uint32Array(ni);
  const inst32 = new Uint32Array(inst.buffer);
  let v = 0, o = 0;
  for (const { g, m, color = WHITE, seed, ground } of items) {
    const e = m.elements, count = g.p.length / 3, first = v, p = g.p, n = g.n;
    const e0 = e[0], e1 = e[1], e2 = e[2], e4 = e[4], e5 = e[5], e6 = e[6], e8 = e[8], e9 = e[9], e10 = e[10], ex = e[12], ey = e[13], ez = e[14];
    const ix = 1 / (e0 * e0 + e1 * e1 + e2 * e2), iy = 1 / (e4 * e4 + e5 * e5 + e6 * e6), iz = 1 / (e8 * e8 + e9 * e9 + e10 * e10);
    const packed = g.packed || pack(g);
    uv.set(packed.uv, first * 2); paint.set(packed.paint, first * 4); info.set(packed.info, first * 4); win.set(packed.win, first * 4);
    inst32.fill((clamp255(color.r) | (clamp255(color.g) << 8) | (clamp255(color.b) << 16) | 0xff000000) >>> 0, first, first + count);
    for (let i = 0; i < count; i++, v++) {
      const x = p[i * 3], y = p[i * 3 + 1], z = p[i * 3 + 2];
      const py = e1 * x + e5 * y + e9 * z + ey;
      pos[v * 3] = e0 * x + e4 * y + e8 * z + ex; pos[v * 3 + 1] = py; pos[v * 3 + 2] = e2 * x + e6 * y + e10 * z + ez;
      const a = n[i * 3] * ix, b = n[i * 3 + 1] * iy, c = n[i * 3 + 2] * iz;
      const nx = e0 * a + e4 * b + e8 * c, ny = e1 * a + e5 * b + e9 * c, nz = e2 * a + e6 * b + e10 * c;
      const len = 127 / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1);
      nor[v * 4] = nx * len; nor[v * 4 + 1] = ny * len; nor[v * 4 + 2] = nz * len;
      info[v * 4 + 1] = seed; info[v * 4 + 2] = Math.max(-30000, Math.min(30000, (py - ground) * 100));
    }
    for (let i = 0, gi = g.idx; i < gi.length; i++) idx[o++] = first + gi[i];
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2, true));
  geo.setAttribute('paint', new THREE.BufferAttribute(paint, 4, true));
  geo.setAttribute('inst', new THREE.BufferAttribute(inst, 4, true));
  geo.setAttribute('info', new THREE.BufferAttribute(info, 4));
  geo.setAttribute('win', new THREE.BufferAttribute(win, 4, true));
  geo.setIndex(new THREE.BufferAttribute(idx, 1));
  geo.computeBoundingSphere();
  return geo;
}

// soft dark apron where walls meet the ground
function contactShadow(out, it, ctx) {
  const [x0, x1, z0, z1] = it.foot, e = it.m.elements, reach = 1.1;
  const cuts = (a, b) => {
    const n = Math.max(1, Math.ceil((b - a) / 5));
    return [a - reach, ...Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n), b + reach];
  };
  const xs = cuts(x0, x1), zs = cuts(z0, z1), base = out.pos.length / 3;
  for (let j = 0; j < zs.length; j++) {
    for (let i = 0; i < xs.length; i++) {
      const wx = e[0] * xs[i] + e[8] * zs[j] + e[12], wz = e[2] * xs[i] + e[10] * zs[j] + e[14];
      const s = ctx.s0 - wz, d = wx - ctx.roadX(s);
      out.pos.push(wx, ctx.groundY(s, d) + 0.035, wz);
      const inner = i > 0 && i < xs.length - 1 && j > 0 && j < zs.length - 1;
      out.col.push(0, 0, 0, inner ? 0.5 : 0);
    }
  }
  for (let j = 0; j < zs.length - 1; j++) {
    for (let i = 0; i < xs.length - 1; i++) {
      // the middle is hidden under the building
      if (i > 1 && i < xs.length - 3 && j > 1 && j < zs.length - 3) continue;
      const a = base + j * xs.length + i, b = a + 1, c = a + xs.length, d = c + 1;
      out.idx.push(a, c, b, b, c, d);
    }
  }
}

/* ================================= assembly ================================= */
export function initStructures(assets) {
  const signs = initSigns();
  const atlas = makeAtlas(assets.tex), T = atlas.T;
  const { material: kit, uniforms } = kitMaterial(atlas), rock = redStone(), basaltRock = darkStone();
  const scrub = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
  const water = waterMaterials();
  const wire = new THREE.LineBasicMaterial({ color: '#141416', transparent: true, opacity: 0.75 });
  const shade = new THREE.MeshBasicMaterial({
    vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  });

  // buildings are modelled on first use and merged into each chunk
  const defs = {};
  const define = (name, fn, { footprint = true } = {}) => { defs[`st_${name}`] = { fn, footprint }; };
  const many = (name, n, fn) => { for (let i = 0; i < n; i++) define(`${name}${i}`, (e) => fn(T, i, e)); };
  many('med', 4, medHouse);
  many('haus', 3, haussmann);
  many('deco', 3, artDeco);
  many('chalet', 3, chalet);
  // (names of their own: signs.js knows the sizes of the chalets above and hangs their names on them)
  define('farm3', () => chalet(T, 3)); define('mazot', () => mazot(T));
  many('jp', 3, jpHouse);
  many('tokyo', 8, tokyoBuilding);
  many('isle', 6, isHouse);
  many('turf', 2, turfHouse);
  define('kura', () => kura(T)); define('minka', () => minka(T));
  define('moderne0', () => moderne(T, 0)); define('moderne1', () => moderne(T, 1));
  define('garden0', () => gardenWall(T, 0)); define('garden1', () => gardenWall(T, 1));
  define('restanque0', () => restanque(T, 0), { footprint: false }); define('restanque1', () => restanque(T, 1), { footprint: false });
  define('timbur0', () => timburHouse(T, 0)); define('timbur1', () => timburHouse(T, 1));
  define('picket', () => picket(T), { footprint: false }); define('lawn', () => lawn(T), { footprint: false });
  many('annex', 3, annex);
  define('church', () => church(T)); define('barn', () => barn(T)); define('pagoda', () => pagoda(T));
  define('onion', () => onionChurch(T)); define('kirkja0', () => kirkja(T, 0)); define('kirkja1', () => kirkja(T, 1));
  define('fence', () => fence(T), { footprint: false }); define('pole', () => utilityPole(T));
  define('torii', () => roadTorii(T), { footprint: false }); define('seatorii', () => seaTorii(T), { footprint: false });
  define('lantern', () => lantern(T)); define('column', () => column(T));
  define('vend0', () => vending(T, '#c93a32')); define('vend1', () => vending(T, '#e9ecee')); define('vend2', () => vending(T, '#2b5fa8'));
  define('ischurch', () => icelandChurch(T)); define('lighthouse', () => lighthouse(T), { footprint: false });
  for (let i = 0; i < 3; i++) define(`guard${i}`, () => lifeguard(T, i), { footprint: false });
  define('rue0', (e) => haussmann(T, 3, e)); define('rue1', (e) => haussmann(T, 4, e));
  many('block', 3, farBlock); many('mid', 3, farTokyo);
  define('subway', () => subway(T), { footprint: false }); define('cart', () => cart(T)); define('campanile', () => campanile(T));
  define('uminoie', () => beachHouse(T), { footprint: false });
  define('villa', () => villa(T));
  define('teafan', () => teaFan(T), { footprint: false });
  define('steam', () => steamStack(T), { footprint: false });
  define('kiosk', () => kiosk(T)); define('metro', () => metro(T), { footprint: false }); define('wallace', () => wallace(T), { footprint: false });
  define('tank', () => waterTank(T), { footprint: false }); define('antenna', () => antenna(T), { footprint: false });

  const cache = new Map();
  const made = (name, storeys = 0) => {
    const key = storeys ? `${name}|${storeys}` : name;
    let p = cache.get(key);
    if (!p) {
      const { fn, footprint } = defs[name];
      p = fn(storeys);
      if (!footprint) p.foot = null;
      cache.set(key, p);
    }
    return p;
  };

  // Rocks, desert plants and cliffs are only modelled when a scene first asks for one: a destination
  // never does, and the cliffs alone take a quarter of a second.
  const parts = {};
  const part = (name, make, mat) => {
    let pair;
    Object.defineProperty(parts, `st_${name}`, { enumerable: true, configurable: true, get: () => (pair ||= [make(), mat]) });
  };
  for (let i = 0; i < 3; i++) {
    part(`juniper${i}`, () => juniper(i), scrub);
    part(`hoodoo${i}`, () => hoodoo(i), rock);
    part(`stack${i}`, () => seaStack(i), basaltRock);
    part(`basalt${i}`, () => basalt(i), basaltRock);
  }
  part('snag0', () => snag(0), scrub); part('snag1', () => snag(1), scrub);
  part('yucca0', () => yucca(0), scrub); part('yucca1', () => yucca(1), scrub);
  part('pear', () => pricklyPear(), scrub);
  part('butte0', () => butte(0), rock); part('butte1', () => butte(1), rock);
  part('cliff0', () => cliff(0), basaltRock); part('cliff1', () => cliff(1), basaltRock);
  part('cairn0', () => cairn(0), basaltRock); part('cairn1', () => cairn(1), basaltRock);
  part('sinter0', () => sinter(0), basaltRock);
  part('tea0', () => teaRow(0), scrub); part('tea1', () => teaRow(1), scrub);

  const falls = [waterfall(0), waterfall(1)];
  const disc = foamRing(0.001), ring = foamRing(0.45), puffGeo = new THREE.PlaneGeometry(1, 1);
  const sag = Array.from({ length: 9 }, (_, i) => V(i / 8, -2.2 * (i / 8) * (1 - i / 8), 0));

  /* ---------- placement ---------- */
  const slope = (ctx, s) => (ctx.roadX(s + 1) - ctx.roadX(s - 1)) / 2;
  const facing = (ctx, s, side) => (side > 0 ? Math.atan2(-1, -slope(ctx, s)) : Math.atan2(1, slope(ctx, s)));
  const heading = (ctx, s) => -Math.atan(slope(ctx, s));
  const uni = (v) => [v, v, v];
  // lowest ground under a footprint, so nothing floats on slopes
  const footing = (ctx, s, d, r) => Math.min(ctx.groundY(s, d), ctx.groundY(s, d - r), ctx.groundY(s, d + r));

  // stretch along the street so neighbours meet on bends
  const along = (ctx, s) => Math.hypot(1, slope(ctx, s));
  // (s, d) of a point given in the local frame of something placed at (s, d) with rotation rot
  const local = (ctx, s, d, rot, x, z) => {
    const s2 = s - (z * Math.cos(rot) - x * Math.sin(rot));
    return [s2, ctx.roadX(s) + d + x * Math.cos(rot) + z * Math.sin(rot) - ctx.roadX(s2)];
  };
  // how far out the land meets the sea
  const shoreline = (ctx, s) => {
    let d = -18;
    while (d > -48 && ctx.groundY(s, d) > 0) d -= 1;
    return d;
  };

  // water and spray are one-off meshes: they must not throw shadows
  const effect = (ctx, geo, mat, s, d, y, rotY, sx, sy = sx, sz = sx) => {
    const m = new THREE.Mesh(geo, mat);
    m.scale.set(sx, sy, sz);
    m.renderOrder = 2;
    ctx.add(m, s, d, y, rotY);
  };

  // overhead lines from the pole at s to the next one 40 m ahead
  const m1 = new THREE.Matrix4(), m2 = new THREE.Matrix4(), quat = new THREE.Quaternion(), point = V();
  const up = V(0, 1, 0), fwd = V(0, 0, 1);
  const wires = (ctx, s, d) => {
    const next = s + 40, y0 = ctx.roadY(s) - 0.3, y1 = ctx.roadY(next) - 0.3;
    const dx = ctx.roadX(next) - ctx.roadX(s), len = Math.hypot(dx, 40);
    m1.compose(V(ctx.roadX(s) + d, y0, -(s - ctx.s0)), quat.setFromAxisAngle(up, Math.atan2(40, dx)), V(1, 1, 1));
    for (const [off, h] of [[-0.95, 11.1], [-0.5, 11.1], [0.5, 11.1], [0.95, 11.1], [-0.7, 10.45], [0.7, 10.45], [0.1, 8.0]]) {
      m2.compose(V(0, h, off), quat.setFromAxisAngle(fwd, Math.atan2(y1 - y0, len)), V(Math.hypot(len, y1 - y0), 1, 1)).premultiply(m1);
      for (let i = 0; i < sag.length - 1; i++) {
        for (const p of [sag[i], sag[i + 1]]) {
          point.copy(p).applyMatrix4(m2);
          ctx.wireList.push(point.x, point.y, point.z);
        }
      }
    }
  };

  // houses dropped about the countryside must not grow into one another
  const plots = () => {
    const taken = [];
    return (s, d, r) => {
      if (taken.some(([s2, d2, r2]) => Math.hypot(s - s2, d - d2) < r + r2)) return false;
      taken.push([s, d, r]);
      return true;
    };
  };
  const facadeTints = ['#f2ece0', '#e6d5b8', '#c9ced4', '#d8c0ae', '#f4f2ee', '#b9b3aa'].map(C);
  const towerTints = ['#ffffff', '#f1e6d2', '#d7e1ea', '#e9d3c6', '#cfd4d8'].map(C);

  // a high-rise: glazed lobby, shaft, setbacks and something on the roof
  const tower = (ctx, s, d, rot, w, depth, height, y) => {
    const { rnd, put } = ctx, style = Math.floor(rnd() * 4), color = pick(towerTints, rnd());
    put('st_lobby', s, d, { y, rot, scale: [w + 0.3, 4.8, depth + 0.3] });
    put('st_ledge', s, d, { y: y + 4.8, rot, scale: [w + 1, 0.45, depth + 1] });
    const tiers = height > 55 ? [[1, 0.58], [0.76, 0.28], [0.52, 0.14]] : height > 30 ? [[1, 0.72], [0.72, 0.28]] : [[1, 1]];
    let base = y + 5.25;
    for (const [k, part2] of tiers) {
      const h = (height - 5) * part2;
      put(`st_tower${style}`, s, d, { y: base, rot, scale: [w * k, h, depth * k], color });
      put('st_ledge', s, d, { y: base + h, rot, scale: [w * k + 0.7, 0.55, depth * k + 0.7] });
      base += h + 0.55;
    }
    const k = tiers[tiers.length - 1][0], r = rnd();
    // the old stone towers end in a stepped crown and a mast, as New York's do
    if (style === 0 && height > 38) {
      let top = base;
      for (const [f, h] of [[0.62, 3.2], [0.44, 2.6], [0.28, 2.2], [0.12, 2]]) {
        put('st_ledge', s, d, { y: top, rot, scale: [w * k * f, h, depth * k * f] });
        put('st_ledge', s, d, { y: top + h, rot, scale: [w * k * f + 0.6, 0.3, depth * k * f + 0.6] });
        top += h + 0.3;
      }
      put('st_antenna', s, d, { y: top, rot, scale: [0.7, 0.8, 0.7] });
      return;
    }
    put('st_ledge', s - 1.5, d + 1, { y: base, rot, scale: [w * k * 0.35, 1.6 + rnd() * 1.6, depth * k * 0.3] });
    if (height > 45 && r < 0.6) put('st_antenna', s + 1, d, { y: base, rot });
    else if (r < 0.75) put('st_tank', s + 2, d - 1.5, { y: base, rot });
  };

  function usa(ctx, coast, city, hills) {
    const { rnd, put, s0, k } = ctx;
    if (coast > 0) {
      for (let i = 0; i < 4; i++) {
        const s = s0 + 10 + i * 20;
        if (rnd() < coast * 0.85) {
          // no two neighbours the same build or the same paint
          const d = 22 + rnd() * 4, turn = k * 4 + i, order = [0, 3, 1, 2, 4, 0, 1, 3, 2, 4, 1];
          const v = order[((turn % order.length) + order.length) % order.length];
          const name = v < 3 ? `st_deco${v}` : `st_moderne${v - 3}`;
          const paints = ['#f7b6c6', '#aee6d6', '#a6d8f2', '#ffd0a3', '#f8e79c', '#f7f2ea', '#d8c3f0'];
          put(name, s, d, { y: footing(ctx, s, d, 5) + 0.15, rot: facing(ctx, s, 1) + (rnd() - 0.5) * 0.1, color: C(v === 4 ? pick(['#f6e4c4', '#f4d9b8', '#f7efdc'], rnd()) : paints[((turn * 3) % 7 + 7) % 7]) });
        }
        if (rnd() < coast * 0.45) {
          const d = 45 + rnd() * 30, v = Math.floor(rnd() * 3);
          put(`st_deco${v}`, s + 6, d, { y: footing(ctx, s + 6, d, 5), rot: facing(ctx, s, 1) + (rnd() - 0.5) * 0.5, color: C(pick(['#f4d3c2', '#cfe8e2', '#f7f2ea', '#f3dfae'], rnd())) });
        }
      }
      // a lifeguard tower on the sand every couple of hundred metres
      if (coast > 0.75 && k % 2 === 1) {
        const s = s0 + 22 + rnd() * 30, d = -(19 + rnd() * 3);
        put(`st_guard${((k >> 1) % 3 + 3) % 3}`, s, d, { y: ctx.groundY(s, d), rot: facing(ctx, s, 1) + (rnd() - 0.5) * 0.3 });
      }
      // the city across the bay
      if (coast > 0.5 && k % 3 === 0) {
        for (let i = 0; i < 9; i++) {
          const s = s0 + rnd() * 110, d = -(720 + rnd() * 160), style = Math.floor(rnd() * 4);
          const w = 18 + rnd() * 20, h = 20 + rnd() * rnd() * 110;
          put(`st_tower${style}`, s, d, { y: 1.5, scale: [w, h, 18], color: C('#c3c9d4') });
          put('st_ledge', s, d, { y: h + 1.5, scale: [w * 0.55, 3 + rnd() * 8, 10] });
        }
        put('st_ledge', s0 + 60, -800, { y: -1, scale: [190, 3, 200] });
      }
    }
    if (city > 0) {
      // a subway stair on one corner, a food cart further down the block, steam from a street main
      const corner = k % 2 ? 1 : -1;
      if (city > 0.6 && k % 4 === 2) {
        const s = s0 + 17, d = corner * 8.6, y = ctx.roadY(s) - 0.25;
        put('st_steam', s, d, { y, rot: 0 });
        for (let i = 0; i < 3; i++) effect(ctx, puffGeo, water.mist, s + i * 0.25, d + i * 0.2, y + 2.4 + i * 1.15, 0, 1 + i * 0.9, 1.2 + i * 0.8, 1);
      }
      if (city > 0.6 && k % 3 === 1) put('st_subway', s0 + 58, corner * 13.6, { y: ctx.roadY(s0 + 58) - 0.25, rot: heading(ctx, s0 + 58) });
      if (city > 0.6 && k % 3 !== 1) put('st_cart', s0 + 33, -corner * 13.2, { y: ctx.roadY(s0 + 33) - 0.25, rot: facing(ctx, s0 + 33, -corner) });
      for (const side of [-1, 1]) {
        for (let i = 0; i < 4; i++) {
          const s = s0 + 10 + i * 20;
          if (rnd() < city * 0.92) {
            const w = 13 + rnd() * 6, depth = 11 + rnd() * 6, height = 16 + rnd() * rnd() * 68;
            const d = side * (15.5 + depth / 2), y = ctx.roadY(s) - 0.6, rot = facing(ctx, s, side);
            tower(ctx, s, d, rot, w, depth, height, y);
          }
          if (rnd() < city * 0.7) {
            const d = side * (45 + rnd() * 100);
            tower(ctx, s + rnd() * 10, d, facing(ctx, s, side), 16 + rnd() * 10, 14 + rnd() * 10, 30 + rnd() * rnd() * 90, ctx.roadY(s) - 1);
          }
        }
      }
    }
    if (hills > 0) {
      // junipers stand well apart, as they do where water is scarce
      for (let i = 0; i < 10; i++) {
        const side = rnd() < 0.5 ? -1 : 1, s = s0 + rnd() * 80, d = side * (11.5 + rnd() ** 1.6 * 60);
        if (rnd() < hills) put(`st_juniper${Math.floor(rnd() * 3)}`, s, d, { rot: rnd() * 6.3, scale: uni(0.65 + rnd() * 0.6), sink: 0.1 });
      }
      if (rnd() < hills * 0.45) put(`st_snag${Math.floor(rnd() * 2)}`, s0 + rnd() * 80, (rnd() < 0.5 ? -1 : 1) * (10.8 + rnd() * 9), { rot: rnd() * 6.3, scale: uni(0.8 + rnd() * 0.45), sink: 0.1 });
      for (let i = 0; i < 22; i++) {
        const s = s0 + rnd() * 80, d = (rnd() < 0.5 ? -1 : 1) * (9.8 + rnd() * 15), kind = rnd();
        if (rnd() < hills) put(kind < 0.65 ? `st_yucca${kind < 0.45 ? 0 : 1}` : 'st_pear', s, d, { rot: rnd() * 6.3, scale: uni(0.8 + rnd() * 0.8), sink: 0.06 });
      }
      // pinnacles on the canyon floor and along the rim
      for (let i = 0; i < 2; i++) {
        const s = s0 + rnd() * 80, side = rnd() < 0.5 ? -1 : 1;
        if (rnd() < hills * 0.6) {
          const size = 0.4 + rnd() * 0.45, d = side * (15 + size * 4 + rnd() * 8);
          put(`st_hoodoo${Math.floor(rnd() * 3)}`, s, d, { rot: rnd() * 6.3, scale: uni(size), sink: 1 });
        }
      }
      // further off, broad knobs and fins of rock in twos and threes (a row of like pillars looks planted)
      for (let i = 0; i < 2; i++) {
        const s = s0 + rnd() * 80, d = (rnd() < 0.5 ? -1 : 1) * (60 + rnd() * 85);
        if (rnd() >= hills * 0.8) continue;
        for (let j = 0; j < 1 + Math.floor(rnd() * 3); j++) {
          const big = 1.1 + rnd() * 1.3;
          put(`st_hoodoo${Math.floor(rnd() * 3)}`, s + j * (4 + rnd() * 5), d + (rnd() - 0.5) * 9, {
            rot: rnd() * 6.3, scale: [big * (1.1 + rnd()), big * (0.45 + rnd() * 0.65), big * (0.9 + rnd() * 0.6)], sink: 2.5 + rnd() * 3,
          });
        }
      }
      if (k % 4 === 0 && rnd() < hills) {
        const side = k % 8 === 0 ? 1 : -1, s = s0 + 40, d = side * (170 + rnd() * 130), w = 30 + rnd() * 30;
        put(`st_butte${rnd() < 0.5 ? 0 : 1}`, s, d, { rot: rnd() * 6.3, scale: [w, 45 + rnd() * 40, w * (0.7 + rnd() * 0.6)], sink: 8 });
      }
    }
  }

  function europe(ctx, coast, city, hills) {
    const { rnd, put, s0, k } = ctx;
    if (coast > 0) {
      const walls = ['#f6f1e4', '#e9bb72', '#d9967a', '#f1dcb2', '#f4d491', '#e7a98d', '#c4d3dd', '#f8f4ea'];
      const homes = [];
      for (const [row, chance, gap] of [[16.5, 0.6, 12], [30, 0.65, 11], [45, 0.6, 11], [63, 0.5, 12], [90, 0.35, 16]]) {
        for (let s = s0 + (row % 7); s < s0 + 80; s += gap) {
          if (rnd() < coast * chance) {
            const d = row + rnd() * 6, v = Math.floor(rnd() * 4), sj = s + rnd() * 3;
            // a villa among the village houses now and then, set a little further back
            const grand = noise1(sj * 0.737 + row) < 0.12 && row > 20;
            put(grand ? 'st_villa' : `st_med${v}`, sj, d + (grand ? 1.5 : 0), { y: footing(ctx, sj, d, 3.5) + (grand ? 0.2 : 0.4), rot: facing(ctx, sj, 1) + (rnd() - 0.5) * 0.55, color: C(pick(walls, rnd())) });
            homes.push([sj, d]);
          }
        }
      }
      // nobody lives on bare grass: a garden wall before the front houses that stand back from the
      // pavement, and terraces cut into the slope between the upper ones
      for (const [sj, d] of homes) {
        if (d < 18.6 || d > 23 || noise1(sj * 1.91) > 0.9) continue;
        const at = d - 5.3;
        put(`st_garden${noise1(sj * 2.3) < 0.5 ? 0 : 1}`, sj, at, { y: ctx.groundY(sj, at), rot: facing(ctx, sj, 1) });
      }
      for (const [j, row] of [26, 39, 55].entries()) {
        for (let s = s0 + 6 + j * 4; s < s0 + 80; s += 12.4) {
          const d = row + (noise1(s * 0.131 + j) - 0.5) * 3;
          if (noise1(s * 0.577 + j * 9) > coast * 0.55 || homes.some(([hs, hd]) => Math.abs(hs - s) < 11 && Math.abs(hd - d) < 6)) continue;
          put(`st_restanque${(j + Math.floor(s / 12)) % 2}`, s, d, { y: ctx.groundY(s, d) - 0.1, rot: facing(ctx, s, 1) });
        }
      }
      // the village bell tower up the slope
      if (k % 7 === 2 && coast > 0.6) {
        const s = s0 + 30 + rnd() * 20, d = 40 + rnd() * 18;
        put('st_campanile', s, d, { y: footing(ctx, s, d, 2) + 0.2, rot: facing(ctx, s, 1) + (rnd() - 0.5) * 0.5 });
      }
      if (k % 9 === 4 && coast > 0.6) {
        const s = s0 + 40, d = -(33 + rnd() * 5);
        put('st_basalt1', s, d, { y: 0.1, scale: [1, 0.55, 1.3], rot: heading(ctx, s) });
        put('st_lighthouse', s, d, { y: 2, rot: facing(ctx, s, -1) });
        effect(ctx, ring, water.foam, s, d, 0.15, 0, 12);
      }
    }
    if (city > 0) {
      const stone = ['#f3ead6', '#ece0c6', '#f7f1e3', '#e4d8c2', '#fbf8f0', '#d9cfbf', '#f1e2c4'];
      for (const side of [-1, 1]) {
        for (let i = 0; i < 5; i++) {
          const s = s0 + 8 + i * 16;
          if (rnd() < city * 0.97) {
            const other = noise1(s * 0.713 + side * 3.1);
            const name = other < 0.13 ? 'st_rue0' : other < 0.3 ? 'st_rue1' : `st_haus${Math.floor(rnd() * 3)}`;
            put(name, s, side * 22.5, { y: ctx.roadY(s) - 0.25, rot: facing(ctx, s, side), scale: [along(ctx, s), 0.96 + rnd() * 0.08, 1], color: C(pick(stone, rnd())) });
          }
          if (rnd() < city * 0.55) {
            put(`st_block${Math.floor(rnd() * 3)}`, s + 5, side * (50 + rnd() * 24), { y: ctx.roadY(s) - 1, rot: facing(ctx, s, side) + (rnd() < 0.3 ? Math.PI / 2 : 0), color: C(pick(stone, rnd())) });
          }
          if (rnd() < city * 0.3) put(`st_block${Math.floor(rnd() * 3)}`, s, side * (95 + rnd() * 60), { y: ctx.roadY(s) - 1, rot: rnd() * 6.3, color: C(pick(stone, rnd())) });
        }
      }
      for (let i = 0; i < 2; i++) {
        const s = s0 + 20 + i * 40, side = rnd() < 0.5 ? -1 : 1;
        if (rnd() < city * 0.45) put('st_column', s + 5, side * 13.6, { y: ctx.roadY(s) - 0.25, rot: rnd() * 6.3 });
      }
      // a newsstand, a metro stair or a drinking fountain further along
      const side = k % 2 ? 1 : -1;
      if (city > 0.6 && k % 3 === 0) put('st_kiosk', s0 + 39, side * 13.5, { y: ctx.roadY(s0 + 39) - 0.25, rot: facing(ctx, s0 + 39, side) });
      else if (city > 0.6 && k % 5 === 1) put('st_metro', s0 + 40, side * 13.9, { y: ctx.roadY(s0 + 40) - 0.25, rot: heading(ctx, s0 + 40) });
      else if (city > 0.6 && k % 4 === 2) put('st_wallace', s0 + 37, side * 13.4, { y: ctx.roadY(s0 + 37) - 0.25, rot: rnd() * 6.3 });
    }
    if (hills > 0) {
      const free = plots();
      const chapel = k % 9 === 2 && rnd() < hills ? [s0 + 40, (k % 2 ? -1 : 1) * (30 + rnd() * 14)] : null;
      if (chapel) free(chapel[0], chapel[1], 10);
      for (let i = 0; i < 9; i++) {
        const s = s0 + rnd() * 80, side = rnd() < 0.5 ? -1 : 1, d = side * (17 + rnd() ** 1.4 * 62);
        if (rnd() < hills * 0.55) {
          const kind = pick(['chalet0', 'chalet0', 'chalet1', 'chalet1', 'chalet2', 'chalet2', 'farm3', 'mazot'], rnd());
          if (!free(s, d, kind === 'farm3' ? 9 : kind === 'mazot' ? 4 : 7.5)) continue;
          put(`st_${kind}`, s, d, { y: footing(ctx, s, d, 4) + 0.35, rot: facing(ctx, s, side) + (rnd() - 0.5) * (kind === 'mazot' ? 2.4 : 0.7), color: C(pick(['#ffffff', '#e8d6c4', '#c9b3a2', '#f4e2cc', '#d9d2cc', '#ffd9b0'], rnd())) });
        }
      }
      if (rnd() < hills * 0.22) {
        const side = rnd() < 0.5 ? -1 : 1, s = s0 + rnd() * 80, d = side * (22 + rnd() * 30);
        if (free(s, d, 8)) put('st_barn', s, d, { y: footing(ctx, s, d, 5) + 0.2, rot: facing(ctx, s, side) + (rnd() - 0.5), color: C('#cdb9a6') });
      }
      if (chapel) {
        const [s, d] = chapel;
        put(((k - 2) / 9) % 2 ? 'st_onion' : 'st_church', s, d, { y: footing(ctx, s, d, 7) + 0.4, rot: facing(ctx, s, Math.sign(d)) * 0.75 });
      }
      for (const side of [-1, 1]) {
        for (let s = s0 + 2; s < s0 + 80; s += 4) {
          if ((k + Math.floor((s - s0) / 20) + (side > 0 ? 0 : 1)) % 3 && hills > 0.5) {
            put('st_fence', s, side * 10.3, { y: ctx.roadY(s) - 0.3, rot: heading(ctx, s) + Math.PI / 2 });
          }
        }
      }
    }
  }

  function japan(ctx, coast, city, hills) {
    const { rnd, put, s0, k } = ctx;
    const walls = ['#eeeae0', '#ddceb4', '#bdc3c8', '#9d8a76', '#aebdca', '#f6f3ec', '#8b7260'];
    const free = plots();
    const houses = (s, d, side, chance, y, country = 0) => {
      if (rnd() < chance && (!country || free(s, d, 7))) {
        // a storehouse here and there; out in the country the old thatched houses still stand
        const other = noise1(s * 0.913 + d * 0.37);
        const name = other < 0.1 ? 'st_kura' : other < 0.1 + country ? 'st_minka' : `st_jp${Math.floor(rnd() * 3)}`;
        put(name, s, d, { y: y ?? footing(ctx, s, d, name === 'st_minka' ? 5 : 4) + 0.3, rot: facing(ctx, s, side) + (rnd() - 0.5) * (name === 'st_jp0' ? 0.25 : 0.7), color: C(pick(walls, rnd())) });
      }
    };
    const poles = (side) => {
      for (const s of [s0 + 6, s0 + 46]) {
        put('st_pole', s, side * 10.25, { y: ctx.roadY(s) - 0.3, rot: heading(ctx, s) });
        wires(ctx, s, side * 10.25);
      }
    };
    if (coast > 0) {
      for (let i = 0; i < 6; i++) {
        const s = s0 + 7 + i * 13.4;
        houses(s, 17.5 + rnd() * 3, 1, coast * 0.7);
        houses(s + 4, 31 + rnd() * 8, 1, coast * 0.6);
        houses(s + 8, 48 + rnd() * 22, 1, coast * 0.4);
      }
      if (rnd() < coast) poles(1);
      if (k % 3 === 1 && coast > 0.75) {
        const s = s0 + 20 + rnd() * 40, d = -(18 + rnd() * 2.5);
        put('st_uminoie', s, d, { y: ctx.groundY(s, d) + 0.1, rot: facing(ctx, s, 1) + (rnd() - 0.5) * 0.3 });
      }
      if (k % 8 === 3 && coast > 0.6) {
        const s = s0 + 40, d = -(40 + rnd() * 8);
        const rot = heading(ctx, s) + 0.25;
        put('st_seatorii', s, d, { y: 0.4, rot });
        for (const x of [-6.2, 6.2]) effect(ctx, ring, water.foam, ...local(ctx, s, d, rot, x, 0), 0.14, 0, 2.6);
      }
    }
    if (city > 0) {
      const walls2 = ['#e8e5de', '#cdbcab', '#a5adb4', '#bfa68f', '#f2f0ea', '#8a9098', '#d8b9a8'];
      const widths = [7.2, 9, 5.8, 8.2, 10, 6.4, 7.8, 9.4];
      for (const side of [-1, 1]) {
        let s = s0;
        for (let guard = 0; guard < 16; guard++) {
          const v = Math.floor(rnd() * 8), w = widths[v];
          if (s + w > s0 + 80.5) break;
          if (rnd() < city) {
            put(`st_tokyo${v}`, s + w / 2, side * 20.2, { y: ctx.roadY(s) - 0.2, rot: facing(ctx, s + w / 2, side), scale: [along(ctx, s + w / 2), 1, 1], color: C(pick(walls2, rnd())) });
            if (rnd() < city * 0.18) put(`st_vend${Math.floor(rnd() * 3)}`, s + w * 0.3, side * 14.35, { y: ctx.roadY(s) - 0.22, rot: facing(ctx, s, side) });
          }
          s += w + 0.25;
        }
        for (let i = 0; i < 4; i++) {
          if (rnd() < city * 0.7) {
            const s2 = s0 + 10 + i * 20, d = side * (36 + rnd() * 26);
            put(`st_mid${Math.floor(rnd() * 3)}`, s2, d, { y: ctx.roadY(s2) - 0.5, rot: facing(ctx, s2, side), scale: [1.25, 1.1 + rnd() * 0.45, 1], color: C(pick(walls2, rnd())) });
          }
          if (rnd() < city * 0.55) {
            const s2 = s0 + rnd() * 80, d = side * (75 + rnd() * 80);
            tower(ctx, s2, d, facing(ctx, s2, side), 14 + rnd() * 10, 14 + rnd() * 8, 35 + rnd() * rnd() * 80, ctx.roadY(s2) - 1);
          }
        }
        if (rnd() < city) poles(side);
      }
    }
    if (hills > 0) {
      for (let s = s0 + 6; s < s0 + 80; s += 13) {
        for (const side of [-1, 1]) {
          if (rnd() < hills * 0.65) put('st_lantern', s + (side > 0 ? 0 : 6), side * 10.35, { y: ctx.roadY(s) - 0.28, rot: facing(ctx, s, side) });
        }
      }
      if (hills > 0.6) {
        // one great gate over the approach to the mountain shrine; rows of gates belong to footpaths
        if (k % 17 === 6) put('st_torii', s0 + 40, 0, { y: ctx.roadY(s0 + 40) - 0.1, rot: heading(ctx, s0 + 40), scale: [1.05, 1.1, 1.1] });
      }
      if (k % 11 === 4 && rnd() < hills) {
        const side = k % 2 ? -1 : 1, s = s0 + 40, d = side * (36 + rnd() * 16);
        put('st_pagoda', s, d, { y: footing(ctx, s, d, 4) + 0.6, rot: facing(ctx, s, side) });
      }
      // tea grows in long clipped rows that follow the lie of the land
      if (k % 3 === 1 && hills > 0.6) {
        const side = k % 2 ? 1 : -1, near = 16 + rnd() * 5, rows = 6 + Math.floor(rnd() * 4);
        for (let r = 0; r < rows; r++) free(s0 + 40, side * (near + r * 2.1), 1);
        for (let dz = -30; dz <= 30; dz += 10) free(s0 + 40 + dz, side * (near + rows), rows);
        for (let r = 0; r < rows; r++) {
          const d = side * (near + r * 2.1), tea = `st_tea${r % 2}`;
          for (let seg = 0; seg < 7; seg++) {
            const s = s0 + 6 + seg * 10, y0 = ctx.groundY(s - 5, d), y1 = ctx.groundY(s + 5, d);
            put(tea, s, d, { y: (y0 + y1) / 2 - 0.08, rot: heading(ctx, s), tilt: Math.atan((y1 - y0) / 10) });
          }
        }
        for (const [ds, dd] of [[16, 3], [44, 9], [66, 2]]) put('st_teafan', s0 + ds, side * (near + dd), { y: ctx.groundY(s0 + ds, side * (near + dd)), rot: rnd() * 6.3 });
      }
      for (let i = 0; i < 3; i++) {
        const side = rnd() < 0.5 ? -1 : 1, s = s0 + 12 + i * 27, d = side * (19 + rnd() * 30);
        houses(s, d, side, hills * 0.3, undefined, 0.6);
      }
    }
  }

  function iceland(ctx, coast, city, hills) {
    const { rnd, put, s0, k } = ctx;
    if (coast > 0) {
      for (let i = 0; i < 2; i++) {
        const s = s0 + 20 + i * 40 + rnd() * 10;
        if (rnd() < coast * 0.5) {
          const d = -(19 + rnd() * 9);
          put(`st_basalt${Math.floor(rnd() * 3)}`, s, d, { rot: facing(ctx, s, -1) + (rnd() - 0.5) * 0.6, scale: uni(0.55 + rnd() * 0.55), sink: 0.2 });
        }
      }
      if (rnd() < coast * 0.55) {
        const s = s0 + rnd() * 80, d = -(55 + rnd() * rnd() * 150), v = Math.floor(rnd() * 3), size = 0.8 + rnd() * 0.7;
        for (let j = 0; j < 1 + Math.floor(rnd() * 3); j++) {
          const sj = s + j * 9, dj = d - j * 6, k2 = size * (1 - j * 0.25);
          put(`st_stack${(v + j) % 3}`, sj, dj, { y: -2, rot: rnd() * 6.3, scale: uni(k2) });
          effect(ctx, ring, water.foam, sj, dj, 0.14, 0, 9.5 * k2);
        }
      }
      // surf breaking on the black sand
      for (let i = 0; i < 4; i++) {
        const s = s0 + 10 + i * 20;
        if (coast > 0.6) effect(ctx, disc, water.foam, s, shoreline(ctx, s) - 0.5, 0.12, heading(ctx, s), 3.2, 1, 13);
      }
      if (k % 5 === 2 && rnd() < coast) {
        const s = s0 + 40, d = 46 + rnd() * 22;
        put('st_cliff1', s, d, { y: footing(ctx, s, d, 8) - 2, rot: facing(ctx, s, 1), scale: [1, 0.7, 0.8] });
      }
    }
    if (city > 0) {
      // the painted tin of the old town: mostly pale, with the strong colours between; a street is
      // walked through this list in order, so two reds or two darks never stand side by side
      const walls = ['#f1efe8', '#c24a3c', '#e8d9a8', '#4d7fb0', '#f4f2ec', '#e8b53e', '#b8ccd4', '#4f8a64', '#efe6d2', '#59646e', '#d8825a', '#cfdcd0', '#8c3a32', '#a9c3d8'];
      for (const side of [-1, 1]) {
        // The street itself: no two plots the same. Some houses all but touch, others leave a yard
        // behind a picket fence or a whole gap to see the hills through; the building line wanders.
        let at = s0 + rnd() * 3.5, set = 0, painted = k * 5 + (side > 0 ? 7 : 0);
        for (let guard = 0; guard < 12 && at < s0 + 79; guard++) {
          const pickKind = rnd();
          const kind = pickKind < 0.19 ? 0 : pickKind < 0.36 ? 1 : pickKind < 0.52 ? 2 : pickKind < 0.66 ? 3
            : pickKind < 0.7 ? 4 : pickKind < 0.74 ? 5 : pickKind < 0.87 ? 6 : 7;
          const name = kind === 6 ? 'st_timbur0' : kind === 7 ? 'st_timbur1' : `st_isle${kind}`;
          const wide = [7.6, 9.4, 6.8, 8.2, 9.4, 8.2, 8.6, 7][kind];
          const turned = kind < 4 && rnd() < 0.14; // gable to the street
          const along2 = turned ? 7 : wide;
          if (rnd() < 0.35) set = rnd() < 0.55 ? rnd() * 1.2 : 2 + rnd() * 3.5;
          const sj = at + along2 / 2, d = side * (18.6 + set + (turned ? (wide - 7) / 2 : 0));
          painted += 1 + (rnd() < 0.3 ? 2 : 0);
          const c = ((painted % walls.length) + walls.length) % walls.length;
          if (rnd() < city * 0.94) {
            put(name, sj, d, { y: ctx.roadY(sj) - 0.3, rot: facing(ctx, sj, side) + (turned ? (rnd() < 0.5 ? 1 : -1) * Math.PI / 2 : 0) + (rnd() - 0.5) * 0.09, scale: [1, 0.93 + rnd() * 0.16, 1], color: C(walls[c]) });
            if (set > 1.8) {
              // a front yard behind the fence
              put('st_picket', sj, side * 17.8, { y: ctx.roadY(sj) - 0.28, rot: facing(ctx, sj, side) });
              const depth = set - 1.6;
              put('st_lawn', sj, side * (17.8 + depth / 2), { y: ctx.roadY(sj) - 0.27, rot: facing(ctx, sj, side), scale: [along2 / 8, 1, depth / 6] });
            }
          }
          const room = rnd();
          const gap = room < 0.3 ? 0.35 + rnd() * 0.8 : room < 0.78 ? 1.7 + rnd() * 2.6 : 5.5 + rnd() * 5;
          // grass in the gaps between the houses
          if (gap > 2.4) put('st_lawn', at + along2 + gap / 2, side * 21.5, { y: ctx.roadY(sj) - 0.27, rot: facing(ctx, sj, side), scale: [(gap - 0.5) / 8, 1, 1.25] });
          at += along2 + gap;
        }
        // the slopes behind fill up unevenly too
        for (const [row, count, chance] of [[31, 7, 0.62], [47, 6, 0.55], [66, 5, 0.45], [90, 5, 0.35]]) {
          for (let i = 0; i < count; i++) {
            const sj = s0 + ((i + rnd() * 0.85) * 80) / count;
            if (rnd() >= city * chance) continue;
            const kind = Math.floor(rnd() * 6), name = kind === 4 ? 'st_timbur0' : kind === 5 ? 'st_timbur1' : `st_isle${kind}`;
            const d = side * (row + rnd() * 9 - 2);
            if (rnd() < 0.75) put('st_lawn', sj + rnd() * 4 - 2, d, { y: ctx.roadY(sj) - 0.28 + rnd() * 0.01, rot: facing(ctx, sj, side), scale: [1.1 + rnd() * 0.5, 1, 1.3 + rnd() * 0.6] });
            put(name, sj, d, { y: ctx.roadY(sj) - 0.3, rot: facing(ctx, sj, side) + (rnd() < 0.3 ? Math.PI / 2 : 0) + (rnd() - 0.5) * 0.6, scale: [1, 0.92 + rnd() * 0.2, 1], color: C(walls[Math.floor(rnd() * walls.length)]) });
          }
        }
      }
      if (k % 9 === 5 && rnd() < city) {
        const side = k % 2 ? -1 : 1, s = s0 + 40;
        put('st_ischurch', s, side * 68, { y: ctx.roadY(s) - 0.3, rot: facing(ctx, s, side) * 0.7 });
      }
    }
    if (hills > 0) {
      if (k % 4 === 1 && rnd() < hills) {
        const side = k % 8 === 1 ? 1 : -1, v = k % 3 === 0 ? 1 : 0, s = s0 + 40, d = side * (44 + rnd() * 14);
        const y = footing(ctx, s, d - side * 6, 3) - 1.5, rot = facing(ctx, s, side) - side * 0.35;
        put(`st_cliff${v}`, s, d, { y, rot });
        for (const [x, z, sx, sy] of [[-33, -8, 0.9, 0.72], [34, -10, 1, 0.6], [-62, -14, 0.8, 0.45]]) {
          const [s2, d2] = local(ctx, s, d, rot, x, z);
          put(`st_cliff${1 - v}`, s2, d2, { y: y - 1.5, rot: rot + x * 0.004, scale: [sx, sy, 0.9] });
        }
        const { geo, foot } = falls[v];
        effect(ctx, geo, water.fall, s, d, y, rot, 1);
        const [fs, fd] = local(ctx, s, d, rot, 0, foot);
        const gy = Math.max(y + 1.4, ctx.groundY(fs, fd) + 0.1);
        effect(ctx, disc, water.foam, fs, fd, gy + 0.1, 0, 7);
        for (const [dx, h, size] of [[-2.5, 2, 9], [2.5, 1.5, 8], [0, 3.5, 12]]) {
          effect(ctx, puffGeo, water.mist, fs + dx, fd - side * 0.5, gy + h, 0, size, size * 0.75, 1);
        }
      } else if (k % 4 === 3 && rnd() < hills) {
        const side = k % 8 === 3 ? -1 : 1, s = s0 + 40, d = side * (60 + rnd() * 30);
        put('st_cliff1', s, d, { y: footing(ctx, s, d, 8) - 3, rot: facing(ctx, s, side), scale: [1.4, 1, 1] });
      }
      // a country church alone on the plain
      if (k % 13 === 9 && hills > 0.6) {
        const side = k % 2 ? 1 : -1, s = s0 + 45, d = side * (30 + rnd() * 16);
        put(`st_kirkja${(k % 26 === 9) ? 0 : 1}`, s, d, { y: footing(ctx, s, d, 4) + 0.3, rot: facing(ctx, s, side) + (rnd() - 0.5) * 0.9 });
        for (let i = -2; i <= 2; i++) put('st_picket', s + i * 4, d - side * 9, { y: ctx.groundY(s + i * 4, d - side * 9), rot: heading(ctx, s) + Math.PI / 2 });
      }
      if (k % 5 === 3 && rnd() < hills) {
        const side = k % 2 ? -1 : 1, s = s0 + 20, d = side * (21 + rnd() * 10);
        put(`st_turf${rnd() < 0.6 ? 0 : 1}`, s, d, { y: footing(ctx, s, d, 5) + 0.3, rot: facing(ctx, s, side) + (rnd() - 0.5) * 0.5 });
      }
      // a geothermal field now and then: stained crust and steam leaning with the wind
      if (k % 6 === 2 && hills > 0.6) {
        const side = k % 12 === 2 ? -1 : 1, s = s0 + 30, d = side * (24 + rnd() * 18);
        for (const [ds, dd, size] of [[0, 0, 1], [13, side * 7, 0.65], [-9, side * 11, 0.5]]) {
          put('st_sinter0', s + ds, d + dd, { rot: rnd() * 6.3, scale: [size * 1.3, size * 1.1, size], sink: 0.15 });
          const y = ctx.groundY(s + ds, d + dd);
          for (let i = 0; i < 4; i++) effect(ctx, puffGeo, water.mist, s + ds + i * 0.6, d + dd + i * i * 0.45 * side, y + 1.6 + i * i * 0.9 + i * 1.1, 0, (3 + i * 2.6) * size, (2.8 + i * 2.2) * size, 1);
        }
      }
      for (let s = s0 + 8; s < s0 + 80; s += 16) {
        if (rnd() < hills * 0.3) put(`st_cairn${rnd() < 0.5 ? 0 : 1}`, s + rnd() * 6, (rnd() < 0.5 ? -1 : 1) * (10.6 + rnd() * 5), { rot: rnd() * 6.3, scale: uni(0.8 + rnd() * 0.6), sink: 0.15 });
      }
    }
  }

  const regions = { usa, europe, japan, iceland };
  const stand = new THREE.Object3D();

  return {
    parts,
    setNight(night) {
      signs.setNight(night);
      kit.emissiveIntensity = 0.03 + night * 1.5;
      uniforms.uNight.value = night;
      water.shared.uNight.value = night;
    },
    populate(ctx) {
      const [coast, city, hills] = ctx.weights.map((w) => Math.min(1, Math.max(0, (w - 0.35) / 0.55)));
      const bodies = [], details = [], shadow = { pos: [], col: [], idx: [] };

      // buildings are collected here and merged; everything else is instanced by the world
      const last = new Map(); // the house before this one, on each side and row
      const put = (name, s, d, opts = {}) => {
        const shaft = name.startsWith('st_tower'), lobby = name === 'st_lobby', ledge = name === 'st_ledge';
        if (!shaft && !lobby && !ledge && !defs[name]) return ctx.put(name, s, d, opts);
        const { y, rot = 0, scale = [1, 1, 1], color, sink = 0 } = opts;
        const floor = ctx.groundY(s, d);
        stand.position.set(ctx.roadX(s) + d, (y ?? floor) - sink, -(s - ctx.s0));
        stand.rotation.set(0, rot, 0);
        const sized = shaft || lobby || ledge;
        stand.scale.set(...(sized ? [1, 1, 1] : scale));
        stand.updateMatrix();
        const m = stand.matrix.clone(), seed = Math.floor(noise1(s * 1.37 + d * 0.71) * 997);
        const pre = shaft ? prefab(towerShaft(T, Number(name.slice(8)), ...scale), false)
          : lobby ? prefab(towerLobby(T, ...scale, Math.abs(d) - scale[2] / 2 < 24), false)
            : ledge ? prefab(ledgeBox(T, ...scale), false) : null;
        // no two neighbours alike: the other height when the last one here was this very build
        let storeys = 0;
        if (!pre && OTHER_HEIGHT[name]) {
          const row = `${Math.sign(d)}|${Math.round(Math.abs(d) / 14)}`, before = last.get(row);
          const alt = noise1(s * 2.11 + d * 1.37) < 0.45 ? OTHER_HEIGHT[name] : 0;
          storeys = before === `${name}|${alt}` ? OTHER_HEIGHT[name] - alt : alt;
          last.set(row, `${name}|${storeys}`);
        }
        const built = pre || made(name, storeys);
        // weathering is measured from the foot of a building, not of each stacked part
        const ground = shaft || ledge ? floor : stand.position.y;
        const place = (what, at) => {
          bodies.push({ g: what.base, ao: what.base.ao, m: at, color, seed, ground });
          if (what.detail.idx.length && Math.abs(d) < (pre ? 80 : 34)) details.push({ g: what.detail, ao: what.detail.ao, m: at, color, seed, ground });
          if (what.foot && !shaft && !ledge && Math.abs(d) < 120 && floor > -0.5 && stand.position.y - floor < 1.6) {
            contactShadow(shadow, { foot: what.foot, m: at }, ctx);
          }
        };
        place(built, m);
        const lean = LEAN_TO.find(([re]) => re.test(name));
        if (lean && built.foot && Math.abs(d) < 75 && noise1(s * 5.3 + d * 0.9) < lean[2]) {
          const other = made(lean[1]), side = noise1(s * 3.7 + d) < 0.5 ? -1 : 1;
          const [x0, x1, z0, z1] = built.foot, [a0, a1] = other.foot || [-1.4, 1.4];
          const x = side < 0 ? x0 - a1 + 0.1 : x1 - a0 - 0.1;
          place(other, m.clone().multiply(new THREE.Matrix4().makeTranslation(x, 0, z0 + 2.2 + noise1(s + d * 7) * Math.max(0, z1 - z0 - 5.5))));
        }
        return undefined;
      };

      const gathered = { ...ctx, put, wireList: [] };
      const dressed = signs.begin(gathered);
      regions[ctx.region]?.(dressed, coast, city, hills);
      dressed.end();

      const geometries = [];
      // chunk-local coordinates: the chunk group itself sits at the chunk's start
      const attach = (object) => ctx.add(object, ctx.s0, -ctx.roadX(ctx.s0), 0, 0);
      let group = null;
      const solid = (geo, material) => {
        const mesh = new THREE.Mesh(geo, material);
        mesh.receiveShadow = true;
        mesh.castShadow = material === kit;
        geometries.push(geo);
        return mesh;
      };

      const body = merge(bodies);
      if (body) { const mesh = solid(body, kit); attach(mesh); group = mesh.parent; }
      const clutter = merge(details);
      if (clutter) { // small parts are skipped for chunks far down the road
        const mid = ctx.s0 + ctx.length / 2, x = ctx.roadX(mid), y = ctx.roadY(mid);
        const mesh = solid(clutter, kit), lod = new THREE.LOD();
        mesh.position.set(-x, -y, ctx.length / 2);
        lod.addLevel(mesh, 0);
        lod.addLevel(new THREE.Object3D(), 190);
        ctx.add(lod, mid, 0, y, 0);
        group = lod.parent;
      }
      if (shadow.idx.length) {
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(shadow.pos, 3));
        geo.setAttribute('color', new THREE.Float32BufferAttribute(shadow.col, 4));
        geo.setIndex(shadow.idx);
        const mesh = solid(geo, shade);
        mesh.renderOrder = 1;
        attach(mesh);
        group = mesh.parent;
      }
      if (gathered.wireList.length) {
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(gathered.wireList, 3));
        geometries.push(geo);
        const lines = new THREE.LineSegments(geo, wire);
        attach(lines);
        group = lines.parent;
      }
      // the world removes the chunk group when it scrolls away
      group?.addEventListener('removed', () => geometries.forEach((g) => g.dispose()));
    },
  };
}
