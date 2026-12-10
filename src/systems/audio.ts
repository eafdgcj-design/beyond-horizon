/**
 * Procedural Web Audio sound design: no external files, so nothing can 404.
 */
class AudioEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private droneGain: GainNode | null = null;
  private jetGain: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private started = false;
  muted = false;

  init() {
    if (this.ctx) {
      void this.ctx.resume();
      return;
    }
    const Ctor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    const ctx = new Ctor();
    this.ctx = ctx;
    const master = ctx.createGain();
    master.gain.value = this.muted ? 0 : 0.85;
    master.connect(ctx.destination);
    this.master = master;
    this.noise = this.makeNoise(ctx);
    this.startDrone();
    this.startJet();
    this.started = true;
  }

  private makeNoise(ctx: AudioContext): AudioBuffer {
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
    return buffer;
  }

  private startDrone() {
    const ctx = this.ctx;
    if (!ctx || !this.master) return;
    const gain = ctx.createGain();
    gain.gain.value = 0.16;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 380;
    filter.Q.value = 0.8;

    const freqs = [41.2, 61.7, 92.5];
    freqs.forEach((f, i) => {
      const osc = ctx.createOscillator();
      osc.type = i === 2 ? 'triangle' : 'sine';
      osc.frequency.value = f;
      osc.detune.value = i * 6 - 6;
      const g = ctx.createGain();
      g.gain.value = i === 0 ? 0.6 : 0.22;
      osc.connect(g);
      g.connect(filter);
      osc.start();
    });

    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.07;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 90;
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);
    lfo.start();

    filter.connect(gain);
    gain.connect(this.master);
    this.droneGain = gain;
  }

  private startJet() {
    const ctx = this.ctx;
    if (!ctx || !this.master || !this.noise) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 620;
    filter.Q.value = 0.7;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    src.start();
    this.jetGain = gain;
  }

  setMuted(muted: boolean) {
    this.muted = muted;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(muted ? 0 : 0.85, this.ctx.currentTime, 0.06);
    }
  }

  setJet(active: boolean) {
    if (!this.ctx || !this.jetGain) return;
    this.jetGain.gain.setTargetAtTime(active ? 0.32 : 0, this.ctx.currentTime, active ? 0.05 : 0.12);
  }

  footstep(intensity = 1, surface: 'rock' | 'water' | 'snow' | 'metal' = 'rock') {
    const ctx = this.ctx;
    if (!ctx || !this.master || !this.noise || this.muted) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    const gain = ctx.createGain();
    const now = ctx.currentTime;
    // Each surface gets its own voice: water is a wet slap, snow a soft crunch,
    // metal a short ringing tap, rock the plain boot thud.
    let peak = 0.09;
    let length = 0.16;
    if (surface === 'water') {
      filter.frequency.value = 340 + Math.random() * 90;
      filter.Q.value = 0.8;
      peak = 0.11;
      length = 0.28;
    } else if (surface === 'snow') {
      filter.frequency.value = 1350 + Math.random() * 320;
      filter.Q.value = 0.7;
      peak = 0.062;
      length = 0.13;
    } else if (surface === 'metal') {
      filter.frequency.value = 1750 + Math.random() * 400;
      filter.Q.value = 2.6;
      peak = 0.055;
      length = 0.11;
    } else {
      filter.frequency.value = 720 + Math.random() * 180;
      filter.Q.value = 1.4;
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak * intensity), now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + length);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    src.start(now, Math.random());
    src.stop(now + length + 0.04);
  }

  /** Radio static: a short hiss before a transmission. */
  static(duration = 0.4) {
    const ctx = this.ctx;
    if (!ctx || !this.master || !this.noise || this.muted) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 1600;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.05, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    src.start(now, Math.random() * 0.4);
    src.stop(now + duration + 0.05);
  }

  /** Suit breathing: a soft filtered rush, harder when the tank is low. */
  breath(intensity = 0.5) {
    const ctx = this.ctx;
    if (!ctx || !this.master || !this.noise || this.muted) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 480 + intensity * 260;
    filter.Q.value = 0.7;
    const gain = ctx.createGain();
    const peak = 0.03 + intensity * 0.06;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(peak, now + 0.28);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.95);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    src.start(now, Math.random() * 0.5);
    src.stop(now + 1);
  }

  /** Heartbeat under the breathing when oxygen runs low. */
  heartbeat(intensity = 0.5) {
    const ctx = this.ctx;
    if (!ctx || !this.master || this.muted) return;
    const now = ctx.currentTime;
    for (const [offset, amp] of [[0, 1], [0.16, 0.62]] as const) {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(62, now + offset);
      osc.frequency.exponentialRampToValueAtTime(38, now + offset + 0.16);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now + offset);
      gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, (0.05 + intensity * 0.07) * amp), now + offset + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.22);
      osc.connect(gain);
      gain.connect(this.master);
      osc.start(now + offset);
      osc.stop(now + offset + 0.24);
    }
  }

  /** Heavy landing: a low body thump under the boot noise. */
  thud(strength = 0.6) {
    const ctx = this.ctx;
    if (!ctx || !this.master || this.muted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(96, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.22);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, 0.14 * strength), now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.3);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.32);
  }

  chime() {
    const ctx = this.ctx;
    if (!ctx || !this.master || this.muted) return;
    const now = ctx.currentTime;
    [880, 1320, 1760].forEach((f, i) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = f;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now + i * 0.06);
      gain.gain.exponentialRampToValueAtTime(0.12, now + i * 0.06 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.06 + 0.7);
      osc.connect(gain);
      gain.connect(this.master!);
      osc.start(now + i * 0.06);
      osc.stop(now + i * 0.06 + 0.8);
    });
  }

  lock() {
    const ctx = this.ctx;
    if (!ctx || !this.master || this.muted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(1040, now + 0.09);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.07, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  rumble() {
    const ctx = this.ctx;
    if (!ctx || !this.master || this.muted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(70, now);
    osc.frequency.exponentialRampToValueAtTime(28, now + 2.4);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.28, now + 0.35);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 2.6);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(now);
    osc.stop(now + 2.7);
  }

  setAmbientLevel(level: number) {
    if (!this.ctx || !this.droneGain) return;
    this.droneGain.gain.setTargetAtTime(level, this.ctx.currentTime, 0.3);
  }

  get running() {
    return this.started;
  }
}

export const audio = new AudioEngine();
