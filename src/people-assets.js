/*! Roadside people: avatars and motion capture from Microsoft Rocketbox
(https://github.com/microsoft/Microsoft-Rocketbox), converted for this game.
MIT License. Copyright (c) 2020 Microsoft. Permission is hereby granted, free of charge, to any person
obtaining a copy of this software and associated documentation files (the "Software"), to deal in the
Software without restriction, including without limitation the rights to use, copy, modify, merge,
publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the
Software is furnished to do so, subject to the following conditions: The above copyright notice and this
permission notice shall be included in all copies or substantial portions of the Software. THE SOFTWARE
IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE
WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL
THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN
ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE
USE OR OTHER DEALINGS IN THE SOFTWARE. */
// Everything the roadside people are made of: Microsoft Rocketbox avatars and motion capture (MIT,
// see assets/people/LICENSE.txt), the poses baked from them into one texture, the things they hold
// or sit on, and the material that draws all of it in a single batched draw.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import binary from '../assets/people/people.glb';
import { garments } from './people-garments.js';
import { localProps } from './people-props.js';
import { localMotions } from './people-motions.js';
import f01 from '../assets/people/f01.webp';
import f04 from '../assets/people/f04.webp';
import f07 from '../assets/people/f07.webp';
import f08 from '../assets/people/f08.webp';
import f09 from '../assets/people/f09.webp';
import f14 from '../assets/people/f14.webp';
import fbiz from '../assets/people/fbiz.webp';
import fsport from '../assets/people/fsport.webp';
import fchef from '../assets/people/fchef.webp';
import m01 from '../assets/people/m01.webp';
import m03 from '../assets/people/m03.webp';
import m04 from '../assets/people/m04.webp';
import m05 from '../assets/people/m05.webp';
import m06 from '../assets/people/m06.webp';
import m12 from '../assets/people/m12.webp';
import m18 from '../assets/people/m18.webp';
import mbiz from '../assets/people/mbiz.webp';
import msport from '../assets/people/msport.webp';
import mgard from '../assets/people/mgard.webp';
import mdeliv from '../assets/people/mdeliv.webp';
import cf from '../assets/people/cf.webp';
import cm from '../assets/people/cm.webp';
import f03 from '../assets/people/f03.webp';
import f11 from '../assets/people/f11.webp';
import f12 from '../assets/people/f12.webp';
import fbf3 from '../assets/people/fbf3.webp';
import m09 from '../assets/people/m09.webp';
import m10 from '../assets/people/m10.webp';
import f06 from '../assets/people/f06.webp';
import f10 from '../assets/people/f10.webp';
import m15 from '../assets/people/m15.webp';
import m17 from '../assets/people/m17.webp';
import m19 from '../assets/people/m19.webp';
import m21 from '../assets/people/m21.webp';
import mwood from '../assets/people/mwood.webp';
import cf2 from '../assets/people/cf2.webp';
import fp02 from '../assets/people/fp02.webp';
import fbf1 from '../assets/people/fbf1.webp';
import cm2 from '../assets/people/cm2.webp';
import mbm7 from '../assets/people/mbm7.webp';

const SHEETS = { f01, f04, f07, f08, f09, f14, fbiz, fsport, fchef, m01, m03, m04, m05, m06, m12, m18, mbiz, msport, mgard, mdeliv, cf, cm, f03, f11, f12, fbf3, m09, m10, f06, f10, m15, m17, m19, m21, mwood, cf2, fp02, fbf1, cm2, mbm7 };

export const SLOTS = 32, PER_ROW = 16;
export const MAX_INSTANCES = 2048;
// extra pose slots after the 21 bones: rigid attachment points and the moving parts of a bicycle
export const SLOT = { HEAD: 21, BACK: 22, HAND_R: 23, HAND_L: 24, HIP: 25, WHEEL_F: 26, WHEEL_R: 27, CRANK: 28, PEDAL_L: 29, PEDAL_R: 30, STATIC: 31 };
const B = { ROOT: 0, PELVIS: 1, SPINE: 2, SPINE1: 3, SPINE2: 4, NECK: 5, HEAD: 6, LCLAV: 7, LUP: 8, LFORE: 9, LHAND: 10, RCLAV: 11, RUP: 12, RFORE: 13, RHAND: 14, LTHIGH: 15, LCALF: 16, LFOOT: 17, RTHIGH: 18, RCALF: 19, RFOOT: 20 };
const LEFT_ARM = [7, 8, 9, 10], HEAD_ARMS = [5, 6, 7, 8, 9, 10, 11, 12, 13, 14];

// the bicycle, in metres for a rider of average leg length
export const BIKE = { bb: [0, 0.29, -0.02], crank: 0.17, wheel: 0.34, front: [0, 0.34, 0.6], rear: [0, 0.34, -0.47], saddle: [0, 0.9, -0.2], grip: [0.22, 1.02, 0.4], gear: 2.5, legs: 0.82 };

/* ================================ container ================================= */
async function readPeople() {
  const bytes = binary.slice();
  const view = new DataView(bytes.buffer);
  const jsonLength = view.getUint32(12, true);
  const json = JSON.parse(new TextDecoder().decode(bytes.subarray(20, 20 + jsonLength)));
  const bin = bytes.subarray(20 + jsonLength + 8);
  await MeshoptDecoder.ready;
  const vertices = (d) => {
    const out = new Uint8Array(d.count * d.stride);
    MeshoptDecoder.decodeVertexBuffer(out, d.count, d.stride, bin.subarray(d.at[0], d.at[0] + d.at[1]));
    return out.buffer;
  };
  const indices = (d) => {
    const out = new Uint8Array(d.count * 4);
    MeshoptDecoder.decodeIndexBuffer(out, d.count, 4, bin.subarray(d.at[0], d.at[0] + d.at[1]));
    return new Uint32Array(out.buffer);
  };
  return { ...json.extras, vertices, indices };
}

/* ================================= sheets ================================== */
const CELL_W = 1024, CELL_H = 512, COLS = 4;
const image = (url) => new THREE.ImageLoader().loadAsync(url);

// Small tiling patterns for the props: flat grain, wood, striped cloth and wicker.
function paintPalette(g, x0, y0) {
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const grain = (x, w, base, spread, size) => {
    g.fillStyle = `rgb(${base},${base},${base})`;
    g.fillRect(x, y0, w, CELL_H);
    for (let i = 0; i < 2600; i++) {
      const v = base - spread + rnd() * spread * 2;
      g.fillStyle = `rgb(${v},${v},${v})`;
      g.fillRect(x + rnd() * (w - size), y0 + rnd() * (CELL_H - size), size, size);
    }
  };
  grain(x0, 256, 232, 20, 3);
  grain(x0 + 256, 256, 215, 14, 2);
  for (let i = 0; i < 90; i++) { // wood grain
    const v = 150 + rnd() * 100;
    g.strokeStyle = `rgba(${v},${v},${v},.55)`;
    g.lineWidth = 1 + rnd() * 3;
    let x = x0 + 256 + rnd() * 256;
    g.beginPath(); g.moveTo(x, y0);
    for (let y = 0; y <= CELL_H; y += 32) g.lineTo(x += (rnd() - 0.5) * 5, y0 + y);
    g.stroke();
  }
  grain(x0 + 512, 256, 225, 16, 2);
  g.fillStyle = 'rgba(0,0,0,.10)';
  for (let y = 0; y < CELL_H; y += 4) g.fillRect(x0 + 512, y0 + y, 256, 1);
  grain(x0 + 768, 256, 150, 30, 2);
  for (let y = 0; y < CELL_H; y += 12) { // woven cane
    for (let x = 0; x < 256; x += 24) {
      const off = (y / 12) % 2 ? 12 : 0;
      g.fillStyle = '#e8e8e8'; g.fillRect(x0 + 768 + ((x + off) % 256), y0 + y + 2, 16, 8);
      g.fillStyle = '#8a8a8a'; g.fillRect(x0 + 768 + ((x + off) % 256), y0 + y + 10, 16, 2);
    }
  }
}

