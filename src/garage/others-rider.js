// Riders and drivers: Rocketbox avatars (MIT, see others-riders-data.js) posed with two-bone IK
// so hands meet the grips, feet the pegs or pedals, and the body leans as the vehicle does.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RIDERS } from './others-riders-data.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const Q = () => new THREE.Quaternion();
const X = V(1, 0, 0), Y = V(0, 1, 0), Z = V(0, 0, 1);

const bytes = (text) => {
  const s = atob(text), a = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i);
  return a;
};

const decoded = new Map();
function decode(id) {
  if (decoded.has(id)) return decoded.get(id);
  const src = RIDERS[id];
  const parts = {};
  for (const [kind, [n, m, text]] of Object.entries(src.parts)) {
    const raw = bytes(text), buf = raw.buffer;
    const pos = Float32Array.from(new Int16Array(buf, 0, n * 3), (v) => v / 16000);
    const uv = Float32Array.from(new Uint16Array(buf, n * 6, n * 2), (v) => v / 32768);
    let o = n * 10;
    const nor = new Int8Array(buf, o, n * 3); o += n * 3;
    const si = new Uint8Array(buf, o, n * 4); o += n * 4;
    const sw = new Uint8Array(buf, o, n * 4); o += n * 4 + ((n * 11) % 2);
    parts[kind] = { n, pos, uv, nor, si, sw, index: new Uint16Array(buf, o, m) };
  }
  const bones = src.bones.map(([name, parent, px, py, pz, qx, qy, qz, qw]) => ({
    name, parent, p: V(px, py, pz), q: Q().set(qx, qy, qz, qw).normalize(),
  }));
  const out = { src, parts, bones, id: Object.fromEntries(bones.map((b, i) => [b.name, i])) };
  decoded.set(id, out);
  return out;
}

const textures = new Map();
function texture(url) {
  let t = textures.get(url);
  if (!t) {
    t = new THREE.TextureLoader().load(url);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    textures.set(url, t);
  }
  return t;
}

