// Turns a model description into a driveable vehicle: shared geometry, per-car paint,
// spinning wheels, riders, self-leaning two-wheelers and the little per-frame animations.
import * as THREE from 'three';
import { pbrMaterial, glassMaterial, paintMaterial, contactShadow, V } from './others-kit.js';

let shared = null;
function materials() {
  if (shared) return shared;
  shared = {
    pbr: pbrMaterial(),
    glass: glassMaterial(),
    lamp: new THREE.MeshBasicMaterial({ vertexColors: true }),
  };
  return shared;
}

export const LAMP = {
  head: [2.3, 2.2, 1.95], drl: [1.9, 1.95, 2.0], tail: [1.3, 0.004, 0.012], stop: [2.2, 0.01, 0.02],
  amber: [1.5, 0.55, 0.02], cabin: [0.55, 0.42, 0.26], side: [1.4, 0.5, 0.02],
};

export function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

// quad showing the rectangle [x, y, w, h] (pixels) of an atlas of size [aw, ah]; faces +z
export function label(width, height, [x, y, w, h], [aw, ah], seg = 1) {
  const g = new THREE.PlaneGeometry(width, height, seg, 1);
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (x + uv.getX(i) * w) / aw, 1 - (y + (1 - uv.getY(i)) * h) / ah);
  return g;
}

// embossed number plate in the style common to much of the world: white, black characters
export function drawPlate(g, x, y, w, h, lines, { bg = '#eceae3', ink = '#15161a' } = {}) {
  g.save();
  g.translate(x, y);
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  const sheen = g.createLinearGradient(0, 0, w, h);
  sheen.addColorStop(0, 'rgba(255,255,255,.35)'); sheen.addColorStop(0.5, 'rgba(255,255,255,0)'); sheen.addColorStop(1, 'rgba(0,0,0,.12)');
  g.fillStyle = sheen; g.fillRect(0, 0, w, h);
  g.strokeStyle = ink; g.lineWidth = h * 0.045;
  g.strokeRect(h * 0.06, h * 0.06, w - h * 0.12, h - h * 0.12);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  const size = (h * 0.74) / lines.length;
  lines.forEach((text, i) => {
    g.font = `700 ${size}px "Arial Narrow", "Liberation Sans Narrow", Arial, sans-serif`;
    const cy = h * 0.53 + (i - (lines.length - 1) / 2) * size * 1.08;
    g.fillStyle = 'rgba(255,255,255,.7)'; g.fillText(text, w / 2 + 1.5, cy + 2, w * 0.86);
    g.fillStyle = ink; g.fillText(text, w / 2, cy, w * 0.86);
  });
  g.restore();
}

const cache = new Map();

/**
 * def: { id, build(leftHand) -> model }
 * model: { radius, lean, hood, spot, length, body: {bin: geometry}, wheels: [{at, geo, flip}],
 *          shadow: {boxes, w, l}, paint2, atlas(), led(), instance(ctx) -> animate(t, dt, info) }
 */
export function assemble(def, color, { lights = false, leftHand = false } = {}) {
  const key = def.id + (leftHand ? ':lh' : '');
  let model = cache.get(key);
  if (!model) cache.set(key, (model = def.build(leftHand)));

  const group = new THREE.Group();
  const tilt = new THREE.Group();
  group.add(tilt);
  const mats = materials();
  const paint = paintMaterial(color, model.paintOpts);
  const mat = {
    ...mats, paint,
    paint2: model.paint2 ? paintMaterial(model.paint2.color(color), model.paint2) : paint,
  };
  if (model.atlas) {
    model.atlasTex ??= model.atlas();
    mat.decal = new THREE.MeshStandardMaterial({ map: model.atlasTex, roughness: 0.34, metalness: 0.05, alphaTest: 0.4, polygonOffset: true, polygonOffsetFactor: -1 });
  }
  if (model.led) {
    model.ledTex ??= model.led();
    mat.led = new THREE.MeshBasicMaterial({ map: model.ledTex, color: new THREE.Color(1.7, 1.7, 1.7) });
  }

  const mesh = (parent, geo, bin) => {
    const m = new THREE.Mesh(geo, mat[bin]);
    m.castShadow = bin === 'pbr' || bin === 'paint' || bin === 'paint2';
    m.receiveShadow = bin !== 'lamp' && bin !== 'led';
    if (bin === 'glass') m.renderOrder = 2;
    parent.add(m);
    return m;
  };
  for (const [bin, geo] of Object.entries(model.body)) mesh(tilt, geo, bin);

  const wheels = model.wheels.map(({ at, geo, flip }) => {
    const wheel = new THREE.Group();
    const face = new THREE.Group();
    if (flip) face.rotation.y = Math.PI;
    for (const [bin, g] of Object.entries(geo)) mesh(face, g, bin);
    wheel.add(face);
    wheel.position.set(...at);
    tilt.add(wheel);
    return wheel;
  });

  const shadow = contactShadow(model.shadow.boxes, model.shadow.w, model.shadow.l);
  group.add(shadow);

  const animate = model.instance?.({ group, tilt, color, paint, mats: mat, mesh, wheels, leftHand });

  let spot = null;
  if (lights) {
    spot = new THREE.SpotLight('#fff1d8', 0, 90, 0.5, 0.7, 1.1);
    spot.position.set(...model.spot);
    spot.target.position.set(model.spot[0], -0.4, model.spot[2] - 20);
    tilt.add(spot, spot.target);
  }

  // Runs once per rendered frame, whatever the caller does: measures speed and turning from
  // the wheels and heading, leans two-wheelers into bends and drives the animations.
  let last = null, lastWheel = 0, lastYaw = 0, speed = 0, turn = 0, roll = 0;
  const up = THREE.Object3D.prototype.updateMatrixWorld;
  tilt.updateMatrixWorld = function (force) {
    const now = performance.now() / 1000;
    if (last === null || now - last > 0.004) {
      const dt = last === null ? 0 : Math.min(0.1, now - last);
      const angle = wheels[wheels.length - 1].rotation.x;
      if (last !== null) {
        const k = Math.min(1, dt * 3);
        speed += (THREE.MathUtils.clamp((-(angle - lastWheel) * model.radius) / dt, 0, 45) - speed) * k;
        let d = group.rotation.y - lastYaw;
        d -= Math.round(d / (Math.PI * 2)) * Math.PI * 2;
        turn += (THREE.MathUtils.clamp(d / dt, -0.6, 0.6) - turn) * k;
      }
      last = now; lastWheel = angle; lastYaw = group.rotation.y;
      // if the caller already banks the group we leave the lean to it
      const own = model.lean && Math.abs(group.rotation.z) < 1e-4 ? THREE.MathUtils.clamp(Math.atan((speed * turn) / 9.81), -0.55, 0.55) * model.lean : 0;
      roll += (own - roll) * Math.min(1, dt * 2.5);
      tilt.rotation.z = roll;
      animate?.(now, dt, { speed, turn, roll: group.rotation.z + roll, wheel: angle });
    }
    up.call(this, force);
  };
  animate?.(0, 0, { speed: 0, turn: 0, roll: 0, wheel: 0 });

  return { group, wheels, spot, paint, radius: model.radius, hood: model.hood, lean: model.lean, length: model.length };
}

export { V };
