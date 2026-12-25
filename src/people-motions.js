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
  // guitar or ukulele against the chest: left hand at the neck, right hand strumming, a slight sway
  add('strum', 48, 12, (f) => {
    base('idle', f);
    const beat = wave(f, 48, 4);
    rig.bend(B.SPINE1, V(0, 1, 0), wave(f, 48) * 0.1);
    rig.bend(B.NECK, X, 0.12);
    rig.arm(-1, at(B.SPINE2, -0.08, -0.22 + beat * 0.05, 0.26), V(-1, -0.6, -0.4));
    rig.arm(1, at(B.SPINE2, 0.34, -0.06, 0.2), V(0.8, -1, 0));
    return { rig };
  });
  // a samba drum at the waist, both hands beating, a bounce in the knees
  add('drum', 32, 16, (f) => {
    base('idle', 0);
    const a = wave(f, 32, 2), feet = [at(B.RFOOT, -0.04, 0, 0), at(B.LFOOT, 0.04, 0, 0)];
    rig.root.add(V(0, -(0.03 + 0.025 * Math.abs(a)) * k, 0));
    rig.fk();
    rig.leg(-1, feet[0], forward);
    rig.leg(1, feet[1], forward);
    rig.arm(-1, at(B.PELVIS, -0.16, 0.16 + Math.max(0, a) * 0.1, 0.3), V(-1, -0.3, -0.3));
    rig.arm(1, at(B.PELVIS, 0.14, 0.16 + Math.max(0, -a) * 0.1, 0.3), V(1, -0.3, -0.3));
    return { rig };
  });
  // at the easel: brush held out to the canvas, a step back to look now and then
  add('paint', 60, 8, (f) => {
    base('idle', f);
    const u = f / 60, dab = Math.sin(u * Math.PI * 12) * 0.02;
    rig.bend(B.NECK, X, 0.06);
    rig.arm(-1, at(B.SPINE2, -0.04 + wave(f, 60, 2) * 0.1, -0.04 + dab, 0.42), V(-1, -0.8, -0.2));
    rig.arm(1, at(B.PELVIS, 0.2, 0.1, 0.2), V(1, -0.3, -0.5));
    return { rig };
  });
  // walking with a surfboard: the right arm over and round it
  add('surf', clips.walk.frames, clips.walk.fps, (f) => {
    base('walk', f);
    rig.arm(-1, at(B.PELVIS, -0.34, 0.05, 0.12), V(-1, 0.3, -0.4));
    return { rig };
  }, clips.walk.speed * k);
  // walking with a herding staff, planted and swung in step
  add('staffwalk', clips.stroll.frames, clips.stroll.fps, (f) => {
    base('stroll', f);
    const swing = wave(f, clips.stroll.frames);
    rig.arm(-1, at(B.PELVIS, -0.27, 0.12 + Math.max(0, swing) * 0.06, 0.16 + swing * 0.14), V(-1, -0.4, -0.6));
    return { rig };
  }, clips.stroll.speed * k);
  // standing and leaning a little on it
  add('staff', 50, 7, (f) => {
    base('idle', f);
    rig.arm(-1, at(B.PELVIS, -0.24, 0.16, 0.2), V(-1, -0.4, -0.6));
    return { rig };
  });
  // the falconer: gloved fist held out at chest height, eyes on the bird
  add('falcon', 50, 8, (f) => {
    base('idle', f);
    rig.bend(B.NECK, V(0, 1, 0), -0.28 + wave(f, 50) * 0.04);
    rig.arm(-1, at(B.SPINE2, -0.32, -0.08 + wave(f, 50, 2) * 0.012, 0.24), V(-0.6, -1, -0.2));
    return { rig };
  });
  // a ring dance: hands joined and raised, small steps from side to side
  add('dance', 48, 12, (f) => {
    base('idle', 0);
    const a = wave(f, 48, 2), feet = [at(B.RFOOT, -0.03, Math.max(0, a) * 0.07, 0.04 * a), at(B.LFOOT, 0.03, Math.max(0, -a) * 0.07, -0.04 * a)];
    rig.root.add(V(wave(f, 48) * 0.09 * k, -0.025 * k + Math.abs(a) * 0.02 * k, 0));
    rig.fk();
    rig.leg(-1, feet[0], forward);
    rig.leg(1, feet[1], forward);
    rig.arm(-1, at(B.SPINE2, -0.5, 0.06 + a * 0.03, 0.08), V(-0.4, -1, -0.2));
    rig.arm(1, at(B.SPINE2, 0.5, 0.06 + a * 0.03, 0.08), V(0.4, -1, -0.2));
    return { rig };
  });
  // seated on the ground at the loom, beating the weft towards the waist
  add('weave', 48, 12, (f) => {
    base('look', f);
    rig.root.set(0, 0.2 * k, -0.05);
    rig.fk();
    const pull = Math.max(0, wave(f, 48, 2));
    rig.bend(B.SPINE, X, 0.2 - pull * 0.12);
    rig.bend(B.NECK, X, 0.28);
    rig.leg(-1, P(0.14, 0.1, 0.42), V(-1, 0.4, 0.5));
    rig.leg(1, P(-0.1, 0.09, 0.52), V(1, 0.4, 0.5));
    rig.arm(-1, P(-0.17, 0.45 + pull * 0.03, 0.52 - pull * 0.14), V(-1, -0.2, -0.5));
    rig.arm(1, P(0.17, 0.45 + pull * 0.03, 0.52 - pull * 0.14), V(1, -0.2, -0.5));
    return { rig };
  });
  return list;
}
