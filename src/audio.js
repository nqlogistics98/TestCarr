// Every sound is synthesised live with WebAudio: no samples, no licensed music.
const hz = (m) => 440 * 2 ** ((m - 69) / 12);
const clamp01 = (v) => Math.min(1, Math.max(0, v || 0));
const smooth = (a, b, v) => { const t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const rand = (a, b) => a + Math.random() * (b - a);

export const STATIONS = [
  { name: 'Lo-fi Hoàng Hôn', bpm: 74, swing: 0.16, wave: 'triangle', drums: 'lofi',
    chords: [[53, 57, 60, 64], [52, 55, 59, 62], [50, 53, 57, 60], [48, 52, 55, 59]] },
  { name: 'Synthwave Đêm', bpm: 92, swing: 0, wave: 'sawtooth', drums: 'synth',
    chords: [[57, 60, 64, 67], [53, 57, 60, 64], [48, 52, 55, 59], [55, 59, 62, 64]] },
  { name: 'Ambient Sương Sớm', bpm: 60, swing: 0, wave: 'sine', drums: null,
    chords: [[48, 55, 59, 64], [45, 52, 55, 60], [41, 48, 52, 57], [43, 50, 55, 57]] },
];

export class Radio {
  constructor() {
    this.station = 0;
    this.step = 0;
    this.muted = false;
    this.air = { state: {}, speed: 0, night: 0, coast: 0, region: null };
    this.gust = 0.4;
    this.gustGoal = 0.4;
    this.gustNext = 0;
    this.applied = -1;
  }

  // context is only passed by offline tests; normally a live one is created here
  start(context) {
    const ctx = this.ctx = context || new (window.AudioContext || window.webkitAudioContext)();
    const comp = ctx.createDynamicsCompressor();
    this.master = ctx.createGain();
    this.master.gain.value = 0;
    this.master.gain.linearRampToValueAtTime(0.8, ctx.currentTime + 2);
    this.master.connect(comp).connect(ctx.destination);

    this.music = ctx.createGain();
    this.tone = ctx.createBiquadFilter();
    this.tone.type = 'lowpass';
    this.tone.frequency.value = 4200;
    this.music.connect(this.tone).connect(this.master);

    // dotted-eighth echo
    this.echo = ctx.createDelay(2);
    const fb = ctx.createGain(), wet = ctx.createGain();
    fb.gain.value = 0.38; wet.gain.value = 0.3;
    this.echo.connect(fb).connect(this.echo);
    this.echo.connect(wet).connect(this.music);

    const len = ctx.sampleRate * 3;
    this.noise = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;

    this.buildAmbience();

    this.next = ctx.currentTime + 0.1;
    if (!context) {
      this.timer = setInterval(() => {
        this.schedule();
        this.ambience(this.ctx.currentTime + 0.3);
      }, 40);
    }
  }

  /* ---------- the world outside the windows ---------- */
  buildAmbience() {
    const ctx = this.ctx, rate = ctx.sampleRate;
    // a second, longer rumbling noise whose ends are cross-faded so the loop never clicks
    const n = rate * 7, fade = rate / 2;
    const make = (colour) => {
      const raw = new Float32Array(n + fade);
      let last = 0;
      for (let i = 0; i < raw.length; i++) {
        const white = Math.random() * 2 - 1;
        last = colour ? (last + 0.025 * white) / 1.012 : white;
        raw[i] = colour ? last * 4.2 : white;
      }
      const buffer = ctx.createBuffer(1, n, rate), out = buffer.getChannelData(0);
      out.set(raw.subarray(0, n));
      for (let i = 0; i < fade; i++) {
        const k = i / fade;
        out[i] = raw[i] * Math.sqrt(k) + raw[n + i] * Math.sqrt(1 - k);
      }
      return buffer;
    };
    this.white = make(false);
    this.brown = make(true);

    // snow hushes everything outside
    this.muffle = ctx.createBiquadFilter();
    this.muffle.type = 'lowpass';
    this.muffle.frequency.value = 15000;
    this.outside = ctx.createGain();
    this.outside.gain.value = 0.62; // the music stays in front
    this.outside.connect(this.muffle).connect(this.master);

    // a short slap-back that gives birds and droplets some space
    this.space = ctx.createDelay(1);
    this.space.delayTime.value = 0.137;
    const fb = ctx.createGain(), damp = ctx.createBiquadFilter(), out = ctx.createGain();
    fb.gain.value = 0.3; damp.type = 'lowpass'; damp.frequency.value = 3200; out.gain.value = 0.45;
    this.space.connect(damp).connect(fb).connect(this.space);
    damp.connect(out).connect(this.outside);

    const layer = (buffer, type, freq, q = 0.7, pan = 0) => {
      const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
      src.buffer = buffer;
      src.loop = true;
      src.playbackRate.value = rand(0.93, 1.07);
      f.type = type; f.frequency.value = freq; f.Q.value = q;
      g.gain.value = 0;
      let node = src.connect(f).connect(g);
      if (pan) {
        const p = ctx.createStereoPanner();
        p.pan.value = pan;
        node = node.connect(p);
      }
      node.connect(this.outside);
      src.start(0, rand(0, buffer.duration));
      return { f, g };
    };
    this.layers = {
      wind: layer(this.brown, 'lowpass', 420),
      whoosh: layer(this.white, 'bandpass', 500, 1.1, -0.25),
      whistle: layer(this.white, 'bandpass', 1100, 14, 0.3),
      hissL: layer(this.white, 'highpass', 2400, 0.4, -0.7),
      hissR: layer(this.white, 'highpass', 2900, 0.4, 0.7),
      roof: layer(this.white, 'bandpass', 750, 0.55),
      road: layer(this.brown, 'lowpass', 220),
      spray: layer(this.white, 'bandpass', 2700, 0.6),
      sand: layer(this.white, 'highpass', 4200, 0.8, 0.2),
      sea: layer(this.brown, 'lowpass', 620, 0.6, -0.55),
    };
    this.nextDrop = 0;
    this.nextBird = 1;
    this.crickets = [[4380, -0.65], [4720, 0.55], [5150, 0.1]].map(([pitch, pan]) => ({ pitch, pan, next: rand(0.2, 1.4), every: rand(0.5, 0.85) }));
  }

  // state is weather.state; night 0 day .. 1 night. extra: { coast 0..1, region id }
  setAmbience(state, speed = 0, night = 0, extra = {}) {
    if (!this.ctx) return;
    if (typeof state === 'number') {
      // older form: (rain, storm, snow, speed)
      const [rain, storm, snow, v] = arguments;
      state = { rain, storm, snow, wet: rain > 0 ? 1 : 0, wind: 0.15 + storm * 0.7, cover: snow };
      speed = v; night = 0; extra = {};
    }
    this.air = { state, speed, night, coast: extra.coast || 0, region: extra.region || null };
    this.mix(true);
  }

  mix(force = false) {
    const ctx = this.ctx, now = ctx.currentTime;
    if (!force && now - this.applied < 0.12) return;
    this.applied = now;
    if (now >= this.gustNext) {
      this.gustNext = now + rand(0.5, 2.2);
      this.gustGoal = Math.random() ** 1.3;
    }
    this.gust += (this.gustGoal - this.gust) * 0.12;

    const { state: s, speed, night, coast } = this.air, gust = this.gust, L = this.layers;
    const rain = clamp01(s.rain), wind = clamp01(s.wind), cover = clamp01(s.cover), sand = clamp01(s.sand);
    const storm = clamp01(s.storm), wet = clamp01(s.wet), snow = clamp01(s.snow);
    const to = (param, value, tau = 0.5) => param.setTargetAtTime(value, now, tau);
    const pace = Math.min(1, speed / 38);

    to(L.wind.g.gain, 0.03 + pace * 0.05 + wind ** 1.4 * 0.26 * (0.45 + gust));
    to(L.wind.f.frequency, 230 + speed * 4 + wind * (180 + gust * 420));
    to(L.whoosh.g.gain, wind * wind * 0.11 * (0.2 + gust * gust * 1.4));
    to(L.whoosh.f.frequency, 300 + gust * 640, 0.35);
    const howl = smooth(0.65, 0.95, wind) * Math.max(storm, snow, sand);
    to(L.whistle.g.gain, howl * gust * gust * 0.13, 0.3);
    to(L.whistle.f.frequency, 620 + gust * 780, 0.45);

    // drizzle is a thin high hiss; heavier rain adds body and the drumming on the roof
    const hiss = rain > 0.008 ? 0.008 + rain ** 0.85 * 0.075 : 0;
    for (const [layer, base] of [[L.hissL, 3900], [L.hissR, 4500]]) {
      to(layer.g.gain, hiss * (0.9 + gust * 0.2));
      to(layer.f.frequency, base - 2600 * rain);
    }
    to(L.roof.g.gain, smooth(0.25, 1, rain) * 0.2);

    to(L.road.g.gain, pace * 0.12 * (1 - cover * 0.35));
    to(L.road.f.frequency, 120 + speed * 5);
    to(L.spray.g.gain, Math.max(0, wet - 0.25) * pace * 0.045 * (1 - cover));
    to(L.sand.g.gain, sand * (0.012 + gust * 0.04), 0.25);
    // long slow swell of surf
    to(L.sea.g.gain, coast * (0.035 + 0.09 * Math.max(0, Math.sin(now * 0.62) + 0.3 * Math.sin(now * 0.23))), 0.7);
    to(this.muffle.frequency, 15000 - 10500 * Math.max(cover * 0.8, snow), 1.5);
  }

  // Schedules the one-off sounds (drops on the roof, birds, crickets) up to `until`.
  ambience(until) {
    if (!this.ctx) return;
    this.mix();
    const now = this.ctx.currentTime, { state: s, night, region } = this.air;
    const rain = clamp01(s.rain), wind = clamp01(s.wind), cover = clamp01(s.cover), snow = clamp01(s.snow);
    const sand = clamp01(s.sand);
    const skip = (t) => (t < now ? now + 0.02 : t); // never replay a backlog after a hidden tab

    this.nextDrop = skip(this.nextDrop);
    const drops = rain < 0.01 ? 0 : 4 + rain * 38;
    if (!drops) this.nextDrop = until;
    while (this.nextDrop < until) {
      this.drop(this.nextDrop, rain);
      this.nextDrop += -Math.log(1 - Math.random()) / drops;
    }

    // birds greet the dawn, call now and then by day, and fall silent in foul weather
    const fair = (1 - smooth(0.02, 0.2, rain)) * (1 - smooth(0.5, 0.8, wind)) * (1 - smooth(0.02, 0.2, snow)) * (1 - sand);
    const dawn = smooth(0.005, 0.04, night) * (1 - smooth(0.12, 0.25, night));
    const birds = fair * (1 - smooth(0.12, 0.25, night)) * (0.16 + dawn * 0.9) * (1 - 0.7 * cover);
    this.nextBird = skip(this.nextBird);
    while (this.nextBird < until) {
      if (Math.random() < birds * 1.1) this.bird(this.nextBird);
      this.nextBird += rand(0.45, 1.5);
    }

    const chorus = fair * smooth(0.22, 0.6, night) * (1 - smooth(0.05, 0.2, cover)) * (region === 'iceland' ? 0 : 1);
    for (const c of this.crickets) {
      c.next = skip(c.next);
      while (c.next < until) {
        if (chorus > 0.05) this.chirr(c, c.next, chorus);
        c.next += c.every * rand(0.9, 1.15) + (Math.random() < 0.04 ? rand(1, 4) : 0);
      }
    }
  }

  drop(t, rain) {
    const ctx = this.ctx, src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    const p = ctx.createStereoPanner();
    src.buffer = this.noise;
    f.type = 'bandpass'; f.frequency.value = 700 + Math.random() ** 2 * 4200; f.Q.value = rand(3, 9);
    const dur = rand(0.012, 0.045), loud = (0.07 + Math.random() ** 3 * 0.34) * (0.6 + rain * 0.5);
    g.gain.setValueAtTime(loud, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    p.pan.value = rand(-0.8, 0.8);
    src.connect(f).connect(g).connect(p).connect(this.outside);
    src.start(t, rand(0, 2.5), dur + 0.01);
  }

  // one syllable of birdsong: a swept whistle
  whistle(t, from, to, dur, vol, pan) {
    const ctx = this.ctx, o = ctx.createOscillator(), g = ctx.createGain(), p = ctx.createStereoPanner();
    o.frequency.setValueAtTime(from, t);
    o.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + dur * 0.25);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    p.pan.value = pan;
    o.connect(g).connect(p);
    p.connect(this.outside);
    p.connect(this.space);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  bird(t) {
    const kind = Math.floor(Math.random() * 4), pan = rand(-0.9, 0.9), vol = rand(0.006, 0.026), f = rand(2300, 4200);
    if (kind === 0) { // rising chirps
      const n = 2 + Math.floor(Math.random() * 4), gap = rand(0.11, 0.19);
      for (let i = 0; i < n; i++) this.whistle(t + i * gap, f, f * rand(1.25, 1.6), 0.075, vol, pan);
    } else if (kind === 1) { // fast trill
      const n = 8 + Math.floor(Math.random() * 8);
      for (let i = 0; i < n; i++) this.whistle(t + i * 0.052, f * (i % 2 ? 1.22 : 1.05), f * (i % 2 ? 1.05 : 1.18), 0.042, vol * 0.7, pan);
    } else if (kind === 2) { // two clear notes
      this.whistle(t, f * 0.85, f * 0.83, 0.26, vol, pan);
      this.whistle(t + 0.36, f * 0.68, f * 0.67, 0.34, vol * 0.85, pan);
    } else { // warble
      let at = t, note = f;
      for (let i = 0; i < 7; i++) {
        const next = f * rand(0.75, 1.45), dur = rand(0.045, 0.12);
        this.whistle(at, note, next, dur, vol * 0.8, pan);
        at += dur + rand(0.005, 0.05);
        note = next;
      }
    }
  }

  chirr(cricket, t, level) {
    const ctx = this.ctx, o = ctx.createOscillator(), g = ctx.createGain(), p = ctx.createStereoPanner();
    o.frequency.value = cricket.pitch * rand(0.995, 1.005);
    g.gain.setValueAtTime(0.0001, t);
    for (let i = 0; i < 4; i++) {
      const at = t + i * 0.033;
      g.gain.setValueAtTime(0.0001, at);
      g.gain.linearRampToValueAtTime(0.011 * level, at + 0.006);
      g.gain.linearRampToValueAtTime(0.0001, at + 0.022);
    }
    p.pan.value = cricket.pan;
    o.connect(g).connect(p).connect(this.outside);
    o.start(t);
    o.stop(t + 0.16);
  }

  // a sharp crack when the strike is close, then a rolling rumble that dies away
  thunder() {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx, t = ctx.currentTime, far = Math.random(), length = 3.5 + far * 3;
    const burst = (buffer, type, from, to, envelope) => {
      const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
      src.buffer = buffer;
      src.loop = true;
      f.type = type;
      f.frequency.setValueAtTime(from, t);
      f.frequency.exponentialRampToValueAtTime(to, t + length);
      g.gain.setValueAtTime(0.0001, t);
      for (const [at, vol] of envelope) g.gain.exponentialRampToValueAtTime(vol, t + at);
      src.connect(f).connect(g).connect(this.master);
      src.start(t, rand(0, 2));
      src.stop(t + length + 0.1);
    };
    if (far < 0.55) {
      const loud = (0.55 - far) * 0.75;
      burst(this.noise, 'highpass', 1500, 500, [[0.015, loud], [0.07, loud * 0.25], [0.11, loud * 0.8], [0.45, 0.001]]);
    }
    const peak = 0.95 - far * 0.45, roll = [[0.08 + far * 0.3, peak]];
    let at = roll[0][0], vol = peak;
    while (at < length - 0.8) {
      at += rand(0.18, 0.55);
      vol *= rand(0.55, 0.9);
      roll.push([at, vol * 0.45], [(at += rand(0.08, 0.25)), vol]);
    }
    roll.push([length, 0.0001]);
    burst(this.brown, 'lowpass', 520 - far * 300, 70, roll);
    burst(this.noise, 'lowpass', 260 - far * 140, 45, roll.map(([a, v]) => [a, Math.max(0.0001, v * 0.4)]));
  }

  toggleMute() {
    this.muted = !this.muted;
    this.master?.gain.cancelScheduledValues(this.ctx.currentTime);
    this.master?.gain.setTargetAtTime(this.muted ? 0 : 0.8, this.ctx.currentTime, 0.15);
    return this.muted;
  }

  nextStation() {
    this.station = (this.station + 1) % STATIONS.length;
    this.step = 0;
  }

  /* ---------- music ---------- */
  voice(midi, t, dur, vol, type, { attack = 0.02, send = 0, detune = 0, cutoff = 0 } = {}) {
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type;
    o.frequency.value = hz(midi);
    o.detune.value = detune;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    let node = o;
    if (cutoff) {
      const f = this.ctx.createBiquadFilter();
      f.type = 'lowpass'; f.frequency.value = cutoff;
      node = o.connect(f);
    }
    node.connect(g).connect(this.music);
    if (send) { const s = this.ctx.createGain(); s.gain.value = send; g.connect(s).connect(this.echo); }
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  hit(t, type, freq, vol, dur) {
    const src = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
    src.buffer = this.noise;
    f.type = type; f.frequency.value = freq;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(this.music);
    src.start(t, Math.random() * 2, dur + 0.02);
  }

  kick(t, vol) {
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.frequency.setValueAtTime(120, t);
    o.frequency.exponentialRampToValueAtTime(42, t + 0.16);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
    o.connect(g).connect(this.music);
    o.start(t);
    o.stop(t + 0.32);
  }

  schedule() {
    const ctx = this.ctx;
    // after a background tab, skip ahead instead of playing the backlog
    if (this.next < ctx.currentTime) this.next = ctx.currentTime + 0.05;
    while (this.next < ctx.currentTime + 0.25) {
      const st = STATIONS[this.station];
      const six = 60 / st.bpm / 4;
      this.play(st, this.step, this.next + (this.step % 2 ? six * st.swing : 0), six);
      this.next += six;
      this.step++;
    }
  }

  play(st, step, t, six) {
    const beat = step % 16, bar = Math.floor(step / 16), chord = st.chords[bar % 4];
    this.echo.delayTime.setTargetAtTime(six * 3, t, 0.05);

    if (beat === 0) {
      chord.forEach((n, i) => {
        for (const detune of [-6, 6]) {
          this.voice(n, t + i * 0.025, six * 17, 0.035, st.wave,
            { attack: st.drums ? 0.06 : 1.2, detune, cutoff: st.wave === 'sawtooth' ? 1400 : 0 });
        }
      });
    }
    const bassOn = st.drums === 'synth' ? beat % 2 === 0 : (beat === 0 || beat === 10);
    if (bassOn) {
      this.voice(chord[0] - 12, t, st.drums === 'synth' ? six * 1.8 : six * 6, st.drums === 'synth' ? 0.14 : 0.22,
        st.drums === 'synth' ? 'sawtooth' : 'sine', { cutoff: st.drums === 'synth' ? 420 : 0 });
    }
    // sparse melody drawn from the chord, different every time
    if (beat % 2 === 0 && Math.random() < (st.drums ? 0.24 : 0.14)) {
      const n = chord[Math.floor(Math.random() * chord.length)] + (Math.random() < 0.3 ? 24 : 12);
      this.voice(n, t, st.drums ? six * 5 : six * 14, 0.06, st.drums === 'synth' ? 'square' : 'sine',
        { send: 0.8, attack: st.drums ? 0.01 : 0.3, cutoff: 2600 });
    }
    if (st.drums) {
      const synth = st.drums === 'synth';
      if (synth ? beat % 4 === 0 : (beat === 0 || beat === 7 || beat === 10)) this.kick(t, synth ? 0.45 : 0.38);
      if (beat === 4 || beat === 12) this.hit(t, 'bandpass', synth ? 1800 : 1300, synth ? 0.22 : 0.16, 0.18);
      if (beat % 2 === 0) this.hit(t, 'highpass', 7000, beat % 4 ? 0.05 : 0.025, 0.05);
    }
    // vinyl crackle
    if (st.drums === 'lofi' && Math.random() < 0.3) this.hit(t + Math.random() * six, 'highpass', 3500, 0.04, 0.008);
  }
}
