
/* ================================ people ================================ */
// An adult about 1.72 m tall standing on the origin, facing +z. pose: stand walk sit skate
function person(b, o = {}) {
  const { coat = '#34496a', tint = false, legs = '#272a31', skin = '#c8967a', hair = '#3b2a1d', hat, hatColour = '#222222', pose = 'stand', h = 1.72, skirt, scarf, arms = 'down', shoe = '#1c1a19', x = 0, z = 0, ry = 0, y = 0 } = o;
  const k = h / 1.72;
  b.at(x, y, z, ry, () => {
    const cloth = tint ? { l: 'fabric', c: '#ffffff', tint: true } : `fabric${coat}`;
    const trouser = `fabric${legs}`, flesh = `paint${skin}`;
    const P = (px, py, pz) => V(px * k, py * k, pz * k);
    const hip = pose === 'sit' ? 0.52 : 0.9;
    for (const s of [-1, 1]) {
      let knee, foot;
      if (pose === 'sit') { knee = P(s * 0.12, hip, 0.42); foot = P(s * 0.12, 0.07, 0.46); }
      else if (pose === 'walk') { knee = P(s * 0.1, 0.49, s * 0.14 + 0.02); foot = P(s * 0.1, 0.07, s * 0.3); }
      else if (pose === 'skate') { knee = P(s * 0.17, 0.48, s > 0 ? 0.2 : -0.06); foot = P(s * 0.2, 0.08, s > 0 ? 0.22 : -0.3); }
      else { knee = P(s * 0.105, 0.48, 0.01); foot = P(s * 0.115, 0.07, 0); }
      limb(b, P(s * 0.095, hip, 0), knee, 0.09 * k, 0.066 * k, trouser);
      limb(b, knee, foot, 0.068 * k, 0.05 * k, trouser);
      b.box(foot.x - 0.055 * k, foot.y - 0.07 * k, foot.z - 0.08 * k, foot.x + 0.055 * k, foot.y + 0.02 * k, foot.z + 0.17 * k, `paint${shoe}`);
      if (pose === 'skate') b.box(foot.x - 0.01, foot.y - 0.12 * k, foot.z - 0.11 * k, foot.x + 0.01, foot.y - 0.07 * k, foot.z + 0.2 * k, 'metal#c9ced6');
    }
    const lean = pose === 'skate' ? 0.14 : pose === 'walk' ? 0.04 : 0;
    const base = P(0, hip - 0.04, 0);
    const torso = new THREE.LatheGeometry([[0.02, 0], [0.155, 0.01], [0.135, 0.17], [0.16, 0.34], [0.195, 0.5], [0.16, 0.6], [0.06, 0.66]].map(([r, q]) => new THREE.Vector2(r, q)), 10);
    b.mesh(torso, cloth, mtx(base.x, base.y, base.z, { rx: lean, s: [k, k, k * 0.68] }));
    torso.dispose();
    if (skirt) b.lathe(0, (hip - 0.36) * k, 0, [[0.24 * k, 0], [0.16 * k, 0.38 * k]], `fabric${skirt}`, { seg: 10 });
    const sh = hip + 0.5, shz = Math.sin(lean) * 0.5;
    for (const s of [-1, 1]) {
      const shoulder = P(s * 0.2, sh, shz);
      let elbow = P(s * 0.25, sh - 0.3, shz), hand = P(s * 0.26, sh - 0.56, shz + 0.05);
      if (pose === 'walk') { hand = P(s * 0.26, sh - 0.54, shz - s * 0.2); elbow = P(s * 0.25, sh - 0.3, shz - s * 0.08); }
      if (arms === 'front' || pose === 'sit') { elbow = P(s * 0.24, sh - 0.27, shz + 0.1); hand = P(s * 0.13, sh - 0.32, shz + 0.36); }
      if (arms === 'out' || pose === 'skate') { elbow = P(s * 0.4, sh - 0.2, shz); hand = P(s * 0.6, sh - 0.28, shz + 0.08); }
      if (arms === 'wave' && s > 0) { elbow = P(0.38, sh - 0.05, shz); hand = P(0.4, sh + 0.24, shz + 0.04); }
      limb(b, shoulder, elbow, 0.062 * k, 0.045 * k, cloth);
      limb(b, elbow, hand, 0.047 * k, 0.034 * k, cloth);
      blob(b, hand.x, hand.y - 0.03 * k, hand.z, 0.035 * k, 0.045 * k, 0.035 * k, flesh, { small: true });
    }
    const head = P(0, sh + 0.25, shz + (pose === 'skate' ? 0.05 : 0));
    limb(b, P(0, sh + 0.08, shz), P(0, sh + 0.16, shz + 0.01), 0.045 * k, 0.045 * k, flesh);
    blob(b, head.x, head.y, head.z, 0.096 * k, 0.118 * k, 0.105 * k, flesh);
    blob(b, head.x, head.y + 0.028 * k, head.z - 0.018 * k, 0.108 * k, 0.108 * k, 0.112 * k, `fabric${hair}`, { small: true });
    if (hat === 'cap') { blob(b, head.x, head.y + 0.085 * k, head.z, 0.112 * k, 0.06 * k, 0.118 * k, `fabric${hatColour}`, { small: true }); b.box(head.x - 0.07 * k, head.y + 0.07 * k, head.z + 0.07 * k, head.x + 0.07 * k, head.y + 0.085 * k, head.z + 0.19 * k, `fabric${hatColour}`); }
    if (hat === 'beanie') { blob(b, head.x, head.y + 0.07 * k, head.z, 0.115 * k, 0.1 * k, 0.12 * k, `fabric${hatColour}`, { small: true }); blob(b, head.x, head.y + 0.18 * k, head.z, 0.04 * k, 0.04 * k, 0.04 * k, 'fabric#e8e4da', { small: true }); }
    if (hat === 'brim') { b.lathe(head.x, head.y + 0.07 * k, head.z, [[0.21 * k, 0], [0.105 * k, 0.015], [0.095 * k, 0.1 * k], [0.02, 0.12 * k]], `fabric${hatColour}`, { seg: 12 }); }
    if (hat === 'ushanka') {
      b.lathe(head.x, head.y + 0.02 * k, head.z, [[0.128 * k, 0.02], [0.135 * k, 0.09 * k], [0.09 * k, 0.16 * k], [0.02, 0.18 * k]], `fabric${hatColour}`, { seg: 10 });
      for (const s of [-1, 1]) blob(b, head.x + s * 0.11 * k, head.y - 0.03 * k, head.z, 0.04 * k, 0.1 * k, 0.06 * k, `fabric${hatColour}`, { small: true });
    }
    if (scarf) b.lathe(0, (sh + 0.04) * k, shz * k, [[0.09 * k, 0], [0.11 * k, 0.05 * k], [0.06 * k, 0.11 * k]], `fabric${scarf}`, { seg: 10 });
  });
}

