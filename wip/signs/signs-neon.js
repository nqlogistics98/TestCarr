// Turns lettering into neon tubing: paint it in a thin font, thin the strokes to one pixel,
// walk the skeleton into polylines and bend their corners like real glass.
const SIZE = 200;

function skeletonise(on, w, h) {
  // Zhang-Suen thinning
  const at = (x, y) => on[y * w + x];
  const ring = [[0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1]];
  for (let changed = true; changed;) {
    changed = false;
    for (const phase of [0, 1]) {
      const kill = [];
      for (let y = 1; y < h - 1; y++) {
        for (let x = 1; x < w - 1; x++) {
          if (!at(x, y)) continue;
          const n = ring.map(([dx, dy]) => at(x + dx, y + dy));
          const count = n.reduce((a, b) => a + b, 0);
          if (count < 2 || count > 6) continue;
          let turns = 0;
          for (let i = 0; i < 8; i++) if (!n[i] && n[(i + 1) % 8]) turns++;
          if (turns !== 1) continue;
          const [p2, , p4, , p6, , p8] = n;
          if (phase === 0 ? p2 * p4 * p6 || p4 * p6 * p8 : p2 * p4 * p8 || p2 * p6 * p8) continue;
          kill.push(y * w + x);
        }
      }
      for (const i of kill) on[i] = 0;
      if (kill.length) changed = true;
    }
  }
}

function walk(on, w) {
  const steps = [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [-1, 1], [-1, -1], [1, -1]];
  const left = new Set();
  on.forEach((v, i) => { if (v) left.add(i); });
  const neighbours = (i) => steps.map(([dx, dy]) => i + dx + dy * w).filter((j) => on[j]);
  const paths = [];
  const trace = (start) => {
    const path = [start];
    left.delete(start);
    let dir = null, i = start;
    for (;;) {
      const x = i % w, y = (i / w) | 0;
      let best = null, score = -Infinity;
      for (const j of neighbours(i)) {
        if (!left.has(j)) continue;
        const dx = (j % w) - x, dy = ((j / w) | 0) - y;
        // carry straight on through crossings
        const s = (dir ? (dx * dir[0] + dy * dir[1]) / Math.hypot(dx, dy) : 0) + (dx && dy ? 0 : 0.25);
        if (s > score) { score = s; best = j; }
      }
      if (best === null) break;
      const d = [(best % w) - x, ((best / w) | 0) - y];
      dir = dir ? [dir[0] * 0.7 + d[0] * 0.3, dir[1] * 0.7 + d[1] * 0.3] : d;
      const m = Math.hypot(...dir) || 1;
      dir = [dir[0] / m, dir[1] / m];
      left.delete(best);
      // pixels beside the step belong to the same stroke
      for (const j of neighbours(i)) if (j !== best && neighbours(best).includes(j)) left.delete(j);
      path.push(best);
      i = best;
    }
    // close up to whatever stroke this one runs into
    for (const end of [0, 1]) {
      const tip = end ? path[path.length - 1] : path[0];
      const recent = new Set(end ? path.slice(-6) : path.slice(0, 6));
      const join = neighbours(tip).find((j) => !recent.has(j));
      if (join !== undefined && path.length > 3) { if (end) path.push(join); else path.unshift(join); }
    }
    paths.push(path.map((p) => [p % w, (p / w) | 0]));
  };
  // ends first, then whatever loops remain
  for (const i of [...left]) if (left.has(i) && neighbours(i).length === 1) trace(i);
  for (const i of [...left]) if (left.has(i)) trace(i);
  return paths;
}

function simplify(p, eps) {
  if (p.length < 3) return p;
  const [ax, ay] = p[0], [bx, by] = p[p.length - 1];
  const len = Math.hypot(bx - ax, by - ay);
  let far = 0, at = 0;
  for (let i = 1; i < p.length - 1; i++) {
    const d = len < 1e-6 ? Math.hypot(p[i][0] - ax, p[i][1] - ay) : Math.abs((bx - ax) * (ay - p[i][1]) - (ax - p[i][0]) * (by - ay)) / len;
    if (d > far) { far = d; at = i; }
  }
  if (far <= eps) return [p[0], p[p.length - 1]];
  return [...simplify(p.slice(0, at + 1), eps).slice(0, -1), ...simplify(p.slice(at), eps)];
}

// replaces every corner by a short curve of radius r
function bend(p, r) {
  if (p.length < 3) return p;
  const closed = Math.hypot(p[0][0] - p[p.length - 1][0], p[0][1] - p[p.length - 1][1]) < r * 0.6;
  const out = [p[0]];
  for (let i = 1; i < p.length - 1; i++) {
    const [a, b, c] = [p[i - 1], p[i], p[i + 1]];
    const l1 = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, l2 = Math.hypot(c[0] - b[0], c[1] - b[1]) || 1;
    const t1 = Math.min(r, l1 / 2) / l1, t2 = Math.min(r, l2 / 2) / l2;
    const s = [b[0] + (a[0] - b[0]) * t1, b[1] + (a[1] - b[1]) * t1], e = [b[0] + (c[0] - b[0]) * t2, b[1] + (c[1] - b[1]) * t2];
    const turn = Math.abs(Math.atan2((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]), (b[0] - a[0]) * (c[0] - b[0]) + (b[1] - a[1]) * (c[1] - b[1])));
    const n = turn > 0.9 ? 4 : turn > 0.35 ? 2 : 1;
    for (let k = 0; k <= n; k++) {
      const u = k / n;
      out.push([(1 - u) ** 2 * s[0] + 2 * u * (1 - u) * b[0] + u * u * e[0], (1 - u) ** 2 * s[1] + 2 * u * (1 - u) * b[1] + u * u * e[1]]);
    }
  }
  out.push(closed ? p[0] : p[p.length - 1]);
  return out;
}

