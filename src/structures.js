// Man-made and regional scenery beside the road: houses, towers, rocks, water and signs.
// Buildings are modelled from small pieces that all share one painted atlas, so each
// building type is a single draw call with real window recesses, balconies and roofs.
import * as THREE from 'three';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const C = (hex) => new THREE.Color(hex);
const WHITE = C('#ffffff');
const noise1 = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const rng = (seed) => { let n = seed * 7.31 + 1.7; return () => noise1(n += 1.37); };
const pick = (list, r) => list[Math.min(list.length - 1, Math.floor(r * list.length))];
const lerp = (a, b, t) => a + (b - a) * t;

/* ================================ texture atlas ================================ */
const ATLAS = 2048, TILE = 256;
const AUX = (tint, rough, metal) => `rgb(${tint},${rough},${metal})`; // tintable, roughness, metalness
const JP = '"Hiragino Kaku Gothic ProN","Yu Gothic","Meiryo","Noto Sans JP",IPAGothic,sans-serif';

function canvas(size) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  return [c, c.getContext('2d')];
}

function speckle(g, w, h, count, light, dark, seed, size = 2) {
  const r = rng(seed);
  for (let i = 0; i < count; i++) {
    g.fillStyle = r() < 0.5 ? light : dark;
    g.fillRect(r() * w, r() * h, 1 + r() * size, 1 + r() * size);
  }
}

const H_SIGNS = [
  ['MOONLIGHT DINER', '#1a0d20', '#ff5fa8'], ['PALM MOTEL', '#06222a', '#3fe6d8'], ['STARLITE HOTEL', '#141033', '#ffd35c'],
  ['SILVER RECORDS', '#0b1430', '#6fb7ff'], ['NIGHT OWL CAFÉ', '#24100a', '#ff9a3d'], ['HARBOR GRILL', '#07251a', '#7dffb0'],
  ['CAFÉ LUNE', '#17362c', '#e9c877'], ['BOULANGERIE', '#4a1518', '#f3e2bd'], ['LIBRAIRIE', '#14213f', '#efe6cf'],
  ['BISTROT DU COIN', '#111111', '#d9b25a'], ['ネオン堂', '#0a0a14', '#4ff0ff'], ['24時間 マート', '#f4f1ea', '#e2571d'],
  ['KAFFIHÚS', '#22343c', '#f1ece0'], ['BÓKABÚÐ', '#5a1f1f', '#f1ece0'], ['FLEURS', '#2e4a2a', '#f6dede'], ['らーめん 麺屋', '#8f1d16', '#fff3da'],
];
const V_SIGNS = [
  ['カラオケ光', '#c81e5b', '#ffffff'], ['喫茶つき', '#14405a', '#ffe08a'], ['ラーメン龍', '#a61b12', '#fff2d0'],
  ['書店あおば', '#eef2ea', '#17593a'], ['居酒屋夜桜', '#161018', '#ff86b8'], ['ホテル星空', '#2a1f6b', '#8ee7ff'],
  ['寿司波音', '#f3ead6', '#1d3f7a'], ['HOTEL', '#10202c', '#ff6f9f'],
];