/* ================================ animals ================================ */
// A four-legged animal facing +z with its feet at y = 0.
function beast(b, o) {
  const { len = 1.3, r = 0.33, leg = 0.55, coat = 'fabric#8a5a34', belly = coat, legC = coat, neck = 0.45, lift = 0.6, head = 0.14, snout = 0.3, muzzle = coat, face = coat, ears = 0.12, graze = false, tail = 0.4, x = 0, z = 0, ry = 0, y = 0, extra } = o;
  b.at(x, y, z, ry, () => {
    const by = leg + r * 0.85;
    blob(b, 0, by, 0, r * 0.92, r, len / 2, coat);
    blob(b, 0, by + r * 0.08, len * 0.24, r * 0.9, r * 0.98, len * 0.26, coat);
    blob(b, 0, by + r * 0.1, -len * 0.26, r * 0.93, r * 0.96, len * 0.25, coat);
    blob(b, 0, by - r * 0.35, 0, r * 0.75, r * 0.7, len * 0.36, belly, { small: true });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const top = V(sx * r * 0.55, by - r * 0.3, sz * len * 0.33);
      const knee = V(sx * r * 0.55, leg * 0.52, sz * len * 0.33 + (sz > 0 ? 0.03 : -0.07) * leg);
      limb(b, top, knee, r * 0.27, r * 0.14, legC, 6);
      limb(b, knee, V(sx * r * 0.55, 0.05, sz * len * 0.33 + (sz > 0 ? 0.02 : 0)), r * 0.14, r * 0.1, legC, 6);
      b.cyl(sx * r * 0.55, 0, sz * len * 0.33 + (sz > 0 ? 0.02 : 0), r * 0.13, r * 0.11, 0.07, 'paint#2a241e', { seg: 6 });
    }
    const from = V(0, by + r * 0.35, len * 0.38);
    const to = graze ? V(0, by - r * 0.5, len * 0.38 + neck * 1.05) : V(0, by + r * 0.35 + neck * lift, len * 0.38 + neck * (1 - lift * 0.45));
    limb(b, from, to, r * 0.55, r * 0.3, coat, 8);
    const dir = graze ? V(0, -0.85, 0.52) : V(0, -0.28, 0.96);
    const nose = to.clone().addScaledVector(dir.normalize(), snout);
    blob(b, to.x, to.y + head * 0.15, to.z, head * 0.85, head, head * 1.05, face);
    limb(b, to.clone().add(V(0, 0, 0)), nose, head * 0.72, head * 0.42, face, 8);
    blob(b, nose.x, nose.y, nose.z, head * 0.45, head * 0.4, head * 0.4, muzzle, { small: true });
    for (const s of [-1, 1]) {
      blob(b, s * head * 0.72, to.y + head * 0.42, to.z + head * 0.45, head * 0.12, head * 0.12, head * 0.12, 'paint#120e0a', { small: true });
      if (ears) {
        const e0 = V(s * head * 0.55, to.y + head * 0.85, to.z - head * 0.2), e1 = V(s * (head * 0.55 + ears), to.y + head * 0.85 + ears * 0.35, to.z - head * 0.25);
        b.blade(e0, e1, e0.clone().add(V(0, -ears * 0.45, 0.02)), face);
      }
    }
    if (tail) limb(b, V(0, by + r * 0.45, -len * 0.48), V(0, by + r * 0.45 - tail, -len * 0.55 - tail * 0.18), r * 0.14, r * 0.06, coat, 5);
    extra?.(b, { by, to, nose, head, r, len, from });
  });
}

