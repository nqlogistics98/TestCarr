import * as THREE from 'three';
import { roadX, roadY } from './road.js';

// Film cameras for the drive. Every shot is described relative to the road (metres ahead of the car,
// metres from the centre line, metres above the tarmac), so it follows bends and hills and survives
// the world being re-centred. All positions stay inside the corridor the scenery leaves clear.

export const SHOT_NAMES = ['Tự động', 'Bám đuôi', 'Mũi xe', 'Flycam', 'Ngang hông', 'Sát mặt đường', 'Ven đường'];
export const SHOT = { AUTO: 0, CHASE: 1, HOOD: 2, DRONE: 3, SIDE: 4, LOW: 5, ROADSIDE: 6 };

const EDGE = 7.15;                       // half road width plus the strip inside the marker posts
// Traffic drives 1.75 and 5.25 m either side of the centre; these strips between the lanes stay empty,
// so a camera standing in one can never be driven through.
const CENTRE = 0, BETWEEN = 3.5;
const PROGRAMME = [1, 6, 4, 1, 5, 3, 2, 6, 1, 4, 3, 5];
const LENGTH = [0, 14, 9, 13, 10, 9, 30]; // seconds; the roadside shot ends when the car has gone by
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const smooth = (t) => t * t * (3 - 2 * t);
const wobble = (t) => Math.sin(t * 1.31) * 0.5 + Math.sin(t * 2.93 + 1) * 0.3 + Math.sin(t * 6.7 + 2) * 0.2;
const near = new THREE.Vector3(), far = new THREE.Vector3(), inverse = new THREE.Quaternion();
// the car the shots were framed for: a player vehicle of another size moves them out or in
const SEDAN = { length: 4.6, height: 1.25, chase: null, hood: [0, 1.07, -1.42] };

// critically damped follow of one number
class Spring {
  constructor() { this.x = 0; this.v = 0; }
  snap(x) { this.x = x; this.v = 0; return x; }
  to(target, rate, dt) {
    const e = Math.exp(-rate * dt), d = this.x - target, j = (this.v + d * rate) * dt;
    this.x = target + (d + j) * e;
    this.v = (this.v - j * rate) * e;
    return this.x;
  }
}

export class CineCamera {
  constructor(camera) {
    this.camera = camera;
    this.mode = SHOT.AUTO;
    this.shot = SHOT.CHASE;
    this.age = 0;
    this.time = 0;
    this.step = 0;
    this.cut = true;
    this.spring = { ds: new Spring(), d: new Spring(), h: new Spring(), lds: new Spring(), ld: new Spring(), lh: new Spring(), fov: new Spring(), lift: new Spring() };
    this.pass = null;
    this.side = 1;
    this.take = 0;
    this.lastSpeed = null;
    this.blocked = 0;
    this.pos = new THREE.Vector3();
    this.aim = new THREE.Vector3();
  }

  setMode(mode) {
    if (mode === this.mode) return;
    this.mode = mode;
    this.begin(mode || SHOT.CHASE);
    this.step = 0;
  }

  // call after a map change so the next frame is a clean cut
  reset() { this.cut = true; this.pass = null; this.lastSpeed = null; }

  begin(shot) {
    if (shot === SHOT.SIDE || shot === SHOT.ROADSIDE || shot === SHOT.DRONE) this.side = -this.side;
    this.shot = shot;
    this.age = 0;
    this.cut = true;
    this.pass = null;
    this.blocked = 0;
    this.take++;
  }

  next() {
    if (this.mode) return this.begin(this.mode);
    this.step = (this.step + 1) % PROGRAMME.length;
    this.begin(PROGRAMME[this.step]);
  }