/* ---------- helmets and hats (built in head space: x right, y up, -z forward) ---------- */
// ellipsoid shell; keep(az, el) says whether a patch belongs to this piece
function shell(rx, ry, rz, keep, { nu = 44, nv = 30, chin = 0, offset = 0 } = {}) {
  const pos = [], idx = [];
  const point = (az, el) => {
    const ce = Math.cos(el);
    let x = Math.sin(az) * ce, y = Math.sin(el), z = -Math.cos(az) * ce;
    let k = 1;
    // chin bar of a full-face lid sticks out low at the front
    if (chin && y < -0.25) k += chin * Math.max(0, -z) * Math.min(1, (-y - 0.25) * 2.2);
    // the crown is a touch longer towards the back
    if (z > 0) k += 0.05 * z * (1 - Math.abs(y));
    return [x * (rx + offset), y * (ry + offset), z * (rz + offset) * k];
  };
  const grid = [];
  for (let j = 0; j <= nv; j++) {
    const el = -Math.PI / 2 + (j / nv) * Math.PI;
    grid.push([]);
    for (let i = 0; i <= nu; i++) {
      const az = -Math.PI + (i / nu) * Math.PI * 2;
      grid[j].push(pos.length / 3);
      pos.push(...point(az, el));
    }
  }
  for (let j = 0; j < nv; j++) {
    const el = -Math.PI / 2 + ((j + 0.5) / nv) * Math.PI;
    for (let i = 0; i < nu; i++) {
      const az = -Math.PI + ((i + 0.5) / nu) * Math.PI * 2;
      if (!keep(az, el)) continue;
      const a = grid[j][i], b = grid[j][i + 1], c = grid[j + 1][i], d = grid[j + 1][i + 1];
      idx.push(a, c, b, b, c, d);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// thin rubber bead running along a boundary given as (az, el) points
function bead(rx, ry, rz, points, radius, chin = 0) {
  const pts = points.map(([az, el]) => {
    const ce = Math.cos(el);
    const y = Math.sin(el), z = -Math.cos(az) * ce;
    let k = 1;
    if (chin && y < -0.25) k += chin * Math.max(0, -z) * Math.min(1, (-y - 0.25) * 2.2);
    if (z > 0) k += 0.05 * z * (1 - Math.abs(y));
    return V(Math.sin(az) * ce * rx, y * ry, z * rz * k);
  });
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false), pts.length * 2, radius, 5, false);
}

const DEG = Math.PI / 180;
const line = (a0, e0, a1, e1, n = 16) => Array.from({ length: n + 1 }, (_, i) => [
  (a0 + ((a1 - a0) * i) / n) * DEG, (e0 + ((e1 - e0) * i) / n) * DEG]);

function paintMat(color, extra) {
  return new THREE.MeshPhysicalMaterial({ color, roughness: 0.28, metalness: 0.15, clearcoat: 1, clearcoatRoughness: 0.04, side: THREE.DoubleSide, ...extra });
}
const rubber = new THREE.MeshStandardMaterial({ color: '#0d0d0f', roughness: 0.75, side: THREE.DoubleSide });
const visor = new THREE.MeshStandardMaterial({ color: '#0a0d12', roughness: 0.03, metalness: 0.9, side: THREE.DoubleSide });
const clearVisor = new THREE.MeshStandardMaterial({ color: '#8fa0b0', roughness: 0.02, metalness: 0.6, transparent: true, opacity: 0.28, depthWrite: false, side: THREE.DoubleSide });
const straw = new THREE.MeshStandardMaterial({ color: '#cdb377', roughness: 0.85, side: THREE.DoubleSide });

// Each helmet returns meshes in head space plus the inner ellipsoid used to tuck hair under it.
const HATS = {
  full(color) {
    const rx = 0.136, ry = 0.146, rz = 0.152;
    const low = (a) => -17 + 13 * (Math.abs(a) / 82) ** 3, high = (a) => 22 - 9 * (Math.abs(a) / 82) ** 4;
    const open = (az, el) => Math.abs(az) < 82 * DEG && el > low(az / DEG) * DEG && el < high(az / DEG) * DEG;
    const paint = shell(rx, ry, rz, (az, el) => !open(az, el) && el > -58 * DEG && !(Math.abs(az) > 100 * DEG && el < -44 * DEG), { chin: 0.16 });
    const glass = shell(rx, ry, rz, open, { offset: -0.004, chin: 0.16 });
    const trim = [
      bead(rx, ry, rz, [...Array.from({ length: 33 }, (_, i) => -82 + (i * 164) / 32).map((a) => [a * DEG, high(a) * DEG]), ...Array.from({ length: 33 }, (_, i) => 82 - (i * 164) / 32).map((a) => [a * DEG, low(a) * DEG]), [-82 * DEG, high(-82) * DEG]], 0.006, 0.16),
      bead(rx, ry, rz, line(-180, -44, 180, -44, 48), 0.009, 0.16),
    ];
    const vents = [-22, 0, 22].map((a) => bead(rx * 1.02, ry * 1.02, rz * 1.02, line(a, -33, a + 12, -36, 4), 0.005, 0.16));
    return {
      meshes: [[paint, paintMat(color)], [glass, visor], ...[...trim, ...vents].map((g) => [g, rubber])],
      inner: [rx - 0.01, ry - 0.008, rz - 0.01], rim: -50 * DEG,
    };
  },
  jet(color) {
    // open face: covers crown, back and ears; a short tinted peak visor
    const rx = 0.133, ry = 0.14, rz = 0.148;
    const front = (az, el) => Math.abs(az) < 62 * DEG && el < 17 * DEG;
    const paint = shell(rx, ry, rz, (az, el) => !front(az, el) && el > -36 * DEG);
    const trim = bead(rx, ry, rz, [...line(-180, -36, -62, -36, 24), ...line(-62, -36, -62, 17, 8).slice(1), ...line(-62, 17, 62, 17, 24).slice(1), ...line(62, 17, 62, -36, 8).slice(1), ...line(62, -36, 180, -36, 24).slice(1)], 0.0065);
    const shield = shell(rx * 1.07, ry * 1.04, rz * 1.09, (az, el) => Math.abs(az) < 68 * DEG && el > -8 * DEG && el < 24 * DEG);
    const strap = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(-0.11, -0.06, -0.01), V(-0.07, -0.14, -0.05), V(0, -0.158, -0.062), V(0.07, -0.14, -0.05), V(0.11, -0.06, -0.01)]), 24, 0.006, 5, false);
    return { meshes: [[paint, paintMat(color)], [trim, rubber], [shield, clearVisor], [strap, rubber]], inner: [rx - 0.01, ry - 0.008, rz - 0.01], rim: -30 * DEG };
  },
  half(color) {
    // the light half helmet worn all over South-East Asia
    const rx = 0.128, ry = 0.128, rz = 0.14;
    const paint = shell(rx, ry, rz, (az, el) => el > (Math.abs(az) < 80 * DEG ? 16 * DEG : -4 * DEG), { offset: 0.004 });
    const trim = bead(rx, ry, rz, [...line(-180, -4, -82, -4, 16), ...line(-80, 16, 80, 16, 24), ...line(82, -4, 180, -4, 16)], 0.006);
    const straps = [-1, 1].map((s) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(0.122 * s, -0.008, 0.02), V(0.1 * s, -0.09, -0.02), V(0.03 * s, -0.15, -0.062), V(0, -0.155, -0.064)]), 16, 0.0055, 5, false));
    return { meshes: [[paint, paintMat(color)], [trim, rubber], ...straps.map((g) => [g, rubber])], inner: [rx - 0.008, ry - 0.006, rz - 0.008], rim: 8 * DEG };
  },
  cycle(color) {
    // vented road-bike helmet: ridges with slots between them
    const rx = 0.118, ry = 0.122, rz = 0.158;
    const slot = (az, el) => {
      const e = el / DEG, a = az / DEG;
      if (e < 26 || e > 74) return false;
      const k = ((a + 180) % 45);
      return k > 14 && k < 31;
    };
    const paint = shell(rx, ry, rz, (az, el) => el > (Math.abs(az) < 90 * DEG ? 18 * DEG : 2 * DEG) && !slot(az, el), { nu: 64, nv: 36, offset: 0.012 });
    const under = shell(rx, ry, rz, (az, el) => el > (Math.abs(az) < 90 * DEG ? 18 * DEG : 2 * DEG), { offset: -0.004 });
    const trim = bead(rx, ry, rz, [...line(-180, 4, -92, 4, 16), ...line(-88, 19, 88, 19, 24), ...line(92, 4, 180, 4, 16)], 0.008);
    const straps = [-1, 1].map((s) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(0.112 * s, 0.01, 0.02), V(0.092 * s, -0.08, -0.02), V(0.03 * s, -0.148, -0.06), V(0, -0.153, -0.062)]), 16, 0.0045, 5, false));
    return { meshes: [[paint, paintMat(color, { clearcoat: 0.6 })], [under, rubber], [trim, rubber], ...straps.map((g) => [g, rubber])], inner: [rx - 0.006, ry - 0.004, rz - 0.01], rim: 14 * DEG };
  },
  pith(color) {
    // Vietnamese pith helmet (mũ cối) worn by many cyclo drivers
    const crown = shell(0.122, 0.128, 0.14, (az, el) => el > 8 * DEG, { offset: 0.008 });
    const brim = new THREE.LatheGeometry([new THREE.Vector2(0.125, 0.018), new THREE.Vector2(0.148, 0.004), new THREE.Vector2(0.168, -0.012), new THREE.Vector2(0.163, -0.016), new THREE.Vector2(0.124, 0.006)], 48);
    brim.scale(0.96, 1, 1.1);
    const band = bead(0.133, 0.139, 0.151, line(-180, 13, 180, 13, 48), 0.009);
    const knob = new THREE.SphereGeometry(0.012, 12, 8).translate(0, 0.138, 0);
    const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.9, side: THREE.DoubleSide });
    return { meshes: [[crown, mat], [brim, mat], [band, rubber], [knob, mat]], inner: [0.115, 0.122, 0.132], rim: 8 * DEG };
  },
  cap(color) {
    const crown = shell(0.108, 0.112, 0.124, (az, el) => el > (Math.abs(az) < 90 * DEG ? 24 * DEG : 6 * DEG), { offset: 0.004 });
    const peak = shell(0.12, 0.03, 0.2, (az, el) => Math.abs(az) < 36 * DEG && el > -10 * DEG && el < 40 * DEG).translate(0, 0.046, -0.004);
    const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.92, side: THREE.DoubleSide });
    return { meshes: [[crown, mat], [peak, mat]], inner: [0.1, 0.106, 0.117], rim: 20 * DEG };
  },
  nonla(color) {
    // Vietnamese conical leaf hat: a shallow cone with its stitched rings and a silk chin band
    const cone = new THREE.LatheGeometry([[0, 0.215], [0.05, 0.182], [0.12, 0.134], [0.19, 0.084], [0.222, 0.06], [0.217, 0.054], [0.188, 0.074], [0.11, 0.128], [0, 0.198]].map(([r, y]) => new THREE.Vector2(r, y)), 56);
    const leaf = new THREE.MeshStandardMaterial({ color: '#d9c38c', roughness: 0.72, side: THREE.DoubleSide });
    const stitch = new THREE.MeshStandardMaterial({ color: '#a88f58', roughness: 0.8 });
    const rings = [0.03, 0.055, 0.08, 0.105, 0.13, 0.155, 0.18, 0.205].map((r) => new THREE.TorusGeometry(r, 0.0016, 3, 56).rotateX(Math.PI / 2).translate(0, 0.2175 - r * 0.708, 0));
    const band = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(-0.13, 0.11, 0), V(-0.1, -0.02, -0.02), V(-0.05, -0.12, -0.05), V(0, -0.15, -0.062), V(0.05, -0.12, -0.05), V(0.1, -0.02, -0.02), V(0.13, 0.11, 0)]), 30, 0.0075, 4, false);
    return { meshes: [[cone, leaf], ...rings.map((g) => [g, stitch]), [band, new THREE.MeshStandardMaterial({ color, roughness: 0.45 })]], inner: [0.11, 0.115, 0.125], rim: 26 * DEG };
  },
  straw(color) {
    const hat = new THREE.LatheGeometry([[0, 0.155], [0.06, 0.13], [0.11, 0.095], [0.14, 0.05], [0.2, 0.038], [0.23, 0.028], [0.226, 0.022], [0.135, 0.036], [0.104, 0.085], [0, 0.14]].map(([r, y]) => new THREE.Vector2(r, y)), 48);
    const band = new THREE.CylinderGeometry(0.142, 0.144, 0.02, 48, 1, true).translate(0, 0.058, 0);
    return { meshes: [[hat, straw], [band, new THREE.MeshStandardMaterial({ color, roughness: 0.8, side: THREE.DoubleSide })]], inner: [0.11, 0.11, 0.12], rim: 24 * DEG };
  },
};