// curved horn of tapering pieces through the given points
function horn(b, pts, r, mat) {
  for (let i = 0; i < pts.length - 1; i++) limb(b, pts[i], pts[i + 1], r * (1 - i / pts.length), r * (1 - (i + 1) / pts.length) + 0.004, mat, 6);
}

function sheep(b, rnd, { face = '#1d1a18', wool = '#d9d3c4', graze = false, horns = false, x = 0, z = 0, ry = 0 } = {}) {
  beast(b, {
    len: 0.95, r: 0.27, leg: 0.34, coat: `fabric${wool}`, legC: `fabric${face}`, face: `fabric${face}`, muzzle: `paint${face}`, neck: 0.22, head: 0.105, snout: 0.16, ears: 0.09, graze, tail: 0.12, x, z, ry,
    extra(b2, f) {
      for (let i = 0; i < 26; i++) {
        const a = rnd() * TAU, u = rnd() * 2 - 1, q = Math.sqrt(1 - u * u);
        blob(b2, Math.cos(a) * q * 0.27, f.by + Math.sin(a) * q * 0.27, u * 0.44, 0.09, 0.085, 0.1, `fabric${wool}`, { small: true });
      }
      if (horns) for (const s of [-1, 1]) horn(b2, [V(s * 0.07, f.to.y + 0.08, f.to.z), V(s * 0.17, f.to.y + 0.13, f.to.z - 0.06), V(s * 0.2, f.to.y, f.to.z - 0.09), V(s * 0.16, f.to.y - 0.05, f.to.z + 0.02)], 0.035, 'paint#b9a679');
    },
  });
}

// Highland cow: shaggy ginger coat, a fringe over the eyes and long upswept horns
function highlandCow(b, rnd, { graze = false, coat = '#a5511c', x = 0, z = 0, ry = 0 } = {}) {
  const shag = (b2, c, rx, ry2, rz, n, len) => {
    for (let i = 0; i < n; i++) {
      const a = rnd() * TAU, u = rnd() * 2 - 1, q = Math.sqrt(1 - u * u);
      const p = V(c.x + Math.cos(a) * q * rx, c.y + Math.sin(a) * q * ry2, c.z + u * rz);
      const tip = p.clone().add(V((rnd() - 0.5) * 0.08, -len * (0.6 + rnd() * 0.7), (rnd() - 0.5) * 0.08));
      const side = V((rnd() - 0.5) * 0.09, 0, (rnd() - 0.5) * 0.09);
      b2.blade(p.clone().sub(side), p.clone().add(side), tip, rnd() < 0.5 ? `fabric${coat}` : 'fabric#c46a2a');
    }
  };
  beast(b, {
    len: 1.75, r: 0.46, leg: 0.52, coat: `fabric${coat}`, neck: 0.4, lift: 0.45, head: 0.2, snout: 0.33, muzzle: 'paint#caa08a', ears: 0.16, graze, tail: 0.55, x, z, ry,
    extra(b2, f) {
      shag(b2, V(0, f.by, 0), 0.45, 0.48, 0.86, 320, 0.22);
      shag(b2, V(0, f.to.y + 0.1, f.to.z + 0.08), 0.18, 0.12, 0.14, 70, 0.2);
      for (const s of [-1, 1]) horn(b2, [V(s * 0.13, f.to.y + 0.14, f.to.z - 0.02), V(s * 0.45, f.to.y + 0.17, f.to.z + 0.02), V(s * 0.66, f.to.y + 0.34, f.to.z + 0.07), V(s * 0.7, f.to.y + 0.52, f.to.z + 0.04)], 0.055, 'paint#d8ccae');
    },
  });
}

