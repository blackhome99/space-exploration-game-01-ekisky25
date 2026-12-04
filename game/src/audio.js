// Sound. One job: small synthesized blips, no audio files.
//
// Everything is guarded: if the browser has no AudioContext (or the
// player never gestures), the game stays silent and keeps working.

export function createAudio() {
  const api = {
    ctx: null,
    muted: false,
    hum: null,
    ensure() {
      if (this.ctx || typeof window === 'undefined') return;
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        this.ctx = new AC();
      } catch (e) {
        this.ctx = null;
      }
    },
    resume() {
      this.ensure();
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    },
    tone(freq, dur, type = 'sine', vol = 0.08, slideTo = 0) {
      if (!this.ctx || this.muted) return;
      try {
        const t0 = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, t0);
        if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
        gain.gain.setValueAtTime(vol, t0);
        gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(t0);
        osc.stop(t0 + dur + 0.02);
      } catch (e) {
        // Silence is fine.
      }
    },
    blip() { this.tone(880, 0.14, 'sine', 0.07, 1320); },
    tick() { this.tone(520, 0.08, 'square', 0.05, 700); },
    clunk() { this.tone(140, 0.18, 'square', 0.09, 70); },
    chime() {
      this.tone(660, 0.16, 'sine', 0.08);
      setTimeout(() => this.tone(880, 0.16, 'sine', 0.08), 90);
      setTimeout(() => this.tone(1320, 0.3, 'sine', 0.08), 180);
    },
    alarm() { this.tone(220, 0.4, 'sawtooth', 0.07, 180); },
    fanfare() {
      [523, 659, 784, 1047].forEach((f, i) =>
        setTimeout(() => this.tone(f, 0.28, 'triangle', 0.09), i * 120));
    },
    // A low hum while the engine burns.
    setThrust(on) {
      if (!this.ctx || this.muted) return;
      try {
        if (on && !this.hum) {
          const osc = this.ctx.createOscillator();
          const gain = this.ctx.createGain();
          const filt = this.ctx.createBiquadFilter();
          osc.type = 'sawtooth';
          osc.frequency.value = 52;
          filt.type = 'lowpass';
          filt.frequency.value = 240;
          gain.gain.value = 0.035;
          osc.connect(filt);
          filt.connect(gain);
          gain.connect(this.ctx.destination);
          osc.start();
          this.hum = { osc, gain };
        } else if (!on && this.hum) {
          this.hum.osc.stop();
          this.hum = null;
        }
      } catch (e) {
        this.hum = null;
      }
    },
  };
  return api;
}
