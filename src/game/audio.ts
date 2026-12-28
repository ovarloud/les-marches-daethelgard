// Subtle medieval Dorian lute/harp ambiance and gentle UI foley via Web Audio API

class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private loopTimer: number | null = null;
  private step = 0;

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => undefined);
    }
    return this.ctx;
  }

  public unlock(): void {
    this.ensureContext();
    if (!this.muted && this.loopTimer === null && typeof window !== 'undefined') {
      this.startAmbient();
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    if (this.muted) {
      this.stopAmbient();
    } else {
      this.unlock();
      this.playParchment();
    }
    return this.muted;
  }

  private startAmbient(): void {
    if (this.loopTimer !== null) return;
    // D Dorian harp notes (gentle, warm, very quiet)
    const scale = [293.66, 329.63, 349.23, 392.0, 440.0, 493.88, 523.25, 587.33];
    const pattern = [0, 4, 2, 3, 4, 5, 4, 2, 1, 3, 4, 0, 2, 6, 4, 0];
    this.loopTimer = window.setInterval(() => {
      if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
      const now = this.ctx.currentTime;
      const noteIdx = pattern[this.step % pattern.length];
      this.step += 1;
      const freq = scale[noteIdx];
      this.pluck(freq, now, 0.022, 1.9);
      if (this.step % 4 === 1) {
        this.pluck(freq / 2, now, 0.018, 2.8);
      }
    }, 1550);
  }

  private stopAmbient(): void {
    if (this.loopTimer !== null) {
      window.clearInterval(this.loopTimer);
      this.loopTimer = null;
    }
  }

  private pluck(freq: number, startTime: number, gainAmt: number, dur: number): void {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, startTime);
    g.gain.setValueAtTime(0.0001, startTime);
    g.gain.exponentialRampToValueAtTime(gainAmt, startTime + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, startTime + dur);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(startTime);
    osc.stop(startTime + dur + 0.05);
  }

  public playParchment(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.pluck(440, ctx.currentTime, 0.03, 0.16);
  }

  public playGold(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    this.pluck(880, t, 0.045, 0.25);
    this.pluck(1174.66, t + 0.07, 0.04, 0.35);
  }

  public playHammer(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    this.pluck(196, t, 0.06, 0.15);
    this.pluck(293.66, t + 0.09, 0.05, 0.22);
  }

  public playSword(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    this.pluck(620, t, 0.05, 0.12);
    this.pluck(220, t + 0.06, 0.06, 0.22);
  }

  public playTurnBell(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    this.pluck(587.33, t, 0.04, 0.85);
    this.pluck(440, t + 0.05, 0.03, 0.9);
  }

  public playHorn(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    this.pluck(293.66, t, 0.055, 0.6);
    this.pluck(440, t + 0.2, 0.055, 0.9);
    this.pluck(587.33, t + 0.42, 0.06, 1.1);
  }
}

export const soundEngine = new SoundEngine();
