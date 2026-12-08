export class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private volume = 0.75;

  private rainGain: GainNode | null = null;
  private fridgeGain: GainNode | null = null;
  private radioGain: GainNode | null = null;
  private droneGain: GainNode | null = null;
  private sirenGain: GainNode | null = null;
  private sirenOsc: OscillatorNode | null = null;

  private noiseBuffer: AudioBuffer | null = null;
  private heartbeatTimer = 0;
  private heartbeatIntensity = 0;
  private sirenPhase = 0;
  private sirenActive = false;

  public unlock(): void {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.volume;
      this.masterGain.connect(this.ctx.destination);
      this.noiseBuffer = this.createNoiseBuffer(2.5);
      this.startAmbienceLoops();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    // iOS Safari / WKWebView requires a short silent buffer playback inside a user gesture
    try {
      const silent = this.ctx.createBuffer(1, 1, 22050);
      const src = this.ctx.createBufferSource();
      src.buffer = silent;
      src.connect(this.ctx.destination);
      src.start(0);
    } catch {
      // Ignore if already unlocked
    }
  }

  public setVolume(v: number): void {
    this.volume = Math.max(0, Math.min(1, v));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.05);
    }
  }

  private createNoiseBuffer(seconds: number): AudioBuffer {
    const ctx = this.ctx!;
    const length = Math.floor(ctx.sampleRate * seconds);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      // Pink-ish warm noise
      last = (last + 0.06 * white) / 1.06;
      data[i] = last * 2.6;
    }
    return buffer;
  }

  private startAmbienceLoops(): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const ctx = this.ctx;

    // 1. Rain on metal canopy (bandpass filtered noise)
    const rainSrc = ctx.createBufferSource();
    rainSrc.buffer = this.noiseBuffer;
    rainSrc.loop = true;
    const rainFilter = ctx.createBiquadFilter();
    rainFilter.type = 'bandpass';
    rainFilter.frequency.value = 1250;
    rainFilter.Q.value = 0.7;
    this.rainGain = ctx.createGain();
    this.rainGain.gain.value = 0.22;
    rainSrc.connect(rainFilter).connect(this.rainGain).connect(this.masterGain);
    rainSrc.start();

    // 2. Fridge & fluorescent hum (60Hz + 120Hz)
    const hum1 = ctx.createOscillator();
    hum1.type = 'sawtooth';
    hum1.frequency.value = 54;
    const humFilter = ctx.createBiquadFilter();
    humFilter.type = 'lowpass';
    humFilter.frequency.value = 180;
    this.fridgeGain = ctx.createGain();
    this.fridgeGain.gain.value = 0.07;
    hum1.connect(humFilter).connect(this.fridgeGain).connect(this.masterGain);
    hum1.start();

    // 3. Soft muffled late-night radio static at counter
    const radioSrc = ctx.createBufferSource();
    radioSrc.buffer = this.noiseBuffer;
    radioSrc.loop = true;
    const radioFilter = ctx.createBiquadFilter();
    radioFilter.type = 'bandpass';
    radioFilter.frequency.value = 820;
    radioFilter.Q.value = 2.4;
    this.radioGain = ctx.createGain();
    this.radioGain.gain.value = 0.032;
    radioSrc.connect(radioFilter).connect(this.radioGain).connect(this.masterGain);
    radioSrc.start();

    // 4. Tension sub-bass drone (off until Act 2/3)
    const droneOsc = ctx.createOscillator();
    droneOsc.type = 'triangle';
    droneOsc.frequency.value = 39;
    const droneFilter = ctx.createBiquadFilter();
    droneFilter.type = 'lowpass';
    droneFilter.frequency.value = 110;
    this.droneGain = ctx.createGain();
    this.droneGain.gain.value = 0.0;
    droneOsc.connect(droneFilter).connect(this.droneGain).connect(this.masterGain);
    droneOsc.start();

    // 5. Distant police siren oscillator (muted until arrival)
    this.sirenOsc = ctx.createOscillator();
    this.sirenOsc.type = 'sine';
    this.sirenOsc.frequency.value = 620;
    const sirenFilter = ctx.createBiquadFilter();
    sirenFilter.type = 'lowpass';
    sirenFilter.frequency.value = 1100;
    this.sirenGain = ctx.createGain();
    this.sirenGain.gain.value = 0.0;
    this.sirenOsc.connect(sirenFilter).connect(this.sirenGain).connect(this.masterGain);
    this.sirenOsc.start();
  }

  public setPowerState(powerOn: boolean): void {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.fridgeGain?.gain.setTargetAtTime(powerOn ? 0.07 : 0.0, t, 0.08);
    this.radioGain?.gain.setTargetAtTime(powerOn ? 0.032 : 0.0, t, 0.06);
  }

  public setRainIntensity(level: number): void {
    if (!this.ctx || !this.rainGain) return;
    this.rainGain.gain.setTargetAtTime(0.16 + level * 0.18, this.ctx.currentTime, 0.4);
  }

  public setTensionDrone(level: number): void {
    if (!this.ctx || !this.droneGain) return;
    this.droneGain.gain.setTargetAtTime(level * 0.2, this.ctx.currentTime, 0.35);
  }

  public setHeartbeat(intensity: number): void {
    this.heartbeatIntensity = Math.max(0, Math.min(1, intensity));
  }

  public setPoliceSiren(active: boolean): void {
    this.sirenActive = active;
    if (!this.ctx || !this.sirenGain) return;
    this.sirenGain.gain.setTargetAtTime(active ? 0.13 : 0.0, this.ctx.currentTime, 0.35);
  }

  public update(dt: number): void {
    if (!this.ctx || this.ctx.state !== 'running') return;

    if (this.heartbeatIntensity > 0.05) {
      const interval = 1.05 - this.heartbeatIntensity * 0.58;
      this.heartbeatTimer -= dt;
      if (this.heartbeatTimer <= 0) {
        this.playHeartbeatThump(this.heartbeatIntensity);
        this.heartbeatTimer = interval;
      }
    } else {
      this.heartbeatTimer = 0.2;
    }

    if (this.sirenActive && this.sirenOsc) {
      this.sirenPhase += dt * 4.2;
      const freq = 640 + Math.sin(this.sirenPhase) * 190;
      this.sirenOsc.frequency.setTargetAtTime(freq, this.ctx.currentTime, 0.04);
    }
  }

  private playHeartbeatThump(intensity: number): void {
    if (!this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;
    const beat = (offset: number, gainPeak: number) => {
      const osc = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(72, t + offset);
      osc.frequency.exponentialRampToValueAtTime(34, t + offset + 0.13);
      g.gain.setValueAtTime(0.001, t + offset);
      g.gain.linearRampToValueAtTime(gainPeak * intensity, t + offset + 0.025);
      g.gain.exponentialRampToValueAtTime(0.001, t + offset + 0.16);
      osc.connect(g).connect(this.masterGain!);
      osc.start(t + offset);
      osc.stop(t + offset + 0.18);
    };
    beat(0, 0.35);
    beat(0.16, 0.22);
  }

  public playDoorChime(): void {
    if (!this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;
    const notes = [880, 659.25]; // Classic Indonesian minimarket "Ting-nong!"
    notes.forEach((freq, idx) => {
      const osc = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      const start = t + idx * 0.22;
      g.gain.setValueAtTime(0.001, start);
      g.gain.linearRampToValueAtTime(0.22, start + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, start + 0.45);
      osc.connect(g).connect(this.masterGain!);
      osc.start(start);
      osc.stop(start + 0.48);
    });
  }

  public playBarcodeBeep(): void {
    if (!this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.value = 2250;
    g.gain.setValueAtTime(0.12, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
    osc.connect(g).connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.12);
  }

  public playPhoneNotif(): void {
    if (!this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;
    // Double short chime + soft buzz
    [1046.5, 1318.5].forEach((freq, i) => {
      const osc = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const s = t + i * 0.095;
      g.gain.setValueAtTime(0.001, s);
      g.gain.linearRampToValueAtTime(0.18, s + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, s + 0.16);
      osc.connect(g).connect(this.masterGain!);
      osc.start(s);
      osc.stop(s + 0.18);
    });
  }

  public playFootstep(wet = false, volumeScale = 1): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = wet ? 'bandpass' : 'lowpass';
    filter.frequency.value = wet ? 950 + Math.random() * 250 : 320 + Math.random() * 110;
    filter.Q.value = wet ? 2.8 : 1.0;

    const g = this.ctx.createGain();
    const peak = (wet ? 0.26 : 0.12) * volumeScale;
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(peak, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.001, t + (wet ? 0.14 : 0.09));
    src.connect(filter).connect(g).connect(this.masterGain);
    src.start(t, Math.random() * 1.2, 0.16);
  }

  public playThunder(): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(240, t);
    filter.frequency.exponentialRampToValueAtTime(55, t + 2.2);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.45, t + 0.08);
    g.gain.exponentialRampToValueAtTime(0.001, t + 2.3);
    src.connect(filter).connect(g).connect(this.masterGain);
    src.start(t, 0, 2.4);
  }

  public playBucketCrash(): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const t = this.ctx.currentTime;
    // Metallic clang + noise burst
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 640;
    bp.Q.value = 1.4;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.55, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
    src.connect(bp).connect(g).connect(this.masterGain);
    src.start(t, 0.2, 0.6);

    const osc = this.ctx.createOscillator();
    const og = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(210, t);
    osc.frequency.exponentialRampToValueAtTime(92, t + 0.35);
    og.gain.setValueAtTime(0.28, t);
    og.gain.exponentialRampToValueAtTime(0.001, t + 0.38);
    osc.connect(og).connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.4);
  }

  public playPowerOut(): void {
    if (!this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;
    // Mechanical breaker snap + descending hum
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(140, t);
    osc.frequency.exponentialRampToValueAtTime(26, t + 0.75);
    g.gain.setValueAtTime(0.32, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.8);
    osc.connect(g).connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.82);
  }

  public playVhsStatic(duration = 0.5): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 1800;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.24, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + duration);
    src.connect(hp).connect(g).connect(this.masterGain);
    src.start(t, 0.1, duration + 0.05);
  }

  public playInteractClick(): void {
    if (!this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, t);
    osc.frequency.exponentialRampToValueAtTime(340, t + 0.06);
    g.gain.setValueAtTime(0.12, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
    osc.connect(g).connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.08);
  }

  // Fears to Fathom iconic soft typewriter / dialogue voice blip
  public playTextBlip(pitchHz = 210, volume = 0.045): void {
    if (!this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(pitchHz + (Math.random() - 0.5) * 28, t);
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(volume, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.042);
    osc.connect(g).connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.048);
  }

  // Subtle low horror sting when spotting the silhouette outside the glass window
  public playSubtleSting(): void {
    if (!this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;
    [92.5, 98.0].forEach((freq) => {
      const osc = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      osc.type = 'sawtooth';
      const filt = this.ctx!.createBiquadFilter();
      filt.type = 'lowpass';
      filt.frequency.value = 340;
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.11, t + 0.14);
      g.gain.exponentialRampToValueAtTime(0.001, t + 1.45);
      osc.connect(filt).connect(g).connect(this.masterGain!);
      osc.start(t);
      osc.stop(t + 1.5);
    });
  }

  public playCaughtStinger(): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const t = this.ctx.currentTime;
    // Harsh dissonant chord + impact noise
    [110, 116.54, 233.08, 311.13].forEach((freq) => {
      const osc = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.88, t + 1.1);
      g.gain.setValueAtTime(0.18, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 1.15);
      osc.connect(g).connect(this.masterGain!);
      osc.start(t);
      osc.stop(t + 1.2);
    });
    this.playVhsStatic(0.95);
  }

  // Episode 2: Three slow unsettling knocks on wooden bedroom door
  public playDoorKnock(): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const t = this.ctx.currentTime;
    [0, 0.42, 0.86].forEach((offset) => {
      const osc = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(145, t + offset);
      osc.frequency.exponentialRampToValueAtTime(58, t + offset + 0.08);
      g.gain.setValueAtTime(0.001, t + offset);
      g.gain.linearRampToValueAtTime(0.38, t + offset + 0.008);
      g.gain.exponentialRampToValueAtTime(0.001, t + offset + 0.11);
      osc.connect(g).connect(this.masterGain!);
      osc.start(t + offset);
      osc.stop(t + offset + 0.13);
    });
  }

  // Episode 2: Metallic doorknob rattle when stranger tests hallway doors
  public playHandleRattle(): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const t = this.ctx.currentTime;
    [0, 0.16, 0.34].forEach((offset) => {
      const src = this.ctx!.createBufferSource();
      src.buffer = this.noiseBuffer!;
      const bp = this.ctx!.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1450 + offset * 400;
      bp.Q.value = 4.0;
      const g = this.ctx!.createGain();
      g.gain.setValueAtTime(0.24, t + offset);
      g.gain.exponentialRampToValueAtTime(0.001, t + offset + 0.12);
      src.connect(bp).connect(g).connect(this.masterGain!);
      src.start(t + offset, 0.1, 0.14);
    });
  }

  // Episode 2: Balcony sliding door pry/creak sound
  public playBalconyPry(): void {
    if (!this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(190, t);
    osc.frequency.linearRampToValueAtTime(340, t + 0.45);
    osc.frequency.linearRampToValueAtTime(150, t + 0.95);
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 620;
    bp.Q.value = 3.2;
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.2, t + 0.15);
    g.gain.exponentialRampToValueAtTime(0.001, t + 1.0);
    osc.connect(bp).connect(g).connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 1.05);
  }
}