// Printed and woven cloth, in four tiles: a check, flowers, stripes, a weave. Red says how much of
// the second colour a texel takes, green is the grain of the cloth; the wearer brings both colours.
function paintPrints(g, x0, y0) {
  let seed = 23;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const ink = (mix, grain = 244) => (g.fillStyle = `rgb(${Math.round(mix)},${grain},0)`);
  const fill = (tile, x, y, w, h, mix, grain) => { ink(mix, grain); g.fillRect(x0 + tile * 256 + x, y0 + y, w, h); };
  for (let t = 0; t < 4; t++) fill(t, 0, 0, 256, CELL_H, 0);
  // check: broad bars with a thin line between, darkest where they cross
  g.globalCompositeOperation = 'lighter';
  for (let x = 0; x < 256; x += 32) { ink(120, 0); g.fillRect(x0 + x, y0, 11, CELL_H); ink(70, 0); g.fillRect(x0 + x + 20, y0, 2, CELL_H); }
  for (let y = 0; y < CELL_H; y += 32) { ink(120, 0); g.fillRect(x0, y0 + y, 256, 11); ink(70, 0); g.fillRect(x0, y0 + y + 20, 256, 2); }
  g.globalCompositeOperation = 'source-over';
  // flowers: five petals and a few leaves, scattered
  for (let y = 0; y < CELL_H - 40; y += 58) {
    for (let x = 0; x < 256; x += 64) {
      const cx = x0 + 256 + x + 24 + rnd() * 16 + ((y / 58) % 2 ? 22 : 0), cy = y0 + y + 26 + rnd() * 14, r = 8 + rnd() * 5, turn = rnd() * 6.3;
      ink(235);
      for (let k = 0; k < 5; k++) {
        g.beginPath();
        g.ellipse(cx + Math.cos(turn + k * 1.2566) * r, cy + Math.sin(turn + k * 1.2566) * r, r * 0.82, r * 0.55, turn + k * 1.2566, 0, 6.3);
        g.fill();
      }
      ink(40); g.beginPath(); g.arc(cx, cy, r * 0.34, 0, 6.3); g.fill();
      ink(105);
      for (let k = 0; k < 3; k++) { g.beginPath(); g.ellipse(cx + (rnd() - 0.5) * 46, cy + (rnd() - 0.5) * 42, 8, 3, rnd() * 3.1, 0, 6.3); g.fill(); }
    }
  }
  // stripes, round the body
  for (let y = 4; y < CELL_H; y += 22) fill(2, 0, y, 256, 9, 255);
  // weave: bands of many widths, with little diamonds in the widest
  for (let y = 0; y < CELL_H;) {
    const h = 6 + Math.floor(rnd() * 22), mix = [255, 0, 130, 200, 0][Math.floor(rnd() * 5)];
    fill(3, 0, y, 256, h, mix);
    if (h > 18) for (let x = 6; x < 250; x += 20) { ink(mix > 100 ? 20 : 230); g.save(); g.translate(x0 + 768 + x, y0 + y + h / 2); g.rotate(Math.PI / 4); g.fillRect(-4, -4, 8, 8); g.restore(); }
    y += h + 2;
  }
  for (let i = 0; i < 9000; i++) { // grain
    ink(0, 190 + Math.floor(rnd() * 66));
    g.globalCompositeOperation = 'multiply';
    g.fillStyle = `rgb(255,${190 + Math.floor(rnd() * 66)},255)`;
    g.fillRect(x0 + rnd() * 1021, y0 + rnd() * (CELL_H - 3), 3, 2);
    g.globalCompositeOperation = 'source-over';
  }
}

async function atlasTexture(avatars) {
  const rows = Math.ceil((avatars.length + 2) / COLS);
  const canvas = document.createElement('canvas');
  canvas.width = COLS * CELL_W;
  canvas.height = rows * CELL_H;
  const g = canvas.getContext('2d');
  const images = await Promise.all(avatars.map((a) => image(SHEETS[a.id])));
  images.forEach((img, i) => g.drawImage(img, (i % COLS) * CELL_W, Math.floor(i / COLS) * CELL_H));
  const last = avatars.length;
  paintPalette(g, (last % COLS) * CELL_W, Math.floor(last / COLS) * CELL_H);
  paintPrints(g, ((last + 1) % COLS) * CELL_W, Math.floor((last + 1) / COLS) * CELL_H);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.flipY = false;
  texture.anisotropy = 8;
  return { texture, rows, palette: last };
}

/* ================================== rig ==================================== */
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const X = V(1, 0, 0), Y = V(0, 1, 0), Z = V(0, 0, 1);
const axisQ = (axis, angle) => new THREE.Quaternion().setFromAxisAngle(axis, angle);
const q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), v1 = V(), v2 = V(), v3 = V(), v4 = V(), m4 = new THREE.Matrix4(), one = V(1, 1, 1);

class Rig {
  constructor(avatar, parents) {
    this.parents = parents;
    this.lp = avatar.local.map((l) => V(l[0], l[1], l[2]));
    this.rest = avatar.local.map((l) => new THREE.Quaternion(l[3], l[4], l[5], l[6]).normalize());
    this.bp = avatar.bindWorld.map((b) => V(b[0], b[1], b[2]));
    this.bq = avatar.bindWorld.map((b) => new THREE.Quaternion(b[3], b[4], b[5], b[6]).normalize());
    this.inv = this.bq.map((q) => q.clone().invert());
    this.lq = this.rest.map((q) => q.clone());
    this.root = this.bp[0].clone();
    this.wp = this.bp.map((p) => p.clone());
    this.wq = this.bq.map((q) => q.clone());
  }

  load(clip, frame, only) {
    const { q, frames } = clip;
    for (let i = 0; i < 21; i++) {
      if (only && !only.includes(i)) continue;
      const o = (i * frames + frame) * 4;
      this.lq[i].set(q[o] / 32767, q[o + 1] / 32767, q[o + 2] / 32767, q[o + 3] / 32767).normalize();
    }
    if (!only) this.root.set(clip.r[frame * 4], clip.r[frame * 4 + 1], clip.r[frame * 4 + 2]).multiplyScalar(0.001 * clip.scale);
    return this;
  }

  fk() {
    const { parents, lp, lq, wp, wq } = this;
    wp[0].copy(this.root);
    wq[0].copy(lq[0]);
    for (let i = 1; i < 21; i++) {
      const p = parents[i];
      wp[i].copy(lp[i]).applyQuaternion(wq[p]).add(wp[p]);
      wq[i].multiplyQuaternions(wq[p], lq[i]);
    }
    return this;
  }

  // set a bone's orientation in the world
  turnTo(i, world) {
    const p = this.parents[i];
    if (p < 0) this.lq[i].copy(world);
    else this.lq[i].copy(this.wq[p]).invert().multiply(world);
    return this.fk();
  }

  // rotate a bone (and all it carries) about a world axis
  bend(i, axis, angle) { return this.turnTo(i, q1.setFromAxisAngle(axis, angle).multiply(this.wq[i])); }

  aim(i, child, target) {
    v1.subVectors(this.wp[child], this.wp[i]).normalize();
    v2.subVectors(target, this.wp[i]).normalize();
    q2.setFromUnitVectors(v1, v2);
    return this.turnTo(i, q1.copy(q2).multiply(this.wq[i]));
  }

  // two-bone reach: a-b-c with c landing on target and the middle joint pushed towards pole
  reach(a, b, c, target, pole) {
    const la = this.wp[b].distanceTo(this.wp[a]), lb = this.wp[c].distanceTo(this.wp[b]);
    const dir = V().subVectors(target, this.wp[a]);
    const d = Math.min(la + lb - 1e-3, Math.max(Math.abs(la - lb) + 1e-3, dir.length()));
    dir.normalize();
    const side = V().copy(pole).addScaledVector(dir, -pole.dot(dir)).normalize();
    const cos = Math.min(1, Math.max(-1, (la * la + d * d - lb * lb) / (2 * la * d)));
    const mid = V().copy(this.wp[a]).addScaledVector(dir, la * cos).addScaledVector(side, la * Math.sqrt(1 - cos * cos));
    this.aim(a, b, mid);
    return this.aim(b, c, V().copy(this.wp[a]).addScaledVector(dir, d));
  }

  // keep a foot flat on the ground, tipped by `pitch`
  flat(i, pitch = 0) { return this.turnTo(i, q1.setFromAxisAngle(X, pitch).multiply(this.bq[i])); }

  leg(side, target, pole, pitch = 0) {
    const [a, b, c] = side < 0 ? [B.RTHIGH, B.RCALF, B.RFOOT] : [B.LTHIGH, B.LCALF, B.LFOOT];
    this.reach(a, b, c, target, pole);
    return this.flat(c, pitch);
  }

  arm(side, target, pole) {
    const [a, b, c] = side < 0 ? [B.RUP, B.RFORE, B.RHAND] : [B.LUP, B.LFORE, B.LHAND];
    return this.reach(a, b, c, target, pole);
  }

  // write one pose: skinning rows for each bone, then the attachment points
  write(data, pose, extra) {
    const width = PER_ROW * SLOTS * 3;
    const base = (Math.floor(pose / PER_ROW) * width + (pose % PER_ROW) * SLOTS * 3) * 4;
    const put = (slot, q, t) => {
      const e = m4.compose(t, q, one).elements;
      data.set([e[0], e[4], e[8], e[12], e[1], e[5], e[9], e[13], e[2], e[6], e[10], e[14]], base + slot * 12);
    };
    const skinQ = (i) => q1.multiplyQuaternions(this.wq[i], this.inv[i]);
    for (let i = 0; i < 21; i++) {
      const q = skinQ(i);
      put(i, q, v3.copy(this.bp[i]).applyQuaternion(q).multiplyScalar(-1).add(this.wp[i]));
    }
    put(SLOT.HEAD, skinQ(B.HEAD), this.wp[B.HEAD]);
    put(SLOT.BACK, skinQ(B.SPINE2), this.wp[B.SPINE2]);
    put(SLOT.HIP, skinQ(B.PELVIS), this.wp[B.PELVIS]);
    q2.identity();
    put(SLOT.HAND_R, q2, this.wp[B.RHAND]);
    put(SLOT.HAND_L, q2, this.wp[B.LHAND]);
    for (let slot = SLOT.WHEEL_F; slot <= SLOT.STATIC; slot++) put(slot, q2.identity(), v4.set(0, 0, 0));
    extra?.(put);
  }
}