// centre of the skull relative to the head joint, in the bind pose
const SKULL = V(0, 0.082, -0.016);

const WHITE = new THREE.Color(1, 1, 1);
const BALACLAVA = new THREE.MeshStandardMaterial({ color: '#141416', roughness: 0.92 });

/**
 * id: key in RIDERS. opts.tint = { top, legs, shoes, hands } colour multipliers on the clothing.
 * opts.hat = [kind, colour]. Returns { root, pose(spec), head, hips, shoulders(out) }.
 */
export function makeRider(id, { tint = {}, hat = null, rough = 0.82, crop = false } = {}) {
  const data = decode(id);
  const { bones: B, id: bid } = data;
  const root = new THREE.Group();
  const bones = B.map((b) => { const o = new THREE.Bone(); o.name = b.name; return o; });
  // bind pose: locals derived from the stored world transforms
  B.forEach((b, i) => {
    const par = B[b.parent];
    if (par) {
      const inv = par.q.clone().invert();
      bones[i].position.subVectors(b.p, par.p).applyQuaternion(inv);
      bones[i].quaternion.copy(inv).multiply(b.q);
      bones[b.parent].add(bones[i]);
    } else {
      bones[i].position.copy(b.p);
      bones[i].quaternion.copy(b.q);
      root.add(bones[i]);
    }
  });
  const inverses = B.map((b) => new THREE.Matrix4().compose(b.p, b.q, V(1, 1, 1)).invert());
  const skeleton = new THREE.Skeleton(bones, inverses);

  const headBone = bid.Head;
  const skull = B[headBone].p.clone().add(SKULL);
  const helmet = hat ? HATS[hat[0]](hat[1]) : null;

  const tints = {
    top: new THREE.Color(tint.top ?? '#ffffff'), legs: new THREE.Color(tint.legs ?? '#ffffff'),
    shoes: new THREE.Color(tint.shoes ?? '#ffffff'), hands: new THREE.Color(tint.hands ?? '#ffffff'),
  };
  const zone = B.map((b) => (/Hand/.test(b.name) ? 'hands' : /Foot|Toe/.test(b.name) ? 'shoes'
    : /Thigh|Calf|Pelvis/.test(b.name) ? 'legs' : /Head|Neck/.test(b.name) ? null : 'top'));
  const hipY = B[bid.Pelvis].p.y;

  for (const [kind, part] of Object.entries(data.parts)) {
    const g = new THREE.BufferGeometry();
    const pos = part.pos.slice();
    const col = new Float32Array(part.n * 3);
    const c = new THREE.Color();
    for (let i = 0; i < part.n; i++) {
      // clothing colour from the joints a vertex follows
      let r = 0, gr = 0, b = 0, total = 0;
      for (let k = 0; k < 4; k++) {
        const w = part.sw[i * 4 + k];
        if (!w) continue;
        const j = part.si[i * 4 + k];
        let z = zone[j];
        if (z === 'legs' && B[j].name === 'Pelvis' && pos[i * 3 + 1] > hipY + 0.06) z = 'top';
        c.copy(z ? tints[z] : WHITE);
        r += c.r * w; gr += c.g * w; b += c.b * w; total += w;
      }
      col.set([r / total, gr / total, b / total], i * 3);
      // a short cut: draw tied-back hair in against the back of the skull
      if (crop && part.sw[i * 4] > 120 && part.si[i * 4] === headBone) {
        const dx = pos[i * 3] - skull.x, dy = pos[i * 3 + 1] - skull.y, dz = pos[i * 3 + 2] - skull.z;
        const d = Math.hypot(dx / 0.088, dy / 0.108, dz / 0.104);
        if (dz > 0.035 && d > 1) { pos[i * 3] = skull.x + dx / d; pos[i * 3 + 1] = skull.y + dy / d; pos[i * 3 + 2] = skull.z + dz / d; }
      }
      // tuck hair and scalp inside the helmet shell
      if (helmet && part.sw[i * 4] > 120 && part.si[i * 4] === headBone) {
        const dx = pos[i * 3] - skull.x, dy = pos[i * 3 + 1] - skull.y, dz = pos[i * 3 + 2] - skull.z;
        const [ix, iy, iz] = helmet.inner;
        const d = Math.hypot(dx / ix, dy / iy, dz / iz);
        const el = Math.atan2(dy, Math.hypot(dx, dz));
        if (d > 1 && el > helmet.rim) {
          pos[i * 3] = skull.x + dx / d; pos[i * 3 + 1] = skull.y + dy / d; pos[i * 3 + 2] = skull.z + dz / d;
        }
      }
    }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(part.nor, 3, true));
    g.setAttribute('uv', new THREE.BufferAttribute(part.uv, 2));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setAttribute('skinIndex', new THREE.BufferAttribute(part.si, 4));
    g.setAttribute('skinWeight', new THREE.BufferAttribute(part.sw, 4, true));
    g.setIndex(new THREE.BufferAttribute(part.index, 1));
    const url = data.src.tex[kind];
    let mat;
    if (!url) mat = BALACLAVA;
    else {
      mat = new THREE.MeshStandardMaterial({ map: texture(url), roughness: kind === 'body' ? rough : 0.78, metalness: 0, vertexColors: true });
      if (kind === 'hair') { mat.alphaTest = 0.45; mat.side = THREE.DoubleSide; }
    }
    const mesh = new THREE.SkinnedMesh(g, mat);
    mesh.bind(skeleton, new THREE.Matrix4());
    mesh.frustumCulled = false;
    mesh.castShadow = kind !== 'hair';
    mesh.receiveShadow = true;
    root.add(mesh);
  }

  if (helmet) {
    const holder = new THREE.Group();
    const inv = B[headBone].q.clone().invert();
    holder.position.copy(SKULL).applyQuaternion(inv);
    holder.quaternion.copy(inv);
    // one draw call per material
    const byMaterial = new Map();
    for (const [g, m] of helmet.meshes) byMaterial.set(m, [...(byMaterial.get(m) ?? []), g]);
    for (const [m, list] of byMaterial) {
      // shells without texture coordinates cannot merge with ones that have them; none are textured
      if (!list.every((g) => g.attributes.uv)) for (const g of list) g.deleteAttribute('uv');
      const mixed = list.some((g) => g.index) && list.some((g) => !g.index);
      const merged = list.length > 1 ? mergeGeometries(mixed ? list.map((g) => (g.index ? g.toNonIndexed() : g)) : list) : list[0];
      for (const g of merged ? [merged] : list) {
        const mesh = new THREE.Mesh(g, m);
        mesh.castShadow = m !== clearVisor;
        holder.add(mesh);
      }
    }
    bones[headBone].add(holder);
    root.userData.helmet = holder;
  }

  return { root, ...poser(data, bones) };
}

