
/* ====================================================================================
   SHARED SET-PIECE HELPERS for the later places of the pack
   ==================================================================================== */
// f.put a part beside the road: dist is measured from the road edge, side -1 left / 1 right
const placer = (pk) => (name, dist, side, { dz = 0, face = 'road', y = 0, rot = 0, scale = 1 } = {}) => (f) => {
  const s = f.at + dz;
  f.put(`${pk}_${name}`, s, side * (f.half + dist), { face, rot, scale, y: f.roadY(s) - 0.06 + y });
};
// a part as its own mesh so that it can be animated
function liveMesh(f, parts, name, s, d, y, rot = 0) {
  const p = parts[name], m = shadowed(new THREE.Mesh(p.geometry, p.material));
  f.add(m, s, d, { y });
  m.rotation.y = rot;
  return m;
}
// floating things bobbing on water: list of [part, ds, d, rot, speed along the road]
function floaters(f, parts, list, { lift = -0.05 } = {}) {
  const items = list.map(([name, ds, d, rot, v = 0]) => ({ m: liveMesh(f, parts, name, f.at + ds, d, f.level + lift, rot), ds, d, v }));
  let t0 = null;
  return {
    update: ({ t }) => {
      t0 ??= t;
      items.forEach((q, i) => {
        if (q.v) { const p = f.pos(f.at + q.ds + q.v * (t - t0), q.d, 0); q.m.position.x = p.x; q.m.position.z = p.z; }
        q.m.position.y = f.level + lift + 0.04 * Math.sin(t * 1.1 + i * 2.3);
        q.m.rotation.z = 0.012 * Math.sin(t * 0.8 + i);
      });
    },
  };
}
// a row of people standing or walking: list of person() options
const folk = (b, list) => { for (const o of list) person(b, o); };
// a signboard helper for a place
const boards = (kit) => (text, sub, bg, fg = '#fff6dc', w = 3.2) => kit.sign({ w, h: 0.72, lines: sub ? [{ t: text, size: 0.3 }, { t: sub, size: 0.18, weight: 600 }] : [{ t: text, size: 0.36 }], bg, fg, border: fg, lit: 0.3, wear: 0.9 });