/* ================================= motions ================================= */
// Motions that were not captured are posed here, per body, so hands and feet land where they should.
function motions(rig, clips, info) {
  const { k } = info;
  const base = (name, f) => rig.load(clips[name], f % clips[name].frames).fk();
  const P = (x, y, z, s = k) => V(x * s, y * s, z * s);
  const forward = V(0, 0, 1);
  const list = {};
  const add = (name, frames, fps, pose, speed = 0) => { list[name] = { frames, fps, pose, speed }; };
  const captured = (name, from = name) => {
    const c = clips[from];
    add(name, c.frames, c.fps, (f) => ({ rig: base(from, f) }), c.speed * k);
  };

  captured('idle'); captured('look'); captured('listen'); captured('talk'); captured('wait');
  captured('talk2'); captured('phone'); captured('umbrella'); captured('walk'); captured('stroll');
  captured('jog'); captured('sit'); captured('sittable'); captured('crouch');

  // seated conversation: table-height legs and pelvis with the hands of a standing talker
  add('talksit', clips.talk.frames, clips.talk.fps, (f) => {
    base('sittable', f);
    rig.load(clips.talk, f, HEAD_ARMS); // the seated spine stays: a standing one would tip back
    return { rig: rig.fk() };
  });
  // walking under an umbrella: the captured umbrella arm on top of the walk
  for (const [name, from] of [['walkbrolly', 'walk'], ['strollbrolly', 'stroll']]) {
    add(name, clips[from].frames, clips[from].fps, (f) => {
      base(from, f);
      rig.load(clips.umbrella, 0, LEFT_ARM);
      return { rig: rig.fk() };
    }, clips[from].speed * k);
  }

  // taking a photograph: both hands raise the camera to the eye
  add('photo', 40, 6, (f) => {
    base('idle', f);
    const eye = V().copy(rig.wp[B.HEAD]).add(V(0, 0.04, 0.24));
    const aim = Math.sin((f / 40) * Math.PI * 2) * 0.03;
    rig.arm(-1, V(eye.x - 0.085 + aim, eye.y - 0.045, eye.z - 0.03), V(-1, -1.2, 0));
    rig.arm(1, V(eye.x + 0.075 + aim, eye.y - 0.06, eye.z - 0.02), V(1, -1.2, 0));
    rig.bend(B.NECK, X, 0.08);
    return { rig };
  });

  // angling: rod held low in front, with the odd small twitch
  add('fish', 60, 6, (f) => {
    base('idle', f);
    const u = f / 60, tug = Math.max(0, Math.sin(u * Math.PI * 6)) * (u > 0.7 && u < 0.86 ? 0.08 : 0.008);
    rig.arm(-1, P(-0.13, 1.02 + tug, 0.3), V(-1, -0.7, -0.4));
    rig.arm(1, P(0.0, 0.95 + tug * 0.6, 0.24), V(1, -0.8, -0.3));
    return { rig };
  });

  // bending over a bed of vegetables with a hoe
  add('garden', 40, 14, (f) => {
    base('idle', f);
    const swing = Math.sin((f / 40) * Math.PI * 2);
    const feet = [V().copy(rig.wp[B.RFOOT]).add(V(-0.04, 0, -0.08)), V().copy(rig.wp[B.LFOOT]).add(V(0.02, 0, 0.16))];
    rig.root.add(V(0, -0.1 * k, -0.08 * k));
    rig.fk();
    rig.bend(B.SPINE, X, 0.45 + swing * 0.07);
    rig.bend(B.SPINE1, X, 0.22);
    rig.bend(B.NECK, X, -0.3);
    rig.leg(-1, feet[0], forward);
    rig.leg(1, feet[1], forward);
    rig.arm(-1, P(-0.08, 0.72 + swing * 0.04, 0.4 + swing * 0.14), V(-1, -0.2, -0.6));
    rig.arm(1, P(0.07, 0.62 + swing * 0.02, 0.52 + swing * 0.14), V(1, -0.2, -0.6));
    return { rig };
  });

  // sitting on a towel or the grass, leaning back on the hands
  add('lounge', 50, 7, (f) => {
    base('look', f);
    rig.root.set(0, 0.17 * k, -0.02);
    rig.fk();
    rig.bend(B.SPINE, X, -0.42);
    rig.bend(B.SPINE1, X, 0.06);
    rig.bend(B.NECK, X, 0.22);
    rig.leg(-1, P(-0.12, 0.1, 0.74), V(0, 1, 0.3), -0.5);
    rig.leg(1, P(0.16, 0.1, 0.6), V(0, 1, 0.3), -0.3);
    rig.arm(-1, P(-0.27, 0.06, -0.4), V(-0.4, 0, -1));
    rig.arm(1, P(0.27, 0.06, -0.4), V(0.4, 0, -1));
    return { rig };
  });

  // cycling: pelvis on the saddle, feet on turning pedals, hands on the bars
  const size = info.legs / BIKE.legs;
  add('ride', 32, 32, (f) => {
    base('idle', 0);
    const a = (f / 32) * Math.PI * 2;
    const S = (p) => V(p[0] * size, p[1] * size, p[2] * size);
    rig.root.add(V(0, 0, 0).set(0, (BIKE.saddle[1] + 0.085) * size - rig.wp[B.PELVIS].y + Math.sin(a * 2) * 0.006, BIKE.saddle[2] * size - rig.wp[B.PELVIS].z));
    rig.fk();
    rig.bend(B.SPINE, X, 0.42);
    rig.bend(B.SPINE1, X, 0.16);
    rig.bend(B.NECK, X, -0.3);
    rig.bend(B.HEAD, X, -0.2);
    const bb = S(BIKE.bb), r = BIKE.crank * size;
    const pedals = [0, Math.PI].map((phase, i) => V((i ? -0.13 : 0.13) * size, bb.y + Math.cos(a + phase) * r, bb.z + Math.sin(a + phase) * r));
    rig.leg(1, V().copy(pedals[0]).add(V(0, 0.1, -0.06)), forward, 0.15 + Math.sin(a) * 0.2);
    rig.leg(-1, V().copy(pedals[1]).add(V(0, 0.1, -0.06)), forward, 0.15 - Math.sin(a) * 0.2);
    const g = BIKE.grip;
    rig.arm(1, V(g[0] * size, (g[1] + 0.02) * size, (g[2] - 0.05) * size), V(0.7, -1, -0.2));
    rig.arm(-1, V(-g[0] * size, (g[1] + 0.02) * size, (g[2] - 0.05) * size), V(-0.7, -1, -0.2));
    const spin = (put, slot, at, angle) => {
      const c = S(at), q = axisQ(X, angle);
      put(slot, q, V().copy(c).applyQuaternion(q).multiplyScalar(-1).add(c));
    };
    return {
      rig,
      extra: (put) => {
        spin(put, SLOT.WHEEL_F, BIKE.front, a * BIKE.gear);
        spin(put, SLOT.WHEEL_R, BIKE.rear, a * BIKE.gear);
        spin(put, SLOT.CRANK, BIKE.bb, a);
        put(SLOT.PEDAL_L, q2.identity(), pedals[0]);
        put(SLOT.PEDAL_R, q2.identity(), pedals[1]);
      },
    };
  }, 2 * Math.PI * BIKE.wheel * BIKE.gear * size);
  return list;
}

// which motions each kind of person needs
export const CLASSIC_CAST = ['f01', 'f04', 'f07', 'f08', 'f09', 'f14', 'fbiz', 'fsport', 'fchef', 'm01', 'm03', 'm04', 'm05', 'm06', 'm12', 'm18', 'mbiz', 'msport', 'mgard', 'mdeliv', 'cf', 'cm'];
const COMMON = ['idle', 'look', 'listen', 'walk', 'stroll', 'sit'];
const ADULT = [...COMMON, 'talk', 'talk2', 'wait', 'phone', 'umbrella', 'sittable', 'talksit', 'walkbrolly', 'strollbrolly', 'photo', 'lounge'];
function wanted(a) {
  if (a.tags.includes('child')) return [...COMMON, 'talk', 'lounge'];
  if (a.tags.includes('chef')) return ['idle', 'talk', 'talk2', 'listen', 'walk', 'stroll', 'sit', 'walkbrolly', 'strollbrolly', 'umbrella'];
  const list = [...ADULT, 'ride'];
  if (a.tags.includes('sport') || a.tags.includes('summer') || a.id === 'm04' || a.id === 'f04') list.push('jog');
  if (['m05', 'm04', 'm12', 'm06'].includes(a.id)) list.push('fish');
  if (['mgard', 'm05', 'f09', 'mdeliv'].includes(a.id)) list.push('garden', 'crouch');
  return list;
}