const arc = (cx, cy, rx, ry, a0, a1, n = 14) => Array.from({ length: n + 1 }, (_, i) => {
  const a = a0 + ((a1 - a0) * i) / n;
  return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry];
});
// line drawings beside the word: a box 1.2 wide, 1.3 high, standing on the baseline
const ICONS = {
  cocktail: [
    [[0.05, 1.05], [0.95, 1.05], [0.5, 0.52], [0.05, 1.05]], [[0.5, 0.52], [0.5, 0.04]], [[0.2, 0.0], [0.8, 0.0]],
    [[0.62, 0.8], [0.98, 1.32]], arc(0.3, 0.9, 0.09, 0.09, 0, 6.283, 10),
  ],
  cup: [
    [[0.1, 0.55], [0.82, 0.55]], [[0.1, 0.55], [0.18, 0.2], [0.32, 0.1], [0.6, 0.1], [0.74, 0.2], [0.82, 0.55]],
    arc(0.82, 0.4, 0.17, 0.13, 1.57, -1.57, 10), [[0.02, 0.0], [0.92, 0.0]],
    [[0.34, 0.7], [0.26, 0.86], [0.42, 1.02], [0.34, 1.2]], [[0.56, 0.7], [0.48, 0.86], [0.64, 1.02], [0.56, 1.2]],
  ],
  pizza: [
    [[0.1, 0.95], [0.55, 0.0], [1.0, 0.95]], [[0.1, 0.95], [0.3, 1.08], [0.55, 1.13], [0.8, 1.08], [1.0, 0.95]],
    arc(0.45, 0.78, 0.09, 0.09, 0, 6.283, 10), arc(0.68, 0.66, 0.08, 0.08, 0, 6.283, 10), arc(0.53, 0.42, 0.08, 0.08, 0, 6.283, 10),
  ],
  note: [
    arc(0.22, 0.16, 0.17, 0.13, 0, 6.283), arc(0.82, 0.3, 0.17, 0.13, 0, 6.283),
    [[0.39, 0.18], [0.39, 1.0], [0.99, 1.16], [0.99, 0.32]], [[0.39, 0.84], [0.99, 1.0]],
  ],
};

export function traceNeon(spec, icon, note) {
  note(spec.font, spec.text);
  const c = document.createElement('canvas');
  const g = c.getContext('2d', { willReadFrequently: true });
  const font = `${SIZE}px f_${spec.font}`;
  g.font = font;
  const japanese = /[\u3000-\u9fff]/.test(spec.text);
  const cap = g.measureText(japanese ? 'ロ' : 'H').actualBoundingBoxAscent;
  const spacing = spec.font === 'ndeco' || spec.font === 'nsans' || japanese ? SIZE * 0.1 : 0;
  g.letterSpacing = `${spacing}px`;
  const m = g.measureText(spec.text);
  const w = Math.ceil(m.width + SIZE), h = Math.ceil(SIZE * 1.8), base = SIZE * 1.25, left = SIZE * 0.5;
  c.width = w; c.height = h;
  g.font = font; g.letterSpacing = `${spacing}px`; g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#fff'; g.textBaseline = 'alphabetic';
  g.fillText(spec.text, left, base);
  const d = g.getImageData(0, 0, w, h).data;
  const on = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) on[i] = d[i * 4] > 110 ? 1 : 0;
  skeletonise(on, w, h);
  const raw = walk(on, w).filter((p) => {
    let len = 0;
    for (let i = 1; i < p.length; i++) len += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
    return len > cap * 0.07;
  });
  const strokes = raw.map((p) => ({
    color: spec.color,
    points: bend(simplify(p, 1.8), cap * 0.09).map(([x, y]) => [(x - left) / cap, (base - y) / cap]),
  }));
  const all = () => strokes.flatMap((s) => s.points);
  const bounds = () => {
    const p = all();
    return { x0: Math.min(...p.map((q) => q[0])), y0: Math.min(...p.map((q) => q[1])), x1: Math.max(...p.map((q) => q[0])), y1: Math.max(...p.map((q) => q[1])) };
  };
  let b = bounds();
  if (spec.icon) {
    const x = b.x0 - 1.45, y = (b.y0 + b.y1) / 2 - 0.65;
    for (const pts of ICONS[spec.icon]) strokes.push({ color: spec.iconColor, points: bend(pts.map(([px, py]) => [x + px, y + py]), 0.08) });
    b = bounds();
  }
  if (spec.frame) {
    const mx = 0.36, my = 0.36, x0 = b.x0 - mx, x1 = b.x1 + mx, y0 = b.y0 - my, y1 = b.y1 + my, r = 0.3;
    strokes.push({
      color: spec.frame,
      points: [...arc(x1 - r, y1 - r, r, r, 1.5708, 0, 5), ...arc(x1 - r, y0 + r, r, r, 0, -1.5708, 5), ...arc(x0 + r, y0 + r, r, r, -1.5708, -3.1416, 5),
        ...arc(x0 + r, y1 - r, r, r, 3.1416, 1.5708, 5), [x1 - r, y1]],
    });
    b = bounds();
  }
  // centre on the middle of the drawing
  const cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2;
  const round = (v) => Math.round(v * 1000) / 1000;
  for (const s of strokes) s.points = s.points.map(([x, y]) => [round(x - cx), round(y - cy)]);
  const hw = (b.x1 - b.x0) / 2, hh = (b.y1 - b.y0) / 2;
  return { strokes, w: round(hw * 2), h: round(hh * 2), box: { x0: round(-hw - 0.4), y0: round(-hh - 0.4), x1: round(hw + 0.4), y1: round(hh + 0.4) } };
}
