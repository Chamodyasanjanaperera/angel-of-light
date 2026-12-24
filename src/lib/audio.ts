// Subtle Cinema Audio Controller: Soundtrack smooth fade + Web Audio micro-chimes + Merry Christmas Music Box

// Traditional "We Wish You a Merry Christmas" in tender G-major music-box register (freq Hz, beats)
const CHRISTMAS_MELODY: [number, number][] = [
  // We wish you a Mer-ry Christ-mas
  [587.33, 1], [783.99, 1], [783.99, 0.5], [880.0, 0.5], [783.99, 0.5], [739.99, 0.5], [659.25, 1], [659.25, 1],
  // We wish you a Mer-ry Christ-mas
  [659.25, 1], [880.0, 1], [880.0, 0.5], [987.77, 0.5], [880.0, 0.5], [783.99, 0.5], [739.99, 1], [587.33, 1],
  // We wish you a Mer-ry Christ-mas
  [587.33, 1], [987.77, 1], [987.77, 0.5], [1046.5, 0.5], [987.77, 0.5], [880.0, 0.5], [783.99, 1], [659.25, 1],
  // And a Hap-py New Year!
  [587.33, 0.5], [587.33, 0.5], [659.25, 1], [880.0, 1], [739.99, 1], [783.99, 2.5],
];

class SanctuaryAudio {
  private audioEl: HTMLAudioElement | null = null;
  private voiceEl: HTMLAudioElement | null = null;
  private ctx: AudioContext | null = null;
  private fadeTimer: number | null = null;
  private playing = false;
  private voicePlaying = false;
  private musicBoxActive = false;
  private musicBoxPausedForVoice = false;
  private musicBoxTimer: number | null = null;
  private musicBoxMaster: GainNode | null = null;
  private musicBoxListeners = new Set<(playing: boolean) => void>();
  private lastHoverAt = 0;
  private readonly normalVolume = 0.62;
  private readonly duckedVolume = 0.095; // ~15% of normal volume while Tutu speaks

  init() {
    if (typeof window === 'undefined' || this.audioEl) return;
    const el = new Audio('/assets/audio/last-christmas.m4a');
    el.loop = true;
    el.preload = 'none';
    el.volume = 0;
    this.audioEl = el;
  }

  private initVoice() {
    if (typeof window === 'undefined' || this.voiceEl) return;
    const el = new Audio('/assets/audio/tutu-voice.mp4');
    el.preload = 'auto';
    el.volume = 1.0;
    this.voiceEl = el;
  }

  isPlaying() {
    return this.playing;
  }

  isVoicePlaying() {
    return this.voicePlaying;
  }

  duckSoundtrack(durationMs = 600) {
    if (!this.audioEl || !this.playing) return;
    this.fadeTo(this.duckedVolume, durationMs);
  }

  restoreSoundtrack(durationMs = 850) {
    if (!this.audioEl || !this.playing) return;
    this.fadeTo(this.normalVolume, durationMs);
  }

  async toggleVoiceNote(
    onProgress?: (pct: number) => void,
    onStateChange?: (playing: boolean) => void
  ): Promise<boolean> {
    this.initVoice();
    const voice = this.voiceEl;
    if (!voice) return false;

    if (this.voicePlaying) {
      voice.pause();
      this.voicePlaying = false;
      if (this.musicBoxPausedForVoice) {
        this.musicBoxPausedForVoice = false;
        this.startChristmasMusicBox(true);
      } else {
        this.restoreSoundtrack(750);
      }
      onStateChange?.(false);
      return false;
    }

    voice.ontimeupdate = () => {
      if (voice.duration && Number.isFinite(voice.duration) && voice.duration > 0) {
        onProgress?.(Math.min(1, voice.currentTime / voice.duration));
      }
    };

    voice.onended = () => {
      this.voicePlaying = false;
      voice.currentTime = 0;
      onProgress?.(0);
      onStateChange?.(false);
      if (this.musicBoxPausedForVoice) {
        this.musicBoxPausedForVoice = false;
        this.startChristmasMusicBox(true);
      } else {
        this.restoreSoundtrack(950);
      }
    };

    try {
      if (this.musicBoxActive) {
        this.musicBoxPausedForVoice = true;
        this.stopChristmasMusicBox(false);
      }
      this.duckSoundtrack(600);
      voice.volume = 1.0;
      await voice.play();
      this.voicePlaying = true;
      onStateChange?.(true);
      return true;
    } catch {
      this.voicePlaying = false;
      if (this.musicBoxPausedForVoice) {
        this.musicBoxPausedForVoice = false;
        this.startChristmasMusicBox(true);
      } else {
        this.restoreSoundtrack(600);
      }
      onStateChange?.(false);
      return false;
    }
  }

  stopVoiceNote() {
    if (!this.voiceEl) return;
    if (this.voicePlaying || !this.voiceEl.paused) {
      this.voiceEl.pause();
      this.voiceEl.currentTime = 0;
      this.voicePlaying = false;
      if (this.musicBoxPausedForVoice) {
        this.musicBoxPausedForVoice = false;
      } else if (!this.musicBoxActive) {
        this.restoreSoundtrack(850);
      }
    }
  }

