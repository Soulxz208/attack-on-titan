/* AudioManager — toàn bộ âm thanh tổng hợp bằng Web Audio API (không cần file). */
G.AudioManager = {
  ctx: null, master: null, noise: null, enabled: true, crowd: null,
  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      this.ctx = new AC();
      this.master = this.ctx.createGain(); this.master.gain.value = this.enabled ? 0.55 : 0;
      this.master.connect(this.ctx.destination);
      const len = this.ctx.sampleRate * 2, buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this.noise = buf;
    } catch (e) { this.ctx = null; }
  },
  setEnabled(on) { this.enabled = on; if (this.master) this.master.gain.value = on ? 0.55 : 0; },
  _env(g, t, a, peak, d) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); },
  _noise(t, dur, freq, q, peak, type) {
    const s = this.ctx.createBufferSource(); s.buffer = this.noise;
    const f = this.ctx.createBiquadFilter(); f.type = type || 'bandpass'; f.frequency.value = freq; f.Q.value = q || 1;
    const g = this.ctx.createGain(); this._env(g, t, 0.005, peak, dur);
    s.connect(f); f.connect(g); g.connect(this.master); s.start(t, Math.random()); s.stop(t + dur + 0.05);
    return { s, f, g };
  },
  _tone(t, type, f0, f1, dur, peak) {
    const o = this.ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t);
    if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = this.ctx.createGain(); this._env(g, t, 0.006, peak, dur);
    o.connect(g); g.connect(this.master); o.start(t); o.stop(t + dur + 0.05);
    return o;
  },
  play(name, p) {
    if (!this.ctx || !this.enabled) return;
    const t = this.ctx.currentTime; p = p || 0.5;
    switch (name) {
      case 'bump': this._noise(t, 0.08, 900, 1.2, 0.5); this._tone(t, 'sine', 220, 90, 0.1, 0.4); break;
      case 'set': this._noise(t, 0.05, 1600, 2, 0.35); this._tone(t, 'triangle', 520, 300, 0.07, 0.2); break;
      case 'spike':
        this._noise(t, 0.12 + p * 0.1, 1200 + p * 800, 0.8, 0.9);
        this._tone(t, 'sine', 180, 45, 0.25, 0.9 * Math.min(1, 0.5 + p)); break;
      case 'serve': this._noise(t, 0.09, 1400, 1, 0.7); this._tone(t, 'sine', 200, 70, 0.15, 0.6); break;
      case 'block': this._noise(t, 0.1, 700, 0.8, 0.9); this._tone(t, 'square', 140, 60, 0.12, 0.3); break;
      case 'net': this._noise(t, 0.25, 400, 0.6, 0.4, 'lowpass'); break;
      case 'land': this._noise(t, 0.16, 300, 0.7, 0.8, 'lowpass'); this._tone(t, 'sine', 120, 40, 0.2, 0.8); break;
      case 'squeak': this._tone(t, 'sine', 2400 + Math.random() * 900, 3600, 0.06, 0.07); break;
      case 'whistle': {
        const o = this._tone(t, 'sine', 2900, 2850, 0.55, 0.35);
        const lfo = this.ctx.createOscillator(), lg = this.ctx.createGain(); lfo.frequency.value = 38; lg.gain.value = 120;
        lfo.connect(lg); lg.connect(o.frequency); lfo.start(t); lfo.stop(t + 0.6);
        break; }
      case 'cheer': {
        const n = this._noise(t, 1.6, 1100, 0.4, 0.35); n.g.gain.cancelScheduledValues(t);
        n.g.gain.setValueAtTime(0.0001, t); n.g.gain.exponentialRampToValueAtTime(0.35 * (0.6 + p), t + 0.25); n.g.gain.exponentialRampToValueAtTime(0.0001, t + 1.8);
        break; }
      case 'click': this._tone(t, 'triangle', 880, 660, 0.05, 0.15); break;
      case 'skill': this._tone(t, 'sawtooth', 220, 880, 0.35, 0.25); this._noise(t + 0.05, 0.5, 3000, 0.5, 0.25, 'highpass'); break;
      case 'hype': this._tone(t, 'square', 660, 990, 0.12, 0.12); this._tone(t + 0.1, 'square', 990, 1320, 0.15, 0.12); break;
      case 'gachaUp': this._noise(t, 0.9, 2000, 0.4, 0.3); this._tone(t, 'sine', 300, 1400, 0.9, 0.2); break;
      case 'gachaBoom': {
        this._noise(t, 0.6, 500, 0.4, 1, 'lowpass'); this._tone(t, 'sine', 150, 35, 0.6, 1);
        const notes = [523, 659, 784, 1046, 1318, 1568].slice(0, 2 + Math.round(p * 4));
        notes.forEach((f, i) => this._tone(t + 0.25 + i * 0.09, 'triangle', f, null, 0.35, 0.18));
        break; }
      case 'fanfare': [523, 659, 784, 1046].forEach((f, i) => this._tone(t + i * 0.12, 'square', f, null, 0.25, 0.1)); break;
    }
  },
  startCrowd() {
    if (!this.ctx || this.crowd) return;
    const s = this.ctx.createBufferSource(); s.buffer = this.noise; s.loop = true;
    const f = this.ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 700; f.Q.value = 0.3;
    const g = this.ctx.createGain(); g.gain.value = 0.05;
    s.connect(f); f.connect(g); g.connect(this.master); s.start();
    this.crowd = { s, g };
  },
  stopCrowd() { if (this.crowd) { try { this.crowd.s.stop(); } catch (e) {} this.crowd = null; } }
};
