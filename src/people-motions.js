// Poses that were not captured, needed by the local activities of the destinations. Same idea as
// motions() in people-assets.js: built on top of the captured clips, per body.
export function localMotions(rig, clips, info, { B, X, V }) {
  const { k } = info;
  const base = (name, f) => rig.load(clips[name], f % clips[name].frames).fk();
  const P = (x, y, z) => V(x * k, y * k, z * k);
  const at = (i, x, y, z) => V().copy(rig.wp[i]).add(V(x * k, y * k, z * k));
  const forward = V(0, 0, 1);
  const list = {};
  const add = (name, frames, fps, pose, speed = 0) => { list[name] = { frames, fps, pose, speed }; };
  const wave = (f, n, turns = 1, shift = 0) => Math.sin((f / n) * Math.PI * 2 * turns + shift);
  const ankle = rig.bp[B.LFOOT].y;

  // on a low stool (seat about 27 cm): knees high, feet flat in front
  add('stool', clips.sit.frames, clips.sit.fps, (f) => {
    base('sit', f);
    rig.root.set(0, 0.37 * k, -0.02);
    rig.fk();
    rig.bend(B.SPINE, X, 0.14);
    rig.bend(B.NECK, X, -0.1);
    rig.leg(-1, V(-0.14 * k, ankle, 0.34 * k), V(-0.3, 1, 0.6));
    rig.leg(1, V(0.15 * k, ankle, 0.3 * k), V(0.3, 1, 0.6));
    rig.arm(-1, P(-0.13, 0.6, 0.27 + wave(f, clips.sit.frames) * 0.03), V(-1, -0.4, -0.3));
    rig.arm(1, P(0.12, 0.57, 0.3), V(1, -0.4, -0.3));
    return { rig };
  });
  // sitting on the ground at work on something in the lap: a net, a basket, a mat of goods
  add('mend', 48, 12, (f) => {
    base('look', f);
    rig.root.set(0, 0.2 * k, -0.05);
    rig.fk();
    rig.bend(B.SPINE, X, 0.28);
    rig.bend(B.SPINE1, X, 0.14);
    rig.bend(B.NECK, X, 0.25);
    rig.leg(-1, P(0.1, 0.11, 0.42), V(-1, 0.5, 0.5));
    rig.leg(1, P(-0.06, 0.09, 0.55), V(1, 0.5, 0.5));
    const pull = wave(f, 48, 2);
    rig.arm(-1, P(-0.14 - pull * 0.04, 0.36 + pull * 0.05, 0.36), V(-1, 0, -0.5));
    rig.arm(1, P(0.1 + pull * 0.02, 0.33, 0.42 - pull * 0.04), V(1, 0, -0.5));
    return { rig };
  });
  // taijiquan: slow sweeping arms over soft knees, everyone on the same count
  add('taichi', 96, 12, (f) => {
    base('idle', 0);
    const a = wave(f, 96), b = wave(f, 96, 1, Math.PI / 2), feet = [at(B.RFOOT, -0.1, 0, 0), at(B.LFOOT, 0.1, 0, 0)];
    rig.root.add(V(a * 0.08 * k, -(0.09 + 0.04 * Math.abs(b)) * k, 0));
    rig.fk();
    rig.bend(B.SPINE1, V(0, 1, 0), a * 0.35);
    rig.leg(-1, feet[0], V(-0.3, 0, 1));
    rig.leg(1, feet[1], V(0.3, 0, 1));
    rig.arm(-1, P(-0.28 + a * 0.2, 1.12 + b * 0.22, 0.36 - Math.abs(a) * 0.08), V(-1, -0.8, -0.2));
    rig.arm(1, P(0.28 + a * 0.2, 1.12 - b * 0.22, 0.36 - Math.abs(a) * 0.08), V(1, -0.8, -0.2));
    return { rig };
  });
  // walking with a shoulder pole: the right hand steadies it in front
  add('carry', clips.walk.frames, clips.walk.fps, (f) => {
    base('walk', f);
    const shoulder = at(B.RUP, 0, 0, 0);
    rig.arm(-1, V(shoulder.x + 0.01, shoulder.y + 0.04 * k, shoulder.z + 0.3 * k), V(-0.6, -1, 0));
    return { rig };
  }, clips.walk.speed * k);
  // walking with a load on the head, one hand up to it
  add('headload', clips.stroll.frames, clips.stroll.fps, (f) => {
    base('stroll', f);
    rig.arm(-1, at(B.HEAD, -0.15, 0.17, 0.03), V(-1, -0.1, 0.1));
    return { rig };
  }, clips.stroll.speed * k);
  // both hands round a bowl or a tray held at the waist, walking slowly
  add('offer', clips.stroll.frames, clips.stroll.fps, (f) => {
    base('stroll', f);
    rig.arm(-1, at(B.PELVIS, -0.1, 0.12, 0.27), V(-1, -0.4, -0.5));
    rig.arm(1, at(B.PELVIS, 0.1, 0.12, 0.27), V(1, -0.4, -0.5));
    return { rig };
  }, clips.stroll.speed * k);
  // flying a kite: chin up, the line held out at chest height
  add('kite', 48, 10, (f) => {
    base('idle', f);
    const tug = wave(f, 48, 2) * 0.04;
    rig.bend(B.SPINE1, X, -0.1);
    rig.bend(B.NECK, X, -0.3);
    rig.bend(B.HEAD, X, -0.25);
    rig.arm(-1, at(B.SPINE2, -0.09, -0.02 + tug, 0.34), V(-1, -0.8, -0.2));
    rig.arm(1, at(B.SPINE2, 0.08, -0.12, 0.27 + tug), V(1, -0.8, -0.2));
    return { rig };
  });
  return list;
}