function paintAtlas(tex) {
  const [cc, g] = canvas(ATLAS), [ac, x] = canvas(ATLAS), [ec, e] = canvas(ATLAS);
  x.fillStyle = AUX(0, 230, 0); x.fillRect(0, 0, ATLAS, ATLAS);
  e.fillStyle = '#000'; e.fillRect(0, 0, ATLAS, ATLAS);
  const T = {};
  const tile = (name, px, py, w, h, paint) => {
    T[name] = { x: px, y: py, w, h };
    for (const c of [g, x, e]) { c.save(); c.translate(px, py); c.beginPath(); c.rect(0, 0, w, h); c.clip(); }
    paint(w, h, T[name]);
    for (const c of [g, x, e]) c.restore();
  };
  const fill = (ctx, style, rx = 0, ry = 0, rw = TILE, rh = TILE) => { ctx.fillStyle = style; ctx.fillRect(rx, ry, rw, rh); };
  const mask = (t, rough, metal, rx, ry, rw, rh) => fill(x, AUX(t, rough, metal), rx, ry, rw, rh);
  const grad = (ctx, x0, y0, x1, y1, ...stops) => {
    const gr = ctx.createLinearGradient(x0, y0, x1, y1);
    stops.forEach((s, i) => gr.addColorStop(i / (stops.length - 1), s));
    return gr;
  };

  /* ---- walls: tintable by the instance colour ---- */
  const WALLS = {
    plaster: (w, h) => {
      g.drawImage(tex.plaster.image, 0, 0, w, h);
      fill(g, 'rgba(247,243,235,.62)', 0, 0, w, h);
      speckle(g, w, h, 700, 'rgba(255,255,255,.14)', 'rgba(70,55,40,.09)', 3);
    },
    ashlar: (w, h) => {
      fill(g, '#dbcfb4', 0, 0, w, h);
      g.globalAlpha = 0.3; g.drawImage(tex.concrete.image, 0, 0, w, h); g.globalAlpha = 1;
      for (let row = 0; row < 6; row++) {
        const y = (row * h) / 6;
        fill(g, 'rgba(80,66,46,.36)', 0, y, w, 2); fill(g, 'rgba(255,250,235,.4)', 0, y + 2, w, 2);
        for (let cx = (row % 2) * 43; cx < w; cx += 85.33) fill(g, 'rgba(80,66,46,.28)', cx, y, 2, h / 6);
      }
      speckle(g, w, h, 500, 'rgba(255,255,255,.12)', 'rgba(70,55,40,.12)', 5);
    },
    siding: (w, h) => {
      fill(g, '#e7e5df', 0, 0, w, h);
      for (let y = 0; y < h; y += 21.33) {
        fill(g, grad(g, 0, y, 0, y + 21.33, 'rgba(255,255,255,.35)', 'rgba(0,0,0,.05)'), 0, y, w, 21.33);
        fill(g, 'rgba(40,40,45,.35)', 0, y + 19.5, w, 2);
      }
      speckle(g, w, h, 300, 'rgba(255,255,255,.1)', 'rgba(60,55,50,.1)', 7);
    },
    corrugated: (w, h) => {
      fill(g, '#dcdcda', 0, 0, w, h);
      for (let cx = 0; cx < w; cx += 16) {
        fill(g, grad(g, cx, 0, cx + 16, 0, 'rgba(0,0,0,.28)', 'rgba(255,255,255,.45)', 'rgba(0,0,0,.28)'), cx, 0, 16, h);
      }
      fill(g, 'rgba(0,0,0,.16)', 0, h / 2, w, 2);
      speckle(g, w, h, 90, 'rgba(120,70,40,.18)', 'rgba(60,40,30,.16)', 9, 3);
    },
    timber: (w, h) => {
      const r = rng(11);
      for (let y = 0; y < h; y += 32) {
        const k = 0.8 + r() * 0.35;
        fill(g, `rgb(${118 * k | 0},${76 * k | 0},${46 * k | 0})`, 0, y, w, 32);
        for (let i = 0; i < 24; i++) fill(g, `rgba(${r() < 0.5 ? '40,22,10' : '190,140,90'},.28)`, r() * w, y + r() * 30, 20 + r() * 90, 1.4);
        fill(g, 'rgba(20,10,4,.7)', 0, y + 29, w, 3);
        fill(g, 'rgba(20,10,4,.5)', r() * w, y, 2, 30);
      }
    },
    concrete: (w, h) => {
      g.drawImage(tex.concrete.image, 0, 0, w, h);
      fill(g, 'rgba(205,203,198,.4)', 0, 0, w, h);
    },
    brick: (w, h) => { g.drawImage(tex.brick.image, 0, 0, w, h); fill(g, 'rgba(210,180,160,.15)', 0, 0, w, h); },
    tiles: (w, h) => {
      fill(g, '#cfcbc2', 0, 0, w, h);
      const r = rng(13);
      for (let y = 0; y < h; y += 8) {
        for (let cx = (y / 8 % 2) * 10; cx < w + 20; cx += 20) {
          const k = 205 + r() * 40;
          fill(g, `rgb(${k | 0},${k * 0.98 | 0},${k * 0.94 | 0})`, cx - 20 + 1, y + 1, 18, 6);
        }
      }
    },
    rubble: (w, h) => {
      fill(g, '#726b62', 0, 0, w, h);
      const r = rng(17);
      for (let row = 0; row < 8; row++) {
        for (let cx = -20 + (row % 2) * 18; cx < w; cx += 36 + r() * 8) {
          const k = 110 + r() * 80, y = row * 32 + r() * 5;
          g.fillStyle = `rgb(${k | 0},${k * 0.95 | 0},${k * 0.87 | 0})`;
          g.beginPath(); g.roundRect(cx, y, 30 + r() * 10, 24 + r() * 6, 9); g.fill();
        }
      }
      speckle(g, w, h, 900, 'rgba(255,255,255,.18)', 'rgba(0,0,0,.22)', 19);
    },
    white: (w, h) => { fill(g, '#f3f1ec', 0, 0, w, h); speckle(g, w, h, 300, 'rgba(255,255,255,.2)', 'rgba(60,55,50,.07)', 23); },
  };
  const SPARE = { rubble: [768, 1536], white: [256, 1280] };
  Object.keys(WALLS).forEach((name, i) => {
    const [px, py] = SPARE[name] || [i * TILE, 0];
    tile(name, px, py, TILE, TILE, (w, h) => { WALLS[name](w, h); mask(255, 232, 0, 0, 0, w, h); });
  });

  /* ---- windows: wall around a framed, lit opening ---- */
  function pane(rx, ry, rw, rh, seed, frame, cols, rows, curtain) {
    const r = rng(seed), b = 7;
    fill(g, frame, rx, ry, rw, rh); mask(0, 150, 0, rx, ry, rw, rh);
    const gx = rx + b, gy = ry + b, gw = rw - 2 * b, gh = rh - 2 * b;
    fill(g, grad(g, gx, gy, gx + gw * 0.5, gy + gh, '#93aabf', '#55697d', '#2c3643'), gx, gy, gw, gh);
    mask(0, 16, 185, gx, gy, gw, gh);
    fill(e, grad(e, 0, gy, 0, gy + gh, '#ffd9a0', '#d8934f', '#6e3f20'), gx, gy, gw, gh);
    fill(e, 'rgba(0,0,0,.55)', gx + gw * r() * 0.5, gy + gh * (0.55 + r() * 0.15), gw * 0.45, gh * 0.45);
    if (curtain) {
      const cw = gw * (0.16 + r() * 0.16);
      for (const cx of r() < 0.5 ? [gx] : [gx, gx + gw - cw]) {
        fill(g, 'rgba(228,218,198,.82)', cx, gy, cw, gh); mask(0, 210, 0, cx, gy, cw, gh);
        fill(e, 'rgba(255,215,160,.8)', cx, gy, cw, gh);
      }
    }
    fill(g, 'rgba(0,0,0,.3)', gx, gy, gw, 8);
    const bar = (bx, by, bw, bh) => { fill(g, frame, bx, by, bw, bh); mask(0, 150, 0, bx, by, bw, bh); fill(e, '#000', bx, by, bw, bh); };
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
      WALLS[wall](w, h); mask(255, 232, 0, 0, 0, w, h);
      const [u0, u1, v0, v1] = open;
      t.open = open;
      pane(u0 * w, (1 - v1) * h, (u1 - u0) * w, (v1 - v0) * h, i + 31, frame, cols, rows, curtain);
      if (trim) {
        for (const ty of [(1 - v1) * h - 10, (1 - v0) * h]) {
          fill(g, '#cfc4ad', u0 * w - 10, ty, (u1 - u0) * w + 20, 10); mask(0, 220, 0, u0 * w - 10, ty, (u1 - u0) * w + 20, 10);
          fill(g, 'rgba(0,0,0,.25)', u0 * w - 10, ty + 10, (u1 - u0) * w + 20, 4);
        }
      }
    });
  });

  /* ---- ground floors ---- */
  function shop(frame, wallTop, items, seed) {
    return (w, h) => {
      const r = rng(seed);
      fill(g, frame, 0, 0, w, h); mask(0, 170, 0, 0, 0, w, h);
      const gx = 14, gy = 26, gw = w - 28, gh = h - 52;
      fill(g, grad(g, gx, gy, gx, gy + gh, '#5a646c', '#343a3e', '#1f2325'), gx, gy, gw, gh);
      mask(0, 30, 120, gx, gy, gw, gh);
      fill(e, grad(e, 0, gy, 0, gy + gh, ...wallTop), gx, gy, gw, gh);
      const both = (dark, glow, x0, y0, rw, rh) => { fill(g, dark, x0, y0, rw, rh); fill(e, glow, x0, y0, rw, rh); };
      for (let shelf = 0; shelf < 3; shelf++) { // goods along the back wall
        const y = gy + 62 + shelf * 30;
        both('rgba(20,14,10,.55)', 'rgba(50,24,8,.75)', gx + 8, y, gw - 16, 3);
        for (let cx = gx + 10; cx < gx + gw - 14; cx += 5 + r() * 6) {
          g.globalAlpha = e.globalAlpha = 0.45;
          const c = pick(items, r()), ih = 6 + r() * 13;
          both(c, c, cx, y - ih, 3 + r() * 4, ih);
          g.globalAlpha = e.globalAlpha = 1;
        }
      }
      for (let i = 0; i < 4; i++) { // pendant lamps
        const lx = gx + 26 + i * 58, ly = gy + 14 + r() * 14;
        both('#15110d', '#2a1808', lx, gy, 2, ly - gy);
        const glow = e.createRadialGradient(lx, ly, 2, lx, ly, 30);
        glow.addColorStop(0, 'rgba(255,246,214,1)'); glow.addColorStop(1, 'rgba(255,200,120,0)');
        e.fillStyle = glow; e.fillRect(lx - 30, ly - 30, 60, 60);
        g.fillStyle = '#d9c090'; g.beginPath(); g.arc(lx, ly, 6, 0, 7); g.fill();
      }
      both('rgba(28,20,14,.92)', 'rgba(52,28,12,.9)', gx + 20 + r() * 60, gy + gh - 52, 90, 52); // counter
      for (let i = 0; i < 2; i++) { // customers
        const px = gx + 30 + i * 110 + r() * 60, py = gy + gh - 70 - r() * 20;
        for (const [c, ink] of [[g, 'rgba(12,12,14,.85)'], [e, 'rgba(30,14,6,.88)']]) {
          c.fillStyle = ink;
          c.beginPath(); c.arc(px, py, 9, 0, 7); c.fill();
          c.beginPath(); c.roundRect(px - 14, py + 8, 28, gy + gh - py - 8, 11); c.fill();
        }
      }
      g.fillStyle = 'rgba(190,215,235,.13)'; // sky caught in the glass
      for (const [sx, sw] of [[24, 34], [70, 12], [168, 46]]) {
        g.beginPath(); g.moveTo(gx + sx, gy + gh); g.lineTo(gx + sx + sw, gy + gh); g.lineTo(gx + sx + sw + 60, gy); g.lineTo(gx + sx + 60, gy); g.fill();
      }
      for (const mx of [gx + gw * 0.34, gx + gw * 0.68]) both(frame, '#000', mx, gy, 7, gh);
      both(frame, '#000', gx, gy + 30, gw, 5);
      fill(g, '#6d665c', 0, h - 22, w, 22); mask(0, 220, 0, 0, h - 22, w, 22);
    };
  }
  const G1 = (i) => [i * TILE, 2 * TILE, TILE, TILE];
  tile('shopA', ...G1(0), shop('#2b3b34', ['#ffcf87', '#b8672c'], ['#d9a35b', '#7d3b2a', '#e8dcc0', '#40624b'], 41));
  tile('shopB', ...G1(1), shop('#e9e4da', ['#fff0d2', '#c9996a'], ['#8a4b6e', '#3f5d86', '#e7d8c5', '#b7543f'], 43));
  tile('konbini', ...G1(2), (w, h) => {
    shop('#dfe3e4', ['#ffffff', '#cfe8ee'], ['#e24c3f', '#f0a12d', '#2f8fc4', '#57a86a', '#f1f1ea'], 47)(w, h);
    fill(g, '#15998e', 0, 4, w, 14); fill(g, '#f08a24', 0, 18, w, 7); fill(e, '#2fe0cf', 0, 4, w, 14); fill(e, '#ffa23a', 0, 18, w, 7);
  });
  tile('izakaya', ...G1(3), (w, h) => {
    fill(g, '#3b261a', 0, 0, w, h); mask(0, 210, 0, 0, 0, w, h);
    fill(g, '#2a1a10', 16, 40, w - 32, h - 40);
    fill(e, grad(e, 0, 40, 0, h, '#ffbe6a', '#7a3a14'), 16, 40, w - 32, h - 40);
    for (let cx = 16; cx < w - 16; cx += 14) { fill(g, '#54361f', cx, 40, 5, h - 40); fill(e, '#000', cx, 40, 5, h - 40); }
    for (let i = 0; i < 4; i++) { // noren curtain
      const nx = 36 + i * 47;
      fill(g, '#203a6b', nx, 44, 43, 86); fill(e, '#1c3360', nx, 44, 43, 86);
    }
    g.font = `bold 40px ${JP}`; g.fillStyle = '#f2ead8'; g.textAlign = 'center'; g.textBaseline = 'middle';
    [...'酒と肴処'].forEach((ch, i) => g.fillText(ch, 57 + i * 47, 84));
    for (const lx of [14, w - 40]) {
      g.fillStyle = e.fillStyle = '#e0452a';
      for (const c of [g, e]) { c.beginPath(); c.ellipse(lx + 13, 130, 15, 24, 0, 0, 7); c.fill(); }
    }
  });
  tile('lobby', ...G1(4), (w, h) => {
    fill(g, '#cfc6b4', 0, 0, w, h); mask(255, 220, 0, 0, 0, w, h);
    fill(g, '#8d7a4d', 40, 34, w - 80, h - 34); mask(0, 70, 200, 40, 34, w - 80, h - 34);
    fill(g, grad(g, 0, 44, 0, h, '#5b6d7a', '#27313a'), 50, 44, w - 100, h - 44); mask(0, 25, 160, 50, 44, w - 100, h - 44);
    fill(e, grad(e, 0, 44, 0, h, '#ffe2ae', '#a86d3a'), 50, 44, w - 100, h - 44);
    for (let cx = 50; cx <= w - 50; cx += 39) { fill(g, '#b59a5c', cx - 2, 44, 4, h - 44); fill(e, '#000', cx - 2, 44, 4, h - 44); }
    g.strokeStyle = '#b59a5c'; g.lineWidth = 4;
    for (let r = 18; r < 80; r += 20) { g.beginPath(); g.arc(w / 2, 100, r, Math.PI, 0); g.stroke(); }
  });
  tile('garage', ...G1(5), (w, h) => {
    fill(g, '#9ea2a4', 0, 0, w, h); mask(0, 120, 90, 0, 0, w, h);
    for (let y = 0; y < h; y += 18) { fill(g, 'rgba(0,0,0,.3)', 0, y, w, 3); fill(g, 'rgba(255,255,255,.25)', 0, y + 3, w, 2); }
  });
  tile('barn', ...G1(6), (w, h) => {
    WALLS.timber(w, h); mask(0, 230, 0, 0, 0, w, h);
    g.strokeStyle = '#d8c7a2'; g.lineWidth = 12; g.strokeRect(8, 8, w - 16, h - 16);
    g.beginPath(); g.moveTo(10, 10); g.lineTo(w - 10, h - 10); g.moveTo(w - 10, 10); g.lineTo(10, h - 10); g.stroke();
  });
  const door = (base, panel, glow) => (w, h) => {
    fill(g, base, 0, 0, w, h); mask(0, 160, 0, 0, 0, w, h);
    fill(g, panel, 20, 16, w - 40, h - 16);
    for (const [px, py, pw, ph] of [[40, 90, 76, 66], [140, 90, 76, 66], [40, 170, 76, 70], [140, 170, 76, 70]]) {
      fill(g, 'rgba(0,0,0,.28)', px, py, pw, ph); fill(g, 'rgba(255,255,255,.14)', px + 4, py + 4, pw - 8, ph - 8);
    }
    fill(g, '#40505c', 60, 34, w - 120, 36); mask(0, 30, 150, 60, 34, w - 120, 36); fill(e, glow, 60, 34, w - 120, 36);
    fill(g, '#d9b35a', w / 2 + 6, 150, 10, 10);
  };
  tile('door', ...G1(7), door('#efe9dc', '#5d3b27', '#e8a95a'));
  tile('doorArch', 0, 4 * TILE, TILE, TILE, (w, h) => {
    WALLS.ashlar(w, h); mask(255, 232, 0, 0, 0, w, h);
    const arch = (c, m) => { c.beginPath(); c.moveTo(50, h); c.lineTo(50, 96); c.arc(w / 2, 96, w / 2 - 50, Math.PI, 0); c.lineTo(w - 50, h); c.fillStyle = m; c.fill(); };
    arch(g, '#23443a'); arch(x, AUX(0, 120, 30));
    fill(g, 'rgba(0,0,0,.45)', w / 2 - 2, 70, 4, h - 70);
    for (const px of [66, 138]) for (const py of [112, 180]) { fill(g, 'rgba(0,0,0,.3)', px, py, 52, 56); fill(g, 'rgba(255,255,255,.1)', px + 5, py + 5, 42, 46); }
    fill(e, '#c98a46', 92, 50, 72, 30); fill(g, '#56636b', 92, 50, 72, 30);
  });

  /* ---- roofs ---- */
  const R1 = (i) => [i * TILE, 3 * TILE, TILE, TILE];
  tile('terracotta', ...R1(0), (w, h) => {
    fill(g, '#7c3b26', 0, 0, w, h);
    const r = rng(51);
    for (let y = 0; y < h; y += 32) {
      for (let cx = 0; cx < w; cx += 25.6) {
        const k = 0.78 + r() * 0.42;
        const c = `rgb(${186 * k | 0},${96 * k | 0},${60 * k | 0})`;
        fill(g, grad(g, cx, 0, cx + 25.6, 0, '#6b301d', c, c, '#6b301d'), cx + 1, y, 23.6, 30);
        fill(g, 'rgba(0,0,0,.35)', cx + 1, y + 27, 23.6, 5);
      }
    }
    mask(0, 210, 0, 0, 0, w, h);
  });
  tile('slate', ...R1(1), (w, h) => {
    fill(g, '#687582', 0, 0, w, h);
    const r = rng(53);
    for (let cx = 0; cx < w; cx += 36.57) {
      fill(g, `rgba(${r() < 0.5 ? '255,255,255' : '0,0,0'},.07)`, cx, 0, 36.57, h);
      fill(g, 'rgba(255,255,255,.35)', cx, 0, 3, h); fill(g, 'rgba(0,0,0,.35)', cx + 3, 0, 3, h);
    }
    for (let y = 0; y < h; y += 64) fill(g, 'rgba(0,0,0,.25)', 0, y, w, 2);
    mask(0, 165, 30, 0, 0, w, h);
  });
  tile('kawara', ...R1(2), (w, h) => {
    fill(g, '#40454d', 0, 0, w, h);
    for (let cx = 0; cx < w; cx += 25.6) fill(g, grad(g, cx, 0, cx + 25.6, 0, '#2a2e35', '#79818c', '#2a2e35'), cx, 0, 25.6, h);
    for (let y = 0; y < h; y += 36.57) { fill(g, 'rgba(0,0,0,.55)', 0, y, w, 4); fill(g, 'rgba(255,255,255,.18)', 0, y + 4, w, 2); }
    mask(0, 160, 25, 0, 0, w, h);
  });
  tile('tin', ...R1(3), (w, h) => { WALLS.corrugated(w, h); mask(0, 150, 45, 0, 0, w, h); });
  tile('shingle', ...R1(4), (w, h) => {
    const r = rng(57);
    for (let y = 0; y < h; y += 28.44) {
      for (let cx = -(r() * 20); cx < w; cx += 18 + r() * 12) {
        const k = 0.65 + r() * 0.55;
        fill(g, `rgb(${96 * k | 0},${72 * k | 0},${55 * k | 0})`, cx, y, 30, 28.44);
        fill(g, 'rgba(0,0,0,.4)', cx, y, 2, 28.44);
      }
      fill(g, 'rgba(0,0,0,.45)', 0, y + 24, w, 5);
    }
    mask(0, 225, 0, 0, 0, w, h);
  });
  tile('turf', ...R1(5), (w, h) => {
    fill(g, '#5e7229', 0, 0, w, h);
    const r = rng(59);
    for (let i = 0; i < 5000; i++) {
      fill(g, `hsl(${62 + r() * 40},${35 + r() * 30}%,${22 + r() * 34}%)`, r() * w, r() * h, 2, 3 + r() * 8);
    }
    mask(0, 250, 0, 0, 0, w, h);
  });
  tile('gravel', ...R1(6), (w, h) => {
    fill(g, '#77746e', 0, 0, w, h); speckle(g, w, h, 5000, '#aaa69d', '#45423d', 61, 3); mask(0, 240, 0, 0, 0, w, h);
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
    const r = rng(71);
    for (let row = 0; row < 3; row++) {
      for (let cx = 30; cx < w - 40; cx += 29) {
        const c = `hsl(${r() * 360},70%,${42 + r() * 20}%)`;
        fill(g, c, cx, 30 + row * 54, 18, 38); fill(e, c, cx, 30 + row * 54, 18, 38);
        fill(g, '#2a7de1', cx, 72 + row * 54, 18, 7); fill(e, '#3a90ff', cx, 72 + row * 54, 18, 7);
      }
    }
    fill(g, '#22262b', 34, 200, w - 68, 34);
  });
  tile('awning', ...M4(7), (w, h) => {
    for (let cx = 0; cx < w; cx += 64) { fill(g, '#ffffff', cx, 0, 32, h); fill(g, '#cfc8ba', cx + 32, 0, 32, h); }
    speckle(g, w, h, 500, 'rgba(255,255,255,.2)', 'rgba(0,0,0,.12)', 73);
    mask(0, 235, 0, 0, 0, w, h);
  });
  const S5 = (i) => [i * TILE, 5 * TILE, TILE, TILE];
  ['#3f6b57', '#3f6590', '#6e4527', '#8e3128'].forEach((c, i) => {
    tile(['shutGreen', 'shutBlue', 'shutBrown', 'shutRed'][i], i * 64, 5 * TILE, 64, TILE, (w, h) => {
      fill(g, c, 0, 0, w, h); mask(0, 190, 0, 0, 0, w, h);
      for (let y = 14; y < h - 10; y += 15) { fill(g, 'rgba(0,0,0,.38)', 7, y, w - 14, 6); fill(g, 'rgba(255,255,255,.18)', 7, y + 6, w - 14, 3); }
    });
  });
  tile('clock', ...S5(2), (w, h) => {
    WALLS.white(w, h); mask(0, 200, 0, 0, 0, w, h);
    g.fillStyle = '#f7f1dc'; g.strokeStyle = '#3b3128'; g.lineWidth = 10;
    g.beginPath(); g.arc(w / 2, h / 2, 100, 0, 7); g.fill(); g.stroke();
    for (let i = 0; i < 12; i++) { g.save(); g.translate(w / 2, h / 2); g.rotate((i * Math.PI) / 6); fill(g, '#3b3128', -4, -90, 8, 20); g.restore(); }
    fill(g, '#22201c', w / 2 - 4, 50, 8, 82); fill(g, '#22201c', w / 2 - 4, h / 2 - 4, 60, 8);
    e.beginPath(); e.arc(w / 2, h / 2, 92, 0, 7); e.fillStyle = '#7a6a48'; e.fill();
  });
  tile('plaque', ...S5(3), (w, h) => {
    fill(g, '#14100d', 0, 0, w, h); mask(0, 120, 40, 0, 0, w, h);
    g.strokeStyle = '#d8ac48'; g.lineWidth = 16; g.strokeRect(12, 12, w - 24, h - 24);
    g.font = `bold 88px ${JP}`; g.fillStyle = '#e8c268'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('花', w / 2, 80); g.fillText('守', w / 2, 180);
  });

  /* ---- signs ---- */
  const sign = (bg, fg) => (w, h) => {
    fill(g, bg, 0, 0, w, h); mask(0, 110, 0, 0, 0, w, h);
    const light = parseInt(bg.slice(1, 3), 16) > 180;
    fill(e, light ? '#8d897e' : 'rgba(40,30,40,.6)', 0, 0, w, h);
    for (const c of [g, e]) { c.strokeStyle = fg; c.lineWidth = 6; c.strokeRect(8, 8, w - 16, h - 16); c.fillStyle = fg; c.textAlign = 'center'; c.textBaseline = 'middle'; }
  };
  H_SIGNS.forEach(([text, bg, fg], i) => {
    const px = i < 8 ? 1024 + (i % 2) * 512 : ((i - 8) % 4) * 512;
    const py = i < 8 ? 1536 + Math.floor(i / 2) * 128 - 256 : 1792 + Math.floor((i - 8) / 4) * 128;
    tile(`sign${i}`, px, py, 512, 128, (w, h) => {
      sign(bg, fg)(w, h);
      for (const c of [g, e]) { c.font = `bold 66px Georgia, ${JP}`; c.fillText(text, w / 2, h / 2 + 4, w - 44); }
    });
  });
  V_SIGNS.forEach(([text, bg, fg], i) => {
    tile(`vsign${i}`, i * 96, 1536, 96, 256, (w, h) => {
      sign(bg, fg)(w, h);
      const chars = [...text], step = (h - 28) / chars.length, size = Math.min(70, step * 0.94);
      chars.forEach((ch, j) => {
        for (const c of [g, e]) {
          c.save(); c.translate(w / 2, 14 + step * (j + 0.5));
          if (ch === 'ー') c.rotate(Math.PI / 2);
          c.font = `bold ${size}px ${JP}`; c.fillText(ch, 0, 0); c.restore();
        }
      });
    });
  });

  const map = new THREE.CanvasTexture(cc), emissive = new THREE.CanvasTexture(ec), aux = new THREE.CanvasTexture(ac);
  map.colorSpace = emissive.colorSpace = THREE.SRGBColorSpace;
  for (const t of [map, emissive, aux]) t.anisotropy = 8;
  return { T, map, emissive, aux };
}