// dairy cow: black-and-white (Dutch), or grey-brown with a bell (Swiss)
function cow(b, rnd, { kind = 'holstein', graze = false, x = 0, z = 0, ry = 0 } = {}) {
  const coat = kind === 'holstein' ? 'fabric#ece8df' : 'fabric#8a6e55';
  beast(b, {
    len: 1.9, r: 0.43, leg: 0.68, coat, neck: 0.5, lift: 0.4, head: 0.19, snout: 0.34, muzzle: kind === 'holstein' ? 'paint#c99a90' : 'paint#d9c4ae', face: kind === 'holstein' ? 'fabric#1d1b1a' : coat, ears: 0.17, graze, tail: 0.75, x, z, ry,
    extra(b2, f) {
      if (kind === 'holstein') {
        for (let i = 0; i < 9; i++) {
          const a = rnd() * TAU, u = rnd() * 1.6 - 0.8, q = Math.sqrt(1 - u * u * 0.8);
          blob(b2, Math.cos(a) * q * 0.34, f.by + Math.sin(a) * q * 0.36, u * 0.8, range(rnd, 0.09, 0.2), range(rnd, 0.09, 0.2), range(rnd, 0.14, 0.3), 'fabric#1d1b1a', { small: true });
        }
      }
      blob(b2, 0, f.by - 0.36, -0.36, 0.2, 0.17, 0.24, 'paint#d9a898', { small: true });
      for (const s of [-1, 1]) horn(b2, [V(s * 0.11, f.to.y + 0.17, f.to.z), V(s * 0.25, f.to.y + 0.24, f.to.z + 0.02), V(s * 0.27, f.to.y + 0.36, f.to.z + 0.05)], 0.035, 'paint#cfc3a4');
      if (kind !== 'holstein') {
        const n = f.from.clone().lerp(f.to, 0.45);
        limb(b2, V(-0.14, n.y, n.z), V(0, n.y - 0.3, n.z + 0.1), 0.025, 0.025, 'fabric#5a3418');
        limb(b2, V(0.14, n.y, n.z), V(0, n.y - 0.3, n.z + 0.1), 0.025, 0.025, 'fabric#5a3418');
        b2.lathe(0, n.y - 0.5, n.z + 0.11, [[0.1, 0], [0.085, 0.09], [0.04, 0.17], [0.01, 0.19]], 'metal#b98a2e', { seg: 9 });
      }
    },
  });
}

function goat(b, rnd, { coat = '#c9bfae', graze = false, x = 0, z = 0, ry = 0 } = {}) {
  beast(b, {
    len: 0.95, r: 0.22, leg: 0.45, coat: `fabric${coat}`, neck: 0.3, head: 0.095, snout: 0.17, ears: 0.11, graze, tail: 0.1, x, z, ry,
    extra(b2, f) {
      for (const s of [-1, 1]) horn(b2, [V(s * 0.05, f.to.y + 0.09, f.to.z), V(s * 0.08, f.to.y + 0.24, f.to.z - 0.07), V(s * 0.1, f.to.y + 0.28, f.to.z - 0.19)], 0.03, 'paint#8a7a5e');
      b2.blade(V(-0.03, f.nose.y - 0.03, f.nose.z - 0.06), V(0.03, f.nose.y - 0.03, f.nose.z - 0.06), V(0, f.nose.y - 0.19, f.nose.z - 0.08), 'fabric#e8e0d0');
    },
  });
}

