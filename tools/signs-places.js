// Painting of the destinations' road signs (see src/signs-places-content.js). Runs inside signs-page.js,
// which hands over its drawing helpers.
import * as P from '../src/signs-places-content.js';

export function placeCells(h) {
  const { text, rect, poly, line, disc, linear, noise, weatherDirt, shapeFill, pictogram, arrow } = h;
  const look = (s) => P.COUNTRY[s.cc];
  const WHITE = '#f6f7f2', INK = '#15161a', YELLOW = '#f6c50f', RED = '#c31d24', CREAM = '#f7f3e4';

  /* ---------------------------------------------------------------- which letters ---- */
  // every string is set in the font of its own script
  const SCRIPTS = [[/[\u0600-\u06ff]/, 'arab'], [/[\u0d00-\u0d7f]/, 'mlym'], [/[\u0900-\u097f]/, 'deva'], [/[\u0370-\u03ff]/, 'greek'], [/[\u0e00-\u0e7f]/, 'thai'], [/[\u4e00-\u9fff]/, 'hans'], [/[\uac00-\ud7af]/, 'hang']];
  const script = (str) => SCRIPTS.find(([re]) => re.test(str))?.[1];
  const NATIVE = ['arab', 'mlym', 'deva', 'greek', 'thai', 'hans', 'hang'];
  // large: the headline lettering of the country; otherwise its Latin companion
  function face(s, str, large = true) {
    const own = script(str);
    if (own) return own;
    if (s.latinFont) return s.latinFont;
    const L = look(s);
    return large && !NATIVE.includes(L.font) ? L.font : L.latin;
  }
  const say = (g, s, str, x, y, size, color, opt = {}, large = true) => text(g, str, x, y, face(s, str, large), size, color, opt);

  function board(g, w, hh, bg, fg, radius = 16) {
    rect(g, bg, 0, 0, w, hh);
    g.strokeStyle = fg; g.lineWidth = 4; g.beginPath(); g.roundRect(8, 8, w - 16, hh - 16, radius); g.stroke();
  }
  function frame(g, w, hh, color, lw, inset, radius = 10) {
    g.strokeStyle = color; g.lineWidth = lw; g.beginPath(); g.roundRect(inset + lw / 2, inset + lw / 2, w - 2 * inset - lw, hh - 2 * inset - lw, radius); g.stroke();
  }
  const ellipse = (g, c, x, y, rx, ry, a = 0) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, rx, ry, a, 0, Math.PI * 2); g.fill(); };
  const stroke = (g, c, lw, start, ...curves) => {
    g.strokeStyle = c; g.lineWidth = lw; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); g.moveTo(...start);
    for (const s of curves) g.bezierCurveTo(...s);
    g.stroke();
  };

  /* ---------------------------------------------------------------- figures ---- */
  // silhouettes drawn in a 100 x 100 box; `field` is the ground colour, for the pale parts
  function figure(g, name, x, y, size, c = INK, field = WHITE) {
    g.save(); g.translate(x, y); g.scale(size / 100, size / 100);
    const F = (pts) => poly(g, c, pts);
    const L = (pts, lw) => line(g, c, lw, pts);
    const legs = (list, lw) => { for (const leg of list) L(leg, lw); };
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
      stroke(g, c, 6, [-14, 20], [-42, 26, -48, -2, -32, -12], [-22, -16, -20, -4, -28, -2]);
    } else if (name === 'steep') {
      F([[-46, 30], [46, 30], [46, -24]]);
      text(g, '10%', -12, -12, 'barlowb', 30, c, {});
    } else if (name === 'sheep') {
      for (const [px, py, r] of [[-24, -2, 13], [-10, -10, 14], [6, -10, 14], [17, -3, 12], [-16, 7, 13], [0, 8, 14], [13, 7, 11]]) disc(g, c, px, py, r);
      ellipse(g, c, 32, -14, 9, 14, 0.75); L([[27, -22], [19, -27]], 4.5); L([[34, -25], [36, -32]], 4);
      legs([[[-22, 14], [-23, 40]], [[-11, 16], [-9, 40]], [[5, 16], [4, 40]], [[15, 13], [17, 40]]], 4.5);
      disc(g, c, -36, 0, 5);
    } else if (name === 'camel') { // one hump
      F([[-30, -2], [-23, -13], [-13, -25], [-4, -27], [3, -19], [12, -10], [19, -13], [23, -30], [28, -37], [40, -39], [47, -33], [45, -28], [35, -28], [32, -12], [27, 3], [17, 8], [-21, 8], [-30, 3]]);
      L([[29, -36], [27, -43]], 3.5);
      legs([[[-24, 4], [-29, 20], [-25, 41]], [[-15, 6], [-11, 23], [-17, 41]], [[13, 6], [13, 23], [19, 41]], [[22, 2], [28, 20], [23, 41]]], 5.5);
      L([[-29, -2], [-37, 8], [-36, 18]], 3);
    } else if (name === 'elephant') {
      ellipse(g, c, -9, -2, 29, 22);
      disc(g, c, 21, -12, 17);
      stroke(g, c, 9, [31, -10], [41, 0, 36, 20, 45, 30], [47, 33, 49, 31, 49, 28]);
      for (const lx of [-31, -16, 1, 14]) rect(g, c, lx, 6, 10, 32);
      L([[-36, -6], [-45, 6], [-44, 18]], 3.5);
      stroke(g, field, 2.5, [13, -24], [4, -20, 6, 2, 18, 0]);
      stroke(g, field, 3.5, [27, -1], [30, 6, 34, 8, 39, 8]);
    } else if (name === 'giraffe') {
      F([[-28, -2], [-10, -10], [6, -9], [18, -41], [23, -46], [34, -45], [39, -38], [27, -37], [19, -5], [14, 10], [-22, 11]]);
      legs([[[-22, 6], [-27, 24], [-26, 44]], [[-12, 8], [-10, 26], [-14, 44]], [[6, 8], [6, 26], [4, 44]], [[13, 6], [18, 24], [17, 44]]], 4.5);
      L([[24, -45], [22, -52]], 2.5); L([[29, -46], [30, -53]], 2.5); L([[-28, -2], [-34, 10], [-33, 20]], 2.5);
      for (const [px, py] of [[-17, -1], [-5, -3], [5, 2], [11, -14], [16, -27], [-8, 6]]) disc(g, field, px, py, 2.4);
    } else if (name === 'wildebeest') { // high in the shoulder and low behind, long face, beard, hooked horns
      F([[-34, -2], [-26, -9], [-10, -11], [2, -18], [12, -25], [22, -20], [28, -23], [35, -20], [42, -7], [48, 8], [46, 13], [39, 13], [32, 1], [26, 2], [20, 12], [6, 11], [-10, 4], [-26, 8], [-33, 5]]);
      F([[24, 0], [23, 15], [28, 8], [29, 21], [34, 10], [37, 18], [39, 9], [32, -1]]); // the beard
      for (const [px, py] of [[2, -18], [8, -22], [14, -24], [20, -21]]) F([[px - 4, py + 3], [px + 1, py - 8], [px + 5, py + 1]]); // mane
      stroke(g, c, 4.5, [31, -20], [44, -18, 49, -24, 45, -35]);
      stroke(g, c, 4.5, [28, -22], [17, -22, 12, -29, 17, -38]);
      legs([[[-27, 2], [-31, 18], [-27, 40]], [[-18, 4], [-15, 20], [-20, 40]], [[8, 6], [7, 22], [10, 40]], [[18, 8], [21, 24], [19, 40]]], 4.5);
      L([[-33, -2], [-42, 8], [-42, 20]], 3); ellipse(g, c, -42, 26, 3.5, 8);
    } else if (name === 'kangaroo') {
      F([[-17, 12], [-9, -10], [6, -23], [17, -31], [19, -38], [25, -41], [31, -35], [39, -30], [37, -25], [24, -24], [17, -8], [12, 9], [0, 18]]);
      stroke(g, c, 9, [-8, 10], [-20, 20, -30, 34, -46, 33]);
      L([[21, -39], [17, -50]], 4.5); L([[25, -40], [27, -50]], 4);
      L([[-4, 8], [12, 20], [2, 36], [24, 37]], 8);
      L([[12, -12], [24, -3], [30, 3]], 4.5);
    } else if (name === 'emu') {
      ellipse(g, c, -7, 2, 25, 17, -0.15);
      L([[10, -6], [20, -20], [23, -36]], 7); disc(g, c, 24, -38, 6.5); F([[28, -42], [40, -36], [28, -33]]);
      legs([[[-10, 14], [-14, 30], [-8, 43], [0, 43]], [[3, 14], [12, 28], [8, 43], [16, 43]]], 4.5);
      F([[-28, -4], [-42, 8], [-26, 12]]);
    } else if (name === 'baboon') {
      F([[-28, -4], [-8, -12], [12, -20], [22, -28], [33, -26], [40, -17], [47, -13], [45, -6], [33, -5], [24, 2], [17, 9], [-24, 10], [-30, 3]]);
      disc(g, c, 27, -22, 11);
      stroke(g, c, 5, [-27, -2], [-30, -22, -40, -24, -44, -10], [-46, -2, -46, 6, -48, 12]);
      legs([[[-24, 6], [-30, 22], [-24, 38], [-16, 38]], [[-12, 8], [-6, 22], [-10, 38], [-2, 38]], [[12, 6], [16, 22], [12, 38], [20, 38]], [[20, 2], [30, 18], [28, 38], [36, 38]]], 5.5);
    } else if (name === 'penguin') {
      ellipse(g, c, -3, 6, 19, 31, 0.05); disc(g, c, 1, -28, 13); F([[11, -32], [27, -26], [11, -21]]);
      ellipse(g, field, 4, 9, 10, 23, 0.05); disc(g, field, 4, -31, 2.6);
      L([[-15, -8], [-27, 14], [-23, 20]], 7);
      L([[-8, 36], [-14, 43], [-2, 43]], 4.5); L([[5, 36], [2, 43], [15, 43]], 4.5);
    } else if (name === 'guanaco' || name === 'llama') {
      F([[-30, -3], [-18, -8], [8, -6], [14, -11], [17, -34], [22, -42], [34, -40], [38, -33], [30, -30], [27, -28], [25, -6], [21, 11], [-26, 11], [-32, 5]]);
      L([[21, -41], [18, -52]], 4); L([[27, -41], [28, -51]], 4);
      legs([[[-24, 8], [-28, 24], [-25, 43]], [[-15, 9], [-13, 26], [-16, 43]], [[10, 9], [10, 26], [13, 43]], [[18, 8], [23, 24], [21, 43]]], name === 'llama' ? 6 : 4.5);
      if (name === 'llama') { for (const [px, py, r] of [[-18, -2, 11], [-2, 0, 12], [13, -2, 10], [20, -22, 6]]) disc(g, c, px, py, r); } else L([[-31, -1], [-40, 3], [-38, 10]], 4);
    } else if (name === 'bighorn') {
      F([[-36, -6], [-20, -12], [6, -12], [16, -22], [24, -28], [38, -24], [46, -12], [40, -8], [30, -12], [24, 2], [20, 12], [-28, 12], [-36, 4]]);
      legs([[[-28, 8], [-32, 24], [-28, 40]], [[-16, 10], [-14, 26], [-18, 40]], [[9, 10], [9, 26], [13, 40]], [[18, 8], [23, 24], [21, 40]]], 6);
      stroke(g, c, 8, [30, -25], [18, -40, 2, -30, 8, -16]); stroke(g, c, 5, [8, -16], [14, -8, 24, -14, 21, -22]);
      L([[-36, -4], [-42, 2]], 5);
    } else if (name === 'goat') {
      F([[-34, -4], [-18, -10], [10, -10], [18, -20], [24, -28], [34, -28], [46, -14], [40, -9], [32, -12], [26, 2], [20, 11], [-26, 11], [-34, 5]]);
      legs([[[-27, 8], [-32, 22], [-28, 40]], [[-16, 9], [-13, 24], [-17, 40]], [[9, 9], [9, 24], [13, 40]], [[18, 7], [24, 22], [22, 40]]], 5);
      stroke(g, c, 4.5, [27, -28], [22, -44, 12, -46, 4, -40]); stroke(g, c, 4.5, [31, -28], [30, -46, 20, -50, 14, -48]);
      L([[36, -10], [34, 2]], 4); L([[-33, -4], [-40, -14]], 4.5);
    } else if (name === 'donkey') {
      F([[-32, -6], [-14, -11], [10, -10], [19, -20], [27, -29], [34, -28], [47, -8], [42, -3], [31, -10], [25, 2], [19, 11], [-24, 11], [-32, 4]]);
      legs([[[-26, 8], [-29, 24], [-26, 41]], [[-15, 9], [-13, 24], [-16, 41]], [[8, 9], [8, 24], [11, 41]], [[17, 7], [21, 23], [19, 41]]], 5);
      L([[29, -28], [22, -48]], 5); L([[34, -28], [34, -49]], 5); L([[-32, -5], [-40, 8], [-39, 22]], 3);
      L([[18, -20], [24, -12]], 6);
    } else if (name === 'tractor') {
      disc(g, c, -20, 20, 22); disc(g, field, -20, 20, 10); disc(g, c, -20, 20, 4);
      disc(g, c, 28, 28, 13); disc(g, field, 28, 28, 5);
      F([[-10, -4], [36, -4], [38, 18], [8, 18]]); F([[-36, -6], [-30, -34], [-4, -34], [2, -6]]);
      poly(g, field, [[-30, -10], [-26, -29], [-8, -29], [-4, -10]]); L([[20, -4], [20, -30]], 5);
    } else if (name === 'tram') {
      g.fillStyle = c; g.beginPath(); g.roundRect(-26, -24, 52, 56, 10); g.fill();
      rect(g, field, -19, -15, 17, 20); rect(g, field, 2, -15, 17, 20); disc(g, field, -13, 20, 4); disc(g, field, 13, 20, 4);
      L([[-16, -34], [0, -24], [16, -34]], 3.5); L([[-24, -36], [24, -36]], 3.5); L([[-18, 34], [-24, 46]], 4); L([[18, 34], [24, 46]], 4);
    } else if (name === 'bicycle') {
      for (const px of [-26, 26]) { g.strokeStyle = c; g.lineWidth = 6; g.beginPath(); g.arc(px, 16, 19, 0, 7); g.stroke(); }
      L([[-26, 16], [-8, -12], [16, -12], [26, 16]], 5); L([[-8, -12], [2, 16], [16, -12]], 5); L([[2, 16], [-26, 16]], 5);
      L([[16, -12], [12, -24], [22, -26]], 5); L([[-8, -12], [-12, -20]], 5); L([[-18, -21], [-6, -21]], 5);
    } else if (name === 'drawbridge') {
      F([[-46, 16], [-14, 16], [-14, 26], [-46, 26]]); F([[16, 16], [46, 16], [46, 26], [16, 26]]);
      L([[-14, 18], [18, -26]], 9);
      for (const px of [-30, 30]) rect(g, c, px - 4, 26, 8, 14);
      stroke(g, c, 3.5, [-10, 34], [-2, 28, 2, 40, 10, 34], [14, 30, 18, 34, 18, 34]);
    } else if (name === 'tunnel') {
      g.fillStyle = c; g.beginPath(); g.moveTo(-42, 34); g.lineTo(-42, -4); g.bezierCurveTo(-42, -52, 42, -52, 42, -4); g.lineTo(42, 34); g.closePath(); g.fill();
      g.fillStyle = field; g.beginPath(); g.moveTo(-24, 34); g.lineTo(-24, 2); g.bezierCurveTo(-24, -28, 24, -28, 24, 2); g.lineTo(24, 34); g.closePath(); g.fill();
      L([[0, 34], [0, 24]], 4); L([[0, 14], [0, 8]], 3);
    } else if (name === 'wind') { // a sock streaming from its mast
      L([[-30, 40], [-30, -34]], 5);
      F([[-28, -36], [40, -18], [40, -6], [-28, -4]]);
      for (const px of [-12, 8, 28]) poly(g, field, [[px, -32 + (px + 28) * 0.26], [px + 9, -30 + (px + 28) * 0.26], [px + 9, -5 - (px + 28) * 0.04], [px, -5 - (px + 28) * 0.03]]);
    } else pictogram(g, name, 0, 0, 100, c);
    g.restore();
  }

  // small white emblems for the brown tourist signs
  function emblem(g, name, x, y, r, ground) {
    g.save(); g.translate(x, y); g.scale(r / 50, r / 50);
    const c = CREAM;
    const F = (pts) => poly(g, c, pts);
    const R = (a, b, w, h2) => rect(g, c, a, b, w, h2);
    if (name === 'mountain') { F([[-48, 34], [-14, -26], [2, 2], [16, -14], [48, 34]]); disc(g, c, 26, -30, 9); }
    else if (name === 'boat') {
      F([[-46, 12], [46, 12], [30, 32], [-32, 32]]); F([[-4, -38], [-4, 6], [-34, 6]]); F([[4, -28], [4, 6], [28, 6]]);
      for (let i = -2; i <= 2; i++) line(g, c, 3, [[i * 18 - 7, 42], [i * 18, 39], [i * 18 + 7, 42]]);
    } else if (name === 'house') {
      F([[-50, -8], [-30, -30], [30, -30], [50, -8]]); R(-38, -4, 76, 6);
      for (const px of [-34, -12, 10, 28]) R(px, 2, 7, 30);
      R(-46, 32, 92, 7);
    } else if (name === 'gate') {
      F([[-40, 38], [-40, -14], [-30, -22], [30, -22], [40, -14], [40, 38], [16, 38], [16, 8], [0, -10], [-16, 8], [-16, 38]]);
      for (const px of [-28, -10, 8, 24]) R(px, -34, 8, 12);
    } else if (name === 'flower') {
      for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; ellipse(g, c, Math.cos(a) * 22, Math.sin(a) * 22, 20, 11, a); }
      disc(g, '#f0c040', 0, 0, 12);
    } else if (name === 'tree') {
      for (const [px, py, pr] of [[-18, -8, 20], [2, -24, 22], [20, -6, 20], [0, 0, 22]]) disc(g, c, px, py, pr);
      F([[-6, 8], [6, 8], [9, 40], [-9, 40]]);
    } else if (name === 'arch') {
      R(-44, -34, 88, 12); R(-40, -22, 80, 62);
      g.fillStyle = ground; g.beginPath(); g.moveTo(-18, 40); g.lineTo(-18, 6); g.arc(0, 6, 18, Math.PI, 0); g.lineTo(18, 40); g.closePath(); g.fill();
      R(-48, 40, 96, 6);
    } else if (name === 'castle') {
      R(-30, -6, 60, 46);
      for (const px of [-44, 24]) { R(px, -22, 20, 62); for (const k of [0, 8, 16]) R(px + k, -32, 4.5, 10); }
      for (const px of [-22, -8, 6, 18]) R(px, -14, 6, 8);
      rect(g, ground, -9, 16, 18, 24); disc(g, ground, 0, 16, 9);
    } else if (name === 'church') {
      F([[-44, 40], [-44, 6], [-22, -8], [0, 6], [0, 40]]); R(0, -12, 26, 52); F([[-2, -12], [13, -34], [28, -12]]);
      line(g, c, 4, [[13, -34], [13, -48]]); line(g, c, 4, [[7, -43], [19, -43]]);
      rect(g, ground, 8, -4, 10, 14); rect(g, ground, -30, 18, 14, 22); disc(g, ground, -23, 18, 7);
    } else if (name === 'mosque') {
      g.fillStyle = c; g.beginPath(); g.moveTo(-28, 4); g.bezierCurveTo(-34, -24, -8, -28, 0, -40); g.bezierCurveTo(8, -28, 34, -24, 28, 4); g.closePath(); g.fill();
      R(-32, 6, 64, 34);
      for (const px of [-45, 39]) { R(px, -24, 6, 64); F([[px - 2, -24], [px + 3, -42], [px + 8, -24]]); }
      for (const px of [-20, 0, 20]) { rect(g, ground, px - 5, 24, 10, 16); disc(g, ground, px, 24, 5); }
    } else if (name === 'pyramid') {
      F([[-48, 34], [-12, -30], [22, 34]]); F([[8, 34], [28, -6], [48, 34]]); disc(g, c, 26, -30, 9);
      line(g, ground, 3, [[-12, -30], [0, 34]]);
    } else if (name === 'beach') {
      line(g, c, 5, [[-6, 34], [8, -20]]);
      g.fillStyle = c; g.beginPath(); g.moveTo(-28, -18); g.quadraticCurveTo(4, -56, 44, -2); g.closePath(); g.fill();
      disc(g, c, -30, -34, 9);
      for (let i = -2; i <= 2; i++) line(g, c, 3.5, [[i * 19 - 8, 42], [i * 19, 37], [i * 19 + 8, 42]]);
    } else if (name === 'lighthouse') {
      F([[-14, 40], [-8, -18], [8, -18], [14, 40]]); R(-12, -26, 24, 6); R(-7, -40, 14, 12); F([[-10, -40], [0, -48], [10, -40]]);
      for (const sx of [-1, 1]) { line(g, c, 3.5, [[sx * 14, -36], [sx * 34, -44]]); line(g, c, 3.5, [[sx * 14, -30], [sx * 36, -28]]); }
      rect(g, ground, -12, 6, 24, 7);
    } else if (name === 'falls') { // a ribbon of water off a cliff, spray at its foot
      F([[-48, -34], [-6, -36], [-10, -16], [-18, -6], [-16, 14], [-26, 34], [-48, 34]]);
      F([[48, -30], [16, -28], [20, -4], [30, 8], [28, 34], [48, 34]]);
      for (const [px, lean] of [[-2, -5], [5, 0], [11, 5]]) stroke(g, c, 4, [px, -38], [px + lean * 0.3, -14, px + lean, 4, px + lean * 1.6, 24]);
      for (const [px, py, pr] of [[-12, 32, 7], [0, 29, 8], [13, 32, 7], [-4, 38, 6], [8, 39, 6], [20, 37, 4], [-20, 38, 4]]) disc(g, c, px, py, pr);
    } else if (name === 'spring') {
      F([[0, -40], [18, -8], [16, 6], [0, 14], [-16, 6], [-18, -8]]);
      for (const py of [26, 38]) stroke(g, c, 5, [-40, py], [-26, py - 9, -14, py + 9, 0, py], [14, py - 9, 26, py + 9, 40, py]);
    } else if (name === 'rock') { // a mesa and a boulder
      F([[-48, 36], [-40, -4], [-30, -22], [-12, -26], [12, -20], [20, -2], [26, 36]]); F([[24, 36], [30, 10], [40, 6], [48, 36]]);
      disc(g, c, 32, -28, 8);
    } else if (name === 'chimney') { // a fairy chimney
      for (const [px, k] of [[-18, 1], [22, 0.72]]) {
        F([[px - 16 * k, 40], [px - 7 * k, 40 - 56 * k], [px + 7 * k, 40 - 56 * k], [px + 16 * k, 40]]);
        F([[px - 13 * k, 40 - 56 * k], [px, 40 - 80 * k], [px + 13 * k, 40 - 56 * k]]);
      }
    } else if (name === 'tower') {
      R(-16, -16, 32, 56); F([[-20, -16], [0, -44], [20, -16]]); R(-22, -18, 44, 5);
      for (const px of [-9, 3]) rect(g, ground, px, -4, 6, 14);
      line(g, c, 3, [[0, -44], [0, -50]]);
    } else if (name === 'windmill') {
      F([[-18, 40], [-10, -8], [10, -8], [18, 40]]); ellipse(g, c, 0, -9, 12, 9);
      for (const a of [0.6, 2.17, 3.74, 5.31]) { g.save(); g.translate(0, -10); g.rotate(a); rect(g, c, 4, -2, 40, 4); rect(g, c, 16, 2, 28, 10); g.restore(); }
    } else if (name === 'bridge') { // a suspension bridge
      R(-48, 14, 96, 8);
      for (const px of [-22, 18]) R(px, -34, 6, 70);
      stroke(g, c, 3.5, [-48, 8], [-36, 4, -26, -14, -19, -32], [-8, 4, 6, 4, 21, -32]);
      stroke(g, c, 3.5, [21, -32], [28, -14, 36, 4, 48, 8]);
      for (const px of [-36, -10, 0, 10, 36]) line(g, c, 2, [[px, -2], [px, 14]]);
    } else if (name === 'opera') { // shells on a podium
      for (const [px, hgt, wd] of [[-28, 34, 24], [-6, 52, 28], [18, 40, 26]]) { g.fillStyle = c; g.beginPath(); g.moveTo(px - wd / 2, 22); g.quadraticCurveTo(px - wd / 6, 22 - hgt, px + wd / 2 + 6, 22 - hgt); g.quadraticCurveTo(px + wd / 3, 4, px + wd / 2, 22); g.closePath(); g.fill(); }
      R(-48, 24, 96, 8);
    } else if (name === 'lavender') {
      for (const [px, tip] of [[-22, -32], [0, -44], [22, -30]]) {
        line(g, c, 3.5, [[px * 0.3, 40], [px, tip + 10]]);
        for (let k = 0; k < 5; k++) { const t = k / 5, cx = px * (1 - t * 0.35), cy = tip + k * 8; ellipse(g, c, cx - 4, cy, 5, 3.5, 0.6); ellipse(g, c, cx + 4, cy + 3, 5, 3.5, -0.6); }
      }
    } else if (name === 'grape') {
      for (const [px, py] of [[-14, -10], [2, -10], [18, -10], [-6, 4], [10, 4], [2, 18], [-22, 4], [26, 4], [-6, 30], [12, 28]]) disc(g, c, px, py, 9);
      line(g, c, 4, [[2, -18], [8, -36]]); F([[8, -30], [30, -44], [36, -24], [18, -22]]);
    } else if (name === 'clock') {
      disc(g, c, 0, 0, 40); disc(g, ground, 0, 0, 32); disc(g, c, 0, 0, 4);
      line(g, c, 5, [[0, 0], [0, -22]]); line(g, c, 5, [[0, 0], [17, 9]]);
      for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; disc(g, c, Math.cos(a) * 26, Math.sin(a) * 26, 2.4); }
    } else if (name === 'lantern') {
      line(g, c, 3, [[0, -46], [0, -32]]); F([[-14, -32], [14, -32], [24, -8], [14, 26], [-14, 26], [-24, -8]]); R(-10, 28, 20, 6); F([[-6, 34], [6, 34], [0, 46]]);
      for (const px of [-8, 0, 8]) line(g, ground, 2.5, [[px * 0.8, -28], [px * 1.7, -8], [px * 0.8, 22]]);
    }
    g.restore();
  }

  // one or two lines of lettering: local script large, the second language underneath
  function stacked(g, s, local, latin, x, y, H, color, maxW, align = 'left') {
    const ink = look(s).localInk || color;
    if (!latin) return say(g, s, local, x, y, H * 0.5, color, { align, maxW });
    const gael = s.cc === 'gb';
    say(g, s, local, x, y - H * 0.18, H * (gael ? 0.36 : 0.43), gael ? '#ffd21c' : ink, { align, maxW });
    say(g, s, latin, x, y + H * 0.26, H * (gael ? 0.36 : 0.3), color, { align, maxW }, false);
  }

  // the route number that heads a guide board
  function roadTag(g, s, x, y, H) {
    const [tag, kind] = s.road;
    const str = String(tag);
    if (kind === 'nz' || kind === 'ab' || kind === 'ar') { // shields
      const wd = H * 1.05, fill = kind === 'nz' ? '#c4161c' : WHITE, ink = kind === 'nz' ? WHITE : INK;
      g.fillStyle = fill; g.strokeStyle = kind === 'nz' ? WHITE : INK; g.lineWidth = 3;
      g.beginPath(); g.moveTo(x - wd / 2, y - H / 2); g.lineTo(x + wd / 2, y - H / 2); g.quadraticCurveTo(x + wd / 2, y + H * 0.2, x, y + H / 2); g.quadraticCurveTo(x - wd / 2, y + H * 0.2, x - wd / 2, y - H / 2); g.closePath(); g.fill(); g.stroke();
      say(g, s, str, x, y - H * 0.06, H * 0.55, ink, { maxW: wd - 10 });
      return;
    }
    const [bg, fg] = { fr: [YELLOW, INK], nl: [YELLOW, INK], red: [RED, WHITE], blue: ['#14509c', WHITE], e: ['#11734f', WHITE], oz: ['#0b5b3c', '#ffd21c'], gb: ['#00703c', '#ffd21c'] }[kind];
    const wd = Math.max(H * 1.4, str.length * H * 0.48 + H * 0.5);
    g.fillStyle = bg; g.beginPath(); g.roundRect(x - wd / 2, y - H / 2, wd, H, 6); g.fill();
    frame2(g, x - wd / 2, y - H / 2, wd, H, fg);
    say(g, s, str, x, y + 1, H * 0.66, fg, { maxW: wd - 14 });
  }
  function frame2(g, x, y, w, hh, c) { g.strokeStyle = c; g.lineWidth = 2.5; g.beginPath(); g.roundRect(x + 3, y + 3, w - 6, hh - 6, 4); g.stroke(); }

  // the roofs and spires under a Czech town name
  function skyline(g, x, y, wd, hh) {
    g.fillStyle = INK;
    const k = wd / 100;
    const F = (pts) => poly(g, INK, pts.map(([u, v]) => [x + u * k, y - v * hh]));
    F([[-50, 0], [-50, 0.3], [-42, 0.48], [-34, 0.3], [-34, 0]]);
    F([[-32, 0], [-32, 0.62], [-28, 1], [-24, 0.62], [-24, 0]]);
    F([[-22, 0], [-22, 0.4], [-10, 0.58], [2, 0.4], [2, 0]]);
    F([[4, 0], [4, 0.55], [6, 0.55], [8, 0.92], [10, 0.55], [12, 0.55], [12, 0]]);
    F([[14, 0], [14, 0.34], [24, 0.5], [34, 0.34], [34, 0]]);
    F([[36, 0], [36, 0.6], [43, 0.82], [50, 0.6], [50, 0]]);
  }

  // the board that names a place, in the national manner
  function placeName(g, w, hh, s) {
    const L = look(s), style = s.style;
    const has = (v) => v !== undefined && v !== '';
    const three = has(s.top) && has(s.sub);
    const mid = hh * (three ? 0.52 : has(s.sub) ? 0.4 : has(s.top) ? 0.6 : 0.52);
    const big = hh * (three ? 0.31 : has(s.sub) || has(s.top) ? 0.4 : 0.5);
    const lines = (ink, soft, maxW) => {
      if (has(s.top)) say(g, s, s.top, w / 2, hh * 0.21, hh * 0.145, soft, { maxW }, false);
      say(g, s, s.main, w / 2, mid, big, ink, { maxW: maxW + 10 });
      if (has(s.sub)) say(g, s, s.sub, w / 2, hh * (three ? 0.81 : 0.76), hh * 0.155, soft, { maxW }, false);
    };
    if (s.cc === 'gb' && style !== 'gael') {
      rect(g, '#f4f4ee', 0, 0, w, hh);
      g.strokeStyle = INK; g.lineWidth = 5; g.strokeRect(9, 9, w - 18, hh - 18);
      text(g, s.top, w / 2, hh * 0.22, L.font, hh * 0.13, RED, { spacing: 4, maxW: w - 60 });
      text(g, s.main, w / 2, hh * 0.52, L.font, hh * 0.3, INK, { maxW: w - 50 });
      text(g, s.sub, w / 2, hh * 0.8, L.font, hh * 0.16, RED, { maxW: w - 60 });
      return;
    }
    if (style === 'gael') {
      rect(g, '#f4f4ee', 0, 0, w, hh);
      frame(g, w, hh, INK, 6, 6, 14);
      lines(INK, '#0d6b3c', w - 56);
    } else if (style === 'french') {
      rect(g, '#f8f8f3', 0, 0, w, hh);
      frame(g, w, hh, RED, hh * 0.085, 3, 14);
      lines(INK, INK, w - 58);
    } else if (style === 'white') {
      rect(g, '#f6f6f1', 0, 0, w, hh);
      frame(g, w, hh, INK, 5, 6, 8);
      lines(INK, '#2c2e33', w - 52);
    } else if (style === 'cz') {
      rect(g, '#f6f6f1', 0, 0, w, hh);
      frame(g, w, hh, INK, 6, 6, 10);
      say(g, s, s.main, w / 2, hh * 0.34, hh * 0.34, INK, { maxW: w - 46 });
      rect(g, INK, w * 0.12, hh * 0.84, w * 0.76, 3);
      skyline(g, w / 2, hh * 0.85, w * 0.72, hh * 0.28);
    } else if (style === 'park') { // a routed timber board
      const bg = s.bg || L.brown;
      rect(g, bg, 0, 0, w, hh);
      for (let i = 0; i < 46; i++) {
        const y = ((i * 37) % 101) / 101 * hh;
        rect(g, i % 2 ? 'rgba(0,0,0,.13)' : 'rgba(255,232,196,.08)', (i * 53) % Math.max(1, w - 160), y, 90 + ((i * 29) % 260), 1 + (i % 3));
      }
      frame(g, w, hh, CREAM, 4, 11, 14);
      lines(CREAM, '#efe2c2', w - 66);
    } else {
      const bg = s.bg || (s.cc === 'sg' ? L.brown : L.board);
      const ink = L.ink || WHITE;
      board(g, w, hh, bg, ink);
      const local = L.font;
      const roman = s.cc === 'vn' || s.cc === 'id' || s.cc === 'sg';
      if (['vn', 'cn', 'kr', 'th', 'id', 'sg', 'in'].includes(s.cc) && !s.font) {
        text(g, s.top, w / 2, hh * 0.22, roman ? L.latin : local, hh * 0.15, WHITE, { maxW: w - 60, spacing: roman ? 3 : 0 });
        text(g, s.main, w / 2, hh * 0.52, local, hh * 0.34, WHITE, { maxW: w - 50 });
        const sub = /^[\x20-\u024f\u1e00-\u1eff·]+$/.test(s.sub) ? L.latin : local;
        text(g, s.sub, w / 2, hh * 0.81, sub, hh * 0.15, '#eef2f8', { maxW: w - 50 });
      } else lines(ink, ink, w - 58);
    }
  }

  const PAINT = {
    speed(g, w, hh, s) {
      const digits = s.style === 'arabic' ? [...s.v].map((d) => String.fromCharCode(0x0660 + Number(d))).join('') : s.v;
      const ring = (cx, cy, r) => { disc(g, RED, cx, cy, r); disc(g, '#f8f8f3', cx, cy, r * 0.775); };
      const plate = () => { rect(g, '#f7f7f2', 0, 0, w, hh); frame(g, w, hh, INK, 4, 4, 9); };
      if (s.style === 'us' || s.style === 'ca') {
        plate();
        const words = s.style === 'us' ? ['SPEED', 'LIMIT'] : ['MAXIMUM'];
        words.forEach((t, i) => text(g, t, w / 2, hh * (words.length === 1 ? 0.2 : 0.16 + i * 0.165), 'overpass', hh * (words.length === 1 ? 0.14 : 0.15), INK, { maxW: w - 18 }));
        text(g, s.v, w / 2, hh * (words.length === 1 ? 0.62 : 0.68), 'overpass', hh * 0.45, INK, { maxW: w - 20 });
      } else if (s.style === 'au') {
        plate();
        ring(w / 2, hh / 2, w * 0.41);
        text(g, s.v, w / 2, hh / 2 + 1, 'overpass', w * 0.38, INK, { maxW: w * 0.52 });
      } else if (s.style === 'mx' || s.style === 'pe') {
        plate();
        const cy = s.style === 'pe' ? hh * 0.42 : hh / 2;
        ring(w / 2, cy, w * 0.4);
        text(g, s.v, w / 2, cy - w * 0.045, 'overpass', w * 0.33, INK, { maxW: w * 0.5 });
        text(g, 'km/h', w / 2, cy + w * 0.17, 'overpassb', w * 0.12, INK, {});
        if (s.style === 'pe') text(g, 'VELOCIDAD MÁXIMA', w / 2, hh * 0.86, 'overpass', hh * 0.075, INK, { maxW: w - 18 });
      } else {
        disc(g, WHITE, w / 2, hh / 2, w / 2);
        disc(g, RED, w / 2, hh / 2, w * 0.47); disc(g, '#f8f8f3', w / 2, hh / 2, w * 0.365);
        const fat = s.style === 'br' ? 'overpass' : script(digits) || 'barlowb';
        text(g, digits, w / 2, hh * (s.style === 'br' ? 0.45 : 0.5) + 1, fat, hh * (s.style === 'br' ? 0.34 : 0.45), INK, { maxW: w * 0.6 });
        if (s.style === 'br') text(g, 'km/h', w / 2, hh * 0.7, 'overpassb', hh * 0.12, INK, {});
      }
    },
    name: placeName,
    town(g, w, hh, s) {
      placeName(g, w, hh, { ...s, top: '' });
      if (s.end) line(g, RED, hh * 0.11, [[w * 0.1, hh * 0.86], [w * 0.9, hh * 0.14]], 'butt');
    },
    dir(g, w, hh, s) {
      const L = look(s);
      const bg = s.bg || L.board, ink = s.ink || L.ink || WHITE;
      board(g, w, hh, bg, ink);
      const top = 15 + (s.road ? Math.min(52, hh * 0.22) : 0);
      if (s.road) roadTag(g, s, w / 2, 14 + (top - 15) / 2 + 1, top - 20);
      const n = s.rows.length, H = (hh - top - 15) / n;
      const centred = L.font === 'arab';
      s.rows.forEach(([way, local, latin, dist], i) => {
        const y = top + H * (i + 0.5), right = way === 'r';
        if (i) { g.globalAlpha = 0.5; rect(g, ink, 20, top + H * i - 1, w - 40, 2); g.globalAlpha = 1; }
        arrow(g, ink, right ? w - 46 : 46, y, way === 'u' ? 0 : right ? Math.PI / 2 : -Math.PI / 2, Math.min(H * 0.62, 50), 9);
        const shown = dist && s.cc !== 'sg';
        const x0 = right ? 30 : 84, x1 = right ? w - 84 : w - 30;
        const maxW = x1 - x0 - (shown ? 76 : 0);
        stacked(g, s, local, latin, centred ? x0 + (shown ? 0 : 0) + maxW / 2 : x0, y, Math.min(H, 92), ink, maxW, centred ? 'center' : 'left');
        if (shown) say(g, s, String(dist), x1, y, Math.min(H * 0.4, 36), ink, { align: 'right', maxW: 68 }, false);
      });
    },
    brown(g, w, hh, s) {
      const L = look(s);
      board(g, w, hh, L.brown, CREAM, 12);
      emblem(g, s.art, hh * 0.56, hh * 0.5, hh * 0.3, L.brown);
      const x = hh * 1.02, maxW = w - x - 24;
      say(g, s, s.main, x + maxW / 2, hh * 0.37, hh * 0.27, CREAM, { maxW });
      say(g, s, s.sub, x + maxW / 2, hh * 0.71, hh * 0.17, CREAM, { maxW }, false);
    },
    warn(g, w, hh, s) {
      const L = look(s), style = L.warn;
      if (style === 'diamond') {
        const bg = s.ylg ? '#c6ee2c' : YELLOW;
        shapeFill(g, bg, 'diamond', w, hh);
        shapeFill(g, INK, 'diamond', w, hh, 0.07); shapeFill(g, bg, 'diamond', w, hh, 0.14);
        figure(g, s.art, w / 2, hh / 2, w * 0.56, INK, bg);
        return;
      }
      const field = L.field || (style === 'triangle' ? '#f8f8f3' : YELLOW);
      shapeFill(g, field, 'triangle', w, hh);
      shapeFill(g, style === 'cn' ? INK : RED, 'triangle', w, hh, 0.05);
      shapeFill(g, field, 'triangle', w, hh, style === 'cn' ? 0.22 : 0.27);
      figure(g, s.art, w / 2, hh * 0.64, w * 0.4, INK, field);
    },
    plate(g, w, hh, s) {
      rect(g, '#f7f7f1', 0, 0, w, hh);
      g.strokeStyle = INK; g.lineWidth = 3; g.beginPath(); g.roundRect(5, 5, w - 10, hh - 10, 6); g.stroke();
      say(g, s, s.plate, w / 2, hh / 2 + 1, hh * 0.48, INK, { maxW: w - 26 });
    },
    text(g, w, hh, s) {
      const ban = s.main.startsWith('禁');
      const bg = s.bg || (ban ? '#f7f7f1' : YELLOW), ink = s.ink || (ban ? RED : INK);
      board(g, w, hh, bg, ink, 10);
      say(g, s, s.main, w / 2, hh * 0.38, hh * 0.34, ink, { maxW: w - 34 });
      if (s.arrows) for (const x of [0.3, 0.5, 0.7]) arrow(g, ink, w * x, hh * 0.72, -Math.PI / 2, hh * 0.34, hh * 0.07);
      else say(g, s, s.sub, w / 2, hh * 0.73, hh * 0.19, ink, { maxW: w - 34 }, false);
    },
    street(g, w, hh, s) {
      const L = look(s), style = L.plateStyle;
      if (style === 'gb') {
        rect(g, '#f4f4ee', 0, 0, w, hh);
        g.strokeStyle = INK; g.lineWidth = 3; g.strokeRect(5, 5, w - 10, hh - 10);
        text(g, s.text, 18, hh / 2 + 1, L.font, hh * 0.42, INK, { align: 'left', maxW: w - 90 });
        text(g, s.latin, w - 18, hh / 2 + 1, L.font, hh * 0.38, RED, { align: 'right' });
        return;
      }
      // name above, the district or second language small below
      const arab = script(s.text) === 'arab';
      const two = (ink, soft, maxW = w - 36, lift = 0) => {
        if (!s.latin) return say(g, s, s.text, w / 2, hh / 2 + 1, hh * (arab ? 0.4 : 0.46), ink, { maxW });
        say(g, s, s.text, w / 2, hh * (arab ? 0.4 : 0.37) - lift, hh * (arab ? 0.32 : 0.41), ink, { maxW });
        say(g, s, s.latin, w / 2, hh * 0.75 - lift, hh * 0.215, soft, { maxW }, false);
      };
      if (style === 'white') {
        rect(g, '#f4f4ee', 0, 0, w, hh); frame(g, w, hh, INK, 2.5, 3, 5);
        two(INK, '#33373d');
      } else if (style === 'nyc') {
        board(g, w, hh, s.bg || L.plate, WHITE, 6);
        say(g, s, s.text, w / 2, hh * (s.latin ? 0.42 : 0.5) + 1, hh * 0.5, WHITE, { maxW: w - 30 });
        if (s.latin) say(g, s, s.latin, w / 2, hh * 0.79, hh * 0.18, WHITE, { maxW: w - 30 }, false);
      } else if (style === 'prague') {
        rect(g, L.plate, 0, 0, w, hh); frame(g, w, hh, WHITE, 3, 6, 2);
        two(WHITE, WHITE, w - 40);
      } else if (style === 'marble') {
        rect(g, L.plate, 0, 0, w, hh);
        for (let i = 0; i < (w * hh) / 40; i++) rect(g, i % 3 ? 'rgba(110,100,85,.13)' : 'rgba(255,255,255,.3)', (i * 127.1) % w, (i * 311.7) % hh, 1 + (i % 3), 1.2);
        frame(g, w, hh, '#4a453d', 2, 6, 2);
        two('#22201c', '#4a453d', w - 40);
      } else if (style === 'azulejo' || style === 'tile') { // glazed tiles set side by side
        const blue = style === 'azulejo' ? '#1c3f8f' : '#7a3418';
        rect(g, L.plate, 0, 0, w, hh);
        frame(g, w, hh, blue, 4, 3, 2); frame(g, w, hh, blue, 1.5, 11, 2);
        for (let x = hh / 2; x < w; x += hh / 2) rect(g, 'rgba(60,70,90,.18)', x, 0, 1.2, hh);
        for (const [cx, cy] of [[11, 11], [w - 11, 11], [11, hh - 11], [w - 11, hh - 11]]) disc(g, blue, cx, cy, 4.5);
        two(style === 'azulejo' ? blue : '#24304f', blue, w - 56, hh * 0.02);
      } else {
        // a fine border close to the edge: these plates are small and need the room
        rect(g, L.plate, 0, 0, w, hh);
        frame(g, w, hh, WHITE, 2.5, 3, 6);
        two(WHITE, WHITE, w - 30);
      }
    },
    // a kilometre stone: coloured cap with the road number, white body with the next town
    km(g, w, hh, s, rnd) {
      const cap = s.cap || (s.cc === 'in' ? '#f2c314' : s.cc === 'fr' ? '#f2c314' : '#c42a22');
      const capInk = s.capInk || (s.cc === 'in' || s.cc === 'fr' ? INK : WHITE);
      rect(g, '#e9e6dc', 0, 0, w, hh);
      rect(g, cap, 0, 0, w, hh * 0.36);
      say(g, s, s.road, w / 2, hh * 0.23, hh * 0.13, capInk, { maxW: w - 14 });
      say(g, s, s.to, w / 2, hh * 0.52, hh * 0.13, INK, { maxW: w - 12 });
      say(g, s, String(s.n), w / 2, hh * 0.74, hh * 0.22, INK, {});
      // chips in the paint, rain streaks and the splash of passing traffic at the foot
      noise(g, w, hh, rnd, 260, 'rgba(255,255,255,.16)', 'rgba(70,60,45,.22)', 2.2);
      rect(g, linear(g, 0, hh * 0.6, 0, hh, [[0, 'rgba(120,80,45,0)'], [1, 'rgba(120,80,45,.5)']]), 0, 0, w, hh);
    },
    // one arm of a signpost: the tip is on the side it points to
    blade(g, w, hh, s) {
      const left = s.way === 'l', bg = s.cycle ? '#f6f6f1' : '#ffd400', ink = s.cycle ? '#b3161c' : INK;
      rect(g, bg, 0, 0, w, hh);
      const x0 = left ? w * 0.15 : 14, x1 = left ? w - 14 : w * 0.85;
      say(g, s, s.name, x0 + (s.cycle ? 40 : 0), hh / 2 + 1, hh * 0.5, ink, { align: 'left', maxW: (x1 - x0) * 0.66 - (s.cycle ? 40 : 0) });
      say(g, s, s.time, x1, hh / 2 + 1, hh * 0.4, ink, { align: 'right', maxW: (x1 - x0) * 0.3 }, false);
      if (s.cycle) figure(g, 'bicycle', x0 + 16, hh / 2, hh * 0.62, ink, bg);
      else { const tx = left ? w * 0.08 : w * 0.92; poly(g, INK, [[tx - hh * 0.16, hh / 2], [tx, hh * 0.3], [tx + hh * 0.16, hh / 2], [tx, hh * 0.7]]); }
    },
    paddestoel(g, w, hh, s) {
      rect(g, '#f1efe6', 0, 0, w, hh);
      s.rows.forEach(([name, dist], i) => {
        const y = hh * (0.3 + i * 0.42);
        say(g, s, name, 10, y, hh * 0.28, '#b3161c', { align: 'left', maxW: w * 0.66 });
        say(g, s, dist, w - 10, y, hh * 0.25, INK, { align: 'right', maxW: w * 0.26 }, false);
      });
    },
    marker(g, w, hh, s) {
      board(g, w, hh, s.bg || '#14509c', WHITE, 8);
      say(g, s, s.top, w / 2, hh * 0.32, hh * 0.24, WHITE, { maxW: w - 24 });
      rect(g, WHITE, 16, hh * 0.52, w - 32, 2);
      say(g, s, s.main, w / 2, hh * 0.73, hh * 0.22, WHITE, { maxW: w - 24 });
    },
    corner(g, w, hh, s, rnd) {
      rect(g, '#d8d2c2', 0, 0, w, hh);
      noise(g, w, hh, rnd, 420, 'rgba(255,255,255,.2)', 'rgba(70,60,45,.18)', 2);
      say(g, s, s.main, w / 2, hh * 0.24, hh * 0.24, INK, { maxW: w - 14 });
      say(g, s, s.sub, w / 2, hh * 0.47, hh * 0.085, INK, { maxW: w - 8 });
      rect(g, linear(g, 0, hh * 0.55, 0, hh, [[0, 'rgba(90,75,55,0)'], [1, 'rgba(90,75,55,.4)']]), 0, 0, w, hh);
    },
    oneway(g, w, hh, s) {
      rect(g, '#141414', 0, 0, w, hh); frame(g, w, hh, WHITE, 3, 4, 4);
      poly(g, WHITE, [[w * 0.08, hh * 0.31], [w * 0.7, hh * 0.31], [w * 0.7, hh * 0.14], [w * 0.94, hh * 0.5], [w * 0.7, hh * 0.86], [w * 0.7, hh * 0.69], [w * 0.08, hh * 0.69]]);
      say(g, s, 'ONE WAY', w * 0.4, hh / 2 + 1, hh * 0.28, '#141414', { maxW: w * 0.55 });
    },
    parking(g, w, hh, s) {
      rect(g, '#f7f7f2', 0, 0, w, hh); frame(g, w, hh, RED, 4, 4, 9);
      ['NO', 'PARKING', 'ANY TIME'].forEach((t, i) => say(g, s, t, w / 2, hh * [0.16, 0.38, 0.59][i], hh * [0.19, 0.19, 0.14][i], RED, { maxW: w - 20 }));
      line(g, RED, hh * 0.035, [[w * 0.22, hh * 0.79], [w * 0.78, hh * 0.79]], 'butt');
      for (const [tip, dx] of [[0.12, 1], [0.88, -1]]) poly(g, RED, [[w * tip, hh * 0.79], [w * tip + dx * w * 0.14, hh * 0.73], [w * tip + dx * w * 0.14, hh * 0.85]]);
    },
    passing(g, w, hh, s) {
      shapeFill(g, '#f7f7f2', 'diamond', w, hh);
      shapeFill(g, INK, 'diamond', w, hh, 0.05); shapeFill(g, '#f7f7f2', 'diamond', w, hh, 0.11);
      say(g, s, 'PASSING', w / 2, hh * 0.41, hh * 0.14, INK, { maxW: w * 0.58 });
      say(g, s, 'PLACE', w / 2, hh * 0.6, hh * 0.14, INK, { maxW: w * 0.5 });
    },
  };

  // pixels per metre by kind, so small plates stay crisp and big boards stay affordable
  const PPM = { name: 130, town: 140, dir: 132, brown: 128, text: 140, plate: 170, speed: 170, warn: 170, passing: 170, street: 270, km: 270, blade: 270, paddestoel: 300, marker: 260, corner: 270, oneway: 210, parking: 210 };

  return function cells(cc, add) {
    for (const s of P.countryPlates(cc)) {
      const ppm = PPM[s.kind];
      add(s.id, Math.round(s.w * ppm), Math.round(s.h * ppm), (g, e, w, hh, rnd) => {
        PAINT[s.kind](g, w, hh, s, rnd);
        if (s.kind === 'km' || s.kind === 'corner') return;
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