// One material for every modelled building: per-pixel tinting and per-window lights.
function kitMaterial({ map, emissive, aux }) {
  const m = new THREE.MeshStandardMaterial({
    map, emissiveMap: emissive, roughnessMap: aux, metalnessMap: aux, vertexColors: true,
    emissive: '#ffffff', emissiveIntensity: 0, roughness: 1, metalness: 1, alphaTest: 0.35,
  });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
        attribute float tint; attribute float cell; varying float vTint, vCell, vSeed; varying vec3 vInst;`)
      .replace('#include <color_vertex>', `
        vColor = vec4(color, 1.0);
        vInst = vec3(1.0); vSeed = 0.0;
        #ifdef USE_INSTANCING_COLOR
          vInst = instanceColor.rgb;
        #endif
        #ifdef USE_INSTANCING
          vSeed = floor(fract(sin(dot(instanceMatrix[3].xz, vec2(12.9898, 4.1414))) * 43758.5453) * 997.0);
        #endif
        vTint = tint; vCell = cell;`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vTint, vCell, vSeed; varying vec3 vInst;')
      .replace('#include <color_fragment>', `
        float wall = texture2D(roughnessMap, vRoughnessMapUv).r * vTint;
        diffuseColor.rgb *= vColor.rgb * mix(vec3(1.0), vInst, wall);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float cid = floor(vCell + 0.5);
        if (cid > 0.5) {          // a window: each building lights its own set
          float h = fract(sin(cid * 91.345 + floor(vSeed + 0.5) * 4.1713) * 47453.5453);
          vec3 warmth = h > 0.9 ? vec3(0.7, 0.85, 1.15) : vec3(1.0, 0.86, 0.68);
          totalEmissiveRadiance *= step(0.5, h) * warmth * (0.45 + fract(h * 13.0));
        } else if (cid < -1.5) {  // printed sign
          totalEmissiveRadiance *= 1.3;
        } else if (cid < -0.5) {  // neon tube in the vertex colour
          totalEmissiveRadiance = vColor.rgb * emissive * 2.4;
        }`);
  };
  m.customProgramCacheKey = () => 'structure-kit';
  return m;
}

/* ============================== geometry builder ============================== */
class Build {
  constructor(T) {
    this.T = T;
    this.p = []; this.n = []; this.uv = []; this.c = []; this.t = []; this.id = [];
    this.cells = 0;
  }

  nextCell() { return ++this.cells; }

  // Convex polygon, counter-clockwise from outside; fr holds a tile fraction per corner.
  poly(pts, fr, name, { color = WHITE, tint = 0, cell = 0 } = {}) {
    const tile = this.T[name];
    const n = V().subVectors(pts[1], pts[0]).cross(V().subVectors(pts[2], pts[0])).normalize();
    if (name === 'white' || name === 'light') fr = fr.map(([u, v]) => [0.35 + u * 0.3, 0.35 + v * 0.3]);
    for (let i = 1; i < pts.length - 1; i++) {
      for (const k of [0, i, i + 1]) {
        const p = pts[k], [fu, fv] = fr[k];
        this.p.push(p.x, p.y, p.z);
        this.n.push(n.x, n.y, n.z);
        this.uv.push((tile.x + 1.5 + fu * (tile.w - 3)) / ATLAS, 1 - (tile.y + 1.5 + (1 - fv) * (tile.h - 3)) / ATLAS);
        this.c.push(color.r, color.g, color.b);
        this.t.push(tint);
        this.id.push(cell);
      }
    }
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
    const side = { ...o, color: (o.color || WHITE).clone().multiplyScalar(0.72) };
    this.quad(f.at(xa, ya), f.at(xa, ya, -depth), f.at(xa, yb, -depth), f.at(xa, yb), 'white', side);
    this.quad(f.at(xb, ya, -depth), f.at(xb, ya), f.at(xb, yb), f.at(xb, yb, -depth), 'white', side);
    this.quad(f.at(xa, ya), f.at(xb, ya), f.at(xb, ya, -depth), f.at(xa, ya, -depth), 'white', side);
    this.quad(f.at(xa, yb, -depth), f.at(xb, yb, -depth), f.at(xb, yb), f.at(xa, yb), 'white', side);
    return this.rect(f, xa, ya, xb, yb, name, { cell: this.nextCell() }, -depth, [u0, u1, v0, v1]);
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
    }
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

  geometry() {
    const g = new THREE.BufferGeometry();
    const set = (name, arr, size) => g.setAttribute(name, new THREE.Float32BufferAttribute(arr, size));
    set('position', this.p, 3); set('normal', this.n, 3); set('uv', this.uv, 2);
    set('color', this.c, 3); set('tint', this.t, 1); set('cell', this.id, 1);
    g.computeBoundingSphere();
    return g;
  }
}

/* ================================ architecture ================================ */
const WALL = { tint: 1 };
const col = (hex, extra) => ({ color: C(hex), ...extra });

function shutters(B, f, x, y, w, h, win, name) {
  const [u0, u1, v0, v1] = B.T[win].open;
  const xa = x + u0 * w, xb = x + u1 * w, ya = y + v0 * h, yb = y + v1 * h, sw = (xb - xa) * 0.48;
  for (const [a, b] of [[xa - sw, xa - 0.02], [xb + 0.02, xb + sw]]) B.rect(f, a, ya, b, yb, name, {}, 0.07);
}

function medHouse(T, v) {
  const B = new Build(T), w = [9, 7.6, 11, 6.2][v], d = 7, floors = [2, 3, 2, 3][v], fh = 3.05, H = floors * fh;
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
  B.wall(B.face(V(w / 2, 0, -d / 2), V(-1, 0, 0)), 0, 0, w, H, 'plaster', WALL);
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
  return B.geometry();
}

function awning(B, x0, x1, y, z, out, color) {
  const o = { color };
  B.quad(V(x0, y, z + out), V(x1, y, z + out), V(x1, y + 0.55, z + 0.02), V(x0, y + 0.55, z + 0.02), 'awning', o);
  B.quad(V(x0, y + 0.55, z + 0.02), V(x1, y + 0.55, z + 0.02), V(x1, y, z + out), V(x0, y, z + out), 'awning', o);
  B.screen(V(x0, y - 0.24, z + out), V(x1, y - 0.24, z + out), 0.25, 'awning', o, 1.6);
}

function signBox(B, x0, y0, x1, y1, z, name) {
  B.box(x0, y0, z - 0.14, x1, y1, z - 0.01, 'white', col('#22201f'), { bottom: true, back: false, cw: 9 });
  B.quad(V(x0, y0, z), V(x1, y0, z), V(x1, y1, z), V(x0, y1, z), name, { cell: -2 });
}

function haussmann(T, v) {
  const B = new Build(T), w = 15.9, d = 12, gh = 4.5, fh = 3.1, floors = 5, H = gh + floors * fh, z = d / 2;
  const f = B.face(V(-w / 2, 0, z), V(1, 0, 0)), bw = w / 4;
  const awn = [['#a33b34', '#2f5d48'], ['#27406a', '#8c2f3b'], ['#35654f', '#b07a2a']][v];
  const shops = [['shopA', 'shopB', 'doorArch', 'shopA'], ['shopB', 'doorArch', 'shopA', 'shopB'], ['shopA', 'shopA', 'shopB', 'doorArch']][v];
  const names = [['sign6', 'sign7'], ['sign8', 'sign9'], ['sign14', 'sign6']][v];
  let s = 0;
  shops.forEach((kind, i) => {
    const a = i * bw, b = a + bw;
    B.rect(f, a, 0, a + 0.28, gh - 0.3, 'ashlar', col('#e4dccb', WALL), 0.04);
    if (kind === 'doorArch') {
      B.wall(f, a + 0.28, 0, b, gh - 0.3, 'ashlar', WALL);
      B.rect(f, a + 0.6, 0, b - 0.35, 3.7, 'doorArch', WALL, 0.03);
    } else {
      B.rect(f, a + 0.28, 0, b, 3.35, kind, {}, -0.22);
      B.quad(f.at(a + 0.28, 0), f.at(a + 0.28, 0, -0.22), f.at(a + 0.28, 3.35, -0.22), f.at(a + 0.28, 3.35), 'white', col('#6a655c'));
      B.quad(f.at(a + 0.28, 3.35, -0.22), f.at(b, 3.35, -0.22), f.at(b, 3.35), f.at(a + 0.28, 3.35), 'white', col('#4a463f'));
      B.wall(f, a + 0.28, 3.35, b, gh - 0.3, 'ashlar', WALL);
      if (s < 2) signBox(B, -w / 2 + a + 0.45, 3.4, -w / 2 + b - 0.2, 4.15, z + 0.16, names[s]);
      awning(B, -w / 2 + a + 0.4, -w / 2 + b - 0.15, 2.65, z + 0.02, 1.15, C(awn[s % 2]));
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
    if (j === 1 || j === 4) { // the two long iron balconies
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
  B.wall(B.face(V(w / 2, 0, -z), V(-1, 0, 0)), 0, 0, w, H, 'ashlar', WALL, 4.1, 3.1);
  B.mansard(0, H + 0.35, 0, w, d, 3.2, 0.5, 1.9, 'slate');
  for (let i = 0; i < 5; i++) { // dormers
    const x = -w / 2 + 1.9 + i * ((w - 3.8) / 4);
    B.box(x - 0.6, H + 0.55, z - 1.9, x + 0.6, H + 2.25, z - 0.45, 'white', trim, { top: false, back: false });
    B.rect(B.face(V(x - 0.6, 0, z - 0.45), V(1, 0, 0)), 0, H + 0.55, 1.2, H + 2.25, 'dormer', { cell: B.nextCell() }, 0.02);
    B.pyramid(x, H + 2.25, z - 1.15, 1.45, 1.55, 0.55, 'slate');
  }
  for (const x of [-w / 2 + 0.7, -1.6, w / 2 - 1.3]) {
    B.box(x, H + 2.6, -1.7, x + 0.65, H + 5, 0.2, 'brick', col('#c9a999'));
    for (let k = 0; k < 4; k++) B.cyl(x + 0.32, H + 5, -1.45 + k * 0.45, 0.12, 0.09, 0.45, 6, 'terracotta');
  }
  return B.geometry();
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
    B.quad(at(i, 0), at(i + 1, 0), at(i + 1, fh), at(i, fh), i % 3 === 1 ? 'shopB' : 'shopA', {}, [0, Math.min(1, len / 2.6), 0, 1]);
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
  const top = H + 2.2, hgt = Math.min(5.2, top - fh - 0.4);
  B.rect(B.face(V(-0.65, 0, d / 2 + 0.7), V(1, 0, 0)), 0, top - hgt, 1.3, top, 'vsign7', { cell: -2 }, 0.03);
  for (const x of [-1.02, 1.02]) B.box(x - 0.04, fh, d / 2 + 0.55, x + 0.04, H + 2.4, d / 2 + 0.72, 'light', { color: neon, cell: -1 });
  awning(B, -2.6, 2.6, 2.7, d / 2 + 0.02, 1.5, neon.clone().lerp(WHITE, 0.45));
  return B.geometry();
}

function chalet(T, v) {
  const B = new Build(T), w = [10, 8.4, 11.6][v], d = 9, gh = 2.8, fh = 2.7, H = gh + 2 * fh, z = d / 2;
  const shut = ['shutRed', 'shutGreen', 'shutBrown'][v];
  B.box(-w / 2 - 0.1, -6, -z - 0.1, w / 2 + 0.1, 0.05, z + 0.1, 'rubble', col('#b9b0a2'));
  const f = B.face(V(-w / 2, 0, z), V(1, 0, 0)), n = 3, bw = w / n;
  for (let i = 0; i < n; i++) {
    if (i === 1) {
      B.wall(f, i * bw, 0, (i + 1) * bw, gh, 'plaster', col('#efe8da', WALL));
      B.rect(f, i * bw + bw * 0.28, 0, i * bw + bw * 0.72, 2.3, 'door', {}, 0.04);
    } else B.bay(f, i * bw, 0, bw, gh, 'winMed', col('#efe8da', WALL));
  }
  for (let j = 0; j < 2; j++) {
    for (let i = 0; i < n; i++) {
      B.bay(f, i * bw, gh + j * fh, bw, fh, 'winChalet', WALL, 0.14);
      shutters(B, f, i * bw, gh + j * fh, bw, fh, 'winChalet', shut);
    }
  }
  for (const s of [B.face(V(w / 2, 0, z), V(0, 0, -1)), B.face(V(-w / 2, 0, -z), V(0, 0, 1))]) {
    B.wall(s, 0, 0, d, gh, 'plaster', col('#efe8da', WALL));
    for (let j = 0; j < 2; j++) {
      const y = gh + j * fh;
      B.wall(s, 0, y, 3, y + fh, 'timber', WALL);
      B.bay(s, 3, y, 3, fh, 'winChalet', WALL, 0.14);
      B.wall(s, 6, y, d, y + fh, 'timber', WALL);
    }
  }
  B.wall(B.face(V(w / 2, 0, -z), V(-1, 0, 0)), 0, 0, w, H, 'timber', WALL);
  const wood = col('#8a5c38');
  for (const [y, deep] of [[gh, 1.15], [gh + fh, 0.85]]) {
    B.box(-w / 2 - 0.3, y - 0.18, z, w / 2 + 0.3, y, z + deep, 'timber', wood, { bottom: true, back: false });
    B.screen(V(-w / 2 - 0.3, y, z + deep - 0.03), V(w / 2 + 0.3, y, z + deep - 0.03), 0.95, 'railWood', {}, 1.5);
    B.screen(V(-w / 2 - 0.3, y, z), V(-w / 2 - 0.3, y, z + deep), 0.95, 'railWood', {}, 1.5);
    B.screen(V(w / 2 + 0.3, y, z), V(w / 2 + 0.3, y, z + deep), 0.95, 'railWood', {}, 1.5);
    B.screen(V(-w / 2 - 0.2, y + 0.68, z + deep + 0.04), V(w / 2 + 0.2, y + 0.68, z + deep + 0.04), 0.55, 'flowers', {}, 1.1);
  }
  const rise = w * 0.27;
  B.roof('z', 0, H, 0.2, w, d + 0.4, rise, 1.35, v === 1 ? 'slate' : 'shingle', {}, 'timber', WALL);
  B.rect(f, w / 2 - 0.55, H + 0.3, w / 2 + 0.55, H + 1.5, 'winChalet', { tint: 1, cell: B.nextCell() }, 0.03);
  B.box(w * 0.2, H + 0.5, -1.6, w * 0.2 + 0.8, H + rise + 0.9, -0.8, 'rubble', col('#cfc6b6'));
  return B.geometry();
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
  return B.geometry();
}

function barn(T) {
  const B = new Build(T);
  B.box(-6.1, -5, -4.6, 6.1, 0.3, 4.6, 'rubble');
  B.box(-6, 0.3, -4.5, 6, 4.4, 4.5, 'timber', WALL, { top: false });
  const f = B.face(V(-6, 0, 4.5), V(1, 0, 0));
  B.rect(f, 4.3, 0.3, 7.7, 3.7, 'barn', {}, 0.04);
  B.roof('x', 0, 4.4, 0, 12, 9, 2.6, 0.8, 'shingle', col('#b8aca0'), 'timber', WALL);
  return B.geometry();
}

// 4 m of split-rail fence running along local x
function fence(T) {
  const B = new Build(T), o = col('#a98763');
  for (const x of [-2, 0]) B.box(x - 0.08, -0.3, -0.08, x + 0.08, 1.15, 0.08, 'timber', o, { cw: 1.5, ch: 1.5 });
  for (const y of [0.5, 0.92]) B.box(-2, y, -0.04, 2, y + 0.11, 0.04, 'timber', o, { bottom: true, ch: 1 });
  return B.geometry();
}

function jpHouse(T, v) {
  const B = new Build(T), w = [8.4, 7.2, 9.4][v], d = 8, fh = 2.85, H = 2 * fh, z = d / 2;
  B.box(-w / 2 - 0.1, -5, -z - 0.1, w / 2 + 0.1, 0.05, z + 0.1, 'concrete', col('#b8b5ae'));
  const f = B.face(V(-w / 2, 0, z), V(1, 0, 0)), bw = w / 2;
  B.bay(f, v === 1 ? bw : 0, 0, bw, fh, 'winJp', WALL, 0.14);
  const dx = v === 1 ? 0 : bw;
  B.wall(f, dx, 0, dx + bw, fh, 'siding', WALL);
  B.rect(f, dx + bw * 0.3, 0, dx + bw * 0.62, 2.2, 'door', {}, 0.04);
  for (let i = 0; i < 2; i++) B.bay(f, i * bw, fh, bw, fh, 'winJp', WALL, 0.14);
  for (const s of [B.face(V(w / 2, 0, z), V(0, 0, -1)), B.face(V(-w / 2, 0, -z), V(0, 0, 1))]) {
    for (let j = 0; j < 2; j++) {
      B.wall(s, 0, j * fh, 2.5, (j + 1) * fh, 'siding', WALL);
      B.bay(s, 2.5, j * fh, 3, fh, 'winJp', WALL, 0.12);
      B.wall(s, 5.5, j * fh, d, (j + 1) * fh, 'siding', WALL);
    }
    B.box(s.at(6, 0, 0.02).x - 0.2, 0.4, s.at(6, 0).z - 0.45, s.at(6, 0, 0.02).x + 0.2, 1.1, s.at(6, 0).z + 0.45, 'white', col('#d6d6d0'));
  }
  B.wall(B.face(V(w / 2, 0, -z), V(-1, 0, 0)), 0, 0, w, H, 'siding', WALL);
  // tiled eave over the ground floor, then the balcony
  B.quad(V(-w / 2 - 0.4, fh - 0.25, z + 0.95), V(w / 2 + 0.4, fh - 0.25, z + 0.95), V(w / 2 + 0.4, fh + 0.2, z), V(-w / 2 - 0.4, fh + 0.2, z), 'kawara');
  B.quad(V(-w / 2 - 0.4, fh + 0.15, z), V(w / 2 + 0.4, fh + 0.15, z), V(w / 2 + 0.4, fh - 0.33, z + 0.95), V(-w / 2 - 0.4, fh - 0.33, z + 0.95), 'white', col('#4a443c'));
  B.screen(V(-w / 2, fh + 0.22, z + 0.5), V(w / 2, fh + 0.22, z + 0.5), 0.85, 'railIron');
  B.roof('x', 0, H, 0, w, d, 1.75, 0.75, 'kawara', v === 2 ? col('#a8c0d8') : {}, 'siding', WALL);
  B.box(-w / 2 - 0.75, H + 1.66, -0.2, w / 2 + 0.75, H + 1.95, 0.2, 'kawara', col('#8d949c'), { cw: 1.5 });
  // block wall with a gap for the gate
  for (const [a, b] of [[-w / 2 - 0.5, v === 1 ? -w / 2 + 0.8 : 0.6], [v === 1 ? -w / 2 + 2.4 : 2.6, w / 2 + 0.5]]) {
    if (b - a > 0.4) {
      B.box(a, -1.5, z + 1.7, b, 1.05, z + 1.86, 'concrete', col('#c6c2b8'), { cw: 2 });
      B.box(a, 1.05, z + 1.66, b, 1.16, z + 1.9, 'kawara', {}, { cw: 2 });
    }
  }
  return B.geometry();
}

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
  return B.geometry();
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
  return B.geometry();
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
  return B.geometry();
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
  return B.geometry();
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
  return B.geometry();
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
  for (let i = 0; i < n; i++) B.rect(f, 0.2 + i * sw, 0, 0.2 + (i + 1) * sw, 2.9, i && shop === 'konbini' ? 'konbini' : shop, {}, -0.1);
  B.wall(f, 0.2, 2.9, w - 0.2, gh, 'concrete', WALL);
  const half = Math.min(w / 2 - 0.2, 1.7);
  signBox(B, -half, 2.92, half, 3.66, z + 0.3, shop === 'konbini' ? 'sign11' : shop === 'izakaya' ? 'sign15' : 'sign10');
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
  // blade signs hang out over the pavement, facing the traffic
  const blade = (x, y0, name) => {
    const t = 0.09, out = 1.25, high = out * 2.9;
    B.box(x - t + 0.005, y0, z + 0.12, x + t - 0.005, y0 + high, z + 0.12 + out, 'white', col('#2a2a2e'), { bottom: true });
    B.rect(B.face(V(x + t, 0, z + 0.12 + out), V(0, 0, -1)), 0.02, y0 + 0.04, out - 0.02, y0 + high - 0.04, name, { cell: -2 });
    B.rect(B.face(V(x - t, 0, z + 0.12), V(0, 0, 1)), 0.02, y0 + 0.04, out - 0.02, y0 + high - 0.04, name, { cell: -2 });
    B.box(x - 0.03, y0 + high * 0.8, z, x + 0.03, y0 + high * 0.8 + 0.08, z + 0.14, 'white', col('#444448'));
  };
  blade(-w / 2 + 0.3, gh + 0.4, `vsign${sign}`);
  if (floors > 6) blade(w / 2 - 0.3, gh + 2.2, `vsign${(sign + 3) % 7}`);
  if (floors > 8) blade(-w / 2 + 0.3, gh + 4.8, `vsign${(sign + 5) % 7}`);
  if (v === 3 || v === 0 || v === 6) signBox(B, -w * 0.4, H + 1.3, w * 0.4, H + 1.3 + w * 0.2, z - 0.4, `sign${v === 0 ? 10 : v === 3 ? 15 : 3}`);
  return B.geometry();
}

function vending(T, hex) {
  const B = new Build(T);
  B.box(-0.55, 0, -0.38, 0.55, 1.95, 0.36, 'white', col(hex), { cw: 2 });
  B.rect(B.face(V(-0.52, 0, 0.36), V(1, 0, 0)), 0, 0.06, 1.04, 1.9, 'vending', {}, 0.01);
  return B.geometry();
}

function isHouse(T, variant) {
  // 4 and 5 are houses 1 and 3 with a shop sign
  const v = variant < 4 ? variant : variant === 4 ? 1 : 3;
  const [w, floors, axis, roofColor] = [[7.6, 2, 'x', '#c0483a'], [9.4, 2, 'x', '#6d7378'], [6.8, 2, 'z', '#4b7a5a'], [8.2, 1, 'z', '#8a3b34']][v];
  const B = new Build(T), d = 7, fh = 2.8, H = floors * fh, z = d / 2, white = col('#f3f2ee');
  B.box(-w / 2 - 0.08, -5, -z - 0.08, w / 2 + 0.08, 0.35, z + 0.08, 'concrete', col('#6e6b66'));
  const windowed = (f, x, y, bw) => {
    B.bay(f, x, y, bw, fh, 'winCorr', WALL, 0.1);
    const [u0, u1, v0, v1] = B.T.winCorr.open, a = x + u0 * bw, b = x + u1 * bw, c = y + v0 * fh, e = y + v1 * fh;
    for (const [x0, y0, x1, y1] of [[a - 0.12, c - 0.12, b + 0.12, c], [a - 0.12, e, b + 0.12, e + 0.16], [a - 0.12, c, a, e], [b, c, b + 0.12, e]]) {
      B.rect(f, x0, y0, x1, y1, 'white', white, 0.05);
    }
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
  B.wall(B.face(V(w / 2, 0.3, -z), V(-1, 0, 0)), 0, 0, w, H, 'corrugated', WALL);
  for (const [x, zz] of [[-w / 2, z], [w / 2, z], [-w / 2, -z], [w / 2, -z]]) B.box(x - 0.09, 0.3, zz - 0.09, x + 0.09, H + 0.3, zz + 0.09, 'white', white);
  const span = axis === 'x' ? d : w;
  B.roof(axis, 0, H + 0.3, 0, w, d, span * 0.33, 0.35, 'tin', col(roofColor), 'corrugated', WALL);
  if (v === 2) B.rect(f, w / 2 - 0.5, H + 0.35, w / 2 + 0.5, H + 1.4, 'winCorr', { tint: 1, cell: B.nextCell() }, 0.04);
  B.box(w * 0.18, H + 0.8, -0.9, w * 0.18 + 0.55, H + span * 0.33 + 0.9, -0.35, 'white', col('#cfcdc6'));
  if (variant === 4) signBox(B, -w * 0.32, fh + 0.12, w * 0.32, fh + 0.85, z + 0.18, 'sign12');
  if (variant === 5) signBox(B, -w * 0.3, 2.95, w * 0.3, 3.6, z + 0.18, 'sign13');
  return B.geometry();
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
  return B.geometry();
}

function turfHouse(T, v) {
  const B = new Build(T), units = [3, 2][v], uw = 4.4, d = 7, wh = 2.1, z = d / 2;
  const total = units * uw;
  B.box(-total / 2 - 0.7, -5, -z - 0.6, total / 2 + 0.7, 0.2, z + 0.1, 'rubble', col('#77716a'));
  for (let i = 0; i < units; i++) {
    const cx = -total / 2 + uw * (i + 0.5);
    const front = v === 1 ? '#e8e4da' : i % 2 ? '#6d5445' : '#8a5436';
    const f = B.face(V(cx - uw / 2 + 0.25, 0, z), V(1, 0, 0));
    B.wall(f, 0, 0.2, uw - 0.5, wh, 'siding', col(front, WALL));
    B.tri(V(cx - uw / 2 + 0.25, wh, z), V(cx + uw / 2 - 0.25, wh, z), V(cx, wh + 2, z), 'siding', col(front));
    if (i === Math.floor(units / 2)) B.rect(f, 1.35, 0.2, 2.55, 2.15, 'door', {}, 0.04);
    else B.rect(f, 1.3, 0.8, 2.6, 1.95, 'winCorr', { cell: B.nextCell() }, 0.04);
    B.rect(f, 1.5, 2.45, 2.4, 3.2, 'winCorr', { cell: B.nextCell() }, 0.03);
    B.roof('z', cx, wh, -0.25, uw, d, 2.15, 0.22, 'turf', {});
    for (const s of [-1, 1]) B.screen(V(cx, wh + 2.02, z - 0.06), V(cx + (s * uw) / 2, wh - 0.05, z - 0.06), 0.2, 'white', col('#e9e4d8'), 4);
  }
  // thick turf and stone outer walls
  for (const s of [-1, 1]) {
    const x0 = s > 0 ? total / 2 - 0.2 : -total / 2 - 0.9;
    B.box(x0, 0, -z - 0.4, x0 + 1.1, 1.9, z + 0.15, 'rubble', col('#8a847b'), { top: false, cw: 2 });
    B.box(x0 - 0.05, 1.9, -z - 0.45, x0 + 1.15, 2.35, z + 0.2, 'turf', {}, { cw: 2 });
  }
  return B.geometry();
}

function waterTank(T) {
  const B = new Build(T), steel = col('#3b3d42');
  for (const x of [-1.3, 1.3]) for (const z of [-1.3, 1.3]) B.box(x - 0.09, 0, z - 0.09, x + 0.09, 2.4, z + 0.09, 'white', steel);
  B.box(-1.6, 2.3, -1.6, 1.6, 2.5, 1.6, 'white', steel, { bottom: true });
  B.cyl(0, 2.5, 0, 1.75, 1.68, 3, 14, 'timber', col('#d8c0a0'), false);
  for (const y of [2.8, 3.8, 4.8]) B.cyl(0, y, 0, 1.8, 1.8, 0.09, 14, 'white', steel, false);
  B.cyl(0, 5.5, 0, 2, 0, 1.3, 14, 'shingle', col('#a89a90'), false);
  return B.geometry();
}

function antenna(T) {
  const B = new Build(T), steel = col('#8b8f96');
  B.cyl(0, 0, 0, 0.22, 0.05, 11, 6, 'white', steel);
  for (const [y, half] of [[3, 0.9], [5.5, 0.65], [8, 0.4]]) B.box(-half, y, -0.04, half, y + 0.08, 0.04, 'white', steel);
  B.box(-0.14, 11, -0.14, 0.14, 11.3, 0.14, 'light', { color: C('#ff2a1a'), cell: -1 });
  return B.geometry();
}

// a double-sided sign board of 6 x 1.5 m, centred on its lower edge
function board(T, i) {
  const B = new Build(T);
  B.box(-3.1, -0.08, -0.1, 3.1, 1.58, 0.1, 'white', col('#1c1a1c'), { bottom: true, back: false, cw: 9 });
  signBox(B, -3, 0, 3, 1.5, 0.12, `sign${i}`);
  B.quad(V(3, 0, -0.12), V(-3, 0, -0.12), V(-3, 1.5, -0.12), V(3, 1.5, -0.12), `sign${i}`, { cell: -2 });
  return B.geometry();
}

function column(T) {
  const B = new Build(T), green = col('#1f3d30');
  B.cyl(0, 0, 0, 0.75, 0.75, 0.35, 12, 'white', green);
  for (let i = 0; i < 6; i++) {
    const at = (j, y) => V(Math.cos((j / 6) * Math.PI * 2) * 0.66, y, -Math.sin((j / 6) * Math.PI * 2) * 0.66);
    B.quad(at(i, 0.35), at(i + 1, 0.35), at(i + 1, 2.9), at(i, 2.9), `vsign${[1, 3, 6, 1, 3, 6][i]}`, { cell: -2 });
  }
  B.cyl(0, 2.9, 0, 0.85, 0.8, 0.25, 12, 'white', green);
  B.cyl(0, 3.15, 0, 0.8, 0.1, 0.65, 12, 'slate', col('#6f9a7a'));
  return B.geometry();
}

function lighthouse(T) {
  const B = new Build(T), white = col('#f4f1ea'), red = col('#b8362a');
  let y = 0, r = 2.6;
  for (let i = 0; i < 5; i++) {
    B.cyl(0, y, 0, r, r - 0.2, 3.4, 16, 'white', i % 2 ? red : white, false);
    y += 3.4; r -= 0.2;
  }
  B.cyl(0, y, 0, 2.3, 2.3, 0.3, 16, 'white', col('#33353a'));
  B.cyl(0, y + 0.3, 0, 1.25, 1.25, 1.7, 12, 'glow', {}, false);
  B.cyl(0, y + 0.3, 0, 1.3, 1.3, 1.7, 12, 'light', { color: C('#fff1b8'), cell: -1 }, false);
  B.cyl(0, y + 2, 0, 1.75, 0, 1.6, 16, 'white', red, false);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    B.box(Math.cos(a) * 2.2 - 0.04, y + 0.3, Math.sin(a) * 2.2 - 0.04, Math.cos(a) * 2.2 + 0.04, y + 1.3, Math.sin(a) * 2.2 + 0.04, 'white', col('#33353a'));
  }
  B.rect(B.face(V(-0.7, 0, 2.62), V(1, 0, 0)), 0, 0, 1.4, 2.5, 'door', {});
  return B.geometry();
}

function ledge(T) {
  const B = new Build(T);
  B.box(-0.5, 0, -0.5, 0.5, 1, 0.5, 'concrete', col('#bdb7aa'), { bottom: true, cw: 1, ch: 1 });
  return B.geometry();
}

/* ============================== glass towers ============================== */
function towerMaps(style, tex) {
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
  const lit = (x, y, w, h) => {
    const gr = eg.createLinearGradient(x, y, x, y + h);
    const tint = rand() < 0.2 ? '205,225,255' : '255,200,130';
    gr.addColorStop(0, `rgb(${tint})`); gr.addColorStop(1, `rgba(${tint},.3)`);
    rect(eg, gr, x, y, w, h);
    rect(eg, 'rgba(0,0,0,.5)', x + rand() * w * 0.5, y + h * 0.55, w * 0.4, h * 0.45);
    rect(eg, 'rgba(0,0,0,.45)', x, y, w, h * rand() * 0.45);
  };
  if (style === 4) { // street level: stone piers, shop windows, awnings and names
    const warm = eg.createLinearGradient(0, 110, 0, 512);
    warm.addColorStop(0, '#ffe0a8'); warm.addColorStop(1, '#8a5428');
    rect(g, '#b4aa97', 0, 0, 512, 512);
    for (let i = 0; i < 4; i++) {
      const x = i * 128;
      const gr = g.createLinearGradient(0, 110, 0, 512);
      gr.addColorStop(0, '#6c7d89'); gr.addColorStop(1, '#262c30');
      rect(g, gr, x + 12, 108, 104, 372); rect(rg, 'rgb(0,35,110)', x + 12, 108, 104, 372);
      rect(eg, warm, x + 12, 108, 104, 372);
      for (let k = 0; k < 9; k++) { // plinths, rails of stock, people
        const bx = x + 18 + rand() * 72, by = 300 + rand() * 120, bw = 12 + rand() * 24, bh = 30 + rand() * 80;
        const shade = rand() < 0.55 ? 'rgba(24,18,14,.82)' : `hsla(${18 + rand() * 26},${16 + rand() * 22}%,${34 + rand() * 30}%,.5)`;
        rect(g, shade, bx, by, bw, Math.min(bh, 476 - by)); rect(eg, shade, bx, by, bw, Math.min(bh, 476 - by));
      }
      for (let k = 0; k < 3; k++) { // lamps
        rect(eg, '#fff3d0', x + 24 + k * 34, 204 + rand() * 30, 10, 8); rect(g, '#e8d4a8', x + 24 + k * 34, 204, 10, 6);
      }
      for (const [cx, w] of [[x + 12, 4], [x + 62, 5], [x + 112, 4]]) { rect(g, '#2c2a26', cx, 108, w, 372); rect(eg, '#000', cx, 108, w, 372); }
      rect(g, '#2c2a26', x + 12, 190, 104, 6); rect(eg, '#000', x + 12, 190, 104, 6);
      if (i % 2 === 0) { // awning
        const c = i ? '#284a6e' : '#8a2f2a';
        rect(g, c, x + 6, 112, 116, 66); rect(rg, 'rgb(0,235,0)', x + 6, 112, 116, 66); rect(eg, '#000', x + 6, 112, 116, 66);
        for (let k = 6; k < 116; k += 29) rect(g, 'rgba(255,255,255,.22)', x + k, 112, 14, 66);
        rect(g, 'rgba(0,0,0,.35)', x + 6, 168, 116, 10);
      }
      rect(g, '#1d1f22', x + 10, 46, 108, 46); rect(eg, '#141210', x + 10, 46, 108, 46);
      for (const [ctx, ink] of [[g, '#e8d9b0'], [eg, '#ffe9b8']]) {
        ctx.fillStyle = ink; ctx.font = 'bold 20px Georgia, serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(['MERIDIAN', 'ORCHID BAR', 'NORTHWAY', 'JUNIPER'][i], x + 64, 70, 98);
      }
      rect(g, '#8f8575', x, 0, 10, 512); rect(eg, '#000', x, 0, 10, 512); rect(rg, 'rgb(0,200,0)', x, 0, 10, 512);
    }
    rect(g, '#6f665a', 0, 480, 512, 32); rect(eg, '#000', 0, 480, 512, 32);
    rect(g, '#d6cdbb', 0, 0, 512, 22); rect(eg, '#000', 0, 0, 512, 22);
  } else if (style === 1) { // curtain wall
    glassAt(0, 0, 512, 512);
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) lit(i * 128 + 3, j * 128 + 24, 122, 100);
    for (let x = 0; x <= 512; x += 32) {
      const w = x % 128 === 0 ? 8 : 3;
      rect(g, '#222c36', x - w / 2, 0, w, 512); rect(eg, '#000', x - w / 2, 0, w, 512); rect(rg, 'rgb(0,90,200)', x - w / 2, 0, w, 512);
    }
    for (let y = 0; y < 512; y += 128) { rect(g, '#2c3844', 0, y, 512, 22); rect(eg, '#000', 0, y, 512, 22); rect(g, '#8796a4', 0, y + 22, 512, 3); }
  } else {
    const img = [tex.plaster.image, null, tex.concrete.image, tex.brick.image][style];
    for (let y = 0; y < 512; y += 256) for (let x = 0; x < 512; x += 256) g.drawImage(img, x, y, 256, 256);
    rect(g, ['rgba(214,196,160,.55)', '', 'rgba(200,198,194,.35)', 'rgba(120,60,40,.15)'][style], 0, 0, 512, 512);
    for (let j = 0; j < 4; j++) {
      const y = j * 128;
      if (style === 2) { // ribbon windows
        rect(g, '#2f343a', 0, y + 30, 512, 72); glassAt(0, y + 34, 512, 64);
        for (let i = 0; i < 4; i++) lit(i * 128, y + 34, 128, 64);
        for (let x = 0; x <= 512; x += 32) { rect(g, '#353b42', x - 2, y + 30, 4, 72); rect(eg, '#000', x - 2, y + 30, 4, 72); }
      } else {
        rect(g, 'rgba(255,250,235,.4)', 0, y + 4, 512, 8); rect(g, 'rgba(0,0,0,.25)', 0, y + 12, 512, 4);
        for (let x = 8; x < 512; x += 64) {
          rect(g, style === 3 ? '#e6e0d2' : '#4a4740', x + 6, y + 30, 36, 76);
          glassAt(x + 10, y + 34, 28, 68);
          lit(x + 10, y + 34, 28, 68);
          rect(g, style === 3 ? '#e6e0d2' : '#5a564e', x + 10, y + 66, 28, 4);
          rect(g, '#d8cfb8', x + 2, y + 106, 44, 7); rect(g, 'rgba(0,0,0,.3)', x + 2, y + 113, 44, 5);
        }
      }
    }
  }
  const make = (cv, srgb) => {
    const t = new THREE.CanvasTexture(cv);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  };
  return { map: make(c, true), emissiveMap: make(e, true), aux: make(r, false) };
}

// Windows keep their real size whatever the box is scaled to.
function towerMaterial({ map, emissiveMap, aux }, tileH, allLit) {
  const m = new THREE.MeshStandardMaterial({
    map, emissiveMap, roughnessMap: aux, metalnessMap: aux, emissive: '#ffffff', emissiveIntensity: 0, roughness: 1, metalness: 1,
  });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vSeed;')
      .replace('#include <uv_vertex>', `#include <uv_vertex>
        vec3 sc = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
        vec2 fuv = vec2(abs(normal.x) > .5 ? position.z*sc.z : position.x*sc.x, position.y*sc.y) / vec2(11., ${tileH.toFixed(1)});
        fuv.x += .5;
        if (abs(normal.y) > .5) fuv = vec2(.002);
        vSeed = floor(fract(sin(dot(instanceMatrix[3].xz, vec2(12.9898, 4.1414))) * 43758.5453) * 997.) + normal.x * 3. + normal.z * 7.;
        vMapUv = fuv; vEmissiveMapUv = fuv; vRoughnessMapUv = fuv; vMetalnessMapUv = fuv;`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vSeed;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        ${allLit ? '' : `vec2 pane = floor(vEmissiveMapUv * 4.);
        float h = fract(sin(dot(pane, vec2(12.9898, 78.233)) + floor(vSeed + .5) * 3.17) * 43758.5453);
        totalEmissiveRadiance *= step(.56, h) * (.4 + fract(h * 9.));`}`);
  };
  m.customProgramCacheKey = () => `structure-tower-${tileH}-${allLit}`;
  return m;
}

