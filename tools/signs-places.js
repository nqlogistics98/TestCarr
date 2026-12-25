// Painting of the destinations' road signs (see src/signs-places-content.js). Runs inside signs-page.js,
// which hands over its drawing helpers.
import * as P from '../src/signs-places-content.js';

export function placeCells(h) {
  const { text, rect, poly, line, disc, linear, noise, weatherDirt, shapeFill, pictogram, arrow, unit } = h;
  const look = (s) => P.COUNTRY[s.cc];
  const WHITE = '#f6f7f2', INK = '#15161a', YELLOW = '#f6c50f', RED = '#c31d24';

  function board(g, w, hh, bg, fg, radius = 16) {
    rect(g, bg, 0, 0, w, hh);
    g.strokeStyle = fg; g.lineWidth = 4; g.beginPath(); g.roundRect(8, 8, w - 16, hh - 16, radius); g.stroke();
  }

  // figures drawn in a 100 x 100 box, like pictogram() in signs-page.js
  function figure(g, name, x, y, size, c = INK) {
    g.save(); g.translate(x, y); g.scale(size / 100, size / 100);
    const F = (pts) => poly(g, c, pts);
    const L = (pts, lw) => line(g, c, lw, pts);
    if (name === 'children') { // two children running across
      disc(g, c, -16, -34, 9); L([[-18, -20], [-12, 6]], 11); L([[-12, 6], [-26, 22], [-34, 40]], 8); L([[-12, 6], [0, 22], [-2, 40]], 8);
      L([[-18, -18], [-32, -6], [-36, 6]], 6); L([[-18, -18], [0, -10], [14, -16]], 6);
      disc(g, c, 24, -18, 7.5); L([[22, -6], [26, 14]], 9); L([[26, 14], [16, 28], [12, 40]], 7); L([[26, 14], [38, 26], [36, 40]], 7);
      L([[22, -4], [12, 6]], 5); L([[22, -4], [36, 2], [44, -4]], 5);
    } else if (name === 'cow') {
      F([[-38, -10], [-20, -16], [14, -16], [22, -24], [32, -28], [46, -18], [44, -10], [34, -10], [28, 8], [20, 14], [-30, 14], [-38, 6]]);
      for (const lx of [-32, -20, 8, 20]) L([[lx, 8], [lx + (lx < 0 ? -2 : 2), 36]], 7);
      L([[30, -28], [24, -40]], 4); L([[38, -28], [46, -38]], 4); L([[-38, -8], [-46, 6], [-44, 22]], 3.5);
      disc(g, c, 4, 16, 8);
    } else if (name === 'monkey') {
      disc(g, c, 14, -24, 13); disc(g, c, 3, -24, 6); disc(g, c, 27, -24, 6);
      F([[2, -14], [24, -14], [22, 16], [6, 26], [-16, 24], [-14, 2]]);
      L([[6, -6], [-8, 6], [-10, 24]], 8); L([[18, -4], [30, 10], [28, 26]], 8);
      L([[0, 18], [14, 28], [12, 40], [24, 40]], 8);
      g.strokeStyle = c; g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); g.moveTo(-14, 20); g.bezierCurveTo(-42, 26, -48, -2, -32, -12); g.bezierCurveTo(-22, -16, -20, -4, -28, -2); g.stroke();
    } else if (name === 'steep') {
      F([[-46, 30], [46, 30], [46, -24]]);
      text(g, '10%', -12, -12, 'barlowb', 30, c, {});
    } else pictogram(g, name, 0, 0, 100, c);
    g.restore();
  }

  // small white emblems for the brown tourist signs
  function emblem(g, name, x, y, r) {
    g.save(); g.translate(x, y); g.scale(r / 50, r / 50);
    const c = '#f7f3e4';
    const F = (pts) => poly(g, c, pts);
    if (name === 'mountain') { F([[-48, 34], [-14, -26], [2, 2], [16, -14], [48, 34]]); disc(g, c, 26, -30, 9); }
    else if (name === 'boat') {
      F([[-46, 12], [46, 12], [30, 32], [-32, 32]]); F([[-4, -38], [-4, 6], [-34, 6]]); F([[4, -28], [4, 6], [28, 6]]);
      for (let i = -2; i <= 2; i++) line(g, c, 3, [[i * 18 - 7, 42], [i * 18, 39], [i * 18 + 7, 42]]);
    } else if (name === 'house') {
      F([[-50, -8], [-30, -30], [30, -30], [50, -8]]); rect(g, c, -38, -4, 76, 6);
      for (const px of [-34, -12, 10, 28]) rect(g, c, px, 2, 7, 30);
      rect(g, c, -46, 32, 92, 7);
    } else if (name === 'gate') {
      F([[-40, 38], [-40, -14], [-30, -22], [30, -22], [40, -14], [40, 38], [16, 38], [16, 8], [0, -10], [-16, 8], [-16, 38]]);
      for (const px of [-28, -10, 8, 24]) rect(g, c, px, -34, 8, 12);
    } else if (name === 'flower') {
      for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; g.fillStyle = c; g.beginPath(); g.ellipse(Math.cos(a) * 22, Math.sin(a) * 22, 20, 11, a, 0, 7); g.fill(); }
      disc(g, '#f0c040', 0, 0, 12);
    } else if (name === 'tree') {
      for (const [px, py, pr] of [[-18, -8, 20], [2, -24, 22], [20, -6, 20], [0, 0, 22]]) disc(g, c, px, py, pr);
      F([[-6, 8], [6, 8], [9, 40], [-9, 40]]);
    }
    g.restore();
  }

  // one or two lines of lettering: local script large, latin small underneath
  function stacked(g, s, local, latin, x, y, H, color, maxW, align = 'left') {
    const L = look(s);
    if (latin) {
      text(g, local, x, y - H * 0.17, L.font, H * 0.45, color, { align, maxW });
      text(g, latin, x, y + H * 0.29, L.latin, H * 0.26, color, { align, maxW });
    } else text(g, local, x, y, L.font, H * 0.5, color, { align, maxW });
  }

  const PAINT = {
    speed(g, w, hh, s) {
      disc(g, WHITE, w / 2, hh / 2, w / 2);
      disc(g, RED, w / 2, hh / 2, w * 0.47); disc(g, '#f8f8f3', w / 2, hh / 2, w * 0.365);
      text(g, s.v, w / 2, hh / 2 + 1, 'barlowb', hh * 0.45, INK, { maxW: w * 0.6 });
    },
    name(g, w, hh, s) {
      const L = look(s);
      if (s.cc === 'gb') {
        rect(g, '#f4f4ee', 0, 0, w, hh);
        g.strokeStyle = INK; g.lineWidth = 5; g.strokeRect(9, 9, w - 18, hh - 18);
        text(g, s.top, w / 2, hh * 0.22, L.font, hh * 0.13, RED, { spacing: 4, maxW: w - 60 });
        text(g, s.main, w / 2, hh * 0.52, L.font, hh * 0.3, INK, { maxW: w - 50 });
        text(g, s.sub, w / 2, hh * 0.8, L.font, hh * 0.16, RED, { maxW: w - 60 });
        return;
      }
      const bg = s.cc === 'sg' ? L.brown : L.board;
      board(g, w, hh, bg, WHITE);
      const local = L.font, latin = L.latin;
      const roman = s.cc === 'vn' || s.cc === 'id' || s.cc === 'sg';
      text(g, s.top, w / 2, hh * 0.22, roman ? latin : local, hh * 0.15, WHITE, { maxW: w - 60, spacing: roman ? 3 : 0 });
      text(g, s.main, w / 2, hh * 0.52, local, hh * 0.34, WHITE, { maxW: w - 50 });
      const sub = /^[\x20-\u024f\u1e00-\u1eff·]+$/.test(s.sub) ? latin : local;
      text(g, s.sub, w / 2, hh * 0.81, sub, hh * 0.15, '#eef2f8', { maxW: w - 50 });
    },
    dir(g, w, hh, s) {
      const L = look(s);
      board(g, w, hh, L.board, WHITE);
      const n = s.rows.length, H = (hh - 30) / n;
      s.rows.forEach(([way, local, latin, dist], i) => {
        const y = 15 + H * (i + 0.5), right = way === 'r';
        if (i) rect(g, 'rgba(246,247,242,.55)', 20, 15 + H * i - 1, w - 40, 2);
        arrow(g, WHITE, right ? w - 46 : 46, y, way === 'u' ? 0 : right ? Math.PI / 2 : -Math.PI / 2, Math.min(H * 0.62, 50), 9);
        const shown = dist && s.cc !== 'sg';
        const x0 = right ? 30 : 84, x1 = right ? w - 84 : w - 30;
        stacked(g, s, local, latin, x0, y, Math.min(H, 92), WHITE, x1 - x0 - (shown ? 74 : 0));
        if (shown) text(g, String(dist), x1, y, L.latin, Math.min(H * 0.4, 36), WHITE, { align: 'right', maxW: 68 });
      });
    },
    brown(g, w, hh, s) {
      const L = look(s);
      board(g, w, hh, L.brown, '#f3ecd8', 12);
      emblem(g, s.art, hh * 0.56, hh * 0.5, hh * 0.3);
      const x = hh * 1.02, maxW = w - x - 24;
      const sub = /^[\x20-\u024f\u1e00-\u1eff·]+$/.test(s.sub) ? L.latin : L.font;
      text(g, s.main, x + maxW / 2, hh * 0.37, L.font, hh * 0.27, '#f7f3e4', { maxW });
      text(g, s.sub, x + maxW / 2, hh * 0.71, sub, hh * 0.17, '#f7f3e4', { maxW });
    },
    warn(g, w, hh, s) {
      const style = look(s).warn;
      if (style === 'diamond') {
        shapeFill(g, YELLOW, 'diamond', w, hh);
        shapeFill(g, INK, 'diamond', w, hh, 0.07); shapeFill(g, YELLOW, 'diamond', w, hh, 0.14);
        figure(g, s.art, w / 2, hh / 2, w * 0.56);
        return;
      }
      const field = style === 'triangle' ? '#f8f8f3' : YELLOW;
      shapeFill(g, field, 'triangle', w, hh);
      shapeFill(g, style === 'cn' ? INK : RED, 'triangle', w, hh, 0.05);
      shapeFill(g, field, 'triangle', w, hh, style === 'cn' ? 0.22 : 0.27);
      figure(g, s.art, w / 2, hh * 0.64, w * 0.4);
    },
    plate(g, w, hh, s) {
      const L = look(s);
      rect(g, '#f7f7f1', 0, 0, w, hh);
      g.strokeStyle = INK; g.lineWidth = 3; g.beginPath(); g.roundRect(5, 5, w - 10, hh - 10, 6); g.stroke();
      text(g, s.plate, w / 2, hh / 2 + 1, L.font, hh * 0.48, INK, { maxW: w - 26 });
    },
    text(g, w, hh, s) {
      const L = look(s), ban = s.main.startsWith('禁');
      board(g, w, hh, ban ? '#f7f7f1' : YELLOW, ban ? RED : INK, 10);
      const ink = ban ? RED : INK;
      const sub = /^[\x20-\u024f\u1e00-\u1eff·]+$/.test(s.sub) ? L.latin : L.font;
      text(g, s.main, w / 2, hh * 0.38, L.font, hh * 0.34, ink, { maxW: w - 34 });
      text(g, s.sub, w / 2, hh * 0.73, sub, hh * 0.19, ink, { maxW: w - 34 });
    },
    street(g, w, hh, s) {
      const L = look(s);
      if (s.cc === 'gb') {
        rect(g, '#f4f4ee', 0, 0, w, hh);
        g.strokeStyle = INK; g.lineWidth = 3; g.strokeRect(5, 5, w - 10, hh - 10);
        text(g, s.text, 18, hh / 2 + 1, L.font, hh * 0.42, INK, { align: 'left', maxW: w - 90 });
        text(g, s.latin, w - 18, hh / 2 + 1, L.font, hh * 0.38, RED, { align: 'right' });
        return;
      }
      board(g, w, hh, L.plate, WHITE, 8);
      if (s.latin) {
        text(g, s.text, w / 2, hh * 0.38, L.font, hh * 0.42, WHITE, { maxW: w - 34 });
        text(g, s.latin, w / 2, hh * 0.76, L.latin, hh * 0.22, WHITE, { maxW: w - 34 });
      } else text(g, s.text, w / 2, hh / 2 + 1, L.font, hh * 0.44, WHITE, { maxW: w - 34 });
    },
    // a kilometre stone: coloured cap with the road number, white body with the next town
    km(g, w, hh, s, rnd) {
      const L = look(s), cap = s.cc === 'in' ? '#f2c314' : '#c42a22';
      rect(g, '#e9e6dc', 0, 0, w, hh);
      rect(g, cap, 0, 0, w, hh * 0.36);
      text(g, s.road, w / 2, hh * 0.23, 'barlowb', hh * 0.13, s.cc === 'in' ? INK : WHITE, { maxW: w - 14 });
      text(g, s.to, w / 2, hh * 0.52, L.font, hh * 0.13, INK, { maxW: w - 12 });
      text(g, String(s.n), w / 2, hh * 0.74, 'barlowb', hh * 0.22, INK, {});
      // chips in the paint, rain streaks and the splash of passing traffic at the foot
      noise(g, w, hh, rnd, 260, 'rgba(255,255,255,.16)', 'rgba(70,60,45,.22)', 2.2);
      rect(g, linear(g, 0, hh * 0.6, 0, hh, [[0, 'rgba(120,80,45,0)'], [1, 'rgba(120,80,45,.5)']]), 0, 0, w, hh);
    },
  };

  return function cells(cc, add) {
    for (const s of P.countryPlates(cc)) {
      const ppm = s.kind === 'km' ? 300 : s.kind === 'street' ? 320 : s.w >= 2 ? 136 : s.kind === 'speed' || s.kind === 'warn' ? 190 : 170;
      add(s.id, Math.round(s.w * ppm), Math.round(s.h * ppm), (g, e, w, hh, rnd) => {
        PAINT[s.kind](g, w, hh, s, rnd);
        if (s.kind === 'km') return;
        g.save();
        g.globalCompositeOperation = 'source-atop';
        rect(g, linear(g, 0, hh * 0.55, 0, hh, [[0, 'rgba(90,75,55,0)'], [1, 'rgba(90,75,55,.17)']]), 0, 0, w, hh);
        noise(g, w, hh, rnd, (w * hh) / 220, 'rgba(255,255,255,.09)', 'rgba(40,30,20,.14)');
        weatherDirt(g, w, hh, rnd, 0.22);
        g.restore();
      }, s.shape !== 'rect');
    }
  };
}
