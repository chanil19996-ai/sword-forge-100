// Web Audio API synthesizer + Capacitor native Haptics (with web vibrate fallback)

import { Capacitor } from '@capacitor/core';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';

export type HapticType = 'light' | 'medium' | 'heavy' | 'success' | 'error';

const HAPTIC_PATTERNS: Record<HapticType, number | number[]> = {
  light: 12,
  medium: 26,
  heavy: [40, 24, 55],
  success: [18, 30, 35],
  error: [55, 35, 70],
};

export function triggerHaptic(type: HapticType): void {
  if (Capacitor.isNativePlatform()) {
    try {
      if (type === 'light') {
        void Haptics.impact({ style: ImpactStyle.Light }).catch(() => {});
      } else if (type === 'medium') {
        void Haptics.impact({ style: ImpactStyle.Medium }).catch(() => {});
      } else if (type === 'heavy') {
        void Haptics.impact({ style: ImpactStyle.Heavy }).catch(() => {});
      } else if (type === 'success') {
        void Haptics.notification({ type: NotificationType.Success }).catch(() => {});
      } else {
        void Haptics.notification({ type: NotificationType.Error }).catch(() => {});
      }
    } catch {
      // Ignore native haptic errors
    }
    return;
  }

  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
  try {
    navigator.vibrate(HAPTIC_PATTERNS[type]);
  } catch {
    // Safely ignore unsupported devices
  }
}

class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;

  setMuted(muted: boolean) {
    this.muted = muted;
  }

  suspend() {
    if (this.ctx && this.ctx.state === 'running') {
      void this.ctx.suspend().catch(() => {});
    }
  }

  resume() {
    if (!this.muted && this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
  }

  private getContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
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

  private noise(
    duration: number,
    volume: number,
    filterFreq: number,
    filterType: BiquadFilterType = 'bandpass',
    delay = 0,
  ) {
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

  playHammer() {
    this.tone(185, 0.14, 'triangle', 0.18, 0, 72);
    this.tone(1140, 0.12, 'square', 0.05, 0, 820);
    this.noise(0.08, 0.12, 2400, 'bandpass');
  }

  playOmen(rainbow = false) {
    this.tone(220, 0.44, 'sawtooth', 0.09, 0, rainbow ? 1320 : 880);
    this.tone(330, 0.42, 'triangle', 0.11, 0.03, rainbow ? 1760 : 1100);
    this.noise(0.38, 0.08, rainbow ? 3400 : 2200, 'bandpass', 0.02);
  }

  playCrack() {
    this.noise(0.26, 0.2, 1650, 'bandpass');
    this.tone(145, 0.32, 'sawtooth', 0.15, 0, 44);
    this.tone(760, 0.11, 'square', 0.06, 0.04, 240);
  }

  playRevive() {
    this.noise(0.18, 0.22, 4800, 'highpass');
    const chord = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98, 2093.0];
    chord.forEach((f, i) => {
      this.tone(f, 0.42, 'triangle', 0.14, i * 0.04);
      this.tone(f * 0.5, 0.34, 'sine', 0.07, i * 0.04);
    });
  }

  playSuccess(great = false) {
    const notes = great
      ? [523.25, 659.25, 783.99, 1046.5, 1318.5]
      : [523.25, 659.25, 783.99, 1046.5];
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

  playUpgrade() {
    this.tone(587.33, 0.1, 'triangle', 0.1, 0);
    this.tone(880, 0.18, 'triangle', 0.12, 0.06);
  }

  playReforge() {
    this.tone(740, 0.12, 'triangle', 0.1, 0, 1180);
    this.tone(1180, 0.18, 'sine', 0.09, 0.06, 1480);
    this.noise(0.09, 0.07, 3200, 'highpass', 0.02);
  }

  playRuneLight(index: number) {
    const freqs = [523.25, 659.25, 987.77];
    const f = freqs[index] ?? 783.99;
    this.tone(f, 0.2, 'triangle', 0.13, 0, f * 1.12);
    this.tone(f * 2, 0.14, 'sine', 0.06, 0.02);
  }

  playResonanceResult(highTier: boolean) {
    const notes = highTier
      ? [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98]
      : [440, 554.37, 659.25, 880];
    notes.forEach((f, i) => {
      this.tone(f, highTier ? 0.34 : 0.22, 'triangle', highTier ? 0.14 : 0.1, i * 0.055);
    });
  }
}

export const sound = new SoundEngine();