// red deer stag with a full head of antlers
function stag(b, rnd, { x = 0, z = 0, ry = 0, antlers = true, graze = false } = {}) {
  beast(b, {
    len: 1.55, r: 0.31, leg: 0.82, coat: 'fabric#8a4f2a', belly: 'fabric#a87b55', legC: 'fabric#5f3a22', neck: 0.62, lift: 0.85, head: 0.13, snout: 0.27, muzzle: 'paint#3a2a20', ears: 0.16, graze, tail: 0.14, x, z, ry,
    extra(b2, f) {
      blob(b2, 0, f.by + 0.04, -0.72, 0.2, 0.22, 0.14, 'fabric#d9c29a', { small: true });
      if (!antlers) return;
      for (const s of [-1, 1]) {
        const beam = [V(s * 0.06, f.to.y + 0.12, f.to.z - 0.02), V(s * 0.22, f.to.y + 0.42, f.to.z - 0.14), V(s * 0.34, f.to.y + 0.72, f.to.z - 0.12), V(s * 0.3, f.to.y + 0.98, f.to.z + 0.02)];
        horn(b2, beam, 0.033, 'paint#9a8262');
        for (const [i, dx, dy, dz] of [[0, 0.04, 0.12, 0.24], [1, 0.1, 0.16, 0.2], [2, 0.16, 0.2, 0.08], [2, -0.06, 0.24, 0.06]]) horn(b2, [beam[i], beam[i].clone().add(V(s * dx, dy, dz))], 0.022, 'paint#a89070');
      }
    },
  });
}

function horse(b, rnd, { coat = '#6a3a1e', mane = '#1e140e', x = 0, z = 0, ry = 0, y = 0, graze = false, extra } = {}) {
  beast(b, {
    len: 1.75, r: 0.37, leg: 0.88, coat: `fabric${coat}`, neck: 0.78, lift: 0.82, head: 0.155, snout: 0.38, muzzle: 'paint#3a2a22', ears: 0.09, tail: 0, graze, x, z, ry, y,
    extra(b2, f) {
      for (let i = 0; i < 46; i++) {
        const t = rnd(), p = f.from.clone().lerp(f.to, t).add(V(0, 0.2 - t * 0.09, -0.06));
        b2.blade(p, p.clone().add(V(0, 0.02, 0.1)), p.clone().add(V((rnd() - 0.5) * 0.3, -0.17 - rnd() * 0.12, -0.05)), `fabric${mane}`);
      }
      for (let i = 0; i < 40; i++) {
        const p = V((rnd() - 0.5) * 0.08, f.by + 0.18, -0.84);
        b2.blade(p, p.clone().add(V(0.04, -0.02, 0)), V((rnd() - 0.5) * 0.3, f.by - 0.75 - rnd() * 0.2, -1.05 - rnd() * 0.2), `fabric${mane}`);
      }
      extra?.(b2, f);
    },
  });
}

// mute swan sitting on the water (waterline at y = 0)
function swan(b, { x = 0, z = 0, ry = 0 } = {}) {
  b.at(x, 0, z, ry, () => {
    const white = 'fabric#f4f2ec';
    blob(b, 0, 0.1, 0, 0.21, 0.17, 0.42, white);
    blob(b, 0, 0.2, -0.22, 0.17, 0.13, 0.27, white, { small: true });
    for (const s of [-1, 1]) b.blade(V(s * 0.16, 0.2, 0.08), V(s * 0.1, 0.34, -0.52), V(s * 0.19, 0.1, -0.3), white);
    const neck = [V(0, 0.16, 0.34), V(0, 0.34, 0.47), V(0, 0.55, 0.43), V(0, 0.68, 0.46)];
    for (let i = 0; i < neck.length - 1; i++) limb(b, neck[i], neck[i + 1], 0.06 - i * 0.012, 0.048 - i * 0.012, white, 7);
    blob(b, 0, 0.69, 0.5, 0.045, 0.045, 0.072, white, { small: true });
    limb(b, V(0, 0.685, 0.55), V(0, 0.66, 0.66), 0.026, 0.008, 'paint#e0651c', 5);
    blob(b, 0, 0.7, 0.55, 0.02, 0.02, 0.02, 'paint#111111', { small: true });
  });
}
function duck(b, { x = 0, z = 0, ry = 0, drake = true } = {}) {
  b.at(x, 0, z, ry, () => {
    blob(b, 0, 0.05, 0, 0.1, 0.085, 0.2, drake ? 'fabric#9a948a' : 'fabric#7a5c3c', { small: true });
    blob(b, 0, 0.17, 0.15, 0.055, 0.06, 0.07, drake ? 'fabric#1f5a3a' : 'fabric#6a4c30', { small: true });
    limb(b, V(0, 0.16, 0.2), V(0, 0.15, 0.27), 0.022, 0.01, 'paint#e0a020', 4);
  });
}
