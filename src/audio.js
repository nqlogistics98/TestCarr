// Every sound is synthesised live with WebAudio: no samples, no licensed music.
const hz = (m) => 440 * 2 ** ((m - 69) / 12);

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
  }

  start() {
    const ctx = this.ctx = new (window.AudioContext || window.webkitAudioContext)();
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

    this.wind = this.loop('lowpass', 420, 0.05);
    this.rain = this.loop('highpass', 2400, 0);

    this.next = ctx.currentTime + 0.1;
    this.timer = setInterval(() => this.schedule(), 40);
  }

  loop(type, freq, vol) {
    const src = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
    src.buffer = this.noise; src.loop = true;
    f.type = type; f.frequency.value = freq; g.gain.value = vol;
    src.connect(f).connect(g).connect(this.master);
    src.start();
    return g;
  }

  // rain hiss, and wind that rises with speed and with storms
  setAmbience(rain, storm, snow, speed) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.rain.gain.setTargetAtTime(rain * 0.11, now, 0.8);
    this.wind.gain.setTargetAtTime((0.02 + speed * 0.0016) * (1 - snow * 0.4) + storm * 0.09, now, 0.8);
  }

  thunder() {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
    src.buffer = this.noise;
    src.loop = true;
    f.type = 'lowpass';
    f.frequency.setValueAtTime(420, t);
    f.frequency.exponentialRampToValueAtTime(60, t + 3);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.9, t + 0.12);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 3.4);
    src.connect(f).connect(g).connect(this.master);
    src.start(t, Math.random() * 2);
    src.stop(t + 3.5);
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
