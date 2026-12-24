// Subtle Cinema Audio Controller: Soundtrack smooth fade + Web Audio micro-chimes

class SanctuaryAudio {
  private audioEl: HTMLAudioElement | null = null;
  private voiceEl: HTMLAudioElement | null = null;
  private ctx: AudioContext | null = null;
  private fadeTimer: number | null = null;
  private playing = false;
  private voicePlaying = false;
  private lastHoverAt = 0;
  private readonly normalVolume = 0.62;
  private readonly duckedVolume = 0.095; // ~15% of normal volume while Tutu speaks

  init() {
    if (typeof window === 'undefined' || this.audioEl) return;
    const el = new Audio('/assets/audio/soundtrack.m4a');
    el.loop = true;
    el.preload = 'auto';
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
      this.restoreSoundtrack(750);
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
      this.restoreSoundtrack(950);
    };

    try {
      this.duckSoundtrack(600);
      voice.volume = 1.0;
      await voice.play();
      this.voicePlaying = true;
      onStateChange?.(true);
      return true;
    } catch {
      this.voicePlaying = false;
      this.restoreSoundtrack(600);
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
      this.restoreSoundtrack(850);
    }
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