  // Where the current shot wants to be, road-relative: [ahead, lateral, height] for eye and target.
  plan(c) {
    const { s, lane, keep, speed } = c;
    const t = this.time, a = this.age, odd = this.take % 2;
    const v = c.vehicle || SEDAN, long = Math.max(0, v.length - 4.6), tall = Math.max(0, v.height - 1.35);
    // narrow roads bring the verge and the middle of the road in with them
    const edge = c.half ? Math.min(EDGE, c.half + 0.15) : EDGE, between = c.half ? Math.min(BETWEEN, c.half * 0.5) : BETWEEN;
    switch (this.shot) {
      case SHOT.DRONE: {
        // alternate between a high crane view and a slow low orbit
        if (odd) {
          // high enough to clear gates, arches and overhead wires
          return {
            eye: [-17 - long + 5 * Math.sin(t * 0.13), clamp(lane + 3.5 * Math.sin(t * 0.17), -edge, edge), 15 + tall + 0.9 * Math.sin(t * 0.11)],
            look: [11, lane * 0.6, 0.2], fov: 44, follow: 2.2,
          };
        }
        const ang = -2.55 + a * 0.19 * this.side;
        return {
          eye: [(8.8 + long) * Math.cos(ang), clamp(lane + (8.8 + long) * Math.sin(ang), Math.max(-5.2, -edge + 0.2), Math.min(5.2, edge - 0.2)), 2.9 + tall + 1.2 * Math.sin(a * 0.21)],
          look: [0.4, lane, 0.6 + tall * 0.6], fov: 40, follow: 5,
        };
      }
      case SHOT.SIDE: {
        // tracking shot: from the verge when that lane is free, else from between the oncoming lanes
        const d = this.side > 0 ? keep * edge : -keep * between;
        const drift = smooth(clamp(a / LENGTH[4], 0, 1));
        return {
          eye: [(odd ? 1 : -1) * (2.6 - 4.2 * drift), d, 0.78 + 0.35 * drift + tall * 0.7], look: [0.15, lane, 0.62 + tall * 0.6],
          fov: clamp(36 * Math.max(1, v.length / 4.6) * Math.max(1, 5 / Math.max(2.2, Math.abs(d - lane))), 36, 72), follow: 7,
        };
      }
      case SHOT.LOW: {
        const drift = smooth(clamp(a / LENGTH[5], 0, 1));
        // front three quarter from the centre line, then rear three quarter from the other side
        return odd ? {
          eye: [6.9 + long * 0.8 - 1.3 * drift, keep * (CENTRE + 0.15 * drift), 0.42 + 0.12 * drift], look: [-0.3, lane, 0.62 + tall * 0.6], fov: 40, follow: 6,
        } : {
          eye: [-6.2 - long * 0.8 + 0.8 * drift, keep * (between - 0.15 * drift), 0.48 + 0.16 * drift], look: [1.6, lane, 0.66 + tall * 0.6], fov: 42, follow: 6,
        };
      }
      case SHOT.ROADSIDE: {
        if (!this.pass) {
          this.pass = { s: s + Math.max(55, speed * 4.5), d: keep * this.side * edge, h: (this.take % 3 === 0 ? 2.3 : 0.62 + (this.take % 2) * 0.5) + tall * 0.7 };
        }
        const p = this.pass, gap = p.s - s;
        const dist = Math.hypot(gap, p.d - lane, p.h - 0.7);
        return {
          // the take ends as the car arrives: following it past the lens would whip the view round
          eye: [gap, p.d, p.h], look: [0.3, lane, 0.6 + tall * 0.6],
          fov: clamp((2 * Math.atan(Math.max(2.7, v.length * 0.6) / dist) * 180) / Math.PI, 17, 50), follow: 14, fixed: true,
          done: gap < 5 + long || gap > 300,
        };
      }
      default: { // chase: low behind the car, breathing gently in and out
        const breathe = Math.sin(t * 0.21);
        const back = v.chase ? v.chase[0] : 8.6 + (v.length - 4.6) * 0.75 + tall * 1.6;
        const up = v.chase ? v.chase[1] : 2.12 + tall * 0.85;
        return {
          eye: [-back - 0.7 * breathe - this.surge, lane + 0.55 * Math.sin(t * 0.13), up + 0.22 * Math.sin(t * 0.17 + 1)],
          look: [5.5, lane, 0.82 + tall * 0.5], fov: 46, follow: 4.2,
        };
      }
    }
  }

