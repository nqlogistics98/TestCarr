// Local dress, cut to each body: skirts, sarongs, the panels of an áo dài, a sari's drape, monks'
// robes, long gowns, woven shawls, printed cloth, rain ponchos. Built from the avatar's own
// bind-pose surface, so they fit and move with it.
import * as THREE from 'three';

const PELVIS = 1, SPINE = 2, SPINE1 = 3, SPINE2 = 4, NECK = 5, LCLAV = 7, LUP = 8, LFORE = 9, RCLAV = 11, RUP = 12, RFORE = 13;
const LTHIGH = 15, LCALF = 16, RTHIGH = 18, RCALF = 19, STATIC = 31;
const TINT = 5, TINT2 = 7, PRINT = 8, COLS = 4;
// tiles of the print cell (people-assets.js paints them): a check, flowers, stripes, a weave
export const PRINTS = { check: 0, flowers: 1, stripes: 2, weave: 3 };
const clamp01 = (v) => Math.min(1, Math.max(0, v));
const squared = (v) => Math.sign(v) * Math.abs(v) ** 0.82; // an oval with fuller corners

export function garments(wear, avatar, lods, palette, rows) {
  const out = {};
  if (!wear.length) return out;
  const bp = avatar.bindWorld.map((b) => b.slice(0, 3));
  const hipY = bp[LTHIGH][1], kneeY = bp[LCALF][1], ankleY = bp[17][1], neckY = bp[NECK][1];
  const cx0 = (palette % COLS) / COLS, cy0 = Math.floor(palette / COLS) / rows;
  const cx1 = ((palette + 1) % COLS) / COLS, cy1 = Math.floor((palette + 1) / COLS) / rows; // the print cell

  // the body as plain arrays, without the two stretch points at the end
  const bodies = lods.map((g) => {
    const a = g.attributes, n = a.position.count - 2;
    const v = [];
    for (let i = 0; i < n; i++) {
      const bones = [0, 1, 2, 3].map((k) => a.bones.array[i * 4 + k]), weights = [0, 1, 2, 3].map((k) => a.weights.array[i * 4 + k]);
      let top = 0;
      for (let k = 1; k < 4; k++) if (weights[k] > weights[top]) top = k;
      v.push({ p: [a.position.getX(i), a.position.getY(i), a.position.getZ(i)], n: [a.normal.getX(i), a.normal.getY(i), a.normal.getZ(i)], bones, weights, dom: bones[top], code: a.paint.array[i * 4 + 3] });
    }
    return { v, index: g.index.array.subarray(0, g.index.count - 6) };
  });
  const body = bodies[0].v.filter((q) => q.code !== 3);
  const legged = body.filter((q) => [PELVIS, SPINE, SPINE1, LTHIGH, LCALF, RTHIGH, RCALF].includes(q.dom));
  const torso = body.filter((q) => [PELVIS, SPINE, SPINE1, SPINE2, LCLAV, RCLAV, NECK].includes(q.dom));

  // widest points of the body in a slice at height y
  const slice = (list, y, x = null) => {
    let x0 = 1, x1 = -1, z0 = 1, z1 = -1;
    for (let h = 0.04; h < 0.3 && x1 < x0; h *= 1.8) {
      for (const q of list) {
        if (Math.abs(q.p[1] - y) > h || (x !== null && Math.abs(q.p[0] - x) > 0.06)) continue;
        x0 = Math.min(x0, q.p[0]); x1 = Math.max(x1, q.p[0]); z0 = Math.min(z0, q.p[2]); z1 = Math.max(z1, q.p[2]);
      }
    }
    if (x1 < x0) return { x0: -0.14, x1: 0.14, z0: -0.1, z1: 0.1 };
    return { x0, x1, z0, z1 };
  };

  /* ---------- a small mesh being put together ---------- */
  const mesh = () => {
    const pos = [], nor = [], uv = [], bones = [], weights = [], paint = [], index = [];
    // plain cloth repeats its grain; a print (a tile number) is stretched once over u, v in 0..1
    const vertex = (p, n, skin, code, u, v, print) => {
      pos.push(...p); nor.push(...n);
      if (print === undefined) uv.push(cx0 + ((2 + 0.04 + (u - Math.floor(u)) * 0.92) * 0.25) / COLS, cy0 + (0.02 + (v - Math.floor(v)) * 0.96) / rows);
      else uv.push(cx1 + ((print + 0.015 + clamp01(u) * 0.97) * 0.25) / COLS, cy1 + (0.01 + clamp01(v) * 0.98) / rows);
      const list = skin.filter((s) => s[1] > 0.004).sort((a, b) => b[1] - a[1]).slice(0, 4);
      const sum = list.reduce((t, s) => t + s[1], 0);
      const b = [0, 0, 0, 0], w = [0, 0, 0, 0];
      list.forEach(([bone, share], i) => { b[i] = bone; w[i] = Math.round((share / sum) * 255); });
      w[0] += 255 - w.reduce((a, c) => a + c, 0);
      bones.push(...b); weights.push(...w); paint.push(255, 255, 255, print === undefined ? code : PRINT);
      return pos.length / 3 - 1;
    };
    const geometry = () => {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
      g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(nor), 3));
      g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(uv), 2));
      g.setAttribute('bones', new THREE.BufferAttribute(new Uint8Array(bones), 4));
      g.setAttribute('weights', new THREE.BufferAttribute(new Uint8Array(weights), 4, true));
      g.setAttribute('paint', new THREE.BufferAttribute(new Uint8Array(paint), 4, true));
      g.setIndex(new THREE.BufferAttribute(new Uint32Array(index), 1));
      return g;
    };
    return { vertex, index, geometry };
  };

  // the body's own surface, lifted a little and dyed: shirts, tunics, uniform dress
  const shell = (m, lod, keep, code, off, print) => {
    const { v, index } = bodies[lod];
    const map = new Map();
    const take = (i) => {
      let at = map.get(i);
      if (at === undefined) {
        const q = v[i];
        const out = typeof off === 'function' ? off(q) : off;
        const u = print === undefined ? q.p[0] * 3 : q.p[0] + q.p[2] * 0.6 + 0.5, w = print === undefined ? q.p[1] * 3 : (neckY + 0.06 - q.p[1]) / 1.6;
        at = m.vertex(q.p.map((c, k) => c + q.n[k] * out), q.n, q.bones.map((b, k) => [b, q.weights[k] / 255]), code, u, w, print);
        map.set(i, at);
      }
      return at;
    };
    for (let t = 0; t < index.length; t += 3) {
      const tri = [index[t], index[t + 1], index[t + 2]];
      if (tri.every((i) => v[i].dom !== STATIC && keep(v[i]))) m.index.push(...tri.map(take));
    }
  };

  const legSkin = (x, y, waist) => {
    const low = clamp01((hipY + 0.02 - y) / 0.24);
    const left = clamp01(0.5 + x / 0.2), shin = clamp01((kneeY + 0.09 - y) / 0.18);
    const up = clamp01((y - bp[SPINE][1]) / Math.max(0.08, waist - bp[SPINE][1]));
    return [
      [PELVIS, (1 - low) * (1 - up * 0.6)], [SPINE, (1 - low) * up * 0.3], [SPINE1, (1 - low) * up * 0.3],
      [LTHIGH, low * left * (1 - shin)], [RTHIGH, low * (1 - left) * (1 - shin)],
      [LCALF, low * left * shin], [RCALF, low * (1 - left) * shin],
    ];
  };

  // a skirt hung from `from` down to `to`
  const skirt = (m, lod, { from, to, pad = 0.018, flare = 0, pleats = 0, code = TINT2, split = false, print, bands = [] }) => {
    const around = [20, 12, 8][lod], down = [10, 6, 3][lod];
    const rings = [], shape = [];
    let rxMin = 0, rzMin = 0;
    for (let j = 0; j <= down; j++) {
      const f = j / down, y = from + (to - from) * f;
      const e = slice(y > hipY - 0.05 ? torso.concat(legged) : legged, y);
      // cloth hangs: a ring is never much narrower than the one above it
      rxMin = Math.max(rxMin * 0.96, (e.x1 - e.x0) / 2); rzMin = Math.max(rzMin * 0.96, (e.z1 - e.z0) / 2);
      const rx = rxMin + pad + flare * f, rz = rzMin + pad + flare * f * 0.85, cz = (e.z0 + e.z1) / 2;
      const ring = [];
      for (let i = 0; i <= around; i++) {
        const a = (i / around) * Math.PI * 2;
        const ripple = 1 + pleats * f * Math.sin(a * 9);
        const x = squared(Math.sin(a)) * rx * ripple, z = cz + squared(Math.cos(a)) * rz * ripple;
        const skin = legSkin(x * (split ? 3 : 1), y, from);
        ring.push(m.vertex([x, y, z], [Math.sin(a), 0.1, Math.cos(a)], skin, code, print === undefined ? (i / around) * 6 : i / around, print === undefined ? y * 3 : (from - y) / 1.6, print));
      }
      rings.push(ring);
      shape.push({ y, rx, rz, cz });
    }
    // hems and stripes in a second colour, laid just over the cloth
    for (const [top, bottom, colour] of bands) {
      const at = (y) => {
        let j = 0;
        while (j < shape.length - 2 && shape[j + 1].y > y) j++;
        const a = shape[j], b = shape[j + 1], t = clamp01((a.y - y) / (a.y - b.y || 1));
        return { y, rx: a.rx + (b.rx - a.rx) * t + 0.006, rz: a.rz + (b.rz - a.rz) * t + 0.006, cz: a.cz + (b.cz - a.cz) * t };
      };
      const two = [at(top), at(bottom)].map((r) => Array.from({ length: around + 1 }, (_, i) => {
        const a = (i / around) * Math.PI * 2, f = (from - r.y) / (from - to), ripple = 1 + pleats * f * Math.sin(a * 9);
        const x = squared(Math.sin(a)) * r.rx * ripple;
        return m.vertex([x, r.y, r.cz + squared(Math.cos(a)) * r.rz * ripple], [Math.sin(a), 0.1, Math.cos(a)], legSkin(x * (split ? 3 : 1), r.y, from), colour, (i / around) * 6, r.y * 3);
      }));
      for (let i = 0; i < around; i++) m.index.push(two[0][i], two[1][i], two[0][i + 1], two[0][i + 1], two[1][i], two[1][i + 1]);
    }
    for (let j = 0; j < down; j++) {
      for (let i = 0; i < around; i++) {
        const a = rings[j][i], b = rings[j][i + 1], c = rings[j + 1][i], d = rings[j + 1][i + 1];
        m.index.push(a, c, b, b, c, d);
      }
    }
  };

  // the two long flaps of a tunic, open at the sides
  const panels = (m, lod, { from, to, width = 0.32, code = TINT }) => {
    const nx = [4, 3, 2][lod], down = [8, 5, 3][lod];
    for (const front of [1, -1]) {
      const rows_ = [];
      let reach = 0;
      for (let j = 0; j <= down; j++) {
        const f = j / down, y = from + (to - from) * f;
        const e = slice(legged, y);
        const z = front > 0 ? e.z1 : -e.z0;
        reach = Math.max(reach * 0.97, z + 0.016);
        const w = Math.max(width * (1 - 0.1 * f), Math.min(0.36, (e.x1 - e.x0) * 0.92));
        const row = [];
        for (let i = 0; i <= nx; i++) {
          const x = (i / nx - 0.5) * w;
          row.push(m.vertex([x, y, front * (reach - x * x * 0.9)], [x * 2, 0, front], legSkin(x, y, from), code, i / nx, y * 3));
        }
        rows_.push(row);
      }
      for (let j = 0; j < down; j++) for (let i = 0; i < nx; i++) {
        const a = rows_[j][i], b = rows_[j][i + 1], c = rows_[j + 1][i], d = rows_[j + 1][i + 1];
        if (front > 0) m.index.push(a, c, b, b, c, d);
        else m.index.push(a, b, c, b, d, c);
      }
    }
  };

  const nearest = (p) => {
    let best = torso[0], d = 1e9;
    for (const q of torso) {
      const dd = (q.p[0] - p[0]) ** 2 + (q.p[1] - p[1]) ** 2 + (q.p[2] - p[2]) ** 2;
      if (dd < d) { d = dd; best = q; }
    }
    return best.bones.map((b, k) => [b, best.weights[k] / 255]);
  };
  // a length of cloth over the left shoulder: from the right hip in front, down the back behind
  const drape = (m, { code = TINT2, width = 0.15, tail = 0.45, print }) => {
    const shoulder = neckY - 0.045;
    const path = [];
    for (let i = 0; i <= 5; i++) {
      const f = i / 5, x = -0.1 + f * 0.19, y = hipY + 0.02 + (shoulder - 0.06 - hipY) * f;
      path.push([x, y, slice(torso, y, x).z1 + 0.024]);
    }
    path.push([0.1, shoulder + 0.022, 0]);
    for (let i = 0; i <= 5; i++) {
      const f = i / 5, y = shoulder - 0.05 - (shoulder - hipY + tail) * f, x = 0.09 - f * 0.02;
      const e = slice(y > hipY ? torso : legged, y, y > hipY ? x : null);
      path.push([x, y, e.z0 - 0.028]);
    }
    let prev = null;
    path.forEach((p, i) => {
      const wide = width * (i < 2 || i > 9 ? 1.2 : i === 6 ? 0.75 : 1);
      const skin = p[1] < hipY ? legSkin(p[0], p[1], hipY) : nearest(p);
      const n = i === 6 ? [0, 1, 0] : [0, 0, i < 6 ? 1 : -1];
      const pair = [-0.5, 0.5].map((s) => m.vertex([p[0] + s * wide, p[1] - s * wide * (i < 6 ? 0.5 : 0), p[2] - Math.abs(s) * 0.012], n, skin, code, print === undefined ? s + 0.5 : (s + 0.5) * 0.3, print === undefined ? i * 0.3 : i / path.length, print));
      if (prev) m.index.push(prev[0], prev[1], pair[0], prev[1], pair[1], pair[0]); // outwards, up the front and down the back
      prev = pair;
    });
  };

  // the hanging ends of a shawl: two narrow strips lying on the chest and belly
  const ends = (m, { code = TINT, print }) => {
    for (const side of [-1, 1]) {
      const top = bp[SPINE2][1] + 0.06, bottom = hipY + (side < 0 ? -0.08 : 0.04);
      let prev = null;
      for (let i = 0; i <= 5; i++) {
        const f = i / 5, y = top + (bottom - top) * f, x = side * (0.085 - 0.07 * f);
        const z = slice(y > hipY ? torso : legged, y, y > hipY ? x : null).z1 + 0.022 + (side > 0 ? 0.006 : 0);
        const skin = y < hipY ? legSkin(x, y, hipY) : nearest([x, y, z]);
        const pair = [-0.5, 0.5].map((s) => m.vertex([x + s * 0.075, y, z - Math.abs(s) * 0.01], [s, 0, 1], skin, code, s + 0.5, f, print));
        if (prev) m.index.push(prev[0], pair[0], prev[1], prev[1], pair[0], pair[1]);
        prev = pair;
      }
    }
  };

  const upper = (q) => q.code !== 0 && q.code !== 3 && q.p[1] > hipY - 0.04 && q.p[1] < neckY + 0.015
    && [PELVIS, SPINE, SPINE1, SPINE2, NECK, LCLAV, RCLAV, LUP, LFORE, RUP, RFORE].includes(q.dom);
  const lower = (q) => q.code !== 0 && q.code !== 3 && q.p[1] <= hipY && q.p[1] > ankleY + 0.03 && [PELVIS, SPINE, LTHIGH, LCALF, RTHIGH, RCALF].includes(q.dom);
  const waist = hipY + 0.12;

  // legs under long cloth are dyed to match, so a knee coming through a stride does not show
  // only up close: further off a knee through a skirt is smaller than a pixel
  const under = (m, l, code = TINT2) => { if (!l) shell(m, l, lower, code, 0.006); };
  const trunk = (q) => upper(q) && ![LUP, LFORE, RUP, RFORE].includes(q.dom);
  const chest = bp[SPINE2][1] + 0.05;
  // baggy trousers: full round the thigh, gathered at the ankle
  const bag = (q) => 0.008 + 0.036 * Math.max(0, Math.sin(Math.PI * clamp01((hipY + 0.1 - q.p[1]) / (hipY + 0.1 - ankleY - 0.08))));

  // a cloak round the shoulders: from the neck down to `to`, open at the front if asked
  const cape = (m, l, { to, code = TINT, print, open = 0, wide = 1, point = 0 }) => {
    const around = [18, 12, 8][l], down = [5, 3, 2][l];
    const rings = [];
    for (let j = 0; j <= down; j++) {
      const f = j / down, y = neckY + 0.02 - (neckY + 0.02 - to) * f;
      const spread = Math.min(1, f * 3.2);
      const rx = 0.08 + (0.19 * spread + 0.04 * f) * wide, rz = 0.072 + (0.085 * spread + 0.06 * f) * wide;
      const ring = [];
      for (let i = 0; i <= around; i++) {
        const a = open + (i / around) * (Math.PI * 2 - open * 2), fold = 1 + 0.05 * f * Math.sin(a * 7);
        const up = clamp01((y - hipY) / (bp[SPINE2][1] - hipY));
        const skin = [[PELVIS, 1 - up], [up > 0.5 ? SPINE2 : SPINE1, up]];
        // a poncho is a square with its corners to front and back: longer there than at the sides
        const hang = y - point * f * f * Math.abs(Math.cos(a)) ** 3;
        ring.push(m.vertex([Math.sin(a) * rx * fold, hang, Math.cos(a) * rz * fold - 0.006], [Math.sin(a), 0.45, Math.cos(a)], skin, code, print === undefined ? (i / around) * 5 : i / around, print === undefined ? y * 2 : f * 0.45, print));
      }
      rings.push(ring);
    }
    for (let j = 0; j < down; j++) for (let i = 0; i < around; i++) {
      const a = rings[j][i], b = rings[j][i + 1], c = rings[j + 1][i], d = rings[j + 1][i + 1];
      m.index.push(a, c, b, b, c, d);
    }
  };

  const CUTS = {
    // djellaba, galabeya, thobe, kandura, abaya: one long garment with sleeves
    gown: (m, l) => { shell(m, l, upper, TINT, 0.012); under(m, l, TINT); skirt(m, l, { from: waist, to: ankleY + 0.045, pad: 0.026, flare: 0.05, code: TINT }); },
    shirt: (m, l) => shell(m, l, upper, TINT, 0.01),
    suit: (m, l) => { shell(m, l, upper, TINT, 0.009); shell(m, l, lower, TINT2, 0.007); },
    vest: (m, l) => shell(m, l, trunk, TINT2, 0.019),
    stripes: (m, l) => shell(m, l, upper, PRINT, 0.009, PRINTS.stripes),
    check: (m, l) => shell(m, l, upper, PRINT, 0.009, PRINTS.check),
    aloha: (m, l) => shell(m, l, upper, PRINT, 0.009, PRINTS.flowers),
    pyjama: (m, l) => { shell(m, l, upper, PRINT, 0.009, PRINTS.check); shell(m, l, lower, PRINT, 0.008, PRINTS.check); },
    // Polynesian pareu tied above the breast, and the shorter wrap men tie at the waist
    pareo: (m, l) => { shell(m, l, (q) => upper(q) && q.p[1] < chest && ![LUP, LFORE, RUP, RFORE].includes(q.dom), PRINT, 0.012, PRINTS.flowers); skirt(m, l, { from: waist, to: ankleY + 0.13, pad: 0.026, flare: 0.04, print: PRINTS.flowers }); },
    lavalava: (m, l) => skirt(m, l, { from: waist - 0.03, to: ankleY + 0.2, pad: 0.022, print: PRINTS.flowers }),
    // a sleeveless summer dress to mid-calf, plain or printed
    dress: (m, l) => { shell(m, l, (q) => upper(q) && ![LFORE, RFORE].includes(q.dom), TINT, 0.01); skirt(m, l, { from: waist, to: ankleY + 0.17, pad: 0.022, flare: 0.07, code: TINT }); },
    frock: (m, l) => { shell(m, l, (q) => upper(q) && ![LFORE, RFORE].includes(q.dom), PRINT, 0.01, PRINTS.flowers); skirt(m, l, { from: waist, to: ankleY + 0.17, pad: 0.022, flare: 0.07, print: PRINTS.flowers }); },
    // the Maasai shuka: checked cloths wrapped round the waist and thrown over the shoulder
    shuka: (m, l) => { skirt(m, l, { from: waist, to: kneeY - 0.26, pad: 0.03, flare: 0.04, print: PRINTS.check }); shell(m, l, trunk, PRINT, 0.02, PRINTS.check); shell(m, l, upper, PRINT, 0.011, PRINTS.check); cape(m, l, { to: hipY - 0.02, print: PRINTS.check, open: 0.95, wide: 0.92 }); if (l < 2) drape(m, { width: 0.27, tail: 0.2, print: PRINTS.check, code: TINT }); },
    // Andean: the wide gathered pollera with its bands, the woven lliclla on the shoulders
    pollera: (m, l) => skirt(m, l, { from: waist, to: kneeY - 0.14, pad: 0.04, flare: 0.15, pleats: 0.07, bands: [[kneeY - 0.02, kneeY - 0.06, TINT], [kneeY - 0.09, kneeY - 0.11, TINT]] }),
    lliclla: (m, l) => cape(m, l, { to: bp[SPINE1][1] + 0.02, print: PRINTS.weave, open: 0.3, wide: 0.92, point: 0.07 }),
    ruana: (m, l) => cape(m, l, { to: hipY + 0.07, print: PRINTS.weave, wide: 0.94, point: 0.2 }),
    shawl: (m, l) => cape(m, l, { to: bp[SPINE1][1] - 0.04, open: 0.42, wide: 0.9, point: 0.2 }),
    // the Mexican rebozo: a striped cloth round the shoulders, its two ends crossed and hanging in front
    rebozo: (m, l) => { cape(m, l, { to: bp[SPINE1][1] - 0.03, print: PRINTS.stripes, open: 0.34, wide: 0.86, point: 0.14 }); if (l < 2) ends(m, { print: PRINTS.stripes }); },
    apron: (m, l) => {
      const down = [6, 4, 2][l];
      let last = null, reach = 0;
      for (let j = 0; j <= down; j++) {
        const f = j / down, y = waist - 0.02 + (kneeY - 0.08 - waist) * f, e = slice(legged, y);
        reach = Math.max(reach * 0.98, e.z1 + 0.034);
        const row = [-0.5, -0.17, 0.17, 0.5].map((x) => m.vertex([x * (0.22 + 0.07 * f), y, reach - x * x * 0.13], [x, 0, 1], legSkin(x * 0.2, y, waist), TINT2, x + 0.5, y * 3));
        if (last) for (let i = 0; i < 3; i++) m.index.push(last[i], row[i], last[i + 1], last[i + 1], row[i], row[i + 1]);
        last = row;
      }
    },
    // white kebaya blouse, batik sarong, a sash at the waist
    kebaya: (m, l) => { shell(m, l, upper, TINT, 0.009); under(m, l); skirt(m, l, { from: waist, to: ankleY + 0.06, pad: 0.026, bands: [[waist, waist - 0.075, TINT]] }); },
    // South Indian white dhoti with its gold kara, and the kasavu sari
    mundu: (m, l) => { under(m, l); skirt(m, l, { from: waist, to: ankleY + 0.05, pad: 0.024, bands: [[ankleY + 0.11, ankleY + 0.065, TINT]] }); },
    lehenga: (m, l) => { shell(m, l, upper, TINT, 0.008); skirt(m, l, { from: waist, to: ankleY + 0.03, flare: 0.15, pleats: 0.045, bands: [[ankleY + 0.14, ankleY + 0.045, TINT]] }); if (l < 2) drape(m, { code: TINT, width: 0.19, tail: 0.3 }); },
    salwar: (m, l) => shell(m, l, lower, TINT2, bag),
    sarong: (m, l) => { under(m, l); skirt(m, l, { from: waist, to: ankleY + 0.07, pad: 0.024 }); },
    skirt: (m, l) => skirt(m, l, { from: waist, to: kneeY - 0.03, flare: 0.04 }),
    chima: (m, l) => { under(m, l); skirt(m, l, { from: bp[SPINE2][1] + 0.02, to: ankleY + 0.02, flare: 0.15, pleats: 0.045 }); shell(m, l, upper, TINT, 0.008); },
    aodai: (m, l) => { shell(m, l, upper, TINT, 0.009); panels(m, l, { from: waist, to: kneeY - 0.17 }); shell(m, l, lower, TINT2, 0.007); },
    // above the knee the legs take the tunic's colour (a stride brings them through it), below it the trousers'
    tunic: (m, l) => { shell(m, l, upper, TINT, 0.009); if (!l) { shell(m, l, (q) => lower(q) && q.p[1] > kneeY - 0.01, TINT, 0.006); shell(m, l, (q) => lower(q) && q.p[1] <= kneeY - 0.01, TINT2, 0.006); } skirt(m, l, { from: waist, to: kneeY - 0.02, pad: 0.028, flare: 0.025, code: TINT }); },
    dyed: (m, l) => { shell(m, l, upper, TINT, 0.008); shell(m, l, lower, TINT2, 0.007); },
    robe: (m, l) => { shell(m, l, upper, TINT, 0.012); under(m, l, TINT); skirt(m, l, { from: waist, to: ankleY + 0.09, pad: 0.032, flare: 0.03, code: TINT }); if (l < 2) drape(m, { code: TINT2, width: 0.17, tail: 0.1 }); },
    sari: (m, l) => { shell(m, l, upper, TINT, 0.008); under(m, l); skirt(m, l, { from: waist, to: ankleY + 0.03, pad: 0.028, flare: 0.05, pleats: 0.03, bands: [[ankleY + 0.1, ankleY + 0.04, TINT]] }); if (l < 2) drape(m, { width: 0.2 }); },
    poncho: (m, l) => {
      const around = [18, 12, 8][l], down = [6, 4, 2][l];
      const rings = [];
      for (let j = 0; j <= down; j++) {
        const f = j / down, y = neckY + 0.02 - (neckY + 0.02 - (kneeY + 0.04)) * f;
        const spread = Math.min(1, f * 5);
        const rx = 0.085 + 0.26 * spread + 0.06 * f, rz = 0.075 + 0.11 * spread + 0.12 * f;
        const ring = [];
        for (let i = 0; i <= around; i++) {
          const a = (i / around) * Math.PI * 2, fold = 1 + 0.05 * f * Math.sin(a * 7);
          const up = clamp01((y - hipY) / (bp[SPINE2][1] - hipY));
          const skin = [[PELVIS, 1 - up], [up > 0.5 ? SPINE2 : SPINE1, up]];
          ring.push(m.vertex([Math.sin(a) * rx * fold, y, Math.cos(a) * rz * fold], [Math.sin(a), 0.45, Math.cos(a)], skin, TINT, (i / around) * 5, y * 2));
        }
        rings.push(ring);
      }
      for (let j = 0; j < down; j++) for (let i = 0; i < around; i++) {
        const a = rings[j][i], b = rings[j][i + 1], c = rings[j + 1][i], d = rings[j + 1][i + 1];
        m.index.push(a, c, b, b, c, d);
      }
    },
  };

  for (const name of wear) {
    if (!CUTS[name]) continue;
    out[name] = [0, 1, 2].map((l) => { const m = mesh(); CUTS[name](m, l); return m.geometry(); });
  }
  return out;
}
