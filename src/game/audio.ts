export class GameAudio {
  private ctx: AudioContext | null = null;
  private muted = false;
  private musicTimer: number | null = null;
  private musicStep = 0;
  private musicPlaying = false;
  private starMode = false;

  public unlock(): void {
    if (!this.ctx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (muted) {
      this.stopMusic();
    } else if (this.musicPlaying) {
      this.startMusicLoop();
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  public setStarMode(enabled: boolean): void {
    this.starMode = enabled;
  }

  public startMusic(): void {
    this.musicPlaying = true;
    if (!this.muted) {
      this.unlock();
      this.startMusicLoop();
    }
  }

  public stopMusic(): void {
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  public pauseMusic(): void {
    this.musicPlaying = false;
    this.stopMusic();
  }

  public dispose(): void {
    this.pauseMusic();
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }

  private startMusicLoop(): void {
    this.stopMusic();
    if (this.muted) return;

    // Playful upbeat original sunny C-major adventure loop (inspired by classic platformers)
    const melody: Array<number | null> = [
      659, 659, null, 659, null, 523, 659, null,
      784, null, null, null, 392, null, null, null,
      523, null, null, 392, null, null, 330, null,
      null, 440, null, 494, null, 466, 440, null,
      392, 659, 784, 880, null, 698, 784, null,
      659, null, 523, 587, 494, null, null, null,
      523, null, null, 392, null, null, 330, null,
      null, 440, null, 494, null, 466, 440, null,
    ];

    const bass: Array<number | null> = [
      262, null, 196, null, 262, null, 196, null,
      196, null, 147, null, 196, null, 147, null,
      262, null, 196, null, 220, null, 165, null,
      175, null, 220, null, 196, null, 147, null,
      196, null, 247, null, 262, null, 220, null,
      196, null, 165, null, 147, null, 196, null,
      262, null, 196, null, 220, null, 165, null,
      175, null, 220, null, 196, null, 247, null,
    ];

    const tickMs = () => (this.starMode ? 115 : 145);

    const scheduleTick = () => {
      if (this.muted || !this.musicPlaying || !this.ctx || this.ctx.state !== 'running') {
        return;
      }
      const idx = this.musicStep % melody.length;
      const mFreq = melody[idx];
      const bFreq = bass[idx];
      const mult = this.starMode ? 1.122 : 1;

      if (mFreq) {
        this.playTone(mFreq * mult, 'triangle', 0.11, 0.045, mFreq * mult * 1.005);
      }
      if (bFreq) {
        this.playTone(bFreq * mult, 'sine', 0.12, 0.04);
      }
      this.musicStep++;
    };

    this.musicTimer = window.setInterval(scheduleTick, tickMs());
  }

  private playTone(
    freq: number,
    type: OscillatorType,
    duration: number,
    volume: number,
    endFreq?: number,
    delay = 0
  ): void {
    if (this.muted || !this.ctx) return;
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    const t = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(40, freq), t);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), t + duration);
    }
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(volume, t + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + duration + 0.02);
  }

  private playNoise(duration: number, volume: number, filterFreq: number): void {
    if (this.muted || !this.ctx) return;
    const bufferSize = Math.floor(this.ctx.sampleRate * duration);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.4));
    }

    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start();
  }

  public playJump(superSize: boolean): void {
    this.unlock();
    const start = superSize ? 240 : 300;
    const end = superSize ? 580 : 680;
    this.playTone(start, 'triangle', 0.16, 0.12, end);
    this.playTone(start * 1.5, 'sine', 0.1, 0.05, end * 1.2);
  }

  public playCoin(): void {
    this.unlock();
    this.playTone(988, 'sine', 0.08, 0.13);
    this.playTone(1319, 'triangle', 0.24, 0.11, undefined, 0.07);
  }

  public playBump(): void {
    this.unlock();
    this.playTone(170, 'triangle', 0.09, 0.16, 90);
    this.playNoise(0.06, 0.08, 600);
  }

  public playBrickBreak(): void {
    this.unlock();
    this.playNoise(0.22, 0.18, 1200);
    this.playTone(180, 'square', 0.08, 0.07, 70);
    this.playTone(140, 'triangle', 0.14, 0.1, 55, 0.03);
  }

  public playPowerUpAppear(): void {
    this.unlock();
    const notes = [330, 440, 554, 659, 880];
    notes.forEach((n, i) => {
      this.playTone(n, 'triangle', 0.08, 0.09, n * 1.04, i * 0.055);
    });
  }

  public playPowerUpCollect(): void {
    this.unlock();
    const notes = [523, 659, 784, 1047, 1319];
    notes.forEach((n, i) => {
      this.playTone(n, 'triangle', 0.11, 0.11, undefined, i * 0.05);
    });
  }

  public playOneUp(): void {
    this.unlock();
    const notes = [659, 784, 1319, 1047, 1175, 1568];
    notes.forEach((n, i) => {
      this.playTone(n, 'sine', 0.12, 0.11, undefined, i * 0.065);
    });
  }

  public playStomp(combo: number): void {
    this.unlock();
    const base = 360 + Math.min(combo, 5) * 45;
    this.playTone(base, 'triangle', 0.1, 0.15, base * 0.35);
    this.playTone(base * 1.4, 'sine', 0.09, 0.08, base * 1.8, 0.04);
  }

  public playKick(): void {
    this.unlock();
    this.playTone(220, 'square', 0.07, 0.1, 460);
    this.playNoise(0.08, 0.09, 900);
  }

  public playFireball(): void {
    this.unlock();
    this.playTone(620, 'sawtooth', 0.09, 0.05, 180);
  }

  public playHurt(): void {
    this.unlock();
    this.playTone(420, 'sawtooth', 0.14, 0.09, 180);
    this.playTone(300, 'triangle', 0.18, 0.11, 110, 0.09);
  }

  public playDeath(): void {
    this.unlock();
    this.stopMusic();
    const notes = [494, 659, 622, 587, 523, 392, 330];
    notes.forEach((n, i) => {
      this.playTone(n, 'triangle', 0.16, 0.11, undefined, i * 0.09);
    });
  }

  public playFlagpole(): void {
    this.unlock();
    this.stopMusic();
    const notes = [523, 659, 784, 1047, 1319, 1568];
    notes.forEach((n, i) => {
      this.playTone(n, 'triangle', 0.15, 0.1, undefined, i * 0.075);
    });
  }

  public playLevelClear(): void {
    this.unlock();
    this.stopMusic();
    const notes: Array<[number, number, number]> = [
      [523, 0, 0.12],
      [659, 0.11, 0.12],
      [784, 0.22, 0.12],
      [1047, 0.33, 0.22],
      [784, 0.56, 0.12],
      [1047, 0.68, 0.42],
    ];
    notes.forEach(([f, d, dur]) => {
      this.playTone(f, 'triangle', dur, 0.12, undefined, d);
      this.playTone(f * 0.5, 'sine', dur, 0.07, undefined, d);
    });
  }

  public playFirework(): void {
    this.unlock();
    this.playNoise(0.24, 0.12, 1600);
    this.playTone(900, 'sine', 0.1, 0.06, 260);
  }
}
