// All the sound is made live in code with the Web Audio API, no audio files:
// a music-box arrangement of "Jingle Bells" (James Lord Pierpont, 1857) and
// "We Wish You a Merry Christmas" (traditional English carol), both in the public domain,
// with sleigh bells, a soft pad, and little sounds for taps and snowball landings.

const A4 = 440;
const hz = (m) => A4 * Math.pow(2, (m - 69) / 12);
// note names -> MIDI
const N = (s) => { const m = /^([A-G])(#|b)?(\d)$/.exec(s); const base = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[m[1]]; return base + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + 12 * (+m[3] + 1); };

// [note or null, beats]
const JINGLE = [
  ['E5', 1], ['E5', 1], ['E5', 2], ['E5', 1], ['E5', 1], ['E5', 2], ['E5', 1], ['G5', 1], ['C5', 1.5], ['D5', 0.5], ['E5', 4],
  ['F5', 1], ['F5', 1], ['F5', 1.5], ['F5', 0.5], ['F5', 1], ['E5', 1], ['E5', 1], ['E5', 0.5], ['E5', 0.5], ['E5', 1], ['D5', 1], ['D5', 1], ['E5', 1], ['D5', 2], ['G5', 2],
  ['E5', 1], ['E5', 1], ['E5', 2], ['E5', 1], ['E5', 1], ['E5', 2], ['E5', 1], ['G5', 1], ['C5', 1.5], ['D5', 0.5], ['E5', 4],
  ['F5', 1], ['F5', 1], ['F5', 1.5], ['F5', 0.5], ['F5', 1], ['E5', 1], ['E5', 1], ['E5', 0.5], ['E5', 0.5], ['G5', 1], ['G5', 1], ['F5', 1], ['D5', 1], ['C5', 4],
];
// chords per bar (4 beats each) for the bass and pad
const JINGLE_CHORDS = ['C', 'C', 'C', 'C', 'F', 'C', 'D7', 'G', 'C', 'C', 'C', 'C', 'F', 'C', 'G7', 'C'];

// "We Wish You a Merry Christmas" in G, 3/4, pickup beat first
const WISH = [
  ['D5', 1], ['G5', 1], ['G5', 0.5], ['A5', 0.5], ['G5', 0.5], ['F#5', 0.5], ['E5', 1], ['E5', 1], ['E5', 1],
  ['A5', 1], ['A5', 0.5], ['B5', 0.5], ['A5', 0.5], ['G5', 0.5], ['F#5', 1], ['D5', 1], ['D5', 1],
  ['B5', 1], ['B5', 0.5], ['C6', 0.5], ['B5', 0.5], ['A5', 0.5], ['G5', 1], ['E5', 1], ['D5', 0.5], ['D5', 0.5],
  ['E5', 1], ['A5', 1], ['F#5', 1], ['G5', 3], [null, 2],
];
const WISH_CHORDS = ['G', 'C', 'A7', 'D', 'B7', 'Em', 'D7', 'G']; // one per 3-beat bar (after the pickup)

const CHORD = {
  C: ['C3', 'E4', 'G4', 'C4'], F: ['F2', 'F4', 'A4', 'C4'], G: ['G2', 'D4', 'G4', 'B3'], G7: ['G2', 'F4', 'B3', 'D4'], D7: ['D3', 'F#4', 'C4', 'A3'],
  A7: ['A2', 'C#4', 'G4', 'E4'], D: ['D3', 'F#4', 'A4', 'D4'], B7: ['B2', 'D#4', 'A3', 'F#4'], Em: ['E3', 'G4', 'B3', 'E4'],
};

export class Music {
  constructor() {
    this.ctx = null; this.on = true; this.playing = false; this.timer = null;
  }
  ensure() {
    if (this.ctx) return this.ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    this.ctx = new AC();
    const c = this.ctx;
    this.master = c.createGain(); this.master.gain.value = this.on ? 1.4 : 0;
    // a short, soft reverb made from decaying noise, so the music box sounds like it is in a room of snow
    const len = c.sampleRate * 1.8, ir = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2); }
    this.verb = c.createConvolver(); this.verb.buffer = ir;
    const wet = c.createGain(); wet.gain.value = 0.28;
    this.dry = c.createGain(); this.dry.gain.value = 1;
    this.bus = c.createGain(); this.bus.connect(this.dry); this.bus.connect(this.verb); this.verb.connect(wet);
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 3;
    this.dry.connect(comp); wet.connect(comp); comp.connect(this.master); this.master.connect(c.destination);
    // noise buffer for bells and puffs
    const nb = c.createBuffer(1, c.sampleRate, c.sampleRate); const nd = nb.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    this.noise = nb;
    return c;
  }
  resume() { const c = this.ensure(); if (c && c.state !== 'running') c.resume(); return c; }
  setOn(on) {
    this.on = on;
    if (this.master) this.master.gain.setTargetAtTime(on ? 1.4 : 0, this.ctx.currentTime, 0.08);
  }

  /* ----- voices ----- */
  box(t, f, v = 0.22, pan = 0) {
    // music-box tine: a few inharmonic partials with fast decay, and a tiny click
    const c = this.ctx, out = c.createGain(), p = c.createStereoPanner(); p.pan.value = pan;
    out.connect(p); p.connect(this.bus);
    const partials = [[1, 1, 1.6], [2.0, 0.28, 0.7], [3.0, 0.12, 0.4], [5.4, 0.06, 0.16], [8.1, 0.025, 0.08]];
    for (const [r, a, d] of partials) {
      if (f * r > 16000) continue;
      const o = c.createOscillator(), g = c.createGain();
      o.frequency.value = f * r; o.type = 'sine';
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(a * v, t + 0.003);
      g.gain.exponentialRampToValueAtTime(0.0001, t + d * Math.min(1.4, Math.pow(523 / f, 0.35)) + 0.05);
      o.connect(g); g.connect(out); o.start(t); o.stop(t + d * 1.5 + 0.1);
    }
  }
  pluck(t, f, v = 0.12, dur = 0.9) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain(), lp = c.createBiquadFilter();
    o.type = 'triangle'; o.frequency.value = f;
    lp.type = 'lowpass'; lp.frequency.setValueAtTime(1800, t); lp.frequency.exponentialRampToValueAtTime(300, t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(lp); lp.connect(g); g.connect(this.bus); o.start(t); o.stop(t + dur + 0.05);
  }
  pad(t, notes, dur, v = 0.035) {
    const c = this.ctx, g = c.createGain(), lp = c.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 900;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.4); g.gain.setValueAtTime(v, t + dur - 0.3); g.gain.linearRampToValueAtTime(0, t + dur + 0.2);
    lp.connect(g); g.connect(this.bus);
    for (const n of notes) for (const det of [-6, 6]) {
      const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = hz(N(n)); o.detune.value = det;
      const og = c.createGain(); og.gain.value = 0.25; o.connect(og); og.connect(lp); o.start(t); o.stop(t + dur + 0.3);
    }
  }
  jingle(t, v = 0.08, pan = 0.25) {
    // sleigh bell: a burst of bright, slightly detuned high partials and a little hiss
    const c = this.ctx, out = c.createGain(), p = c.createStereoPanner(); p.pan.value = pan; out.gain.value = v;
    out.connect(p); p.connect(this.bus);
    for (let k = 0; k < 3; k++) {
      const tt = t + Math.random() * 0.02;
      for (const f of [5200, 6900, 8400, 10300]) {
        const o = c.createOscillator(), g = c.createGain();
        o.frequency.value = f * (0.98 + Math.random() * 0.04);
        g.gain.setValueAtTime(0, tt); g.gain.linearRampToValueAtTime(0.25, tt + 0.002); g.gain.exponentialRampToValueAtTime(0.0001, tt + 0.07 + Math.random() * 0.05);
        o.connect(g); g.connect(out); o.start(tt); o.stop(tt + 0.15);
      }
    }
    const n = c.createBufferSource(); n.buffer = this.noise;
    const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 7000;
    const ng = c.createGain(); ng.gain.setValueAtTime(0.5, t); ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
    n.connect(hp); hp.connect(ng); ng.connect(out); n.start(t, Math.random() * 0.5, 0.08);
  }
  glock(f, v = 0.12, when = 0, pan = 0) {
    if (!this.ctx) return;
    const c = this.ctx, t = c.currentTime + when, p = c.createStereoPanner(); p.pan.value = pan; p.connect(this.bus);
    for (const [r, a, d] of [[1, 1, 1.1], [2.756, 0.3, 0.4], [5.404, 0.12, 0.15]]) {
      const o = c.createOscillator(), g = c.createGain(); o.frequency.value = f * r;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(a * v, t + 0.002); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      o.connect(g); g.connect(p); o.start(t); o.stop(t + d + 0.05);
    }
  }
  chime() { [N('C6'), N('E6'), N('G6')].forEach((m, i) => this.glock(hz(m), 0.09, i * 0.06, -0.2 + i * 0.2)); }
  sparkle() { [N('G6'), N('C7'), N('E7'), N('G7')].forEach((m, i) => this.glock(hz(m), 0.05, i * 0.05, 0.3 - i * 0.2)); }
  thump(v = 0.5) {
    // a snowball landing: low soft thud plus a puff of packed snow
    if (!this.ctx) return;
    const c = this.ctx, t = c.currentTime, o = c.createOscillator(), g = c.createGain();
    o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(48, t + 0.18);
    g.gain.setValueAtTime(v * 0.5, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
    o.connect(g); g.connect(this.bus); o.start(t); o.stop(t + 0.35);
    const n = c.createBufferSource(); n.buffer = this.noise;
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1400;
    const ng = c.createGain(); ng.gain.setValueAtTime(v * 0.35, t); ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.25);
    n.connect(lp); lp.connect(ng); ng.connect(this.bus); n.start(t, Math.random() * 0.5, 0.3);
  }
  sleighBells(dur = 9) {
    // bells passing from left to right with Santa
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime;
    for (let k = 0; k < dur * 7; k++) {
      const u = k / (dur * 7), env = Math.sin(u * Math.PI);
      this.jingle(t0 + k / 7 + Math.random() * 0.03, 0.05 * env + 0.005, -0.9 + u * 1.8);
    }
  }

  /* ----- the song ----- */
  start() {
    const c = this.resume(); if (!c || this.playing) return;
    this.playing = true;
    this.nextTime = c.currentTime + 0.15;
    this.queue = [];
    this.timer = setInterval(() => this.schedule(), 40);
  }
  buildLoop() {
    // returns [time offset, fn] events for one pass of both tunes
    const ev = [];
    let beat = 60 / 132, t = 0;
    // a little intro: bells and a rising arpeggio
    ['C5', 'E5', 'G5', 'C6'].forEach((n, i) => ev.push([i * beat * 0.5, (at) => this.box(at, hz(N(n)), 0.16, -0.3 + i * 0.2)]));
    t = beat * 3;
    // Jingle Bells chorus
    let pos = 0;
    for (const [n, b] of JINGLE) {
      if (n) { const at = t + pos * beat; ev.push([at, (x) => this.box(x, hz(N(n)), 0.22)]); ev.push([at + 0.002, (x) => this.box(x, hz(N(n) + 12), 0.05, 0.3)]); }
      pos += b;
    }
    JINGLE_CHORDS.forEach((ch, bar) => {
      const at = t + bar * 4 * beat, [root, ...up] = CHORD[ch];
      ev.push([at, (x) => this.pluck(x, hz(N(root)), 0.13)]);
      ev.push([at + 2 * beat, (x) => this.pluck(x, hz(N(root) + 7), 0.09)]);
      ev.push([at, (x) => this.pad(x, up, 4 * beat, 0.022)]);
      for (let e = 0; e < 8; e++) ev.push([at + e * beat / 2, (x) => this.jingle(x, e % 2 ? 0.035 : 0.06)]);
    });
    t += pos * beat + beat * 2;
    // We Wish You a Merry Christmas, a touch slower, in 3
    beat = 60 / 150; pos = 0;
    for (const [n, b] of WISH) {
      if (n) { const at = t + pos * beat; ev.push([at, (x) => this.box(x, hz(N(n)), 0.2)]); ev.push([at + 0.002, (x) => this.box(x, hz(N(n) - 12), 0.06, -0.3)]); }
      pos += b;
    }
    WISH_CHORDS.forEach((ch, bar) => {
      const at = t + (1 + bar * 3) * beat, [root, ...up] = CHORD[ch];
      ev.push([at, (x) => this.pluck(x, hz(N(root)), 0.12)]);
      ev.push([at, (x) => this.pad(x, up, 3 * beat, 0.02)]);
      for (let e = 0; e < 3; e++) ev.push([at + e * beat, (x) => this.jingle(x, e === 0 ? 0.055 : 0.03)]);
    });
    t += pos * beat + beat * 3;
    return { ev: ev.sort((a, b) => a[0] - b[0]), len: t };
  }
  schedule() {
    const c = this.ctx; if (!c) return;
    if (!this.loop) this.loop = this.buildLoop();
    while (this.nextTime < c.currentTime + 0.3) {
      if (!this.queue.length) { const base = this.nextTime; this.queue = this.loop.ev.map(([o, f]) => [base + o, f]); this.loopEnd = base + this.loop.len; }
      const [at, f] = this.queue[0];
      if (at > c.currentTime + 0.3) { this.nextTime = at; break; }
      this.queue.shift();
      if (this.on) f(Math.max(at, c.currentTime));
      this.nextTime = this.queue.length ? this.queue[0][0] : this.loopEnd;
    }
  }
}