  subscribeMusicBox(cb: (playing: boolean) => void) {
    this.musicBoxListeners.add(cb);
    cb(this.musicBoxActive);
    return () => {
      this.musicBoxListeners.delete(cb);
    };
  }

  private notifyMusicBox() {
    this.musicBoxListeners.forEach((cb) => cb(this.musicBoxActive));
  }

  isMusicBoxPlaying() {
    return this.musicBoxActive;
  }

  /** Cozy Web Audio celesta / music-box rendition of "We Wish You a Merry Christmas" */
  startChristmasMusicBox(manualTrigger = false): boolean {
    if (this.voicePlaying) {
      this.musicBoxPausedForVoice = true;
      return false;
    }
    // Respect Sound toggle for automatic triggers; allow manual button tap anytime
    if (!manualTrigger && !this.playing) return false;

    const ctx = this.ensureCtx();
    if (!ctx) return false;
    if (this.musicBoxActive) return true;

    this.musicBoxActive = true;
    this.notifyMusicBox();

    // Smoothly fade down main soundtrack while music box plays
    if (this.audioEl && this.playing) {
      this.fadeTo(0.05, 950);
    }

    // Master gain + gentle warm delay/reverb tail for celesta sparkle
    const master = ctx.createGain();
    master.gain.setValueAtTime(0.0001, ctx.currentTime);
    master.gain.linearRampToValueAtTime(0.55, ctx.currentTime + 1.1);

    const delay = ctx.createDelay(0.5);
    delay.delayTime.value = 0.28;
    const feedback = ctx.createGain();
    feedback.gain.value = 0.24;
    const damp = ctx.createBiquadFilter();
    damp.type = 'lowpass';
    damp.frequency.value = 2500;

    master.connect(ctx.destination);
    master.connect(delay);
    delay.connect(damp);
    damp.connect(feedback);
    feedback.connect(delay);
    damp.connect(ctx.destination);
    this.musicBoxMaster = master;

    const beatMs = 530; // Slow, cozy waltz tempo (~113 BPM)
    let stepIdx = 0;

    const playBellNote = (freq: number, durSec: number) => {
      if (!this.ctx || !this.musicBoxMaster || !this.musicBoxActive) return;
      const now = this.ctx.currentTime;

      // Fundamental warm celesta sine
      const osc1 = this.ctx.createOscillator();
      const g1 = this.ctx.createGain();
      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(freq, now);
      g1.gain.setValueAtTime(0.0001, now);
      g1.gain.linearRampToValueAtTime(0.11, now + 0.015);
      g1.gain.exponentialRampToValueAtTime(0.0001, now + Math.max(0.95, durSec * 1.45));
      osc1.connect(g1);
      g1.connect(this.musicBoxMaster);
      osc1.start(now);
      osc1.stop(now + Math.max(1.0, durSec * 1.5));

      // Delicate upper triangle bell shimmer (octave above)
      const osc2 = this.ctx.createOscillator();
      const g2 = this.ctx.createGain();
      osc2.type = 'triangle';
      osc2.frequency.setValueAtTime(freq * 2, now);
      g2.gain.setValueAtTime(0.0001, now);
      g2.gain.linearRampToValueAtTime(0.022, now + 0.01);
      g2.gain.exponentialRampToValueAtTime(0.0001, now + 0.52);
      osc2.connect(g2);
      g2.connect(this.musicBoxMaster);
      osc2.start(now);
      osc2.stop(now + 0.56);

      // Soft warm music-box bass resonance on key downbeats
      if (stepIdx % 8 === 1 || stepIdx === CHRISTMAS_MELODY.length - 1) {
        const bass = this.ctx.createOscillator();
        const gb = this.ctx.createGain();
        bass.type = 'sine';
        bass.frequency.setValueAtTime(freq * 0.5, now);
        gb.gain.setValueAtTime(0.0001, now);
        gb.gain.linearRampToValueAtTime(0.045, now + 0.03);
        gb.gain.exponentialRampToValueAtTime(0.0001, now + 1.4);
        bass.connect(gb);
        gb.connect(this.musicBoxMaster);
        bass.start(now);
        bass.stop(now + 1.45);
      }
    };

    const scheduleNext = () => {
      if (!this.musicBoxActive) return;
      const [freq, beats] = CHRISTMAS_MELODY[stepIdx];
      playBellNote(freq, (beats * beatMs) / 1000);
      stepIdx++;
      if (stepIdx >= CHRISTMAS_MELODY.length) {
        stepIdx = 0;
        // Gentle 2.4s breath between music-box loops
        this.musicBoxTimer = window.setTimeout(scheduleNext, beats * beatMs + 2400);
      } else {
        this.musicBoxTimer = window.setTimeout(scheduleNext, beats * beatMs);
      }
    };

    this.musicBoxTimer = window.setTimeout(scheduleNext, 260);
    return true;
  }

