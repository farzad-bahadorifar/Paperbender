export type MusicMood = 'calm' | 'battle';

const STORAGE_KEY_MUTED = 'paperbender_muted';
const BGM_BASE_VOLUME = 0.28;
const BGM_PAUSED_VOLUME = 0.12;
const CROSSFADE_SEC = 1.5;
const DUCK_SEC = 0.8;
const DUCK_MULTIPLIER = 0.6; // ~40% reduction

const TRACK_PATHS: Record<MusicMood, string> = {
  calm: 'audio/bgm-calm.mp3',
  battle: 'audio/bgm-battle.mp3',
};

class PaperSoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private bgmGain: GainNode | null = null;

  private trackAudios: Record<MusicMood, HTMLAudioElement | null> = {
    calm: null,
    battle: null,
  };
  private trackGains: Record<MusicMood, GainNode | null> = {
    calm: null,
    battle: null,
  };
  private trackSources: Record<MusicMood, MediaElementAudioSourceNode | null> = {
    calm: null,
    battle: null,
  };

  private usingFallbackVolume = false;
  private muted = false;
  private unlocked = false;
  private backgroundSuspended = false;

  private currentMood: MusicMood = 'calm';
  private paused = false;
  private isDucking = false;
  private trackPlaying: Record<MusicMood, boolean> = {
    calm: false,
    battle: false,
  };

  private crossfadeWeights: Record<MusicMood, number> = {
    calm: 1,
    battle: 0,
  };
  private duckTimeoutId: ReturnType<typeof setTimeout> | null = null;
  private trackPauseTimeoutId: Record<MusicMood, ReturnType<typeof setTimeout> | null> = {
    calm: null,
    battle: null,
  };
  private fallbackFadeRafId: number | null = null;

  constructor() {
    try {
      this.muted = typeof localStorage !== 'undefined' && localStorage.getItem(STORAGE_KEY_MUTED) === 'true';
    } catch {
      this.muted = false;
    }
  }

  isMuted(): boolean {
    return this.muted;
  }

  isUnlocked(): boolean {
    return this.unlocked;
  }

  private getEffectiveBgmVolume(): number {
    if (this.muted || this.backgroundSuspended) return 0;
    const base = this.paused ? BGM_PAUSED_VOLUME : BGM_BASE_VOLUME;
    return this.isDucking ? base * DUCK_MULTIPLIER : base;
  }

  private ensureGraph(): AudioContext | null {
    try {
      if (!this.ctx) {
        const win = window as Window & { webkitAudioContext?: typeof AudioContext };
        const AudioCtx = window.AudioContext || win.webkitAudioContext;
        if (!AudioCtx) {
          this.usingFallbackVolume = true;
          return null;
        }
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.sfxGain = this.ctx.createGain();
        this.bgmGain = this.ctx.createGain();

        const now = this.ctx.currentTime;
        this.masterGain.gain.setValueAtTime(this.muted || this.backgroundSuspended ? 0 : 1, now);
        this.sfxGain.gain.setValueAtTime(1, now);
        this.bgmGain.gain.setValueAtTime(this.paused ? BGM_PAUSED_VOLUME : BGM_BASE_VOLUME, now);

        this.sfxGain.connect(this.masterGain);
        this.bgmGain.connect(this.masterGain);
        this.masterGain.connect(this.ctx.destination);
      }

      if (this.ctx.state === 'suspended' && !this.muted && !this.backgroundSuspended && this.unlocked) {
        void this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    } catch {
      this.usingFallbackVolume = true;
      return null;
    }
  }

  private ensureSfxTarget(): { ctx: AudioContext; target: AudioNode } | null {
    if (this.muted || this.backgroundSuspended) return null;
    const ctx = this.ensureGraph();
    if (!ctx || !this.sfxGain) return null;
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }
    return { ctx, target: this.sfxGain };
  }

  private ensureTrackAudio(mood: MusicMood): HTMLAudioElement | null {
    if (typeof Audio === 'undefined') return null;
    let audio = this.trackAudios[mood];
    if (!audio) {
      audio = new Audio(TRACK_PATHS[mood]);
      audio.loop = true;
      audio.preload = 'none';
      audio.volume = this.usingFallbackVolume ? this.getEffectiveBgmVolume() * this.crossfadeWeights[mood] : 1;
      this.trackAudios[mood] = audio;
    }

    if (!this.usingFallbackVolume && !this.trackSources[mood]) {
      const ctx = this.ensureGraph();
      if (ctx && this.bgmGain) {
        try {
          const source = ctx.createMediaElementSource(audio);
          const gain = ctx.createGain();
          const weight = mood === this.currentMood ? 1 : 0;
          gain.gain.setValueAtTime(weight, ctx.currentTime);
          source.connect(gain);
          gain.connect(this.bgmGain);
          this.trackSources[mood] = source;
          this.trackGains[mood] = gain;
          audio.volume = 1;
        } catch {
          this.usingFallbackVolume = true;
          this.syncFallbackVolumes();
        }
      }
    }

    return audio;
  }

  private syncFallbackVolumes(): void {
    const vol = this.getEffectiveBgmVolume();
    (['calm', 'battle'] as MusicMood[]).forEach((mood) => {
      const audio = this.trackAudios[mood];
      if (audio) {
        audio.volume = Math.max(0, Math.min(1, vol * this.crossfadeWeights[mood]));
      }
    });
  }

  private updateMasterMuteState(): void {
    const active = !this.muted && !this.backgroundSuspended;
    if (this.ctx && this.masterGain) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(active ? 1 : 0, now, 0.03);
      if (!active && this.ctx.state === 'running') {
        void this.ctx.suspend().catch(() => {});
      } else if (active && this.unlocked && this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {});
      }
    }

    if (!active) {
      this.pauseAllMusicElements();
    } else if (this.unlocked) {
      this.startActiveTrack();
    }

    if (this.usingFallbackVolume) {
      this.syncFallbackVolumes();
    }
  }

  private pauseAllMusicElements(): void {
    (['calm', 'battle'] as MusicMood[]).forEach((mood) => {
      if (this.trackPauseTimeoutId[mood]) {
        clearTimeout(this.trackPauseTimeoutId[mood]!);
        this.trackPauseTimeoutId[mood] = null;
      }
      const audio = this.trackAudios[mood];
      if (audio && !audio.paused) {
        audio.pause();
      }
      this.trackPlaying[mood] = false;
    });
  }

  private startActiveTrack(): void {
    if (!this.unlocked || this.muted || this.backgroundSuspended) return;

    const mood = this.currentMood;
    const other: MusicMood = mood === 'calm' ? 'battle' : 'calm';
    const audio = this.ensureTrackAudio(mood);
    if (!audio) return;

    if (this.trackPauseTimeoutId[mood]) {
      clearTimeout(this.trackPauseTimeoutId[mood]!);
      this.trackPauseTimeoutId[mood] = null;
    }

    if (!this.usingFallbackVolume && this.ctx && this.trackGains[mood]) {
      const now = this.ctx.currentTime;
      this.trackGains[mood]!.gain.cancelScheduledValues(now);
      this.trackGains[mood]!.gain.setValueAtTime(1, now);
      if (this.trackGains[other]) {
        this.trackGains[other]!.gain.cancelScheduledValues(now);
        this.trackGains[other]!.gain.setValueAtTime(0, now);
      }
      if (this.bgmGain) {
        const target = this.getEffectiveBgmVolume();
        this.bgmGain.gain.cancelScheduledValues(now);
        this.bgmGain.gain.setValueAtTime(target, now);
      }
    } else if (this.usingFallbackVolume) {
      this.crossfadeWeights[mood] = 1;
      this.crossfadeWeights[other] = 0;
      this.syncFallbackVolumes();
    }

    if (audio.paused) {
      const playPromise = audio.play();
      if (playPromise && typeof playPromise.then === 'function') {
        playPromise
          .then(() => {
            this.trackPlaying[mood] = true;
          })
          .catch(() => {
            this.trackPlaying[mood] = false;
          });
      } else {
        this.trackPlaying[mood] = true;
      }
    } else {
      this.trackPlaying[mood] = true;
    }
  }

  private applyBgmLevelRamp(rampDurationSec: number): void {
    if (this.usingFallbackVolume) {
      this.syncFallbackVolumes();
      return;
    }
    if (!this.ctx || !this.bgmGain) return;
    const now = this.ctx.currentTime;
    const target = this.paused ? BGM_PAUSED_VOLUME : BGM_BASE_VOLUME;
    const adjusted = this.isDucking ? target * DUCK_MULTIPLIER : target;
    this.bgmGain.gain.cancelScheduledValues(now);
    this.bgmGain.gain.setValueAtTime(this.bgmGain.gain.value, now);
    this.bgmGain.gain.linearRampToValueAtTime(adjusted, now + rampDurationSec);
  }

  private duckMusic(): void {
    if (this.muted || this.backgroundSuspended) return;

    this.isDucking = true;
    this.applyBgmLevelRamp(0.08);

    if (this.duckTimeoutId) {
      clearTimeout(this.duckTimeoutId);
    }
    this.duckTimeoutId = setTimeout(() => {
      this.duckTimeoutId = null;
      this.isDucking = false;
      this.applyBgmLevelRamp(0.22);
    }, Math.round((DUCK_SEC - 0.22) * 1000));
  }

  unlock(): void {
    this.unlocked = true;
    if (this.muted || this.backgroundSuspended) return;
    const ctx = this.ensureGraph();
    if (ctx && ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }
    this.startActiveTrack();
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(STORAGE_KEY_MUTED, String(muted));
      }
    } catch {
      // Ignore storage errors in restricted modes
    }
    this.updateMasterMuteState();
  }

  setBackgroundSuspended(suspended: boolean): void {
    if (this.backgroundSuspended === suspended) return;
    this.backgroundSuspended = suspended;
    this.updateMasterMuteState();
  }

  setMusicMood(mood: MusicMood, paused = false): void {
    const pausedChanged = this.paused !== paused;
    this.paused = paused;

    if (pausedChanged && !this.muted && !this.backgroundSuspended) {
      this.applyBgmLevelRamp(0.25);
    }

    if (mood === this.currentMood) {
      if (this.unlocked && !this.muted && !this.backgroundSuspended && !this.trackPlaying[mood]) {
        this.startActiveTrack();
      }
      return;
    }

    const prevMood = this.currentMood;
    this.currentMood = mood;

    if (!this.unlocked || this.muted || this.backgroundSuspended) {
      this.crossfadeWeights[mood] = 1;
      this.crossfadeWeights[prevMood] = 0;
      return;
    }

    const nextAudio = this.ensureTrackAudio(mood);
    const prevAudio = this.trackAudios[prevMood];

    if (this.trackPauseTimeoutId[mood]) {
      clearTimeout(this.trackPauseTimeoutId[mood]!);
      this.trackPauseTimeoutId[mood] = null;
    }

    if (nextAudio && nextAudio.paused) {
      const playPromise = nextAudio.play();
      if (playPromise && typeof playPromise.then === 'function') {
        playPromise
          .then(() => {
            this.trackPlaying[mood] = true;
          })
          .catch(() => {
            this.trackPlaying[mood] = false;
          });
      } else {
        this.trackPlaying[mood] = true;
      }
    }

    if (!this.usingFallbackVolume && this.ctx && this.trackGains[mood] && this.trackGains[prevMood]) {
      const now = this.ctx.currentTime;
      const nextGain = this.trackGains[mood]!.gain;
      const prevGain = this.trackGains[prevMood]!.gain;

      nextGain.cancelScheduledValues(now);
      nextGain.setValueAtTime(nextGain.value, now);
      nextGain.linearRampToValueAtTime(1, now + CROSSFADE_SEC);

      prevGain.cancelScheduledValues(now);
      prevGain.setValueAtTime(prevGain.value, now);
      prevGain.linearRampToValueAtTime(0, now + CROSSFADE_SEC);
      this.crossfadeWeights[mood] = 1;
      this.crossfadeWeights[prevMood] = 0;
    } else {
      // Fallback smooth volume crossfade without Web Audio routing
      if (this.fallbackFadeRafId !== null) {
        cancelAnimationFrame(this.fallbackFadeRafId);
        this.fallbackFadeRafId = null;
      }
      const startTime = performance.now();
      const startNext = this.crossfadeWeights[mood];
      const startPrev = this.crossfadeWeights[prevMood];
      const step = (nowMs: number): void => {
        const progress = Math.min(1, (nowMs - startTime) / (CROSSFADE_SEC * 1000));
        this.crossfadeWeights[mood] = startNext + (1 - startNext) * progress;
        this.crossfadeWeights[prevMood] = startPrev * (1 - progress);
        this.syncFallbackVolumes();
        if (progress < 1) {
          this.fallbackFadeRafId = requestAnimationFrame(step);
        } else {
          this.fallbackFadeRafId = null;
        }
      };
      this.fallbackFadeRafId = requestAnimationFrame(step);
    }

    if (prevAudio) {
      if (this.trackPauseTimeoutId[prevMood]) {
        clearTimeout(this.trackPauseTimeoutId[prevMood]!);
      }
      this.trackPauseTimeoutId[prevMood] = setTimeout(() => {
        this.trackPauseTimeoutId[prevMood] = null;
        if (this.currentMood !== prevMood && !prevAudio.paused) {
          prevAudio.pause();
          this.trackPlaying[prevMood] = false;
        }
      }, Math.round((CROSSFADE_SEC + 0.1) * 1000));
    }
  }

  private playPaperNoise(duration: number, filterFreq: number, gainVal: number, qVal = 1.6): void {
    const out = this.ensureSfxTarget();
    if (!out) return;
    const { ctx, target } = out;
    const now = ctx.currentTime;
    const bufferSize = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.45));
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(filterFreq, now);
    filter.Q.setValueAtTime(qVal, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(gainVal, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(target);
    src.start(now);
  }

  playFold(): void {
    this.playPaperNoise(0.085, 1450, 0.12);
  }

  playFlick(): void {
    this.playPaperNoise(0.04, 2600, 0.04);
  }

  playStaple(): void {
    const out = this.ensureSfxTarget();
    if (!out) return;
    const { ctx, target } = out;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(980, now);
    osc.frequency.exponentialRampToValueAtTime(240, now + 0.045);
    gain.gain.setValueAtTime(0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    osc.connect(gain);
    gain.connect(target);
    osc.start(now);
    osc.stop(now + 0.055);
  }

  playModuleUpgrade(): void {
    const out = this.ensureSfxTarget();
    if (!out) return;
    const { ctx, target } = out;
    const now = ctx.currentTime;
    [420, 630].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const t = now + i * 0.06;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.09, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
      osc.connect(gain);
      gain.connect(target);
      osc.start(t);
      osc.stop(t + 0.15);
    });
  }

  playThump(): void {
    const out = this.ensureSfxTarget();
    if (!out) return;
    const { ctx, target } = out;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(135, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.11);
    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.connect(gain);
    gain.connect(target);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  playCrumple(): void {
    this.playPaperNoise(0.12, 950, 0.08);
  }

  playFanGust(): void {
    this.duckMusic();
    const out = this.ensureSfxTarget();
    if (!out) return;
    const { ctx, target } = out;
    const now = ctx.currentTime;
    const duration = 0.55;
    const bufferSize = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      const env = Math.sin((i / bufferSize) * Math.PI);
      data[i] = (Math.random() * 2 - 1) * env;
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(320, now);
    filter.frequency.exponentialRampToValueAtTime(1400, now + 0.22);
    filter.frequency.exponentialRampToValueAtTime(420, now + duration);
    filter.Q.setValueAtTime(2.2, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(target);
    src.start(now);
  }

  playArchiveStamp(): void {
    this.duckMusic();
    const out = this.ensureSfxTarget();
    if (!out) return;
    const { ctx, target } = out;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.18);
    gain.gain.setValueAtTime(0.28, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(gain);
    gain.connect(target);
    osc.start(now);
    osc.stop(now + 0.21);
    this.playPaperNoise(0.06, 2200, 0.16, 2.4);
  }

  playInkSpring(): void {
    this.duckMusic();
    const out = this.ensureSfxTarget();
    if (!out) return;
    const { ctx, target } = out;
    const now = ctx.currentTime;
    [440, 554.37, 659.25, 880].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      const t = now + idx * 0.065;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.085, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.36);
      osc.connect(gain);
      gain.connect(target);
      osc.start(t);
      osc.stop(t + 0.38);
    });
  }

  playCapture(isPlayer: boolean): void {
    const out = this.ensureSfxTarget();
    if (!out) return;
    const { ctx, target } = out;
    const now = ctx.currentTime;
    const notes = isPlayer ? [523.25, 659.25, 783.99] : [392.0, 329.63];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      const t = now + idx * 0.08;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.08, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
      osc.connect(gain);
      gain.connect(target);
      osc.start(t);
      osc.stop(t + 0.26);
    });
  }

  playEnd(victory: boolean): void {
    this.duckMusic();
    const out = this.ensureSfxTarget();
    if (!out) return;
    const { ctx, target } = out;
    const now = ctx.currentTime;
    const notes = victory ? [523.25, 659.25, 783.99, 1046.5] : [392.0, 349.23, 293.66];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const t = now + idx * 0.12;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.1, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
      osc.connect(gain);
      gain.connect(target);
      osc.start(t);
      osc.stop(t + 0.46);
    });
  }
}

export const soundEngine = new PaperSoundEngine();