/* ================================== rocks ================================== */
function rockMaterial() {
  // cracked grain: several octaves of value noise plus dark fissures
  const size = 256, [c, g] = canvas(size), img = g.createImageData(size, size);
  const lattice = (x, y, n, seed) => {
    const fx = (x / size) * n, fy = (y / size) * n, x0 = fx | 0, y0 = fy | 0, tx = fx - x0, ty = fy - y0;
    const at = (i, j) => noise1(((i % n) * 57 + (j % n)) * 0.791 + seed);
    return lerp(lerp(at(x0, y0), at(x0 + 1, y0), tx), lerp(at(x0, y0 + 1), at(x0 + 1, y0 + 1), tx), ty);
  };
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let h = 0.4 * lattice(x, y, 6, 1) + 0.3 * lattice(x, y, 17, 2) + 0.18 * lattice(x, y, 47, 3) + 0.12 * lattice(x, y, 101, 4);
      const crack = Math.abs(lattice(x, y, 9, 5) - 0.5);
      if (crack < 0.035) h -= (0.035 - crack) * 7;
      const v = Math.max(0, Math.min(255, (h - 0.5) * 330 + 128));
      img.data.set([v, v, v, 255], (y * size + x) * 4);
    }
  }
  g.putImageData(img, 0, 0);
  const detail = new THREE.CanvasTexture(c);
  detail.wrapS = detail.wrapT = THREE.RepeatWrapping;
  detail.anisotropy = 4;
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.93 });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uDetail = { value: detail };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vRockP, vRockN;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vec3 rs = vec3(1.0);
        #ifdef USE_INSTANCING
          rs = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
        #endif
        vRockP = position * rs; vRockN = normalize(normal / rs);`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform sampler2D uDetail; varying vec3 vRockP, vRockN;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 tw = pow(abs(vRockN), vec3(4.)); tw /= tw.x + tw.y + tw.z;
        #define ROCK(f) (texture2D(uDetail, vRockP.zy * f).r * tw.x + texture2D(uDetail, vRockP.xz * f).r * tw.y + texture2D(uDetail, vRockP.xy * f).r * tw.z)
        float grain = ROCK(.19), macro = ROCK(.047);
        diffuseColor.rgb *= (.62 + .76 * grain) * (.72 + .56 * macro);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        {
          float bump = grain * .12 + macro * .55;
          vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition);
          vec3 r1 = cross(sy, normal), r2 = cross(normal, sx);
          float det = dot(sx, r1);
          normal = normalize(abs(det) * normal - sign(det) * (dFdx(bump) * r1 + dFdy(bump) * r2));
        }`);
  };
  m.customProgramCacheKey = () => 'structure-rock';
  return m;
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
function lathe(h, rings, seg, radius, colorAt) {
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
  const g = lathe(h, 40, 30, (t, a) => {
    const taper = 1 - (v === 2 ? 0.5 : 0.42) * t + (t > 0.84 ? 0.16 : 0) - (t > 0.74 && t < 0.84 ? 0.1 : 0);
    const talus = 1 + 2.6 * Math.max(0, 0.2 - t) * (1 + 0.35 * Math.sin(a * 5 + v * 2));
    const flute = 0.11 * (Math.abs(Math.sin(a * 4.5 + Math.sin(a * 2 + v) * 1.5)) - 0.6);
    return base * (taper * talus + bed(t * h) * 0.75 + n(t * 0.7, a) + flute) * (t > 0.985 ? 0.6 : 1);
  }, redRock);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const t = p.getY(i) / h;
    p.setX(i, p.getX(i) + Math.sin(t * 3.4 + v) * 0.55 * t);
    p.setZ(i, p.getZ(i) + Math.sin(t * 4.7 + v * 2) * 0.4 * t);
  }
  g.computeVertexNormals();
  return g;
}