  // True while the shot needs the car to stay in the inside lane (the camera stands on the verge).
  get wantsInnerLane() { return this.shot === SHOT.ROADSIDE || (this.shot === SHOT.SIDE && this.side > 0); }

  // Does another road user sit in the camera's place or across the view of the car?
  obstruction(eye, target, list) {
    let top = 0;
    for (const item of list) {
      const o = item.group || item;
      if (Math.abs(o.position.z - eye.z) > 60 && Math.abs(o.position.z - target.z) > 60) continue;
      const box = item.group
        ? { half: item.hw, front: item.front, rear: item.rear, height: item.k?.height ?? 1.8 }
        : { half: 1.15, front: 2.4, rear: 2.4, height: 1.6 };
      inverse.copy(o.quaternion).invert();
      const a = near.copy(eye).sub(o.position).applyQuaternion(inverse).toArray();
      const b = far.copy(target).sub(o.position).applyQuaternion(inverse).toArray();
      const min = [-box.half - 0.4, -1, -box.front - 0.9], max = [box.half + 0.4, box.height + 0.3, box.rear + 0.9];
      let lo = 0, hi = 0.85; // stop short of the hero car itself
      for (let k = 0; k < 3 && lo <= hi; k++) {
        const d = b[k] - a[k];
        if (Math.abs(d) < 1e-6) { if (a[k] < min[k] || a[k] > max[k]) lo = 2; continue; }
        const t0 = (min[k] - a[k]) / d, t1 = (max[k] - a[k]) / d;
        lo = Math.max(lo, Math.min(t0, t1));
        hi = Math.min(hi, Math.max(t0, t1));
      }
      if (lo <= hi) top = Math.max(top, o.position.y + box.height + 1.1);
    }
    return top;
  }