async function bake(people, extra, breathe) {
  const { bones, parents, clips, avatars } = people;
  const decoded = {};
  for (const sex of ['f', 'm']) {
    decoded[sex] = {};
    for (const [name, c] of Object.entries(clips[sex].list)) {
      const raw = new Int16Array(people.vertices(c.q));
      decoded[sex][name] = { ...c, q: raw, r: new Int16Array(people.vertices(c.r)) };
    }
  }
  const jobs = [];
  for (const a of avatars) {
    const rig = new Rig(a, parents);
    const k = a.bindWorld[0][1] / clips[a.sex].hips;
    const own = {};
    for (const [name, c] of Object.entries(decoded[a.sex])) own[name] = { ...c, scale: k };
    const dist = (i, j) => rig.bp[i].distanceTo(rig.bp[j]);
    const info = { k, legs: dist(B.LTHIGH, B.LCALF) + dist(B.LCALF, B.LFOOT) };
    // lift or drop every captured pose so that soles rest on the ground
    const ankle = rig.bp[B.LFOOT].y;
    for (const c of Object.values(own)) {
      let low = 0;
      for (let f = 0; f < c.frames; f++) { rig.load(c, f).fk(); low += Math.min(rig.wp[B.LFOOT].y, rig.wp[B.RFOOT].y); }
      const lift = (ankle - low / c.frames) * 1000 / k;
      c.r = Int16Array.from(c.r, (v, i) => (i % 4 === 1 ? Math.round(v + lift) : v));
    }
    const all = { ...motions(rig, own, info), ...localMotions(rig, own, info, { B, X, V }) };
    const names = wanted(a);
    if (!a.tags.includes('child')) names.push(...extra.filter((n) => all[n] && !names.includes(n)));
    if (a.tags.includes('child') && extra.includes('kite')) names.push('kite');
    jobs.push({ a, rig, info, all, names });
    await breathe();
  }
  const total = 1 + jobs.reduce((n, j) => n + j.names.reduce((m, name) => m + j.all[name].frames, 0), 0);
  const width = PER_ROW * SLOTS * 3, height = Math.ceil(total / PER_ROW);
  const data = new Float32Array(width * height * 4);
  // pose 0 leaves everything where it was modelled
  for (let s = 0; s < SLOTS; s++) data.set([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0], s * 12);
  let next = 1;
  const poses = [];
  for (const { rig, info, all, names } of jobs) {
    const out = { info };
    for (const name of names) {
      const m = all[name];
      out[name] = { start: next, frames: m.frames, fps: m.fps, speed: m.speed };
      for (let f = 0; f < m.frames; f++) {
        const { extra } = m.pose(f);
        rig.write(data, next++, extra);
      }
    }
    poses.push(out);
    await breathe();
  }
  // half floats hold a skin matrix to about a millimetre and halve the memory
  const half = new Uint16Array(data.length);
  for (let i = 0; i < data.length; i++) half[i] = THREE.DataUtils.toHalfFloat(data[i]);
  const texture = new THREE.DataTexture(half, width, height, THREE.RGBAFormat, THREE.HalfFloatType);
  texture.needsUpdate = true;
  // heights of pelvis and hands when seated, per person
  jobs.forEach(({ a, rig, info }, i) => {
    const own = (name) => ({ ...decoded[a.sex][name], scale: info.k });
    const lift = (name) => {
      rig.load(own(name), 0).fk();
      const dy = rig.bp[B.LFOOT].y - Math.min(rig.wp[B.LFOOT].y, rig.wp[B.RFOOT].y);
      return { pelvis: rig.wp[B.PELVIS].y + dy, hand: (rig.wp[B.LHAND].y + rig.wp[B.RHAND].y) / 2 + dy, reach: (rig.wp[B.LHAND].z + rig.wp[B.RHAND].z) / 2 };
    };
    poses[i].seat = lift('sit').pelvis - 0.105 * info.k;
    poses[i].table = lift('sittable').hand - 0.045;
    poses[i].reach = lift('sittable').reach;
  });
  return { texture, poses, bones };
}

/* ================================= meshes ================================== */
// every geometry, avatar or prop, carries the same attributes so they can share one batch
function packed(count, fill, index) {
  const g = new THREE.BufferGeometry();
  const position = new Float32Array(count * 3), normal = new Float32Array(count * 3), uv = new Float32Array(count * 2);
  const bones = new Uint8Array(count * 4), weights = new Uint8Array(count * 4), paint = new Uint8Array(count * 4);
  for (let i = 0; i < count; i++) fill(i, { position, normal, uv, bones, weights, paint });
  g.setAttribute('position', new THREE.BufferAttribute(position, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setAttribute('bones', new THREE.BufferAttribute(bones, 4));
  g.setAttribute('weights', new THREE.BufferAttribute(weights, 4, true));
  g.setAttribute('paint', new THREE.BufferAttribute(paint, 4, true));
  g.setIndex(new THREE.BufferAttribute(Uint32Array.from(index), 1));
  return g;
}

// Degenerate triangles that stretch the bounding volume to cover every pose, without drawing anything.
function withReach(g, min, max) {
  const n = g.attributes.position.count;
  const out = new THREE.BufferGeometry();
  for (const [name, a] of Object.entries(g.attributes)) {
    const array = new a.array.constructor((n + 2) * a.itemSize);
    array.set(a.array);
    out.setAttribute(name, new THREE.BufferAttribute(array, a.itemSize, a.normalized));
  }
  out.attributes.position.array.set([...min, ...max], n * 3);
  out.attributes.bones.array.fill(SLOT.STATIC, n * 4);
  for (const i of [n, n + 1]) out.attributes.weights.array[i * 4] = 255;
  const index = new Uint32Array(g.index.count + 6);
  index.set(g.index.array);
  index.set([n, n, n, n + 1, n + 1, n + 1], g.index.count);
  out.setIndex(new THREE.BufferAttribute(index, 1));
  return out;
}

function avatarGeometry(people, avatar, cell, rows) {
  const stride = avatar.vertices.stride;
  const view = new DataView(people.vertices(avatar.vertices));
  const ox = (cell % COLS) / COLS, oy = Math.floor(cell / COLS) / rows;
  return avatar.lods.map((lod) => {
    const index = people.indices(lod);
    const used = new Map(), list = [];
    const remap = Array.from(index, (v) => {
      let at = used.get(v);
      if (at === undefined) { at = list.push(v) - 1; used.set(v, at); }
      return at;
    });
    const g = packed(list.length, (i, out) => {
      const o = list[i] * stride;
      for (let k = 0; k < 3; k++) {
        out.position[i * 3 + k] = view.getInt16(o + k * 2, true) / 2000;
        out.normal[i * 3 + k] = view.getInt8(o + 6 + k) / 127;
      }
      out.paint[i * 4] = out.paint[i * 4 + 1] = out.paint[i * 4 + 2] = 255;
      out.paint[i * 4 + 3] = view.getUint8(o + 9);
      out.uv[i * 2] = ox + view.getUint16(o + 10, true) / 65535 / COLS;
      out.uv[i * 2 + 1] = oy + view.getUint16(o + 12, true) / 65535 / rows;
      for (let k = 0; k < 4; k++) {
        out.bones[i * 4 + k] = view.getUint8(o + 14 + k);
        out.weights[i * 4 + k] = view.getUint8(o + 18 + k);
      }
    }, remap);
    return withReach(g, [-1.15, -0.25, -1.15], [1.15, 2.5, 1.15]);
  });
}

/* ---------- props ---------- */
const TEX = { plain: 0, wood: 1, cloth: 2, wicker: 3 };
const FIXED = 4, TINT = 5, LAMP = 6, TINT2 = 7, PRINT = 8;

function propBuilder(palette, rows) {
  const color = new THREE.Color();
  // turn a three primitive into the shared layout
  const part = (geo, hex, { slot = SLOT.STATIC, code = FIXED, tex = 'plain', print } = {}) => {
    const g = geo.index ? geo : geo.setIndex([...Array(geo.attributes.position.count).keys()]);
    const p = g.attributes.position, n = g.attributes.normal, t = g.attributes.uv;
    // linear colour, stored as its square root so dark shades keep their steps
    color.set(hex);
    const lin = [color.r, color.g, color.b].map((c) => Math.round(Math.sqrt(Math.min(1, c)) * 255));
    const cell = print === undefined ? palette : palette + 1;
    const cx = (cell % COLS) / COLS, cy = Math.floor(cell / COLS) / rows;
    const tile = print === undefined ? TEX[tex] : print;
    return packed(p.count, (i, out) => {
      out.position.set([p.getX(i), p.getY(i), p.getZ(i)], i * 3);
      out.normal.set([n.getX(i), n.getY(i), n.getZ(i)], i * 3);
      const u = t ? t.getX(i) % 1.0001 : 0.5, v = t ? t.getY(i) % 1.0001 : 0.5;
      out.uv[i * 2] = cx + ((tile + 0.04 + Math.abs(u) * 0.92) * 0.25) / COLS;
      out.uv[i * 2 + 1] = cy + (0.02 + Math.abs(v) * 0.96) / rows;
      out.bones[i * 4] = slot;
      out.weights[i * 4] = 255;
      out.paint.set([...lin, print === undefined ? code : PRINT], i * 4);
    }, g.index.array);
  };
  return part;
}

const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
const cyl = (r0, r1, h, x, y, z, n = 8) => new THREE.CylinderGeometry(r0, r1, h, n).translate(x, y, z);
const ball = (r, x, y, z, a = 8, b = 6) => new THREE.SphereGeometry(r, a, b).translate(x, y, z);
// a soft-cornered block, its sides pushed in and out a little like stuffed cloth
function soft(w, h, d, r, x, y, z, { taper = 0, crumple = 0.004, n = 6 } = {}) {
  const g = new THREE.BoxGeometry(w, h, d, n, n, n);
  const p = g.attributes.position;
  const inner = [w / 2 - r, h / 2 - r, d / 2 - r];
  const v = V(), c = V();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    c.set(Math.max(-inner[0], Math.min(inner[0], v.x)), Math.max(-inner[1], Math.min(inner[1], v.y)), Math.max(-inner[2], Math.min(inner[2], v.z)));
    v.sub(c);
    if (v.lengthSq() > 1e-12) v.normalize().multiplyScalar(r);
    v.add(c);
    const squeeze = 1 - taper * Math.max(0, v.y / h + 0.5);
    const ripple = Math.sin(v.x * 71 + v.y * 43) * Math.sin(v.y * 59 - v.z * 67) * crumple;
    p.setXYZ(i, v.x * squeeze + ripple, v.y, v.z * squeeze + ripple);
  }
  g.computeVertexNormals();
  return g.translate(x, y, z);
}
// a pointed leaf, folded along its midrib
function leaf(w, l) {
  const g = new THREE.BufferGeometry();
  const P = [[0, 0, 0], [-w / 2, l * 0.45, w * 0.18], [0, l * 0.55, 0], [w / 2, l * 0.45, w * 0.18], [0, l, w * 0.1]];
  const tris = [0, 2, 1, 0, 3, 2, 1, 2, 4, 2, 3, 4];
  g.setAttribute('position', new THREE.Float32BufferAttribute(tris.flatMap((i) => P[i]), 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(tris.flatMap((i) => [P[i][0] / w + 0.5, P[i][1] / l]), 2));
  g.computeVertexNormals();
  return g;
}
// a round bar from a to b
function rod(a, b, r, n = 5) {
  const d = V(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const g = new THREE.CylinderGeometry(r, r, d.length(), n, 1, true);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(Y, d.normalize()));
  return g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
}
// umbrella-like canopy made of flat gores
function gores(part, radius, rim, peak, n, a, b, cx = 0, cz = 0, opts = {}) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const t0 = (i / n) * Math.PI * 2, t1 = ((i + 1) / n) * Math.PI * 2;
    const mid = radius * 0.62, ym = rim + (peak - rim) * 0.72;
    const pt = (t, r, y) => [cx + Math.cos(t) * r, y, cz + Math.sin(t) * r];
    const top = [cx, peak, cz], m0 = pt(t0, mid, ym), m1 = pt(t1, mid, ym), r0 = pt(t0, radius, rim), r1 = pt(t1, radius, rim);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([...top, ...m1, ...m0, ...m0, ...m1, ...r1, ...m0, ...r1, ...r0], 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute([0.5, 1, 1, 0.5, 0, 0.5, 0, 0.5, 1, 0.5, 1, 0, 0, 0.5, 1, 0, 0, 0], 2));
    g.computeVertexNormals();
    const [hex, code] = i % 2 ? b : a;
    out.push(part(g, hex, { ...opts, code, tex: 'cloth' }));
  }
  return out;
}