// flat-topped mesa, unit size
function butte(v) {
  const n = wobble(v + 31, [[2, 0.14], [5, 0.08], [11, 0.05], [23, 0.035]]);
  const g = lathe(1, 24, 64, (t, a) => {
    const gully = t < 0.45 ? (0.45 - t) * 0.45 * (Math.abs(Math.sin(a * 9 + Math.sin(a * 3 + v) * 2)) - 0.5) : 0;
    const profile = t < 0.45 ? 1.7 - t * 1.45 : 1.02 - (t - 0.45) * 0.22 + 0.03 * Math.sin(t * 38) + 0.035 * Math.sin(t * 17 + v);
    const flute = t > 0.45 ? 0.05 * (Math.abs(Math.sin(a * 13 + Math.sin(a * 4) * 2)) - 0.6) : 0;
    return (profile + gully + flute) * (1 + n(t * 0.4, a)) * (t > 0.99 ? 0.94 : 1);
  }, (c, y, ny) => redRock(c, y * 24, ny));
  return g;
}

// tall dark rock standing in the sea
function seaStack(v) {
  const h = [19, 12, 25][v], R = [3.6, 4.4, 4][v];
  const colour = (c, y, ny, x) => {
    c.set(y < 1.8 ? '#45464a' : '#7d7d7f').multiplyScalar(0.86 + 0.28 * noise1(Math.floor(y * 0.7) + v));
    // turf clings to the higher ledges in patches
    if (ny > 0.55 && y > h * 0.55 && noise1(Math.floor(x * 1.1) * 3.1 + Math.floor(y * 0.5)) > 0.45) c.set('#66743a');
  };
  const column2 = (height, radius, seed) => {
    const n = wobble(seed, [[2, 0.2], [3, 0.15], [5, 0.11], [9, 0.08], [17, 0.045]]);
    return lathe(height, 30, 34, (t, a) => {
      const top = t > 0.72 ? 1 - ((t - 0.72) / 0.28) ** 2 * (0.5 + 0.35 * Math.sin(a * 2 + seed)) : 1;
      const beds = 0.09 * Math.sin(t * height * 1.15 + Math.sin(a * 2 + seed) * 1.8) + 0.05 * Math.sin(t * height * 2.9);
      const flute = 0.13 * (Math.abs(Math.sin(a * 5 + Math.sin(a * 2) * 2 + seed)) - 0.6);
      return radius * (1.3 - 0.6 * t) * (top + n(t * 0.8, a) + beds + flute);
    }, colour);
  };
  const main = column2(h, R, v + 61);
  const lean = main.attributes.position;
  for (let i = 0; i < lean.count; i++) {
    const t = lean.getY(i) / h;
    lean.setX(i, lean.getX(i) + Math.sin(t * 3 + v) * 0.9 * t);
  }
  main.computeVertexNormals();
  const shoulder = column2(h * 0.36, R * 0.7, v + 171);
  shoulder.translate(R * (v % 2 ? -1.15 : 1.15), 0, R * 0.25);
  const g = mergeFlat([main, shoulder]);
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

// organ-pipe basalt
function basalt(v) {
  const pos = [], idx = [], r = rng(v + 77), R = 0.62;
  for (let iz = -4; iz <= 4; iz++) {
    for (let ix = -8; ix <= 8; ix++) {
      const x = ix * R * 1.74 + (iz & 1) * R * 0.87, z = iz * R * 1.5, q = (x / 8.5) ** 2 + (z / 4.5) ** 2;
      if (q > 1) continue;
      const h = 0.6 + (1 - q) * (5 + v * 1.6) * Math.max(0.15, 0.55 - z * 0.13) * (0.8 + 0.4 * r()) + Math.floor(r() * 4) * 0.35;
      const base = pos.length / 3;
      for (const y of [-3, h]) {
        for (let k = 0; k < 6; k++) {
          const a = (k / 6) * Math.PI * 2 + Math.PI / 6;
          pos.push(x + Math.cos(a) * R * 0.97, y, z - Math.sin(a) * R * 0.97);
        }
      }
      for (let k = 0; k < 6; k++) {
        const a = base + k, b = base + ((k + 1) % 6);
        idx.push(a, b, a + 6, b, b + 6, a + 6);
      }
      for (let k = 1; k < 5; k++) idx.push(base + 6, base + 6 + k, base + 7 + k);
    }
  }
  return meshGeo(pos, idx, (c, y, ny, x) => {
    c.set(ny > 0.8 ? '#8a8c82' : '#62656c').multiplyScalar(0.75 + 0.55 * noise1(Math.floor(x * 1.3) + v));
  });
}

// cliff: front face is +z, a notch in the middle takes the waterfall
function cliffShape(v) {
  const W = [48, 40][v], Hh = [27, 21][v];
  const env = (x) => Math.max(0, Math.sin(Math.PI * (x / W + 0.5))) ** 0.55;
  const top = (x) => Hh * env(x) * (1 + 0.07 * Math.sin(x * 0.33 + v) + 0.04 * Math.sin(x * 1.1)) - (Math.abs(x) < 3.6 ? 1.5 : 0);
  const front = (x, y) => {
    const column2 = Math.abs(x) < 4.2 ? -1.2 : noise1(Math.floor(x / 1.6 + 40) * 3.7 + v) * 2.3 + 0.25 * Math.sin((x / 1.6) * Math.PI * 2);
    const ledge2 = -0.5 * Math.floor(y / 5.5 + 0.6 * Math.sin(x * 0.23 + v));
    return 1.8 * Math.sin(x * 0.16 + v * 2) + 0.8 * Math.sin(x * 0.47 + y * 0.13) + column2 + ledge2 - y * 0.07 + 2;
  };
  return { W, H: Hh, top, front };
}

function cliff(v) {
  const s = cliffShape(v), nu = 120, nf = 26, nt = 5, nb = 5, rows = nf + nt + nb + 1, pos = [], idx = [];
  for (let i = 0; i <= nu; i++) {
    const x = -s.W / 2 + (s.W * i) / nu, h = s.top(x);
    for (let j = 0; j <= nf; j++) {
      const y = -4 + ((h + 4) * j) / nf;
      // scree fans out at the foot, except where the fall's pool sits
      const scree = Math.max(0, 4.5 - y) * Math.min(1, Math.max(0, (Math.abs(x) - 5) / 4)) * (1.2 + 0.5 * Math.sin(x * 0.7 + v));
      pos.push(x, y, s.front(x, y) + scree);
    }
    const lip = s.front(x, h);
    for (let j = 1; j <= nt; j++) {
      const t = j / nt;
      pos.push(x, h + Math.sin(t * 2.6) * 1.2 * noise1(i * 0.37 + j) - (Math.abs(x) < 3.6 ? 0.3 : 0), lerp(lip, -9, t));
    }
    for (let j = 1; j <= nb; j++) pos.push(x, lerp(h, -5, j / nb), lerp(-9, -20, j / nb));
  }
  for (let i = 0; i < nu; i++) {
    for (let j = 0; j < rows - 1; j++) {
      const a = i * rows + j, c = a + rows;
      idx.push(a, c, a + 1, c, c + 1, a + 1);
    }
  }
  return meshGeo(pos, idx, (c, y, ny, x) => {
    const patch = noise1(Math.floor(x * 0.9) * 7.3 + Math.floor(y * 0.6) * 3.1);
    if ((ny > 0.42 && (y > s.top(x) - 2.5 || patch > 0.72)) || (y < 3.5 && ny > 0.3)) c.set('#62702c').lerp(C('#848a38'), patch);
    else c.set('#6b6a68').multiplyScalar(0.7 + 0.6 * noise1(Math.floor(x / 1.6 + 40) + v * 9) + (y < 3 ? -0.2 : 0));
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

/* ================================== cacti ================================== */
function cactusTube(out, path, radius, ribs = 15) {
  const seg = ribs * 2, base = out.pos.length / 3, c = new THREE.Color();
  path.forEach((P, i) => {
    const T = V().subVectors(path[Math.min(path.length - 1, i + 1)], path[Math.max(0, i - 1)]).normalize();
    const U = V(0, 0, 1).cross(T).normalize(), W = V().crossVectors(T, U);
    for (let j = 0; j <= seg; j++) {
      const a = ((j % seg) / seg) * Math.PI * 2, rib = Math.cos(a * ribs);
      const rr = radius(i / (path.length - 1)) * (1 + 0.1 * rib);
      out.pos.push(P.x + (U.x * Math.cos(a) + W.x * Math.sin(a)) * rr, P.y + (U.y * Math.cos(a) + W.y * Math.sin(a)) * rr, P.z + (U.z * Math.cos(a) + W.z * Math.sin(a)) * rr);
      c.set('#76905a').multiplyScalar(0.82 + 0.28 * rib);
      if (rib > 0.95 && (i + j) % 2) c.lerp(C('#c9bd92'), 0.45);
      out.col.push(c.r, c.g, c.b);
    }
  });
  for (let i = 0; i < path.length - 1; i++) {
    for (let j = 0; j < seg; j++) {
      const a = base + i * (seg + 1) + j, d = a + seg + 1;
      out.idx.push(a, a + 1, d, a + 1, d + 1, d);
    }
  }
}

function cactusGeo(build) {
  const out = { pos: [], col: [], idx: [] };
  build(out);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(out.pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(out.col, 3));
  g.setIndex(out.idx);
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

function saguaro(v) {
  return cactusGeo((out) => {
    const h = [7, 5.4, 8.4][v], R = 0.43;
    const trunk = [];
    for (let i = 0; i <= 6; i++) trunk.push(V(0, -0.3 + (h + 0.3) * (i / 6), 0));
    for (const t of [0.14, 0.26, 0.33]) trunk.push(V(0, h + t, 0));
    cactusTube(out, trunk, (t) => (t < 0.82 ? R * (0.9 + 0.12 * Math.sin(t * 3)) : R * Math.max(0.05, Math.cos(((t - 0.82) / 0.18) * 1.52))));
    const arms = [[[1, 0.42, 2.6], [-1, 0.55, 1.8]], [[-1, 0.48, 1.7]], [[1, 0.35, 3], [-1, 0.5, 2.4], [1, 0.62, 1.4]]][v];
    for (const [side, at, rise] of arms) {
      const y = h * at, path = [];
      const curve = new THREE.QuadraticBezierCurve3(V(side * 0.2, y, 0), V(side * 1.25, y, side * 0.1), V(side * 1.25, y + 0.95, side * 0.15));
      path.push(...curve.getPoints(6));
      for (let i = 1; i <= 2; i++) path.push(V(side * 1.25, y + 0.95 + (rise * i) / 2, side * 0.15));
      for (const t of [0.12, 0.2]) path.push(V(side * 1.25, y + 0.95 + rise + t, side * 0.15));
      cactusTube(out, path, (t) => (t < 0.84 ? 0.25 : 0.25 * Math.max(0.05, Math.cos(((t - 0.84) / 0.16) * 1.52))), 12);
    }
  });
}

function barrelCactus() {
  return cactusGeo((out) => {
    for (const [x, z, s] of [[0, 0, 1], [0.75, 0.3, 0.6], [-0.5, 0.55, 0.45]]) {
      const path = [];
      for (let i = 0; i <= 10; i++) path.push(V(x, -0.1 + s * 0.85 * Math.sin((i / 10) * 1.571), z));
      cactusTube(out, path, (t) => s * 0.46 * Math.sqrt(Math.max(0.02, 1 - ((Math.sin(t * 1.571) - 0.4) / 0.61) ** 2)), 14);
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

/* ================================= assembly ================================= */
export function initStructures(assets) {
  const atlas = paintAtlas(assets.tex), T = atlas.T;
  const kit = kitMaterial(atlas), rock = rockMaterial();
  const cactus = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 });
  const towers = [0, 1, 2, 3].map((i) => towerMaterial(towerMaps(i, assets.tex), 13));
  const lobby = towerMaterial(towerMaps(4, assets.tex), 4.8);
  const water = waterMaterials();
  const wire = new THREE.LineBasicMaterial({ color: '#141416', transparent: true, opacity: 0.75 });

  const parts = {};
  const part = (name, geo, mat = kit) => { parts[`st_${name}`] = [geo, mat]; };
  const many = (name, n, fn, mat) => { for (let i = 0; i < n; i++) part(`${name}${i}`, fn(T, i), mat); };

  many('med', 4, medHouse);
  many('haus', 3, haussmann);
  many('deco', 3, artDeco);
  many('chalet', 3, chalet);
  many('jp', 3, jpHouse);
  many('tokyo', 8, tokyoBuilding);
  many('isle', 6, isHouse);
  many('turf', 2, turfHouse);
  part('church', church(T)); part('barn', barn(T)); part('fence', fence(T)); part('pole', utilityPole(T));
  part('torii', roadTorii(T)); part('seatorii', seaTorii(T)); part('lantern', lantern(T)); part('pagoda', pagoda(T));
  part('vend0', vending(T, '#c93a32')); part('vend1', vending(T, '#e9ecee')); part('vend2', vending(T, '#2b5fa8'));
  part('ischurch', icelandChurch(T)); part('lighthouse', lighthouse(T)); part('column', column(T));
  part('tank', waterTank(T)); part('antenna', antenna(T)); part('ledge', ledge(T));
  for (let i = 0; i < 6; i++) part(`board${i}`, board(T, i));

  const unit = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  towers.forEach((m, i) => part(`tower${i}`, unit, m));
  part('lobby', unit, lobby);

  for (let i = 0; i < 3; i++) {
    part(`saguaro${i}`, saguaro(i), cactus);
    part(`hoodoo${i}`, hoodoo(i), rock);
    part(`stack${i}`, seaStack(i), rock);
    part(`basalt${i}`, basalt(i), rock);
  }
  part('barrel', barrelCactus(), cactus);
  part('butte0', butte(0), rock); part('butte1', butte(1), rock);
  part('cliff0', cliff(0), rock); part('cliff1', cliff(1), rock);
  part('cairn0', cairn(0), rock); part('cairn1', cairn(1), rock);

  const falls = [waterfall(0), waterfall(1)];
  const disc = foamRing(0.001), ring = foamRing(0.45), puffGeo = new THREE.PlaneGeometry(1, 1);
  const sag = new THREE.BufferGeometry().setFromPoints(
    Array.from({ length: 9 }, (_, i) => V(i / 8, -2.2 * (i / 8) * (1 - i / 8), 0)),
  );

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
  const wires = (ctx, s, d) => {
    const next = s + 40, y0 = ctx.roadY(s) - 0.3, y1 = ctx.roadY(next) - 0.3;
    const dx = ctx.roadX(next) - ctx.roadX(s), len = Math.hypot(dx, 40);
    const span = new THREE.Group();
    for (const [off, h] of [[-0.95, 11.1], [-0.5, 11.1], [0.5, 11.1], [0.95, 11.1], [-0.7, 10.45], [0.7, 10.45], [0.1, 8.0]]) {
      const l = new THREE.Line(sag, wire);
      l.position.set(0, h, off);
      l.rotation.z = Math.atan2(y1 - y0, len);
      l.scale.set(Math.hypot(len, y1 - y0), 1, 1);
      span.add(l);
    }
    ctx.add(span, s, d, y0, Math.atan2(40, dx));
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
          const d = 22 + rnd() * 4, v = Math.floor(rnd() * 3);
          put(`st_deco${v}`, s, d, { y: footing(ctx, s, d, 5) + 0.15, rot: facing(ctx, s, 1) + (rnd() - 0.5) * 0.1, color: C(pick(['#f7b6c6', '#aee6d6', '#a6d8f2', '#ffd0a3', '#f8e79c', '#f7f2ea', '#d8c3f0'], rnd())) });
        }
        if (rnd() < coast * 0.45) {
          const d = 45 + rnd() * 30, v = Math.floor(rnd() * 3);
          put(`st_deco${v}`, s + 6, d, { y: footing(ctx, s + 6, d, 5), rot: facing(ctx, s, 1) + (rnd() - 0.5) * 0.5, color: C(pick(['#f4d3c2', '#cfe8e2', '#f7f2ea', '#f3dfae'], rnd())) });
        }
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
      for (const side of [-1, 1]) {
        for (let i = 0; i < 4; i++) {
          const s = s0 + 10 + i * 20;
          if (rnd() < city * 0.92) {
            const w = 13 + rnd() * 6, depth = 11 + rnd() * 6, height = 16 + rnd() * rnd() * 68;
            const d = side * (15.5 + depth / 2), y = ctx.roadY(s) - 0.6, rot = facing(ctx, s, side);
            tower(ctx, s, d, rot, w, depth, height, y);
            const r = rnd(), sign = Math.floor(rnd() * 6);
            if (r < 0.25) put(`st_board${sign}`, s, side * 15.0, { y: y + 5.4, rot, scale: uni(1) });
            else if (r < 0.42) put(`st_board${sign}`, s - w * 0.4, side * 13.2, { y: y + 5.5 + rnd() * 2, rot: heading(ctx, s), scale: uni(0.6) });
          }
          if (rnd() < city * 0.7) {
            const d = side * (45 + rnd() * 100);
            tower(ctx, s + rnd() * 10, d, facing(ctx, s, side), 16 + rnd() * 10, 14 + rnd() * 10, 30 + rnd() * rnd() * 90, ctx.roadY(s) - 1);
          }
        }
      }
    }
    if (hills > 0) {
      for (let i = 0; i < 16; i++) {
        const side = rnd() < 0.5 ? -1 : 1, s = s0 + rnd() * 80, d = side * (11.5 + rnd() ** 1.6 * 60);
        if (rnd() < hills) put(`st_saguaro${Math.floor(rnd() * 3)}`, s, d, { rot: rnd() * 6.3, scale: uni(0.65 + rnd() * 0.55), sink: 0.15 });
      }
      for (let i = 0; i < 12; i++) {
        const s = s0 + rnd() * 80, d = (rnd() < 0.5 ? -1 : 1) * (10.6 + rnd() * 14);
        if (rnd() < hills) put('st_barrel', s, d, { rot: rnd() * 6.3, scale: uni(0.6 + rnd() * 0.8), sink: 0.08 });
      }
      // pinnacles on the canyon floor and along the rim
      for (let i = 0; i < 2; i++) {
        const s = s0 + rnd() * 80, side = rnd() < 0.5 ? -1 : 1;
        if (rnd() < hills * 0.6) {
          const size = 0.4 + rnd() * 0.45, d = side * (15 + size * 4 + rnd() * 8);
          put(`st_hoodoo${Math.floor(rnd() * 3)}`, s, d, { rot: rnd() * 6.3, scale: uni(size), sink: 1 });
        }
      }
      for (let i = 0; i < 6; i++) {
        const s = s0 + rnd() * 80, d = (rnd() < 0.5 ? -1 : 1) * (55 + rnd() * 90);
        if (rnd() < hills) put(`st_hoodoo${Math.floor(rnd() * 3)}`, s, d, { rot: rnd() * 6.3, scale: uni(0.8 + rnd() * 1.1), sink: 2 });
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
      for (const [row, chance, gap] of [[16.5, 0.6, 12], [30, 0.65, 11], [45, 0.6, 11], [63, 0.5, 12], [90, 0.35, 16]]) {
        for (let s = s0 + (row % 7); s < s0 + 80; s += gap) {
          if (rnd() < coast * chance) {
            const d = row + rnd() * 6, v = Math.floor(rnd() * 4), sj = s + rnd() * 3;
            put(`st_med${v}`, sj, d, { y: footing(ctx, sj, d, 3.5) + 0.4, rot: facing(ctx, sj, 1) + (rnd() - 0.5) * 0.55, color: C(pick(walls, rnd())) });
          }
        }
      }
      if (k % 9 === 4 && coast > 0.6) {
        const s = s0 + 40, d = -(33 + rnd() * 5);
        put('st_basalt1', s, d, { y: 0.1, scale: [1, 0.55, 1.3], rot: heading(ctx, s) });
        put('st_lighthouse', s, d, { y: 2, rot: facing(ctx, s, -1) });
        effect(ctx, ring, water.foam, s, d, 0.15, 0, 12);
      }
    }
    if (city > 0) {
      const stone = ['#f3ead6', '#ece0c6', '#f7f1e3', '#e4d8c2'];
      for (const side of [-1, 1]) {
        for (let i = 0; i < 5; i++) {
          const s = s0 + 8 + i * 16;
          if (rnd() < city * 0.97) {
            put(`st_haus${Math.floor(rnd() * 3)}`, s, side * 22.5, { y: ctx.roadY(s) - 0.25, rot: facing(ctx, s, side), scale: [along(ctx, s), 0.96 + rnd() * 0.08, 1], color: C(pick(stone, rnd())) });
          }
          if (rnd() < city * 0.55) {
            put(`st_haus${Math.floor(rnd() * 3)}`, s + 5, side * (50 + rnd() * 24), { y: ctx.roadY(s) - 1, rot: facing(ctx, s, side) + (rnd() < 0.3 ? Math.PI / 2 : 0), color: C(pick(stone, rnd())) });
          }
          if (rnd() < city * 0.3) put(`st_haus${Math.floor(rnd() * 3)}`, s, side * (95 + rnd() * 60), { y: ctx.roadY(s) - 1, rot: rnd() * 6.3, color: C(pick(stone, rnd())) });
        }
      }
      for (let i = 0; i < 2; i++) {
        const s = s0 + 20 + i * 40, side = rnd() < 0.5 ? -1 : 1;
        if (rnd() < city * 0.45) put('st_column', s + 5, side * 13.6, { y: ctx.roadY(s) - 0.25, rot: rnd() * 6.3 });
      }
    }
    if (hills > 0) {
      for (let i = 0; i < 9; i++) {
        const s = s0 + rnd() * 80, side = rnd() < 0.5 ? -1 : 1, d = side * (17 + rnd() ** 1.4 * 62);
        if (rnd() < hills * 0.55) {
          put(`st_chalet${Math.floor(rnd() * 3)}`, s, d, { y: footing(ctx, s, d, 4) + 0.35, rot: facing(ctx, s, side) + (rnd() - 0.5) * 0.7, color: C(pick(['#ffffff', '#e8d6c4', '#c9b3a2', '#f4e2cc'], rnd())) });
        }
      }
      if (rnd() < hills * 0.22) {
        const side = rnd() < 0.5 ? -1 : 1, s = s0 + rnd() * 80, d = side * (22 + rnd() * 30);
        put('st_barn', s, d, { y: footing(ctx, s, d, 5) + 0.2, rot: facing(ctx, s, side) + (rnd() - 0.5), color: C('#cdb9a6') });
      }
      if (k % 9 === 2 && rnd() < hills) {
        const side = k % 2 ? -1 : 1, s = s0 + 40, d = side * (30 + rnd() * 14);
        put('st_church', s, d, { y: footing(ctx, s, d, 7) + 0.4, rot: facing(ctx, s, side) * 0.75 });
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
    const houses = (s, d, side, chance, y) => {
      if (rnd() < chance) {
        put(`st_jp${Math.floor(rnd() * 3)}`, s, d, { y: y ?? footing(ctx, s, d, 4) + 0.3, rot: facing(ctx, s, side) + (rnd() - 0.5) * 0.25, color: C(pick(walls, rnd())) });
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
            put(`st_tokyo${Math.floor(rnd() * 8)}`, s2, d, { y: ctx.roadY(s2) - 0.5, rot: facing(ctx, s2, side), scale: [1.25, 1.1 + rnd() * 0.45, 1], color: C(pick(walls2, rnd())) });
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
        if (k % 17 === 6) {
          // a tunnel of gates
          for (let s = s0 + 4; s < s0 + 80; s += 5) put('st_torii', s, 0, { y: ctx.roadY(s) - 0.1, rot: heading(ctx, s), scale: [1, 0.95, 1] });
        } else if (k % 4 === 2) {
          put('st_torii', s0 + 40, 0, { y: ctx.roadY(s0 + 40) - 0.1, rot: heading(ctx, s0 + 40), scale: [1.05, 1.1, 1.1] });
        }
      }
      if (k % 11 === 4 && rnd() < hills) {
        const side = k % 2 ? -1 : 1, s = s0 + 40, d = side * (36 + rnd() * 16);
        put('st_pagoda', s, d, { y: footing(ctx, s, d, 4) + 0.6, rot: facing(ctx, s, side) });
      }
      for (let i = 0; i < 3; i++) {
        const side = rnd() < 0.5 ? -1 : 1, s = s0 + 12 + i * 27, d = side * (19 + rnd() * 30);
        houses(s, d, side, hills * 0.2);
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
      const walls = ['#b83a30', '#31639c', '#e3b33c', '#3f7350', '#efede7', '#4a5058', '#86a9bc', '#d9744a'];
      for (const side of [-1, 1]) {
        for (const [row, chance, gap] of [[18.5, 0.85, 11.5], [31, 0.6, 12], [48, 0.4, 14]]) {
          for (let s = s0 + 4 + (row % 5); s < s0 + 80; s += gap) {
            if (rnd() < city * chance) {
              const sj = s + rnd() * 1.5, d = side * (row + rnd() * 1.5);
              put(`st_isle${rnd() < 0.07 ? 4 + Math.floor(rnd() * 2) : Math.floor(rnd() * 4)}`, sj, d, { y: ctx.roadY(sj) - 0.3, rot: facing(ctx, sj, side) + (row > 20 ? (rnd() - 0.5) * 0.7 : 0), color: C(pick(walls, rnd())) });
            }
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
      if (k % 5 === 3 && rnd() < hills) {
        const side = k % 2 ? -1 : 1, s = s0 + 20, d = side * (21 + rnd() * 10);
        put(`st_turf${rnd() < 0.6 ? 0 : 1}`, s, d, { y: footing(ctx, s, d, 5) + 0.3, rot: facing(ctx, s, side) + (rnd() - 0.5) * 0.5 });
      }
      for (let s = s0 + 8; s < s0 + 80; s += 16) {
        if (rnd() < hills * 0.3) put(`st_cairn${rnd() < 0.5 ? 0 : 1}`, s + rnd() * 6, (rnd() < 0.5 ? -1 : 1) * (10.6 + rnd() * 5), { rot: rnd() * 6.3, scale: uni(0.8 + rnd() * 0.6), sink: 0.15 });
      }
    }
  }

  const regions = { usa, europe, japan, iceland };
  return {
    parts,
    setNight(night) {
      kit.emissiveIntensity = 0.03 + night * 1.5;
      for (const m of towers) m.emissiveIntensity = 0.02 + night * 1.25;
      lobby.emissiveIntensity = 0.03 + night * 0.9;
      water.shared.uNight.value = night;
    },
    populate(ctx) {
      const [coast, city, hills] = ctx.weights.map((w) => Math.min(1, Math.max(0, (w - 0.35) / 0.55)));
      regions[ctx.region]?.(ctx, coast, city, hills);
    },
  };
}