/* ---------- posing ---------- */
// rotation that maps frame (a0 main axis, a1 side hint) onto frame (b0, b1)
function frameDelta(a0, a1, b0, b1, out) {
  const basis = (x, hint) => {
    const u = x.clone().normalize();
    const w = u.clone().cross(hint).normalize();
    return new THREE.Matrix4().makeBasis(u, w.clone().cross(u), w);
  };
  return out.setFromRotationMatrix(basis(b0, b1).multiply(basis(a0, a1).invert()));
}

function poser(data, bones) {
  const { bones: B, id } = data;
  const pos = B.map((b) => b.p.clone());
  const delta = B.map(() => Q());
  const world = B.map((b) => b.q.clone());
  const tmp = Q(), a = V(), b = V(), c = V();
  const done = new Uint8Array(B.length);

  const childPos = (i, p = B[i].parent) => { // forward kinematics for one joint from its parent
    pos[i].subVectors(B[i].p, B[p].p).applyQuaternion(delta[p]).add(pos[p]);
    return pos[i];
  };

  function limb(upper, mid, end, target, pole, bindPole) {
    // hip joints belong to the pelvis even though the skeleton hangs them under the spine
    childPos(upper, /Thigh/.test(B[upper].name) ? id.Pelvis : B[upper].parent);
    const l1 = B[mid].p.distanceTo(B[upper].p), l2 = B[end].p.distanceTo(B[mid].p);
    const d = V().subVectors(target, pos[upper]);
    const dist = THREE.MathUtils.clamp(d.length(), Math.abs(l1 - l2) + 0.02, l1 + l2 - 0.004);
    d.normalize();
    const k = (l1 * l1 - l2 * l2 + dist * dist) / (2 * dist);
    const h = Math.sqrt(Math.max(0, l1 * l1 - k * k));
    const perp = pole.clone().addScaledVector(d, -pole.dot(d)).normalize();
    pos[mid].copy(pos[upper]).addScaledVector(d, k).addScaledVector(perp, h);
    pos[end].copy(pos[upper]).addScaledVector(d, dist);
    frameDelta(a.subVectors(B[mid].p, B[upper].p), bindPole, b.subVectors(pos[mid], pos[upper]), perp, delta[upper]);
    frameDelta(a.subVectors(B[end].p, B[mid].p), bindPole, b.subVectors(pos[end], pos[mid]), perp, delta[mid]);
  }

  const rot = (axis, angle) => Q().setFromAxisAngle(axis, angle);

  /**
   * spec: hip [x,y,z]; lean (torso from upright, + = forward); sway (+ = to the right);
   * twist; headPitch (+ = down); headTurn; headRoll; handL/R [x,y,z] grip centres;
   * gripL/R { along:[..], palm:[..] } hand orientation; elbow [out, down, back];
   * footL/R ankle positions; knee [out]; footPitch L/R; shrug.
   */
  function pose(s) {
    const lean = s.lean ?? 0.1, sway = s.sway ?? 0, twist = s.twist ?? 0;
    const bend = (f, fs = f) => rot(Y, -twist * f).multiply(rot(Z, -sway * fs)).multiply(rot(X, -lean * f));
    pos[id.Pelvis].set(...s.hip);
    delta[id.Pelvis].copy(bend(s.pelvis ?? 0.55, 0.25));
    const chain = [['Spine', 0.72, 0.5], ['Spine1', 0.9, 0.75], ['Spine2', 1.08, 1], ['Neck', 0.75, 0.8]];
    for (const [name, f, fs] of chain) { childPos(id[name]); delta[id[name]].copy(bend(f, fs)); }
    childPos(id.Head);
    delta[id.Head].copy(rot(Y, -(s.headTurn ?? 0))).multiply(rot(Z, -(s.headRoll ?? 0))).multiply(rot(X, -(s.headPitch ?? 0.05)));

    for (const side of ['L', 'R']) {
      const sx = side === 'L' ? -1 : 1;
      const n = (part) => id[`${side}_${part}`];
      // clavicle follows the chest, with a little reach forward
      childPos(n('Clavicle'));
      delta[n('Clavicle')].copy(delta[id.Spine2]).premultiply(rot(Y, sx * (s.reach ?? 0.12))).premultiply(rot(Z, sx * (s.shrug ?? 0)));

      const hand = data.src.hands[side];
      const along0 = V(hand[0], hand[1], hand[2]), palm0 = V(hand[3], hand[4], hand[5]);
      const grip = s[`grip${side}`] ?? {};
      const along = V(...(grip.along ?? [-sx * 0.12, -0.42, -0.9])).normalize();
      const palm = V(...(grip.palm ?? [0, -0.9, 0.42])).normalize();
      const handDelta = frameDelta(along0, palm0, along, palm, Q());
      // wrist sits behind and above the bar that the fingers wrap
      const gripOffset = along0.clone().multiplyScalar(0.078).addScaledVector(palm0, 0.032).applyQuaternion(handDelta);
      const wrist = V(...s[`hand${side}`]).sub(gripOffset);
      const e = s.elbow ?? [0.55, -0.7, 0.35];
      limb(n('UpperArm'), n('Forearm'), n('Hand'), wrist, V(sx * e[0], e[1], e[2]).normalize(), c.set(0, 0, 1).clone());
      delta[n('Hand')].copy(handDelta);

      const foot = V(...s[`foot${side}`]);
      const knee = s.knee ?? 0.18;
      limb(n('Thigh'), n('Calf'), n('Foot'), foot, V(sx * knee, s.kneeUp ?? 0.1, -1).normalize(), V(0, 0, -1));
      const pitch = s[`footPitch${side}`] ?? s.footPitch ?? 0;
      delta[n('Foot')].copy(rot(Y, sx * -(s.footOut ?? 0.08))).multiply(rot(X, -pitch));
      childPos(n('Toe0'));
      delta[n('Toe0')].copy(delta[n('Foot')]);
    }

    // write local transforms back onto the bones
    done.fill(0);
    for (let i = 0; i < B.length; i++) world[i].copy(delta[i]).multiply(B[i].q);
    for (let i = 0; i < B.length; i++) {
      const p = B[i].parent;
      if (p < 0) {
        bones[i].position.copy(pos[i]);
        bones[i].quaternion.copy(world[i]);
      } else {
        tmp.copy(world[p]).invert();
        bones[i].position.subVectors(pos[i], pos[p]).applyQuaternion(tmp);
        bones[i].quaternion.copy(tmp).multiply(world[i]);
      }
    }
  }
  return { pose, joint: (name) => pos[id[name]] };
}