function props(part) {
  const list = {};
  const add = (name, parts, reach = [[-1.3, -0.2, -1.3], [1.3, 2.8, 1.3]]) => {
    list[name] = withReach(mergeGeometries(parts), ...reach);
  };
  const metal = '#2a2d30', steel = '#9aa0a6', wood = '#8a5a33', darkWood = '#5b3a22', white = '#e8e6e0';

  // bistro chair; the sitter's hips are over the origin, facing +z
  add('chair', [
    part(box(0.43, 0.035, 0.42, 0, 0.47, -0.03), '#b88a56', { tex: 'wicker' }),
    ...[[-0.19, -0.22], [0.19, -0.22], [-0.19, 0.16], [0.19, 0.16]].map(([x, z]) => part(rod([x * 1.08, 0, z * 1.08 - 0.003], [x, 0.47, z], 0.014), '#ffffff', { code: TINT })),
    ...[-0.19, 0.19].map((x) => part(rod([x, 0.47, -0.22], [x * 0.93, 0.9, -0.28], 0.014), '#ffffff', { code: TINT })),
    part(box(0.38, 0.17, 0.025, 0, 0.8, -0.28), '#b88a56', { tex: 'wicker' }),
  ]);
  // round table, top at 0.74
  add('table', [
    part(cyl(0.34, 0.34, 0.028, 0, 0.726, 0, 20), '#d9d5cc'),
    part(cyl(0.345, 0.345, 0.012, 0, 0.71, 0, 20), metal),
    part(cyl(0.025, 0.025, 0.7, 0, 0.36, 0), metal),
    part(cyl(0.21, 0.24, 0.03, 0, 0.015, 0, 14), metal),
  ]);
  const cup = (x, z, hex) => [
    part(cyl(0.06, 0.05, 0.008, x, 0.744, z, 10), white),
    part(cyl(0.035, 0.028, 0.065, x, 0.78, z, 8), hex),
  ];
  add('cups', [...cup(0.08, -0.17, white), ...cup(-0.1, 0.15, '#d8d2c4'),
    part(cyl(0.035, 0.035, 0.2, -0.12, 0.84, -0.04, 8), '#37573d'), part(cyl(0.012, 0.014, 0.07, -0.12, 0.975, -0.04, 6), '#37573d'),
    part(cyl(0.032, 0.026, 0.11, 0.13, 0.8, 0.08, 8), '#b9d2da')]);
  add('parasol', [
    part(cyl(0.022, 0.025, 2.35, 0, 1.17, 0), steel),
    part(cyl(0.24, 0.28, 0.07, 0, 0.035, 0, 10), metal),
    ...gores(part, 1.2, 2.06, 2.47, 8, ['#ffffff', TINT], ['#e9e2d0', FIXED]),
    part(cyl(0.012, 0.02, 0.1, 0, 2.5, 0), steel),
  ]);
  add('bench', [
    ...[-0.16, 0, 0.16].map((z) => part(box(1.7, 0.035, 0.13, 0, 0.462, z - 0.05), wood, { tex: 'wood' })),
    ...[0.66, 0.84].map((y) => part(box(1.7, 0.12, 0.03, 0, y, -0.31 - (y - 0.66) * 0.18), wood, { tex: 'wood' })),
    ...[-0.75, 0.75].flatMap((x) => [part(box(0.05, 0.46, 0.05, x, 0.23, 0.12), metal), part(rod([x, 0, -0.24], [x, 0.93, -0.36], 0.026), metal), part(box(0.05, 0.04, 0.42, x, 0.43, -0.05), metal)]),
  ]);
  // bus shelter, open towards +z
  add('shelter', [
    ...[[-1.55, -0.6], [1.55, -0.6], [-1.55, 0.55], [1.55, 0.55]].map(([x, z]) => part(box(0.07, 2.45, 0.07, x, 1.22, z), metal)),
    part(box(3.35, 0.09, 1.45, 0, 2.5, -0.02), '#3a4046'), part(box(3.3, 0.03, 1.4, 0, 2.44, -0.02), steel),
    part(box(3.1, 0.75, 0.025, 0, 0.72, -0.62), '#46606a'), part(box(3.1, 0.05, 0.05, 0, 1.12, -0.62), steel),
    part(box(3.1, 0.05, 0.05, 0, 2.02, -0.62), steel), ...[-0.52, 0.52].map((x) => part(box(0.04, 1.3, 0.04, x, 1.75, -0.62), steel)),
    part(box(0.8, 1.15, 0.05, -1.1, 1.55, -0.57), '#dfe8ee', { code: LAMP }),
    part(box(2.0, 0.045, 0.34, 0.35, 0.47, -0.36), wood, { tex: 'wood' }),
    part(box(0.05, 0.47, 0.05, -0.55, 0.23, -0.36), metal), part(box(0.05, 0.47, 0.05, 1.25, 0.23, -0.36), metal),
    part(cyl(0.03, 0.03, 2.7, 1.95, 1.35, 0.5), steel),
    part(cyl(0.24, 0.24, 0.04, 0, 0, 0, 18).rotateX(Math.PI / 2).translate(1.95, 2.75, 0.5), '#1f5fa8'),
    part(box(0.3, 0.42, 0.03, 1.95, 1.75, 0.5), white),
  ], [[-1.8, -0.2, -1], [2.3, 3.1, 1]]);
  // market stall: customers stand at +z, the seller behind at -z
  const goods = [];
  const fruit = ['#c8321e', '#e8891a', '#d9b21f', '#6c8a2c', '#8a2846'];
  for (let i = 0; i < 5; i++) {
    const x = -0.68 + i * 0.34;
    goods.push(part(box(0.3, 0.09, 0.5, x, 0.99, 0.05), '#9c7448', { tex: 'wood' }));
    for (let j = 0; j < 9; j++) goods.push(part(ball(0.048, x - 0.09 + (j % 3) * 0.09, 1.055 + (j === 4 ? 0.04 : 0), -0.1 + Math.floor(j / 3) * 0.12, 6, 4), fruit[i]));
  }
  add('stall', [
    part(box(1.8, 0.05, 0.75, 0, 0.92, 0.02), wood, { tex: 'wood' }),
    part(box(1.76, 0.82, 0.04, 0, 0.48, 0.37), '#ffffff', { code: TINT, tex: 'cloth' }),
    ...[[-0.86, -0.3], [0.86, -0.3], [-0.86, 0.34], [0.86, 0.34]].map(([x, z]) => part(box(0.05, 0.92, 0.05, x, 0.46, z), darkWood)),
    ...[-0.95, 0.95].map((x) => part(cyl(0.022, 0.022, 2.3, x, 1.15, -0.42), steel)),
    ...[0, 1, 2, 3, 4, 5, 6].map((i) => {
      const g = new THREE.PlaneGeometry(0.29, 1.15, 1, 1).rotateX(-Math.PI / 2 + 0.2).translate(-0.87 + i * 0.29, 2.28, 0.05);
      return part(g, i % 2 ? '#f1ece0' : '#ffffff', { code: i % 2 ? FIXED : TINT, tex: 'cloth' });
    }),
    ...goods,
  ]);
  // Japanese street-food cart with curtain and paper lanterns
  add('yatai', [
    part(box(1.75, 0.66, 0.62, 0, 0.62, 0), wood, { tex: 'wood' }),
    part(box(1.95, 0.05, 0.82, 0, 0.97, 0.05), '#a9784a', { tex: 'wood' }),
    ...[-0.62, 0.62].flatMap((x) => [part(new THREE.TorusGeometry(0.24, 0.035, 6, 14).rotateY(Math.PI / 2).translate(x * 1.45, 0.28, 0), metal), part(rod([x, 0.3, 0], [x * 1.45, 0.28, 0], 0.02), metal)]),
    ...[[-0.86, -0.3], [0.86, -0.3], [-0.86, 0.3], [0.86, 0.3]].map(([x, z]) => part(box(0.055, 1.25, 0.055, x, 1.6, z), darkWood)),
    part(box(2.15, 0.07, 1.0, 0, 2.27, 0.02), '#4a2f1d', { tex: 'wood' }),
    part(box(1.95, 0.1, 0.7, 0, 2.34, 0), '#2e2622'),
    ...[0, 1, 2, 3, 4].map((i) => part(new THREE.PlaneGeometry(0.32, 0.36).translate(-0.68 + i * 0.34, 2.06, 0.46), '#ffffff', { code: TINT, tex: 'cloth' })),
    ...[-1.02, 1.02].flatMap((x) => [part(new THREE.SphereGeometry(0.15, 10, 8).scale(1, 1.3, 1).translate(x, 1.93, 0.42), '#ff6a3a', { code: LAMP }), part(cyl(0.07, 0.07, 0.04, x, 2.14, 0.42), metal), part(cyl(0.07, 0.07, 0.04, x, 1.72, 0.42), metal)]),
    ...[-0.5, -0.1, 0.3].map((x) => part(cyl(0.09, 0.07, 0.08, x, 1.04, 0.1, 10), white)),
    part(cyl(0.16, 0.16, 0.2, 0.62, 1.09, -0.02, 12), steel),
  ]);
  // ice-cream / hot-dog barrow
  add('cart', [
    part(box(1.25, 0.6, 0.66, 0, 0.66, 0), white), part(box(1.27, 0.13, 0.68, 0, 0.78, 0), '#ffffff', { code: TINT }),
    part(box(1.3, 0.04, 0.7, 0, 0.98, 0), steel),
    ...[-0.4, 0.4].flatMap((x) => [part(new THREE.TorusGeometry(0.2, 0.04, 6, 14).translate(x, 0.24, 0.35), metal), part(new THREE.TorusGeometry(0.2, 0.04, 6, 14).translate(x, 0.24, -0.35), metal)]),
    part(cyl(0.02, 0.02, 1.25, -0.45, 1.6, -0.15), steel),
    ...gores(part, 0.9, 2.1, 2.45, 8, ['#ffffff', TINT], ['#f4f0e6', FIXED], -0.45, -0.15),
    part(cyl(0.11, 0.11, 0.14, 0.25, 1.07, 0, 10), steel), part(cyl(0.09, 0.09, 0.1, -0.05, 1.05, 0.05, 10), steel),
  ]);
  add('towel', [
    part(box(0.95, 0.012, 1.85, 0, 0.008, 0.2), '#ffffff', { code: TINT, tex: 'cloth' }),
    part(box(0.95, 0.014, 0.16, 0, 0.009, -0.5), white, { tex: 'cloth' }), part(box(0.95, 0.014, 0.16, 0, 0.009, 0.92), white, { tex: 'cloth' }),
  ]);
  add('cooler', [part(box(0.45, 0.28, 0.3, 0, 0.14, 0), '#ffffff', { code: TINT }), part(box(0.47, 0.06, 0.32, 0, 0.31, 0), white)]);
  add('bucket', [part(cyl(0.16, 0.13, 0.3, 0, 0.15, 0, 12), '#4d6d88'), part(box(0.34, 0.03, 0.22, 0.5, 0.11, -0.05), '#2f5d46'), part(box(0.3, 0.1, 0.18, 0.5, 0.05, -0.05), '#2f5d46')]);
  // vegetable beds, 2.2 x 1.5: tilled earth with leafy heads and a few staked plants
  const bed = [];
  let seed = 3;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const greens = ['#4f7a2a', '#6b9138', '#3f6b2e', '#789a42'];
  for (let row = 0; row < 3; row++) {
    const x = -0.55 + row * 0.55;
    bed.push(part(soft(0.4, 0.13, 2.2, 0.064, x, 0.005, 0, { crumple: 0.014 }), '#6b4d34', { tex: 'cloth' }));
    for (let i = 0; i < 8; i++) {
      const px = x + (rnd() - 0.5) * 0.07, pz = -0.95 + i * 0.27 + (rnd() - 0.5) * 0.05, size = 0.75 + rnd() * 0.5;
      const hex = greens[(row * 2 + (i > 5 ? 1 : 0)) % greens.length];
      for (let j = 0; j < 7; j++) {
        const tilt = j < 4 ? 0.95 + rnd() * 0.35 : 0.25 + rnd() * 0.45;
        const one = leaf(0.085 * size, (j < 4 ? 0.15 : 0.13) * size).rotateX(tilt).rotateY(j * 1.62 + rnd() * 0.7);
        bed.push(part(one.translate(px, 0.065, pz), hex));
      }
    }
  }
  for (let i = 0; i < 4; i++) {
    const z = -0.8 + i * 0.52;
    bed.push(part(rod([0.83, 0, z], [0.83, 0.85, z], 0.012), '#8a6a44', { tex: 'wood' }));
    for (let j = 0; j < 22; j++) {
      const one = leaf(0.07, 0.11).rotateX(1.2 + rnd() * 0.7).rotateY(rnd() * 6.3);
      bed.push(part(one.translate(0.83 + (rnd() - 0.5) * 0.14, 0.14 + rnd() * 0.66, z + (rnd() - 0.5) * 0.16), greens[j % 4]));
      if (j % 7 === 3) bed.push(part(ball(0.026, 0.83 + (rnd() - 0.5) * 0.15, 0.25 + rnd() * 0.45, z + (rnd() - 0.5) * 0.15, 6, 4), '#b8321f'));
    }
  }
  add('garden', bed);

  /* ---------- held and worn, placed on attachment slots ---------- */
  // umbrella over the left hand, leaning towards the head
  add('umbrella', [
    part(rod([0, -0.06, 0], [-0.06, 0.82, -0.05], 0.009), metal, { slot: SLOT.HAND_L }),
    part(cyl(0.018, 0.018, 0.11, 0, -0.04, 0), darkWood, { slot: SLOT.HAND_L }),
    ...gores(part, 0.56, 0.66, 0.86, 8, ['#ffffff', TINT], ['#f4f4f4', TINT], -0.065, -0.055, { slot: SLOT.HAND_L }),
    part(rod([-0.065, 0.84, -0.055], [-0.07, 0.92, -0.06], 0.007), metal, { slot: SLOT.HAND_L }),
  ]);
  add('camera', [
    part(box(0.13, 0.085, 0.055, 0.085, 0.035, 0.02), '#17181a', { slot: SLOT.HAND_R }),
    part(cyl(0.031, 0.033, 0.07, 0, 0, 0, 12).rotateX(Math.PI / 2).translate(0.085, 0.032, 0.08), '#111214', { slot: SLOT.HAND_R }),
    part(box(0.035, 0.025, 0.03, 0.085, 0.09, 0.02), '#17181a', { slot: SLOT.HAND_R }),
  ]);
  add('phone', [part(box(0.07, 0.14, 0.012, 0.03, 0.06, 0.045), '#101114', { slot: SLOT.HAND_R })]);
  // a long rod from the right hand out over the water, with its line
  const tip = [0.04, 1.55, 2.3];
  add('rod', [
    part(rod([0.05, -0.12, -0.18], tip, 0.011, 4), '#1d2a22', { slot: SLOT.HAND_R }),
    part(cyl(0.035, 0.035, 0.03, 0.03, 0.0, 0.03, 8).rotateZ(Math.PI / 2), steel, { slot: SLOT.HAND_R }),
    part(rod(tip, [0.04, -1.7, 3.0], 0.0025, 3), '#cfd6da', { slot: SLOT.HAND_R }),
  ], [[-1, -1, -1], [1, 3, 3.2]]);
  add('hoe', [
    part(rod([-0.06, 0.16, -0.14], [0.05, -0.68, 0.55], 0.016), wood, { slot: SLOT.HAND_R, tex: 'wood' }),
    part(box(0.18, 0.025, 0.11, 0.055, -0.7, 0.58), '#585c60', { slot: SLOT.HAND_R }),
  ]);
  // a soft carrier bag, narrower at the mouth
  const carrier = new THREE.CylinderGeometry(0.13, 0.17, 0.29, 4, 3, true).rotateY(Math.PI / 4);
  const at = carrier.attributes.position;
  for (let i = 0; i < at.count; i++) {
    const y = at.getY(i), crease = Math.sin(at.getX(i) * 57 + y * 31) * Math.sin(at.getZ(i) * 43 - y * 23);
    at.setXYZ(i, at.getX(i) * (0.34 + crease * 0.09), y, at.getZ(i) * (1 + crease * 0.06));
  }
  carrier.computeVertexNormals();
  add('shopping', [
    part(carrier.translate(-0.035, -0.26, 0.02), '#ffffff', { slot: SLOT.HAND_R, code: TINT, tex: 'cloth' }),
    ...[-0.012, -0.058].flatMap((x) => [
      part(rod([x, -0.115, -0.045], [-0.015, 0, 0.0], 0.005), '#3a302a', { slot: SLOT.HAND_R }),
      part(rod([x, -0.115, 0.085], [-0.015, 0, 0.0], 0.005), '#3a302a', { slot: SLOT.HAND_R }),
    ]),
  ]);
  // shoulder bag under the right arm, its strap over the shoulder
  add('satchel', [
    part(soft(0.085, 0.19, 0.27, 0.038, -0.21, 0.06, -0.015, { taper: 0.14 }), '#ffffff', { slot: SLOT.HIP, code: TINT, tex: 'cloth' }),
    part(soft(0.092, 0.075, 0.275, 0.03, -0.212, 0.125, -0.015, { n: 4 }), '#d0d0d0', { slot: SLOT.HIP, code: TINT, tex: 'cloth' }),
    part(rod([-0.205, 0.15, 0.03], [-0.165, 0.45, 0.055], 0.008), '#2c2420', { slot: SLOT.HIP }),
    part(rod([-0.165, 0.45, 0.055], [-0.11, 0.478, -0.07], 0.008), '#2c2420', { slot: SLOT.HIP }),
    part(rod([-0.11, 0.478, -0.07], [-0.2, 0.15, -0.09], 0.008), '#2c2420', { slot: SLOT.HIP }),
  ]);
  add('backpack', [
    part(soft(0.3, 0.41, 0.16, 0.07, 0, -0.08, -0.178, { taper: 0.22, crumple: 0.006, n: 8 }), '#ffffff', { slot: SLOT.BACK, code: TINT, tex: 'cloth' }),
    part(soft(0.23, 0.18, 0.07, 0.032, 0, -0.17, -0.262, { n: 5 }), '#c8c8c8', { slot: SLOT.BACK, code: TINT, tex: 'cloth' }),
    part(soft(0.25, 0.012, 0.01, 0.004, 0, -0.035, -0.258, { n: 2, crumple: 0 }), '#15171a', { slot: SLOT.BACK }),
    part(new THREE.TorusGeometry(0.035, 0.009, 5, 10, Math.PI).translate(0, 0.12, -0.165), '#22262a', { slot: SLOT.BACK }),
    ...[-0.095, 0.095].flatMap((x) => [
      part(rod([x, 0.08, -0.14], [x, 0.138, -0.035], 0.017), '#22262a', { slot: SLOT.BACK }),
      part(rod([x, 0.138, -0.035], [x * 1.08, 0.02, 0.125], 0.016), '#22262a', { slot: SLOT.BACK }),
      part(rod([x * 1.08, 0.02, 0.125], [x * 1.5, -0.21, 0.02], 0.014), '#22262a', { slot: SLOT.BACK }),
    ]),
  ]);
  // knitted scarf around the neck, one end hanging in front
  add('scarf', [
    part(new THREE.TorusGeometry(0.074, 0.034, 8, 18).rotateX(Math.PI / 2 - 0.2).scale(1, 1.3, 1.1).translate(0, 0.158, -0.032), '#ffffff', { slot: SLOT.BACK, code: TINT, tex: 'cloth' }),
    part(soft(0.07, 0.23, 0.03, 0.014, 0.04, 0.035, 0.098, { crumple: 0.006 }).rotateX(0.02), '#ffffff', { slot: SLOT.BACK, code: TINT, tex: 'cloth' }),
  ]);
  // hats are modelled around a unit head and scaled to each person
  const dome = (r, sy, theta = Math.PI / 2) => new THREE.SphereGeometry(r, 14, 7, 0, Math.PI * 2, 0, theta).scale(1, sy, 1);
  add('beanie', [
    part(dome(1, 1), '#ffffff', { slot: SLOT.HEAD, code: TINT, tex: 'cloth' }),
    part(new THREE.CylinderGeometry(1.035, 1.035, 0.28, 14, 1, true).translate(0, 0.1, 0), '#b8b8b8', { slot: SLOT.HEAD, code: TINT, tex: 'cloth' }),
  ]);
  add('sunhat', [
    part(dome(0.96, 0.85).translate(0, 0.25, 0), '#d9c28c', { slot: SLOT.HEAD, tex: 'wicker' }),
    part(new THREE.CylinderGeometry(0.96, 0.98, 0.22, 16, 1, true).translate(0, 0.19, 0), '#ffffff', { slot: SLOT.HEAD, code: TINT, tex: 'cloth' }),
    part(new THREE.CylinderGeometry(1.0, 1.6, 0.14, 20, 1, true).translate(0, 0.08, 0), '#d9c28c', { slot: SLOT.HEAD, tex: 'wicker' }),
  ]);
  add('cap', [
    part(dome(1, 0.9).translate(0, 0.08, 0), '#ffffff', { slot: SLOT.HEAD, code: TINT, tex: 'cloth' }),
    part(soft(1.2, 0.09, 0.85, 0.04, 0, 0.13, 1.18, { crumple: 0, n: 4 }), '#ffffff', { slot: SLOT.HEAD, code: TINT, tex: 'cloth' }),
  ]);
  add('helmet', [
    part(dome(1.08, 0.95).scale(1, 1, 1.15).translate(0, 0.08, -0.05), '#ffffff', { slot: SLOT.HEAD, code: TINT }),
    ...[-0.45, 0, 0.45].map((x) => part(new THREE.TorusGeometry(1.0, 0.07, 4, 16, Math.PI).rotateY(Math.PI / 2).scale(1, 1.02, 1.2).translate(x, 0.12, -0.05), '#22252a', { slot: SLOT.HEAD })),
  ]);

  /* ---------- bicycle ---------- */
  const { bb, front, rear, saddle, grip, wheel } = BIKE;
  const seatPost = [0, saddle[1] - 0.03, saddle[2] + 0.02], head = [0, 0.82, 0.36], headLow = [0, 0.66, 0.42];
  const frame = (a, b, r = 0.017) => part(rod(a, b, r), '#ffffff', { code: TINT });
  const wheelParts = (c, slot) => {
    const out = [
      part(new THREE.TorusGeometry(wheel - 0.02, 0.022, 6, 28).rotateY(Math.PI / 2).translate(...c), '#141414', { slot }),
      part(new THREE.TorusGeometry(wheel - 0.05, 0.009, 4, 28).rotateY(Math.PI / 2).translate(...c), steel, { slot }),
    ];
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI, dy = Math.cos(a) * (wheel - 0.05), dz = Math.sin(a) * (wheel - 0.05);
      out.push(part(rod([c[0], c[1] - dy, c[2] - dz], [c[0], c[1] + dy, c[2] + dz], 0.0025, 3), steel, { slot }));
    }
    return out;
  };
  add('bike', [
    frame(bb, seatPost), frame(bb, headLow), frame(seatPost, head), frame(head, headLow, 0.022),
    frame(bb, [0.05, rear[1], rear[2]], 0.012), frame(bb, [-0.05, rear[1], rear[2]], 0.012),
    frame([0, 0.78, saddle[2] + 0.04], [0.05, rear[1], rear[2]], 0.011), frame([0, 0.78, saddle[2] + 0.04], [-0.05, rear[1], rear[2]], 0.011),
    frame(headLow, [0.045, front[1], front[2]], 0.013), frame(headLow, [-0.045, front[1], front[2]], 0.013),
    part(rod(head, [0, grip[1] - 0.02, grip[2] - 0.03], 0.013), metal),
    part(rod([-grip[0] - 0.05, grip[1], grip[2]], [grip[0] + 0.05, grip[1], grip[2]], 0.013), metal),
    ...[-1, 1].map((s) => part(rod([s * (grip[0] - 0.03), grip[1], grip[2]], [s * (grip[0] + 0.05), grip[1], grip[2]], 0.019), '#161616')),
    part(box(0.12, 0.04, 0.26, saddle[0], saddle[1] + 0.005, saddle[2]), '#1a1718'),
    part(box(0.05, 0.035, 0.1, saddle[0], saddle[1] - 0.005, saddle[2] + 0.15), '#1a1718'),
    ...wheelParts(front, SLOT.WHEEL_F), ...wheelParts(rear, SLOT.WHEEL_R),
    part(new THREE.TorusGeometry(0.095, 0.008, 4, 20).rotateY(Math.PI / 2).translate(0.06, bb[1], bb[2]), steel, { slot: SLOT.CRANK }),
    part(rod([0.075, bb[1], bb[2]], [0.085, bb[1] + BIKE.crank, bb[2]], 0.011), metal, { slot: SLOT.CRANK }),
    part(rod([-0.075, bb[1], bb[2]], [-0.085, bb[1] - BIKE.crank, bb[2]], 0.011), metal, { slot: SLOT.CRANK }),
    part(box(0.09, 0.022, 0.07, 0, 0, 0), '#222222', { slot: SLOT.PEDAL_L }),
    part(box(0.09, 0.022, 0.07, 0, 0, 0), '#222222', { slot: SLOT.PEDAL_R }),
  ]);
  return list;
}

