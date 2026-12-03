class CozyAudioEngine {
  private ctx: AudioContext | null = null;
  private muted = false;

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  setMuted(muted: boolean) {
    this.muted = muted;
  }

  isMuted(): boolean {
    return this.muted;
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType = 'sine',
    volume = 0.08,
    delay = 0
  ) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playTap() {
    this.playTone(587.33, 0.08, 'sine', 0.05);
  }

  playHarvest() {
    this.playTone(523.25, 0.14, 'triangle', 0.08, 0);
    this.playTone(659.25, 0.16, 'triangle', 0.08, 0.07);
    this.playTone(783.99, 0.22, 'sine', 0.09, 0.14);
  }

  playGift() {
    this.playTone(587.33, 0.16, 'sine', 0.08, 0);
    this.playTone(739.99, 0.16, 'sine', 0.08, 0.08);
    this.playTone(880, 0.28, 'triangle', 0.09, 0.16);
  }

  playCraft() {
    this.playTone(440, 0.1, 'triangle', 0.07, 0);
    this.playTone(554.37, 0.12, 'triangle', 0.07, 0.08);
    this.playTone(659.25, 0.2, 'sine', 0.08, 0.16);
  }

  playPlace() {
    this.playTone(392, 0.09, 'sine', 0.07, 0);
    this.playTone(523.25, 0.12, 'triangle', 0.07, 0.05);
  }

  playCelebrate() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this.playTone(n, 0.26, 'triangle', 0.08, idx * 0.09);
    });
  }

  playDoor() {
    this.playTone(349.23, 0.12, 'sine', 0.06, 0);
    this.playTone(440, 0.16, 'sine', 0.06, 0.07);
  }
}

export const cozyAudio = new CozyAudioEngine();
