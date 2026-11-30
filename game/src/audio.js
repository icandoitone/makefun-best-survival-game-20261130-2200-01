// Ember Hollow — every sound is synthesized with the Web Audio API, so the game
// ships no audio files and plays offline. Each effect is a tiny oscillator/noise
// envelope; the night drone is a quiet looped pair of detuned sines.
export class SoundBank {
  constructor() {
    this.context = null;
    this.muted = false;
    this.nightNodes = null;
  }

  ensure() {
    if (!this.context) {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return;
      this.context = new AudioContext();
    }
    if (this.context.state === 'suspended') void this.context.resume();
  }

  tone(freq, dur, type, gain, slideTo) {
    if (!this.context || this.muted) return;
    const now = this.context.currentTime;
    const osc = this.context.createOscillator();
    const amp = this.context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + dur);
    amp.gain.setValueAtTime(gain, now);
    amp.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(amp).connect(this.context.destination);
    osc.start(now);
    osc.stop(now + dur);
  }

  noise(dur, gain, lowFreq) {
    if (!this.context || this.muted) return;
    const now = this.context.currentTime;
    const len = Math.max(1, Math.floor(this.context.sampleRate * dur));
    const buffer = this.context.createBuffer(1, len, this.context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.context.createBufferSource();
    src.buffer = buffer;
    const filter = this.context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowFreq;
    const amp = this.context.createGain();
    amp.gain.setValueAtTime(gain, now);
    amp.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    src.connect(filter).connect(amp).connect(this.context.destination);
    src.start(now);
  }

  chop() { this.noise(0.09, 0.25, 900); this.tone(180, 0.08, 'triangle', 0.18, 90); }
  pickup() { this.tone(660, 0.09, 'sine', 0.16, 990); }
  craft() { this.tone(523, 0.12, 'sine', 0.16); setTimeout(() => this.tone(784, 0.16, 'sine', 0.16), 90); }
  eat() { this.tone(420, 0.07, 'sine', 0.14, 300); setTimeout(() => this.tone(520, 0.07, 'sine', 0.12, 380), 80); }
  hurt() { this.tone(140, 0.22, 'sawtooth', 0.22, 60); this.noise(0.15, 0.18, 500); }
  swing() { this.noise(0.12, 0.12, 2400); }
  houndDie() { this.tone(320, 0.3, 'sawtooth', 0.16, 50); }
  dawn() { this.tone(392, 0.25, 'sine', 0.14); setTimeout(() => this.tone(587, 0.35, 'sine', 0.14), 140); }
  fireLit() { this.noise(0.4, 0.2, 1200); this.tone(220, 0.3, 'triangle', 0.12, 330); }
  denied() { this.tone(160, 0.12, 'square', 0.08, 120); }

  startNightDrone() {
    if (!this.context || this.nightNodes) return;
    const oscA = this.context.createOscillator();
    const oscB = this.context.createOscillator();
    const amp = this.context.createGain();
    oscA.type = 'sine';
    oscB.type = 'sine';
    oscA.frequency.value = 55;
    oscB.frequency.value = 55.7;
    amp.gain.value = 0.045;
    oscA.connect(amp);
    oscB.connect(amp);
    amp.connect(this.context.destination);
    oscA.start();
    oscB.start();
    this.nightNodes = { oscA, oscB, amp };
  }

  stopNightDrone() {
    if (!this.nightNodes) return;
    const { oscA, oscB } = this.nightNodes;
    try { oscA.stop(); oscB.stop(); } catch (_) { /* already stopped */ }
    this.nightNodes = null;
  }
}