  stopChristmasMusicBox(restoreMain = true) {
    if (this.musicBoxTimer !== null) {
      window.clearTimeout(this.musicBoxTimer);
      this.musicBoxTimer = null;
    }
    const wasActive = this.musicBoxActive;
    this.musicBoxActive = false;
    if (wasActive) this.notifyMusicBox();

    if (this.musicBoxMaster && this.ctx) {
      const now = this.ctx.currentTime;
      try {
        this.musicBoxMaster.gain.cancelScheduledValues(now);
        this.musicBoxMaster.gain.setValueAtTime(Math.max(0.0001, this.musicBoxMaster.gain.value), now);
        this.musicBoxMaster.gain.exponentialRampToValueAtTime(0.0001, now + 0.55);
      } catch {
        // Ignore ramp error
      }
      this.musicBoxMaster = null;
    }

    if (restoreMain && this.playing && !this.voicePlaying) {
      this.restoreSoundtrack(950);
    }
  }

  toggleChristmasMusicBox(): boolean {
    if (this.musicBoxActive) {
      this.stopChristmasMusicBox(true);
      return false;
    }
    return this.startChristmasMusicBox(true);
  }

  private fadeTo(target: number, durationMs = 1800, onDone?: () => void) {
    if (!this.audioEl) return;
    if (this.fadeTimer !== null) window.clearInterval(this.fadeTimer);
    const steps = 28;
    const stepMs = durationMs / steps;
    const start = this.audioEl.volume;
    const delta = (target - start) / steps;
    let i = 0;

    this.fadeTimer = window.setInterval(() => {
      if (!this.audioEl) return;
      i++;
      this.audioEl.volume = Math.max(0, Math.min(1, start + delta * i));
      if (i >= steps) {
        if (this.fadeTimer !== null) window.clearInterval(this.fadeTimer);
        this.fadeTimer = null;
        if (onDone) onDone();
      }
    }, stepMs);
  }

  async toggle(): Promise<boolean> {
    this.init();
    if (!this.audioEl) return false;

    if (this.playing) {
      this.playing = false;
      this.musicBoxPausedForVoice = false;
      this.stopChristmasMusicBox(false);
      this.fadeTo(0, 650, () => {
        this.audioEl?.pause();
      });
      return false;
    }

    try {
      this.audioEl.volume = 0;
      await this.audioEl.play();
      this.playing = true;
      this.fadeTo(this.voicePlaying ? this.duckedVolume : this.normalVolume, 2000);
      this.playChime([523.25, 659.25, 783.99], 0.032);
      return true;
    } catch {
      this.playing = false;
      return false;
    }
  }

  async ensurePlaying(): Promise<boolean> {
    this.init();
    if (!this.audioEl) return false;
    if (this.playing) return true;
    try {
      this.audioEl.volume = 0;
      await this.audioEl.play();
      this.playing = true;
      this.fadeTo(this.voicePlaying ? this.duckedVolume : this.normalVolume, 2200);
      return true;
    } catch {
      this.playing = false;
      return false;
    }
  }

  private ensureCtx(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    try {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return null;
      if (!this.ctx) this.ctx = new Ctx();
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  playChime(freqs: number[] = [523.25, 659.25], peakGain = 0.028) {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now + idx * 0.09);

      gain.gain.setValueAtTime(0.0001, now + idx * 0.09);
      gain.gain.exponentialRampToValueAtTime(peakGain, now + idx * 0.09 + 0.06);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.09 + 1.35);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.09);
      osc.stop(now + idx * 0.09 + 1.45);
    });
  }

  playHoverChime() {
    const now = performance.now();
    if (now - this.lastHoverAt < 260) return;
    this.lastHoverAt = now;
    this.playChime([659.25, 987.77], 0.015);
  }

  playTransitionChime(sectionIndex: number) {
    const chords: number[][] = [
      [392.0, 523.25],
      [440.0, 659.25],
      [493.88, 739.99],
      [523.25, 783.99],
      [587.33, 880.0],
      [659.25, 987.77],
    ];
    this.playChime(chords[sectionIndex % chords.length], 0.02);
  }

  /** Soft filtered paper-rustle paired with a warm muted chime for 3D page turns */
  playPageTurnChime() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    try {
      // Gentle filtered white-noise paper whisper (~220ms)
      const dur = 0.24;
      const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i++) {
        const env = Math.sin((i / data.length) * Math.PI);
        data[i] = (Math.random() * 2 - 1) * env * 0.28;
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buf;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1450, now);
      filter.frequency.exponentialRampToValueAtTime(720, now + dur);
      filter.Q.value = 1.4;

      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.0001, now);
      nGain.gain.linearRampToValueAtTime(0.042, now + 0.05);
      nGain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

      noise.connect(filter);
      filter.connect(nGain);
      nGain.connect(ctx.destination);
      noise.start(now);
      noise.stop(now + dur + 0.02);
    } catch {
      // Ignore Web Audio buffer errors
    }

    // Subtle accompanying candlelight chime
    this.playChime([523.25, 659.25], 0.014);
  }

  /** Sparkling ascending chime for the Happy Pill Araliya petal burst */
  playPetalBurstChime() {
    this.playChime([523.25, 659.25, 783.99, 1046.5, 1318.5], 0.024);
  }
}

export const sanctuaryAudio = new SanctuaryAudio();
