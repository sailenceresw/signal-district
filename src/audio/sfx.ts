export class FieldAudio {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private ambient: OscillatorNode | null = null;
  private rotor: OscillatorNode | null = null;
  muted = false;
  private heartTimer = 0;

  async unlock(): Promise<void> {
    if (!this.ctx) {
      const ctx = new AudioContext();
      const master = ctx.createGain();
      master.gain.value = 0.22;
      master.connect(ctx.destination);
      this.ctx = ctx;
      this.master = master;
      this.startAmbient();
    }
    if (this.ctx.state === "suspended") {
      await Promise.race([
        this.ctx.resume(),
        new Promise<void>((resolve) => {
          window.setTimeout(resolve, 400);
        }),
      ]);
    }
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.master) {
      this.master.gain.value = muted ? 0 : 0.22;
    }
  }

  private envGain(duration: number, peak = 1): GainNode | null {
    if (!this.ctx || !this.master) {
      return null;
    }
    const gain = this.ctx.createGain();
    const now = this.ctx.currentTime;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(peak, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    gain.connect(this.master);
    return gain;
  }

  private tone(freq: number, duration: number, type: OscillatorType, peak = 0.8, slide?: number): void {
    if (!this.ctx || this.muted) {
      return;
    }
    const osc = this.ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, this.ctx.currentTime);
    if (slide) {
      osc.frequency.exponentialRampToValueAtTime(slide, this.ctx.currentTime + duration);
    }
    const gain = this.envGain(duration, peak);
    if (!gain) {
      return;
    }
    osc.connect(gain);
    osc.start();
    osc.stop(this.ctx.currentTime + duration + 0.02);
  }

  private noise(duration: number, peak = 0.5, hp = 800): void {
    if (!this.ctx || this.muted) {
      return;
    }
    const buffer = this.ctx.createBuffer(1, Math.floor(this.ctx.sampleRate * duration), this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) {
      data[i] = Math.random() * 2 - 1;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = "highpass";
    filter.frequency.value = hp;
    const gain = this.envGain(duration, peak);
    if (!gain) {
      return;
    }
    src.connect(filter);
    filter.connect(gain);
    src.start();
  }

  pulseShot(): void {
    this.tone(420, 0.09, "square", 0.35, 180);
    this.noise(0.07, 0.28, 1200);
  }

  distantThump(): void {
    this.tone(90, 0.18, "sine", 0.22, 50);
  }

  hitMarker(): void {
    this.tone(880, 0.05, "triangle", 0.28);
  }

  impactDust(): void {
    this.noise(0.08, 0.18, 400);
  }

  reload(): void {
    this.tone(240, 0.06, "square", 0.2);
    window.setTimeout(() => this.tone(180, 0.08, "square", 0.22), 90);
    window.setTimeout(() => this.tone(320, 0.05, "triangle", 0.18), 220);
  }

  radioSquelch(): void {
    this.noise(0.12, 0.16, 1800);
    this.tone(1400, 0.05, "sawtooth", 0.08);
  }

  nodeChime(): void {
    this.tone(523, 0.18, "sine", 0.25);
    window.setTimeout(() => this.tone(784, 0.22, "sine", 0.22), 120);
  }

  wardenHorn(): void {
    this.tone(110, 0.7, "sawtooth", 0.28, 70);
    this.tone(146, 0.7, "square", 0.12, 90);
  }

  smokePop(): void {
    this.noise(0.25, 0.3, 300);
  }

  empPulse(): void {
    this.tone(180, 0.35, "sawtooth", 0.25, 40);
    this.noise(0.2, 0.2, 600);
  }

  tagged(): void {
    this.tone(200, 0.3, "triangle", 0.25, 80);
  }

  heartbeat(): void {
    this.tone(70, 0.12, "sine", 0.3);
    window.setTimeout(() => this.tone(62, 0.1, "sine", 0.22), 140);
  }

  update(dt: number, lowArmor: boolean, dronesNear: boolean): void {
    if (lowArmor) {
      this.heartTimer -= dt;
      if (this.heartTimer <= 0) {
        this.heartbeat();
        this.heartTimer = 0.85;
      }
    } else {
      this.heartTimer = 0;
    }
    if (this.rotor && this.ctx) {
      this.rotor.frequency.setTargetAtTime(dronesNear ? 92 : 70, this.ctx.currentTime, 0.2);
    }
  }

  private startAmbient(): void {
    if (!this.ctx || !this.master) {
      return;
    }
    const buffer = this.ctx.createBuffer(1, this.ctx.sampleRate * 2, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) {
      data[i] = (Math.random() * 2 - 1) * 0.15;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 480;
    const gain = this.ctx.createGain();
    gain.gain.value = 0.35;
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    src.start();

    const rotor = this.ctx.createOscillator();
    rotor.type = "sawtooth";
    rotor.frequency.value = 70;
    const rotorGain = this.ctx.createGain();
    rotorGain.gain.value = 0.015;
    rotor.connect(rotorGain);
    rotorGain.connect(this.master);
    rotor.start();
    this.rotor = rotor;
    this.ambient = rotor;
  }

  dispose(): void {
    this.ambient?.stop();
    this.rotor?.stop();
    void this.ctx?.close();
    this.ctx = null;
  }
}
