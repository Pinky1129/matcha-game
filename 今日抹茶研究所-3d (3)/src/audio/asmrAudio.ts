class AsmrAudioEngine {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private pinkNoiseBuffer: AudioBuffer | null = null;
  private muted = false;
  private whiskParity = 0;

  // Active pouring loop nodes
  private pourSource: AudioBufferSourceNode | null = null;
  private pourFilter: BiquadFilterNode | null = null;
  private pourResonance: BiquadFilterNode | null = null;
  private pourGain: GainNode | null = null;

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (muted) {
      this.stopPourSound();
    }
  }

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (!this.noiseBuffer && this.ctx) {
      const length = this.ctx.sampleRate * 2;
      const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buffer;
    }
    if (!this.pinkNoiseBuffer && this.ctx) {
      const length = this.ctx.sampleRate * 2.5;
      const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      let b0 = 0;
      let b1 = 0;
      let b2 = 0;
      let b3 = 0;
      let b4 = 0;
      let b5 = 0;
      let b6 = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.969 * b2 + white * 0.153852;
        b3 = 0.8665 * b3 + white * 0.3104856;
        b4 = 0.55 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.016898;
        const pink = b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362;
        b6 = white * 0.115926;
        data[i] = Math.max(-1, Math.min(1, pink * 0.16));
      }
      this.pinkNoiseBuffer = buffer;
    }
    return this.ctx;
  }

  public playTap(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(190, now + 0.055);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.065);
  }

  public playSiftSound(speedFactor = 1): void {
    const ctx = this.ensureContext();
    const buf = this.pinkNoiseBuffer ?? this.noiseBuffer;
    if (!ctx || !buf) return;
    const now = ctx.currentTime;

    // Soft velvety tea powder rustling through fine mesh (no metallic ring)
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;

    const highpass = ctx.createBiquadFilter();
    highpass.type = 'highpass';
    highpass.frequency.setValueAtTime(950, now);

    const lowpass = ctx.createBiquadFilter();
    lowpass.type = 'lowpass';
    lowpass.frequency.setValueAtTime(3600 + Math.random() * 500, now);

    const gain = ctx.createGain();
    const vol = Math.min(0.11, 0.045 + speedFactor * 0.038);
    gain.gain.setValueCurveAtTime(
      new Float32Array([0, vol * 0.55, vol, vol * 0.72, vol * 0.35, vol * 0.1, 0]),
      now,
      0.13,
    );

    src.connect(highpass).connect(lowpass).connect(gain).connect(ctx.destination);
    src.start(now, Math.random() * 1.4);
    src.stop(now + 0.14);
  }

  public playBambooScoop(isBowlTap = false): void {
    const ctx = this.ensureContext();
    const buf = this.pinkNoiseBuffer ?? this.noiseBuffer;
    if (!ctx || !buf) return;
    const now = ctx.currentTime;

    // Soft velvety matcha powder rustle
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(isBowlTap ? 1850 : 1450, now);
    bp.Q.setValueAtTime(0.8, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.09, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);

    src.connect(bp).connect(gain).connect(ctx.destination);
    src.start(now, Math.random());
    src.stop(now + 0.24);

    if (isBowlTap) {
      // Two delicate ceramic-and-bamboo chawan rim taps ("kotsun-kotsun")
      [0.04, 0.19].forEach((offset, i) => {
        const t = now + offset;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(i === 0 ? 740 : 690, t);
        osc.frequency.exponentialRampToValueAtTime(310, t + 0.045);
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.085, t + 0.004);
        g.gain.exponentialRampToValueAtTime(0.0008, t + 0.055);
        osc.connect(g).connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.065);
      });
    }
  }

  public startPourSound(initialWaterLevel = 0): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer || this.pourSource) return;
    const now = ctx.currentTime;

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(950, now);
    filter.Q.setValueAtTime(0.9, now);

    const resonance = ctx.createBiquadFilter();
    resonance.type = 'bandpass';
    resonance.frequency.setValueAtTime(260 + (initialWaterLevel / 100) * 280, now);
    resonance.Q.setValueAtTime(5.5, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.16, now + 0.12);

    src.connect(filter);
    filter.connect(gain);
    src.connect(resonance);
    resonance.connect(gain);
    gain.connect(ctx.destination);

    src.start(now);
    this.pourSource = src;
    this.pourFilter = filter;
    this.pourResonance = resonance;
    this.pourGain = gain;
  }

  public updatePourSound(waterLevel: number): void {
    if (!this.ctx || !this.pourResonance || !this.pourFilter) return;
    const now = this.ctx.currentTime;
    const freq = 260 + Math.min(100, Math.max(0, waterLevel)) * 3.1;
    this.pourResonance.frequency.setTargetAtTime(freq, now, 0.06);
    this.pourFilter.frequency.setTargetAtTime(850 + waterLevel * 4, now, 0.06);
  }

  public stopPourSound(): void {
    if (!this.ctx || !this.pourSource || !this.pourGain) {
      this.pourSource = null;
      return;
    }
    const now = this.ctx.currentTime;
    try {
      this.pourGain.gain.cancelScheduledValues(now);
      this.pourGain.gain.setTargetAtTime(0.0001, now, 0.05);
      this.pourSource.stop(now + 0.16);
    } catch {
      // Ignore already stopped source
    }
    this.pourSource = null;
    this.pourFilter = null;
    this.pourResonance = null;
    this.pourGain = null;
  }

  private scheduleWhiskSweep(
    ctx: AudioContext,
    startTime: number,
    foamRatio: number,
    intensity: number,
    isReturnStroke: boolean,
  ): void {
    const buf = this.pinkNoiseBuffer ?? this.noiseBuffer;
    if (!buf) return;

    const foam = Math.min(1, Math.max(0, foamRatio));
    const speed = Math.min(1.45, Math.max(0.55, intensity));
    const duration = isReturnStroke ? 0.18 : 0.2;
    const pitchBias = isReturnStroke ? 0.91 : 1.03;
    const volScale = (0.68 + speed * 0.26) * (isReturnStroke ? 0.88 : 1.0);

    // 1) Warm Water Body Swirl inside stoneware bowl (lowpass pink noise, zero harsh resonance)
    const waterSrc = ctx.createBufferSource();
    waterSrc.buffer = buf;
    waterSrc.loop = true;

    const waterLowpass = ctx.createBiquadFilter();
    waterLowpass.type = 'lowpass';
    waterLowpass.Q.setValueAtTime(0.55, startTime);
    const waterCutoff = (460 - foam * 110) * pitchBias;
    waterLowpass.frequency.setValueAtTime(waterCutoff * 0.88, startTime);
    waterLowpass.frequency.exponentialRampToValueAtTime(
      waterCutoff * 1.18,
      startTime + duration * 0.42,
    );
    waterLowpass.frequency.exponentialRampToValueAtTime(waterCutoff * 0.85, startTime + duration);

    const waterGain = ctx.createGain();
    const waterPeak = (0.115 - foam * 0.032) * volScale;
    waterGain.gain.setValueCurveAtTime(
      new Float32Array([
        0,
        waterPeak * 0.35,
        waterPeak * 0.82,
        waterPeak,
        waterPeak * 0.78,
        waterPeak * 0.42,
        waterPeak * 0.14,
        0,
      ]),
      startTime,
      duration,
    );

    waterSrc.connect(waterLowpass).connect(waterGain).connect(ctx.destination);
    waterSrc.start(startTime, Math.random() * 1.4);
    waterSrc.stop(startTime + duration + 0.02);

    // 2) Silky Bamboo Tines Cutting Tea (natural wide lowpass + gentle peaking, zero hollow tunnel Q)
    const bristleSrc = ctx.createBufferSource();
    bristleSrc.buffer = buf;
    bristleSrc.loop = true;

    const bristleHigh = ctx.createBiquadFilter();
    bristleHigh.type = 'highpass';
    bristleHigh.frequency.setValueAtTime(340, startTime);

    const bristleBody = ctx.createBiquadFilter();
    bristleBody.type = 'peaking';
    bristleBody.Q.setValueAtTime(0.65, startTime);
    bristleBody.gain.setValueAtTime(3.8, startTime);
    const bodyCenter = (940 - foam * 260 + (Math.random() - 0.5) * 80) * pitchBias;
    bristleBody.frequency.setValueAtTime(bodyCenter * 0.9, startTime);
    bristleBody.frequency.exponentialRampToValueAtTime(
      bodyCenter * 1.16,
      startTime + duration * 0.4,
    );
    bristleBody.frequency.exponentialRampToValueAtTime(bodyCenter * 0.88, startTime + duration);

    const bristleLow = ctx.createBiquadFilter();
    bristleLow.type = 'lowpass';
    bristleLow.frequency.setValueAtTime(2250 - foam * 760, startTime);

    const bristleGain = ctx.createGain();
    const bristlePeak = (0.068 - foam * 0.018) * volScale;
    bristleGain.gain.setValueCurveAtTime(
      new Float32Array([
        0,
        bristlePeak * 0.32,
        bristlePeak * 0.8,
        bristlePeak,
        bristlePeak * 0.74,
        bristlePeak * 0.38,
        bristlePeak * 0.12,
        0,
      ]),
      startTime,
      duration,
    );

    bristleSrc
      .connect(bristleHigh)
      .connect(bristleBody)
      .connect(bristleLow)
      .connect(bristleGain)
      .connect(ctx.destination);
    bristleSrc.start(startTime, Math.random() * 1.4);
    bristleSrc.stop(startTime + duration + 0.02);

    // 3) Organic Creamy Froth Rustle (soft aerated foam whisper as crema builds; zero synth tones)
    if (foam > 0.14) {
      const frothSrc = ctx.createBufferSource();
      frothSrc.buffer = buf;
      frothSrc.loop = true;

      const frothFilter = ctx.createBiquadFilter();
      frothFilter.type = 'bandpass';
      frothFilter.frequency.setValueAtTime(2150 + Math.random() * 350, startTime);
      frothFilter.Q.setValueAtTime(0.7, startTime);

      const frothGain = ctx.createGain();
      const frothPeak = 0.024 * foam * volScale;
      frothGain.gain.setValueCurveAtTime(
        new Float32Array([
          0,
          frothPeak * 0.4,
          frothPeak * 0.92,
          frothPeak,
          frothPeak * 0.62,
          frothPeak * 0.2,
          0,
        ]),
        startTime,
        duration,
      );

      frothSrc.connect(frothFilter).connect(frothGain).connect(ctx.destination);
      frothSrc.start(startTime, Math.random() * 1.4);
      frothSrc.stop(startTime + duration + 0.02);
    }
  }

  public playWhiskStroke(foamRatio = 0, intensity = 1, doubleCadence = false): void {
    const ctx = this.ensureContext();
    if (!ctx || (!this.pinkNoiseBuffer && !this.noiseBuffer)) return;
    const now = ctx.currentTime;

    const isReturn = this.whiskParity % 2 === 1;
    this.whiskParity = (this.whiskParity + 1) % 2;
    this.scheduleWhiskSweep(ctx, now, foamRatio, intensity, isReturn);

    if (doubleCadence) {
      this.whiskParity = (this.whiskParity + 1) % 2;
      this.scheduleWhiskSweep(ctx, now + 0.155, foamRatio, intensity * 0.9, !isReturn);
    }
  }

  public playClothWipe(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1100 + Math.random() * 350, now);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.08, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start(now, Math.random());
    src.stop(now + 0.13);
  }

  public playIceClink(): void {
    const ctx = this.ensureContext();
    const noiseBuf = this.noiseBuffer;
    const pinkBuf = this.pinkNoiseBuffer ?? noiseBuf;
    if (!ctx || !noiseBuf || !pinkBuf) return;
    const now = ctx.currentTime;

    // 3 staggered ice cube collisions inside cut-crystal glass + cold liquid plop
    const impacts = [
      { delay: 0.0, pitchScale: 1.0, vol: 1.0, hasSplash: true },
      { delay: 0.062, pitchScale: 1.14, vol: 0.72, hasSplash: true },
      { delay: 0.138, pitchScale: 0.92, vol: 0.48, hasSplash: false },
    ];

    impacts.forEach(({ delay, pitchScale, vol, hasSplash }) => {
      const t0 = now + delay;

      // 1) Crisp physical ice-on-glass / ice-on-ice transient tap (bandpass noise burst)
      const tapSrc = ctx.createBufferSource();
      tapSrc.buffer = noiseBuf;
      const tapFilter = ctx.createBiquadFilter();
      tapFilter.type = 'bandpass';
      tapFilter.frequency.setValueAtTime((3900 + Math.random() * 900) * pitchScale, t0);
      tapFilter.Q.setValueAtTime(1.8, t0);

      const tapGain = ctx.createGain();
      tapGain.gain.setValueAtTime(0.001, t0);
      tapGain.gain.linearRampToValueAtTime(0.095 * vol, t0 + 0.0025);
      tapGain.gain.exponentialRampToValueAtTime(0.0005, t0 + 0.026);
      tapSrc.connect(tapFilter).connect(tapGain).connect(ctx.destination);
      tapSrc.start(t0, Math.random() * 1.2);
      tapSrc.stop(t0 + 0.032);

      // 2) Ultra-short inharmonic crystal-glass & ice body partials (no sustained bell sustain)
      const partials = [
        { freq: 2180 * pitchScale, gain: 0.034 * vol, decay: 0.052 },
        { freq: 3560 * pitchScale, gain: 0.022 * vol, decay: 0.038 },
        { freq: 5280 * pitchScale, gain: 0.012 * vol, decay: 0.026 },
      ];
      partials.forEach((p) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(p.freq + (Math.random() - 0.5) * 90, t0);
        g.gain.setValueAtTime(0.0008, t0);
        g.gain.linearRampToValueAtTime(p.gain, t0 + 0.0018);
        g.gain.exponentialRampToValueAtTime(0.0003, t0 + p.decay);
        osc.connect(g).connect(ctx.destination);
        osc.start(t0);
        osc.stop(t0 + p.decay + 0.008);
      });

      // 3) Subtle cold liquid plop / swirl splash when ice drops into drink
      if (hasSplash) {
        const splashSrc = ctx.createBufferSource();
        splashSrc.buffer = pinkBuf;
        const splashBp = ctx.createBiquadFilter();
        splashBp.type = 'bandpass';
        splashBp.Q.setValueAtTime(1.4, t0);
        splashBp.frequency.setValueAtTime(480 * pitchScale, t0 + 0.004);
        splashBp.frequency.exponentialRampToValueAtTime(920 * pitchScale, t0 + 0.045);

        const splashGain = ctx.createGain();
        splashGain.gain.setValueAtTime(0.001, t0);
        splashGain.gain.linearRampToValueAtTime(0.042 * vol, t0 + 0.012);
        splashGain.gain.exponentialRampToValueAtTime(0.0005, t0 + 0.072);
        splashSrc.connect(splashBp).connect(splashGain).connect(ctx.destination);
        splashSrc.start(t0, Math.random() * 1.4);
        splashSrc.stop(t0 + 0.08);
      }
    });

    // 4) Delicate thermal ice micro-crackle inside cold tea
    const crackTime = now + 0.215;
    const crackSrc = ctx.createBufferSource();
    crackSrc.buffer = noiseBuf;
    const crackHp = ctx.createBiquadFilter();
    crackHp.type = 'highpass';
    crackHp.frequency.setValueAtTime(4800, crackTime);
    const crackGain = ctx.createGain();
    crackGain.gain.setValueAtTime(0.001, crackTime);
    crackGain.gain.linearRampToValueAtTime(0.032, crackTime + 0.0015);
    crackGain.gain.exponentialRampToValueAtTime(0.0004, crackTime + 0.016);
    crackSrc.connect(crackHp).connect(crackGain).connect(ctx.destination);
    crackSrc.start(crackTime, Math.random());
    crackSrc.stop(crackTime + 0.022);
  }

  public playCatMeow(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(780, now + 0.11);
    osc.frequency.exponentialRampToValueAtTime(460, now + 0.34);

    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1100, now);
    filter.Q.setValueAtTime(2.0, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.14, now + 0.06);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);

    osc.connect(filter).connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.4);
  }

  public playCatSneeze(): void {
    const ctx = this.ensureContext();
    const noiseBuf = this.noiseBuffer;
    const pinkBuf = this.pinkNoiseBuffer ?? noiseBuf;
    if (!ctx || !noiseBuf || !pinkBuf) return;
    const now = ctx.currentTime;

    // 1) Tiny powdery sniff inhale before sneeze
    const sniffSrc = ctx.createBufferSource();
    sniffSrc.buffer = pinkBuf;
    const sniffBp = ctx.createBiquadFilter();
    sniffBp.type = 'bandpass';
    sniffBp.frequency.setValueAtTime(1600, now);
    sniffBp.Q.setValueAtTime(2.0, now);
    const sniffGain = ctx.createGain();
    sniffGain.gain.setValueAtTime(0.001, now);
    sniffGain.gain.linearRampToValueAtTime(0.045, now + 0.035);
    sniffGain.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
    sniffSrc.connect(sniffBp).connect(sniffGain).connect(ctx.destination);
    sniffSrc.start(now, Math.random());
    sniffSrc.stop(now + 0.075);

    // 2) Crisp explosive cute cat "psht-chu!" sneeze burst
    const burstTime = now + 0.075;
    const burstSrc = ctx.createBufferSource();
    burstSrc.buffer = noiseBuf;
    const burstBp = ctx.createBiquadFilter();
    burstBp.type = 'bandpass';
    burstBp.frequency.setValueAtTime(4200, burstTime);
    burstBp.frequency.exponentialRampToValueAtTime(1350, burstTime + 0.14);
    burstBp.Q.setValueAtTime(1.15, burstTime);

    const burstGain = ctx.createGain();
    burstGain.gain.setValueAtTime(0.001, burstTime);
    burstGain.gain.linearRampToValueAtTime(0.18, burstTime + 0.009);
    burstGain.gain.exponentialRampToValueAtTime(0.001, burstTime + 0.16);
    burstSrc.connect(burstBp).connect(burstGain).connect(ctx.destination);
    burstSrc.start(burstTime, Math.random());
    burstSrc.stop(burstTime + 0.175);

    // 3) High cute feline nasal formant chirp ("ha-CHOO!")
    const chirpOsc = ctx.createOscillator();
    const chirpBp = ctx.createBiquadFilter();
    const chirpGain = ctx.createGain();
    chirpOsc.type = 'triangle';
    chirpOsc.frequency.setValueAtTime(980, burstTime);
    chirpOsc.frequency.exponentialRampToValueAtTime(1420, burstTime + 0.024);
    chirpOsc.frequency.exponentialRampToValueAtTime(520, burstTime + 0.13);
    chirpBp.type = 'bandpass';
    chirpBp.frequency.setValueAtTime(1750, burstTime);
    chirpBp.Q.setValueAtTime(1.8, burstTime);
    chirpGain.gain.setValueAtTime(0.001, burstTime);
    chirpGain.gain.linearRampToValueAtTime(0.095, burstTime + 0.014);
    chirpGain.gain.exponentialRampToValueAtTime(0.0008, burstTime + 0.14);
    chirpOsc.connect(chirpBp).connect(chirpGain).connect(ctx.destination);
    chirpOsc.start(burstTime);
    chirpOsc.stop(burstTime + 0.155);

    // 4) Soft tiny follow-up snort/sniffle
    const tailTime = burstTime + 0.19;
    const tailSrc = ctx.createBufferSource();
    tailSrc.buffer = pinkBuf;
    const tailHp = ctx.createBiquadFilter();
    tailHp.type = 'bandpass';
    tailHp.frequency.setValueAtTime(2400, tailTime);
    tailHp.Q.setValueAtTime(2.2, tailTime);
    const tailGain = ctx.createGain();
    tailGain.gain.setValueAtTime(0.001, tailTime);
    tailGain.gain.linearRampToValueAtTime(0.036, tailTime + 0.015);
    tailGain.gain.exponentialRampToValueAtTime(0.0008, tailTime + 0.065);
    tailSrc.connect(tailHp).connect(tailGain).connect(ctx.destination);
    tailSrc.start(tailTime, Math.random());
    tailSrc.stop(tailTime + 0.075);
  }

  public playStamp(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(58, now + 0.12);
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  public playCompletionChime(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Japanese Yo / Pentatonic wind chime chord (D5, E5, G5, A5, B5, D6)
    const notes = [587.33, 659.25, 783.99, 880.0, 987.77, 1174.66];
    notes.forEach((freq, i) => {
      const start = now + i * 0.085;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.08, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0005, start + 1.4);
      osc.connect(gain).connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 1.45);
    });
  }

  public playLowScore(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Descending dry wooden-gong "pon... bon..." comedic low-score cue
    const notes = [
      { freq: 311.13, time: 0.0, dur: 0.26, gain: 0.14 },
      { freq: 277.18, time: 0.19, dur: 0.28, gain: 0.13 },
      { freq: 220.0, time: 0.4, dur: 0.62, gain: 0.16 },
    ];
    notes.forEach(({ freq, time, dur, gain }) => {
      const start = now + time;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.92, start + dur);
      g.gain.setValueAtTime(0.001, start);
      g.gain.linearRampToValueAtTime(gain, start + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0005, start + dur);
      osc.connect(g).connect(ctx.destination);
      osc.start(start);
      osc.stop(start + dur + 0.04);
    });
  }
}

export const asmrAudio = new AsmrAudioEngine();