/* ================================= material ================================ */
function makeMaterial(atlas, pose, rows) {
  const who = new THREE.DataTexture(new Float32Array(MAX_INSTANCES * 4 * 4), MAX_INSTANCES, 4, THREE.RGBAFormat, THREE.FloatType);
  who.needsUpdate = true;
  const uniforms = {
    uPose: { value: pose }, uWho: { value: who }, uCell: { value: new THREE.Vector2(1 / COLS, 1 / rows) },
    uNight: { value: 0 }, uWet: { value: 0 }, uSnow: { value: 0 },
  };
  const vertexPars = /* glsl */`
    attribute vec4 bones; attribute vec4 weights; attribute vec4 paint;
    uniform highp sampler2D uPose; uniform highp sampler2D uWho;
    vec4 pr0, pr1, pr2;
    void addBone(float pose, float slot, float w) {
      int p = int(pose + .5);
      int x = (p % ${PER_ROW}) * ${SLOTS * 3} + int(slot + .5) * 3, y = p / ${PER_ROW};
      pr0 += w * texelFetch(uPose, ivec2(x, y), 0);
      pr1 += w * texelFetch(uPose, ivec2(x + 1, y), 0);
      pr2 += w * texelFetch(uPose, ivec2(x + 2, y), 0);
    }`;
  const vertexPose = /* glsl */`
    #include <batching_vertex>
    #ifdef USE_BATCHING
      int who = int(getIndirectIndex(gl_DrawID));
    #else
      int who = 0;
    #endif
    vec4 anim = texelFetch(uWho, ivec2(who, 0), 0);
    vec4 fit = texelFetch(uWho, ivec2(who, 3), 0);
    pr0 = vec4(0.); pr1 = vec4(0.); pr2 = vec4(0.);
    for (int i = 0; i < 4; i++) {
      float w = weights[i];
      if (w > 0.) {
        addBone(anim.x, bones[i], w * (1. - anim.z));
        if (anim.z > 0.) addBone(anim.y, bones[i], w * anim.z);
      }
    }
    float zoff = texelFetch(uWho, ivec2(who, 2), 0).a;
    vec3 shaped = position * fit.xyz + vec3(0., fit.w, zoff);`;
  const begin = 'vec3 transformed = vec3(dot(pr0, vec4(shaped, 1.)), dot(pr1, vec4(shaped, 1.)), dot(pr2, vec4(shaped, 1.)));';

  const material = new THREE.MeshStandardMaterial({ map: atlas, roughness: 0.85, alphaTest: 0.45, alphaToCoverage: true, side: THREE.DoubleSide, envMapIntensity: 1.1 });
  material.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
        ${vertexPars}
        flat varying float vCode; flat varying vec3 vTop; flat varying vec3 vBottom; flat varying float vGlow; flat varying float vSkin; varying vec3 vPaint;`)
      .replace('#include <batching_vertex>', `${vertexPose}
        vec4 tintA = texelFetch(uWho, ivec2(who, 1), 0);
        vTop = tintA.rgb; vGlow = tintA.a; vSkin = anim.w; vBottom = texelFetch(uWho, ivec2(who, 2), 0).rgb;
        vCode = floor(paint.a * 255. + .5); vPaint = paint.rgb * paint.rgb;`)
      .replace('#include <beginnormal_vertex>', `
        vec3 bent = normal / fit.xyz;
        vec3 objectNormal = normalize(vec3(dot(pr0.xyz, bent), dot(pr1.xyz, bent), dot(pr2.xyz, bent)));`)
      .replace('#include <begin_vertex>', begin);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform vec2 uCell; uniform float uNight, uWet, uSnow;
        flat varying float vCode; flat varying vec3 vTop; flat varying vec3 vBottom; flat varying float vGlow; flat varying float vSkin; varying vec3 vPaint;`)
      .replace('#include <map_fragment>', `
        int code = int(vCode + .5);
        vec4 texel = texture2D(map, vMapUv);
        vec2 corner = floor(vMapUv / uCell) * uCell, inner = (vMapUv - corner) / uCell;
        // 0..1 tans, 1..2 goes on to a deep brown without turning orange
        vec3 tan_ = mix(vec3(1.), vec3(.74, .6, .5), min(vSkin, 1.)) * (1. - .56 * clamp(vSkin - 1., 0., 1.));
        if (code == 0) texel.rgb *= tan_;
        if (code == 1 || code == 2) {
          // cloth (not skin) takes this person's own shade
          float cloth = texture2D(map, corner + vec2(.75 + inner.x * .5, inner.y * .5) * uCell).g;
          texel.rgb *= mix(tan_, code == 1 ? vTop : vBottom, cloth);
        } else if (code == 3) {
          texel.a = pow(texture2D(map, corner + (inner + vec2(.25, 0.)) * uCell).g, .3); // thin strands stay visible
        }
        diffuseColor *= texel;
        if (code == 8) diffuseColor.rgb = mix(vTop, vBottom, texel.r) * texel.g * vPaint; // printed cloth
        else if (code >= 4) diffuseColor.rgb *= vPaint * (code == 5 ? vTop : code == 7 ? vBottom : vec3(1.));
        diffuseColor.rgb *= 1. - .22 * uWet;`)
      .replace('#include <roughnessmap_fragment>', `
        float roughnessFactor = code >= 4 && code != 8 ? .62 : code == 3 ? .6 : .84;
        roughnessFactor = mix(roughnessFactor, .42, uWet * .7);`)
      .replace('#include <emissivemap_fragment>', `
        // shop windows and street lamps spill warm light over people after dark
        totalEmissiveRadiance += diffuseColor.rgb * uNight * vGlow * vec3(1., .74, .5);
        if (code == 6) totalEmissiveRadiance += diffuseColor.rgb * (.15 + uNight * 2.6);`)
      .replace('#include <lights_physical_fragment>', `
        {
          float up = smoothstep(.55, .95, inverseTransformDirection(normal, viewMatrix).y);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.8, .84, .9), uSnow * up * (code >= 4 && code != 8 ? .75 : .2));
        }
        #include <lights_physical_fragment>`);
  };
  material.customProgramCacheKey = () => 'people';

  const depth = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide });
  depth.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>\n${vertexPars}`)
      .replace('#include <batching_vertex>', vertexPose)
      .replace('#include <begin_vertex>', begin);
  };
  depth.customProgramCacheKey = () => 'people-depth';
  return { material, depth, uniforms, who };
}

/* =================================== load ================================== */
const rest = () => new Promise((r) => setTimeout(r));
let container = null;

// cast: avatar ids; motions: extra clips beyond the everyday ones; wear: garment names;
// props are all built (they are small).
export async function loadPeople({ cast = CLASSIC_CAST, motions: extra = [], wear = [] } = {}) {
  container ||= readPeople();
  const all = await container;
  const chosen = cast.map((id) => all.avatars.find((a) => a.id === id)).filter(Boolean);
  const people = { ...all, avatars: chosen };
  const { texture: atlas, rows, palette } = await atlasTexture(chosen);
  const baked = await bake(people, extra, rest);
  const geometries = [];
  const keep = (g) => geometries.push(g) - 1;
  const part = propBuilder(palette, rows);
  const avatars = [];
  for (const [i, a] of chosen.entries()) {
    const lods = avatarGeometry(all, a, i, rows);
    const wears = {};
    for (const [name, list] of Object.entries(garments(wear, a, lods, palette, rows))) wears[name] = list.map((g) => keep(withReach(g, [-1.15, -0.25, -1.15], [1.15, 2.5, 1.15])));
    avatars.push({ id: a.id, sex: a.sex, tags: a.tags, height: a.height, headBox: a.headBox, anim: baked.poses[i], lods: lods.map(keep), wears });
    await rest();
  }
  const props_ = {};
  const shapes = { part, box, cyl, ball, soft, leaf, rod, gores, merge: mergeGeometries, FIXED, TINT, TINT2, LAMP, SLOT };
  for (const [name, g] of Object.entries(props(part))) props_[name] = keep(g);
  for (const [name, [list, reach]] of Object.entries(localProps(shapes))) props_[name] = keep(withReach(mergeGeometries(list), ...(reach || [[-1.3, -0.2, -1.3], [1.3, 2.8, 1.3]])));
  const made = makeMaterial(atlas, baked.texture, rows);
  const dispose = () => {
    for (const g of geometries) g.dispose();
    atlas.dispose(); baked.texture.dispose(); made.who.dispose(); made.material.dispose(); made.depth.dispose();
  };
  return { avatars, props: props_, geometries, dispose, ...made };
}
