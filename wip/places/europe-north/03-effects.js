
/* ================================ street furniture, boats ================================ */
// lamp posts: 'london' black post with a square lantern, 'dutch' short lantern, 'ornate' twin globes, 'alpine' simple
function lamp(b, kind = 'london') {
  if (kind === 'ornate') {
    const iron = 'metal#2b3330';
    b.cyl(0, -0.2, 0, 0.16, 0.14, 0.9, iron, { seg: 8 }).cyl(0, 0.7, 0, 0.09, 0.06, 3.9, iron, { seg: 8 });
    for (const s of [-1, 1]) {
      limb(b, V(0, 3.9, 0), V(s * 0.6, 4.25, 0), 0.03, 0.025, iron, 5);
      blob(b, s * 0.62, 4.45, 0, 0.17, 0.2, 0.17, { l: 'glass', c: '#ffe9bf', glow: 2.4 });
      b.pyramid(s * 0.62, 4.62, 0, 0.24, 0.24, 0.18, iron);
    }
    blob(b, 0, 4.85, 0, 0.19, 0.24, 0.19, { l: 'glass', c: '#ffe9bf', glow: 2.4 });
    b.pyramid(0, 5.04, 0, 0.3, 0.3, 0.3, iron);
    return;
  }
  const iron = kind === 'dutch' ? 'metal#1f3a2a' : 'metal#141618', top = kind === 'dutch' ? 3.1 : 3.7;
  b.cyl(0, -0.2, 0, 0.13, 0.11, 0.7, iron, { seg: 8 }).cyl(0, 0.5, 0, 0.07, 0.05, top - 0.5, iron, { seg: 8 });
  b.box(-0.3, top - 0.34, -0.025, 0.3, top - 0.3, 0.025, iron);
  // tapering glazed lantern
  b.lathe(0, top, 0, [[0.11, 0], [0.19, 0.4]], { l: 'glass', c: '#ffe4ae', glow: 2.6 }, { seg: 4, flat: true });
  for (let i = 0; i < 4; i++) {
    const a = (i * PI) / 2;
    b.beam(V(Math.sin(a) * 0.11, top, Math.cos(a) * 0.11), V(Math.sin(a) * 0.19, top + 0.4, Math.cos(a) * 0.19), 0.02, iron);
  }
  b.lathe(0, top + 0.4, 0, [[0.24, 0], [0.1, 0.14], [0.02, 0.2]], iron, { seg: 4, flat: true });
  b.cyl(0, top + 0.58, 0, 0.025, 0.01, 0.16, iron, { seg: 5 });
}

// open wooden rowing boat along x
function rowboat(b, { hull = 'wood#7a4a2a', rim = 'paint#f0ead8', len = 4, beam = 1.35, x = 0, y = 0, z = 0, ry = 0 } = {}) {
  b.at(x, y, z, ry, () => {
    b.hull(0, -0.18, 0, len, beam, 0.6, hull, { sheer: 0.32, rim, deck: 'wood#9a7a54', stern: 0.55, seg: 10 });
    for (const px of [-0.8, 0.3]) b.box(px, 0.28, -beam * 0.4, px + 0.22, 0.33, beam * 0.4, 'wood#b0906a');
    for (const s of [-1, 1]) {
      b.beam(V(0.1, 0.45, s * beam * 0.48), V(-1.3, 0.12, s * (beam * 0.5 + 0.55)), 0.05, 'wood#b0906a');
      b.box(-1.55, 0.06, s * (beam * 0.5 + 0.55) - 0.09, -1.2, 0.11, s * (beam * 0.5 + 0.55) + 0.09, 'wood#b0906a');
    }
  });
}

