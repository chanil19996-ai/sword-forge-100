// Web Audio API synthesizer for SWORD FORGE 100 (zero external audio files)

class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;

  setMuted(muted: boolean) {
    this.muted = muted;
  }

  private getContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private tone(
    freq: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    delay = 0,
    endFreq?: number,
  ) {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  private noise(duration: number, volume: number, filterFreq: number, filterType: BiquadFilterType = 'bandpass', delay = 0) {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const bufferSize = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(filterFreq, now);
    filter.Q.setValueAtTime(1.5, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
    src.stop(now + duration + 0.02);
  }

  // Click mining on anvil
  playTap() {
    this.tone(880, 0.06, 'triangle', 0.08, 0, 520);
    this.tone(1760, 0.045, 'sine', 0.04, 0, 1320);
  }

  // Forge hammer anticipation strike
  playHammer() {
    this.tone(185, 0.14, 'triangle', 0.18, 0, 72);
    this.tone(1140, 0.12, 'square', 0.05, 0, 820);
    this.noise(0.08, 0.12, 2400, 'bandpass');
  }

  // Enhance success / great success / hidden awakening
  playSuccess(great = false) {
    const notes = great ? [523.25, 659.25, 783.99, 1046.5, 1318.5] : [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, i) => {
      this.tone(f, great ? 0.28 : 0.2, 'triangle', great ? 0.15 : 0.12, i * 0.055);
      this.tone(f * 2, 0.14, 'sine', 0.045, i * 0.055);
    });
  }

  playKeep() {
    this.tone(320, 0.14, 'sine', 0.1, 0, 260);
    this.tone(420, 0.1, 'triangle', 0.05, 0.03, 390);
  }

  playShieldSave() {
    this.tone(440, 0.22, 'sine', 0.13, 0, 880);
    this.tone(660, 0.24, 'triangle', 0.1, 0.06, 990);
    this.noise(0.14, 0.06, 3600, 'highpass', 0.02);
  }

  playDowngrade() {
    this.tone(392, 0.18, 'sawtooth', 0.09, 0, 240);
    this.tone(293.66, 0.26, 'triangle', 0.11, 0.09, 165);
  }

  playDestroy() {
    this.noise(0.42, 0.24, 1400, 'bandpass');
    this.noise(0.28, 0.16, 4200, 'highpass', 0.03);
    this.tone(130, 0.45, 'sawtooth', 0.16, 0, 36);
    this.tone(920, 0.14, 'square', 0.06, 0.05, 220);
    this.tone(640, 0.16, 'triangle', 0.06, 0.14, 180);
  }

  playSell() {
    this.tone(1046.5, 0.1, 'sine', 0.11, 0);
    this.tone(1318.5, 0.16, 'sine', 0.12, 0.07);
    this.tone(1567.98, 0.18, 'triangle', 0.07, 0.13);
  }

  playBossHit() {
    this.tone(150, 0.08, 'sawtooth', 0.11, 0, 58);
    this.noise(0.05, 0.09, 1600, 'bandpass');
  }

  playBossClear() {
    const chord = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98];
    chord.forEach((f, i) => {
      this.tone(f, 0.36, 'triangle', 0.13, i * 0.065);
      this.tone(f * 0.5, 0.3, 'sine', 0.07, i * 0.065);
    });
  }

  playUpgrade() {
    this.tone(587.33, 0.1, 'triangle', 0.1, 0);
    this.tone(880, 0.18, 'triangle', 0.12, 0.06);
  }
}

export const sound = new SoundEngine();
