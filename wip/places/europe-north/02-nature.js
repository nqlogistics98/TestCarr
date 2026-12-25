
/* ================================ plants ================================ */
// scatter small leaf triangles through an ellipsoid
function leafCloud(b, rnd, cx, cy, cz, rx, ry, rz, n, mats, size) {
  for (let i = 0; i < n; i++) {
    const a = rnd() * TAU, u = rnd() * 2 - 1, q = Math.sqrt(1 - u * u), k = 0.55 + 0.45 * Math.cbrt(rnd());
    const p = V(cx + Math.cos(a) * q * rx * k, cy + u * ry * k, cz + Math.sin(a) * q * rz * k);
    const d1 = V(rnd() - 0.5, rnd() - 0.6, rnd() - 0.5).normalize().multiplyScalar(size);
    const d2 = V(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize().multiplyScalar(size * 0.6);
    b.blade(p.clone().sub(d2), p.clone().add(d2), p.clone().add(d1), mats[(rnd() * mats.length) | 0]);
  }
}

// silver birch: white bark with dark scars, slender upswept branches, small hanging leaves or bare twigs
function birch(b, rnd, { h = 9, bare = false, snow = false, far = false, leaves = ['leaf#7fae3a', 'leaf#97bd48', 'leaf#6a9a30'] } = {}) {
  const lean = (rnd() - 0.5) * 0.7;
  const trunk = (t) => V(lean * t * t, h * t, lean * 0.4 * t);
  for (let i = 0; i < 4; i++) limb(b, trunk(i / 4).add(V(0, i ? 0 : -0.3, 0)), trunk((i + 1) / 4), 0.14 * (1 - i * 0.21), 0.14 * (1 - (i + 1) * 0.21) + 0.012, 'paint#e6e2d8', far ? 4 : 7);
  if (!far) {
    for (let i = 0; i < 16; i++) {
      const t = 0.03 + rnd() * 0.62, p = trunk(t), a = rnd() * TAU, r = 0.14 * (1 - t * 0.8) + 0.008;
      const u = V(Math.cos(a), 0, Math.sin(a)), s = V(-u.z, 0, u.x), c = p.clone().addScaledVector(u, r);
      b.blade(c.clone().addScaledVector(s, -0.07), c.clone().addScaledVector(s, 0.07), c.clone().add(V(0, 0.03 + rnd() * 0.04, 0)), 'paint#2a2622');
    }
  }
  const branches = far ? 6 : 13;
  for (let i = 0; i < branches; i++) {
    const t = 0.38 + (i / branches) * 0.6, a = i * 2.4 + rnd(), from = trunk(t);
    const reach = h * (0.19 - Math.abs(t - 0.62) * 0.17) + rnd() * 0.3;
    const to = from.clone().add(V(Math.cos(a) * reach, h * 0.1 + rnd() * 0.3, Math.sin(a) * reach));
    limb(b, from, to, 0.04 * (1.2 - t), 0.008, bare ? 'wood#4a3c34' : 'paint#b9b3a6', 3);
    if (bare) {
      if (!far) for (let k = 0; k < 7; k++) {
        const p = from.clone().lerp(to, 0.3 + rnd() * 0.7), e = p.clone().add(V((rnd() - 0.5) * 0.9, rnd() * 0.45 - 0.25, (rnd() - 0.5) * 0.9));
        b.blade(p, p.clone().add(V(0.018, 0, 0.012)), e, 'wood#3c302a');
        if (snow && k < 3) b.blade(p.clone().add(V(0, 0.03, 0)), e.clone().lerp(p, 0.5).add(V(0.05, 0.05, 0)), e.clone().lerp(p, 0.4).add(V(-0.05, 0.03, 0.03)), 'fabric#f0f4fa');
      }
    } else {
      leafCloud(b, rnd, to.x, to.y - 0.1, to.z, reach * 0.55, h * 0.085, reach * 0.55, far ? 9 : 46, leaves, far ? 0.3 : 0.14);
      if (!far) leafCloud(b, rnd, from.x * 0.5 + to.x * 0.5, to.y - 0.5, from.z * 0.5 + to.z * 0.5, reach * 0.4, h * 0.07, reach * 0.4, 20, leaves, 0.13);
    }
  }
  if (!bare) leafCloud(b, rnd, lean, h * 0.95, lean * 0.4, h * 0.09, h * 0.11, h * 0.09, far ? 8 : 60, leaves, far ? 0.3 : 0.14);
}

// Norway spruce or Siberian fir in deep snow: drooping tiers with snow lying on them
function snowSpruce(b, rnd, { h = 8, far = false, snow = 1 } = {}) {
  limb(b, V(0, -0.3, 0), V(0, h * 0.94, 0), h * 0.022, 0.02, 'wood#4a382a', far ? 4 : 6);
  const tiers = far ? 5 : 10;
  for (let t = 0; t < tiers; t++) {
    const u = t / tiers, y = h * (0.14 + u * 0.82), r = h * 0.21 * (1 - u * 0.85) + 0.15, arms = far ? 6 : 11;
    for (let i = 0; i < arms; i++) {
      const a = (i / arms) * TAU + t * 1.3 + rnd() * 0.4, len = r * (0.8 + rnd() * 0.4);
      const d = V(Math.cos(a), 0, Math.sin(a)), s = V(-d.z, 0, d.x);
      const root = V(0, y + h * 0.07, 0), tip = d.clone().multiplyScalar(len).setY(y - len * 0.22);
      const mid = d.clone().multiplyScalar(len * 0.55).setY(y + 0.02);
      const l = mid.clone().addScaledVector(s, len * 0.33), rr = mid.clone().addScaledVector(s, -len * 0.33);
      const green = rnd() < 0.5 ? 'leaf#2c4630' : 'leaf#385536';
      b.blade(root, l, tip, green);
      b.blade(root, tip, rr, green);
      if (snow && !far) {
        const up = V(0, 0.07, 0);
        b.blade(root.clone().add(up), mid.clone().addScaledVector(s, len * 0.2 * snow).add(up), tip.clone().lerp(root, 0.12).add(up), 'fabric#e8eef8');
        b.blade(root.clone().add(up), tip.clone().lerp(root, 0.12).add(up), mid.clone().addScaledVector(s, -len * 0.2 * snow).add(up), 'fabric#dfe6f2');
      } else if (snow) b.blade(root.clone().add(V(0, 0.1, 0)), l.clone().add(V(0, 0.08, 0)), rr.clone().add(V(0, 0.08, 0)), 'fabric#e8eef8');
    }
  }
  b.pyramid(0, h * 0.9, 0, 0.3, 0.3, h * 0.1, snow ? 'fabric#e8eef8' : 'leaf#2c4630');
}

// pollard willow (knotwilg): a stout knobbed trunk with a broom of thin upright shoots
function pollard(b, rnd) {
  limb(b, V(0, -0.2, 0), V(0.05, 1.9, 0), 0.3, 0.24, 'bark#8a7a5c', 8);
  blob(b, 0.05, 1.95, 0, 0.36, 0.28, 0.36, 'bark#7a6a50');
  for (let i = 0; i < 64; i++) {
    const a = rnd() * TAU, lean = rnd() * 0.85;
    const from = V(0.05 + Math.cos(a) * 0.26 * rnd(), 2.0, Math.sin(a) * 0.26 * rnd());
    const to = from.clone().add(V(Math.cos(a) * lean * 1.4, 1.2 + rnd() * 1.3, Math.sin(a) * lean * 1.4));
    b.blade(from, from.clone().add(V(0.035, 0, 0.02)), to, 'bark#9a8a4a');
    for (let k = 0; k < 7; k++) {
      const p = from.clone().lerp(to, 0.25 + rnd() * 0.75), e = p.clone().add(V((rnd() - 0.5) * 0.3, 0.05 + rnd() * 0.16, (rnd() - 0.5) * 0.3));
      b.blade(p, p.clone().add(V(0.05, -0.02, 0.01)), e, rnd() < 0.5 ? 'leaf#8aa84a' : 'leaf#a9c06a');
    }
  }
}

// a clump of flowering heather
function heather(b, rnd, { colours = ['#9a5590', '#b06aa4', '#7f4a80'] } = {}) {
  for (let i = 0; i < 60; i++) {
    const a = rnd() * TAU, r = Math.sqrt(rnd()) * 0.5;
    const p = V(Math.cos(a) * r, 0, Math.sin(a) * r), h = 0.16 + rnd() * 0.22 * (1 - r);
    const tip = p.clone().add(V((rnd() - 0.5) * 0.14, h, (rnd() - 0.5) * 0.14));
    b.blade(p.clone().add(V(-0.025, 0, 0)), p.clone().add(V(0.025, 0, 0)), tip, rnd() < 0.5 ? 'leaf#5a5a30' : 'leaf#6e6a36');
    if (rnd() < 0.75) {
      const c = `fabric${at(rnd, colours)}`, q = tip.clone().add(V(0, -0.02, 0));
      b.tri(q.clone().add(V(-0.045, -0.04, 0)), q.clone().add(V(0.045, -0.04, 0.01)), q.clone().add(V(0, 0.07, 0)), c);
      b.tri(q.clone().add(V(0, -0.04, -0.045)), q.clone().add(V(0.01, -0.04, 0.045)), q.clone().add(V(0, 0.07, 0)), c);
    }
  }
}

// a tight clump of tulips; the flower cups take the instance colour
function tulips(b, rnd, { n = 12, spread = 0.55, colour, far = false } = {}) {
  const cup = colour ? `fabric${colour}` : { l: 'fabric', c: '#ffffff', tint: true, glow: 0.04 };
  for (let i = 0; i < (far ? 5 : n); i++) {
    const x = (rnd() - 0.5) * spread * 2, z = (rnd() - 0.5) * spread * 2, h = 0.3 + rnd() * 0.1;
    if (!far) {
      b.blade(V(x - 0.012, 0, z), V(x + 0.012, 0, z), V(x, h, z), 'leaf#5d8a34');
      const a = rnd() * TAU;
      b.blade(V(x, 0.02, z), V(x + Math.cos(a) * 0.05, 0.13, z + Math.sin(a) * 0.05), V(x + Math.cos(a) * 0.14, 0.24, z + Math.sin(a) * 0.14), 'leaf#6fa03c');
    } else b.blade(V(x - 0.1, 0, z), V(x + 0.1, 0, z), V(x, h, z), 'leaf#6a9a38');
    const s = far ? 0.11 : 0.052, t = far ? 0.12 : 0.085;
    b.blade(V(x - s, h, z), V(x + s, h, z), V(x, h - 0.03, z + s * 0.4), cup);
    b.tri(V(x - s, h, z), V(x + s, h, z), V(x + s * 0.55, h + t, z), cup);
    b.tri(V(x - s, h, z), V(x + s * 0.55, h + t, z), V(x - s * 0.55, h + t * 1.05, z), cup);
    b.tri(V(x + s, h, z), V(x - s, h, z), V(x - s * 0.55, h + t, z), cup);
    b.tri(V(x + s, h, z), V(x - s * 0.55, h + t, z), V(x + s * 0.55, h + t * 1.05, z), cup);
    if (!far) { b.tri(V(x, h, z - s), V(x, h, z + s), V(x, h + t, z + s * 0.5), cup); b.tri(V(x, h, z + s), V(x, h, z - s), V(x, h + t, z - s * 0.5), cup); }
  }
}

// reeds and cattails at a water's edge
function reeds(b, rnd) {
  for (let i = 0; i < 40; i++) {
    const x = (rnd() - 0.5) * 1.1, z = (rnd() - 0.5) * 1.1, h = 0.7 + rnd() * 0.9;
    const tip = V(x + (rnd() - 0.5) * 0.35, h, z + (rnd() - 0.5) * 0.35);
    b.blade(V(x - 0.02, -0.1, z), V(x + 0.02, -0.1, z), tip, rnd() < 0.5 ? 'leaf#8a9a48' : 'leaf#a8a65a');
    if (rnd() < 0.14) limb(b, tip.clone().add(V(0, -0.2, 0)), tip.clone().add(V(0, -0.02, 0)), 0.028, 0.025, 'fabric#5a3a20', 5);
  }
}

// low tuft of meadow flowers
function flowerTuft(b, rnd, { colours = ['#f4f2e6', '#f2d23a', '#8a7ad8', '#e86a9a'] } = {}) {
  for (let i = 0; i < 22; i++) {
    const x = (rnd() - 0.5) * 0.9, z = (rnd() - 0.5) * 0.9, h = 0.1 + rnd() * 0.26;
    b.blade(V(x - 0.02, 0, z), V(x + 0.02, 0, z), V(x + (rnd() - 0.5) * 0.08, h, z), 'leaf#6f9436');
    if (i % 2) continue;
    const c = `paint${at(rnd, colours)}`, s = 0.035;
    b.tri(V(x - s, h, z), V(x + s, h, z), V(x, h + 0.01, z + s), c);
    b.tri(V(x + s, h, z), V(x - s, h, z), V(x, h + 0.01, z - s), c);
    b.blade(V(x - s, h - 0.01, z), V(x, h + s, z), V(x + s, h - 0.01, z), c);
  }
}

// a rounded leafy shrub or small garden tree
function shrub(b, rnd, { r = 0.8, h = 1.4, mats = ['leaf#3f6a2a', 'leaf#4f7e30', 'leaf#356024'], n = 220, size = 0.14, blooms, far = false } = {}) {
  blob(b, 0, h * 0.5, 0, r * 0.72, h * 0.42, r * 0.72, mats[0], { small: true });
  if (far) { leafCloud(b, rnd, 0, h * 0.55, 0, r, h * 0.5, r, 24, mats, size * 2.2); return; }
  leafCloud(b, rnd, 0, h * 0.55, 0, r, h * 0.5, r, n, mats, size);
  if (blooms) leafCloud(b, rnd, 0, h * 0.62, 0, r * 1.04, h * 0.48, r * 1.04, Math.round(n / 4), blooms, size * 0.6);
}

// a broad old tree with a real trunk: London plane, village linden, oak
function tree(b, rnd, { h = 11, crown = 4.2, trunk = 'bark#b2ac96', leaves = ['leaf#56802c', 'leaf#6b9634', 'leaf#86a83c'], patches, far = false } = {}) {
  const fork = h * 0.36;
  limb(b, V(0, -0.3, 0), V(0.1, fork, 0), h * 0.032, h * 0.022, trunk, far ? 5 : 9);
  if (patches && !far) for (let i = 0; i < 18; i++) {
    const t = rnd() * 0.95, a = rnd() * TAU, r = lerp(h * 0.032, h * 0.022, t) + 0.006;
    const u = V(Math.cos(a), 0, Math.sin(a)), s = V(-u.z, 0, u.x), c = V(0.1 * t, fork * t, 0).addScaledVector(u, r);
    b.blade(c.clone().addScaledVector(s, -0.09), c.clone().addScaledVector(s, 0.09), c.clone().add(V(0, 0.12 + rnd() * 0.2, 0)), `paint${at(rnd, patches)}`);
  }
  const clumps = far ? 5 : 9;
  for (let i = 0; i < clumps; i++) {
    const a = i * 2.4 + rnd(), rr = i ? crown * (0.45 + rnd() * 0.35) : 0, y = h * 0.62 + (i ? rnd() * h * 0.22 - h * 0.05 : h * 0.24);
    const c = V(Math.cos(a) * rr, y, Math.sin(a) * rr);
    limb(b, V(0.1, fork * 0.92, 0), c, h * 0.012, 0.03, trunk, 4);
    blob(b, c.x, c.y, c.z, crown * 0.3, crown * 0.24, crown * 0.3, leaves[0], { small: true });
    leafCloud(b, rnd, c.x, c.y, c.z, crown * 0.52, crown * 0.4, crown * 0.52, far ? 16 : 85, leaves, far ? 0.75 : 0.3);
  }
}