/* ================================ moving effects ================================ */
function spriteTexture(soft = true) {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 2, 32, 32, 31);
  r.addColorStop(0, 'rgba(255,255,255,0.95)'); r.addColorStop(soft ? 0.35 : 0.7, 'rgba(255,255,255,0.55)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function streakTexture() {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 256;
  const g = c.getContext('2d');
  g.clearRect(0, 0, 64, 256);
  g.fillStyle = 'rgba(225,238,248,0.35)'; g.fillRect(10, 0, 44, 256);
  for (let i = 0; i < 340; i++) {
    const x = 4 + Math.pow(hash(i), 1) * 56, edge = 1 - Math.abs(x - 32) / 32;
    g.fillStyle = `rgba(255,255,255,${(0.18 + hash(i + 3) * 0.55) * edge})`;
    const y = hash(i + 7) * 256, h = 8 + hash(i + 9) * 46;
    g.fillRect(x, y, 1 + hash(i + 11) * 3, h);
    g.fillRect(x, y - 256, 1 + hash(i + 11) * 3, h);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.ClampToEdgeWrapping; t.wrapT = THREE.RepeatWrapping;
  return t;
}

// shared per place: falling water material, mist and smoke sprites
function effects(kit) {
  let fall = null, mist = null, smoke = null;
  const fx = {
    // a veil of falling water along points [[s, d, y], ...] from the lip down; width at lip and foot
    waterfall(f, path, { w0 = 2, w1 = 5, spray = true } = {}) {
      fall ||= kit.own(new THREE.MeshStandardMaterial({ map: kit.own(streakTexture()), transparent: true, opacity: 0.92, depthWrite: false, side: THREE.DoubleSide, emissive: '#8fa6b8', emissiveIntensity: 0.12, roughness: 0.6 }));
      const pts = path.map(([s, d, y]) => f.pos(s, d, y));
      const curve = new THREE.CatmullRomCurve3(pts), n = Math.max(12, path.length * 6), pos = [], uv = [], idx = [];
      let total = 0, prev = curve.getPoint(0);
      for (let i = 0; i <= n; i++) {
        const t = i / n, p = curve.getPoint(t), w = lerp(w0, w1, Math.pow(t, 0.8));
        total += p.distanceTo(prev); prev = p;
        const tan = curve.getTangent(t);
        let side = V(-tan.z, 0, tan.x);
        if (side.lengthSq() < 0.02) side = V(0, 0, 1);
        side.normalize().multiplyScalar(w / 2);
        pos.push(p.x - side.x, p.y, p.z - side.z, p.x + side.x, p.y, p.z + side.z);
        uv.push(0, -total / 14, 1, -total / 14);
        if (i < n) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
      }
      const g = f.own(new THREE.BufferGeometry());
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      g.setIndex(idx);
      g.computeVertexNormals();
      const mesh = new THREE.Mesh(g, fall);
      mesh.renderOrder = 2;
      f.group.add(mesh);
      if (spray) {
        const [s, d, y] = path[path.length - 1];
        fx.puffs(f, s, d, y + 1, { n: 9, rise: 3, size: w1 * 1.6, speed: 0.25, spread: w1 * 0.7, opacity: 0.32 });
      }
      return mesh;
    },
    update(t) { if (fall) fall.map.offset.y = (t * 0.85) % 1; },
    // drifting puffs: chimney smoke, steam from an engine, spray at the foot of a fall
    puffs(f, s, d, y, { n = 8, rise = 5, size = 2, speed = 0.18, spread = 0.6, drift = 0, opacity = 0.4, colour = '#eef2f6', follow } = {}) {
      mist ||= kit.own(spriteTexture());
      const mat = f.own(new THREE.SpriteMaterial({ map: mist, color: colour, transparent: true, depthWrite: false, opacity }));
      const list = Array.from({ length: n }, (_, i) => {
        const sp = new THREE.Sprite(mat);
        sp.userData = { phase: i / n, x: (f.rnd() - 0.5) * spread, z: (f.rnd() - 0.5) * spread };
        f.group.add(sp);
        return sp;
      });
      const base = f.pos(s, d, y);
      const update = (t, from) => {
        const c = from || base;
        for (const sp of list) {
          const u = (sp.userData.phase + t * speed) % 1;
          sp.position.set(c.x + sp.userData.x * (1 + u) + drift * u, c.y + u * rise, c.z + sp.userData.z * (1 + u));
          sp.scale.setScalar(size * (0.35 + u * 0.9) * Math.min(1, (1 - u) * 3));
        }
      };
      update(0);
      return update;
    },
    // night glow sprites (sodium or warm lamps), only visible after dark
    glows(f, points, { colour = '#ffb45a', size = 1.6 } = {}) {
      smoke ||= kit.own(spriteTexture(true));
      const mat = f.own(new THREE.SpriteMaterial({ map: smoke, color: colour, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));
      for (const [s, d, y] of points) {
        const sp = new THREE.Sprite(mat);
        sp.position.copy(f.pos(s, d, y));
        sp.scale.setScalar(size);
        f.group.add(sp);
      }
      return (night) => { mat.opacity = Math.max(0, night - 0.25) * 0.75; };
    },
  };
  return fx;
}

// ripple strip of water following the road between two lateral offsets (canals, streams)
function channel(f, s0, s1, d0, d1, y, material) {
  const pos = [], idx = [], n = Math.max(2, Math.ceil((s1 - s0) / 4));
  for (let i = 0; i <= n; i++) {
    const s = s0 + ((s1 - s0) * i) / n, a = f.pos(s, d0, y), b = f.pos(s, d1, y);
    pos.push(a.x, a.y, a.z, b.x, b.y, b.z);
    if (i < n) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
  }
  const g = f.own(new THREE.BufferGeometry());
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, material);
  m.receiveShadow = true;
  f.group.add(m);
  return m;
}

// make parts from a table { name: builder | [builder, farBuilder] | {fn, detail, shadow} }
async function makeParts(kit, parts, table) {
  for (const [name, def] of Object.entries(table)) {
    if (typeof def === 'function') parts[name] = kit.make(def);
    else if (Array.isArray(def)) parts[name] = kit.makeLod(def[0], def[1]);
    else {
      const [geometry, material] = kit.make(def.fn);
      parts[name] = { geometry, material, detail: def.detail, castShadow: def.shadow };
      if (def.far) [parts[name].lod] = kit.make(def.far);
    }
    await kit.breathe();
  }
  return parts;
}
// a mesh of one of this place's parts, for things that move
const meshOf = (part) => {
  const p = Array.isArray(part) ? { geometry: part[0], material: part[1] } : part;
  const m = new THREE.Mesh(p.geometry, p.material);
  m.castShadow = m.receiveShadow = true;
  return m;
};