  /*
   * ctx: { s, origin, lane, speed, keep (+1 drive on the right, -1 on the left),
   *        hero: the car's group, obstacles: other vehicles, either their groups or the traffic
   *        records { group, hw, front, rear, k: { height } } }
   */
  update(dt, ctx) {
    const { s, origin, speed, hero, obstacles = [] } = ctx;
    this.time += dt;
    this.age += dt;
    const accel = this.lastSpeed === null || !dt ? 0 : (speed - this.lastSpeed) / dt;
    this.lastSpeed = speed;
    // the chase camera falls back a little while the car gathers speed
    this.surge = (this.surge || 0) + (clamp(accel * 0.25, -0.8, 1.2) - (this.surge || 0)) * Math.min(1, dt * 1.5);

    if (this.cut && this.shot === SHOT.SIDE) {
      // the verge is only free if the hero is not about to pass someone in the outer lane
      const busy = obstacles.some((item) => {
        const o = item.group || item;
        const so = origin - o.position.z, gap = so - s;
        return gap > -12 && gap < 150 && (o.position.x - roadX(so)) * ctx.keep > 3.6;
      });
      this.side = busy ? -1 : this.side;
    }

    let plan = this.plan(ctx);
    if (this.shot === SHOT.HOOD && !this.mode && this.age > LENGTH[this.shot]) { this.next(); plan = this.plan(ctx); }
    else if (plan.done || (!this.mode && this.shot !== SHOT.ROADSIDE && this.age > LENGTH[this.shot])) { this.next(); plan = this.plan(ctx); }
    else if (this.mode && this.shot !== SHOT.ROADSIDE && this.shot !== SHOT.CHASE && this.shot !== SHOT.HOOD && this.age > LENGTH[this.shot] * 1.6) {
      // a chosen camera still takes a fresh angle now and then
      this.begin(this.shot);
      plan = this.plan(ctx);
    }

    const camera = this.camera;
    let fov = plan.fov;
    if (this.shot === SHOT.HOOD) {
      // bolted to the car just above the windscreen: it takes the road as the car does
      hero.updateMatrixWorld();
      const shake = Math.min(1, speed / 30);
      // just ahead of the windscreen: the bonnet and front wings frame the road
      const [hx, hy, hz] = (ctx.vehicle || SEDAN).hood || SEDAN.hood;
      this.pos.set(hx, hy + wobble(this.time * 9) * 0.003 * shake, hz).applyMatrix4(hero.matrixWorld);
      this.aim.set(hx * 0.6 + wobble(this.time * 0.6) * 0.15, hy - 0.42 + wobble(this.time * 7) * 0.02 * shake, hz - 12).applyMatrix4(hero.matrixWorld);
      fov = 66;
      this.spring.fov.snap(fov);
      this.cut = false;
      camera.position.copy(this.pos);
      camera.lookAt(this.aim);
    } else {
      const k = this.spring;
      let [ds, d, h] = plan.eye;
      const [lds, ld, lh] = plan.look;
      if (this.cut) {
        k.ds.snap(ds); k.d.snap(d); k.h.snap(h); k.lds.snap(lds); k.ld.snap(ld); k.lh.snap(lh); k.fov.snap(fov); k.lift.snap(0);
      } else if (plan.fixed) {
        k.ds.snap(ds); k.d.snap(d); k.h.snap(h);
        k.lds.to(lds, plan.follow, dt); k.ld.to(ld, plan.follow, dt); k.lh.to(lh, plan.follow, dt);
        k.fov.to(fov, 3, dt);
      } else {
        // along the road the camera is rigid, so speed never drags it behind
        k.ds.snap(ds);
        k.d.to(d, plan.follow, dt); k.h.to(h, plan.follow, dt);
        k.lds.snap(lds); k.ld.to(ld, plan.follow * 1.4, dt); k.lh.to(lh, plan.follow * 1.4, dt);
        k.fov.to(fov, 2, dt);
      }
      fov = k.fov.x;

      const at = (ahead, lat, up, out) => out.set(roadX(s + ahead) + lat, roadY(s + ahead) + up, -(s + ahead - origin));
      at(k.ds.x, k.d.x, k.h.x, this.pos);
      at(k.lds.x, k.ld.x, k.lh.x, this.aim);

      // hand-held life: a faint float plus road chatter that grows with speed
      const fast = Math.min(1, speed / 35);
      if (!plan.fixed) {
        this.pos.x += wobble(this.time * 0.7) * 0.025;
        this.pos.y += wobble(this.time * 0.9 + 4) * 0.018 + wobble(this.time * 8.3) * 0.006 * fast;
      }
      this.aim.x += wobble(this.time * 0.8 + 9) * 0.02;
      this.aim.y += wobble(this.time * 7.1 + 2) * 0.008 * fast;

      // keep other traffic out of the lens: cut away, or in a chosen view rise over it
      const need = obstacles.length ? this.obstruction(this.pos, this.aim, obstacles) : 0;
      this.blocked = need ? this.blocked + dt : 0;
      if (need && this.shot !== SHOT.CHASE && (this.cut || this.blocked > 0.12) && !(this.mode && this.shot === SHOT.DRONE)) {
        if (this.shot === SHOT.SIDE && this.side > 0) { this.side = -1; this.cut = true; return this.update(0, ctx); }
        if (!this.mode) {
          this.step = (this.step + 1) % PROGRAMME.length;
          this.begin(SHOT.CHASE);
          return this.update(0, ctx);
        }
      }
      const lift = k.lift.to(need ? Math.max(0, need - this.pos.y) : 0, need ? 7 : 2, dt);
      this.pos.y += lift;
      this.cut = false;
      camera.position.copy(this.pos);
      camera.lookAt(this.aim);
    }

    const wide = camera.aspect < 1 ? fov + (1 - camera.aspect) * 30 : fov;
    if (Math.abs(camera.fov - wide) > 0.01) { camera.fov = wide; camera.updateProjectionMatrix(); }
    camera.updateMatrixWorld();
  }
}
