/**
 * Pure Web Audio API synthesizer — no external audio files required.
 * Generates countdown ticks, match strike, fuse crackle, rocket whistle,
 * deep explosion boom, crackle fireworks, and Slendro gamelan closing phrase.
 */

const CELEBRATION_AUDIO_URL = '/assets/aistudio/ssstik.io_1798658225183_0de677b3.mp3';

class JogjaAudioEngine {
  private ctx: AudioContext | null = null;
  private masterLimiter: DynamicsCompressorNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted = false;
  private fuseSource: AudioBufferSourceNode | null = null;
  private fuseGain: GainNode | null = null;
  private whistleNodes: Array<AudioScheduledSourceNode> = [];
  private whistleGains: GainNode[] = [];
  private celebrationAudio: HTMLAudioElement | null = null;
  private celebrationPrimed = false;
  private celebrationTriggered = false;

  private ensureCelebrationAudio(): HTMLAudioElement | null {
    if (typeof Audio === 'undefined') return null;
    if (!this.celebrationAudio) {
      const audio = new Audio(CELEBRATION_AUDIO_URL);
      audio.preload = 'auto';
      audio.volume = 0.95;
      audio.muted = this.muted;
      this.celebrationAudio = audio;
    }
    return this.celebrationAudio;
  }

