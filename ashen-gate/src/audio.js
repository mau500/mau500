// Sons sintetizados com Web Audio: nenhum arquivo externo.
export class AudioFX {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.eco = 0;
    this.birdT = 3;
  }

  init() {
    if (this.ctx) { this.ctx.resume?.(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try { this.ctx = new AC(); } catch { return; }
    const c = this.ctx;
    this.master = c.createGain();
    this.master.gain.value = 0.55;
    this.master.connect(c.destination);
    const len = c.sampleRate * 2;
    this.noiseBuf = c.createBuffer(1, len, c.sampleRate);
    const d = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this._ambient();
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.55;
    return this.muted;
  }

  _noise(dur, { f0 = 800, f1 = f0, q = 1, gain = 0.3, attack = 0.005, type = 'bandpass', delay = 0 } = {}) {
    const c = this.ctx; if (!c) return;
    const t = c.currentTime + delay;
    const src = c.createBufferSource();
    src.buffer = this.noiseBuf;
    const f = c.createBiquadFilter();
    f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(f0, t);
    f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(this.master);
    src.start(t, Math.random()); src.stop(t + dur + 0.05);
  }

  _tone(freq, dur, { type = 'sine', gain = 0.2, f1 = null, attack = 0.01, delay = 0 } = {}) {
    const c = this.ctx; if (!c) return;
    const t = c.currentTime + delay;
    const o = c.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(this.master);
    o.start(t); o.stop(t + dur + 0.05);
  }

  swing(heavy = false) { this._noise(heavy ? 0.42 : 0.24, { f0: heavy ? 500 : 900, f1: heavy ? 2200 : 3200, q: 1.4, gain: heavy ? 0.22 : 0.16, attack: 0.05 }); }
  hit() { this._noise(0.16, { f0: 1600, f1: 300, q: 0.8, gain: 0.35 }); this._tone(120, 0.18, { type: 'triangle', gain: 0.4, f1: 50 }); }
  stoneHit() { this._noise(0.12, { f0: 3000, f1: 900, q: 2, gain: 0.3 }); this._tone(210, 0.12, { type: 'square', gain: 0.08, f1: 90 }); }
  hurt() { this._tone(90, 0.3, { type: 'sawtooth', gain: 0.25, f1: 40 }); this._noise(0.2, { f0: 600, f1: 150, gain: 0.3 }); }
  roll() { this._noise(0.35, { f0: 300, f1: 180, q: 0.6, gain: 0.18, attack: 0.04, type: 'lowpass' }); }
  dodge() { this._tone(880, 0.12, { gain: 0.05, f1: 1320 }); }
  step() { this._noise(0.06, { f0: 500, f1: 200, gain: 0.04, type: 'lowpass' }); }
  pickup() { this._tone(660, 0.25, { gain: 0.12 }); this._tone(990, 0.35, { gain: 0.1, delay: 0.09 }); }
  ui() { this._tone(520, 0.08, { gain: 0.05, type: 'triangle' }); }
  uiOk() { this._tone(700, 0.12, { gain: 0.08, type: 'triangle' }); this._tone(1050, 0.18, { gain: 0.06, type: 'triangle', delay: 0.06 }); }
  denied() { this._tone(180, 0.2, { gain: 0.1, type: 'square', f1: 140 }); }
  drink() { this._noise(0.5, { f0: 400, f1: 900, q: 3, gain: 0.08, attack: 0.1 }); this._tone(523, 0.6, { gain: 0.08, delay: 0.35 }); this._tone(784, 0.8, { gain: 0.06, delay: 0.45 }); }
  plant() { this._noise(0.3, { f0: 250, f1: 120, gain: 0.2, type: 'lowpass' }); [392, 494, 587, 784].forEach((f, i) => this._tone(f, 0.7, { gain: 0.07, delay: 0.25 + i * 0.1 })); }
  fountain() {
    [262, 330, 392, 523, 659, 784].forEach((f, i) => this._tone(f, 2.2, { gain: 0.08, delay: i * 0.12, attack: 0.02 }));
    this._noise(2.4, { f0: 2000, f1: 5000, q: 0.5, gain: 0.05, attack: 0.5, type: 'highpass' });
  }
  restore() { [196, 294, 392, 494, 587, 740, 988].forEach((f, i) => this._tone(f, 2.6, { gain: 0.07, delay: i * 0.16, type: i % 2 ? 'sine' : 'triangle' })); }
  windup() { this._noise(0.4, { f0: 180, f1: 420, q: 4, gain: 0.08, attack: 0.3 }); }
  slam() { this._tone(60, 0.6, { type: 'sine', gain: 0.6, f1: 28 }); this._noise(0.5, { f0: 800, f1: 90, gain: 0.35, type: 'lowpass' }); }
  shoot() { this._tone(300, 0.3, { type: 'sawtooth', gain: 0.06, f1: 120 }); }
  breath() { this._noise(1.4, { f0: 300, f1: 900, q: 0.7, gain: 0.2, attack: 0.2 }); }
  roar() { this._tone(70, 1.3, { type: 'sawtooth', gain: 0.18, f1: 45, attack: 0.1 }); this._noise(1.2, { f0: 400, f1: 150, q: 1, gain: 0.25, attack: 0.1 }); }
  levelUp() { [392, 523, 659, 784, 1047].forEach((f, i) => this._tone(f, 0.9, { gain: 0.07, delay: i * 0.07 })); }
  death() { this._tone(110, 3.2, { type: 'sawtooth', gain: 0.12, f1: 55, attack: 0.3 }); this._tone(164, 3.2, { type: 'sine', gain: 0.12, f1: 82, attack: 0.3 }); }
  bossDown() { [131, 196, 262, 330, 392].forEach((f, i) => this._tone(f, 4, { gain: 0.1, delay: i * 0.25, attack: 0.3 })); }
  gate() { this._tone(55, 2.5, { type: 'sawtooth', gain: 0.1, f1: 50, attack: 0.5 }); this._noise(2.5, { f0: 200, f1: 120, gain: 0.2, attack: 0.3, type: 'lowpass' }); }
  fog() { this._noise(1.1, { f0: 2400, f1: 600, q: 0.6, gain: 0.12, attack: 0.3 }); }

  _ambient() {
    const c = this.ctx;
    const src = c.createBufferSource();
    src.buffer = this.noiseBuf; src.loop = true;
    const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 380;
    this.windGain = c.createGain(); this.windGain.gain.value = 0.12;
    const lfo = c.createOscillator(); lfo.frequency.value = 0.08;
    const lfoG = c.createGain(); lfoG.gain.value = 180;
    lfo.connect(lfoG); lfoG.connect(f.frequency);
    src.connect(f); f.connect(this.windGain); this.windGain.connect(this.master);
    src.start(); lfo.start();

    // Música de chefe: drone grave com pulso.
    this.bossGain = c.createGain(); this.bossGain.gain.value = 0;
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 420;
    const pulse = c.createGain(); pulse.gain.value = 0.6;
    const pl = c.createOscillator(); pl.frequency.value = 1.6;
    const plg = c.createGain(); plg.gain.value = 0.4;
    pl.connect(plg); plg.connect(pulse.gain);
    for (const [fr, ty] of [[55, 'sawtooth'], [82.4, 'sawtooth'], [110.5, 'triangle'], [65.4, 'square']]) {
      const o = c.createOscillator(); o.type = ty; o.frequency.value = fr;
      const og = c.createGain(); og.gain.value = ty === 'square' ? 0.04 : 0.09;
      o.connect(og); og.connect(lp); o.start();
    }
    lp.connect(pulse); pulse.connect(this.bossGain); this.bossGain.connect(this.master);
    pl.start();
  }

  setBoss(on) {
    if (!this.ctx) return;
    const g = this.bossGain.gain;
    g.cancelScheduledValues(this.ctx.currentTime);
    g.setTargetAtTime(on ? 0.5 : 0, this.ctx.currentTime, on ? 0.8 : 1.5);
  }

  update(dt, eco) {
    if (!this.ctx) return;
    this.windGain.gain.value = 0.12 * (1 - eco * 0.6);
    this.birdT -= dt;
    if (this.birdT <= 0) {
      this.birdT = 1.5 + Math.random() * (7 - eco * 5);
      if (Math.random() < eco) {
        const base = 1800 + Math.random() * 1600;
        const n = 2 + Math.floor(Math.random() * 4);
        for (let i = 0; i < n; i++) this._tone(base, 0.09, { gain: 0.025, f1: base * 1.35, delay: i * 0.11 });
      }
    }
  }
}
