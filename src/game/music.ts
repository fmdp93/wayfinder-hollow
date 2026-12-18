import type { BiomeId } from './types';

export type MusicThemeId = 'grassland' | 'deep_forest' | 'desert' | 'night' | 'boss';

export interface MusicUpdateState {
  biome: BiomeId;
  isNight: boolean;
  hasActiveBoss: boolean;
  isOnBossFloor: boolean;
  isPaused: boolean;
  isDead: boolean;
}

interface ChordProgression {
  stepDuration: number;
  chords: number[][]; // [bassHz, pad1Hz, pad2Hz, pad3Hz]
  melodyPool: number[];
  bpmPulse: number;
}

// MIDI helper -> Hz
function m(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

const THEMES: Record<MusicThemeId, ChordProgression> = {
  // Sunlit Courtyard & Grassland: Warm D Dorian / G major folk expedition feel
  grassland: {
    stepDuration: 0.34,
    bpmPulse: 0.14,
    chords: [
      [m(50), m(57), m(62), m(66)], // D major/open 5th warmth
      [m(45), m(57), m(60), m(64)], // Am7
      [m(48), m(55), m(60), m(64)], // Cmaj
      [m(43), m(55), m(59), m(62)], // Gmaj
    ],
    melodyPool: [m(62), m(64), m(66), m(69), m(71), m(74), m(76), m(78)],
  },

  // Deep Forest: Mysterious emerald Dorian flute & harp harmonics
  deep_forest: {
    stepDuration: 0.38,
    bpmPulse: 0.1,
    chords: [
      [m(40), m(52), m(55), m(59)], // Em
      [m(48), m(55), m(60), m(64)], // Cmaj7
      [m(45), m(52), m(57), m(60)], // Am
      [m(47), m(54), m(59), m(62)], // Bm
    ],
    melodyPool: [m(64), m(66), m(67), m(71), m(72), m(74), m(76), m(79)],
  },

  // Amber Sands Desert: Warm Hijaz / Phrygian plucked oud motif + frame drum
  desert: {
    stepDuration: 0.31,
    bpmPulse: 0.18,
    chords: [
      [m(45), m(52), m(57), m(61)], // A Hijaz
      [m(46), m(53), m(58), m(62)], // Bb
      [m(43), m(50), m(55), m(58)], // Gm
      [m(45), m(52), m(57), m(61)], // A Hijaz
    ],
    melodyPool: [m(61), m(62), m(64), m(65), m(69), m(70), m(73), m(74)],
  },

  // Starlit Night: Gentle slow nocturnal celesta & low warm strings
  night: {
    stepDuration: 0.48,
    bpmPulse: 0.06,
    chords: [
      [m(38), m(50), m(57), m(60)], // Dm9
      [m(41), m(53), m(57), m(60)], // Fmaj7
      [m(46), m(53), m(58), m(62)], // Bbmaj7
      [m(45), m(52), m(57), m(60)], // Am7
    ],
    melodyPool: [m(69), m(72), m(74), m(76), m(77), m(81), m(84)],
  },

  // Boss Encounter: Intense high-tempo D minor / Phrygian battle theme with driving double-time percussion
  boss: {
    stepDuration: 0.155,
    bpmPulse: 0.44,
    chords: [
      [m(38), m(50), m(53), m(57)], // Dm
      [m(34), m(46), m(50), m(53)], // Bb
      [m(36), m(48), m(51), m(55)], // Cm
      [m(33), m(45), m(49), m(52)], // A
    ],
    melodyPool: [m(62), m(65), m(67), m(69), m(70), m(73), m(74), m(77)],
  },
};

const HARP_PATTERNS: number[][] = [
  [0, 1, 2, 3, 2, 1, 3, 2],
  [0, 2, 1, 3, 1, 2, 0, 3],
  [0, 1, 3, 2, 3, 1, 2, 1],
];

/**
 * Adaptive procedural fantasy soundtrack built with Web Audio API.
 * Smoothly shifts harmony, timbre, and percussion between sunlit exploration,
 * whispering forests, desert dunes, nightfall, and boss encounters.
 */
export class BackgroundMusic {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private filterNode: BiquadFilterNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private masterVolume = 1.0;
  private musicVolume = 0.55;
  private musicEnabled = true;
  private muted = false;
  private isPaused = false;
  private isBossFloorSilent = false;

  private unlocked = false;
  private nextStepTime = 0;
  private stepIndex = 0;
  private barIndex = 0;
  private activeTheme: MusicThemeId = 'grassland';

  public unlock(): void {
    this.unlocked = true;
    this.ensureContext();
  }

  public setMasterVolume(volume: number): void {
    this.masterVolume = Math.max(0, Math.min(1, volume));
    this.syncGain();
  }

  public setMusicVolume(volume: number): void {
    this.musicVolume = Math.max(0, Math.min(1, volume));
    this.syncGain();
  }

  public setMusicEnabled(enabled: boolean): void {
    this.musicEnabled = enabled;
    this.syncGain();
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    this.syncGain();
  }

  private getEffectiveGain(): number {
    if (this.muted || !this.musicEnabled || this.isBossFloorSilent) return 0;
    const base = this.masterVolume * this.musicVolume * 0.48;
    const themeBoost = this.activeTheme === 'boss' ? 1.18 : 1.0;
    return (this.isPaused ? base * 0.42 : base) * themeBoost;
  }

  private syncGain(): void {
    if (!this.ctx || !this.masterGain || !this.filterNode) return;
    const now = this.ctx.currentTime;
    const targetGain = this.getEffectiveGain();
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setTargetAtTime(targetGain, now, this.isBossFloorSilent ? 0.1 : 0.06);

    const targetCutoff = this.isPaused
      ? 950
      : this.activeTheme === 'boss'
        ? 5800
        : this.activeTheme === 'night'
          ? 2100
          : 3200;
    this.filterNode.frequency.setTargetAtTime(targetCutoff, now, 0.12);
  }

  private ensureContext(): AudioContext | null {
    if (!this.unlocked) return null;
    if (this.muted || !this.musicEnabled || this.masterVolume <= 0.001 || this.musicVolume <= 0.001) {
      return null;
    }

    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;

      this.ctx = new AudioCtx();
      this.filterNode = this.ctx.createBiquadFilter();
      this.filterNode.type = 'lowpass';
      this.filterNode.frequency.value = 3200;
      this.filterNode.Q.value = 0.6;

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.getEffectiveGain();

      this.filterNode.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);
      this.nextStepTime = this.ctx.currentTime + 0.08;

      // Prebuild short white-noise buffer for sharp boss snare/percussion accents
      const noiseLen = Math.floor(this.ctx.sampleRate * 0.14);
      const buf = this.ctx.createBuffer(1, noiseLen, this.ctx.sampleRate);
      const ch = buf.getChannelData(0);
      for (let i = 0; i < noiseLen; i++) {
        ch[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buf;
    }

    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public update(state: MusicUpdateState): void {
    const nextTheme: MusicThemeId = state.hasActiveBoss
      ? 'boss'
      : state.isNight
        ? 'night'
        : state.biome;
    const nextSilent = state.isOnBossFloor && !state.hasActiveBoss;

    const wasSilent = this.isBossFloorSilent;
    const prevTheme = this.activeTheme;
    const stateChanged =
      nextTheme !== prevTheme ||
      state.isPaused !== this.isPaused ||
      nextSilent !== wasSilent;

    this.activeTheme = nextTheme;
    this.isPaused = state.isPaused;
    this.isBossFloorSilent = nextSilent;

    if (!nextSilent && (wasSilent || (nextTheme === 'boss' && prevTheme !== 'boss'))) {
      this.stepIndex = 0;
      this.barIndex = 0;
      if (this.ctx) {
        this.nextStepTime = this.ctx.currentTime + 0.02;
      }
    }

    if (stateChanged) {
      this.syncGain();
    }

    if (state.isDead || this.isBossFloorSilent) return;

    const ctx = this.ensureContext();
    if (!ctx || !this.filterNode || ctx.state !== 'running') return;

    const theme = THEMES[this.activeTheme];
    const now = ctx.currentTime;

    // Catch up cleanly if frame paused/tabbed out
    if (this.nextStepTime < now - 0.5) {
      this.nextStepTime = now + 0.05;
    }

    // Lookahead scheduler (schedules ~180ms ahead)
    while (this.nextStepTime < now + 0.18) {
      this.scheduleStep(ctx, this.nextStepTime, theme);
      this.nextStepTime += theme.stepDuration;
      this.stepIndex = (this.stepIndex + 1) % 8;
      if (this.stepIndex === 0) {
        this.barIndex = (this.barIndex + 1) % theme.chords.length;
      }
    }
  }

  private scheduleStep(
    ctx: AudioContext,
    time: number,
    theme: ChordProgression,
  ): void {
    if (!this.filterNode) return;
    const chord = theme.chords[this.barIndex % theme.chords.length];
    const pattern = HARP_PATTERNS[this.barIndex % HARP_PATTERNS.length];
    const isBoss = this.activeTheme === 'boss';

    // 1. Warm sustained pad chord at start of every bar (or aggressive brassy strings in boss)
    if (this.stepIndex === 0) {
      const padDuration = theme.stepDuration * 7.8;
      this.playPadVoice(ctx, chord[0], time, padDuration, isBoss ? 0.2 : 0.16, isBoss ? 'sawtooth' : 'triangle');
      this.playPadVoice(ctx, chord[1], time, padDuration, isBoss ? 0.1 : 0.085, 'sine');
      this.playPadVoice(ctx, chord[2], time, padDuration, isBoss ? 0.09 : 0.07, 'sine');
    }

    // 2. Driving bass ostinato during boss fights
    if (isBoss && this.stepIndex % 2 === 0) {
      const bassMult = this.stepIndex === 6 ? 1.5 : 1.0;
      this.playPluck(
        ctx,
        chord[0] * bassMult,
        time,
        theme.stepDuration * 1.15,
        0.18,
        'sawtooth',
      );
    }

    // 3. Plucked harp / lute / oud arpeggio
    const chordTone = chord[pattern[this.stepIndex] % chord.length];
    const pluckGain = isBoss ? 0.13 : 0.1;
    this.playPluck(
      ctx,
      chordTone * (this.activeTheme === 'night' ? 2 : 1),
      time,
      theme.stepDuration * (isBoss ? 1.1 : 1.45),
      pluckGain,
      this.activeTheme === 'desert' || isBoss ? 'sawtooth' : 'triangle',
    );

    // 4. Lyrical / intense lead voice on expressive beats
    const isMelodyStep = isBoss
      ? this.stepIndex !== 1 && this.stepIndex !== 5
      : this.stepIndex === 0 ||
        this.stepIndex === 3 ||
        (this.stepIndex === 5 && this.barIndex % 2 === 1);

    if (isMelodyStep) {
      const poolIdx =
        (this.barIndex * 3 + this.stepIndex * 2 + (this.barIndex > 1 ? 1 : 0)) %
        theme.melodyPool.length;
      const freq = theme.melodyPool[poolIdx];
      this.playLeadVoice(
        ctx,
        freq,
        time,
        theme.stepDuration * (isBoss ? 0.92 : 2.1),
        isBoss ? 0.15 : 0.085,
      );
      if (isBoss && (this.stepIndex === 0 || this.stepIndex === 4)) {
        this.playLeadVoice(ctx, freq * 1.5, time, theme.stepDuration * 0.85, 0.065);
      }
    }

    // 5. Tactile frame drum / intense boss war drums + snare snaps
    if (
      (isBoss && this.stepIndex % 2 === 0) ||
      (this.activeTheme === 'desert' && (this.stepIndex === 0 || this.stepIndex === 3 || this.stepIndex === 6)) ||
      (this.activeTheme === 'grassland' && (this.stepIndex === 0 || this.stepIndex === 4))
    ) {
      const accented = this.stepIndex === 0 || (isBoss && this.stepIndex === 4);
      this.playDrum(ctx, time, theme.bpmPulse * (accented ? 1.0 : 0.65));
    }

    if (isBoss && (this.stepIndex % 2 === 1 || this.stepIndex === 2 || this.stepIndex === 6)) {
      const snareAccent = this.stepIndex === 2 || this.stepIndex === 6;
      this.playSnareSnap(ctx, time, snareAccent ? 0.16 : 0.09);
    }
  }

  private playPadVoice(
    ctx: AudioContext,
    freq: number,
    time: number,
    duration: number,
    level: number,
    type: OscillatorType,
  ): void {
    if (!this.filterNode) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, time);

    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(level, time + Math.min(0.45, duration * 0.25));
    gain.gain.setValueAtTime(level * 0.85, time + duration * 0.72);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);

    osc.connect(gain);
    gain.connect(this.filterNode);
    osc.start(time);
    osc.stop(time + duration + 0.05);
  }

  private playPluck(
    ctx: AudioContext,
    freq: number,
    time: number,
    duration: number,
    level: number,
    type: OscillatorType,
  ): void {
    if (!this.filterNode) return;
    const osc = ctx.createOscillator();
    const toneFilter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, time);

    toneFilter.type = 'lowpass';
    toneFilter.frequency.setValueAtTime(freq * 4.2, time);
    toneFilter.frequency.exponentialRampToValueAtTime(Math.max(240, freq * 1.4), time + duration);

    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(level, time + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);

    osc.connect(toneFilter);
    toneFilter.connect(gain);
    gain.connect(this.filterNode);
    osc.start(time);
    osc.stop(time + duration + 0.03);
  }

  private playLeadVoice(
    ctx: AudioContext,
    freq: number,
    time: number,
    duration: number,
    level: number,
  ): void {
    if (!this.filterNode) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = this.activeTheme === 'boss' ? 'sawtooth' : 'sine';
    osc.frequency.setValueAtTime(freq, time);

    const leadFilter = ctx.createBiquadFilter();
    leadFilter.type = 'lowpass';
    leadFilter.frequency.setValueAtTime(this.activeTheme === 'boss' ? 2150 : 2400, time);

    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(level, time + (this.activeTheme === 'boss' ? 0.018 : 0.045));
    gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);

    osc.connect(leadFilter);
    leadFilter.connect(gain);
    gain.connect(this.filterNode);
    osc.start(time);
    osc.stop(time + duration + 0.04);
  }

  private playDrum(ctx: AudioContext, time: number, level: number): void {
    if (!this.filterNode || level <= 0.005) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(this.activeTheme === 'boss' ? 128 : 88, time);
    osc.frequency.exponentialRampToValueAtTime(34, time + 0.14);

    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(level, time + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.16);

    osc.connect(gain);
    gain.connect(this.filterNode);
    osc.start(time);
    osc.stop(time + 0.18);
  }

  private playSnareSnap(ctx: AudioContext, time: number, level: number): void {
    if (!this.filterNode || !this.noiseBuffer || level <= 0.005) return;
    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;

    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(1400, time);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(level, time + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.09);

    noise.connect(hp);
    hp.connect(gain);
    gain.connect(this.filterNode);
    noise.start(time);
    noise.stop(time + 0.11);
  }

  public dispose(): void {
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
      this.masterGain = null;
      this.filterNode = null;
      this.noiseBuffer = null;
    }
  }
}
