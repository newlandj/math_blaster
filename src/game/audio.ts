import type { GameSoundEvent } from '../shared/types';

class ArcadeAudio {
  private ctx: AudioContext | null = null;
  private muted = false;

  constructor() {
    try {
      const saved = typeof window !== 'undefined' ? window.localStorage.getItem('starpede_muted') : null;
      if (saved === 'true') this.muted = true;
    } catch {
      // ignore storage failures
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(val: boolean) {
    this.muted = val;
    try {
      window.localStorage.setItem('starpede_muted', String(val));
    } catch {
      // ignore
    }
  }

  public unlock() {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  private tone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType = 'sine',
    gainVal = 0.08,
    delay = 0,
  ) {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx) return;

    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqEnd), now + duration);

    gain.gain.setValueAtTime(gainVal, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  public playEvent(ev: GameSoundEvent) {
    switch (ev) {
      case 'LASER':
        this.tone(760, 260, 0.075, 'triangle', 0.045);
        break;
      case 'HIT':
        this.tone(320, 140, 0.06, 'square', 0.035);
        break;
      case 'EXPLOSION':
        this.tone(240, 55, 0.18, 'sawtooth', 0.07);
        break;
      case 'PLAYER_HIT':
        this.tone(300, 65, 0.34, 'sawtooth', 0.11);
        break;
      case 'POWERUP':
        this.tone(523, 659, 0.1, 'triangle', 0.08, 0);
        this.tone(659, 988, 0.14, 'triangle', 0.08, 0.08);
        break;
      case 'BOSS_ALERT':
        this.tone(220, 330, 0.18, 'sawtooth', 0.09, 0);
        this.tone(220, 330, 0.18, 'sawtooth', 0.09, 0.22);
        break;
      case 'WAVE_CLEAR':
        this.tone(523, 523, 0.1, 'triangle', 0.08, 0);
        this.tone(659, 659, 0.1, 'triangle', 0.08, 0.09);
        this.tone(784, 1046, 0.2, 'triangle', 0.09, 0.18);
        break;
      case 'MATH_CORRECT':
        this.tone(587, 784, 0.11, 'sine', 0.1, 0);
        this.tone(784, 1175, 0.18, 'sine', 0.1, 0.1);
        break;
      case 'MATH_WRONG':
        this.tone(240, 175, 0.18, 'triangle', 0.08);
        break;
    }
  }
}

export const arcadeAudio = new ArcadeAudio();