  public unlock(): void {
    try {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (AudioCtx) {
          this.ctx = new AudioCtx();
          const limiter = this.ctx.createDynamicsCompressor();
          limiter.threshold.value = -6;
          limiter.knee.value = 12;
          limiter.ratio.value = 8;
          limiter.attack.value = 0.003;
          limiter.release.value = 0.14;
          limiter.connect(this.ctx.destination);
          this.masterLimiter = limiter;
        }
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      if (!this.noiseBuffer && this.ctx) {
        const sampleRate = this.ctx.sampleRate;
        const length = sampleRate * 2;
        const buffer = this.ctx.createBuffer(1, length, sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < length; i++) {
          data[i] = Math.random() * 2 - 1;
        }
        this.noiseBuffer = buffer;
      }

      // Prime the HTMLAudioElement inside user gesture so rAF can start it at t=-4s reliably
      const audio = this.ensureCelebrationAudio();
      if (audio && !this.celebrationPrimed && !this.celebrationTriggered) {
        this.celebrationPrimed = true;
        audio.muted = true;
        const playPromise = audio.play();
        if (playPromise && typeof playPromise.then === 'function') {
          playPromise
            .then(() => {
              if (!this.celebrationTriggered) {
                audio.pause();
                audio.currentTime = 0;
              }
              audio.muted = this.muted;
            })
            .catch(() => {
              this.celebrationPrimed = false;
              audio.muted = this.muted;
            });
        } else {
          audio.pause();
          audio.currentTime = 0;
          audio.muted = this.muted;
        }
      }
    } catch {
      // Gracefully ignore audio errors
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.celebrationAudio) {
      this.celebrationAudio.muted = muted;
    }
    if (muted) {
      this.stopFuseSizzle();
      this.stopWhistle();
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public isCelebrationTrackPlaying(): boolean {
    const a = this.celebrationAudio;
    return Boolean(a && !a.paused && !a.ended && !this.muted);
  }

  /**
   * Synchronize the uploaded audio track starting at t = -4.0s
   * (00:00 "4", 00:01 "3", 00:02 "2", 00:03 "1", 00:04 "Happy New Year!", then song).
   */
  public syncCelebrationTrack(t: number): void {
    const audio = this.ensureCelebrationAudio();
    if (!audio) return;
    audio.muted = this.muted;

    if (t < -4.0) return;

    const targetPos = Math.max(0, t + 4.0);
    const maxLen = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : 19;

    if (targetPos >= maxLen - 0.1) {
      return;
    }

    if (!this.celebrationTriggered) {
      this.celebrationTriggered = true;
      try {
        audio.currentTime = targetPos;
      } catch {
        // Ignore seek before metadata ready
      }
      if (!this.muted) {
        void audio.play().catch(() => {
          // Will retry gracefully on next user interaction if blocked
        });
      }
    } else if (!this.muted && audio.paused && !audio.ended) {
      try {
        audio.currentTime = targetPos;
      } catch {
        // Ignore seek error
      }
      void audio.play().catch(() => {});
    } else if (
      !audio.paused &&
      Number.isFinite(audio.currentTime) &&
      Math.abs(audio.currentTime - targetPos) > 0.75
    ) {
      // Keep audio aligned after returning from background tab
      try {
        audio.currentTime = targetPos;
      } catch {
        // Ignore seek error
      }
    }
  }

  public stopCelebrationTrack(): void {
    this.celebrationTriggered = false;
    if (this.celebrationAudio) {
      try {
        this.celebrationAudio.pause();
        this.celebrationAudio.currentTime = 0;
      } catch {
        // Ignore
      }
    }
  }

  private getReadyContext(): AudioContext | null {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return null;
    return this.ctx;
  }

  /** Countdown tick — higher pitch on final 3 seconds */
  public playTick(secondsLeft: number): void {
    const ctx = this.getReadyContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const isFinalThree = secondsLeft <= 3;
    osc.type = isFinalThree ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(isFinalThree ? 980 + (3 - secondsLeft) * 180 : 620, now);
    osc.frequency.exponentialRampToValueAtTime(isFinalThree ? 520 : 280, now + 0.08);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(isFinalThree ? 0.24 : 0.14, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  /** Short filtered noise strike when match ignites */
  public playMatchStrike(): void {
    const ctx = this.getReadyContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(2200, now);
    filter.frequency.exponentialRampToValueAtTime(4200, now + 0.12);
    filter.Q.value = 1.6;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.28, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
    src.stop(now + 0.2);
  }

  /** Continuous crackling fuse hiss */
  public startFuseSizzle(): void {
    const ctx = this.getReadyContext();
    if (!ctx || !this.noiseBuffer || this.fuseSource) return;
    try {
      const now = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      src.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.value = 2600;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.09, now + 0.08);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      src.start(now);

      this.fuseSource = src;
      this.fuseGain = gain;
    } catch {
      // Ignore
    }
  }

  public stopFuseSizzle(): void {
    if (this.fuseSource && this.ctx) {
      try {
        const now = this.ctx.currentTime;
        if (this.fuseGain) {
          this.fuseGain.gain.cancelScheduledValues(now);
          this.fuseGain.gain.setTargetAtTime(0.0001, now, 0.05);
        }
        this.fuseSource.stop(now + 0.2);
      } catch {
        // Already stopped
      }
    }
    this.fuseSource = null;
    this.fuseGain = null;
  }

  /** Realistic multi-layered firework skyrocket launch: ignition whoosh + screaming breathy whistle with flutter & Doppler tail */
  public playLaunchWhistle(durationSec = 1.42): void {
    const ctx = this.getReadyContext();
    if (!ctx) return;
    this.stopWhistle();
    const out = this.masterLimiter ?? ctx.destination;
    const now = ctx.currentTime;
    const dur = Math.max(0.45, durationSec);
    const peakT = now + dur * 0.62;
    const endT = now + dur;

    const nodes: AudioScheduledSourceNode[] = [];
    const gains: GainNode[] = [];

    // 1. Resonant breathy whistle oscillator (triangle smoothed via bandpass for airy rocket tube tone)
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(2280, peakT);
    osc.frequency.exponentialRampToValueAtTime(1620, endT);

    // Subtle high-frequency harmonic edge ("cuiit!" scream)
    const osc2 = ctx.createOscillator();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(1040, now);
    osc2.frequency.exponentialRampToValueAtTime(3420, peakT);
    osc2.frequency.exponentialRampToValueAtTime(2380, endT);

    // Rapid air-flutter vibrato LFO so it sounds genuinely propelled by burning powder
    const lfo = ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(19, now);
    lfo.frequency.linearRampToValueAtTime(31, endT);
    const lfoGain = ctx.createGain();
    lfoGain.gain.setValueAtTime(14, now);
    lfoGain.gain.linearRampToValueAtTime(48, peakT);
    lfoGain.gain.linearRampToValueAtTime(26, endT);
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);
    lfoGain.connect(osc2.frequency);

    const wFilter = ctx.createBiquadFilter();
    wFilter.type = 'bandpass';
    wFilter.frequency.setValueAtTime(620, now);
    wFilter.frequency.exponentialRampToValueAtTime(2450, peakT);
    wFilter.frequency.exponentialRampToValueAtTime(1750, endT);
    wFilter.Q.value = 3.2;

    const wGain = ctx.createGain();
    wGain.gain.setValueAtTime(0.001, now);
    wGain.gain.linearRampToValueAtTime(0.16, now + 0.09);
    wGain.gain.setValueAtTime(0.17, peakT);
    wGain.gain.exponentialRampToValueAtTime(0.001, endT);

    const hGain = ctx.createGain();
    hGain.gain.setValueAtTime(0.001, now);
    hGain.gain.linearRampToValueAtTime(0.055, now + 0.11);
    hGain.gain.exponentialRampToValueAtTime(0.001, endT);

    osc.connect(wFilter);
    wFilter.connect(wGain);
    wGain.connect(out);

    osc2.connect(hGain);
    hGain.connect(out);

    osc.start(now);
    osc2.start(now);
    lfo.start(now);
    osc.stop(endT + 0.08);
    osc2.stop(endT + 0.08);
    lfo.stop(endT + 0.08);
    nodes.push(osc, osc2, lfo);
    gains.push(wGain, hGain);

    if (this.noiseBuffer) {
      // 2. Punchy bottle-launch ignition "FWOOOSH!"
      const kick = ctx.createBufferSource();
      kick.buffer = this.noiseBuffer;
      const kFilter = ctx.createBiquadFilter();
      kFilter.type = 'bandpass';
      kFilter.frequency.setValueAtTime(260, now);
      kFilter.frequency.exponentialRampToValueAtTime(1180, now + 0.16);
      kFilter.Q.value = 1.1;
      const kGain = ctx.createGain();
      kGain.gain.setValueAtTime(0.001, now);
      kGain.gain.linearRampToValueAtTime(0.38, now + 0.025);
      kGain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
      kick.connect(kFilter);
      kFilter.connect(kGain);
      kGain.connect(out);
      kick.start(now);
      kick.stop(now + 0.38);
      nodes.push(kick);
      gains.push(kGain);

      // 3. Narrow high-Q whistling air stream tracking the pitch sweep
      const airWhistle = ctx.createBufferSource();
      airWhistle.buffer = this.noiseBuffer;
      airWhistle.loop = true;
      const awFilter = ctx.createBiquadFilter();
      awFilter.type = 'bandpass';
      awFilter.frequency.setValueAtTime(560, now);
      awFilter.frequency.exponentialRampToValueAtTime(2350, peakT);
      awFilter.frequency.exponentialRampToValueAtTime(1650, endT);
      awFilter.Q.value = 12;
      const awGain = ctx.createGain();
      awGain.gain.setValueAtTime(0.001, now);
      awGain.gain.linearRampToValueAtTime(0.24, now + 0.08);
      awGain.gain.setValueAtTime(0.22, peakT);
      awGain.gain.exponentialRampToValueAtTime(0.001, endT);
      airWhistle.connect(awFilter);
      awFilter.connect(awGain);
      awGain.connect(out);
      airWhistle.start(now);
      airWhistle.stop(endT + 0.08);
      nodes.push(airWhistle);
      gains.push(awGain);

      // 4. Propellant rush bed tapering with altitude
      const rush = ctx.createBufferSource();
      rush.buffer = this.noiseBuffer;
      rush.loop = true;
      const rFilter = ctx.createBiquadFilter();
      rFilter.type = 'bandpass';
      rFilter.frequency.setValueAtTime(750, now);
      rFilter.frequency.exponentialRampToValueAtTime(2600, peakT);
      rFilter.frequency.exponentialRampToValueAtTime(980, endT);
      rFilter.Q.value = 0.85;
      const rGain = ctx.createGain();
      rGain.gain.setValueAtTime(0.001, now);
      rGain.gain.linearRampToValueAtTime(0.22, now + 0.07);
      rGain.gain.exponentialRampToValueAtTime(0.08, peakT);
      rGain.gain.exponentialRampToValueAtTime(0.001, endT);
      rush.connect(rFilter);
      rFilter.connect(rGain);
      rGain.connect(out);
      rush.start(now);
      rush.stop(endT + 0.08);
      nodes.push(rush);
      gains.push(rGain);
    }

    this.whistleNodes = nodes;
    this.whistleGains = gains;
  }

  public stopWhistle(): void {
    if (this.ctx && this.whistleNodes.length > 0) {
      const now = this.ctx.currentTime;
      for (const g of this.whistleGains) {
        try {
          g.gain.cancelScheduledValues(now);
          g.gain.setTargetAtTime(0.0001, now, 0.035);
        } catch {
          // Ignore
        }
      }
      for (const node of this.whistleNodes) {
        try {
          node.stop(now + 0.1);
        } catch {
          // Already stopped
        }
      }
    }
    this.whistleNodes = [];
    this.whistleGains = [];
  }

  /** Realistic multi-layered firework shell explosion: crisp detonation crack + sub boom + rolling city echo + golden crackle shower */
  public playExplosion(intensity = 1.0, loudMode = false): void {
    const ctx = this.getReadyContext();
    if (!ctx) return;
    const out = this.masterLimiter ?? ctx.destination;
    const now = ctx.currentTime;
    const vol = Math.min(loudMode ? 1.5 : 1.1, Math.max(0.25, intensity));
    // Never duck Grand Finale booms; gently duck only background pops when the celebration song plays
    const mix = loudMode ? 1.12 : this.isCelebrationTrackPlaying() ? 0.78 : 1.0;

    // 1. Deep atmospheric sub-bass shell thump
    const boomOsc = ctx.createOscillator();
    boomOsc.type = 'sine';
    boomOsc.frequency.setValueAtTime(148 * (0.9 + Math.min(1.2, vol) * 0.18), now);
    boomOsc.frequency.exponentialRampToValueAtTime(50, now + 0.14);
    boomOsc.frequency.exponentialRampToValueAtTime(22, now + 1.12);
    const boomGain = ctx.createGain();
    boomGain.gain.setValueAtTime(0.001, now);
    boomGain.gain.linearRampToValueAtTime((loudMode ? 0.78 : 0.6) * vol * mix, now + 0.01);
    boomGain.gain.exponentialRampToValueAtTime((loudMode ? 0.28 : 0.2) * vol * mix, now + 0.25);
    boomGain.gain.exponentialRampToValueAtTime(0.0008, now + 1.2);
    boomOsc.connect(boomGain);
    boomGain.connect(out);
    boomOsc.start(now);
    boomOsc.stop(now + 1.25);

    if (!this.noiseBuffer) return;

    // 2. Crisp initial shell detonation snap (punchy high-mid transient)
    const crack = ctx.createBufferSource();
    crack.buffer = this.noiseBuffer;
    const crackFilter = ctx.createBiquadFilter();
    crackFilter.type = 'bandpass';
    crackFilter.frequency.setValueAtTime(loudMode ? 1850 : 1650, now);
    crackFilter.frequency.exponentialRampToValueAtTime(320, now + 0.1);
    crackFilter.Q.value = 0.75;
    const crackGain = ctx.createGain();
    crackGain.gain.setValueAtTime(0.001, now);
    crackGain.gain.linearRampToValueAtTime((loudMode ? 0.76 : 0.52) * vol * mix, now + 0.004);
    crackGain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    crack.connect(crackFilter);
    crackFilter.connect(crackGain);
    crackGain.connect(out);
    crack.start(now);
    crack.stop(now + 0.18);

    // 3. Punchy low-passed blast body + rolling sky echoes (city reverberation)
    const bodyBoost = loudMode ? 1.48 : 1.05;
    const echoes = [
      { delay: 0.0, amp: 0.44 * bodyBoost, freq: 860, dur: 0.92 },
      { delay: 0.15, amp: 0.24 * bodyBoost, freq: 470, dur: 0.88 },
      { delay: 0.37, amp: 0.14 * bodyBoost, freq: 310, dur: 0.96 },
      { delay: 0.65, amp: 0.08 * bodyBoost, freq: 220, dur: 1.0 },
    ];
    for (const e of echoes) {
      const thump = ctx.createBufferSource();
      thump.buffer = this.noiseBuffer;
      const lpf = ctx.createBiquadFilter();
      lpf.type = 'lowpass';
      lpf.frequency.setValueAtTime(e.freq, now + e.delay);
      lpf.frequency.exponentialRampToValueAtTime(95, now + e.delay + e.dur);
      const tGain = ctx.createGain();
      tGain.gain.setValueAtTime(0.001, now + e.delay);
      tGain.gain.linearRampToValueAtTime(e.amp * vol * mix, now + e.delay + 0.018);
      tGain.gain.exponentialRampToValueAtTime(0.0008, now + e.delay + e.dur);
      thump.connect(lpf);
      lpf.connect(tGain);
      tGain.connect(out);
      thump.start(now + e.delay);
      thump.stop(now + e.delay + e.dur + 0.06);
    }

    // 4. Shimmering golden crackle / sparkle shower tail
    const crackleCount = Math.round((loudMode ? 10 : 6) + Math.min(1.4, vol) * 16);
    for (let i = 0; i < crackleCount; i++) {
      const delay = 0.07 + Math.pow(Math.random(), 1.15) * (0.65 + Math.min(1.3, vol) * 0.85);
      const cSrc = ctx.createBufferSource();
      cSrc.buffer = this.noiseBuffer;
      const bpf = ctx.createBiquadFilter();
      bpf.type = 'bandpass';
      bpf.frequency.value = 2100 + Math.random() * 4400;
      bpf.Q.value = 1.8 + Math.random() * 1.4;
      const cGain = ctx.createGain();
      const peak = ((loudMode ? 0.085 : 0.05) + Math.random() * (loudMode ? 0.095 : 0.065)) * vol * mix;
      cGain.gain.setValueAtTime(0.001, now + delay);
      cGain.gain.linearRampToValueAtTime(peak, now + delay + 0.004);
      cGain.gain.exponentialRampToValueAtTime(0.0008, now + delay + 0.04 + Math.random() * 0.055);
      cSrc.connect(bpf);
      bpf.connect(cGain);
      cGain.connect(out);
      cSrc.start(now + delay);
      cSrc.stop(now + delay + 0.12);
    }

    // 5. Crisp fizzing ember hiss across the sky
    const fizz = ctx.createBufferSource();
    fizz.buffer = this.noiseBuffer;
    const hpf = ctx.createBiquadFilter();
    hpf.type = 'highpass';
    hpf.frequency.setValueAtTime(3400, now + 0.08);
    const fGain = ctx.createGain();
    fGain.gain.setValueAtTime(0.001, now + 0.08);
    fGain.gain.linearRampToValueAtTime((loudMode ? 0.08 : 0.05) * vol * mix, now + 0.24);
    fGain.gain.exponentialRampToValueAtTime(0.0008, now + 1.35 * Math.max(0.7, Math.min(1.2, vol)));
    fizz.connect(hpf);
    hpf.connect(fGain);
    fGain.connect(out);
    fizz.start(now + 0.08);
    fizz.stop(now + 1.45);
  }

  /** Loud, punchy Grand Finale firework shell boom */
  public playGrandFinaleBurst(intensity = 1.15): void {
    this.playExplosion(intensity, true);
  }

  /** Crisp tap-firework launch pop */
  public playMiniBurst(): void {
    this.playExplosion(0.78, false);
  }

  /**
   * Slendro 5-note gamelan closing phrase (saron timbre)
   * Approximate Slendro frequencies (C5 base tuning):
   * 1 (ji)=523Hz, 2 (ro)=602Hz, 3 (lu)=696Hz, 5 (ma)=802Hz, 6 (nem)=928Hz
   */
  public playGamelanSlendroPhrase(): void {
    // Avoid clashing with the uploaded celebration song if it is actively playing
    if (this.isCelebrationTrackPlaying()) return;
    const ctx = this.getReadyContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [
      { freq: 523.25, t: 0.0, dur: 1.5 },
      { freq: 602.0, t: 0.34, dur: 1.4 },
      { freq: 696.0, t: 0.68, dur: 1.4 },
      { freq: 802.0, t: 1.02, dur: 1.6 },
      { freq: 928.0, t: 1.42, dur: 2.8 },
      { freq: 523.25, t: 1.42, dur: 3.1 }, // gentle octave/gong undertone
    ];

    for (const note of notes) {
      const start = now + note.t;
      // Metallic bronze saron partials (fundamental + slightly inharmonic overtone)
      const osc1 = ctx.createOscillator();
      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(note.freq, start);

      const osc2 = ctx.createOscillator();
      osc2.type = 'triangle';
      osc2.frequency.setValueAtTime(note.freq * 2.012, start);

      const osc3 = ctx.createOscillator();
      osc3.type = 'sine';
      osc3.frequency.setValueAtTime(note.freq * 3.04, start);

      const g1 = ctx.createGain();
      g1.gain.setValueAtTime(0.001, start);
      g1.gain.linearRampToValueAtTime(0.14, start + 0.012);
      g1.gain.exponentialRampToValueAtTime(0.0008, start + note.dur);

      const g2 = ctx.createGain();
      g2.gain.setValueAtTime(0.001, start);
      g2.gain.linearRampToValueAtTime(0.045, start + 0.006);
      g2.gain.exponentialRampToValueAtTime(0.0008, start + note.dur * 0.45);

      const g3 = ctx.createGain();
      g3.gain.setValueAtTime(0.001, start);
      g3.gain.linearRampToValueAtTime(0.02, start + 0.005);
      g3.gain.exponentialRampToValueAtTime(0.0008, start + note.dur * 0.25);

      osc1.connect(g1);
      osc2.connect(g2);
      osc3.connect(g3);
      g1.connect(ctx.destination);
      g2.connect(ctx.destination);
      g3.connect(ctx.destination);

      osc1.start(start);
      osc2.start(start);
      osc3.start(start);
      osc1.stop(start + note.dur + 0.05);
      osc2.stop(start + note.dur * 0.5 + 0.05);
      osc3.stop(start + note.dur * 0.3 + 0.05);
    }
  }
}

export const audioEngine = new JogjaAudioEngine();
